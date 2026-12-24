# Makes the game copies of a full-detail model; the original is never changed.
# Usage: python3 tools/assets/slim_model.py <master.glb> <near.glb> <far.glb> [triangles texture_size]   (needs: pip install bpy)
# For richer visuals later, raise the triangle counts and texture sizes on the last two lines and re-run.
# Models above about 3 million triangles need a first pass: npx gltfpack -i master.glb -o smaller.glb -si 0.06 -sa -noq
import bpy,sys,bmesh
src,near,far=sys.argv[1:4]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes=[o for o in bpy.data.objects if o.type=='MESH']
bpy.context.view_layer.objects.active=meshes[0]
for o in meshes: o.select_set(True)
if len(meshes)>1: bpy.ops.object.join()
o=bpy.context.view_layer.objects.active
bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bm.to_mesh(o.data); bm.free()
def count(): o.data.calc_loop_triangles(); return len(o.data.loop_triangles)
def cut(target):
    m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,target/count()); m.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=m.name)
def export(path,size):
    for im in bpy.data.images:
        if im.size[0]>size: im.scale(size,size); im.pack()
    bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',export_image_format='JPEG',export_jpeg_quality=82,use_selection=False,export_animations=False)
    print('OUT',path,count())
# base colour only: the other maps cost download size and are invisible at this camera distance
for mat in o.data.materials:
    nt=mat.node_tree
    b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    for name in ('Normal','Metallic','Roughness','Emission Color'):
        for l in list(b.inputs[name].links): nt.links.remove(l)
    b.inputs['Metallic'].default_value=0; b.inputs['Roughness'].default_value=0.95
tris,tex=(int(sys.argv[4]),int(sys.argv[5])) if len(sys.argv)>4 else (16000,1024)
cut(200000); cut(tris); export(near,tex)
cut(2500); export(far,256)
