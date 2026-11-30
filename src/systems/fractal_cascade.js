// ============================================================================
// Dark Forest Engine - Fractal Cascade System ("The Broken Fractal Wall")
// File: src/systems/fractal_cascade.js
// ============================================================================

import {
    getTilesetMaterial,
    getTilesetStatusVisual,
    applyTilesetLightingState
} from '../core/tileset_bridge.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export class FractalCascadeSystem {
    constructor(options = {}) {
        this.gridWidthTiles = options.gridWidthTiles || 20;
        this.gridHeightTiles = options.gridHeightTiles || 20;
        this.tileSizeMiles = options.tileSizeMiles || 5.0;
        this.minSpreadRatio = options.minSpreadRatio ?? 0.25;
        this.maxSpreadRatio = options.maxSpreadRatio ?? 0.45;

        this.activeCascades = [];
        this._nextCascadeId = 1;

        this.settlements = new Map();
        this.tradeRoutes = new Map();
        this.fieldActors = new Map();

        this.systemicTelemetry = {
            spatialStabilityScalar: 80.0,
            frameworkVectorPressure: 0.0
        };
    }

    _applyEngineLaw5Nudge(scalarKey, deltaAmount) {
        const scalarFlux = deltaAmount * 0.70;
        const vectorPressure = Math.abs(deltaAmount) * 0.30;
        if (typeof this.systemicTelemetry[scalarKey] === 'number') {
            this.systemicTelemetry[scalarKey] = Math.max(0, Number((this.systemicTelemetry[scalarKey] + scalarFlux).toFixed(4)));
        }
        this.systemicTelemetry.frameworkVectorPressure = Number(
            (this.systemicTelemetry.frameworkVectorPressure + vectorPressure).toFixed(4)
        );
    }

    _createSeededRng(seedInput = 1337) {
        let state = (Math.abs(Math.floor(Number(seedInput) || 1337)) % 2147483647) || 1337;
        return () => {
            state = (state * 48271) % 2147483647;
            return (state - 1) / 2147483646;
        };
    }

    registerSettlement(settlement) {
        if (!settlement || !settlement.id) return null;
        const tileX = settlement.tileX ?? Math.floor((settlement.xMiles || 0) / this.tileSizeMiles);
        const tileZ = settlement.tileZ ?? Math.floor((settlement.zMiles || 0) / this.tileSizeMiles);
        const record = {
            ...settlement,
            tileX,
            tileZ,
            tileKey: `${tileX},${tileZ}`,
            isAnchored: settlement.isAnchored ?? true,
            intact: true
        };
        this.settlements.set(record.id, record);
        return record;
    }

    registerTradeRoute(route) {
        if (!route || !route.id) return null;
        const record = { ...route, intact: true, disrupted: false };
        this.tradeRoutes.set(record.id, record);
        return record;
    }

    registerFieldActor(actor) {
        if (!actor || !actor.id) return null;
        const tileX = actor.tileX ?? Math.max(0, Math.min(this.gridWidthTiles - 1, Math.floor((actor.xMiles || 0) / this.tileSizeMiles)));
        const tileZ = actor.tileZ ?? Math.max(0, Math.min(this.gridHeightTiles - 1, Math.floor((actor.zMiles || 0) / this.tileSizeMiles)));
        const record = {
            id: actor.id,
            name: actor.name || `Actor ${actor.id}`,
            role: actor.role || 'ADVENTURER',
            faction: actor.faction || 'ORDER',
            alive: actor.alive ?? true,
            isInsideAnchoredVillage: Boolean(actor.isInsideAnchoredVillage),
            tileX,
            tileZ,
            tileKey: `${tileX},${tileZ}`,
            xMiles: actor.xMiles ?? (tileX * this.tileSizeMiles + 2.5),
            zMiles: actor.zMiles ?? (tileZ * this.tileSizeMiles + 2.5),
            isDisplacedByCascade: false,
            displacedFromTileKey: null,
            activeStatusVisuals: actor.activeStatusVisuals || {}
        };
        this.fieldActors.set(record.id, record);
        return record;
    }

    getTouchingNeighbors(tileX, tileZ) {
        const dirs = [
            { dx: 0, dz: -1 },
            { dx: 1, dz: 0 },
            { dx: 0, dz: 1 },
            { dx: -1, dz: 0 }
        ];
        const neighbors = [];
        for (const { dx, dz } of dirs) {
            const nx = tileX + dx;
            const nz = tileZ + dz;
            if (nx >= 0 && nx < this.gridWidthTiles && nz >= 0 && nz < this.gridHeightTiles) {
                neighbors.push({ tileX: nx, tileZ: nz, tileKey: `${nx},${nz}` });
            }
        }
        return neighbors;
    }

    verifyContiguousAdjacency(affectedTiles = [], epicenterKey = null) {
        if (!Array.isArray(affectedTiles) || affectedTiles.length === 0) return false;
        const keySet = new Set(affectedTiles.map(t => t.tileKey));
        const startKey = epicenterKey && keySet.has(epicenterKey) ? epicenterKey : affectedTiles[0].tileKey;

        const visited = new Set([startKey]);
        const queue = [startKey];

        while (queue.length > 0) {
            const curr = queue.shift();
            const [cx, cz] = curr.split(',').map(Number);
            for (const nb of this.getTouchingNeighbors(cx, cz)) {
                if (keySet.has(nb.tileKey) && !visited.has(nb.tileKey)) {
                    visited.add(nb.tileKey);
                    queue.push(nb.tileKey);
                }
            }
        }
        return visited.size === keySet.size;
    }

    triggerCascadeFromTile(epicenterTileX, epicenterTileZ, internalTriggerContext = {}) {
        const totalMapTiles = this.gridWidthTiles * this.gridHeightTiles;
        const startX = Math.max(0, Math.min(this.gridWidthTiles - 1, Math.floor(epicenterTileX)));
        const startZ = Math.max(0, Math.min(this.gridHeightTiles - 1, Math.floor(epicenterTileZ)));
        const epicenterKey = `${startX},${startZ}`;

        const currentWorldDay = internalTriggerContext.worldDay ?? (rootScope.EngineParams?.worldDay || 1);
        const dayIn14DayCycle = ((currentWorldDay - 1) % 14) + 1;
        const cascadeId = `cascade_${this._nextCascadeId++}_day_${currentWorldDay}`;
        const seed = (startX + 1) * 7919 + (startZ + 1) * 65537 + currentWorldDay * 101 + this._nextCascadeId * 31;
        const rng = this._createSeededRng(seed);

        const minTiles = Math.ceil(totalMapTiles * this.minSpreadRatio);
        const maxTiles = Math.floor(totalMapTiles * this.maxSpreadRatio);
        const targetTileCount = minTiles + Math.floor(rng() * (maxTiles - minTiles + 1));

        const affectedTilesMap = new Map();
        const frontierQueue = [];
        const frontierSet = new Set();

        const addShatteredTile = (tx, tz, parentKey, recursionWave) => {
            const key = `${tx},${tz}`;
            if (affectedTilesMap.has(key)) return;
            affectedTilesMap.set(key, {
                tileX: tx,
                tileZ: tz,
                tileKey: key,
                parentTileKey: parentKey,
                recursionWave,
                visualState: 'FRACTAL_SHATTERED',
                shatterAngleRad: Number(((rng() - 0.5) * Math.PI).toFixed(4)),
                fractalSubdivisions: 3 + Math.floor(rng() * 3)
            });

            for (const nb of this.getTouchingNeighbors(tx, tz)) {
                if (!affectedTilesMap.has(nb.tileKey) && !frontierSet.has(nb.tileKey)) {
                    frontierSet.add(nb.tileKey);
                    frontierQueue.push({
                        tileX: nb.tileX,
                        tileZ: nb.tileZ,
                        tileKey: nb.tileKey,
                        parentKey: key,
                        recursionWave: recursionWave + 1
                    });
                }
            }
        };

        addShatteredTile(startX, startZ, null, 0);

        while (affectedTilesMap.size < targetTileCount && frontierQueue.length > 0) {
            const pickIndex = Math.floor(rng() * frontierQueue.length);
            const nextCandidate = frontierQueue.splice(pickIndex, 1)[0];
            frontierSet.delete(nextCandidate.tileKey);
            addShatteredTile(nextCandidate.tileX, nextCandidate.tileZ, nextCandidate.parentKey, nextCandidate.recursionWave);
        }

        return this._finalizeCascade(
            cascadeId,
            currentWorldDay,
            dayIn14DayCycle,
            startX,
            startZ,
            epicenterKey,
            totalMapTiles,
            affectedTilesMap,
            rng,
            internalTriggerContext
        );
    }

    _displaceActorsInZone(affectedTiles, affectedTilesMap, rng, displacedVisualSpec) {
        const displacedActors = [];
        for (const actor of this.fieldActors.values()) {
            if (actor.isInsideAnchoredVillage || !affectedTilesMap.has(actor.tileKey)) continue;
            const originTileKey = actor.tileKey;
            const originTileX = actor.tileX;
            const originTileZ = actor.tileZ;

            let destTile = affectedTiles[Math.floor(rng() * affectedTiles.length)];
            if (affectedTiles.length > 1 && destTile.tileKey === originTileKey) {
                const alt = affectedTiles.filter(t => t.tileKey !== originTileKey);
                destTile = alt[Math.floor(rng() * alt.length)];
            }

            const newXMiles = Number((destTile.tileX * this.tileSizeMiles + rng() * this.tileSizeMiles).toFixed(2));
            const newZMiles = Number((destTile.tileZ * this.tileSizeMiles + rng() * this.tileSizeMiles).toFixed(2));

            actor.displacedFromTileKey = originTileKey;
            actor.tileX = destTile.tileX;
            actor.tileZ = destTile.tileZ;
            actor.tileKey = destTile.tileKey;
            actor.xMiles = newXMiles;
            actor.zMiles = newZMiles;
            actor.isDisplacedByCascade = true;
            if (displacedVisualSpec) {
                actor.activeStatusVisuals = {
                    ...actor.activeStatusVisuals,
                    FRACTAL_CASCADE_DISPLACED: { ...displacedVisualSpec }
                };
            }

            displacedActors.push({
                actorId: actor.id,
                actorName: actor.name,
                role: actor.role,
                faction: actor.faction,
                aliveAtDisplacement: actor.alive,
                originTileKey,
                originCoords: { tileX: originTileX, tileZ: originTileZ },
                displacedToTileKey: destTile.tileKey,
                displacedToCoords: { tileX: destTile.tileX, tileZ: destTile.tileZ, xMiles: newXMiles, zMiles: newZMiles }
            });
        }
        return displacedActors;
    }

    _finalizeCascade(cascadeId, currentWorldDay, dayIn14DayCycle, startX, startZ, epicenterKey, totalMapTiles, affectedTilesMap, rng, internalTriggerContext) {
        const affectedTiles = Array.from(affectedTilesMap.values());
        const affectedRatio = Number((affectedTiles.length / totalMapTiles).toFixed(4));

        const lightingSpec = applyTilesetLightingState('fractalCascadeShatter');
        const fractalMatSpec = getTilesetMaterial('fractalShatter');
        const displacedVisualSpec = getTilesetStatusVisual('FRACTAL_CASCADE_DISPLACED');

        const settlementsInZone = [];
        for (const settlement of this.settlements.values()) {
            if (affectedTilesMap.has(settlement.tileKey)) {
                settlement.intact = true;
                settlementsInZone.push(settlement.id);
            }
        }
        for (const route of this.tradeRoutes.values()) {
            route.intact = true;
            route.disrupted = false;
        }

        const displacedActors = this._displaceActorsInZone(affectedTiles, affectedTilesMap, rng, displacedVisualSpec);
        this._applyEngineLaw5Nudge('spatialStabilityScalar', -18.0);
        applyTilesetLightingState('normalCycle');

        const cascadeRecord = {
            cascadeId,
            worldDay: currentWorldDay,
            dayIn14DayCycle,
            globalShiftCycleAltered: false,
            epicenter: { tileX: startX, tileZ: startZ, tileKey: epicenterKey, tileSizeMiles: this.tileSizeMiles },
            spreadMetrics: {
                totalMapTiles,
                affectedTileCount: affectedTiles.length,
                affectedRatio,
                withinBounds25To45Percent: affectedRatio >= this.minSpreadRatio && affectedRatio <= this.maxSpreadRatio,
                allAffectedTilesContiguous: this.verifyContiguousAdjacency(affectedTiles, epicenterKey)
            },
            visualManifest: {
                wallType: 'BROKEN_FRACTAL_WALL',
                description: 'A jagged, twisting fractal wall erupts outward from the epicenter, shattering trees, soil, and air into recursive self-similar shards before collapsing back into dark forest.',
                lightingSpec,
                materialSpec: fractalMatSpec ? { baseColor: fractalMatSpec.baseColor, emissive: fractalMatSpec.emissive } : null,
                statusVisualSpec: displacedVisualSpec
            },
            preservationStatus: {
                villagesIntact: true,
                tradeRoutesIntact: true,
                settlementsInsideZonePreserved: settlementsInZone
            },
            displacedActors,
            affectedTiles,
            _hiddenForensicContext: internalTriggerContext._forensicRootCause || null
        };

        Object.defineProperty(cascadeRecord, '_hiddenForensicContext', { enumerable: false });
        this.activeCascades.push(cascadeRecord);

        rootScope.EventBus?.emit?.(
            'UI_LOG',
            `🟣 [CASCADE] A broken fractal wall erupted at Sector (${startX},${startZ}), twisting and shattering ${(affectedRatio * 100).toFixed(1)}% of the forest into recursive shards! Anchored villages and trade routes held, but ${displacedActors.length} field travelers were scattered across the fractured zone.`
        );
        rootScope.EventBus?.emit?.('CASCADE_COMPLETE', { cascade: cascadeRecord });

        let issuedQuests = null;
        if (rootScope.AdventurerGuildQuestSystem?.issueCascadeContracts) {
            issuedQuests = rootScope.AdventurerGuildQuestSystem.issueCascadeContracts(cascadeRecord);
        }

        return { ok: true, cascade: cascadeRecord, issuedQuests };
    }
}

rootScope.FractalCascadeSystem = rootScope.FractalCascadeSystem || new FractalCascadeSystem();
export default rootScope.FractalCascadeSystem;
