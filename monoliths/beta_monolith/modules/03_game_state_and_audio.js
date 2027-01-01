// === [MODULE: 03_game_state_and_audio.js] — Core State, 7-Part Kenshi Limbs, 48-Site Flesh-Ledger, Forces & WebAudio ===

const LIMB_KEYS = ['HEAD', 'CHEST', 'STOMACH', 'L_ARM', 'R_ARM', 'L_LEG', 'R_LEG'];

// Testing controls (advance a day, claim any item, the model forge) only show when the address ends in ?dev
const DFE_DEV = typeof location !== 'undefined' && /[?&]dev\b/.test(location.search);

// how long a day and a night take, in real minutes
const DAY_MINUTES = 24;

const GameState = {
    openingPending: false,
    title: '',
    lostArm: false,
    guild: null,
    playerAutoDodge: false,
    markedWendigo: null,
    x: 0, z: 14, y: 0, heading: Math.PI, speed: 0,
    vx: 0, vy: 0, vz: 0,
    onGround: true, onWall: false, wallSide: 0,
    wallNormal: { x: 0, z: 0 }, lastWallNormal: { x: 1, z: 0 },
    coyoteTimer: 0, wallTilt: 0, speedFov: 60, jumpQueued: false,
    jumpHeld: false, jumpReleased: false, jumpScaleX: 1, jumpScaleY: 1,
    speedBuffMult: 1.0, speedBuffTimer: 0, wagonsPassed: 0,
    baseBuildingUnlocked: false, buildMode: false, buildType: 'shack', buildRot: 0,
    tavernUnlocked: false, hasAncientTome: false,
    weaveState: (typeof WeaveEngine !== 'undefined' ? WeaveEngine.createWeaveState() : null),
    storyCascade: null,
    storyCascadeHistory: [],
    camMode: 'ISO', // 'ISO' (25deg Classic Isometric) | 'OTS' (60deg Over-the-Shoulder)
    camYaw: Math.PI,
    camPitch: 0.08,
    camZoom: 0.72,
    _camDragging: false,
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
        cinemaVignette: 0.72,
        weatherMode: 'clear',
        weatherIntensity: 1.0,
        weatherAudio: false,
        explosionSize: 1.2,
        explosionBrightness: 1.5,
        explosionColor: '#ff7a1a',
        windStrength: 1.05,
        gustStrength: 0.65,
        rootFlare: 1.35,
        buttressLobes: 7,
        stripCount: 6,
        hitboxesEnabled: false,
        impactFrameEnabled: false,
        splatterDecalsEnabled: true,
        mercyFramesEnabled: false,
        lowHealthVignetteEnabled: true,
        oreCracksEnabled: true,
        oreGlintsEnabled: true,
        bossMercyEnabled: true,
        levelUpJuiceEnabled: true,
        jumpPreset: 'natural',
        traversalPreset: 'heroSprint',
        jumpSquashEnabled: true,
        jumpDoubleEnabled: true,
        jumpHangEnabled: true,
        speedFovEnabled: true,
        speedLinesEnabled: true,
        speedCamLagEnabled: true,
        speedWagonWhooshEnabled: true,
        speedWindAudioEnabled: true,
        placeGhost: true,
        placeDrop: true,
        placeDust: true,
        placeSound: true,
        placeNeighbors: true,
        dialogueTypewriter: true,
        dialoguePauses: true,
        dialogueSound: true,
        dialogueEffects: true,
        dialogueSpeaker: true,
        planarShadowsEnabled: false,
        groundDebugGrid: false,
        groundTrailMode: 'off',
        qualityTier: (typeof window !== 'undefined' && window.DFE_LITE) ? 'low' : 'auto',
        followCamMode: 'auto',
        followCamDebug: false,
        skyEnabled: true,
        skySyncClock: true,
        skyLocation: 'fairbanks',
        skyLat: 64.8378,
        skyLon: -147.7164,
        skyDoy: 355,
        skyHour: 23.5,
        skyKp: 5.5,
        skyAuroraPalette: 'classic',
        skyAuroraBright: 1.15,
        skyMilkyWay: 1.0,
        skyStarExposure: 1.25,
        skyMoonScale: 2.2,
        skyFlareIntensity: 1.15,
        skyFlareMode: 0,
        skyConstellations: true,
        skyStarLabels: true,
        skyGrid: false,
        skyCompass: false,
        highwayStoneType: 'runic_seamless',
        shoulderExoVisible: false,
        shoulderExoMode: 'scissor',
        scapulaRhythm: 1.0,
        aspectStrength: 1.0,
        aspectSouthHemi: false,
        aspectDebug: false,
        skyNebulaMode: 'equi',
        autoRemeshTextures: true,
        remeshDisplacement: 0.022,
        playerBodyFrame: 'standard',
        femaleShaderMode: 'carbonMode',
        femaleLoopsVisible: false,
        femaleStruct: null
    },
    mode: 'OVERWORLD', // 'OVERWORLD' | 'QUARRY'
    day: 1, clock: 8.0, sunsetAuditedDay: 0, shiftCount: 0,
    hp: 100, maxHp: 100, ward: 100, maxWard: 100, hunger: 100, warmth: 100,
    _staminaExhausted: false, _staminaRegenDelay: 0, _attackLockTimer: 0, _pendingStrikeHit: null,
    level: 1, xp: 0, xpToNext: 100, str: 12, spdStat: 6,
    koTimer: 0, down: false, downTime: 0, bleed: 0, dead: false, wendigoForm: false, vampire: false, starveSince: 0, villageFuel: null, fuelClock: 0, ambushed: null, convoyGuard: null, raidIntel: null, raidWatched: 0, sentence: null, sworn: false, berserker: false, feralSince: 0, lastFed: 0,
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
    activeModal: null, // null | 'MASTER_MENU' | 'ATLAS' | 'FLESH' | 'CODEX' | 'SITE' | 'SETTINGS'
    activeTab: 'POEMS',
    masterSection: 'INVENTORY', // 'CHARACTER' | 'INVENTORY' | 'MAGIC' | 'WORLD'
    charSubTab: 'STATUS',       // 'STATUS' | 'SKILLS' | 'FLESH' | 'HOUSES'
    itemFilter: 'ALL',          // 'ALL' | 'WEAPONS' | 'APPAREL' | 'CONSUMABLES' | 'RELICS' | 'CATALOG'
    itemSearch: '',
    magicFilter: 'ALL',         // 'ALL' | 'DESTRUCTION' | 'VOID_ALTERATION' | 'SHADOW_LIGHT' | 'CONJURATION' | 'ACTIVE'
    skillFilter: 'ALL',         // 'ALL' | 'CORE' | 'COMBAT' | 'JOB'
    loadout: (typeof ItemAndMagicCatalog !== 'undefined' ? ItemAndMagicCatalog.createDefaultLoadoutState() : null)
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
    // a long rising then falling call, with a second voice a little flat of the first
    howl() {
        if (!this.ctx || !this.enabled) return;
        const t = this.ctx.currentTime;
        for (const [detune, delay] of [[1, 0], [0.97, 0.35]]) {
            const o = this.ctx.createOscillator(), g = this.ctx.createGain(), at = t + delay;
            o.type = 'sine';
            o.frequency.setValueAtTime(220 * detune, at);
            o.frequency.exponentialRampToValueAtTime(520 * detune, at + 0.45);
            o.frequency.linearRampToValueAtTime(480 * detune, at + 1.4);
            o.frequency.exponentialRampToValueAtTime(260 * detune, at + 2.2);
            g.gain.setValueAtTime(0.001, at);
            g.gain.exponentialRampToValueAtTime(0.07, at + 0.3);
            g.gain.setValueAtTime(0.07, at + 1.4);
            g.gain.exponentialRampToValueAtTime(0.001, at + 2.2);
            o.connect(g); g.connect(this.ctx.destination);
            o.start(at); o.stop(at + 2.25);
        }
    },
    coin() { this.tone(660, 0.06, 'square', 0.06); this.later(() => this.tone(880, 0.08, 'square', 0.06), 55); },
    playSwing(pitch = 1.0, juicySwipe = true) {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
        osc.type = 'triangle'; osc.frequency.setValueAtTime(240 * pitch, now); osc.frequency.exponentialRampToValueAtTime(75 * pitch, now + 0.15);
        gain.gain.setValueAtTime(0.11, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(gain).connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.16);
        if (juicySwipe) {
            const dur = 0.16, len = Math.floor(this.ctx.sampleRate * dur), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(Math.sin((i / len) * Math.PI), 1.4);
            const src = this.ctx.createBufferSource(); src.buffer = buf;
            const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2; bp.frequency.setValueAtTime(650 * pitch, now); bp.frequency.exponentialRampToValueAtTime(2500 * pitch, now + dur * 0.65);
            const ng = this.ctx.createGain(); ng.gain.setValueAtTime(0.20, now); ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
            src.connect(bp).connect(ng).connect(this.ctx.destination); src.start(now);
        }
    },
    playWhack(weight = 1.05) {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(190 / Math.sqrt(weight), now); osc.frequency.exponentialRampToValueAtTime(38, now + 0.13);
        gain.gain.setValueAtTime(0.36, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(gain).connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.15);
        const len = Math.floor(this.ctx.sampleRate * 0.06), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
        const noise = this.ctx.createBufferSource(); noise.buffer = buf;
        const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 1400;
        const nGain = this.ctx.createGain(); nGain.gain.value = 0.28;
        noise.connect(filter).connect(nGain).connect(this.ctx.destination); noise.start(now);
    },
    playClink(progress = 0) {
        if (!this.enabled) return;
        this.init(); if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        const now = this.ctx.currentTime, p = 1 + progress * 0.35;
        const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
        osc.type = 'triangle'; osc.frequency.setValueAtTime(360 * p, now); osc.frequency.exponentialRampToValueAtTime(120 * p, now + 0.08);
        g.gain.setValueAtTime(0.24, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.connect(g).connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.095);
    },
    playParryClang(isPerfect = false) {
        if (!this.enabled) return;
        this.init(); if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        const now = this.ctx.currentTime;
        (isPerfect ? [1980, 2970] : [1760, 2640]).forEach((f, idx) => {
            const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
            osc.type = 'triangle'; osc.frequency.setValueAtTime(f, now);
            g.gain.setValueAtTime(idx === 0 ? 0.2 : 0.1, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
            osc.connect(g).connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.45);
        });
    },
    playHeartbeat() {
        if (!this.enabled) return;
        this.init(); if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        const now = this.ctx.currentTime;
        [0, 0.22].forEach((off, idx) => {
            const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
            osc.type = 'sine'; const t = now + off;
            osc.frequency.setValueAtTime(idx === 0 ? 72 : 58, t); osc.frequency.exponentialRampToValueAtTime(34, t + 0.14);
            g.gain.setValueAtTime(idx === 0 ? 0.28 : 0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
            osc.connect(g).connect(this.ctx.destination); osc.start(t); osc.stop(t + 0.18);
        });
    },
    playLevelUpChime() {
        if (!this.enabled) return;
        this.init(); if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        const now = this.ctx.currentTime;
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
            const t = now + idx * 0.055;
            osc.type = 'triangle'; osc.frequency.setValueAtTime(f, t);
            g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.78);
            osc.connect(g).connect(this.ctx.destination); osc.start(t); osc.stop(t + 0.8);
        });
    },
    playDoubleJump() {
        this.tone(420, 0.11, 'sine', 0.09);
        this.later(() => this.tone(780, 0.12, 'triangle', 0.07), 35);
    },
    playLandImpact(impact = 0.6) {
        this.tone(120, 0.08, 'sine', Math.min(0.16, 0.05 + impact * 0.09));
    },
    playRuneWhoosh(intensity = 1.0, isRuneWagon = false) {
        if (!this.enabled) return;
        this.init(); if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        const now = this.ctx.currentTime, dur = isRuneWagon ? 0.36 : 0.22;
        const len = Math.floor(this.ctx.sampleRate * dur), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
        const src = this.ctx.createBufferSource(); src.buffer = buf;
        const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(isRuneWagon ? 680 : 880, now); f.frequency.exponentialRampToValueAtTime(140, now + dur);
        const g = this.ctx.createGain(); g.gain.setValueAtTime(Math.min(0.2, 0.1 * intensity), now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(f).connect(g).connect(this.ctx.destination); src.start(now);
        if (isRuneWagon) {
            this.tone(220, 0.32, 'triangle', 0.08);
            this.later(() => this.tone(110, 0.28, 'triangle', 0.05), 80);
        }
    },
    playPlacementThunk(weight = 1.0) {
        if (!this.enabled) return;
        this.init(); if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(weight > 1.2 ? 98 : 130, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.24);
        g.gain.setValueAtTime(0.32, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(g).connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.3);
        const cOsc = this.ctx.createOscillator(), cg = this.ctx.createGain();
        cOsc.type = 'sawtooth';
        cOsc.frequency.setValueAtTime(140, now + 0.11); cOsc.frequency.exponentialRampToValueAtTime(86, now + 0.32);
        cg.gain.setValueAtTime(0.001, now + 0.11); cg.gain.linearRampToValueAtTime(0.08, now + 0.15); cg.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        cOsc.connect(cg).connect(this.ctx.destination); cOsc.start(now + 0.11); cOsc.stop(now + 0.35);
    },
    playSpellCast(school = 'DESTRUCTION') {
        if (!this.enabled) return;
        if (school === 'DESTRUCTION') {
            this.tone(320, 0.09, 'sawtooth', 0.09);
            this.later(() => this.tone(640, 0.14, 'triangle', 0.08), 35);
            this.later(() => this.tone(180, 0.18, 'sine', 0.09), 90);
        } else if (school === 'VOID_ALTERATION') {
            this.tone(140, 0.24, 'sine', 0.11);
            this.later(() => this.tone(260, 0.20, 'triangle', 0.07), 60);
        } else if (school === 'SHADOW_LIGHT') {
            this.tone(580, 0.10, 'sine', 0.08);
            this.later(() => this.tone(870, 0.16, 'sine', 0.06), 45);
        } else {
            this.tone(420, 0.12, 'triangle', 0.08);
            this.later(() => this.tone(630, 0.18, 'sine', 0.08), 55);
        }
    },
    playDialogueBlip(mood = 'neutral', charCode = 65, profile = null) {
        if (!this.enabled) return;
        this.init(); if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        const params = (typeof DialogueJuiceEngine !== 'undefined')
            ? DialogueJuiceEngine.computeVoiceBlipParams(mood, charCode, profile, Math.random())
            : { freq: 310, slideTarget: 330, wave: 'triangle', filterCutoff: 1800, peakGain: 0.08 };
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator(), g = this.ctx.createGain(), filt = this.ctx.createBiquadFilter();
        osc.type = params.wave;
        osc.frequency.setValueAtTime(params.freq, now);
        osc.frequency.exponentialRampToValueAtTime(params.slideTarget, now + 0.055);
        filt.type = 'lowpass'; filt.frequency.setValueAtTime(params.filterCutoff, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(params.peakGain, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
        osc.connect(filt).connect(g).connect(this.ctx.destination);
        osc.start(now); osc.stop(now + 0.075);
    }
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
