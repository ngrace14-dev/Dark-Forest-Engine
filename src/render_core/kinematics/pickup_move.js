// ============================================================================
// Dark Forest Engine - Bend-and-grab move
// Crouches, leans, reaches to an item on the ground and lifts it to the hip.
// Applied on top of the solved studio rig for the frame.
// ============================================================================
import { KINEMATICS_CONSTANTS, kSmoothstep, solveAndApplyLeg, solveAndApplyArm } from './solver.js';

export const PICKUP_DURATION = 1.7;

export function evalPickup(t) {
    const down = kSmoothstep(0, 0.62, t) * (1 - kSmoothstep(0.92, PICKUP_DURATION - 0.1, t));
    const reach = kSmoothstep(0.08, 0.68, t) * (1 - kSmoothstep(0.86, 1.45, t));
    const carry = kSmoothstep(0.86, 1.45, t) * (1 - kSmoothstep(1.45, PICKUP_DURATION, t));
    return { down, reach, carry, holding: t >= 0.78 };
}

export function applyPickupPose(THREE, ctrl, dt) {
    const { rig, state, lFoot, rFoot } = ctrl;
    const pk = state.pickup;
    if (!pk?.active) return false;
    const km = ctrl._internals.getKM ? ctrl._internals.getKM() : KINEMATICS_CONSTANTS;
    const { sampleHeight, sampleNormal } = ctrl._internals;
    pk.time += dt;
    if (pk.time >= PICKUP_DURATION) { pk.active = false; return false; }
    const { down, reach, carry } = evalPickup(pk.time);
    const fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    const right = new THREE.Vector3(-Math.cos(state.yaw), 0, Math.sin(state.yaw)); // character's own right

    // hips go back and down, the torso hinges and curls over the item, and the
    // reaching (right) shoulder twists and dips toward it
    rig.pelvis.position.y -= 0.39 * down;
    rig.pelvis.position.addScaledVector(fwd, -0.17 * down);
    rig.pelvis.rotation.x += 0.55 * down;
    rig.pelvis.rotation.y += 0.07 * down;
    (rig.spineSegs || []).forEach((seg) => {
        const s = seg.group || seg;
        s.rotation.x += 0.23 * down;
        s.rotation.y += 0.10 * down;
        s.rotation.z += 0.05 * down;
    });
    if (rig.head) { rig.head.rotation.x -= 0.62 * down; rig.head.rotation.y -= 0.22 * down; }
    rig.pelvis.updateMatrixWorld(true);

    const pelvisQ = rig.pelvis.getWorldQuaternion(new THREE.Quaternion());
    [[rig.lHip, rig.lShin, rig.lFoot, lFoot, true], [rig.rHip, rig.rShin, rig.rFoot, rFoot, false]].forEach(([hip, shin, foot, fs, isLeft]) => {
        const hipW = hip.getWorldPosition(new THREE.Vector3());
        solveAndApplyLeg(THREE, hip, shin, foot, fs, hipW, fwd, right.clone().negate(), pelvisQ, {
            thigh: hip.quaternion.clone(), shin: shin.quaternion.clone(), foot: foot.quaternion.clone()
        }, 1, isLeft, sampleNormal, km);
    });
    rig.pelvis.updateMatrixWorld(true);

    const chestQ = rig.chest.getWorldQuaternion(new THREE.Quaternion());
    const place = (arm, target, pole, weight) => {
        if (weight <= 0.001) return;
        const sh = arm.shoulder.getWorldPosition(new THREE.Vector3());
        const now = arm.hand.getWorldPosition(new THREE.Vector3());
        solveAndApplyArm(THREE, arm, sh, now.lerp(target, weight), pole, chestQ, {
            upperArm: arm.shoulder.quaternion.clone(), foreArm: arm.elbow.quaternion.clone()
        }, 1, km);
    };
    const item = state.pos.clone().addScaledVector(fwd, 0.36).addScaledVector(right, 0.16);
    item.y = sampleHeight(item.x, item.z) + 0.13;
    const hip = state.pos.clone().addScaledVector(fwd, 0.26).addScaledVector(right, 0.24);
    hip.y = rig.pelvis.position.y + 0.12;
    const elbowOut = right.clone().addScaledVector(fwd, -0.6).normalize();
    if (reach > 0.001) place(rig.rightArm, item, elbowOut, reach);
    if (carry > 0.001) place(rig.rightArm, hip, elbowOut, carry);
    const knee = rig.lShin.getWorldPosition(new THREE.Vector3()).addScaledVector(fwd, 0.04);
    knee.y += 0.07;
    place(rig.leftArm, knee, right.clone().negate().addScaledVector(fwd, -0.4).normalize(), down * 0.9);
    rig.pelvis.updateMatrixWorld(true);
    return true;
}
