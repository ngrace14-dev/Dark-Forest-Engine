/**
 * ============================================================================
 * Headless Verification Audit: P4 — Manual-Initiated Kenshi-Style Automated
 * Harvest & Labor + Stardew-Style Swing Animation & Fatigue Exhaustion Loop
 * File: tools/audit/verify_p4_labor_vision_crime.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import '../../src/systems/evolution_engine.js';
import '../../src/systems/combat_skills.js';
import '../../src/systems/career_skills.js';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';

globalThis.window = globalThis;

console.log('================================================================================');
console.log('⛏️🌿⚡ VERIFYING P4: STARDEW SWING × KENSHI LOCK-ON LABOR & FATIGUE');
console.log('================================================================================');

// 1. Open Wilderness sector (1650, 1650) with harvestable IRONBARK_CANOPY / MIST_BRUSH / DESTRUCTIBLE_PROP tiles
const openRes = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 1650, worldY: 1650, worldHour: 10 });
const ltm = openRes.localTacticalMap;
const leadBlip = ltm.squadBlips[0];

let treeCell = null;
for (let gy = 1; gy < 19 && !treeCell; gy++) {
    for (let gx = 1; gx < 19 && !treeCell; gx++) {
        if (ltm.grid[gy][gx]?.harvestable) treeCell = ltm.grid[gy][gx];
    }
}
assert.ok(treeCell, 'Wilderness sector must contain harvestable resource nodes');
assert.ok(['axe', 'pickaxe', 'sickle'].includes(treeCell.harvestTool), 'Harvestable node must specify harvestTool');

// 2. Manual initiate [E] beside harvestable node -> locks on & performs Swing #1 with Stardew animation + Kenshi XP growth
leadBlip.gx = Math.max(0, treeCell.gx - 1);
leadBlip.gy = treeCell.gy;
leadBlip.facing = 'RIGHT';
const startHits = treeCell.harvestHitsRemaining;
const toughBefore = globalThis.CombatSkillsProficiencySystem.attributes.get('TOUGHNESS').points;

const swing1 = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({}, leadBlip.blipId);
assert.equal(swing1.success, true);
assert.ok(swing1.activeToolSwingArc && swing1.activeToolSwingArc.tool === treeCell.harvestTool, 'Harvest swing must emit Stardew-style activeToolSwingArc');
assert.ok(treeCell.harvestHitsRemaining < startHits, 'First harvest swing must reduce harvestHitsRemaining');
assert.ok(leadBlip.fatigue > 0, 'Labor swing must increment fatigue');
assert.ok(globalThis.CombatSkillsProficiencySystem.attributes.get('TOUGHNESS').points > toughBefore, 'XP-per-swing must grow TOUGHNESS in real time');
console.log(`[1] Manual initiate [E] -> locked on (${treeCell.harvestTool}) | Hits: ${startHits}->${treeCell.harvestHitsRemaining} | Fatigue: ${Math.round(leadBlip.fatigue * 100)}%`);

// 3. Automated Lock-On ticks finish harvesting the node & swap tile to OPEN_GROUND
if (leadBlip.laborState?.active) {
    CommanderEngine.ForestOverworldEngine.tickLocalRoutinesAndPatrols(5, 0);
}
assert.equal(treeCell.harvestable, false, 'Automated Kenshi labor ticks must deplete node');
assert.equal(treeCell.tileType, 'OPEN_GROUND', 'Depleted resource node must swap cleanly to OPEN_GROUND remnant');
assert.equal(leadBlip.laborState.active, false);
console.log(`[2] Automated Lock-On completed harvest -> tile swapped to ${treeCell.tileType}.`);

// 4. Exhaustion Threshold (0.70 FATIGUE_MISHAP_THRESHOLD) auto-breaks labor -> Rest recovers to 0%
let node2 = null;
for (let gy = 1; gy < 19 && !node2; gy++) {
    for (let gx = 1; gx < 19 && !node2; gx++) {
        if (ltm.grid[gy][gx]?.harvestable) node2 = ltm.grid[gy][gx];
    }
}
assert.ok(node2, 'Second harvestable node must exist');
leadBlip.gx = Math.max(0, node2.gx - 1);
leadBlip.gy = node2.gy;
leadBlip.fatigue = 0.72; // Above 0.70 FATIGUE_MISHAP_THRESHOLD
const exhRes = CommanderEngine.ForestOverworldEngine.startLocalHarvest(node2.gx, node2.gy, leadBlip.blipId);
assert.equal(exhRes.exhausted, true);
assert.equal(exhRes.stoppedReason, 'EXHAUSTED_FATIGUE_THRESHOLD');

const restRes = CommanderEngine.ForestOverworldEngine.restLocalSquad();
assert.equal(restRes.success, true);
assert.equal(leadBlip.fatigue, 0);
console.log('[3] Fatigue Exhaustion Threshold (0.70) auto-halted labor & Rest recovered Fatigue to 0%.');

// 5. Mobile parity check (Kenshi tool fallback & improvised speed)
const mLtm = MobileCommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 1650, worldY: 1650, worldHour: 10 }).localTacticalMap;
const mBlip = mLtm.squadBlips[0];
mBlip.laborTools = { axe: false, pickaxe: false, sickle: false }; // Improvised bare-handed labor still works at 0.5x!
let mNode = null;
for (let gy = 1; gy < 19 && !mNode; gy++) {
    for (let gx = 1; gx < 19 && !mNode; gx++) {
        if (mLtm.grid[gy][gx]?.harvestable) mNode = mLtm.grid[gy][gx];
    }
}
mBlip.gx = Math.max(0, mNode.gx - 1);
mBlip.gy = mNode.gy;
const mSwing = MobileCommanderEngine.ForestOverworldEngine.startLocalHarvest(mNode.gx, mNode.gy, mBlip.blipId);
assert.equal(mSwing.success, true);
console.log('[4] Mobile Parity & Kenshi Improvised Labor verified.');
console.log('✅ ALL P4 STARDEW SWING × KENSHI LABOR & FATIGUE CHECKS PASSED!');
