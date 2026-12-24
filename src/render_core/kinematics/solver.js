// ============================================================================
// Dark Forest Engine - Modular Procedural Kinematics: 2-Bone IK & Foot Solver
// File: src/render_core/kinematics/solver.js
// ============================================================================

export const LOOMIS_8_HEAD_CANON = Object.freeze({
    HEAD_UNIT: 0.225,        // 1 head (crown to chin) = 0.225m -> 8 heads = 1.800m
    TOTAL_HEIGHT: 1.800,
    MALE_SHOULDER_HEADS: 2.0,
    FEMALE_SHOULDER_HEADS: 1.625,
    HAND_FACE_RATIO: 0.78,   // ~1 face length (chin to hairline) = 0.175m
    FOOT_HEAD_RATIO: 1.0,    // ~1 full head length = 0.225m
    MARKS: Object.freeze([
        Object.freeze({ mark: 0, y: 1.800, label: '0: Crown' }),
        Object.freeze({ mark: 1, y: 1.575, label: '1: Chin' }),
        Object.freeze({ mark: 1.33, y: 1.500, label: '1⅓: Collarbones' }),
        Object.freeze({ mark: 2, y: 1.350, label: '2: Nipples / Chest' }),
        Object.freeze({ mark: 3, y: 1.125, label: '3: Navel & Elbows' }),
        Object.freeze({ mark: 4, y: 0.900, label: '4: Crotch / Pelvis (1/2)' }),
        Object.freeze({ mark: 5, y: 0.675, label: '5: Mid-Thigh & Fingertips' }),
        Object.freeze({ mark: 6, y: 0.450, label: '6: Bottom of Kneecaps' }),
        Object.freeze({ mark: 7, y: 0.225, label: '7: Mid-Shin (Calf Taper)' }),
        Object.freeze({ mark: 8, y: 0.000, label: '8: Soles of Feet' })
    ])
});

export const KINEMATICS_CONSTANTS = Object.freeze({
    HEAD_UNIT: 0.225,
    TOTAL_HEIGHT: 1.800,
    LEG_L1: 0.485,           // Femur slightly longer than lower leg (Mark 4 hip -> Mark 6 knee)
    LEG_L2: 0.445,           // Tibia/fibula (Mark 6 knee -> ankle; soft-knee lands sole flush on y=0)
    ANKLE_HEIGHT: 0.055,
    ARM_L1: 0.305,           // Shoulder (~1.448m) -> Mark 3 Navel/Elbow (~1.143m)
    ARM_L2: 0.265,           // Mark 3 Elbow -> Mark 4 Wrist (~0.878m)
    HAND_LENGTH: 0.175,      // ~1 face length -> fingertips reach Mark 5 Mid-Thigh (~0.70m)
    FOOT_LENGTH: 0.225,      // ~1 full head length
    HIP_HALF_WIDTH: 0.112,
    HIP_SOCKET_OFFSET_Y: -0.02,
    SHOULDER_HALF_WIDTH: 0.215,
    REST_HIP_HEIGHT: 0.945,
    WALK_HIP_DROP: 0.028,
    STAND_SPRINT_HIP_DROP: 0.092,
    SPRINT_HIP_DROP: 0.168,
    CROUCH_HIP_DROP: 0.28,
    CROUCH_RUN_HIP_DROP: 0.238,
    WALK_SPEED: 1.53, // 1.65 m/s on the ground with a light load (+8%)
    JOG_SPEED: 3.35, // the normal pace: 3.6 m/s with a light load
    SPRINT_SPEED: 6.15,
    CROUCH_RUN_SPEED: 4.95,
    MAX_STEP_UP: 0.34,
    MAX_STEP_DOWN: 0.38,
    CAPSULE_RADIUS: 0.22
});

export const STUDIO_SOLVER_DEFAULTS = Object.freeze({
    neckStab: 1.00,
    headYawDeg: 0,
    spineCupSway: 1.00,
    femurTwistMult: 1.00,
    forwardLeadBias: 1.00,
    kneeDriveLift: 1.00,
    figure8Amp: 1.00,
    turnBankGrip: 1.00
});

export function shortestAngleDiff(from, to) {
    let d = (to - from) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
}

export function softStopAsym(val, minLim, maxLim) {
    if (val >= 0) return maxLim <= 1e-5 ? 0 : maxLim * Math.tanh(val / maxLim);
    const negLim = Math.abs(minLim);
    return negLim <= 1e-5 ? 0 : -negLim * Math.tanh(Math.abs(val) / negLim);
}

export function sampleHermiteTrack(keys, u) {
    const n = keys.length;
    if (u <= keys[0][0]) return keys[0][1];
    if (u >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (i < n - 2 && u > keys[i + 1][0]) i++;
    const u0 = keys[i][0], v0 = keys[i][1];
    const u1 = keys[i + 1][0], v1 = keys[i + 1][1];
    const h = Math.max(1e-5, u1 - u0);
    const t = (u - u0) / h;
    const slope = (v1 - v0) / h;
    let m0 = slope;
    if (i > 0) {
        const sPrev = (v0 - keys[i - 1][1]) / Math.max(1e-5, u0 - keys[i - 1][0]);
        m0 = (sPrev * slope > 0) ? (sPrev + slope) * 0.5 : 0;
    }
    let m1 = slope;
    if (i < n - 2) {
        const sNext = (keys[i + 2][1] - v1) / Math.max(1e-5, keys[i + 2][0] - u1);
        m1 = (slope * sNext > 0) ? (slope + sNext) * 0.5 : 0;
    }
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v0
        + (t3 - 2 * t2 + t) * h * m0
        + (-2 * t3 + 3 * t2) * v1
        + (t3 - t2) * h * m1;
}

export const JUMP_TAKEOFF_TRACKS = Object.freeze({
    pelvisY: [[0.00, 0.00], [0.34, -0.22], [0.66, -0.33], [0.86, -0.15], [1.00, 0.03]],
    pelvisZ: [[0.00, 0.00], [0.34, -0.04], [0.66, -0.06], [0.86, -0.01], [1.00, 0.03]],
    torso:   [[0.00, 0.02], [0.34,  0.52], [0.66,  0.80], [0.86,  0.50], [1.00, 0.24]],
    armL:    [[0.00, 0.00], [0.34,  0.85], [0.66,  1.38], [0.86, -0.55], [1.00, -2.25]],
    armR:    [[0.00, 0.00], [0.34,  0.80], [0.66,  1.30], [0.86, -0.45], [1.00, -2.10]],
    elbowL:  [[0.00, -0.12], [0.34, -0.35], [0.66, -0.42], [0.86, -0.60], [1.00, -0.22]],
    elbowR:  [[0.00, -0.12], [0.34, -0.35], [0.66, -0.42], [0.86, -0.60], [1.00, -0.25]],
    heelPeel:[[0.00, 0.00], [0.62,  0.00], [0.82, -0.26], [1.00, -0.44]]
});

export const JUMP_AIR_TRACKS = Object.freeze({
    torso:   [[0.00,  0.22], [0.22,  0.16], [0.50,  0.34], [0.76,  0.60], [1.00,  0.76]],
    armL:    [[0.00, -2.35], [0.22, -2.12], [0.50, -1.62], [0.78, -1.18], [1.00, -0.92]],
    armR:    [[0.00, -2.05], [0.22, -1.88], [0.50, -1.48], [0.78, -1.08], [1.00, -0.84]],
    elbowL:  [[0.00, -0.20], [0.50, -0.34], [1.00, -0.28]],
    elbowR:  [[0.00, -0.28], [0.50, -0.42], [1.00, -0.32]],
    lFwd:    [[0.00,  0.24], [0.24,  0.38], [0.50,  0.42], [0.78,  0.34], [1.00,  0.22]],
    lUp:     [[0.00, -0.58], [0.24, -0.44], [0.50, -0.42], [0.78, -0.60], [1.00, -0.78]],
    lPitch:  [[0.00, -0.20], [0.50,  0.22], [0.82,  0.18], [1.00,  0.08]],
    rFwd:    [[0.00, -0.36], [0.24, -0.28], [0.50, -0.18], [0.78,  0.08], [1.00,  0.20]],
    rUp:     [[0.00, -0.80], [0.24, -0.52], [0.50, -0.44], [0.78, -0.62], [1.00, -0.78]],
    rPitch:  [[0.00, -0.42], [0.50, -0.18], [0.82,  0.06], [1.00,  0.08]]
});

export const JUMP_LAND_TRACKS = Object.freeze({
    pelvisY:   [[0.00,  0.02], [0.22, -0.30], [0.38, -0.38], [0.64, -0.14], [0.86, -0.02], [1.00,  0.00]],
    pelvisZ:   [[0.00,  0.02], [0.36, -0.05], [0.72, -0.01], [1.00,  0.00]],
    torso:     [[0.00,  0.70], [0.28,  0.96], [0.46,  0.84], [0.72,  0.28], [0.90,  0.05], [1.00,  0.00]],
    armL:      [[0.00, -0.92], [0.28, -1.58], [0.46, -1.52], [0.74, -0.52], [0.92, -0.08], [1.00,  0.00]],
    armR:      [[0.00, -0.84], [0.28, -1.52], [0.46, -1.46], [0.74, -0.46], [0.92, -0.06], [1.00,  0.00]],
    elbowL:    [[0.00, -0.28], [0.34, -0.18], [0.75, -0.22], [1.00, -0.12]],
    elbowR:    [[0.00, -0.32], [0.34, -0.18], [0.75, -0.22], [1.00, -0.12]],
    spineWave: [[0.00,  0.20], [0.34,  1.00], [0.68,  0.35], [1.00,  0.00]]
});

// Hip-relative Hermite sprint running oval:
// Glute fold (0.26) -> knee punch (0.48) -> pointed-out forward step apex (0.74) -> paw-back touchdown (1.00)
export const SPRINT_OVAL_FWD   = Object.freeze([[0.00, -0.25], [0.26, -0.18], [0.48,  0.22], [0.74,  0.64], [0.90,  0.55], [1.00, 0.48]]);
export const SPRINT_OVAL_UP    = Object.freeze([[0.00,  0.00], [0.26,  0.34], [0.50,  0.31], [0.74,  0.21], [0.90,  0.07], [1.00, 0.00]]);
// Negative pitch = toe points down/outward along the extended shin at forward apex (t=0.74)
export const SPRINT_FOOT_PITCH = Object.freeze([[0.00, -0.28], [0.30, -0.34], [0.56, -0.36], [0.74, -0.44], [0.92, -0.12], [1.00, 0.03]]);

// Standing sprint oval (taller athletic stride, figure-4 heel-to-glute recovery, forward knee drive & rear extension)
export const STAND_SPRINT_OVAL_FWD   = Object.freeze([[0.00, -0.34], [0.16, -0.44], [0.36, -0.14], [0.56, 0.34], [0.72, 0.54], [0.88, 0.45], [1.00, 0.37]]);
export const STAND_SPRINT_OVAL_UP    = Object.freeze([[0.00,  0.00], [0.18,  0.27], [0.36,  0.36], [0.56, 0.21], [0.72, 0.12], [0.88, 0.05], [1.00, 0.00]]);
export const STAND_SPRINT_FOOT_PITCH = Object.freeze([[0.00, -0.58], [0.16, -0.45], [0.40, -0.18], [0.58, -0.22], [0.72, -0.28], [0.88, -0.24], [1.00, -0.20]]);

// Low-slung bounding crouch-run oval
export const CROUCH_OVAL_FWD   = Object.freeze([[0.00, -0.34], [0.16, -0.44], [0.34, -0.14], [0.54, 0.36], [0.72, 0.72], [0.88, 0.58], [1.00, 0.48]]);
export const CROUCH_OVAL_UP    = Object.freeze([[0.00,  0.00], [0.18,  0.28], [0.36,  0.40], [0.56, 0.34], [0.72, 0.24], [0.88, 0.09], [1.00, 0.00]]);
export const CROUCH_FOOT_PITCH = Object.freeze([[0.00, -0.62], [0.18, -0.36], [0.42, -0.14], [0.60, -0.44], [0.72, -0.70], [0.88, -0.24], [1.00, -0.02]]);

// Walking swing tracks (front-loaded toe-clearance arc & heel-peel -> flat -> heel-strike pitch)
export const WALK_SWING_UP    = Object.freeze([[0.00,  0.00], [0.34,  1.00], [0.68,  0.45], [1.00, 0.00]]);
export const WALK_SWING_PITCH = Object.freeze([[0.00, -0.48], [0.18, -0.28], [0.48,  0.00], [0.82, 0.22], [1.00, 0.22]]);

export function kClamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
}

export function kSmoothstep(edge0, edge1, x) {
    const t = kClamp((x - edge0) / Math.max(edge1 - edge0, 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
}

export function kNormalizeAngle(rad) {
    let a = rad;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

export function kLerpAngle(a, b, t) {
    return a + kNormalizeAngle(b - a) * t;
}

export function aimBoneInParentSpace(THREE, parentWorldQuat, boneLocalRestAxis, desiredWorldDir) {
    const invParent = parentWorldQuat.clone().invert();
    const localTarget = desiredWorldDir.clone().applyQuaternion(invParent).normalize();
    const restDir = boneLocalRestAxis.clone().normalize();
    const q = new THREE.Quaternion();
    const dot = restDir.dot(localTarget);
    if (dot < -0.9999) {
        const ortho = Math.abs(restDir.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
        const axis = new THREE.Vector3().crossVectors(restDir, ortho).normalize();
        q.setFromAxisAngle(axis, Math.PI);
    } else {
        q.setFromUnitVectors(restDir, localTarget);
    }
    return q;
}

export function solveTwoBoneIKWorld(THREE, rootPos, targetPos, L1, L2, poleDir) {
    const toTarget = new THREE.Vector3().subVectors(targetPos, rootPos);
    const rawDist = toTarget.length();
    const eps = 1e-4;
    const d = kClamp(rawDist, Math.abs(L1 - L2) + eps, (L1 + L2) - eps);
    const u = rawDist > 1e-6 ? toTarget.clone().divideScalar(rawDist) : new THREE.Vector3(0, -1, 0);
    const cosAlpha = kClamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const alpha = Math.acos(cosAlpha);
    const sinAlpha = Math.sin(alpha);

    const polePerp = poleDir.clone().addScaledVector(u, -poleDir.dot(u));
    if (polePerp.lengthSq() < 1e-6) {
        polePerp.crossVectors(u, new THREE.Vector3(1, 0, 0));
        if (polePerp.lengthSq() < 1e-6) polePerp.crossVectors(u, new THREE.Vector3(0, 0, 1));
    }
    polePerp.normalize();

    const midPos = rootPos.clone()
        .addScaledVector(u, L1 * cosAlpha)
        .addScaledVector(polePerp, L1 * sinAlpha);
    const endPos = rootPos.clone().addScaledVector(u, d);
    return { rootPos: rootPos.clone(), midPos, endPos };
}

export function createFootState(THREE, isLeft, sampleHeightFn = () => 0, initX = 0, initZ = 0) {
    const sign = isLeft ? 1 : -1;
    const sideSign = isLeft ? -1 : 1;
    const x = initX + sign * KINEMATICS_CONSTANTS.HIP_HALF_WIDTH;
    const y = sampleHeightFn(x, initZ);
    return {
        isLeft, sign, sideSign,
        pos: new THREE.Vector3(x, y, initZ),
        worldPos: new THREE.Vector3(x, y, initZ),
        plantedPos: new THREE.Vector3(x, y, initZ),
        startPos: new THREE.Vector3(x, y, initZ),
        targetPos: new THREE.Vector3(x, y, initZ),
        yaw: 0, plantedYaw: 0, startYaw: 0, targetYaw: 0, currentYaw: 0,
        isStepping: false, isPivotLeg: false,
        settleActive: false, settleTimer: 0, startPitch: 0, footPitch: 0, lastSlipMm: 0,
        stepProgress: 0, stepDuration: 0.34, arcHeight: 0.09
    };
}

export function snapFootState(foot, x, y, z, yaw = 0) {
    foot.pos.set(x, y, z);
    if (foot.worldPos) foot.worldPos.set(x, y, z);
    foot.plantedPos.set(x, y, z);
    foot.startPos.set(x, y, z);
    foot.targetPos.set(x, y, z);
    foot.yaw = yaw;
    foot.plantedYaw = yaw;
    foot.startYaw = yaw;
    foot.targetYaw = yaw;
    foot.currentYaw = yaw;
    foot.isStepping = false;
    foot.settleActive = false;
    foot.settleTimer = 0;
    foot.footPitch = 0;
    foot.stepProgress = 0;
}

export function updateFootStep(THREE, foot, otherFoot, hipWorldPos, velXZ, charRight, bodyYaw, yawVel, dt, runBlend, crouchCurve, strideScale, sampleHeightFn, charFwd = null, curveMode = 'spline', km = KINEMATICS_CONSTANTS) {
    const speed = velXZ.length();
    const fwdDir = charFwd || new THREE.Vector3(Math.sin(bodyYaw), 0, Math.cos(bodyYaw));
    const homeOffset = charRight.clone().multiplyScalar(foot.sign * km.HIP_HALF_WIDTH);
    const maxLegReach = (km.LEG_L1 + km.LEG_L2) * (0.48 + 0.16 * runBlend - 0.10 * crouchCurve) * kClamp(strideScale, 0.75, 1.25);
    const clampedLead = kClamp(speed * (0.21 - 0.04 * crouchCurve) * strideScale, 0, maxLegReach);
    const velDir = speed > 1e-4 ? velXZ.clone().divideScalar(speed) : fwdDir;
    const idealXZ = new THREE.Vector3(hipWorldPos.x, 0, hipWorldPos.z).add(homeOffset).addScaledVector(velDir, clampedLead);

    if (!foot.isStepping) {
        foot.pos.copy(foot.plantedPos);
        foot.yaw = foot.plantedYaw;
        if (foot.isPivotLeg && speed < 0.35) {
            foot.plantedYaw = kLerpAngle(foot.plantedYaw, bodyYaw, 1 - Math.exp(-3.4 * dt));
            foot.yaw = foot.plantedYaw;
            return;
        }
        const flatFoot = new THREE.Vector3(foot.plantedPos.x, 0, foot.plantedPos.z);
        const distError = flatFoot.distanceTo(idealXZ);
        const yawError = Math.abs(kNormalizeAngle(bodyYaw - foot.plantedYaw));
        const relFromHip = new THREE.Vector3().subVectors(flatFoot, new THREE.Vector3(hipWorldPos.x, 0, hipWorldPos.z));
        const crossedCenter = (relFromHip.dot(charRight) * foot.sign) < 0.035;
        const baseThreshold = kClamp((0.17 + 0.08 * runBlend - 0.04 * crouchCurve) * strideScale, 0.12, 0.28);
        const yawThreshold = foot.isPivotLeg ? 0.85 : 0.44;
        const wantsStep = distError > baseThreshold || yawError > yawThreshold || crossedCenter;
        const emergencyStride = distError > maxLegReach * 1.15;
        const canLaunch = emergencyStride || !otherFoot.isStepping || otherFoot.stepProgress > (runBlend > 0.35 ? 0.34 : 0.50);

        if (wantsStep && canLaunch) {
            foot.isStepping = true;
            foot.stepProgress = 0;
            foot.startPos.copy(foot.plantedPos);
            foot.startYaw = foot.plantedYaw;
            const predictedYaw = kNormalizeAngle(bodyYaw + yawVel * 0.16);
            const predRight = new THREE.Vector3(Math.cos(predictedYaw), 0, -Math.sin(predictedYaw));
            const baseDur = (speed < 0.35 && Math.abs(yawVel) > 0.1)
                ? 0.24
                : kClamp((0.30 - 0.10 * runBlend) / Math.max(strideScale, 0.75), 0.13, 0.34);
            const landingLead = kClamp(speed * (baseDur * 0.56 + 0.10 * strideScale), 0, maxLegReach);
            const landingXZ = new THREE.Vector3(hipWorldPos.x, 0, hipWorldPos.z)
                .addScaledVector(predRight, foot.sign * km.HIP_HALF_WIDTH)
                .addScaledVector(velDir, landingLead);
            const latCheck = new THREE.Vector3().subVectors(landingXZ, new THREE.Vector3(hipWorldPos.x, 0, hipWorldPos.z)).dot(predRight) * foot.sign;
            if (latCheck < 0.065) landingXZ.addScaledVector(predRight, foot.sign * (0.065 - latCheck));
            const groundY = sampleHeightFn(landingXZ.x, landingXZ.z);
            foot.targetPos.set(landingXZ.x, groundY, landingXZ.z);
            foot.targetYaw = predictedYaw;
            const stepSpan = Math.hypot(landingXZ.x - foot.startPos.x, landingXZ.z - foot.startPos.z);
            // Match step duration directly to ground speed so feet plant cleanly without sliding on ice
            foot.stepDuration = speed > 0.25
                ? kClamp(stepSpan / Math.max(speed * 1.35, 1.4), 0.12, 0.34)
                : baseDur;
            const dy = Math.max(0, groundY - foot.startPos.y);
            foot.arcHeight = (0.09 + 0.11 * runBlend - 0.025 * crouchCurve) + dy * 0.65;
        }
    } else {
        if (speed > 0.2 && foot.stepProgress < 0.55) {
            const remTime = (1 - kClamp(foot.stepProgress, 0, 1)) * foot.stepDuration;
            const liveLead = kClamp(speed * (remTime * 0.56 + 0.10 * strideScale), 0, maxLegReach);
            const liveIdeal = new THREE.Vector3(hipWorldPos.x, 0, hipWorldPos.z)
                .addScaledVector(charRight, foot.sign * km.HIP_HALF_WIDTH)
                .addScaledVector(velDir, liveLead);
            const follow = 1 - Math.exp(-14.0 * dt);
            foot.targetPos.x = foot.targetPos.x + (liveIdeal.x - foot.targetPos.x) * follow;
            foot.targetPos.z = foot.targetPos.z + (liveIdeal.z - foot.targetPos.z) * follow;
            foot.targetPos.y = sampleHeightFn(foot.targetPos.x, foot.targetPos.z);
        }
        foot.stepProgress += dt / Math.max(0.08, foot.stepDuration);
        const rawT = kClamp(foot.stepProgress, 0, 1);
        const t = curveMode === 'stepped' ? Math.floor(rawT * 8) / 8 : rawT;
        const u = curveMode === 'linear' ? t : kSmoothstep(0, 1, t);
        const horiz = new THREE.Vector3().lerpVectors(foot.startPos, foot.targetPos, u);
        horiz.addScaledVector(charRight, Math.sin(Math.PI * t) * foot.sign * (speed < 0.35 ? 0.055 : 0.015));
        const baseY = foot.startPos.y + (foot.targetPos.y - foot.startPos.y) * u;
        foot.pos.set(horiz.x, baseY + 4 * foot.arcHeight * t * (1 - t), horiz.z);
        foot.yaw = kLerpAngle(foot.startYaw, foot.targetYaw, u);
        if (foot.stepProgress >= 1.0) {
            foot.isStepping = false;
            foot.plantedPos.copy(foot.targetPos);
            foot.plantedYaw = foot.targetYaw;
            foot.pos.copy(foot.plantedPos);
            foot.yaw = foot.plantedYaw;
        }
    }
}
export function solveAndApplyLeg(THREE, hipGroup, shinGroup, footGroup, footState, hipWorldPos, charFwd, charRight, pelvisQuat, smoothedSet, slerpAlpha, isLeft, sampleNormalFn, km = KINEMATICS_CONSTANTS) {
    if (!hipGroup || !shinGroup || !footGroup) {
        return { rootPos: hipWorldPos.clone(), midPos: hipWorldPos.clone(), endPos: footState.pos.clone() };
    }
    const safeSmoothed = smoothedSet || {};
    if (!safeSmoothed.thigh) safeSmoothed.thigh = new THREE.Quaternion();
    if (!safeSmoothed.shin) safeSmoothed.shin = new THREE.Quaternion();
    if (!safeSmoothed.foot) safeSmoothed.foot = new THREE.Quaternion();

    const footFwd = new THREE.Vector3(Math.sin(footState.yaw), 0, Math.cos(footState.yaw));
    const footRight = new THREE.Vector3(Math.cos(footState.yaw), 0, -Math.sin(footState.yaw));
    const kneeFwd = charFwd.clone().lerp(footFwd, 0.55).normalize();
    const poleDir = kneeFwd.clone().multiplyScalar(0.88).addScaledVector(charRight, (isLeft ? 1 : -1) * 0.22).normalize();

    const ik = solveTwoBoneIKWorld(THREE, hipWorldPos, footState.pos, km.LEG_L1, km.LEG_L2, poleDir);
    const thighDir = new THREE.Vector3().subVectors(ik.midPos, ik.rootPos).normalize();
    const shinDir = new THREE.Vector3().subVectors(ik.endPos, ik.midPos).normalize();
    const downAxis = new THREE.Vector3(0, -1, 0);

    const targetThighQuat = aimBoneInParentSpace(THREE, pelvisQuat, downAxis, thighDir);
    safeSmoothed.thigh.slerp(targetThighQuat, slerpAlpha);
    hipGroup.quaternion.copy(safeSmoothed.thigh);

    const thighWorldQuat = pelvisQuat.clone().multiply(safeSmoothed.thigh);
    const targetShinQuat = aimBoneInParentSpace(THREE, thighWorldQuat, downAxis, shinDir);
    safeSmoothed.shin.slerp(targetShinQuat, slerpAlpha);
    shinGroup.quaternion.copy(safeSmoothed.shin);

    const shinWorldQuat = thighWorldQuat.clone().multiply(safeSmoothed.shin);
    const terrainNorm = sampleNormalFn(footState.pos.x, footState.pos.z);
    const slopePitch = -Math.asin(kClamp(terrainNorm.dot(footFwd), -0.65, 0.65));
    const slopeRoll = Math.asin(kClamp(terrainNorm.dot(footRight), -0.65, 0.65));

    let gaitFootPitch = 0;
    if (footState.isStepping) {
        const t = kClamp(footState.stepProgress, 0, 1);
        if (t < 0.34) gaitFootPitch = Math.sin((t / 0.34) * Math.PI) * 0.42;
        else if (t > 0.62) gaitFootPitch = -kSmoothstep(0.62, 1.0, t) * 0.28;
    }

    const WORLD_UP = new THREE.Vector3(0, 1, 0);
    const LOCAL_RIGHT = new THREE.Vector3(1, 0, 0);
    const LOCAL_FWD = new THREE.Vector3(0, 0, 1);
    const worldFootQuat = new THREE.Quaternion()
        .setFromAxisAngle(WORLD_UP, footState.yaw)
        .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, slopePitch + gaitFootPitch))
        .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, slopeRoll));

    const targetFootQuat = shinWorldQuat.clone().invert().multiply(worldFootQuat);
    safeSmoothed.foot.slerp(targetFootQuat, slerpAlpha);
    footGroup.quaternion.copy(safeSmoothed.foot);
    return ik;
}

export function solveAndApplyArm(THREE, armGroup, shoulderWorldPos, handTargetWorld, poleDir, shoulderParentQuat, smoothedSet, slerpAlpha, km = KINEMATICS_CONSTANTS) {
    const safeSmoothed = smoothedSet || {};
    if (!safeSmoothed.upperArm) safeSmoothed.upperArm = new THREE.Quaternion();
    if (!safeSmoothed.foreArm) safeSmoothed.foreArm = new THREE.Quaternion();

    const ik = solveTwoBoneIKWorld(THREE, shoulderWorldPos, handTargetWorld, km.ARM_L1, km.ARM_L2, poleDir);
    const upperDir = new THREE.Vector3().subVectors(ik.midPos, ik.rootPos).normalize();
    const foreDir = new THREE.Vector3().subVectors(ik.endPos, ik.midPos).normalize();
    const downAxis = new THREE.Vector3(0, -1, 0);

    const targetUpperQuat = aimBoneInParentSpace(THREE, shoulderParentQuat, downAxis, upperDir);
    safeSmoothed.upperArm.slerp(targetUpperQuat, slerpAlpha);
    armGroup.shoulder.quaternion.copy(safeSmoothed.upperArm);

    const upperWorldQuat = shoulderParentQuat.clone().multiply(safeSmoothed.upperArm);
    const targetForeQuat = aimBoneInParentSpace(THREE, upperWorldQuat, downAxis, foreDir);
    safeSmoothed.foreArm.slerp(targetForeQuat, slerpAlpha);
    armGroup.elbow.quaternion.copy(safeSmoothed.foreArm);
    return ik;
}

export function resolveSafeFootTarget(THREE, hipSocketXZ, candidateXZ, rootGroundY, sampleHeightFn) {
    const maxUp = KINEMATICS_CONSTANTS.MAX_STEP_UP;
    const maxDown = KINEMATICS_CONSTANTS.MAX_STEP_DOWN;
    const isValidY = (v) => v <= rootGroundY + maxUp && v >= rootGroundY - maxDown;
    const candY = sampleHeightFn(candidateXZ.x, candidateXZ.z);
    if (isValidY(candY)) return new THREE.Vector3(candidateXZ.x, candY, candidateXZ.z);
    for (let s = 1; s <= 10; s++) {
        const frac = s / 10;
        const tx = THREE.MathUtils.lerp(candidateXZ.x, hipSocketXZ.x, frac);
        const tz = THREE.MathUtils.lerp(candidateXZ.z, hipSocketXZ.z, frac);
        const ty = sampleHeightFn(tx, tz);
        if (isValidY(ty)) return new THREE.Vector3(tx, ty, tz);
    }
    return new THREE.Vector3(hipSocketXZ.x, rootGroundY, hipSocketXZ.z);
}

export function computeIdealStudioFootTarget(THREE, hipSocketXZ, velXZ, speed, yawVel, charFwd, charRight, sideSign, stepDuration, runBlend, crouchBlend, stoppingBlend, rootGroundY, sampleHeightFn, solverParams = STUDIO_SOLVER_DEFAULTS, km = KINEMATICS_CONSTANTS) {
    const turnRateAbs = Math.abs(yawVel);
    const turnCompact = 1.0 / (1.0 + turnRateAbs * 0.24);
    const diffBias = THREE.MathUtils.clamp(sideSign * yawVel * 0.045, -0.18, 0.18);
    const strideScale = (solverParams.forwardLeadBias ?? 1.0) * (1.0 - crouchBlend * 0.22) * (1.0 - stoppingBlend * 0.65);
    const leadMult = THREE.MathUtils.lerp(0.68, 0.48, runBlend) * strideScale * turnCompact * (1 + diffBias);
    const predictTime = stepDuration * leadMult;
    const predVel = velXZ.clone();
    if (turnRateAbs > 0.05) {
        const arcAngle = THREE.MathUtils.clamp(yawVel * predictTime * 0.65, -0.85, 0.85);
        const c = Math.cos(arcAngle), s = Math.sin(arcAngle);
        predVel.set(predVel.x * c + predVel.z * s, 0, -predVel.x * s + predVel.z * c);
    }
    const ideal = hipSocketXZ.clone().addScaledVector(predVel, predictTime);
    const delta = ideal.clone().sub(hipSocketXZ);
    const maxRadius = THREE.MathUtils.lerp(0.41, 0.28, runBlend) * (1.0 - stoppingBlend * 0.45);
    if (delta.length() > maxRadius) {
        delta.setLength(maxRadius);
        ideal.copy(hipSocketXZ).add(delta);
    }
    const moveConverge = THREE.MathUtils.clamp((speed - 0.15) / 1.15, 0, 1) * (1.0 / (1.0 + turnRateAbs * 0.65)) * (1.0 - stoppingBlend * 0.75);
    const adductionFactor = THREE.MathUtils.lerp(0.48, 0.32, runBlend);
    const adductionInward = km.HIP_HALF_WIDTH * adductionFactor * moveConverge;
    const stanceExtra = Math.min(0.06, turnRateAbs * 0.015);
    ideal.addScaledVector(charRight, sideSign * (stanceExtra - adductionInward));
    const pelvisCenterX = hipSocketXZ.x - charRight.x * sideSign * km.HIP_HALF_WIDTH;
    const pelvisCenterZ = hipSocketXZ.z - charRight.z * sideSign * km.HIP_HALF_WIDTH;
    // crouched walking keeps a wide base
    ideal.addScaledVector(charRight, sideSign * 0.09 * crouchBlend * (1.0 - runBlend));
    const relSide = (ideal.x - pelvisCenterX) * charRight.x + (ideal.z - pelvisCenterZ) * charRight.z;
    const minSide = THREE.MathUtils.lerp(0.054, 0.074, runBlend) + Math.min(0.03, turnRateAbs * 0.012);
    if (relSide * sideSign < minSide) ideal.addScaledVector(charRight, (minSide - relSide * sideSign) * sideSign);
    return resolveSafeFootTarget(THREE, hipSocketXZ, ideal, rootGroundY, sampleHeightFn);
}

export function evaluateStudioFootSwingCurve(THREE, startPos, targetPos, hipWorld, charFwd, charRight, sideSign, t, runBlend, stoppingBlend, speed, solverParams = STUDIO_SOLVER_DEFAULTS, crouchRunBlend = 0, km = KINEMATICS_CONSTANTS) {
    const liftScale = solverParams.kneeDriveLift ?? 1.0;
    // smooth start and stop, finished a touch early so the foot is still at touchdown
    const walkU = Math.min(1, t / 0.96);
    const walkT = walkU * walkU * (3 - 2 * walkU);
    const walkPos = new THREE.Vector3().lerpVectors(startPos, targetPos, walkT);
    const walkSpeedNorm = THREE.MathUtils.clamp(speed / KINEMATICS_CONSTANTS.WALK_SPEED, 0, 1);
    const walkLift = sampleHermiteTrack(WALK_SWING_UP, t) * THREE.MathUtils.lerp(0.044, 0.068, walkSpeedNorm) * liftScale;
    walkPos.y = Math.max(startPos.y, targetPos.y) + walkLift;
    const walkPitch = sampleHermiteTrack(WALK_SWING_PITCH, t);
    const effRunBlend = runBlend * (1.0 - stoppingBlend * 0.75);
    if (effRunBlend < 0.02) return { pos: walkPos, pitch: walkPitch };

    // Sprint: Standing athletic oval vs. low-slung bounding crouch-run oval
    const crW = THREE.MathUtils.clamp(crouchRunBlend, 0, 1);
    const targetRelFwd = (targetPos.x - hipWorld.x) * charFwd.x + (targetPos.z - hipWorld.z) * charFwd.z;
    const fwdReachScale = THREE.MathUtils.clamp(targetRelFwd / 0.48, 0.35, 1.25);
    const standFwd = sampleHermiteTrack(STAND_SPRINT_OVAL_FWD, t);
    const crFwd = sampleHermiteTrack(CROUCH_OVAL_FWD, t);
    const ovalFwdRaw = THREE.MathUtils.lerp(standFwd, crFwd, crW);
    const ovalFwd = ovalFwdRaw > 0 ? ovalFwdRaw * fwdReachScale : ovalFwdRaw;
    const standUp = sampleHermiteTrack(STAND_SPRINT_OVAL_UP, t);
    const crUp = sampleHermiteTrack(CROUCH_OVAL_UP, t);
    const kickScale = solverParams.heelKickScale ?? 1.0;
    const kickW = Math.max(0, 1 - Math.abs(t - 0.36) * 1.4);
    const ovalUp = THREE.MathUtils.lerp(standUp, crUp, crW) * liftScale * THREE.MathUtils.lerp(1.0, kickScale, kickW);

    const hipBaseY = THREE.MathUtils.lerp(startPos.y, targetPos.y, THREE.MathUtils.smoothstep(t, 0.15, 0.85));
    const sprintOvalPos = new THREE.Vector3(hipWorld.x, hipBaseY + ovalUp, hipWorld.z)
        .addScaledVector(charFwd, ovalFwd)
        .addScaledVector(charRight, sideSign * (0.076 - km.HIP_HALF_WIDTH));

    const blendIn = THREE.MathUtils.smoothstep(t, 0.0, 0.22);
    const blendOut = THREE.MathUtils.smoothstep(t, 0.78, 1.0);
    const sprintPos = startPos.clone().lerp(sprintOvalPos, blendIn).lerp(targetPos, blendOut);
    sprintPos.y = Math.max(sprintPos.y, Math.min(startPos.y, targetPos.y));

    const sprintPitch = THREE.MathUtils.lerp(
        sampleHermiteTrack(STAND_SPRINT_FOOT_PITCH, t),
        sampleHermiteTrack(CROUCH_FOOT_PITCH, t),
        crW
    );
    return { pos: walkPos.lerp(sprintPos, effRunBlend), pitch: THREE.MathUtils.lerp(walkPitch, sprintPitch, effRunBlend) };
}

export function solveTwoBoneIKStudio(THREE, hipPos, anklePos, L1, L2, poleDir) {
    const toAnkle = new THREE.Vector3().subVectors(anklePos, hipPos);
    const rawDist = toAnkle.length();
    const maxR = L1 + L2;
    const maxReach = maxR * 0.996;
    const kneeMargin = maxR * 0.90;
    let d = Math.max(0.05, rawDist);
    if (d > kneeMargin) {
        const span = maxReach - kneeMargin;
        d = kneeMargin + span * (1 - Math.exp(-(d - kneeMargin) / Math.max(1e-4, span)));
    }
    d = Math.min(d, maxReach);
    const u = rawDist > 1e-5 ? toAnkle.divideScalar(rawDist) : new THREE.Vector3(0, -1, 0);
    const cosA = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const bend = poleDir.clone().addScaledVector(u, -poleDir.dot(u));
    if (bend.lengthSq() < 1e-6) {
        bend.set(0, 0, 1).addScaledVector(u, -u.z);
        if (bend.lengthSq() < 1e-6) bend.set(1, 0, 0);
    }
    bend.normalize();
    const kneePos = hipPos.clone().addScaledVector(u, L1 * cosA).addScaledVector(bend, L1 * sinA);
    const actualAnkle = hipPos.clone().addScaledVector(u, d);
    return { kneePos, actualAnkle, extRatio: rawDist / (L1 + L2) };
}

export function buildLimbWorldQuat(THREE, startPos, endPos, poleDir) {
    const dir = new THREE.Vector3().subVectors(endPos, startPos);
    if (dir.lengthSq() < 1e-8) return new THREE.Quaternion();
    const yAxis = dir.normalize().negate();
    const zAxis = poleDir.clone().addScaledVector(yAxis, -poleDir.dot(yAxis));
    if (zAxis.lengthSq() < 1e-6) {
        zAxis.set(0, 0, 1).addScaledVector(yAxis, -yAxis.z);
        if (zAxis.lengthSq() < 1e-6) zAxis.set(1, 0, 0);
    }
    zAxis.normalize();
    const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
}

/**
 * Procedurally inverts a 2-bone IK pole-target vector (P -> -P) across invWeight in [0, 1]
 * while adding a smooth perpendicular epsilon-offset at invWeight = 0.5 to prevent 180-deg singularity.
 */
export function invertPoleVectorSafe(THREE, poleDir, limbAxis, invWeight = 0, epsilon = 0.16) {
    const inv = kClamp(Number(invWeight) || 0, 0, 1);
    const base = poleDir.clone();
    if (base.lengthSq() < 1e-8) base.set(0, 0, 1);
    base.normalize();
    if (inv <= 1e-5) return base;
    const axis = (limbAxis && limbAxis.lengthSq() > 1e-8) ? limbAxis.clone().normalize() : new THREE.Vector3(0, -1, 0);
    let ortho = new THREE.Vector3().crossVectors(axis, base);
    if (ortho.lengthSq() < 1e-6) {
        const fallback = Math.abs(axis.x) < 0.85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
        ortho.crossVectors(axis, fallback);
    }
    ortho.normalize();
    const inverted = base.clone().negate();
    const blended = base.clone().lerp(inverted, inv);
    blended.addScaledVector(ortho, Math.sin(Math.PI * inv) * Math.max(0.05, epsilon));
    if (blended.lengthSq() < 1e-8) return inverted;
    return blended.normalize();
}
