// Carved runes use the same effects kit as the other schools. The scribed rune stays as their mark; the sparks, shock
// rings, pillars, wards and the Ember Lance are redrawn here. What a rune does is unchanged.
(() => {
    if (typeof Runecraft === 'undefined') return;
    const old = { embers: Runecraft.embers, ring: Runecraft.ring, pillar: Runecraft.pillar, shell: Runecraft.shell, bolt: Runecraft.bolt };
    const school = (hex) => {
        const r = (hex >> 16 & 255) / 255, g = (hex >> 8 & 255) / 255, b = (hex & 255) / 255;
        if (r > 0.6 && g < 0.45 && b < 0.25) return r > 0.9 ? 'fire' : 'blood';
        if (r > 0.8 && g > 0.4 && b < 0.45) return g > 0.6 ? 'gold' : 'fire';
        if (r < 0.6 && b > 0.8) return g > 0.6 ? 'frost' : 'storm';
        if (r > 0.75 && g > 0.85) return 'frost';
        return r < 0.3 && g < 0.2 ? 'blood' : 'arcane';
    };
    const ground = (x, z) => SpellFX.ground(x, z);

    Runecraft.embers = function (x, y, z, colour, count = 24, speed = 3.5, life = 0.7) {
        if (!SpellFX.ready) return old.embers.apply(this, arguments);
        const pal = SpellFX.PALETTE[school(colour)];
        FXParticles.burst(count, x, y, z, { kind: 'ember', color: pal.core, body: pal.body, speed, up: 0.7, drag: 1.2, gravity: 6, bounce: 0.3, turb: 2, size: 0.05, life: life * 1.2 });
    };
    Runecraft.ring = function (x, z, colour, radius, life) {
        if (!SpellFX.ready) return old.ring.apply(this, arguments);
        const palette = school(colour), pal = SpellFX.PALETTE[palette];
        FXGround.spawn({ kind: 'ring', x, z, radius, life, palette });
        FXStage.light(x, ground(x, z) + 1.4, z, pal.light, 14 + radius * 3, life, 'pulse', 8 + radius);
        if (radius < 4) return;
        // the wide ones leave their school on the floor and throw it up round the rim
        FXStage.kick(x, z, 0.2);
        FXGround.spawn({ kind: radius > 20 ? 'rune' : palette === 'frost' ? 'frost' : palette === 'fire' ? 'scorch' : 'rune', x, z, radius: radius * 0.7, life: 5, palette });
        for (let i = 0; i < 16; i++) {
            const a = i / 16 * Math.PI * 2, px = x + Math.cos(a) * radius * 0.6, pz = z + Math.sin(a) * radius * 0.6;
            FXParticles.burst(3, px, ground(px, pz) + 0.2, pz, { kind: palette === 'frost' ? 'shard' : 'mote', color: pal.core, body: pal.body, speed: 2.5, up: 1.4, drag: 1.5, gravity: palette === 'frost' ? 8 : -1, size: 0.07, life: 0.9 });
        }
    };
    Runecraft.pillar = function (x, z, colour) {
        if (!SpellFX.ready) return old.pillar.apply(this, arguments);
        const palette = school(colour), pal = SpellFX.PALETTE[palette], g = ground(x, z);
        FXRibbons.spawn({ from: [x, g + 11, z], to: [x, g, z], width: 0.9, life: 0.9, palette, style: 'flow' });
        for (let i = 0; i < 3; i++) FXRibbons.spawn({ path: (k) => [x + Math.cos(k * 9 + i * 2.1) * (1.5 - k), g + k * 6, z + Math.sin(k * 9 + i * 2.1) * (1.5 - k)], width: 0.14, life: 1, palette, style: 'flow', delay: i * 0.08 });
        FXStage.light(x, g + 2.5, z, pal.light, 60, 1.1, 'pulse', 18);
        FXStage.flash(`#${pal.light.toString(16).padStart(6, '0')}`, 0.2 * FXStage.near(x, z), 0.14);
        FXStage.ripple(x, g + 1, z, 5, 0.4);
    };
    const playerY = () => World3D.playerMesh?.position.y || 0;
    const spiral = (cx, cy, cz, r0, r1, rise, phase, turns = 7) => (k) => { const a = phase + k * turns, r = r0 + (r1 - r0) * k; return [cx + Math.cos(a) * r, cy + k * rise, cz + Math.sin(a) * r]; };
    const motes = (n, x, y, z, palette, o = {}) => { const pal = SpellFX.PALETTE[palette]; FXParticles.burst(n, x, y, z, Object.assign({ kind: 'mote', color: pal.core, body: pal.body, speed: 1.5, up: 1, drag: 1.5, gravity: -0.6, size: 0.06, life: 1 }, o)); };
    const EXTRA = {
        // the moment the last ring closes: light runs up off the rim of the array
        array({ x, z, colour, radius, wait }) {
            Runecraft.after(wait, () => {
                const palette = school(colour), n = SpellFX.level === 'low' ? 10 : 24;
                for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, px = x + Math.cos(a) * radius * 0.92, pz = z + Math.sin(a) * radius * 0.92; motes(2, px, ground(px, pz) + 0.1, pz, palette, { speed: 0.2, up: 2.6, gravity: -1.2, life: 0.8, size: 0.05 }); }
                FXStage.light(x, ground(x, z) + 1, z, SpellFX.PALETTE[palette].light, 10 + radius * 5, 0.5, 'pulse', radius * 3);
            });
        },
        thorn({ x, z, burning }) {
            const g = ground(x, z);
            FXParticles.burst(3, x, g + 0.1, z, { kind: 'smoke', color: [0.09, 0.06, 0.04], occ: 0.7, speed: 1.2, up: 0.6, gravity: -0.3, size: 0.25, grow: 2.2, life: 0.7 });
            FXGround.spawn({ kind: 'scorch', x, z, radius: 0.9, life: 3.5, palette: 'fire' });
            if (burning) { motes(8, x, g + 0.4, z, 'fire', { kind: 'flame', speed: 0.6, size: 0.3, life: 0.55 }); FXStage.light(x, g + 1, z, SpellFX.PALETTE.fire.light, 16, 0.5, 'flicker', 7); }
        },
        cloud({ x, z, radius }) {
            const g = ground(x, z);
            for (let i = 0; i < 6; i++) FXParticles.burst(5, x + (Math.random() - 0.5) * radius, g + 7, z + (Math.random() - 0.5) * radius, { kind: 'smoke', color: [0.14, 0.17, 0.22], occ: 0.55, speed: 0.5, gravity: 0, size: 1.1, grow: 1.6, life: 2.8, delay: i * 0.35 });
            FXGround.spawn({ kind: 'frost', x, z, radius: radius * 0.85, life: 6, palette: 'frost' });
            FXStage.light(x, g + 5, z, SpellFX.PALETTE.frost.light, 30, 3.2, 'flicker', radius * 3);
        },
        impact({ x, z }) {
            FXGround.spawn({ kind: 'ring', x, z, radius: 0.7, life: 0.25, palette: 'frost' });
            motes(5, x, ground(x, z) + 0.1, z, 'frost', { kind: 'shard', speed: 3, gravity: 12, size: 0.07, life: 0.5 });
        },
        shout({ x, z, h }) {
            const g = ground(x, z), pal = SpellFX.PALETTE.gold;
            for (let i = 0; i < 26; i++) { const a = h + (Math.random() - 0.5) * 1.3, v = 7 + Math.random() * 9; FXParticles.spawn({ kind: i % 3 ? 'ember' : 'smoke', pos: [x + Math.sin(a) * 0.8, g + 0.2 + Math.random() * 1.2, z + Math.cos(a) * 0.8], vel: [Math.sin(a) * v, Math.random(), Math.cos(a) * v], color: i % 3 ? pal.core : [0.16, 0.12, 0.08], body: pal.body, occ: i % 3 ? undefined : 0.5, size: i % 3 ? 0.06 : 0.3, grow: i % 3 ? 0.6 : 2.4, drag: 2.5, life: 0.6 }); }
            FXStage.ripple(x + Math.sin(h) * 2, g + 1, z + Math.cos(h) * 2, 5, 0.4);
            FXStage.kick(x, z, 0.3);
        },
        isa({ x, z }) { motes(30, x, ground(x, z) + 0.5, z, 'frost', { kind: 'shard', speed: 5, up: 0.5, gravity: 5, life: 0.9 }); FXStage.ripple(x, ground(x, z) + 0.8, z, 7, 0.5); },
        berkana({ x, z }) {
            const g = ground(x, z);
            for (let i = 0; i < 3; i++) FXRibbons.spawn({ path: spiral(x, g, z, 1.1, 0.35, 2.6, i * 2.1, 5), width: 0.13, life: 1.6, delay: i * 0.18, palette: 'gold', style: 'flow' });
            motes(36, x, g + 0.2, z, 'gold', { speed: 0.9, up: 2.2, gravity: -0.8, life: 1.8 });
            FXStage.light(x, g + 1.6, z, SpellFX.PALETTE.gold.light, 26, 2, 'pulse', 9);
        },
        uruz({ x, z }) {
            const g = ground(x, z);
            for (let i = 0; i < 4; i++) FXRibbons.spawn({ path: spiral(x, g, z, 1.3, 0.5, 2.2, i * 1.57, 3.5), width: 0.17, life: 1.1, palette: 'blood', style: 'blood' });
            motes(30, x, g + 0.3, z, 'fire', { kind: 'ember', speed: 3, up: 1.6, life: 1.1 });
            FXStage.shell(x, playerY() + 1, z, { kind: 'dome', palette: 'blood', from: 1.8, to: 0.4, life: 0.5 });
            FXStage.light(x, g + 1.2, z, 0xff3018, 30, 1, 'flicker', 9);
            FXStage.kick(x, z, 0.25);
        },
        veil({ x, z }) {
            const g = ground(x, z);
            for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; FXParticles.spawn({ kind: 'smoke', pos: [x + Math.cos(a) * 1.3, g + Math.random() * 1.8, z + Math.sin(a) * 1.3], color: [0.11, 0.11, 0.15], occ: 0.6, size: 0.35, grow: 1.8, life: 1.3, orbit: { x, y: g + 1, z, spin: 3.5, pull: 0.5 } }); }
            FXStage.ripple(x, g + 1, z, 4, 0.7);
        },
        fold({ x, z, h }) {
            const nx = GameState.x, nz = GameState.z, g = ground(x, z), g2 = ground(nx, nz);
            for (let i = 0; i < 3; i++) FXRibbons.spawn({ from: [x, g + 0.4 + i * 0.55, z], to: [nx, g2 + 0.4 + i * 0.55, nz], width: 0.45 - i * 0.08, life: 0.7, delay: i * 0.05, palette: 'void', style: 'void' });
            for (const [px, pz, py] of [[x, z, g], [nx, nz, g2]]) { motes(20, px, py + 1, pz, 'void', { speed: 3.5, gravity: 0, life: 0.6 }); FXParticles.burst(8, px, py + 0.8, pz, { kind: 'smoke', color: [0.07, 0.03, 0.1], occ: 0.8, speed: 1, size: 0.4, grow: 2.2, life: 0.9 }); }
            FXStage.light(nx, g2 + 1.2, nz, SpellFX.PALETTE.void.light, 34, 0.5, 'pulse', 10);
            FXStage.kick(nx, nz, 0.3);
        },
        sol({ x, z }) {
            const g = ground(x, z), pal = SpellFX.PALETTE.gold;
            for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; FXRibbons.spawn({ from: [x, g + 1.2, z], to: [x + Math.cos(a) * 11, g + 0.2, z + Math.sin(a) * 11], width: 0.3, life: 0.55, delay: 0.12, palette: 'gold', style: 'flow' }); }
            FXStage.shell(x, g + 1, z, { kind: 'dome', palette: 'gold', from: 0.4, to: 11, life: 0.8 });
            motes(60, x, g + 1, z, 'gold', { speed: 9, up: 0.4, drag: 1.2, life: 1.3 });
            FXStage.flash(`#${pal.light.toString(16)}`, 0.35 * FXStage.near(x, z), 0.25);
            FXStage.kick(x, z, 0.5);
        },
        soul({ x, z }) {
            const g = ground(x, z), px = GameState.x, pz = GameState.z, gp = ground(px, pz);
            FXRibbons.spawn({ path: (k) => [x + (px - x) * k + Math.sin(k * 9) * 0.35 * Math.sin(k * 3.14), g + 0.3 + (gp + 1 - g) * k + Math.sin(k * 3.14) * 1.5, z + (pz - z) * k + Math.cos(k * 7) * 0.35 * Math.sin(k * 3.14)], width: 0.16, life: 1.4, palette: 'soul', style: 'flow' });
            motes(40, x, g + 0.1, z, 'soul', { speed: 0.6, up: 3, gravity: -1, life: 1.4 });
        },
        champion({ x, z }) {
            const g = ground(x, z);
            FXStage.shell(x, g + 1, z, { kind: 'dome', palette: 'storm', from: 0.5, to: 22, life: 1.5 });
            for (let i = 0; i < 6; i++) FXRibbons.spawn({ path: spiral(x, g, z, 3.2, 0.3, 8, i * 1.05, 6), width: 0.12, life: 2, delay: i * 0.1, palette: 'storm', style: 'flow' });
            for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, d = 2 + Math.random() * 14; motes(1, x + Math.cos(a) * d, g + 0.3 + Math.random() * 4, z + Math.sin(a) * d, 'frost', { speed: 0.05, up: 0, gravity: 0, drag: 8, size: 0.08, life: 2.6 }); }   // dust hanging still
            FXStage.flash('#bfe8ff', 0.5, 0.3);
            FXStage.kick(x, z, 0.55);
        }
    };
    Runecraft.flourish = function (kind, o) { if (SpellFX.ready && EXTRA[kind]) EXTRA[kind](o); };
    Runecraft.shell = function (colour) {
        if (!SpellFX.ready) return old.shell.apply(this, arguments);
        if (this.ward2) this.ward2.life = 0;
        const palette = school(colour), pal = SpellFX.PALETTE[palette];
        const body = () => [GameState.x, (World3D.playerMesh?.position.y || 0) + 1.05, GameState.z];
        const s = FXStage.shell(...body(), { kind: 'dome', palette, from: 0.4, to: 1.35, life: 30, grow: 0.3, follow: (p) => { p.set(...body()); if (!(this.ward > 0)) { if (s?.live) s.live.age = s.live.life; } } });
        this.ward2 = s?.live || null;
        FXStage.light(...body(), pal.light, 18, 0.5, 'pulse', 7);
        FXGround.spawn({ kind: 'sigil', x: GameState.x, z: GameState.z, radius: 1.5, life: 0.8, palette });
    };
    Runecraft.bolt = function (x, z, h, colour, dmg) {
        old.bolt.apply(this, arguments);
        const f = this.fx[this.fx.length - 1];
        if (!SpellFX.ready || !f) return;
        const pal = SpellFX.PALETTE[school(colour)], tick = f.tick;
        f.mesh.visible = false;
        const light = FXStage.light(f.mesh.position.x, f.mesh.position.y, f.mesh.position.z, pal.light, 20, 1.1, 'steady', 9);
        f.tick = (g, u, dt) => {
            const p = g.mesh.position, at = [p.x, p.y, p.z];
            light?.position.copy(p);
            for (let i = 0; i < 2; i++) FXParticles.spawn({ kind: 'flame', pos: at, vel: [(Math.random() - 0.5), 0.5, (Math.random() - 0.5)], color: pal.core, body: pal.body, size: 0.28, grow: 1.7, life: 0.24 });
            FXParticles.spawn({ kind: 'smoke', pos: at, vel: [0, 0.6, 0], color: pal.dark, occ: 0.6, size: 0.18, grow: 2.4, life: 0.5, delay: 0.05 });
            tick(g, u, dt);
            if (g.life > 0) return;
            if (light?.userData.fx) light.userData.fx.life = 0.05;
            FXStage.shell(p.x, p.y, p.z, { kind: 'fire', palette: 'fire', from: 0.3, to: 1.5, life: 0.4 });
            FXStage.light(p.x, p.y + 0.5, p.z, pal.light, 40, 0.6, 'flicker', 12);
            FXGround.spawn({ kind: 'scorch', x: p.x, z: p.z, radius: 1.4, life: 6, palette: 'fire' });
            FXStage.kick(p.x, p.z, 0.24);
        };
    };
})();
