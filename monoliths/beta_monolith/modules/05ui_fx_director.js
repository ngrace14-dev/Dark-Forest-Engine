// Every spell runs the same five beats: it gathers, lets go, flies or lands, strikes, and leaves a mark. Damage happens
// when the spell arrives, not when the key is pressed, and a spell still gathering can be broken off by a dodge.
const FXDirector = {
    tasks: [], schools: {}, cast: null, flashes: [], nextId: 1, solids: {},

    school(kinds, def) { for (const k of kinds.split(' ')) this.schools[k] = def; },
    has(kind) { return Boolean(this.schools[kind]) && SpellFX.init(); },

    after(delay, fn, cast = null) { this.tasks.push({ wait: delay, fn, cast, once: true }); },
    during(delay, dur, fn, cast = null) { this.tasks.push({ wait: delay, dur, age: 0, fn, cast }); },

    // a partner's cast, seen here: the whole show, none of the harm (their blows reach the host on their own)
    remote({ s, o, t, yaw } = {}) {
        const spell = ItemAndMagicCatalog.getSpellById(s), ok = (p) => p && [p.x, p.y, p.z].every(Number.isFinite);
        if (!spell || !this.has(spell.vfxKind || spell.id) || !ok(o) || !ok(t) || !Number.isFinite(yaw) || !SpellFX.ready) return;
        if (Math.hypot(o.x - GameState.x, o.z - GameState.z) > 60) return;
        this.begin(spell, { origin: o, target: t, yaw }, true);
    },

    begin(spell, { origin, target, yaw }, remote = false) {
        const def = this.schools[spell.vfxKind || spell.id], pal = SpellFX.PALETTE[def.palette];
        const cast = { id: this.nextId++, spell, released: false, cancelled: false, sigils: [], remote };
        if (!remote) {
            this.cast = cast;
            const flat = (p) => ({ x: p.x, y: p.y, z: p.z });
            if (typeof Coop !== 'undefined' && Coop.live()) Coop.send('CAST', { s: spell.id, o: flat(origin), t: flat(target), yaw });
        }
        const hand = [origin.x + Math.sin(yaw) * 0.55 + Math.cos(yaw) * 0.22, origin.y + 1.25, origin.z + Math.cos(yaw) * 0.55 - Math.sin(yaw) * 0.22];
        const ctx = {
            spell, def, origin, target, yaw, hand, cast,
            after: (d, fn) => this.after(d, fn, cast),
            during: (d, dur, fn) => this.during(d, dur, fn, cast),
            sigil: (x, z, radius, life, palette = def.palette) => { const m = FXGround.spawn({ kind: 'sigil', x, z, radius, life, palette }); if (m) cast.sigils.push(m); return m; },
            hit: (x, z, radius, opts = {}) => remote ? 0 : this.hit(x, z, radius, Object.assign({ damage: spell.damage || 0 }, opts))
        };
        // gather: wisps drawn in to the hand, a mark under the caster, the light coming up
        const g = def.gather;
        ctx.sigil(origin.x, origin.z, 1.25, g + 0.3);
        FXParticles.burst(22, hand[0], hand[1], hand[2], { kind: 'mote', color: pal.core, body: pal.body, speed: 0, radius: 0.1, size: 0.05, life: g });
        for (let i = 0; i < (SpellFX.level === 'low' ? 10 : 26); i++) {
            const a = Math.random() * Math.PI * 2, r = 0.7 + Math.random() * 0.8;
            FXParticles.spawn({ kind: 'mote', pos: [hand[0] + Math.cos(a) * r, hand[1] + (Math.random() - 0.5), hand[2] + Math.sin(a) * r], color: pal.core, body: pal.body, size: 0.07, grow: 0.3, life: g + 0.05,
                orbit: { x: hand[0], y: hand[1], z: hand[2], spin: 9, pull: r / g } });
        }
        FXStage.light(hand[0], hand[1], hand[2], pal.light, 9, g + 0.12, def.gatherLight || 'pulse', 7);
        def.gatherFx?.(ctx);
        this.after(g, () => {
            cast.released = true;
            FXStage.flash(def.flash, 0.2 * FXStage.near(origin.x, origin.z), 0.07);
            FXGround.spawn({ kind: 'ring', x: origin.x, z: origin.z, radius: 2.2, life: 0.3, palette: def.palette });
            FXParticles.burst(14, hand[0], hand[1], hand[2], { kind: 'ember', color: pal.core, body: pal.body, speed: 5, lean: [Math.sin(yaw) * 5, 0, Math.cos(yaw) * 5], size: 0.07, life: 0.22, drag: 6 });
            def.release(ctx);
        }, cast);
        return cast;
    },
    // only while it is still gathering
    cancel() {
        const c = this.cast;
        if (!c || c.released || c.cancelled) return false;
        c.cancelled = true;
        this.tasks = this.tasks.filter((t) => t.cast !== c);
        for (const m of c.sigils) FXGround.drop(m);
        const ld = GameState.loadout;
        if (ld) { ld.magicka = Math.min(ld.maxMagicka || 100, ld.magicka + (c.spell.magickaCost || 0)); if (ld.spellCooldowns) delete ld.spellCooldowns[c.spell.id]; }
        this.cast = null;
        return true;
    },

    // ---------- what it does to whoever it reaches ----------
    foes(x, z, radius) {
        const out = [], near = (e) => Math.hypot(e.x - x, e.z - z) <= radius;
        for (const t of HostileThreatsSystem.threats) if (t.active && !t.isKO && t.hp > 0 && near(t)) out.push({ e: t, kind: 'threat' });
        for (const a of WorldNodesSystem.actors) {
            if (a.isKO || a.containedIn || a.carriedBy === 'player' || !near(a)) continue;
            if (['BANDIT', 'RAIDER', 'PREDATOR', 'STALKER'].includes(a.role) || a.actorCategory === 'HOSTILE_BANDIT' || a.actorCategory === 'HOSTILE_PREDATOR'
                || (a.role === 'GUARD' && (a.mind?.state === 'ALERT' || a.agenda === 'PURSUE_CRIMINAL'))) out.push({ e: a, kind: 'actor' });
        }
        if (typeof Wolves !== 'undefined') for (const w of Wolves.all()) if (!w.isKO && near(w)) out.push({ e: w, kind: 'wolf' });
        if (typeof Bears !== 'undefined') for (const b of Bears.foes()) if (near(b)) out.push({ e: b, kind: 'bear' });
        if (typeof Leafborn !== 'undefined') for (const l of Leafborn.foes()) if (near(l)) out.push({ e: l, kind: 'leaf' });
        if (typeof Snakes !== 'undefined') for (const n of Snakes.list) if (!n.isKO && near(n)) out.push({ e: n, kind: 'snake' });
        return out;
    },
    MASS: { bear: 3, threat: 2.2, leaf: 1.6, snake: 2, actor: 1, wolf: 0.8 },
    meshOf({ e, kind }) {
        return kind === 'threat' ? World3D.threatMeshes?.[e.id] : kind === 'actor' ? World3D.actorMeshes?.[e.id]
            : kind === 'wolf' || kind === 'bear' ? e.rig?.root : kind === 'snake' ? e.mesh?.g : e.ctrl?.rig?.root || e.ctrl?.rig?.pelvis?.parent;
    },
    // light the struck body up for a moment; materials are copied first so its kin do not light up with it
    glow(mesh, hex, time) {
        if (!mesh?.traverse) return;
        const had = this.flashes.find((f) => f.mesh === mesh);
        if (had) { had.left = time; had.mats.forEach((m) => m.emissive.setHex(hex)); return; }
        const mats = [];
        mesh.traverse((c) => {
            if (!c.isMesh || Array.isArray(c.material) || !c.material?.emissive) return;
            if (!c.userData.fxOwn) {
                if (Object.prototype.hasOwnProperty.call(c.material, 'onBeforeCompile')) return;
                c.material = c.material.clone(); c.userData.fxOwn = true;
            }
            const m = c.material;
            if (m.userData.fxBase === undefined) m.userData.fxBase = [m.emissive.getHex(), m.emissiveIntensity];
            m.emissive.setHex(hex); m.emissiveIntensity = 1; mats.push(m);
        });
        if (mats.length) this.flashes.push({ mesh, mats, left: time });
    },

    hit(x, z, radius, { damage = 0, knock = 0.6, weight = 0.5, palette = 'fire', chill = 0, burn = 0, stop = true, flora = true } = {}) {
        const foes = this.foes(x, z, radius), pal = SpellFX.PALETTE[palette];
        let n = 0;
        for (const f of foes) {
            const e = f.e, hurt = Math.round(typeof Feral !== 'undefined' ? Feral.damage(damage, f.kind === 'threat' && e.actorCategory === 'MONSTER') : damage);
            if (hurt <= 0) continue;
            n++;
            const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) || 1, push = knock / (this.MASS[f.kind] || 1);
            if (!(typeof Coop !== 'undefined' && Coop.guest())) { e.x += dx / d * push; e.z += dz / d * push; }
            if (chill) e.chill = Math.max(e.chill || 0, chill);
            if (burn) e.burn = Math.max(e.burn || 0, burn);
            this.glow(this.meshOf(f), chill ? 0x66c8ff : (pal.light), chill ? Math.min(chill, 2.5) : 0.13);
            const y = SpellFX.ground(e.x, e.z) + 1;
            FXParticles.burst(8, e.x, y, e.z, { kind: 'ember', color: pal.core, body: pal.body, speed: 5, lean: [dx / d * 3, 1, dz / d * 3], size: 0.07, life: 0.3, gravity: 9 });
            if (f.kind === 'wolf') Wolves.hurt(e, hurt);
            else if (f.kind === 'bear') Bears.hurt(e, hurt);
            else if (f.kind === 'leaf') Leafborn.hurt(e, hurt);
            else if (f.kind === 'snake') Snakes.hurt(e, hurt);
            else {
                e.hp = Math.max(0, e.hp - hurt);
                if (f.kind === 'threat') { if (typeof Hunters !== 'undefined') Hunters.hurt(e.id, GameState.x, GameState.z); if (e.hp <= 0) { Feral.feed(); GameState.tallies += 22; GameState.storyDensity += 5; World3D.grantPlayerXp?.(45); } }
                else if (e.hp <= 0) { e.isKO = true; Feral.feed(); Chronicle.note('felled', { name: e.name }); World3D.grantPlayerXp?.(30); }
            }
            Reactions.hit(f, hurt, { nx: dx / d, nz: dz / d, heft: weight * 0.8 });
            World3D.spawnDamagePopup?.({ x: e.x, y: y + 0.2, z: e.z }, hurt, hurt >= 50);
        }
        if (n && stop && GameState.fxSettings?.hitStopEnabled !== false) World3D._hitStopTimer = Math.max(World3D._hitStopTimer || 0, 0.025 + 0.04 * Math.min(1, weight));
        if (flora && damage > 0) {
            const got = typeof FloraSystem !== 'undefined' && FloraSystem.strikeNearest?.(x, z, Math.round(damage * 0.7), radius);
            if (got && !got.immune) World3D.triggerResourceHitJuice?.(got.node, got);
            const b = World3D._tacticalBarrel;
            if (b?.phase === 'idle' && Math.hypot(b.pos.x - x, b.pos.z - z) <= radius) b.trigger();
        }
        return n;
    },

    step(dt) {
        const due = this.tasks;
        this.tasks = [];
        const keep = [];
        for (const t of due) {
            if (t.cast?.cancelled) continue;
            if (t.wait > 0) { t.wait -= dt; if (t.wait > 0) { keep.push(t); continue; } }
            if (t.once) { t.fn(); continue; }
            t.age += dt;
            const k = Math.min(1, t.age / t.dur);
            t.fn(k, dt);
            if (k < 1) keep.push(t);
        }
        // whatever those added while running waits for the next step
        this.tasks = keep.concat(this.tasks);
        this.flashes = this.flashes.filter((f) => {
            if ((f.left -= dt) > 0) return true;
            for (const m of f.mats) { m.emissive.setHex(m.userData.fxBase[0]); m.emissiveIntensity = m.userData.fxBase[1]; }
            return false;
        });
    },
    clear() { this.tasks = []; this.cast = null; for (const f of this.flashes) f.left = 0; this.step(0); },
    build() {}
};
SpellFX.add(FXDirector);
