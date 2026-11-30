// ============================================================================
// Dark Forest Engine - 5x5 Mile Tile Mass-Death Monitor (Hidden Cascade Catalyst)
// File: src/systems/death_monitor.js
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export class DeathMonitorSystem {
    constructor(options = {}) {
        this.tileSizeMiles = options.tileSizeMiles || 5.0;
        this.gridWidthTiles = options.gridWidthTiles || 20;
        this.gridHeightTiles = options.gridHeightTiles || 20;

        this._internalThreshold = options.massDeathThreshold || 25;
        this._tileLedger = new Map();
        this._cascadeCallback = options.onCascadeTriggered || null;

        Object.defineProperty(this, '_tileLedger', { enumerable: false });
        Object.defineProperty(this, '_internalThreshold', { enumerable: false });

        if (rootScope.EventBus?.on) {
            rootScope.EventBus.on('ENTITY_DEATH', (payload) => this._handleEntityDeathEvent(payload));
            rootScope.EventBus.on('BATTLE_MASS_CASUALTIES', (payload) => this._handleMassCasualtyEvent(payload));
        }
    }

    bindCascadeSystem(cascadeSystem) {
        this._cascadeCallback = (epicenterTile, hiddenContext) => {
            if (cascadeSystem && typeof cascadeSystem.triggerCascadeFromTile === 'function') {
                return cascadeSystem.triggerCascadeFromTile(epicenterTile.tileX, epicenterTile.tileZ, hiddenContext);
            }
            return null;
        };
    }

    worldMilesToTile(xMiles = 0, zMiles = 0) {
        const rawX = Math.floor(Number(xMiles) / this.tileSizeMiles);
        const rawZ = Math.floor(Number(zMiles) / this.tileSizeMiles);
        const tileX = Math.max(0, Math.min(this.gridWidthTiles - 1, rawX));
        const tileZ = Math.max(0, Math.min(this.gridHeightTiles - 1, rawZ));
        return {
            tileX,
            tileZ,
            tileKey: `${tileX},${tileZ}`,
            boundsMiles: {
                minX: tileX * this.tileSizeMiles,
                maxX: (tileX + 1) * this.tileSizeMiles,
                minZ: tileZ * this.tileSizeMiles,
                maxZ: (tileZ + 1) * this.tileSizeMiles
            }
        };
    }

    recordDeaths({ xMiles = null, zMiles = null, tileX = null, tileZ = null, count = 1, cause = 'UNSPECIFIED', faction = 'UNKNOWN', day = null } = {}) {
        const deathCount = Math.max(1, Math.floor(Number(count) || 1));
        const resolvedTile = (typeof tileX === 'number' && typeof tileZ === 'number')
            ? {
                tileX: Math.max(0, Math.min(this.gridWidthTiles - 1, Math.floor(tileX))),
                tileZ: Math.max(0, Math.min(this.gridHeightTiles - 1, Math.floor(tileZ))),
                tileKey: `${Math.max(0, Math.min(this.gridWidthTiles - 1, Math.floor(tileX)))},${Math.max(0, Math.min(this.gridHeightTiles - 1, Math.floor(tileZ)))}`
            }
            : this.worldMilesToTile(xMiles ?? 0, zMiles ?? 0);

        const currentDay = day ?? (rootScope.EngineParams?.worldDay || 1);
        let entry = this._tileLedger.get(resolvedTile.tileKey);
        if (!entry) {
            entry = {
                tileX: resolvedTile.tileX,
                tileZ: resolvedTile.tileZ,
                tileKey: resolvedTile.tileKey,
                accumulatedDeaths: 0,
                lastDeathDay: currentDay,
                recentCauses: [],
                recentFactions: new Set(),
                cascadesTriggeredCount: 0
            };
            this._tileLedger.set(resolvedTile.tileKey, entry);
        }

        entry.accumulatedDeaths += deathCount;
        entry.lastDeathDay = currentDay;
        if (cause && !entry.recentCauses.includes(cause)) entry.recentCauses.push(cause);
        if (faction) entry.recentFactions.add(faction);

        if (entry.accumulatedDeaths >= Math.ceil(this._internalThreshold * 0.75) && entry.accumulatedDeaths < this._internalThreshold) {
            rootScope.EventBus?.emit?.('UI_LOG', '🔮 [OMEN] The air above this sector tastes of cold iron; the geometry of the tree-shadows refuses to align.');
        }

        if (entry.accumulatedDeaths >= this._internalThreshold) {
            const triggerSnapshot = {
                epicenterTileX: entry.tileX,
                epicenterTileZ: entry.tileZ,
                epicenterTileKey: entry.tileKey,
                tileDimensionMiles: `${this.tileSizeMiles}x${this.tileSizeMiles}`,
                triggerDayInCycle: ((currentDay - 1) % 14) + 1,
                worldDay: currentDay,
                _forensicRootCause: {
                    concentratedMortalityCount: entry.accumulatedDeaths,
                    causes: [...entry.recentCauses],
                    involvedFactions: Array.from(entry.recentFactions)
                }
            };

            entry.accumulatedDeaths = 0;
            entry.recentCauses = [];
            entry.recentFactions.clear();
            entry.cascadesTriggeredCount += 1;

            let cascadeResult = null;
            if (typeof this._cascadeCallback === 'function') {
                cascadeResult = this._cascadeCallback(
                    { tileX: entry.tileX, tileZ: entry.tileZ, tileKey: entry.tileKey },
                    triggerSnapshot
                );
            } else if (rootScope.FractalCascadeSystem?.triggerCascadeFromTile) {
                cascadeResult = rootScope.FractalCascadeSystem.triggerCascadeFromTile(
                    entry.tileX,
                    entry.tileZ,
                    triggerSnapshot
                );
            }

            return { recorded: true, tileKey: entry.tileKey, cascadeTriggered: true, cascadeResult };
        }

        return { recorded: true, tileKey: entry.tileKey, cascadeTriggered: false, cascadeResult: null };
    }

    _handleEntityDeathEvent(payload = {}) {
        const victim = payload.victim || payload;
        const pos = victim?.position || victim?.visual?.position || { x: 0, z: 0 };
        this.recordDeaths({
            xMiles: pos.x || 0,
            zMiles: pos.z || 0,
            count: payload.count || 1,
            cause: payload.cause || 'COMBAT_ATTRITION',
            faction: victim?.faction || victim?.def?.faction || 'UNKNOWN'
        });
    }

    _handleMassCasualtyEvent(payload = {}) {
        this.recordDeaths({
            xMiles: payload.xMiles ?? null,
            zMiles: payload.zMiles ?? null,
            tileX: payload.tileX ?? null,
            tileZ: payload.tileZ ?? null,
            count: payload.deaths || payload.count || 1,
            cause: payload.cause || 'MASS_ENGAGEMENT',
            faction: payload.faction || 'CONTESTED'
        });
    }

    getPublicObservatoryState() {
        return {
            tileGridSpec: `${this.tileSizeMiles}mi x ${this.tileSizeMiles}mi`,
            totalGridTiles: this.gridWidthTiles * this.gridHeightTiles,
            anomalyMonitoring: 'ACTIVE_OPAQUE'
        };
    }
}

rootScope.DeathMonitorSystem = rootScope.DeathMonitorSystem || new DeathMonitorSystem();
export default rootScope.DeathMonitorSystem;
