// ============================================================================
// Headless & Three.js Audit: Slope-Aspect (North/South) Foliage Bias
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as THREE from 'three';

import {
    sampleTerrainNormal, computeSlopeAspectFactor, ProceduralForestSystem
} from '../../src/render_core/procedural_forest.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

console.log('=== 1. Headless Coordinate & Mathematical Invariants (Up=+Y, North=-Z) ===');
const noNoiseCfg = { hemisphere: 1, aspectStrength: 1.0, aspectNoiseBlend: 0 };

const flat = computeSlopeAspectFactor({ x: 0, y: 1, z: 0 }, noNoiseCfg);
assert.equal(flat.aspectFactor, 0);
assert.equal(flat.rawAspect, 0);

const northSlope = computeSlopeAspectFactor({ x: 0, y: 0.707, z: -0.707 }, noNoiseCfg);
assert.ok(northSlope.aspectFactor > 0.65, `North slope must have positive aspectFactor, got ${northSlope.aspectFactor}`);
assert.ok(northSlope.densityMult > 1.1 && northSlope.scaleMult > 1.08);
assert.ok(northSlope.speciesWeights.lushTree > northSlope.speciesWeights.scrub);

const southSlope = computeSlopeAspectFactor({ x: 0, y: 0.707, z: 0.707 }, noNoiseCfg);
assert.ok(southSlope.aspectFactor < -0.65, `South slope must have negative aspectFactor, got ${southSlope.aspectFactor}`);
assert.ok(southSlope.densityMult < 0.4 && southSlope.scaleMult < 0.85);
assert.ok(southSlope.speciesWeights.scrub > southSlope.speciesWeights.fern);

const eastSlope = computeSlopeAspectFactor({ x: 0.707, y: 0.707, z: 0 }, noNoiseCfg);
const westSlope = computeSlopeAspectFactor({ x: -0.707, y: 0.707, z: 0 }, noNoiseCfg);
assert.ok(Math.abs(eastSlope.aspectFactor) < 1e-6);
assert.ok(Math.abs(westSlope.aspectFactor) < 1e-6);

const southHemiNorth = computeSlopeAspectFactor({ x: 0, y: 0.707, z: -0.707 }, { ...noNoiseCfg, hemisphere: -1 });
assert.ok(Math.abs(southHemiNorth.aspectFactor + northSlope.aspectFactor) < 1e-6, 'Southern hemisphere flip must negate aspectFactor');

const cliff = computeSlopeAspectFactor({ x: 0, y: 0.1, z: -0.995 }, noNoiseCfg);
assert.equal(cliff.cliffMask, 0);
assert.equal(cliff.densityMult, 0);

const disabled = computeSlopeAspectFactor({ x: 0, y: 0.707, z: -0.707 }, { aspectStrength: 0 });
assert.equal(disabled.aspectFactor, 0);
assert.equal(disabled.densityMult, 1.0);
assert.equal(disabled.scaleMult, 1.0);

const hillHeight = (_x, z) => z * 0.6;
const nSample = sampleTerrainNormal(0, 0, hillHeight, 0.5);
assert.ok(nSample.z < -0.4, `North-sloping heightfield must produce N.z < 0, got ${nSample.z}`);
assert.ok(computeSlopeAspectFactor(nSample, noNoiseCfg).aspectFactor > 0.4);
console.log('  [PASS] Flat=0, North>0, South<0, East/West=0, Hemisphere flip, Cliff cutoff & Disable verified.');

console.log('=== 2. Three.js Hilly Grass Field & Terrain Vertex Color Bias ===');
const northHillFn = (_x, z) => z * 0.65;
const southHillFn = (_x, z) => -z * 0.65;
const gfNorth = ProceduralForestSystem.createWindGrassField(THREE, {
    count: 600, radius: 30, sampleHeightFn: northHillFn, aspectConfig: { hemisphere: 1, aspectStrength: 1.0 }
});
const gfSouth = ProceduralForestSystem.createWindGrassField(THREE, {
    count: 600, radius: 30, sampleHeightFn: southHillFn, aspectConfig: { hemisphere: 1, aspectStrength: 1.0 }
});
const steepSouthFn = (_x, z) => -z * 1.05;
const gfSteepSouth = ProceduralForestSystem.createWindGrassField(THREE, {
    count: 600, radius: 30, sampleHeightFn: steepSouthFn, aspectConfig: { hemisphere: 1, aspectStrength: 1.0 }
});
assert.ok(gfNorth.mesh.count > gfSouth.mesh.count * 1.5,
    `North slope grass (${gfNorth.mesh.count}) must far exceed South slope (${gfSouth.mesh.count})`);
assert.ok(gfSteepSouth.mesh.count < gfSouth.mesh.count,
    `Steep dry South slope (${gfSteepSouth.mesh.count}) must drop even sparser than moderate South (${gfSouth.mesh.count})`);

const dbgColN = new THREE.Color(), dbgColS = new THREE.Color();
ProceduralForestSystem.computeTerrainVertexColor(THREE, 'DARK_FOREST', 1.0, 0.8, dbgColN, {
    normal: { x: 0, y: 0.707, z: -0.707 }, aspectConfig: { debugAspectColors: true, aspectNoiseBlend: 0 }
});
ProceduralForestSystem.computeTerrainVertexColor(THREE, 'DARK_FOREST', 1.0, 0.8, dbgColS, {
    normal: { x: 0, y: 0.707, z: 0.707 }, aspectConfig: { debugAspectColors: true, aspectNoiseBlend: 0 }
});
assert.ok(dbgColN.b > dbgColN.r && dbgColS.r > dbgColS.b, 'Debug aspect tint: North=blue/green, South=red/amber');
console.log(`  [PASS] Three.js grass scatter (North=${gfNorth.mesh.count} vs South=${gfSouth.mesh.count}) & debug tint verified.`);

console.log('=== 3. Compiled Monoliths (beta_monolith + kinematics_lab) ===');
for (const mName of ['beta_monolith.html', 'kinematics_lab.html']) {
    const html = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', mName), 'utf8');
    assert.ok(html.includes('computeSlopeAspectFactor'), `${mName} must bundle computeSlopeAspectFactor`);
    const m = html.match(/<script>([\s\S]*)<\/script>/);
    const mockEl = () => ({ innerHTML: '', textContent: '', style: {}, value: '1.95', classList: { add() {}, remove() {}, toggle() {} }, appendChild() {}, addEventListener() {}, removeEventListener() {}, getAttribute() { return null; } });
    const sandbox = {
        console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
        ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
        innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, addEventListener() {}, removeEventListener() {},
        document: { readyState: 'loading', getElementById: () => mockEl(), querySelectorAll: () => [], createElement: () => ({ width: 64, height: 64, style: {}, classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, getContext: () => null }), addEventListener() {} },
        navigator: { userAgent: 'node-audit' }, localStorage: { getItem: () => null, setItem() {} },
        requestAnimationFrame: () => 0, cancelAnimationFrame: () => {}, performance: { now: () => 0 }, setTimeout, clearTimeout
    };
    sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
    const vmCtx = vm.createContext(sandbox);
    vm.runInContext(m[1], vmCtx);
    const res = vm.runInContext('computeSlopeAspectFactor({ x: 0, y: 0.707, z: -0.707 }, { aspectNoiseBlend: 0 }).aspectFactor', vmCtx);
    assert.ok(res > 0.65, `${mName} runtime computeSlopeAspectFactor must evaluate cleanly`);
}
console.log('  [PASS] Built beta_monolith.html and kinematics_lab.html bundle and execute Slope-Aspect Bias cleanly.');
console.log('ALL SLOPE-ASPECT FOLIAGE BIAS AUDITS PASSED.');

