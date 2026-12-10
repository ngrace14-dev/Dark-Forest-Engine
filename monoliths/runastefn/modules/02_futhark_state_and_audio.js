// =========================================================================
// STAGE 1 (0% -> 25%): HARDENED CORE DATA STRUCTURES & STATE ENGINE
// =========================================================================
const ELDER_FUTHARK = Object.freeze([
    { glyph: 'ᚠ', phoneme: 'F', name: 'Fehu', type: 'C', points: 2 },
    { glyph: 'ᚢ', phoneme: 'U', name: 'Uruz', type: 'V', points: 1 },
    { glyph: 'ᚦ', phoneme: 'TH', name: 'Thurisaz', type: 'C', points: 3 },
    { glyph: 'ᚨ', phoneme: 'A', name: 'Ansuz', type: 'V', points: 1 },
    { glyph: 'ᚱ', phoneme: 'R', name: 'Raidho', type: 'C', points: 1 },
    { glyph: 'ᚲ', phoneme: 'K', name: 'Kenaz', type: 'C', points: 2 },
    { glyph: 'ᚷ', phoneme: 'G', name: 'Gebo', type: 'C', points: 2 },
    { glyph: 'ᚹ', phoneme: 'W', name: 'Wunjo', type: 'C', points: 2 },
    { glyph: 'ᚺ', phoneme: 'H', name: 'Hagalaz', type: 'C', points: 2 },
    { glyph: 'ᚾ', phoneme: 'N', name: 'Nauthiz', type: 'C', points: 1 },
    { glyph: 'ᛁ', phoneme: 'I', name: 'Isa', type: 'V', points: 1 },
    { glyph: 'ᛃ', phoneme: 'J', name: 'Jera', type: 'C', points: 4 },
    { glyph: 'ᛇ', phoneme: 'EI', name: 'Eihwaz', type: 'V', points: 3 },
    { glyph: 'ᛈ', phoneme: 'P', name: 'Perthro', type: 'C', points: 4 },
    { glyph: 'ᛉ', phoneme: 'Z', name: 'Algiz', type: 'C', points: 4 },
    { glyph: 'ᛊ', phoneme: 'S', name: 'Sowilo', type: 'C', points: 1 },
    { glyph: 'ᛏ', phoneme: 'T', name: 'Tiwaz', type: 'C', points: 1 },
    { glyph: 'ᛒ', phoneme: 'B', name: 'Berkano', type: 'C', points: 2 },
    { glyph: 'ᛖ', phoneme: 'E', name: 'Ehwaz', type: 'V', points: 1 },
    { glyph: 'ᛗ', phoneme: 'M', name: 'Mannaz', type: 'C', points: 2 },
    { glyph: 'ᛚ', phoneme: 'L', name: 'Laguz', type: 'C', points: 1 },
    { glyph: 'ᛜ', phoneme: 'NG', name: 'Ingwaz', type: 'C', points: 4 },
    { glyph: 'ᛞ', phoneme: 'D', name: 'Dagaz', type: 'C', points: 2 },
    { glyph: 'ᛟ', phoneme: 'O', name: 'Othala', type: 'V', points: 1 }
]);

// Curated starting anchors & race pairs for replayability
const ANCHOR_SCENARIOS = Object.freeze([
    { anchor: ['ᚠ', 'ᚢ', 'ᚦ'], target: ['ᚹ', 'ᛟ', 'ᚱ'], label: 'F-U-TH → W-O-R' },
    { anchor: ['ᛒ', 'ᚨ', 'ᚱ'], target: ['ᚺ', 'ᛖ', 'ᛚ'], label: 'B-A-R → H-E-L' },
    { anchor: ['ᛊ', 'ᛟ', 'ᛚ'], target: ['ᛗ', 'ᚨ', 'ᚾ'], label: 'S-O-L → M-A-N' },
    { anchor: ['ᚲ', 'ᛁ', 'ᚾ'], target: ['ᛊ', 'ᛟ', 'ᛜ'], label: 'K-I-N → S-O-NG' }
]);

const CLOCK_CONFIGS = Object.freeze({
    standard: { seconds: 90, label: '90s / Turn' },
    blitz: { seconds: 30, label: '30s / Turn' },
    async: { seconds: null, label: 'Courier Mode' }
});

const GAME_STATE = {
    mode: 'attrition',        // 'attrition' | 'race'
    difficulty: 'courtier',   // 'novice' | 'courtier' | 'grandmaster'
    clockMode: 'standard',    // 'standard' | 'blitz' | 'async'
    rivalId: 'soren',         // Active Rival Portrait ID (01-20)
    skinId: 'bog-oak',        // Active Board Skin ID (01-10)
    customBackdropUrl: null,  // Optional user-loaded local/custom portrait URL
    anchorRunes: ['ᚠ', 'ᚢ', 'ᚦ'],
    currentRunes: ['ᚠ', 'ᚢ', 'ᚦ'],
    targetRunes: ['ᚹ', 'ᛟ', 'ᚱ'],
    selectedIndex: 0,
    insertMode: false,
    turn: 1,                  // 1 = Player, 2 = Rival AI
    isProcessingTurn: false,  // Re-entrancy lock against double clicks / race conditions
    draughts: { 1: 0, 2: 0 },
    visited: new Set(['ᚠᚢᚦ']),
    history: [],              // Stores { player, wordStr, phonetic, meaning, valence }
    timerInterval: null,
    secondsRemaining: 90,
    gameOver: false,
    soundEnabled: true,
    hintsEnabled: false,
    rackOrder: Array.from({ length: 24 }, (_, i) => i),
    isRackShuffled: false,
    stats: { wins: 0, losses: 0, checkmates: 0 }
};

// =========================================================================
// STAGE 3 (0% -> 25%): PROCEDURAL WEB AUDIO SYNTHESIZER (ZERO EXTERNAL URLS)
// =========================================================================
const SoundFX = (() => {
    let ctx = null;
    function ensureCtx() {
        if (!GAME_STATE.soundEnabled) return null;
        if (!ctx && (window.AudioContext || window.webkitAudioContext)) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            ctx = new AudioCtx();
        }
        if (ctx && ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        return ctx;
    }
    function playTone(freq, type, duration, gainVal = 0.08, endFreq = null) {
        try {
            const ac = ensureCtx();
            if (!ac) return;
            const osc = ac.createOscillator();
            const gain = ac.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, ac.currentTime);
            if (endFreq) {
                osc.frequency.exponentialRampToValueAtTime(endFreq, ac.currentTime + duration);
            }
            gain.gain.setValueAtTime(gainVal, ac.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
            osc.connect(gain);
            gain.connect(ac.destination);
            osc.start();
            osc.stop(ac.currentTime + duration);
        } catch (_) {}
    }
    return {
        select: () => playTone(320, 'triangle', 0.07, 0.05, 420),
        shuffle: () => {
            playTone(260, 'triangle', 0.05, 0.05, 340);
            setTimeout(() => playTone(310, 'triangle', 0.05, 0.05, 390), 45);
            setTimeout(() => playTone(370, 'triangle', 0.06, 0.05, 450), 90);
        },
        etch: () => {
            playTone(220, 'sine', 0.16, 0.09, 440);
            setTimeout(() => playTone(554.37, 'triangle', 0.22, 0.06), 60);
        },
        error: () => playTone(140, 'sawtooth', 0.22, 0.07, 85),
        victory: () => {
            playTone(392.0, 'triangle', 0.25, 0.09);
            setTimeout(() => playTone(493.88, 'triangle', 0.25, 0.09), 110);
            setTimeout(() => playTone(587.33, 'triangle', 0.45, 0.11), 220);
        }
    };
})();

// Safe DOM lookup helper to prevent null-reference crashes
function getEl(id) {
    const el = document.getElementById(id);
    if (!el) {
        console.warn(`[Rúnastefn] Missing DOM node: #${id}`);
    }
    return el;
}

function getActiveRival() {
    return RIVAL_ROSTER.find(r => r.id === GAME_STATE.rivalId) || RIVAL_ROSTER[0];
}

function loadCourtStats() {
    try {
        const raw = localStorage.getItem('runastefn_court_stats');
        if (raw) {
            const parsed = JSON.parse(raw);
            GAME_STATE.stats = {
                wins: Number(parsed.wins) || 0,
                losses: Number(parsed.losses) || 0,
                checkmates: Number(parsed.checkmates) || 0
            };
        }
    } catch (_) {}
    renderCourtStats();
}

function recordMatchOutcome(playerWon, wasCheckmate = false) {
    if (playerWon) {
        GAME_STATE.stats.wins += 1;
        if (wasCheckmate) GAME_STATE.stats.checkmates += 1;
    } else {
        GAME_STATE.stats.losses += 1;
    }
    try {
        localStorage.setItem('runastefn_court_stats', JSON.stringify(GAME_STATE.stats));
    } catch (_) {}
    renderCourtStats();
}

function renderCourtStats() {
    const summary = getEl('courtStatsSummary');
    if (summary) {
        const { wins, losses, checkmates } = GAME_STATE.stats;
        summary.textContent = `${wins} Wins · ${losses} Losses · ${checkmates} Checkmates`;
    }
}
