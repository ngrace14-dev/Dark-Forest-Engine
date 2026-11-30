import assert from 'node:assert/strict';
import {
    SovereignCrimeAndBountyEngine,
    INFAMY_HEAT_THRESHOLD,
    OPEN_GUILD_BOUNTY_HEAT_THRESHOLD
} from '../../src/systems/bounty_engine.js';

console.log('=== [VERIFY] GTA 6 GUARD PURSUIT, UNIVERSAL ACTOR PARITY BOUNTIES, WANTED POSTERS, SCRIBE SUNSET AUDIT & OUTFIT CONCESSION ===');

const bountyEngine = new SovereignCrimeAndBountyEngine();

// 1. Visual Wanted Posters & Tearing Down Notices Under Heat 400 (-10 Heat)
const crime1 = bountyEngine.recordCrimeAndRaiseHeat({
    jurisdictionId: 'House Grim',
    actorId: 'player_1',
    actorName: 'Rowan',
    isPlayer: true,
    crimeType: 'FORGE_THEFT',
    heatAdded: 50
});
assert.equal(crime1.ok, true);
assert.equal(crime1.record.currentHeat, 50);
assert.equal(crime1.visualWantedPostersInVillage, 5);

const tear1 = bountyEngine.tearDownWantedPoster('House Grim', 'player_1');
assert.equal(tear1.ok, true);
assert.equal(tear1.heatReduced, 10);
assert.equal(tear1.currentHeat, 40);
assert.equal(tear1.remainingPostersOnWalls, 4);

// 2. Nightly Scribe Sunset Audit Rule A:
// If ALL posters are torn down (0 left), Scribe restores the full logged amount (5) and Heat recovers to the checkpoint (50)
bountyEngine.tearDownWantedPoster('House Grim', 'player_1');
bountyEngine.tearDownWantedPoster('House Grim', 'player_1');
bountyEngine.tearDownWantedPoster('House Grim', 'player_1');
bountyEngine.tearDownWantedPoster('House Grim', 'player_1');

const auditAllTorn = bountyEngine.performSunsetScribeAudit('House Grim', 'player_1');
assert.equal(auditAllTorn.ok, true);
assert.equal(auditAllTorn.auditOutcome, 'ALL_TORN_DOWN_FULL_LOGGED_QUOTA_RESTORED');
assert.equal(auditAllTorn.replenishedPostersCount, 5);
assert.equal(auditAllTorn.recoveredHeat, 50);

// 3. Nightly Scribe Sunset Audit Rule B:
// If at sunset there are FEWER posters to count (but > 0, e.g. 3 left out of 5), Scribe only replenishes to 3
bountyEngine.tearDownWantedPoster('House Grim', 'player_1');
bountyEngine.tearDownWantedPoster('House Grim', 'player_1');

const auditPartial = bountyEngine.performSunsetScribeAudit('House Grim', 'player_1');
assert.equal(auditPartial.ok, true);
assert.equal(auditPartial.auditOutcome, 'PARTIAL_TEARDOWN_CHECKPOINT_RATCHETED_DOWN');
assert.equal(auditPartial.replenishedPostersCount, 3);
assert.equal(auditPartial.checkpointHeat, 30);
console.log('[1] Wanted Posters, -10 Heat Tear-Downs & Nightly Scribe Sunset Audit (All Torn vs. Partial Ratchet) Verified.');

// 4. Heat >= 400 (4-Star Infamy): Tearing Down Posters Does NOT Slow Identification or Lower Heat
bountyEngine.recordCrimeAndRaiseHeat({
    jurisdictionId: 'House Grim',
    actorId: 'player_1',
    actorName: 'Rowan',
    isPlayer: true,
    crimeType: 'HIGH_TREASON',
    heatAdded: 390
});

const blockedTearDown = bountyEngine.tearDownWantedPoster('House Grim', 'player_1');
assert.equal(blockedTearDown.ok, false);
assert.equal(blockedTearDown.blockedByInfamyThreshold, true);
assert.equal(blockedTearDown.heatReduced, 0);
console.log(`[2] 4-Star Infamy Cap (Heat >= ${INFAMY_HEAT_THRESHOLD}) Blocking Poster Tear-Downs Verified.`);

// 5. ONE Special Outfit-Change Concession (GTA 6 Style)
const outfitRes1 = bountyEngine.useSpecialOutfitChangeConcession('House Grim', 'player_1', 'SMUGGLER_OILSKIN_COAT');
assert.equal(outfitRes1.ok, true);
assert.equal(outfitRes1.currentHeat, 0);
assert.equal(outfitRes1.specialOutfitConcessionRemaining, 0);

bountyEngine.recordCrimeAndRaiseHeat({
    jurisdictionId: 'House Grim',
    actorId: 'player_1',
    actorName: 'Rowan',
    isPlayer: true,
    crimeType: 'ASSAULT_ON_BAILIFF',
    heatAdded: 150
});
const outfitRes2 = bountyEngine.useSpecialOutfitChangeConcession('House Grim', 'player_1', 'NOBLE_VELVET_DOUBLET');
assert.equal(outfitRes2.ok, false);
assert.equal(outfitRes2.concessionExhausted, true);
console.log('[3] ONE Special GTA 6–Style Outfit Change Concession (Single-Use Enforcement) Verified.');

// 6. Universal Actor Parity & Tier 5 Open Adventurers Guild Bounty Contract (Player & Random NPC)
const playerTier5 = bountyEngine.recordCrimeAndRaiseHeat({
    jurisdictionId: 'House Grim',
    actorId: 'player_1',
    actorName: 'Rowan',
    isPlayer: true,
    crimeType: 'SOVEREIGN_HERESY',
    heatAdded: 450
});
assert.ok(playerTier5.openGuildContract);
assert.equal(playerTier5.openGuildContract.targetActorId, 'player_1');

const randomNpcTier5 = bountyEngine.recordCrimeAndRaiseHeat({
    jurisdictionId: 'House Dusken',
    actorId: 'npc_random_mercenary_77',
    actorName: 'Garrick the Rogue Factor',
    isPlayer: false,
    crimeType: 'NOBLE_ASSASSINATION',
    heatAdded: 600
});
assert.ok(randomNpcTier5.openGuildContract);
assert.equal(randomNpcTier5.openGuildContract.targetActorId, 'npc_random_mercenary_77');
assert.equal(randomNpcTier5.openGuildContract.targetIsPlayer, false);
assert.equal(randomNpcTier5.openGuildContract.status, 'OPEN_FOR_ANY_HUNTER');
console.log(`[4] Universal Actor Parity & Tier 5 (Heat >= ${OPEN_GUILD_BOUNTY_HEAT_THRESHOLD}) Open Adventurers Guild Contracts (Player & Random NPC) Verified.`);
console.log('=== ALL GTA 6 GUARD PURSUIT, POSTER AUDIT, OUTFIT CONCESSION & ACTOR PARITY BOUNTY CHECKS PASSED (100%) ===');
