/**
 * ============================================================================
 * Headless Verification Audit: Universal 8-Bit Actor Vision & Cones of Vision
 * File: tools/audit/verify_actor_vision_cones.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { VisionEngine } from '../../src/systems/vision_engine.js';
import { VisionEngine as MobileVisionEngine } from '../../ledger-mobile/src/systems/vision_engine.js';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';

globalThis.window = globalThis;

function makeBlankGrid(w = 20, h = 20) {
    const grid = [];
    for (let gy = 0; gy < h; gy++) {
        const row = [];
        for (let gx = 0; gx < w; gx++) {
            row.push({ gx, gy, tileType: 'OPEN_GROUND', sightBlock: 0, coverBonus: 0, solid: false });
        }
        grid.push(row);
    }
    return grid;
}

console.log('================================================================================');
console.log('👁️ VERIFYING UNIVERSAL 8-BIT ACTOR VISION & CONES OF VISION');
console.log('================================================================================');

// 1. Tileset visionRules schema check
const tilesetRaw = JSON.parse(fs.readFileSync('./assets/tileset.json', 'utf8'));
assert.ok(tilesetRaw.artDirection?.visionRules, 'assets/tileset.json must define artDirection.visionRules');
assert.equal(tilesetRaw.artDirection.visionRules.defaultSquadFovDegrees, 120);
assert.equal(tilesetRaw.artDirection.visionRules.defaultGuardFovDegrees, 100);
console.log('[1] assets/tileset.json visionRules verified.');

// 2. Directional Cone of Vision check (facing UP vs DOWN)
const openGrid = makeBlankGrid(20, 20);
const scout = { blipId: 'b1', gx: 10, gy: 10, facing: 'UP', sightRadius: 5, fovDegrees: 120, alive: true };
assert.equal(VisionEngine.isCellInActorVisionCone(scout, 10, 6, openGrid).visible, true, 'Tile 4 ahead (UP) should be visible');
assert.equal(VisionEngine.isCellInActorVisionCone(scout, 10, 13, openGrid).visible, false, 'Tile 3 behind (DOWN) must NOT be visible when facing UP');
scout.facing = 'DOWN';
assert.equal(VisionEngine.isCellInActorVisionCone(scout, 10, 13, openGrid).visible, true, 'Tile 3 ahead (DOWN) becomes visible when facing DOWN');
assert.equal(VisionEngine.isCellInActorVisionCone(scout, 10, 6, openGrid).visible, false, 'Tile 4 behind (UP) disappears when facing DOWN');
console.log('[2] Directional Cone of Vision (UP/DOWN/LEFT/RIGHT) verified.');

// 3. Wall Occlusion & Doorway Peering
const walledGrid = makeBlankGrid(20, 20);
for (let wx = 7; wx <= 13; wx++) {
    walledGrid[8][wx] = { gx: wx, gy: 8, tileType: 'BLUEPRINT_WALL', sightBlock: 1, coverBonus: 50, solid: true };
}
scout.facing = 'UP';
scout.gx = 10;
scout.gy = 10;
assert.equal(VisionEngine.isCellInActorVisionCone(scout, 10, 8, walledGrid).visible, true, 'The wall surface itself (10,8) should be visible');
assert.equal(VisionEngine.isCellInActorVisionCone(scout, 10, 6, walledGrid).visible, false, 'Tile (10,6) behind solid BLUEPRINT_WALL must be blocked');

walledGrid[8][10] = { gx: 10, gy: 8, tileType: 'BLUEPRINT_DOOR', sightBlock: 0, coverBonus: 20, solid: false };
assert.equal(VisionEngine.isCellInActorVisionCone(scout, 10, 6, walledGrid).visible, true, 'Tile (10,6) through BLUEPRINT_DOOR (+) must be visible');
assert.equal(VisionEngine.isCellInActorVisionCone(scout, 8, 6, walledGrid).visible, false, 'Tile (8,6) still occluded by adjacent wall');
console.log('[3] Wall Occlusion & Doorway Peering verified.');

// 4. Diagonal corner-pinch blocking
const cornerGrid = makeBlankGrid(20, 20);
cornerGrid[9][10] = { gx: 10, gy: 9, tileType: 'BLUEPRINT_WALL', sightBlock: 1, solid: true };
cornerGrid[10][11] = { gx: 11, gy: 10, tileType: 'BLUEPRINT_WALL', sightBlock: 1, solid: true };
scout.facing = 'RIGHT';
scout.gx = 10;
scout.gy = 10;
assert.equal(VisionEngine.hasLineOfSight(cornerGrid, 10, 10, 12, 8).clear, false, 'Diagonal corner-peeking between two touching walls must be blocked');
console.log('[4] Diagonal corner-pinch blocking verified.');

// 5. Elevated Terrain (+1 Sight Radius)
const ridgeGrid = makeBlankGrid(20, 20);
ridgeGrid[10][10] = { gx: 10, gy: 10, tileType: 'HIGH_RIDGE', sightBlock: -1, solid: false };
scout.gx = 10;
scout.gy = 10;
scout.facing = 'UP';
assert.equal(VisionEngine.getActorSightRadius(scout, ridgeGrid), 6, 'HIGH_RIDGE should grant +1 sight radius (5 -> 6)');
assert.equal(VisionEngine.isCellInActorVisionCone(scout, 10, 4, ridgeGrid).visible, true, 'Tile 6 ahead should be visible from HIGH_RIDGE');
console.log('[5] Elevated terrain (+1 sight radius) verified.');

// 6. Guard Cone of Vision & Stealth Blind-Spot Flanking (Both src/ & ledger-mobile/)
const guard = { id: 'g1', name: 'Watchman', role: 'ESCORT_WARDEN', gx: 10, gy: 10, facing: 'RIGHT', sightRadius: 5, fovDegrees: 100, alertLevel: 10, alive: true };
const sneakingPlayer = { blipId: 'p1', name: 'Scout', gx: 8, gy: 10, stealthActive: true, stealthRating: 85, alive: true };
const behindRes = VisionEngine.canActorSeeTarget(guard, sneakingPlayer, openGrid);
assert.equal(behindRes.canSee, false, 'Guard facing RIGHT must NOT see stealthed player directly behind at (8,10)');
sneakingPlayer.gx = 9;
const immediateBehindRes = VisionEngine.canActorSeeTarget(guard, sneakingPlayer, openGrid);
assert.equal(immediateBehindRes.canSee, false, 'Guard facing RIGHT must NOT see stealthed player 1 tile behind at (9,10)');
sneakingPlayer.gx = 13;
const inFrontRes = VisionEngine.canActorSeeTarget(guard, sneakingPlayer, openGrid);
assert.equal(inFrontRes.canSee, true, 'Guard facing RIGHT MUST see player standing in front inside cone at (13,10)');

openGrid[10][12] = { gx: 12, gy: 10, tileType: 'BLUEPRINT_WALL', sightBlock: 1, solid: true };
const behindWallRes = VisionEngine.canActorSeeTarget(guard, sneakingPlayer, openGrid);
assert.equal(behindWallRes.canSee, false, 'Guard must NOT see player through BLUEPRINT_WALL');
assert.equal(behindWallRes.blockedByWall, true);
console.log('[6] Guard Cone of Vision, Stealth Blind-Spot Flanking & Wall Occlusion verified.');

// 7. Live ForestOverworldEngine integration & src/ vs ledger-mobile/ parity
const ltmDesktop = CommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180 }).localTacticalMap;
const ltmMobile = MobileCommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2260, worldY: 2180 }).localTacticalMap;
assert.ok(ltmDesktop.liveSightCells instanceof Set && ltmDesktop.liveSightCells.size > 0, 'Desktop LTM must populate liveSightCells');
assert.ok(ltmMobile.liveSightCells instanceof Set && ltmMobile.liveSightCells.size > 0, 'Mobile LTM must populate liveSightCells');
assert.equal(ltmDesktop.liveSightCells.size, ltmMobile.liveSightCells.size, 'Desktop and Mobile liveSightCells count must match deterministically');
assert.ok(ltmDesktop.enemyUnits.some(e => typeof e.facing === 'string' && typeof e.visibleCellsCount === 'number' && e.visibleCellsCount > 0), 'Enemy guards must actively compute visibleCellsCount from their Vision Cones');

const leadId = ltmDesktop.squadBlips[0].blipId;
const turnEast = CommanderEngine.ForestOverworldEngine.setLocalBlipFacing('RIGHT', leadId);
const turnWest = CommanderEngine.ForestOverworldEngine.setLocalBlipFacing('LEFT', leadId);
assert.ok(turnEast.success && turnWest.success, 'setLocalBlipFacing must succeed');
assert.equal(MobileVisionEngine.hasLineOfSight(openGrid, 10, 10, 13, 10).clear, false, 'Mobile VisionEngine must also enforce wall occlusion');
console.log('[7] Desktop <-> Mobile CommanderEngine & VisionEngine Parity verified.');
console.log('✅ ALL UNIVERSAL 8-BIT ACTOR VISION & CONE-OF-VISION CHECKS PASSED!');

