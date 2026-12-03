// ============================================================================
// ALTERNATING LEVEL-UP REWARD SYSTEM (EVEN = PASSIVE RUNE | ODD = ACTIVE WEAPON)
// ============================================================================
function openAlternatingLevelUpDraft() {
    const p = game.p;
    game.mode = 'LEVELUP';
    game.selectedDraftIdx = 0;

    const isEven = (p.level % 2 === 0);
    game.draftType = isEven ? 'PASSIVE' : 'WEAPON';

    const pool = [];
    if (isEven) {
        sfx.carveRune();
        game.draftSite = BODY_SITES[p.carvedCount % BODY_SITES.length];
        const pCount = Object.keys(p.passives).length;
        for (const id in PASSIVE_DEFS) {
            const cur = p.passives[id] || 0;
            if (cur > 0 && cur < 5) pool.push({ kind: 'passive', id, nextLv: cur + 1, maxLv: 5, def: PASSIVE_DEFS[id] });
            else if (cur === 0 && pCount < 6) pool.push({ kind: 'passive', id, nextLv: 1, maxLv: 5, def: PASSIVE_DEFS[id] });
        }
    } else {
        sfx.levelUp();
        game.draftSite = '';
        const wCount = Object.keys(p.weapons).length;
        for (const id in WEAPON_DEFS) {
            const cur = p.weapons[id];
            if (cur && cur.lv < 8) pool.push({ kind: 'weapon', id, nextLv: cur.lv + 1, maxLv: 8, def: WEAPON_DEFS[id] });
            else if (!cur && wCount < 6) pool.push({ kind: 'weapon', id, nextLv: 1, maxLv: 8, def: WEAPON_DEFS[id] });
        }
    }

    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    game.draftOptions = pool.slice(0, 3);

    if (game.draftOptions.length === 0) {
        game.draftOptions = [
            { kind: 'aegis_topup', id: 'aegis_topup', nextLv: 0, def: { name: 'GLOOM-GLASS AEGIS INFUSION', col: PAL.AEGIS, desc: 'Gain +45 Runic Barrier Overshield (+Max Cap if needed)!' } },
            { kind: 'vitae_heal', id: 'vitae_heal', nextLv: 0, def: { name: 'ROYAL CRIMSON VITAE DRAUGHT', col: PAL.RED, desc: 'Restore +50% Max HP & trigger 8s Foundation Fire!' } }
        ];
    }
}

function applyDraftChoice(idx) {
    const opt = game.draftOptions[idx];
    if (!opt) return;
    const p = game.p;
    sfx.gem();

    if (opt.kind === 'weapon') {
        if (!p.weapons[opt.id]) p.weapons[opt.id] = { lv: 1, evolved: false, cd: 0.1 };
        else p.weapons[opt.id].lv++;
    } else if (opt.kind === 'passive') {
        p.passives[opt.id] = (p.passives[opt.id] || 0) + 1;
        p.carvedCount++;
        const prevMaxShield = p.maxShield;
        recalcPlayerMaxStats();
        if (p.maxShield > prevMaxShield) p.shield += (p.maxShield - prevMaxShield);
        if (p.carvedCount % 6 === 0) {
            p.foundationFire = Math.max(p.foundationFire, 12.0);
            showBanner(`TIER BREAKTHROUGH (6 BODY SITES CARVED)! 12s FOUNDATION FIRE!`, 4.2);
        }
    } else if (opt.kind === 'aegis_topup') {
        p.maxShield += 45;
        p.shield = Math.min(p.maxShield, p.shield + 45);
    } else if (opt.kind === 'vitae_heal') {
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.5));
        p.foundationFire = Math.max(p.foundationFire, 8.0);
    }
    game.mode = 'HORDE';
}

function openEvolutionChest() {
    const p = game.p;
    sfx.chest();
    p.hp = Math.min(p.maxHp, p.hp + 30);
    if (p.maxShield > 0) p.shield = Math.min(p.maxShield, p.shield + 25);

    for (const id in p.weapons) {
        const w = p.weapons[id], def = WEAPON_DEFS[id];
        if (w.lv >= 5 && !w.evolved && (p.passives[def.evoWith] || 0) >= 1) {
            w.evolved = true;
            p.bindrunes.push(def.evoName);
            p.foundationFire = Math.max(p.foundationFire, 10.0);
            showBanner(`BINDRUNE EVOLVED: ${def.evoName}! +10s FOUNDATION FIRE!`, 4.6);
            return;
        }
    }

    const upgradable = Object.keys(p.weapons).filter(id => p.weapons[id].lv < 8);
    if (upgradable.length > 0) {
        const pick = upgradable[Math.floor(Math.random() * upgradable.length)];
        p.weapons[pick].lv++;
        showBanner(`RELIC CHEST: ${WEAPON_DEFS[pick].name} UPGRADED TO LV ${p.weapons[pick].lv}!`, 3.6);
    } else {
        p.xp += 45;
        showBanner("RELIC CHEST: +30 HP, +25 SHIELD & +45 XP!", 3.4);
    }
}
// ============================================================================
// RETRO 4-LANE HIGHWAY FUEL-RUN TRANSITION (45 SECONDS)
// ============================================================================
function updateHighway(dt) {
    const hw = game.hw;
    hw.timer = Math.max(0, hw.timer - dt);
    if (hw.invuln > 0) hw.invuln -= dt;
    if (hw.boostTimer > 0) hw.boostTimer -= dt;

    const steer = (keys['ArrowRight'] || keys['KeyD'] ? 1 : 0) - (keys['ArrowLeft'] || keys['KeyA'] ? 1 : 0);
    hw.cartX = Math.max(76, Math.min(244, hw.cartX + steer * 142 * dt));

    const accel = (keys['ArrowUp'] || keys['KeyW'] ? 1 : 0) - (keys['ArrowDown'] || keys['KeyS'] ? 1 : 0);
    const maxSpd = hw.boostTimer > 0 ? 255 : 215;
    hw.speed = Math.max(95, Math.min(maxSpd, hw.speed + accel * 130 * dt + (hw.boostTimer > 0 ? 90 * dt : 0)));
    hw.roadScroll = (hw.roadScroll + hw.speed * dt) % 24;

    hw.spawnCd -= dt;
    if (hw.spawnCd <= 0) {
        hw.spawnCd = 0.54 + Math.random() * 0.34;
        const lane = Math.floor(Math.random() * 4);
        const lx = 86 + lane * 48;
        const r = Math.random();
        let kind = 'crown', spd = 68, swerve = 0;
        if (r < 0.20) { kind = 'grimsby'; spd = 46; }
        else if (r < 0.42) { kind = 'raider'; spd = 84; swerve = (Math.random() < 0.5 ? 1 : -1) * 34; }
        else if (r < 0.62) { kind = 'log'; spd = 0; }
        else if (r < 0.82) { kind = 'fissure'; spd = 0; }
        else { kind = 'shackle'; spd = 10; swerve = 22; }
        hw.hazards.push({ kind, x: lx, y: -24, spd, swerve });
    }

    hw.pickupCd -= dt;
    if (hw.pickupCd <= 0) {
        hw.pickupCd = 0.85;
        const lane = Math.floor(Math.random() * 4);
        const kind = Math.random() < 0.25 ? 'vine_boost' : 'xp_shard';
        hw.pickups.push({ kind, x: 86 + lane * 48, y: -16 });
    }

    const red = getCartVolatilityReduction();
    const volMult = 1.0 - red;

    for (let i = hw.hazards.length - 1; i >= 0; i--) {
        const h = hw.hazards[i];
        h.y += (hw.speed + h.spd) * dt;
        if (h.swerve) {
            h.x += h.swerve * dt;
            if (h.x < 76 || h.x > 244) h.swerve *= -1;
        }
        if (hw.invuln <= 0 && Math.abs(h.x - hw.cartX) < 14 && Math.abs(h.y - hw.cartY) < 15) {
            hw.invuln = 0.85; game.shake = 7; sfx.crash();
            const baseHit = h.kind === 'grimsby' ? 38 : (h.kind === 'fissure' ? 30 : 34);
            const gain = Math.max(6, Math.round(baseHit * volMult));
            hw.volatility = Math.min(100, hw.volatility + gain);
            spawnParticles(hw.cartX, hw.cartY, PAL.FUEL, 14);
            hw.hazards.splice(i, 1);

            if (hw.volatility >= 100) {
                sfx.detonate(); game.churnBreach = true; game.aegisUnlocked = false;
                game.fuelIntegrityLeft = 0; game.fuelRunResult = 'CHURN BREACH (100% VOLATILITY)';
                game.mode = 'TRANSITION_BANNER';
                game.transBanner = {
                    title: 'FUEL CART DETONATED — CHURN BREACH!',
                    sub: 'ZERO OVERSHIELD | +65% SPAWNS, +25% SPD, +20% HP & ELITES!',
                    detail: "PRESS [SPACE / ENTER] OR WAIT TO DEFEND WORLD'S END GATE",
                    col: PAL.RED, timer: 3.6, allowSkip: true,
                    onDone: () => initHordeStage(2)
                };
                return;
            }
            continue;
        }
        if (h.y > H + 30) hw.hazards.splice(i, 1);
    }

    for (let i = hw.pickups.length - 1; i >= 0; i--) {
        const pk = hw.pickups[i];
        pk.y += hw.speed * dt;
        if (Math.abs(pk.x - hw.cartX) < 14 && Math.abs(pk.y - hw.cartY) < 14) {
            if (pk.kind === 'vine_boost') { sfx.boost(); hw.boostTimer = 2.4; hw.volatility = Math.max(0, hw.volatility - 8); }
            else { game.bonusHighwayXp += 16; sfx.gem(); }
            hw.pickups.splice(i, 1);
            continue;
        }
        if (pk.y > H + 20) hw.pickups.splice(i, 1);
    }

    if (hw.timer <= 0) {
        sfx.chest(); game.churnBreach = false; game.aegisUnlocked = true;
        game.fuelIntegrityLeft = Math.max(0, 100 - hw.volatility);
        const pct = Math.round(100 + 50 * (game.fuelIntegrityLeft / 100));
        game.fuelRunResult = `DELIVERED (${game.fuelIntegrityLeft}% INTEGRITY -> ${pct}% AEGIS)`;
        game.mode = 'TRANSITION_BANNER';
        game.transBanner = {
            title: "FUEL DELIVERED — ANCHOR-STONE AEGIS IGNITED!",
            sub: `RUNIC BARRIER OVERSHIELD (${pct}% MAX HP) + 15s FOUNDATION FIRE!`,
            detail: 'SHOCKWAVE ON HIT • NO HIT-STUN • REGENS NEAR ANCHOR-STONE!',
            col: PAL.AEGIS, timer: 3.6, allowSkip: true,
            onDone: () => initHordeStage(2)
        };
    }
}

function spawnParticles(x, y, col, count = 8) {
    for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, s = 25 + Math.random() * 65;
        game.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, col, life: 0.35 + Math.random() * 0.2 });
    }
}
function showBanner(msg, dur = 3.2) { game.banner = msg; game.bannerTimer = dur; }