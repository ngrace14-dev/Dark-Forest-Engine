import { evalPickup } from './pickup_move.js';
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
    // An elbow is a hinge: note, in the upper arm's own frame, the one way the forearm folds (forward).
    for (const S of ['l', 'r']) {
        const up = mapped[S + 'UpperArm'], fore = mapped[S + 'ForeArm'];
        if (!up || !fore || !bindAxes[S + 'UpperArm']) continue;
        const along = fore.getWorldPosition(_pB).sub(up.getWorldPosition(_pA)).normalize();
        bindAxes[S + 'UpperArm'].hinge = fwdWorld.clone().addScaledVector(along, -fwdWorld.dot(along)).normalize()
            .applyQuaternion(up.getWorldQuaternion(_invParentQ).invert());
    }

    // Ankles: the body's own axes seen from the shin, and how high the ball of the foot stands.
    for (const S of ['l', 'r']) {
        const shin = mapped[S + 'Leg'], foot = mapped[S + 'Foot'];
        const toe = foot?.children.find((child) => child.isBone);
        if (!shin || !toe || !bindAxes[S + 'Leg']) continue;
        const toShin = shin.getWorldQuaternion(new THREE.Quaternion()).invert();
        bindAxes[S + 'Leg'].ankle = [rightWorld, new THREE.Vector3(0, 1, 0), fwdWorld].map((a) => a.clone().applyQuaternion(toShin).normalize());
        bindAxes[S + 'Leg'].toeHeight = toe.getWorldPosition(_pB).y - model.getWorldPosition(_pA).y;
    }

    // Knees fold the other way from elbows: the shin only goes back.
    for (const S of ['l', 'r']) {
        const thigh = mapped[S + 'UpLeg'], shin = mapped[S + 'Leg'], foot = mapped[S + 'Foot'];
        if (!thigh || !shin || !foot || !bindAxes[S + 'UpLeg']) continue;
        const along = shin.getWorldPosition(_pB).sub(thigh.getWorldPosition(_pA)).normalize();
        bindAxes[S + 'UpLeg'].hinge = fwdWorld.clone().negate().addScaledVector(along, fwdWorld.dot(along)).normalize()
            .applyQuaternion(thigh.getWorldQuaternion(_invParentQ).invert());
        bindAxes[S + 'UpLeg'].ankleHeight = foot.getWorldPosition(_pB).y - model.getWorldPosition(_pA).y;
    }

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
    const depth = (bone) => { let d = 0; for (let n = bone; n && n !== model; n = n.parent) d++; return d; };
    const torso = boneList.filter((bn) => /spine|chest|waist|abdomen|thorax/i.test(bn.name)).sort((x, y) => depth(x) - depth(y));
    if (torso.length >= 2) { mapped.spine = torso[0]; mapped.chest = torso[torso.length - 1]; }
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
    glbState.biped = null;
    glbState.grips = null;
    glbState.torso = null;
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
    // how the head sits when the figure stands facing +Z, taken while the model is still in its bind pose
    model.updateMatrixWorld(true);
    glbState.headRest = glbState.bones?.head ? glbState.bones.head.getWorldQuaternion(new THREE.Quaternion()) : null;
    glbState.bindAxes = rigMap ? rigMap.bindAxes : null;
    if (savedMeta?.boneMapping) {
        const customMap = applyBoneMappingByNames(THREE, glbState, savedMeta.boneMapping);
        if (customMap) rigMap = customMap;
    }
    if (savedMeta?.glbOffsets) {
        Object.assign(glbState.offsets, savedMeta.glbOffsets);
    }

    // Size and centre in the holder's own space: the player is rarely at the world origin.
    const holder = glbState.root;
    const held = holder ? { p: holder.position.clone(), q: holder.quaternion.clone(), s: holder.scale.clone() } : null;
    if (holder) {
        holder.position.set(0, 0, 0);
        holder.quaternion.identity();
        holder.scale.set(1, 1, 1);
        holder.updateMatrixWorld(true);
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
        // Stand bipeds on the lowest point of the mesh: ankle height differs a lot between models
        const sole = glbState.isQuadruped ? NaN : new THREE.Box3().setFromObject(model).min.y;
        const ankleUp = minFootY - sole;
        const trusted = ankleUp > 0.02 && ankleUp < 0.22 * normTarget;
        model.position.set(-hipP.x, trusted ? -sole : -minFootY + 0.055, -hipP.z);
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

    if (holder) {
        holder.position.copy(held.p);
        holder.quaternion.copy(held.q);
        holder.scale.copy(held.s);
        holder.updateMatrixWorld(true);
    }

    model.updateMatrixWorld(true);
    const rootInv = glbState.root ? glbState.root.getWorldQuaternion(new THREE.Quaternion()).invert() : new THREE.Quaternion();
    glbState.footRest = {};
    glbState.toeYaw = {};
    glbState.toeRest = {};
    ['lFoot', 'rFoot'].forEach((slot) => {
        const bone = glbState.bones?.[slot];
        if (bone) glbState.footRest[slot] = rootInv.clone().multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
            const toe = bone && bone.children.find((child) => child.isBone);
            if (toe) {
                const d = toe.getWorldPosition(new THREE.Vector3()).sub(bone.getWorldPosition(new THREE.Vector3())).applyQuaternion(rootInv);
                glbState.toeYaw[slot] = Math.atan2(d.x, d.z);
                glbState.toeRest[slot] = { local: toe.quaternion.clone(), world: rootInv.clone().multiply(toe.getWorldQuaternion(new THREE.Quaternion())) };
            }
    });

    glbState.biped = null;
    if (glbState.bones && !glbState.isQuadruped && glbState.root) {
        glbState.biped = measureBiped(THREE, glbState);
        cleanArmWeights(THREE, model, glbState.bones);
        glbState.grips = buildGripHands(THREE, model, glbState.bones);
        glbState.torso = measureTorso(THREE, model, glbState.bones);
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

// Point each limb bone the same way the matching studio-rig segment points, in world space.
// Works from any rest pose (T or A) and needs no per-axis sign assumptions.
function aimBone(THREE, bone, child, bindQuat, dirWorld) {
    if (!bone || !child || !bindQuat) return;
    bone.quaternion.copy(bindQuat);
    bone.updateWorldMatrix(true, true);
    const from = bone.getWorldPosition(new THREE.Vector3());
    const cur = child.getWorldPosition(new THREE.Vector3()).sub(from).normalize();
    const delta = new THREE.Quaternion().setFromUnitVectors(cur, dirWorld);
    const parentQ = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.premultiply(parentQ).premultiply(delta).premultiply(parentQ.clone().invert()).normalize();
    bone.updateWorldMatrix(false, true);
}

function aimLimbs(THREE, glbState, rig) {
    const b = glbState.bones, bp = glbState.bindPose, off = glbState.offsets;
    const bodyQ = glbState.root.getWorldQuaternion(new THREE.Quaternion());
    const side = new THREE.Vector3(1, 0, 0).applyQuaternion(bodyQ);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(bodyQ);
    const dirOf = (node, pitch = 0, roll = 0, yaw = 0) => {
        const d = new THREE.Vector3(0, -1, 0).applyQuaternion(node.getWorldQuaternion(new THREE.Quaternion()));
        if (off.invertPitch) d.addScaledVector(fwd, -2 * d.dot(fwd));
        return d.applyAxisAngle(side, pitch).applyAxisAngle(fwd, roll).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).normalize();
    };
    const limb = (upper, lower, end, nodeA, nodeB, a, bend) => {
        if (!nodeA || !nodeB) return;
        aimBone(THREE, b[upper], b[lower], bp[upper]?.quat, dirOf(nodeA, a[0], a[1], a[2]));
        aimBone(THREE, b[lower], b[end], bp[lower]?.quat, dirOf(nodeB, a[0] + bend, a[1], a[2]));
    };
    limb('lUpLeg', 'lLeg', 'lFoot', rig.lHip, rig.lShin, [off.legPitch, off.legRoll, 0], off.knee);
    limb('rUpLeg', 'rLeg', 'rFoot', rig.rHip, rig.rShin, [off.legPitch, -off.legRoll, 0], off.knee);
    limb('lUpperArm', 'lForeArm', 'lHand', rig.leftArm?.shoulder, rig.leftArm?.elbow, [off.lArmPitch, off.lArmDrop, off.lArmYaw], -off.lElbow);
    limb('rUpperArm', 'rForeArm', 'rHand', rig.rightArm?.shoulder, rig.rightArm?.elbow, [off.rArmPitch, -off.rArmDrop, off.rArmYaw], -off.rElbow);
    // feet follow the studio rig's planted feet
    [['lFoot', rig.lFoot], ['rFoot', rig.rFoot]].forEach(([slot, node]) => {
        const bone = b[slot];
        if (!bone || !node || !glbState.footRest?.[slot]) return;
        const want = node.getWorldQuaternion(new THREE.Quaternion()).multiply(glbState.footRest[slot]);
        bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(want)).normalize();
        bone.updateWorldMatrix(false, true);
    });
}

// ---------------------------------------------------------------------------
// Biped body drive: the character follows the studio rig's pelvis, chest, head,
// arm directions and ankle positions. Legs are solved with two-bone IK against
// the character's own proportions, so feet stay on the ground.
// ---------------------------------------------------------------------------
const RIG_STAND_PELVIS = 0.94;   // studio rig pelvis height when standing
const RIG_ANKLE = 0.06;          // studio rig ankle height when planted

// Auto-riggers bind hip and thigh skin to the hands resting beside it, which drags
// sheets of skin along when the arms lift. Move that weight back to the body and
// smooth the result. Upper-arm blending around the shoulder is left as rigged.
export function cleanArmWeights(THREE, model, bones) {
    let fixed = 0;
    model.updateMatrixWorld(true);
    model.traverse((mesh) => {
        if (!mesh.isSkinnedMesh || mesh.userData.armWeightsCleaned || mesh.userData.dfeCleanWeights || !mesh.geometry.index) return;
        const list = mesh.skeleton.bones, idx = (bn) => list.indexOf(bn);
        const inv = mesh.skeleton.boneInverses;
        const bindPos = (bn) => idx(bn) < 0 ? null : new THREE.Vector3().setFromMatrixPosition(inv[idx(bn)].clone().invert());
        const J = {};
        ['hips', 'neck', 'lForeArm', 'lHand', 'rForeArm', 'rHand', 'lUpLeg', 'lLeg', 'rUpLeg', 'rLeg'].forEach((k) => { J[k] = bones[k] ? bindPos(bones[k]) : null; });
        if (Object.values(J).some((v) => !v)) return;
        mesh.userData.armWeightsCleaned = true;
        const pos = mesh.geometry.attributes.position, ji = mesh.geometry.attributes.skinIndex, wt = mesh.geometry.attributes.skinWeight;
        const index = mesh.geometry.index;
        const unit = J.neck.distanceTo(J.hips) / 0.45; // bind units per metre
        const up = J.neck.clone().sub(J.hips).normalize(), torso = J.neck.distanceTo(J.hips);

        // Weld the UV-seam duplicates so both sides of a seam always move together
        const weld = new Int32Array(pos.count), seen = new Map(), points = [], w = [];
        for (let i = 0; i < pos.count; i++) {
            const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.bindMatrix);
            const key = `${Math.round(v.x / unit * 2e4)},${Math.round(v.y / unit * 2e4)},${Math.round(v.z / unit * 2e4)}`;
            let id = seen.get(key);
            if (id === undefined) {
                id = points.length; seen.set(key, id); points.push(v); w.push(new Float32Array(list.length));
                for (let k = 0; k < 4; k++) w[id][ji.getComponent(i, k)] += wt.getComponent(i, k);
            }
            weld[i] = id;
        }
        const near = points.map(() => new Set());
        for (let i = 0; i < index.count; i += 3) {
            const t = [weld[index.getX(i)], weld[index.getX(i + 1)], weld[index.getX(i + 2)]];
            t.forEach((a, k) => { near[a].add(t[(k + 1) % 3]); near[a].add(t[(k + 2) % 3]); });
        }

        const line = new THREE.Line3(), q = new THREE.Vector3();
        const dist = (p, a, b) => { line.set(a, b); line.closestPointToPoint(p, true, q); return q.distanceTo(p); };
        const hipIdx = idx(bones.hips);
        const sides = ['l', 'r'].map((S) => {
            const el = J[S + 'ForeArm'], ha = J[S + 'Hand'];
            return {
                el, ha, tip: ha.clone().addScaledVector(ha.clone().sub(el), 0.7),
                fore: idx(bones[S + 'ForeArm']), hand: idx(bones[S + 'Hand']),
                upIdx: idx(bones[S + 'UpLeg']), up: J[S + 'UpLeg'], knee: J[S + 'Leg']
            };
        });
        const lowerArm = (row) => sides.reduce((sum, s) => sum + row[s.fore] + row[s.hand], 0);

        // 1. forearm and hand weight only belongs on the forearm and hand
        points.forEach((v, n) => {
            const row = w[n];
            sides.forEach((s) => {
                if (row[s.fore] + row[s.hand] <= 0) return;
                const outside = Math.min(dist(v, s.el, s.ha) - 0.062 * unit, dist(v, s.ha, s.tip) - 0.062 * unit);
                const keep = THREE.MathUtils.clamp(1 - outside / (0.035 * unit), 0, 1);
                if (keep >= 1) return;
                const to = dist(v, s.up, s.knee) < dist(v, J.hips, J.neck) ? s.upIdx : hipIdx;
                [s.fore, s.hand].forEach((b) => { row[to] += row[b] * (1 - keep); row[b] *= keep; });
                fixed++;
            });
        });

        // and the reverse: forearm skin that the rigger partly tied to the hips
        const bodyIds = ['hips', 'spine', 'chest', 'lUpLeg', 'lLeg', 'rUpLeg', 'rLeg'].map((k) => bones[k] ? idx(bones[k]) : -1).filter((b) => b >= 0);
        points.forEach((v, n) => {
            sides.forEach((s) => {
                if (dist(v, s.el, s.el.clone().lerp(s.ha, 0.8)) > 0.048 * unit) return;
                bodyIds.forEach((b) => { w[n][s.fore] += w[n][b]; w[n][b] = 0; });
            });
        });

        // 2. smooth everything below the armpit that is not part of the forearm or hand
        const soft = points.map((v, n) => lowerArm(w[n]) < 0.25 && v.clone().sub(J.hips).dot(up) < torso * 0.8);
        for (let pass = 0; pass < 14; pass++) {
            const next = w.map((row, n) => {
                if (!soft[n] || !near[n].size) return row;
                const out = new Float32Array(row.length);
                near[n].forEach((m) => { if (lowerArm(w[m]) < 0.25) for (let b = 0; b < out.length; b++) out[b] += w[m][b]; else for (let b = 0; b < out.length; b++) out[b] += row[b]; });
                for (let b = 0; b < out.length; b++) out[b] = 0.4 * row[b] + 0.6 * out[b] / near[n].size;
                return out;
            });
            for (let n = 0; n < w.length; n++) w[n] = next[n];
        }

        // 3. a fingertip glued to the thigh goes wholly to one side so the join can be cut
        const lowIds = new Set(['hips', 'lUpLeg', 'lLeg', 'rUpLeg', 'rLeg'].map((k) => idx(bones[k])));
        w.forEach((row) => {
            const hand = sides.reduce((sum, s) => sum + row[s.hand], 0);
            let leg = 0; lowIds.forEach((b) => { leg += row[b]; });
            if (hand <= 0.02 || leg <= 0.02) return;
            if (hand >= leg) lowIds.forEach((b) => { row[b] = 0; });
            else sides.forEach((s) => { row[s.hand] = 0; });
        });

        for (let i = 0; i < pos.count; i++) {
            const row = w[weld[i]];
            const top = Array.from(row.keys()).sort((a, b) => row[b] - row[a]).slice(0, 4);
            const sum = top.reduce((t, b) => t + row[b], 0) || 1;
            ji.setXYZW(i, ...top);
            wt.setXYZW(i, ...top.map((b) => row[b] / sum));
        }
        ji.needsUpdate = true; wt.needsUpdate = true;

        // 4. cut triangles that join a hand to the body, then sweep away the loose crumbs
        const kept = [];
        for (let i = 0; i < index.count; i += 3) {
            const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
            const low = t.map((v) => lowerArm(w[weld[v]]));
            const all = t.map((v) => lowerArm(w[weld[v]]) + w[weld[v]][idx(bones.lUpperArm)] + w[weld[v]][idx(bones.rUpperArm)]);
            if (Math.max(...low) - Math.min(...all) < 0.45) kept.push(...t);
        }
        const root = Int32Array.from({ length: points.length }, (_, n) => n);
        const find = (n) => { while (root[n] !== n) { root[n] = root[root[n]]; n = root[n]; } return n; };
        for (let i = 0; i < kept.length; i += 3) { root[find(weld[kept[i]])] = find(weld[kept[i + 1]]); root[find(weld[kept[i + 1]])] = find(weld[kept[i + 2]]); }
        const size = new Map();
        for (let i = 0; i < kept.length; i += 3) { const r = find(weld[kept[i]]); size.set(r, (size.get(r) || 0) + 1); }
        const solid = [];
        for (let i = 0; i < kept.length; i += 3) if (size.get(find(weld[kept[i]])) > 60) solid.push(kept[i], kept[i + 1], kept[i + 2]);
        if (solid.length < index.count) mesh.geometry.setIndex(solid);
        mesh.userData.weld = weld;
    });
    return fixed;
}

// The studio rig is slimmer than most characters, so hands and weapons placed for it can
// sink into the body. Measure the torso once, as elliptical slices riding on the bones.
export function measureTorso(THREE, model, bones) {
    let torso = null;
    model.updateMatrixWorld(true);
    model.traverse((mesh) => {
        if (torso || !mesh.isSkinnedMesh) return;
        const list = mesh.skeleton.bones, inv = mesh.skeleton.boneInverses;
        const idx = (k) => bones[k] ? list.indexOf(bones[k]) : -1;
        const bindPos = (k) => new THREE.Vector3().setFromMatrixPosition(inv[idx(k)].clone().invert());
        if (['hips', 'neck', 'head', 'lUpLeg', 'rUpLeg', 'lUpperArm', 'rUpperArm'].some((k) => idx(k) < 0)) return;
        const hips = bindPos('hips'), neck = bindPos('neck');
        const up = neck.clone().sub(hips).normalize();
        const side = bindPos('lUpperArm').sub(bindPos('rUpperArm')); side.addScaledVector(up, -side.dot(up)).normalize();
        const front = side.clone().cross(up).normalize();
        const height = neck.distanceTo(hips), unit = height / 0.45;
        const limbs = new Set(['lUpperArm', 'rUpperArm', 'lForeArm', 'rForeArm', 'lHand', 'rHand'].map(idx));
        const pos = mesh.geometry.attributes.position, ji = mesh.geometry.attributes.skinIndex, wt = mesh.geometry.attributes.skinWeight;
        const N = 12, low = -0.12 * unit, step = (height - low) / N;
        const slices = Array.from({ length: N }, () => ({ a: 0, f: 0, b: 0 }));
        const v = new THREE.Vector3(), rel = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
            let arm = 0;
            for (let k = 0; k < 4; k++) if (limbs.has(ji.getComponent(i, k))) arm += wt.getComponent(i, k);
            if (arm > 0.3) continue;
            v.fromBufferAttribute(pos, i).applyMatrix4(mesh.bindMatrix); rel.copy(v).sub(hips);
            const n = Math.floor((rel.dot(up) - low) / step);
            if (n < 0 || n >= N) continue;
            const x = Math.abs(rel.dot(side)), z = rel.dot(front);
            if (x > 0.22 * unit) continue;
            slices[n].a = Math.max(slices[n].a, x);
            if (z > 0) slices[n].f = Math.max(slices[n].f, z); else slices[n].b = Math.max(slices[n].b, -z);
        }
        const carriers = ['hips', 'spine', 'chest'].filter((k) => idx(k) >= 0)
            .map((k) => ({ bone: bones[k], inverse: inv[idx(k)], at: bindPos(k).sub(hips).dot(up) }));
        const headBone = { bone: bones.head, inverse: inv[idx('head')] };
        const headCentre = bindPos('head').addScaledVector(up, 0.11 * unit).addScaledVector(front, 0.02 * unit);
        torso = { hips, up, side, front, unit, low, step, slices, carriers, headBone, headCentre };
    });
    return torso;
}

// How far (and which way) a world point must move to sit `margin` metres outside the body.
export function torsoPush(THREE, glbState, world, margin) {
    const t = glbState.torso;
    if (!t) return null;
    const skin = (c) => new THREE.Matrix4().multiplyMatrices(c.bone.matrixWorld, c.inverse);
    const into = (m, p) => p.clone().applyMatrix4(m.clone().invert());
    const out = (m, from, to) => to.applyMatrix4(m).sub(from);
    const hm = skin(t.headBone), hp = into(hm, world);
    const away = hp.clone().sub(t.headCentre), r = (0.1 + margin) * t.unit;
    if (away.length() < r) return out(hm, world, t.headCentre.clone().addScaledVector(away.normalize(), r));
    let best = null;
    t.carriers.forEach((c, i) => {
        const m = skin(c), p = into(m, world), h = p.clone().sub(t.hips).dot(t.up);
        const lo = i === 0 ? t.low : c.at, hi = i === t.carriers.length - 1 ? t.low + t.step * t.slices.length : t.carriers[i + 1].at;
        if (h < lo || h >= hi) return;
        const slice = t.slices[Math.min(t.slices.length - 1, Math.max(0, Math.floor((h - t.low) / t.step)))];
        const rel = p.clone().sub(t.hips);
        const x = rel.dot(t.side), z = rel.dot(t.front);
        const a = slice.a + margin * t.unit, b = (z >= 0 ? slice.f : slice.b) + margin * t.unit;
        const k = Math.hypot(x / a, z / b);
        if (k >= 1 || slice.a <= 0) return;
        const scale = k > 1e-3 ? 1 / k : 0;
        const q = p.clone().addScaledVector(t.side, x * (scale - 1)).addScaledVector(t.front, scale ? z * (scale - 1) : b - z);
        const push = out(m, world, q);
        if (!best || push.length() > best.length()) best = push;
    });
    return best;
}

function weaponSamples(THREE, root) {
    if (!root.userData.span) {
        const box = new THREE.Box3(), toLocal = new THREE.Matrix4();
        root.updateMatrixWorld(true);
        toLocal.copy(root.matrixWorld).invert();
        root.traverse((n) => {
            if (!n.isMesh || !n.geometry.attributes.position) return;
            n.geometry.computeBoundingBox();
            box.union(n.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(toLocal, n.matrixWorld)));
        });
        if (box.isEmpty()) return [];
        root.userData.span = [box.min.z, box.max.z];
    }
    const [z0, z1] = root.userData.span;
    return Array.from({ length: 17 }, (_, i) => new THREE.Vector3(0, 0, z0 + (z1 - z0) * i / 16).applyQuaternion(root.quaternion));
}

// A scabbard rides on the belt: mouth just outside the left hip, running back, down and a
// little outward so it clears the legs. Returns how far the mouth moved from the rig's spot.
function wearScabbard(THREE, glbState, rig, state) {
    const t = glbState.torso, root = rig.offHandRoot;
    if (!t || !root?.visible || state.offHandType !== 'scabbard') { glbState.beltW = undefined; return null; }
    // while drawing, ease over to where the rig's draw animation expects it, and back after
    const want = state.combo?.active ? 0 : 1, step = (glbState.dt || 1 / 60) * 3;
    const w = glbState.beltW = glbState.beltW === undefined ? want : glbState.beltW + THREE.MathUtils.clamp(want - glbState.beltW, -step, step);
    if (want === 1 || !glbState.beltOffset) {
        const c = t.carriers[0];
        c.bone.updateWorldMatrix(true, false);
        const skin = new THREE.Matrix4().multiplyMatrices(c.bone.matrixWorld, c.inverse);
        const hipSlice = t.slices[Math.min(t.slices.length - 1, Math.max(0, Math.floor(-t.low / t.step)))];
        const mouth = t.hips.clone().addScaledVector(t.side, hipSlice.a + 0.035 * t.unit)
            .addScaledVector(t.up, 0.05 * t.unit).addScaledVector(t.front, 0.07 * t.unit).applyMatrix4(skin);
        const fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
        const left = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
        // flatten rather than let the end drag on the ground in a deep crouch
        const drop = THREE.MathUtils.clamp((mouth.y - (glbState.groundY ?? 0) - 0.14) / 0.85, 0.1, 0.58);
        const along = fwd.multiplyScalar(-Math.sqrt(1 - drop * drop)).addScaledVector(left, 0.2);
        along.y -= drop;
        along.normalize();
        const x = new THREE.Vector3(0, 1, 0).cross(along).normalize(), y = along.clone().cross(x);
        glbState.beltOffset = mouth.sub(root.position);
        glbState.beltQuat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, along));
    }
    const moved = glbState.beltOffset.clone().multiplyScalar(w);
    root.position.add(moved);
    root.quaternion.slerp(glbState.beltQuat, w);
    root.updateMatrixWorld(true);
    if (state.swordIsSheathed && rig.oneHandWeaponRoot) {
        rig.oneHandWeaponRoot.position.set(0, 0, -0.102).applyQuaternion(root.quaternion).add(root.position);
        rig.oneHandWeaponRoot.quaternion.copy(root.quaternion);
        rig.oneHandWeaponRoot.updateMatrixWorld(true);
    }
    return moved;
}

// One shift for the whole grip (both hands and the weapon), so they stay together.
function weaponClearance(THREE, glbState, rig) {
    // weapons are placed from the studio rig, so raise them with a character who stands taller on its feet
    const lift = Math.max(0, (glbState.biped?.ankle ?? 0.055) - 0.055);
    const shift = new THREE.Vector3(0, lift, 0);
    const root = rig.twoHandWeaponRoot?.visible ? rig.twoHandWeaponRoot : (rig.oneHandWeaponRoot?.visible ? rig.oneHandWeaponRoot : null);
    if (!root) return { shift, root };
    const rHand = rig.rightArm.hand.getWorldPosition(new THREE.Vector3());
    const lHand = rig.leftArm.hand.getWorldPosition(new THREE.Vector3());
    const two = root === rig.twoHandWeaponRoot;
    const origin = two ? root.position.clone() : rHand;
    const points = weaponSamples(THREE, root).map((v) => ({ p: v.add(origin), margin: 0.025 }));
    // a weapon resting its tip on the ground stays there
    if (Math.min(...points.map(({ p }) => p.y)) - (glbState.groundY ?? 0) < 0.12) shift.y = 0;
    points.push({ p: rHand, margin: 0.06 });
    if (lHand.distanceTo(rHand) < 0.42) points.push({ p: lHand, margin: 0.06 });
    for (let pass = 0; pass < 6; pass++) {
        let worst = null;
        points.forEach(({ p, margin }) => {
            const push = torsoPush(THREE, glbState, p.clone().add(shift), margin);
            if (push && (!worst || push.length() > worst.length())) worst = push;
        });
        if (!worst || worst.length() < 0.004) break;
        shift.add(worst);
    }
    shift.clampLength(0, 0.35);
    return { shift, root: two ? root : null };
}

// The thumb is the piece of the hand that comes away on its own beyond the palm.
function findThumb(mesh, hand, cut) {
    const index = mesh.geometry.index?.array;
    if (!index) return null;
    const weld = new Map(), rep = new Map(), parent = new Map();
    hand.forEach((v) => {
        if (v.t <= cut) return;
        const key = `${Math.round(v.p.x * 2e4)},${Math.round(v.p.y * 2e4)},${Math.round(v.p.z * 2e4)}`;
        if (!weld.has(key)) weld.set(key, v.i);
        rep.set(v.i, weld.get(key));
        parent.set(weld.get(key), weld.get(key));
    });
    const root = (a) => { while (parent.get(a) !== a) { parent.set(a, parent.get(parent.get(a))); a = parent.get(a); } return a; };
    for (let f = 0; f < index.length; f += 3) {
        const tri = [index[f], index[f + 1], index[f + 2]].map((i) => rep.get(i)).filter((i) => i !== undefined);
        for (let k = 1; k < tri.length; k++) parent.set(root(tri[k]), root(tri[0]));
    }
    const parts = new Map();
    hand.forEach((v) => {
        if (!rep.has(v.i)) return;
        const r = root(rep.get(v.i));
        if (!parts.has(r)) parts.set(r, []);
        parts.get(r).push(v);
    });
    const sorted = [...parts.values()].filter((c) => c.length > 10).sort((x, y) => y.length - x.length);
    return sorted.length > 1 ? { fingers: sorted[0], thumb: sorted[1] } : null;
}

// Which way the palm faces: the thin direction of the hand, signed toward the thumb and the
// curl of the resting fingers. Rigs rest their hands every which way, so don't assume.
function palmNormal(THREE, mesh, hand, d, fallback, scale) {
    const across = d.clone().cross(fallback).normalize();
    const palm = hand.filter((v) => v.t > 0.02 * scale && v.t < 0.075 * scale);
    if (palm.length < 12) return fallback;
    const mean = (list) => list.reduce((sum, v) => sum.add(v.rel), new THREE.Vector3()).divideScalar(list.length);
    const mid = mean(palm);
    let xx = 0, yy = 0, xy = 0;
    palm.forEach((v) => {
        const r = v.rel.clone().sub(mid), x = r.dot(fallback), y = r.dot(across);
        xx += x * x; yy += y * y; xy += x * y;
    });
    const wide = 0.5 * Math.atan2(2 * xy, xx - yy); // the broad axis of the palm
    const m = fallback.clone().multiplyScalar(-Math.sin(wide)).addScaledVector(across, Math.cos(wide));
    const parts = findThumb(mesh, hand, 0.097 * scale);
    const tips = hand.filter((v) => v.t > 0.14 * scale);
    let lean = tips.length ? mean(tips).sub(mid).dot(m) : 0;
    if (parts) lean += mean(parts.thumb).sub(mid).dot(m);
    if (Math.abs(lean) < 0.006 * scale) lean = m.dot(fallback);
    return lean < 0 ? m.negate() : m;
}

// Bend the fingers at three joints, each pivoting inside the finger itself, so a hand that
// already rests half curled closes further without folding through itself.
function curlFingers(THREE, mesh, hand, { wrist, d, n, scale, amount: much = 1 }) {
    const axis = d.clone().cross(n).normalize();
    const lateral = (v) => v.rel.dot(axis);
    const parts = findThumb(mesh, hand, 0.097 * scale);
    let isThumb = () => false;
    if (parts) {
        const mean = (list) => list.reduce((sum, v) => sum.add(v.rel), new THREE.Vector3()).divideScalar(list.length);
        const across = mean(parts.thumb).sub(mean(parts.fingers));
        across.addScaledVector(d, -across.dot(d));
        const gap = across.length();
        across.normalize();
        const edge = mean(parts.fingers).dot(across) + gap * 0.55;
        isThumb = (v) => v.t < 0.14 * scale && v.rel.dot(across) > edge;
    }
    const fingers = hand.filter((v) => !isThumb(v));
    // a hand that rests flat has further to close than one already half curled
    const meanAt = (lo, hi) => {
        const list = fingers.filter((v) => v.t >= lo * scale && v.t < hi * scale);
        return list.length ? list.reduce((sum, v) => sum.add(v.rel), new THREE.Vector3()).divideScalar(list.length) : null;
    };
    const mid = meanAt(0.103, 0.121), end = meanAt(0.155, 1);
    const reach = mid && end ? end.sub(mid) : null;
    const rest = reach ? Math.atan2(reach.dot(n), reach.dot(d)) : 0.8;
    const more = 1 + 0.45 * (1 - THREE.MathUtils.smoothstep(rest, 0.15, 0.45));
    const joints = [[0.076, 0.55], [0.112, 0.85], [0.142, 0.52]].map(([at, angle]) => {
        const t = at * scale;
        const slice = fingers.filter((v) => Math.abs(v.t - t) < 0.009 * scale);
        if (!slice.length) return null;
        // one pivot per quarter of the hand's width, blended between them
        const lo = Math.min(...slice.map(lateral)), hi = Math.max(...slice.map(lateral)), width = (hi - lo) / 4 || 1;
        const pivots = [0, 1, 2, 3].map((k) => {
            const own = slice.filter((v) => Math.min(3, Math.floor((lateral(v) - lo) / width)) === k);
            const list = own.length ? own : slice;
            return list.reduce((sum, v) => sum.add(v.p), new THREE.Vector3()).divideScalar(list.length);
        });
        return { t, angle, pivot: (x) => {
            const u = THREE.MathUtils.clamp((x - lo) / width - 0.5, 0, 3), k = Math.min(2, Math.floor(u));
            return pivots[k].clone().lerp(pivots[k + 1], u - k);
        } };
    }).filter(Boolean);
    const out = [];
    fingers.forEach((v) => {
        const p = v.p.clone(), x = lateral(v);
        let moved = false;
        // tip joint first, then the ones nearer the palm carry it round
        for (let j = joints.length - 1; j >= 0; j--) {
            const { t, angle, pivot } = joints[j];
            const amount = THREE.MathUtils.smoothstep(v.t, t - 0.01 * scale, t + 0.01 * scale);
            if (amount <= 0) continue;
            const at = pivot(x);
            p.sub(at).applyAxisAngle(axis, angle * more * much * amount).add(at);
            moved = true;
        }
        if (moved) out.push({ i: v.i, p });
    });
    return out;
}

// Auto-rigged characters have no finger bones. Build a second, fist-shaped copy of each
// hand by rolling the fingers round the grip, and record where the grip sits.
export function buildGripHands(THREE, model, bones) {
    const grips = { meshes: [], centre: {}, thumb: {} };
    model.updateMatrixWorld(true);
    model.traverse((mesh) => {
        if (!mesh.isSkinnedMesh) return;
        const list = mesh.skeleton.bones, inv = mesh.skeleton.boneInverses;
        const bindPos = (bn) => new THREE.Vector3().setFromMatrixPosition(inv[list.indexOf(bn)].clone().invert());
        if (['lHand', 'rHand', 'lForeArm', 'rForeArm', 'hips'].some((k) => !bones[k] || list.indexOf(bones[k]) < 0)) return;
        // characters cloned from one model share its geometry; curl a copy, never the shared one
        mesh.geometry = mesh.geometry.clone();
        const pos = mesh.geometry.attributes.position, ji = mesh.geometry.attributes.skinIndex, wt = mesh.geometry.attributes.skinWeight;
        const open = Float32Array.from({ length: pos.count * 3 }, (_, i) => pos.getComponent(Math.floor(i / 3), i % 3));
        const closed = open.slice(), rest = open.slice(), run = open.slice(), side = new Uint8Array(pos.count);
        const unbind = mesh.bindMatrix.clone().invert(), hips = bindPos(bones.hips), v = new THREE.Vector3();
        const bindScale = bindPos(bones.lHand).distanceTo(bindPos(bones.lForeArm)) / 0.25; // forearm ~0.25 m
        let sure = null; // a palm direction read from a thumb, to mirror onto a hand whose thumb can't be picked out
        ['r', 'l'].forEach((S) => {
            const id = list.indexOf(bones[S + 'Hand']), wrist = bindPos(bones[S + 'Hand']);
            const d = wrist.clone().sub(bindPos(bones[S + 'ForeArm'])).normalize();
            const n = hips.clone().sub(wrist).setY(0).normalize(); // palms face the body at rest
            n.addScaledVector(d, -n.dot(d)).normalize();
            const hand = [];
            for (let i = 0; i < pos.count; i++) {
                let w = 0;
                for (let k = 0; k < 4; k++) if (ji.getComponent(i, k) === id) w += wt.getComponent(i, k);
                if (w < 0.6) continue;
                const p = new THREE.Vector3().fromArray(open, i * 3).applyMatrix4(mesh.bindMatrix);
                const rel = p.clone().sub(wrist);
                hand.push({ i, p, t: rel.dot(d), rel });
            }
            let palm = palmNormal(THREE, mesh, hand, d, n, bindScale);
            // the shape of a flat hand can't tell palm from back, but which side the thumb is on can
            const parts = findThumb(mesh, hand, 0.097 * bindScale);
            if (parts) {
                const mean = (list) => list.reduce((sum, v) => sum.add(v.rel), new THREE.Vector3()).divideScalar(list.length);
                const side = mean(parts.thumb).sub(mean(parts.fingers));
                side.addScaledVector(d, -side.dot(d));
                const faces = S === 'r' ? side.clone().cross(d) : d.clone().cross(side);
                if (faces.dot(palm) < 0) palm = palm.clone().negate();
                sure = palm;
            } else if (sure) {
                const across = bindPos(bones.lHand).sub(bindPos(bones.rHand)).setY(0).normalize();
                if (sure.clone().addScaledVector(across, -2 * sure.dot(across)).dot(palm) < 0) palm = palm.clone().negate();
            }
            const centre = wrist.clone().addScaledVector(d, 0.085 * bindScale).addScaledVector(palm, 0.026 * bindScale);
            grips.centre[S] = centre.clone().applyMatrix4(inv[id]); // in the hand bone's own space
            const thumb = S === 'r' ? d.clone().cross(palm) : palm.clone().cross(d); // palms face in at rest
            grips.thumb[S] = thumb.normalize().add(centre).applyMatrix4(inv[id]).sub(grips.centre[S]).normalize();
            // the fist, a relaxed curl for standing and walking, and a loose fist for running
            [[closed, 1], [rest, 0.3], [run, 0.62]].forEach(([shape, amount]) => {
                curlFingers(THREE, mesh, hand, { wrist, d, n: palm, scale: bindScale, amount }).forEach(({ i, p }) => {
                    p.applyMatrix4(unbind).toArray(shape, i * 3);
                    side[i] = S === 'l' ? 1 : 2;
                });
            });
        });
        grips.meshes.push({ mesh, open, closed, rest, run, side, shut: '' });
    });
    return grips.meshes.length ? grips : null;
}

function setGrip(glbState, shutL, shutR, running) {
    glbState.grips?.meshes.forEach((g) => {
        const want = `${shutL}${shutR}${running}`;
        if (g.shut === want) return;
        g.shut = want;
        const pos = g.mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const left = g.side[i] === 1, src = (left ? shutL : shutR) ? g.closed : (running ? g.run : g.rest);
            pos.setXYZ(i, src[i * 3], src[i * 3 + 1], src[i * 3 + 2]);
        }
        pos.needsUpdate = true;
        const nrm = g.mesh.geometry.attributes.normal;
        if (nrm) {
            // read point by point: in some model files the directions share one buffer with positions and texture coordinates
            g.baseNormals ||= Float32Array.from({ length: nrm.count * 3 }, (_, i) => nrm.getComponent((i / 3) | 0, i % 3));
            g.mesh.geometry.computeVertexNormals();
            const fresh = g.mesh.geometry.attributes.normal;
            // smooth across vertices split by the texture layout, so curled knuckles don't facet
            if (!g.seams) {
                const at = new Map();
                for (let i = 0; i < pos.count; i++) {
                    if (!g.side[i]) continue;
                    const key = `${Math.round(g.open[i * 3] * 2e4)},${Math.round(g.open[i * 3 + 1] * 2e4)},${Math.round(g.open[i * 3 + 2] * 2e4)}`;
                    if (!at.has(key)) at.set(key, []);
                    at.get(key).push(i);
                }
                g.seams = [...at.values()].filter((list) => list.length > 1);
            }
            g.seams.forEach((list) => {
                const sum = [0, 0, 0];
                list.forEach((i) => { sum[0] += fresh.getX(i); sum[1] += fresh.getY(i); sum[2] += fresh.getZ(i); });
                const len = Math.hypot(...sum) || 1;
                list.forEach((i) => fresh.setXYZ(i, sum[0] / len, sum[1] / len, sum[2] / len));
            });
            // recomputed normals break along UV seams, so keep the originals everywhere but the fists
            for (let i = 0; i < pos.count; i++) {
                if (!g.side[i]) fresh.setXYZ(i, g.baseNormals[i * 3], g.baseNormals[i * 3 + 1], g.baseNormals[i * 3 + 2]);
            }
            fresh.needsUpdate = true;
        }
    });
}

// Roll forearm and hand together until the palm faces in, the way arms swing: thumb forward when the
// arm hangs, up when the elbow is bent. "out" points away from the body on this side.
function turnThumb(THREE, glbState, S, out, weight) {
    const hand = glbState.bones[S + 'Hand'], fore = glbState.bones[S + 'ForeArm'];
    if (!glbState.grips?.thumb[S] || !hand || !fore || weight <= 0.001) return;
    const along = hand.getWorldPosition(new THREE.Vector3()).sub(fore.getWorldPosition(new THREE.Vector3())).normalize();
    const thumb = glbState.grips.thumb[S].clone().applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion()));
    const a = thumb.addScaledVector(along, -thumb.dot(along));
    const b = along.clone().cross(out).multiplyScalar(S === 'l' ? 1 : -1);
    if (a.lengthSq() < 0.01 || b.lengthSq() < 0.01) return;
    // carry on from last frame's angle, so a half-turn can't flip from one side to the other
    let angle = Math.atan2(a.clone().cross(b).dot(along), a.dot(b));
    const key = 'roll' + S, last = glbState[key];
    if (last !== undefined) angle += Math.PI * 2 * Math.round((last - angle) / (Math.PI * 2));
    if (Math.abs(angle) > 3.6) angle -= Math.PI * 2 * Math.sign(angle);
    glbState[key] = angle;
    const roll = THREE.MathUtils.clamp(angle, -2.6, 2.6) * weight;
    rotateWorld(THREE, fore, new THREE.Quaternion().setFromAxisAngle(along, roll * 0.5));
    rotateWorld(THREE, hand, new THREE.Quaternion().setFromAxisAngle(along, roll * 0.5));
}

// Turn a fist so the hilt runs through it, thumb toward the blade. The forearm takes half the twist.
function wrapHilt(THREE, glbState, S, axis, weight = 1) {
    const hand = glbState.bones[S + 'Hand'], fore = glbState.bones[S + 'ForeArm'];
    if (!glbState.grips?.thumb[S] || !hand || !fore) return;
    const wrist = () => hand.getWorldPosition(new THREE.Vector3());
    const thumb = () => glbState.grips.thumb[S].clone().applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion())).normalize();
    const along = wrist().sub(fore.getWorldPosition(new THREE.Vector3())).normalize();
    const a = thumb().addScaledVector(along, -thumb().dot(along)), b = axis.clone().addScaledVector(along, -axis.dot(along));
    if (a.lengthSq() > 0.01 && b.lengthSq() > 0.01) {
        const roll = Math.atan2(a.clone().cross(b).dot(along), a.dot(b));
        const twist = THREE.MathUtils.clamp(roll, -1.9, 1.9) * Math.min(1, b.length() * 1.6) * weight;
        rotateWorld(THREE, fore, new THREE.Quaternion().setFromAxisAngle(along, twist * 0.5));
        rotateWorld(THREE, hand, new THREE.Quaternion().setFromAxisAngle(along, twist * 0.5));
    }
    // a hilt lies slantwise across the palm, not square to the arm: where the shaft runs on with the forearm the
    // thumb stays off it by that much, so the wrist doesn't have to kink to point the weapon
    const off = axis.angleTo(along), slant = Math.min(0.45, Math.max(0, Math.PI / 2 - off));
    const turnOff = along.clone().cross(axis);
    const lie = turnOff.lengthSq() > 1e-4 ? axis.clone().applyAxisAngle(turnOff.normalize(), slant) : axis;
    const t = thumb(), tilt = new THREE.Quaternion().setFromUnitVectors(t, lie);
    const angle = 2 * Math.acos(Math.min(1, Math.abs(tilt.w)));
    rotateWorld(THREE, hand, new THREE.Quaternion().slerp(tilt, (angle > 0.8 ? 0.8 / angle : 1) * weight));
}

// World position of the middle of the fist (the wrist if the character has no hand mesh).
function gripPoint(THREE, glbState, S) {
    const hand = glbState.bones[S + 'Hand'];
    if (!hand) return null;
    const local = glbState.grips?.centre[S];
    return local ? local.clone().applyMatrix4(hand.matrixWorld) : hand.getWorldPosition(new THREE.Vector3());
}

// Measure the character once, in the holder's own space.
function measureBiped(THREE, glbState) {
    const b = glbState.bones;
    if (!b.hips || !b.lUpLeg || !b.lLeg || !b.lFoot || !b.rUpLeg || !b.rLeg || !b.rFoot) return null;
    const at = (bn) => glbState.root.worldToLocal(bn.getWorldPosition(new THREE.Vector3()));
    glbState.root.updateMatrixWorld(true);
    const hips = at(b.hips), lu = at(b.lUpLeg), lk = at(b.lLeg), lf = at(b.lFoot), ru = at(b.rUpLeg), rf = at(b.rFoot);
    const thigh = lu.distanceTo(lk), shin = lk.distanceTo(lf), ankle = Math.min(lf.y, rf.y);
    const socketDrop = hips.y - (lu.y + ru.y) / 2;
    return { thigh, shin, ankle, standHips: ankle + (thigh + shin) * 0.993 + socketDrop };
}

function rotateWorld(THREE, bone, dq) {
    const parentQ = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.premultiply(parentQ).premultiply(dq).premultiply(parentQ.invert()).normalize();
    bone.updateWorldMatrix(false, true);
}

function driveBiped(THREE, glbState, rig, gripHands, state) {
    const b = glbState.bones, bp = glbState.bindPose, off = glbState.offsets, m = glbState.biped, root = glbState.root;
    const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), ID = () => new THREE.Quaternion();
    const wp = (n) => n.getWorldPosition(V()), wq = (n) => n.getWorldQuaternion(Q());
    rig.pelvis.updateWorldMatrix(true, true);
    Object.entries(bp).forEach(([slot, p]) => { if (b[slot]) { b[slot].quaternion.copy(p.quat); b[slot].position.copy(p.pos); } });

    // Body frame and hip placement
    const bodyQ = wq(rig.pelvis);
    const up = V().set(0, 1, 0).applyQuaternion(bodyQ), side = V().set(1, 0, 0).applyQuaternion(bodyQ), fwd = V().set(0, 0, 1).applyQuaternion(bodyQ);
    root.quaternion.copy(bodyQ);
    if (root.parent) root.quaternion.premultiply(wq(root.parent).invert());
    root.position.set(0, 0, 0);
    root.updateWorldMatrix(true, true);
    const pelvis = wp(rig.pelvis);
    const legRatio = (m.thigh + m.shin) / 0.9;
    const hipsTarget = pelvis.clone().addScaledVector(up, m.standHips - RIG_STAND_PELVIS);
    const rigFeet = [wp(rig.lFoot), wp(rig.rFoot)];
    const low = Math.min(rigFeet[0].y, rigFeet[1].y);
    // shorter or longer legs crouch by the same proportion
    if (up.y > 0.7 && pelvis.y - low < RIG_STAND_PELVIS) hipsTarget.y -= (RIG_STAND_PELVIS - (pelvis.y - low + RIG_ANKLE)) * (legRatio - 1);
    // bending to pick something up: go lower so the hand gets down to the item
    hipsTarget.y -= glbState.pickupDrop || 0;
    const placeRoot = () => {
        root.updateWorldMatrix(true, true);
        const delta = hipsTarget.clone().sub(wp(b.hips));
        const world = wp(root).add(delta);
        root.position.copy(root.parent ? root.parent.worldToLocal(world) : world);
        root.updateWorldMatrix(true, true);
    };
    placeRoot();

    // Spine and head follow the rig's chest and head orientation relative to the pelvis
    const rel = (node) => bodyQ.clone().multiply(bodyQ.clone().invert().multiply(wq(node))).multiply(bodyQ.clone().invert());
    if (rig.chest) {
        const d = rel(rig.chest);
        if (b.spine && b.chest) { rotateWorld(THREE, b.spine, ID().slerp(d, 0.5)); rotateWorld(THREE, b.chest, ID().slerp(d, 0.5)); }
        else if (b.spine || b.chest) rotateWorld(THREE, b.spine || b.chest, d);
        if (rig.head && b.head) {
            const extra = rel(rig.head).multiply(d.clone().invert());
            if (b.neck) { rotateWorld(THREE, b.neck, ID().slerp(extra, 0.45)); rotateWorld(THREE, b.head, ID().slerp(extra, 0.55)); }
            else rotateWorld(THREE, b.head, extra);
        }
    }

    // ordinary walking and running, with nothing else asking for the arms
    const striding = state.jumpPhase === 'NONE' && !state.combo?.active && !state.dodge?.active && !state.wallRun?.active
        && !state.vault?.active && !state.parkour?.active && !state.pickup?.active && !state.parry?.active;
    const swingPhase = Math.cos(state.gearAngle - 0.16); // +1: left arm fully forward
    const running = striding ? (glbState.runBlend || 0) : 0;
    const atRest = striding && rig.leftArm.hand && rig.offHandRoot?.visible
        && wp(rig.leftArm.hand).distanceTo(wp(rig.offHandRoot)) < 0.15;
    const sayaWant = striding && state.swordIsSheathed && state.offHandType === 'scabbard' && rig.offHandRoot?.visible
        ? Math.max(running, atRest ? 1 - running : 0) : 0;
    // ease the hand on and off the scabbard rather than snapping it there
    const sayaStep = (glbState.dt || 1 / 60) * 3.5;
    const sayaHold = glbState.sayaW = !striding || !state.swordIsSheathed ? 0
        : (glbState.sayaW || 0) + THREE.MathUtils.clamp(sayaWant - (glbState.sayaW || 0), -sayaStep, sayaStep);
    if (running > 0.001) {
        // the lean belongs to the whole trunk: open the rounded upper back, keep the head up
        const pitch = up.clone().cross(V().set(Math.sin(state.yaw), 0, Math.cos(state.yaw))).normalize();
        [[b.spine, 0.17], [b.chest, -0.14], [b.neck, -0.14], [b.head, -0.05]].forEach(([bone, angle]) => {
            if (bone) rotateWorld(THREE, bone, Q().setFromAxisAngle(pitch, angle * running));
        });
    }
    if (striding) {
        // Nothing is held rigid: shoulders counter the hips, the trunk sways over the standing
        // leg, the head trails the chest, leads into turns and drifts when she stands.
        const dt = glbState.dt || 1 / 60, ease = (key, want, rate) => (glbState[key] = (glbState[key] || 0) + (want - (glbState[key] || 0)) * Math.min(1, dt * rate));
        const clock = glbState.clock = (glbState.clock || 0) + dt;
        const moving = ease('moveW', THREE.MathUtils.clamp((state.vel?.length() || 0) / 1.4, 0, 1), 6);
        const still = 1 - moving;
        const yawStep = Math.atan2(Math.sin(state.yaw - (glbState.lastYaw ?? state.yaw)), Math.cos(state.yaw - (glbState.lastYaw ?? state.yaw)));
        glbState.lastYaw = state.yaw;
        const lead = ease('lookYaw', THREE.MathUtils.clamp(yawStep / dt * 0.16, -0.45, 0.45), 7);
        const armed = gripHands && !state.swordIsSheathed;
        const loose = (armed ? 0.8 : 1) * (state.isCrouching ? 0.5 : 1);
        const lag = Math.cos(state.gearAngle - 0.95);
        const breath = Math.sin(clock * 1.7);
        const twist = -(0.045 + 0.02 * running) * swingPhase * moving * loose;
        const sway = 0.02 * Math.sin(state.gearAngle - 0.16) * moving * loose;
        const nod = (0.014 + 0.008 * running) * Math.cos(2 * state.gearAngle - 0.9) * moving;
        const glance = still * (0.13 * Math.sin(clock * 0.55) + 0.07 * Math.sin(clock * 1.31)) * (armed ? 0.3 : 1);
        const ahead = V().set(Math.sin(state.yaw), 0, Math.cos(state.yaw)), across = up.clone().cross(ahead).normalize();
        const spin = (axis, angle) => Q().setFromAxisAngle(axis, angle);
        const part = (bone, yaw, roll, pitch) => { if (bone) rotateWorld(THREE, bone, spin(up, yaw).multiply(spin(ahead, roll)).multiply(spin(across, pitch))); };
        part(b.spine, twist * 0.45 + lead * 0.08, sway * 0.6, 0.010 * breath * still);
        part(b.chest, twist * 0.55 + lead * 0.14 + 0.02 * Math.sin(clock * 0.8) * still, sway * 0.4, -0.024 * breath * still);
        const headYaw = -twist * 0.7 + 0.04 * lag * moving * loose + glance + lead * 0.45;
        part(b.neck, headYaw * 0.5, -sway * 0.3, nod * 0.5 + 0.012 * breath * still);
        part(b.head, headYaw * 0.5, -sway * 0.3, nod * 0.5 + 0.02 * Math.sin(clock * 0.73) * still);
    }
    if (running > 0.001 && (!gripHands || state.swordIsSheathed)) {
        // shoulders turn against the hips; the head stays on the path
        const turn = -0.045 * swingPhase * running * (sayaHold ? 0.55 : 1);
        [[b.spine, 0.5], [b.chest, 0.5], [b.neck, -1]].forEach(([bone, share]) => {
            if (bone) rotateWorld(THREE, bone, Q().setFromAxisAngle(up, turn * share));
        });
    }

    root.updateWorldMatrix(true, true);
    const belt = wearScabbard(THREE, glbState, rig, state);
    // a sheathed sword is no longer in a hand, so the hands don't chase it
    const clear = gripHands && !state.swordIsSheathed ? weaponClearance(THREE, glbState, rig) : { shift: V(), root: null };
    // mid-draw the hands travel with the scabbard as it eases across
    if (belt && state.combo?.active) clear.shift.add(belt);
    if (clear.root) { clear.root.position.add(clear.shift); clear.root.updateMatrixWorld(true); }
    // A drawn weapon goes where the right hand can actually take it, and the left hand joins it there.
    // bladed and hafted weapons only; bows and guns have their own hand places
    const held = gripHands && !state.swordIsSheathed && /sword|mace|axe|dagger|hammer|spear/.test(state.weaponType)
        ? [rig.twoHandWeaponRoot, rig.oneHandWeaponRoot].find((r) => r?.visible) : null;
    const bladeAxis = () => V().set(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    const bothHands = held && /_2h/.test(state.weaponType) && wp(rig.leftArm.hand).distanceTo(wp(rig.rightArm.hand)) < 0.34;
    // a spear's second hand can sit anywhere along the shaft, so it only has to stay on it
    const onShaft = held && state.weaponType === 'spear' && (() => {
        const rel = wp(rig.leftArm.hand).sub(wp(rig.rightArm.hand)), axis = bladeAxis();
        return rel.addScaledVector(axis, -rel.dot(axis)).length() < 0.3;
    })();

    // Arms copy the rig's segment directions
    const dirOf = (node, pitch, roll, yaw) => V().set(0, -1, 0).applyQuaternion(wq(node))
        .applyAxisAngle(side, pitch).applyAxisAngle(fwd, roll).applyAxisAngle(up, yaw).normalize();
    [['r', rig.rightArm, -1, off.rArmPitch, -off.rArmDrop, off.rArmYaw, off.rElbow], ['l', rig.leftArm, 1, off.lArmPitch, off.lArmDrop, off.lArmYaw, off.lElbow]]
        .forEach(([S, arm, sgn, pitch, roll, yaw, elbow]) => {
            if (!arm?.shoulder || !arm?.elbow) return;
            const upperDir = dirOf(arm.shoulder, pitch, roll, yaw), foreDir = dirOf(arm.elbow, pitch - elbow, roll, yaw);
            // relaxed hang: keep arms clear of the hips with a soft elbow
            const hang = THREE.MathUtils.smoothstep(-upperDir.dot(up), 0.82, 0.98);
            upperDir.applyAxisAngle(fwd, sgn * 0.11 * hang);
            foreDir.applyAxisAngle(fwd, sgn * 0.07 * hang).applyAxisAngle(side, -0.12 * hang);
            // The collarbone rises with the hand; without it the shoulder folds in on itself.
            if (b[S + 'Shoulder'] && b[S + 'UpperArm']) {
                const reach = gripHands && arm.hand && hang < 0.5
                    ? wp(arm.hand).add(clear.shift).sub(wp(b[S + 'UpperArm'])).normalize() : upperDir;
                const lift = THREE.MathUtils.smoothstep(reach.dot(up), -0.45, 0.95);
                if (lift > 0) rotateWorld(THREE, b[S + 'Shoulder'], Q().setFromAxisAngle(fwd, sgn * 0.5 * lift));
            }
            // Remember which way the elbow folds in the rest pose, so the upper arm can be rolled to match.
            let hinge = null;
            if (b[S + 'UpperArm'] && b[S + 'ForeArm']) {
                const along = wp(b[S + 'ForeArm']).sub(wp(b[S + 'UpperArm'])).normalize();
                hinge = fwd.clone().addScaledVector(along, -fwd.dot(along)).normalize()
                    .applyQuaternion(wq(b[S + 'UpperArm']).invert());
            }
            aimBone(THREE, b[S + 'UpperArm'], b[S + 'ForeArm'], b[S + 'UpperArm']?.quaternion.clone(), upperDir);
            aimBone(THREE, b[S + 'ForeArm'], b[S + 'Hand'], b[S + 'ForeArm']?.quaternion.clone(), foreDir);
            // Put the wrist where it belongs (on the grip, or where the copied arm left it, but
            // never inside the body), then pick an elbow direction that keeps the arm clear too.
            if (b[S + 'UpperArm'] && b[S + 'ForeArm'] && b[S + 'Hand']) {
                // a free right hand swings naturally; the left goes with the scabbard it is resting on
                const free = state.swordIsSheathed && S === 'r';
                const onBelt = S === 'l' && sayaHold > 0;
                const grip = !gripHands || !arm.hand || free || (state.swordIsSheathed && !onBelt && striding) ? 0
                    : onBelt ? sayaHold : 1 - hang;
                let sh = wp(b[S + 'UpperArm']);
                const el = wp(b[S + 'ForeArm']), ha = wp(b[S + 'Hand']);
                const a1 = sh.distanceTo(el), a2 = el.distanceTo(ha);
                const want = ha.clone();
                if (grip > 0.001 && !onBelt) want.lerp(wp(arm.hand).addScaledVector(wp(arm.hand).sub(wp(arm.elbow)).normalize(), -0.065).add(clear.shift), grip);
                // the left fist sits just below the guard, on the mouth of the scabbard
                const sayaAxis = onBelt ? V().set(0, 0, 1).applyQuaternion(rig.offHandRoot.quaternion).normalize() : null;
                const sayaAt = onBelt ? rig.offHandRoot.position.clone().addScaledVector(sayaAxis, 0.05) : null;
                if (onBelt) want.lerp(sayaAt.clone().add(V().set(0, 0.07, 0)), grip);
                if (S === 'r' && belt) {
                    // reach to the hilt before a draw, then carry on from there
                    const reaching = state.combo?.active && state.swordIsSheathed ? 1 : 0, rate = (glbState.dt || 1 / 60) * (reaching ? 9 : 5);
                    const k = glbState.hiltW = (glbState.hiltW || 0) + THREE.MathUtils.clamp(reaching - (glbState.hiltW || 0), -rate, rate);
                    if (k > 0) want.lerp(V().set(0, 0.05, -0.102).applyQuaternion(rig.offHandRoot.quaternion).add(rig.offHandRoot.position), k);
                }
                const lifted = torsoPush(THREE, glbState, want, 0.05);
                if (lifted) want.add(lifted);
                // Two hands on a raised weapon: keep the grip near the midline and in front of the
                // face, or the far arm has to go through the neck to reach it.
                if (S === 'r' && bothHands && b.lUpperArm) {
                    const mid = sh.clone().add(wp(b.lUpperArm)).multiplyScalar(0.5), rel = want.clone().sub(mid);
                    const high = THREE.MathUtils.smoothstep(rel.dot(up), -0.12, 0.2);
                    const across = rel.dot(side), ahead = rel.dot(fwd);
                    want.addScaledVector(side, (THREE.MathUtils.clamp(across, -0.08, 0.03) - across) * high);
                    want.addScaledVector(fwd, Math.max(0, 0.2 - ahead) * high);
                    // and lift it clear of the face; in a swing, high enough that he can see under his own arms
                    const swingLift = glbState.swingLift = (glbState.swingLift || 0) + THREE.MathUtils.clamp((state.combo?.active || state.actionAttack?.active ? 1 : 0) - (glbState.swingLift || 0), -(glbState.dt || 1 / 60) * 6, (glbState.dt || 1 / 60) * 6);
                    want.addScaledVector(up, (0.1 + 0.09 * swingLift) * high);
                }
                // One hand cutting across the body passes in front of the chest, not along it.
                if (S === 'r' && held && !bothHands && b.lUpperArm) {
                    const mid = sh.clone().add(wp(b.lUpperArm)).multiplyScalar(0.5), rel = want.clone().sub(mid);
                    const crossing = THREE.MathUtils.smoothstep(rel.dot(side), -0.16, 0.02)
                        * (1 - THREE.MathUtils.smoothstep(Math.abs(rel.dot(up) + 0.2), 0.2, 0.36));
                    want.addScaledVector(fwd, Math.max(0, 0.3 - rel.dot(fwd)) * crossing);
                }
                // Reaching across the body the whole shoulder comes forward with the arm, and the elbow stays
                // in front of the ribs; without that the upper arm sinks into the chest.
                const out = side.clone().multiplyScalar(sgn);
                const reach = onBelt ? 0 : THREE.MathUtils.smoothstep(-want.clone().sub(sh).normalize().dot(out), -0.15, 0.55);
                const eased = glbState.reachAcross || (glbState.reachAcross = { l: 0, r: 0 });
                const most = (glbState.dt || 1 / 60) * 5; // eased, so the collarbone never jumps
                const across = eased[S] += THREE.MathUtils.clamp(reach - eased[S], -most, most);
                if (across > 0.001 && b[S + 'Shoulder']) {
                    const round = out.clone().lerp(fwd, 0.5 * across).normalize();
                    rotateWorld(THREE, b[S + 'Shoulder'], Q().setFromUnitVectors(out, round));
                    sh = wp(b[S + 'UpperArm']);
                }
                const toT = want.clone().sub(sh);
                const d = THREE.MathUtils.clamp(toT.length(), Math.abs(a1 - a2) + 0.02, (a1 + a2) * 0.999);
                toT.normalize();
                const pole = grip > 0.001 ? wp(arm.elbow).sub(wp(arm.shoulder)) : el.clone().sub(sh);
                pole.addScaledVector(side, -0.4 * grip * pole.dot(side)); // keep elbows from winging out
                pole.normalize().addScaledVector(fwd, 1.2 * across);
                pole.addScaledVector(toT, -pole.dot(toT));
                if (pole.lengthSq() < 1e-5) pole.copy(side).multiplyScalar(sgn);
                if (bothHands) {
                    const raised = THREE.MathUtils.smoothstep(want.clone().sub(sh).dot(up), -0.1, 0.25);
                    const outward = side.clone().multiplyScalar(sgn).addScaledVector(fwd, 0.55);
                    pole.normalize().lerp(outward.addScaledVector(toT, -outward.dot(toT)).normalize(), raised);
                }
                pole.normalize();
                const c = THREE.MathUtils.clamp((a1 * a1 + d * d - a2 * a2) / (2 * a1 * d), -1, 1);
                const wristAt = sh.clone().addScaledVector(toT, d);
                let elbowDir = null, least = Infinity;
                [0, 25, -25, 50, -50, 75, -75, 100, -100].forEach((deg) => {
                    const dir = toT.clone().multiplyScalar(c).addScaledVector(pole.clone().applyAxisAngle(toT, deg * Math.PI / 180), Math.sqrt(1 - c * c));
                    const elbowAt = sh.clone().addScaledVector(dir, a1);
                    let cost = Math.abs(deg) * 0.0002;
                    [[sh, elbowAt, 0.7, 1], [elbowAt, wristAt, 0.25, 0.5], [elbowAt, wristAt, 0.75, 1]].forEach(([p0, p1, t0, t1]) => {
                        [t0, t1].forEach((u) => { const push = torsoPush(THREE, glbState, p0.clone().lerp(p1, u), 0.035); if (push) cost += push.length(); });
                    });
                    if (cost < least) { least = cost; elbowDir = dir; }
                });
                const foreRest = b[S + 'ForeArm'].quaternion.clone();
                aimBone(THREE, b[S + 'UpperArm'], b[S + 'ForeArm'], b[S + 'UpperArm'].quaternion.clone(), elbowDir);
                const fold = wristAt.clone().sub(wp(b[S + 'ForeArm'])).normalize();
                const want2 = fold.clone().addScaledVector(elbowDir, -fold.dot(elbowDir));
                const bent = want2.length();
                if (hinge && bent > 0.1) {
                    const now = hinge.clone().applyQuaternion(wq(b[S + 'UpperArm']));
                    now.addScaledVector(elbowDir, -now.dot(elbowDir)).normalize();
                    want2.normalize();
                    let roll = Math.atan2(now.clone().cross(want2).dot(elbowDir), now.dot(want2));
                    // near half a turn the short way changes side from one frame to the next: keep to one
                    const sides = glbState.gripRoll || (glbState.gripRoll = { l: 0, r: 0 });
                    if (Math.abs(roll) > 2.3 && roll * sides[S] < 0) roll += Math.sign(sides[S]) * Math.PI * 2;
                    sides[S] = roll;
                    const amount = THREE.MathUtils.clamp(roll, -0.9, 0.9) * THREE.MathUtils.smoothstep(bent, 0.1, 0.6);
                    // eased: as a straight arm starts to bend the whole roll would otherwise land in one frame
                    const turned = glbState.gripTurn || (glbState.gripTurn = { l: amount, r: amount });
                    const most = (glbState.dt || 1 / 60) * 14;
                    turned[S] += THREE.MathUtils.clamp(amount - turned[S], -most, most);
                    rotateWorld(THREE, b[S + 'UpperArm'], Q().setFromAxisAngle(elbowDir, turned[S]));
                } else if (glbState.gripTurn) glbState.gripTurn[S] *= 0.8;
                aimBone(THREE, b[S + 'ForeArm'], b[S + 'Hand'], foreRest, wristAt.clone().sub(wp(b[S + 'ForeArm'])).normalize());
                if (held && S === 'r') {
                    wrapHilt(THREE, glbState, S, bladeAxis());
                    held.position.copy(gripPoint(THREE, glbState, S));
                    held.updateMatrixWorld(true);
                } else if ((bothHands || onShaft) && S === 'l') {
                    // raised hands: elbow out to its own side and forward, never in toward the neck
                    const raised = THREE.MathUtils.smoothstep(wp(held).sub(sh).dot(up), -0.1, 0.25);
                    const outward = side.clone().multiplyScalar(sgn).addScaledVector(fwd, 0.55).normalize();
                    const pommel = held === rig.twoHandWeaponRoot ? rig.pommelGrip2H : rig.pommelGrip1H;
                    const slide = THREE.MathUtils.clamp(gripPoint(THREE, glbState, S).sub(held.position).dot(bladeAxis()), -0.6, 0.7);
                    const hilt = onShaft ? held.position.clone().addScaledVector(bladeAxis(), slide)
                        : (pommel ? wp(pommel) : held.position.clone().addScaledVector(bladeAxis(), -0.15));
                    for (let pass = 0; pass < 3; pass++) {
                        wrapHilt(THREE, glbState, S, bladeAxis());
                        // move the wrist by however far the fist still misses the hilt
                        const aim = wp(b[S + 'Hand']).add(hilt.clone().sub(gripPoint(THREE, glbState, S)));
                        const to = aim.clone().sub(sh), len = THREE.MathUtils.clamp(to.length(), Math.abs(a1 - a2) + 0.02, (a1 + a2) * 0.999);
                        to.normalize();
                        const bend = wp(b[S + 'ForeArm']).sub(sh);
                        bend.normalize().lerp(outward, raised);
                        bend.addScaledVector(to, -bend.dot(to)).normalize();
                        const k = THREE.MathUtils.clamp((a1 * a1 + len * len - a2 * a2) / (2 * a1 * len), -1, 1);
                        aimBone(THREE, b[S + 'UpperArm'], b[S + 'ForeArm'], b[S + 'UpperArm'].quaternion.clone(), to.clone().multiplyScalar(k).addScaledVector(bend, Math.sqrt(1 - k * k)));
                        aimBone(THREE, b[S + 'ForeArm'], b[S + 'Hand'], b[S + 'ForeArm'].quaternion.clone(), sh.clone().addScaledVector(to, len).sub(wp(b[S + 'ForeArm'])).normalize());
                    }
                }
                if (onBelt) {
                    for (let pass = 0; pass < 3; pass++) {
                        wrapHilt(THREE, glbState, S, sayaAxis.clone().negate(), pass ? 0 : grip); // thumb up by the guard
                        const aim = wp(b[S + 'Hand']).add(sayaAt.clone().sub(gripPoint(THREE, glbState, S)).multiplyScalar(grip));
                        const to = aim.sub(sh), len = THREE.MathUtils.clamp(to.length(), Math.abs(a1 - a2) + 0.02, (a1 + a2) * 0.999);
                        to.normalize();
                        const bend = side.clone().multiplyScalar(sgn * 0.45).addScaledVector(fwd, -0.9); // elbow back, close to the ribs
                        bend.addScaledVector(to, -bend.dot(to)).normalize();
                        const k = THREE.MathUtils.clamp((a1 * a1 + len * len - a2 * a2) / (2 * a1 * len), -1, 1);
                        aimBone(THREE, b[S + 'UpperArm'], b[S + 'ForeArm'], b[S + 'UpperArm'].quaternion.clone(), to.clone().multiplyScalar(k).addScaledVector(bend, Math.sqrt(1 - k * k)));
                        aimBone(THREE, b[S + 'ForeArm'], b[S + 'Hand'], b[S + 'ForeArm'].quaternion.clone(), sh.clone().addScaledVector(to, len).sub(wp(b[S + 'ForeArm'])).normalize());
                    }
                }
                const loose = !striding ? 0 : 1 - grip;
                if (loose > 0.001) {
                    const torso = (b.neck && b.spine ? wp(b.neck).sub(wp(b.spine)).normalize() : up.clone());
                    const ahead = V().set(Math.sin(state.yaw), 0, Math.cos(state.yaw));
                    ahead.addScaledVector(torso, -ahead.dot(torso)).normalize();
                    const out = side.clone().multiplyScalar(sgn);
                    const swing = S === 'l' ? swingPhase : -swingPhase, w = loose * running;
                    if (w > 0.001) {
                        const flex = -0.10 + 0.92 * swing;             // upper arm against the leaning torso: a long drive back and forward
                        const bend = 1.52 + 0.34 * swing;              // the elbow opens a little as it swings back
                        const limb = (angle, lateral) => torso.clone().multiplyScalar(-Math.cos(angle))
                            .addScaledVector(ahead, Math.sin(angle)).addScaledVector(out, lateral).normalize();
                        const nowUpper = wp(b[S + 'ForeArm']).sub(wp(b[S + 'UpperArm'])).normalize();
                        const nowFore = wp(b[S + 'Hand']).sub(wp(b[S + 'ForeArm'])).normalize();
                        const upperTo = nowUpper.lerp(limb(flex, 0.23), w).normalize();
                        const foreTo = nowFore.lerp(limb(flex + bend, 0.05 - 0.2 * Math.max(0, swing)), w).normalize();
                        aimBone(THREE, b[S + 'UpperArm'], b[S + 'ForeArm'], b[S + 'UpperArm'].quaternion.clone(), upperTo);
                        const fold = foreTo.clone().addScaledVector(upperTo, -foreTo.dot(upperTo));
                        if (hinge && fold.lengthSq() > 0.01) {
                            const now = hinge.clone().applyQuaternion(wq(b[S + 'UpperArm']));
                            now.addScaledVector(upperTo, -now.dot(upperTo)).normalize();
                            fold.normalize();
                            const roll = Math.atan2(now.clone().cross(fold).dot(upperTo), now.dot(fold));
                            rotateWorld(THREE, b[S + 'UpperArm'], Q().setFromAxisAngle(upperTo, THREE.MathUtils.clamp(roll, -0.9, 0.9) * w));
                        }
                        aimBone(THREE, b[S + 'ForeArm'], b[S + 'Hand'], b[S + 'ForeArm'].quaternion.clone(), foreTo);
                    }
                    turnThumb(THREE, glbState, S, out, loose);
                }
            }
        });

    // in the air, a free arm goes out wide for balance
    const flying = !state.vault?.active && !state.parkour?.active && state.jumpPhase !== 'NONE' && state.jumpPhase !== 'LAND';
    const step = (glbState.dt || 1 / 60) * 6;
    const airW = glbState.airW = (glbState.airW || 0) + THREE.MathUtils.clamp((flying ? 1 : 0) - (glbState.airW || 0), -step, step);
    if (airW > 0.001 && (!gripHands || state.swordIsSheathed)) {
        const ahead = V().set(Math.sin(state.yaw), 0, Math.cos(state.yaw)), out = up.clone().cross(ahead).normalize();
        [['l', 1], ['r', -1]].forEach(([S, sgn]) => {
            const a = b[S + 'UpperArm'], e = b[S + 'ForeArm'], h = b[S + 'Hand'];
            if (!a || !e || !h) return;
            const wide = out.clone().multiplyScalar(sgn).addScaledVector(up, S === 'r' ? 0.25 : 0.05).addScaledVector(ahead, S === 'r' ? 0.3 : -0.35).normalize();
            const upperTo = wp(e).sub(wp(a)).normalize().lerp(wide, airW * 0.85).normalize();
            aimBone(THREE, a, e, a.quaternion.clone(), upperTo);
            aimBone(THREE, e, h, e.quaternion.clone(), wp(h).sub(wp(e)).normalize().lerp(wide.clone().addScaledVector(ahead, 0.45).normalize(), airW * 0.7).normalize());
        });
    }

    // Legs: two-bone IK to the rig's ankle positions, knee bending the way the rig's knee does
    const L1 = m.thigh, L2 = m.shin;
    const targets = rigFeet.map((f) => f.clone().addScaledVector(up, m.ankle - RIG_ANKLE));
    const sockets = [b.lUpLeg, b.rUpLeg];
    const sprint = state.jumpPhase === 'NONE' ? glbState.runBlend || 0 : 0;
    if (sprint > 0.001) {
        // a foot that is off the ground is thrown further: heel up to the seat behind, knee driven ahead
        const ahead = V().set(Math.sin(state.yaw), 0, Math.cos(state.yaw));
        targets.forEach((t, i) => {
            const air = THREE.MathUtils.smoothstep(rigFeet[i].y - ((glbState.groundY ?? state.pos.y) + RIG_ANKLE), 0.02, 0.2) * sprint;
            const h = wp(sockets[i]), along = t.clone().sub(h).dot(ahead);
            const behind = THREE.MathUtils.smoothstep(-along, -0.05, 0.35), front = THREE.MathUtils.smoothstep(along, 0.0, 0.35);
            t.addScaledVector(up, air * (0.34 * behind + 0.13 * front)).addScaledVector(ahead, air * along * 0.14);
        });
    }
    let sink = 0;
    targets.forEach((t, i) => {
        const h = wp(sockets[i]), flat = Math.hypot(h.x - t.x, h.z - t.z), reach = (L1 + L2) * 0.998;
        const planted = rigFeet[i].y - low < 0.09;
        if (planted && up.y > 0.7 && flat < reach) sink = Math.max(sink, (h.y - t.y) - Math.sqrt(reach * reach - flat * flat));
    });
    if (sink > 0) { hipsTarget.y -= Math.min(sink, 0.14 - 0.1 * (glbState.runBlend || 0)); placeRoot(); }
    [['l', rig.lShin], ['r', rig.rShin]].forEach(([S, shinNode], i) => {
        const upper = b[S + 'UpLeg'], lower = b[S + 'Leg'], foot = b[S + 'Foot'];
        const h = wp(upper), t = targets[i].clone();
        if (off.legPitch || off.legRoll) t.sub(h).applyAxisAngle(side, off.legPitch).applyAxisAngle(fwd, (i ? -1 : 1) * off.legRoll).add(h);
        const toT = t.clone().sub(h), d = THREE.MathUtils.clamp(toT.length(), Math.abs(L1 - L2) + 0.02, (L1 + L2) * 0.999);
        toT.normalize();
        // Knees travel over the toes: take the knee's plane from the foot, not from the body
        const toeDir = V().set(0, 0, 1).applyQuaternion(wq(i ? rig.rFoot : rig.lFoot));
        toeDir.addScaledVector(up, -toeDir.dot(up));
        if (toeDir.lengthSq() < 0.2 || up.y < 0.7) toeDir.copy(fwd);
        toeDir.normalize().addScaledVector(side, (i ? -1 : 1) * 0.12).normalize();
        const pole = toeDir.clone();
        if (shinNode) {
            const rigHip = wp(i ? rig.rHip : rig.lHip), bend = wp(shinNode).sub(rigHip.lerp(rigFeet[i], 0.5));
            const across = toeDir.clone().cross(up).normalize();
            pole.addScaledVector(bend.addScaledVector(across, -bend.dot(across)), 8);
        }
        pole.addScaledVector(toT, -pole.dot(toT)).normalize();
        const cosA = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
        const kneeDir = toT.clone().multiplyScalar(cosA).addScaledVector(pole, Math.sqrt(1 - cosA * cosA));
        aimBone(THREE, upper, lower, upper.quaternion.clone(), kneeDir);
        // turn the thigh with the foot so the kneecap faces the same way as the toes
        const turned = Math.atan2(fwd.clone().cross(toeDir).dot(up), fwd.dot(toeDir));
        rotateWorld(THREE, upper, Q().setFromAxisAngle(kneeDir, -THREE.MathUtils.clamp(turned, -0.8, 0.8) * 0.7 * Math.sign(kneeDir.dot(up) || -1)));
        const ankleAt = h.clone().addScaledVector(toT, d);
        aimBone(THREE, lower, foot, lower.quaternion.clone(), ankleAt.sub(wp(lower)).normalize());
        const node = i ? rig.rFoot : rig.lFoot, rest = glbState.footRest?.[S + 'Foot'];
        if (rest) {
            // auto-rigs rarely rest with matching toes, so level them to a slight, even turn-out
            const level = (i ? -0.09 : 0.09) - (glbState.toeYaw?.[S + 'Foot'] ?? 0);
            const want = Q().setFromAxisAngle(up, level).multiply(wq(node)).multiply(rest);
            foot.quaternion.copy(wq(foot.parent).invert().multiply(want)).normalize();
            foot.updateWorldMatrix(false, true);
            bendToes(THREE, foot, glbState.toeRest?.[S + 'Foot'], wq(node), level, glbState.groundY ?? low - RIG_ANKLE);
        }
    });
}

// When the heel lifts off the ground the toes stay down and the foot folds at the ball.
function bendToes(THREE, foot, rest, nodeQ, level, groundY) {
    const toe = foot.children.find((child) => child.isBone);
    if (!toe || !rest) return;
    toe.quaternion.copy(rest.local);
    toe.updateWorldMatrix(true, false);
    // the toes fold only while the ball of the foot is down
    const grounded = 1 - THREE.MathUtils.smoothstep(toe.getWorldPosition(new THREE.Vector3()).y - groundY, 0.06, 0.13);
    const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(nodeQ);
    const amount = grounded * THREE.MathUtils.smoothstep(-ahead.y, 0.03, 0.2);
    if (amount <= 0) return;
    const upAxis = new THREE.Vector3(0, 1, 0);
    const flat = new THREE.Quaternion().setFromAxisAngle(upAxis, Math.atan2(ahead.x, ahead.z) + level).multiply(rest.world);
    const parent = foot.getWorldQuaternion(new THREE.Quaternion()).invert();
    toe.quaternion.slerp(parent.multiply(flat), amount);
    toe.updateWorldMatrix(false, true);
}

// A one-handed speed vault: plant the lead hand on top, swing hips and legs past it, land and run on.
function poseVault(THREE, glbState, rig, state) {
    const b = glbState.bones, bp = glbState.bindPose, vt = state.vault;
    const legs = ['UpLeg', 'Leg', 'Foot'], arms = ['UpperArm', 'ForeArm', 'Hand'];
    if (!b.hips || !bp || ['l', 'r'].some((S) => [...legs, ...arms].some((k) => !b[S + k]))) return;
    const u = THREE.MathUtils.clamp(vt.time / vt.duration, 0, 1);
    const ramp = (a, z) => THREE.MathUtils.smoothstep(u, a, z);
    const weight = ramp(0, 0.10) * (1 - ramp(0.84, 1));
    if (weight <= 0.001) return;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
    const wp = (n) => n.getWorldPosition(V());
    glbState.root.updateWorldMatrix(true, true);
    const up = V(0, 1, 0);
    const fwd = V(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    const left = up.clone().cross(fwd).normalize();
    const before = Object.values(b).filter((bone) => bone?.isObject3D).map((bone) => [bone, bone.quaternion.clone(), bone.position.clone()]);
    const hipsNow = wp(b.hips);
    const ground = vt.startPos.y;
    const stand = hipsNow.y - ground > 0.5 ? Math.min(glbState.biped.standHips, 1.05) : glbState.biped.standHips;
    Object.entries(bp).forEach(([slot, p]) => { if (b[slot]) { b[slot].quaternion.copy(p.quat); b[slot].position.copy(p.pos); } });
    glbState.root.updateWorldMatrix(true, true);

    // how high she is: just clear of the block while passing over it, a soft dip on landing
    const over = ramp(0.0, 0.34) * (1 - ramp(0.64, 0.98));
    const hipY = ground + THREE.MathUtils.lerp(stand - 0.08, vt.barrierTop + 0.51, over);
    const hips = V(vt.hipsX ?? state.pos.x, hipY, state.pos.z).addScaledVector(left, -0.14 * over);
    // The trunk tips over the planting hand, and each part of it moves on its own beat:
    // hips turn first, the chest counters them, the head picks out the landing.
    const lean = 0.42 * over, pitch = 0.30 + 0.34 * over - 0.12 * ramp(0.7, 1);
    const twist = 0.34 * ramp(0.08, 0.4) * (1 - ramp(0.6, 0.92));
    const spin = (axis, angle) => Q().setFromAxisAngle(axis, angle);
    const turn = spin(up, twist).multiply(spin(fwd, -lean)).multiply(spin(left, pitch));
    rotateWorld(THREE, b.hips, turn);
    const bulge = (a, z) => Math.sin(ramp(a, z) * Math.PI);
    const curl = 0.16 * bulge(0.05, 0.45) - 0.20 * bulge(0.45, 0.8) + 0.22 * bulge(0.78, 1);
    [[b.spine, 0.35], [b.chest, 0.65]].forEach(([bone, share]) => {
        if (bone) rotateWorld(THREE, bone, spin(up, -twist * share).multiply(spin(fwd, 0.14 * over * share)).multiply(spin(left, curl * share)));
    });
    // eyes go to the block, then to the floor beyond it, then up the run; the head tips a little with the body
    const look = 0.22 * bulge(0.0, 0.34) + 0.30 * bulge(0.36, 0.95);
    const level = Q().slerp(turn.clone().invert(), 0.62).premultiply(spin(left, look));
    if (b.neck) rotateWorld(THREE, b.neck, Q().slerp(level, 0.55));
    if (b.head) rotateWorld(THREE, b.head, Q().slerp(level, 0.45));
    b.hips.position.copy(b.hips.parent.worldToLocal(hips.clone()));
    b.hips.updateWorldMatrix(true, true);

    const reach = (upper, lower, end, target, pole) => twoBone(THREE, upper, lower, end, target, pole);
    const near = (x, up_, f) => hips.clone().addScaledVector(left, x).addScaledVector(up, up_).addScaledVector(fwd, f);
    const floor = (p) => { p.y = Math.max(p.y, ground + 0.08); return p; };
    // Scissor the legs so they never share a path: the right leads, high and out in front,
    // the left trails behind and lower, then steps through once the right is down.
    const path = (rows) => { const [x, y, f] = keyed(rows, u); return floor(near(x, y, f)); };
    const rFootAt = path([[0.00, -0.14, -0.70, -0.10], [0.16, -0.46, -0.30, -0.12], [0.36, -0.66, -0.06, 0.34],
        [0.54, -0.54, -0.06, 0.70], [0.70, -0.30, -0.34, 0.74], [0.86, -0.15, -0.76, 0.46], [1.00, -0.12, -0.84, 0.24]]);
    const lFootAt = path([[0.00, 0.12, -0.80, -0.36], [0.18, 0.02, -0.62, -0.50], [0.38, -0.28, -0.14, -0.44],
        [0.54, -0.34, -0.18, 0.00], [0.70, -0.12, -0.30, 0.36], [0.86, 0.13, -0.62, 0.14], [1.00, 0.13, -0.82, 0.02]]);
    const out = bulge(0.12, 0.88);
    reach(b.lUpLeg, b.lLeg, b.lFoot, lFootAt, fwd.clone().addScaledVector(up, -0.5 * out).addScaledVector(left, 0.1));
    reach(b.rUpLeg, b.rLeg, b.rFoot, rFootAt, fwd.clone().addScaledVector(up, 0.8 * out).addScaledVector(left, -0.35 * out));

    // lead hand flat on the top of the block; it stays put while the body passes
    const planted = ramp(0.04, 0.24) * (1 - ramp(0.62, 0.8));
    const hand = vt.handPlantPos.clone();
    const lHandAt = near(0.34, 0.05, 0.2).lerp(hand, planted);
    reach(b.lUpperArm, b.lForeArm, b.lHand, lHandAt, left.clone().addScaledVector(fwd, -0.5));
    // the free arm sweeps up and over for balance, then comes down to the run
    const [ax, ay, af] = keyed([[0.00, -0.30, 0.05, 0.20], [0.20, -0.42, 0.10, -0.20], [0.42, -0.56, 0.46, -0.02],
        [0.64, -0.60, 0.34, 0.30], [0.84, -0.40, 0.04, 0.34], [1.00, -0.30, 0.00, 0.18]], u);
    const rHandAt = near(ax, ay, af);
    reach(b.rUpperArm, b.rForeArm, b.rHand, rHandAt, left.clone().multiplyScalar(-1).addScaledVector(fwd, -0.6).addScaledVector(up, -0.4));

    if (weight < 0.999) {
        before.forEach(([bone, q, p]) => { bone.quaternion.copy(q.slerp(bone.quaternion, weight)); bone.position.copy(p.lerp(bone.position, weight)); });
    }
    glbState.root.updateWorldMatrix(true, true);
    if (state.swordIsSheathed) wearScabbard(THREE, glbState, rig, state);
}

// Put the end of an arm or leg on a point, with the elbow or knee bending towards the pole.
function twoBone(THREE, upper, lower, end, target, pole) {
    const wp = (n) => n.getWorldPosition(new THREE.Vector3());
    const at = wp(upper), a1 = at.distanceTo(wp(lower)), a2 = wp(lower).distanceTo(wp(end));
    const to = target.clone().sub(at), len = THREE.MathUtils.clamp(to.length(), Math.abs(a1 - a2) + 0.02, (a1 + a2) * 0.995);
    to.normalize();
    const bend = pole.clone().addScaledVector(to, -pole.dot(to)).normalize();
    const k = THREE.MathUtils.clamp((a1 * a1 + len * len - a2 * a2) / (2 * a1 * len), -1, 1);
    aimBone(THREE, upper, lower, upper.quaternion.clone(), to.clone().multiplyScalar(k).addScaledVector(bend, Math.sqrt(1 - k * k)));
    aimBone(THREE, lower, end, lower.quaternion.clone(), at.addScaledVector(to, len).sub(wp(lower)).normalize());
}

// The last word on every arm pose, like the knees: the elbow only folds one way. Where a pose asked
// for anything else, the upper arm rolls until the hinge lines up. Elbow, wrist and hand stay put.
const HUMERAL_ROLL = 2.1; // radians either way, about what a shoulder can do
const WRIST_BEND = 1.25, WRIST_TWIST = 1.05; // radians from straight
const WRIST_RATE = 24 * Math.PI / 180, STRIKE_RATE = 29 * Math.PI / 180; // most a joint may turn per 60th of a second
function hingeArms(THREE, glbState, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    const rolls = glbState.elbowRoll || (glbState.elbowRoll = { l: 0, r: 0 });
    const twists = glbState.wristTwist || (glbState.wristTwist = { l: 0, r: 0 });
    const wp = (n) => n.getWorldPosition(new THREE.Vector3()), wq = (n) => n.getWorldQuaternion(new THREE.Quaternion());
    glbState.root.updateWorldMatrix(true, true);
    const last = glbState.armLast || (glbState.armLast = {});
    const striking = state.combo?.active || state.actionAttack?.active || Boolean(state.duelPose);
    const rate = (striking ? STRIKE_RATE : WRIST_RATE) * dt * 60;
    const armed = !state.swordIsSheathed && state.weaponType && state.weaponType !== 'unarmed';
    const ease = (key, bone) => { // no forearm or hand may flip over between two frames
        if (last[key]) bone.quaternion.copy(last[key].rotateTowards(bone.quaternion, rate));
        else last[key] = bone.quaternion.clone();
        bone.updateWorldMatrix(false, true);
    };
    for (const S of ['l', 'r']) {
        const up = b[S + 'UpperArm'], fore = b[S + 'ForeArm'], hand = b[S + 'Hand'];
        const hinge = glbState.bindAxes?.[S + 'UpperArm']?.hinge, rest = glbState.bindPose?.[S + 'ForeArm']?.quat;
        if (!up || !fore || !hand || !hinge || !rest) continue;
        const elbow = wp(fore), along = elbow.clone().sub(wp(up)).normalize(), down = wp(hand).sub(elbow).normalize();
        const flex = along.angleTo(down), turn = wq(hand);
        const flat = (v) => v.addScaledVector(along, -v.dot(along)).normalize();
        const want = flat(hinge.clone().applyQuaternion(wq(up))), have = flat(down.clone());
        let roll = Math.atan2(want.clone().cross(have).dot(along), want.dot(have));
        if (Math.abs(roll) > 2.6 && roll * rolls[S] < 0) roll += Math.sign(rolls[S]) * Math.PI * 2; // don't flip sides
        roll = THREE.MathUtils.clamp(roll, -HUMERAL_ROLL, HUMERAL_ROLL) * THREE.MathUtils.smoothstep(flex, 0.17, 0.6);
        rolls[S] += THREE.MathUtils.clamp(roll - rolls[S], -14 * dt, 14 * dt);
        rotateWorld(THREE, up, new THREE.Quaternion().setFromAxisAngle(along, rolls[S]));
        aimBone(THREE, fore, hand, rest, down);
        hand.quaternion.copy(wq(fore).invert().multiply(turn));
        // the forearm turns with the palm (radius over ulna), so the wrist skin doesn't wring
        const flatHand = glbState.bindPose[S + 'Hand']?.quat;
        if (flatHand) {
            const axis = hand.position.clone().normalize(), d = hand.quaternion.clone().multiply(flatHand.clone().invert());
            let twist = 2 * Math.atan2(d.x * axis.x + d.y * axis.y + d.z * axis.z, d.w);
            // follow it round the short way from last frame, so half a turn never flips the forearm over
            const last = twists[S];
            twist = last + Math.atan2(Math.sin(twist - last), Math.cos(twist - last));
            if (Math.abs(twist) > 4.2) twist -= Math.sign(twist) * Math.PI * 2; // wrung too far: unwind
            twists[S] += THREE.MathUtils.clamp(twist - last, -10 * dt, 10 * dt);
            const loose = armed && S === 'r' ? 0 : glbState.wristW || 0; // falling: let the wrist ride neutral
            const share = THREE.MathUtils.clamp(twists[S] * 0.65, -1.4, 1.4) * (1 - loose);
            fore.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, share));
            fore.updateWorldMatrix(false, false);
            hand.quaternion.copy(wq(fore).invert().multiply(turn));
            if (loose > 0.01) { // straight, then cocked a little toward the sky: never dangling
                hand.quaternion.slerp(flatHand, loose);
                hand.updateWorldMatrix(false, true);
                // fades out by itself as the arm nears vertical, so it can never flip
                const cock = wp(hand).sub(wp(fore)).normalize().cross(new THREE.Vector3(0, 1, 0));
                const size = cock.length();
                if (size > 1e-3) rotateWorld(THREE, hand, new THREE.Quaternion().setFromAxisAngle(cock.divideScalar(size), 0.4 * size * loose));
            }
            limitWrist(THREE, hand, flatHand, axis);
        }
        ease(S + 'Fore', fore);
        ease(S + 'Hand', hand);
    }
}

// A wrist bends and twists only so far from straight.
function limitWrist(THREE, hand, straight, axis) {
    const d = hand.quaternion.clone().multiply(straight.clone().invert());
    if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
    const along = d.x * axis.x + d.y * axis.y + d.z * axis.z;
    const twist = new THREE.Quaternion(axis.x * along, axis.y * along, axis.z * along, d.w).normalize();
    const bend = d.clone().multiply(twist.clone().invert());
    const cap = (q, max) => {
        const angle = 2 * Math.acos(Math.min(1, Math.abs(q.w)));
        return angle > max ? new THREE.Quaternion().slerp(q, max / angle) : q;
    };
    hand.quaternion.copy(cap(bend, WRIST_BEND).multiply(cap(twist, WRIST_TWIST)).multiply(straight));
}

// The same for the knees: they stop at a full squat, the shin only folds back (the thigh turns in the
// hip to suit), and on the ground an ankle is never left under the floor.
const KNEE_FOLD = 2.6, HIP_ROLL = 1.3, SWING_FOLD = 2.0; // radians
function hingeLegs(THREE, glbState, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    const rolls = glbState.kneeRoll || (glbState.kneeRoll = { l: 0, r: 0 });
    const planes = glbState.kneePlane || (glbState.kneePlane = {});
    const standing = state.grounded && state.jumpPhase !== 'AIR' && !state.vault?.active && !state.parkour?.active
        && !state.wallMove && !state.isMounted;
    const V = () => new THREE.Vector3(), wp = (n) => n.getWorldPosition(V()), wq = (n) => n.getWorldQuaternion(new THREE.Quaternion());
    glbState.root.updateWorldMatrix(true, true);
    for (const S of ['l', 'r']) {
        const thigh = b[S + 'UpLeg'], shin = b[S + 'Leg'], foot = b[S + 'Foot'];
        const frame = glbState.bindAxes?.[S + 'UpLeg'], rest = glbState.bindPose?.[S + 'Leg']?.quat;
        if (!thigh || !shin || !foot || !frame?.hinge || !rest) continue;
        const turn = wq(foot);
        const hip = wp(thigh), knee = wp(shin), ankle = wp(foot), target = ankle.clone();
        if (standing) {
            const ground = state.groundAt ? state.groundAt(ankle.x, ankle.z) : glbState.groundY ?? 0;
            const floor = (Math.abs(ground - (glbState.groundY ?? ground)) > 0.6 ? glbState.groundY : ground) + frame.ankleHeight;
            if (target.y < floor - 0.005) target.y = floor;
            // a running leg swinging through close under the hip would whip the thigh round in a frame
            // or two, so the foot passes lower: no closer to the socket than a knee at SWING_FOLD puts it
            const run = THREE.MathUtils.clamp(glbState.runBlend || 0, 0, 1);
            const a = hip.distanceTo(knee), c = knee.distanceTo(ankle);
            const clear = a * a + c * c + 2 * a * c * Math.cos(SWING_FOLD) - (target.x - hip.x) ** 2 - (target.z - hip.z) ** 2;
            if (run > 0 && clear > 0) {
                const low = Math.max(floor, hip.y - Math.sqrt(clear));
                if (low < target.y) target.y = THREE.MathUtils.lerp(target.y, low, run);
            }
        }
        if (target.distanceToSquared(ankle) > 1e-6) {
            const bend = knee.clone().sub(hip.clone().add(ankle).multiplyScalar(0.5))
                .add(new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)).multiplyScalar(0.02));
            twoBone(THREE, thigh, shin, foot, target, bend);
        }
        const at = wp(shin), along = at.clone().sub(wp(thigh)).normalize(), down = wp(foot).sub(at).normalize();
        const flex = Math.min(along.angleTo(down), KNEE_FOLD);
        if (along.angleTo(down) > KNEE_FOLD) { // open the shin where the knee is, so the thigh never jumps
            const axis = along.clone().cross(down).normalize(); // read before down is replaced
            down.copy(along).applyAxisAngle(axis, KNEE_FOLD);
        }
        const flat = (v) => v.addScaledVector(along, -v.dot(along)).normalize();
        // folded tight, the side a pose sends the shin to swings wildly from frame to frame: ease it round
        const facing = glbState.root.getWorldQuaternion(new THREE.Quaternion()), plane = flat(down.clone());
        if (planes[S] && flex > 2.2) {
            const held = flat(planes[S].clone().applyQuaternion(facing)), gap = held.angleTo(plane), most = 0.12 * dt * 60;
            if (gap > most) {
                const way = Math.sign(held.clone().cross(plane).dot(along)) || 1;
                plane.copy(held).applyAxisAngle(along, way * most);
                down.copy(along).multiplyScalar(Math.cos(flex)).addScaledVector(plane, Math.sin(flex));
            }
        }
        planes[S] = plane.clone().applyQuaternion(facing.invert());
        const want = flat(frame.hinge.clone().applyQuaternion(wq(thigh))), have = flat(down.clone());
        let roll = Math.atan2(want.clone().cross(have).dot(along), want.dot(have));
        if (Math.abs(roll) > 2.6 && roll * rolls[S] < 0) roll += Math.sign(rolls[S]) * Math.PI * 2;
        roll = THREE.MathUtils.clamp(roll, -HIP_ROLL, HIP_ROLL) * THREE.MathUtils.smoothstep(flex, 0.17, 0.6);
        rolls[S] += THREE.MathUtils.clamp(roll - rolls[S], -14 * dt, 14 * dt);
        rotateWorld(THREE, thigh, new THREE.Quaternion().setFromAxisAngle(along, rolls[S]));
        // Folded tight on a climb, the thigh points almost opposite to how it was bound and the roll it
        // arrives with swings about. Take it from the fold of the knee instead, which is steady.
        const deep = state.parkour?.active || state.vault?.active ? THREE.MathUtils.smoothstep(flex, 1.6, 2.2) : 0;
        if (deep > 0) {
            const basis = (x, fold) => {
                const y = fold.clone().addScaledVector(x, -fold.dot(x)).normalize();
                return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
            };
            const exact = basis(along, down).multiply(basis(shin.position.clone().normalize(), frame.hinge).invert());
            thigh.quaternion.copy(wq(thigh.parent).invert().multiply(wq(thigh).slerp(exact, deep)));
            thigh.updateWorldMatrix(false, true);
        }
        aimBone(THREE, shin, foot, rest, down);
        foot.quaternion.copy(wq(shin).invert().multiply(turn));
        foot.updateWorldMatrix(false, true);
    }
}

// The last word on the ankles: toes point and lift only so far, the sole rolls only so far, no foot
// flips over between two frames, and on the ground the ball of the foot never goes through it.
const ANKLE = { down: 0.96, up: 0.79, turn: 0.61 }; // radians from standing
function limitAnkles(THREE, glbState, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    const last = glbState.footLast || (glbState.footLast = {});
    const free = !state.grounded || state.jumpPhase === 'AIR' || state.vault?.active || state.parkour?.active
        || state.dodge?.active || state.wallMove || state.isMounted;
    const V = () => new THREE.Vector3(), wp = (n) => n.getWorldPosition(V());
    glbState.root.updateWorldMatrix(true, true);
    for (const S of ['l', 'r']) {
        const foot = b[S + 'Foot'], frame = glbState.bindAxes?.[S + 'Leg'], rest = glbState.bindPose?.[S + 'Foot']?.quat;
        if (!foot || !frame?.ankle || !rest) continue;
        const toe = foot.children.find((child) => child.isBone);
        if (!free && toe) { // lift the toes back to the floor about the ankle
            const at = wp(foot), tip = wp(toe), reach = tip.distanceTo(at);
            const ground = state.groundAt ? state.groundAt(tip.x, tip.z) : glbState.groundY ?? 0;
            const floor = (Math.abs(ground - (glbState.groundY ?? ground)) > 0.6 ? glbState.groundY : ground) + frame.toeHeight;
            if (tip.y < floor - 0.008 && reach > 0.02) {
                const lift = Math.asin(THREE.MathUtils.clamp((floor - at.y) / reach, -1, 1)) - Math.asin(THREE.MathUtils.clamp((tip.y - at.y) / reach, -1, 1));
                const axis = tip.sub(at).cross(new THREE.Vector3(0, 1, 0));
                if (lift > 0 && axis.lengthSq() > 1e-6) rotateWorld(THREE, foot, new THREE.Quaternion().setFromAxisAngle(axis.normalize(), Math.min(lift, 0.7)));
            }
        }
        // the turn away from standing as a rotation vector over the lateral, upright and forward axes
        const d = foot.quaternion.clone().multiply(rest.clone().invert()).normalize();
        if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
        const angle = 2 * Math.acos(Math.min(1, d.w)), k = angle < 1e-6 ? 2 : angle / Math.sin(angle / 2);
        const turn = new THREE.Vector3(d.x * k, d.y * k, d.z * k);
        const part = frame.ankle.map((axis) => turn.dot(axis));
        part[0] = THREE.MathUtils.clamp(part[0], -ANKLE.up, ANKLE.down);
        part[1] = THREE.MathUtils.clamp(part[1], -ANKLE.turn, ANKLE.turn);
        part[2] = THREE.MathUtils.clamp(part[2], -ANKLE.turn, ANKLE.turn);
        turn.set(0, 0, 0);
        frame.ankle.forEach((axis, i) => turn.addScaledVector(axis, part[i]));
        const size = turn.length();
        foot.quaternion.setFromAxisAngle(size > 1e-6 ? turn.divideScalar(size) : turn.set(1, 0, 0), size).multiply(rest);
        foot.updateWorldMatrix(false, true);
        if (last[S]) foot.quaternion.copy(last[S].rotateTowards(foot.quaternion, WRIST_RATE * dt * 60));
        else last[S] = foot.quaternion.clone();
        foot.updateWorldMatrix(false, true);
    }
}

// Stairs and slopes: the poses assume level ground under the hips, so each foot looks at what is
// really under it, the knee bends to meet that, the sole tilts to the slope and the hips sink far
// enough for the lower foot to reach. On level ground this changes nothing.
function placeFeet(THREE, glbState, state) {
    const b = glbState.bones, at = state.groundAt, dt = glbState.dt || 1 / 60;
    if (!at || !b.hips || ['l', 'r'].some((S) => ['UpLeg', 'Leg', 'Foot'].some((k) => !b[S + k]))) return;
    const free = !state.grounded || state.jumpPhase === 'AIR' || state.vault?.active || state.parkour?.active
        || state.dodge?.active || state.wallMove || state.isMounted;
    const feet = glbState.feet || (glbState.feet = { l: { h: 0, sx: 0, sz: 0 }, r: { h: 0, sx: 0, sz: 0 } });
    const ground = glbState.groundY ?? 0, blend = 1 - Math.exp(-22 * dt);
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
    const wp = (n) => n.getWorldPosition(V());
    const fwd = V(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    glbState.root.updateWorldMatrix(true, true);
    for (const S of ['l', 'r']) {
        const foot = feet[S], p = wp(b[S + 'Foot']);
        let h = 0, sx = 0, sz = 0;
        if (!free) {
            // under the ankle, unless the toes are over the edge of a step: then they rest on it
            const heel = at(p.x, p.z), toe = at(p.x + fwd.x * 0.13, p.z + fwd.z * 0.13);
            h = (toe - heel > 0.08 ? toe : heel) - ground;
            if (Math.abs(h) > 0.6) h = 0; // a wall or a drop, not a step
            const slope = (dx, dz) => { const d = (at(p.x + dx, p.z + dz) - at(p.x - dx, p.z - dz)) / 0.16; return Math.abs(d) > 0.9 ? 0 : d; };
            sx = slope(0.08, 0); sz = slope(0, 0.08);
        }
        // a foot that is down tracks the ground closely; a lazy follow left it hanging on the way uphill
        const down = p.y - ground < 0.2 ? 1 - Math.exp(-70 * dt) : blend;
        foot.h += (h - foot.h) * down; foot.sx += (sx - foot.sx) * blend; foot.sz += (sz - foot.sz) * blend;
    }
    if (['l', 'r'].every((S) => Math.abs(feet[S].h) < 0.004 && Math.hypot(feet[S].sx, feet[S].sz) < 0.01)) return;

    const was = {};
    for (const S of ['l', 'r']) {
        const hip = wp(b[S + 'UpLeg']), knee = wp(b[S + 'Leg']), ankle = wp(b[S + 'Foot']);
        const bend = knee.clone().sub(hip.clone().add(ankle).multiplyScalar(0.5)).addScaledVector(fwd, 0.08); // knees stay forward
        was[S] = { ankle, bend, turn: b[S + 'Foot'].getWorldQuaternion(Q()) };
    }
    const sink = Math.min(0, feet.l.h, feet.r.h);
    if (sink < -0.004) {
        const hips = wp(b.hips); hips.y += sink;
        b.hips.position.copy(b.hips.parent.worldToLocal(hips));
        b.hips.updateWorldMatrix(true, true);
    }
    for (const S of ['l', 'r']) {
        const { ankle, bend, turn } = was[S], foot = feet[S];
        ankle.y += foot.h;
        twoBone(THREE, b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], ankle, bend);
        const tilt = Q().setFromUnitVectors(V(0, 1, 0), V(-foot.sx, 1, -foot.sz).normalize());
        const parent = b[S + 'Foot'].parent.getWorldQuaternion(Q());
        b[S + 'Foot'].quaternion.copy(parent.invert().multiply(tilt.multiply(turn)));
        b[S + 'Foot'].updateWorldMatrix(false, true);
    }
}

// A foot that is down stays where it landed instead of skating while the body stops or turns round. When it has
// been left too far behind, or he has come to rest, it is picked up and put down under him, one foot at a time.
// Toes that would dig into a surface are turned up to lie along it.
function liftToes(THREE, b, level) {
    const v = new THREE.Vector3();
    for (const foot of [b.lFoot, b.rFoot]) {
        let tip = foot;
        while (tip?.children.some((c) => c.isBone)) tip = tip.children.find((c) => c.isBone);
        if (!foot || tip === foot) continue;
        const ankle = foot.getWorldPosition(new THREE.Vector3()), from = tip.getWorldPosition(v).clone().sub(ankle), len = from.length();
        const rise = level + 0.08 - ankle.y;
        if (from.y >= rise || len < 0.01) continue;
        const flat = new THREE.Vector3(from.x, 0, from.z).normalize(), y = Math.min(rise, len * 0.95);
        const to = flat.multiplyScalar(Math.sqrt(len * len - y * y)).setY(y);
        rotateWorld(THREE, foot, new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize()));
    }
}

// Nothing of him goes into the ground: a roll or a tumble rides on top of it.
function floorClear(THREE, glbState, state) {
    const b = glbState.bones;
    if (!b.hips || !(state.dodge?.active && state.dodge.kind !== 'back')) return;
    glbState.root.updateWorldMatrix(true, true);
    const floor = glbState.groundY ?? state.pos.y, v = new THREE.Vector3();
    let lift = 0;
    for (const [name, r] of [['head', 0.16], ['neck', 0.13], ['chest', 0.21], ['spine', 0.19], ['hips', 0.18], ['lLeg', 0.08], ['rLeg', 0.08], ['lFoot', 0.06], ['rFoot', 0.06], ['lForeArm', 0.08], ['rForeArm', 0.08], ['lHand', 0.04], ['rHand', 0.04], ['lUpperArm', 0.13], ['rUpperArm', 0.13]]) {
        if (b[name]) lift = Math.max(lift, r - (b[name].getWorldPosition(v).y - floor));
    }
    if (lift > 0) {
        const hips = b.hips.getWorldPosition(new THREE.Vector3()); hips.y += lift;
        b.hips.position.copy(b.hips.parent.worldToLocal(hips));
        b.hips.updateWorldMatrix(true, true);
    }
    liftToes(THREE, b, floor);
}

// A heavy two-handed swing sinks into the knees, not down onto them.
function keepTall(THREE, glbState, state) {
    const b = glbState.bones;
    if (!/_2h|spear/.test(state.weaponType || '') || state.jumpPhase !== 'NONE' || state.dodge?.active || !b.hips
        || ['l', 'r'].some((S) => !b[S + 'UpLeg'] || !b[S + 'Leg'] || !b[S + 'Foot'])) return;
    glbState.root.updateWorldMatrix(true, true);
    const floor = glbState.groundY ?? state.pos.y, hips = b.hips.getWorldPosition(new THREE.Vector3());
    const min = Math.min(glbState.biped?.standHips || 0.94, 1.05) * 0.82, low = floor + min - hips.y;
    if (low <= 0) return;
    const fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    const legs = ['l', 'r'].map((S) => ({ S, to: b[S + 'Foot'].getWorldPosition(new THREE.Vector3()), turn: b[S + 'Foot'].getWorldQuaternion(new THREE.Quaternion()),
        knee: b[S + 'Leg'].getWorldPosition(new THREE.Vector3()) }));
    const pole = legs.map((l) => l.knee.sub(b[l.S + 'UpLeg'].getWorldPosition(new THREE.Vector3()).lerp(l.to, 0.5)).addScaledVector(fwd, 0.15).normalize());
    hips.y += low;
    b.hips.position.copy(b.hips.parent.worldToLocal(hips));
    b.hips.updateWorldMatrix(true, true);
    legs.forEach((l, i) => {
        twoBone(THREE, b[l.S + 'UpLeg'], b[l.S + 'Leg'], b[l.S + 'Foot'], l.to, pole[i]);
        const foot = b[l.S + 'Foot'];
        foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(l.turn));
    });
    glbState.root.updateWorldMatrix(true, true);
}

// Footwork for a blow struck standing: left foot leading, right foot back. A foot is either planted, and does not
// move at all, or picked up and set down again; toes stay toward the foe whatever the reference clip's legs do.
function fightingFeet(THREE, glbState, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60, rest = clipBind(THREE, glbState);
    const wp = (n) => n.getWorldPosition(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0);
    const fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const floor = (glbState.groundY ?? state.pos.y) + 0.09;
    glbState.root.updateWorldMatrix(true, true);
    let feet = glbState.fight;
    if (!feet) {
        feet = glbState.fight = {};
        for (const S of ['l', 'r']) { const a = wp(b[S + 'Foot']); feet[S] = { at: a.setY(floor), from: null, t: 1 }; }
    }
    // the weight may shift well forward or back, but the hips stay over the feet and off the floor
    const hips = wp(b.hips), off = hips.clone().sub(new THREE.Vector3(state.pos.x, hips.y, state.pos.z));
    let along = THREE.MathUtils.clamp(off.dot(fwd), -0.14, 0.2), across = THREE.MathUtils.clamp(off.dot(left), -0.1, 0.1), high = Math.max(hips.y - floor, 0.62);
    // sixty kilos cannot jump from foot to foot in a frame: the weight flows after where the pose wants it
    const flow = feet.weight || glbState.hipsWas;
    if (flow) {
        const k = 1 - Math.exp(-15 * dt);
        along = flow[0] + (along - flow[0]) * k; across = flow[1] + (across - flow[1]) * k; high = flow[2] + (high - flow[2]) * k;
    }
    feet.weight = [along, across, high];
    const set = new THREE.Vector3(state.pos.x, floor + high, state.pos.z).addScaledVector(fwd, along).addScaledVector(left, across);
    b.hips.position.copy(b.hips.parent.worldToLocal(set));
    b.hips.updateWorldMatrix(true, true);
    const home = (S) => new THREE.Vector3(state.pos.x, floor, state.pos.z)
        .addScaledVector(fwd, S === 'l' ? 0.36 : -0.32).addScaledVector(left, S === 'l' ? 0.2 : -0.23);
    const stepping = feet.l.t < 1 || feet.r.t < 1;
    for (const S of ['l', 'r']) {
        const foot = feet[S], goal = home(S), drift = Math.hypot(goal.x - foot.at.x, goal.z - foot.at.z);
        // the lead foot goes first; the rear one only follows once it has been left behind
        // a long lunge leaves the rear foot so far back that it cannot wait its turn
        if (foot.t >= 1 && ((!stepping && drift > (S === 'l' ? 0.16 : 0.34)) || drift > (S === 'l' ? 0.6 : 0.46))) { foot.from = foot.at.clone(); foot.t = 0; }
        if (foot.t < 1) {
            foot.t = Math.min(1, foot.t + dt / 0.15);
            const k = foot.t * foot.t * (3 - 2 * foot.t);
            foot.at = foot.from.clone().lerp(goal, k);
        }
        const ankle = foot.at.clone().setY(floor + (foot.t < 1 ? 0.09 * Math.sin(Math.PI * foot.t) : 0));
        // the rear heel comes up as the weight goes over the lead leg
        const drive = S === 'r' ? THREE.MathUtils.clamp((along + 0.02) / 0.18, 0, 1) : 0;
        ankle.y += 0.05 * drive;
        const turnOut = S === 'l' ? 0.16 : -0.6 + 0.3 * drive, toe = state.yaw + turnOut;
        const hip = wp(b[S + 'UpLeg']), gap = ankle.clone().sub(hip);
        const bend = new THREE.Vector3(Math.sin(toe), 0, Math.cos(toe));
        twoBone(THREE, b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], hip.clone().add(gap), bend);
        const q = new THREE.Quaternion().setFromAxisAngle(up, toe).multiply(rest.q[S + 'Foot']);
        if (drive > 0) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(toe), 0, -Math.sin(toe)), 0.35 * drive));
        b[S + 'Foot'].quaternion.copy(b[S + 'Foot'].parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
        b[S + 'Foot'].updateWorldMatrix(false, true);
        foot.turn = q;
    }
}

function plantFeet(THREE, glbState, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    if (!b.hips || ['l', 'r'].some((S) => ['UpLeg', 'Leg', 'Foot'].some((k) => !b[S + k]))) return;
    const free = !state.grounded || state.jumpPhase !== 'NONE' || state.vault?.active || state.parkour?.active || state.dodge?.active
        || state.wallMove || state.isMounted;
    const striking = state.combo?.active || state.actionAttack?.active;
    const u = state.actionAttack?.active ? state.actionAttack.u || 0 : state.combo?.active ? state.combo.time / Math.max(0.01, state.combo.duration) : 0;
    const mem = glbState.plant || (glbState.plant = { l: {}, r: {}, still: 0 });
    // boxing() sets bare-handed footwork itself
    if (free || (glbState.box?.w || 0) > 0.3) { mem.l = {}; mem.r = {}; glbState.fight = glbState.settle = null; return; }
    const standing = Math.hypot(state.vel.x, state.vel.z) < 4.5;   // a lunge moves him; a flat-out run keeps its own legs
    if (striking && standing && !glbState.onTheMove && !/crossbow|rifle/.test(state.weaponType || '')) { mem.l = {}; mem.r = {}; mem.rear = null; glbState.footOut = 1; fightingFeet(THREE, glbState, state); return; }
    // coming out of a blow the feet stay where it left them, and turn back into the stance over a few frames
    if (glbState.fight) {
        for (const S of ['l', 'r']) mem[S] = { at: { x: glbState.fight[S].at.x, z: glbState.fight[S].at.z } };
        glbState.fightTurn = { l: glbState.fight.l.turn, r: glbState.fight.r.turn };
        glbState.settle = { from: glbState.fight.weight, t: 0 };
        glbState.fight = null;
    }
    if (striking && !glbState.onTheMove) {
        // the step of a blow: the rear foot holds the ground while the lead foot picks up and travels
        const wp = (n) => n.getWorldPosition(new THREE.Vector3());
        glbState.root.updateWorldMatrix(true, true);
        const fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
        const ahead = (S) => wp(b[S + 'Foot']).dot(fwd);
        if (!mem.rear || u < mem.u) { mem.rear = ahead('l') < ahead('r') ? 'l' : 'r'; mem.pin = wp(b[mem.rear + 'Foot']); }
        mem.u = u;
        const lead = mem.rear === 'l' ? 'r' : 'l', lift = Math.sin(Math.PI * THREE.MathUtils.clamp((u - 0.20) / 0.30, 0, 1)) * 0.10;
        for (const S of ['l', 'r']) {
            const ankle = wp(b[S + 'Foot']);
            const top = (glbState.groundY ?? state.pos.y) + 0.09 + 0.14;
            if (ankle.y > top) ankle.y = top;
            if (S === lead) ankle.y += lift;
            else {
                const hold = 1 - THREE.MathUtils.smoothstep(u, 0.52, 0.80);
                const gap = Math.hypot(mem.pin.x - ankle.x, mem.pin.z - ankle.z), most = gap > 0.55 ? 0.55 / gap : 1;
                ankle.x += (mem.pin.x - ankle.x) * hold * most; ankle.z += (mem.pin.z - ankle.z) * hold * most;
                mem[S] = { at: { x: ankle.x, z: ankle.z } };
            }
            const turn = b[S + 'Foot'].getWorldQuaternion(new THREE.Quaternion());
            const hip = wp(b[S + 'UpLeg']), now = wp(b[S + 'Foot']);
            const bend = wp(b[S + 'Leg']).sub(hip.add(now).multiplyScalar(0.5)).addScaledVector(fwd, 0.08);
            twoBone(THREE, b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], ankle, bend);
            b[S + 'Foot'].quaternion.copy(b[S + 'Foot'].parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turn));
            b[S + 'Foot'].updateWorldMatrix(false, true);
        }
        mem[lead] = {};
        return;
    }
    mem.rear = null;
    const speed = Math.hypot(state.vel.x, state.vel.z), floor = (glbState.groundY ?? state.pos.y) + 0.09;
    const weight = () => {
        glbState.root.updateWorldMatrix(true, true);
        const h = b.hips.getWorldPosition(new THREE.Vector3()), s = Math.sin(state.yaw), c = Math.cos(state.yaw), x = h.x - state.pos.x, z = h.z - state.pos.z;
        return [x * s + z * c, x * c - z * s, h.y - floor];
    };
    // and out of a blow the hips come back under him rather than snapping there
    const settle = glbState.settle;
    if (settle?.from) {
        settle.t += dt / 0.3;
        if (!settle.off) { const now = weight(); settle.off = settle.from.map((v, i) => v - now[i]); }
        const k = 1 - THREE.MathUtils.smoothstep(settle.t, 0, 1), [f, l, h] = settle.off.map((v) => v * k), s = Math.sin(state.yaw), c = Math.cos(state.yaw);
        b.hips.position.copy(b.hips.parent.worldToLocal(b.hips.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(s * f + c * l, h, c * f - s * l))));
        if (settle.t >= 1) glbState.settle = null;
    }
    glbState.hipsWas = weight();
    mem.still = speed < 0.15 ? mem.still + dt : 0;
    const wp = (n) => n.getWorldPosition(new THREE.Vector3());
    glbState.root.updateWorldMatrix(true, true);
    for (const S of ['l', 'r']) {
        const foot = mem[S], other = mem[S === 'l' ? 'r' : 'l'], ankle = wp(b[S + 'Foot']);
        const down = ankle.y - floor < 0.06 + Math.max(0, foot.h || 0);
        if (foot.from) {                       // on its way to where the legs want it
            foot.t += dt / 0.16;
            const u = Math.min(1, foot.t), w = 1 - u * u * (3 - 2 * u);
            const to = ankle.clone();
            ankle.x += (foot.from.x - to.x) * w; ankle.z += (foot.from.z - to.z) * w;
            ankle.y += Math.sin(Math.PI * u) * 0.07;
            if (u >= 1) foot.from = null;
        } else if (foot.at) {
            const drift = Math.hypot(foot.at.x - ankle.x, foot.at.z - ankle.z);
            const rest = mem.still > 0.18 && drift > 0.07 && !other.from;
            if (!down || drift > (speed > 2 ? 0.2 : 0.32) || rest) {
                if (drift > 0.02 && drift < 0.8) { foot.from = foot.at; foot.t = 0; }
                foot.at = null;
                if (!foot.from) continue;
                ankle.x = foot.from.x; ankle.z = foot.from.z;
            } else { ankle.x = foot.at.x; ankle.z = foot.at.z; }
        } else {
            if (down) foot.at = { x: ankle.x, z: ankle.z };
            continue;
        }
        const hip = wp(b[S + 'UpLeg']), knee = wp(b[S + 'Leg']), now = wp(b[S + 'Foot']);
        const bend = knee.clone().sub(hip.clone().add(now).multiplyScalar(0.5)).addScaledVector(new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), 0.08);
        const turn = b[S + 'Foot'].getWorldQuaternion(new THREE.Quaternion());
        twoBone(THREE, b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], ankle, bend);
        b[S + 'Foot'].quaternion.copy(b[S + 'Foot'].parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turn));
        b[S + 'Foot'].updateWorldMatrix(false, true);
    }
    if (glbState.fightTurn) {
        glbState.footOut = Math.max(0, (glbState.footOut || 0) - dt / 0.22);
        for (const S of ['l', 'r']) {
            const want = b[S + 'Foot'].parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(glbState.fightTurn[S]);
            b[S + 'Foot'].quaternion.slerp(want, glbState.footOut);
            b[S + 'Foot'].updateWorldMatrix(false, true);
        }
        if (!glbState.footOut) glbState.fightTurn = null;
    }
}

// Smooth path through timed keys: rows of [time, value, value, ...].
function keyed(rows, t) {
    let i = 0;
    while (i < rows.length - 2 && t > rows[i + 1][0]) i++;
    const a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(rows.length - 1, i + 2)];
    const u = Math.min(1, Math.max(0, (t - b[0]) / (c[0] - b[0])));
    return b.slice(1).map((_, k) => {
        const m1 = (c[k + 1] - a[k + 1]) * 0.5, m2 = (d[k + 1] - b[k + 1]) * 0.5, u2 = u * u, u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * b[k + 1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c[k + 1] + (u3 - u2) * m2;
    });
}

// Arms swung fore and aft from the shoulder, never out round the sides. swing is measured from hanging
// straight down (positive forward and up), bend is the elbow, spread holds the arm off the ribs.
function swingArm(THREE, glbState, state, S, swing, bend, spread, weight) {
    const b = glbState.bones, side = S === 'l' ? 1 : -1;
    const upper = b[S + 'UpperArm'], fore = b[S + 'ForeArm'], hand = b[S + 'Hand'];
    if (!upper || !fore || !hand || weight <= 0.001) return;
    const up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    const out = up.clone().cross(fwd).normalize().multiplyScalar(side);
    const limb = (angle, lateral) => up.clone().multiplyScalar(-Math.cos(angle)).addScaledVector(fwd, Math.sin(angle)).addScaledVector(out, lateral).normalize();
    const before = [upper.quaternion.clone(), fore.quaternion.clone()];
    aimBone(THREE, upper, fore, upper.quaternion.clone(), limb(swing, spread));
    aimBone(THREE, fore, hand, fore.quaternion.clone(), limb(swing + bend, spread * 0.5));
    if (weight < 0.999) [upper, fore].forEach((n, i) => n.quaternion.copy(before[i].slerp(n.quaternion, weight)));
    upper.updateWorldMatrix(false, true);
}
// how far forward of hanging an arm is now
function armSwing(THREE, glbState, state, S) {
    const b = glbState.bones, at = (n) => n.getWorldPosition(new THREE.Vector3());
    const d = at(b[S + 'ForeArm']).sub(at(b[S + 'UpperArm'])).normalize();
    return Math.atan2(d.x * Math.sin(state.yaw) + d.z * Math.cos(state.yaw), -d.y);
}
// A jump is led by both arms together: back as the legs load, thrown forward and up through the bottom of
// the swing as they leave, then brought down in front to meet the ground.
function driveJumpArms(THREE, glbState, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    if (!b.lUpperArm || !b.rUpperArm || !b.lForeArm || !b.rForeArm || !b.lHand || !b.rHand) return;
    const free = !state.vault?.active && !state.parkour?.active && !state.dodge?.active && !state.combo?.active && !state.wallMove && !state.pivot?.active;
    const loading = free && state.jumpPhase === 'ANTIC', flying = free && state.jumpPhase === 'AIR' && Boolean(glbState.air) && Boolean(state.jumpWasStationary);
    let drive = glbState.armDrive;
    if (!drive && !loading && !flying) return;
    glbState.root.updateWorldMatrix(true, true);
    if (!drive) drive = glbState.armDrive = { l: armSwing(THREE, glbState, state, 'l'), r: armSwing(THREE, glbState, state, 'r'), bend: 0.6, weight: 0 };
    let swing = null, bend = drive.bend;
    if (loading) { swing = -0.85; bend = 0.45; }
    if (flying) { const p = glbState.air.p || 0; [swing, bend] = keyed([[0, 0.45, 0.6], [0.22, 1.35, 1.25], [0.55, 0.75, 1.3], [0.8, 0.1, 0.9], [1, -0.35, 0.55]], p); }
    const most = 15 * dt;
    if (swing !== null) for (const S of ['l', 'r']) drive[S] += THREE.MathUtils.clamp(swing - drive[S], -most, most);
    drive.bend += (bend - drive.bend) * Math.min(1, dt * 12);
    drive.weight = THREE.MathUtils.clamp(drive.weight + (swing !== null ? dt / 0.08 : -dt / 0.22), 0, 1);
    if (drive.weight <= 0) { glbState.armDrive = null; return; }
    for (const S of ['l', 'r']) {
        if (S === 'r' && !state.swordIsSheathed && state.weaponType && state.weaponType !== 'unarmed') continue;
        swingArm(THREE, glbState, state, S, drive[S], drive.bend, flying ? 0.34 : 0.16, drive.weight); // out to the sides for balance
        // the collarbone lifts with an arm that is thrown high
        const sh = b[S + 'Shoulder'], lift = 0.22 * THREE.MathUtils.smoothstep(drive[S], 1.1, 2.3) * drive.weight;
        if (sh && lift > 0.001) rotateWorld(THREE, sh, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), (S === 'l' ? 1 : -1) * lift));
    }
    glbState.root.updateWorldMatrix(true, true);
}

// A shoulder reaches back about 60 degrees from the trunk and no further.
const SHOULDER_BACK = 1.05; // radians
function limitShoulders(THREE, glbState, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    if (!b.spine || !b.neck) return;
    const held = glbState.shoulderHeld || (glbState.shoulderHeld = { l: 0, r: 0 });
    // the planted vault hand may reach behind, and a wall kick turns the body about in one go
    const free = !(state.vault?.active && state.vault.time < 0.65 * state.vault.duration) && !state.combo?.active
        && !state.pickup?.active && !state.wallMove && state.wallFace == null;
    glbState.root.updateWorldMatrix(true, true);
    const at = (n) => n.getWorldPosition(new THREE.Vector3());
    const up = at(b.neck).sub(at(b.spine)).normalize(), fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    fwd.addScaledVector(up, -fwd.dot(up)).normalize();
    const lateral = up.clone().cross(fwd).normalize();
    for (const S of ['l', 'r']) {
        const upper = b[S + 'UpperArm'], fore = b[S + 'ForeArm'];
        if (!upper || !fore) continue;
        const d = at(fore).sub(at(upper)).normalize(), angle = Math.atan2(d.dot(fwd), -d.dot(up));
        let over = 0;
        if (free && angle < -SHOULDER_BACK) {
            // an arm out to the side has no fore-and-aft angle to speak of, and one right overhead reads as far behind
            over = (-SHOULDER_BACK - angle) * THREE.MathUtils.smoothstep(Math.hypot(d.dot(fwd), d.dot(up)), 0.45, 0.8)
                * (1 - THREE.MathUtils.smoothstep(-angle, 2.0, 2.6));
        }
        held[S] += THREE.MathUtils.clamp(over - held[S], -8 * dt, 8 * dt);
        if (held[S] > 0.001) rotateWorld(THREE, upper, new THREE.Quaternion().setFromAxisAngle(lateral, -held[S]));
    }
}

// In the air the body follows the arc: a split take-off, knees up over the top, legs reaching for the ground.
// p runs from take-off (0) through the top (0.5) to touchdown (1), read from how fast she is rising or falling.
// Rows are [p, out, up, ahead] in metres: feet from the hips, hands from their own shoulder.
// Off a run the body hurdles: one leg reaching out ahead, one trailing, arms opposite. Rows are out/up/ahead.
const STRIDE = {
    leadFoot: [[0, 0.12, -0.70, 0.28], [0.2, 0.12, -0.44, 0.40], [0.45, 0.12, -0.58, 0.54], [0.7, 0.12, -0.66, 0.54], [1, 0.12, -0.86, 0.30]],
    trailFoot: [[0, 0.11, -0.84, -0.36], [0.2, 0.12, -0.66, -0.50], [0.45, 0.13, -0.48, -0.68], [0.7, 0.13, -0.56, -0.52], [1, 0.12, -0.72, -0.22]],
    frontHand: [[0, 0.08, -0.22, 0.26], [0.3, 0.04, -0.02, 0.46], [0.6, 0.08, -0.06, 0.48], [1, 0.10, -0.26, 0.36]],
    backHand: [[0, 0.12, -0.42, -0.14], [0.3, 0.17, -0.40, -0.30], [0.6, 0.17, -0.41, -0.26], [1, 0.12, -0.45, 0.06]]
};
const AIR = {
    lFoot: [[0, 0.11, -0.66, 0.38], [0.3, 0.12, -0.48, 0.34], [0.55, 0.13, -0.56, 0.24], [0.8, 0.13, -0.74, 0.22], [1, 0.12, -0.88, 0.16]],
    rFoot: [[0, 0.11, -0.82, -0.40], [0.3, 0.12, -0.52, -0.34], [0.55, 0.13, -0.56, -0.12], [0.8, 0.13, -0.74, 0.0], [1, 0.12, -0.88, 0.02]],
    // from a standstill: legs go straight as they leave the ground, fold only over the top, then reach for it again
    standFoot: [[0, 0.12, -0.93, -0.04], [0.2, 0.12, -0.90, -0.02], [0.45, 0.13, -0.62, 0.16], [0.75, 0.13, -0.76, 0.16], [1, 0.12, -0.88, 0.10]],
    // from a standstill both arms drive up in front together, then settle forward for the landing
    stand: [[0, 0.20, -0.02, 0.40], [0.3, 0.22, 0.20, 0.38], [0.55, 0.30, 0.00, 0.26], [0.8, 0.30, -0.24, 0.24], [1, 0.26, -0.34, 0.34]]
};
function poseAir(THREE, glbState, rig, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    if (['l', 'r'].some((S) => ['UpLeg', 'Leg', 'Foot', 'UpperArm', 'ForeArm', 'Hand'].some((k) => !b[S + k]))) return;
    const flying = state.jumpPhase === 'AIR' && !state.vault?.active && !state.parkour?.active && !state.dodge?.active && !state.combo?.active;
    if (!flying) { glbState.air = null; return; }
    const air = glbState.air || (glbState.air = { t: 0, top: 1 });
    air.t += dt;
    air.top = Math.max(air.top, state.vy || 0);
    // she hangs at the top, so the clock keeps the pose moving while the speed barely changes
    const p = THREE.MathUtils.clamp(0.65 * (air.top - (state.vy || 0)) / (2 * air.top) + 0.35 * air.t / Math.max(0.45, 2 * air.top / 9.81), 0, 1);
    const weight = THREE.MathUtils.smoothstep(air.t, 0, 0.14);
    air.p = p;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const up = V(0, 1, 0), fwd = V(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = up.clone().cross(fwd).normalize();
    glbState.root.updateWorldMatrix(true, true);
    const wp = (n) => n.getWorldPosition(V());
    const stride = !state.jumpWasStationary;
    // whichever foot is ahead as it leaves the ground leads the hurdle
    if (stride && !air.lead) air.lead = wp(b.lFoot).sub(wp(b.rFoot)).dot(fwd) >= 0 ? 'l' : 'r';
    const limbs = [b.lUpLeg, b.lLeg, b.rUpLeg, b.rLeg, b.lUpperArm, b.lForeArm, b.rUpperArm, b.rForeArm, b.spine].filter(Boolean);
    const before = limbs.map((n) => n.quaternion.clone());
    if (stride && b.spine) { rotateWorld(THREE, b.spine, new THREE.Quaternion().setFromAxisAngle(left, 0.24 * Math.sin(Math.PI * (0.2 + 0.8 * p)))); glbState.root.updateWorldMatrix(true, true); }
    // from a standing jump the two sides move together
    const at = (name, other) => {
        const own = keyed(AIR[name], p);
        return state.jumpWasStationary ? keyed(AIR[other], p).map((v, i) => (v + own[i]) / 2) : own;
    };
    const hips = wp(b.hips), floor = (glbState.groundY ?? state.pos.y) + 0.09;
    [['l', 1, 'r'], ['r', -1, 'l']].forEach(([S, side, O]) => {
        const [x, y, z] = stride ? keyed(S === air.lead ? STRIDE.leadFoot : STRIDE.trailFoot, p) : keyed(AIR.standFoot, p);
        const foot = hips.clone().addScaledVector(left, x * side).addScaledVector(up, y).addScaledVector(fwd, z);
        foot.y = Math.max(foot.y, floor);
        twoBone(THREE, b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], foot, fwd.clone().addScaledVector(left, 0.2 * side));
    });
    if (stride) {
        glbState.root.updateWorldMatrix(true, true);
        const armed = !state.swordIsSheathed && state.weaponType && state.weaponType !== 'unarmed';
        [['l', 1], ['r', -1]].forEach(([S, side]) => {
            if (S === 'r' && armed) return;
            const [x, y, z] = keyed(S === air.lead ? STRIDE.backHand : STRIDE.frontHand, p);
            const hand = wp(b[S + 'UpperArm']).addScaledVector(left, x * side).addScaledVector(up, y).addScaledVector(fwd, z);
            // an elbow only folds one way: with the hand behind him the point of it turns up, in front it hangs down
            const lift = THREE.MathUtils.lerp(0.5, -0.5, THREE.MathUtils.smoothstep(z, -0.12, 0.2));
            twoBone(THREE, b[S + 'UpperArm'], b[S + 'ForeArm'], b[S + 'Hand'], hand, left.clone().multiplyScalar(side * 0.6).addScaledVector(fwd, -0.8).addScaledVector(up, lift).normalize());
        });
    }
    if (weight < 0.999) limbs.forEach((n, i) => n.quaternion.copy(before[i].slerp(n.quaternion, weight)));
    glbState.root.updateWorldMatrix(true, true);
    if (state.swordIsSheathed) wearScabbard(THREE, glbState, rig, state);
}

// A shoulder roll: reach for the ground, tuck, go over the shoulder and back, come up onto the feet.
// Rows are [share of the move, hip height, how far the body has turned over (radians), spine curl,
// then feet and hands as out/up/ahead from the hips IN THE BODY'S OWN FRAME, left then right].
const ROLL = [
    [0.00, 0.90, 0.25, 0.10, 0.10, -0.82, 0.28, 0.10, -0.80, -0.30, 0.26, 0.02, 0.16, 0.26, 0.02, 0.16],
    [0.14, 0.60, 1.20, 0.45, 0.12, -0.62, 0.12, 0.12, -0.66, -0.26, 0.18, 0.40, 0.56, 0.20, 0.36, 0.52],
    [0.30, 0.52, 2.45, 0.90, 0.13, -0.36, 0.34, 0.12, -0.34, 0.26, 0.26, 0.20, 0.44, 0.22, 0.18, 0.42],
    [0.46, 0.20, 3.80, 1.00, 0.13, -0.30, 0.32, 0.13, -0.32, 0.30, 0.20, 0.00, 0.40, 0.20, 0.02, 0.40],
    [0.62, 0.36, 5.85, 0.70, 0.14, -0.30, -0.14, 0.13, -0.30, 0.30, 0.24, -0.02, 0.44, 0.24, -0.20, 0.38],
    [0.76, 0.50, 6.66, 0.35, 0.16, -0.40, -0.26, 0.14, -0.46, 0.26, 0.30, 0.00, 0.34, 0.30, -0.14, 0.32],
    [1.00, 0.90, 6.46, 0.08, 0.12, -0.86, 0.16, 0.12, -0.86, -0.12, 0.27, 0.00, 0.14, 0.27, 0.00, 0.14]
];
function poseRoll(THREE, glbState, rig, state) {
    const b = glbState.bones, bp = glbState.bindPose, dg = state.dodge;
    if (!b.hips || !bp || ['l', 'r'].some((S) => ['UpLeg', 'Leg', 'Foot', 'UpperArm', 'ForeArm', 'Hand'].some((k) => !b[S + k]))) return;
    const u = THREE.MathUtils.clamp(dg.time / dg.duration, 0, 1);
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
    const wp = (n) => n.getWorldPosition(V()), spin = (axis, angle) => Q().setFromAxisAngle(axis, angle);
    const up = V(0, 1, 0), yaw = dg.rollYaw ?? state.yaw, fwd = V(Math.sin(yaw), 0, Math.cos(yaw)), left = up.clone().cross(fwd).normalize();
    glbState.root.updateWorldMatrix(true, true);
    const at = wp(b.hips), ground = glbState.groundY ?? state.pos.y;
    Object.entries(bp).forEach(([slot, p]) => { if (b[slot]) { b[slot].quaternion.copy(p.quat); b[slot].position.copy(p.pos); } });
    glbState.root.quaternion.copy(spin(up, yaw));
    if (glbState.root.parent) glbState.root.quaternion.premultiply(glbState.root.parent.getWorldQuaternion(Q()).invert());
    glbState.root.updateWorldMatrix(true, true);
    const k = keyed(ROLL, u), [hipY, over, curl] = k;
    // the body turns about a line tipped towards one shoulder, so the head passes beside the ground, not onto it
    const tipped = left.clone().addScaledVector(fwd, 0.22 * Math.sin(THREE.MathUtils.clamp(u / 0.62, 0, 1) * Math.PI)).normalize();
    // the right shoulder drops into it and the head tucks away to the left, so he goes over the shoulder
    const onShoulder = THREE.MathUtils.smoothstep(u, 0.06, 0.2) * (1 - THREE.MathUtils.smoothstep(u, 0.48, 0.72));
    const turn = spin(fwd, 0.62 * onShoulder).multiply(spin(tipped, over));
    rotateWorld(THREE, b.hips, turn);
    const bodyLeft = left.clone().applyQuaternion(turn);
    [[b.spine, 0.45], [b.chest, 0.55], [b.neck, 0.35], [b.head, 0.25]].forEach(([bone, share]) => { if (bone) rotateWorld(THREE, bone, spin(bodyLeft, curl * share)); });
    if (b.neck) rotateWorld(THREE, b.neck, spin(fwd, 0.45 * onShoulder));
    if (b.head) rotateWorld(THREE, b.head, spin(fwd, 0.2 * onShoulder));
    const hips = V(at.x, ground + hipY, at.z);
    b.hips.position.copy(b.hips.parent.worldToLocal(hips.clone()));
    b.hips.updateWorldMatrix(true, true);
    const local = (x, y, z) => V().addScaledVector(left, x).addScaledVector(up, y).addScaledVector(fwd, z).applyQuaternion(turn).add(hips);
    [['l', 1, 3], ['r', -1, 6]].forEach(([S, side, i], n) => {
        const foot = local(k[i] * side, k[i + 1], k[i + 2]);
        foot.y = Math.max(foot.y, ground + 0.09);
        twoBone(THREE, b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], foot, fwd.clone().addScaledVector(up, 0.4).addScaledVector(left, 0.25 * side).applyQuaternion(turn));
        const j = 9 + n * 3, hand = local(k[j] * side, k[j + 1], k[j + 2]);
        hand.y = Math.max(hand.y, ground + 0.07);
        twoBone(THREE, b[S + 'UpperArm'], b[S + 'ForeArm'], b[S + 'Hand'], hand, left.clone().multiplyScalar(side).addScaledVector(fwd, -0.4).applyQuaternion(turn));
    });
    // nothing sinks into the floor: lift the whole body by however far the lowest part would go under
    glbState.root.updateWorldMatrix(true, true);
    const low = Math.max(...[[b.head, 0.13], [b.chest, 0.15], [b.hips, 0.14], [b.lFoot, 0.08], [b.rFoot, 0.08], [b.lLeg, 0.07], [b.rLeg, 0.07], [b.lUpperArm, 0.09], [b.rUpperArm, 0.09]]
        .map(([bone, room]) => (bone ? ground + room - wp(bone).y : -1)));
    if (low > 0) glbState.root.position.y += low;
    glbState.root.updateWorldMatrix(true, true);
    if (state.swordIsSheathed) wearScabbard(THREE, glbState, rig, state);
}

// Dodges: load, push off, plant and recover. Rows are [share of the move, hip height, hips ahead, hips left,
// lean, roll, right foot (ahead, up, left), left foot, left hand, right hand].
// The side step is written for a move to the left; to the right is the mirror image.
const DODGE_SIDE = [
    [0.00, 0.95, 0, 0.00, 0.12, 0.00, 0.02, 0, -0.13, 0.02, 0, 0.13, 0.24, 1.04, 0.24, 0.26, 1.04, -0.20],
    [0.18, 0.78, 0, -0.07, 0.30, -0.16, 0.00, 0, -0.24, 0.02, 0, 0.16, 0.30, 0.95, 0.30, 0.30, 0.95, -0.24],
    [0.42, 0.82, 0, 0.12, 0.22, 0.30, -0.04, 0.03, -0.42, 0.06, 0.14, 0.46, 0.16, 0.98, 0.60, 0.36, 1.10, 0.02],
    [0.68, 0.70, 0, 0.02, 0.36, -0.20, -0.02, 0.05, -0.14, 0.08, 0, 0.44, 0.34, 0.88, 0.40, 0.24, 0.92, -0.38],
    [1.00, 0.95, 0, 0.00, 0.12, 0.00, 0.02, 0, -0.14, 0.04, 0, 0.14, 0.24, 1.02, 0.24, 0.26, 1.02, -0.20]
];
const DODGE_BACK = [
    // hands are a fighter's guard: fists up in front of the chest, left leading, never wider than the elbows
    [0.00, 0.95, 0.00, 0, 0.12, 0, 0.00, 0, -0.13, 0.04, 0, 0.13, 0.06, 0.92, 0.24, 0.04, 0.92, -0.24],
    [0.18, 0.76, 0.06, 0, 0.38, 0, -0.08, 0, -0.15, 0.10, 0, 0.15, 0.20, 0.96, 0.27, 0.10, 0.94, -0.27],
    [0.45, 0.88, -0.12, 0, 0.30, 0, -0.26, 0.14, -0.15, 0.34, 0.16, 0.15, 0.26, 1.06, 0.25, 0.12, 1.02, -0.26],
    [0.70, 0.66, -0.04, 0, 0.42, 0, -0.34, 0, -0.17, 0.24, 0, 0.17, 0.18, 0.86, 0.27, 0.08, 0.84, -0.27],
    [1.00, 0.94, 0.00, 0, 0.14, 0, -0.10, 0, -0.14, 0.08, 0, 0.14, 0.08, 0.92, 0.22, 0.06, 0.92, -0.22]
];
function poseDodge(THREE, glbState, rig, state) {
    const dg = state.dodge;
    if (!canPose(glbState)) return;
    const u = THREE.MathUtils.clamp(dg.time / dg.duration, 0, 1), ease = THREE.MathUtils.smoothstep;
    // the back step ends in its own standing pose, so it holds to the end; the animation underneath throws the arms up
    const weight = ease(u, 0, 0.14) * (1 - (dg.kind === 'back' ? 0 : ease(u, 0.86, 1)));
    if (weight <= 0.001) return;
    const back = dg.kind === 'back', m = back || dg.dir > 0 ? 1 : -1;
    const v = keyed(back ? DODGE_BACK : DODGE_SIDE, u);
    const foot = (j) => ({ f: v[j], h: Math.max(0, v[j + 1]), l: v[j + 2] * m, pitch: v[j + 1] > 0.05 ? 0.4 : 0 });
    const hand = (j) => ({ at: [v[j], v[j + 1], v[j + 2] * m], ...(back ? { elbow: -0.5, out: 0.3 } : null) }); // elbows tucked
    const right = foot(5), leftFoot = foot(8);
    const armed = !state.swordIsSheathed && state.weaponType !== 'unarmed';
    poseFigure(THREE, glbState, rig, state, {
        hipHeight: v[0], hipAhead: v[1], hipLeft: v[2] * m, lean: v[3], roll: v[4] * m, look: 0,
        feet: m > 0 ? [leftFoot, right] : [right, leftFoot],
        arms: armed ? null : (m > 0 ? [hand(11), hand(14)] : [hand(14), hand(11)])
    }, weight);
}

// Jump at the wall, one foot on it, catch the edge, pull up, get a knee over and rise.
const CLIMB_TIME = 1.84;
// The last strides at a wall: both arms swing back together, then are thrown forward and up into the reach.
function climbRunUp(THREE, glbState, state, u) {
    const b = glbState.bones;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const up = V(0, 1, 0), fwd = V(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = up.clone().cross(fwd).normalize();
    const weight = THREE.MathUtils.smoothstep(state.parkour.time, 0, 0.09); // by the clock: the run-up can be long
    if (weight <= 0.001) return;
    glbState.root.updateWorldMatrix(true, true);
    const arms = [b.lUpperArm, b.lForeArm, b.rUpperArm, b.rForeArm], before = arms.map((n) => n.quaternion.clone());
    for (const S of ['l', 'r']) {
        const [swing, bend] = keyed([[0, 0.1, 1.1], [0.5, -0.2, 0.9], [1, 0.9, 0.9]], Math.min(1, u));
        swingArm(THREE, glbState, state, S, swing, bend, 0.2, 1);
    }
    if (weight < 0.999) arms.forEach((n, i) => n.quaternion.copy(before[i].slerp(n.quaternion, weight)));
    glbState.root.updateWorldMatrix(true, true);
}

function poseClimb(THREE, glbState, rig, state) {
    const b = glbState.bones, bp = glbState.bindPose, pk = state.parkour;
    if (!b.hips || !bp || ['l', 'r'].some((S) => ['UpLeg', 'Leg', 'Foot', 'UpperArm', 'ForeArm', 'Hand'].some((k) => !b[S + k]))) return;
    const t = pk.time - pk.approachDur;
    const weight = THREE.MathUtils.smoothstep(t, 0, 0.16) * (1 - THREE.MathUtils.smoothstep(t, CLIMB_TIME - 0.12, CLIMB_TIME));
    if (t < 0.16) climbRunUp(THREE, glbState, state, pk.time / Math.max(0.01, pk.approachDur));
    if (weight <= 0.001) return;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
    // written facing +Z at a wall on z = 0: D turns a direction to the real wall, P places a point on it
    const face = pk.face, up = V(0, 1, 0), left = V(Math.cos(face.yaw), 0, -Math.sin(face.yaw)), fwd = V(Math.sin(face.yaw), 0, Math.cos(face.yaw));
    const D = (x, y, z) => left.clone().multiplyScalar(x).addScaledVector(fwd, z).setY(y);
    const P = (x, y, z) => D(x, y, z).add(V(face.x, 0, face.z));
    const G = pk.startPos.y, H = pk.top, rise = H - G;
    glbState.root.updateWorldMatrix(true, true);
    const before = Object.values(b).filter((bone) => bone?.isObject3D).map((bone) => [bone, bone.quaternion.clone(), bone.position.clone()]);
    Object.entries(bp).forEach(([slot, p]) => { if (b[slot]) { b[slot].quaternion.copy(p.quat); b[slot].position.copy(p.pos); } });
    glbState.root.updateWorldMatrix(true, true);
    const stand = Math.min(glbState.biped.standHips, 1.05);
    const grips = { l: handFrame(THREE, b, 'l'), r: handFrame(THREE, b, 'r') };

    // hips: height above the start, distance from the wall face, forward lean
    const [hy, hz, lean] = keyed([
        [0.00, stand - 0.16, -1.00, 0.30], [0.25, rise - 1.20, -0.57, 0.08], [0.48, rise - 1.02, -0.55, -0.04],
        [0.80, rise - 0.70, -0.57, 0.14], [1.15, rise + 0.06, -0.54, 0.50], [1.42, rise + 0.48, -0.10, 0.85],
        [1.62, rise + 0.76, 0.30, 0.50], [CLIMB_TIME, rise + stand - 0.07, 0.56, 0.24]], t);
    // on a low wall nothing goes under the ground
    const hips = P(0, G + Math.max(hy, stand - 0.34), hz);
    const turn = Q().setFromAxisAngle(left, lean);
    rotateWorld(THREE, b.hips, turn);
    // back arches into the reach, rounds over the edge; eyes go up to the ledge, then down over it
    const [arch, look, tip] = keyed([[0.00, 0.06, -0.24, 0.0], [0.25, -0.20, -0.38, 0.05], [0.50, -0.14, -0.22, -0.07],
        [0.80, 0.10, -0.26, 0.08], [1.15, 0.22, 0.20, 0.10], [1.45, 0.14, 0.34, -0.08], [CLIMB_TIME, 0.0, 0.0, 0.0]], t);
    [[b.spine, 0.45], [b.chest, 0.55]].forEach(([bone, share]) => {
        if (bone) rotateWorld(THREE, bone, Q().setFromAxisAngle(left, arch * share).multiply(Q().setFromAxisAngle(fwd, tip * share)));
    });
    const level = Q().slerp(turn.clone().invert(), 0.6).premultiply(Q().setFromAxisAngle(left, look - arch * 0.5));
    if (b.neck) rotateWorld(THREE, b.neck, Q().slerp(level, 0.55));
    if (b.head) rotateWorld(THREE, b.head, Q().slerp(level, 0.45));
    b.hips.position.copy(b.hips.parent.worldToLocal(hips.clone()));
    b.hips.updateWorldMatrix(true, true);

    // feet: [height above start, distance from the wall face]; the right leads up the wall
    const foot = (rows, side) => {
        const [fy, fz] = keyed(rows, t);
        return P(side * 0.13, G + Math.max(fy, 0.09), fz);
    };
    const rFoot = foot([[0.00, 0.10, -0.80], [0.24, rise - 1.45, -0.36], [0.50, rise - 1.28, -0.36], [0.85, rise - 1.05, -0.37],
        [1.15, rise - 0.45, -0.37], [1.30, rise + 0.20, -0.34], [1.44, rise + 0.32, 0.14], [1.62, rise + 0.14, 0.66], [CLIMB_TIME, rise + 0.08, 0.86]], -1);
    const lFoot = foot([[0.00, 0.10, -1.20], [0.24, 0.34, -0.66], [0.50, rise - 1.80, -0.38], [0.85, rise - 1.25, -0.37],
        [1.15, rise - 0.80, -0.38], [1.42, rise - 0.15, -0.37], [1.52, rise + 0.40, -0.12], [1.62, rise + 0.34, 0.02], [CLIMB_TIME, rise + 0.22, 0.24]], 1);
    const knee = fwd.clone().addScaledVector(up, 0.25);
    const open = 0.55 + 0.35 * THREE.MathUtils.smoothstep(t, 0.55, 0.85) * (1 - THREE.MathUtils.smoothstep(t, 1.3, 1.6));
    twoBone(THREE, b.rUpLeg, b.rLeg, b.rFoot, rFoot, knee.clone().addScaledVector(left, -open));
    twoBone(THREE, b.lUpLeg, b.lLeg, b.lFoot, lFoot, knee.clone().addScaledVector(left, open));
    if (t > 1.36) liftToes(THREE, b, H + 0.02); // standing on the top, not through it

    // hands: up to the edge, stay on it through the pull and press, then let go to stand
    [['r', -1, 0.04], ['l', 1, 0]].forEach(([S, side, late]) => {
        const shoulder = b[S + 'UpperArm'].getWorldPosition(V());
        const edge = P(side * 0.29, H + 0.045, -0.035); // wrist just short of the lip, hand lying over it
        const loose = shoulder.clone().add(D(side * 0.06, -0.20, 0.34)); // where the run-up leaves it
        const on = THREE.MathUtils.smoothstep(t, 0.10 + late, 0.38 + late) * (1 - THREE.MathUtils.smoothstep(t, 1.50, 1.74));
        const raise = shoulder.clone().add(D(side * 0.10, 0.40, 0.30));
        // after letting go, the arms swing opposite the legs: left forward with the right foot
        if (t > 1.0) loose.addScaledVector(fwd, side > 0 ? 0.02 : -0.52).addScaledVector(up, side > 0 ? 0 : -0.16);
        const target = loose.lerp(t < 1.0 ? raise.lerp(edge, THREE.MathUtils.smoothstep(t, 0.30 + late, 0.52 + late)) : edge, on);
        // elbows out and down while hanging, back while pressing up
        const pole = left.clone().multiplyScalar(0.45 * side).addScaledVector(fwd, -0.9).addScaledVector(up, -0.5)
            .lerp(left.clone().multiplyScalar(0.9 * side).addScaledVector(fwd, -0.15).addScaledVector(up, -0.9), 1 - THREE.MathUtils.smoothstep(t, 0.5, 0.85));
        twoBone(THREE, b[S + 'UpperArm'], b[S + 'ForeArm'], b[S + 'Hand'], target, pole);
        // reaching: fingers up, palm to the wall; at the catch the hand folds over the lip, palm down
        const away = b[S + 'Hand'].getWorldPosition(V()).distanceTo(edge);
        const over = t > 1.0 ? 1 : 1 - THREE.MathUtils.smoothstep(away, 0.04, 0.22);
        layHand(THREE, b, S, grips[S], D(-side * 0.12, 1, 0.3).lerp(D(-side * 0.12, -0.08, 1), over),
            D(0, 0, 1).lerp(D(0, -1, 0), over), on);
    });

    if (weight < 0.999) {
        before.forEach(([bone, q, p]) => { bone.quaternion.copy(q.slerp(bone.quaternion, weight)); bone.position.copy(p.lerp(bone.position, weight)); });
    }
    glbState.root.updateWorldMatrix(true, true);
    if (state.swordIsSheathed) wearScabbard(THREE, glbState, rig, state);
}

// A hand's own axes, read while the skeleton stands in its bind pose (arms out, palms down).
// Jumping or falling, the wrists cock back (knuckles up, palms down and ahead). They only fold the other
// way when a move asks for it: a ledge grab or a hand braced on something.
function poseWrists(THREE, glbState, state) {
    const b = glbState.bones, bp = glbState.bindPose;
    if (!bp || !b.lHand || !b.rHand || !b.lForeArm || !b.rForeArm) return;
    const falling = (state.jumpPhase === 'AIR' || state.jumpPhase === 'LAND')
        && !state.vault?.active && !state.parkour?.active && !state.dodge?.active && !state.combo?.active && !state.wallMove;
    const dt = glbState.dt || 1 / 60;
    glbState.wristW = (glbState.wristW || 0) + ((falling ? 1 : 0) - (glbState.wristW || 0)) * Math.min(1, dt * 12);
}

function handFrame(THREE, b, S) {
    const hand = b[S + 'Hand'], V = () => new THREE.Vector3();
    const fingers = hand.getWorldPosition(V()).sub(b[S + 'ForeArm'].getWorldPosition(V())).normalize();
    const palm = new THREE.Vector3(0, -1, 0).addScaledVector(fingers, fingers.y).normalize();
    const basis = new THREE.Matrix4().makeBasis(fingers, palm, fingers.clone().cross(palm));
    return new THREE.Quaternion().setFromRotationMatrix(basis).invert().multiply(hand.getWorldQuaternion(new THREE.Quaternion()));
}
// Turn a hand so its fingers and palm face the given directions.
function layHand(THREE, b, S, frame, fingers, palm, amount) {
    if (amount <= 0.001) return;
    const f = fingers.clone().normalize(), n = palm.clone().addScaledVector(f, -palm.dot(f)).normalize();
    const want = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, n, f.clone().cross(n))).multiply(frame);
    const hand = b[S + 'Hand'];
    hand.parent.updateWorldMatrix(true, false);
    const local = hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(want);
    hand.quaternion.slerp(local, amount);
    hand.updateWorldMatrix(false, true);
}

// Knees take the weight: sink before a climb and hard on landing, with the feet staying where they are.
// Touching down: the arms swing forward and out against the drop, and the eyes stay on the path.
function poseLand(THREE, glbState, rig, state) {
    const b = glbState.bones;
    if (state.jumpPhase !== 'LAND' || !b.head || !b.neck || ['l', 'r'].some((S) => ['UpperArm', 'ForeArm', 'Hand'].some((k) => !b[S + k]))) return;
    const u = THREE.MathUtils.clamp(state.jumpTimerVal / Math.max(0.05, state.jumpLandDur || 0.45), 0, 1), ease = THREE.MathUtils.smoothstep;
    const weight = ease(u, 0, 0.18) * (1 - ease(u, 0.55, 1));
    if (weight <= 0.001) return;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const up = V(0, 1, 0), fwd = V(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = up.clone().cross(fwd).normalize();
    glbState.root.updateWorldMatrix(true, true);
    // the trunk folds over the landing to soak it up, head still on the way ahead, arms low and a little out
    if (b.spine) rotateWorld(THREE, b.spine, new THREE.Quaternion().setFromAxisAngle(left, 0.04 * weight));
    glbState.root.updateWorldMatrix(true, true);
    for (const bone of [b.neck, b.head]) rotateWorld(THREE, bone, new THREE.Quaternion().setFromAxisAngle(left, -0.22 * weight));
    [['l', 1], ['r', -1]].forEach(([S, side]) => {
        if (S === 'r' && !state.swordIsSheathed && state.weaponType && state.weaponType !== 'unarmed') return;
        const arm = [b[S + 'UpperArm'], b[S + 'ForeArm']], before = arm.map((n) => n.quaternion.clone());
        const hand = b[S + 'UpperArm'].getWorldPosition(V()).addScaledVector(left, 0.30 * side).addScaledVector(up, -0.46).addScaledVector(fwd, 0.10);
        twoBone(THREE, arm[0], arm[1], b[S + 'Hand'], hand, left.clone().multiplyScalar(0.3 * side).addScaledVector(fwd, -0.9).addScaledVector(up, -0.6));
        arm.forEach((n, i) => n.quaternion.copy(before[i].slerp(n.quaternion, weight)));
    });
    glbState.root.updateWorldMatrix(true, true);
}

// Weight: the trunk leans into a start and back against a stop, and a hard stop from a run sinks into the legs.
function poseMomentum(THREE, glbState, rig, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    if (!b.spine || !b.chest) return;
    const speed = Math.hypot(state.vel.x, state.vel.z), accel = (speed - (glbState.momentumSpeed ?? speed)) / dt;
    glbState.momentumSpeed = speed;
    glbState.topSpeed = Math.max(speed, (glbState.topSpeed || 0) - 14 * dt);
    const free = state.grounded && state.jumpPhase === 'NONE' && !state.isMounted && !state.combo?.active && !state.dodge?.active
        && !state.vault?.active && !state.parkour?.active && !state.pivot?.active && !state.wallMove;
    const want = free ? THREE.MathUtils.clamp(accel * (accel > 0 ? 0.022 : 0.009), -0.24, 0.17) : 0;
    const lean = glbState.momentum = (glbState.momentum || 0) + (want - (glbState.momentum || 0)) * (1 - Math.exp(-9 * dt));
    if (free && accel < -12 && glbState.topSpeed > 4.5 && !glbState.impact) glbState.impact = { t: 0, depth: 0.15, hold: 0.08 };
    if (Math.abs(lean) < 0.004) return;
    glbState.root.updateWorldMatrix(true, true);
    const left = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
    rotateWorld(THREE, b.spine, new THREE.Quaternion().setFromAxisAngle(left, lean * 0.6));
    rotateWorld(THREE, b.chest, new THREE.Quaternion().setFromAxisAngle(left, lean * 0.4));
    if (b.head) rotateWorld(THREE, b.head, new THREE.Quaternion().setFromAxisAngle(left, -lean * 0.6));
    glbState.root.updateWorldMatrix(true, true);
}

function crouchImpact(THREE, glbState, rig, state) {
    const b = glbState.bones;
    if (!b.hips || ['l', 'r'].some((S) => ['UpLeg', 'Leg', 'Foot'].some((k) => !b[S + k]))) return;
    const dt = glbState.dt || 1 / 60, pk = state.parkour, vt = state.vault;
    const landing = (vt?.active && vt.time / vt.duration > 0.8) || (pk?.active && pk.time - pk.approachDur > CLIMB_TIME - 0.3);
    if (landing && !glbState.wasLanding) glbState.impact = { t: 0, depth: pk?.active ? ((pk.entrySpeed || 0) > 1.5 ? 0.07 : 0.22) : 0.17, hold: 0.02 };
    glbState.wasLanding = landing;
    let drop = 0, plant = 0;
    const hit = glbState.impact;
    if (hit) {
        hit.t += dt;
        const ease = THREE.MathUtils.smoothstep;
        drop = hit.depth * ease(hit.t, 0, 0.17) * (1 - ease(hit.t, 0.17 + hit.hold, 0.45 + hit.hold));
        plant = drop / hit.depth; // both feet come under her to take it
        if (hit.t > 0.5 + hit.hold) glbState.impact = null;
    }
    // going straight into the next vault takes over from the last landing
    if (vt?.active && vt.time / vt.duration < 0.8) {
        const gone = 1 - THREE.MathUtils.smoothstep(vt.time / vt.duration, 0, 0.14);
        drop *= gone; plant *= gone;
    }
    // loading the legs just before jumping at the wall
    const toTake = pk?.active ? pk.time - pk.approachDur : 9;
    if (toTake > -0.22 && toTake < 0.14) drop = Math.max(drop, 0.22 * Math.sin((toTake + 0.22) / 0.36 * Math.PI));
    if (drop < 0.005) return;
    glbState.root.updateWorldMatrix(true, true);
    const wp = (n) => n.getWorldPosition(new THREE.Vector3());
    const feet = [wp(b.lFoot), wp(b.rFoot)], turns = [b.lFoot, b.rFoot].map((f) => f.getWorldQuaternion(new THREE.Quaternion()));
    const fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = new THREE.Vector3(0, 1, 0).cross(fwd);
    const hips = wp(b.hips);
    hips.y -= drop; hips.addScaledVector(fwd, -0.3 * drop);
    b.hips.position.copy(b.hips.parent.worldToLocal(hips.clone()));
    b.hips.updateWorldMatrix(true, true);
    [['l', 1], ['r', -1]].forEach(([S, side], i) => {
        const under = hips.clone().addScaledVector(left, 0.16 * side).addScaledVector(fwd, 0.3 * drop + 0.14 * side);
        under.y = (pk?.active && pk.time - pk.approachDur > 1 ? pk.top : (glbState.groundY ?? state.pos.y)) + 0.09;
        feet[i].lerp(under, 0.85 * plant);
        twoBone(THREE, b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], feet[i], fwd.clone().addScaledVector(left, 0.35 * side));
        const foot = b[S + 'Foot'];
        foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turns[i]));
    });
    glbState.root.updateWorldMatrix(true, true);
    if (state.swordIsSheathed) wearScabbard(THREE, glbState, rig, state);
}

// Walk, jog and sprint taken from the user's reference clip. Each gait gives its rhythm and poses;
// speeds in between are blended. Phase 0 is the left heel landing, the right leg runs half a cycle later.
const GAITS = [
    { speed: 1.65, level: 0.14, period: 1.0, stance: 0.58, front: 0.42, toeOff: 0.09, drop: 0.05, bob: 0.022, lean: 0.06, look: 0.0, twist: 0.07, wide: 0.095,
      swing: [[0.0, 0, 0.09, 0.55], [0.3, -0.30, 0.14, 0.45], [0.62, 0.08, 0.09, 0.0], [1.0, 0, 0, -0.25]],
      arm: [-0.30, 0.40, 0.18, 0.55, 0.13, 0.11] },
    { speed: 3.6, level: 0.04, period: 0.76, stance: 0.31, front: 0.31, toeOff: 0.16, drop: 0.09, bob: -0.035, lean: 0.28, look: 0.08, twist: 0.15, wide: 0.09,
      swing: [[0.0, 0, 0.16, 0.7], [0.28, -0.50, 0.44, 1.2], [0.55, -0.08, 0.34, 0.45], [0.8, 0.30, 0.16, -0.1], [1.0, 0, 0, -0.15]],
      arm: [-0.52, 0.48, 1.20, 1.55, 0.15, 0.05] },
    { speed: 6.15, level: 0.08, period: 0.6, stance: 0.25, front: 0.32, toeOff: 0.2, drop: 0.11, bob: -0.035, lean: 0.95, look: 0.24, twist: 0.22, wide: 0.085,
      swing: [[0.0, 0, 0.2, 0.8], [0.25, -0.70, 0.56, 1.5], [0.5, -0.12, 0.58, 0.9], [0.74, 0.46, 0.40, 0.0], [1.0, 0, 0, -0.1]],
      arm: [-0.78, 1.18, 1.20, 1.62, 0.17, 0.02] }
];
const PIVOT_TIME = 1.1, SPINE_TWIST = 0.8;
// how much of the gait's sway, twist and bounce is kept: the body should read as walking, not rocking
const CALM = { twist: 0.5, roll: 0.35, bob: 0.55 };
// time, hip height, hip ahead, lean, roll, rear leg (ahead, up, left), front leg, left hand, right hand. Turn to the left;
// a turn to the right is the mirror image. Hips and feet are measured along the OLD line of travel, so a planted foot
// stays where it is while the body turns over it; hands are measured from whichever way the chest faces.
const PIVOT = [
    [0.00, 0.82, 0.00, 0.60, 0.00, 0.30, 0.10, -0.10, -0.35, 0.25, 0.10, -0.35, 1.00, 0.36, 0.35, 1.00, -0.30],
    [0.17, 0.70, -0.06, 0.35, -0.05, 0.64, 0.00, -0.12, -0.24, 0.14, 0.18, 0.10, 0.85, 0.55, 0.15, 0.95, -0.60],
    [0.34, 0.42, 0.02, 1.45, 0.25, 0.68, 0.00, -0.08, -0.36, 0.03, 0.16, 0.40, 0.04, 0.34, -0.20, 0.80, -0.55],
    [0.50, 0.42, 0.06, 1.55, 0.12, 0.68, 0.06, 0.00, -0.30, 0.07, 0.00, 0.40, 0.04, 0.30, 0.10, 0.45, -0.45],
    [0.66, 0.64, 0.10, 1.42, 0.00, 0.68, 0.14, 0.11, -0.20, 0.00, -0.16, 0.44, 0.03, 0.22, 0.44, 0.03, -0.22],
    [0.82, 0.76, 0.04, 1.52, 0.00, 0.68, 0.14, 0.11, -0.20, 0.00, -0.16, 0.44, 0.03, 0.22, 0.44, 0.03, -0.22],
    [0.96, 0.72, -0.02, 1.10, 0.00, 0.12, 0.30, 0.11, -0.20, 0.00, -0.14, 0.46, 1.00, 0.30, -0.35, 0.90, -0.30],
    [PIVOT_TIME, 0.80, -0.06, 0.95, 0.00, -0.42, 0.14, 0.11, -0.05, 0.08, -0.14, 0.40, 1.00, 0.30, -0.30, 0.95, -0.30]
];

// Pose the whole body from a description of it: hips, trunk, feet and arms or hands.
function poseFigure(THREE, glbState, rig, state, fig, weight) {
    const b = glbState.bones, bp = glbState.bindPose;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
    const wp = (n) => n.getWorldPosition(V()), spin = (axis, angle) => Q().setFromAxisAngle(axis, angle);
    const up = V(0, 1, 0), heading = fig.heading ?? state.yaw;
    const dir = (yaw) => V(Math.sin(yaw), 0, Math.cos(yaw)), side_ = (yaw) => up.clone().cross(dir(yaw)).normalize();
    const ahead = dir(heading), left = side_(heading);
    glbState.root.updateWorldMatrix(true, true);
    const before = Object.values(b).filter((bone) => bone?.isObject3D).map((bone) => [bone, bone.quaternion.clone(), bone.position.clone()]);
    const origin = wp(b.hips), ground = glbState.groundY ?? state.pos.y; // posY carries the height; pos.y stays 0
    Object.entries(bp).forEach(([slot, p]) => { if (b[slot]) { b[slot].quaternion.copy(p.quat); b[slot].position.copy(p.pos); } });
    glbState.root.updateWorldMatrix(true, true);
    const footBind = [b.lFoot, b.rFoot].map((f) => f.getWorldQuaternion(Q()));
    const touch = fig.touch, grip = touch ? handFrame(THREE, b, touch.S) : null; // read while in the bind pose
    const stand = Math.min(glbState.biped.standHips, 1.05);
    const along = (yaw) => (f, h, l) => V(origin.x, ground + h, origin.z).addScaledVector(dir(yaw), f).addScaledVector(side_(yaw), l);
    const at = along(heading), onLine = along(fig.frame ?? heading);

    const hips = onLine(fig.hipAhead || 0, stand * fig.hipHeight, fig.hipLeft || 0);
    const swivel = spin(up, fig.yaw || 0).multiply(spin(ahead, -(fig.roll || 0))), pitch = spin(left, fig.lean * 0.35);
    const turn = swivel.multiply(pitch);
    rotateWorld(THREE, b.hips, turn.multiply(spin(up, heading - state.yaw)));
    // each segment twists about its own length and then leans about its own side: turning about the vertical
    // instead would bend a tipped-over trunk sideways. `frame` carries the trunk's facing and tilt upward.
    const frame = turn.clone().multiply(spin(up, -(heading - state.yaw))).multiply(spin(up, heading));
    [[b.spine, 0.35, 0.45], [b.chest, 0.30, 0.55]].forEach(([bone, share, twist]) => {
        const next = frame.clone().multiply(spin(up, (fig.counter || 0) * twist)).multiply(spin(V(1), fig.lean * share))
            .multiply(spin(V(0, 0, 1), (fig.counterRoll || 0) * 0.5));
        if (bone) rotateWorld(THREE, bone, next.clone().multiply(frame.clone().invert()));
        frame.copy(next);
    });
    // the head stays on the path whatever the trunk is doing
    const gaze = spin(left, (fig.look || 0) - fig.lean), unturn = spin(up, -((fig.yaw || 0) + (fig.counter || 0)) * 0.8);
    [[b.neck, 0.55], [b.head, 0.45]].forEach(([bone, share]) => { if (bone) rotateWorld(THREE, bone, Q().slerp(unturn.clone().multiply(gaze), share)); });
    b.hips.position.copy(b.hips.parent.worldToLocal(hips.clone()));
    b.hips.updateWorldMatrix(true, true);
    // leaning far over, the shoulders' turn swings the head from side to side: bring the trunk back over the path
    if (fig.steady && b.spine && b.neck) {
        const lever = wp(b.neck).sub(wp(b.spine)), off = wp(b.neck).sub(hips).dot(left);
        rotateWorld(THREE, b.spine, spin(ahead, fig.steady * off / Math.max(0.2, lever.length())));
        b.spine.updateWorldMatrix(true, true);
    }
    // the eyes hold the line ahead: the trunk's twist and roll reach the head only faintly
    if (glbState.headRest) {
        const steady = spin(left, fig.look || 0).multiply(spin(up, fig.headYaw ?? heading)).multiply(glbState.headRest).slerp(b.head.getWorldQuaternion(Q()), 0.2);
        b.head.quaternion.copy(b.head.parent.getWorldQuaternion(Q()).invert().multiply(steady));
        b.head.updateWorldMatrix(false, true);
    }

    [['l', 1], ['r', -1]].forEach(([S, side], i) => {
        const foot = fig.feet[i], target = onLine(foot.f, foot.h + glbState.biped.ankle, foot.l);
        const facing = foot.heading ?? heading, ahead = dir(facing), left = side_(facing);
        // the knee points square off the hip-to-foot line, so a heel kicked up behind never throws it sideways
        const reach = target.clone().sub(wp(b[S + 'UpLeg'])), fwd = reach.dot(ahead), rise = reach.y;
        const pole = (fig.stride ? ahead.clone().multiplyScalar(-rise).addScaledVector(up, fwd).normalize() : ahead.clone())
            .addScaledVector(left, side * 0.12 + (foot.open || 0) * side).addScaledVector(up, foot.knee || 0);
        twoBone(THREE, b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], target, pole);
        const bone = b[S + 'Foot'];
        const flat = spin(left, foot.pitch).multiply(spin(up, facing - state.yaw)).multiply(footBind[i]);
        if (foot.sole) flat.premultiply(Q().slerp(Q().setFromUnitVectors(V(0, -1, 0), foot.sole.clone().normalize()), foot.soleAmount ?? 1)); // sole against a surface
        bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(flat));
    });

    if (fig.arms) {
        const torso = (b.neck && b.spine ? wp(b.neck).sub(wp(b.spine)).normalize() : up.clone());
        const forward = ahead.clone().addScaledVector(torso, -ahead.dot(torso)).normalize();
        [['l', 1], ['r', -1]].forEach(([S, side], i) => {
            const upper = b[S + 'UpperArm'], fore = b[S + 'ForeArm'], hand = b[S + 'Hand'], arm = fig.arms[i];
            if (!upper || !fore || !hand) return;
            if (b[S + 'Shoulder']) rotateWorld(THREE, b[S + 'Shoulder'], spin(ahead, side * (arm.raise || 0)));
            const out = left.clone().multiplyScalar(side);
            const along = wp(fore).sub(wp(upper)).normalize();
            const hinge = ahead.clone().addScaledVector(along, -ahead.dot(along)).normalize().applyQuaternion(upper.getWorldQuaternion(Q()).invert());
            if (arm.at) {
                // a hand reaching for the floor drops the shoulder with it
                const low = 1 - THREE.MathUtils.smoothstep(arm.at[1], 0.05, 0.3);
                if (b[S + 'Shoulder'] && low > 0) {
                    const sh = b[S + 'Shoulder'], to = at(arm.at[0], arm.at[1], arm.at[2]);
                    const from = wp(upper).sub(wp(sh)).normalize(), want = to.sub(wp(sh)).normalize();
                    rotateWorld(THREE, sh, Q().slerp(Q().setFromUnitVectors(from, want), 0.3 * low));
                }
                const elbow = out.clone().multiplyScalar(arm.out ?? 1).addScaledVector(ahead, -0.6).addScaledVector(up, arm.elbow ?? 0.3);
                twoBone(THREE, upper, fore, hand, at(arm.at[0], arm.at[1] + 0.03, arm.at[2]), elbow);
            } else {
                const limb = (angle, lateral) => torso.clone().multiplyScalar(-Math.cos(angle))
                    .addScaledVector(forward, Math.sin(angle)).addScaledVector(out, lateral).normalize();
                const upperTo = limb(arm.flex, arm.lat), foreTo = limb(arm.flex + arm.bend, arm.lat * 0.3 + Math.min(0, arm.lat));
                aimBone(THREE, upper, fore, upper.quaternion.clone(), upperTo);
                const fold = foreTo.clone().addScaledVector(upperTo, -foreTo.dot(upperTo));
                if (fold.lengthSq() > 0.01) {
                    const now = hinge.clone().applyQuaternion(upper.getWorldQuaternion(Q()));
                    now.addScaledVector(upperTo, -now.dot(upperTo)).normalize();
                    fold.normalize();
                    const roll = Math.atan2(now.clone().cross(fold).dot(upperTo), now.dot(fold));
                    rotateWorld(THREE, upper, spin(upperTo, THREE.MathUtils.clamp(roll, -0.9, 0.9)));
                }
                aimBone(THREE, fore, hand, fore.quaternion.clone(), foreTo);
            }
            turnThumb(THREE, glbState, S, out, 1);
        });
    } else {
        // a drawn weapon stays where the rest of the rig put the hands
        before.forEach(([bone, q, p]) => {
            if (['l', 'r'].some((S) => [b[S + 'Shoulder'], b[S + 'UpperArm'], b[S + 'ForeArm'], b[S + 'Hand']].includes(bone))) { bone.quaternion.copy(q); bone.position.copy(p); }
        });
    }
    if (touch) layHand(THREE, b, touch.S, grip, touch.fingers, touch.palm, 1);
    if (weight < 0.999) {
        before.forEach(([bone, q, p]) => { bone.quaternion.copy(q.slerp(bone.quaternion, weight)); bone.position.copy(p.lerp(bone.position, weight)); });
    }
    glbState.root.updateWorldMatrix(true, true);
    if (state.swordIsSheathed) wearScabbard(THREE, glbState, rig, state);
}

// Going into or out of a move never snaps: the difference from the last pose is faded out over a few frames.
// Arms also have a top turning speed during moves, which catches elbows flipping over mid-move.
const BLEND_TIME = 0.16, ARM_TURN = 20 * 60 * Math.PI / 180, LEG_TURN = 30 * 60 * Math.PI / 180;
function smoothTransitions(THREE, glbState, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    const move = state.vault?.active ? 'vault' : state.parkour?.active ? 'climb' : state.dodge?.active ? state.dodge.kind : state.pivot?.active ? 'pivot' : state.wallMove ? state.wallMove.kind
        : state.jumpPhase !== 'NONE' ? state.jumpPhase : 'run';
    const mem = glbState.smooth || (glbState.smooth = { move, pose: {}, off: null, t: 0, hold: 0 });
    const bones = Object.entries(b).filter(([, bone]) => bone?.isObject3D);
    // which way the whole body faces, in the world: a move may swing the heading round in one frame
    const root = glbState.root, face = root.quaternion.clone();
    // some poses let go a frame after the move ends, so a sudden jump of the hips counts as a change too
    let jumped = false;
    if (b.hips) {
        root.updateMatrixWorld(true);
        const target = b.hips.getWorldPosition(new THREE.Vector3());
        jumped = mem.hold > 0 && Boolean(mem.target) && target.distanceTo(mem.target) > 0.18;
        mem.target = target;
    }
    // putting the sword away drops the hands from the guard: give that longer than a change of move
    const sheathing = Boolean(state.swordIsSheathed) && mem.sheathed === false && !state.combo?.active;
    mem.sheathed = Boolean(state.swordIsSheathed);
    if ((move !== mem.move || jumped || sheathing) && b.hips && mem.pose.hips) {
        mem.len = sheathing ? 0.45 : BLEND_TIME;
        const turned = mem.face.clone().multiply(face.clone().invert());
        if (turned.w < 0) turned.set(-turned.x, -turned.y, -turned.z, -turned.w);
        root.updateMatrixWorld(true);
        const gap = mem.at.clone().add(mem.vel).sub(b.hips.getWorldPosition(new THREE.Vector3()));
        // a real teleport is not a pose change
        mem.shift = { p: gap.length() < 1 ? gap : gap.set(0, 0, 0), q: turned };
        mem.off = {};
        bones.forEach(([k, bone]) => {
            const last = mem.pose[k];
            if (!last) return;
            const q = last.q.clone().multiply(bone.quaternion.clone().invert());
            if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
            mem.off[k] = q;
        });
        mem.t = 0;
        mem.move = move;
    }
    // attacks keep their full speed
    mem.hold = state.combo?.active ? 0 : move !== 'run' ? 0.3 : Math.max(0, mem.hold - dt);
    // Drawing the sword, the end of a swing and a pickup all change the arms at once without
    // changing the move: hold the arms to their top turning speed through those too.
    const swinging = Boolean(state.combo?.active), drawn = !state.swordIsSheathed;
    if ((mem.swinging && !swinging) || (mem.drawn !== undefined && mem.drawn !== drawn) || state.pickup?.active) mem.hold = Math.max(mem.hold, 0.45);
    // (only the first few frames of a swing: the strike itself keeps its full speed)
    if (swinging && (state.combo.time || 0) < 0.12) mem.hold = Math.max(mem.hold, 2 * dt);
    mem.swinging = swinging;
    mem.drawn = drawn;
    if (mem.off) {
        mem.t += dt;
        const w = 1 - THREE.MathUtils.smoothstep(mem.t, 0, mem.len || BLEND_TIME);
        bones.forEach(([k, bone]) => {
            const o = mem.off[k];
            if (!o) return;
            bone.quaternion.premultiply(new THREE.Quaternion().slerp(o, w));
        });
        face.premultiply(new THREE.Quaternion().slerp(mem.shift.q, w));
        root.position.addScaledVector(mem.shift.p, w);
        root.quaternion.copy(face);
        // a half-faded pose must not push a foot through the floor
        if (b.lFoot && b.rFoot) {
            root.updateMatrixWorld(true);
            const low = Math.min(b.lFoot.getWorldPosition(new THREE.Vector3()).y, b.rFoot.getWorldPosition(new THREE.Vector3()).y);
            const floor = (glbState.groundY ?? state.pos.y) + 0.09;
            if (low < floor) root.position.y += floor - low;
        }
        if (w <= 0) mem.off = null;
    }
    if (b.hips) {
        root.updateMatrixWorld(true);
        const now = b.hips.getWorldPosition(new THREE.Vector3());
        mem.vel = mem.at ? now.clone().sub(mem.at) : new THREE.Vector3();
        if (mem.vel.length() > 0.3) mem.vel.set(0, 0, 0);
        mem.at = now;
    }
    mem.face = face;
    bones.forEach(([k, bone]) => {
        const last = mem.pose[k] || (mem.pose[k] = { q: bone.quaternion.clone() });
        const limit = /Shoulder|UpperArm|ForeArm/.test(k) ? ARM_TURN : /UpLeg|Leg$/.test(k) ? LEG_TURN : 0;
        if (mem.hold > 0 && limit) {
            const turn = last.q.angleTo(bone.quaternion), most = limit * dt;
            if (turn > most) bone.quaternion.copy(last.q.clone().slerp(bone.quaternion, most / turn));
        }
        last.q.copy(bone.quaternion);
    });
}

// Striking on the move: the legs keep walking or running under the blow instead of taking the standing fight stance.
// A lunge from standing moves him too, so speed alone does not say it: he has to be asking to move, or to have
// run into the blow and not yet come to rest.
function noteStrikeOnTheMove(glbState, state) {
    const speed = Math.hypot(state.vel.x, state.vel.z), striking = Boolean(state.combo?.active || state.actionAttack?.active);
    if (striking && !glbState.wasStriking) glbState.ranIn = (glbState.entrySpeed || 0) > 2;
    glbState.wasStriking = striking;
    if (!striking || speed < 1.2) glbState.ranIn = false;
    if (!striking) glbState.entrySpeed = speed;
    glbState.onTheMove = striking && ((Boolean(state.moveHeld) && speed > 0.6) || glbState.ranIn);
}

// The last word on the drawn pose. No bone may flip or jump between two frames:
//  - an upper arm or forearm that rolls about itself is eased round, and the limb below is turned back by the
//    same amount, so hands and blade stay exactly where the pose put them;
//  - a fist or an empty arm has a top turning speed, so changing move is a motion and not a cut.
const ELBOW_TURN = 0.35, ROLL_TURN = 0.38, FIST_TURN = 0.6, BARE_ARM_TURN = 0.6; // radians a frame at 60
function steadyLimbs(THREE, glbState, state) {
    const b = glbState.bones, step = (glbState.dt || 1 / 60) * 60;
    const mem = glbState.steady || (glbState.steady = { q: {}, way: {} });
    const free = state.dodge?.active || state.vault?.active || state.parkour?.active || state.wallMove || state.isMounted;
    const bare = !state.weaponType || state.weaponType === 'unarmed';
    const turnTo = (key, most) => {
        const bone = b[key], last = mem.q[key];
        if (!bone || !last || free) return;
        const turn = last.angleTo(bone.quaternion);
        if (turn > most * step) bone.quaternion.copy(last.clone().slerp(bone.quaternion, (most * step) / turn));
    };
    const unroll = (key, childKey) => {
        const bone = b[key], child = b[childKey], last = mem.q[key];
        if (!bone || !child || child.parent !== bone || !last) return;
        const axis = child.position.clone().normalize();
        const d = last.clone().invert().multiply(bone.quaternion);
        if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
        let roll = 2 * Math.atan2(d.x * axis.x + d.y * axis.y + d.z * axis.z, d.w);
        // half a turn off, either way round would do: stay with the way it was already going
        if (Math.abs(roll) > 2.5 && mem.way[key] && Math.sign(roll) !== mem.way[key]) roll += mem.way[key] * Math.PI * 2;
        const most = ROLL_TURN * step;
        if (Math.abs(roll) <= most) { mem.way[key] = 0; return; }
        mem.way[key] = Math.sign(roll);
        const back = new THREE.Quaternion().setFromAxisAngle(axis, Math.sign(roll) * most - roll);
        bone.quaternion.multiply(back);
        child.quaternion.premultiply(back.invert());
    };
    // an elbow does not whip round the line from shoulder to wrist: ease it, hand and blade staying put
    const elbows = mem.elbows || (mem.elbows = {});
    for (const S of ['l', 'r']) {
        const upper = b[S + 'UpperArm'], fore = b[S + 'ForeArm'], hand = b[S + 'Hand'];
        if (!upper || !fore || !hand || !b.chest || free) { delete elbows[S]; continue; }
        glbState.root.updateWorldMatrix(true, true);
        const wp = (n) => n.getWorldPosition(new THREE.Vector3()), wq = (n) => n.getWorldQuaternion(new THREE.Quaternion());
        const shoulder = wp(upper), axis = wp(hand).sub(shoulder).normalize(), chest = wq(b.chest);
        const out = wp(fore).sub(shoulder);
        out.addScaledVector(axis, -out.dot(axis));
        if (out.length() < 0.04) continue; // a straight arm has no side to its elbow
        out.normalize();
        if (elbows[S]) {
            const was = elbows[S].clone().applyQuaternion(chest);
            was.addScaledVector(axis, -was.dot(axis));
            const turn = was.length() > 0.2 ? was.normalize().angleTo(out) : 0, most = ELBOW_TURN * step;
            if (turn > most) {
                const way = Math.sign(was.clone().cross(out).dot(axis)) || 1;
                const q = new THREE.Quaternion().setFromAxisAngle(axis, way * (most - turn));
                const grip = wq(hand);
                upper.quaternion.copy(wq(upper.parent).invert().multiply(q.multiply(wq(upper))));
                upper.updateWorldMatrix(false, true);
                hand.quaternion.copy(wq(hand.parent).invert().multiply(grip));
                out.copy(was).applyAxisAngle(axis, way * most);
            }
        }
        elbows[S] = out.applyQuaternion(chest.invert());
    }
    for (const S of ['l', 'r']) {
        if (bare) { turnTo(S + 'UpperArm', BARE_ARM_TURN); turnTo(S + 'ForeArm', BARE_ARM_TURN); }
        unroll(S + 'UpperArm', S + 'ForeArm');
        unroll(S + 'ForeArm', S + 'Hand');
        turnTo(S + 'Hand', FIST_TURN);
        for (const part of ['UpperArm', 'ForeArm', 'Hand', 'UpLeg', 'Leg']) {
            const bone = b[S + part];
            if (bone) (mem.q[S + part] || (mem.q[S + part] = new THREE.Quaternion())).copy(bone.quaternion);
        }
    }
}

// However a pose was arrived at, the figure that is drawn never cuts from one shape to another. When a joint's
// target jumps further in one frame than a body could turn it, the drawn joint carries on from where it was and
// the difference is paid off over the next fraction of a second. Whatever the hands hold goes with them.
const JOLT = { // [a jump this big is always a cut, or this big when it also breaks from the way the joint was moving, by this much]
    UpperArm: [0.87, 0.52, 0.45], ForeArm: [0.87, 0.52, 0.45], Hand: [1.05, 0.70, 0.60], UpLeg: [0.60, 0.35, 0.30], Leg: [0.66, 0.38, 0.32],
    Foot: [0.80, 0.52, 0.44], spine: [0.44, 0.24, 0.21], chest: [0.44, 0.24, 0.21], neck: [0.5, 0.3, 0.26], head: [0.5, 0.3, 0.26]
};
const JOLT_BONES = ['spine', 'chest', 'neck', 'head', ...['l', 'r'].flatMap((S) => ['UpperArm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot'].map((k) => S + k))];
function blendJolts(THREE, glbState, rig, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    const mem = glbState.jolt || (glbState.jolt = { raw: {}, was: {}, out: {}, off: {}, count: 0 });
    // a long frame, a fall to the ground or a new body: nothing to carry on from
    const down = Boolean(state.isDown || state.crawling);
    if (dt > 0.1 || mem.down !== down || mem.model !== glbState.model) { mem.raw = {}; mem.was = {}; mem.out = {}; mem.off = {}; }
    mem.down = down; mem.model = glbState.model;
    const striking = Boolean(state.combo?.active || state.actionAttack?.active);
    // on the ground a leg is judged by where its foot is, further down, so that planted feet stay planted
    const grounded = !down && state.grounded && state.jumpPhase !== 'AIR' && !state.dodge?.active && !state.vault?.active && !state.parkour?.active
        && !state.wallMove && !state.isMounted;
    const Q = () => new THREE.Quaternion(), wq = (n) => n.getWorldQuaternion(Q()), wp = (n) => n.getWorldPosition(new THREE.Vector3());
    const held = [rig.twoHandWeaponRoot, rig.oneHandWeaponRoot].find((r) => r?.visible) || null;
    const carried = !state.swordIsSheathed && held && b.rHand ? held : null;
    const offItem = glbState.offHeld && rig.offHandRoot?.visible && b.lHand ? rig.offHandRoot : null;
    let moved = false;
    glbState.root.updateWorldMatrix(true, true);
    const before = { r: b.rHand?.matrixWorld.clone(), l: b.lHand?.matrixWorld.clone(), lTurn: b.lHand ? wq(b.lHand) : null, rTurn: b.rHand ? wq(b.rHand) : null };
    // two hands on one weapon: the left arm is then placed from the weapon, further down, and not joint by joint
    const together = Boolean(carried && b.lHand && b.rHand && b.lUpperArm && b.lForeArm && glbState.onHilt);
    const lArm = /^l(UpperArm|ForeArm|Hand)$/;
    const lWas = ['lUpperArm', 'lForeArm'].map((k) => mem.out[k]?.clone());
    for (const key of JOLT_BONES) {
        const bone = b[key];
        if (!bone) continue;
        const raw = bone.quaternion.clone(), last = mem.raw[key], was = mem.was[key];
        const [cut, bigger, breaks] = JOLT[key] || JOLT[key.slice(1)];
        const byFoot = (grounded && /Leg|Foot/.test(key)) || (together && lArm.test(key));
        if (byFoot) delete mem.off[key];
        if (!together && mem.together && lArm.test(key) && mem.out[key] && mem.out[key].angleTo(raw) > 0.12) { // the hand has just let go
            const q = mem.out[key].clone().multiply(raw.clone().invert());
            if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
            mem.off[key] = { q, t: 0, len: 0.2 };
        } else if (last && mem.out[key] && !byFoot) {
            const jump = last.angleTo(raw);
            // where the joint would be had it simply carried on
            const carry = was ? last.clone().multiply(was.clone().invert().multiply(last)) : last;
            const shock = carry.angleTo(raw);
            // a blow is as fast as it is: its arms are left alone (their flips are dealt with before this)
            if (!(striking && /Arm|Hand/.test(key)) && (jump > cut || (jump > bigger && shock > breaks))) {
                const q = mem.out[key].clone().multiply(raw.clone().invert());
                if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
                mem.off[key] = { q, t: 0, len: THREE.MathUtils.clamp(0.13 + 0.07 * jump, 0.14, 0.3) };
                mem.count++;
            }
        }
        mem.was[key] = last; mem.raw[key] = raw;
        const off = mem.off[key];
        if (off) {
            off.t += dt;
            const u = Math.min(1, off.t / off.len), w = 1 - u * u * u * (u * (u * 6 - 15) + 10);
            if (u >= 1) delete mem.off[key];
            else { bone.quaternion.premultiply(Q().slerp(off.q, w)); moved = true; }
        }
        (mem.out[key] || (mem.out[key] = Q())).copy(bone.quaternion);
    }
    glbState.root.updateWorldMatrix(true, true);
    const carryWith = (item, handNow, handWas) => {
        if (!item || !handWas || !moved) return;
        const shift = handNow.matrixWorld.clone().multiply(handWas.clone().invert());
        item.updateWorldMatrix(true, false);
        const world = shift.multiply(item.matrixWorld), local = item.parent ? item.parent.matrixWorld.clone().invert().multiply(world) : world;
        local.decompose(item.position, item.quaternion, new THREE.Vector3());
        item.updateWorldMatrix(false, true);
    };
    carryWith(carried, b.rHand, before.r);
    carryWith(offItem, b.lHand, before.l);
    // Feet on the ground: a foot whose place jumps is not slid or cut there, it steps there.
    const feet = mem.feet || (mem.feet = { l: {}, r: {} });
    const floor = (glbState.groundY ?? state.pos.y) + 0.09;
    for (const S of ['l', 'r']) {
        const thigh = b[S + 'UpLeg'], shin = b[S + 'Leg'], foot = b[S + 'Foot'], f = feet[S];
        if (!thigh || !shin || !foot) continue;
        const at = wp(foot);
        // a boxer's heel pivoting is meant: those feet are placed exactly and must not be "stepped" for him
        if (grounded && !((glbState.box?.w || 0) > 0.3)) {
            const step = f.raw ? at.distanceTo(f.raw) : 0;
            if (f.out && ((step > 0.1 && step > 2.2 * Math.max(f.step || 0, 0.03)) || (!mem.onGround && f.out.distanceTo(at) > 0.08))) {
                const p = f.out.clone().sub(at);
                if (p.length() < 1.2) f.off = { p, t: 0, len: THREE.MathUtils.clamp(0.12 + 0.25 * p.length(), 0.14, 0.26) };
                mem.count++;
            }
            f.step = step;
            // A foot resting on the ground holds its spot. Pulled too far from it, it picks up and steps.
            const resting = !f.off && f.raw && f.out && at.y - floor < 0.07 && f.out.y - floor < 0.07 && Math.abs(at.y - f.raw.y) < 0.006;
            const spot = resting ? f.lock || f.out.clone() : f.lock;
            const drift = spot ? Math.hypot(spot.x - at.x, spot.z - at.z) : 0;
            f.lock = null;
            if (spot && !f.off) {
                if (resting && drift < 0.16) {
                    f.lock = spot;
                    if (drift > 0.003) {
                        const turn = wq(foot), hip = wp(thigh), to = new THREE.Vector3(spot.x, at.y, spot.z);
                        const pole = wp(shin).sub(hip.clone().lerp(at, 0.5)).addScaledVector(new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), 0.05);
                        twoBone(THREE, thigh, shin, foot, to, pole);
                        foot.quaternion.copy(wq(foot.parent).invert().multiply(turn));
                        foot.updateWorldMatrix(false, true);
                        [S + 'UpLeg', S + 'Leg', S + 'Foot'].forEach((k) => mem.out[k].copy(b[k].quaternion));
                    }
                } else if (drift > 0.02 && drift < 1.2) {
                    f.off = { p: new THREE.Vector3(spot.x - at.x, 0, spot.z - at.z), t: 0, len: THREE.MathUtils.clamp(0.12 + 0.25 * drift, 0.14, 0.26) };
                }
            }
            if (f.off) {
                f.off.t += dt;
                const u = Math.min(1, f.off.t / f.off.len), w = 1 - u * u * u * (u * (u * 6 - 15) + 10);
                if (u >= 1) f.off = null;
                else {
                    const to = at.clone().addScaledVector(f.off.p, w);
                    to.y = Math.max(floor, to.y + 0.06 * Math.min(1, f.off.p.length() / 0.3) * Math.sin(Math.PI * u));
                    const turn = wq(foot), hip = wp(thigh), pole = wp(shin).sub(hip.clone().lerp(at, 0.5)).addScaledVector(new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), 0.05);
                    twoBone(THREE, thigh, shin, foot, to, pole);
                    foot.quaternion.copy(wq(foot.parent).invert().multiply(turn));
                    foot.updateWorldMatrix(false, true);
                    [S + 'UpLeg', S + 'Leg', S + 'Foot'].forEach((k) => mem.out[k].copy(b[k].quaternion));
                }
            }
        } else f.off = f.lock = null;
        f.raw = at;
        f.out = wp(foot);
    }
    mem.onGround = grounded;
    // Two hands on one weapon: the second hand is wherever the pose put it on the weapon, and when that place
    // itself jumps (a new grip, a hand coming on or off) it travels there along the weapon instead.
    const grip = mem.grip || (mem.grip = {});
    if (together) {
        const at = (m) => new THREE.Vector3().setFromMatrixPosition(m);
        const rel = at(before.l).sub(at(before.r)).applyQuaternion(before.rTurn.clone().invert());
        const relTurn = before.rTurn.clone().invert().multiply(before.lTurn);
        if (!striking && grip.out && ((grip.on && grip.raw && (grip.raw.distanceTo(rel) > 0.09 || grip.rawTurn.angleTo(relTurn) > 0.7))
            || (!grip.on && (grip.out.distanceTo(rel) > 0.09 || grip.outTurn.angleTo(relTurn) > 0.7)))) {
            const q = grip.outTurn.clone().multiply(relTurn.clone().invert());
            if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
            grip.off = { p: grip.out.clone().sub(rel), q, t: 0, len: 0.2 };
            mem.count++;
        }
        grip.raw = rel.clone(); grip.rawTurn = relTurn.clone();
        let w = 0;
        if (grip.off) {
            grip.off.t += dt;
            const u = Math.min(1, grip.off.t / grip.off.len);
            w = 1 - u * u * u * (u * (u * 6 - 15) + 10);
            if (u >= 1) grip.off = null;
        }
        {
            const rNow = wp(b.rHand), rTurn = wq(b.rHand);
            if (w > 0) { rel.addScaledVector(grip.off.p, w); relTurn.premultiply(Q().slerp(grip.off.q, w)); }
            const goal = rel.applyQuaternion(rTurn).add(rNow), turn = rTurn.multiply(relTurn);
            const sh = wp(b.lUpperArm), pole = wp(b.lForeArm).sub(sh.clone().lerp(goal, 0.5));
            // the elbow may swing round the arm, but not jump to the other side of it between two frames
            const line = goal.clone().sub(sh).normalize();
            pole.addScaledVector(line, -pole.dot(line)).normalize();
            if (grip.elbow) {
                const was = grip.elbow.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), state.yaw);
                was.addScaledVector(line, -was.dot(line)).normalize();
                const turn = was.angleTo(pole), most = 0.28 * dt * 60;
                if (turn > most) pole.copy(was.applyQuaternion(Q().slerp(Q().setFromUnitVectors(was.clone(), pole), most / turn)));
            }
            grip.elbow = pole.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -state.yaw);
            twoBone(THREE, b.lUpperArm, b.lForeArm, b.lHand, goal, pole);
            // placing the hand says nothing of how the arm is rolled: carry that on from the last frame too
            [['lUpperArm', 'lForeArm'], ['lForeArm', 'lHand']].forEach(([k, child], i) => {
                if (!lWas[i]) return;
                const axis = b[child].position.clone().normalize(), d = lWas[i].clone().invert().multiply(b[k].quaternion);
                let roll = 2 * Math.atan2(d.x * axis.x + d.y * axis.y + d.z * axis.z, d.w);
                roll = Math.atan2(Math.sin(roll), Math.cos(roll));
                const most = ROLL_TURN * dt * 60;
                if (Math.abs(roll) <= most) return;
                const back = Q().setFromAxisAngle(axis, Math.sign(roll) * most - roll);
                b[k].quaternion.multiply(back);
                b[child].quaternion.premultiply(back.invert());
                b[k].updateWorldMatrix(false, true);
            });
            b.lHand.quaternion.copy(wq(b.lHand.parent).invert().multiply(turn));
            b.lHand.updateWorldMatrix(false, true);
            ['lUpperArm', 'lForeArm', 'lHand'].forEach((k) => mem.out[k].copy(b[k].quaternion));
        }
    } else grip.off = grip.elbow = null;
    grip.on = mem.together = together;
    if (b.lHand && b.rHand) {
        const rTurn = wq(b.rHand).invert();
        grip.out = wp(b.lHand).sub(wp(b.rHand)).applyQuaternion(rTurn);
        grip.outTurn = rTurn.multiply(wq(b.lHand));
    }
}

function canPose(glbState) {
    const b = glbState.bones;
    return Boolean(b.hips && glbState.bindPose && glbState.biped && ['l', 'r'].every((S) => ['UpLeg', 'Leg', 'Foot'].every((k) => b[S + k])));
}

function poseGait(THREE, glbState, rig, state) {
    if (!canPose(glbState)) return;
    const dt = glbState.dt || 1 / 60, moved = Math.hypot(state.vel.x, state.vel.z);
    // the stride eases into a change of pace; following the speed exactly throws the feet about
    if (state.pivot?.active) glbState.gaitSpeed = moved;
    const speed = glbState.gaitSpeed = (glbState.gaitSpeed ?? moved) + (moved - (glbState.gaitSpeed ?? moved)) * (1 - Math.exp(-(glbState.onTheMove ? 18 : 6) * dt));
    const free = !state.isCrouching && !state.isMounted && (state.jumpPhase === 'NONE' || (state.jumpPhase === 'ANTIC' && !state.jumpWasStationary)) && (!state.combo?.active || glbState.onTheMove) && !state.dodge?.active
        && !state.wallRun?.active && !state.vault?.active && !state.parkour?.active && !state.pickup?.active && !state.parry?.active
        && !state.injuredGait;
    const want = free ? THREE.MathUtils.smoothstep(speed, 0.12, 0.85) : 0;
    const step = dt * 4.5;
    const weight = glbState.gaitW = (glbState.gaitW || 0) + THREE.MathUtils.clamp(want - (glbState.gaitW || 0), -step, step);
    if (weight <= 0.001) { glbState.gaitPhase = 0; return; }
    const i = speed < GAITS[1].speed ? 0 : 1, A = GAITS[i], B = GAITS[i + 1];
    const k = THREE.MathUtils.clamp((speed - A.speed) / (B.speed - A.speed), 0, 1), mix = (x, y) => x + (y - x) * k;
    const period = mix(A.period, B.period);
    const phase = glbState.gaitPhase = ((glbState.gaitPhase || 0) + dt / period) % 1;
    const stance = mix(A.stance, B.stance), front = mix(A.front, B.front), pace = Math.min(speed, 6.6);
    // a planted foot slides back exactly as fast as the body goes forward, so it does not skate
    const back = front - pace * period * stance, slow = THREE.MathUtils.clamp(speed / A.speed, 0, 1);
    const footAt = (p, side) => {
        const out = { l: side * mix(A.wide, B.wide) };
        if (p < stance) {
            const u = p / stance, peel = THREE.MathUtils.smoothstep(u, 0.62, 1);
            out.f = front - pace * period * p;
            out.h = mix(A.toeOff, B.toeOff) * peel * slow;
            out.pitch = -0.25 * (1 - THREE.MathUtils.smoothstep(u, 0, 0.22)) * (1 - k * i) + mix(A.swing[0][3], B.swing[0][3]) * peel;
        } else {
            const u = (p - stance) / (1 - stance);
            const read = (G) => keyed(G.swing.map((row, n) => [row[0], n === 0 ? back : n === G.swing.length - 1 ? front : row[1], row[2], row[3]]), u);
            const a = read(A), c = read(B);
            out.f = mix(a[0], c[0]); out.h = Math.max(0, mix(a[1], c[1])) * slow; out.pitch = mix(a[2], c[2]);
        }
        return out;
    };
    const swing = Math.cos(phase * Math.PI * 2);
    const armed = !state.swordIsSheathed && state.weaponType !== 'unarmed';
    const arm = (p) => {
        const q = (1 - Math.cos(p * Math.PI * 2)) / 2, v = A.arm.map((x, n) => mix(x, B.arm[n]));
        return { flex: v[0] + (v[1] - v[0]) * q, bend: v[2] + (v[3] - v[2]) * q + 0.20 * k * i * Math.sin(q * Math.PI), lat: v[4] + (v[5] - v[4]) * q, raise: 0.03 * k * i * (1 - q) };
    };
    const twist = mix(A.twist, B.twist) * swing * CALM.twist;
    poseFigure(THREE, glbState, rig, state, {
        hipHeight: 1 - mix(A.drop, B.drop) + mix(A.bob, B.bob) * CALM.bob * Math.cos((phase - stance / 2) * Math.PI * 4),
        lean: mix(A.lean, B.lean), look: mix(A.look, B.look), yaw: -twist, counter: twist * 1.9,
        roll: 0.035 * CALM.roll * Math.sin(phase * Math.PI * 2), counterRoll: mix(A.level, B.level) * CALM.roll * Math.sin(phase * Math.PI * 2), stride: true, steady: 0.8,
        feet: [footAt(phase, 1), footAt((phase + 0.5) % 1, -1)],
        arms: armed ? null : [arm(phase), arm((phase + 0.5) % 1)]
    }, weight);
}

// Standing and sneaking: a settled stance that breathes and shifts its weight, steps round when turning on the
// spot, and a low guarded walk whose planted foot stays where it was put.
const SNEAK_CYCLE = 1.15, SNEAK_STANCE = 0.62;
function poseStance(THREE, glbState, rig, state) {
    if (!canPose(glbState)) return;
    const dt = glbState.dt || 1 / 60, ease = THREE.MathUtils.smoothstep;
    const speed = Math.hypot(state.vel.x, state.vel.z);
    const busy = state.isMounted || state.jumpPhase !== 'NONE' || !state.grounded || state.combo?.active || state.dodge?.active
        || state.vault?.active || state.parkour?.active || state.pivot?.active || state.pickup?.active || state.parry?.active
        || state.wallRun?.active || state.injuredGait || state.duelPose;   // a swordsman's legs are the duel's, not a bystander's
    const crouch = busy ? 0 : THREE.MathUtils.clamp(state.crouchBlend || 0, 0, 1);
    const still = busy ? 0 : (1 - ease(speed, 0.06, 0.5)) * (1 - crouch);
    glbState.stillW = (glbState.stillW || 0) + THREE.MathUtils.clamp(still - (glbState.stillW || 0), -dt * 7, dt * 2.6);
    const weight = Math.max(crouch, glbState.stillW);
    let turned = state.yaw - (glbState.stanceYaw ?? state.yaw);
    turned = Math.atan2(Math.sin(turned), Math.cos(turned));
    glbState.stanceYaw = state.yaw;
    const turning = ease(Math.abs(turned) / dt, 0.25, 0.9) * (1 - ease(speed, 0.2, 0.6));
    glbState.turnW = (glbState.turnW || 0) + (turning - (glbState.turnW || 0)) * (1 - Math.exp(-10 * dt));
    glbState.turnPhase = glbState.turnW > 0.02 ? (glbState.turnPhase || 0) + dt * 2 * Math.PI * 1.5 : 0;
    if (weight <= 0.001) return;

    const t = glbState.breath = (glbState.breath || 0) + dt;
    const breath = Math.sin(t * 2 * Math.PI / 3.8), shift = Math.sin(t * 2 * Math.PI / 9.5), glance = Math.sin(t * 2 * Math.PI / 13);
    const low = crouch / Math.max(weight, 1e-3), walking = ease(speed, 0.08, 0.6) * low;
    const forward = state.vel.x * Math.sin(state.yaw) + state.vel.z * Math.cos(state.yaw) < -0.1 ? -1 : 1;
    const cycle = SNEAK_CYCLE * (1 + 0.5 * ease(speed, 1.8, 4));
    glbState.sneak = walking > 0.01 ? (((glbState.sneak || 0) + forward * speed * dt / cycle) % 1 + 1) % 1 : 0;

    const foot = (side, offset) => {
        const u = (glbState.sneak + offset) % 1, reach = cycle * SNEAK_STANCE / 2;
        const swing = u < SNEAK_STANCE ? 0 : (u - SNEAK_STANCE) / (1 - SNEAK_STANCE);
        const f = u < SNEAK_STANCE ? reach - u * cycle : -reach + 2 * reach * ease(swing, 0, 1);
        const lift = 0.13 * Math.sin(Math.PI * swing) * walking
            + 0.075 * Math.max(0, side * Math.sin(glbState.turnPhase)) * glbState.turnW;
        const rest = THREE.MathUtils.lerp(side * 0.04, side * 0.20, low);
        return {
            f: THREE.MathUtils.lerp(rest, f, walking), h: lift, l: side * THREE.MathUtils.lerp(0.13, 0.17, low),
            pitch: lift > 0.02 ? 0.25 : 0, open: 0.12 + 0.18 * low, knee: 0
        };
    };
    const bob = 0.018 * Math.cos(glbState.sneak * 4 * Math.PI) * walking;
    const hand = (side) => {
        const swing = 0.10 * Math.sin((glbState.sneak + (side > 0 ? 0.5 : 0)) * 2 * Math.PI) * walking;
        return { at: [
            THREE.MathUtils.lerp(0.04, 0.34 + swing, low),
            THREE.MathUtils.lerp(0.86 + 0.008 * breath, 0.66, low),
            side * THREE.MathUtils.lerp(0.29, 0.27, low)
        ] };
    };
    const armed = !state.swordIsSheathed && state.weaponType !== 'unarmed';
    poseFigure(THREE, glbState, rig, state, {
        hipHeight: THREE.MathUtils.lerp(0.99 + 0.003 * breath, 0.62 + bob, low),
        hipAhead: -0.05 * low,
        hipLeft: (0.022 * shift * (1 - low) + 0.03 * Math.sin(glbState.sneak * 2 * Math.PI) * walking),
        lean: THREE.MathUtils.lerp(0.05 + 0.022 * breath, 0.78, low),
        roll: 0.015 * shift * (1 - low), look: 0.06 * low, counter: 0.05 * glance * (1 - low),
        feet: [foot(1, 0), foot(-1, 0.5)],
        arms: armed ? null : [hand(1), hand(-1)]
    }, ease(weight, 0, 1));
}

// On a wall: running along it with the feet on the face, or planting one foot to spring back off it.
function poseWall(THREE, glbState, rig, state) {
    const move = state.wallMove, dt = glbState.dt || 1 / 60;
    if (!move || !canPose(glbState)) return;
    const armed = !state.swordIsSheathed && state.weaponType !== 'unarmed';
    const weight = THREE.MathUtils.smoothstep(move.time, 0, move.kind === 'wallrun' ? 0.12 : 0.06);
    if (weight <= 0.001) return;
    if (move.kind === 'wallplant') {
        const u = Math.min(1, move.time / move.duration);
        poseFigure(THREE, glbState, rig, state, {
            hipHeight: 0.92 - 0.12 * Math.sin(Math.PI * u), hipAhead: -0.06, lean: -0.12, look: 0.1,
            feet: [{ f: 0.05, h: 0.12, l: 0.15, pitch: 0.4 }, { f: 0.48, h: 0.55, l: -0.12, pitch: -0.5 }],
            arms: armed ? null : [{ at: [0.42, 1.18, 0.30] }, { at: [0.10, 1.12, -0.46] }]
        }, weight);
        return;
    }
    const m = move.side, stride = (glbState.wallStride = ((glbState.wallStride || 0) + dt * 2.6) % 1);
    const up = new THREE.Vector3(0, 1, 0), ahead = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    const wall = up.clone().cross(ahead).normalize().multiplyScalar(m); // towards the face, WALL_MOVES.standOff away
    const sole = wall.clone().multiplyScalar(0.85).addScaledVector(up, -0.5);
    // a foot stays down only as long as the leg can stay with its spot on the face at this speed
    const down = THREE.MathUtils.clamp(0.80 * 2.6 / Math.max(move.speed, 1), 0.25, 0.55);
    const plants = glbState.wallPlants || (glbState.wallPlants = {});
    const foot = (side, offset) => {
        const u = (stride + offset) % 1, on = u < down, t = on ? u / down : (u - down) / (1 - down);
        const off = on ? 0 : Math.sin(Math.PI * t); // how far the foot has come away from the wall
        // the spot it landed on stays put while the body rises and falls past it
        const plant = plants[side] || (plants[side] = { y: state.posY, on: false, slip: 0 });
        if (on) { if (!plant.on || move.time < dt * 1.5) plant.y = state.posY; plant.slip = THREE.MathUtils.clamp(plant.y - state.posY, -0.25, 0.25); }
        plant.on = on;
        return {
            f: on ? 0.34 - 0.80 * t : -0.46 + 0.80 * t,
            h: (side === m ? 0.34 : 0.18) + 0.34 * off + plant.slip * (on ? 1 : 1 - t), // the recovering heel kicks up behind
            l: side * 0.015 + m * (0.46 - 0.12 * off), pitch: 0.5 * off, sole, soleAmount: 1 - off // peels and replants smoothly
        };
    };
    // the wall hand slaps the face ahead, pushes back past the shoulder and swings on for the next
    const pushing = stride < 0.5, t = pushing ? stride / 0.5 : (stride - 0.5) / 0.5, away = pushing ? 0 : Math.sin(Math.PI * t);
    const reach = { at: [pushing ? 0.68 - 0.46 * t : 0.22 + 0.46 * t, 1.52 - 0.06 * away, m * (0.46 - 0.15 * away)], raise: 0.12 };
    // the other arm pumps against its own leg, as in any run
    const pump = Math.cos(2 * Math.PI * (stride + (m > 0 ? 0.5 : 0)));
    const free = { flex: 0.55 - 0.75 * pump, bend: 1.35 + 0.2 * pump, lat: 0.28 };
    poseFigure(THREE, glbState, rig, state, {
        hipHeight: 0.90 + 0.03 * Math.cos(stride * 4 * Math.PI), hipAhead: -0.10, hipLeft: m * 0.02, lean: 1.05, roll: -0.55 * m, counterRoll: 0.16 * m, look: 0.2,
        feet: [foot(1, 0), foot(-1, 0.5)],
        arms: armed ? null : (m > 0 ? [reach, free] : [free, reach]),
        touch: armed ? null : { S: m > 0 ? 'l' : 'r', fingers: ahead.clone().addScaledVector(up, 0.45), palm: wall }
    }, weight);
}

// The trunk gets there first: it opens as the body leaves the ground, folds to meet the landing and
// winds into a turn ahead of the hips. The head keeps looking where it was.
function leadTorso(THREE, glbState, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    if (!b.spine || !b.chest) return;
    const lead = glbState.torsoLead || (glbState.torsoLead = { pitch: 0, twist: 0 });
    const own = state.vault?.active || state.parkour?.active || state.wallMove || state.dodge?.active || state.pivot?.active || state.isMounted;
    let pitch = 0, twist = 0;
    if (!own && state.jumpPhase === 'AIR') pitch = THREE.MathUtils.clamp(-(state.vy || 0) / 4, -1, 1) * ((state.vy || 0) > 0 ? 0.24 : 0.18);
    if (!own && state.grounded) twist = THREE.MathUtils.clamp((state.yawVel || 0) * 0.09, -0.4, 0.4);
    const ease = 1 - Math.exp(-12 * dt);
    lead.pitch += (pitch - lead.pitch) * ease;
    lead.twist += (twist - lead.twist) * ease;
    if (Math.abs(lead.pitch) < 0.002 && Math.abs(lead.twist) < 0.002) return;
    glbState.root.updateWorldMatrix(true, true);
    const gaze = b.head?.getWorldQuaternion(new THREE.Quaternion());
    const up = new THREE.Vector3(0, 1, 0), left = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
    [[b.spine, 0.45], [b.chest, 0.55]].forEach(([bone, share]) => {
        const axis = bone.getWorldPosition(new THREE.Vector3());
        const length = (bone === b.spine ? b.chest : b.neck)?.getWorldPosition(new THREE.Vector3()).sub(axis).normalize() || up;
        rotateWorld(THREE, bone, new THREE.Quaternion().setFromAxisAngle(length, lead.twist * share)
            .multiply(new THREE.Quaternion().setFromAxisAngle(left, lead.pitch * share)));
    });
    if (gaze) {
        gaze.premultiply(new THREE.Quaternion().setFromAxisAngle(up, lead.twist * 1.7)); // the eyes get there first
        b.head.quaternion.copy(b.head.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(gaze));
        b.head.updateWorldMatrix(false, true);
    }
}

// However a move aims the head, the neck only goes so far from the chest: the rest is left to the body.
const NECK = { turn: 1.35, down: 1.0, up: 1.1, tilt: 0.6 }; // radians
function limitNeck(THREE, glbState) {
    const b = glbState.bones, bp = glbState.bindPose;
    if (!b.chest || !b.neck || !b.head || !glbState.headRest || !bp?.neck || !bp?.head) return;
    glbState.root.updateWorldMatrix(true, true);
    const wq = (n) => n.getWorldQuaternion(new THREE.Quaternion());
    const chest = wq(b.chest), now = chest.clone().invert().multiply(wq(b.head));
    const rest = bp.neck.quat.clone().multiply(bp.head.quat);
    const axes = glbState.headRest.clone().multiply(rest.clone().invert()); // the chest bone in model axes
    const moved = axes.clone().multiply(now.clone().multiply(rest.clone().invert())).multiply(axes.clone().invert());
    const e = new THREE.Euler().setFromQuaternion(moved, 'YXZ'), clamp = THREE.MathUtils.clamp;
    const x = clamp(e.x, -NECK.up, NECK.down), y = clamp(e.y, -NECK.turn, NECK.turn), z = clamp(e.z, -NECK.tilt, NECK.tilt);
    if (Math.abs(x - e.x) + Math.abs(y - e.y) + Math.abs(z - e.z) < 1e-4) return;
    const held = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
    const want = chest.clone().multiply(axes.clone().invert()).multiply(held).multiply(axes).multiply(rest);
    const fix = want.clone().multiply(wq(b.head).invert());
    rotateWorld(THREE, b.neck, new THREE.Quaternion().slerp(fix, 0.5)); // half at the base of the neck
    b.head.quaternion.copy(b.head.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(want));
    b.head.updateWorldMatrix(false, true);
}

// Brake, drop with a hand to the ground, swing round and drive off the other way.
function posePivot(THREE, glbState, rig, state) {
    const pv = state.pivot;
    if (!pv?.active || !canPose(glbState)) return;
    const t = pv.time, ease = THREE.MathUtils.smoothstep;
    const weight = ease(t, 0, 0.12) * (1 - ease(t, PIVOT_TIME - 0.14, PIVOT_TIME));
    if (weight <= 0.001) return;
    const v = keyed(PIVOT, t), m = pv.side; // +1 turning left
    // the turn runs down the body: eyes first, then the chest, then the hips
    const eyes = pv.from + pv.diff * ease(t, 0.12, 0.36), chest = pv.from + pv.diff * ease(t, 0.22, 0.52);
    // a spine only winds about 45 degrees: past that the hips are dragged round after the chest
    let hips = pv.from + pv.diff * ease(t, 0.32, 0.64);
    hips = chest - THREE.MathUtils.clamp(chest - hips, -SPINE_TWIST, SPINE_TWIST);
    // once it drives off, the front foot stays put on the ground while the body leaves it
    if (t < 0.82) pv.anchor = { x: state.pos.x, z: state.pos.z };
    const left = ease(t, 0.82, 0.9) * ((pv.anchor.x - state.pos.x) * Math.sin(pv.from) + (pv.anchor.z - state.pos.z) * Math.cos(pv.from));
    // the braking leg never swings round: it rolls over where it is and ends up on its toes, facing back
    const rear = { f: v[4], h: Math.max(0, v[5]), l: v[6] * m, heading: pv.from + pv.diff * ease(t, 0.42, 0.62),
        pitch: 1.25 * ease(t, 0.32, 0.52) * (1 - ease(t, 0.96, PIVOT_TIME)) + 0.3 * ease(t, 0.96, PIVOT_TIME) };
    const front = { f: v[7] + Math.min(0.55, Math.max(0, left)), h: Math.max(0, v[8]), l: v[9] * m, heading: hips, pitch: v[8] > 0.05 ? 0.5 : 0 };
    const low = ease(t, 0.2, 0.34) * (1 - ease(t, 0.5, 0.66));
    front.knee = -0.2 * low; front.open = 0.35 * low;
    const hand = (j) => ({ at: [v[j], v[j + 1], v[j + 2] * m] });
    const armed = !state.swordIsSheathed && state.weaponType !== 'unarmed';
    poseFigure(THREE, glbState, rig, state, {
        frame: pv.from, heading: chest, headYaw: eyes, yaw: hips - chest, counter: chest - hips,
        hipHeight: v[0], hipAhead: v[1], lean: v[2], roll: v[3] * m, look: 0.15,
        feet: m > 0 ? [front, rear] : [rear, front],
        arms: armed ? null : (m > 0 ? [hand(10), hand(13)] : [hand(13), hand(10)])
    }, weight);
}

// Which way a blade's edge faces in the weapon's own space: across the wider side of whatever blade is showing.
function edgeAxisOf(THREE, held) {
    const key = [];
    held.traverseVisible((m) => { if (m.isMesh) key.push(m.uuid); });
    const id = key.join();
    if (held.userData.edgeKey === id) return held.userData.edge;
    held.updateMatrixWorld(true);
    const inv = held.matrixWorld.clone().invert(), box = new THREE.Box3(), v = new THREE.Vector3();
    held.traverseVisible((m) => {
        const p = m.isMesh && m.geometry.attributes.position;
        if (!p) return;
        const to = inv.clone().multiply(m.matrixWorld);
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(to); if (v.z > 0.3) box.expandByPoint(v); }
    });
    held.userData.edgeKey = id;
    // the studio's single edge is on -y; forged blades are double edged, so either side of the wide axis will do
    held.userData.edge = !box.isEmpty() && box.max.x - box.min.x > box.max.y - box.min.y ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, -1, 0);
    return held.userData.edge;
}

// A cut leads with the edge. The two heavy swings have a known plane (overhead: straight up and down; sweep: level),
// so the edge faces along the cut from the start of the windup. Other swings turn the edge the way the tip is going.
function edgeToCut(THREE, glbState, held, state, left) {
    const aa = !glbState.clipBlade && state.actionAttack?.active ? state.actionAttack.moveId : null;
    const swinging = Boolean(glbState.clipBlade && (state.actionAttack?.active || state.combo?.active) || aa || (state.combo?.active && !state.weaponPhysics?.active));
    const step = (glbState.dt || 1 / 60) * 10;
    const w = glbState.cutW = (glbState.cutW || 0) + THREE.MathUtils.clamp((swinging ? 1 : 0) - (glbState.cutW || 0), -step, step);
    const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    const tip = held.position.clone().addScaledVector(axis, 1).sub(state.pos), moved = glbState.lastTip ? tip.clone().sub(glbState.lastTip) : null;
    glbState.lastTip = tip;
    if (aa === 'heavy_overhead_cleave') glbState.cut = left.clone().cross(axis);
    else if (aa === 'heavy_horizontal_sweep') glbState.cut = new THREE.Vector3(0, 1, 0).cross(axis);
    else if (moved && moved.addScaledVector(axis, -moved.dot(axis)).length() > 2 * (glbState.dt || 1 / 60)) {
        glbState.cut = moved.normalize().multiplyScalar(glbState.cut && moved.dot(glbState.cut) < -0.5 ? -1 : 1);
    }
    if (w < 0.01 || !glbState.cut) return;
    const edge = glbState.cut.clone().addScaledVector(axis, -glbState.cut.dot(axis));
    if (edge.lengthSq() < 1e-4) return;
    edge.normalize();
    const local = edgeAxisOf(THREE, held);
    const now = local.clone().applyQuaternion(held.quaternion);
    now.addScaledVector(axis, -now.dot(axis)).normalize();
    const roll = Math.atan2(now.clone().cross(edge).dot(axis), now.dot(edge));
    held.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, roll * w));
    held.updateMatrixWorld(true);
}

// Move one fist onto a point, elbow toward the given side.
function reachTo(THREE, glbState, S, goal, elbowOut, axis, weight) {
    const b = glbState.bones, up = b[S + 'UpperArm'], fore = b[S + 'ForeArm'], hand = b[S + 'Hand'];
    if (!up || !fore || !hand) return;
    const wp = (n) => n.getWorldPosition(new THREE.Vector3());
    const sh = wp(up), a1 = sh.distanceTo(wp(fore)), a2 = wp(fore).distanceTo(wp(hand));
    for (let pass = 0; pass < 3; pass++) {
        wrapHilt(THREE, glbState, S, axis, weight);
        const to = wp(hand).add(goal.clone().sub(gripPoint(THREE, glbState, S))).sub(sh);
        const len = THREE.MathUtils.clamp(to.length(), Math.abs(a1 - a2) + 0.02, (a1 + a2) * 0.999);
        to.normalize();
        const bend = elbowOut.clone().addScaledVector(to, -elbowOut.dot(to)).normalize();
        const k = THREE.MathUtils.clamp((a1 * a1 + len * len - a2 * a2) / (2 * a1 * len), -1, 1);
        aimBone(THREE, up, fore, up.quaternion.clone(), to.clone().multiplyScalar(k).addScaledVector(bend, Math.sqrt(1 - k * k)));
        aimBone(THREE, fore, hand, fore.quaternion.clone(), sh.clone().addScaledVector(to, len).sub(wp(fore)).normalize());
    }
}

// The body throws the blade: weight goes back and the hips wind away, then they drive forward and round ahead of
// the shoulders. Each key is [u, hip turn, shoulder turn on top, lean, hip drop, weight forward]; + turns to the left.
const SWING_BODY = {
    heavy_overhead_cleave: [[0, 0, 0, 0, 0, 0], [0.24, -0.50, -0.42, -0.36, 0.00, -0.14], [0.33, -0.10, -0.14, -0.08, 0.03, 0.02],
        [0.42, 0.20, -0.20, 0.74, 0.25, 0.24], [0.60, 0.22, -0.18, 0.80, 0.28, 0.25], [0.78, 0.10, -0.08, 0.28, 0.09, 0.12], [1, 0, 0, 0, 0, 0]],
    heavy_horizontal_sweep: [[0, 0, 0, 0, 0, 0], [0.26, -0.70, -0.65, -0.04, 0.10, -0.12], [0.34, -0.04, -0.34, 0.14, 0.12, 0.06],
        [0.45, 0.48, 0.20, 0.30, 0.22, 0.18], [0.62, 0.74, 0.60, 0.30, 0.20, 0.20], [0.80, 0.24, 0.18, 0.10, 0.06, 0.07], [1, 0, 0, 0, 0, 0]]
};

function swingBody(THREE, glbState, state) {
    const b = glbState.bones, aa = state.actionAttack, keys = aa?.active && SWING_BODY[aa.moveId];
    const dt = glbState.dt || 1 / 60;
    let want = [0, 0, 0, 0, 0];
    if (keys) {
        const u = aa.poseU ?? aa.u ?? 0, n = Math.max(1, keys.findIndex((k) => k[0] >= u)), a = keys[n - 1], c = keys[n];
        const t = THREE.MathUtils.smoothstep(u, a[0], c[0]);
        want = want.map((_, i) => a[i + 1] + (c[i + 1] - a[i + 1]) * t);
    }
    const now = glbState.swingBody || (glbState.swingBody = [0, 0, 0, 0, 0, 0]);
    for (let i = 0; i < 5; i++) now[i] += (want[i] - now[i]) * (1 - Math.exp(-34 * dt));
    // how much of the body this owns: all of it while cutting, handed back smoothly after
    const w = now[5] = THREE.MathUtils.clamp(now[5] + (keys ? dt * 9 : -dt * 5), 0, 1);
    if (w <= 0 || !b.hips || !b.lUpLeg || !b.rUpLeg) return;
    const [hipTurn, chestExtra, leanKey, drop, shift] = now, lean = leanKey * 1.35;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), wp = (n) => n.getWorldPosition(V());
    const up = V(0, 1, 0), fwd = V(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = V(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
    const turnOf = (l, r) => { const v = wp(l).sub(wp(r)); return Math.atan2(-v.dot(fwd), v.dot(left)); };
    glbState.root.updateMatrixWorld(true);
    const legs = ['l', 'r'].map((S) => {
        const hip = b[S + 'UpLeg'], knee = b[S + 'Leg'], foot = b[S + 'Foot'];
        const h = wp(hip), k = wp(knee), f = wp(foot);
        return { hip, knee, foot, at: f, turn: foot.getWorldQuaternion(new THREE.Quaternion()), a1: h.distanceTo(k), a2: k.distanceTo(f),
            pole: k.sub(h.add(f).multiplyScalar(0.5)).addScaledVector(fwd, 0.12) };
    });
    // hips: turn to the wanted angle from wherever the pose left them, then carry the weight
    rotateWorld(THREE, b.hips, new THREE.Quaternion().setFromAxisAngle(up, (hipTurn - turnOf(b.lUpLeg, b.rUpLeg)) * w));
    const moved = wp(b.hips).addScaledVector(fwd, shift * w).addScaledVector(up, -drop * w);
    b.hips.position.copy(b.hips.parent.worldToLocal(moved));
    b.hips.updateWorldMatrix(true, true);
    const spine = ['spine', 'spine1', 'spine2', 'chest'].map((n) => b[n]).filter(Boolean);
    if (spine.length && b.lUpperArm && b.rUpperArm) {
        const twist = (hipTurn + chestExtra - turnOf(b.lUpperArm, b.rUpperArm)) * w / spine.length;
        spine.forEach((bone, i) => {
            rotateWorld(THREE, bone, new THREE.Quaternion().setFromAxisAngle(up, twist));
            // bend mostly low in the back: a bend high up barely moves the shoulders
            rotateWorld(THREE, bone, new THREE.Quaternion().setFromAxisAngle(left, lean * w * (spine.length < 2 ? 1 : i === 0 ? 0.75 : 0.25 / (spine.length - 1))));
        });
        // the eyes stay on the target while the body turns under them
        if (b.neck) {
            rotateWorld(THREE, b.neck, new THREE.Quaternion().setFromAxisAngle(left, -lean * w * 0.6));
            rotateWorld(THREE, b.neck, new THREE.Quaternion().setFromAxisAngle(up, -(hipTurn + chestExtra) * w * 0.75));
        }
    }
    // feet stay where they were; the knees take up the movement
    legs.forEach((leg) => {
        const root = wp(leg.hip), to = leg.at.clone().sub(root);
        const len = THREE.MathUtils.clamp(to.length(), Math.abs(leg.a1 - leg.a2) + 0.02, (leg.a1 + leg.a2) * 0.999);
        to.normalize();
        const bend = leg.pole.addScaledVector(to, -leg.pole.dot(to)).normalize();
        const k = THREE.MathUtils.clamp((leg.a1 * leg.a1 + len * len - leg.a2 * leg.a2) / (2 * leg.a1 * len), -1, 1);
        aimBone(THREE, leg.hip, leg.knee, leg.hip.quaternion.clone(), to.clone().multiplyScalar(k).addScaledVector(bend, Math.sqrt(1 - k * k)));
        aimBone(THREE, leg.knee, leg.foot, leg.knee.quaternion.clone(), root.addScaledVector(to, len).sub(wp(leg.knee)).normalize());
        const parent = leg.foot.parent.getWorldQuaternion(new THREE.Quaternion());
        leg.foot.quaternion.copy(parent.invert().multiply(leg.turn));
        leg.foot.updateWorldMatrix(false, true);
    });
}

// ---- Reference clips -------------------------------------------------------------------------------------------
// Attacks, blocks and casts are played from CC0 animation clips (see DF_CLIPS) fitted to this skeleton: each bone takes
// the clip's change of orientation from its rest pose, the feet are put back on the ground, and the weapon points
// where the reference holds it. The keys map our progress to the clip's, so the clip's impact lands on ours.
const CLIP_MOVES = {
    spear_piston_thrust: ['kk', 'stab2', [[0, 0], [0.25, 0.15], [0.35, 0.27], [0.60, 0.50], [1, 1]]],
    dual_daggers_cross: ['ual', 'cutA', [[0, 0], [0.33, 0.60], [1, 1]]],
    shield_bash_riposte: ['kk', 'bash', [[0, 0], [0.25, 0.33], [1, 1]]],
    // the two-handers take their footwork, hips and back from a reference, and keep their own arms and blade (BODY_ONLY)
    heavy_overhead_cleave: ['ual', 'heavyOver', [[0, 0.03], [0.21, 0.135], [0.28, 0.16], [0.40, 0.205], [0.50, 0.25], [0.68, 0.52], [1, 0.92]]],
    heavy_slam: ['ual', 'heavyOver', [[0, 0.03], [0.24, 0.135], [0.31, 0.16], [0.46, 0.205], [0.55, 0.25], [0.78, 0.52], [1, 0.92]]],
    heavy_horizontal_sweep: ['ual', 'heavySweep', [[0, 0], [0.22, 0.31], [0.30, 0.375], [0.42, 0.48], [0.54, 0.58], [0.70, 0.74], [1, 0.78]]],
    cut1: ['ual', 'cutA', [[0, 0], [0.30, 0.42], [0.50, 0.69], [1, 1]]],
    cut2: ['ual', 'cutB', [[0, 0], [0.30, 0.34], [0.50, 0.60], [1, 1]]],
    cut3: ['ual', 'cutC', [[0, 0], [0.32, 0.27], [0.52, 0.38], [1, 0.62]]],
    thrust: ['kk', 'stab2', [[0, 0], [0.42, 0.27], [1, 1]]],
    smash: ['kk', 'chop2', [[0, 0], [0.30, 0.42], [0.52, 0.54], [1, 1]]],
    block: ['ual', 'block', [[0, 0], [1, 0.30]]]
};

const BODY_ONLY = /^heavy_/;
const TWO_HANDER = /^(sword|axe)_2h$/;   // the warhammer's arms are placed another way; it keeps its own swing

function clipWanted(glbState, state) {
    const aa = state.actionAttack, c = state.combo, dt = glbState.dt || 1 / 60;
    // one knife jabs: the crossed two-knife cut and the sword cuts throw it up over the head
    if (state.weaponType === 'dagger_1h' && (aa?.active || c?.active)) return { move: 'thrust', u: aa?.active ? aa.u || 0 : c.time / Math.max(0.01, c.duration) };
    if (aa?.active) return CLIP_MOVES[aa.moveId] && (!BODY_ONLY.test(aa.moveId) || TWO_HANDER.test(state.weaponType || '')) ? { move: aa.moveId, u: aa.u || 0 } : null;
    if (c?.active) {
        const u = c.time / Math.max(0.01, c.duration), step = Math.min(3, c.step || 1), kind = c.kind || '';
        if (/unarmed/.test(kind)) return null;   // boxing() poses bare hands
        if (/spear/.test(kind)) return { move: 'thrust', u };
        if (/hammer/.test(kind) || /^(axe|mace)_1h$/.test(state.weaponType || '')) return { move: 'smash', u };   // an axe chops down
        if (/katana|juicy_sword|sword_chain|dagger/.test(kind)) return { move: 'cut' + step, u };
        if (TWO_HANDER.test(state.weaponType || '') && state.weaponPhysics?.active && state.weaponPhysics.moveKey === 'diving_slam') return { move: 'heavy_slam', u };
        return null;
    }
    const free = state.jumpPhase === 'NONE' && !state.dodge?.active && !state.vault?.active && !state.parkour?.active && !state.isMounted && !state.pickup?.active;
    if (free && state.magic?.active) return { move: 'cast', u: state.magic.u || (state.magic.time / Math.max(0.01, state.magic.duration)) };
    const guard = free && (state.parry?.active || state.guardHold) && !/crossbow|rifle/.test(state.weaponType || '');
    glbState.guardT = guard ? Math.min(1, (glbState.guardT || 0) + dt * 6) : 0;
    return guard ? { move: 'block', u: glbState.guardT } : null;
}

function clipFrame(THREE, move, u) {
    const [set, name, keys] = CLIP_MOVES[move], pack = globalThis.DF_CLIPS?.[set], clip = pack?.clips[name];
    if (!clip) return null;
    const slots = globalThis.DF_CLIP_SLOTS, width = slots.length * 4 + 6;
    if (!clip.values) { const raw = atob(clip.data); const bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i); clip.values = new Int16Array(bytes.buffer); }
    const n = Math.max(1, keys.findIndex((k) => k[0] >= u)), a = keys[n - 1], c = keys[n] || keys[keys.length - 1];
    const at = THREE.MathUtils.clamp(a[1] + (c[1] - a[1]) * (u - a[0]) / Math.max(1e-6, c[0] - a[0]), 0, 1) * (clip.n - 1);
    const i = Math.min(clip.n - 2, Math.floor(at)), t = at - i, v = (frame, j) => clip.values[frame * width + j] / 32767;
    const mix = (j) => v(i, j) + (v(i + 1, j) - v(i, j)) * t;
    const turn = {};
    slots.forEach((slot, s) => { turn[slot] = new THREE.Quaternion(mix(s * 4), mix(s * 4 + 1), mix(s * 4 + 2), mix(s * 4 + 3)).normalize(); });
    const base = slots.length * 4;
    const hips = new THREE.Vector3(mix(base), mix(base + 1), mix(base + 2)).multiplyScalar(4), blade = new THREE.Vector3(mix(base + 3), mix(base + 4), mix(base + 5)).normalize();
    // the reference spins right round on some cuts; here the chest stays turned toward the foe, within about 50 degrees
    if (!clip.yaw) {
        const c = slots.indexOf('chest') * 4;
        let last = 0;
        clip.yaw = Array.from({ length: clip.n }, (_, f) => {
            const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(v(f, c), v(f, c + 1), v(f, c + 2), v(f, c + 3)).normalize());
            let y = Math.atan2(fwd.x, fwd.z);
            y += Math.round((last - y) / (Math.PI * 2)) * Math.PI * 2;
            return (last = y);
        });
    }
    const yaw = clip.yaw[i] + (clip.yaw[i + 1] - clip.yaw[i]) * t, limit = 0.9;
    const back = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), limit * Math.tanh(yaw / limit) - yaw);
    Object.values(turn).forEach((q) => q.premultiply(back));
    // the hook is a haymaker that folds the man in half: keep more of his back and his eyes up
    if (name === 'hook') for (const [slot, keep] of [['spine', 0.6], ['chest', 0.55], ['neck', 0.35], ['head', 0.3]]) turn[slot].slerp(new THREE.Quaternion(), 1 - keep);
    return { turn, dirs: pack.dirs, hips: hips.applyQuaternion(back), blade: blade.applyQuaternion(back) };
}

// How this character stands at rest, measured once: each bone's orientation and limb direction, facing +z.
function clipBind(THREE, glbState) {
    if (glbState.clipRest) return glbState.clipRest;
    const b = glbState.bones, bp = glbState.bindPose, root = glbState.root;
    const all = Object.entries(bp).filter(([k]) => b[k]);
    const saved = all.map(([k]) => [b[k], b[k].quaternion.clone(), b[k].position.clone()]);
    const rq = root.quaternion.clone();
    all.forEach(([k, p]) => { b[k].quaternion.copy(p.quat); b[k].position.copy(p.pos); });
    root.quaternion.identity(); root.updateWorldMatrix(true, true);
    const inv = root.getWorldQuaternion(new THREE.Quaternion()).invert(), wp = (n) => n.getWorldPosition(new THREE.Vector3());
    const rest = { q: {}, dir: {}, leg: wp(b.lUpLeg).y - wp(b.lFoot).y, hipUp: wp(b.hips).y - Math.min(wp(b.lFoot).y, wp(b.rFoot).y) };
    globalThis.DF_CLIP_SLOTS.forEach((slot) => { if (b[slot]) rest.q[slot] = inv.clone().multiply(b[slot].getWorldQuaternion(new THREE.Quaternion())); });
    for (const S of ['l', 'r']) {
        const pairs = { Shoulder: 'UpperArm', UpperArm: 'ForeArm', ForeArm: 'Hand', UpLeg: 'Leg', Leg: 'Foot', Foot: 'ToeBase' };
        for (const [from, to] of Object.entries(pairs)) {
            const a = b[S + from], end = b[S + to] || (from === 'Foot' && a?.children.find((c) => c.isBone));
            if (a && end) rest.dir[S + from] = wp(end).sub(wp(a)).applyQuaternion(inv).normalize();
        }
    }
    saved.forEach(([bone, q, p]) => { bone.quaternion.copy(q); bone.position.copy(p); });
    root.quaternion.copy(rq); root.updateWorldMatrix(true, true);
    return (glbState.clipRest = rest);
}

function playClip(THREE, glbState, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    if (!globalThis.DF_CLIPS || !glbState.bindPose) return false;
    const asked = clipWanted(glbState, state), want = asked && CLIP_MOVES[asked.move] ? asked : null;
    if (want) glbState.clip = want;
    const w = glbState.clipW = THREE.MathUtils.clamp((glbState.clipW || 0) + (want ? dt * 12 : -dt * 6), 0, 1);
    glbState.clipBlade = null;
    if (w <= 0 || !glbState.clip || !b.hips || !b.lUpLeg || !b.lFoot) return false;
    const rest = clipBind(THREE, glbState), frame = clipFrame(THREE, glbState.clip.move, glbState.clip.u);
    if (!frame) return false;
    // the reference whips its trunk round between two frames; a heavy man's follows through
    const trunk = glbState.trunk && w > 0.1 ? glbState.trunk : (glbState.trunk = {}), bodyOnly = BODY_ONLY.test(glbState.clip.move);
    // the swing climbs the body: hips first, then the small of the back, then the shoulders
    const lag = bodyOnly ? { hips: 30, spine: 22, chest: 14, neck: 15, head: 20 } : {};
    for (const slot of bodyOnly ? ['hips', 'spine', 'chest', 'neck', 'head'] : ['spine', 'chest', 'neck', 'head']) if (frame.turn[slot]) {
        if (trunk[slot]) frame.turn[slot].copy(trunk[slot].slerp(frame.turn[slot], 1 - Math.exp(-(lag[slot] || 24) * dt)));
        else trunk[slot] = frame.turn[slot].clone();
    }
    const up = new THREE.Vector3(0, 1, 0), face = new THREE.Quaternion().setFromAxisAngle(up, state.yaw);
    // on the move the legs keep walking and only the body above them plays the clip
    const speed = Math.hypot(state.vel.x, state.vel.z);
    const legs = /^block$/.test(glbState.clip.move) ? 1 - THREE.MathUtils.smoothstep(speed, 0.3, 1.2) : 1;
    const wp = (n) => n.getWorldPosition(new THREE.Vector3());
    glbState.root.updateMatrixWorld(true);
    // bones the clips know nothing of go back to rest, so no earlier pass bends them underneath
    Object.entries(glbState.bindPose).forEach(([k, p]) => { if (b[k] && !rest.q[k] && /spine/i.test(k)) b[k].quaternion.slerp(p.quat, w); });
    const floor = (glbState.groundY ?? state.pos.y) + 0.09;
    const hipsAt = new THREE.Vector3(THREE.MathUtils.clamp(frame.hips.x * rest.leg, -0.35, 0.35), 0, THREE.MathUtils.clamp(frame.hips.z * rest.leg, -0.35, 0.35))
        .applyQuaternion(face).add(new THREE.Vector3(state.pos.x, floor + rest.hipUp + frame.hips.y * rest.leg, state.pos.z));
    if (legs > 0) {
        b.hips.position.copy(b.hips.parent.worldToLocal(wp(b.hips).lerp(hipsAt, w * legs)));
        b.hips.updateWorldMatrix(true, true);
    }
    for (const slot of globalThis.DF_CLIP_SLOTS) {
        if (bodyOnly && /Shoulder|Arm|Hand/.test(slot)) continue;
        const bone = b[slot], isLeg = /UpLeg|Leg$|Foot|hips/.test(slot), k = w * (isLeg ? legs : 1);
        if (!bone || !rest.q[slot] || k <= 0) continue;
        const q = face.clone().multiply(frame.turn[slot]);
        // line this skeleton's limb up with the reference's before applying its motion (hands follow the forearm)
        const like = /Hand$/.test(slot) ? slot[0] + 'ForeArm' : slot;
        if (rest.dir[like] && frame.dirs[like]) q.multiply(new THREE.Quaternion().setFromUnitVectors(rest.dir[like], new THREE.Vector3(...frame.dirs[like])));
        q.multiply(rest.q[slot]);
        const local = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q);
        bone.quaternion.slerp(local, k);
        bone.updateWorldMatrix(false, true);
    }
    // whatever the clip's proportions, the lower foot stands on the ground
    if (legs > 0 && state.grounded !== false) {
        const sink = Math.min(wp(b.lFoot).y, wp(b.rFoot).y) - floor;
        b.hips.position.copy(b.hips.parent.worldToLocal(wp(b.hips).addScaledVector(up, -sink * w * legs)));
        b.hips.updateWorldMatrix(true, true);
    }
    if (bodyOnly) return false;
    glbState.clipBlade = frame.blade.applyQuaternion(face);
    return true;
}

// ---- bare hands ----
// A boxer's guard and three blows, posed from his rest pose. Each key is [u, { pose }]; anything a key leaves out is the
// guard's. Fists are [to his left, above the shoulders, ahead] of the chest, in metres; twist is positive when the right
// shoulder comes forward; feet are [to his left, ahead] of where he stands.
const GUARD = { twist: -0.38, lean: 0.10, drop: 0.09, shift: 0.0, l: [0.09, 0.03, 0.34], r: [-0.08, 0.04, 0.24], lf: [0.18, 0.25], rf: [-0.18, -0.24], heel: 0 };
const BOXING = {
    jab: [[0, {}], [0.16, { twist: -0.28, shift: -0.02, l: [0.12, 0.0, 0.25] }],
        [0.42, { twist: -0.68, lean: 0.17, shift: 0.09, l: [0.02, 0.01, 0.80], r: [-0.07, 0.05, 0.20], lf: [0.17, 0.36] }],
        [0.56, { twist: -0.62, lean: 0.16, shift: 0.08, l: [0.03, 0.0, 0.74], lf: [0.17, 0.36] }], [1, {}]],
    cross: [[0, {}], [0.20, { twist: -0.62, drop: 0.10, shift: -0.05, r: [-0.16, 0.0, 0.16] }],
        [0.42, { twist: 0.62, lean: 0.20, drop: 0.09, shift: 0.14, r: [0.01, 0.01, 0.76], l: [0.11, 0.03, 0.20], lf: [0.17, 0.30], heel: 1 }],
        [0.58, { twist: 0.55, lean: 0.19, drop: 0.09, shift: 0.13, r: [0.01, 0.0, 0.68], l: [0.11, 0.03, 0.21], lf: [0.17, 0.30], heel: 0.8 }], [1, {}]],
    upper: [[0, {}], [0.22, { twist: -0.65, lean: 0.25, drop: 0.20, shift: -0.02, r: [-0.20, -0.32, 0.16] }],
        [0.42, { twist: 0.35, lean: 0.04, drop: 0.08, shift: 0.09, r: [0.0, 0.0, 0.44], l: [0.10, 0.02, 0.20], lf: [0.17, 0.30], rf: [-0.17, -0.12], heel: 0.8 }],
        [0.58, { twist: 0.50, lean: 0.0, drop: 0.07, shift: 0.08, r: [0.05, 0.12, 0.40], l: [0.10, 0.02, 0.20], lf: [0.17, 0.30], rf: [-0.17, -0.12], heel: 0.8 }], [1, {}]]
};

function boxPose(keys, u) {
    let n = 1;
    while (n < keys.length - 1 && keys[n][0] < u) n++;
    const [ua, a] = keys[n - 1], [ub, b] = keys[n];
    let t = Math.max(0, Math.min(1, (u - ua) / Math.max(1e-6, ub - ua)));
    // the drive into a blow gathers speed and arrives hard; everything else eases
    t = ub === 0.42 ? t * t * (1.7 - 0.7 * t) : t * t * (3 - 2 * t);
    const out = {};
    for (const k in GUARD) {
        const x = a[k] ?? GUARD[k], y = b[k] ?? GUARD[k];
        out[k] = Array.isArray(x) ? x.map((v, i) => v + (y[i] - v) * t) : x + (y - x) * t;
    }
    return out;
}

// The model has no finger bones, so a fist is shaped into the skin itself: everything past the knuckles is rolled round
// into the palm, as a second set of positions that is blended in when he squares up. It costs nothing while it is off.
function shapeFists(THREE, mesh) {
    const geo = mesh.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, sk = mesh.skeleton;
    const delta = new Float32Array(pos.count * 3), back = mesh.bindMatrix.clone().invert();
    const restAt = (i) => new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert());
    const v = new THREE.Vector3(), moved = new THREE.Vector3();
    let any = false;
    for (const side of ['Left', 'Right']) {
        const h = sk.bones.findIndex((n) => n.name === `${side}Hand`), e = sk.bones.findIndex((n) => n.name === `${side}ForeArm`);
        if (h < 0 || e < 0) continue;
        const wrist = restAt(h), along = wrist.clone().sub(restAt(e)).normalize();
        const palm = new THREE.Vector3(0, -1, 0);                          // he rests palms down
        palm.addScaledVector(along, -palm.dot(along)).normalize();
        const mine = [];
        let tip = 0, mid = 0;
        for (let i = 0; i < pos.count; i++) {
            let w = 0;
            for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === h) w += sw.getComponent(i, k);
            if (w < 0.5) continue;
            v.fromBufferAttribute(pos, i).applyMatrix4(mesh.bindMatrix).sub(wrist);
            const a = v.dot(along);
            mine.push([i, a, v.dot(palm), w]);
            tip = Math.max(tip, a);
        }
        if (mine.length < 20 || tip <= 0) continue;
        const knuckle = tip * 0.50, reach = tip - knuckle, r = reach / 3.4;
        const far = mine.filter((m) => m[1] > knuckle);
        for (const m of far) mid += m[2];
        mid /= Math.max(1, far.length);
        for (const [i, a, depth, w] of mine) {
            if (a <= knuckle) continue;
            const turn = (a - knuckle) / r, off = (depth - mid) * 0.9;       // how far it sits to the palm side of the finger
            const toAlong = knuckle + Math.sin(turn) * (r - off), toDepth = mid + r - Math.cos(turn) * (r - off);
            moved.copy(along).multiplyScalar(toAlong - a).addScaledVector(palm, toDepth - depth).multiplyScalar(Math.min(1, w));
            v.fromBufferAttribute(pos, i).applyMatrix4(mesh.bindMatrix).add(moved).applyMatrix4(back);
            delta.set([v.x - pos.getX(i), v.y - pos.getY(i), v.z - pos.getZ(i)], i * 3);
            any = true;
        }
    }
    if (!any) return false;
    geo.morphAttributes.position = [new THREE.BufferAttribute(delta, 3)];
    geo.morphTargetsRelative = true;
    mesh.updateMorphTargets();
    return true;
}

function clenchFists(THREE, glbState, amount) {
    if (!glbState.fistSkins) {
        if (amount <= 0 || !glbState.model) return;
        glbState.fistSkins = [];
        const done = new Set();
        glbState.model.traverse((n) => {
            if (n.isSkinnedMesh && !n.userData.isOutline && n.geometry.attributes.skinIndex && !/^(armor|rag)_/.test(n.name) && !n.geometry.morphAttributes.position && shapeFists(THREE, n)) done.add(n.geometry.morphAttributes);
        });
        // the rim outline draws the same shape from its own, lighter set of faces: its hands have to close with it
        glbState.model.traverse((n) => {
            if (!n.isMesh || !done.has(n.geometry.morphAttributes)) return;
            n.geometry.morphTargetsRelative = true;
            n.updateMorphTargets();
            glbState.fistSkins.push(n);
        });
    }
    for (const mesh of glbState.fistSkins) if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[0] = amount;
}

function boxing(THREE, glbState, state) {
    const b = glbState.bones, c = state.combo, dt = glbState.dt || 1 / 60;
    if (!glbState.bindPose || !globalThis.DF_CLIP_SLOTS || !b.hips || !b.lFoot || !b.lUpperArm || !b.chest) return;
    const free = state.jumpPhase === 'NONE' && !state.dodge?.active && !state.vault?.active && !state.parkour?.active && !state.isMounted && !state.pickup?.active && !state.actionAttack?.active;
    const bare = !state.weaponType || state.weaponType === 'unarmed';
    const punching = free && bare && c.active && c.kind === 'juicy_unarmed';
    const box = glbState.box || (glbState.box = { w: 0, count: 0, since: 9, step: 0, last: 0, move: 'jab', u: 1 });
    box.since += dt;
    if (punching) {
        const u = c.time / Math.max(0.01, c.duration);
        // a fresh press soon after the last carries on down the combination, so he never throws the same hand twice running
        if (c.step !== box.step || u < box.last - 0.2 || box.since > 0.2) {
            box.count = box.since < 1.1 ? (box.count + 1) % 3 : 0;
            box.move = ['jab', 'cross', 'upper'][box.count];
        }
        box.step = c.step; box.last = u; box.u = u; box.since = 0;
    } else box.u = 1;
    // after the last blow he stays on guard a moment, if he is standing still
    const still = Math.hypot(state.vel.x, state.vel.z) < 0.4;
    const guarding = free && bare && (state.parry?.active || state.guardHold);
    const want = punching || (free && bare && still && box.since < 1.1 && !guarding);
    box.w = THREE.MathUtils.clamp(box.w + (want ? dt * 11 : -dt * (free ? 5 : 14)), 0, 1);
    glbState.fist = THREE.MathUtils.clamp((glbState.fist || 0) + (want || guarding ? dt * 12 : -dt * 6), 0, 1);
    clenchFists(THREE, glbState, glbState.fist);
    if (box.w <= 0) { box.feet = null; return; }
    const pose = boxPose(BOXING[box.move], box.u), w = box.w * box.w * (3 - 2 * box.w);
    const rest = clipBind(THREE, glbState);
    const up = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
    const face = new THREE.Quaternion().setFromAxisAngle(up, state.yaw);
    const fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const wp = (n) => n.getWorldPosition(new THREE.Vector3());
    glbState.root.updateMatrixWorld(true);
    // each foot holds its own spot on the ground, and picks up and steps when the stance has moved on from it
    if (!box.feet) box.feet = { l: { at: wp(b.lFoot), t: 1 }, r: { at: wp(b.rFoot), t: 1 } };
    const bones = globalThis.DF_CLIP_SLOTS.filter((k) => !/hips|UpLeg|Leg$|Foot/.test(k)).map((k) => b[k]).filter(Boolean);
    const before = bones.map((n) => n.quaternion.clone());
    const set = (name, twist, lean) => {
        const bone = b[name];
        if (!bone || !rest.q[name]) return;
        const q = face.clone().multiply(new THREE.Quaternion().setFromAxisAngle(up, twist)).multiply(new THREE.Quaternion().setFromAxisAngle(X, lean)).multiply(rest.q[name]);
        bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
        bone.updateWorldMatrix(false, true);
    };
    const floor = (glbState.groundY ?? state.pos.y) + 0.09;
    const base = { l: wp(b.lFoot), r: wp(b.rFoot) };   // where his feet would be without the stance
    const hipsAt = new THREE.Vector3(state.pos.x, floor + rest.hipUp - pose.drop, state.pos.z).addScaledVector(fwd, pose.shift);
    // the hips are blended in first: the legs are then solved from where they really are, so the feet cannot sink
    const hipsTurn = b.hips.quaternion.clone(), hipsWas = wp(b.hips);
    set('hips', pose.twist * 0.55, pose.lean * 0.3);
    b.hips.quaternion.slerp(hipsTurn, 1 - w);
    b.hips.position.copy(b.hips.parent.worldToLocal(hipsWas.lerp(hipsAt, w)));
    b.hips.updateWorldMatrix(true, true);
    set('spine', pose.twist * 0.85, pose.lean * 0.75);
    set('chest', pose.twist * 1.15, pose.lean);
    set('neck', pose.twist * 0.35, pose.lean * 0.6);
    set('head', pose.twist * 0.08, 0.08);
    for (const S of ['l', 'r']) {
        const sgn = S === 'l' ? 1 : -1, spot = S === 'l' ? pose.lf : pose.rf, heel = S === 'r' ? pose.heel : 0;
        set(S + 'Shoulder', pose.twist * 1.15, pose.lean);
        for (const k of ['UpperArm', 'ForeArm', 'Hand']) {
            const bone = b[S + k], p = glbState.bindPose[S + k];
            if (bone && p) { bone.quaternion.copy(p.quat); bone.updateWorldMatrix(false, true); }
        }
        // the legs, feet planted where the stance puts them; the back heel comes up as the weight goes through
        const foot = new THREE.Vector3(state.pos.x, floor + heel * 0.07, state.pos.z).addScaledVector(left, spot[0]).addScaledVector(fwd, spot[1] + heel * 0.04);
        const mine = box.feet[S], other = box.feet[S === 'l' ? 'r' : 'l'];
        const off = Math.hypot(foot.x - mine.at.x, foot.z - mine.at.z);
        if (mine.t >= 1 && off > 0.10 && (other.t >= 0.6 || off > 0.4)) { mine.from = mine.at.clone(); mine.t = 0; }
        let lift = 0;
        if (mine.t < 1) {
            mine.t = Math.min(1, mine.t + dt / 0.13);
            const k = THREE.MathUtils.smoothstep(mine.t, 0, 1);
            mine.at.set(THREE.MathUtils.lerp(mine.from.x, foot.x, k), floor, THREE.MathUtils.lerp(mine.from.z, foot.z, k));
            lift = Math.sin(Math.PI * mine.t) * 0.08;
        }
        const ankle = new THREE.Vector3(mine.at.x, foot.y + lift, mine.at.z);
        // dropping the guard, the feet step back to where they are wanted
        if (!want) { ankle.lerp(base[S], 1 - w); ankle.y += Math.sin(Math.PI * w) * 0.06; }
        ankle.y = Math.max(floor, ankle.y);
        twoBone(THREE, b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], ankle, fwd.clone().addScaledVector(left, sgn * 0.35).normalize());
        set(S + 'Foot', S === 'l' ? -0.12 : 0.55 - heel * 0.45, heel * 0.55);
    }
    const mid = wp(b.lUpperArm).add(wp(b.rUpperArm)).multiplyScalar(0.5);
    for (const S of ['l', 'r']) {
        const sgn = S === 'l' ? 1 : -1, f = S === 'l' ? pose.l : pose.r, out = THREE.MathUtils.smoothstep(f[2], 0.35, 0.75);
        const fist = mid.clone().addScaledVector(left, f[0]).addScaledVector(up, f[1]).addScaledVector(fwd, f[2]);
        // elbows stay tucked under the fists in guard and turn out as the arm straightens
        const pole = up.clone().negate().addScaledVector(left, sgn * (0.45 + out * 0.5)).addScaledVector(fwd, -0.1).normalize();
        twoBone(THREE, b[S + 'UpperArm'], b[S + 'ForeArm'], b[S + 'Hand'], fist, pole);
        // the fingers roll under the hand, so the wrist is cocked up a little to line the knuckles up with the forearm
        const fore = wp(b[S + 'Hand']).sub(wp(b[S + 'ForeArm'])).normalize(), axis = fore.clone().cross(up);
        if (axis.lengthSq() > 0.01) rotateWorld(THREE, b[S + 'Hand'], new THREE.Quaternion().setFromAxisAngle(axis.normalize(), 0.32));
    }
    if (w < 1) {
        bones.forEach((n, i) => { n.quaternion.slerp(before[i], 1 - w); });
        b.hips.updateWorldMatrix(true, true);
    }
}

// The reference clips turn the shoulders only so far. Carry their own wind-up and unwind further round.
function throwShoulders(THREE, glbState, state) {
    const b = glbState.bones, w = glbState.clipW || 0, move = glbState.clip?.move;
    if (w <= 0 || !glbState.clipBlade || !/^(cut|smash|thrust|punch)/.test(move || '') || !b.lUpperArm || !b.rUpperArm) return;
    glbState.root.updateMatrixWorld(true);
    const wp = (n) => n.getWorldPosition(new THREE.Vector3()), v = wp(b.lUpperArm).sub(wp(b.rUpperArm));
    const fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const turn = THREE.MathUtils.clamp(Math.atan2(-v.dot(fwd), v.dot(left)) * 0.4, -0.35, 0.35) * w;
    const spine = ['spine', 'spine1', 'spine2', 'chest'].map((n) => b[n]).filter(Boolean);
    // he keeps his back fairly straight to load a cut and only folds into it as it lands; the clips double him over early
    if (b.neck && b.hips) {
        const u = state.combo?.active ? state.combo.time / Math.max(0.01, state.combo.duration) : state.actionAttack?.u || 0;
        const trunk = wp(b.neck).sub(wp(b.hips)), lean = Math.atan2(trunk.dot(fwd), trunk.y);
        const most = 0.22 + 0.33 * THREE.MathUtils.smoothstep(u, 0.25, 0.48);
        // nor does he ever hang back behind his own heels
        // and as the cut goes through, his weight stays over the lead leg. (The spine turns from above the hips,
        // so it takes more than the measured angle to move the whole trunk that far.)
        const least = -0.05 + 0.13 * THREE.MathUtils.smoothstep(u, 0.34, 0.52);
        if (lean < least) spine.forEach((bone) => rotateWorld(THREE, bone, new THREE.Quaternion().setFromAxisAngle(left, (least - lean) * 1.6 * w / spine.length)));
        if (lean > most) spine.forEach((bone) => rotateWorld(THREE, bone, new THREE.Quaternion().setFromAxisAngle(left, -(lean - most) * w / spine.length)));
        // and his eyes stay on the man in front of him, not on the ground
        if (b.head) {
            const nod = wp(b.head).sub(wp(b.neck)), down = Math.atan2(nod.dot(fwd), nod.y);
            if (down > 0.3) rotateWorld(THREE, b.neck, new THREE.Quaternion().setFromAxisAngle(left, -(down - 0.3) * w));
        }
    }
    // nor does he topple off to one side as he cuts
    if (b.neck && b.hips) {
        const trunk = wp(b.neck).sub(wp(b.hips)), roll = Math.atan2(trunk.dot(left), trunk.y);
        const over = roll - THREE.MathUtils.clamp(roll, -0.08, 0.08);
        if (over) spine.forEach((bone) => rotateWorld(THREE, bone, new THREE.Quaternion().setFromAxisAngle(fwd, over * 1.6 * w / spine.length)));
    }
    if (state.weaponType === 'dagger_1h') {
        const u = state.actionAttack?.active ? state.actionAttack.u || 0 : state.combo?.active ? state.combo.time / Math.max(0.01, state.combo.duration) : 0;
        const dart = 0.34 * Math.sin(Math.PI * THREE.MathUtils.clamp((u - 0.18) / 0.55, 0, 1)) * w;
        spine.forEach((bone) => rotateWorld(THREE, bone, new THREE.Quaternion().setFromAxisAngle(left, dart / spine.length)));
    }
    spine.forEach((bone) => rotateWorld(THREE, bone, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn / spine.length)));
    if (b.neck) rotateWorld(THREE, b.neck, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -turn * 0.8));
}

// The trunk may sway and twist, but the eyes stay near level: a head that rolls with the spine reads as drunk.
// A held guard or ready stance also keeps breathing, so it never looks frozen.
function steadyHead(THREE, glbState, state) {
    const b = glbState.bones;
    if (!b.neck || !b.head || state.jumpPhase !== 'NONE' || state.dodge?.active || state.vault?.active || state.parkour?.active || state.pickup?.active) return;
    const fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const held = Math.max(glbState.readyW || 0, glbState.clip?.move === 'block' ? glbState.clipW || 0 : 0);
    if (held > 0.01) {
        const clock = glbState.breath = (glbState.breath || 0) + (glbState.dt || 1 / 60) * 2.1;
        [b.spine, b.chest].forEach((bone) => { if (bone) rotateWorld(THREE, bone, new THREE.Quaternion().setFromAxisAngle(left, 0.028 * Math.sin(clock) * held)); });
    }
    glbState.root.updateMatrixWorld(true);
    const wp = (n) => n.getWorldPosition(new THREE.Vector3());
    const nod = wp(b.head).sub(wp(b.neck));
    const roll = Math.atan2(nod.dot(left), nod.y), pitch = Math.atan2(nod.dot(fwd), nod.y);
    // a positive turn about forward tips the crown to his right, about left tips it forward
    rotateWorld(THREE, b.neck, new THREE.Quaternion().setFromAxisAngle(fwd, roll * 0.75));
    rotateWorld(THREE, b.neck, new THREE.Quaternion().setFromAxisAngle(left, (THREE.MathUtils.clamp(pitch, 0, 0.26) - pitch) * 0.75));
}

// With a weapon out and a fight recently on, he does not stand like a man in a queue: feet wide, one leading,
// knees bent, weight low. It holds for a few seconds after the last blow or guard, then he straightens.
function readyStance(THREE, glbState, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    const armed = !state.swordIsSheathed && state.weaponType && !/crossbow|rifle/.test(state.weaponType);
    const fighting = state.combo?.active || state.actionAttack?.active || state.guardHold || state.parry?.active;
    const drew = armed && glbState.drawn !== state.weaponType;
    glbState.drawn = armed ? state.weaponType : null;
    glbState.alert = fighting || drew ? 4 : Math.max(0, (glbState.alert || 0) - dt);
    const busy = state.jumpPhase !== 'NONE' || state.dodge?.active || state.vault?.active || state.parkour?.active
        || state.isMounted || state.isCrouching || state.pickup?.active;
    const speed = Math.hypot(state.vel?.x || 0, state.vel?.z || 0);
    // a long weapon takes two hands just to stand with, so it is never carried slack in one
    const long = /_2h|spear/.test(state.weaponType || '');
    const want = armed && (glbState.alert > 0 || long) && !busy ? 1 - THREE.MathUtils.smoothstep(speed, 0.2, 1.0) : 0;
    glbState.readyW = (glbState.readyW || 0) + (want - (glbState.readyW || 0)) * (1 - Math.exp(-7 * dt));
    const w = glbState.readyW * (1 - (glbState.clipW || 0));
    if (w < 0.01 || !b.hips || !b.lUpLeg || !b.rUpLeg || !b.lFoot || !b.rFoot) return;
    glbState.root.updateMatrixWorld(true);
    const wp = (n) => n.getWorldPosition(new THREE.Vector3());
    const fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const legs = ['l', 'r'].map((S) => {
        const foot = b[S + 'Foot'], sgn = S === 'l' ? 1 : -1;
        const at = wp(foot), turn = foot.getWorldQuaternion(new THREE.Quaternion());
        at.addScaledVector(left, sgn * 0.17 * w).addScaledVector(fwd, sgn * 0.19 * w);
        return { S, sgn, foot, at, turn };
    });
    const moved = wp(b.hips);
    moved.y -= 0.15 * w - 0.006 * Math.sin(glbState.breath || 0) * w;
    b.hips.position.copy(b.hips.parent.worldToLocal(moved));
    b.hips.updateWorldMatrix(true, true);
    legs.forEach((leg) => {
        const pole = fwd.clone().addScaledVector(left, leg.sgn * 0.35).normalize();
        twoBone(THREE, b[leg.S + 'UpLeg'], b[leg.S + 'Leg'], leg.foot, leg.at, pole);
        leg.foot.quaternion.copy(leg.foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(leg.turn));
        leg.foot.updateWorldMatrix(false, true);
    });
    // the free hand comes up in front, ready
    if (/_2h|spear/.test(state.weaponType) || glbState.offHeld || !b.lUpperArm || !b.lHand) return;
    glbState.root.updateMatrixWorld(true);
    const goal = wp(b.lUpperArm).addScaledVector(fwd, 0.17).addScaledVector(left, 0.19).addScaledVector(new THREE.Vector3(0, 1, 0), -0.30);
    const pole = left.clone().multiplyScalar(0.7).add(new THREE.Vector3(0, -1, 0)).normalize();
    twoBone(THREE, b.lUpperArm, b.lForeArm, b.lHand, wp(b.lHand).lerp(goal, w), pole);
}

// The reference clips let an empty hand trail wherever the actor left it: flung out behind in a block, wrapped round
// the ribs mid-cut. A fighter keeps it in front of the chest as a guard, and draws it back to the side as the cut goes through.
function guardOffHand(THREE, glbState, state) {
    const b = glbState.bones, move = glbState.clip?.move, w = glbState.clipW || 0;
    if (!move || w <= 0 || !glbState.clipBlade || !b.lUpperArm || !b.rUpperArm || move === 'cast' || move === 'shield_bash_riposte' || move === 'dual_daggers_cross') return;
    const weapon = state.weaponType || 'unarmed', punch = move.startsWith('punch'), block = move === 'block';
    if (/_2h|spear|crossbow|rifle/.test(weapon)) return;    // both hands are on the weapon
    glbState.root.updateMatrixWorld(true);
    const wp = (n) => n.getWorldPosition(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0);
    const across = wp(b.lUpperArm).sub(wp(b.rUpperArm)).setY(0).normalize(), ahead = across.clone().cross(up).normalize();
    // the hook lands with the right, so a punch is guarded by the left; an empty-handed block raises both
    const sides = block && weapon === 'unarmed' ? ['l', 'r'] : ['l'];
    const u = state.actionAttack?.active ? state.actionAttack.u || 0 : state.combo?.active ? state.combo.time / Math.max(0.01, state.combo.duration) : 0;
    const pull = block || punch ? 0 : THREE.MathUtils.smoothstep(u, 0.30, 0.55) * (1 - THREE.MathUtils.smoothstep(u, 0.75, 1));
    for (const S of sides) {
        const sgn = S === 'l' ? 1 : -1, high = punch || (block && weapon === 'unarmed');
        // blocking with one weapon, the empty hand is drawn back by the ribs, well clear of the steel
        if (block && !high) {
            const back = wp(b.lUpperArm).addScaledVector(ahead, 0.04).addScaledVector(across, 0.15).addScaledVector(up, -0.36);
            twoBone(THREE, b.lUpperArm, b.lForeArm, b.lHand, wp(b.lHand).lerp(back, w), across.clone().multiplyScalar(0.8).addScaledVector(ahead, -0.6).normalize());
            continue;
        }
        // with a one-handed blade the free hand stays wide at the ribs, so it never reads as a second grip
        const goal = wp(b[S + 'UpperArm'])
            .addScaledVector(ahead, high ? 0.27 : 0.12 - 0.12 * pull)
            .addScaledVector(across, sgn * (high ? (sides.length > 1 ? 0.0 : 0.05) : 0.24 + 0.08 * pull))
            .addScaledVector(up, high ? -0.13 : -0.36 - 0.08 * pull);
        // never up over the face: the fist stays under the chin however far the head has dipped
        if (b.head) goal.y = Math.min(goal.y, wp(b.head).y - 0.2);
        const pole = across.clone().multiplyScalar(sgn * 0.7).addScaledVector(up, -1).addScaledVector(ahead, -0.15).normalize();
        twoBone(THREE, b[S + 'UpperArm'], b[S + 'ForeArm'], b[S + 'Hand'], wp(b[S + 'Hand']).lerp(goal, w), pole);
    }
}

// A two-handed windup goes over the head, not through it: where a fist comes too close, both fists and the weapon
// are carried out past it together, so the grip stays as it was.
function clearHead(THREE, glbState, rig, state) {
    const b = glbState.bones, held = rig.twoHandWeaponRoot, room = 0.27;
    if (!held?.visible || state.swordIsSheathed || !/_2h/.test(state.weaponType || '') || !b.head || !b.rHand || !b.lHand) return;
    glbState.root.updateMatrixWorld(true);
    const wp = (n) => n.getWorldPosition(new THREE.Vector3()), wq = (n) => n.getWorldQuaternion(new THREE.Quaternion());
    const fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const skull = wp(b.head);
    skull.y += 0.08;
    const off = [gripPoint(THREE, glbState, 'r'), gripPoint(THREE, glbState, 'l')].map((p) => p.sub(skull)).sort((x, y) => x.length() - y.length())[0];
    const short = room - off.length();
    if (short <= 0) return;
    const push = off.normalize().addScaledVector(left, -0.7).addScaledVector(fwd, 0.7).normalize().multiplyScalar(short * 1.15);
    const before = gripPoint(THREE, glbState, 'r');
    for (const S of ['r', 'l']) {
        const hand = b[S + 'Hand'], turn = wq(hand), side = S === 'l' ? 1 : -1;
        twoBone(THREE, b[S + 'UpperArm'], b[S + 'ForeArm'], hand, wp(hand).add(push), left.clone().multiplyScalar(side).addScaledVector(fwd, 0.5).normalize());
        hand.quaternion.copy(wq(b[S + 'ForeArm']).invert().multiply(turn));
        hand.updateWorldMatrix(false, true);
    }
    held.position.add(gripPoint(THREE, glbState, 'r').sub(before));
    held.updateMatrixWorld(true);
}

// Two-handed means both hands: whatever the passes above did with the arms, the left ends on the weapon.
function keepBothHands(THREE, glbState, rig, state) {
    const b = glbState.bones, held = rig.twoHandWeaponRoot, type = state.weaponType || '';
    const busy = state.jumpPhase !== 'NONE' || state.dodge?.active || state.vault?.active || state.parkour?.active || state.wallMove || state.isMounted || state.pickup?.active;
    if (busy || !held?.visible || state.swordIsSheathed || !glbState.grips || !/_2h|spear/.test(type) || !b.lHand) return;
    glbState.root.updateMatrixWorld(true);
    const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    // a spear is drawn and driven from the ribs, not from up beside the shoulder
    const attacking = state.combo?.active || state.actionAttack?.active;
    const drawn = glbState.lowSpear = THREE.MathUtils.clamp((glbState.lowSpear || 0) + (type === 'spear' && attacking ? 14 : -6) * (glbState.dt || 1 / 60), 0, 1);
    if (drawn > 0 && type === 'spear' && b.rHand) {
        const at = (n) => n.getWorldPosition(new THREE.Vector3()), drop = Math.max(0, at(b.rHand).y - (at(b.rUpperArm).y - 0.30)) * drawn;
        if (drop > 0.005) {
            const back = new THREE.Vector3(-Math.sin(state.yaw), -0.6, -Math.cos(state.yaw)).normalize();
            const goalR = at(b.rHand);
            goalR.y -= drop;
            twoBone(THREE, b.rUpperArm, b.rForeArm, b.rHand, goalR, back);
            wrapHilt(THREE, glbState, 'r', axis);
            held.position.copy(gripPoint(THREE, glbState, 'r'));
            held.updateMatrixWorld(true);
        }
    }
    const along = gripPoint(THREE, glbState, 'l').sub(held.position).dot(axis);
    const lead = type === 'spear' ? THREE.MathUtils.clamp(along, 0.28, 0.55) : /axe|hammer/.test(type) ? -0.17 : -0.15;
    const goal = held.position.clone().addScaledVector(axis, lead);
    if (gripPoint(THREE, glbState, 'l').distanceTo(goal) < 0.05) return;
    const up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    // past the left arm's reach, the right hand brings the whole weapon in toward it
    const wp = (n) => n.getWorldPosition(new THREE.Vector3()), shoulder = wp(b.lUpperArm);
    const reach = shoulder.distanceTo(wp(b.lForeArm)) + wp(b.lForeArm).distanceTo(wp(b.lHand));
    const wrist = goal.clone().add(wp(b.lHand).sub(gripPoint(THREE, glbState, 'l')));
    const short = wrist.distanceTo(shoulder) - reach * 0.97;
    if (short > 0) {
        const pull = shoulder.sub(wrist).normalize().multiplyScalar(Math.min(0.25, short)), hand = b.rHand;
        const turn = hand.getWorldQuaternion(new THREE.Quaternion()), before = gripPoint(THREE, glbState, 'r');
        twoBone(THREE, b.rUpperArm, b.rForeArm, hand, wp(hand).add(pull), left.clone().multiplyScalar(-1).addScaledVector(up, -0.8).normalize());
        hand.quaternion.copy(b.rForeArm.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turn));
        hand.updateWorldMatrix(false, true);
        const moved = gripPoint(THREE, glbState, 'r').sub(before);
        held.position.add(moved);
        goal.add(moved);
        held.updateMatrixWorld(true);
    }
    reachTo(THREE, glbState, 'l', goal, left.clone().addScaledVector(fwd, 0.3).addScaledVector(up, -0.8).normalize(), axis, 1);
}

// Where the elbow hangs is free: it can swing round the line from shoulder to hand without moving the hand or the
// weapon. Many passes move the arms, so the very last one picks the swing that keeps the elbow low and the wrist
// straight, and lets the forearm (not the wrist skin) take half of any turn of the palm.
const ELBOW_LIFT = 55 * Math.PI / 180, WRIST_EASY = 50 * Math.PI / 180;
function placeElbows(THREE, glbState, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    const mem = glbState.swivel || (glbState.swivel = { l: 0, r: 0 });
    const free = state.jumpPhase !== 'NONE' || state.dodge?.active || state.vault?.active || state.parkour?.active || state.wallMove || state.isMounted;
    const wp = (n) => n.getWorldPosition(new THREE.Vector3()), wq = (n) => n.getWorldQuaternion(new THREE.Quaternion());
    const down = new THREE.Vector3(0, -1, 0), left = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
    const bendOf = (local, flat) => { // how far the hand is bent off the line of the forearm, turning aside
        const d = local.clone().multiply(flat.clone().invert()), a = b.rHand.position.clone().normalize();
        const t = d.x * a.x + d.y * a.y + d.z * a.z;
        const twist = new THREE.Quaternion(a.x * t, a.y * t, a.z * t, d.w).normalize();
        return 2 * Math.acos(Math.min(1, Math.abs(d.multiply(twist.invert()).w)));
    };
    glbState.root.updateMatrixWorld(true);
    for (const S of ['l', 'r']) {
        const up = b[S + 'UpperArm'], fore = b[S + 'ForeArm'], hand = b[S + 'Hand'], flat = glbState.bindPose?.[S + 'Hand']?.quat;
        if (!up || !fore || !hand || !flat) continue;
        const sh = wp(up), el = wp(fore), ha = wp(hand), grip = wq(hand), turn = wq(fore);
        const n = ha.clone().sub(sh).normalize(), arm = el.clone().sub(sh), out = left.clone().multiplyScalar(S === 'l' ? 1 : -1);
        const low = ha.y < sh.y + 0.05; // overhead, the elbow is meant to be up
        const cost = (angle) => {
            const q = new THREE.Quaternion().setFromAxisAngle(n, angle), a = arm.clone().applyQuaternion(q), u = a.clone().normalize();
            const bend = bendOf(q.clone().multiply(turn).invert().multiply(grip), flat);
            const lift = low ? Math.max(0, u.angleTo(down) - ELBOW_LIFT) : 0;
            const inside = Math.max(0, -0.07 - a.dot(out)); // not through the ribs
            return lift * lift + 2 * Math.max(0, bend - WRIST_EASY) ** 2 + 40 * inside * inside + 0.02 * angle * angle + 0.08 * (angle - mem[S]) ** 2;
        };
        let best = 0, least = free ? -1 : cost(0);
        if (!free) for (let i = -15; i <= 15; i++) { const c = cost(i * 0.14); if (c < least - 1e-4) { least = c; best = i * 0.14; } }
        mem[S] += THREE.MathUtils.clamp(best - mem[S], -9 * dt, 9 * dt);
        if (free) continue;
        if (Math.abs(mem[S]) > 1e-3) rotateWorld(THREE, up, new THREE.Quaternion().setFromAxisAngle(n, mem[S]));
        hand.quaternion.copy(wq(fore).invert().multiply(grip));
        const axis = hand.position.clone().normalize(), d = hand.quaternion.clone().multiply(flat.clone().invert());
        if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
        const share = THREE.MathUtils.clamp(2 * Math.atan2(d.x * axis.x + d.y * axis.y + d.z * axis.z, d.w) * 0.5, -0.8, 0.8);
        fore.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, share));
        fore.updateWorldMatrix(false, false);
        hand.quaternion.copy(wq(fore).invert().multiply(grip));
        hand.updateWorldMatrix(false, true);
    }
}

// Out of a fight the two-hander rides in front of him, point forward and up, both hands on it: low and easy at a
// walk, high across the chest at a run so the pommel clears his thighs, thrown up in a leap and let sink on landing.
function travelHeavy(THREE, glbState, rig, state) {
    const b = glbState.bones, held = rig.twoHandWeaponRoot, dt = glbState.dt || 1 / 60;
    const busy = state.combo?.active || state.actionAttack?.active || state.guardHold || state.parry?.active || state.autoBlockGuard?.active
        || state.weaponPhysics?.guardActive || (state.weaponPhysics?.guardBlend || 0) > 0.25 || state.dodge?.active || state.vault?.active
        || state.parkour?.active || state.wallMove || state.isMounted || state.pickup?.active || state.crawling;
    const on = held?.visible && !state.swordIsSheathed && state.twoHandCarryStyle !== 'back_stowed' && glbState.grips && /^(sword|axe|warhammer)_2h$/.test(state.weaponType || '') && b.hips && b.lHand && b.rHand;
    if (!on) { glbState.travel = null; return; }
    const speed = Math.hypot(state.vel.x, state.vel.z), run = THREE.MathUtils.smoothstep(speed, 2.5, 5);
    // [forward, to his left, above the hips, blade pitch, blade turned to his left]
    let goal = [0.28, -0.03, 0.08, 44, 6].map((v, i) => THREE.MathUtils.lerp(v, [0.28, -0.04, 0.19, 40, 60][i], run));
    if (state.jumpPhase === 'ANTIC') goal = [0.19, -0.12, 0.0, 20, 5];
    else if (state.jumpPhase === 'AIR') goal = (state.vel.y || 0) < -3 ? [0.31, -0.03, 0.2, 52, 5] : [0.25, -0.03, 0.34, 70, 5];
    else if (state.jumpPhase === 'LAND') goal = [0.3, -0.04, -0.02, 22, 5];
    const t = glbState.travel || (glbState.travel = { at: goal.slice(), w: 0 });
    t.w = THREE.MathUtils.clamp(t.w + (busy ? -10 : 4) * dt, 0, 1);
    // flat out, the blade trails low behind him, clear of his face and his legs
    t.sprint = THREE.MathUtils.clamp((t.sprint || 0) + ((state.jumpPhase === 'NONE' && speed > (t.fast ? 4.3 : 5.2)) ? 4 : -4) * dt, 0, 1);
    t.fast = state.jumpPhase === 'NONE' && speed > (t.fast ? 4.3 : 5.2);
    if (t.w <= 0) return;
    // the weight of the blade: it arrives a moment behind the body
    t.at = t.at.map((v, i) => v + (goal[i] - v) * (1 - Math.exp(-(i === 3 ? 10 : 14) * dt)));
    const w = THREE.MathUtils.smoothstep(t.w, 0, 1) * (1 - THREE.MathUtils.smoothstep(t.sprint, 0, 1));
    if (w <= 0.001) return;
    const stride = speed > 0.4 && state.jumpPhase === 'NONE' ? Math.sin(state.stridePhase || 0) : 0;
    const [f, l, h, pitch, yaw] = t.at.map((v, i) => v + stride * [0, 0.025 + 0.02 * run, 0, 2, 3][i]);
    glbState.root.updateMatrixWorld(true);
    const up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const p = pitch * Math.PI / 180, q = yaw * Math.PI / 180;
    const aim = fwd.clone().multiplyScalar(Math.cos(p) * Math.cos(q)).addScaledVector(left, Math.cos(p) * Math.sin(q)).addScaledVector(up, Math.sin(p));
    const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    held.quaternion.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(axis, aim), w));
    axis.set(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    // the left shoulder comes forward so that hand can reach across to the pommel
    if (b.lShoulder) rotateWorld(THREE, b.lShoulder, new THREE.Quaternion().setFromAxisAngle(up, -0.22 * w));
    glbState.root.updateMatrixWorld(true);
    const at = b.hips.getWorldPosition(new THREE.Vector3()).addScaledVector(fwd, f).addScaledVector(left, l).addScaledVector(up, h);
    reachTo(THREE, glbState, 'r', gripPoint(THREE, glbState, 'r').lerp(at, w), left.clone().multiplyScalar(-1).addScaledVector(up, -0.7).normalize(), axis, w);
    held.position.copy(gripPoint(THREE, glbState, 'r'));
    held.updateMatrixWorld(true);
    const second = held.position.clone().addScaledVector(axis, /axe|hammer/.test(state.weaponType) ? -0.17 : -0.15);
    reachTo(THREE, glbState, 'l', gripPoint(THREE, glbState, 'l').lerp(second, w), left.clone().addScaledVector(up, -0.8).addScaledVector(fwd, 0.3).normalize(), axis, w);
}

// The weapon of a clip: in the right fist, pointing as the reference holds it, edge leading; both hands on a long grip.
// Where the point of the weapon is through each attack, as [progress, forward, to his left, up]: it is wound back,
// meets the target out in front, and carries on past it before he recovers. Thrusts go out and back on one line.
const BLADE_PATHS = {
    cut1: [[0, 0.7, 0.05, 0.7], [0.15, -0.1, -0.98, -0.1], [0.28, -0.75, -0.65, -0.15], [0.44, 0.97, -0.2, 0.1], [0.57, 0.35, 0.9, 0.25], [0.74, -0.35, 0.85, 0.4], [1, 0.1, 0.65, 0.75]],
    cut2: [[0, -0.3, 0.8, 0.5], [0.25, -0.8, 0.55, 0.25], [0.41, 0.95, 0.3, 0], [0.55, 0.35, -0.9, -0.2], [0.75, -0.4, -0.87, -0.3], [1, 0.25, -0.9, 0.3]],
    cut3: [[0, -0.3, -0.7, 0.65], [0.2, -0.6, -0.2, 0.77], [0.32, -0.55, -0.1, 0.83], [0.43, 0.85, 0, 0.52], [0.54, 0.91, 0.05, -0.42], [0.72, 0.85, 0.3, -0.42], [1, 0.85, 0.4, -0.3]],
    smash: [[0, 0.7, 0.2, 0.7], [0.22, -0.75, 0.25, 0.6], [0.32, -0.45, 0.1, 0.9], [0.42, 0.75, 0, 0.66], [0.52, 0.86, 0, -0.5], [0.72, 0.55, -0.25, -0.8], [1, 0.85, -0.1, -0.2]],
    // the overhead hangs down his back before it comes over; the sweep is taken right round behind the right hip
    heavy_overhead_cleave: [[0.08, 0.45, 0, 0.9], [0.2, -0.1, -0.5, 0.86], [0.25, -0.65, -0.35, 0.67], [0.30, -0.86, 0, -0.5], [0.38, 0.1, 0, 0.99], [0.46, 0.98, 0, -0.12], [0.54, 0.77, 0, -0.63], [0.68, 0.72, 0.1, -0.68], [0.9, 0.8, 0.15, -0.3]],
    heavy_horizontal_sweep: [[0.08, 0.4, -0.85, 0.35], [0.2, -0.65, -0.73, 0.2], [0.31, -0.97, -0.2, 0.12], [0.38, 0.05, -0.99, 0.1], [0.45, 0.9, 0.43, 0], [0.54, 0.2, 0.97, -0.1], [0.68, -0.35, 0.93, -0.05], [0.9, 0.2, 0.9, 0.35]],
    spear: [[0, 0.96, 0.2, 0.15], [0.22, 1, 0.02, 0.02], [0.75, 1, 0.02, 0.02], [1, 0.96, 0.2, 0.15]]
};

function bladePath(THREE, state, move, u) {
    const keys = BLADE_PATHS[state.weaponType === 'spear' && /thrust/.test(move || '') ? 'spear' : move];
    if (!keys) return null;
    const f = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), l = new THREE.Vector3(f.z, 0, -f.x);
    const dir = (k) => f.clone().multiplyScalar(k[1]).addScaledVector(l, k[2]).setY(k[3]).normalize();
    const n = keys.findIndex((k) => k[0] >= u);
    if (n === 0) return dir(keys[0]);
    if (n < 0) return dir(keys[keys.length - 1]);
    const a = dir(keys[n - 1]), t = (u - keys[n - 1][0]) / (keys[n][0] - keys[n - 1][0]);
    return a.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a, dir(keys[n])), t));
}

// The two-handed cuts have no reference clip: lay the blade on its path from the wind-up through the follow-through.
function swingHeavy(THREE, state, held) {
    const aa = state.actionAttack;
    if (!aa?.active) return;
    const u = aa.u || 0, to = bladePath(THREE, state, aa.moveId, u);
    const w = THREE.MathUtils.smoothstep(u, 0.06, 0.2) * (1 - THREE.MathUtils.smoothstep(u, 0.72, 0.92));
    if (!to || w <= 0) return;
    const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    held.quaternion.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(axis, to), w));
}

// How far into the wind-up of a two-handed cut he is: the shoulders turn (or arch) away and the hands go back.
function windUp(THREE, glbState, state) {
    const aa = state.actionAttack;
    if (!aa?.active || !/^heavy_(overhead|horizontal)/.test(aa.moveId)) return null;
    const u = aa.u || 0, w = THREE.MathUtils.smoothstep(u, 0.04, 0.24) * (1 - THREE.MathUtils.smoothstep(u, 0.31, 0.42));
    return w > 0.001 ? { w, sweep: aa.moveId === 'heavy_horizontal_sweep' } : null;
}

function seatClipWeapon(THREE, glbState, rig, state, held) {
    const b = glbState.bones, wp = (n) => n.getWorldPosition(new THREE.Vector3());
    glbState.root.updateMatrixWorld(true);
    const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    // steel has weight: it swings round, it never jumps to a new direction between two frames
    let blade = (glbState.clip && bladePath(THREE, state, glbState.clip.move, glbState.clip.u)) || glbState.clipBlade.clone();
    // the stab borrows a polearm's arm motion, but a knife points where it is going
    if (state.weaponType === 'dagger_1h' && glbState.clip?.move === 'thrust') blade.set(Math.sin(state.yaw), 0.12, Math.cos(state.yaw)).normalize();
    const was = glbState.bladeDir, most = 0.55 * (glbState.dt || 1 / 60) * 60;
    if (was && was.angleTo(blade) > most) blade = was.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(was, blade), most / was.angleTo(blade)));
    glbState.bladeDir = blade.clone();
    const to = new THREE.Quaternion().setFromUnitVectors(axis, blade);
    held.quaternion.premultiply(new THREE.Quaternion().slerp(to, glbState.clipW));
    const up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = up.clone().cross(fwd).normalize();
    edgeToCut(THREE, glbState, held, state, left);
    axis.set(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    wrapHilt(THREE, glbState, 'r', axis, glbState.clipW);
    held.position.copy(gripPoint(THREE, glbState, 'r'));
    held.updateMatrixWorld(true);
    glbState.fist = null;
    if (held !== rig.twoHandWeaponRoot || !b.lHand) return;
    // spear, crossbow and rifle take the second hand further forward: along the shaft, or under the fore-end
    if (/spear|crossbow|rifle/.test(state.weaponType)) {
        const lead = state.weaponType === 'spear'
            ? THREE.MathUtils.clamp(gripPoint(THREE, glbState, 'l').sub(held.position).dot(axis), 0.28, 0.55) : 0.24;
        const elbow = left.clone().addScaledVector(up, -0.7).normalize();
        reachTo(THREE, glbState, 'l', gripPoint(THREE, glbState, 'l').lerp(held.position.clone().addScaledVector(axis, lead), glbState.clipW), elbow, axis, glbState.clipW);
        return;
    }
    if (!/_2h/.test(state.weaponType)) return;
    const hilt = /axe|hammer/.test(state.weaponType) ? held.position.clone().addScaledVector(axis, -0.17)
        : rig.pommelGrip2H ? wp(rig.pommelGrip2H) : held.position.clone().addScaledVector(axis, -0.15);
    const out = left.clone().addScaledVector(fwd, 0.45).addScaledVector(up, -0.55).normalize();
    reachTo(THREE, glbState, 'l', gripPoint(THREE, glbState, 'l').lerp(hilt, glbState.clipW), out, axis, glbState.clipW);
}

// On guard the weapon is held where a fighter holds it. Posed before the clips play, so a cut or a block grows out
// of this and settles back into it, never through the relaxed carry.
function readyArms(THREE, glbState, rig, state) {
    const b = glbState.bones, w = glbState.readyW || 0, type = state.weaponType || '';
    const held = [rig.twoHandWeaponRoot, rig.oneHandWeaponRoot].find((r) => r?.visible);
    if (w < 0.01 || !held || state.swordIsSheathed || !glbState.grips || !b.rUpperArm || !b.rHand || !/sword|axe|dagger|hammer|mace|spear/.test(type)) return;
    glbState.root.updateMatrixWorld(true);
    const at = (n) => n.getWorldPosition(new THREE.Vector3());
    const up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const spear = type === 'spear', heavy = /_2h/.test(type);
    const chest = at(b.lUpperArm).add(at(b.rUpperArm)).multiplyScalar(0.5);
    // [forward, to his left, down] from the right shoulder, or from between the shoulders when both hands are on it
    const from = heavy ? chest : at(b.rUpperArm);
    const [f, l, d] = spear ? [0.13, -0.13, 0.38] : heavy ? [0.30, -0.05, 0.34] : [0.30, -0.02, 0.28];
    const goal = from.clone().addScaledVector(fwd, f).addScaledVector(left, l).addScaledVector(up, -d);
    const pole = left.clone().multiplyScalar(-0.7).addScaledVector(up, -1).addScaledVector(fwd, spear ? -0.6 : 0).normalize();
    twoBone(THREE, b.rUpperArm, b.rForeArm, b.rHand, at(b.rHand).lerp(goal, w), pole);
    const aim = (spear ? fwd.clone().addScaledVector(up, 0.16).addScaledVector(left, 0.22)
        : fwd.clone().multiplyScalar(0.7).addScaledVector(up, heavy ? 0.8 : 0.7).addScaledVector(left, heavy ? 0.22 : 0.08)).normalize();
    const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    held.quaternion.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(axis, aim), w));
    axis.set(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    wrapHilt(THREE, glbState, 'r', axis, w);
    held.position.copy(gripPoint(THREE, glbState, 'r'));
    held.updateMatrixWorld(true);
    if (!(spear || heavy) || !b.lHand) return;
    const second = spear ? held.position.clone().addScaledVector(axis, 0.46)
        : /axe|hammer/.test(type) ? held.position.clone().addScaledVector(axis, -0.17)
            : (rig.pommelGrip2H ? at(rig.pommelGrip2H) : held.position.clone().addScaledVector(axis, -0.15));
    const elbow = left.clone().addScaledVector(up, -0.8).addScaledVector(fwd, 0.2).normalize();
    reachTo(THREE, glbState, 'l', gripPoint(THREE, glbState, 'l').lerp(second, w), elbow, axis, w);
}

// Guard with a gun: it is brought across the chest, driven out with a step into whoever is there, and drawn back.
function shoveGun(THREE, glbState, rig, state, fwd, left, up) {
    const b = glbState.bones, held = rig.twoHandWeaponRoot, t = state.shove.time, ease = THREE.MathUtils.smoothstep;
    const load = ease(t, 0, 0.12) * (1 - ease(t, 0.40, 0.6)), push = ease(t, 0.12, 0.22) * (1 - ease(t, 0.40, 0.6));
    const at = (n) => n.getWorldPosition(new THREE.Vector3());
    const legs = ['l', 'r'].filter((S) => b[S + 'UpLeg'] && b[S + 'Leg'] && b[S + 'Foot']).map((S) => {
        const foot = b[S + 'Foot'], sgn = S === 'l' ? 1 : -1;
        return { S, sgn, foot, to: at(foot).addScaledVector(fwd, S === 'l' ? 0.46 * push : -0.06 * push).addScaledVector(up, S === 'l' ? 0.07 * Math.sin(Math.PI * ease(t, 0.1, 0.24)) : 0), turn: foot.getWorldQuaternion(new THREE.Quaternion()) };
    });
    const hips = at(b.hips).addScaledVector(fwd, -0.10 * load * (1 - push) + 0.27 * push);
    hips.y -= 0.09 * load;
    b.hips.position.copy(b.hips.parent.worldToLocal(hips));
    b.hips.updateWorldMatrix(true, true);
    if (b.spine) rotateWorld(THREE, b.spine, new THREE.Quaternion().setFromAxisAngle(left, 0.50 * push - 0.14 * load * (1 - push)));
    legs.forEach((leg) => {
        twoBone(THREE, b[leg.S + 'UpLeg'], b[leg.S + 'Leg'], leg.foot, leg.to, fwd.clone().addScaledVector(left, leg.sgn * 0.35).normalize());
        leg.foot.quaternion.copy(leg.foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(leg.turn));
    });
    glbState.root.updateMatrixWorld(true);
    // the gun lies across the body, muzzle to the left and a little up, hands a shoulder width apart
    const chest = at(b.rUpperArm).lerp(at(b.lUpperArm), 0.5);
    const goal = chest.clone().addScaledVector(fwd, 0.18 + 0.44 * push).addScaledVector(left, -0.17).addScaledVector(up, -0.20 + 0.05 * push);
    const w = ease(t, 0, 0.1) * (1 - ease(t, 0.46, 0.6));
    const aim = fwd.clone().addScaledVector(left, -w).multiplyScalar(1 - w).addScaledVector(left, w).addScaledVector(up, 0.28 * w - 0.2 * (1 - w)).normalize();
    const low = at(b.rUpperArm).addScaledVector(fwd, 0.20).addScaledVector(left, 0.05).addScaledVector(up, -0.33);
    const elbow = (side) => left.clone().multiplyScalar(0.55 * side).addScaledVector(up, -1).addScaledVector(fwd, -0.1).normalize();
    twoBone(THREE, b.rUpperArm, b.rForeArm, b.rHand, low.lerp(goal, w), elbow(-1));
    const side = up.clone().cross(aim).normalize();
    held.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, aim.clone().cross(side), aim));
    if (held.parent) held.quaternion.premultiply(held.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
    wrapHilt(THREE, glbState, 'r', aim);
    held.position.copy(gripPoint(THREE, glbState, 'r'));
    held.updateMatrixWorld(true);
    reachTo(THREE, glbState, 'l', held.position.clone().addScaledVector(aim, 0.3), elbow(1), aim, 1);
}

// A crossbow or rifle is brought to the shoulder to shoot.
function aimRanged(THREE, glbState, rig, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60, held = rig.twoHandWeaponRoot;
    const ranged = /crossbow|rifle/.test(state.weaponType || '') && held?.visible && !state.swordIsSheathed;
    const busy = state.jumpPhase !== 'NONE' || state.dodge?.active || state.vault?.active || state.parkour?.active || state.isMounted || state.pickup?.active;
    const shoving = ranged && !busy && state.shove?.active;
    const trigger = ranged && !busy && state.combo?.active;
    glbState.aimHold = shoving ? 0 : trigger ? 0.7 : Math.max(0, (glbState.aimHold || 0) - dt);
    const want = ranged && !busy && glbState.aimHold > 0 ? 1 : 0;
    const w0 = glbState.aimW = ranged ? THREE.MathUtils.clamp((glbState.aimW || 0) + (want ? dt * 7 : -dt * 4), 0, 1) : 0;
    const w = THREE.MathUtils.smoothstep(w0, 0, 1);
    // carried or shouldered, the gun is one thing with both hands on it
    if (!ranged || busy || !glbState.grips || !b.rUpperArm || !b.lUpperArm || !b.rHand || !b.lHand) return;
    glbState.root.updateMatrixWorld(true);
    const at = (n) => n.getWorldPosition(new THREE.Vector3());
    const up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    if (w > 0.01) {
        // left shoulder to the target, eyes still on it
        const spine = ['spine', 'spine1', 'spine2', 'chest'].map((n) => b[n]).filter(Boolean);
        spine.forEach((bone) => rotateWorld(THREE, bone, new THREE.Quaternion().setFromAxisAngle(up, -0.42 * w / spine.length)));
        if (b.neck) rotateWorld(THREE, b.neck, new THREE.Quaternion().setFromAxisAngle(up, 0.36 * w));
        // the cheek comes down on the stock
        if (b.neck) rotateWorld(THREE, b.neck, new THREE.Quaternion().setFromAxisAngle(fwd, 0.16 * w).multiply(new THREE.Quaternion().setFromAxisAngle(left, 0.12 * w)));
        glbState.root.updateMatrixWorld(true);
        // left foot forward, right foot back, knees soft: the stance takes the kick
        const hips = at(b.hips), floor = glbState.groundY ?? state.pos.y;
        const legs = ['l', 'r'].filter((S) => b[S + 'UpLeg'] && b[S + 'Leg'] && b[S + 'Foot']).map((S) => {
            const foot = b[S + 'Foot'], sgn = S === 'l' ? 1 : -1, now = at(foot);
            // wherever the swing under this had put them, the feet come to a shooting stance
            const set = hips.clone().addScaledVector(left, sgn * 0.15).addScaledVector(fwd, sgn * 0.19);
            set.y = floor + 0.09;
            return { S, sgn, foot, to: now.lerp(set, w), turn: foot.getWorldQuaternion(new THREE.Quaternion()) };
        });
        hips.y += (floor + Math.min(glbState.biped?.standHips || 0.94, 1.05) - 0.07 - hips.y) * w;
        b.hips.position.copy(b.hips.parent.worldToLocal(hips));
        b.hips.updateWorldMatrix(true, true);
        legs.forEach((leg) => {
            twoBone(THREE, b[leg.S + 'UpLeg'], b[leg.S + 'Leg'], leg.foot, leg.to, fwd.clone().addScaledVector(left, leg.sgn * 0.35).normalize());
            leg.foot.quaternion.copy(leg.foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(leg.turn));
        });
        glbState.root.updateMatrixWorld(true);
    }
    if (shoving) { shoveGun(THREE, glbState, rig, state, fwd, left, up); return; }
    const kick = state.combo?.active ? Math.exp(-state.combo.time * 9) * Math.min(1, state.combo.time * 60) : 0;
    // the shot shoves the shoulders back
    if (kick > 0.01 && b.spine) { rotateWorld(THREE, b.spine, new THREE.Quaternion().setFromAxisAngle(left, -0.16 * kick)); glbState.root.updateMatrixWorld(true); }
    const shoulder = at(b.rUpperArm);
    const low = shoulder.clone().addScaledVector(fwd, 0.16).addScaledVector(left, 0.09).addScaledVector(up, -0.22);
    const high = shoulder.clone().addScaledVector(fwd, 0.20 - 0.08 * kick).addScaledVector(left, 0.11).addScaledVector(up, -0.06);
    const grip = low.lerp(high, w);
    const aim = fwd.clone().addScaledVector(left, 0.36 * (1 - w)).addScaledVector(up, -0.34 * (1 - w) + 0.34 * kick).normalize();
    twoBone(THREE, b.rUpperArm, b.rForeArm, b.rHand, grip, left.clone().multiplyScalar(-0.45).addScaledVector(up, -0.9).normalize());
    // sights up: the roll is set from the sky, so nothing can turn the gun on its side
    const side = up.clone().cross(aim).normalize();
    held.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, aim.clone().cross(side), aim));
    if (held.parent) held.quaternion.premultiply(held.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
    wrapHilt(THREE, glbState, 'r', aim);
    held.position.copy(gripPoint(THREE, glbState, 'r'));
    held.updateMatrixWorld(true);
    reachTo(THREE, glbState, 'l', held.position.clone().addScaledVector(aim, 0.28),
        left.clone().multiplyScalar(0.35).addScaledVector(up, -1).normalize(), aim, 1);
}

// Into a swing or a guard, out of it, or between two ways of carrying a weapon, the finished pose used to change in
// a single frame. Carry the difference over and let it die away: quickly on the way in, so a strike is not held up.
function blendStances(THREE, glbState, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60;
    if (!b.hips || !b.rHand || !b.lHand) return;
    const key = state.actionAttack?.active ? `a:${state.actionAttack.moveId}` : state.combo?.active ? `c:${state.combo.step}`
        : (state.guardHold || state.parry?.active) ? 'guard' : 'free';
    const mem = glbState.stance || (glbState.stance = { key, pose: {}, off: null, t: 0, len: 0.1, weapon: state.weaponType });
    const bones = Object.entries(b).filter(([, bone]) => bone?.isObject3D);
    glbState.root.updateMatrixWorld(true);
    const turn = glbState.root.getWorldQuaternion(new THREE.Quaternion()).invert(), hipsAt = b.hips.getWorldPosition(new THREE.Vector3());
    const hands = [b.rHand, b.lHand].map((h) => h.getWorldPosition(new THREE.Vector3()).sub(hipsAt).applyQuaternion(turn));
    // a hand that leaps in one frame outside a swing is a change of carry
    const leapt = key === 'free' && mem.key === 'free' && !mem.off && mem.hands && Math.max(hands[0].distanceTo(mem.hands[0]), hands[1].distanceTo(mem.hands[1])) > 0.16;
    const moving = state.jumpPhase !== 'NONE' || state.dodge?.active || state.vault?.active || state.parkour?.active || state.pivot?.active;
    if (mem.weapon === state.weaponType && !moving && (key !== mem.key || leapt) && mem.pose.hips) {
        mem.len = key === 'free' ? 0.22 : key === 'guard' ? 0.18 : 0.1;
        mem.off = {};
        bones.forEach(([k, bone]) => {
            const last = mem.pose[k];
            if (!last) return;
            const q = last.clone().multiply(bone.quaternion.clone().invert());
            if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
            mem.off[k] = q;
        });
        mem.drop = mem.hipY - b.hips.position.y;
        mem.t = 0;
    }
    mem.key = key;
    mem.weapon = state.weaponType;
    if (mem.off) {
        mem.t += dt;
        const w = moving ? 0 : 1 - THREE.MathUtils.smoothstep(mem.t, 0, mem.len);
        bones.forEach(([k, bone]) => { if (mem.off[k]) bone.quaternion.premultiply(new THREE.Quaternion().slerp(mem.off[k], w)); });
        if (Math.abs(mem.drop) < 0.6 / (b.hips.parent.getWorldScale(new THREE.Vector3()).y || 1)) b.hips.position.y += mem.drop * w;
        if (w <= 0) mem.off = null;
    }
    bones.forEach(([k, bone]) => (mem.pose[k] || (mem.pose[k] = new THREE.Quaternion())).copy(bone.quaternion));
    mem.hipY = b.hips.position.y;
    mem.hands = hands;
}

// The weapon is put in the fist early on, and the passes after that move the arms. Once the pose is final, turn the
// edge into the cut, bring the weapon back to the fist, and for two hands put the left on the lower grip.
// Carried in one hand, a weapon stands off the forearm: a fist cannot hold a hilt in line with the arm. Spears, maces
// and hammers are also brought back into the fist here, since the passes above move the arm after placing them.
const CARRY_ANGLE = 62 * Math.PI / 180;
function cockWrist(THREE, glbState, rig, state, held) {
    const b = glbState.bones, hafted = /spear|mace|hammer/.test(state.weaponType);
    const fighting = state.combo?.active || state.actionAttack?.active || state.guardHold || state.parry?.active;
    // only the run needs it: standing on guard and walking already hold the blade well clear of the arm
    const want = fighting || held !== rig.oneHandWeaponRoot ? 0 : THREE.MathUtils.smoothstep(glbState.runBlend || 0, 0, 0.17) * (1 - (glbState.readyW || 0));
    const rate = (glbState.dt || 1 / 60) * 5;
    const w = glbState.carryW = (glbState.carryW || 0) + THREE.MathUtils.clamp(want - (glbState.carryW || 0), -rate, rate);
    if (!b.rHand || !b.rForeArm || (w < 0.01 && !hafted)) return;
    glbState.root.updateMatrixWorld(true);
    const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    if (w >= 0.01) {
        const fore = b.rHand.getWorldPosition(new THREE.Vector3()).sub(b.rForeArm.getWorldPosition(new THREE.Vector3())).normalize();
        // tipped up and forward off the forearm, a little clear of the leg
        const off = new THREE.Vector3(Math.sin(state.yaw) - 0.12 * Math.cos(state.yaw), 1, Math.cos(state.yaw) + 0.12 * Math.sin(state.yaw));
        off.addScaledVector(fore, -off.dot(fore)).normalize();
        const aim = fore.multiplyScalar(Math.cos(CARRY_ANGLE)).addScaledVector(off, Math.sin(CARRY_ANGLE));
        held.quaternion.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(axis, aim), w));
        axis.set(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    }
    wrapHilt(THREE, glbState, 'r', axis);
    held.position.copy(gripPoint(THREE, glbState, 'r'));
    held.updateMatrixWorld(true);
}

// Is the left fist on the weapon? If so it closes round it.
// Struck: the body gives with the blow, away from whoever landed it, and comes back. A light blow rocks the
// shoulders; a heavy one folds him over it, shoves his hips back and drops him into his knees. The feet stay put.
function takeBlow(THREE, glbState, rig, state) {
    const f = state.struck, b = glbState.bones, dt = glbState.dt || 1 / 60;
    if (!f) return;
    f.t += dt;
    const u = f.t / f.len;
    if (u >= 1 || !b.spine || !b.chest || !b.hips || state.isDown) { state.struck = null; return; }
    // thrown over in the first sixth, then back with a little of it left to swing through
    const wave = (v) => v <= 0 ? 0 : v < 0.16 ? Math.sin(v / 0.16 * Math.PI / 2) : Math.exp(-4.2 * (v - 0.16) / 0.84) * Math.cos(3.1 * (v - 0.16) / 0.84);
    const up = new THREE.Vector3(0, 1, 0), push = new THREE.Vector3(f.x, 0, f.z).normalize(), over = up.clone().cross(push).normalize();
    const side = f.x * -Math.cos(state.yaw) + f.z * Math.sin(state.yaw); // which shoulder it drives back
    const body = wave(u) * f.power, head = wave(u - 0.07) * f.power;
    glbState.root.updateWorldMatrix(true, true);
    const held = [rig.twoHandWeaponRoot, rig.oneHandWeaponRoot].find((r) => r?.visible && !state.swordIsSheathed);
    const before = held && b.rHand ? b.rHand.matrixWorld.clone() : null;
    const at = b.hips.getWorldPosition(new THREE.Vector3()).addScaledVector(push, 0.1 * body);
    at.y -= 0.06 * Math.abs(body);
    b.hips.position.copy(b.hips.parent.worldToLocal(at));
    b.hips.updateWorldMatrix(true, true);
    const turn = (bone, axis, angle) => { if (bone && Math.abs(angle) > 1e-4) rotateWorld(THREE, bone, new THREE.Quaternion().setFromAxisAngle(axis, angle)); };
    turn(b.spine, over, 0.2 * body); turn(b.spine, up, 0.2 * side * body);
    turn(b.chest, over, 0.26 * body); turn(b.chest, up, 0.16 * side * body);
    // the head is left behind for an instant, then whips after the shoulders
    turn(b.neck, over, 0.1 * head - 0.2 * body * (1 - THREE.MathUtils.smoothstep(u, 0.04, 0.14)));
    turn(b.head, over, 0.1 * head);
    glbState.root.updateWorldMatrix(true, true);
    if (before) {
        held.updateWorldMatrix(true, false);
        const to = b.rHand.matrixWorld.clone().multiply(before.invert()).multiply(held.matrixWorld);
        (held.parent ? held.parent.matrixWorld.clone().invert().multiply(to) : to).decompose(held.position, held.quaternion, new THREE.Vector3());
        held.updateWorldMatrix(false, true);
    }
}

// Acrobatics with a drawn weapon. The blade is held out to the sword-arm side, along the line the body turns
// about, so a roll or a vault never drags it through the ground, the obstacle or the man himself. On a long grip
// the left hand lets go and the right keeps the weapon. Rows are where the blade points: [to his right, the way he is going, up].
const CARRY_THROUGH = { roll: [0.95, 0.22, 0.12], vault: [0.55, -0.32, 0.77] };
function carryThrough(THREE, glbState, rig, state) {
    const b = glbState.bones, dt = glbState.dt || 1 / 60, type = state.weaponType || '';
    const held = [rig.twoHandWeaponRoot, rig.oneHandWeaponRoot].find((r) => r?.visible);
    const kind = state.dodge?.active && state.dodge.kind === 'roll' ? 'roll' : state.vault?.active ? 'vault' : null;
    const can = held && !state.swordIsSheathed && glbState.grips && /sword|axe|mace|dagger|hammer|spear/.test(type)
        && b.rHand;
    if (kind) glbState.throughKind = kind;
    const w = glbState.throughW = THREE.MathUtils.clamp((glbState.throughW || 0) + (can && kind ? 9 : -2.2) * dt, 0, 1);
    if (!can || w <= 0) return;
    glbState.root.updateMatrixWorld(true);
    const yaw = state.dodge?.active ? state.dodge.rollYaw ?? state.yaw : state.yaw;
    const up = new THREE.Vector3(0, 1, 0), ahead = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), left = new THREE.Vector3(ahead.z, 0, -ahead.x);
    const [r, f, u] = CARRY_THROUGH[glbState.throughKind || 'roll'];
    const to = left.clone().multiplyScalar(-r).addScaledVector(ahead, f).addScaledVector(up, u).normalize();
    // and never into the floor
    const reach = /_2h|spear/.test(type) ? 1.15 : 0.8, grip = gripPoint(THREE, glbState, 'r'), floor = (glbState.groundY ?? state.pos.y) + 0.07;
    const under = floor - (grip.y + to.y * reach);
    if (under > 0) { to.y += under / reach; to.normalize(); }
    const ease = w * w * (3 - 2 * w);
    const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    held.quaternion.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(axis, to), ease));
    axis.set(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    wrapHilt(THREE, glbState, 'r', axis, ease);
    glbState.root.updateMatrixWorld(true);
    held.position.copy(gripPoint(THREE, glbState, 'r'));
    held.updateMatrixWorld(true);
}

function leftOnHilt(THREE, glbState, rig, state) {
    const held = rig.twoHandWeaponRoot, type = state.weaponType || '';
    if (!held?.visible || state.swordIsSheathed || !glbState.grips || !glbState.bones.lHand || !/_2h|spear/.test(type)) return false;
    glbState.root.updateMatrixWorld(true);
    const rel = gripPoint(THREE, glbState, 'l').sub(held.position), axis = new THREE.Vector3(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    const along = rel.dot(axis);
    return rel.addScaledVector(axis, -along).length() < (glbState.onHilt ? 0.07 : 0.045) && along > -0.3 && along < 0.65;
}

function seatWeapon(THREE, glbState, rig, state) {
    const held = [rig.twoHandWeaponRoot, rig.oneHandWeaponRoot].find((r) => r?.visible);
    const b = glbState.bones;
    const clipped = glbState.clipBlade && !glbState.clip?.move.startsWith('punch');
    if (held && clipped && !state.swordIsSheathed && glbState.grips) {
        seatClipWeapon(THREE, glbState, rig, state, held);
        return;
    }
    glbState.bladeDir = null;
    if (held && !state.swordIsSheathed && glbState.grips && /sword|axe|hammer/.test(state.weaponType)) swingHeavy(THREE, state, held);
    if (held && !state.swordIsSheathed && glbState.grips && /sword|mace|axe|dagger|hammer|spear/.test(state.weaponType)) cockWrist(THREE, glbState, rig, state, held);
    // a crossbow or rifle at the ready sits in the right fist, with the left under the fore-end
    if (held === rig.twoHandWeaponRoot && glbState.grips && /crossbow|rifle/.test(state.weaponType) && !(glbState.aimW > 0) && !state.combo?.active && !state.actionAttack?.active && b.lHand) {
        glbState.root.updateMatrixWorld(true);
        const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(held.quaternion).normalize();
        wrapHilt(THREE, glbState, 'r', axis);
        held.position.copy(gripPoint(THREE, glbState, 'r'));
        held.updateMatrixWorld(true);
        const fore = held.position.clone().addScaledVector(axis, 0.24);
        const up = new THREE.Vector3(0, 1, 0), left = up.clone().cross(new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw))).normalize();
        reachTo(THREE, glbState, 'l', fore, left.addScaledVector(up, -0.7).normalize(), axis, 1);
        return;
    }
    if (!held || state.swordIsSheathed || !glbState.grips || !/sword|axe|dagger/.test(state.weaponType)) { glbState.offGrip = glbState.cutW = glbState.midW = 0; glbState.lastTip = null; return; }
    glbState.root.updateMatrixWorld(true);
    const wp = (n) => n.getWorldPosition(new THREE.Vector3());
    const up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    const left = up.clone().cross(fwd).normalize();
    edgeToCut(THREE, glbState, held, state, left);
    if (held !== rig.twoHandWeaponRoot) return;
    const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(held.quaternion).normalize();
    const rate = (glbState.dt || 1 / 60) * 9;
    const ease = (key, on) => (glbState[key] = (glbState[key] || 0) + THREE.MathUtils.clamp((on ? 1 : 0) - (glbState[key] || 0), -rate, rate));
    // an overhead cut comes down the middle of the body, not off the sword-arm side
    const mid = ease('midW', state.actionAttack?.active && state.actionAttack.moveId === 'heavy_overhead_cleave');
    const wind = windUp(THREE, glbState, state);
    if (wind) {
        const turn = new THREE.Quaternion().setFromAxisAngle(wind.sweep ? up : left, (wind.sweep ? -0.75 : -0.3) * wind.w);
        const spine = ['spine', 'spine1', 'spine2', 'chest'].map((n) => b[n]).filter(Boolean);
        spine.forEach((bone) => rotateWorld(THREE, bone, new THREE.Quaternion().slerp(turn, 1 / spine.length)));
        // his eyes stay on the man he is about to hit
        if (b.neck) rotateWorld(THREE, b.neck, new THREE.Quaternion().slerp(turn.clone().invert(), 0.8));
        glbState.root.updateMatrixWorld(true);
    }
    if (state.actionAttack?.active && b.lUpperArm && b.rUpperArm) {
        const centre = wp(b.lUpperArm).add(wp(b.rUpperArm)).multiplyScalar(0.5), grip = gripPoint(THREE, glbState, 'r');
        grip.addScaledVector(left, -grip.clone().sub(centre).dot(left) * mid);
        // one unbroken path for the fist: the passes above can throw it out and back within two frames
        let now = grip.clone().sub(centre); const prev = glbState.fist;
        if (prev && prev.distanceTo(now) < 0.9) now.lerpVectors(prev, now, 1 - Math.exp(-28 * (glbState.dt || 1 / 60)));
        glbState.fist = now.clone();
        // the arms straighten out through the cut instead of staying folded on the chest
        const u = state.actionAttack.u || 0, out = THREE.MathUtils.smoothstep(u, 0.28, 0.40) * (1 - THREE.MathUtils.smoothstep(u, 0.62, 0.85));
        const arm = wp(b.rUpperArm).distanceTo(wp(b.rForeArm)) + wp(b.rForeArm).distanceTo(wp(b.rHand)), reach = now.length();
        if (reach > 0.05) now = now.clone().multiplyScalar(1 + out * Math.max(0, arm * 0.92 - reach) / reach);
        if (wind) {
            now.addScaledVector(fwd, (wind.sweep ? -0.34 : -0.2) * wind.w).addScaledVector(left, (wind.sweep ? -0.22 : 0) * wind.w)
                .addScaledVector(up, (wind.sweep ? -0.04 : 0.1) * wind.w);
        }
        // coiled and leaning, his own chest is in the way: the fists go round the front of it, not through
        if (b.hips && glbState.clip?.move === 'heavy_overhead_cleave') {
            const across = wp(b.lUpperArm).sub(wp(b.rUpperArm)).normalize(), spine = wp(b.hips).sub(centre), long = spine.length();
            spine.normalize();
            const front = spine.clone().cross(across).normalize(); // down his back x to his left = the way his chest faces
            const along = now.dot(spine), edge = THREE.MathUtils.smoothstep(along, -0.16, 0.0) * (1 - THREE.MathUtils.smoothstep(along, long, long + 0.15));
            const side = Math.abs(now.dot(across)), need = 0.25 * (1 - THREE.MathUtils.smoothstep(side, 0.2, 0.34));
            const short = need - now.dot(front);
            if (short > 0) now.addScaledVector(front, short * edge * (glbState.clipW || 0));
        }
        reachTo(THREE, glbState, 'r', now.add(centre), left.clone().multiplyScalar(-1).addScaledVector(up, -0.6).addScaledVector(fwd, 0.3).normalize(), axis, 1);
    } else { glbState.fist = null; wrapHilt(THREE, glbState, 'r', axis); }
    held.position.copy(gripPoint(THREE, glbState, 'r'));
    held.updateMatrixWorld(true);
    const swinging = Boolean(state.combo?.active || state.actionAttack?.active);
    const w = ease('offGrip', swinging || (rig.leftArm.hand && wp(rig.leftArm.hand).distanceTo(wp(rig.rightArm.hand)) < 0.34));
    if (w < 0.01 || !b.lHand) return;
    const hilt = rig.pommelGrip2H ? wp(rig.pommelGrip2H) : held.position.clone().addScaledVector(axis, -0.15);
    const out = left.clone().addScaledVector(fwd, 0.45).addScaledVector(up, -0.55).normalize(); // elbow to his left, forward and low
    reachTo(THREE, glbState, 'l', gripPoint(THREE, glbState, 'l').lerp(hilt, w), out, axis, w);
}

// Knocked flat, or hauling himself along on a stump. The body is laid down whole from its rest pose,
// so nothing of the standing walk is left in it.
function poseGround(THREE, glbState, rig, state, crawling) {
    const b = glbState.bones, bp = glbState.bindPose, root = glbState.root;
    if (!b.hips || !bp) return;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
    const wp = (n) => n.getWorldPosition(V()), spin = (axis, angle) => Q().setFromAxisAngle(axis, angle);
    const up = V(0, 1, 0), fwd = V(Math.sin(state.yaw), 0, Math.cos(state.yaw)), left = up.clone().cross(fwd).normalize();
    root.updateWorldMatrix(true, true);
    const at = wp(b.hips), ground = glbState.groundY ?? state.pos.y;
    Object.entries(bp).forEach(([slot, p]) => { if (b[slot]) { b[slot].quaternion.copy(p.quat); b[slot].position.copy(p.pos); } });
    root.quaternion.copy(spin(up, state.yaw));
    if (root.parent) root.quaternion.premultiply(root.parent.getWorldQuaternion(Q()).invert());
    root.updateWorldMatrix(true, true);
    const speed = crawling ? Math.hypot(state.vel.x, state.vel.z) : 0;
    glbState.drag = (glbState.drag || 0) + speed * (glbState.dt || 1 / 60) * 4.2;
    const turn = spin(left, crawling ? 1.22 : 1.52);
    rotateWorld(THREE, b.hips, turn);
    const lift = crawling ? -0.2 : 0;
    [[b.spine, lift], [b.chest, lift], [b.neck, crawling ? -0.4 : -0.1], [b.head, crawling ? -0.35 : -0.05]]
        .forEach(([bone, a]) => { if (bone && a) rotateWorld(THREE, bone, spin(left, a)); });
    const hips = V(at.x, ground + (crawling ? 0.2 : 0.14), at.z);
    b.hips.position.copy(b.hips.parent.worldToLocal(hips.clone()));
    b.hips.updateWorldMatrix(true, true);
    const local = (x, y, z) => V(hips.x, ground + y, hips.z).addScaledVector(left, x).addScaledVector(fwd, z);
    [['l', 'L', 1], ['r', 'R', -1]].forEach(([S, T, side]) => {
        const limbs = state.damage?.limbs, stride = Math.sin(glbState.drag + (side > 0 ? 0 : Math.PI));
        if (!limbs?.[T + '_LEG']?.severed) {
            twoBone(THREE, b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], local(side * 0.2, 0.09, -0.74 + 0.12 * stride * (speed > 0.05 ? 1 : 0)),
                up.clone().multiplyScalar(-0.3).addScaledVector(left, side));
        }
        if (!limbs?.[T + '_ARM']?.severed) {
            const reach = crawling ? 0.6 + 0.2 * stride * (speed > 0.05 ? 1 : 0) : 0.28 + 0.2 * (side > 0 ? 1 : 0);
            twoBone(THREE, b[S + 'UpperArm'], b[S + 'ForeArm'], b[S + 'Hand'], local(side * (crawling ? 0.26 : 0.42), 0.07, reach),
                left.clone().multiplyScalar(side).addScaledVector(up, 0.25));
        }
    });
    root.updateWorldMatrix(true, true);
    const low = Math.max(...[[b.head, 0.12], [b.chest, 0.14], [b.hips, 0.13], [b.lFoot, 0.07], [b.rFoot, 0.07]]
        .map(([bone, room]) => (bone ? ground + room - wp(bone).y : -1)));
    if (low > 0) root.position.y += low;
    root.updateWorldMatrix(true, true);
}

export function retargetProceduralPoseToGlb(THREE, glbState, rig, state, opts = {}) {
    if (!THREE || !glbState?.active || !glbState.model) return null;
    if (glbState.biped && glbState.bones && !glbState.isQuadruped && !glbState.hasEmbeddedAnim && rig.lHip && rig.leftArm) {
        const armed = Boolean(state.weaponType && state.weaponType !== 'unarmed');
        // The free hand stays open unless it is on the same weapon or carrying something of its own
        const bothOn = armed && rig.leftArm.hand && rig.rightArm.hand
            && rig.leftArm.hand.getWorldPosition(new THREE.Vector3()).distanceTo(rig.rightArm.hand.getWorldPosition(new THREE.Vector3())) < 0.42;
        const onSaya = state.swordIsSheathed && state.offHandType === 'scabbard' && (glbState.runBlend || 0) > 0.4;
        // in a swing or a guard the hands close: the free one, and both when they are all he has
        const fighting = ((glbState.clipW || 0) > 0.4 && glbState.clip?.move !== 'cast') || (state.dodge?.active && state.dodge.kind === 'back');
        setGrip(glbState, Boolean(fighting || onSaya || bothOn || glbState.onHilt || (rig.offHandRoot?.visible && state.offHandType !== 'scabbard')), (armed && !state.swordIsSheathed) || (fighting && !armed)
            || Boolean(state.pickup?.active && evalPickup(state.pickup.time).holding), (glbState.runBlend || 0) > 0.6 && state.jumpPhase !== 'AIR' && state.jumpPhase !== 'LAND');
        glbState.runBlend = Math.min(1, state.runBlend || 0);
        glbState.dt = opts.dt;
        glbState.groundY = Number.isFinite(state.posY) ? state.posY : undefined;
        glbState.pickupDrop = state.pickup?.active ? 0.17 * evalPickup(state.pickup.time).down : 0;
        driveBiped(THREE, glbState, rig, armed || Boolean(state.pickup?.active), state);
        const bb = glbState.bones;
        if (bb.rHand) applyAdditiveBoneEuler(THREE, bb.rHand, bb.rHand.quaternion.clone(), 0.08, 0, -0.06);
        if (bb.lHand) applyAdditiveBoneEuler(THREE, bb.lHand, bb.lHand.quaternion.clone(), 0.08, 0, 0.06);
        noteStrikeOnTheMove(glbState, state);
        poseGait(THREE, glbState, rig, state);
        poseStance(THREE, glbState, rig, state);
        posePivot(THREE, glbState, rig, state);
        poseAir(THREE, glbState, rig, state);
        poseWall(THREE, glbState, rig, state);
        if (!opts.draft) driveJumpArms(THREE, glbState, state);
        poseLand(THREE, glbState, rig, state);
        if (state.dodge?.active && state.dodge.kind === 'roll') poseRoll(THREE, glbState, rig, state);
        else if (state.dodge?.active) poseDodge(THREE, glbState, rig, state);
        if (state.vault?.active) poseVault(THREE, glbState, rig, state);
        if (state.parkour?.active) poseClimb(THREE, glbState, rig, state);
        poseMomentum(THREE, glbState, rig, state);
        if (!opts.draft) leadTorso(THREE, glbState, state);
        poseWrists(THREE, glbState, state);
        crouchImpact(THREE, glbState, rig, state);
        if (!opts.draft) smoothTransitions(THREE, glbState, state);
        if (!opts.draft) limitNeck(THREE, glbState);
        if (!opts.draft) limitShoulders(THREE, glbState, state);
        if (!opts.draft) hingeArms(THREE, glbState, state); // once a frame, on the pose that gets drawn
        placeFeet(THREE, glbState, state);
        if (!opts.draft) {
            hingeLegs(THREE, glbState, state);
            limitAnkles(THREE, glbState, state);
            // the walking legs, kept aside (as they point, not as they bend from the hips) for a blow struck on the move
            const LEGS = ['lUpLeg', 'lLeg', 'lFoot', 'rUpLeg', 'rLeg', 'rFoot'];
            const walking = glbState.onTheMove || glbState.walkLegs > 0 ? (glbState.root.updateWorldMatrix(true, true), LEGS.map((k) => bb[k]?.getWorldQuaternion(new THREE.Quaternion()))) : null;
            const walkHeight = walking && bb.hips ? bb.hips.getWorldPosition(new THREE.Vector3()).y : null;
            swingBody(THREE, glbState, state);
            const off = rig.offHandRoot?.visible && state.offHandType !== 'scabbard' && bb.lHand ? rig.offHandRoot : null;
            const inHand = off ? (bb.lHand.updateWorldMatrix(true, false), bb.lHand.matrixWorld.clone().invert().multiply((off.updateMatrixWorld(true), off.matrixWorld))) : null;
            readyArms(THREE, glbState, rig, state);
            if (playClip(THREE, glbState, state) && off) {
                const at = bb.lHand.matrixWorld.clone().multiply(inHand), scale = new THREE.Vector3();
                at.decompose(off.position, off.quaternion, scale);
                off.updateMatrixWorld(true);
            }
            throwShoulders(THREE, glbState, state);
            glbState.offHeld = Boolean(off);
            readyStance(THREE, glbState, state);
            if (!off) guardOffHand(THREE, glbState, state);
            boxing(THREE, glbState, state);
            steadyHead(THREE, glbState, state);
            blendStances(THREE, glbState, state);
            const keep = glbState.walkLegs = THREE.MathUtils.clamp((glbState.walkLegs || 0) + (glbState.onTheMove ? 1 : -1) * (opts.dt || 1 / 60) / 0.12, 0, 1);
            if (keep > 0 && walking) {
                // the blow keeps its hips and trunk, so it still lands where it is aimed; only the legs are handed back
                glbState.root.updateWorldMatrix(true, true);
                if (walkHeight !== null) {
                    const at = bb.hips.getWorldPosition(new THREE.Vector3());
                    at.y += (walkHeight - at.y) * keep;
                    bb.hips.position.copy(bb.hips.parent.worldToLocal(at));
                    bb.hips.updateWorldMatrix(true, true);
                }
                LEGS.forEach((k, i) => {
                    if (!bb[k]) return;
                    const local = bb[k].parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(walking[i]);
                    bb[k].quaternion.slerp(local, keep);
                    bb[k].updateWorldMatrix(false, true);
                });
            }
            takeBlow(THREE, glbState, rig, state);
            plantFeet(THREE, glbState, state);
            keepTall(THREE, glbState, state);
            floorClear(THREE, glbState, state);
            aimRanged(THREE, glbState, rig, state);
            seatWeapon(THREE, glbState, rig, state);
            travelHeavy(THREE, glbState, rig, state);
            clearHead(THREE, glbState, rig, state);
            keepBothHands(THREE, glbState, rig, state);
            placeElbows(THREE, glbState, state);
            carryThrough(THREE, glbState, rig, state);
            glbState.onHilt = leftOnHilt(THREE, glbState, rig, state);
            steadyLimbs(THREE, glbState, state);
            blendJolts(THREE, glbState, rig, state);
        }
        const legs = state.damage?.limbs, maimed = Boolean(legs?.L_LEG?.severed && !legs.L_LEG.prosthetic) || Boolean(legs?.R_LEG?.severed && !legs.R_LEG.prosthetic);
        const flat = Boolean(state.isDown), dragging = !flat && maimed && Boolean(state.crawling || (legs.L_LEG.severed && legs.R_LEG.severed));
        if (flat || dragging) poseGround(THREE, glbState, rig, state, dragging);
        // what was in the hands lies unseen until he is up again
        for (const item of [rig.twoHandWeaponRoot, rig.oneHandWeaponRoot, rig.offHandRoot]) {
            if (!item) continue;
            if ((flat || dragging) && item.visible) { item.visible = false; item.userData.dropped = true; }
            else if (!flat && !dragging && item.userData.dropped) { item.visible = true; item.userData.dropped = false; }
        }
        glbState.root.updateMatrixWorld(true);
        glbState.model.traverse((node) => { if (node.isSkinnedMesh && node.skeleton) node.skeleton.update(); });
        return {
            activeRHandWorld: gripPoint(THREE, glbState, 'r'),
            activeLHandWorld: gripPoint(THREE, glbState, 'l')
        };
    }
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

    if (glbState.root && !glbState.isQuadruped && rig.lHip && rig.leftArm) aimLimbs(THREE, glbState, rig);
    if (glbState.root) glbState.root.updateMatrixWorld(true);
    let activeRHandWorld = null, activeLHandWorld = null;
    if (b.rHand) { activeRHandWorld = new THREE.Vector3(); b.rHand.getWorldPosition(activeRHandWorld); }
    if (b.lHand) { activeLHandWorld = new THREE.Vector3(); b.lHand.getWorldPosition(activeLHandWorld); }
    glbState.model.traverse((node) => { if (node.isSkinnedMesh && node.skeleton) node.skeleton.update(); });
    return { activeRHandWorld, activeLHandWorld };
}
