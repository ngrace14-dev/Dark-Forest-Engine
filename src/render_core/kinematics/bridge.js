// ============================================================================
// Dark Forest Engine - Modular Kinematics Bridge & MotionRegistry Binding
// File: src/render_core/kinematics/bridge.js
// ============================================================================

import {
    KINEMATICS_CONSTANTS, kClamp, kSmoothstep, kNormalizeAngle,
    createFootState, snapFootState, updateFootStep, solveAndApplyLeg, solveAndApplyArm, solveTwoBoneIKWorld
} from './solver.js';
import { STANCE_CONFIGS, WEAPON_CONFIGS, QUAD_PROPS, MotionRegistry } from './presets.js';
import {
    buildStudioCharacterRig, updateStudioEquipmentVisibility, applyArmorPalette, applyKenshiGearSlots,
    buildQuadrupedRig, configureQuadrupedSpecies, updateWingKinematics
} from './studio_rig_builder.js';
import { stepDodgeManeuver, stepParkourManeuver } from './maneuvers.js';
import {
    createDamageState, computeMobilityModifiers, severLimb, applyLimbDamage,
    attachProsthetic, cauterizeAndBandageAll, stepDroppedLimbsAndBlood
} from './damage.js';
import {
    createGlbRetargetState, attachGltfToRetargetState, clearGlbRetargetState,
    retargetProceduralPoseToGlb, keepHandOutsideTorso, exportBoneMappingNames, applyBoneMappingByNames
} from './glb_retargeter.js';
import { JUICY_WEAPON_ANIMS, evaluateJuicyWeaponSwing } from '../combat_vfx.js';
import { createHuntsmanSwarmController } from './huntsman_swarm_rig.js';

export function createKinematicsController(THREE, opts = {}) {
    if (!THREE) return null;
    const sampleHeight = opts.sampleHeight || (() => 0);
    const sampleNormal = opts.sampleNormal || (() => new THREE.Vector3(0, 1, 0));
    const rig = opts.rig || buildStudioCharacterRig(THREE, { scene: opts.scene, palette: opts.palette });
    const quadRig = opts.quadRig || (opts.withQuadruped !== false ? buildQuadrupedRig(THREE, rig?.materials, { scene: opts.scene }) : null);
    const huntsmanRig = opts.huntsmanRig || (opts.withHuntsmanSwarm !== false ? createHuntsmanSwarmController(THREE, { scene: opts.scene, visible: opts.archetype === 'huntsman' }) : null);
    const quadFeet = {
        fl: { pos: new THREE.Vector3(0.125, 0, 0.32), pitch: 0 },
        fr: { pos: new THREE.Vector3(-0.125, 0, 0.32), pitch: 0 },
        bl: { pos: new THREE.Vector3(0.125, 0, -0.32), pitch: 0 },
        br: { pos: new THREE.Vector3(-0.125, 0, -0.32), pitch: 0 }
    };

    const WORLD_UP = new THREE.Vector3(0, 1, 0);
    const LOCAL_RIGHT = new THREE.Vector3(1, 0, 0);
    const LOCAL_FWD = new THREE.Vector3(0, 0, 1);

    const initX = Number(opts.x || 0), initZ = Number(opts.z || 0), initYaw = Number(opts.yaw || 0);
    const lFoot = createFootState(THREE, true, sampleHeight, initX, initZ);
    const rFoot = createFootState(THREE, false, sampleHeight, initX, initZ);

    const state = {
        pos: new THREE.Vector3(initX, 0, initZ),
        vel: new THREE.Vector3(0, 0, 0),
        yaw: initYaw,
        yawVel: 0,
        targetSpeed: opts.targetSpeed ?? 1.95,
        strideScale: opts.strideScale ?? 1.0,
        leanScale: opts.leanScale ?? 1.0,
        bounceScale: opts.bounceScale ?? 1.0,
        swingScale: opts.swingScale ?? 1.0,
        curveMode: opts.curveMode || 'spline',
        smearsEnabled: Boolean(opts.smearsEnabled),
        smearIntensity: opts.smearIntensity ?? 1.0,
        traversalPreset: opts.traversalPreset || 'heroSprint',
        slerpRate: opts.slerpRate ?? 16.0,
        forceRun: false,
        stance: opts.stance || 'athletic',
        weaponType: opts.weaponType || 'sword_2h',
        twoHandCarryStyle: opts.twoHandCarryStyle || 'low_carry',
        oneHandCarryStyle: opts.oneHandCarryStyle || 'low_carry',
        offHandType: opts.offHandType || 'none',
        stridePhase: 0,
        currentTorsoPitch: 0.08,
        currentTorsoRoll: 0,
        currentHipLead: 0,
        crouchEnabled: false,
        crouchBlend: 0,
        crouchSprintMode: 'stay',
        crouchSprintBlend: 0,
        injuredGait: Boolean(opts.injuredGait),
        injuredBlend: opts.injuredGait ? 1.0 : 0.0,
        boltLoaded: true,
        swordIsSheathed: false,
        paletteId: opts.paletteId || 'teal',
        gearHead: opts.gearHead || 'kabuto',
        gearChest: opts.gearChest || 'plate',
        gearPack: opts.gearPack || 'none',
        gearLegs: opts.gearLegs || 'hakama',
        gearBoots: opts.gearBoots || 'plated',
        encumbranceMult: 1.0,
        encumbranceKg: 14.5,
        encumbrancePct: 100,
        timeScale: opts.timeScale ?? 1.0,
        weaponOffset: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 },
        offhandOffset: { x: 0, y: 0, z: 0, pitch: 0 },
        glbTarget: opts.glbTarget || createGlbRetargetState(THREE),
        archetype: opts.archetype || 'samurai',
        isFlying: false,
        flightAltitude: 0,
        isMounted: false,
        isJump: false,
        jumpTimer: 0,
        dashTimer: 0,
        parry: { active: false, time: 0, duration: 0.46 },
        vault: {
            active: false, time: 0, duration: 0.62,
            startPos: new THREE.Vector3(), endPos: new THREE.Vector3(),
            handPlantPos: new THREE.Vector3(), barrierTop: 0.58, peakY: 0.68
        },
        stopCompress: 0,
        prevSpeed: 0,
        turnRate: 0,
        prevYaw: initYaw,
        moveBlend: 0,
        pivotFootSide: 'none',
        pelvisWorldPos: new THREE.Vector3(initX, KINEMATICS_CONSTANTS.REST_HIP_HEIGHT, initZ),
        effectiveHipRest: KINEMATICS_CONSTANTS.REST_HIP_HEIGHT,
        runBlend: 0,
        bothAirborne: false,
        enableAutoParkour: Boolean(opts.enableAutoParkour),
        damage: createDamageState({ severThreshold: opts.severThreshold ?? -100 }),
        dodge: {
            active: false, kind: 'side', phase: 'drop', time: 0, duration: 1.15, dir: 1, baseYaw: 0,
            startPos: new THREE.Vector3(), anchorFootStart: new THREE.Vector3(), leadFootStart: new THREE.Vector3(),
            counterTimer: 0, counterBlend: 0, swirlAlpha: 0
        },
        parkour: {
            active: false, phase: 'approach', time: 0, startPos: new THREE.Vector3(), startYaw: 0,
            targetX: 0, wallZ: opts.parkourWallZ ?? 4.2, ledgeY: opts.parkourLedgeY ?? 2.65, approachDur: 0.55,
            takeoffPos: new THREE.Vector3(), contactPos: new THREE.Vector3(), ledgePos: new THREE.Vector3()
        },
        combo: {
            active: false, kind: 'juicy_sword', time: 0, duration: 0.62, phase: 'init',
            step: 1, swingDir: 1, queuedNext: false, baseYaw: initYaw, hitDamage: 48, pose: null,
            stanceBlend: 0, stanceTimer: 0, lungeVel: 0, recoveryTimer: 0,
            impactTriggered: false, impactTimer: 0, trailActive: false,
            lastImpactPos: null, justFiredBolt: false, boltOrigin: null, boltVel: null
        },
        smoothedQuats: {
            pelvis: new THREE.Quaternion(),
            spine: new THREE.Quaternion(),
            chest: new THREE.Quaternion(),
            head: new THREE.Quaternion(),
            lLeg: { thigh: new THREE.Quaternion(), shin: new THREE.Quaternion(), foot: new THREE.Quaternion() },
            rLeg: { thigh: new THREE.Quaternion(), shin: new THREE.Quaternion(), foot: new THREE.Quaternion() },
            lArm: { upperArm: new THREE.Quaternion(), foreArm: new THREE.Quaternion() },
            rArm: { upperArm: new THREE.Quaternion(), foreArm: new THREE.Quaternion() }
        }
    };
    updateStudioEquipmentVisibility(rig, state);
    applyArmorPalette(rig, state.paletteId);
    {
        const initEnc = applyKenshiGearSlots(rig, state);
        state.encumbranceMult = initEnc.encumbranceMult;
        state.encumbranceKg = initEnc.totalKg;
        state.encumbrancePct = initEnc.speedPct;
    }

    const ctrl = {
        rig, quadRig, huntsmanRig, state, lFoot, rFoot,
        setArchetype(arch = 'samurai') {
            state.archetype = arch;
            const isQuad = arch === 'wolf' || arch === 'horse' || arch === 'winged_griffin';
            const isHuntsman = arch === 'huntsman';
            const isWingedBiped = arch === 'winged_valkyrie';
            const hasWings = isWingedBiped || arch === 'winged_griffin';
            if (isQuad || isHuntsman) state.isMounted = false;
            if (!hasWings && !state.glbTarget?.hasWings) { state.isFlying = false; state.flightAltitude = 0; }
            if (!state.glbTarget?.active) {
                rig.root.visible = !isQuad && !isHuntsman;
                if (quadRig) quadRig.root.visible = isQuad || state.isMounted;
                if (huntsmanRig) huntsmanRig.setVisible(isHuntsman);
            }
            if (rig.wings) rig.wings.setVisible(!state.glbTarget?.active && isWingedBiped);
            if (quadRig && (isQuad || state.isMounted)) configureQuadrupedSpecies(quadRig, isQuad ? arch : 'horse');
            updateStudioEquipmentVisibility(rig, state);
            if (isHuntsman) { rig.twoHandWeaponRoot.visible = false; rig.oneHandWeaponRoot.visible = false; rig.offHandRoot.visible = false; }
            return { archetype: arch, isQuad, isHuntsman, hasWings };
        },
        setHuntsmanSurfaceMode(mode) { return huntsmanRig ? huntsmanRig.setSurfaceMode(mode) : null; },
        setHuntsmanPalette(pal) { return huntsmanRig ? huntsmanRig.applyPalette(pal) : null; },
        setHuntsmanWraithMorph(val) { return huntsmanRig ? huntsmanRig.setWraithMorph(val) : 0; },
        setHuntsmanCoreSkel(v) { return huntsmanRig ? huntsmanRig.setCoreSkeletonVisible(v) : null; },
        triggerHuntsmanSlam() { return huntsmanRig ? huntsmanRig.triggerSlam() : false; },
        triggerHuntsmanSpinJump(dur = 1.75) { return huntsmanRig ? huntsmanRig.triggerSpinJump(dur) : false; },
        triggerHuntsmanWraithSprint(dur = 2.2) { return huntsmanRig ? huntsmanRig.triggerWraithSprint(dur) : false; },
        triggerJump(dur = 1.75) {
            state.isJump = true;
            state.jumpTimer = Math.max(0.25, Number(dur) || 1.75);
            if (!state.glbTarget?.active && state.archetype === 'huntsman' && huntsmanRig) {
                return ctrl.triggerHuntsmanSpinJump(dur);
            }
            return true;
        },
        triggerDash(dur = 2.2) {
            if (!state.glbTarget?.active && state.archetype === 'huntsman' && huntsmanRig) {
                state.dashTimer = Math.max(0.25, Number(dur) || 2.2);
                return ctrl.triggerHuntsmanWraithSprint(dur);
            }
            return ctrl.triggerDodge(0, 'auto', false);
        },
        setMounted(enabled) {
            state.isMounted = Boolean(enabled);
            if (state.isMounted && (state.archetype === 'wolf' || state.archetype === 'horse' || state.archetype === 'winged_griffin')) {
                state.archetype = 'samurai';
            }
            return ctrl.setArchetype(state.archetype);
        },
        setFlightMode(enabled) {
            state.isFlying = Boolean(enabled);
            return state.isFlying;
        },
        triggerParry() {
            if (state.parry.active) return false;
            state.parry.active = true;
            state.parry.time = 0;
            const fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
            state.combo.lastImpactPos = state.pos.clone().addScaledVector(fwd, 0.55).add(new THREE.Vector3(0, 1.12, 0));
            state.combo.impactTimer = 0.25;
            state.combo.hitDamage = 15;
            return true;
        },
        triggerVault(barrier = { x: 0, z: 3.4, halfW: 1.35, halfD: 0.22, h: 0.58 }) {
            if (state.vault.active || state.dodge.active || state.parkour.active) return false;
            const fwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
            const rightV = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
            const toB = barrier.z - state.pos.z;
            const crossDir = Math.sign(toB) || Math.sign(fwd.z) || 1;
            const exitZ = barrier.z + crossDir * ((barrier.halfD || 0.22) + 0.62);
            const exitX = kClamp(state.pos.x + fwd.x * 0.45, barrier.x - (barrier.halfW || 1.35) + 0.15, barrier.x + (barrier.halfW || 1.35) - 0.15);
            state.vault.active = true;
            state.vault.time = 0;
            state.vault.duration = state.runBlend > 0.35 ? 0.54 : 0.66;
            state.vault.startPos.copy(state.pos);
            state.vault.endPos.set(exitX, sampleHeight(exitX, exitZ), exitZ);
            state.vault.barrierTop = barrier.h || 0.58;
            state.vault.peakY = (barrier.h || 0.58) + 0.22;
            state.vault.handPlantPos.set(
                kClamp(state.pos.x + rightV.x * 0.22, barrier.x - (barrier.halfW || 1.35) + 0.1, barrier.x + (barrier.halfW || 1.35) - 0.1),
                (barrier.h || 0.58) + 0.02,
                barrier.z
            );
            return true;
        },
        exportCalibration() {
            return {
                archetype: state.archetype,
                isQuadruped: Boolean(state.glbTarget?.active ? state.glbTarget.isQuadruped : (state.archetype === 'wolf' || state.archetype === 'horse' || state.archetype === 'winged_griffin')),
                hasWings: Boolean(state.glbTarget?.active ? state.glbTarget.hasWings : (state.archetype === 'winged_valkyrie' || state.archetype === 'winged_griffin')),
                boneMapping: exportBoneMappingNames(state.glbTarget),
                glbOffsets: state.glbTarget?.offsets ? { ...state.glbTarget.offsets } : null,
                weaponOffset: { ...state.weaponOffset },
                offhandOffset: { ...state.offhandOffset }
            };
        },
        setWeapon(w) {
            state.weaponType = w;
            if (w !== 'sword_1h' && state.offHandType === 'scabbard') state.offHandType = 'none';
            if (!state.combo.active) { state.combo.stanceTimer = 0; state.combo.stanceBlend = 0; }
            updateStudioEquipmentVisibility(rig, state);
            ctrl.setGearSlots({});
        },
        setOffHand(o) {
            if (o === 'scabbard' && state.weaponType !== 'sword_1h') return;
            state.offHandType = o;
            if (!state.combo.active) { state.combo.stanceTimer = 0; state.combo.stanceBlend = 0; }
            updateStudioEquipmentVisibility(rig, state);
            ctrl.setGearSlots({});
        },
        setCarryStyle(c) {
            const norm = c === 'ready_guard' ? 'ready' : c;
            const wCfg = WEAPON_CONFIGS[state.weaponType] || WEAPON_CONFIGS.sword_2h;
            if (wCfg.isTwoHand) state.twoHandCarryStyle = norm; else state.oneHandCarryStyle = norm;
            if (norm === 'low_carry' && !state.combo.active) {
                state.combo.stanceTimer = 0; state.combo.stanceBlend = 0;
                state.dodge.counterTimer = 0; state.dodge.counterBlend = 0;
            }
            updateStudioEquipmentVisibility(rig, state);
        },
        setInjuredGait(enabled) {
            state.injuredGait = Boolean(enabled);
            return state.injuredGait;
        },
        setTraversalConfig(cfg = {}) {
            if (cfg.strideScale !== undefined) state.strideScale = cfg.strideScale;
            if (cfg.bounceScale !== undefined) state.bounceScale = cfg.bounceScale;
            if (cfg.leanScale !== undefined) state.leanScale = cfg.leanScale;
            if (cfg.swingScale !== undefined) state.swingScale = cfg.swingScale;
            if (cfg.curveMode !== undefined) state.curveMode = cfg.curveMode;
            if (cfg.smearsEnabled !== undefined) state.smearsEnabled = Boolean(cfg.smearsEnabled);
            if (cfg.smearIntensity !== undefined) state.smearIntensity = cfg.smearIntensity;
            return state;
        },
        setTraversalPreset(id = 'heroSprint') {
            const presets = {
                spiderverse: { strideScale: 1.05, bounceScale: 1.15, leanScale: 1.10, swingScale: 1.15, curveMode: 'stepped', smearsEnabled: true, smearIntensity: 1.15 },
                heroSprint:  { strideScale: 1.18, bounceScale: 1.10, leanScale: 1.25, swingScale: 1.20, curveMode: 'spline',  smearsEnabled: false, smearIntensity: 0.90 },
                casualJog:   { strideScale: 0.78, bounceScale: 0.80, leanScale: 0.55, swingScale: 0.75, curveMode: 'spline',  smearsEnabled: false, smearIntensity: 0.60 },
                heavyPower:  { strideScale: 0.92, bounceScale: 1.35, leanScale: 1.35, swingScale: 1.30, curveMode: 'spline',  smearsEnabled: false, smearIntensity: 1.25 },
                cartoonDash: { strideScale: 1.35, bounceScale: 1.45, leanScale: 1.50, swingScale: 1.45, curveMode: 'stepped', smearsEnabled: true, smearIntensity: 1.55 }
            };
            const p = presets[id] || presets.heroSprint;
            state.traversalPreset = id;
            return ctrl.setTraversalConfig(p);
        },
        setPalette(paletteId) {
            state.paletteId = paletteId;
            return applyArmorPalette(rig, paletteId);
        },
        setGearSlots(slots = {}) {
            if (slots.head !== undefined) state.gearHead = slots.head;
            if (slots.chest !== undefined) state.gearChest = slots.chest;
            if (slots.pack !== undefined) state.gearPack = slots.pack;
            if (slots.legs !== undefined) state.gearLegs = slots.legs;
            if (slots.boots !== undefined) state.gearBoots = slots.boots;
            const enc = applyKenshiGearSlots(rig, state);
            state.encumbranceMult = enc.encumbranceMult;
            state.encumbranceKg = enc.totalKg;
            state.encumbrancePct = enc.speedPct;
            return enc;
        },
        getEncumbrance() {
            return { totalKg: state.encumbranceKg, speedPct: state.encumbrancePct, encumbranceMult: state.encumbranceMult };
        },
        setWeaponOffsets(off = {}) {
            Object.assign(state.weaponOffset, off);
            return state.weaponOffset;
        },
        setOffhandOffsets(off = {}) {
            Object.assign(state.offhandOffset, off);
            return state.offhandOffset;
        },
        attachGlbModel(gltf, savedMeta = null) {
            if (!state.glbTarget) state.glbTarget = createGlbRetargetState(THREE);
            if (state.glbTarget.root && opts.scene && state.glbTarget.root.parent !== opts.scene) opts.scene.add(state.glbTarget.root);
            const map = attachGltfToRetargetState(THREE, state.glbTarget, gltf, savedMeta);
            if (savedMeta?.weaponOffset) Object.assign(state.weaponOffset, savedMeta.weaponOffset);
            if (savedMeta?.offhandOffset) Object.assign(state.offhandOffset, savedMeta.offhandOffset);
            rig.pelvis.visible = false;
            if (quadRig) quadRig.root.visible = false;
            return map;
        },
        clearGlbModel() {
            if (state.glbTarget) clearGlbRetargetState(state.glbTarget);
            rig.pelvis.visible = true;
            ctrl.setArchetype(state.archetype);
        },
        applyGlbBoneMapping(nameMap) {
            return applyBoneMappingByNames(THREE, state.glbTarget, nameMap);
        },
        setGlbOffsets(off = {}) {
            if (state.glbTarget?.offsets) Object.assign(state.glbTarget.offsets, off);
            return state.glbTarget?.offsets;
        },
        snapTo(x, z, yaw = state.yaw) {
            const y = sampleHeight(x, z);
            const r = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
            state.pos.set(x, 0, z);
            state.vel.set(0, 0, 0);
            state.yaw = yaw;
            snapFootState(lFoot, x + r.x * KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, y, z + r.z * KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, yaw);
            snapFootState(rFoot, x - r.x * KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, y, z - r.z * KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, yaw);
        },
        triggerAction() {
            const isUnarmed = state.weaponType === 'unarmed';
            const isBatto = state.weaponType === 'sword_1h' && state.offHandType === 'scabbard' && state.oneHandCarryStyle === 'low_carry';
            const isSpear = state.weaponType === 'spear';
            const isXbow = state.weaponType === 'crossbow';
            const isRifle = state.weaponType === 'rifle';
            const isHammer = state.weaponType === 'axe_2h' || state.weaponType === 'axe_1h' || state.weaponType === 'warhammer_2h' || state.weaponType === 'mace_1h';
            const isSword = state.weaponType === 'sword_2h' || state.weaponType === 'sword_1h' || state.weaponType === 'dagger_1h';
            if (!isUnarmed && !isXbow && !isRifle && !isHammer && !isSword && !isSpear) {
                state.weaponType = 'sword_2h'; state.twoHandCarryStyle = 'low_carry';
                updateStudioEquipmentVisibility(rig, state);
            }
            const c = state.combo;
            const isQuad = !state.glbTarget?.active && (state.archetype === 'wolf' || state.archetype === 'horse' || state.archetype === 'winged_griffin');
            if (c.active) {
                if (!isQuad && (c.kind === 'juicy_batto' || c.kind === 'juicy_sword' || c.kind === 'juicy_unarmed') && c.step < 3 && !c.queuedNext && c.time >= Math.max(0.14, c.duration * 0.26)) {
                    c.queuedNext = true;
                    return c.kind;
                }
                return false;
            }
            if ((c.recoveryTimer || 0) > 0) return false;
            state.crouchEnabled = false;
            c.active = true; c.time = 0; c.step = 1; c.queuedNext = false; c.baseYaw = state.yaw;
            c.swingDir = -(c.swingDir || 1);
            c.pose = null;
            if (isQuad) {
                c.kind = state.archetype === 'horse' ? 'horse_stomp' : (state.archetype === 'winged_griffin' ? 'griffin_dive' : 'wolf_lunge');
                c.duration = c.kind === 'horse_stomp' ? 1.05 : (c.kind === 'griffin_dive' ? 0.95 : 0.85);
                c.phase = c.kind;
                c.stanceBlend = 1.0; c.stanceTimer = 1.5;
                c.lungeVel = 0; c.impactTriggered = false; c.impactTimer = 0; c.hitDamage = c.kind === 'griffin_dive' ? 82 : (c.kind === 'horse_stomp' ? 74 : 58);
                return c.kind;
            }
            if (!state.glbTarget?.active && state.archetype === 'huntsman') {
                c.kind = 'huntsman_flock_slam'; c.duration = 0.95; c.phase = 'flock_slam';
                c.stanceBlend = 1.0; c.stanceTimer = 1.6;
                c.lungeVel = 0; c.impactTriggered = false; c.impactTimer = 0; c.hitDamage = 88;
                huntsmanRig?.triggerSlam?.();
                return c.kind;
            }
            if (!state.glbTarget?.active && state.archetype === 'winged_valkyrie') {
                c.kind = 'valkyrie_gust'; c.duration = 0.90; c.phase = 'seraphic_gust';
                c.stanceBlend = 1.0; c.stanceTimer = 1.8;
                c.lungeVel = 0; c.impactTriggered = false; c.impactTimer = 0; c.hitDamage = 76;
                return c.kind;
            }
            const profs = JUICY_WEAPON_ANIMS.profiles;
            c.kind = isUnarmed ? 'juicy_unarmed' : (isBatto ? 'juicy_batto' : (isSpear ? 'juicy_spear' : ((isXbow || isRifle) ? 'juicy_firearm' : (isHammer ? 'juicy_hammer' : 'juicy_sword'))));
            const prof = profs[c.kind] || profs.juicy_sword;
            const heavy2HMult = (state.weaponType === 'sword_2h' || state.weaponType === 'axe_2h' || state.weaponType === 'warhammer_2h') ? 1.24 : 1.0;
            c.duration = (isXbow ? profs.juicy_firearm.reloadDuration : prof.duration) * heavy2HMult;
            c.hitDamage = prof.damage;
            c.phase = c.kind === 'juicy_batto' ? 'unlatch' : (c.kind === 'juicy_hammer' ? 'windup' : (c.kind === 'juicy_spear' ? 'thrust' : (c.kind === 'juicy_firearm' ? 'fire' : (c.kind === 'juicy_unarmed' ? (c.swingDir > 0 ? 'jab' : 'cross') : '1/3_juicy_slash'))));
            c.stanceBlend = 1.0; c.stanceTimer = isXbow ? 2.0 : 1.6;
            c.lungeVel = 0; c.impactTriggered = false; c.impactTimer = 0;
            return c.kind;
        },
        triggerDodge(preferredDir = 0, forceKind = 'auto', holdingBack = false) {
            if (!state.glbTarget?.active && state.archetype === 'huntsman' && huntsmanRig) {
                ctrl.triggerDash();
                return 'wraith_sprint';
            }
            const dg = state.dodge;
            if (dg.active || state.parkour.active) return false;
            state.crouchEnabled = false;
            state.combo.active = false;
            const isBack = forceKind === 'back' || (forceKind === 'auto' && holdingBack);
            const dir = preferredDir !== 0 ? preferredDir : (dg.dir === 1 ? -1 : 1);
            dg.kind = isBack ? 'back' : 'side';
            dg.dir = dir; dg.active = true; dg.phase = isBack ? 'coil' : 'drop';
            dg.time = 0; dg.duration = isBack ? 1.12 : 1.15;
            dg.baseYaw = state.yaw; dg.swirlAlpha = 0;
            dg.startPos.set(state.pos.x, 0, state.pos.z);
            dg.anchorFootStart.copy(lFoot.pos); dg.leadFootStart.copy(rFoot.pos);
            return dg.kind;
        },
        triggerParkour(fromSprintAuto = false) {
            const pk = state.parkour;
            if (pk.active) return false;
            state.crouchEnabled = false; state.combo.active = false; state.dodge.active = false;
            pk.active = true; pk.phase = 'approach'; pk.time = 0;
            const nearRunway = Math.abs(state.pos.x) <= 2.35 && state.pos.z >= 0.4 && state.pos.z <= 3.9;
            if (!nearRunway && !fromSprintAuto) {
                state.pos.set(0, sampleHeight(0, 1.2), 1.2); state.yaw = 0;
                lFoot.plantedPos.set(KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, state.pos.y, 1.2);
                rFoot.plantedPos.set(-KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, state.pos.y, 1.2);
            }
            pk.startPos.copy(state.pos); pk.startYaw = state.yaw;
            pk.targetX = kClamp(state.pos.x, -1.9, 1.9);
            const takeoffZ = 3.15, tGY = sampleHeight(pk.targetX, takeoffZ);
            pk.takeoffPos.set(pk.targetX, tGY + KINEMATICS_CONSTANTS.REST_HIP_HEIGHT - 0.08, takeoffZ);
            pk.contactPos.set(pk.targetX, tGY + 1.38, pk.wallZ - 0.52);
            pk.ledgePos.set(pk.targetX, pk.ledgeY + KINEMATICS_CONSTANTS.REST_HIP_HEIGHT, pk.wallZ + 0.52);
            pk.approachDur = kClamp((takeoffZ - pk.startPos.z) / 3.4, 0.24, 0.75);
            return true;
        },
        syncEquipmentFromLimbs() {
            updateStudioEquipmentVisibility(rig, state);
            const mob = computeMobilityModifiers(state.damage);
            const wCfg = WEAPON_CONFIGS[state.weaponType] || WEAPON_CONFIGS.sword_2h;
            if (!mob.canUseMainHand && !mob.canUseOffHand) {
                rig.twoHandWeaponRoot.visible = false;
                rig.oneHandWeaponRoot.visible = false;
                rig.offHandRoot.visible = false;
            } else if (wCfg.isTwoHand && !mob.canUseTwoHand) {
                rig.twoHandWeaponRoot.visible = false;
                if (mob.canUseMainHand && rig.oneHandMeshes.sword_1h) {
                    rig.oneHandWeaponRoot.visible = true;
                    Object.keys(rig.oneHandMeshes).forEach((k) => { rig.oneHandMeshes[k].visible = (k === 'sword_1h'); });
                }
            } else if (!wCfg.isTwoHand && !mob.canUseMainHand) {
                rig.oneHandWeaponRoot.visible = false;
            }
            if (!mob.canUseOffHand) rig.offHandRoot.visible = false;
            return mob;
        },
        damageLimb(limbId, amount, dmgOpts = {}) {
            const res = applyLimbDamage(THREE, rig, state.damage, limbId, amount, { scene: opts.scene, ...dmgOpts });
            ctrl.syncEquipmentFromLimbs();
            return res;
        },
        severLimb(limbId, severOpts = {}) {
            const res = severLimb(THREE, rig, state.damage, limbId, { scene: opts.scene, ...severOpts });
            ctrl.syncEquipmentFromLimbs();
            return res;
        },
        attachProsthetic(limbId, tier = 'IRON_RUNIC') {
            const res = attachProsthetic(THREE, rig, state.damage, limbId, tier);
            ctrl.syncEquipmentFromLimbs();
            return res;
        },
        cauterizeLimbs() {
            const fixed = cauterizeAndBandageAll(state.damage);
            ctrl.syncEquipmentFromLimbs();
            return fixed;
        },
        getMobility() {
            return computeMobilityModifiers(state.damage);
        }
    };
    ctrl._internals = { sampleHeight, sampleNormal, WORLD_UP, LOCAL_RIGHT, LOCAL_FWD };

    function advanceComboAndRoot(clampedDt, slerpAlpha, moveAlpha, { fwdInput = 0, rightInput = 0, turnInput = 0, cameraYaw = null, isRunning = false, externalPos = null, externalYaw = null } = {}) {
        const preFwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
        const combo = state.combo;
        combo.trailActive = false; combo.justFiredBolt = false; combo.lastImpactPos = null; combo.lungeVel = 0;
        let comboYawTorque = 0, comboHipDrop = 0, comboTorsoPitch = 0, comboTorsoRoll = 0;

        if (combo.active) {
            combo.time += clampedDt;
            const tNorm = kClamp(combo.time / Math.max(0.05, combo.duration), 0, 1);
            const jPose = evaluateJuicyWeaponSwing(combo.kind, tNorm, combo.swingDir, combo.step);
            combo.pose = jPose;
            combo.phase = jPose.phase;
            comboYawTorque = jPose.yawTorque || 0;
            comboTorsoPitch = jPose.torsoPitch || 0;
            comboTorsoRoll = jPose.torsoRoll || 0;
            comboHipDrop = jPose.hipDrop || 0;
            combo.lungeVel = jPose.lungeVel || 0;
            combo.trailActive = Boolean(jPose.trailActive);

            if (combo.kind === 'juicy_sword' && combo.step === 3 && jPose.spinYaw !== undefined) {
                state.yaw = kNormalizeAngle(combo.baseYaw + jPose.spinYaw * (combo.swingDir >= 0 ? 1 : -1));
            }
            if (combo.kind === 'juicy_firearm') {
                if (!combo.impactTriggered && jPose.isImpact) {
                    combo.impactTriggered = true;
                    if (state.weaponType === 'crossbow') {
                        combo.justFiredBolt = true; state.boltLoaded = false;
                        if (rig.boltMesh) rig.boltMesh.visible = false;
                        combo.boltOrigin = rig.twoHandWeaponRoot.position.clone().add(new THREE.Vector3(0, 0.05, 0)).addScaledVector(preFwd, 0.35);
                        combo.boltVel = preFwd.clone().multiplyScalar(22.0).add(new THREE.Vector3(0, 0.45, 0));
                    } else {
                        combo.impactTimer = 0.30;
                        const imp = state.pos.clone().addScaledVector(preFwd, 1.4);
                        imp.y = sampleHeight(imp.x, imp.z) + 1.05; combo.lastImpactPos = imp;
                    }
                }
                if (state.weaponType === 'crossbow' && tNorm > 0.78) {
                    state.boltLoaded = true;
                    if (rig.boltMesh) rig.boltMesh.visible = true;
                }
            } else if (!combo.impactTriggered && jPose.isImpact) {
                combo.impactTriggered = true; combo.impactTimer = 0.42;
                const wFwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
                const reach = combo.kind === 'juicy_spear' ? 1.35 : 1.05;
                const imp = state.pos.clone().addScaledVector(wFwd, reach);
                imp.y = sampleHeight(imp.x, imp.z) + (combo.kind === 'juicy_hammer' ? 0.12 : 1.05);
                combo.lastImpactPos = imp;
            }
            if (combo.time >= combo.duration) {
                if (combo.queuedNext && combo.step < 3 && (combo.kind === 'juicy_batto' || combo.kind === 'juicy_sword' || combo.kind === 'juicy_unarmed')) {
                    const profs = JUICY_WEAPON_ANIMS.profiles;
                    const heavy2HMult = (state.weaponType === 'sword_2h' || state.weaponType === 'axe_2h' || state.weaponType === 'warhammer_2h') ? 1.24 : 1.0;
                    combo.step += 1;
                    if (combo.kind === 'juicy_batto') combo.kind = 'juicy_sword';
                    combo.time = 0; combo.queuedNext = false; combo.impactTriggered = false;
                    combo.swingDir = -(combo.swingDir || 1); combo.baseYaw = state.yaw;
                    if (combo.kind === 'juicy_sword') {
                        combo.duration = (combo.step === 3 ? profs.juicy_sword.chain3Duration : profs.juicy_sword.chain2Duration) * heavy2HMult;
                        combo.hitDamage = combo.step === 3 ? profs.juicy_sword.chain3Damage : profs.juicy_sword.chain2Damage;
                        combo.phase = combo.step === 3 ? '3/3_whirlwind_cleave' : '2/3_rising_crosscut';
                    } else {
                        combo.duration = profs.juicy_unarmed.duration;
                        combo.hitDamage = profs.juicy_unarmed.damage + (combo.step - 1) * 14;
                        combo.phase = combo.step === 3 ? 'uppercut' : (combo.swingDir > 0 ? 'jab' : 'cross');
                    }
                } else {
                    const wasBatto = combo.kind === 'juicy_batto' || (combo.kind === 'juicy_sword' && state.weaponType === 'sword_1h' && state.offHandType === 'scabbard');
                    if (combo.kind === 'juicy_sword' && combo.step === 3) state.yaw = combo.baseYaw;
                    combo.active = false; combo.phase = 'stance'; combo.step = 1; combo.queuedNext = false; combo.pose = null;
                    combo.recoveryTimer = 0.16;
                    state.boltLoaded = true;
                    if (rig.boltMesh) rig.boltMesh.visible = true;
                    if (wasBatto) { state.oneHandCarryStyle = 'ready'; combo.stanceTimer = 0; combo.stanceBlend = 0; }
                }
            }
        } else {
            if ((combo.recoveryTimer || 0) > 0) combo.recoveryTimer = Math.max(0, combo.recoveryTimer - clampedDt);
            if (combo.stanceTimer > 0) {
                combo.stanceTimer = Math.max(0, combo.stanceTimer - clampedDt * ((Math.abs(fwdInput) > 0.1 || Math.abs(rightInput) > 0.1 || Math.abs(turnInput) > 0.1) ? 3.5 : 1.0));
                combo.stanceBlend = kClamp(combo.stanceTimer / 0.65, 0, 1);
            } else { combo.stanceBlend = 0; }
        }

        state.crouchBlend += ((state.crouchEnabled ? 1 : 0) - state.crouchBlend) * (1 - Math.exp(-8.5 * clampedDt));
        const crouchCurve = kSmoothstep(0, 1, state.crouchBlend);
        state.crouchSprintBlend += (((state.crouchEnabled && isRunning && (Math.abs(fwdInput) > 0.1 || Math.abs(rightInput) > 0.1)) ? 1 : 0) - state.crouchSprintBlend) * (1 - Math.exp(-6.0 * clampedDt));
        const mob = computeMobilityModifiers(state.damage);
        const dmgL = state.damage.limbs;
        const injTarget = (state.injuredGait || mob.limpSide !== 0) ? 1.0 : 0.0;
        state.injuredBlend += (injTarget - state.injuredBlend) * (1 - Math.exp(-8.0 * clampedDt));
        const inj = state.injuredBlend;

        if (state.parry.active) {
            state.parry.time += clampedDt;
            if (state.parry.time >= state.parry.duration) state.parry.active = false;
        }
        if (state.vault.active) {
            state.vault.time += clampedDt;
            const vu = kSmoothstep(0, state.vault.duration, state.vault.time);
            state.pos.lerpVectors(state.vault.startPos, state.vault.endPos, vu);
            if (state.vault.time >= state.vault.duration) {
                state.vault.active = false;
                lFoot.isStepping = false; rFoot.isStepping = false;
            }
        }
        if (externalPos) {
            const dx = externalPos.x - state.pos.x, dz = externalPos.z - state.pos.z;
            if (Math.hypot(dx, dz) > 4.0) ctrl.snapTo(externalPos.x, externalPos.z, externalYaw ?? state.yaw);
            state.vel.lerp(new THREE.Vector3((externalPos.x - state.pos.x) / clampedDt, 0, (externalPos.z - state.pos.z) / clampedDt), moveAlpha);
            state.pos.set(externalPos.x, 0, externalPos.z);
            if (externalYaw !== null && externalYaw !== undefined && !state.dodge.active && !(combo.active && combo.step === 3 && (combo.kind === 'juicy_sword' || combo.kind === 'sword_chain'))) {
                state.yawVel = kNormalizeAngle(externalYaw - state.yaw) / clampedDt;
                state.yaw = externalYaw;
            }
            state.pivotFootSide = 'none';
            lFoot.isPivotLeg = false; rFoot.isPivotLeg = false;
        } else if (cameraYaw !== null && cameraYaw !== undefined) {
            const camFwd = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
            const camRight = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
            const inputVec = new THREE.Vector3().addScaledVector(camFwd, fwdInput).addScaledVector(camRight, rightInput);
            const hasMove = inputVec.lengthSq() > 0.001;
            if (hasMove) inputVec.normalize();
            const baseSpd = (isRunning && !state.crouchEnabled && !state.injuredGait) ? Math.max(state.targetSpeed * 1.5, 3.5) : state.targetSpeed;
            const injMult = state.injuredGait ? 0.78 : 1.0;
            const cCap = state.crouchSprintMode === 'rise' ? THREE.MathUtils.lerp(1.45, baseSpd, state.crouchSprintBlend) : THREE.MathUtils.lerp(1.45, 2.95, state.crouchSprintBlend);
            const maxSpd = (crouchCurve > 0.05 ? THREE.MathUtils.lerp(baseSpd, cCap, crouchCurve) : baseSpd) * mob.speedMult * injMult * state.encumbranceMult;
            const desiredVel = hasMove ? inputVec.clone().multiplyScalar(maxSpd) : new THREE.Vector3();
            if (combo.lungeVel) desiredVel.addScaledVector(preFwd, combo.lungeVel * mob.speedMult);
            state.vel.lerp(desiredVel, moveAlpha);
            state.pos.addScaledVector(state.vel, clampedDt);
            if (hasMove && !combo.active) {
                const targetYaw = Math.atan2(inputVec.x, inputVec.z);
                const diff = kNormalizeAngle(targetYaw - state.yaw);
                const stepYaw = diff * (1 - Math.exp(-11 * clampedDt));
                state.yawVel = stepYaw / clampedDt;
                state.yaw = kNormalizeAngle(state.yaw + stepYaw);
            } else {
                state.yawVel *= Math.exp(-10 * clampedDt);
            }
            state.pivotFootSide = 'none';
            lFoot.isPivotLeg = false; rFoot.isPivotLeg = false;
        } else {
            const curSpd = state.vel.length();
            const isTurn = curSpd < 0.35 && Math.abs(fwdInput) < 0.1 && Math.abs(turnInput) > 0.1 && !combo.active;
            state.yawVel += (turnInput * (isTurn ? 1.45 : 2.45) - state.yawVel) * (1 - Math.exp(-12 * clampedDt));
            state.yaw = kNormalizeAngle(state.yaw + state.yawVel * clampedDt);
            state.pivotFootSide = isTurn ? (turnInput > 0 ? 'left' : 'right') : 'none';
            lFoot.isPivotLeg = state.pivotFootSide === 'left'; rFoot.isPivotLeg = state.pivotFootSide === 'right';
            const cFwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
            const baseSpd = (isRunning && !state.injuredGait) ? Math.max(state.targetSpeed, 3.5) : state.targetSpeed;
            const injMult = state.injuredGait ? 0.78 : 1.0;
            const cCap = state.crouchSprintMode === 'rise' ? THREE.MathUtils.lerp(1.45, baseSpd, state.crouchSprintBlend) : THREE.MathUtils.lerp(1.45, 2.95, state.crouchSprintBlend);
            const maxSpd = (crouchCurve > 0.05 ? THREE.MathUtils.lerp(baseSpd, cCap, crouchCurve) : baseSpd) * mob.speedMult * injMult * state.encumbranceMult;
            state.vel.lerp(cFwd.clone().multiplyScalar(fwdInput * maxSpd + combo.lungeVel * mob.speedMult), moveAlpha);
            state.pos.addScaledVector(state.vel, clampedDt);
            if (isTurn && !mob.crawling) {
                const pf = state.pivotFootSide === 'left' ? lFoot : rFoot;
                const toC = new THREE.Vector3().subVectors(state.pos, pf.plantedPos); toC.y = 0;
                if (toC.length() > 0.04) {
                    toC.applyAxisAngle(WORLD_UP, state.yawVel * clampedDt * 0.55);
                    state.pos.x = pf.plantedPos.x + toC.x; state.pos.z = pf.plantedPos.z + toC.z;
                }
            }
        }
        const charFwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
        const charRight = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
        const speed = state.vel.length();
        const decelDelta = Math.max(0, (state.prevSpeed || 0) - speed);
        if (Math.abs(fwdInput) < 0.05 && Math.abs(rightInput) < 0.05 && speed < 0.65 && decelDelta > 0.02) {
            state.stopCompress = Math.min(0.055, (state.stopCompress || 0) + decelDelta * 0.45);
        }
        state.stopCompress = THREE.MathUtils.lerp(state.stopCompress || 0, 0, 1 - Math.exp(-9 * clampedDt));
        state.prevSpeed = speed;
        const rawRunBlend = (mob.crawling || mob.limpSide !== 0 || inj > 0.35) ? 0 : kSmoothstep(2.1, 3.6, speed) * (1.0 - crouchCurve * (state.crouchSprintMode === 'stay' ? 0.35 : (1.0 - state.crouchSprintBlend)));
        const runBlend = externalPos ? (isRunning ? rawRunBlend : Math.min(rawRunBlend, 0.18)) : rawRunBlend;
        const isMenacingWalk = speed > 0.15 && !combo.active && !mob.crawling && inj < 0.25 && crouchCurve < 0.25 && runBlend < 0.25
            && state.oneHandCarryStyle === 'ready' && (state.weaponType === 'sword_1h' || state.weaponType === 'mace_1h');
        state.isMenacingWalk = isMenacingWalk;
        state.runBlend = runBlend;
        if (speed > 0.12) {
            const strideLen = (1.15 + 0.55 * runBlend - 0.25 * crouchCurve - 0.22 * inj + (isMenacingWalk ? 0.35 : 0)) * state.strideScale;
            const effPhaseSpd = externalPos ? Math.min(speed, isRunning ? 5.2 : 2.95) : speed;
            state.stridePhase = (state.stridePhase + ((2 * Math.PI * effPhaseSpd) / Math.max(strideLen, 0.35)) * clampedDt) % (Math.PI * 2);
        } else {
            state.stridePhase *= Math.exp(-8.0 * clampedDt);
        }

        const stanceCfg = STANCE_CONFIGS[state.stance] || STANCE_CONFIGS.athletic;
        const weaponCfg = WEAPON_CONFIGS[state.weaponType] || WEAPON_CONFIGS.sword_2h;
        const feetMidX = (lFoot.pos.x + rFoot.pos.x) * 0.5, feetMidZ = (lFoot.pos.z + rFoot.pos.z) * 0.5;
        const lGroundY = lFoot.isStepping ? sampleHeight(lFoot.pos.x, lFoot.pos.z) : lFoot.plantedPos.y;
        const rGroundY = rFoot.isStepping ? sampleHeight(rFoot.pos.x, rFoot.pos.z) : rFoot.plantedPos.y;
        const lowestFootY = mob.crawling ? sampleHeight(state.pos.x, state.pos.z) : Math.min(lGroundY, rGroundY);
        const targetHipLead = kClamp(state.vel.dot(charFwd) * 0.012, -0.02, 0.03) - crouchCurve * 0.045;
        state.currentHipLead += (targetHipLead - state.currentHipLead) * (1 - Math.exp(-10.0 * clampedDt));
        const feetAlignWeight = mob.crawling ? 0.0 : (externalPos ? THREE.MathUtils.lerp(0.14, 0.04, runBlend) : THREE.MathUtils.lerp(0.45, 0.18, runBlend));
        const alignedX = THREE.MathUtils.lerp(state.pos.x, feetMidX, feetAlignWeight) + charFwd.x * state.currentHipLead;
        const alignedZ = THREE.MathUtils.lerp(state.pos.z, feetMidZ, feetAlignWeight) + charFwd.z * state.currentHipLead;
        const bothAirborne = !mob.crawling && lFoot.isStepping && rFoot.isStepping;
        state.bothAirborne = bothAirborne;
        const scabbardAlertDrop = 0;
        const spearAlertDrop = (state.weaponType === 'spear' && state.twoHandCarryStyle !== 'low_carry' && !combo.active) ? -0.04 : 0;
        const animPhase = state.curveMode === 'stepped'
            ? (Math.floor((state.stridePhase / (Math.PI * 2)) * 8) / 8) * Math.PI * 2
            : state.stridePhase;
        const bScale = state.bounceScale ?? 1.0;
        const sScale = state.swingScale ?? 1.0;
        const walkBob = -0.028 * Math.pow(Math.sin(animPhase), 2) * kClamp(speed / 1.8, 0, 1) * (isMenacingWalk ? 0.45 : 1.0) * bScale;
        const runSpring = (bothAirborne ? 0.055 : -0.045 * Math.abs(Math.cos(animPhase))) * runBlend * bScale;
        const limpSideDir = mob.limpSide !== 0 ? mob.limpSide : (inj > 0.01 ? -1 : 0);
        const limpDrop = limpSideDir !== 0 ? -0.075 * Math.max(0, limpSideDir * Math.sin(animPhase)) * Math.max(inj, mob.limpSide !== 0 ? 1 : 0) * kClamp(speed / 0.8, 0.2, 1) : 0;
        const latShift = (Math.sin(animPhase) * 0.028 * sScale * kClamp(speed / 1.6, 0, 1)) + inj * 0.025 + (state.pivotFootSide === 'left' ? 0.035 : state.pivotFootSide === 'right' ? -0.035 : 0);
        const crouchHF = state.crouchSprintMode === 'rise' ? THREE.MathUtils.lerp(0.50, 0.96, state.crouchSprintBlend) : THREE.MathUtils.lerp(0.50, 0.56, state.crouchSprintBlend);
        const effHipRest = mob.crawling
            ? 0.25 + Math.sin(state.stridePhase) * 0.025
            : (KINEMATICS_CONSTANTS.REST_HIP_HEIGHT * THREE.MathUtils.lerp(1.0, crouchHF, crouchCurve) - stanceCfg.hipDrop - inj * 0.045 - state.dodge.counterBlend * 0.08 + scabbardAlertDrop + spearAlertDrop + limpDrop);
        state.effectiveHipRest = effHipRest;

        const vaultNorm = state.vault.active ? kClamp(state.vault.time / state.vault.duration, 0, 1) : 0;
        const vaultBell = state.vault.active ? Math.sin(vaultNorm * Math.PI) : 0;
        const vaultLandDip = (state.vault.active && vaultNorm > 0.80) ? -Math.sin(((vaultNorm - 0.80) / 0.20) * Math.PI) * 0.14 : 0;
        const vaultArc = state.vault.active ? (vaultBell * state.vault.peakY + vaultLandDip) : 0;
        const maxSafeY = lowestFootY + (KINEMATICS_CONSTANTS.LEG_L1 + KINEMATICS_CONSTANTS.LEG_L2) * 0.94;
        const desiredPelvisY = state.isMounted
            ? (sampleHeight(state.pos.x, state.pos.z) + 1.18 + Math.abs(Math.sin(state.stridePhase)) * 0.06 * kClamp(speed / 2.2, 0, 1) + vaultArc)
            : (mob.crawling ? (lowestFootY + effHipRest) : (Math.min(lowestFootY + effHipRest + walkBob + runSpring + comboHipDrop - (state.stopCompress || 0), maxSafeY) + vaultArc));
        const pelvisWorldPos = state.isMounted
            ? new THREE.Vector3(state.pos.x + charFwd.x * 0.06, desiredPelvisY, state.pos.z + charFwd.z * 0.06)
            : new THREE.Vector3(alignedX + charRight.x * latShift, desiredPelvisY, alignedZ + charRight.z * latShift);
        state.pelvisWorldPos.copy(pelvisWorldPos);
        const crawlPitch = mob.crawling ? 0.62 : 0;
        const moveRatio = kClamp(speed / 1.6, 0, 1);
        const hipFig8Roll = (speed > 0.12 && !mob.crawling && !state.isMounted) ? Math.sin(animPhase) * 0.032 * sScale * moveRatio : 0;
        const vaultSideRoll = (state.vault.active ? -0.44 * vaultBell : 0) + hipFig8Roll;
        const pelvisQuat = new THREE.Quaternion().setFromAxisAngle(WORLD_UP, state.yaw + comboYawTorque * 0.45 + (state.vault.active ? 0.24 * vaultBell : 0))
            .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, (state.isMounted ? 0.06 : crawlPitch) + crouchCurve * 0.16 * (1 - 0.5 * state.crouchSprintBlend) + comboHipDrop * 0.35 + (state.vault.active ? 0.28 * vaultBell : 0)))
            .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, vaultSideRoll));
        state.smoothedQuats.pelvis.slerp(pelvisQuat, slerpAlpha);
        rig.pelvis.position.copy(pelvisWorldPos);
        rig.pelvis.quaternion.copy(state.smoothedQuats.pelvis);
        const sqAmt = speed > 0.15 ? (1.0 + (walkBob + runSpring) * 0.55) : 1.0;
        rig.pelvis.scale.set(1 / Math.sqrt(Math.max(0.75, sqAmt)), kClamp(sqAmt, 0.88, 1.14), 1 / Math.sqrt(Math.max(0.75, sqAmt)));

        const effStrideScale = state.strideScale * (1.0 - 0.26 * inj);
        if (state.isMounted) {
            lFoot.pos.copy(pelvisWorldPos).addScaledVector(charRight, 0.24).addScaledVector(charFwd, 0.14).add(new THREE.Vector3(0, -0.58, 0));
            rFoot.pos.copy(pelvisWorldPos).addScaledVector(charRight, -0.24).addScaledVector(charFwd, 0.14).add(new THREE.Vector3(0, -0.58, 0));
            lFoot.plantedPos.copy(lFoot.pos); rFoot.plantedPos.copy(rFoot.pos);
            lFoot.isStepping = false; rFoot.isStepping = false;
        } else if (state.vault.active) {
            const sweep = vaultBell * 0.34, tuck = vaultBell * 0.48;
            lFoot.pos.copy(pelvisWorldPos).addScaledVector(charRight, 0.10 + sweep).addScaledVector(charFwd, 0.18 * vaultBell).add(new THREE.Vector3(0, -0.88 + tuck, 0));
            rFoot.pos.copy(pelvisWorldPos).addScaledVector(charRight, -0.10 + sweep).addScaledVector(charFwd, 0.18 * vaultBell).add(new THREE.Vector3(0, -0.88 + tuck, 0));
        } else {
            updateFootStep(THREE, lFoot, rFoot, pelvisWorldPos, state.vel, charRight, state.yaw, state.yawVel, clampedDt, runBlend, crouchCurve, effStrideScale, sampleHeight, charFwd, state.curveMode);
            updateFootStep(THREE, rFoot, lFoot, pelvisWorldPos, state.vel, charRight, state.yaw, state.yawVel, clampedDt, runBlend, crouchCurve, effStrideScale, sampleHeight, charFwd, state.curveMode);
        }
        const lHipW = new THREE.Vector3(KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, -0.03, 0).applyQuaternion(rig.pelvis.quaternion).add(pelvisWorldPos);
        const rHipW = new THREE.Vector3(-KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, -0.03, 0).applyQuaternion(rig.pelvis.quaternion).add(pelvisWorldPos);
        if (!dmgL.L_LEG.severed) solveAndApplyLeg(THREE, rig.lHip, rig.lShin, rig.lFoot, lFoot, lHipW, charFwd, charRight, rig.pelvis.quaternion, state.smoothedQuats.lLeg, slerpAlpha, true, sampleNormal);
        if (!dmgL.R_LEG.severed) solveAndApplyLeg(THREE, rig.rHip, rig.rShin, rig.rFoot, rFoot, rHipW, charFwd, charRight, rig.pelvis.quaternion, state.smoothedQuats.rLeg, slerpAlpha, false, sampleNormal);

        const fwdSpd = state.vel.dot(charFwd), latSpd = state.vel.dot(charRight);
        const injuredHunchPitch = inj * (0.14 + 0.05 * Math.max(0, -Math.sin(state.stridePhase)));
        const injuredLimpRoll = inj * (-0.09 - 0.06 * Math.max(0, -Math.sin(state.stridePhase)));
        const tgtPitch = (stanceCfg.baseLean + kClamp(fwdSpd / 4.2, -0.06, 1.0) * stanceCfg.speedLean + weaponCfg.leanBias + crouchCurve * 0.24) * state.leanScale + injuredHunchPitch + (isMenacingWalk ? 0.06 : 0) + comboTorsoPitch;
        const tgtRoll = kClamp(-latSpd / 4.0, -0.18, 0.18) * state.leanScale + injuredLimpRoll + comboTorsoRoll;
        state.currentTorsoPitch += (tgtPitch - state.currentTorsoPitch) * (1 - Math.exp(-12 * clampedDt));
        state.currentTorsoRoll += (tgtRoll - state.currentTorsoRoll) * (1 - Math.exp(-12 * clampedDt));
        const twist = (speed > 0.15 ? -Math.sin(animPhase) * 0.08 * sScale * (1 - 0.3 * runBlend) : 0) + comboYawTorque * 0.75;
        state.smoothedQuats.spine.slerp(new THREE.Quaternion().multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, state.currentTorsoPitch * 0.42)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, state.currentTorsoRoll * 0.45 - hipFig8Roll * 0.45)).multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, twist * 0.5)), slerpAlpha);
        state.smoothedQuats.chest.slerp(new THREE.Quaternion().multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, state.currentTorsoPitch * 0.58)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, state.currentTorsoRoll * 0.55 - hipFig8Roll * 0.65)).multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, twist * 0.5)), slerpAlpha);
        state.smoothedQuats.head.slerp(new THREE.Quaternion().multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, -state.currentTorsoPitch * 0.65 + (isMenacingWalk ? 0.12 : 0))).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, -state.currentTorsoRoll * 0.65)).multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, -twist * 0.35)), slerpAlpha);
        rig.spine.quaternion.copy(state.smoothedQuats.spine);
        rig.chest.quaternion.copy(state.smoothedQuats.chest);
        rig.head.quaternion.copy(state.smoothedQuats.head);
        if (rig.scarfSegs?.length || rig.sashSegs?.length) {
            const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
            const windBack = 0.16 + speed * 0.24 + (combo.active ? 0.28 : 0);
            const flutter = Math.sin(animPhase * 1.5 + nowMs * 0.007) * (0.06 + speed * 0.05);
            const turnSway = -twist * 0.35;
            (rig.scarfSegs || []).forEach((seg, idx) => {
                const wave = Math.sin(nowMs * 0.009 - idx * 0.85) * (0.05 + speed * 0.04);
                seg.rotation.x = (idx === 0 ? windBack : windBack * 0.28) + wave;
                seg.rotation.z = turnSway * (0.35 + idx * 0.15) + flutter * 0.5;
            });
            (rig.sashSegs || []).forEach((seg, idx) => {
                const wave = Math.cos(nowMs * 0.008 - idx * 0.9) * (0.04 + speed * 0.04);
                seg.rotation.x = (idx === 0 ? windBack * 0.85 : windBack * 0.22) + wave;
                seg.rotation.z = -0.14 + turnSway * 0.4;
            });
        }
        rig.root.updateMatrixWorld(true);
        return { crouchCurve, charFwd, charRight, speed, weaponCfg, inj, animPhase };
    }
    function solveArmsAndWeapons(slerpAlpha, { crouchCurve, charFwd, charRight, speed, weaponCfg, inj = 0, animPhase = state.stridePhase }, dtStep = 0.016) {
        const mob = computeMobilityModifiers(state.damage);
        const dmgL = state.damage.limbs;
        const chestWorldPos = new THREE.Vector3(), chestWorldQuat = new THREE.Quaternion();
        rig.chest.getWorldPosition(chestWorldPos);
        rig.chest.getWorldQuaternion(chestWorldQuat);
        const lShW = new THREE.Vector3(KINEMATICS_CONSTANTS.SHOULDER_HALF_WIDTH, 0.22, 0).applyQuaternion(chestWorldQuat).add(chestWorldPos);
        const rShW = new THREE.Vector3(-KINEMATICS_CONSTANTS.SHOULDER_HALF_WIDTH, 0.22, 0).applyQuaternion(chestWorldQuat).add(chestWorldPos);
        const moveAmp = kClamp(speed / 2.0, 0, 1);
        const lPole = charFwd.clone().multiplyScalar(-0.35).addScaledVector(charRight, 0.55).add(new THREE.Vector3(0, -0.75, 0)).normalize();
        const rPole = charFwd.clone().multiplyScalar(-0.35).addScaledVector(charRight, -0.55).add(new THREE.Vector3(0, -0.75, 0)).normalize();
        const combo = state.combo;
        let lHandTarget = new THREE.Vector3(), rHandTarget = new THREE.Vector3();
        state.swordIsSheathed = false;

        if (mob.crawling) {
            const reachL = 0.34 + Math.sin(animPhase) * 0.16 * moveAmp;
            const reachR = 0.34 - Math.sin(animPhase) * 0.16 * moveAmp;
            const lCrawl = state.pos.clone().addScaledVector(charRight, 0.22).addScaledVector(charFwd, reachL);
            const rCrawl = state.pos.clone().addScaledVector(charRight, -0.22).addScaledVector(charFwd, reachR);
            lCrawl.y = sampleHeight(lCrawl.x, lCrawl.z) + 0.04;
            rCrawl.y = sampleHeight(rCrawl.x, rCrawl.z) + 0.04;
            lHandTarget.copy(lCrawl); rHandTarget.copy(rCrawl);
        } else if (state.weaponType === 'unarmed' || weaponCfg.isUnarmed) {
            const swMult = state.swingScale ?? 1.0;
            const armSwing = speed > 0.12 && !combo.active ? Math.sin(animPhase) * (0.14 + 0.16 * state.runBlend) * swMult * (1 - 0.45 * inj) : 0;
            let rLoc = new THREE.Vector3(-0.24, -0.20 + Math.max(0, -armSwing) * 0.34, 0.08 - armSwing);
            let lLoc = new THREE.Vector3(0.24, -0.20 + Math.max(0, armSwing) * 0.34, 0.08 + armSwing);
            if (inj > 0.05 && !combo.active) {
                lLoc.lerp(new THREE.Vector3(0.08, -0.06, 0.22), inj);
            }
            if (combo.active && combo.kind === 'juicy_unarmed') {
                const p = combo.pose || evaluateJuicyWeaponSwing('juicy_unarmed', kClamp(combo.time / Math.max(0.05, combo.duration), 0, 1), combo.swingDir, combo.step);
                const ext = p.pulse || 0;
                if (combo.step === 3) {
                    lLoc.set(THREE.MathUtils.lerp(0.20, 0.04, ext), THREE.MathUtils.lerp(-0.04, 0.34, ext), THREE.MathUtils.lerp(0.20, 0.48, ext));
                    rLoc.set(-0.20, 0.06, 0.22);
                } else if (p.swingDir > 0) {
                    lLoc.set(THREE.MathUtils.lerp(0.20, 0.08, ext), THREE.MathUtils.lerp(0.06, 0.14, ext), THREE.MathUtils.lerp(0.24, 0.58, ext));
                    rLoc.set(-0.20, 0.06, 0.22);
                } else {
                    rLoc.set(THREE.MathUtils.lerp(-0.20, -0.06, ext), THREE.MathUtils.lerp(0.06, 0.14, ext), THREE.MathUtils.lerp(0.22, 0.58, ext));
                    lLoc.set(0.22, 0.05, 0.18);
                }
            }
            rHandTarget = rLoc.applyQuaternion(chestWorldQuat).add(chestWorldPos);
            lHandTarget = lLoc.applyQuaternion(chestWorldQuat).add(chestWorldPos);
        } else if (weaponCfg.isTwoHand && mob.canUseTwoHand) {
            const isStowed2H = !combo.active && state.twoHandCarryStyle === 'back_stowed';
            if (isStowed2H) {
                const armSw = speed > 0.12 ? Math.sin(state.stridePhase) * 0.14 * moveAmp : 0;
                rHandTarget = new THREE.Vector3(-0.25, -0.22 + Math.max(0, -armSw) * 0.3, 0.10 - armSw).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                lHandTarget = new THREE.Vector3(0.25, -0.22 + Math.max(0, armSw) * 0.3, 0.10 + armSw).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                rig.twoHandWeaponRoot.position.copy(chestWorldPos).add(new THREE.Vector3(0.06, 0.18, -0.20).applyQuaternion(chestWorldQuat));
                rig.twoHandWeaponRoot.quaternion.copy(chestWorldQuat)
                    .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, 0.52))
                    .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, -Math.PI * 0.5));
            } else {
            const isLow = state.twoHandCarryStyle === 'low_carry', stA = combo.active ? 1.0 : Math.max(combo.stanceBlend, state.dodge.counterBlend);
            const isMelee2H = state.weaponType === 'sword_2h' || state.weaponType === 'axe_2h';
            const readyOff = isMelee2H ? new THREE.Vector3(-0.08, 0.06, 0.34) : new THREE.Vector3(-0.06, 0.08, 0.30);
            const lowOff = isMelee2H ? new THREE.Vector3(-0.17, -0.14, 0.25) : new THREE.Vector3(-0.15, -0.10, 0.18);
            const mOff = isLow ? lowOff.clone().lerp(readyOff, stA) : readyOff;
            lPole.copy(charFwd).multiplyScalar(0.55).addScaledVector(charRight, 0.45).add(new THREE.Vector3(0, -0.70, 0)).normalize();
            mOff.x += Math.sin(animPhase) * 0.016 * moveAmp;
            mOff.y += Math.sin(animPhase * 2) * 0.012 * moveAmp;
            const wPos = mOff.applyQuaternion(chestWorldQuat).add(chestWorldPos);
            const rPitch = (state.weaponType === 'crossbow' || state.weaponType === 'rifle') ? 0.02 : -0.52;
            const lPitch = state.weaponType === 'crossbow' ? 0.68 : 0.88;
            let wPitch = isLow ? THREE.MathUtils.lerp(lPitch, rPitch, stA) : rPitch;
            let wYaw = isLow ? THREE.MathUtils.lerp(-0.24, 0.18, stA) : 0.18, wRoll = 0.08;
            if (combo.active) {
                const jp = combo.pose || evaluateJuicyWeaponSwing(combo.kind, kClamp(combo.time / Math.max(0.05, combo.duration), 0, 1), combo.swingDir, combo.step);
                if (combo.kind === 'juicy_firearm') {
                    wPos.copy(new THREE.Vector3(jp.handX ?? -0.08, jp.handY ?? 0.19, jp.handZ ?? 0.32).applyQuaternion(chestWorldQuat).add(chestWorldPos));
                    wPitch = jp.rotX ?? 0; wYaw = jp.rotY ?? 0.04; wRoll = jp.rotZ ?? 0;
                } else if (combo.kind === 'juicy_spear') {
                    wPos.copy(new THREE.Vector3(jp.handX ?? -0.12, jp.handY ?? 0.02, jp.handZ ?? 0.34).applyQuaternion(chestWorldQuat).add(chestWorldPos));
                    wPitch = jp.rotX ?? 0; wYaw = jp.rotY ?? 0.08; wRoll = jp.rotZ ?? 0.04;
                } else if (combo.kind === 'juicy_hammer') {
                    wPos.copy(new THREE.Vector3(jp.handX ?? -0.04, jp.handY ?? 0.12, jp.handZ ?? 0.38).applyQuaternion(chestWorldQuat).add(chestWorldPos));
                    wPitch = jp.rotX ?? 0; wYaw = jp.rotY ?? 0.12; wRoll = jp.rotZ ?? 0;
                } else {
                    wPos.copy(new THREE.Vector3(jp.handX ?? 0, jp.handY ?? 0.08, jp.handZ ?? 0.40).applyQuaternion(chestWorldQuat).add(chestWorldPos));
                    wPitch = jp.rotX ?? 0.1; wYaw = jp.rotY ?? 0; wRoll = jp.rotZ ?? 0;
                }
            }
            if (isLow && stA < 0.5 && !combo.active) {
                const tQ = chestWorldQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, wYaw)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, wPitch));
                const tip = new THREE.Vector3(0, 0, weaponCfg.bladeLen).applyQuaternion(tQ).add(wPos);
                const clr = tip.y - sampleHeight(tip.x, tip.z);
                if (clr < 0.20) wPitch -= kClamp((0.20 - clr) * 1.45, 0, 0.65);
            }
            const wQ = chestWorldQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, wYaw)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, wPitch)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, wRoll));
            rig.twoHandWeaponRoot.position.copy(wPos); rig.twoHandWeaponRoot.quaternion.copy(wQ);
            rHandTarget.set(...weaponCfg.rGrip).applyQuaternion(wQ).add(wPos);
            lHandTarget.set(...weaponCfg.lGrip).applyQuaternion(wQ).add(wPos);
            }
        } else {
            const isStowed1H = !combo.active && state.oneHandCarryStyle === 'back_stowed';
            const isStoneStance = !combo.active && state.oneHandCarryStyle === 'stone_stance';
            const isLow = state.oneHandCarryStyle === 'low_carry', stA = combo.active ? 1.0 : Math.max(combo.stanceBlend, state.dodge.counterBlend);
            const isRelaxedKatana = (state.weaponType === 'sword_1h' || state.weaponType === 'mace_1h' || state.weaponType === 'dagger_1h') && !isLow && !isStowed1H && !isStoneStance;
            const hasScabbard = state.weaponType === 'sword_1h' && state.offHandType === 'scabbard' && mob.canUseOffHand;
            const lowH = new THREE.Vector3(-0.23, -0.24, 0.04 + Math.sin(animPhase) * 0.035 * (state.swingScale ?? 1.0) * moveAmp);
            const readyH = isStoneStance
                ? new THREE.Vector3(-0.28, -0.18, 0.24)
                : (isRelaxedKatana ? new THREE.Vector3(-0.37, -0.34, -0.02) : (hasScabbard ? new THREE.Vector3(-0.18, -0.04, 0.34) : new THREE.Vector3(-0.18, -0.02, 0.30)));
            rHandTarget = (isLow ? lowH.clone().lerp(readyH, stA) : readyH).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            let rPitch = isStoneStance ? 0.55 : (isLow ? THREE.MathUtils.lerp(0.86, -0.45, stA) : (isRelaxedKatana ? 1.92 : -0.45));
            let rYaw = isStoneStance ? -0.32 : (isLow ? THREE.MathUtils.lerp(-0.22, 0.18, stA) : (isRelaxedKatana ? -0.22 : 0.18));
            let rRoll = isRelaxedKatana && !isLow ? 0.36 : 0.06;

            if (state.offHandType === 'shield') lHandTarget = new THREE.Vector3(0.22, -0.04, 0.28).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            else if (state.offHandType === 'torch') lHandTarget = new THREE.Vector3(0.24, 0.12 + Math.sin(animPhase) * 0.03 * moveAmp, 0.30).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            else if (inj > 0.05 && state.offHandType === 'none' && !combo.active) {
                const guardRib = new THREE.Vector3(0.08, -0.06, 0.22);
                const swZ = Math.sin(animPhase) * 0.16 * moveAmp;
                lHandTarget = new THREE.Vector3(0.22, -0.32 + Math.abs(swZ) * 0.2, swZ).lerp(guardRib, inj).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            } else if (state.dodge.counterBlend > 0.15 && !combo.active) lHandTarget = new THREE.Vector3(0.18, 0.12, 0.28).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            else {
                const cAmp = (state.offHandType === 'none' ? 0.18 : 0.14) * (state.swingScale ?? 1.0);
                const swZ = Math.sin(animPhase) * cAmp * moveAmp + crouchCurve * 0.14;
                lHandTarget = new THREE.Vector3(0.22, -0.34 + Math.abs(swZ) * 0.22 + crouchCurve * 0.08, swZ).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            }
            let scabPosW = new THREE.Vector3(0.22, -0.22, 0.16).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            let scabYaw = Math.PI + 0.26, scabPitch = -0.34, scabRoll = -0.12;
            const buildScabQuat = () => chestWorldQuat.clone()
                .multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, scabYaw))
                .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, scabPitch))
                .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, scabRoll));
            if (hasScabbard) {
                if (!combo.active && isLow && stA < 0.2) {
                    state.swordIsSheathed = true;
                } else if (combo.active && combo.kind === 'juicy_batto') {
                    const jp = combo.pose || evaluateJuicyWeaponSwing('juicy_batto', kClamp(combo.time / Math.max(0.05, combo.duration), 0, 1), 1, 1);
                    if (jp.phase === 'unlatch') {
                        scabPosW = new THREE.Vector3(0.22, -0.22, THREE.MathUtils.lerp(0.16, 0.20, jp.ease)).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                        scabPitch = THREE.MathUtils.lerp(-0.34, -0.18, jp.ease);
                        state.swordIsSheathed = true;
                    } else {
                        scabPosW = new THREE.Vector3(0.22, -0.22, THREE.MathUtils.lerp(0.20, -0.06, jp.ease)).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                        scabPitch = THREE.MathUtils.lerp(-0.18, -0.08, jp.ease);
                        const sq = buildScabQuat();
                        const clearedW = scabPosW.clone().add(new THREE.Vector3(0, 0.02, -0.06 - 0.82 * (jp.drawFrac || 1)).applyQuaternion(sq));
                        const slashEndW = new THREE.Vector3(jp.handX ?? -0.28, jp.handY ?? 0.14, jp.handZ ?? 0.42).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                        rHandTarget.lerpVectors(clearedW, slashEndW, jp.slashFrac ?? jp.ease);
                        rYaw = jp.rotY ?? -0.45; rPitch = jp.rotX ?? -0.18; rRoll = jp.rotZ ?? -0.35;
                    }
                }
            }

            if (combo.active && combo.kind !== 'juicy_batto') {
                const jp = combo.pose || evaluateJuicyWeaponSwing(combo.kind, kClamp(combo.time / Math.max(0.05, combo.duration), 0, 1), combo.swingDir, combo.step);
                rHandTarget = new THREE.Vector3(jp.handX ?? -0.12, jp.handY ?? 0.08, jp.handZ ?? 0.42).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                rYaw = jp.rotY ?? 0; rPitch = jp.rotX ?? 0.4; rRoll = jp.rotZ ?? 0;
                if (combo.kind === 'juicy_sword' && combo.step === 3) {
                    lHandTarget = new THREE.Vector3(-0.04, (jp.handY ?? 0.04) - 0.04, 0.38).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                } else if (state.offHandType === 'none' && combo.kind === 'juicy_sword') {
                    lHandTarget = new THREE.Vector3(0.26, 0.04, -0.16).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                }
            }
            let rQ = chestWorldQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, rYaw)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, rPitch)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, rRoll));
            if (hasScabbard && !isStowed1H) {
                const sq = buildScabQuat();
                rig.offHandRoot.position.copy(scabPosW);
                rig.offHandRoot.quaternion.copy(sq);
                lHandTarget.copy(scabPosW);
                if (state.swordIsSheathed) {
                    rHandTarget = scabPosW.clone().add(new THREE.Vector3(0, 0, -0.06).applyQuaternion(sq));
                    rQ.copy(sq);
                }
            } else if (rig.offHandRoot.visible) {
                rig.offHandRoot.position.copy(lHandTarget);
                const oQ = chestWorldQuat.clone();
                if (state.offHandType === 'shield') oQ.multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, -0.35));
                else if (state.offHandType === 'dagger') oQ.multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, 0.25));
                rig.offHandRoot.quaternion.copy(oQ);
            }
            if (!state.swordIsSheathed && isLow && stA < 0.5 && !combo.active) {
                const tip = new THREE.Vector3(0, 0, weaponCfg.bladeLen).applyQuaternion(rQ).add(rHandTarget);
                const clr = tip.y - sampleHeight(tip.x, tip.z);
                if (clr < 0.22) {
                    rPitch -= kClamp((0.22 - clr) * 1.5, 0, 0.65);
                    rQ = chestWorldQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, rYaw)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, rPitch)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, rRoll));
                }
            }
            if (isStowed1H) {
                rig.oneHandWeaponRoot.position.copy(chestWorldPos).add(new THREE.Vector3(0.06, 0.18, -0.20).applyQuaternion(chestWorldQuat));
                rig.oneHandWeaponRoot.quaternion.copy(chestWorldQuat)
                    .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, 0.52))
                    .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, -Math.PI * 0.5));
            } else {
                rig.oneHandWeaponRoot.position.copy(rHandTarget); rig.oneHandWeaponRoot.quaternion.copy(rQ);
            }
        }
        if (state.vault.active) {
            lHandTarget.copy(state.vault.handPlantPos);
            rHandTarget = new THREE.Vector3(-0.36, -0.10, -0.14).applyQuaternion(chestWorldQuat).add(chestWorldPos);
        } else if (state.parry.active) {
            const pArc = Math.sin(kSmoothstep(0, state.parry.duration, state.parry.time) * Math.PI);
            rHandTarget = new THREE.Vector3(-0.12, 0.06, 0.42).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            lHandTarget = new THREE.Vector3(0.16, 0.08, 0.40).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            if (rig.oneHandWeaponRoot.visible) {
                rig.oneHandWeaponRoot.position.copy(rHandTarget);
                rig.oneHandWeaponRoot.quaternion.copy(chestWorldQuat)
                    .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, 0.85 * pArc))
                    .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, -0.65 * pArc));
            }
        } else if (combo.active && combo.kind === 'valkyrie_gust') {
            combo.phase = 'seraphic_gust';
            const u = Math.sin(kSmoothstep(0, 0.9, combo.time) * Math.PI);
            rHandTarget = new THREE.Vector3(-0.22, 0.28 * u, 0.48).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            lHandTarget = new THREE.Vector3(0.28, 0.24 * u, 0.32).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            if (!combo.impactTriggered && combo.time > 0.45) {
                combo.impactTriggered = true; combo.impactTimer = 0.40;
                combo.lastImpactPos = chestWorldPos.clone().addScaledVector(charFwd, 0.95);
            }
        }
        keepHandOutsideTorso(rHandTarget, rig.pelvis.position, 0.26);
        keepHandOutsideTorso(lHandTarget, rig.pelvis.position, 0.26);
        if (!dmgL.L_ARM.severed) solveAndApplyArm(THREE, rig.leftArm, lShW, lHandTarget, lPole, chestWorldQuat, state.smoothedQuats.lArm, slerpAlpha);
        if (!dmgL.R_ARM.severed) solveAndApplyArm(THREE, rig.rightArm, rShW, rHandTarget, rPole, chestWorldQuat, state.smoothedQuats.rArm, slerpAlpha);

        const wOff = state.weaponOffset;
        const oOff = state.offhandOffset;
        const wOffWorld = new THREE.Vector3(wOff.x, wOff.y, wOff.z).applyQuaternion(chestWorldQuat);
        const oOffWorld = new THREE.Vector3(oOff.x, oOff.y, oOff.z).applyQuaternion(chestWorldQuat);
        const wOffQ = new THREE.Quaternion()
            .multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, wOff.yaw))
            .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, wOff.pitch))
            .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, wOff.roll));
        const oOffQ = new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, oOff.pitch);

        if (state.glbTarget?.active) {
            const retRes = retargetProceduralPoseToGlb(THREE, state.glbTarget, rig, state, {
                dt: dtStep,
                isMoving: speed > 0.12,
                isRunning: state.runBlend > 0.5
            });
            if (retRes?.activeRHandWorld && !weaponCfg.isTwoHand && state.oneHandCarryStyle !== 'back_stowed') {
                rig.oneHandWeaponRoot.position.copy(retRes.activeRHandWorld);
            }
            if (retRes?.activeLHandWorld && rig.offHandRoot.visible && state.oneHandCarryStyle !== 'back_stowed') {
                rig.offHandRoot.position.copy(retRes.activeLHandWorld);
            }
        }

        if (rig.twoHandWeaponRoot.visible) {
            rig.twoHandWeaponRoot.position.add(wOffWorld);
            rig.twoHandWeaponRoot.quaternion.multiply(wOffQ);
        }
        if (rig.oneHandWeaponRoot.visible) {
            rig.oneHandWeaponRoot.position.add(wOffWorld);
            rig.oneHandWeaponRoot.quaternion.multiply(wOffQ);
        }
        if (rig.offHandRoot.visible) {
            rig.offHandRoot.position.add(oOffWorld);
            rig.offHandRoot.quaternion.multiply(oOffQ);
        }
    }
    function stepQuadrupedAndWings(clampedDt, isRunning) {
        const isMounted = Boolean(state.isMounted && !state.glbTarget?.active);
        const isQuad = Boolean(state.glbTarget?.active ? state.glbTarget.isQuadruped : (isMounted || state.archetype === 'wolf' || state.archetype === 'horse' || state.archetype === 'winged_griffin'));
        const hasWings = Boolean(state.glbTarget?.active ? state.glbTarget.hasWings : (state.archetype === 'winged_valkyrie' || state.archetype === 'winged_griffin'));
        const targetAlt = (hasWings && state.isFlying) ? (isRunning ? 1.85 : 1.35) : 0;
        state.flightAltitude = THREE.MathUtils.lerp(state.flightAltitude, targetAlt, Math.min(1, clampedDt * 4.5));
        const isAirborne = state.flightAltitude > 0.15;
        const nowSec = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;

        if (rig.wings && (!isQuad || isMounted)) {
            const valkSpread = (state.combo.active && state.combo.kind === 'valkyrie_gust') ? Math.sin(kSmoothstep(0, 0.9, state.combo.time) * Math.PI) * 0.95 : 0;
            updateWingKinematics(rig.wings, nowSec, { isAirborne, isRunning, dodgeActive: state.dodge.active || valkSpread > 0.2 });
        }
        if (isAirborne && (!isQuad || isMounted)) {
            rig.pelvis.position.y += state.flightAltitude + Math.sin(nowSec * 5.4) * 0.075;
            state.pelvisWorldPos.y = rig.pelvis.position.y;
        }
        if (!isQuad || !quadRig) return false;

        const baseSp = (isMounted || state.archetype === 'horse') ? 'horse' : 'wolf';
        const qp = QUAD_PROPS[baseSp] || QUAD_PROPS.wolf;
        const spd = state.vel.length();
        const moveBlend = THREE.MathUtils.lerp(state.moveBlend || 0, spd > 0.12 ? 1 : 0, Math.min(1, clampedDt * 8));
        state.moveBlend = moveBlend;
        const gallopBlend = THREE.MathUtils.lerp(state.runBlend || 0, (spd > 0.12 && isRunning) ? 1 : 0, Math.min(1, clampedDt * 6));
        const yawDiff = kNormalizeAngle(state.yaw - (state.prevYaw ?? state.yaw));
        state.prevYaw = state.yaw;
        state.turnRate = THREE.MathUtils.lerp(state.turnRate || 0, yawDiff / Math.max(1e-4, clampedDt), Math.min(1, clampedDt * 10));

        let cPitch = 0, cY = 0;
        if (!isMounted && state.combo.active) {
            const cb = state.combo;
            cb.time += clampedDt;
            const fwdV = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
            if (cb.kind === 'wolf_lunge') {
                if (cb.time < 0.25) { const u = kSmoothstep(0, 0.25, cb.time); cY = -0.16 * u; cPitch = 0.18 * u; }
                else if (cb.time < 0.62) {
                    const u = Math.sin(kSmoothstep(0.25, 0.62, cb.time) * Math.PI);
                    state.pos.addScaledVector(fwdV, 6.2 * clampedDt);
                    cY = 0.42 * u; cPitch = -0.35 * u;
                    if (!cb.impactTriggered && cb.time > 0.40) {
                        cb.impactTriggered = true; cb.impactTimer = 0.35;
                        cb.lastImpactPos = state.pos.clone().addScaledVector(fwdV, 0.95).add(new THREE.Vector3(0, 0.65, 0));
                    }
                }
            } else if (cb.kind === 'horse_stomp') {
                if (cb.time < 0.55) { const u = kSmoothstep(0, 0.55, cb.time); cPitch = -0.68 * u; cY = 0.36 * u; }
                else if (cb.time < 0.85) {
                    const u = 1 - kSmoothstep(0.55, 0.85, cb.time); cPitch = -0.68 * u; cY = 0.36 * u;
                    if (!cb.impactTriggered && cb.time > 0.72) {
                        cb.impactTriggered = true; cb.impactTimer = 0.35;
                        cb.lastImpactPos = state.pos.clone().addScaledVector(fwdV, 0.95).add(new THREE.Vector3(0, 0.15, 0));
                    }
                }
            } else if (cb.kind === 'griffin_dive') {
                const u = Math.sin(kSmoothstep(0, 0.95, cb.time) * Math.PI);
                state.pos.addScaledVector(fwdV, 5.4 * clampedDt);
                cY = 0.75 * u;
                if (!cb.impactTriggered && cb.time > 0.52) {
                    cb.impactTriggered = true; cb.impactTimer = 0.35;
                    cb.lastImpactPos = state.pos.clone().addScaledVector(fwdV, 1.05).add(new THREE.Vector3(0, 0.35, 0));
                }
            }
            if (cb.time >= cb.duration) cb.active = false;
        }

        const g1 = Math.sin(state.stridePhase), g2 = Math.sin(state.stridePhase * 2);
        const spineFlex = moveBlend * THREE.MathUtils.lerp(g2 * 0.032, g1 * 0.19, gallopBlend);
        const qBob = isAirborne ? Math.sin(nowSec * 5.4) * 0.08 : moveBlend * THREE.MathUtils.lerp(Math.abs(g1) * 0.038, (Math.sin(state.stridePhase - 0.45) * 0.5 + 0.5) * 0.115, gallopBlend);
        const gy = sampleHeight(state.pos.x, state.pos.z);

        quadRig.pelvis.position.set(state.pos.x, gy + qp.hipY + state.flightAltitude + qBob + cY, state.pos.z);
        quadRig.pelvis.rotation.set(moveBlend * THREE.MathUtils.lerp(-g2 * 0.025, Math.cos(state.stridePhase) * 0.12, gallopBlend) + cPitch, state.yaw, kClamp(-state.turnRate * 0.055 * moveBlend, -0.22, 0.22));
        if (!isMounted) state.pelvisWorldPos.copy(quadRig.pelvis.position);
        updateWingKinematics(quadRig.wings, nowSec, { isAirborne, isRunning, dodgeActive: state.dodge.active });

        const turnYaw = kClamp(state.turnRate * 0.09, -0.28, 0.28);
        quadRig.spine.rotation.set(spineFlex * 0.62, turnYaw * 0.35, 0);
        quadRig.chest.rotation.set(spineFlex * 0.48, turnYaw * 0.45, 0);
        quadRig.neck.rotation.set(-spineFlex * 0.45, turnYaw * 0.65, 0);
        quadRig.head.rotation.set(-spineFlex * 0.25, turnYaw * 0.45, 0);
        quadRig.tailSegs.forEach((seg, idx) => {
            const tv = Math.sin(state.stridePhase * (1 + gallopBlend * 0.35) - idx * 0.68) * (0.12 + kClamp(spd / 4.2, 0, 1.35) * 0.22);
            const tl = Math.cos(state.stridePhase * 0.85 - idx * 0.68) * 0.09 - turnYaw * 0.45;
            seg.group.rotation.set((idx === 0 ? 0.58 : 0) + tv, tl, 0);
        });
        quadRig.pelvis.updateWorldMatrix(true, true);
        const phaseBL = 0;
        const phaseBR = THREE.MathUtils.lerp(Math.PI, 0.58, gallopBlend);
        const phaseFL = THREE.MathUtils.lerp(Math.PI * 0.85, Math.PI * 1.12, gallopBlend);
        const phaseFR = THREE.MathUtils.lerp(Math.PI * 1.85, Math.PI * 1.68, gallopBlend);
        const charFwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
        const charRight = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
        const solveQLeg = (limbObj, phOff, footObj, L1, L2, isFront, sideSign) => {
            const rootW = new THREE.Vector3(); limbObj.root.getWorldPosition(rootW);
            const s = Math.sin(state.stridePhase + phOff), c = Math.cos(state.stridePhase + phOff);
            const hG = new THREE.Vector3(rootW.x, sampleHeight(rootW.x, rootW.z), rootW.z);
            if (isAirborne) {
                footObj.pos.copy(rootW).addScaledVector(charFwd, isFront ? 0.18 : -0.24).add(new THREE.Vector3(0, -(L1 + L2) * 0.72, 0));
            } else if (moveBlend > 0.04) {
                const amp = 0.42 * qp.strideMult * state.strideScale * (isRunning ? 1.32 : 1.0) * moveBlend;
                footObj.pos.copy(hG).addScaledVector(charFwd, s * amp);
                footObj.pos.y += Math.pow(Math.max(0, c), 0.78) * 0.15 * moveBlend;
            } else {
                footObj.pos.lerp(hG, Math.min(1, clampedDt * 14));
            }
            const poleDirVec = charFwd.clone().multiplyScalar(isFront ? -0.9 : 0.9).addScaledVector(charRight, sideSign * 0.14).normalize();
            const ik = solveTwoBoneIKWorld(THREE, rootW, footObj.pos, L1, L2, poleDirVec);
            limbObj.root.parent.updateWorldMatrix(true, false);
            const invP = new THREE.Quaternion(); limbObj.root.parent.getWorldQuaternion(invP).invert();
            const uDir = new THREE.Vector3().subVectors(ik.midPos, rootW).normalize().applyQuaternion(invP);
            limbObj.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), uDir);
            limbObj.root.updateWorldMatrix(true, false);
            limbObj.root.getWorldQuaternion(invP).invert();
            const lDir = new THREE.Vector3().subVectors(ik.endPos, ik.midPos).normalize().applyQuaternion(invP);
            limbObj.mid.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), lDir);
        };
        solveQLeg(quadRig.frontLeft, phaseFL, quadFeet.fl, qp.foreL1, qp.foreL2, true, 1);
        solveQLeg(quadRig.frontRight, phaseFR, quadFeet.fr, qp.foreL1, qp.foreL2, true, -1);
        solveQLeg(quadRig.backLeft, phaseBL, quadFeet.bl, qp.hindL1, qp.hindL2, false, 1);
        solveQLeg(quadRig.backRight, phaseBR, quadFeet.br, qp.hindL1, qp.hindL2, false, -1);
        if (state.glbTarget?.active) {
            retargetProceduralPoseToGlb(THREE, state.glbTarget, quadRig, state, {
                dt: clampedDt, isMoving: spd > 0.12, isRunning,
                tailRot: quadRig.tailSegs[0]?.group?.rotation
            });
        }
        return !isMounted;
    }

    ctrl.stepFromInput = function stepFromInput(dt, { fwdInput = 0, rightInput = 0, turnInput = 0, cameraYaw = null, isRunning = false } = {}) {
        const clampedDt = kClamp(dt * (state.timeScale || 1.0), 0.0005, 0.075);
        const slerpAlpha = 1 - Math.exp(-state.slerpRate * clampedDt);
        const moveAlpha = 1 - Math.exp(-10.0 * clampedDt);
        const runActive = Boolean(isRunning || state.forceRun);
        stepDroppedLimbsAndBlood(clampedDt, state.damage, sampleHeight, opts.scene);

        if (state.dodge.active) {
            stepDodgeManeuver(THREE, ctrl, clampedDt, slerpAlpha);
            return ctrl.getTelemetry();
        }
        if (state.dodge.counterTimer > 0) {
            state.dodge.counterTimer = Math.max(0, state.dodge.counterTimer - clampedDt * ((Math.abs(fwdInput) > 0.1 || Math.abs(rightInput) > 0.1 || Math.abs(turnInput) > 0.1) ? 3.5 : 1.0));
            state.dodge.counterBlend = kClamp(state.dodge.counterTimer / 0.65, 0, 1);
        } else { state.dodge.counterBlend = 0; }

        if (state.enableAutoParkour && !state.parkour.active && !state.combo.active && fwdInput > 0.5 && runActive) {
            const pFwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
            if (Math.abs(state.pos.x) < 2.35 && state.pos.z > 2.3 && state.pos.z < 3.85 && pFwd.z > 0.55) {
                ctrl.triggerParkour(true);
            }
        }
        if (state.parkour.active) {
            stepParkourManeuver(THREE, ctrl, clampedDt, slerpAlpha);
            return ctrl.getTelemetry();
        }

        const res = advanceComboAndRoot(clampedDt, slerpAlpha, moveAlpha, { fwdInput, rightInput, turnInput, cameraYaw, isRunning: runActive });
        if (state.jumpTimer > 0) {
            state.jumpTimer = Math.max(0, state.jumpTimer - clampedDt);
            if (state.jumpTimer <= 0) state.isJump = false;
        }
        if (state.dashTimer > 0) state.dashTimer = Math.max(0, state.dashTimer - clampedDt);
        if (!state.glbTarget?.active && state.archetype === 'huntsman' && huntsmanRig) {
            rig.twoHandWeaponRoot.visible = false;
            rig.oneHandWeaponRoot.visible = false;
            rig.offHandRoot.visible = false;
            const jumpActive = Boolean(state.isJump || state.jumpTimer > 0);
            huntsmanRig.update(clampedDt, {
                x: state.pos.x, z: state.pos.z,
                groundY: sampleHeight(state.pos.x, state.pos.z),
                yaw: state.yaw, speed: state.vel.length(),
                isRunning: Boolean(runActive || state.dashTimer > 0),
                isJump: jumpActive,
                spinJump: Boolean(state.vault.active || state.dodge.active || jumpActive),
                strideScale: state.strideScale, bounceScale: state.bounceScale,
                swingScale: state.swingScale, curveMode: state.curveMode
            });
        } else if (!stepQuadrupedAndWings(clampedDt, runActive)) {
            solveArmsAndWeapons(slerpAlpha, res, clampedDt);
        } else {
            rig.twoHandWeaponRoot.visible = false;
            rig.oneHandWeaponRoot.visible = false;
            rig.offHandRoot.visible = false;
        }
        return ctrl.getTelemetry();
    };

    ctrl.stepFromExternal = function stepFromExternal(dt, { x, z, yaw, isRunning = false, isCrouched = false, isJump = false } = {}) {
        const clampedDt = kClamp(dt, 0.001, 0.05);
        const slerpAlpha = 1 - Math.exp(-state.slerpRate * clampedDt);
        const moveAlpha = 1 - Math.exp(-14.0 * clampedDt);
        stepDroppedLimbsAndBlood(clampedDt, state.damage, sampleHeight, opts.scene);
        if (state.jumpTimer > 0) {
            state.jumpTimer = Math.max(0, state.jumpTimer - clampedDt);
            if (state.jumpTimer <= 0) state.isJump = false;
        }
        if (state.dashTimer > 0) state.dashTimer = Math.max(0, state.dashTimer - clampedDt);
        if (state.dodge.active) {
            stepDodgeManeuver(THREE, ctrl, clampedDt, slerpAlpha);
            return ctrl.getTelemetry();
        }
        if (state.parkour.active) {
            stepParkourManeuver(THREE, ctrl, clampedDt, slerpAlpha);
            return ctrl.getTelemetry();
        }
        state.crouchEnabled = Boolean(isCrouched);
        const externalPos = (x !== undefined && z !== undefined) ? { x, z } : null;
        const fwdMag = externalPos ? Math.hypot(externalPos.x - state.pos.x, externalPos.z - state.pos.z) / clampedDt : 0;
        const extRun = Boolean(isRunning || fwdMag > 11 || state.dashTimer > 0);
        const res = advanceComboAndRoot(clampedDt, slerpAlpha, moveAlpha, {
            fwdInput: fwdMag > 0.1 ? 1 : 0,
            isRunning: extRun,
            externalPos,
            externalYaw: yaw
        });
        if (!state.glbTarget?.active && state.archetype === 'huntsman' && huntsmanRig) {
            rig.twoHandWeaponRoot.visible = false;
            rig.oneHandWeaponRoot.visible = false;
            rig.offHandRoot.visible = false;
            const jumpActive = Boolean(isJump || state.isJump || state.jumpTimer > 0);
            huntsmanRig.update(clampedDt, {
                x: state.pos.x, z: state.pos.z,
                groundY: sampleHeight(state.pos.x, state.pos.z),
                yaw: state.yaw, speed: state.vel.length(), isRunning: extRun,
                isJump: jumpActive,
                spinJump: Boolean(state.vault.active || state.dodge.active || jumpActive),
                strideScale: state.strideScale, bounceScale: state.bounceScale,
                swingScale: state.swingScale, curveMode: state.curveMode
            });
        } else if (!stepQuadrupedAndWings(clampedDt, extRun)) {
            solveArmsAndWeapons(slerpAlpha, res, clampedDt);
        }
        return ctrl.getTelemetry();
    };

    ctrl.getTelemetry = function getTelemetry() {
        const speed = state.vel.length();
        const crouchCurve = kSmoothstep(0, 1, state.crouchBlend);
        const mob = computeMobilityModifiers(state.damage);
        const dmgL = state.damage.limbs;
        let gaitLabel = 'Idle Stance';
        if (mob.crawling) gaitLabel = speed > 0.1 ? 'Crawling (Limbs Lost)' : 'Downed Crawl';
        else if (state.vault.active) gaitLabel = 'Parkour: Hurdle Vault';
        else if (state.parry.active) gaitLabel = 'Parry Guard';
        else if (state.isMounted) gaitLabel = speed > 0.15 ? (state.runBlend > 0.45 ? 'Mounted Gallop' : 'Mounted Trot') : 'Mounted Stance';
        else if (state.flightAltitude > 0.15) gaitLabel = speed > 0.15 ? 'Soaring Flight' : 'Wing Hover';
        else if (state.archetype === 'huntsman' && !state.glbTarget?.active) {
            const hs = huntsmanRig?.state;
            gaitLabel = hs?.slamTimer > 0 ? 'Huntsman: Flock Slam' : (hs?.spinBallFactor > 0.4 ? 'Huntsman: Spin-Ball' : (hs?.wraithFactor > 0.4 ? 'Huntsman: Wraith Sprint' : (speed > 0.15 ? 'Huntsman: Smoke-Swarm Run' : 'Huntsman: Smoldering Stance')));
        }
        else if (state.archetype === 'wolf' || state.archetype === 'horse' || state.archetype === 'winged_griffin' || state.glbTarget?.isQuadruped) {
            gaitLabel = speed > 0.15 ? (state.runBlend > 0.45 ? 'Quadruped Gallop' : 'Quadruped Trot') : '4-Leg Stance';
        }
        else if (state.parkour.active) {
            const pkMap = { approach: 'Parkour: Approach', takeoff: 'Parkour: Launch Jump', wall_contact: 'Parkour: Wall Plant', wall_run: 'Parkour: Wall Run', ledge_climb: 'Parkour: Ledge Climb' };
            gaitLabel = pkMap[state.parkour.phase] || 'Parkour';
        } else if (state.dodge.active) {
            const dgMap = state.dodge.kind === 'back'
                ? { coil: 'Backstep: Rear Coil', launch: 'Backstep: Launch', airborne: 'Backstep: Airborne', brake: 'Backstep: Landing Brake', counter: 'Backstep: Counter-Ready' }
                : { drop: 'Dodge: CoM Drop', slip: 'Dodge: Evasive Slip', spin: 'Dodge: Pivot & Spin', brake: 'Dodge: Recovery Brake', counter: 'Dodge: Counter-Ready' };
            gaitLabel = dgMap[state.dodge.phase] || 'Evasive Dodge';
        } else if (mob.limpSide !== 0 && speed > 0.15) gaitLabel = mob.limpSide > 0 ? 'Limping (L Leg)' : 'Limping (R Leg)';
        else if (state.injuredGait) gaitLabel = speed > 0.15 ? 'Injured Hurried Pace' : 'Injured Guard Stance';
        else if (state.dodge.counterBlend > 0.2) gaitLabel = 'Counter-Ready Stance';
        else if (state.combo.active) gaitLabel = `Sequence: ${state.combo.phase}`;
        else if (state.combo.stanceBlend > 0.2) gaitLabel = 'Active Combat Guard';
        else if (state.pivotFootSide !== 'none') gaitLabel = state.pivotFootSide === 'left' ? 'Pivot (L Plant)' : 'Pivot (R Plant)';
        else if (crouchCurve > 0.4) gaitLabel = speed > 2.2 ? 'Crouch Sprint' : (speed > 0.15 ? 'Low Crouch Walk' : 'Deep Crouch');
        else if (state.runBlend > 0.35) gaitLabel = state.bothAirborne ? 'Run: Flight Phase' : 'Run: Stance / Drive';
        else if (state.isMenacingWalk) gaitLabel = 'Menacing Drawn Walk';
        else if (speed > 0.15) gaitLabel = state.bothAirborne ? 'Stride Flight' : 'Phased Walking Gait';

        const phaseLabel = state.combo.active
            ? state.combo.phase.toUpperCase()
            : (state.dodge.active ? state.dodge.phase.toUpperCase() : (state.parkour.active ? state.parkour.phase.toUpperCase() : (state.injuredGait && speed > 0.15 ? 'Limp' : (state.runBlend > 0.35 ? 'Sprint' : (state.isMenacingWalk ? 'Menace' : (speed > 0.15 ? 'Walk' : 'Stance'))))));
        const wCfg = WEAPON_CONFIGS[state.weaponType] || WEAPON_CONFIGS.sword_2h;
        const actionLabel = state.combo.active ? state.combo.kind : ((wCfg.isUnarmed || state.weaponType === 'unarmed') ? 'unarmed' : (wCfg.isTwoHand ? state.twoHandCarryStyle : state.oneHandCarryStyle));

        return {
            speed,
            gaitLabel,
            phaseLabel,
            actionLabel,
            injuredGait: state.injuredGait,
            boltLoaded: state.boltLoaded,
            swordIsSheathed: state.swordIsSheathed,
            pelvisPct: Math.round((state.effectiveHipRest / KINEMATICS_CONSTANTS.REST_HIP_HEIGHT) * 100),
            leanDeg: (state.currentTorsoPitch * (180 / Math.PI)).toFixed(1),
            hipLead: state.currentHipLead,
            lFootLabel: dmgL.L_LEG.severed ? 'SEVERED' : (lFoot.isStepping ? 'Swing' : (lFoot.isPivotLeg ? 'Pivot' : 'Plant')),
            rFootLabel: dmgL.R_LEG.severed ? 'SEVERED' : (rFoot.isStepping ? 'Swing' : (rFoot.isPivotLeg ? 'Pivot' : 'Plant')),
            crouchCurve,
            runBlend: state.runBlend,
            mobility: mob
        };
    };

    return ctrl;
}

MotionRegistry.register('studio_ik_v1', {
    label: 'Procedural Locomotion & Combat Kinematics v1',
    version: '1.0.0',
    source: 'render_core',
    buildRig: buildStudioCharacterRig,
    step: (ctrl, dt, intent) => (intent && intent.external ? ctrl.stepFromExternal(dt, intent) : ctrl.stepFromInput(dt, intent))
});

MotionRegistry.register('combat_juice_v2', {
    label: 'Combat & Juice Studio Weapon Animations v2 (Single Source of Truth)',
    version: '2.0.0',
    source: 'combat_juice_studio',
    profiles: JUICY_WEAPON_ANIMS.profiles,
    evaluate: evaluateJuicyWeaponSwing
});

export const KinematicsBridge = {
    createController: createKinematicsController,
    MotionRegistry
};
export default KinematicsBridge;
