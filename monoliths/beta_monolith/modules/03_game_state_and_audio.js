// === [MODULE: 03_game_state_and_audio.js] — Core State, 7-Part Kenshi Limbs, 48-Site Flesh-Ledger, Forces & WebAudio ===

const LIMB_KEYS = ['HEAD', 'CHEST', 'STOMACH', 'L_ARM', 'R_ARM', 'L_LEG', 'R_LEG'];

const GameState = {
    x: 0, z: 14, heading: Math.PI, speed: 0,
    camMode: 'ISO', // 'ISO' (25deg Classic Isometric) | 'OTS' (60deg Over-the-Shoulder)
    focusActive: false,
    sensoryVoid: false,
    classicCinema: false,
    fxSettings: {
        enabled: true,
        trailsEnabled: true,
        trailIntensity: 1.0,
        sparksEnabled: true,
        sparkIntensity: 1.0,
        hitStopEnabled: true,
        hitStopMs: 55,
        shakeEnabled: true,
        shakeScale: 1.0,
        swirlEnabled: true,
        hitFlashEnabled: true,
        bloodFxEnabled: true,
        swipeEnabled: true,
        swipePalette: 'gold',
        swipeArcWidth: 0.78,
        swipeTileRepeat: 2.2,
        shockwavesEnabled: true,
        animeImpactEnabled: false,
        lightningOnHit: false,
        damagePopupsEnabled: true,
        effectScale: 1.0,
        cinemaContrast: 1.58,
        cinemaBrightness: 0.94,
        cinemaSepia: 0.14,
        cinemaGrain: 0.35,
        cinemaVignette: 0.72
    },
    mode: 'OVERWORLD', // 'OVERWORLD' | 'QUARRY'
    day: 1, clock: 8.0, sunsetAuditedDay: 0, shiftCount: 0,
    hp: 100, maxHp: 100, ward: 100, hunger: 100, warmth: 100,
    koTimer: 0, wendigoForm: false, wendigoKillsNeeded: 3,
    limbs: { HEAD: 100, CHEST: 100, STOMACH: 100, L_ARM: 100, R_ARM: 100, L_LEG: 100, R_LEG: 100 },
    bleedingLimbs: 0,
    bodyRunes: { HEAD: 0, NECK: 0, CHEST: 0, L_ARM: 0, R_ARM: 0, LEGS: 0 },
    merkstaveCount: 0,
    foundationFireTimer: 0,
    tallies: 45, fuel: 2, storyDensity: 5,
    heat: 0, heatCheckpoint: 0, outfitUsed: false, quarryHours: 0,
    crowAwakened: true, orbMarkActive: false, shackleCooldown: 0,
    undercroftInspected: false, heraldOfSeed: false, epitaphTruthWitnessed: false,
    witnessedCosmologicalTruth: false, beaconShattered: false, siegeActive: false,
    siegeWave: 0, fractalBladeUnlocked: false, perfectBreakthrough: false,
    endgameState: null, // null | 'OUROBOROS' | 'CUSTODIAN' | 'BLACKOUT'
    houseFavor: Object.fromEntries(NOBLE_HOUSES_19.map(h => [h.id, h.favor])),
    talliesLedger: [
        RunicTallyEngine.mintSplitTally('aethel', 'ISSUE', 'BARRIER_FUEL', 12),
        RunicTallyEngine.mintSplitTally('shadowfen', 'BREW', 'PRE_FUEL_MATRIX', 10)
    ],
    dreamHistory: [],
    activeModal: null, // null | 'ATLAS' | 'FLESH' | 'CODEX' | 'SITE'
    activeTab: 'POEMS'
};

const BetaSFX = {
    ctx: null, enabled: true,
    init() {
        if (this.ctx || typeof window === 'undefined') return;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
    },
    tone(freq, dur = 0.08, type = 'triangle', vol = 0.08) {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, this.ctx.currentTime);
        g.gain.setValueAtTime(vol, this.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(); o.stop(this.ctx.currentTime + dur);
    },
    later(fn, ms) { if (this.ctx && typeof setTimeout === 'function') setTimeout(fn, ms); },
    blink() { this.tone(520, 0.07, 'sine', 0.09); this.later(() => this.tone(780, 0.09, 'sine', 0.06), 45); },
    carve() { this.tone(240, 0.12, 'sawtooth', 0.09); this.later(() => this.tone(480, 0.14, 'triangle', 0.08), 60); },
    shift() { this.tone(110, 0.35, 'sawtooth', 0.11); this.later(() => this.tone(82, 0.45, 'sine', 0.1), 120); },
    coin() { this.tone(660, 0.06, 'square', 0.06); this.later(() => this.tone(880, 0.08, 'square', 0.06), 55); }
};

const FX_SETTINGS_DEFAULT = Object.freeze({ ...GameState.fxSettings });
const FxSettingsStore = {
    storageKey: 'dark_forest_beta_fx_v1',
    load() {
        try {
            if (typeof localStorage !== 'undefined') {
                const raw = localStorage.getItem(this.storageKey);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (typeof parsed.classicCinema === 'boolean') GameState.classicCinema = parsed.classicCinema;
                    if (parsed.fxSettings && typeof parsed.fxSettings === 'object') {
                        Object.assign(GameState.fxSettings, FX_SETTINGS_DEFAULT, parsed.fxSettings);
                    }
                }
            }
        } catch (_) {}
        this.applyVisuals();
    },
    save() {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(this.storageKey, JSON.stringify({
                    classicCinema: Boolean(GameState.classicCinema),
                    fxSettings: GameState.fxSettings
                }));
            }
        } catch (_) {}
        this.applyVisuals();
    },
    reset() {
        GameState.classicCinema = false;
        Object.assign(GameState.fxSettings, FX_SETTINGS_DEFAULT);
        this.save();
    },
    applyVisuals() {
        if (typeof document === 'undefined') return;
        const wrap = document.getElementById('viewport-wrap');
        const overlay = document.getElementById('cinema-overlay');
        const fx = GameState.fxSettings;
        if (wrap) {
            wrap.classList?.toggle?.('classic-cinema', Boolean(GameState.classicCinema));
            wrap.style?.setProperty?.('--cinema-contrast', String(fx.cinemaContrast ?? 1.58));
            wrap.style?.setProperty?.('--cinema-brightness', String(fx.cinemaBrightness ?? 0.94));
            wrap.style?.setProperty?.('--cinema-sepia', String(fx.cinemaSepia ?? 0.14));
        }
        if (overlay) {
            overlay.classList?.toggle?.('hidden', !GameState.classicCinema);
            overlay.style?.setProperty?.('--cinema-grain', String(fx.cinemaGrain ?? 0.35));
            overlay.style?.setProperty?.('--cinema-vignette', String(fx.cinemaVignette ?? 0.72));
        }
    }
};
