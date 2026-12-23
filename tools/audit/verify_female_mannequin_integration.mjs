// ============================================================================
// Headless & Monolith Audit: Female Sculpted Mannequin (KineWrap + Pass 6)
// File: tools/audit/verify_female_mannequin_integration.mjs
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as THREE from 'three';

import {
    FEMALE_STRUCT_DEFAULTS,
    FEMALE_PROPORTION_SLIDER_DEFS,
    getFemaleSegmentLengths,
    buildFemaleMannequinChestGeometry,
    buildFemaleMannequinPelvisGeometry,
    buildFemaleMannequinWaistBallGeometry,
    buildFemaleLimbGeometry,
    applyArmorPalette,
    applyKenshiGearSlots,
    remeshRigToTextures,
    KinematicsBridge
} from '../../src/render_core/index.js';
import {
    FEMALE_STRUCT_DEFAULTS as MOBILE_FEMALE_DEFAULTS,
    buildFemaleMannequinPelvisGeometry as mobileBuildPelvis
} from '../../ledger-mobile/src/render_core/index.js';
import { ACTOR_BODY_FRAMES, classifyActor } from '../../src/systems/actor_category_registry.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

console.log('='.repeat(80));
console.log('VERIFYING FEMALE MANNEQUIN INTEGRATION (KINEWRAP + PASS 6 DUAL-SPHERE GLUTES)');
console.log('='.repeat(80));

// 1. Constants, Desktop/Mobile Parity & Actor Registry
assert.equal(FEMALE_STRUCT_DEFAULTS.bustCurve, 1.08);
assert.equal(FEMALE_STRUCT_DEFAULTS.gluteMass, 1.10);
assert.equal(MOBILE_FEMALE_DEFAULTS.gluteMass, FEMALE_STRUCT_DEFAULTS.gluteMass);
assert.equal(typeof mobileBuildPelvis, 'function');
assert.equal(FEMALE_PROPORTION_SLIDER_DEFS.body.length, 11);
assert.equal(FEMALE_PROPORTION_SLIDER_DEFS.face.length, 7);
assert.equal(ACTOR_BODY_FRAMES.FEMALE, 'female');
assert.equal(classifyActor({ role: 'VILLAGER', bodyFrame: 'female' }).bodyFrame, 'female');
assert.equal(classifyActor({ role: 'VILLAGER' }).bodyFrame, 'standard');
console.log('  [PASS] Female defaults, slider schemas, mobile parity & actor registry verified.');

// 2. Geometry Integrity: Locked Chest + Pass 6 Dual-Sphere Glutes + Seam Continuity
function assertFiniteGeometry(geom, label) {
    const pos = geom.getAttribute('position');
    const norm = geom.getAttribute('normal');
    assert.ok(pos && pos.count > 100, `${label} must have dense geometry`);
    for (let i = 0; i < pos.count; i++) {
        assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)), `${label} vertex ${i} must be finite`);
        assert.ok(Number.isFinite(norm.getX(i)) && Number.isFinite(norm.getY(i)) && Number.isFinite(norm.getZ(i)), `${label} normal ${i} must be finite`);
    }
}

const chestGeo = buildFemaleMannequinChestGeometry(THREE, FEMALE_STRUCT_DEFAULTS);
assertFiniteGeometry(chestGeo, 'FemaleChest');
assert.ok(chestGeo.userData.quadLoopEdges?.length > 0 && chestGeo.userData.featureLoopEdges?.length > 0, 'Chest must preserve quad & feature loops');

const pelvisGeo = buildFemaleMannequinPelvisGeometry(THREE, FEMALE_STRUCT_DEFAULTS);
assertFiniteGeometry(pelvisGeo, 'FemalePelvisPass6');
assert.equal(pelvisGeo.getAttribute('position').count, 97 * 65, 'Pass 6 pelvis must use 96x64 grid (97*65 vertices)');
assert.ok(pelvisGeo.userData.featureLoopEdges?.length > 0, 'Pass 6 pelvis must emit midline & fold feature loops');

// Verify Dual-Sphere Glute Cheek Pop vs. Midline Kiss Seam (two globes kissing along phi=0)
const pPos = pelvisGeo.getAttribute('position');
const cols = 97;
const midRow = Math.round(64 * 0.43);
const cleftZ = pPos.getZ(midRow * cols + 0);
const rightCheekZ = pPos.getZ(midRow * cols + 9);
const leftCheekZ = pPos.getZ(midRow * cols + (96 - 9));
assert.ok(rightCheekZ < cleftZ - 0.009 && leftCheekZ < cleftZ - 0.009 && cleftZ < -0.070,
    `Dual-sphere cheek globes (${rightCheekZ.toFixed(4)}m / ${leftCheekZ.toFixed(4)}m) must form a distinct yet supported U-cleft (${cleftZ.toFixed(4)}m)`);
assert.ok(Math.abs(rightCheekZ - leftCheekZ) < 1e-4, 'Left/right glute globes must be bilaterally symmetric');

// Verify Matched 0.0112m Lumbar S-Curve Seam between Pelvis Top (v=1) & Waist Ball (v=0.435)
const waistGeo = buildFemaleMannequinWaistBallGeometry(THREE, FEMALE_STRUCT_DEFAULTS);
assertFiniteGeometry(waistGeo, 'FemaleWaistBall');
const L = getFemaleSegmentLengths(FEMALE_STRUCT_DEFAULTS);
const pelvisBackTopZ = pPos.getZ(64 * cols + 0);
const wPos = waistGeo.getAttribute('position');
const wRow = Math.round(32 * 0.435);
const waistBackZ = wPos.getZ(wRow * 65 + 0);
assert.ok(Math.abs(pelvisBackTopZ - waistBackZ) < 0.0025,
    `Lumbar S-curve seam between pelvis top (${pelvisBackTopZ.toFixed(4)}m) and waist (${waistBackZ.toFixed(4)}m) must match within 2.5mm`);

const thighGeoL = buildFemaleLimbGeometry(THREE, 'thigh', L.thighL, 1, FEMALE_STRUCT_DEFAULTS);
assertFiniteGeometry(thighGeoL, 'FemaleThighPass6');
const { buildFemaleSculptedHeadGeometry } = await import('../../src/render_core/kinematics/female_mannequin_builder.js');
const headGeo = buildFemaleSculptedHeadGeometry(THREE, FEMALE_STRUCT_DEFAULTS);
assertFiniteGeometry(headGeo, 'FemaleSmoothMannequinHead');
console.log(`  [PASS] Pass 6 geometry verified (CheekZ=${rightCheekZ.toFixed(4)}m vs CleftZ=${cleftZ.toFixed(4)}m, Lumbar seam diff=${Math.abs(pelvisBackTopZ - waistBackZ).toFixed(4)}m).`);


// 3. Zero-Degradation Live Controller Switching (Standard <-> Female) & Slider Checks
const scene = new THREE.Scene();
const ctrl = KinematicsBridge.createController(THREE, {
    scene, weaponType: 'sword_1h', offHandType: 'scabbard', weaponStanceEnabled: true, sampleHeight: () => 0
});
assert.equal(ctrl.getBodyFrame(), 'standard');
const stdChestCount = ctrl.rig.bodyMeshes.chestBox.geometry.getAttribute('position').count;

assert.equal(ctrl.setBodyFrame('female', { femaleShaderMode: 'carbonMode', femaleLoopsVisible: true }), 'female');
assert.equal(ctrl.getBodyFrame(), 'female');
assert.equal(ctrl.rig.isFemaleMannequin, true);
assert.equal(ctrl.rig.femaleWireOverlays[0].visible, true);

// Verify TextureRemesher NEVER displaces/degrades female sculpted meshes
const femChestCountBefore = ctrl.rig.bodyMeshes.chestBox.geometry.getAttribute('position').count;
const femPelvisCountBefore = ctrl.rig.bodyMeshes.pelvisBox.geometry.getAttribute('position').count;
remeshRigToTextures(ctrl.rig, { enabled: true, params: { displacementScale: 0.025 } });
assert.equal(ctrl.rig.bodyMeshes.chestBox.geometry.getAttribute('position').count, femChestCountBefore, 'Remesher must not modify female chest mesh');
assert.equal(ctrl.rig.bodyMeshes.pelvisBox.geometry.getAttribute('position').count, femPelvisCountBefore, 'Remesher must not modify female pelvis mesh');

// Verify Barbarian/Palette swaps never assign invalid array materials to single-group female meshes
applyArmorPalette(ctrl.rig, 'barbarian');
applyKenshiGearSlots(ctrl.rig, { gearChest: 'barbarian', gearLegs: 'loincloth', paletteId: 'barbarian' });
assert.ok(!Array.isArray(ctrl.rig.bodyMeshes.headBox.material), 'Female headBox must always have single Material (never blank out)');
assert.ok(!Array.isArray(ctrl.rig.bodyMeshes.chestBox.material), 'Female chestBox must always have single Material (never blank out)');

// Verify Female Slider Updates (15% -> 185% -> 400% Stress Test Glute & Breast)
const gluteDefault = ctrl.rig.bodyMeshes.pelvisBox.geometry.boundingBox.min.z;
const bustDefault = ctrl.rig.bodyMeshes.chestBox.geometry.boundingBox.max.z;
assert.ok(gluteDefault > -0.112 && gluteDefault < -0.088, `Default female glute profile (${gluteDefault.toFixed(4)}m) must be realistically proportioned`);
ctrl.setFemaleStruct({ gluteMass: 1.85, bustCurve: 1.85, hipWidth: 1.22 });
const gluteMid = ctrl.rig.bodyMeshes.pelvisBox.geometry.boundingBox.min.z;
const bustMid = ctrl.rig.bodyMeshes.chestBox.geometry.boundingBox.max.z;
assert.ok(gluteMid < gluteDefault - 0.007, `Increasing gluteMass to 185% must increase posterior projection (${gluteDefault.toFixed(4)} -> ${gluteMid.toFixed(4)})`);
assertFiniteGeometry(ctrl.rig.bodyMeshes.chestBox.geometry, 'FemaleChest185');
assertFiniteGeometry(ctrl.rig.bodyMeshes.pelvisBox.geometry, 'FemalePelvis185');

// Stress test 400% sliders (4.0)
ctrl.setFemaleStruct({ gluteMass: 4.0, bustCurve: 4.0, hipWidth: 1.22 });
const glute400 = ctrl.rig.bodyMeshes.pelvisBox.geometry.boundingBox.min.z;
const bust400 = ctrl.rig.bodyMeshes.chestBox.geometry.boundingBox.max.z;
assert.ok(glute400 < gluteMid - 0.008, `400% gluteMass must scale cleanly past 185% (${gluteMid.toFixed(4)} -> ${glute400.toFixed(4)})`);
assert.ok(bust400 > bustMid + 0.008, `400% bustCurve must scale cleanly past 185% (${bustMid.toFixed(4)} -> ${bust400.toFixed(4)})`);
assertFiniteGeometry(ctrl.rig.bodyMeshes.chestBox.geometry, 'FemaleChest400');
assertFiniteGeometry(ctrl.rig.bodyMeshes.pelvisBox.geometry, 'FemalePelvis400');
ctrl.setFemaleStruct({ gluteMass: 1.10, bustCurve: 1.08, hipWidth: 1.10 });

// Verify Arm Bone Mapping (wrist + hand alias + wristJoint) & Shoulder Exo Lockstep
assert.ok(ctrl.rig.leftArm.hand && ctrl.rig.leftArm.wrist === ctrl.rig.leftArm.hand && ctrl.rig.leftArm.wristJoint, 'Female arm must expose both wrist and hand + wristJoint');
ctrl.setShoulderExoVisible(true);
ctrl.setWeapon('sword_1h');
ctrl.setOffHand('scabbard');
ctrl.setCarryStyle('low_carry');
ctrl.setCanonicalMotionMode(true);
for (let f = 0; f < 20; f++) ctrl.stepFromInput(1 / 60, {});
assert.ok(ctrl.rig.leftArm.shoulder.position.y > 0.30 && ctrl.rig.leftArm.shoulder.position.x < 0.18, 'Female shoulder socket must remain anchored to collarbone (never teleported to male 0.215/0.135)');
const rWrIdle = new THREE.Vector3();
ctrl.rig.rightArm.hand.getWorldPosition(rWrIdle);
assert.ok(Math.hypot(rWrIdle.x - ctrl.rig.pelvis.position.x, rWrIdle.z - ctrl.rig.pelvis.position.z) >= 0.20, 'Idle right wrist must clear hip/pelvis cleanly without poking into torso');

// Verify Female WALK Arm IK (no hyperextension/dislocation) + Rigid Hip Scabbard
for (let f = 0; f < 40; f++) ctrl.stepFromInput(1 / 60, { fwdInput: 1, isRunning: false });
const lShPos = new THREE.Vector3(), lWrPos = new THREE.Vector3(), rShPos = new THREE.Vector3(), rWrPos = new THREE.Vector3();
ctrl.rig.leftArm.shoulder.getWorldPosition(lShPos); ctrl.rig.leftArm.hand.getWorldPosition(lWrPos);
ctrl.rig.rightArm.shoulder.getWorldPosition(rShPos); ctrl.rig.rightArm.hand.getWorldPosition(rWrPos);
const femArmMax = ctrl.rig.kinematicsMetrics.ARM_L1 + ctrl.rig.kinematicsMetrics.ARM_L2 + 0.005;
assert.ok(lShPos.distanceTo(lWrPos) <= femArmMax, `Female L arm walk dist (${lShPos.distanceTo(lWrPos).toFixed(4)}) must not exceed reach (${femArmMax.toFixed(4)})`);
assert.ok(rShPos.distanceTo(rWrPos) <= femArmMax, `Female R arm walk dist (${rShPos.distanceTo(rWrPos).toFixed(4)}) must not exceed reach (${femArmMax.toFixed(4)})`);
assert.ok(ctrl.rig.offHandRoot.position.distanceTo(ctrl.rig.pelvis.position) < 0.36, 'Scabbard must remain mounted near left hip during WALK');

// Verify Unified Attack Coordinator & Slash Event Emission (no overlapping attacks)
ctrl.triggerActionAttack('heavy_overhead_cleave', { autoSwitchWeapon: false });
assert.equal(ctrl.state.actionAttack.active, true);
ctrl.setWeapon('sword_1h');
ctrl.triggerAction();
assert.equal(ctrl.state.actionAttack.active, false, 'Starting new combo must cancel prior actionAttack');
let emittedCount = 0;
for (let f = 0; f < 45; f++) {
    ctrl.stepFromInput(1 / 60, {});
    if (ctrl.consumeSlashEvent()) emittedCount++;
}
assert.equal(emittedCount, 1, `Unified slash manager must emit exactly 1 slash event per swing (got ${emittedCount})`);

// Verify 7-Layer CombatVfxEngine Swipe Rig
const { CombatVfxEngine } = await import('../../src/render_core/combat_vfx.js');
const vfxScene = new THREE.Scene();
const sRig = CombatVfxEngine.createSwipeRig(THREE, vfxScene, { palette: 'gold' });
assert.ok(sRig.windMesh && Array.isArray(sRig.sparks) && sRig.sparks.length >= 12 && sRig.impactLineMesh, '7-layer swipeRig must initialize windMesh, tangent sparks & impactLineMesh');
CombatVfxEngine.triggerSwipe(sRig, { swingDir: 1, swingDur: 0.24, lingerDur: 0.18, impactAt: 0.42, isCrit: true });
for (let f = 0; f < 10; f++) CombatVfxEngine.updateSwipe(THREE, sRig, 0.02, { enabled: true, palette: 'gold' });
assert.equal(sRig.anim.sparksSpawned, true, 'Tangent sparks must spawn during swing');
assert.equal(sRig.anim.impactFired, true, 'Impact line must fire at impactAt frame');

for (let f = 0; f < 45; f++) ctrl.stepFromInput(1 / 60, { fwdInput: 1, isRunning: true });
ctrl.triggerAction();
for (let f = 0; f < 25; f++) ctrl.stepFromInput(1 / 60, {});
const telFem = ctrl.getTelemetry();
assert.equal(telFem.bodyFrame, 'female');
assert.ok(Number.isFinite(telFem.pelvisY) && telFem.pelvisY > 0.7 && telFem.pelvisY < 1.15, `Female pelvisY (${telFem.pelvisY.toFixed(3)}) must stay stable`);

// Switch back to Standard cleanly
assert.equal(ctrl.setBodyFrame('standard'), 'standard');
assert.equal(ctrl.rig.isFemaleMannequin, false);
assert.equal(ctrl.rig.bodyMeshes.chestBox.geometry.getAttribute('position').count, stdChestCount);
for (let f = 0; f < 20; f++) ctrl.stepFromInput(1 / 60, {});
assert.equal(ctrl.getTelemetry().bodyFrame, 'standard');
console.log('  [PASS] Live Standard <-> Female switching, slider updates, remesh protection & locomotion verified.');

// 4. Compiled Studio & Beta Monoliths VM Check
for (const mName of ['kinematics_lab.html', 'beta_monolith.html']) {
    const html = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', mName), 'utf8');
    assert.ok(html.includes('FEMALE_STRUCT_DEFAULTS') && html.includes('mountFemaleMannequinToRig'), `${mName} must bundle Female Mannequin Builder`);
    if (mName === 'kinematics_lab.html') assert.ok(html.includes('frame-btn-female'), 'kinematics_lab must include Female frame button');
    if (mName === 'beta_monolith.html') assert.ok(html.includes('setPlayerBodyFrame'), 'beta_monolith must include setPlayerBodyFrame');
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
    const out = vm.runInContext('({ fDef: FEMALE_STRUCT_DEFAULTS, hasMount: typeof mountFemaleMannequinToRig === "function" })', vmCtx);
    assert.equal(out.fDef.bustCurve, 1.08);
    assert.equal(out.fDef.gluteMass, 1.10);
    assert.equal(out.hasMount, true);
}
console.log('  [PASS] Compiled kinematics_lab.html and beta_monolith.html bundle and execute Female Mannequin Engine.');
console.log('ALL FEMALE MANNEQUIN INTEGRATION AUDITS PASSED.');
