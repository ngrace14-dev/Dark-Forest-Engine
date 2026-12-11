import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../../monoliths/exports/beta_monolith.html', import.meta.url), 'utf8');
const match = html.match(/<script>([\s\S]*)<\/script>/);
assert.ok(match, 'beta_monolith.html missing <script> payload');

const ctx = {
    console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
    ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
    performance: { now: () => 0 },
    localStorage: { getItem: () => null, setItem: () => {} },
    setTimeout, clearTimeout
};
ctx.globalThis = ctx;
ctx.window = ctx;

vm.runInNewContext(match[1], ctx);

const loader = new ctx.BlueprintLoader();
assert.equal(loader.listAssetIds().length, 98, 'Expected 98 embedded blueprints inside beta_monolith.html');

const capLayout = ctx.VillageLayoutEngine.generate(ctx.EMBEDDED_SETTLEMENT_LAYOUTS.settlements.capital_aethelgard);
const capScene = ctx.VillageLayoutEngine.instantiateScene(capLayout, loader, { lod: 'TACTICAL' });
assert.ok(capScene.userData.layoutStats.buildings >= 1000);
assert.ok(capScene.userData.layoutStats.drawCallCount <= 60);

const knight = loader.instantiate('paladin_knight', { lod: 'HERO' });
assert.ok(knight.userData.stats.facetCount >= 180);

ctx.CaravanLogisticsEngine.ensureInitialized();
const tick = ctx.CaravanLogisticsEngine.advanceNetworkTick(1.0);
assert.ok(tick.packetsDelivered.length >= 1, 'Expected carrier packets delivered inside beta_monolith bundle');

console.log('✅ beta_monolith.html VM Runtime Check PASSED:', {
    blueprints: loader.listAssetIds().length,
    capBuildings: capScene.userData.layoutStats.buildings,
    capDrawCalls: capScene.userData.layoutStats.drawCallCount,
    knightFacets: knight.userData.stats.facetCount,
    packetsDelivered: tick.packetsDelivered.length
});
