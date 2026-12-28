// The control room of the shared monster brain. Senses and legs are each monster's own (05u2); what they learn about how
// you fight is kept here, one memory for each mind: the Leafborn share one between them all, a wolf pack shares one, a
// bear or a Wendigo has its own. The save keeps them all.
// The rules for every mind: a habit must be seen three times before it is answered, at most two answers are held at
// once, habits fade when they stop being seen, and a mind that keeps putting you down learns slower. A mind that needs a
// witness loses what it knows if everything that shares it dies, so one that gets away carries the lesson off with it.
// To give a new monster this:  const mind = HuntControl.brain('key', 'The thing');  then
//   mind.think(o, dt, fighting)      every frame: o.plan becomes plain, break, feint, surge or circle
//   mind.steer(o, px, pz)            where to make for while it closes, if the plan says so
//   mind.landed(plan, how)           how its blow went: 'hit', 'guard' or 'dodge'
//   mind.struck(o) / mind.fell(left) when it is hit, and when it dies (left: does anything still share this mind)
// Knowledge also travels, as it does among animals: one mind can teach another what it has worked out (a howl, a shriek),
// never more strongly than it knows it itself; a family that loses both elders loses most of what it knew; and one that
// saw you kill its own knows you for a long while after (the crows that knew a face for years).
const HuntControl = {
    ALPHA: 0.35, FADE: 0.15, ETA: 0.25, KNOWN: 0.9, CAP: 2.5, SLOTS: 2, BREAKS: 0.7,
    SHARE: 0.75, GRUDGE: 17,           // how much survives the telling; days a killer is remembered
    // what is watched for, the answer to it, what tells you it has been learned, and what warns you it is coming
    COUNTERS: {
        break: { habit: 'guard', learnt: 'has learned your guard.', tell: 'It winds up high. No guard will hold that.' },
        feint: { habit: 'dodge', learnt: 'has learned how you slip aside.', tell: 'It draws back, and waits.' },
        surge: { habit: 'kite', learnt: 'has learned that you give ground.', tell: 'Here it comes, fast.' },
        circle: { habit: 'rush', learnt: 'has learned how you press in.', tell: 'It slides wide, looking for your back.' }
    },
    live: new Map(),

    brain(key, who = 'It', witness = true) {
        let b = this.live.get(key);
        if (!b) this.live.set(key, b = Object.assign(Object.create(this.Brain), { key, who, witness, now: {}, last: {}, clock: 0, idle: 0 }));
        return b;
    },
    saved() { return GameState.huntControl || (GameState.huntControl = {}); },
    step(dt) { for (const b of this.live.values()) b.tick(dt); },

    // weighted chance: a low temper takes the best nearly every time, a high one tries things
    choose(options, temper) {
        const top = Math.max(...options.map((o) => o.u)), w = options.map((o) => Math.exp((o.u - top) / Math.max(0.05, temper)));
        let roll = Math.random() * w.reduce((a, b) => a + b, 0);
        for (let i = 0; i < options.length; i++) if ((roll -= w[i]) <= 0) return options[i].name;
        return options[options.length - 1].name;
    },

    Brain: {
        state() {
            const all = HuntControl.saved();
            return all[this.key] || (all[this.key] = { habits: {}, q: {}, shapes: {}, streak: 0, deaths: 0, told: {} });
        },
        memory(habit) { return Math.min(HuntControl.CAP, (HuntControl.saved()[this.key]?.habits[habit] || 0) + (this.now[habit] || 0) * HuntControl.ALPHA); },
        // the answers held ready: the two it most needs, no more
        answers() {
            return Object.entries(HuntControl.COUNTERS).map(([name, c]) => ({ name, m: this.memory(c.habit) }))
                .filter((o) => o.m >= HuntControl.KNOWN).sort((a, b) => b.m - a.m).slice(0, HuntControl.saved()[this.key]?.orphan ? 1 : HuntControl.SLOTS).map((o) => o.name);
        },
        // something of yours was seen; a flurry counts once
        observe(habit) {
            if (this.clock - (this.last[habit] ?? -9) < 2) return;
            this.last[habit] = this.clock;
            const had = this.answers();
            this.now[habit] = (this.now[habit] || 0) + 1;
            this.idle = 0;
            if (this.now[habit] === 2 && this.memory(habit) < HuntControl.KNOWN) BetaUI.toast(`${this.who} is watching what you do.`);
            const s = this.state();
            for (const name of this.answers()) if (!had.includes(name) && !s.told[name]) { s.told[name] = true; BetaUI.toast(`${this.who} ${HuntControl.COUNTERS[name].learnt}`); }
        },
        // how an answer or a shape turned out, -1 to 1
        outcome(name, reward, table = 'q') { const q = this.state()[table]; q[name] = (q[name] || 0) + HuntControl.ETA * (reward - (q[name] || 0)); },
        plan(temper = 0.25) {
            const q = this.state().q;
            return HuntControl.choose([{ name: 'plain', u: 0.6 }, ...this.answers().map((name) => ({ name, u: 0.4 + this.memory(HuntControl.COUNTERS[name].habit) * 0.5 + 0.6 * (q[name] || 0) }))], temper);
        },
        tell(name) { BetaUI.toast(HuntControl.COUNTERS[name].tell); },

        // ---- what each body calls ----
        think(o, dt, fighting) {
            if (!fighting) { o.plan = 'plain'; o.think = 0; o.gap = undefined; return; }
            this.idle = 0;
            const d = Math.hypot(GameState.x - o.x, GameState.z - o.z);
            // giving ground while it comes for you is something it notices
            const back = d > 4 && d > (o.gap ?? d) + 0.4 * dt && Math.hypot(GameState.vx || 0, GameState.vz || 0) > 0.8;
            o.gap = d;
            o.backed = back ? (o.backed || 0) + dt : 0;
            if (o.backed > 1.2) { o.backed = 0; this.observe('kite'); }
            if ((o.think = (o.think || 0) - dt) > 0) return;
            o.think = 3 + Math.random() * 2;
            const plan = this.plan(o.temper || (o.temper = 0.15 + Math.random() * 0.35));
            if (plan !== o.plan && (plan === 'surge' || plan === 'circle')) this.tell(plan);
            o.plan = plan;
        },
        steer(o, px, pz) {
            const d = Math.hypot(o.x - px, o.z - pz);
            if (o.plan === 'surge' && d > 3.5 && d < 16) return { x: px, z: pz, mul: 1.4 };
            if (o.plan !== 'circle' || d > 12) return null;
            // round to the side you are not facing
            const h = GameState.heading || 0, at = Math.atan2(o.x - px, o.z - pz);
            if (Math.cos(at - h) < -0.5) return null;
            const side = Math.sin(at - h) >= 0 ? 1 : -1;
            return { x: px + Math.sin(h + side * 2.5) * 2.2, z: pz + Math.cos(h + side * 2.5) * 2.2, mul: 1.25 };
        },
        landed(plan, how) {
            if (how !== 'hit') this.observe(how);
            if (plan && plan !== 'plain') this.outcome(plan, how === 'hit' ? 1 : how === 'guard' ? -0.6 : -0.8);
            if (how === 'hit' && (GameState.down || GameState.dead)) this.state().streak++;
        },
        struck(o) {
            this.observe(Math.hypot(o.x - GameState.x, o.z - GameState.z) > 3.6 ? 'kite' : 'rush');
            if (o.plan && o.plan !== 'plain') this.outcome(o.plan, -0.5);
        },
        fell(left = false) {
            if (this.witness && !left) return this.forget();
            const s = this.state(); s.deaths++; s.streak = 0; s.grudge = GameState.day;
        },
        wary() { const g = HuntControl.saved()[this.key]?.grudge; return g !== undefined && GameState.day - g < HuntControl.GRUDGE; },
        // pass on what this mind knows; true if the other now has an answer it did not have
        teach(pupil) {
            const from = HuntControl.saved()[this.key];
            if (!from || pupil === this) return false;
            const had = pupil.answers();
            let to = null;
            for (const c of Object.values(HuntControl.COUNTERS)) {
                const m = this.memory(c.habit) * HuntControl.SHARE;
                if (m > 0.2 && m > pupil.memory(c.habit)) { to = pupil.state(); to.habits[c.habit] = m - (pupil.now[c.habit] || 0) * HuntControl.ALPHA; }
            }
            if (from.grudge !== undefined && !(pupil.state().grudge >= from.grudge)) pupil.state().grudge = from.grudge;
            const gained = to ? pupil.answers().filter((n) => !had.includes(n)) : [];
            for (const n of gained) pupil.state().told[n] = true;
            return gained.length > 0;
        },
        // the elders are dead, and most of what they knew went with them
        orphan() {
            const s = this.state();
            if (s.orphan) return;
            for (const c of Object.values(HuntControl.COUNTERS)) s.habits[c.habit] = this.memory(c.habit) * 0.4;     // fresh or old
            s.orphan = true; s.told = {}; this.now = {};
        },
        forget() { delete HuntControl.saved()[this.key]; this.now = {}; this.last = {}; },

        // the fight is over: fold what was seen into what is remembered, and let the rest fade a little
        settle() {
            if (!Object.keys(this.now).length) return;
            const s = this.state(), rate = HuntControl.ALPHA * (s.streak >= 2 ? 0.25 : 1) * (s.orphan ? 0.5 : 1);
            for (const [name, c] of Object.entries(HuntControl.COUNTERS)) {
                const m = (s.habits[c.habit] || 0) * Math.exp(-HuntControl.FADE) + rate * Math.min(4, this.now[c.habit] || 0);
                s.habits[c.habit] = Math.min(HuntControl.CAP, m);
                if (m < HuntControl.KNOWN * 0.6) delete s.told[name];
            }
            this.now = {}; this.last = {};
        },
        tick(dt) { this.clock += dt; if ((this.idle += dt) > 15) this.settle(); },
        // for testing and tuning
        report() { const s = this.state(); return { habits: Object.fromEntries(Object.values(HuntControl.COUNTERS).map((c) => [c.habit, +this.memory(c.habit).toFixed(2)])), answers: this.answers(), q: { ...s.q }, shapes: { ...s.shapes } }; }
    }
};
if (typeof window !== 'undefined') window.HuntControl = HuntControl;
