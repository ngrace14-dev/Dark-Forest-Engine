// Hunting out in the world: what feeds the shared brain (05u2) here. Trunks and walls hide you, a wound leaves a trail,
// noise carries, and the roaming Wendigos keep what they learn from losing you.
const Hunters = {
    CELL: 19,
    minds: new Map(),           // kept off the threat records, which are saved as plain data
    sounds: [], marks: [], n: 0, seq: 0, time: 0, origin: null, trees: new Map(), memo: new Map(),

    // which way the air is moving: it wanders round through the day
    wind() { const a = (GameState.day || 0) * 2.39 + (GameState.clock || 0) * 0.25; return { x: Math.sin(a), z: Math.cos(a), a }; },

    noise(x, z, loud, from = null) { this.sounds.push({ id: ++this.n, x, z, loud, from, at: this.time }); },

    step(dt) {
        this.time += dt;
        this.sounds = this.sounds.filter((s) => this.time - s.at < 1.5);
        this.marks = this.marks.filter((m) => this.time - m.at < 90);
        // remember the ground the player walks, for whatever likes to lie in wait
        if (this.time - (this.stepped || 0) > 3 && Math.hypot(GameState.vx || 0, GameState.vz || 0) > 0.3 && Math.hypot(GameState.x, GameState.z) > 380) {
            this.stepped = this.time;
            const t = GameState.trodden || (GameState.trodden = {}), key = `${Math.floor(GameState.x / 12)},${Math.floor(GameState.z / 12)}`;
            t[key] = Math.min(60, (t[key] || 0) + 1);
            if (Object.keys(t).length > 500) for (const k of Object.keys(t)) if (--t[k] <= 0) delete t[k];
        }
        if ((GameState.bleed > 0 || GameState.bleedingLimbs > 0) && !GameState.dead) {
            const last = this.marks[this.marks.length - 1];
            if (!last || Math.hypot(GameState.x - last.x, GameState.z - last.z) > 2) this.marks.push({ x: GameState.x, z: GameState.z, seq: ++this.seq, at: this.time });
        }
        // sort the trunks standing now into squares, so a line of sight only looks at the ones near it
        const origin = typeof OldGrowth !== 'undefined' ? OldGrowth.origin : null;
        if (origin !== this.origin) {
            this.origin = origin;
            this.trees = new Map(); this.memo = new Map();
            for (const t of origin ? OldGrowth.trees : []) {
                const key = `${Math.floor(t.x / this.CELL)},${Math.floor(t.z / this.CELL)}`;
                (this.trees.get(key) || this.trees.set(key, []).get(key)).push(t);
            }
        }
    },

    // a trunk on the line between two points; share: how much of its root spread counts
    trunk(ax, az, bx, bz, share) {
        const c = this.CELL, dx = bx - ax, dz = bz - az, len = dx * dx + dz * dz || 1;
        for (let i = Math.floor((Math.min(ax, bx) - 5) / c); i <= Math.floor((Math.max(ax, bx) + 5) / c); i++) {
            for (let j = Math.floor((Math.min(az, bz) - 5) / c); j <= Math.floor((Math.max(az, bz) + 5) / c); j++) {
                for (const t of this.trees.get(`${i},${j}`) || []) {
                    const r = t.r * share;
                    if (Math.hypot(t.x - ax, t.z - az) < r) continue;          // already among the roots: it can get out
                    const u = Math.max(0, Math.min(1, ((t.x - ax) * dx + (t.z - az) * dz) / len));
                    if (Math.hypot(ax + dx * u - t.x, az + dz * u - t.z) < r) return true;
                }
            }
        }
        return false;
    },
    walk(ax, az, bx, bz) { return this.trunk(ax, az, bx, bz, 1); },
    see(ax, az, bx, bz) { return this.trunk(ax, az, bx, bz, 0.6) || (typeof Stealth !== 'undefined' && Stealth.blocked(ax, az, bx, bz)); },
    // nothing walks through a trunk: ease whatever has stepped into the roots back out
    shove(o) {
        const i = Math.floor(o.x / this.CELL), j = Math.floor(o.z / this.CELL);
        for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const t of this.trees.get(`${a},${b}`) || []) {
            const dx = o.x - t.x, dz = o.z - t.z, d = Math.hypot(dx, dz), r = t.r * 0.85;
            if (d < r && d > 0.01) { o.x = t.x + dx / d * r; o.z = t.z + dz / d * r; }
        }
    },
    // the scent: picked up where it passes near the nose, then followed on
    sniff(h, x, z, reach) {
        const fresh = this.marks.filter((m) => m.seq > h.sniffed);
        if (!fresh.length) return;
        const i = h.trail.length ? 0 : fresh.findIndex((m) => Math.hypot(m.x - x, m.z - z) < reach);
        if (i < 0) return;
        h.trail.push(...fresh.slice(i).map((m) => ({ x: m.x, z: m.z }))); h.sniffed = this.seq;
    },
    // the far side of the trunks round a spot, seen from the hunter
    cover(body, spot) {
        const out = [];
        for (const list of this.trees.values()) for (const t of list) {
            const d = Math.hypot(t.x - spot.x, t.z - spot.z);
            if (d > 14) continue;
            const ux = t.x - body.x, uz = t.z - body.z, m = Math.hypot(ux, uz) || 1;
            out.push({ x: t.x + ux / m * (t.r + 1), z: t.z + uz / m * (t.r + 1) });
        }
        return out;
    },

    hunter(t) {
        let h = this.minds.get(t.id);
        if (h) return h;
        const s = t.speed;
        const mind = HuntMind.create('wendigo', {
            sight: 22, seed: 11 + this.minds.size * 97,
            pace: { stalk: s * 0.6, near: s * 0.8, far: s, investigate: s, search: s * 0.85, chase: s * 1.35, lure: s * 1.35 },
            pressure: null
        });
        for (const [tactic, times] of Object.entries(GameState.huntLessons?.[t.id] || {})) for (let i = 0; i < times; i++) mind.learned(tactic);
        h = { mind, t, tactics: HuntTactics.create(), trail: [], sniffed: 0, area: null, hinted: -99 };
        this.minds.set(t.id, h);
        return h;
    },
    drop(id) { this.minds.delete(id); },
    hurt(id, x, z) { this.minds.get(id)?.mind.hurt(x, z); },

    // told to leave you be, it does not stand about: it takes itself off somewhere you cannot see, lies there, and when
    // it comes back it comes from another side
    AWAY: 50,
    lair(t, h, px, pz) {
        const from = Math.atan2(t.x - px, t.z - pz), range = HuntNeeds.KINDS.wendigo.range;
        let first = null;
        for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
            const spot = { x: px + Math.sin(from + turn) * this.AWAY, z: pz + Math.cos(from + turn) * this.AWAY };
            if (Math.hypot(spot.x - t.homeX, spot.z - t.homeZ) > range) continue;
            if (this.see(px, pz, spot.x, spot.z)) return spot;
            first = first || spot;
        }
        return first || { x: t.homeX, z: t.homeZ };
    },
    holdOff(t, h, dt, px, pz) {
        h.tactics.stage = null; h.mind.aware = Math.min(h.mind.aware, 0.3); h.mind.last = null; h.mind.mode = 'relief';
        // followed to where it lies, it moves on again
        if (!h.away || Math.hypot(h.away.x - px, h.away.z - pz) < 20) h.away = this.lair(t, h, px, pz);
        const gx = h.away.x - t.x, gz = h.away.z - t.z, there = Math.hypot(gx, gz) < 2;
        t.heading = there ? Math.atan2(px - t.x, pz - t.z) : Math.atan2(gx, gz);
        return { tx: there ? t.x : h.away.x, tz: there ? t.z : h.away.z, spd: there ? 0 : t.speed * 1.2, mode: 'withdraw', after: null, peer: null };
    },
    // let back in: the director points it at a side you did not see it leave by
    comeBack(h, px, pz) {
        const left = Math.atan2(h.away.x - px, h.away.z - pz), a = left + (h.mind.rand() < 0.5 ? -1 : 1) * (1.9 + h.mind.rand() * 1.2);
        h.area = { x: px + Math.sin(a) * 22, z: pz + Math.cos(a) * 22 }; h.hinted = this.time; h.away = null;
    },

    // one roaming monster thinks: where to step, how fast, and whom it is after
    run(t, dt, px, pz) {
        // with nobody for a long way round it only walks its ground, and costs nothing to speak of
        if (Math.hypot(px - t.x, pz - t.z) > 200 && !(Coop.hosting() && Coop.peers().some((p) => Math.hypot(p.x - t.x, p.z - t.z) < 200))) {
            this.drop(t.id);
            const a = ((GameState.beat || 0) * 0.9 + t.homeX) % (Math.PI * 2), tx = t.homeX + Math.cos(a) * 14, tz = t.homeZ + Math.sin(a) * 14;
            t.heading = Math.atan2(tx - t.x, tz - t.z);
            return { tx, tz, spd: t.speed * 0.6, mode: 'wander', after: null, peer: null };
        }
        const h = this.hunter(t), mind = h.mind;
        // its own ground: fed, it will not be drawn past the edge of it
        HuntNeeds.tick(t, 'wendigo', dt);
        const home = { x: t.homeX, z: t.homeZ };
        if (HuntNeeds.strays(t, 'wendigo', t, home) && !mind.struck) {
            h.tactics.stage = null; mind.aware = Math.min(mind.aware, 0.3); mind.mode = 'wander'; mind.last = null;
            t.heading = Math.atan2(t.homeX - t.x, t.homeZ - t.z);
            return { tx: t.homeX, tz: t.homeZ, spd: t.speed, mode: 'home', after: null, peer: null };
        }
        // even this one saves itself: badly hurt it breaks away to heal
        const gap = Math.hypot(px - t.x, pz - t.z) || 1;
        if (HuntMind.nerve(t, t.hp, t.maxHp, dt, gap, 0.3)) {
            h.tactics.stage = null; mind.aware = 0.3;
            const ax = t.x + (t.x - px) / gap * 12, az = t.z + (t.z - pz) / gap * 12;
            t.heading = Math.atan2(ax - t.x, az - t.z);
            return { tx: ax, tz: az, spd: gap > 45 ? 0 : t.speed * 1.5, mode: 'retreat', after: null, peer: null };
        }
        const me = HuntMind.playerTarget();
        if (GameState.sensoryVoid) { me.noise = 0; me.visible = 0; }
        const targets = [me];
        if (Coop.hosting()) for (const p of Coop.peers()) if (p.hp > 0) targets.push({ id: `peer:${p.peerId}`, x: p.x, z: p.z, noise: 8, visible: 1, peer: p });

        this.sniff(h, t.x, t.z, 15);

        // the director: a rough idea of where you are when you are about, and otherwise its own ground
        const close = Math.hypot(px - t.x, pz - t.z) < 90;
        if (this.time - h.hinted > 20 || !h.area) {
            h.hinted = this.time;
            const a = mind.rand() * Math.PI * 2;
            h.area = close ? { x: px + Math.sin(a) * 22, z: pz + Math.cos(a) * 22 } : { x: t.homeX + Math.sin(a) * 14, z: t.homeZ + Math.cos(a) * 14 };
        }
        mind.cfg.sight = (typeof WendigoLore !== 'undefined' && WendigoLore.night() ? 30 : 20) + (HuntControl.brain(t.id, 'The Wendigo').wary() ? 8 : 0);         // an owl's eyes
        const walk = (ax, az, bx, bz) => this.walk(ax, az, bx, bz), see = (ax, az, bx, bz) => this.see(ax, az, bx, bz);
        const body = { x: t.x, z: t.z, heading: t.heading || 0 };
        const out = mind.step(dt, body, {
            targets, trail: h.trail, area: h.area, blocked: walk, sight: see, memo: this.memo, cell: 3,
            sounds: this.sounds.filter((s) => s.from !== t.id), cover: mind.has('checkCover') && mind.last ? this.cover(body, mind.last) : null
        });

        // how to take it: the animals' ways, chosen by where you stand and what you are doing
        const rank = [...this.minds.values()].filter((o) => o !== h && o.tactics.stage && o.t.id < t.id).length;
        const how = HuntTactics.step(h.tactics, {
            dt, body, out, mind, rank, pace: t.speed, wind: this.wind(), trodden: GameState.trodden, rand: () => mind.rand(),
            prey: {
                x: px, z: pz, heading: GameState.heading || 0, speed: Math.hypot(GameState.vx || 0, GameState.vz || 0),
                fire: WendigoLore.fireAt(px, pz), torch: WendigoLore.torch(), company: WendigoLore.company(),
                hp: (GameState.hp ?? 100) / (GameState.maxHp || 100), hidden: me.visible === 0 || GameState.down || GameState.dead
            }
        });
        if (how?.cry) {
            this.noise(t.x, t.z, 70, t.id);                             // its shriek brings others
            // and tells them what it has learned of you
            for (const o of HostileThreatsSystem.threats) if (o.kind === 'WENDIGO' && o !== t && o.active && !o.isKO && Math.hypot(o.x - t.x, o.z - t.z) < 120)
                HuntControl.brain(t.id, 'The Wendigo').teach(HuntControl.brain(o.id, 'The Wendigo'));
            if (close) BetaUI.toast(how.sprung ? 'It was lying in wait.' : 'A shriek goes up. It is coming.');
        } else if (how?.calls && close) BetaUI.toast(['Somewhere close, a voice calls for help.', 'Someone says your name from among the trees.', 'A child is crying, out past the trunks.'][Math.floor(mind.rand() * 3)]);
        else if (how?.bluffed && close) BetaUI.toast('It pulls up short, and watches you.');
        if (mind.event === 'spotted') {
            // silent: it says nothing until it commits
        } else if (mind.event === 'lost') {
            (GameState.huntLessons || (GameState.huntLessons = {}))[t.id] = { ...mind.escapes };
            if (close) BetaUI.toast('It has lost you.');
        }
        // and the director says whether it may
        const hunting = mind.targetId === 'player' && mind.aware >= 0.55;
        if (!out.target?.peer) {
            const drive = HuntDirector.drive(t, 'wendigo', t.hp / t.maxHp);
            const may = !hunting || HuntDirector.allowed(t.id, gap, mind.struck, drive);
            HuntDirector.report(t.id, gap, may && (hunting || Boolean(h.tactics.stage)), drive);
            const rest = HuntDirector.relief > 0 && drive < HuntDirector.STARVING;
            if (!may || (!mind.struck && gap >= 5 && gap < 70 && (rest || HuntDirector.mood(drive) === 'back'))) return this.holdOff(t, h, dt, px, pz);
            if (h.away) this.comeBack(h, px, pz);
        }
        const peek = HuntHide.hunt(h, t);
        if (peek) return peek;
        // another player in the party is run down the plain way
        if (how && how.mode && !out.target?.peer) {
            t.heading = how.speed > 0 ? how.face : body.heading + Math.atan2(Math.sin(how.face - body.heading), Math.cos(how.face - body.heading)) * Math.min(1, dt * 5);
            return { tx: how.speed > 0 ? how.x : t.x, tz: how.speed > 0 ? how.z : t.z, spd: how.speed, mode: how.mode, after: how.attack ? 'player' : null, peer: null };
        }
        t.heading = out.speed > 0 ? out.face : body.heading + Math.atan2(Math.sin(out.face - body.heading), Math.cos(out.face - body.heading)) * Math.min(1, dt * 5);
        const after = out.mode === 'chase' && out.target ? out.target : null;
        return {
            tx: out.speed > 0 ? out.x : t.x, tz: out.speed > 0 ? out.z : t.z, spd: out.speed, mode: out.mode,
            after: after?.id === 'player' ? 'player' : null, peer: after?.peer || null
        };
    },

    // the ? and ! over their heads, drawn with everyone else's
    watchers() {
        const STATE = { chase: 'ALERT', search: 'SEARCH', investigate: 'SUSPICIOUS' };
        // no mark over one that is creeping up or lying in wait: you have to see it for yourself
        const quiet = ['stalk', 'watch', 'ambush', 'ring'];
        const out = [...this.minds.values()].filter((h) => h.t.active && !h.t.isKO && !quiet.includes(h.tactics.stage))
            .map((h) => ({ id: h.t.id, x: h.t.x, z: h.t.z, mind: { aware: h.mind.aware, state: STATE[h.mind.mode] || 'CALM' } }));
        // wolves show their doubt and their searching; once they are on you there is no need
        if (typeof Wolves !== 'undefined') Wolves.packs.forEach((p, i) => p.wolves.forEach((w, k) => {
            if (w.hunt && !w.isKO && p.state !== 'hunt' && STATE[w.hunt.mind.mode]) out.push({ id: `wolf${i}.${k}`, x: w.x, z: w.z, mind: { aware: w.hunt.mind.aware, state: STATE[w.hunt.mind.mode] } });
        }));
        return out;
    }
};
if (typeof window !== 'undefined') window.Hunters = Hunters;
