// ============================================================================
// Dark Forest Engine - Modular Kinematics Bridge & MotionRegistry Binding
// File: src/render_core/kinematics/bridge.js
// ============================================================================

import {
    KINEMATICS_CONSTANTS, STUDIO_SOLVER_DEFAULTS, kClamp, kSmoothstep, kNormalizeAngle,
    shortestAngleDiff, softStopAsym, sampleHermiteTrack,
    JUMP_TAKEOFF_TRACKS, JUMP_AIR_TRACKS, JUMP_LAND_TRACKS,
    createFootState, snapFootState, updateFootStep, solveAndApplyLeg, solveAndApplyArm, solveTwoBoneIKWorld,
    resolveSafeFootTarget, computeIdealStudioFootTarget, evaluateStudioFootSwingCurve, solveTwoBoneIKStudio, buildLimbWorldQuat,
    invertPoleVectorSafe
} from './solver.js';
import { STANCE_CONFIGS, WEAPON_CONFIGS, QUAD_PROPS, MASTER_KEYFRAME_SHEETS, CONFLICTING_RELIC_ANIMS, MotionRegistry } from './presets.js';
import {
    buildStudioCharacterRig, updateStudioEquipmentVisibility, applyArmorPalette, applyKenshiGearSlots,
    remeshRigToTextures, buildQuadrupedRig, configureQuadrupedSpecies, updateWingKinematics
} from './studio_rig_builder.js';
import { stepDodgeManeuver, stepParkourManeuver } from './maneuvers.js';
import { stepWallMoves, tryWallJump } from './wall_moves.js';
import { probeObstacle } from './traversal.js';
import {
    createDamageState, computeMobilityModifiers, severLimb, applyLimbDamage,
    attachProsthetic, cauterizeAndBandageAll, healAllLimbs, stepDroppedLimbsAndBlood,
    attachBodyPartHitboxMeshes, setBodyHitboxesVisible, syncBodyPartHitboxColors, extractRigBodyPartCapsules
} from './damage.js';
import {
    createGlbRetargetState, attachGltfToRetargetState, clearGlbRetargetState,
    retargetProceduralPoseToGlb, keepHandOutsideTorso, exportBoneMappingNames, applyBoneMappingByNames
} from './glb_retargeter.js';
import { applyPickupPose } from './pickup_move.js';
import { JUICY_WEAPON_ANIMS, evaluateJuicyWeaponSwing } from '../combat_vfx.js';
import { createHuntsmanSwarmController } from './huntsman_swarm_rig.js';
import {
    COMBAT_STYLE_DEFAULTS, WEAPON_IDLE_STANCES, ONE_HAND_DEFAULTS, COMBAT_SETS, STANCE_OPENERS,
    getWeaponCategoryForType, getMoveDef, makeDefaultPoseSnapshot,
    slerpDir3, blendBladeDirSafe, blendRecoverBladeDir, sampleVecTrack, sampleDirTrack
} from './weapon_stances.js';
import {
    BIOMECH_WEAPON_CLASSES, BIOMECH_WEIGHT_PROFILES, BIOMECH_CONFIG_DEFAULTS,
    BIOMECH_ATTACK_LIBRARY, getBiomechEffectiveDuration, getBiomechFrameData,
    evalBiomechMeleePose, stepWeaponMassAndParrySpring, computeKenshiBlockStats,
    computeAutoBlockGuardZone, computeTipLeadMetrics
} from './biomech_melee.js';
import {
    updateScapulaSocket, updateShoulderMechanism, evalShoulderTremorOffset
} from './shoulder_rcm.js';
import {
    MAGIC_POSE_CATALOG, evalMagicPoseState, getMagicAnimForSpell
} from './magic_poses.js';
import {
    ACTION_ATTACK_CATALOG, ANIME_LOCOMOTION_POSTURES, CARRY_MODES,
    evalAnimeLocomotionPosture, evalActionAttackPose, evalProneCrawlCycle,
    evalWallRunCycle, evalCarryLocomotion
} from './action_poses.js';

// A 0.5 m hop off the ground: about two thirds of a second in the air.
const GRAVITY = 9.81, JUMP_LAUNCH = 3.13;

// Where the feet go when standing still with no weapon stance selected (metres, radians).
const RELAXED_FEET = Object.freeze({ latW: 0.11, staggerL: 0.05, staggerR: -0.02, yawL: 0.10, yawR: -0.07 });
// A tactical crouch: wide and staggered, knees open, ready to move off either foot.
const CROUCH_FEET = Object.freeze({ latW: 0.22, staggerL: 0.21, staggerR: -0.19, yawL: 0.16, yawR: -0.55 });
const READY_FEET = Object.freeze({ latW: 0.17, staggerL: 0.15, staggerR: -0.13, yawL: 0.08, yawR: -0.45 });

export function createKinematicsController(THREE, opts = {}) {
    if (!THREE) return null;
    const sampleHeight = opts.sampleHeight || (() => 0);
    const sampleNormal = opts.sampleNormal || (() => new THREE.Vector3(0, 1, 0));
    const rig = opts.rig || buildStudioCharacterRig(THREE, {
        scene: opts.scene, palette: opts.palette, bodyFrame: opts.bodyFrame,
        femaleStruct: opts.femaleStruct, femaleShaderMode: opts.femaleShaderMode, femaleLoopsVisible: opts.femaleLoopsVisible,
        showGizmos: opts.showGizmos, showShoulderExo: opts.showShoulderExo
    });
    const getKM = () => rig?.kinematicsMetrics || KINEMATICS_CONSTANTS;
    if (rig) attachBodyPartHitboxMeshes(THREE, rig, { visible: Boolean(opts.showBodyHitboxes) });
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
        posY: sampleHeight(initX, initZ),
        vel: new THREE.Vector3(0, 0, 0),
        vy: 0,
        grounded: true,
        justLanded: false,
        yaw: initYaw,
        yawVel: 0,
        targetSpeed: opts.targetSpeed ?? KINEMATICS_CONSTANTS.WALK_SPEED,
        strideScale: opts.strideScale ?? 1.0,
        leanScale: opts.leanScale ?? 1.0,
        bounceScale: opts.bounceScale ?? 1.0,
        swingScale: opts.swingScale ?? 1.0,
        kickScale: opts.kickScale ?? 1.0,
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
        gearAngle: 0,
        stepDuration: 0.34,
        stoppingBlend: 0,
        accelDrive: 0,
        prevSpeed: 0,
        bankRoll: 0,
        landSpringY: 0,
        landSpringVel: 0,
        neckPitchVel: 0,
        neckPitchSpring: 0,
        neckRollVel: 0,
        neckRollSpring: 0,
        jumpPhase: 'NONE',
        jumpTimerVal: 0,
        jumpLandDur: 0.48,
        jumpHeelPeel: 0,
        jumpTorsoPitch: 0,
        jumpSpineWave: 0,
        jumpArmLWorld: 0,
        jumpArmRWorld: 0,
        jumpElbowL: -0.12,
        jumpElbowR: -0.12,
        jumpPelvisOffsetY: 0,
        jumpPelvisOffsetZ: 0,
        jumpWasStationary: true,
        gizmosOn: Boolean(opts.showGizmos),
        solverParams: { ...STUDIO_SOLVER_DEFAULTS, ...(opts.solverParams || {}) },
        resolveMoveXZ: typeof opts.resolveMoveXZ === 'function' ? opts.resolveMoveXZ : null,
        telPhase: 'IDLE',
        stamina: 100, parkourWalls: [], wallMove: null, wallOut: null, wallPrev: null, wallCooldown: 0,
        telSpinePitchDeg: 0,
        telSpineSwayDeg: 0,
        telNeckPitchDeg: 0,
        telNeckRollDeg: 0,
        telHeadYawDeg: 0,
        currentTorsoPitch: 0.04,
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
        paletteId: opts.paletteId || 'studio',
        gearHead: opts.gearHead || 'none',
        gearChest: opts.gearChest || 'gi',
        gearPack: opts.gearPack || 'none',
        gearLegs: opts.gearLegs || 'cargo',
        gearBoots: opts.gearBoots || 'sandals',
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
        meleeDef: kClamp(Number(opts.meleeDef ?? 45) || 0, 0, 200),
        guardHold: Boolean(opts.guardHold),
        autoBlockEnabled: Boolean(opts.autoBlockEnabled),
        autoBlockGuard: { active: false, timer: 0, duration: 0.44, zone: 'SIDE_PARRY', zoneKind: 'slash', guardOffsetY: 1.16, guardPitch: 0.05, guardRoll: 0.25, torsoTurnRad: 0.28, pelvisDrop: 0.07, braceRecoil: 0.08 },
        autoBlockThreat: null,
        autoBlockBlend: 0,
        autoBlockClock: 0,
        shoulderExo: {
            visible: Boolean(opts.showShoulderExo),
            mode: opts.shoulderExoMode || 'scissor',
            rhythmScale: opts.scapulaRhythm ?? 1.0,
            offL: { x: 0, y: 0, z: 0 },
            offR: { x: 0, y: 0, z: 0 },
            resL: { arcDeg: 0, clavicleMM: 99, crashed: false },
            resR: { arcDeg: 0, clavicleMM: 99, crashed: false }
        },
        biomech: {
            config: { ...BIOMECH_CONFIG_DEFAULTS },
            active: false,
            attackKey: 'vh01_vertical_advance',
            time: 0,
            duration: 1.08,
            uRaw: 0,
            isActiveWindow: false,
            multiHitResetDone: false,
            phase: 'IDLE',
            kind: 'vertical_slash',
            prevCombinedYaw: 0,
            lastPose: null,
            prevTipWorld: null,
            tipSpeed: 0,
            tipLeadScore: 100,
            spring: { parryOffset: 0, parryVel: 0, bladeLagAngle: 0, bladeLagVel: 0 },
            recoilOffset: 0,
            recoilVel: 0
        },
        magic: {
            active: false,
            moveId: 'rune_tracing_linear',
            time: 0,
            clock: 0,
            duration: 1.45,
            loop: false,
            u: 0,
            holdTimer: 0,
            tremorActive: false,
            tremorIntensity: 1.0,
            manualVoidInversion: 0,
            scalarScale: 1.0,
            voidInversion: 0,
            lastEvent: null,
            firedEvents: {},
            pose: null
        },
        crawling: Boolean(opts.crawling),
        canonicalMotionMode: opts.canonicalMotionMode !== undefined ? Boolean(opts.canonicalMotionMode) : (MotionRegistry.canonicalMotionMode !== false),
        locomotionPostureStyle: opts.locomotionPostureStyle || ((opts.canonicalMotionMode !== undefined ? Boolean(opts.canonicalMotionMode) : (MotionRegistry.canonicalMotionMode !== false)) ? 'anime' : 'classic'),
        carry: {
            mode: 'none',
            active: false,
            pickupTimer: 0,
            pickupDur: 0.45,
            showDebugProp: true,
            evalPose: null
        },
        wallRun: {
            active: false,
            side: 1,
            tilt: 0,
            evalPose: null
        },
        actionAttack: {
            active: false,
            moveId: 'heavy_overhead_cleave',
            time: 0,
            duration: 1.0,
            u: 0,
            pose: null,
            lastEvent: null,
            firedEvents: {}
        },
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
        pelvisWorldPos: new THREE.Vector3(initX, getKM().REST_HIP_HEIGHT, initZ),
        effectiveHipRest: getKM().REST_HIP_HEIGHT,
        bodyFrame: rig?.bodyFrame || (opts.bodyFrame === 'female' ? 'female' : 'standard'),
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
        weaponPhysics: {
            enabled: Boolean(opts.weaponStanceEnabled),
            stanceIdx: { katana: 0, greatsword: 0 },
            guardActive: false,
            guardBlend: 0,
            idleElLiftCur: 0,
            bladeDir: new THREE.Vector3(0, 0.34, 0.94).normalize(),
            bladeAngVel: new THREE.Vector3(),
            edgeDir: new THREE.Vector3(0, -0.92, 0.36).normalize(),
            tipWorld: new THREE.Vector3(initX, 1.15, initZ + 1.0),
            prevTipWorld: new THREE.Vector3(initX, 1.15, initZ + 1.0),
            baseWorld: new THREE.Vector3(initX, 1.0, initZ + 0.1),
            tipSpeed: 0,
            fovAlignLabel: 'STRATEGIC',
            idleClock: 0,
            stanceBlend: Object.assign(makeDefaultPoseSnapshot(), { breathScale: 1.0, fidgetScale: 1.0 }),
            lastPose: makeDefaultPoseSnapshot(),
            active: false,
            moveKey: 'slash1',
            comboChain: null,
            comboIdx: 0,
            bufferedMove: null,
            bufferedIdx: null,
            t: 0,
            dur: 0.68,
            fromIdle: false,
            entry: null,
            wEntry: 0,
            wRec: 0,
            uCur: 0,
            hitStopFired: false,
            hitStopDurPending: 0,
            slamImpactFired: false,
            elbowLiftR: 0,
            stepFired: false,
            combatStyle: COMBAT_STYLE_DEFAULTS.combatStyle,
            intent: COMBAT_STYLE_DEFAULTS.intent,
            idleExperience: COMBAT_STYLE_DEFAULTS.idleExperience,
            combatGlideStab: COMBAT_STYLE_DEFAULTS.combatGlideStab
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
    applyKenshiGearSlots(rig, state);

    function getActiveStanceDef() {
        const cat = getWeaponCategoryForType(state.weaponType);
        if (!cat) return null;
        const list = WEAPON_IDLE_STANCES[cat];
        if (!list || !list.length) return null;
        const idx = state.weaponPhysics.stanceIdx[cat] || 0;
        const own = ONE_HAND_DEFAULTS[state.weaponType];
        if (own && !state.weaponPhysics._stanceExplicit) return own;
        return list[idx % list.length];
    }

    function snapWeaponStanceBlend(def) {
        if (!def) return;
        const wp = state.weaponPhysics;
        const sb = wp.stanceBlend;
        const lp = wp.lastPose;
        sb.handR = def.handR[0]; sb.handU = def.handR[1]; sb.handF = def.handR[2];
        sb.bladeR = def.blade[0]; sb.bladeU = def.blade[1]; sb.bladeF = def.blade[2];
        sb.edgeR = def.edge[0]; sb.edgeU = def.edge[1]; sb.edgeF = def.edge[2];
        sb.freeLR = def.freeLeft[0]; sb.freeLU = def.freeLeft[1]; sb.freeLF = def.freeLeft[2];
        const epL = def.elPoleL || [-0.64, -0.35, -0.45];
        sb.elPoleLR = epL[0]; sb.elPoleLU = epL[1]; sb.elPoleLF = epL[2];
        sb.twoHandW = def.twoHandW; sb.elLift = def.elLift; sb.elOutR = def.elOutR || 0.0;
        sb.pelvisDrop = def.pelvisDrop; sb.shiftR = def.shiftR; sb.backZ = def.backZ;
        sb.pelvisObliq = def.pelvisObliq; sb.pelvisTwist = def.pelvisTwist;
        sb.torsoPitch = def.torsoPitch; sb.spineTwist = def.spineTwist; sb.spineRoll = def.spineRoll;
        sb.headPitch = def.headPitch || 0.0; sb.headRoll = def.headRoll || 0.0;
        sb.footPitchL = def.footPitchL || 0.0; sb.footPitchR = def.footPitchR || 0.0;
        sb.clampTip = def.clampTip;
        sb.breathScale = def.breathScale !== undefined ? def.breathScale : 1.0;
        sb.fidgetScale = def.fidgetScale !== undefined ? def.fidgetScale : 1.0;
        wp.idleElLiftCur = def.elLift;
        Object.assign(lp, {
            handR: sb.handR, handU: sb.handU, handF: sb.handF,
            bladeR: sb.bladeR, bladeU: sb.bladeU, bladeF: sb.bladeF,
            edgeR: sb.edgeR, edgeU: sb.edgeU, edgeF: sb.edgeF,
            freeLR: sb.freeLR, freeLU: sb.freeLU, freeLF: sb.freeLF,
            elPoleLR: sb.elPoleLR, elPoleLU: sb.elPoleLU, elPoleLF: sb.elPoleLF,
            twoHandW: sb.twoHandW, elLift: sb.elLift, elOutR: sb.elOutR,
            pelvisDrop: sb.pelvisDrop, shiftR: sb.shiftR, backZ: sb.backZ,
            pelvisObliq: sb.pelvisObliq, pelvisTwist: sb.pelvisTwist,
            torsoPitch: sb.torsoPitch, spineTwist: sb.spineTwist, spineRoll: sb.spineRoll,
            headPitch: sb.headPitch, headRoll: sb.headRoll,
            footPitchL: sb.footPitchL, footPitchR: sb.footPitchR,
            clampTip: sb.clampTip
        });
        const cf = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
        const cr = new THREE.Vector3(-Math.cos(state.yaw), 0, Math.sin(state.yaw));
        wp.bladeDir.set(0, 0, 0).addScaledVector(cr, sb.bladeR).addScaledVector(WORLD_UP, sb.bladeU).addScaledVector(cf, sb.bladeF).normalize();
        wp.edgeDir.set(0, 0, 0).addScaledVector(cr, sb.edgeR).addScaledVector(WORLD_UP, sb.edgeU).addScaledVector(cf, sb.edgeF).normalize();
    }

    // walking about with a weapon that is not slung over the shoulder, with no fight going on
    function isTravelCarry(weaponCfg, mob) {
        const wp = state.weaponPhysics, type = state.weaponType;
        if (weaponCfg.isUnarmed || type === 'unarmed' || (weaponCfg.isTwoHand && !/^(spear|crossbow|rifle)$/.test(type))) return false;
        if (type === 'sword_1h' && state.offHandType === 'scabbard') return false;
        const style = weaponCfg.isTwoHand ? state.twoHandCarryStyle : state.oneHandCarryStyle;
        if (style === 'back_stowed' || style === 'stone_stance' || wp?._stanceExplicit || !mob.canUseMainHand) return false;
        return !state.combo.active && state.combo.stanceBlend < 0.35 && !wp?.active && !wp?.guardActive && (wp?.guardBlend || 0) < 0.25
            && !state.parry.active && !state.guardHold && !state.autoBlockGuard.active && !(state.autoBlockEnabled && state.autoBlockThreat?.active)
            && (state.autoBlockBlend || 0) < 0.02 && !state.biomech.active && !state.vault.active && !state.isMounted;
    }

    function isWeightedWeaponActive() {
        const wp = state.weaponPhysics;
        if (!wp || !wp.enabled) return false;
        const cat = getWeaponCategoryForType(state.weaponType);
        if (!cat) return false;
        const wCfg = WEAPON_CONFIGS[state.weaponType] || WEAPON_CONFIGS.sword_2h;
        const style = wCfg.isTwoHand ? state.twoHandCarryStyle : state.oneHandCarryStyle;
        if (style === 'back_stowed' && !wp.active && !state.combo.active) return false;
        if (state.weaponType === 'sword_1h' && state.offHandType === 'scabbard' && state.oneHandCarryStyle === 'low_carry' && !wp.active && !wp.guardActive) return false;
        const isQuad = !state.glbTarget?.active && (state.archetype === 'wolf' || state.archetype === 'horse' || state.archetype === 'winged_griffin');
        const isSpecialArch = !state.glbTarget?.active && (state.archetype === 'huntsman' || state.archetype === 'winged_valkyrie');
        return !isQuad && !isSpecialArch && !state.isMounted;
    }

    function cancelConflictingAttacks(keep = 'none') {
        if (keep !== 'combo') {
            state.combo.active = false; state.combo.trailActive = false; state.combo.pose = null;
        }
        if (keep !== 'weaponPhysics' && state.weaponPhysics) {
            state.weaponPhysics.active = false; state.weaponPhysics.entry = null;
            state.weaponPhysics.wEntry = 0; state.weaponPhysics.wRec = 0;
            state.weaponPhysics.comboChain = null; state.weaponPhysics.bufferedMove = null; state.weaponPhysics.bufferedIdx = null;
        }
        if (keep !== 'actionAttack' && state.actionAttack) {
            state.actionAttack.active = false; state.actionAttack.time = 0; state.actionAttack.u = 0; state.actionAttack.pose = null;
        }
        if (keep !== 'biomech' && state.biomech) {
            state.biomech.active = false; state.biomech.isActiveWindow = false;
        }
        if (keep !== 'magic' && state.magic) {
            state.magic.active = false;
        }
        state.combo._slashEmittedForMove = false;
    }

    function emitUnifiedSlashEvent(opts = {}) {
        state.combo.slashTriggerPending = {
            swingDir: opts.swingDir ?? (state.combo.swingDir || 1),
            swingDur: opts.swingDur ?? 0.25,
            lingerDur: opts.lingerDur ?? 0.20,
            impactAt: opts.impactAt ?? 0.42,
            arcRad: opts.arcRad ?? 1.55,
            reach: opts.reach ?? 1.05,
            tilt: opts.tilt ?? 0.16,
            isCrit: Boolean(opts.isCrit),
            weaponType: state.weaponType
        };
    }

    // Weight: a swing loads slowly, hangs for a beat, cuts at full speed and takes its time coming back. The attack's
    // own clock is slowed, so the hit, the trail and the pose all move together. Raise or zero SWING_WEIGHT to tune.
    const SWING_WEIGHT = 1;
    function weightedDt(dt, u) {
        const w = state.weaponType || 'unarmed';
        if (/crossbow|rifle/.test(w)) return dt;
        const heft = SWING_WEIGHT * (/_2h/.test(w) ? 1 : /unarmed|dagger/.test(w) ? 0.35 : 0.75);
        // a great weapon beds into the ground for a beat, then is hauled back
        const heavy = /_2h/.test(w);
        const rate = heavy && u >= 0.52 && u < 0.56 ? 0.16 : heavy && u >= 0.56 && u < 0.82 ? 0.48 : u < 0.22 ? 0.62 : u < 0.31 ? 0.32 : u < 0.55 ? 1.0 : 0.62;
        return dt * Math.max(0.15, 1 - (1 - rate) * heft);
    }

    function launchWeightedCombatMove(moveKey, keepChain) {
        const wp = state.weaponPhysics;
        const cat = getWeaponCategoryForType(state.weaponType) || 'greatsword';
        const mv = getMoveDef(cat, moveKey);
        const wasActive = wp.active;
        cancelConflictingAttacks('weaponPhysics');
        if (!keepChain) { wp.comboChain = null; wp.comboIdx = 0; }
        const entry = Object.assign({}, wp.lastPose);
        let dur = mv.duration;
        if (!wasActive) {
            const bEntry = new THREE.Vector3(entry.bladeR, entry.bladeU, entry.bladeF).normalize();
            const bWind = new THREE.Vector3(mv.blade[1][1], mv.blade[1][2], mv.blade[1][3]).normalize();
            if (bEntry.dot(bWind) < 0.25) dur += (cat === 'greatsword' ? 0.12 : 0.08);
            wp.bladeAngVel.multiplyScalar(0.25);
        } else {
            wp.bladeAngVel.multiplyScalar(0.50);
        }
        wp.active = true; wp.moveKey = moveKey; wp.t = 0; wp.dur = dur;
        wp.fromIdle = !wasActive; wp.entry = entry; wp.wEntry = 1.0; wp.wRec = 0.0; wp.uCur = 0.0;
        wp.bufferedMove = null; wp.bufferedIdx = null;
        wp.hitStopFired = false; wp.hitStopDurPending = 0; wp.slamImpactFired = false; wp.stepFired = false;
        wp.guardActive = false;
        const c = state.combo;
        c.active = true; c.kind = 'weighted_' + cat; c.time = 0; c.duration = dur;
        c.step = Math.min(3, (wp.comboIdx || 0) + 1);
        c.swingDir = -(c.swingDir || 1); c.queuedNext = false; c.baseYaw = state.yaw;
        c.hitDamage = mv.damage || (cat === 'greatsword' ? 56 : 40);
        c.phase = mv.label || 'SLASH'; c.stanceBlend = 1.0; c.stanceTimer = 1.6;
        c.impactTriggered = false; c.impactTimer = 0; c.trailActive = false;
        return mv;
    }
    snapWeaponStanceBlend(getActiveStanceDef());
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
        setHuntsmanWraithOnRun(val) { return huntsmanRig ? huntsmanRig.setWraithOnRun(val) : false; },
        setHuntsmanCoreSkel(v) { return huntsmanRig ? huntsmanRig.setCoreSkeletonVisible(v) : null; },
        triggerHuntsmanSlam() { return huntsmanRig ? huntsmanRig.triggerSlam() : false; },
        triggerHuntsmanMapleAbility(abilityId = 'maple_beam', mOpts = {}) { return huntsmanRig ? huntsmanRig.triggerMapleAbility?.(abilityId, mOpts) : null; },
        triggerHuntsmanSpinJump(dur = 1.75) { return huntsmanRig ? huntsmanRig.triggerSpinJump(dur) : false; },
        triggerHuntsmanWraithSprint(dur = 2.2, preserveSurface = false) { return huntsmanRig ? huntsmanRig.triggerWraithSprint(dur, preserveSurface) : false; },
        triggerJump(dur = 1.75) {
            state.isJump = true;
            state.jumpTimer = Math.max(0.25, Number(dur) || 1.75);
            if (!state.glbTarget?.active && state.archetype === 'huntsman' && huntsmanRig) {
                return ctrl.triggerHuntsmanSpinJump(dur);
            }
            return ctrl.triggerStudioJump();
        },
        triggerStudioJump() {
            if (!state.glbTarget?.active && state.archetype === 'huntsman' && huntsmanRig) {
                return ctrl.triggerHuntsmanSpinJump(1.75);
            }
            if (tryWallJump(state)) return true;
            if (ctrl.tryParkour()) return true;
            if (state.grounded && (state.jumpPhase === 'NONE' || state.jumpPhase === 'LAND')) {
                state.jumpPhase = 'ANTIC';
                state.jumpTimerVal = 0;
                lFoot.settleActive = false;
                rFoot.settleActive = false;
                state.jumpWasStationary = Math.hypot(state.vel.x, state.vel.z) < 0.7;
                state.isJump = true;
                return true;
            }
            return false;
        },
        setSolverParams(p = {}) {
            Object.assign(state.solverParams, p);
            return state.solverParams;
        },
        resetSolverParams() {
            Object.assign(state.solverParams, STUDIO_SOLVER_DEFAULTS);
            return state.solverParams;
        },
        setGizmosVisible(vis) {
            state.gizmosOn = Boolean(vis);
            rig.setGizmosVisible?.(state.gizmosOn);
            return state.gizmosOn;
        },
        setLoomisRulerVisible(vis) {
            state.loomisRulerOn = Boolean(vis);
            rig.setLoomisRulerVisible?.(state.loomisRulerOn);
            return state.loomisRulerOn;
        },
        setParkourWalls(list) {
            state.parkourWalls = Array.isArray(list) ? list : [];
            state.wallMove = null; state.wallOut = null; state.wallPrev = null;
        },
        setResolveMoveXZ(fn) {
            state.resolveMoveXZ = typeof fn === 'function' ? fn : null;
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
            const rightV = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw)); // +X when facing +Z: her left
            const toB = barrier.z - state.pos.z;
            const crossDir = Math.sign(toB) || Math.sign(fwd.z) || 1;
            const exitZ = barrier.z + crossDir * ((barrier.halfD || 0.22) + 0.9);
            const exitX = kClamp(state.pos.x + fwd.x * 0.45, barrier.x - (barrier.halfW || 1.35) + 0.15, barrier.x + (barrier.halfW || 1.35) - 0.15);
            state.vault.active = true;
            state.vault.time = 0;
            // long enough to plant a hand, short enough to keep the running speed
            state.vault.duration = kClamp(Math.hypot(exitX - state.pos.x, exitZ - state.pos.z) / Math.max(3.0, state.vel.length() * 0.8), 0.6, 0.9);
            state.vault.startPos.copy(state.pos);
            state.vault.endPos.set(exitX, sampleHeight(exitX, exitZ), exitZ);
            state.vault.barrierTop = barrier.h || 0.58;
            state.vault.peakY = Math.max(0.2, (barrier.h || 0.58) - 0.65);
            state.vault.handPlantPos.set(
                kClamp(state.pos.x + rightV.x * 0.30, barrier.x - (barrier.halfW || 1.35) + 0.1, barrier.x + (barrier.halfW || 1.35) - 0.1),
                sampleHeight(state.pos.x, state.pos.z) + (barrier.h || 0.58) + 0.04,
                barrier.z - crossDir * (barrier.halfD || 0.22) * 0.4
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
            const wp = state.weaponPhysics;
            if (wp) {
                wp.active = false; wp.entry = null; wp.wEntry = 0; wp.wRec = 0; wp.uCur = 0;
                wp.comboChain = null; wp.comboIdx = 0; wp.bufferedMove = null; wp.bufferedIdx = null;
                wp._stanceExplicit = false;
                wp.bladeAngVel.set(0, 0, 0); wp.tipSpeed = 0;
                const stDef = getActiveStanceDef();
                if (stDef) snapWeaponStanceBlend(stDef);
            }
            updateStudioEquipmentVisibility(rig, state);
            ctrl.setGearSlots({});
        },
        getWeaponStances(wType = state.weaponType) {
            const cat = getWeaponCategoryForType(wType);
            return cat ? (WEAPON_IDLE_STANCES[cat] || []) : [];
        },
        getActiveWeaponStance() {
            return getActiveStanceDef();
        },
        setWeaponStance(stanceIdOrIdx) {
            const cat = getWeaponCategoryForType(state.weaponType);
            if (!cat) return null;
            const list = WEAPON_IDLE_STANCES[cat] || [];
            if (!list.length) return null;
            let idx = 0;
            if (typeof stanceIdOrIdx === 'number') {
                idx = ((stanceIdOrIdx % list.length) + list.length) % list.length;
            } else {
                const found = list.findIndex((s) => s.id === stanceIdOrIdx);
                idx = found >= 0 ? found : 0;
            }
            const wp = state.weaponPhysics;
            wp.enabled = true;
            wp.stanceIdx[cat] = idx;
            wp._stanceExplicit = true;
            wp.guardActive = false;
            if (cat === 'katana' && (state.oneHandCarryStyle === 'low_carry' || state.oneHandCarryStyle === 'back_stowed')) {
                state.oneHandCarryStyle = 'ready';
            }
            if (cat === 'greatsword' && state.twoHandCarryStyle === 'back_stowed') {
                state.twoHandCarryStyle = 'low_carry';
            }
            if (wp.active) {
                wp.active = false; wp.entry = null; wp.wEntry = 0; wp.wRec = 0;
                wp.comboChain = null; wp.comboIdx = 0; wp.bufferedMove = null; wp.bufferedIdx = null;
                state.combo.active = false; state.combo.trailActive = false;
            }
            return list[idx];
        },
        cycleWeaponStance(dir = 1) {
            const cat = getWeaponCategoryForType(state.weaponType);
            if (!cat) return null;
            const list = WEAPON_IDLE_STANCES[cat] || [];
            if (!list.length) return null;
            const cur = state.weaponPhysics.stanceIdx[cat] || 0;
            return ctrl.setWeaponStance((cur + dir + list.length) % list.length);
        },
        setWeaponGuard(enabled) {
            state.weaponPhysics.enabled = true;
            state.weaponPhysics.guardActive = Boolean(enabled);
            return state.weaponPhysics.guardActive;
        },
        setCombatStyleParams(p = {}) {
            const wp = state.weaponPhysics;
            wp.enabled = true;
            if (p.combatStyle !== undefined) wp.combatStyle = kClamp(Number(p.combatStyle), 0, 1);
            if (p.intent !== undefined) wp.intent = kClamp(Number(p.intent), 0, 1);
            if (p.idleExperience !== undefined) wp.idleExperience = kClamp(Number(p.idleExperience), 0, 1);
            if (p.combatGlideStab !== undefined) wp.combatGlideStab = kClamp(Number(p.combatGlideStab), 0, 1);
            return {
                combatStyle: wp.combatStyle,
                intent: wp.intent,
                idleExperience: wp.idleExperience,
                combatGlideStab: wp.combatGlideStab
            };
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
            if (cfg.kickScale !== undefined) {
                state.kickScale = cfg.kickScale;
                state.solverParams.heelKickScale = cfg.kickScale;
            }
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
        setBodyFrame(frame = 'standard', frameOpts = {}) {
            const nextFrame = frame === 'female' ? 'female' : 'standard';
            if (!rig) return nextFrame;
            const prevHitboxesVis = Boolean(rig._bodyHitboxesVisible);
            if (rig.twoHandWeaponRoot?.parent && rig.twoHandWeaponRoot.parent !== rig.root) rig.twoHandWeaponRoot.parent.remove(rig.twoHandWeaponRoot);
            if (rig.oneHandWeaponRoot?.parent && rig.oneHandWeaponRoot.parent !== rig.root) rig.oneHandWeaponRoot.parent.remove(rig.oneHandWeaponRoot);
            if (rig.offHandRoot?.parent && rig.offHandRoot.parent !== rig.root) rig.offHandRoot.parent.remove(rig.offHandRoot);
            const nextRig = buildStudioCharacterRig(THREE, {
                scene: opts.scene,
                existingRoot: rig.root,
                materials: rig.materials,
                palette: state.paletteId,
                bodyFrame: nextFrame,
                femaleStruct: frameOpts.femaleStruct || rig.femaleStruct || opts.femaleStruct,
                femaleShaderMode: frameOpts.femaleShaderMode || rig.femaleMaterials?.mode || opts.femaleShaderMode || 'carbonMode',
                femaleLoopsVisible: frameOpts.femaleLoopsVisible ?? rig._femaleLoopsVisible ?? false,
                showGizmos: state.gizmosOn,
                showShoulderExo: state.shoulderExo.visible
            });
            Object.keys(rig).forEach((k) => { if (k !== 'root') delete rig[k]; });
            Object.assign(rig, nextRig);
            state.bodyFrame = nextFrame;
            attachBodyPartHitboxMeshes(THREE, rig, { visible: prevHitboxesVis });
            if (prevHitboxesVis) syncBodyPartHitboxColors(rig, state.damage);
            rig.setLoomisRulerVisible?.(Boolean(state.loomisRulerOn));
            applyArmorPalette(rig, state.paletteId);
            applyKenshiGearSlots(rig, state);
            updateStudioEquipmentVisibility(rig, state);
            const km = getKM();
            state.effectiveHipRest = km.REST_HIP_HEIGHT;
            ctrl.snapTo(state.pos.x, state.pos.z, state.yaw);
            return nextFrame;
        },
        getBodyFrame() {
            return state.bodyFrame || rig?.bodyFrame || 'standard';
        },
        setFemaleStruct(partialStruct = {}) {
            if (!rig?.isFemaleMannequin || typeof rig.rebuildFemaleGeometry !== 'function') return null;
            const kmn = rig.rebuildFemaleGeometry(partialStruct);
            state.effectiveHipRest = kmn.REST_HIP_HEIGHT;
            if (rig.chest) rig.chest.userData.kinematicsMetrics = kmn;
            if (rig.leftShoulderExo?.root) rig.leftShoulderExo.root.position.set(kmn.SHOULDER_HALF_WIDTH, kmn.SHOULDER_Y_LOCAL, kmn.SHOULDER_Z_LOCAL || 0);
            if (rig.rightShoulderExo?.root) rig.rightShoulderExo.root.position.set(-kmn.SHOULDER_HALF_WIDTH, kmn.SHOULDER_Y_LOCAL, kmn.SHOULDER_Z_LOCAL || 0);
            return { ...rig.femaleStruct };
        },
        getFemaleStruct() {
            return rig?.femaleStruct ? { ...rig.femaleStruct } : null;
        },
        setFemaleShaderMode(mode = 'carbonMode') {
            if (!rig?.isFemaleMannequin || typeof rig.setFemaleShaderMode !== 'function') return null;
            const res = rig.setFemaleShaderMode(mode);
            applyArmorPalette(rig, state.paletteId);
            return res;
        },
        setFemaleWireLoopsVisible(vis) {
            return rig?.setFemaleWireLoopsVisible ? rig.setFemaleWireLoopsVisible(vis) : false;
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
        setAutoRemesh(enabled = true, params = null) {
            if (!rig) return null;
            rig._autoRemesh = Boolean(enabled);
            if (params) rig._remeshOpts = { ...(rig._remeshOpts || {}), enabled: rig._autoRemesh, params };
            else rig._remeshOpts = { ...(rig._remeshOpts || {}), enabled: rig._autoRemesh };
            return remeshRigToTextures(rig, rig._remeshOpts);
        },
        remeshToTextures(opts = {}) {
            if (!rig) return null;
            rig._remeshOpts = opts;
            return remeshRigToTextures(rig, opts);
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
        setBiomechConfig(cfg = {}) {
            Object.assign(state.biomech.config, cfg);
            return state.biomech.config;
        },
        setAutoBlock(enabled) {
            state.autoBlockEnabled = Boolean(enabled);
            if (!state.autoBlockEnabled) {
                state.autoBlockGuard.active = false;
                state.autoBlockThreat = null;
            }
            return state.autoBlockEnabled;
        },
        setAutoBlockThreat(threat = null) {
            state.autoBlockThreat = threat || null;
            return state.autoBlockThreat;
        },
        toggleAutoBlock() {
            return ctrl.setAutoBlock(!state.autoBlockEnabled);
        },
        getAutoBlock() {
            return Boolean(state.autoBlockEnabled);
        },
        setMeleeDefenseSkill(val = 45) {
            state.meleeDef = kClamp(Number(val) || 0, 0, 200);
            return state.meleeDef;
        },
        getMeleeDefenseSkill() {
            return state.meleeDef ?? 45;
        },
        setGuardHold(enabled) {
            state.guardHold = Boolean(enabled);
            return state.guardHold;
        },
        setShoulderExoVisible(enabled) {
            state.shoulderExo.visible = Boolean(enabled);
            if (rig.leftShoulderExo?.root) rig.leftShoulderExo.root.visible = state.shoulderExo.visible;
            if (rig.rightShoulderExo?.root) rig.rightShoulderExo.root.visible = state.shoulderExo.visible;
            return state.shoulderExo.visible;
        },
        setShoulderExoMode(mode = 'scissor') {
            state.shoulderExo.mode = mode === 'topring' ? 'topring' : 'scissor';
            return state.shoulderExo.mode;
        },
        setScapulaRhythm(scale = 1.0) {
            state.shoulderExo.rhythmScale = kClamp(Number(scale) ?? 1.0, 0, 1.5);
            return state.shoulderExo.rhythmScale;
        },
        getShoulderExoState() {
            return {
                visible: state.shoulderExo.visible,
                mode: state.shoulderExo.mode,
                rhythmScale: state.shoulderExo.rhythmScale,
                resL: state.shoulderExo.resL,
                resR: state.shoulderExo.resR
            };
        },
        triggerAutoBlockGuard(attackKind = 'slash', incomingRelY = 1.15) {
            const gz = computeAutoBlockGuardZone(attackKind, incomingRelY, state.meleeDef ?? 45);
            state.autoBlockGuard.active = true;
            state.autoBlockGuard.timer = state.autoBlockGuard.duration;
            state.autoBlockGuard.zone = gz.zone;
            state.autoBlockGuard.zoneKind = attackKind;
            state.autoBlockGuard.guardOffsetY = gz.guardOffsetY;
            state.autoBlockGuard.guardPitch = gz.guardPitch;
            state.autoBlockGuard.guardRoll = gz.guardRoll;
            state.autoBlockGuard.torsoTurnRad = gz.torsoTurnRad ?? 0.28;
            state.autoBlockGuard.pelvisDrop = gz.pelvisDrop ?? 0.07;
            state.autoBlockGuard.braceRecoil = gz.braceRecoil ?? 0.08;
            ctrl.triggerParryDeflect(9.5, -1);
            return gz;
        },
        setWeightProfile(profKey = 'heavy') {
            const prof = BIOMECH_WEIGHT_PROFILES[profKey] || BIOMECH_WEIGHT_PROFILES.heavy;
            state.biomech.config.weightProfile = prof.id;
            state.biomech.config.heavyWeight = prof.heavyCurve;
            state.biomech.config.inertiaScale = prof.inertia;
            return prof;
        },
        triggerBiomechAttack(attackKey = 'vh01_vertical_advance', optsAtk = {}) {
            const key = BIOMECH_ATTACK_LIBRARY[attackKey] ? attackKey : 'vh01_vertical_advance';
            const atk = BIOMECH_ATTACK_LIBRARY[key];
            const cls = BIOMECH_WEAPON_CLASSES[atk.weaponClass] || BIOMECH_WEAPON_CLASSES.sword2h;
            if (optsAtk.autoSwitchWeapon !== false && cls.weaponType && state.weaponType !== cls.weaponType) {
                ctrl.setWeapon(cls.weaponType);
            }
            const prof = BIOMECH_WEIGHT_PROFILES[state.biomech.config.weightProfile] || BIOMECH_WEIGHT_PROFILES.heavy;
            const dur = getBiomechEffectiveDuration(key, prof.id) / Math.max(0.25, prof.speed);
            cancelConflictingAttacks('biomech');
            state.biomech.active = true;
            state.biomech.attackKey = key;
            state.biomech.time = 0;
            state.biomech.duration = dur;
            state.biomech.uRaw = 0;
            state.biomech.isActiveWindow = false;
            state.biomech.multiHitResetDone = false;
            state.biomech.phase = 'TELEGRAPH';
            state.biomech.kind = atk.kind;
            state.biomech.prevCombinedYaw = 0;
            state.biomech.prevTipWorld = null;
            return { key, atk, duration: dur, frameData: getBiomechFrameData(key, prof.id, prof.speed) };
        },
        triggerParryDeflect(impulse = 9.5, dirSign = -1) {
            const force = Number(state.biomech.config.clashForce ?? 1.0);
            state.biomech.spring.parryVel = (state.biomech.spring.parryVel || 0) + dirSign * impulse * force;
            state.biomech.spring.bladeLagVel = (state.biomech.spring.bladeLagVel || 0) + dirSign * impulse * 0.45 * force;
            return state.biomech.spring;
        },
        triggerRangedRecoil(impulse = 1.65) {
            const sc = Number(state.biomech.config.recoilScale ?? 1.0);
            state.biomech.recoilVel += impulse * sc;
            return state.biomech.recoilOffset;
        },
        getBiomechState() {
            const bm = state.biomech;
            const prof = BIOMECH_WEIGHT_PROFILES[bm.config.weightProfile] || BIOMECH_WEIGHT_PROFILES.heavy;
            return {
                active: bm.active,
                attackKey: bm.attackKey,
                phase: bm.phase,
                kind: bm.kind,
                uRaw: bm.uRaw,
                isActiveWindow: bm.isActiveWindow,
                tipSpeed: bm.tipSpeed,
                tipLeadScore: bm.tipLeadScore,
                parryOffset: bm.spring.parryOffset,
                bladeLagAngle: bm.spring.bladeLagAngle,
                config: { ...bm.config },
                frameData: getBiomechFrameData(bm.attackKey, prof.id, prof.speed)
            };
        },
        triggerMagicCast(moveIdOrSpell = 'rune_tracing_linear', mOpts = {}) {
            const resolvedId = MAGIC_POSE_CATALOG[moveIdOrSpell] ? moveIdOrSpell : getMagicAnimForSpell(moveIdOrSpell);
            const def = MAGIC_POSE_CATALOG[resolvedId] || MAGIC_POSE_CATALOG.rune_tracing_linear;
            const mg = state.magic;
            state.combo.active = false;
            state.combo.trailActive = false;
            state.biomech.active = false;
            if (state.weaponPhysics) {
                state.weaponPhysics.active = false;
                state.weaponPhysics.guardActive = false;
            }
            mg.active = true;
            mg.moveId = def.id;
            mg.time = 0;
            mg.duration = Math.max(0.25, Number(mOpts.duration ?? def.duration));
            mg.loop = mOpts.loop !== undefined ? Boolean(mOpts.loop) : Boolean(def.loopDefault);
            mg.u = 0;
            mg.holdTimer = Math.max(0, Number(mOpts.holdDuration ?? 0));
            mg.lastEvent = null;
            mg.firedEvents = {};
            if (mOpts.tremorIntensity !== undefined) mg.tremorIntensity = kClamp(Number(mOpts.tremorIntensity) || 1.0, 0, 2.0);
            mg.pose = evalMagicPoseState(mg.moveId, 0, mg.clock, { tremorIntensity: mg.tremorIntensity });
            mg.scalarScale = mg.pose.scalarScale ?? 1.0;
            mg.voidInversion = Math.max(mg.pose.voidInversion ?? 0, mg.manualVoidInversion || 0);
            updateStudioEquipmentVisibility(rig, state);
            return { moveId: mg.moveId, def, duration: mg.duration, loop: mg.loop };
        },
        stopMagicCast() {
            const mg = state.magic;
            mg.active = false;
            mg.time = 0;
            mg.u = 0;
            mg.holdTimer = 0;
            mg.pose = null;
            mg.scalarScale = 1.0;
            mg.voidInversion = mg.manualVoidInversion || 0;
            rig.root.scale.set(1, 1, 1);
            rig.root.position.set(0, 0, 0);
            updateStudioEquipmentVisibility(rig, state);
            return true;
        },
        setMagicLoop(moveId = null, loop = true) {
            if (moveId) return ctrl.triggerMagicCast(moveId, { loop: Boolean(loop) });
            state.magic.loop = Boolean(loop);
            return state.magic.loop;
        },
        setMagicTremor(active = true, intensity = 1.0) {
            state.magic.tremorActive = Boolean(active);
            state.magic.tremorIntensity = kClamp(Number(intensity) ?? 1.0, 0, 2.0);
            return { active: state.magic.tremorActive, intensity: state.magic.tremorIntensity };
        },
        setVoidInversion(weight = 0) {
            state.magic.manualVoidInversion = kClamp(Number(weight) || 0, 0, 1);
            if (!state.magic.active) state.magic.voidInversion = state.magic.manualVoidInversion;
            return state.magic.manualVoidInversion;
        },
        getMagicState() {
            const mg = state.magic;
            return {
                active: Boolean(mg.active),
                moveId: mg.moveId,
                u: mg.u,
                duration: mg.duration,
                loop: mg.loop,
                scalarScale: mg.scalarScale,
                voidInversion: mg.voidInversion,
                tremorActive: Boolean(mg.tremorActive || mg.pose?.tremorActive),
                lastEvent: mg.lastEvent,
                phaseLabel: mg.pose?.phaseLabel || 'IDLE'
            };
        },
        getMagicMoveCatalog() {
            return Object.values(MAGIC_POSE_CATALOG);
        },
        setCrawling(enabled = false) {
            state.crawling = Boolean(enabled);
            if (state.crawling) {
                state.crouchEnabled = false;
                if (state.carry.active) ctrl.setCarryMode('none');
            }
            updateStudioEquipmentVisibility(rig, state);
            return state.crawling;
        },
        setLocomotionPostureStyle(style = 'classic') {
            state.locomotionPostureStyle = style === 'anime' ? 'anime' : 'classic';
            return state.locomotionPostureStyle;
        },
        setCanonicalMotionMode(enabled = true) {
            state.canonicalMotionMode = Boolean(enabled);
            state.locomotionPostureStyle = state.canonicalMotionMode ? 'anime' : 'classic';
            if (state.canonicalMotionMode && state.combo?.active) {
                state.combo.active = false;
                state.combo.trailActive = false;
            }
            if (state.canonicalMotionMode && state.weaponPhysics?.active) {
                state.weaponPhysics.active = false;
            }
            return state.canonicalMotionMode;
        },
        isCanonicalMotionMode() {
            return Boolean(state.canonicalMotionMode);
        },
        getMasterMotionConfig() {
            return {
                canonicalMotionMode: Boolean(state.canonicalMotionMode),
                locomotionPostureStyle: state.locomotionPostureStyle,
                masterKeyframeSheets: MASTER_KEYFRAME_SHEETS,
                disabledRelics: state.canonicalMotionMode ? Object.keys(CONFLICTING_RELIC_ANIMS) : []
            };
        },
        setCarryMode(mode = 'none', cOpts = {}) {
            const norm = (mode === 'object_front' || mode === 'body_shoulder') ? mode : 'none';
            const cr = state.carry;
            if (norm === 'none') {
                cr.mode = 'none'; cr.active = false; cr.pickupTimer = 0; cr.evalPose = null;
            } else {
                const changed = cr.mode !== norm || !cr.active;
                cr.mode = norm;
                cr.active = true;
                cr.showDebugProp = cOpts.showDebugProp !== undefined ? Boolean(cOpts.showDebugProp) : true;
                if (changed) {
                    cr.pickupTimer = cOpts.skipPickup ? cr.pickupDur : 0;
                    state.crawling = false;
                    state.combo.active = false;
                    if (state.weaponPhysics) state.weaponPhysics.active = false;
                }
            }
            updateStudioEquipmentVisibility(rig, state);
            return { mode: cr.mode, active: cr.active };
        },
        triggerPickup() {
            if (state.pickup?.active || state.parkour.active || state.dodge.active || !state.grounded) return false;
            state.crouchEnabled = false; state.combo.active = false;
            state.pickup = { active: true, time: 0 };
            return true;
        },
        triggerDodgeRoll(yawOverride = null, rollDist = 3.15) {
            const res = ctrl.triggerDodge(0, 'roll', false);
            if (res === 'roll') {
                state.dodge.rollDist = Number(rollDist) || 3.15;
                state.dodge.rollYaw = (yawOverride !== null && yawOverride !== undefined) ? Number(yawOverride) : state.yaw;
            }
            return res;
        },
        triggerActionAttack(moveId = 'heavy_overhead_cleave', aOpts = {}) {
            const def = ACTION_ATTACK_CATALOG[moveId] || ACTION_ATTACK_CATALOG.heavy_overhead_cleave;
            const aa = state.actionAttack;
            if (aOpts.autoSwitchWeapon !== false && def.weaponType && state.weaponType !== def.weaponType) {
                ctrl.setWeapon(def.weaponType);
            }
            if (aOpts.autoSwitchWeapon !== false && def.offHandType && state.offHandType !== def.offHandType) {
                ctrl.setOffHand(def.offHandType);
            }
            cancelConflictingAttacks('actionAttack');
            aa.active = true;
            aa.moveId = def.id;
            aa.time = 0;
            aa.duration = Math.max(0.25, Number(aOpts.duration ?? def.duration));
            aa.u = 0;
            aa.lastEvent = null;
            aa.firedEvents = {};
            aa.pose = evalActionAttackPose(def.id, 0);
            state.combo.kind = def.id;
            state.combo.duration = aa.duration;
            state.combo.hitDamage = def.damage || 56;
            state.combo.swingDir = -(state.combo.swingDir || 1);
            state.combo.step = 1;
            state.combo.phase = def.id;
            updateStudioEquipmentVisibility(rig, state);
            return { moveId: aa.moveId, def, duration: aa.duration };
        },
        stopActionAttack() {
            const aa = state.actionAttack;
            aa.active = false; aa.time = 0; aa.u = 0; aa.pose = null;
            updateStudioEquipmentVisibility(rig, state);
            return true;
        },
        getActionState() {
            return {
                canonicalMotionMode: Boolean(state.canonicalMotionMode),
                crawling: Boolean(state.crawling),
                carryMode: state.carry.mode,
                carryActive: Boolean(state.carry.active),
                locomotionPostureStyle: state.locomotionPostureStyle,
                wallRunActive: Boolean(state.wallRun.active),
                dodgeIFramesActive: Boolean(state.dodge.active && state.dodge.iFramesActive),
                actionAttack: { active: Boolean(state.actionAttack.active), moveId: state.actionAttack.moveId, u: state.actionAttack.u, phase: state.actionAttack.pose?.phaseLabel || 'IDLE' }
            };
        },
        attachGlbModel(gltf, savedMeta = null) {
            if (!state.glbTarget) state.glbTarget = createGlbRetargetState(THREE);
            if (state.glbTarget.root && opts.scene && state.glbTarget.root.parent !== opts.scene) opts.scene.add(state.glbTarget.root);
            const map = attachGltfToRetargetState(THREE, state.glbTarget, gltf, savedMeta);
            if (savedMeta?.weaponOffset) Object.assign(state.weaponOffset, savedMeta.weaponOffset);
            if (savedMeta?.offhandOffset) Object.assign(state.offhandOffset, savedMeta.offhandOffset);
            rig.pelvis.visible = false;
            [rig.lHip, rig.lShin, rig.lFoot, rig.rHip, rig.rShin, rig.rFoot].forEach((n) => { if (n) n.visible = false; });
            if (quadRig) quadRig.root.visible = false;
            return map;
        },
        clearGlbModel() {
            if (state.glbTarget) clearGlbRetargetState(state.glbTarget);
            rig.pelvis.visible = true;
            [rig.lHip, rig.lShin, rig.lFoot, rig.rHip, rig.rShin, rig.rFoot].forEach((n) => { if (n) n.visible = true; });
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
            state.posY = y;
            state.vel.set(0, 0, 0);
            state.vy = 0;
            state.grounded = true;
            state.jumpPhase = 'NONE';
            state.yaw = yaw;
            const kmSnap = getKM();
            snapFootState(lFoot, x + r.x * kmSnap.HIP_HALF_WIDTH, y, z + r.z * kmSnap.HIP_HALF_WIDTH, yaw);
            snapFootState(rFoot, x - r.x * kmSnap.HIP_HALF_WIDTH, y, z - r.z * kmSnap.HIP_HALF_WIDTH, yaw);
        },
        consumeSlashEvent() {
            const ev = state.combo.slashTriggerPending || null;
            state.combo.slashTriggerPending = null;
            return ev;
        },
        triggerAction(forceMove = null) {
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
            const isSpecialArch = !state.glbTarget?.active && (state.archetype === 'huntsman' || state.archetype === 'winged_valkyrie');

            // Master Keyframe + Rebooted Relic Hybrid Routing
            if (state.canonicalMotionMode && !forceMove && !isQuad && !isSpecialArch) {
                const isShieldOff = state.offHandType === 'shield';
                const isDaggerDual = state.weaponType === 'dagger_1h' || state.offHandType === 'dagger';
                const isHeavy2H = state.weaponType === 'sword_2h' || state.weaponType === 'axe_2h' || state.weaponType === 'warhammer_2h';
                const isSpearWpn = state.weaponType === 'spear';
                const isBowWpn = state.weaponType === 'bow' || state.weaponType === 'recurve_bow';
                const hasExplicitStanceOpener = Boolean(state.weaponPhysics?._stanceExplicit && isWeightedWeaponActive());
                let masterMove = null;
                if (isShieldOff) masterMove = 'shield_bash_riposte';
                else if (isDaggerDual) masterMove = 'dual_daggers_cross';
                else if (isSpearWpn) masterMove = 'spear_piston_thrust';
                else if (isHeavy2H && !hasExplicitStanceOpener) masterMove = (c.swingDir > 0) ? 'heavy_overhead_cleave' : 'heavy_horizontal_sweep';
                else if (isBowWpn) masterMove = 'recurve_bow_archery';

                if (masterMove) {
                    if (state.actionAttack.active) {
                        if (state.actionAttack.u >= 0.44 && (isHeavy2H || !state.actionAttack._chainedOnce)) {
                            if (isHeavy2H) {
                                // two cuts, one each way, then the finisher
                                if ((state.chainCuts || 1) < 2) {
                                    state.chainCuts = 2;
                                    const other = state.actionAttack.moveId === 'heavy_overhead_cleave' ? 'heavy_horizontal_sweep' : 'heavy_overhead_cleave';
                                    return ctrl.triggerActionAttack(other, { autoSwitchWeapon: false }).moveId;
                                }
                                state.chainCuts = 0;
                                // Rebooted Relic Step 3 Finisher: diving_slam / juicy_hammer slam!
                                ctrl.stopActionAttack();
                                if (isWeightedWeaponActive()) {
                                    state.weaponPhysics.comboChain = ['diving_slam'];
                                    state.weaponPhysics.comboIdx = 0;
                                    launchWeightedCombatMove('diving_slam', true);
                                    return state.combo.kind;
                                }
                                c.active = true; c.time = 0; c.step = 3; c.kind = 'juicy_hammer';
                                c.duration = JUICY_WEAPON_ANIMS.profiles.juicy_hammer.duration;
                                c.hitDamage = JUICY_WEAPON_ANIMS.profiles.juicy_hammer.damage;
                                c.phase = 'windup'; c.queuedNext = false; c.impactTriggered = false;
                                return c.kind;
                            }
                            if (isSpearWpn || isDaggerDual || isShieldOff) {
                                // Rebooted Relic Step 2 Follow-Up after Master Keyframe Step 1!
                                ctrl.stopActionAttack();
                                c.active = true; c.time = 0; c.step = 2; c.queuedNext = false; c.baseYaw = state.yaw;
                                c.swingDir = -(c.swingDir || 1); c.pose = null;
                                c.kind = isSpearWpn ? 'juicy_spear' : 'juicy_sword';
                                const prof = JUICY_WEAPON_ANIMS.profiles[c.kind];
                                c.duration = isSpearWpn ? prof.duration : prof.chain2Duration;
                                c.hitDamage = isSpearWpn ? prof.damage : prof.chain2Damage;
                                c.phase = isSpearWpn ? 'thrust' : '2/3_rising_crosscut';
                                c.stanceBlend = 1.0; c.stanceTimer = 1.6; c.impactTriggered = false; c.impactTimer = 0;
                                return c.kind;
                            }
                        }
                        return false;
                    }
                    if ((c.recoveryTimer || 0) > 0) return false;
                    state.crouchEnabled = false;
                    const resAA = ctrl.triggerActionAttack(masterMove, { autoSwitchWeapon: false });
                    state.actionAttack._chainedOnce = false; state.chainCuts = 1;
                    return resAA.moveId;
                }
            }

            if (isWeightedWeaponActive() || forceMove) {
                const wp = state.weaponPhysics;
                if (forceMove) wp.enabled = true;
                if (!c.active && wp.active) {
                    wp.active = false; wp.entry = null; wp.wEntry = 0; wp.wRec = 0;
                    wp.comboChain = null; wp.comboIdx = 0; wp.bufferedMove = null; wp.bufferedIdx = null;
                }
                const cat = getWeaponCategoryForType(state.weaponType);
                if (forceMove) {
                    state.crouchEnabled = false;
                    launchWeightedCombatMove(forceMove, false);
                    return state.combo.kind;
                }
                if (wp.active) {
                    const mv = getMoveDef(cat, wp.moveKey);
                    if (wp.comboChain && wp.comboChain.length > 0 && !wp.bufferedMove && wp.t >= Math.max(0.12, wp.dur * 0.25)) {
                        const nextIdx = (wp.comboIdx + 1) % wp.comboChain.length;
                        wp.bufferedMove = wp.comboChain[nextIdx];
                        wp.bufferedIdx = nextIdx;
                        c.queuedNext = true;
                        return c.kind;
                    }
                    return false;
                }
                if ((c.recoveryTimer || 0) > 0) return false;
                state.crouchEnabled = false;
                const activeSt = getActiveStanceDef();
                const openers = STANCE_OPENERS[cat];
                if (activeSt && openers && openers[activeSt.id]) {
                    const openerKey = 'opener:' + activeSt.id;
                    wp.comboChain = [openerKey, ...openers[activeSt.id].chain];
                    wp.comboIdx = 0;
                    launchWeightedCombatMove(openerKey, true);
                } else {
                    wp.comboChain = ['slash1', 'slash2', 'slash3', 'diving_slam'];
                    wp.comboIdx = 0;
                    launchWeightedCombatMove('slash1', true);
                }
                return c.kind;
            }

            if (c.active) {
                if (!isQuad && (c.kind === 'juicy_batto' || c.kind === 'juicy_sword' || c.kind === 'juicy_unarmed') && c.step < 3 && !c.queuedNext && c.time >= Math.max(0.14, c.duration * 0.26)) {
                    c.queuedNext = true;
                    return c.kind;
                }
                return false;
            }
            if ((c.recoveryTimer || 0) > 0) return false;
            state.crouchEnabled = false;
            cancelConflictingAttacks('combo');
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
            const useMasterBack = state.canonicalMotionMode && forceKind === 'auto' && Boolean(holdingBack);
            const useMasterRoll = state.canonicalMotionMode && forceKind === 'auto' && !holdingBack;
            const isRoll = forceKind === 'roll' || useMasterRoll;
            const isBack = !isRoll && (forceKind === 'back' || useMasterBack || (forceKind === 'auto' && holdingBack));
            const dir = preferredDir !== 0 ? preferredDir : (dg.dir === 1 ? -1 : 1);
            dg.kind = isRoll ? 'roll' : (isBack ? 'back' : 'side');
            dg.dir = dir; dg.active = true; dg.phase = isRoll ? 'anticipation' : (isBack ? 'coil' : 'drop');
            dg.time = 0; dg.duration = isRoll ? 0.95 : (isBack ? 1.12 : 1.15);
            dg.baseYaw = state.yaw;
            dg.rollYaw = isRoll
                ? (holdingBack ? kNormalizeAngle(state.yaw + Math.PI) : (preferredDir !== 0 ? kNormalizeAngle(state.yaw + preferredDir * Math.PI * 0.5) : state.yaw))
                : state.yaw;
            dg.rollDist = Number(dg.rollDist ?? 3.15);
            dg.swirlAlpha = 0;
            dg.iFramesActive = false; dg.vulnerableRecovery = false;
            dg.startPos.set(state.pos.x, 0, state.pos.z);
            dg.anchorFootStart.copy(lFoot.worldPos || lFoot.pos); dg.leadFootStart.copy(rFoot.worldPos || rFoot.pos);
            lFoot.settleActive = false; rFoot.settleActive = false;
            lFoot.settleGoalXZ = null; rFoot.settleGoalXZ = null;
            return dg.kind;
        },
        // One key: look ahead and take whatever the obstacle calls for. Returns the move, or null.
        tryParkour(topAt = state.topAt) {
            if (!topAt || state.vault.active || state.dodge.active || state.parkour.active || !state.grounded || state.isMounted) return null;
            const speed = Math.hypot(state.vel.x, state.vel.z);
            const spot = probeObstacle(topAt, state.pos.x, state.pos.z, state.yaw, state.posY, kClamp(speed * 0.34, 1.2, 2.2));
            if (!spot || spot.move === 'tall') return null;
            if (spot.move === 'climb') return ctrl.triggerParkour(true, spot) ? 'climb' : null;
            const vt = state.vault, fx = Math.sin(spot.yaw), fz = Math.cos(spot.yaw);
            const travel = spot.dist + spot.depth + 0.85;
            const endX = state.pos.x + fx * travel, endZ = state.pos.z + fz * travel;
            // both ends are on the ground she starts from; a far side that is much higher is not a vault
            if (topAt(endX, endZ) - state.posY > 0.55) return ctrl.triggerParkour(true, spot) ? 'climb' : null;
            state.yaw = spot.yaw; state.yawVel = 0;
            vt.active = true; vt.time = 0;
            vt.duration = kClamp(travel / Math.max(3.0, speed * 0.8), 0.6, 0.9);
            vt.startPos.set(state.pos.x, state.posY, state.pos.z);
            vt.endPos.set(endX, state.posY, endZ);
            vt.barrierTop = spot.height;
            vt.peakY = Math.max(0.2, spot.height - 0.65);
            const plant = spot.dist + Math.min(0.15, spot.depth * 0.4);
            vt.handPlantPos.set(state.pos.x + fx * plant + fz * 0.30, spot.topY + 0.04, state.pos.z + fz * plant - fx * 0.30);
            vt.exitSpeed = Math.max(speed, 2.0);
            return 'vault';
        },
        triggerParkour(fromSprintAuto = false, spot = null) {
            if (!spot && !fromSprintAuto && ctrl.tryParkour()) return true;
            const pk = state.parkour;
            if (pk.active) return false;
            state.crouchEnabled = false; state.combo.active = false; state.dodge.active = false; state.vault.active = false;
            pk.active = true; pk.phase = 'approach'; pk.time = 0;
            // without a probed spot this is the practice wall, which faces back down the Lab
            if (!spot) {
                const nearRunway = Math.abs(state.pos.x) <= 2.35 && state.pos.z >= pk.wallZ - 3.8 && state.pos.z <= pk.wallZ - 0.3;
                if (!nearRunway && !fromSprintAuto) {
                    const runUp = pk.wallZ - 3.0;
                    state.pos.set(0, 0, runUp); state.posY = sampleHeight(0, runUp); state.yaw = 0;
                }
            }
            const face = spot ? { x: spot.faceX, z: spot.faceZ, yaw: spot.yaw } : { x: kClamp(state.pos.x, -1.9, 1.9), z: pk.wallZ, yaw: 0 };
            pk.face = face;
            pk.top = spot ? spot.topY : pk.ledgeY;
            pk.startPos.set(state.pos.x, state.posY, state.pos.z); pk.startYaw = state.yaw;
            pk.entrySpeed = Math.hypot(state.vel.x, state.vel.z);
            // where she starts, seen from the wall: x to her left, z into the wall
            const dx = state.pos.x - face.x, dz = state.pos.z - face.z, c = Math.cos(face.yaw), n = Math.sin(face.yaw);
            pk.localStart = { x: dx * c - dz * n, z: dx * n + dz * c };
            const G = state.posY;
            pk.takeoffPos.set(0, G + KINEMATICS_CONSTANTS.REST_HIP_HEIGHT - 0.08, -1.05);
            pk.contactPos.set(0, G + 1.38, -0.52);
            pk.ledgePos.set(0, pk.top + KINEMATICS_CONSTANTS.REST_HIP_HEIGHT, 0.52);
            // standing too close, she steps back before going up
            pk.approachDur = pk.localStart.z > -0.9 ? 0.45 : kClamp((-1.05 - pk.localStart.z) / Math.max(3.4, pk.entrySpeed), 0.16, 0.6);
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
            state.damage.flashLimb = limbId;
            state.damage.flashTimer = 0.28;
            syncBodyPartHitboxColors(rig, state.damage, limbId);
            ctrl.syncEquipmentFromLimbs();
            return res;
        },
        setBodyHitboxesVisible(visible) {
            return setBodyHitboxesVisible(rig, visible, state.damage);
        },
        getBodyPartCapsules() {
            return extractRigBodyPartCapsules(THREE, rig, state.damage);
        },
        syncBodyHitboxColors() {
            syncBodyPartHitboxColors(rig, state.damage);
        },
        healAllLimbs() {
            const n = healAllLimbs(THREE, rig, state.damage);
            ctrl.syncEquipmentFromLimbs();
            return n;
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
    state.groundAt = sampleHeight; // the animated model reads this to set each foot down
    ctrl._internals = { sampleHeight, sampleNormal, WORLD_UP, LOCAL_RIGHT, LOCAL_FWD, solveAndApplyStudioLeg, getKM };

    function updateStudioFoot(foot, otherFoot, hipSocketXZ, hipWorld, velXZ, speed, yawVel, bodyYaw, charFwd, charRight, stepDuration, runBlend, crouchBlend, stoppingBlend, rootGroundY, gearInfo, dt) {
        const { inSwing, swingProgress, crouchRunBlend = 0 } = gearInfo;
        const sp = state.solverParams || STUDIO_SOLVER_DEFAULTS;
        if (foot.settleActive) {
            if (inSwing && stoppingBlend < 0.35) {
                foot.settleActive = false; foot.settleGoalXZ = null;
            } else {
                const SETTLE_DUR = 0.155;
                foot.settleTimer += dt;
                const t = kClamp(foot.settleTimer / SETTLE_DUR, 0, 1);
                const smoothT = t * t * t * (t * (t * 6 - 15) + 10);
                const neutralGoal = foot.settleGoalXZ || hipSocketXZ;
                const liveNeutral = resolveSafeFootTarget(THREE, hipSocketXZ, neutralGoal, rootGroundY, sampleHeight);
                foot.targetPos.lerp(liveNeutral, Math.min(1, dt * 24));
                const pos = new THREE.Vector3().lerpVectors(foot.startPos, foot.targetPos, smoothT);
                pos.y = Math.max(foot.startPos.y, foot.targetPos.y) + Math.sin(Math.PI * t) * 0.052;
                foot.worldPos.copy(pos);
                foot.pos.copy(pos);
                foot.footPitch = THREE.MathUtils.lerp(foot.startPitch || 0, 0.0, smoothT);
                foot.currentYaw = foot.plantedYaw + shortestAngleDiff(foot.plantedYaw, bodyYaw) * smoothT;
                foot.yaw = foot.currentYaw;
                foot.isStepping = t < 1.0;
                foot.lastSlipMm = 0;
                if (t >= 1.0) {
                    foot.settleActive = false; foot.isStepping = false; foot.settleGoalXZ = null;
                    foot.settleCooldown = 0.14;
                    foot.plantedPos.copy(liveNeutral);
                    foot.worldPos.copy(liveNeutral); foot.pos.copy(liveNeutral);
                    foot.targetPos.copy(liveNeutral);
                    foot.plantedYaw = bodyYaw; foot.currentYaw = bodyYaw; foot.yaw = bodyYaw;
                    foot.footPitch = 0;
                }
                return;
            }
        }
        if (inSwing) {
            if (!foot.isStepping) { foot.isStepping = true; foot.startPos.copy(foot.worldPos); }
            const kmFoot = getKM();
            const ideal = computeIdealStudioFootTarget(THREE, hipSocketXZ, velXZ, speed, yawVel, charFwd, charRight, foot.sideSign, stepDuration, runBlend, crouchBlend, stoppingBlend, rootGroundY, sampleHeight, sp, kmFoot);
            // Walking: aim at where the body will be at touchdown, so the foot can slow into
            // the ground and not chase a landing spot that keeps sliding forward. The trim
            // keeps that spot a natural stride ahead. Eased so stopping mid-step is gentle.
            const fresh = !(foot.swingSeen > 0 && swingProgress > foot.swingSeen);
            const rate = fresh ? 0 : (swingProgress - foot.swingSeen) / Math.max(1e-4, dt);
            foot.swingSeen = swingProgress;
            const walking = (1 - runBlend) * (1 - stoppingBlend) * (1 - crouchBlend);
            const remain = rate > 0.5 ? Math.min(0.5, (1 - swingProgress) / rate) : 0;
            const trim = 0.09 * kClamp(speed / KINEMATICS_CONSTANTS.WALK_SPEED, 0, 1);
            const wantX = (velXZ.x * remain - charFwd.x * trim) * walking;
            const wantZ = ((velXZ.z ?? velXZ.y) * remain - charFwd.z * trim) * walking;
            // steady walking moves the mark about 4 cm a frame; cap it so stopping mid-step can't yank the foot
            const most = fresh ? Infinity : 3 * dt;
            foot.leadX = (fresh ? 0 : foot.leadX || 0) + kClamp(wantX - (fresh ? 0 : foot.leadX || 0), -most, most);
            foot.leadZ = (fresh ? 0 : foot.leadZ || 0) + kClamp(wantZ - (fresh ? 0 : foot.leadZ || 0), -most, most);
            ideal.x += foot.leadX;
            ideal.z += foot.leadZ;
            foot.targetPos.lerp(ideal, Math.min(1, dt * 28));
            const evalRes = evaluateStudioFootSwingCurve(THREE, foot.startPos, foot.targetPos, hipWorld, charFwd, charRight, foot.sideSign, swingProgress, runBlend, stoppingBlend, speed, sp, crouchRunBlend, kmFoot);
            const swingPos = evalRes.pos;
            if (Math.abs(yawVel) > 0.35) {
                const distXZ = Math.hypot(swingPos.x - otherFoot.worldPos.x, swingPos.z - otherFoot.worldPos.z);
                if (distXZ < 0.145) swingPos.addScaledVector(charRight, foot.sideSign * (0.145 - distXZ) * 0.85);
            }
            const floorUnder = sampleHeight(swingPos.x, swingPos.z);
            if (swingPos.y < floorUnder) swingPos.y = floorUnder;
            // setting off joins a step part way and stopping rewinds one: let the foot travel, not snap
            if (runBlend < 0.5 && crouchBlend < 0.5) {
                const dx = swingPos.x - foot.worldPos.x, dz = swingPos.z - foot.worldPos.z, far = Math.hypot(dx, dz), most = (stoppingBlend > 0.02 ? 6 : 10.5) * dt;
                if (far > most) { swingPos.x = foot.worldPos.x + dx * most / far; swingPos.z = foot.worldPos.z + dz * most / far; }
            }
            foot.worldPos.copy(swingPos); foot.pos.copy(swingPos);
            foot.footPitch = evalRes.pitch;
            foot.currentYaw = foot.plantedYaw + shortestAngleDiff(foot.plantedYaw, bodyYaw) * THREE.MathUtils.smoothstep(swingProgress, 0.08, 0.92);
            foot.yaw = foot.currentYaw;
            foot.lastSlipMm = 0;
        } else {
            if (foot.isStepping) {
                foot.isStepping = false;
                const safeLand = resolveSafeFootTarget(THREE, hipSocketXZ, foot.worldPos, rootGroundY, sampleHeight);
                foot.plantedPos.copy(safeLand); foot.worldPos.copy(safeLand); foot.pos.copy(safeLand);
                foot.plantedYaw = bodyYaw; foot.currentYaw = bodyYaw; foot.yaw = bodyYaw;
            } else {
                const prevX = foot.worldPos.x, prevZ = foot.worldPos.z;
                foot.worldPos.copy(foot.plantedPos);
                foot.worldPos.y = sampleHeight(foot.worldPos.x, foot.worldPos.z);
                foot.pos.copy(foot.worldPos);
                foot.lastSlipMm = Math.hypot(foot.worldPos.x - prevX, foot.worldPos.z - prevZ) * 1000;
            }
            const gaitTrailWeight = kClamp((speed - 0.15) / 0.45, 0, 1);
            const relFwd = (foot.worldPos.x - hipWorld.x) * charFwd.x + (foot.worldPos.z - hipWorld.z) * charFwd.z;
            const trailFrac = kClamp(-relFwd / 0.28, 0, 1) * gaitTrailWeight;
            const peelAmp = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.28, 0.36, runBlend), 0.42, crouchRunBlend);
            const crouchHeel = crouchBlend * kClamp((-relFwd - 0.02) / 0.12, 0, 1) * 0.6 * (1 - gaitTrailWeight);
            foot.footPitch = THREE.MathUtils.lerp(foot.footPitch || 0, -trailFrac * peelAmp - crouchHeel, Math.min(1, dt * 20));
        }
    }

    function solveAndApplyStudioLeg(legRig, foot, hipWorld, charFwd, charRight, pelvisPosXZ, yawVel, thetaGear, dt) {
        if (!legRig) return;
        const km = getKM();
        const heelPeelLift = foot.footPitch < -0.02 ? Math.sin(-foot.footPitch) * 0.12 : 0;
        const ankleTarget = new THREE.Vector3(foot.worldPos.x, foot.worldPos.y + km.ANKLE_HEIGHT + heelPeelLift, foot.worldPos.z);
        const twistAmp = state.solverParams?.femurTwistMult ?? 1.0;
        const turnYawDelta = shortestAngleDiff(foot.currentYaw, state.yaw);
        const alphaFemur = (foot.sideSign * (-0.11 * Math.sin(thetaGear)) + 0.65 * turnYawDelta) * twistAmp;
        const alphaTibia = (foot.sideSign * (0.08 * Math.sin(thetaGear)) - 0.35 * turnYawDelta) * twistAmp;
        const turnFlare = Math.abs(yawVel) > 0.35 ? foot.sideSign * Math.min(0.18, Math.abs(yawVel) * 0.04) : 0;
        const footFwd = new THREE.Vector3(Math.sin(foot.currentYaw), 0, Math.cos(foot.currentYaw));
        const kneeFwd = charFwd.clone().lerp(footFwd, 0.35).normalize();
        const basePoleDir = kneeFwd.clone().addScaledVector(charRight, turnFlare).normalize();
        const legVoidInv = state.magic?.voidInversion || 0;
        const poleDir = legVoidInv > 0.001
            ? invertPoleVectorSafe(THREE, basePoleDir, new THREE.Vector3().subVectors(ankleTarget, hipWorld), legVoidInv, 0.16)
            : basePoleDir;
        let ik = solveTwoBoneIKStudio(THREE, hipWorld, ankleTarget, km.LEG_L1, km.LEG_L2, poleDir);
        if (Math.abs(yawVel) > 0.25) {
            const kneeSide = (ik.kneePos.x - pelvisPosXZ.x) * charRight.x + (ik.kneePos.z - pelvisPosXZ.z) * charRight.z;
            if (kneeSide * foot.sideSign < 0.062) {
                const extraOut = Math.min(0.65, (0.062 - kneeSide * foot.sideSign) * 4.5);
                ik = solveTwoBoneIKStudio(THREE, hipWorld, ankleTarget, km.LEG_L1, km.LEG_L2, poleDir.clone().addScaledVector(charRight, foot.sideSign * extraOut).normalize());
            }
        }
        const thighQuat = buildLimbWorldQuat(THREE, hipWorld, ik.kneePos, poleDir);
        const shinQuat = buildLimbWorldQuat(THREE, ik.kneePos, ik.actualAnkle, poleDir);
        const alphaSlerp = kClamp(dt * 38, 0.55, 1.0);
        legRig.hipGroup.position.copy(hipWorld); legRig.hipGroup.quaternion.slerp(thighQuat, alphaSlerp);
        legRig.shinGroup.position.copy(ik.kneePos); legRig.shinGroup.quaternion.slerp(shinQuat, alphaSlerp);
        if (legRig.upperCollar) legRig.upperCollar.rotation.y = alphaFemur * 1.4;
        if (legRig.lowerCollar) legRig.lowerCollar.rotation.y = alphaTibia * 1.6;
        const groundN = state.grounded ? sampleNormal(foot.worldPos.x, foot.worldPos.z) : new THREE.Vector3(0, 1, 0);
        const footPitchQ = new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, -foot.footPitch);
        const footYawQ = new THREE.Quaternion().setFromAxisAngle(WORLD_UP, foot.currentYaw);
        const tiltAxis = new THREE.Vector3(0, 1, 0).cross(groundN);
        const slopeQ = new THREE.Quaternion();
        if (tiltAxis.lengthSq() > 1e-6) {
            const tiltAngle = Math.acos(kClamp(groundN.y, -1, 1)) * (foot.isStepping ? 0.25 : 0.9);
            slopeQ.setFromAxisAngle(tiltAxis.normalize(), tiltAngle);
        }
        const footQuat = slopeQ.multiply(footYawQ).multiply(footPitchQ);
        legRig.footGroup.position.copy(ik.actualAnkle);
        legRig.footGroup.quaternion.slerp(footQuat, Math.min(1, alphaSlerp + 0.1));
        if (legRig.ring) {
            legRig.ring.position.set(foot.targetPos.x, foot.targetPos.y + 0.012, foot.targetPos.z);
            legRig.ring.scale.setScalar(foot.isStepping ? 1.15 : 0.95);
            legRig.ring.material.opacity = state.grounded ? (foot.isStepping ? 0.95 : 0.55) : 0.18;
        }
    }

    function advanceComboAndRoot(clampedDt, slerpAlpha, moveAlpha, { fwdInput = 0, rightInput = 0, turnInput = 0, cameraYaw = null, isRunning = false, analogMag = null, externalPos = null, externalYaw = null, externalY = null, externalGrounded = null, externalVy = null } = {}) {
        const preFwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
        const combo = state.combo;
        combo.trailActive = false; combo.justFiredBolt = false; combo.lastImpactPos = null; combo.lungeVel = 0;
        let comboYawTorque = 0, comboHipDrop = 0, comboTorsoPitch = 0, comboTorsoRoll = 0;

        const wp = state.weaponPhysics;
        const useWeighted = isWeightedWeaponActive();
        wp.idleClock += clampedDt;
        wp.hitStopDurPending = 0;

        const mg = state.magic;
        mg.clock += clampedDt;
        mg.lastEvent = null;
        if (mg.active) {
            mg.time += clampedDt;
            const dur = Math.max(0.25, mg.duration || 1.4);
            let u = mg.loop ? ((mg.time / dur) % 1.0) : kClamp(mg.time / dur, 0, 1);
            if (mg.loop && Math.floor(mg.time / dur) > Math.floor((mg.time - clampedDt) / dur)) {
                mg.firedEvents = {};
            }
            const mPose = evalMagicPoseState(mg.moveId, u, mg.clock, { tremorIntensity: mg.tremorIntensity });
            mg.pose = mPose;
            mg.u = u;
            mg.scalarScale = mPose.scalarScale ?? 1.0;
            mg.voidInversion = Math.max(mPose.voidInversion ?? 0, mg.manualVoidInversion || 0);
            if (mPose.eventTag && !mg.firedEvents[mPose.eventTag]) {
                mg.firedEvents[mPose.eventTag] = true;
                mg.lastEvent = mPose.eventTag;
            }
            comboTorsoPitch = mPose.torsoPitch || 0;
            comboYawTorque = mPose.torsoYaw || 0;
            comboHipDrop = (mPose.pelvisDrop || 0) - (mPose.pelvisHover || 0);
            if (!mg.loop && u >= 1.0) {
                if (mg.holdTimer > 0) {
                    mg.holdTimer = Math.max(0, mg.holdTimer - clampedDt);
                } else {
                    ctrl.stopMagicCast();
                }
            }
        } else {
            mg.scalarScale = 1.0;
            mg.voidInversion = mg.manualVoidInversion || 0;
        }

        const aa = state.actionAttack;
        aa.lastEvent = null;
        if (aa.active) {
            aa.time += weightedDt(clampedDt, aa.u || 0);
            const aaDur = Math.max(0.25, aa.duration || 1.0);
            const uAA = kClamp(aa.time / aaDur, 0, 1);
            // heavy cuts: gather slowly, cut in an instant, hold on the follow-through, then recover. Impact stays at 0.40.
            let poseU = uAA;
            if (/^heavy_(overhead|horizontal)/.test(aa.moveId)) {
                const keys = [[0, 0], [0.30, 0.23], [0.40, 0.41], [0.46, 0.53], [0.64, 0.61], [1, 1]];
                const n = Math.max(1, keys.findIndex((k) => k[0] >= uAA)), a = keys[n - 1], c = keys[n] || keys[keys.length - 1];
                poseU = a[1] + (c[1] - a[1]) * Math.min(1, (uAA - a[0]) / Math.max(1e-6, c[0] - a[0]));
            }
            aa.poseU = poseU;
            const aPose = evalActionAttackPose(aa.moveId, poseU);
            aa.pose = aPose;
            aa.u = uAA;
            if (aPose.eventTag && !aa.firedEvents[aPose.eventTag]) {
                aa.firedEvents[aPose.eventTag] = true;
                aa.lastEvent = aPose.eventTag;
                combo.impactTriggered = true;
                combo.impactTimer = 0.36;
                combo.hitDamage = ACTION_ATTACK_CATALOG[aa.moveId]?.damage || 56;
                combo.lastImpactPos = state.pos.clone().addScaledVector(preFwd, 1.15).add(new THREE.Vector3(0, 1.0, 0));
            }
            if (!combo._slashEmittedForMove && uAA >= 0.22 && aa.moveId !== 'recurve_bow_archery') {
                combo._slashEmittedForMove = true;
                emitUnifiedSlashEvent({
                    swingDir: combo.swingDir || 1,
                    swingDur: Math.max(0.20, aaDur * 0.36),
                    lingerDur: 0.20,
                    impactAt: 0.42,
                    arcRad: aa.moveId === 'heavy_horizontal_sweep' ? 2.1 : 1.55,
                    reach: aa.moveId === 'spear_piston_thrust' ? 1.25 : 1.15,
                    tilt: aa.moveId === 'heavy_overhead_cleave' ? 1.25 : 0.16,
                    isCrit: aa.moveId === 'heavy_overhead_cleave'
                });
            }
            comboTorsoPitch = aPose.torsoPitch || 0;
            comboYawTorque = aPose.torsoYaw || 0;
            comboHipDrop = aPose.pelvisDrop || 0;
            if (uAA >= 1.0) ctrl.stopActionAttack();
        }
        const duel = state.duelPose;
        if (duel) { comboTorsoPitch = duel.torsoPitch || 0; comboYawTorque = duel.torsoYaw || 0; comboHipDrop = -(duel.drop || 0) / 2; }   // this offset is signed (down is negative) and is applied twice
        const cr = state.carry;
        if (cr.active) {
            cr.pickupTimer = Math.min(cr.pickupDur, cr.pickupTimer + clampedDt);
            const pU = cr.pickupDur > 1e-4 ? kClamp(cr.pickupTimer / cr.pickupDur, 0, 1) : 1;
            const mvW = kClamp(state.vel.length() / 1.5, 0, 1);
            cr.evalPose = evalCarryLocomotion(cr.mode, state.stridePhase, mvW, pU);
        } else {
            cr.evalPose = null;
        }
        const wr = state.wallRun;
        wr.evalPose = wr.active ? evalWallRunCycle(state.stridePhase, wr.side, Math.abs(wr.tilt) || 0.436) : null;

        if (useWeighted && wp.active) {
            const cat = getWeaponCategoryForType(state.weaponType) || 'greatsword';
            let mv = getMoveDef(cat, wp.moveKey);
            wp.t += weightedDt(clampedDt, wp.uCur || 0);
            let u = kClamp(wp.t / Math.max(0.05, wp.dur), 0, 1);

            if (wp.bufferedMove && u >= mv.cancelAt) {
                const next = wp.bufferedMove;
                const nextIdx = wp.bufferedIdx;
                wp.bufferedMove = null;
                wp.bufferedIdx = null;
                if (wp.comboChain && typeof nextIdx === 'number') wp.comboIdx = nextIdx;
                mv = launchWeightedCombatMove(next, true);
                u = 0.0;
            }

            const activeSt = getActiveStanceDef();
            combo.time = wp.t;
            combo.duration = wp.dur;
            combo.phase = (wp.comboChain && wp.comboChain.length > 0)
                ? (mv.label + ' ' + ((wp.comboIdx || 0) + 1) + '/' + wp.comboChain.length)
                : mv.label;
            combo.hitDamage = mv.damage || combo.hitDamage;
            wp.uCur = u;
            const windupU = mv.windupU !== undefined ? mv.windupU : 0.26;
            const recoverStartU = mv.recoverStartU !== undefined ? mv.recoverStartU : 0.82;
            const entryEndU = wp.fromIdle ? Math.max(0.14, windupU * 0.88) : 0.16;
            wp.wEntry = 1.0 - THREE.MathUtils.smoothstep(u / Math.max(0.05, entryEndU), 0, 1);
            wp.wRec = activeSt ? THREE.MathUtils.smoothstep((u - recoverStartU) / Math.max(0.05, 1.0 - recoverStartU), 0, 1) : 0.0;
            wp.elbowLiftR = sampleHermiteTrack(mv.elLift, u);
            combo.trailActive = Boolean(mv.trailRange && u >= mv.trailRange[0] && u <= mv.trailRange[1]);
            if (combo.trailActive && !combo._slashEmittedForMove) {
                combo._slashEmittedForMove = true;
                emitUnifiedSlashEvent({
                    swingDir: combo.swingDir || 1,
                    swingDur: Math.max(0.20, wp.dur * ((mv.trailRange[1] - mv.trailRange[0]) * 0.95)),
                    lingerDur: 0.20,
                    impactAt: 0.42,
                    arcRad: mv.isSlam ? 1.9 : 1.62,
                    reach: cat === 'greatsword' ? 1.25 : 1.05,
                    tilt: mv.isSlam ? 1.20 : 0.16,
                    isCrit: Boolean(mv.isSlam || (wp.comboIdx || 0) >= 2)
                });
            }

            comboYawTorque = sampleHermiteTrack(mv.twist, u);
            comboTorsoPitch = sampleHermiteTrack(mv.pitch, u);
            comboHipDrop = -mv.drop * Math.sin(u * Math.PI);

            const stepTriggerU = wp.fromIdle ? (windupU * 0.62) : 0.08;
            if (!wp.stepFired && u > stepTriggerU && mv.stepDist > 0.05 && state.grounded && !externalPos) {
                wp.stepFired = true;
                const stepFoot = mv.stepFoot === 'R' ? rFoot : lFoot;
                const charRightPre = new THREE.Vector3(-Math.cos(state.yaw), 0, Math.sin(state.yaw));
                const rootAdv = mv.stepDist * 0.34;
                const nextPosX = state.pos.x + preFwd.x * rootAdv;
                const nextPosZ = state.pos.z + preFwd.z * rootAdv;
                if (state.resolveMoveXZ) {
                    const movedStep = state.resolveMoveXZ(state.pos.x, state.pos.z, nextPosX, nextPosZ, state.posY);
                    state.pos.x = movedStep.x; state.pos.z = movedStep.z;
                } else {
                    state.pos.x = nextPosX; state.pos.z = nextPosZ;
                }
                state.posY = sampleHeight(state.pos.x, state.pos.z);
                stepFoot.settleActive = true;
                stepFoot.settleTimer = 0;
                stepFoot.startPos.copy(stepFoot.worldPos);
                stepFoot.startPitch = stepFoot.footPitch || 0;
                const tgt = state.pos.clone()
                    .addScaledVector(charRightPre, stepFoot.sideSign * 0.16)
                    .addScaledVector(preFwd, mv.stepDist * 0.48);
                tgt.y = sampleHeight(tgt.x, tgt.z);
                stepFoot.targetPos.copy(tgt);
                stepFoot.plantedYaw = state.yaw;
            }

            const impactCheckU = mv.hitStopAt > 0 ? mv.hitStopAt : 0.48;
            if (!wp.hitStopFired && u >= impactCheckU) {
                wp.hitStopFired = true;
                if (mv.hitStopAt > 0 && mv.hitStopDur > 0) wp.hitStopDurPending = mv.hitStopDur;
                combo.impactTriggered = true;
                combo.impactTimer = 0.42;
                combo.lastImpactPos = wp.tipWorld.clone();
            }
            if (mv.isSlam && !wp.slamImpactFired && u >= 0.46) {
                wp.slamImpactFired = true;
            }

            if (u >= 1.0) {
                wp.active = false; wp.entry = null; wp.wEntry = 0; wp.wRec = 0;
                wp.comboChain = null; wp.comboIdx = 0; wp.bufferedMove = null; wp.bufferedIdx = null;
                combo.active = false; combo.phase = 'stance'; combo.step = 1; combo.queuedNext = false;
                combo.trailActive = false; combo.recoveryTimer = 0.12;
            }
        } else if (combo.active) {
            combo.time += weightedDt(clampedDt, combo.time / Math.max(0.05, combo.duration));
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
            if (combo.trailActive && !combo._slashEmittedForMove && combo.kind !== 'juicy_firearm' && combo.kind !== 'juicy_unarmed') {
                combo._slashEmittedForMove = true;
                emitUnifiedSlashEvent({
                    swingDir: combo.swingDir || 1,
                    swingDur: combo.step === 3 ? 0.34 : 0.25,
                    lingerDur: 0.18,
                    impactAt: 0.42,
                    arcRad: combo.step === 3 ? 2.45 : 1.60,
                    reach: combo.step === 3 ? 1.28 : 1.05,
                    tilt: combo.kind === 'juicy_hammer' ? 1.25 : 0.16,
                    isCrit: combo.step === 3 || combo.kind === 'juicy_batto'
                });
            }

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
                    combo._slashEmittedForMove = false;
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
        // with a gun in both hands, raising the guard is a shove with it: one per press
        const shove = state.shove || (state.shove = { active: false, time: 0, duration: 0.6, held: false, cool: 0, hit: false });
        const pressed = Boolean(state.guardHold || state.parry.active);
        shove.cool = Math.max(0, shove.cool - clampedDt);
        if (pressed && !shove.held && shove.cool <= 0 && /crossbow|rifle/.test(state.weaponType || '') && !state.swordIsSheathed && !state.combo?.active
            && !state.dodge?.active && !state.vault?.active && !state.parkour?.active && state.jumpPhase === 'NONE' && !state.isMounted) {
            Object.assign(shove, { active: true, time: 0, cool: 0.9, hit: false });
        }
        shove.held = pressed;
        if (shove.active) { shove.time += clampedDt; if (shove.time >= shove.duration) shove.active = false; }
        if (state.vault.active) {
            state.vault.time += clampedDt;
            const vu = kClamp(state.vault.time / state.vault.duration, 0, 1);
            state.pos.lerpVectors(state.vault.startPos, state.vault.endPos, vu);
            state.pos.y = 0;
            if (state.vault.time >= state.vault.duration) {
                state.vault.active = false;
                if (state.vault.exitSpeed) {
                    state.vel.set(Math.sin(state.yaw), 0, Math.cos(state.yaw)).multiplyScalar(state.vault.exitSpeed);
                    state.vault.exitSpeed = 0;
                }
                lFoot.isStepping = false; rFoot.isStepping = false;
            }
        }
        const sp = state.solverParams || STUDIO_SOLVER_DEFAULTS;
        let wishMag = 0, wishX = 0, wishZ = 0;
        if (externalPos) {
            const dx = externalPos.x - state.pos.x, dz = externalPos.z - state.pos.z;
            if (Math.hypot(dx, dz) > 4.0) ctrl.snapTo(externalPos.x, externalPos.z, externalYaw ?? state.yaw);
            const extVx = (externalPos.x - state.pos.x) / clampedDt, extVz = (externalPos.z - state.pos.z) / clampedDt;
            state.vel.lerp(new THREE.Vector3(extVx, 0, extVz), moveAlpha);
            state.pos.set(externalPos.x, 0, externalPos.z);
            wishMag = kClamp(Math.hypot(extVx, extVz) / KINEMATICS_CONSTANTS.WALK_SPEED, 0, 1);
            if (externalY !== null && externalY !== undefined) state.posY = externalY;
            else state.posY = sampleHeight(state.pos.x, state.pos.z);
            if (externalVy !== null) state.vy = externalVy;
            const wasExtGrounded = state.grounded;
            state.grounded = (externalGrounded !== null && externalGrounded !== undefined) ? Boolean(externalGrounded) : true;
            if (!state.grounded) {
                state.jumpPhase = 'AIR';
                state.extAirTime = (state.extAirTime || 0) + clampedDt;
            } else {
                // coming down without much forward speed, the legs and trunk soak it up; on the run it carries straight on
                const down = !wasExtGrounded && state.jumpPhase === 'AIR' && (state.extAirTime || 0) > 0.2 && Math.hypot(state.vel.x, state.vel.z) < 1.2;
                if (down) { state.jumpPhase = 'LAND'; state.jumpTimerVal = 0; state.jumpLandDur = 0.45; state.landScale = 1; }
                else if (state.jumpPhase === 'ANTIC' || state.jumpPhase === 'AIR') state.jumpPhase = 'NONE';
                if (!wasExtGrounded) {
                    const landR = new THREE.Vector3(-Math.cos(state.yaw), 0, Math.sin(state.yaw));
                    const landL = resolveSafeFootTarget(THREE, state.pos, new THREE.Vector3(state.pos.x, state.posY, state.pos.z).addScaledVector(landR, -KINEMATICS_CONSTANTS.HIP_HALF_WIDTH), state.posY, sampleHeight);
                    const landRt = resolveSafeFootTarget(THREE, state.pos, new THREE.Vector3(state.pos.x, state.posY, state.pos.z).addScaledVector(landR, KINEMATICS_CONSTANTS.HIP_HALF_WIDTH), state.posY, sampleHeight);
                    snapFootState(lFoot, landL.x, landL.y, landL.z, state.yaw);
                    snapFootState(rFoot, landRt.x, landRt.y, landRt.z, state.yaw);
                    state.landSpringVel = -2.2;
                }
                state.extAirTime = 0;
            }
            if (externalYaw !== null && externalYaw !== undefined && !state.dodge.active && !(combo.active && combo.step === 3 && (combo.kind === 'juicy_sword' || combo.kind === 'sword_chain'))) {
                // the body comes round quickly but not in one frame: a snap turn throws the outer foot
                let turn = shortestAngleDiff(state.yaw, externalYaw);
                if (state.grounded && !state.wallRun?.active && !state.wallMove) {
                    // and it gathers that speed over a few frames rather than starting flat out
                    state.turnPace = Math.abs(turn) > 0.03 ? Math.min(13, (state.turnPace || 0) + 80 * clampedDt) : 0;
                    const most = Math.max(state.turnPace, 1.8) * clampedDt;
                    turn = kClamp(turn, -most, most);
                }
                state.yawVel = THREE.MathUtils.lerp(state.yawVel, turn / clampedDt, Math.min(1, clampedDt * 14));
                state.yaw = kNormalizeAngle(state.yaw + turn);
            }
            state.pivotFootSide = 'none'; lFoot.isPivotLeg = false; rFoot.isPivotLeg = false;
        } else {
            let wishWorldX = 0, wishWorldZ = 0;
            if (cameraYaw !== null && cameraYaw !== undefined) {
                wishWorldX = -Math.sin(cameraYaw) * fwdInput + Math.cos(cameraYaw) * rightInput;
                wishWorldZ = -Math.cos(cameraYaw) * fwdInput - Math.sin(cameraYaw) * rightInput;
                wishMag = analogMag !== null ? kClamp(analogMag, 0, 1) : kClamp(Math.hypot(wishWorldX, wishWorldZ), 0, 1);
            } else {
                const curSpd = state.vel.length();
                const isTurn = curSpd < 0.35 && Math.abs(fwdInput) < 0.1 && Math.abs(turnInput) > 0.1 && !combo.active;
                state.yawVel += (turnInput * (isTurn ? 1.45 : 2.45) - state.yawVel) * (1 - Math.exp(-12 * clampedDt));
                state.yaw = kNormalizeAngle(state.yaw + state.yawVel * clampedDt);
                wishWorldX = Math.sin(state.yaw) * fwdInput; wishWorldZ = Math.cos(state.yaw) * fwdInput;
                wishMag = kClamp(Math.abs(fwdInput), 0, 1);
            }
            wishX = wishWorldX; wishZ = wishWorldZ;
            const injMult = state.injuredGait ? 0.78 : 1.0;
            const carrySpdMult = state.carry?.evalPose?.speedMult ?? 1.0;
            const crawlSpdMult = state.crawling ? 0.42 : 1.0;
            const spdScale = (state.targetSpeed / KINEMATICS_CONSTANTS.WALK_SPEED) * mob.speedMult * injMult * carrySpdMult * crawlSpdMult * state.encumbranceMult;
            const targetSpd = wishMag < 0.05 ? 0 : (
                state.crouchEnabled
                    ? (isRunning
                        ? (state.crouchSprintMode === 'rise' ? KINEMATICS_CONSTANTS.SPRINT_SPEED : KINEMATICS_CONSTANTS.CROUCH_RUN_SPEED) * spdScale * wishMag
                        : 1.1 * wishMag * mob.speedMult * state.encumbranceMult)
                    : (isRunning ? KINEMATICS_CONSTANTS.SPRINT_SPEED * spdScale
                        : wishMag < 0.6 ? KINEMATICS_CONSTANTS.WALK_SPEED * spdScale * kClamp(wishMag / 0.5, 0, 1)
                        : KINEMATICS_CONSTANTS.JOG_SPEED * spdScale)
            );
            let tgtVx = 0, tgtVz = 0;
            // a sprint builds out of a walk through a jog instead of arriving at once
            const nowSpd = Math.hypot(state.vel.x, state.vel.z);
            const goSpd = isRunning && !state.crouchEnabled ? Math.min(targetSpd, Math.max(nowSpd, 1.2) + 0.34) : targetSpd;
            if (wishMag > 0.05) {
                const m = Math.hypot(wishWorldX, wishWorldZ) || 1;
                tgtVx = (wishWorldX / m) * goSpd; tgtVz = (wishWorldZ / m) * goSpd;
                // reversing at a run is a braced pivot, not a slide round on the spot
                // remember the run for a moment: changing keys leaves a short gap with nothing held
                const flatSpd = Math.hypot(state.vel.x, state.vel.z);
                state.runMemo = flatSpd > 4.2 ? { speed: flatSpd, left: 0.3 } : state.runMemo;
                if (cameraYaw !== null && cameraYaw !== undefined && !state.pivot?.active && !combo.active && state.grounded && state.jumpPhase === 'NONE'
                    && !state.vault.active && !state.parkour.active && !state.crouchEnabled && (state.pivotWait || 0) <= 0 && state.runMemo?.left > 0) {
                    const to = Math.atan2(wishWorldX, wishWorldZ), diff = shortestAngleDiff(state.yaw, to);
                    if (Math.abs(diff) > 2.0) {
                        state.pivot = { active: true, time: 0, duration: 1.1, from: state.yaw, diff, side: diff >= 0 ? 1 : -1, speed: Math.max(flatSpd, state.runMemo.speed * 0.7), topSpeed: targetSpd };
                    }
                }
                if (cameraYaw !== null && cameraYaw !== undefined && !combo.active && !state.pivot?.active) {
                    const desiredYaw = Math.atan2(wishWorldX, wishWorldZ);
                    const yawDiff = shortestAngleDiff(state.yaw, desiredYaw);
                    if (Math.abs(yawDiff) > 1.15 && Math.hypot(state.vel.x, state.vel.z) > 2.8) {
                        const bite = THREE.MathUtils.lerp(1.0, 0.58, sp.turnBankGrip ?? 1.0);
                        tgtVx *= bite; tgtVz *= bite;
                    }
                    const turnSpeed = (state.crouchEnabled ? 8.5 : (isRunning ? 9.5 : 8.0)) * (0.75 + (sp.turnBankGrip ?? 1.0) * 0.25);
                    state.yawVel = THREE.MathUtils.lerp(state.yawVel, kClamp(yawDiff * turnSpeed, -11.0, 11.0), Math.min(1, clampedDt * 14));
                    state.yaw = kNormalizeAngle(state.yaw + state.yawVel * clampedDt);
                }
            } else if (cameraYaw !== null && cameraYaw !== undefined) {
                state.yawVel = THREE.MathUtils.lerp(state.yawVel, 0, Math.min(1, clampedDt * 14));
            }
            if (combo.lungeVel) { tgtVx += preFwd.x * combo.lungeVel * mob.speedMult; tgtVz += preFwd.z * combo.lungeVel * mob.speedMult; }
            state.pivotWait = (state.pivotWait || 0) - clampedDt;
            if (state.runMemo) state.runMemo.left -= clampedDt;
            if (state.pivot?.active) {
                const pv = state.pivot, ease = THREE.MathUtils.smoothstep;
                pv.time += clampedDt;
                // slide to a stop along the old line, turn while low, settle like a sprinter on the blocks, then drive off
                const turned = ease(pv.time, 0.32, 0.64), out = ease(pv.time, 0.82, pv.duration);
                state.yaw = kNormalizeAngle(pv.from + pv.diff * turned);
                state.yawVel = 0;
                const slide = pv.speed * (1 - ease(pv.time, 0.0, 0.45)) * (1 - 0.35 * ease(pv.time, 0, 0.2));
                const drive = wishMag > 0.05 ? Math.min(pv.topSpeed, 5.2) * out : 0;
                const to = pv.from + pv.diff;
                tgtVx = Math.sin(pv.from) * slide + Math.sin(to) * drive; tgtVz = Math.cos(pv.from) * slide + Math.cos(to) * drive;
                state.vel.x = tgtVx; state.vel.z = tgtVz;
                if (pv.time >= pv.duration) state.runMemo = null;
                if (pv.time >= pv.duration || !state.grounded || state.jumpPhase !== 'NONE' || combo.active || state.dodge.active || state.vault.active || state.parkour.active) { pv.active = false; state.pivotWait = 0.5; }
            }
            const accelRate = state.grounded ? (wishMag > 0.05 ? (isRunning ? 10.5 : 9.0) : (Math.hypot(state.vel.x, state.vel.z) > 2.5 ? 6.5 : 11.5)) : 2.8; // a run takes a stride or two to kill
            state.vel.x = THREE.MathUtils.lerp(state.vel.x, tgtVx, Math.min(1, clampedDt * accelRate));
            state.vel.z = THREE.MathUtils.lerp(state.vel.z, tgtVz, Math.min(1, clampedDt * accelRate));
            const moveMult = state.jumpPhase === 'ANTIC' ? 0.35 : (state.jumpPhase === 'LAND' && state.jumpTimerVal < 0.12 ? 0.65 : 1.0);
            const nextX = state.pos.x + state.vel.x * clampedDt * moveMult;
            const nextZ = state.pos.z + state.vel.z * clampedDt * moveMult;
            if (state.resolveMoveXZ) {
                const moved = state.resolveMoveXZ(state.pos.x, state.pos.z, nextX, nextZ, state.posY);
                state.pos.x = moved.x; state.pos.z = moved.z;
            } else { state.pos.x = nextX; state.pos.z = nextZ; }
            state.pivotFootSide = 'none'; lFoot.isPivotLeg = false; rFoot.isPivotLeg = false;
        }
        const charFwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
        const charRight = new THREE.Vector3(-Math.cos(state.yaw), 0, Math.sin(state.yaw));
        const speed = Math.hypot(state.vel.x, state.vel.z);
        const speedAccel = (speed - (state.prevSpeed || 0)) / Math.max(1e-4, clampedDt);
        state.prevSpeed = speed;
        const effCrouchCurve = state.crouchSprintMode === 'rise' ? crouchCurve * (1.0 - state.crouchSprintBlend) : crouchCurve;
        const rawRunBlend = (mob.crawling || mob.limpSide !== 0 || inj > 0.35) ? 0
            : kClamp((speed - 2.65) / 2.5, 0, 1) * (1.0 - effCrouchCurve * 0.15);
        const tgtRunBlend = externalPos ? (isRunning ? rawRunBlend : Math.min(rawRunBlend, 0.18)) : rawRunBlend;
        state.runBlend = THREE.MathUtils.lerp(state.runBlend, tgtRunBlend, Math.min(1, clampedDt * (externalPos ? 16 : 8)));
        const runBlend = state.runBlend;
        const crouchRunBlend = effCrouchCurve * state.crouchSprintBlend;
        state.stoppingBlend = THREE.MathUtils.lerp(state.stoppingBlend, (wishMag < 0.08 && state.grounded && state.jumpPhase === 'NONE') ? 1.0 : 0.0, Math.min(1, clampedDt * 16));
        state.accelDrive = THREE.MathUtils.lerp(state.accelDrive, kClamp(speedAccel / 9.5, 0, 1) * runBlend, Math.min(1, clampedDt * 7));
        const isMenacingWalk = speed > 0.15 && !combo.active && !mob.crawling && inj < 0.25 && crouchCurve < 0.25 && runBlend < 0.25 && state.oneHandCarryStyle === 'ready' && (state.weaponType === 'sword_1h' || state.weaponType === 'mace_1h');
        state.isMenacingWalk = isMenacingWalk;
        if (speed > 0.12) {
            const carryStrideMult = state.carry?.evalPose?.strideMult ?? 1.0;
            const strideLen = (1.15 + 0.3 * (1 - runBlend) * (1 - crouchCurve) + (2.25 - 1.2 * crouchCurve) * runBlend - 0.25 * crouchCurve - 0.22 * inj + (isMenacingWalk ? 0.35 : 0)) * carryStrideMult * state.strideScale;
            const effPhaseSpd = externalPos ? Math.min(speed, isRunning ? 5.2 : 2.95) : speed;
            state.stridePhase = (state.stridePhase + ((2 * Math.PI * effPhaseSpd) / Math.max(strideLen, 0.35)) * clampedDt) % (Math.PI * 2);
        } else { state.stridePhase *= Math.exp(-8.0 * clampedDt); }

        const stanceCfg = STANCE_CONFIGS[state.stance] || STANCE_CONFIGS.athletic;
        const weaponCfg = WEAPON_CONFIGS[state.weaponType] || WEAPON_CONFIGS.sword_2h;
        const groundY = sampleHeight(state.pos.x, state.pos.z);
        const lowestFootY = mob.crawling ? groundY : Math.min(lFoot.pos.y, rFoot.pos.y);
        state.justLanded = false;
        state.jumpHeelPeel = 0; state.jumpTorsoPitch = 0; state.jumpSpineWave = 0; state.jumpPelvisOffsetY = 0; state.jumpPelvisOffsetZ = 0;
        if (!externalPos && !state.isMounted && !mob.crawling) {
            if (state.jumpPhase === 'ANTIC') {
                const ANTIC_DUR = 0.21;
                state.jumpTimerVal += clampedDt;
                const u = kClamp(state.jumpTimerVal / ANTIC_DUR, 0, 1);
                state.jumpPelvisOffsetY = sampleHermiteTrack(JUMP_TAKEOFF_TRACKS.pelvisY, u);
                state.jumpPelvisOffsetZ = sampleHermiteTrack(JUMP_TAKEOFF_TRACKS.pelvisZ, u);
                state.jumpTorsoPitch = sampleHermiteTrack(JUMP_TAKEOFF_TRACKS.torso, u);
                state.jumpArmLWorld = sampleHermiteTrack(JUMP_TAKEOFF_TRACKS.armL, u) * 0.62;
                state.jumpArmRWorld = sampleHermiteTrack(JUMP_TAKEOFF_TRACKS.armR, u) * 0.62;
                state.jumpElbowL = sampleHermiteTrack(JUMP_TAKEOFF_TRACKS.elbowL, u);
                state.jumpElbowR = sampleHermiteTrack(JUMP_TAKEOFF_TRACKS.elbowR, u);
                state.jumpHeelPeel = sampleHermiteTrack(JUMP_TAKEOFF_TRACKS.heelPeel, u);
                state.telPhase = u < 0.72 ? 'JUMP: ANTIC' : 'JUMP: PUSH-OFF';
                if (u >= 1.0) { state.jumpPhase = 'AIR'; state.jumpTimerVal = 0; state.grounded = false; state.vy = JUMP_LAUNCH; }
            }
            stepWallMoves(state, clampedDt, wishX, wishZ, groundY);
            if (state.wallMove) {
                state.telPhase = state.wallMove.kind === 'wallrun' ? 'WALL RUN' : 'WALL PLANT';
            } else if (!state.grounded) {
                // real gravity: the hips follow a true arc (half-step so the height matches the formula)
                state.posY += (state.vy - GRAVITY * clampedDt * 0.5) * clampedDt;
                state.vy -= GRAVITY * clampedDt;
                let uAir = 0.5;
                if (state.vy > 1.15) uAir = kClamp(THREE.MathUtils.mapLinear(state.vy, JUMP_LAUNCH, 1.15, 0.0, 0.42), 0.0, 0.42);
                else if (state.vy > -0.85) uAir = THREE.MathUtils.mapLinear(state.vy, 1.15, -0.85, 0.42, 0.60);
                else uAir = kClamp(THREE.MathUtils.mapLinear(state.vy, -0.85, -JUMP_LAUNCH, 0.60, 1.0), 0.60, 1.0);
                state.jumpTorsoPitch = sampleHermiteTrack(JUMP_AIR_TRACKS.torso, uAir);
                state.jumpArmLWorld = sampleHermiteTrack(JUMP_AIR_TRACKS.armL, uAir) * 0.62;
                state.jumpArmRWorld = sampleHermiteTrack(JUMP_AIR_TRACKS.armR, uAir) * 0.62;
                state.jumpElbowL = sampleHermiteTrack(JUMP_AIR_TRACKS.elbowL, uAir);
                state.jumpElbowR = sampleHermiteTrack(JUMP_AIR_TRACKS.elbowR, uAir);
                state.telPhase = uAir < 0.30 ? 'JUMP: STRETCH' : (uAir < 0.64 ? 'JUMP: APEX' : 'JUMP: CONTACT');
                if (state.posY <= groundY) {
                    const impactSpeed = Math.abs(state.vy);
                    state.posY = groundY; state.vy = 0; state.grounded = true; state.justLanded = true;
                    state.landSpringVel = -Math.min(3.5, impactSpeed * 0.32);
                    state.landScale = kClamp(impactSpeed / 5, 0.6, 1); // a small hop lands softer than a drop
                    state.neckPitchVel += Math.min(8.5, impactSpeed * 0.72);
                    // landing on the run carries straight on: holding her feet for a crouch would leave them behind the body
                    state.jumpPhase = !state.jumpWasStationary && wishMag > 0.25 ? 'NONE' : 'LAND'; state.jumpTimerVal = 0;
                    state.jumpLandDur = kClamp(0.42 + impactSpeed * 0.015, 0.42, 0.56);
                    const leadOff = state.jumpWasStationary ? 0 : 0.07;
                    const lLand = resolveSafeFootTarget(THREE, new THREE.Vector3(state.pos.x, 0, state.pos.z), new THREE.Vector3(state.pos.x, groundY, state.pos.z).addScaledVector(charRight, -KINEMATICS_CONSTANTS.HIP_HALF_WIDTH).addScaledVector(charFwd, leadOff), groundY, sampleHeight);
                    const rLand = resolveSafeFootTarget(THREE, new THREE.Vector3(state.pos.x, 0, state.pos.z), new THREE.Vector3(state.pos.x, groundY, state.pos.z).addScaledVector(charRight, KINEMATICS_CONSTANTS.HIP_HALF_WIDTH).addScaledVector(charFwd, -leadOff), groundY, sampleHeight);
                    snapFootState(lFoot, lLand.x, lLand.y, lLand.z, state.yaw);
                    snapFootState(rFoot, rLand.x, rLand.y, rLand.z, state.yaw);
                }
            } else if (state.posY - groundY > KINEMATICS_CONSTANTS.MAX_STEP_DOWN) {
                state.grounded = false; state.vy = 0; state.jumpPhase = 'AIR';
            } else {
                state.posY = THREE.MathUtils.lerp(state.posY, Math.min(groundY, state.posY + KINEMATICS_CONSTANTS.MAX_STEP_UP), Math.min(1, clampedDt * 16));
                state.vy = 0;
            }
        }
        if (state.jumpPhase === 'LAND') {
            state.jumpTimerVal += clampedDt;
            const u = kClamp(state.jumpTimerVal / state.jumpLandDur, 0, 1);
            state.jumpPelvisOffsetY = sampleHermiteTrack(JUMP_LAND_TRACKS.pelvisY, u) * (state.landScale ?? 1);
            state.jumpPelvisOffsetZ = sampleHermiteTrack(JUMP_LAND_TRACKS.pelvisZ, u);
            state.jumpTorsoPitch = sampleHermiteTrack(JUMP_LAND_TRACKS.torso, u);
            state.jumpArmLWorld = sampleHermiteTrack(JUMP_LAND_TRACKS.armL, u) * 0.62;
            state.jumpArmRWorld = sampleHermiteTrack(JUMP_LAND_TRACKS.armR, u) * 0.62;
            state.jumpElbowL = sampleHermiteTrack(JUMP_LAND_TRACKS.elbowL, u);
            state.jumpElbowR = sampleHermiteTrack(JUMP_LAND_TRACKS.elbowR, u);
            state.jumpSpineWave = sampleHermiteTrack(JUMP_LAND_TRACKS.spineWave, u);
            state.telPhase = u < 0.48 ? 'JUMP: OVERSHOOT' : 'JUMP: RECOVERY';
            if (u >= 1.0 || (u > 0.36 && wishMag > 0.25)) state.jumpPhase = 'NONE';
        }
        state.landSpringVel += (-state.landSpringY * 140 - state.landSpringVel * 16) * clampedDt;
        state.landSpringY += state.landSpringVel * clampedDt;
        const targetHipLead = kClamp(state.vel.dot(charFwd) * 0.012, -0.02, 0.03) - crouchCurve * 0.045;
        state.currentHipLead += (targetHipLead - state.currentHipLead) * (1 - Math.exp(-10.0 * clampedDt));
        const targetStepLen = THREE.MathUtils.lerp(0.68, THREE.MathUtils.lerp(1.7, 1.15, crouchCurve), runBlend) * (1 - crouchCurve * 0.25) * state.strideScale;
        const effDist = (speed + Math.abs(state.yawVel) * 0.22) * clampedDt;
        if (state.grounded && state.jumpPhase !== 'ANTIC') {
            if (effDist > 1e-4 && state.stoppingBlend < 0.65) {
                state.gearAngle = (state.gearAngle + (effDist / Math.max(0.35, targetStepLen)) * Math.PI) % (Math.PI * 2);
                state.stepDuration = kClamp(targetStepLen / Math.max(0.8, speed), 0.13, 0.42);
                const maxRearReach = THREE.MathUtils.lerp(0.36, 0.52, runBlend);
                const lRelFwd = (lFoot.worldPos.x - state.pos.x) * charFwd.x + (lFoot.worldPos.z - state.pos.z) * charFwd.z;
                const rRelFwd = (rFoot.worldPos.x - state.pos.x) * charFwd.x + (rFoot.worldPos.z - state.pos.z) * charFwd.z;
                if (!lFoot.isStepping && lRelFwd < -maxRearReach && state.gearAngle > Math.PI * 1.15) {
                    state.gearAngle = (state.gearAngle + Math.min(Math.PI * 2 - state.gearAngle, clampedDt * 18.0)) % (Math.PI * 2);
                } else if (!rFoot.isStepping && rRelFwd < -maxRearReach && state.gearAngle > 0.35 && state.gearAngle < Math.PI) {
                    state.gearAngle = (state.gearAngle + Math.min(Math.PI - state.gearAngle, clampedDt * 18.0)) % (Math.PI * 2);
                }
            } else {
                const nearestNeutral = Math.round(state.gearAngle / Math.PI) * Math.PI;
                state.gearAngle += (nearestNeutral - state.gearAngle) * Math.min(1, clampedDt * 14);
            }
        }
        const swingArcFrac = THREE.MathUtils.lerp(0.475, 0.72, runBlend);
        const swingArcRad = swingArcFrac * Math.PI * 2;
        const moveWeight = kClamp((speed + Math.abs(state.yawVel) * 0.25) / 0.55, 0, 1) * (1.0 - state.stoppingBlend * 0.72);
        const phiL = state.gearAngle % (Math.PI * 2);
        const phiR = (state.gearAngle + Math.PI) % (Math.PI * 2);
        const allowSwing = state.grounded && state.jumpPhase !== 'ANTIC' && state.jumpPhase !== 'LAND' && moveWeight > 0.08 && !state.vault.active && !state.isMounted && !mob.crawling;
        const inSwingL = allowSwing && phiL < swingArcRad;
        const inSwingR = allowSwing && phiR < swingArcRad;
        const progL = inSwingL ? (phiL / swingArcRad) : 0;
        const progR = inSwingR ? (phiR / swingArcRad) : 0;
        state.bothAirborne = !mob.crawling && ((!state.grounded) || (inSwingL && inSwingR));
        if (state.grounded && state.jumpPhase === 'NONE') {
            state.telPhase = moveWeight < 0.08 ? 'IDLE' : ((inSwingL && inSwingR) ? 'FLIGHT' : (runBlend > 0.45 ? 'SPRINT' : 'WALK'));
        }
        const animPhase = state.stridePhase;
        const bScale = state.bounceScale ?? 1.0, sScale = state.swingScale ?? 1.0;
        const vaultNorm = state.vault.active ? kClamp(state.vault.time / state.vault.duration, 0, 1) : 0;
        const vaultBell = state.vault.active ? Math.sin(vaultNorm * Math.PI) : 0;
        const vaultLandDip = (state.vault.active && vaultNorm > 0.80) ? -Math.sin(((vaultNorm - 0.80) / 0.20) * Math.PI) * 0.14 : 0;
        const vaultArc = state.vault.active ? (vaultBell * state.vault.peakY + vaultLandDip) : 0;

        // Weighted Weapon Posture Cross-Fade & Full-Body Weight Coupling
        const activeStance = useWeighted ? getActiveStanceDef() : null;
        const sb = wp.stanceBlend;
        wp.guardBlend = THREE.MathUtils.lerp(wp.guardBlend, (useWeighted && wp.guardActive && !wp.active) ? 1 : 0, Math.min(1, clampedDt * 12));
        if (activeStance && !wp.guardActive && !wp.active) {
            const sA = Math.min(1, clampedDt * 8.5);
            sb.handR = THREE.MathUtils.lerp(sb.handR, activeStance.handR[0], sA);
            sb.handU = THREE.MathUtils.lerp(sb.handU, activeStance.handR[1], sA);
            sb.handF = THREE.MathUtils.lerp(sb.handF, activeStance.handR[2], sA);
            sb.bladeR = THREE.MathUtils.lerp(sb.bladeR, activeStance.blade[0], sA);
            sb.bladeU = THREE.MathUtils.lerp(sb.bladeU, activeStance.blade[1], sA);
            sb.bladeF = THREE.MathUtils.lerp(sb.bladeF, activeStance.blade[2], sA);
            sb.edgeR = THREE.MathUtils.lerp(sb.edgeR, activeStance.edge[0], sA);
            sb.edgeU = THREE.MathUtils.lerp(sb.edgeU, activeStance.edge[1], sA);
            sb.edgeF = THREE.MathUtils.lerp(sb.edgeF, activeStance.edge[2], sA);
            sb.freeLR = THREE.MathUtils.lerp(sb.freeLR, activeStance.freeLeft[0], sA);
            sb.freeLU = THREE.MathUtils.lerp(sb.freeLU, activeStance.freeLeft[1], sA);
            sb.freeLF = THREE.MathUtils.lerp(sb.freeLF, activeStance.freeLeft[2], sA);
            const epL = activeStance.elPoleL || [-0.64, -0.35, -0.45];
            sb.elPoleLR = THREE.MathUtils.lerp(sb.elPoleLR, epL[0], sA);
            sb.elPoleLU = THREE.MathUtils.lerp(sb.elPoleLU, epL[1], sA);
            sb.elPoleLF = THREE.MathUtils.lerp(sb.elPoleLF, epL[2], sA);
            sb.twoHandW = THREE.MathUtils.lerp(sb.twoHandW, activeStance.twoHandW, sA);
            sb.elLift = THREE.MathUtils.lerp(sb.elLift, activeStance.elLift, sA);
            sb.elOutR = THREE.MathUtils.lerp(sb.elOutR, activeStance.elOutR || 0.0, sA);
            sb.pelvisDrop = THREE.MathUtils.lerp(sb.pelvisDrop, activeStance.pelvisDrop, sA);
            sb.shiftR = THREE.MathUtils.lerp(sb.shiftR, activeStance.shiftR, sA);
            sb.backZ = THREE.MathUtils.lerp(sb.backZ, activeStance.backZ, sA);
            sb.pelvisObliq = THREE.MathUtils.lerp(sb.pelvisObliq, activeStance.pelvisObliq, sA);
            sb.pelvisTwist = THREE.MathUtils.lerp(sb.pelvisTwist, activeStance.pelvisTwist, sA);
            sb.torsoPitch = THREE.MathUtils.lerp(sb.torsoPitch, activeStance.torsoPitch, sA);
            sb.spineTwist = THREE.MathUtils.lerp(sb.spineTwist, activeStance.spineTwist, sA);
            sb.spineRoll = THREE.MathUtils.lerp(sb.spineRoll, activeStance.spineRoll, sA);
            sb.headPitch = THREE.MathUtils.lerp(sb.headPitch, activeStance.headPitch || 0.0, sA);
            sb.headRoll = THREE.MathUtils.lerp(sb.headRoll, activeStance.headRoll || 0.0, sA);
            sb.footPitchL = THREE.MathUtils.lerp(sb.footPitchL, activeStance.footPitchL || 0.0, sA);
            sb.footPitchR = THREE.MathUtils.lerp(sb.footPitchR, activeStance.footPitchR || 0.0, sA);
            sb.clampTip = THREE.MathUtils.lerp(sb.clampTip, activeStance.clampTip, sA);
            sb.breathScale = THREE.MathUtils.lerp(sb.breathScale, activeStance.breathScale !== undefined ? activeStance.breathScale : 1.0, sA);
            sb.fidgetScale = THREE.MathUtils.lerp(sb.fidgetScale, activeStance.fidgetScale !== undefined ? activeStance.fidgetScale : 1.0, sA);
        }
        const isIdleWeapon = useWeighted && speed < 0.25 && state.jumpPhase === 'NONE' && crouchCurve < 0.2 && !state.vault.active && !wp.active && !mob.crawling && !state.isMounted;
        const useStancePose = isIdleWeapon && activeStance && !wp.guardActive;
        const stanceWeight = useWeighted ? (1.0 - kClamp((speed - 0.15) / 0.55, 0, 1)) * (1.0 - runBlend) * (state.grounded ? 1.0 : 0.0) * (1.0 - crouchCurve * 0.65) * (state.vault.active ? 0.0 : 1.0) * (mob.crawling ? 0.0 : 1.0) * (state.isMounted ? 0.0 : 1.0) : 0.0;
        const exp = wp.idleExperience ?? 0.30;
        const breathFreq = THREE.MathUtils.lerp(0.28, 0.56, exp);
        const breathWave = wp.active ? 0.0 : (Math.sin(wp.idleClock * Math.PI * 2 * breathFreq) * (useStancePose ? sb.breathScale : 1.0));
        const fidgetShift = (isIdleWeapon && !wp.active) ? (Math.sin(wp.idleClock * (0.55 + exp * 1.15)) * (0.008 + exp * 0.032) * (useStancePose ? sb.fidgetScale : 1.0)) : 0.0;
        const cEntry = (wp.active && wp.entry) ? wp.entry : null;
        const cWE = cEntry ? wp.wEntry : 0.0;
        const cWR = (wp.active && activeStance) ? wp.wRec : 0.0;
        const blendCombatScalar = (moveVal, entryVal, stanceVal) => {
            let v = moveVal;
            if (cEntry && cWE > 0.001) v = THREE.MathUtils.lerp(v, entryVal, cWE);
            if (cWR > 0.001 && activeStance) v = THREE.MathUtils.lerp(v, stanceVal, cWR);
            return v;
        };
        const magicActive = Boolean(state.magic?.active && state.magic?.pose);
        const magicPose = magicActive ? state.magic.pose : null;
        const aaActive = Boolean(state.actionAttack?.active && state.actionAttack?.pose);
        const carryEval = state.carry?.active ? state.carry.evalPose : null;
        const wallEval = state.wallRun?.active ? state.wallRun.evalPose : null;
        const overrideAct = magicActive || aaActive || Boolean(state.duelPose);
        const stPelvisDrop = overrideAct ? comboHipDrop : (carryEval ? carryEval.pelvisDrop : (useWeighted ? (wp.active ? blendCombatScalar(-comboHipDrop, cEntry ? cEntry.pelvisDrop : 0, sb.pelvisDrop) : sb.pelvisDrop * stanceWeight) : 0));
        const stShiftR = overrideAct ? 0 : (useWeighted ? (wp.active ? blendCombatScalar(0.0, cEntry ? cEntry.shiftR : 0, sb.shiftR) : (sb.shiftR * stanceWeight + fidgetShift)) : 0);
        const stBackZ = overrideAct ? 0 : (carryEval ? carryEval.comRearShift : (useWeighted ? (wp.active ? blendCombatScalar(0.0, cEntry ? cEntry.backZ : 0, sb.backZ) : sb.backZ * stanceWeight) : 0));
        const stObliq = overrideAct ? (magicPose?.spineWave?.pelvisRoll || 0) : (carryEval ? carryEval.torsoRoll : (useWeighted ? (wp.active ? blendCombatScalar(0.0, cEntry ? cEntry.pelvisObliq : 0, sb.pelvisObliq) : sb.pelvisObliq * stanceWeight) : 0));
        const stPelvisTwist = overrideAct ? (comboYawTorque * 0.42) : (useWeighted ? (wp.active ? blendCombatScalar(comboYawTorque * 0.38, cEntry ? cEntry.pelvisTwist : 0, sb.pelvisTwist) : sb.pelvisTwist * stanceWeight) : 0);
        const stTorsoPitch = overrideAct ? comboTorsoPitch : (carryEval ? carryEval.torsoPitch : (wallEval ? wallEval.torsoPitch : (useWeighted ? (wp.active ? blendCombatScalar(comboTorsoPitch, cEntry ? cEntry.torsoPitch : 0, sb.torsoPitch) : sb.torsoPitch * stanceWeight) : 0)));
        const stSpineTwist = overrideAct ? (comboYawTorque * 0.72) : (useWeighted ? (wp.active ? blendCombatScalar(comboYawTorque * 0.65, cEntry ? cEntry.spineTwist : 0, sb.spineTwist) : sb.spineTwist * stanceWeight) : 0);
        const stSpineRoll = overrideAct ? 0 : (wallEval ? wallEval.rollBankRad : (useWeighted ? (wp.active ? blendCombatScalar(0.0, cEntry ? cEntry.spineRoll : 0, sb.spineRoll) : sb.spineRoll * stanceWeight) : 0));
        const stHeadPitch = overrideAct ? 0 : (useWeighted ? (wp.active ? blendCombatScalar(0.0, cEntry ? cEntry.headPitch : 0, sb.headPitch) : sb.headPitch * stanceWeight) : 0);
        const stHeadRoll = overrideAct ? (magicPose?.spineWave?.cervicalRoll || 0) : (useWeighted ? (wp.active ? blendCombatScalar(0.0, cEntry ? cEntry.headRoll : 0, sb.headRoll) : sb.headRoll * stanceWeight) : 0);
        state.weaponStanceScratch = {
            useWeighted, activeStance, sb, isIdleWeapon, useStancePose, stanceWeight, breathWave, fidgetShift,
            cEntry, cWE, cWR, stPelvisDrop, stShiftR, stBackZ, stObliq, stPelvisTwist,
            stTorsoPitch, stSpineTwist, stSpineRoll, stHeadPitch, stHeadRoll
        };
        const hasArmedPelvisBlk = Boolean(state.weaponType !== 'unarmed' && (rig.twoHandWeaponRoot.visible || rig.oneHandWeaponRoot.visible));
        const threatPelvis = state.autoBlockEnabled && !combo.active && !state.biomech?.active ? state.autoBlockThreat : null;
        const wantBlkPelvis = hasArmedPelvisBlk && Boolean(state.autoBlockGuard.active || state.guardHold || (threatPelvis && threatPelvis.active));
        const blkStatsPelvis = computeKenshiBlockStats(state.meleeDef ?? 45, { weaponType: state.weaponType, offHandType: state.offHandType });
        const blkLerpRate = wantBlkPelvis ? blkStatsPelvis.lerpRate : Math.max(8.5, blkStatsPelvis.lerpRate * 0.55);
        state.autoBlockBlend = THREE.MathUtils.lerp(state.autoBlockBlend || 0, wantBlkPelvis ? 1.0 : 0.0, 1 - Math.exp(-blkLerpRate * clampedDt));
        state.autoBlockClock = (state.autoBlockClock || 0) + clampedDt;
        const blkZoneActive = computeAutoBlockGuardZone(
            threatPelvis?.attackKind || state.autoBlockGuard.zoneKind || 'slash',
            1.15,
            state.meleeDef ?? 45
        );
        const blkBlend = state.autoBlockBlend || 0;

        const isCrawling = Boolean(mob.crawling || state.crawling);
        const crawlEval = isCrawling ? evalProneCrawlCycle(state.stridePhase, moveWeight) : null;
        let pelvisPos, pelvisTwist = 0, pelvisObliquity = 0;
        if (state.isMounted || isCrawling) {
            const effHipRest = isCrawling ? crawlEval.pelvisY : 1.18;
            state.effectiveHipRest = effHipRest;
            const desiredY = state.isMounted ? (groundY + 1.18 + Math.abs(Math.sin(animPhase)) * 0.06 * kClamp(speed / 2.2, 0, 1) + vaultArc) : (groundY + effHipRest);
            pelvisPos = new THREE.Vector3(state.pos.x + (state.isMounted ? charFwd.x * 0.06 : 0), desiredY, state.pos.z + (state.isMounted ? charFwd.z * 0.06 : 0));
            state.pelvisWorldPos.copy(pelvisPos);
            rig.pelvis.position.copy(pelvisPos);
            rig.pelvis.rotation.order = 'YXZ';
            rig.pelvis.rotation.set(
                state.isMounted ? (0.06 + comboHipDrop * 0.35) : crawlEval.pelvisPitch,
                state.yaw + (state.isMounted ? comboYawTorque * 0.45 : crawlEval.pelvisYawOffset),
                state.isMounted ? 0 : crawlEval.pelvisRoll
            );
        } else {
            const fig8Mult = (sp.figure8Amp ?? 1.0) * sScale;
            const swayAmp = THREE.MathUtils.lerp(0.006, 0.008, runBlend) * moveWeight * fig8Mult;
            const latSway = Math.sin(state.gearAngle) * swayAmp;
            const walkVault = -Math.cos(state.gearAngle * 2) * 0.016 * moveWeight * fig8Mult * bScale;
            const runBounce = Math.cos(state.gearAngle * 2) * 0.024 * moveWeight * fig8Mult * bScale;
            const pelvisBob = THREE.MathUtils.lerp(walkVault, runBounce, runBlend);
            const limpDrop = (mob.limpSide !== 0 || inj > 0.01) ? -0.075 * Math.max(0, (mob.limpSide || -1) * Math.sin(state.gearAngle)) * Math.max(inj, mob.limpSide !== 0 ? 1 : 0) * kClamp(speed / 0.8, 0.2, 1) : 0;
            const st = state.weaponStanceScratch;
            const stEffDrop = st.useWeighted ? (wp.active ? st.stPelvisDrop : st.stPelvisDrop) : (-comboHipDrop);
            const walkSpeedNorm = kClamp(speed / KINEMATICS_CONSTANTS.WALK_SPEED, 0, 1);
            const walkDropScale = 0.30 + 0.70 * walkSpeedNorm;
            const standWalkDrop = moveWeight * walkDropScale * KINEMATICS_CONSTANTS.WALK_HIP_DROP;
            const standRunDrop = THREE.MathUtils.lerp(standWalkDrop, KINEMATICS_CONSTANTS.STAND_SPRINT_HIP_DROP, runBlend);
            const crouchDrop = THREE.MathUtils.lerp(KINEMATICS_CONSTANTS.CROUCH_HIP_DROP, KINEMATICS_CONSTANTS.CROUCH_RUN_HIP_DROP, state.crouchSprintBlend);
            const locoHipDrop = THREE.MathUtils.lerp(standRunDrop, crouchDrop, effCrouchCurve);
            const stanceHipDrop = state.stance === 'tactical' ? stanceCfg.hipDrop : stanceCfg.hipDrop * runBlend * 0.35;
            const blkPelvisDrop = (blkZoneActive.pelvisDrop || 0.075) * blkBlend;
            const blkBraceBack = -(blkZoneActive.braceRecoil || 0.085) * 0.55 * blkBlend;
            const kmRoot = getKM();
            const standing = speed < 0.15 && state.grounded && state.jumpPhase === 'NONE' && crouchCurve < 0.2 && !wp.active
                && !state.vault.active && !mob.crawling && !state.isMounted && !state.combo.active && !state.pickup?.active;
            const unarmedNow = !state.weaponType || state.weaponType === 'unarmed';
            const ease = Math.min(1, clampedDt * 5);
            state.relaxBlend = THREE.MathUtils.lerp(state.relaxBlend || 0, standing && unarmedNow ? 1 : 0, ease);
            state.readyBlend = THREE.MathUtils.lerp(state.readyBlend || 0, standing && !unarmedNow ? 1 : 0, ease);
            const baseHipY = kmRoot.REST_HIP_HEIGHT - locoHipDrop - state.accelDrive * 0.022 - stanceHipDrop + limpDrop - stEffDrop - blkPelvisDrop
                - (st.useWeighted ? 0.008 : 0.038) * state.readyBlend + 0.004 * state.relaxBlend;
            state.effectiveHipRest = baseHipY;
            pelvisPos = new THREE.Vector3(
                state.pos.x + charRight.x * (latSway + st.stShiftR + 0.03 * state.relaxBlend) + charFwd.x * (-0.08 * effCrouchCurve + state.jumpPelvisOffsetZ + st.stBackZ + blkBraceBack),
                state.posY + baseHipY + pelvisBob + state.landSpringY + state.jumpPelvisOffsetY + (st.useWeighted ? 0 : comboHipDrop) + vaultArc - (state.stopCompress || 0),
                state.pos.z + charRight.z * (latSway + st.stShiftR + 0.03 * state.relaxBlend) + charFwd.z * (-0.08 * effCrouchCurve + state.jumpPelvisOffsetZ + st.stBackZ + blkBraceBack)
            );
            state.pelvisWorldPos.copy(pelvisPos);
            const centrip = kClamp(-state.yawVel * speed * 0.018 * (sp.turnBankGrip ?? 1.0), -0.24, 0.24);
            state.bankRoll = THREE.MathUtils.lerp(state.bankRoll, centrip, Math.min(1, clampedDt * 10));
            pelvisObliquity = Math.cos(state.gearAngle) * THREE.MathUtils.lerp(0.052, 0.045, runBlend) * moveWeight + (state.vault.active ? -0.44 * vaultBell : 0) + st.stObliq - 0.05 * state.relaxBlend;
            pelvisTwist = Math.cos(state.gearAngle) * THREE.MathUtils.lerp(0.085, 0.145, runBlend) * moveWeight * (wp.active ? 0 : 1);
            const blkPelvisTurn = (blkZoneActive.torsoTurnRad || 0.30) * 0.38 * blkBlend;
            const pelvisYRot = state.yaw + pelvisTwist + (st.useWeighted ? st.stPelvisTwist : comboYawTorque * 0.45) + (state.vault.active ? 0.24 * vaultBell : 0) + blkPelvisTurn;
            const wallBank = wallEval ? wallEval.rollBankRad * 0.45 : 0;
            rig.pelvis.position.copy(pelvisPos);
            rig.pelvis.rotation.order = 'YXZ';
            rig.pelvis.rotation.set(state.jumpTorsoPitch * 0.14 + state.accelDrive * 0.08 + crouchCurve * 0.14 + (state.vault.active ? 0.28 * vaultBell : 0) + 0.055 * blkBlend, pelvisYRot, state.bankRoll + pelvisObliquity + wallBank);
            if (rig.hipGearL) rig.hipGearL.rotation.y = phiL;
            if (rig.hipGearR) rig.hipGearR.rotation.y = -phiR;
        }
        rig.pelvis.scale.set(1, 1, 1);
        const magicScale = (state.magic?.active && state.magic.scalarScale !== undefined) ? state.magic.scalarScale : 1.0;
        if (Math.abs(magicScale - 1.0) > 1e-4) {
            rig.root.scale.setScalar(magicScale);
            rig.root.position.set(state.pos.x * (1 - magicScale), state.posY * (1 - magicScale), state.pos.z * (1 - magicScale));
        } else {
            rig.root.scale.set(1, 1, 1);
            rig.root.position.set(0, 0, 0);
        }

        rig.root.updateMatrixWorld(true);
        const kmHip = getKM();
        const lHipW = new THREE.Vector3(kmHip.HIP_HALF_WIDTH, kmHip.HIP_SOCKET_OFFSET_Y ?? -0.02, 0);
        const rHipW = new THREE.Vector3(-kmHip.HIP_HALF_WIDTH, kmHip.HIP_SOCKET_OFFSET_Y ?? -0.02, 0);
        rig.pelvis.localToWorld(lHipW);
        rig.pelvis.localToWorld(rHipW);
        const lSocketXZ = new THREE.Vector3(lHipW.x, state.posY, lHipW.z);
        const rSocketXZ = new THREE.Vector3(rHipW.x, state.posY, rHipW.z);
        const pelvisPosXZ = new THREE.Vector3(pelvisPos.x, state.posY, pelvisPos.z);

        if (state.isMounted) {
            lFoot.worldPos.copy(pelvisPos).addScaledVector(charRight, -0.24).addScaledVector(charFwd, 0.14).add(new THREE.Vector3(0, -0.58, 0));
            rFoot.worldPos.copy(pelvisPos).addScaledVector(charRight, 0.24).addScaledVector(charFwd, 0.14).add(new THREE.Vector3(0, -0.58, 0));
            lFoot.pos.copy(lFoot.worldPos); rFoot.pos.copy(rFoot.worldPos);
            lFoot.plantedPos.copy(lFoot.pos); rFoot.plantedPos.copy(rFoot.pos);
            lFoot.isStepping = false; rFoot.isStepping = false;
        } else if (isCrawling) {
            const lfCrawl = new THREE.Vector3(state.pos.x, 0, state.pos.z)
                .addScaledVector(charRight, -0.18).addScaledVector(charFwd, -0.78 + crawlEval.lKneeDrive);
            lfCrawl.y = sampleHeight(lfCrawl.x, lfCrawl.z) + crawlEval.lFootLift;
            const rfCrawl = new THREE.Vector3(state.pos.x, 0, state.pos.z)
                .addScaledVector(charRight, 0.18).addScaledVector(charFwd, -0.78 + crawlEval.rKneeDrive);
            rfCrawl.y = sampleHeight(rfCrawl.x, rfCrawl.z) + crawlEval.rFootLift;
            lFoot.worldPos.copy(lfCrawl); rFoot.worldPos.copy(rfCrawl);
            lFoot.pos.copy(lfCrawl); rFoot.pos.copy(rfCrawl);
            lFoot.plantedPos.copy(lfCrawl); rFoot.plantedPos.copy(rfCrawl);
            lFoot.currentYaw = state.yaw; rFoot.currentYaw = state.yaw; lFoot.yaw = state.yaw; rFoot.yaw = state.yaw;
            lFoot.footPitch = -0.65; rFoot.footPitch = -0.65;
            lFoot.isStepping = crawlEval.lFootLift > 0.01; rFoot.isStepping = crawlEval.rFootLift > 0.01;
        } else if (wallEval) {
            lFoot.worldPos.copy(pelvisPos).addScaledVector(charRight, -0.14 - wallEval.rollBankRad * 0.25).addScaledVector(charFwd, wallEval.lFootStrideZ).add(new THREE.Vector3(0, -0.76 + wallEval.lFootLiftY, 0));
            rFoot.worldPos.copy(pelvisPos).addScaledVector(charRight, 0.14 - wallEval.rollBankRad * 0.25).addScaledVector(charFwd, wallEval.rFootStrideZ).add(new THREE.Vector3(0, -0.76 + wallEval.rFootLiftY, 0));
            lFoot.pos.copy(lFoot.worldPos); rFoot.pos.copy(rFoot.worldPos);
            lFoot.currentYaw = state.yaw; rFoot.currentYaw = state.yaw; lFoot.yaw = state.yaw; rFoot.yaw = state.yaw;
            lFoot.footPitch = -0.35; rFoot.footPitch = -0.35;
            lFoot.isStepping = true; rFoot.isStepping = true;
        } else if (state.vault.active) {
            const sweep = vaultBell * 0.34, tuck = vaultBell * 0.48;
            lFoot.worldPos.copy(pelvisPos).addScaledVector(charRight, -0.10 - sweep).addScaledVector(charFwd, 0.18 * vaultBell).add(new THREE.Vector3(0, -0.88 + tuck, 0));
            rFoot.worldPos.copy(pelvisPos).addScaledVector(charRight, 0.10 - sweep).addScaledVector(charFwd, 0.18 * vaultBell).add(new THREE.Vector3(0, -0.88 + tuck, 0));
            lFoot.pos.copy(lFoot.worldPos); rFoot.pos.copy(rFoot.worldPos);
        } else if (state.duelPose?.feet && state.grounded) {
            // duel.js places the feet, so a swordsman shuffles and lunges and never skates
            [lFoot, rFoot].forEach((foot, i) => {
                const d = state.duelPose.feet[i];
                foot.worldPos.set(d.x, d.y, d.z); foot.pos.copy(foot.worldPos); foot.plantedPos.copy(foot.worldPos);
                foot.targetPos.copy(foot.worldPos);
                foot.plantedYaw = foot.currentYaw = foot.yaw = d.yaw;
                foot.footPitch = d.lift > 0.005 ? -0.12 : 0;
                foot.isStepping = false; foot.settleActive = false;
            });
        } else if (state.grounded) {
            if (lFoot.settleCooldown > 0) lFoot.settleCooldown = Math.max(0, lFoot.settleCooldown - clampedDt);
            if (rFoot.settleCooldown > 0) rFoot.settleCooldown = Math.max(0, rFoot.settleCooldown - clampedDt);
            if (wishMag < 0.06 && speed < 0.35 && state.jumpPhase === 'NONE' && !mob.crawling) {
                const stSet = state.weaponStanceScratch;
                const activeStFoot = (stSet.useWeighted && !wp.active && !wp.guardActive) ? stSet.activeStance : null;
                // Without a weapon stance, stand like a person: relaxed with one foot a little ahead,
                // or, weapon in hand, in a staggered ready stance.
                const armedIdle = Boolean(state.weaponType && state.weaponType !== 'unarmed');
                const natural = activeStFoot || (wp.active ? null : (crouchCurve >= 0.2 ? CROUCH_FEET : (armedIdle ? READY_FEET : RELAXED_FEET)));
                const latW = natural ? (natural.latW ?? kmHip.HIP_HALF_WIDTH) : kmHip.HIP_HALF_WIDTH;
                const stagL = natural ? (natural.staggerL || 0) : 0;
                const stagR = natural ? (natural.staggerR || 0) : 0;
                // the back foot turns out further than the front one, which is what carries the weight
                const turnOut = (yaw, rear) => kClamp(yaw * (rear ? 1.5 : 1.0), -0.8, 0.8);
                const yawTargetL = state.yaw + (natural ? turnOut(natural.yawL || 0, stagL < stagR) : 0);
                const yawTargetR = state.yaw + (natural ? turnOut(natural.yawR || 0, stagR < stagL) : 0);
                const rawFootL = natural ? new THREE.Vector3(state.pos.x, state.posY, state.pos.z).addScaledVector(charRight, -latW).addScaledVector(charFwd, stagL) : lSocketXZ;
                const rawFootR = natural ? new THREE.Vector3(state.pos.x, state.posY, state.pos.z).addScaledVector(charRight, latW).addScaledVector(charFwd, stagR) : rSocketXZ;
                const desFootL = resolveSafeFootTarget(THREE, lSocketXZ, rawFootL, state.posY, sampleHeight);
                const desFootR = resolveSafeFootTarget(THREE, rSocketXZ, rawFootR, state.posY, sampleHeight);
                const lDist = Math.hypot(lFoot.worldPos.x - desFootL.x, lFoot.worldPos.z - desFootL.z);
                const rDist = Math.hypot(rFoot.worldPos.x - desFootR.x, rFoot.worldPos.z - desFootR.z);
                const lYawDiff = Math.abs(shortestAngleDiff(lFoot.currentYaw, yawTargetL));
                const rYawDiff = Math.abs(shortestAngleDiff(rFoot.currentYaw, yawTargetR));
                const lDistThr = (lFoot.settleCooldown || 0) > 0 ? 0.11 : 0.05;
                const rDistThr = (rFoot.settleCooldown || 0) > 0 ? 0.11 : 0.05;
                const lYawThr = (lFoot.settleCooldown || 0) > 0 ? 0.22 : 0.10;
                const rYawThr = (rFoot.settleCooldown || 0) > 0 ? 0.22 : 0.10;
                const lNeed = (lDist > lDistThr || lYawDiff > lYawThr) && !lFoot.settleActive && !inSwingL;
                const rNeed = (rDist > rDistThr || rYawDiff > rYawThr) && !rFoot.settleActive && !inSwingR;
                const canStartSettle = !lFoot.settleActive && !rFoot.settleActive;
                if (canStartSettle && (lNeed || rNeed)) {
                    const pickLeft = lNeed && (!rNeed || (lDist + lYawDiff * 0.15) >= (rDist + rYawDiff * 0.15));
                    const f = pickLeft ? lFoot : rFoot, sock = pickLeft ? desFootL : desFootR;
                    f.settleActive = true; f.settleTimer = 0; f.startPos.copy(f.worldPos); f.startPitch = f.footPitch;
                    f.targetYaw = pickLeft ? yawTargetL : yawTargetR;
                    f.settleGoalXZ = natural ? sock.clone() : null;
                    f.targetPos.copy(sock);
                }
            }
            if (wishMag > 0.20 && state.stoppingBlend < 0.35 && !wp.active) {
                if (lFoot.settleActive) { lFoot.settleActive = false; lFoot.settleGoalXZ = null; }
                if (rFoot.settleActive) { rFoot.settleActive = false; rFoot.settleGoalXZ = null; }
            }
            updateStudioFoot(lFoot, rFoot, lSocketXZ, lHipW, state.vel, speed, state.yawVel, lFoot.settleActive && lFoot.targetYaw !== undefined ? lFoot.targetYaw : state.yaw, charFwd, charRight, state.stepDuration, runBlend, crouchCurve, state.stoppingBlend, state.posY, { inSwing: inSwingL, swingProgress: progL, crouchRunBlend }, clampedDt);
            updateStudioFoot(rFoot, lFoot, rSocketXZ, rHipW, state.vel, speed, state.yawVel, rFoot.settleActive && rFoot.targetYaw !== undefined ? rFoot.targetYaw : state.yaw, charFwd, charRight, state.stepDuration, runBlend, crouchCurve, state.stoppingBlend, state.posY, { inSwing: inSwingR, swingProgress: progR, crouchRunBlend }, clampedDt);
            if (state.weaponStanceScratch?.useStancePose) {
                const sbFoot = state.weaponStanceScratch.sb;
                if (!lFoot.settleActive && !lFoot.isStepping) {
                    lFoot.footPitch = THREE.MathUtils.lerp(lFoot.footPitch, sbFoot.footPitchL || 0, Math.min(1, clampedDt * 10));
                }
                if (!rFoot.settleActive && !rFoot.isStepping) {
                    rFoot.footPitch = THREE.MathUtils.lerp(rFoot.footPitch, sbFoot.footPitchR || 0, Math.min(1, clampedDt * 10));
                }
            }
            if (state.jumpPhase === 'ANTIC' && state.jumpHeelPeel < -0.01) { lFoot.footPitch = state.jumpHeelPeel; rFoot.footPitch = state.jumpHeelPeel; }
        } else {
            let uAir = 0.5;
            if (externalPos) uAir = kClamp((state.extAirTime || 0) / 0.65, 0.10, 0.92);
            else if (state.vy > 1.15) uAir = kClamp(THREE.MathUtils.mapLinear(state.vy, JUMP_LAUNCH, 1.15, 0.0, 0.42), 0.0, 0.42);
            else if (state.vy > -0.85) uAir = THREE.MathUtils.mapLinear(state.vy, 1.15, -0.85, 0.42, 0.60);
            else uAir = kClamp(THREE.MathUtils.mapLinear(state.vy, -0.85, -JUMP_LAUNCH, 0.60, 1.0), 0.60, 1.0);
            lFoot.worldPos.copy(lHipW).addScaledVector(charFwd, sampleHermiteTrack(JUMP_AIR_TRACKS.lFwd, uAir)).add(new THREE.Vector3(0, sampleHermiteTrack(JUMP_AIR_TRACKS.lUp, uAir), 0));
            rFoot.worldPos.copy(rHipW).addScaledVector(charFwd, sampleHermiteTrack(JUMP_AIR_TRACKS.rFwd, uAir)).add(new THREE.Vector3(0, sampleHermiteTrack(JUMP_AIR_TRACKS.rUp, uAir), 0));
            lFoot.pos.copy(lFoot.worldPos); rFoot.pos.copy(rFoot.worldPos);
            lFoot.footPitch = sampleHermiteTrack(JUMP_AIR_TRACKS.lPitch, uAir); rFoot.footPitch = sampleHermiteTrack(JUMP_AIR_TRACKS.rPitch, uAir);
            lFoot.currentYaw = state.yaw; rFoot.currentYaw = state.yaw; lFoot.yaw = state.yaw; rFoot.yaw = state.yaw;
            lFoot.targetPos.set(lFoot.worldPos.x, groundY, lFoot.worldPos.z); rFoot.targetPos.set(rFoot.worldPos.x, groundY, rFoot.worldPos.z);
            lFoot.isStepping = true; rFoot.isStepping = true; lFoot.lastSlipMm = 0; rFoot.lastSlipMm = 0;
        }
        if (!dmgL.L_LEG.severed && rig.leftLeg) solveAndApplyStudioLeg(rig.leftLeg, lFoot, lHipW, charFwd, charRight, pelvisPosXZ, state.yawVel, phiL, clampedDt);
        if (!dmgL.R_LEG.severed && rig.rightLeg) solveAndApplyStudioLeg(rig.rightLeg, rFoot, rHipW, charFwd, charRight, pelvisPosXZ, state.yawVel, phiR, clampedDt);

        const stS = state.weaponStanceScratch;
        const stBreathPitch = stS.useWeighted ? stS.breathWave * 0.015 * stS.stanceWeight : 0;
        const walkSpeedNormLean = kClamp(speed / KINEMATICS_CONSTANTS.WALK_SPEED, 0, 1);
        const walkDropScaleLean = 0.30 + 0.70 * walkSpeedNormLean;
        const walkPoiseLean = moveWeight * walkDropScaleLean * 0.045 * (1.0 - effCrouchCurve);
        const standSprintLean = runBlend * (1.0 - effCrouchCurve) * 0.40;
        const crouchLean = effCrouchCurve * THREE.MathUtils.lerp(0.55, 0.45, state.crouchSprintBlend);
        const stanceBaseLean = state.stance === 'tactical' ? stanceCfg.baseLean * 0.35 : 0.0;
        const animeLeanExtra = (state.locomotionPostureStyle === 'anime' && !weaponCfg.isUnarmed && state.weaponType !== 'unarmed' && speed > 0.15 && !state.carry?.active && !isCrawling && !overrideAct && !combo.active)
            ? evalAnimeLocomotionPosture(state.weaponType, state.offHandType, runBlend, speed, animPhase).leanRad * 0.55
            : 0;
        const baseFwdLean = (walkPoiseLean + standSprintLean + crouchLean + state.accelDrive * 0.12 + stanceBaseLean + animeLeanExtra + inj * 0.14) * state.leanScale + (stS.useWeighted ? stS.stTorsoPitch : comboTorsoPitch) + stBreathPitch;
        const totalSpinePitchCmd = isCrawling ? 0.05 : ((state.jumpPhase !== 'NONE' && !state.isMounted) ? (state.jumpTorsoPitch + comboTorsoPitch) : baseFwdLean);
        const tailAngle = softStopAsym(totalSpinePitchCmd * 0.22, -5 * Math.PI / 180, 18 * Math.PI / 180);
        if (rig.tailbone) rig.tailbone.rotation.x = tailAngle;
        if (rig.tailboneWheel) rig.tailboneWheel.rotation.x = tailAngle * 1.35;

        const cupSwayLim = [4.5, 5.0, 4.5, 3.5], cupTwistShare = [0.20, 0.25, 0.30, 0.25], cupPitchShare = [0.24, 0.26, 0.26, 0.24];
        let accumPitch = tailAngle, accumRoll = rig.pelvis.rotation.z;
        const nestCompress = kClamp(-state.landSpringY * 0.03, 0, 0.008) + state.jumpSpineWave * 0.004;
        if (rig.chest) rig.chest.rotation.set(0, 0, 0);
        if (Array.isArray(rig.spineSegs) && rig.spineSegs.length === 4) {
            const mWave = state.magic?.active ? state.magic.pose?.spineWave : null;
            for (let k = 0; k < 4; k++) {
                const seg = rig.spineSegs[k];
                const lagPhi = state.gearAngle - (k + 1) * 0.22;
                const waveRoll = mWave ? (k < 2 ? mWave.lumbarRoll * 0.55 : mWave.thoracicRoll * 0.55) : 0;
                const wavePitch = mWave ? (k < 2 ? mWave.lumbarPitch * 0.45 : mWave.thoracicPitch * 0.45) : 0;
                const swayCmd = (-Math.cos(lagPhi) * THREE.MathUtils.lerp(0.04, 0.06, runBlend) * moveWeight - state.bankRoll * 0.22 + comboTorsoRoll * 0.5) * (sp.spineCupSway ?? 1.0) + (stS.useWeighted ? stS.stSpineRoll * cupTwistShare[k] * 1.15 : 0) + (blkZoneActive.torsoTurnRad || 0.3) * 0.09 * blkBlend;
                const swayLimRad = (cupSwayLim[k] * Math.PI) / 180;
                const cupRoll = softStopAsym(swayCmd, -swayLimRad, swayLimRad) + waveRoll;
                const cupPitchRaw = (totalSpinePitchCmd - tailAngle) * cupPitchShare[k] * (1 + state.jumpSpineWave * 0.16 * (3 - k) / 3) + 0.032 * blkBlend + wavePitch;
                const cupPitch = softStopAsym(cupPitchRaw, -0.10, 0.30);
                const yawBase = stS.useWeighted ? (-pelvisTwist * 1.9 * (wp.active ? 0 : 1) + stS.stSpineTwist) : (-pelvisTwist * 1.9 + comboYawTorque * 0.75);
                const cupYaw = yawBase * cupTwistShare[k] * (0.6 + 0.4 * (sp.spineCupSway ?? 1.0)) + (blkZoneActive.torsoTurnRad || 0.3) * 0.24 * blkBlend;
                seg.rotation.order = 'YXZ';
                seg.rotation.set(cupPitch, cupYaw, cupRoll);
                if (k > 0 && !rig.isFemaleMannequin) seg.position.y = [0.068, 0.072, 0.078][k - 1] - 0.006 - nestCompress;
                accumPitch += cupPitch; accumRoll += cupRoll;
            }
        }
        state.currentTorsoPitch = accumPitch;
        state.currentTorsoRoll = accumRoll;
        state.telSpinePitchDeg = THREE.MathUtils.radToDeg(accumPitch);
        state.telSpineSwayDeg = THREE.MathUtils.radToDeg(accumRoll);

        state.neckPitchVel += (-state.neckPitchSpring * 150 - state.neckPitchVel * 14) * clampedDt;
        state.neckPitchSpring += state.neckPitchVel * clampedDt;
        state.neckRollVel += (-state.neckRollSpring * 140 - state.neckRollVel * 14) * clampedDt;
        state.neckRollSpring += state.neckRollVel * clampedDt;

        const stab = sp.neckStab ?? 1.0;
        const neckPitch = softStopAsym((-accumPitch * 0.72 + state.neckPitchSpring * 0.15 + stS.stHeadPitch * 0.45) * stab, -22 * Math.PI / 180, 28 * Math.PI / 180);
        const neckRoll = softStopAsym((-accumRoll * 0.72 + state.neckRollSpring * 0.12 + stS.stHeadRoll * 0.35) * stab, -18 * Math.PI / 180, 18 * Math.PI / 180);
        if (rig.neckPitchGroup) rig.neckPitchGroup.rotation.x = neckPitch;
        if (rig.neckRollGroup) rig.neckRollGroup.rotation.z = neckRoll;
        if (rig.neckPitchWheel) rig.neckPitchWheel.rotation.x = neckPitch * 1.4;
        if (rig.neckRollWheel) rig.neckRollWheel.rotation.y = neckRoll * 1.4;

        const headPitch = isCrawling
            ? crawlEval.headLoSPitch
            : softStopAsym(-(accumPitch + neckPitch) * 0.65 * stab + (isMenacingWalk ? 0.12 : 0) + stS.stHeadPitch * 0.55, -12 * Math.PI / 180, 12 * Math.PI / 180);
        const headRoll = softStopAsym(-(accumRoll + neckRoll) * 0.65 * stab + stS.stHeadRoll * 0.55, -10 * Math.PI / 180, 10 * Math.PI / 180);
        const autoLookYaw = kClamp(state.yawVel * 0.085, -0.55, 0.55);
        const gazeLockYaw = (stS.useWeighted && (stS.isIdleWeapon || wp.active) && !wp.guardActive) ? -(stS.stPelvisTwist + stS.stSpineTwist * 0.65) * 0.85 : 0;
        const manualLookYaw = THREE.MathUtils.degToRad(sp.headYawDeg ?? 0);
        const headYaw = kClamp(Math.abs(sp.headYawDeg ?? 0) > 0.5 ? manualLookYaw : (autoLookYaw + gazeLockYaw), -98 * Math.PI / 180, 98 * Math.PI / 180);
        // keep the eyes on the horizon when the body tips forward into a crouch
        rig.head.rotation.set(headPitch - crouchLean * 0.6, headYaw, headRoll);
        state.telNeckPitchDeg = THREE.MathUtils.radToDeg(neckPitch);
        state.telNeckRollDeg = THREE.MathUtils.radToDeg(neckRoll);
        state.telHeadYawDeg = THREE.MathUtils.radToDeg(headYaw);

        rig.root.updateMatrixWorld(true);
        if (state.gizmosOn && rig.gizmos && rig.gizmos.gizmoGroup?.visible) {
            const gz = rig.gizmos;
            gz.fig8Line.position.set(pelvisPos.x, pelvisPos.y + 0.04, pelvisPos.z);
            gz.fig8Line.rotation.y = state.yaw;
            const dL = new THREE.Vector3(Math.sin(phiL) * 0.08, -Math.cos(2 * phiL) * 0.04, 0).applyAxisAngle(WORLD_UP, state.yaw);
            const dR = new THREE.Vector3(Math.sin(phiR) * 0.08, -Math.cos(2 * phiR) * 0.04, 0).applyAxisAngle(WORLD_UP, state.yaw);
            gz.fig8DotL.position.copy(gz.fig8Line.position).add(dL);
            gz.fig8DotR.position.copy(gz.fig8Line.position).add(dR);
            const nodes = [rig.tailbone, rig.spineSegs[0], rig.spineSegs[1], rig.spineSegs[2], rig.spineSegs[3], rig.neck, rig.head];
            const tmp = new THREE.Vector3();
            for (let i = 0; i < nodes.length; i++) {
                if (nodes[i]) nodes[i].getWorldPosition(tmp);
                tmp.addScaledVector(charFwd, -0.14);
                gz.spineLinePos[i * 3] = tmp.x; gz.spineLinePos[i * 3 + 1] = tmp.y; gz.spineLinePos[i * 3 + 2] = tmp.z;
            }
            gz.spineLine.geometry.attributes.position.needsUpdate = true;
        }
        if (rig.gizmos?.loomisRulerGroup?.visible) {
            const gz = rig.gizmos;
            if (gz.loomisTicksGroup) {
                gz.loomisTicksGroup.position.set(state.pos.x, state.posY, state.pos.z);
                gz.loomisTicksGroup.rotation.y = state.yaw;
            }
            if (gz.neckPlumbLine && gz.neckPlumbPos && rig.neck) {
                const nPos = new THREE.Vector3();
                rig.neck.getWorldPosition(nPos);
                const gY = sampleHeight(nPos.x, nPos.z);
                gz.neckPlumbPos[0] = nPos.x; gz.neckPlumbPos[1] = nPos.y; gz.neckPlumbPos[2] = nPos.z;
                gz.neckPlumbPos[3] = nPos.x; gz.neckPlumbPos[4] = gY;     gz.neckPlumbPos[5] = nPos.z;
                gz.neckPlumbLine.geometry.attributes.position.needsUpdate = true;
            }
        }
        return { crouchCurve, effCrouchCurve, crouchRunBlend, charFwd, charRight: charRight.clone().negate(), speed, weaponCfg, inj, animPhase, accumPitch, moveWeight, runBlend };
    }

    function computeSheathWorldFrame(chestWorldPos, chestWorldQuat, extraPitch = 0, extraZ = 0) {
        const km = getKM();
        const hipOffX = km.SHOULDER_HALF_WIDTH * 1.08 + 0.032;
        const scabPosW = new THREE.Vector3(hipOffX, -0.22, 0.14 + extraZ).applyQuaternion(chestWorldQuat).add(chestWorldPos);
        const scabQuat = chestWorldQuat.clone()
            .multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, Math.PI + 0.18))
            .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, 0.36 + extraPitch))
            .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, Math.PI * 0.94));
        return { scabPosW, scabQuat };
    }

    function computeNaturalWalkRunArms({ speed, moveWeight, runBlend, crouchRunBlend, effCrouchCurve, breathWave = 0 }) {
        const kmArm = getKM();
        const shHalf = kmArm.SHOULDER_HALF_WIDTH ?? 0.215;
        const armReach = (kmArm.ARM_L1 ?? 0.305) + (kmArm.ARM_L2 ?? 0.265);
        const reachScale = armReach / 0.570;
        const shLat = shHalf + 0.020;
        const hangY = -armReach * 0.978;

        const walkSpeedNorm = kClamp(speed / KINEMATICS_CONSTANTS.WALK_SPEED, 0, 1);
        const walkArmScale = 0.35 + 0.65 * walkSpeedNorm;
        const swMult = state.swingScale ?? 1.0;
        const armPhase = state.curveMode === 'stepped'
            ? (Math.floor((state.gearAngle / (Math.PI * 2)) * 12) / 12) * (Math.PI * 2)
            : state.gearAngle;
        const armOsc = Math.cos(armPhase - 0.16) * moveWeight;
        const lPump = armOsc;
        const rPump = -armOsc;
        const kneelWalk = effCrouchCurve * (1.0 - state.crouchSprintBlend);
        const wAmpF = THREE.MathUtils.lerp(0.19, 0.105, kneelWalk) * swMult * reachScale;
        const wAmpB = THREE.MathUtils.lerp(0.215, 0.105, kneelWalk) * swMult * reachScale;

        const lF = Math.max(0, lPump) * walkArmScale, lB = Math.max(0, -lPump) * walkArmScale;
        const rF = Math.max(0, rPump) * walkArmScale, rB = Math.max(0, -rPump) * walkArmScale;

        const wL_R = -(shLat - lF * 0.010 + lB * 0.004);
        const wR_R =  (shLat - rF * 0.010 + rB * 0.004);
        const wL_Y = hangY + (lF * 0.042 + lB * 0.020 + breathWave * 0.003 + kneelWalk * 0.045) * reachScale;
        const wR_Y = hangY + (rF * 0.042 + rB * 0.020 + breathWave * 0.003 + kneelWalk * 0.045) * reachScale;
        const wL_Z = 0.005 + lF * wAmpF - lB * wAmpB;
        const wR_Z = 0.005 + rF * wAmpF - rB * wAmpB;
        const wL_eR = -(shLat + 0.010) - lB * 0.006, wR_eR = (shLat + 0.010) + rB * 0.006;
        const wL_eZ = -0.22 - lB * 0.08,    wR_eZ = -0.22 - rB * 0.08;

        const evalRunArm = (sideSign, pump, crRun) => {
            const pF = Math.max(0, pump), pB = Math.max(0, -pump);
            const hR = sideSign * THREE.MathUtils.lerp(THREE.MathUtils.lerp(shLat, Math.max(0.12, shHalf * 0.72), pF), shLat + 0.016, pB);
            const crY = crRun * -0.055;
            const crZ = crRun * -0.04;
            const hY = (-0.32 + pF * 0.30 * swMult - pB * 0.02 * swMult + crY) * reachScale;
            const hZ = (0.14 + pF * 0.20 * swMult - pB * 0.46 * swMult + crZ) * reachScale;
            const eR = sideSign * (shLat + 0.026 + pB * 0.022);
            const eY = (-0.26 - pF * 0.09 + pB * 0.10 + crY * 0.5) * reachScale;
            const eZ = -0.24 + pF * 0.11 - pB * 0.15;
            return { hR, hY, hZ, eR, eY, eZ };
        };

        const gaitRun = Math.max(runBlend, crouchRunBlend);
        const rArmL = evalRunArm(-1, lPump, crouchRunBlend);
        const rArmR = evalRunArm( 1, rPump, crouchRunBlend);

        const guard = effCrouchCurve * (1.0 - state.crouchSprintBlend) * (1.0 - gaitRun);
        const lGuard = new THREE.Vector3(-0.27 * reachScale, (-0.35 + lPump * 0.03) * reachScale, (0.34 + lPump * 0.05) * reachScale);
        const rGuard = new THREE.Vector3(0.29 * reachScale, (-0.45 + rPump * 0.03) * reachScale, (0.12 + rPump * 0.05) * reachScale);

        return {
            armOsc,
            walkArmScale,
            gaitRun,
            lHandRel: new THREE.Vector3(
                THREE.MathUtils.lerp(wL_R, rArmL.hR, gaitRun),
                THREE.MathUtils.lerp(wL_Y, rArmL.hY, gaitRun),
                THREE.MathUtils.lerp(wL_Z, rArmL.hZ, gaitRun)
            ).lerp(lGuard, guard),
            rHandRel: new THREE.Vector3(
                THREE.MathUtils.lerp(wR_R, rArmR.hR, gaitRun),
                THREE.MathUtils.lerp(wR_Y, rArmR.hY, gaitRun),
                THREE.MathUtils.lerp(wR_Z, rArmR.hZ, gaitRun)
            ).lerp(rGuard, guard),
            lPolePosRel: new THREE.Vector3(
                THREE.MathUtils.lerp(wL_eR, rArmL.eR, gaitRun),
                THREE.MathUtils.lerp(-0.24, rArmL.eY, gaitRun),
                THREE.MathUtils.lerp(wL_eZ, rArmL.eZ, gaitRun)
            ),
            rPolePosRel: new THREE.Vector3(
                THREE.MathUtils.lerp(wR_eR, rArmR.eR, gaitRun),
                THREE.MathUtils.lerp(-0.24, rArmR.eY, gaitRun),
                THREE.MathUtils.lerp(wR_eZ, rArmR.eZ, gaitRun)
            )
        };
    }

    function computeSafeArmPole(shW, handW, charFwd, charLeft, basePoleW, isLeft) {
        const p = basePoleW.clone();
        if (p.lengthSq() < 1e-6) p.copy(charLeft).multiplyScalar(isLeft ? 0.72 : -0.72).addScaledVector(WORLD_UP, -0.62).addScaledVector(charFwd, 0.14);
        p.normalize();
        const handCross = (handW.x - shW.x) * charLeft.x + (handW.z - shW.z) * charLeft.z;
        const crossNeed = isLeft ? Math.max(0, -handCross - 0.08) : Math.max(0, handCross - 0.08);
        if (crossNeed > 0.01) {
            const sideDir = charLeft.clone().multiplyScalar(isLeft ? 1 : -1);
            const uArm = handW.clone().sub(shW);
            if (uArm.lengthSq() > 1e-6) {
                uArm.normalize();
                const outOrtho = sideDir.clone().addScaledVector(uArm, -sideDir.dot(uArm));
                if (outOrtho.lengthSq() > 1e-5) {
                    outOrtho.normalize().addScaledVector(WORLD_UP, -0.18).normalize();
                    p.lerp(outOrtho, Math.min(0.95, crossNeed * 2.6)).normalize();
                } else {
                    p.lerp(sideDir, Math.min(0.95, crossNeed * 2.4)).normalize();
                }
            }
        }
        const lat = p.dot(charLeft);
        if (isLeft && lat < 0.36) p.addScaledVector(charLeft, (0.44 - lat));
        else if (!isLeft && lat > -0.36) p.addScaledVector(charLeft, (-0.44 - lat));
        const handFwd = (handW.x - shW.x) * charFwd.x + (handW.z - shW.z) * charFwd.z;
        const handUp = handW.y - shW.y;
        const poleFwd = p.dot(charFwd);
        if (crossNeed <= 0.05 && handFwd > -0.06 && handUp < 0.24 && poleFwd < 0.04) {
            p.addScaledVector(charFwd, (0.18 - poleFwd));
        }
        const poleUp = p.dot(WORLD_UP);
        if (crossNeed <= 0.05 && handUp < 0.14 && poleUp > 0.22) {
            p.addScaledVector(WORLD_UP, (-0.38 - poleUp));
        }
        return p.normalize();
    }

    function solveWeightedWeaponArms({ charFwd, charRight, speed, weaponCfg, animPhase, moveAmp, moveWeight = moveAmp, runBlend, effCrouchCurve = 0, crouchRunBlend = 0, dtStep, chestWorldPos, chestWorldQuat, lShW, rShW, lHandTarget, mob, dmgL }) {
        const kmArm = getKM();
        const trueCharRight = charRight.clone().negate();
        const shMid = chestWorldPos.clone().add(new THREE.Vector3(0, kmArm.SHOULDER_Y_LOCAL ?? 0.135, kmArm.SHOULDER_Z_LOCAL ?? 0).applyQuaternion(chestWorldQuat));
        const shRel = (r, u, f) => shMid.clone().addScaledVector(trueCharRight, r).addScaledVector(WORLD_UP, u).addScaledVector(charFwd, f);
        const toWDir = (r, u, f) => new THREE.Vector3().addScaledVector(trueCharRight, r).addScaledVector(WORLD_UP, u).addScaledVector(charFwd, f).normalize();

        const wp = state.weaponPhysics;
        const cat = getWeaponCategoryForType(state.weaponType) || 'greatsword';
        const isGs = cat === 'greatsword';
        const stS = state.weaponStanceScratch || {};
        const activeSt = getActiveStanceDef();
        const sb = wp.stanceBlend;
        const effStyle = wp.combatStyle ?? 0.35;
        const effIntent = wp.intent ?? 0.25;
        const bob = stS.isIdleWeapon ? (stS.breathWave || 0) * 0.012 : Math.sin(animPhase * 2) * 0.011 * moveAmp;
        const swayX = stS.isIdleWeapon ? (stS.fidgetShift || 0) * 0.65 : Math.sin(animPhase) * 0.012 * moveAmp;
        const nat = computeNaturalWalkRunArms({ speed, moveWeight, runBlend, crouchRunBlend, effCrouchCurve, breathWave: stS.breathWave || 0 });

        const handRelDes = new THREE.Vector3(0.05, -0.13, 0.34);
        const bladeRelDes = new THREE.Vector3(-0.04, 0.34, 0.94);
        const edgeRelDes = new THREE.Vector3(0.0, -0.92, 0.36);
        const freeLeftRel = new THREE.Vector3(-0.28, -0.34, 0.10);
        const elPoleLRel = new THREE.Vector3(-0.64, -0.35, -0.45);
        let twoHandW = 1.0, clampTipNow = false, targetElLift = 0.0, stanceElOutR = 0.0, allowTrail = false;

        if (wp.active) {
            const mv = getMoveDef(cat, wp.moveKey);
            const u = wp.uCur;
            sampleVecTrack(THREE, mv.hand, u, handRelDes);
            sampleDirTrack(THREE, mv.blade, u, bladeRelDes);
            sampleDirTrack(THREE, mv.edge, u, edgeRelDes);
            twoHandW = mv.twoHand;
            if (mv.isSlam) { freeLeftRel.set(-0.34, 0.06, -0.44); clampTipNow = u > 0.38 && u < 0.86; }
            else {
                if (mv.freeLeft) freeLeftRel.set(mv.freeLeft[0], mv.freeLeft[1], mv.freeLeft[2]);
                else freeLeftRel.set(-0.26, -0.32, 0.12);
                clampTipNow = Boolean(mv.clampTip && u > (mv.clampStart ?? 0.45) && u < (mv.clampEnd ?? 0.88));
            }
            targetElLift = wp.elbowLiftR;
            allowTrail = Boolean(mv.trailRange && u >= mv.trailRange[0] && u <= mv.trailRange[1]);
            const cE = wp.entry;
            if (cE && wp.wEntry > 0.001) {
                const tIn = 1.0 - wp.wEntry;
                handRelDes.copy(new THREE.Vector3(cE.handR, cE.handU, cE.handF)).lerp(handRelDes, tIn);
                blendBladeDirSafe(THREE, new THREE.Vector3(cE.bladeR, cE.bladeU, cE.bladeF), bladeRelDes, tIn, bladeRelDes);
                slerpDir3(THREE, new THREE.Vector3(cE.edgeR, cE.edgeU, cE.edgeF), edgeRelDes, tIn, edgeRelDes);
                freeLeftRel.copy(new THREE.Vector3(cE.freeLR, cE.freeLU, cE.freeLF)).lerp(freeLeftRel, tIn);
                elPoleLRel.copy(new THREE.Vector3(cE.elPoleLR, cE.elPoleLU, cE.elPoleLF)).lerp(elPoleLRel, tIn).normalize();
                twoHandW = THREE.MathUtils.lerp(cE.twoHandW, twoHandW, tIn);
                targetElLift = THREE.MathUtils.lerp(cE.elLift, targetElLift, tIn);
                stanceElOutR = THREE.MathUtils.lerp(cE.elOutR, stanceElOutR, tIn);
                if (cE.bladeU < -0.35 && u < 0.16) clampTipNow = true;
            }
            if (activeSt && wp.wRec > 0.001) {
                handRelDes.lerp(new THREE.Vector3(sb.handR, sb.handU, sb.handF), wp.wRec);
                blendRecoverBladeDir(THREE, bladeRelDes, new THREE.Vector3(sb.bladeR, sb.bladeU, sb.bladeF), wp.wRec, bladeRelDes);
                slerpDir3(THREE, edgeRelDes, new THREE.Vector3(sb.edgeR, sb.edgeU, sb.edgeF), wp.wRec, edgeRelDes);
                freeLeftRel.lerp(new THREE.Vector3(sb.freeLR, sb.freeLU, sb.freeLF), wp.wRec);
                elPoleLRel.lerp(new THREE.Vector3(sb.elPoleLR, sb.elPoleLU, sb.elPoleLF), wp.wRec).normalize();
                twoHandW = THREE.MathUtils.lerp(twoHandW, sb.twoHandW, wp.wRec);
                targetElLift = THREE.MathUtils.lerp(targetElLift, sb.elLift, wp.wRec);
                stanceElOutR = THREE.MathUtils.lerp(stanceElOutR, sb.elOutR, wp.wRec);
                if (sb.clampTip > 0.45 && wp.wRec > 0.5) clampTipNow = true;
            }
        } else if (wp.guardBlend > 0.25) {
            handRelDes.set(0.02, -0.04 + bob * 0.4, 0.40);
            bladeRelDes.set(-0.30, 0.86, THREE.MathUtils.lerp(0.42, 0.24, effIntent)).normalize();
            edgeRelDes.set(-0.12, 0.36, 0.92).normalize();
            twoHandW = 1.0; targetElLift = 0.06; freeLeftRel.set(-0.18, 0.0, 0.34);
        } else if (activeSt) {
            const moveCarryMix = kClamp((speed - 0.35) / 1.4, 0, 1) * (1.0 - activeSt.carryScale);
            const carryRelax = kSmoothstep(1.2, 3.4, speed) * (1.0 - (activeSt.carryScale ?? 0.5) * 0.35);
            const carryH = isGs ? [0.08, -0.10, 0.34] : [0.06, -0.11, 0.34];
            const carryB = isGs ? [-0.22, 0.38, 0.90] : [-0.08, 0.34, 0.92];
            const carryE = isGs ? [0.0, 0.72, 0.68] : [0.0, -0.90, 0.36];
            handRelDes.set(THREE.MathUtils.lerp(sb.handR, carryH[0], moveCarryMix) + swayX * 0.4, THREE.MathUtils.lerp(sb.handU, carryH[1], moveCarryMix) + bob, THREE.MathUtils.lerp(sb.handF, carryH[2], moveCarryMix));
            bladeRelDes.set(THREE.MathUtils.lerp(sb.bladeR, carryB[0], moveCarryMix), THREE.MathUtils.lerp(sb.bladeU, carryB[1], moveCarryMix), THREE.MathUtils.lerp(sb.bladeF, carryB[2], moveCarryMix)).normalize();
            edgeRelDes.set(THREE.MathUtils.lerp(sb.edgeR, carryE[0], moveCarryMix), THREE.MathUtils.lerp(sb.edgeU, carryE[1], moveCarryMix), THREE.MathUtils.lerp(sb.edgeF, carryE[2], moveCarryMix)).normalize();
            twoHandW = THREE.MathUtils.lerp(sb.twoHandW, 1.0, moveCarryMix);
            freeLeftRel.set(sb.freeLR, sb.freeLU + bob * 0.35, sb.freeLF);
            elPoleLRel.set(sb.elPoleLR, sb.elPoleLU, sb.elPoleLF).normalize();
            targetElLift = THREE.MathUtils.lerp(sb.elLift, 0.0, moveCarryMix);
            stanceElOutR = THREE.MathUtils.lerp(sb.elOutR, 0.0, moveCarryMix);
            clampTipNow = sb.clampTip > 0.45 && speed < 0.85;

            if (effCrouchCurve < 0.2 && twoHandW < 0.5 && freeLeftRel.y <= -0.36) {
                freeLeftRel.set(
                    THREE.MathUtils.lerp(freeLeftRel.x, -0.236, 0.60),
                    THREE.MathUtils.lerp(freeLeftRel.y, -0.554, 0.85),
                    THREE.MathUtils.lerp(freeLeftRel.z, 0.005, 0.60)
                );
                elPoleLRel.set(-0.08, -0.74, -0.67).normalize();
                if (isGs && moveWeight > 0.25) {
                    targetElLift = THREE.MathUtils.lerp(targetElLift, targetElLift + 0.04, moveWeight * 0.5);
                }
            }
            if (nat.gaitRun > 0.1) {
                twoHandW *= (1.0 - carryRelax * 0.55);
            }
            const offIsHanging = freeLeftRel.y <= -0.36;
            if (offIsHanging) {
                const offLift = (Math.max(0, nat.armOsc) * 0.036 + Math.max(0, -nat.armOsc) * 0.018) * nat.walkArmScale;
                freeLeftRel.y += offLift;
                freeLeftRel.z += nat.armOsc * 0.16 * nat.walkArmScale * (1 - twoHandW);
                elPoleLRel.z -= Math.max(0, -nat.armOsc) * 0.08 * nat.walkArmScale;
                if (elPoleLRel.lengthSq() > 1e-6) elPoleLRel.normalize();
                if (nat.gaitRun > 0.02 && twoHandW < 0.85) {
                    const runMix = nat.gaitRun * (1 - twoHandW);
                    freeLeftRel.lerp(nat.lHandRel, runMix);
                    const runPoleDir = shRel(nat.lPolePosRel.x, nat.lPolePosRel.y, nat.lPolePosRel.z).sub(lShW).normalize();
                    const curPoleW = toWDir(elPoleLRel.x, elPoleLRel.y, elPoleLRel.z).lerp(runPoleDir, runMix).normalize();
                    elPoleLRel.set(curPoleW.dot(trueCharRight), curPoleW.dot(WORLD_UP), curPoleW.dot(charFwd)).normalize();
                }
            } else if (moveWeight > 0.15) {
                freeLeftRel.y += 0.02;
                if (nat.gaitRun > 0.15 && twoHandW < 0.5) {
                    const runMix = nat.gaitRun * (1.0 - (activeSt.carryScale ?? 0.5) * 0.45) * (1 - twoHandW);
                    freeLeftRel.lerp(nat.lHandRel, runMix);
                }
            }
        }
        wp.idleElLiftCur = THREE.MathUtils.lerp(wp.idleElLiftCur, targetElLift, Math.min(1, dtStep * 10));
        const elLiftUse = wp.active ? targetElLift : wp.idleElLiftCur;
        const rawPoleElbR = trueCharRight.clone().multiplyScalar(0.76 + stanceElOutR)
            .addScaledVector(WORLD_UP, -0.58 + elLiftUse * 0.92)
            .addScaledVector(charFwd, -0.20 + Math.max(0, -elLiftUse) * 0.45).normalize();
        const rHandDesW = shRel(handRelDes.x, handRelDes.y, handRelDes.z);
        const bladeDesW = toWDir(bladeRelDes.x, bladeRelDes.y, bladeRelDes.z);
        const edgeDesW = toWDir(edgeRelDes.x, edgeRelDes.y, edgeRelDes.z);
        const poleElbR = computeSafeArmPole(rShW, rHandDesW, charFwd, charRight, rawPoleElbR, false);

        keepHandOutsideTorso(rHandDesW, rig.pelvis.position, kmArm.HAND_TORSO_CLEARANCE || 0.24);
        if (rig.leftShoulderExo || state.shoulderExo.rhythmScale > 0.001) {
            updateScapulaSocket(THREE, rig.chest, rig.rightArm.shoulder, rig.rightShoulderExo, state.shoulderExo.offR, false, rHandDesW, state.shoulderExo.rhythmScale, dtStep, rShW);
            rig.chest.updateMatrixWorld(true);
        }
        if (!dmgL.R_ARM.severed) {
            solveAndApplyArm(THREE, rig.rightArm, rShW, rHandDesW, poleElbR, chestWorldQuat, state.smoothedQuats.rArm, Math.min(1, Math.max(0.68, dtStep * 38)), kmArm);
        }
        rig.rightArm.shoulder.updateMatrixWorld(true);
        if (rig.rightShoulderExo) {
            rig.rightShoulderExo.root.visible = Boolean(state.shoulderExo.visible);
            state.shoulderExo.resR = updateShoulderMechanism(THREE, rig.rightShoulderExo, rig.chest, rig.rightArm, false, state.shoulderExo.mode, state.gizmosOn);
        }
        const handWorldPos = new THREE.Vector3();
        rig.rightArm.hand.getWorldPosition(handWorldPos);

        const activeRoot = weaponCfg.isTwoHand ? rig.twoHandWeaponRoot : rig.oneHandWeaponRoot;
        activeRoot.position.copy(handWorldPos);
        const bladeLen = weaponCfg.bladeLen || (isGs ? 1.24 : 0.98);
        const clampDirAboveFloor = (dirVec) => {
            const probeTip = handWorldPos.clone().addScaledVector(dirVec, bladeLen);
            const floorY = sampleHeight(probeTip.x, probeTip.z) + 0.032;
            if (probeTip.y < floorY) {
                const minDirY = kClamp((floorY - handWorldPos.y) / Math.max(0.1, bladeLen), -0.98, 0.98);
                const horizLen = Math.hypot(dirVec.x, dirVec.z);
                const targetHoriz = Math.sqrt(Math.max(1e-6, 1 - minDirY * minDirY));
                if (horizLen > 1e-5) {
                    const sH = targetHoriz / horizLen;
                    dirVec.set(dirVec.x * sH, minDirY, dirVec.z * sH);
                } else {
                    dirVec.set(0, minDirY, targetHoriz);
                }
                return true;
            }
            return false;
        };

        const desDir = bladeDesW.clone().normalize();
        if (clampTipNow) clampDirAboveFloor(desDir);

        const mass = isGs ? 1.0 : 0.44;
        const baseStiff = THREE.MathUtils.lerp(isGs ? 62 : 175, isGs ? 210 : 340, effStyle);
        const baseDamp = THREE.MathUtils.lerp(isGs ? 8.5 : 13.0, isGs ? 19.0 : 25.0, effStyle);
        const stiff = wp.active ? (isGs ? baseStiff * 1.85 : baseStiff * 1.45) : baseStiff;
        const damp = wp.active ? (isGs ? baseDamp * 0.92 : baseDamp * 0.68) : baseDamp;
        const maxAngSpd = isGs ? (wp.active ? 34 : 24) : 46;

        const torqueAxis = new THREE.Vector3().crossVectors(wp.bladeDir, desDir);
        const angErr = Math.asin(kClamp(torqueAxis.length(), 0, 1));
        const dotErr = wp.bladeDir.dot(desDir);
        if (torqueAxis.lengthSq() > 1e-8) {
            torqueAxis.normalize();
            const signedErr = dotErr < 0 ? (Math.PI - angErr) : angErr;
            wp.bladeAngVel.addScaledVector(torqueAxis.multiplyScalar(signedErr * stiff / (0.6 + mass * 0.4)), dtStep);
        }
        wp.bladeAngVel.multiplyScalar(Math.max(0, 1 - damp * dtStep));
        if (wp.bladeAngVel.length() > maxAngSpd) wp.bladeAngVel.setLength(maxAngSpd);
        const dAng = wp.bladeAngVel.length() * dtStep;
        if (dAng > 1e-5) wp.bladeDir.applyAxisAngle(wp.bladeAngVel.clone().divideScalar(wp.bladeAngVel.length()), dAng).normalize();
        if (clampTipNow && clampDirAboveFloor(wp.bladeDir)) {
            wp.bladeAngVel.multiplyScalar(0.35);
        }
        let targetEdge = edgeDesW.clone().normalize();
        const tipNow = handWorldPos.clone().addScaledVector(wp.bladeDir, bladeLen);
        const tipVel = dtStep > 1e-5 ? tipNow.clone().sub(wp.prevTipWorld).divideScalar(dtStep) : new THREE.Vector3();
        wp.tipSpeed = tipVel.length();
        if (allowTrail && wp.tipSpeed > 2.2) targetEdge.lerp(tipVel.clone().normalize(), 0.50).normalize();
        wp.edgeDir.lerp(targetEdge, Math.min(1, dtStep * (wp.active ? 26 : 14))).normalize();

        const flatN = new THREE.Vector3().crossVectors(wp.bladeDir, wp.edgeDir);
        if (flatN.lengthSq() < 1e-6) { flatN.crossVectors(wp.bladeDir, WORLD_UP); if (flatN.lengthSq() < 1e-6) flatN.set(1, 0, 0); }
        flatN.normalize();
        const orthoEdge = new THREE.Vector3().crossVectors(flatN, wp.bladeDir).normalize();
        const mW = new THREE.Matrix4().makeBasis(flatN, orthoEdge.clone().negate(), wp.bladeDir);
        activeRoot.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(mW), wp.active ? 0.94 : Math.min(1, dtStep * 24));
        activeRoot.updateMatrixWorld(true);

        wp.prevTipWorld.copy(wp.tipWorld);
        wp.tipWorld.copy(tipNow);
        wp.baseWorld.copy(handWorldPos).addScaledVector(wp.bladeDir, 0.09);

        const bFlat = new THREE.Vector3(wp.bladeDir.x, 0, wp.bladeDir.z);
        if (bFlat.lengthSq() > 0.02) {
            bFlat.normalize();
            const angDeg = THREE.MathUtils.radToDeg(Math.acos(kClamp(bFlat.dot(charFwd), -1, 1)));
            wp.fovAlignLabel = angDeg < 34 ? 'STRATEGIC' : (angDeg < 68 ? 'WIDE' : 'EMOTIONAL');
        }

        const freeLeftW = shRel(freeLeftRel.x, freeLeftRel.y, freeLeftRel.z);
        const effTwoHand = mob.canUseOffHand ? twoHandW : 0.0;
        const pomNode = weaponCfg.isTwoHand ? rig.pommelGrip2H : rig.pommelGrip1H;
        if (effTwoHand > 0.05 && pomNode) {
            const pomW = new THREE.Vector3();
            pomNode.getWorldPosition(pomW);
            // Hilt Grip Check: ensure off-hand grips pommel behind guard (never inverted forward of right hand)
            const bladeFwdW = new THREE.Vector3(0, 0, 1).applyQuaternion(activeRoot.quaternion).normalize();
            if (pomW.clone().sub(handWorldPos).dot(bladeFwdW) > 0.02) {
                pomW.copy(handWorldPos).addScaledVector(bladeFwdW, weaponCfg.isTwoHand ? -0.175 : -0.140);
            }
            lHandTarget.copy(freeLeftW).lerp(pomW, effTwoHand);
        } else {
            lHandTarget.copy(freeLeftW);
        }
        const rawPoleElbL = toWDir(elPoleLRel.x, elPoleLRel.y, elPoleLRel.z);
        const poleElbL = computeSafeArmPole(lShW, lHandTarget, charFwd, charRight, rawPoleElbL, true);
        if (effTwoHand <= 0.35) {
            keepHandOutsideTorso(lHandTarget, rig.pelvis.position, kmArm.HAND_TORSO_CLEARANCE || 0.24);
        }
        if (rig.leftShoulderExo || state.shoulderExo.rhythmScale > 0.001) {
            updateScapulaSocket(THREE, rig.chest, rig.leftArm.shoulder, rig.leftShoulderExo, state.shoulderExo.offL, true, lHandTarget, state.shoulderExo.rhythmScale, dtStep, lShW, kmArm);
            rig.chest.updateMatrixWorld(true);
        }
        if (!dmgL.L_ARM.severed) {
            solveAndApplyArm(THREE, rig.leftArm, lShW, lHandTarget, poleElbL, chestWorldQuat, state.smoothedQuats.lArm, effTwoHand > 0.05 ? 0.96 : Math.min(1, Math.max(0.60, dtStep * 28)), kmArm);
        }
        rig.leftArm.shoulder.updateMatrixWorld(true);
        if (rig.leftShoulderExo) {
            rig.leftShoulderExo.root.visible = Boolean(state.shoulderExo.visible);
            state.shoulderExo.resL = updateShoulderMechanism(THREE, rig.leftShoulderExo, rig.chest, rig.leftArm, true, state.shoulderExo.mode, state.gizmosOn);
        }

        if (rig.offHandRoot.visible) {
            if (state.weaponType === 'sword_1h' && state.offHandType === 'scabbard') {
                const { scabPosW, scabQuat } = computeSheathWorldFrame(chestWorldPos, chestWorldQuat, 0, 0);
                rig.offHandRoot.position.copy(scabPosW);
                rig.offHandRoot.quaternion.copy(scabQuat);
            } else {
                rig.offHandRoot.position.copy(lHandTarget);
                const oQ = chestWorldQuat.clone();
                if (state.offHandType === 'shield') oQ.multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, -0.35));
                else if (state.offHandType === 'dagger') oQ.multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, 0.25));
                rig.offHandRoot.quaternion.copy(oQ);
            }
        }

        const lp = wp.lastPose;
        lp.handR = handRelDes.x; lp.handU = handRelDes.y; lp.handF = handRelDes.z;
        lp.bladeR = wp.bladeDir.dot(trueCharRight); lp.bladeU = wp.bladeDir.dot(WORLD_UP); lp.bladeF = wp.bladeDir.dot(charFwd);
        lp.edgeR = wp.edgeDir.dot(trueCharRight); lp.edgeU = wp.edgeDir.dot(WORLD_UP); lp.edgeF = wp.edgeDir.dot(charFwd);
        lp.freeLR = freeLeftRel.x; lp.freeLU = freeLeftRel.y; lp.freeLF = freeLeftRel.z;
        lp.elPoleLR = elPoleLRel.x; lp.elPoleLU = elPoleLRel.y; lp.elPoleLF = elPoleLRel.z;
        lp.twoHandW = twoHandW; lp.elLift = elLiftUse; lp.elOutR = stanceElOutR;
        lp.pelvisDrop = stS.stPelvisDrop || 0; lp.shiftR = stS.stShiftR || 0; lp.backZ = stS.stBackZ || 0;
        lp.pelvisObliq = stS.stObliq || 0; lp.pelvisTwist = stS.stPelvisTwist || 0;
        lp.torsoPitch = stS.stTorsoPitch || 0; lp.spineTwist = stS.stSpineTwist || 0; lp.spineRoll = stS.stSpineRoll || 0;
        lp.headPitch = stS.stHeadPitch || 0; lp.headRoll = stS.stHeadRoll || 0;
        lp.footPitchL = lFoot.footPitch || 0; lp.footPitchR = rFoot.footPitch || 0;
        lp.clampTip = clampTipNow ? 1.0 : 0.0;
        return { activeRoot, lHandTarget };
    }

    function solveArmsAndWeapons(slerpAlpha, { crouchCurve, effCrouchCurve = crouchCurve, crouchRunBlend = 0, charFwd, charRight, speed, weaponCfg, inj = 0, animPhase = state.stridePhase, accumPitch = 0, moveWeight = 0, runBlend = state.runBlend }, dtStep = 0.016) {
        const mob = computeMobilityModifiers(state.damage);
        const dmgL = state.damage.limbs;
        const kmArm = getKM();
        const chestWorldPos = new THREE.Vector3(), chestWorldQuat = new THREE.Quaternion();
        rig.chest.getWorldPosition(chestWorldPos);
        rig.chest.getWorldQuaternion(chestWorldQuat);
        const shY = kmArm.SHOULDER_Y_LOCAL ?? 0.135;
        const shZ = kmArm.SHOULDER_Z_LOCAL ?? 0;
        const lShW = new THREE.Vector3(kmArm.SHOULDER_HALF_WIDTH, shY, shZ).applyQuaternion(chestWorldQuat).add(chestWorldPos);
        const rShW = new THREE.Vector3(-kmArm.SHOULDER_HALF_WIDTH, shY, shZ).applyQuaternion(chestWorldQuat).add(chestWorldPos);
        const moveAmp = kClamp(speed / 2.0, 0, 1);
        const trueCharRight = charRight.clone().negate();
        const shMid = chestWorldPos.clone().add(new THREE.Vector3(0, shY, shZ).applyQuaternion(chestWorldQuat));
        const shRelArm = (v) => shMid.clone().addScaledVector(trueCharRight, v.x).addScaledVector(WORLD_UP, v.y).addScaledVector(charFwd, v.z);
        const natArms = computeNaturalWalkRunArms({ speed, moveWeight, runBlend, crouchRunBlend, effCrouchCurve, breathWave: state.weaponStanceScratch?.breathWave || 0 });
        const lPole = shRelArm(natArms.lPolePosRel).sub(lShW).normalize();
        const rPole = shRelArm(natArms.rPolePosRel).sub(rShW).normalize();
        const combo = state.combo;
        let lHandTarget = new THREE.Vector3(), rHandTarget = new THREE.Vector3();
        state.swordIsSheathed = false;

        const usePureStudioArms = (state.weaponType === 'unarmed' || weaponCfg.isUnarmed)
            && !mob.crawling && !state.crawling && !combo.active && !state.magic?.active && !state.actionAttack?.active && !state.carry?.active && !state.wallRun?.active && !state.vault.active && !state.parry.active && !state.isMounted;
        if (usePureStudioArms) {
            if (state.jumpPhase !== 'NONE') {
                if (!dmgL.L_ARM.severed) {
                    rig.leftArm.shoulder.rotation.set(state.jumpArmLWorld - accumPitch, 0, 0.14);
                    rig.leftArm.elbow.rotation.set(state.jumpElbowL, 0, 0);
                }
                if (!dmgL.R_ARM.severed) {
                    rig.rightArm.shoulder.rotation.set(state.jumpArmRWorld - accumPitch, 0, -0.14);
                    rig.rightArm.elbow.rotation.set(state.jumpElbowR, 0, 0);
                }
            } else {
                const lArmW = shRelArm(natArms.lHandRel);
                const rArmW = shRelArm(natArms.rHandRel);
                if (inj > 0.05) {
                    lArmW.lerp(shRelArm(new THREE.Vector3(-0.08, -0.06, 0.22)), inj);
                }
                keepHandOutsideTorso(lArmW, rig.pelvis.position, kmArm.HAND_TORSO_CLEARANCE || 0.24);
                keepHandOutsideTorso(rArmW, rig.pelvis.position, kmArm.HAND_TORSO_CLEARANCE || 0.24);
                if (rig.leftShoulderExo || state.shoulderExo.rhythmScale > 0.001) {
                    updateScapulaSocket(THREE, rig.chest, rig.leftArm.shoulder, rig.leftShoulderExo, state.shoulderExo.offL, true, lArmW, state.shoulderExo.rhythmScale, dtStep, lShW, kmArm);
                    updateScapulaSocket(THREE, rig.chest, rig.rightArm.shoulder, rig.rightShoulderExo, state.shoulderExo.offR, false, rArmW, state.shoulderExo.rhythmScale, dtStep, rShW, kmArm);
                    rig.chest.updateMatrixWorld(true);
                }
                if (!dmgL.L_ARM.severed) solveAndApplyArm(THREE, rig.leftArm, lShW, lArmW, lPole, chestWorldQuat, state.smoothedQuats.lArm, slerpAlpha, kmArm);
                if (!dmgL.R_ARM.severed) solveAndApplyArm(THREE, rig.rightArm, rShW, rArmW, rPole, chestWorldQuat, state.smoothedQuats.rArm, slerpAlpha, kmArm);
            }
            rig.chest.updateMatrixWorld(true);
            if (rig.leftShoulderExo) {
                rig.leftShoulderExo.root.visible = Boolean(state.shoulderExo.visible);
                state.shoulderExo.resL = updateShoulderMechanism(THREE, rig.leftShoulderExo, rig.chest, rig.leftArm, true, state.shoulderExo.mode, state.gizmosOn);
            }
            if (rig.rightShoulderExo) {
                rig.rightShoulderExo.root.visible = Boolean(state.shoulderExo.visible);
                state.shoulderExo.resR = updateShoulderMechanism(THREE, rig.rightShoulderExo, rig.chest, rig.rightArm, false, state.shoulderExo.mode, state.gizmosOn);
            }
            if (state.glbTarget?.active) {
                retargetProceduralPoseToGlb(THREE, state.glbTarget, rig, state, { dt: dtStep, isMoving: speed > 0.12, isRunning: runBlend > 0.5, draft: Boolean(state.pickup?.active) }); // a pickup poses again below
            }
            return;
        }

        const isCrawlingArms = Boolean(mob.crawling || state.crawling);
        if (isCrawlingArms) {
            const crA = evalProneCrawlCycle(animPhase, moveWeight);
            lHandTarget = shRelArm(new THREE.Vector3(-0.24, -0.10 + crA.lArmUp, crA.lArmFwd));
            rHandTarget = shRelArm(new THREE.Vector3(0.24, -0.10 + crA.rArmUp, crA.rArmFwd));
            lPole.copy(shRelArm(new THREE.Vector3(-0.62, 0.25, -0.10)).sub(lShW).normalize());
            rPole.copy(shRelArm(new THREE.Vector3(0.62, 0.25, -0.10)).sub(rShW).normalize());
        } else if (state.magic?.active && state.magic?.pose) {
            const mp = state.magic.pose;
            rHandTarget.copy(shRelArm(new THREE.Vector3(mp.handR[0], mp.handR[1], mp.handR[2])));
            lHandTarget.copy(shRelArm(new THREE.Vector3(mp.handL[0], mp.handL[1], mp.handL[2])));
            const rawPoleR = shRelArm(new THREE.Vector3(mp.poleR[0], mp.poleR[1], mp.poleR[2])).sub(rShW).normalize();
            const rawPoleL = shRelArm(new THREE.Vector3(mp.poleL[0], mp.poleL[1], mp.poleL[2])).sub(lShW).normalize();
            const invW = state.magic.voidInversion || 0;
            if (invW > 0.001) {
                rPole.copy(invertPoleVectorSafe(THREE, rawPoleR, rHandTarget.clone().sub(rShW), invW, 0.16));
                lPole.copy(invertPoleVectorSafe(THREE, rawPoleL, lHandTarget.clone().sub(lShW), invW, 0.16));
            } else {
                rPole.copy(rawPoleR);
                lPole.copy(rawPoleL);
            }
        } else if (state.duelPose) {
            // duel.js authors the sword; the arms go where the hilt is
            const dp = state.duelPose;
            rHandTarget.copy(shRelArm(new THREE.Vector3(dp.hand[0], dp.hand[1], dp.hand[2])));
            rPole.copy(shRelArm(new THREE.Vector3(0.55, -0.45, -0.10)).sub(rShW).normalize());
            const blade = new THREE.Vector3().addScaledVector(trueCharRight, dp.blade[0]).addScaledVector(WORLD_UP, dp.blade[1]).addScaledVector(charFwd, dp.blade[2]).normalize();
            if (rig.oneHandWeaponRoot.visible) {
                rig.oneHandWeaponRoot.position.copy(rHandTarget);
                rig.oneHandWeaponRoot.quaternion.setFromUnitVectors(LOCAL_FWD, blade);
            }
            lHandTarget.copy(shRelArm(new THREE.Vector3().fromArray(dp.off || [-0.27, -0.46, -0.08])));   // the free hand stays back at the scabbard, out of the cut's way
            if (rig.offHandRoot.visible && state.offHandType === 'scabbard') {
                const { scabPosW, scabQuat } = computeSheathWorldFrame(chestWorldPos, chestWorldQuat, 0, 0);
                rig.offHandRoot.position.copy(scabPosW);
                rig.offHandRoot.quaternion.copy(scabQuat);
            }
        } else if (state.actionAttack?.active && state.actionAttack?.pose) {
            const ap = state.actionAttack.pose;
            rHandTarget.copy(shRelArm(new THREE.Vector3(ap.handR[0], ap.handR[1], ap.handR[2])));
            lHandTarget.copy(shRelArm(new THREE.Vector3(ap.handL[0], ap.handL[1], ap.handL[2])));
            rPole.copy(shRelArm(new THREE.Vector3(ap.poleR[0], ap.poleR[1], ap.poleR[2])).sub(rShW).normalize());
            lPole.copy(shRelArm(new THREE.Vector3(ap.poleL[0], ap.poleL[1], ap.poleL[2])).sub(lShW).normalize());
            if (rig.recurveBowString) rig.recurveBowString.position.z = -0.04 - 0.16 * (ap.bowDrawFrac || 0);
            const bDirW = new THREE.Vector3().addScaledVector(trueCharRight, ap.bladeDir[0]).addScaledVector(WORLD_UP, ap.bladeDir[1]).addScaledVector(charFwd, ap.bladeDir[2]).normalize();
            const bQuat = new THREE.Quaternion().setFromUnitVectors(LOCAL_FWD, bDirW);
            if (rig.twoHandWeaponRoot.visible) {
                rig.twoHandWeaponRoot.position.copy(rHandTarget);
                rig.twoHandWeaponRoot.quaternion.copy(bQuat);
                rig.twoHandWeaponRoot.updateMatrixWorld(true);
                if (ap.twoHandW > 0.3 && rig.pommelGrip2H) {
                    const pW = new THREE.Vector3(); rig.pommelGrip2H.getWorldPosition(pW);
                    lHandTarget.lerp(pW, ap.twoHandW);
                }
            } else if (rig.oneHandWeaponRoot.visible) {
                rig.oneHandWeaponRoot.position.copy(rHandTarget);
                rig.oneHandWeaponRoot.quaternion.copy(bQuat);
            }
            if (rig.offHandRoot.visible) {
                rig.offHandRoot.position.copy(lHandTarget);
                const oQ = chestWorldQuat.clone();
                if (state.offHandType === 'shield') oQ.multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, -0.18 + ap.shieldFwdPush * 0.18));
                else if (state.offHandType === 'dagger') oQ.multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, ap.offHandSlash ? -0.35 : 0.25));
                rig.offHandRoot.quaternion.copy(oQ);
            }
        } else if (state.carry?.active && state.carry?.evalPose) {
            const cp = state.carry.evalPose;
            rHandTarget.copy(shRelArm(new THREE.Vector3(cp.handR[0], cp.handR[1], cp.handR[2])));
            lHandTarget.copy(shRelArm(new THREE.Vector3(cp.handL[0], cp.handL[1], cp.handL[2])));
            rPole.copy(shRelArm(new THREE.Vector3(cp.poleR[0], cp.poleR[1], cp.poleR[2])).sub(rShW).normalize());
            lPole.copy(shRelArm(new THREE.Vector3(cp.poleL[0], cp.poleL[1], cp.poleL[2])).sub(lShW).normalize());
        } else if (state.wallRun?.active && state.wallRun?.evalPose) {
            const wp2 = state.wallRun.evalPose;
            const inIsR = state.wallRun.side >= 0;
            const inV = new THREE.Vector3(wp2.innerArmWallBrace[0], wp2.innerArmWallBrace[1], wp2.innerArmWallBrace[2]);
            const outV = new THREE.Vector3(wp2.outerArmSwing[0], wp2.outerArmSwing[1], wp2.outerArmSwing[2]);
            rHandTarget.copy(shRelArm(inIsR ? inV : outV));
            lHandTarget.copy(shRelArm(inIsR ? outV : inV));
        } else if (isTravelCarry(weaponCfg, mob)) {
            // Out of a fight the arms swing as they do empty-handed, and the weapon rides in them the way it would be carried.
            rHandTarget.copy(shRelArm(natArms.rHandRel));
            lHandTarget.copy(shRelArm(natArms.lHandRel));
            const dirW = (r, u, f) => new THREE.Vector3().addScaledVector(trueCharRight, r).addScaledVector(WORLD_UP, u).addScaledVector(charFwd, f).normalize();
            const run = kClamp(runBlend, 0, 1);
            let root = rig.oneHandWeaponRoot, blade;
            if (!weaponCfg.isTwoHand) {
                // point down and forward, clear of the leg; it levels off as he runs
                rHandTarget.addScaledVector(charFwd, 0.05).addScaledVector(trueCharRight, 0.03);
                blade = dirW(0.14, -0.62 + 0.40 * run, 0.77);
            } else if (state.weaponType === 'spear') {
                // trailed at the side in one hand, the other free to swing
                root = rig.twoHandWeaponRoot;
                rHandTarget.addScaledVector(charFwd, 0.04).addScaledVector(trueCharRight, 0.05);
                blade = dirW(0.06, 0.16 - 0.10 * run, 0.98);
            } else {
                // crossbow and rifle at the low ready, both hands on
                root = rig.twoHandWeaponRoot;
                rHandTarget = shRelArm(new THREE.Vector3(0.15, -0.40 + Math.sin(animPhase * 2) * 0.012 * moveAmp, 0.20));
                blade = dirW(-0.40, -0.30, 0.87);
                lHandTarget = rHandTarget.clone().addScaledVector(blade, 0.24);
            }
            if (root.visible) { root.position.copy(rHandTarget); root.quaternion.setFromUnitVectors(LOCAL_FWD, blade); }
            if (rig.offHandRoot.visible) { rig.offHandRoot.position.copy(lHandTarget); rig.offHandRoot.quaternion.copy(chestWorldQuat); }
        } else if (state.locomotionPostureStyle === 'anime' && speed > (weaponCfg.isTwoHand && isWeightedWeaponActive() ? 5.0 : 0.15) && !combo.active && !state.weaponPhysics?.active && !state.vault.active && !state.parry.active && !state.biomech.active && !state.guardHold && !state.autoBlockGuard.active && !(state.autoBlockEnabled && state.autoBlockThreat?.active) && (state.autoBlockBlend || 0) < 0.02) {
            const an = evalAnimeLocomotionPosture(state.weaponType, state.offHandType, runBlend, speed, animPhase);
            const shRatio = (kmArm.SHOULDER_HALF_WIDTH ?? 0.215) / 0.215;
            const reachRatio = ((kmArm.ARM_L1 ?? 0.305) + (kmArm.ARM_L2 ?? 0.265)) / 0.570;
            const walkMix = kSmoothstep(0.15, 0.85, speed);
            const animeR = shRelArm(new THREE.Vector3(an.handR[0] * shRatio, an.handR[1] * reachRatio, an.handR[2]));
            const animeL = shRelArm(new THREE.Vector3(an.handL[0] * shRatio, an.handL[1] * reachRatio, an.handL[2]));
            rHandTarget.copy(shRelArm(natArms.rHandRel)).lerp(animeR, walkMix);
            lHandTarget.copy(shRelArm(natArms.lHandRel)).lerp(animeL, walkMix);
            if (an.poleR) rPole.copy(shRelArm(new THREE.Vector3(an.poleR[0] * shRatio, an.poleR[1], an.poleR[2])).sub(rShW).normalize());
            if (an.poleL) lPole.copy(shRelArm(new THREE.Vector3(an.poleL[0] * shRatio, an.poleL[1], an.poleL[2])).sub(lShW).normalize());
            const bDirA = new THREE.Vector3().addScaledVector(trueCharRight, an.bladeDir[0]).addScaledVector(WORLD_UP, an.bladeDir[1]).addScaledVector(charFwd, an.bladeDir[2]).normalize();
            const qA = new THREE.Quaternion().setFromUnitVectors(LOCAL_FWD, bDirA);
            if (state.weaponType === 'sword_1h' && state.offHandType === 'scabbard' && mob.canUseOffHand) {
                const { scabPosW, scabQuat } = computeSheathWorldFrame(chestWorldPos, chestWorldQuat, 0, 0);
                rig.offHandRoot.position.copy(scabPosW);
                rig.offHandRoot.quaternion.copy(scabQuat);
                if (state.oneHandCarryStyle === 'low_carry') {
                    state.swordIsSheathed = true;
                    const hiltSeatW = scabPosW.clone().add(new THREE.Vector3(0, 0, -0.102).applyQuaternion(scabQuat));
                    rHandTarget.copy(shRelArm(natArms.rHandRel));
                    lHandTarget.copy(shRelArm(natArms.lHandRel));
                    rig.oneHandWeaponRoot.position.copy(hiltSeatW);
                    rig.oneHandWeaponRoot.quaternion.copy(scabQuat);
                } else {
                    rig.oneHandWeaponRoot.position.copy(rHandTarget);
                    rig.oneHandWeaponRoot.quaternion.copy(qA);
                }
            } else {
                if (rig.twoHandWeaponRoot.visible) { rig.twoHandWeaponRoot.position.copy(rHandTarget); rig.twoHandWeaponRoot.quaternion.copy(qA); }
                if (rig.oneHandWeaponRoot.visible) { rig.oneHandWeaponRoot.position.copy(rHandTarget); rig.oneHandWeaponRoot.quaternion.copy(qA); }
                if (rig.offHandRoot.visible) {
                    rig.offHandRoot.position.copy(lHandTarget);
                    rig.offHandRoot.quaternion.copy(state.offHandType === 'dagger' ? qA : chestWorldQuat);
                }
            }
        } else if (isWeightedWeaponActive() && !state.vault.active && !state.parry.active && !state.biomech.active && !state.guardHold && !state.autoBlockGuard.active && !(state.autoBlockEnabled && state.autoBlockThreat?.active) && (state.autoBlockBlend || 0) < 0.02 && !(weaponCfg.isTwoHand && !mob.canUseTwoHand) && !(!weaponCfg.isTwoHand && !mob.canUseMainHand)) {
            solveWeightedWeaponArms({ charFwd, charRight, speed, weaponCfg, animPhase, moveAmp, moveWeight, runBlend, effCrouchCurve, crouchRunBlend, dtStep, chestWorldPos, chestWorldQuat, lShW, rShW, lHandTarget, mob, dmgL });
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
                const retRes = retargetProceduralPoseToGlb(THREE, state.glbTarget, rig, state, { dt: dtStep, isMoving: speed > 0.12, isRunning: runBlend > 0.5 });
                if (retRes?.activeRHandWorld && !weaponCfg.isTwoHand) rig.oneHandWeaponRoot.position.copy(retRes.activeRHandWorld);
                if (retRes?.activeLHandWorld && rig.offHandRoot.visible && state.offHandType !== 'scabbard') rig.offHandRoot.position.copy(retRes.activeLHandWorld);
            }
            if (rig.twoHandWeaponRoot.visible) { rig.twoHandWeaponRoot.position.add(wOffWorld); rig.twoHandWeaponRoot.quaternion.multiply(wOffQ); }
            if (rig.oneHandWeaponRoot.visible) { rig.oneHandWeaponRoot.position.add(wOffWorld); rig.oneHandWeaponRoot.quaternion.multiply(wOffQ); }
            if (rig.offHandRoot.visible) { rig.offHandRoot.position.add(oOffWorld); rig.offHandRoot.quaternion.multiply(oOffQ); }
            return;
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
                rHandTarget.copy(shRelArm(natArms.rHandRel));
                lHandTarget.copy(shRelArm(natArms.lHandRel));
                rig.twoHandWeaponRoot.position.copy(chestWorldPos).add(new THREE.Vector3(0.06, 0.18, -0.20).applyQuaternion(chestWorldQuat));
                rig.twoHandWeaponRoot.quaternion.copy(chestWorldQuat)
                    .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, 0.52))
                    .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, -Math.PI * 0.5));
            } else {
            const isLow = state.twoHandCarryStyle === 'low_carry', stA = combo.active ? 1.0 : Math.max(combo.stanceBlend, state.dodge.counterBlend);
            const isMelee2H = state.weaponType === 'sword_2h' || state.weaponType === 'axe_2h';
            const readyOff = isMelee2H ? new THREE.Vector3(-0.08, 0.06, 0.34) : new THREE.Vector3(-0.06, 0.08, 0.30);
            const isShot = state.weaponType === 'crossbow' || state.weaponType === 'rifle';
            const lowOff = isMelee2H ? new THREE.Vector3(-0.17, -0.14, 0.25)
                : (state.weaponType === 'spear' ? new THREE.Vector3(-0.13, -0.12, 0.17)
                    : (isShot ? new THREE.Vector3(-0.07, -0.01, 0.27) : new THREE.Vector3(-0.15, -0.10, 0.18)));
            const mOff = isLow ? lowOff.clone().lerp(readyOff, stA) : readyOff;
            lPole.copy(charFwd).multiplyScalar(0.55).addScaledVector(charRight, 0.45).add(new THREE.Vector3(0, -0.70, 0)).normalize();
            mOff.x += Math.sin(animPhase) * 0.016 * moveAmp;
            mOff.y += Math.sin(animPhase * 2) * 0.012 * moveAmp;
            const wPos = mOff.applyQuaternion(chestWorldQuat).add(chestWorldPos);
            const rPitch = (state.weaponType === 'crossbow' || state.weaponType === 'rifle') ? 0.02 : -0.52;
            const lPitch = state.weaponType === 'spear' ? 0.06 : (isShot ? 0.20 : 0.88);
            let wPitch = isLow ? THREE.MathUtils.lerp(lPitch, rPitch, stA) : rPitch;
            let wYaw = isLow ? THREE.MathUtils.lerp(state.weaponType === 'spear' ? 0.34 : (isShot ? 0.20 : -0.24), 0.18, stA) : 0.18, wRoll = 0.08;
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
                lHandTarget.copy(shRelArm(natArms.lHandRel)).lerp(shRelArm(new THREE.Vector3(-0.08, -0.06, 0.22)), inj);
            } else if (state.dodge.counterBlend > 0.15 && !combo.active) lHandTarget = new THREE.Vector3(0.18, 0.12, 0.28).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            else if (state.offHandType === 'none') {
                lHandTarget.copy(shRelArm(natArms.lHandRel));
            } else {
                const cAmp = 0.14 * (state.swingScale ?? 1.0);
                const swZ = Math.sin(animPhase) * cAmp * moveAmp + crouchCurve * 0.14;
                lHandTarget = new THREE.Vector3(0.22, -0.34 + Math.abs(swZ) * 0.22 + crouchCurve * 0.08, swZ).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            }
            let scabFrame = computeSheathWorldFrame(chestWorldPos, chestWorldQuat, 0, 0);
            let scabPosW = scabFrame.scabPosW, scabQuat = scabFrame.scabQuat;
            let battoDrawBlend = 1.0;
            if (hasScabbard) {
                // parrying and blocking draw the sword, like an attack does
                const defending = state.parry.active || state.guardHold || state.autoBlockGuard.active
                    || (state.autoBlockEnabled && state.autoBlockThreat?.active) || (state.autoBlockBlend || 0) > 0.02;
                if (!combo.active && isLow && stA < 0.2 && !defending) {
                    state.swordIsSheathed = true;
                } else if (combo.active && combo.kind === 'juicy_batto') {
                    const jp = combo.pose || evaluateJuicyWeaponSwing('juicy_batto', kClamp(combo.time / Math.max(0.05, combo.duration), 0, 1), 1, 1);
                    if (jp.phase === 'unlatch') {
                        scabFrame = computeSheathWorldFrame(chestWorldPos, chestWorldQuat, THREE.MathUtils.lerp(0, 0.08, jp.ease), THREE.MathUtils.lerp(0, 0.06, jp.ease));
                        scabPosW = scabFrame.scabPosW; scabQuat = scabFrame.scabQuat;
                        state.swordIsSheathed = true;
                    } else {
                        scabFrame = computeSheathWorldFrame(chestWorldPos, chestWorldQuat, THREE.MathUtils.lerp(0.08, 0.16, jp.ease), THREE.MathUtils.lerp(0.06, -0.18, jp.ease));
                        scabPosW = scabFrame.scabPosW; scabQuat = scabFrame.scabQuat;
                        const clearedW = scabPosW.clone().add(new THREE.Vector3(0, 0.02, -0.102 - 0.72 * (jp.drawFrac || 1)).applyQuaternion(scabQuat));
                        const slashEndW = new THREE.Vector3(jp.handX ?? -0.28, jp.handY ?? 0.14, jp.handZ ?? 0.42).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                        rHandTarget.lerpVectors(clearedW, slashEndW, jp.slashFrac ?? jp.ease);
                        rYaw = jp.rotY ?? -0.45; rPitch = jp.rotX ?? -0.18; rRoll = jp.rotZ ?? -0.35;
                        battoDrawBlend = kSmoothstep(0.10, 0.65, jp.slashFrac ?? jp.ease);
                    }
                }
            }

            if (combo.active && combo.kind !== 'juicy_batto') {
                const jp = combo.pose || evaluateJuicyWeaponSwing(combo.kind, kClamp(combo.time / Math.max(0.05, combo.duration), 0, 1), combo.swingDir, combo.step);
                rHandTarget = new THREE.Vector3(jp.handX ?? -0.12, jp.handY ?? 0.08, jp.handZ ?? 0.42).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                rYaw = jp.rotY ?? 0; rPitch = jp.rotX ?? 0.4; rRoll = jp.rotZ ?? 0;
                if (combo.kind === 'juicy_sword' && combo.step === 3) {
                    lHandTarget = new THREE.Vector3(-0.04, (jp.handY ?? 0.04) - 0.04, 0.38).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                } else if (state.offHandType === 'dagger' && combo.kind === 'juicy_sword') {
                    lHandTarget = new THREE.Vector3(0.18, (jp.handY ?? 0.08) + 0.04, 0.46).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                } else if (state.offHandType === 'shield' && combo.kind === 'juicy_sword') {
                    lHandTarget = new THREE.Vector3(0.16, 0.04, 0.38).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                } else if (state.offHandType === 'none' && combo.kind === 'juicy_sword') {
                    lHandTarget = new THREE.Vector3(0.26, 0.04, -0.16).applyQuaternion(chestWorldQuat).add(chestWorldPos);
                }
            }
            let rQ = chestWorldQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, rYaw)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, rPitch)).multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, rRoll));
            if (combo.active && combo.kind === 'juicy_batto' && !state.swordIsSheathed && battoDrawBlend < 0.999) {
                rQ = scabQuat.clone().slerp(rQ, battoDrawBlend);
            }
            if (hasScabbard && !isStowed1H) {
                rig.offHandRoot.position.copy(scabPosW);
                rig.offHandRoot.quaternion.copy(scabQuat);
                if (speed < 0.25 || combo.active) {
                    lHandTarget.copy(scabPosW);
                    lPole.copy(shRelArm(new THREE.Vector3(-0.56, -0.45, 0.16)).sub(lShW).normalize());
                } else {
                    lHandTarget.copy(shRelArm(natArms.lHandRel));
                }
                if (state.swordIsSheathed) {
                    const hiltSeatW = scabPosW.clone().add(new THREE.Vector3(0, 0, -0.102).applyQuaternion(scabQuat));
                    rHandTarget.copy(shRelArm(natArms.rHandRel));
                    rQ.copy(scabQuat);
                    rig.oneHandWeaponRoot.position.copy(hiltSeatW);
                    rig.oneHandWeaponRoot.quaternion.copy(rQ);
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
            } else if (!state.swordIsSheathed) {
                rig.oneHandWeaponRoot.position.copy(rHandTarget); rig.oneHandWeaponRoot.quaternion.copy(rQ);
            }
        }
        if (state.vault.active) {
            lHandTarget.copy(state.vault.handPlantPos);
            rHandTarget = new THREE.Vector3(-0.36, -0.10, -0.14).applyQuaternion(chestWorldQuat).add(chestWorldPos);
        } else if (state.parry.active) {
            const pArc = Math.sin(kSmoothstep(0, state.parry.duration, state.parry.time) * Math.PI);
            // the blade sweeps from low on the sword side, up and across to knock the blow aside
            const sweep = kSmoothstep(0, state.parry.duration * 0.55, state.parry.time);
            rHandTarget = new THREE.Vector3(-0.32, -0.12, 0.34).lerp(new THREE.Vector3(-0.02, 0.10, 0.40), sweep);
            rHandTarget.z += 0.08 * pArc;
            rHandTarget.applyQuaternion(chestWorldQuat).add(chestWorldPos);
            const blade = new THREE.Vector3(-0.60, 0.30, 0.74).lerp(new THREE.Vector3(0.45, 0.85, 0.28), sweep)
                .normalize().applyQuaternion(chestWorldQuat);
            lHandTarget = rHandTarget.clone().addScaledVector(blade, -0.14);
            if (rig.oneHandWeaponRoot.visible) {
                rig.oneHandWeaponRoot.position.copy(rHandTarget);
                rig.oneHandWeaponRoot.quaternion.setFromUnitVectors(LOCAL_FWD, blade);
            }
            if (rig.twoHandWeaponRoot.visible) {
                rig.twoHandWeaponRoot.position.copy(rHandTarget);
                rig.twoHandWeaponRoot.quaternion.setFromUnitVectors(LOCAL_FWD, blade);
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
        const bm = state.biomech;
        const bmDt = Math.max(0.001, Math.min(0.05, dtStep || 0.016));
        const bmCfg = bm.config;
        const bmWClass = weaponCfg.isTwoHand ? (state.weaponType === 'spear' ? 'spear' : 'sword2h') : 'sword1h';
        const bmMass = BIOMECH_WEAPON_CLASSES[bmWClass]?.massScale || 1.0;

        if (Math.abs(bm.recoilOffset) > 1e-4 || Math.abs(bm.recoilVel) > 1e-4) {
            const rAcc = -180 * bm.recoilOffset - 22 * bm.recoilVel;
            bm.recoilVel += rAcc * bmDt;
            bm.recoilOffset = kClamp(bm.recoilOffset + bm.recoilVel * bmDt, -0.25, 0.35);
        }

        let bmYawDelta = 0;
        let bmIsActive = Boolean(combo.active);
        if (bm.active) {
            bm.time += bmDt;
            const uRaw = kClamp(bm.time / Math.max(0.12, bm.duration), 0, 1);
            bm.uRaw = uRaw;
            const pose = evalBiomechMeleePose(bm.attackKey, uRaw, bmCfg);
            bm.lastPose = pose; bm.phase = pose.phase; bm.kind = pose.atk.kind;
            bm.isActiveWindow = pose.isActive; bmIsActive = pose.isActive;
            bmYawDelta = (pose.combinedYaw - bm.prevCombinedYaw) / bmDt;
            bm.prevCombinedYaw = pose.combinedYaw;

            const deg = Math.PI / 180;
            const rootYawQ = new THREE.Quaternion().setFromAxisAngle(WORLD_UP, state.yaw + pose.rootSpinYaw * deg);
            const rootFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rootYawQ);
            const rootRight = new THREE.Vector3(1, 0, 0).applyQuaternion(rootYawQ);
            const rootPitchQ = new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, pose.rootPitch * deg * 0.65);
            const thoraxQ = rootYawQ.clone().multiply(rootPitchQ)
                .multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, pose.thoraxYaw * deg))
                .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, pose.thoraxPitch * deg * 0.65))
                .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, pose.thoraxRoll * deg * 0.5));

            rig.pelvis.position.addScaledVector(rootFwd, pose.rootX * 0.72);
            rig.pelvis.position.y += pose.rootY * 0.72;
            rig.pelvis.quaternion.slerp(rootYawQ.clone().multiply(rootPitchQ), 0.78);
            if (rig.spineSegs?.length) {
                for (let si = 0; si < rig.spineSegs.length; si++) {
                    rig.spineSegs[si].rotation.y += (pose.thoraxYaw * deg * 0.42) / rig.spineSegs.length;
                    rig.spineSegs[si].rotation.x += (pose.thoraxPitch * deg * 0.32 * ((si + 1) / rig.spineSegs.length)) / rig.spineSegs.length;
                }
            }
            rig.pelvis.updateWorldMatrix(true, true);
            rig.chest.getWorldPosition(chestWorldPos);
            chestWorldQuat.copy(thoraxQ);
            lShW.set(kmArm.SHOULDER_HALF_WIDTH, shY, shZ).applyQuaternion(chestWorldQuat).add(chestWorldPos);
            rShW.set(-kmArm.SHOULDER_HALF_WIDTH, shY, shZ).applyQuaternion(chestWorldQuat).add(chestWorldPos);

            const planeRad = (pose.armPlane - 90) * deg, elevRad = (pose.armElev - 90) * deg;
            const reach = 0.54 * (1.0 - 0.34 * Math.sin(kClamp(pose.elbowFlex, 4, 128) * 0.5 * deg));
            const armWorldDir = new THREE.Vector3(-Math.sin(planeRad) * Math.cos(elevRad), Math.sin(elevRad), Math.cos(planeRad) * Math.cos(elevRad)).normalize().applyQuaternion(thoraxQ);
            rHandTarget = rShW.clone().add(new THREE.Vector3(0, (pose.clavElev / 40) * 0.085, 0)).addScaledVector(rootFwd, (pose.clavProtract / 28) * 0.06).addScaledVector(armWorldDir, reach);

            const totalWristPitch = (pose.wristDev * deg * 0.78) + bm.spring.bladeLagAngle + bm.spring.parryOffset;
            const bladeQ = new THREE.Quaternion().setFromUnitVectors(LOCAL_FWD, armWorldDir)
                .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, pose.forearmRoll * deg))
                .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, totalWristPitch));

            if ((weaponCfg.isTwoHand || pose.atk.weaponClass !== 'sword1h') && rig.twoHandWeaponRoot.visible) {
                rig.twoHandWeaponRoot.position.copy(rHandTarget);
                rig.twoHandWeaponRoot.quaternion.copy(bladeQ);
                lHandTarget = rHandTarget.clone().add(new THREE.Vector3(0, 0, -0.24).applyQuaternion(bladeQ));
            } else if (rig.oneHandWeaponRoot.visible) {
                rig.oneHandWeaponRoot.position.copy(rHandTarget);
                rig.oneHandWeaponRoot.quaternion.copy(bladeQ);
                if (pose.floorPostBlend > 0.15) {
                    const fp = rig.pelvis.position.clone().addScaledVector(rootRight, 0.34).addScaledVector(rootFwd, 0.22);
                    fp.y = sampleHeight(fp.x, fp.z) + 0.05;
                    lHandTarget.lerp(fp, pose.floorPostBlend);
                } else {
                    const offL = pose.offHandStyle === 'wing' ? new THREE.Vector3(0.42, 0.06, -0.18) : (pose.offHandStyle === 'back' ? new THREE.Vector3(0.32, -0.08, -0.34) : new THREE.Vector3(0.24, 0.04, 0.24));
                    lHandTarget = offL.applyQuaternion(thoraxQ).add(chestWorldPos);
                }
            }
            if (uRaw >= 1.0) { bm.active = false; bm.isActiveWindow = false; bm.phase = 'IDLE'; }
        } else if (combo.active) {
            bmYawDelta = (state.weaponPhysics?.tipSpeed || 0) * 18;
        }

        const hasArmedBlade = Boolean(state.weaponType !== 'unarmed' && (rig.twoHandWeaponRoot.visible || rig.oneHandWeaponRoot.visible));
        const threat = state.autoBlockEnabled && !combo.active && !bm.active ? state.autoBlockThreat : null;
        const wantBladeIntercept = !state.duelPose && hasArmedBlade && Boolean(state.autoBlockGuard.active || state.guardHold || (threat && threat.active));
        const blkStatsArm = computeKenshiBlockStats(state.meleeDef ?? 45, { weaponType: state.weaponType, offHandType: state.offHandType });
        const armBlkRate = wantBladeIntercept ? blkStatsArm.lerpRate : Math.max(8.5, blkStatsArm.lerpRate * 0.55);
        state.autoBlockBlend = THREE.MathUtils.lerp(state.autoBlockBlend || 0, wantBladeIntercept ? 1.0 : 0.0, 1 - Math.exp(-armBlkRate * bmDt));

        if (state.autoBlockGuard.active) {
            state.autoBlockGuard.timer = Math.max(0, state.autoBlockGuard.timer - bmDt);
            if (state.autoBlockGuard.timer <= 0) state.autoBlockGuard.active = false;
        }

        if (state.autoBlockBlend > 0.02 && hasArmedBlade) {
            const bW = state.autoBlockBlend;
            const activeRootBlk = weaponCfg.isTwoHand ? rig.twoHandWeaponRoot : rig.oneHandWeaponRoot;
            const bLenBlk = weaponCfg.bladeLen || 0.98;
            const chestFwdW = LOCAL_FWD.clone().applyQuaternion(chestWorldQuat).normalize();
            const chestRightW = LOCAL_RIGHT.clone().applyQuaternion(chestWorldQuat).normalize();

            let toAttackerW = chestFwdW.clone(), inBladeDirW = chestRightW.clone();
            let targetY = rig.pelvis.position.y + (state.autoBlockGuard.guardOffsetY - 0.92);
            const atkKindBlk = threat?.attackKind || state.autoBlockGuard.zoneKind || 'slash';

            if (threat?.attackerPos) {
                toAttackerW.set(threat.attackerPos.x - chestWorldPos.x, 0, threat.attackerPos.z - chestWorldPos.z);
                if (toAttackerW.lengthSq() > 1e-4) toAttackerW.normalize(); else toAttackerW.copy(chestFwdW);
                if (threat.bladeStart && threat.bladeEnd) {
                    inBladeDirW.set(threat.bladeEnd.x - threat.bladeStart.x, threat.bladeEnd.y - threat.bladeStart.y, threat.bladeEnd.z - threat.bladeStart.z);
                    if (inBladeDirW.lengthSq() > 1e-4) inBladeDirW.normalize();
                    targetY = kClamp(0.5 * (threat.bladeStart.y + threat.bladeEnd.y), rig.pelvis.position.y - 0.12, chestWorldPos.y + 0.42);
                }
            }

            // Skill-scaled tracking jitter: novices quiver slightly while Masters hold rock-solid steel
            const jAmp = blkStatsArm.jitterAmp * (state.autoBlockGuard.active ? 0.35 : 1.0);
            const jClk = state.autoBlockClock || 0;
            const jX = Math.sin(jClk * 13.7) * jAmp * 0.55;
            const jY = Math.cos(jClk * 17.3) * jAmp * 0.45;
            const interceptW = new THREE.Vector3(
                chestWorldPos.x + toAttackerW.x * 0.52 + chestRightW.x * jX,
                targetY + jY,
                chestWorldPos.z + toAttackerW.z * 0.52 + chestRightW.z * jX
            );
            const guardBladeDir = new THREE.Vector3().crossVectors(inBladeDirW, toAttackerW);
            if (atkKindBlk === 'vertical_slash') guardBladeDir.crossVectors(WORLD_UP, toAttackerW).addScaledVector(WORLD_UP, 0.28);
            else if (atkKindBlk === 'low_slash') guardBladeDir.crossVectors(WORLD_UP, toAttackerW).multiplyScalar(-0.75).addScaledVector(WORLD_UP, -0.68);
            else if (atkKindBlk === 'thrust') guardBladeDir.copy(WORLD_UP).multiplyScalar(0.72).addScaledVector(chestRightW, 0.65);
            else if (guardBladeDir.lengthSq() < 0.04) guardBladeDir.copy(WORLD_UP).multiplyScalar(0.82).addScaledVector(chestRightW, 0.48);
            else { if (guardBladeDir.y < -0.15) guardBladeDir.negate(); guardBladeDir.addScaledVector(WORLD_UP, 0.42); }
            guardBladeDir.addScaledVector(chestRightW, jX * 1.4).addScaledVector(WORLD_UP, jY * 1.2).normalize();

            const forteOffset = Math.min(0.42, bLenBlk * 0.38);
            const blkRHand = interceptW.clone().addScaledVector(guardBladeDir, -forteOffset);
            const blkLHand = weaponCfg.isTwoHand
                ? blkRHand.clone().addScaledVector(guardBladeDir, -0.20)
                : chestWorldPos.clone().addScaledVector(chestRightW, 0.24).addScaledVector(toAttackerW, 0.26).add(new THREE.Vector3(0, -0.04, 0));

            const edgeFace = toAttackerW.clone().sub(guardBladeDir.clone().multiplyScalar(toAttackerW.dot(guardBladeDir)));
            if (edgeFace.lengthSq() < 1e-4) edgeFace.copy(chestFwdW);
            edgeFace.normalize();
            const flatFace = new THREE.Vector3().crossVectors(edgeFace, guardBladeDir).normalize();
            const orthoEdge = new THREE.Vector3().crossVectors(guardBladeDir, flatFace).normalize();
            const blkQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(flatFace, orthoEdge, guardBladeDir))
                .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, bm.spring.parryOffset * 0.85));

            rHandTarget.lerp(blkRHand, bW);
            lHandTarget.lerp(blkLHand, bW);
            if (activeRootBlk) {
                activeRootBlk.position.lerp(rHandTarget, bW);
                activeRootBlk.quaternion.slerp(blkQ, bW);
                if (state.weaponPhysics) {
                    const startZ = weaponCfg.isTwoHand ? 0.14 : 0.11;
                    state.weaponPhysics.baseWorld.set(0, 0, startZ).applyQuaternion(activeRootBlk.quaternion).add(activeRootBlk.position);
                    state.weaponPhysics.tipWorld.set(0, 0, bLenBlk).applyQuaternion(activeRootBlk.quaternion).add(activeRootBlk.position);
                }
            }
        }

        stepWeaponMassAndParrySpring(bm.spring, bmDt, { yawDelta: bmYawDelta, isActive: bmIsActive, inertiaScale: bmCfg.inertiaScale, massScale: bmMass });
        const keepTwoHandPommel = Boolean(state.actionAttack?.active && state.actionAttack?.pose?.twoHandW > 0.3) || Boolean(weaponCfg.isTwoHand && !state.carry?.active && !state.crawling && state.twoHandCarryStyle !== 'back_stowed');
        keepHandOutsideTorso(rHandTarget, rig.pelvis.position, Math.max(0.225, kmArm.HAND_TORSO_CLEARANCE || 0.24));
        if (!keepTwoHandPommel && !state.swordIsSheathed) keepHandOutsideTorso(lHandTarget, rig.pelvis.position, Math.max(0.225, kmArm.HAND_TORSO_CLEARANCE || 0.24));
        lPole.copy(computeSafeArmPole(lShW, lHandTarget, charFwd, charRight, lPole, true));
        rPole.copy(computeSafeArmPole(rShW, rHandTarget, charFwd, charRight, rPole, false));
        if (rig.leftShoulderExo || state.shoulderExo.rhythmScale > 0.001) {
            updateScapulaSocket(THREE, rig.chest, rig.leftArm.shoulder, rig.leftShoulderExo, state.shoulderExo.offL, true, lHandTarget, state.shoulderExo.rhythmScale, dtStep, lShW, kmArm);
            updateScapulaSocket(THREE, rig.chest, rig.rightArm.shoulder, rig.rightShoulderExo, state.shoulderExo.offR, false, rHandTarget, state.shoulderExo.rhythmScale, dtStep, rShW, kmArm);
            if (state.magic?.tremorActive || state.magic?.pose?.tremorActive) {
                const trL = evalShoulderTremorOffset(state.magic.clock, true, state.magic.tremorIntensity);
                const trR = evalShoulderTremorOffset(state.magic.clock, false, state.magic.tremorIntensity);
                state.shoulderExo.offL.x += trL.dx; state.shoulderExo.offL.y += trL.dy; state.shoulderExo.offL.z += trL.dz;
                state.shoulderExo.offR.x += trR.dx; state.shoulderExo.offR.y += trR.dy; state.shoulderExo.offR.z += trR.dz;
                rig.leftArm.shoulder.position.set(kmArm.SHOULDER_HALF_WIDTH + state.shoulderExo.offL.x, shY + state.shoulderExo.offL.y, shZ + state.shoulderExo.offL.z);
                rig.rightArm.shoulder.position.set(-kmArm.SHOULDER_HALF_WIDTH + state.shoulderExo.offR.x, shY + state.shoulderExo.offR.y, shZ + state.shoulderExo.offR.z);
                if (rig.leftShoulderExo?.root) rig.leftShoulderExo.root.position.copy(rig.leftArm.shoulder.position);
                if (rig.rightShoulderExo?.root) rig.rightShoulderExo.root.position.copy(rig.rightArm.shoulder.position);
            }
            rig.chest.updateMatrixWorld(true);
        }
        if (!dmgL.L_ARM.severed) solveAndApplyArm(THREE, rig.leftArm, lShW, lHandTarget, lPole, chestWorldQuat, state.smoothedQuats.lArm, slerpAlpha, kmArm);
        if (!dmgL.R_ARM.severed) solveAndApplyArm(THREE, rig.rightArm, rShW, rHandTarget, rPole, chestWorldQuat, state.smoothedQuats.rArm, slerpAlpha, kmArm);
        rig.chest.updateMatrixWorld(true);
        if (rig.leftShoulderExo) {
            rig.leftShoulderExo.root.visible = Boolean(state.shoulderExo.visible);
            state.shoulderExo.resL = updateShoulderMechanism(THREE, rig.leftShoulderExo, rig.chest, rig.leftArm, true, state.shoulderExo.mode, state.gizmosOn);
        }
        if (rig.rightShoulderExo) {
            rig.rightShoulderExo.root.visible = Boolean(state.shoulderExo.visible);
            state.shoulderExo.resR = updateShoulderMechanism(THREE, rig.rightShoulderExo, rig.chest, rig.rightArm, false, state.shoulderExo.mode, state.gizmosOn);
        }

        const wOff = state.weaponOffset;
        const oOff = state.offhandOffset;
        const wOffWorld = new THREE.Vector3(wOff.x, wOff.y, wOff.z - bm.recoilOffset * 0.22).applyQuaternion(chestWorldQuat);
        const oOffWorld = new THREE.Vector3(oOff.x, oOff.y, oOff.z).applyQuaternion(chestWorldQuat);
        const springPitch = bm.active ? 0 : (bm.spring.bladeLagAngle + bm.spring.parryOffset + bm.recoilOffset * 0.45);
        const wOffQ = new THREE.Quaternion()
            .multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, wOff.yaw + (bm.active ? 0 : bm.spring.parryOffset * 0.65)))
            .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, wOff.pitch + springPitch))
            .multiply(new THREE.Quaternion().setFromAxisAngle(LOCAL_FWD, wOff.roll));
        const oOffQ = new THREE.Quaternion().setFromAxisAngle(LOCAL_RIGHT, oOff.pitch);

        if (state.glbTarget?.active) {
            const retRes = retargetProceduralPoseToGlb(THREE, state.glbTarget, rig, state, {
                dt: dtStep,
                isMoving: speed > 0.12,
                isRunning: state.runBlend > 0.5
            });
            if (retRes?.activeRHandWorld && !weaponCfg.isTwoHand && state.oneHandCarryStyle !== 'back_stowed' && !(state.swordIsSheathed && rig.offHandRoot.visible)) {
                rig.oneHandWeaponRoot.position.copy(retRes.activeRHandWorld);
            }
            if (retRes?.activeLHandWorld && rig.offHandRoot.visible && state.offHandType !== 'scabbard' && state.oneHandCarryStyle !== 'back_stowed') {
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
        const activeRoot = rig.twoHandWeaponRoot.visible ? rig.twoHandWeaponRoot : (rig.oneHandWeaponRoot.visible ? rig.oneHandWeaponRoot : null);
        if (activeRoot) {
            const bLen = weaponCfg.bladeLen || 1.25;
            const bBase = activeRoot.position;
            const bTip = new THREE.Vector3(0, 0, bLen).applyQuaternion(activeRoot.quaternion).add(bBase);
            if (bm.prevTipWorld) {
                const tv = { x: (bTip.x - bm.prevTipWorld.x) / bmDt, y: (bTip.y - bm.prevTipWorld.y) / bmDt, z: (bTip.z - bm.prevTipWorld.z) / bmDt };
                const m = computeTipLeadMetrics(bBase, bTip, tv, bm.active ? bm.kind : 'slash');
                bm.tipSpeed = m.tipSpeed;
                bm.tipLeadScore = m.tipLeadScore;
            }
            bm.prevTipWorld = { x: bTip.x, y: bTip.y, z: bTip.z };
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

    // Maneuvers return early from the step loop, so the loaded character is updated here.
    function syncManeuverGlb(dtStep) {
        if (!state.glbTarget?.active) return;
        retargetProceduralPoseToGlb(THREE, state.glbTarget, rig, state, { dt: dtStep, isMoving: true, isRunning: true });
    }

    ctrl.stepFromInput = function stepFromInput(dt, { fwdInput = 0, rightInput = 0, turnInput = 0, cameraYaw = null, isRunning = false, analogMag = null } = {}) {
        const clampedDt = kClamp(dt * (state.timeScale || 1.0), 0.0005, 0.075);
        const slerpAlpha = 1 - Math.exp(-state.slerpRate * clampedDt);
        const moveAlpha = 1 - Math.exp(-10.0 * clampedDt);
        const runActive = Boolean(isRunning || state.forceRun);
        if (state.pickup?.active) { fwdInput = 0; rightInput = 0; turnInput = 0; analogMag = 0; }
        stepDroppedLimbsAndBlood(clampedDt, state.damage, sampleHeight, opts.scene);
        if ((state.damage.flashTimer || 0) > 0) {
            state.damage.flashTimer = Math.max(0, state.damage.flashTimer - clampedDt);
            if (rig._bodyHitboxesVisible) syncBodyPartHitboxColors(rig, state.damage);
        }

        if (state.dodge.active && stepDodgeManeuver(THREE, ctrl, clampedDt, slerpAlpha)) {
            syncManeuverGlb(clampedDt);
            return ctrl.getTelemetry();
        }
        if (state.dodge.counterTimer > 0) {
            state.dodge.counterTimer = Math.max(0, state.dodge.counterTimer - clampedDt * ((Math.abs(fwdInput) > 0.1 || Math.abs(rightInput) > 0.1 || Math.abs(turnInput) > 0.1) ? 3.5 : 1.0));
            // the counter window stays open, but the arms only hold the guard for the first part of it
            // a counter-ready guard only makes sense with a weapon out; empty-handed it threw the arms across the chest
            const armed = !state.swordIsSheathed && state.weaponType && state.weaponType !== 'unarmed';
            state.dodge.counterBlend = armed ? kClamp((state.dodge.counterTimer - (state.dodge.readyUntil || 0)) / 0.5, 0, 1) : 0;
        } else { state.dodge.counterBlend = 0; }

        if (state.enableAutoParkour && !state.parkour.active && !state.combo.active && fwdInput > 0.5 && runActive) {
            const pFwd = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
            if (Math.abs(state.pos.x) < 2.35 && state.pos.z > state.parkour.wallZ - 1.9 && state.pos.z < state.parkour.wallZ - 0.35 && pFwd.z > 0.55) {
                ctrl.triggerParkour(true);
            }
        }
        if (state.parkour.active && stepParkourManeuver(THREE, ctrl, clampedDt, slerpAlpha)) {
            syncManeuverGlb(clampedDt);
            return ctrl.getTelemetry();
        }

        const res = advanceComboAndRoot(clampedDt, slerpAlpha, moveAlpha, { fwdInput, rightInput, turnInput, cameraYaw, isRunning: runActive, analogMag });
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
                wraithSprint: state.dashTimer > 0 ? true : undefined,
                sprintBlend: state.runBlend,
                isJump: jumpActive,
                spinJump: Boolean(state.vault.active || state.dodge.active || jumpActive),
                strideScale: state.strideScale, bounceScale: state.bounceScale,
                swingScale: state.swingScale, leanScale: state.leanScale,
                kickScale: state.kickScale, curveMode: state.curveMode
            });
        } else if (!stepQuadrupedAndWings(clampedDt, runActive)) {
            solveArmsAndWeapons(slerpAlpha, res, clampedDt);
            if (state.pickup?.active) {
                applyPickupPose(THREE, ctrl, clampedDt);
                syncManeuverGlb(clampedDt);
            }
        } else {
            rig.twoHandWeaponRoot.visible = false;
            rig.oneHandWeaponRoot.visible = false;
            rig.offHandRoot.visible = false;
        }
        return ctrl.getTelemetry();
    };

    // The swing in progress, whichever system is animating it, so the game lands the hit on the frame the blade does.
    ctrl.getSwing = function getSwing() {
        const c = state.combo, aa = state.actionAttack;
        if (c?.active) return { time: c.time, duration: c.duration, step: c.step || 1, impact: Boolean(c.pose?.isImpact) || c.time >= c.duration * 0.42 };
        if (aa?.active) return { time: aa.time, duration: aa.duration, step: 1, impact: Boolean(aa.pose?.isImpact) };
        return null;
    };

    // Once the hit has landed, moving cuts the follow-through short.
    ctrl.cancelRecovery = function cancelRecovery() {
        if (state.combo?.queuedNext) return false;
        cancelConflictingAttacks('none');
        return true;
    };

    ctrl.stepFromExternal = function stepFromExternal(dt, { x, z, yaw, isRunning = false, isCrouched = false, vy, isJump = false, isWallRunning = false, wallSide = 1, wallTilt = 0, carryMode = null, isCrawling = null, moveHeld = false } = {}) {
        state.moveHeld = Boolean(moveHeld);
        const clampedDt = kClamp(dt, 0.001, 0.05);
        const slerpAlpha = 1 - Math.exp(-state.slerpRate * clampedDt);
        const moveAlpha = 1 - Math.exp(-14.0 * clampedDt);
        stepDroppedLimbsAndBlood(clampedDt, state.damage, sampleHeight, opts.scene);
        if (state.jumpTimer > 0) {
            state.jumpTimer = Math.max(0, state.jumpTimer - clampedDt);
            if (state.jumpTimer <= 0) state.isJump = false;
        }
        if (state.dashTimer > 0) state.dashTimer = Math.max(0, state.dashTimer - clampedDt);
        if (state.dodge.active && stepDodgeManeuver(THREE, ctrl, clampedDt, slerpAlpha)) {
            syncManeuverGlb(clampedDt);
            return ctrl.getTelemetry();
        }
        if (state.parkour.active) {
            // the finishing frame returns too, or the game's old position would pull her off the top
            stepParkourManeuver(THREE, ctrl, clampedDt, slerpAlpha);
            syncManeuverGlb(clampedDt);
            return ctrl.getTelemetry();
        }
        state.crouchEnabled = Boolean(isCrouched);
        if (isCrawling !== null && isCrawling !== undefined && state.crawling !== Boolean(isCrawling)) {
            ctrl.setCrawling(Boolean(isCrawling));
        }
        if (carryMode !== null && carryMode !== undefined) {
            const wantMode = carryMode || 'none';
            if (state.carry.mode !== wantMode || (wantMode !== 'none' && !state.carry.active)) {
                ctrl.setCarryMode(wantMode, { showDebugProp: false });
            }
        }
        state.wallRun.active = Boolean(isWallRunning);
        state.wallRun.side = wallSide >= 0 ? 1 : -1;
        state.wallRun.tilt = Number(wallTilt) || 0;
        if (state.vault.active) {
            const out = advanceComboAndRoot(clampedDt, slerpAlpha, moveAlpha, { fwdInput: 1, isRunning: true });
            solveArmsAndWeapons(slerpAlpha, out, clampedDt);
            syncManeuverGlb(clampedDt);
            return ctrl.getTelemetry();
        }
        const externalPos = (x !== undefined && z !== undefined) ? { x, z } : null;
        const fwdMag = externalPos ? Math.hypot(externalPos.x - state.pos.x, externalPos.z - state.pos.z) / clampedDt : 0;
        const extRun = Boolean(isRunning || fwdMag > 11 || state.dashTimer > 0);
        const res = advanceComboAndRoot(clampedDt, slerpAlpha, moveAlpha, {
            fwdInput: fwdMag > 0.1 ? 1 : 0,
            isRunning: extRun,
            externalPos,
            externalYaw: yaw,
            externalGrounded: !isJump,
            externalVy: Number.isFinite(vy) ? vy : null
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
                wraithSprint: state.dashTimer > 0 ? true : undefined,
                sprintBlend: state.runBlend,
                isJump: jumpActive,
                spinJump: Boolean(state.vault.active || state.dodge.active || jumpActive),
                strideScale: state.strideScale, bounceScale: state.bounceScale,
                swingScale: state.swingScale, leanScale: state.leanScale,
                kickScale: state.kickScale, curveMode: state.curveMode
            });
        } else if (!stepQuadrupedAndWings(clampedDt, extRun)) {
            // the game runs the wall itself; hand the posing the same description the wall moves use
            if (isWallRunning) {
                state.extWallT = (state.extWallT || 0) + clampedDt;
                state.wallMove = { kind: 'wallrun', time: state.extWallT, side: state.wallRun.side, speed: Math.max(5, state.vel.length()) };
            } else if (state.extWallT) { state.extWallT = 0; state.wallMove = null; }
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
            const dgMap = state.dodge.kind === 'roll'
                ? { anticipation: 'Roll: Anticipation', roll_apex: 'Roll: Apex (I-Frames)', shoulder_roll: 'Roll: Shoulder Contact', uncoil_plant: 'Roll: Uncoil & Plant', recovery_lag: 'Roll: Recovery Lag' }
                : (state.dodge.kind === 'back'
                    ? { coil: 'Backstep: Rear Coil', launch: 'Backstep: Launch', airborne: 'Backstep: Airborne', brake: 'Backstep: Landing Brake', counter: 'Backstep: Counter-Ready' }
                    : { drop: 'Dodge: CoM Drop', slip: 'Dodge: Evasive Slip', spin: 'Dodge: Pivot & Spin', brake: 'Dodge: Recovery Brake', counter: 'Dodge: Counter-Ready' });
            gaitLabel = dgMap[state.dodge.phase] || 'Evasive Dodge';
        } else if (mob.crawling || state.crawling) gaitLabel = speed > 0.1 ? 'Prone Crawl (Contralateral)' : 'Prone Hold';
        else if (state.wallMove) gaitLabel = `${state.wallMove.kind === 'wallrun' ? 'Wall Run' : 'Wall Bounce'} (stamina ${Math.round(state.stamina)})`;
        else if (state.wallRun?.active) gaitLabel = 'Parkour: Horizontal Wall-Run';
        else if (state.carry?.active) gaitLabel = state.carry.mode === 'body_shoulder' ? 'Carry Body (Shoulder Lock)' : 'Carry Heavy Object (Chest)';
        else if (state.actionAttack?.active) gaitLabel = state.actionAttack.pose?.phaseLabel || 'Action Strike';
        else if (mob.limpSide !== 0 && speed > 0.15) gaitLabel = mob.limpSide > 0 ? 'Limping (L Leg)' : 'Limping (R Leg)';
        else if (state.injuredGait) gaitLabel = speed > 0.15 ? 'Injured Hurried Pace' : 'Injured Guard Stance';
        else if (state.dodge.counterBlend > 0.2) gaitLabel = 'Counter-Ready Stance';
        else if (state.magic?.active) gaitLabel = state.magic.pose?.phaseLabel || 'Magic Casting';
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

        const kmTel = getKM();
        return {
            speed,
            gaitLabel,
            phaseLabel,
            actionLabel,
            bodyFrame: state.bodyFrame || rig?.bodyFrame || 'standard',
            injuredGait: state.injuredGait,
            boltLoaded: state.boltLoaded,
            swordIsSheathed: state.swordIsSheathed,
            pelvisPct: Math.round((state.effectiveHipRest / kmTel.REST_HIP_HEIGHT) * 100),
            leanDeg: (state.currentTorsoPitch * (180 / Math.PI)).toFixed(1),
            hipLead: state.currentHipLead,
            lFootLabel: dmgL.L_LEG.severed ? 'SEVERED' : (lFoot.isStepping ? 'Swing' : (lFoot.isPivotLeg ? 'Pivot' : 'Plant')),
            rFootLabel: dmgL.R_LEG.severed ? 'SEVERED' : (rFoot.isStepping ? 'Swing' : (rFoot.isPivotLeg ? 'Pivot' : 'Plant')),
            crouchCurve,
            runBlend: state.runBlend,
            mobility: mob,
            telPhase: state.telPhase,
            pelvisY: rig.pelvis.position.y,
            headUnit: kmTel.HEAD_UNIT,
            canonHeight: kmTel.TOTAL_HEIGHT,
            lSlipMm: lFoot.lastSlipMm || 0,
            rSlipMm: rFoot.lastSlipMm || 0,
            spinePitchDeg: state.telSpinePitchDeg || 0,
            spineSwayDeg: state.telSpineSwayDeg || 0,
            neckPitchDeg: state.telNeckPitchDeg || 0,
            neckRollDeg: state.telNeckRollDeg || 0,
            headYawDeg: state.telHeadYawDeg || 0,
            gearAngle: state.gearAngle || 0,
            grounded: state.grounded,
            tipSpeed: Math.max(state.weaponPhysics?.tipSpeed || 0, state.biomech?.tipSpeed || 0),
            tipLeadScore: state.biomech?.tipLeadScore ?? 100,
            biomechActive: Boolean(state.biomech?.active),
            biomechAttackKey: state.biomech?.attackKey || null,
            biomechPhase: state.biomech?.phase || 'IDLE',
            biomechKind: state.biomech?.kind || 'slash',
            biomechParryDeg: Math.round(((state.biomech?.spring?.parryOffset || 0) * 180) / Math.PI),
            biomechLagDeg: Math.round(((state.biomech?.spring?.bladeLagAngle || 0) * 180) / Math.PI),
            autoBlockEnabled: Boolean(state.autoBlockEnabled),
            autoBlockActive: Boolean(state.autoBlockGuard?.active || state.guardHold || (state.autoBlockBlend || 0) > 0.25),
            autoBlockBlend: state.autoBlockBlend || 0,
            autoBlockZone: state.autoBlockGuard?.zone || 'SIDE_PARRY',
            guardHold: Boolean(state.guardHold),
            meleeDef: state.meleeDef ?? 45,
            blockStats: computeKenshiBlockStats(state.meleeDef ?? 45, { weaponType: state.weaponType, offHandType: state.offHandType }),
            fovAlignLabel: state.weaponPhysics?.fovAlignLabel || 'STRATEGIC',
            weaponStanceId: getActiveStanceDef()?.id || null,
            weaponStanceLabel: getActiveStanceDef()?.label || '—',
            hitStopDurPending: state.weaponPhysics?.hitStopDurPending || 0,
            magicActive: Boolean(state.magic?.active),
            magicMoveId: state.magic?.moveId || null,
            magicPhase: state.magic?.pose?.phaseLabel || 'IDLE',
            magicU: state.magic?.u || 0,
            magicScalarScale: state.magic?.scalarScale ?? 1.0,
            magicVoidInversion: state.magic?.voidInversion || 0,
            magicLastEvent: state.magic?.lastEvent || null,
            dodgeIFramesActive: Boolean(state.dodge?.active && state.dodge?.iFramesActive),
            crawling: Boolean(state.crawling || mob.crawling),
            carryMode: state.carry?.active ? state.carry.mode : 'none',
            wallRunActive: Boolean(state.wallRun?.active),
            canonicalMotionMode: Boolean(state.canonicalMotionMode),
            locomotionPostureStyle: state.locomotionPostureStyle || 'classic',
            actionAttackActive: Boolean(state.actionAttack?.active),
            actionAttackPhase: state.actionAttack?.pose?.phaseLabel || 'IDLE',
            actionAttackLastEvent: state.actionAttack?.lastEvent || null,
            shoulderExo: {
                visible: Boolean(state.shoulderExo.visible),
                mode: state.shoulderExo.mode,
                rhythmScale: state.shoulderExo.rhythmScale,
                resL: state.shoulderExo.resL,
                resR: state.shoulderExo.resR
            }
        };
    };

    // A felled character goes over backwards about the feet, body and whatever it holds together.
    // Applied after posing, which places the model afresh every frame, so it never accumulates.
    let fallen = 0;
    const standingStep = ctrl.stepFromExternal;
    ctrl.stepFromExternal = function stepWithFall(dt, intent) {
        const out = standingStep.call(this, dt, intent);
        const down = Boolean(intent?.isDown);
        fallen = Math.max(0, Math.min(1, fallen + (down ? dt / 0.65 : -dt / 1.3)));
        const body = state.glbTarget?.active ? state.glbTarget.root : null;
        if (fallen <= 0 || !body) return out;
        const k = down ? fallen * fallen : fallen * fallen * (3 - 2 * fallen);
        const feet = new THREE.Vector3(state.pos.x, state.posY, state.pos.z);
        const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-Math.cos(state.yaw), 0, Math.sin(state.yaw)), k * Math.PI / 2);
        for (const part of [body, rig.oneHandWeaponRoot, rig.twoHandWeaponRoot, rig.offHandRoot]) {
            if (!part?.parent) continue;
            part.parent.updateWorldMatrix(true, false);
            const at = part.getWorldPosition(new THREE.Vector3()).sub(feet).applyQuaternion(turn).add(feet);
            at.y += 0.13 * k;
            const facing = part.getWorldQuaternion(new THREE.Quaternion()).premultiply(turn);
            part.position.copy(part.parent.worldToLocal(at));
            part.quaternion.copy(part.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(facing));
            part.updateMatrixWorld(true);
        }
        return out;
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
