import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import WallRunEngine, {
    WALL_RUN_DEFAULTS,
    detectLateralWall,
    applyWallRunVelocity,
    executeWallJump,
    stepCoyoteTimer,
    computeSpeedFov,
    raycastObbWall,
    raycastSettlementWalls
} from '../../src/render_core/kinematics/wall_run.js';

console.log('================================================================================');
console.log('🧗 VERIFYING 5-STEP WALL-RUN ENGINE, OBB WALL RAYCAST & BETA MONOLITH HOOKS');
console.log('================================================================================');

// 1. Step 1: Lateral Wall Detection (Left/Right Raycast)
const sampleWallRay = (ox, _oy, _oz, dx, _dz, maxD) => {
    if (dx < -0.5 && ox < 0) { const d = Math.abs(ox - (-4.0)); if (d <= maxD) return { hit: true, dist: d, nx: 1, nz: 0 }; }
    if (dx > 0.5 && ox > 0) { const d = Math.abs(ox - 4.0); if (d <= maxD) return { hit: true, dist: d, nx: -1, nz: 0 }; }
    return { hit: false, dist: Infinity, nx: 0, nz: 0 };
};
const hitL = detectLateralWall({ x: -3.2, y: 2.0, z: 0 }, 0, sampleWallRay, WALL_RUN_DEFAULTS.rayLength);
assert.equal(hitL.wallFound, true, 'Step 1 must detect left wall within 1.4u rayLength');
assert.equal(hitL.wallSide, -1);
assert.equal(hitL.wallNormal.x, 1);

const miss = detectLateralWall({ x: 0, y: 2.0, z: 0 }, 0, sampleWallRay, WALL_RUN_DEFAULTS.rayLength);
assert.equal(miss.wallFound, false, 'Step 1 must return wallFound=false when in corridor center');

// 2. Step 2: Run On It (remove into-wall velocity & reduce gravity by 0.12x)
const vel = { x: -6.0, y: 0.0, z: -12.0 };
applyWallRunVelocity(vel, { x: 1, z: 0 }, 0.1, WALL_RUN_DEFAULTS);
assert.ok(Math.abs(vel.x) < 1e-6, `Step 2 must strip velocity pushing into wall (got vx=${vel.x})`);
assert.ok(Math.abs(vel.y - (-WALL_RUN_DEFAULTS.gravity * 0.12 * 0.1)) < 1e-4, `Step 2 must reduce gravity to 0.12x (got vy=${vel.y})`);

// 3. Step 3: Wall Jump (UP + OUT + FORWARD BOOST)
const jVel = { x: 0, y: -0.5, z: -12.0 };
executeWallJump(jVel, { x: 1, z: 0 }, WALL_RUN_DEFAULTS);
assert.equal(jVel.x, WALL_RUN_DEFAULTS.jumpOut, 'Step 3 must launch outward along normal');
assert.equal(jVel.y, WALL_RUN_DEFAULTS.jumpUp, 'Step 3 must launch upward at jumpUp');
assert.ok(jVel.z < -15.5, `Step 3 must add forwardBoost along wall tangent (got vz=${jVel.z})`);

// 4. Step 4: Coyote Time (0.15s grace window after leaving wall edge)
let coyote = stepCoyoteTimer(true, 0, 0.016, 0.15);
assert.equal(coyote, 0.15);
coyote = stepCoyoteTimer(false, coyote, 0.08, 0.15);
assert.ok(coyote > 0.05 && coyote < 0.08, 'Step 4 Coyote Time must stay >0 for 0.15s after leaving wall');
coyote = stepCoyoteTimer(false, coyote, 0.10, 0.15);
assert.equal(coyote, 0, 'Step 4 Coyote Time must clamp to 0 after expiry');

// 5. Step 5: Dynamic Speed FOV
const fovFast = computeSpeedFov(50, 90, 0.5, 90, 120);
assert.ok(fovFast.fov > 105 && fovFast.t === 1, 'Step 5 Speed FOV must expand smoothly at high speed');

// 6. Settlement OBB Wall Raycast
const obb = { cx: -5, cz: 0, ux: 1, uz: 0, fx: 0, fz: 1, halfW: 1.0, halfD: 6.0, tag: 'perimeter_wall' };
const obbHit = raycastObbWall(-3.2, 0, -1, 0, 1.4, obb);
assert.ok(obbHit && obbHit.hit && Math.abs(obbHit.dist - 0.8) < 1e-4 && obbHit.nx === 1, 'OBB slab raycast must hit perimeter_wall at dist=0.8 with nx=1');
const settleHit = raycastSettlementWalls(-3.2, 2.0, 0, -1, 0, 1.4, [{ house: { x: 0, z: 0 }, perimeterRadius: 52, wallBoxes: [obb] }]);
assert.equal(settleHit.hit, true);

// 7. Verify compiled beta_monolith.html has WallRunEngine + GameState wall-run fields
const betaHtml = fs.readFileSync(new URL('../../monoliths/exports/beta_monolith.html', import.meta.url), 'utf8');
const match = betaHtml.match(/<script>([\s\S]*)<\/script>/);
assert.ok(match, 'beta_monolith.html missing <script> payload');
const ctx = {
    console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
    ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
    performance: { now: () => 0 },
    localStorage: { getItem: () => null, setItem: () => {} },
    setTimeout, clearTimeout
};
ctx.globalThis = ctx; ctx.window = ctx;
const vmCtx = vm.createContext(ctx);
vm.runInContext(match[1], vmCtx);

assert.ok(ctx.WallRunEngine, 'Expected WallRunEngine bundled inside beta_monolith.html');
const betaOut = vm.runInContext('({ GameState, World3D })', vmCtx);
assert.equal(betaOut.GameState.onGround, true);
assert.equal(typeof betaOut.World3D.sampleWallRay, 'function');

console.log('✅ All 5 Wall-Run steps, OBB wall raycasts & Beta Monolith hooks verified!');
