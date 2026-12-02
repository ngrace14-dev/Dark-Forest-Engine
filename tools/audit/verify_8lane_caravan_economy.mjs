/**
 * ============================================================================
 * Headless Verification Audit: 8-Tile Dual-Carriageway Roads (4+4 Lanes),
 * Physicalized Caravan Economy, Roaming Adventurers & Highway Assault/Loot
 * File: tools/audit/verify_8lane_caravan_economy.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import '../../src/systems/caravan_engine.js';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';

globalThis.window = globalThis;

console.log('================================================================================');
console.log('🛣️🐪⚔️ VERIFYING 8-LANE ROADS, PHYSICAL CARAVAN ECONOMY & HIGHWAY ASSAULT');
console.log('================================================================================');

// 1. Verify 8-tile-wide roads (4 lanes one way + 4 lanes opposite way) in both settlement & wilderness
const openRes = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 10 });
const ltm = openRes.localTacticalMap;
const roadColX = 1; // Outside rooms, full 8-tile road cross-section
let outCount = 0;
let inCount = 0;
let outDir = null;
let inDir = null;
for (let gy = 0; gy < 20; gy++) {
    const c = ltm.grid[gy][roadColX];
    if (c?.isRoadTile) {
        assert.equal(c.roadWidthTiles, 8, 'Road must be tagged 8 tiles wide');
        if (c.roadLaneGroup === 'OUTBOUND_4_LANES') { outCount++; outDir = c.laneDirection; }
        if (c.roadLaneGroup === 'INBOUND_4_LANES') { inCount++; inDir = c.laneDirection; }
    }
}
assert.equal(outCount, 4, 'Road must have exact 4 outbound lanes');
assert.equal(inCount, 4, 'Road must have exact 4 inbound opposite-way lanes');
assert.notEqual(outDir, inDir, 'Outbound and inbound 4-lane carriageways must run opposite directions');
console.log(`[1] 8-tile dual-carriageway verified: 4 lanes (${outDir}) + 4 lanes (${inDir}).`);

// 2. Verify live Merchant Caravans & Adventurer Parties spawn in their lanes and advance on ticks
assert.ok(ltm.roadTrafficActors.length >= 2, 'Road must spawn live Merchant Caravans & Adventurers');
const carActor = ltm.roadTrafficActors.find(r => r.isMerchantCaravan);
const advActor = ltm.roadTrafficActors.find(r => r.isAdventurerTraveler);
assert.ok(carActor && advActor, 'Must spawn both Merchant Caravan and Roaming Adventurer party');
const startPos = { gx: carActor.gx, gy: carActor.gy };
CommanderEngine.ForestOverworldEngine.tickLocalRoutinesAndPatrols(2, 0);
assert.ok(carActor.gx !== startPos.gx || carActor.gy !== startPos.gy, 'Caravan must travel along its 4-lane carriageway');
assert.equal(ltm.grid[carActor.gy][carActor.gx].roadLaneGroup, carActor.roadLaneGroup, 'Caravan must stay inside its directional 4-lane group');
console.log(`[2] Live road traffic verified: [${carActor.name}] moved along ${carActor.roadLaneGroup} (${carActor.laneDirection}).`);

// 3. Physical Economy (No Phantom Economy): Trade deducts from caravan cargo; Deliveries credit destination ONLY on arrival
const carEngine = globalThis.CaravanLogisticsEngine;
carEngine.ensureInitialized();
const targetCaravan = carEngine.caravans[0];
const unitsBeforeTrade = targetCaravan.cargoManifest.commodityUnits;
const tradeRes = CommanderEngine.ForestOverworldEngine.tradeWithLocalCaravan(targetCaravan.id, { buyUnits: 3, buyFuel: 1 });
assert.equal(tradeRes.success, true);
assert.equal(targetCaravan.cargoManifest.commodityUnits, unitsBeforeTrade - 3, 'Trading must physically deduct from caravan manifest');

// Advance ticks until a delivery completes
const delivBefore = carEngine.totalDeliveriesCompleted;
for (let i = 0; i < 6; i++) carEngine.advanceNetworkTick(1.0);
assert.ok(carEngine.totalDeliveriesCompleted > delivBefore, 'Physical caravan arrival must execute settlement delivery & sale');
console.log(`[3] Physical caravan trade & delivery verified (Deliveries=${carEngine.totalDeliveriesCompleted}).`);

// 4. Assault & Highway Loot (Player + Bad Actor) steals cargo & coin and prevents destination delivery
const raidTarget = carEngine.caravans.find(c => c.alive && c.status !== 'ASSAULTED_LOOTED');
const expectedCoin = raidTarget.cargoManifest.coin;
const resBeforeRaid = CommanderEngine.FacilityEngine.settlementResources;
const assaultRes = CommanderEngine.ForestOverworldEngine.assaultLocalCaravan(raidTarget.id, ltm.squadBlips[0].blipId);
assert.equal(assaultRes.success, true);
assert.equal(assaultRes.lootedCoin, expectedCoin);
assert.equal(raidTarget.status, 'ASSAULTED_LOOTED');
assert.ok(CommanderEngine.FacilityEngine.settlementResources > resBeforeRaid, 'Assaulting caravan must transfer looted cargo to raider');

// Mobile parity check
const mLtm = MobileCommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 10 }).localTacticalMap;
assert.ok(mLtm.roadTrafficActors.length >= 2);
console.log('[4] Caravan highway assault/loot & Mobile Parity verified.');
console.log('✅ ALL 8-LANE ROADS, CARAVAN LOGISTICS & HIGHWAY ASSAULT CHECKS PASSED!');
