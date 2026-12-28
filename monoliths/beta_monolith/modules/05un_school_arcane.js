// Arcane: clean geometry. A seam cut across space in front of the caster, sharp shards, ringed runes; and the gold and
// portal castings.
FXDirector.school('cleave', {
    palette: 'arcane', gather: 0.11, flash: 'rgba(225,210,255,1)',
    release(ctx) {
        const pal = SpellFX.PALETTE.arcane, o = ctx.origin, yaw = ctx.yaw, R = Math.min(ctx.spell.radius, 5) * 0.72;
        const at = (k, lift = 0) => { const a = yaw + (k - 0.5) * 2.3; return [o.x + Math.sin(a) * R, o.y + 1.05 + lift + Math.sin(k * Math.PI) * 0.35, o.z + Math.cos(a) * R]; };
        FXRibbons.spawn({ path: (k) => at(k), width: 0.55, life: 0.42, grow: 0.09, palette: 'arcane', style: 'flow' });
        FXRibbons.spawn({ path: (k) => at(k), width: 0.1, life: 0.26, grow: 0.09, palette: 'gold', style: 'flow' });
        FXRibbons.spawn({ path: (k) => at(1 - k, -0.45), width: 0.3, life: 0.36, delay: 0.05, grow: 0.09, palette: 'arcane', style: 'flow' });
        const c = at(0.5);
        for (let i = 0; i <= 8; i++) { const p = at(i / 8); FXParticles.burst(4, p[0], p[1], p[2], { kind: 'shard', color: pal.core, body: pal.body, speed: 4, lean: [Math.sin(yaw) * 3, 0, Math.cos(yaw) * 3], drag: 3, gravity: 3, size: 0.09, life: 0.55, delay: i * 0.011 }); }
        FXStage.light(c[0], c[1], c[2], pal.light, 48, 0.4, 'pulse', 13);
        FXStage.flash('rgba(230,215,255,1)', 0.22, 0.07);
        FXStage.kick(c[0], c[2], 0.3);
        FXGround.spawn({ kind: 'rune', x: c[0], z: c[2], radius: 1.9, life: 3.5, palette: 'arcane' });
        FXGround.spawn({ kind: 'ring', x: o.x, z: o.z, radius: R * 1.25, life: 0.36, palette: 'arcane' });
        ctx.after(0.06, () => ctx.hit(c[0], c[2], ctx.spell.radius, { knock: 1.2, weight: 0.7, palette: 'arcane' }));
    }
});
Object.assign(FXDirector.flourishes, {
    illumination() {
        const pal = SpellFX.PALETTE.gold, x = GameState.x, z = GameState.z, y = SpellFX.ground(x, z);
        if (!GameState.loadout?.illuminationActive) { FXParticles.burst(14, x, y + 2, z, { kind: 'mote', color: pal.core, body: pal.body, speed: 1.5, gravity: 2, size: 0.06, life: 0.7 }); return; }
        FXGround.spawn({ kind: 'sigil', x, z, radius: 1.5, life: 0.9, palette: 'gold' });
        for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28; FXParticles.spawn({ kind: 'mote', pos: [x + Math.cos(a) * 1.3, y + 0.2, z + Math.sin(a) * 1.3], color: pal.core, body: pal.body, size: 0.08, life: 0.7, orbit: { x, y: y + 2.2, z, spin: 6, pull: 2 } }); }
        FXStage.light(x, y + 2.2, z, pal.light, 30, 0.8, 'pulse', 10);
    },
    weave(from, palette) {
        const pal = SpellFX.PALETTE[palette], x = from.x + Math.sin(GameState.heading) * 3, z = from.z + Math.cos(GameState.heading) * 3, y = SpellFX.ground(x, z) + 1.2;
        FXGround.spawn({ kind: 'sigil', x, z, radius: 1.8, life: 1.2, palette });
        FXStage.light(x, y, z, pal.light, 34, 0.9, 'pulse', 11);
        FXParticles.burst(36, x, y, z, { kind: 'shard', color: pal.core, body: pal.body, speed: 3.5, drag: 2.5, size: 0.08, life: 0.9, turb: 2 });
    },
    weave_blue(from) { this.weave(from, 'storm'); },
    weave_purple(from) { this.weave(from, 'void'); }
});
