#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';
import {
    BIOMECH_WEAPON_CLASSES, BIOMECH_ATTACK_LIBRARY, BIOMECH_KEYFRAMES,
    getBiomechEffectiveDuration, getBiomechFrameData, remapHeavyCombatTime,
    evalBiomechMeleePose, stepWeaponMassAndParrySpring, computeKenshiBlockStats,
    evaluateKenshiBlockAttempt, computeAutoBlockGuardZone,
    evaluateSteelClash, computeTipLeadMetrics, computeBallisticTrajectory,
    KinematicsBridge
} from '../../src/render_core/kinematics/index.js';
import { MobRushEngine } from '../../src/systems/mob_rush_arena.js';
import { createMobRushArena3D } from '../../src/render_core/mob_rush_vfx.js';
import { evaluateParryWindow } from '../../src/systems/resource_gathering_and_hitbox.js';
import { FOLLOW_CAMERA_PROFILES, smoothDampVec3, createSmoothFollowCamera } from '../../src/render_core/viewport_3d.js';

let passed = 0;
function test(name, fn) {
    fn();
    passed++;
    console.log(`  [PASS] ${name}`);
}

console.log('=== Dark Forest Engine: Biomechanical Melee & Ranged Kinematics Verification ===');

test('All 29 Biomech moves (17x1H + 9x2H + 3xSpear) evaluate cleanly across u=0..1 without NaNs', () => {
    const allKeys = Object.keys(BIOMECH_ATTACK_LIBRARY);
    assert.equal(allKeys.length, 29);
    const listed = [
        ...BIOMECH_WEAPON_CLASSES.sword1h.attacks,
        ...BIOMECH_WEAPON_CLASSES.sword2h.attacks,
        ...BIOMECH_WEAPON_CLASSES.spear.attacks
    ];
    assert.equal(listed.length, 29);
    for (const k of allKeys) {
        assert.ok(Array.isArray(BIOMECH_KEYFRAMES[k]) && BIOMECH_KEYFRAMES[k].length >= 5, `keyframes for ${k}`);
        for (const u of [0, 0.25, 0.5, 0.75, 1.0]) {
            const pose = evalBiomechMeleePose(k, u);
            assert.ok(Number.isFinite(pose.armPlane) && Number.isFinite(pose.armElev) && Number.isFinite(pose.wristDev), `finite pose for ${k}@${u}`);
        }
    }
});

test('Heavy Combat Weight time-warp slows startup and scales 60fps frame data across Agile/Heavy/Colossal', () => {
    const atk = BIOMECH_ATTACK_LIBRARY.vh01_vertical_advance;
    const dAgile = getBiomechEffectiveDuration('vh01_vertical_advance', 'agile');
    const dHeavy = getBiomechEffectiveDuration('vh01_vertical_advance', 'heavy');
    const dCol = getBiomechEffectiveDuration('vh01_vertical_advance', 'colossal');
    assert.ok(dAgile < dHeavy && dHeavy < dCol);
    assert.ok(remapHeavyCombatTime(0.20, atk, 1.3) < remapHeavyCombatTime(0.20, atk, 0.2));
    const fd = getBiomechFrameData('vh01_vertical_advance', 'heavy', 0.90);
    assert.equal(fd.startup + fd.active + fd.recovery, fd.total);
    assert.ok(fd.label.includes('S:') && fd.label.includes('A:') && fd.label.includes('R:'));
});

test('2:1 Scapulohumeral Rhythm, X-Factor torsion scaling & Point-First wrist cast behave biomechanically', () => {
    const pLowX = evalBiomechMeleePose('gs01_colossal_cleave', 0.28, { xFactorScale: 0.5 });
    const pHighX = evalBiomechMeleePose('gs01_colossal_cleave', 0.28, { xFactorScale: 1.5 });
    assert.ok(Math.abs(pHighX.thoraxYaw) > Math.abs(pLowX.thoraxYaw) * 2.5);
    const pHighArm = evalBiomechMeleePose('vh01_vertical_advance', 0.24, { autoScapula: true });
    assert.ok(pHighArm.clavElev > 20);
    const pMid = evalBiomechMeleePose('cleave', 0.50, { tipLead: 1.0 });
    assert.ok(pMid.isActive && Math.abs(pMid.wristDev) < 4);
});
test('Weapon mass inertia & parry deflection PD-springs clamp lag and damp smoothly', () => {
    const sp = { parryOffset: 0, parryVel: 10.5, bladeLagAngle: 0, bladeLagVel: 0 };
    let peakParry = 0;
    for (let i = 0; i < 60; i++) {
        stepWeaponMassAndParrySpring(sp, 0.016, { yawDelta: i < 15 ? 420 : 0, isActive: i < 15, inertiaScale: 1.0, massScale: 1.48 });
        peakParry = Math.max(peakParry, Math.abs(sp.parryOffset));
        assert.ok(Math.abs(sp.bladeLagAngle) <= 0.0751);
    }
    assert.ok(peakParry > 0.25 && Math.abs(sp.parryOffset) < 0.08);
});

test('Steel-on-Steel Auto-Block Clash intercepts blade (FORTE/FOIBLE), blocks HP loss, and Upper-Slay launches mobs', () => {
    const clash = evaluateSteelClash({ x: 0, y: 1.1, z: 0 }, { x: 0, y: 1.1, z: 1.4 }, { x: -0.5, y: 1.12, z: 0.9 }, { x: 0.5, y: 1.12, z: 0.9 }, 0.18);
    assert.equal(clash.clashed, true);
    assert.ok(clash.zone === 'FORTE' || clash.zone === 'FOIBLE');
    assert.equal(computeAutoBlockGuardZone('vertical_slash', 1.6).zone, 'HIGH_ROOF_KRON');

    const arena = MobRushEngine.createMobRushState({ blockMode: 'auto' });
    arena.active = true;
    MobRushEngine.spawnMobWave(arena, 1);
    const mob = arena.mobs[0];
    mob.x = 0; mob.y = 0; mob.z = 1.2;
    const hpBefore = mob.hp;

    const clashRes = MobRushEngine.applyPlayerStrikeToArena(arena, {
        pos: { x: 0, y: 0, z: 0 }, heading: 0, weaponType: 'sword_2h',
        bladeStart: { x: 0, y: 1.0, z: 0.3 }, bladeEnd: { x: 0, y: 1.0, z: 1.5 },
        mobGuardSegments: { [mob.id]: { start: { x: -0.4, y: 1.02, z: 0.95 }, end: { x: 0.4, y: 1.02, z: 0.95 } } }
    });
    assert.equal(clashRes.clashes.length, 1);
    assert.equal(clashRes.hits.length, 0);
    assert.equal(mob.hp, hpBefore);
    assert.equal(arena.clashCount, 1);

    const launchRes = MobRushEngine.applyPlayerStrikeToArena(arena, {
        pos: { x: 0, y: 0, z: 0 }, heading: 0, weaponType: 'sword_2h', attackKind: 'upper_launch', damage: 70,
        bladeStart: { x: 0, y: 0.9, z: 0.4 }, bladeEnd: { x: 0, y: 1.2, z: 1.5 },
        mobGuardSegments: {}
    });
    assert.equal(launchRes.hits.length, 1);
    assert.equal(launchRes.hits[0].launched, true);
    assert.ok(mob.launchVelY > 5.0);
    MobRushEngine.stepMobRushArena(arena, 0.05, { pos: { x: 0, y: 0, z: 0 } });
    assert.ok(mob.launchY > 0.15 && mob.y > 0.15);
});

test('Tip-Lead alignment metrics and Ranged Ballistic Trajectory parabola compute accurately', () => {
    assert.equal(computeTipLeadMetrics({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 1.2 }, { x: 10, y: 0, z: 0 }, 'slash').tipLeadScore, 100);
    assert.equal(computeTipLeadMetrics({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 1.2 }, { x: 0, y: 0, z: 12 }, 'thrust').tipLeadScore, 100);
    const pts = computeBallisticTrajectory({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 0.1, z: 0.995 }, 24, 9.8, 40, 0.035);
    assert.equal(pts.length, 40);
    assert.ok(pts[39].z > 25 && pts[39].y < pts[5].y);
});

test('Live KinematicsBridge runs both existing attacks and new 29 Biomech moves + parry/recoil springs', () => {
    const scene = new THREE.Scene();
    const ctrl = KinematicsBridge.createController(THREE, { scene, weaponType: 'sword_2h', withQuadruped: false, withHuntsmanSwarm: false });
    assert.ok(ctrl);
    ctrl.triggerAction();
    let tel = ctrl.stepFromInput(0.016, {});
    assert.ok(Number.isFinite(tel.pelvisY));

    ctrl.setWeightProfile('colossal');
    const atkRes = ctrl.triggerBiomechAttack('os01_crouch_upperslay');
    assert.equal(atkRes.key, 'os01_crouch_upperslay');
    for (let i = 0; i < 40; i++) tel = ctrl.stepFromInput(0.016, {});
    assert.ok(tel.biomechActive || tel.biomechPhase === 'IDLE');
    ctrl.triggerParryDeflect(10.0, -1);
    ctrl.triggerRangedRecoil(1.8);
    tel = ctrl.stepFromInput(0.016, {});
    assert.ok(Number.isFinite(tel.tipSpeed) && Number.isFinite(tel.tipLeadScore));
});

test('Player Auto-Block [9] intercepts incoming blade via 2-Bone IK kinematics, crosses weapon blade & tightens hitboxes', () => {
    // 1. Tightened weapon hitbox dimensions match slender steel profiles
    const kat = MobRushEngine.WEAPON_COMBAT_RANGES.sword_1h;
    const gs = MobRushEngine.WEAPON_COMBAT_RANGES.sword_2h;
    assert.ok(kat.bladeWidth <= 0.06 && kat.bladeRadius <= 0.06, `tight katana hitbox (${kat.bladeWidth}x${kat.bladeRadius})`);
    assert.ok(gs.bladeWidth <= 0.09 && gs.bladeRadius <= 0.08, `tight greatsword hitbox (${gs.bladeWidth}x${gs.bladeRadius})`);

    // 2. Kinematic Auto-Block positions player weapon blade across incoming enemy blade line
    const scene = new THREE.Scene();
    const ctrl = KinematicsBridge.createController(THREE, { scene, weaponType: 'sword_2h', withQuadruped: false, withHuntsmanSwarm: false });
    assert.equal(ctrl.getAutoBlock(), false);
    assert.equal(ctrl.toggleAutoBlock(), true);
    ctrl.setAutoBlockThreat({
        active: true,
        attackerPos: { x: 0, y: 0, z: 1.5 },
        bladeStart: { x: 0.4, y: 1.25, z: 1.3 },
        bladeEnd: { x: -0.4, y: 1.25, z: 0.6 },
        attackKind: 'slash'
    });
    let tel = null;
    for (let i = 0; i < 18; i++) tel = ctrl.stepFromInput(0.016, {});
    assert.equal(tel.autoBlockEnabled, true);
    assert.equal(tel.autoBlockActive, true);
    assert.ok(tel.autoBlockBlend > 0.8, `smooth kinematic guard blend (${tel.autoBlockBlend})`);

    // Extract live kinematic player weapon blade segment and feed to MobRushEngine blade-vs-blade check
    const root = ctrl.rig.twoHandWeaponRoot;
    const pStart = new THREE.Vector3(0, 0, gs.bladeStartZ).applyQuaternion(root.quaternion).add(root.position);
    const pEnd = new THREE.Vector3(0, 0, gs.bladeLen).applyQuaternion(root.quaternion).add(root.position);

    const arena = MobRushEngine.createMobRushState();
    arena.active = true;
    MobRushEngine.spawnMobWave(arena, 1);
    const mob = arena.mobs[0];
    mob.x = 0; mob.y = 0; mob.z = 1.2;
    mob.aiState = 'WINDUP'; mob.aiTimer = 0.01;
    const hp0 = arena.playerHp;
    const stepRes = MobRushEngine.stepMobRushArena(arena, 0.03, {
        pos: { x: 0, y: 0, z: 0 }, weaponType: 'sword_2h', autoBlock: true,
        bladeStart: pStart, bladeEnd: pEnd,
        mobBladeSegments: { [mob.id]: { start: { x: 0.35, y: 1.2, z: 1.1 }, end: { x: -0.35, y: 1.2, z: 0.45 } } }
    });
    assert.equal(arena.playerHp, hp0, 'kinematic weapon blade intercepted incoming strike with 0 HP loss');
    assert.equal(stepRes.playerHits.length, 1);
    assert.equal(stepRes.playerHits[0].autoBlocked, true);
    assert.equal(stepRes.playerHits[0].bladeBlocked, true);
    assert.ok(arena.clashCount >= 1);
    assert.equal(ctrl.toggleAutoBlock(), false);
});

test('SmoothFollowCamera3D critically damped spring, deadzone tether, velocity look-ahead & 3 modes match spec', () => {
    const vel = { x: 0, y: 0, z: 0 };
    let cur = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 90; i++) {
        cur = smoothDampVec3(cur, { x: 5, y: 0, z: 0 }, vel, 0.20, 0.016);
        assert.ok(cur.x <= 5.001, `critically damped spring never overshoots (${cur.x})`);
    }
    assert.ok(Math.abs(cur.x - 5.0) < 0.05);

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(60, 1.77, 0.1, 200);
    const fc = createSmoothFollowCamera(THREE, { scene, sampleHeight: () => 0, drawDebug: true });
    fc.snapTo({ x: 0, y: 0, z: 0 }, 0, 0.24);

    // Micro-movement inside 0.10m deadzone produces zero anchor drift
    const rDead = fc.step(cam, 0.016, { targetPos: { x: 0.05, y: 0, z: 0.04 }, velocity: { x: 0, y: 0, z: 0 } });
    assert.ok(Math.hypot(rDead.focusPos.x, rDead.focusPos.z) < 0.001, 'micro-jitter inside deadzone ignored');

    // Fast mode look-ahead leads ahead of player velocity and extends arm toward 5.60m
    fc.setCameraMode('fast');
    let rFast = null;
    for (let i = 0; i < 45; i++) {
        rFast = fc.step(cam, 0.03, { targetPos: { x: 0, y: 0, z: i * 0.25 }, velocity: { x: 0, y: 0, z: 9.0 }, desiredYaw: 0, desiredPitch: 0.25 });
    }
    assert.equal(rFast.mode, 'fast');
    assert.ok(rFast.activeArmLength > 5.2 && rFast.activeArmLength <= FOLLOW_CAMERA_PROFILES.fast.targetArmLength + 0.05);
    assert.ok(rFast.lookAheadMag > 3.5 && rFast.lookAheadMag <= FOLLOW_CAMERA_PROFILES.fast.maxLookAheadDistance + 0.05);

    // Center mode retracts look-ahead to 0 and pulls arm tight toward 3.40m
    fc.setCameraMode('center');
    let rCen = null;
    for (let i = 0; i < 80; i++) {
        rCen = fc.step(cam, 0.03, { targetPos: { x: 0, y: 0, z: 12 }, velocity: { x: 0, y: 0, z: 4.0 } });
    }
    assert.equal(rCen.mode, 'center');
    assert.ok(rCen.lookAheadMag < 0.25 && rCen.activeArmLength < 3.6);
    assert.equal(fc.debugGroup.visible, true);
});

test('Per-body-part mesh hitboxes (11 anatomical bones -> 7 limb zones) connect blade hits to limb health & severing', () => {
    const scene = new THREE.Scene();
    const ctrl = KinematicsBridge.createController(THREE, { scene, weaponType: 'sword_1h', severThreshold: -45, withQuadruped: false, withHuntsmanSwarm: false });
    ctrl.stepFromInput(0.016, {});
    assert.equal(ctrl.rig.bodyHitboxes.length, 11, '11 bone-attached body-part hitbox meshes built');
    assert.equal(ctrl.setBodyHitboxesVisible(true), true);
    assert.ok(ctrl.rig.bodyHitboxes.every(hb => hb.mesh.visible === true));

    const parts = ctrl.getBodyPartCapsules();
    assert.equal(parts.length, 11, '11 live world-space limb capsules extracted');

    // Strike HEAD capsule specifically -> 1.5x critical damage multiplier + HEAD limb HP drops
    const headPart = parts.find(p => p.limbId === 'HEAD');
    assert.ok(headPart);
    const headHit = MobRushEngine.evaluateBladeAgainstBodyParts(
        { x: headPart.start.x - 0.3, y: headPart.start.y + 0.05, z: headPart.start.z },
        { x: headPart.start.x + 0.3, y: headPart.start.y + 0.05, z: headPart.start.z },
        parts, 0.06
    );
    assert.ok(headHit && headHit.limbId === 'HEAD' && headHit.dmgMult === 1.5);

    // Strike L_LEG capsule repeatedly -> cripples then severs L_LEG, hides L_LEG hitbox meshes & drops capsule count
    const legPart = parts.find(p => p.limbId === 'L_LEG');
    assert.ok(legPart);
    const legHit = MobRushEngine.evaluateBladeAgainstBodyParts(
        { x: legPart.start.x - 0.25, y: legPart.start.y - 0.1, z: legPart.start.z },
        { x: legPart.start.x + 0.25, y: legPart.start.y - 0.1, z: legPart.start.z },
        parts, 0.06
    );
    assert.ok(legHit && legHit.limbId === 'L_LEG');

    const d1 = ctrl.damageLimb('L_LEG', 75);
    assert.equal(d1.severed, false);
    assert.equal(ctrl.state.damage.limbs.L_LEG.hp, 25);
    const d2 = ctrl.damageLimb('L_LEG', 90);
    assert.equal(d2.severed, true, 'L_LEG severed below threshold');
    assert.ok(ctrl.getBodyPartCapsules().length === 9, 'severed L_LEG thigh+shin capsules removed from hit detection');
    assert.ok(ctrl.rig.bodyHitboxes.filter(hb => hb.limbId === 'L_LEG').every(hb => hb.mesh.visible === false));

    // Heal restores all 7 limbs & re-enables L_LEG hitboxes
    ctrl.healAllLimbs();
    assert.equal(ctrl.state.damage.limbs.L_LEG.severed, false);
    assert.equal(ctrl.state.damage.limbs.L_LEG.hp, 100);
    assert.equal(ctrl.getBodyPartCapsules().length, 11);
});

test('Offline monolith kinematics_lab.html bundles BiomechMeleeEngine, [9] Auto-Block & UI controls cleanly', () => {
    const htmlPath = 'monoliths/exports/kinematics_lab.html';
    if (fs.existsSync(htmlPath)) {
        const html = fs.readFileSync(htmlPath, 'utf8');
        assert.ok(html.includes('BiomechMeleeEngine'));
        assert.ok(html.includes('bm-move-select'));
        assert.ok(html.includes('onSteelClash'));
        assert.ok(html.includes("bindAction('Digit9'"));
        assert.ok(html.includes('mr-btn-autoblock'));
        assert.ok(html.includes('createSmoothFollowCamera'));
        assert.ok(html.includes('smooth-cam-panel'));
    }
    const betaPath = 'monoliths/exports/beta_monolith.html';
    if (fs.existsSync(betaPath)) {
        const bHtml = fs.readFileSync(betaPath, 'utf8');
        assert.ok(bHtml.includes("bindAction('Digit9'"));
        assert.ok(bHtml.includes('playerAutoBlock'));
        assert.ok(bHtml.includes('_smoothFollowCam'));
        assert.ok(bHtml.includes('evaluateKenshiBlockAttempt'));
        assert.ok(bHtml.includes('evaluatePlayerKenshiBlock'));
    }
});

test('Kenshi-style Skill-Based Blocking math, limb/crowd penalties, 3D reaction speed & parry window scaling', () => {
    // 1. Curve scaling across 0..200 MELEE_DEF
    const nov = computeKenshiBlockStats(10, { attackerAtt: 20, weaponType: 'sword_1h' });
    const seas = computeKenshiBlockStats(90, { attackerAtt: 20, weaponType: 'sword_1h' });
    const mast = computeKenshiBlockStats(180, { attackerAtt: 20, weaponType: 'sword_1h' });
    assert.ok(nov.effectiveChance < seas.effectiveChance && seas.effectiveChance < mast.effectiveChance);
    assert.ok(nov.consistency < 0.36 && seas.consistency > 0.60 && mast.consistency >= 0.94);
    assert.ok(nov.lerpRate < 14 && mast.lerpRate > 27, 'Master reaction lerpRate must far exceed Novice');
    assert.ok(nov.jitterAmp > mast.jitterAmp * 5, 'Novice guard tracking jitter must exceed Master');
    assert.ok(nov.multiPenaltyPerHit > 0.13 && mast.multiPenaltyPerHit <= 0.051, 'Crowd overwhelm drops from 15% to 5%');

    // 2. Weapon / off-hand & L_ARM / R_ARM penalties
    const withShield = computeKenshiBlockStats(60, { weaponType: 'sword_1h', offHandType: 'shield', shieldSkillPoints: 100 });
    const unarmed = computeKenshiBlockStats(60, { weaponType: 'unarmed' });
    assert.ok(withShield.effectiveChance > unarmed.effectiveChance + 0.30);
    const armDamaged = computeKenshiBlockStats(100, { weaponType: 'sword_2h', rArmSevered: true });
    assert.ok(armDamaged.effectiveChance < computeKenshiBlockStats(100, { weaponType: 'sword_2h' }).effectiveChance - 0.25);

    // 3. Outcomes: BLOCKED, PARTIAL_BLOCK, GUARD_BROKEN, CAUGHT_MID_SWING + opponent XP scaling
    const blkClean = evaluateKenshiBlockAttempt({ defenderDef: 140, attackerAtt: 160, incomingDamage: 40, roll: 0.10 });
    assert.equal(blkClean.outcome, 'BLOCKED');
    assert.equal(blkClean.damage, 0);
    assert.equal(blkClean.counterWindowOpen, true);
    const blkWeakFoe = evaluateKenshiBlockAttempt({ defenderDef: 140, attackerAtt: 10, incomingDamage: 40, roll: 0.10 });
    assert.ok(blkClean.xpGain > blkWeakFoe.xpGain * 2.0, 'Stronger opponent yields higher MELEE_DEF XP');

    const blkPartial = evaluateKenshiBlockAttempt({ defenderDef: 80, attackerAtt: 80, incomingDamage: 40, roll: 0.60 });
    assert.equal(blkPartial.outcome, 'PARTIAL_BLOCK');
    assert.ok(blkPartial.damage > 0 && blkPartial.damage < 40);

    const blkBusy = evaluateKenshiBlockAttempt({ defenderDef: 190, attackerAtt: 10, incomingDamage: 40, defenderBusy: true, roll: 0.01 });
    assert.equal(blkBusy.outcome, 'CAUGHT_MID_SWING');
    assert.equal(blkBusy.damage, 40);

    const blkExhausted = evaluateKenshiBlockAttempt({ defenderDef: 190, attackerAtt: 10, incomingDamage: 40, defenderStamina: 1, roll: 0.01 });
    assert.equal(blkExhausted.outcome, 'GUARD_BROKEN');

    // 4. THRUST_DEFLECT zone & posture angles
    const thrustZone = computeAutoBlockGuardZone('thrust', 1.15, 140);
    assert.equal(thrustZone.zone, 'THRUST_DEFLECT');
    assert.ok(Math.abs(thrustZone.torsoTurnRad) > 0.3 && thrustZone.pelvisDrop > 0.05);

    // 5. KinematicsBridge setMeleeDefenseSkill + setGuardHold + full-body defensive brace
    const scene = new THREE.Scene();
    const ctrl = KinematicsBridge.createController(THREE, { scene, weaponType: 'sword_2h', withQuadruped: false, withHuntsmanSwarm: false });
    ctrl.setMeleeDefenseSkill(175);
    assert.equal(ctrl.getMeleeDefenseSkill(), 175);
    ctrl.setGuardHold(true);
    let telG = null;
    for (let i = 0; i < 15; i++) telG = ctrl.stepFromInput(0.016, {});
    assert.equal(telG.guardHold, true);
    assert.equal(telG.autoBlockActive, true);
    assert.ok(telG.autoBlockBlend > 0.85);
    ctrl.setGuardHold(false);

    // 6. MobRushEngine + MobRushVfx enemy 3D blade blocking & player skill-block integration
    const arena3D = createMobRushArena3D(THREE, scene, { maxSimultaneous: 3, playerMeleeDef: 150 });
    arena3D.start(1);
    const firstMob = arena3D.state.mobs[0];
    firstMob.x = 0; firstMob.z = 1.4; firstMob.combatAge = 1.0;
    const mobBlockRes = arena3D.applyPlayerStrike({
        pos: { x: 0, y: 0, z: 0 }, heading: 0, weaponType: 'sword_1h', damage: 44,
        forceKenshiBlock: true, mobBlockRoll: 0.05
    });
    assert.equal(mobBlockRes.clashes.length, 1, 'Mob with meleeDef must parry low roll');
    assert.equal(mobBlockRes.hits.length, 0);

    // 7. evaluateParryWindow skill scaling
    const lowParry = evaluateParryWindow(0.45, 'interactive', { meleeDef: 10, attackerAtt: 100 });
    const highParry = evaluateParryWindow(0.45, 'interactive', { meleeDef: 185, attackerAtt: 20 });
    assert.equal(lowParry.hit, false);
    assert.equal(highParry.hit, true);

    // 8. Live VM check inside compiled beta_monolith.html
    const betaPath = 'monoliths/exports/beta_monolith.html';
    if (fs.existsSync(betaPath)) {
        const bHtml = fs.readFileSync(betaPath, 'utf8');
        const bIdx = JSON.parse(fs.readFileSync('monoliths/beta_monolith/monolith.index.json', 'utf8'));
        const bLines = bHtml.split('\n');
        const rcMod = bIdx.modules.find(m => m.file === 'src/render_core/');
        const gameMods = bIdx.modules.filter(m => m.file.startsWith('modules/'));
        const bSlice = [
            ...bLines.slice(rcMod.exportLineRange[0] - 1, rcMod.exportLineRange[1]).filter(l => !l.includes('THREE')),
            ...gameMods.flatMap(m => bLines.slice(m.exportLineRange[0] - 1, m.exportLineRange[1])),
            '({ GameState, SkillEngine, WorldNodesSystem, HostileThreatsSystem, NavigationAgendaSystem })'
        ].join('\n');
        // Full script VM check (since bundle exports BiomechMeleeEngine onto window)
        const sMatch = bHtml.match(/<script>([\s\S]*)<\/script>/);
        const mkEl = () => ({ innerHTML: '', textContent: '', value: '', style: {}, classList: { add() {}, remove() {}, toggle() {} }, appendChild() {}, addEventListener() {}, getContext: () => null });
        const bCtx = {
            console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
            ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL, URLSearchParams,
            performance: { now: () => 0 }, localStorage: { getItem: () => null, setItem() {} },
            innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
            addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {},
            document: { readyState: 'loading', body: mkEl(), getElementById: () => mkEl(), querySelectorAll: () => [], createElement: () => mkEl(), createElementNS: () => mkEl(), addEventListener() {} }
        };
        bCtx.globalThis = bCtx; bCtx.window = bCtx;
        const vmOut = vm.runInNewContext(sMatch[1] + '\n;({ GameState, SkillEngine, WorldNodesSystem, HostileThreatsSystem, NavigationAgendaSystem, BiomechMeleeEngine });', bCtx);
        assert.ok(vmOut.BiomechMeleeEngine.evaluateKenshiBlockAttempt);
        const defBefore = vmOut.SkillEngine.getSkill('MELEE_DEF').points;
        const wardBefore = vmOut.GameState.ward;
        const blkOut = vmOut.SkillEngine.evaluatePlayerKenshiBlock({ meleeAtt: 90 }, 16, { roll: 0.05 });
        assert.equal(blkOut.outcome, 'BLOCKED');
        assert.equal(blkOut.damage, 0);
        assert.ok(vmOut.SkillEngine.getSkill('MELEE_DEF').points > defBefore, 'Blocking in Beta evolves MELEE_DEF');
        assert.ok(vmOut.GameState.ward < wardBefore, 'Blocking drains ward stamina');

        // Armed guard Kenshi-blocks player strike on low roll
        const guard = vmOut.WorldNodesSystem.actors.find(a => a.role === 'GUARD' && !a.isKO);
        assert.ok(guard);
        const gRes = vmOut.WorldNodesSystem.strikeNearestActor(guard.x, guard.z, 34, { roll: 0.02 });
        assert.equal(gRes.blocked, true, 'Armed guard must block player strike on low roll');
        assert.equal(gRes.damage, 0);
    }
});

console.log(`\nALL ${passed} BIOMECH MELEE & RANGED KINEMATICS CHECKS PASSED!`);
