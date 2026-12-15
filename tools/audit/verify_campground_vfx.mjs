// ============================================================================
// Verification Script: Campground VFX (Earth Magic, Campfire & Water Jump)
// Across Shared Render Core, Grass Renderer, Combat Studio & Main Studio
// ============================================================================
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import {
    CampgroundVfx,
    createEarthMagicSystem,
    createCampfireSystem,
    createWaterJumpSystem
} from '../../src/render_core/campground_vfx.js';
import {
    WeatherAndGrassVfx,
    createGpuGrassField,
    applyCampfireLightToGrass
} from '../../src/render_core/weather_and_grass_vfx.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

console.log('=== Dark Forest Engine: Campground VFX (Earth, Campfire, Water) Verification ===');

const scene = new THREE.Scene();

// 1. 10-Level Earth Magic System
let hitCount = 0, shakePeak = 0, hitStopMax = 0;
const earth = createEarthMagicSystem(THREE, {
    scene,
    onShake: (s) => { shakePeak = Math.max(shakePeak, s); },
    onHitStop: (t) => { hitStopMax = Math.max(hitStopMax, t); },
    onHit: ({ dmg, isCrit, knockup }) => {
        hitCount++;
        assert.equal(dmg, isCrit ? 85 : 15);
        assert.equal(knockup, true);
    }
});
earth.setLevel(10);
earth.cast({ x: 0, y: 0, z: 0 }, { x: 5, y: 0, z: 0 });
for (let i = 0; i < 40; i++) earth.step(0.02);
assert.equal(hitCount, 1, 'Earth Magic must trigger onHit after fissure reaches target');
assert.ok(shakePeak > 0.5 && hitStopMax > 0.05, 'Earth Crit must trigger trauma shake & hit-stop');
assert.ok(earth.activePillars.length > 0, 'Earth Crit must spawn radial stone pillars');
earth.clearRubble();
assert.equal(earth.persistentRubble.length, 0);

// 2. 5-Step Campfire Warmth + Grass Renderer Light Integration
const grass = createGpuGrassField(THREE, scene, { gridDim: 2, bladesHighLOD: 200, bladesLowLOD: 60 });
const fire = createCampfireSystem(THREE, { scene, position: { x: -4, y: 0, z: -4 } });
assert.equal(fire.tossLog({ x: 0, y: 0, z: 0 }), true, 'Campfire tossLog must launch parabolic log');
for (let i = 0; i < 40; i++) fire.step(0.02, i * 0.02, { x: 0, z: 0 }, grass);
assert.ok(fire.lightWaves.length >= 1, 'Log landing must emit golden warm light wave');
applyCampfireLightToGrass(THREE, grass, fire.pos, 1.2, 0.5);
assert.ok(grass.uniforms.uExplosionLight.value > 0, 'Campfire must illuminate GPU grass blades');

// 3. 5-Step Water Jump System
const water = createWaterJumpSystem(THREE, { scene, center: { x: 10, y: 0, z: 10 }, radius: 5.5 });
assert.equal(water.isInWater(10, 10), true);
assert.equal(water.isInWater(0, 0), false);
water.triggerEntry(10, 10, 8.0);
assert.ok(water.splashCrowns.length === 1 && water.droplets.length > 10 && water.ripples.length === 3);
water.step(0.1, 0.1);

// 4. Compiled Monolith Parity (kinematics_lab, combat_juice_studio, beta_monolith)
for (const file of ['kinematics_lab.html', 'combat_juice_studio.html', 'beta_monolith.html']) {
    const html = fs.readFileSync(path.join(rootDir, 'monoliths/exports', file), 'utf8');
    assert.ok(html.includes('CampgroundVfx'), `${file} must bundle CampgroundVfx`);
    const match = html.match(/<script>([\s\S]*)<\/script>/);
    assert.ok(match, `${file} must contain main script`);
    const mkEl = () => ({
        innerHTML: '', textContent: '', style: {}, value: '1.0', width: 256, height: 256, checked: true,
        classList: { add() {}, remove() {}, toggle() {} },
        append() {}, appendChild() {}, addEventListener() {}, removeEventListener() {},
        getAttribute() { return null; },
        getContext: () => ({ clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, arc() {}, fillRect() {}, fillText() {}, save() {}, restore() {}, translate() {}, rotate() {}, quadraticCurveTo() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) })
    });
    const ctx = {
        console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
        ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
        performance: { now: () => 0 }, localStorage: { getItem: () => null, setItem: () => {} },
        requestAnimationFrame: () => 1, cancelAnimationFrame: () => {}, setTimeout, clearTimeout,
        innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
        addEventListener() {}, removeEventListener() {},
        document: { readyState: 'loading', getElementById: () => mkEl(), createElement: () => mkEl(), createElementNS: () => mkEl(), querySelectorAll: () => [], addEventListener() {} }
    };
    ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
    const vmCtx = vm.createContext(ctx);
    const scriptBody = file === 'combat_juice_studio.html'
        ? match[1].replace('// === [MODULE: 01_audio_and_state.js]', 'Object.defineProperty(THREE,"WebGLRenderer",{configurable:true,value:class{constructor(){this.domElement={style:{},addEventListener(){}};this.shadowMap={};}setSize(){}setPixelRatio(){}render(){}}});\n// === [MODULE: 01_audio_and_state.js]')
        : match[1];
    vm.runInContext(scriptBody, vmCtx);
    assert.ok(ctx.CampgroundVfx, `${file} VM must expose CampgroundVfx`);
    if (file === 'combat_juice_studio.html') {
        const out = vm.runInContext('({ st: state, es: earthMagicSys })', vmCtx);
        assert.ok(out.st.earth && out.es, 'combat_juice_studio must wire state.earth & earthMagicSys');
    } else if (file === 'kinematics_lab.html') {
        const out = vm.runInContext('({ lr: LabRig })', vmCtx);
        assert.equal(typeof out.lr.castEarthSpell, 'function');
        assert.equal(typeof out.lr.triggerWaterDockDemo, 'function');
    } else {
        const out = vm.runInContext('({ wg: WeatherAndGrassVfx })', vmCtx);
        assert.equal(typeof out.wg.applyCampfireLightToGrass, 'function');
    }
}

console.log('✅ ALL CAMPGROUND VFX (EARTH, CAMPFIRE, WATER) CHECKS PASSED.');
