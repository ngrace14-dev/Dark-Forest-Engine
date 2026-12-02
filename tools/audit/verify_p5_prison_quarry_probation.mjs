/**
 * ============================================================================
 * Headless Verification Audit: P5 — 4★+ Probationary Guard Supervision &
 * House Terminus Subterranean Prison Quarry (Labor, Cot & Lockpick Escape)
 * File: tools/audit/verify_p5_prison_quarry_probation.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import '../../src/systems/bounty_engine.js';
import '../../src/systems/prison_quarry.js';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';

globalThis.window = globalThis;

console.log('================================================================================');
console.log('⛓️⛏️👮 VERIFYING P5: 4★+ PROBATIONARY CORDON & TERMINUS PRISON QUARRY');
console.log('================================================================================');

const bounty = globalThis.SovereignCrimeAndBountyEngine;
bounty.recordCrimeAndRaiseHeat({ jurisdictionId: 'House Oakheart', actorId: 'player', heatAdded: 420 });
const enf = bounty.getJurisdictionEnforcementState('House Oakheart', 'player');
assert.equal(enf.isProbationarySupervision, true);
assert.equal(enf.supervisingGuardCount, 2);

const openRes = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 11 });
const ltm = openRes.localTacticalMap;
assert.ok(ltm.probationMode?.active, '4★+ inactive village entry must activate probationMode');
assert.equal(ltm.probationMode.supervisingGuardIds.length, 2, 'Exactly 2 guards must be assigned SUPERVISE_AND_FOLLOW');
const supGuards = ltm.villageActors.filter(g => g.pursuitMode === 'SUPERVISE_AND_FOLLOW');
assert.equal(supGuards.length, 2);

const leadBlip = ltm.squadBlips[0];
const gBefore = { gx: supGuards[0].gx, gy: supGuards[0].gy };
CommanderEngine.ForestOverworldEngine.tickLocalRoutinesAndPatrols(3, 0);
assert.equal(ltm.pendingGuardIntercept || null, null, 'Peaceful probationary player must NOT be arrested while wandering');
assert.ok(supGuards[0].gx !== gBefore.gx || supGuards[0].gy !== gBefore.gy, 'Supervising guard must follow/shadow player');
console.log('[1] 4★+ Probationary Cordon verified: 2 SUPERVISE_AND_FOLLOW guards shadowing peacefully.');

supGuards[0].gx = Math.max(1, leadBlip.gx - 1);
supGuards[0].gy = leadBlip.gy;
supGuards[0].facing = 'RIGHT';
leadBlip.stealthActive = false;
const remandCrime = CommanderEngine.ForestOverworldEngine.commitLocalCrime('ASSAULT_WATCH', 100, leadBlip.blipId);
assert.equal(remandCrime.remandToTerminusQuarry, true);
const quarry = CommanderEngine.ForestOverworldEngine.localTacticalMap;
assert.equal(quarry.isPrisonQuarry, true, 'Supervised crime must remand player into House Terminus Prison Quarry');
assert.ok(quarry.prisonState.sentenceHoursRemaining >= 8);
console.log(`[2] Remanded to [${quarry.sectorName}] | Sentence: ${quarry.prisonState.sentenceHoursRemaining}h.`);

const qBlip = quarry.squadBlips[0];
assert.equal(quarry.grid[7][11].tileType, 'QUARRY_ROCK_PILE');
qBlip.gx = 10;
qBlip.gy = 7;
qBlip.facing = 'RIGHT';
const hrsBefore = quarry.prisonState.sentenceHoursRemaining;
CommanderEngine.ForestOverworldEngine.startLocalHarvest(11, 7, qBlip.blipId);
CommanderEngine.ForestOverworldEngine.tickLocalRoutinesAndPatrols(4, 0);
assert.ok(quarry.prisonState.sentenceHoursRemaining < hrsBefore, 'Quarry rock labor must shave sentence hours');
console.log(`[3] Quarry Hard Labor shaved sentence ${hrsBefore}h -> ${quarry.prisonState.sentenceHoursRemaining}h.`);

qBlip.gx = 3;
qBlip.gy = 14;
const cotModal = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({}, qBlip.blipId);
assert.equal(cotModal.interactionType, 'PRISON_COT_MODAL_OPENED');
const justSleep = CommanderEngine.ForestOverworldEngine.resolvePrisonCotChoice('JUST_SLEEP', qBlip.blipId);
assert.equal(justSleep.released, false);
assert.equal(qBlip.fatigue, 0);

const serveRes = CommanderEngine.ForestOverworldEngine.resolvePrisonCotChoice('SERVE_SENTENCE', qBlip.blipId);
assert.equal(serveRes.released, true);
assert.equal(CommanderEngine.ForestOverworldEngine.localTacticalMap.isPrisonQuarry, undefined);
assert.equal(bounty.offenderRecords.get('House Oakheart::player').currentHeat, 0);
console.log('[4] Prisoner Cot [JUST_SLEEP] vs [SERVE_SENTENCE] release & warrant clearance verified.');

bounty.recordCrimeAndRaiseHeat({ jurisdictionId: 'House Oakheart', actorId: 'player', heatAdded: 450 });
MobileCommanderEngine.ForestOverworldEngine.sendToTerminusPrisonQuarry({ jurisdiction: 'House Oakheart', heat: 450 });
const mQuarry = MobileCommanderEngine.ForestOverworldEngine.localTacticalMap;
const mBlip = mQuarry.squadBlips[0];
mBlip.gx = 10;
mBlip.gy = 2;
const escRes = MobileCommanderEngine.ForestOverworldEngine.attemptPrisonQuarryEscape({ stealthPoints: 60, lorePoints: 30 }, mBlip.blipId);
assert.equal(escRes.escaped, true);
assert.equal(escRes.releaseMethod, 'LOCKPICK_ESCAPE');
assert.ok(bounty.offenderRecords.get('House Oakheart::player').currentHeat >= 450);
console.log('[5] Lockpick Escape & Mobile Parity verified (Heat preserved as fugitive).');
console.log('✅ ALL P5 PROBATIONARY CORDON & TERMINUS PRISON QUARRY CHECKS PASSED!');
