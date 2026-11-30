// ============================================================================
// Dark Forest Engine - 1% Wilderness Lost-Actor Tile Spawn & Self-Return Engine
// File: src/systems/lost_found_engine.js
// ============================================================================

import ActorStatusTracker from './actor_census.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const WILDERNESS_LOST_ACTOR_SPAWN_CHANCE = 0.01; // 1% chance on entering a valid wilderness tile

export class LostActorWildernessSpawnSystem {
    constructor(options = {}) {
        this.actorTracker = options.actorTracker || rootScope.ActorStatusTrackerSystem || ActorStatusTracker;
        this.spawnChance = options.spawnChance ?? WILDERNESS_LOST_ACTOR_SPAWN_CHANCE;
        this.villageTiles = new Set();
        this.villagePathTiles = new Set();
        this.spawnedActorsByTile = new Map();
    }

    registerVillageTile(tileX, tileZ) {
        const key = `${Math.floor(tileX)},${Math.floor(tileZ)}`;
        this.villageTiles.add(key);
        return key;
    }

    registerVillagePathTile(tileX, tileZ) {
        const key = `${Math.floor(tileX)},${Math.floor(tileZ)}`;
        this.villagePathTiles.add(key);
        return key;
    }

    isTileValidForLostActorSpawn(tileX, tileZ) {
        const tx = Math.floor(Number(tileX));
        const tz = Math.floor(Number(tileZ));

        for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
                const checkKey = `${tx + dx},${tz + dz}`;
                if (this.villageTiles.has(checkKey)) {
                    return {
                        valid: false,
                        reason: dx === 0 && dz === 0
                            ? `Tile (${checkKey}) contains a village.`
                            : `Tile (${tx},${tz}) touches village tile (${checkKey}).`
                    };
                }
                if (this.villagePathTiles.has(checkKey)) {
                    return {
                        valid: false,
                        reason: dx === 0 && dz === 0
                            ? `Tile (${checkKey}) contains a village path.`
                            : `Tile (${tx},${tz}) touches village path tile (${checkKey}).`
                    };
                }
            }
        }

        return { valid: true, tileKey: `${tx},${tz}` };
    }

    onPlayerEnterTile(tileX, tileZ, options = {}) {
        const tx = Math.floor(Number(tileX));
        const tz = Math.floor(Number(tileZ));
        const tileKey = `${tx},${tz}`;

        const eligibility = this.isTileValidForLostActorSpawn(tx, tz);
        if (!eligibility.valid) {
            return {
                tileKey,
                eligibleTile: false,
                spawned: false,
                reason: eligibility.reason,
                spawnedActor: null
            };
        }

        const lostActors = this.actorTracker.getLostActors();
        if (lostActors.length === 0) {
            return {
                tileKey,
                eligibleTile: true,
                spawned: false,
                reason: 'No actors are currently marked as LOST in the census.',
                spawnedActor: null
            };
        }

        const roll = typeof options.deterministicRoll === 'number'
            ? options.deterministicRoll
            : Math.random();

        if (roll >= this.spawnChance) {
            return {
                tileKey,
                eligibleTile: true,
                spawned: false,
                roll,
                requiredUnder: this.spawnChance,
                spawnedActor: null
            };
        }

        const chosenIndex = typeof options.pickIndex === 'number'
            ? (options.pickIndex % lostActors.length)
            : Math.floor(Math.random() * lostActors.length);
        const lostActor = lostActors[chosenIndex];

        lostActor.currentTileKey = tileKey;
        this.spawnedActorsByTile.set(tileKey, lostActor);

        rootScope.EventBus?.emit?.(
            'UI_LOG',
            `🌲👤 [WILDERNESS ENCOUNTER] A lost traveler (${lostActor.name} — ${lostActor.whatTheyDo}) was spotted wandering inside deep-wilderness Sector (${tileKey})!`
        );

        return {
            tileKey,
            eligibleTile: true,
            spawned: true,
            roll,
            spawnChance: this.spawnChance,
            spawnedActor: lostActor
        };
    }

    tickDailySelfReturnCheck(options = {}) {
        const selfReturnChance = options.selfReturnChance ?? 0.05;
        const returnedActors = [];
        for (const actor of this.actorTracker.getLostActors()) {
            const roll = typeof options.deterministicRoll === 'number' ? options.deterministicRoll : Math.random();
            if (roll < selfReturnChance) {
                const res = this.actorTracker.recoverLostActor(actor.id, {
                    foundMode: 'FOUND_THEIR_OWN_WAY_BACK'
                });
                if (res.ok) returnedActors.push(res.actor);
            }
        }
        return returnedActors;
    }
}

rootScope.LostActorWildernessSpawnSystem = rootScope.LostActorWildernessSpawnSystem || new LostActorWildernessSpawnSystem();
export default rootScope.LostActorWildernessSpawnSystem;
