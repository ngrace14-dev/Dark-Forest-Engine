// ============================================================================
// Headless & Three.js Audit: Scissor RCM Shoulder Kinematics & Scapulohumeral Rhythm
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as THREE from 'three';

import {
    SHOULDER_EXO_CONSTANTS, SCISSOR_BAR_PAIRS,
    updateScapulaSocket, solveShoulderScissorRCM, updateShoulderMechanism,
    buildStudioCharacterRig, KinematicsBridge
} from '../../src/render_core/kinematics/index.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

console.log('=== 1. Rig Mounting & 0.000mm Shoulder Socket Alignment ===');
const scene = new THREE.Scene();
const rig = buildStudioCharacterRig(THREE, { scene, showShoulderExo: true });
assert.ok(rig.leftShoulderExo && rig.rightShoulderExo, 'Rig must mount both left and right shoulder exos');
assert.equal(rig.leftShoulderExo.root.parent, rig.chest);
assert.equal(rig.leftShoulderExo.root.position.distanceTo(rig.leftArm.shoulder.position), 0, 'Left Exo root must align 0.000mm with leftArm.shoulder');
assert.equal(rig.rightShoulderExo.root.position.distanceTo(rig.rightArm.shoulder.position), 0, 'Right Exo root must align 0.000mm with rightArm.shoulder');
console.log('  [PASS] Left & Right Shoulder Exoskeletons mounted on rig.chest at exact 0.000mm socket alignment.');

console.log('=== 2. Constant-Length 8-Bar Rigid Scissor & Overhead A/B Crash Verification ===');
const poses = [
    { name: 'Rest Down', quat: new THREE.Quaternion() },
    { name: 'Forward Reach', quat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI * 0.5) },
    { name: 'Overhead Lift', quat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI * 0.92) }
];

for (const pose of poses) {
    rig.leftArm.shoulder.quaternion.copy(pose.quat);
    rig.root.updateMatrixWorld(true);
    const rcm = solveShoulderScissorRCM(THREE, rig.chest, rig.leftArm, true);
    for (const [a, b] of SCISSOR_BAR_PAIRS) {
        const barLen = rcm.pins[a].distanceTo(rcm.pins[b]);
        assert.ok(Math.abs(barLen - SHOULDER_EXO_CONSTANTS.L_BAR) < 0.0006,
            `${pose.name}: bar (${a}-${b}) length ${barLen.toFixed(5)} != ${SHOULDER_EXO_CONSTANTS.L_BAR}`);
    }
    const resSc = updateShoulderMechanism(THREE, rig.leftShoulderExo, rig.chest, rig.leftArm, true, 'scissor', true);
    assert.equal(resSc.crashed, false, `${pose.name}: Orange Scissor RCM must never report Blue crash`);
    assert.ok(resSc.arcDeg >= 40 && resSc.arcDeg <= 135, `Expected valid scissor arcDeg, got ${resSc.arcDeg}`);
}

// Sweep overhead/abducted arm elevations to verify A/B Blue Top-Ring Gimbal crash (<38mm) vs Orange Scissor RCM
let worstBluePose = null, minBlueMM = 999;
for (let rx = -Math.PI * 0.9; rx <= 0.2; rx += 0.25) {
    for (let rz = 0; rz <= Math.PI * 0.9; rz += 0.25) {
        rig.leftArm.shoulder.quaternion.setFromEuler(new THREE.Euler(rx, 0, rz));
        rig.root.updateMatrixWorld(true);
        const r = solveShoulderScissorRCM(THREE, rig.chest, rig.leftArm, true);
        if (r.blueDistMM < minBlueMM) {
            minBlueMM = r.blueDistMM;
            worstBluePose = rig.leftArm.shoulder.quaternion.clone();
        }
    }
}
rig.leftArm.shoulder.quaternion.copy(worstBluePose);
rig.root.updateMatrixWorld(true);
const resTop = updateShoulderMechanism(THREE, rig.leftShoulderExo, rig.chest, rig.leftArm, true, 'topring', true);
assert.equal(resTop.crashed, true, `Elevated pose in naive Blue Top-Ring mode must trigger collarbone crash (<38mm), got ${resTop.clavicleMM.toFixed(1)}mm`);
assert.equal(rig.leftShoulderExo.crashMarker.visible, true);
console.log(`  [PASS] 8-bar L_BAR=0.060m rigid invariant & Overhead Blue Top-Ring crash (${resTop.clavicleMM.toFixed(1)}mm < 38mm) verified.`);

console.log('=== 3. Scapulohumeral Rhythm Lockstep & KinematicsBridge API ===');
const ctrl = KinematicsBridge.createController(THREE, { scene: new THREE.Scene(), showShoulderExo: true });
const shOut = new THREE.Vector3();
const offL = { x: 0, y: 0, z: 0 };
for (let i = 0; i < 20; i++) {
    updateScapulaSocket(THREE, ctrl.rig.chest, ctrl.rig.leftArm.shoulder, ctrl.rig.leftShoulderExo, offL, true, new THREE.Vector3(0.3, 2.2, 0.2), 1.0, 0.05, shOut);
}
assert.ok(offL.y > 0.02, `Overhead target must shrug scapula up (+Y > 0.02m), got ${offL.y.toFixed(4)}`);
assert.equal(ctrl.rig.leftArm.shoulder.position.distanceTo(ctrl.rig.leftShoulderExo.root.position), 0, 'Scapula shrug must keep biological shoulder & exo root at 0.000mm drift');

ctrl.stepFromInput(0.016, { fwdInput: 1, isRunning: true });
const exoTel = ctrl.getTelemetry().shoulderExo;
assert.equal(exoTel.visible, true);
assert.equal(exoTel.mode, 'scissor');
ctrl.setShoulderExoMode('topring');
assert.equal(ctrl.getShoulderExoState().mode, 'topring');
console.log('  [PASS] Scapulohumeral rhythm lockstep & KinematicsBridge controller API verified.');

console.log('=== 4. Compiled Monoliths (kinematics_lab + beta_monolith) ===');
for (const mName of ['kinematics_lab.html', 'beta_monolith.html']) {
    const html = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', mName), 'utf8');
    assert.ok(html.includes('ShoulderRcmEngine'), `${mName} must bundle ShoulderRcmEngine`);
    const m = html.match(/<script>([\s\S]*)<\/script>/);
    assert.ok(m, `${mName} missing inline script`);
    const mockEl = () => ({
        innerHTML: '', textContent: '', style: {}, value: '1.95',
        classList: { add() {}, remove() {}, toggle() {} },
        appendChild() {}, addEventListener() {}, removeEventListener() {},
        getAttribute() { return null; }
    });
    const sandbox = {
        console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
        ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
        innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
        addEventListener() {}, removeEventListener() {},
        document: {
            readyState: 'loading', getElementById: () => mockEl(), querySelectorAll: () => [],
            createElement: () => ({ width: 64, height: 64, style: {}, classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, getContext: () => null }),
            addEventListener() {}
        },
        navigator: { userAgent: 'node-audit' },
        localStorage: { getItem: () => null, setItem() {} },
        requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
        performance: { now: () => 0 }, setTimeout, clearTimeout
    };
    sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
    const vmCtx = vm.createContext(sandbox);
    vm.runInContext(m[1], vmCtx);
    assert.ok(vm.runInContext('typeof ShoulderRcmEngine !== "undefined" && typeof ShoulderRcmEngine.updateShoulderMechanism === "function"', vmCtx), `${mName} runtime must expose ShoulderRcmEngine`);
}
console.log('  [PASS] Built kinematics_lab.html and beta_monolith.html bundle and run ShoulderRcmEngine.');
console.log('ALL SCISSOR RCM SHOULDER KINEMATICS AUDITS PASSED.');

