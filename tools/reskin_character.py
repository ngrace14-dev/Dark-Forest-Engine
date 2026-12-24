# Re-skins an auto-rigged GLB with smooth heat weights. Usage: python3 reskin_character.py in.glb out.glb  (needs the bpy package)
import bpy,sys,bmesh,mathutils,os
src,dst=sys.argv[1],sys.argv[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.find_armature()]
print('meshes',[(o.name,len(o.data.vertices)) for o in meshes],'scale',arm.scale[:])
for o in meshes:
    bm=bmesh.new(); bm.from_mesh(o.data); n=len(bm.verts)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5/max(o.matrix_world.to_scale()))
    print('welded',n,'->',len(bm.verts),'nonmanifold edges',sum(1 for e in bm.edges if not e.is_manifold))
    bm.to_mesh(o.data); bm.free()
# give every bone a real segment so heat weighting knows where it is
bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='EDIT')
E=arm.data.edit_bones
chain={'Hips':'Spine02','Spine02':'Spine01','Spine01':'Spine','Spine':'neck','neck':'Head','Head':'head_end'}
for s in ('Left','Right'):
    chain.update({s+'Shoulder':s+'Arm',s+'Arm':s+'ForeArm',s+'ForeArm':s+'Hand',s+'UpLeg':s+'Leg',s+'Leg':s+'Foot',s+'Foot':s+'ToeBase'})
heads={b.name:b.head.copy() for b in E}
for b in E: b.use_connect=False
for a,c in chain.items(): E[a].tail=heads[c]
for s in ('Left','Right'):
    E[s+'Hand'].tail=heads[s+'Hand']+(heads[s+'Hand']-heads[s+'ForeArm'])*0.6
    t=E[s+'ToeBase']; f=(heads[s+'ToeBase']-heads[s+'Foot']); t.tail=t.head+f*0.6
bpy.ops.object.mode_set(mode='OBJECT')
for n in ('head_end','headfront'):
    if n in arm.data.bones: arm.data.bones[n].use_deform=False
for o in meshes:
    o.vertex_groups.clear()
    for m in list(o.modifiers):
        if m.type=='ARMATURE': o.modifiers.remove(m)
    mw=o.matrix_world.copy(); o.parent=None; o.matrix_world=mw
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
arm.select_set(True); bpy.context.view_layer.objects.active=arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for o in meshes:
    un=sum(1 for v in o.data.vertices if sum(g.weight for g in v.groups)<1e-4)
    print('unweighted',un)
    bpy.context.view_layer.objects.active=o
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_smooth(group_select_mode='ALL',factor=0.5,repeat=int(os.environ.get('SMOOTH','8')))
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL',lock_active=False)
    for p in o.data.polygons: p.use_smooth=True
    o['dfeCleanWeights']=1
bpy.ops.export_scene.gltf(filepath=dst,export_format='GLB',export_extras=True,export_animations=False)
