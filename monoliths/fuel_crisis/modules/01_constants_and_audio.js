/**
 * ============================================================================
 * DARK FOREST SURVIVORS: THE FUEL RUN (CHRONICLES OF AETHELGARD)
 * 8-Bit NES Vampire Survivors Horde Engine + King's Chain Highway Fuel Run
 * ============================================================================
 */

const W = 320;
const H = 240;
const ARENA_SIZE = 1800;
const STAGE_DURATION = 150;  // 2:30 (150s) rapid-paced arcade clock per Horde Stage
const HIGHWAY_DURATION = 45; // 45-second King's Chain Highway Fuel Run

const BODY_SITES = [
    'NECK STAVE',
    'STERNUM CHEST',
    'LEFT ARM',
    'RIGHT ARM',
    'LEFT LEG',
    'RIGHT LEG'
];

// Authentic Dark-Gothic 8-Bit NES Palette
const PAL = {
    BLACK: '#08080c',
    WHITE: '#f8f8f8',
    GRAY_DK: '#222230',
    GRAY_MD: '#58586e',
    GRAY_LT: '#a0a0b4',
    SWAMP_BG: '#111c19',
    SWAMP_TILE: '#192a24',
    CRAG_BG: '#1b1723',
    CRAG_TILE: '#272133',
    ROAD: '#2b2934',
    ROAD_EDGE: '#5c4f42',
    GOLD: '#fca044',
    AMBER: '#f8d860',
    CYAN: '#00e8d8',
    AEGIS: '#64f8ff',
    FUEL: '#38f8b8',
    RED: '#e02800',
    BLOOD: '#881400',
    PURPLE: '#9840d8',
    SKIN: '#f4b488',
    WENDIGO: '#dce8f8',
    BLUE_XP: '#38a0ff',
    GREEN_XP: '#38e868',
    RED_XP: '#ff3848'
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
    tone(freq, dur, type = 'square', vol = 0.05, slide = null) {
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
    shoot() { this.tone(780, 0.05, 'square', 0.04, 280); }
    slash() { this.tone(420, 0.07, 'sawtooth', 0.05, 130); this.noise(0.04, 0.04); }
    zap() { this.tone(1120, 0.09, 'sawtooth', 0.05, 230); }
    gem() { this.tone(880 + Math.random() * 240, 0.04, 'triangle', 0.04); }
    hurt() { this.tone(240, 0.09, 'square', 0.08, 95); }
    shieldHit() { this.tone(960, 0.11, 'triangle', 0.07, 420); this.noise(0.06, 0.06); }
    boost() { this.tone(520, 0.12, 'sawtooth', 0.05, 980); }
    crash() { this.noise(0.24, 0.14); this.tone(130, 0.20, 'sawtooth', 0.09, 36); }
    detonate() { this.noise(0.55, 0.20); this.tone(95, 0.45, 'sawtooth', 0.14, 24); }
    levelUp() { [330, 440, 554, 659].forEach((n, i) => setTimeout(() => this.tone(n, 0.10, 'square', 0.06), i * 60)); }
    carveRune() { [293.7, 370, 440, 587.3].forEach((n, i) => setTimeout(() => this.tone(n, 0.11, 'triangle', 0.07), i * 65)); }
    chest() { [261, 329, 392, 523, 659, 784].forEach((n, i) => setTimeout(() => this.tone(n, 0.12, 'sawtooth', 0.06), i * 65)); }
    bossWarn() { [196, 185, 196, 146].forEach((n, i) => setTimeout(() => this.tone(n, 0.16, 'sawtooth', 0.08), i * 110)); }

    updateMusic(dt, mode, aggressive) {
        if (!this.enabled || !this.ctx) return;
        this.bgmTimer += dt;
        const tempo = mode === 'HIGHWAY' ? 0.115 : (aggressive ? 0.125 : 0.165);
        if (this.bgmTimer >= tempo) {
            this.bgmTimer -= tempo;
            const hordeSeq = [220, 0, 261.6, 246.9, 220, 329.6, 293.7, 261.6, 196, 0, 220, 233.1, 220, 0, 164.8, 0];
            const roadSeq  = [329.6, 392, 440, 392, 329.6, 293.7, 329.6, 493.9, 440, 392, 329.6, 293.7, 261.6, 293.7, 329.6, 0];
            const bassSeq  = [110, 110, 130.8, 110, 98, 98, 116.5, 110];
            const seq = mode === 'HIGHWAY' ? roadSeq : hordeSeq;
            const n = seq[this.step % seq.length];
            const b = bassSeq[this.step % bassSeq.length];
            if (n > 0) this.tone(n, tempo * 0.7, 'square', 0.016);
            if (b > 0) this.tone(b, tempo * 0.85, 'triangle', 0.028);
            this.step++;
        }
    }
}
const sfx = new ChiptuneEngine();
