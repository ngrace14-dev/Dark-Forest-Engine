function setCustomBackdropArt(dataUrl) {
    const imgEl = getEl('backdropImage');
    const procEl = getEl('proceduralCourtStage');
    const clearBtn = getEl('clearCustomArtBtn');
    GAME_STATE.customBackdropUrl = dataUrl || null;

    if (dataUrl && imgEl && procEl) {
        imgEl.src = dataUrl;
        imgEl.classList.remove('hidden');
        procEl.classList.add('hidden');
        if (clearBtn) clearBtn.classList.remove('hidden');
    } else if (imgEl && procEl) {
        imgEl.src = '';
        imgEl.classList.add('hidden');
        procEl.classList.remove('hidden');
        if (clearBtn) clearBtn.classList.add('hidden');
    }
}

function toggleDrawer(drawerId, show) {
    const drawer = getEl(drawerId);
    if (!drawer) return;
    if (show) {
        drawer.classList.remove('hidden');
    } else {
        drawer.classList.add('hidden');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initStandalonePWAManifest();
    runPackagingDiagnostics();
    loadCourtStats();
    refreshPackerBadge();
    renderCourtAndSkinSelectors();

    // Restore saved Rival & Board Skin preferences
    try {
        const savedRival = localStorage.getItem('runastefn_rival_id');
        const savedSkin = localStorage.getItem('runastefn_skin_id');
        if (savedRival) selectRival(savedRival, false, false);
        else selectRival('soren', false, false);
        if (savedSkin) applyBoardSkin(savedSkin, false);
        else applyBoardSkin('bog-oak', false);
    } catch (_) {
        selectRival('soren', true, false);
    }

    const insertBtn = getEl('insertModeBtn');
    const deleteBtn = getEl('deleteRuneBtn');
    const modeSelect = getEl('modeSelect');
    const difficultySelect = getEl('difficultySelect');
    const clockSelect = getEl('clockSelect');
    const newMatchBtn = getEl('newMatchBtn');
    const courierBtn = getEl('courierPassBtn');
    const lexiconBtn = getEl('lexiconDrawerBtn');
    const closeLexiconBtn = getEl('closeLexiconBtn');
    const lexiconModal = getEl('lexiconModal');
    const soundToggleBtn = getEl('soundToggleBtn');
    const hintToggleBtn = getEl('hintToggleBtn');
    const shuffleRackBtn = getEl('shuffleRackBtn');
    const resetRackOrderBtn = getEl('resetRackOrderBtn');
    const resetStatsBtn = getEl('resetStatsBtn');

    if (shuffleRackBtn) {
        shuffleRackBtn.addEventListener('click', () => {
            SoundFX.shuffle();
            const arr = [...GAME_STATE.rackOrder];
            for (let i = arr.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [arr[i], arr[j]] = [arr[j], arr[i]];
            }
            GAME_STATE.rackOrder = arr;
            GAME_STATE.isRackShuffled = true;
            if (resetRackOrderBtn) resetRackOrderBtn.classList.remove('hidden');
            renderFutharkKeyboard();
            setStatusToast('🔀 Shuffled your Elder Futhark tile rack.');
        });
    }

    if (resetRackOrderBtn) {
        resetRackOrderBtn.addEventListener('click', () => {
            SoundFX.select();
            GAME_STATE.rackOrder = Array.from({ length: 24 }, (_, i) => i);
            GAME_STATE.isRackShuffled = false;
            resetRackOrderBtn.classList.add('hidden');
            renderFutharkKeyboard();
            setStatusToast('Restored canonical Elder Futhark rack order.');
        });
    }

    if (difficultySelect) {
        difficultySelect.addEventListener('change', (e) => {
            GAME_STATE.difficulty = e.target.value;
            const label = e.target.options[e.target.selectedIndex].text;
            setStatusToast(`Rival AI rank set to ${label}.`);
        });
    }

    if (resetStatsBtn) {
        resetStatsBtn.addEventListener('click', () => {
            GAME_STATE.stats = { wins: 0, losses: 0, checkmates: 0 };
            try { localStorage.removeItem('runastefn_court_stats'); } catch (_) {}
            renderCourtStats();
            setStatusToast('High-Court duel ledger reset.');
        });
    }

    if (hintToggleBtn) {
        hintToggleBtn.addEventListener('click', () => {
            GAME_STATE.hintsEnabled = !GAME_STATE.hintsEnabled;
            hintToggleBtn.classList.toggle('border-emerald-400', GAME_STATE.hintsEnabled);
            hintToggleBtn.classList.toggle('text-emerald-300', GAME_STATE.hintsEnabled);
            renderFutharkKeyboard();
            setStatusToast(
                GAME_STATE.hintsEnabled
                    ? '💡 Runic Sight enabled: playable tiles on your rack are highlighted in emerald.'
                    : 'Runic Sight disabled.'
            );
        });
    }

    if (soundToggleBtn) {
        soundToggleBtn.addEventListener('click', () => {
            GAME_STATE.soundEnabled = !GAME_STATE.soundEnabled;
            soundToggleBtn.textContent = GAME_STATE.soundEnabled ? '🔊' : '🔇';
            if (GAME_STATE.soundEnabled) SoundFX.select();
        });
    }

    // Stage 2 Drawers & Custom Rival Portrait Art Controls
    const openCourtBtn = getEl('openCourtDrawerBtn');
    const closeCourtBtn = getEl('closeCourtDrawerBtn');
    const courtBackdrop = getEl('courtDrawerBackdrop');
    const openHistoryBtn = getEl('openHistoryDrawerBtn');
    const closeHistoryBtn = getEl('closeHistoryDrawerBtn');
    const historyBackdrop = getEl('historyDrawerBackdrop');
    const customArtInput = getEl('customArtInput');
    const clearCustomArtBtn = getEl('clearCustomArtBtn');
    const batchAssetInput = getEl('batchAssetInput');
    const exportPackagedAppBtn = getEl('exportPackagedAppBtn');

    if (batchAssetInput) {
        batchAssetInput.addEventListener('change', (e) => {
            if (e.target.files && e.target.files.length) {
                handleBatchAssetImport(e.target.files);
            }
        });
    }

    if (exportPackagedAppBtn) {
        exportPackagedAppBtn.addEventListener('click', () => {
            exportPackagedStandaloneApp();
        });
    }

    if (openCourtBtn) openCourtBtn.addEventListener('click', () => toggleDrawer('courtDrawer', true));
    if (closeCourtBtn) closeCourtBtn.addEventListener('click', () => toggleDrawer('courtDrawer', false));
    if (courtBackdrop) courtBackdrop.addEventListener('click', () => toggleDrawer('courtDrawer', false));

    if (openHistoryBtn) openHistoryBtn.addEventListener('click', () => toggleDrawer('historyDrawer', true));
    if (closeHistoryBtn) closeHistoryBtn.addEventListener('click', () => toggleDrawer('historyDrawer', false));
    if (historyBackdrop) historyBackdrop.addEventListener('click', () => toggleDrawer('historyDrawer', false));

    if (customArtInput) {
        customArtInput.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                if (ev.target && typeof ev.target.result === 'string') {
                    setCustomBackdropArt(ev.target.result);
                    setStatusToast(`Loaded custom rival artwork (${file.name}) onto the full-bleed stage.`, 'success');
                }
            };
            reader.readAsDataURL(file);
        });
    }

    if (clearCustomArtBtn) {
        clearCustomArtBtn.addEventListener('click', () => {
            setCustomBackdropArt(null);
            if (customArtInput) customArtInput.value = '';
            selectRival(GAME_STATE.rivalId, false, false);
            setStatusToast('Reverted backdrop to active High-Court rival portrait.');
        });
    }

    if (insertBtn) {
        insertBtn.addEventListener('click', () => {
            if (GAME_STATE.gameOver || GAME_STATE.turn !== 1 || GAME_STATE.isProcessingTurn) return;
            if (GAME_STATE.mode === 'race') {
                setStatusToast('Rune insertion is locked in Fledgling\'s Race mode.', 'error');
                return;
            }
            if (GAME_STATE.currentRunes.length >= 6) {
                setStatusToast('Stave has reached the 6-rune high-court maximum.', 'error');
                return;
            }
            GAME_STATE.insertMode = !GAME_STATE.insertMode;
            insertBtn.classList.toggle('ring-2', GAME_STATE.insertMode);
            insertBtn.classList.toggle('ring-amber-400', GAME_STATE.insertMode);
            renderActiveWord();
            setStatusToast(
                GAME_STATE.insertMode
                    ? 'Expansion socket armed: tap any rune tile on your rack to place it.'
                    : 'Expansion cancelled. Select a board tile to swap.'
            );
        });
    }

    if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
            if (GAME_STATE.gameOver || GAME_STATE.turn !== 1 || GAME_STATE.isProcessingTurn) return;
            if (GAME_STATE.mode === 'race') {
                setStatusToast('Rune deletion is locked in Fledgling\'s Race mode.', 'error');
                return;
            }
            if (GAME_STATE.currentRunes.length <= 3) {
                setStatusToast('Law I Bound: Staves cannot contract below 3 runes.', 'error');
                return;
            }
            const candidate = GAME_STATE.currentRunes.filter((_, idx) => idx !== GAME_STATE.selectedIndex);
            commitMove(candidate, 1);
        });
    }

    if (modeSelect) {
        modeSelect.addEventListener('change', (e) => {
            GAME_STATE.mode = e.target.value;
            initMatch(false);
        });
    }

    if (clockSelect) {
        clockSelect.addEventListener('change', (e) => {
            GAME_STATE.clockMode = e.target.value;
            startTurnTimer();
            setStatusToast(`Duel Clock switched to ${CLOCK_CONFIGS[GAME_STATE.clockMode].label}.`);
        });
    }

    if (newMatchBtn) {
        newMatchBtn.addEventListener('click', () => initMatch(true));
    }

    if (courierBtn) {
        courierBtn.addEventListener('click', () => {
            setStatusToast('📜 Courier Stave sealed and dispatched across the realm. Awaiting your next shift...', 'success');
        });
    }

    if (lexiconBtn) {
        lexiconBtn.addEventListener('click', openLexiconModal);
    }

    if (closeLexiconBtn) {
        closeLexiconBtn.addEventListener('click', closeLexiconModal);
    }

    if (lexiconModal) {
        lexiconModal.addEventListener('click', (e) => {
            if (e.target === lexiconModal) closeLexiconModal();
        });
    }

    const closeMatchEndBtn = getEl('closeMatchEndBtn');
    const rematchBtn = getEl('rematchBtn');
    const nextRivalBtn = getEl('nextRivalBtn');
    const matchEndModal = getEl('matchEndModal');

    if (closeMatchEndBtn) closeMatchEndBtn.addEventListener('click', closeMatchEndModal);
    if (rematchBtn) rematchBtn.addEventListener('click', () => initMatch(true));
    if (nextRivalBtn) nextRivalBtn.addEventListener('click', advanceToNextRival);
    if (matchEndModal) {
        matchEndModal.addEventListener('click', (e) => {
            if (e.target === matchEndModal) closeMatchEndModal();
        });
    }

    // Stage 3 (25% -> 50%): Keyboard Shortcuts for Desktop & Mobile External Keyboards
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeLexiconModal();
            closeMatchEndModal();
            toggleDrawer('courtDrawer', false);
            toggleDrawer('historyDrawer', false);
            return;
        }
        if (GAME_STATE.gameOver || GAME_STATE.turn !== 1 || GAME_STATE.isProcessingTurn) return;
        if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;

        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            SoundFX.select();
            GAME_STATE.insertMode = false;
            if (insertBtn) insertBtn.classList.remove('ring-2', 'ring-amber-400');
            GAME_STATE.selectedIndex = (GAME_STATE.selectedIndex - 1 + GAME_STATE.currentRunes.length) % GAME_STATE.currentRunes.length;
            renderActiveWord();
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            SoundFX.select();
            GAME_STATE.insertMode = false;
            if (insertBtn) insertBtn.classList.remove('ring-2', 'ring-amber-400');
            GAME_STATE.selectedIndex = (GAME_STATE.selectedIndex + 1) % GAME_STATE.currentRunes.length;
            renderActiveWord();
        } else if (/^[1-6]$/.test(e.key)) {
            const idx = Number(e.key) - 1;
            if (idx < GAME_STATE.currentRunes.length) {
                SoundFX.select();
                GAME_STATE.insertMode = false;
                if (insertBtn) insertBtn.classList.remove('ring-2', 'ring-amber-400');
                GAME_STATE.selectedIndex = idx;
                renderActiveWord();
            }
        } else if (e.key === '+' || e.key === '=') {
            if (insertBtn) insertBtn.click();
        } else if (e.key === 'Backspace' || e.key === 'Delete') {
            if (deleteBtn) deleteBtn.click();
        }
    });

    initMatch(false);
});
