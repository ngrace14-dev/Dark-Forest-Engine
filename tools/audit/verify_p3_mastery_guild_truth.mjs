/**
 * ============================================================================
 * Headless Verification Audit: P3 — 8-Bit Mastery & Trainers (75%/150 Cap,
 * True Master Travel, 151-200 Crucibles), Guild Contracts & Truth Vault
 * File: tools/audit/verify_p3_mastery_guild_truth.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import '../../src/systems/mastery_engine.js';
import '../../src/systems/guild_quests.js';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';

globalThis.window = globalThis;

console.log('================================================================================');
console.log('🎓⚔️👁️ VERIFYING P3: MASTERY CAP (150/200), GUILD BOARD & TRUTH VAULT');
console.log('================================================================================');

// 1. Verify Village Mastery Cap Gating vs True Master Seat Travel vs 151-200 Field Crucible
// Start at Oakhaven (id=1): Oakhaven is True Master of 'evasive_footwork_skirmish', NOT 'FOCUS' (True Master at Gloomhaven)
const oakLtm = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 11 }).localTacticalMap;
const tOpen = CommanderEngine.ForestOverworldEngine.openLocalTrainerModal();
assert.ok(tOpen.success && tOpen.modal.disciplines.length >= 6);

// Train FOCUS at Oakhaven until hitting Oakhaven's local village cap (< 150)
let focusRes;
for (let i = 0; i < 6; i++) {
    focusRes = CommanderEngine.ForestOverworldEngine.trainDisciplineAtCurrentVillage('FOCUS', 30);
    if (!focusRes.success) break;
}
assert.equal(focusRes.success, false);
assert.equal(focusRes.cappedByLocalVillageMastery, true, 'Oakhaven must cap FOCUS below 150 and direct player to Gloomhaven');
assert.equal(focusRes.trueMasterVillage.villageName, 'Gloomhaven');
console.log(`[1] Local Village Cap enforced for FOCUS at Oakhaven (capped at ${focusRes.villageCap}/200 -> True Master at ${focusRes.trueMasterVillage.villageName}).`);

// Train 'evasive_footwork_skirmish' at Oakhaven (True Master Seat) up to 150/200 (75% ceiling)
let footRes;
for (let i = 0; i < 6; i++) {
    footRes = CommanderEngine.ForestOverworldEngine.trainDisciplineAtCurrentVillage('evasive_footwork_skirmish', 30);
}
assert.equal(footRes.success, false);
assert.equal(footRes.cappedByTrueMasterLimit, true, 'Even True Master at Oakhaven cannot train beyond 150/200 (75%)');

// Field Crucible pushes 150 -> 165/200!
const crucRes = CommanderEngine.ForestOverworldEngine.applyFieldCrucibleBreakthrough('evasive_footwork_skirmish', 'Cascade Survival', 15);
assert.equal(crucRes.success, true);
assert.equal(crucRes.newPoints, 165);
assert.equal(crucRes.exceededTrueMasterCap, true);
console.log(`[2] True Master 75% Cap (150/200) & Field Crucible Breakthrough (150 -> ${crucRes.newPoints}/200) verified.`);

// 2. Adventurers Guild Board -> Execute Cascade Investigation -> Mints Fact Dossier -> Resolve in Truth Vault
const gOpen = CommanderEngine.ForestOverworldEngine.openLocalGuildBoardModal();
assert.ok(gOpen.success && gOpen.modal.openQuests.length >= 2, 'Guild Board must list Search & Recovery + Cascade Investigation');
const invQuest = gOpen.modal.openQuests.find(q => q.questType === 'CASCADE_INVESTIGATION');
const factsBefore = CommanderEngine.RealityEditorVault.facts.length;
const execGuild = CommanderEngine.ForestOverworldEngine.executeLocalGuildContract(invQuest.id);
assert.equal(execGuild.success, true);
assert.ok(CommanderEngine.RealityEditorVault.facts.length >= factsBefore + 1, 'Cascade Investigation must mint a 5-Property Fact Dossier into Truth Vault');
console.log(`[3] Guild Contract executed & minted Fact Dossier into Truth Vault (${CommanderEngine.RealityEditorVault.facts[0].title}).`);

// 3. Truth Vault Modal -> Resolve 5-Property Fact Dossier (LEAK / PUBLISH / ARCHIVE) + Mobile Parity
const tvOpen = MobileCommanderEngine.ForestOverworldEngine.openLocalTruthVaultModal();
assert.ok(tvOpen.success && tvOpen.modal.facts.length >= 1);
const topFactId = tvOpen.modal.facts[0].id;
const resFact = MobileCommanderEngine.ForestOverworldEngine.resolveLocalFactDossier(topFactId, 'LEAK');
assert.equal(resFact.success, true);
assert.equal(MobileCommanderEngine.ForestOverworldEngine.localTacticalMap.activeTruthVaultModal.facts.some(f => f.id === topFactId), false);
console.log(`[4] Truth Vault Editor of Reality verb (LEAK) resolved Fact Dossier & updated Mobile UI.`);
console.log('✅ ALL P3 MASTERY, GUILD CONTRACT BOARD & TRUTH VAULT CHECKS PASSED!');
