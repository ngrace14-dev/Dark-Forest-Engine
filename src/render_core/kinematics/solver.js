// ============================================================================
// Dark Forest Engine - Modular Procedural Kinematics: 2-Bone IK & Foot Solver
// File: src/render_core/kinematics/solver.js
// ============================================================================

export const KINEMATICS_CONSTANTS = Object.freeze({
    LEG_L1: 0.43,
    LEG_L2: 0.42,
    ARM_L1: 0.28,
    ARM_L2: 0.27,
    HIP_HALF_WIDTH: 0.105,
    SHOULDER_HALF_WIDTH: 0.185,
    REST_HIP_HEIGHT: 0.88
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

export function updateFootStep(THREE, foot, otherFoot, hipWorldPos, velXZ, charRight, bodyYaw, yawVel, dt, runBlend, crouchCurve, strideScale, sampleHeightFn) {
    const speed = velXZ.length();
    const homeOffset = charRight.clone().multiplyScalar(foot.sign * KINEMATICS_CONSTANTS.HIP_HALF_WIDTH);
    const leadTime = (0.19 - 0.04 * crouchCurve) * strideScale;
    const idealXZ = new THREE.Vector3(hipWorldPos.x, 0, hipWorldPos.z).add(homeOffset).addScaledVector(velXZ, leadTime);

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
        const baseThreshold = (0.23 + 0.14 * runBlend - 0.06 * crouchCurve) * strideScale;
        const yawThreshold = foot.isPivotLeg ? 0.85 : 0.44;
        const wantsStep = distError > baseThreshold || yawError > yawThreshold || crossedCenter;
        const canLaunch = !otherFoot.isStepping || (runBlend > 0.35 && otherFoot.stepProgress > 0.58);

        if (wantsStep && canLaunch) {
            foot.isStepping = true;
            foot.stepProgress = 0;
            foot.startPos.copy(foot.plantedPos);
            foot.startYaw = foot.plantedYaw;
            const dur = (speed < 0.35 && Math.abs(yawVel) > 0.1)
                ? 0.26
                : kClamp((0.36 - 0.11 * runBlend) / Math.max(strideScale, 0.75), 0.19, 0.42);
            foot.stepDuration = dur;
            const predictedYaw = kNormalizeAngle(bodyYaw + yawVel * dur * 0.65);
            const predRight = new THREE.Vector3(Math.cos(predictedYaw), 0, -Math.sin(predictedYaw));
            const landingXZ = new THREE.Vector3(hipWorldPos.x, 0, hipWorldPos.z)
                .addScaledVector(predRight, foot.sign * KINEMATICS_CONSTANTS.HIP_HALF_WIDTH)
                .addScaledVector(velXZ, dur * 0.54);
            const latCheck = new THREE.Vector3().subVectors(landingXZ, new THREE.Vector3(hipWorldPos.x, 0, hipWorldPos.z)).dot(predRight) * foot.sign;
            if (latCheck < 0.065) landingXZ.addScaledVector(predRight, foot.sign * (0.065 - latCheck));
            const groundY = sampleHeightFn(landingXZ.x, landingXZ.z);
            foot.targetPos.set(landingXZ.x, groundY, landingXZ.z);
            foot.targetYaw = predictedYaw;
            const dy = Math.max(0, groundY - foot.startPos.y);
            foot.arcHeight = (0.085 + 0.095 * runBlend - 0.025 * crouchCurve) + dy * 0.65;
        }
    } else {
        const speedBoost = speed > 0.1 ? kClamp(speed / 1.9, 0.85, 1.55) : 1.0;
        foot.stepProgress += (dt * speedBoost) / foot.stepDuration;
        const t = kClamp(foot.stepProgress, 0, 1);
        const u = kSmoothstep(0, 1, t);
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
    const kneePole = charFwd.clone().lerp(footFwd, 0.55).normalize()
        .addScaledVector(charRight, isLeft ? 0.08 : -0.08)
        .add(new THREE.Vector3(0, 0.14, 0))
        .normalize();

    const ik = solveTwoBoneIKWorld(THREE, hipWorldPos, footState.pos, KINEMATICS_CONSTANTS.LEG_L1, KINEMATICS_CONSTANTS.LEG_L2, kneePole);
    const thighDir = new THREE.Vector3().subVectors(ik.midPos, hipWorldPos).normalize();
    const shinDir = new THREE.Vector3().subVectors(ik.endPos, ik.midPos).normalize();
    const downAxis = new THREE.Vector3(0, -1, 0);

    const targetThighQuat = aimBoneInParentSpace(THREE, pelvisQuat, downAxis, thighDir);
    const hipWorldQuat = pelvisQuat.clone().multiply(targetThighQuat);
    const targetShinQuat = aimBoneInParentSpace(THREE, hipWorldQuat, downAxis, shinDir);
    const shinWorldQuat = hipWorldQuat.clone().multiply(targetShinQuat);

    const normal = sampleNormalFn(footState.pos.x, footState.pos.z);
    const landBlend = footState.isStepping ? kSmoothstep(0.65, 1.0, footState.stepProgress) : 1.0;
    const slopePitch = kClamp(Math.asin(kClamp(normal.dot(footFwd), -1, 1)) * 0.85 * landBlend, -0.45, 0.45);
    const slopeRoll = kClamp(-Math.asin(kClamp(normal.dot(footRight), -1, 1)) * 0.5 * landBlend, -0.35, 0.35);

    let gaitPitch = 0;
    if (footState.isStepping) {
        const p = footState.stepProgress;
        gaitPitch = p < 0.42 ? -0.24 * (1 - p / 0.42) : 0.25 * ((p - 0.42) / 0.58);
    } else if (footState.isPivotLeg) {
        gaitPitch = -0.06;
    }

    const WORLD_UP = new THREE.Vector3(0, 1, 0);
    const footYawQuat = new THREE.Quaternion().setFromAxisAngle(WORLD_UP, footState.yaw);
    const footPitchQuat = new THREE.Quaternion().setFromAxisAngle(footRight, slopePitch + gaitPitch);
    const footRollQuat = new THREE.Quaternion().setFromAxisAngle(footFwd, slopeRoll);
    const footWorldQuat = new THREE.Quaternion().multiplyQuaternions(
        footRollQuat,
        new THREE.Quaternion().multiplyQuaternions(footPitchQuat, footYawQuat)
    );
    const targetFootQuat = shinWorldQuat.clone().invert().multiply(footWorldQuat);

    safeSmoothed.thigh.slerp(targetThighQuat, slerpAlpha);
    safeSmoothed.shin.slerp(targetShinQuat, slerpAlpha);
    safeSmoothed.foot.slerp(targetFootQuat, slerpAlpha);

    hipGroup.quaternion.copy(safeSmoothed.thigh);
    shinGroup.quaternion.copy(safeSmoothed.shin);
    footGroup.quaternion.copy(safeSmoothed.foot);
    return ik;
}

export function solveAndApplyArm(THREE, armGroup, shoulderWorldPos, handTargetWorld, poleDir, shoulderParentQuat, smoothedSet, slerpAlpha) {
    const ik = solveTwoBoneIKWorld(THREE, shoulderWorldPos, handTargetWorld, KINEMATICS_CONSTANTS.ARM_L1, KINEMATICS_CONSTANTS.ARM_L2, poleDir);
    const upperDir = new THREE.Vector3().subVectors(ik.midPos, shoulderWorldPos).normalize();
    const foreDir = new THREE.Vector3().subVectors(ik.endPos, ik.midPos).normalize();
    const downAxis = new THREE.Vector3(0, -1, 0);

    const targetUpperQuat = aimBoneInParentSpace(THREE, shoulderParentQuat, downAxis, upperDir);
    const upperWorldQuat = shoulderParentQuat.clone().multiply(targetUpperQuat);
    const targetForeQuat = aimBoneInParentSpace(THREE, upperWorldQuat, downAxis, foreDir);

    smoothedSet.upperArm.slerp(targetUpperQuat, slerpAlpha);
    smoothedSet.foreArm.slerp(targetForeQuat, slerpAlpha);
    armGroup.shoulder.quaternion.copy(smoothedSet.upperArm);
    armGroup.elbow.quaternion.copy(smoothedSet.foreArm);
    return ik;
}
