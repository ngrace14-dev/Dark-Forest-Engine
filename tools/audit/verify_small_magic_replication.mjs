// ============================================================================
// Dark Forest Engine — Verification Suite: Small Magic 1:1 Replication
// File: tools/audit/verify_small_magic_replication.mjs
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as THREE from 'three';

import {
    SMALL_MAGIC_QUALITY_SETS,
    qualityOf,
    createCullView,
    freezeStaticObject,
    onlyShownObject,
    createFrameBudget,
    strokeGlare,
    createProceduralWildflowers,
    createSmallMagicSpells,
    WeatherAndGrassVfx,
    ProceduralForestSystem
} from '../../src/render_core/index.js';
import { createGroundEffectSubsystem } from '../../src/systems/ground_effect_subsystem.js';

console.log('================================================================================');
console.log('✨⚡🔥 VERIFYING SMALL MAGIC 1:1 REPLICATION (QUALITY, CULL, BUDGET, GRASS, SPELLS)');
console.log('================================================================================');

// 1. quality.js exact SETS & qualityOf resolver
assert.equal(SMALL_MAGIC_QUALITY_SETS.high.grass, 1.0);
assert.equal(SMALL_MAGIC_QUALITY_SETS.medium.grass, 0.5);
assert.equal(SMALL_MAGIC_QUALITY_SETS.medium.grassWide, 1.35);
assert.equal(SMALL_MAGIC_QUALITY_SETS.low.grass, 0.3);
assert.equal(SMALL_MAGIC_QUALITY_SETS.low.grassWide, 1.6);
assert.equal(SMALL_MAGIC_QUALITY_SETS.low.leafSize, 1.5);
assert.equal(SMALL_MAGIC_QUALITY_SETS.low.shadowEvery, 3);

const qResolved = qualityOf(new URLSearchParams('q=medium&qv=leaves:0.6,shadow:1024'), 'auto');
assert.equal(qResolved.leaves, 0.6);
assert.equal(qResolved.shadow, 1024);
assert.equal(qResolved.auto, false);
assert.equal(qualityOf(new URLSearchParams(''), 'auto').auto, true);
console.log('  [PASS] 1. quality.js exact SETS (high/medium/low), grassWide/leafSize compensation & qualityOf()');

// 2. cull.js createView (ball & swept), freezeStaticObject (still) & onlyShownObject
const cam = new THREE.PerspectiveCamera(50, 1.6, 0.5, 100);
cam.position.set(0, 5, 15); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
const view = createCullView(THREE);
view.take(cam);
assert.equal(view.ball(0, 0, 0, 1.5), true);
assert.equal(view.ball(0, 0, 60, 1.5), false);
assert.equal(view.swept(0, 0, 22, 1.0, 0, 0, -18), true);

const staticGroup = new THREE.Group();
const staticChild = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
staticGroup.add(staticChild);
freezeStaticObject(staticGroup);
assert.equal(staticChild.matrixAutoUpdate, false);

let hiddenUpdated = false;
const rigGroup = new THREE.Group();
rigGroup.visible = false;
rigGroup.updateMatrixWorld = () => { hiddenUpdated = true; };
onlyShownObject(rigGroup);
rigGroup.updateMatrixWorld(true);
assert.equal(hiddenUpdated, false);
rigGroup.visible = true;
rigGroup.updateMatrixWorld(true);
assert.equal(hiddenUpdated, true);
console.log('  [PASS] 2. cull.js createView(ball/swept), freezeStaticObject(still) & onlyShownObject');

// 3. budget.js auto-benchmarking stepper + 0..1 pressure governor
let steppedTo = null, lastLeafFiner = 1.0;
const budget = createFrameBudget({
    initialGrade: 'high', auto: true, warmupFrames: 60,
    onGradeStepDown: (q) => { steppedTo = q.name; },
    onLeafFiner: (f) => { lastLeafFiner = f; }
});
for (let i = 0; i < 60; i++) budget.frame(30.0, 8.0, 10.0, 2.0);
assert.equal(steppedTo, 'medium');
for (let i = 0; i < 120; i++) budget.frame(26.0, 8.5, 11.0, 3.0);
assert.ok(budget.pressure > 0.3 && lastLeafFiner < 0.9);
console.log('  [PASS] 3. budget.js auto-tier step-down & 0..1 dynamic pressure -> leafFiner scaling');
// 4. grass.js distance thinning, quality density/width compensation, push & wildflowers
const scene = new THREE.Scene();
const gpuGrass = WeatherAndGrassVfx.createGpuGrassField(THREE, scene, { gridDim: 3, bladesHighLOD: 800, bladesLowLOD: 240, planarShadows: true });
assert.ok(gpuGrass.uniforms.uFade && gpuGrass.uniforms.uGrassWide && gpuGrass.uniforms.uPushPos);
gpuGrass.applyQuality(SMALL_MAGIC_QUALITY_SETS.low);
assert.equal(gpuGrass.uniforms.uGrassWide.value, 1.6);
assert.equal(gpuGrass.tiles[0].mesh.geometry.instanceCount, Math.round(800 * 0.3));
gpuGrass.setPush(2.0, -3.0, 1.5, 1.2);
assert.equal(gpuGrass.uniforms.uPushPos.value.x, 2.0);

const windGrass = ProceduralForestSystem.createWindGrassField(THREE, { count: 400 });
const baseWindCount = windGrass.mesh.count;
windGrass.applyQuality(SMALL_MAGIC_QUALITY_SETS.medium);
assert.equal(windGrass.uniforms.uGrassWide.value, 1.35);
assert.ok(windGrass.mesh.count <= Math.ceil(baseWindCount * 0.5) + 1);

const flowers = createProceduralWildflowers(THREE, scene, { count: 160 });
assert.ok(flowers && flowers.mesh.count > 0);
flowers.applyQuality(SMALL_MAGIC_QUALITY_SETS.low);
flowers.update(1.2);
console.log('  [PASS] 4. grass.js stochastic thinning, GPU clip cull, uPush parting, quality width compensation & wildflowers');

// 5. Small Magic procedural spell suite (sigil, stroke, blast, hole, cleave, shrine) + GroundEffect coupling
assert.ok(strokeGlare(0.02) === 1.7 && strokeGlare(0.07) === 0.3 && strokeGlare(0.12) === 1.15 && strokeGlare(0.5) === 0);
const gSub = createGroundEffectSubsystem({ cellSize: 0.6, gridWidth: 64, gridHeight: 64 });
const spells = createSmallMagicSpells(THREE, scene, {
    groundEffectSub: gSub,
    getGrassUniforms: () => gpuGrass.uniforms
});
spells.castStroke({ x: 0, y: 0, z: 0 }, { x: 4, y: 0, z: 4 }, { crawlBody: { x: 4, y: 0, z: 4 } });
assert.ok(spells.strokes.count > 0);
spells.castBlast({ x: 2, z: 2 }, 0.5);
for (let i = 0; i < 40; i++) spells.update(0.05);
assert.ok(gpuGrass.uniforms.uShockwaveStrength.value > 0);
spells.castSingularity({ x: -3, z: 2 });
for (let i = 0; i < 85; i++) spells.update(0.05);
spells.castCleave({ x: 0, y: 0, z: 0 }, 0.5, false);
spells.castShrine({ x: 0, y: 0, z: 0 }, 12);
for (let i = 0; i < 20; i++) spells.update(0.05);
assert.ok(gSub.totalStampsApplied >= 4);
console.log('  [PASS] 5. Small Magic spells (6-Sigil Blast, Singularity, Stroke, Cleave, Shrine) + GroundEffect coupling');

// 6. Full Live VM Boot, Toggle & Spell Runtime Validation across all 3 compiled offline monoliths
function makeMockEnv() {
    const mkEl = () => ({
        innerHTML: '', textContent: '', value: '', style: {}, width: 256, height: 256,
        getContext: () => mockCtx2D,
        classList: { add: () => {}, remove: () => {}, toggle: () => {} },
        appendChild: () => {}, append: () => {}, removeChild: () => {}, remove: () => {},
        addEventListener: () => {}, getAttribute: () => '', setAttribute: () => {},
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 })
    });
    const mockCtx2D = {
        fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', globalAlpha: 1,
        clearRect: () => {}, fillRect: () => {}, strokeRect: () => {}, fillText: () => {},
        beginPath: () => {}, closePath: () => {}, moveTo: () => {}, lineTo: () => {}, arc: () => {},
        quadraticCurveTo: () => {}, bezierCurveTo: () => {}, ellipse: () => {}, rect: () => {}, clip: () => {},
        save: () => {}, restore: () => {}, translate: () => {}, rotate: () => {}, scale: () => {},
        stroke: () => {}, fill: () => {}, drawImage: () => {},
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
        getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
        putImageData: () => {},
        createLinearGradient: () => ({ addColorStop: () => {} }),
        createRadialGradient: () => ({ addColorStop: () => {} })
    };
    const ctx = {
        console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
        ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL, URLSearchParams,
        performance: { now: () => 1000 }, localStorage: { getItem: () => null, setItem: () => {} },
        innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
        addEventListener: () => {}, removeEventListener: () => {},
        requestAnimationFrame: () => 0, cancelAnimationFrame: () => {}, setTimeout: () => 0, clearTimeout: () => {},
        document: {
            readyState: 'loading', body: mkEl(), getElementById: () => mkEl(), querySelectorAll: () => [],
            createElement: (tag) => tag === 'canvas' ? { width: 256, height: 256, style: {}, getContext: () => mockCtx2D } : mkEl(),
            createElementNS: (_, tag) => tag === 'canvas' ? { width: 256, height: 256, style: {}, getContext: () => mockCtx2D } : mkEl(),
            addEventListener: () => {}
        }
    };
    ctx.globalThis = ctx; ctx.window = ctx;
    return ctx;
}
const exportsDir = path.resolve('monoliths/exports');
const mockRendererPatch = `Object.defineProperty(THREE, 'WebGLRenderer', { configurable: true, value: class { constructor(o) { this.opts = o; this.domElement = { style: {}, addEventListener: () => {} }; this.shadowMap = { enabled: false }; } setSize() {} setPixelRatio() {} render() {} dispose() {} } });`;
// 6a. kinematics_lab.html live VM
{
    const html = fs.readFileSync(path.join(exportsDir, 'kinematics_lab.html'), 'utf8');
    const vmCtx = vm.createContext(makeMockEnv());
    vm.runInContext(html.match(/<script>([\s\S]*)<\/script>/)[1], vmCtx);
    const out = vm.runInContext(`${mockRendererPatch}
        LabScene.init(); LabRig.init();
        const tel1 = LabScene.planarShadows.getTelemetry();
        LabScene.setPlanarShadowsEnabled(false);
        const restoredShadow = LabScene.dirLight.castShadow;
        LabScene.setPlanarShadowsEnabled(true);
        const qLow = LabScene.applySmallMagicQuality('low');
        LabScene.smallMagic.castStroke({ x: 0, y: 0, z: 0 }, { x: 4, y: 0, z: 4 });
        LabScene.smallMagic.castBlast({ x: 3, z: 3 }, 0.45);
        LabScene.smallMagic.castSingularity({ x: -3, z: 2 });
        LabScene.smallMagic.castCleave({ x: 0, y: 0, z: 0 }, 0.5, false);
        LabScene.smallMagic.castShrine({ x: 0, y: 0, z: 0 }, 12);
        window.r.GroundEffect.DebugGrid = 1;
        LabRig.updateVfxAndDebug(0.05);
        ({ tel1, restoredShadow, bypassed: LabScene.planarShadows.getTelemetry().shadowMapBypassed, qName: qLow.name, dbg: window.r.GroundEffect.DebugGrid, flowers: LabScene.wildflowers.mesh.count });
    `, vmCtx);
    assert.ok(out.tel1.actorProxies >= 3 && out.tel1.objectProxies >= 8 && out.restoredShadow === true && out.bypassed === true && out.qName === 'low' && out.dbg === 1 && out.flowers > 0);
}

// 6b. combat_juice_studio.html live VM
{
    const html = fs.readFileSync(path.join(exportsDir, 'combat_juice_studio.html'), 'utf8');
    const vmCtx = vm.createContext(makeMockEnv());
    const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
    const patched = script.replace('// === [MODULE: 01_audio_and_state.js]', `${mockRendererPatch}\n// === [MODULE: 01_audio_and_state.js]`);
    vm.runInContext(patched, vmCtx);
    const out = vm.runInContext(`
        spawnDummy(2.0, 0, 100);
        spawn7StepLightning(new THREE.Vector3(0, 1, 0), new THREE.Vector3(2, 0.5, 0));
        planarShadows.update(player.group.position);
        smallMagic.update(0.05);
        groundEffectVfx.step(0.05, camera);
        ({ tel: planarShadows.getTelemetry(), strokeSegs: smallMagic.strokes.count });
    `, vmCtx);
    assert.ok(out.tel.actorProxies >= 2 && out.tel.shadowMapBypassed === true && out.strokeSegs > 0);
}

// 6c. beta_monolith.html live VM
{
    const html = fs.readFileSync(path.join(exportsDir, 'beta_monolith.html'), 'utf8');
    const vmCtx = vm.createContext(makeMockEnv());
    vm.runInContext(html.match(/<script>([\s\S]*)<\/script>/)[1], vmCtx);
    const out = vm.runInContext(`${mockRendererPatch}
        World3D.init();
        World3D.updateCameraAndScene(1.0, 0.05);
        const dunesMovable = World3D.dunesPlane.matrixAutoUpdate === true;
        const waystoneFrozen = World3D._isoProxyWaystone.matrixAutoUpdate === false;
        World3D.setPlanarShadowsEnabled(false);
        const smRestored = World3D.sunLight.castShadow === true;
        World3D.setPlanarShadowsEnabled(true);
        const qMed = World3D.applyQualityTier('medium');
        World3D.castSmallMagicSpell('blast');
        World3D.castSmallMagicSpell('singularity');
        World3D.castSmallMagicSpell('cleave');
        World3D.castSmallMagicSpell('shrine');
        World3D.castSmallMagicSpell('stroke');
        World3D.castSmallMagicSpell('frost');
        World3D._groundEffectVfx.setDebugGrid(true);
        World3D.updateCameraAndScene(2.0, 0.05);
        ({ dunesMovable, waystoneFrozen, smRestored, tel: World3D._planarShadows.getTelemetry(), qName: qMed.name, stamps: World3D._groundEffectSub.totalStampsApplied });
    `, vmCtx);
    assert.ok(out.dunesMovable && out.waystoneFrozen && out.smRestored && out.tel.shadowMapBypassed && out.tel.actorProxies >= 1 && out.qName === 'medium' && out.stamps >= 4);
}
console.log('  [PASS] 6. Full Live VM Boot, Shadow Toggle, Quality Tier & Spell Casting verified across all 3 offline monoliths!');
console.log('✅ ALL SMALL MAGIC 1:1 REPLICATION CHECKS PASSED!');
