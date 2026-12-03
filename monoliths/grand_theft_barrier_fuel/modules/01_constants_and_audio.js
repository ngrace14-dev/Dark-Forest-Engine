/**
 * ============================================================================
 * DARK FOREST: GRAND THEFT BARRIER FUEL (CHRONICLES OF AETHELGARD)
 * 8-Bit NES Zelda Multi-Screen Grid + GTA 1/2 Fuel-Convoy Hijacking & Lore RPG
 * ============================================================================
 */

const W = 320;
const H = 240;
const HUD_H = 48;
const VIEW_W = 320;
const VIEW_H = 192; // 12 rows x 20 cols of 16x16 tiles per screen!
const TILE = 16;
const SCR_COLS = 20;
const SCR_ROWS = 12;
const GRID_W = 7;   // 7x7 Multi-Screen Scrolling Overworld = 49 Screens!
const GRID_H = 7;

// Authentic Dark-Gothic 8-Bit NES Palette
const PAL = {
    BLACK: '#08080c',
    VOID: '#f4f8ff',
    WHITE: '#f8f8f8',
    GRAY_DK: '#262632',
    GRAY_MD: '#58586a',
    GRAY_LT: '#9c9cae',
    DIRT: '#4a3628',
    ROAD: '#38343c',
    ROAD_TRIM: '#6e6672',
    FOREST_BG: '#122018',
    TREE: '#1c4c2c',
    TREE_LT: '#3c8044',
    SWAMP_BG: '#182420',
    SWAMP_POOL: '#2c5c48',
    CRAG_BG: '#261818',
    BASALT: '#302c3c',
    BASALT_LT: '#524c66',
    DUNE_SAND: '#d8a858',
    DUNE_DARK: '#a07028',
    WATER: '#143878',
    WATER_LT: '#2c6cb8',
    GOLD: '#fca044',
    AMBER: '#f8d860',
    CYAN: '#00e8d8',
    FUEL_GLOW: '#38f8b8',
    RED: '#d82800',
    BLOOD: '#881400',
    PURPLE: '#8c38c8',
    PINK: '#f078b8',
    SKIN: '#f4b488',
    WENDIGO: '#dce8f8'
};

// Tile IDs
const T = {
    GROUND: 0,
    ROAD: 1,
    TREE: 2,
    BASALT_WALL: 3,
    CITADEL_WALL: 4,
    WATER: 5,
    SWAMP_TOXIC: 6,
    ANCHOR_STONE: 7,
    CHAIN_LINK: 8,
    DOOR_TAVERN: 9,
    BOARD: 10,
    POSTER_WALL: 11,
    MIRAGE_BORDER: 12,
    RUNIC_ALTAR: 13,
    FENCE: 14,
    FUEL_DEPOT: 15,
    QUARRY_ENTRANCE: 16,
    ILLUSION_WALL: 17,
    STILT_DECK: 18,
    FRACTAL_SHARD: 19
};

// ============================================================================
// 8-BIT WEB AUDIO CHIPTUNE & SFX SYNTHESIZER
// ============================================================================
class ChiptuneEngine {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.bgmTimer = 0;
        this.step = 0;
    }
    init() {
        if (this.ctx) {
            if (this.ctx.state === 'suspended') this.ctx.resume();
            return;
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
    }
    tone(freq, dur, type = 'square', vol = 0.06, slide = null) {
        if (!this.enabled || !this.ctx) return;
        try {
            const now = this.ctx.currentTime;
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = type;
            o.frequency.setValueAtTime(freq, now);
            if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(24, slide), now + dur);
            g.gain.setValueAtTime(vol, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + dur);
            o.connect(g);
            g.connect(this.ctx.destination);
            o.start(now);
            o.stop(now + dur);
        } catch (e) {}
    }
    noise(dur, vol = 0.09) {
        if (!this.enabled || !this.ctx) return;
        try {
            const len = Math.floor(this.ctx.sampleRate * dur);
            const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const d = buf.getChannelData(0);
            let v = 0;
            for (let i = 0; i < len; i++) {
                if (i % 5 === 0) v = Math.random() * 2 - 1;
                d[i] = v;
            }
            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(vol, this.ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
            src.connect(g);
            g.connect(this.ctx.destination);
            src.start();
        } catch (e) {}
    }
    slash() { this.tone(540, 0.07, 'square', 0.07, 170); this.noise(0.05, 0.05); }
    bolt() { this.tone(920, 0.06, 'sawtooth', 0.07, 260); }
    hijack() { this.tone(180, 0.08, 'square', 0.08, 410); setTimeout(() => this.tone(440, 0.09, 'square', 0.07, 290), 60); }
    ripPoster() { this.noise(0.09, 0.09); this.tone(330, 0.06, 'triangle', 0.06, 520); }
    tallyPickup() { this.tone(880, 0.06, 'square', 0.06); setTimeout(() => this.tone(1174, 0.10, 'square', 0.06), 55); }
    focusPulse() { this.tone(260, 0.18, 'triangle', 0.08, 520); }
    carveRune() {
        this.noise(0.18, 0.11);
        [220, 277, 330, 440, 659].forEach((n, i) => setTimeout(() => this.tone(n, 0.11, 'sawtooth', 0.06), i * 65));
    }
    shiftSiren() {
        [196, 233, 293, 392, 587, 784].forEach((n, i) => setTimeout(() => this.tone(n, 0.18, 'sawtooth', 0.08), i * 95));
    }
    explosion() { this.noise(0.42, 0.18); this.tone(115, 0.35, 'sawtooth', 0.11, 28); }
    hurt() { this.tone(360, 0.08, 'square', 0.09, 130); }
    tavernChime() { [330, 392, 494, 659].forEach((n, i) => setTimeout(() => this.tone(n, 0.11, 'triangle', 0.07), i * 75)); }

    updateMusic(dt, inDanger, inDunes, inInterior) {
        if (!this.enabled || !this.ctx) return;
        this.bgmTimer += dt;
        const tempo = inDanger ? 0.14 : 0.21;
        if (this.bgmTimer >= tempo) {
            this.bgmTimer -= tempo;
            const forestNotes = [
                220, 0, 261.6, 246.9, 220, 0, 329.6, 293.7,
                261.6, 246.9, 220, 0, 196, 220, 233.1, 0
            ];
            const duneNotes = [
                330, 0, 392, 0, 493.9, 0, 440, 0,
                392, 0, 330, 0, 293.7, 0, 330, 0
            ];
            const bassNotes = [
                110, 110, 130.8, 110, 98, 98, 116.5, 110
            ];
            const seq = inDunes ? duneNotes : forestNotes;
            const n = seq[this.step % seq.length];
            const b = bassNotes[this.step % bassNotes.length];
            if (n > 0) this.tone(n, tempo * 0.75, inInterior ? 'triangle' : 'square', 0.018);
            if (b > 0) this.tone(b, tempo * 0.85, 'triangle', 0.032);
            this.step++;
        }
    }
}
const sfx = new ChiptuneEngine();
