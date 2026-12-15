// === [MODULE: 01_audio_and_state.js] — Procedural WebAudio Synth & Combat Studio State ===

class CombatAudioEngine {
    constructor() { this.ctx = null; }
    init() {
        if (!this.ctx && typeof window !== 'undefined') {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) this.ctx = new AudioCtx();
        }
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }
    playSwing(pitch = 1.0, juicySwipe = false) {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
        osc.type = 'triangle'; osc.frequency.setValueAtTime(240 * pitch, now); osc.frequency.exponentialRampToValueAtTime(75 * pitch, now + 0.15);
        gain.gain.setValueAtTime(0.12, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(gain).connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.16);
        if (juicySwipe) {
            const dur = 0.17, len = Math.floor(this.ctx.sampleRate * dur), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(Math.sin((i / len) * Math.PI), 1.4);
            const src = this.ctx.createBufferSource(); src.buffer = buf;
            const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2; bp.frequency.setValueAtTime(650 * pitch, now); bp.frequency.exponentialRampToValueAtTime(2600 * pitch, now + dur * 0.65);
            const ng = this.ctx.createGain(); ng.gain.setValueAtTime(0.24, now); ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
            src.connect(bp).connect(ng).connect(this.ctx.destination); src.start(now);
        }
    }
    playWhack(weight = 1.0) {
        if (!this.ctx) return;
        const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(190 / Math.sqrt(weight), now); osc.frequency.exponentialRampToValueAtTime(38, now + 0.13);
        gain.gain.setValueAtTime(0.45, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(gain).connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.15);
        const len = Math.floor(this.ctx.sampleRate * 0.06), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
        const noise = this.ctx.createBufferSource(); noise.buffer = buf;
        const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 1400;
        const nGain = this.ctx.createGain(); nGain.gain.value = 0.35;
        noise.connect(filter).connect(nGain).connect(this.ctx.destination); noise.start(now);
    }
    playBalloonPop() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(420, now); osc.frequency.exponentialRampToValueAtTime(90, now + 0.11);
        gain.gain.setValueAtTime(0.45, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain).connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.13);
    }
    playMagicWhoosh() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime, len = Math.floor(this.ctx.sampleRate * 0.24), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
        const src = this.ctx.createBufferSource(); src.buffer = buf;
        const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(320, now); f.frequency.exponentialRampToValueAtTime(1250, now + 0.22);
        const g = this.ctx.createGain(); g.gain.value = 0.26;
        src.connect(f).connect(g).connect(this.ctx.destination); src.start(now);
    }
    playMagicBoom() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(140, now); osc.frequency.exponentialRampToValueAtTime(32, now + 0.28);
        g.gain.setValueAtTime(0.38, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(g).connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.31);
    }
    playZap() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(980 + Math.random() * 350, now); osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
        g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(g).connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.16);
    }
    playGunCrack() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime, nudge = 0.88 + Math.random() * 0.26;
        const len = Math.floor(this.ctx.sampleRate * 0.08), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
        const src = this.ctx.createBufferSource(); src.buffer = buf;
        const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 800 * nudge;
        const g = this.ctx.createGain(); g.gain.value = 0.35;
        src.connect(f).connect(g).connect(this.ctx.destination); src.start(now);
        const whiz = this.ctx.createOscillator(), wg = this.ctx.createGain();
        whiz.type = 'sine'; whiz.frequency.setValueAtTime(1800 * nudge, now + 0.02); whiz.frequency.exponentialRampToValueAtTime(620 * nudge, now + 0.11);
        wg.gain.setValueAtTime(0.05, now + 0.02); wg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        whiz.connect(wg).connect(this.ctx.destination); whiz.start(now + 0.02); whiz.stop(now + 0.12);
    }
    playBodyThud() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime, nudge = 0.88 + Math.random() * 0.25;
        const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
        osc.type = 'triangle'; osc.frequency.setValueAtTime(145 * nudge, now); osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
        g.gain.setValueAtTime(0.35, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(g).connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.11);
    }
    playWallPing() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime, nudge = 0.9 + Math.random() * 0.28;
        const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(2450 * nudge, now); osc.frequency.exponentialRampToValueAtTime(1650 * nudge, now + 0.18);
        g.gain.setValueAtTime(0.18, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.connect(g).connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.2);
    }
}

const audio = new CombatAudioEngine();
const state = {
    ability: 'sword', autoDemo: true, classicCinema: false,
    params: { damage: 26, speed: 1.1, reach: 1.0, weight: 1.1 },
    swipe: { s1: true, s2: true, s3: true, s4: true, s5: true, arcWidth: 0.78, tileRepeat: 2.2, palette: 'gold', showGuides: false },
    hit: { flash: true, sound: true, particles: true, knockback: true, shakeFreeze: true, balloonPop: true },
    anime: { freeze: false, silhouette: false, invert: false, burstLines: false, punchIn: false, secret: true, motif: 'crest' },
    gun: { shot: true, bullets: true, hit: true, recoil: true, bloodShells: true, sound: true, kill: true },
    magic: { charge: true, core: true, trail: true, burst: true, reaction: true, sound: true, aftermath: true, numbers: true },
    bolt: { s1: true, s2: true, s3: true, s4: true, s5: true, s6: true, s7: true, onHit: false },
    earth: { basic: true, pillar: true, crack: true, soundShake: true, dmgHitstop: true, knockup: true, impact: true, aftermath: true, trail: true, crit: true, shakeIntensity: 1.0, hitStopScale: 1.0 }
};
