// ============================================================================
// Dark Forest Engine - Fractal Cascade System Verification Suite
// File: tools/audit/verify_fractal_cascade_system.mjs
// ============================================================================

import assert from 'node:assert/strict';
import { DeathMonitorSystem } from '../../src/systems/death_monitor.js';
import { FractalCascadeSystem } from '../../src/systems/fractal_cascade.js';
import { AdventurerGuildQuestSystem } from '../../src/systems/guild_quests.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

const emittedLogs = [];
rootScope.EventBus = {
    _handlers: new Map(),
    on(evt, fn) {
        if (!this._handlers.has(evt)) this._handlers.set(evt, []);
        this._handlers.get(evt).push(fn);
    },
    emit(evt, payload) {
        if (evt === 'UI_LOG') emittedLogs.push(String(payload));
        const list = this._handlers.get(evt) || [];
        for (const fn of list) fn(payload);
    }
};

rootScope.EngineParams = { worldDay: 5, worldEpoch: 1 };

console.log('=== [VERIFY] FRACTAL CASCADE, DISPLACEMENT & ADVENTURERS GUILD QUEST LOOP ===');

const cascadeSystem = new FractalCascadeSystem({
    gridWidthTiles: 20,
    gridHeightTiles: 20,
    tileSizeMiles: 5.0,
    minSpreadRatio: 0.25,
    maxSpreadRatio: 0.45
});

const guildQuests = new AdventurerGuildQuestSystem();
rootScope.FractalCascadeSystem = cascadeSystem;
rootScope.AdventurerGuildQuestSystem = guildQuests;

const deathMonitor = new DeathMonitorSystem({
    tileSizeMiles: 5.0,
    gridWidthTiles: 20,
    gridHeightTiles: 20,
    massDeathThreshold: 25
});
deathMonitor.bindCascadeSystem(cascadeSystem);

cascadeSystem.registerSettlement({ id: 'village_oakhaven', name: 'Oakhaven', tileX: 8, tileZ: 8, isAnchored: true });
cascadeSystem.registerSettlement({ id: 'village_grimsby', name: 'Grimsby', tileX: 9, tileZ: 8, isAnchored: true });
cascadeSystem.registerTradeRoute({ id: 'route_iron_chain', from: 'village_oakhaven', to: 'village_grimsby' });

cascadeSystem.registerFieldActor({ id: 'actor_scout_kestrel', name: 'Scout Kestrel', role: 'ADVENTURER', tileX: 8, tileZ: 8, alive: true });
cascadeSystem.registerFieldActor({ id: 'actor_envoy_bram', name: 'Envoy Bram', role: 'CARAVAN_GUARD', tileX: 8, tileZ: 8, alive: false });
cascadeSystem.registerFieldActor({ id: 'actor_safe_villager', name: 'Miller Hobbs', role: 'VILLAGER', tileX: 8, tileZ: 8, isInsideAnchoredVillage: true });

// 1. Verify Epistemic Obfuscation
const pubState = deathMonitor.getPublicObservatoryState();
assert.equal(pubState.tileGridSpec, '5mi x 5mi');
assert.equal(Object.keys(pubState).includes('_internalThreshold'), false);

const preTrigger = deathMonitor.recordDeaths({ tileX: 8, tileZ: 8, count: 10, cause: 'BORDER_SKIRMISH', faction: 'House Grim', day: 5 });
assert.equal(preTrigger.cascadeTriggered, false);

const initialWorldDay = rootScope.EngineParams.worldDay;
const triggerRes = deathMonitor.recordDeaths({ tileX: 8, tileZ: 8, count: 16, cause: 'MASS_SLAUGHTER', faction: 'House Cull', day: 5 });
assert.equal(triggerRes.cascadeTriggered, true);
const cascade = triggerRes.cascadeResult?.cascade;
assert.ok(cascade);

// 2. Verify Option A: Global 14-day Shift cycle is untouched and Cascade occurs mid-cycle (Day 5)
assert.equal(cascade.dayIn14DayCycle, 5);
assert.equal(cascade.globalShiftCycleAltered, false);
assert.equal(rootScope.EngineParams.worldDay, initialWorldDay);

for (const logMsg of emittedLogs) {
    assert.equal(/mass death|25 deaths|death threshold/i.test(logMsg), false);
}
console.log('[1] 5x5-Mile Mass-Death Trigger (Day 5 Mid-Cycle, Option A) & Epistemic Obfuscation Verified.');

// 3. Verify Broken Fractal Wall Visuals & Contiguous 25%-45% Spread
assert.equal(cascade.visualManifest.wallType, 'BROKEN_FRACTAL_WALL');
assert.equal(cascade.visualManifest.lightingSpec?.directionalHex, '#a855f7');
assert.equal(cascade.visualManifest.materialSpec?.emissive, '#9333ea');
assert.ok(cascade.spreadMetrics.affectedRatio >= 0.25 && cascade.spreadMetrics.affectedRatio <= 0.45);
assert.equal(cascade.spreadMetrics.allAffectedTilesContiguous, true);

for (let i = 0; i < 15; i++) {
    const testRes = cascadeSystem.triggerCascadeFromTile((i * 3) % 20, (i * 7) % 20, { worldDay: i + 1 });
    const c = testRes.cascade;
    assert.ok(c.spreadMetrics.affectedRatio >= 0.25 && c.spreadMetrics.affectedRatio <= 0.45);
    assert.equal(c.spreadMetrics.allAffectedTilesContiguous, true);
}
console.log(`[2] Broken Fractal Wall Visuals & Contiguous Touching-Tile Spread (${(cascade.spreadMetrics.affectedRatio * 100).toFixed(1)}% of map) Verified across 16 runs.`);

// 4. Verify Villages & Trade Routes Are Fine, While Caught Actors Are Displaced Within the Affected Zone
assert.equal(cascade.preservationStatus.villagesIntact, true);
assert.equal(cascade.preservationStatus.tradeRoutesIntact, true);
assert.equal(cascadeSystem.settlements.get('village_oakhaven').intact, true);
assert.equal(cascadeSystem.tradeRoutes.get('route_iron_chain').intact, true);
assert.equal(cascadeSystem.fieldActors.get('actor_safe_villager').isDisplacedByCascade, false);

const affectedKeySet = new Set(cascade.affectedTiles.map(t => t.tileKey));
assert.equal(cascade.displacedActors.length, 2);
for (const disp of cascade.displacedActors) {
    assert.equal(affectedKeySet.has(disp.displacedToTileKey), true);
}
console.log(`[3] Village/Trade-Route Preservation & In-Zone Random Actor Displacement (${cascade.displacedActors.length} displaced) Verified.`);

// 5. Verify Adventurers Guild Search & Recovery (Alive or Dead) + Investigative Contracts
const issued = triggerRes.cascadeResult.issuedQuests;
assert.equal(issued.searchAndRecoveryQuests.length, 2);
assert.equal(issued.investigationQuests.length, 1);

const sarQuest1 = issued.searchAndRecoveryQuests[0];
const civilianAttempt = guildQuests.executeSearchAndRecoveryQuest(sarQuest1.id, {
    id: 'civ_1',
    name: 'Peasant Guard',
    role: 'villager_militia',
    supplies: 20
});
assert.equal(civilianAttempt.ok, false);

const advAliveRes = guildQuests.executeSearchAndRecoveryQuest(
    sarQuest1.id,
    { id: 'adv_aveline', name: 'Aveline', role: 'ADVENTURER', survival: 18, supplies: 12 },
    { forceSurvivalState: 'ALIVE' }
);
assert.equal(advAliveRes.ok, true);
assert.equal(advAliveRes.outcome.resolutionState, 'RECOVERED_ALIVE');

const sarQuest2 = issued.searchAndRecoveryQuests[1];
const deadRes = guildQuests.executeSearchAndRecoveryQuest(
    sarQuest2.id,
    { id: 'adv_bram', name: 'Garrick', role: 'ADVENTURER', survival: 14, supplies: 12 },
    { forceSurvivalState: 'DECEASED' }
);
assert.equal(deadRes.ok, true);
assert.equal(deadRes.outcome.resolutionState, 'RECOVERED_DECEASED');

const invQuest = issued.investigationQuests[0];
const invRes = guildQuests.executeCascadeInvestigationQuest(invQuest.id, {
    id: 'adv_aveline',
    name: 'Aveline',
    role: 'ADVENTURER',
    credibility: 0.85,
    supplies: 15
});
assert.equal(invRes.ok, true);
const fact = invRes.factDossier;
assert.ok(fact.source && fact.owner && fact.value && fact.cost && fact.risk);
assert.deepEqual(fact.editorActionsAvailable, ['PUBLISH', 'LEAK', 'SELL', 'ARCHIVE', 'SUPPRESS', 'DESTROY']);
console.log('[4] Adventurers Guild Search & Recovery (Alive/Dead) & Cascade Investigation 5-Property Fact Dossier Verified.');
console.log('=== ALL FRACTAL CASCADE CHECKS PASSED (100%) ===');

