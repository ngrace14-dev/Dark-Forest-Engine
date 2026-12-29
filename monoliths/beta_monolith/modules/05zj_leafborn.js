// The Leafborn: a thing of the deep woods. Wild ones stand rooted until someone comes near, then walk them down,
// strike, and break into a flock to slam.
// The player's version wears crow feathers and is one of the Crow's late gifts: once a Legend, [9] (or the Crow button)
// takes the Crow's Mantle for a short while.
// every Leafborn, everywhere, is one mind (05u7)
const LeafHive = HuntControl.brain('leafborn', 'The leaf hive', false);
const Leafborn = {
    // like ball lightning: seldom, and anywhere at all beyond the barrier. About once in a quarter hour out of doors, then
    // not again for a while
    EVERY: 10, CHANCE: 1 / 90, QUIET: 600, PAIR: 0.25, next: 10, seq: 0,
    HP: 320, LEGEND: 120, FORM_SECS: 15, REST_SECS: 45, 
    wilds: [], spares: [], piles: [], form: null, left: 0, rest: 0, swung: 0, burstAt: -1, el: null, button: null,

    state() { return GameState.leafborn || (GameState.leafborn = { earned: false }); },
    // the Crow gives this only to a Legend; the same measure of story the game already uses for its late stage
    legend() { const s = this.state(); if (!s.earned && (GameState.storyDensity || 0) >= this.LEGEND) { s.earned = true; BetaUI.toast('The Crow has judged you a Legend. Its Mantle is yours: press 9.'); } return s.earned; },
    rig(crow = false) {
        const r = createHuntsmanSwarmController(THREE, { scene: World3D.scene, surfaceMode: 'smoke_fire', palette: 'ember', visible: false, name: crow ? 'crow_mantle' : 'leafborn', plume: crow ? 'crow' : null });
        r.setSurfaceMode('leaves'); r.applyPalette(crow ? 'raven' : 'autumn');
        return r;
    },
    ground(x, z) { return Math.max(0, World3D.sampleGroundHeight?.(x, z) || 0); },

    // living wild ones near enough to be fought
    foes() { return this.wilds.filter((w) => !w.isKO); },
    // the nearest one still standing
    get wild() { const d = (w) => Math.hypot(w.x - GameState.x, w.z - GameState.z) + (w.isKO ? 1e6 : 0); return this.wilds.length ? this.wilds.reduce((a, b) => d(b) < d(a) ? b : a) : null; },
    strike(x, z, heading, dmg) {
        const w = this.foes().find((e) => Math.hypot(e.x - x, e.z - z) < 3.4 && Math.cos(Math.atan2(e.x - x, e.z - z) - heading) > 0.2);
        if (!w) return null;
        this.hurt(w, dmg);
        return w;
    },
    hurt(w, dmg) {
        if (w.isKO) return;
        if (w.disguised) { LeafHive.outcome(w.shape.form, -1, 'shapes'); LeafMimic.reveal(w, 'You strike it, and it bursts into leaves.'); }
        LeafHive.struck({ x: w.x, z: w.z, plan: w.act?.plan });
        w.hp = Math.max(0, w.hp - dmg); w.angry = true;
        World3D?.triggerImpactVfx?.({ x: w.x, y: 1.2, z: w.z }, dmg);
        if (w.hp <= 0) this.fall(w);
    },
    fall(w) {
        LeafMimic.drop(w);
        w.isKO = true; w.act = null; w.gone = 1.6;
        this.hide(w.ctrl);
        this.heap(w);
        LeafHive.fell();
        this.state().felled = (this.state().felled || 0) + 1;
        GameState.tallies += 40;
        Chronicle.note('slain', { name: w.name });
        BetaUI.toast('The Leafborn falls into a pile of leaves. +40 tallies.');
    },

    hide(ctrl) { ctrl.setVisible(false); ctrl.rig.mapleVfx?.clear?.(); },
    // what is left of one: its leaves come down where it stood, and lie there
    heap(w) {
        LeafMimic.materials();
        const N = 260, geo = LeafMimic.leaf.geo, tones = LeafMimic.leaf.mats;
        const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), N);
        const r = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233 + w.x) * 43758.5453; return v - Math.floor(v); };
        const y = this.ground(w.x, w.z), leaves = Array.from({ length: N }, (_, i) => {
            mesh.setColorAt(i, tones[i % tones.length].color);
            const a = r(i, 1) * 6.283, out = Math.sqrt(r(i, 2)), from = r(i, 3) * 6.283;
            return { x0: Math.cos(from) * r(i, 4) * 0.6, y0: 0.2 + r(i, 5) * 2.3, z0: Math.sin(from) * r(i, 4) * 0.6,
                x1: Math.cos(a) * out * 1.25, y1: 0.03 + (1 - out * out) * 0.42 * r(i, 6), z1: Math.sin(a) * out * 1.25,
                late: r(i, 7) * 0.5, spin: r(i, 8) * 6.283, tilt: (r(i, 9) - 0.5) * 1.1, size: 1.3 + r(i, 10) * 0.9 };
        });
        mesh.position.set(w.x, y, w.z); mesh.frustumCulled = false;
        mesh.userData.creature = true; World3D.scene.add(mesh);
        this.piles.push({ mesh, leaves, t: 0 });
        this.settle(this.piles[this.piles.length - 1], 0);
        while (this.piles.length > 6) this.sweep(this.piles[0]);
    },
    settle(p, dt) {
        if (p.done) return;
        p.t += dt;
        const o = new THREE.Object3D();
        p.leaves.forEach((l, i) => {
            const k = Math.min(1, Math.max(0, (p.t - l.late) / 1.3)), fall = k * k, sway = Math.sin(k * 9 + l.spin) * 0.18 * (1 - k);
            o.position.set(l.x0 + (l.x1 - l.x0) * k + sway, l.y0 + (l.y1 - l.y0) * fall, l.z0 + (l.z1 - l.z0) * k);
            o.rotation.set(-Math.PI / 2 + l.tilt + (1 - k) * 4, (1 - k) * l.spin, l.spin);
            o.scale.setScalar(l.size); o.updateMatrix(); p.mesh.setMatrixAt(i, o.matrix);
        });
        p.mesh.instanceMatrix.needsUpdate = true;
        p.done = p.t > 1.9;
    },
    sweep(p) { World3D.scene.remove(p.mesh); p.mesh.material.dispose(); p.mesh.dispose?.(); this.piles.splice(this.piles.indexOf(p), 1); },

    // what the player's own blows are worth while Leafborn
    power() { return this.left > 0 ? 1.35 : 1; },

    // The crow-feather sword: loose feathers turning about an unseen blade, which draw in and turn solid only for a swing.
    featherSword(hand) {
        const sword = new THREE.Group();
        sword.position.set(0, -0.05, 0.02); sword.rotation.set(2.3, 0.8, 0);     // out of the fist, point forward, flat half turned to view
        const outline = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return s; };
        // a long blade with feather barbs raked back down both edges
        const left = [[-0.03, 0.08]], right = [];
        for (let i = 0; i < 7; i++) {
            const y = 0.2 + i * 0.13, w = 0.085 - i * 0.008;
            left.push([-w, y - 0.04], [-0.028, y + 0.06]);
            right.unshift([0.028, y + 0.08], [w * 0.8, y - 0.01]);
        }
        const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(outline([...left, [0.004, 1.22], ...right, [0.03, 0.08]]), { depth: 0.012, bevelEnabled: false }),
            new THREE.MeshStandardMaterial({ color: 0x0b0c14, emissive: 0x141838, metalness: 0.55, roughness: 0.3, transparent: true, opacity: 0, side: THREE.DoubleSide }));
        const edge = new THREE.LineSegments(new THREE.EdgesGeometry(blade.geometry, 30), new THREE.LineBasicMaterial({ color: 0x9d97ff, transparent: true, opacity: 0, depthWrite: false }));
        blade.add(edge);
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0x0a0a10, roughness: 0.6 }));
        const quill = new THREE.Shape(); quill.moveTo(0, -0.09); quill.quadraticCurveTo(-0.045, 0, 0, 0.13); quill.quadraticCurveTo(0.045, 0, 0, -0.09);
        const plume = new THREE.ShapeGeometry(quill, 5);
        const skin = new THREE.MeshStandardMaterial({ color: 0x12131f, emissive: 0x191d44, metalness: 0.4, roughness: 0.4, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
        const loose = Array.from({ length: 34 }, (_, i) => {
            const m = new THREE.Mesh(plume, skin), r = (k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
            sword.add(m);
            return { m, along: 0.12 + (i / 34) * 1.05, ang: r(1) * 6.283, out: 0.07 + r(2) * 0.17, turn: r(3) * 6.283, rate: 0.8 + r(4) * 1.6 };
        });
        blade.scale.x = 1.8;
        sword.add(blade, grip);
        hand.add(sword);
        return { sword, blade, edge, skin, loose, solid: 0, t: 0 };
    },
    temper(dt) {
        const S = this.blade || (this.blade = this.featherSword(this.form.rig.bones.rHand));
        S.t += dt;
        const want = this.swung > 0 && this.swung < 0.78 ? 1 : 0;       // solid through the cut, loose again on the follow-through
        S.solid += (want - S.solid) * Math.min(1, dt * (want ? 26 : 7));        // snaps together, comes apart slower
        const k = S.solid;
        S.blade.material.opacity = k; S.blade.visible = k > 0.02; S.edge.material.opacity = k * 0.9;
        S.skin.opacity = 0.85 - k * 0.45;
        S.loose.forEach((f, i) => {
            const a = f.ang + S.t * f.rate, drift = (1 - k) * f.out, side = i % 2 ? 1 : -1;
            f.m.position.set(Math.cos(a) * drift + side * 0.065 * k, f.along + Math.sin(S.t * 1.7 + f.turn) * 0.05 * (1 - k), Math.sin(a) * drift);
            // loose they tumble; gathered they lie along the edges, points toward the tip
            f.m.rotation.set((1 - k) * (f.turn + S.t * f.rate), (1 - k) * a, (1 - k) * f.turn * 2 - side * 0.45 * k);
            f.m.scale.setScalar(0.65 + 0.35 * k);
        });
    },

    // `secs` is given by the Crow's full union, which opens the Mantle by array rather than by legend
    change(secs) {
        if (this.left > 0 || GameState.down || GameState.dead || (secs === undefined && (!this.legend() || this.rest > 0))) return false;
        if (!this.form) this.form = this.rig(true);
        this.left = secs || this.FORM_SECS;
        this.form.setVisible(true);
        this.form.triggerSlam(2.05);
        this.burstAt = 1.0;                 // the flock lands a second after it lifts
        BetaUI.toast('Black feathers close over you.');
        return true;
    },
    revert() {
        this.left = 0; this.rest = this.REST_SECS;
        this.form?.setVisible(false);
        this.body(true);
    },
    body(show) {
        const t = World3D?.playerKinematics?.state?.glbTarget;
        for (const o of [t?.root, t?.model]) if (o) o.visible = show;
        // the weapon hangs from its own roots, which the game shows as it likes; hide what is inside them instead
        const rig = World3D?.playerKinematics?.rig;
        for (const root of [rig?.oneHandWeaponRoot, rig?.twoHandWeaponRoot, rig?.offHandRoot]) for (const c of root?.children || []) {
            if (!show) { if (c.userData.wasShown === undefined) c.userData.wasShown = c.visible; c.visible = false; }
            else if (c.userData.wasShown !== undefined) { c.visible = c.userData.wasShown; delete c.userData.wasShown; }
        }
    },
    burst() {
        for (const f of Runecraft.foes(GameState.x, GameState.z, 4.8)) Runecraft.harm(f, 45);
    },

    wake(den) {
        const ctrl = this.spares.pop() || this.rig();
        ctrl.setVisible(true);
        const w = { name: 'Leafborn', den: den.id, home: den, x: den.x, z: den.z, hp: this.HP, maxHp: this.HP, heading: 0, isKO: false, ctrl, speed: 0, rest: 1.5, slam: 6, act: null, angry: false, leaf: true,
            temper: 0.15 + Math.random() * 0.35, plan: 'plain', think: 0 };
        this.wilds.push(w);
        return w;
    },
    manifest(px, pz, count = Math.random() < this.PAIR ? 2 : 1) {
        this.next = this.QUIET;
        const behind = (GameState.heading || 0) + Math.PI + (Math.random() - 0.5) * 3;
        const made = [];
        for (let i = 0; i < count; i++) {
            const a = behind + i * 0.7, r = 35 + Math.random() * 25;
            let x = px + Math.sin(a) * r, z = pz + Math.cos(a) * r;
            const out = Math.hypot(x, z), edge = Wolves.BARRIER + 15;
            if (out < edge) { x *= edge / out; z *= edge / out; }
            made.push(this.wake({ id: `born${++this.seq}`, x, z }));
        }
        return made;
    },
    // put one away (all of them, if none is named)
    sleep(w) {
        if (!w) { for (const o of [...this.wilds]) this.sleep(o); return; }
        LeafMimic.drop(w);
        this.hide(w.ctrl);
        this.spares.push(w.ctrl);
        this.wilds.splice(this.wilds.indexOf(w), 1);
    },
    land(w, a, px, pz) {
        if (GameState.down || GameState.dead) return;
        if (Math.hypot(px - w.x, pz - w.z) > a.reach || (typeof AutoDodge !== 'undefined' && AutoDodge.try(w))) return LeafHive.landed(a.plan, 'dodge');
        let dmg = a.dmg;
        if (World3D?.playerKinematics?.state?.guardHold) {
            if (!a.breaks) { World3D.triggerParryFeedback?.('normal'); return LeafHive.landed(a.plan, 'guard'); }
            LeafHive.observe('guard');
            dmg = Math.round(dmg * HuntControl.BREAKS);
            BetaUI.toast('The blow comes through your guard.');
        }
        Vitals.hurt(dmg, false, w.name);
        LeafHive.landed(a.plan, 'hit');
        // whoever it kills, it can wear
        if (GameState.down || GameState.dead) LeafMimic.learn('traveller');
    },
    // one strikes at a time, so two of them cannot simply bury you
    free(w) { return !this.wilds.some((o) => o !== w && o.act); },
    think(w, dt, px, pz) {
        const d = Math.hypot(px - w.x, pz - w.z), sheltered = Math.hypot(px, pz) < Wolves.BARRIER - 8 || GameState.down || GameState.dead;
        if (!w.angry && d < (LeafMimic.TESTING || Object.keys(LeafMimic.known()).length ? 6 : 16) && !sheltered && HuntDirector.allowed('leafborn', d, false, HuntDirector.drive(w, 'leafborn', w.hp / w.maxHp))) { w.angry = true; BetaUI.toast('The leaves stand up.'); }
        if (w.angry && (sheltered || d > 45 || Math.hypot(w.x - w.home.x, w.z - w.home.z) > HuntNeeds.KINDS.leafborn.range)) w.angry = false;
        w.rest -= dt; w.slam -= dt;
        const drive = HuntDirector.drive(w, 'leafborn', w.hp / w.maxHp);
        if (w.angry && d > 7 && w.hp === w.maxHp && (HuntDirector.relief > 0 || HuntDirector.mood(drive) === 'back')) w.angry = false;
        if (!sheltered) HuntDirector.report('leafborn', d, w.angry, drive);
        // every few seconds each one makes up its own mind, from what they all know
        LeafHive.think(w, dt, w.angry && !w.act);
        let goal = null, fast = 0;
        if (w.act) {
            const a = w.act;
            a.t += dt;
            if (!a.done && a.t >= a.hitAt) { a.done = true; this.land(w, a, px, pz); }
            if (a.t >= a.end) { w.act = null; w.rest = 1.6; }
        } else if (w.angry) {
            if (d < 4.5 && (w.slam <= 0 || (w.plan === 'break' && w.rest <= 0)) && this.free(w)) {
                const breaks = w.plan === 'break';
                w.slam = 9; w.ctrl.triggerSlam(2.05); w.act = { kind: 'slam', t: 0, hitAt: 1.05, end: 2.1, dmg: 20, reach: 4, breaks, plan: breaks ? 'break' : null };
                if (breaks) { LeafHive.tell('break'); w.plan = 'plain'; }
            } else if (d < 2.1) {
                if (w.rest <= 0 && this.free(w)) {
                    const feint = w.plan === 'feint';
                    w.act = { kind: 'swipe', t: 0, hitAt: feint ? 1.05 : 0.55, end: feint ? 1.4 : 0.9, dmg: 14, reach: 2.5, feint, plan: w.plan === 'plain' ? null : w.plan };
                    if (feint) LeafHive.tell('feint');
                    w.plan = 'plain';
                }
            } else {
                const way = LeafHive.steer(w, px, pz);
                goal = way || { x: px, z: pz };
                if (way) fast = 2.7 * way.mul * (w.plan === 'surge' ? 1.6 : 1);
            }
        } else if (Math.hypot(w.home.x - w.x, w.home.z - w.z) > 1.5) goal = w.home;
        const want = goal ? fast || (w.angry ? 2.7 : 1.4) : 0;
        w.speed += (want - w.speed) * Math.min(1, dt * 5);
        const to = goal || (w.angry ? { x: px, z: pz } : null);
        if (to) {
            const face = Math.atan2(to.x - w.x, to.z - w.z);
            w.heading += Math.atan2(Math.sin(face - w.heading), Math.cos(face - w.heading)) * Math.min(1, 7 * dt);
        }
        if (goal) { w.x += Math.sin(w.heading) * w.speed * dt; w.z += Math.cos(w.heading) * w.speed * dt; }
        const r = Math.hypot(w.x, w.z);
        if (r < Wolves.BARRIER) { w.x *= Wolves.BARRIER / r; w.z *= Wolves.BARRIER / r; }
    },

    // how far through its blow an arm is; a feint hangs half drawn before it comes
    swing(a) {
        if (a?.kind !== 'swipe') return 0;
        if (!a.feint) return Math.min(1, a.t / a.end);
        return a.t < 0.8 ? Math.min(0.3, a.t * 0.8) : Math.min(1, 0.3 + (a.t - 0.8) / 0.6 * 0.7);
    },
    live(w, dt, px, pz) {
        // left alone, it goes about in a borrowed shape, and takes one again once it has lost you
        if (!w.isKO && !w.routed && !w.disguised && !w.angry && !w.act && (w.hp === w.maxHp || !LeafMimic.watched(w, px, pz))) LeafMimic.wear(w);
        if (!w.isKO && w.disguised) { LeafMimic.stalk(w, dt, px, pz); if (w.disguised) LeafMimic.pose(w, dt); }
        else if (!w.isKO && HuntMind.nerve(w, w.hp, w.maxHp, dt, Math.hypot(px - w.x, pz - w.z), 0.3)) {
            // torn nearly apart, it draws off to gather itself
            const gap = Math.hypot(px - w.x, pz - w.z) || 1, v = gap > 45 ? 0 : 5;
            w.angry = false; w.act = null; w.speed = v; w.heading = Math.atan2(w.x - px, w.z - pz);
            w.x += Math.sin(w.heading) * v * dt; w.z += Math.cos(w.heading) * v * dt;
        } else if (!w.isKO) this.think(w, dt, px, pz);
        else if ((w.gone -= dt) <= 0) return this.sleep(w);
        if (!w.isKO && !w.disguised) w.ctrl.update(dt, { x: w.x, z: w.z, groundY: this.ground(w.x, w.z), yaw: w.heading, speed: w.speed, bulk: 1.3, strike: this.swing(w.act), wraithSprint: w.speed > 5 });
    },

    step(dt, px, pz) {
        if ((typeof Opening !== 'undefined' && Opening.active) || !World3D?.scene) return;
        // one that is left far behind is gone for good; guests in a shared world leave them to the host
        for (const w of [...this.wilds]) if (Math.hypot(w.x - px, w.z - pz) > 140) this.sleep(w);
        if (!Coop.guest() && (this.next -= dt) <= 0) {
            this.next = this.EVERY;
            const out = Math.hypot(px, pz) > 420 && !GameState.down && !GameState.dead;
            if (out && !this.wilds.length && HuntDirector.relief <= 0 && Math.random() < this.CHANCE) this.manifest(px, pz);
        }
        for (const w of [...this.wilds]) this.live(w, dt, px, pz);
        for (const p of this.piles) this.settle(p, dt);
        if (this.rest > 0) this.rest -= dt;
        if (this.left > 0) {
            this.left -= dt;
            if (this.left <= 0 || GameState.down || GameState.dead) this.revert();
            else {
                this.body(false);
                const last = this.last || { x: px, z: pz }, speed = Math.min(9, Math.hypot(px - last.x, pz - last.z) / Math.max(dt, 0.001));
                this.pace = (this.pace || 0) + (speed - (this.pace || 0)) * Math.min(1, dt * 8);
                // follow the player's own swing, so the blade is solid exactly as long as the cut
                const cut = World3D.playerKinematics?.getSwing?.();
                this.swung = cut ? Math.min(0.999, Math.max(0.01, cut.time / Math.max(0.01, cut.duration))) : 0;
                this.form.update(dt, { x: px, z: pz, groundY: this.ground(px, pz), yaw: GameState.heading, speed: this.pace, strike: this.swung, wraithSprint: this.pace > 5.2 });
                this.temper(dt);
                if (this.burstAt > 0 && (this.burstAt -= dt) <= 0) this.burst();
            }
        }
        this.last = { x: px, z: pz };
        this.show();
    },

    show() {
        const earned = this.legend();
        if (!this.el) {
            const style = document.createElement('style');
            style.textContent = `#df-leaf{position:fixed;left:50%;bottom:78px;transform:translateX(-50%);z-index:8;pointer-events:none;font:13px Georgia,serif;color:#fbbf24;text-shadow:0 1px 3px #000}
#df-leaf-btn{position:fixed;right:12px;top:42%;z-index:9;width:58px;height:58px;border-radius:50%;border:1px solid #8b86c9;background:rgba(14,14,28,.8);color:#e4e8ff;font:12px Georgia,serif;touch-action:none}
body.touch #df-leaf{bottom:auto;top:64px} body.df-in-opening #df-leaf,body.df-in-opening #df-leaf-btn{display:none}`;
            document.head.appendChild(style);
            this.el = document.createElement('div'); this.el.id = 'df-leaf'; document.body.appendChild(this.el);
            if (typeof Touch !== 'undefined' && Touch.on) {
                this.button = document.createElement('button'); this.button.id = 'df-leaf-btn'; this.button.textContent = 'Crow';
                this.button.addEventListener('pointerdown', (e) => { e.preventDefault(); this.change(); });
                document.body.appendChild(this.button);
            }
        }
        const w = this.wild, near = w && !w.isKO && w.angry;
        const text = [near ? `Leafborn ${Math.ceil(w.hp)} / ${w.maxHp}` : '', !earned ? '' : this.left > 0 ? `Crow\'s Mantle ${Math.ceil(this.left)}s` : this.rest > 0 ? `Crow\'s Mantle returns in ${Math.ceil(this.rest)}s` : '[9] Crow\'s Mantle'].filter(Boolean).join('  ·  ');
        if (text !== this.text) this.el.textContent = this.text = text;
        this.el.style.display = GameState.activeModal ? 'none' : '';
        if (this.button) this.button.style.display = earned && !GameState.activeModal ? '' : 'none';
    }
};
window.addEventListener('keydown', (e) => {
    if (e.code !== 'Digit9' || e.repeat || GameState.activeModal || (typeof Opening !== 'undefined' && Opening.active) || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '')) return;
    Leafborn.change();
});
