// ============================================================================
// MAIN UPDATE DISPATCHER & VAMPIRE SURVIVORS HORDE ENGINE
// ============================================================================
function update(dt) {
    game.time += dt;
    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 24);
    if (game.bannerTimer > 0) game.bannerTimer -= dt;

    if (pressed['KeyM']) document.getElementById('btnAudio').click();
    if (pressed['Escape'] || pressed['KeyP']) togglePause();

    if (game.mode === 'TITLE') {
        if (pressed['ArrowLeft'] || pressed['KeyA']) game.selectedChar = (game.selectedChar + 2) % 3;
        if (pressed['ArrowRight'] || pressed['KeyD']) game.selectedChar = (game.selectedChar + 1) % 3;
        if (pressed['Digit1']) { game.selectedChar = 0; startRun(); }
        else if (pressed['Digit2']) { game.selectedChar = 1; startRun(); }
        else if (pressed['Digit3']) { game.selectedChar = 2; startRun(); }
        else if (pressed['Enter'] || pressed['Space']) startRun();
        clearPressed();
        return;
    }

    if (game.mode === 'LEVELUP') {
        if (pressed['ArrowUp'] || pressed['KeyW']) {
            game.selectedDraftIdx = (game.selectedDraftIdx + game.draftOptions.length - 1) % game.draftOptions.length;
        } else if (pressed['ArrowDown'] || pressed['KeyS']) {
            game.selectedDraftIdx = (game.selectedDraftIdx + 1) % game.draftOptions.length;
        } else if (pressed['Digit1'] && game.draftOptions[0]) applyDraftChoice(0);
        else if (pressed['Digit2'] && game.draftOptions[1]) applyDraftChoice(1);
        else if (pressed['Digit3'] && game.draftOptions[2]) applyDraftChoice(2);
        else if (pressed['Enter'] || pressed['Space']) applyDraftChoice(game.selectedDraftIdx);
        clearPressed();
        return;
    }

    if (game.mode === 'TRANSITION_BANNER') {
        game.transBanner.timer -= dt;
        if (game.transBanner.timer <= 0 || (game.transBanner.allowSkip && (pressed['Enter'] || pressed['Space']))) {
            const fn = game.transBanner.onDone; game.transBanner = null; fn();
        }
        clearPressed();
        return;
    }

    if (game.mode === 'VICTORY' || game.mode === 'GAMEOVER') {
        if (pressed['Enter'] || pressed['Space']) game.mode = 'TITLE';
        clearPressed();
        return;
    }

    if (game.paused) { clearPressed(); return; }

    if (game.mode === 'HORDE') {
        updateHorde(dt);
        sfx.updateMusic(dt, 'HORDE', game.churnBreach || game.bossSpawned);
    } else if (game.mode === 'HIGHWAY') {
        updateHighway(dt);
        sfx.updateMusic(dt, 'HIGHWAY', false);
    }
    clearPressed();
}

function clearPressed() { for (const k in pressed) delete pressed[k]; }
function updateHorde(dt) {
    const p = game.p;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.foundationFire > 0) p.foundationFire = Math.max(0, p.foundationFire - dt);
    const regen = getRegenPerSec();
    if (regen > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + regen * dt);

    const distToAnchor = Math.hypot(p.x - ARENA_SIZE / 2, p.y - ARENA_SIZE / 2);
    if (game.stage === 2 && game.aegisUnlocked && p.maxShield > 0 && distToAnchor < 115) {
        p.shield = Math.min(p.maxShield, p.shield + 4.5 * dt);
    }

    let mx = 0, my = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) mx -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) mx += 1;
    if (keys['ArrowUp'] || keys['KeyW']) my -= 1;
    if (keys['ArrowDown'] || keys['KeyS']) my += 1;
    if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my); mx /= len; my /= len;
        p.fx = mx; p.fy = my;
        const spd = getMoveSpeed();
        p.x = Math.max(24, Math.min(ARENA_SIZE - 24, p.x + mx * spd * dt));
        p.y = Math.max(24, Math.min(ARENA_SIZE - 24, p.y + my * spd * dt));
    }

    if (!game.bossSpawned) {
        game.stageTimer = Math.max(0, game.stageTimer - dt);
        const elapsed = STAGE_DURATION - game.stageTimer;
        if (!game.midEliteSpawned && elapsed >= 72) {
            game.midEliteSpawned = true; sfx.bossWarn();
            if (game.stage === 1) { spawnEnemy('hunter', true); showBanner("ELITE: CONTRACT HUNTER AMBUSH! SLAY FOR RELIC CHEST!", 3.8); }
            else { spawnEnemy('huntsman', true); showBanner("MINI-BOSS: THE HUNTSMAN & THE ORB! GUARANTEED EVO CHEST!", 4.2); }
        }
        if ((Math.floor(elapsed) === 40 || Math.floor(elapsed) === 112) && Math.floor(elapsed - dt) !== Math.floor(elapsed)) {
            spawnEnemy(game.stage === 1 ? 'weevil' : 'berzerker', true);
        }
        if (game.stageTimer <= 0) {
            game.bossSpawned = true; sfx.bossWarn();
            if (game.stage === 1) { spawnBoss('matriarch'); showBanner("BOSS: SLAG-WEEVIL MATRIARCH! SECURE THE FUEL CRATE!", 4.4); }
            else { spawnBoss('korvan'); showBanner("KORVAN THE VARIABLE — THE PALE SOVEREIGN SHEARS THE PASS!", 4.8); }
        }
    }

    const breachSpawnMult = (game.stage === 2 && game.churnBreach) ? 1.65 : 1.0;
    const elapsed = STAGE_DURATION - game.stageTimer;
    const baseRate = (game.stage === 1 ? 1.15 : 1.55) + elapsed * 0.018;
    game.spawnTimer -= dt * baseRate * breachSpawnMult;

    if (game.spawnTimer <= 0 && game.enemies.length < 190) {
        game.spawnTimer = 1.0;
        const batch = (game.stage === 2 && game.churnBreach) ? 3 : 2;
        for (let i = 0; i < batch; i++) {
            let type = 'wendigo'; const r = Math.random();
            if (game.stage === 1) { if (elapsed > 60 && r < 0.34) type = 'weevil'; else if (elapsed > 20 && r < 0.66) type = 'brigand'; }
            else { if (r < 0.30) type = 'berzerker'; else if (r < 0.62) type = 'vampire'; else type = 'gorestag'; }
            spawnEnemy(type, false);
        }
    }

    updateWeapons(dt); updatePhantoms(dt); updateCombatEffects(dt); updateEnemies(dt); updateGemsAndChests(dt);

    for (let i = game.particles.length - 1; i >= 0; i--) { const pt = game.particles[i]; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; if (pt.life <= 0) game.particles.splice(i, 1); }
    for (let i = game.floats.length - 1; i >= 0; i--) { game.floats[i].y -= 18 * dt; game.floats[i].life -= dt; if (game.floats[i].life <= 0) game.floats.splice(i, 1); }
    for (let i = game.lightnings.length - 1; i >= 0; i--) { game.lightnings[i].life -= dt; if (game.lightnings[i].life <= 0) game.lightnings.splice(i, 1); }
    for (let i = game.shockwaves.length - 1; i >= 0; i--) { const sw = game.shockwaves[i]; sw.r += 210 * dt; sw.life -= dt; if (sw.life <= 0) game.shockwaves.splice(i, 1); }

    if (p.xp >= p.nextXp) { p.xp -= p.nextXp; p.level++; p.nextXp = Math.round(p.nextXp * 1.27 + 12); openAlternatingLevelUpDraft(); }
}
function spawnEnemy(type, isElite) {
    const p = game.p, ang = Math.random() * Math.PI * 2, dist = 195 + Math.random() * 45;
    const x = Math.max(24, Math.min(ARENA_SIZE - 24, p.x + Math.cos(ang) * dist));
    const y = Math.max(24, Math.min(ARENA_SIZE - 24, p.y + Math.sin(ang) * dist));
    const breachHp = (game.stage === 2 && game.churnBreach) ? 1.20 : 1.0;
    const breachSpd = (game.stage === 2 && game.churnBreach) ? 1.25 : 1.0;
    const stats = {
        wendigo: { hp: 22, spd: 35, dmg: 8, xp: 5, r: 6, spr: 'wendigo' },
        brigand: { hp: 30, spd: 42, dmg: 9, xp: 7, r: 6, spr: 'brigand' },
        weevil: { hp: 46, spd: 29, dmg: 11, xp: 11, r: 7, spr: 'weevil' },
        gorestag: { hp: 48, spd: 54, dmg: 12, xp: 12, r: 7, spr: 'gorestag' },
        vampire: { hp: 58, spd: 46, dmg: 14, xp: 15, r: 6, spr: 'vampire' },
        berzerker: { hp: 76, spd: 52, dmg: 17, xp: 19, r: 7, spr: 'berzerker' },
        hunter: { hp: 185, spd: 48, dmg: 15, xp: 40, r: 8, spr: 'hunter' },
        huntsman: { hp: 340, spd: 50, dmg: 19, xp: 65, r: 9, spr: 'huntsman' }
    }[type];
    const mult = (type === 'hunter' || type === 'huntsman') ? 1.0 : (isElite ? 4.0 : 1.0);
    game.enemies.push({
        type, spr: stats.spr, isElite, isBoss: false, hasOrb: type === 'huntsman', x, y, vx: 0, vy: 0,
        hp: Math.round(stats.hp * mult * breachHp), maxHp: Math.round(stats.hp * mult * breachHp),
        spd: stats.spd * breachSpd, dmg: stats.dmg, xp: stats.xp, r: isElite ? stats.r + 2 : stats.r,
        bleed: 0, chill: 0, flash: 0, orbCd: 0
    });
}

function spawnBoss(bossKind) {
    const p = game.p, isKorvan = bossKind === 'korvan', breachHp = (isKorvan && game.churnBreach) ? 1.20 : 1.0;
    game.enemies.push({
        type: bossKind, spr: isKorvan ? 'wendigo' : 'weevil',
        name: isKorvan ? 'KORVAN — THE PALE SOVEREIGN' : 'SLAG-WEEVIL MATRIARCH',
        isElite: true, isBoss: true, x: p.x, y: Math.max(40, p.y - 135), vx: 0, vy: 0,
        hp: Math.round((isKorvan ? 2100 : 920) * breachHp), maxHp: Math.round((isKorvan ? 2100 : 920) * breachHp),
        spd: isKorvan ? 53 : 37, dmg: isKorvan ? 24 : 16, xp: 120, r: 14, bleed: 0, chill: 0, flash: 0, orbCd: 0, atkCd: 2.2
    });
}
function updateWeapons(dt) {
    const p = game.p, cdMult = getCooldownMult(), dmgMult = getDamageMult(), areaMult = getAreaMult(), projSpd = getProjSpeedMult();
    for (const id in p.weapons) {
        const w = p.weapons[id];
        if (id === 'orbitals') continue;
        w.cd -= dt;
        if (w.cd > 0) continue;
        const evo = w.evolved, lv = w.lv;

        if (id === 'bolt') {
            w.cd = (evo ? 0.30 : Math.max(0.38, 0.96 - lv * 0.07)) * cdMult;
            const count = evo ? 3 : 1 + Math.floor(lv / 3), targets = getNearestEnemies(count);
            if (targets.length > 0) {
                sfx.shoot();
                targets.forEach(t => {
                    const ang = Math.atan2(t.y - p.y, t.x - p.x);
                    game.projectiles.push({
                        x: p.x, y: p.y, vx: Math.cos(ang) * 225 * projSpd, vy: Math.sin(ang) * 225 * projSpd,
                        dmg: Math.round((evo ? 40 : 15 + lv * 4.5) * dmgMult), pierce: evo ? 5 : 1 + Math.floor(lv / 3),
                        chain: evo ? 2 : 0, bleed: evo, col: evo ? PAL.WHITE : PAL.CYAN, r: evo ? 4 : 3, life: 1.25, hitIds: new Set()
                    });
                });
            }
        } else if (id === 'cleaver') {
            w.cd = (evo ? 0.68 : Math.max(0.75, 1.30 - lv * 0.07)) * cdMult;
            sfx.slash();
            const dmg = Math.round((evo ? 58 : 20 + lv * 6) * dmgMult);
            if (evo) {
                const rad = Math.round(62 * areaMult);
                game.slashes.push({ x: p.x, y: p.y, w: rad * 2, h: rad * 2, circular: true, r: rad, dmg, spawnPhantom: true, col: PAL.CYAN, life: 0.22, hitIds: new Set() });
            } else {
                const wLen = Math.round((44 + lv * 5) * areaMult), hLen = Math.round((16 + lv * 2) * areaMult), dir = p.fx >= 0 ? 1 : -1;
                game.slashes.push({ x: p.x + dir * (wLen * 0.52), y: p.y, w: wLen, h: hLen, dmg, col: PAL.GOLD, life: 0.18, hitIds: new Set() });
                if (lv >= 3) game.slashes.push({ x: p.x - dir * (wLen * 0.52), y: p.y - 4, w: wLen, h: hLen, dmg, col: PAL.AMBER, life: 0.18, hitIds: new Set() });
            }
        } else if (id === 'daggers') {
            w.cd = (evo ? 0.24 : Math.max(0.28, 0.68 - lv * 0.05)) * cdMult;
            sfx.shoot();
            const count = evo ? 5 : 1 + Math.floor((lv + 1) / 2), baseAng = Math.atan2(p.fy, p.fx);
            for (let i = 0; i < count; i++) {
                const a = baseAng + (i - (count - 1) / 2) * 0.14;
                game.projectiles.push({
                    x: p.x, y: p.y, vx: Math.cos(a) * 240 * projSpd, vy: Math.sin(a) * 240 * projSpd, spd: 240 * projSpd,
                    dmg: Math.round((evo ? 30 : 12 + lv * 3.5) * dmgMult), pierce: evo ? 3 : 1 + Math.floor(lv / 6),
                    homing: evo, executeCrit: evo, col: evo ? PAL.RED : PAL.PURPLE, r: 3, life: 1.05, hitIds: new Set()
                });
            }
        } else if (id === 'siphon') {
            w.cd = (evo ? 1.50 : Math.max(1.65, 2.7 - lv * 0.14)) * cdMult;
            const count = evo ? 3 : 1 + Math.floor(lv / 3);
            for (let i = 0; i < count; i++) {
                game.pools.push({
                    x: p.x + (Math.random() - 0.5) * 145, y: p.y + (Math.random() - 0.5) * 105,
                    r: Math.round((evo ? 38 : 20 + lv * 3) * areaMult), dmg: Math.round((evo ? 20 : 7 + lv * 2.5) * dmgMult),
                    vortex: evo, tick: 0, life: evo ? 4.4 : 3.1, col: evo ? PAL.PURPLE : PAL.FUEL
                });
            }
        } else if (id === 'photonic') {
            w.cd = (evo ? 0.92 : Math.max(1.10, 2.05 - lv * 0.12)) * cdMult;
            const count = evo ? 4 : 1 + Math.floor(lv / 3);
            const candidates = game.enemies.filter(e => Math.hypot(e.x - p.x, e.y - p.y) < 170).sort((a, b) => b.hp - a.hp);
            if (candidates.length > 0) {
                sfx.zap();
                for (let i = 0; i < Math.min(count, candidates.length); i++) {
                    const t = candidates[i], r = Math.round((evo ? 28 : 16 + lv * 2) * areaMult), dmg = Math.round((evo ? 66 : 26 + lv * 7) * dmgMult);
                    game.beams.push({ x: t.x, y: t.y, r, col: evo ? PAL.WHITE : PAL.AMBER, life: 0.26 });
                    for (let j = game.enemies.length - 1; j >= 0; j--) {
                        if (Math.hypot(game.enemies[j].x - t.x, game.enemies[j].y - t.y) <= r + game.enemies[j].r) hitEnemy(j, dmg, 24, {});
                    }
                    if (evo) game.pools.push({ x: t.x, y: t.y, r: Math.round(24 * areaMult), dmg: Math.round(15 * dmgMult), solar: true, tick: 0, life: 2.6, col: PAL.GOLD });
                }
            }
        }
    }
    if (p.weapons.orbitals) {
        const w = p.weapons.orbitals, count = w.evolved ? 6 : 2 + Math.floor(w.lv / 2);
        const rad = (w.evolved ? 52 : 34 + w.lv * 2.5) * areaMult, rotSpd = (w.evolved ? 5.2 : 3.0) * projSpd;
        const dmg = Math.round((w.evolved ? 34 : 12 + w.lv * 3.5) * dmgMult);
        if (w.evolved) {
            const wardR = 30 * areaMult;
            for (let j = game.enemies.length - 1; j >= 0; j--) {
                const e = game.enemies[j];
                if (Math.hypot(e.x - p.x, e.y - p.y) <= wardR + e.r) {
                    e.chill = 1.2;
                    if (!e.wardTick || e.wardTick <= 0) { e.wardTick = 0.45; hitEnemy(j, Math.round(14 * dmgMult), 15, {}); }
                }
            }
        }
        for (let i = 0; i < count; i++) {
            const a = game.time * rotSpd + (i * Math.PI * 2) / count, ox = p.x + Math.cos(a) * rad, oy = p.y + Math.sin(a) * rad;
            for (let j = game.enemies.length - 1; j >= 0; j--) {
                const e = game.enemies[j];
                if (e.orbCd > 0) continue;
                if (Math.hypot(e.x - ox, e.y - oy) < e.r + 7) { e.orbCd = 0.30; if (w.evolved) e.chill = 1.5; hitEnemy(j, dmg, 48, {}); }
            }
        }
    }
}

function updatePhantoms(dt) {
    const dmgMult = getDamageMult();
    for (let i = game.phantoms.length - 1; i >= 0; i--) {
        const ph = game.phantoms[i]; ph.life -= dt;
        if (ph.life <= 0) { game.phantoms.splice(i, 1); continue; }
        const nearest = getNearestEnemies(1)[0];
        if (nearest) {
            const ang = Math.atan2(nearest.y - ph.y, nearest.x - ph.x);
            ph.x += Math.cos(ang) * 135 * dt; ph.y += Math.sin(ang) * 135 * dt;
            for (let j = game.enemies.length - 1; j >= 0; j--) {
                const e = game.enemies[j];
                if (Math.hypot(e.x - ph.x, e.y - ph.y) < e.r + 7) { hitEnemy(j, Math.round(28 * dmgMult), 30, {}); ph.life = 0; break; }
            }
        }
    }
}

function getNearestEnemies(count) {
    const p = game.p;
    return game.enemies.map(e => ({ e, d: Math.hypot(e.x - p.x, e.y - p.y) })).filter(o => o.d < 195).sort((a, b) => a.d - b.d).slice(0, count).map(o => o.e);
}
function updateCombatEffects(dt) {
    for (let i = game.projectiles.length - 1; i >= 0; i--) {
        const pr = game.projectiles[i];
        if (pr.homing && !pr.enemyShot && game.enemies.length > 0) {
            let best = null, bestD = 150;
            for (const e of game.enemies) {
                if (pr.hitIds.has(e)) continue;
                const d = Math.hypot(e.x - pr.x, e.y - pr.y);
                if (d < bestD) { bestD = d; best = e; }
            }
            if (best) {
                const a = Math.atan2(best.y - pr.y, best.x - pr.x);
                pr.vx = Math.cos(a) * pr.spd; pr.vy = Math.sin(a) * pr.spd;
            }
        }
        pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
        if (pr.enemyShot) {
            if (Math.hypot(pr.x - game.p.x, pr.y - game.p.y) < 9) { hurtPlayer(pr.dmg); game.projectiles.splice(i, 1); continue; }
        } else {
            for (let j = game.enemies.length - 1; j >= 0; j--) {
                const e = game.enemies[j];
                if (pr.hitIds.has(e)) continue;
                if (Math.hypot(e.x - pr.x, e.y - pr.y) < e.r + pr.r) {
                    pr.hitIds.add(e);
                    let dVal = pr.dmg;
                    if (pr.executeCrit && (e.hp / e.maxHp) < 0.35 && !e.isBoss) dVal *= 2;
                    if (pr.bleed) e.bleed = 2.5;
                    if (pr.chain > 0) {
                        for (let k = game.enemies.length - 1; k >= 0; k--) {
                            const o = game.enemies[k];
                            if (o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 58) {
                                game.lightnings.push({ x1: e.x, y1: e.y, x2: o.x, y2: o.y, life: 0.14 });
                                hitEnemy(k, Math.round(dVal * 0.65), 15, {}); break;
                            }
                        }
                    }
                    hitEnemy(j, dVal, 34, {});
                    pr.pierce--;
                    if (pr.pierce <= 0) { pr.life = 0; break; }
                }
            }
        }
        if (pr.life <= 0) game.projectiles.splice(i, 1);
    }

    for (let i = game.slashes.length - 1; i >= 0; i--) {
        const s = game.slashes[i]; s.life -= dt;
        for (let j = game.enemies.length - 1; j >= 0; j--) {
            const e = game.enemies[j];
            if (s.hitIds.has(e)) continue;
            const hit = s.circular ? Math.hypot(e.x - s.x, e.y - s.y) <= s.r + e.r
                : (Math.abs(e.x - s.x) < s.w * 0.5 + e.r && Math.abs(e.y - s.y) < s.h * 0.5 + e.r);
            if (hit) { s.hitIds.add(e); hitEnemy(j, s.dmg, 58, { spawnPhantom: s.spawnPhantom }); }
        }
        if (s.life <= 0) game.slashes.splice(i, 1);
    }

    for (let i = game.pools.length - 1; i >= 0; i--) {
        const po = game.pools[i]; po.life -= dt; po.tick -= dt;
        if (po.vortex) {
            for (const e of game.enemies) {
                if (e.isBoss) continue;
                const d = Math.hypot(po.x - e.x, po.y - e.y);
                if (d > 4 && d < po.r + 22) { e.x += ((po.x - e.x) / d) * 38 * dt; e.y += ((po.y - e.y) / d) * 38 * dt; }
            }
        }
        if (po.tick <= 0) {
            po.tick = 0.34;
            for (let j = game.enemies.length - 1; j >= 0; j--) {
                if (Math.hypot(game.enemies[j].x - po.x, game.enemies[j].y - po.y) < po.r + game.enemies[j].r) hitEnemy(j, po.dmg, 6, {});
            }
        }
        if (po.life <= 0) game.pools.splice(i, 1);
    }
    for (let i = game.beams.length - 1; i >= 0; i--) { game.beams[i].life -= dt; if (game.beams[i].life <= 0) game.beams.splice(i, 1); }
}
function updateEnemies(dt) {
    const p = game.p;
    for (let i = game.enemies.length - 1; i >= 0; i--) {
        const e = game.enemies[i];
        if (e.flash > 0) e.flash -= dt;
        if (e.orbCd > 0) e.orbCd -= dt;
        if (e.wardTick > 0) e.wardTick -= dt;
        if (e.chill > 0) e.chill -= dt;
        if (e.bleed > 0) {
            e.bleed -= dt;
            if (Math.random() < dt * 3) { hitEnemy(i, 6, 0, {}); if (!game.enemies[i]) continue; }
        }
        const chillMult = e.chill > 0 ? 0.50 : 1.0;
        const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
        e.x += (dx / d) * e.spd * chillMult * dt + e.vx * dt;
        e.y += (dy / d) * e.spd * chillMult * dt + e.vy * dt;
        e.vx *= Math.pow(0.01, dt); e.vy *= Math.pow(0.01, dt);

        for (let k = i - 1; k >= Math.max(0, i - 14); k--) {
            const o = game.enemies[k];
            if (!o) continue;
            const sx = e.x - o.x, sy = e.y - o.y, sd = Math.hypot(sx, sy), minD = e.r + o.r;
            if (sd > 0 && sd < minD) {
                const push = (minD - sd) * 0.35;
                e.x += (sx / sd) * push; e.y += (sy / sd) * push;
                o.x -= (sx / sd) * push; o.y -= (sy / sd) * push;
            }
        }
        if (e.isBoss) {
            e.atkCd -= dt;
            if (e.atkCd <= 0) {
                e.atkCd = e.type === 'korvan' ? 2.0 : 2.7;
                const shots = e.type === 'korvan' ? 9 : 5, baseA = Math.atan2(dy, dx);
                for (let s = 0; s < shots; s++) {
                    const a = baseA + (s * Math.PI * 2) / shots;
                    game.projectiles.push({
                        x: e.x, y: e.y, vx: Math.cos(a) * 115, vy: Math.sin(a) * 115,
                        dmg: 15, enemyShot: true, col: e.type === 'korvan' ? PAL.WENDIGO : PAL.FUEL, r: 4, life: 2.2
                    });
                }
            }
        }
        if (d < e.r + 6) hurtPlayer(e.dmg);
    }
}

function hitEnemy(idx, dmg, knock, opts = {}) {
    const e = game.enemies[idx];
    if (!e) return;
    e.hp -= dmg; e.flash = 0.10;
    const ang = Math.atan2(e.y - game.p.y, e.x - game.p.x);
    const kb = (e.isBoss ? knock * 0.15 : knock) * getKnockbackMult();
    e.vx += Math.cos(ang) * kb; e.vy += Math.sin(ang) * kb;
    game.floats.push({ x: e.x + (Math.random() - 0.5) * 6, y: e.y - 8, txt: String(Math.round(dmg)), col: PAL.WHITE, life: 0.42 });

    if (e.hp <= 0) {
        game.kills++;
        spawnParticles(e.x, e.y, e.isBoss ? PAL.GOLD : PAL.RED, e.isBoss ? 26 : 5);
        if (opts.spawnPhantom && game.phantoms.length < 6 && Math.random() < 0.35) game.phantoms.push({ x: e.x, y: e.y, life: 5.5 });
        if (e.isBoss) {
            if (e.type === 'matriarch') { game.chests.push({ x: e.x, y: e.y, kind: 'fuel_crate' }); showBanner("MATRIARCH SLAIN! TOUCH THE VOLATILE RUNIC FUEL CRATE!", 4.5); }
            else if (e.type === 'korvan') { sfx.chest(); game.mode = 'VICTORY'; }
        } else if (e.isElite) { game.chests.push({ x: e.x, y: e.y, kind: 'chest' }); }
        else { const tier = e.xp >= 15 ? 'red' : (e.xp >= 10 ? 'green' : 'blue'); game.gems.push({ x: e.x, y: e.y, xp: e.xp, tier }); }
        game.enemies.splice(idx, 1);
    }
}

function hurtPlayer(dmg) {
    const p = game.p;
    if (p.invuln > 0) return;
    if (Math.random() < getDodgeChance()) {
        p.invuln = 0.28;
        game.floats.push({ x: p.x, y: p.y - 12, txt: 'DODGE!', col: PAL.PURPLE, life: 0.55 });
        return;
    }
    const mitigated = Math.max(2, Math.round(dmg - getArmor()));
    if (p.shield > 0) {
        const absorbed = Math.min(p.shield, mitigated);
        p.shield -= absorbed;
        const leftover = mitigated - absorbed;
        if (leftover > 0) p.hp -= leftover;
        p.invuln = 0.38; sfx.shieldHit();
        game.shockwaves.push({ x: p.x, y: p.y, r: 8, life: 0.30 });
        spawnParticles(p.x, p.y, PAL.AEGIS, 12);
        for (let j = game.enemies.length - 1; j >= 0; j--) {
            const e = game.enemies[j], d = Math.hypot(e.x - p.x, e.y - p.y);
            if (d < 78) {
                const a = Math.atan2(e.y - p.y, e.x - p.x), push = e.isBoss ? 45 : 195;
                e.vx += Math.cos(a) * push; e.vy += Math.sin(a) * push;
                hitEnemy(j, 12, 20, {});
            }
        }
        if (p.hp <= 0) { p.hp = 0; game.mode = 'GAMEOVER'; }
        return;
    }
    p.hp -= mitigated; p.invuln = 0.45; game.shake = 4; sfx.hurt();
    if (p.hp <= 0) { p.hp = 0; game.mode = 'GAMEOVER'; }
}

function updateGemsAndChests(dt) {
    const p = game.p, mag = getMagnetRadius(), xpMult = getXpGainMult();
    for (let i = game.gems.length - 1; i >= 0; i--) {
        const g = game.gems[i], d = Math.hypot(p.x - g.x, p.y - g.y);
        if (d < mag) { const ang = Math.atan2(p.y - g.y, p.x - g.x); g.x += Math.cos(ang) * 225 * dt; g.y += Math.sin(ang) * 225 * dt; }
        if (d < 10) { p.xp += g.xp * xpMult; sfx.gem(); game.gems.splice(i, 1); }
    }
    for (let i = game.chests.length - 1; i >= 0; i--) {
        const c = game.chests[i];
        if (Math.hypot(p.x - c.x, p.y - c.y) < 16) {
            game.chests.splice(i, 1);
            if (c.kind === 'fuel_crate') {
                sfx.chest(); game.mode = 'TRANSITION_BANNER';
                game.transBanner = {
                    title: 'VOLATILE RUNIC FUEL CRATE SECURED!',
                    sub: "ENTERING KING'S CHAIN 4-LANE HIGHWAY FUEL RUN (45s)...",
                    detail: 'DELIVER UNDER 100% VOLATILITY TO UNLOCK ANCHOR-STONE AEGIS!',
                    col: PAL.FUEL, timer: 2.8, allowSkip: true, onDone: () => startHighwayTransition()
                };
                return;
            } else openEvolutionChest();
        }
    }
}