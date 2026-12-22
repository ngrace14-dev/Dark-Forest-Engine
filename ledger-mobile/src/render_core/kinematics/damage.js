// ============================================================================
// Dark Forest Engine - Modular Kinematics: Kenshi-Style Limb Loss & Prosthetics
// File: src/render_core/kinematics/damage.js
// ============================================================================

import { KINEMATICS_CONSTANTS, kClamp } from './solver.js';

export const SEVERABLE_LIMBS = Object.freeze(['L_ARM', 'R_ARM', 'L_LEG', 'R_LEG']);
export const ALL_LIMB_ZONES = Object.freeze(['HEAD', 'CHEST', 'STOMACH', 'L_ARM', 'R_ARM', 'L_LEG', 'R_LEG']);

// Tight 1:1 anatomical hitbox specs matching 8-head studio_seeker_rig bone dimensions
export const LIMB_HITBOX_SPECS = Object.freeze([
    Object.freeze({ id: 'hb_head',    limbId: 'HEAD',    bone: 'head',      size: [0.165, 0.225, 0.195], offset: [0, 0.10, 0],   a: [0, 0.00, 0],  b: [0, 0.20, 0],  radius: 0.098, dmgMult: 1.50 }),
    Object.freeze({ id: 'hb_chest',   limbId: 'CHEST',   bone: 'chest',     size: [0.34, 0.30, 0.21],    offset: [0, 0.02, 0],   a: [-0.12, 0.04, 0], b: [0.12, 0.04, 0], radius: 0.145, dmgMult: 1.00 }),
    Object.freeze({ id: 'hb_stomach', limbId: 'STOMACH', bone: 'spineMid',  size: [0.24, 0.22, 0.18],    offset: [0, 0.06, 0],   a: [0, -0.02, 0], b: [0, 0.16, 0],  radius: 0.120, dmgMult: 1.05 }),
    Object.freeze({ id: 'hb_l_uarm',  limbId: 'L_ARM',   bone: 'lShoulder', size: [0.088, 0.305, 0.088], offset: [0, -0.152, 0], a: [0, -0.02, 0], b: [0, -0.29, 0], radius: 0.050, dmgMult: 0.85 }),
    Object.freeze({ id: 'hb_l_farm',  limbId: 'L_ARM',   bone: 'lElbow',    size: [0.072, 0.265, 0.072], offset: [0, -0.132, 0], a: [0, -0.02, 0], b: [0, -0.25, 0], radius: 0.042, dmgMult: 0.85 }),
    Object.freeze({ id: 'hb_r_uarm',  limbId: 'R_ARM',   bone: 'rShoulder', size: [0.088, 0.305, 0.088], offset: [0, -0.152, 0], a: [0, -0.02, 0], b: [0, -0.29, 0], radius: 0.050, dmgMult: 0.85 }),
    Object.freeze({ id: 'hb_r_farm',  limbId: 'R_ARM',   bone: 'rElbow',    size: [0.072, 0.265, 0.072], offset: [0, -0.132, 0], a: [0, -0.02, 0], b: [0, -0.25, 0], radius: 0.042, dmgMult: 0.85 }),
    Object.freeze({ id: 'hb_l_thigh', limbId: 'L_LEG',   bone: 'lHip',      size: [0.118, 0.47, 0.124],  offset: [0, -0.24, 0],  a: [0, -0.03, 0], b: [0, -0.45, 0], radius: 0.066, dmgMult: 0.90 }),
    Object.freeze({ id: 'hb_l_shin',  limbId: 'L_LEG',   bone: 'lShin',     size: [0.092, 0.43, 0.102],  offset: [0, -0.22, 0],  a: [0, -0.03, 0], b: [0, -0.41, 0], radius: 0.052, dmgMult: 0.90 }),
    Object.freeze({ id: 'hb_r_thigh', limbId: 'R_LEG',   bone: 'rHip',      size: [0.118, 0.47, 0.124],  offset: [0, -0.24, 0],  a: [0, -0.03, 0], b: [0, -0.45, 0], radius: 0.066, dmgMult: 0.90 }),
    Object.freeze({ id: 'hb_r_shin',  limbId: 'R_LEG',   bone: 'rShin',     size: [0.092, 0.43, 0.102],  offset: [0, -0.22, 0],  a: [0, -0.03, 0], b: [0, -0.41, 0], radius: 0.052, dmgMult: 0.90 })
]);

function resolveHitboxBoneNode(rig, boneKey) {
    if (!rig) return null;
    if (boneKey === 'head') return rig.head || rig.neckPitchGroup || rig.chest;
    if (boneKey === 'chest') return rig.chest;
    if (boneKey === 'spineMid') return rig.spineSegs?.[1] || rig.spine || rig.pelvis;
    if (boneKey === 'lShoulder') return rig.leftArm?.shoulder;
    if (boneKey === 'lElbow') return rig.leftArm?.elbow;
    if (boneKey === 'rShoulder') return rig.rightArm?.shoulder;
    if (boneKey === 'rElbow') return rig.rightArm?.elbow;
    if (boneKey === 'lHip') return rig.lHip || rig.leftLeg?.hipGroup;
    if (boneKey === 'lShin') return rig.lShin || rig.leftLeg?.shinGroup;
    if (boneKey === 'rHip') return rig.rHip || rig.rightLeg?.hipGroup;
    if (boneKey === 'rShin') return rig.rShin || rig.rightLeg?.shinGroup;
    return null;
}

export function attachBodyPartHitboxMeshes(THREE, rig, opts = {}) {
    if (!THREE || !rig) return [];
    if (Array.isArray(rig.bodyHitboxes) && rig.bodyHitboxes.length) return rig.bodyHitboxes;
    const visible = Boolean(opts.visible);
    const list = [];
    for (let i = 0; i < LIMB_HITBOX_SPECS.length; i++) {
        const sp = LIMB_HITBOX_SPECS[i];
        const node = resolveHitboxBoneNode(rig, sp.bone);
        if (!node) continue;
        const offY = (rig.isFemaleMannequin && sp.id === 'hb_chest') ? 0.24 : (rig.isFemaleMannequin && sp.id === 'hb_stomach' ? 0.03 : sp.offset[1]);
        const geo = new THREE.BoxGeometry(sp.size[0], sp.size[1], sp.size[2]);
        const mat = new THREE.MeshBasicMaterial({ color: sp.limbId === 'HEAD' ? 0x34d399 : 0x22d3ee, wireframe: true, transparent: true, opacity: 0.78 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.name = sp.id;
        mesh.position.set(sp.offset[0], offY, sp.offset[2]);
        mesh.visible = visible;
        mesh.userData.isHitboxMesh = true;
        mesh.userData.limbId = sp.limbId;
        node.add(mesh);
        list.push({
            id: sp.id, limbId: sp.limbId, bone: sp.bone, node, mesh,
            localA: new THREE.Vector3(sp.a[0], sp.a[1], sp.a[2]),
            localB: new THREE.Vector3(sp.b[0], sp.b[1], sp.b[2]),
            radius: sp.radius, dmgMult: sp.dmgMult
        });
    }
    rig.bodyHitboxes = list;
    rig._bodyHitboxesVisible = visible;
    return list;
}
export function setBodyHitboxesVisible(rig, visible, dmgState = null) {
    if (!rig || !Array.isArray(rig.bodyHitboxes)) return false;
    rig._bodyHitboxesVisible = Boolean(visible);
    for (let i = 0; i < rig.bodyHitboxes.length; i++) {
        const hb = rig.bodyHitboxes[i];
        const sev = Boolean(dmgState?.limbs?.[hb.limbId]?.severed);
        if (hb.mesh) hb.mesh.visible = rig._bodyHitboxesVisible && !sev;
    }
    if (rig._bodyHitboxesVisible && dmgState) syncBodyPartHitboxColors(rig, dmgState);
    return rig._bodyHitboxesVisible;
}

export function syncBodyPartHitboxColors(rig, dmgState, flashLimbId = null) {
    if (!rig || !Array.isArray(rig.bodyHitboxes) || !dmgState?.limbs) return;
    const vis = Boolean(rig._bodyHitboxesVisible);
    const activeFlash = flashLimbId || ((dmgState.flashTimer || 0) > 0 ? dmgState.flashLimb : null);
    for (let i = 0; i < rig.bodyHitboxes.length; i++) {
        const hb = rig.bodyHitboxes[i];
        const slot = dmgState.limbs[hb.limbId];
        if (!hb.mesh || !slot) continue;
        hb.mesh.visible = vis && !slot.severed;
        if (!hb.mesh.visible || !hb.mesh.material?.color) continue;
        if (activeFlash && activeFlash === hb.limbId) {
            hb.mesh.material.color.setHex(0xfef08a);
            hb.mesh.material.opacity = 0.98;
        } else if (slot.prosthetic) {
            hb.mesh.material.color.setHex(0x38bdf8);
            hb.mesh.material.opacity = 0.80;
        } else {
            const pct = slot.hp / Math.max(1, slot.maxHp);
            const hex = pct > 0.65 ? (hb.limbId === 'HEAD' ? 0x34d399 : 0x22d3ee)
                : (pct > 0.25 ? 0xf59e0b : 0xef4444);
            hb.mesh.material.color.setHex(hex);
            hb.mesh.material.opacity = pct <= 0.25 ? 0.94 : 0.76;
        }
    }
}

export function extractRigBodyPartCapsules(THREE, rig, dmgState = null) {
    if (!THREE || !rig) return [];
    const list = Array.isArray(rig.bodyHitboxes) && rig.bodyHitboxes.length
        ? rig.bodyHitboxes
        : attachBodyPartHitboxMeshes(THREE, rig, { visible: Boolean(rig._bodyHitboxesVisible) });
    if (rig.root?.updateMatrixWorld) rig.root.updateMatrixWorld(true);
    const out = [];
    const wA = new THREE.Vector3(), wB = new THREE.Vector3();
    for (let i = 0; i < list.length; i++) {
        const hb = list[i];
        if (dmgState?.limbs?.[hb.limbId]?.severed) continue;
        if (!hb.node) continue;
        wA.copy(hb.localA).applyMatrix4(hb.node.matrixWorld);
        wB.copy(hb.localB).applyMatrix4(hb.node.matrixWorld);
        out.push({
            id: hb.id,
            limbId: hb.limbId,
            start: { x: wA.x, y: wA.y, z: wA.z },
            end: { x: wB.x, y: wB.y, z: wB.z },
            radius: hb.radius,
            dmgMult: hb.dmgMult
        });
    }
    return out;
}

export function healAllLimbs(THREE, rig, dmgState) {
    if (!dmgState?.limbs) return 0;
    let healed = 0;
    for (const k of ALL_LIMB_ZONES) {
        const s = dmgState.limbs[k];
        if (s.severed && SEVERABLE_LIMBS.includes(k)) {
            attachProsthetic(THREE, rig, dmgState, k, 'RESTORE_FLESH');
        }
        s.hp = s.maxHp;
        s.bleeding = 0;
        s.cauterized = false;
        healed++;
    }
    dmgState.flashLimb = null;
    dmgState.flashTimer = 0;
    if (rig) syncBodyPartHitboxColors(rig, dmgState);
    return healed;
}

export function createDamageState(opts = {}) {
    const severThreshold = opts.severThreshold ?? -100;
    const limbs = {};
    for (const k of ALL_LIMB_ZONES) {
        limbs[k] = {
            hp: 100,
            maxHp: 100,
            bleeding: 0,
            severed: false,
            prosthetic: null, // null | 'IRON_RUNIC' | 'SHADOW_CARBON'
            cauterized: false
        };
    }
    return {
        severThreshold,
        limbs,
        droppedLimbs: [],
        bloodParticles: [],
        stumpMeshes: {},
        prostheticMeshes: {}
    };
}

export function computeMobilityModifiers(dmgState) {
    if (!dmgState || !dmgState.limbs) {
        return { speedMult: 1.0, limpSide: 0, crawling: false, canUseTwoHand: true, canUseMainHand: true, canUseOffHand: true, bleedingTotal: 0 };
    }
    const L = dmgState.limbs;
    const lLegOk = !L.L_LEG.severed && (L.L_LEG.hp > 0 || Boolean(L.L_LEG.prosthetic));
    const rLegOk = !L.R_LEG.severed && (L.R_LEG.hp > 0 || Boolean(L.R_LEG.prosthetic));
    const lArmOk = !L.L_ARM.severed && (L.L_ARM.hp > 0 || Boolean(L.L_ARM.prosthetic));
    const rArmOk = !L.R_ARM.severed && (L.R_ARM.hp > 0 || Boolean(L.R_ARM.prosthetic));

    let speedMult = 1.0;
    let limpSide = 0;
    let crawling = false;

    if (!lLegOk && !rLegOk) {
        crawling = true;
        speedMult = (lArmOk || rArmOk) ? 0.32 : 0.14;
    } else if (!lLegOk || !rLegOk) {
        limpSide = !lLegOk ? 1 : -1;
        const worstHp = !lLegOk ? L.L_LEG.hp : L.R_LEG.hp;
        speedMult = L[!lLegOk ? 'L_LEG' : 'R_LEG'].severed ? 0.48 : kClamp(0.55 + (worstHp / 200) * 0.15, 0.45, 0.72);
    }

    const lProstMult = L.L_LEG.prosthetic === 'SHADOW_CARBON' ? 1.12 : 1.0;
    const rProstMult = L.R_LEG.prosthetic === 'SHADOW_CARBON' ? 1.12 : 1.0;
    speedMult *= Math.max(lProstMult, rProstMult);

    let bleedingTotal = 0;
    for (const k of ALL_LIMB_ZONES) bleedingTotal += L[k].bleeding || 0;

    return {
        speedMult,
        limpSide,
        crawling,
        canUseTwoHand: lArmOk && rArmOk,
        canUseMainHand: rArmOk,
        canUseOffHand: lArmOk,
        bleedingTotal
    };
}

export function buildStumpMesh(THREE, limbId) {
    if (!THREE) return null;
    const grp = new THREE.Group();
    grp.name = `stump_${limbId}`;
    const isLeg = limbId === 'L_LEG' || limbId === 'R_LEG';
    const r = isLeg ? 0.056 : 0.044;
    const len = isLeg ? 0.14 : 0.11;
    const bandage = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 0.86, len, 10),
        new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.9 })
    );
    bandage.position.y = -len * 0.5;
    const wound = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.85, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.45 })
    );
    wound.position.y = -len;
    grp.add(bandage, wound);
    return grp;
}

export function buildSeveredLimbDropMesh(THREE, limbId, mats = {}) {
    if (!THREE) return null;
    const grp = new THREE.Group();
    grp.name = `dropped_${limbId}`;
    const isLeg = limbId === 'L_LEG' || limbId === 'R_LEG';
    const L1 = isLeg ? KINEMATICS_CONSTANTS.LEG_L1 : KINEMATICS_CONSTANTS.ARM_L1;
    const L2 = isLeg ? KINEMATICS_CONSTANTS.LEG_L2 : KINEMATICS_CONSTANTS.ARM_L2;
    const matMain = isLeg ? (mats.pants || new THREE.MeshStandardMaterial({ color: 0x1e293b })) : (mats.tunic || new THREE.MeshStandardMaterial({ color: 0x3b5949 }));
    const matTip = isLeg ? (mats.boot || new THREE.MeshStandardMaterial({ color: 0x0f172a })) : (mats.skin || new THREE.MeshStandardMaterial({ color: 0xd6b49c }));
    const matBlood = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.4 });

    const cap = new THREE.Mesh(new THREE.SphereGeometry(isLeg ? 0.052 : 0.04, 8, 6), matBlood);
    const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(isLeg ? 0.062 : 0.044, isLeg ? 0.044 : 0.034, L1, 10), matMain);
    seg1.position.y = -L1 * 0.5;
    const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(isLeg ? 0.046 : 0.036, isLeg ? 0.030 : 0.025, L2, 10), matMain);
    seg2.position.set(0, -L1 - L2 * 0.45, 0.05);
    seg2.rotation.x = 0.25;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(isLeg ? 0.090 : 0.056, isLeg ? 0.055 : 0.12, isLeg ? 0.22 : 0.030), matTip);
    tip.position.set(0, -L1 - L2, isLeg ? 0.09 : 0.07);

    grp.add(cap, seg1, seg2, tip);
    grp.traverse((ch) => { if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; } });
    return grp;
}

export function resolveLimbSocket(rig, limbId) {
    if (!rig) return null;
    const km = rig.kinematicsMetrics || KINEMATICS_CONSTANTS;
    if (limbId === 'L_ARM') return { group: rig.leftArm?.shoulder, parent: rig.chest, offset: [km.SHOULDER_HALF_WIDTH, km.SHOULDER_Y_LOCAL ?? 0.135, km.SHOULDER_Z_LOCAL ?? 0] };
    if (limbId === 'R_ARM') return { group: rig.rightArm?.shoulder, parent: rig.chest, offset: [-km.SHOULDER_HALF_WIDTH, km.SHOULDER_Y_LOCAL ?? 0.135, km.SHOULDER_Z_LOCAL ?? 0] };
    if (limbId === 'L_LEG') return { group: rig.lHip, extras: [rig.lShin, rig.lFoot], parent: rig.pelvis, offset: [km.HIP_HALF_WIDTH, km.HIP_SOCKET_OFFSET_Y ?? -0.02, 0] };
    if (limbId === 'R_LEG') return { group: rig.rHip, extras: [rig.rShin, rig.rFoot], parent: rig.pelvis, offset: [-km.HIP_HALF_WIDTH, km.HIP_SOCKET_OFFSET_Y ?? -0.02, 0] };
    return null;
}

export function severLimb(THREE, rig, dmgState, limbId, opts = {}) {
    if (!dmgState || !SEVERABLE_LIMBS.includes(limbId)) return { severed: false, reason: 'NON_SEVERABLE' };
    const slot = dmgState.limbs[limbId];
    if (!slot || slot.severed) return { severed: false, reason: 'ALREADY_SEVERED' };

    slot.severed = true;
    slot.hp = Math.min(slot.hp, dmgState.severThreshold);
    slot.bleeding = opts.cauterized ? 0 : (slot.bleeding + 3.5);
    slot.cauterized = Boolean(opts.cauterized);

    if (slot.prosthetic && dmgState.prostheticMeshes[limbId]) {
        dmgState.prostheticMeshes[limbId].visible = false;
        slot.prosthetic = null;
    }

    const socket = resolveLimbSocket(rig, limbId);
    const dropWorldPos = THREE ? new THREE.Vector3() : { x: 0, y: 0.8, z: 0 };
    if (socket?.group) {
        if (typeof socket.group.getWorldPosition === 'function' && THREE) {
            socket.group.getWorldPosition(dropWorldPos);
        }
        socket.group.visible = false;
        if (Array.isArray(socket.extras)) socket.extras.forEach((ex) => { if (ex) ex.visible = false; });
    }

    if (THREE && socket?.parent && !dmgState.stumpMeshes[limbId]) {
        const stump = buildStumpMesh(THREE, limbId);
        stump.position.set(...socket.offset);
        socket.parent.add(stump);
        dmgState.stumpMeshes[limbId] = stump;
    } else if (dmgState.stumpMeshes[limbId]) {
        dmgState.stumpMeshes[limbId].visible = true;
    }

    let droppedEntry = null;
    if (THREE && opts.scene) {
        const dropMesh = buildSeveredLimbDropMesh(THREE, limbId, rig?.materials);
        dropMesh.position.copy(dropWorldPos);
        opts.scene.add(dropMesh);
        const sideSign = (limbId === 'L_ARM' || limbId === 'L_LEG') ? 1 : -1;
        droppedEntry = {
            limbId,
            mesh: dropMesh,
            vel: new THREE.Vector3(sideSign * (1.2 + Math.random() * 0.8), 2.4 + Math.random() * 0.9, (Math.random() - 0.5) * 1.4),
            rotVel: new THREE.Vector3(4.5, 3.0 * sideSign, 5.2),
            settled: false
        };
        dmgState.droppedLimbs.push(droppedEntry);

        const bGeo = new THREE.BoxGeometry(0.032, 0.032, 0.032);
        const bMat = new THREE.MeshBasicMaterial({ color: 0xb91c1c });
        for (let i = 0; i < 12; i++) {
            const bm = new THREE.Mesh(bGeo, bMat);
            bm.position.copy(dropWorldPos);
            opts.scene.add(bm);
            dmgState.bloodParticles.push({
                mesh: bm,
                vel: new THREE.Vector3(sideSign * (0.8 + Math.random() * 1.8), 1.6 + Math.random() * 2.2, (Math.random() - 0.5) * 2.0),
                life: 0.65 + Math.random() * 0.35
            });
        }
    }

    return { severed: true, limbId, slot, droppedEntry, mobility: computeMobilityModifiers(dmgState) };
}
export function applyLimbDamage(THREE, rig, dmgState, limbId, amount, opts = {}) {
    const slot = dmgState?.limbs?.[limbId];
    if (!slot) return { hit: false };
    slot.hp = kClamp(slot.hp - Math.abs(amount), -125, slot.maxHp);
    if (amount >= 14 && !slot.cauterized) slot.bleeding = Math.min(10, slot.bleeding + amount * 0.08);
    if (!slot.severed && SEVERABLE_LIMBS.includes(limbId) && slot.hp <= dmgState.severThreshold) {
        const res = severLimb(THREE, rig, dmgState, limbId, opts);
        return { hit: true, severed: res.severed, limbId, slot, mobility: res.mobility };
    }
    return { hit: true, severed: false, limbId, slot, mobility: computeMobilityModifiers(dmgState) };
}

export function attachProsthetic(THREE, rig, dmgState, limbId, tier = 'IRON_RUNIC') {
    const slot = dmgState?.limbs?.[limbId];
    if (!slot || !SEVERABLE_LIMBS.includes(limbId)) return { ok: false, reason: 'INVALID_LIMB' };
    slot.severed = false;
    slot.prosthetic = tier === 'RESTORE_FLESH' ? null : tier;
    slot.hp = tier === 'SHADOW_CARBON' ? 140 : (tier === 'IRON_RUNIC' ? 115 : 100);
    slot.maxHp = slot.hp;
    slot.bleeding = 0;
    slot.cauterized = true;

    if (dmgState.stumpMeshes[limbId]) dmgState.stumpMeshes[limbId].visible = false;
    const socket = resolveLimbSocket(rig, limbId);
    if (socket?.group) {
        socket.group.visible = true;
        if (Array.isArray(socket.extras)) socket.extras.forEach((ex) => { if (ex) ex.visible = true; });
        if (THREE) {
            socket.group.traverse((ch) => {
                if (!ch.isMesh) return;
                if (!ch.userData._origMat) ch.userData._origMat = ch.material;
                if (tier === 'RESTORE_FLESH') {
                    ch.material = ch.userData._origMat;
                } else {
                    if (!dmgState.prostheticMeshes[tier]) {
                        dmgState.prostheticMeshes[tier] = new THREE.MeshStandardMaterial({
                            color: tier === 'SHADOW_CARBON' ? 0x1e293b : 0x94a3b8,
                            emissive: tier === 'SHADOW_CARBON' ? 0x0e7490 : 0x0284c7,
                            emissiveIntensity: 0.25,
                            roughness: 0.28,
                            metalness: 0.88
                        });
                    }
                    ch.material = dmgState.prostheticMeshes[tier];
                }
            });
        }
    }
    return { ok: true, limbId, tier, mobility: computeMobilityModifiers(dmgState) };
}

export function cauterizeAndBandageAll(dmgState) {
    if (!dmgState?.limbs) return 0;
    let fixed = 0;
    for (const k of ALL_LIMB_ZONES) {
        const s = dmgState.limbs[k];
        if (s.bleeding > 0) { s.bleeding = 0; s.cauterized = true; fixed++; }
        if (!s.severed && s.hp < s.maxHp) s.hp = Math.min(s.maxHp, s.hp + 35);
    }
    return fixed;
}

export function stepDroppedLimbsAndBlood(dt, dmgState, sampleHeightFn = () => 0, scene = null) {
    if (!dmgState) return;
    for (let i = 0; i < dmgState.droppedLimbs.length; i++) {
        const d = dmgState.droppedLimbs[i];
        if (d.settled || !d.mesh) continue;
        d.vel.y -= 9.8 * dt;
        d.mesh.position.addScaledVector(d.vel, dt);
        d.mesh.rotation.x += d.rotVel.x * dt;
        d.mesh.rotation.y += d.rotVel.y * dt;
        d.mesh.rotation.z += d.rotVel.z * dt;
        const gy = sampleHeightFn(d.mesh.position.x, d.mesh.position.z) + 0.06;
        if (d.mesh.position.y <= gy) {
            d.mesh.position.y = gy;
            if (Math.abs(d.vel.y) > 0.7) {
                d.vel.y = -d.vel.y * 0.32;
                d.vel.x *= 0.55; d.vel.z *= 0.55;
                d.rotVel.multiplyScalar(0.5);
            } else {
                d.vel.set(0, 0, 0); d.rotVel.set(0, 0, 0);
                d.mesh.rotation.x = Math.PI * 0.5;
                d.settled = true;
            }
        }
    }
    for (let i = dmgState.bloodParticles.length - 1; i >= 0; i--) {
        const p = dmgState.bloodParticles[i];
        p.life -= dt;
        p.vel.y -= 9.8 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        if (p.life <= 0) {
            if (scene && p.mesh?.parent) scene.remove(p.mesh);
            else if (p.mesh) p.mesh.visible = false;
            dmgState.bloodParticles.splice(i, 1);
        }
    }
}

export const DamageRegistry = {
    SEVERABLE_LIMBS, ALL_LIMB_ZONES, LIMB_HITBOX_SPECS, createDamageState, computeMobilityModifiers,
    attachBodyPartHitboxMeshes, setBodyHitboxesVisible, syncBodyPartHitboxColors, extractRigBodyPartCapsules,
    severLimb, applyLimbDamage, attachProsthetic, cauterizeAndBandageAll, healAllLimbs, stepDroppedLimbsAndBlood
};
export default DamageRegistry;
