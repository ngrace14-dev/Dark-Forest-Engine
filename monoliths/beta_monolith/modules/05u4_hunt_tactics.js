// What the hunting animals know, given to a monster on top of the shared brain (05u2). The brain finds the prey; this
// decides how to take it. Wolf: come in quietly from behind and downwind, watch, spread round it with others. Bear: a
// bluffing rush, then a short hard charge that leaves it winded. Python: lie motionless by a path the prey uses and
// strike once, finding a crouched body by its warmth. Tiger: freeze whenever
// looked at, load up close and wait for a turned back, leap, and call out from hiding to draw the prey in. The director and the learning stay in the brain underneath.
const HuntTactics = {
    create() { return { stage: null, t: 0, wait: 4, feints: 0, side: 1, spot: null, stared: 0, call: 0 }; },
    to(s, stage) { s.stage = stage; s.t = 0; },

    // where to lie up: ground the prey has trodden most, within reach
    corridor(x, z, trodden, reach = 70) {
        let best = null, most = 1;
        for (const [key, n] of Object.entries(trodden || {})) {
            const [i, k] = key.split(',').map(Number), cx = i * 12 + 6, cz = k * 12 + 6;
            if (n > most && Math.hypot(cx - x, cz - z) < reach && Math.hypot(cx, cz) > 380) { best = { x: cx, z: cz }; most = n; }
        }
        return best;
    },

    // o: { dt, body, prey: {x,z,heading,speed,hp,hidden}, out, mind, rank, pace, wind, trodden, rand }
    // returns { x, z, speed, face, mode, attack, cry } or null to leave the brain's own choice standing
    step(s, o) {
        const { dt, body, prey, out, mind, pace } = o;
        const dx = body.x - prey.x, dz = body.z - prey.z, d = Math.hypot(dx, dz) || 1;
        const toPrey = Math.atan2(-dx, -dz);
        const watched = Math.cos(Math.atan2(dx, dz) - prey.heading) > 0.6;      // the prey is facing it
        const away = d > (s.lastD ?? d) + prey.speed * dt * 0.4;
        const fleeing = prey.speed > 3 && away;
        s.lastD = d; s.t += dt;
        const move = (x, z, speed, mode, more = {}) => ({ x, z, speed, mode, face: speed > 0.05 ? Math.atan2(x - body.x, z - body.z) : toPrey, ...more });
        const hold = (mode) => move(body.x, body.z, 0, mode);
        const charge = () => { this.to(s, 'burst'); return { cry: true }; };

        if (out.mode === 'relief' || out.mode === 'feed') { s.stage = null; return null; }

        // it will not come into firelight: it walks the edge of it and waits
        const keep = HuntTricks.fireKeep();
        if (prey.fire && keep && (s.stage || d < 30) && (mind.aware >= 0.55 || s.stage)) {
            if (s.stage !== 'ring') { this.to(s, 'ring'); HuntTricks.fire(prey.fire); }
            const a = Math.atan2(body.x - prey.fire.x, body.z - prey.fire.z) + 0.35 * s.side;
            return move(prey.fire.x + Math.sin(a) * keep, prey.fire.z + Math.cos(a) * keep, pace * 0.6, 'ring');
        }
        if (s.stage === 'ring') { this.to(s, 'watch'); s.wait = 2; }
        // with a friend at your side, or a torch in your hand, it holds off unless you run or are badly hurt
        const guarded = (prey.company || prey.torch) && !fleeing && prey.hp >= 0.45 && !mind.struck;

        if (s.stage === 'ambush') {
            // it does not move for anything until the prey is on top of it
            if (!prey.hidden && !prey.company && !prey.torch && d < 9) { this.to(s, 'burst'); return move(prey.x, prey.z, pace * 2, 'burst', { cry: true, sprung: true, attack: true }); }
            if (s.t > 45 || d > 90) { s.stage = null; return null; }
            const c = s.spot;
            // lying still, it borrows a voice to bring you closer
            if ((s.call -= dt) <= 0 && d > 14 && d < 60 && Math.hypot(c.x - body.x, c.z - body.z) <= 1.2) { s.call = 11 + o.rand() * 8; return move(body.x, body.z, 0, 'ambush', { calls: true }); }
            if (Math.hypot(c.x - body.x, c.z - body.z) > 1.2) return move(c.x, c.z, pace * 0.9, 'ambush');
            return move(body.x, body.z, 0, 'ambush');
        }

        const onTo = out.mode === 'chase' || (out.mode === 'investigate' && mind.aware >= 0.55 && mind.targetId === 'player');
        if (!s.stage) {
            // having lost you, it may go and wait where you usually walk
            if (mind.event === 'lost') {
                const spot = this.corridor(body.x, body.z, o.trodden);
                if (spot && o.rand() < (mind.has('sharpEars') || mind.has('checkCover') ? 0.8 : 0.5)) { s.spot = spot; this.to(s, 'ambush'); return move(spot.x, spot.z, pace * 0.9, 'ambush'); }
                return null;
            }
            if (!onTo || prey.hidden) return null;
            s.feints = 0; s.side = o.rand() < 0.5 ? -1 : 1;
            if ((d < 10 && !prey.company && !prey.torch) || prey.hp < 0.45) { this.to(s, 'burst'); return move(prey.x, prey.z, pace * 1.7, 'burst', { cry: true, attack: true }); }
            this.to(s, 'stalk');
        }
        // it has nothing left to go on
        if (out.mode === 'search' || out.mode === 'wander' || prey.hidden) { s.stage = null; return null; }

        // the place it wants: behind the prey, leaning downwind, each hunter taking its own side
        const post = (r) => {
            let bx = -Math.sin(prey.heading) - (o.wind?.x || 0) * 0.6, bz = -Math.cos(prey.heading) - (o.wind?.z || 0) * 0.6;
            const want = Math.atan2(bx, bz) + (o.rank ? (o.rank % 2 ? 1 : -1) * 1.9 * Math.ceil(o.rank / 2) : 0);
            const now = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(want - now), Math.cos(want - now));
            const a = now + Math.max(-0.7, Math.min(0.7, turn));                 // round it, never through it
            return { x: prey.x + Math.sin(a) * r, z: prey.z + Math.cos(a) * r };
        };
        const run = (mode, k) => move(out.mode === 'chase' && out.speed > 0 ? out.x : prey.x, out.mode === 'chase' && out.speed > 0 ? out.z : prey.z, d > 2 ? pace * k : 0, mode, { attack: true });

        if (s.stage !== 'burst' && s.stage !== 'winded' && (fleeing || prey.hp < 0.45 || d < (guarded ? 3.5 : 6) || mind.quiet === 0 && mind.struck)) { mind.struck = false; return { ...run('burst', 1.7), ...charge() }; }

        if (s.stage === 'stalk') {
            if (d < 16 && s.t > 1) { this.to(s, 'watch'); s.wait = 3 + o.rand() * 3; return hold('watch'); }
            // looked at, it does not move a hair; stared at too long, it knows it has been seen
            if (watched && d < 26) {
                if ((s.stared += dt) > 4) { this.to(s, 'watch'); s.wait = 1.5; s.stared = 0; }
                return hold('stalk');
            }
            s.stared = 0;
            const p = post(14); return move(p.x, p.z, pace * 0.75, 'stalk');
        }
        if (s.stage === 'watch') {
            if (d > 24) { this.to(s, 'stalk'); return hold('stalk'); }
            if (guarded) { s.t = 0; const p = post(15); return move(p.x, p.z, pace * 0.45, 'watch'); }
            if (s.t > s.wait) {
                if (!watched || s.feints >= 1) return { ...run('burst', 1.7), ...charge() };
                this.to(s, 'feint'); return run('feint', 1.5);
            }
            if (watched) return hold('watch');
            // loaded and close, a turned back is all it was waiting for
            if (s.t > 0.8 && d < 14) return { ...run('burst', 1.7), ...charge() };
            const p = post(12); return move(p.x, p.z, pace * 0.5, 'watch');
        }
        if (s.stage === 'feint') {
            // pulls up short to see what you do
            if (d < 4.8 || s.t > 2.5) { s.feints++; this.to(s, 'watch'); s.wait = 2 + o.rand() * 2; return move(body.x, body.z, 0, 'watch', { bluffed: true }); }
            return move(prey.x, prey.z, pace * 1.5, 'feint');
        }
        if (s.stage === 'burst') {
            if (s.t > 6) { this.to(s, 'winded'); return hold('winded'); }
            // it starts with a leap
            return run('burst', s.t < 0.6 ? 2.6 : 1.7);
        }
        // it barely tires: a breath, and on again
        // winded: it can still swipe at what stands next to it, but not give chase
        if (s.t > 2) { this.to(s, d < 16 ? 'watch' : 'stalk'); s.wait = 3; s.feints = 0; }
        return move(prey.x, prey.z, d > 3 ? pace * 0.55 : 0, 'winded', { attack: d < 3.4 });
    }
};
if (typeof window !== 'undefined') window.HuntTactics = HuntTactics;
