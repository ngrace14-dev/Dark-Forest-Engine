// === [MODULE: 03b_broken_reality_physics.js] — Phase 2.4: Dawn Shift, Denary Drift, 1% LOST, Cascade, Hydrology, Geometer & Weibull Void ===

const TileGrid5x5 = {
    COLS: 20,
    ROWS: 20,
    TILE_SPAN: Math.round((WORLD_SCALE.FOREST_RADIUS * 2) / 20), // 20x20 grid spans [-FOREST_RADIUS, +FOREST_RADIUS]
    visitedTiles: new Set(),
    lostActors: [],
    currentTileKey: '',
    onRoad: true,
    currentDenaryDrift: 1.0,
    // Strictly single, non-branching King's Chain (Link 0 Capital -> Link 19 Terminus)
    roadLinks: CHAIN_ORDER_IDS.slice(0, -1).map((id, idx) => [id, CHAIN_ORDER_IDS[idx + 1]]),

    toTile(x, z) {
        const halfSpan = WORLD_SCALE.FOREST_RADIUS;
        const tx = Math.max(0, Math.min(this.COLS - 1, Math.floor((x + halfSpan) / this.TILE_SPAN)));
        const tz = Math.max(0, Math.min(this.ROWS - 1, Math.floor((z + halfSpan) / this.TILE_SPAN)));
        return { tx, tz, key: `${tx},${tz}` };
    },

    tileCenter(tx, tz) {
        const halfSpan = WORLD_SCALE.FOREST_RADIUS;
        return {
            x: -halfSpan + (tx + 0.5) * this.TILE_SPAN,
            z: -halfSpan + (tz + 0.5) * this.TILE_SPAN
        };
    },

    isPointOnAnchoredRoad(x, z) {
        const layoutCfgs = (typeof EMBEDDED_SETTLEMENT_LAYOUTS !== 'undefined') ? (EMBEDDED_SETTLEMENT_LAYOUTS.settlements || {}) : null;
        for (const s of CHAINED_SETTLEMENTS_20) {
            const br = (typeof ActorCategorySystem !== 'undefined') ? ActorCategorySystem.getSettlementBarrierRadius(s, layoutCfgs) : 70;
            if (Math.hypot(x - s.x, z - s.z) <= br) return true;
        }
        for (const [aId, bId] of this.roadLinks) {
            const a = CHAINED_SETTLEMENTS_20.find(h => h.id === aId);
            const b = CHAINED_SETTLEMENTS_20.find(h => h.id === bId);
            if (!a || !b) continue;
            const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz;
            if (len2 <= 0) continue;
            const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2));
            const px = a.x + t * dx, pz = a.z + t * dz;
            if (Math.hypot(x - px, z - pz) <= 14.2) return true;
        }
        return false;
    },

    isAnchoredRoadOrVillage(tx, tz) {
        const halfSpan = WORLD_SCALE.FOREST_RADIUS;
        const minX = -halfSpan + tx * this.TILE_SPAN;
        const maxX = minX + this.TILE_SPAN;
        const minZ = -halfSpan + tz * this.TILE_SPAN;
        const maxZ = minZ + this.TILE_SPAN;
        const layoutCfgs = (typeof EMBEDDED_SETTLEMENT_LAYOUTS !== 'undefined') ? (EMBEDDED_SETTLEMENT_LAYOUTS.settlements || {}) : null;
        // Check if any anchored settlement falls inside or touches this 5x5-mile tile
        for (const s of CHAINED_SETTLEMENTS_20) {
            const cx = Math.max(minX, Math.min(maxX, s.x));
            const cz = Math.max(minZ, Math.min(maxZ, s.z));
            const br = (typeof ActorCategorySystem !== 'undefined') ? ActorCategorySystem.getSettlementBarrierRadius(s, layoutCfgs) : 70;
            if (Math.hypot(s.x - cx, s.z - cz) <= br) return true;
        }
        // Check if any road chain segment crosses this tile
        for (const [aId, bId] of this.roadLinks) {
            const a = CHAINED_SETTLEMENTS_20.find(h => h.id === aId);
            const b = CHAINED_SETTLEMENTS_20.find(h => h.id === bId);
            if (!a || !b) continue;
            for (let step = 0; step <= 8; step++) {
                const u = step / 8;
                const px = a.x + (b.x - a.x) * u;
                const pz = a.z + (b.z - a.z) * u;
                if (px >= minX - 12 && px <= maxX + 12 && pz >= minZ - 12 && pz <= maxZ + 12) return true;
            }
        }
        return false;
    },

    // The Forest stretches the protected road: between settlements every step gains a tenth of
    // the ground. The woods and the settlements themselves are true distance.
    roadStretch(x, z) {
        if (typeof Opening !== 'undefined' && Opening.active) return 1.0;
        if (!this.isPointOnAnchoredRoad(x, z)) return 1.0;
        const layoutCfgs = (typeof EMBEDDED_SETTLEMENT_LAYOUTS !== 'undefined') ? (EMBEDDED_SETTLEMENT_LAYOUTS.settlements || {}) : null;
        for (const s of CHAINED_SETTLEMENTS_20) {
            const br = (typeof ActorCategorySystem !== 'undefined') ? ActorCategorySystem.getSettlementBarrierRadius(s, layoutCfgs) : 70;
            if (Math.hypot(x - s.x, z - s.z) <= br) return 1.0;
        }
        return 10.0;
    },

    computeDenaryDrift(x, z) {
        this.onRoad = this.isPointOnAnchoredRoad(x, z);
        this.currentDenaryDrift = this.roadStretch(x, z);
        return this.currentDenaryDrift;
    },

    evaluateTileEntry(tx, tz, rngVal = Math.random()) {
        const key = `${tx},${tz}`;
        const isNew = !this.visitedTiles.has(key);
        this.visitedTiles.add(key);
        this.currentTileKey = key;
        if (!isNew || this.isAnchoredRoadOrVillage(tx, tz)) return { spawnedLost: false, reason: isNew ? 'ROAD_OR_VILLAGE_BLOCKED' : 'ALREADY_VISITED' };
        if (rngVal < 0.01) {
            const c = this.tileCenter(tx, tz);
            const actor = {
                id: `LOST-${this.lostActors.length + 1}`,
                name: `Lost Wayfarer #${this.lostActors.length + 1}`,
                tx, tz, x: c.x, z: c.z, rescued: false
            };
            this.lostActors.push(actor);
            return { spawnedLost: true, actor };
        }
        return { spawnedLost: false, reason: 'ROLL_MISS' };
    },

    rescueNearestLost(x, z) {
        for (const a of this.lostActors) {
            if (!a.rescued && Math.hypot(a.x - x, a.z - z) < 22) {
                a.rescued = true;
                GameState.tallies += 18;
                GameState.storyDensity += 3;
                return a;
            }
        }
        return null;
    }
};

const FloraSystem = {
    species: [
        { id: 'ironwood', name: 'Ironwood Heartwood', house: 'oakheart', yieldItem: 'Ironwood Bark', color: 0x65a30d, rockColor: 0x574c3e, shape: 'nugget' },
        { id: 'pale_cap', name: 'Pale-Cap Mushroom', house: 'bleak', yieldItem: 'Pale-Cap Binder', color: 0x67e8f9, rockColor: 0x475569, shape: 'crystal' },
        { id: 'siphon_vine', name: 'Siphon-Vine Tendril', house: 'widow', yieldItem: 'Cold Vine Resin', color: 0xa855f7, rockColor: 0x4c445c, shape: 'crystal' },
        { id: 'swamp_root', name: 'Mire Swamp-Root', house: 'mire', yieldItem: 'Toxic Root Extract', color: 0x22c55e, rockColor: 0x3f4d43, shape: 'nugget' }
    ],
    nodes: [],
    harvestedCount: 0,

    respawnAll() {
        this.nodes = [];
        const seed = GameState.shiftCount * 131 + 17;
        for (let i = 0; i < 140; i++) {
            const sp = this.species[i % this.species.length];
            let ang = ((i * 137.5 + seed) % 360) * Math.PI / 180;
            let rad = i < 28 ? (36 + ((i * 23 + seed) % 240)) : (260 + ((i * 97 + seed) % (WORLD_SCALE.FOREST_RADIUS - 300)));
            let fx = Math.round(Math.cos(ang) * rad);
            let fz = Math.round(Math.sin(ang) * rad);
            for (let attempt = 0; attempt < 24 && TileGrid5x5.isPointOnAnchoredRoad(fx, fz); attempt++) {
                ang += 0.42;
                rad += 18;
                fx = Math.round(Math.cos(ang) * rad);
                fz = Math.round(Math.sin(ang) * rad);
            }
            this.nodes.push({
                id: `FLORA-${i + 1}`, ...sp,
                typeId: sp.id,
                x: fx,
                z: fz,
                hp: 100, maxHp: 100, maxHits: 4, crackStage: 0, mercyTimer: 0,
                harvested: false
            });
        }
    },

    findNearest(x, z, maxDist = 16) {
        let best = null, bestD = maxDist;
        for (const n of this.nodes) {
            if (n.harvested) continue;
            const d = Math.hypot(n.x - x, n.z - z);
            if (d < bestD) { bestD = d; best = n; }
        }
        return best;
    },

    strikeNearest(x, z, dmg = 25, maxDist = 8.5) {
        const n = this.findNearest(x, z, maxDist);
        if (!n) return null;
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : {};
        if (typeof GatheringAndHitboxEngine !== 'undefined') {
            const res = GatheringAndHitboxEngine.applyGatheringStrike(n, {
                damage: dmg,
                layers: {
                    ...GatheringAndHitboxEngine.DEFAULT_LAYERS,
                    cracks: fx.oreCracksEnabled !== false,
                    oreGlints: fx.oreGlintsEnabled !== false,
                    mercyFrames: Boolean(fx.mercyFramesEnabled),
                    impactFrame: Boolean(fx.impactFrameEnabled)
                }
            });
            if (res.broken) {
                this.harvestedCount++;
                GameState.tallies += (res.loot?.tallies || 10);
                SkillEngine.evolveInField('gatherer', 2.5);
            }
            return { node: n, ...res };
        }
        n.hp = Math.max(0, (n.hp ?? 100) - dmg);
        const broken = n.hp <= 0;
        if (broken) {
            n.harvested = true;
            this.harvestedCount++;
            GameState.tallies += 10;
            SkillEngine.evolveInField('gatherer', 2.5);
        }
        return { node: n, hit: true, broken, immune: false, damage: dmg, hp: n.hp, maxHp: n.maxHp || 100, hpFrac: n.hp / (n.maxHp || 100), clinkPitch: 1.0 };
    },

    harvestNearest(x, z) {
        const n = this.findNearest(x, z, 16);
        if (n) {
            n.hp = 0;
            n.harvested = true;
            this.harvestedCount++;
            GameState.tallies += 10;
            SkillEngine.evolveInField('gatherer', 2.5);
            return n;
        }
        return null;
    }
};
FloraSystem.respawnAll();

const FractalCascadeSystem = {
    MASS_DEATH_THRESHOLD: 5,
    tileDeaths: {},
    cascades: [],
    guildContracts: [],

    recordTileMortality(tx, tz, count = 1) {
        const key = `${tx},${tz}`;
        this.tileDeaths[key] = (this.tileDeaths[key] || 0) + count;
        if (this.tileDeaths[key] >= this.MASS_DEATH_THRESHOLD) {
            this.tileDeaths[key] = 0;
            return this.triggerCascade(tx, tz);
        }
        return null;
    },

    triggerCascade(epicenterTx, epicenterTz) {
        const totalTiles = TileGrid5x5.COLS * TileGrid5x5.ROWS; // 400
        const targetCount = Math.floor(totalTiles * 0.34); // strictly inside 25%..45%
        const affected = new Set([`${epicenterTx},${epicenterTz}`]);
        const queue = [[epicenterTx, epicenterTz]];
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        while (queue.length && affected.size < targetCount) {
            const [cx, cz] = queue.shift();
            for (const [dx, dz] of dirs) {
                if (affected.size >= targetCount) break;
                const nx = cx + dx, nz = cz + dz;
                if (nx < 0 || nx >= TileGrid5x5.COLS || nz < 0 || nz >= TileGrid5x5.ROWS) continue;
                const k = `${nx},${nz}`;
                if (!affected.has(k)) {
                    affected.add(k);
                    queue.push([nx, nz]);
                }
            }
        }
        const ratio = Number((affected.size / totalTiles).toFixed(4));
        const displacedCenter = TileGrid5x5.tileCenter((epicenterTx + 2) % TileGrid5x5.COLS, (epicenterTz + 2) % TileGrid5x5.ROWS);
        const displacedActor = {
            id: `CASCADE-LOST-${TileGrid5x5.lostActors.length + 1}`,
            name: `Cascade-Displaced Scout #${TileGrid5x5.lostActors.length + 1}`,
            tx: (epicenterTx + 2) % TileGrid5x5.COLS, tz: (epicenterTz + 2) % TileGrid5x5.ROWS,
            x: displacedCenter.x, z: displacedCenter.z, rescued: false
        };
        TileGrid5x5.lostActors.push(displacedActor);

        const cascade = {
            id: `CASCADE-${this.cascades.length + 1}`,
            epicenter: `${epicenterTx},${epicenterTz}`,
            affectedTiles: Array.from(affected),
            affectedRatio: ratio,
            preservedDay: GameState.day,
            preservedClock: GameState.clock
        };
        this.cascades.unshift(cascade);

        const recId = `GUILD-REC-${this.guildContracts.length + 1}`;
        const invId = `GUILD-INV-${this.guildContracts.length + 2}`;
        this.guildContracts.unshift(
            { id: invId, kind: 'FORENSIC_INVESTIGATION', title: `Forensic Audit of Cascade ${cascade.id}`, epicenter: cascade.epicenter, rewardTallies: 65, resolved: false },
            { id: recId, kind: 'SEARCH_AND_RECOVERY', title: `Recover ${displacedActor.name}`, targetId: displacedActor.id, rewardTallies: 45, resolved: false }
        );
        return cascade;
    },

    resolveContract(contractId) {
        const c = this.guildContracts.find(x => x.id === contractId);
        if (!c || c.resolved) return null;
        c.resolved = true;
        GameState.tallies += c.rewardTallies;
        if (c.kind === 'FORENSIC_INVESTIGATION') {
            return CompactedHistoryEngine.mintFactPacket(
                'GUILD_FORENSICS',
                `Fractal Cascade ${c.epicenter} Dossier`,
                `5-Property Dossier [Source:Guild | Owner:Order | Value:${c.rewardTallies} | Cost:High | Risk:Shear] — Localized mortality ruptured 4D tissue.`,
                'SURFACE_VILLAGES',
                'OBSERVATIONAL_TRUTH'
            );
        }
        const actor = TileGrid5x5.lostActors.find(a => a.id === c.targetId);
        if (actor) actor.rescued = true;
        return actor || c;
    }
};

const _wraithSeat = CHAINED_SETTLEMENTS_20.find(s => s.id === 'wraith') || { x: 574, z: 1061 };
const _lakeX = Math.round(_wraithSeat.x * 1.15);
const _lakeZ = Math.round(_wraithSeat.z * 1.15);
const _fr = WORLD_SCALE.FOREST_RADIUS;
const OrphicHydrology = {
    idealBlueprintActive: true,
    greatLakeSink: { x: _lakeX, z: _lakeZ, radius: Math.round(_fr * 0.11) },
    tectonicVectors: [
        { id: 'TV_NW', name: 'Terminus North-West Crest', sx: -Math.round(_fr * 0.725), sz: -Math.round(_fr * 0.825), dx: _lakeX, dz: _lakeZ },
        { id: 'TV_NE', name: 'Ashen Caldera Spur', sx: Math.round(_fr * 0.76), sz: -Math.round(_fr * 0.79), dx: _lakeX, dz: _lakeZ },
        { id: 'TV_SW', name: 'Drowned Trench Fault', sx: -Math.round(_fr * 0.79), sz: Math.round(_fr * 0.73), dx: _lakeX, dz: _lakeZ },
        { id: 'TV_SE', name: 'Mire Lowland Sluice', sx: Math.round(_fr * 0.74), sz: Math.round(_fr * 0.76), dx: _lakeX, dz: _lakeZ }
    ],
    duneInfinityFeeds: [
        { id: 'IF_NORTH_WEST', name: 'Dune Infinity Feed Alpha', sx: -Math.round(_fr * 0.475), sz: -Math.round(WORLD_SCALE.MOUNTAIN_OUTER_RADIUS * 1.06), target: 'Horizon Silt-Lock' },
        { id: 'IF_NORTH_EAST', name: 'Dune Infinity Feed Beta', sx: Math.round(_fr * 0.475), sz: -Math.round(WORLD_SCALE.MOUNTAIN_OUTER_RADIUS * 1.06), target: 'Horizon Silt-Lock' }
    ],
    tidewaterSurgeMult: 1.0
};

const GeometerSystem = {
    isHostView: true,
    geologicalDissonance: 0.25,
    manifested: false,
    calcificationStage: 0, // 1..4
    slain: false,
    entropyMultiplier: 1.0,
    x: 42,
    z: -48,
    stageDialogues: [
        'Stage 1 (Survey): "Every river vector obeys the ideal triangulation."',
        'Stage 2 (Fractured Lattice): "My compass fractures—bedrock refuses Euclidean lines."',
        'Stage 3 (Living Granite): "Skin turns to survey-stone; the Great Lake pulls my joints."',
        'Stage 4 (Absolute Calcification): "I am the blueprint\'s final seam. Sever me and drown."'
    ],

    setDissonance(val) {
        this.geologicalDissonance = Math.max(0, Math.min(1, Number(val)));
        if (this.geologicalDissonance > 0.65 && !this.slain) {
            this.manifested = true;
            this.calcificationStage = Math.min(4, Math.max(1, Math.ceil((this.geologicalDissonance - 0.60) * 10)));
        }
        return { manifested: this.manifested, stage: this.calcificationStage };
    },

    getHostVisibleState(isHost = this.isHostView) {
        if (!isHost) return { visible: false, reason: 'HOST_ONLY_REDACTED' };
        return {
            visible: this.manifested && !this.slain,
            stage: this.calcificationStage,
            dialogue: this.calcificationStage > 0 ? this.stageDialogues[this.calcificationStage - 1] : '',
            dissonance: this.geologicalDissonance
        };
    },

    slayGeometer() {
        if (this.slain) return { ok: false };
        this.slain = true;
        this.manifested = false;
        OrphicHydrology.idealBlueprintActive = false;
        OrphicHydrology.tidewaterSurgeMult = 2.5;
        this.entropyMultiplier = 10.0;
        CompactedHistoryEngine.mintFactPacket(
            'GEOMETER_DEATH',
            'The Geometer Slain (Blueprint Wiped)',
            'Ideal Geological Blueprint erased! 10x Entropy Multiplier & 2.5x Tidewater Storm Surge active.',
            'HOUSE_TERMINUS',
            'SUPPRESSED_ROOT'
        );
        return { ok: true, entropyMultiplier: this.entropyMultiplier, tidewaterSurgeMult: OrphicHydrology.tidewaterSurgeMult };
    }
};

const MicroPhysicsAndVoid = {
    materials: {
        Ironbark: { density: 85, hardness: 72 },
        Basalt: { density: 95, hardness: 92 },
        'Siphon-Resin': { density: 42, hardness: 28 },
        'Gloom-Glass': { density: 64, hardness: 88 }
    },
    materialPermutations: [],
    phaseBreaches: [],
    corruptionZones: [],
    voidTaint: 0.0,
    weibullBloomMult: 1.0,
    shatterCount: 0,
    voidFractures: [],

    rollMaterialPermutation(rngVal = Math.random()) {
        if (rngVal >= 1e-5) return null;
        const keys = Object.keys(this.materials);
        const a = keys[Math.floor((rngVal * 1e7) % keys.length)];
        const b = keys[(keys.indexOf(a) + 1) % keys.length];
        const tmpD = this.materials[a].density;
        this.materials[a].density = this.materials[b].density;
        this.materials[b].density = tmpD;
        const evt = { id: `PERM-${this.materialPermutations.length + 1}`, pair: `${a} <-> ${b}`, prop: 'density' };
        this.materialPermutations.unshift(evt);
        return evt;
    },

    rollPhaseShiftBreach(rngVal = Math.random(), targetX = GameState.x, targetZ = GameState.z) {
        if (rngVal >= 1e-7) return null;
        const destX = Math.round(((rngVal * 1e9) % 240) - 120);
        const destZ = Math.round(((rngVal * 7e8) % 240) - 120);
        const tile = TileGrid5x5.toTile(destX, destZ);
        const breach = { id: `BREACH-${this.phaseBreaches.length + 1}`, isSolid: false, from: [Math.round(targetX), Math.round(targetZ)], to: [destX, destZ] };
        this.phaseBreaches.unshift(breach);
        this.corruptionZones.unshift({ centerTx: tile.tx, centerTz: tile.tz, span: '5x5', radiusTiles: 2 });
        GameState.x = destX;
        GameState.z = destZ;
        return breach;
    },

    addVoidTaint(delta = 0.18, u = 0.72) {
        this.voidTaint = Math.max(0, Math.min(1.0, Number((this.voidTaint + delta).toFixed(3))));
        const k = 1.8, lam = 1.0 + this.voidTaint * 2.4;
        const safeU = Math.max(0.05, Math.min(0.99, u));
        this.weibullBloomMult = Number((1.0 + lam * Math.pow(-Math.log(1 - safeU), 1 / k)).toFixed(2));
        if (this.voidTaint >= 1.0) {
            return this.triggerShatterEvent();
        }
        return { shattered: false, voidTaint: this.voidTaint, weibullBloomMult: this.weibullBloomMult };
    },

    triggerShatterEvent() {
        this.shatterCount++;
        this.voidTaint = 0.25;
        const anomaly = { id: `VOID-FRAC-${this.voidFractures.length + 1}`, x: Math.round(GameState.x), z: Math.round(GameState.z), intensity: this.weibullBloomMult };
        this.voidFractures.unshift(anomaly);
        CompactedHistoryEngine.mintFactPacket('VOID_SHATTER', 'Terminal Void Shatter Event', `Taint hit 1.0; spawned ${anomaly.id} at (${anomaly.x},${anomaly.z}).`, 'THE_ORB_DUNE', 'SUPPRESSED_ROOT');
        return { shattered: true, anomaly };
    },

    corruptLabel(label, isHost = GeometerSystem.isHostView) {
        if (!isHost || this.voidTaint < 0.35) return label;
        return String(label).replace(/[aeiou]/gi, (ch, idx) => (idx % 2 === 0 && this.voidTaint >= 0.65) ? 'ø' : ch);
    }
};

