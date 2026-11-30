// ============================================================================
// Dark Forest Engine - GTA 6 / Red Dead Redemption 2 Style Focus Mode ("Seeker's Focus")
// File: src/systems/focus_mode.js
// Boilerplate & systemic scanner for Seeker's Focus / Eagle-Eye mode:
// 1. Applies the canonical 'focusModeEagleEye' lighting & desaturation state from assets/tileset.json.
// 2. Tags items of interest on or near the player's current tile with 'FOCUS_POI_HIGHLIGHT'
//    (quest contract items, LOST actors spawned on the tile, Contract Hunter tracks, and fractal clues).
// ============================================================================

import {
    getTilesetStatusVisual,
    applyTilesetLightingState
} from '../core/tileset_bridge.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export class FocusModeSystem {
    constructor(options = {}) {
        this.isActive = false;
        this.scanRadiusTiles = options.scanRadiusTiles ?? 1;
        this.registeredPointsOfInterest = new Map();
        this._nextPoiId = 1;
    }

    /**
     * Registers an item of interest (quest item, clue, track, or cache) on a specific tile.
     */
    registerItemOfInterest({
        id = null,
        label = 'Unidentified Relic',
        category = 'QUEST_ITEM', // 'QUEST_ITEM' | 'LOST_ACTOR' | 'HUNTER_TRACKS' | 'CASCADE_CLUE'
        tileX = 0,
        tileZ = 0,
        questId = null,
        metadata = {}
    } = {}) {
        const poiId = id || `poi_${this._nextPoiId++}`;
        const tileKey = `${Math.floor(tileX)},${Math.floor(tileZ)}`;
        const highlightVisual = getTilesetStatusVisual('FOCUS_POI_HIGHLIGHT');

        const poi = {
            id: poiId,
            label,
            category,
            tileX: Math.floor(tileX),
            tileZ: Math.floor(tileZ),
            tileKey,
            questId,
            visualHighlight: highlightVisual,
            metadata
        };

        this.registeredPointsOfInterest.set(poiId, poi);
        return poi;
    }

    /**
     * Activates RDR2 / GTA 6 style Focus Mode at the player's current tile (tileX, tileZ),
     * switching lighting to 'focusModeEagleEye' and returning all highlighted items of interest
     * and any LOST actors spawned on the tile.
     */
    activateFocusMode(playerTileX = 0, playerTileZ = 0, options = {}) {
        this.isActive = true;
        const lightingSpec = applyTilesetLightingState('focusModeEagleEye');
        const highlightSpec = getTilesetStatusVisual('FOCUS_POI_HIGHLIGHT');

        // Read & evolve the player's core FOCUS attribute (Kenshi-style learning by doing)
        const focusAttr = rootScope.CombatSkillsProficiencySystem?.attributes?.get?.('FOCUS');
        const currentFocusPoints = focusAttr ? focusAttr.points : 10;
        const dynamicRadius = Math.max(this.scanRadiusTiles, 1 + Math.floor(currentFocusPoints / 50));

        let focusEvolutionResult = null;
        if (focusAttr && rootScope.EvolutionEngine?.applyKenshiActionGrowth) {
            focusEvolutionResult = rootScope.EvolutionEngine.applyKenshiActionGrowth(focusAttr, {
                baseActionXP: options.baseActionXP ?? 2.5,
                pressureMultiplier: options.pressureMultiplier ?? 1.25
            });
        }

        const px = Math.floor(Number(playerTileX));
        const pz = Math.floor(Number(playerTileZ));
        const highlightedTargets = [];

        // 1. Scan registered items of interest within dynamicRadius
        for (const poi of this.registeredPointsOfInterest.values()) {
            const dist = Math.max(Math.abs(poi.tileX - px), Math.abs(poi.tileZ - pz));
            if (dist <= dynamicRadius) {
                highlightedTargets.push({
                    ...poi,
                    distanceTiles: dist,
                    visualHighlight: highlightSpec
                });
            }
        }

        // 2. Automatically detect any LOST actor spawned on the player's current tile
        const currentTileKey = `${px},${pz}`;
        const spawnedLostActor = rootScope.LostActorWildernessSpawnSystem?.spawnedActorsByTile?.get?.(currentTileKey);
        if (spawnedLostActor && spawnedLostActor.status === 'LOST') {
            highlightedTargets.push({
                id: `focus_lost_actor_${spawnedLostActor.id}`,
                label: `Lost Actor: ${spawnedLostActor.name} (${spawnedLostActor.whatTheyDo})`,
                category: 'LOST_ACTOR',
                actorId: spawnedLostActor.id,
                tileX: px,
                tileZ: pz,
                tileKey: currentTileKey,
                distanceTiles: 0,
                visualHighlight: highlightSpec
            });
        }

        rootScope.EventBus?.emit?.('FOCUS_MODE_TOGGLED', {
            isActive: true,
            lightingSpec,
            highlightedTargets
        });

        return {
            ok: true,
            isActive: this.isActive,
            lightingState: 'focusModeEagleEye',
            lightingSpec,
            dynamicScanRadiusTiles: dynamicRadius,
            focusEvolutionResult,
            highlightedTargets
        };
    }

    /**
     * Deactivates Focus Mode and restores normalCycle lighting from assets/tileset.json.
     */
    deactivateFocusMode() {
        this.isActive = false;
        const lightingSpec = applyTilesetLightingState('normalCycle');
        rootScope.EventBus?.emit?.('FOCUS_MODE_TOGGLED', {
            isActive: false,
            lightingSpec,
            highlightedTargets: []
        });
        return {
            ok: true,
            isActive: this.isActive,
            lightingState: 'normalCycle',
            lightingSpec
        };
    }
}

rootScope.FocusModeSystem = rootScope.FocusModeSystem || new FocusModeSystem();
export default rootScope.FocusModeSystem;
