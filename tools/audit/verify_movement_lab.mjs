import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { KinematicsBridge } from '../../src/render_core/kinematics/bridge.js';
import JumpPhysicsEngine, {
    JUMP_PRESETS,
    createJumpState,
    stepJumpPhysics,
    computeFourStepFootIK
} from '../../src/render_core/kinematics/jump_physics.js';
import WallRunEngine from '../../src/render_core/kinematics/wall_run.js';

console.log('================================================================================');
console.log('🚀🦶🧱 VERIFYING MOVEMENT STUDIO (7 JUMP SECRETS, 4-STEP FOOT IK & WALL-RUN)');
console.log('================================================================================');

// 1. Refined Wall-Run Defaults
assert.equal(WallRunEngine.DEFAULTS.jumpUp, 11.5);
assert.equal(WallRunEngine.DEFAULTS.jumpOut, 12.5);
assert.equal(WallRunEngine.DEFAULTS.forwardBoost, 4.5);

// 2. 7 Jump-Feel Secrets
const st = createJumpState();
const launch = stepJumpPhysics(st, { jumpJustPressed: true, jumpHeld: true }, 0.016, JUMP_PRESETS.juicy);
assert.ok(launch.events.some(e => e.kind === 'jump'));
assert.ok(st.scaleY > 1.15 && st.scaleX < 0.85, 'Launch must stretch tall and narrow');

// Variable jump short-hop cut
const vyBeforeCut = st.vy;
const cut = stepJumpPhysics(st, { jumpJustReleased: true }, 0.016, JUMP_PRESETS.juicy);
assert.ok(cut.events.some(e => e.kind === 'shortHopCut') && st.vy < vyBeforeCut * 0.6, 'Release must cut upward velocity');

// Double jump
const dj = stepJumpPhysics(st, { jumpJustPressed: true, jumpHeld: true }, 0.016, JUMP_PRESETS.juicy);
assert.ok(dj.events.some(e => e.kind === 'doubleJump') && st.airJumpsLeft === 0);

// Coyote Save after stepping off ledge
const coySt = createJumpState({ grounded: true });
coySt.grounded = false;
coySt.coyoteTimer = 0.10;
const coyRes = stepJumpPhysics(coySt, { jumpJustPressed: true, jumpHeld: true }, 0.016, JUMP_PRESETS.juicy);
assert.ok(coyRes.events.some(e => e.kind === 'coyoteSave'), 'Coyote time must save ledge jump');

// Jump Buffer before touchdown
const bufSt = createJumpState({ y: 0.12, vy: -14, grounded: false });
bufSt.airJumpsLeft = 0;
stepJumpPhysics(bufSt, { jumpJustPressed: true, jumpHeld: true, floorY: 0 }, 0.016, JUMP_PRESETS.juicy);
assert.ok(bufSt.bufferTimer > 0, 'Pre-landing press must arm jump buffer');
const bufLaunch = stepJumpPhysics(bufSt, { jumpHeld: true, floorY: 0 }, 0.016, JUMP_PRESETS.juicy);
assert.ok(bufLaunch.events.some(e => e.kind === 'bufferedJump'), 'Buffered jump must fire immediately on landing');

// 3. 4-Step Foot IK Solver
const ikOut = computeFourStepFootIK(
    { y: -0.22, nx: 0.42, ny: 0.91 },
    { y: 0.0, nx: 0, ny: 1 },
    0,
    { enabled: true, ankleHeight: 0.10, tiltWeight: 1.0, hipWeight: 1.0 }
);
assert.ok(ikOut.leftSlopeDeg > 20 && ikOut.hipDrop >= 0.20, 'Foot IK must tilt left foot and drop hips to reach lower stair');

// 4. Bundled Studio + Beta VM Parity
for (const [label, relPath] of [
    ['kinematics_lab.html', '../../monoliths/exports/kinematics_lab.html'],
    ['beta_monolith.html', '../../monoliths/exports/beta_monolith.html']
]) {
    const html = fs.readFileSync(new URL(relPath, import.meta.url), 'utf8');
    const match = html.match(/<script>([\s\S]*)<\/script>/);
    assert.ok(match, `${label} missing <script> payload`);
    const ctx = {
        console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
        ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
        performance: { now: () => 0 }, localStorage: { getItem: () => null, setItem: () => {} }, setTimeout, clearTimeout
    };
    ctx.globalThis = ctx; ctx.window = ctx;
    const vmCtx = vm.createContext(ctx);
    vm.runInContext(match[1], vmCtx);
    assert.ok(ctx.JumpPhysicsEngine, `Expected JumpPhysicsEngine bundled in ${label}`);
    if (label === 'beta_monolith.html') {
        const out = vm.runInContext('({ gs: GameState, w3: World3D })', vmCtx);
        assert.equal(out.gs.fxSettings.jumpPreset, 'juicy');
        assert.equal(typeof out.w3.spawnJumpPuffRing, 'function');
    } else {
        const out = vm.runInContext('({ lr: LabRig, kb: KinematicsBridge })', vmCtx);
        assert.equal(typeof out.lr.triggerMovementJump, 'function');
        assert.equal(typeof out.lr.stepMovementUpdate, 'function');
        assert.equal(typeof out.lr.stepTraversalOverlays, 'function');
        const ctrl = KinematicsBridge.createController(THREE, { scene: new THREE.Scene() });
        ctrl.setTraversalPreset('spiderverse');
        assert.equal(ctrl.state.curveMode, 'stepped');
        assert.equal(ctrl.state.smearsEnabled, true);
        ctrl.stepFromInput(0.05, { fwdInput: 1, isRunning: true });
        assert.ok(ctrl.rig.pelvis.scale.y !== 0);
        assert.ok(ctrl.rig.leftArm?.hand && ctrl.rig.rightArm?.hand, 'Rig must expose leftArm.hand and rightArm.hand');
        // Verify external walking preserves non-sprint runBlend vs sprint runBlend
        const extWalkCtrl = KinematicsBridge.createController(THREE, { scene: new THREE.Scene() });
        const extSprintCtrl = KinematicsBridge.createController(THREE, { scene: new THREE.Scene() });
        for (let i = 1; i <= 5; i++) {
            extWalkCtrl.stepFromExternal(0.016, { x: 0, z: 0.15 * i, yaw: 0, isRunning: false });
            extSprintCtrl.stepFromExternal(0.016, { x: 0, z: 0.22 * i, yaw: 0, isRunning: true });
        }
        assert.ok(extWalkCtrl.state.runBlend < 0.3, `External walk must not lock into full sprint lean (got ${extWalkCtrl.state.runBlend})`);
        assert.ok(extSprintCtrl.state.runBlend > 0.5, `External sprint must engage sprint runBlend (got ${extSprintCtrl.state.runBlend})`);
        // Verify all Traversal Overlays (including Hand Arcs, Smears & 3D Onion Skin) run without throwing
        out.lr.ctrl = ctrl;
        out.lr.traversalFx = null;
        out.lr._initTraversalOverlays(new THREE.Scene());
        out.lr.traversalFx.pelvisTrail = true;
        out.lr.traversalFx.footTrails = true;
        out.lr.traversalFx.handTrails = true;
        out.lr.traversalFx.counterBars = true;
        out.lr.traversalFx.onionSkin = true;
        ctrl.setTraversalConfig({ smearsEnabled: true });
        for (let i = 0; i < 4; i++) {
            ctrl.stepFromInput(0.016, { fwdInput: 1, isRunning: true });
            out.lr.stepTraversalOverlays();
        }
        assert.ok(out.lr.traversalFx.trails.handL.pts.length > 0 && out.lr.traversalFx.trails.handR.pts.length > 0, 'Hand Arcs must trace both left & right hands');
        assert.ok(out.lr.traversalFx.onionHist.length > 0, '3D Onion Skin must record bone snapshots cleanly');
    }
}

console.log('✅ All Movement Studio (7 Jump Secrets, 4-Step Foot IK & Wall-Run) checks passed!');
