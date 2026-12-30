// Inside the Guild Hall: a room built ahead of time and kept in a box under the map, straight below the building. The
// door in the street and the door in the room are two ends of one step. Whoever uses either (you, a co-op partner, or
// one of the townsfolk) is put at the other. The city runs on overhead. The room is drawn by itself, because its lamps
// would otherwise have to be worked out for every wall and tree in the city.
const GuildHall = {
    inside: false, busy: false, scene: null, room: null, at: null, folk: [], blocks: [], rounds: [], spots: [], near: null, clock: 0,
    FLOOR: -40,                // how far under the street the boards lie
    visits: new Map(), nextVisit: 6,
    HALF_X: 13, HALF_Z: 10, DOOR_X: 4.5, REACH: 2.7,
    WOOD: 0x7c5a3a, DARK: 0x674830, IRON: 0x34343a, GOLD: 0xb08a3e, RED: 0x7a1f1c, PLASTER: 0xa8967a,

    // ---- the door in the street
    door() {
        if (this.gate) return this.gate;
        const c = typeof World3D !== 'undefined' && World3D.capitalSlotContainers?.cap_guild_hall;
        if (!c) return null;
        c.updateWorldMatrix(true, false);
        const p = c.getWorldPosition(new THREE.Vector3()), f = new THREE.Vector3(0, 0, 1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
        // the great door is off to one side of the front
        const side = new THREE.Vector3(f.z, 0, -f.x), at = p.addScaledVector(f, this.OUT[0]).addScaledVector(side, this.OUT[1]);
        return (this.gate = { x: at.x, z: at.z, heading: Math.atan2(f.x, f.z) });
    },
    OUT: [7.5, 1.5],
    atDoor() {
        if (this.inside || GameState.activeModal || (typeof Opening !== 'undefined' && Opening.active)) return false;
        const d = this.door();
        return Boolean(d && Math.hypot(d.x - GameState.x, d.z - GameState.z) < this.REACH);
    },

    prompt() {
        if (this.inside) return this.near ? `[E] ${this.near.label}` : '';
        return this.atDoor() ? '[E] Enter the Guild Hall' : '';
    },
    interact() {
        if (this.busy) return true;
        if (this.inside) { if (this.near) this.near.use(); return true; }
        if (!this.atDoor()) return false;
        this.enter();
        return true;
    },

    veil(on, text = '') {
        let v = document.getElementById('df-hall-veil');
        if (!v) {
            v = document.createElement('div'); v.id = 'df-hall-veil';
            v.style.cssText = 'position:fixed;inset:0;z-index:70;background:#060504;opacity:0;pointer-events:none;transition:opacity .18s ease;display:flex;align-items:center;justify-content:center;color:#d9c08a;font:26px Georgia,serif;letter-spacing:.22em;text-align:center';
            document.body.appendChild(v); v.getBoundingClientRect();
        }
        v.textContent = text; v.style.opacity = on ? 1 : 0; v.style.pointerEvents = on ? 'auto' : 'none';
        return new Promise((ok) => setTimeout(ok, 200));
    },
    label() {
        let el = document.getElementById('df-hall-prompt');
        const text = this.busy || GameState.activeModal || DialogueRegistry.activeActorId ? '' : this.prompt();
        if (!el) {
            if (!text) return;
            el = document.createElement('button'); el.id = 'df-hall-prompt';
            el.style.cssText = 'position:fixed;left:50%;bottom:22%;transform:translateX(-50%);z-index:41;padding:9px 18px;border:1px solid #8a6d3b;border-radius:4px;background:rgba(14,10,7,.86);color:#f1e4c8;font:16px Georgia,serif;letter-spacing:.04em';
            el.addEventListener('pointerdown', (e) => { e.preventDefault(); this.interact(); });
            document.body.appendChild(el);
        }
        if (el.textContent !== text) el.textContent = text;
        el.style.display = text ? '' : 'none';
    },

    // ---- going in and coming out
    async enter() {
        if (this.busy || this.inside) return;
        if (WorldNodesSystem.carriedActorId) { BetaUI.toast('Not with a body over your shoulder.'); return; }
        this.busy = true;
        BetaSFX.playSwing?.(0.6, true);
        await this.veil(true);
        try {
            const d = this.door();
            this.out = { x: d.x, z: d.z, heading: d.heading, cam: GameState.camMode };
            await this.prepare();
            this.inside = true;
            this.place(this.at.x + this.DOOR_X, this.at.z + this.HALF_Z - 1.5, Math.PI);
            GameState.camMode = 'ISO';
            this.out.arms = World3D.playerKinematics.state.weaponType; World3D.playerKinematics.setWeapon('unarmed');
            this.dressFor();
            this.bring(World3D.scene, this.scene);
        } catch (err) {
            console.error('Guild Hall', err);
            this.inside = false; this.unsling(); if (this.scene) this.bring(this.scene, World3D.scene);
            BetaUI.toast('The door is barred.');
        }
        this.busy = false;
        this.veil(false);
        if (this.inside && !GameState.guildHallSeen) { GameState.guildHallSeen = true; Chronicle.note?.('place', { name: 'the Guild Hall' }); }
    },
    async leave() {
        if (this.busy || !this.inside) return;
        this.busy = true;
        DialogueRegistry.close(); BetaUI.renderKenshiDialogue();
        await this.veil(true);
        this.bring(this.scene, World3D.scene);
        this.inside = false; this.near = null;
        GameState.camMode = this.out.cam;
        this.unsling();
        this.place(this.out.x, this.out.z, this.out.heading);
        this.busy = false;
        this.veil(false);
    },
    // arms are left at the door and handed back in the street (or whatever was taken up in the meantime)
    unsling() { const k = World3D.playerKinematics; if (k && this.out?.arms && k.state.weaponType === 'unarmed') k.setWeapon(this.out.arms); },
    place(x, z, heading) {
        const ground = this.inside ? this.FLOOR : World3D.sampleGroundHeight(x, z);
        Object.assign(GameState, { x, z, y: 0, vx: 0, vy: 0, vz: 0, heading, onGround: true, onWall: false, wallTilt: 0, jumpQueued: false, _lastWorldY: ground, _stepVisualOffset: 0, _dashTimer: 0 });
        const s = World3D.playerKinematics?.state;
        if (s) { s.pos.x = x; s.pos.z = z; s.pos.y = s.posY = ground; s.yaw = heading; s.vel?.set?.(0, 0, 0); if (s.glbTarget) { s.glbTarget.plant = null; s.glbTarget.fight = null; } }
    },

    // While the player's own movement is worked out, what it asks of the world is answered by the room. Everyone else's
    // is not: the city overhead needs its own ground under it. So these are put in for that moment and taken out again.
    rules(on) {
        if (!this.inside && !this.kept) return;
        const W = World3D, names = ['sampleGroundHeight', 'sampleSolidSupportHeight', 'resolveSolidCollisions', 'sampleWallRay', 'findNearestWeavePortal'];
        if (on && !this.kept) {
            this.kept = Object.fromEntries(names.map((n) => [n, W[n]]));
            W.sampleGroundHeight = W.sampleSolidSupportHeight = () => this.FLOOR;
            W.resolveSolidCollisions = (p, v, r = 0.42) => this.collide(p, v, r);
            W.sampleWallRay = () => ({ hit: false });
            W.findNearestWeavePortal = () => null;
        } else if (!on && this.kept) { Object.assign(W, this.kept); this.kept = null; }
    },

    // the body, its weapons and its ring belong to whichever scene is being shown
    bring(from, to) {
        const W = World3D, k = W.playerKinematics, rig = k?.rig;
        for (let n of [W.playerMesh, k?.state?.glbTarget?.model, k?.state?.glbTarget?.root, rig?.root, rig?.twoHandWeaponRoot, rig?.oneHandWeaponRoot, rig?.offHandRoot]) {
            while (n?.parent && n.parent !== from) n = n.parent;
            if (n?.parent === from && from) to.add(n);
        }
    },

    collide(p, v, r) {
        const hx = this.HALF_X - r, hz = this.HALF_Z - r;
        let x = p.x - this.at.x, z = p.z - this.at.z, hit = false;
        const push = (nx, nz, by) => { x += nx * by; z += nz * by; hit = true; if (v) { const into = v.x * nx + v.z * nz; if (into < 0) { v.x -= nx * into; v.z -= nz * into; } } };
        for (let pass = 0; pass < 2; pass++) {
            for (const [cx, cz, w, d] of this.blocks) {
                const dx = x - cx, dz = z - cz, ox = w / 2 + r - Math.abs(dx), oz = d / 2 + r - Math.abs(dz);
                if (ox <= 0 || oz <= 0) continue;
                if (ox < oz) push(Math.sign(dx) || 1, 0, ox); else push(0, Math.sign(dz) || 1, oz);
            }
            for (const c of this.rounds) {
                const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 0.001, o = c.r + r - d;
                if (o > 0) push(dx / d, dz / d, o);
            }
            if (x > hx) push(-1, 0, x - hx); if (x < -hx) push(1, 0, -hx - x);
            if (z > hz) push(0, -1, z - hz); if (z < -hz) push(0, 1, -hz - z);
        }
        p.x = x + this.at.x; p.z = z + this.at.z;
        return { collided: hit };
    },

    // ---- each frame inside
    step(dt) {
        if (this.busy) return;
        const x = GameState.x - this.at.x, z = GameState.z - this.at.z;
        // sent somewhere else by a map or a spell: the city takes over again where that put them
        if (Math.hypot(x, z) > 40) { this.bring(this.scene, World3D.scene); this.inside = false; this.near = null; this.unsling(); GameState.camMode = this.out.cam; return; }
        let best = null, d = Infinity;
        for (const s of this.spots) { const q = Math.hypot(s.x - x, s.z - z); if (q < (s.reach || 1.9) && q < d) { d = q; best = s; } }
        for (const v of this.visits.values()) { const q = Math.hypot(v.a.x - GameState.x, v.a.z - GameState.z); if (q < 1.7 && q < d) { d = q; best = { label: `Speak to ${v.a.name}`, use: () => { DialogueRegistry.openForActor(v.a); BetaUI.renderKenshiDialogue(); } }; } }
        this.near = best;
        // carried out into the air if you drop
        if (Vitals.out()) { this.leave(); return; }
        // warm in here, and nobody in the street can lay a hand on you
        if (GameState.warmth !== undefined) GameState.warmth = Math.min(100, GameState.warmth + 1.5 * dt);
        for (const a of WorldNodesSystem.actors) if (Math.hypot(a.x - GameState.x, a.z - GameState.z) < 40) a.tradeCooldown = Math.max(a.tradeCooldown || 0, 1);
        for (const h of HostileThreatsSystem.threats) h.atkCooldown = Math.max(h.atkCooldown || 0, 1);
    },

    // where the street should think you are
    street() { return this.inside ? this.out : GameState; },

    // built while the game is settling in, so the door never has to wait for it
    prepare() {
        return (this.ready ||= (async () => {
            const d = this.door();
            this.at = { x: Math.round(d.x), z: Math.round(d.z) };
            await this.build();
            World3D.renderer.compile?.(this.scene, World3D.camera);
        })());
    },

    // ---- the townsfolk use the door too. In here they are "contained", which the rest of the game already takes to
    // mean out of reach and out of sight; the same body is moved across, so it is the same person at the table.
    SEATS: [
        { path: [[3.0, 5.2], [3.0, -6.0], [4.2, -8.0]], yaw: Math.PI }, { path: [[3.0, 5.2], [3.0, -6.0], [6.4, -8.0]], yaw: Math.PI },
        { path: [[3.0, 5.2], [2.6, -0.3], [-0.8, -0.45]], yaw: 0 }, { path: [[3.0, 5.2], [2.6, -0.3], [-3.4, -0.1]], yaw: Math.PI },
        { path: [[6.4, 7.0], [9.4, 5.2]], yaw: Math.PI }, { path: [[3.0, 5.2], [3.0, -5.4], [9.4, -5.4]], yaw: Math.PI }, { path: [[3.0, 5.2], [2.6, -5.2], [-1.6, -5.6]], yaw: -2.7 }
    ],
    ROOM_FOR: 4,
    willing(a) {
        return !a.stationary && !a.isKO && !a.bound && !a.containedIn && !a.carriedBy && a.agenda !== 'SEEK_GUARD' && a.agenda !== 'COWARD_FLEE' && a.agenda !== 'EVACUATE_SHIFT'
            && ['CITIZEN', 'PORTER', 'MERCHANT', 'CAREER_PATH'].includes(a.role) && a.actorCategory === 'VILLAGER';
    },
    // asked for each walker by the town's own step: somewhere to be, if they are on their way here
    errand(a) {
        if (!a.toGuild) return null;
        const d = this.door();
        if (!d || !this.scene || !this.willing(a) || (a.toGuild -= 1 / 60) <= 0) { a.toGuild = 0; return null; }
        if (Math.hypot(d.x - a.x, d.z - a.z) < 2.4) { a.toGuild = 0; this.admit(a); return null; }
        return d;
    },
    admit(a, settled = false) {
        const seat = this.SEATS.findIndex((_, i) => ![...this.visits.values()].some((v) => v.seat === i));
        if (seat < 0) return false;
        const s = this.SEATS[seat], [x, z] = settled ? s.path[s.path.length - 1] : [this.DOOR_X, this.HALF_Z - 1.2];
        a.containedIn = 'guild_hall'; a.x = this.at.x + x; a.z = this.at.z + z; a.heading = settled ? s.yaw : Math.PI;
        const ring = { x, z, r: 0.3 }; this.rounds.push(ring);
        this.visits.set(a.id, { a, seat, ring, leg: settled ? s.path.length : 0, out: false, stay: 25 + Math.random() * 50 });
        return true;
    },
    // back to the street, at the foot of the steps
    release(a) {
        const v = this.visits.get(a.id), d = this.door(), m = World3D.actorMeshes?.[a.id];
        if (v) { this.rounds = this.rounds.filter((r) => r !== v.ring); this.visits.delete(a.id); }
        a.containedIn = null; a.toGuild = 0; a.beenIn = 90; a.x = d.x; a.z = d.z; a.heading = d.heading; a.isMoving = false;
        if (m && m.parent !== World3D.scene) World3D.scene.add(m);
    },
    traffic(dt) {
        if (!this.scene) {
            this.settle = (this.settle || 0) + dt;
            if (!this.ready && this.settle > 2 && typeof Townsfolk !== 'undefined' && Townsfolk.ready && this.door()) this.prepare().catch((e) => console.error('Guild Hall', e));
            return;
        }
        this.serve(dt);
        const actors = WorldNodesSystem.actors, d = this.door();
        // a game saved while they were in here: they start again from the door
        for (const a of actors) { if (a.containedIn === 'guild_hall' && !this.visits.has(a.id)) this.release(a); if (a.beenIn > 0) a.beenIn -= dt; }
        const near = actors.filter((a) => this.willing(a) && !(a.beenIn > 0) && Math.hypot(a.x - d.x, a.z - d.z) < 130).sort((p, q) => Math.hypot(p.x - d.x, p.z - d.z) - Math.hypot(q.x - d.x, q.z - d.z));
        if (!this.opened) { this.opened = true; near.splice(0, 2).forEach((a) => this.admit(a, true)); }
        if ((this.nextVisit -= dt) <= 0) {
            this.nextVisit = 9 + Math.random() * 14;
            if (this.visits.size + actors.filter((a) => a.toGuild > 0).length < this.ROOM_FOR && near.length) near[Math.floor(Math.random() * Math.min(4, near.length))].toGuild = 120;
        }
        for (const v of [...this.visits.values()]) {
            const { a } = v, s = this.SEATS[v.seat], stops = v.out ? [...s.path.slice(0, -1).reverse(), [this.DOOR_X, this.HALF_Z - 0.9]] : s.path;
            if (a.isKO || (GameState.day !== v.day && v.day !== undefined && v.out)) { this.release(a); continue; }
            v.day = GameState.day;
            if (v.leg < stops.length) {
                const lx = a.x - this.at.x, lz = a.z - this.at.z, [tx, tz] = stops[v.leg], dx = tx - lx, dz = tz - lz, q = Math.hypot(dx, dz);
                const held = this.inside && Math.hypot(GameState.x - a.x - dx / (q || 1) * 0.6, GameState.z - a.z - dz / (q || 1) * 0.6) < 0.7;
                a.isMoving = !held;
                if (q < 0.12) v.leg++;
                else {
                    if (!held) { const go = Math.min(q, 1.35 * dt); a.x += dx / q * go; a.z += dz / q * go; }
                    const want = Math.atan2(dx, dz); a.heading += Math.atan2(Math.sin(want - a.heading), Math.cos(want - a.heading)) * (1 - Math.exp(-7 * dt));
                }
                v.ring.x = a.x - this.at.x; v.ring.z = a.z - this.at.z;
            } else if (v.out) this.release(a);
            else {
                a.isMoving = false; a.heading += Math.atan2(Math.sin(s.yaw - a.heading), Math.cos(s.yaw - a.heading)) * (1 - Math.exp(-4 * dt));
                if ((v.stay -= dt) <= 0 && DialogueRegistry.activeActorId !== a.id) { v.out = true; v.leg = 0; }
            }
        }
    },

    // she goes between the hearth and the tables with the ale
    serve(dt) {
        const s = this.server;
        if (!s) return;
        const [tx, tz] = s.path[s.i], dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz);
        const blocked = Math.hypot(GameState.x - this.at.x - s.x - dx / (d || 1) * 0.6, GameState.z - this.at.z - s.z - dz / (d || 1) * 0.6) < 0.8;
        if (s.wait > 0) { s.wait -= dt; s.actor.isMoving = false; if (s.wait <= 0) s.i = (s.i + 1) % s.path.length; }
        else if (d < 0.08) s.wait = s.pause[s.i] || 0.01;
        else {
            s.actor.isMoving = !blocked;
            if (!blocked) { const go = Math.min(d, 1.25 * dt); s.x += dx / d * go; s.z += dz / d * go; }
            const want = Math.atan2(dx, dz); s.yaw += Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw)) * (1 - Math.exp(-8 * dt));
        }
        s.actor.x = s.x; s.actor.z = s.z; s.ring.x = s.x; s.ring.z = s.z;
        s.body.position.set(s.x, 0, s.z); s.body.rotation.y = s.yaw;
    },

    frame(world, t, dt) {
        this.clock += dt;
        this.bring(world.scene, this.scene);          // armour changed inside arrives in the wrong scene
        const x = GameState.x, z = GameState.z, lx = x - this.at.x, lz = z - this.at.z;
        for (const { a } of this.visits.values()) {
            const m = world.actorMeshes[a.id] || world.ensureActorMesh?.(a, WorldNodesSystem.actors.indexOf(a));
            if (!m) continue;
            if (m.parent !== this.scene) this.scene.add(m);
            m.visible = true; m.position.set(a.x, this.FLOOR, a.z); m.rotation.set(0, a.heading, 0);
            m.userData.customMixer?.update(dt);
        }
        world.syncRemoteCoopPlayers?.(t, dt);
        for (const f of this.folk) {
            f.body.userData.customMixer?.update(dt);
            // whoever you walk up to turns to you
            if (f.turns) {
                const d = Math.hypot(lx - f.x, lz - f.z), want = d < 3.2 ? Math.atan2(lx - f.x, lz - f.z) : f.yaw;
                f.now += Math.atan2(Math.sin(want - f.now), Math.cos(want - f.now)) * (1 - Math.exp(-4 * dt)); f.body.rotation.y = f.now;
            }
        }
        const c = this.clock, flick = 1 + Math.sin(c * 11.3) * 0.07 + Math.sin(c * 23.7) * 0.05 + Math.sin(c * 5.1) * 0.05;
        this.fireLight.intensity = 58 * flick;
        if (this.fire) this.fire.uniforms.time.value = c;
        if (this.halo) this.halo.uniforms.flicker.value = flick;
        this.embers.material.opacity = 0.75 + 0.25 * Math.sin(c * 3.1);
        this.shade.position.set(lx, 0.03 + (GameState.y || 0) * 0, lz);
        if ((this.lit = (this.lit || 0) - dt) <= 0) { this.lit = 4; this.dusk(); }
        this.camera(world, lx, lz);
        world.renderer.shadowMap.enabled = Boolean(Graphics.get().shadows);
        if (!Graphics.due()) return;
        const mist = world.scene.fog;
        world.renderer.render(this.scene, world.camera);
        if (Graphics.get().glow) Lighting.glow?.();
        return mist;
    },

    // closer than in the street, and held so the room fills the picture instead of the dark round it
    camera(world, lx, lz) {
        const cam = world.camera, lens = Touch.fov(25), zoom = 0.8 * (GameState.camZoom || 1);
        if (cam.fov !== lens) { cam.fov = lens; cam.updateProjectionMatrix(); }
        const fx = this.at.x + Math.max(-7.5, Math.min(7, lx)), fz = this.at.z + Math.max(-5, Math.min(5, lz));
        const k = this.eye && Math.hypot(this.eye.x - fx, this.eye.z - fz) < 12 ? 0.14 : 1;
        this.eye = { x: (this.eye?.x ?? fx) + (fx - (this.eye?.x ?? fx)) * k, z: (this.eye?.z ?? fz) + (fz - (this.eye?.z ?? fz)) * k };
        cam.position.set(this.eye.x + 22 * zoom, this.FLOOR + 24 * zoom + 0.6, this.eye.z + 22 * zoom);
        cam.lookAt(this.eye.x, this.FLOOR + 1.1, this.eye.z);
        cam.updateMatrixWorld();
    },

    // day or night at the windows, and how many people are worth drawing
    dusk() {
        const h = GameState.clock, day = Math.max(0, Math.min(1, Math.min(h - 5.5, 19.5 - h) / 1.5));
        this.panes.color.setRGB(0.10 + 0.95 * day, 0.14 + 0.95 * day, 0.30 + 0.85 * day);
        this.beams.opacity = 0.07 * day; this.beamMesh.visible = day > 0.05;
        this.key.intensity = 0.55 + 0.55 * day;
        this.key.color.setRGB(0.72 + 0.28 * day, 0.74 + 0.16 * day, 1 - 0.3 * day);
    },
    dressFor() {
        this.dusk();
        const g = Graphics.get(), few = g.view === 'near';
        this.folk.forEach((f) => { f.body.visible = !(few && f.extra); });
        this.key.castShadow = Boolean(g.shadows);
        this.eye = null;
        this.rank();
    },

    // ---- who is in, and what they will do for you
    person(id) { return this.people?.[id] || null; },
    talk(id) {
        const p = this.people[id];
        const opts = [], again = () => this.talk(id);
        const D = DialogueRegistry;
        D.activeActorId = id;
        D.currentVoiceProfile = typeof DialogueJuiceEngine !== 'undefined' ? DialogueJuiceEngine.getVoiceProfile(p.role) : null;
        const shut = () => { D.close(); BetaUI.renderKenshiDialogue(); };
        D.currentLine = p.say(opts, again, shut);
        opts.push({ label: 'LEAVE', fn: shut });
        D.currentRawLine = D.currentLine; D.currentOptions = opts;
        BetaUI.renderKenshiDialogue();
    },
    rank() { return GuildAndPoliticsSystem.ranks[GuildAndPoliticsSystem.guildRankIdx]; },
    cast() {
        const G = GuildAndPoliticsSystem;
        return {
            hall_registrar: { name: 'Registrar Odile', role: 'QUEST_GIVER', say: (opts, again, shut) => {
                const p = Companion.progress(), s = Woods.state();
                if (!p.joined) {
                    opts.push({ label: 'SIGN THE ROLL', fn: () => { p.joined = true; BetaSFX.coin?.(); BetaUI.toast(`Guild tag received: ${this.rank()}`); again(); } });
                    return '"New face. Put your name on the roll and the board is yours to read. We ask one thing: come back and tell us how it ended."';
                }
                const done = s.taken.filter((q) => Woods.ready(q));
                for (const q of done) opts.push({ label: `REPORT: ${q.title.toUpperCase()} (+${q.pay} TALLIES)`, fn: () => { Woods.turnIn(q.id); again(); } });
                opts.push({ label: 'WHAT WORK IS UP?', fn: () => { shut(); BetaUI.openModal('QUEST_BOARD'); } });
                opts.push({ label: 'WHO TEACHES THE TRADES?', fn: () => { p.careers = true; shut(); BetaUI.openModal('SITE', 'ACADEMY'); } });
                const top = G.guildRankIdx >= G.ranks.length - 1, left = 4 - (s.done % 4);
                if (done.length) return '"You are back in one piece. Good. Tell it plainly and I will write it down."';
                return `"You stand at ${this.rank()}. ${top ? 'There is nothing above you but the roof.' : `${left} more ${left === 1 ? 'contract' : 'contracts'} finished and I move your name up.`} ${s.taken.length ? `You are carrying ${s.taken.length}.` : 'You have nothing in hand. Read the board.'}"`;
            } },
            hall_quartermaster: { name: 'Quartermaster Brann', role: 'MERCHANT', say: (opts, again, shut) => {
                opts.push({ label: 'FORGE, COOK OR SELL', fn: () => { shut(); Bench.toggle(true); } });
                opts.push({ label: 'LOOK OVER MY GEAR', fn: () => { shut(); toggleMasterMenu('INVENTORY'); } });
                return '"Bring me ore and timber and you will walk out with an edge. Bring me pelts and you will walk out with coin. Do not bring me stories."';
            } },
            hall_veteran: { name: 'Old Hask', role: 'CITIZEN', say: () => this.pick(['"Wolves test you first. If you stand, they think again. If you run, they have already won."',
                '"Wendigos do not come down past the Terminus. Ask yourself what they are afraid of down here."',
                '"Bear does not want you. Bear wants you gone. Learn the difference and you will get old like me."',
                '"See leaves lying where there is no tree? Walk the other way."']) },
            hall_scout: { name: 'Berrin, Scout', role: 'CITIZEN', say: () => this.pick(['"Keep the wind in your face. Everything out there has a better nose than you."',
                '"There are hollows in the old redwoods. I have spent whole nights in one, not breathing."', '"The gate shuts out the forest. It does not shut out what learned to walk like us."']) }
        };
    },
    pick(list) { this.said = ((this.said ?? Math.floor(Math.random() * list.length)) + 1) % list.length; return list[this.said % list.length]; },
    rest() {
        if (GameState.hp >= GameState.maxHp && (GameState.warmth ?? 100) >= 99) { BetaUI.toast('Warm, whole and wasting daylight.'); return; }
        GameState.hp = Math.min(GameState.maxHp, GameState.hp + 30);
        if (GameState.warmth !== undefined) GameState.warmth = 100;
        GameState.ward = GameState.maxWard || 100;
        GameState.clock += 1;                                  // midnight itself is counted when you go out
        this.dressFor();
        BetaUI.toast('An hour by the fire. +30 vitae.');
    }
};

// ---- building the room, once, the first time the door is opened
Object.assign(GuildHall, {
    canvas(w, h, draw) {
        const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        return t;
    },
    rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; },

    // boards seen from above: four metres of floor to the sheet
    planks() {
        return this.canvas(1024, 1024, (g, w, h) => {
            const r = this.rnd(77), rows = 14, bh = h / rows;
            for (let i = 0; i < rows; i++) {
                let x = -r() * 400;
                while (x < w) {
                    const len = 330 + r() * 420, l = 27 + r() * 13, hue = 22 + r() * 8;
                    for (const ox of [0, w]) {              // so the sheet repeats without a seam
                        if (ox && x >= 0) continue;
                        const X = x + ox;
                        g.fillStyle = `hsl(${hue},${30 + r() * 8}%,${l}%)`; g.fillRect(X, i * bh, len, bh);
                        for (let k = 0; k < 26; k++) {
                            g.strokeStyle = `rgba(${r() < 0.6 ? '20,11,5' : '190,140,90'},${0.05 + r() * 0.13})`; g.lineWidth = 0.6 + r() * 1.8;
                            const y = i * bh + r() * bh; g.beginPath(); g.moveTo(X, y); g.bezierCurveTo(X + len * 0.3, y + (r() - 0.5) * 9, X + len * 0.6, y + (r() - 0.5) * 9, X + len, y + (r() - 0.5) * 5); g.stroke();
                        }
                        if (r() < 0.5) { const kx = X + r() * len, ky = i * bh + bh * (0.3 + r() * 0.4); const kn = g.createRadialGradient(kx, ky, 1, kx, ky, 11); kn.addColorStop(0, 'rgba(18,9,4,.8)'); kn.addColorStop(1, 'rgba(18,9,4,0)'); g.fillStyle = kn; g.fillRect(kx - 12, ky - 12, 24, 24); }
                        g.fillStyle = 'rgba(8,5,3,.85)'; g.fillRect(X, i * bh, 3, bh);
                        g.fillStyle = 'rgba(12,10,9,.9)'; for (const [nx, ny] of [[12, 0.25], [12, 0.75], [len - 11, 0.25], [len - 11, 0.75]]) { g.beginPath(); g.arc(X + nx, i * bh + bh * ny, 2.4, 0, 7); g.fill(); }
                    }
                    x += len;
                }
                g.fillStyle = 'rgba(6,4,2,.8)'; g.fillRect(0, i * bh, w, 3); g.fillStyle = 'rgba(220,170,120,.10)'; g.fillRect(0, i * bh + 3, w, 2);
            }
            // boots, ale and years
            for (let k = 0; k < 46; k++) { const x = r() * w, y = r() * h, q = 30 + r() * 120; const s = g.createRadialGradient(x, y, 0, x, y, q); s.addColorStop(0, `rgba(10,6,3,${0.03 + r() * 0.08})`); s.addColorStop(1, 'rgba(10,6,3,0)'); g.fillStyle = s; g.fillRect(x - q, y - q, q * 2, q * 2); }
        });
    },
    // pale, so each timber can be stained its own colour; the grain runs along u
    grain() {
        return this.canvas(512, 256, (g, w, h) => {
            const r = this.rnd(5); g.fillStyle = '#cfcac2'; g.fillRect(0, 0, w, h);
            for (let k = 0; k < 210; k++) { const y = r() * h; g.strokeStyle = `rgba(${r() < 0.7 ? '40,28,18' : '255,246,230'},${0.05 + r() * 0.2})`; g.lineWidth = 0.5 + r() * 2.4; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 14, w * 0.7, y + (r() - 0.5) * 14, w, y); g.stroke(); }
        });
    },
    // the guild's own mark: a blade standing in a ring, with the compass star of its street sign behind
    emblem(g, x, y, s, gold) {
        g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = gold; g.lineCap = 'round';
        g.lineWidth = 0.07; g.beginPath(); g.arc(0, 0, 0.92, 0, 7); g.stroke(); g.lineWidth = 0.025; g.beginPath(); g.arc(0, 0, 0.8, 0, 7); g.stroke();
        for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.beginPath(); g.arc(Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0.035, 0, 7); g.fill(); }
        // the compass star of the sign over the door
        for (let k = 0; k < 8; k++) { const long = k % 2 ? 0.42 : 0.7; g.save(); g.rotate(k * Math.PI / 4); g.globalAlpha *= 0.55; g.beginPath(); g.moveTo(0, -long); g.lineTo(0.09, -0.12); g.lineTo(0, 0); g.closePath(); g.fill(); g.lineWidth = 0.018; g.beginPath(); g.moveTo(0, -long); g.lineTo(-0.09, -0.12); g.lineTo(0, 0); g.stroke(); g.restore(); }
        g.beginPath(); g.moveTo(0, 0.66); g.lineTo(-0.075, 0.5); g.lineTo(-0.06, -0.2); g.lineTo(0.06, -0.2); g.lineTo(0.075, 0.5); g.closePath(); g.fill();
        g.fillRect(-0.24, -0.27, 0.48, 0.07); g.fillRect(-0.03, -0.5, 0.06, 0.25); g.beginPath(); g.arc(0, -0.55, 0.07, 0, 7); g.fill();
        g.restore();
    },
    cloth(w, h, draw) {
        return this.canvas(w, h, (g) => {
            const r = this.rnd(w + h); g.fillStyle = '#6b1a18'; g.fillRect(0, 0, w, h);
            draw(g);
            for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.07})`; g.fillRect(0, y, w, 1); }
            for (let k = 0; k < 24; k++) { const x = r() * w, y = r() * h, q = 20 + r() * 70, s = g.createRadialGradient(x, y, 0, x, y, q); s.addColorStop(0, `rgba(${r() < 0.6 ? '20,8,6' : '200,150,110'},${0.05 + r() * 0.1})`); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(x - q, y - q, q * 2, q * 2); }
        });
    },

    // triangles are gathered by what they are made of, so the whole room is a handful of draws
    bag() { return { pos: [], nor: [], uv: [], col: [] }; },
    put(b, geo, m, hex, uv = null) {
        const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
        const v = new THREE.Vector3(), q = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m), c = new THREE.Color(hex);
        for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i); q.fromBufferAttribute(n, i);
            if (uv) b.uv.push(...uv(v, q)); else b.uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
            v.applyMatrix4(m); q.applyMatrix3(nm).normalize();
            b.pos.push(v.x, v.y, v.z); b.nor.push(q.x, q.y, q.z); b.col.push(c.r, c.g, c.b);
        }
    },
    at4(x, y, z, ry = 0, rx = 0, rz = 0) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)); },
    // a squared timber or block; its picture is laid on in metres, along its length
    box(b, x, y, z, w, h, d, hex, { ry = 0, rx = 0, rz = 0, metres = 1.6, tint = 0.16 } = {}) {
        const size = [w, h, d], long = size.indexOf(Math.max(w, h, d)), off = Math.abs(Math.sin(x * 12.9 + y * 7.7 + z * 37.7)) * 7;
        const c = new THREE.Color(hex).multiplyScalar(1 - tint / 2 + tint * (off % 1));
        this.put(b, new THREE.BoxGeometry(w, h, d), this.at4(x, y, z, ry, rx, rz), c.getHex(), (v, n) => {
            const a = Math.abs(n.x) > 0.5 ? 0 : Math.abs(n.y) > 0.5 ? 1 : 2, two = [0, 1, 2].filter((k) => k !== a), u = two.includes(long) ? long : two[0], o = two.find((k) => k !== u), at = [v.x, v.y, v.z];
            return [at[u] / metres + off, at[o] / metres + off * 0.37];
        });
    },
    // courses stay level and joints line up from block to block
    wall(b, x, y, z, w, h, d, hex) {
        this.put(b, new THREE.BoxGeometry(w, h, d), this.at4(x, y, z), hex, (v, n) => Math.abs(n.y) > 0.5 ? [v.x + x, v.z + z] : Math.abs(n.x) > 0.5 ? [v.z + z, v.y + y] : [v.x + x, v.y + y]);
    },
    mesh(b, material, shadow = true) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
        const m = new THREE.Mesh(g, material); m.castShadow = shadow; m.receiveShadow = shadow; this.room.add(m);
        return m;
    },

    async build() {
        const X = this.HALF_X, Z = this.HALF_Z, W = this.WOOD, D = this.DARK, S = new THREE.Scene(), room = this.room = new THREE.Group();
        S.background = new THREE.Color(0x070605); room.position.set(this.at.x, this.FLOOR, this.at.z); S.add(room);
        this.blocks = []; this.rounds = []; this.spots = []; this.folk = [];
        const wood = this.bag(), stone = this.bag(), plain = this.bag(), glow = this.bag(), floor = this.bag();
        const cyl = (b, x, y, z, r1, r2, h, hex, seg = 10, m = {}) => this.put(b, new THREE.CylinderGeometry(r1, r2, h, seg), this.at4(x, y, z, m.ry, m.rx, m.rz), hex, (v, n) => [v.y / 1.2, Math.atan2(v.x, v.z) * r1 / 1.2]);
        const ball = (b, x, y, z, r, hex, sy = 1) => this.put(b, new THREE.SphereGeometry(r, 8, 6), this.at4(x, y, z).scale(new THREE.Vector3(1, sy, 1)), hex);
        const block = (x, z, w, d) => this.blocks.push([x, z, w, d]);
        const shades = [], shadow = (x, z, w, d) => shades.push([x, z, w, d]);
        const r = this.rnd(4242);

        // ground, and the two walls you can see; the near two are cut to a sill so the room lies open
        this.put(floor, new THREE.PlaneGeometry(X * 2, Z * 2), this.at4(0, 0, 0, 0, -Math.PI / 2), 0xffffff, (v) => [v.x / 4, v.y / 4]);
        const H = 6.2;
        this.wall(stone, 0, 1.2, -Z - 0.35, X * 2 + 1.4, 2.4, 0.7, 0xb9b0a2); this.wall(stone, -X - 0.35, 1.2, 0, 0.7, 2.4, Z * 2, 0xa69d90);
        const plaster = (x, z, w, d) => this.put(plain, new THREE.BoxGeometry(w, H - 2.4, d), this.at4(x, 2.4 + (H - 2.4) / 2, z), this.PLASTER);
        plaster(0, -Z - 0.35, X * 2 + 1.2, 0.5); plaster(-X - 0.35, 0, 0.5, Z * 2);
        for (const y of [2.45, 4.35, H]) { this.box(wood, 0, y, -Z - 0.08, X * 2 + 0.4, 0.3, 0.34, D); this.box(wood, -X - 0.08, y, 0, 0.34, 0.3, Z * 2 + 0.2, D); }
        for (let i = 0; i <= 8; i++) { const x = -X + i * X / 4; this.box(wood, x, (2.4 + H) / 2, -Z - 0.05, 0.3, H - 2.4, 0.36, D); if (i < 8 && i !== 2 && i !== 3) this.box(wood, x + X / 8, 5.28, -Z - 0.09, 0.2, 2.1, 0.2, D, { rz: i % 2 ? 0.72 : -0.72 }); }
        for (let i = 1; i <= 6; i++) this.box(wood, -X - 0.05, (2.4 + H) / 2, -Z + i * Z / 3, 0.36, H - 2.4, 0.3, D);
        this.wall(stone, X + 0.25, 0.2, 0, 0.5, 0.4, Z * 2 + 1, 0xc4bbab);
        for (const [x0, x1] of [[-X, this.DOOR_X - 1.4], [this.DOOR_X + 1.4, X]]) this.wall(stone, (x0 + x1) / 2, 0.2, Z + 0.25, x1 - x0, 0.4, 0.5, 0xc4bbab);
        for (const s of [-1, 1]) { this.box(wood, this.DOOR_X + s * 1.45, 0.55, Z + 0.2, 0.34, 1.1, 0.5, D); }
        this.box(wood, this.DOOR_X, 0.02, Z + 0.25, 2.6, 0.06, 0.6, 0x5b4631);
        // light from the street lies across the sill
        this.put(glow, new THREE.PlaneGeometry(2.5, 0.5), this.at4(this.DOOR_X, 0.06, Z + 0.25, 0, -Math.PI / 2), 0x6f7f9c);

        // the hearth
        const hx = -3.2;
        this.wall(stone, hx - 1.65, 1.5, -Z + 0.45, 0.9, 3, 1.1, 0x9b9184); this.wall(stone, hx + 1.65, 1.5, -Z + 0.45, 0.9, 3, 1.1, 0x9b9184);
        this.wall(stone, hx, 2.55, -Z + 0.45, 2.4, 0.9, 1.1, 0x9b9184); this.wall(stone, hx, 4.6, -Z + 0.2, 2.9, 3.2, 0.8, 0x857c70);
        this.box(wood, hx, 3.08, -Z + 0.55, 4.6, 0.2, 1.4, D); this.wall(stone, hx, 0.07, -Z + 1.35, 4.6, 0.14, 1.5, 0x7d756a);
        this.put(plain, new THREE.BoxGeometry(2.4, 2.1, 0.1), this.at4(hx, 1.05, -Z + 0.02), 0x120c08);
        for (const [x, z, a] of [[-0.45, 0.35, 0.25], [0.4, 0.4, -0.3], [0, 0.55, 0.05]]) cyl(wood, hx + x, 0.3, -Z + z, 0.13, 0.15, 1.3, 0x3a2416, 8, { ry: a, rz: Math.PI / 2 });
        cyl(wood, hx, 0.52, -Z + 0.42, 0.12, 0.13, 1.1, 0x2a180e, 8, { ry: 0.4, rz: Math.PI / 2 });
        for (const s of [-1, 1]) { cyl(plain, hx + s * 0.85, 0.42, -Z + 0.8, 0.04, 0.05, 0.6, this.IRON, 6); ball(plain, hx + s * 0.85, 0.76, -Z + 0.8, 0.07, this.IRON); }
        const coals = this.bag();
        for (let k = 0; k < 26; k++) ball(coals, hx + (r() - 0.5) * 1.5, 0.17, -Z + 0.25 + r() * 0.5, 0.05 + r() * 0.06, [0xff5a14, 0xff8a2a, 0xc22c08][k % 3], 0.6);
        // on the mantel, and over it
        for (const x of [-1.7, 1.6]) { cyl(plain, hx + x, 3.35, -Z + 0.6, 0.05, 0.08, 0.32, this.GOLD, 8); cyl(plain, hx + x, 3.6, -Z + 0.6, 0.04, 0.04, 0.2, 0xd8cba6, 6); ball(glow, hx + x, 3.76, -Z + 0.6, 0.045, 0xffc060, 1.7); }
        cyl(plain, hx + 0.9, 3.36, -Z + 0.6, 0.11, 0.09, 0.34, 0x50594c, 9); cyl(plain, hx - 0.8, 3.3, -Z + 0.65, 0.16, 0.12, 0.22, 0x6b4a2e, 9);
        cyl(plain, hx, 4.55, -Z + 0.68, 0.72, 0.72, 0.1, 0x5a4634, 18, { rx: Math.PI / 2 }); cyl(plain, hx, 4.55, -Z + 0.74, 0.2, 0.26, 0.14, this.IRON, 12, { rx: Math.PI / 2 });
        this.put(plain, new THREE.TorusGeometry(0.72, 0.05, 6, 24), this.at4(hx, 4.55, -Z + 0.72), this.IRON);
        for (const s of [-1, 1]) {
            this.box(plain, hx + s * 0.18, 4.68, -Z + 0.64, 0.09, 2.3, 0.03, 0x8c9096, { rz: s * 0.8 });
            this.box(plain, hx - s * 0.5, 4.02, -Z + 0.66, 0.42, 0.07, 0.08, this.GOLD, { rz: s * 0.8 }); this.box(plain, hx - s * 0.68, 3.85, -Z + 0.66, 0.07, 0.34, 0.07, 0x3b2516, { rz: s * 0.8 });
        }
        block(hx, -Z + 0.6, 4.6, 1.6);
        this.spots.push({ x: hx, z: -Z + 2.3, reach: 1.9, label: 'Rest an hour by the fire', use: () => this.rest() });

        // the contract board
        const bx = 5.2;
        this.box(wood, bx, 2.0, -Z + 0.16, 4.0, 2.1, 0.12, 0x6a5038, { metres: 1.1 });
        for (const [x, y, w, h] of [[0, 3.1, 4.3, 0.16], [0, 0.92, 4.3, 0.16], [-2.1, 2, 0.16, 2.3], [2.1, 2, 0.16, 2.3]]) this.box(wood, bx + x, y, -Z + 0.2, w, h, 0.2, D);
        this.box(wood, bx, 3.42, -Z + 0.22, 1.9, 0.42, 0.1, 0x3c2919);
        for (let k = 0; k < 17; k++) {
            const x = bx - 1.7 + (k % 6) * 0.66 + (r() - 0.5) * 0.18, y = 2.68 - Math.floor(k / 6) * 0.62 + (r() - 0.5) * 0.12, w = 0.36 + r() * 0.18, h = 0.42 + r() * 0.16, a = (r() - 0.5) * 0.22, z = -Z + 0.235 + k * 0.0015;
            this.put(plain, new THREE.PlaneGeometry(w, h), this.at4(x, y, z, 0, 0, a), [0xcdbb92, 0xbfa97c, 0xd6c8a4, 0xb59d70][k % 4]);
            for (let q = 0; q < 4; q++) this.put(plain, new THREE.PlaneGeometry(w * (0.45 + r() * 0.3), 0.02), this.at4(x, y + h * 0.2 - q * 0.075, z + 0.001, 0, 0, a), 0x4b3c28);
            ball(plain, x, y + h * 0.42, z + 0.01, 0.025, k % 3 ? this.RED : this.IRON);
        }
        this.spots.push({ x: bx, z: -Z + 1.3, reach: 2.3, label: 'Read the contract board', use: () => { Companion.progress().board = true; BetaUI.openModal('QUEST_BOARD'); } });

        // the registrar's counter, with the ledgers behind it under the gallery
        const cx = -8.4, cz = -1.2;
        this.box(wood, cx, 0.52, cz, 0.7, 1.04, 5.4, W); this.box(wood, cx + 0.03, 1.08, cz, 1.0, 0.1, 5.8, 0x5f4229);
        for (let k = -2; k <= 2; k++) { this.box(wood, cx + 0.37, 0.52, cz + k * 1.28, 0.06, 0.94, 0.12, D); if (k < 2) this.box(wood, cx + 0.36, 0.55, cz + k * 1.28 + 0.64, 0.03, 0.62, 0.9, 0x8a6643); }
        this.box(wood, cx - 1.1, 0.52, cz + 2.55, 1.6, 1.04, 0.3, W); this.box(wood, cx - 1.1, 1.08, cz + 2.55, 1.7, 0.1, 0.5, 0x5f4229);
        this.box(plain, cx, 1.19, cz - 0.1, 0.62, 0.1, 0.9, 0x4a1d18); for (const s of [-1, 1]) this.box(plain, cx, 1.255, cz - 0.1 + s * 0.2, 0.52, 0.035, 0.38, 0xd9cba6, { rx: s * 0.06 });
        cyl(plain, cx + 0.2, 1.2, cz + 0.75, 0.05, 0.07, 0.12, 0x1d1b22, 8); this.box(plain, cx + 0.2, 1.42, cz + 0.76, 0.015, 0.36, 0.05, 0xe4dcc8, { rx: 0.3 });
        ball(plain, cx + 0.15, 1.17, cz - 1.0, 0.09, this.GOLD, 0.8);
        for (let k = 0; k < 4; k++) this.box(plain, cx - 0.05, 1.16 + k * 0.05, cz + 1.7, 0.34, 0.045, 0.44, [0x5c3a24, 0x32443a, 0x6b2420, 0x7a6136][k], { ry: (r() - 0.5) * 0.5 });
        this.box(plain, cx, 1.3, cz - 2.2, 0.26, 0.4, 0.26, this.IRON); this.box(glow, cx, 1.3, cz - 2.2, 0.28, 0.26, 0.2, 0xffb452); this.box(glow, cx, 1.3, cz - 2.2, 0.2, 0.26, 0.28, 0xffb452); this.box(plain, cx, 1.54, cz - 2.2, 0.3, 0.08, 0.3, this.IRON);
        block(cx, cz, 1.0, 5.8); block(cx - 1.6, cz + 2.55, 2.7, 0.5); block(-X + 0.35, cz - 0.5, 0.8, 9);
        for (let s = 0; s < 3; s++) {
            const z = -5.4 + s * 3; this.box(wood, -X + 0.35, 1.35, z, 0.66, 2.7, 2.7, 0x2f2015);
            for (let y = 0; y < 5; y++) {
                this.box(wood, -X + 0.42, 0.12 + y * 0.56, z, 0.7, 0.06, 2.7, W);
                if (y < 4) for (let q = -1.2; q < 1.2;) {
                    const w = 0.06 + r() * 0.08, h = 0.28 + r() * 0.16;
                    if (r() < 0.14) { for (let c = 0; c < 3; c++) cyl(plain, -X + 0.5, 0.22 + y * 0.56 + (c === 2 ? 0.1 : 0), z + q + 0.06 + (c % 2) * 0.12, 0.055, 0.055, 0.5, 0x927f5a, 7, { rz: Math.PI / 2 }); q += 0.34; continue; }
                    this.box(plain, -X + 0.52, 0.15 + y * 0.56 + h / 2, z + q + w / 2, 0.42, h, w, [0x5c3a24, 0x32443a, 0x6b2420, 0x7a6136, 0x2f3850, 0x4a3b33][Math.floor(r() * 6)]); q += w + 0.012;
                }
            }
        }
        this.spots.push({ x: cx + 1.4, z: cz, reach: 2.4, label: 'Speak to the registrar', use: () => this.talk('hall_registrar') });

        // the gallery over it, for the high ranks, and the roped stair
        const gx = -10.2;
        this.box(wood, (-X + gx) / 2, 3.42, -2, X + gx, 0.16, 16, 0x5a4029); this.box(wood, gx, 3.3, -2, 0.3, 0.36, 16, D);
        for (const z of [-9.6, -4.6, 0.6, 5.8]) { this.box(wood, gx, 1.65, z, 0.32, 3.3, 0.32, D); this.box(wood, gx, 0.12, z, 0.46, 0.24, 0.46, D); this.box(wood, gx, 2.9, z + 0.45, 0.16, 0.95, 0.16, D, { rx: 0.8 }); block(gx, z, 0.4, 0.4); }
        this.box(wood, gx, 4.42, -2, 0.14, 0.12, 16, W); for (let z = -9.8; z < 6; z += 0.42) cyl(wood, gx, 3.95, z, 0.035, 0.05, 0.9, W, 6);
        for (let k = 0; k < 11; k++) { const y = 0.16 + k * 0.31, z = 9.4 - k * 0.32; this.box(wood, -11.6, y, z, 2.4, 0.09, 0.42, W); this.box(wood, -11.6, y - 0.15, z - 0.16, 2.4, 0.26, 0.05, D); }
        for (const x of [-12.8, -10.4]) this.box(wood, x, 1.75, 7.75, 0.12, 0.3, 4.75, D, { rx: 0.77 });
        this.box(wood, -10.4, 0.6, 9.55, 0.18, 1.2, 0.18, D); this.box(wood, -12.8, 0.6, 9.55, 0.18, 1.2, 0.18, D);
        for (let k = 0; k <= 8; k++) ball(plain, -12.7 + k * 0.28, 0.95 - Math.sin(k / 8 * Math.PI) * 0.22, 9.62, 0.055, this.RED);
        block(-11.6, 7.6, 2.8, 4.8);

        // the quartermaster: arms on the wall, stores in the corner
        const qx = 10.6;
        this.box(wood, qx, 1.7, -Z + 0.14, 3.6, 2.2, 0.1, 0x553d28); for (const y of [1.0, 2.2]) this.box(wood, qx, y, -Z + 0.28, 3.6, 0.12, 0.2, D);
        for (let k = 0; k < 6; k++) {
            const x = qx - 1.45 + k * 0.58;
            if (k % 3 === 2) { cyl(wood, x, 1.6, -Z + 0.34, 0.03, 0.03, 2.6, 0x6d4d30, 6); this.put(plain, new THREE.ConeGeometry(0.075, 0.36, 4), this.at4(x, 3.05, -Z + 0.34), 0x9ba0a6); }
            else if (k % 3 === 1) { cyl(wood, x, 1.55, -Z + 0.34, 0.032, 0.036, 1.7, 0x5b3d25, 6); this.box(plain, x + 0.13, 2.26, -Z + 0.34, 0.3, 0.4, 0.05, 0x858a91, { rz: 0.12 }); }
            else { this.box(plain, x, 1.5, -Z + 0.34, 0.075, 1.35, 0.025, 0xa3a8ae); this.box(plain, x, 2.2, -Z + 0.34, 0.34, 0.06, 0.07, this.GOLD); this.box(plain, x, 2.36, -Z + 0.34, 0.05, 0.28, 0.05, 0x3b2516); ball(plain, x, 2.53, -Z + 0.34, 0.05, this.GOLD); }
        }
        this.box(wood, qx, 0.5, -7.1, 3.6, 0.95, 0.8, W); this.box(wood, qx, 1.0, -7.1, 3.9, 0.1, 1.05, 0x5f4229); block(qx, -7.1, 3.9, 1.05);
        for (const s of [-1, 0, 1]) this.box(wood, qx + s * 1.2, 0.5, -6.68, 0.12, 0.9, 0.06, D);
        this.box(plain, qx - 1.1, 1.11, -7.1, 0.9, 0.12, 0.5, 0x5c4a38, { ry: 0.2 }); this.box(plain, qx - 1.05, 1.2, -7.1, 0.7, 0.03, 0.07, 0xa9aeb4, { ry: 0.5 }); this.box(plain, qx + 0.2, 1.12, -7.0, 0.35, 0.14, 0.3, 0x6b2f22);
        for (let k = 0; k < 7; k++) cyl(plain, qx + 1.0 + r() * 0.35, 1.07 + (k % 3) * 0.02, -7.2 + r() * 0.3, 0.045, 0.045, 0.018, this.GOLD, 9);
        this.box(plain, qx + 1.6, 1.25, -7.1, 0.26, 0.4, 0.26, this.IRON); this.box(glow, qx + 1.6, 1.25, -7.1, 0.28, 0.26, 0.2, 0xffb452); this.box(glow, qx + 1.6, 1.25, -7.1, 0.2, 0.26, 0.28, 0xffb452); this.box(plain, qx + 1.6, 1.49, -7.1, 0.3, 0.08, 0.3, this.IRON);
        this.spots.push({ x: qx, z: -5.7, reach: 2.2, label: 'Speak to the quartermaster', use: () => this.talk('hall_quartermaster') });

        // two long tables down the middle, laid
        for (const tz of [-3.0, 2.4]) {
            const tx = -2.4, L = 6.2;
            this.box(wood, tx, 0.84, tz, L, 0.1, 1.15, 0x86623f, { metres: 1.3 }); for (const s of [-1, 1]) { this.box(wood, tx + s * 2.5, 0.42, tz, 0.16, 0.8, 0.8, D); this.box(wood, tx + s * 2.5, 0.06, tz, 0.2, 0.12, 1.1, D); }
            this.box(wood, tx, 0.34, tz, 4.9, 0.14, 0.1, D);
            for (const s of [-1, 1]) { this.box(wood, tx, 0.46, tz + s * 1.05, L - 0.4, 0.08, 0.36, 0x745234); for (const q of [-1, 1]) this.box(wood, tx + q * 2.3, 0.22, tz + s * 1.05, 0.1, 0.42, 0.3, D); }
            block(tx, tz, L, 2.55); shadow(tx, tz, L + 1.2, 3.6);
            for (let k = 0; k < 9; k++) {
                const x = tx - 2.6 + k * 0.65 + (r() - 0.5) * 0.2, s = k % 2 ? 1 : -1, z = tz + s * (0.3 + r() * 0.12), kind = Math.floor(r() * 4);
                if (kind === 0) { cyl(plain, x, 0.905, z, 0.15, 0.12, 0.03, 0x8a7c62, 12); ball(plain, x, 0.95, z, 0.09, 0x8b5a30, 0.6); }
                else if (kind === 1) { cyl(wood, x, 0.98, z, 0.07, 0.06, 0.18, 0x8c6a44, 9); cyl(plain, x, 1.075, z, 0.065, 0.065, 0.02, 0xd9cfae, 9); this.put(plain, new THREE.TorusGeometry(0.05, 0.012, 5, 10), this.at4(x + 0.09, 0.98, z), this.IRON); }
                else if (kind === 2) { cyl(plain, x, 0.93, z, 0.12, 0.07, 0.08, 0x6d5138, 10); cyl(plain, x, 0.965, z, 0.1, 0.1, 0.01, 0x7d3f1f, 10); }
                else { cyl(plain, x, 0.905, z, 0.15, 0.12, 0.03, 0x6f7478, 12); this.box(plain, x + 0.22, 0.9, z, 0.02, 0.01, 0.22, 0xa9aeb4); }
            }
            for (const x of [-1.6, 0.2, 2]) { cyl(plain, tx + x, 0.91, tz, 0.09, 0.11, 0.04, this.IRON, 9); cyl(plain, tx + x, 1.0, tz, 0.035, 0.04, 0.16, 0xe0d4b0, 7); ball(glow, tx + x, 1.12, tz, 0.032, 0xffc868, 1.9); }
            cyl(wood, tx - 0.7, 1.03, tz + 0.05, 0.1, 0.13, 0.3, 0x7a5835, 10);
        }

        // the planning table: the country drawn on hide
        const mx = 9.4, mz = 2.6;
        cyl(wood, mx, 0.86, mz, 1.35, 1.35, 0.1, 0x7a5836, 22); cyl(wood, mx, 0.42, mz, 0.2, 0.3, 0.8, D, 9); cyl(wood, mx, 0.05, mz, 0.7, 0.8, 0.1, D, 12);
        this.rounds.push({ x: mx, z: mz, r: 1.35 }); shadow(mx, mz, 3.8, 3.8);
        for (let k = 0; k < 4; k++) { const a = 0.6 + k * 1.7, x = mx + Math.cos(a) * 1.95, z = mz + Math.sin(a) * 1.95; cyl(wood, x, 0.46, z, 0.24, 0.24, 0.07, 0x745234, 12); for (let q = 0; q < 3; q++) cyl(wood, x + Math.cos(q * 2.1) * 0.15, 0.22, z + Math.sin(q * 2.1) * 0.15, 0.03, 0.035, 0.44, D, 6); this.rounds.push({ x, z, r: 0.2 }); }
        cyl(plain, mx + 0.95, 1.0, mz - 0.5, 0.035, 0.04, 0.18, 0xe0d4b0, 7); ball(glow, mx + 0.95, 1.13, mz - 0.5, 0.034, 0xffc868, 1.9);
        this.spots.push({ x: mx, z: mz, reach: 2.9, label: 'Study the map', use: () => BetaUI.openModal('ATLAS') });
        this.spots.push({ x: this.DOOR_X, z: Z - 0.6, reach: 1.5, label: 'Go out to the city', use: () => this.leave() });

        // an iron ring of candles hangs over the tables, high enough to see under
        this.put(plain, new THREE.TorusGeometry(1.0, 0.045, 6, 28), this.at4(1.6, 5.1, -5.8, 0, Math.PI / 2), this.IRON);
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, x = 1.6 + Math.cos(a), z = -5.8 + Math.sin(a); cyl(plain, x, 5.22, z, 0.035, 0.04, 0.16, 0xe0d4b0, 6); ball(glow, x, 5.35, z, 0.036, 0xffc868, 1.9); if (k % 2) cyl(plain, 1.6 + Math.cos(a) * 0.5, 5.75, -5.8 + Math.sin(a) * 0.5, 0.012, 0.012, 1.6, this.IRON, 4, { rz: Math.cos(a) * 0.68, rx: -Math.sin(a) * 0.68 }); }

        // windows
        const panes = this.bag(), beams = this.bag();
        for (const x of [-7.4, 0.35, 8.1]) {
            this.put(panes, new THREE.PlaneGeometry(1.35, 1.5), this.at4(x, 5.28, -Z - 0.085), 0xffffff); this.box(wood, x, 5.28, -Z - 0.06, 0.07, 1.6, 0.08, D); this.box(wood, x, 5.28, -Z - 0.06, 1.45, 0.07, 0.08, D);
            for (const s of [-1, 1]) this.box(wood, x + s * 0.75, 5.28, -Z - 0.04, 0.14, 1.8, 0.2, D); this.box(wood, x, 4.5, -Z + 0.02, 1.8, 0.12, 0.34, D);
            const q = [[x - 0.65, 5.95, -Z], [x + 0.65, 5.95, -Z], [x + 2.6, 0.05, -Z + 6.4], [x + 0.9, 0.05, -Z + 6.4]];
            for (const [a, b, c] of [[0, 3, 2], [0, 2, 1]]) for (const i of [a, b, c]) { beams.pos.push(...q[i]); beams.nor.push(0, 1, 0); beams.uv.push(i === 0 || i === 3 ? 0 : 1, i < 2 ? 1 : 0); beams.col.push(1, 1, 1); }
        }

        // stores: the street's own barrels, crates and sacks
        for (const [id, size, list] of [['barrels', { width: 1.7 }, [[11.6, 8.2, 0.4], [-6.6, -8.9, 1.2]]], ['crates', { height: 1.5 }, [[11.9, -3.6, 0.2], [9.3, 8.9, 1.4]]], ['sacks', { width: 1.6 }, [[11.9, -1.7, 1.2]]], ['woodpile', { height: 1.1 }, [[-0.1, -9.2, 0]]]]) {
            const piece = await World3D.loadKitMesh(`kit_prop_${id}`, size);
            if (!piece) continue;
            const inst = new THREE.InstancedMesh(piece.geometry, piece.material, list.length), o = new THREE.Object3D();
            list.forEach(([x, z, a], i) => { o.position.set(x, 0, z); o.rotation.y = a; o.updateMatrix(); inst.setMatrixAt(i, o.matrix); this.rounds.push({ x, z, r: 0.72 }); shadow(x, z, 2.4, 2.4); });
            inst.castShadow = inst.receiveShadow = true; room.add(inst);
        }

        // what it is all made of
        const lam = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
        const planks = this.planks(), stoneMap = CapitalRise.stone('wall', 4.5, 0xffffff).map, worn = lam({ side: THREE.DoubleSide });
        Market.weather(worn);
        this.mesh(floor, lam({ map: planks })).castShadow = false; this.mesh(wood, lam({ map: this.grain() })); this.mesh(stone, lam({ map: stoneMap })); this.mesh(plain, worn);
        this.mesh(glow, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), false);
        this.embers = this.mesh(coals, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, toneMapped: false }), false);
        this.panes = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.mesh(panes, this.panes, false);
        const soft = this.canvas(64, 64, (g) => { const a = g.createLinearGradient(0, 0, 64, 0); a.addColorStop(0, '#000'); a.addColorStop(0.3, '#fff'); a.addColorStop(0.7, '#fff'); a.addColorStop(1, '#000'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); const b = g.createLinearGradient(0, 0, 0, 64); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = b; g.fillRect(0, 0, 64, 64); });
        this.beams = new THREE.MeshBasicMaterial({ map: soft, color: 0xffe2b0, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
        this.beamMesh = this.mesh(beams, this.beams, false); this.beamMesh.renderOrder = 4;

        // cloth: the runner from the door to the board, and the colours on the wall
        const gold = '#b8913f', sheet = (w, h, m, tex, flat) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h, flat ? 1 : 8, 1), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide })); p.applyMatrix4(m); p.receiveShadow = true; room.add(p); return p; };
        sheet(2.5, 13, this.at4(this.DOOR_X, 0.018, 2.7, 0, -Math.PI / 2), this.cloth(256, 1330, (g) => {
            g.strokeStyle = gold; g.lineWidth = 6; g.strokeRect(14, 14, 228, 1302); g.lineWidth = 2; g.strokeRect(26, 26, 204, 1278);
            for (let y = 90; y < 1300; y += 58) { if (Math.abs(y - 665) < 130) continue; g.beginPath(); g.moveTo(128, y - 20); g.lineTo(150, y); g.lineTo(128, y + 20); g.lineTo(106, y); g.closePath(); g.stroke(); }
            this.emblem(g, 128, 665, 86, gold);
        }), true);
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.36), new THREE.MeshLambertMaterial({ transparent: true, map: this.canvas(512, 102, (g) => { g.fillStyle = '#d8b56a'; g.font = '600 62px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CONTRACTS', 256, 54); }) })); sign.position.set(bx, 3.42, -Z + 0.275); room.add(sign);
        const flag = this.cloth(256, 512, (g) => { g.strokeStyle = gold; g.lineWidth = 7; g.strokeRect(12, -20, 232, 516); this.emblem(g, 128, 210, 88, gold); for (let x = 0; x < 256; x += 32) { g.fillStyle = gold; g.fillRect(x + 8, 484, 16, 28); } });
        for (const x of [1.95, 8.3]) { const p = sheet(1.2, 2.7, this.at4(x, 2.95, -Z + 0.28), flag); const a = p.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) + Math.sin((a.getX(i) - x) * 9) * 0.05); p.geometry.computeVertexNormals(); }
        const hide = this.canvas(512, 512, (g) => {
            g.clearRect(0, 0, 512, 512); g.fillStyle = '#b79a67'; g.beginPath(); for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 2, q = 225 + Math.sin(k * 2.7) * 9 + Math.sin(k * 1.3) * 12; g.lineTo(256 + Math.cos(a) * q, 256 + Math.sin(a) * q); } g.fill();
            g.strokeStyle = '#4a3017'; g.lineWidth = 3; g.beginPath(); g.arc(256, 268, 34, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(256, 268, 140, 0, 7); g.stroke();
            const r2 = this.rnd(9); for (let k = 0; k < 120; k++) { const a = r2() * 6.28, q = 50 + r2() * 85, x = 256 + Math.cos(a) * q, y = 268 + Math.sin(a) * q; g.beginPath(); g.moveTo(x - 4, y + 4); g.lineTo(x, y - 5); g.lineTo(x + 4, y + 4); g.stroke(); }
            g.lineWidth = 4; for (let k = 0; k < 13; k++) { const x = 110 + k * 24, y = 92 + Math.sin(k) * 14; g.beginPath(); g.moveTo(x - 16, y + 18); g.lineTo(x, y - 16); g.lineTo(x + 16, y + 18); g.stroke(); }
            g.strokeStyle = '#8a1f18'; g.setLineDash([9, 8]); g.beginPath(); g.moveTo(256, 234); g.bezierCurveTo(300, 180, 220, 150, 262, 100); g.stroke(); g.setLineDash([]);
        });
        const map = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshLambertMaterial({ map: hide, transparent: true })); map.rotation.set(-Math.PI / 2, 0, 0.5); map.position.set(mx, 0.918, mz); room.add(map);

        // soft dark where things stand on the boards
        const dark = CinematicLook.contactShade(THREE, 0.5), dim = new THREE.InstancedMesh(dark.geometry, dark.material, shades.length + 6), o = new THREE.Object3D();
        shades.push([cx, cz, 2.4, 8], [hx, -Z + 1.4, 7, 4.4], [qx, -7.1, 5.6, 2.8], [-11.4, -1, 5.4, 17], [bx, -Z + 0.2, 7, 2], [-11.6, 7.6, 4.2, 6.4]);
        shades.forEach(([x, z, w, d], i) => { o.position.set(x, 0.012 + i * 0.0006, z); o.rotation.set(-Math.PI / 2, 0, 0); o.scale.set(w, d, 1); o.updateMatrix(); dim.setMatrixAt(i, o.matrix); });
        dim.renderOrder = 1; room.add(dim);
        this.shade = CinematicLook.contactShade(THREE, 0.6); room.add(this.shade);

        // light: the fire, the candles, the lantern, and a little from outside so nobody sinks into the dark
        S.add(new THREE.HemisphereLight(0x9aa2bc, 0x5a3c28, 1.5));
        const key = this.key = new THREE.DirectionalLight(0xffe6c4, 1); key.position.set(this.at.x + 7, this.FLOOR + 17, this.at.z + 9); key.target.position.set(this.at.x, this.FLOOR, this.at.z); S.add(key, key.target);
        key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 45 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.05;
        const lamp = (color, power, reach, x, y, z) => { const l = new THREE.PointLight(color, power, reach, 1.7); l.position.set(x, y, z); room.add(l); return l; };
        this.fireLight = lamp(0xff7630, 58, 18, hx, 1.7, -Z + 2.1); lamp(0xffb765, 34, 15, 1.2, 4.6, -3.2); lamp(0xffa64e, 14, 8, cx + 0.5, 2.0, cz - 1.6); lamp(0xffb765, 18, 9, mx, 2.6, mz - 0.4); lamp(0xffa64e, 26, 9, qx + 0.6, 2.4, -6.4);

        // flames use the street's own fire; the city's keep their own clocks
        const L = Lighting, kept = [L.halo, L.fire, L.pools], fires = [[-0.48, 0.36], [0.02, 0.5], [0.46, 0.34]].map(([x, y]) => ({ x: hx + x, y: y + 0.1, z: -Z + 0.55 }));
        L.addFlames(room, fires);
        this.halo = L.halo; this.fire = L.fire; L.pools.visible = false; [L.halo, L.fire, L.pools] = kept;
        this.fire.uniforms.size.value.set(0.7, 1.05); this.halo.uniforms.size.value.set(1.5, 1.4);

        this.scene = S;
        this.people = {};
        for (const [id, p] of Object.entries(this.cast())) this.people[id] = { id, ...p };
        this.fill(hx, cx, cz, qx);
    },

    fill(hx, cx, cz, qx) {
        if (typeof Townsfolk === 'undefined' || !Townsfolk.ready) return;
        const add = (id, kind, frame, role, x, z, yaw, o = {}) => {
            const actor = { id: `hall_${id}`, name: kind, role, x, z, isMoving: false }, body = Townsfolk.build(actor, this.folk.length + 2, 'CIVILIAN', frame);
            if (!body) return null;
            body.position.set(x, 0, z); body.rotation.y = yaw; this.room.add(body);
            const shade = this.shade.clone(); shade.position.set(0, 0.03, 0); body.add(shade);
            const ring = { x, z, r: 0.3 }; this.rounds.push(ring);
            const f = { body, actor, x, z, yaw, now: yaw, ring, ...o }; this.folk.push(f);
            if (o.talk) this.spots.push({ x, z, reach: 1.7, label: `Speak to ${this.people[o.talk].name}`, use: () => this.talk(o.talk) });
            return f;
        };
        add('registrar', 'Scribe', 'female', 'CITIZEN', cx - 1.0, cz, Math.PI / 2, { turns: true });
        add('quartermaster', 'Forge', 'male', 'MERCHANT', qx, -8.3, 0, { turns: true });
        add('veteran', 'Keeper', 'male', 'CITIZEN', hx + 2.9, -6.9, -2.5, { turns: true, talk: 'hall_veteran' });
        add('scout', 'Hand', 'male', 'CITIZEN', 7.0, 2.2, 1.4, { turns: true, talk: 'hall_scout' });
        add('guard', 'Sentinel', 'male', 'GUARD', 7.0, 8.9, -2.6, { extra: true });
        const s = add('server', 'Baker', 'female', 'CITIZEN', -5.9, -5.6, 0);
        if (s) this.server = { ...s, i: 0, wait: 0, path: [[-6.4, -5.4], [-6.4, -0.3], [-6.4, 5.2], [-1.5, 5.2], [1.9, 5.0], [2.4, 2.4], [2.4, -5.3], [-1.6, -5.3]], pause: { 1: 3, 3: 4, 6: 2, 7: 3 } };
    }
});
if (typeof window !== 'undefined') window.GuildHall = GuildHall;
