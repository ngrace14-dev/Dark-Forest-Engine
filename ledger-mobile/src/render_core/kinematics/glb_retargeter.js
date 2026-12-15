// ============================================================================
// Dark Forest Engine - Custom .GLB / .GLTF Humanoid Bone Retargeter & IK Sync
// File: src/render_core/kinematics/glb_retargeter.js
// ============================================================================

export function keepHandOutsideTorso(handWorld, hipCenterWorld, minRadius = 0.26) {
    if (!handWorld || !hipCenterWorld) return handWorld;
    const dx = handWorld.x - hipCenterWorld.x;
    const dz = handWorld.z - hipCenterWorld.z;
    const radialSq = dx * dx + dz * dz;
    if (radialSq < minRadius * minRadius && handWorld.y < hipCenterWorld.y + 0.35 && handWorld.y > hipCenterWorld.y - 0.38) {
        const r = Math.sqrt(Math.max(1e-6, radialSq));
        const scale = minRadius / r;
        handWorld.x = hipCenterWorld.x + dx * scale;
        handWorld.z = hipCenterWorld.z + dz * scale;
    }
    return handWorld;
}

export function createGlbRetargetState(THREE) {
    return {
        root: THREE ? new THREE.Group() : null,
        model: null,
        mixer: null,
        actions: [],
        bones: null,
        bindPose: null,
        bindAxes: null,
        allBoneList: [],
        hasEmbeddedAnim: false,
        active: false,
        isQuadruped: false,
        hasWings: false,
        offsets: {
            rArmDrop: 0, rArmPitch: 0, rArmYaw: 0, rElbow: 0,
            lArmDrop: 0, lArmPitch: 0, lArmYaw: 0, lElbow: 0,
            legPitch: 0, legRoll: 0, knee: 0, invertPitch: false
        }
    };
}

export function applyAdditiveBoneEuler(THREE, bone, bindQuat, rx, ry, rz) {
    if (!THREE || !bone || !bindQuat) return;
    const addQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
    bone.quaternion.copy(bindQuat).multiply(addQ).normalize();
}

export function applyLimbAngles(THREE, bone, bindQuat, axes, pitchAngle, rollAngle = 0, yawAngle = 0) {
    if (!THREE || !bone || !bindQuat) return;
    const pitchAxis = axes?.pitch || new THREE.Vector3(1, 0, 0);
    const rollAxis = axes?.roll || new THREE.Vector3(0, 0, 1);
    const yawAxis = axes?.yaw || new THREE.Vector3(0, 1, 0);
    const qPitch = new THREE.Quaternion().setFromAxisAngle(pitchAxis, pitchAngle);
    const qRoll = new THREE.Quaternion().setFromAxisAngle(rollAxis, rollAngle);
    const qYaw = new THREE.Quaternion().setFromAxisAngle(yawAxis, yawAngle);
    bone.quaternion.copy(qPitch).multiply(qRoll).multiply(qYaw).multiply(bindQuat).normalize();
}

export function buildBindDataFromMapped(THREE, model, mapped, totalBones) {
    if (!THREE || !model || !mapped) return null;
    model.updateMatrixWorld(true);
    const bindPose = {};
    Object.entries(mapped).forEach(([slot, bone]) => {
        if (bone) {
            bindPose[slot] = { quat: bone.quaternion.clone(), pos: bone.position.clone() };
        }
    });

    const bindAxes = {};
    const _pA = new THREE.Vector3(), _pB = new THREE.Vector3(), _invParentQ = new THREE.Quaternion();
    const rightWorld = new THREE.Vector3(1, 0, 0);
    const fwdWorld = new THREE.Vector3(0, 0, 1);

    const computeLimbLocalAxes = (slot, bone, childBone) => {
        if (!bone || !bone.parent) return;
        bone.getWorldPosition(_pA);
        const downWorld = new THREE.Vector3(0, -1, 0);
        if (childBone) {
            childBone.getWorldPosition(_pB);
            if (_pB.distanceToSquared(_pA) > 1e-6) downWorld.subVectors(_pB, _pA).normalize();
        }
        const restAbductAngle = Math.acos(THREE.MathUtils.clamp(-downWorld.y, -1, 1));
        const pitchAxisWorld = new THREE.Vector3().crossVectors(downWorld, fwdWorld);
        if (pitchAxisWorld.lengthSq() < 1e-5) pitchAxisWorld.copy(rightWorld);
        pitchAxisWorld.normalize();

        const rollAxisWorld = new THREE.Vector3().crossVectors(rightWorld, downWorld);
        if (rollAxisWorld.lengthSq() < 1e-5) rollAxisWorld.copy(fwdWorld);
        rollAxisWorld.normalize();

        bone.parent.getWorldQuaternion(_invParentQ).invert();
        bindAxes[slot] = {
            pitch: pitchAxisWorld.clone().applyQuaternion(_invParentQ).normalize(),
            roll: rollAxisWorld.clone().applyQuaternion(_invParentQ).normalize(),
            yaw: downWorld.clone().applyQuaternion(_invParentQ).normalize(),
            restAbductAngle
        };
    };

    computeLimbLocalAxes('lUpLeg', mapped.lUpLeg, mapped.lLeg);
    computeLimbLocalAxes('lLeg', mapped.lLeg, mapped.lFoot);
    computeLimbLocalAxes('rUpLeg', mapped.rUpLeg, mapped.rLeg);
    computeLimbLocalAxes('rLeg', mapped.rLeg, mapped.rFoot);
    computeLimbLocalAxes('lUpperArm', mapped.lUpperArm, mapped.lForeArm);
    computeLimbLocalAxes('lForeArm', mapped.lForeArm, mapped.lHand);
    computeLimbLocalAxes('rUpperArm', mapped.rUpperArm, mapped.rForeArm);
    computeLimbLocalAxes('rForeArm', mapped.rForeArm, mapped.rHand);

    return Object.keys(bindPose).length >= 2 ? { mapped, bindPose, bindAxes, totalBones } : null;
}

export function mapHumanoidBones(THREE, model, glbState = null) {
    if (!THREE || !model) return null;
    const boneList = [];
    model.traverse((node) => { if (node.isBone) boneList.push(node); });
    if (boneList.length === 0) {
        model.traverse((node) => {
            if (node.isSkinnedMesh && node.skeleton && Array.isArray(node.skeleton.bones)) {
                node.skeleton.bones.forEach((b) => { if (!boneList.includes(b)) boneList.push(b); });
            }
        });
    }
    if (glbState) glbState.allBoneList = boneList;
    if (boneList.length === 0) return null;

    model.updateMatrixWorld(true);
    const usedBones = new Set();
    const findBone = (patterns, excludePatterns = []) => {
        for (const pat of patterns) {
            const hit = boneList.find((b) => {
                if (usedBones.has(b)) return false;
                const n = b.name.toLowerCase();
                if (excludePatterns.some((ex) => ex.test(n))) return false;
                return pat.test(n);
            });
            if (hit) { usedBones.add(hit); return hit; }
        }
        return null;
    };

    const mapped = {
        hips: findBone([/hips/i, /pelvis/i, /root.*hip/i]),
        spine: findBone([/spine0?1$/i, /waist/i, /abdomen/i, /spine$/i]),
        chest: findBone([/spine0?2$/i, /spine0?3$/i, /chest/i, /thorax/i]),
        neck: findBone([/neck/i]),
        head: findBone([/head$/i, /head_/i, /head/i], [/headtop/i, /head_end/i]),
        tail: findBone([/tail/i]),
        lShoulder: findBone([/(^|[_.\s-])l[_.\s-]*(clavicle|shoulder)/i, /left.*(clavicle|shoulder)/i, /(clavicle|shoulder)[_.\s-]*l$/i]),
        lUpperArm: findBone([/frontleft.*upper/i, /front.*l.*leg/i, /(^|[_.\s-])l[_.\s-]*(upperarm|arm|humerus)/i, /left.*(upperarm|arm|humerus)/i, /(upperarm|arm)[_.\s-]*l$/i], [/fore/i, /lower/i, /hand/i]),
        lForeArm: findBone([/frontleft.*lower/i, /frontleft.*shin/i, /(^|[_.\s-])l[_.\s-]*(forearm|lowerarm|elbow|radius)/i, /left.*(forearm|lowerarm)/i, /(forearm|lowerarm)[_.\s-]*l$/i]),
        lHand: findBone([/frontleft.*foot/i, /frontleft.*paw/i, /(^|[_.\s-])l[_.\s-]*hand$/i, /left.*hand$/i, /hand[_.\s-]*l$/i], [/thumb/i, /index/i, /middle/i, /ring/i, /pinky/i]),
        rShoulder: findBone([/(^|[_.\s-])r[_.\s-]*(clavicle|shoulder)/i, /right.*(clavicle|shoulder)/i, /(clavicle|shoulder)[_.\s-]*r$/i]),
        rUpperArm: findBone([/frontright.*upper/i, /front.*r.*leg/i, /(^|[_.\s-])r[_.\s-]*(upperarm|arm|humerus)/i, /right.*(upperarm|arm|humerus)/i, /(upperarm|arm)[_.\s-]*r$/i], [/fore/i, /lower/i, /hand/i]),
        rForeArm: findBone([/frontright.*lower/i, /frontright.*shin/i, /(^|[_.\s-])r[_.\s-]*(forearm|lowerarm|elbow|radius)/i, /right.*(forearm|lowerarm)/i, /(forearm|lowerarm)[_.\s-]*r$/i]),
        rHand: findBone([/frontright.*foot/i, /frontright.*paw/i, /(^|[_.\s-])r[_.\s-]*hand$/i, /right.*hand$/i, /hand[_.\s-]*r$/i], [/thumb/i, /index/i, /middle/i, /ring/i, /pinky/i]),
        lUpLeg: findBone([/backleft.*upper/i, /hindleft.*upper/i, /left.*(thigh|upleg|femur)/i, /(^|[_.\s-])l[_.\s-]*(thigh|upleg|femur)/i, /(thigh|upleg)[_.\s-]*l$/i]),
        lLeg: findBone([/backleft.*lower/i, /hindleft.*lower/i, /left.*(calf|shin|tibia)/i, /left(?<!up)leg$/i, /mixamorig.*leftleg$/i, /(^|[_.\s-])l[_.\s-]*(calf|shin|tibia)/i, /(^|[_.\s-])l[_.\s-]*leg$/i, /(calf|shin|leg)[_.\s-]*l$/i], [/upleg/i, /thigh/i, /hip/i, /front/i]),
        lFoot: findBone([/backleft.*foot/i, /hindleft.*foot/i, /left.*foot$/i, /(^|[_.\s-])l[_.\s-]*foot$/i, /foot[_.\s-]*l$/i], [/toe/i, /front/i]),
        rUpLeg: findBone([/backright.*upper/i, /hindright.*upper/i, /right.*(thigh|upleg|femur)/i, /(^|[_.\s-])r[_.\s-]*(thigh|upleg|femur)/i, /(thigh|upleg)[_.\s-]*r$/i]),
        rLeg: findBone([/backright.*lower/i, /hindright.*lower/i, /right.*(calf|shin|tibia)/i, /right(?<!up)leg$/i, /mixamorig.*rightleg$/i, /(^|[_.\s-])r[_.\s-]*(calf|shin|tibia)/i, /(^|[_.\s-])r[_.\s-]*leg$/i, /(calf|shin|leg)[_.\s-]*r$/i], [/upleg/i, /thigh/i, /hip/i, /front/i]),
        rFoot: findBone([/backright.*foot/i, /hindright.*foot/i, /right.*foot$/i, /(^|[_.\s-])r[_.\s-]*foot$/i, /foot[_.\s-]*r$/i], [/toe/i, /front/i]),
        lWingRoot: findBone([/leftwing/i, /wing.*l.*1/i, /wing.*l/i, /l.*wing/i]),
        lWingMid: findBone([/leftwing.*2/i, /wing.*l.*2/i, /l.*wing.*mid/i, /l.*wing.*tip/i]),
        rWingRoot: findBone([/rightwing/i, /wing.*r.*1/i, /wing.*r/i, /r.*wing/i]),
        rWingMid: findBone([/rightwing.*2/i, /wing.*r.*2/i, /r.*wing.*mid/i, /r.*wing.*tip/i])
    };

    if (mapped.lLeg && (mapped.lLeg === mapped.lUpLeg || mapped.lLeg === mapped.hips || /upleg|thigh|hip/i.test(mapped.lLeg.name))) mapped.lLeg = null;
    if (mapped.rLeg && (mapped.rLeg === mapped.rUpLeg || mapped.rLeg === mapped.hips || /upleg|thigh|hip/i.test(mapped.rLeg.name))) mapped.rLeg = null;
    if (mapped.spine && mapped.chest && mapped.spine === mapped.chest) mapped.chest = null;

    const getWorldX = (bone) => { const v = new THREE.Vector3(); bone.getWorldPosition(v); return v.x; };
    const firstBoneChild = (bone) => bone && bone.children.find((c) => boneList.includes(c));

    if (!mapped.hips) mapped.hips = boneList.find((b) => b.children.filter((c) => boneList.includes(c)).length >= 3) || null;
    if (mapped.hips) {
        const hipChildren = mapped.hips.children.filter((c) => boneList.includes(c));
        if (hipChildren.length >= 3) {
            const sorted = [...hipChildren].sort((a, b) => getWorldX(a) - getWorldX(b));
            if (!mapped.rUpLeg) mapped.rUpLeg = sorted[0];
            if (!mapped.spine) mapped.spine = sorted[1];
            if (!mapped.lUpLeg) mapped.lUpLeg = sorted[sorted.length - 1];
        }
        if (mapped.rUpLeg && !mapped.rLeg) mapped.rLeg = firstBoneChild(mapped.rUpLeg);
        if (mapped.rLeg && !mapped.rFoot) mapped.rFoot = firstBoneChild(mapped.rLeg);
        if (mapped.lUpLeg && !mapped.lLeg) mapped.lLeg = firstBoneChild(mapped.lUpLeg);
        if (mapped.lLeg && !mapped.lFoot) mapped.lFoot = firstBoneChild(mapped.lLeg);

        let curSpine = mapped.spine;
        for (let i = 0; i < 5 && curSpine; i++) {
            const spChildren = curSpine.children.filter((c) => boneList.includes(c));
            if (spChildren.length >= 3) {
                if (!mapped.chest) mapped.chest = curSpine;
                const sArms = [...spChildren].sort((a, b) => getWorldX(a) - getWorldX(b));
                const rBranch = sArms[0], neckBranch = sArms[Math.floor(sArms.length / 2)], lBranch = sArms[sArms.length - 1];
                if (!mapped.neck) mapped.neck = neckBranch;
                if (!mapped.head) mapped.head = firstBoneChild(mapped.neck) || mapped.neck;
                const rSub = firstBoneChild(rBranch), rSub2 = firstBoneChild(rSub);
                if (!mapped.rUpperArm) mapped.rUpperArm = rSub2 ? rSub : rBranch;
                if (!mapped.rForeArm) mapped.rForeArm = firstBoneChild(mapped.rUpperArm);
                if (!mapped.rHand) mapped.rHand = firstBoneChild(mapped.rForeArm);
                const lSub = firstBoneChild(lBranch), lSub2 = firstBoneChild(lSub);
                if (!mapped.lUpperArm) mapped.lUpperArm = lSub2 ? lSub : lBranch;
                if (!mapped.lForeArm) mapped.lForeArm = firstBoneChild(mapped.lUpperArm);
                if (!mapped.lHand) mapped.lHand = firstBoneChild(mapped.lForeArm);
                break;
            }
            curSpine = spChildren[0];
        }
    }
    return buildBindDataFromMapped(THREE, model, mapped, boneList.length);
}

export function clearGlbRetargetState(glbState) {
    if (!glbState) return;
    while (glbState.root && glbState.root.children.length > 0) {
        glbState.root.remove(glbState.root.children[0]);
    }
    if (glbState.mixer) {
        glbState.mixer.stopAllAction();
        glbState.mixer = null;
    }
    glbState.model = null;
    glbState.bones = null;
    glbState.bindPose = null;
    glbState.bindAxes = null;
    glbState.allBoneList = [];
    glbState.hasEmbeddedAnim = false;
    glbState.active = false;
}

export function exportBoneMappingNames(glbState) {
    if (!glbState?.bones) return null;
    const out = {};
    Object.entries(glbState.bones).forEach(([slot, bone]) => {
        out[slot] = bone ? bone.name : null;
    });
    return out;
}

export function applyBoneMappingByNames(THREE, glbState, nameMap) {
    if (!THREE || !glbState?.model || !nameMap || !glbState.allBoneList?.length) return null;
    if (glbState.bindPose) {
        Object.entries(glbState.bindPose).forEach(([k, bp]) => {
            if (glbState.bones?.[k]) glbState.bones[k].quaternion.copy(bp.quat);
        });
    }
    const nextBones = { ...(glbState.bones || {}) };
    Object.entries(nameMap).forEach(([slot, bName]) => {
        if (bName === null) { nextBones[slot] = null; return; }
        const hit = glbState.allBoneList.find((b) => b.name === bName);
        if (hit) nextBones[slot] = hit;
    });
    glbState.bones = nextBones;
    const rebuilt = buildBindDataFromMapped(THREE, glbState.model, nextBones, glbState.allBoneList.length);
    if (rebuilt) {
        glbState.bindPose = rebuilt.bindPose;
        glbState.bindAxes = rebuilt.bindAxes;
    }
    return rebuilt;
}

export function attachGltfToRetargetState(THREE, glbState, gltf, savedMeta = null) {
    if (!THREE || !glbState || !gltf?.scene) return null;
    clearGlbRetargetState(glbState);
    const model = gltf.scene;
    model.traverse((node) => {
        if (node.isMesh) {
            node.castShadow = true;
            node.receiveShadow = true;
            node.frustumCulled = false;
        }
    });
    if (glbState.root) glbState.root.add(model);
    glbState.model = model;
    glbState.active = true;

    let rigMap = mapHumanoidBones(THREE, model, glbState);
    glbState.bones = rigMap ? rigMap.mapped : null;
    glbState.bindPose = rigMap ? rigMap.bindPose : null;
    glbState.bindAxes = rigMap ? rigMap.bindAxes : null;
    if (savedMeta?.boneMapping) {
        const customMap = applyBoneMappingByNames(THREE, glbState, savedMeta.boneMapping);
        if (customMap) rigMap = customMap;
    }
    if (savedMeta?.glbOffsets) {
        Object.assign(glbState.offsets, savedMeta.glbOffsets);
    }

    model.scale.setScalar(1.0);
    model.position.set(0, 0, 0);
    model.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(model);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);
    const hasQuadNaming = glbState.allBoneList.some((bn) => /front.*leg|hind.*leg|back.*leg|tail|hoof|paw/i.test(bn.name));
    const hasWingNaming = Boolean(glbState.bones && (glbState.bones.lWingRoot || glbState.bones.rWingRoot));
    glbState.isQuadruped = savedMeta?.isQuadruped ?? (hasQuadNaming || (rawSize.z > rawSize.y * 1.18 && rawSize.y > 0.001));
    glbState.hasWings = savedMeta?.hasWings ?? hasWingNaming;

    let rawHeight = 0;
    if (!glbState.isQuadruped && glbState.bones?.head && (glbState.bones.lFoot || glbState.bones.rFoot)) {
        const headPos = new THREE.Vector3(), footPos = new THREE.Vector3();
        glbState.bones.head.getWorldPosition(headPos);
        (glbState.bones.lFoot || glbState.bones.rFoot).getWorldPosition(footPos);
        const span = Math.abs(headPos.y - footPos.y);
        if (span > 0.001) rawHeight = span / 0.88;
    }
    if (rawHeight <= 0.001) {
        rawHeight = rawSize.y > 0.001 ? rawSize.y : Math.max(rawSize.x, rawSize.y, rawSize.z);
    }
    const normTarget = glbState.isQuadruped ? 1.15 : 1.72;
    const scaleFactor = (rawHeight > 0.0001 ? THREE.MathUtils.clamp(normTarget / rawHeight, 0.001, 50.0) : 1.0) * (savedMeta?.scale || 1.0);
    model.scale.setScalar(scaleFactor);
    if (savedMeta?.rotationYDeg) model.rotation.y += (savedMeta.rotationYDeg * Math.PI) / 180;
    model.updateMatrixWorld(true);

    if (glbState.bones && (glbState.bones.lFoot || glbState.bones.rFoot)) {
        const lF = new THREE.Vector3(), rF = new THREE.Vector3(), hipP = new THREE.Vector3();
        if (glbState.bones.lFoot) glbState.bones.lFoot.getWorldPosition(lF);
        if (glbState.bones.rFoot) glbState.bones.rFoot.getWorldPosition(rF);
        if (glbState.bones.hips) glbState.bones.hips.getWorldPosition(hipP);
        const minFootY = (glbState.bones.lFoot && glbState.bones.rFoot) ? Math.min(lF.y, rF.y) : (glbState.bones.lFoot ? lF.y : rF.y);
        model.position.set(-hipP.x, -minFootY + 0.055, -hipP.z);
    } else {
        const scaledBox = new THREE.Box3().setFromObject(model);
        const scaledCenter = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        model.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
    }

    if (glbState.bones?.lUpperArm && glbState.bones?.rUpperArm) {
        model.updateMatrixWorld(true);
        const lPos = new THREE.Vector3(), rPos = new THREE.Vector3();
        glbState.bones.lUpperArm.getWorldPosition(lPos);
        glbState.bones.rUpperArm.getWorldPosition(rPos);
        if (lPos.x < rPos.x) {
            model.rotation.y += Math.PI;
            model.position.x = -model.position.x;
            model.position.z = -model.position.z;
        }
    }

    const validClip = gltf.animations && gltf.animations.find((c) => c.duration > 0.15 && c.tracks.length > 0);
    if (!glbState.bones && validClip && THREE.AnimationMixer) {
        glbState.hasEmbeddedAnim = true;
        glbState.mixer = new THREE.AnimationMixer(model);
        glbState.actions = [glbState.mixer.clipAction(validClip)];
        glbState.actions[0].play();
    } else {
        glbState.hasEmbeddedAnim = false;
    }
    return rigMap;
}

export function retargetProceduralPoseToGlb(THREE, glbState, rig, state, opts = {}) {
    if (!THREE || !glbState?.active || !glbState.model) return null;
    if (glbState.root) {
        glbState.root.position.set(rig.pelvis.position.x, rig.pelvis.position.y - 0.84, rig.pelvis.position.z);
        glbState.root.rotation.set(rig.pelvis.rotation.x, rig.pelvis.rotation.y, rig.pelvis.rotation.z * 1.35);
    }
    if (glbState.mixer && opts.dt) glbState.mixer.update(opts.dt);
    if (glbState.hasEmbeddedAnim || !glbState.bones || !glbState.bindPose) return null;

    const b = glbState.bones, bp = glbState.bindPose, ax = glbState.bindAxes, off = glbState.offsets;
    const pSign = off.invertPitch ? -1 : 1;
    const isMoving = Boolean(opts.isMoving);
    const isRunning = Boolean(opts.isRunning);
    const phase = state.stridePhase || 0;

    const hasBothSpineChest = Boolean(b.spine && b.chest);
    const spineShare = hasBothSpineChest ? 0.52 : 0.95;
    const chestShare = hasBothSpineChest ? 0.62 : 0.0;
    const breathPitch = Math.sin(phase * 1.1) * 0.035;
    const hipCounterRoll = isMoving ? -Math.cos(phase) * 0.065 : 0;

    applyAdditiveBoneEuler(THREE, b.spine, bp.spine?.quat, (rig.spine.rotation.x + breathPitch) * spineShare / 0.45, rig.spine.rotation.y * spineShare / 0.45, hipCounterRoll * 0.6);
    if (hasBothSpineChest) applyAdditiveBoneEuler(THREE, b.chest, bp.chest?.quat, (rig.chest.rotation.x + breathPitch) * chestShare / 0.55, rig.chest.rotation.y * chestShare / 0.55, hipCounterRoll * 0.4);
    if (b.neck) applyAdditiveBoneEuler(THREE, b.neck, bp.neck?.quat, rig.head.rotation.x * 0.42, rig.head.rotation.y * 0.42, -hipCounterRoll * 0.4);
    applyAdditiveBoneEuler(THREE, b.head, bp.head?.quat, rig.head.rotation.x * 0.68, rig.head.rotation.y * 0.68, -hipCounterRoll * 0.5);

    const rClavYaw = isMoving ? -Math.sin(phase) * 0.08 : 0;
    const lClavYaw = isMoving ? Math.sin(phase) * 0.08 : 0;
    if (b.rShoulder) applyAdditiveBoneEuler(THREE, b.rShoulder, bp.rShoulder?.quat, 0, rClavYaw, -0.04);
    if (b.lShoulder) applyAdditiveBoneEuler(THREE, b.lShoulder, bp.lShoulder?.quat, 0, lClavYaw, 0.04);

    const lHipPitch = THREE.MathUtils.clamp(pSign * (rig.lHip?.rotation.x || 0) + off.legPitch, -1.65, 1.65);
    const lKneePitch = THREE.MathUtils.clamp((rig.lShin?.rotation.x || 0) + off.knee, -1.2, 2.0);
    const rHipPitch = THREE.MathUtils.clamp(pSign * (rig.rHip?.rotation.x || 0) + off.legPitch, -1.65, 1.65);
    const rKneePitch = THREE.MathUtils.clamp((rig.rShin?.rotation.x || 0) + off.knee, -1.2, 2.0);

    applyLimbAngles(THREE, b.lUpLeg, bp.lUpLeg?.quat, ax?.lUpLeg, lHipPitch, 0.03 + off.legRoll, 0);
    applyLimbAngles(THREE, b.lLeg, bp.lLeg?.quat, ax?.lLeg, lKneePitch, 0, 0);
    applyLimbAngles(THREE, b.rUpLeg, bp.rUpLeg?.quat, ax?.rUpLeg, rHipPitch, -0.03 - off.legRoll, 0);
    applyLimbAngles(THREE, b.rLeg, bp.rLeg?.quat, ax?.rLeg, rKneePitch, 0, 0);

    const lFootPitch = isMoving ? THREE.MathUtils.clamp(-Math.sin(phase) * 0.34 - Math.max(0, Math.cos(phase)) * 0.18, -0.45, 0.45) : 0;
    const rFootPitch = isMoving ? THREE.MathUtils.clamp(-Math.sin(phase + Math.PI) * 0.34 - Math.max(0, Math.cos(phase + Math.PI)) * 0.18, -0.45, 0.45) : 0;
    if (b.lFoot) applyAdditiveBoneEuler(THREE, b.lFoot, bp.lFoot?.quat, lFootPitch, 0, 0);
    if (b.rFoot) applyAdditiveBoneEuler(THREE, b.rFoot, bp.rFoot?.quat, rFootPitch, 0, 0);

    const rRestDrop = Math.max(0, (ax?.rUpperArm?.restAbductAngle || 0) - 0.18) + off.rArmDrop;
    const lRestDrop = Math.max(0, (ax?.lUpperArm?.restAbductAngle || 0) - 0.18) + off.lArmDrop;
    const dynSwing = isMoving ? Math.sin(phase) * (isRunning ? 0.58 : 0.28) : 0;
    const baseElb = isMoving ? (isRunning ? 0.65 : 0.32) : 0.22;

    const rShP = THREE.MathUtils.clamp(pSign * (rig.rightArm?.shoulder?.rotation.x || 0) - dynSwing * 0.65 + off.rArmPitch, -2.2, 2.2);
    const rShA = THREE.MathUtils.clamp((rig.rightArm?.shoulder?.rotation.z || 0) - 0.16, -0.85, 1.55);
    const rElb = THREE.MathUtils.clamp(Math.max(baseElb, -(rig.rightArm?.elbow?.rotation.x || 0)) + Math.max(0, dynSwing * 0.45) + off.rElbow, -1.2, 2.2);

    const lShP = THREE.MathUtils.clamp(pSign * (rig.leftArm?.shoulder?.rotation.x || 0) + dynSwing * 0.65 + off.lArmPitch, -2.2, 2.2);
    const lShA = THREE.MathUtils.clamp(-(rig.leftArm?.shoulder?.rotation.z || 0) - 0.16, -0.85, 1.55);
    const lElb = THREE.MathUtils.clamp(Math.max(baseElb, -(rig.leftArm?.elbow?.rotation.x || 0)) + Math.max(0, -dynSwing * 0.45) + off.lElbow, -1.2, 2.2);

    applyLimbAngles(THREE, b.rUpperArm, bp.rUpperArm?.quat, ax?.rUpperArm, rShP, -(rRestDrop - rShA), off.rArmYaw);
    applyLimbAngles(THREE, b.rForeArm, bp.rForeArm?.quat, ax?.rForeArm, rElb, 0, 0);
    applyLimbAngles(THREE, b.lUpperArm, bp.lUpperArm?.quat, ax?.lUpperArm, lShP, +(lRestDrop - lShA), off.lArmYaw);
    applyLimbAngles(THREE, b.lForeArm, bp.lForeArm?.quat, ax?.lForeArm, lElb, 0, 0);

    if (b.rHand) applyAdditiveBoneEuler(THREE, b.rHand, bp.rHand?.quat, 0.08, 0, -0.06);
    if (b.lHand) applyAdditiveBoneEuler(THREE, b.lHand, bp.lHand?.quat, 0.08, 0, 0.06);
    if (b.tail && opts.tailRot) applyAdditiveBoneEuler(THREE, b.tail, bp.tail?.quat, opts.tailRot.x || 0, opts.tailRot.y || 0, 0);
    if (b.lWingRoot && rig.wings?.left?.root) applyAdditiveBoneEuler(THREE, b.lWingRoot, bp.lWingRoot?.quat, rig.wings.left.root.rotation.x, rig.wings.left.root.rotation.y, rig.wings.left.root.rotation.z);
    if (b.lWingMid && rig.wings?.left?.mid) applyAdditiveBoneEuler(THREE, b.lWingMid, bp.lWingMid?.quat, 0, rig.wings.left.mid.rotation.y, rig.wings.left.mid.rotation.z);
    if (b.rWingRoot && rig.wings?.right?.root) applyAdditiveBoneEuler(THREE, b.rWingRoot, bp.rWingRoot?.quat, rig.wings.right.root.rotation.x, rig.wings.right.root.rotation.y, rig.wings.right.root.rotation.z);
    if (b.rWingMid && rig.wings?.right?.mid) applyAdditiveBoneEuler(THREE, b.rWingMid, bp.rWingMid?.quat, 0, rig.wings.right.mid.rotation.y, rig.wings.right.mid.rotation.z);

    if (glbState.root) glbState.root.updateMatrixWorld(true);
    let activeRHandWorld = null, activeLHandWorld = null;
    if (b.rHand) { activeRHandWorld = new THREE.Vector3(); b.rHand.getWorldPosition(activeRHandWorld); }
    if (b.lHand) { activeLHandWorld = new THREE.Vector3(); b.lHand.getWorldPosition(activeLHandWorld); }
    glbState.model.traverse((node) => { if (node.isSkinnedMesh && node.skeleton) node.skeleton.update(); });
    return { activeRHandWorld, activeLHandWorld };
}
