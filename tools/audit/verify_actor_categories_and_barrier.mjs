import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {
    ACTOR_CATEGORY_ORDER,
    ACTOR_CATEGORIES,
    sortActorsByCategory,
    groupActorsByCategory,
    getSettlementWallRadius,
    getSettlementBarrierRadius,
    evaluateBarrierPermission,
    enforceBarrierExclusion,
    createModelModeCorrectorStub
} from '../../src/systems/actor_category_registry.js';
import { AssetRegistry, ACTOR_CATEGORY_FRAME_MANIFEST } from '../../src/core/asset_registry.js';

console.log('Running Actor Categories, Studio Humanoid Defaults & Wall-Extended Barrier Audit...');

// 1. Verify Sorted Category Order (1 -> 7)
assert.deepEqual(ACTOR_CATEGORY_ORDER, [
    'MAIN_KEY_ACTOR',
    'VILLAGER',
    'MERCHANT_QUEST_CAREER',
    'TAME_PASSIVE_ANIMAL',
    'HOSTILE_PREDATOR',
    'HOSTILE_BANDIT',
    'MONSTER'
]);

for (const id of ['MAIN_KEY_ACTOR', 'VILLAGER', 'MERCHANT_QUEST_CAREER', 'HOSTILE_BANDIT']) {
    assert.equal(ACTOR_CATEGORIES[id].defaultModelKind, 'STUDIO_RIG', `${id} must default to Studio Rig`);
    assert.equal(ACTOR_CATEGORIES[id].isHumanoid, true);
    assert.equal(ACTOR_CATEGORIES[id].barrierAllowed, true);
}
for (const id of ['TAME_PASSIVE_ANIMAL', 'HOSTILE_PREDATOR', 'MONSTER']) {
    assert.equal(ACTOR_CATEGORIES[id].isHumanoid, false);
    assert.equal(ACTOR_CATEGORIES[id].barrierAllowed, false);
}

// 2. Verify Category Sorting & Grouping
const unsorted = [
    { id: 'm1', role: 'WENDIGO', name: 'Wendigo' },
    { id: 'b1', role: 'BANDIT', name: 'Brigand' },
    { id: 'p1', role: 'PREDATOR', name: 'Wolf' },
    { id: 'a1', role: 'ANIMAL', name: 'Stag' },
    { id: 'c1', role: 'CAREER_PATH', name: 'Master' },
    { id: 'q1', role: 'QUEST_GIVER', name: 'Quest' },
    { id: 'v1', role: 'CITIZEN', name: 'Villager' },
    { id: 'k1', role: 'TAVERN', name: 'Keep' }
];
const sorted = sortActorsByCategory(unsorted);
assert.deepEqual(sorted.map(a => a.id), ['k1', 'v1', 'c1', 'q1', 'a1', 'p1', 'b1', 'm1']);
const grouped = groupActorsByCategory(unsorted);
assert.equal(grouped.length, 7);
assert.equal(grouped[2].actors.length, 2);

// 3. Verify Extended Barrier Past Town Walls & Humanoid-Only Permission Check
const cap = { id: 'aethel', x: 0, z: 0 };
assert.equal(getSettlementWallRadius(cap), 195);
const capBarrier = getSettlementBarrierRadius(cap);
assert.ok(capBarrier > 195, `Expected Capital barrier (${capBarrier}) to extend past 195m town walls`);

assert.equal(evaluateBarrierPermission({ role: 'CITIZEN' }).allowed, true);
assert.equal(evaluateBarrierPermission({ role: 'MERCHANT' }).allowed, true);
assert.equal(evaluateBarrierPermission({ role: 'QUEST_GIVER' }).allowed, true);
assert.equal(evaluateBarrierPermission({ role: 'CAREER_PATH' }).allowed, true);
assert.equal(evaluateBarrierPermission({ role: 'BANDIT' }).allowed, true);
assert.equal(enforceBarrierExclusion({ role: 'BANDIT' }, 40, 40, [cap]).blocked, false);

assert.equal(evaluateBarrierPermission({ role: 'ANIMAL' }).allowed, false);
assert.equal(evaluateBarrierPermission({ role: 'PREDATOR' }).allowed, false);
assert.equal(evaluateBarrierPermission({ role: 'WENDIGO' }).allowed, false);
assert.equal(evaluateBarrierPermission({ role: 'HUNTSMAN' }).allowed, false);

const wolfStep = enforceBarrierExclusion({ role: 'PREDATOR', x: 250, z: 0 }, 120, 0, [cap]);
assert.equal(wolfStep.blocked, true);
assert.ok(Math.hypot(wolfStep.x, wolfStep.z) > capBarrier, 'Wolf must be pushed outside wall-extended barrier');

const stagStep = enforceBarrierExclusion({ role: 'ANIMAL', x: 0, z: 250 }, 0, 180, [cap]);
assert.equal(stagStep.blocked, true);
assert.ok(Math.hypot(stagStep.x, stagStep.z) > capBarrier, 'Passive animal must be blocked outside wall-extended barrier');
// 4. Verify AssetRegistry GLB Upload + Model Mode Corrector Stub Persistence
const dummyBuf = new Uint8Array([0x67, 0x6c, 0x54, 0x46]).buffer;
const stub = createModelModeCorrectorStub({ orientationDeg: 90, scaleFactor: 1.25 });
const rec = await AssetRegistry.saveGlbOverride('actor_preset_villager_farmer', dummyBuf, {
    fileName: 'custom_farmer.glb',
    actorCategory: 'VILLAGER',
    actorPreset: 'actor_preset_villager_farmer',
    modelModeCorrector: stub
});
assert.equal(rec.actorCategory, 'VILLAGER');
assert.equal(rec.modelModeCorrector.status, 'PENDING_CORRECTION');
assert.equal(rec.modelModeCorrector.orientationDeg, 90);
const resolved = await AssetRegistry.resolveActorFrameOverride('actor_preset_villager_farmer', 'actor_cat_villager');
assert.equal(resolved.sourceType, 'INDEXED_DB_PRESET');
assert.ok(Object.keys(ACTOR_CATEGORY_FRAME_MANIFEST).length >= 24);
await AssetRegistry.deleteGlbOverride('actor_preset_villager_farmer');

// 5. Verify beta_monolith.html bundle runtime (Barrier Radius, Studio NPCs, Wild/Predator/Bandit/Quest/Career Actors)
const html = fs.readFileSync(new URL('../../monoliths/exports/beta_monolith.html', import.meta.url), 'utf8');
const match = html.match(/<script>([\s\S]*)<\/script>/);
assert.ok(match, 'beta_monolith.html missing script');
const mockEl = () => ({ innerHTML: '', textContent: '', style: {}, classList: { add: () => {}, remove: () => {}, toggle: () => {} }, appendChild: () => {}, addEventListener: () => {} });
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
ctx.innerWidth = 1280;
ctx.innerHeight = 720;
ctx.devicePixelRatio = 1;
ctx.addEventListener = () => {};
ctx.document = {
    getElementById: () => mockEl(),
    createElement: (tag) => tag === 'canvas' ? { width: 64, height: 64, getContext: () => ({ createRadialGradient: () => ({ addColorStop: () => {} }), fillStyle: '', fillRect: () => {} }) } : mockEl(),
    addEventListener: () => {},
    readyState: 'complete'
};
vm.runInContext(`
    Object.defineProperty(THREE, 'WebGLRenderer', {
        configurable: true,
        value: class { constructor() { this.domElement = { style: {} }; this.shadowMap = {}; } setSize() {} setPixelRatio() {} render() {} }
    });
    World3D.init();
    if (World3D.houseNodes[0].barrierRadius < 210) {
        throw new Error('Expected Capital barrierRadius >= 210m (past town walls), got ' + World3D.houseNodes[0].barrierRadius);
    }
    if (!NavigationAgendaSystem.isAnchoredSafe(120, 120)) {
        throw new Error('Expected (120,120) inside Capital walls to be barrier-safe');
    }
    const groups = WorldNodesSystem.getActorsGroupedByCategory();
    if (groups.length !== 7 || groups.some(g => g.category.id !== 'MONSTER' && g.actors.length === 0)) {
        throw new Error('Expected populated sorted actor groups across categories');
    }
    const villagerMesh = World3D.actorMeshes['npc_citizen_aethel_1'];
    const questMesh = World3D.actorMeshes['npc_quest_citadel'];
    const careerMesh = World3D.actorMeshes['npc_career_citadel'];
    const wolfMesh = World3D.actorMeshes['predator_wolf_1'];
    if (!villagerMesh?.userData?.studioRig || !questMesh?.userData?.studioRig || !careerMesh?.userData?.studioRig) {
        throw new Error('Expected Villager, Quest Giver & Career Path NPCs to default to Studio Character Rig');
    }
    if (!wolfMesh?.userData?.quadRig) {
        throw new Error('Expected Hostile Predator Wolf to default to Quadruped Rig');
    }
    const wolf = WorldNodesSystem.getActor('predator_wolf_1');
    wolf.x = 60; wolf.z = 0;
    NavigationAgendaSystem.stepAgendas(0.1, 0, 0);
    if (Math.hypot(wolf.x, wolf.z) < World3D.houseNodes[0].barrierRadius) {
        throw new Error('Expected Predator Wolf inside Capital barrier to be repelled outside wall-extended barrier');
    }
    const brigand = WorldNodesSystem.getActor('bandit_brigand_1');
    brigand.x = 80; brigand.z = 0;
    NavigationAgendaSystem.stepAgendas(0.1, 0, 0);
    if (Math.hypot(brigand.x, brigand.z) >= World3D.houseNodes[0].barrierRadius) {
        throw new Error('Expected Humanoid Bandit to be allowed past the barrier');
    }
`, vmCtx);

console.log('✅ Actor Categories, Studio Humanoid Presets & Wall-Extended Barrier Audit PASSED!');
