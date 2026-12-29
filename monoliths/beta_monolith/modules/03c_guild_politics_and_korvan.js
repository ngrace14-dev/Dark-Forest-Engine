// === [MODULE: 03c_guild_politics_and_korvan.js] — Phase 2.5: Tavern Whispers, Guild Tropes, Bad Deals, Flip-Flop, NPC Heat Parity & Korvan ===

const TavernWhisperAndDossier = {
    whispers: [
        'Tavern Keep: "Check the Careers Board outside—the Merchant Liaison pays 5x skill, but Shadow Contract Hunters watch every pin."',
        'Tavern Keep: "A True Master only sits in their House seat, and even they stop at 150/200. Points 151–200 come from blood in the Churn."',
        'Tavern Keep: "Leave ONE Wanted Poster up before 19:00 Sunset, or the Scribe re-posts your entire warrant overnight."'
    ],
    knownCharacters: [
        { id: 'npc_corvus', name: 'Master Corvus Crow', occupation: 'Whisper Guild Spymaster', trainerCap: 150, seat: 'crow', tile: '16,14', status: 'ALIVE', heat: 0, posters: 0, bountyOpen: false, inQuarry: false },
        { id: 'npc_vane', name: 'High Marshal Vane', occupation: 'Terminus Surface Warden', trainerCap: 150, seat: 'terminus', tile: '10,1', status: 'ALIVE', heat: 0, posters: 0, bountyOpen: false, inQuarry: false },
        { id: 'npc_severin', name: 'Viscount Severin Shadowfen', occupation: 'Master Pre-Fuel Alchemist', trainerCap: 150, seat: 'shadowfen', tile: '14,4', status: 'ALIVE', heat: 0, posters: 0, bountyOpen: false, inQuarry: false },
        { id: 'npc_mara', name: 'Mara of Oakhaven', occupation: 'Wayward Ironwood Scout', trainerCap: 95, seat: 'oakheart', tile: '5,12', status: 'LOST', heat: 120, posters: 12, bountyOpen: false, inQuarry: false }
    ],

    getDay1Whisper(idx = 0) {
        return this.whispers[Math.abs(idx) % this.whispers.length];
    },

    syncNpcStatus(id, status, tile) {
        const npc = this.knownCharacters.find(c => c.id === id);
        if (!npc) return null;
        if (status) npc.status = status;
        if (tile) npc.tile = tile;
        return npc;
    }
};

const ContractHunterSystem = {
    activeContract: null,
    history: [],

    acceptLiaisonContract(careerId, reagentName) {
        this.activeContract = {
            id: `CTR-${this.history.length + 1}`,
            careerId: careerId || 'gatherer',
            reagent: reagentName || 'Siphon-Vine Cold Resin',
            itemCollected: false,
            hunterStatus: 'STALKING', // STALKING -> AMBUSH_READY -> REDEEMED_BY_HUNTER | REPELLED
            hunterName: 'Vesper the Board-Watcher',
            rewardTallies: 55,
            proficiencyMult: 5
        };
        return this.activeContract;
    },

    collectObjective() {
        if (!this.activeContract) return null;
        this.activeContract.itemCollected = true;
        this.activeContract.hunterStatus = 'AMBUSH_READY';
        return this.activeContract;
    },

    resolveAmbush(playerWins = true) {
        const c = this.activeContract;
        if (!c || c.hunterStatus !== 'AMBUSH_READY') return null;
        if (playerWins) {
            c.hunterStatus = 'REPELLED';
            GameState.tallies += c.rewardTallies;
            // career work pays others five times over; runecraft gets a twentieth on top
            SkillEngine.evolveInField(c.careerId, 5 * (c.careerId === 'RUNECRAFTING' ? 1 + Runecraft.CAREER_BONUS : c.proficiencyMult));
            this.history.unshift({ ...c, outcome: 'PLAYER_REDEEMED' });
            this.activeContract = null;
            return { outcome: 'PLAYER_REDEEMED', contract: c };
        }
        // Hunter kills/incapacitates seeker, loots BOTH contract & reagent, and redeems at board!
        c.hunterStatus = 'REDEEMED_BY_HUNTER';
        c.lootedContract = true;
        c.lootedReagent = true;
        c.redeemedAtBoard = true;
        if (typeof Vitals !== 'undefined') { GameState.lastFoe = c.hunterName; Vitals.knockOut(); }
        this.history.unshift({ ...c, outcome: 'STOLEN_AND_REDEEMED_BY_HUNTER' });
        this.activeContract = null;
        return { outcome: 'STOLEN_AND_REDEEMED_BY_HUNTER', contract: c };
    }
};

const GuildAndPoliticsSystem = {
    ranks: ['Rank I: Copper Tag', 'Rank II: Iron Tag', 'Rank III: Silver Seal', 'Rank IV: Gold Crest', 'Rank V: Obsidian Sovereign-Bane'],
    guildRankIdx: 0,
    tropesCompleted: [],
    animeTropes: [
        { id: 'SUBJUGATION', name: 'Monster Subjugation', desc: 'Hunt a Feral Wendigo Pack on the Churn perimeter.' },
        { id: 'SCION_ESCORT', name: 'Arrogant Scion Escort', desc: 'Escort a pampered Noble scion across an unanchored trail.' },
        { id: 'SPORE_HARVEST', name: 'Rare Spore Harvesting', desc: 'Extract Pale-Cap spores from a shifting Titan Grave.' },
        { id: 'VAULT_DELVE', name: 'Dungeon Vault Delve', desc: 'Descend into a submerged Aethelian spatial vault.' },
        { id: 'RANK_TRIAL', name: 'Rank-Up Sparring Trial', desc: 'Best a Guild Exam Instructor in single combat.' }
    ],
    patronHouseId: 'aethel',
    allegianceHistory: ['aethel'],
    exposedTraps: 0,

    completeAnimeTrope(tropeId) {
        const t = this.animeTropes.find(x => x.id === tropeId);
        if (!t) return null;
        if (!this.tropesCompleted.includes(tropeId)) this.tropesCompleted.push(tropeId);
        this.guildRankIdx = Math.min(4, this.tropesCompleted.length);
        GameState.tallies += 30;
        GameState.storyDensity += 3;
        return { rank: this.ranks[this.guildRankIdx], rankNum: this.guildRankIdx + 1, trope: t };
    },

    executeHiddenBadDeal(houseId, exposeTrap = true) {
        const h = NOBLE_HOUSES_19.find(x => x.id === houseId) || NOBLE_HOUSES_19[0];
        if (exposeTrap) {
            this.exposedTraps++;
            const pkt = CompactedHistoryEngine.mintFactPacket(
                'HIDDEN_BAD_DEAL',
                `${h.name} Concealed Trap Exposed`,
                `5-Property Dossier [Source:Guild | Owner:${h.id} | Value:70 | Cost:RivalHeat | Risk:Political] — ${h.secret}`,
                'THE_CROWN',
                'INSTITUTIONAL_REVISION'
            );
            return { exposed: true, packet: pkt };
        }
        GameState.tallies += 25;
        return { exposed: false, packet: null };
    },

    executeBlatantBadDeal(houseId) {
        const h = NOBLE_HOUSES_19.find(x => x.id === houseId) || NOBLE_HOUSES_19[0];
        // Terrible material pay (5T) for extreme risk, ONLY non-story path to direct House Leader Favor
        GameState.tallies += 5;
        GameState.hp = Math.max(15, GameState.hp - 15);
        GameState.houseFavor[h.id] = Math.min(100, (GameState.houseFavor[h.id] || 40) + 18);
        return { houseId: h.id, newFavor: GameState.houseFavor[h.id], payTallies: 5 };
    },

    flipAllegiance(newHouseId) {
        const h = NOBLE_HOUSES_19.find(x => x.id === newHouseId);
        if (!h) return null;
        const prev = this.patronHouseId;
        this.patronHouseId = h.id;
        this.allegianceHistory.push(h.id);
        NOBLE_HOUSES_19.forEach(x => { x.allied = (x.id === h.id); });
        return { previousHouseId: prev, currentHouseId: h.id, flipsCount: this.allegianceHistory.length - 1 };
    }
};

const ActorHeatSystem = {
    getTier(heat) {
        if (heat <= 0) return { tier: 0, label: 'CLEAR' };
        if (heat < 100) return { tier: 1, label: 'T1 SHADOW' };
        if (heat < 250) return { tier: 2, label: 'T2 CORDON' };
        if (heat < 400) return { tier: 3, label: 'T3 ENFORCERS' };
        if (heat < 550) return { tier: 4, label: 'T4 400+ INFAMY' };
        return { tier: 5, label: 'T5 OPEN GUILD BOUNTY' };
    },

    applyCrime(unit, amount, reason = 'Offense') {
        if (!unit) return null;
        unit.heat = Math.min(600, (unit.heat || 0) + amount);
        unit.posters = Math.ceil(unit.heat / 10);
        if (unit.heat >= 550) unit.bountyOpen = true;
        const t = this.getTier(unit.heat);
        return { unitId: unit.id || 'player', heat: unit.heat, posters: unit.posters, tier: t.tier, label: t.label, bountyOpen: Boolean(unit.bountyOpen), reason };
    },

    remandUnitToQuarry(unit, hours = 8) {
        if (!unit) return null;
        unit.inQuarry = true;
        unit.quarryHours = hours;
        if (unit === GameState) GameState.mode = 'QUARRY';
        return { unitId: unit.id || 'player', inQuarry: true, quarryHours: hours };
    }
};

const KorvanSystem = {
    name: 'Korvan the Variable (The Pale Sovereign)',
    ageObjective: 18000,
    agePerceived: 12000,
    heraldWendigos: [],
    vampirePurgatoryCount: 0,

    performMacabreCommunion(commanderName, storyDensity = 45) {
        if (storyDensity < 20) return { ok: false, reason: 'Insufficient Story Density to warrant Macabre Communion.' };
        const herald = {
            id: `HERALD-${this.heraldWendigos.length + 1}`,
            name: `Herald Wendigo (${commanderName})`,
            intelligent: true,
            sourceDensity: storyDensity
        };
        this.heraldWendigos.push(herald);
        CompactedHistoryEngine.mintFactPacket(
            'MACABRE_COMMUNION',
            `Macabre Communion: ${herald.name}`,
            `Korvan force-fed frozen fungal flesh to ${commanderName}, mutating them into an intelligent Herald Wendigo.`,
            'HOUSE_TERMINUS',
            'SUPPRESSED_ROOT'
        );
        return { ok: true, herald };
    },

    enterVampirePurgatory(arcanistName) {
        this.vampirePurgatoryCount++;
        return {
            arcanist: arcanistName,
            state: 'VAMPIRISM_STARVATION_PURGATORY',
            note: 'Centuries of total starvation halted biology in prolonged vampirism prior to Alpha Wendigo collapse.'
        };
    }
};

const HuntsmanMantleSystem = {
    holderName: 'Alden the Last Worthy',
    lastHarvestedStats: 85,
    refugeesDiverted: true,
    scornHoursRemaining: 0,
    markedTargets: [],

    transferMantleOnAlphaSlay(worthyWarriorName) {
        const prev = this.holderName;
        this.holderName = worthyWarriorName;
        return { previousHolder: prev, newHolder: this.holderName };
    },

    evaluateCandidate(candidate) {
        if (!candidate) return { marked: false, reason: 'NO_CANDIDATE' };
        if (candidate.isRefugee && this.refugeesDiverted) {
            return { marked: false, reason: 'REFUGEE_HUNGER_DIVERTED' };
        }
        if (candidate.sensoryVoid || candidate.storyDensity === 0) {
            return { marked: false, reason: 'ZERO_DENSITY_SENSORY_VOID_IGNORED' };
        }
        const qualifies = (candidate.stats || 0) > this.lastHarvestedStats || Boolean(candidate.epitaphFabricated);
        if (!qualifies) return { marked: false, reason: 'BELOW_LAST_HARVESTED_BASELINE' };
        this.markedTargets.push(candidate.name || 'Unnamed Noble');
        return { marked: true, idol: 'SPHERICAL_IDOL', target: candidate.name };
    },

    inflictBeatdownAndScorn(candidate) {
        if (!candidate) return null;
        candidate.hpPct = 5;
        this.scornHoursRemaining = 24;
        if (candidate === GameState) {
            GameState.hp = Math.max(5, Math.round(GameState.maxHp * 0.05));
            GameState.orbMarkActive = true;
        }
        return { hpPct: 5, scornHoursRemaining: 24, status: 'HUNTSMAN_SCORN_24H' };
    },

    tickHours(hours = 1) {
        if (this.scornHoursRemaining > 0) {
            this.scornHoursRemaining = Math.max(0, this.scornHoursRemaining - hours);
        }
        return this.scornHoursRemaining;
    }
};


