// ============================================================================
// Headless & Three.js Audit: Alaskan Night Sky Studio (Ephemeris + 1:1 LOD)
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as THREE from 'three';

import {
    AstronomyEngine, ALASKAN_LOCATIONS, AURORA_PALETTES_HEX,
    STAR_CATALOG, CONSTELLATION_LINES,
    bvToRGB, mulberry32, createAlaskanSkyState, updateEphemeris, buildSkyExportJson
} from '../../src/systems/astronomy_engine.js';
import {
    AlaskanSkyVfx, ALASKAN_SKY_LOD, createAlaskanSkySystem
} from '../../src/render_core/alaskan_sky_vfx.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

console.log('=== 1. Headless Ephemeris & Catalog Verification ===');
assert.ok(STAR_CATALOG.length >= 120, `Expected >=120 J2000 stars, got ${STAR_CATALOG.length}`);
assert.ok(CONSTELLATION_LINES.length >= 100, `Expected >=100 constellation segments, got ${CONSTELLATION_LINES.length}`);
assert.equal(ALASKAN_LOCATIONS.fairbanks.lat, 64.8378);
assert.ok(AURORA_PALETTES_HEX.classic && AURORA_PALETTES_HEX.substorm && AURORA_PALETTES_HEX.arctic);

const winterState = createAlaskanSkyState({ dayOfYear: 355, localHour: 23.5 });
const wEp = updateEphemeris(winterState);
assert.ok(wEp.sunAltDeg < -30, `Winter midnight sunAltDeg should be < -30, got ${wEp.sunAltDeg}`);
assert.ok(wEp.jd > 2460000, `Expected J2026 JD > 2460000, got ${wEp.jd}`);
assert.ok(Math.abs(Math.hypot(wEp.sunDir.x, wEp.sunDir.y, wEp.sunDir.z) - 1) < 1e-5);
assert.ok(Math.abs(Math.hypot(wEp.moonDir.x, wEp.moonDir.y, wEp.moonDir.z) - 1) < 1e-5);

const summerState = createAlaskanSkyState({ dayOfYear: 172, localHour: 0.5 });
const sEp = updateEphemeris(summerState);
assert.ok(sEp.sunAltDeg > -10, `Summer midnight sunAltDeg in Fairbanks should be > -10, got ${sEp.sunAltDeg}`);

const r1 = mulberry32(42)(), r2 = mulberry32(42)();
assert.equal(r1, r2);
const [br, , bb] = bvToRGB(-0.2);
const [rr, , rb] = bvToRGB(1.6);
assert.ok(bb > br && rr > rb, 'Hot O/B stars should be blue-weighted; K/M stars red-weighted');

const jsonOut = buildSkyExportJson(winterState);
assert.equal(jsonOut.studio, 'AlaskanNightSkyStudio');
assert.equal(jsonOut.starOptics.atlasGrid, '4x4');
console.log('  [PASS] Headless ephemeris, catalog, and JSON export verified.');

console.log('=== 2. Three.js Exact LOD & 2D Overlay Controller Verification ===');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.12, 2600);
camera.position.set(0, 1.8, 0);
camera.lookAt(0, 20, -100);
camera.updateMatrixWorld(true);

const sky = createAlaskanSkySystem(THREE, scene, { enabled: true });
assert.ok(sky, 'createAlaskanSkySystem must return controller');
assert.equal(sky.auroraMats.length, 6, 'Exact 6 aurora curtains required');
const totalSkyStars = sky.starsPoints.geometry.getAttribute('position').count;
assert.equal(totalSkyStars, STAR_CATALOG.length + ALASKAN_SKY_LOD.fieldStarCount, 'Exact 4500 field + catalog stars required');
assert.ok(sky.starFlarePoints.geometry.getAttribute('aTile').count > 40, '4x4 flare points must populate bright stars');

const aurMesh = sky.skyRoot.children.find(c => c.isMesh && sky.auroraMats.includes(c.material));
assert.equal(aurMesh.geometry.getAttribute('position').count, (110 + 1) * (20 + 1), 'Exact 110x20 aurora curtain LOD required');

const stepOut = sky.update(0.016, camera, { x: 50000, y: 0, z: -50000 });
assert.ok(stepOut && stepOut.ephem && stepOut.horizonColor);
assert.equal(sky.skyRoot.position.x, 50000);
assert.equal(sky.skyRoot.position.z, -50000);
camera.position.set(50000, 1.8, -50000);
camera.lookAt(50000, 20, -50100);
camera.updateMatrixWorld(true);

const drawnTexts = [];
const mockCanvas = {
    width: 0, height: 0, clientWidth: 1280, clientHeight: 720,
    getContext() {
        return {
            setTransform() {}, clearRect() {}, beginPath() {}, arc() {}, stroke() {}, fill() {}, rect() {},
            fillText(t) { drawnTexts.push(t); },
            fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: ''
        };
    }
};
sky.render2DOverlay(camera, mockCanvas);
assert.ok(drawnTexts.length > 0, '2D overlay must project compass/stars/constellations without roundRect');
assert.ok(drawnTexts.includes('N'), 'Compass N badge must render when facing North');
console.log(`  [PASS] 3D LOD (${totalSkyStars} stars, 6x 110x20 aurora curtains) & 2D overlay (${drawnTexts.length} labels) verified.`);

console.log('=== 3. Compiled Monolith Parity (kinematics_lab + beta_monolith) ===');
for (const mName of ['kinematics_lab.html', 'beta_monolith.html']) {
    const html = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', mName), 'utf8');
    assert.ok(html.includes('AlaskanSkyVfx'), `${mName} must bundle AlaskanSkyVfx`);
    assert.ok(html.includes('AstronomyEngine'), `${mName} must bundle AstronomyEngine`);
    assert.ok(html.includes('sky-overlay-canvas'), `${mName} must contain #sky-overlay-canvas`);
    const m = html.match(/<script>([\s\S]*)<\/script>/);
    assert.ok(m, `${mName} missing inline script`);
    const appScript = m[1];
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
            readyState: 'loading',
            getElementById: () => mockEl(),
            querySelectorAll: () => [],
            createElement: () => ({ width: 64, height: 64, style: {}, classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, getContext: () => null }),
            addEventListener() {}
        },
        navigator: { userAgent: 'node-audit' },
        localStorage: { getItem: () => null, setItem() {} },
        requestAnimationFrame: () => 0,
        cancelAnimationFrame: () => {},
        performance: { now: () => 0 },
        setTimeout, clearTimeout
    };
    sandbox.window = sandbox;
    sandbox.self = sandbox;
    sandbox.globalThis = sandbox;
    vm.runInNewContext(appScript, sandbox);
    assert.ok(sandbox.window.AlaskanSkyVfx && sandbox.window.AstronomyEngine, `${mName} runtime must expose AlaskanSkyVfx & AstronomyEngine`);
    const labSkyState = sandbox.window.AstronomyEngine.createAlaskanSkyState();
    const labEp = sandbox.window.AstronomyEngine.updateEphemeris(labSkyState);
    assert.ok(Number.isFinite(labEp.moonAltDeg), `${mName} runtime ephemeris must evaluate cleanly`);
}
console.log('  [PASS] Built kinematics_lab.html and beta_monolith.html execute AlaskanSkyVfx & AstronomyEngine cleanly.');
console.log('ALL ALASKAN NIGHT SKY STUDIO AUDITS PASSED.');

