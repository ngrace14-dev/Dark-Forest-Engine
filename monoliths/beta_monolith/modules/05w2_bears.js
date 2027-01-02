// Brown bears, after their real habits. A lone forager with a huge nose: it digs, follows blood and carrion, warns before
// it fights, bluffs, takes other hunters' kills, and will not waste effort: it overheats on a long charge and gives up on
// anyone who stands firm. No bear appears until the game has a model for it (asset id 'mon_brown_bear').
const Bears = {
    MODEL: 'mon_brown_bear', BARRIER: 372, CHARGE: 10.5, BURST: 6, list: [], source: null, loading: null, seeded: false,
    DENS: [[1.3, 560], [3.6, 700]],          // bearing and distance from the Capital

    fetch() {
        if (!this.loading) {
            this.loading = AssetRegistry.resolveAssetSource(this.MODEL).then((found) => new Promise((done) => {
                if (found?.override?.buffer) new GLTFLoader().parse(found.override.buffer.slice(0), '', done, () => done(null));
                else if (found?.url) new GLTFLoader().load(found.url, done, undefined, () => done(null));
                else done(null);
            })).then((gltf) => { this.source = gltf?.scene || this.standIn(); }).catch(() => { this.source = this.standIn(); });
        }
        return this.loading;
    },

    // built in the engine to stand in until there is a model: heavy body, shoulder hump, short round ears, four legs
    standIn() {
        const g = new THREE.Group();
        const fur = new THREE.MeshLambertMaterial({ color: 0x6b4226, emissive: 0x1c0f06 }), dark = new THREE.MeshLambertMaterial({ color: 0x3a2212 });
        const ball = new THREE.SphereGeometry(1, 12, 9), limb = new THREE.CylinderGeometry(0.17, 0.13, 0.75, 8);
        const part = (mat, sx, sy, sz, x, y, z, parent = g) => { const m = new THREE.Mesh(ball, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
        part(fur, 0.55, 0.55, 0.95, 0, 0.98, -0.1);             // barrel
        part(fur, 0.52, 0.5, 0.5, 0, 1.2, 0.38);                // the hump over the shoulders
        part(fur, 0.55, 0.52, 0.45, 0, 0.98, -0.72);            // haunch
        part(fur, 0.33, 0.32, 0.36, 0, 1.18, 0.98);             // head
        part(dark, 0.17, 0.14, 0.25, 0, 1.08, 1.3);             // muzzle
        for (const s of [-1, 1]) { part(dark, 0.1, 0.11, 0.06, s * 0.21, 1.47, 0.92); part(new THREE.MeshBasicMaterial({ color: 0x0a0503 }), 0.04, 0.04, 0.04, s * 0.15, 1.27, 1.28); }
        part(dark, 0.1, 0.09, 0.09, 0, 1.0, -1.15);             // tail
        for (const [x, z] of [[-0.34, 0.5], [0.34, 0.5], [-0.34, -0.7], [0.34, -0.7]]) {
            const hip = new THREE.Group(); hip.name = 'leg'; hip.position.set(x, 0.78, z);
            const shaft = new THREE.Mesh(limb, fur); shaft.position.y = -0.36; shaft.castShadow = true; hip.add(shaft);
            part(dark, 0.17, 0.09, 0.23, 0, -0.72, 0.07, hip);  // paw
            g.add(hip);
        }
        g.userData.standIn = true;
        return g;
    },

    add(x, z) {
        const b = {
            id: `bear${this.list.length}`, name: 'Brown Bear', x, z, home: { x, z }, heading: Math.random() * 6.28, hp: 320, maxHp: 320, isKO: false,
            state: 'forage', t: 0, heat: 0, rest: 0, swipe: 0, rear: 0, speed: 0, carcass: null, rig: null, trail: [], sniffed: 0,
            // short-sighted beside a wolf, with a far better nose
            mind: HuntMind.create('beast', { sight: 16, ear: 1.2, nose: 12, smell: 18, seed: 301 + this.list.length * 53, pressure: null, lessons: null,
                pace: { stalk: 1.6, near: 2.2, far: 3, investigate: 2.6, search: 2.4, chase: this.CHARGE, lure: this.CHARGE } })
        };
        this.list.push(b);
        return b;
    },
    foes() { return this.list.filter((b) => !b.isKO); },

    // something has died: a nose like that finds it
    carrion(x, z) {
        for (const b of this.foes()) {
            if (b.state === 'forage' && Math.hypot(b.x - x, b.z - z) < 140) { b.carcass = { x, z, meal: 40 }; this.to(b, 'claim'); }
        }
    },

    to(b, state) { b.state = state; b.t = 0; },
    say(b, text) { if (Math.hypot(b.x - GameState.x, b.z - GameState.z) < 45) BetaUI.toast(text); },

    mind(b) { return HuntControl.brain(`bear${this.list.indexOf(b)}`, 'The bear'); },
    hurt(b, dmg) {
        this.mind(b).struck(b);
        b.hp = Math.max(0, b.hp - dmg); b.flinch = 0.25; b.mind.hurt(GameState.x, GameState.z);
        if (b.hp <= 0) {
            b.isKO = true;
            this.mind(b).fell();
            GameState.tallies += 25;
            const m = GameState.materials || (GameState.materials = {});
            const pelt = LifeSkills.skin(3), meat = LifeSkills.yield('hunting', 8);
            m.pelt = (m.pelt || 0) + pelt; m.meat = (m.meat || 0) + meat;
            LifeSkills.train('hunting', 4, 2);
            Chronicle.note('slain', { name: b.name });
            BetaUI.toast(`The bear goes down. +${pelt} pelt, +${meat} meat.`);
        } else if (b.state !== 'charge' && b.state !== 'maul') { b.bluffed = true; b.heat = 0; this.to(b, 'charge'); }
    },
    strike(x, z, heading, dmg) {
        const b = this.foes().find((e) => Hitbox.can(e, 'bear', heading));
        if (!b) return null;
        this.hurt(b, dmg);
        World3D?.triggerImpactVfx?.({ x: b.x, y: 1.2, z: b.z }, dmg);
        return b;
    },
    maul(b) {
        const mind = this.mind(b), plan = b.plan;
        if (typeof AutoDodge !== 'undefined' && AutoDodge.try(b)) return mind.landed(plan, 'dodge');
        // too heavy to turn aside: a raised guard only takes some of it, and less once it has the measure of yours
        const guard = World3D?.playerKinematics?.state?.guardHold, dmg = guard ? (plan === 'break' ? 18 : 11) : 24;
        Vitals.hurt(dmg, false, b.name);
        World3D?.playerKinematics?.damageLimb?.(Math.random() < 0.5 ? 'L_ARM' : 'R_ARM', dmg);
        World3D?.triggerImpactVfx?.({ x: GameState.x, y: 1.1, z: GameState.z }, dmg);
        mind.landed(plan, guard && plan !== 'break' ? 'guard' : 'hit');
    },
    // wolves give up ground and carcass to it, unless there are enough of them to stand
    shoulderIn(b) {
        for (const pack of Wolves.packs) {
            const alive = pack.wolves.filter((w) => !w.isKO);
            if (alive.length && alive.length < 4 && alive.some((w) => Math.hypot(w.x - b.x, w.z - b.z) < 14)) {
                if (pack.state !== 'flee') { pack.state = 'flee'; pack.t = 6; pack.sated = 20; this.say(b, 'The wolves give ground to the bear.'); }
            }
        }
    },

    think(b, dt) {
        const px = GameState.x, pz = GameState.z, d = Math.hypot(px - b.x, pz - b.z) || 1;
        const sheltered = Math.hypot(px, pz) < this.BARRIER - 8 || GameState.down || GameState.dead;
        const me = HuntMind.playerTarget();
        b.t += dt; b.swipe -= dt; b.rest = Math.max(0, b.rest - dt); b.flinch = Math.max(0, (b.flinch || 0) - dt);
        const last = b.lastD ?? d, closing = (last - d) / Math.max(dt, 1e-3);
        const fleeing = closing < -3 && closing > -40;
        b.lastD = d;
        Hunters.sniff(b, b.x, b.z, 30);
        if (HuntMind.nerve(b, b.hp, b.maxHp, dt, d, 0.4)) {
            if (b.state !== 'retreat') { this.to(b, 'retreat'); this.say(b, 'Hurt, the bear crashes away through the brush.'); }
            const step = d > 45 ? 0 : 6 * dt, hx = (b.x - px) / d, hz = (b.z - pz) / d;
            b.x += hx * step; b.z += hz * step; b.speed = step ? 6 : 0; b.heading = Math.atan2(hx, hz); b.rear = 0; b.digging = false;
            Hunters.shove(b);
            const out2 = Math.hypot(b.x, b.z); if (out2 < this.BARRIER) { b.x *= this.BARRIER / out2; b.z *= this.BARRIER / out2; }
            return;
        }
        if (b.state === 'retreat') { b.rest = 20; this.to(b, 'forage'); }
        const learned = this.mind(b);
        learned.think(b, dt, b.state === 'charge' || b.state === 'maul');
        if (!sheltered) HuntDirector.report(`bear${this.list.indexOf(b)}`, d, ['warn', 'bluff', 'charge', 'maul'].includes(b.state), HuntDirector.drive(b, 'bear', b.hp / b.maxHp));
        const out = b.mind.step(dt, b, {
            targets: sheltered ? [] : [me], trail: b.trail, memo: Hunters.memo, cell: 3, wind: Hunters.wind(), sounds: Hunters.sounds,
            blocked: (ax, az, bx, bz) => Hunters.walk(ax, az, bx, bz), sight: (ax, az, bx, bz) => Hunters.see(ax, az, bx, bz)
        });
        const noticed = !sheltered && b.mind.aware >= 0.55;
        // gone from sight and smell: it cannot charge what it cannot find
        if (HuntHide.in && b.mind.aware < 0.55 && ['warn', 'bluff', 'charge', 'maul'].includes(b.state)) { b.rest = 15; this.to(b, 'leave'); }
        let tx = b.x, tz = b.z, pace = 0, face = null;
        const need = HuntNeeds.tick(b, 'bear', dt);
        const plan = b.state === 'forage' ? HuntNeeds.plan(b, 'bear', b, b.home, dt) : null;
        if (plan?.state === 'sleep' && HuntNeeds.wakes(d)) b.woken = 30;
        b.woken = Math.max(0, (b.woken || 0) - dt);
        b.dozing = plan?.state === 'sleep' && plan.there && !b.woken;
        if (b.dozing) { b.speed = 0; b.rear = 0; b.digging = false; return; }
        if (GameState.down && d < 4) HuntNeeds.fed(b);
        if (b.state === 'charge' && HuntNeeds.strays(b, 'bear', b, b.home)) { b.rest = 25; this.to(b, 'leave'); this.say(b, 'The bear will not follow you off its own ground.'); }
        const go = (x, z, speed) => { tx = x; tz = z; pace = speed; };
        if (sheltered && ['warn', 'bluff', 'charge', 'maul'].includes(b.state)) this.to(b, 'forage');

        if (b.state === 'forage' || b.state === 'claim') {
            if (noticed && d < (b.state === 'claim' && b.carcass && b.t > 2 ? 16 : learned.wary() ? 18 : need.hunger < 0.2 ? 8 : 13) && !b.rest && HuntDirector.allowed(`bear${this.list.indexOf(b)}`, d, false, HuntDirector.drive(b, 'bear', b.hp / b.maxHp))) { this.to(b, 'warn'); this.say(b, 'A bear rears up and huffs. Back away slowly.'); }
            else if (b.state === 'claim') {
                const c = b.carcass, cd = Math.hypot(c.x - b.x, c.z - b.z);
                if (cd > 2) go(c.x, c.z, 3.5);
                else if ((c.meal -= dt) <= 0) { b.carcass = null; this.to(b, 'forage'); }
                this.shoulderIn(b);
            } else if (plan) {
                if (!plan.there) go(plan.x, plan.z, 1.8);
            } else if (out.mode === 'trail' || out.mode === 'investigate' || out.mode === 'search') {
                if (out.speed > 0) go(out.x, out.z, out.speed); else face = out.face;
            } else {
                // nose down from one patch to the next, then dig
                if (!b.patch || b.t > b.patch.until) {
                    const a = Math.random() * 6.28, r = 6 + Math.random() * 20;
                    b.patch = { x: b.home.x + Math.cos(a) * r, z: b.home.z + Math.sin(a) * r, until: b.t + 16 };
                }
                if (Math.hypot(b.patch.x - b.x, b.patch.z - b.z) > 1.5) go(b.patch.x, b.patch.z, 1.3);
            }
            b.digging = b.state === 'forage' && !pace && out.speed === 0;
        } else if (b.state === 'warn') {
            face = Math.atan2(px - b.x, pz - b.z);
            if (fleeing && d < 25) { b.heat = 0; this.to(b, 'charge'); this.say(b, 'You ran. It is coming.'); }
            else if (d < 7) { b.heat = 0; this.to(b, b.bluffed ? 'charge' : 'bluff'); }
            // given room, it goes back to its business
            else if (d > 20 || (b.t > 5 && closing <= 0.3)) { b.rest = 12; this.to(b, b.carcass ? 'claim' : 'forage'); this.say(b, 'The bear drops to all fours and turns away.'); }
        } else if (b.state === 'bluff') {
            // a false charge: it pulls up short to see what you will do
            face = Math.atan2(px - b.x, pz - b.z); b.bluffed = true;
            if (d > 3.2 && b.t < 2) go(px, pz, this.CHARGE);
            else if (fleeing) { b.heat = 0; this.to(b, 'charge'); }
            else if (b.t > 2.2) {
                if (d < 2.1) this.to(b, 'maul');
                else { b.rest = 20; this.to(b, 'leave'); this.say(b, 'You held your ground. The bear breaks off.'); }
            }
        } else if (b.state === 'charge') {
            b.heat += dt;
            if (b.heat > this.BURST) { b.rest = 25; this.to(b, 'leave'); this.say(b, 'Blowing hard, the bear gives up the chase.'); }
            else if (d < 2.1) this.to(b, 'maul');
            else {
                const way = learned.steer(b, px, pz);
                if (way) go(way.x, way.z, this.CHARGE * way.mul);
                else go(out.mode === 'chase' && out.speed > 0 ? out.x : px, out.mode === 'chase' && out.speed > 0 ? out.z : pz, this.CHARGE);
            }
        } else if (b.state === 'maul') {
            face = Math.atan2(px - b.x, pz - b.z);
            // it closes until a paw can reach
            if (d > 1.9 && d <= 2.9) go(px, pz, 2.5);
            if (d > 2.9) { this.to(b, 'charge'); }
            else if (b.swipe <= 0 && (b.cocked || d < 2.3)) {
                // once it knows you slip aside, it rears and hangs there before it comes down
                if (b.plan === 'feint' && !b.cocked) { b.cocked = true; b.swipe = 0.8; learned.tell('feint'); }
                else { if (b.plan === 'break') learned.tell('break'); b.cocked = false; b.swipe = 2.4; this.maul(b); }
            }
        } else if (b.state === 'leave') {
            go(b.x - (px - b.x) / d * 10, b.z - (pz - b.z) / d * 10, b.t < 2 ? 1.5 : 3);
            if (b.t > 8 || d > 35) { b.mind.aware = 0; this.to(b, 'forage'); }
        }

        const gx = tx - b.x, gz = tz - b.z, g = Math.hypot(gx, gz);
        b.speed += ((g > 0.05 ? pace : 0) - b.speed) * (1 - Math.exp(-6 * dt));
        if (g > 0.05 && pace) { b.x += gx / g * Math.min(g, b.speed * dt); b.z += gz / g * Math.min(g, b.speed * dt); face = face ?? Math.atan2(gx, gz); }
        if (face !== null) b.heading += Math.atan2(Math.sin(face - b.heading), Math.cos(face - b.heading)) * (1 - Math.exp(-7 * dt));
        b.rear += ((b.state === 'warn' || (b.cocked && b.state === 'maul') ? 1 : 0) - b.rear) * (1 - Math.exp(-6 * dt));
        Hunters.shove(b);
        const r = Math.hypot(b.x, b.z);
        if (r < this.BARRIER) { b.x *= this.BARRIER / r; b.z *= this.BARRIER / r; }
    },

    // the model is taken as it comes (head toward +z), stood on the ground; it rears, lopes and falls as one piece
    pose(b) {
        if (!b.rig) {
            const root = new THREE.Group(), body = this.source.clone(true), box = new THREE.Box3().setFromObject(body), k = (this.source.userData.standIn ? 1.75 : 1.9) / (box.max.y - box.min.y || 1);
            body.scale.multiplyScalar(k); body.position.y = -box.min.y * k;
            const hinge = new THREE.Group(); hinge.add(body); root.add(hinge); root.userData.creature = true; World3D.scene.add(root);
            const legs = []; body.traverse((n) => { if (n.name === 'leg') legs.push(n); });
            b.rig = { root, hinge, legs };
        }
        const { root, hinge } = b.rig, t = performance.now() / 1000;
        root.position.set(b.x, Math.max(0, World3D.sampleGroundHeight?.(b.x, b.z) || 0), b.z);
        root.rotation.y = b.heading;
        b.rig.legs.forEach((leg, i) => { leg.rotation.x = b.speed > 0.2 && !b.isKO ? Math.sin(t * (3 + b.speed) * 2 + (i === 0 || i === 3 ? 0 : Math.PI)) * Math.min(0.7, b.speed * 0.12) : 0; });
        hinge.rotation.x = -b.rear * 0.9 + (b.digging ? 0.18 + Math.sin(t * 7) * 0.05 : 0);
        // a weight like that sinks, then rolls
        const roll = b.isKO ? Math.pow(b.down ?? 1, 2.4) : 0, rock = b.isKO ? null : Reactions.rock(b);
        hinge.rotation.z = b.isKO ? 1.4 * roll * (b.flank || 1) : b.dozing ? 0.5 : -(rock?.left || 0) * 0.9;
        if (rock) hinge.rotation.x += rock.nose * 0.6;
        root.position.y -= b.dozing ? 0.45 : 0;
        hinge.position.y = b.isKO ? 0.3 * roll - 0.25 * Math.sin(Math.PI * Math.min(1, b.down ?? 1)) : Math.abs(Math.sin(t * (3 + b.speed))) * Math.min(0.18, b.speed * 0.02);
    },

    step(dt) {
        if ((typeof Opening !== 'undefined' && Opening.active) || Coop.guest()) return;
        this.fetch();
        if (!this.source) return;                       // no model, no bears
        if (!this.seeded) { this.seeded = true; for (const [a, r] of this.DENS) this.add(Math.sin(a) * r, Math.cos(a) * r); }
        for (const b of this.list) {
            if (Math.hypot(b.x - GameState.x, b.z - GameState.z) > 220) continue;
            if (b.stun > 0) { b.stun -= dt; b.speed = 0; } else if (!b.isKO) this.think(b, dt);
            b.down = b.isKO ? Math.min(1, (b.down ?? 0) + dt * 0.8 * Math.min(1.6, b.dropRate || 1)) : 0;
            if (World3D?.scene) this.pose(b);
        }
    }
};
if (typeof window !== 'undefined') window.Bears = Bears;
