// ============================================================================
// Dark Forest Engine - Modular Procedural Kinematics: 2-Bone IK & Foot Solver
// File: src/render_core/kinematics/solver.js
// ============================================================================

export const KINEMATICS_CONSTANTS = Object.freeze({
    LEG_L1: 0.42,
    LEG_L2: 0.42,
    ARM_L1: 0.27,
    ARM_L2: 0.27,
    HIP_HALF_WIDTH: 0.105,
    SHOULDER_HALF_WIDTH: 0.19,
    REST_HIP_HEIGHT: 0.85
});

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
    const x = initX + sign * KINEMATICS_CONSTANTS.HIP_HALF_WIDTH;
    const y = sampleHeightFn(x, initZ);
    return {
        isLeft, sign,
        pos: new THREE.Vector3(x, y, initZ),
        plantedPos: new THREE.Vector3(x, y, initZ),
        startPos: new THREE.Vector3(x, y, initZ),
        targetPos: new THREE.Vector3(x, y, initZ),
        yaw: 0, plantedYaw: 0, startYaw: 0, targetYaw: 0,
        isStepping: false, isPivotLeg: false,
        stepProgress: 0, stepDuration: 0.34, arcHeight: 0.09
    };
}

export function snapFootState(foot, x, y, z, yaw = 0) {
    foot.pos.set(x, y, z);
    foot.plantedPos.set(x, y, z);
    foot.startPos.set(x, y, z);
    foot.targetPos.set(x, y, z);
    foot.yaw = yaw;
    foot.plantedYaw = yaw;
    foot.startYaw = yaw;
    foot.targetYaw = yaw;
    foot.isStepping = false;
    foot.stepProgress = 0;
}

export function updateFootStep(THREE, foot, otherFoot, hipWorldPos, velXZ, charRight, bodyYaw, yawVel, dt, runBlend, crouchCurve, strideScale, sampleHeightFn, charFwd = null, curveMode = 'spline') {
    const speed = velXZ.length();
    const fwdDir = charFwd || new THREE.Vector3(Math.sin(bodyYaw), 0, Math.cos(bodyYaw));
    const homeOffset = charRight.clone().multiplyScalar(foot.sign * KINEMATICS_CONSTANTS.HIP_HALF_WIDTH);
    const maxLegReach = (KINEMATICS_CONSTANTS.LEG_L1 + KINEMATICS_CONSTANTS.LEG_L2) * (0.48 + 0.16 * runBlend - 0.10 * crouchCurve) * kClamp(strideScale, 0.75, 1.25);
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
                .addScaledVector(predRight, foot.sign * KINEMATICS_CONSTANTS.HIP_HALF_WIDTH)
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
                .addScaledVector(charRight, foot.sign * KINEMATICS_CONSTANTS.HIP_HALF_WIDTH)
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
export function solveAndApplyLeg(THREE, hipGroup, shinGroup, footGroup, footState, hipWorldPos, charFwd, charRight, pelvisQuat, smoothedSet, slerpAlpha, isLeft, sampleNormalFn) {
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

    const ik = solveTwoBoneIKWorld(THREE, hipWorldPos, footState.pos, KINEMATICS_CONSTANTS.LEG_L1, KINEMATICS_CONSTANTS.LEG_L2, poleDir);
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

export function solveAndApplyArm(THREE, armGroup, shoulderWorldPos, handTargetWorld, poleDir, shoulderParentQuat, smoothedSet, slerpAlpha) {
    const safeSmoothed = smoothedSet || {};
    if (!safeSmoothed.upperArm) safeSmoothed.upperArm = new THREE.Quaternion();
    if (!safeSmoothed.foreArm) safeSmoothed.foreArm = new THREE.Quaternion();

    const ik = solveTwoBoneIKWorld(THREE, shoulderWorldPos, handTargetWorld, KINEMATICS_CONSTANTS.ARM_L1, KINEMATICS_CONSTANTS.ARM_L2, poleDir);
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
