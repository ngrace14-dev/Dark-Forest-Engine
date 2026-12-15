// ============================================================================
// Dark Forest Engine - Movement Studio Character Rig & Arsenal Builder
// File: src/render_core/kinematics/studio_rig_builder.js
// ============================================================================

import { KINEMATICS_CONSTANTS } from './solver.js';
import { WEAPON_CONFIGS, ARMOR_PALETTES, GEAR_SLOT_WEIGHTS, QUAD_PROPS } from './presets.js';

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

export function buildStudioMaterials(THREE, palette = {}) {
    const clothBump = createStudioBumpTexture(THREE, 'cloth');
    const armorBump = createStudioBumpTexture(THREE, 'armor');
    const primary = new THREE.MeshStandardMaterial({ color: palette.primary ?? palette.tunic ?? 0x33656c, roughness: 0.42, metalness: 0.28, bumpMap: armorBump || null, bumpScale: 0.015 });
    const dark = new THREE.MeshStandardMaterial({ color: palette.dark ?? palette.pants ?? 0x1e293b, roughness: 0.36, metalness: 0.46 });
    const trim = new THREE.MeshStandardMaterial({ color: palette.trim ?? palette.gold ?? 0xd97706, roughness: 0.28, metalness: 0.78 });
    const skin = new THREE.MeshStandardMaterial({ color: palette.skin ?? 0xd6b49c, roughness: 0.58, metalness: 0.04 });
    const leather = new THREE.MeshStandardMaterial({ color: palette.leather ?? palette.wood ?? 0x78350f, roughness: 0.65, metalness: 0.1 });
    const steel = new THREE.MeshStandardMaterial({ color: palette.steel ?? 0xe2e8f0, roughness: 0.18, metalness: 0.92 });
    const hamon = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.10, metalness: 0.98, emissive: 0x38bdf8, emissiveIntensity: 0.16 });
    const scabbard = new THREE.MeshStandardMaterial({ color: palette.scabbard ?? 0x0f172a, roughness: 0.35, metalness: 0.45 });
    const eyeGlow = new THREE.MeshBasicMaterial({ color: palette.eyeGlow ?? 0x38bdf8 });
    const cloth = new THREE.MeshStandardMaterial({ color: palette.cloth ?? 0x0f172a, roughness: 0.74, metalness: 0.06, bumpMap: clothBump || null, bumpScale: 0.02 });
    return {
        primary, dark, trim, skin, leather, steel, hamon, scabbard, eyeGlow, cloth,
        tunic: primary, pants: dark, boot: leather, helm: dark, wood: leather, gold: trim
    };
}

export function buildStudioCharacterRig(THREE, opts = {}) {
    if (!THREE) return null;
    const { LEG_L1, LEG_L2, ARM_L1, ARM_L2, HIP_HALF_WIDTH, SHOULDER_HALF_WIDTH } = KINEMATICS_CONSTANTS;
    const mats = opts.materials || buildStudioMaterials(THREE, opts.palette);
    const rig = {
        root: new THREE.Group(),
        pelvis: new THREE.Group(),
        spine: new THREE.Group(),
        chest: new THREE.Group(),
        neck: new THREE.Group(),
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
    rig.root.add(rig.pelvis);

    const pelvisCore = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.135, 0.14, 14), mats.dark);
    pelvisCore.scale.set(1.12, 1.0, 0.82);
    const sashBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.156, 0.156, 0.055, 14), mats.leather);
    sashBelt.scale.set(1.14, 1.0, 0.84); sashBelt.position.y = 0.045;
    const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.058, 0.025), mats.trim);
    beltBuckle.position.set(0, 0.045, 0.132);
    rig.pelvis.add(pelvisCore, sashBelt, beltBuckle);

    let sashParent = rig.pelvis;
    for (let i = 0; i < 3; i++) {
        const seg = new THREE.Group();
        seg.position.set(i === 0 ? 0.12 : 0, i === 0 ? 0.02 : -0.10, i === 0 ? -0.11 : 0);
        const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.046 - i * 0.006, 0.11, 0.012), mats.trim);
        ribbon.position.y = -0.05;
        seg.add(ribbon); sashParent.add(seg); rig.sashSegs.push(seg); sashParent = seg;
    }

    const tassetGroups = [];
    [-1, 1].forEach((side) => {
        const tg = new THREE.Group();
        tg.position.set(side * 0.165, 0.01, 0);
        tg.rotation.z = side * -0.14;
        for (let tier = 0; tier < 3; tier++) {
            const plate = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.056, 0.195 - tier * 0.01), tier % 2 === 0 ? mats.primary : mats.dark);
            plate.position.set(side * tier * 0.008, -0.036 - tier * 0.058, 0);
            const lace = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.012, 0.198 - tier * 0.01), mats.trim);
            lace.position.set(side * tier * 0.008, -0.064 - tier * 0.058, 0);
            tg.add(plate, lace);
        }
        rig.pelvis.add(tg);
        tassetGroups.push(tg);
    });

    rig.spine.position.set(0, 0.07, 0);
    rig.pelvis.add(rig.spine);
    const abdomenMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.142, 0.18, 14), mats.primary);
    abdomenMesh.scale.set(1.15, 1.0, 0.82); abdomenMesh.position.y = 0.09;
    rig.spine.add(abdomenMesh);
    [0.04, 0.10].forEach((ly) => {
        const lame = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.154, 0.024, 14), mats.dark);
        lame.scale.set(1.16, 1.0, 0.84); lame.position.y = ly;
        rig.spine.add(lame);
    });

    rig.chest.position.set(0, 0.18, 0);
    rig.spine.add(rig.chest);
    const chestTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.165, 0.26, 14), mats.primary);
    chestTorso.scale.set(1.18, 1.0, 0.84); chestTorso.position.y = 0.13;
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.17, 0.05), mats.dark);
    chestPlate.position.set(0, 0.155, 0.158); chestPlate.rotation.x = -0.08;
    const chestCrest = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.095, 0.018), mats.trim);
    chestCrest.position.set(0, 0.165, 0.182); chestCrest.rotation.x = -0.08;
    const collarMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.112, 0.06, 12), mats.dark);
    collarMesh.position.y = 0.275;
    const collarTrim = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.009, 8, 18), mats.trim);
    collarTrim.rotation.x = Math.PI / 2; collarTrim.position.y = 0.302;
    rig.chest.add(chestTorso, chestPlate, chestCrest, collarMesh, collarTrim);

    let scarfParent = rig.chest;
    for (let i = 0; i < 4; i++) {
        const seg = new THREE.Group();
        seg.position.set(0, i === 0 ? 0.24 : -0.105, i === 0 ? -0.165 : 0);
        const clothPiece = new THREE.Mesh(new THREE.BoxGeometry(0.14 - i * 0.012, 0.115, 0.018), mats.cloth);
        clothPiece.position.y = -0.052;
        seg.add(clothPiece); scarfParent.add(seg); rig.scarfSegs.push(seg); scarfParent = seg;
    }

    rig.neck.position.set(0, 0.28, 0);
    rig.chest.add(rig.neck);
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.054, 0.075, 10), mats.skin);
    neckMesh.position.y = 0.035;
    rig.neck.add(neckMesh);

    rig.head.position.set(0, 0.07, 0);
    rig.neck.add(rig.head);
    const skullMesh = new THREE.Mesh(new THREE.SphereGeometry(0.114, 18, 16), mats.skin);
    skullMesh.scale.set(0.92, 1.12, 0.98); skullMesh.position.y = 0.105;
    const helmCap = new THREE.Mesh(new THREE.SphereGeometry(0.120, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), mats.dark);
    helmCap.scale.set(0.95, 1.08, 1.03); helmCap.position.set(0, 0.11, -0.004);
    const neckGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.132, 0.062, 16, 1, true, Math.PI * 0.65, Math.PI * 1.7), mats.dark);
    neckGuard.position.set(0, 0.084, -0.01);
    const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.120, 0.120, 0.024, 16), mats.dark);
    headband.scale.set(0.95, 1.0, 1.02); headband.position.set(0, 0.118, 0.002);
    const browPlate = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.020, 0.024), mats.trim);
    browPlate.position.set(0, 0.118, 0.112);
    rig.head.add(skullMesh, helmCap, neckGuard, headband, browPlate);
    [-1, 1].forEach((side) => {
        const horn = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.074, 0.012), mats.trim);
        horn.position.set(side * 0.026, 0.156, 0.112); horn.rotation.z = side * -0.44; horn.rotation.x = 0.18;
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.010, 0.014), mats.eyeGlow);
        eye.position.set(side * 0.035, 0.098, 0.108); eye.rotation.y = side * 0.22;
        rig.head.add(horn, eye);
    });
    const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.032, 0.022), mats.skin);
    noseBridge.position.set(0, 0.082, 0.110);
    const menpoMask = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.082, 0.072, 14, 1, false, -Math.PI * 0.45, Math.PI * 0.9), mats.dark);
    menpoMask.position.set(0, 0.052, 0.012);
    rig.head.add(noseBridge, menpoMask);

    const strawHatGroup = new THREE.Group();
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.125, 20), mats.leather);
    hatCone.position.set(0, 0.20, 0);
    const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.012, 8, 24), mats.trim);
    hatRim.rotation.x = Math.PI / 2; hatRim.position.set(0, 0.145, 0);
    strawHatGroup.add(hatCone, hatRim); strawHatGroup.visible = false;
    rig.head.add(strawHatGroup);

    const ashHoodGroup = new THREE.Group();
    const hoodCowl = new THREE.Mesh(new THREE.SphereGeometry(0.130, 16, 14), mats.cloth);
    hoodCowl.scale.set(1.02, 1.14, 1.08); hoodCowl.position.set(0, 0.11, -0.012);
    const hoodMask = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.118, 0.062, 14), mats.cloth);
    hoodMask.position.set(0, 0.064, 0.008);
    ashHoodGroup.add(hoodCowl, hoodMask); ashHoodGroup.visible = false;
    rig.head.add(ashHoodGroup);

    const topknotGroup = new THREE.Group();
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.118, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), mats.dark);
    hairCap.position.set(0, 0.112, -0.006);
    const bunTie = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.020, 8), mats.primary);
    bunTie.position.set(0, 0.222, -0.028); bunTie.rotation.x = -0.25;
    const topBun = new THREE.Mesh(new THREE.DodecahedronGeometry(0.040, 0), mats.dark);
    topBun.position.set(0, 0.248, -0.036); topBun.scale.set(0.95, 1.15, 0.95);
    topknotGroup.add(hairCap, bunTie, topBun); topknotGroup.visible = false;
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
        helmCap, neckGuard, headband, browPlate, strawHatGroup, ashHoodGroup, topknotGroup,
        chestPlate, chestCrest, dustcoatTails, thiefPackGroup, traderPackGroup,
        tassets: tassetGroups,
        legPlates: []
    };

    const buildLeg = (isLeft) => {
        const sign = isLeft ? 1 : -1;
        const hip = new THREE.Group();
        hip.position.set(sign * HIP_HALF_WIDTH, -0.03, 0);
        rig.pelvis.add(hip);
        const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 10), mats.dark);
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.052, LEG_L1, 12), mats.dark);
        thigh.position.y = -LEG_L1 * 0.5;
        const thighPlate = new THREE.Mesh(new THREE.BoxGeometry(0.080, 0.21, 0.030), mats.primary);
        thighPlate.position.set(sign * 0.032, -LEG_L1 * 0.45, 0.046); thighPlate.rotation.y = sign * 0.35;
        thighPlate.visible = false;
        rig.gearMeshes.legPlates.push(thighPlate);
        const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 10), mats.skin);
        kneeCap.position.y = -LEG_L1;
        const kneeGuard = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.070, 0.034), mats.trim);
        kneeGuard.position.set(0, -LEG_L1, 0.044);
        hip.add(hipJoint, thigh, thighPlate, kneeCap, kneeGuard);
        const shin = new THREE.Group();
        shin.position.set(0, -LEG_L1, 0);
        hip.add(shin);
        const shinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.040, LEG_L2, 12), mats.dark);
        shinMesh.position.y = -LEG_L2 * 0.5;
        const gaiter = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.045, LEG_L2 * 0.55, 12), mats.primary);
        gaiter.position.y = -LEG_L2 * 0.62;
        shin.add(shinMesh, gaiter);
        const foot = new THREE.Group();
        foot.position.set(0, -LEG_L2, 0);
        shin.add(foot);
        const bootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.055, 0.18), mats.leather);
        bootUpper.position.set(0, -0.025, 0.038);
        const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.018, 0.19), mats.dark);
        bootSole.position.set(0, -0.052, 0.038);
        foot.add(bootUpper, bootSole);
        return { hip, shin, foot };
    };

    const lLeg = buildLeg(true), rLeg = buildLeg(false);
    rig.lHip = lLeg.hip; rig.lShin = lLeg.shin; rig.lFoot = lLeg.foot;
    rig.rHip = rLeg.hip; rig.rShin = rLeg.shin; rig.rFoot = rLeg.foot;

    const buildArm = (isLeft) => {
        const sign = isLeft ? 1 : -1;
        const shoulder = new THREE.Group();
        shoulder.position.set(sign * SHOULDER_HALF_WIDTH, 0.22, 0);
        rig.chest.add(shoulder);
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.070, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65), mats.dark);
        pauldron.rotation.z = sign * -0.35;
        const sodeGroup = new THREE.Group();
        sodeGroup.position.set(sign * 0.052, -0.008, 0);
        sodeGroup.rotation.z = sign * -0.22;
        for (let t = 0; t < 3; t++) {
            const sPlate = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.044, 0.135), t === 1 ? mats.primary : mats.dark);
            sPlate.position.set(sign * t * 0.006, -t * 0.042, 0);
            const sTrim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.010, 0.138), mats.trim);
            sTrim.position.set(sign * t * 0.006, -0.020 - t * 0.042, 0);
            sodeGroup.add(sPlate, sTrim);
        }
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.042, ARM_L1, 10), mats.primary);
        upper.position.y = -ARM_L1 * 0.5;
        shoulder.add(pauldron, sodeGroup, upper);
        const elbow = new THREE.Group();
        elbow.position.set(0, -ARM_L1, 0);
        shoulder.add(elbow);
        const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), mats.skin);
        const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.035, ARM_L2 * 0.52, 10), mats.skin);
        fore.position.y = -ARM_L2 * 0.26;
        const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.039, ARM_L2 * 0.48, 10), mats.dark);
        bracer.position.y = -ARM_L2 * 0.72;
        const bracerTrim = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.006, 6, 14), mats.trim);
        bracerTrim.rotation.x = Math.PI / 2; bracerTrim.position.y = -ARM_L2 * 0.94;
        const hand = new THREE.Group();
        hand.position.set(0, -ARM_L2, 0);
        const fist = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.064, 0.060), mats.leather);
        fist.position.y = -0.024;
        const knuckleGuard = new THREE.Mesh(new THREE.BoxGeometry(0.060, 0.018, 0.064), mats.trim);
        knuckleGuard.position.y = -0.032;
        const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.034, 0.022), mats.leather);
        thumb.position.set(-sign * 0.028, -0.022, 0.026); thumb.rotation.z = sign * 0.35;
        hand.add(fist, knuckleGuard, thumb);
        elbow.add(elbowJoint, fore, bracer, bracerTrim, hand);
        return { shoulder, elbow, hand };
    };

    rig.leftArm = buildArm(true);
    rig.rightArm = buildArm(false);
    rig.wings = buildWingPair(THREE, rig.chest, 1.05, mats.cloth, mats.trim);
    rig.wings.setVisible(false);
    if (opts.scene) opts.scene.add(rig.root);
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

    const sword2h = new THREE.Group();
    const s2Hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.30, 8), mats.wood);
    s2Hilt.rotation.x = Math.PI / 2; s2Hilt.position.z = -0.10;
    const s2Guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.03), mats.gold);
    s2Guard.position.z = 0.05;
    const s2Blade = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.96), mats.steel);
    s2Blade.position.z = 0.54;
    sword2h.add(s2Hilt, s2Guard, s2Blade);
    rig.twoHandWeaponRoot.add(sword2h);
    rig.twoHandMeshes.sword_2h = sword2h;

    const axe2h = new THREE.Group();
    const a2Haft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 1.15, 8), mats.wood);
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
    const spShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.72, 10), mats.wood);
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
    rifle.add(rfBody, rfBarrel, rfMag);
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
    const a1Haft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.62, 8), mats.wood);
    a1Haft.rotation.x = Math.PI / 2; a1Haft.position.z = 0.18;
    const a1Head = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.13), mats.steel);
    a1Head.position.set(0, -0.04, 0.44);
    axe1h.add(a1Haft, a1Head);
    rig.oneHandWeaponRoot.add(axe1h);
    rig.oneHandMeshes.axe_1h = axe1h;

    const mace1h = new THREE.Group();
    const m1Shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.62, 8), mats.leather);
    m1Shaft.rotation.x = Math.PI / 2; m1Shaft.position.z = 0.20;
    const m1Head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.072, 0), mats.steel);
    m1Head.position.z = 0.50;
    mace1h.add(m1Shaft, m1Head);
    rig.oneHandWeaponRoot.add(mace1h);
    rig.oneHandMeshes.mace_1h = mace1h;

    const warhammer2h = new THREE.Group();
    const whHaft = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 1.32, 8), mats.leather);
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

    enableStudioShadows(rig.root);
    enableStudioShadows(rig.twoHandWeaponRoot);
    enableStudioShadows(rig.oneHandWeaponRoot);
    enableStudioShadows(rig.offHandRoot);
    return rig;
}

export function applyArmorPalette(rig, paletteId = 'teal') {
    const p = ARMOR_PALETTES[paletteId] || ARMOR_PALETTES.teal;
    const m = rig?.materials;
    if (!m) return p;
    m.primary?.color?.setHex?.(p.primary);
    m.dark?.color?.setHex?.(p.dark);
    m.trim?.color?.setHex?.(p.trim);
    if (p.cloth !== undefined) m.cloth?.color?.setHex?.(p.cloth);
    if (p.skin !== undefined) m.skin?.color?.setHex?.(p.skin);
    m.eyeGlow?.color?.setHex?.(p.trim);
    m.eyeGlow?.emissive?.setHex?.(p.trim);
    return p;
}

export function applyKenshiGearSlots(rig, state) {
    const gm = rig?.gearMeshes;
    const head = state?.gearHead || 'kabuto';
    const chest = state?.gearChest || 'plate';
    const pack = state?.gearPack || 'none';
    const legs = state?.gearLegs || 'hakama';
    const boots = state?.gearBoots || 'plated';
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
        if (gm.thiefPackGroup) gm.thiefPackGroup.visible = pack === 'thief';
        if (gm.traderPackGroup) gm.traderPackGroup.visible = pack === 'trader';
        if (Array.isArray(gm.tassets)) gm.tassets.forEach((t) => { t.visible = chest === 'plate'; });
        if (Array.isArray(gm.legPlates)) gm.legPlates.forEach((p) => { p.visible = legs === 'plated'; });
    }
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
    const wCfg = WEAPON_CONFIGS[state.weaponType] || WEAPON_CONFIGS.sword_2h;
    const isUnarmed = Boolean(wCfg.isUnarmed || state.weaponType === 'unarmed');
    rig.twoHandWeaponRoot.visible = !isUnarmed && wCfg.isTwoHand;
    rig.oneHandWeaponRoot.visible = !isUnarmed && !wCfg.isTwoHand;
    Object.keys(rig.twoHandMeshes).forEach((k) => { rig.twoHandMeshes[k].visible = !isUnarmed && k === state.weaponType; });
    Object.keys(rig.oneHandMeshes).forEach((k) => { rig.oneHandMeshes[k].visible = !isUnarmed && k === state.weaponType; });
    const showOffHand = !isUnarmed && !wCfg.isTwoHand && state.offHandType && state.offHandType !== 'none'
        && (state.offHandType !== 'scabbard' || state.weaponType === 'sword_1h');
    rig.offHandRoot.visible = showOffHand;
    Object.keys(rig.offHandMeshes).forEach((k) => { rig.offHandMeshes[k].visible = k === state.offHandType; });
    if (rig.boltMesh) rig.boltMesh.visible = state.boltLoaded !== false;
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
