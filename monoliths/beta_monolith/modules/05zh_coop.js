// Co-op: the host's game is the world. It runs the beasts and the clock; guests send their blows to it,
// draw what it says, and take the hits it hands them. A guest's own save is left as it was when they joined.
const Coop = {
    role: null, hostId: null, target: null, sendAt: 0, joinedAt: 0, applying: false,

    live() { return Boolean(this.role && CoopSessionManager.net?.connected); },
    hosting() { return this.role === 'host' && this.live(); },
    guest() { return this.role === 'guest'; },
    peers() { return CoopSessionManager.getPeers(); },
    send(kind, payload) { CoopSessionManager.net?.broadcastAction(kind, payload); },

    start(role) {
        // what the guest had is written down before someone else's world replaces it
        if (role === 'guest') SaveSystem.save(true);
        this.role = role; this.hostId = null; this.joinedAt = Date.now(); this.seenHost = 0;
    },

    stop() {
        const was = this.role;
        if (was !== 'guest') { this.role = null; return; }
        // back to their own world: the role is kept until the page reloads, so nothing of the host's is saved
        BetaUI.toast('Leaving the party. Returning to your own game...');
        setTimeout(() => location.reload(), 1600);
    },

    // who a beast at (x, z) goes after: null for the player at this screen, or the nearer guest
    nearest(x, z) {
        if (!this.hosting()) return null;
        let best = null, d = GameState.down || GameState.dead || GuildHall.inside ? Infinity : Math.hypot(GameState.x - x, GameState.z - z);
        for (const p of this.peers()) {
            if (p.hp <= 0 || p.hall) continue;
            const q = Math.hypot(p.x - x, p.z - z);
            if (q < d) { d = q; best = p; }
        }
        return best;
    },

    hurt(peer, dmg, by, venom = 0) { this.send('HURT', { to: peer.peerId, dmg, by, venom }); },

    world() {
        const r = (v) => Math.round(v * 100) / 100;
        return {
            clock: GameState.clock, day: GameState.day,
            packs: Wolves.packs.map((p) => ({ state: p.state, stage: p.stage, howl: r(p.howl || 0), wolves: p.wolves.map((w) => [r(w.x), r(w.z), r(w.heading), r(w.speed), r(w.hp), w.isKO ? 1 : 0, w.lunge ? r(w.lunge.t) : -1, w.alpha ? 1 : 0, w.maxHp, r(w.scale)]) })),
            snakes: Snakes.list.map((s) => ({ kind: s.kind, name: s.name, x: r(s.x), z: r(s.z), heading: r(s.heading), hp: r(s.hp), isKO: s.isKO, state: s.state, coil: r(s.coil), lift: r(s.lift || 0), t: r(s.t) })),
            threats: HostileThreatsSystem.threats.filter((t) => t.kind === 'WENDIGO').map((t) => ({ id: t.id, x: r(t.x), z: r(t.z), hp: r(t.hp), isKO: t.isKO, active: t.active }))
        };
    },

    apply(w) {
        GameState.clock = w.clock; GameState.day = w.day;
        while (Wolves.packs.length > w.packs.length) for (const o of Wolves.packs.pop().wolves) if (o.rig) World3D.scene.remove(o.rig.root);
        w.packs.forEach((from, i) => {
            const pack = Wolves.packs[i] || (Wolves.packs[i] = { wolves: [], den: { x: 0, z: 0 }, goal: { x: 0, z: 0 } });
            pack.state = from.state; pack.stage = from.stage; pack.howl = from.howl;
            from.wolves.forEach(([x, z, heading, speed, hp, ko, lunge, alpha, maxHp, scale], k) => {
                let o = pack.wolves[k];
                if (!o) o = pack.wolves[k] = { pack, x, z, heading, gait: k * 0.21, down: 0, rest: 0, rig: null, name: alpha ? 'Dire Wolf Father' : k === 1 ? 'Dire Wolf Mother' : 'Dire Wolf', parent: k < 2 };
                Object.assign(o, { to: [x, z, heading], speed, hp, isKO: Boolean(ko), alpha: Boolean(alpha), maxHp, scale, lunge: lunge < 0 ? null : { t: lunge } });
            });
        });
        Snakes.seeded = true;
        while (Snakes.list.length > w.snakes.length) { const s = Snakes.list.pop(); if (s.mesh) World3D.scene.remove(s.mesh.g); }
        w.snakes.forEach((from, i) => {
            let s = Snakes.list[i];
            if (s && s.kind !== from.kind) { if (s.mesh) World3D.scene.remove(s.mesh.g); s = null; }
            if (!s) { s = Snakes.list[i] = { ...from, homeX: from.x, homeZ: from.z, rest: 0, mesh: null }; }
            Object.assign(s, from);
        });
        for (const from of w.threats) {
            const t = HostileThreatsSystem.threats.find((o) => o.id === from.id);
            if (t) Object.assign(t, from);
        }
    },

    // a guest eases the wolves toward where the host last put them
    ease(dt) {
        const k = 1 - Math.exp(-12 * dt);
        for (const pack of Wolves.packs) for (const w of pack.wolves) {
            if (!w.to) continue;
            const [x, z, heading] = w.to;
            if (Math.hypot(x - w.x, z - w.z) > 12) { w.x = x; w.z = z; }
            w.x += (x - w.x) * k; w.z += (z - w.z) * k;
            w.heading += Math.atan2(Math.sin(heading - w.heading), Math.cos(heading - w.heading)) * k;
        }
    },

    // a guest's blow goes to the host, who decides what it did
    blow(kind, id, dmg) { this.send('HIT', { kind, id, dmg }); },

    receive(from, kind, m) {
        if (kind === 'CAST') { if (typeof FXDirector !== 'undefined') FXDirector.remote(m); }
        else if (kind === 'WORLD' && this.guest()) {
            if (!this.hostId) { this.hostId = from; BetaUI.toast('Joined the host\'s world.'); }
            if (from === this.hostId) { this.seenHost = Date.now(); this.apply(m); }
        } else if (kind === 'MOURN' && this.guest()) { if (from === this.hostId) Mourners.take(m.list); }
        else if (kind === 'TREES' && this.guest()) { if (from === this.hostId) WalkingTrees.take(m.offs); }
        else if (kind === 'HIT' && this.hosting()) this.struck(from, m);
        else if (m?.to === CoopSessionManager.net.peerId && from === this.hostId) {
            if (kind === 'HURT') {
                if (World3D?.playerKinematics?.state?.guardHold) { World3D.triggerParryFeedback?.('normal'); return; }
                Vitals.hurt(m.dmg, false, m.by);
                if (m.venom) GameState.venom = m.venom;
                World3D?.triggerImpactVfx?.({ x: GameState.x, y: 0.7, z: GameState.z }, m.dmg);
            } else if (kind === 'REWARD') {
                GameState.tallies += m.tallies;
                const bag = GameState.materials || (GameState.materials = {});
                bag.pelt = (bag.pelt || 0) + LifeSkills.skin(m.pelt); bag.meat = (bag.meat || 0) + (m.meat ? LifeSkills.yield('hunting', m.meat) : 0);
                if (m.pelt) LifeSkills.train('hunting', 1.5, 1);
                BetaUI.toast(`${m.name} falls.`);
                if (m.type !== 'threat') Woods.slain(m.type, m.which);
            }
        }
    },

    struck(from, { kind, id, dmg }) {
        dmg = Math.max(0, Math.min(400, Number(dmg) || 0));
        if (kind === 'mourner') { const m = Mourners.list.find((o) => o.id === id); if (m) Mourners.hurt(m, dmg); return; }
        const foe = kind === 'wolf' ? Wolves.packs[id[0]]?.wolves[id[1]] : kind === 'snake' ? Snakes.list[id] : HostileThreatsSystem.threats.find((t) => t.id === id);
        if (!foe || foe.isKO) return;
        if (kind === 'wolf') Wolves.hurt(foe, dmg);
        else if (kind === 'snake') Snakes.hurt(foe, dmg);
        else {
            foe.hp = Math.max(0, foe.hp - dmg);
            if (foe.hp <= 0) { foe.isKO = true; foe.active = false; Chronicle.note('slain', { name: foe.name }); }
        }
        if (foe.isKO) this.send('REWARD', { to: from, name: foe.name, type: kind, which: kind === 'wolf' ? id[0] : foe.kind, tallies: kind === 'threat' ? 22 : foe.alpha ? 9 : 3, pelt: kind === 'wolf' ? 1 : 0, meat: kind === 'wolf' ? 2 : 0 });
    },

    step(dt) {
        if (!this.live()) return;
        if (this.role === 'host') {
            if ((this.sendAt += dt) >= 0.1) { this.sendAt = 0; this.send('WORLD', this.world()); }
            return;
        }
        this.ease(dt);
        // the host's game is the session: when it goes, so does the party
        if (this.seenHost && Date.now() - this.seenHost > 8000) { this.seenHost = 0; BetaUI.toast('The host has gone. The session is over.'); CoopSessionManager.disconnect(); }
        else if (!this.seenHost && this.joinedAt && Date.now() - this.joinedAt > 8000) { this.joinedAt = 0; BetaUI.toast('No host found yet. Ask them to choose Host.'); }
    }
};
