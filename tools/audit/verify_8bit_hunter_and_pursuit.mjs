/**
 * ============================================================================
 * Headless Verification Audit: 8-Bit Contract Hunter Stalk/Ambush & Guard Pursuit
 * File: tools/audit/verify_8bit_hunter_and_pursuit.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import '../../src/systems/career_board.js';
import '../../src/systems/contract_hunter.js';
import '../../src/systems/log_book.js';
import '../../src/systems/bounty_engine.js';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';

globalThis.window = globalThis;

console.log('================================================================================');
console.log('🗡️🚨 VERIFYING 8-BIT CONTRACT HUNTER AMBUSH & GUARD PURSUIT CORDON');
console.log('================================================================================');

// 1. Contract Hunter Lifecycle on 20x20 Grid (Spawn -> Stalk -> Objective Secured -> Ambush -> Defeat & Theft)
const openRes = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 11 });
const ltm = openRes.localTacticalMap;
const leadBlip = ltm.squadBlips[0];
const merchantNpc = ltm.villageActors.find(a => !a.isGuard && a.role === 'MERCHANT');

leadBlip.gx = merchantNpc.gx;
leadBlip.gy = Math.min(18, merchantNpc.gy + 1);
const questRes = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({ careerId: 'hunter' }, leadBlip.blipId);
assert.equal(questRes.interactionType, 'CAREER_QUEST_ACCEPTED');
const hunterUnit = ltm.enemyUnits.find(e => e.isContractHunter && e.alive);
assert.ok(hunterUnit, 'Accepting a Career Quest must spawn a stalking Contract Hunter on the 20x20 grid');
assert.equal(hunterUnit.hunterState, 'STALKING_AND_TRACKING');

// Step while in field: hunter stalks without ambushing
const hStart = { gx: hunterUnit.gx, gy: hunterUnit.gy };
CommanderEngine.ForestOverworldEngine.tickLocalRoutinesAndPatrols(4, 0);
assert.ok(hunterUnit.gx !== hStart.gx || hunterUnit.gy !== hStart.gy, 'Contract Hunter must stalk/track closer toward player');
assert.equal(ltm.pendingHunterAmbush || null, null, 'Contract Hunter must NOT ambush before objective is secured');
console.log(`[1] Contract Hunter [${hunterUnit.name}] spawned and stalked in STALKING_AND_TRACKING state.`);

// Secure objective -> Hunter flips to AMBUSH_READY and charges player
let relicCell = null;
for (let gy = 0; gy < 20 && !relicCell; gy++) {
    for (let gx = 0; gx < 20 && !relicCell; gx++) {
        if (ltm.grid[gy][gx]?.interiorLootCode && ltm.grid[gy][gx].interiorLootCode !== 'WANTED_POSTER') relicCell = { gx, gy };
    }
}
leadBlip.gx = relicCell.gx;
leadBlip.gy = relicCell.gy;
const objRes = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({}, leadBlip.blipId);
assert.equal(objRes.interactionType, 'QUEST_OBJECTIVE_SECURED');
assert.equal(hunterUnit.hunterState, 'AMBUSH_READY');

// Step until hunter reaches <= 1.8 tiles -> pendingHunterAmbush triggers!
CommanderEngine.ForestOverworldEngine.tickLocalRoutinesAndPatrols(24, 0);
assert.ok(ltm.pendingHunterAmbush, 'Ambush-Ready Contract Hunter must trigger pendingHunterAmbush on closing distance');
const defeatHunterRes = CommanderEngine.ForestOverworldEngine.resolveContractHunterAmbush({ forceOutcome: 'PLAYER_DEFEATED_HUNTER' }, leadBlip.blipId);
assert.equal(defeatHunterRes.outcome, 'PLAYER_DEFEATED_HUNTER_KEPT_CONTRACT');
assert.equal(hunterUnit.alive, false);
console.log('[2] Contract Hunter ambush triggered after objective acquisition & repelled cleanly.');

// 2. Redeem first quest cleanly, then accept a 2nd quest and test Hunter Theft Outcome
leadBlip.gx = merchantNpc.gx;
leadBlip.gy = Math.min(18, merchantNpc.gy + 1);
const redeem1 = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({}, leadBlip.blipId);
assert.equal(redeem1.interactionType, 'CAREER_QUEST_REDEEMED');

const q2 = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({ careerId: 'blacksmith' }, leadBlip.blipId);
assert.equal(q2.interactionType, 'CAREER_QUEST_ACCEPTED');
ltm.grid[14][15].interiorLootCode = 'ASH_TONGUE_RUNE';
leadBlip.gx = 15;
leadBlip.gy = 14;
const obj2 = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({}, leadBlip.blipId);
assert.equal(obj2.interactionType, 'QUEST_OBJECTIVE_SECURED');
CommanderEngine.ForestOverworldEngine.tickLocalRoutinesAndPatrols(24, 0);
const theftRes = CommanderEngine.ForestOverworldEngine.resolveContractHunterAmbush({ forceOutcome: 'HUNTER_KILLS_PLAYER' }, leadBlip.blipId);
assert.equal(theftRes.outcome, 'HUNTER_KILLED_PLAYER_AND_REDEEMED_CONTRACT');
assert.equal(q2.contract.status, 'STOLEN_AND_REDEEMED_BY_HUNTER');
console.log('[3] Contract Hunter theft & self-redemption verified on 20x20 grid.');

// 3. Guard Pursuit Cordon (Tier 2 >= 100 Heat -> Guard spots & closes -> pendingGuardIntercept -> Resist -> Tier 5 550+ Guild Bounty Hunter)
const guard = ltm.villageActors.find(a => a.isGuard);
guard.gx = 8;
guard.gy = 8;
leadBlip.gx = 10;
leadBlip.gy = 8;
guard.facing = 'RIGHT';
leadBlip.stealthActive = false;

const crime = CommanderEngine.ForestOverworldEngine.commitLocalCrime('HEIST_VAULT', 160, leadBlip.blipId);
assert.equal(crime.spotted, true);
assert.equal(crime.pursuitTier.id, 'DETENTION_CORDON');

// Step patrols -> Guard pursues toward player and sets pendingGuardIntercept
CommanderEngine.ForestOverworldEngine.tickLocalRoutinesAndPatrols(4, 0);
assert.ok(ltm.pendingGuardIntercept, 'Alerted Tier 2 guard closing to <= 1.5 tiles must trigger pendingGuardIntercept');
assert.equal(ltm.pendingGuardIntercept.pursuitTier, 'DETENTION_CORDON');
console.log(`[4] Bailiff Guard Detention Cordon triggered (${ltm.pendingGuardIntercept.guardName}).`);

// Resist arrest -> Heat escalates; raise to 550+ to trigger Tier 5 Guild Bounty Hunter spawn
const resistRes = CommanderEngine.ForestOverworldEngine.resolveGuardIntercept('RESIST_ESCAPE', leadBlip.blipId);
assert.equal(resistRes.choice, 'RESIST_ESCAPE');
assert.ok(resistRes.currentHeat >= 270);

leadBlip.gx = Math.min(18, guard.gx + 1);
leadBlip.gy = guard.gy;
guard.facing = 'RIGHT';
CommanderEngine.ForestOverworldEngine.commitLocalCrime('ASSAULT_BAILIFF', 300, leadBlip.blipId);
CommanderEngine.ForestOverworldEngine.tickLocalRoutinesAndPatrols(2, 0);
const guildHunter = ltm.enemyUnits.find(e => e.isGuildBountyHunter && e.alive);
assert.ok(guildHunter, '550+ Heat (Tier 5) must spawn a live Guild Bounty Hunter on the 20x20 grid');
console.log(`[5] Tier 5 Open Adventurers Guild Bounty Hunter spawned on grid: ${guildHunter.name}.`);

// Settle fine clears pursuit cleanly
ltm.pendingGuardIntercept = { guardName: guard.name, jurisdiction: ltm.enemyFaction };
const fineRes = MobileCommanderEngine.ForestOverworldEngine.resolveGuardIntercept('PAY_FINE', leadBlip.blipId);
assert.equal(fineRes.choice, 'PAY_FINE');
assert.equal(MobileCommanderEngine.ForestOverworldEngine.getGridHudSummary().heat, 0);
console.log('[6] Fine settlement & Mobile parity verified.');
console.log('✅ ALL 8-BIT CONTRACT HUNTER & GUARD PURSUIT CHECKS PASSED!');

