// Basalt fissure (fire and stone): the ground splits along a line from the caster, molten in the seam, and black pillars
// punch up one after another.
FXDirector.school('earth', {
    palette: 'fire', gather: 0.16, gatherLight: 'flicker', flash: 'rgba(255,140,50,1)',
    gatherFx(ctx) { ctx.sigil(ctx.target.x, ctx.target.z, ctx.spell.radius * 0.5, 0.7, 'gold'); },
    release(ctx) {
        const pal = SpellFX.PALETTE.fire, o = ctx.origin, t = ctx.target, dx = t.x - o.x, dz = t.z - o.z, len = Math.hypot(dx, dz) || 1, n = 7;
        const erupt = (x, z, big) => {
            const g = SpellFX.ground(x, z);
            for (let i = 0; i < (big ? 6 : 2); i++) FXSolids.spawn('rock', { x: x + (Math.random() - 0.5) * (big ? 1.8 : 0.6), z: z + (Math.random() - 0.5) * (big ? 1.8 : 0.6), height: (big ? 1.9 : 1) * (0.6 + Math.random() * 0.7), width: big ? 0.9 : 0.6, yaw: Math.random() * 3, rx: (Math.random() - 0.5) * 0.5, rz: (Math.random() - 0.5) * 0.5, life: 2.6 });
            FXGround.spawn({ kind: 'scorch', x, z, radius: big ? 2.4 : 0.95, life: 7, palette: 'fire' });
            FXParticles.burst(big ? 24 : 7, x, g + 0.2, z, { kind: 'ember', color: pal.core, body: pal.body, speed: 6, up: 1.1, gravity: 12, bounce: 0.35, size: 0.06, life: 0.8 });
            FXParticles.burst(big ? 14 : 4, x, g + 0.2, z, { kind: 'smoke', color: [0.16, 0.12, 0.09], occ: 0.75, speed: big ? 3 : 1.4, drag: 2, size: 0.4, grow: 2.4, life: 1.2, radius: 0.4 });
        };
        for (let i = 1; i < n; i++) ctx.after(i * 0.045, () => {
            const k = i / n, side = (i % 2 ? 1 : -1) * 0.25;
            erupt(o.x + dx * k - dz / len * side, o.z + dz * k + dx / len * side, false);
            if (i % 2) FXStage.light(o.x + dx * k, SpellFX.ground(o.x, o.z) + 0.5, o.z + dz * k, pal.light, 14, 0.5, 'flicker', 7);
        });
        ctx.after(n * 0.045, () => {
            erupt(t.x, t.z, true);
            FXStage.light(t.x, SpellFX.ground(t.x, t.z) + 1.2, t.z, pal.light, 60, 1, 'flicker', 15);
            FXStage.kick(t.x, t.z, 0.45);
            FXGround.spawn({ kind: 'ring', x: t.x, z: t.z, radius: ctx.spell.radius * 0.8, life: 0.4, palette: 'fire' });
            ctx.hit(t.x, t.z, ctx.spell.radius, { knock: 1.3, weight: 0.95, palette: 'fire' });
        });
    }
});
