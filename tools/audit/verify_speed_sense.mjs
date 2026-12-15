import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import SpeedSenseEngine, {
    computeActorSpeedProfile,
    computeSpeedIllusions,
    createRuneWagonState,
    stepRuneWagonPassDetector,
    createSpeedLinesRenderer
} from '../../src/systems/speed_sense.js';
import GatheringAndHitboxVfx from '../../src/render_core/gathering_and_hitbox_vfx.js';

console.log('================================================================================');
console.log('⚡🚚 VERIFYING SENSE OF SPEED ILLUSIONS & RUNE-POWERED CARGO WAGONS');
console.log('================================================================================');

// 1. Base vs. Buffed/Cultivated Actor Speed Profile
const baseProf = computeActorSpeedProfile({ baseSpeed: 9.5, isSprinting: false, cultivationMult: 1.0, buffMult: 1.0, isMoving: true });
assert.equal(baseProf.overBase, false);
assert.equal(baseProf.speedNorm, 0);

const buffProf = computeActorSpeedProfile({ baseSpeed: 9.5, isSprinting: true, cultivationMult: 1.35, buffMult: 1.6, isMoving: true });
assert.equal(buffProf.overBase, true);
assert.ok(buffProf.speedNorm > 0.75, `Expected high speedNorm when buffed/cultivated, got ${buffProf.speedNorm}`);

// 2. 5 Speed Illusions (After 5/5 vs Before 0/5)
const after = computeSpeedIllusions(buffProf.speedNorm, 12, { fov: true, lines: true, lag: true, props: true, sound: true });
assert.ok(after.fovBoost > 15 && after.lineIntensity > 0.7 && after.camLagPull > 1.0 && after.windGain > 0.05);
const before = computeSpeedIllusions(buffProf.speedNorm, 12, { fov: false, lines: false, lag: false, props: false, sound: false });
assert.equal(before.fovBoost, 0);
assert.equal(before.lineIntensity, 0);
assert.equal(before.camLagPull, 0);
assert.equal(before.windGain, 0);

// 3. Rune-Powered Cargo Wagon Overtake Detector
const wagon = createRuneWagonState('w1', { name: 'Siphon-Resin Barge', x: 10, z: 0, speed: 6.5 });
const passEvts = stepRuneWagonPassDetector({ x: 12, z: 1 }, 24.0, [wagon], 0.016);
assert.equal(passEvts.length, 1);
assert.equal(passEvts[0].kind, 'RUNE_WAGON_PASSED');
const cdEvts = stepRuneWagonPassDetector({ x: 12, z: 1 }, 24.0, [wagon], 0.016);
assert.equal(cdEvts.length, 0, 'Cooldown must prevent duplicate overtake spam');

// 4. 3D Rune Cargo Wagon Mesh + Speed Lines Renderer
const wMesh = GatheringAndHitboxVfx.createRuneCargoWagonMesh(THREE, { theme: 'ironbark_amber' });
assert.ok(wMesh?.userData?.runeWagon?.crystal && wMesh.userData.runeWagon.wheels.length === 4);
const sl = createSpeedLinesRenderer(null);
assert.equal(sl.lines.length, 42);

// 5. Bundled Studio + Beta Monolith VM Checks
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
    assert.ok(ctx.SpeedSenseEngine, `Expected SpeedSenseEngine bundled in ${label}`);
    if (label === 'beta_monolith.html') {
        const out = vm.runInContext('({ gs: GameState, sfx: BetaSFX })', vmCtx);
        assert.equal(out.gs.fxSettings.speedFovEnabled, true);
        assert.equal(out.gs.fxSettings.speedLinesEnabled, true);
        assert.equal(typeof out.sfx.playRuneWhoosh, 'function');
    } else {
        const out = vm.runInContext('({ lr: LabRig })', vmCtx);
        assert.equal(typeof out.lr.stepSpeedSenseUpdate, 'function');
    }
}

console.log('✅ All Sense of Speed & Rune Cargo Wagon checks passed in Headless + Studio + Beta!');
