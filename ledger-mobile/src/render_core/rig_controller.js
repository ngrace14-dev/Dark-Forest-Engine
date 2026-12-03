// ============================================================================
// Dark Forest Engine - Isolated Living Renderer: Multi-Chassis Rig Controller
// File: src/render_core/rig_controller.js
// ============================================================================

export const BODY_PLANS = Object.freeze({
    HUMANOID: {
        id: 'HUMANOID',
        label: 'Humanoid (7-Node)',
        nodes: ['torso', 'head', 'left_arm', 'right_arm', 'left_leg', 'right_leg', 'blade_anchor'],
        tail: false, wings: false, defaultScale: 1.0, polyBudget: [500, 1500]
    },
    QUADRUPED: {
        id: 'QUADRUPED',
        label: 'Quadruped Beast (Wolf / Stag / Gator)',
        nodes: ['torso', 'head', 'left_arm', 'right_arm', 'left_leg', 'right_leg', 'tail', 'blade_anchor'],
        tail: true, wings: false, defaultScale: 1.15, polyBudget: [500, 1600]
    },
    ARACHNID: {
        id: 'ARACHNID',
        label: 'Arachnid / Carapace Horror (8-Leg)',
        nodes: ['torso', 'head', 'left_arm', 'right_arm', 'left_leg', 'right_leg', 'tail', 'blade_anchor'],
        tail: true, wings: false, defaultScale: 1.6, polyBudget: [600, 1800]
    },
    DRAGON: {
        id: 'DRAGON',
        label: 'Dragon / Wyvern (Wings + Tail)',
        nodes: ['torso', 'head', 'left_leg', 'right_leg', 'left_wing', 'right_wing', 'tail', 'blade_anchor'],
        armWingNodes: ['torso', 'head', 'left_arm', 'right_arm', 'left_leg', 'right_leg', 'tail', 'blade_anchor'],
        tail: true, wings: true, defaultScale: 3.0, polyBudget: [1200, 2400]
    },
    PROP: {
        id: 'PROP',
        label: 'Static 3D Object / Prop',
        nodes: ['torso'],
        tail: false, wings: false, isStaticProp: true, defaultScale: 1.0, polyBudget: [64, 1500]
    }
});

export function getRequiredNodesForPlan(chassisType = 'HUMANOID', wingsAsArms = false) {
    const plan = BODY_PLANS[chassisType] || BODY_PLANS.HUMANOID;
    if (chassisType === 'DRAGON' && wingsAsArms && plan.armWingNodes) return plan.armWingNodes;
    return plan.nodes;
}

export function restoreRigRestPose(nodeRefs, restTransforms) {
    for (const key of Object.keys(nodeRefs)) {
        const node = nodeRefs[key], rest = restTransforms[key];
        if (node && rest) {
            node.position.copy(rest.pos);
            node.rotation.copy(rest.rot);
        }
    }
}
export function animateChassis(nodeRefs, restTransforms, mode = 'IDLE', time = 0, chassisType = 'HUMANOID', opts = {}) {
    if (!nodeRefs || !restTransforms) return;
    if (chassisType === 'PROP') return;

    restoreRigRestPose(nodeRefs, restTransforms);
    if (mode === 'TPOSE') return;

    const refs = nodeRefs, rests = restTransforms, wingsAsArms = Boolean(opts.wingsAsArms);

    // 1. Universal Tail Sway (Active across the board whenever a `tail` node exists!)
    if (refs.tail && rests.tail) {
        const tailFreq = (mode === 'SPRINT' || mode === 'FLIGHT') ? 5.5 : 2.6;
        const tailAmp = mode === 'WING_KNOCKBACK' ? 0.35 : 0.18;
        refs.tail.rotation.y = rests.tail.rot.y + Math.sin(time * tailFreq) * tailAmp;
        refs.tail.rotation.x = rests.tail.rot.x + Math.cos(time * tailFreq * 0.5) * 0.06;
    }

    // 2. Quadruped & Arachnid Locomotion (Forelegs -> left_arm/right_arm, Hind -> left_leg/right_leg)
    if (chassisType === 'QUADRUPED' || chassisType === 'ARACHNID') {
        const isScuttle = chassisType === 'ARACHNID';
        if (mode === 'WALK' || mode === 'SPRINT' || mode === 'DODGE_HOP') {
            const spd = mode === 'SPRINT' ? (isScuttle ? 16 : 11.5) : (isScuttle ? 11 : 7.0);
            const amp = mode === 'SPRINT' ? 0.62 : 0.40;
            const w = time * spd;
            if (refs.left_leg && rests.left_leg)   refs.left_leg.rotation.x  = rests.left_leg.rot.x  + Math.sin(w) * amp;
            if (refs.right_leg && rests.right_leg) refs.right_leg.rotation.x = rests.right_leg.rot.x - Math.sin(w) * amp;
            if (refs.left_arm && rests.left_arm)   refs.left_arm.rotation.x  = rests.left_arm.rot.x  - Math.sin(w + (isScuttle ? 0.6 : 0.3)) * amp;
            if (refs.right_arm && rests.right_arm) refs.right_arm.rotation.x = rests.right_arm.rot.x + Math.sin(w + (isScuttle ? 0.6 : 0.3)) * amp;
            if (refs.torso && rests.torso) refs.torso.position.y = rests.torso.pos.y + Math.abs(Math.sin(w * 2)) * (mode === 'DODGE_HOP' ? 0.14 : 0.03);
        } else if (mode === 'SLASH' || mode === 'WING_KNOCKBACK') {
            const pounce = Math.sin((time * 3.0) % Math.PI);
            if (refs.torso && rests.torso)         refs.torso.rotation.x     = rests.torso.rot.x     - pounce * 0.25;
            if (refs.left_arm && rests.left_arm)   refs.left_arm.rotation.x  = rests.left_arm.rot.x  - pounce * 0.85;
            if (refs.right_arm && rests.right_arm) refs.right_arm.rotation.x = rests.right_arm.rot.x - pounce * 0.85;
            if (refs.head && rests.head)           refs.head.rotation.x      = rests.head.rot.x      + pounce * 0.25;
        } else {
            const breath = Math.sin(time * 2.2);
            if (refs.torso && rests.torso) refs.torso.position.y = rests.torso.pos.y + breath * 0.015;
            if (refs.head && rests.head)   refs.head.rotation.y  = rests.head.rot.y + Math.sin(time * 1.1) * 0.12;
        }
        return;
    }

    // 3. Dragon / Wyvern (Wings tucked on IDLE/WALK; rapid flare on DODGE_HOP; full sweep on FLIGHT & WING_KNOCKBACK)
    if (chassisType === 'DRAGON') {
        const wL = wingsAsArms ? refs.left_arm : refs.left_wing, wR = wingsAsArms ? refs.right_arm : refs.right_wing;
        const rL = wingsAsArms ? rests.left_arm : rests.left_wing, rR = wingsAsArms ? rests.right_arm : rests.right_wing;
        if (mode === 'WALK' || mode === 'SPRINT') {
            const spd = mode === 'SPRINT' ? 9.5 : 5.5, amp = mode === 'SPRINT' ? 0.58 : 0.36, w = time * spd;
            if (refs.left_leg && rests.left_leg)   refs.left_leg.rotation.x  = rests.left_leg.rot.x + Math.sin(w) * amp;
            if (refs.right_leg && rests.right_leg) refs.right_leg.rotation.x = rests.right_leg.rot.x - Math.sin(w) * amp;
            if (wL && rL) wL.rotation.z = rL.rot.z + 0.55 + Math.sin(w * 2) * 0.04;
            if (wR && rR) wR.rotation.z = rR.rot.z - 0.55 - Math.sin(w * 2) * 0.04;
        } else if (mode === 'DODGE_HOP') {
            const hop = Math.abs(Math.sin(time * 5.2));
            if (refs.torso && rests.torso) refs.torso.position.y = rests.torso.pos.y + hop * 0.22;
            if (wL && rL) wL.rotation.z = rL.rot.z - 0.35 + hop * 0.95;
            if (wR && rR) wR.rotation.z = rR.rot.z + 0.35 - hop * 0.95;
        } else if (mode === 'FLIGHT') {
            const flap = Math.sin(time * 6.5);
            if (refs.torso && rests.torso) { refs.torso.position.y = rests.torso.pos.y + 0.32 - flap * 0.08; refs.torso.rotation.x = rests.torso.rot.x + 0.14; }
            if (refs.left_leg && rests.left_leg)   refs.left_leg.rotation.x  = rests.left_leg.rot.x + 0.45;
            if (refs.right_leg && rests.right_leg) refs.right_leg.rotation.x = rests.right_leg.rot.x + 0.45;
            if (wL && rL) wL.rotation.z = rL.rot.z - 0.10 + flap * 0.65;
            if (wR && rR) wR.rotation.z = rR.rot.z + 0.10 - flap * 0.65;
        } else if (mode === 'WING_KNOCKBACK' || mode === 'SLASH') {
            const sweep = Math.sin((time * 2.6) % Math.PI);
            if (wL && rL) { wL.rotation.y = rL.rot.y + sweep * 0.95; wL.rotation.z = rL.rot.z - 0.25; }
            if (wR && rR) { wR.rotation.y = rR.rot.y - sweep * 0.95; wR.rotation.z = rR.rot.z + 0.25; }
            if (refs.head && rests.head) refs.head.rotation.x = rests.head.rot.x + sweep * 0.28;
        } else {
            const breath = Math.sin(time * 2.0);
            if (wL && rL) wL.rotation.z = rL.rot.z + 0.62 + breath * 0.04;
            if (wR && rR) wR.rotation.z = rR.rot.z - 0.62 - breath * 0.04;
            if (refs.head && rests.head) refs.head.rotation.y = rests.head.rot.y + Math.sin(time * 1.0) * 0.14;
        }
        return;
    }
    // 4. Standard HUMANOID Locomotion
    if (mode === 'WALK' || mode === 'SPRINT' || mode === 'DODGE_HOP') {
        const speed = mode === 'SPRINT' ? 11.0 : (mode === 'DODGE_HOP' ? 13.0 : 6.5);
        const amp = mode === 'SPRINT' ? 0.72 : 0.46;
        const w = time * speed;
        if (refs.left_leg && rests.left_leg)   refs.left_leg.rotation.x  = rests.left_leg.rot.x + Math.sin(w) * amp;
        if (refs.right_leg && rests.right_leg) refs.right_leg.rotation.x = rests.right_leg.rot.x - Math.sin(w) * amp;
        if (refs.left_arm && rests.left_arm)   refs.left_arm.rotation.x  = rests.left_arm.rot.x - Math.sin(w) * amp * 0.85;
        if (refs.right_arm && rests.right_arm) refs.right_arm.rotation.x = rests.right_arm.rot.x + Math.sin(w) * amp * 0.85;
        if (refs.torso && rests.torso)         refs.torso.position.y     = rests.torso.pos.y + Math.abs(Math.sin(w * 2)) * (mode === 'DODGE_HOP' ? 0.12 : 0.035);
        if (refs.head && rests.head)           refs.head.rotation.y      = rests.head.rot.y + Math.sin(w * 0.5) * 0.08;
    } else if (mode === 'SLASH' || mode === 'WING_KNOCKBACK') {
        const cycle = (time * 2.2) % 1.0;
        const swing = cycle < 0.35
            ? (-1.95 * (cycle / 0.35) + 0.2 * (1 - cycle / 0.35))
            : (cycle < 0.65 ? (1.05 * ((cycle - 0.35) / 0.30) - 1.95 * (1 - (cycle - 0.35) / 0.30)) : (0.2 * ((cycle - 0.65) / 0.35) + 1.05 * (1 - (cycle - 0.65) / 0.35)));
        if (refs.right_arm && rests.right_arm) refs.right_arm.rotation.x = rests.right_arm.rot.x + swing;
        if (refs.left_arm && rests.left_arm)   refs.left_arm.rotation.x  = rests.left_arm.rot.x + 0.35;
        if (refs.torso && rests.torso)         refs.torso.rotation.y     = rests.torso.rot.y - swing * 0.18;
    } else {
        const breath = Math.sin(time * 2.4);
        if (refs.left_arm && rests.left_arm)   refs.left_arm.rotation.x  = rests.left_arm.rot.x + breath * 0.05;
        if (refs.right_arm && rests.right_arm) refs.right_arm.rotation.x = rests.right_arm.rot.x - breath * 0.05;
        if (refs.torso && rests.torso)         refs.torso.position.y     = rests.torso.pos.y + breath * 0.012;
        if (refs.head && rests.head)           refs.head.rotation.y      = rests.head.rot.y + Math.sin(time * 1.1) * 0.14;
    }
}
export function bindExternalGlbToChassis(gltfScene, manifest = {}) {
    const chassis = manifest.chassis || 'HUMANOID';
    const wingsAsArms = Boolean(manifest.wingsAsArms);
    const nodeMap = manifest.nodeMap || {};
    const nodeRefs = {};
    const restTransforms = {};
    const reqNodes = getRequiredNodesForPlan(chassis, wingsAsArms);

    reqNodes.forEach(reqKey => {
        const targetName = nodeMap[reqKey] || reqKey;
        const found = gltfScene.getObjectByName(targetName);
        if (found) {
            nodeRefs[reqKey] = found;
            restTransforms[reqKey] = {
                pos: found.position.clone(),
                rot: found.rotation.clone()
            };
        }
    });

    if (manifest.scale && Number(manifest.scale) !== 1.0) {
        gltfScene.scale.setScalar(Number(manifest.scale));
    }
    return { root: gltfScene, nodeRefs, restTransforms, chassis, wingsAsArms };
}

export const RigController = {
    BODY_PLANS,
    getRequiredNodesForPlan,
    restoreRigRestPose,
    animateChassis,
    bindExternalGlbToChassis
};

export default RigController;