// === [MODULE: 03e_living_world_nodes_and_dialogue.js] — Phase 3.1: Physicalized World Nodes, Kenshi Kidnap/Dialogue, Trade Window, Entropy Shade & 7-Day Time Dilation ===

const _crowPos = CHAINED_SETTLEMENTS_20.find(s => s.id === 'crow') || { x: 110, z: 78 };
const _shadowPos = CHAINED_SETTLEMENTS_20.find(s => s.id === 'shadowfen') || { x: 78, z: -94 };
const _termPos = CHAINED_SETTLEMENTS_20.find(s => s.id === 'terminus') || { x: 0, z: -1980 };

const WorldNodesSystem = {
    actors: [
        {
            id: 'npc_merchant_citadel', name: 'Factor Vex (Crown Quartermaster)', role: 'MERCHANT', houseId: 'aethel',
            x: 12, z: 10, hp: 90, maxHp: 90, isKO: false, bound: false, carriedBy: null, containedIn: null,
            inventory: { fuelCrates: 3, rations: 6, ironCages: 2, coldResin: 4 }, baseTallyReserve: 220
        },
        {
            id: 'npc_broker_crow', name: 'Whisper-Broker Nyx (House Crow)', role: 'MERCHANT', houseId: 'crow',
            x: _crowPos.x + 8, z: _crowPos.z + 6, hp: 85, maxHp: 85, isKO: false, bound: false, carriedBy: null, containedIn: null,
            inventory: { fuelCrates: 1, rations: 3, ironCages: 3, coldResin: 6 }, baseTallyReserve: 340
        },
        {
            id: 'npc_guard_citadel', name: 'Chancery Sentinel Gareth', role: 'GUARD', houseId: 'aethel',
            x: -10, z: 12, hp: 110, maxHp: 110, isKO: false, bound: false, carriedBy: null, containedIn: null,
            inventory: { rations: 2 }, baseTallyReserve: 45
        },
        {
            id: 'npc_liaison_shadowfen', name: 'Retort Specialist Orin', role: 'SPECIALIST', houseId: 'shadowfen',
            x: _shadowPos.x + 8, z: _shadowPos.z - 6, hp: 80, maxHp: 80, isKO: false, bound: false, carriedBy: null, containedIn: null,
            inventory: { coldResin: 3 }, baseTallyReserve: 60
        },
        {
            id: 'npc_tavern_keep', name: 'The Weave Tavern Keep', role: 'TAVERN', houseId: 'aethel',
            x: -14, z: -8, hp: 95, maxHp: 95, isKO: false, bound: false, carriedBy: null, containedIn: null,
            inventory: { rations: 10 }, baseTallyReserve: 120
        }
    ],
    questBoards: [
        { id: 'board_citadel', name: 'Obsidian Citadel Job & Careers Board', houseId: 'aethel', x: 3.2, z: 3.2 },
        { id: 'board_terminus', name: "World's End Gate Job & Careers Board", houseId: 'terminus', x: _termPos.x + 3.2, z: _termPos.z + 3.2 }
    ],
    cages: [
        { id: 'cage_citadel_inquest', name: 'Basalt Inquest Cage', x: -22, z: -14, prisoners: [] },
        { id: 'cage_rookery', name: 'Whisper-Cell Cage', x: _crowPos.x - 10, z: _crowPos.z + 10, prisoners: [] }
    ],
    carriedActorId: null,

    initAllSettlementPopulations() {
        const radiusMap = { aethel: 195, terminus: 150, thorn: 115, shadowfen: 120, mire: 125 };
        const citizenTitles = [
            ['Market Hawker', 'CITIZEN', 1.75],
            ['Chancery Acolyte', 'CITIZEN', 1.85],
            ['Guild Courier', 'CITIZEN', 2.05],
            ['Supply Porter', 'PORTER', 1.65],
            ['Lantern Keeper', 'CITIZEN', 1.80],
            ['Hearth Artisan', 'PORTER', 1.70],
            ['Ration Baker', 'CITIZEN', 1.75],
            ['Wayfarer Scribe', 'CITIZEN', 1.95],
            ['Tannery Apprentice', 'PORTER', 1.70],
            ['Plaza Chronicler', 'CITIZEN', 1.80]
        ];
        const guardTitles = ['Gate Sentinel', 'Ring Watchman', 'Plaza Warden', 'Bastion Guard'];

        for (let sIdx = 0; sIdx < CHAINED_SETTLEMENTS_20.length; sIdx++) {
            const s = CHAINED_SETTLEMENTS_20[sIdx];
            const R = radiusMap[s.id] || 52;
            if (!this.actors.some(a => a.houseId === s.id && a.role === 'MERCHANT')) {
                this.actors.push({
                    id: `npc_merchant_${s.id}`,
                    name: `${s.seat} Quartermaster`,
                    role: 'MERCHANT',
                    houseId: s.id,
                    settlementX: s.x, settlementZ: s.z, settlementRadius: R,
                    x: s.x + 9, z: s.z + 7,
                    hp: 90, maxHp: 90, isKO: false, bound: false, carriedBy: null, containedIn: null,
                    inventory: { fuelCrates: 2, rations: 5, ironCages: 1, coldResin: 3 },
                    baseTallyReserve: 160
                });
            }
            if (!this.actors.some(a => a.houseId === s.id && a.role === 'GUARD')) {
                this.actors.push({
                    id: `npc_guard_${s.id}`,
                    name: `${s.seat} Chain-Warden`,
                    role: 'GUARD',
                    houseId: s.id,
                    settlementX: s.x, settlementZ: s.z, settlementRadius: R,
                    x: s.x - 9, z: s.z + 8,
                    hp: 115, maxHp: 115, isKO: false, bound: false, carriedBy: null, containedIn: null,
                    inventory: { rations: 2 },
                    baseTallyReserve: 45
                });
            }
            const extraCitizens = R >= 140 ? 10 : (R >= 100 ? 7 : 4);
            for (let c = 0; c < extraCitizens; c++) {
                const cid = `npc_citizen_${s.id}_${c + 1}`;
                if (this.actors.some(a => a.id === cid)) continue;
                const [title, role, spd] = citizenTitles[(sIdx * 3 + c) % citizenTitles.length];
                const ang = ((c / extraCitizens) * Math.PI * 2) + sIdx * 0.4;
                const dist = Math.min(R * 0.65, 10 + (c % 4) * (R * 0.14));
                this.actors.push({
                    id: cid,
                    name: `${s.seat} ${title}`,
                    role,
                    houseId: s.id,
                    settlementX: s.x, settlementZ: s.z, settlementRadius: R,
                    x: s.x + Math.cos(ang) * dist,
                    z: s.z + Math.sin(ang) * dist,
                    speed: spd,
                    hp: 75, maxHp: 75, isKO: false, bound: false, carriedBy: null, containedIn: null,
                    inventory: { rations: 1 },
                    baseTallyReserve: 25
                });
            }
            const extraGuards = R >= 140 ? 4 : (R >= 100 ? 2 : 1);
            for (let g = 0; g < extraGuards; g++) {
                const gid = `npc_watch_${s.id}_${g + 1}`;
                if (this.actors.some(a => a.id === gid)) continue;
                const ang = ((g / extraGuards) * Math.PI * 2) + 0.35;
                const dist = Math.min(R * 0.72, 14 + g * (R * 0.12));
                this.actors.push({
                    id: gid,
                    name: `${s.seat} ${guardTitles[g % guardTitles.length]}`,
                    role: 'GUARD',
                    houseId: s.id,
                    settlementX: s.x, settlementZ: s.z, settlementRadius: R,
                    x: s.x + Math.cos(ang) * dist,
                    z: s.z + Math.sin(ang) * dist,
                    speed: 2.5 + (g % 2) * 0.3,
                    hp: 110, maxHp: 110, isKO: false, bound: false, carriedBy: null, containedIn: null,
                    inventory: { rations: 2 },
                    baseTallyReserve: 40
                });
            }
            if (!this.questBoards.some(b => b.houseId === s.id)) {
                this.questBoards.push({
                    id: `board_${s.id}`,
                    name: `${s.seat} Job & Careers Board`,
                    houseId: s.id,
                    x: s.x + 3.2, z: s.z + 3.2
                });
            }
        }
        this.actors.forEach(a => {
            if (a.settlementX === undefined) {
                const seat = CHAINED_SETTLEMENTS_20.find(s => s.id === a.houseId);
                if (seat) {
                    a.settlementX = seat.x;
                    a.settlementZ = seat.z;
                    a.settlementRadius = radiusMap[seat.id] || 52;
                }
            }
        });
        if (!this.actors.some(a => a.id === 'npc_epitaph_archivist')) {
            this.actors.push({
                id: 'npc_epitaph_archivist',
                name: 'Archivist Soren (Epitaph #21)',
                role: 'SPECIALIST',
                houseId: 'epitaph',
                x: SANCTUARIES.epitaph.x + 6, z: SANCTUARIES.epitaph.z + 6,
                hp: 120, maxHp: 120, isKO: false, bound: false, carriedBy: null, containedIn: null,
                inventory: { rations: 8 },
                baseTallyReserve: 250
            });
        }
    },

    getActor(id) { return this.actors.find(a => a.id === id) || null; },

    findNearestActor(x, z, maxDist = 7.5, filterFn = null) {
        let best = null, bestD = maxDist;
        for (const a of this.actors) {
            if (a.containedIn || a.carriedBy === 'player') continue;
            if (filterFn && !filterFn(a)) continue;
            const d = Math.hypot(a.x - x, a.z - z);
            if (d < bestD) { bestD = d; best = a; }
        }
        return best;
    },

    findNearestNode(x, z, maxDist = 7.5) {
        const carried = this.carriedActorId ? this.getActor(this.carriedActorId) : null;
        if (carried) {
            for (const c of this.cages) {
                if (Math.hypot(c.x - x, c.z - z) < maxDist) return { kind: 'CAGE', data: c };
            }
        }
        let best = null;
        let bestDist = maxDist;
        for (const a of this.actors) {
            if (a.containedIn || a.carriedBy === 'player') continue;
            const d = Math.hypot(a.x - x, a.z - z);
            if (d < bestDist) { bestDist = d; best = { kind: 'ACTOR', data: a }; }
        }
        for (const b of this.questBoards) {
            const d = Math.hypot(b.x - x, b.z - z);
            if (d < bestDist) { bestDist = d; best = { kind: 'BOARD', data: b }; }
        }
        for (const c of this.cages) {
            const d = Math.hypot(c.x - x, c.z - z);
            if (d < bestDist) { bestDist = d; best = { kind: 'CAGE', data: c }; }
        }
        return best;
    },

    strikeNearestActor(x, z, dmg = 34) {
        const target = this.findNearestActor(x, z, 7.5, a => !a.isKO);
        if (!target) return { hit: false, reason: 'No conscious actor within melee reach (7.5u).' };
        target.hp = Math.max(1, target.hp - dmg);
        SkillEngine.evolveInField('MELEE_ATT', 1.2);
        GameState.heat = Math.min(600, GameState.heat + 25);
        GameState.heatCheckpoint = Math.max(GameState.heatCheckpoint, GameState.heat);
        if (target.hp <= target.maxHp * 0.15) {
            target.isKO = true;
            if (typeof NavigationAgendaSystem !== 'undefined') NavigationAgendaSystem.reportAssaultOrRobbery(target);
            return { hit: true, knockedOut: true, actor: target };
        }
        if (typeof NavigationAgendaSystem !== 'undefined') NavigationAgendaSystem.reportAssaultOrRobbery(target);
        return { hit: true, knockedOut: false, actor: target };
    },

    pickUpActor(actorId) {
        if (this.carriedActorId) return { ok: false, reason: 'Already carrying an actor! Press [R] to drop/bind or [E] at a Cage.' };
        const a = this.getActor(actorId);
        if (!a || a.containedIn) return { ok: false, reason: 'Actor unavailable.' };
        if (!a.isKO && !a.bound) return { ok: false, reason: `${a.name} is still conscious! Knock them out [J] to <=15% HP first.` };
        a.carriedBy = 'player';
        this.carriedActorId = a.id;
        return { ok: true, actor: a };
    },

    dropOrBindCarried(x, z, bind = true) {
        if (!this.carriedActorId) return { ok: false, reason: 'Not carrying anyone.' };
        const a = this.getActor(this.carriedActorId);
        this.carriedActorId = null;
        if (!a) return { ok: false };
        a.carriedBy = null;
        a.x = x + 1.5;
        a.z = z + 1.5;
        if (bind) a.bound = true;
        return { ok: true, actor: a, bound: a.bound };
    },

    lockCarriedInCage(cageId) {
        if (!this.carriedActorId) return { ok: false, reason: 'Carry a KO/bound actor first before locking in a Cage.' };
        const cage = this.cages.find(c => c.id === cageId);
        const a = this.getActor(this.carriedActorId);
        if (!cage || !a) return { ok: false };
        a.carriedBy = null;
        a.containedIn = cage.id;
        a.bound = true;
        a.x = cage.x;
        a.z = cage.z;
        this.carriedActorId = null;
        if (!cage.prisoners.includes(a.id)) cage.prisoners.push(a.id);
        if (!TacticalSector20x20.prisoners.some(p => p.id === a.id)) {
            TacticalSector20x20.prisoners.push({ id: a.id, name: a.name, houseId: a.houseId, interrogated: false });
        }
        return { ok: true, actor: a, cage };
    },

    syncCarriedPosition(x, z) {
        if (!this.carriedActorId) return;
        const a = this.getActor(this.carriedActorId);
        if (a) { a.x = x; a.z = z; }
    }
};
WorldNodesSystem.initAllSettlementPopulations();

const EntropyShadeSystem = {
    x: 0, z: 0,
    currentVillageIdx: 0,
    visitedThisShift: new Set(),
    mutationsTriggered: 0,

    step(day, clock) {
        const totalHouses = NOBLE_HOUSES_19.length;
        const idx = Math.floor((((day - 1) + (clock / 24)) / 14) * totalHouses) % totalHouses;
        const target = NOBLE_HOUSES_19[idx] || NOBLE_HOUSES_19[0];
        this.x += (target.x - this.x) * 0.22;
        this.z += (target.z - this.z) * 0.22;
        this.currentVillageIdx = idx;
        if (!this.visitedThisShift.has(target.id)) {
            this.visitedThisShift.add(target.id);
            this.mutationsTriggered++;
            MicroPhysicsAndVoid.addVoidTaint(0.04, 0.55);
            return { enteredHouse: target, mutationsTriggered: this.mutationsTriggered };
        }
        return null;
    },

    resetShift() {
        this.visitedThisShift.clear();
    }
};

const RelativityTimeSystem = {
    inTimeDilation: false,
    dilationDaysRemaining: 0,
    visualShiftFlashTimer: 0,
    horizonRotationDeg: 0,

    getBiome(x, z) {
        const r = Math.hypot(x, z);
        if (r > WORLD_SCALE.MOUNTAIN_OUTER_RADIUS) return 'ENDLESS_DUNES';
        if (r > WORLD_SCALE.FOREST_RADIUS) return 'MOUNTAIN_RING';
        return 'DARK_FOREST';
    },

    onShiftTrigger(x, z) {
        const biome = this.getBiome(x, z);
        this.visualShiftFlashTimer = 4.0;
        this.horizonRotationDeg = (this.horizonRotationDeg + 18) % 360;
        if (biome === 'MOUNTAIN_RING' || biome === 'ENDLESS_DUNES') {
            this.inTimeDilation = true;
            this.dilationDaysRemaining = 7;
            return { dilated: true, biome, extraDays: 7 };
        }
        this.inTimeDilation = false;
        this.dilationDaysRemaining = 0;
        return { dilated: false, biome, extraDays: 0 };
    },

    stepDilationDay() {
        if (!this.inTimeDilation) return false;
        this.dilationDaysRemaining = Math.max(0, this.dilationDaysRemaining - 1);
        if (this.dilationDaysRemaining === 0) {
            this.inTimeDilation = false;
            return true;
        }
        return false;
    },

    checkForestReentry(x, z) {
        if (!this.inTimeDilation) return null;
        if (this.getBiome(x, z) === 'DARK_FOREST') {
            const skipped = this.dilationDaysRemaining;
            this.inTimeDilation = false;
            this.dilationDaysRemaining = 0;
            this.visualShiftFlashTimer = 2.5;
            return { snapped: true, skippedDays: skipped };
        }
        return null;
    }
};
const HeraldSeedLifecycle = {
    seedNode: { x: -115, z: 40, pickedUp: false, planted: false, bloomed: false },
    carryingSeed: false,
    defenseTimer: 0,
    ambushStalkers: [],

    pickUpSeed(x, z) {
        if (this.seedNode.pickedUp || this.seedNode.planted) return { ok: false };
        if (Math.hypot(this.seedNode.x - x, this.seedNode.z - z) > 10) return { ok: false, reason: 'Too far from Seed Node (-115, 40).' };
        this.seedNode.pickedUp = true;
        this.carryingSeed = true;
        return { ok: true, msg: 'Picked up the Luminous Seed! Carry it to the World-Tree (-95, -20) — it feeds on your warmth in transit.' };
    },

    plantAtWorldTree(x, z) {
        if (!this.carryingSeed) return { ok: false, reason: 'Find and carry the Seed Node (-115, 40) first.' };
        if (Math.hypot(SANCTUARIES.world_tree.x - x, SANCTUARIES.world_tree.z - z) > 16) {
            return { ok: false, reason: 'Must stand at the World-Tree (-95, -20) to plant the Seed.' };
        }
        this.carryingSeed = false;
        this.seedNode.planted = true;
        this.defenseTimer = 10.0;
        this.ambushStalkers = [
            { id: 'seed_stalker_1', name: 'Sovereign Hound', hp: 50, x: SANCTUARIES.world_tree.x + 10, z: SANCTUARIES.world_tree.z + 8 },
            { id: 'seed_stalker_2', name: 'Ash Stalker', hp: 50, x: SANCTUARIES.world_tree.x - 10, z: SANCTUARIES.world_tree.z + 8 }
        ];
        return { ok: true, msg: 'Seed planted into the World-Tree! Defend the roots for 10s against Sovereign Stalkers!' };
    },

    step(dt) {
        if (this.carryingSeed) GameState.warmth = Math.max(0, GameState.warmth - 1.4 * dt);
        if (this.seedNode.planted && !this.seedNode.bloomed && this.defenseTimer > 0) {
            this.defenseTimer = Math.max(0, this.defenseTimer - dt);
            if (this.defenseTimer <= 0) {
                this.seedNode.bloomed = true;
                GameState.heraldOfSeed = true;
                GameState.storyDensity += 10;
                CompactedHistoryEngine.mintFactPacket('HERALD_SEED', 'World-Tree Herald Bloom', 'Physical Seed planted & defended at the World-Tree.', 'SURFACE_VILLAGES', 'SUPPRESSED_ROOT');
                return { bloomed: true };
            }
        }
        return null;
    }
};

const TradeWindowSystem = {
    activeMerchantId: null,
    prices: { fuelCrates: 28, rations: 8, ironCages: 18, coldResin: 14 },

    buyItem(merchantId, itemKey) {
        const m = WorldNodesSystem.getActor(merchantId);
        if (!m || !m.inventory || (m.inventory[itemKey] || 0) <= 0) return { ok: false, msg: 'Out of stock in Merchant inventory.' };
        const price = this.prices[itemKey] || 15;
        if (GameState.tallies < price) return { ok: false, msg: `Need ${price} Tallies.` };
        GameState.tallies -= price;
        m.inventory[itemKey]--;
        m.baseTallyReserve += price;
        if (itemKey === 'fuelCrates') GameState.fuel++;
        else if (itemKey === 'rations') GameState.hunger = Math.min(100, GameState.hunger + 35);
        return { ok: true, msg: `Purchased 1 ${itemKey} (-${price}T) from ${m.name}.` };
    },

    sellFactDossier(merchantId, packetIndex = 0) {
        const m = WorldNodesSystem.getActor(merchantId);
        const pkt = CompactedHistoryEngine.packets[packetIndex];
        if (!m || !pkt) return { ok: false, msg: 'No Fact Dossier or Merchant available.' };
        const rivalBonus = (pkt.ceiling === 'THE_CROWN' && m.houseId !== 'aethel') ? 2.0 : 1.0;
        const payout = Math.round(35 * rivalBonus);
        GameState.tallies += payout;
        m.baseTallyReserve = Math.max(0, m.baseTallyReserve - payout);
        CompactedHistoryEngine.packets.splice(packetIndex, 1);
        return { ok: true, payout, rivalBonus, dossierTitle: pkt.eventTitle, msg: `Sold "${pkt.eventTitle}" to ${m.name} (+${payout}T${rivalBonus > 1 ? ' • 2x Rival Bonus' : ''}).` };
    }
};

const DialogueRegistry = {
    activeActorId: null,
    currentLine: '',
    currentRawLine: '',
    currentVoiceProfile: null,
    currentOptions: [],

    openForActor(actor) {
        if (!actor) return null;
        this.activeActorId = actor.id;
        this.currentVoiceProfile = typeof DialogueJuiceEngine !== 'undefined' ? DialogueJuiceEngine.getVoiceProfile(actor.role) : null;
        const opts = [];

        if (actor.isKO || actor.bound) {
            this.currentLine = `[${actor.name} is ${actor.isKO ? 'UNCONSCIOUS' : 'BOUND'} • HP ${Math.round(actor.hp)}/${actor.maxHp} • Agenda: ${actor.agenda || 'IDLE'}]`;
            this.currentRawLine = `[sad]${this.currentLine}`;
            opts.push({ label: 'PICK UP / CARRY (KENSHI LAW)', fn: () => { const r = WorldNodesSystem.pickUpActor(actor.id); this.close(); BetaUI.toast(r.ok ? `Carrying ${r.actor.name} — take to a Cage [E] or Drop/Bind [R]` : r.reason); } });
            if (typeof NavigationAgendaSystem !== 'undefined') {
                opts.push({ label: `LOOT INVENTORY (${actor.inventory?.fuelCrates || 0} Fuel, ${actor.baseTallyReserve || 0}T)`, fn: () => { const r = NavigationAgendaSystem.lootActor(actor.id); this.close(); BetaUI.toast(r.msg); } });
            }
            opts.push({ label: 'LEAVE ON GROUND', fn: () => this.close() });
            this.currentOptions = opts;
            return this;
        }

        if (actor.role === 'MERCHANT') {
            this.currentLine = GameState.heat >= 100
                ? `"Keep your hood down, seeker. You've got ${Math.ceil(GameState.heat / 10)} Chancery posters hanging—make your trade quick."`
                : `"Ledgers balanced. Looking to buy barrier fuel, iron cages, or offload any Fact Dossiers?"`;
            opts.push({ label: 'OPEN TRADE WINDOW (BUY / SELL INFO)', fn: () => { TradeWindowSystem.activeMerchantId = actor.id; this.close(); BetaUI.openModal('TRADE'); } });
            if (CompactedHistoryEngine.packets.length > 0) {
                opts.push({ label: `QUICK-SELL TOP DOSSIER (${CompactedHistoryEngine.packets[0].eventTitle})`, fn: () => { const r = TradeWindowSystem.sellFactDossier(actor.id, 0); BetaUI.toast(r.msg); this.openForActor(actor); BetaUI.renderKenshiDialogue?.(); } });
            }
        } else if (actor.role === 'GUARD') {
            this.currentLine = GameState.heat > 0
                ? `"Halt! Chancery tallies show ${GameState.heat} Heat under your name."`
                : `"Keep your blades sheathed inside the Citadel perimeter, hired hand."`;
            if (GameState.heat > 0 && GameState.tallies >= 30) {
                opts.push({ label: 'PAY CHANCERY BRIBE (-50 HEAT, 30T)', fn: () => { GameState.tallies -= 30; GameState.heat = Math.max(0, GameState.heat - 50); BetaUI.toast('Bribed Sentinel (-50 Heat).'); this.openForActor(actor); BetaUI.renderKenshiDialogue?.(); } });
            }
            if (WorldNodesSystem.carriedActorId) {
                opts.push({ label: 'SURRENDER CARRIED PRISONER (+40T)', fn: () => { const a = WorldNodesSystem.getActor(WorldNodesSystem.carriedActorId); WorldNodesSystem.carriedActorId = null; if (a) a.containedIn = 'chancery'; GameState.tallies += 40; BetaUI.toast('Turned in prisoner (+40T).'); this.close(); } });
            }
        } else if (actor.role === 'TAVERN') {
            this.currentLine = `"${TavernWhisperAndDossier.getDay1Whisper(GameState.day)}"`;
            opts.push({ label: 'BUY RATION & WARMTH REST (10T)', fn: () => { if (GameState.tallies >= 10) { GameState.tallies -= 10; GameState.hunger = 100; GameState.warmth = 100; GameState.hp = GameState.maxHp; BetaUI.toast('Rested & Fed (+100% Vitae/Hunger/Warmth).'); } else BetaUI.toast('Need 10 Tallies.'); this.close(); } });
            opts.push({ label: 'OPEN KNOWN CHARACTERS DOSSIER', fn: () => { this.close(); BetaUI.openModal('CODEX', 'KORVAN'); } });
        } else {
            const taskDesc = actor.currentTask ? ` Currently: ${actor.currentTask}.` : '';
            this.currentLine = GameState.heraldOfSeed
                ? `"The World-Tree's roots hum around you, Herald. House ${actor.houseId.toUpperCase()} awaits your counsel."${taskDesc}`
                : `"Watch the Churn outside the walls—every ring road keeps us tethered to the Anchor Stone."${taskDesc}`;
            opts.push({ label: 'ASK ABOUT LOCAL HOUSE SEAT', fn: () => { this.close(); BetaUI.openModal('SITE', 'OVERVIEW'); } });
        }

        opts.push({ label: 'WALK AWAY [ESC]', fn: () => this.close() });
        this.currentOptions = opts;
        this.currentRawLine = (typeof DialogueJuiceEngine !== 'undefined')
            ? DialogueJuiceEngine.formatActorDialogueLine(actor, this.currentLine, { heat: GameState.heat, heraldOfSeed: GameState.heraldOfSeed })
            : this.currentLine;
        return this;
    },

    close() {
        this.activeActorId = null;
        this.currentOptions = [];
        if (typeof document !== 'undefined') document.getElementById('kenshi-dialogue-box')?.classList.add('hidden');
    }
};


