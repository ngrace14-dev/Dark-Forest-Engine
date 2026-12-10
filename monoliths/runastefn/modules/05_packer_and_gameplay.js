function initStandalonePWAManifest() {
    try {
        const manifest = {
            name: 'Rúnastefn — Digital Tabletop',
            short_name: 'Rúnastefn',
            description: 'Grimdark Elder Futhark phonetic word-duel & high-court attrition tabletop game.',
            start_url: '.',
            display: 'standalone',
            orientation: 'portrait',
            background_color: '#0b080a',
            theme_color: '#0b080a',
            icons: [
                {
                    src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'%3E%3Crect width='192' height='192' rx='36' fill='%2316100c' stroke='%23d97706' stroke-width='8'/%3E%3Ctext x='50%25' y='54%25' dominant-baseline='middle' text-anchor='middle' font-size='110' fill='%23fde68a'%3E%E1%9B%9F%3C/text%3E%3C/svg%3E",
                    sizes: '192x192',
                    type: 'image/svg+xml'
                }
            ]
        };
        const manifestBlob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
        const manifestUrl = URL.createObjectURL(manifestBlob);
        const link = document.createElement('link');
        link.rel = 'manifest';
        link.href = manifestUrl;
        document.head.appendChild(link);
    } catch (err) {
        console.warn('[Rúnastefn] PWA manifest injection skipped:', err);
    }
}

// Stage 4 (75% -> 100%): Pre-Flight App Packaging Diagnostics & Global Error Guard
function runPackagingDiagnostics() {
    const listEl = getEl('packagingPreflightList');
    const lexiconCount = Object.keys(LEXICON).length;
    const futharkCount = ELDER_FUTHARK.length;
    const rivalCount = RIVAL_ROSTER.length;
    const skinCount = BOARD_SKINS.length;
    const hasIndexedDB = Boolean(window.indexedDB);
    const hasBlobExport = typeof Blob !== 'undefined' && typeof URL.createObjectURL === 'function';

    if (listEl) {
        listEl.innerHTML = `
            <div>✓ Engine: ${futharkCount} Runes · ${lexiconCount} Canonical Staves</div>
            <div>✓ Roster: ${rivalCount} High-Court Rivals · ${skinCount} Board Skins</div>
            <div>✓ App Vault: ${hasIndexedDB ? 'IndexedDB Ready' : 'Memory Fallback'} · ${hasBlobExport ? 'HTML Packer Ready' : 'Export Limited'}</div>
        `;
    }
}

window.addEventListener('error', (event) => {
    console.error('[Rúnastefn Runtime Guard]', event.error || event.message);
});
window.addEventListener('unhandledrejection', (event) => {
    console.warn('[Rúnastefn Async Guard]', event.reason);
});

// =========================================================================
// STAGE 4 (25% -> 50%): BATCH ASSET BAKER & PERMANENT HTML EXPORTER
// =========================================================================
const ALL_EXPECTED_ASSET_KEYS = Object.freeze([
    ...RIVAL_ROSTER.map(r => r.portraitImg),
    ...BOARD_SKINS.map(s => s.previewImg)
]);

async function refreshPackerBadge() {
    const badge = getEl('bakedAssetBadge');
    const statusText = getEl('packerStatusText');
    const map = await AssetVault.getAllMap();
    let count = 0;
    for (const key of ALL_EXPECTED_ASSET_KEYS) {
        if (map[key]) count++;
    }
    if (badge) {
        badge.textContent = `${count} / ${ALL_EXPECTED_ASSET_KEYS.length} Baked`;
    }
    if (statusText && count > 0) {
        statusText.textContent = `${count} asset(s) cached in Vault & ready for permanent HTML export.`;
    }
    return count;
}

function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });
}

async function handleBatchAssetImport(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const statusText = getEl('packerStatusText');
    if (statusText) statusText.textContent = `Baking ${files.length} asset(s) into Vault...`;

    let matched = 0;
    for (const file of files) {
        try {
            const dataUrl = await readFileAsDataUrl(file);
            const normalizedName = file.name.trim();
            // Direct filename match (e.g., IMG_4215.jpeg or watermarked_img_5982208604769690134.jpg)
            const directKey = ALL_EXPECTED_ASSET_KEYS.find(
                k => k.toLowerCase() === normalizedName.toLowerCase()
            );
            if (directKey) {
                await AssetVault.put(directKey, dataUrl);
                matched++;
            } else if (normalizedName.includes('5982208604769690134')) {
                await AssetVault.put('watermarked_img_5982208604769690134.jpg', dataUrl);
                matched++;
            } else {
                // Also store under raw filename for custom inspection
                await AssetVault.put(normalizedName, dataUrl);
                matched++;
            }
        } catch (err) {
            console.warn('[Rúnastefn] Failed to bake asset:', file.name, err);
        }
    }

    const totalBaked = await refreshPackerBadge();
    selectRival(GAME_STATE.rivalId, false, false);
    applyBoardSkin(GAME_STATE.skinId, false);
    await renderCourtAndSkinSelectors();
    if (statusText) {
        statusText.textContent = `Imported ${matched} file(s). Vault now holds ${totalBaked} / ${ALL_EXPECTED_ASSET_KEYS.length} canonical assets.`;
    }
    setStatusToast(`🗂️ Baked ${matched} artwork asset(s) into the App Vault!`, 'success');
}

async function exportPackagedStandaloneApp() {
    const statusText = getEl('packerStatusText');
    if (statusText) statusText.textContent = 'Serializing standalone HTML bundle...';

    try {
        const allAssets = await AssetVault.getAllMap();
        const bakedKeys = Object.keys(allAssets);
        const serializedMap = JSON.stringify(allAssets);

        // Clone current document HTML and inject the permanent Base64 asset map
        const docClone = document.documentElement.cloneNode(true);
        // Reset transient runtime DOM state in the exported snapshot
        const modalIds = ['courtDrawer', 'historyDrawer', 'lexiconModal', 'matchEndModal'];
        modalIds.forEach((id) => {
            const el = docClone.querySelector(`#${id}`);
            if (el && !el.classList.contains('hidden')) el.classList.add('hidden');
        });

        let htmlSource = '<!DOCTYPE html>\n' + docClone.outerHTML;
        const marker = 'window.EMBEDDED_ASSETS = window.EMBEDDED_ASSETS || {};';
        const replacement = `window.EMBEDDED_ASSETS = ${serializedMap};`;

        if (htmlSource.includes(marker)) {
            htmlSource = htmlSource.replace(marker, replacement);
        } else {
            htmlSource = htmlSource.replace(
                '<script>',
                `<script>\n        ${replacement}\n`
            );
        }

        const blob = new Blob([htmlSource], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'runastefn_packaged.html';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 5000);

        if (statusText) {
            statusText.textContent = `Exported runastefn_packaged.html with ${bakedKeys.length} permanently embedded asset(s)!`;
        }
        setStatusToast(`💾 Exported standalone app (runastefn_packaged.html) with ${bakedKeys.length} embedded images!`, 'victory');
    } catch (err) {
        console.error('[Rúnastefn] Standalone export failed:', err);
        if (statusText) statusText.textContent = 'Export encountered an error. Check console details.';
        setStatusToast('Export failed—ensure browser storage permissions allow Blob downloads.', 'error');
    }
}

function handleRuneKeyClick(glyph) {
    if (GAME_STATE.gameOver) {
        setStatusToast('This duel has concluded. Click "↻" to begin a fresh match.', 'neutral');
        return;
    }
    if (GAME_STATE.turn !== 1 || GAME_STATE.isProcessingTurn) {
        setStatusToast(`Hold your hand—${getActiveRival().name} is still considering her shift.`, 'neutral');
        return;
    }

    if (GAME_STATE.insertMode) {
        if (GAME_STATE.mode === 'race') {
            setStatusToast('Rune insertion is disabled in Fledgling\'s Race mode.', 'error');
            return;
        }
        if (GAME_STATE.currentRunes.length >= 6) {
            setStatusToast('Maximum stave length of 6 runes reached.', 'error');
            return;
        }
        // Try appending first; if invalid, automatically probe valid insertion positions
        const appendCandidate = [...GAME_STATE.currentRunes, glyph];
        if (validateMove(appendCandidate).valid) {
            commitMove(appendCandidate, 1);
            return;
        }
        for (let pos = 0; pos <= GAME_STATE.currentRunes.length; pos++) {
            const probe = [
                ...GAME_STATE.currentRunes.slice(0, pos),
                glyph,
                ...GAME_STATE.currentRunes.slice(pos)
            ];
            if (validateMove(probe).valid) {
                commitMove(probe, 1);
                return;
            }
        }
        setStatusToast(`Inserting "${glyph}" at any slot produces no valid unvisited Elder Futhark stave.`, 'error');
        return;
    }

    // Standard single-rune substitution at selectedIndex
    const candidate = [...GAME_STATE.currentRunes];
    candidate[GAME_STATE.selectedIndex] = glyph;
    commitMove(candidate, 1);
}

function commitMove(candidateArr, playerNum) {
    if (GAME_STATE.gameOver) return false;
    const rivalName = getActiveRival().name;

    const result = validateMove(candidateArr);
    if (!result.valid) {
        if (playerNum === 1) {
            setStatusToast(result.reason, 'error');
        }
        return false;
    }

    GAME_STATE.isProcessingTurn = true;
    stopTurnTimer();

    // Apply valid shift & draught penalty
    SoundFX.etch();
    GAME_STATE.currentRunes = [...candidateArr];
    GAME_STATE.visited.add(result.wordStr);
    GAME_STATE.draughts[playerNum] += 1;
    GAME_STATE.insertMode = false;
    GAME_STATE.selectedIndex = Math.min(GAME_STATE.selectedIndex, GAME_STATE.currentRunes.length - 1);

    const stavePanel = getEl('activeStavePanel');
    if (stavePanel) {
        stavePanel.classList.remove('animate-rune-etch');
        void stavePanel.offsetWidth;
        stavePanel.classList.add('animate-rune-etch');
    }

    const insertBtn = getEl('insertModeBtn');
    if (insertBtn) insertBtn.classList.remove('ring-2', 'ring-amber-400');

    const remainingNeighbors = getLegalNeighbors(GAME_STATE.currentRunes, GAME_STATE.visited);
    GAME_STATE.history.push({
        player: playerNum,
        wordStr: result.wordStr,
        phonetic: result.entry.phonetic,
        meaning: result.entry.meaning,
        valence: remainingNeighbors.length
    });

    renderActiveWord();
    renderHistoryScroll();

    // Check Fledgling's Race target victory
    if (GAME_STATE.mode === 'race' && result.wordStr === GAME_STATE.targetRunes.join('')) {
        GAME_STATE.gameOver = true;
        GAME_STATE.isProcessingTurn = false;
        const playerWon = playerNum === 1;
        recordMatchOutcome(playerWon, false);
        updatePlayerCards();
        const victor = playerWon ? 'Lord Valen (You)' : rivalName;
        const msg = `🏆 Target Stave "${result.wordStr}" (${result.entry.phonetic}) forged! ${victor} wins the Race!`;
        setStatusToast(msg, 'victory');
        openMatchEndModal(playerWon, "Fledgling's Race Victory", msg);
        return true;
    }

    // Check Dead-End Checkmate (zero legal moves remaining for opponent)
    if (remainingNeighbors.length === 0) {
        GAME_STATE.gameOver = true;
        GAME_STATE.isProcessingTurn = false;
        const playerWon = playerNum === 1;
        recordMatchOutcome(playerWon, true);
        updatePlayerCards();
        const victor = playerWon ? 'Lord Valen (You)' : rivalName;
        const cornered = playerWon ? rivalName : 'Lord Valen';
        const msg = `⚔️ DEAD-END CHECKMATE! "${result.wordStr}" leaves ${cornered} with 0 legal exits. ${victor} claims victory!`;
        setStatusToast(msg, 'victory');
        openMatchEndModal(playerWon, 'Dead-End Checkmate', msg);
        return true;
    }

    // Pass turn to opponent
    GAME_STATE.turn = playerNum === 1 ? 2 : 1;
    updatePlayerCards();

    if (GAME_STATE.turn === 2) {
        setStatusToast(`Etched "${result.wordStr}" (${result.entry.phonetic}) · +1 🍺. ${rivalName} is weighing her counter-shift...`, 'success');
        startTurnTimer();
        setTimeout(() => {
            GAME_STATE.isProcessingTurn = false;
            executeRivalTurn();
        }, 750);
    } else {
        GAME_STATE.isProcessingTurn = false;
        setStatusToast(`${rivalName} shifted to "${result.wordStr}" (${result.entry.phonetic}). Your move—${remainingNeighbors.length} legal exits remain.`, 'neutral');
        startTurnTimer();
    }

    return true;
}

// =========================================================================
// STAGE 3 (50% -> 75%): MULTI-TIER RIVAL AI (NOVICE / COURTIER / GRANDMASTER)
// =========================================================================
let scenarioCursor = 0;

function computeRuneDistance(arrA, arrB) {
    let dist = Math.abs(arrA.length - arrB.length);
    const minLen = Math.min(arrA.length, arrB.length);
    for (let i = 0; i < minLen; i++) {
        if (arrA[i] !== arrB[i]) dist++;
    }
    return dist;
}

function executeRivalTurn() {
    if (GAME_STATE.gameOver || GAME_STATE.turn !== 2) return;
    const rivalName = getActiveRival().name;

    try {
        const legalMoves = getLegalNeighbors(GAME_STATE.currentRunes, GAME_STATE.visited);
        if (legalMoves.length === 0) {
            GAME_STATE.gameOver = true;
            recordMatchOutcome(true, true);
            updatePlayerCards();
            setStatusToast(`⚔️ ${rivalName} has zero legal shifts remaining! Victory belongs to Lord Valen!`, 'victory');
            return;
        }

        // Novice tier picks organically from legal moves with minimal lookahead
        if (GAME_STATE.difficulty === 'novice') {
            const pick = legalMoves[Math.floor(Math.random() * legalMoves.length)];
            commitMove(pick.runes, 2);
            return;
        }

        // Courtier (1-ply) & Grandmaster (2-ply minimax lookahead)
        const scoredMoves = legalMoves.map((move) => {
            const nextVisited = new Set(GAME_STATE.visited);
            nextVisited.add(move.wordStr);
            const replyMoves = getLegalNeighbors(move.runes, nextVisited);
            const replyExits = replyMoves.length;

            let score = 0;
            if (GAME_STATE.mode === 'race') {
                const targetStr = GAME_STATE.targetRunes.join('');
                if (move.wordStr === targetStr) {
                    score += 10000;
                } else {
                    const dist = computeRuneDistance(move.runes, GAME_STATE.targetRunes);
                    score += (10 - dist) * 25 + replyExits * 2;
                    if (GAME_STATE.difficulty === 'grandmaster') {
                        const playerCanWinNext = replyMoves.some(rm => rm.wordStr === targetStr);
                        if (playerCanWinNext) score -= 5000;
                    }
                }
            } else {
                if (replyExits === 0) {
                    score += 5000;
                } else if (replyExits === 1) {
                    score -= 90;
                } else if (replyExits === 2) {
                    score += 45;
                } else {
                    score += Math.max(0, 30 - replyExits * 3);
                }

                // Grandmaster 2-ply lookahead: check if player has an immediate terminal counter
                if (GAME_STATE.difficulty === 'grandmaster' && replyExits > 0) {
                    let playerImmediateCheckmates = 0;
                    let forcedTrapCount = 0;
                    for (const rm of replyMoves) {
                        const v2 = new Set(nextVisited);
                        v2.add(rm.wordStr);
                        const thirdExits = getLegalNeighbors(rm.runes, v2).length;
                        if (thirdExits === 0) playerImmediateCheckmates++;
                        if (thirdExits === 1) forcedTrapCount++;
                    }
                    if (playerImmediateCheckmates > 0) {
                        score -= 900 * playerImmediateCheckmates;
                    }
                    if (forcedTrapCount === replyExits) {
                        score += 600; // Every player reply leaves them with 1 exit
                    }
                }
            }
            score += Math.random() * (GAME_STATE.difficulty === 'grandmaster' ? 2 : 8);
            return { move, score };
        });

        scoredMoves.sort((a, b) => b.score - a.score);
        const chosen = scoredMoves[0].move;
        commitMove(chosen.runes, 2);
    } catch (err) {
        console.error('[Rúnastefn] Rival AI fault:', err);
        const fallback = getLegalNeighbors()[0];
        if (fallback) commitMove(fallback.runes, 2);
    }
}

function openLexiconModal() {
    const modal = getEl('lexiconModal');
    const reachableList = getEl('reachableList');
    const fullGrid = getEl('fullLexiconGrid');
    if (!modal || !reachableList || !fullGrid) return;

    // Populate reachable one-click shifts from the current stave
    reachableList.innerHTML = '';
    const neighbors = getLegalNeighbors(GAME_STATE.currentRunes, GAME_STATE.visited);
    if (neighbors.length === 0) {
        reachableList.innerHTML = '<div class="col-span-full text-rose-400 italic py-2">No legal single-rune shifts remain from this stave (Dead Zone).</div>';
    } else {
        neighbors.forEach((n) => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'p-2.5 rounded-lg bg-emerald-950/30 hover:bg-emerald-900/50 border border-emerald-700/60 text-left flex items-center justify-between transition';
            card.innerHTML = `
                <div>
                    <div class="font-display text-base font-bold text-amber-100 tracking-widest">${n.wordStr} <span class="font-mono text-xs text-emerald-300 font-normal">(${n.phonetic})</span></div>
                    <div class="text-[11px] text-stone-300 italic">${n.meaning}</div>
                </div>
                <span class="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded bg-emerald-800/60 text-emerald-100">Play →</span>
            `;
            card.addEventListener('click', () => {
                closeLexiconModal();
                if (!GAME_STATE.gameOver && GAME_STATE.turn === 1 && !GAME_STATE.isProcessingTurn) {
                    commitMove(n.runes, 1);
                }
            });
            reachableList.appendChild(card);
        });
    }

    // Populate full canonical lexicon grouped by length
    fullGrid.innerHTML = '';
    Object.entries(LEXICON).forEach(([wordStr, info]) => {
        const isVisited = GAME_STATE.visited.has(wordStr);
        const item = document.createElement('div');
        item.className = `p-2 rounded-lg border flex items-center justify-between ${
            isVisited
                ? 'bg-stone-950/60 border-stone-800 opacity-50'
                : 'bg-[#1a130e] border-stone-800'
        }`;
        item.innerHTML = `
            <div>
                <span class="font-display text-sm font-bold text-amber-200 tracking-widest">${wordStr}</span>
                <span class="font-mono text-[10px] text-amber-400/80 ml-1.5">${info.phonetic}</span>
                <div class="text-[10px] text-stone-400 italic">${info.meaning}</div>
            </div>
            <span class="text-[9px] font-mono px-1.5 py-0.5 rounded ${isVisited ? 'bg-rose-950 text-rose-300' : 'bg-stone-800 text-stone-300'}">
                ${isVisited ? 'ETCHED' : `${Array.from(wordStr).length}R`}
            </span>
        `;
        fullGrid.appendChild(item);
    });

    modal.classList.remove('hidden');
}

function closeLexiconModal() {
    const modal = getEl('lexiconModal');
    if (modal) modal.classList.add('hidden');
}

// Stage 3 (75% -> 100%): Post-Match Summary & Dead-Zone Telemetry
function openMatchEndModal(playerWon, reasonTitle, detailText) {
    const modal = getEl('matchEndModal');
    if (!modal) return;
    const rival = getActiveRival();

    const kicker = getEl('matchEndKicker');
    const title = getEl('matchEndTitle');
    const subtitle = getEl('matchEndSubtitle');
    const shiftsEl = getEl('summaryShifts');
    const p1El = getEl('summaryP1Draughts');
    const p2El = getEl('summaryP2Draughts');
    const rivalLbl = getEl('summaryRivalLabel');
    const telemetryEl = getEl('summaryTelemetry');

    if (kicker) {
        kicker.textContent = playerWon ? `VICTORY · ${reasonTitle.toUpperCase()}` : `DEFEAT · ${reasonTitle.toUpperCase()}`;
        kicker.className = playerWon
            ? 'text-[10px] font-mono uppercase tracking-widest text-emerald-400'
            : 'text-[10px] font-mono uppercase tracking-widest text-rose-400';
    }
    if (title) title.textContent = playerWon ? `${rival.name} Yields the Table` : `${rival.name} Claims the Chain`;
    if (subtitle) subtitle.textContent = detailText;
    if (shiftsEl) shiftsEl.textContent = `${Math.max(0, GAME_STATE.history.length - 1)}`;
    if (p1El) p1El.textContent = `${GAME_STATE.draughts[1]}`;
    if (p2El) p2El.textContent = `${GAME_STATE.draughts[2]}`;
    if (rivalLbl) rivalLbl.textContent = `${rival.name} 🍺`;

    if (telemetryEl) {
        const chokePoint = GAME_STATE.history.find((h, idx) => idx > 0 && h.valence <= 1);
        if (chokePoint) {
            const actor = chokePoint.player === 1 ? 'Lord Valen' : rival.name;
            telemetryEl.textContent = `Turning point on "${chokePoint.wordStr}" (${chokePoint.phonetic}) etched by ${actor}, narrowing the graph to V:${chokePoint.valence} exit(s).`;
        } else {
            const last = GAME_STATE.history[GAME_STATE.history.length - 1];
            telemetryEl.textContent = `Chain concluded at "${last ? last.wordStr : ''}" across ${GAME_STATE.history.length} total nodes.`;
        }
    }

    setTimeout(() => modal.classList.remove('hidden'), 450);
}

function closeMatchEndModal() {
    const modal = getEl('matchEndModal');
    if (modal) modal.classList.add('hidden');
}

function advanceToNextRival() {
    const idx = RIVAL_ROSTER.findIndex(r => r.id === GAME_STATE.rivalId);
    const nextRival = RIVAL_ROSTER[(idx + 1) % RIVAL_ROSTER.length];
    closeMatchEndModal();
    selectRival(nextRival.id, true, true);
    initMatch(true);
    setStatusToast(`Court #${nextRival.num}: ${nextRival.name} (${nextRival.title}) steps up to the rune table.`);
}

function initMatch(advanceScenario = false) {
    stopTurnTimer();
    closeMatchEndModal();
    if (advanceScenario) {
        scenarioCursor = (scenarioCursor + 1) % ANCHOR_SCENARIOS.length;
    }
    const scenario = ANCHOR_SCENARIOS[scenarioCursor];
    GAME_STATE.anchorRunes = [...scenario.anchor];
    GAME_STATE.currentRunes = [...scenario.anchor];
    GAME_STATE.targetRunes = [...scenario.target];
    GAME_STATE.selectedIndex = 0;
    GAME_STATE.insertMode = false;
    GAME_STATE.turn = 1;
    GAME_STATE.isProcessingTurn = false;
    GAME_STATE.draughts = { 1: 0, 2: 0 };
    GAME_STATE.gameOver = false;

    const anchorStr = GAME_STATE.anchorRunes.join('');
    GAME_STATE.visited = new Set([anchorStr]);
    const anchorEntry = LEXICON[anchorStr] || { phonetic: GAME_STATE.anchorRunes.join('-'), meaning: 'Starting Anchor Root' };
    const initialValence = getLegalNeighbors(GAME_STATE.currentRunes, GAME_STATE.visited).length;

    GAME_STATE.history = [{
        player: 0,
        wordStr: anchorStr,
        phonetic: anchorEntry.phonetic,
        meaning: anchorEntry.meaning,
        valence: initialValence
    }];

    const targetBanner = getEl('targetBanner');
    const targetRunesEl = getEl('targetRunes');
    const targetPhoneticEl = getEl('targetPhonetic');
    if (targetBanner) {
        targetBanner.classList.toggle('hidden', GAME_STATE.mode !== 'race');
    }
    if (targetRunesEl) targetRunesEl.textContent = GAME_STATE.targetRunes.join(' ');
    const targetEntry = LEXICON[GAME_STATE.targetRunes.join('')];
    if (targetPhoneticEl && targetEntry) targetPhoneticEl.textContent = targetEntry.phonetic;

    renderActiveWord();
    renderFutharkKeyboard();
    renderHistoryScroll();
    updatePlayerCards();
    startTurnTimer();

    const rivalName = getActiveRival().name;
    setStatusToast(
        GAME_STATE.mode === 'race'
            ? `Fledgling's Race begun against ${rivalName}! Forge "${GAME_STATE.targetRunes.join('')}" (${targetEntry ? targetEntry.phonetic : ''}) first.`
            : `Endless Merry-Go-Round begun against ${rivalName} on anchor "${anchorStr}" (${anchorEntry.phonetic}).`,
        'neutral'
    );
}
