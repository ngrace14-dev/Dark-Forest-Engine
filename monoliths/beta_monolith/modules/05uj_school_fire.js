// Fire (6-sigil solar blast): a comet thrown from the hand, then a boiling detonation that soots over, smoke to frame
// it, embers that bounce, and a floor left cracked and glowing.
FXDirector.school('blast', {
    palette: 'fire', gather: 0.2, gatherLight: 'flicker', flash: 'rgba(255,170,70,1)',
    gatherFx(ctx) { ctx.sigil(ctx.target.x, ctx.target.z, ctx.spell.radius * 0.55, 0.62); },
    release(ctx) {
        const pal = SpellFX.PALETTE.fire, a = ctx.hand, b = [ctx.target.x, ctx.target.y + 0.6, ctx.target.z];
        const at = (k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.sin(k * Math.PI) * 1.5, a[2] + (b[2] - a[2]) * k];
        const dist = Math.hypot(b[0] - a[0], b[2] - a[2]), fly = Math.max(0.16, Math.min(0.42, dist / 22));
        FXStage.shell(a[0], a[1], a[2], { kind: 'fire', palette: 'fire', from: 0.34, to: 0.42, life: fly + 0.02, follow: (p, k) => p.set(...at(Math.min(1, k * (fly + 0.02) / fly))) });
        const trail = FXRibbons.spawn({ path: (k) => at(k * (trail?.head || 0)), width: 0.3, life: fly + 0.22, palette: 'fire', style: 'flow' });
        const light = FXStage.light(a[0], a[1], a[2], pal.light, 22, fly + 0.05, 'steady', 10);
        ctx.during(0, fly, (k) => {
            if (trail) trail.head = k;
            const p = at(k);
            light?.position.set(...p);
            FXParticles.spawn({ kind: 'flame', pos: p, vel: [(Math.random() - 0.5), 0.6, (Math.random() - 0.5)], color: pal.core, body: pal.body, size: 0.34, grow: 1.7, life: 0.3 });
            FXParticles.spawn({ kind: 'smoke', pos: p, vel: [0, 0.7, 0], color: pal.dark, occ: 0.75, size: 0.24, grow: 2.6, life: 0.7, delay: 0.06 });
            FXParticles.burst(2, p[0], p[1], p[2], { kind: 'ember', color: pal.core, body: pal.body, speed: 2, size: 0.04, life: 0.5, gravity: 5, bounce: 0.35 });
        });
        ctx.after(fly, () => this.detonate(ctx, b));
    },
    detonate(ctx, [x, y, z]) {
        const pal = SpellFX.PALETTE.fire, R = ctx.spell.radius * 0.45, g = SpellFX.ground(x, z);
        FXStage.shell(x, g + 0.7, z, { kind: 'fire', palette: 'fire', from: 0.4, to: R * 0.85, life: 0.55 });
        FXStage.light(x, g + 1.6, z, pal.light, 90, 1.25, 'flicker', 18);
        FXStage.flash('rgba(255,190,90,1)', 0.38 * FXStage.near(x, z), 0.12);
        FXStage.kick(x, z, 0.42);
        FXStage.ripple?.(x, g + 0.8, z, R * 2.2, 0.4);
        FXGround.spawn({ kind: 'ring', x, z, radius: ctx.spell.radius * 0.9, life: 0.45, palette: 'fire' });
        FXGround.spawn({ kind: 'scorch', x, z, radius: R * 1.25, life: 9, palette: 'fire' });
        FXParticles.burst(34, x, y, z, { kind: 'flame', color: [3.2, 2.0, 0.7], body: pal.body, speed: 7, drag: 4, up: 0.45, size: 0.55, grow: 1.9, life: 0.55, turb: 5 });
        FXParticles.burst(70, x, y, z, { kind: 'ember', color: pal.core, body: pal.body, speed: 10, drag: 1.4, up: 0.8, gravity: 9, bounce: 0.4, size: 0.055, life: 1.1, turb: 4 });
        FXParticles.burst(24, x, y + 0.3, z, { kind: 'smoke', color: pal.dark, occ: 0.85, speed: 3.6, drag: 2.2, up: 0.5, gravity: -1.2, size: 0.6, grow: 2.4, life: 1.5, radius: R * 0.5, delay: 0.1 });
        ctx.hit(x, z, ctx.spell.radius, { knock: 1.7, weight: 1, palette: 'fire', burn: 2 });
        ctx.during(0.2, 1.6, () => { if (Math.random() < 0.35) FXParticles.burst(1, x, g + 0.2, z, { kind: 'smoke', color: pal.dark, occ: 0.55, speed: 0.4, gravity: -0.8, size: 0.4, grow: 2.2, life: 1.4, radius: R }); });
    }
});
