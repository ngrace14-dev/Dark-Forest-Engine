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

export function buildKenshiAnatomyHitboxes(chassis = 'DRAGON', scale = 1.0) {
    const s = Number(scale || 1.0);
    if (chassis === 'DRAGON' || chassis === 'QUADRUPED') {
        return [
            { zone: 'HEAD',      offset: [0, 0.72 * s, 0.45 * s],  radius: 0.24 * s },
            { zone: 'CORE',      offset: [0, 0.48 * s, 0],         radius: 0.32 * s },
            { zone: 'L_WING',    offset: [-0.55 * s, 0.62 * s, 0], radius: 0.28 * s },
            { zone: 'R_WING',    offset: [0.55 * s, 0.62 * s, 0],  radius: 0.28 * s },
            { zone: 'FORECLAWS', offset: [0, 0.22 * s, 0.25 * s],  radius: 0.20 * s },
            { zone: 'TAIL',      offset: [0, 0.30 * s, -0.48 * s], radius: 0.20 * s }
        ];
    }
    return [
        { zone: 'HEAD',      offset: [0, 0.88 * s, 0],        radius: 0.14 * s },
        { zone: 'CORE',      offset: [0, 0.55 * s, 0],        radius: 0.22 * s },
        { zone: 'FORECLAWS', offset: [0, 0.52 * s, 0.16 * s], radius: 0.18 * s }
    ];
}

export function normalizeGlbToUnitBox(THREE, gltfScene, opts = {}) {
    if (!THREE || !gltfScene) return null;
    const pivotGroup = new THREE.Group();
    const rotDeg = Number(opts.rotationYDeg || 0);
    gltfScene.rotation.y += (rotDeg * Math.PI) / 180;
    pivotGroup.add(gltfScene);

    const box = new THREE.Box3().setFromObject(pivotGroup);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const normFactor = 1.0 / maxDim;
    gltfScene.scale.multiplyScalar(normFactor);
    gltfScene.position.set(-center.x * normFactor, -box.min.y * normFactor, -center.z * normFactor);

    const finalScale = Number(opts.scale || 1.0);
    pivotGroup.scale.setScalar(finalScale);
    const hitboxes = buildKenshiAnatomyHitboxes(opts.chassis || 'DRAGON', finalScale);
    pivotGroup.userData.meshyNormalized = { normFactor, finalScale, hitboxes };
    return { root: pivotGroup, normFactor, finalScale, hitboxes };
}

export function injectCreatureVertexShader(THREE, material, uniformsRef = null) {
    if (!material) return null;
    const u = uniformsRef || {
        uTime: { value: 0 },
        uFlapAmp: { value: 0.26 },
        uFoldAngle: { value: 0.0 },
        uSlitherAmp: { value: 0.10 },
        uBreathAmp: { value: 0.03 },
        uTitanGlow: { value: 0.0 },
        uGlowColor: { value: THREE ? new THREE.Color('#22d3ee') : { r: 0.13, g: 0.83, b: 0.93 } }
    };
    material.userData.creatureUniforms = u;
    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, u);
        shader.vertexShader = [
            'uniform float uTime;', 'uniform float uFlapAmp;', 'uniform float uFoldAngle;',
            'uniform float uSlitherAmp;', 'uniform float uBreathAmp;', shader.vertexShader
        ].join('\n').replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            float wingSpan = max(0.0, abs(transformed.x) - 0.14);
            transformed.y += sin(uTime * 5.2 - wingSpan * 2.4) * wingSpan * uFlapAmp - wingSpan * uFoldAngle;
            float spineDist = max(0.0, -transformed.z);
            transformed.x += sin(uTime * 4.0 + transformed.z * 3.8) * spineDist * uSlitherAmp;
            transformed.xyz *= (1.0 + sin(uTime * 2.4) * uBreathAmp * (1.0 - min(1.0, abs(transformed.z))));`
        );
        shader.fragmentShader = [
            'uniform float uTime;', 'uniform float uTitanGlow;', 'uniform vec3 uGlowColor;', shader.fragmentShader
        ].join('\n').replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            if (uTitanGlow > 0.01) {
                float pulse = 0.55 + 0.45 * sin(uTime * 3.5);
                totalEmissiveRadiance += uGlowColor * (uTitanGlow * pulse * 0.65);
            }`
        );
    };
    material.needsUpdate = true;
    return u;
}

export function applyBloodlineTintAndTitanGlow(THREE, root, bloodlineTint = null, titanStage = 1) {
    if (!root) return null;
    const sharedUniforms = {
        uTime: { value: 0 },
        uFlapAmp: { value: 0.24 },
        uFoldAngle: { value: 0.0 },
        uSlitherAmp: { value: 0.09 },
        uBreathAmp: { value: 0.03 },
        uTitanGlow: { value: titanStage >= 6 ? Math.min(1.0, (titanStage - 5) * 0.35) : 0.0 },
        uGlowColor: { value: THREE ? new THREE.Color(bloodlineTint?.glow || '#22d3ee') : null }
    };
    root.traverse((obj) => {
        if (obj.isMesh && obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
                if (bloodlineTint?.color && m.color && typeof m.color.set === 'function') {
                    m.color.set(bloodlineTint.color);
                }
                if (!m.userData.creatureShaderInjected) {
                    m.userData.creatureShaderInjected = true;
                    injectCreatureVertexShader(THREE, m, sharedUniforms);
                }
            });
        }
    });
    root.userData.creatureUniforms = sharedUniforms;
    return sharedUniforms;
}

export function bindMeshyGlb(THREE, gltf, manifest = {}) {
    const rawScene = gltf?.scene || gltf;
    const norm = normalizeGlbToUnitBox(THREE, rawScene, manifest);
    const clips = gltf?.animations || [];
    let mixer = null;
    const actions = {};
    if (clips.length > 0 && THREE?.AnimationMixer) {
        mixer = new THREE.AnimationMixer(rawScene);
        clips.forEach((clip) => { actions[clip.name] = mixer.clipAction(clip); });
        const first = actions.Idle || actions.idle || Object.values(actions)[0];
        if (first) first.play();
    }
    const creatureUniforms = (clips.length === 0 || manifest.chassis === 'DRAGON' || manifest.chassis === 'QUADRUPED')
        ? applyBloodlineTintAndTitanGlow(THREE, norm.root, manifest.bloodlineTint || null, manifest.titanStage || 1)
        : null;
    return { root: norm.root, hitboxes: norm.hitboxes, mixer, actions, clips, creatureUniforms, hasSkeletalClips: clips.length > 0 };
}

export const BONE_ALIASES = Object.freeze({
    left_leg: ['left_leg', 'thigh_L', 'upperLeg_L'],
    right_leg: ['right_leg', 'thigh_R', 'upperLeg_R'],
    left_arm: ['left_arm', 'upperArm_L'],
    right_arm: ['right_arm', 'upperArm_R'],
    torso: ['torso', 'spine', 'chest'],
    head: ['head'],
    tail: ['tail'],
    left_wing: ['left_wing'],
    right_wing: ['right_wing']
});

export const AnimationClipRegistry = {
    clips: new Map(),
    register(clipId, clipDef) {
        if (!clipId || !clipDef || !clipDef.tracks) return null;
        const normalized = {
            id: clipId,
            chassis: clipDef.chassis || 'HUMANOID',
            duration: Math.max(0.05, Number(clipDef.duration || 1.0)),
            loop: clipDef.loop !== false,
            tracks: clipDef.tracks
        };
        this.clips.set(clipId, normalized);
        return normalized;
    },
    get(clipId) {
        return this.clips.get(clipId) || null;
    },
    list() {
        return Array.from(this.clips.keys());
    }
};

function resolveBoneNode(nodeRefs, key) {
    if (!nodeRefs) return null;
    if (nodeRefs[key]) return nodeRefs[key];
    const aliases = BONE_ALIASES[key];
    if (aliases) {
        for (let i = 0; i < aliases.length; i++) {
            if (nodeRefs[aliases[i]]) return nodeRefs[aliases[i]];
        }
    }
    return null;
}

function sampleTrackValue(keys, phase) {
    if (!Array.isArray(keys) || keys.length === 0) return 0;
    if (keys.length === 1) return Number(keys[0].v ?? keys[0][1] ?? 0);
    for (let i = 0; i < keys.length - 1; i++) {
        const a = keys[i], b = keys[i + 1];
        const t0 = Number(a.t ?? a[0] ?? 0), t1 = Number(b.t ?? b[0] ?? 1);
        if (phase >= t0 && phase <= t1) {
            const span = Math.max(0.0001, t1 - t0);
            const u = (phase - t0) / span;
            const v0 = Number(a.v ?? a[1] ?? 0), v1 = Number(b.v ?? b[1] ?? 0);
            return v0 + (v1 - v0) * u;
        }
    }
    const last = keys[keys.length - 1];
    return Number(last.v ?? last[1] ?? 0);
}

export function animateWithClipOrChassis(nodeRefs, restTransforms = null, mode = 'IDLE', time = 0, chassisType = 'HUMANOID', opts = {}) {
    if (!nodeRefs) return;
    const clipId = opts.clipId || (mode === 'WALK' ? 'WALK_STUDIO_DEFAULT' : null);
    const clip = clipId ? AnimationClipRegistry.get(clipId) : null;
    if (clip && (!clip.chassis || clip.chassis === chassisType)) {
        if (restTransforms) restoreRigRestPose(nodeRefs, restTransforms);
        const rawT = time * (opts.speedMult || 1.0);
        const phase = clip.loop ? ((rawT % clip.duration) / clip.duration) : Math.min(1, rawT / clip.duration);
        for (const [boneKey, ch] of Object.entries(clip.tracks)) {
            const node = resolveBoneNode(nodeRefs, boneKey);
            if (!node) continue;
            const rest = restTransforms?.[boneKey];
            const rxBase = rest ? rest.rot.x : 0, ryBase = rest ? rest.rot.y : 0, rzBase = rest ? rest.rot.z : 0;
            const pyBase = rest ? rest.pos.y : node.position.y;
            if (ch.rx) node.rotation.x = rxBase + sampleTrackValue(ch.rx, phase);
            if (ch.ry) node.rotation.y = ryBase + sampleTrackValue(ch.ry, phase);
            if (ch.rz) node.rotation.z = rzBase + sampleTrackValue(ch.rz, phase);
            if (ch.py) node.position.y = pyBase + sampleTrackValue(ch.py, phase);
        }
        return;
    }
    if (restTransforms) {
        animateChassis(nodeRefs, restTransforms, mode, time, chassisType, opts);
        return;
    }
    // Lightweight fallback for rigs with nodeRefs without restTransforms (e.g. CharacterAssembler skeletons)
    const moving = mode === 'WALK' || mode === 'SPRINT';
    const spd = mode === 'SPRINT' ? 11.0 : (moving ? 9.5 : 1.5);
    const amp = mode === 'SPRINT' ? 0.72 : (moving ? 0.52 : 0.04);
    const swing = Math.sin(time * spd) * amp;
    const legL = resolveBoneNode(nodeRefs, 'left_leg');
    const legR = resolveBoneNode(nodeRefs, 'right_leg');
    const armL = resolveBoneNode(nodeRefs, 'left_arm');
    const armR = resolveBoneNode(nodeRefs, 'right_arm');
    if (legL) legL.rotation.x = swing;
    if (legR) legR.rotation.x = -swing;
    if (armL) armL.rotation.x = -swing * 0.7;
    if (armR) armR.rotation.x = swing * 0.7;
}

export const RigController = {
    BODY_PLANS,
    BONE_ALIASES,
    AnimationClipRegistry,
    getRequiredNodesForPlan,
    restoreRigRestPose,
    animateChassis,
    animateWithClipOrChassis,
    bindExternalGlbToChassis,
    buildKenshiAnatomyHitboxes,
    normalizeGlbToUnitBox,
    injectCreatureVertexShader,
    applyBloodlineTintAndTitanGlow,
    bindMeshyGlb
};

export default RigController;