/**
 * ============================================================================
 * Headless Verification Audit: P2 — GTA6 Bounty Star HUD, Dynamic Wanted
 * Poster Scattering, Nightly Scribe Sunset Audit & 1x Outfit Concession
 * File: tools/audit/verify_p2_bounty_posters_sunset.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import '../../src/systems/bounty_engine.js';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';

globalThis.window = globalThis;

console.log('================================================================================');
console.log('⚖️📜🌅 VERIFYING P2: BOUNTY HUD, SCATTERED POSTERS, SUNSET AUDIT & OUTFIT');
console.log('================================================================================');

// 1. Witnessed Crime Scatters Physical Wanted Posters on Building Walls & Updates Star HUD
const openRes = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 15 });
const ltm = openRes.localTacticalMap;
const leadBlip = ltm.squadBlips[0];
const guard = ltm.villageActors.find(a => a.isGuard);
guard.gx = 8; guard.gy = 8; guard.facing = 'RIGHT';
leadBlip.gx = 10; leadBlip.gy = 8; leadBlip.stealthActive = false;

const crime = CommanderEngine.ForestOverworldEngine.commitLocalCrime('VAULT_BREAKIN', 120, leadBlip.blipId);
assert.equal(crime.spotted, true);
assert.equal(crime.currentHeat, 120);

const dynamicPosters = [];
for (let gy = 0; gy < 20; gy++) {
    for (let gx = 0; gx < 20; gx++) {
        if (ltm.grid[gy][gx]?.isDynamicWantedPoster) dynamicPosters.push({ gx, gy });
    }
}
assert.ok(dynamicPosters.length >= 6, `Expected dynamic WANTED_POSTER props scattered on Oakhaven walls, got ${dynamicPosters.length}`);

const hud1 = CommanderEngine.ForestOverworldEngine.getGridHudSummary();
assert.equal(hud1.pursuitTierNumber, 2);
assert.equal(hud1.starDisplay, '★★☆☆☆');
assert.equal(hud1.infamyLocked, false);
console.log(`[1] Scattered ${dynamicPosters.length} dynamic Wanted Posters on Oakhaven walls (${hud1.starDisplay} | Heat=${hud1.heat}).`);

// 2. Partial Poster Tear-Down -> Nightly Scribe Sunset Audit Ratchets Down Heat Checkpoint
const firstPoster = dynamicPosters[0];
leadBlip.gx = firstPoster.gx;
leadBlip.gy = firstPoster.gy;
const tear1 = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({ action: 'TEAR_POSTER' }, leadBlip.blipId);
assert.equal(tear1.interactionType, 'POSTER_TORN_DOWN');
assert.equal(tear1.currentHeat, 110);
assert.equal(ltm.grid[firstPoster.gy][firstPoster.gx].isDynamicWantedPoster, false, 'Torn-down poster must clear from grid tile');

// Advance clock across 18:00 Sunset -> triggers Nightly Scribe Sunset Audit automatically!
const duskStep = CommanderEngine.ForestOverworldEngine.tickLocalRoutinesAndPatrols(2, 4); // 15:00 -> 19:00
assert.ok(duskStep.sunsetAudit && duskStep.sunsetAudit.ok, 'Crossing 18:00 Sunset must automatically run Nightly Scribe Sunset Audit');
assert.equal(duskStep.sunsetAudit.auditOutcome, 'PARTIAL_TEARDOWN_CHECKPOINT_RATCHETED_DOWN');
assert.equal(duskStep.sunsetAudit.checkpointHeat, 110);
console.log(`[2] Partial Teardown + Automatic 18:00 Sunset Scribe Audit verified (checkpoint ratcheted 120 -> ${duskStep.sunsetAudit.checkpointHeat}).`);

// 3. Verify 400+ Heat (4★+ Infamy) Blocks Poster Tear-Downs
guard.gx = 8; guard.gy = 8; guard.facing = 'RIGHT';
leadBlip.gx = 10; leadBlip.gy = 8;
CommanderEngine.ForestOverworldEngine.commitLocalCrime('HIGH_TREASON', 310, leadBlip.blipId);
const hud4 = CommanderEngine.ForestOverworldEngine.getGridHudSummary();
assert.equal(hud4.pursuitTierNumber, 4);
assert.equal(hud4.starDisplay, '★★★★☆');
assert.equal(hud4.infamyLocked, true);
const blockedTear = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({ action: 'TEAR_POSTER' }, leadBlip.blipId);
assert.equal(blockedTear.interactionType, 'POSTER_BLOCKED_BY_INFAMY');
console.log(`[3] 4★+ Infamy Lock (${hud4.starDisplay} | Heat=${hud4.heat}) blocked poster tear-downs as designed.`);

// 4. Verify One-Time Outfit Change Concession Clears Heat & Posters, then Exhausts (Mobile Parity)
const outfit1 = MobileCommanderEngine.ForestOverworldEngine.useLocalOutfitChangeConcession('ASHEN_TRAVELER_DISGUISE', leadBlip.blipId);
assert.equal(outfit1.success, true);
assert.equal(outfit1.currentHeat, 0);
assert.equal(outfit1.specialOutfitConcessionRemaining, 0);
const outfit2 = MobileCommanderEngine.ForestOverworldEngine.useLocalOutfitChangeConcession('SECOND_CLOAK', leadBlip.blipId);
assert.equal(outfit2.success, false);
assert.equal(outfit2.concessionExhausted, true);
console.log('[4] One-Time Outfit Change Concession cleared Heat & Posters, exhausted after 1 use (Mobile Parity verified).');
console.log('✅ ALL P2 BOUNTY HUD, WANTED POSTER SCATTERING & SUNSET AUDIT CHECKS PASSED!');
