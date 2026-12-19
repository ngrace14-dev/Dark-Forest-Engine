// ============================================================================
// Headless & Three.js Audit: VIA IMPERIALIS 8-Cart Roman Highway & Treadmill
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as THREE from 'three';

import {
    RomanHighwayVfx, ROMAN_HIGHWAY_DEFAULTS, toRomanNumeral,
    sampleHighwayHeight, pickRandomStripSliceIndex, buildRunicTextureMapsFromImage,
    createRomanHighwayTreadmill, createBetaKingsChainHighway
} from '../../src/render_core/roman_highway_vfx.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

console.log('=== 1. Headless 8-Cart Gauge, Dorsum Crown & Roman Numeral Verification ===');
assert.equal(ROMAN_HIGHWAY_DEFAULTS.cartsCount, 8);
assert.equal(ROMAN_HIGHWAY_DEFAULTS.cartsCount * ROMAN_HIGHWAY_DEFAULTS.laneWidth, 19.2);
assert.equal(toRomanNumeral(1), 'I');
assert.equal(toRomanNumeral(4), 'IV');
assert.equal(toRomanNumeral(19), 'XIX');
assert.ok(Math.abs(sampleHighwayHeight(0) - 0.42) < 1e-5, 'Center crown must equal camberHeight (0.42m)');
assert.ok(Math.abs(sampleHighwayHeight(10.5) - 0.26) < 1e-5, 'Crepido sidewalk must equal 0.26m');
assert.equal(sampleHighwayHeight(15.0), 0);
const sliceRows = [];
const sliceIds = [];
let prevSlice = -1;
for (let s = 0; s < 40; s++) {
    const pick = pickRandomStripSliceIndex(s, 5, 5, 'auto', 17);
    assert.notEqual(pick.sliceIndex, prevSlice, 'Consecutive road chunks must not repeat identical slice');
    prevSlice = pick.sliceIndex;
    sliceRows.push(pick.row);
    sliceIds.push(pick.sliceIndex);
}
assert.ok(new Set(sliceRows).size >= 4, 'Random slice picker must distribute across >=4 rows');
assert.ok(new Set(sliceIds).size >= 10, 'Random slice picker must use >=10 distinct slices');
assert.notEqual(JSON.stringify(sliceRows.slice(0, 10)), JSON.stringify([0, 1, 2, 3, 4, 0, 1, 2, 3, 4]), 'Must not repeat rigid 0..4 sequence');
const lockedPick = pickRandomStripSliceIndex(7, 5, 5, 3, 17);
assert.equal(lockedPick.row, 3, 'Locked stripMode must stay on selected row');

const origDoc = globalThis.document;
try {
    const mockPx = new Uint8ClampedArray(64 * 64 * 4);
    for (let i = 0; i < mockPx.length; i += 4) {
        mockPx[i] = 30; mockPx[i + 1] = 210; mockPx[i + 2] = 245; mockPx[i + 3] = 255;
    }
    globalThis.document = {
        createElement: () => ({
            width: 0, height: 0,
            getContext: () => ({
                drawImage: () => {},
                getImageData: () => ({ data: mockPx }),
                createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
                putImageData: () => {}
            })
        })
    };
    const mockImg = { width: 1536, height: 864, naturalWidth: 1536, naturalHeight: 864 };
    const builtSheet = buildRunicTextureMapsFromImage(THREE, mockImg, { rows: 5 });
    const builtSeamless = buildRunicTextureMapsFromImage(THREE, mockImg, { rows: 1 });
    assert.ok(builtSheet?.diffTex && builtSheet?.bumpTex && builtSheet?.emissiveTex, '5-row sheet must build diff/bump/emissive maps');
    assert.ok(builtSeamless?.diffTex && builtSeamless?.bumpTex && builtSeamless?.emissiveTex, 'Seamless highway must build diff/bump/emissive maps');
} finally {
    globalThis.document = origDoc;
}
console.log('  [PASS] 8-cart 19.20m gauge, parabolic Dorsum camber, random strip slicer & emissive/bump builder verified.');

console.log('=== 2. Studio Infinite Treadmill (15 Chunks, Vitruvian Cutaway & Recycling) ===');
const scene1 = new THREE.Scene();
const tm = createRomanHighwayTreadmill(THREE, scene1, { enabled: true });
assert.ok(tm && tm.root.children.length >= 16, 'Treadmill must build 15 chunks + lane guides');
assert.equal(tm.getMetrics().pavedW, 19.2);
for (let i = 0; i < 60; i++) tm.update(0.1, 10.0);
assert.ok(tm.state.distanceMeters > 59 && tm.state.distanceMeters <= 60.1, 'Treadmill must advance distanceMeters continuously');
tm.state.cutawayPercent = 48;
tm.syncVisibilityAndCutaway();
tm.state.stoneType = 'basalt';
tm.refreshSurface();
assert.equal(tm.mats.summaCrusta.emissiveIntensity, 0);
tm.state.stoneType = 'runic_strip';
tm.refreshSurface();
assert.ok(tm.mats.summaCrusta.emissiveIntensity > 1.0);
tm.state.stoneType = 'runic_seamless';
tm.refreshSurface();
assert.ok(tm.mats.summaCrusta.emissiveIntensity > 1.0);
tm.state.stoneType = 'runic_strip';
tm.refreshSurface();
console.log('  [PASS] Infinite 8-cart highway treadmill, chunk recycling, cutaway & materials verified.');

console.log('=== 3. Beta Kings Chain 19-Link Macro + 180m Sliding Detail Window ===');
const scene2 = new THREE.Scene();
const mockChain = [
    { id: 'aethel', x: 0, z: 0 },
    { id: 'oakheart', x: 0, z: -1000 },
    { id: 'gallows', x: 1000, z: -1500 }
];
const betaHw = createBetaKingsChainHighway(THREE, scene2, mockChain);
assert.ok(betaHw && betaHw.segments.length === 2);
const hit = betaHw.update(2.0, -500);
assert.ok(hit && betaHw.detailRoot.visible, 'Sliding 180m detail window must activate near King\'s Chain');
assert.ok(betaHw.sampleRoadSurfaceHeight(0, -500) > 0.4, 'Road center must sample Dorsum crown height');
const farHit = betaHw.update(50000, 50000);
assert.equal(betaHw.detailRoot.visible, false, 'Sliding detail window must hide when >1400m off-road');
console.log('  [PASS] Beta King\'s Chain 8-cart highway & 180m sliding detail window verified.');

console.log('=== 4. Compiled Monoliths (kinematics_lab + beta_monolith) ===');
for (const mName of ['kinematics_lab.html', 'beta_monolith.html']) {
    const html = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', mName), 'utf8');
    assert.ok(html.includes('RomanHighwayVfx'), `${mName} must bundle RomanHighwayVfx`);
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
    vm.runInNewContext(m[1], sandbox);
    assert.ok(sandbox.window.RomanHighwayVfx, `${mName} runtime must expose RomanHighwayVfx`);
}
console.log('  [PASS] Built kinematics_lab.html and beta_monolith.html execute RomanHighwayVfx cleanly.');
console.log('ALL ROMAN HIGHWAY STUDIO & BETA AUDITS PASSED.');
