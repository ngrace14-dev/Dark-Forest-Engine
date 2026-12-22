// ============================================================================
// Headless & Monolith Audit: 8-Head Andrew Loomis Proportions & 3D Volumes
// File: tools/audit/verify_loomis_8head_kinematics.mjs
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as THREE from 'three';

import {
    KINEMATICS_CONSTANTS,
    LOOMIS_8_HEAD_CANON,
    KinematicsBridge,
    buildStudioCharacterRig,
    remeshRigToTextures
} from '../../src/render_core/index.js';
import {
    KINEMATICS_CONSTANTS as MOBILE_KINEMATICS_CONSTANTS,
    LOOMIS_8_HEAD_CANON as MOBILE_LOOMIS_CANON
} from '../../ledger-mobile/src/render_core/index.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

console.log('='.repeat(80));
console.log('VERIFYING 8-HEAD LOOMIS KINEMATIC PROPORTIONS & 3D MANNEQUIN VOLUMES');
console.log('='.repeat(80));

// 1. Constants & Mobile Parity
assert.equal(LOOMIS_8_HEAD_CANON.HEAD_UNIT, 0.225);
assert.equal(LOOMIS_8_HEAD_CANON.TOTAL_HEIGHT, 1.800);
assert.equal(LOOMIS_8_HEAD_CANON.MARKS.length, 10);
assert.equal(MOBILE_LOOMIS_CANON.HEAD_UNIT, LOOMIS_8_HEAD_CANON.HEAD_UNIT);
assert.equal(MOBILE_KINEMATICS_CONSTANTS.LEG_L1, KINEMATICS_CONSTANTS.LEG_L1);
assert.ok(KINEMATICS_CONSTANTS.LEG_L1 > KINEMATICS_CONSTANTS.LEG_L2, 'Femur (LEG_L1) must be slightly longer than lower leg (LEG_L2)');
assert.ok(KINEMATICS_CONSTANTS.LEG_L1 + KINEMATICS_CONSTANTS.LEG_L2 >= 0.880, 'Total leg length sufficient for natural soft-knee rest');
console.log('  [PASS] 8-Head Loomis Canon constants & desktop/mobile parity verified.');

// 2. Live Standing 8-Head Anatomical Landmarks (Marks 0..8)
const ctrl = KinematicsBridge.createController(THREE, {
    scene: new THREE.Scene(),
    weaponType: 'unarmed',
    showGizmos: true,
    sampleHeight: () => 0
});
ctrl.setLoomisRulerVisible(true);
for (let i = 0; i < 30; i++) ctrl.stepFromInput(1 / 60, {});
ctrl.rig.root.updateMatrixWorld(true);

const boxOf = (obj) => new THREE.Box3().setFromObject(obj);
const headBox3 = boxOf(ctrl.rig.bodyMeshes.headBox);
const chestBox3 = boxOf(ctrl.rig.bodyMeshes.chestBox);
const pelvisBox3 = boxOf(ctrl.rig.bodyMeshes.pelvisBox);
const patellaBox3 = boxOf(ctrl.rig.leftLeg.patellaMesh);
const footBox3 = boxOf(ctrl.rig.leftLeg.bootBody);
const handBox3 = boxOf(ctrl.rig.leftArm.mittenMesh);
const elbowW = new THREE.Vector3();
ctrl.rig.leftArm.elbow.getWorldPosition(elbowW);
const wristW = new THREE.Vector3();
ctrl.rig.leftArm.hand.getWorldPosition(wristW);

const headH = headBox3.max.y - headBox3.min.y;
assert.ok(Math.abs(headH - 0.225) < 0.012, `Head height must be ~1 Head Unit (0.225m), got ${headH.toFixed(3)}m`);
assert.ok(headBox3.max.y >= 1.78 && headBox3.max.y <= 1.82, `Mark 0 Crown must be ~1.800m, got ${headBox3.max.y.toFixed(3)}m`);
assert.ok(headBox3.min.y >= 1.56 && headBox3.min.y <= 1.60, `Mark 1 Chin must be ~1.575m, got ${headBox3.min.y.toFixed(3)}m`);
assert.ok(chestBox3.min.y >= 1.14 && chestBox3.min.y <= 1.20, `Ribcage must end just above Mark 3 Navel (1.125m), got ${chestBox3.min.y.toFixed(3)}m`);
assert.ok(Math.abs(elbowW.y - 1.125) < 0.04, `Mark 3 Elbows must align with Navel (~1.125m), got ${elbowW.y.toFixed(3)}m`);
assert.ok(pelvisBox3.min.y >= 0.87 && pelvisBox3.min.y <= 0.92, `Mark 4 Crotch/Pelvis bottom must sit at ~0.900m halfway mark, got ${pelvisBox3.min.y.toFixed(3)}m`);
assert.ok(wristW.y >= 0.86 && wristW.y <= 0.92, `Relaxed wrists must align near Mark 4 (~0.900m), got ${wristW.y.toFixed(3)}m`);
assert.ok(handBox3.min.y >= 0.67 && handBox3.min.y <= 0.76, `Mark 5 Fingertips must reach mid-thigh (~0.675-0.75m), got ${handBox3.min.y.toFixed(3)}m`);
assert.ok(Math.abs(patellaBox3.min.y - 0.450) < 0.035, `Mark 6 Bottom of kneecap must align near 0.450m, got ${patellaBox3.min.y.toFixed(3)}m`);
assert.ok(Math.abs((footBox3.max.z - footBox3.min.z) - 0.225) < 0.025, `Foot length must be ~1 Head Unit (0.225m), got ${(footBox3.max.z - footBox3.min.z).toFixed(3)}m`);
assert.ok(footBox3.min.y >= -0.015 && footBox3.min.y <= 0.015, `Mark 8 Soles must rest on ground plane (0.000m), got ${footBox3.min.y.toFixed(3)}m`);
console.log(`  [PASS] Landmarks verified: Crown=${headBox3.max.y.toFixed(3)}m Chin=${headBox3.min.y.toFixed(3)}m Elbow=${elbowW.y.toFixed(3)}m Crotch=${pelvisBox3.min.y.toFixed(3)}m Knee=${patellaBox3.min.y.toFixed(3)}m`);


// 3. Sculpted 3D Mannequin Volumes, Guides, Plumb Line & Male/Female Frames
assert.equal(ctrl.rig.bodyMeshes.headBox.geometry.groups.length, 6, 'Loomis head must keep 6 material groups');
assert.equal(ctrl.rig.bodyMeshes.chestBox.geometry.groups.length, 6, 'Loomis ribcage must keep 6 material groups');
assert.ok(ctrl.rig.loomisHeadGuides && ctrl.rig.loomisHeadGuides.visible, 'Loomis head cross-line guides must mount cleanly');
assert.ok(ctrl.rig.gizmos.loomisRulerGroup.visible, '8-Head Loomis ruler must toggle cleanly');
const plumbArr = ctrl.rig.gizmos.neckPlumbPos;
assert.ok(plumbArr[1] > 1.4 && plumbArr[4] === 0 && Number.isFinite(plumbArr[0]), 'Neck-pit plumb line must drop to ground plane');

const femaleRig = buildStudioCharacterRig(THREE, { bodyFrame: 'female' });
const maleRibW = boxOf(ctrl.rig.bodyMeshes.chestBox).getSize(new THREE.Vector3()).x;
const femaleRibW = boxOf(femaleRig.bodyMeshes.chestBox).getSize(new THREE.Vector3()).x;
assert.equal(femaleRig.isFemaleMannequin, true, 'Female frame must mount sculpted female mannequin');
assert.ok(femaleRibW < maleRibW * 0.95, `Female frame ribcage (${femaleRibW.toFixed(3)}m) must be narrower than male (${maleRibW.toFixed(3)}m)`);
assert.ok(femaleRig.kinematicsMetrics.SHOULDER_HALF_WIDTH < KINEMATICS_CONSTANTS.SHOULDER_HALF_WIDTH * 0.80, 'Female shoulder socket width must be narrower than male');

const remeshStats = remeshRigToTextures(ctrl.rig, { enabled: true });
assert.ok(remeshStats && remeshStats.totalTris > 0, 'TextureRemesher must process sculpted Loomis volumes cleanly');
console.log('  [PASS] 3D Mannequin volumes, Loomis guides, neck-pit plumb line, female frame & remesher verified.');

// 4. Compiled Studio & Beta Monoliths VM Check
for (const mName of ['kinematics_lab.html', 'beta_monolith.html']) {
    const html = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', mName), 'utf8');
    assert.ok(html.includes('LOOMIS_8_HEAD_CANON') && html.includes('createLoomisHeadGeometry'), `${mName} must bundle Loomis 8-Head kinematics`);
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
    const out = vm.runInContext('({ canon: LOOMIS_8_HEAD_CANON, kc: KINEMATICS_CONSTANTS })', vmCtx);
    assert.equal(out.canon.HEAD_UNIT, 0.225);
    assert.equal(out.kc.LEG_L1, 0.485);
    assert.equal(out.kc.LEG_L2, 0.445);
}
console.log('  [PASS] Compiled kinematics_lab.html and beta_monolith.html bundle and execute 8-Head Loomis Canon.');
console.log('ALL 8-HEAD LOOMIS KINEMATIC AUDITS PASSED.');
