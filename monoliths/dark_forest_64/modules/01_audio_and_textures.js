/**
 * ============================================================================
 * DARK FOREST 64: GRAND THEFT BARRIER FUEL (CHRONICLES OF AETHELGARD)
 * Authentic Late-90s N64 / FFVII / OoT 3D Action-Crime & Lore-Sim Engine
 * + Live Toggleable 4K Ultra-HD Pipeline (via src/render_core/renderer_4k.js)
 * ============================================================================
 */

const INTERNAL_W = 480;
const INTERNAL_H = 270;
const WORLD_HALF = 255;
const DAY_DURATION = 85;

// ============================================================================
// 1. PROCEDURAL 64-BIT WEB AUDIO SYNTHESIZER (ENGINE, COMBAT, SHIFTS, FOCUS)
// ============================================================================
class Audio64 {
    constructor() {
        this.ctx = null; this.enabled = true;
        this.engineOsc = null; this.engineGain = null;
        this.bgmTimer = 0; this.bgmStep = 0;
    }
    init() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) { this.ctx = new AC(); this.setupEngineHum(); }
        }
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    }
    setupEngineHum() {
        if (!this.ctx) return;
        this.engineOsc = this.ctx.createOscillator();
        this.engineGain = this.ctx.createGain();
        this.engineOsc.type = 'sawtooth'; this.engineOsc.frequency.value = 48;
        this.engineGain.gain.value = 0.0001;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 190;
        this.engineOsc.connect(lp); lp.connect(this.engineGain); this.engineGain.connect(this.ctx.destination);
        this.engineOsc.start();
    }
    updateEngine(driving, speedRatio) {
        if (!this.ctx || !this.engineGain) return;
        const targetGain = (this.enabled && driving) ? 0.045 : 0.0001;
        this.engineGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.08);
        if (driving) this.engineOsc.frequency.setTargetAtTime(46 + Math.abs(speedRatio) * 78, this.ctx.currentTime, 0.06);
    }
    tone(freq, dur, type = 'triangle', vol = 0.05, endFreq = null) {
        if (!this.enabled || !this.ctx) return;
        try {
            const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
            o.type = type; o.frequency.setValueAtTime(freq, t);
            if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(22, endFreq), t + dur);
            g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
            o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + dur);
        } catch (e) {}
    }
    noise(dur, vol = 0.06, cutoff = 900) {
        if (!this.enabled || !this.ctx) return;
        try {
            const len = Math.floor(this.ctx.sampleRate * dur), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), arr = buf.getChannelData(0);
            let hold = 0;
            for (let i = 0; i < len; i++) { if (i % 5 === 0) hold = Math.random() * 2 - 1; arr[i] = hold; }
            const src = this.ctx.createBufferSource(); src.buffer = buf;
            const flt = this.ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = cutoff;
            const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, this.ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
            src.connect(flt); flt.connect(g); g.connect(this.ctx.destination); src.start();
        } catch (e) {}
    }
    slash()   { this.tone(340, 0.09, 'sawtooth', 0.055, 110); this.noise(0.06, 0.05, 1400); }
    bolt()    { this.tone(920, 0.08, 'square', 0.045, 260); }
    rip()     { this.noise(0.11, 0.07, 2200); this.tone(420, 0.06, 'triangle', 0.03, 620); }
    focus(on) {
        if (on) { this.tone(440, 0.16, 'sine', 0.05, 880); setTimeout(() => this.tone(659.25, 0.22, 'triangle', 0.045), 60); }
        else { this.tone(659.25, 0.14, 'sine', 0.04, 330); }
    }
    boom()    { this.noise(0.55, 0.14, 380); this.tone(110, 0.45, 'sawtooth', 0.09, 28); }
    carve()   { [293.66, 369.99, 440, 587.33].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'triangle', 0.06), i * 65)); }
    coin()    { this.tone(987.77, 0.07, 'square', 0.045); setTimeout(() => this.tone(1318.5, 0.11, 'square', 0.045), 55); }
    pickaxe() { this.tone(520, 0.06, 'square', 0.05, 210); this.noise(0.05, 0.05, 1600); }
    voidHorn(){ this.tone(98, 0.9, 'sawtooth', 0.08, 65); this.noise(0.7, 0.08, 500); }
    updateBGM(dt, inQuarry, isNight) {
        if (!this.enabled || !this.ctx) return;
        this.bgmTimer += dt;
        const interval = inQuarry ? 0.38 : (isNight ? 0.34 : 0.40);
        if (this.bgmTimer >= interval) {
            this.bgmTimer -= interval;
            const notesOverworld = [220, 261.63, 329.63, 293.66, 220, 246.94, 196, 164.81, 146.83, 174.61, 220, 261.63, 246.94, 196, 164.81, 0];
            const notesQuarry    = [110, 130.81, 146.83, 130.81, 98, 110, 123.47, 0];
            const seq = inQuarry ? notesQuarry : notesOverworld;
            const f = seq[this.bgmStep % seq.length];
            if (f > 0) this.tone(f, interval * 0.8, 'triangle', 0.016);
            if (this.bgmStep % 4 === 0) this.tone(inQuarry ? 55 : 82.41, interval * 1.4, 'sine', 0.022);
            this.bgmStep++;
        }
    }
}
const sfx = new Audio64();
// ============================================================================
// 2. PROCEDURAL 64x64 PAINTED TEXTURES (OFFSCREEN 2D CANVASES AT STARTUP)
// ============================================================================
function createTex64(drawFn, repX = 1, repY = 1) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    drawFn(c.getContext('2d'));
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

const TEX = {
    forestGrass: createTex64((g) => {
        g.fillStyle = '#16241d'; g.fillRect(0, 0, 64, 64);
        for (let i = 0; i < 240; i++) {
            const x = (i * 37) % 64, y = (i * 53) % 64;
            g.fillStyle = i % 3 === 0 ? '#1f3328' : (i % 5 === 0 ? '#241d18' : '#0f1a15');
            g.fillRect(x, y, 2, 2);
        }
    }, 36, 36),
    roadCobble: createTex64((g) => {
        g.fillStyle = '#2d2825'; g.fillRect(0, 0, 64, 64);
        for (let y = 0; y < 64; y += 8) {
            for (let x = 0; x < 64; x += 16) {
                const ox = (y % 16 === 0) ? 0 : 8;
                g.fillStyle = ((x + y) % 24 === 0) ? '#3c3633' : '#352f2d';
                g.fillRect((x + ox) % 64 + 1, y + 1, 14, 6);
            }
        }
        g.fillStyle = 'rgba(18, 14, 12, 0.45)';
        g.fillRect(12, 0, 6, 64); g.fillRect(46, 0, 6, 64);
    }, 1, 24),
    basalt: createTex64((g) => {
        g.fillStyle = '#1b1d2b'; g.fillRect(0, 0, 64, 64);
        for (let y = 0; y < 64; y += 16) {
            for (let x = 0; x < 64; x += 32) {
                const ox = (y % 32 === 0) ? 0 : 16;
                g.fillStyle = '#272a3d'; g.fillRect((x + ox) % 64 + 1, y + 1, 30, 14);
                g.fillStyle = '#343852'; g.fillRect((x + ox) % 64 + 2, y + 2, 28, 2);
            }
        }
        g.fillStyle = 'rgba(36, 88, 68, 0.35)'; g.fillRect(6, 28, 14, 5); g.fillRect(38, 46, 18, 4);
    }, 2, 2),
    bark: createTex64((g) => {
        g.fillStyle = '#332219'; g.fillRect(0, 0, 64, 64);
        for (let x = 0; x < 64; x += 6) { g.fillStyle = x % 12 === 0 ? '#241710' : '#452f22'; g.fillRect(x, 0, 3, 64); }
    }),
    gloomGlass: createTex64((g) => {
        g.fillStyle = '#0c3b42'; g.fillRect(0, 0, 64, 64);
        g.strokeStyle = '#2cf4e8'; g.lineWidth = 2;
        for (let y = 0; y < 64; y += 16) {
            g.beginPath(); g.moveTo(0, y); g.lineTo(64, y + 16); g.stroke();
            g.beginPath(); g.moveTo(64, y); g.lineTo(0, y + 16); g.stroke();
        }
        g.fillStyle = 'rgba(160, 255, 250, 0.35)'; g.fillRect(8, 8, 12, 48);
    }),
    grimsbyIron: createTex64((g) => {
        g.fillStyle = '#262730'; g.fillRect(0, 0, 64, 64);
        g.strokeStyle = '#474959'; g.lineWidth = 2; g.strokeRect(2, 2, 60, 60);
        g.fillStyle = '#7b7e94';
        [[6,6],[54,6],[6,54],[54,54],[30,6],[30,54]].forEach(([x, y]) => g.fillRect(x, y, 4, 4));
    }),
    wantedPoster: createTex64((g) => {
        g.fillStyle = '#dfd0b0'; g.fillRect(0, 0, 64, 64);
        g.strokeStyle = '#5c4028'; g.lineWidth = 3; g.strokeRect(2, 2, 60, 60);
        g.fillStyle = '#2b1b12'; g.fillRect(8, 7, 48, 6);
        g.fillStyle = '#38294a'; g.fillRect(18, 18, 28, 24);
        g.fillStyle = '#110e18'; g.fillRect(24, 23, 16, 14);
        g.fillStyle = '#2cf4e8'; g.fillRect(26, 28, 4, 3); g.fillRect(34, 28, 4, 3);
        g.fillStyle = '#c81e32'; g.fillRect(44, 46, 11, 11);
        g.fillStyle = '#4a3525'; g.fillRect(10, 48, 28, 3); g.fillRect(10, 54, 22, 3);
    }),
    runeSlab: createTex64((g) => {
        g.fillStyle = '#131524'; g.fillRect(0, 0, 64, 64);
        g.strokeStyle = '#2cf4e8'; g.lineWidth = 3; g.strokeRect(4, 4, 56, 56);
        g.beginPath(); g.moveTo(32, 10); g.lineTo(32, 54);
        g.moveTo(32, 22); g.lineTo(18, 12); g.moveTo(32, 22); g.lineTo(46, 12);
        g.moveTo(32, 34); g.lineTo(22, 44); g.lineTo(32, 52); g.lineTo(42, 44); g.closePath(); g.stroke();
    }),
    snowRock: createTex64((g) => {
        g.fillStyle = '#cdd8e6'; g.fillRect(0, 0, 64, 64);
        for (let i = 0; i < 90; i++) {
            g.fillStyle = i % 2 === 0 ? '#9aa9bd' : '#e9f2fc';
            g.fillRect((i * 29) % 64, (i * 43) % 64, 4, 3);
        }
    }, 6, 6)
};