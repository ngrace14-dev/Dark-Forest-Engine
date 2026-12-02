/**
 * ============================================================================
 * Headless Verification Audit: Solid Trees & Walls, Bush Movement Slowdown,
 * [SHIFT] Crouch Toggle, Bush Sprite Disappearance & Follower Posture Sync
 * File: tools/audit/verify_stealth_crouch_terrain.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';
import { VisionEngine } from '../../src/systems/vision_engine.js';
import CommanderUI from '../../src/systems/commander_ui.js';

globalThis.window = globalThis;

console.log('================================================================================');
console.log('🌲🌿🥷 VERIFYING SOLID TREES/WALLS, BUSH SLOW, CROUCH [SHIFT] & POSTURE SYNC');
console.log('================================================================================');

// 1. Enter Oakhaven -> locate solid Tree, solid Wall, and walkable slowing Bush
const openRes = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 11 });
const ltm = openRes.localTacticalMap;
const lead = ltm.squadBlips[0];
assert.ok(ltm.squadBlips.length >= 2, 'Squad must have followers to test posture synchronization');

let treeCell = null;
let wallCell = null;
let bushCell = null;
for (let gy = 1; gy < 19; gy++) {
    for (let gx = 1; gx < 19; gx++) {
        const c = ltm.grid[gy][gx];
        if (!treeCell && (c.tileType === 'IRONBARK_CANOPY' || c.tileType === 'IRONBARK_TREE') && !c.isBush) treeCell = c;
        if (!wallCell && (c.tileType === 'BLUEPRINT_WALL' || c.tileType === 'CURTAIN_WALL' || c.tileType === 'BASALT_RUIN')) wallCell = c;
        if (!bushCell && (c.isBush || c.tileType === 'MIST_BRUSH')) bushCell = c;
    }
}
assert.ok(treeCell && treeCell.solid === true, 'Trees must be solid: true');
assert.ok(wallCell && wallCell.solid === true, 'Walls must be solid: true');
assert.ok(bushCell && bushCell.solid === false && bushCell.isBush === true, 'Bushes must be walkable (solid: false, isBush: true)');
assert.equal(bushCell.movementCost, 2.0);
assert.equal(bushCell.movementSpeedMult, 0.5);

// 2. Solid collision blocks walking onto trees and walls
const treeBlock = CommanderEngine.ForestOverworldEngine.moveLocalBlip(lead.blipId, treeCell.gx, treeCell.gy);
assert.equal(treeBlock.success, false);
assert.equal(treeBlock.blockedBySolid, true);
const wallBlock = CommanderEngine.ForestOverworldEngine.moveLocalBlip(lead.blipId, wallCell.gx, wallCell.gy);
assert.equal(wallBlock.success, false);
assert.equal(wallBlock.blockedBySolid, true);
console.log(`[1] Solid collision verified: Tree (${treeCell.gx},${treeCell.gy}) & Wall (${wallCell.gx},${wallCell.gy}) blocked movement.`);

// 3. Bushes slow movement speed (0.5x) & multi-tile moves step half distance
lead.gx = Math.max(0, bushCell.gx - 4);
lead.gy = bushCell.gy;
const bushMove = CommanderEngine.ForestOverworldEngine.moveLocalBlip(lead.blipId, bushCell.gx, bushCell.gy);
assert.equal(bushMove.success, true);
assert.equal(bushMove.slowedByBush, true);

// Place directly inside bush & verify Crouch [SHIFT] toggles hiddenInBush + syncs ALL followers' combat posture!
CommanderEngine.ForestOverworldEngine.moveLocalBlip(lead.blipId, bushCell.gx, bushCell.gy, null, { ignoreBushSlow: true });
const crouchOn = CommanderEngine.ForestOverworldEngine.toggleLocalCrouch(lead.blipId);
assert.equal(crouchOn.isCrouched, true);
assert.equal(crouchOn.combatPosture, 'CROUCH_STEALTH');
assert.equal(crouchOn.hiddenInBush, true, 'Crouching inside a bush must mark hiddenInBush = true');
ltm.squadBlips.forEach(b => {
    assert.equal(b.isCrouched, true, `Follower ${b.name} must match leader's crouched combat posture`);
    assert.equal(b.combatPosture, 'CROUCH_STEALTH');
});

// 4. VisionEngine conceals actor crouched in bush & SVG sprite disappears!
const guard = ltm.villageActors.find(g => g.isGuard);
guard.gx = Math.min(18, bushCell.gx + 2);
guard.gy = bushCell.gy;
guard.facing = 'LEFT';
const sightCheck = VisionEngine.canActorSeeTarget(guard, lead, ltm.grid);
assert.equal(sightCheck.canSee, false, 'Crouched actor in bush must be hidden from guard Vision Cone');
assert.equal(sightCheck.hiddenInBush, true);

const overlayHtml = CommanderUI.buildLocalTacticalOverlayHtml(CommanderEngine.ForestOverworldEngine, false);
assert.ok(overlayHtml.includes('🌿 HIDDEN'), 'HUD button must indicate HIDDEN in bush');
assert.ok(overlayHtml.includes('stroke="rgba(74,222,128,0.42)"'), 'Crouched-in-bush blip must hide actor sprite and show faint stealth ring');
console.log('[2] Bush slowdown (0.5x), Crouch [SHIFT], Sprite disappearance in bush, Vision concealment & Follower posture sync verified.');

// 5. Toggle back to standing + Mobile parity check
const crouchOff = CommanderEngine.ForestOverworldEngine.toggleLocalCrouch(lead.blipId);
assert.equal(crouchOff.isCrouched, false);
ltm.squadBlips.forEach(b => assert.equal(b.combatPosture, 'STANDING'));

const mLtm = MobileCommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180, worldHour: 11 }).localTacticalMap;
const mCrouch = MobileCommanderEngine.ForestOverworldEngine.toggleLocalCrouch();
assert.equal(mCrouch.isCrouched, true);
assert.equal(mLtm.squadBlips.every(b => b.isCrouched), true);
console.log('[3] Standing posture restore & Mobile Parity verified.');
console.log('✅ ALL TERRAIN, BUSH SLOW, CROUCH [SHIFT] & FOLLOWER POSTURE SYNC CHECKS PASSED!');
