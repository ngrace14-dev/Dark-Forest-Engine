// ============================================================================
// Dark Forest Engine - Movement Studio Character Rig & Arsenal Builder
// File: src/render_core/kinematics/studio_rig_builder.js
// ============================================================================

import { KINEMATICS_CONSTANTS, LOOMIS_8_HEAD_CANON } from './solver.js';
import { WEAPON_CONFIGS, ARMOR_PALETTES, GEAR_SLOT_WEIGHTS, QUAD_PROPS } from './presets.js';
import { makeShoulderExoskeleton } from './shoulder_rcm.js';
import { remeshMeshToTexture } from '../texture_remesher.js';
import { mountFemaleMannequinToRig, applyFemaleShaderMode } from './female_mannequin_builder.js';

function _morphSixGroupBox(THREE, segs, warpFn) {
    const geo = new THREE.BoxGeometry(1, 1, 1, segs, segs, segs);
    const pos = geo.attributes.position;
    const out = [0, 0, 0];
    for (let i = 0; i < pos.count; i++) {
        warpFn(pos.getX(i), pos.getY(i), pos.getZ(i), out);
        pos.setXYZ(i, out[0], out[1], out[2]);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
}

function _cubeToSphereDir(nx, ny, nz) {
    const x2 = nx * nx, y2 = ny * ny, z2 = nz * nz;
    return [
        nx * Math.sqrt(Math.max(0, 1 - y2 * 0.5 - z2 * 0.5 + (y2 * z2) / 3)),
        ny * Math.sqrt(Math.max(0, 1 - z2 * 0.5 - x2 * 0.5 + (z2 * x2) / 3)),
        nz * Math.sqrt(Math.max(0, 1 - x2 * 0.5 - y2 * 0.5 + (x2 * y2) / 3))
    ];
}

// Loomis Head: Sphere with sliced cranium sides + tapering jaw wedge (height = 0.225m = 1 Head Unit)
export function createLoomisHeadGeometry(THREE) {
    const segs = 6;
    return _morphSixGroupBox(THREE, segs, (px, py, pz, out) => {
        const nx = px * 2, ny = py * 2, nz = pz * 2;
        const [sx, sy, sz] = _cubeToSphereDir(nx, ny, nz);
        const bx = sx * 0.80 + nx * 0.20;
        const by = sy * 0.82 + ny * 0.18;
        const bz = sz * 0.80 + nz * 0.20;
        const v = Math.max(-1, Math.min(1, by));
        const jawT = Math.max(0, Math.min(1, (0.08 - v) / 1.08));
        const browRidge = Math.exp(-Math.pow((v - 0.16) * 5.0, 2)) * Math.max(0, bz);
        const widthBase = 0.084 * (1.0 - 0.58 * Math.pow(jawT, 1.35));
        let x = bx * widthBase;
        const sliceLimit = 0.072 * (1.0 - 0.50 * Math.pow(jawT, 1.35));
        if (Math.abs(x) > sliceLimit) x = Math.sign(x) * (sliceLimit + (Math.abs(x) - sliceLimit) * 0.25);
        const depthScale = 0.098 * (1.0 - 0.42 * Math.pow(jawT, 1.4));
        const zShift = 0.022 * jawT - 0.006 * (1 - jawT) + browRidge * 0.010;
        const z = bz * depthScale + zShift;
        const underCut = jawT * Math.max(0, -bz) * 0.036;
        const y = 0.0995 + v * 0.1125 + underCut;
        out[0] = x; out[1] = y; out[2] = z;
    });
}

// Loomis Ribcage: Egg / Oval Barrel tilted slightly backward at top, widest at 8th rib, inverted-U thoracic arch
export function createLoomisRibcageGeometry(THREE, widthScale = 1.0) {
    const segs = 6;
    return _morphSixGroupBox(THREE, segs, (px, py, pz, out) => {
        const nx = px * 2, ny = py * 2, nz = pz * 2;
        const [sx, sy, sz] = _cubeToSphereDir(nx, ny, nz);
        const bx = sx * 0.72 + nx * 0.28;
        const by = sy * 0.78 + ny * 0.22;
        const bz = sz * 0.72 + nz * 0.28;
        const v = Math.max(-1, Math.min(1, by));
        const ribCurve = 0.80 + 0.20 * Math.cos((v + 0.10) * 1.45);
        const topClavicleTaper = v > 0.35 ? 1.0 - 0.12 * ((v - 0.35) / 0.65) : 1.0;
        const halfW = 0.172 * widthScale * ribCurve * topClavicleTaper;
        const halfD = 0.104 * (0.76 + 0.24 * Math.cos((v - 0.12) * 1.55));
        const x = bx * halfW;
        let z = bz * halfD - 0.014 * v;
        let y = 0.010 + v * 0.155;
        if (bz > 0.18 && v < -0.12 && Math.abs(bx) < 0.62) {
            const archSpan = Math.max(0, 1.0 - Math.pow(bx / 0.62, 2));
            const archDepth = Math.max(0, (-0.12 - v) / 0.88);
            const archCut = archSpan * archDepth;
            z -= archCut * 0.032;
            y += archCut * 0.026;
        }
        if (bz > 0.25 && v > -0.05 && v < 0.58) {
            const pec = Math.sin(((v + 0.05) / 0.63) * Math.PI) * (1.0 - Math.pow(Math.abs(bx) * 0.5, 2));
            z += pec * 0.012;
        }
        out[0] = x; out[1] = y; out[2] = z;
    });
}

// Loomis Pelvis: Box / "Underwear Wedge" (tapered briefs volume down to Mark 4 crotch)
export function createLoomisPelvisGeometry(THREE, widthScale = 1.0) {
    const segs = 4;
    return _morphSixGroupBox(THREE, segs, (px, py, pz, out) => {
        const nx = px * 2, ny = py * 2, nz = pz * 2;
        const v = Math.max(-1, Math.min(1, ny));
        const crotchT = Math.max(0, Math.min(1, (0.35 - v) / 1.35));
        const halfW = 0.144 * widthScale * (1.0 - 0.68 * Math.pow(crotchT, 1.25));
        const halfD = 0.086 * (1.0 - 0.36 * Math.pow(crotchT, 1.35));
        const glute = nz < 0 ? 0.010 * Math.sin((1 - crotchT) * Math.PI * 0.8) : 0;
        out[0] = nx * halfW;
        out[1] = 0.0085 + v * 0.0635;
        out[2] = nz * halfD - glute;
    });
}

// Anatomical calf/shin tapering cylinder with gastrocnemius belly & Achilles taper at Mark 7
export function createAnatomicalCalfGeometry(THREE, length) {
    const pts = [
        new THREE.Vector2(0.030, -length),
        new THREE.Vector2(0.032, -length * 0.78),
        new THREE.Vector2(0.045, -length * 0.50),
        new THREE.Vector2(0.051, -length * 0.30),
        new THREE.Vector2(0.046, -length * 0.10),
        new THREE.Vector2(0.042, 0.0)
    ];
    const geo = new THREE.LatheGeometry(pts, 14);
    geo.scale(0.94, 1.0, 1.08);
    geo.computeVertexNormals();
    return geo;
}

// Doorstop-style triangular wedge foot (1 full head length = 0.225m)
export function createDoorstopFootGeometry(THREE, ankleH = 0.055, footLen = 0.225) {
    if (typeof THREE.Shape === 'function' && typeof THREE.ExtrudeGeometry === 'function') {
        const shape = new THREE.Shape();
        const zBack = -0.045;
        const zToe = zBack + footLen;
        const yBot = -ankleH;
        shape.moveTo(zBack, yBot);
        shape.lineTo(zToe, yBot);
        shape.lineTo(zToe, yBot + 0.017);
        shape.lineTo(zBack + footLen * 0.36, yBot + ankleH * 0.86);
        shape.lineTo(zBack + 0.012, yBot + ankleH);
        shape.lineTo(zBack, yBot + ankleH * 0.82);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, {
            depth: 0.088,
            bevelEnabled: true,
            bevelThickness: 0.005,
            bevelSize: 0.004,
            bevelSegments: 2
        });
        geo.translate(0, 0, -0.044);
        geo.rotateY(-Math.PI * 0.5);
        geo.computeVertexNormals();
        return geo;
    }
    const fallback = new THREE.BoxGeometry(0.094, ankleH, footLen);
    fallback.translate(0, -ankleH * 0.5, footLen * 0.5 - 0.045);
    return fallback;
}

const _studioBumpCache = new Map();

export function createStudioBumpTexture(THREE, type = 'cloth') {
    if (!THREE || typeof document === 'undefined' || !THREE.CanvasTexture) return null;
    if (_studioBumpCache.has(type)) return _studioBumpCache.get(type);
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext?.('2d');
    if (ctx?.fillRect) {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, 256, 256);
        if (type === 'cloth') {
            for (let y = 0; y < 256; y += 3) {
                ctx.fillStyle = y % 6 === 0 ? '#969696' : '#6c6c6c';
                ctx.fillRect(0, y, 256, 1.5);
            }
            for (let x = 0; x < 256; x += 4) {
                ctx.fillStyle = 'rgba(255,255,255,0.08)';
                ctx.fillRect(x, 0, 1, 256);
            }
        } else if (type === 'armor') {
            for (let y = 0; y < 256; y += 32) {
                ctx.fillStyle = '#505050'; ctx.fillRect(0, y, 256, 3);
                ctx.fillStyle = '#a8a8a8'; ctx.fillRect(0, y + 3, 256, 2);
            }
        } else if (type === 'floor' && typeof ctx.strokeRect === 'function') {
            ctx.strokeStyle = '#383838'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 252, 252);
            ctx.strokeStyle = '#9a9a9a'; ctx.lineWidth = 2; ctx.strokeRect(6, 6, 244, 244);
        }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    if (type === 'cloth') tex.repeat.set(3, 3);
    else if (type === 'floor') tex.repeat.set(24, 24);
    tex.needsUpdate = true;
    _studioBumpCache.set(type, tex);
    return tex;
}

export function createToothedGear(THREE, radius, thickness, teethCount, color, metalness = 0.55) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness });
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, thickness, 20), mat);
    group.add(hub);
    const toothGeo = new THREE.BoxGeometry(radius * 0.34, thickness * 0.92, radius * 0.38);
    for (let i = 0; i < teethCount; i++) {
        const a = (i / teethCount) * Math.PI * 2;
        const t = new THREE.Mesh(toothGeo, mat);
        t.position.set(Math.cos(a) * radius * 1.06, 0, Math.sin(a) * radius * 1.06);
        t.rotation.y = -a;
        group.add(t);
    }
    return group;
}

export function buildStudioMaterials(THREE, palette = {}) {
    const clothBump = createStudioBumpTexture(THREE, 'cloth');
    const armorBump = createStudioBumpTexture(THREE, 'armor');
    const primary = new THREE.MeshStandardMaterial({ color: palette.primary ?? palette.tunic ?? 0x29a3e8, roughness: 0.38, metalness: 0.14, bumpMap: armorBump || null, bumpScale: 0.01 });
    const dark = new THREE.MeshStandardMaterial({ color: palette.dark ?? palette.pants ?? 0x0f172a, roughness: 0.36, metalness: 0.45 });
    const trim = new THREE.MeshStandardMaterial({ color: palette.trim ?? palette.gold ?? 0xfacc15, roughness: 0.30, metalness: 0.45 });
    const skin = new THREE.MeshStandardMaterial({ color: palette.skin ?? 0x29a3e8, roughness: 0.42, metalness: 0.12 });
    const leather = new THREE.MeshStandardMaterial({ color: palette.leather ?? palette.wood ?? 0x78350f, roughness: 0.65, metalness: 0.1 });
    const steel = new THREE.MeshStandardMaterial({ color: palette.steel ?? 0x94a3b8, roughness: 0.28, metalness: 0.72 });
    const hamon = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.10, metalness: 0.98, emissive: 0x38bdf8, emissiveIntensity: 0.16 });
    const scabbard = new THREE.MeshStandardMaterial({ color: palette.scabbard ?? 0x0f172a, roughness: 0.35, metalness: 0.45 });
    const eyeGlow = new THREE.MeshBasicMaterial({ color: palette.eyeGlow ?? 0xfacc15 });
    const cloth = new THREE.MeshStandardMaterial({ color: palette.cloth ?? 0x1e293b, roughness: 0.70, metalness: 0.10, bumpMap: clothBump || null, bumpScale: 0.018 });
    const blueMid = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.42, metalness: 0.16 });
    const slate = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.25 });
    const cyan = new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.34, metalness: 0.16 });
    const amber = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.34, metalness: 0.16 });

    const barbSkin = new THREE.MeshStandardMaterial({ color: 0xc28a66, roughness: 0.62, metalness: 0.04 });
    const barbTorsoFront = new THREE.MeshStandardMaterial({ color: 0xb97d58, roughness: 0.60, metalness: 0.05 });
    const barbTorsoBack = new THREE.MeshStandardMaterial({ color: 0xb17652, roughness: 0.60, metalness: 0.05 });
    const barbFace = new THREE.MeshStandardMaterial({ color: 0xb47c58, roughness: 0.58, metalness: 0.04 });
    const barbHair = new THREE.MeshStandardMaterial({ color: 0x2d231d, roughness: 0.88, metalness: 0.02 });
    const barbPelt = new THREE.MeshStandardMaterial({ color: 0x6b5644, roughness: 0.92, metalness: 0.02, bumpMap: clothBump || null, bumpScale: 0.028 });
    const barbStrap = new THREE.MeshStandardMaterial({ color: 0x5b3c28, roughness: 0.72, metalness: 0.08 });
    const barbBone = new THREE.MeshStandardMaterial({ color: 0xd6cab4, roughness: 0.52, metalness: 0.06 });

    const reg = globalThis?.AssetRegistry || null;
    if (reg?.loadStudioCharacterTextures) {
        reg.loadStudioCharacterTextures(THREE, (st) => {
            if (!st) return;
            const bindDetail = (mat, tex) => {
                if (!mat || !tex) return;
                mat.map = tex;
                mat.needsUpdate = true;
            };
            bindDetail(cloth, st.clothMap);
            bindDetail(slate, st.clothMap);
            bindDetail(leather, st.leatherMap);
            bindDetail(scabbard, st.leatherMap);
            bindDetail(primary, st.armorMap);
            bindDetail(blueMid, st.armorMap);
            bindDetail(dark, st.armorMap);
            bindDetail(cyan, st.armorMap);
            bindDetail(skin, st.skinMap);
        });
    }
    if (reg?.loadBarbarianTextureSlices) {
        reg.loadBarbarianTextureSlices(THREE, (s) => {
            if (!s) return;
            const bind = (mat, tex) => {
                if (!mat || !tex) return;
                mat.map = tex;
                mat.color.setHex(0xffffff);
                mat.needsUpdate = true;
            };
            bind(barbSkin, s.skinMap);
            bind(barbTorsoFront, s.torsoFrontMap || s.skinMap);
            bind(barbTorsoBack, s.torsoBackMap || s.skinMap);
            bind(barbFace, s.faceMap || s.skinMap);
            bind(barbHair, s.hairMap);
            bind(barbPelt, s.peltMap);
            bind(barbStrap, s.strapMap);
            bind(barbBone, s.boneMap);
            if (typeof remeshStudioRigMaterialsReady === 'function') {
                remeshStudioRigMaterialsReady(THREE, s);
            }
        });
    }

    return {
        primary, dark, trim, skin, leather, steel, hamon, scabbard, eyeGlow, cloth,
        blueMid, slate, cyan, amber,
        barbSkin, barbTorsoFront, barbTorsoBack, barbFace, barbHair, barbPelt, barbStrap, barbBone,
        tunic: primary, pants: dark, boot: leather, helm: dark, wood: leather, gold: trim
    };
}

export function buildStudioCharacterRig(THREE, opts = {}) {
    if (!THREE) return null;
    const { LEG_L1, LEG_L2, ANKLE_HEIGHT, ARM_L1, ARM_L2 } = KINEMATICS_CONSTANTS;
    const isFemaleFrame = opts.bodyFrame === 'female';
    const bodyWidthScale = isFemaleFrame ? 0.86 : 1.0;
    const pelvisWidthScale = isFemaleFrame ? 1.06 : 1.0;
    const mats = opts.materials || buildStudioMaterials(THREE, opts.palette);
    const matSky = mats.primary;
    const matBlueMid = mats.blueMid || mats.primary;
    const matSlate = mats.slate || mats.cloth;
    const matCharcoal = mats.dark;
    const matSteel = mats.steel;
    const matYellow = mats.trim;
    const matCyan = mats.cyan || mats.primary;
    const matAmber = mats.amber || mats.trim;

    const rootGroup = opts.existingRoot || new THREE.Group();
    if (opts.existingRoot && Array.isArray(rootGroup.children)) {
        while (rootGroup.children.length > 0) rootGroup.remove(rootGroup.children[0]);
    }

    const rig = {
        root: rootGroup,
        bodyFrame: isFemaleFrame ? 'female' : 'standard',
        isFemaleMannequin: isFemaleFrame,
        pelvis: new THREE.Group(),
        tailbone: new THREE.Group(),
        spine: null,
        spineSegs: [],
        chest: new THREE.Group(),
        neck: new THREE.Group(),
        neckPitchGroup: new THREE.Group(),
        neckRollGroup: new THREE.Group(),
        head: new THREE.Group(),
        twoHandWeaponRoot: new THREE.Group(),
        oneHandWeaponRoot: new THREE.Group(),
        offHandRoot: new THREE.Group(),
        twoHandMeshes: {},
        oneHandMeshes: {},
        offHandMeshes: {},
        scarfSegs: [],
        sashSegs: [],
        gearMeshes: {},
        boltMesh: null,
        scabbardMesh: null,
        materials: mats
    };
    rig.root.name = opts.name || 'studio_seeker_rig';
    if (isFemaleFrame) {
        mountFemaleMannequinToRig(THREE, rig, opts);
        return _finalizeStudioCharacterRig(THREE, rig, opts);
    }
    rig.root.add(rig.pelvis);

    const pelvisBox = new THREE.Mesh(createLoomisPelvisGeometry(THREE, pelvisWidthScale), matCharcoal);
    pelvisBox.castShadow = true;
    rig.pelvis.add(pelvisBox);

    const hipGearL = createToothedGear(THREE, 0.056, 0.022, 8, 0x334155, 0.6);
    hipGearL.rotation.x = Math.PI * 0.5;
    hipGearL.position.set(0.058, 0.0, 0.082);
    rig.pelvis.add(hipGearL);
    const holePinL = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
    holePinL.position.set(0, 0, 0.036);
    hipGearL.add(holePinL);

    const hipGearR = createToothedGear(THREE, 0.056, 0.022, 8, 0x334155, 0.6);
    hipGearR.rotation.x = Math.PI * 0.5;
    hipGearR.position.set(-0.058, 0.0, 0.082);
    rig.pelvis.add(hipGearR);
    const holePinR = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    holePinR.position.set(0, 0, 0.036);
    hipGearR.add(holePinR);
    rig.hipGearL = hipGearL;
    rig.hipGearR = hipGearR;

    rig.tailbone.position.set(0, 0.055, -0.02);
    rig.pelvis.add(rig.tailbone);
    const tailboneWheel = createToothedGear(THREE, 0.044, 0.032, 8, 0x475569, 0.65);
    tailboneWheel.rotation.z = Math.PI * 0.5;
    rig.tailbone.add(tailboneWheel);
    rig.tailboneWheel = tailboneWheel;

    // "The Bean" abdominal/waist connection between Pelvis wedge and Ribcage barrel
    const cupColors = [matSlate, matSky, matBlueMid, matSlate];
    const cupHeights = [0.068, 0.072, 0.078, 0.084];
    const cupRadiiBot = [0.098, 0.094, 0.104, 0.116];
    const cupRadiiTop = [0.094, 0.104, 0.116, 0.128];
    const spineCups = [];
    const spineRims = [];
    let parentNode = rig.tailbone;
    let stackOffset = 0.02;
    for (let i = 0; i < 4; i++) {
        const seg = new THREE.Group();
        seg.position.set(0, stackOffset, 0);
        parentNode.add(seg);
        const cupMesh = new THREE.Mesh(new THREE.CylinderGeometry(cupRadiiTop[i], cupRadiiBot[i], cupHeights[i], 14), cupColors[i]);
        cupMesh.scale.set(1.16, 1.0, 0.78);
        cupMesh.position.y = cupHeights[i] * 0.5;
        cupMesh.castShadow = true;
        seg.add(cupMesh);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(cupRadiiTop[i] * 0.96, 0.004, 6, 16), i % 2 === 0 ? matCyan : matSteel);
        rim.rotation.x = Math.PI * 0.5;
        rim.scale.set(1.16, 0.78, 1.0);
        rim.position.y = cupHeights[i];
        seg.add(rim);
        spineCups.push({ mesh: cupMesh, defaultMat: cupColors[i] });
        spineRims.push(rim);
        rig.spineSegs.push(seg);
        parentNode = seg;
        stackOffset = cupHeights[i] - 0.006;
    }
    rig.spine = rig.spineSegs[0];

    rig.chest.position.set(0, stackOffset + 0.015, 0);
    rig.spineSegs[3].add(rig.chest);
    const chestBox = new THREE.Mesh(createLoomisRibcageGeometry(THREE, bodyWidthScale), matSky);
    chestBox.castShadow = true;
    const chestEmblem = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.068, 0.018), matYellow);
    chestEmblem.position.set(0, 0.075, 0.104);
    rig.chest.add(chestBox, chestEmblem);

    const scarfRoot = new THREE.Group();
    let scarfParent = scarfRoot;
    for (let i = 0; i < 4; i++) {
        const seg = new THREE.Group();
        seg.position.set(0, i === 0 ? 0.16 : -0.105, i === 0 ? -0.11 : 0);
        const clothPiece = new THREE.Mesh(new THREE.BoxGeometry(0.14 - i * 0.012, 0.115, 0.018), mats.cloth);
        clothPiece.position.y = -0.052;
        seg.add(clothPiece); scarfParent.add(seg); rig.scarfSegs.push(seg); scarfParent = seg;
    }
    scarfRoot.visible = false;
    rig.chest.add(scarfRoot);

    const sashRoot = new THREE.Group();
    let sashParent = sashRoot;
    for (let i = 0; i < 3; i++) {
        const seg = new THREE.Group();
        seg.position.set(i === 0 ? 0.12 : 0, i === 0 ? 0.02 : -0.10, i === 0 ? -0.10 : 0);
        const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.046 - i * 0.006, 0.11, 0.012), mats.trim);
        ribbon.position.y = -0.05;
        seg.add(ribbon); sashParent.add(seg); rig.sashSegs.push(seg); sashParent = seg;
    }
    sashRoot.visible = false;
    rig.pelvis.add(sashRoot);
    rig.scarfRoot = scarfRoot;
    rig.sashRoot = sashRoot;

    rig.neck.position.set(0, 0.18, 0);
    rig.chest.add(rig.neck);
    rig.neck.add(rig.neckPitchGroup);
    const neckPitchWheel = createToothedGear(THREE, 0.036, 0.022, 8, 0xf59e0b, 0.6);
    neckPitchWheel.rotation.z = Math.PI * 0.5;
    rig.neckPitchGroup.add(neckPitchWheel);
    rig.neckPitchWheel = neckPitchWheel;

    rig.neckPitchGroup.add(rig.neckRollGroup);
    const neckRollWheel = createToothedGear(THREE, 0.031, 0.018, 8, 0x22d3ee, 0.6);
    neckRollWheel.rotation.x = Math.PI * 0.5;
    rig.neckRollGroup.add(neckRollWheel);
    rig.neckRollWheel = neckRollWheel;

    const neckShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.095, 12), matSteel);
    neckShaft.position.y = 0.048;
    neckShaft.castShadow = true;
    rig.neckRollGroup.add(neckShaft);

    rig.head.position.set(0, 0.095, 0);
    rig.head.rotation.order = 'YXZ';
    rig.neckRollGroup.add(rig.head);
    const skullCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.022, 12), matCharcoal);
    const headBox = new THREE.Mesh(createLoomisHeadGeometry(THREE), matSky);
    headBox.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.036, 0.022), matYellow);
    visor.position.set(0, 0.118, 0.095);
    rig.head.add(skullCollar, headBox, visor);

    // Loomis Head Center Cross-Line & Sliced Cranium Temporal Ovals
    const loomisHeadGuides = new THREE.Group();
    const guideMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
    const centerArcPts = [];
    for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        const y = -0.013 + u * 0.225;
        const z = u < 0.45 ? (0.072 + (u / 0.45) * 0.028) : (0.100 * Math.cos(((u - 0.45) / 0.55) * Math.PI * 0.5));
        centerArcPts.push(new THREE.Vector3(0, y, z + 0.004));
    }
    loomisHeadGuides.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(centerArcPts), guideMat));
    const browPts = [];
    for (let i = 0; i <= 14; i++) {
        const a = -Math.PI * 0.48 + (i / 14) * Math.PI * 0.96;
        browPts.push(new THREE.Vector3(Math.sin(a) * 0.076, 0.108, Math.cos(a) * 0.100));
    }
    loomisHeadGuides.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(browPts), guideMat));
    for (const sSide of [-1, 1]) {
        const earPts = [];
        for (let i = 0; i <= 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            earPts.push(new THREE.Vector3(sSide * 0.073, 0.125 + Math.sin(a) * 0.056, Math.cos(a) * 0.064));
        }
        loomisHeadGuides.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(earPts), guideMat));
    }
    rig.head.add(loomisHeadGuides);
    rig.loomisHeadGuides = loomisHeadGuides;

    const strawHatGroup = new THREE.Group();
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.125, 20), mats.leather);
    hatCone.position.set(0, 0.228, 0);
    const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.012, 8, 24), mats.trim);
    hatRim.rotation.x = Math.PI / 2; hatRim.position.set(0, 0.174, 0);
    strawHatGroup.add(hatCone, hatRim); strawHatGroup.visible = false;
    rig.head.add(strawHatGroup);

    const ashHoodGroup = new THREE.Group();
    const hoodCowl = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.235, 0.225), mats.cloth);
    hoodCowl.position.set(0, 0.102, -0.008);
    ashHoodGroup.add(hoodCowl); ashHoodGroup.visible = false;
    rig.head.add(ashHoodGroup);

    const topknotGroup = new THREE.Group();
    const bunTie = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.020, 8), mats.primary);
    bunTie.position.set(0, 0.220, -0.02);
    const topBun = new THREE.Mesh(new THREE.DodecahedronGeometry(0.042, 0), mats.dark);
    topBun.position.set(0, 0.250, -0.028);
    topknotGroup.add(bunTie, topBun); topknotGroup.visible = false;
    rig.head.add(topknotGroup);

    const dustcoatTails = new THREE.Group();
    [-1, 1].forEach((side) => {
        const coatFlap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.024), mats.cloth);
        coatFlap.position.set(side * 0.11, -0.16, -0.125); coatFlap.rotation.x = 0.14; coatFlap.rotation.z = side * -0.08;
        dustcoatTails.add(coatFlap);
    });
    dustcoatTails.visible = false;
    rig.pelvis.add(dustcoatTails);

    const thiefPackGroup = new THREE.Group();
    const thiefBag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.30, 0.12), mats.dark);
    thiefBag.position.set(0, 0.13, -0.20);
    const thiefRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.26, 10), mats.leather);
    thiefRoll.rotation.z = Math.PI / 2; thiefRoll.position.set(0, 0.29, -0.20);
    thiefPackGroup.add(thiefBag, thiefRoll); thiefPackGroup.visible = false;
    rig.chest.add(thiefPackGroup);

    const traderPackGroup = new THREE.Group();
    const woodFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.18), mats.leather);
    woodFrame.position.set(0, 0.18, -0.23);
    const crateTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.16), mats.trim);
    crateTop.position.set(0, 0.42, -0.23);
    traderPackGroup.add(woodFrame, crateTop); traderPackGroup.visible = false;
    rig.chest.add(traderPackGroup);

    rig.gearMeshes = {
        strawHatGroup, ashHoodGroup, topknotGroup,
        dustcoatTails, thiefPackGroup, traderPackGroup,
        tassets: [],
        legPlates: []
    };

    const buildLeg = (isLeft) => {
        const thighMat = isLeft ? matCyan : matAmber;
        const bootMat = isLeft ? matCyan : matYellow;
        const ringHex = isLeft ? 0x22d3ee : 0xf59e0b;
        const hipGroup = new THREE.Group();
        const shinGroup = new THREE.Group();
        const footGroup = new THREE.Group();
        rig.root.add(hipGroup, shinGroup, footGroup);
        const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.050, 12, 12), matCharcoal);
        hipGroup.add(hipJoint);
        // Tapering anatomical femur cylinder (Mark 4 hip -> Mark 6 knee)
        const thighMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.045, LEG_L1 * 0.94, 14), thighMat);
        thighMesh.scale.set(0.98, 1.0, 1.08);
        thighMesh.position.y = -LEG_L1 * 0.5; thighMesh.castShadow = true;
        hipGroup.add(thighMesh);
        const upperCollar = createToothedGear(THREE, 0.056, 0.018, 8, ringHex, 0.6);
        upperCollar.position.y = -LEG_L1 * 0.78;
        hipGroup.add(upperCollar);

        const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.043, 12, 12), matCharcoal);
        const patellaMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.020, 0.048, 6), thighMat);
        patellaMesh.scale.set(1.12, 1.0, 0.48);
        patellaMesh.position.set(0, -0.008, 0.036);
        shinGroup.add(kneeJoint, patellaMesh);
        const lowerCollar = createToothedGear(THREE, 0.052, 0.018, 8, 0x94a3b8, 0.7);
        lowerCollar.position.y = -0.048;
        shinGroup.add(lowerCollar);
        // Anatomical calf/shin (gastrocnemius swell tapering into Achilles at Mark 7)
        const shinMesh = new THREE.Mesh(createAnatomicalCalfGeometry(THREE, LEG_L2), matCharcoal);
        shinMesh.castShadow = true;
        shinGroup.add(shinMesh);
        const sandalWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.14, 10), mats.barbStrap || mats.leather);
        sandalWrap.position.y = -LEG_L2 * 0.76;
        sandalWrap.visible = false;
        shinGroup.add(sandalWrap);

        const ankleJoint = new THREE.Mesh(new THREE.SphereGeometry(0.031, 10, 10), matCharcoal);
        const bootBody = new THREE.Mesh(createDoorstopFootGeometry(THREE, ANKLE_HEIGHT, KINEMATICS_CONSTANTS.FOOT_LENGTH || 0.225), bootMat);
        bootBody.castShadow = true;
        const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.020, 0.048), matCharcoal);
        toeCap.position.set(0, -ANKLE_HEIGHT + 0.010, 0.156);
        footGroup.add(ankleJoint, bootBody, toeCap);

        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.085, 0.012, 8, 24),
            new THREE.MeshBasicMaterial({ color: ringHex, transparent: true, opacity: 0.9 })
        );
        ring.rotation.x = Math.PI * 0.5;
        rig.root.add(ring);
        return { hipGroup, shinGroup, footGroup, hipJoint, kneeJoint, patellaMesh, ankleJoint, thighMesh, shinMesh, bootBody, toeCap, sandalWrap, upperCollar, lowerCollar, ring, defaultThighMat: thighMat, defaultBootMat: bootMat };
    };

    const lLeg = buildLeg(true), rLeg = buildLeg(false);
    rig.leftLeg = lLeg; rig.rightLeg = rLeg;
    rig.lHip = lLeg.hipGroup; rig.lShin = lLeg.shinGroup; rig.lFoot = lLeg.footGroup;
    rig.rHip = rLeg.hipGroup; rig.rShin = rLeg.shinGroup; rig.rFoot = rLeg.footGroup;

    const buildArm = (isLeft) => {
        const sign = isLeft ? 1 : -1;
        const upperMat = isLeft ? matCyan : matAmber;
        const forearmMat = isLeft ? matBlueMid : matYellow;
        const shoulder = new THREE.Group();
        shoulder.position.set(sign * 0.215, 0.135, 0);
        rig.chest.add(shoulder);
        const sJoint = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), matCharcoal);
        sJoint.scale.set(0.96 * bodyWidthScale, 1.14, 1.04);
        sJoint.castShadow = true;
        shoulder.add(sJoint);
        // Tapering upper arm cylinder (Shoulder -> Mark 3 Navel/Elbow)
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * bodyWidthScale, 0.034, ARM_L1 * 0.94, 12), upperMat);
        upper.position.y = -ARM_L1 * 0.5; upper.castShadow = true;
        shoulder.add(upper);
        const elbow = new THREE.Group();
        elbow.position.y = -ARM_L1;
        shoulder.add(elbow);
        const eJoint = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), matCharcoal);
        // Tapering forearm cylinder (Mark 3 Elbow -> Mark 4 Wrist)
        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.025, ARM_L2 * 0.94, 12), forearmMat);
        forearm.position.y = -ARM_L2 * 0.5; forearm.castShadow = true;
        const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.030, 0.13, 10), mats.barbStrap || mats.leather);
        bracer.position.y = -ARM_L2 * 0.65;
        bracer.visible = false;
        const hand = new THREE.Group();
        hand.position.set(0, -ARM_L2, 0);
        // Loomis Mitten + Palm Wedge Hand (~0.175m = 1 face length, reaching Mark 5 mid-thigh)
        const wristJoint = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), matCharcoal);
        const palmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.082, 0.056), forearmMat);
        palmMesh.position.set(0, -0.041, 0.004);
        palmMesh.castShadow = true;
        const mittenMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.018, 0.086, 4), forearmMat);
        mittenMesh.rotation.y = Math.PI * 0.25;
        mittenMesh.scale.set(0.42, 1.0, 1.08);
        mittenMesh.position.set(sign * -0.005, -0.120, 0.006);
        mittenMesh.rotation.z = sign * -0.14;
        mittenMesh.castShadow = true;
        const thumbMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.008, 0.050, 6), forearmMat);
        thumbMesh.position.set(sign * -0.012, -0.054, 0.032);
        thumbMesh.rotation.x = 0.42;
        hand.add(wristJoint, palmMesh, mittenMesh, thumbMesh);
        elbow.add(eJoint, forearm, bracer, hand);
        return { shoulder, elbow, hand, sJoint, upper, eJoint, forearm, bracer, wristJoint, palmMesh, mittenMesh, thumbMesh, defaultUpperMat: upperMat, defaultForearmMat: forearmMat };
    };

    rig.leftArm = buildArm(true);
    rig.rightArm = buildArm(false);

    // Tribal Barbarian Gear Meshes (low-profile, IK-safe, hidden unless 'barbarian' palette/slots active)
    const barbarianHarnessGroup = new THREE.Group();
    for (const side of [-1, 1]) {
        const strapF = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.24, 0.014), mats.barbStrap || mats.leather);
        strapF.position.set(0, 0.058, 0.104);
        strapF.rotation.z = side * 0.62;
        const strapB = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.24, 0.014), mats.barbStrap || mats.leather);
        strapB.position.set(0, 0.058, -0.104);
        strapB.rotation.z = side * -0.62;
        const shoulderStrap = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.016, 0.20), mats.barbStrap || mats.leather);
        shoulderStrap.position.set(side * 0.112, 0.158, -0.012);
        barbarianHarnessGroup.add(strapF, strapB, shoulderStrap);
    }
    const chestBoneToggle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.028, 0.020), mats.barbBone || mats.trim);
    chestBoneToggle.position.set(0, 0.068, 0.110);
    barbarianHarnessGroup.add(chestBoneToggle);
    barbarianHarnessGroup.visible = false;
    rig.chest.add(barbarianHarnessGroup);

    const barbarianLoinclothGroup = new THREE.Group();
    const waistBelt = new THREE.Mesh(new THREE.BoxGeometry(0.290, 0.048, 0.176), mats.barbStrap || mats.leather);
    waistBelt.position.set(0, 0.042, 0);
    const beltBoneClasp = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.038, 0.022), mats.barbBone || mats.trim);
    beltBoneClasp.position.set(0, 0.042, 0.094);
    const frontPelt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.018), mats.barbPelt || mats.cloth);
    frontPelt.position.set(0, -0.085, 0.092);
    frontPelt.rotation.x = -0.14;
    const backPelt = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.26, 0.018), mats.barbPelt || mats.cloth);
    backPelt.position.set(0, -0.095, -0.094);
    backPelt.rotation.x = 0.14;
    const sidePeltL = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.18, 0.13), mats.barbPelt || mats.cloth);
    sidePeltL.position.set(0.145, -0.060, 0);
    sidePeltL.rotation.z = 0.18;
    const sidePeltR = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.18, 0.13), mats.barbPelt || mats.cloth);
    sidePeltR.position.set(-0.145, -0.060, 0);
    sidePeltR.rotation.z = -0.18;
    barbarianLoinclothGroup.add(waistBelt, beltBoneClasp, frontPelt, backPelt, sidePeltL, sidePeltR);
    barbarianLoinclothGroup.visible = false;
    rig.pelvis.add(barbarianLoinclothGroup);

    const barbarianHairGroup = new THREE.Group();
    const browCord = new THREE.Mesh(new THREE.BoxGeometry(0.174, 0.022, 0.194), mats.barbStrap || mats.leather);
    browCord.position.set(0, 0.154, 0.002);
    const hairCrown = new THREE.Mesh(new THREE.BoxGeometry(0.178, 0.042, 0.198), mats.barbHair || mats.dark);
    hairCrown.position.set(0, 0.186, -0.008);
    barbarianHairGroup.add(browCord, hairCrown);
    for (let d = 0; d < 4; d++) {
        const lock = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.18, 0.030), mats.barbHair || mats.dark);
        lock.position.set(-0.054 + d * 0.036, 0.088, -0.106);
        lock.rotation.x = 0.14;
        barbarianHairGroup.add(lock);
    }
    barbarianHairGroup.visible = false;
    rig.head.add(barbarianHairGroup);

    rig.gearMeshes.barbarianHarnessGroup = barbarianHarnessGroup;
    rig.gearMeshes.barbarianLoinclothGroup = barbarianLoinclothGroup;
    rig.gearMeshes.barbarianHairGroup = barbarianHairGroup;

    rig.bodyMeshes = {
        pelvisBox, hipGearL, hipGearR, tailboneWheel,
        spineCups, spineRims,
        chestBox, chestEmblem,
        neckPitchWheel, neckRollWheel, neckShaft, skullCollar,
        headBox, visor,
        lLeg, rLeg,
        lArm: rig.leftArm, rArm: rig.rightArm
    };
    return _finalizeStudioCharacterRig(THREE, rig, opts);
}

function _finalizeStudioCharacterRig(THREE, rig, opts = {}) {
    const mats = rig.materials;
    const km = rig.kinematicsMetrics || KINEMATICS_CONSTANTS;
    const lLeg = rig.leftLeg;
    const rLeg = rig.rightLeg;

    rig.leftShoulderExo = makeShoulderExoskeleton(THREE, true, rig.chest);
    rig.rightShoulderExo = makeShoulderExoskeleton(THREE, false, rig.chest);
    if (rig.isFemaleMannequin) {
        if (rig.leftShoulderExo?.root) rig.leftShoulderExo.root.position.set(km.SHOULDER_HALF_WIDTH, km.SHOULDER_Y_LOCAL, km.SHOULDER_Z_LOCAL);
        if (rig.rightShoulderExo?.root) rig.rightShoulderExo.root.position.set(-km.SHOULDER_HALF_WIDTH, km.SHOULDER_Y_LOCAL, km.SHOULDER_Z_LOCAL);
    }
    rig.leftShoulderExo.root.visible = Boolean(opts.showShoulderExo);
    rig.rightShoulderExo.root.visible = Boolean(opts.showShoulderExo);

    const gizmoGroup = new THREE.Group();
    rig.root.add(gizmoGroup);
    const fig8Pts = [];
    for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        fig8Pts.push(new THREE.Vector3(Math.sin(a) * 0.08, -Math.cos(2 * a) * 0.04, 0));
    }
    const fig8Line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(fig8Pts), new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 }));
    const fig8DotL = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
    const fig8DotR = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    gizmoGroup.add(fig8Line, fig8DotL, fig8DotR);

    const tailArcPts = [];
    for (let i = 0; i <= 16; i++) {
        const a = -0.087266 + (0.314159 + 0.087266) * (i / 16);
        tailArcPts.push(new THREE.Vector3(0, -Math.cos(a) * 0.095, Math.sin(a) * 0.095));
    }
    const tailArc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(tailArcPts), new THREE.LineBasicMaterial({ color: 0xfacc15 }));
    if (rig.isFemaleMannequin) tailArc.visible = false;
    rig.tailbone.add(tailArc);

    const spineLinePos = new Float32Array(7 * 3);
    const spineLineGeo = new THREE.BufferGeometry();
    spineLineGeo.setAttribute('position', new THREE.BufferAttribute(spineLinePos, 3));
    const spineLine = new THREE.Line(spineLineGeo, new THREE.LineBasicMaterial({ color: 0x10b981, depthTest: false }));
    spineLine.renderOrder = 999;
    gizmoGroup.add(spineLine);

    const neckRingPitch = new THREE.Mesh(new THREE.TorusGeometry(rig.isFemaleMannequin ? 0.048 : 0.056, 0.003, 6, 20), new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.7 }));
    neckRingPitch.rotation.y = Math.PI * 0.5;
    rig.neck.add(neckRingPitch);
    const neckRingRoll = new THREE.Mesh(new THREE.TorusGeometry(rig.isFemaleMannequin ? 0.054 : 0.062, 0.003, 6, 20), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.7 }));
    rig.neck.add(neckRingRoll);

    // 8-Head Andrew Loomis Proportion Ruler + Neck-Pit Plumb Line
    const loomisRulerGroup = new THREE.Group();
    const loomisTicksGroup = new THREE.Group();
    loomisRulerGroup.add(loomisTicksGroup);
    const rulerMat = new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.72 });
    const halfMat = new THREE.LineBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 });
    const plumbMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.82 });
    const rulerH = rig.isFemaleMannequin ? km.TOTAL_HEIGHT : LOOMIS_8_HEAD_CANON.TOTAL_HEIGHT;
    const polePts = [new THREE.Vector3(-0.46, 0, 0), new THREE.Vector3(-0.46, rulerH, 0)];
    loomisTicksGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(polePts), rulerMat));
    if (rig.isFemaleMannequin) {
        const fUnit = rulerH / 8.0;
        for (let m = 0; m <= 8; m++) {
            const my = rulerH - m * fUnit;
            const isHalf = m === 4;
            loomisTicksGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.52, my, 0), new THREE.Vector3(isHalf ? 0.30 : 0.24, my, 0)]), isHalf ? halfMat : rulerMat));
        }
    } else {
        for (const mk of LOOMIS_8_HEAD_CANON.MARKS) {
            const isHalf = mk.mark === 4;
            const tickPts = [new THREE.Vector3(-0.52, mk.y, 0), new THREE.Vector3(isHalf ? 0.30 : 0.24, mk.y, 0)];
            loomisTicksGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(tickPts), isHalf ? halfMat : rulerMat));
        }
    }
    const neckPlumbPos = new Float32Array(6);
    const neckPlumbGeo = new THREE.BufferGeometry();
    neckPlumbGeo.setAttribute('position', new THREE.BufferAttribute(neckPlumbPos, 3));
    const neckPlumbLine = new THREE.Line(neckPlumbGeo, plumbMat);
    loomisRulerGroup.add(neckPlumbLine);
    loomisRulerGroup.visible = false;
    rig.root.add(loomisRulerGroup);

    rig.gizmos = { gizmoGroup, fig8Line, fig8DotL, fig8DotR, tailArc, spineLine, spineLinePos, neckRingPitch, neckRingRoll, loomisRulerGroup, loomisTicksGroup, neckPlumbLine, neckPlumbPos };
    rig.setLoomisRulerVisible = (vis) => {
        loomisRulerGroup.visible = Boolean(vis);
    };
    rig.setGizmosVisible = (vis) => {
        const v = Boolean(vis);
        gizmoGroup.visible = v;
        tailArc.visible = v && !rig.isFemaleMannequin;
        neckRingPitch.visible = v;
        neckRingRoll.visible = v;
        lLeg.ring.visible = v;
        rLeg.ring.visible = v;
        if (rig.loomisHeadGuides) rig.loomisHeadGuides.visible = v;
        if (rig.leftShoulderExo?.rcmGizmo) rig.leftShoulderExo.rcmGizmo.visible = v;
        if (rig.rightShoulderExo?.rcmGizmo) rig.rightShoulderExo.rcmGizmo.visible = v;
    };
    rig.setGizmosVisible(Boolean(opts.showGizmos));

    rig.wings = buildWingPair(THREE, rig.chest, rig.isFemaleMannequin ? 0.92 : 1.05, mats.cloth, mats.trim);
    rig.wings.setVisible(false);
    if (opts.scene && !opts.existingRoot) opts.scene.add(rig.root);
    if (opts.withArsenal !== false) buildStudioArsenal(THREE, rig, opts.scene || rig.root);
    return rig;
}

export function buildWingPair(THREE, parentChest, spanScale = 1.0, featherMat, trimMat) {
    const makeWing = (sideSign) => {
        const root = new THREE.Group();
        root.position.set(sideSign * 0.14, 0.22 * spanScale, -0.14);
        if (parentChest) parentChest.add(root);
        const innerSpar = new THREE.Mesh(new THREE.BoxGeometry(0.46 * spanScale, 0.036 * spanScale, 0.042 * spanScale), trimMat);
        innerSpar.position.set(sideSign * 0.23 * spanScale, 0.04 * spanScale, 0);
        innerSpar.rotation.z = sideSign * 0.22;
        root.add(innerSpar);
        for (let f = 0; f < 5; f++) {
            const fLen = (0.34 + f * 0.045) * spanScale;
            const feather = new THREE.Mesh(new THREE.BoxGeometry(0.068 * spanScale, fLen, 0.012), featherMat);
            feather.position.set(sideSign * (0.09 + f * 0.075) * spanScale, -fLen * 0.44 + f * 0.018 * spanScale, -0.015);
            feather.rotation.z = sideSign * (-0.12 - f * 0.06);
            root.add(feather);
        }
        const mid = new THREE.Group();
        mid.position.set(sideSign * 0.44 * spanScale, 0.09 * spanScale, 0);
        root.add(mid);
        const outerSpar = new THREE.Mesh(new THREE.BoxGeometry(0.56 * spanScale, 0.028 * spanScale, 0.032 * spanScale), trimMat);
        outerSpar.position.set(sideSign * 0.28 * spanScale, -0.02 * spanScale, 0);
        outerSpar.rotation.z = sideSign * -0.12;
        mid.add(outerSpar);
        for (let p = 0; p < 6; p++) {
            const pLen = (0.48 + (5 - p) * 0.055) * spanScale;
            const pinion = new THREE.Mesh(new THREE.BoxGeometry(0.075 * spanScale, pLen, 0.010), featherMat);
            pinion.position.set(sideSign * (0.08 + p * 0.085) * spanScale, -pLen * 0.46, -0.012);
            pinion.rotation.z = sideSign * (0.18 + p * 0.14);
            mid.add(pinion);
        }
        return { root, mid, sideSign };
    };
    const left = makeWing(1), right = makeWing(-1);
    return { left, right, setVisible(v) { left.root.visible = v; right.root.visible = v; } };
}

export function enableStudioShadows(obj) {
    if (!obj || typeof obj.traverse !== 'function') return;
    obj.traverse((ch) => {
        if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; }
    });
}

export function buildStudioArsenal(THREE, rig, mountParent = null) {
    if (!THREE || !rig) return rig;
    const mats = rig.materials || buildStudioMaterials(THREE);
    const parent = mountParent || rig.root;
    parent.add(rig.twoHandWeaponRoot, rig.oneHandWeaponRoot, rig.offHandRoot);
    [rig.twoHandWeaponRoot, rig.oneHandWeaponRoot, rig.offHandRoot].forEach((r) => { r.userData.held = true; });   // never faded as scenery

    const sword2h = new THREE.Group();
    const s2Hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.020, 0.34, 8), mats.wood);
    s2Hilt.rotation.x = Math.PI / 2; s2Hilt.position.z = -0.09;
    const s2Pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.032), mats.gold);
    s2Pommel.position.z = -0.26;
    const s2Guard = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.25, 0.032), mats.trim);
    s2Guard.position.z = 0.08;
    const s2Blade = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.112, 1.06), mats.steel);
    s2Blade.position.z = 0.62;
    const s2Fuller = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.030, 0.84), mats.boot);
    s2Fuller.position.z = 0.54;
    const s2Edge = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.022, 1.08), mats.hamon || mats.gold);
    s2Edge.position.set(0, -0.056, 0.63);
    const s2Tip = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.13, 4), mats.steel);
    s2Tip.rotation.x = Math.PI / 2; s2Tip.scale.set(0.26, 1.0, 1.0); s2Tip.position.z = 1.21;
    sword2h.add(s2Hilt, s2Pommel, s2Guard, s2Blade, s2Fuller, s2Edge, s2Tip);
    rig.twoHandWeaponRoot.add(sword2h);
    rig.twoHandMeshes.sword_2h = sword2h;

    const pommelGrip2H = new THREE.Object3D();
    pommelGrip2H.position.set(0, 0, -0.175);
    rig.twoHandWeaponRoot.add(pommelGrip2H);
    rig.pommelGrip2H = pommelGrip2H;

    const pommelGrip1H = new THREE.Object3D();
    pommelGrip1H.position.set(0, 0, -0.140);
    rig.oneHandWeaponRoot.add(pommelGrip1H);
    rig.pommelGrip1H = pommelGrip1H;

    const haftMat = new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.7 });
    const axe2h = new THREE.Group();
    const a2Haft = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.025, 1.15, 8), haftMat);
    a2Haft.rotation.x = Math.PI / 2; a2Haft.position.z = 0.24;
    const a2Head = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.26, 0.18), mats.steel);
    a2Head.position.set(0, -0.05, 0.72);
    axe2h.add(a2Haft, a2Head);
    rig.twoHandWeaponRoot.add(axe2h);
    rig.twoHandMeshes.axe_2h = axe2h;

    const xbow = new THREE.Group();
    const xbStock = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.065, 0.68), mats.wood);
    xbStock.position.z = 0.16;
    const xbProd = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.022, 0.035), mats.steel);
    xbProd.position.set(0, 0.025, 0.46);
    const xbStir = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.015, 0.09), mats.trim);
    xbStir.position.set(0, 0.01, 0.53);
    const xbBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.42, 8), mats.gold);
    xbBolt.rotation.x = Math.PI / 2;
    xbBolt.position.set(0, 0.042, 0.28);
    rig.boltMesh = xbBolt;
    xbow.add(xbStock, xbProd, xbStir, xbBolt);
    rig.twoHandWeaponRoot.add(xbow);
    rig.twoHandMeshes.crossbow = xbow;

    const spear = new THREE.Group();
    const spShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.72, 8), haftMat);
    spShaft.rotation.x = Math.PI / 2; spShaft.position.z = 0.30;
    const spButt = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.08, 8), mats.boot);
    spButt.rotation.x = Math.PI / 2; spButt.position.z = -0.54;
    const spCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.06, 8), mats.gold);
    spCollar.rotation.x = Math.PI / 2; spCollar.position.z = 1.14;
    const spTip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.24, 6), mats.steel);
    spTip.rotation.x = Math.PI / 2; spTip.scale.set(0.55, 1.0, 1.2); spTip.position.z = 1.27;
    spear.add(spShaft, spButt, spCollar, spTip);
    rig.twoHandWeaponRoot.add(spear);
    rig.twoHandMeshes.spear = spear;

    const rifle = new THREE.Group();
    const rfBody = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.075, 0.56), mats.wood);
    rfBody.position.z = 0.12;
    const rfBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8), mats.boot);
    rfBarrel.rotation.x = Math.PI / 2; rfBarrel.position.set(0, 0.022, 0.52);
    const rfMag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.055), mats.boot);
    rfMag.position.set(0, -0.07, 0.22);
    const rfStock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.125, 0.17), mats.wood);
    rfStock.position.set(0, -0.022, -0.21);
    const rfFore = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.055, 0.22), mats.wood);
    rfFore.position.set(0, -0.004, 0.33);
    const rfSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.035, 0.05), mats.boot);
    rfSight.position.set(0, 0.055, 0.14);
    rfBarrel.scale.set(1.5, 1, 1.5);
    rifle.add(rfBody, rfBarrel, rfMag, rfStock, rfFore, rfSight);
    rig.twoHandWeaponRoot.add(rifle);
    rig.twoHandMeshes.rifle = rifle;
    const sword1h = new THREE.Group();
    const s1Hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.24, 10), mats.leather);
    s1Hilt.rotation.x = Math.PI / 2; s1Hilt.position.z = -0.02;
    const s1Pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.022, 10), mats.trim);
    s1Pommel.rotation.x = Math.PI / 2; s1Pommel.position.z = -0.145;
    const s1Guard = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.014, 16), mats.trim);
    s1Guard.rotation.x = Math.PI / 2; s1Guard.position.z = 0.102;
    const s1Habaki = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.028, 0.030), mats.trim);
    s1Habaki.position.z = 0.122;
    const s1Back = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.024, 0.78), mats.steel);
    s1Back.position.set(0, 0.004, 0.52);
    const s1Edge = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, 0.78), mats.hamon || mats.steel);
    s1Edge.position.set(0, -0.011, 0.52);
    const s1Kissaki = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.072, 4), mats.hamon || mats.steel);
    s1Kissaki.rotation.x = Math.PI / 2; s1Kissaki.position.set(0, -0.002, 0.94);
    sword1h.add(s1Hilt, s1Pommel, s1Guard, s1Habaki, s1Back, s1Edge, s1Kissaki);
    rig.oneHandWeaponRoot.add(sword1h);
    rig.oneHandMeshes.sword_1h = sword1h;

    const dagger1h = new THREE.Group();
    const dg1Hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.14, 8), mats.leather);
    dg1Hilt.rotation.x = Math.PI / 2; dg1Hilt.position.z = 0.02;
    const dg1Guard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.022, 0.016), mats.trim);
    dg1Guard.position.z = 0.07;
    const dg1Blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.032, 0.36), mats.steel);
    dg1Blade.position.z = 0.26;
    dagger1h.add(dg1Hilt, dg1Guard, dg1Blade);
    rig.oneHandWeaponRoot.add(dagger1h);
    rig.oneHandMeshes.dagger_1h = dagger1h;

    const axe1h = new THREE.Group();
    const a1Haft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.023, 0.62, 8), haftMat);
    a1Haft.rotation.x = Math.PI / 2; a1Haft.position.z = 0.18;
    const a1Head = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.13), mats.steel);
    a1Head.position.set(0, -0.04, 0.44);
    axe1h.add(a1Haft, a1Head);
    rig.oneHandWeaponRoot.add(axe1h);
    rig.oneHandMeshes.axe_1h = axe1h;

    const mace1h = new THREE.Group();
    const m1Shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.62, 8), haftMat);
    m1Shaft.rotation.x = Math.PI / 2; m1Shaft.position.z = 0.20;
    const m1Head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.072, 0), mats.steel);
    m1Head.position.z = 0.50;
    mace1h.add(m1Shaft, m1Head);
    rig.oneHandWeaponRoot.add(mace1h);
    rig.oneHandMeshes.mace_1h = mace1h;

    const warhammer2h = new THREE.Group();
    const whHaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.027, 1.32, 8), haftMat);
    whHaft.rotation.x = Math.PI / 2; whHaft.position.z = 0.42;
    const whHead = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.16), mats.steel);
    whHead.position.z = 1.02;
    warhammer2h.add(whHaft, whHead);
    rig.twoHandWeaponRoot.add(warhammer2h);
    rig.twoHandMeshes.warhammer_2h = warhammer2h;

    const shield = new THREE.Group();
    const shBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.025, 16), mats.helm);
    shBody.rotation.x = Math.PI / 2;
    const shBoss = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), mats.gold);
    shBoss.position.z = 0.015;
    shield.add(shBody, shBoss);
    rig.offHandRoot.add(shield);
    rig.offHandMeshes.shield = shield;

    const torch = new THREE.Group();
    const tStick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.42, 8), mats.wood);
    tStick.position.y = 0.12;
    const tFlame = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 8), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    tFlame.position.y = 0.36;
    const tLight = new THREE.PointLight(0xfb923c, 1.2, 6.0);
    tLight.position.y = 0.40;
    torch.add(tStick, tFlame, tLight);
    rig.offHandRoot.add(torch);
    rig.offHandMeshes.torch = torch;

    const dagger = new THREE.Group();
    const dHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.13, 8), mats.wood);
    dHilt.rotation.x = Math.PI / 2;
    const dBlade = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.008, 0.32), mats.steel);
    dBlade.position.z = 0.22;
    dagger.add(dHilt, dBlade);
    rig.offHandRoot.add(dagger);
    rig.offHandMeshes.dagger = dagger;

    const scabbard = new THREE.Group();
    const scCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.045, 10), mats.trim);
    scCollar.rotation.x = Math.PI / 2; scCollar.position.z = 0.02;
    const scBody = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.048, 0.80), mats.scabbard);
    scBody.position.z = 0.43;
    const scChape = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.052, 0.05), mats.trim);
    scChape.position.z = 0.83;
    scabbard.add(scCollar, scBody, scChape);
    rig.offHandRoot.add(scabbard);
    rig.offHandMeshes.scabbard = scabbard;
    rig.scabbardMesh = scabbard;

    // Magic Casting Props (hidden by default; shown dynamically during tally_stick_grip & cauterization_tremor)
    const tallyStick = new THREE.Group();
    const tsShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.013, 0.32, 8), mats.barbBone || mats.trim);
    tsShaft.position.set(0, 0.02, 0.02);
    tsShaft.rotation.x = 0.32;
    const tsNotchMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (let n = 0; n < 3; n++) {
        const notch = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.008, 0.032), tsNotchMat);
        notch.position.set(0, -0.05 + n * 0.06, 0.02 + n * 0.018);
        notch.rotation.x = 0.32;
        tallyStick.add(notch);
    }
    tallyStick.add(tsShaft);
    tallyStick.visible = false;
    if (rig.rightArm?.hand) rig.rightArm.hand.add(tallyStick);
    else rig.chest.add(tallyStick);
    rig.tallyStickMesh = tallyStick;

    const slagCanister = new THREE.Group();
    const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.24, 10), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 }));
    const canCore = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.16, 10), new THREE.MeshBasicMaterial({ color: 0x84cc16 }));
    const canCapTop = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 10), mats.steel);
    canCapTop.position.y = 0.125;
    const canCapBot = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 10), mats.steel);
    canCapBot.position.y = -0.125;
    slagCanister.add(canBody, canCore, canCapTop, canCapBot);
    slagCanister.position.set(0, 0.07, 0.36);
    slagCanister.visible = false;
    rig.chest.add(slagCanister);
    rig.slagCanisterMesh = slagCanister;

    // Action & Carry Props (Recurve Bow, Heavy Crate, Shoulder-Carried Body)
    const recurveBow = new THREE.Group();
    const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.016, 8, 22, Math.PI * 0.92), mats.wood);
    bowArc.rotation.y = Math.PI * 0.5;
    bowArc.rotation.z = -Math.PI * 0.46;
    bowArc.position.set(0, 0, 0.06);
    const bowString = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.88, 6), mats.trim);
    bowString.position.set(0, 0, -0.04);
    recurveBow.add(bowArc, bowString);
    recurveBow.visible = false;
    if (rig.leftArm?.hand) rig.leftArm.hand.add(recurveBow);
    else rig.chest.add(recurveBow);
    rig.recurveBowMesh = recurveBow;
    rig.recurveBowString = bowString;

    const carryCrate = new THREE.Group();
    const crateBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.30, 0.32), mats.wood);
    const crateBand = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.34), mats.steel);
    const crateSigil = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.33), mats.trim);
    carryCrate.add(crateBox, crateBand, crateSigil);
    carryCrate.position.set(0, 0.02, 0.35);
    carryCrate.visible = false;
    rig.chest.add(carryCrate);
    rig.carryCrateMesh = carryCrate;

    const carryBodyDummy = new THREE.Group();
    const cbTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.62, 10), mats.cloth);
    cbTorso.rotation.x = Math.PI * 0.5;
    const cbHead = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 10), mats.barbSkin || mats.skin);
    cbHead.position.set(0, -0.05, -0.36);
    const cbLegs = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.54, 8), mats.dark);
    cbLegs.rotation.x = 0.65;
    cbLegs.position.set(0, -0.18, 0.38);
    carryBodyDummy.add(cbTorso, cbHead, cbLegs);
    carryBodyDummy.position.set(-0.22, 0.24, 0.04);
    carryBodyDummy.visible = false;
    rig.chest.add(carryBodyDummy);
    rig.carryBodyDummyMesh = carryBodyDummy;

    enableStudioShadows(rig.root);
    enableStudioShadows(rig.twoHandWeaponRoot);
    enableStudioShadows(rig.oneHandWeaponRoot);
    enableStudioShadows(rig.offHandRoot);
    return rig;
}

const _trackedAutoRemeshRigs = new Set();

export function remeshRigToTextures(rig, opts = {}) {
    if (!rig || typeof remeshMeshToTexture !== 'function') return { meshesRemeshed: 0, deltaTris: 0, totalTris: 0 };
    _trackedAutoRemeshRigs.add(rig);
    const enabled = opts.enabled !== false;
    const params = {
        maxPasses: 2,
        minEdgeLength: 0.025,
        detailThreshold: 0.06,
        displacementScale: 0.012,
        maxVertices: 4500,
        ...(opts.params || {})
    };
    const bm = rig.bodyMeshes || {};
    const gm = rig.gearMeshes || {};
    const targets = rig.isFemaleMannequin
        ? [gm.barbarianLoinclothGroup, gm.barbarianHarnessGroup, gm.barbarianHairGroup, gm.chestPlate, gm.dustcoatTails, gm.ashHoodGroup]
        : [
            bm.chestBox, bm.pelvisBox, bm.headBox,
            gm.barbarianLoinclothGroup, gm.barbarianHarnessGroup, gm.barbarianHairGroup,
            gm.chestPlate, gm.dustcoatTails, gm.ashHoodGroup
        ];
    let meshesRemeshed = 0, deltaTris = 0, totalTris = 0;
    for (const t of targets) {
        if (!t || t.userData?.skipRemesh) continue;
        const r = remeshMeshToTexture(t, { enabled, params });
        meshesRemeshed += r.meshesRemeshed;
        deltaTris += r.deltaTris;
        totalTris += r.totalTris;
    }
    rig._lastRemeshStats = { meshesRemeshed, deltaTris, totalTris };
    return rig._lastRemeshStats;
}

function remeshStudioRigMaterialsReady(_THREE, _slices) {
    for (const r of _trackedAutoRemeshRigs) {
        if (r && r._autoRemesh !== false) remeshRigToTextures(r, r._remeshOpts || {});
    }
}

export function applyBarbarianVisualState(rig, enabled = false) {
    const bm = rig?.bodyMeshes;
    const m = rig?.materials;
    const gm = rig?.gearMeshes;
    if (!bm || !m) return false;
    const on = Boolean(enabled);
    rig._barbarianActive = on;

    if (rig.isFemaleMannequin) {
        const femMode = rig.femaleMaterials?.mode || 'carbonMode';
        const femBodyMat = rig.femaleMaterials?.body || m.primary;
        const skinTarget = (on && femMode === 'palette') ? m.barbSkin : femBodyMat;
        if (bm.headBox) bm.headBox.material = skinTarget;
        if (bm.chestBox) bm.chestBox.material = skinTarget;
        if (bm.pelvisBox) bm.pelvisBox.material = skinTarget;
        if (bm.waistBox) bm.waistBox.material = skinTarget;
        if (bm.neckShaft) bm.neckShaft.material = skinTarget;
        [bm.earL, bm.earR].forEach((ear) => ear?.traverse?.((ch) => { if (ch.isMesh) ch.material = skinTarget; }));
        for (const leg of [bm.lLeg, bm.rLeg]) {
            if (!leg) continue;
            if (leg.thighMesh) leg.thighMesh.material = skinTarget;
            if (leg.shinMesh) leg.shinMesh.material = skinTarget;
            if (leg.bootBody) leg.bootBody.material = (on && femMode === 'palette') ? m.barbStrap : femBodyMat;
            if (leg.sandalWrap) leg.sandalWrap.visible = on && femMode === 'palette';
        }
        for (const arm of [bm.lArm, bm.rArm]) {
            if (!arm) continue;
            if (arm.upper) arm.upper.material = skinTarget;
            if (arm.forearm) arm.forearm.material = skinTarget;
            if (arm.palmMesh) arm.palmMesh.material = skinTarget;
            if (arm.mittenMesh) arm.mittenMesh.material = skinTarget;
            if (arm.thumbMesh) arm.thumbMesh.material = skinTarget;
            if (arm.bracer) arm.bracer.visible = on && femMode === 'palette';
        }
        if (gm) {
            const showBarbGear = on && femMode === 'palette';
            if (gm.barbarianHarnessGroup) gm.barbarianHarnessGroup.visible = showBarbGear && (rig._gearChest === 'barbarian' || rig._paletteId === 'barbarian');
            if (gm.barbarianLoinclothGroup) gm.barbarianLoinclothGroup.visible = showBarbGear && (rig._gearLegs === 'loincloth' || rig._paletteId === 'barbarian');
            if (gm.barbarianHairGroup) gm.barbarianHairGroup.visible = showBarbGear && (!rig._gearHead || rig._gearHead === 'none');
        }
        if (rig._autoRemesh !== false) remeshRigToTextures(rig, rig._remeshOpts || {});
        return on;
    }

    const headMats = on
        ? [m.barbHair, m.barbHair, m.barbHair, m.barbSkin, m.barbFace, m.barbHair]
        : m.primary;
    const chestMats = on
        ? [m.barbSkin, m.barbSkin, m.barbSkin, m.barbSkin, m.barbTorsoFront, m.barbTorsoBack]
        : m.primary;

    if (bm.headBox) bm.headBox.material = headMats;
    if (bm.chestBox) bm.chestBox.material = chestMats;
    if (bm.pelvisBox) bm.pelvisBox.material = on ? m.barbSkin : m.dark;
    if (bm.skullCollar) bm.skullCollar.material = on ? m.barbSkin : m.dark;
    if (bm.neckShaft) bm.neckShaft.material = on ? m.barbSkin : m.steel;

    if (Array.isArray(bm.spineCups)) {
        bm.spineCups.forEach((sc) => { sc.mesh.material = on ? m.barbSkin : sc.defaultMat; });
    }
    if (Array.isArray(bm.spineRims)) {
        bm.spineRims.forEach((r) => { r.visible = !on; });
    }
    for (const key of ['visor', 'chestEmblem', 'hipGearL', 'hipGearR', 'tailboneWheel', 'neckPitchWheel', 'neckRollWheel']) {
        if (bm[key]) bm[key].visible = !on;
    }

    for (const leg of [bm.lLeg, bm.rLeg]) {
        if (!leg) continue;
        if (leg.hipJoint) leg.hipJoint.material = on ? m.barbSkin : m.dark;
        if (leg.kneeJoint) leg.kneeJoint.material = on ? m.barbSkin : m.dark;
        if (leg.patellaMesh) leg.patellaMesh.material = on ? m.barbSkin : leg.defaultThighMat;
        if (leg.ankleJoint) leg.ankleJoint.material = on ? m.barbSkin : m.dark;
        if (leg.thighMesh) leg.thighMesh.material = on ? m.barbSkin : leg.defaultThighMat;
        if (leg.shinMesh) leg.shinMesh.material = on ? m.barbSkin : m.dark;
        if (leg.bootBody) leg.bootBody.material = on ? m.barbStrap : leg.defaultBootMat;
        if (leg.toeCap) leg.toeCap.material = on ? m.barbSkin : m.dark;
        if (leg.sandalWrap) leg.sandalWrap.visible = on;
        if (leg.upperCollar) leg.upperCollar.visible = !on;
        if (leg.lowerCollar) leg.lowerCollar.visible = !on;
    }
    for (const arm of [bm.lArm, bm.rArm]) {
        if (!arm) continue;
        if (arm.sJoint) arm.sJoint.material = on ? m.barbSkin : m.dark;
        if (arm.eJoint) arm.eJoint.material = on ? m.barbSkin : m.dark;
        if (arm.wristJoint) arm.wristJoint.material = on ? m.barbSkin : m.dark;
        if (arm.upper) arm.upper.material = on ? m.barbSkin : arm.defaultUpperMat;
        if (arm.forearm) arm.forearm.material = on ? m.barbSkin : arm.defaultForearmMat;
        if (arm.palmMesh) arm.palmMesh.material = on ? m.barbSkin : arm.defaultForearmMat;
        if (arm.mittenMesh) arm.mittenMesh.material = on ? m.barbSkin : arm.defaultForearmMat;
        if (arm.thumbMesh) arm.thumbMesh.material = on ? m.barbSkin : arm.defaultForearmMat;
        if (arm.bracer) arm.bracer.visible = on;
    }
    if (gm) {
        if (gm.barbarianHarnessGroup) gm.barbarianHarnessGroup.visible = on && (rig._gearChest === 'barbarian' || rig._paletteId === 'barbarian');
        if (gm.barbarianLoinclothGroup) gm.barbarianLoinclothGroup.visible = on && (rig._gearLegs === 'loincloth' || rig._paletteId === 'barbarian');
        if (gm.barbarianHairGroup) gm.barbarianHairGroup.visible = on && (!rig._gearHead || rig._gearHead === 'none');
    }
    if (rig._autoRemesh !== false) remeshRigToTextures(rig, rig._remeshOpts || {});
    return on;
}

export function applyArmorPalette(rig, paletteId = 'studio') {
    if (rig) rig._paletteId = paletteId || 'studio';
    const wantBarb = paletteId === 'barbarian' || rig?._gearChest === 'barbarian' || rig?._gearLegs === 'loincloth';
    if (!paletteId || paletteId === 'studio') {
        if (rig?.materials?.primary?.color) rig.materials.primary.color.setHex(0x29a3e8);
        if (rig?.materials?.dark?.color) rig.materials.dark.color.setHex(0x0f172a);
        if (rig?.isFemaleMannequin && rig.femaleMaterials?.mode === 'palette') {
            applyFemaleShaderMode(null, rig.femaleMaterials, 'palette');
        }
        applyBarbarianVisualState(rig, wantBarb);
        return { primary: 0x29a3e8, dark: 0x0f172a, trim: 0xfacc15 };
    }
    const p = ARMOR_PALETTES[paletteId] || ARMOR_PALETTES.teal;
    const m = rig?.materials;
    if (m) {
        m.primary?.color?.setHex?.(p.primary);
        m.dark?.color?.setHex?.(p.dark);
        m.trim?.color?.setHex?.(p.trim);
        if (p.cloth !== undefined) m.cloth?.color?.setHex?.(p.cloth);
        if (p.skin !== undefined) m.skin?.color?.setHex?.(p.skin);
        m.eyeGlow?.color?.setHex?.(p.trim);
        m.eyeGlow?.emissive?.setHex?.(p.trim);
    }
    if (rig?.isFemaleMannequin && rig.femaleMaterials?.mode === 'palette') {
        applyFemaleShaderMode(null, rig.femaleMaterials, 'palette');
    }
    applyBarbarianVisualState(rig, wantBarb);
    return p;
}

export function applyKenshiGearSlots(rig, state) {
    const gm = rig?.gearMeshes;
    const head = state?.gearHead || 'none';
    const chest = state?.gearChest || 'gi';
    const pack = state?.gearPack || 'none';
    const legs = state?.gearLegs || 'cargo';
    const boots = state?.gearBoots || 'sandals';
    if (rig) {
        rig._gearHead = head;
        rig._gearChest = chest;
        rig._gearLegs = legs;
        if (state?.paletteId) rig._paletteId = state.paletteId;
    }
    if (gm) {
        const isKabuto = head === 'kabuto';
        if (gm.helmCap) gm.helmCap.visible = isKabuto;
        if (gm.neckGuard) gm.neckGuard.visible = isKabuto;
        if (gm.headband) gm.headband.visible = isKabuto;
        if (gm.browPlate) gm.browPlate.visible = isKabuto;
        if (gm.topknotGroup) gm.topknotGroup.visible = head === 'topknot';
        if (gm.strawHatGroup) gm.strawHatGroup.visible = head === 'strawhat';
        if (gm.ashHoodGroup) gm.ashHoodGroup.visible = head === 'hood';
        if (gm.chestPlate) gm.chestPlate.visible = chest === 'plate';
        if (gm.chestCrest) gm.chestCrest.visible = chest === 'plate';
        if (gm.dustcoatTails) gm.dustcoatTails.visible = chest === 'dustcoat';
        if (rig.scarfRoot) rig.scarfRoot.visible = (chest === 'plate' || chest === 'dustcoat');
        if (rig.sashRoot) rig.sashRoot.visible = (chest === 'plate' || chest === 'dustcoat');
        if (gm.thiefPackGroup) gm.thiefPackGroup.visible = pack === 'thief';
        if (gm.traderPackGroup) gm.traderPackGroup.visible = pack === 'trader';
        if (Array.isArray(gm.tassets)) gm.tassets.forEach((t) => { t.visible = chest === 'plate'; });
        if (Array.isArray(gm.legPlates)) gm.legPlates.forEach((p) => { p.visible = legs === 'plated'; });
    }
    const wantBarb = (rig?._paletteId === 'barbarian') || chest === 'barbarian' || legs === 'loincloth';
    applyBarbarianVisualState(rig, wantBarb);
    const wCfg = WEAPON_CONFIGS[state?.weaponType] || WEAPON_CONFIGS.sword_2h;
    let totalKg = 2.0
        + (GEAR_SLOT_WEIGHTS.head[head] ?? 0)
        + (GEAR_SLOT_WEIGHTS.chest[chest] ?? 0)
        + (GEAR_SLOT_WEIGHTS.pack[pack] ?? 0)
        + (GEAR_SLOT_WEIGHTS.legs[legs] ?? 0)
        + (GEAR_SLOT_WEIGHTS.boots[boots] ?? 0);
    if (!wCfg.isUnarmed && state?.weaponType !== 'unarmed') totalKg += wCfg.isTwoHand ? 6.5 : 3.0;
    if (state?.offHandType === 'shield') totalKg += 4.5;
    else if (state?.offHandType === 'scabbard') totalKg += 1.2;
    const speedPct = Math.max(62, Math.min(108, Math.round(108 - Math.max(0, totalKg - 10) * 1.15)));
    return { totalKg, speedPct, encumbranceMult: speedPct / 100 };
}

export function updateStudioEquipmentVisibility(rig, state) {
    if (!rig || !state) return;
    const magicHide = Boolean(state.magic?.active && state.magic?.pose?.hideWeapons);
    const carryHide = Boolean(state.carry?.active || state.crawling);
    const bowHide = Boolean(state.actionAttack?.active && state.actionAttack?.pose?.bowVisible);
    const hideAllWpn = magicHide || carryHide || bowHide;
    const wCfg = WEAPON_CONFIGS[state.weaponType] || WEAPON_CONFIGS.sword_2h;
    const isUnarmed = Boolean(wCfg.isUnarmed || state.weaponType === 'unarmed');
    rig.twoHandWeaponRoot.visible = !hideAllWpn && !isUnarmed && wCfg.isTwoHand;
    rig.oneHandWeaponRoot.visible = !hideAllWpn && !isUnarmed && !wCfg.isTwoHand;
    Object.keys(rig.twoHandMeshes).forEach((k) => { rig.twoHandMeshes[k].visible = !hideAllWpn && !isUnarmed && k === state.weaponType; });
    Object.keys(rig.oneHandMeshes).forEach((k) => { rig.oneHandMeshes[k].visible = !hideAllWpn && !isUnarmed && k === state.weaponType; });
    const showOffHand = !hideAllWpn && !isUnarmed && !wCfg.isTwoHand && state.offHandType && state.offHandType !== 'none'
        && (state.offHandType !== 'scabbard' || state.weaponType === 'sword_1h');
    rig.offHandRoot.visible = showOffHand;
    Object.keys(rig.offHandMeshes).forEach((k) => { rig.offHandMeshes[k].visible = k === state.offHandType; });
    if (rig.boltMesh) rig.boltMesh.visible = state.boltLoaded !== false;
    if (rig.tallyStickMesh) rig.tallyStickMesh.visible = Boolean(state.magic?.active && state.magic?.pose?.tallyStickVisible);
    if (rig.slagCanisterMesh) rig.slagCanisterMesh.visible = Boolean(state.magic?.active && state.magic?.pose?.canisterVisible);
    if (rig.recurveBowMesh) rig.recurveBowMesh.visible = bowHide;
    if (rig.carryCrateMesh) rig.carryCrateMesh.visible = Boolean(state.carry?.active && state.carry?.mode === 'object_front' && state.carry?.showDebugProp !== false);
    if (rig.carryBodyDummyMesh) rig.carryBodyDummyMesh.visible = Boolean(state.carry?.active && state.carry?.mode === 'body_shoulder' && state.carry?.showDebugProp !== false);
}

export function updateWingKinematics(wingPair, timeNow, { isAirborne = false, isRunning = false, dodgeActive = false } = {}) {
    if (!wingPair) return;
    const flapFreq = isAirborne ? (isRunning ? 7.8 : 5.4) : 1.6;
    const flapPhase = timeNow * flapFreq;
    const downstroke = Math.sin(flapPhase);
    const featherLag = Math.sin(flapPhase - 0.65);
    [wingPair.left, wingPair.right].forEach((w) => {
        const s = w.sideSign;
        if (isAirborne) {
            w.root.rotation.set(isRunning ? 0.35 : 0.12, s * (-0.28 + Math.cos(flapPhase) * 0.22), s * (0.18 + downstroke * 0.68));
            w.mid.rotation.set(0, s * (-0.15 + featherLag * 0.18), s * (-0.12 + featherLag * 0.52));
        } else {
            const flare = dodgeActive ? 0.65 : (isRunning ? 0.22 : 0.0);
            w.root.rotation.set(0.12, s * (-0.95 + flare * 0.55), s * (-0.42 + flare * 0.45 + downstroke * 0.04));
            w.mid.rotation.set(0, s * (-0.55 + flare * 0.35), s * (-0.48 + flare * 0.35));
        }
    });
}

export function configureQuadrupedSpecies(quadRig, species = 'wolf') {
    if (!quadRig) return;
    quadRig.species = species;
    const baseSpecies = species === 'winged_griffin' ? 'wolf' : species;
    const p = QUAD_PROPS[baseSpecies] || QUAD_PROPS.wolf;
    const isWolf = baseSpecies === 'wolf';
    const hasWings = species === 'winged_griffin';
    const qm = quadRig.materials;

    quadRig.wings?.setVisible?.(hasWings);
    quadRig.spine.position.set(0, 0.01, p.spineLen * 0.44);
    quadRig.chest.position.set(0, 0.02, p.spineLen * 0.46);
    quadRig.neck.position.set(0, isWolf ? 0.08 : 0.16, isWolf ? 0.18 : 0.24);
    quadRig.head.position.set(0, isWolf ? 0.20 : 0.44, isWolf ? 0.14 : 0.22);
    quadRig.tailRoot.position.set(0, isWolf ? 0.07 : 0.15, isWolf ? -0.17 : -0.27);

    const coatMat = isWolf ? qm.wolfFur : qm.horseCoat;
    const tailMat = isWolf ? qm.wolfFur : qm.horseMane;
    quadRig.bodyMeshes?.forEach((m) => { if (m) m.material = coatMat; });
    quadRig.tailSegs.forEach((seg, idx) => {
        seg.mesh.material = (isWolf && idx === 3) ? qm.wolfBelly : tailMat;
        seg.mesh.scale.set(isWolf ? 1.0 : 1.15, isWolf ? 1.0 : 1.35 + idx * 0.15, isWolf ? 1.0 : 1.15);
    });
    const limbs = [
        { limb: quadRig.frontLeft, x: p.halfWidth, z: 0.12, l1: p.foreL1, l2: p.foreL2 },
        { limb: quadRig.frontRight, x: -p.halfWidth, z: 0.12, l1: p.foreL1, l2: p.foreL2 },
        { limb: quadRig.backLeft, x: p.halfWidth, z: -0.08, l1: p.hindL1, l2: p.hindL2 },
        { limb: quadRig.backRight, x: -p.halfWidth, z: -0.08, l1: p.hindL1, l2: p.hindL2 }
    ];
    limbs.forEach(({ limb, x, z, l1, l2 }) => {
        limb.root.position.set(x, -0.04, z);
        limb.upperMesh.material = coatMat; limb.midJoint.material = coatMat; limb.lowerMesh.material = coatMat;
        limb.pawMesh.material = isWolf ? qm.wolfBelly : qm.hoofMat;
        const rScale = isWolf ? 1.0 : 1.38;
        limb.upperMesh.scale.set(rScale, l1 / 0.32, rScale); limb.upperMesh.position.y = -l1 / 2; limb.mid.position.y = -l1;
        limb.lowerMesh.scale.set(rScale * 0.92, l2 / 0.34, rScale * 0.92); limb.lowerMesh.position.y = -l2 / 2; limb.foot.position.y = -l2;
        limb.pawMesh.scale.set(isWolf ? 1.0 : 1.25, isWolf ? 1.0 : 1.35, isWolf ? 0.95 : 0.85);
    });
}

export function buildQuadrupedRig(THREE, baseMats = null, opts = {}) {
    if (!THREE) return null;
    const mats = baseMats || buildStudioMaterials(THREE);
    const clothBump = createStudioBumpTexture(THREE, 'cloth');
    const qm = {
        wolfFur: new THREE.MeshStandardMaterial({ color: 0x333b48, roughness: 0.84, bumpMap: clothBump || null, bumpScale: 0.032 }),
        wolfDorsal: new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.88 }),
        wolfBelly: new THREE.MeshStandardMaterial({ color: 0xa8b5c4, roughness: 0.80 }),
        wolfEyes: new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
        horseCoat: new THREE.MeshStandardMaterial({ color: 0x5c341d, roughness: 0.62 }),
        horseMane: new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.86 }),
        hoofMat: new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.45, metalness: 0.25 })
    };

    const quadRig = {
        root: new THREE.Group(),
        pelvis: new THREE.Group(),
        spine: new THREE.Group(),
        chest: new THREE.Group(),
        neck: new THREE.Group(),
        head: new THREE.Group(),
        tailRoot: new THREE.Group(),
        tailSegs: [],
        bodyMeshes: [],
        species: opts.species || 'wolf',
        materials: qm
    };
    quadRig.root.name = opts.name || 'studio_quadruped_rig';
    quadRig.root.add(quadRig.pelvis);
    quadRig.pelvis.add(quadRig.spine, quadRig.tailRoot);
    quadRig.spine.add(quadRig.chest);
    quadRig.chest.add(quadRig.neck);
    quadRig.neck.add(quadRig.head);

    const pelvM = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.142, 0.34, 12), qm.wolfFur);
    pelvM.rotation.x = Math.PI / 2; pelvM.scale.set(0.92, 1.0, 1.16);
    const spineM = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.124, 0.38, 12), qm.wolfFur);
    spineM.rotation.x = Math.PI / 2; spineM.scale.set(0.90, 1.0, 1.18);
    const chestM = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.150, 0.44, 12), qm.wolfFur);
    chestM.rotation.x = Math.PI / 2; chestM.scale.set(0.94, 1.0, 1.26);
    const neckM = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.146, 0.30, 12), qm.wolfFur);
    neckM.position.set(0, 0.11, 0.08); neckM.rotation.x = 0.56;
    const skullM = new THREE.Mesh(new THREE.DodecahedronGeometry(0.118, 1), qm.wolfFur);
    skullM.position.set(0, 0.035, 0.075); skullM.scale.set(1.04, 0.92, 1.18);
    const snoutM = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.064, 0.165, 8), qm.wolfFur);
    snoutM.rotation.x = Math.PI / 2 + 0.06; snoutM.scale.set(0.95, 1.0, 0.78); snoutM.position.set(0, 0.022, 0.225);
    const noseM = new THREE.Mesh(new THREE.DodecahedronGeometry(0.024, 0), qm.hoofMat);
    noseM.position.set(0, 0.028, 0.308);
    quadRig.pelvis.add(pelvM); quadRig.spine.add(spineM); quadRig.chest.add(chestM);
    quadRig.neck.add(neckM); quadRig.head.add(skullM, snoutM, noseM);
    quadRig.bodyMeshes.push(pelvM, spineM, chestM, neckM, skullM, snoutM);
    [-1, 1].forEach((s) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.125, 5), qm.wolfDorsal);
        ear.position.set(s * 0.066, 0.142, 0.025); ear.rotation.set(0.14, s * -0.18, s * -0.22);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), qm.wolfEyes);
        eye.position.set(s * 0.054, 0.056, 0.172);
        quadRig.head.add(ear, eye);
    });

    let prevT = quadRig.tailRoot;
    [[0.038, 0.056], [0.056, 0.052], [0.052, 0.036], [0.036, 0.014]].forEach(([rt, rb], idx) => {
        const tg = new THREE.Group();
        tg.position.set(0, idx === 0 ? 0.04 : -0.135, idx === 0 ? -0.02 : 0);
        const tm = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, 0.155, 9), idx === 3 ? qm.wolfBelly : qm.wolfFur);
        tm.position.y = -0.068; tg.add(tm); prevT.add(tg); quadRig.tailSegs.push({ group: tg, mesh: tm }); prevT = tg;
    });

    const mkQuadLimb = (parent) => {
        const root = new THREE.Group(); parent.add(root);
        const upperMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.046, 0.32, 10), qm.wolfFur); upperMesh.position.y = -0.16; root.add(upperMesh);
        const mid = new THREE.Group(); mid.position.y = -0.32; root.add(mid);
        const midJoint = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), qm.wolfFur); mid.add(midJoint);
        const lowerMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.030, 0.34, 10), qm.wolfFur); lowerMesh.position.y = -0.17; mid.add(lowerMesh);
        const foot = new THREE.Group(); foot.position.y = -0.34; mid.add(foot);
        const pawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.042, 0.105), qm.wolfBelly); pawMesh.position.set(0, -0.015, 0.022); foot.add(pawMesh);
        return { root, mid, foot, upperMesh, lowerMesh, midJoint, pawMesh };
    };
    quadRig.frontLeft = mkQuadLimb(quadRig.chest);
    quadRig.frontRight = mkQuadLimb(quadRig.chest);
    quadRig.backLeft = mkQuadLimb(quadRig.pelvis);
    quadRig.backRight = mkQuadLimb(quadRig.pelvis);
    quadRig.wings = buildWingPair(THREE, quadRig.chest, 1.38, qm.wolfBelly, mats.trim);
    quadRig.wings.left.root.position.set(0.16, 0.18, 0.02);
    quadRig.wings.right.root.position.set(-0.16, 0.18, 0.02);
    configureQuadrupedSpecies(quadRig, quadRig.species);
    enableStudioShadows(quadRig.root);
    quadRig.root.visible = false;
    if (opts.scene) opts.scene.add(quadRig.root);
    return quadRig;
}

export function animateStudioNpcRig(rig, opts = {}, time = 0) {
    if (!rig || !rig.pelvis) return;
    const isMoving = Boolean(opts.isMoving);
    const isRunning = Boolean(opts.isRunning);
    const phaseOff = Number(opts.phaseOffset || 0);
    const { LEG_L1, LEG_L2, ANKLE_HEIGHT, HIP_HALF_WIDTH } = KINEMATICS_CONSTANTS;
    const freq = isRunning ? 10.5 : (isMoving ? 6.8 : 1.7);
    const t = time * freq + phaseOff;
    const swing = isMoving ? (isRunning ? 0.62 : 0.40) : 0.0;
    const hipY = (LEG_L1 + LEG_L2 + ANKLE_HEIGHT) - (isMoving ? (isRunning ? 0.075 : 0.028) : 0.008) + Math.abs(Math.sin(t)) * (isMoving ? (isRunning ? 0.042 : 0.022) : 0) + Math.sin(t) * (isMoving ? 0 : 0.008);

    rig.pelvis.position.set(0, hipY, 0);
    rig.pelvis.rotation.set(isRunning ? 0.14 : (isMoving ? 0.045 : 0.015), Math.sin(t) * (isMoving ? 0.06 : 0.01), 0);
    rig.chest.rotation.set(isRunning ? 0.10 : (isMoving ? 0.03 : 0), -Math.sin(t) * (isMoving ? 0.08 : 0.015), 0);
    rig.head.rotation.set(isMoving ? -0.02 : Math.sin(t * 0.5) * 0.03, Math.sin(time * 0.9 + phaseOff) * (isMoving ? 0.06 : 0.18), 0);

    const poseLeg = (leg, sign, phase) => {
        if (!leg) return;
        const s = Math.sin(phase);
        const c = Math.cos(phase);
        const thighRx = isMoving ? (-s * swing - 0.05) : 0.02;
        const kneeBend = isMoving ? Math.max(0.06, (c > 0 ? c : 0.12) * (isRunning ? 0.85 : 0.52)) : 0.05;
        const shinRx = thighRx + kneeBend;
        const hipX = sign * HIP_HALF_WIDTH;
        const kneeY = hipY - Math.cos(thighRx) * LEG_L1;
        const kneeZ = -Math.sin(thighRx) * LEG_L1;
        const ankleY = kneeY - Math.cos(shinRx) * LEG_L2;
        const ankleZ = kneeZ - Math.sin(shinRx) * LEG_L2;
        leg.hipGroup.position.set(hipX, hipY, 0);
        leg.hipGroup.rotation.set(thighRx, 0, 0);
        leg.shinGroup.position.set(hipX, kneeY, kneeZ);
        leg.shinGroup.rotation.set(shinRx, 0, 0);
        leg.footGroup.position.set(hipX, Math.max(ANKLE_HEIGHT, ankleY), ankleZ);
        leg.footGroup.rotation.set(isMoving ? s * 0.22 : 0, 0, 0);
    };
    poseLeg(rig.leftLeg, 1, t);
    poseLeg(rig.rightLeg, -1, t + Math.PI);

    const armSwing = isMoving ? Math.sin(t) * (isRunning ? 0.72 : 0.42) : Math.sin(t) * 0.03;
    const armElb = isMoving ? (isRunning ? -0.95 : -0.35) : -0.18;
    if (rig.leftArm) {
        rig.leftArm.shoulder.rotation.set(armSwing, 0, 0.08);
        rig.leftArm.elbow.rotation.set(armElb, 0, 0);
    }
    if (rig.rightArm) {
        const hasWeapon = Boolean(rig.userData?.handWeaponMesh);
        rig.rightArm.shoulder.rotation.set(hasWeapon ? -0.25 - armSwing * 0.55 : -armSwing, 0, -0.08);
        rig.rightArm.elbow.rotation.set(hasWeapon ? -0.45 : armElb, 0, 0);
    }
    if (Array.isArray(rig.scarfSegs)) {
        rig.scarfSegs.forEach((seg, idx) => {
            seg.rotation.x = 0.16 + (isMoving ? 0.32 : 0.04) + Math.sin(time * 4.2 + phaseOff - idx * 0.7) * (isMoving ? 0.16 : 0.05);
        });
    }
    if (Array.isArray(rig.sashSegs)) {
        rig.sashSegs.forEach((seg, idx) => {
            seg.rotation.z = Math.sin(time * 3.6 + phaseOff - idx * 0.6) * (isMoving ? 0.12 : 0.04);
        });
    }
}
