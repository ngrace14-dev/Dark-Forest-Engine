// ============================================================================
// Dark Forest Engine - Modular Kinematics: Phased Dodge & Parkour Maneuvers
// File: src/render_core/kinematics/maneuvers.js
// ============================================================================

import { KINEMATICS_CONSTANTS, kClamp, kSmoothstep, kLerpAngle, solveAndApplyLeg, solveAndApplyArm } from './solver.js';
import { WEAPON_CONFIGS } from './presets.js';
import { computeMobilityModifiers } from './damage.js';
import { evalDodgeRollKeyframes } from './action_poses.js';

const DODGE_PACE = 1.45;
export function stepDodgeManeuver(THREE, ctrl, clampedDt, slerpAlpha) {
    const { rig, state, lFoot, rFoot } = ctrl;
    const { sampleHeight, sampleNormal, WORLD_UP, LOCAL_RIGHT, LOCAL_FWD } = ctrl._internals;
    const dg = state.dodge;
    // the side and back steps play quicker than they were written, so they answer the button
    dg.time += clampedDt * (dg.kind === 'roll' ? 1 : DODGE_PACE);
    dg.swirlAlpha = 0;
    dg.iFramesActive = false;
    dg.vulnerableRecovery = false;

    const dFwd = new THREE.Vector3(Math.sin(dg.baseYaw), 0, Math.cos(dg.baseYaw));
    const dRight = new THREE.Vector3(Math.cos(dg.baseYaw), 0, -Math.sin(dg.baseYaw));
    let dgHipDrop = 0, dgYaw = dg.baseYaw, dgTorsoPitch = 0.08, dgTorsoRoll = 0, dgTorsoTwist = 0, dgHeadLead = 0;
    let dgRollSpin = 0, dgTuckBlend = 0;
    const dgOffset = new THREE.Vector3(), lTarget = new THREE.Vector3(), rTarget = new THREE.Vector3();
    let lStep = false, rStep = false, lPitchOv = 0, rPitchOv = 0;

    if (dg.kind === 'roll') {
        const rollDist = Number(dg.rollDist ?? 3.15);
        const rollDur = Math.max(0.55, Number(dg.duration ?? 0.95));
        const rk = evalDodgeRollKeyframes(dg.time, rollDur);
        dg.phase = rk.phase;
        dg.iFramesActive = rk.iFramesActive;
        dg.vulnerableRecovery = rk.vulnerableRecovery;
        dgHipDrop = rk.hipDrop;
        dgTorsoPitch = rk.torsoPitch;
        dgRollSpin = rk.rollSpinAngle;
        dgTuckBlend = rk.tuckBlend;
        const rollHeading = dg.rollYaw !== undefined ? dg.rollYaw : dg.baseYaw;
        const rDir = new THREE.Vector3(Math.sin(rollHeading), 0, Math.cos(rollHeading));
        dgYaw = rollHeading;
        dgOffset.addScaledVector(rDir, rollDist * rk.fwdFrac);
        dg.swirlAlpha = rk.iFramesActive ? 0.65 : 0;

        const curXZ = new THREE.Vector3().addVectors(dg.startPos, dgOffset);
        const curG = sampleHeight(curXZ.x, curXZ.z);
        const tuckY = curG + Math.max(0.02, 0.36 * rk.tuckBlend);
        lTarget.copy(curXZ).addScaledVector(dRight, KINEMATICS_CONSTANTS.HIP_HALF_WIDTH).addScaledVector(rDir, rk.tuckBlend > 0.3 ? -0.14 : 0.16);
        rTarget.copy(curXZ).addScaledVector(dRight, -KINEMATICS_CONSTANTS.HIP_HALF_WIDTH).addScaledVector(rDir, rk.tuckBlend > 0.3 ? 0.12 : -0.12);
        lTarget.y = rk.tuckBlend > 0.25 ? tuckY : sampleHeight(lTarget.x, lTarget.z);
        rTarget.y = rk.tuckBlend > 0.25 ? tuckY + 0.06 : sampleHeight(rTarget.x, rTarget.z);
        lStep = rk.tuckBlend > 0.25;
        rStep = rk.tuckBlend > 0.25;

        if (dg.time >= rollDur) {
            dg.active = false; dg.phase = 'counter'; dg.counterTimer = 1.4; dg.counterBlend = 0.65; dg.readyUntil = dg.counterTimer - 1.2;
            dg.swirlAlpha = 0; dg.iFramesActive = false; dg.vulnerableRecovery = false;
            state.yaw = rollHeading;
            state.pos.set(curXZ.x, 0, curXZ.z);
            state.posY = curG;
            lFoot.isStepping = false; rFoot.isStepping = false;
            lFoot.settleActive = false; rFoot.settleActive = false;
            lFoot.settleGoalXZ = null; rFoot.settleGoalXZ = null;
            lFoot.footPitch = 0; rFoot.footPitch = 0;
            lTarget.y = sampleHeight(lTarget.x, lTarget.z);
            rTarget.y = sampleHeight(rTarget.x, rTarget.z);
            lFoot.plantedPos.copy(lTarget); rFoot.plantedPos.copy(rTarget);
            lFoot.worldPos.copy(lTarget); rFoot.worldPos.copy(rTarget);
            lFoot.pos.copy(lTarget); rFoot.pos.copy(rTarget);
            lFoot.targetPos.copy(lTarget); rFoot.targetPos.copy(rTarget);
            lFoot.plantedYaw = rollHeading; rFoot.plantedYaw = rollHeading;
            lFoot.currentYaw = rollHeading; rFoot.currentYaw = rollHeading;
            lFoot.yaw = rollHeading; rFoot.yaw = rollHeading;
            rig.pelvis.rotation.order = 'YXZ';
            if (rig.chest) rig.chest.rotation.set(0, 0, 0);
            if (rig.spine) rig.spine.rotation.set(0, 0, 0);
            return false;
        }
    } else if (dg.kind === 'back') {
        dg.iFramesActive = dg.time >= 0.12 && dg.time <= 0.26;
        const backDist = 1.68;
        if (dg.time < 0.17) {
            const u = kSmoothstep(0, 0.17, dg.time);
            dg.phase = 'coil'; dgHipDrop = -0.16 * u; dgTorsoPitch = 0.24 * u; dgOffset.addScaledVector(dFwd, -0.10 * u);
            lTarget.copy(dg.anchorFootStart); rTarget.copy(dg.leadFootStart); rPitchOv = -0.12 * u;
        } else if (dg.time < 0.35) {
            const u = kSmoothstep(0.17, 0.35, dg.time);
            dg.phase = 'launch'; dgHipDrop = THREE.MathUtils.lerp(-0.16, 0.04, u); dgTorsoPitch = THREE.MathUtils.lerp(0.24, 0.34, u);
            dgOffset.addScaledVector(dFwd, THREE.MathUtils.lerp(-0.10, -0.44, u));
            lTarget.copy(dg.anchorFootStart).addScaledVector(dFwd, -0.48 * u); lTarget.y = sampleHeight(lTarget.x, lTarget.z) + 0.14 * u; lStep = true; lPitchOv = 0.22 * u;
            rTarget.copy(dg.leadFootStart).addScaledVector(dFwd, -0.16 * u); rTarget.y = sampleHeight(rTarget.x, rTarget.z) + 0.04 * u; rPitchOv = -0.32 * u;
        } else if (dg.time < 0.68) {
            const u = kSmoothstep(0.35, 0.68, dg.time), arc = Math.sin(Math.PI * u) * 0.28;
            dg.phase = 'airborne'; dgHipDrop = 0.04 + arc; dgTorsoPitch = THREE.MathUtils.lerp(0.34, 0.20, u);
            dgOffset.addScaledVector(dFwd, THREE.MathUtils.lerp(-0.44, -1.36, u));
            const curXZ = new THREE.Vector3().addVectors(dg.startPos, dgOffset);
            const airBaseY = sampleHeight(curXZ.x, curXZ.z) + arc + 0.14;
            lTarget.copy(curXZ).addScaledVector(dRight, KINEMATICS_CONSTANTS.HIP_HALF_WIDTH).addScaledVector(dFwd, -0.22); lTarget.y = airBaseY - 0.02 + 0.08 * (1 - u);
            rTarget.copy(curXZ).addScaledVector(dRight, -KINEMATICS_CONSTANTS.HIP_HALF_WIDTH).addScaledVector(dFwd, 0.24 * (1 - u * 0.4)); rTarget.y = airBaseY + 0.14 * Math.sin(Math.PI * u);
            lStep = true; rStep = true; lPitchOv = 0.24 * (1 - u * 0.5); rPitchOv = 0.30; dg.swirlAlpha = Math.sin(Math.PI * u) * 0.45;
        } else if (dg.time < 0.94) {
            const u = kSmoothstep(0.68, 0.94, dg.time), slideEase = 1 - Math.pow(1 - u, 2.2), shock = Math.sin(Math.PI * u) * 0.11;
            dg.phase = 'brake'; dgHipDrop = -0.15 - shock; dgTorsoPitch = 0.26 + 0.08 * Math.sin(Math.PI * u);
            dgOffset.addScaledVector(dFwd, THREE.MathUtils.lerp(-1.36, -backDist, slideEase));
            const curXZ = new THREE.Vector3().addVectors(dg.startPos, dgOffset);
            lTarget.copy(curXZ).addScaledVector(dRight, KINEMATICS_CONSTANTS.HIP_HALF_WIDTH * 1.15).addScaledVector(dFwd, -0.26);
            rTarget.copy(curXZ).addScaledVector(dRight, -KINEMATICS_CONSTANTS.HIP_HALF_WIDTH * 1.15).addScaledVector(dFwd, 0.24);
            lTarget.y = sampleHeight(lTarget.x, lTarget.z);
            rTarget.y = sampleHeight(rTarget.x, rTarget.z) + (1 - kSmoothstep(0, 0.35, u)) * 0.06;
            rStep = u < 0.35;
        } else if (dg.time < dg.duration) {
            const u = kSmoothstep(0.94, dg.duration, dg.time);
            dg.phase = 'counter'; dgHipDrop = THREE.MathUtils.lerp(-0.15, -0.09, u); dgTorsoPitch = THREE.MathUtils.lerp(0.26, 0.13, u);
            dgOffset.addScaledVector(dFwd, -backDist);
            const curXZ = new THREE.Vector3().addVectors(dg.startPos, dgOffset);
            lTarget.copy(curXZ).addScaledVector(dRight, KINEMATICS_CONSTANTS.HIP_HALF_WIDTH * 1.15).addScaledVector(dFwd, -0.22);
            rTarget.copy(curXZ).addScaledVector(dRight, -KINEMATICS_CONSTANTS.HIP_HALF_WIDTH * 1.15).addScaledVector(dFwd, 0.22);
            lTarget.y = sampleHeight(lTarget.x, lTarget.z); rTarget.y = sampleHeight(rTarget.x, rTarget.z);
        } else {
            dg.active = false; dg.phase = 'counter'; dg.counterTimer = 2.6; dg.counterBlend = 1.0; dg.swirlAlpha = 0; dg.readyUntil = dg.counterTimer - 1.2;
            state.yaw = dg.baseYaw;
            state.posY = sampleHeight(state.pos.x, state.pos.z);
            lFoot.isStepping = false; rFoot.isStepping = false;
            lFoot.settleActive = false; rFoot.settleActive = false;
            lFoot.settleGoalXZ = null; rFoot.settleGoalXZ = null;
            lFoot.footPitch = 0; rFoot.footPitch = 0;
            lFoot.plantedPos.copy(lFoot.pos); rFoot.plantedPos.copy(rFoot.pos);
            lFoot.worldPos.copy(lFoot.pos); rFoot.worldPos.copy(rFoot.pos);
            lFoot.targetPos.copy(lFoot.pos); rFoot.targetPos.copy(rFoot.pos);
            lFoot.plantedYaw = dg.baseYaw; rFoot.plantedYaw = dg.baseYaw;
            lFoot.currentYaw = dg.baseYaw; rFoot.currentYaw = dg.baseYaw;
            lFoot.yaw = dg.baseYaw; rFoot.yaw = dg.baseYaw;
            rig.pelvis.rotation.order = 'YXZ';
            if (rig.chest) rig.chest.rotation.set(0, 0, 0);
            if (rig.spine) rig.spine.rotation.set(0, 0, 0);
            return false;
        }
    } else {
        dg.iFramesActive = dg.time >= 0.12 && dg.time <= 0.26;
        const slipDir = dRight.clone().multiplyScalar(dg.dir);
        if (dg.time < 0.16) {
            const u = kSmoothstep(0, 0.16, dg.time);
            dg.phase = 'drop'; dgHipDrop = -0.14 * u; dgTorsoPitch = 0.18 * u; dgTorsoRoll = 0.16 * dg.dir * u; dgHeadLead = dg.dir * 0.24 * u;
            dgOffset.addScaledVector(slipDir, 0.08 * u).addScaledVector(dFwd, -0.05 * u);
            lTarget.copy(dg.anchorFootStart); rTarget.copy(dg.leadFootStart);
        } else if (dg.time < 0.44) {
            const u = kSmoothstep(0.16, 0.44, dg.time);
            dg.phase = 'slip'; dgHipDrop = -0.18 - 0.04 * Math.sin(Math.PI * u); dgTorsoPitch = 0.24;
            dgTorsoRoll = 0.34 * dg.dir * Math.sin(Math.PI * (0.25 + 0.75 * u));
            dgYaw = dg.baseYaw + 0.28 * dg.dir * u;
            dgHeadLead = dg.dir * THREE.MathUtils.lerp(0.24, 0.68, u);
            dgOffset.addScaledVector(slipDir, THREE.MathUtils.lerp(0.08, 0.56, u)).addScaledVector(dFwd, -0.10 * u);
            if (dg.dir > 0) {
                rTarget.copy(dg.leadFootStart).addScaledVector(slipDir, 0.12 * u);
                lTarget.copy(dg.anchorFootStart).addScaledVector(slipDir, 0.62 * u);
                lTarget.y = sampleHeight(lTarget.x, lTarget.z) + Math.sin(Math.PI * u) * 0.09; lStep = true;
            } else {
                lTarget.copy(dg.anchorFootStart).addScaledVector(slipDir, 0.12 * u);
                rTarget.copy(dg.leadFootStart).addScaledVector(slipDir, 0.62 * u);
                rTarget.y = sampleHeight(rTarget.x, rTarget.z) + Math.sin(Math.PI * u) * 0.09; rStep = true;
            }
        } else if (dg.time < 0.76) {
            const u = kSmoothstep(0.44, 0.76, dg.time), spinEase = kSmoothstep(0, 1, u);
            dg.phase = 'spin'; dgHipDrop = -0.15 * (1 - 0.3 * Math.sin(Math.PI * u));
            dgYaw = dg.baseYaw + dg.dir * 0.28 * (1 - spinEase); // eyes stay on the threat: no full spin
            dgTorsoPitch = 0.14; dgTorsoRoll = 0.12 * dg.dir * (1 - u); dgTorsoTwist = 0.35 * dg.dir * Math.sin(Math.PI * u);
            dgHeadLead = dg.dir * (0.68 * (1 - u) + Math.sin(Math.PI * u) * 0.22);
            dgOffset.addScaledVector(slipDir, THREE.MathUtils.lerp(0.56, 0.86, u)).addScaledVector(dFwd, Math.sin(Math.PI * u) * 0.10);
            dg.swirlAlpha = Math.sin(Math.PI * u) * 0.75;
            if (dg.dir > 0) {
                lTarget.copy(dg.anchorFootStart).addScaledVector(slipDir, 0.68);
                rTarget.copy(dg.leadFootStart).addScaledVector(slipDir, THREE.MathUtils.lerp(0.12, 0.96, u));
                rTarget.y = sampleHeight(rTarget.x, rTarget.z) + Math.sin(Math.PI * u) * 0.11; rStep = true;
            } else {
                rTarget.copy(dg.leadFootStart).addScaledVector(slipDir, 0.68);
                lTarget.copy(dg.anchorFootStart).addScaledVector(slipDir, THREE.MathUtils.lerp(0.12, 0.96, u));
                lTarget.y = sampleHeight(lTarget.x, lTarget.z) + Math.sin(Math.PI * u) * 0.11; lStep = true;
            }
        } else if (dg.time < 0.98) {
            const u = kSmoothstep(0.76, 0.98, dg.time), bc = Math.sin(Math.PI * u);
            dg.phase = 'brake'; dgHipDrop = -0.17 - 0.08 * bc; dgYaw = dg.baseYaw - 0.14 * dg.dir * (1 - u);
            dgTorsoPitch = 0.22 + 0.08 * bc; dgTorsoRoll = -0.18 * dg.dir * bc;
            dgOffset.addScaledVector(slipDir, THREE.MathUtils.lerp(0.86, 0.94, u)).addScaledVector(dFwd, 0.08 * u);
            if (dg.dir > 0) { lTarget.copy(dg.anchorFootStart).addScaledVector(slipDir, 0.72); rTarget.copy(dg.leadFootStart).addScaledVector(slipDir, 1.04); }
            else { rTarget.copy(dg.leadFootStart).addScaledVector(slipDir, 0.72); lTarget.copy(dg.anchorFootStart).addScaledVector(slipDir, 1.04); }
        } else if (dg.time < dg.duration) {
            const u = kSmoothstep(0.98, dg.duration, dg.time);
            dg.phase = 'counter'; dgHipDrop = THREE.MathUtils.lerp(-0.17, -0.10, u); dgYaw = dg.baseYaw;
            dgTorsoPitch = THREE.MathUtils.lerp(0.22, 0.13, u); dgOffset.addScaledVector(slipDir, 0.94).addScaledVector(dFwd, 0.08);
            if (dg.dir > 0) { lTarget.copy(dg.anchorFootStart).addScaledVector(slipDir, 0.74); rTarget.copy(dg.leadFootStart).addScaledVector(slipDir, 1.04); }
            else { rTarget.copy(dg.leadFootStart).addScaledVector(slipDir, 0.74); lTarget.copy(dg.anchorFootStart).addScaledVector(slipDir, 1.04); }
        } else {
            dg.active = false; dg.phase = 'counter'; dg.counterTimer = 2.6; dg.counterBlend = 1.0; dg.swirlAlpha = 0; dg.readyUntil = dg.counterTimer - 1.2;
            state.yaw = dg.baseYaw;
            state.posY = sampleHeight(state.pos.x, state.pos.z);
            lFoot.isStepping = false; rFoot.isStepping = false;
            lFoot.settleActive = false; rFoot.settleActive = false;
            lFoot.settleGoalXZ = null; rFoot.settleGoalXZ = null;
            lFoot.footPitch = 0; rFoot.footPitch = 0;
            lFoot.plantedPos.copy(lFoot.pos); rFoot.plantedPos.copy(rFoot.pos);
            lFoot.worldPos.copy(lFoot.pos); rFoot.worldPos.copy(rFoot.pos);
            lFoot.targetPos.copy(lFoot.pos); rFoot.targetPos.copy(rFoot.pos);
            lFoot.plantedYaw = dg.baseYaw; rFoot.plantedYaw = dg.baseYaw;
            lFoot.currentYaw = dg.baseYaw; rFoot.currentYaw = dg.baseYaw;
            lFoot.yaw = dg.baseYaw; rFoot.yaw = dg.baseYaw;
            rig.pelvis.rotation.order = 'YXZ';
            if (rig.chest) rig.chest.rotation.set(0, 0, 0);
            if (rig.spine) rig.spine.rotation.set(0, 0, 0);
            return false;
        }
    }
    if (!lStep) lTarget.y = sampleHeight(lTarget.x, lTarget.z);
    if (!rStep) rTarget.y = sampleHeight(rTarget.x, rTarget.z);
    const curXZ = new THREE.Vector3().addVectors(dg.startPos, dgOffset);
    const groundY = (dg.kind === 'back' && dg.phase === 'airborne') ? sampleHeight(curXZ.x, curXZ.z) : Math.min(lTarget.y, rTarget.y);
    const pelvisWorldPos = new THREE.Vector3(curXZ.x, groundY + KINEMATICS_CONSTANTS.REST_HIP_HEIGHT + dgHipDrop, curXZ.z);
    state.pelvisWorldPos.copy(pelvisWorldPos);
    state.pos.set(curXZ.x, 0, curXZ.z); state.posY = sampleHeight(curXZ.x, curXZ.z); state.yaw = dgYaw; state.vel.set(0, 0, 0);
    state.currentTorsoPitch = dgTorsoPitch; state.currentTorsoRoll = dgTorsoRoll;
    state.effectiveHipRest = KINEMATICS_CONSTANTS.REST_HIP_HEIGHT + dgHipDrop;

    const curFwd = new THREE.Vector3(Math.sin(dgYaw), 0, Math.cos(dgYaw)), curRight = new THREE.Vector3(Math.cos(dgYaw), 0, -Math.sin(dgYaw));
    const studioRight = new THREE.Vector3(-Math.cos(dgYaw), 0, Math.sin(dgYaw));
    const pelvisQuat = new THREE.Quaternion().setFromAxisAngle(WORLD_UP, dgYaw).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, dgTorsoPitch * 0.35 + dgRollSpin));
    state.smoothedQuats.pelvis.slerp(pelvisQuat, dgRollSpin !== 0 ? 1.0 : slerpAlpha);
    rig.pelvis.position.copy(pelvisWorldPos); rig.pelvis.quaternion.copy(state.smoothedQuats.pelvis);

    lFoot.pos.copy(lTarget); rFoot.pos.copy(rTarget);
    lFoot.plantedPos.copy(lTarget); rFoot.plantedPos.copy(rTarget);
    lFoot.worldPos.copy(lTarget); rFoot.worldPos.copy(rTarget);
    lFoot.targetPos.copy(lTarget); rFoot.targetPos.copy(rTarget);
    lFoot.settleActive = false; rFoot.settleActive = false;
    lFoot.yaw = dg.phase === 'spin' ? kLerpAngle(dg.baseYaw, dgYaw, 0.5) : dg.baseYaw;
    rFoot.yaw = dg.phase === 'spin' ? kLerpAngle(dg.baseYaw, dgYaw, 0.5) : dg.baseYaw;
    lFoot.currentYaw = lFoot.yaw; rFoot.currentYaw = rFoot.yaw;
    lFoot.plantedYaw = lFoot.yaw; rFoot.plantedYaw = rFoot.yaw;
    lFoot.footPitch = -lPitchOv; rFoot.footPitch = -rPitchOv;
    lFoot.isStepping = lStep; rFoot.isStepping = rStep;

    if (rig.tailbone) rig.tailbone.rotation.set(0, 0, 0);
    if (Array.isArray(rig.spineSegs)) {
        for (let k = 0; k < rig.spineSegs.length; k++) rig.spineSegs[k].rotation.set(0, 0, 0);
    }
    if (rig.neckPitchGroup) rig.neckPitchGroup.rotation.set(0, 0, 0);
    if (rig.neckRollGroup) rig.neckRollGroup.rotation.set(0, 0, 0);
    rig.root.updateMatrixWorld(true);

    const lHipW = new THREE.Vector3(KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, KINEMATICS_CONSTANTS.HIP_SOCKET_OFFSET_Y, 0);
    const rHipW = new THREE.Vector3(-KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, KINEMATICS_CONSTANTS.HIP_SOCKET_OFFSET_Y, 0);
    rig.pelvis.localToWorld(lHipW);
    rig.pelvis.localToWorld(rHipW);
    const pelvisPosXZ = new THREE.Vector3(pelvisWorldPos.x, state.posY, pelvisWorldPos.z);
    const solveStudioLeg = ctrl._internals?.solveAndApplyStudioLeg;
    const dmgL = state.damage?.limbs;
    if (solveStudioLeg && rig.leftLeg && rig.rightLeg) {
        if (!dmgL?.L_LEG?.severed) solveStudioLeg(rig.leftLeg, lFoot, lHipW, curFwd, studioRight, pelvisPosXZ, 0, 0, clampedDt);
        if (!dmgL?.R_LEG?.severed) solveStudioLeg(rig.rightLeg, rFoot, rHipW, curFwd, studioRight, pelvisPosXZ, 0, 0, clampedDt);
    } else {
        solveAndApplyLeg(THREE, rig.lHip, rig.lShin, rig.lFoot, lFoot, lHipW, curFwd, curRight, rig.pelvis.quaternion, state.smoothedQuats.lLeg, slerpAlpha, true, sampleNormal);
        solveAndApplyLeg(THREE, rig.rHip, rig.rShin, rig.rFoot, rFoot, rHipW, curFwd, curRight, rig.pelvis.quaternion, state.smoothedQuats.rLeg, slerpAlpha, false, sampleNormal);
        if (Math.abs(lPitchOv) > 0.01) rig.lFoot.rotateX(lPitchOv);
        if (Math.abs(rPitchOv) > 0.01) rig.rFoot.rotateX(rPitchOv);
    }

    state.smoothedQuats.spine.slerp(new THREE.Quaternion().multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, dgTorsoPitch * 0.45)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, dgTorsoRoll * 0.5)).multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, dgTorsoTwist * 0.5)), slerpAlpha);
    state.smoothedQuats.chest.slerp(new THREE.Quaternion().multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, dgTorsoPitch * 0.55)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, dgTorsoRoll * 0.5)).multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, dgTorsoTwist * 0.5)), slerpAlpha);
    state.smoothedQuats.head.slerp(new THREE.Quaternion().multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, dgHeadLead)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, -dgTorsoPitch * 0.75)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, -dgTorsoRoll * 0.65)), slerpAlpha);
    rig.spine.quaternion.copy(state.smoothedQuats.spine); rig.chest.quaternion.copy(state.smoothedQuats.chest); rig.head.quaternion.copy(state.smoothedQuats.head);
    rig.root.updateMatrixWorld(true);

    const chestWPos = new THREE.Vector3(), chestWQuat = new THREE.Quaternion();
    rig.chest.getWorldPosition(chestWPos); rig.chest.getWorldQuaternion(chestWQuat);
    const lShW = new THREE.Vector3(KINEMATICS_CONSTANTS.SHOULDER_HALF_WIDTH, 0.135, 0).applyQuaternion(chestWQuat).add(chestWPos);
    const rShW = new THREE.Vector3(-KINEMATICS_CONSTANTS.SHOULDER_HALF_WIDTH, 0.135, 0).applyQuaternion(chestWQuat).add(chestWPos);
    const wCfg = WEAPON_CONFIGS[state.weaponType] || WEAPON_CONFIGS.sword_2h;
    const lPole = curFwd.clone().multiplyScalar(0.35).addScaledVector(curRight, 0.55).add(new THREE.Vector3(0, -0.75, 0)).normalize();
    const rPole = curFwd.clone().multiplyScalar(0.35).addScaledVector(curRight, -0.55).add(new THREE.Vector3(0, -0.75, 0)).normalize();
    let lHandTarget = new THREE.Vector3(), rHandTarget = new THREE.Vector3();

    if (wCfg.isTwoHand && dgTuckBlend < 0.25) {
        const gPos = new THREE.Vector3(-0.08, 0.06, 0.28).applyQuaternion(chestWQuat).add(chestWPos);
        const gQuat = chestWQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, 0.22)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, dg.phase === 'spin' ? -0.95 : -0.62));
        rig.twoHandWeaponRoot.position.copy(gPos); rig.twoHandWeaponRoot.quaternion.copy(gQuat);
        rHandTarget.set(...wCfg.rGrip).applyQuaternion(gQuat).add(gPos); lHandTarget.set(...wCfg.lGrip).applyQuaternion(gQuat).add(gPos);
    } else if (dgTuckBlend >= 0.25) {
        // Tuck arms tight across chest/shins during Souls dodge roll somersault
        rHandTarget = new THREE.Vector3(-0.14, -0.06, 0.22).applyQuaternion(chestWQuat).add(chestWPos);
        lHandTarget = new THREE.Vector3(0.14, -0.06, 0.22).applyQuaternion(chestWQuat).add(chestWPos);
        if (rig.twoHandWeaponRoot.visible) {
            rig.twoHandWeaponRoot.position.copy(rHandTarget);
            rig.twoHandWeaponRoot.quaternion.copy(chestWQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, -1.2)));
        } else if (rig.oneHandWeaponRoot.visible) {
            rig.oneHandWeaponRoot.position.copy(rHandTarget);
            rig.oneHandWeaponRoot.quaternion.copy(chestWQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, -1.2)));
        }
    } else {
        rHandTarget = new THREE.Vector3(-0.19, 0.02, 0.26).applyQuaternion(chestWQuat).add(chestWPos);
        lHandTarget = (dg.phase === 'brake' ? new THREE.Vector3(0.24, -0.14, 0.22) : new THREE.Vector3(0.18, 0.14, 0.28)).applyQuaternion(chestWQuat).add(chestWPos);
        rig.oneHandWeaponRoot.position.copy(rHandTarget);
        rig.oneHandWeaponRoot.quaternion.copy(chestWQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, 0.16)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, -0.68)));
        if (rig.offHandRoot.visible) { rig.offHandRoot.position.copy(lHandTarget); rig.offHandRoot.quaternion.copy(chestWQuat); }
    }
    solveAndApplyArm(THREE, rig.leftArm, lShW, lHandTarget, lPole, chestWQuat, state.smoothedQuats.lArm, slerpAlpha);
    solveAndApplyArm(THREE, rig.rightArm, rShW, rHandTarget, rPole, chestWQuat, state.smoothedQuats.rArm, slerpAlpha);
    return true;
}
export function stepParkourManeuver(THREE, ctrl, clampedDt, slerpAlpha) {
    const { rig, state, lFoot, rFoot } = ctrl;
    const { sampleHeight, sampleNormal, WORLD_UP, LOCAL_RIGHT, LOCAL_FWD } = ctrl._internals;
    const pk = state.parkour;
    const G = pk.startPos.y, face = pk.face;
    // everything below is worked out facing +Z with the wall at z = 0, then turned to face the real wall
    const toWorld = (v) => { const c = Math.cos(face.yaw), n = Math.sin(face.yaw), x = v.x, z = v.z; return v.set(face.x + x * c + z * n, v.y, face.z - x * n + z * c); };
    pk.time += clampedDt * (pk.time < pk.approachDur ? 1 : 1.6); // over the top in about 1.15 s
    const tApp = pk.approachDur, tTake = tApp + 0.34, tCont = tTake + 0.24, tRun = tCont + 0.58, tClimb = tRun + 0.68;

    const pkPelvisPos = new THREE.Vector3(), lFootW = new THREE.Vector3(), rFootW = new THREE.Vector3();
    let pkYaw = 0, pkTorsoPitch = 0.14, pkTorsoRoll = 0, lFootPitch = 0, rFootPitch = 0;
    let lHandTarget = new THREE.Vector3(), rHandTarget = new THREE.Vector3(), customArms = false;

    if (pk.time < tApp) {
        const u = kSmoothstep(0, tApp, pk.time), stepWave = Math.sin(u * Math.PI * 3.0);
        pk.phase = 'approach'; pkYaw = kLerpAngle(pk.startYaw - face.yaw, 0, kSmoothstep(0, tApp * 0.7, pk.time));
        const cx = THREE.MathUtils.lerp(pk.localStart.x, 0, u), cz = THREE.MathUtils.lerp(pk.localStart.z, pk.takeoffPos.z, u);
        const gY = G;
        pkPelvisPos.set(cx, gY + KINEMATICS_CONSTANTS.REST_HIP_HEIGHT - 0.10 * kSmoothstep(0.65, 1.0, u) + Math.abs(stepWave) * 0.025, cz);
        pkTorsoPitch = 0.16 + 0.12 * u;
        lFootW.set(cx + KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, gY + Math.max(0, stepWave) * 0.12, cz + stepWave * 0.34);
        rFootW.set(cx - KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, gY + Math.max(0, -stepWave) * 0.12, cz - stepWave * 0.34);
    } else if (pk.time < tTake) {
        const u = kSmoothstep(tApp, tTake, pk.time), cx = 0;
        const cz = THREE.MathUtils.lerp(pk.takeoffPos.z, pk.contactPos.z, u);
        const cy = THREE.MathUtils.lerp(pk.takeoffPos.y, pk.contactPos.y, u) + Math.sin(Math.PI * u) * 0.24;
        pk.phase = 'takeoff'; pkPelvisPos.set(cx, cy, cz); pkTorsoPitch = THREE.MathUtils.lerp(0.28, -0.18, u);
        rFootW.set(cx - KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, cy - 0.36 + u * 0.28, Math.min(0 - 0.08, cz + 0.22 + u * 0.26));
        lFootW.set(cx + KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, THREE.MathUtils.lerp(pk.takeoffPos.y - KINEMATICS_CONSTANTS.REST_HIP_HEIGHT, cy - 0.62, u), cz - 0.26 * (1 - u * 0.5));
        rFootPitch = -0.65 * u; lFootPitch = -0.35;
        customArms = true; rHandTarget.set(cx - 0.18, cy + 0.56, cz + 0.34); lHandTarget.set(cx + 0.20, cy + 0.32, cz + 0.18);
    } else if (pk.time < tCont) {
        const u = kSmoothstep(tTake, tCont, pk.time), cx = 0;
        const cz = pk.contactPos.z - 0.03 * Math.sin(Math.PI * u), cy = pk.contactPos.y + u * 0.16;
        pk.phase = 'wall_contact'; pkPelvisPos.set(cx, cy, cz); pkTorsoPitch = -0.22;
        rFootW.set(cx - KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, cy - 0.06, 0 - 0.06);
        lFootW.set(cx + KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, cy - 0.56 + u * 0.22, cz + 0.18);
        rFootPitch = -1.28; lFootPitch = -0.55;
        customArms = true; rHandTarget.set(cx - 0.18, cy + 0.44, 0 - 0.10); lHandTarget.set(cx + 0.20, cy + 0.54, 0 - 0.10);
    } else if (pk.time < tRun) {
        const u = kSmoothstep(tCont, tRun, pk.time), cx = 0, stepA = Math.sin(u * Math.PI * 2.0);
        const cy = THREE.MathUtils.lerp(pk.contactPos.y + 0.16, pk.top - 0.34, u), cz = 0 - 0.46;
        pk.phase = 'wall_run'; pkPelvisPos.set(cx, cy, cz); pkTorsoPitch = -0.26; pkTorsoRoll = stepA * 0.09;
        lFootW.set(cx + KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, cy - 0.18 + stepA * 0.30, 0 - 0.06 - Math.max(0, stepA) * 0.10);
        rFootW.set(cx - KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, cy - 0.18 - stepA * 0.30, 0 - 0.06 - Math.max(0, -stepA) * 0.10);
        lFootPitch = -1.32; rFootPitch = -1.32;
        customArms = true; lHandTarget.set(cx + 0.20, cy + 0.42 - stepA * 0.16, 0 - 0.12); rHandTarget.set(cx - 0.20, cy + 0.42 + stepA * 0.16, 0 - 0.12);
    } else if (pk.time < tClimb) {
        const u = kSmoothstep(tRun, tClimb, pk.time), pullUp = kSmoothstep(0, 0.62, u), stepDeck = kSmoothstep(0.55, 1, u), cx = 0;
        const cy = THREE.MathUtils.lerp(pk.top - 0.34, pk.top + KINEMATICS_CONSTANTS.REST_HIP_HEIGHT - 0.06, pullUp) + stepDeck * 0.06;
        const cz = THREE.MathUtils.lerp(0 - 0.46, 0 + 0.48, stepDeck);
        pk.phase = 'ledge_climb'; pkPelvisPos.set(cx, cy, cz); pkTorsoPitch = THREE.MathUtils.lerp(0.32, 0.10, stepDeck);
        customArms = true;
        if (u < 0.72) { lHandTarget.set(cx + 0.21, pk.top + 0.03, 0 + 0.08); rHandTarget.set(cx - 0.21, pk.top + 0.03, 0 + 0.08); }
        else {
            const rel = (u - 0.72) / 0.28;
            lHandTarget.set(cx + 0.22, THREE.MathUtils.lerp(pk.top + 0.03, cy + 0.08, rel), THREE.MathUtils.lerp(0 + 0.08, cz + 0.10, rel));
            rHandTarget.set(cx - 0.22, THREE.MathUtils.lerp(pk.top + 0.03, cy + 0.08, rel), THREE.MathUtils.lerp(0 + 0.08, cz + 0.10, rel));
        }
        lFootW.set(cx + KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, THREE.MathUtils.lerp(pk.top - 0.68, pk.top, kSmoothstep(0.35, 0.85, u)), THREE.MathUtils.lerp(0 - 0.06, 0 + 0.42, kSmoothstep(0.35, 0.85, u)));
        rFootW.set(cx - KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, THREE.MathUtils.lerp(pk.top - 0.86, pk.top, kSmoothstep(0.55, 1.0, u)), THREE.MathUtils.lerp(0 - 0.06, 0 + 0.54, kSmoothstep(0.55, 1.0, u)));
        lFootPitch = THREE.MathUtils.lerp(-1.1, 0, kSmoothstep(0.35, 0.85, u)); rFootPitch = THREE.MathUtils.lerp(-1.1, 0, kSmoothstep(0.55, 1.0, u));
    } else {
        pk.active = false;
        const end = toWorld(new THREE.Vector3(0, pk.top, 0.52)), yaw = face.yaw;
        const run = Math.max(0.45, Math.min(4.6, (pk.entrySpeed || 0) * 0.75));
        state.pos.set(end.x, 0, end.z); state.posY = pk.top; state.yaw = yaw; state.vel.set(Math.sin(yaw) * run, 0, Math.cos(yaw) * run); // run on, off the top
        [[lFoot, 1, 0.46], [rFoot, -1, 0.56]].forEach(([foot, side, ahead]) => {
            foot.isStepping = false; foot.settleActive = false; foot.settleGoalXZ = null; foot.footPitch = 0;
            foot.plantedPos.copy(toWorld(new THREE.Vector3(side * KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, pk.top, ahead)));
            foot.pos.copy(foot.plantedPos); foot.worldPos.copy(foot.plantedPos); foot.targetPos.copy(foot.plantedPos);
            foot.plantedYaw = yaw; foot.currentYaw = yaw; foot.yaw = yaw;
        });
        rig.pelvis.rotation.order = 'YXZ';
        if (rig.chest) rig.chest.rotation.set(0, 0, 0);
        if (rig.spine) rig.spine.rotation.set(0, 0, 0);
        return false;
    }
    toWorld(pkPelvisPos); toWorld(lFootW); toWorld(rFootW);
    if (customArms) { toWorld(lHandTarget); toWorld(rHandTarget); }
    pkYaw += face.yaw;
    state.pelvisWorldPos.copy(pkPelvisPos);
    state.pos.set(pkPelvisPos.x, 0, pkPelvisPos.z); state.posY = G; state.yaw = pkYaw;
    state.currentTorsoPitch = pkTorsoPitch; state.currentTorsoRoll = pkTorsoRoll;
    state.effectiveHipRest = KINEMATICS_CONSTANTS.REST_HIP_HEIGHT;
    const pkFwd = new THREE.Vector3(Math.sin(pkYaw), 0, Math.cos(pkYaw)), pkRight = new THREE.Vector3(Math.cos(pkYaw), 0, -Math.sin(pkYaw));
    const studioRight = new THREE.Vector3(-Math.cos(pkYaw), 0, Math.sin(pkYaw));
    const pelvisQuat = new THREE.Quaternion().setFromAxisAngle(WORLD_UP, pkYaw).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, pkTorsoPitch * 0.35));
    state.smoothedQuats.pelvis.slerp(pelvisQuat, slerpAlpha);
    rig.pelvis.position.copy(pkPelvisPos); rig.pelvis.quaternion.copy(state.smoothedQuats.pelvis);

    lFoot.pos.copy(lFootW); rFoot.pos.copy(rFootW);
    lFoot.plantedPos.copy(lFootW); rFoot.plantedPos.copy(rFootW);
    lFoot.worldPos.copy(lFootW); rFoot.worldPos.copy(rFootW);
    lFoot.targetPos.copy(lFootW); rFoot.targetPos.copy(rFootW);
    lFoot.settleActive = false; rFoot.settleActive = false;
    lFoot.yaw = pkYaw; rFoot.yaw = pkYaw; lFoot.currentYaw = pkYaw; rFoot.currentYaw = pkYaw; lFoot.plantedYaw = pkYaw; rFoot.plantedYaw = pkYaw;
    lFoot.footPitch = -lFootPitch * 0.65; rFoot.footPitch = -rFootPitch * 0.65;
    lFoot.isStepping = pk.phase !== 'approach'; rFoot.isStepping = pk.phase !== 'approach';

    if (rig.tailbone) rig.tailbone.rotation.set(0, 0, 0);
    if (Array.isArray(rig.spineSegs)) {
        for (let k = 0; k < rig.spineSegs.length; k++) rig.spineSegs[k].rotation.set(0, 0, 0);
    }
    if (rig.neckPitchGroup) rig.neckPitchGroup.rotation.set(0, 0, 0);
    if (rig.neckRollGroup) rig.neckRollGroup.rotation.set(0, 0, 0);
    rig.root.updateMatrixWorld(true);

    const lHipW = new THREE.Vector3(KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, KINEMATICS_CONSTANTS.HIP_SOCKET_OFFSET_Y, 0);
    const rHipW = new THREE.Vector3(-KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, KINEMATICS_CONSTANTS.HIP_SOCKET_OFFSET_Y, 0);
    rig.pelvis.localToWorld(lHipW);
    rig.pelvis.localToWorld(rHipW);
    const pelvisPosXZ = new THREE.Vector3(pkPelvisPos.x, state.posY, pkPelvisPos.z);
    const solveStudioLeg = ctrl._internals?.solveAndApplyStudioLeg;
    const dmgL = state.damage?.limbs;
    if (solveStudioLeg && rig.leftLeg && rig.rightLeg) {
        if (!dmgL?.L_LEG?.severed) solveStudioLeg(rig.leftLeg, lFoot, lHipW, pkFwd, studioRight, pelvisPosXZ, 0, 0, clampedDt);
        if (!dmgL?.R_LEG?.severed) solveStudioLeg(rig.rightLeg, rFoot, rHipW, pkFwd, studioRight, pelvisPosXZ, 0, 0, clampedDt);
    } else {
        solveAndApplyLeg(THREE, rig.lHip, rig.lShin, rig.lFoot, lFoot, lHipW, pkFwd, pkRight, rig.pelvis.quaternion, state.smoothedQuats.lLeg, slerpAlpha, true, sampleNormal);
        solveAndApplyLeg(THREE, rig.rHip, rig.rShin, rig.rFoot, rFoot, rHipW, pkFwd, pkRight, rig.pelvis.quaternion, state.smoothedQuats.rLeg, slerpAlpha, false, sampleNormal);
        if (Math.abs(lFootPitch) > 0.01) rig.lFoot.rotateX(lFootPitch * 0.65);
        if (Math.abs(rFootPitch) > 0.01) rig.rFoot.rotateX(rFootPitch * 0.65);
    }

    state.smoothedQuats.spine.slerp(new THREE.Quaternion().multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, pkTorsoPitch * 0.45)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, pkTorsoRoll * 0.5)), slerpAlpha);
    state.smoothedQuats.chest.slerp(new THREE.Quaternion().multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, pkTorsoPitch * 0.55)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, pkTorsoRoll * 0.5)), slerpAlpha);
    state.smoothedQuats.head.slerp(new THREE.Quaternion().multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, -pkTorsoPitch * 0.75)), slerpAlpha);
    rig.spine.quaternion.copy(state.smoothedQuats.spine); rig.chest.quaternion.copy(state.smoothedQuats.chest); rig.head.quaternion.copy(state.smoothedQuats.head);
    rig.root.updateMatrixWorld(true);

    const chestWPos = new THREE.Vector3(), chestWQuat = new THREE.Quaternion();
    rig.chest.getWorldPosition(chestWPos); rig.chest.getWorldQuaternion(chestWQuat);
    const lShW = new THREE.Vector3(KINEMATICS_CONSTANTS.SHOULDER_HALF_WIDTH, 0.135, 0).applyQuaternion(chestWQuat).add(chestWPos);
    const rShW = new THREE.Vector3(-KINEMATICS_CONSTANTS.SHOULDER_HALF_WIDTH, 0.135, 0).applyQuaternion(chestWQuat).add(chestWPos);
    const lPole = pkFwd.clone().multiplyScalar(-0.3).addScaledVector(pkRight, 0.5).add(new THREE.Vector3(0, -0.75, 0)).normalize();
    const rPole = pkFwd.clone().multiplyScalar(-0.3).addScaledVector(pkRight, -0.5).add(new THREE.Vector3(0, -0.75, 0)).normalize();
    if (!customArms) {
        const sw = Math.sin(pk.time * 11.0) * 0.24;
        lHandTarget = new THREE.Vector3(0.22, -0.26 + Math.abs(sw) * 0.2, sw).applyQuaternion(chestWQuat).add(chestWPos);
        rHandTarget = new THREE.Vector3(-0.22, -0.26 + Math.abs(sw) * 0.2, -sw).applyQuaternion(chestWQuat).add(chestWPos);
    }
    solveAndApplyArm(THREE, rig.leftArm, lShW, lHandTarget, lPole, chestWQuat, state.smoothedQuats.lArm, slerpAlpha);
    solveAndApplyArm(THREE, rig.rightArm, rShW, rHandTarget, rPole, chestWQuat, state.smoothedQuats.rArm, slerpAlpha);
    if (rig.twoHandWeaponRoot.visible) {
        rig.twoHandWeaponRoot.position.copy(new THREE.Vector3(-0.14, 0.14, -0.14).applyQuaternion(chestWQuat).add(chestWPos));
        rig.twoHandWeaponRoot.quaternion.copy(chestWQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, -1.15)));
    }
    if (rig.oneHandWeaponRoot.visible) {
        rig.oneHandWeaponRoot.position.copy(rHandTarget);
        rig.oneHandWeaponRoot.quaternion.copy(chestWQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, 0.85)));
    }
    return true;
}
