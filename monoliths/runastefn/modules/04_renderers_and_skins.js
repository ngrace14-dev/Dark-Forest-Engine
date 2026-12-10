// =========================================================================
// STAGE 1 (50% -> 75%): HARDENED UI RENDERERS, TELEMETRY & MOVE COMMITMENT
// =========================================================================
function setStatusToast(message, tone = 'neutral') {
    const toast = getEl('statusToast');
    const stavePanel = getEl('activeStavePanel');
    if (tone === 'error') {
        SoundFX.error();
        if (stavePanel) {
            stavePanel.classList.remove('animate-stave-shake');
            void stavePanel.offsetWidth;
            stavePanel.classList.add('animate-stave-shake');
        }
    } else if (tone === 'victory') {
        SoundFX.victory();
    }
    if (!toast) return;
    const styles = {
        neutral: 'w-full py-1 px-2.5 rounded-lg text-[11px] bg-black/50 border border-white/10 text-stone-300 text-center truncate',
        error: 'w-full py-1 px-2.5 rounded-lg text-[11px] bg-rose-950/90 border border-rose-700 text-rose-200 text-center truncate',
        success: 'w-full py-1 px-2.5 rounded-lg text-[11px] bg-emerald-950/90 border border-emerald-700 text-emerald-200 text-center truncate',
        victory: 'w-full py-1.5 px-2.5 rounded-lg text-[11px] bg-amber-950/95 border border-amber-500 text-amber-200 font-semibold shadow-lg text-center'
    };
    toast.className = styles[tone] || styles.neutral;
    toast.textContent = message;
}

function updatePlayerCards() {
    const p1Draughts = getEl('p1Draughts');
    const p2Draughts = getEl('p2Draughts');
    const p1Composure = getEl('p1Composure');
    const p2Composure = getEl('p2Composure');
    const p1Card = getEl('p1Card');
    const p2Card = getEl('p2Card');
    const p1Badge = getEl('p1TurnBadge');
    const p2Badge = getEl('p2TurnBadge');

    if (p1Draughts) p1Draughts.textContent = `${GAME_STATE.draughts[1]} 🍺`;
    if (p2Draughts) p2Draughts.textContent = `${GAME_STATE.draughts[2]} 🍺`;

    const formatComposure = (draughtCount) => {
        const pct = Math.max(10, 100 - draughtCount * 12);
        if (pct >= 75) return { label: `Steady ${pct}%`, cls: 'block font-mono text-[10px] text-emerald-400' };
        if (pct >= 45) return { label: `Flushed ${pct}%`, cls: 'block font-mono text-[10px] text-amber-400' };
        return { label: `Faltering ${pct}%`, cls: 'block font-mono text-[10px] text-rose-400' };
    };

    const c1 = formatComposure(GAME_STATE.draughts[1]);
    const c2 = formatComposure(GAME_STATE.draughts[2]);
    if (p1Composure) {
        p1Composure.textContent = c1.label;
        p1Composure.className = c1.cls;
    }
    if (p2Composure) {
        p2Composure.textContent = c2.label;
        p2Composure.className = c2.cls;
    }

    const isP1Turn = GAME_STATE.turn === 1 && !GAME_STATE.gameOver;
    if (p1Card) {
        p1Card.className = isP1Turn
            ? 'glass-hud rounded-xl px-3 py-1.5 flex items-center justify-between border-l-4 border-l-emerald-400 ring-1 ring-emerald-400/35 transition'
            : 'glass-hud rounded-xl px-3 py-1.5 flex items-center justify-between border-l-4 border-l-stone-700 opacity-75 transition';
    }
    if (p2Card) {
        p2Card.className = !isP1Turn && !GAME_STATE.gameOver
            ? 'glass-hud rounded-xl px-3 py-1.5 flex items-center justify-between border-r-4 border-r-rose-500 ring-1 ring-rose-500/35 transition'
            : 'glass-hud rounded-xl px-3 py-1.5 flex items-center justify-between border-r-4 border-r-stone-700 opacity-75 transition';
    }
    if (p1Badge) p1Badge.classList.toggle('hidden', !isP1Turn);
    if (p2Badge) p2Badge.classList.toggle('hidden', isP1Turn || GAME_STATE.gameOver);
    if (typeof updateRivalReaction === 'function') {
        updateRivalReaction();
    }
}

const BOARD_SOCKET_META = Object.freeze([
    { tag: '★ ROOT', bonusCls: '' },
    { tag: '2R', bonusCls: '' },
    { tag: '3R CORE', bonusCls: '' },
    { tag: '2× EXPAND', bonusCls: 'bonus-dw' },
    { tag: '3× COURT', bonusCls: 'bonus-tl' },
    { tag: '★ 6R LOCK', bonusCls: 'bonus-tw' }
]);

function renderActiveWord() {
    const container = getEl('activeWordContainer');
    const phoneticEl = getEl('activePhonetic');
    const meaningEl = getEl('activeMeaning');
    const chainLabel = getEl('chainCountLabel');
    const valenceLabel = getEl('valenceLabel');
    const scoreBadge = getEl('staveScoreBadge');

    if (!container) return;
    container.innerHTML = '';

    let totalPoints = 0;

    // Render all 6 Scrabble Board Sockets
    for (let idx = 0; idx < 6; idx++) {
        const socketInfo = BOARD_SOCKET_META[idx];
        const hasRune = idx < GAME_STATE.currentRunes.length;

        if (hasRune) {
            const glyph = GAME_STATE.currentRunes[idx];
            const meta = RUNE_META_MAP[glyph] || { phoneme: '?', name: 'Unknown', points: 1 };
            totalPoints += meta.points || 1;

            const isSelected = !GAME_STATE.insertMode && GAME_STATE.selectedIndex === idx;
            const tileBtn = document.createElement('button');
            tileBtn.type = 'button';
            tileBtn.className = `scrabble-tile aspect-[1/1.08] w-full rounded-xl p-1.5 flex flex-col items-center justify-between cursor-pointer ${isSelected ? 'selected' : ''}`;
            tileBtn.title = `Board Slot ${idx + 1}: ${meta.name} (${meta.phoneme}) · ${meta.points || 1} pts`;
            tileBtn.innerHTML = `
                <div class="w-full flex items-center justify-between px-0.5 leading-none">
                    <span class="text-[9px] sm:text-[10px] font-mono font-bold text-amber-300/90">${meta.phoneme}</span>
                    <span class="text-[8px] font-mono text-stone-400">#${idx + 1}</span>
                </div>
                <span class="text-2xl sm:text-3xl rune-glyph-ink font-black leading-none my-auto">${glyph}</span>
                <div class="w-full flex items-center justify-between px-0.5 leading-none">
                    <span class="text-[7px] uppercase tracking-tighter ${isSelected ? 'text-amber-300 font-bold' : 'text-stone-400/75'}">${isSelected ? '▲SWAP' : ''}</span>
                    <span class="text-[9px] sm:text-[10px] font-mono font-bold text-stone-300/90">${meta.points || 1}</span>
                </div>
            `;
            tileBtn.addEventListener('click', () => {
                if (GAME_STATE.gameOver || GAME_STATE.turn !== 1 || GAME_STATE.isProcessingTurn) return;
                SoundFX.select();
                GAME_STATE.insertMode = false;
                GAME_STATE.selectedIndex = idx;
                const insertBtn = getEl('insertModeBtn');
                if (insertBtn) insertBtn.classList.remove('ring-2', 'ring-amber-400');
                renderActiveWord();
                setStatusToast(`Selected Tile #${idx + 1} (${meta.name}). Tap a tile on your rack below to swap it.`);
            });
            container.appendChild(tileBtn);
        } else {
            const isNextExpandSlot = idx === GAME_STATE.currentRunes.length;
            const isRaceLocked = GAME_STATE.mode === 'race';
            const isActiveInsertSocket = GAME_STATE.insertMode && isNextExpandSlot && !isRaceLocked;

            const emptySocket = document.createElement('button');
            emptySocket.type = 'button';
            emptySocket.className = `board-socket w-full p-1 flex flex-col items-center justify-center text-center ${socketInfo.bonusCls} ${
                isActiveInsertSocket ? 'insert-target animate-pulse' : ''
            } ${!isRaceLocked && isNextExpandSlot ? 'cursor-pointer hover:border-amber-400/70' : 'opacity-65 cursor-default'}`;

            emptySocket.innerHTML = isRaceLocked
                ? `<span class="text-xs text-stone-600">🔒</span><span class="text-[8px] font-mono text-stone-500 mt-0.5">LOCKED</span>`
                : isActiveInsertSocket
                    ? `<span class="text-base font-black text-amber-300 leading-none">＋</span><span class="text-[8px] font-mono font-bold text-amber-200 mt-1">DROP TILE</span>`
                    : `<span class="text-[8px] sm:text-[9px] font-display font-bold tracking-tight text-stone-300/80 leading-tight">${socketInfo.tag}</span>${
                        isNextExpandSlot ? '<span class="text-[8px] font-mono text-amber-400/80 mt-0.5">+ Tap</span>' : ''
                    }`;

            if (!isRaceLocked && isNextExpandSlot) {
                emptySocket.addEventListener('click', () => {
                    if (GAME_STATE.gameOver || GAME_STATE.turn !== 1 || GAME_STATE.isProcessingTurn) return;
                    SoundFX.select();
                    GAME_STATE.insertMode = !GAME_STATE.insertMode;
                    const insertBtn = getEl('insertModeBtn');
                    if (insertBtn) {
                        insertBtn.classList.toggle('ring-2', GAME_STATE.insertMode);
                        insertBtn.classList.toggle('ring-amber-400', GAME_STATE.insertMode);
                    }
                    renderActiveWord();
                    setStatusToast(
                        GAME_STATE.insertMode
                            ? `Expansion Socket #${idx + 1} armed! Tap a rune tile on your rack to expand the word.`
                            : 'Expansion cancelled. Select an active board tile to swap.'
                    );
                });
            }
            container.appendChild(emptySocket);
        }
    }

    if (scoreBadge) scoreBadge.textContent = `${totalPoints} PTS`;

    const activeStr = GAME_STATE.currentRunes.join('');
    const lexEntry = LEXICON[activeStr];
    if (phoneticEl) phoneticEl.textContent = lexEntry ? lexEntry.phonetic : GAME_STATE.currentRunes.join('-');
    if (meaningEl) meaningEl.textContent = lexEntry ? `"${lexEntry.meaning}"` : '"Uncharted stave"';
    if (chainLabel) chainLabel.textContent = `${GAME_STATE.history.length}`;

    const neighbors = getLegalNeighbors();
    if (valenceLabel) {
        valenceLabel.textContent = `Legal Exits: ${neighbors.length}`;
        valenceLabel.className = neighbors.length <= 1
            ? 'font-mono text-[11px] text-rose-400 font-semibold shrink-0'
            : 'font-mono text-[11px] text-amber-400 font-medium shrink-0';
    }
    renderFutharkKeyboard();
}

function renderHistoryScroll() {
    const list = getEl('historyList');
    if (!list) return;
    list.innerHTML = '';
    const rivalUpper = getActiveRival().name.toUpperCase();

    GAME_STATE.history.forEach((item, index) => {
        const li = document.createElement('li');
        const isAnchor = item.player === 0;
        const actorLabel = isAnchor
            ? 'ANCHOR ROOT'
            : item.player === 1
                ? 'LORD VALEN (+1 🍺)'
                : `${rivalUpper} (+1 🍺)`;
        const valenceColor = item.valence === 0
            ? 'text-rose-400 bg-rose-950/70 border-rose-700/60'
            : item.valence <= 2
                ? 'text-amber-300 bg-amber-950/60 border-amber-700/50'
                : 'text-stone-400 bg-stone-900 border-stone-700/60';

        li.className = 'p-2.5 rounded-lg bg-[#16100c] border border-stone-800/90 flex flex-col gap-1';
        li.innerHTML = `
            <div class="flex items-center justify-between text-[10px]">
                <span class="font-semibold tracking-wider ${isAnchor ? 'text-amber-400' : item.player === 1 ? 'text-emerald-400' : 'text-rose-300'}">
                    #${index + 1} · ${actorLabel}
                </span>
                <span class="px-1.5 py-0.5 rounded border font-mono text-[9px] ${valenceColor}" title="Out-Degree Valence (Remaining legal moves after this stave)">
                    V:${item.valence}
                </span>
            </div>
            <div class="flex items-baseline justify-between">
                <span class="font-display text-base font-bold text-amber-100 tracking-widest">${item.wordStr}</span>
                <span class="font-mono text-[11px] text-amber-400/90">${item.phonetic}</span>
            </div>
            <div class="text-[11px] text-stone-400 italic truncate">${item.meaning}</div>
        `;
        list.appendChild(li);
    });

    list.scrollTop = list.scrollHeight;
}

// Stage 3 (25% -> 50%): Computes which Futhark keys yield a legal shift for the active slot/mode
function getValidGlyphHints() {
    const validSet = new Set();
    if (!GAME_STATE.hintsEnabled || GAME_STATE.gameOver || GAME_STATE.turn !== 1) return validSet;

    ELDER_FUTHARK.forEach((rune) => {
        if (GAME_STATE.insertMode) {
            if (GAME_STATE.mode === 'race' || GAME_STATE.currentRunes.length >= 6) return;
            for (let pos = 0; pos <= GAME_STATE.currentRunes.length; pos++) {
                const probe = [
                    ...GAME_STATE.currentRunes.slice(0, pos),
                    rune.glyph,
                    ...GAME_STATE.currentRunes.slice(pos)
                ];
                if (validateMove(probe).valid) {
                    validSet.add(rune.glyph);
                    break;
                }
            }
        } else {
            const candidate = [...GAME_STATE.currentRunes];
            candidate[GAME_STATE.selectedIndex] = rune.glyph;
            if (validateMove(candidate).valid) {
                validSet.add(rune.glyph);
            }
        }
    });
    return validSet;
}

function renderFutharkKeyboard() {
    const grid = getEl('futharkGrid');
    if (!grid) return;
    grid.innerHTML = '';
    const hintGlyphs = getValidGlyphHints();

    GAME_STATE.rackOrder.forEach((runeIdx) => {
        const rune = ELDER_FUTHARK[runeIdx];
        if (!rune) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        const isVowel = rune.type === 'V';
        const isHinted = hintGlyphs.has(rune.glyph);
        btn.className = `scrabble-tile rounded-lg py-1.5 px-1.5 flex flex-col items-center justify-between min-h-[48px] sm:min-h-[54px] cursor-pointer ${
            isHinted ? 'futhark-key-hint' : ''
        }`;
        btn.title = `${rune.name} (${rune.phoneme}) · ${rune.points} pts — ${isVowel ? 'Vowel' : 'Consonant'}${isHinted ? ' · Valid Play!' : ''}`;
        btn.innerHTML = `
            <div class="w-full flex items-center justify-between leading-none">
                <span class="text-[8px] sm:text-[9px] font-mono font-bold ${isHinted ? 'text-emerald-300' : isVowel ? 'text-amber-300' : 'text-stone-400'}">${rune.phoneme}</span>
                ${isVowel ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-400/85" title="Vowel Hinge"></span>' : '<span></span>'}
            </div>
            <span class="text-lg sm:text-xl rune-glyph-ink font-black leading-none my-0.5">${rune.glyph}</span>
            <div class="w-full flex items-center justify-end leading-none">
                <span class="text-[8px] font-mono font-semibold text-stone-400/90">${rune.points}</span>
            </div>
        `;
        btn.addEventListener('click', () => handleRuneKeyClick(rune.glyph));
        grid.appendChild(btn);
    });
}

// =========================================================================
// STAGE 2 (50% -> 75%): BOARD SKIN & 20-RIVAL COURT CONTROLLERS
// =========================================================================
function applyBoardSkin(skinId, persist = true) {
    const skin = BOARD_SKINS.find(s => s.id === skinId) || BOARD_SKINS[0];
    GAME_STATE.skinId = skin.id;
    document.body.dataset.skin = skin.id;

    // Resolve skin texture from AssetVault (baked Base64 / IndexedDB) or local path
    const dock = getEl('futharkDock');
    if (dock && skin.previewImg) {
        AssetVault.get(skin.previewImg).then((cachedDataUrl) => {
            const src = cachedDataUrl || skin.previewImg;
            const probe = new Image();
            probe.onload = () => {
                dock.style.backgroundImage = `url('${src}')`;
            };
            probe.onerror = () => {
                dock.style.backgroundImage = '';
            };
            probe.src = src;
        });
    }

    if (persist) {
        try {
            localStorage.setItem('runastefn_skin_id', skin.id);
        } catch (_) {}
    }
    renderCourtAndSkinSelectors();
}

function updateRivalReaction() {
    const rival = getActiveRival();
    const moodEl = getEl('rivalMoodTag');
    const quoteEl = getEl('rivalBackdropQuote');
    const crestGlyphEl = getEl('rivalCrestGlyph');
    const rivalDraughts = GAME_STATE.draughts[2];
    const neighbors = getLegalNeighbors();

    if (crestGlyphEl && GAME_STATE.currentRunes.length > 0) {
        crestGlyphEl.textContent = GAME_STATE.currentRunes[GAME_STATE.currentRunes.length - 1];
    }

    if (!moodEl || !quoteEl) return;

    if (GAME_STATE.gameOver) {
        if (GAME_STATE.turn === 1) {
            moodEl.textContent = 'Checkmate · Victorious';
            moodEl.className = 'text-[10px] font-semibold uppercase tracking-wider text-amber-300';
            quoteEl.textContent = '“Not a single legal rune remains. Drink deep and admit defeat, Lord Valen.”';
        } else {
            moodEl.textContent = 'Cornered · Defeated';
            moodEl.className = 'text-[10px] font-semibold uppercase tracking-wider text-rose-400';
            quoteEl.textContent = '“Tch… you wedged my consonants shut. Name your wager, victor.”';
        }
        return;
    }

    if (neighbors.length <= 1) {
        moodEl.textContent = 'Dead-Zone Alert';
        moodEl.className = 'text-[10px] font-semibold uppercase tracking-wider text-rose-400 animate-pulse';
        quoteEl.textContent = '“Careful now… one false glyph and the chain collapses around you.”';
    } else if (rivalDraughts >= 4) {
        moodEl.textContent = `Intoxicated (${rivalDraughts} 🍺)`;
        moodEl.className = 'text-[10px] font-semibold uppercase tracking-wider text-pink-300';
        quoteEl.textContent = '“H-hey… the runes are starting to blur… don’t think I’m yielding yet!”';
    } else if (rivalDraughts >= 2) {
        moodEl.textContent = `Flushed (${rivalDraughts} 🍺)`;
        moodEl.className = 'text-[10px] font-semibold uppercase tracking-wider text-amber-300';
        quoteEl.textContent = rival.taunt;
    } else {
        moodEl.textContent = 'Composed';
        moodEl.className = 'text-[10px] font-semibold uppercase tracking-wider text-emerald-300';
        quoteEl.textContent = rival.taunt;
    }
}

function selectRival(rivalId, syncSkin = true, persist = true) {
    const rival = RIVAL_ROSTER.find(r => r.id === rivalId) || RIVAL_ROSTER[0];
    GAME_STATE.rivalId = rival.id;

    const root = document.documentElement;
    root.style.setProperty('--rival-primary', rival.primary);
    root.style.setProperty('--rival-secondary', rival.secondary);
    root.style.setProperty('--rival-aura', rival.aura);

    const hudName = getEl('rivalHudName');
    const crestNum = getEl('rivalCrestNum');
    if (hudName) hudName.textContent = rival.name;
    if (crestNum) crestNum.textContent = `COURT #${rival.num} · ${rival.name.toUpperCase()}`;

    // Load portrait image from AssetVault (baked Base64 / IndexedDB) or local filename
    if (!GAME_STATE.customBackdropUrl && rival.portraitImg) {
        const imgEl = getEl('backdropImage');
        const procEl = getEl('proceduralCourtStage');
        if (imgEl && procEl) {
            AssetVault.get(rival.portraitImg).then((cachedDataUrl) => {
                const src = cachedDataUrl || rival.portraitImg;
                imgEl.onload = () => {
                    imgEl.classList.remove('hidden');
                    procEl.classList.add('hidden');
                };
                imgEl.onerror = () => {
                    imgEl.classList.add('hidden');
                    procEl.classList.remove('hidden');
                };
                imgEl.src = src;
            });
        }
    }

    if (syncSkin && rival.defaultSkin) {
        applyBoardSkin(rival.defaultSkin, persist);
    } else {
        renderCourtAndSkinSelectors();
    }

    if (persist) {
        try {
            localStorage.setItem('runastefn_rival_id', rival.id);
        } catch (_) {}
    }

    updateRivalReaction();
}

// =========================================================================
// STAGE 4 (50% -> 75%): COURT & SKIN SELECTOR RENDERER
// =========================================================================
async function renderCourtAndSkinSelectors() {
    const skinGrid = getEl('skinSelectorGrid');
    const rivalGrid = getEl('rivalSelectorGrid');
    if (!skinGrid || !rivalGrid) return;

    const cachedAssets = await AssetVault.getAllMap();

    // Render 10 Tactical Game Board Skins
    skinGrid.innerHTML = '';
    BOARD_SKINS.forEach((skin) => {
        const isActive = GAME_STATE.skinId === skin.id;
        const isBaked = Boolean(cachedAssets[skin.previewImg]);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between transition ${
            isActive
                ? 'bg-amber-950/55 border-amber-400 text-amber-100 shadow'
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-stone-300'
        }`;
        btn.innerHTML = `
            <div class="flex items-center gap-2.5 min-w-0">
                <span class="w-3 h-3 rounded-full shrink-0 border border-white/30" style="background:${skin.accent}"></span>
                <span class="font-semibold truncate">${skin.name}</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0 ml-2">
                <span class="font-mono text-[9px] px-1.5 py-0.5 rounded ${isBaked ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/50' : 'bg-stone-900 text-stone-500'}">
                    ${isBaked ? '✓ BAKED' : skin.previewImg}
                </span>
                ${isActive ? '<span class="text-[10px] font-bold text-amber-300">ACTIVE</span>' : ''}
            </div>
        `;
        btn.addEventListener('click', () => {
            SoundFX.select();
            applyBoardSkin(skin.id, true);
            setStatusToast(`Board skin switched to ${skin.name}.`);
        });
        skinGrid.appendChild(btn);
    });

    // Render 20 High-Court Rivals
    rivalGrid.innerHTML = '';
    RIVAL_ROSTER.forEach((rival) => {
        const isActive = GAME_STATE.rivalId === rival.id;
        const isBaked = Boolean(cachedAssets[rival.portraitImg]);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between transition ${
            isActive
                ? 'bg-rose-950/55 border-rose-400 text-rose-100 shadow'
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-stone-300'
        }`;
        btn.innerHTML = `
            <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                    <span class="font-mono text-[10px] text-amber-400">#${rival.num}</span>
                    <span class="font-bold truncate">${rival.name}</span>
                </div>
                <div class="text-[10px] text-stone-400 italic truncate">${rival.title}</div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0 ml-2">
                <span class="font-mono text-[9px] px-1.5 py-0.5 rounded ${isBaked ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/50' : 'bg-stone-900 text-stone-500'}">
                    ${isBaked ? '✓ BAKED' : rival.portraitImg}
                </span>
                ${isActive ? '<span class="text-[10px] font-bold text-rose-300">SEATED</span>' : ''}
            </div>
        `;
        btn.addEventListener('click', () => {
            SoundFX.select();
            setCustomBackdropArt(null);
            selectRival(rival.id, true, true);
            setStatusToast(`Challenged Court #${rival.num}: ${rival.name} (${rival.title}).`);
        });
        rivalGrid.appendChild(btn);
    });
}
