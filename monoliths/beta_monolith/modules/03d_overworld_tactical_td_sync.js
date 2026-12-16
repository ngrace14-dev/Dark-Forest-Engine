// === [MODULE: 03d_overworld_tactical_td_sync.js] — Phase 2.6: 4000x4000 Overworld, 20x20 Cyan-Blip Grid, 6-Stage Facility & TD/Sync ===

const Overworld4000System = {
    MAP_SIZE: 4000,
    SQ_MILES: 500000,
    campX: 2000,
    campY: 2000,
    partyX: 2000,
    partyY: 2000,
    suppliesDays: 3.0,
    returningToCamp: false,
    returnTrekHoursRemaining: 0,
    marchLog: [],

    marchTo(targetX, targetY) {
        const tx = Math.max(0, Math.min(this.MAP_SIZE, Number(targetX)));
        const ty = Math.max(0, Math.min(this.MAP_SIZE, Number(targetY)));
        const distPx = Math.hypot(tx - this.partyX, ty - this.partyY);
        const worldX = ((tx - 2000) / 2000) * WORLD_SCALE.FOREST_RADIUS;
        const worldZ = ((ty - 2000) / 2000) * WORLD_SCALE.FOREST_RADIUS;
        const drift = TileGrid5x5.computeDenaryDrift(worldX, worldZ);
        const supplyBurn = Number(((distPx / 450) * (0.4 + drift * 0.12)).toFixed(2));
        this.partyX = tx;
        this.partyY = ty;
        this.suppliesDays = Math.max(0, Number((this.suppliesDays - supplyBurn).toFixed(2)));
        this.marchLog.unshift(`Marched to (${tx}, ${ty}) • Drift ${drift}x • Burned ${supplyBurn}d supplies`);
        if (this.suppliesDays <= 0) {
            return this.triggerAutoReturnTrek(drift);
        }
        return { arrived: true, partyX: this.partyX, partyY: this.partyY, suppliesDays: this.suppliesDays, returningToCamp: false };
    },

    triggerAutoReturnTrek(drift = 1.0) {
        const distFromCamp = Math.hypot(this.partyX - this.campX, this.partyY - this.campY);
        this.returningToCamp = true;
        this.returnTrekHoursRemaining = Math.max(2, Math.round((distFromCamp / 180) * (1 + drift * 0.15)));
        return {
            arrived: false,
            returningToCamp: true,
            returnTrekHoursRemaining: this.returnTrekHoursRemaining,
            suppliesDays: 0
        };
    },

    stepReturnTrek(hours = 2) {
        if (!this.returningToCamp) return { completed: false };
        this.returnTrekHoursRemaining = Math.max(0, this.returnTrekHoursRemaining - hours);
        this.partyX += (this.campX - this.partyX) * 0.5;
        this.partyY += (this.campY - this.partyY) * 0.5;
        if (this.returnTrekHoursRemaining <= 0) {
            this.partyX = this.campX;
            this.partyY = this.campY;
            this.returningToCamp = false;
            this.suppliesDays = 3.0;
            this.marchLog.unshift('Auto-return trek reached Camp (2000, 2000) — Supplies restored to 3.0d.');
            return { completed: true, suppliesDays: 3.0 };
        }
        return { completed: false, returnTrekHoursRemaining: this.returnTrekHoursRemaining };
    }
};

const TacticalSector20x20 = {
    GRID: 20,
    active: false,
    cyanBlips: [
        { id: 'blip_1', name: 'Vanguard Alpha', gx: 3, gy: 10, hp: 100, stealthCover: false },
        { id: 'blip_2', name: 'Outrider Beta', gx: 5, gy: 12, hp: 100, stealthCover: true }
    ],
    enemies: [
        { id: 'en_1', name: 'Shadowfen Retort Specialist', isAdvanced: true, houseId: 'shadowfen', gx: 12, gy: 10, hp: 60 },
        { id: 'en_2', name: 'Chancery Patrol Guard', isAdvanced: false, houseId: 'aethel', gx: 14, gy: 12, hp: 45 }
    ],
    exploredCells: new Set(),
    prisoners: [],

    openScoutSector() {
        this.active = true;
        this.recomputeFogOfWar();
        return { grid: 20, blips: this.cyanBlips.length, exploredCount: this.exploredCells.size };
    },

    recomputeFogOfWar() {
        this.exploredCells.clear();
        for (const b of this.cyanBlips) {
            const r = b.stealthCover ? 3 : 4;
            for (let dy = -r; dy <= r; dy++) {
                for (let dx = -r; dx <= r; dx++) {
                    if (dx * dx + dy * dy > r * r) continue;
                    const nx = b.gx + dx, ny = b.gy + dy;
                    if (nx >= 0 && nx < this.GRID && ny >= 0 && ny < this.GRID) this.exploredCells.add(`${nx},${ny}`);
                }
            }
        }
        return this.exploredCells.size;
    },

    moveBlip(blipId, gx, gy, stealthCover = false) {
        const b = this.cyanBlips.find(x => x.id === blipId);
        if (!b) return null;
        b.gx = Math.max(0, Math.min(19, gx));
        b.gy = Math.max(0, Math.min(19, gy));
        b.stealthCover = stealthCover;
        this.recomputeFogOfWar();
        return b;
    },

    crossfireAttack(enemyId) {
        const en = this.enemies.find(e => e.id === enemyId);
        if (!en) return null;
        const flankers = this.cyanBlips.filter(b => Math.hypot(b.gx - en.gx, b.gy - en.gy) <= 6).length;
        const dmg = 22 * Math.max(1, flankers);
        en.hp = Math.max(0, en.hp - dmg);
        SkillEngine.evolveInField('MELEE_ATT', 2.0);
        return { enemyId, dmg, flankers, remainingHp: en.hp };
    },

    supplyRaid() {
        GameState.fuel += 2;
        Overworld4000System.suppliesDays = Math.min(3.0, Number((Overworld4000System.suppliesDays + 1.0).toFixed(2)));
        GameState.heat = Math.min(600, GameState.heat + 35);
        return { fuelGained: 2, suppliesDays: Overworld4000System.suppliesDays, heat: GameState.heat };
    },

    kidnapAdvancedUnit(enemyId) {
        const idx = this.enemies.findIndex(e => e.id === enemyId);
        if (idx === -1) return { ok: false, reason: 'Target not found' };
        const en = this.enemies[idx];
        if (!en.isAdvanced) return { ok: false, reason: 'Only Advanced Specialists can be kidnapped into the Inquest Chamber.' };
        this.enemies.splice(idx, 1);
        const prisoner = {
            id: `PRIS-${this.prisoners.length + 1}`,
            name: en.name,
            houseId: en.houseId,
            interrogated: false
        };
        this.prisoners.push(prisoner);
        return { ok: true, prisoner };
    }
};

const FacilityGrid6Stage = {
    slots: [
        { id: 'watchtower', name: 'Runic Watchtower', stage: 1, mountHeightM: 3.8, built: true, guardsAssigned: 2 },
        { id: 'palisade', name: 'Reinforced Palisade', stage: 2, mountHeightM: 1.6, built: true, guardsAssigned: 4 },
        { id: 'ocp_post', name: 'OCP Containment Post', stage: 3, mountHeightM: 1.2, built: false, guardsAssigned: 0 },
        { id: 'retort_crucible', name: 'Retort / Fuel Crucible', stage: 4, mountHeightM: 0, built: false, guardsAssigned: 0 },
        { id: 'spatial_armory', name: 'Spatial Armory', stage: 5, mountHeightM: 0, built: false, guardsAssigned: 0 },
        { id: 'basalt_inquest_chamber', name: 'Basalt Inquest Chamber', stage: 6, mountHeightM: 0, built: true, guardsAssigned: 1 }
    ],
    blindSpotEntropy: 18,
    extractedSecrets: [],

    upgradeSlot(slotId) {
        const s = this.slots.find(x => x.id === slotId);
        if (!s || s.built) return { ok: false };
        if (GameState.tallies < 20) return { ok: false, reason: 'Need 20 Tallies' };
        GameState.tallies -= 20;
        s.built = true;
        return { ok: true, slot: s };
    },

    interrogatePrisoner(prisonerId) {
        const chamber = this.slots.find(s => s.id === 'basalt_inquest_chamber');
        if (!chamber || !chamber.built) return { ok: false, reason: 'Basalt Inquest Chamber not built' };
        const p = TacticalSector20x20.prisoners.find(x => x.id === prisonerId);
        if (!p || p.interrogated) return { ok: false, reason: 'Prisoner unavailable' };
        p.interrogated = true;
        const house = NOBLE_HOUSES_19.find(h => h.id === p.houseId) || NOBLE_HOUSES_19[0];
        this.blindSpotEntropy = Math.min(100, this.blindSpotEntropy + 14);
        const secretEntry = { prisoner: p.name, house: house.name, secret: house.secret, entropyGain: 14 };
        this.extractedSecrets.unshift(secretEntry);
        const pkt = CompactedHistoryEngine.mintFactPacket(
            'INQUEST_CHAMBER',
            `Inquest Secret: ${house.name}`,
            `Interrogated ${p.name} inside Basalt Inquest Chamber -> Extracted: ${house.secret}`,
            'THE_CROWN',
            'SUPPRESSED_ROOT'
        );
        return { ok: true, secretEntry, blindSpotEntropy: this.blindSpotEntropy, packet: pkt };
    }
};

const AsymmetricTDSystem = {
    tilesetConfig: { source: 'assets/tileset.json (procedural fallback)', classicIsometricFovDeg: 25, wallMountOffsetsM: { watchtower: 3.8, palisade: 1.6, ocp_post: 1.2 } },
    orderLayer: {
        wallGuardsMobilized: false,
        fuelExpeditionsCompleted: 0,
        mobilizeWalls() {
            this.wallGuardsMobilized = true;
            FacilityGrid6Stage.slots.forEach(s => { if (s.mountHeightM > 0 && s.built) s.guardsAssigned = Math.max(2, s.guardsAssigned); });
            return FacilityGrid6Stage.slots.filter(s => s.mountHeightM > 0 && s.built);
        },
        dispatchAdventurerFuelRun() {
            this.fuelExpeditionsCompleted++;
            GameState.fuel += 3;
            GameState.tallies += 15;
            return { expeditions: this.fuelExpeditionsCompleted, fuel: GameState.fuel };
        }
    },
    sovereignLayer: {
        probingWaves: 0,
        evolvedUnits: [],
        lastHarvestedStats: 85,
        spawnProbingWave() {
            this.probingWaves++;
            return { wave: this.probingWaves, lesserWendigos: 2 + this.probingWaves };
        },
        runMacabreHarvestEvolution(targetStats = 115) {
            if (targetStats <= this.lastHarvestedStats) return { evolved: false, reason: 'BELOW_LAST_HARVESTED_STATS' };
            this.lastHarvestedStats = targetStats;
            const form = this.evolvedUnits.length % 2 === 0 ? 'VAMPIRE' : 'BERZERKER';
            const unit = { id: `SOV-${this.evolvedUnits.length + 1}`, from: 'lesser_wendigo', to: form, power: targetStats };
            this.evolvedUnits.push(unit);
            return { evolved: true, unit };
        }
    }
};

const CompanionSyncBridge = {
    hudPerspective: 'HIRED_HELP_LOCAL', // 'HIRED_HELP_LOCAL' | 'MOBILE_COMMANDER_GLOBAL'
    channelName: 'aethelgard_companion_sync',
    lastPacket: null,
    receivedPackets: [],
    _bc: null,

    initChannel() {
        if (this._bc || typeof BroadcastChannel === 'undefined') return;
        this._bc = new BroadcastChannel(this.channelName);
        this._bc.onmessage = (ev) => { if (ev?.data) this.receivedPackets.unshift(ev.data); };
    },

    toggleHudPerspective() {
        this.hudPerspective = this.hudPerspective === 'HIRED_HELP_LOCAL' ? 'MOBILE_COMMANDER_GLOBAL' : 'HIRED_HELP_LOCAL';
        return this.hudPerspective;
    },

    emitSyncPacket() {
        this.initChannel();
        const pkt = {
            protocol: 'DFE-COMPANION-SYNC-1.0',
            perspective: this.hudPerspective,
            day: GameState.day,
            overworldPos: [Math.round(Overworld4000System.partyX), Math.round(Overworld4000System.partyY)],
            suppliesDays: Overworld4000System.suppliesDays,
            prisoners: TacticalSector20x20.prisoners.length,
            blindSpotEntropy: FacilityGrid6Stage.blindSpotEntropy,
            timestamp: Date.now()
        };
        this.lastPacket = pkt;
        if (this._bc) this._bc.postMessage(pkt);
        return pkt;
    }
};

const CoopSessionManager = {
    net: null,
    wsUrl: 'ws://localhost:8787',
    mode: 'OFFLINE', // 'OFFLINE' | 'LOCAL_MULTITAB' | 'WEBSOCKET'
    lastEvents: [],

    _ensureNet() {
        if (this.net) return this.net;
        if (typeof CoopNetworkManager === 'undefined') return null;
        this.net = new CoopNetworkManager({
            onPlayerJoined: (pid, info) => {
                const name = info?.playerName || pid;
                this.lastEvents.unshift(`🤝 ${name} joined Co-Op party`);
                if (this.lastEvents.length > 8) this.lastEvents.length = 8;
                if (typeof BetaUI !== 'undefined') BetaUI.toast(`CO-OP: ${name} joined your session!`);
            },
            onPlayerLeft: (pid) => {
                this.lastEvents.unshift(`🚪 ${pid} left Co-Op party`);
                if (typeof World3D !== 'undefined') World3D.removeRemoteCoopPlayer?.(pid);
            },
            onRemoteAction: (pid, kind, payload) => {
                if (kind === 'STRIKE') {
                    if (typeof World3D !== 'undefined') World3D.triggerRemoteCoopAction?.(pid, kind, payload);
                    if (payload?.threatId && typeof HostileThreatsSystem !== 'undefined') {
                        const th = HostileThreatsSystem.threats.find(t => t.id === payload.threatId);
                        if (th && !th.isKO) th.hp = Math.max(0, th.hp - (payload.dmg || 28));
                    }
                } else if (kind === 'PING') {
                    if (typeof BetaUI !== 'undefined') BetaUI.toast(`📡 CO-OP PING from ${payload.fromName || pid} at (${Math.round(payload.x || 0)}, ${Math.round(payload.z || 0)})`);
                }
            }
        });
        return this.net;
    },

    enableLocal() {
        const net = this._ensureNet();
        if (!net) return false;
        this.mode = 'LOCAL_MULTITAB';
        net.connect('local_broadcast');
        return true;
    },

    connectWebSocket(url) {
        const net = this._ensureNet();
        if (!net) return false;
        this.wsUrl = url || this.wsUrl;
        this.mode = 'WEBSOCKET';
        net.connect('websocket', this.wsUrl);
        return true;
    },

    disconnect() {
        if (this.net) this.net.disconnect();
        this.mode = 'OFFLINE';
        if (typeof World3D !== 'undefined') World3D.clearRemoteCoopPlayers?.();
    },

    broadcastStrike(payload = {}) {
        if (!this.net || !this.net.connected) return;
        this.net.broadcastAction('STRIKE', {
            x: GameState.x, z: GameState.z, heading: GameState.heading, ...payload
        });
    },

    pingParty() {
        if (!this.net || !this.net.connected) return false;
        this.net.broadcastAction('PING', { fromName: this.net.playerName, x: GameState.x, z: GameState.z });
        return true;
    },

    getPeers() {
        return this.net ? Array.from(this.net.remotePlayers.values()) : [];
    },

    step(dt) {
        if (!this.net || !this.net.connected) return;
        this.net.tickBroadcast(dt, {
            x: GameState.x,
            z: GameState.z,
            heading: GameState.heading,
            hp: GameState.hp,
            maxHp: GameState.maxHp,
            isMoving: Boolean(GameState._moving),
            isSprinting: Boolean(GameState._sprinting),
            weaponType: (typeof World3D !== 'undefined' && World3D.playerKinematics?.state?.weaponType) || 'sword_2h'
        });
        this.net.stepInterpolation(dt);
        this.net.pollEvents();
    }
};
