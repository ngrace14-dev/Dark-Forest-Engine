// The spell effects kit: one clock, one set of noise functions, one way of blending, one palette. Colour is written
// premultiplied, so the same stream goes from pure added light (alpha 0) to dark smoke that hides what is behind it
// (alpha 1). Values above 1 clip to a white-hot heart, which is how a core reads without any post-processing.
const SpellFX = {
    ready: false, scene: null, camera: null, time: 0, level: 'medium', parts: [],

    NOISE: `
        float fxHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float fxNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
            return mix(mix(fxHash(i), fxHash(i+vec2(1,0)), f.x), mix(fxHash(i+vec2(0,1)), fxHash(i+vec2(1,1)), f.x), f.y); }
        float fxFbm(vec2 p){ return fxNoise(p)*0.55 + fxNoise(p*2.13+7.1)*0.30 + fxNoise(p*4.31+3.7)*0.15; }
        // distance to the nearest cell centre, and the gap between the two nearest (for cracks)
        vec2 fxWorley(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 8.0, b = 8.0;
            for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y); vec2 o = vec2(fxHash(i+g), fxHash(i+g+19.7));
                float d = length(g+o-f); if(d<a){ b=a; a=d; } else if(d<b) b=d; }
            return vec2(a, b-a); }
    `,

    // hot core, saturated body, dark frame
    PALETTE: {
        fire:   { core: [6.0, 4.2, 1.8], body: [1.9, 0.55, 0.06], dark: [0.07, 0.045, 0.035], light: 0xff8a2a },
        storm:  { core: [9.0, 10.0, 12.0], body: [0.35, 0.85, 2.4], dark: [0.03, 0.03, 0.09], light: 0x9fd4ff },
        frost:  { core: [2.6, 3.0, 3.3], body: [0.30, 0.75, 0.95], dark: [0.02, 0.09, 0.15], light: 0x7fd8ff },
        void:   { core: [3.2, 1.1, 4.5], body: [0.85, 0.12, 1.25], dark: [0.012, 0.0, 0.025], light: 0xb04cff },
        arcane: { core: [5.0, 4.4, 6.0], body: [1.15, 0.85, 1.9], dark: [0.05, 0.03, 0.11], light: 0xd9c8ff },
        gold:   { core: [5.5, 4.6, 2.2], body: [1.6, 1.05, 0.22], dark: [0.09, 0.05, 0.01], light: 0xffd774 },
        blood:  { core: [1.5, 0.12, 0.10], body: [0.34, 0.012, 0.022], dark: [0.055, 0.0, 0.006], light: 0xb01224 },
        soul:   { core: [1.8, 3.2, 2.6], body: [0.28, 0.95, 0.72], dark: [0.035, 0.06, 0.055], light: 0x66f2c4 }
    },

    premultiplied(params) {
        return new THREE.ShaderMaterial(Object.assign({
            transparent: true, depthWrite: false, side: THREE.DoubleSide,
            blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
            blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor
        }, params));
    },
    ground(x, z) { return World3D?.sampleGroundHeight?.(x, z) || 0; },
    budget() { return { low: { hot: 260, dark: 120, lights: 1, ribbons: 14, marks: 16, ripple: false }, medium: { hot: 620, dark: 260, lights: 3, ribbons: 24, marks: 28, ripple: false }, high: { hot: 1200, dark: 480, lights: 4, ribbons: 36, marks: 40, ripple: true } }[this.level]; },

    // the pools register themselves and are built once, the first time there is a scene
    add(part) { this.parts.push(part); },
    init() {
        if (this.ready || !World3D?.scene || typeof THREE === 'undefined') return this.ready;
        this.scene = World3D.scene; this.camera = World3D.camera;
        const q = GameState.fxSettings?.qualityTier;
        this.level = q === 'low' || q === 'high' ? q : 'medium';
        const b = this.budget();
        for (const p of this.parts) p.build(b);
        this.ready = true;
        // compile every effect shader now, so the first cast does not stall on it
        try { World3D.renderer?.compile?.(this.scene, this.camera); } catch (e) { console.warn('spell shader warm-up skipped', e); }
        return true;
    },
    step(dt) {
        if (!this.init()) return;
        this.time += dt;
        for (const p of this.parts) p.step(dt);
    },
    clear() { for (const p of this.parts) p.clear?.(); },
    // effects drawn near the player or over a warning are held back, so neither is hidden
    thin(x, z) {
        const d = Math.hypot(x - GameState.x, z - GameState.z);
        let k = d < 1.3 ? 0.5 + d * 0.38 : 1;
        if (typeof Telegraphs !== 'undefined' && Telegraphs.covers(x, z)) k *= 0.55;
        return k;
    }
};
if (typeof window !== 'undefined') window.SpellFX = SpellFX;
