// === [MODULE: 03g_physical_threats_hunters_and_flora.js] — Phase 3.4: Physical Contract Hunters, Roaming Wendigos, Huntsman Enforcer & Cage Kenshi Dialogue ===

const HostileThreatsSystem = {
    threats: [
        {
            id: 'probing_wendigo_1', name: 'Mountain Ridge Wendigo', kind: 'WENDIGO',
            actorCategory: 'MONSTER', presetId: 'monster_wendigo', isHumanoid: false,
            x: -Math.round(WORLD_SCALE.FOREST_RADIUS * 0.19), z: -Math.round(WORLD_SCALE.FOREST_RADIUS + WORLD_SCALE.MOUNTAIN_WIDTH * 0.24),
            homeX: -Math.round(WORLD_SCALE.FOREST_RADIUS * 0.19), homeZ: -Math.round(WORLD_SCALE.FOREST_RADIUS + WORLD_SCALE.MOUNTAIN_WIDTH * 0.24),
            hp: 75, maxHp: 75, meleeAtt: 62, meleeDef: 35, stamina: 100, recentBlocks: 0, isKO: false, atkCooldown: 0, speed: 2.4, active: false
        },
        {
            id: 'probing_wendigo_2', name: 'Terminus Scree Wendigo', kind: 'WENDIGO',
            actorCategory: 'MONSTER', presetId: 'monster_wendigo', isHumanoid: false,
            x: Math.round(WORLD_SCALE.FOREST_RADIUS * 0.19), z: -Math.round(WORLD_SCALE.FOREST_RADIUS + WORLD_SCALE.MOUNTAIN_WIDTH * 0.28),
            homeX: Math.round(WORLD_SCALE.FOREST_RADIUS * 0.19), homeZ: -Math.round(WORLD_SCALE.FOREST_RADIUS + WORLD_SCALE.MOUNTAIN_WIDTH * 0.28),
            hp: 85, maxHp: 85, meleeAtt: 66, meleeDef: 38, stamina: 100, recentBlocks: 0, isKO: false, atkCooldown: 0, speed: 2.5, active: false
        },
        { id: 'vesper_contract_hunter', name: 'Vesper the Board-Watcher', kind: 'CONTRACT_HUNTER', actorCategory: 'HOSTILE_BANDIT', presetId: 'bandit_brigand', isHumanoid: true, x: 18, z: -26, homeX: 3.2, homeZ: 3.2, hp: 95, maxHp: 95, meleeAtt: 68, meleeDef: 62, stamina: 100, recentBlocks: 0, isKO: false, atkCooldown: 0, speed: 3.1, active: false },
        { id: 'huntsman_enforcer', name: 'The Bound Huntsman', kind: 'HUNTSMAN', actorCategory: 'MONSTER', presetId: 'monster_huntsman', isHumanoid: false, x: -240, z: -240, homeX: -240, homeZ: -240, hp: 160, maxHp: 160, meleeAtt: 115, meleeDef: 95, stamina: 100, recentBlocks: 0, isKO: false, atkCooldown: 0, speed: 3.3, active: false }
    ],

    findNearestThreat(x, z, maxDist = 8.0) {
        let best = null, bestD = maxDist;
        for (const t of this.threats) {
            if (!t.active || t.isKO || t.hp <= 0) continue;
            const d = Math.hypot(t.x - x, t.z - z);
            if (d < bestD) { bestD = d; best = t; }
        }
        return best;
    },

    strikeNearestThreat(x, z, dmg = 38, opts = {}) {
        const t = this.threats.filter((e) => e.active && !e.isKO && e.hp > 0 && Hitbox.can(e, e.kind === 'WENDIGO' ? 'wendigo' : 'man'))
            .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
        if (!t) return null;
        dmg = Feral.damage(dmg, t.actorCategory === 'MONSTER');
        if (Coop.guest()) {
            if (t.kind !== 'WENDIGO') return null;
            Coop.blow('threat', t.id, dmg);
            return { hit: true, blocked: false, partial: false, slain: false, damage: dmg, threat: t };
        }
        let effDmg = dmg;
        let partial = false;
        const canHunterBlock = Boolean(t.kind === 'CONTRACT_HUNTER' && opts.allowBlock !== false && (opts.allowBlock === true || (t._combatTicked && dmg < t.maxHp)));
        if (canHunterBlock && typeof BiomechMeleeEngine !== 'undefined' && typeof BiomechMeleeEngine.evaluateKenshiBlockAttempt === 'function') {
            const pAtt = (typeof SkillEngine !== 'undefined' ? SkillEngine.getSkill('MELEE_ATT')?.points : 20) || 20;
            const blk = BiomechMeleeEngine.evaluateKenshiBlockAttempt({
                defenderDef: t.meleeDef ?? 62,
                attackerAtt: pAtt,
                weaponType: 'sword_1h',
                incomingDamage: dmg,
                defenderStamina: t.stamina ?? 100,
                recentBlockCount: t.recentBlocks || 0,
                roll: opts.roll
            });
            t.recentBlocks = (t.recentBlocks || 0) + 1;
            t.blockDecayTimer = 1.8;
            t.stamina = Math.max(0, (t.stamina ?? 100) - blk.staminaDrain);
            if (blk.outcome === 'BLOCKED') {
                return { hit: true, blocked: true, partial: false, slain: false, damage: 0, threat: t };
            }
            if (blk.outcome === 'PARTIAL_BLOCK') {
                effDmg = blk.damage;
                partial = true;
            }
        }
        t.hp = Math.max(0, t.hp - effDmg);
        Hunters.hurt(t.id, x, z);
        Hunters.noise(x, z, 30);
        if (t.kind === 'WENDIGO') HuntControl.brain(t.id, 'The Wendigo').struck(t);
        SkillEngine.evolveInField('MELEE_ATT', 1.5);
        if (t.hp <= 0) {
            t.isKO = true;
            t.active = false;
            // one that has got up again earns nothing the second time
            if (!t.risen) {
                Chronicle.note('slain', { name: t.name });
                GameState.tallies += 22;
                GameState.storyDensity += 5;
            }
            if (t.kind === 'CONTRACT_HUNTER' && ContractHunterSystem.activeContract) {
                ContractHunterSystem.activeContract.hunterStatus = 'AMBUSH_READY';
                ContractHunterSystem.resolveAmbush(true);
            }
            Feral.feed();
            return { hit: true, blocked: false, partial, slain: true, damage: effDmg, threat: t };
        }
        return { hit: true, blocked: false, partial, slain: false, damage: effDmg, threat: t };
    },

    step(dt, px, pz) {
        const events = [];
        if (Coop.guest()) return events;
        const hasContract = Boolean(ContractHunterSystem.activeContract);
        const vesper = this.threats.find(t => t.id === 'vesper_contract_hunter');
        if (vesper) vesper.active = hasContract && !vesper.isKO;
        const huntsman = this.threats.find(t => t.id === 'huntsman_enforcer');
        if (huntsman) huntsman.active = (GameState.orbMarkActive && !GameState.sensoryVoid && !huntsman.isKO);

        const inMountains = (Math.hypot(px, pz) > WORLD_SCALE.FOREST_RADIUS) || (Coop.hosting() && Coop.peers().some((q) => Math.hypot(q.x, q.z) > WORLD_SCALE.FOREST_RADIUS));
        const isEndGame = (GameState.storyDensity >= 120 || GameState.shiftCount >= 3 || GameState.wendigoForm);
        this.threats.forEach(t => {
            if (t.kind === 'WENDIGO') t.active = !t.isKO && (inMountains || isEndGame);
        });

        Hunters.step(dt);
        for (const t of this.threats) {
            if (!t.active || t.isKO) { Hunters.drop(t.id); continue; }
            // the living leave a fallen traveller be; a wendigo does not, and the Huntsman comes to claim
            if (GameState.down && t.kind !== 'WENDIGO' && t.kind !== 'HUNTSMAN') continue;
            t._combatTicked = true;
            t.stamina = Math.min(100, (t.stamina ?? 100) + 12 * dt);
            if ((t.blockDecayTimer || 0) > 0) {
                t.blockDecayTimer = Math.max(0, t.blockDecayTimer - dt);
                if (t.blockDecayTimer <= 0) t.recentBlocks = 0;
            }
            if (t.atkCooldown > 0) t.atkCooldown = Math.max(0, t.atkCooldown - dt);
            // a wendigo has to find its prey (05u3_hunt_wild.js); the hunters' business stays with the host
            const hunt = t.kind === 'WENDIGO' ? Hunters.run(t, dt, px, pz) : null;
            if (hunt?.peer && t.atkCooldown <= 0 && Math.hypot(hunt.peer.x - t.x, hunt.peer.z - t.z) < 3.4) { t.atkCooldown = 2.4; Coop.hurt(hunt.peer, 14, t.name); }
            const dPlayer = Math.hypot(px - t.x, pz - t.z);
            let tx = t.homeX, tz = t.homeZ, spd = t.speed;
            const canAutoBlk = !GameState.down && Boolean(GameState.playerAutoBlock || (typeof World3D !== 'undefined' && World3D.playerKinematics?.state?.guardHold));

            if (t.kind !== 'WENDIGO' && HuntMind.nerve(t, t.hp, t.maxHp, dt, dPlayer, 0.3)) {
                tx = t.x + (t.x - px) / (dPlayer || 1) * 12; tz = t.z + (t.z - pz) / (dPlayer || 1) * 12; spd = dPlayer > 45 ? 0 : 3.8;
            } else if (t.kind === 'CONTRACT_HUNTER') {
                if (ContractHunterSystem.activeContract?.hunterStatus === 'AMBUSH_READY') {
                    tx = px; tz = pz; spd = 3.6;
                    if (dPlayer < 1.7 && t.atkCooldown <= 0) {
                        t.atkCooldown = 2.2;
                        if (typeof AutoDodge !== 'undefined' && AutoDodge.try(t)) {
                            events.push({ kind: 'THREAT_DODGED', threat: t, dmg: 0 });
                        } else if (canAutoBlk && typeof SkillEngine !== 'undefined' && SkillEngine.evaluatePlayerKenshiBlock) {
                            const blk = SkillEngine.evaluatePlayerKenshiBlock(t, 18);
                            if (blk.outcome === 'BLOCKED') {
                                if (typeof World3D !== 'undefined') {
                                    World3D.playerKinematics?.triggerAutoBlockGuard?.('slash', 1.15);
                                    World3D.triggerParryFeedback?.('perfect');
                                }
                                if (typeof BetaUI !== 'undefined') BetaUI.toast?.(`🛡️ [9] BLOCKED ${t.name}! (+${blk.xpGain} DEF XP)`);
                                events.push({ kind: 'THREAT_AUTOBLOCKED', threat: t, dmg: 0, xpGain: blk.xpGain });
                            } else {
                                Vitals.hurt(blk.damage, false, t.name);
                                if (blk.partial && typeof World3D !== 'undefined') {
                                    World3D.playerKinematics?.triggerAutoBlockGuard?.('slash', 1.15);
                                    World3D.triggerParryFeedback?.('normal');
                                }
                                if (GameState.down) {
                                    const r = ContractHunterSystem.resolveAmbush(false);
                                    events.push({ kind: 'HUNTER_STOLE_CONTRACT', threat: t, res: r });
                                } else events.push({ kind: 'THREAT_STRIKE', threat: t, dmg: blk.damage, partial: blk.partial, guardBroken: blk.guardBroken, caughtMidSwing: blk.caughtMidSwing });
                            }
                        } else {
                            Vitals.hurt(18, false, t.name);
                            if (GameState.down) {
                                const r = ContractHunterSystem.resolveAmbush(false);
                                events.push({ kind: 'HUNTER_STOLE_CONTRACT', threat: t, res: r });
                            } else events.push({ kind: 'THREAT_STRIKE', threat: t, dmg: 18 });
                        }
                    }
                } else {
                    const ang = Math.atan2(t.z - pz, t.x - px);
                    tx = px + Math.cos(ang) * 14; tz = pz + Math.sin(ang) * 14; spd = 2.7;
                }
            } else if (t.kind === 'HUNTSMAN') {
                tx = px; tz = pz;
                if (dPlayer < 1.8 && t.atkCooldown <= 0) {
                    t.atkCooldown = 4.0;
                    const scorn = HuntsmanMantleSystem.inflictBeatdownAndScorn(GameState);
                    t.active = false;
                    events.push({ kind: 'HUNTSMAN_SCORN', threat: t, scorn });
                }
            } else {
                tx = hunt.tx; tz = hunt.tz; spd = hunt.spd;
                const learned = HuntControl.brain(t.id, 'The Wendigo');
                learned.think(t, dt, hunt.after === 'player');
                if (hunt.after === 'player') {
                    const way = learned.steer(t, px, pz);
                    if (way) { tx = way.x; tz = way.z; spd = Math.max(spd, t.speed) * way.mul; }
                    if (dPlayer < 2.6 && t.atkCooldown <= 0 && t.plan === 'feint' && !t.cocked) {
                        t.cocked = true; t.atkCooldown = 0.8; learned.tell('feint');
                    } else if (dPlayer < 2.6 && t.atkCooldown <= 0) {
                        t.atkCooldown = 2.4; t.cocked = false;
                        if (t.plan === 'break' && canAutoBlk) {
                            // straight through the guard it has learned
                            learned.tell('break'); learned.observe('guard');
                            const dmg = Math.round(14 * HuntControl.BREAKS);
                            Vitals.hurt(dmg, true, t.name); learned.landed('break', 'hit');
                            events.push({ kind: 'THREAT_STRIKE', threat: t, dmg, guardBroken: true });
                        } else if (typeof AutoDodge !== 'undefined' && AutoDodge.try(t)) {
                            learned.landed(t.plan, 'dodge');
                            events.push({ kind: 'THREAT_DODGED', threat: t, dmg: 0 });
                        } else if (canAutoBlk && typeof SkillEngine !== 'undefined' && SkillEngine.evaluatePlayerKenshiBlock) {
                            const blk = SkillEngine.evaluatePlayerKenshiBlock(t, 14, { attackKind: t.kind === 'WENDIGO' ? 'vertical_slash' : 'slash' });
                            learned.landed(t.plan, blk.outcome === 'BLOCKED' ? 'guard' : 'hit');
                            if (blk.outcome === 'BLOCKED') {
                                if (typeof World3D !== 'undefined') {
                                    World3D.playerKinematics?.triggerAutoBlockGuard?.(t.kind === 'WENDIGO' ? 'vertical_slash' : 'slash', 1.15);
                                    World3D.triggerParryFeedback?.('perfect');
                                }
                                if (typeof BetaUI !== 'undefined') BetaUI.toast?.(`🛡️ [9] BLOCKED ${t.name || 'Threat'}! (+${blk.xpGain} DEF XP)`);
                                events.push({ kind: 'THREAT_AUTOBLOCKED', threat: t, dmg: 0, xpGain: blk.xpGain });
                            } else {
                                Vitals.hurt(blk.damage, t.kind === 'WENDIGO', t.name);
                                const hitZ = ['CHEST', 'STOMACH', 'L_ARM', 'R_ARM', 'L_LEG', 'R_LEG', 'HEAD'][Math.floor((t.x * 11 + (GameState.beat || 0) * 17) % 7 + 7) % 7];
                                if (blk.partial && typeof World3D !== 'undefined') {
                                    World3D.playerKinematics?.triggerAutoBlockGuard?.(t.kind === 'WENDIGO' ? 'vertical_slash' : 'slash', 1.15);
                                    World3D.triggerParryFeedback?.('normal');
                                }
                                if (typeof World3D !== 'undefined') World3D.playerKinematics?.damageLimb?.(hitZ, blk.damage);
                                events.push({ kind: 'THREAT_STRIKE', threat: t, dmg: blk.damage, hitLimbId: hitZ, partial: blk.partial, guardBroken: blk.guardBroken, caughtMidSwing: blk.caughtMidSwing });
                            }
                        } else if (canAutoBlk) {
                            learned.landed(t.plan, 'guard');
                            if (typeof World3D !== 'undefined') {
                                World3D.playerKinematics?.triggerAutoBlockGuard?.('slash', 1.15);
                                World3D.triggerParryFeedback?.('perfect');
                            }
                            if (typeof BetaUI !== 'undefined') BetaUI.toast?.(`🛡️ [9] Auto-Blocked ${t.name || 'Threat'}!`);
                            events.push({ kind: 'THREAT_AUTOBLOCKED', threat: t, dmg: 0 });
                        } else {
                            Vitals.hurt(14, t.kind === 'WENDIGO', t.name);
                            learned.landed(t.plan, 'hit');
                            const hitZ = ['CHEST', 'STOMACH', 'L_ARM', 'R_ARM', 'L_LEG', 'R_LEG', 'HEAD'][Math.floor((t.x * 11 + (GameState.beat || 0) * 17) % 7 + 7) % 7];
                            if (typeof World3D !== 'undefined') World3D.playerKinematics?.damageLimb?.(hitZ, 14);
                            events.push({ kind: 'THREAT_STRIKE', threat: t, dmg: 14, hitLimbId: hitZ });
                        }
                    }
                }
            }

            if (t.stun > 0) { t.stun -= dt; spd = 0; }          // knocked off balance
            const dx = tx - t.x, dz = tz - t.z, dist = Math.hypot(dx, dz);
            if (dist > 0.6) {
                t.x += (dx / dist) * Math.min(dist, spd * dt);
                t.z += (dz / dist) * Math.min(dist, spd * dt);
            }
            // the Terminus holds them in the mountains: nothing born up there comes south through the pass
            if (t.kind === 'WENDIGO' && t.homeZ < -WORLD_SCALE.FOREST_RADIUS) t.z = Math.min(t.z, -(WORLD_SCALE.FOREST_RADIUS + 40));
            if (typeof ActorCategorySystem !== 'undefined' && typeof CHAINED_SETTLEMENTS_20 !== 'undefined') {
                const layoutCfgs = (typeof EMBEDDED_SETTLEMENT_LAYOUTS !== 'undefined') ? (EMBEDDED_SETTLEMENT_LAYOUTS.settlements || {}) : null;
                const excl = ActorCategorySystem.enforceBarrierExclusion(t, t.x, t.z, Fuel.standing(), layoutCfgs);
                if (excl.blocked) {
                    t.x = excl.x;
                    t.z = excl.z;
                    t.barrierRepelled = true;
                    if (typeof NavigationAgendaSystem !== 'undefined') NavigationAgendaSystem.barrierBlocksCount++;
                    events.push({ kind: 'BARRIER_REPELLED_THREAT', threat: t, settlementId: excl.settlementId, barrierRadius: excl.barrierRadius });
                }
            }
        }
        return events;
    }
};

if (typeof DialogueRegistry !== 'undefined') {
    DialogueRegistry.openForCage = function (cage) {
        if (!cage) return null;
        this.activeActorId = cage.id;
        this.currentLine = `[${cage.name} • Prisoners Held: ${cage.prisoners.length}]`;
        const opts = [];
        cage.prisoners.forEach(pid => {
            const actor = WorldNodesSystem.getActor(pid);
            const pEntry = TacticalSector20x20.prisoners.find(x => x.id === pid);
            const labelName = actor ? actor.name : (pEntry ? pEntry.name : pid);
            if (pEntry && !pEntry.interrogated) {
                opts.push({
                    label: `INTERROGATE ${labelName.toUpperCase()} (EXTRACT HOUSE SECRET)`,
                    fn: () => {
                        const r = FacilityGrid6Stage.interrogatePrisoner(pid);
                        this.close();
                        BetaUI.toast(r.ok ? `EXTRACTED SECRET: ${r.secretEntry.secret}` : r.reason);
                    }
                });
            }
            opts.push({
                label: `RANSOM / RELEASE ${labelName.toUpperCase()} (+45T)`,
                fn: () => {
                    cage.prisoners = cage.prisoners.filter(x => x !== pid);
                    if (actor) { actor.containedIn = null; actor.bound = false; actor.isKO = false; actor.hp = actor.maxHp; actor.x = cage.x + 3; actor.z = cage.z + 3; }
                    GameState.tallies += 45;
                    this.close();
                    BetaUI.toast(`Ransomed ${labelName} (+45T)!`);
                }
            });
        });
        opts.push({ label: 'OPEN INQUEST / TACTICAL CHAMBER [G]', fn: () => { this.close(); BetaUI.openModal('TACTICAL'); } });
        opts.push({ label: 'WALK AWAY [ESC]', fn: () => this.close() });
        this.currentOptions = opts;
        return this;
    };
}

