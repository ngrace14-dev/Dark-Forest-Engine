// ============================================================================
// Headless & Monolith Audit: 6 Motion, Combat, Carry, Crawl & Roll Sheets
// File: tools/audit/verify_six_motion_sheets.mjs
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as THREE from 'three';

import {
    KinematicsBridge,
    MASTER_KEYFRAME_SHEETS,
    CONFLICTING_RELIC_ANIMS,
    MotionRegistry,
    ACTION_ATTACK_CATALOG,
    ANIME_LOCOMOTION_POSTURES,
    CARRY_MODES,
    evalAnimeLocomotionPosture,
    evalActionAttackPose,
    evalProneCrawlCycle,
    evalWallRunCycle,
    evalCarryLocomotion,
    evalDodgeRollKeyframes,
    ROOT_TEXTURE_SHEETS
} from '../../src/render_core/index.js';
import { ROOT_TEXTURE_SHEETS as MOBILE_ROOT_SHEETS } from '../../ledger-mobile/src/core/asset_registry.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

console.log('='.repeat(80));
console.log('VERIFYING 6 MOTION, COMBAT, CARRY, CRAWL, WALL-RUN & DODGE ROLL SHEETS');
console.log('='.repeat(80));

// 1. Verify all 6 PNG sheets exist & are registered in desktop + mobile AssetRegistry
const SIX_SHEETS = [
    ['ANIME_WEAPON_LOCO_STRIP',   'Meshy_AI_Anime Weapon Locomotion Postures Strip.png'],
    ['COMBAT_ARCHERY_STRIP',      'Meshy_AI_Combat Melee and Archery Keyframes Strip.png'],
    ['LIGHT_MELEE_SPEAR_SHIELD',  'Meshy_AI_Light Melee Spear and Shield Keyframes.png'],
    ['LOCOMOTION_STEALTH_SHEET',  'Meshy_AI_Locomotion and Stealth Traversal.png'],
    ['PARKOUR_HEAVY_CARRY_SHEET', 'Meshy_AI_Parkour and Heavy Object Interaction.png'],
    ['SOULS_DODGE_JUMP_SHEET',    'Meshy_AI_Souls Like Dodge Roll Jump Keyframes.png']
];
for (const [key, fname] of SIX_SHEETS) {
    assert.equal(ROOT_TEXTURE_SHEETS[key], fname, `Missing ROOT_TEXTURE_SHEETS.${key}`);
    assert.equal(MOBILE_ROOT_SHEETS[key], fname, `Missing mobile ROOT_TEXTURE_SHEETS.${key}`);
    const full = path.join(ROOT, fname);
    assert.ok(fs.existsSync(full), `Missing PNG at repo root: ${full}`);
    assert.equal(fs.readFileSync(full).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
}
console.log('  [PASS] All 6 PNG sheets verified on disk and registered in desktop + mobile AssetRegistry.');

// 2. Pure-JS keyframe evaluator assertions
assert.equal(Object.keys(ACTION_ATTACK_CATALOG).length, 6);
assert.equal(Object.keys(ANIME_LOCOMOTION_POSTURES).length, 5);
for (const [wpn, off] of [['sword_1h', 'none'], ['dagger_1h', 'dagger'], ['sword_2h', 'none'], ['spear', 'none'], ['sword_1h', 'shield']]) {
    const an = evalAnimeLocomotionPosture(wpn, off, 1.0, 5.5, 0.4);
    assert.ok(an.leanRad >= 0.40 && an.leanRad <= 0.60, `${wpn}+${off} anime sprint lean out of spec: ${an.leanRad}`);
}
const crA = evalProneCrawlCycle(Math.PI * 0.5, 1.0);
assert.ok(crA.pelvisY <= 0.30 && crA.headLoSPitch < -0.5, 'Prone crawl must stay low with LoS head pitch');
assert.ok(crA.lArmFwd > crA.rArmFwd && crA.lKneeDrive < crA.rKneeDrive, 'Prone crawl must be strictly contralateral');

const wrA = evalWallRunCycle(0.3, 1, 0.436);
assert.ok(wrA.rollBankRad < -0.40, 'Wall run right-side must bank ~25 deg away from wall');

const cyObj = evalCarryLocomotion(CARRY_MODES.OBJECT_FRONT, 0.4, 1.0, 1.0);
const cyBod = evalCarryLocomotion(CARRY_MODES.BODY_SHOULDER, 0.4, 1.0, 1.0);
assert.ok(cyObj.speedMult < 0.75 && cyBod.speedMult < 0.70, 'Carry modes must encumber speed');
assert.ok(cyObj.comRearShift < 0 && cyBod.comRearShift < 0, 'Carry modes must shift CoM rearward');

const drStart = evalDodgeRollKeyframes(0.05, 0.95);
const drApex = evalDodgeRollKeyframes(0.20, 0.95);
const drRec = evalDodgeRollKeyframes(0.85, 0.95);
assert.equal(drStart.iFramesActive, false);
assert.equal(drApex.iFramesActive, true, 'Roll apex (0.10-0.32s) must grant I-Frames');
assert.equal(drRec.vulnerableRecovery, true, 'Roll tail (>0.70s) must enter vulnerable recovery');
console.log('  [PASS] All pure-JS evaluators (Anime, Crawl, WallRun, Carry, Dodge Roll, Action Attacks) passed.');

// 3. Live KinematicsBridge controller tests
const ctrl = KinematicsBridge.createController(THREE, {
    scene: new THREE.Scene(),
    weaponType: 'sword_1h',
    weaponStanceEnabled: true,
    sampleHeight: () => 0
});

// 3a. Souls-like Dodge Roll (0.95s, I-Frames, forward displacement, clean settle)
const startZ = ctrl.state.pos.z;
const rollRes = ctrl.triggerDodgeRoll(0, 3.15);
assert.equal(rollRes, 'roll');
let sawRollIFrames = false;
for (let i = 0; i < 65; i++) {
    const tel = ctrl.stepFromInput(1 / 60, {});
    assert.ok(Number.isFinite(tel.pelvisY));
    if (tel.dodgeIFramesActive) sawRollIFrames = true;
}
assert.ok(sawRollIFrames, 'Live Dodge Roll must expose dodgeIFramesActive during apex');
assert.ok(ctrl.state.pos.z > startZ + 2.5, `Dodge Roll must advance forward (got deltaZ=${(ctrl.state.pos.z - startZ).toFixed(2)})`);
assert.equal(ctrl.state.dodge.active, false, 'Dodge Roll must cleanly terminate by 1.08s');

// 3b. Prone Crawl (pelvis drop <= 0.30m + weapon hide + recovery)
ctrl.setCrawling(true);
for (let i = 0; i < 40; i++) {
    const tel = ctrl.stepFromInput(1 / 60, { fwdInput: 1, cameraYaw: 0 });
    assert.ok(Number.isFinite(tel.pelvisY));
}
assert.ok(ctrl.rig.pelvis.position.y <= 0.32, `Prone crawl pelvisY must stay <= 0.32m (got ${ctrl.rig.pelvis.position.y.toFixed(3)})`);
assert.equal(ctrl.rig.oneHandWeaponRoot.visible, false, 'Prone crawl must stow weapon');
ctrl.setCrawling(false);

// 3c. Carry Crate & Carry Body (prop visibility, encumbered speed, drop restore)
ctrl.setCarryMode('object_front');
assert.equal(ctrl.rig.carryCrateMesh.visible, true);
assert.equal(ctrl.rig.carryBodyDummyMesh.visible, false);
for (let i = 0; i < 40; i++) ctrl.stepFromInput(1 / 60, { fwdInput: 1, cameraYaw: 0 });
assert.ok(ctrl.state.vel.length() < 1.85, 'Carrying heavy crate must encumber walk speed');

ctrl.setCarryMode('body_shoulder');
assert.equal(ctrl.rig.carryBodyDummyMesh.visible, true);
assert.equal(ctrl.rig.carryCrateMesh.visible, false);
for (let i = 0; i < 40; i++) ctrl.stepFromInput(1 / 60, { fwdInput: 1, cameraYaw: 0 });
ctrl.setCarryMode('none');
assert.equal(ctrl.rig.carryBodyDummyMesh.visible, false);
assert.equal(ctrl.rig.oneHandWeaponRoot.visible, true, 'Dropping carry must restore held weapon');

// 3d. Wall-Run via stepFromExternal (beta_monolith path)
const wrTel = ctrl.stepFromExternal(1 / 60, { x: 1, z: 2, yaw: 0, isRunning: true, isWallRunning: true, wallSide: 1, wallTilt: 0.436 });
assert.equal(wrTel.wallRunActive, true);
ctrl.stepFromExternal(1 / 60, { x: 1, z: 2.1, yaw: 0, isRunning: false, isWallRunning: false });

// 3e. Anime Weapon Locomotion Postures (all 5)
ctrl.setLocomotionPostureStyle('anime');
for (const [wt, off] of [['sword_1h', 'none'], ['dagger_1h', 'dagger'], ['sword_2h', 'none'], ['spear', 'none'], ['sword_1h', 'shield']]) {
    ctrl.setWeapon(wt); ctrl.setOffHand(off);
    for (let i = 0; i < 20; i++) {
        const tel = ctrl.stepFromInput(1 / 60, { fwdInput: 1, cameraYaw: 0, isRunning: true });
        assert.ok(Number.isFinite(tel.pelvisY));
    }
}
ctrl.setLocomotionPostureStyle('classic');

// 3f. All 6 Action Attacks (incl. Recurve Bow draw/release & Shield Bash+Riposte)
for (const def of Object.values(ACTION_ATTACK_CATALOG)) {
    const started = ctrl.triggerActionAttack(def.id);
    assert.equal(started.moveId, def.id);
    if (def.bowVisible) assert.equal(ctrl.rig.recurveBowMesh.visible, true, 'recurve_bow_archery must show bow');
    const seen = new Set();
    const steps = Math.ceil((started.duration + 0.15) * 60);
    for (let i = 0; i < steps; i++) {
        const tel = ctrl.stepFromInput(1 / 60, {});
        assert.ok(Number.isFinite(tel.pelvisY));
        if (tel.actionAttackLastEvent) seen.add(tel.actionAttackLastEvent);
    }
    assert.ok(seen.size >= 1, `${def.id} must emit actionAttackLastEvent`);
    assert.equal(ctrl.rig.recurveBowMesh.visible, false, 'Bow must hide after attack finishes');
}

// 3g. Master Keyframe List & Relic Toggle Verification
assert.equal(MASTER_KEYFRAME_SHEETS.length, 11, 'Master Keyframe List must track all 11 canonical Meshy AI sheets');
assert.ok(Object.keys(CONFLICTING_RELIC_ANIMS).length >= 7, 'Conflicting relic animations must be explicitly cataloged');
assert.equal(MotionRegistry.isCanonicalMotionMode(), true, 'MotionRegistry must default to canonicalMotionMode = true');
const mCtrl = KinematicsBridge.createController(THREE, { scene: new THREE.Scene(), weaponType: 'sword_2h', weaponStanceEnabled: true, sampleHeight: () => 0 });
assert.equal(mCtrl.isCanonicalMotionMode(), true);
assert.equal(mCtrl.state.locomotionPostureStyle, 'anime', 'Master mode must default locomotionPostureStyle to anime');
assert.equal(mCtrl.triggerDodge(-1, 'auto', false), 'roll', 'Master mode auto dodge must use Souls Dodge Roll (relic side-slip OFF)');
mCtrl.state.dodge.active = false;
mCtrl.setWeapon('sword_2h');
const atk2h = mCtrl.triggerAction();
assert.ok(atk2h === 'heavy_overhead_cleave' || atk2h === 'heavy_horizontal_sweep', 'Master mode 2H must route to Combat Strip keyframe attack');
// Verify Rebooted Relic Chaining: Step 1 -> Step 2 (Sweep) -> Step 3 (diving_slam / juicy_hammer Finisher)
for (let f = 0; f < 32; f++) mCtrl.stepFromInput(1 / 60, {});
if (atk2h === 'heavy_overhead_cleave') {
    assert.equal(mCtrl.triggerAction(), 'heavy_horizontal_sweep', '2H Step 2 must chain into heavy_horizontal_sweep');
    for (let f = 0; f < 32; f++) mCtrl.stepFromInput(1 / 60, {});
}
mCtrl.state.actionAttack._chainedOnce = false;
mCtrl.state.actionAttack.u = 0.55;
if (mCtrl.state.actionAttack.moveId === 'heavy_overhead_cleave') mCtrl.state.actionAttack.moveId = 'heavy_horizontal_sweep';
const step3 = mCtrl.triggerAction();
assert.ok(step3 === 'weighted_greatsword' || step3 === 'juicy_hammer', `2H Step 3 must reboot diving_slam/juicy_hammer finisher (got ${step3})`);
mCtrl.state.combo.active = false; mCtrl.state.weaponPhysics.active = false; mCtrl.stopActionAttack();

// Verify Rebooted Relic Backstep on holdingBack=true
assert.equal(mCtrl.triggerDodge(0, 'auto', true), 'back', 'holdingBack=true must trigger rebooted Airborne Backstep');
mCtrl.state.dodge.active = false;

// Verify Rebooted Relic Step 2 after Spear, Dagger & Shield Master Keyframes
mCtrl.setWeapon('spear');
assert.equal(mCtrl.triggerAction(), 'spear_piston_thrust', 'Master mode spear must route to Spear Keyframe thrust');
for (let f = 0; f < 20; f++) mCtrl.stepFromInput(1 / 60, {});
assert.equal(mCtrl.triggerAction(), 'juicy_spear', 'Spear Step 2 must reboot upgraded juicy_spear lunge');
mCtrl.state.combo.active = false; mCtrl.stopActionAttack();
mCtrl.setWeapon('dagger_1h');
assert.equal(mCtrl.triggerAction(), 'dual_daggers_cross', 'Master mode dagger must route to Dual Daggers Cross');
for (let f = 0; f < 16; f++) mCtrl.stepFromInput(1 / 60, {});
assert.equal(mCtrl.triggerAction(), 'juicy_sword', 'Dagger Step 2 must reboot twin rising crosscut');
mCtrl.state.combo.active = false; mCtrl.stopActionAttack();
mCtrl.setWeapon('sword_1h'); mCtrl.setOffHand('shield');
assert.equal(mCtrl.triggerAction(), 'shield_bash_riposte', 'Master mode shield must route to Shield Bash + Riposte');
for (let f = 0; f < 24; f++) mCtrl.stepFromInput(1 / 60, {});
assert.equal(mCtrl.triggerAction(), 'juicy_sword', 'Shield Step 2 must reboot shield-locked follow-up slash');
mCtrl.state.combo.active = false; mCtrl.stopActionAttack();
assert.ok(MotionRegistry.listRebootedRelics().every(r => r.status === 'REBOOTED_ACTIVE'), 'All 7 relic animations must be marked REBOOTED_ACTIVE');
mCtrl.setCanonicalMotionMode(false);
assert.equal(mCtrl.state.locomotionPostureStyle, 'classic', 'Disabling Master mode restores classic locomotion');
assert.equal(mCtrl.triggerDodge(-1, 'auto', false), 'side', 'Disabling Master mode restores legacy side dodge');
mCtrl.setCanonicalMotionMode(true);
console.log('  [PASS] Live KinematicsBridge passed Roll, Crawl, Carry Crate/Body, Wall-Run, Anime Postures, 6 Action Attacks & Master Keyframe Relic Toggle.');

// 4. Compiled monolith VM checks (kinematics_lab.html + beta_monolith.html)
for (const mName of ['kinematics_lab.html', 'beta_monolith.html']) {
    const html = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', mName), 'utf8');
    assert.ok(html.includes('ActionPosesEngine') && html.includes('triggerDodgeRoll') && html.includes('setCarryMode'), `${mName} must bundle ActionPosesEngine & API`);
    const m = html.match(/<script>([\s\S]*)<\/script>/);
    assert.ok(m, `${mName} missing inline script`);
    const sandbox = {
        window: {}, document: { readyState: 'loading', getElementById: () => null, querySelectorAll: () => [], addEventListener: () => {} },
        navigator: { userAgent: 'node' }, performance: { now: () => 0 }, requestAnimationFrame: () => 0,
        console, Math, Date, JSON, Array, Object, Number, String, Boolean, Map, Set, Uint8Array, Float32Array, Uint16Array, Uint32Array
    };
    sandbox.window = sandbox; sandbox.self = sandbox;
    const vmCtx = vm.createContext(sandbox);
    vm.runInContext(m[1], vmCtx);
    assert.ok(vm.runInContext('typeof ActionPosesEngine !== "undefined" && Object.keys(ActionPosesEngine.ACTION_ATTACK_CATALOG).length === 6', vmCtx), `${mName} must expose ActionPosesEngine`);
}
console.log('  [PASS] Compiled kinematics_lab.html and beta_monolith.html bundle and execute ActionPosesEngine.');
console.log('ALL 6 MOTION, COMBAT, CARRY, CRAWL & ROLL AUDITS PASSED.');

