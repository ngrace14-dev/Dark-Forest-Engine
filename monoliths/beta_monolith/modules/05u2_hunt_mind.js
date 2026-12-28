// The hunting brain every monster can share. It decides where to go; the monster keeps its own body, animation and attacks.
// Shape taken from Alien: Isolation: a director that paces the pressure and knows only the general area, and a creature
// that has to find you with its own senses (four view cones, hearing, touch), forgets, searches, and can learn.
//
// To give a monster this brain:
//   const mind = HuntMind.create('wendigo', { anything you want changed });
//   const out = mind.step(dt, body, world);        // body: { x, z, heading }
//   body moves toward (out.x, out.z) at out.speed; if out.speed is 0 it turns to out.face
//   out.mode: trail | wander | investigate | chase | search | lure | feed | relief     out.target: who it is after
// world = {
//   targets: [{ id, x, z, noise, visible, lure }]   noise: metres a footfall carries; visible: 0..1 how easy to see;
//                                                   lure: set on easy meat, the metres within which it goes for that first
//   blocked(ax, az, bx, bz)                          optional: is there a wall between
//   memo: new Map()                                  optional: keep one while the walls stay put, to save work
//   trail: [{ x, z }]                                optional: footprints and blood, oldest first; it eats what it passes
//   area: { x, z }                                   optional: the director's idea of roughly where the prey is
//   cover: [{ x, z }]                                optional: hiding places, checked once it has learned to
//   sight(ax, az, bx, bz)                            optional: what blocks the eye, if not the same as blocks the feet
//   sounds: [{ id, x, z, loud }]                     optional: noises; loud is the metres they carry
//   cell: 1.5                                        optional: how finely to search for a way round
//   wind: { x, z }                                   optional: which way the air moves; a nose works best downwind
// After a step, mind.event is 'spotted', 'lost' or null.
// }
// Call mind.told(x, z) when a packmate says where the prey is, mind.feed(seconds) after a kill, mind.hurt(x, z) when struck from somewhere, mind.learned(tactic) after you give it the slip.
const HuntMind = {
    // half angle (radians), share of the creature's sight range, how fast it becomes sure
    CONES: [[0.3, 1, 1.0], [0.75, 0.75, 1.25], [1.75, 0.4, 0.8], [Math.PI, 0.16, 2]],
    KINDS: {
        base: {
            sight: 18, ear: 1, nose: 3, touch: 1.3, smell: 0,
            certainty: 1.1,                 // meter gained per second at full strength
            forget: 0.22,                   // and lost per second with nothing to sense
            earOnly: 0.8,                   // noise alone never makes it sure
            pace: { stalk: 1.5, near: 2.4, far: 4, investigate: 2.6, search: 2.2, chase: 4.5, lure: 4.5 },
            search: { time: 14, radius: 8, shrink: 0.8, min: 1.6 },
            pressure: { near: 11, peak: 14, relief: 6 },
            lessons: { hiding: { after: 3, gives: 'checkCover' }, running: { after: 3, gives: 'sharpEars' } },
            seed: 7
        },
        wendigo: { sight: 15, certainty: 1.0 },
        berserker: { sight: 22, ear: 1.3, pace: { stalk: 2.6, near: 3.6, far: 6, investigate: 4, search: 3.2, chase: 7, lure: 7 }, pressure: null },
        beast: { sight: 16, ear: 1.5, nose: 7, smell: 7, certainty: 1.6, search: { time: 9, radius: 10, shrink: 0.75, min: 2 } },
        guardian: { sight: 14, ear: 0.8, nose: 0, pace: { stalk: 1.4, near: 1.4, far: 1.4, investigate: 2, search: 1.8, chase: 2.7, lure: 2.7 }, pressure: null }
    },

    create(kind = 'base', changes = {}) {
        const cfg = { ...this.KINDS.base, ...(this.KINDS[kind] || {}), ...changes };
        return Object.assign(Object.create(this.Mind), {
            kind, cfg, mode: 'trail', aware: 0, last: null, targetId: null, quiet: 0, searching: 0, pass: 0, spot: null,
            pressure: 0, relief: 0, fed: 0, pause: 0, clock: 0, route: null, routeAge: 0, routeTo: null,
            escapes: {}, skills: new Set(), seed: cfg.seed, event: null, heardId: 0, slipped: null
        });
    },

    // Self-preservation, the same rule for every living thing that fights (people, beasts and monsters): badly hurt, it
    // gets away, recovers once it is clear, and only turns to bite if it is run down. o keeps its own state; true: run.
    nerve(o, hp, max, dt, gap, breaks = 0.3) {
        if (!(max > 0) || hp <= 0) return (o.routed = false);
        if (!o.routed) {
            if (hp / max > breaks) return false;
            o.routed = true; o.ran = 0;
        }
        o.ran += dt;
        if (gap > 28) o.hp = Math.min(max, o.hp + max * 0.02 * dt);
        if (o.hp / max >= 0.65) return (o.routed = false);
        return !(gap < 2.2 && o.ran > 3);
    },

    // the player as the brain sees them
    playerTarget() {
        const veiled = typeof Runecraft !== 'undefined' && (Runecraft.veil > 0 || Runecraft.still > 0);
        const moving = Math.hypot(GameState.vx || 0, GameState.vz || 0) > 0.3;
        if (typeof HuntHide !== 'undefined' && HuntHide.in) return { id: 'player', x: GameState.x, z: GameState.z, noise: HuntHide.noise(), visible: 0 };
        return {
            id: 'player', x: GameState.x, z: GameState.z,
            noise: veiled ? 0 : (typeof Stealth !== 'undefined' ? Stealth.noise() : 8),
            visible: veiled ? 0 : (GameState._crouched && !GameState._sprinting ? 0.4 : 1) * (moving ? 1 : 0.8)
        };
    },

    // ---------- getting round walls ----------
    clear(ax, az, bx, bz, blocked, wide = 0.6) {
        if (!blocked) return true;
        const d = Math.hypot(bx - ax, bz - az) || 1, ox = -(bz - az) / d * wide, oz = (bx - ax) / d * wide;
        return !blocked(ax, az, bx, bz) && !blocked(ax + ox, az + oz, bx + ox, bz + oz) && !blocked(ax - ox, az - oz, bx - ox, bz - oz);
    },
    // grid search (A*) from one point to another; the points to walk through. If the point itself cannot be reached (among
    // roots, behind a sealed wall) the way leads as near to it as it can, and null means no nearer than here.
    // memo: an empty Map kept between calls while the walls stay put, so each step is only tested once
    route(ax, az, bx, bz, blocked, memo = null, cell = 1.5, pad = 24, limit = 6000) {
        // the grid is fixed to the world, so what was learned about it can be used again
        const i0 = Math.floor((Math.min(ax, bx) - pad) / cell), k0 = Math.floor((Math.min(az, bz) - pad) / cell);
        const cols = Math.ceil((Math.max(ax, bx) + pad) / cell) - i0 + 1, rows = Math.ceil((Math.max(az, bz) + pad) / cell) - k0 + 1;
        const px = (i) => (i0 + (i % cols)) * cell, pz = (i) => (k0 + Math.floor(i / cols)) * cell;
        const open1 = (at, to, dr) => {
            const low = Math.min(at, to), key = ((i0 + (low % cols) + 32768) * 65536 + k0 + Math.floor(low / cols) + 32768) * 2 + (dr ? 1 : 0);
            let v = memo?.get(key);
            if (v === undefined) { v = this.clear(px(at), pz(at), px(to), pz(to), blocked); memo?.set(key, v); }
            return v;
        };
        const h = (i) => Math.hypot(px(i) - bx, pz(i) - bz);
        const cost = new Map(), from = new Map(), done = new Set(), open = [];
        const push = (e) => { open.push(e); for (let i = open.length - 1; i > 0;) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
        const pop = () => {
            const top = open[0], end = open.pop();
            if (open.length) {
                open[0] = end;
                for (let i = 0; ;) { let m = i; for (const k of [2 * i + 1, 2 * i + 2]) if (k < open.length && open[k][0] < open[m][0]) m = k; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; }
            }
            return top;
        };
        // set off from whichever corners of the square underfoot can be reached
        const ci = Math.floor(ax / cell) - i0, ck = Math.floor(az / cell) - k0;
        for (const [di, dk] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
            const at = (ck + dk) * cols + ci + di;
            if (!this.clear(ax, az, px(at), pz(at), blocked)) continue;
            cost.set(at, Math.hypot(px(at) - ax, pz(at) - az)); push([cost.get(at) + h(at), at]);
        }
        const back = (end, last) => {
            const way = last ? [last] : [];
            for (let i = end; i !== undefined; i = from.get(i)) way.unshift({ x: px(i), z: pz(i) });
            return way;
        };
        let near = null, nearH = Math.hypot(ax - bx, az - bz) - cell;
        for (let n = 0; open.length && n < limit; n++) {
            const [, at] = pop();
            if (done.has(at)) continue;
            done.add(at);
            if (h(at) <= cell * 1.5 && this.clear(px(at), pz(at), bx, bz, blocked)) return back(at, { x: bx, z: bz });
            if (h(at) < nearH) { near = at; nearH = h(at); }
            const c = at % cols, r = Math.floor(at / cols);
            for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                if (c + dc < 0 || c + dc >= cols || r + dr < 0 || r + dr >= rows) continue;
                const to = at + dc + dr * cols, g = cost.get(at) + cell;
                if (done.has(to) || g >= (cost.get(to) ?? Infinity) || !open1(at, to, dr)) continue;
                cost.set(to, g); from.set(to, at); push([g + h(to), to]);
            }
        }
        return near === null ? null : back(near);
    },

    Mind: {
        rand() { this.seed = (this.seed * 1103515245 + 12345) % 2147483648; return this.seed / 2147483648; },
        has(skill) { return this.skills.has(skill); },
        learned(tactic) {
            const lesson = this.cfg.lessons?.[tactic];
            this.escapes[tactic] = (this.escapes[tactic] || 0) + 1;
            if (lesson && this.escapes[tactic] >= lesson.after) this.skills.add(lesson.gives);
        },
        feed(seconds) { this.fed = seconds; this.aware = 0; this.last = null; this.targetId = null; this.mode = 'feed'; },
        hurt(x, z) { this.struck = true; this.aware = 1; this.last = { x, z }; this.quiet = 0; this.fed = 0; this.relief = 0; },

        // word from a packmate
        told(x, z) {
            if (this.mode === 'chase') return;
            this.last = { x, z }; this.aware = Math.max(this.aware, 0.6); this.quiet = 0; this.looking = 0;
            if (this.mode === 'search') this.mode = 'investigate';
        },

        // what one target gives away this instant: sure: how strongly by eye or touch; heard: by ear
        sense(body, t, blocked, wind = null) {
            const c = this.cfg, dx = t.x - body.x, dz = t.z - body.z, d = Math.hypot(dx, dz);
            const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - body.heading), Math.cos(Math.atan2(dx, dz) - body.heading)));
            const reach = (t.noise || 0) * c.ear * (this.has('sharpEars') ? 1.35 : 1);
            // nothing out of sight and earshot is worth a line-of-sight test, which costs more the longer it is
            if (d > c.sight && d >= reach) return { t, d, sure: 0, heard: 0 };
            const wall = blocked ? blocked(body.x, body.z, t.x, t.z) : false;
            let sure = 0;
            if (!wall && t.visible > 0) for (const [half, share, speed] of HuntMind.CONES) {
                const far = c.sight * share * t.visible;
                if (off <= half && d < far) sure = Math.max(sure, (0.35 + 0.65 * (1 - d / far)) * speed);
            }
            if (!wall && d < c.touch) sure = 4;
            // a keen nose finds you close by whichever way it is facing, unless you are hidden from the eye altogether
            const air = wind && d > 0 ? 1 - 0.7 * (dx * wind.x + dz * wind.z) / d : 1;        // downwind of them it carries further
            if (c.smell && t.visible > 0 && d < c.smell * air * (0.4 + 0.6 * t.visible)) sure = Math.max(sure, 0.7);
            const carry = reach * (wall ? 0.5 : 1);
            const heard = d < carry ? 0.2 + 0.8 * (1 - d / carry) : 0;
            return { t, d, sure, heard };
        },

        step(dt, body, world) {
            const c = this.cfg, blocked = world.blocked, sight = world.sight || blocked;
            this.event = null; this.cell = world.cell || 1.5;
            this.memo = world.memo || null;
            this.clock += dt;
            if (this.fed > 0) { this.fed -= dt; this.mode = 'feed'; return this.stand(body.heading); }

            // ---- senses ----
            let best = null;
            for (const t of world.targets) {
                const s = this.sense(body, t, sight, world.wind);
                s.score = s.sure * 2 + s.heard + (t.id === this.targetId && s.sure + s.heard > 0 ? 0.3 : 0);
                if (s.score > 0 && (!best || s.score > best.score)) best = s;
            }
            if (best) {
                const gain = (best.sure * c.certainty + best.heard * c.certainty * 0.6) * dt;
                const cap = best.sure > 0 ? 1 : Math.max(this.aware, c.earOnly);
                this.aware = Math.min(cap, this.aware + gain);
                // a sound places them only roughly
                const blur = best.sure > 0 ? 0 : best.d * 0.12;
                if (best.sure > 0 || this.aware > 0.25) {
                    if (best.sure > 0 || !this.last || this.quiet > 0.6) this.last = { x: best.t.x + (this.rand() - 0.5) * blur, z: best.t.z + (this.rand() - 0.5) * blur };
                    this.targetId = best.t.id;
                }
                this.quiet = 0;
            } else {
                this.quiet += dt;
                // once it has set off to look, it does not forget on the way
                if (this.mode !== 'chase' && !(this.mode === 'investigate' && this.aware >= 0.55)) this.aware = Math.max(0, this.aware - c.forget * dt);
            }
            // a noise it has not heard before draws it over, unless it is already on to something better
            for (const s of world.sounds || []) {
                if (s.id <= this.heardId) continue;
                this.heardId = s.id;
                const d = Math.hypot(s.x - body.x, s.z - body.z);
                if (this.mode === 'chase' || d > s.loud * c.ear * (this.has('sharpEars') ? 1.35 : 1)) continue;
                this.last = { x: s.x + (this.rand() - 0.5) * d * 0.15, z: s.z + (this.rand() - 0.5) * d * 0.15 };
                this.aware = Math.max(this.aware, 0.6); this.quiet = 0; this.relief = 0;
                if (this.mode === 'search') this.mode = 'investigate';
            }
            const prey = world.targets.find((t) => t.id === this.targetId);

            // ---- the director: too long on top of them and it is drawn off ----
            const hero = world.targets.find((t) => t.id === 'player');
            if (c.pressure && hero) {
                const d = Math.hypot(hero.x - body.x, hero.z - body.z), seen = d < c.pressure.near && (!sight || !sight(body.x, body.z, hero.x, hero.z));
                if (this.relief > 0) this.relief -= dt;
                else if (d < c.pressure.near) this.pressure += dt * (seen ? 1.5 : 1);
                else this.pressure = Math.max(0, this.pressure - dt);
                if (this.pressure >= c.pressure.peak && this.mode !== 'chase') { this.pressure = 0; this.relief = c.pressure.relief; this.aware = Math.min(this.aware, 0.3); this.last = null; this.spot = null; }
            }

            // ---- what to do ----
            const sees = best && best.sure > 0 && best.t.id === this.targetId;
            if (this.aware >= 1 && sees && this.mode !== 'chase') { this.mode = 'chase'; this.event = 'spotted'; }
            if (this.mode === 'chase') {
                if (sees) return this.go(dt, body, best.t, c.pace.chase, blocked, best.t);
                if (this.last && this.quiet < 6 && Math.hypot(this.last.x - body.x, this.last.z - body.z) > 1) return this.go(dt, body, this.last, c.pace.chase, blocked, prey);
                this.slipped = prey && (prey.noise || 0) <= 3 ? 'hiding' : 'running';
                this.startSearch();
            }

            // easy meat close by comes before anything it has not yet caught sight of
            const meat = world.targets.filter((t) => t.lure && Math.hypot(t.x - body.x, t.z - body.z) < t.lure)
                .sort((a, b) => Math.hypot(a.x - body.x, a.z - body.z) - Math.hypot(b.x - body.x, b.z - body.z))[0];
            if (meat) { this.mode = 'lure'; this.targetId = meat.id; return this.go(dt, body, meat, c.pace.lure, blocked, meat); }

            if (this.relief > 0) { this.mode = 'relief'; return this.stand(body.heading + Math.cos(this.clock * 1.7) * 1.6 * dt); }

            // a glimpse stops it in its tracks to stare until it is sure, or sure there was nothing
            if (sees && this.aware < 0.55) { this.mode = 'investigate'; return this.stand(Math.atan2(best.t.x - body.x, best.t.z - body.z)); }

            if (this.last && this.aware >= 0.35 && this.mode !== 'search') {
                if (this.mode !== 'investigate') this.looking = 0;
                this.mode = 'investigate';
                this.looking = (this.looking || 0) + dt;
                // it stops to look before it walks over
                if (this.aware < 0.55) return this.stand(Math.atan2(this.last.x - body.x, this.last.z - body.z));
                if (this.looking < 14 && Math.hypot(this.last.x - body.x, this.last.z - body.z) > 1.2) {
                    const step = this.go(dt, body, this.last, c.pace.investigate, blocked, prey);
                    // as near as it can get: close enough
                    if (step.speed > 0 || this.looking < 0.5) return step;
                }
                this.startSearch();
            }
            if (this.mode === 'search') {
                if (best && this.quiet === 0 && this.aware >= 0.55) { this.mode = 'investigate'; return this.stand(body.heading); }
                this.searching -= dt;
                if (this.searching > 0 && this.last) {
                    if (!this.spot || Math.hypot(this.spot.x - body.x, this.spot.z - body.z) < 1.2 || (this.spot.age += dt) > 4) this.nextSpot(world);
                    return this.go(dt, body, this.spot, c.pace.search, blocked, prey);
                }
                this.last = null; this.spot = null; this.targetId = null; this.aware = 0; this.mode = 'wander';
                // it only learns from a hunt that got away, never from a kill
                if (this.slipped) { this.learned(this.slipped); this.slipped = null; this.event = 'lost'; }
            }
            return this.follow(dt, body, world);
        },

        startSearch() {
            const s = this.cfg.search;
            this.mode = 'search'; this.searching = s.time; this.pass = 0; this.spot = null; this.reach = s.radius; this.aware = 0.3;
        },
        // points round where they were last: out of order on purpose, doubling back now and then, closing in
        nextSpot(world) {
            const s = this.cfg.search, was = this.spot;
            this.pass++;
            if (was && this.before && this.rand() < 0.25) { this.spot = { ...this.before, age: 0 }; this.before = null; return; }
            this.before = was;
            const cover = this.has('checkCover') && (world.cover || []).filter((p) => Math.hypot(p.x - this.last.x, p.z - this.last.z) < s.radius * 1.5);
            if (cover && cover.length && this.pass % 2) { this.spot = { ...cover[Math.floor(this.rand() * cover.length)], age: 0 }; return; }
            const a = this.pass * 2.4 + this.rand(), r = Math.max(s.min, this.reach * (0.6 + this.rand() * 0.4));
            this.reach = Math.max(s.min, this.reach * s.shrink);
            this.spot = { x: this.last.x + Math.sin(a) * r, z: this.last.z + Math.cos(a) * r, age: 0 };
        },

        // nothing to go on but the trail, or the director's rough idea
        follow(dt, body, world) {
            const c = this.cfg, trail = world.trail;
            const hero = world.targets.find((t) => t.id === 'player');
            const gap = hero ? Math.hypot(hero.x - body.x, hero.z - body.z) : 99;
            const speed = gap > 20 ? c.pace.far : gap > 11 ? c.pace.near : c.pace.stalk;
            // every so often it stops and casts about for the scent
            this.pause -= dt;
            if (this.pause <= -7) this.pause = 1.6 + this.rand();
            if (trail && trail.length) {
                this.mode = 'trail';
                if (this.pause > 0) return this.stand(body.heading + Math.cos(this.clock * 2.2) * 1.4 * dt);
                while (trail.length > 1 && Math.hypot(trail[0].x - body.x, trail[0].z - body.z) < 0.8) trail.shift();
                // a fresher mark under its nose lets it cut a corner
                for (let i = Math.min(trail.length - 1, 12); i > 0; i--) {
                    const m = trail[i];
                    if (Math.hypot(m.x - body.x, m.z - body.z) < c.nose && HuntMind.clear(body.x, body.z, m.x, m.z, world.blocked)) { trail.splice(0, i); break; }
                }
                return this.go(dt, body, trail[0], speed, world.blocked, null);
            }
            this.mode = 'wander';
            if (!world.area) return this.stand(body.heading);
            if (!this.spot || Math.hypot(this.spot.x - body.x, this.spot.z - body.z) < 1.2 || (this.spot.age += dt) > 8) {
                const a = this.rand() * Math.PI * 2, r = 3 + this.rand() * 9;
                this.spot = { x: world.area.x + Math.sin(a) * r, z: world.area.z + Math.cos(a) * r, age: 0 };
            }
            return this.go(dt, body, this.spot, speed, world.blocked, null);
        },

        stand(face) { return { x: null, z: null, speed: 0, face, mode: this.mode, target: null, aware: this.aware }; },
        // the next point on the way there, walking round whatever stands between
        go(dt, body, goal, speed, blocked, target) {
            // a long way off, it makes for a point part of the way there
            const far = Math.hypot(goal.x - body.x, goal.z - body.z);
            if (far > 60) goal = { x: body.x + (goal.x - body.x) * 60 / far, z: body.z + (goal.z - body.z) * 60 / far };
            let next = goal;
            if (!HuntMind.clear(body.x, body.z, goal.x, goal.z, blocked)) {
                this.routeAge += dt;
                // a way that could not be found is not looked for again straight off
                if (!this.routeTo || this.routeAge > 0.6 || Math.hypot(this.routeTo.x - goal.x, this.routeTo.z - goal.z) > 2) {
                    this.route = HuntMind.route(body.x, body.z, goal.x, goal.z, blocked, this.memo, this.cell);
                    this.routeAge = 0; this.routeTo = { x: goal.x, z: goal.z };
                }
                const way = this.route;
                const end = way && way[way.length - 1];
                if (!way || (end !== goal && way.length < 2 && Math.hypot(end.x - body.x, end.z - body.z) < 0.5)) { this.spot = null; return this.stand(Math.atan2(goal.x - body.x, goal.z - body.z)); }
                while (way.length > 1 && (Math.hypot(way[0].x - body.x, way[0].z - body.z) < 0.3 || HuntMind.clear(body.x, body.z, way[1].x, way[1].z, blocked))) way.shift();
                next = way[0];
            } else { this.route = null; this.routeTo = null; }
            return { x: next.x, z: next.z, speed, face: Math.atan2(next.x - body.x, next.z - body.z), mode: this.mode, target, aware: this.aware };
        }
    }
};
if (typeof window !== 'undefined') window.HuntMind = HuntMind;
