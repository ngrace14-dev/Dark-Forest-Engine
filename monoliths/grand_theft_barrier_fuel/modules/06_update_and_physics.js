// ============================================================================
// UPDATE LOOP (OVERWORLD, CONVOY DRIVING, HUNTSMAN, PRISON QUARRY, INTERIORS)
// ============================================================================
function update(dt) {
    game.time += dt;
    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 24);
    if (game.bannerTimer > 0) game.bannerTimer -= dt;

    if (pressed['Tab'] || pressed['KeyL']) toggleLogBook();
    if (pressed['KeyF'] || pressed['ShiftLeft'] || pressed['ShiftRight']) toggleFocusMode();
    if (pressed['KeyQ']) cycleWeapon();
    if (pressed['KeyC']) attemptOutfitChange();
    if (pressed['KeyM']) document.getElementById('btnAudio').click();

    if (game.mode === 'TITLE') {
        if (pressed['Enter'] || pressed['Space']) startNewCampaign();
        clearPressed();
        return;
    }

    if (game.mode === 'SHIFT_VOID') {
        game.shiftVoidTimer -= dt;
        if (game.shiftVoidTimer <= 0) {
            game.day = (game.day % 14) + 1;
            game.dayClock = 4;
            game.sunsetAuditedToday = false;
            populateCurrentScreenEntities();
            game.mode = 'OVERWORLD';
        }
        clearPressed();
        return;
    }

    if (game.dialog || game.logOpen) {
        if (pressed['Escape']) { game.dialog = null; game.logOpen = false; }
        clearPressed();
        return;
    }

    if (game.mode === 'INTERIOR') { updateInterior(dt); clearPressed(); return; }
    if (game.mode === 'QUARRY') { updatePrisonQuarry(dt); clearPressed(); return; }

    if (game.scrollAnim) {
        game.scrollAnim.t += dt * 4.2;
        if (game.scrollAnim.t >= 1) {
            game.gx = game.scrollAnim.toGx;
            game.gy = game.scrollAnim.toGy;
            game.scrollAnim = null;
            populateCurrentScreenEntities();
            const s = getSettlementAt(game.gx, game.gy);
            if (s && (!s.hidden || game.epitaphDiscovered)) showBanner(`${s.name} — ${s.house.toUpperCase()}`, 2.2);
            else if (game.screens[game.gy][game.gx].region === 'dunes') showBanner("THE ENDLESS DUNES (5% ABSOLUTE STATIC FRAME)", 3.0);
        }
        clearPressed();
        return;
    }

    const p = game.p;
    const scr = game.screens[game.gy][game.gx];

    game.dayClock += dt;
    if (!game.sunsetAuditedToday && game.dayClock >= 45) {
        game.sunsetAuditedToday = true;
        runSunsetScribeAudit();
    }
    if (game.dayClock >= game.dayLength) {
        game.dayClock = 0;
        game.sunsetAuditedToday = false;
        if (p.huntsmanCooldownDays > 0) p.huntsmanCooldownDays--;
        if (game.day >= 14) { trigger14DayShift(); clearPressed(); return; }
        else { game.day++; showBanner(`DAWN OF DAY ${game.day} / 14 BEFORE NEXT SHIFT`, 2.5); }
    }

    const hasCrow = p.storyDensity >= 30;
    const stamRegen = (hasCrow ? 27 : 18) * (p.foundationFireTimer > 0 ? 2 : 1);
    p.stamina = Math.min(p.maxStamina, p.stamina + stamRegen * dt);
    if (p.invuln > 0) p.invuln -= dt;
    if (p.atkTimer > 0) p.atkTimer -= dt;
    if (p.foundationFireTimer > 0) p.foundationFireTimer -= dt;
    if (p.scornTimer > 0) p.scornTimer -= dt;
    if (p.focusActive) evolveStat('FOCUS', dt * 0.55);

    if (!scr.settlement) {
        p.hunger = Math.max(0, p.hunger - dt * 0.45);
        if (game.dayClock >= 42 || scr.region === 'mountain_ring') p.warmth = Math.max(0, p.warmth - dt * 0.65);
        evolveStat('SURVIVAL', dt * 0.08);
    } else {
        p.hunger = Math.min(100, p.hunger + dt * 6);
        p.warmth = Math.min(100, p.warmth + dt * 8);
    }

    if (p.hasOrb) {
        p.orbWhisperTimer -= dt;
        if (p.orbWhisperTimer <= 0) {
            p.orbWhisperTimer = 24;
            const whispers = [
                'ORB WHISPER: "Slay the Huntsman and your plight ends..." (Half-Truth!)',
                'ORB WHISPER: "Your runes shine brightly in the Dark Forest..."',
                'ORB WHISPER: "19 crowns stand because one kneeled in blood."'
            ];
            showBanner(whispers[Math.floor(Math.random() * whispers.length)], 3.4);
        }
    }

    if (pressed['KeyE'] || pressed['Enter']) handleContextAction();
    if (p.inWagon) updateWagonDriving(dt);
    else updateSeekerOnFoot(dt);

    updateAllWagons(dt);
    updateNPCs(dt);
    updateProjectilesAndBombs(dt);
    updatePickupsAndParticles(dt);

    const danger = p.heat >= 100 || game.npcs.some(n => n.hostile);
    sfx.updateMusic(dt, danger, scr.region === 'dunes', false);
    clearPressed();
}

function clearPressed() { for (const k in pressed) delete pressed[k]; }
function handleContextAction() {
    const p = game.p;
    if (p.inWagon) {
        p.x = Math.max(20, Math.min(W - 20, p.inWagon.x));
        p.y = Math.max(20, Math.min(VIEW_H - 20, p.inWagon.y + 14));
        p.inWagon = null;
        sfx.hijack();
        return;
    }
    const scr = game.screens[game.gy][game.gx];
    for (let i = scr.posters.length - 1; i >= 0; i--) {
        const po = scr.posters[i];
        const px = (po.c + 0.5) * TILE, py = (po.r + 0.5) * TILE;
        if (Math.hypot(p.x - px, p.y - py) < 24) {
            sfx.ripPoster();
            scr.posters.splice(i, 1);
            if (p.heat < 400) { p.heat = Math.max(0, p.heat - 10); addFloat(px, py - 8, `-10 HEAT (${scr.posters.length} LEFT)`, PAL.CYAN); }
            else addFloat(px, py - 8, `400+ INFAMY: FACE KNOWN!`, PAL.RED);
            return;
        }
    }
    for (const w of game.wagons) {
        if (w.gx === game.gx && w.gy === game.gy && Math.hypot(w.x - p.x, w.y - p.y) < 26) {
            sfx.hijack();
            if (w.hasDriver) {
                w.hasDriver = false;
                commitCrime(85, "CONVOY HIJACK!", w.x, w.y);
                game.npcs.push({ id: 'ejected_driver', name: 'Convoy Escort', role: 'guard', sprite: 'guard', x: w.x, y: Math.min(VIEW_H - 20, w.y + 16), hp: 75, maxHp: 75, speed: 54, hostile: true, hasBolt: w.kind === 'ocp', shootCd: 0.8, ang: 0, wanderTimer: 1 });
            }
            if (!w.looted && (w.spec.cargoFuel > 0 || w.spec.cargoTallies > 0)) {
                w.looted = true;
                p.fuelCrates += w.spec.cargoFuel;
                p.tallies += w.spec.cargoTallies;
                addFloat(w.x, w.y - 14, `+${w.spec.cargoFuel} FUEL CRATES & +${w.spec.cargoTallies}᛭!`, PAL.FUEL_GLOW);
            }
            p.inWagon = w;
            showBanner(`DRIVING ${w.spec.name}`, 2.2);
            return;
        }
    }
    for (const n of game.npcs) {
        if (!n.hostile && n.role !== 'wendigo' && n.role !== 'shackle' && Math.hypot(n.x - p.x, n.y - p.y) < 24) {
            openNPCInteraction(n);
            return;
        }
    }
    const pc = Math.floor(p.x / TILE), pr = Math.floor(p.y / TILE);
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            const rr = pr + dr, cc = pc + dc;
            if (rr < 0 || cc < 0 || rr >= SCR_ROWS || cc >= SCR_COLS) continue;
            const t = scr.tiles[rr][cc];
            if (t === T.DOOR_TAVERN) { enterInterior(scr.settlement && scr.settlement.id === 'aethel' && cc > 10 ? 'CITADEL_OCP' : 'WEAVE_TAVERN'); return; }
            else if (t === T.BOARD && scr.settlement) { openSettlementBoardDialog(scr.settlement); return; }
            else if (t === T.RUNIC_ALTAR) { game.logOpen = true; game.logTab = 3; showBanner("BASALT RUNIC ALTAR: CARVE ELDER FUTHARK SITES!", 2.8); return; }
            else if (t === T.QUARRY_ENTRANCE) { remandToPrisonQuarry(); return; }
        }
    }
}

function updateSeekerOnFoot(dt) {
    const p = game.p;
    const surge = p.foundationFireTimer > 0 ? 1.45 : 1.0;
    if ((pressed['Space'] || pressed['KeyZ'] || pressed['KeyJ']) && p.atkTimer <= 0) {
        const wpn = WEAPONS[p.weaponIdx];
        if (p.isWendigoRebirth) { p.atkTimer = 0.20; sfx.slash(); meleeStrike(32, 18); }
        else if (wpn.type === 'melee') { p.atkTimer = wpn.cd; sfx.slash(); const bonus = p.stats.MELEE_ATT * 0.25 + p.preservedBonus; meleeStrike((wpn.dmg + bonus) * (p.foundationFireTimer > 0 ? 3 : 1), wpn.range); }
        else if (wpn.type === 'ranged') {
            p.atkTimer = wpn.cd; sfx.bolt();
            const dv = dirVec(p.dir);
            game.projectiles.push({ x: p.x + dv[0] * 10, y: p.y + dv[1] * 10, vx: dv[0] * 230, vy: dv[1] * 230, dmg: (wpn.dmg + p.stats.RANGED * 0.22) * (p.foundationFireTimer > 0 ? 3 : 1), fromPlayer: true, life: 0.9 });
            evolveStat('RANGED', 0.35);
        } else if (wpn.type === 'bomb') {
            if (p.charges > 0) { p.charges--; p.atkTimer = 0.4; sfx.tone(280, 0.08, 'triangle', 0.07, 140); game.bombs.push({ x: p.x, y: p.y, timer: 1.4 }); }
            else addFloat(p.x, p.y - 10, "NO PRE-FUEL BOMBS!", PAL.RED);
        }
    }
    let mx = 0, my = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) mx -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) mx += 1;
    if (keys['ArrowUp'] || keys['KeyW']) my -= 1;
    if (keys['ArrowDown'] || keys['KeyS']) my += 1;
    if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my); mx /= len; my /= len;
        if (Math.abs(mx) >= Math.abs(my)) p.dir = mx > 0 ? 'right' : 'left';
        else p.dir = my > 0 ? 'down' : 'up';
        const baseSpd = (p.isWendigoRebirth ? 96 : 78 + p.stats.DODGE * 0.12) * surge;
        moveWithCollision(p, mx * baseSpd * dt, my * baseSpd * dt, 5, false);
    }
    checkScreenEdgeTransition(p);
}

function meleeStrike(dmg, range) {
    const p = game.p;
    const [dx, dy] = dirVec(p.dir);
    const hx = p.x + dx * range, hy = p.y + dy * range;
    const scr = game.screens[game.gy][game.gx];
    const tc = Math.floor(hx / TILE), tr = Math.floor(hy / TILE);
    if (tr >= 0 && tc >= 0 && tr < SCR_ROWS && tc < SCR_COLS && scr.tiles[tr][tc] === T.FENCE) {
        scr.tiles[tr][tc] = T.GROUND;
        spawnSparks(hx, hy, PAL.DIRT, 6);
    }
    for (let i = game.npcs.length - 1; i >= 0; i--) {
        const n = game.npcs[i];
        if (!n.invincible && Math.hypot(n.x - hx, n.y - hy) < 17) { damageNPC(i, dmg, true); evolveStat('MELEE_ATT', 0.45); }
    }
}
function updateWagonDriving(dt) {
    const p = game.p;
    const w = p.inWagon;
    const sp = w.spec;
    const throttle = (keys['ArrowUp'] || keys['KeyW'] ? 1 : 0) - (keys['ArrowDown'] || keys['KeyS'] ? 0.6 : 0);
    const steer = (keys['ArrowRight'] || keys['KeyD'] ? 1 : 0) - (keys['ArrowLeft'] || keys['KeyA'] ? 1 : 0);
    const brakeOrFire = keys['Space'] || keys['KeyZ'] || keys['KeyJ'];

    if (sp.hasBoltCaster) {
        if (w.shootCd > 0) w.shootCd -= dt;
        if (brakeOrFire && w.shootCd <= 0) {
            w.shootCd = 0.22; sfx.bolt();
            game.projectiles.push({
                x: w.x + Math.cos(w.angle) * 14, y: w.y + Math.sin(w.angle) * 14,
                vx: Math.cos(w.angle) * 245, vy: Math.sin(w.angle) * 245,
                dmg: 24, fromPlayer: true, life: 0.85
            });
        }
    }

    const fx = Math.cos(w.angle), fy = Math.sin(w.angle);
    const rx = -fy, ry = fx;
    let fwd = w.vx * fx + w.vy * fy;
    let lat = w.vx * rx + w.vy * ry;

    if (throttle !== 0) fwd += throttle * sp.accel * dt;
    else fwd *= Math.pow(0.25, dt);
    fwd = Math.max(-sp.maxSpd * 0.45, Math.min(sp.maxSpd, fwd));

    const spdRatio = Math.min(1, Math.abs(fwd) / 32);
    if (spdRatio > 0.05) {
        const drift = (brakeOrFire && !sp.hasBoltCaster) ? 1.35 : 1.0;
        w.angle += steer * sp.turn * drift * spdRatio * (fwd >= 0 ? 1 : -1) * dt;
    }

    lat *= (brakeOrFire && !sp.hasBoltCaster) ? Math.pow(0.35, dt) : Math.pow(0.08, dt);
    const nfx = Math.cos(w.angle), nfy = Math.sin(w.angle);
    const nrx = -nfy, nry = nfx;
    w.vx = nfx * fwd + nrx * lat;
    w.vy = nfy * fwd + nry * lat;
    w.speed = Math.hypot(w.vx, w.vy);

    moveWithCollision(w, w.vx * dt, w.vy * dt, 7, true);
    p.x = w.x; p.y = w.y;

    if (checkScreenEdgeTransition(p)) {
        w.gx = game.scrollAnim.toGx;
        w.gy = game.scrollAnim.toGy;
        w.x = p.x; w.y = p.y;
    }
}

function updateAllWagons(dt) {
    const p = game.p;
    for (let i = game.wagons.length - 1; i >= 0; i--) {
        const w = game.wagons[i];
        if (w.gx !== game.gx || w.gy !== game.gy) continue;
        if (w !== p.inWagon) {
            if (w.hasDriver) {
                w.vx = Math.cos(w.angle) * 46; w.vy = Math.sin(w.angle) * 46; w.speed = 46;
                const prevX = w.x;
                moveWithCollision(w, w.vx * dt, w.vy * dt, 7, true);
                if (Math.abs(w.x - prevX) < 0.05 || w.x < 24 || w.x > VIEW_W - 24) w.angle += Math.PI;
            } else {
                w.vx *= Math.pow(0.05, dt); w.vy *= Math.pow(0.05, dt); w.speed = Math.hypot(w.vx, w.vy);
            }
        }
        if (w.speed > 44) {
            for (let nIdx = game.npcs.length - 1; nIdx >= 0; nIdx--) {
                const n = game.npcs[nIdx];
                if (n.invincible) continue;
                if (Math.hypot(n.x - w.x, n.y - w.y) < 14) {
                    damageNPC(nIdx, w.spec.heavy ? 120 : 55, w === p.inWagon);
                    if (!w.spec.heavy) w.hp -= 12;
                }
            }
        }
        if (w.hp <= 0) {
            if (p.inWagon === w) { p.inWagon = null; hurtSeeker(28, 'CONVOY EXPLOSION'); }
            sfx.explosion(); game.shake = 8;
            spawnSparks(w.x, w.y, PAL.FUEL_GLOW, 22); spawnSparks(w.x, w.y, PAL.RED, 18);
            game.pickups.push({ x: w.x, y: w.y, kind: 'fuel_crate', val: 1 });
            game.wagons.splice(i, 1);
        }
    }
}
function updateNPCs(dt) {
    const p = game.p;
    for (let i = game.npcs.length - 1; i >= 0; i--) {
        const n = game.npcs[i];
        if (n.role === 'shackle') {
            n.x += 18 * dt;
            if (n.x > VIEW_W - 20) n.x = 20;
            if (Math.hypot(n.x - p.x, n.y - p.y) < 14 && Math.random() < 0.08) addFloat(p.x, p.y - 10, "CREEPED OUT (THE SHACKLE)", PAL.CYAN);
            continue;
        }
        if (n.role === 'contract_hunter') {
            if (game.activeContract && game.activeContract.hasItem && !n.hostile) {
                n.hostile = true;
                showBanner("CLIMAX AMBUSH! CONTRACT HUNTER ATTACKING FOR YOUR LOOT!", 3.5);
            } else if (!n.hostile) {
                const d = Math.hypot(p.x - n.x, p.y - n.y);
                if (d > 72) {
                    const ang = Math.atan2(p.y - n.y, p.x - n.x);
                    moveWithCollision(n, Math.cos(ang) * 42 * dt, Math.sin(ang) * 42 * dt, 5, false);
                }
                continue;
            }
        }
        if (n.role === 'bailiff' && !n.hostile) {
            const d = Math.hypot(p.x - n.x, p.y - n.y);
            if (d > 28) {
                const ang = Math.atan2(p.y - n.y, p.x - n.x);
                moveWithCollision(n, Math.cos(ang) * n.speed * dt, Math.sin(ang) * n.speed * dt, 5, false);
            }
            continue;
        }
        if (n.hostile && p.scornTimer <= 0) {
            const ang = Math.atan2(p.y - n.y, p.x - n.x);
            moveWithCollision(n, Math.cos(ang) * n.speed * dt, Math.sin(ang) * n.speed * dt, 5, false);
            const dist = Math.hypot(p.x - n.x, p.y - n.y);
            if (n.hasBolt) {
                n.shootCd = (n.shootCd || 1) - dt;
                if (dist < 130 && n.shootCd <= 0) {
                    n.shootCd = 1.35; sfx.bolt();
                    game.projectiles.push({ x: n.x, y: n.y, vx: Math.cos(ang) * 165, vy: Math.sin(ang) * 165, dmg: 12, fromPlayer: false, life: 0.9 });
                }
            }
            if (!p.inWagon && dist < 13) {
                if (n.role === 'bailiff' || (n.role === 'guard' && p.heat >= 250 && p.hp <= 22)) { remandToPrisonQuarry(); return; }
                hurtSeeker(n.role === 'wendigo' ? 14 : 10, n.name);
            }
        } else {
            n.wanderTimer -= dt;
            if (n.wanderTimer <= 0) { n.wanderTimer = 1.5 + Math.random() * 2.5; n.ang = Math.random() * Math.PI * 2; }
            if (n.role !== 'master' && n.role !== 'alaric' && n.role !== 'epitaph') {
                moveWithCollision(n, Math.cos(n.ang) * 16 * dt, Math.sin(n.ang) * 16 * dt, 5, false);
            }
        }
    }
}

function damageNPC(idx, dmg, fromPlayer) {
    const n = game.npcs[idx];
    n.hp -= dmg; sfx.slash(); spawnSparks(n.x, n.y, PAL.RED, 6);
    if (n.hp > 0) {
        if (fromPlayer && n.role !== 'wendigo') {
            n.hostile = true;
            if (n.role === 'guard' || n.role === 'bailiff' || n.role === 'scribe' || n.role === 'master') commitCrime(45, "ASSAULT", n.x, n.y);
        }
        return;
    }
    const scr = game.screens[game.gy][game.gx];
    scr.killsHere++;
    if (n.heat >= 550) { game.p.tallies += 85; sfx.tallyPickup(); showBanner(`CLAIMED TIER 5 GUILD BOUNTY ON ${n.name.toUpperCase()} (+85᛭)!`, 3.4); }
    else if (fromPlayer && (n.role === 'guard' || n.role === 'bailiff' || n.role === 'scribe' || n.role === 'master')) commitCrime(95, "HOMICIDE", n.x, n.y);

    if (game.p.isWendigoRebirth) {
        game.p.wendigoKills++;
        game.p.hp = Math.min(game.p.maxHp, game.p.hp + 25);
        if (game.p.wendigoKills >= 5) showBanner("EVOLVED INTO TACTICAL VAMPIRE PREDATOR!", 3.5);
    }
    game.pickups.push({ x: n.x, y: n.y, kind: 'tally', val: n.role === 'wendigo' ? 18 : 14 });
    game.npcs.splice(idx, 1);
    if (!scr.cascaded && scr.killsHere >= 6) triggerFractalCascade(game.gx, game.gy);
}
function hurtSeeker(dmg, sourceName) {
    const p = game.p;
    if (p.invuln > 0) return;
    const reduced = Math.max(3, dmg - p.stats.MELEE_DEF * 0.08);
    p.hp -= reduced;
    p.invuln = 0.75;
    game.shake = 4;
    sfx.hurt();
    evolveStat('TOUGHNESS', 0.65);

    const scr = game.screens[game.gy][game.gx];
    if (p.hp > 0 && p.hp < p.maxHp * 0.42 && !scr.settlement && p.huntsmanCooldownDays <= 0 && !p.isWendigoRebirth) {
        p.huntsmanCooldownDays = 3;
        game.npcs = game.npcs.filter(n => !n.hostile);
        p.hp = Math.max(5, Math.round(p.maxHp * 0.05));
        p.scornTimer = 35;
        p.hasOrb = true;
        spawnSparks(p.x, p.y, PAL.GOLD, 20);
        sfx.carveRune();
        showBanner("THE HUNTSMAN SLAUGHTERED YOUR FOES, BEAT YOU TO 5% HP & LEFT THE ORB (SCORN ACTIVE)!", 5.0);
        return;
    }

    if (p.hp <= 0) {
        if (p.heat >= 200 && scr.settlement) { remandToPrisonQuarry(); return; }
        if (!scr.settlement && (p.hunger < 65 || p.warmth < 65) && !p.isWendigoRebirth) {
            p.isWendigoRebirth = true; p.hp = p.maxHp; sfx.shiftSiren();
            showBanner("SPATIAL COLLAPSE! YOU ROSE AS A LESSER FERAL WENDIGO — FEED TO EVOLVE!", 5.0);
            return;
        }
        p.hp = Math.round(p.maxHp * 0.6);
        p.tallies = Math.max(0, p.tallies - 15);
        game.gx = 3; game.gy = 3; p.x = 104; p.y = 72;
        populateCurrentScreenEntities();
        showBanner("DRAGGED BACK TO OBSIDIAN CITADEL (-15᛭ RECOVERY FEE)", 3.8);
    }
}

function enterInterior(type) {
    game.mode = 'INTERIOR'; game.interiorType = type;
    game.p.x = 160; game.p.y = 156;
    sfx.tavernChime();
}

function updateInterior(dt) {
    const p = game.p;
    let mx = 0, my = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) mx -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) mx += 1;
    if (keys['ArrowUp'] || keys['KeyW']) my -= 1;
    if (keys['ArrowDown'] || keys['KeyS']) my += 1;

    p.x = Math.max(36, Math.min(VIEW_W - 36, p.x + mx * 76 * dt));
    p.y = Math.max(48, Math.min(VIEW_H - 12, p.y + my * 76 * dt));

    if (p.y >= VIEW_H - 14) {
        game.mode = 'OVERWORLD';
        p.x = game.interiorType === 'CITADEL_OCP' ? 214 : 104;
        p.y = 60;
        return;
    }

    if (pressed['KeyE'] || pressed['Enter'] || pressed['Space']) {
        if (game.interiorType === 'WEAVE_TAVERN' && p.y < 92) {
            game.metTavernKeepDay1 = true;
            p.hp = p.maxHp; p.hunger = 100; p.warmth = 100;
            sfx.tavernChime();
            game.dialog = {
                speaker: 'MARTA — MAX-RANK INNKEEPER OF THE WEAVE',
                lines: [
                    `"Welcome to The Weave pocket-dimension! Time stands still here, and you exit where you entered."`,
                    `"WHISPER: Check the Careers Board outside [E] for 5x Liaison Contracts, hijack Shadowfen Fuel Convoys at (3,4), or visit Gloomhaven (2,2) to train Focus!"`
                ],
                actions: [{ label: 'REST & WARM UP (FREE)', fn: () => { game.dialog = null; showBanner("RESTED AT THE WEAVE — CHECK BOARD OUTSIDE!", 3.0); } }]
            };
        } else if (game.interiorType === 'CITADEL_OCP' && p.y < 92) {
            game.dialog = {
                speaker: 'OCP CONTAINMENT TERMINAL // LEVEL 9',
                lines: [
                    `MEMO FROM DIR. J. NEDAF: "Do not pray to non-Euclidean artifacts. Lock them in a vault and file Form 12-B."`,
                    `GENERAL LEDGER TELEMETRY: ${game.epitaphDiscovered || game.blindSpotEntropy >= 85 ? '21 ANCHORS (ANOMALY #21 EPITAPH DETECTED!)' : '20 ACTIVE SETTLEMENTS ("A Score of Places")'}`
                ],
                actions: [{ label: 'LOG OUT', fn: () => { game.dialog = null; } }]
            };
        }
    }
}
function updatePrisonQuarry(dt) {
    const p = game.p;
    game.quarryHoursLeft = Math.max(0, game.quarryHoursLeft - dt * 0.25);

    let mx = 0, my = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) mx -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) mx += 1;
    if (keys['ArrowUp'] || keys['KeyW']) my -= 1;
    if (keys['ArrowDown'] || keys['KeyS']) my += 1;
    p.x = Math.max(24, Math.min(VIEW_W - 24, p.x + mx * 72 * dt));
    p.y = Math.max(32, Math.min(VIEW_H - 20, p.y + my * 72 * dt));

    for (const w of game.quarryWardens) {
        w.y += w.vy * dt;
        if (w.y < 42 || w.y > 158) w.vy *= -1;
        const dx = p.x - w.x, dy = p.y - w.y;
        if (p.x > 205 && Math.hypot(dx, dy) < 52 && Math.abs(dy) < 22) {
            p.x = 64; p.y = 136; game.quarryHoursLeft += 2; sfx.hurt();
            showBanner("SPOTTED IN WARDEN VISION CONE! +2H ADDED!", 2.5);
        }
    }
    if (game.quarryHoursLeft <= 0) { releaseFromQuarry(true); return; }

    if (pressed['KeyE'] || pressed['Enter'] || pressed['Space']) {
        for (let i = game.quarryRocks.length - 1; i >= 0; i--) {
            const rk = game.quarryRocks[i];
            if (Math.hypot(p.x - rk.x, p.y - rk.y) < 22) {
                if (game.quarryFatigue >= 0.70) { showBanner("FATIGUE THRESHOLD (70%)! REST ON STRAW COT FIRST!", 2.5); return; }
                sfx.slash(); rk.hits--;
                game.quarryFatigue = +(game.quarryFatigue + 0.14).toFixed(2);
                game.quarryHoursLeft = Math.max(0, game.quarryHoursLeft - 0.5);
                evolveStat('TOUGHNESS', 1.2);
                spawnSparks(rk.x, rk.y, PAL.BASALT_LT, 7);
                if (rk.hits <= 0) { game.quarryHoursLeft = Math.max(0, game.quarryHoursLeft - 2.0); addFloat(rk.x, rk.y - 10, "-2.5H SENTENCE & +TOUGHNESS!", PAL.CYAN); rk.hits = 4; }
                else addFloat(rk.x, rk.y - 8, "-0.5H", PAL.AMBER);
                return;
            }
        }
        if (Math.hypot(p.x - 48, p.y - 152) < 26) {
            game.dialog = {
                speaker: 'PRISONER STRAW COT (SIDEREAL QUARRY)',
                lines: [`Remaining Penal Sentence: ${game.quarryHoursLeft.toFixed(1)} Sidereal Hours | Fatigue: ${Math.round(game.quarryFatigue * 100)}%`],
                actions: [
                    { label: 'SERVE SENTENCE (Advance Sidereal Days & Clear Warrant)', fn: () => { game.dialog = null; game.objectiveDaysSkipped += Math.ceil(game.quarryHoursLeft / 8); releaseFromQuarry(true); } },
                    { label: 'JUST SLEEP (Recover 0% Fatigue & Keep Escape Open)', fn: () => { game.quarryFatigue = 0; p.hp = p.maxHp; game.dialog = null; showBanner("FATIGUE CLEARED — READY TO MINE OR LOCKPICK!", 2.4); } }
                ]
            };
            return;
        }
        if (p.x > 274 && Math.abs(p.y - 96) < 26) {
            const score = p.stats.STEALTH + p.stats.LORE + Math.random() * 45;
            if (score >= 55) { sfx.hijack(); releaseFromQuarry(false); }
            else { evolveStat('STEALTH', 2.0); game.quarryHoursLeft += 1.5; sfx.hurt(); showBanner("LOCKPICK SLIPPED (+2 STEALTH, +1.5H)! TRY AGAIN!", 2.6); }
        }
    }
}

function releaseFromQuarry(pardoned) {
    game.mode = 'OVERWORLD'; game.gx = 3; game.gy = 0;
    game.p.x = 160; game.p.y = 84;
    if (pardoned) {
        game.p.heat = 0; game.p.heatCheckpoint = 0;
        showBanner("SENTENCE SERVED: RELEASED AT WORLD'S END GATE (WARRANT CLEARED)!", 3.8);
    } else showBanner("JAILBREAK! ESCAPED QUARRY AS AN UNPARDONED FUGITIVE!", 3.8);
    populateCurrentScreenEntities();
}
// ============================================================================
// COLLISION, PROJECTILES & SCREEN EDGE HELPERS
// ============================================================================
function dirVec(d) {
    if (d === 'up') return [0, -1];
    if (d === 'down') return [0, 1];
    if (d === 'left') return [-1, 0];
    return [1, 0];
}

function isTileBlocked(t, isWagon) {
    if (t === T.ILLUSION_WALL) return false;
    if (isWagon && t === T.FENCE) return false;
    return (
        t === T.TREE || t === T.BASALT_WALL || t === T.CITADEL_WALL ||
        t === T.WATER || t === T.ANCHOR_STONE || t === T.FENCE || t === T.POSTER_WALL
    );
}

function moveWithCollision(ent, dx, dy, r, isWagon) {
    const scr = game.screens[game.gy][game.gx];
    const check = (nx, ny) => {
        const pts = [[nx - r, ny - r], [nx + r, ny - r], [nx - r, ny + r], [nx + r, ny + r]];
        for (const [px, py] of pts) {
            const c = Math.floor(px / TILE), ro = Math.floor(py / TILE);
            if (ro < 0 || c < 0 || ro >= SCR_ROWS || c >= SCR_COLS) continue;
            const t = scr.tiles[ro][c];
            if (isWagon && t === T.FENCE) {
                scr.tiles[ro][c] = T.GROUND;
                spawnSparks(px, py, PAL.DIRT, 4);
                continue;
            }
            if (isTileBlocked(t, isWagon)) return true;
        }
        return false;
    };
    if (!check(ent.x + dx, ent.y)) ent.x += dx;
    if (!check(ent.x, ent.y + dy)) ent.y += dy;
}

function checkScreenEdgeTransition(p) {
    let toGx = game.gx, toGy = game.gy;
    if (p.x < 6 && game.gx > 0) { toGx--; p.x = VIEW_W - 14; }
    else if (p.x > VIEW_W - 6 && game.gx < GRID_W - 1) { toGx++; p.x = 14; }
    else if (p.y < 6 && game.gy > 0) { toGy--; p.y = VIEW_H - 14; }
    else if (p.y > VIEW_H - 6 && game.gy < GRID_H - 1) { toGy++; p.y = 14; }
    if (toGx !== game.gx || toGy !== game.gy) {
        game.scrollAnim = { fromGx: game.gx, fromGy: game.gy, toGx, toGy, t: 0 };
        return true;
    }
    return false;
}

function updateProjectilesAndBombs(dt) {
    for (let i = game.projectiles.length - 1; i >= 0; i--) {
        const pr = game.projectiles[i];
        pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
        const c = Math.floor(pr.x / TILE), r = Math.floor(pr.y / TILE);
        const scr = game.screens[game.gy][game.gx];
        if (r < 0 || c < 0 || r >= SCR_ROWS || c >= SCR_COLS || isTileBlocked(scr.tiles[r][c], false) || pr.life <= 0) {
            game.projectiles.splice(i, 1);
            continue;
        }
        if (pr.fromPlayer) {
            let hit = false;
            for (let nIdx = game.npcs.length - 1; nIdx >= 0; nIdx--) {
                const n = game.npcs[nIdx];
                if (!n.invincible && Math.hypot(n.x - pr.x, n.y - pr.y) < 12) { damageNPC(nIdx, pr.dmg, true); hit = true; break; }
            }
            if (hit) game.projectiles.splice(i, 1);
        } else if (Math.hypot(game.p.x - pr.x, game.p.y - pr.y) < 11) {
            if (game.p.inWagon) game.p.inWagon.hp -= pr.dmg;
            else hurtSeeker(pr.dmg, 'OCP Bolt');
            game.projectiles.splice(i, 1);
        }
    }

    for (let i = game.bombs.length - 1; i >= 0; i--) {
        const b = game.bombs[i];
        b.timer -= dt;
        if (b.timer <= 0) {
            sfx.explosion(); game.shake = 7;
            spawnSparks(b.x, b.y, PAL.FUEL_GLOW, 18); spawnSparks(b.x, b.y, PAL.GOLD, 14);
            for (let nIdx = game.npcs.length - 1; nIdx >= 0; nIdx--) {
                if (!game.npcs[nIdx].invincible && Math.hypot(game.npcs[nIdx].x - b.x, game.npcs[nIdx].y - b.y) < 38) damageNPC(nIdx, 75, true);
            }
            for (const w of game.wagons) {
                if (w.gx === game.gx && w.gy === game.gy && Math.hypot(w.x - b.x, w.y - b.y) < 38) w.hp -= 85;
            }
            game.bombs.splice(i, 1);
        }
    }
}

function updatePickupsAndParticles(dt) {
    const p = game.p;
    for (let i = game.pickups.length - 1; i >= 0; i--) {
        const pk = game.pickups[i];
        if (Math.hypot(pk.x - p.x, pk.y - p.y) < 15) {
            sfx.tallyPickup();
            if (pk.kind === 'tally') { p.tallies += pk.val; addFloat(pk.x, pk.y - 8, `+${pk.val}᛭ TALLY`, PAL.AMBER); }
            else if (pk.kind === 'dune_relic') {
                p.tallies += pk.val; p.dossiers++; game.blindSpotEntropy = Math.min(100, game.blindSpotEntropy + 20);
                addFloat(pk.x, pk.y - 8, `EPOCH DUNE RELIC (+${pk.val}᛭ & DOSSIER)!`, PAL.CYAN);
            } else if (pk.kind === 'fuel_crate') { p.fuelCrates += 1; addFloat(pk.x, pk.y - 8, `+1 BARRIER FUEL CRATE`, PAL.FUEL_GLOW); }
            else if (pk.kind === 'contract_item' && game.activeContract) {
                game.activeContract.hasItem = true; addFloat(pk.x, pk.y - 10, `GOT ${pk.label}! RETURN TO BOARD!`, PAL.GOLD);
            }
            game.pickups.splice(i, 1);
        }
    }
    for (let i = game.particles.length - 1; i >= 0; i--) {
        const pt = game.particles[i];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
        if (pt.life <= 0) game.particles.splice(i, 1);
    }
    for (let i = game.floats.length - 1; i >= 0; i--) {
        game.floats[i].y -= 16 * dt; game.floats[i].life -= dt;
        if (game.floats[i].life <= 0) game.floats.splice(i, 1);
    }
}

function spawnSparks(x, y, col, count = 8) {
    for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, s = 25 + Math.random() * 70;
        game.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, col, life: 0.35 + Math.random() * 0.25 });
    }
}