// The Leafborn hunts by being something else. It takes the shape of what is about (a traveller, a wolf, a Wendigo), made
// of leaves; calls in a borrowed voice; holds its shape and barely moves while you look at it; comes on beside you in a
// wood gone silent when you look away. Pay it no mind and keep walking, and it may let you go.
const LeafMimic = {
    // It can only become what it has killed. TESTING lets it take any shape straight away: set false for release.
    TESTING: true,
    known() { const s = Leafborn.state(); return s.taken || (s.taken = {}); },
    can(form) { return this.TESTING || Boolean(this.known()[form]); },
    learn(form) {
        if (this.known()[form]) return;
        this.known()[form] = true;
    },
    FORMS: { traveller: { id: 'kit_folk_townswoman', height: 1.75 }, wolf: { wolf: true }, bear: { bear: true }, wendigo: { id: 'mon_feral_wendigo', height: 2.9 } },
    VOICES: { bear: ['A bear huffs, and the huff goes on too long.'], traveller: ['"Please, I have lost the path."', '"Wait for me."', 'Someone calls your name in a voice you know.'], wolf: ['A wolf howls, a little wrong.'], wendigo: ['Something shrieks, thin and dry as leaves.'] },
    loaded: {}, skin: null, leaf: null,

    materials() {
        if (this.skin) return;
        const c = document.createElement('canvas'); c.width = c.height = 256;
        const g = c.getContext('2d'); g.fillStyle = '#4a2c12'; g.fillRect(0, 0, 256, 256);
        const tones = ['#b4541c', '#d08a22', '#8a2f14', '#6e5a1c', '#c96a18'];
        for (let i = 0; i < 700; i++) {
            const x = (i * 97.3) % 256, y = (i * 57.9 + (i % 7) * 31) % 256;
            g.save(); g.translate(x, y); g.rotate(i * 2.4); g.fillStyle = tones[i % tones.length];
            g.beginPath(); g.moveTo(0, -11); g.quadraticCurveTo(8, 0, 0, 11); g.quadraticCurveTo(-8, 0, 0, -11); g.fill(); g.restore();
        }
        const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.repeat.set(2, 2);
        this.skin = new THREE.MeshStandardMaterial({ map, emissive: 0x662a08, emissiveMap: map, emissiveIntensity: 0.45, roughness: 0.9 });
        const shape = new THREE.Shape(); shape.moveTo(0, -0.07); shape.quadraticCurveTo(0.05, 0, 0, 0.08); shape.quadraticCurveTo(-0.05, 0, 0, -0.07);
        this.leaf = { geo: new THREE.ShapeGeometry(shape, 4), mats: tones.map((t) => new THREE.MeshBasicMaterial({ color: t, side: THREE.DoubleSide })) };
    },
    // loose leaves standing off the surface, so the edge of the shape is ragged
    tuft(parent, x, y, z, i, size = 1) {
        const m = new THREE.Mesh(this.leaf.geo, this.leaf.mats[i % this.leaf.mats.length]);
        m.position.set(x, y, z); m.rotation.set(i * 1.7, i * 2.9, i * 0.6); m.scale.setScalar(size);
        parent.add(m);
    },

    fetch(form) {
        const f = this.FORMS[form];
        if (f.wolf) { Wolves.fetch(); return Boolean(Wolves.source); }
        if (f.bear) return true;
        if (this.loaded[form] === undefined) {
            this.loaded[form] = null;
            AssetRegistry.resolveAssetSource(f.id).then((found) => {
                const done = (gltf) => { this.loaded[form] = gltf || false; };
                if (found?.override?.buffer) new GLTFLoader().parse(found.override.buffer.slice(0), '', done, () => done(null));
                else if (found?.url) new GLTFLoader().load(found.url, done, undefined, () => done(null));
                else done(null);
            }).catch(() => { this.loaded[form] = false; });
        }
        return Boolean(this.loaded[form]);
    },

    build(form) {
        this.materials();
        const f = this.FORMS[form], root = new THREE.Group();
        if (f.wolf) {
            const rig = Wolves.build(1.2);
            rig.mesh.material = this.skin;
            for (const e of rig.eyes) e.visible = false;
            let i = 0;
            for (const b of Object.values(rig.bones)) for (let k = 0; k < 6; k++, i++) this.tuft(b, Math.sin(i * 2.4) * 0.11, Math.cos(i * 1.3) * 0.09, Math.sin(i * 0.9) * 0.1, i, 0.55);
            rig.form = form; World3D.scene.add(rig.root);
            return rig;
        }
        // the bear has no model yet, so it copies the stand-in
        const gltf = f.bear ? { scene: Object.assign(Bears.standIn(), {}), animations: [] } : this.loaded[form], body = f.bear ? gltf.scene : gltf.scene, box = new THREE.Box3().setFromObject(body), k = f.height / (box.max.y - box.min.y || 1);
        body.scale.multiplyScalar(k); body.position.y = -box.min.y * k;
        let mixer = null;
        if (gltf.animations?.length) { mixer = new THREE.AnimationMixer(body); mixer.clipAction(gltf.animations[0]).play(); }
        const meshes = [];
        body.traverse((n) => { if (n.isMesh) meshes.push(n); });
        for (const m of meshes) { m.material = this.skin; m.frustumCulled = false; }
        root.add(body);
        // leaves over the whole shape, taken from its own surface
        root.updateMatrixWorld(true);
        const at = new THREE.Vector3();
        for (const m of meshes) {
            const pos = m.geometry.getAttribute('position'), every = Math.max(1, Math.floor(pos.count / (260 / meshes.length)));
            for (let i = 0, n = 0; i < pos.count; i += every, n++) {
                at.fromBufferAttribute(pos, i);
                if (m.isSkinnedMesh) m.applyBoneTransform(i, at);
                at.applyMatrix4(m.matrixWorld);
                this.tuft(root, at.x, at.y, at.z, n);
            }
        }
        World3D.scene.add(root);
        return { form, root, body, mixer };
    },

    drop(w) {
        if (!w?.shape) return;
        World3D.scene.remove(w.shape.root);
        w.shape = null;
    },
    // what is about to be copied
    pick(w) {
        const near = (list, r) => list.some((o) => Math.hypot(o.x - w.x, o.z - w.z) < r);
        // what walks nearby is the best disguise, but a shape you keep seeing through is one they give up on
        const about = {
            wendigo: typeof HostileThreatsSystem !== 'undefined' && near(HostileThreatsSystem.threats.filter((t) => t.kind === 'WENDIGO' && t.active && !t.isKO), 120),
            bear: typeof Bears !== 'undefined' && near(Bears.foes(), 90),
            wolf: near(Wolves.all().filter((o) => !o.isKO), 90),
            traveller: true
        };
        const options = Object.keys(about).filter((form) => this.can(form)).map((name) => ({ name, u: (about[name] ? 1 : 0) + 1.5 * (LeafHive.state().shapes[name] || 0) }));
        return options.length ? HuntControl.choose(options, w.temper || 0.25) : null;
    },
    // take a shape, if the model for it is ready
    wear(w, form = this.pick(w)) {
        if (!form || !this.FORMS[form] || !this.can(form) || !this.fetch(form)) return false;
        this.drop(w);
        w.shape = this.build(form);
        w.disguised = true; w.angry = false; w.act = null; w.hush = false; w.call = 3; w.ignored = 0; w.gait = 0;
        w.ctrl.setVisible(false);
        w.ctrl.rig.mapleVfx?.clear?.();
        return true;
    },
    reveal(w, why = 'The shape comes apart into leaves, and they stand up.') {
        if (!w.disguised) return;
        w.disguised = false; w.angry = true; w.act = { kind: 'slam', t: 0, hitAt: 1.05, end: 2.1, dmg: 20, reach: 4 }; w.slam = 9;
        this.drop(w);
        w.ctrl.setVisible(true); w.ctrl.triggerSlam(2.05);
        BetaUI.toast(why);
    },

    watched(w, px, pz) { return Math.cos(Math.atan2(w.x - px, w.z - pz) - (GameState.heading || 0)) > 0.6 && Math.hypot(w.x - px, w.z - pz) < 30; },

    // with nobody about, it takes what strays close, and so gains its shape
    prey(w, dt) {
        const beasts = [...Wolves.all().map((o) => ({ o, form: 'wolf' })), ...(typeof Bears !== 'undefined' ? Bears.foes().map((o) => ({ o, form: 'bear' })) : []),
            ...(typeof HostileThreatsSystem !== 'undefined' ? HostileThreatsSystem.threats.filter((t) => t.kind === 'WENDIGO' && t.active).map((o) => ({ o, form: 'wendigo' })) : [])];
        const quarry = beasts.find((b) => !b.o.isKO && b.o.hp > 0 && Math.hypot(b.o.x - w.x, b.o.z - w.z) < 14);
        if (!quarry) return false;
        const o = quarry.o, gx = o.x - w.x, gz = o.z - w.z, g = Math.hypot(gx, gz) || 1;
        w.heading = Math.atan2(gx, gz);
        if (g > 2.2) { w.speed = 3; w.x += gx / g * Math.min(g - 2, 3 * dt); w.z += gz / g * Math.min(g - 2, 3 * dt); return true; }
        w.speed = 0;
        if ((w.bite = (w.bite || 0) - dt) <= 0) {
            w.bite = 1.4; o.hp = Math.max(0, o.hp - 30); o.flinch = 0.25;
            if (o.hp <= 0) { o.isKO = true; o.down = 0; this.learn(quarry.form); }
        }
        return true;
    },

    // hunting in another's shape
    stalk(w, dt, px, pz) {
        const d = Math.hypot(px - w.x, pz - w.z) || 1, watched = this.watched(w, px, pz);
        const sheltered = Math.hypot(px, pz) < Wolves.BARRIER - 8 || GameState.down || GameState.dead;
        let tx = w.x, tz = w.z, pace = 0;
        HuntNeeds.tick(w, 'leafborn', dt);
        const out = Math.hypot(w.x - w.home.x, w.z - w.home.z) > HuntNeeds.KINDS.leafborn.range;
        const plan = d > 20 ? HuntNeeds.plan(w, 'leafborn', w, w.home, dt) : null;
        if (plan) { tx = plan.there ? w.x : plan.x; tz = plan.there ? w.z : plan.z; pace = 1.6; }
        else if (!sheltered && !out && d < 45) {
            if ((w.call -= dt) <= 0) {
                w.call = 9 + Math.random() * 8;
                const says = this.VOICES[w.shape.form];
                BetaUI.toast(says[Math.floor(Math.random() * says.length)]);
            }
            if (watched) {
                // under your eye it cannot change, and only shifts, badly
                w.ignored = 0;
                w.jerk = (w.jerk || 0) - dt;
                if (w.jerk <= 0) { w.jerk = 1.5 + Math.random() * 2; w.twitch = (Math.random() - 0.5) * 0.9; }
            } else {
                // looked away from: it comes on alongside, a little behind your shoulder
                if (!w.hush && d < 30) { w.hush = true; BetaUI.toast('The birds have gone quiet.'); }
                const h = GameState.heading || 0, side = Math.sin(Math.atan2(w.x - px, w.z - pz) - h) >= 0 ? 1 : -1;
                const close = Math.max(2.5, d - 3), a = h + side * 2.2;
                tx = px + Math.sin(a) * close; tz = pz + Math.cos(a) * close; pace = d > 14 ? 3.4 : 2;
                if (d < 4.5 && !HuntHide.in && !(typeof WendigoLore !== 'undefined' && WendigoLore.fireAt(px, pz))) { LeafHive.outcome(w.shape.form, 1, 'shapes'); return this.reveal(w, 'It was never what it looked like.'); }
            }
            // paid no heed while you walk on, it loses interest
            if (!watched && d > 26 && Math.hypot(GameState.vx || 0, GameState.vz || 0) > 0.8) w.ignored += dt;
        } else if (this.prey(w, dt)) return;
        else if (Math.hypot(w.home.x - w.x, w.home.z - w.z) > 2) { tx = w.home.x; tz = w.home.z; pace = 1.4; w.hush = false; }
        if (w.ignored > 8) { LeafHive.outcome(w.shape.form, -0.4, 'shapes'); w.ignored = 0; w.hush = false; w.x = w.home.x; w.z = w.home.z; return; }
        const gx = tx - w.x, gz = tz - w.z, g = Math.hypot(gx, gz);
        w.speed = g > 0.3 ? pace : 0;
        if (w.speed) { w.x += gx / g * Math.min(g, pace * dt); w.z += gz / g * Math.min(g, pace * dt); }
        const face = w.speed && !watched ? Math.atan2(gx, gz) : Math.atan2(px - w.x, pz - w.z);
        w.heading += Math.atan2(Math.sin(face - w.heading), Math.cos(face - w.heading)) * Math.min(1, 6 * dt);
    },

    pose(w, dt) {
        const S = w.shape;
        if (S.form === 'wolf') {
            const wolf = { x: w.x, z: w.z, heading: w.heading + (w.twitch || 0) * 0.3, speed: w.speed, gait: w.gait, scale: 1.2, isKO: false, down: 0, lunge: null, flinch: 0, rig: S, pack: { state: 'roam', howl: 0, stage: null } };
            Wolves.pose(wolf, dt);
            for (const e of S.eyes) e.visible = false;
            w.gait = wolf.gait;
            return;
        }
        S.root.position.set(w.x, Math.max(0, World3D.sampleGroundHeight?.(w.x, w.z) || 0), w.z);
        S.root.rotation.y = w.heading + (w.speed ? 0 : (w.twitch || 0));
        S.root.rotation.z = w.speed ? Math.sin(performance.now() / 160) * 0.035 : 0;
        S.mixer?.update(dt * Math.min(1.5, w.speed / 2));
    }
};
if (typeof window !== 'undefined') window.LeafMimic = LeafMimic;
