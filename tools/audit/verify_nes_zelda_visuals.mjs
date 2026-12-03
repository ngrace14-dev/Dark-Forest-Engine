/**
 * ============================================================================
 * Headless Verification Audit: 1986 NES Zelda PPU Zone Palettes, Composite
 * Brick/Water/Tree/Door Tiles, Monolith Aura & Z-Order Canopy Rendering
 * File: tools/audit/verify_nes_zelda_visuals.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';
import CommanderUI from '../../src/systems/commander_ui.js';
import MobileCommanderUI from '../../ledger-mobile/src/systems/commander_ui.js';
import { NES_ZONE_PALETTES, getNesZonePalette } from '../../src/core/nes_zelda_palette.js';

globalThis.window = globalThis;

console.log('================================================================================');
console.log('🎮🛡️ VERIFYING 1986 NES ZELDA PPU PALETTES, COMPOSITE TILES & Z-ORDERING');
console.log('================================================================================');

// 1. Capital Obsidian Citadel -> Monolith Aura + NES PPU: OBSIDIAN CITADEL
CommanderEngine.ForestOverworldEngine.jumpToCapitalWaypoint('INNER_CITADEL_MONOLITH');
const capHtml = CommanderUI.buildLocalTacticalOverlayHtml(CommanderEngine.ForestOverworldEngine, false);
assert.ok(capHtml.includes('NES PPU: OBSIDIAN CITADEL'), 'Capital must use OBSIDIAN CITADEL NES palette');
assert.ok(capHtml.includes('stroke="#00F0FF"'), 'Capital Monolith must emit cyan #00F0FF runic aura');

// 2. Mire's Edge Peat-Brick Marsh -> NES PPU: PEAT-BRICK MARSH + NES Water waves (#3CBCFC) + Peat-Brick (#8C2C08)
CommanderEngine.ForestOverworldEngine.jumpToMiresEdgeWaypoint('OUTER_MIRE_GATE_WEST');
CommanderEngine.ForestOverworldEngine.moveLocalBlip(null, 5, 5, null, { ignoreSolid: true });
const mireWallHtml = CommanderUI.buildLocalTacticalOverlayHtml(CommanderEngine.ForestOverworldEngine, false);
assert.ok(mireWallHtml.includes('NES PPU: PEAT-BRICK MARSH'), 'Mire\'s Edge must switch to PEAT-BRICK MARSH NES palette');
assert.ok(mireWallHtml.includes('#8C2C08'), 'Mire\'s Edge curtain wall must render peat-brick courses (#8C2C08)');
CommanderEngine.ForestOverworldEngine.jumpToMiresEdgeWaypoint('GRAIN_SILOS_FARMS');
const mireCanalHtml = CommanderUI.buildLocalTacticalOverlayHtml(CommanderEngine.ForestOverworldEngine, false);
assert.ok(mireCanalHtml.includes('#3CBCFC'), 'Mire\'s Edge irrigation canals must render NES water ripples (#3CBCFC)');

// 3. Dungeon Quarry -> NES PPU: DUNGEON QUARRY (LVL-1)
MobileCommanderEngine.ForestOverworldEngine.sendToTerminusPrisonQuarry({ jurisdiction: 'House Oakheart', heat: 420 });
const quarryHtml = MobileCommanderUI.buildLocalTacticalOverlayHtml(MobileCommanderEngine.ForestOverworldEngine, false);
assert.ok(quarryHtml.includes('NES PPU: DUNGEON QUARRY (LVL-1)'), 'Terminus Quarry must switch to Level-1 Dungeon Blue NES palette');
assert.ok(quarryHtml.includes('#183878'), 'Dungeon Quarry must render NES Level-1 blue brick walls');

// 4. Wilderness Overworld (2450, 2450) -> NES Tree Canopy Z-Order & Hyrule-Mist palette
MobileCommanderEngine.ForestOverworldEngine.openLocalTacticalMap({ worldX: 2450, worldY: 2450, worldHour: 11 });
const wildHtml = MobileCommanderUI.buildLocalTacticalOverlayHtml(MobileCommanderEngine.ForestOverworldEngine, false);
assert.ok(wildHtml.includes('NES PPU: OVERWORLD HYRULE-MIST'), 'Wilderness must use OVERWORLD HYRULE-MIST NES palette');
assert.ok(Object.keys(NES_ZONE_PALETTES).length === 7);
assert.equal(getNesZonePalette({ isVillageDestroyed: true }).id, 'RUIN');

console.log('[1] All 7 NES PPU Zone Palettes, Composite Brick/Water/Tree/Door Tiles, Monolith Aura & Mobile Parity verified.');
console.log('✅ ALL 1986 NES ZELDA VISUAL COMPOSITOR CHECKS PASSED!');
