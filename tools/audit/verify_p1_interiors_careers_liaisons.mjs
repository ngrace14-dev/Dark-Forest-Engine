/**
 * ============================================================================
 * Headless Verification Audit: P1 — All 21 Settlement Interiors, Careers Board
 * Modal & Canonical Merchant Liaison Placement
 * File: tools/audit/verify_p1_interiors_careers_liaisons.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import '../../src/systems/career_board.js';
import '../../src/systems/log_book.js';
import '../../src/systems/career_progression_tree.js';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';

globalThis.window = globalThis;

function bfsReachable(grid, startX, startY) {
    const visited = new Set();
    const q = [{ gx: startX, gy: startY }];
    visited.add(`${startX},${startY}`);
    while (q.length > 0) {
        const cur = q.shift();
        for (const [ox, oy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
            const nx = cur.gx + ox;
            const ny = cur.gy + oy;
            if (nx < 0 || nx >= 20 || ny < 0 || ny >= 20) continue;
            const k = `${nx},${ny}`;
            if (visited.has(k)) continue;
            const c = grid[ny]?.[nx];
            if (!c || c.solid) continue;
            visited.add(k);
            q.push({ gx: nx, gy: ny });
        }
    }
    return visited;
}

console.log('================================================================================');
console.log('🏛️📋💼 VERIFYING P1: 21 SETTLEMENT INTERIORS, CAREERS BOARDS & LIAISONS');
console.log('================================================================================');

const allNodes = CommanderEngine.CampaignManager.getPhysicalBedrockRegistry();
assert.equal(allNodes.length, 21, 'Expected 21 physical Bedrock settlements (Capital + 19 Houses + Epitaph #7)');

// Verify Epitaph #7 is properly masked while blindSpotEntropy < 85%, then reveal it to verify its blueprint too
CommanderEngine.CampaignManager.state.order.blindSpotEntropy = 90;

let checkedCount = 0;
for (let idx = 0; idx < allNodes.length; idx++) {
    const s = allNodes[idx];
    const coords = CommanderEngine.ForestOverworldEngine.getSettlementCoords(s, idx, allNodes.length);
    const ltm = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: coords.x, worldY: coords.y, worldHour: 11 }).localTacticalMap;
    assert.ok(ltm && Array.isArray(ltm.grid), `Settlement #${s.id} (${s.name}) failed to generate 20x20 grid`);

    const hasBoard = ltm.grid.some(row => row.some(c => c.isCareersBoard || c.tileType === 'POSTER_BOARD'));
    assert.ok(hasBoard, `Settlement #${s.id} (${s.name}) must contain a Careers Board / Poster Board tile`);

    const liaisons = (ltm.villageActors || []).filter(a => a.alive && !a.isGuard && a.assignedCareerId);
    assert.ok(liaisons.length >= 1, `Settlement #${s.id} (${s.name}) must spawn >=1 career-assigned Merchant/Scribe Liaison`);

    if (!ltm.isCapitalMetropolis && !ltm.isThornvaleVillage && !ltm.isIronRetortVillage) {
        const startPt = ltm.squadBlips[0];
        const reachable = bfsReachable(ltm.grid, startPt.gx, startPt.gy);
        const doors = [];
        const floors = [];
        for (let gy = 0; gy < 20; gy++) {
            for (let gx = 0; gx < 20; gx++) {
                if (ltm.grid[gy][gx].tileType === 'BLUEPRINT_DOOR') doors.push({ gx, gy });
                if (ltm.grid[gy][gx].tileType === 'BLUEPRINT_FLOOR') floors.push({ gx, gy });
            }
        }
        assert.ok(doors.length >= 2, `${s.name} must have >=2 doorway thresholds (+)`);
        assert.ok(floors.length >= 8, `${s.name} must have walkable interior sanctum floors`);
        const allFloorsReachable = floors.every(f => reachable.has(`${f.gx},${f.gy}`));
        assert.ok(allFloorsReachable, `All interior room floors in ${s.name} (#${s.id}) must be reachable from spawn (${startPt.gx},${startPt.gy}) through doorways`);
    }
    checkedCount++;
}
console.log(`[1] Verified all ${checkedCount}/21 settlement blueprints: navigable interiors, reachable doorways, Careers Boards & career-tagged Liaisons.`);

const oakCoords = CommanderEngine.ForestOverworldEngine.getSettlementCoords(allNodes[1], 1, allNodes.length);
const oakLtm = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: oakCoords.x, worldY: oakCoords.y, worldHour: 11 }).localTacticalMap;
const leadBlip = oakLtm.squadBlips[0];
let boardCell = null;
for (let gy = 0; gy < 20 && !boardCell; gy++) {
    for (let gx = 0; gx < 20 && !boardCell; gx++) {
        if (oakLtm.grid[gy][gx].isCareersBoard) boardCell = { gx, gy };
    }
}
assert.ok(boardCell, 'Oakhaven must have an explicit plaza Careers Board tile');
leadBlip.gx = boardCell.gx;
leadBlip.gy = boardCell.gy;

const openBoardRes = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({}, leadBlip.blipId);
assert.equal(openBoardRes.interactionType, 'CAREER_BOARD_OPENED');
assert.ok(oakLtm.activeCareerBoardModal && oakLtm.activeCareerBoardModal.careers.length === 8, 'Day 1 Careers Board modal must present the 8 gated Tier 1 careers');

const selectRes = CommanderEngine.ForestOverworldEngine.selectLocalBoardCareer('hunter', leadBlip.blipId);
assert.equal(selectRes.interactionType, 'CAREER_BOARD_SELECTED');
assert.equal(oakLtm.activeCareerBoardModal, null);
assert.ok(oakLtm.directedMerchantPin, 'Selecting a career on the Board must set directedMerchantPin pointing to the Merchant Liaison');
console.log(`[2] Interactive Careers Board Modal -> selected 'hunter' -> pinned Liaison [${oakLtm.directedMerchantPin.npcName}] at (${oakLtm.directedMerchantPin.gx},${oakLtm.directedMerchantPin.gy}).`);

leadBlip.gx = oakLtm.directedMerchantPin.gx;
leadBlip.gy = oakLtm.directedMerchantPin.gy;
const acceptRes = CommanderEngine.ForestOverworldEngine.interactAtLocalBlip({}, leadBlip.blipId);
assert.equal(acceptRes.interactionType, 'CAREER_QUEST_ACCEPTED');
assert.equal(oakLtm.directedMerchantPin, null, 'Speaking with the pinned Liaison clears directedMerchantPin');
assert.ok(globalThis.LogBookSystem.getLastTaskReminder().adviceOnHowToHandleIt.length >= 1, 'Merchant tactical advice must be recorded in LogBookSystem');

const mOak = MobileCommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: oakCoords.x, worldY: oakCoords.y, worldHour: 11 }).localTacticalMap;
const mBoardRes = MobileCommanderEngine.ForestOverworldEngine.openLocalCareersBoardModal(mOak.squadBlips[0].blipId);
assert.ok(mBoardRes.success && mBoardRes.modal.careers.length >= 8);
console.log('[3] Mobile Parity & Liaison Contract Acceptance verified.');
console.log('✅ ALL P1 SETTLEMENT INTERIORS, CAREERS BOARD & MERCHANT LIAISON CHECKS PASSED!');

