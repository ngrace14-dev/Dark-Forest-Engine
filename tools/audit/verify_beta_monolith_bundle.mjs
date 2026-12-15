import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

console.log('Running beta_monolith VM bundle audit...');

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

const vmCtx = vm.createContext(ctx);
vm.runInContext(match[1], vmCtx);

const loader = new ctx.BlueprintLoader();
assert.equal(loader.listAssetIds().length, 107, 'Expected 107 embedded blueprints inside beta_monolith.html');

const capLayout = ctx.VillageLayoutEngine.generate(ctx.EMBEDDED_SETTLEMENT_LAYOUTS.settlements.capital_aethelgard);
const capScene = ctx.VillageLayoutEngine.instantiateScene(capLayout, loader, { lod: 'TACTICAL' });
assert.ok(capScene.userData.layoutStats.buildings >= 1000);
assert.ok(capScene.userData.layoutStats.drawCallCount <= 60);

const knight = loader.instantiate('paladin_knight', { lod: 'HERO' });
assert.ok(knight.userData.stats.facetCount >= 180);

const villager = loader.instantiate('npc_villager_merchant', { lod: 'TACTICAL' });
assert.equal(villager.userData.archetype, 'CIVILIAN');
assert.ok(villager.userData.stats.facetCount <= 45, `Expected lean villager <= 45 facets, got ${villager.userData.stats.facetCount}`);

const guard = loader.instantiate('npc_caravan_guard', { lod: 'TACTICAL' });
assert.equal(guard.userData.archetype, 'GUARD');
assert.ok(guard.userData.stats.facetCount <= 45);

const shade = loader.instantiate('entropy_shade_unit', { lod: 'HERO' });
assert.equal(shade.userData.archetype, 'THREAT');
assert.ok(shade.userData.stats.facetCount <= 45);

const thornLayout = ctx.VillageLayoutEngine.generate(ctx.EMBEDDED_SETTLEMENT_LAYOUTS.settlements.thornvale);
const thornScene = ctx.VillageLayoutEngine.instantiateScene(thornLayout, loader, { lod: 'TACTICAL' });
assert.ok(thornScene.children.some(c => c.name === 'Instanced_PropContactShadows'), 'Expected pooled prop ground contact shadows');

ctx.CaravanLogisticsEngine.ensureInitialized();
const tick = ctx.CaravanLogisticsEngine.advanceNetworkTick(1.0);
assert.ok(tick.packetsDelivered.length >= 1, 'Expected carrier packets delivered inside beta_monolith bundle');

// Full World3D.init() + updateCameraAndScene(1.0) smoke test inside VM with mock DOM/WebGLRenderer
const mockEl = () => ({
    innerHTML: '',
    textContent: '',
    style: {},
    classList: { add: () => {}, remove: () => {}, toggle: () => {} },
    appendChild: () => {},
    addEventListener: () => {}
});
ctx.document = {
    getElementById: () => mockEl(),
    createElement: (tag) => tag === 'canvas'
        ? { width: 64, height: 64, getContext: () => ({ createRadialGradient: () => ({ addColorStop: () => {} }), fillStyle: '', fillRect: () => {} }) }
        : mockEl(),
    addEventListener: () => {},
    readyState: 'complete'
};
ctx.innerWidth = 1280;
ctx.innerHeight = 720;
ctx.devicePixelRatio = 1;
ctx.addEventListener = () => {};
try {
    vm.runInContext(`
        Object.defineProperty(THREE, 'WebGLRenderer', {
            configurable: true,
            value: class {
                constructor() { this.domElement = { style: {} }; this.shadowMap = {}; }
                setSize() {}
                setPixelRatio() {}
                render() {}
            }
        });
        World3D.init();
        World3D.updateCameraAndScene(1.0);
        World3D.updateCameraAndScene(2.0);
        if (!World3D.playerKinematics || World3D.playerRig?.name !== 'studio_seeker_rig') {
            throw new Error('Expected beta_monolith default player model to use studio_seeker_rig + KinematicsBridge');
        }
        if ((World3D.jobBoardMeshes || []).length !== 20 || (World3D.villageGroundMeshes || []).length !== 20) {
            throw new Error('Expected 20 village-center 3D Job Boards and 20 wet cobblestone village grounds in beta_monolith');
        }
        const boardPois = (World3D.poiMarkers || []).filter(m => m.kind === 'BOARD');
        if (boardPois.length !== 20 || !World3D.poiMarkers.some(m => m.kind === 'FLORA') || !World3D.poiMarkers.some(m => m.kind === 'CAGE') || !World3D.poiMarkers.some(m => m.kind === 'SEED')) {
            throw new Error('Expected floating ! POI markers above all 20 Job Boards, Cages, Seed, and Flora');
        }
        if (!World3D.forestDetailFloor || !World3D.grassField?.mesh || (World3D.shiftGroup?.children?.length || 0) < 2) {
            throw new Error('Expected procedural undulating forest floor, wind-swayed instanced grass, and fluted redwood trunk+canopy layers');
        }
        GameState.x = 0; GameState.z = -(WORLD_SCALE.FOREST_RADIUS + WORLD_SCALE.MOUNTAIN_WIDTH * 0.5);
        World3D.updateCameraAndScene(3.0);
        if (World3D._lastFloraBiome !== 'MOUNTAIN_RING' || !World3D.shiftGroup?.children?.length) {
            throw new Error('Expected MOUNTAIN_RING terrain & alpine crag/boulder instancing');
        }
        GameState.x = 0; GameState.z = -(WORLD_SCALE.MOUNTAIN_OUTER_RADIUS + 400);
        World3D.updateCameraAndScene(4.0);
        if (World3D._lastFloraBiome !== 'ENDLESS_DUNES' || !World3D.shiftGroup?.children?.length) {
            throw new Error('Expected ENDLESS_DUNES rippled sand terrain & sandstone/sand-hump instancing');
        }
        GameState.x = 0; GameState.z = 0;
        const agEvts = NavigationAgendaSystem.stepAgendas(0.5, 0, 0);
        const capActors = WorldNodesSystem.actors.filter(a => a.houseId === 'aethel');
        const movingCap = capActors.filter(a => a.isMoving);
        if (capActors.length < 12 || movingCap.length < 4 || !Array.isArray(agEvts)) {
            throw new Error('Expected >=12 living Capital actors with >=4 moving in daily life, got ' + capActors.length + ' / ' + movingCap.length);
        }
        const limbRes = World3D.applyPlayerLimbDamage('L_LEG', 220);
        if (!limbRes.severed || GameState.limbs.L_LEG > -100) {
            throw new Error('Expected beta_monolith applyPlayerLimbDamage to sever L_LEG at <= -100');
        }
    `, vmCtx);
} catch (err) {
    console.error('WORLD3D VM ERROR:', err?.stack || err);
    process.exit(1);
}

console.log('✅ beta_monolith.html VM Runtime Check PASSED:', {
    blueprints: loader.listAssetIds().length,
    capBuildings: capScene.userData.layoutStats.buildings,
    capDrawCalls: capScene.userData.layoutStats.drawCallCount,
    knightFacets: knight.userData.stats.facetCount,
    villagerFacets: villager.userData.stats.facetCount,
    guardFacets: guard.userData.stats.facetCount,
    shadeFacets: shade.userData.stats.facetCount,
    packetsDelivered: tick.packetsDelivered.length
});
