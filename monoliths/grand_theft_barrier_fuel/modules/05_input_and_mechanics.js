// ============================================================================
// KEYBOARD & TOUCH INPUT
// ============================================================================
const keys = {};
const pressed = {};

function onKey(code, isDown) {
    if (isDown && !keys[code]) pressed[code] = true;
    keys[code] = isDown;
    if (isDown) sfx.init();
}

window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
    }
    onKey(e.code, true);
});
window.addEventListener('keyup', (e) => onKey(e.code, false));

document.querySelectorAll('[data-key]').forEach(btn => {
    const code = btn.getAttribute('data-key');
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); onKey(code, true); }, { passive: false });
    btn.addEventListener('touchend', (e) => { e.preventDefault(); onKey(code, false); }, { passive: false });
    btn.addEventListener('mousedown', () => onKey(code, true));
    btn.addEventListener('mouseup', () => onKey(code, false));
});

document.getElementById('btnLog').addEventListener('click', () => { sfx.init(); toggleLogBook(); });
document.getElementById('btnFocus').addEventListener('click', () => { sfx.init(); toggleFocusMode(); });
document.getElementById('btnWeapon').addEventListener('click', () => { sfx.init(); cycleWeapon(); });
document.getElementById('btnOutfit').addEventListener('click', () => { sfx.init(); attemptOutfitChange(); });
document.getElementById('btnAudio').addEventListener('click', (e) => {
    sfx.init();
    sfx.enabled = !sfx.enabled;
    e.currentTarget.classList.toggle('on', sfx.enabled);
    e.currentTarget.textContent = sfx.enabled ? '♪ AUDIO [M]' : '♪ MUTE [M]';
});
document.getElementById('btnHelp').addEventListener('click', () => {
    document.getElementById('guideModal').classList.toggle('hidden');
});
document.getElementById('btnCloseGuide').addEventListener('click', () => {
    document.getElementById('guideModal').classList.add('hidden');
});

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

canvas.addEventListener('click', (e) => {
    sfx.init();
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * W;
    const cy = ((e.clientY - rect.top) / rect.height) * H;
    if (game.mode === 'TITLE') { startNewCampaign(); return; }
    if (game.dialog) { handleDialogClick(cx, cy); return; }
    if (game.logOpen) { handleLogClick(cx, cy); }
});

// ============================================================================
// CORE MECHANICS: POSTERS, SUNSET AUDIT, OUTFIT, FOCUS, RUNES, SHIFT, QUARRY
// ============================================================================
function showBanner(msg, dur = 3.0) { game.banner = msg; game.bannerTimer = dur; }
function addFloat(x, y, txt, col = PAL.AMBER) { game.floats.push({ x, y, txt, col, life: 1.25 }); }
function evolveStat(key, amount) {
    const cur = game.p.stats[key];
    if (cur < 200) game.p.stats[key] = Math.min(200, +(cur + amount).toFixed(2));
}
function toggleLogBook() {
    if (game.mode === 'TITLE') return;
    game.logOpen = !game.logOpen;
    sfx.tone(420, 0.06, 'triangle', 0.06);
}
function toggleFocusMode() {
    game.p.focusActive = !game.p.focusActive;
    document.getElementById('btnFocus').classList.toggle('on', game.p.focusActive);
    if (game.p.focusActive) sfx.focusPulse();
}
function cycleWeapon() {
    for (let i = 1; i <= WEAPONS.length; i++) {
        const idx = (game.p.weaponIdx + i) % WEAPONS.length;
        if (idx === 0 || WEAPONS[idx].unlocked) {
            game.p.weaponIdx = idx;
            showBanner(`EQUIPPED: ${WEAPONS[idx].name}`, 1.6);
            sfx.tone(520, 0.05, 'square', 0.05);
            return;
        }
    }
}

function commitCrime(heatGain, reason, x, y) {
    const p = game.p;
    const prevHeat = p.heat;
    p.heat = Math.min(600, p.heat + heatGain);
    p.heatCheckpoint = Math.max(p.heatCheckpoint, p.heat);
    p.storyDensity = Math.min(200, p.storyDensity + Math.ceil(heatGain * 0.08));
    addFloat(x, y - 10, `+${heatGain} HEAT (${reason})`, PAL.RED);

    const scr = game.screens[game.gy][game.gx];
    const posterSlots = [{ r: 2, c: 5 }, { r: 2, c: 14 }, { r: 8, c: 4 }, { r: 8, c: 15 }];
    for (const slot of posterSlots) {
        if (scr.posters.length < Math.min(4, Math.ceil(p.heat / 40))) {
            if (!scr.posters.some(po => po.r === slot.r && po.c === slot.c)) scr.posters.push({ r: slot.r, c: slot.c });
        }
    }
    for (const n of game.npcs) {
        if (n.role === 'guard') n.hostile = true;
        if (n.role === 'bailiff') { n.hostile = true; showBanner("PROBATION VIOLATED! BAILIFFS REMANDING TO QUARRY!", 3.2); }
    }
    if (prevHeat < 400 && p.heat >= 400) showBanner("400+ INFAMY! POSTER TEAR-DOWNS NO LONGER WORK!", 3.5);
    else if (prevHeat < 550 && p.heat >= 550) showBanner("550+ HEAT: OPEN GUILD BOUNTY ON YOUR HEAD!", 3.5);
}

function runSunsetScribeAudit() {
    const p = game.p;
    if (p.heatCheckpoint <= 0 && p.heat <= 0) return;
    const scr = game.screens[game.gy][game.gx];
    const count = scr.posters.length;
    if (p.heat < p.heatCheckpoint) {
        if (count === 0) {
            p.heat = p.heatCheckpoint;
            scr.posters = [{ r: 2, c: 5 }, { r: 2, c: 14 }, { r: 8, c: 4 }];
            showBanner("SUNSET AUDIT: 0 POSTERS LEFT! SCRIBE RE-POSTED FULL HEAT!", 3.8);
        } else {
            p.heatCheckpoint = p.heat;
            showBanner(`SUNSET AUDIT: ${count} POSTER LEFT — QUOTA RATCHETED DOWN TO ${p.heat}!`, 3.8);
        }
    }
}
function attemptOutfitChange() {
    const p = game.p;
    if (!p.outfitConcessionAvail) { showBanner("1x OUTFIT CONCESSION ALREADY USED THIS CAMPAIGN!", 2.5); return; }
    if (p.heat <= 0) { showBanner("NO ACTIVE HEAT — SAVE YOUR 1x OUTFIT CHANGE!", 2.4); return; }
    for (const n of game.npcs) {
        if ((n.role === 'guard' || n.role === 'bailiff') && Math.hypot(n.x - p.x, n.y - p.y) < 95) {
            showBanner("CANNOT CHANGE OUTFIT IN GUARD SIGHT!", 2.4);
            return;
        }
    }
    p.outfitConcessionAvail = false;
    p.usingAltOutfit = true;
    p.heat = 0;
    p.heatCheckpoint = 0;
    game.screens[game.gy][game.gx].posters = [];
    for (const n of game.npcs) {
        if (n.role === 'guard' || n.role === 'bailiff') n.hostile = false;
    }
    sfx.tavernChime();
    showBanner("1x OUTFIT CONCESSION USED: HEAT & PURSUIT CLEARED!", 3.5);
}

function remandToPrisonQuarry() {
    const p = game.p;
    p.inWagon = null;
    p.hp = p.maxHp;
    game.mode = 'QUARRY';
    game.quarryHoursLeft = 10 + Math.floor(p.heat / 50) * 2;
    game.quarryFatigue = 0;
    game.p.x = 64; game.p.y = 136;
    game.quarryRocks = [
        { x: 96, y: 76, hits: 4 }, { x: 148, y: 84, hits: 4 },
        { x: 196, y: 76, hits: 4 }, { x: 132, y: 142, hits: 4 }
    ];
    game.quarryWardens = [
        { x: 224, y: 64, vy: 36, dirAngle: Math.PI },
        { x: 256, y: 144, vy: -36, dirAngle: Math.PI }
    ];
    sfx.hurt();
    showBanner(`REMANDED TO TERMINUS PRISON QUARRY (${game.quarryHoursLeft}H SENTENCE)`, 4.0);
}

function trigger14DayShift() {
    sfx.shiftSiren();
    game.mode = 'SHIFT_VOID';
    game.shiftVoidTimer = 2.6;
    const scr = game.screens[game.gy][game.gx];
    const onMountainOrDunes = (scr.region === 'mountain_ring' || scr.region === 'mountain_hidden' || scr.region === 'dunes');

    game.objectiveDaysSkipped += 7;
    if (game.day === 14) game.perceivedYear += 1;

    if (scr.region === 'dunes' || (game.gy === 0 && (game.gx === 1 || game.gx === 5))) {
        if (!game.mountainRotationWitnessed) {
            game.mountainRotationWitnessed = true;
            game.trueTimelineRevealed = true;
            game.p.dossiers++;
            game.blindSpotEntropy = Math.min(100, game.blindSpotEntropy + 35);
            showBanner("TRUTH WITNESSED: THE MOUNTAIN RING ROTATES IN THE 7-DAY VOID!", 5.0);
        }
    } else if (onMountainOrDunes && !game.trueTimelineRevealed) {
        game.trueTimelineRevealed = true;
        game.p.dossiers++;
        game.blindSpotEntropy = Math.min(100, game.blindSpotEntropy + 25);
        showBanner("7 OBJECTIVE DAYS PASSED IN THE WHITE VOID (6,000-YR GAP REVEALED!)", 4.8);
    }

    for (const s of SETTLEMENTS) {
        if (s.id !== 'aethel' && !s.hidden && s.id !== 'aegis') s.fuelLevel = Math.max(0, s.fuelLevel - 18);
    }
    buildAllScreens(true);
    for (const k in game.p.stats) {
        if (game.p.stats[k] > 185) game.p.stats[k] = Math.max(185, +(game.p.stats[k] - 1.5).toFixed(2));
    }
    spawnWorldConvoyWagons();
}

function triggerFractalCascade(epicenterGx, epicenterGy) {
    sfx.explosion();
    game.shake = 10;
    let affected = 0;
    for (let gy = 1; gy < GRID_H - 1; gy++) {
        for (let gx = 1; gx < GRID_W - 1; gx++) {
            const dist = Math.abs(gx - epicenterGx) + Math.abs(gy - epicenterGy);
            if (dist <= 2 && Math.random() < 0.72) {
                const sc = game.screens[gy][gx];
                sc.cascaded = true;
                affected++;
                if (!sc.settlement) {
                    for (let r = 2; r < SCR_ROWS - 2; r++) {
                        for (let c = 2; c < SCR_COLS - 2; c++) {
                            if (sc.tiles[r][c] === T.GROUND && Math.random() < 0.16) sc.tiles[r][c] = T.FRACTAL_SHARD;
                        }
                    }
                }
            }
        }
    }
    const alivePool = game.dossier.filter(d => d.status === 'ALIVE' && d.id !== 'nedaf' && d.id !== 'alaric');
    if (alivePool.length > 0) {
        const victim = alivePool[Math.floor(Math.random() * alivePool.length)];
        victim.status = 'LOST';
    }
    game.blindSpotEntropy = Math.min(100, game.blindSpotEntropy + 15);
    showBanner(`FRACTAL CASCADE ERUPTED (${affected} SECTORS SHATTERED — ACTORS LOST!)`, 4.5);
}

function carveFleshRune(siteIdx) {
    const p = game.p;
    const curTier = p.fleshRunes[siteIdx];
    if (curTier >= 8) { showBanner("BODY SITE ALREADY AT TIER VIII!", 2.0); return; }
    const cost = 25 + curTier * 20;
    if (p.tallies < cost) { showBanner(`NEED ${cost} RÚNAKEFLI TALLIES TO CARVE TIER ${curTier + 1}!`, 2.4); return; }
    p.tallies -= cost;
    p.fleshRunes[siteIdx]++;
    const avgStat = Object.values(p.stats).reduce((a, b) => a + b, 0) / 10;
    const purity = Math.round((avgStat / 150) * 100);
    p.preservedBonus += Math.max(2, Math.round(purity * 0.08));
    p.maxHp += 10; p.hp = p.maxHp;
    p.foundationFireTimer = 120;
    p.storyDensity = Math.min(200, p.storyDensity + 16);
    sfx.carveRune();
    showBanner(`CARVED ${BODY_SITES[siteIdx]} TIER ${p.fleshRunes[siteIdx]}! 120s FOUNDATION FIRE (+200%)!`, 4.2);
}
function openSettlementBoardDialog(settlement) {
    const p = game.p;
    const actions = [];

    actions.push({
        label: `[5x LIAISON CONTRACT] Recover ${settlement.house.split(' ')[1]} Reagent (+65᛭)`,
        fn: () => {
            const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1]];
            let tgx = 2, tgy = 2;
            for (const [dx, dy] of dirs) {
                const nx = Math.max(1, Math.min(5, game.gx + dx));
                const ny = Math.max(1, Math.min(5, game.gy + dy));
                if (!getSettlementAt(nx, ny)) { tgx = nx; tgy = ny; break; }
            }
            game.activeContract = {
                title: `${settlement.name} Reagent Run`,
                giver: settlement.ruler,
                originId: settlement.id,
                originGx: game.gx, originGy: game.gy,
                targetGx: tgx, targetGy: tgy,
                itemName: `${settlement.house.split(' ')[1]} Catalyst Crate`,
                hasItem: false,
                rewardTallies: 65,
                statKey: settlement.masterStat,
                desc: `Head to Sector (${tgx},${tgy}), use Focus [F] to claim the crate, and beware stalking Contract Hunters on the return!`
            };
            game.dialog = null;
            showBanner(`CONTRACT LOGGED: SECTOR (${tgx},${tgy}) — WATCH FOR RIVALS!`, 3.5);
        }
    });

    actions.push({
        label: `[GUILD MYSTERY] Audit Split-Tally Anomaly (+1 Fact Dossier)`,
        fn: () => {
            game.activeContract = {
                title: `Hidden Bad Deal: Chancery Audit`,
                giver: 'Adventurers Guild',
                originId: settlement.id,
                originGx: game.gx, originGy: game.gy,
                targetGx: 4, targetGy: 4,
                itemName: 'Forged Rúnakefli Stock-Shard',
                hasItem: false,
                isHiddenTrap: true,
                rewardTallies: 50,
                statKey: 'LORE',
                desc: `Investigate Sector (4,4). Patron hid a political setup—recovering the shard mints a 5-Property Fact Dossier!`
            };
            game.dialog = null;
            showBanner("ACCEPTED GUILD CONTRACT — CHECK LOG [TAB]!", 3.0);
        }
    });

    actions.push({
        label: `[LOYALTY TEST] Suicidal Cull for ${settlement.ruler.split(' ')[0]} (+5᛭ & HOUSE FAVOR)`,
        fn: () => {
            game.activeContract = {
                title: `Blatant Bad Deal: ${settlement.house} Trial`,
                giver: settlement.ruler,
                originId: settlement.id,
                originGx: game.gx, originGy: game.gy,
                targetGx: 2, targetGy: 5,
                itemName: 'Blood-Stained Signet',
                hasItem: false,
                isLoyaltyTest: true,
                rewardTallies: 5,
                statKey: 'POISE',
                desc: `Insulting 5᛭ pay in lethal Sector (2,5), but earns direct Noble House Leader Favor!`
            };
            game.dialog = null;
            showBanner("LOYALTY TEST ACCEPTED: EARN HOUSE LEADER FAVOR!", 3.2);
        }
    });

    if (game.activeContract && game.activeContract.hasItem) {
        actions.push({
            label: `★ TURN IN COMPLETED CONTRACT (${game.activeContract.itemName})`,
            fn: () => {
                const c = game.activeContract;
                p.tallies += c.rewardTallies;
                evolveStat(c.statKey || 'LORE', 14);
                if (c.isHiddenTrap) { p.dossiers++; game.blindSpotEntropy = Math.min(100, game.blindSpotEntropy + 18); }
                if (c.isLoyaltyTest) p.houseFavor[c.originId] = (p.houseFavor[c.originId] || 0) + 1;
                game.completedContracts++;
                game.activeContract = null;
                sfx.tallyPickup();
                game.dialog = null;
                showBanner(`5x PROFICIENCY EARNED! +${c.rewardTallies}᛭ & ${c.statKey} SURGED!`, 3.6);
            }
        });
    }

    if (p.fuelCrates > 0) {
        actions.push({
            label: `⚡ INFUSE 1 BARRIER FUEL CRATE INTO ANCHOR-STONE (+45᛭ & +Favor)`,
            fn: () => {
                p.fuelCrates--;
                settlement.fuelLevel = Math.min(100, settlement.fuelLevel + 35);
                p.tallies += 45;
                p.houseFavor[settlement.id] = (p.houseFavor[settlement.id] || 0) + 1;
                sfx.tavernChime();
                game.dialog = null;
                showBanner(`${settlement.name} ANCHOR REFUELLED (${settlement.fuelLevel}%)!`, 3.0);
            }
        });
    }

    actions.push({ label: 'LEAVE BOARD', fn: () => { game.dialog = null; } });
    const poemSample = POEMS[(game.gx + game.gy + game.day) % POEMS.length];
    game.dialog = {
        speaker: `${settlement.name} CAREERS & GUILD BOARD`,
        lines: [
            `${settlement.house} | Anchor Fuel: ${settlement.fuelLevel}% | Monopoly: ${settlement.monopoly}`,
            `Folklore Notice: ${poemSample}`
        ],
        actions
    };
}
function openNPCInteraction(n) {
    const p = game.p;
    sfx.tone(440, 0.05, 'triangle', 0.05);

    if (n.role === 'master') {
        const s = n.settlement;
        const stat = s.masterStat;
        const curVal = Math.floor(p.stats[stat]);
        const actions = [];

        if (curVal < 150) {
            actions.push({
                label: `TRAIN ${stat} (${curVal}/150 True Master Cap) — 25᛭`,
                fn: () => {
                    if (p.tallies < 25) showBanner("NEED 25 RÚNAKEFLI TALLIES TO TRAIN!", 2.2);
                    else {
                        p.tallies -= 25;
                        p.stats[stat] = Math.min(150, +(p.stats[stat] + 12).toFixed(1));
                        sfx.tallyPickup();
                        showBanner(`${s.ruler} TRAINED ${stat} TO ${Math.floor(p.stats[stat])}/200!`, 2.8);
                    }
                    game.dialog = null;
                }
            });
        } else {
            actions.push({ label: `${stat} AT 150/200 TRUE MASTER CAP (151-200 Requires Field Crucible!)`, fn: () => { game.dialog = null; } });
        }

        if (s.id === 'aethel' && !WEAPONS[2].unlocked) {
            actions.push({
                label: `ISSUE OCP COMPLIANCE BOLT-CASTER (Form 12-B — 40᛭)`,
                fn: () => {
                    if (p.tallies >= 40) { p.tallies -= 40; WEAPONS[2].unlocked = true; p.weaponIdx = 2; sfx.bolt(); showBanner("ACQUIRED JESS NEDAF'S COMPLIANCE BOLT-CASTER!", 3.5); }
                    else showBanner("INSUFFICIENT TALLIES (NEED 40᛭) — SUBMIT FORM 12-B!", 2.4);
                    game.dialog = null;
                }
            });
        }
        if ((s.id === 'grim' || s.id === 'aegis') && !WEAPONS[1].unlocked) {
            actions.push({
                label: s.id === 'aegis' ? `DRAW KORVAN'S GREAT-CLEAVER FROM FORGOTTEN ARMORY (50᛭)` : `FORGE GRIMSBY HEAVY CLEAVER (35᛭)`,
                fn: () => {
                    const cost = s.id === 'aegis' ? 50 : 35;
                    if (p.tallies >= cost) { p.tallies -= cost; WEAPONS[1].unlocked = true; p.weaponIdx = 1; sfx.slash(); showBanner("HEAVY CLEAVER UNLOCKED! PRESS [Q] TO CYCLE!", 3.2); }
                    else showBanner(`NEED ${cost}᛭!`, 2.0);
                    game.dialog = null;
                }
            });
        }
        if (s.id === 'crow' && (p.fuelCrates > 0 || p.dossiers > 0)) {
            actions.push({
                label: `FENCE STOLEN FUEL CRATES / DOSSIERS TO WHISPER GUILD (+70᛭ ea)`,
                fn: () => {
                    const sold = p.fuelCrates;
                    if (sold > 0) { p.fuelCrates = 0; p.tallies += sold * 70; sfx.tallyPickup(); showBanner(`SOLD ${sold} STOLEN BARRIER FUEL CRATES TO CORVUS CROW!`, 3.2); }
                    else { p.tallies += 40; showBanner("CORVUS BOUGHT YOUR INTEL COPY (+40᛭)!", 2.6); }
                    game.dialog = null;
                }
            });
        }
        if (s.id === 'terminus') {
            actions.push({
                label: `⚔ JOIN 300 ELITE GUARDIANS FORTRESS SIEGE WAVE (+90᛭ & GLIMPSE KORVAN!)`,
                fn: () => {
                    game.dialog = null;
                    for (let w = 0; w < 4; w++) {
                        game.npcs.push({ id: 'siege_wendigo_' + w, name: 'Mountain Breach Wendigo', role: 'wendigo', sprite: 'wendigo', x: 60 + w * 55, y: 150, hp: 80, maxHp: 80, speed: 68, hostile: true, ang: 0, wanderTimer: 1 });
                    }
                    p.tallies += 90; game.trueTimelineRevealed = true;
                    showBanner("WORLD'S END SIEGE! BEHOLD A GLIMPSE OF KORVAN THE PALE SOVEREIGN!", 4.5);
                }
            });
        }

        actions.push({ label: 'DEPART', fn: () => { game.dialog = null; } });
        const quote = s.id === 'aethel'
            ? `"Stop calling my Bolt-Caster a relic. Submit Form 12-B and keep reality stable—I have a Door to find."`
            : `"${s.loreNote}"`;
        game.dialog = {
            speaker: `${s.ruler} — ${s.name}`,
            lines: [quote, `True Master Discipline: ${stat} (Cap 150/200) | Favor: ${p.houseFavor[s.id] || 0}`],
            actions
        };
    }
    else if (n.role === 'alaric') {
        game.dialog = {
            speaker: 'KING ALARIC I (HOUSE AETHEL)',
            lines: [
                `"The Obsidian Citadel never moves. Weekly Barrier Fuel keeps the 19 Houses obedient."`,
                `(Focus [F] reveals a faint crimson pulse beneath the floor: a starved Vampire Lord bled for Royal Spiced Wine!)`
            ],
            actions: [{ label: 'BOW & WITHDRAW', fn: () => { game.dialog = null; } }]
        };
    } else if (n.role === 'gang') {
        const actions = [];
        if (p.fuelCrates > 0) {
            actions.push({
                label: `SELL 1 HIJACKED BARRIER FUEL CRATE (+60᛭ + 2 Pre-Fuel Bombs)`,
                fn: () => { p.fuelCrates--; p.tallies += 60; p.charges += 2; sfx.tallyPickup(); game.dialog = null; showBanner("SOLD FUEL CRATE TO SCARCITY GANG (+60᛭ & +2 BOMBS)!", 3.0); }
            });
        }
        actions.push({
            label: `BUY DISTORTED SHIFT RUMOR (10᛭) OR 100% TRUTH (100᛭ — 10x Rule!)`,
            fn: () => {
                if (p.tallies >= 100) { p.tallies -= 100; game.blindSpotEntropy = Math.min(100, game.blindSpotEntropy + 35); showBanner("100% TRUTH BOUGHT: HIDDEN SETTLEMENT #21 LIES AT SECTOR (5,0)!", 4.2); }
                else if (p.tallies >= 10) { p.tallies -= 10; showBanner("DISTORTED RUMOR: 'THE MOUNTAINS NEVER MOVE...'", 3.0); }
                game.dialog = null;
            }
        });
        actions.push({ label: 'LEAVE', fn: () => { game.dialog = null; } });
        game.dialog = {
            speaker: n.name.toUpperCase(),
            lines: [
                `"Houses hoard Significant Intel. We tax the muddy roads! Bring us hijacked Convoy Fuel Crates!"`,
                n.heat >= 550 ? `⚠ OPEN TIER 5 GUILD BOUNTY ON THIS ACTOR (${n.heat} HEAT)! SLAY FOR +85᛭!` : `Actor Heat: ${n.heat}`
            ],
            actions
        };
    } else if (n.role === 'carver') {
        game.dialog = {
            speaker: 'SCRIBE VAEL (THE FLAYED QUILL)',
            lines: [
                `"Flesh is the truest ledger! Open your Log Book [TAB -> RUNES] anytime at an Altar or here to carve Elder Futhark tiers!"`,
                `"Remember Terminus Doctrine: Ascending early grants 120s Foundation Fire, yet high Purity comes from high Mastery!"`
            ],
            actions: [
                { label: 'OPEN RUNE CARVING LEDGER [TAB]', fn: () => { game.dialog = null; game.logOpen = true; game.logTab = 3; } },
                { label: 'STEP BACK', fn: () => { game.dialog = null; } }
            ]
        };
    } else if (n.role === 'epitaph') {
        game.epitaphDiscovered = true; game.founderBetrayalRevealed = true; game.trueTimelineRevealed = true; game.blindSpotEntropy = 100;
        sfx.tavernChime();
        game.dialog = {
            speaker: 'ARCHIVIST SOREN — HIDDEN SETTLEMENT #21: EPITAPH',
            lines: [
                `"You pierced our Lost Illusion Runes! Surface ledgers count 20 anchors—we are the 21st, descendants of Korvan’s vanguard."`,
                `"18,000 objective years ago—not 12,000—the 19 Founders stabbed Korvan in the back mid-ritual. Take this Founder Betrayal Genealogy!"`
            ],
            actions: [{ label: 'CLAIM FOUNDER BETRAYAL DOSSIER (+120᛭ & +25 LORE)', fn: () => { p.tallies += 120; p.dossiers += 2; evolveStat('LORE', 25); game.dialog = null; showBanner("PRIMAL MYSTERY UNCOVERED: 18,000 TRUE YEARS & FOUNDER BETRAYAL!", 4.8); } }]
        };
    } else if (n.role === 'lost') {
        if (n.dossierRef) n.dossierRef.status = 'ALIVE';
        p.tallies += 55; evolveStat('SURVIVAL', 10); sfx.tallyPickup();
        game.npcs = game.npcs.filter(x => x !== n);
        showBanner(`RESCUED LOST ACTOR (${n.name}) IN DEEP WILDERNESS! +55᛭!`, 3.8);
    } else if (n.role === 'scribe') {
        game.dialog = {
            speaker: 'CHANCERY HOUSE SCRIBE',
            lines: [
                `"At Sunset (45s mark), I audit every Wanted Poster board."`,
                `"Rip all posters to 0 and I flag vandalism & re-post your full Heat! Leave 1+ fewer than before and I log the lower count!"`
            ],
            actions: [{ label: 'UNDERSTOOD', fn: () => { game.dialog = null; } }]
        };
    }
}