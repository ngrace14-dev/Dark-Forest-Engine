// === [MODULE: 03f_kenshi_emergent_agents_and_shift_wave.js] — Phase 3.2: Autonomous Kenshi Agendas, Caravans, Procedural Agency, Collisions & Physical Shift Wave ===

const NavigationAgendaSystem = {
    worldFeed: [],
    deliveriesCount: 0,
    npcTradesCount: 0,
    snitchCount: 0,
    barrierBlocksCount: 0,
    lodStats: { fullPhys: 0, macroRail: 0, cpuSavedPct: 0 },

    logFeed(msg) {
        this.worldFeed.unshift(`[D${GameState.day} ${Math.floor(GameState.clock)}:00] ${msg}`);
        if (this.worldFeed.length > 24) this.worldFeed.length = 24;
    },

    isAnchoredSafe(x, z) {
        if (RelativityTimeSystem.getBiome(x, z) !== 'DARK_FOREST') return true;
        const layoutCfgs = (typeof EMBEDDED_SETTLEMENT_LAYOUTS !== 'undefined') ? (EMBEDDED_SETTLEMENT_LAYOUTS.settlements || {}) : null;
        if (typeof ActorCategorySystem !== 'undefined') {
            if (ActorCategorySystem.isPointInsideSettlementBarrier(x, z, Fuel.standing(), layoutCfgs).inside) return true;
        } else {
            for (const s of CHAINED_SETTLEMENTS_20) {
                if (Math.hypot(x - s.x, z - s.z) <= 70) return true;
            }
        }
        for (const s of Object.values(SANCTUARIES)) {
            if (Math.hypot(x - s.x, z - s.z) <= 44) return true;
        }
        return false;
    },

    initWorldAgents() {
        const extraAgents = [
            {
                id: 'caravan_aethel_crow', name: 'Supply Convoy Chief Hal', role: 'CARAVAN', houseId: 'aethel',
                x: Math.round(400 * CHAINED_SETTLEMENTS_20[1].x / Math.hypot(CHAINED_SETTLEMENTS_20[1].x, CHAINED_SETTLEMENTS_20[1].z)), z: Math.round(400 * CHAINED_SETTLEMENTS_20[1].z / Math.hypot(CHAINED_SETTLEMENTS_20[1].x, CHAINED_SETTLEMENTS_20[1].z)), hp: 100, maxHp: 100, isKO: false, bound: false, carriedBy: null, containedIn: null,
                inventory: { fuelCrates: 3, rations: 4, coldResin: 2 }, baseTallyReserve: 95,
                agenda: 'CARAVAN_TRADE', route: ['aethel', 'oakheart', 'gallows', 'thorn', 'dusken', 'crow'], routeIdx: 1, speed: 1.5
            },
            {
                id: 'caravan_terminus_iron', name: 'Terminus Iron-Barge Driver', role: 'CARAVAN', houseId: 'terminus',
                x: -140, z: -Math.round(WORLD_SCALE.FOREST_RADIUS * 0.84), hp: 110, maxHp: 110, isKO: false, bound: false, carriedBy: null, containedIn: null,
                inventory: { fuelCrates: 4, coldResin: 3, ironCages: 1 }, baseTallyReserve: 120,
                agenda: 'CARAVAN_TRADE', route: ['terminus', 'aegis_rest', 'blightwatch', 'shadowfen'], routeIdx: 1, speed: 1.5
            },
            {
                id: 'emissary_mire_shadowfen', name: 'Mire-Shadowfen Envoy', role: 'EMISSARY', houseId: 'mire',
                x: -Math.round(WORLD_SCALE.FOREST_RADIUS * 0.16), z: Math.round(WORLD_SCALE.FOREST_RADIUS * 0.38), hp: 85, maxHp: 85, isKO: false, bound: false, carriedBy: null, containedIn: null,
                inventory: { coldResin: 5, rations: 2 }, baseTallyReserve: 80,
                agenda: 'CARAVAN_TRADE', route: CHAIN_ORDER_IDS.slice(7, 17), routeIdx: 1, speed: 16.0
            }
        ];
        extraAgents.forEach(a => {
            if (!WorldNodesSystem.getActor(a.id)) WorldNodesSystem.actors.push(a);
        });
        WorldNodesSystem.actors.forEach((a, idx) => {
            if (a.stationary || a.tending) return; // posted characters hold their ground; a medic is busy
            if (a.homeX === undefined) { a.homeX = a.x; a.homeZ = a.z; }
            if (!a.agenda) a.agenda = a.role === 'GUARD' ? 'PATROL' : (a.role === 'CARAVAN' || a.role === 'EMISSARY' ? 'CARAVAN_TRADE' : 'DAILY_LIFE');
            if (a.agenda === 'HOME_POST') a.agenda = 'DAILY_LIFE';
            if (!a.speed) a.speed = a.role === 'GUARD' ? 2.5 : (a.role === 'MERCHANT' ? 1.65 : 1.85);
            if (a.koTimer === undefined) a.koTimer = 0;
            if (a.shadeCooldown === undefined) a.shadeCooldown = 0;
            if (a.tradeCooldown === undefined) a.tradeCooldown = 0;
            if (a.pauseTimer === undefined) a.pauseTimer = (idx % 5) * 0.45;
            if (a.wpIdx === undefined) a.wpIdx = idx % 4;
            if (a.heading === undefined) a.heading = (idx * 1.1) % (Math.PI * 2);
            if (!a.locomotionMode) a.locomotionMode = a.role === 'CARAVAN' ? 'VEHICLE_CART' : 'ON_FOOT';
            if (!a.temperProfile) {
                a.temperProfile = a.role === 'CARAVAN' ? 'CAUTIOUS_HAULER'
                    : (a.role === 'EMISSARY' ? 'IMPATIENT_COURIER'
                        : (a.role === 'GUARD' ? 'DISCIPLINED_WATCH' : 'CAUTIOUS_PEDESTRIAN'));
            }
            if (!a.waypoints && a.settlementX !== undefined && !a.route) {
                const sx = a.settlementX, sz = a.settlementZ;
                const R = a.settlementRadius || 52;
                const baseAng = ((idx * 137.5) % 360) * Math.PI / 180;
                if (a.role === 'GUARD') {
                    const ringR = Math.min(R * 0.65, Math.max(12, R * (0.28 + (idx % 3) * 0.18)));
                    a.waypoints = [
                        { x: sx + Math.cos(baseAng) * ringR, z: sz + Math.sin(baseAng) * ringR, task: 'Ring Watch Patrol' },
                        { x: sx + Math.cos(baseAng + 1.55) * ringR, z: sz + Math.sin(baseAng + 1.55) * ringR, task: 'Gatehouse Sweep' },
                        { x: sx + Math.cos(baseAng + 3.1) * (ringR * 0.55), z: sz + Math.sin(baseAng + 3.1) * (ringR * 0.55), task: 'Plaza Check' },
                        { x: sx + Math.cos(baseAng + 4.7) * ringR, z: sz + Math.sin(baseAng + 4.7) * ringR, task: 'Curtain Wall Rounds' }
                    ];
                } else {
                    const plazaR = Math.min(18, R * 0.25);
                    const midR = Math.min(R * 0.52, Math.max(14, R * 0.38));
                    const outerR = Math.min(R * 0.74, Math.max(20, R * 0.62));
                    a.waypoints = {
                        dawn: { x: sx + Math.cos(baseAng) * plazaR, z: sz + Math.sin(baseAng) * plazaR, task: 'Morning Plaza Errand' },
                        day: [
                            { x: sx + 7.5 + Math.cos(baseAng) * 5, z: sz + 5.5 + Math.sin(baseAng) * 5, task: 'Checking Market Stalls' },
                            { x: sx + Math.cos(baseAng + 1.2) * midR, z: sz + Math.sin(baseAng + 1.2) * midR, task: 'Walking the Ring Boulevard' },
                            { x: sx + 3.2 + Math.cos(baseAng + 2.2) * 5.2, z: sz + 3.2 + Math.sin(baseAng + 2.2) * 5.2, task: 'Reading the Job Board' },
                            { x: sx + Math.cos(baseAng + 3.6) * midR, z: sz + Math.sin(baseAng + 3.6) * midR, task: 'Visiting Artisan Ward' }
                        ],
                        dusk: { x: sx + Math.cos(baseAng + 0.6) * (plazaR * 0.85), z: sz + Math.sin(baseAng + 0.6) * (plazaR * 0.85), task: 'Evening Plaza Braziers' },
                        night: { x: sx + Math.cos(baseAng) * outerR, z: sz + Math.sin(baseAng) * outerR, task: 'Returning Home for Night' }
                    };
                }
            }
        });
    },

    findNearestGuard(x, z) {
        let best = null, bestD = Infinity;
        for (const a of WorldNodesSystem.actors) {
            if (a.role === 'GUARD' && !a.isKO && !a.containedIn && a.carriedBy !== 'player') {
                const d = Math.hypot(a.x - x, a.z - z);
                if (d < bestD) { bestD = d; best = a; }
            }
        }
        return best;
    },

    reportAssaultOrRobbery(victim) {
        if (!victim) return null;
        victim.robbedByPlayer = true;
        const guard = this.findNearestGuard(victim.x, victim.z);
        if (victim.role === 'GUARD') {
            victim.agenda = 'PURSUE_CRIMINAL';
        } else if (guard) {
            victim.agenda = 'SEEK_GUARD';
            victim.targetGuardId = guard.id;
        } else {
            victim.agenda = 'COWARD_FLEE';
        }
        // Any nearby conscious witness also reacts with procedural agency
        for (const w of WorldNodesSystem.actors) {
            if (w.id === victim.id || w.isKO || w.containedIn || w.carriedBy === 'player') continue;
            if (Math.hypot(w.x - victim.x, w.z - victim.z) <= 24) {
                w.witnessedCrime = true;
                if (w.role === 'GUARD') w.agenda = 'PURSUE_CRIMINAL';
                else if (guard) { w.agenda = 'SEEK_GUARD'; w.targetGuardId = guard.id; }
                else w.agenda = 'COWARD_FLEE';
            }
        }
        this.logFeed(`${victim.name} mutated agenda -> ${victim.agenda}!`);
        return victim.agenda;
    },

    lootActor(actorId) {
        const a = WorldNodesSystem.getActor(actorId);
        if (!a) return { ok: false, msg: 'Actor missing.' };
        if (!a.isKO && !a.bound) return { ok: false, msg: `${a.name} is conscious! Knock them out [J] first to loot.` };
        // stripping a highwayman is no crime
        if (typeof Spoils !== 'undefined' && Spoils.isBandit(a)) return Spoils.loot(a);
        let lootedFuel = a.inventory?.fuelCrates || 0;
        let lootedRations = a.inventory?.rations || 0;
        const lootedTallies = a.baseTallyReserve || 0;
        if (lootedFuel > 0) { GameState.fuel += lootedFuel; a.inventory.fuelCrates = 0; }
        if (lootedRations > 0) { GameState.hunger = Math.min(100, GameState.hunger + lootedRations * 12); a.inventory.rations = 0; }
        if (lootedTallies > 0) { GameState.tallies += lootedTallies; a.baseTallyReserve = 0; }
        GameState.heat = Math.min(600, GameState.heat + 30);
        GameState.heatCheckpoint = Math.max(GameState.heatCheckpoint, GameState.heat);
        this.reportAssaultOrRobbery(a);
        Fuel.ambush(a);
        return { ok: true, lootedFuel, lootedRations, lootedTallies, msg: `Looted ${a.name}: +${lootedFuel} Fuel, +${lootedTallies}T (Witnesses alerted!)` };
    },

    stepAgendas(dt, playerX, playerZ) {
        const events = [];
        const hr = GameState.clock % 24;
        const activeActors = WorldNodesSystem.actors;
        const playerState = {
            x: playerX,
            z: playerZ,
            heading: GameState.heading || 0,
            speed: GameState._moving ? (GameState._sprinting ? 16.6 : 9.5) : 0,
            isMoving: Boolean(GameState._moving)
        };
        if (typeof SplinePathingEngine !== 'undefined') {
            this.lodStats = SplinePathingEngine.partitionLocalRingLOD(activeActors, playerX, playerZ, 115);
        }
        for (const a of activeActors) {
            if (a.shadeCooldown > 0) a.shadeCooldown = Math.max(0, a.shadeCooldown - dt);
            if (a.tradeCooldown > 0) a.tradeCooldown = Math.max(0, a.tradeCooldown - dt);
            if ((a.blockDecayTimer || 0) > 0) {
                a.blockDecayTimer = Math.max(0, a.blockDecayTimer - dt);
                if (a.blockDecayTimer <= 0) a.recentBlocks = 0;
            }
            a.stamina = Math.min(100, (a.stamina ?? 100) + 12 * dt);
            // posted sentries hold their ground but still watch, and turn to what they notice
            if (a.stationary && a.role === 'GUARD' && !a.isKO && !a.containedIn && typeof Stealth !== 'undefined' && Math.hypot(a.x - playerX, a.z - playerZ) < 45) {
                const w = Stealth.step(a, dt, playerX, playerZ, GameState.heat >= 100);
                if (w) a.heading = Math.atan2(playerX - a.x, playerZ - a.z);
            }
            if (a.containedIn || a.carriedBy === 'player' || a.stationary) { a.isMoving = false; continue; }

            if (a.isKO) {
                a.isMoving = false;
                if (!a.bound) {
                    a.koTimer = (a.koTimer || 0) + dt;
                    if (a.koTimer >= 18) {
                        a.koTimer = 0; a.isKO = false;
                        a.hp = Math.max(25, Math.round(a.maxHp * 0.4));
                        if (a.robbedByPlayer) this.reportAssaultOrRobbery(a);
                    }
                }
                continue;
            }

            if (a.role === 'CARAVAN') Fuel.defend(a, dt, playerX, playerZ);

            if (a.agenda !== 'CARAVAN_TRADE' && Math.hypot(a.x - playerX, a.z - playerZ) > 420) {
                a.isMoving = false;
                continue;
            }

            let tx = a.homeX, tz = a.homeZ, spd = a.speed || 1.8;
            if (ShiftWaveSystem.active && !this.isAnchoredSafe(a.x, a.z)) {
                a.agenda = 'EVACUATE_SHIFT';
                const nearest = CHAINED_SETTLEMENTS_20.reduce((best, s) => Math.hypot(s.x - a.x, s.z - a.z) < Math.hypot(best.x - a.x, best.z - a.z) ? s : best, CHAINED_SETTLEMENTS_20[0]);
                tx = nearest.x; tz = nearest.z; spd = 5.8;
            } else if (a.agenda === 'EVACUATE_SHIFT' && !ShiftWaveSystem.active) {
                a.agenda = a.route ? 'CARAVAN_TRADE' : (a.role === 'GUARD' ? 'PATROL' : 'DAILY_LIFE');
            }

            if (a.agenda === 'CARAVAN_TRADE' && a.route && a.route.length) {
                const hId = a.route[a.routeIdx % a.route.length];
                const h = CHAINED_SETTLEMENTS_20.find(x => x.id === hId) || CHAINED_SETTLEMENTS_20[0];
                tx = h.x; tz = h.z;
                if (Math.hypot(tx - a.x, tz - a.z) < 6.0) {
                    a.routeIdx = (a.routeIdx + 1) % a.route.length;
                    this.deliveriesCount++;
                    if (a.inventory) a.inventory.fuelCrates = Math.max(1, (a.inventory.fuelCrates || 1));
                    this.logFeed(`${a.name} delivered Barrier Fuel & Trade Ledger to ${h.seat}.`);
                    events.push({ kind: 'CARAVAN_DELIVERY', actor: a, house: h });
                }
            } else if (a.agenda === 'SEEK_GUARD') {
                const g = WorldNodesSystem.getActor(a.targetGuardId) || this.findNearestGuard(a.x, a.z);
                if (g && !g.isKO && !g.containedIn) {
                    tx = g.x; tz = g.z; spd = 3.0;
                    if (Math.hypot(tx - a.x, tz - a.z) < 5.0) {
                        GameState.heat = Math.min(600, GameState.heat + 35);
                        GameState.heatCheckpoint = Math.max(GameState.heatCheckpoint, GameState.heat);
                        g.agenda = 'PURSUE_CRIMINAL'; a.agenda = 'COWARD_FLEE'; this.snitchCount++;
                        Chronicle.note('snitched', { name: a.name });
                        this.logFeed(`${a.name} snitched to ${g.name}! (+35 Heat -> ${GameState.heat})`);
                        events.push({ kind: 'SNITCHED', actor: a, guard: g });
                    }
                } else a.agenda = 'COWARD_FLEE';
            } else if (a.agenda === 'COWARD_FLEE') {
                tx = a.homeX + 18; tz = a.homeZ + 18; spd = 2.9;
            } else if (a.actorCategory === 'TAME_PASSIVE_ANIMAL') {
                const dPlayer = Math.hypot(playerX - a.x, playerZ - a.z);
                if (dPlayer < 11) {
                    const ang = Math.atan2(a.z - playerZ, a.x - playerX);
                    tx = a.x + Math.cos(ang) * 16; tz = a.z + Math.sin(ang) * 16; spd = (a.speed || 2.8) * 1.35;
                    a.currentTask = 'Fleeing Approach';
                } else {
                    const grazeAng = ((GameState.beat || 0) * 0.35 + (a.wpIdx || 0)) % (Math.PI * 2);
                    tx = a.homeX + Math.cos(grazeAng) * 12; tz = a.homeZ + Math.sin(grazeAng) * 12; spd = (a.speed || 2.6) * 0.65;
                    a.currentTask = 'Grazing Outside Barrier';
                }
            } else if (a.actorCategory === 'HOSTILE_PREDATOR') {
                const dPlayer = Math.hypot(playerX - a.x, playerZ - a.z);
                if (dPlayer < 32 && !GameState.sensoryVoid && !GameState.down) {
                    tx = playerX; tz = playerZ; spd = a.speed || 3.8;
                    a.currentTask = 'Stalking Prey';
                    if (dPlayer < 2.3 && a.tradeCooldown <= 0) {
                        a.tradeCooldown = 2.4;
                        const canAutoBlk = Boolean(GameState.playerAutoBlock || (typeof World3D !== 'undefined' && World3D.playerKinematics?.state?.guardHold));
                        if (typeof AutoDodge !== 'undefined' && AutoDodge.try(a)) {
                            events.push({ kind: 'PREDATOR_DODGED', actor: a, dmg: 0 });
                        } else if (canAutoBlk && typeof SkillEngine !== 'undefined' && SkillEngine.evaluatePlayerKenshiBlock) {
                            const blk = SkillEngine.evaluatePlayerKenshiBlock(a, 10);
                            if (blk.outcome === 'BLOCKED') {
                                if (typeof World3D !== 'undefined') {
                                    World3D.playerKinematics?.triggerAutoBlockGuard?.('slash', 1.15);
                                    World3D.triggerParryFeedback?.('perfect');
                                }
                                if (typeof BetaUI !== 'undefined') BetaUI.toast?.(`🛡️ [9] BLOCKED ${a.name}! (+${blk.xpGain} DEF XP)`);
                                events.push({ kind: 'PREDATOR_AUTOBLOCKED', actor: a, dmg: 0, xpGain: blk.xpGain });
                            } else {
                                Vitals.hurt(blk.damage, false, a.name);
                                if (blk.partial && typeof World3D !== 'undefined') {
                                    World3D.playerKinematics?.triggerAutoBlockGuard?.('slash', 1.15);
                                    World3D.triggerParryFeedback?.('normal');
                                    if (typeof BetaUI !== 'undefined') BetaUI.toast?.(`🛡️ GLANCING BLOCK vs ${a.name} (-${blk.damage} HP, +${blk.xpGain} DEF XP)`);
                                }
                                events.push({ kind: 'PREDATOR_STRIKE', actor: a, dmg: blk.damage, partial: blk.partial, guardBroken: blk.guardBroken, caughtMidSwing: blk.caughtMidSwing });
                            }
                        } else {
                            Vitals.hurt(10, false, a.name);
                            events.push({ kind: 'PREDATOR_STRIKE', actor: a, dmg: 10 });
                        }
                    }
                } else {
                    const pAng = ((GameState.beat || 0) * 0.55 + (a.wpIdx || 0)) % (Math.PI * 2);
                    tx = a.homeX + Math.cos(pAng) * 18; tz = a.homeZ + Math.sin(pAng) * 18; spd = (a.speed || 3.8) * 0.65;
                    a.currentTask = 'Prowling Forest Perimeter';
                }
            } else if (a.actorCategory === 'HOSTILE_BANDIT') {
                const dPlayer = Math.hypot(playerX - a.x, playerZ - a.z);
                // one lying in wait for a load already knows where you are
                const watch = a.ambushT > 0 && !GameState.down ? { tx: playerX, tz: playerZ, chase: true, spd: 1, sees: true } : typeof Stealth !== 'undefined' && !GameState.sensoryVoid && !GameState.down && !(a.sated > 0) && dPlayer < 45 ? Stealth.step(a, dt, playerX, playerZ, true) : null;
                if (watch) {
                    tx = watch.tx; tz = watch.tz; spd = (a.speed || 3.2) * (watch.chase ? 1 : watch.spd);
                    if (watch.face !== undefined) a.faceTo = watch.face;
                    a.currentTask = watch.chase ? 'Ambushing Traveler' : a.currentTask;
                    if (watch.sees && !a.routed && dPlayer < 2.2 && a.tradeCooldown <= 0) {
                        a.tradeCooldown = 2.5;
                        const canAutoBlk = Boolean(GameState.playerAutoBlock || (typeof World3D !== 'undefined' && World3D.playerKinematics?.state?.guardHold));
                        if (typeof AutoDodge !== 'undefined' && AutoDodge.try(a)) {
                            events.push({ kind: 'PREDATOR_DODGED', actor: a, dmg: 0 });
                        } else if (canAutoBlk && typeof SkillEngine !== 'undefined' && SkillEngine.evaluatePlayerKenshiBlock) {
                            const blk = SkillEngine.evaluatePlayerKenshiBlock(a, 11);
                            if (blk.outcome === 'BLOCKED') {
                                if (typeof World3D !== 'undefined') {
                                    World3D.playerKinematics?.triggerAutoBlockGuard?.('slash', 1.15);
                                    World3D.triggerParryFeedback?.('perfect');
                                }
                                if (typeof BetaUI !== 'undefined') BetaUI.toast?.(`🛡️ [9] BLOCKED ${a.name}! (+${blk.xpGain} DEF XP)`);
                                events.push({ kind: 'BANDIT_AUTOBLOCKED', actor: a, dmg: 0, xpGain: blk.xpGain });
                            } else {
                                Vitals.hurt(blk.damage, false, a.name);
                                if (blk.partial && typeof World3D !== 'undefined') {
                                    World3D.playerKinematics?.triggerAutoBlockGuard?.('slash', 1.15);
                                    World3D.triggerParryFeedback?.('normal');
                                    if (typeof BetaUI !== 'undefined') BetaUI.toast?.(`🛡️ GLANCING BLOCK vs ${a.name} (-${blk.damage} HP, +${blk.xpGain} DEF XP)`);
                                }
                                events.push({ kind: 'BANDIT_STRIKE', actor: a, dmg: blk.damage, partial: blk.partial, guardBroken: blk.guardBroken, caughtMidSwing: blk.caughtMidSwing });
                            }
                        } else {
                            Vitals.hurt(11, false, a.name);
                            events.push({ kind: 'BANDIT_STRIKE', actor: a, dmg: 11 });
                        }
                    }
                } else {
                    const bAng = ((GameState.beat || 0) * 0.4 + (a.wpIdx || 0)) % (Math.PI * 2);
                    tx = a.homeX + Math.cos(bAng) * 14; tz = a.homeZ + Math.sin(bAng) * 14; spd = (a.speed || 3.0) * 0.7;
                    a.currentTask = 'Road Ambush Watch';
                }
            } else if (a.role === 'GUARD') {
                const dPlayer = Math.hypot(playerX - a.x, playerZ - a.z);
                const hostile = (!GameState.sensoryVoid && GameState.heat >= 100) || a.agenda === 'PURSUE_CRIMINAL';
                const watch = typeof Stealth !== 'undefined' && !GameState.down && dPlayer < 45 ? Stealth.step(a, dt, playerX, playerZ, hostile) : null;
                if (watch) {
                    tx = watch.tx; tz = watch.tz; spd = watch.chase ? 3.4 : 2.8 * watch.spd;
                    if (watch.face !== undefined) a.faceTo = watch.face;
                    if (watch.chase) a.currentTask = 'Pursuing Criminal';
                    if (watch.sees && !a.routed && dPlayer < 2.2 && a.tradeCooldown <= 0) {
                        a.tradeCooldown = 2.5;
                        const canAutoBlk = Boolean(GameState.playerAutoBlock || (typeof World3D !== 'undefined' && World3D.playerKinematics?.state?.guardHold));
                        if (typeof AutoDodge !== 'undefined' && AutoDodge.try(a)) {
                            events.push({ kind: 'PREDATOR_DODGED', actor: a, dmg: 0 });
                        } else if (canAutoBlk && typeof SkillEngine !== 'undefined' && SkillEngine.evaluatePlayerKenshiBlock) {
                            const blk = SkillEngine.evaluatePlayerKenshiBlock(a, 12);
                            if (blk.outcome === 'BLOCKED') {
                                if (typeof World3D !== 'undefined') {
                                    World3D.playerKinematics?.triggerAutoBlockGuard?.('slash', 1.15);
                                    World3D.triggerParryFeedback?.('perfect');
                                }
                                if (typeof BetaUI !== 'undefined') BetaUI.toast?.(`🛡️ [9] BLOCKED ${a.name || 'Guard'}! (+${blk.xpGain} DEF XP)`);
                                events.push({ kind: 'GUARD_AUTOBLOCKED', guard: a, dmg: 0, xpGain: blk.xpGain });
                            } else {
                                Vitals.hurt(blk.damage, false, a.name);
                                const hitZ = ['CHEST', 'L_ARM', 'R_ARM', 'STOMACH', 'L_LEG', 'R_LEG'][Math.floor((a.x * 7 + (GameState.beat || 0) * 13) % 6 + 6) % 6];
                                if (blk.partial && typeof World3D !== 'undefined') {
                                    World3D.playerKinematics?.triggerAutoBlockGuard?.('slash', 1.15);
                                    World3D.triggerParryFeedback?.('normal');
                                }
                                if (typeof World3D !== 'undefined') World3D.playerKinematics?.damageLimb?.(hitZ, blk.damage);
                                events.push({ kind: 'GUARD_STRIKE', guard: a, hitLimbId: hitZ, dmg: blk.damage, partial: blk.partial, guardBroken: blk.guardBroken, caughtMidSwing: blk.caughtMidSwing });
                            }
                        } else if (canAutoBlk) {
                            if (typeof World3D !== 'undefined') {
                                World3D.playerKinematics?.triggerAutoBlockGuard?.('slash', 1.15);
                                World3D.triggerParryFeedback?.('perfect');
                            }
                            if (typeof BetaUI !== 'undefined') BetaUI.toast?.(`🛡️ [9] Auto-Blocked ${a.name || 'Guard'}!`);
                            events.push({ kind: 'GUARD_AUTOBLOCKED', guard: a });
                        } else {
                            Vitals.hurt(12, false, a.name);
                            const hitZ = ['CHEST', 'L_ARM', 'R_ARM', 'STOMACH', 'L_LEG', 'R_LEG'][Math.floor((a.x * 7 + (GameState.beat || 0) * 13) % 6 + 6) % 6];
                            if (typeof World3D !== 'undefined') World3D.playerKinematics?.damageLimb?.(hitZ, 12);
                            events.push({ kind: 'GUARD_STRIKE', guard: a, hitLimbId: hitZ });
                        }
                    }
                } else if (Array.isArray(a.waypoints) && a.waypoints.length) {
                    const wp = a.waypoints[a.wpIdx % a.waypoints.length];
                    tx = wp.x; tz = wp.z;
                    a.currentTask = wp.task;
                    if (Math.hypot(tx - a.x, tz - a.z) < 0.85) {
                        a.pauseTimer = (a.pauseTimer || 0) + dt;
                        if (a.pauseTimer >= 2.2) {
                            a.pauseTimer = 0;
                            a.wpIdx = (a.wpIdx + 1) % a.waypoints.length;
                        }
                    }
                } else {
                    const patrolAng = ((GameState.beat || 0) * 0.6) % (Math.PI * 2);
                    tx = a.homeX + Math.cos(patrolAng) * 8; tz = a.homeZ + Math.sin(patrolAng) * 8;
                }
            } else if (a.waypoints && a.waypoints.day) {
                let targetWp = null;
                if (hr >= 5 && hr < 9) targetWp = a.waypoints.dawn;
                else if (hr >= 9 && hr < 17) targetWp = a.waypoints.day[a.wpIdx % a.waypoints.day.length];
                else if (hr >= 17 && hr < 21) targetWp = a.waypoints.dusk;
                else targetWp = a.waypoints.night;
                tx = targetWp.x; tz = targetWp.z;
                a.currentTask = targetWp.task;
                if (hr >= 9 && hr < 17 && Math.hypot(tx - a.x, tz - a.z) < 0.9) {
                    a.pauseTimer = (a.pauseTimer || 0) + dt;
                    if (a.pauseTimer >= 3.2) {
                        a.pauseTimer = 0;
                        a.wpIdx = (a.wpIdx + 1) % a.waypoints.day.length;
                    }
                }
            }

            const errand = GuildHall.errand(a);
            if (errand) { tx = errand.x; tz = errand.z; a.currentTask = 'Off to the Guild Hall'; }
            // self-preservation (05u2): anyone badly hurt gets away from whoever they are facing
            const gapMe = Math.hypot(GameState.x - a.x, GameState.z - a.z) || 1;
            if (typeof HuntMind !== 'undefined' && HuntMind.nerve(a, a.hp, a.maxHp || 100, dt, gapMe, 0.35)) {
                tx = a.x + (a.x - GameState.x) / gapMe * 12; tz = a.z + (a.z - GameState.z) / gapMe * 12; spd = gapMe > 45 ? 0 : 3.6; a.currentTask = 'Fleeing to safety';
            }
            if (a.spooked > 0 && a.fleeTo) { a.spooked -= dt; tx = a.fleeTo.x; tz = a.fleeTo.z; spd = 3.8; a.currentTask = 'Fleeing the runes'; }
            if (a.chill > 0) spd *= 0.35;
            if (typeof Runecraft !== 'undefined' && Runecraft.still > 0) { a.isMoving = false; a.tradeCooldown = Math.max(a.tradeCooldown, 0.5); continue; }
            if (typeof Townsfolk !== 'undefined' && Townsfolk.walk(a, tx, tz, spd, dt)) {
                // inside the Capital they go by the streets
            } else if (typeof SplinePathingEngine !== 'undefined') {
                SplinePathingEngine.stepAgent(a, tx, tz, spd, dt, {
                    playerX,
                    playerZ,
                    playerState,
                    neighbors: activeActors,
                    localRingRadius: 115
                });
            } else {
                const dx = tx - a.x, dz = tz - a.z, dist = Math.hypot(dx, dz);
                if (dist > 0.75) {
                    const step = Math.min(dist, spd * dt);
                    a.x += (dx / dist) * step;
                    a.z += (dz / dist) * step;
                    a.heading = Math.atan2(dx, dz);
                    a.isMoving = true;
                } else {
                    a.isMoving = false;
                }
            }

            if (a.faceTo !== undefined) { a.heading = a.faceTo; a.faceTo = undefined; a.isMoving = false; }

            // Settlement Wall-Extended Barrier Permission Check (Humanoid NPCs Allowed; Wild Animals & Monsters Blocked)
            if (typeof ActorCategorySystem !== 'undefined') {
                const layoutCfgs = (typeof EMBEDDED_SETTLEMENT_LAYOUTS !== 'undefined') ? (EMBEDDED_SETTLEMENT_LAYOUTS.settlements || {}) : null;
                const excl = ActorCategorySystem.enforceBarrierExclusion(a, a.x, a.z, CHAINED_SETTLEMENTS_20, layoutCfgs);
                if (excl.blocked) {
                    a.x = excl.x;
                    a.z = excl.z;
                    a.barrierBlockedAt = excl.settlementId;
                    a.currentTask = 'Repelled by Settlement Barrier';
                    this.barrierBlocksCount++;
                }
            }
        }
        return events;
    }
};
NavigationAgendaSystem.initWorldAgents();
const WorldCollisionSystem = {
    shadeCollisions: 0,

    evaluateCollisions() {
        const events = [];
        for (const a of WorldNodesSystem.actors) {
            if (a.containedIn || a.carriedBy === 'player' || a.isKO) continue;

            // 1. Agent <-> Wandering Entropy Shade Collision -> Mints live FactPacket!
            if (a.shadeCooldown <= 0 && Math.hypot(a.x - EntropyShadeSystem.x, a.z - EntropyShadeSystem.z) < 14) {
                a.shadeCooldown = 16;
                this.shadeCollisions++;
                a.hp = Math.max(15, a.hp - 14);
                if (a.inventory && a.inventory.fuelCrates > 0) a.inventory.fuelCrates--;
                const pkt = CompactedHistoryEngine.mintFactPacket(
                    'AGENT_SHADE_COLLISION',
                    `${a.name} Struck by Entropy Shade`,
                    `Autonomous collision near (${Math.round(a.x)},${Math.round(a.z)}); cargo & vitae fractured.`,
                    'SURFACE_VILLAGES',
                    'OBSERVATIONAL_TRUTH'
                );
                NavigationAgendaSystem.logFeed(`${a.name} brushed against a wandering shade.`);
                events.push({ kind: 'SHADE_COLLISION', actor: a, packet: pkt });
            }

            // 2. Caravan <-> Merchant Autonomous NPC-to-NPC Barter
            if ((a.role === 'CARAVAN' || a.role === 'EMISSARY') && a.tradeCooldown <= 0) {
                for (const m of WorldNodesSystem.actors) {
                    if (m.id === a.id || m.role !== 'MERCHANT' || m.isKO || m.containedIn) continue;
                    if (Math.hypot(a.x - m.x, a.z - m.z) < 6.5) {
                        a.tradeCooldown = 18;
                        if ((a.inventory?.fuelCrates || 0) > 0) {
                            a.inventory.fuelCrates--;
                            m.inventory.fuelCrates = (m.inventory.fuelCrates || 0) + 1;
                            a.baseTallyReserve += 24;
                            m.baseTallyReserve = Math.max(0, m.baseTallyReserve - 24);
                            NavigationAgendaSystem.npcTradesCount++;
                            NavigationAgendaSystem.logFeed(`NPC BARTER: ${a.name} sold 1 Fuel Crate to ${m.name}.`);
                            events.push({ kind: 'NPC_BARTER', seller: a, buyer: m });
                        }
                        break;
                    }
                }
            }
        }
        return events;
    }
};

const ShiftWaveSystem = {
    active: false,
    radius: 0,
    maxRadius: WORLD_SCALE.FOREST_RADIUS + Math.round(WORLD_SCALE.MOUNTAIN_WIDTH * 0.2),
    waveSpeed: Math.round(WORLD_SCALE.FOREST_RADIUS / 6),
    hitPlayerThisWave: false,
    lastOutcome: 'IDLE',

    triggerWave() {
        this.active = true;
        this.radius = 2;
        this.hitPlayerThisWave = false;
        this.lastOutcome = 'SWEEPING';
    },

    step(dt, playerX, playerZ) {
        if (!this.active) return null;
        this.radius += this.waveSpeed * dt;
        const pDist = Math.hypot(playerX, playerZ);
        if (!this.hitPlayerThisWave && this.radius >= pDist) {
            this.hitPlayerThisWave = true;
            if (NavigationAgendaSystem.isAnchoredSafe(playerX, playerZ)) {
                this.lastOutcome = 'SAFE_ANCHORED';
                return { outcome: 'SAFE_ANCHORED', msg: 'SHIFT WAVE PASSED: Anchored Bedrock Dome / Mountain Ring shielded you!' };
            }
            this.lastOutcome = 'SHEARED_IN_CHURN';
            Vitals.hurt(18, false, 'the Shift');
            GameState.ward = Math.max(0, GameState.ward - 35);
            return { outcome: 'SHEARED_IN_CHURN', msg: 'CAUGHT IN UNANCHORED CHURN BY SHIFT WAVE! (-18 Vitae, -35 Ward)' };
        }
        if (this.radius >= this.maxRadius) {
            this.active = false;
            this.radius = 0;
        }
        return null;
    }
};


