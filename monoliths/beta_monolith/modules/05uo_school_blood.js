// Blood (the crimson domain): heavy and wet, lit rather than glowing. Arcs that fall under their own weight, drops that
// catch the light, bone splinters, pools that stay glossy, and pale wisps off whatever dies.
FXDirector.school('shrine', {
    palette: 'blood', gather: 0.22, flash: 'rgba(150,0,20,1)',
    gatherFx(ctx) { ctx.sigil(ctx.origin.x, ctx.origin.z, Math.min(9, ctx.spell.radius), 1.9); },
    release(ctx) {
        const pal = SpellFX.PALETTE.blood, soul = SpellFX.PALETTE.soul, o = ctx.origin, g = SpellFX.ground(o.x, o.z), R = Math.min(9, ctx.spell.radius), WAVES = 4;
        FXStage.shell(o.x, g, o.z, { kind: 'dome', palette: 'blood', from: 0.5, to: R, life: 1.6, grow: 0.3 });
        FXStage.light(o.x, g + 3, o.z, pal.light, 60, 1.7, 'steady', 20);
        FXStage.flash('rgba(160,0,24,1)', 0.3, 0.14);
        FXStage.kick(o.x, o.z, 0.32);
        FXGround.spawn({ kind: 'ring', x: o.x, z: o.z, radius: R, life: 0.55, palette: 'blood' });
        const arc = (cx, cz, delay) => {
            const a = Math.random() * 6.28, len = 1.4 + Math.random() * 1.6, h = 1 + Math.random() * 1.6, dx = Math.cos(a) * len, dz = Math.sin(a) * len;
            const base = SpellFX.ground(cx, cz);
            const path = (k) => [cx - dx / 2 + dx * k, base + 0.15 + h * 4 * k * (1 - k), cz - dz / 2 + dz * k];
            FXRibbons.spawn({ path, width: 0.2, life: 0.5, delay, grow: 0.14, palette: 'blood', style: 'blood' });
            const end = path(0.9);
            FXParticles.burst(9, end[0], end[1], end[2], { kind: 'drop', color: [0.42, 0.015, 0.03], occ: 0.97, speed: 3, lean: [dx, 0.5, dz], gravity: 13, bounce: 0.12, size: 0.07, life: 0.8, delay: delay + 0.1 });
        };
        const count = SpellFX.level === 'low' ? 3 : 6;
        for (let w = 0; w < WAVES; w++) ctx.after(0.1 + w * 0.3, () => {
            const foes = FXDirector.foes(o.x, o.z, ctx.spell.radius);
            for (let i = 0; i < count; i++) {
                const f = i < Math.min(3, foes.length * 2) ? foes[i % foes.length] : null, a = Math.random() * 6.28, r = 1.8 + Math.random() * (R - 2.2);
                arc(f ? f.e.x : o.x + Math.cos(a) * r, f ? f.e.z : o.z + Math.sin(a) * r, i * 0.035);
            }
            for (const f of foes) FXGround.spawn({ kind: 'blood', x: f.e.x + (Math.random() - 0.5), z: f.e.z + (Math.random() - 0.5), radius: 0.8 + Math.random() * 0.5, life: 11, palette: 'blood' });
            if (!foes.length) { const a = Math.random() * 6.28, r = Math.random() * R * 0.7; FXGround.spawn({ kind: 'blood', x: o.x + Math.cos(a) * r, z: o.z + Math.sin(a) * r, radius: 1.1, life: 11, palette: 'blood' }); }
            for (let i = 0; i < 4; i++) { const a = Math.random() * 6.28, r = 2 + Math.random() * (R - 2); FXSolids.spawn('bone', { x: o.x + Math.cos(a) * r, z: o.z + Math.sin(a) * r, width: 1, life: 4, vel: [(Math.random() - 0.5) * 3, 4 + Math.random() * 3, (Math.random() - 0.5) * 3] }); }
            ctx.hit(o.x, o.z, ctx.spell.radius, { damage: Math.ceil(ctx.spell.damage / WAVES), knock: 0.3, weight: w === WAVES - 1 ? 0.8 : 0.15, palette: 'blood', flora: w === 0 });
            // the dead give up something pale
            for (const f of foes) if (f.e.isKO || f.e.hp <= 0) {
                FXParticles.burst(16, f.e.x, g + 0.6, f.e.z, { kind: 'mote', color: soul.core, body: soul.body, speed: 0.6, up: 1.4, gravity: -2.2, size: 0.09, life: 1.4, turb: 4 });
                FXParticles.burst(8, f.e.x, g + 0.4, f.e.z, { kind: 'smoke', color: [0.09, 0.09, 0.09], occ: 0.6, speed: 0.6, gravity: -0.8, size: 0.3, grow: 2.2, life: 1.3 });
            }
        });
    }
});
