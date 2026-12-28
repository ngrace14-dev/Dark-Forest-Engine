// Lightning: instant and staccato. A needle-bright trunk with forks that end in the air, re-struck as it flickers, a hard
// strobe, sparks that kick off what it hits, and pinpoint burns. No soft clouds.
const FXStorm = {
    strike(ctx, from, to, width = 0.26) {
        const pal = SpellFX.PALETTE.storm;
        FXRibbons.spawn({ from, to, width, life: 0.24, palette: 'storm', jag: Math.min(1.1, 0.14 * Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2])), forks: SpellFX.level === 'low' ? 2 : 4 });
        FXRibbons.spawn({ from, to, width: width * 0.5, life: 0.18, delay: 0.07, palette: 'storm', jag: 0.9 });
        for (const p of [from, to]) {
            FXParticles.burst(3, p[0], p[1], p[2], { kind: 'mote', color: pal.core, body: pal.body, speed: 0.2, size: 0.45, life: 0.07 });
            FXParticles.burst(16, p[0], p[1], p[2], { kind: 'ember', color: pal.core, body: pal.body, speed: 9, gravity: 16, bounce: 0.55, size: 0.04, life: 0.45 });
        }
    },
    ground(x, z, radius) {
        const g = SpellFX.ground(x, z);
        FXStage.light(x, g + 1.4, z, SpellFX.PALETTE.storm.light, 70, 0.22, 'strobe', 16);
        FXGround.spawn({ kind: 'scorch', x, z, radius, life: 6, palette: 'storm' });
        FXParticles.burst(5, x, g + 0.1, z, { kind: 'smoke', color: [0.1, 0.1, 0.13], occ: 0.6, speed: 0.6, gravity: -0.7, size: 0.22, grow: 2.4, life: 1.1, delay: 0.12 });
    },
    // from the body struck first on to the others it reaches
    chain(ctx, x, z) {
        const others = FXDirector.foes(x, z, ctx.spell.radius).slice(0, 4);
        others.forEach((f, i) => {
            const y = SpellFX.ground(f.e.x, f.e.z) + 1;
            FXRibbons.spawn({ from: [x, SpellFX.ground(x, z) + 0.9, z], to: [f.e.x, y, f.e.z], width: 0.12, life: 0.2, delay: 0.03 * i, palette: 'storm', jag: 0.6 });
        });
    }
};
FXDirector.school('stroke', {
    palette: 'storm', gather: 0.09, gatherLight: 'strobe', flash: 'rgba(170,215,255,1)',
    release(ctx) {
        const t = ctx.target, to = [t.x, t.y + 0.8, t.z];
        FXStorm.strike(ctx, ctx.hand, to);
        FXStage.flash('rgba(185,220,255,1)', 0.3 * FXStage.near(t.x, t.z), 0.06);
        FXStage.light(ctx.hand[0], ctx.hand[1], ctx.hand[2], SpellFX.PALETTE.storm.light, 30, 0.16, 'strobe', 9);
        FXStorm.ground(t.x, t.z, 0.9);
        FXStage.kick(t.x, t.z, 0.2);
        ctx.after(0.04, () => { FXStorm.chain(ctx, t.x, t.z); ctx.hit(t.x, t.z, ctx.spell.radius, { knock: 0.35, weight: 0.45, palette: 'storm' }); });
    }
});
FXDirector.school('sky_bolt', {
    palette: 'storm', gather: 0.22, gatherLight: 'strobe', flash: 'rgba(170,215,255,1)',
    gatherFx(ctx) {
        const t = ctx.target;
        ctx.sigil(t.x, t.z, ctx.spell.radius * 0.6, 0.55);
        ctx.during(0, 0.2, () => { if (Math.random() < 0.5) { const a = Math.random() * 6.28, r = ctx.spell.radius * 0.55; FXRibbons.spawn({ from: [t.x + Math.cos(a) * r, t.y + 0.05, t.z + Math.sin(a) * r], to: [t.x, t.y + 0.5 + Math.random(), t.z], width: 0.05, life: 0.09, palette: 'storm', jag: 0.5 }); } });
    },
    release(ctx) {
        const t = ctx.target, g = SpellFX.ground(t.x, t.z);
        for (let i = 0; i < 3; i++) ctx.after(i * 0.08, () => FXStorm.strike(ctx, [t.x + (Math.random() - 0.5) * 3, g + 12, t.z + (Math.random() - 0.5) * 3], [t.x, g + 0.1, t.z], i ? 0.22 : 0.45));
        FXStage.flash('rgba(200,230,255,1)', 0.4 * FXStage.near(t.x, t.z), 0.1);
        FXStage.kick(t.x, t.z, 0.4);
        FXStage.ripple?.(t.x, g + 0.5, t.z, ctx.spell.radius, 0.3);
        FXGround.spawn({ kind: 'ring', x: t.x, z: t.z, radius: ctx.spell.radius, life: 0.35, palette: 'storm' });
        FXStorm.ground(t.x, t.z, 1.7);
        ctx.after(0.03, () => { FXStorm.chain(ctx, t.x, t.z); ctx.hit(t.x, t.z, ctx.spell.radius, { knock: 0.9, weight: 0.85, palette: 'storm' }); });
    }
});
