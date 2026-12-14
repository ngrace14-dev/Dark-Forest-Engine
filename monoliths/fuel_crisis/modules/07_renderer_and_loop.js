// ============================================================================
// 8-BIT NES RENDERER
// ============================================================================
function render() {
    ctx.fillStyle = PAL.BLACK;
    ctx.fillRect(0, 0, W, H);

    if (game.mode === 'TITLE') { renderTitle(); return; }
    if (game.mode === 'HIGHWAY') { renderHighway(); return; }
    if (game.mode === 'TRANSITION_BANNER') { renderTransitionBanner(); return; }

    renderHordeArena();
    renderHordeHUD();

    if (game.bannerTimer > 0 && game.banner) {
        ctx.fillStyle = 'rgba(8,8,12,0.92)';
        ctx.fillRect(6, 38, W - 12, 13);
        const bCol = game.churnBreach ? PAL.RED : (game.aegisUnlocked ? PAL.AEGIS : PAL.GOLD);
        ctx.strokeStyle = bCol;
        ctx.strokeRect(6.5, 38.5, W - 13, 12);
        txtCenter(game.banner, W / 2, 42, bCol, 4);
    }

    if (game.mode === 'LEVELUP') renderLevelUpModal();
    else if (game.paused) renderPauseOverlay();
    else if (game.mode === 'VICTORY') renderEndScreen(true);
    else if (game.mode === 'GAMEOVER') renderEndScreen(false);

    if (typeof RendererCore !== 'undefined') {
        RendererCore.runPhase('post-render', ctx, { width: W, height: H, time: game.time, mode: game.mode });
    }
}

function renderHordeArena() {
    const p = game.p;
    const sx = game.shake > 0 ? Math.round((Math.random() - 0.5) * game.shake) : 0;
    const sy = game.shake > 0 ? Math.round((Math.random() - 0.5) * game.shake) : 0;
    const camX = Math.round(p.x - W / 2) + sx;
    const camY = Math.round(p.y - H / 2) + sy;

    ctx.fillStyle = game.stage === 1 ? PAL.SWAMP_BG : PAL.CRAG_BG;
    ctx.fillRect(0, 0, W, H);

    const tileCol = game.stage === 1 ? PAL.SWAMP_TILE : PAL.CRAG_TILE;
    const startC = Math.floor(camX / 32), startR = Math.floor(camY / 32);
    ctx.fillStyle = tileCol;
    for (let r = startR; r <= startR + 9; r++) {
        for (let c = startC; c <= startC + 12; c++) {
            if ((r + c) % 2 === 0) ctx.fillRect(c * 32 - camX, r * 32 - camY, 32, 32);
        }
    }

    const ax = Math.round(ARENA_SIZE / 2 - camX), ay = Math.round(ARENA_SIZE / 2 - camY);
    if (game.stage === 2 && game.aegisUnlocked) {
        ctx.strokeStyle = 'rgba(100,248,255,0.28)';
        ctx.beginPath(); ctx.arc(ax, ay, 115, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = PAL.GRAY_MD; ctx.fillRect(ax - 46, ay - 2, 92, 4); ctx.fillRect(ax - 2, ay - 46, 4, 92);
    ctx.fillStyle = PAL.GRAY_LT; ctx.fillRect(ax - 10, ay - 16, 20, 32);
    ctx.fillStyle = game.churnBreach ? PAL.RED : (game.aegisUnlocked ? PAL.AEGIS : PAL.FUEL);
    ctx.fillRect(ax - 4, ay - 10, 8, 20);

    for (const po of game.pools) {
        ctx.fillStyle = po.solar ? 'rgba(252,160,68,0.36)' : (po.vortex ? 'rgba(152,64,216,0.42)' : 'rgba(56,248,184,0.32)');
        ctx.beginPath(); ctx.arc(po.x - camX, po.y - camY, po.r, 0, Math.PI * 2); ctx.fill();
        if (po.vortex) {
            ctx.strokeStyle = PAL.CYAN;
            ctx.beginPath(); ctx.arc(po.x - camX, po.y - camY, po.r * (0.4 + 0.4 * Math.sin(game.time * 8)), 0, Math.PI * 2); ctx.stroke();
        }
    }

    for (const g of game.gems) {
        ctx.fillStyle = g.tier === 'red' ? PAL.RED_XP : (g.tier === 'green' ? PAL.GREEN_XP : PAL.BLUE_XP);
        ctx.fillRect(Math.round(g.x - camX - 2), Math.round(g.y - camY - 2), 4, 4);
    }

    for (const c of game.chests) {
        const cx = Math.round(c.x - camX), cy = Math.round(c.y - camY);
        ctx.fillStyle = c.kind === 'fuel_crate' ? PAL.FUEL : PAL.GOLD;
        ctx.fillRect(cx - 7, cy - 6, 14, 12);
        ctx.strokeStyle = PAL.WHITE; ctx.strokeRect(cx - 7.5, cy - 6.5, 15, 13);
        txtCenter(c.kind === 'fuel_crate' ? 'FUEL!' : 'CHEST', cx, cy - 14, PAL.AMBER, 4);
    }

    for (const ph of game.phantoms) {
        const px2 = Math.round(ph.x - camX), py2 = Math.round(ph.y - camY);
        ctx.fillStyle = 'rgba(100,248,255,0.75)'; ctx.fillRect(px2 - 4, py2 - 5, 8, 10);
    }
    for (const e of game.enemies) {
        const ex = Math.round(e.x - camX), ey = Math.round(e.y - camY);
        if (ex < -28 || ex > W + 28 || ey < -28 || ey > H + 28) continue;
        const spr = SPR[e.spr] || SPR.wendigo;
        if (e.isBoss) {
            ctx.drawImage(spr, ex - 14, ey - 14, 28, 28);
            if (e.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(ex - 14, ey - 14, 28, 28); }
        } else {
            const sc = e.isElite ? 1.35 : 1.0;
            ctx.drawImage(spr, ex - 7 * sc, ey - 6 * sc, 14 * sc, 12 * sc);
            if (e.chill > 0) { ctx.fillStyle = 'rgba(0,232,216,0.38)'; ctx.fillRect(ex - 6, ey - 5, 12, 10); }
            if (e.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(ex - 6, ey - 5, 12, 10); }
            if (e.hasOrb) {
                const ox = ex + Math.cos(game.time * 4) * 14, oy = ey + Math.sin(game.time * 4) * 14;
                ctx.fillStyle = PAL.AMBER; ctx.fillRect(Math.round(ox - 3), Math.round(oy - 3), 6, 6);
                ctx.fillStyle = PAL.WHITE; ctx.fillRect(Math.round(ox - 1), Math.round(oy - 1), 2, 2);
            }
        }
    }

    const px = Math.round(p.x - camX), py = Math.round(p.y - camY);
    if (p.weapons.orbitals && p.weapons.orbitals.evolved) {
        ctx.strokeStyle = PAL.CYAN; ctx.beginPath(); ctx.arc(px, py, 30 * getAreaMult(), 0, Math.PI * 2); ctx.stroke();
    }
    if (p.foundationFire > 0) {
        ctx.strokeStyle = PAL.GOLD; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 16 + Math.sin(game.time * 16) * 2, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 1;
    }
    if (p.shield > 0) drawHexagonRing(px, py, 13, game.time * 1.8, PAL.AEGIS, PAL.AMBER);
    if (!(p.invuln > 0 && p.shield <= 0 && Math.floor(p.invuln * 20) % 2 === 0)) {
        ctx.drawImage(SPR[CHARACTERS[game.selectedChar].sprite], px - 7, py - 6);
    }
    if ((p.passives.crow || 0) >= 1) {
        const cx = Math.round(px + Math.cos(game.time * 3.6) * 20), cy = Math.round(py - 8 + Math.sin(game.time * 3.6) * 12);
        ctx.drawImage(SPR.crow_pet, cx - 6, cy - 3);
    }
    ctx.fillStyle = PAL.BLACK; ctx.fillRect(px - 10, py + 9, 20, 5);
    ctx.fillStyle = PAL.RED;   ctx.fillRect(px - 9, py + 12, Math.round(18 * Math.max(0, p.hp / p.maxHp)), 1);
    if (p.maxShield > 0 && p.shield > 0) {
        ctx.fillStyle = PAL.AEGIS; ctx.fillRect(px - 9, py + 10, Math.round(18 * Math.min(1, p.shield / p.maxShield)), 1);
    }
    if (p.weapons.orbitals) {
        const w = p.weapons.orbitals;
        const count = w.evolved ? 6 : 2 + Math.floor(w.lv / 2);
        const rad = (w.evolved ? 52 : 34 + w.lv * 2.5) * getAreaMult();
        const rotSpd = (w.evolved ? 5.2 : 3.0) * getProjSpeedMult();
        for (let i = 0; i < count; i++) {
            const a = game.time * rotSpd + (i * Math.PI * 2) / count;
            const ox = Math.round(px + Math.cos(a) * rad), oy = Math.round(py + Math.sin(a) * rad);
            ctx.fillStyle = w.evolved ? PAL.AEGIS : PAL.GRAY_LT; ctx.fillRect(ox - 4, oy - 5, 8, 10);
            ctx.fillStyle = w.evolved ? PAL.PURPLE : PAL.GOLD; ctx.fillRect(ox - 2, oy - 2, 4, 4);
        }
    }
    for (const sw of game.shockwaves) {
        ctx.strokeStyle = PAL.AEGIS; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sw.x - camX, sw.y - camY, sw.r, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
    }
    for (const s of game.slashes) {
        if (s.circular) {
            ctx.strokeStyle = PAL.CYAN; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(s.x - camX, s.y - camY, s.r, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
        } else {
            ctx.fillStyle = s.col; ctx.fillRect(Math.round(s.x - camX - s.w / 2), Math.round(s.y - camY - s.h / 2), s.w, s.h);
        }
    }
    for (const ln of game.lightnings) {
        ctx.strokeStyle = PAL.WHITE; ctx.beginPath(); ctx.moveTo(ln.x1 - camX, ln.y1 - camY); ctx.lineTo(ln.x2 - camX, ln.y2 - camY); ctx.stroke();
    }
    for (const pr of game.projectiles) {
        ctx.fillStyle = pr.col; ctx.fillRect(Math.round(pr.x - camX - pr.r), Math.round(pr.y - camY - pr.r), pr.r * 2, pr.r * 2);
    }
    for (const b of game.beams) {
        const bx = Math.round(b.x - camX), by = Math.round(b.y - camY);
        ctx.fillStyle = b.col; ctx.fillRect(bx - 4, 0, 8, by);
        ctx.strokeStyle = PAL.CYAN; ctx.beginPath(); ctx.arc(bx, by, b.r, 0, Math.PI * 2); ctx.stroke();
    }
    for (const pt of game.particles) { ctx.fillStyle = pt.col; ctx.fillRect(Math.round(pt.x - camX), Math.round(pt.y - camY), 2, 2); }
    for (const f of game.floats) txtCenter(f.txt, f.x - camX, f.y - camY, f.col, 4);
}
function drawHexagonRing(cx, cy, r, rot, col1, col2) {
    ctx.strokeStyle = Math.floor(game.time * 10) % 2 === 0 ? col1 : col2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const a = rot + (i * Math.PI) / 3;
        const vx = Math.round(cx + Math.cos(a) * r), vy = Math.round(cy + Math.sin(a) * r);
        if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = col2;
    for (let i = 0; i < 6; i += 2) {
        const a = rot + (i * Math.PI) / 3;
        ctx.fillRect(Math.round(cx + Math.cos(a) * r) - 1, Math.round(cy + Math.sin(a) * r) - 1, 2, 2);
    }
}

function renderHordeHUD() {
    const p = game.p;
    const nextIsPassive = ((p.level + 1) % 2 === 0);
    ctx.fillStyle = '#10101a'; ctx.fillRect(0, 0, W, 8);
    ctx.fillStyle = nextIsPassive ? PAL.CYAN : PAL.GOLD;
    ctx.fillRect(0, 1, Math.round(W * Math.min(1, p.xp / p.nextXp)), 6);

    txt(`LV ${p.level}`, 4, 2, PAL.WHITE, 4);
    txtCenter(nextIsPassive ? 'NEXT LV: [PASSIVE RUNE]' : 'NEXT LV: [ACTIVE WEAPON]', W / 2, 2, PAL.WHITE, 4);
    txt(`KILLS:${game.kills}`, W - 56, 2, PAL.AMBER, 4);

    const wIds = Object.keys(p.weapons), pIds = Object.keys(p.passives);
    for (let i = 0; i < 6; i++) {
        const bx = 4 + i * 14;
        ctx.fillStyle = '#141420'; ctx.fillRect(bx, 10, 12, 12);
        ctx.strokeStyle = '#3c3c54'; ctx.strokeRect(bx + 0.5, 10.5, 11, 11);
        if (wIds[i]) {
            const w = p.weapons[wIds[i]], def = WEAPON_DEFS[wIds[i]];
            ctx.fillStyle = w.evolved ? PAL.RED : def.col; ctx.fillRect(bx + 1, 11, 10, 10);
            txt(w.evolved ? '★' : def.icon, bx + 2, 12, PAL.BLACK, 4); txt(String(w.lv), bx + 7, 16, PAL.WHITE, 4);
        }
        ctx.fillStyle = '#141420'; ctx.fillRect(bx, 23, 12, 12);
        ctx.strokeStyle = '#3c3c54'; ctx.strokeRect(bx + 0.5, 23.5, 11, 11);
        if (pIds[i]) {
            const lv = p.passives[pIds[i]], def = PASSIVE_DEFS[pIds[i]];
            ctx.fillStyle = def.col; ctx.fillRect(bx + 1, 24, 10, 10);
            txt(def.icon, bx + 2, 25, PAL.BLACK, 4); txt(String(lv), bx + 7, 29, PAL.WHITE, 4);
        }
    }

    const m = Math.floor(game.stageTimer / 60), s = Math.floor(game.stageTimer % 60);
    txtCenter(`${m}:${String(s).padStart(2, '0')}`, W / 2, 11, PAL.WHITE, 7);
    txtCenter(game.stage === 1 ? 'STG 1: IRON RETORT' : "STG 2: WORLD'S END", W / 2, 21, PAL.AMBER, 4);

    const barX = 212, barW = 104;
    ctx.fillStyle = '#141824'; ctx.fillRect(barX, 10, barW, 6);
    if (p.maxShield > 0 && p.shield > 0) {
        const sFill = Math.round((barW - 2) * Math.min(1, p.shield / p.maxShield));
        ctx.fillStyle = PAL.AEGIS; ctx.fillRect(barX + 1, 11, sFill, 4);
        ctx.strokeStyle = PAL.GOLD; ctx.strokeRect(barX + 0.5, 10.5, barW - 1, 5);
        txt(`AEGIS:${Math.ceil(p.shield)}`, barX + 4, 11, PAL.WHITE, 4);
    } else {
        ctx.strokeStyle = '#34384c'; ctx.strokeRect(barX + 0.5, 10.5, barW - 1, 5);
        txt('AEGIS: 0', barX + 4, 11, PAL.GRAY_MD, 4);
    }

    ctx.fillStyle = '#201014'; ctx.fillRect(barX, 18, barW, 7);
    ctx.fillStyle = PAL.RED; ctx.fillRect(barX + 1, 19, Math.round((barW - 2) * Math.max(0, p.hp / p.maxHp)), 5);
    ctx.strokeStyle = '#6c3840'; ctx.strokeRect(barX + 0.5, 18.5, barW - 1, 6);
    txt(`HP:${Math.ceil(p.hp)}/${p.maxHp}`, barX + 4, 20, PAL.WHITE, 4);

    if (game.churnBreach && game.stage === 2) {
        if (Math.floor(game.time * 6) % 2 === 0) txt('CHURN BREACH!', barX + 14, 28, PAL.RED, 4);
    } else if (p.foundationFire > 0) {
        txt(`FIRE +200%:${Math.ceil(p.foundationFire)}s`, barX + 4, 28, PAL.GOLD, 4);
    }

    const boss = game.enemies.find(e => e.isBoss);
    if (boss) {
        ctx.fillStyle = 'rgba(8,8,12,0.90)'; ctx.fillRect(24, H - 22, W - 48, 16);
        ctx.strokeStyle = PAL.GOLD; ctx.strokeRect(24.5, H - 21.5, W - 49, 15);
        ctx.fillStyle = PAL.RED; ctx.fillRect(27, H - 12, Math.round((W - 54) * Math.max(0, boss.hp / boss.maxHp)), 4);
        txtCenter(boss.name, W / 2, H - 19, PAL.GOLD, 4);
    }
}
function renderHighway() {
    const hw = game.hw;
    const sx = game.shake > 0 ? Math.round((Math.random() - 0.5) * game.shake) : 0;
    ctx.save(); ctx.translate(sx, 0);
    ctx.fillStyle = PAL.SWAMP_BG; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PAL.ROAD; ctx.fillRect(64, 0, 192, H);
    ctx.fillStyle = PAL.ROAD_EDGE; ctx.fillRect(60, 0, 4, H); ctx.fillRect(256, 0, 4, H);

    for (let y = -24 + hw.roadScroll; y < H + 24; y += 24) {
        ctx.fillStyle = PAL.AMBER; ctx.fillRect(112, y, 2, 12); ctx.fillRect(160, y, 2, 12); ctx.fillRect(208, y, 2, 12);
        ctx.fillStyle = '#1c442c'; ctx.fillRect(22, y, 16, 14); ctx.fillRect(282, y + 8, 16, 14);
    }
    for (const pk of hw.pickups) {
        const px2 = Math.round(pk.x), py2 = Math.round(pk.y);
        if (pk.kind === 'vine_boost') { ctx.fillStyle = PAL.FUEL; ctx.fillRect(px2 - 5, py2 - 5, 10, 10); txtCenter('+', px2, py2 - 3, PAL.BLACK, 5); }
        else { ctx.fillStyle = PAL.CYAN; ctx.fillRect(px2 - 4, py2 - 4, 8, 8); ctx.fillStyle = PAL.WHITE; ctx.fillRect(px2 - 2, py2 - 2, 4, 4); }
    }
    for (const h of hw.hazards) {
        const hx = Math.round(h.x), hy = Math.round(h.y);
        if (h.kind === 'crown') ctx.drawImage(SPR.car_crown, hx - 8, hy - 9);
        else if (h.kind === 'grimsby') ctx.drawImage(SPR.car_grimsby, hx - 8, hy - 10);
        else if (h.kind === 'raider') ctx.drawImage(SPR.car_raider, hx - 8, hy - 7);
        else if (h.kind === 'shackle') ctx.drawImage(SPR.shackle, hx - 7, hy - 6);
        else if (h.kind === 'fissure') { ctx.fillStyle = PAL.PURPLE; ctx.fillRect(hx - 14, hy - 3, 28, 6); ctx.fillStyle = PAL.CYAN; ctx.fillRect(hx - 10, hy - 1, 20, 2); }
        else { ctx.fillStyle = '#6c4828'; ctx.fillRect(hx - 14, hy - 4, 28, 8); ctx.fillStyle = '#9c7044'; ctx.fillRect(hx - 12, hy - 2, 24, 3); }
    }
    if (!(hw.invuln > 0 && Math.floor(hw.invuln * 20) % 2 === 0)) {
        ctx.drawImage(SPR.cart_player, Math.round(hw.cartX - 8), Math.round(hw.cartY - 11));
        if (hw.boostTimer > 0) { ctx.fillStyle = PAL.FUEL; ctx.fillRect(Math.round(hw.cartX - 4), Math.round(hw.cartY + 12), 8, 5); }
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(8,8,12,0.92)'; ctx.fillRect(0, 0, W, 30);
    const prog = 1 - hw.timer / HIGHWAY_DURATION;
    txt(`WORLD'S END: ${Math.ceil(hw.timer)}s`, 6, 4, PAL.AEGIS, 4);
    ctx.fillStyle = '#202030'; ctx.fillRect(6, 11, 134, 6);
    ctx.fillStyle = PAL.AEGIS; ctx.fillRect(6, 11, Math.round(134 * prog), 6);
    txt(`XP SHARDS: +${game.bonusHighwayXp}`, 6, 20, PAL.CYAN, 4);

    const redPct = Math.round(getCartVolatilityReduction() * 100);
    txt(`VOLATILITY: ${hw.volatility}%`, 156, 4, hw.volatility >= 66 ? PAL.RED : PAL.GOLD, 4);
    ctx.fillStyle = '#202030'; ctx.fillRect(156, 11, 156, 6);
    ctx.fillStyle = hw.volatility >= 66 ? PAL.RED : PAL.FUEL;
    ctx.fillRect(156, 11, Math.round(156 * (hw.volatility / 100)), 6);
    txt(`PALE-CAP DAMPEN: -${redPct}%`, 156, 20, PAL.FUEL, 4);
    if (game.bannerTimer > 0) txtCenter(game.banner, W / 2, 35, PAL.AMBER, 4);
}

function renderTitle() {
    ctx.fillStyle = '#090912'; ctx.fillRect(0, 0, W, H);
    txtCenter('CHRONICLES OF AETHELGARD // 8-BIT HORDE & FUEL CONVOY', W / 2, 10, PAL.CYAN, 4);
    txtCenter('DARK FOREST SURVIVORS', W / 2, 22, PAL.WHITE, 9);
    txtCenter('THE FUEL RUN', W / 2, 36, PAL.FUEL, 7);
    txtCenter('EVEN LV = RUNIC PASSIVE  |  ODD LV = ACTIVE WEAPON', W / 2, 52, PAL.AMBER, 4);

    CHARACTERS.forEach((ch, idx) => {
        const bx = 12 + idx * 100, sel = game.selectedChar === idx;
        ctx.fillStyle = sel ? '#1e1e34' : '#12121e'; ctx.fillRect(bx, 68, 96, 120);
        ctx.strokeStyle = sel ? ch.col : '#383850'; ctx.strokeRect(bx + 0.5, 68.5, 95, 119);
        ctx.drawImage(SPR[ch.sprite], bx + 34, 76, 28, 24);
        txtCenter(`[${idx + 1}]`, bx + 48, 104, ch.col, 5);
        txtCenter(ch.name, bx + 48, 115, PAL.WHITE, 4);
        txtCenter(ch.title, bx + 48, 125, PAL.GRAY_LT, 4);
        txtCenter(WEAPON_DEFS[ch.startWeapon].name, bx + 48, 138, PAL.GOLD, 4);
        txtCenter(ch.perk, bx + 48, 150, PAL.FUEL, 4);
        txtCenter(`HP:${ch.hp}${ch.shield ? ' +SHD:' + ch.shield : ''}`, bx + 48, 161, PAL.AEGIS, 4);
        txtCenter(sel ? '► DEPLOY ◄' : 'SELECT', bx + 48, 175, sel ? PAL.AMBER : PAL.GRAY_MD, 4);
    });

    txtCenter("DELIVER FUEL FOR ANCHOR-STONE AEGIS OVERSHIELD!", W / 2, 198, PAL.AEGIS, 4);
    if (Math.floor(Date.now() / 420) % 2 === 0) txtCenter('PRESS [SPACE / ENTER] OR CLICK A SEEKER TO START', W / 2, 215, PAL.GOLD, 5);
}
function renderLevelUpModal() {
    ctx.fillStyle = 'rgba(8,8,14,0.92)'; ctx.fillRect(0, 0, W, H);
    const isPassive = game.draftType === 'PASSIVE';
    const headerCol = isPassive ? PAL.AEGIS : PAL.GOLD;
    const headerTxt = isPassive ? `ᛉ RUNIC BODY-CARVING PASSIVE [LV ${game.p.level} EVEN]` : `⚔ COMBAT ARSENAL DRAFT [LV ${game.p.level} ODD]`;

    txtCenter(headerTxt, W / 2, 16, headerCol, 5);
    if (isPassive) txtCenter(`INSCRIBING SITE: ${game.draftSite} (${(game.p.carvedCount % 6) + 1}/6 FOR FIRE SURGE)`, W / 2, 30, PAL.AMBER, 4);
    else txtCenter('PAIR LV 5+ WEAPON WITH ITS RUNIC PASSIVE TO EVOLVE!', W / 2, 30, PAL.CYAN, 4);
    txtCenter('KEYS [1 / 2 / 3], CLICK, OR ARROWS + [SPACE]', W / 2, 43, PAL.GRAY_LT, 4);

    game.draftOptions.forEach((opt, i) => {
        const by = 62 + i * 52, sel = game.selectedDraftIdx === i;
        ctx.fillStyle = sel ? '#22223a' : '#161626'; ctx.fillRect(18, by, W - 36, 46);
        ctx.strokeStyle = sel ? PAL.WHITE : opt.def.col; ctx.lineWidth = sel ? 2 : 1;
        ctx.strokeRect(18.5, by + 0.5, W - 37, 45); ctx.lineWidth = 1;

        const lvTag = opt.nextLv ? `LV ${opt.nextLv}/${opt.maxLv}` : 'INSTANT';
        const prefix = opt.def.rune ? `${opt.def.rune} ` : '';
        txt(`[${i + 1}] ${prefix}${opt.def.name}`, 26, by + 7, opt.def.col, 5);
        txt(lvTag, W - 70, by + 8, PAL.AMBER, 4);

        if (opt.kind === 'weapon' && WEAPON_DEFS[opt.id]) {
            const pId = WEAPON_DEFS[opt.id].evoWith, hasPair = (game.p.passives[pId] || 0) > 0;
            txt(opt.def.desc, 26, by + 21, PAL.WHITE, 4);
            txt(`EVO PAIR: ${PASSIVE_DEFS[pId].name} ${hasPair ? '[OWNED ✓]' : ''}`, 26, by + 33, hasPair ? PAL.FUEL : PAL.GRAY_LT, 4);
        } else {
            txt(opt.def.desc, 26, by + 23, PAL.WHITE, 4);
            if (opt.def.house) txt(`ORIGIN: ${opt.def.house}`, 26, by + 34, PAL.CYAN, 4);
        }
    });
}

function renderTransitionBanner() {
    const tb = game.transBanner;
    ctx.fillStyle = '#090912'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = tb.col; ctx.lineWidth = 3; ctx.strokeRect(14, 58, W - 28, 120); ctx.lineWidth = 1;
    txtCenter(tb.title, W / 2, 82, tb.col, 5);
    txtCenter(tb.sub, W / 2, 108, PAL.WHITE, 4);
    if (tb.detail) txtCenter(tb.detail, W / 2, 128, PAL.AMBER, 4);
    txtCenter('PRESS [SPACE / ENTER] OR CLICK TO CONTINUE', W / 2, 156, PAL.GRAY_LT, 4);
}

function renderPauseOverlay() {
    ctx.fillStyle = 'rgba(8,8,14,0.78)'; ctx.fillRect(0, 0, W, H);
    txtCenter('PAUSED', W / 2, 100, PAL.GOLD, 10);
    txtCenter('PRESS [P / ESC] TO RESUME', W / 2, 124, PAL.WHITE, 5);
}

function renderEndScreen(won) {
    ctx.fillStyle = 'rgba(8,8,14,0.94)'; ctx.fillRect(0, 0, W, H);
    txtCenter(won ? "KORVAN BANISHED — WORLD'S END HELD!" : 'CONSUMED BY THE CHURN', W / 2, 30, won ? PAL.AEGIS : PAL.RED, 7);
    txtCenter(`SEEKER: ${CHARACTERS[game.selectedChar].name}`, W / 2, 60, PAL.WHITE, 5);
    txtCenter(`LEVEL: ${game.p.level}  |  RUNES CARVED: ${game.p.carvedCount}  |  KILLS: ${game.kills}`, W / 2, 78, PAL.AMBER, 4);
    txtCenter(`HIGHWAY OUTCOME: ${game.fuelRunResult}`, W / 2, 96, game.churnBreach ? PAL.RED : PAL.FUEL, 4);
    const br = game.p.bindrunes.length > 0 ? game.p.bindrunes.join(', ') : 'NONE';
    txtCenter(`BINDRUNES: ${br}`, W / 2, 116, PAL.CYAN, 4);
    txtCenter('PRESS [SPACE / ENTER] OR CLICK TO RETURN TO TITLE', W / 2, 186, PAL.GOLD, 5);
}

const fuelLoop = (typeof createGameLoop === 'function')
    ? createGameLoop({
        onUpdate: (dt) => update(dt),
        onRender: () => render()
    })
    : null;

function txt(str, x, y, col = PAL.WHITE, size = 4) {
    if (typeof RendererCore !== 'undefined') return RendererCore.drawText(ctx, str, x, y, col, size);
    ctx.font = `${size}px "Press Start 2P", monospace`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = PAL.BLACK; ctx.fillText(str, Math.round(x) + 1, Math.round(y) + 1);
    ctx.fillStyle = col; ctx.fillText(str, Math.round(x), Math.round(y));
}

function txtCenter(str, cx, y, col = PAL.WHITE, size = 4) {
    if (typeof RendererCore !== 'undefined') return RendererCore.drawCenteredText(ctx, str, cx, y, col, size);
    ctx.font = `${size}px "Press Start 2P", monospace`;
    ctx.textBaseline = 'top';
    const w = ctx.measureText(str).width, x = Math.round(cx - w / 2);
    ctx.fillStyle = PAL.BLACK; ctx.fillText(str, x + 1, Math.round(y) + 1);
    ctx.fillStyle = col; ctx.fillText(str, x, Math.round(y));
}

window.onload = () => {
    initSprites();
    if (fuelLoop) fuelLoop.start();
};
