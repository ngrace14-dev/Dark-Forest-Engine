// ============================================================================
// Dark Forest Engine - Scissor RCM Shoulder Kinematics & Scapulohumeral Rhythm
// Posterior Red Bearing + 8-Link Rigid Orange Scissor + Coaxial Green Collar
// Includes A/B toggle against the colliding Blue Top-Ring Gimbal
// File: src/render_core/kinematics/shoulder_rcm.js
// ============================================================================

export const SHOULDER_EXO_CONSTANTS = Object.freeze({
    SHOULDER_HALF_W: 0.215,   // Lateral offset from chest centerline (m)
    SHOULDER_Y_LOCAL: 0.135,  // Vertical offset in rig.chest local space (matches buildArm)
    CUFF_OFFSET_DOWN: 0.105,  // Distance down humerus shaft to coaxial Green collar (m)
    R_MID: 0.120,             // Spherical RCM shell radius around glenohumeral socket (m)
    L_BAR: 0.060,             // Fixed rigid length of all 8 orange scissor links (m)
    LUG_ANG: 0.14,            // Angular lug offset on Red & Green bearing housings (rad)
    GAMMA_MIN: 0.76,          // Minimum folded scissor arc (~43.5 deg)
    GAMMA_MAX: 2.28,          // Maximum extended scissor arc (~130.6 deg)
    CRASH_THRESH_MM: 38       // Center-to-clavicle threshold where 24mm Blue ring crashes
});

export const SCISSOR_BAR_PAIRS = Object.freeze([
    [0, 1,  1], [1, 3, -1], // Cell 1 outer diamond arm (layered +Z / -Z)
    [0, 2, -1], [2, 3,  1], // Cell 1 inner diamond arm
    [3, 4,  1], [4, 6, -1], // Cell 2 outer diamond arm
    [3, 5, -1], [5, 6,  1]  // Cell 2 inner diamond arm
]);

let _shScratch = null;
function _getShScratch(THREE) {
    if (_shScratch) return _shScratch;
    _shScratch = {
        worldUp: new THREE.Vector3(0, 1, 0),
        qChest: new THREE.Quaternion(),
        qArmWorld: new THREE.Quaternion(),
        qRel: new THREE.Quaternion(),
        pinQuat: new THREE.Quaternion(),
        mat4: new THREE.Matrix4(),
        basisX: new THREE.Vector3(),
        basisY: new THREE.Vector3(),
        basisZ: new THREE.Vector3(),
        localTgt: new THREE.Vector3(),
        armDir: new THREE.Vector3(),
        eRed: new THREE.Vector3(),
        ex: new THREE.Vector3(),
        ey: new THREE.Vector3(),
        t1: new THREE.Vector3(),
        gDir: new THREE.Vector3(),
        bTop: new THREE.Vector3(),
        e1: new THREE.Vector3(),
        e2: new THREE.Vector3(),
        nPlane: new THREE.Vector3(),
        pRed: new THREE.Vector3(),
        pGreen: new THREE.Vector3(),
        pBlue: new THREE.Vector3(),
        pCuff: new THREE.Vector3(),
        pAnchor: new THREE.Vector3(),
        clavA: new THREE.Vector3(),
        clavB: new THREE.Vector3(),
        clavClosest: new THREE.Vector3(),
        segAB: new THREE.Vector3(),
        segAP: new THREE.Vector3(),
        tmpA: new THREE.Vector3(),
        tmpB: new THREE.Vector3(),
        pins: [0, 1, 2, 3, 4, 5, 6].map(() => new THREE.Vector3())
    };
    return _shScratch;
}

function _shSmoothstep01(THREE, x) {
    const c = THREE.MathUtils.clamp(x, 0, 1);
    return c * c * (3 - 2 * c);
}

function _shMakeQuatFromYZ(S, yAxis, zHint, outQuat) {
    const y = S.basisY.copy(yAxis).normalize();
    const z = S.basisZ.copy(zHint).addScaledVector(y, -zHint.dot(y));
    if (z.lengthSq() < 1e-6) {
        if (Math.abs(y.y) < 0.9) z.set(0, 1, 0);
        else z.set(0, 0, 1);
        z.addScaledVector(y, -z.dot(y));
    }
    z.normalize();
    const x = S.basisX.crossVectors(y, z).normalize();
    S.mat4.makeBasis(x, y, z);
    return outQuat.setFromRotationMatrix(S.mat4);
}

function _shPointToSegmentDist(THREE, S, p, a, b, outClosest) {
    S.segAB.subVectors(b, a);
    S.segAP.subVectors(p, a);
    const lenSq = S.segAB.lengthSq();
    const t = lenSq > 1e-8 ? THREE.MathUtils.clamp(S.segAP.dot(S.segAB) / lenSq, 0, 1) : 0;
    outClosest.copy(a).addScaledVector(S.segAB, t);
    return p.distanceTo(outClosest);
}

export function makeShoulderExoskeleton(THREE, isLeft, chestGroup, customMats = null) {
    const s = isLeft ? 1 : -1;
    const C = SHOULDER_EXO_CONSTANTS;
    const mats = customMats || {
        slate: new THREE.MeshStandardMaterial({ color: 0x2a364c, roughness: 0.55, metalness: 0.25 }),
        dark: new THREE.MeshStandardMaterial({ color: 0x161f30, roughness: 0.50, metalness: 0.35 }),
        steel: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.72 }),
        exoRed: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.30, metalness: 0.35 }),
        exoGreen: new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.30, metalness: 0.35 }),
        exoOrange: new THREE.MeshStandardMaterial({ color: 0xff6b1a, roughness: 0.32, metalness: 0.28 }),
        exoBlue: new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.28, metalness: 0.38 }),
        exoCrash: new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
        rcmOrange: new THREE.MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: 0.45 })
    };

    const exo = {};
    exo.root = new THREE.Group();
    exo.root.position.set(s * C.SHOULDER_HALF_W, C.SHOULDER_Y_LOCAL, 0);
    if (chestGroup) chestGroup.add(exo.root);

    exo.rcmGizmo = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 14), mats.rcmOrange);
    exo.rcmGizmo.visible = false;
    exo.root.add(exo.rcmGizmo);

    exo.backMount = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.0, 0.016), mats.slate);
    exo.root.add(exo.backMount);

    const makeRadialBearing = (ringMat) => {
        const grp = new THREE.Group();
        const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.020, 16), ringMat);
        const race = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.023, 12), mats.dark);
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.027, 10), mats.steel);
        outer.castShadow = true;
        grp.add(outer, race, pin);
        return { grp, outer };
    };

    exo.redBearing = makeRadialBearing(mats.exoRed).grp;
    exo.greenBearing = makeRadialBearing(mats.exoGreen).grp;
    exo.cuffBridge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 1.0, 0.013), mats.dark);
    exo.cuffBridge.castShadow = true;
    exo.root.add(exo.redBearing, exo.greenBearing, exo.cuffBridge);

    exo.scissorGroup = new THREE.Group();
    exo.root.add(exo.scissorGroup);
    exo.bars = [];
    const barGeo = new THREE.BoxGeometry(0.014, C.L_BAR + 0.012, 0.0065);
    for (let i = 0; i < 8; i++) {
        const bar = new THREE.Mesh(barGeo, mats.exoOrange);
        bar.castShadow = true;
        exo.scissorGroup.add(bar);
        exo.bars.push(bar);
    }
    exo.pins = [];
    const pinGeo = new THREE.CylinderGeometry(0.0052, 0.0052, 0.022, 10);
    for (let i = 0; i < 7; i++) {
        const p = new THREE.Mesh(pinGeo, mats.steel);
        exo.scissorGroup.add(p);
        exo.pins.push(p);
    }

    exo.topRingGroup = new THREE.Group();
    exo.topRingGroup.visible = false;
    exo.root.add(exo.topRingGroup);

    const blueB = makeRadialBearing(mats.exoBlue);
    exo.blueBearing = blueB.grp;
    exo.blueRingMesh = blueB.outer;
    exo.topRingGroup.add(exo.blueBearing);

    const arcGeo = new THREE.TorusGeometry(C.R_MID, 0.0075, 8, 18, Math.PI * 0.5);
    exo.arcRedToBlue = new THREE.Mesh(arcGeo, mats.steel);
    exo.arcBlueToGreen = new THREE.Mesh(arcGeo, mats.steel);
    exo.topRingGroup.add(exo.arcRedToBlue, exo.arcBlueToGreen);

    exo.crashMarker = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), mats.exoCrash);
    exo.crashMarker.visible = false;
    exo.topRingGroup.add(exo.crashMarker);

    exo.mats = mats;
    return exo;
}

export function updateScapulaSocket(THREE, chestGroup, sCapMesh, exo, shOffState, isLeft, handTargetWorld, rhythmScale, dt, outShoulderWorld, kmOverride = null) {
    const S = _getShScratch(THREE);
    const s = isLeft ? 1 : -1;
    const C = SHOULDER_EXO_CONSTANTS;
    const km = kmOverride || chestGroup?.userData?.kinematicsMetrics || null;
    const baseX = s * (km?.SHOULDER_HALF_WIDTH ?? C.SHOULDER_HALF_W);
    const baseY = km?.SHOULDER_Y_LOCAL ?? C.SHOULDER_Y_LOCAL;
    const baseZ = km?.SHOULDER_Z_LOCAL ?? 0;

    S.localTgt.copy(handTargetWorld);
    chestGroup.worldToLocal(S.localTgt);
    const dx = S.localTgt.x - baseX;
    const dy = S.localTgt.y - baseY;
    const dz = S.localTgt.z - baseZ;
    const dist = Math.max(1e-4, Math.hypot(dx, dy, dz));

    const alpha = Math.acos(THREE.MathUtils.clamp(-dy / dist, -1, 1));
    const elevW = _shSmoothstep01(THREE, (alpha - 0.96) / 1.55) * rhythmScale;
    const reachW = _shSmoothstep01(THREE, (alpha - 0.62) / 1.25) * rhythmScale;

    const tgtX = -s * 0.013 * elevW;
    const tgtY = 0.036 * elevW;
    const tgtZ = THREE.MathUtils.clamp(dz * 0.058, -0.016, 0.024) * reachW;

    const k = Math.min(1, (dt || 0.016) * 14);
    shOffState.x = THREE.MathUtils.lerp(shOffState.x, tgtX, k);
    shOffState.y = THREE.MathUtils.lerp(shOffState.y, tgtY, k);
    shOffState.z = THREE.MathUtils.lerp(shOffState.z, tgtZ, k);

    const curX = baseX + shOffState.x;
    const curY = baseY + shOffState.y;
    const curZ = baseZ + shOffState.z;

    if (sCapMesh) sCapMesh.position.set(curX, curY, curZ);
    if (exo && exo.root) exo.root.position.set(curX, curY, curZ);
    return chestGroup.localToWorld(outShoulderWorld.set(curX, curY, curZ));
}
export function solveShoulderScissorRCM(THREE, chestGroup, arm, isLeft) {
    const S = _getShScratch(THREE);
    const s = isLeft ? 1 : -1;
    const C = SHOULDER_EXO_CONSTANTS;

    chestGroup.getWorldQuaternion(S.qChest);
    const shNode = arm.shoulder || arm.shoulderGroup;
    if (shNode?.getWorldQuaternion) shNode.getWorldQuaternion(S.qArmWorld);
    else S.qArmWorld.copy(S.qChest);
    S.qRel.copy(S.qChest).invert().multiply(S.qArmWorld);
    const u = S.armDir.set(0, -1, 0).applyQuaternion(S.qRel).normalize();

    const eRed = S.eRed.set(-0.14 * s, -0.04, -0.989).normalize();

    S.ex.set(s, 0, 0).addScaledVector(eRed, -s * eRed.x).normalize();
    S.ey.set(0, 1, 0)
        .addScaledVector(eRed, -eRed.y)
        .addScaledVector(S.ex, -S.ex.y)
        .normalize();

    const c0x = 0.65 * s;
    const c0z = 0.76;
    if (u.y < 0.999) {
        const dotCU = u.x * c0x + u.z * c0z;
        const k = dotCU / (1 - u.y);
        S.gDir.set(c0x - k * u.x, dotCU, c0z - k * u.z);
    } else {
        S.gDir.set(0.65 * s, 0, -0.76);
    }

    if (s * S.gDir.x < 0.22) S.gDir.x = s * 0.22;
    S.gDir.addScaledVector(u, -S.gDir.dot(u));
    if (S.gDir.lengthSq() < 1e-6) S.gDir.set(s, 0, 0).addScaledVector(u, -s * u.x);
    S.gDir.normalize();

    const thetaRed = Math.atan2(S.gDir.dot(S.ey), S.gDir.dot(S.ex));
    const cosT = Math.cos(thetaRed), sinT = Math.sin(thetaRed);

    S.t1.copy(S.ex).multiplyScalar(cosT).addScaledVector(S.ey, sinT).normalize();
    S.bTop.copy(S.ex).multiplyScalar(-sinT).addScaledVector(S.ey, cosT).normalize();

    const rawGamma = Math.acos(THREE.MathUtils.clamp(eRed.dot(S.gDir), -1, 1));
    const gamma = THREE.MathUtils.clamp(rawGamma, C.GAMMA_MIN, C.GAMMA_MAX);

    S.e1.copy(eRed);
    S.e2.copy(S.gDir).addScaledVector(S.e1, -S.gDir.dot(S.e1));
    if (S.e2.lengthSq() < 1e-6) S.e2.copy(S.t1);
    S.e2.normalize();
    S.nPlane.crossVectors(S.e1, S.e2).normalize();

    const gammaEff = Math.max(0.32, gamma - 2 * C.LUG_ANG);
    const beta = gammaEff * 0.25;
    const psi0 = C.LUG_ANG;
    const halfChord = Math.min(C.L_BAR * 0.96, C.R_MID * Math.sin(beta));
    const h = Math.sqrt(Math.max(1e-6, C.L_BAR * C.L_BAR - halfChord * halfChord));
    const rMidCos = C.R_MID * Math.cos(beta);
    const rOut = rMidCos + h;
    const rIn = Math.max(0.060, rMidCos - h);

    const setPolarPoint = (radius, angle, outVec) => outVec
        .copy(S.e1).multiplyScalar(radius * Math.cos(angle))
        .addScaledVector(S.e2, radius * Math.sin(angle));

    setPolarPoint(C.R_MID, psi0, S.pins[0]);
    setPolarPoint(rOut,    psi0 + beta, S.pins[1]);
    setPolarPoint(rIn,     psi0 + beta, S.pins[2]);
    setPolarPoint(C.R_MID, psi0 + 2 * beta, S.pins[3]);
    setPolarPoint(rOut,    psi0 + 3 * beta, S.pins[4]);
    setPolarPoint(rIn,     psi0 + 3 * beta, S.pins[5]);
    setPolarPoint(C.R_MID, psi0 + 4 * beta, S.pins[6]);

    S.pRed.copy(eRed).multiplyScalar(C.R_MID);
    S.pGreen.copy(S.gDir).multiplyScalar(C.R_MID);
    S.pBlue.copy(S.bTop).multiplyScalar(C.R_MID);
    S.pCuff.copy(u).multiplyScalar(C.CUFF_OFFSET_DOWN);

    S.clavA.set(-s * 0.055, 0.035, 0.010);
    S.clavB.set(-s * 0.185, 0.028, 0.032);

    const blueDistMM = _shPointToSegmentDist(THREE, S, S.pBlue, S.clavA, S.clavB, S.clavClosest) * 1000;
    let scissorMinMM = 999;
    for (let i = 0; i < 7; i++) {
        const dMM = _shPointToSegmentDist(THREE, S, S.pins[i], S.clavA, S.clavB, S.tmpA) * 1000;
        if (dMM < scissorMinMM) scissorMinMM = dMM;
    }

    return {
        s, uArm: u, eRed, gDir: S.gDir, bTop: S.bTop, t1: S.t1, nPlane: S.nPlane,
        pRed: S.pRed, pGreen: S.pGreen, pBlue: S.pBlue, pCuff: S.pCuff,
        pins: S.pins, clavClosest: S.clavClosest,
        arcDeg: THREE.MathUtils.radToDeg(gamma),
        blueDistMM, scissorMinMM
    };
}

function _orientStrutBetween(S, mesh, pA, pB) {
    S.tmpA.subVectors(pB, pA);
    const len = Math.max(1e-4, S.tmpA.length());
    mesh.position.copy(pA).addScaledVector(S.tmpA, 0.5);
    mesh.scale.set(1, len, 1);
    S.tmpA.divideScalar(len);
    mesh.quaternion.setFromUnitVectors(S.worldUp, S.tmpA);
}

export function updateShoulderMechanism(THREE, exo, chestGroup, arm, isLeft, mode = 'scissor', gizmosOn = true) {
    if (!exo || !chestGroup || !arm) return { arcDeg: 0, clavicleMM: 99, crashed: false };
    const S = _getShScratch(THREE);
    const rcm = solveShoulderScissorRCM(THREE, chestGroup, arm, isLeft);
    const isScissor = mode !== 'topring';

    exo.rcmGizmo.visible = Boolean(gizmosOn);
    exo.scissorGroup.visible = isScissor;
    exo.topRingGroup.visible = !isScissor;

    exo.redBearing.position.copy(rcm.pRed);
    exo.redBearing.quaternion.setFromUnitVectors(S.worldUp, rcm.eRed);
    S.pAnchor.set(-rcm.s * 0.055, -0.024, -0.092);
    _orientStrutBetween(S, exo.backMount, S.pAnchor, rcm.pRed);

    exo.greenBearing.position.copy(rcm.pGreen);
    exo.greenBearing.quaternion.setFromUnitVectors(S.worldUp, rcm.gDir);
    _orientStrutBetween(S, exo.cuffBridge, rcm.pGreen, rcm.pCuff);

    if (isScissor) {
        S.pinQuat.setFromUnitVectors(S.worldUp, rcm.nPlane);
        for (let i = 0; i < 7; i++) {
            exo.pins[i].position.copy(rcm.pins[i]);
            exo.pins[i].quaternion.copy(S.pinQuat);
        }
        for (let i = 0; i < 8; i++) {
            const [idxA, idxB, layerSign] = SCISSOR_BAR_PAIRS[i];
            const pA = rcm.pins[idxA], pB = rcm.pins[idxB], bar = exo.bars[i];
            S.tmpB.subVectors(pB, pA);
            bar.position.copy(pA).addScaledVector(S.tmpB, 0.5).addScaledVector(rcm.nPlane, layerSign * 0.0038);
            _shMakeQuatFromYZ(S, S.tmpB, rcm.nPlane, bar.quaternion);
        }
    } else {
        exo.blueBearing.position.copy(rcm.pBlue);
        exo.blueBearing.quaternion.setFromUnitVectors(S.worldUp, rcm.bTop);

        S.basisZ.crossVectors(rcm.eRed, rcm.bTop).normalize();
        S.mat4.makeBasis(rcm.eRed, rcm.bTop, S.basisZ);
        exo.arcRedToBlue.quaternion.setFromRotationMatrix(S.mat4);

        S.basisZ.crossVectors(rcm.bTop, rcm.t1).normalize();
        S.mat4.makeBasis(rcm.bTop, rcm.t1, S.basisZ);
        exo.arcBlueToGreen.quaternion.setFromRotationMatrix(S.mat4);

        const crashed = rcm.blueDistMM < SHOULDER_EXO_CONSTANTS.CRASH_THRESH_MM;
        exo.blueRingMesh.material = crashed ? exo.mats.exoCrash : exo.mats.exoBlue;
        exo.crashMarker.visible = crashed;
        if (crashed) exo.crashMarker.position.copy(rcm.pBlue).lerp(rcm.clavClosest, 0.5);
    }

    const activeClavicleMM = isScissor ? rcm.scissorMinMM : rcm.blueDistMM;
    return {
        arcDeg: rcm.arcDeg,
        clavicleMM: activeClavicleMM,
        crashed: !isScissor && rcm.blueDistMM < SHOULDER_EXO_CONSTANTS.CRASH_THRESH_MM
    };
}

export const SHOULDER_TREMOR_DEFAULTS = Object.freeze({
    freqHz: 28.0,        // 24-32 Hz high-frequency micro-oscillation (Slag-Weevil Spec Chart B/E)
    ampScapula: 0.042,   // 0.02 - 0.06 rad (1.1 - 3.4 deg)
    ampClavicle: 0.025,  // 0.015 - 0.035 rad (0.9 - 2.0 deg)
    phaseLR: Math.PI     // L/R alternating phase (~180 deg)
});

export function evalShoulderTremorOffset(clockSec = 0, isLeft = true, intensity = 1.0, opts = {}) {
    const inten = Math.max(0, Math.min(2.0, Number(intensity) || 0));
    if (inten <= 1e-5) return { dx: 0, dy: 0, dz: 0, rotScapula: 0, rotClavicle: 0 };
    const freq = Number(opts.freqHz ?? SHOULDER_TREMOR_DEFAULTS.freqHz);
    const ampSc = Number(opts.ampScapula ?? SHOULDER_TREMOR_DEFAULTS.ampScapula) * inten;
    const ampCl = Number(opts.ampClavicle ?? SHOULDER_TREMOR_DEFAULTS.ampClavicle) * inten;
    const phase = isLeft ? 0 : Number(opts.phaseLR ?? SHOULDER_TREMOR_DEFAULTS.phaseLR);
    const w = 2 * Math.PI * freq * Number(clockSec || 0) + phase;
    const s1 = Math.sin(w);
    const c1 = Math.cos(w * 1.13 + phase * 0.5);
    const rotScapula = ampSc * (0.76 * s1 + 0.24 * Math.sin(w * 1.7));
    const rotClavicle = ampCl * c1;
    // Map angular scapula/clavicle tremor (rad) into local socket meters (~0.18m clavicle lever)
    return {
        dx: rotClavicle * 0.14 * (isLeft ? 1 : -1),
        dy: rotScapula * 0.20,
        dz: rotClavicle * 0.12,
        rotScapula,
        rotClavicle
    };
}

export const ShoulderRcmEngine = {
    CONSTANTS: SHOULDER_EXO_CONSTANTS,
    TREMOR_DEFAULTS: SHOULDER_TREMOR_DEFAULTS,
    BAR_PAIRS: SCISSOR_BAR_PAIRS,
    makeShoulderExoskeleton,
    updateScapulaSocket,
    solveShoulderScissorRCM,
    updateShoulderMechanism,
    evalShoulderTremorOffset
};

export default ShoulderRcmEngine;


