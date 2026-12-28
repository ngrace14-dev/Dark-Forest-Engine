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
        FXGround.spawn({ kind: palette === 'frost' ? 'frost' : palette === 'fire' ? 'scorch' : 'rune', x, z, radius: radius * 0.7, life: 5, palette });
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
