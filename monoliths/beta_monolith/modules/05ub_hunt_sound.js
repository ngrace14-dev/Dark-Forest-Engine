// Hearing them before you see them. Each hunter near you makes its own steps, breath and breaking twigs, placed left or
// right as it stands on screen and louder as it closes. A stalking one treads softly; a still one can only be heard
// breathing, and only close. The birds stop when something is about.
const HuntSound = {
    REACH: 35, QUIET: 40,
    // step: how far between footfalls; pitch: of the thud; loud: how much it carries
    KINDS: {
        wolf: { step: 0.9, pitch: 420, loud: 0.5, breath: 900 }, bear: { step: 1.4, pitch: 130, loud: 1, breath: 320 },
        wendigo: { step: 1.9, pitch: 90, loud: 0.9, breath: 220 }, leaf: { step: 1.1, pitch: 2600, loud: 0.45, breath: 0 }
    },
    seen: new Map(), bird: 3, hush: false, told: -999, time: 0, white: null,

    near() {
        const out = [];
        if (typeof Wolves !== 'undefined') for (const w of Wolves.all()) if (!w.isKO) out.push([w, 'wolf', w.hunt?.mind]);
        if (typeof Bears !== 'undefined') for (const b of Bears.list) if (!b.isKO && b.state !== 'sleep') out.push([b, 'bear']);
        if (typeof Leafborn !== 'undefined') for (const w of Leafborn.wilds) if (!w.isKO) out.push([w, 'leaf']);
        if (typeof HostileThreatsSystem !== 'undefined') for (const t of HostileThreatsSystem.threats) if (t.kind === 'WENDIGO' && t.active && !t.isKO) out.push([t, 'wendigo', Hunters.minds.get(t.id)?.mind]);
        return out;
    },

    // -1 hard left of the screen, 1 hard right
    pan(x, z) {
        const e = World3D?.camera?.matrixWorld?.elements, dx = x - GameState.x, dz = z - GameState.z, d = Math.hypot(dx, dz) || 1;
        return e ? Math.max(-1, Math.min(1, (dx * e[0] + dz * e[2]) / d / (Math.hypot(e[0], e[2]) || 1))) : 0;
    },
    noiseBuffer(ctx) {
        if (this.white?.ctx === ctx) return this.white.buffer;
        const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.white = { ctx, buffer };
        return buffer;
    },
    // one filtered puff of noise or one chirp
    burst(ctx, pan, vol, freq, dur, rise = 0.005, tone = 0, delay = 0) {
        const at = ctx.currentTime + delay, g = ctx.createGain(), src = tone ? ctx.createOscillator() : ctx.createBufferSource();
        let tail = g;
        if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); tail = p; }
        tail.connect(ctx.destination);
        g.gain.setValueAtTime(0.0001, at);
        // a narrow low band carries little of the noise, so it is turned up to match
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, tone ? vol : vol * Math.min(7, Math.sqrt(4000 / freq))), at + rise);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        if (tone) { src.frequency.setValueAtTime(freq, at); src.frequency.exponentialRampToValueAtTime(freq * tone, at + dur); src.connect(g); }
        else {
            const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
            src.buffer = this.noiseBuffer(ctx); src.connect(f); f.connect(g);
        }
        src.start(at); src.stop(at + dur + 0.02);
    },
    play(kind, x, z, soft = 1) {
        if (typeof BetaSFX === 'undefined' || !BetaSFX.enabled) return 0;
        BetaSFX.init();
        const ctx = BetaSFX.ctx;
        if (!ctx) return 0;
        if (ctx.state === 'suspended' && ctx.resume) ctx.resume()?.catch?.(() => {});
        if (kind === 'bird') {
            const f = 2400 + Math.random() * 1600, side = Math.random() * 1.6 - 0.8;
            for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) this.burst(ctx, side, 0.018, f, 0.07, 0.01, 1.3, i * 0.11);
            return 0.018;
        }
        const close = Math.max(0, 1 - Math.hypot(x - GameState.x, z - GameState.z) / this.REACH);
        const k = this.KINDS[kind.split(':')[0]], what = kind.split(':')[1];
        const vol = close * close * soft * (k ? k.loud : 1) * 0.5;
        if (vol < 0.004) return 0;
        const side = this.pan(x, z);
        if (!k) { this.burst(ctx, side, vol, 1800, 0.09, 0.002); this.burst(ctx, side, vol * 0.6, 900, 0.14, 0.002, 0, 0.03); }     // a twig
        else if (what === 'breath') { this.burst(ctx, side, vol * 0.7, k.breath, 0.7, 0.3); this.burst(ctx, side, vol * 0.45, k.breath * 0.7, 0.8, 0.35, 0, 0.9); }
        else this.burst(ctx, side, vol, k.pitch, kind === 'leaf' ? 0.2 : 0.11);
        return vol;
    },

    step(dt) {
        if (typeof Opening !== 'undefined' && Opening.active) return;
        this.time += dt;
        const px = GameState.x, pz = GameState.z;
        if (Math.hypot(px, pz) < 372 || GameState.dead) { this.seen.clear(); this.hush = false; return; }
        let about = false;
        const here = new Set();
        for (const [who, kind, mind] of this.near()) {
            const d = Math.hypot(who.x - px, who.z - pz);
            if (d > this.QUIET) continue;
            about = true; here.add(who);
            const k = this.KINDS[kind];
            let s = this.seen.get(who);
            if (!s) this.seen.set(who, s = { x: who.x, z: who.z, gone: 0, breath: 1 + Math.random() * 2, twig: 2 + Math.random() * 5 });
            const moved = Math.hypot(who.x - s.x, who.z - s.z);
            s.x = who.x; s.z = who.z;
            const soft = mind && (mind.mode === 'stalk' || mind.mode === 'ambush') ? 0.35 : 1;
            if (moved < 5 && (s.gone += moved) >= k.step) {
                s.gone = 0;
                this.play(kind, who.x, who.z, soft);
                if ((s.twig -= 1) <= 0) { s.twig = 4 + Math.random() * 8; this.play('twig', who.x, who.z); }
            }
            if (k.breath && d < 14 && (s.breath -= dt) <= 0) { s.breath = 3 + Math.random() * 1.5; this.play(`${kind}:breath`, who.x, who.z); }
        }
        for (const who of this.seen.keys()) if (!here.has(who)) this.seen.delete(who);

        const day = !(typeof WendigoLore !== 'undefined' && WendigoLore.night());
        if (about && !this.hush && day && this.time - this.told > 90) { this.told = this.time; BetaUI.toast('The birds have gone quiet.'); }
        this.hush = about;
        if (!about && day && (this.bird -= dt) <= 0) { this.bird = 2 + Math.random() * 5; this.play('bird', px, pz); }
    }
};
if (typeof window !== 'undefined') window.HuntSound = HuntSound;
