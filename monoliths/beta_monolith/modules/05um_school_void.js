// Void: everything falls inward first. The light dips, a hole with a burning rim opens and drags in what is near, then it
// collapses and lets go all at once, leaving warped wisps and burnt-in runes.
FXDirector.school('singularity', {
    palette: 'void', gather: 0.22, gatherLight: 'dip', flash: 'rgba(160,80,255,1)',
    gatherFx(ctx) {
        ctx.sigil(ctx.target.x, ctx.target.z, ctx.spell.radius * 0.5, 1.25);
        ctx.sigil(ctx.target.x, ctx.target.z, ctx.spell.radius * 0.28, 1.25, 'arcane');
    },
    release(ctx) {
        const pal = SpellFX.PALETTE.void, t = ctx.target, g = SpellFX.ground(t.x, t.z), y = g + 1.3, HOLD = 0.85, reach = ctx.spell.radius;
        FXStage.shell(t.x, y, t.z, { kind: 'void', palette: 'void', from: 0.1, to: 1.15, life: HOLD, grow: 0.3 });
        FXStage.light(t.x, y, t.z, 0x6a1fb0, 14, HOLD, 'dip', 12);
        for (let i = 0; i < (SpellFX.level === 'low' ? 3 : 7); i++) {
            const a0 = i / 7 * Math.PI * 2, tilt = (Math.random() - 0.5) * 2;
            const ribbon = FXRibbons.spawn({ width: 0.17, life: HOLD, palette: 'void', style: 'void',
                path: (k) => { const spin = SpellFX.time * 5 + a0 + k * 3.2, r = 0.5 + k * 3 * (1 - Math.min(0.75, (ribbon?.live?.age || 0) / HOLD)); return [t.x + Math.cos(spin) * r, y + Math.sin(spin * 0.7) * tilt * r * 0.35, t.z + Math.sin(spin) * r]; } });
        }
        ctx.during(0, HOLD - 0.1, (k, dt) => {
            for (let i = 0; i < 2; i++) {
                const a = Math.random() * 6.28, r = 1.5 + Math.random() * reach * 0.5;
                FXParticles.spawn({ kind: Math.random() < 0.3 ? 'shard' : 'mote', pos: [t.x + Math.cos(a) * r, g + Math.random() * 1.8, t.z + Math.sin(a) * r], color: pal.core, body: pal.body, occ: 0.4, size: 0.08, life: 0.5, orbit: { x: t.x, y, z: t.z, spin: 5, pull: r * 2.2 } });
            }
            // and whatever stands near is dragged in with it
            if (!ctx.cast.remote && !(typeof Coop !== 'undefined' && Coop.guest())) for (const f of FXDirector.foes(t.x, t.z, reach)) {
                const dx = t.x - f.e.x, dz = t.z - f.e.z, d = Math.hypot(dx, dz);
                if (d > 1.1) { const s = Math.min(d - 1.1, 4.5 * dt / (FXDirector.MASS[f.kind] || 1)); f.e.x += dx / d * s; f.e.z += dz / d * s; }
            }
        });
        ctx.after(HOLD, () => {
            FXStage.shell(t.x, y, t.z, { kind: 'void', palette: 'void', from: 1.15, to: 3.6, life: 0.28 });
            FXStage.light(t.x, y, t.z, pal.light, 110, 0.6, 'pulse', 20);
            FXStage.flash('rgba(170,90,255,1)', 0.42 * FXStage.near(t.x, t.z), 0.14);
            FXStage.kick(t.x, t.z, 0.45);
            FXStage.ripple?.(t.x, y, t.z, reach * 0.8, 0.45);
            FXGround.spawn({ kind: 'ring', x: t.x, z: t.z, radius: reach * 0.85, life: 0.5, palette: 'void' });
            FXGround.spawn({ kind: 'stain', x: t.x, z: t.z, radius: 2.8, life: 6, palette: 'void' });
            FXGround.spawn({ kind: 'rune', x: t.x, z: t.z, radius: 2.4, life: 5, palette: 'void' });
            FXParticles.burst(70, t.x, y, t.z, { kind: 'ember', color: pal.core, body: pal.body, speed: 12, drag: 3, up: 0.3, size: 0.07, life: 0.7 });
            FXParticles.burst(16, t.x, y, t.z, { kind: 'smoke', color: pal.dark, occ: 0.9, speed: 3, drag: 2.5, up: 0.2, size: 0.5, grow: 2.2, life: 1.3 });
            ctx.hit(t.x, t.z, reach, { knock: 2.2, weight: 1, palette: 'void' });
        });
    }
});
// the quiet spells of shadow: a blink leaves a torn hole at both ends; the veil closes over
FXDirector.flourishes = {
    shadow_blink(from) {
        const pal = SpellFX.PALETTE.void;
        for (const [x, z, late] of [[from.x, from.z, 0], [GameState.x, GameState.z, 0.05]]) {
            const y = SpellFX.ground(x, z) + 1;
            FXStage.shell(x, y, z, { kind: 'void', palette: 'void', from: late ? 0.2 : 0.9, to: late ? 0.9 : 0.05, life: 0.26 });
            FXParticles.burst(22, x, y, z, { kind: 'shard', color: pal.core, body: pal.dark, occ: 0.95, speed: 3.5, drag: 3, gravity: 1.5, size: 0.12, life: 0.7, turb: 3, delay: late });
            FXParticles.burst(8, x, y - 0.5, z, { kind: 'smoke', color: pal.dark, occ: 0.85, speed: 1.2, size: 0.35, grow: 2.2, life: 0.8, delay: late });
            FXStage.light(x, y, z, pal.light, 24, 0.35, 'pulse', 9);
        }
        FXRibbons.spawn({ from: [from.x, SpellFX.ground(from.x, from.z) + 1, from.z], to: [GameState.x, SpellFX.ground(GameState.x, GameState.z) + 1, GameState.z], width: 0.3, life: 0.3, palette: 'void', style: 'void' });
        FXGround.spawn({ kind: 'stain', x: from.x, z: from.z, radius: 1.2, life: 2.5, palette: 'void' });
    },
    sensory_void(from) {
        const y = SpellFX.ground(from.x, from.z) + 1;
        FXStage.shell(from.x, y, from.z, { kind: 'void', palette: 'void', from: 2.6, to: 0.3, life: 0.5 });
        FXStage.light(from.x, y, from.z, 0x6a1fb0, 12, 0.6, 'dip', 9);
        FXGround.spawn({ kind: 'rune', x: from.x, z: from.z, radius: 1.6, life: 2.2, palette: 'void' });
    }
};
FXDirector.flourish = function (id, from) { if (SpellFX.init()) this.flourishes[id]?.(from); };
