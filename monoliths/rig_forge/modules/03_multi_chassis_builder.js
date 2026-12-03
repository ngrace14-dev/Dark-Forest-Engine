// ============================================================================
// Dark Forest 64 // Rig Forge - Module 03: Multi-Chassis Procedural Builder
// ============================================================================
let activeRoot = new THREE.Group();
scene.add(activeRoot);
let nodeRefs = {};
let restTransforms = {};
let pivotHelpers = [];

function bakeColoredGeo(geom, hexColor, uvBox = [0, 0, 0.5, 0.5]) {
    const g = geom.index ? geom.toNonIndexed() : geom.clone();
    g.computeVertexNormals();
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color(hexColor);
    const uvAttr = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const shade = forgeState.vertexAO ? THREE.MathUtils.clamp(0.76 + y * 0.24, 0.60, 1.15) : 1.0;
        col[i * 3]     = Math.min(1, c.r * shade);
        col[i * 3 + 1] = Math.min(1, c.g * shade);
        col[i * 3 + 2] = Math.min(1, c.b * shade);
        if (uvAttr) {
            uvAttr.setXY(i, uvBox[0] + uvAttr.getX(i) * (uvBox[2] - uvBox[0]), uvBox[1] + uvAttr.getY(i) * (uvBox[3] - uvBox[1]));
        }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
}

function mergeBakedGeos(geos) {
    let totalVerts = 0;
    geos.forEach(g => { totalVerts += g.attributes.position.count; });
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const col = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    let offset = 0;
    geos.forEach(g => {
        const cnt = g.attributes.position.count;
        pos.set(g.attributes.position.array, offset * 3);
        norm.set(g.attributes.normal.array, offset * 3);
        col.set(g.attributes.color.array, offset * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, offset * 2);
        offset += cnt;
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    return out;
}

function makeTransformed(geom, hex, uvBox, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = geom.clone();
    g.scale(sx, sy, sz);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    return bakeColoredGeo(g, hex, uvBox);
}

function getActiveMaterial() {
    if (forgeState.paintMode === 'TEXTURE64') {
        return new THREE.MeshStandardMaterial({
            map: atlasTexture, roughness: 0.88, metalness: 0.10,
            flatShading: true, wireframe: forgeState.wireframeOn
        });
    }
    return new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: 0.86, metalness: 0.14,
        flatShading: true, wireframe: forgeState.wireframeOn
    });
}

function addNodeMesh(name, geos, parent, px, py, pz, mat) {
    const grp = new THREE.Group();
    grp.name = name;
    grp.position.set(px, py, pz);
    if (geos.length > 0) {
        const mesh = new THREE.Mesh(mergeBakedGeos(geos), mat);
        mesh.name = name + '_mesh';
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        grp.add(mesh);
    }
    parent.add(grp);
    nodeRefs[name] = grp;
    return grp;
}
function buildHumanoidRig(root, mat, segs, c, uv) {
    const bulk = forgeState.bulk, shS = forgeState.shoulderScale, hdS = forgeState.headScale;
    const torsoGeos = [
        makeTransformed(new THREE.CylinderGeometry(0.24 * bulk, 0.21 * bulk, 0.62, segs), c.primary, uv.TORSO, 0, 0.30, 0),
        makeTransformed(new THREE.BoxGeometry(0.46 * bulk, 0.08, 0.30 * bulk), c.trim, uv.TORSO, 0, 0.05, 0)
    ];
    if (forgeState.torso === 'CLOAK' || forgeState.torso === 'TRENCH') {
        torsoGeos.push(makeTransformed(new THREE.CylinderGeometry(0.23 * bulk, 0.35 * bulk, 0.48, segs, 1, false), c.primary, uv.TORSO, 0, -0.18, 0));
    } else if (forgeState.torso === 'PLATE' || forgeState.torso === 'TABARD') {
        torsoGeos.push(makeTransformed(new THREE.CylinderGeometry(0.28 * bulk, 0.20 * bulk, 0.38, segs), c.secondary, uv.TORSO, 0, 0.42, 0.02));
    } else {
        for (let r = 0; r < 3; r++) torsoGeos.push(makeTransformed(new THREE.BoxGeometry(0.38 * bulk, 0.06, 0.26), c.trim, uv.TORSO, 0, 0.22 + r * 0.14, 0));
    }
    if (forgeState.shoulders === 'ASYM' || forgeState.shoulders === 'TWIN') {
        torsoGeos.push(makeTransformed(new THREE.CylinderGeometry(0.14 * shS, 0.17 * shS, 0.18, 6), c.trim, uv.TORSO, -0.32 * bulk, 0.56, 0, 0, 0, 0.3));
        if (forgeState.shoulders === 'TWIN') torsoGeos.push(makeTransformed(new THREE.CylinderGeometry(0.14 * shS, 0.17 * shS, 0.18, 6), c.trim, uv.TORSO, 0.32 * bulk, 0.56, 0, 0, 0, -0.3));
    } else if (forgeState.shoulders === 'SPIKES') {
        torsoGeos.push(makeTransformed(new THREE.ConeGeometry(0.08, 0.36, 5), c.trim, uv.TORSO, -0.32 * bulk, 0.68, 0, 0, 0, 0.4));
        torsoGeos.push(makeTransformed(new THREE.ConeGeometry(0.08, 0.36, 5), c.trim, uv.TORSO, 0.32 * bulk, 0.68, 0, 0, 0, -0.4));
    } else if (forgeState.shoulders === 'PACK') {
        torsoGeos.push(makeTransformed(new THREE.BoxGeometry(0.32, 0.38, 0.18), c.secondary, uv.TORSO, 0, 0.38, -0.22));
        torsoGeos.push(makeTransformed(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 6), c.eyes, uv.TORSO, 0, 0.40, -0.30));
    }
    const torso = addNodeMesh('torso', torsoGeos, root, 0, 0.86, 0, mat);

    const headGeos = [
        makeTransformed(new THREE.CylinderGeometry(0.14 * hdS, 0.15 * hdS, 0.28 * hdS, segs), c.skin, uv.HEAD, 0, 0.16 * hdS, 0),
        makeTransformed(new THREE.BoxGeometry(0.07 * hdS, 0.035 * hdS, 0.04), c.eyes, uv.HEAD, -0.06 * hdS, 0.18 * hdS, 0.13 * hdS),
        makeTransformed(new THREE.BoxGeometry(0.07 * hdS, 0.035 * hdS, 0.04), c.eyes, uv.HEAD, 0.06 * hdS, 0.18 * hdS, 0.13 * hdS)
    ];
    if (forgeState.head === 'HOOD') headGeos.push(makeTransformed(new THREE.ConeGeometry(0.24 * hdS, 0.36 * hdS, 6), c.primary, uv.HEAD, 0, 0.26 * hdS, -0.03, -0.25, 0, 0));
    else if (forgeState.head === 'GREATHELM') headGeos.push(makeTransformed(new THREE.CylinderGeometry(0.17 * hdS, 0.18 * hdS, 0.32 * hdS, 6), c.trim, uv.HEAD, 0, 0.18 * hdS, 0));
    else if (forgeState.head === 'CROW') headGeos.push(makeTransformed(new THREE.ConeGeometry(0.06 * hdS, 0.30 * hdS, 4), c.trim, uv.HEAD, 0, 0.14 * hdS, 0.20 * hdS, Math.PI / 2, 0, 0));
    else if (forgeState.head === 'WENDIGO') {
        headGeos.push(makeTransformed(new THREE.ConeGeometry(0.05, 0.48, 5), c.trim, uv.HEAD, -0.18 * hdS, 0.42 * hdS, -0.02, 0, 0, 0.45));
        headGeos.push(makeTransformed(new THREE.ConeGeometry(0.05, 0.48, 5), c.trim, uv.HEAD, 0.18 * hdS, 0.42 * hdS, -0.02, 0, 0, -0.45));
    } else if (forgeState.head === 'CROWN' || forgeState.head === 'INQUISITOR') {
        for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; headGeos.push(makeTransformed(new THREE.ConeGeometry(0.04, 0.22, 4), c.trim, uv.HEAD, Math.cos(a) * 0.13 * hdS, 0.34 * hdS, Math.sin(a) * 0.13 * hdS)); }
    } else if (forgeState.head === 'HUNTSMAN') {
        headGeos.push(makeTransformed(new THREE.CylinderGeometry(0.32 * hdS, 0.34 * hdS, 0.04, 8), c.primary, uv.HEAD, 0, 0.26 * hdS, 0));
        headGeos.push(makeTransformed(new THREE.ConeGeometry(0.17 * hdS, 0.26 * hdS, 6), c.primary, uv.HEAD, 0, 0.38 * hdS, 0));
    }
    addNodeMesh('head', headGeos, torso, 0, 0.64, 0, mat);

    const makeArm = (side) => {
        const s = side === 'left' ? -1 : 1;
        const g = [
            makeTransformed(new THREE.CylinderGeometry(0.08 * bulk, 0.07 * bulk, 0.30, segs), c.secondary, uv.ARMS, 0, -0.15, 0),
            makeTransformed(new THREE.CylinderGeometry(0.075 * bulk, 0.095 * bulk, 0.28, segs), c.primary, uv.ARMS, 0, -0.42, 0.03, -0.12, 0, 0),
            makeTransformed(new THREE.BoxGeometry(0.10, 0.10, 0.11), c.skin, uv.ARMS, 0, -0.58, 0.05)
        ];
        if (forgeState.arms === 'CLAWS') g.push(makeTransformed(new THREE.ConeGeometry(0.03, 0.24, 4), c.trim, uv.ARMS, 0, -0.72, 0.08, Math.PI, 0, 0));
        return addNodeMesh(`${side}_arm`, g, torso, s * (0.29 * bulk * shS), 0.54, 0, mat);
    };
    makeArm('left');
    const rArm = makeArm('right');
    addNodeMesh('blade_anchor', [], rArm, 0, -0.58, 0.07, mat);

    const makeLeg = (side) => {
        const s = side === 'left' ? -1 : 1;
        const g = [
            makeTransformed(new THREE.CylinderGeometry(0.105 * bulk, 0.085 * bulk, 0.38, segs), c.secondary, uv.LEGS, 0, -0.19, 0),
            makeTransformed(new THREE.CylinderGeometry(0.085 * bulk, 0.10 * bulk, 0.38, segs), forgeState.legs === 'GREAVES' ? c.trim : c.primary, uv.LEGS, 0, -0.56, 0),
            makeTransformed(new THREE.BoxGeometry(0.13 * bulk, 0.10, 0.24), c.primary, uv.LEGS, 0, -0.79, 0.05)
        ];
        return addNodeMesh(`${side}_leg`, g, torso, s * 0.135 * bulk, -0.02, 0, mat);
    };
    makeLeg('left'); makeLeg('right');
}
function buildQuadrupedRig(root, mat, segs, c, uv) {
    const bulk = forgeState.bulk, shS = forgeState.shoulderScale, hdS = forgeState.headScale;
    const torsoGeos = [
        makeTransformed(new THREE.CylinderGeometry(0.26 * bulk, 0.23 * bulk, 1.05, segs), c.primary, uv.TORSO, 0, 0, 0, Math.PI / 2, 0, 0),
        makeTransformed(new THREE.CylinderGeometry(0.28 * bulk, 0.25 * bulk, 0.45, segs), c.secondary, uv.TORSO, 0, 0.04, 0.28, Math.PI / 2, 0, 0)
    ];
    if (forgeState.shoulders === 'SPIKES') {
        for (let i = 0; i < 4; i++) torsoGeos.push(makeTransformed(new THREE.ConeGeometry(0.05, 0.24, 4), c.trim, uv.TORSO, 0, 0.28 * bulk, 0.35 - i * 0.24));
    }
    const torso = addNodeMesh('torso', torsoGeos, root, 0, 0.72, 0, mat);

    const headGeos = [
        makeTransformed(new THREE.CylinderGeometry(0.14 * hdS, 0.18 * hdS, 0.34 * hdS, segs), c.primary, uv.HEAD, 0, 0.12 * hdS, 0.12, 0.5, 0, 0),
        makeTransformed(new THREE.BoxGeometry(0.18 * hdS, 0.16 * hdS, 0.30 * hdS), c.skin, uv.HEAD, 0, 0.20 * hdS, 0.32 * hdS),
        makeTransformed(new THREE.BoxGeometry(0.05, 0.04, 0.04), c.eyes, uv.HEAD, -0.08 * hdS, 0.24 * hdS, 0.40 * hdS),
        makeTransformed(new THREE.BoxGeometry(0.05, 0.04, 0.04), c.eyes, uv.HEAD, 0.08 * hdS, 0.24 * hdS, 0.40 * hdS)
    ];
    if (forgeState.head === 'WENDIGO') {
        headGeos.push(makeTransformed(new THREE.ConeGeometry(0.045, 0.56, 5), c.trim, uv.HEAD, -0.20 * hdS, 0.46 * hdS, 0.24, 0, 0, 0.45));
        headGeos.push(makeTransformed(new THREE.ConeGeometry(0.045, 0.56, 5), c.trim, uv.HEAD, 0.20 * hdS, 0.46 * hdS, 0.24, 0, 0, -0.45));
    } else {
        headGeos.push(makeTransformed(new THREE.ConeGeometry(0.05, 0.18, 4), c.secondary, uv.HEAD, -0.08 * hdS, 0.34 * hdS, 0.22));
        headGeos.push(makeTransformed(new THREE.ConeGeometry(0.05, 0.18, 4), c.secondary, uv.HEAD, 0.08 * hdS, 0.34 * hdS, 0.22));
    }
    const head = addNodeMesh('head', headGeos, torso, 0, 0.12, 0.50, mat);
    addNodeMesh('blade_anchor', [], head, 0, 0.18, 0.46, mat);

    const makeQuadLeg = (name, x, z) => addNodeMesh(name, [
        makeTransformed(new THREE.CylinderGeometry(0.09 * bulk, 0.065 * bulk, 0.36, 6), c.secondary, uv.LEGS, 0, -0.18, 0),
        makeTransformed(new THREE.CylinderGeometry(0.065 * bulk, 0.08 * bulk, 0.36, 6), c.primary, uv.LEGS, 0, -0.52, 0),
        makeTransformed(new THREE.BoxGeometry(0.11, 0.08, 0.16), c.trim, uv.LEGS, 0, -0.70, 0.04)
    ], torso, x * bulk * shS, -0.02, z, mat);
    makeQuadLeg('left_arm', -0.22, 0.36); makeQuadLeg('right_arm', 0.22, 0.36);
    makeQuadLeg('left_leg', -0.22, -0.38); makeQuadLeg('right_leg', 0.22, -0.38);

    addNodeMesh('tail', [
        makeTransformed(new THREE.ConeGeometry(0.11 * bulk, 0.68, 6), c.primary, uv.LEGS, 0, -0.10, -0.32, -1.15, 0, 0)
    ], torso, 0, 0.06, -0.52, mat);
}

function buildArachnidRig(root, mat, segs, c, uv) {
    const bulk = forgeState.bulk, shS = forgeState.shoulderScale;
    const torso = addNodeMesh('torso', [
        makeTransformed(new THREE.DodecahedronGeometry(0.32 * bulk, 0), c.primary, uv.TORSO, 0, 0.05, 0.18),
        makeTransformed(new THREE.BoxGeometry(0.42 * bulk, 0.14, 0.34 * bulk), c.trim, uv.TORSO, 0, 0.14, 0.18)
    ], root, 0, 0.56, 0, mat);

    const head = addNodeMesh('head', [
        makeTransformed(new THREE.BoxGeometry(0.26 * bulk, 0.18, 0.24), c.secondary, uv.HEAD, 0, 0, 0.10),
        makeTransformed(new THREE.BoxGeometry(0.05, 0.05, 0.04), c.eyes, uv.HEAD, -0.08, 0.04, 0.22),
        makeTransformed(new THREE.BoxGeometry(0.05, 0.05, 0.04), c.eyes, uv.HEAD, 0.08, 0.04, 0.22),
        makeTransformed(new THREE.ConeGeometry(0.04, 0.22, 4), c.trim, uv.HEAD, -0.09, -0.05, 0.25, Math.PI * 0.6, 0, 0),
        makeTransformed(new THREE.ConeGeometry(0.04, 0.22, 4), c.trim, uv.HEAD, 0.09, -0.05, 0.25, Math.PI * 0.6, 0, 0)
    ], torso, 0, 0.02, 0.44, mat);
    addNodeMesh('blade_anchor', [], head, 0, -0.04, 0.30, mat);

    const makeSpiderPair = (name, side, z1, z2) => {
        const s = side === 'left' ? -1 : 1, g = [];
        [z1, z2].forEach(zo => {
            g.push(makeTransformed(new THREE.CylinderGeometry(0.045, 0.035, 0.46, 5), c.secondary, uv.ARMS, s * 0.22, 0.12, zo, 0, 0, s * -0.95));
            g.push(makeTransformed(new THREE.CylinderGeometry(0.038, 0.02, 0.58, 5), c.primary, uv.ARMS, s * 0.48, -0.20, zo, 0, 0, s * 0.28));
        });
        return addNodeMesh(name, g, torso, s * 0.16 * shS, -0.04, 0, mat);
    };
    makeSpiderPair('left_arm', 'left', 0.26, 0.08); makeSpiderPair('right_arm', 'right', 0.26, 0.08);
    makeSpiderPair('left_leg', 'left', -0.10, -0.28); makeSpiderPair('right_leg', 'right', -0.10, -0.28);

    addNodeMesh('tail', [
        makeTransformed(new THREE.DodecahedronGeometry(0.42 * bulk, 0), c.secondary, uv.LEGS, 0, 0.14, -0.34),
        makeTransformed(new THREE.ConeGeometry(0.14 * bulk, 0.34, 5), c.trim, uv.LEGS, 0, 0.18, -0.78, -Math.PI / 2, 0, 0)
    ], torso, 0, 0.06, -0.26, mat);
}
function buildDragonRig(root, mat, segs, c, uv) {
    const bulk = forgeState.bulk, shS = forgeState.shoulderScale, hdS = forgeState.headScale;
    const torso = addNodeMesh('torso', [
        makeTransformed(new THREE.CylinderGeometry(0.28 * bulk, 0.24 * bulk, 1.15, segs), c.primary, uv.TORSO, 0, 0.05, 0, Math.PI / 2 - 0.12, 0, 0),
        makeTransformed(new THREE.BoxGeometry(0.40 * bulk, 0.22 * bulk, 0.72), c.secondary, uv.TORSO, 0, -0.06, 0.14),
        makeTransformed(new THREE.ConeGeometry(0.06, 0.28, 4), c.trim, uv.TORSO, 0, 0.30, 0.22),
        makeTransformed(new THREE.ConeGeometry(0.06, 0.26, 4), c.trim, uv.TORSO, 0, 0.28, -0.04)
    ], root, 0, 0.96, 0, mat);

    const head = addNodeMesh('head', [
        makeTransformed(new THREE.CylinderGeometry(0.13 * hdS, 0.18 * hdS, 0.46, segs), c.primary, uv.HEAD, 0, 0.22, 0.16, 0.45, 0, 0),
        makeTransformed(new THREE.BoxGeometry(0.24 * hdS, 0.20 * hdS, 0.42 * hdS), c.primary, uv.HEAD, 0, 0.42, 0.40),
        makeTransformed(new THREE.BoxGeometry(0.18 * hdS, 0.08 * hdS, 0.34 * hdS), c.secondary, uv.HEAD, 0, 0.30, 0.42),
        makeTransformed(new THREE.BoxGeometry(0.06, 0.045, 0.04), c.eyes, uv.HEAD, -0.11 * hdS, 0.46, 0.52),
        makeTransformed(new THREE.BoxGeometry(0.06, 0.045, 0.04), c.eyes, uv.HEAD, 0.11 * hdS, 0.46, 0.52),
        makeTransformed(new THREE.ConeGeometry(0.055, 0.42, 5), c.trim, uv.HEAD, -0.14 * hdS, 0.58, 0.24, -0.55, 0, 0.32),
        makeTransformed(new THREE.ConeGeometry(0.055, 0.42, 5), c.trim, uv.HEAD, 0.14 * hdS, 0.58, 0.24, -0.55, 0, -0.32)
    ], torso, 0, 0.22, 0.52, mat);
    addNodeMesh('blade_anchor', [], head, 0, 0.34, 0.62, mat);

    const makeWing = (name, side) => {
        const s = side === 'left' ? -1 : 1;
        return addNodeMesh(name, [
            makeTransformed(new THREE.CylinderGeometry(0.055, 0.045, 0.68 * shS, 6), c.trim, uv.ARMS, s * 0.34 * shS, 0.24, 0, 0, 0, s * -1.05),
            makeTransformed(new THREE.BoxGeometry(0.75 * shS, 0.03, 0.52), c.secondary, uv.ARMS, s * 0.52 * shS, 0.14, -0.22, 0.1, s * 0.18, s * 0.15),
            makeTransformed(new THREE.ConeGeometry(0.04, 0.78 * shS, 4), c.trim, uv.ARMS, s * 0.92 * shS, 0.18, -0.10, 0, 0, s * -1.42),
            makeTransformed(new THREE.BoxGeometry(0.55 * shS, 0.025, 0.48), c.primary, uv.ARMS, s * 1.02 * shS, 0.04, -0.26, 0.12, 0, s * -0.18)
        ], torso, s * 0.24 * bulk, 0.20, 0.18, mat);
    };
    makeWing(forgeState.wingsAsArms ? 'left_arm' : 'left_wing', 'left');
    makeWing(forgeState.wingsAsArms ? 'right_arm' : 'right_wing', 'right');

    const makeDragLeg = (name, side) => {
        const s = side === 'left' ? -1 : 1;
        return addNodeMesh(name, [
            makeTransformed(new THREE.CylinderGeometry(0.14 * bulk, 0.10 * bulk, 0.46, 6), c.primary, uv.LEGS, 0, -0.22, 0),
            makeTransformed(new THREE.CylinderGeometry(0.09 * bulk, 0.11 * bulk, 0.42, 6), c.secondary, uv.LEGS, 0, -0.58, -0.05),
            makeTransformed(new THREE.BoxGeometry(0.18, 0.10, 0.28), c.trim, uv.LEGS, 0, -0.82, 0.06)
        ], torso, s * 0.26 * bulk, -0.08, -0.14, mat);
    };
    makeDragLeg('left_leg', 'left'); makeDragLeg('right_leg', 'right');

    addNodeMesh('tail', [
        makeTransformed(new THREE.ConeGeometry(0.18 * bulk, 1.35, 6), c.primary, uv.LEGS, 0, -0.08, -0.66, -1.42, 0, 0),
        makeTransformed(new THREE.ConeGeometry(0.14, 0.30, 4), c.trim, uv.LEGS, 0, -0.12, -1.36, -Math.PI / 2, 0, 0)
    ], torso, 0, 0.02, -0.55, mat);
}

function buildPropAsset(root, mat, c, uv) {
    if (forgeState.presetId === 'anchor_stone') {
        addNodeMesh('torso', [
            makeTransformed(new THREE.CylinderGeometry(0.32, 0.55, 1.80, 6), c.primary, uv.TORSO, 0, 0.90, 0),
            makeTransformed(new THREE.BoxGeometry(0.45, 0.12, 0.45), c.trim, uv.TORSO, 0, 1.45, 0),
            makeTransformed(new THREE.OctahedronGeometry(0.22, 0), c.eyes, uv.HEAD, 0, 1.98, 0)
        ], root, 0, 0, 0, mat);
    } else {
        addNodeMesh('torso', [
            makeTransformed(new THREE.BoxGeometry(1.10, 0.85, 0.85), c.primary, uv.TORSO, 0, 0.425, 0),
            makeTransformed(new THREE.BoxGeometry(1.14, 0.10, 0.89), c.secondary, uv.TORSO, 0, 0.10, 0),
            makeTransformed(new THREE.BoxGeometry(1.14, 0.10, 0.89), c.secondary, uv.TORSO, 0, 0.75, 0),
            makeTransformed(new THREE.CylinderGeometry(0.16, 0.16, 0.70, 6), c.trim, uv.HEAD, 0, 0.45, 0.38, 0, 0, Math.PI / 2)
        ], root, 0, 0, 0, mat);
    }
}

function finalizeAndNormalizeRoot(root) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    if (!box.isEmpty()) {
        if (forgeState.lockHeight) {
            const h = Math.max(0.01, box.max.y - box.min.y);
            root.scale.setScalar(2.0 / h);
            root.updateMatrixWorld(true);
            box.setFromObject(root);
        }
        root.position.y -= box.min.y;
        root.updateMatrixWorld(true);
    }
    restTransforms = {};
    Object.keys(nodeRefs).forEach(k => {
        restTransforms[k] = { pos: nodeRefs[k].position.clone(), rot: nodeRefs[k].rotation.clone() };
    });
    attachTestWeapon();
    rebuildPivotHelpers();
    updateTelemetryBadges();
    refreshManifestOutputs();
    refreshNodeValidationPanel();
}

function rebuildActiveAsset() {
    if (forgeState.isExternalMode) return;
    if (forgeState.customInflatedGroup) {
        scene.remove(activeRoot);
        activeRoot = forgeState.customInflatedGroup;
        scene.add(activeRoot);
        finalizeAndNormalizeRoot(activeRoot);
        return;
    }
    scene.remove(activeRoot);
    activeRoot = new THREE.Group();
    activeRoot.name = forgeState.modelName || 'unbound_seeker_v1';
    nodeRefs = {};
    const mat = getActiveMaterial(), segs = forgeState.polySegs, c = forgeState.colors;
    const uv = { TORSO: [0, 0.5, 0.5, 1.0], HEAD: [0.5, 0.5, 1.0, 1.0], ARMS: [0, 0, 0.5, 0.5], LEGS: [0.5, 0, 1.0, 0.5] };

    if (forgeState.chassis === 'QUADRUPED') buildQuadrupedRig(activeRoot, mat, segs, c, uv);
    else if (forgeState.chassis === 'ARACHNID') buildArachnidRig(activeRoot, mat, segs, c, uv);
    else if (forgeState.chassis === 'DRAGON') buildDragonRig(activeRoot, mat, segs, c, uv);
    else if (forgeState.chassis === 'PROP') buildPropAsset(activeRoot, mat, c, uv);
    else buildHumanoidRig(activeRoot, mat, segs, c, uv);

    scene.add(activeRoot);
    finalizeAndNormalizeRoot(activeRoot);
}