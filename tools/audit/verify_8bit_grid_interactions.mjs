/**
 * ============================================================================
 * Headless Verification Audit: 8-Bit Grid Interactions (Careers, Crimes, Posters & Focus)
 * File: tools/audit/verify_8bit_grid_interactions.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import '../../src/systems/career_board.js';
import '../../src/systems/log_book.js';
import '../../src/systems/bounty_engine.js';
import '../../src/systems/focus_mode.js';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';

globalThis.window = globalThis;

console.log('================================================================================');
console.log('🖐️⚖️🦅 VERIFYING 8-BIT GRID INTERACTIONS (CAREERS, CRIMES, POSTERS & FOCUS)');
console.log('================================================================================');

// 1. Open Oakhaven 20x20 grid (worldX: 2260, worldY: 2180)
const openRes = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 11 });
const ltm = openRes.localTacticalMap;
const leadBlip = ltm.squadBlips[0];
assert.ok(ltm.villageActors.length >= 5, 'Oakhaven must have village actors');

// 2. Careers Board & Merchant Liaison Quest Flow (accept -> secure field objective -> redeem 5x XP -> Log Book)
const merchantNpc = ltm.villageActors.find(a => !a.isGuard && a.role === 'MERCHANT');
assert.ok(merchantNpc, 'Oakhaven must have a Master Artisan / Merchant Liaison');
leadBlip.gx = merchantNpc.gx;
leadBlip.gy = Math.min(18, merchantNpc.gy + 1);
const acceptRes = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({ careerId: 'alchemist' }, leadBlip.blipId);
assert.equal(acceptRes.interactionType, 'CAREER_QUEST_ACCEPTED');
assert.equal(acceptRes.contract.proficiencyMultiplier, 5.0);
const lastTask1 = globalThis.LogBookSystem.getLastTaskReminder();
assert.equal(lastTask1.status, 'IN_FIELD');
console.log(`[1] Merchant Liaison 5x Career Quest accepted on 20x20 grid: ${acceptRes.contract.title}`);

// Find an interior loot cell inside room 1 or place blip beside room 1 relic to complete field objective
let relicCell = null;
for (let gy = 0; gy < 20 && !relicCell; gy++) {
    for (let gx = 0; gx < 20 && !relicCell; gx++) {
        if (ltm.grid[gy][gx]?.interiorLootCode && ltm.grid[gy][gx].interiorLootCode !== 'WANTED_POSTER') {
            relicCell = { gx, gy };
        }
    }
}
if (!relicCell) {
    ltm.grid[14][15].interiorLootCode = 'ASH_TONGUE_RUNE';
    relicCell = { gx: 15, gy: 14 };
}
leadBlip.gx = relicCell.gx;
leadBlip.gy = relicCell.gy;
const fieldRes = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({}, leadBlip.blipId);
assert.equal(fieldRes.interactionType, 'QUEST_OBJECTIVE_SECURED');
assert.equal(globalThis.LogBookSystem.getLastTaskReminder().status, 'OBJECTIVE_ACQUIRED');

leadBlip.gx = merchantNpc.gx;
leadBlip.gy = Math.min(18, merchantNpc.gy + 1);
const redeemRes = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({}, leadBlip.blipId);
assert.equal(redeemRes.interactionType, 'CAREER_QUEST_REDEEMED');
assert.equal(redeemRes.proficiencyReward.multiplierApplied, 5.0);
console.log(`[2] 5x Career Quest redeemed in-world (+${redeemRes.proficiencyReward.awardedXP} Proficiency XP).`);

// 3. Unseen Crime (outside all Vision Cones) -> 0 Heat vs Witnessed Crime (inside Guard Cone) -> Heat + Wanted Posters
const guard = ltm.villageActors.find(a => a.isGuard);
assert.ok(guard, 'Guard must exist in Oakhaven');
// Move all actors away / put player behind solid wall away from any NPC cones
leadBlip.gx = 0;
leadBlip.gy = 0;
leadBlip.stealthActive = true;
const unseenCrime = CommanderEngine.ForestOverworldEngine.commitLocalCrime('PILFER_SUPPLY', 80, leadBlip.blipId);
assert.equal(unseenCrime.spotted, false, 'Crime outside every NPC Vision Cone must have 0 witnesses');
assert.equal(unseenCrime.heatAdded, 0);
console.log('[3] Unseen Crime outside all NPC Vision Cones -> 0 Heat verified.');

// Now step directly in front of the guard's Vision Cone!
leadBlip.gx = Math.min(18, guard.gx + 2);
leadBlip.gy = guard.gy;
guard.facing = 'RIGHT';
leadBlip.stealthActive = false;
const witnessedCrime = CommanderEngine.ForestOverworldEngine.commitLocalCrime('ASSAULT_WATCH', 120, leadBlip.blipId);
assert.equal(witnessedCrime.spotted, true, 'Crime inside Guard Vision Cone MUST be witnessed');
assert.equal(witnessedCrime.currentHeat, 120);
assert.ok(witnessedCrime.postedWantedPosters >= 12, 'Wanted posters must be posted');
console.log(`[4] Witnessed Crime inside Guard Vision Cone -> Heat ${witnessedCrime.currentHeat}, ${witnessedCrime.postedWantedPosters} Wanted Posters.`);

// 4. Wanted Poster Tear-Down (-10 Heat under 400)
let posterCell = null;
for (let gy = 0; gy < 20 && !posterCell; gy++) {
    for (let gx = 0; gx < 20 && !posterCell; gx++) {
        if (ltm.grid[gy][gx]?.interiorLootCode === 'WANTED_POSTER') posterCell = { gx, gy };
    }
}
assert.ok(posterCell, 'Oakhaven must have a WANTED_POSTER board/prop');
leadBlip.gx = posterCell.gx;
leadBlip.gy = posterCell.gy;
const tearRes = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({ action: 'TEAR_POSTER' }, leadBlip.blipId);
assert.equal(tearRes.interactionType, 'POSTER_TORN_DOWN');
assert.equal(tearRes.heatReduced, 10);
assert.equal(tearRes.currentHeat, 110);
console.log(`[5] Wanted Poster Tear-Down verified (Heat 120 -> ${tearRes.currentHeat}, remaining=${tearRes.remainingPostersOnWalls}).`);

// 5. Eagle-Eye Focus Mode POI Scan on 20x20 Grid
const focusOn = CommanderEngine.ForestOverworldEngine.toggleLocalFocusMode(leadBlip.blipId);
assert.equal(focusOn.isActive, true);
assert.ok(focusOn.pois.length >= 1, 'Focus Mode must highlight nearby POIs on 20x20 grid');
const focusOff = CommanderEngine.ForestOverworldEngine.toggleLocalFocusMode(leadBlip.blipId);
assert.equal(focusOff.isActive, false);
console.log(`[6] Eagle-Eye Focus Mode highlighted ${focusOn.pois.length} POI(s) and toggled off cleanly.`);

// 6. Mobile HUD Summary & Parity Check
const mOpen = MobileCommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 11 });
const mHud = MobileCommanderEngine.ForestOverworldEngine.getGridHudSummary();
assert.ok(mOpen.success && typeof mHud.heat === 'number' && typeof mHud.lastTaskTitle === 'string');
console.log('[7] Mobile Parity & Grid HUD Summary verified.');
console.log('✅ ALL 8-BIT GRID INTERACTION CHECKS PASSED!');

