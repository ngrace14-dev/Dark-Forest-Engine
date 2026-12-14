// ============================================================================
// 8-BIT NES RENDERER (TOP BLACK HUD, WORLD, FOCUS EAGLE-EYE, QUARRY, LOG BOOK)
// ============================================================================
function render() {
    ctx.fillStyle = PAL.BLACK;
    ctx.fillRect(0, 0, W, H);
    if (game.mode === 'TITLE') { renderTitleScreen(); return; }

    renderTopHUD();
    if (game.mode === 'SHIFT_VOID') { renderWhiteVoidShift(); return; }

    ctx.save();
    ctx.translate(0, HUD_H);
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, VIEW_H);
    ctx.clip();

    const sx = game.shake > 0 ? Math.round((Math.random() - 0.5) * game.shake) : 0;
    const sy = game.shake > 0 ? Math.round((Math.random() - 0.5) * game.shake) : 0;
    ctx.translate(sx, sy);

    if (game.mode === 'INTERIOR') renderInterior();
    else if (game.mode === 'QUARRY') renderPrisonQuarry();
    else if (game.scrollAnim) renderScrollingTransition();
    else {
        renderScreenTiles(game.screens[game.gy][game.gx], 0, 0);
        renderOverworldEntities();
        if (game.p.focusActive) renderSeekerFocusOverlay();
    }
    ctx.restore();

    if (game.bannerTimer > 0 && game.banner) {
        ctx.fillStyle = 'rgba(8, 8, 12, 0.90)';
        ctx.fillRect(6, HUD_H + 4, W - 12, 14);
        ctx.strokeStyle = PAL.GOLD;
        ctx.strokeRect(6.5, HUD_H + 4.5, W - 13, 13);
        txtCenter(game.banner, W / 2, HUD_H + 8, PAL.GOLD, 4);
    }

    if (game.dialog) renderDialogBox();
    else if (game.logOpen) renderLogBookOverlay();

    if (typeof RendererCore !== 'undefined') {
        RendererCore.runPhase('post-render', ctx, { width: W, height: H, time: game.time, mode: game.mode });
    }
}

function renderTopHUD() {
    const p = game.p;
    ctx.fillStyle = PAL.BLACK;
    ctx.fillRect(0, 0, W, HUD_H);
    ctx.fillStyle = '#282838';
    ctx.fillRect(0, HUD_H - 1, W, 1);

    const mx = 4, my = 4, cell = 6;
    ctx.fillStyle = '#181822';
    ctx.fillRect(mx - 1, my - 1, GRID_W * cell + 2, GRID_H * cell + 2);
    const revealEpitaph = game.epitaphDiscovered || game.blindSpotEntropy >= 85;

    for (let gy = 0; gy < GRID_H; gy++) {
        for (let gx = 0; gx < GRID_W; gx++) {
            const sc = game.screens[gy][gx];
            let col = '#1c3424';
            if (sc.region === 'dunes') col = '#7a5c28';
            else if (sc.region === 'mountain_ring' || sc.region === 'mountain_hidden') col = '#464258';
            else if (sc.cascaded) col = '#682078';
            const st = sc.settlement;
            if (st && (!st.hidden || revealEpitaph)) {
                col = st.id === 'aethel' ? PAL.CYAN : (st.hidden ? PAL.RED : (st.fuelLevel > 25 ? PAL.GOLD : PAL.RED));
            }
            ctx.fillStyle = col;
            ctx.fillRect(mx + gx * cell, my + gy * cell, cell - 1, cell - 1);
        }
    }
    ctx.fillStyle = PAL.FUEL_GLOW;
    for (const w of game.wagons) ctx.fillRect(mx + w.gx * cell + 2, my + w.gy * cell + 2, 2, 2);
    if (Math.floor(game.time * 8) % 2 === 0) {
        ctx.fillStyle = PAL.WHITE;
        ctx.fillRect(mx + game.gx * cell + 1, my + game.gy * cell + 1, 3, 3);
    }

    const anchorStr = revealEpitaph ? '21 ANCHORS!' : '20 ANCHORS';
    txt(anchorStr, 50, 5, revealEpitaph ? PAL.RED : PAL.GRAY_LT, 4);
    const sunsetSoon = game.dayClock >= 38 && !game.sunsetAuditedToday;
    txt(`D${game.day}/14 ${sunsetSoon ? 'SUNSET!' : Math.floor(game.dayLength - game.dayClock) + 'S'}`, 50, 14, sunsetSoon ? PAL.GOLD : PAL.WHITE, 4);
    const yrLabel = game.trueTimelineRevealed ? `18,000 TRUE YRS` : `${game.perceivedYear} AF`;
    txt(yrLabel, 50, 23, game.trueTimelineRevealed ? PAL.CYAN : PAL.AMBER, 4);
    txt(`᛭${String(p.tallies).padStart(3, '0')} FUEL:${p.fuelCrates}`, 50, 33, PAL.FUEL_GLOW, 4);

    const px = 142, py = 5;
    ctx.fillStyle = '#d8c090'; ctx.fillRect(px, py, 10, 13);
    ctx.fillStyle = PAL.BLOOD; ctx.fillRect(px + 2, py + 3, 6, 5); ctx.fillRect(px + 2, py + 10, 6, 1);
    const scrPosters = game.screens[game.gy][game.gx].posters.length;
    const heatCol = p.heat >= 400 ? PAL.RED : (p.heat > 0 ? PAL.GOLD : PAL.GRAY_LT);
    txt(`HEAT:${p.heat}`, px + 13, py + 1, heatCol, 4);
    txt(`POSTERS:${scrPosters}`, px + 13, py + 10, PAL.WHITE, 4);
    const outfitStr = p.outfitConcessionAvail ? '[1x OUTFIT:RDY]' : '[OUTFIT:USED]';
    txt(outfitStr, px, py + 20, p.outfitConcessionAvail ? PAL.CYAN : PAL.GRAY_MD, 4);
    txt(`DENSITY:${p.storyDensity}${p.storyDensity >= 30 ? ' 🐦' : ''}`, px, py + 30, PAL.AMBER, 4);

    const vx = 226;
    txt(`HP`, vx, 5, PAL.RED, 4);
    drawBar(vx + 14, 5, 76, 5, p.hp / p.maxHp, p.foundationFireTimer > 0 ? PAL.CYAN : PAL.RED);
    txt(`ST`, vx, 13, PAL.FUEL_GLOW, 4);
    drawBar(vx + 14, 13, 76, 4, p.stamina / p.maxStamina, PAL.FUEL_GLOW);
    const wpnName = p.isWendigoRebirth ? 'WENDIGO CLAWS' : WEAPONS[p.weaponIdx].name;
    txt(`B:${wpnName.slice(0, 13)}`, vx, 22, PAL.GOLD, 4);
    if (p.foundationFireTimer > 0) txt(`🔥FIRE +200%:${Math.ceil(p.foundationFireTimer)}S`, vx, 32, PAL.CYAN, 4);
    else if (p.scornTimer > 0) txt(`SCORN:${Math.ceil(p.scornTimer)}S`, vx, 32, PAL.PURPLE, 4);
    else txt(`BOMBS:${p.charges} FOCUS:${Math.floor(p.stats.FOCUS)}`, vx, 32, PAL.GRAY_LT, 4);
}

function drawBar(x, y, w, h, ratio, col) {
    ctx.fillStyle = '#22222c';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = col;
    ctx.fillRect(x, y, Math.max(0, Math.min(w, Math.round(w * ratio))), h);
}
function renderScreenTiles(scr, offX, offY) {
    const isNight = game.dayClock >= 45;
    const focusDim = game.p.focusActive;
    let bg = PAL.FOREST_BG;
    if (scr.region === 'dunes') bg = PAL.DUNE_SAND;
    else if (scr.region === 'swamp') bg = PAL.SWAMP_BG;
    else if (scr.region === 'crag' || scr.region === 'mountain_ring' || scr.region === 'mountain_hidden') bg = PAL.CRAG_BG;
    else if (scr.region === 'citadel') bg = '#181824';
    if (focusDim) bg = '#141418';
    ctx.fillStyle = bg;
    ctx.fillRect(offX, offY, VIEW_W, VIEW_H);

    if (scr.region === 'dunes') {
        ctx.fillStyle = PAL.CYAN;
        for (let i = 0; i < 18; i++) {
            const sx = offX + ((i * 53 + Math.floor(game.time * 8)) % VIEW_W);
            const sy = offY + ((i * 29) % 28);
            ctx.fillRect(sx, sy, 2, 1);
        }
    }

    for (let r = 0; r < SCR_ROWS; r++) {
        for (let c = 0; c < SCR_COLS; c++) {
            const t = scr.tiles[r][c];
            const x = offX + c * TILE, y = offY + r * TILE;
            if (t === T.GROUND) {
                if ((r * 11 + c * 7) % 9 === 0) { ctx.fillStyle = scr.region === 'dunes' ? PAL.DUNE_DARK : '#223228'; ctx.fillRect(x + 6, y + 6, 2, 2); }
            } else if (t === T.ROAD) {
                ctx.fillStyle = focusDim ? '#24242c' : PAL.ROAD; ctx.fillRect(x, y, TILE, TILE);
                ctx.fillStyle = PAL.ROAD_TRIM; if ((r + c) % 2 === 0) ctx.fillRect(x + 4, y + 7, 6, 2);
            } else if (t === T.TREE) {
                ctx.fillStyle = focusDim ? '#1e2822' : PAL.TREE; ctx.fillRect(x + 2, y + 2, 12, 12);
                ctx.fillStyle = focusDim ? '#2c3c32' : PAL.TREE_LT; ctx.fillRect(x + 4, y + 3, 8, 6);
            } else if (t === T.BASALT_WALL || (t === T.ILLUSION_WALL && !game.p.focusActive)) {
                ctx.fillStyle = PAL.BASALT; ctx.fillRect(x, y, TILE, TILE);
                ctx.fillStyle = PAL.BASALT_LT; ctx.fillRect(x + 1, y + 1, 14, 3); ctx.fillRect(x + 2, y + 8, 10, 3);
            } else if (t === T.ILLUSION_WALL && game.p.focusActive) {
                ctx.fillStyle = 'rgba(252, 160, 68, 0.35)'; ctx.fillRect(x, y, TILE, TILE); txt('ᛟ', x + 4, y + 4, PAL.GOLD, 7);
            } else if (t === T.CITADEL_WALL) {
                ctx.fillStyle = '#181c2c'; ctx.fillRect(x, y, TILE, TILE); ctx.strokeStyle = PAL.CYAN; ctx.strokeRect(x + 1.5, y + 1.5, 13, 13);
            } else if (t === T.WATER || t === T.SWAMP_TOXIC) {
                ctx.fillStyle = t === T.WATER ? PAL.WATER : PAL.SWAMP_POOL; ctx.fillRect(x, y, TILE, TILE);
                ctx.fillStyle = t === T.WATER ? PAL.WATER_LT : PAL.FUEL_GLOW;
                ctx.fillRect(x + 3, y + (Math.floor(game.time * 3 + c) % 2 ? 5 : 10), 8, 2);
            } else if (t === T.ANCHOR_STONE) {
                const fueled = !scr.settlement || scr.settlement.fuelLevel > 0;
                ctx.fillStyle = PAL.BASALT_LT; ctx.fillRect(x + 2, y, 12, 16);
                ctx.fillStyle = fueled ? PAL.FUEL_GLOW : PAL.RED; ctx.fillRect(x + 6, y + 3, 4, 10);
            } else if (t === T.CHAIN_LINK) {
                ctx.fillStyle = PAL.GRAY_LT; ctx.fillRect(x, y + 6, 16, 4);
                ctx.fillStyle = PAL.BLACK; ctx.fillRect(x + 4, y + 7, 3, 2); ctx.fillRect(x + 10, y + 7, 3, 2);
            } else if (t === T.DOOR_TAVERN || t === T.QUARRY_ENTRANCE) {
                ctx.fillStyle = t === T.QUARRY_ENTRANCE ? PAL.RED : PAL.GOLD; ctx.fillRect(x + 2, y + 2, 12, 14);
                ctx.fillStyle = PAL.BLACK; ctx.fillRect(x + 4, y + 4, 8, 12);
            } else if (t === T.BOARD) {
                ctx.fillStyle = '#784c28'; ctx.fillRect(x + 2, y + 2, 12, 11);
                ctx.fillStyle = PAL.AMBER; ctx.fillRect(x + 4, y + 4, 8, 5);
            } else if (t === T.POSTER_WALL) {
                ctx.fillStyle = PAL.BASALT; ctx.fillRect(x, y, TILE, TILE);
                if (scr.posters.some(po => po.r === r && po.c === c)) {
                    ctx.fillStyle = '#f0d8a8'; ctx.fillRect(x + 4, y + 3, 8, 10);
                    ctx.fillStyle = PAL.RED; ctx.fillRect(x + 5, y + 5, 6, 4);
                }
            } else if (t === T.MIRAGE_BORDER) {
                ctx.fillStyle = (Math.floor(game.time * 6) + r) % 2 === 0 ? PAL.AMBER : PAL.CYAN; ctx.fillRect(x + 5, y + 2, 6, 12);
            } else if (t === T.RUNIC_ALTAR) {
                ctx.fillStyle = PAL.PURPLE; ctx.fillRect(x + 2, y + 2, 12, 12); txt('ᛉ', x + 4, y + 3, PAL.WHITE, 7);
            } else if (t === T.FUEL_DEPOT) {
                ctx.fillStyle = '#243c38'; ctx.fillRect(x + 2, y + 3, 12, 10);
                ctx.fillStyle = PAL.FUEL_GLOW; ctx.fillRect(x + 5, y + 5, 6, 6);
            } else if (t === T.FENCE) {
                ctx.fillStyle = '#7c5c3c'; ctx.fillRect(x, y + 6, 16, 4); ctx.fillRect(x + 3, y + 3, 3, 10); ctx.fillRect(x + 10, y + 3, 3, 10);
            } else if (t === T.FRACTAL_SHARD) {
                ctx.fillStyle = (Math.floor(game.time * 8) + r + c) % 2 ? PAL.PURPLE : PAL.CYAN; ctx.fillRect(x + 3, y + 2, 10, 12);
            }
        }
    }

    if (scr.settlement && (!scr.settlement.hidden || game.epitaphDiscovered || game.p.focusActive)) {
        const s = scr.settlement;
        txtCenter(`${s.name} (FUEL:${s.fuelLevel}%)`, offX + VIEW_W / 2, offY + 3, PAL.AMBER, 4);
        if (s.id === 'aethel') { txt('WEAVE', offX + 5 * TILE + 2, offY + 18, PAL.GOLD, 4); txt('OCP', offX + 13 * TILE, offY + 18, PAL.CYAN, 4); }
        else if (s.id === 'terminus') { txt('QUARRY', offX + 12 * TILE + 4, offY + 18, PAL.RED, 4); }
    }
    if (isNight && !focusDim && scr.region !== 'dunes') {
        ctx.fillStyle = 'rgba(8, 10, 28, 0.34)';
        ctx.fillRect(offX, offY, VIEW_W, VIEW_H);
    }
}
function renderScrollingTransition() {
    const a = game.scrollAnim;
    const dx = (a.toGx - a.fromGx) * VIEW_W, dy = (a.toGy - a.fromGy) * VIEW_H;
    const curX = -Math.round(dx * a.t), curY = -Math.round(dy * a.t);
    renderScreenTiles(game.screens[a.fromGy][a.fromGx], curX, curY);
    renderScreenTiles(game.screens[a.toGy][a.toGx], curX + dx, curY + dy);
}

function renderOverworldEntities() {
    const p = game.p;
    for (const pk of game.pickups) {
        ctx.fillStyle = pk.kind === 'contract_item' ? PAL.GOLD : (pk.kind === 'fuel_crate' ? PAL.FUEL_GLOW : PAL.CYAN);
        ctx.fillRect(Math.round(pk.x - 4), Math.round(pk.y - 4), 8, 8);
        ctx.strokeStyle = PAL.WHITE;
        ctx.strokeRect(Math.round(pk.x - 4.5), Math.round(pk.y - 4.5), 9, 9);
    }
    for (const b of game.bombs) {
        ctx.fillStyle = Math.floor(b.timer * 14) % 2 ? PAL.RED : PAL.FUEL_GLOW;
        ctx.fillRect(Math.round(b.x - 4), Math.round(b.y - 4), 8, 8);
    }
    for (const n of game.npcs) {
        const spr = SPR[n.sprite] || SPR['guard'];
        ctx.drawImage(spr, Math.round(n.x - 8), Math.round(n.y - 7));
        if (n.heat >= 550) txtCenter('BOUNTY!', n.x, n.y - 14, PAL.RED, 4);
        else if (n.role === 'master' || n.role === 'epitaph' || n.role === 'lost') txtCenter(n.name.split(' ')[0], n.x, n.y - 13, PAL.GOLD, 4);
    }
    for (const w of game.wagons) {
        if (w.gx !== game.gx || w.gy !== game.gy) continue;
        const spr = SPR[w.spec.sprite];
        const quant = Math.round(w.angle / (Math.PI / 12)) * (Math.PI / 12);
        ctx.save();
        ctx.translate(Math.round(w.x), Math.round(w.y));
        ctx.rotate(quant);
        ctx.drawImage(spr, -11, -5);
        ctx.restore();
        if (!p.inWagon && Math.hypot(w.x - p.x, w.y - p.y) < 28) txtCenter('[E] HIJACK', w.x, w.y - 13, PAL.FUEL_GLOW, 4);
    }
    if (!p.inWagon) {
        if (!(p.invuln > 0 && Math.floor(p.invuln * 20) % 2 === 0)) {
            const sprKey = p.isWendigoRebirth ? 'wendigo' : (p.usingAltOutfit ? 'seeker_1' : 'seeker_0');
            ctx.drawImage(SPR[sprKey], Math.round(p.x - 8), Math.round(p.y - 7));
            if (p.atkTimer > 0.06) {
                const [dx, dy] = dirVec(p.dir);
                ctx.fillStyle = p.foundationFireTimer > 0 ? PAL.CYAN : PAL.WHITE;
                ctx.fillRect(Math.round(p.x + dx * 12 - 3), Math.round(p.y + dy * 12 - 3), 7, 7);
            }
        }
    }
    if (p.storyDensity >= 30) {
        const cx = p.x + Math.cos(game.time * 3.5) * 16, cy = p.y - 12 + Math.sin(game.time * 3.5) * 6;
        ctx.fillStyle = PAL.BLACK; ctx.fillRect(Math.round(cx - 3), Math.round(cy - 2), 7, 3);
        ctx.fillStyle = PAL.PURPLE; ctx.fillRect(Math.round(cx - 1), Math.round(cy - 1), 2, 2);
    }
    if (p.hasOrb) {
        const ox = p.x - 11, oy = p.y - 9 + Math.sin(game.time * 5) * 2;
        ctx.fillStyle = PAL.WHITE; ctx.fillRect(Math.round(ox), Math.round(oy), 4, 4);
        ctx.fillStyle = PAL.GOLD; ctx.fillRect(Math.round(ox + 1), Math.round(oy + 1), 2, 2);
    }
    for (const pr of game.projectiles) {
        ctx.fillStyle = pr.fromPlayer ? PAL.CYAN : PAL.RED;
        ctx.fillRect(Math.round(pr.x - 2), Math.round(pr.y - 2), 4, 4);
    }
    for (const pt of game.particles) {
        ctx.fillStyle = pt.col;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 2, 2);
    }
    for (const f of game.floats) txtCenter(f.txt, f.x, f.y, f.col, 4);
}

function renderSeekerFocusOverlay() {
    const p = game.p;
    const radius = 95 + p.stats.FOCUS * 0.9;
    ctx.strokeStyle = 'rgba(252, 160, 68, 0.45)';
    ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, Math.PI * 2); ctx.stroke();

    const drawPlume = (x, y, label) => {
        if (Math.hypot(x - p.x, y - p.y) > radius) return;
        ctx.fillStyle = 'rgba(248, 216, 96, 0.40)'; ctx.fillRect(Math.round(x - 3), Math.round(y - 26), 6, 26);
        ctx.fillStyle = PAL.GOLD; ctx.fillRect(Math.round(x - 1), Math.round(y - 28), 2, 28);
        if (label) txtCenter(label, x, y - 33, PAL.AMBER, 4);
    };
    for (const pk of game.pickups) drawPlume(pk.x, pk.y, pk.kind === 'contract_item' ? 'QUEST ITEM' : 'LOOT');
    for (const po of game.screens[game.gy][game.gx].posters) drawPlume((po.c + 0.5) * TILE, (po.r + 0.5) * TILE, 'POSTER');
    for (const n of game.npcs) {
        if (n.role === 'contract_hunter') drawPlume(n.x, n.y, 'STALKER!');
        else if (n.role === 'lost') drawPlume(n.x, n.y, 'LOST ACTOR!');
        else if (n.heat >= 550) drawPlume(n.x, n.y, 'BOUNTY!');
    }
}
function renderInterior() {
    ctx.fillStyle = '#14101c';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.strokeStyle = game.interiorType === 'CITADEL_OCP' ? PAL.CYAN : PAL.GOLD;
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 20, VIEW_W - 48, VIEW_H - 28);
    ctx.lineWidth = 1;

    if (game.interiorType === 'WEAVE_TAVERN') {
        txtCenter('THE WEAVE — POCKET-DIMENSION TAVERN', VIEW_W / 2, 28, PAL.GOLD, 5);
        ctx.fillStyle = '#5c3820'; ctx.fillRect(96, 62, 128, 12);
        ctx.drawImage(SPR['noble'], 152, 46);
        txtCenter('MARTA (INNKEEPER) — PRESS [E]', VIEW_W / 2, 78, PAL.AMBER, 4);
    } else {
        txtCenter('OBSIDIAN CITADEL // OCP COMMAND SITE', VIEW_W / 2, 28, PAL.CYAN, 5);
        ctx.fillStyle = '#203048'; ctx.fillRect(116, 58, 88, 16);
        txtCenter('LEVEL 9 TERMINAL — PRESS [E]', VIEW_W / 2, 78, PAL.CYAN, 4);
    }
    txtCenter('▼ WALK DOWN TO EXIT (ZERO-TIME TRANSIT) ▼', VIEW_W / 2, VIEW_H - 20, PAL.GRAY_LT, 4);
    ctx.drawImage(SPR[game.p.usingAltOutfit ? 'seeker_1' : 'seeker_0'], Math.round(game.p.x - 8), Math.round(game.p.y - 7));
}

function renderPrisonQuarry() {
    ctx.fillStyle = '#181420';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.strokeStyle = PAL.BASALT_LT;
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 16, VIEW_W - 24, VIEW_H - 24);
    ctx.lineWidth = 1;

    txtCenter(`TERMINUS PRISON QUARRY — SENTENCE: ${game.quarryHoursLeft.toFixed(1)}H | FATIGUE: ${Math.round(game.quarryFatigue * 100)}%`, VIEW_W / 2, 6, PAL.GOLD, 4);

    for (const rk of game.quarryRocks) {
        ctx.fillStyle = PAL.BASALT_LT; ctx.fillRect(rk.x - 9, rk.y - 7, 18, 14);
        txtCenter('[E] MINE', rk.x, rk.y - 14, PAL.AMBER, 4);
    }
    ctx.fillStyle = '#8c6c38'; ctx.fillRect(36, 144, 24, 14);
    txtCenter('[E] COT', 48, 135, PAL.CYAN, 4);

    ctx.fillStyle = PAL.RED; ctx.fillRect(VIEW_W - 22, 80, 10, 32);
    txt('[E] PICK', VIEW_W - 58, 92, PAL.GOLD, 4);

    for (const w of game.quarryWardens) {
        ctx.fillStyle = 'rgba(216, 40, 0, 0.24)';
        ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(w.x - 52, w.y - 22); ctx.lineTo(w.x - 52, w.y + 22); ctx.closePath(); ctx.fill();
        ctx.drawImage(SPR['bailiff'], Math.round(w.x - 8), Math.round(w.y - 7));
    }
    ctx.drawImage(SPR['seeker_0'], Math.round(game.p.x - 8), Math.round(game.p.y - 7));
    for (const f of game.floats) txtCenter(f.txt, f.x, f.y, f.col, 4);
}

function renderWhiteVoidShift() {
    ctx.fillStyle = PAL.VOID;
    ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H);
    txtCenter('— THE 14-DAY WHITE VOID SHIFT —', W / 2, HUD_H + 58, PAL.BLACK, 6);
    txtCenter('FOREST RECONFIGURING... ANCHOR-STONES HOLDING...', W / 2, HUD_H + 78, '#303048', 4);
    txtCenter('(7 OBJECTIVE DAYS PASS IN THE VOID)', W / 2, HUD_H + 96, PAL.RED, 4);
}

function renderDialogBox() {
    const d = game.dialog;
    ctx.fillStyle = 'rgba(8, 8, 14, 0.95)'; ctx.fillRect(12, 62, W - 24, 166);
    ctx.strokeStyle = PAL.GOLD; ctx.strokeRect(13.5, 63.5, W - 27, 163);
    txt(d.speaker, 20, 70, PAL.GOLD, 5);
    let y = 84;
    for (const line of d.lines) y = wrapText(line, 20, y, W - 40, PAL.WHITE, 4, 8) + 4;
    let ay = 136;
    d.hitBoxes = [];
    d.actions.forEach((act, idx) => {
        ctx.fillStyle = '#1e2030'; ctx.fillRect(20, ay, W - 40, 15);
        ctx.strokeStyle = PAL.CYAN; ctx.strokeRect(20.5, ay + 0.5, W - 41, 14);
        txt(`${idx + 1}. ${act.label}`, 25, ay + 5, PAL.AMBER, 4);
        d.hitBoxes.push({ x: 20, y: ay, w: W - 40, h: 15, fn: act.fn });
        ay += 18;
    });
}

function handleDialogClick(cx, cy) {
    if (!game.dialog || !game.dialog.hitBoxes) return;
    for (const b of game.dialog.hitBoxes) {
        if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) { b.fn(); return; }
    }
}
function renderLogBookOverlay() {
    const p = game.p;
    ctx.fillStyle = 'rgba(10, 10, 18, 0.96)'; ctx.fillRect(8, 52, W - 16, 182);
    ctx.strokeStyle = PAL.AMBER; ctx.strokeRect(9.5, 53.5, W - 19, 179);

    const tabs = ['1.LOG/QUEST', '2.10 STATS', '3.DOSSIER', '4.FLESH RUNES'];
    game.logClickZones = [];
    tabs.forEach((t, i) => {
        const tx = 14 + i * 73;
        ctx.fillStyle = game.logTab === i ? PAL.GOLD : '#222234';
        ctx.fillRect(tx, 57, 70, 13);
        txt(t, tx + 4, 61, game.logTab === i ? PAL.BLACK : PAL.WHITE, 4);
        game.logClickZones.push({ x: tx, y: 57, w: 70, h: 13, fn: () => { game.logTab = i; } });
    });

    ctx.fillStyle = PAL.RED; ctx.fillRect(W - 24, 57, 12, 13);
    txt('X', W - 20, 61, PAL.WHITE, 4);
    game.logClickZones.push({ x: W - 24, y: 57, w: 12, h: 13, fn: () => { game.logOpen = false; } });

    if (game.logTab === 0) {
        txt('ACTIVE SEEKER DIRECTIVE & LOG BOOK:', 16, 78, PAL.CYAN, 4);
        if (!game.metTavernKeepDay1 && !game.activeContract) {
            wrapText('DAY 1 GROUNDING: Enter THE WEAVE Tavern at Obsidian Citadel (Sector 3,3) to hear whispers from Marta the Max-Rank Innkeeper!', 16, 90, W - 32, PAL.AMBER, 4, 9);
        } else if (game.activeContract) {
            const c = game.activeContract;
            txt(`CONTRACT: ${c.title} (${c.hasItem ? 'READY TO TURN IN!' : 'IN PROGRESS'})`, 16, 90, PAL.GOLD, 4);
            txt(`PATRON: ${c.giver} | TARGET SECTOR: (${c.targetGx},${c.targetGy})`, 16, 101, PAL.WHITE, 4);
            wrapText(c.desc, 16, 113, W - 32, PAL.GRAY_LT, 4, 9);
        } else {
            wrapText('No active contract. Visit any Village Careers Board [E] for 5x Proficiency Contracts, Guild Mysteries, or House Loyalty Tests!', 16, 90, W - 32, PAL.WHITE, 4, 9);
        }
        txt('DISCOVERED COSMOLOGICAL TRUTHS & FACT DOSSIERS:', 16, 150, PAL.CYAN, 4);
        txt(`• 5-Property Fact Dossiers Minted: ${p.dossiers} | Entropy: ${game.blindSpotEntropy}/85`, 16, 162, PAL.WHITE, 4);
        txt(`• 6,000-Yr White Void Gap: ${game.trueTimelineRevealed ? 'VERIFIED (18,000 TRUE YRS!)' : 'UNVERIFIED (Perceived 12,000 AF)'}`, 16, 173, game.trueTimelineRevealed ? PAL.FUEL_GLOW : PAL.GRAY_LT, 4);
        txt(`• Mountain Ring Rotation (5% Frame): ${game.mountainRotationWitnessed ? 'WITNESSED!' : 'LOCKED (Stand on Outer Rim in Shift)'}`, 16, 184, game.mountainRotationWitnessed ? PAL.FUEL_GLOW : PAL.GRAY_LT, 4);
        txt(`• Founder Betrayal & Epitaph #21: ${game.epitaphDiscovered ? 'EXPOSED AT (5,0)!' : 'HIDDEN BEHIND MIRAGE'}`, 16, 195, game.epitaphDiscovered ? PAL.FUEL_GLOW : PAL.GRAY_LT, 4);
    } else if (game.logTab === 1) {
        txt('10 CORE ATTRIBUTES (150 MASTER CAP | 185 ATROPHY FLOOR | 200 MAX):', 16, 77, PAL.CYAN, 4);
        const entries = Object.entries(p.stats);
        entries.forEach(([k, val], idx) => {
            const col = idx % 2, row = Math.floor(idx / 2);
            const sx = 16 + col * 146, sy = 90 + row * 16;
            txt(`${k.slice(0, 9)}:${Math.floor(val)}`, sx, sy, val >= 185 ? PAL.CYAN : PAL.WHITE, 4);
            drawBar(sx + 68, sy, 66, 5, val / 200, val >= 150 ? PAL.GOLD : PAL.FUEL_GLOW);
        });
        const isVoidNav = game.mountainRotationWitnessed && p.stats.SURVIVAL >= 30;
        const isAssassin = p.stats.STEALTH >= 45 && p.stats.MELEE_ATT >= 45;
        txt('ACTIVE CAREERS & HYBRIDS:', 16, 176, PAL.AMBER, 4);
        txt(`Tier 1 Seeker | Contracts:${game.completedContracts} ${isAssassin ? '| ★FOR-HIRE ASSASSIN' : ''} ${isVoidNav ? '| ★VOID-NAVIGATOR' : ''}`, 16, 188, PAL.FUEL_GLOW, 4);
        txt(`Preserved Rune Mastery Bonus: +${p.preservedBonus} DMG`, 16, 200, PAL.GOLD, 4);
    } else if (game.logTab === 2) {
        txt('KNOWN CHARACTERS DOSSIER & LIVE STATUS TRACKER:', 16, 77, PAL.CYAN, 4);
        game.dossier.slice(0, 11).forEach((d, idx) => {
            const sy = 89 + idx * 12;
            const stCol = d.status === 'ALIVE' ? PAL.FUEL_GLOW : (d.status === 'LOST' ? PAL.GOLD : PAL.RED);
            txt(`${d.name.slice(0, 22)}`, 16, sy, PAL.WHITE, 4);
            txt(`${d.loc.slice(0, 17)}`, 146, sy, PAL.GRAY_LT, 4);
            txt(d.status, 266, sy, stCol, 4);
        });
    } else if (game.logTab === 3) {
        const totalCarved = p.fleshRunes.reduce((a, b) => a + b, 0);
        txt(`RUNIC BODY CARVING (${totalCarved}/48 INSCRIPTIONS | ELDER FUTHARK):`, 16, 77, PAL.CYAN, 4);
        txt('Click a Body Site to carve (+Preserved Mastery & 120s +200% Surge, +Story Density!):', 16, 88, PAL.GRAY_LT, 4);
        BODY_SITES.forEach((site, idx) => {
            const tier = p.fleshRunes[idx], cost = 25 + tier * 20;
            const bx = 16 + (idx % 2) * 146, by = 102 + Math.floor(idx / 2) * 32;
            ctx.fillStyle = '#22182c'; ctx.fillRect(bx, by, 138, 26);
            ctx.strokeStyle = PAL.PURPLE; ctx.strokeRect(bx + 0.5, by + 0.5, 137, 25);
            txt(`${site} — TIER ${tier}/8`, bx + 5, by + 5, PAL.GOLD, 4);
            txt(tier < 8 ? `[CARVE: ${cost}᛭]` : '[MAX TIER VIII]', bx + 5, by + 15, PAL.FUEL_GLOW, 4);
            game.logClickZones.push({ x: bx, y: by, w: 138, h: 26, fn: () => carveFleshRune(idx) });
        });
        txt('"The body celebrates before it pays." — House Terminus Doctrine', 16, 206, PAL.AMBER, 4);
    }
}
function handleLogClick(cx, cy) {
    if (!game.logClickZones) return;
    for (const z of game.logClickZones) {
        if (cx >= z.x && cx <= z.x + z.w && cy >= z.y && cy <= z.y + z.h) { z.fn(); return; }
    }
}

// ============================================================================
// TITLE SCREEN & PIXEL TYPOGRAPHY HELPERS
// ============================================================================
function renderTitleScreen() {
    ctx.fillStyle = '#090912';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#181828'; ctx.fillRect(118, 42, 84, 96);
    ctx.strokeStyle = PAL.CYAN; ctx.strokeRect(122, 46, 76, 88);
    ctx.fillStyle = PAL.FUEL_GLOW; ctx.fillRect(156, 64, 8, 52);

    ctx.fillStyle = PAL.GRAY_LT;
    ctx.fillRect(0, 88, 118, 5);
    ctx.fillRect(202, 88, 118, 5);

    txtCenter('CHRONICLES OF AETHELGARD // YEAR 12,000 AF (OR 18,000?)', W / 2, 16, PAL.CYAN, 4);
    txtCenter('DARK FOREST', W / 2, 30, PAL.WHITE, 11);
    txtCenter('GRAND THEFT BARRIER FUEL', W / 2, 48, PAL.GOLD, 7);

    const wx = ((Date.now() * 0.06) % 360) - 30;
    ctx.drawImage(SPR['wagon_crown'], Math.round(wx), 152);
    ctx.drawImage(SPR['wagon_ocp'], Math.round(wx - 44), 154);

    txtCenter('• 7x7 ZELDA GRID: ALL 20 ANCHORS + HIDDEN EPITAPH #21 + ENDLESS DUNES', W / 2, 176, PAL.GRAY_LT, 4);
    txtCenter('• HIJACK BARRIER FUEL CONVOYS • RIP WANTED POSTERS • PRISON QUARRY', W / 2, 187, PAL.GRAY_LT, 4);
    txtCenter('• SEEKER FOCUS [F] • 48 FLESH RUNES • HUNTSMAN & WENDIGO REBIRTH', W / 2, 198, PAL.GRAY_LT, 4);

    if (Math.floor(Date.now() / 420) % 2 === 0) {
        txtCenter('CLICK OR PRESS [ENTER / SPACE] TO ENTER AETHELGARD', W / 2, 218, PAL.FUEL_GLOW, 5);
    }
}

const gtbfLoop = (typeof createGameLoop === 'function')
    ? createGameLoop({
        onUpdate: (dt) => update(dt),
        onRender: () => render()
    })
    : null;

function txt(str, x, y, col = PAL.WHITE, size = 4) {
    if (typeof RendererCore !== 'undefined') return RendererCore.drawText(ctx, str, x, y, col, size);
    ctx.font = `${size}px "Press Start 2P", monospace`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = PAL.BLACK;
    ctx.fillText(str, Math.round(x) + 1, Math.round(y) + 1);
    ctx.fillStyle = col;
    ctx.fillText(str, Math.round(x), Math.round(y));
}

function txtCenter(str, cx, y, col = PAL.WHITE, size = 4) {
    if (typeof RendererCore !== 'undefined') return RendererCore.drawCenteredText(ctx, str, cx, y, col, size);
    ctx.font = `${size}px "Press Start 2P", monospace`;
    ctx.textBaseline = 'top';
    const w = ctx.measureText(str).width;
    const x = Math.round(cx - w / 2);
    ctx.fillStyle = PAL.BLACK;
    ctx.fillText(str, x + 1, Math.round(y) + 1);
    ctx.fillStyle = col;
    ctx.fillText(str, x, Math.round(y));
}

function wrapText(str, x, y, maxW, col, size, lineH) {
    if (typeof RendererCore !== 'undefined') return RendererCore.drawWrappedText(ctx, str, x, y, maxW, col, size, lineH);
    ctx.font = `${size}px "Press Start 2P", monospace`;
    const words = str.split(' ');
    let line = '';
    let cy = y;
    for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > maxW && line) {
            txt(line, x, cy, col, size);
            line = w;
            cy += lineH;
        } else {
            line = test;
        }
    }
    if (line) txt(line, x, cy, col, size);
    return cy + lineH;
}

window.onload = () => {
    initAllSprites();
    buildAllScreens(false);
    spawnWorldConvoyWagons();
    if (gtbfLoop) gtbfLoop.start();
};