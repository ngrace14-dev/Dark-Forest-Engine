// === [MODULE: 02_epistemic_and_runes.js] — CompactedHistoryEngine, Semantic Decay, Elder Futhark Runakefli & >185 Atrophy ===

const ELDER_FUTHARK_24 = [
    'ᚠ','ᚢ','ᚦ','ᚨ','ᚱ','ᚲ','ᚷ','ᚹ',
    'ᚺ','ᚾ','ᛁ','ᛃ','ᛇ','ᛈ','ᛉ','ᛊ',
    'ᛏ','ᛒ','ᛖ','ᛗ','ᛚ','ᛜ','ᛞ','ᛟ'
];

const FUTHARK_MAP = {
    a:'ᚨ', b:'ᛒ', c:'ᚲ', d:'ᛞ', e:'ᛖ', f:'ᚠ', g:'ᚷ', h:'ᚺ',
    i:'ᛁ', j:'ᛃ', k:'ᚲ', l:'ᛚ', m:'ᛗ', n:'ᚾ', o:'ᛟ', p:'ᛈ',
    q:'ᚲᚹ', r:'ᚱ', s:'ᛊ', t:'ᛏ', u:'ᚢ', v:'ᚢ', w:'ᚹ', x:'ᚲᛊ', y:'ᛃ', z:'ᛉ'
};

const RunicTallyEngine = {
    transliterate(text) {
        const clean = String(text || '').toLowerCase()
            .replace(/knight/g, 'nait')
            .replace(/stone/g, 'ston')
            .replace(/th/g, 'ᚦ')
            .replace(/ng/g, 'ᛜ')
            .replace(/([a-z])\1+/g, '$1');
        let out = '';
        for (const ch of clean) {
            if (ch === ' ') out += '᛬';
            else if (FUTHARK_MAP[ch]) out += FUTHARK_MAP[ch];
            else if (ch === 'ᚦ' || ch === 'ᛜ') out += ch;
        }
        return out || 'ᚠ';
    },
    formatNotches(qty) {
        let q = Math.max(0, Math.floor(qty));
        const tens = '᛭'.repeat(Math.floor(q / 10)); q %= 10;
        const fives = '×'.repeat(Math.floor(q / 5)); q %= 5;
        const ones = '|'.repeat(q);
        return tens + fives + ones || '|';
    },
    bindSeal(houseId) {
        const h = String(houseId || 'aethel');
        const a = ELDER_FUTHARK_24[h.charCodeAt(0) % 24];
        const b = ELDER_FUTHARK_24[(h.charCodeAt(h.length - 1) + 7) % 24];
        return `[${a}᛭${b}]`;
    },
    mintSplitTally(houseId, verb, commodity, qty) {
        const owner = houseId.toUpperCase();
        const formula = `${owner} ᛬ ${verb} ᛬ ${commodity} ᛬ ${qty}`;
        const runes = this.transliterate(formula);
        const notches = this.formatNotches(qty);
        const seal = this.bindSeal(houseId);
        const grainSeed = (houseId.length * 131 + qty * 17 + verb.charCodeAt(0)) % 9973;
        const grainVector = `G-${grainSeed.toString(16).toUpperCase().padStart(4, '0')}`;
        const checksum = ((grainSeed * 31 + runes.length * 7 + qty) % 65535).toString(16).toUpperCase().padStart(4, '0');
        return {
            id: `TALLY-${Date.now().toString(36).slice(-4).toUpperCase()}`,
            houseId, formula, runes, notches, seal, qty,
            stockShard: { role: 'CREDITOR_STOCK', seal, notches, grainVector, checksum },
            foilShard: { role: 'DEBTOR_FOIL', seal, notches, grainVector, checksum },
            forged: false
        };
    },
    verifySplitTally(stockShard, foilShard) {
        if (!stockShard || !foilShard) return { valid: false, reason: 'Missing Stock or Foil shard.' };
        const grainMatch = stockShard.grainVector === foilShard.grainVector;
        const notchMatch = stockShard.notches === foilShard.notches;
        const sumMatch = stockShard.checksum === foilShard.checksum;
        const valid = grainMatch && notchMatch && sumMatch;
        return {
            valid,
            reason: valid
                ? `VERIFIED (${stockShard.grainVector} • Checksum ${stockShard.checksum})`
                : `FORGERY DETECTED (${!grainMatch ? 'Wood-Grain Fracture Mismatch' : (!notchMatch ? 'Notch Tampering' : 'Checksum Error')})`
        };
    }
};

const CompactedHistoryEngine = {
    packets: [],
    tombstones: [],
    decayMode: 'VERBATIM',

    initTombstones() {
        this.tombstones = NOBLE_HOUSES_19.map((h, i) => ({
            houseId: h.id,
            houseName: h.name,
            founder: `Founder ${h.name.replace('House ', '')}`,
            epitaph: `${h.seat} ᛬ ${h.blessed10 ? 'Blessed Ten Bearer' : 'Tributary Chain'} ᛬ Perceived 12,000y (True 18,000y Debt)`,
            eraIndex: i + 1
        }));
    },

    mintFactPacket(source, eventTitle, rawDetail, ceiling = 'SURFACE_VILLAGES', epistemicClass = 'OBSERVATIONAL_TRUTH') {
        const pkt = {
            id: `PKT-${this.packets.length + 1}`,
            stage: 0,
            source,
            eventTitle,
            rawDetail,
            ceiling,
            epistemicClass,
            renderedText: rawDetail
        };
        this.packets.unshift(pkt);
        if (this.packets.length > 24) this.packets.pop();
        return pkt;
    },

    erodeAllPackets() {
        this.packets.forEach(p => {
            if (p.stage < 4) p.stage++;
            p.renderedText = this.formatStage(p);
        });
    },

    formatStage(p) {
        if (p.stage === 0) return `[STAGE 0 RAW] ${p.rawDetail}`;
        if (p.stage === 1) return `[STAGE 1 SPIN • ${p.ceiling}] Chroniclers assert: ${p.eventTitle} conformed to Crown order.`;
        if (p.stage === 2) return `[STAGE 2 ARCHETYPE] A champion moved across a fortnight; a score of anchors held the border.`;
        if (p.stage === 3) return `[STAGE 3 ERODED] ${this.applySemanticDecay(p.eventTitle + ' moved through the dark cold', this.decayMode)}`;
        return `[STAGE 4 COMPACTED] "Cold paths shift in fortnight light ᛬ A forgotten name keeps watch at night."`;
    },

    applySemanticDecay(text, mode = 'VERBATIM') {
        if (mode === 'VERBATIM') return text;
        let out = String(text || '');
        if (mode === 'CAESURA') {
            const words = out.split(/\s+/);
            const mid = Math.max(1, Math.floor(words.length / 2));
            return `${words.slice(0, mid).join(' ')} .. ${words.slice(mid).join(' ')}`;
        }
        if (mode === 'STONE') return RunicTallyEngine.transliterate(out).slice(0, 64);
        if (mode === 'BONE') {
            return out.replace(/\b(Korvan|Alaric|Epitaph|Vane)\b/gi, 'the marked one').replace(/\b(they|them)\b/gi, 'he') + ' [FLAYED-TALLY]';
        }
        return out.replace(/Protocol|Anomaly|Telemetry|Containment/gi, 'shadow') + ' — ring-around the ash-stone!';
    }
};

const SkillEngine = {
    TRUE_MASTER_CAP: 150,
    MAX_CEILING: 200,
    ATROPHY_FLOOR: 185,
    BREAKTHROUGH_THRESHOLD: 195,

    getSkill(id) {
        if (id === 'void_navigator') return VOID_NAVIGATOR_CAREER;
        return SKILL_MATRIX_56.find(s => s.id === id) || null;
    },

    canSeeCareerOnBoard(skill, day, favorMap) {
        if (!skill || skill.group !== 'JOB') return false;
        if (skill.id === 'void_navigator') {
            const nav = this.getSkill('navigator')?.points || 0;
            const cart = this.getSkill('cartographer')?.points || 0;
            return nav >= 100 && cart >= 100 && Boolean(GameState.witnessedCosmologicalTruth);
        }
        if (skill.tier === 1) return true;
        if (day <= 1) return false;
        const maxJobPts = Math.max(...SKILL_MATRIX_56.filter(s => s.group === 'JOB').map(s => s.points));
        const seatFavor = favorMap?.[skill.seat] || 40;
        return maxJobPts >= (skill.tier - 1) * 35 || seatFavor >= 50 + skill.tier * 6;
    },

    trainAtSeat(skillId, seatId, amount = 12) {
        const sk = this.getSkill(skillId);
        if (!sk) return { ok: false, msg: 'Unknown discipline.' };
        if (sk.seat !== seatId) {
            const seatHouse = NOBLE_HOUSES_19.find(h => h.id === sk.seat);
            return { ok: false, msg: `True Master sits at ${seatHouse ? seatHouse.seat : sk.seat} (cannot train ${sk.name} to 150 here).` };
        }
        if (sk.points >= this.TRUE_MASTER_CAP) {
            return { ok: false, msg: `${sk.name} reached the 150/200 True Master ceiling! Earn 151–200 in live field crucibles.` };
        }
        const cost = 12;
        if (GameState.tallies < cost) return { ok: false, msg: `Need ${cost} Rúnakefli Tallies for True Master instruction.` };
        GameState.tallies -= cost;
        sk.points = Math.min(this.TRUE_MASTER_CAP, Number((sk.points + amount).toFixed(2)));
        sk.lastUsedDay = GameState.day;
        return { ok: true, msg: `True Master trained ${sk.name} to ${sk.points.toFixed(1)} / 150 Cap.` };
    },

    evolveInField(skillId, gain = 1.5) {
        const sk = this.getSkill(skillId);
        if (!sk) return 0;
        sk.points = Math.min(this.MAX_CEILING, Number((sk.points + gain).toFixed(2)));
        sk.lastUsedDay = GameState.day;
        this.evaluateBreakthrough();
        this.checkBaseBuildingUnlock();
        return sk.points;
    },

    checkBaseBuildingUnlock() {
        if (typeof ProceduralPlacementEngine === 'undefined' || typeof GameState === 'undefined') return { unlocked: Boolean(GameState?.baseBuildingUnlocked) };
        const gate = ProceduralPlacementEngine.evaluateCareerBaseBuildGate(SKILL_MATRIX_56, GameState);
        if (gate.unlocked && !GameState.baseBuildingUnlocked) {
            GameState.baseBuildingUnlocked = true;
            CompactedHistoryEngine.mintFactPacket('CAREER_END', 'Master Outpost Charter Unlocked', gate.reason, 'SURFACE_VILLAGES', 'OBSERVATIONAL_TRUTH');
        }
        return gate;
    },

    applyDailyAtrophyRollover(currentDay) {
        const decayed = [];
        for (const sk of SKILL_MATRIX_56) {
            if (sk.points <= this.ATROPHY_FLOOR) continue;
            if (sk.lastUsedDay >= currentDay - 1) continue;
            const rate = sk.atrophyClass === 'COMBAT' ? 1.50 : 0.20;
            const before = sk.points;
            sk.points = Math.max(this.ATROPHY_FLOOR, Number((sk.points - rate).toFixed(2)));
            if (sk.points < before) decayed.push(`${sk.id}:${before.toFixed(1)}->${sk.points.toFixed(1)}`);
        }
        return decayed;
    },

    evaluateBreakthrough() {
        const over195 = SKILL_MATRIX_56.filter(s => s.points > this.BREAKTHROUGH_THRESHOLD).length;
        if (over195 >= 3 && !GameState.perfectBreakthrough) {
            GameState.perfectBreakthrough = true;
            GameState.maxHp += 40;
            GameState.hp = GameState.maxHp;
            CompactedHistoryEngine.mintFactPacket('CULTIVATION', 'Perfect Cultivation Breakthrough', `Held ${over195} disciplines above 195/200 despite >185 differential atrophy.`, 'HOUSE_TERMINUS', 'SUPPRESSED_ROOT');
        }
    }
};

CompactedHistoryEngine.initTombstones();

