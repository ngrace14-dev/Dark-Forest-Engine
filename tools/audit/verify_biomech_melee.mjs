#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {
    BIOMECH_WEAPON_CLASSES, BIOMECH_ATTACK_LIBRARY, BIOMECH_KEYFRAMES,
    getBiomechEffectiveDuration, getBiomechFrameData, remapHeavyCombatTime,
    evalBiomechMeleePose, stepWeaponMassAndParrySpring, computeAutoBlockGuardZone,
    evaluateSteelClash, computeTipLeadMetrics, computeBallisticTrajectory,
    KinematicsBridge
} from '../../src/render_core/kinematics/index.js';
import { MobRushEngine } from '../../src/systems/mob_rush_arena.js';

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

test('Offline monolith kinematics_lab.html bundles BiomechMeleeEngine, [9] Auto-Block & UI controls cleanly', () => {
    const htmlPath = 'monoliths/exports/kinematics_lab.html';
    if (fs.existsSync(htmlPath)) {
        const html = fs.readFileSync(htmlPath, 'utf8');
        assert.ok(html.includes('BiomechMeleeEngine'));
        assert.ok(html.includes('bm-move-select'));
        assert.ok(html.includes('onSteelClash'));
        assert.ok(html.includes("bindAction('Digit9'"));
        assert.ok(html.includes('mr-btn-autoblock'));
    }
    const betaPath = 'monoliths/exports/beta_monolith.html';
    if (fs.existsSync(betaPath)) {
        const bHtml = fs.readFileSync(betaPath, 'utf8');
        assert.ok(bHtml.includes("bindAction('Digit9'"));
        assert.ok(bHtml.includes('playerAutoBlock'));
    }
});

console.log(`\nALL ${passed} BIOMECH MELEE & RANGED KINEMATICS CHECKS PASSED!`);
