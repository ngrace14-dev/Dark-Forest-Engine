// Runecraft: the Runebearer's path. Eight tiers, as the flesh ledger counts them; each opens a rune drawn from the
// bible (Kenaz fire to the Champion's code). The Crow's Eye shows it to you alone: your tier, your trials, your runes.
// Casting raises Story Density (the world notices power) except the Lost Illusion, which leaves no trace.
// Colours: red through yellow for working runes; gold and lightning blue only for the mythic tiers.
const Runecraft = {
    RANKS: ['Unmarked', 'Stave-Scratcher', 'Carver', 'Rune-Speaker', 'Binder', 'Sigil-Master', 'Anchor-Warden', 'Living Stave', 'Pre-Fracture'],
    RUNES: [
        { id: 'kenaz', tier: 1, glyph: 'ᚲ', name: 'Kenaz · Ember Lance', cost: 12, cool: 1.2, colour: 0xff5a1e, text: 'A lance of fire that keeps burning.' },
        { id: 'algiz', tier: 1, glyph: 'ᛉ', name: 'Algiz · Warding', cost: 18, cool: 8, colour: 0xffb02e, text: 'A ward that takes the next blows for you.' },
        { id: 'isa', tier: 2, glyph: 'ᛁ', name: 'Isa · Stillwater', cost: 20, cool: 7, colour: 0xd8e8f0, text: 'Frost about you: foes slow to a crawl.' },
        { id: 'uruz', tier: 3, glyph: 'ᚢ', name: 'Uruz · Aurochs Blood', cost: 22, cool: 20, colour: 0xc8321e, text: 'Strength and speed for a while.' },
        { id: 'veil', tier: 4, glyph: 'ᛚ', name: 'Lost Illusion · Veil', cost: 28, cool: 18, colour: 0x8a8a9a, text: 'No eye or ear finds you. Leaves no Story Density.' },
        { id: 'fold', tier: 5, glyph: 'ᚱ', name: 'Aethelian Spatial-Fold', cost: 24, cool: 5, colour: 0xe8782a, text: 'Step through shadow, cutting what you pass.' },
        { id: 'sol', tier: 6, glyph: 'ᛊ', name: 'Photonic Containment', cost: 46, cool: 16, colour: 0xffd257, mythic: true, text: 'Sunlit Court light bursts outward.' },
        { id: 'tether', tier: 7, glyph: 'ᛟ', name: 'Anchor Tether · Echo', cost: 40, cool: 6, colour: 0x52b8ff, mythic: true, text: 'Bind the departing soul of the fallen to fight at your side.' },
        { id: 'champion', tier: 8, glyph: 'ᛏ', name: "The Champion's Code", cost: 90, cool: 90, colour: 0x7fd0ff, mythic: true, text: 'Still the world for a few breaths. It costs blood.' }
    ],
    // bindrunes: two carved runes on one stave. Cast Binder tier or above.
    BINDS: {
        'isa+kenaz': { name: 'Steam Burst', text: 'Scalds and slows everything near.', colour: 0xffd9c0 },
        'algiz+kenaz': { name: 'Brazier Ward', text: 'A ward that burns whoever stands close.', colour: 0xff8030 },
        'isa+algiz': { name: 'Rime Bulwark', text: 'A heavy ward that freezes the attacker.', colour: 0xc0e0ff },
        'uruz+kenaz': { name: 'Forge Blood', text: 'Strength, and your blows set fire.', colour: 0xff4020 }
    },
    // what each tier asks before the next rune may be carved
    TRIALS: [
        null,
        { casts: 0, text: 'Carve your first stave (cost 5 tallies).' },
        { casts: 15, kills: 1, text: 'Cast 15 times and fell a foe.' },
        { casts: 40, kills: 4, text: 'Cast 40 times and fell 4 foes.' },
        { casts: 80, kills: 8, sneak: 120, text: '80 casts, 8 foes, two minutes unseen near watchers.' },
        { casts: 140, kills: 15, binds: 5, text: '140 casts, 15 foes, 5 bindrunes.' },
        { casts: 220, kills: 25, binds: 15, text: '220 casts, 25 foes, 15 bindrunes.' },
        { casts: 320, kills: 40, echoes: 5, text: '320 casts, 40 foes, raise 5 echoes.' },
        { casts: 450, kills: 60, echoes: 15, text: '450 casts, 60 foes, raise 15 echoes.' }
    ],
    fx: [], echoes: [], cool: {}, ward: 0, wardKind: '', veil: 0, still: 0, forge: 0, panel: null, bound: false,

    s() {
        return GameState.runecraft || (GameState.runecraft = {
            tier: 0, casts: 0, kills: 0, binds: 0, raised: 0, sneak: 0, focus: 50, sel: 'kenaz', bindWith: null,
            levels: {}, points: 0, day: 0, daily: null
        });
    },
    maxFocus() { return 50 + this.s().tier * 15; },
    rune(id) { return this.RUNES.find((r) => r.id === id); },
    known() { return this.RUNES.filter((r) => r.tier <= this.s().tier); },
    level(id) { return this.s().levels[id] || 0; },
    power(id) { return (1 + this.level(id) * 0.3) * (GameState.foundationFireTimer > 0 ? 2 : 1); },

    // ---------- the path ----------
    trialMet(t = this.TRIALS[this.s().tier + 1]) {
        const s = this.s();
        return Boolean(t) && s.casts >= t.casts && s.kills >= (t.kills || 0) && s.binds >= (t.binds || 0)
            && s.raised >= (t.echoes || 0) && s.sneak >= (t.sneak || 0);
    },
    ascend() {
        const s = this.s();
        if (s.tier >= 8) return false;
        if (!this.trialMet()) { BetaUI.toast(`Trial unfinished: ${this.TRIALS[s.tier + 1].text}`); return false; }
        const cost = 5 + s.tier * 10;
        if (GameState.tallies < cost) { BetaUI.toast(`The carver asks ${cost} tallies.`); return false; }
        GameState.tallies -= cost;
        s.tier++; s.points++; s.focus = this.maxFocus();
        GameState.foundationFireTimer = 120;
        const got = this.RUNES.filter((r) => r.tier === s.tier);
        if (got.length) s.sel = got[0].id;
        this.ring(GameState.x, GameState.z, 0xffd257, 6, 1.2);
        BetaUI.toast(`Tier ${s.tier} carved: ${this.RANKS[s.tier]}. Foundation Fire burns.`);
        this.draw();
        return true;
    },
    upgrade(id) {
        const s = this.s(), r = this.rune(id);
        if (!s.points || r.tier > s.tier || this.level(id) >= 3) return false;
        s.points--; s.levels[id] = this.level(id) + 1; this.draw();
        return true;
    },
    // a new trial each day, drawn from what you have not been doing
    daily() {
        const s = this.s();
        if (s.day !== GameState.day || !s.daily) {
            s.day = GameState.day;
            const pick = [['casts', 10 + s.tier * 3, 'Cast runes'], ['kills', 1 + (s.tier >> 1), 'Fell foes'], ['sneak', 45, 'Seconds unseen near watchers']][GameState.day % 3];
            s.daily = { key: pick[0], need: pick[1], label: pick[2], from: s[pick[0]], done: false };
        }
        const d = s.daily;
        if (!d.done && s.tier > 0 && s[d.key] - d.from >= d.need) {
            d.done = true; s.points++; GameState.tallies += 4;
            BetaUI.toast("Crow's Eye: daily trial met. +1 carving point, +4 tallies.");
        }
        return d;
    },

    // ---------- foes ----------
    foes(x, z, radius) {
        const out = [];
        for (const t of HostileThreatsSystem.threats) if (t.active && !t.isKO && Math.hypot(t.x - x, t.z - z) <= radius) out.push({ e: t, threat: true });
        for (const a of WorldNodesSystem.actors) {
            if (a.isKO || a.containedIn || a.carriedBy === 'player') continue;
            const hostile = a.actorCategory === 'HOSTILE_BANDIT' || a.actorCategory === 'HOSTILE_PREDATOR' || (a.role === 'GUARD' && (a.mind?.state === 'ALERT' || a.agenda === 'PURSUE_CRIMINAL'));
            if (hostile && Math.hypot(a.x - x, a.z - z) <= radius) out.push({ e: a, threat: false });
        }
        if (typeof Wolves !== 'undefined') for (const w of Wolves.all()) if (!w.isKO && Math.hypot(w.x - x, w.z - z) <= radius) out.push({ e: w, wolf: true });
        if (typeof Snakes !== 'undefined') for (const n of Snakes.list) if (!n.isKO && Math.hypot(n.x - x, n.z - z) <= radius) out.push({ e: n, snake: true });
        return out.sort((p, q) => Math.hypot(p.e.x - x, p.e.z - z) - Math.hypot(q.e.x - x, q.e.z - z));
    },
    harm(foe, dmg) {
        const e = foe.e;
        if (e.isKO) return;
        if (foe.snake || (e.kind && Snakes.KINDS[e.kind])) { Snakes.hurt(e, dmg); if (e.isKO) this.s().kills++; return; }
        if (foe.wolf || e.pack) { World3D?.triggerImpactVfx?.({ x: e.x, y: 0.8, z: e.z }, dmg); Wolves.hurt(e, dmg); if (e.isKO) this.s().kills++; return; }
        e.hp = Math.max(0, e.hp - dmg);
        World3D?.triggerImpactVfx?.({ x: e.x, y: 1.2, z: e.z }, dmg);
        if (e.hp <= (foe.threat ? 0 : (e.maxHp || 100) * 0.15)) {
            e.isKO = true;
            if (foe.threat) e.active = false; else e.hp = Math.max(1, e.hp);
            this.s().kills++; GameState.storyDensity += 3; e.echoReady = 40;
            Chronicle.note(foe.threat ? 'slain' : 'felled', { name: e.name });
        }
    },

    // ---------- casting ----------
    cast(id = this.s().sel) {
        const s = this.s(), r = this.rune(id);
        if (Vitals.out() || !r) return false;
        if (r.tier > s.tier) { BetaUI.toast(s.tier ? `${r.name} is not yet carved.` : "No rune is carved on you yet. [/] opens the Crow's Eye."); return false; }
        if ((this.cool[id] || 0) > 0) return false;
        const bind = s.bindWith && s.tier >= 4 && s.bindWith !== id ? this.bindKey(id, s.bindWith) : null;
        const cost = r.cost + (bind ? this.rune(s.bindWith).cost * 0.6 : 0);
        if (s.focus < cost) { BetaUI.toast('Not enough focus.'); return false; }
        s.focus -= cost; s.casts++; this.cool[id] = r.cool;
        if (id !== 'veil') { GameState.storyDensity += r.mythic ? 1.5 : 0.25; this.veil = 0; }
        World3D?.playerKinematics?.triggerMagicCast?.(id);
        BetaSFX?.playSpellCast?.('rune');
        SkillEngine.evolveInField('RUNECRAFTING', 0.6);
        if (bind) { s.binds++; this.castBind(bind); return true; }
        const x = GameState.x, z = GameState.z, h = GameState.heading, p = this.power(id);
        if (id === 'kenaz') this.bolt(x, z, h, r.colour, 34 * p);
        else if (id === 'algiz') { this.ward = 40 * p; this.wardKind = 'algiz'; this.shell(r.colour); }
        else if (id === 'isa') { this.ring(x, z, r.colour, 7, 0.8); for (const f of this.foes(x, z, 7)) { f.e.chill = 4 + this.level(id); this.harm(f, 8 * p); } }
        else if (id === 'uruz') { GameState.speedBuffTimer = 10 + 3 * this.level(id); this.forge = GameState.speedBuffTimer; this.ring(x, z, r.colour, 2.5, 0.6); }
        else if (id === 'veil') { this.veil = 8 + 3 * this.level(id); this.ring(x, z, r.colour, 2, 0.7); }
        else if (id === 'fold') this.fold(x, z, h, r.colour, 30 * p);
        else if (id === 'sol') { this.ring(x, z, r.colour, 11, 0.9); this.pillar(x, z, r.colour); for (const f of this.foes(x, z, 11)) this.harm(f, 70 * p); }
        else if (id === 'tether') { if (!this.raise()) { s.focus += cost; s.casts--; this.cool[id] = 0.5; BetaUI.toast('No fallen soul near enough to bind.'); return false; } }
        else if (id === 'champion') { this.still = 4 + this.level(id); Vitals.hurt(12, false, 'the Champion\'s code'); this.ring(x, z, r.colour, 30, 1.6); this.pillar(x, z, r.colour); }
        return true;
    },
    bindKey(a, b) { return [`${a}+${b}`, `${b}+${a}`].find((k) => this.BINDS[k]) || null; },
    castBind(key) {
        const b = this.BINDS[key], x = GameState.x, z = GameState.z, p = this.power(key.split('+')[0]);
        BetaUI.toast(`Bindrune: ${b.name}`);
        // a badly laid stave turns merkstave and bites its maker; skill makes that rarer
        const skill = SkillEngine.getSkill('RUNECRAFTING')?.points || 0;
        if (Math.random() < Math.max(0.02, 0.12 - skill / 1500)) { BetaUI.toast('Merkstave! The bind inverts.'); Vitals.hurt(9, false, 'a merkstave backlash'); this.ring(x, z, 0x551010, 3, 0.7); return; }
        this.ring(x, z, b.colour, 6, 0.9);
        if (key === 'isa+kenaz') for (const f of this.foes(x, z, 6)) { f.e.chill = 3; f.e.burn = 3; this.harm(f, 30 * p); }
        else if (key === 'algiz+kenaz' || key === 'isa+algiz') { this.ward = (key === 'isa+algiz' ? 80 : 50) * p; this.wardKind = key; this.shell(b.colour); }
        else if (key === 'uruz+kenaz') { GameState.speedBuffTimer = 12; this.forge = 12; this.forgeFire = 12; }
    },

    // the ward takes damage first; returns what gets through
    absorb(damage) {
        if (!(this.ward > 0)) return damage;
        const took = Math.min(this.ward, damage);
        this.ward -= took;
        for (const f of this.foes(GameState.x, GameState.z, 3)) {
            if (this.wardKind === 'algiz+kenaz') f.e.burn = 3;
            if (this.wardKind === 'isa+algiz') f.e.chill = 3;
        }
        return damage - took;
    },

    // ---------- echoes ----------
    maxEchoes() { return Math.max(0, this.s().tier - 6) * 2 + this.level('tether'); },
    raise() {
        const fallen = [...HostileThreatsSystem.threats, ...WorldNodesSystem.actors, ...(typeof Wolves !== 'undefined' ? Wolves.all() : [])]
            .filter((e) => e.isKO && e.echoReady > 0 && Math.hypot(e.x - GameState.x, e.z - GameState.z) < 12);
        if (!fallen.length || this.echoes.length >= Math.max(1, this.maxEchoes())) return false;
        const e = fallen[0]; e.echoReady = 0;
        const g = new THREE.Group();
        const skin = new THREE.MeshBasicMaterial({ color: 0x1c4a78, transparent: true, opacity: 0.62, depthWrite: false });
        const glow = new THREE.MeshBasicMaterial({ color: 0x7fd0ff });
        const part = (geo, y, x = 0, z = 0, m = skin) => { const n = new THREE.Mesh(geo, m); n.position.set(x, y, z); g.add(n); return n; };
        part(new THREE.CapsuleGeometry(0.24, 0.62, 4, 10), 1.22);
        part(new THREE.SphereGeometry(0.17, 12, 10), 1.82);
        part(new THREE.SphereGeometry(0.035, 6, 6), 1.84, -0.06, 0.15, glow); part(new THREE.SphereGeometry(0.035, 6, 6), 1.84, 0.06, 0.15, glow);
        for (const side of [-1, 1]) { part(new THREE.CapsuleGeometry(0.075, 0.6, 3, 8), 1.2, side * 0.36); part(new THREE.CapsuleGeometry(0.095, 0.62, 3, 8), 0.45, side * 0.14); }
        g.position.set(e.x, World3D.sampleGroundHeight?.(e.x, e.z) || 0, e.z);
        World3D.scene.add(g);
        this.echoes.push({ mesh: g, x: e.x, z: e.z, life: 45 + 15 * this.level('tether'), swing: 0, name: e.name });
        this.s().raised++;
        this.ring(e.x, e.z, 0x52b8ff, 2.5, 0.8);
        BetaUI.toast(`Arise. The echo of ${e.name} answers.`);
        return true;
    },
    stepEchoes(dt) {
        this.echoes = this.echoes.filter((c, i) => {
            c.life -= dt; c.swing -= dt;
            const foe = this.foes(c.x, c.z, 14)[0];
            const tx = foe ? foe.e.x : GameState.x - Math.sin(GameState.heading) * 2 + (i % 2 ? 1.4 : -1.4) * Math.cos(GameState.heading);
            const tz = foe ? foe.e.z : GameState.z - Math.cos(GameState.heading) * 2 - (i % 2 ? 1.4 : -1.4) * Math.sin(GameState.heading);
            const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), reach = foe ? 1.6 : 0.3;
            if (d > 60) { c.x = tx; c.z = tz; }
            else if (d > reach) { const step = Math.min(d - reach, (d > 8 ? 9 : 4.5) * dt); c.x += dx / d * step; c.z += dz / d * step; }
            else if (foe && c.swing <= 0) { c.swing = 1.1; this.harm(foe, 14 + this.s().tier * 2); }
            c.mesh.position.set(c.x, (World3D.sampleGroundHeight?.(c.x, c.z) || 0) + Math.sin(c.life * 3 + i) * 0.04, c.z);
            if (d > 0.1) c.mesh.rotation.y = Math.atan2(dx, dz);
            c.mesh.rotation.x = c.swing > 0.85 ? 0.35 : 0;
            if (c.life > 0) return true;
            World3D.scene.remove(c.mesh);
            return false;
        });
    },

    // ---------- effects ----------
    mat(colour, opacity = 0.9) { return new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); },
    add(mesh, life, tick) { World3D.scene.add(mesh); this.fx.push({ mesh, life, max: life, tick }); return mesh; },
    ring(x, z, colour, radius, life) {
        if (!World3D?.scene) return;
        const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), this.mat(colour));
        m.rotation.x = -Math.PI / 2; m.position.set(x, (World3D.sampleGroundHeight?.(x, z) || 0) + 0.12, z);
        this.add(m, life, (f, u) => { m.scale.setScalar(0.3 + radius * u); m.material.opacity = 0.9 * (1 - u); });
    },
    pillar(x, z, colour) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 9, 20, 1, true), this.mat(colour, 0.6));
        m.position.set(x, (World3D.sampleGroundHeight?.(x, z) || 0) + 4.5, z);
        this.add(m, 1, (f, u) => { m.material.opacity = 0.6 * (1 - u); m.scale.set(1 + u, 1, 1 + u); });
    },
    shell(colour) {
        if (this.shellFx) this.shellFx.life = 0;
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), this.mat(colour, 0.22));
        m.material.wireframe = true;
        this.add(m, 30, (f) => { m.position.set(GameState.x, (World3D.playerMesh?.position.y || 0) + 1.05, GameState.z); m.rotation.y += 0.02; if (!(this.ward > 0)) f.life = 0; });
        this.shellFx = this.fx[this.fx.length - 1];
    },
    bolt(x, z, h, colour, dmg) {
        const m = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.1, 10), this.mat(colour, 1));
        const y = (World3D.sampleGroundHeight?.(x, z) || 0) + 1.25;
        // lean toward a foe roughly ahead
        const aim = this.foes(x, z, 22).find((f) => Math.cos(Math.atan2(f.e.x - x, f.e.z - z) - h) > 0.86);
        if (aim) h = Math.atan2(aim.e.x - x, aim.e.z - z);
        m.position.set(x + Math.sin(h) * 0.8, y, z + Math.cos(h) * 0.8);
        m.rotation.order = 'YXZ'; m.rotation.set(Math.PI / 2, h, 0);
        this.add(m, 1.1, (f, u, dt) => {
            m.position.x += Math.sin(h) * 26 * dt; m.position.z += Math.cos(h) * 26 * dt;
            const hit = this.foes(m.position.x, m.position.z, 1.1)[0];
            if (hit) { hit.e.burn = 3; this.harm(hit, dmg); this.ring(hit.e.x, hit.e.z, colour, 2, 0.4); f.life = 0; }
        });
    },
    fold(x, z, h, colour, dmg) {
        const pos = { x: x + Math.sin(h) * 9, y: GameState._lastWorldY ?? 0, z: z + Math.cos(h) * 9 };
        World3D.resolveSolidCollisions?.(pos, null, 0.45);
        for (const f of this.foes((x + pos.x) / 2, (z + pos.z) / 2, 6)) {
            const t = Math.max(0, Math.min(1, ((f.e.x - x) * (pos.x - x) + (f.e.z - z) * (pos.z - z)) / Math.max(1, (pos.x - x) ** 2 + (pos.z - z) ** 2)));
            if (Math.hypot(f.e.x - (x + (pos.x - x) * t), f.e.z - (z + (pos.z - z) * t)) < 1.6) this.harm(f, dmg);
        }
        this.ring(x, z, colour, 1.5, 0.5); this.ring(pos.x, pos.z, colour, 1.5, 0.5);
        GameState.x = pos.x; GameState.z = pos.z;
        const k = World3D.playerKinematics?.state?.pos; if (k) { k.x = pos.x; k.z = pos.z; }
    },

    // ---------- each tick ----------
    step(dt) {
        const s = this.s();
        s.focus = Math.min(this.maxFocus(), s.focus + (3 + s.tier * 0.5) * dt);
        for (const k in this.cool) this.cool[k] = Math.max(0, this.cool[k] - dt);
        this.veil = Math.max(0, this.veil - dt); this.still = Math.max(0, this.still - dt);
        this.forge = Math.max(0, this.forge - dt); this.forgeFire = Math.max(0, (this.forgeFire || 0) - dt);
        if (typeof Stealth !== 'undefined' && Stealth.crouched() && WorldNodesSystem.actors.some((a) => a.mind && a.mind.aware < 0.3 && Math.hypot(a.x - GameState.x, a.z - GameState.z) < 14)) s.sneak += dt;
        for (const e of [...HostileThreatsSystem.threats, ...WorldNodesSystem.actors]) {
            if (e.echoReady > 0) e.echoReady -= dt;
            if (e.chill > 0) e.chill -= dt;
            if (e.burn > 0 && !e.isKO) { e.burn -= dt; this.harm({ e, threat: e.kind !== undefined && e.role === undefined }, 6 * dt); }
        }
        this.stepEchoes(dt);
        this.fx = this.fx.filter((f) => {
            f.life -= dt;
            if (f.life > 0) f.tick(f, 1 - f.life / f.max, dt);
            if (f.life > 0) return true;
            World3D.scene.remove(f.mesh); f.mesh.geometry.dispose(); f.mesh.material.dispose();
            return false;
        });
        this.daily();
        this.hudT = (this.hudT || 0) - dt;
        if (this.hudT <= 0) { this.hudT = 0.2; this.hud(); if (this.panel) this.draw(); }
    },

    // ---------- the Crow's Eye ----------
    hud() {
        const s = this.s();
        if (!s.tier) { this.bar?.remove(); this.bar = null; return; }
        if (!this.bar) {
            this.bar = document.createElement('div');
            this.bar.style.cssText = 'position:fixed;left:50%;bottom:86px;transform:translateX(-50%);z-index:41;pointer-events:none;font:13px Georgia,serif;color:#f1e4c8;background:rgba(12,10,14,.72);border:1px solid #5b4a2c;border-radius:6px;padding:5px 10px;white-space:nowrap';
            document.body.appendChild(this.bar);
        }
        const r = this.rune(s.sel), c = this.cool[s.sel] || 0;
        const bind = s.bindWith && this.bindKey(s.sel, s.bindWith);
        this.bar.textContent = `${r.glyph} ${bind ? this.BINDS[bind].name : r.name}  ·  focus ${Math.floor(s.focus)}/${this.maxFocus()}${c > 0.05 ? `  ·  ${c.toFixed(0)}s` : ''}${this.ward > 0 ? `  ·  ward ${Math.ceil(this.ward)}` : ''}${this.echoes.length ? `  ·  echoes ${this.echoes.length}` : ''}`;
    },
    cycle() {
        const s = this.s(), list = this.known();
        if (!list.length) return this.toggle(true);
        s.sel = list[(list.findIndex((r) => r.id === s.sel) + 1) % list.length].id;
        this.hud();
    },
    toggle(open = !this.panel) {
        if (!open) { this.panel?.remove(); this.panel = null; return; }
        if (!this.panel) {
            this.panel = document.createElement('div');
            this.panel.style.cssText = 'position:fixed;right:16px;top:70px;width:340px;max-height:74vh;overflow:auto;z-index:60;font:13px/1.45 Georgia,serif;color:#dbeafe;background:rgba(6,14,28,.93);border:1px solid #52b8ff;box-shadow:0 0 24px rgba(82,184,255,.35);border-radius:4px;padding:14px';
            this.panel.addEventListener('click', (e) => {
                const b = e.target.closest('[data-act]');
                if (!b) return;
                const [act, id] = [b.dataset.act, b.dataset.id];
                if (act === 'ascend') this.ascend();
                else if (act === 'up') this.upgrade(id);
                else if (act === 'sel') this.s().sel = id;
                else if (act === 'bind') this.s().bindWith = this.s().bindWith === id ? null : id;
                else if (act === 'close') return this.toggle(false);
                this.draw(); this.hud();
            });
            document.body.appendChild(this.panel);
        }
        this.draw();
    },
    draw() {
        if (!this.panel) return;
        const s = this.s(), d = this.daily(), t = this.TRIALS[s.tier + 1];
        const btn = (act, id, label, on) => `<button data-act="${act}" data-id="${id}" style="margin-left:4px;font:12px Georgia;background:${on ? '#1d5f96' : '#0b2036'};color:#dbeafe;border:1px solid #52b8ff;border-radius:3px;cursor:pointer">${label}</button>`;
        const prog = t ? [['casts', 'casts'], ['kills', 'foes'], ['binds', 'binds'], ['echoes', 'echoes'], ['sneak', 'unseen s']].filter(([k]) => t[k]).map(([k, l]) => `${l} ${Math.floor(Math.min(s[k === 'echoes' ? 'raised' : k], t[k]))}/${t[k]}`).join(' · ') : '';
        const html = `<div style="letter-spacing:.14em;color:#7fd0ff">THE CROW'S EYE ${btn('close', '', '×')}</div>
<div style="font-size:17px">Tier ${s.tier} · ${this.RANKS[s.tier]}</div>
<div>Focus ${Math.floor(s.focus)}/${this.maxFocus()} · Carving points ${s.points}</div>
<hr style="border-color:#1d3a5c">
${t ? `<div><b>Next trial</b> ${t.text}</div><div style="opacity:.75">${prog}</div>${btn('ascend', '', 'Carve the next tier', this.trialMet())}` : '<div>Every tier is carved.</div>'}
<div style="margin-top:6px"><b>Daily trial</b> ${d.label}: ${Math.floor(Math.min(d.need, s[d.key] - d.from))}/${d.need}${d.done ? ' ✓' : ''}</div>
<hr style="border-color:#1d3a5c">
${this.RUNES.map((r) => r.tier > s.tier ? `<div style="opacity:.35">${r.glyph} Tier ${r.tier}: not yet carved</div>` : `<div style="margin-bottom:5px"><span style="font-size:17px;color:#${r.colour.toString(16).padStart(6, '0')}">${r.glyph}</span> ${r.name} ${'◆'.repeat(this.level(r.id))}<br><span style="opacity:.7">${r.text}</span><br>${btn('sel', r.id, 'ready', s.sel === r.id)}${btn('up', r.id, 'deepen', false)}${s.tier >= 4 ? btn('bind', r.id, 'bind', s.bindWith === r.id) : ''}</div>`).join('')}
<div style="opacity:.6">[;] next rune · ['] cast · [/] close</div>`;
        if (html !== this.lastHtml || !this.panel.firstChild) { this.panel.innerHTML = html; this.lastHtml = html; }
    }
};
