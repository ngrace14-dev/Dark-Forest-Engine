// ============================================================================
// Dark Forest 64 // Terrain Forge - Module 05: External Validator & Export
// ============================================================================
function handleExternalGlbMapUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
        new GLTFLoader().parse(ev.target.result, '', (gltf) => {
            if (externalMapRoot) scene.remove(externalMapRoot);
            forgeState.sourceMode = 'EXTERNAL'; mapRoot.visible = false;
            if (waterMesh) waterMesh.visible = false;
            forgeState.mapName = file.name.replace(/\.(glb|gltf)$/i, '');
            document.getElementById('inpMapName').value = forgeState.mapName;
            externalMapRoot = gltf.scene;
            externalMapRoot.traverse(o => {
                if (o.isMesh && o.material) {
                    o.material.flatShading = true;
                    if (o.material.map) { o.material.map.magFilter = THREE.NearestFilter; o.material.map.minFilter = THREE.NearestFilter; o.material.map.needsUpdate = true; }
                    o.material.needsUpdate = true;
                }
            });
            scene.add(externalMapRoot); updateTelemetryAndManifest();
            showToast(`LOADED EXTERNAL MAP: ${file.name} (${forgeState.stats.tris} TRIS)`, '#2cf4e8');
        }, (err) => showToast(`Failed to parse .GLB: ${err.message || err}`, '#e02844'));
    };
    reader.readAsArrayBuffer(file);
}

function renderSceneInspector() {
    const list = document.getElementById('sceneInspectorList');
    list.innerHTML = '';
    const activeRoot = forgeState.sourceMode === 'EXTERNAL' && externalMapRoot ? externalMapRoot : mapRoot;
    const rows = [];
    activeRoot.traverse(o => {
        if (o === activeRoot || o.name === '__preview_gizmo_only__') return;
        if (o.isMesh) {
            const g = o.geometry, t = g ? Math.round((g.index ? g.index.count : g.attributes.position.count) / 3) : 0;
            rows.push({ name: o.name || 'mesh_node', badge: `${t} TRIS`, cls: 'text-emerald-300' });
        } else if (o.userData && o.userData.nodeType) {
            rows.push({ name: o.name, badge: `(${o.position.x.toFixed(1)}, ${o.position.y.toFixed(1)}, ${o.position.z.toFixed(1)})`, cls: 'text-cyan-300' });
        } else if (o.children.length > 0 || o.name.includes('spawn') || o.name.includes('portal')) {
            rows.push({ name: o.name || 'group_node', badge: `NODE (${o.children.length})`, cls: 'text-amber-300' });
        }
    });
    rows.slice(0, 40).forEach(r => {
        const div = document.createElement('div');
        div.className = 'flex items-center justify-between bg-black/50 border border-zinc-800 px-2.5 py-1 rounded text-xs';
        div.innerHTML = `<span class="${r.cls} truncate max-w-[210px]">▸ ${r.name}</span><span class="text-zinc-400">${r.badge}</span>`;
        list.appendChild(div);
    });
}
function buildMapManifestObject() {
    const cleanName = (forgeState.mapName || 'dark_forest_map_v1').trim().replace(/\s+/g, '_');
    const spawns = forgeState.placedRecords.filter(r => r.category === 'SPAWN').map(s => ({ type: s.type, position: [+s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2)], yawRad: +(s.ry || 0).toFixed(3) }));
    const props = forgeState.placedRecords.filter(r => r.category === 'PROP').map(p => ({ type: p.type, position: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], yawRad: +(p.ry || 0).toFixed(3), scale: +(p.scale || 1).toFixed(2) }));
    return {
        mapName: cleanName, fileName: `${cleanName}.glb`, worldSize: forgeState.worldSize, gridRes: forgeState.gridRes,
        waterLevel: forgeState.showWater ? +forgeState.waterLevel.toFixed(2) : null,
        specMeta: { totalTriangles: forgeState.stats.tris, elevationRange: [forgeState.stats.minElev, forgeState.stats.maxElev], flatShading: true, seekerUnitHeightRef: 2.0, coloringMode: forgeState.colorMode === 'TEX64' ? '64x64_NearestFilter_Atlas' : 'DF64_VertexRGB' },
        spawns, propsCount: props.length, props
    };
}

function updateTelemetryAndManifest() {
    const activeRoot = forgeState.sourceMode === 'EXTERNAL' && externalMapRoot ? externalMapRoot : mapRoot;
    let tris = 0; const box = new THREE.Box3();
    activeRoot.updateMatrixWorld(true);
    activeRoot.traverse(o => {
        if (o.name === '__preview_gizmo_only__' || !o.visible) return;
        if (o.isMesh && o.geometry) {
            const g = o.geometry; tris += g.index ? (g.index.count / 3) : (g.attributes.position.count / 3);
            if (o.name !== 'water_plane') box.expandByObject(o);
        }
    });
    let minY = 0, maxY = 0;
    if (forgeState.sourceMode === 'PROCEDURAL' && forgeState.heights) {
        minY = Infinity; maxY = -Infinity;
        for (let i = 0; i < forgeState.heights.length; i++) { if (forgeState.heights[i] < minY) minY = forgeState.heights[i]; if (forgeState.heights[i] > maxY) maxY = forgeState.heights[i]; }
    } else if (!box.isEmpty()) { minY = box.min.y; maxY = box.max.y; }
    const propCount = forgeState.placedRecords.filter(r => r.category === 'PROP').length, spawnCount = forgeState.placedRecords.filter(r => r.category === 'SPAWN').length;
    forgeState.stats = { tris: Math.round(tris), minElev: +minY.toFixed(2), maxElev: +maxY.toFixed(2), propCount, spawnCount };
    document.getElementById('badgeTris').textContent = `TRIS: ${forgeState.stats.tris.toLocaleString()}`;
    const spanW = forgeState.sourceMode === 'EXTERNAL' && !box.isEmpty() ? `${(box.max.x - box.min.x).toFixed(1)}×${(box.max.z - box.min.z).toFixed(1)}u` : `${forgeState.worldSize}×${forgeState.worldSize}u`;
    document.getElementById('badgeScale').textContent = `${spanW} • ELEV: ${forgeState.stats.minElev}..${forgeState.stats.maxElev}u`;
    document.getElementById('badgeNodes').textContent = `PROPS: ${propCount} • SPAWNS: ${spawnCount}`;
    document.getElementById('manifestPreview').textContent = JSON.stringify(buildMapManifestObject(), null, 2);
    renderSceneInspector();
}
function exportBinaryMapGLB() {
    const activeRoot = forgeState.sourceMode === 'EXTERNAL' && externalMapRoot ? externalMapRoot : mapRoot;
    const includeWater = document.getElementById('chkExportWater').checked, includeProps = document.getElementById('chkExportProps').checked;
    const detachedGizmos = [], prevWires = [], prevWaterVis = waterMesh ? waterMesh.visible : false, prevPropsVis = propsGroup.visible, prevSpawnsVis = spawnsGroup.visible;
    if (waterMesh && forgeState.sourceMode === 'PROCEDURAL') waterMesh.visible = forgeState.showWater && includeWater;
    propsGroup.visible = includeProps; spawnsGroup.visible = includeProps;
    activeRoot.traverse(o => {
        if (o.name === '__preview_gizmo_only__' && o.parent) detachedGizmos.push({ parent: o.parent, child: o });
        if (o.isMesh && o.material) { prevWires.push({ mat: o.material, w: o.material.wireframe }); o.material.wireframe = false; }
    });
    detachedGizmos.forEach(item => item.parent.remove(item.child));
    const manifest = buildMapManifestObject(); activeRoot.name = manifest.mapName;
    const restore = () => {
        detachedGizmos.forEach(item => item.parent.add(item.child));
        prevWires.forEach(item => { item.mat.wireframe = item.w; });
        if (waterMesh) waterMesh.visible = prevWaterVis;
        propsGroup.visible = prevPropsVis; spawnsGroup.visible = prevSpawnsVis;
    };
    new GLTFExporter().parse(activeRoot, (res) => { restore(); triggerDownload(new Blob([res], { type: 'model/gltf-binary' }), manifest.fileName); showToast(`EXPORTED ${manifest.fileName} (${forgeState.stats.tris} TRIS)!`, '#38f8a8'); }, (err) => { restore(); showToast(`GLB Export Error: ${err.message || err}`, '#e02844'); }, { binary: true, onlyVisible: true });
}

function exportHeightmapPNG() {
    const res = forgeState.gridRes + 1, c = document.createElement('canvas'); c.width = res; c.height = res;
    const ctx = c.getContext('2d'), img = ctx.createImageData(res, res), minH = forgeState.stats.minElev, span = Math.max(0.01, forgeState.stats.maxElev - minH);
    for (let i = 0; i < forgeState.heights.length; i++) {
        const v = Math.round(THREE.MathUtils.clamp((forgeState.heights[i] - minH) / span, 0, 1) * 255);
        img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    c.toBlob(blob => { triggerDownload(blob, `${forgeState.mapName}_heightmap.png`); showToast('DOWNLOADED HEIGHTMAP .PNG!', '#2cf4e8'); });
}

function generateBlenderTerrainScript() {
    const manifest = buildMapManifestObject(), res = forgeState.gridRes;
    const heightsRounded = Array.from(forgeState.heights).map(v => +v.toFixed(3));
    return [
        `# DARK FOREST 64 — BLENDER 4.x TERRAIN & SPAWN RECONSTRUCTOR`,
        `import bpy, bmesh, json`,
        `MAP_NAME = "${manifest.mapName}"`,
        `GRID_RES, WORLD_SIZE = ${res}, ${forgeState.worldSize.toFixed(2)}`,
        `WATER_LEVEL = ${forgeState.showWater ? forgeState.waterLevel.toFixed(2) : 'None'}`,
        `HEIGHTS = ${JSON.stringify(heightsRounded)}`,
        `SPAWNS = json.loads('${JSON.stringify(manifest.spawns)}')`,
        `col = bpy.data.collections.new(MAP_NAME); bpy.context.scene.collection.children.link(col)`,
        `mesh = bpy.data.meshes.new("terrain_mesh_data"); bm = bmesh.new(); n = GRID_RES + 1; half = WORLD_SIZE * 0.5; step = WORLD_SIZE / GRID_RES; verts = []`,
        `for iz in range(n):\n    vy = -half + iz * step\n    for ix in range(n):\n        verts.append(bm.verts.new((-half + ix * step, vy, HEIGHTS[iz * n + ix])))`,
        `for iz in range(GRID_RES):\n    for ix in range(GRID_RES):\n        v00, v10, v01, v11 = verts[iz*n+ix], verts[iz*n+ix+1], verts[(iz+1)*n+ix], verts[(iz+1)*n+ix+1]\n        for f in (bm.faces.new((v00, v10, v11)), bm.faces.new((v00, v11, v01))): f.smooth = False`,
        `bm.to_mesh(mesh); bm.free(); t_obj = bpy.data.objects.new("terrain_mesh", mesh); col.objects.link(t_obj)`,
        `if WATER_LEVEL is not None: bpy.ops.mesh.primitive_plane_add(size=WORLD_SIZE, location=(0, 0, WATER_LEVEL)); bpy.context.active_object.name = "water_plane"`,
        `for idx, sp in enumerate(SPAWNS):\n    emp = bpy.data.objects.new(f"{sp['type']}_{idx+1}", None); emp.location = (sp['position'][0], -sp['position'][2], sp['position'][1]); col.objects.link(emp)`
    ].join('\n');
}