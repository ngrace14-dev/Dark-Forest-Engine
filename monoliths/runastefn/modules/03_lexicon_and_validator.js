// =========================================================================
// STAGE 1 (25% -> 50%): EXPANDED LEXICON, HARDENED VALIDATOR & DUEL CLOCK
// =========================================================================
const LEXICON = Object.freeze({
    // 3-Rune Foundational Roots
    'ᚠᚢᚦ': { phonetic: 'F-U-TH', meaning: 'Primordial spark / root' },
    'ᚠᚨᚦ': { phonetic: 'F-A-TH', meaning: 'Embrace / fathom' },
    'ᚹᚨᚦ': { phonetic: 'W-A-TH', meaning: 'Ford / shallow crossing' },
    'ᚠᚨᚱ': { phonetic: 'F-A-R', meaning: 'Journey / passage' },
    'ᚹᚨᚱ': { phonetic: 'W-A-R', meaning: 'Wary / defense' },
    'ᚹᛟᚱ': { phonetic: 'W-O-R', meaning: 'Weary / spent spirit' },
    'ᚠᛟᚱ': { phonetic: 'F-O-R', meaning: 'Furrow / before' },
    'ᚦᛟᚱ': { phonetic: 'TH-O-R', meaning: 'Thunder / boldness' },
    'ᛒᚨᚱ': { phonetic: 'B-A-R', meaning: 'Barrow / bare' },
    'ᛒᛖᚱ': { phonetic: 'B-E-R', meaning: 'Bear / carry' },
    'ᚺᛖᚱ': { phonetic: 'H-E-R', meaning: 'Host / warband' },
    'ᚺᛖᛚ': { phonetic: 'H-E-L', meaning: 'Concealed realm / hall' },
    'ᚹᛖᛚ': { phonetic: 'W-E-L', meaning: 'Wellspring / fortune' },
    'ᛊᛟᛚ': { phonetic: 'S-O-L', meaning: 'Sun / hearth-light' },
    'ᛊᛟᚾ': { phonetic: 'S-O-N', meaning: 'Son / kinsman' },
    'ᛗᛟᚾ': { phonetic: 'M-O-N', meaning: 'Moon / mind' },
    'ᛗᚨᚾ': { phonetic: 'M-A-N', meaning: 'Mortal / thinker' },
    'ᛞᚨᚷ': { phonetic: 'D-A-G', meaning: 'Day / dawn' },
    'ᛚᚨᚷ': { phonetic: 'L-A-G', meaning: 'Law / water' },
    'ᚲᛁᚾ': { phonetic: 'K-I-N', meaning: 'Bloodline / clan' },
    'ᚲᛁᛜ': { phonetic: 'K-I-NG', meaning: 'Sovereign / chieftain' },
    'ᚱᛁᛜ': { phonetic: 'R-I-NG', meaning: 'Oath-ring / circle' },
    'ᛊᛁᛜ': { phonetic: 'S-I-NG', meaning: 'Chant / incantation' },
    'ᚹᛁᛜ': { phonetic: 'W-I-NG', meaning: 'Flight / omen-wing' },
    'ᚠᚢᚱ': { phonetic: 'F-U-R', meaning: 'Fire / pine-torch' },
    'ᚷᚢᚦ': { phonetic: 'G-U-TH', meaning: 'Battle-cry / deity' },
    'ᛒᚨᚦ': { phonetic: 'B-A-TH', meaning: 'Warming hearth-water' },
    'ᚹᛁᚦ': { phonetic: 'W-I-TH', meaning: 'Binding / against' },
    'ᛚᚨᚦ': { phonetic: 'L-A-TH', meaning: 'Summons / invitation' },
    'ᚠᚨᚾ': { phonetic: 'F-A-N', meaning: 'Fen / banner' },
    'ᛒᚨᚾ': { phonetic: 'B-A-N', meaning: 'Proclamation / curse' },
    'ᚠᛟᛚ': { phonetic: 'F-O-L', meaning: 'Foal / swift runner' },
    'ᚦᚨᚱ': { phonetic: 'TH-A-R', meaning: 'There / yonder post' },
    'ᚦᛟᚾ': { phonetic: 'TH-O-N', meaning: 'Thence / decree' },
    'ᛒᛖᚾ': { phonetic: 'B-E-N', meaning: 'Wound / prayer-boon' },
    'ᚺᚨᚱ': { phonetic: 'H-A-R', meaning: 'Hoary / high one' },
    'ᚺᚨᛚ': { phonetic: 'H-A-L', meaning: 'Mead-hall / stone' },
    'ᚹᚨᛚ': { phonetic: 'W-A-L', meaning: 'Slain / rampart' },
    'ᚹᛁᛚ': { phonetic: 'W-I-L', meaning: 'Resolve / desire' },
    'ᛊᚨᛚ': { phonetic: 'S-A-L', meaning: 'Great hall / tribute' },
    'ᛊᚢᚾ': { phonetic: 'S-U-N', meaning: 'True sun / south' },
    'ᛗᛟᛞ': { phonetic: 'M-O-D', meaning: 'Courage / wrathful spirit' },
    'ᚹᛟᛞ': { phonetic: 'W-O-D', meaning: 'Frenzy / inspiration' },
    'ᚹᛁᚾ': { phonetic: 'W-I-N', meaning: 'Joy / kinsman-friend' },
    'ᚲᛖᚾ': { phonetic: 'K-E-N', meaning: 'Torch / lore-sight' },
    'ᚱᚢᚾ': { phonetic: 'R-U-N', meaning: 'Mystery / carved whisper' },
    'ᛊᛟᛜ': { phonetic: 'S-O-NG', meaning: 'Ballad / skaldic lay' },

    // 4-Rune Tactical Staves
    'ᚹᚨᚱᛞ': { phonetic: 'W-A-R-D', meaning: 'Guardian / watch' },
    'ᚹᛟᚱᛞ': { phonetic: 'W-O-R-D', meaning: 'Spoken oath / decree' },
    'ᚠᛟᚱᛞ': { phonetic: 'F-O-R-D', meaning: 'River crossing' },
    'ᚺᚨᚱᛞ': { phonetic: 'H-A-R-D', meaning: 'Unyielding / stern' },
    'ᚺᚨᚾᛞ': { phonetic: 'H-A-N-D', meaning: 'Grip / pledge' },
    'ᛚᚨᚾᛞ': { phonetic: 'L-A-N-D', meaning: 'Domain / estate' },
    'ᛒᚨᚾᛞ': { phonetic: 'B-A-N-D', meaning: 'Fetter / fellowship' },
    'ᛒᛟᚾᛞ': { phonetic: 'B-O-N-D', meaning: 'Yeoman / binding tie' },
    'ᚺᛖᛚᛗ': { phonetic: 'H-E-L-M', meaning: 'Crown / rudder' },
    'ᚺᛟᛚᛗ': { phonetic: 'H-O-L-M', meaning: 'Islet / dueling ground' },
    'ᚺᛟᛚᛞ': { phonetic: 'H-O-L-D', meaning: 'Stronghold / loyalty' },
    'ᚷᛟᛚᛞ': { phonetic: 'G-O-L-D', meaning: 'Tribute / treasure' },
    'ᚠᛟᛚᚲ': { phonetic: 'F-O-L-K', meaning: 'People / retinue' },
    'ᚹᛟᛚᚠ': { phonetic: 'W-O-L-F', meaning: 'Outlaw / predator' },
    'ᛒᛖᚱᚷ': { phonetic: 'B-E-R-G', meaning: 'Mountain / refuge' },
    'ᛒᚢᚱᚷ': { phonetic: 'B-U-R-G', meaning: 'Fortified borough' },
    'ᛒᚱᛁᛜ': { phonetic: 'B-R-I-NG', meaning: 'Offer / carry forth' },
    'ᚱᚢᚾᚨ': { phonetic: 'R-U-N-A', meaning: 'Whispered secret / rune' },
    'ᛗᚨᚾᚨ': { phonetic: 'M-A-N-A', meaning: 'Ancestral memory' },
    'ᚠᚨᚱᚨ': { phonetic: 'F-A-R-A', meaning: 'Wayfarer / expedition' },
    'ᚹᚨᚱᚾ': { phonetic: 'W-A-R-N', meaning: 'Heed / foreboding' },
    'ᛒᚨᚱᚾ': { phonetic: 'B-A-R-N', meaning: 'Child / heir of the hall' },
    'ᚺᛖᚱᛞ': { phonetic: 'H-E-R-D', meaning: 'Flock / retinue guard' },
    'ᚹᛖᛚᛞ': { phonetic: 'W-E-L-D', meaning: 'Wield / command' },
    'ᛊᛟᛚᛞ': { phonetic: 'S-O-L-D', meaning: 'Paid retainer / wage' },
    'ᛊᚨᚾᛞ': { phonetic: 'S-A-N-D', meaning: 'Shore / hourglass grit' },
    'ᛒᛟᛚᛞ': { phonetic: 'B-O-L-D', meaning: 'Daring / noble-hearted' },
    'ᚠᛟᚱᛗ': { phonetic: 'F-O-R-M', meaning: 'Shape / rite' },
    'ᚹᛟᚱᛗ': { phonetic: 'W-O-R-M', meaning: 'Serpent / wyrm' },
    'ᚹᚱᚨᚦ': { phonetic: 'W-R-A-TH', meaning: 'Fury / twisted wrath' },

    // 5- and 6-Rune High-Court Endgame Compounds
    'ᛒᚱᚨᚾᛞ': { phonetic: 'B-R-A-N-D', meaning: 'Torch / tempered blade' },
    'ᚷᚱᚨᚾᛞ': { phonetic: 'G-R-A-N-D', meaning: 'Gravel / broad shore' },
    'ᛊᛏᚱᚨᚾᛞ': { phonetic: 'S-T-R-A-N-D', meaning: 'Coastline / thread (High-leverage 6-rune lock)' },
    'ᛊᚹᛟᚱᛞ': { phonetic: 'S-W-O-R-D', meaning: 'Longsword / judgement' },
    'ᛊᚹᚨᚱᛞ': { phonetic: 'S-W-A-R-D', meaning: 'Turf / ancestral soil' },
    'ᛊᛏᛟᚱᛗ': { phonetic: 'S-T-O-R-M', meaning: 'Tempest / assault' },
    'ᚹᚱᚨᛁᚦ': { phonetic: 'W-R-A-I-TH', meaning: 'Specter / shadow-oath' },
    'ᛊᚲᚨᛚᛞ': { phonetic: 'S-K-A-L-D', meaning: 'Court poet / chronicler' },
    'ᛊᚲᛁᛚᛞ': { phonetic: 'S-K-I-L-D', meaning: 'Shield / heraldic crest' },
    'ᚦᚱᛟᚾᚷ': { phonetic: 'TH-R-O-NG', meaning: 'Press of nobles / crowd' },
    'ᚦᚱᛟᚾᛖ': { phonetic: 'TH-R-O-N-E', meaning: 'High seat / sovereignty' },
    'ᚹᛁᛉᛞᛟᛗ': { phonetic: 'W-I-Z-D-O-M', meaning: 'Lore-mastery / foresight' },
    'ᚠᚱᛁᛞᛟᛗ': { phonetic: 'F-R-I-D-O-M', meaning: 'Peace-right / autonomy' }
});

const VALID_GLYPH_SET = new Set(ELDER_FUTHARK.map(r => r.glyph));
const RUNE_META_MAP = Object.freeze(
    ELDER_FUTHARK.reduce((acc, item) => {
        acc[item.glyph] = item;
        return acc;
    }, {})
);

// Checks whether adjacent identical consonants violate the No-Double-Consonant Law
function hasDoubleConsonant(runeArray) {
    if (!Array.isArray(runeArray)) return true;
    for (let i = 0; i < runeArray.length - 1; i++) {
        const curr = RUNE_META_MAP[runeArray[i]];
        const next = RUNE_META_MAP[runeArray[i + 1]];
        if (!curr || !next) return true;
        if (curr.type === 'C' && curr.glyph === next.glyph) {
            return true;
        }
    }
    return false;
}

// Verifies Levenshtein edit distance === 1 (substitution, insertion, or deletion)
function isSingleRuneShift(prevArr, nextArr) {
    if (!Array.isArray(prevArr) || !Array.isArray(nextArr)) return false;
    const lenDiff = Math.abs(prevArr.length - nextArr.length);
    if (lenDiff > 1) return false;

    if (lenDiff === 0) {
        let diffs = 0;
        for (let i = 0; i < prevArr.length; i++) {
            if (prevArr[i] !== nextArr[i]) diffs++;
        }
        return diffs === 1;
    }

    const shorter = prevArr.length < nextArr.length ? prevArr : nextArr;
    const longer = prevArr.length < nextArr.length ? nextArr : prevArr;
    let i = 0;
    let j = 0;
    let skipped = false;

    while (i < shorter.length && j < longer.length) {
        if (shorter[i] === longer[j]) {
            i++;
            j++;
        } else {
            if (skipped) return false;
            skipped = true;
            j++;
        }
    }
    return true;
}

// Deterministic 5-step validation pipeline with try/catch hardening
function validateMove(candidateArr, currentArr = GAME_STATE.currentRunes, visitedSet = GAME_STATE.visited) {
    try {
        if (!Array.isArray(candidateArr)) {
            return { valid: false, reason: 'Malformed rune stave sequence.' };
        }

        // Check 1: Bounds & Valid Elder Futhark glyphs
        if (candidateArr.length < 3 || candidateArr.length > 6) {
            return { valid: false, reason: 'Stave must contain between 3 and 6 Elder Futhark runes.' };
        }
        if (GAME_STATE.mode === 'race' && candidateArr.length !== GAME_STATE.targetRunes.length) {
            return { valid: false, reason: `Fledgling's Race locks stave length at ${GAME_STATE.targetRunes.length} runes.` };
        }
        for (const g of candidateArr) {
            if (!VALID_GLYPH_SET.has(g)) {
                return { valid: false, reason: `Unknown glyph "${g}" outside Elder Futhark.` };
            }
        }

        // Check 2: Single-Rune Mutation (Edit Distance = 1)
        if (!isSingleRuneShift(currentArr, candidateArr)) {
            return { valid: false, reason: 'Law I Violation: Alter, insert, or delete exactly ONE rune.' };
        }

        // Check 3: No Double Consonants
        if (hasDoubleConsonant(candidateArr)) {
            return { valid: false, reason: 'Law II Violation: Consecutive identical consonants are forbidden.' };
        }

        const wordStr = candidateArr.join('');

        // Check 4: Non-Repetition of Staves
        if (visitedSet.has(wordStr)) {
            return { valid: false, reason: `Law III Violation: "${wordStr}" was already etched into this match's ledger.` };
        }

        // Check 5: Canonical Lexicon Presence
        const entry = LEXICON[wordStr];
        if (!entry) {
            return { valid: false, reason: `"${wordStr}" is not recognized in the Elder Futhark phonetic corpus.` };
        }

        return { valid: true, wordStr, entry };
    } catch (err) {
        console.error('[Rúnastefn] Validation pipeline error:', err);
        return { valid: false, reason: 'Internal validation fault. Please try another rune.' };
    }
}

// Computes all legal unvisited single-rune shifts from any stave (Out-Degree Valence)
function getLegalNeighbors(runeArr = GAME_STATE.currentRunes, visitedSet = GAME_STATE.visited) {
    const neighbors = [];
    try {
        for (const wordStr of Object.keys(LEXICON)) {
            if (visitedSet.has(wordStr)) continue;
            const candidateArr = Array.from(wordStr);
            if (GAME_STATE.mode === 'race' && candidateArr.length !== GAME_STATE.targetRunes.length) continue;
            if (!hasDoubleConsonant(candidateArr) && isSingleRuneShift(runeArr, candidateArr)) {
                neighbors.push({
                    wordStr,
                    runes: candidateArr,
                    phonetic: LEXICON[wordStr].phonetic,
                    meaning: LEXICON[wordStr].meaning
                });
            }
        }
    } catch (err) {
        console.error('[Rúnastefn] Graph neighbor scan failed:', err);
    }
    return neighbors;
}

// Duel Candle Timer Engine (Live Blitz / Tavern Standard / Async Courier)
function stopTurnTimer() {
    if (GAME_STATE.timerInterval) {
        clearInterval(GAME_STATE.timerInterval);
        GAME_STATE.timerInterval = null;
    }
}

function updateTimerDisplay() {
    const timerDisplay = getEl('timerDisplay');
    const timerBar = getEl('timerBar');
    const clockModeTag = getEl('clockModeTag');
    const courierBtn = getEl('courierPassBtn');
    const cfg = CLOCK_CONFIGS[GAME_STATE.clockMode] || CLOCK_CONFIGS.standard;

    if (clockModeTag) clockModeTag.textContent = cfg.label;

    if (!cfg.seconds) {
        if (timerDisplay) timerDisplay.textContent = 'ASYNC';
        if (timerBar) {
            timerBar.style.width = '100%';
            timerBar.className = 'h-full bg-emerald-500 transition-all duration-500';
        }
        if (courierBtn) courierBtn.classList.remove('hidden');
        return;
    }

    if (courierBtn) courierBtn.classList.add('hidden');
    const mins = String(Math.floor(GAME_STATE.secondsRemaining / 60)).padStart(2, '0');
    const secs = String(GAME_STATE.secondsRemaining % 60).padStart(2, '0');
    if (timerDisplay) timerDisplay.textContent = `${mins}:${secs}`;

    if (timerBar) {
        const pct = Math.max(0, Math.min(100, (GAME_STATE.secondsRemaining / cfg.seconds) * 100));
        timerBar.style.width = `${pct}%`;
        timerBar.className = pct <= 25
            ? 'h-full bg-rose-500 transition-all duration-500'
            : 'h-full bg-amber-500 transition-all duration-500';
    }
}

function handleTimeOut() {
    stopTurnTimer();
    if (GAME_STATE.gameOver) return;
    GAME_STATE.gameOver = true;
    const playerWon = GAME_STATE.turn !== 1;
    recordMatchOutcome(playerWon, false);
    const rivalName = getActiveRival().name;
    const loser = GAME_STATE.turn === 1 ? 'Lord Valen (You)' : rivalName;
    const winner = GAME_STATE.turn === 1 ? rivalName : 'Lord Valen (You)';
    updatePlayerCards();
    const msg = `⏳ The Duel Candle burned out on ${loser}! Victory awarded to ${winner} by Law IV Forfeit.`;
    setStatusToast(msg, 'victory');
    openMatchEndModal(playerWon, 'Law IV Candle Forfeit', msg);
}

function startTurnTimer() {
    stopTurnTimer();
    const cfg = CLOCK_CONFIGS[GAME_STATE.clockMode] || CLOCK_CONFIGS.standard;
    GAME_STATE.secondsRemaining = cfg.seconds || 0;
    updateTimerDisplay();

    if (!cfg.seconds || GAME_STATE.gameOver) return;

    GAME_STATE.timerInterval = setInterval(() => {
        if (GAME_STATE.gameOver) {
            stopTurnTimer();
            return;
        }
        GAME_STATE.secondsRemaining--;
        updateTimerDisplay();
        if (GAME_STATE.secondsRemaining <= 0) {
            handleTimeOut();
        }
    }, 1000);
}
