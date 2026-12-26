// The sparring ring: one swordsman, visible wind-ups, and nothing hurts unless a blade arrives.
// The fighting rules live in kinematics/duel.js; this places them in the world.
const DuelRing = {
    center: { x: -8, z: 4 }, radius: 6.5,
    SKILLS: [{ label: 'Novice', points: 10 }, { label: 'Trained', points: 45 }, { label: 'Veteran', points: 110 }, { label: 'Master', points: 185 }],
    skill: 1,
    world: null, foe: null, player: null, active: false, restore: null, endTimer: 0,

    moveTo(x, z) {
        const g = this.ground || (() => 0);
        this.home ||= { ...this.center };
        this.center = { x, z };
        this.ropes?.position.set(x - this.home.x, g(x, z) - g(this.home.x, this.home.z), z - this.home.z);
    },

    // called once the player's character has loaded; the opponent is a second copy of it
    attach(world, resolved) {
        if (this.foe || !world?.scene || typeof createDuelist !== 'function') return;
        const c = this.center;
        const ground = (x, z) => world.sampleGroundHeight ? world.sampleGroundHeight(x, z) : 0;
        const build = (gltf) => {
            if (this.foe) return;
            const ctrl = KinematicsBridge.createController(THREE, {
                scene: world.scene, x: c.x, z: c.z, yaw: Math.PI / 2, weaponType: 'sword_1h', offHandType: 'scabbard',
                weaponStanceEnabled: true, stance: 'athletic', showGizmos: false, sampleHeight: ground
            });
            gltf.scene.traverse((n) => {
                if (!n.isMesh || !n.material) return;
                n.material = n.material.clone();
                n.material.color?.multiply(new THREE.Color(0xd8776a));
            });
            ctrl.attachGlbModel(gltf, resolved.override || {});
            this.world = world;
            this.ground = ground;
            this.foe = createDuelist(ctrl, { name: 'Sparring Swordsman', meleeAtt: 30, meleeDef: 30 });
            this.foe.meleeAtt = this.foe.meleeDef = this.SKILLS[this.skill].points;
            this.foe.x = c.x; this.foe.z = c.z; this.foe.yaw = Math.PI / 2;
            this.buildGround(world, ground);
        };
        if (resolved.override?.buffer) new GLTFLoader().parse(resolved.override.buffer.slice(0), '', build);
        else if (resolved.url) new GLTFLoader().load(resolved.url, build);
    },

    buildGround(world, ground) {
        const c = this.center, group = new THREE.Group();
        const rope = new THREE.Mesh(new THREE.TorusGeometry(this.radius, 0.045, 6, 72), new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.9 }));
        rope.rotation.x = Math.PI / 2;
        rope.position.set(c.x, ground(c.x, c.z) + 0.07, c.z);
        group.add(rope);
        const wood = new THREE.MeshStandardMaterial({ color: 0x5b4028, roughness: 0.95 });
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2, x = c.x + Math.sin(a) * this.radius, z = c.z + Math.cos(a) * this.radius;
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.8, 8), wood);
            post.position.set(x, ground(x, z) + 0.4, z);
            post.castShadow = true;
            group.add(post);
        }
        this.ropes = group;
        world.scene.add(group);
    },

    enter() {
        const pk = this.world.playerKinematics;
        this.restore = { weapon: pk.state.weaponType, off: pk.state.offHandType };
        pk.setWeapon?.('sword_1h'); pk.setOffHand?.('scabbard');
        this.player = createDuelist(pk, { name: 'You' });
        duelArm(this.player, this.sword || 'arming');
        duelArm(this.foe, this.foeSword || 'arming');
        this.bindKeys();
        duelReset(this.foe);
        this.foe.wait = 2.0;
        this.active = true; this.endTimer = 0;
        this.hud(true);
        BetaUI?.toast?.('⚔️ Sparring ring: [J] strikes, shaped by W A S D. [,] guard, [.] sword, [/] the swordsman\'s skill. Your guard raises itself.');
    },

    bindKeys() {
        if (this.bound || typeof window === 'undefined') return;
        this.bound = true;
        window.addEventListener('keydown', (e) => {
            if (!this.active || e.repeat) return;
            if (e.code === 'Comma') this.nextGuard();
            if (e.code === 'Period') this.nextSword();
            if (e.code === 'Slash') this.nextSkill();
        });
    },

    nextGuard() {
        const p = this.player;
        if (!p || p.phase === 'strike') return;
        const all = Object.keys(DUEL_STANCES);
        p.stance = all[(all.indexOf(p.stance) + 1) % all.length];
        this.say(DUEL_STANCES[p.stance].label);
    },

    nextSword() {
        const p = this.player;
        if (!p || p.phase === 'strike') return;
        const all = Object.keys(DUEL_SWORDS);
        this.sword = all[(all.indexOf(p.swordKey) + 1) % all.length];
        duelArm(p, this.sword);
        this.say(p.sword.label);
    },

    nextSkill() {
        this.skill = (this.skill + 1) % this.SKILLS.length;
        const s = this.SKILLS[this.skill];
        this.foe.meleeAtt = this.foe.meleeDef = s.points;
        duelReset(this.foe); this.foe.wait = 1.5;
        if (this.player && (this.player.yielded || this.player.phase === 'down' || this.player.phase === 'buckle')) { this.stand(); duelReset(this.player); }
        this.endTimer = 0;
        this.say(`${s.label} swordsman. A new bout.`);
    },

    stand() {
        this.floored = this.foeFloored = false;
    },

    leave() {
        if (!this.active) return;
        if (this.bout) return this.bout.lose();   // stepping away from a captain is surrender
        this.stand();
        const pk = this.world.playerKinematics;
        pk.state.duelPose = null;
        if (this.player && !this.player.yielded && !this.foe.yielded && this.player.phase !== 'down' && this.player.phase !== 'buckle') BetaUI?.toast?.('You withdraw. The swordsman lets you go.');
        if (this.player) duelArm(this.player, 'arming');
        if (this.restore) { pk.setWeapon?.(this.restore.weapon); pk.setOffHand?.(this.restore.off); }
        this.active = false; this.player = null;
        this.hud(false);
    },

    // the player asks for a cut: which one depends on how they are moving
    playerStrike() {
        const p = this.player;
        if (!this.active || !p || p.yielded || this.foe.yielded) return false;
        if (p.phase === 'strike' && p.queued) { p.hammer += 1; return false; }
        if (p.blown) { p.hammer += 1; this.say('Out of breath. Get your wind back.'); return false; }
        // the direction held shapes the cut; with none held, high cuts take turns
        const held = (a, b) => typeof keys !== 'undefined' && (keys[a] || keys[b]);
        const high = ['overhead', 'diagonal'];
        const key = held('KeyW', 'ArrowUp') ? 'thrust' : held('KeyS', 'ArrowDown') ? 'rising'
            : held('KeyA', 'ArrowLeft') ? 'left' : held('KeyD', 'ArrowRight') ? 'right' : high[(this.turn || 0) % 2];
        if (!canSpendStamina(DUEL_STRIKES[key].stamina)) { BetaUI?.toast?.('Out of Stamina — recover before swinging!'); return false; }
        p.stamina = 100;
        if (!duelStrike(p, key)) { if (p.wind < DUEL_STRIKES[key].stamina) this.say('No breath for that cut.'); return false; }
        if (p.rushed) this.say('A wild swing. Measure your cuts.');
        if (high.includes(key)) this.turn = (this.turn || 0) + 1;
        spendStamina(DUEL_STRIKES[key].stamina, 0.6);
        BetaSFX?.playSwing?.(0.92, true);
        return true;
    },

    // before the controllers step: who is here, and where each sword wants to be
    pre(dt) {
        const world = this.world, foe = this.foe;
        if (!foe || !world?.playerKinematics || typeof GameState === 'undefined') return;
        const inside = Math.hypot(GameState.x - this.center.x, GameState.z - this.center.z);
        if (!this.active && inside < this.radius - 0.4) this.enter();
        else if (this.active && inside > this.radius + 1.0) this.leave();
        if (!this.active) {
            foe.yaw = foe.yaw || 0;
            duelFeet(foe, dt, this.ground);
            this.pose(foe, null, dt);
            return;
        }

        const p = this.player;
        p.meleeAtt = (typeof SkillEngine !== 'undefined' ? SkillEngine.getSkill('MELEE_ATT')?.points : 0) || 30;
        p.meleeDef = (typeof SkillEngine !== 'undefined' ? SkillEngine.getSkill('MELEE_DEF')?.points : 0) || 30;
        p.stamina = GameState.ward ?? 100;
        const dx = foe.x - GameState.x, dz = foe.z - GameState.z, dist = Math.hypot(dx, dz);

        // square up to each other when close
        if (dist < 3.2 && foe.phase !== 'down') {
            let d = Math.atan2(dx, dz) - GameState.heading;
            d = Math.atan2(Math.sin(d), Math.cos(d));
            if (!GameState._moving || p.phase === 'strike' || p.phase === 'guard') GameState.heading += d * (1 - Math.exp(-12 * dt));
        }
        p.x = GameState.x; p.z = GameState.z; p.yaw = GameState.heading;
        const mood = { foe: foe.attitude, you: p.attitude };
        duelNerve(foe, p, dt); duelNerve(p, foe, dt);
        // the same measure ends the bout for either side; only walking away is left to you
        if (!foe.yielded && duelBeaten(foe)) { duelYield(foe); this.say('The swordsman lowers his blade. He yields.'); }
        else if (mood.foe !== 'shaken' && foe.attitude === 'shaken') this.say('The swordsman gives ground.');
        else if (mood.you !== 'shaken' && p.attitude === 'shaken') this.say('Your nerve is slipping. You can step out of the ring.');

        const intent = duelThink(foe, p, dt, dist);
        let face = Math.atan2(-dx, -dz) - foe.yaw;
        face = Math.atan2(Math.sin(face), Math.cos(face));
        // the line of a cut is fixed once it starts, so stepping aside works
        foe.yaw += face * (1 - Math.exp(-(foe.phase === 'strike' && foe.t > foe.strike.windup ? 0 : 9) * dt));
        const move = duelStep(foe, p, dt, intent);
        foe.x += move.x; foe.z += move.z;
        const gap = Math.hypot(foe.x - GameState.x, foe.z - GameState.z);
        if (gap < 1.0 && gap > 0.01) { foe.x += ((foe.x - GameState.x) / gap) * (1.0 - gap); foe.z += ((foe.z - GameState.z) / gap) * (1.0 - gap); }
        const out = Math.hypot(foe.x - this.center.x, foe.z - this.center.z), lim = this.radius - 0.5;
        if (out > lim) { foe.x = this.center.x + ((foe.x - this.center.x) / out) * lim; foe.z = this.center.z + ((foe.z - this.center.z) / out) * lim; }
        // your own steps behind a cut, and ground given to a blow
        const mine = duelStep(p, foe, dt);
        GameState.x += mine.x; GameState.z += mine.z;
        p.x = GameState.x; p.z = GameState.z;

        const ground = this.ground;
        duelFeet(foe, dt, ground);
        if (GameState._moving) p.feet = null; else duelFeet(p, dt, ground);
        this.pose(foe, p, dt);
        this.pose(p, foe, dt);
    },

    pose(f, other, dt) { duelPose(f, dt, other); },

    // after the player's controller has stepped: step the opponent, then let the steel decide
    post(dt) {
        this.effects(dt);
        const foe = this.foe;
        if (!foe) return;
        const far = typeof GameState !== 'undefined' && Math.hypot(GameState.x - foe.x, GameState.z - foe.z) > 80;
        if (far) return;
        foe.ctrl.stepFromExternal(dt, { x: foe.x, z: foe.z, yaw: foe.yaw, isCrouched: false, isDown: foe.phase === 'down' });
        if (!this.active) return;
        const p = this.player;
        for (const e of duelResolve(THREE, p, foe)) {
            if (e.knee) { this.say(e.attacker === p ? 'The swordsman is driven to a knee.' : 'You are driven to a knee!'); this.kneeAt = Date.now(); }
            const mine = e.attacker === p;
            if (e.type === 'block') {
                BetaSFX?.playParryClang?.(e.clean);
                if (!e.clean) BetaSFX?.carve?.();
                this.world.triggerImpactVfx?.({ x: e.point.x, y: e.point.y, z: e.point.z }, e.clean ? 14 : 5);
                this.flash(e.point, e.clean ? 0xdfefff : 0xff8a3c, e.clean ? 0.34 : 0.22);
                this.say(mine ? `${foe.name} blocks your ${DUEL_STRIKES[e.strike].label.toLowerCase()}` : (e.clean ? 'You block cleanly' : `Your guard gives (−${e.damage})`));
            } else {
                BetaSFX?.carve?.();
                this.flash(e.point, 0xc22a22, 0.26);
                this.world.triggerImpactVfx?.({ x: e.point.x, y: e.point.y, z: e.point.z }, e.damage);
                if (e.knee) { /* the knee says it */ } else this.say(mine ? `You cut the swordsman's ${e.part} (−${e.damage})` : `${e.read === 'MISSED' || e.read === 'BROKEN' ? 'Too slow. ' : ''}Cut to your ${e.part} (−${e.damage})`);
            }
        }
        // the duel writes blocking effort back to the player's stamina
        if (p.stamina < (GameState.ward ?? 100)) GameState.ward = Math.max(0, p.stamina);
        if (p.phase === 'down' && !this.floored) { this.floored = true; this.say('You are knocked down.'); }
        if (foe.phase === 'down' && !this.foeFloored) { this.foeFloored = true; this.say('The swordsman is knocked down.'); }
        if (this.bout && (foe.yielded || foe.phase === 'down')) return this.bout.win();
        if (this.bout && (p.yielded || p.phase === 'down')) return this.bout.lose();
        if (p.yielded || foe.yielded) {
            this.endTimer += dt;
            if (this.endTimer > 6) {
                this.stand(); duelReset(foe); duelReset(p); this.endTimer = 0;
                // the swordsman takes up a different blade each bout
                const all = Object.keys(DUEL_SWORDS);
                this.foeSword = all[(all.indexOf(foe.swordKey) + 1) % all.length];
                duelArm(foe, this.foeSword); this.say('A new bout. Take your guard.'); }
        }
        this.hud(true);
    },

    // a burst of light where steel or flesh was met
    flash(point, color, size) {
        const m = this.spark || (this.spark = new THREE.Mesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })));
        if (!m.parent) this.world.scene.add(m);
        m.position.copy(point);
        m.material.color.setHex(color);
        m.scale.setScalar(size * 0.3);   // sized from its first frame, not only from the next step
        m.material.opacity = 0.9;
        this.sparkFor = 0.18; this.sparkSize = size;
    },

    // a faint ribbon behind a swinging blade, so a cut can be followed from the game camera
    trail(f, key, dt) {
        const N = 9, t = this[key] || (this[key] = { seen: [] });
        if (!t.mesh) {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
            g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 2 * 4), 4));
            const index = [];
            for (let i = 0; i < N - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
            g.setIndex(index);
            t.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
            t.mesh.frustumCulled = false;
            this.world.scene.add(t.mesh);
        }
        const blade = f && f.phase === 'strike' && f.t > f.strike.windup - 0.06 && f.t < f.strike.to + 0.06 ? duelBlade(THREE, f) : null;
        if (blade) t.seen.unshift(blade); else t.seen.pop();
        t.seen.length = Math.min(t.seen.length, N);
        t.mesh.visible = t.seen.length > 1;
        if (!t.mesh.visible) return;
        const pos = t.mesh.geometry.attributes.position, col = t.mesh.geometry.attributes.color;
        for (let i = 0; i < N; i++) {
            const [base, tip] = t.seen[Math.min(i, t.seen.length - 1)];
            const mid = base.clone().lerp(tip, 0.35), a = 0.5 * (1 - i / (N - 1));
            pos.setXYZ(i * 2, mid.x, mid.y, mid.z); pos.setXYZ(i * 2 + 1, tip.x, tip.y, tip.z);
            col.setXYZW(i * 2, 0.8, 0.88, 1, 0); col.setXYZW(i * 2 + 1, 0.85, 0.92, 1, a);
        }
        pos.needsUpdate = col.needsUpdate = true;
    },

    effects(dt) {
        if (!this.world?.scene) return;
        this.trail(this.active ? this.player : null, 'mineTrail', dt);
        this.trail(this.active ? this.foe : null, 'foeTrail', dt);
        if (!this.spark) return;
        this.sparkFor = Math.max(0, (this.sparkFor || 0) - dt);
        const k = this.sparkFor / 0.18;
        this.spark.visible = k > 0;
        this.spark.scale.setScalar(this.sparkSize * (1.2 - k * 0.6) * 0.5);
        this.spark.material.opacity = k * 0.9;
    },

    say(text) { this.line = text; this.lineAt = Date.now(); },

    hud(show) {
        if (typeof document === 'undefined') return;
        let el = document.getElementById('duel-hud');
        if (!show) { if (el) el.style.display = 'none'; return; }
        if (!el) {
            el = document.createElement('div');
            el.id = 'duel-hud';
            el.style.cssText = 'position:fixed;top:96px;left:50%;transform:translateX(-50%);z-index:30;pointer-events:none;text-align:center;font:600 13px Cinzel,Georgia,serif;color:#f1e9d8;text-shadow:0 1px 3px #000;min-width:300px';
            el.innerHTML = '<div style="display:flex;gap:18px;justify-content:center"></div><div style="margin-top:6px"></div>';
            document.body.appendChild(el);
        }
        el.style.display = 'block';
        const moods = { assured: 'Assured', wary: 'Wary', shaken: 'Shaken', yields: 'Yields', down: 'Down' };
        const bar = (name, f) => `<div style="width:150px">${name} · ${moods[f.attitude] || ''}<div style="font-size:10px;opacity:.75">${f.sword.label} · ${DUEL_STANCES[f.stance].label}</div><div style="height:8px;background:#221a14;border:1px solid #6b5538;margin-top:3px"><div style="height:100%;width:${(100 * f.hp) / f.maxHp}%;background:#b23a2e"></div></div><div style="height:4px;background:#221a14;margin-top:2px"><div style="height:100%;width:${f.wind}%;background:${f.blown || f.wind < 35 ? '#d08a2e' : '#8fb8c9'}"></div></div><div style="font-size:10px;opacity:.75;height:12px">${f.blown ? 'Out of breath' : f.wind < 35 ? 'Winded' : ''}</div></div>`;
        if (this.player && this.foe) el.firstChild.innerHTML = bar('You', this.player) + bar(`${this.SKILLS[this.skill].label} swordsman`, this.foe);
        el.lastChild.textContent = this.line && Date.now() - this.lineAt < 2600 ? this.line : '';
    }
};
