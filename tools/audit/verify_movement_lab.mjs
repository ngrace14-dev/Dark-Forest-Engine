import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { KinematicsBridge } from '../../src/render_core/kinematics/bridge.js';
import {
    KINEMATICS_CONSTANTS,
    SPRINT_OVAL_FWD,
    SPRINT_OVAL_UP,
    SPRINT_FOOT_PITCH,
    computeIdealStudioFootTarget,
    evaluateStudioFootSwingCurve
} from '../../src/render_core/kinematics/solver.js';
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

// 3b. Sprint Leg Placement Hermite Running Oval & Athletic Forward Reach
assert.equal(KINEMATICS_CONSTANTS.SPRINT_HIP_DROP, 0.168, 'Sprint pelvis drop must be 0.168m for deep stride reach');
assert.equal(SPRINT_OVAL_FWD.length, 6);
assert.equal(SPRINT_OVAL_UP.length, 6);
assert.equal(SPRINT_FOOT_PITCH.length, 6);
{
    const fwd = new THREE.Vector3(0, 0, 1);
    const right = new THREE.Vector3(-1, 0, 0);
    const hipSockXZ = new THREE.Vector3(KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, 0, 0);
    const hipWorld = new THREE.Vector3(KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, KINEMATICS_CONSTANTS.REST_HIP_HEIGHT - KINEMATICS_CONSTANTS.SPRINT_HIP_DROP, 0);
    const sprintTarget = computeIdealStudioFootTarget(
        THREE, hipSockXZ, new THREE.Vector3(0, 0, KINEMATICS_CONSTANTS.SPRINT_SPEED),
        KINEMATICS_CONSTANTS.SPRINT_SPEED, 0, fwd, right, -1, 0.172, 1.0, 0.0, 0.0, 0.0, () => 0
    );
    assert.ok(sprintTarget.z > 0.44 && sprintTarget.z <= 0.52, `Sprint target lead must reach ~0.48-0.51m ahead of hip (got ${sprintTarget.z.toFixed(3)}m)`);
    const apexSwing = evaluateStudioFootSwingCurve(
        THREE, new THREE.Vector3(KINEMATICS_CONSTANTS.HIP_HALF_WIDTH, 0, -0.30), sprintTarget,
        hipWorld, fwd, right, -1, 0.74, 1.0, 0.0, KINEMATICS_CONSTANTS.SPRINT_SPEED
    );
    assert.ok(apexSwing.pos.z > 0.50, `Sprint oval apex at t=0.74 must extend forward > 0.50m (got ${apexSwing.pos.z.toFixed(3)}m)`);
    assert.ok(apexSwing.pos.y > 0.15, `Sprint oval apex at t=0.74 must maintain foot clearance (got ${apexSwing.pos.y.toFixed(3)}m)`);
    assert.ok(apexSwing.pitch <= -0.35, `Sprint apex foot pitch must point toe outward/downward (got ${apexSwing.pitch.toFixed(3)})`);
}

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

        // Regression check: beta_monolith stepFromExternal + triggerJump() must NOT stick in jumpPhase='ANTIC'
        const extJumpCtrl = KinematicsBridge.createController(THREE, { scene: new THREE.Scene(), weaponType: 'sword_2h', weaponStanceEnabled: true });
        extJumpCtrl.stepFromExternal(0.016, { x: 0, z: 0.04, yaw: 0, isRunning: false, isJump: false });
        extJumpCtrl.triggerJump();
        for (let i = 2; i <= 10; i++) extJumpCtrl.stepFromExternal(0.016, { x: 0, z: 0.07 * i, yaw: 0, isRunning: true, isJump: true });
        assert.equal(extJumpCtrl.state.jumpPhase, 'AIR', 'External jump must enter AIR phase');
        for (let i = 11; i <= 25; i++) extJumpCtrl.stepFromExternal(0.016, { x: 0, z: 0.07 * i, yaw: 0, isRunning: true, isJump: false });
        assert.equal(extJumpCtrl.state.jumpPhase, 'NONE', 'External jump landing must exit ANTIC/AIR to NONE so leg gear resumes');
        assert.ok(extJumpCtrl.lFoot.worldPos.z > 0.7 && extJumpCtrl.rFoot.worldPos.z > 0.7, 'Feet must advance cleanly after external jump landing');

        // Regression check: back/left/right dodges must keep Studio Rig hips & feet attached (no leg-tearing or post-dodge snap)
        const maxLegReach = KINEMATICS_CONSTANTS.LEG_L1 + KINEMATICS_CONSTANTS.LEG_L2;
        for (const [label, dgArgs] of [['back', [0, 'back', true]], ['left', [1, 'auto', false]], ['right', [-1, 'auto', false]]]) {
            const dgCtrl = KinematicsBridge.createController(THREE, { scene: new THREE.Scene(), weaponType: 'sword_2h', weaponStanceEnabled: true });
            dgCtrl.triggerDodge(...dgArgs);
            let maxHipToPelvis = 0, maxStretch = 0, postSnap = 0, prevL = null, prevR = null, wasActive = true;
            for (let f = 0; f < 90; f++) {
                dgCtrl.stepFromInput(1 / 60, {});
                const pv = dgCtrl.rig.pelvis.position;
                maxHipToPelvis = Math.max(maxHipToPelvis, dgCtrl.rig.lHip.position.distanceTo(pv), dgCtrl.rig.rHip.position.distanceTo(pv));
                maxStretch = Math.max(maxStretch, dgCtrl.rig.lFoot.position.distanceTo(dgCtrl.rig.lHip.position), dgCtrl.rig.rFoot.position.distanceTo(dgCtrl.rig.rHip.position));
                if (wasActive && !dgCtrl.state.dodge.active && prevL && prevR) {
                    postSnap = Math.max(dgCtrl.rig.lFoot.position.distanceTo(prevL), dgCtrl.rig.rFoot.position.distanceTo(prevR));
                }
                wasActive = dgCtrl.state.dodge.active;
                prevL = dgCtrl.rig.lFoot.position.clone();
                prevR = dgCtrl.rig.rFoot.position.clone();
            }
            assert.ok(maxHipToPelvis <= 0.16, `Dodge ${label} hip socket detached from pelvis (${maxHipToPelvis.toFixed(3)}m)`);
            assert.ok(maxStretch <= maxLegReach + 0.01, `Dodge ${label} leg over-stretched (${maxStretch.toFixed(3)}m)`);
            assert.ok(postSnap <= 0.08, `Dodge ${label} post-dodge foot snap (${postSnap.toFixed(3)}m)`);
        }

        // Regression check: Kinematics Sprint Upgrade (kickScale) + Leafborn/Huntsman Unified Conical Vortex & Bipedal Sprint
        const lbCtrl = KinematicsBridge.createController(THREE, { scene: new THREE.Scene(), archetype: 'huntsman' });
        lbCtrl.setTraversalConfig({ kickScale: 1.35, leanScale: 1.2 });
        assert.equal(lbCtrl.state.kickScale, 1.35);
        assert.equal(lbCtrl.state.solverParams.heelKickScale, 1.35);
        lbCtrl.setHuntsmanSurfaceMode('leaves');
        lbCtrl.setHuntsmanWraithOnRun(false);
        for (let f = 0; f < 24; f++) lbCtrl.stepFromInput(1 / 60, { fwdInput: 1, isRunning: true });
        assert.ok(lbCtrl.huntsmanRig.state.sprintBlend > 0.7, 'Leafborn bipedal sprint must engage sprintBlend');
        assert.ok(lbCtrl.huntsmanRig.state.wraithFactor < 0.1, 'Leafborn bipedal sprint (wraithOnRun=false) must stay bipedal without collapsing to vortex');
        lbCtrl.triggerHuntsmanWraithSprint(1.5, true);
        assert.equal(lbCtrl.huntsmanRig.state.surfaceMode, 'leaves', 'preserveSurface=true must keep Leafborn leaves during Wraith Sprint');
        for (let f = 0; f < 30; f++) lbCtrl.stepFromInput(1 / 60, { fwdInput: 1, isRunning: true });
        assert.ok(lbCtrl.huntsmanRig.state.wraithFactor > 0.85, 'triggerHuntsmanWraithSprint must morph smoothly into unified conical vortex');
        assert.equal(lbCtrl.huntsmanRig.rig.wraithConeMesh.visible, true, '3D Wraith conical wrap mesh must activate during Wraith Sprint');
        assert.equal(lbCtrl.huntsmanRig.rig.wraithFlipMesh.visible, true, '3D Wraith 4-phase flipbook shell mesh must activate during Wraith Sprint');
        const cPosArr = lbCtrl.huntsmanRig.rig.wraithConeGeo.attributes.position.array;
        assert.ok(cPosArr.every(Number.isFinite), '3D Wraith conical wrap vertices must be finite');
        lbCtrl.setHuntsmanSurfaceMode('ice');
        lbCtrl.triggerHuntsmanWraithSprint(1.5, true);
        lbCtrl.stepFromInput(1 / 60, { fwdInput: 1, rightInput: 0.4, isRunning: true });
        assert.equal(lbCtrl.huntsmanRig.state.surfaceMode, 'ice', 'Ice mode must be supported across Wraith Sprint');
        const tipVortex = { ...lbCtrl.huntsmanRig.evalConicalVortex(1.0, 0, 0.5, 0) };
        const noseVortex = { ...lbCtrl.huntsmanRig.evalConicalVortex(0.13, 0, 0.5, 0) };
        assert.ok(noseVortex.sc > tipVortex.sc && Number.isFinite(tipVortex.x), 'Unified conical vortex must taper smoothly from nose to razor tip');
    }
}

console.log('✅ All Movement Studio (7 Jump Secrets, 4-Step Foot IK & Wall-Run) checks passed!');
