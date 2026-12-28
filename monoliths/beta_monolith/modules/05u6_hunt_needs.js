// Territory, hunger, thirst and sleep. Each kind of creature (and whatever comes down from the mountains later: add a
// line to KINDS) has its own ground it will not be drawn far from unless starving, goes to water, lies up in its
// sleeping hours, and is bolder hungry than fed.
const HuntNeeds = {
    // range: metres of territory. food, water: seconds from full to desperate. sleep: [from, to] on the game clock
    KINDS: {
        wolf: { range: 160, food: 900, water: 700, sleep: [11, 15] },
        bear: { range: 120, food: 700, water: 600, sleep: [22, 5] },
        wendigo: { range: 220, food: 420 },                             // never sleeps, never drinks, never full for long
        serpent: { range: 80, food: 1800 },
        leafborn: { range: 80, water: 800 }                             // a rooted thing: it only wants water
    },
    WATER: [{ x: 70, z: 470 }, { x: -130, z: 560 }, { x: -520, z: 110 }, { x: 420, z: -250 }, { x: -300, z: -470 }, { x: 560, z: 330 }, { x: -440, z: 520 }, { x: 180, z: -640 }],
    POOL: 3.2, pools: null,

    of(o) { return o.needs || (o.needs = { hunger: 0.5, thirst: 0.3, drinking: false, state: 'patrol' }); },
    tick(o, kind, dt) {
        const k = this.KINDS[kind], n = this.of(o);
        if (k.food) n.hunger = Math.min(1, n.hunger + dt / k.food);
        if (k.water) n.thirst = Math.min(1, n.thirst + dt / k.water);
        return n;
    },
    asleepHour(kind) {
        const s = this.KINDS[kind].sleep, h = (GameState.clock || 0) % 24;
        return Boolean(s) && (s[0] < s[1] ? h >= s[0] && h < s[1] : h >= s[0] || h < s[1]);
    },
    fed(o) { const n = this.of(o); n.hunger = 0; },
    // past its own ground, and not hungry enough to care
    strays(o, kind, at, home) { return Math.hypot(at.x - home.x, at.z - home.z) > this.KINDS[kind].range && this.of(o).hunger < 0.85; },
    water(from, home, reach) {
        let best = null, near = Infinity;
        for (const w of this.WATER) {
            const d = Math.hypot(w.x - from.x, w.z - from.z);
            if (d < near && Math.hypot(w.x - home.x, w.z - home.z) < reach) { best = w; near = d; }
        }
        return best;
    },
    // what it does when nothing is happening: { state: 'drink' | 'sleep' | 'forage', x, z, there } or null for its usual round
    plan(o, kind, at, home, dt) {
        const n = this.of(o), k = this.KINDS[kind];
        const spring = k.water && (n.thirst > 0.7 || n.drinking) ? this.water(at, home, k.range * 1.5) : null;
        if (spring) {
            const there = Math.hypot(spring.x - at.x, spring.z - at.z) < this.POOL + 1.5;
            n.drinking = true;
            if (there) n.thirst = Math.max(0, n.thirst - dt / 12);
            if (n.thirst <= 0.05) n.drinking = false;
            n.state = 'drink';
            return { state: 'drink', x: spring.x, z: spring.z, there };
        }
        n.drinking = false;
        if (this.asleepHour(kind) && n.hunger < 0.85) { n.state = 'sleep'; return { state: 'sleep', x: home.x, z: home.z, there: Math.hypot(home.x - at.x, home.z - at.z) < 5 }; }
        if (k.food && n.hunger > 0.65) {
            // out after small game: it takes it a while to fill up
            n.hunger = Math.max(0, n.hunger - dt / 240);
            n.state = 'forage';
            return null;
        }
        n.state = 'patrol';
        return null;
    },
    // a sleeper is woken by what comes close, sooner by what comes noisily
    wakes(d) { const noise = typeof Stealth !== 'undefined' ? Stealth.noise() : 8; return d < Math.max(4, noise * 1.1); },

    // the springs they drink at
    step(px, pz) {
        if (!World3D?.scene) return;
        if (!this.pools) {
            const mat = new THREE.MeshStandardMaterial({ color: 0x1d4f63, emissive: 0x06202c, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.9 });
            const rim = new THREE.MeshLambertMaterial({ color: 0x5b5a52 });
            this.pools = this.WATER.map((w) => {
                const g = new THREE.Group(), pool = new THREE.Mesh(new THREE.CircleGeometry(this.POOL, 24), mat);
                pool.rotation.x = -Math.PI / 2; pool.position.y = 0.07; g.add(pool);
                for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + (i % 3) * 0.12), rim); s.position.set(Math.sin(a) * this.POOL, 0.08, Math.cos(a) * this.POOL); s.rotation.set(i, i * 2, 0); g.add(s); }
                g.position.set(w.x, 0, w.z); g.visible = false; World3D.scene.add(g);
                return g;
            });
        }
        this.pools.forEach((g, i) => {
            const w = this.WATER[i];
            g.visible = Math.hypot(w.x - px, w.z - pz) < 90;
            if (g.visible) g.position.y = Math.max(0, World3D.sampleGroundHeight?.(w.x, w.z) || 0);
        });
    }
};
if (typeof window !== 'undefined') window.HuntNeeds = HuntNeeds;
