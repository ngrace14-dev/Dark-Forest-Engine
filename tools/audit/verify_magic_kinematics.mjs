// ============================================================================
// Headless & Monolith Audit: 4-Sheet Magic Casting & Grand Ritual Kinematics
// File: tools/audit/verify_magic_kinematics.mjs
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as THREE from 'three';

import {
    KinematicsBridge,
    MAGIC_POSE_CATALOG,
    getMagicAnimForSpell,
    evalLogSpiralTarget,
    evalViscousTensionCurve,
    evalSerpentineSpineWave,
    evalScalarFluxScale,
    evalVoidInversionWeight,
    evalShoulderTremorOffset,
    invertPoleVectorSafe,
    ROOT_TEXTURE_SHEETS
} from '../../src/render_core/index.js';
import { ROOT_TEXTURE_SHEETS as MOBILE_ROOT_SHEETS } from '../../ledger-mobile/src/core/asset_registry.js';
import { MASTER_MAGIC_CATALOG } from '../../src/systems/item_and_magic_catalog.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

console.log('='.repeat(80));
console.log('VERIFYING 4-SHEET MAGIC CASTING & GRAND RITUAL KINEMATICS');
console.log('='.repeat(80));

// 1. Verify all 4 newly uploaded PNG reference sheets exist & are registered
const MAGIC_SHEETS = [
    ['MAGIC_CASTING_STRIP',   'Meshy_AI_Magic Casting Keyframes Strip.png'],
    ['COLD_RESIN_KEYFRAMES',  'Meshy_AI_Cold Resin Synthesis Keyframes.png'],
    ['SLAG_WEEVIL_SHEET',     'Meshy_AI_Slag Weevil Fluid Manipulation Sheet.png'],
    ['ELDER_FUTHARK_RITUALS', 'Meshy_AI_Elder Futhark Grand Rituals Sheet.png']
];
for (const [key, fname] of MAGIC_SHEETS) {
    assert.equal(ROOT_TEXTURE_SHEETS[key], fname, `Missing ROOT_TEXTURE_SHEETS.${key}`);
    assert.equal(MOBILE_ROOT_SHEETS[key], fname, `Missing mobile ROOT_TEXTURE_SHEETS.${key}`);
    const full = path.join(ROOT, fname);
    assert.ok(fs.existsSync(full), `Missing PNG file at repo root: ${full}`);
    const hdr = fs.readFileSync(full).subarray(0, 8).toString('hex');
    assert.equal(hdr, '89504e470d0a1a0a', `${fname} must be a valid PNG`);
}
console.log('  [PASS] All 4 uploaded magic keyframe sheets verified at repo root & AssetRegistry (desktop + mobile).');

// 2. Mathematical curve validation
assert.equal(Object.keys(MAGIC_POSE_CATALOG).length, 9, 'Expected 9 canonical magic kinematic moves');
for (const sp of MASTER_MAGIC_CATALOG) {
    const mapped = getMagicAnimForSpell(sp.id);
    assert.ok(MAGIC_POSE_CATALOG[mapped], `Spell ${sp.id} mapped to invalid animation ${mapped}`);
}

const sp0 = evalLogSpiralTarget(0.0);
const spMid = evalLogSpiralTarget(0.5);
const spEnd = evalLogSpiralTarget(1.0);
assert.ok(sp0.radius > spMid.radius && spMid.radius > spEnd.radius, 'Log spiral must pull inward toward COM');

const vtPre = evalViscousTensionCurve(0.45);
const vtPeak = evalViscousTensionCurve(0.55);
const vtSnap = evalViscousTensionCurve(0.60);
const vtSettle = evalViscousTensionCurve(0.95);
assert.ok(vtPeak.tension > vtPre.tension && vtSnap.cavitationTriggered && vtSettle.tension > 0.7, 'Viscous curve must ramp, cavitate, and settle near 0.90');

const sw0 = evalSerpentineSpineWave(0.10);
assert.notEqual(sw0.pelvisRoll, sw0.cervicalRoll, 'Serpentine spine wave must maintain phase lag from pelvis to neck');

const trL = evalShoulderTremorOffset(0.01, true, 1.0);
const trR = evalShoulderTremorOffset(0.01, false, 1.0);
assert.ok(Math.abs(trL.rotScapula) <= 0.065 && Math.abs(trR.rotClavicle) <= 0.04, '28Hz tremor amplitudes must stay within spec rad bounds');
assert.ok(trL.rotScapula * trR.rotScapula <= 0, 'Left/Right tremor must run ~180 deg out of phase');

assert.ok(Math.abs(evalScalarFluxScale(0.0) - 1.0) < 1e-4, 'S(0) must equal 1.0');
assert.ok(Math.abs(evalScalarFluxScale(0.40) - 4.0) < 1e-3, 'S(0.40) peak must reach 4.00x');
assert.ok(Math.abs(evalScalarFluxScale(0.81) - 0.25) < 1e-4, 'S(0.81) collapse must snap to 0.25x');
assert.ok(Math.abs(evalScalarFluxScale(1.0) - 1.0) < 1e-4, 'S(1.0) must settle back to 1.00x');
assert.equal(evalVoidInversionWeight(0.75), 1.0, 'Void inversion must lock at t=0.75');

const basePole = new THREE.Vector3(0, 0, 1);
const limbAx = new THREE.Vector3(0, -1, 0);
const invHalf = invertPoleVectorSafe(THREE, basePole, limbAx, 0.5, 0.16);
const invFull = invertPoleVectorSafe(THREE, basePole, limbAx, 1.0, 0.16);
assert.ok(Math.abs(invHalf.length() - 1) < 1e-4 && invHalf.x !== 0, 'inv=0.5 must use epsilon-offset without 180-deg singularity');
assert.ok(invFull.dot(basePole) < -0.999, 'inv=1.0 must invert pole direction');
console.log('  [PASS] All mathematical curves, 13-spell mappings & pole-inversion safety checks passed.');

// 3. Live KinematicsBridge controller tests across all 9 animations
const scene = new THREE.Scene();
const ctrl = KinematicsBridge.createController(THREE, {
    scene,
    x: 5.0,
    z: -3.0,
    weaponType: 'sword_1h',
    weaponStanceEnabled: true,
    showShoulderExo: true,
    sampleHeight: () => 0
});

for (const def of Object.values(MAGIC_POSE_CATALOG)) {
    const started = ctrl.triggerMagicCast(def.id, { loop: false });
    assert.equal(started.moveId, def.id);
    assert.equal(ctrl.rig.oneHandWeaponRoot.visible, false, `${def.id} must hide held weapon while casting`);
    if (def.id === 'tally_stick_grip') {
        assert.equal(ctrl.rig.tallyStickMesh.visible, true, 'tally_stick_grip must show tallyStickMesh');
    } else if (def.id === 'cauterization_tremor') {
        assert.equal(ctrl.rig.slagCanisterMesh.visible, true, 'cauterization_tremor must show slagCanisterMesh');
    }

    let maxScale = 1.0;
    let minScale = 1.0;
    let maxInv = 0.0;
    const seenEvents = new Set();
    const steps = Math.ceil((started.duration + 0.15) * 60);
    for (let i = 0; i < steps; i++) {
        const tel = ctrl.stepFromInput(1 / 60, {});
        assert.ok(Number.isFinite(tel.pelvisY) && Number.isFinite(tel.magicScalarScale), `${def.id} produced NaN telemetry`);
        if (tel.magicLastEvent) seenEvents.add(tel.magicLastEvent);
        maxScale = Math.max(maxScale, ctrl.rig.root.scale.x);
        minScale = Math.min(minScale, ctrl.rig.root.scale.x);
        maxInv = Math.max(maxInv, tel.magicVoidInversion || 0);
        ctrl.rig.root.updateMatrixWorld(true);
        const anchorCheck = new THREE.Vector3(ctrl.state.pos.x, 0, ctrl.state.pos.z).applyMatrix4(ctrl.rig.root.matrixWorld);
        assert.ok(anchorCheck.distanceTo(new THREE.Vector3(ctrl.state.pos.x, 0, ctrl.state.pos.z)) < 1e-3, `${def.id} drifted ground anchor during root scaling!`);
    }
    if (def.id === 'rune_lock_snap') assert.ok(seenEvents.has('RUNE_LOCK_ACTIVATED'), 'rune_lock_snap must fire RUNE_LOCK_ACTIVATED');
    if (def.id === 'resin_pull_vortex') assert.ok(seenEvents.has('RESIN_VORTEX_COMPRESSED'), 'resin_pull_vortex must fire RESIN_VORTEX_COMPRESSED');
    if (def.id === 'viscous_tension_snapping') assert.ok(seenEvents.has('RESIN_CAVITATION_BURST'), 'viscous_tension_snapping must fire RESIN_CAVITATION_BURST');
    if (def.id === 'scalar_flux_dilation') {
        assert.ok(maxScale > 3.85 && minScale <= 0.26, `scalar_flux_dilation must hit 4x peak & 0.25x snap (got ${minScale.toFixed(2)}..${maxScale.toFixed(2)})`);
        assert.ok(seenEvents.has('SCALAR_COLLAPSE_IMPACT'), 'scalar_flux_dilation must fire SCALAR_COLLAPSE_IMPACT');
    }
    if (def.id === 'void_touch_inversion') {
        assert.ok(maxInv >= 0.99 && seenEvents.has('VOID_INVERSION_LOCKED'), 'void_touch_inversion must reach 100% inversion');
    }

    ctrl.stopMagicCast();
    assert.equal(ctrl.rig.root.scale.x, 1, 'stopMagicCast must restore root scale to 1.0');
    assert.equal(ctrl.rig.tallyStickMesh.visible, false, 'stopMagicCast must hide tallyStickMesh');
    assert.equal(ctrl.rig.slagCanisterMesh.visible, false, 'stopMagicCast must hide slagCanisterMesh');
    assert.equal(ctrl.rig.oneHandWeaponRoot.visible, true, 'stopMagicCast must restore held weapon visibility');
}

// 3b. Verify void_touch_inversion physically moves knee behind hip-ankle chord vs normal stance
ctrl.stepFromInput(1 / 60, {});
const normalKneeZ = ctrl.rig.lShin.position.z;
ctrl.triggerMagicCast('void_touch_inversion', { loop: true });
for (let i = 0; i < 100; i++) ctrl.stepFromInput(1 / 60, {});
const invertedKneeZ = ctrl.rig.lShin.position.z;
assert.ok(invertedKneeZ < normalKneeZ - 0.04, `Void inversion must retro-flex knee backward (normalZ=${normalKneeZ.toFixed(3)}, invertedZ=${invertedKneeZ.toFixed(3)})`);
ctrl.stopMagicCast();
console.log('  [PASS] Live KinematicsBridge executed all 9 magic animations with ground-anchor stability & prop toggling.');

// 4. Verify compiled monoliths bundle MagicPosesEngine and triggerMagicCast
for (const mName of ['kinematics_lab.html', 'beta_monolith.html']) {
    const html = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', mName), 'utf8');
    assert.ok(html.includes('MagicPosesEngine') && html.includes('triggerMagicCast'), `${mName} must bundle MagicPosesEngine & triggerMagicCast`);
    const m = html.match(/<script>([\s\S]*)<\/script>/);
    assert.ok(m, `${mName} missing inline script`);
    const sandbox = {
        window: {}, document: { readyState: 'loading', getElementById: () => null, querySelectorAll: () => [], addEventListener: () => {} },
        navigator: { userAgent: 'node' }, performance: { now: () => 0 }, requestAnimationFrame: () => 0,
        console, Math, Date, JSON, Array, Object, Number, String, Boolean, Map, Set, Uint8Array, Float32Array, Uint16Array, Uint32Array
    };
    sandbox.window = sandbox;
    sandbox.self = sandbox;
    const vmCtx = vm.createContext(sandbox);
    vm.runInContext(m[1], vmCtx);
    assert.ok(vm.runInContext('typeof MagicPosesEngine !== "undefined" && Object.keys(MagicPosesEngine.CATALOG).length === 9', vmCtx), `${mName} runtime must expose MagicPosesEngine (9 moves)`);
}
console.log('  [PASS] Compiled kinematics_lab.html and beta_monolith.html bundle and execute MagicPosesEngine.');
console.log('ALL 4-SHEET MAGIC KINEMATICS AUDITS PASSED.');

