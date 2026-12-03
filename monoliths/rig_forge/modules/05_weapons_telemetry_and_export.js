// ============================================================================
// Dark Forest 64 // Rig Forge - Module 05: Weapons, Telemetry & Export Pipeline
// ============================================================================
let testWeaponMesh = null;

function buildTestWeaponMesh(type) {
    const g = new THREE.Group();
    g.name = '__preview_weapon__';
    if (type === 'NONE') return g;
    const matMetal = new THREE.MeshStandardMaterial({ color: 0xb1bcd1, flatShading: true, roughness: 0.45, metalness: 0.7 });
    const matRune = new THREE.MeshStandardMaterial({ color: 0x2cf4e8, emissive: 0x117a82, flatShading: true });
    const matWood = new THREE.MeshStandardMaterial({ color: 0x422b1a, flatShading: true, roughness: 0.9 });

    if (type === 'CLEAVER') {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.55, 6), matWood); shaft.rotation.x = Math.PI / 2; shaft.position.z = 0.22;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.85), matMetal); blade.position.set(0, 0.06, 0.62);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.82), matRune); edge.position.set(0, 0.16, 0.62);
        g.add(shaft, blade, edge);
    } else if (type === 'BOLTCASTER') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.65), matMetal); body.position.z = 0.28;
        const prod = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.045, 0.06), matMetal); prod.position.set(0, 0.02, 0.55);
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 5), matRune); bolt.rotation.x = Math.PI / 2; bolt.position.set(0, 0.09, 0.35);
        g.add(body, prod, bolt);
    } else if (type === 'HALBERD') {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.95, 6), matWood); pole.rotation.x = Math.PI / 2; pole.position.z = 0.48;
        const axe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.28, 0.32), matMetal); axe.position.set(0, 0.12, 1.32);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.30, 4), matRune); tip.rotation.x = Math.PI / 2; tip.position.set(0, 0, 1.56);
        g.add(pole, axe, tip);
    } else {
        const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.95, 6), matWood); haft.rotation.x = Math.PI / 2; haft.position.z = 0.38;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.08), matMetal); head.position.set(0, 0, 0.80);
        g.add(haft, head);
    }
    return g;
}

function attachTestWeapon() {
    if (testWeaponMesh && testWeaponMesh.parent) testWeaponMesh.parent.remove(testWeaponMesh);
    testWeaponMesh = null;
    if (forgeState.chassis === 'PROP') return;
    const anchor = nodeRefs.blade_anchor || nodeRefs.right_arm || nodeRefs.head;
    if (anchor && forgeState.testWeapon !== 'NONE') {
        testWeaponMesh = buildTestWeaponMesh(forgeState.testWeapon);
        anchor.add(testWeaponMesh);
    }
}

function rebuildPivotHelpers() {
    pivotHelpers.forEach(h => { if (h.parent) h.parent.remove(h); });
    pivotHelpers = [];
    if (!forgeState.pivotsOn) return;
    Object.entries(nodeRefs).forEach(([k, node]) => {
        if (!node) return;
        const dot = new THREE.Mesh(
            new THREE.OctahedronGeometry(k === 'blade_anchor' ? 0.055 : 0.04, 0),
            new THREE.MeshBasicMaterial({ color: k === 'blade_anchor' ? 0xffbe3c : 0x2cf4e8, depthTest: false, transparent: true, opacity: 0.9 })
        );
        dot.name = '__pivot_helper__';
        dot.renderOrder = 999;
        node.add(dot);
        pivotHelpers.push(dot);
    });
}
function updateTelemetryBadges() {
    let tris = 0;
    activeRoot.traverse(obj => {
        if (obj.isMesh && !obj.name.startsWith('__')) {
            const g = obj.geometry;
            tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
        }
    });
    tris = Math.round(tris);
    const plan = BODY_PLANS[forgeState.chassis] || BODY_PLANS.HUMANOID;
    const [, bMax] = plan.polyBudget;
    const bTris = document.getElementById('badgeTris');
    bTris.textContent = `TRIS: ${tris}`;
    bTris.className = tris <= bMax
        ? 'px-2 py-0.5 rounded border border-emerald-500/50 bg-emerald-950/40 text-emerald-300'
        : 'px-2 py-0.5 rounded border border-red-400 bg-red-950/50 text-red-300';

    const box = new THREE.Box3().setFromObject(activeRoot);
    const h = box.isEmpty() ? 0 : (box.max.y - box.min.y);
    document.getElementById('badgeScale').textContent = `HEIGHT: ${h.toFixed(2)}u • PIVOT: (0,${box.min.y.toFixed(2)},0)`;

    const req = getRequiredNodesForPlan(forgeState.chassis, forgeState.wingsAsArms);
    const present = req.filter(k => Boolean(nodeRefs[k])).length;
    document.getElementById('badgeNodes').textContent = `NODES: ${present}/${req.length} ${present === req.length ? 'READY' : 'WARN'}`;
}

function refreshManifestOutputs() {
    const id = (forgeState.modelName || 'custom_asset_v1').trim();
    const manifest = {
        id,
        glbPath: `./assets/models/${id}.glb`,
        chassis: forgeState.chassis,
        wingsAsArms: forgeState.chassis === 'DRAGON' ? forgeState.wingsAsArms : undefined,
        scale: Number(forgeState.manifestScale || 1.0),
        textureFilter: 'NearestFilter',
        flatShading: true,
        nodeMap: Object.fromEntries(getRequiredNodesForPlan(forgeState.chassis, forgeState.wingsAsArms).map(k => [k, forgeState.nodeMap[k] || k]))
    };
    document.getElementById('outManifestJson').textContent = JSON.stringify(manifest, null, 2);

    const reqList = JSON.stringify(getRequiredNodesForPlan(forgeState.chassis, forgeState.wingsAsArms));
    document.getElementById('outBlenderPy').textContent = [
        `# Dark Forest 64 // Blender 4.x Auto-Rig & .GLB Export (${forgeState.chassis})`,
        `import bpy`,
        `REQUIRED_NODES = ${reqList}`,
        `for obj in bpy.context.selected_objects:`,
        `    if obj.type == 'MESH':`,
        `        for p in obj.data.polygons: p.use_smooth = False`,
        `bpy.ops.export_scene.gltf(filepath="${id}.glb", export_format='GLB', export_apply=True)`
    ].join('\n');
}

function exportCleanGlb() {
    const clone = activeRoot.clone(true);
    const toRemove = [];
    clone.traverse(o => { if (o.name.startsWith('__')) toRemove.push(o); });
    toRemove.forEach(o => { if (o.parent) o.parent.remove(o); });
    restoreRigRestPose(nodeRefs, restTransforms);

    new GLTFExporter().parse(clone, (bin) => {
        const blob = new Blob([bin], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(forgeState.modelName || 'dark_forest_asset').trim()}.glb`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        showToast(`EXPORTED ${a.download}!`);
    }, (err) => {
        showToast('EXPORT ERROR: ' + (err?.message || err));
    }, { binary: true });
}