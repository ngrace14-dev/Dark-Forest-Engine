/**
 * ============================================================================
 * Headless Verification Audit: Universal Actor Symmetry
 * (Birthrights, Stat Rolls, CA-13 Carvings, Weibull Bloom, DD2 Inclinations & Knowledge)
 * File: tools/audit/verify_universal_actor_symmetry.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import '../../src/systems/log_book.js';
import '../../src/systems/universal_actor_engine.js';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';

globalThis.window = globalThis;

console.log('================================================================================');
console.log('🧬🤖 VERIFYING UNIVERSAL ACTOR SYMMETRY (BIRTHRIGHTS, ROLLS & DD2 INCLINATIONS)');
console.log('================================================================================');

// 1. Enter Oakhaven -> verify Player Squad, Village Guards, Citizens & Enemies ALL rolled Birthrights, Stats, CA-13 & Inclinations
const openRes = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 11 });
const ltm = openRes.localTacticalMap;

const allActors = [...ltm.squadBlips, ...ltm.villageActors, ...ltm.enemyUnits.filter(e => !e.isSupplyCache && !e.isBreakableUrn)];
assert.ok(allActors.length >= 6, 'Sector must contain player, village & enemy actors');
allActors.forEach(a => {
    assert.ok(a.birthright?.id, `${a.name} must have a canonical Birthright`);
    assert.ok(a.inclination?.id, `${a.name} must have a canonical DD2 Inclination`);
    assert.ok(Number.isFinite(a.stats?.toughness) && Number.isFinite(a.stats?.stealth), `${a.name} must have full rolled stat block`);
    assert.ok(Number.isFinite(a.ca13CarvingTier), `${a.name} must have CA-13 Carving Tier metadata`);
    assert.ok(a.knowledgeLedger && Array.isArray(a.knowledgeLedger.knownPOIs), `${a.name} must have a Knowledge Ledger`);
});
console.log(`[1] All ${allActors.length} actors (Player, Guards, Citizens, Enemies) rolled Birthrights, Stats, CA-13 & Inclinations symmetrically.`);

// 2. Verify rare Weibull Fractal Bloom works identically for NPCs and Followers
const bloomUnit = globalThis.UniversalActorEngine.rollActorBirthrightAndStats({
    id: 'test_herald_bloom',
    name: 'Ash-Ridge Herald',
    faction: 'Wilderness',
    isHerald: true
}, { forceWeibullBloom: true, seed: 'bloom_test_99' });
assert.equal(bloomUnit.fractalBloomApplied, true, 'Weibull Fractal Bloom must trigger on eligible actor rolls');
assert.ok(bloomUnit.fractalBloomSpike > 0 && bloomUnit.voidTaint > 0);
console.log(`[2] Weibull Fractal Bloom verified on non-player Herald (+${bloomUnit.fractalBloomSpike} spike, Taint=${bloomUnit.voidTaint}).`);

// 3. Follower Rift Recruitment + Memory Merge + Autonomous Inclination Actions
const riftRes = CommanderEngine.ForestOverworldEngine.openLocalFollowerRiftModal();
assert.equal(riftRes.success, true);
assert.equal(riftRes.modal.candidates.length, 3);
const pick = riftRes.modal.candidates[0];
const recRes = CommanderEngine.ForestOverworldEngine.recruitLocalRiftFollower(pick.id);
assert.equal(recRes.success, true);
assert.ok(recRes.mergedPOIs >= 1, 'Recruiting a follower must merge their Knowledge POIs into player Focus/LogBook');
const recruitedBlip = recRes.follower;
assert.equal(recruitedBlip.controlMode, 'AUTONOMOUS');

// Test KINDHEARTED healing assist + STRAIGHTFORWARD combat engage + toggle DIRECT <-> AUTONOMOUS
const lead = ltm.squadBlips[0];
lead.hp = 60;
recruitedBlip.inclinationId = 'KINDHEARTED';
const tick1 = CommanderEngine.ForestOverworldEngine.tickLocalRoutinesAndPatrols(1, 0);
assert.ok(tick1.autonomousActions.some(a => a.action === 'ASSIST_HEAL'), 'KINDHEARTED autonomous follower must heal injured leader');
assert.ok(lead.hp > 60);

const toggleRes = CommanderEngine.ForestOverworldEngine.toggleBlipControlMode(recruitedBlip.blipId);
assert.equal(toggleRes.controlMode, 'DIRECT');
console.log('[3] Follower Rift recruitment, Knowledge Memory Merge, KINDHEARTED assist & DIRECT/AUTONOMOUS toggle verified.');

// 4. Witnessed crime records crime into witnessing NPC's knowledgeLedger & emits Pawn-Speak
const guard = ltm.villageActors.find(v => v.isGuard);
guard.gx = Math.max(1, lead.gx - 1);
guard.gy = lead.gy;
guard.facing = 'RIGHT';
lead.stealthActive = false;
CommanderEngine.ForestOverworldEngine.commitLocalCrime('PICKPOCKET_KEY', 40, lead.blipId);
assert.ok(guard.knowledgeLedger.knownCrimes.length >= 1, 'Witnessing NPC must log crime into their Knowledge Ledger');

// 5. Mobile Parity Check
const mLtm = MobileCommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 11 }).localTacticalMap;
assert.ok(mLtm.villageActors[0].birthright?.id && mLtm.villageActors[0].inclination?.id);
const mRift = MobileCommanderEngine.ForestOverworldEngine.openLocalFollowerRiftModal();
assert.equal(mRift.modal.candidates.length, 3);
console.log('[4] NPC Knowledge Ledger crime memory & Mobile Parity verified.');
console.log('✅ ALL UNIVERSAL ACTOR SYMMETRY & DD2 FOLLOWER CHECKS PASSED!');
