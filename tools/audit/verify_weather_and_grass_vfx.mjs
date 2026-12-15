import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import WeatherAndGrassVfx, {
    WEATHER_MODES,
    createGpuGrassField,
    createWeatherSystem,
    stepWeatherSystem,
    createExplodingBarrel,
    stepExplodingBarrel
} from '../../src/render_core/weather_and_grass_vfx.js';
import ProceduralForestSystem from '../../src/render_core/procedural_forest.js';

console.log('================================================================================');
console.log('🌾💥⛈️ VERIFYING GPU GRASS, 5-STEP BARREL EXPLOSION & 7-MODE WEATHER IN STUDIO + BETA');
console.log('================================================================================');

assert.deepEqual(WEATHER_MODES, ['clear', 'rain', 'storm', 'hail', 'snow', 'fog', 'wind', 'heat']);

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(52, 16 / 9, 0.2, 400);
cam.position.set(0, 6, 15);
cam.lookAt(0, 0, 0);

// 1. GPU Instanced Grass Field + LOD + Frustum Culling
const grass = createGpuGrassField(THREE, scene, { gridDim: 3, bladesHighLOD: 800, bladesLowLOD: 200, lodDistance: 12 });
assert.ok(grass && grass.tiles.length === 9, 'Expected 3x3 GPU grass tiles');
const gStats = grass.update(1.5, cam, { grassLength: 1.25, windStrength: 1.4, showTileGrid: true });
assert.ok(gStats.visibleTiles >= 1 && gStats.bladesDrawn > 0, 'Expected visible grass blades & LOD telemetry');

// 2. 7-Mode Dynamic Weather System (Storm lightning, Snow accumulation, Wind boost, Heat shimmer)
const weather = createWeatherSystem(THREE, scene, { sampleHeight: () => 0 });
const wStorm = stepWeatherSystem(THREE, weather, 0.25, 1.0, { weatherMode: 'storm', weatherIntensity: 1.4, grassUniforms: grass.uniforms });
assert.ok(wStorm.wetness > 0 && wStorm.windBoost > 1.3, 'Storm must build wetness and boost wind');

let wSnow = null;
for (let i = 0; i < 6; i++) wSnow = stepWeatherSystem(THREE, weather, 0.5, 2.0 + i * 0.5, { weatherMode: 'snow', weatherIntensity: 1.2, grassUniforms: grass.uniforms });
assert.ok(wSnow.snowAccum > 0.3 && grass.uniforms.uSnowAmount.value > 0.3, 'Snow must accumulate on grass & terrain');

const wHeat = stepWeatherSystem(THREE, weather, 0.5, 6.0, { weatherMode: 'heat', weatherIntensity: 1.2, grassUniforms: grass.uniforms });
assert.equal(wHeat.heatActive, true);
assert.ok(grass.uniforms.uHeatShimmer.value > 0.1, 'Heat mode must drive grass uHeatShimmer');

// 3. 5-Step Exploding Barrel (Anticipation -> Impact Frame -> Fireball + Grass Shockwave + Shake)
const barrel = createExplodingBarrel(THREE, scene, { x: 1.8, z: 1.4 });
barrel.trigger();
assert.equal(barrel.phase, 'anticipation');
let bRes = stepExplodingBarrel(THREE, barrel, 0.20, { grassUniforms: grass.uniforms });
assert.equal(barrel.phase, 'anticipation');
bRes = stepExplodingBarrel(THREE, barrel, 0.20, { grassUniforms: grass.uniforms });
assert.equal(barrel.phase, 'exploded');
assert.equal(bRes.impactFrame, true, 'Detonation must trigger B&W impact frame');
assert.ok(bRes.shakeKick > 0.4, 'Detonation must emit camera shake kick');

bRes = stepExplodingBarrel(THREE, barrel, 0.15, { grassUniforms: grass.uniforms });
assert.ok(grass.uniforms.uShockwaveStrength.value > 0.1, 'Shockwave must bend surrounding GPU grass blades');
assert.ok(grass.uniforms.uExplosionLight.value > 0.1, 'Fireball must illuminate surrounding GPU grass');

// 3b. Redwood Buttress Trunk, Flared Roots, Sliced Strips & Tiled LOD Grove
const bTrunk = ProceduralForestSystem.createButtressTrunkGeometry(THREE, { lobes: 7, flare: 1.35 });
const bRoots = ProceduralForestSystem.createFlaredRootsGeometry(THREE, { lobes: 7, flare: 1.35 });
const fStrips = ProceduralForestSystem.createFoliageStripGeometry(THREE, { mode: 'sliced', stripCount: 6 });
assert.ok(bTrunk.attributes.position.count > 100 && bRoots.attributes.position.count > 100 && fStrips.attributes.position.count > 40);
const grove = ProceduralForestSystem.createRedwoodGroveSystem(THREE, scene, {
    gridDim: 2, tileSize: 40, lodDist: 32, cullDist: 100,
    trees: [{ x: 0, y: 0, z: -10, scaleXZ: 1, scaleY: 1, rotY: 0, phase: 0 }, { x: 0, y: 0, z: -38, scaleXZ: 1, scaleY: 1, rotY: 1, phase: 1 }]
});
const groveOut = grove.update(1.2, cam, { windSpeed: 1.4, gustStrength: 0.8, frustumAndLod: true });
assert.equal(groveOut.hiCount, 1, 'Tree within 32m must render High-LOD buttress & strips');
assert.equal(groveOut.loCount, 1, 'Tree beyond 32m must decimate to Low-LOD');
assert.ok(grass.mainMat.fragmentShader.includes('dirShadow.shadowIntensity'), 'GPU Grass fragment shader must pass dirShadow.shadowIntensity to getShadow for Three.js r187');

// 4. Verify Main Studio (kinematics_lab.html) & Beta (beta_monolith.html) both bundle WeatherAndGrassVfx & Redwood Grove
for (const [label, relPath, expr] of [
    ['kinematics_lab.html', '../../monoliths/exports/kinematics_lab.html', '({ LabScene })'],
    ['beta_monolith.html', '../../monoliths/exports/beta_monolith.html', '({ GameState, World3D })']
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
    assert.ok(ctx.WeatherAndGrassVfx, `Expected WeatherAndGrassVfx bundled inside ${label}`);
    assert.equal(typeof ctx.ProceduralForestSystem?.createRedwoodGroveSystem, 'function', `Expected Redwood Grove system inside ${label}`);
    const out = vm.runInContext(expr, vmCtx);
    if (out.GameState) {
        assert.equal(out.GameState.fxSettings.weatherMode, 'clear');
        assert.equal(out.GameState.fxSettings.rootFlare, 1.35);
    }
    if (out.World3D) assert.equal(typeof out.World3D.detonateBarrel, 'function');
}

console.log('✅ All GPU Grass, 7-Mode Weather, 5-Step Barrel & Redwood Buttress/Strip Grove checks passed in Studio + Beta!');
