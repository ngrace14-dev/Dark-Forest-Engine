// ============================================================================
// Dark Forest Engine - Movement Studio Character Rig & Arsenal Builder
// File: src/render_core/kinematics/studio_rig_builder.js
// ============================================================================

import { KINEMATICS_CONSTANTS } from './solver.js';
import { WEAPON_CONFIGS } from './presets.js';

export function buildStudioMaterials(THREE, palette = {}) {
    return {
        tunic: new THREE.MeshStandardMaterial({ color: palette.tunic ?? 0x3b5949, roughness: 0.78 }),
        trim:  new THREE.MeshStandardMaterial({ color: palette.trim  ?? 0x94a3b8, roughness: 0.45, metalness: 0.5 }),
        pants: new THREE.MeshStandardMaterial({ color: palette.pants ?? 0x1e293b, roughness: 0.82 }),
        boot:  new THREE.MeshStandardMaterial({ color: palette.boot  ?? 0x0f172a, roughness: 0.65 }),
        skin:  new THREE.MeshStandardMaterial({ color: palette.skin  ?? 0xd6b49c, roughness: 0.65 }),
        helm:  new THREE.MeshStandardMaterial({ color: palette.helm  ?? 0x334155, roughness: 0.42, metalness: 0.45 }),
        steel: new THREE.MeshStandardMaterial({ color: palette.steel ?? 0xe2e8f0, roughness: 0.28, metalness: 0.78 }),
        wood:  new THREE.MeshStandardMaterial({ color: palette.wood  ?? 0x78350f, roughness: 0.82 }),
        gold:  new THREE.MeshStandardMaterial({ color: palette.gold  ?? 0xd97706, roughness: 0.35, metalness: 0.65 })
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
        boltMesh: null,
        scabbardMesh: null,
        materials: mats
    };
    rig.root.name = opts.name || 'studio_seeker_rig';
    rig.root.add(rig.pelvis);

    const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.13, 0.18), mats.pants);
    const beltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.285, 0.045, 0.195), mats.trim);
    beltMesh.position.y = 0.045;
    rig.pelvis.add(pelvisMesh, beltMesh);

    rig.spine.position.set(0, 0.065, 0);
    rig.pelvis.add(rig.spine);
    const abdomenMesh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.18, 0.16), mats.tunic);
    abdomenMesh.position.y = 0.09;
    rig.spine.add(abdomenMesh);

    rig.chest.position.set(0, 0.18, 0);
    rig.spine.add(rig.chest);
    const chestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.25, 0.20), mats.tunic);
    chestMesh.position.y = 0.125;
    rig.chest.add(chestMesh);

    rig.neck.position.set(0, 0.26, 0);
    rig.chest.add(rig.neck);
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.06, 12), mats.skin);
    neckMesh.position.y = 0.025;
    rig.neck.add(neckMesh);

    rig.head.position.set(0, 0.055, 0);
    rig.neck.add(rig.head);
    const headGeo = new THREE.SphereGeometry(0.098, 20, 16);
    headGeo.scale(0.88, 1.04, 0.94);
    const headMesh = new THREE.Mesh(headGeo, mats.skin);
    headMesh.position.y = 0.075;
    const helmGeo = new THREE.SphereGeometry(0.104, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
    helmGeo.scale(0.90, 1.02, 0.96);
    const helmMesh = new THREE.Mesh(helmGeo, mats.helm);
    helmMesh.position.set(0, 0.082, 0);
    const eyeGeo = new THREE.SphereGeometry(0.012, 8, 8);
    const eyeL = new THREE.Mesh(eyeGeo, mats.helm);
    eyeL.position.set(0.036, 0.072, 0.088);
    const eyeR = new THREE.Mesh(eyeGeo, mats.helm);
    eyeR.position.set(-0.036, 0.072, 0.088);
    rig.head.add(headMesh, helmMesh, eyeL, eyeR);

    const buildLeg = (isLeft) => {
        const sign = isLeft ? 1 : -1;
        const hip = new THREE.Group();
        hip.position.set(sign * HIP_HALF_WIDTH, -0.03, 0);
        rig.pelvis.add(hip);
        const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.105, LEG_L1, 0.11), mats.pants);
        thigh.position.y = -LEG_L1 * 0.5;
        const knee = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), mats.trim);
        knee.position.y = -LEG_L1;
        hip.add(thigh, knee);
        const shin = new THREE.Group();
        shin.position.set(0, -LEG_L1, 0);
        hip.add(shin);
        const shinMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, LEG_L2, 0.095), mats.pants);
        shinMesh.position.y = -LEG_L2 * 0.5;
        shin.add(shinMesh);
        const foot = new THREE.Group();
        foot.position.set(0, -LEG_L2, 0);
        shin.add(foot);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.065, 0.21), mats.boot);
        boot.position.set(0, -0.025, 0.045);
        foot.add(boot);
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
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.085, ARM_L1, 0.085), mats.tunic);
        upper.position.y = -ARM_L1 * 0.5;
        shoulder.add(upper);
        const elbow = new THREE.Group();
        elbow.position.set(0, -ARM_L1, 0);
        shoulder.add(elbow);
        const fore = new THREE.Mesh(new THREE.BoxGeometry(0.075, ARM_L2, 0.075), mats.tunic);
        fore.position.y = -ARM_L2 * 0.5;
        const hand = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.075, 0.068), mats.skin);
        hand.position.y = -ARM_L2 - 0.02;
        elbow.add(fore, hand);
        return { shoulder, elbow, hand };
    };

    rig.leftArm = buildArm(true);
    rig.rightArm = buildArm(false);
    if (opts.scene) opts.scene.add(rig.root);
    if (opts.withArsenal !== false) buildStudioArsenal(THREE, rig, opts.scene || rig.root);
    return rig;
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
    const spShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 1.65, 8), mats.wood);
    spShaft.rotation.x = Math.PI / 2; spShaft.position.z = 0.30;
    const spTip = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.22, 6), mats.steel);
    spTip.rotation.x = Math.PI / 2; spTip.position.z = 1.22;
    spear.add(spShaft, spTip);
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
    const s1Hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.18, 8), mats.wood);
    s1Hilt.rotation.x = Math.PI / 2;
    const s1Guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.024), mats.gold);
    s1Guard.position.z = 0.08;
    const s1Blade = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.01, 0.72), mats.steel);
    s1Blade.position.z = 0.45;
    sword1h.add(s1Hilt, s1Guard, s1Blade);
    rig.oneHandWeaponRoot.add(sword1h);
    rig.oneHandMeshes.sword_1h = sword1h;

    const axe1h = new THREE.Group();
    const a1Haft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.62, 8), mats.wood);
    a1Haft.rotation.x = Math.PI / 2; a1Haft.position.z = 0.18;
    const a1Head = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.13), mats.steel);
    a1Head.position.set(0, -0.04, 0.44);
    axe1h.add(a1Haft, a1Head);
    rig.oneHandWeaponRoot.add(axe1h);
    rig.oneHandMeshes.axe_1h = axe1h;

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
    const scCollar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.048, 0.04), mats.gold);
    scCollar.position.z = 0.02;
    const scBody = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.042, 0.78), mats.boot);
    scBody.position.z = 0.43;
    scabbard.add(scCollar, scBody);
    rig.offHandRoot.add(scabbard);
    rig.offHandMeshes.scabbard = scabbard;
    rig.scabbardMesh = scabbard;

    enableStudioShadows(rig.root);
    enableStudioShadows(rig.twoHandWeaponRoot);
    enableStudioShadows(rig.oneHandWeaponRoot);
    enableStudioShadows(rig.offHandRoot);
    return rig;
}

export function updateStudioEquipmentVisibility(rig, state) {
    if (!rig || !state) return;
    const wCfg = WEAPON_CONFIGS[state.weaponType] || WEAPON_CONFIGS.sword_2h;
    rig.twoHandWeaponRoot.visible = wCfg.isTwoHand;
    rig.oneHandWeaponRoot.visible = !wCfg.isTwoHand;
    Object.keys(rig.twoHandMeshes).forEach((k) => { rig.twoHandMeshes[k].visible = k === state.weaponType; });
    Object.keys(rig.oneHandMeshes).forEach((k) => { rig.oneHandMeshes[k].visible = k === state.weaponType; });
    const showOffHand = !wCfg.isTwoHand && state.offHandType && state.offHandType !== 'none'
        && (state.offHandType !== 'scabbard' || state.weaponType === 'sword_1h');
    rig.offHandRoot.visible = showOffHand;
    Object.keys(rig.offHandMeshes).forEach((k) => { rig.offHandMeshes[k].visible = k === state.offHandType; });
    if (rig.boltMesh) rig.boltMesh.visible = state.boltLoaded !== false;
}
