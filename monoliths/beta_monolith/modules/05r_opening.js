// The opening: a party at a manor in the woods, the Wendigo, the hedge maze, the run for the Capital and the Shift.
// Rough cut with stand-in shapes. Distances along the route are measured outward from the Capital (s), sideways (t).
const Opening = {
    U: { x: 276 / 318.5, z: 159 / 318.5 },   // the way the Capital's gate faces
    BARRIER: 348,
    CELL: 6, COLS: 10,                        // hedge maze
    MAZE_S: 700,
    active: false, phase: null, t: 0, group: null, solids: [], bars: [], hedges: [], folk: [], timers: [],

    at(s, t = 0) { return { x: this.U.x * s - this.U.z * t, z: this.U.z * s + this.U.x * t }; },
    local(x, z) { return { s: x * this.U.x + z * this.U.z, t: -x * this.U.z + z * this.U.x }; },
    ground(x, z) { return World3D.sampleGroundHeight ? World3D.sampleGroundHeight(x, z) : 0; },
    surface(x, z) { return Math.max(0, this.ground(x, z)) + 0.05; },

    // no forest where the manor, its grounds, the maze and the wheat field stand
    reserved(x, z) {
        if (!this.active) return false;
        const { s, t } = this.local(x, z);
        if (s > 692 && s < 846 && Math.abs(t) < 48) return true;
        if (s > 340 && s < 452 && Math.abs(t) < 44) return true;
        return s > 440 && s < 700 && Math.abs(t - this.trail(s)) < 3.5;
    },
    // the chase wanders a little from side to side
    trail(s) { return Math.sin((700 - s) / 38) * 9 * Math.min(1, (700 - s) / 40) * Math.min(1, Math.max(0, s - 450) / 40); },

    indoors() { return this.active && this.local(GameState.x, GameState.z).s > 694; },

    obstacles() {
        if (!this.active) return [];
        const low = !(GameState._crouched || this.slide > 0);
        return low ? this.solids.concat(this.bars) : this.solids;
    },

    // ---------- building ----------
    mat(color, extra) { return new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...extra }); },

    // a block in route space: w across, d along, h tall
    block(s, t, w, d, h, material, solid = true, y = 0) {
        const p = this.at(s, t), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
        m.position.set(p.x, this.ground(p.x, p.z) + y + h / 2, p.z);
        m.rotation.y = Math.atan2(this.U.x, this.U.z);
        m.castShadow = m.receiveShadow = true;
        this.group.add(m);
        if (solid) this.solids.push(this.box(s, t, w, d));
        return m;
    },
    box(s, t, w, d) {
        const p = this.at(s, t);
        return { cx: p.x, cz: p.z, ux: -this.U.z, uz: this.U.x, fx: this.U.x, fz: this.U.z, halfW: w / 2, halfD: d / 2, topY: 6, tag: 'opening', s, t };
    },

    flat(s, t, w, d, color, lift = 0.05) {
        const p = this.at(s, t), m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), this.mat(color));
        m.rotation.set(-Math.PI / 2, 0, -Math.atan2(this.U.x, this.U.z));
        m.position.set(p.x, this.ground(p.x, p.z) + lift, p.z);
        m.receiveShadow = true;
        this.group.add(m);
        return m;
    },

    build() {
        this.group = new THREE.Group();
        this.group.name = 'opening';
        this.solids = []; this.bars = []; this.hedges = [];
        this.buildManor();
        this.buildMaze();
        this.buildChase();
        this.buildWheat();
        World3D.scene.add(this.group);
        OldGrowth.origin = null;
    },

    buildManor() {
        const stone = this.mat(0x3a3440), dark = this.mat(0x241d22), wood = this.mat(0x4a2e1f), trim = this.mat(0x6d5a3a);
        this.flat(769, 0, 96, 154, 0x1d2a1c, 0.03);             // the kept grounds
        this.flat(788, 0, 28, 24, 0x3b1f22, 0.08);              // ballroom floor
        this.flat(788, 0, 12, 18, 0x5c2b2b, 0.1);               // carpet
        this.flat(818, 0, 70, 34, 0x4b4740, 0.04);              // gravel forecourt
        // tall walls away from the camera, low ones towards it, so the room can be seen into
        this.block(776, -8, 12, 0.8, 4.2, stone); this.block(776, 8, 12, 0.8, 4.2, stone);   // garden side, window between
        this.block(776, 0, 4, 0.8, 0.7, stone, false, 3.5);
        this.block(788, -14, 0.8, 24, 4.2, stone);
        this.block(788, 14, 0.8, 24, 1.0, stone);
        this.block(800, -8.5, 11, 0.8, 1.0, stone); this.block(800, 8.5, 11, 0.8, 1.0, stone);
        this.doors = [-1.5, 1.5].map((t) => this.block(800, t, 3, 0.35, 3.0, wood, false));
        this.doorSolid = this.box(800, 0, 6, 0.6); this.solids.push(this.doorSolid);
        this.pane = this.block(776, 0, 4, 0.12, 2.6, this.mat(0x9fc4ff, { transparent: true, opacity: 0.35, emissive: 0x223a66 }), false, 0.6);
        this.windowSolid = this.box(776, 0, 4, 0.8); this.solids.push(this.windowSolid);
        for (const t of [-10, 10]) for (const s of [780, 796]) { this.block(s, t, 1, 1, 3.6, trim); }
        for (const [s, t] of [[786, -12], [793, 12]]) { this.block(s, t, 3.4, 1.4, 0.9, wood); this.block(s, t, 0.25, 0.25, 0.5, this.mat(0xffc070, { emissive: 0xff8a24 }), false, 0.9); }
        for (const t of [-24, -18, 18, 24]) this.block(778, t, 4, 8, 6, dark);                 // wings
        // fountain and carriage loop
        const c = this.at(820), y = this.ground(c.x, c.z);
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.4, 0.8, 24), stone); basin.position.set(c.x, y + 0.4, c.z);
        const water = new THREE.Mesh(new THREE.CircleGeometry(3.6, 24), this.mat(0x2b5d78, { emissive: 0x0a2030 })); water.rotation.x = -Math.PI / 2; water.position.set(c.x, y + 0.82, c.z);
        const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.6, 3, 8), stone); spout.position.set(c.x, y + 1.5, c.z);
        const loop = new THREE.Mesh(new THREE.RingGeometry(8, 11, 40), this.mat(0x6a6256)); loop.rotation.x = -Math.PI / 2; loop.position.set(c.x, y + 0.07, c.z);
        this.group.add(basin, water, spout, loop);
        this.solids.push({ kind: 'circle', x: c.x, z: c.z, r: 4.2, topY: 6, tag: 'opening' });
        for (const t of [-16, 15]) { this.block(822, t, 2.2, 4, 1.6, dark, true, 0.5); }      // waiting carriages
        // the thing that holds the manor's own barrier, out in the garden
        this.device = this.block(770, 9, 1.1, 1.1, 2.4, this.mat(0x574a44, { emissive: 0xe2541c, emissiveIntensity: 1.1 }));
        this.deviceLight = new THREE.PointLight(0xff7a26, 14, 18, 1.6);
        const d = this.at(770, 9); this.deviceLight.position.set(d.x, y + 3, d.z); this.group.add(this.deviceLight);
    },

    // a hedge maze with one true way through, grown the same every time
    buildMaze() {
        const n = this.COLS, c = this.CELL, seen = new Set(), open = new Set();
        let seed = 41;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
        const next = (i) => [i % n ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1, i - n, i + n].filter((j) => j >= 0 && j < n * n);
        const start = (n - 1) * n + 4, goal = 5, stack = [start];
        seen.add(start);
        while (stack.length) {
            const i = stack[stack.length - 1], free = next(i).filter((j) => !seen.has(j));
            if (!free.length) { stack.pop(); continue; }
            const j = free[Math.floor(rnd() * free.length)];
            seen.add(j); open.add(key(i, j)); stack.push(j);
        }
        for (let i = 0; i < n * n; i++) for (const j of next(i)) if (j > i && rnd() < 0.09) open.add(key(i, j));
        const centre = (i) => ({ s: this.MAZE_S + (Math.floor(i / n) + 0.5) * c, t: ((i % n) - n / 2 + 0.5) * c });
        const from = new Map([[start, start]]), queue = [start];
        while (queue.length) {
            const i = queue.shift();
            for (const j of next(i)) if (!from.has(j) && open.has(key(i, j))) { from.set(j, i); queue.push(j); }
        }
        const way = [goal];
        while (way[0] !== start) way.unshift(from.get(way[0]));
        this.way = [{ s: 768, t: centre(start).t }, ...way.map(centre), { s: this.MAZE_S - 5, t: centre(goal).t }];
        const walls = [], half = (n * c) / 2;
        for (let r = 0; r <= n; r++) {
            for (let k = 0; k < n; k++) {
                const gate = (r === n && k === start % n) || (r === 0 && k === goal % n);
                const between = r > 0 && r < n && open.has(key((r - 1) * n + k, r * n + k));
                if (!gate && !between) walls.push([this.MAZE_S + r * c, -half + (k + 0.5) * c, c + 0.9, 0.9]);
            }
        }
        for (let k = 0; k <= n; k++) {
            for (let r = 0; r < n; r++) {
                if (!(k > 0 && k < n && open.has(key(r * n + k - 1, r * n + k)))) walls.push([this.MAZE_S + (r + 0.5) * c, -half + k * c, 0.9, c + 0.9]);
            }
        }
        const hedge = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.mat(0x1f3a22), walls.length);
        const dummy = new THREE.Object3D();
        walls.forEach(([s, t, w, d], i) => {
            const p = this.at(s, t);
            dummy.position.set(p.x, this.ground(p.x, p.z) + 1.2, p.z);
            dummy.rotation.y = Math.atan2(this.U.x, this.U.z);
            dummy.scale.set(w, 2.4, d);
            dummy.updateMatrix();
            hedge.setMatrixAt(i, dummy.matrix);
            const b = this.box(s, t, w, d);
            this.solids.push(b); this.hedges.push(b);
        });
        hedge.castShadow = hedge.receiveShadow = true;
        hedge.frustumCulled = false;
        this.group.add(hedge);
        this.dressMaze(hedge, walls);
    },

    // swaps the plain green blocks for the yew wall and corner-post models; the blocks still do the blocking
    async dressMaze(plain, walls) {
        if (typeof DFE_EMBEDDED_ASSETS === 'undefined' || !DFE_EMBEDDED_ASSETS.env_hedge_wall) return;
        const group = this.group;
        const load = (key) => new Promise((ok, no) => new GLTFLoader().parse(Uint8Array.from(atob(DFE_EMBEDDED_ASSETS[key]), (c) => c.charCodeAt(0)).buffer, '', ok, no));
        // each model squared up to a unit box, so it can be stretched to whatever it stands in for
        const unit = async (key) => {
            const scene = (await load(key)).scene;
            let mesh = null;
            scene.updateMatrixWorld(true);
            scene.traverse((n) => { if (n.isMesh && !mesh) mesh = n; });
            const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
            geo.computeBoundingBox();
            const size = geo.boundingBox.getSize(new THREE.Vector3()), mid = geo.boundingBox.getCenter(new THREE.Vector3());
            geo.translate(-mid.x, -mid.y, -mid.z).scale(1 / size.x, 1 / size.y, 1 / size.z);
            const skin = mesh.material;
            skin.emissive = new THREE.Color(0x6a7a70); skin.emissiveMap = skin.map; skin.emissiveIntensity = 0.3;
            return { geo, skin };
        };
        const [wall, post] = await Promise.all([unit('env_hedge_wall'), unit('env_hedge_post')]);
        if (group !== this.group) return;
        const turn = Math.atan2(this.U.x, this.U.z), dummy = new THREE.Object3D(), ends = new Map();
        const lay = (part, spots) => {
            const all = new THREE.InstancedMesh(part.geo, part.skin, spots.length);
            spots.forEach(([s, t, yaw, x, y, z], i) => {
                const p = this.at(s, t);
                dummy.position.set(p.x, this.ground(p.x, p.z) + y / 2 - 0.05, p.z);
                dummy.rotation.set(0, turn + yaw, 0);
                dummy.scale.set(x, y, z);
                dummy.updateMatrix();
                all.setMatrixAt(i, dummy.matrix);
            });
            all.receiveShadow = true;
            all.frustumCulled = false;
            group.add(all);
        };
        const runs = [];
        for (const [s, t, w, d] of walls) {
            // two lengths to a wall, so the leaves are not stretched
            const alongT = w > d, len = alongT ? w : d, yaw = alongT ? 0 : Math.PI / 2;
            for (const k of [-0.25, 0.25]) runs.push([s + (alongT ? 0 : k * len), t + (alongT ? k * len : 0), yaw, len / 2 + 0.15, 2.5, 1.0]);
            for (const k of [-0.5, 0.5]) {
                const es = s + (alongT ? 0 : k * (len - 0.9)), et = t + (alongT ? k * (len - 0.9) : 0);
                ends.set(`${Math.round(es)}:${Math.round(et)}`, [es, et, 0, 1.2, 3.1, 1.2]);
            }
        }
        // a post at every other crossing is enough to read as built, and costs half as much to draw
        lay(wall, runs);
        lay(post, [...ends.values()].filter(([s, t]) => (Math.round((s - this.MAZE_S) / this.CELL) + Math.round(t / this.CELL)) % 2 === 0));
        plain.visible = false;
    },

    buildChase() {
        const bark = this.mat(0x4a3022), root = this.mat(0x35241a);
        this.snags = [];
        for (const [s, kind] of [[650, 'bar'], [616, 'arch'], [580, 'bar'], [545, 'arch'], [508, 'bar'], [476, 'arch']]) {
            const t = this.trail(s), gap = kind === 'bar' ? 5 : 3.4;
            for (const side of [-1, 1]) this.block(s, t + side * (gap / 2 + 3.5), 7, 1.4, 1.8, root);
            if (kind === 'bar') {
                this.block(s, t, gap + 0.6, 0.8, 0.7, bark, false, 1.15);
                this.bars.push(this.box(s, t, gap, 0.8));
            } else {
                const p = this.at(s, t), arch = new THREE.Mesh(new THREE.TorusGeometry(gap / 2 + 0.3, 0.45, 8, 20, Math.PI), root);
                arch.position.set(p.x, this.ground(p.x, p.z) + 0.8, p.z);
                arch.rotation.y = Math.atan2(this.U.x, this.U.z);
                arch.castShadow = true;
                this.group.add(arch);
            }
            this.snags.push(s);
        }
    },

    buildWheat() {
        const blade = new THREE.ConeGeometry(0.11, 1.15, 4);
        blade.translate(0, 0.57, 0);
        const wheat = new THREE.InstancedMesh(blade, this.mat(0xc9a24a, { emissive: 0x3a2a08 }), 9000);
        const dummy = new THREE.Object3D();
        let seed = 7, n = 0;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        while (n < 9000) {
            const s = 355 + rnd() * 92, t = (rnd() - 0.5) * 80;
            if (Math.abs(t) < 1.1) continue;                     // the track through
            const p = this.at(s, t);
            dummy.position.set(p.x, this.ground(p.x, p.z), p.z);
            dummy.rotation.set((rnd() - 0.5) * 0.3, rnd() * 6.3, (rnd() - 0.5) * 0.3);
            dummy.scale.setScalar(0.8 + rnd() * 0.45);
            dummy.updateMatrix();
            wheat.setMatrixAt(n++, dummy.matrix);
        }
        wheat.frustumCulled = false;
        this.group.add(wheat);
        // the edge of the Capital's barrier
        const glow = new THREE.MeshBasicMaterial({ color: 0xd9360c, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
        const mid = Math.atan2(this.U.x, this.U.z);
        this.veil = new THREE.Mesh(new THREE.CylinderGeometry(this.BARRIER, this.BARRIER, 3.2, 160, 1, true, mid - 0.14, 0.28), glow);
        this.veil.position.y = 1.6;
        this.group.add(this.veil);
    },

    // ---------- people and the Wendigo ----------
    person(s, t, role, name, lines) {
        const actor = { id: `opening_${this.folk.length}`, name, role, x: 0, z: 0, isMoving: false, heading: Math.random() * 6.3 };
        const p = this.at(s, t);
        actor.x = p.x; actor.z = p.z;
        let root = typeof Townsfolk !== 'undefined' && Townsfolk.build(actor, this.folk.length, 'CIVILIAN', this.folk.length % 2 ? 'female' : 'male');
        if (!root) {
            root = new THREE.Group();
            const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.1, 4, 8), this.mat(role === 'GUARD' ? 0x55606e : 0x7a5a6a));
            body.position.y = 0.85; root.add(body);
        }
        this.group.add(root);
        const f = { actor, root, lines, said: 0, goal: null, speed: 0, down: false };
        this.folk.push(f);
        this.place(f);
        return f;
    },
    place(f) {
        f.root.position.set(f.actor.x, this.ground(f.actor.x, f.actor.z) + (f.down ? 0.25 : 0), f.actor.z);
        f.root.rotation.set(f.down ? -Math.PI / 2 : 0, f.actor.heading, 0, 'YXZ');
    },
    send(f, s, t, speed) { const p = this.at(s, t); f.goal = p; f.speed = speed; },

    stepFolk(dt) {
        for (const f of this.folk) {
            const a = f.actor;
            a.isMoving = false;
            if (f.goal && !f.down) {
                const dx = f.goal.x - a.x, dz = f.goal.z - a.z, d = Math.hypot(dx, dz), go = f.speed * dt;
                if (d <= go) { a.x = f.goal.x; a.z = f.goal.z; f.goal = null; }
                else { a.x += (dx / d) * go; a.z += (dz / d) * go; a.heading = Math.atan2(dx, dz); a.isMoving = true; }
            }
            this.place(f);
            f.root.userData.customMixer?.update(dt);
        }
    },

    makeWendigo() {
        const g = new THREE.Group(), hide = this.mat(0x776a60, { emissive: 0x2a0d04 }), bone = this.mat(0xe8dfc6, { emissive: 0x3a3428 }), eye = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
        const part = (geo, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; };
        part(new THREE.CapsuleGeometry(0.42, 1.1, 4, 8), hide, 0, 1.95, 0, 0.45);
        part(new THREE.ConeGeometry(0.3, 0.8, 8), bone, 0, 2.85, 0.6, 2.0);
        for (const s of [-1, 1]) {
            part(new THREE.SphereGeometry(0.07, 8, 8), eye, s * 0.14, 3.0, 0.72);
            part(new THREE.CylinderGeometry(0.03, 0.08, 1.2, 6), bone, s * 0.45, 3.55, 0.35, 0, -s * 0.7);
            part(new THREE.CylinderGeometry(0.02, 0.05, 0.7, 6), bone, s * 0.8, 3.7, 0.35, 0, -s * 1.6);
            part(new THREE.CylinderGeometry(0.1, 0.14, 1.4, 6), hide, s * 0.28, 0.7, -0.1, -0.1);
        }
        g.arms = [-1, 1].map((s) => {
            const arm = new THREE.Group();
            arm.position.set(s * 0.6, 2.4, 0.2);
            const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 1.9, 6), hide); limb.position.y = -0.9;
            const claw = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 5), bone); claw.position.y = -2.0; claw.rotation.x = Math.PI;
            arm.add(limb, claw); g.add(arm);
            return arm;
        });
        const ember = new THREE.PointLight(0xff5a1f, 9, 8, 1.4);
        ember.position.set(0, 2.8, 1.1);
        g.add(ember);
        g.scale.setScalar(1.2);
        g.visible = false;
        this.group.add(g);
        this.dressWendigo(g);
        return { mesh: g, x: 0, z: 0, heading: 0, y: 0, swipe: 0, stun: 0, spot: 0, leap: null, rest: 0 };
    },

    // swaps the stand-in shapes for the Feral Wendigo model once it has unpacked
    async dressWendigo(g) {
        const packed = typeof DFE_EMBEDDED_ASSETS !== 'undefined' && DFE_EMBEDDED_ASSETS.mon_feral_wendigo;
        if (!packed) return;
        const load = (b64) => new Promise((ok, no) => new GLTFLoader().parse(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer, '', ok, no));
        const [body, walk, run] = await Promise.all(['', '_walk', '_run'].map((k) => load(DFE_EMBEDDED_ASSETS[`mon_feral_wendigo${k}`])));
        const model = body.scene, bones = {};
        model.traverse((n) => {
            if (n.isBone) bones[n.name] = n;
            if (!n.isMesh) return;
            n.castShadow = true; n.frustumCulled = false;
            const m = n.material;
            m.emissive = new THREE.Color(0x8a8f99); m.emissiveMap = m.map; m.emissiveIntensity = 0.35;
        });
        const box = new THREE.Box3().setFromObject(model);
        model.scale.multiplyScalar(3.1 / Math.max(0.5, box.max.y - box.min.y));
        for (const child of g.children) if (child.isMesh || child.isGroup) child.traverse((n) => { if (n.isMesh) n.visible = false; });
        g.add(model);
        const mixer = new THREE.AnimationMixer(model);
        // only the turns of the joints: the hips stay over the spot the game puts the creature
        const act = (gltf) => { const clip = gltf.animations[0]; clip.tracks = clip.tracks.filter((t) => t.name.endsWith('.quaternion')); const a = mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); return a; };
        g.rig = { model, bones, mixer, walk: act(walk), run: act(run), t: this.t, x: null, z: null, speed: 0 };
    },

    // turn a bone about the creature's own left-to-right line, whatever way the bone's axes lie
    swingBone(g, bone, angle) {
        if (!bone) return;
        const side = new THREE.Vector3(1, 0, 0).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()));
        const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
        const turn = new THREE.Quaternion().setFromAxisAngle(side.applyQuaternion(parent.clone().invert()), angle);
        bone.quaternion.premultiply(turn);
    },

    animateWendigo(w) {
        const g = w.mesh, r = g.rig;
        if (!r) return;
        const dt = Math.min(0.1, Math.max(0, this.t - r.t));
        r.t = this.t;
        if (dt > 0) {
            const moved = r.x === null ? 0 : Math.hypot(w.x - r.x, w.z - r.z) / dt;
            r.speed += (Math.min(12, moved) - r.speed) * Math.min(1, dt * 8);
            r.x = w.x; r.z = w.z;
        }
        const running = Math.min(1, Math.max(0, (r.speed - 2.5) / 3));
        r.walk.setEffectiveWeight(r.speed > 0.15 ? 1 - running : 1);
        r.run.setEffectiveWeight(r.speed > 0.15 ? running : 0);
        r.walk.timeScale = r.speed > 0.15 ? Math.min(1.8, r.speed / 1.6) : 0.12;
        r.run.timeScale = Math.min(1.6, Math.max(0.6, r.speed / 6));
        r.mixer.update(dt);
        g.updateMatrixWorld(true);
        if (w.swipe > 0) {
            const u = Math.min(1, Math.max(0, 1 - w.swipe / (this.phase === 'fight' ? 1.0 : 0.7)));
            for (const [name, much] of [['LeftArm', 1.9], ['RightArm', 1.3]]) this.swingBone(g, r.bones[name], -much * u);
            this.swingBone(g, r.bones.Spine, 0.3 * u);
        }
        const pose = (names, angle) => { for (const n of names) this.swingBone(g, r.bones[n], angle); };
        this.prowl(w, dt, pose);
        if (w.leap) {
            // gathered in the air: arms thrown up, legs drawn under it, deepest at the top of the arc
            const h = Math.sin(Math.PI * Math.min(1, w.leap.t / w.leap.len));
            pose(['LeftArm', 'RightArm'], -2.1 * h);
            pose(['LeftUpLeg', 'RightUpLeg'], -1.0 * h);
            pose(['LeftLeg', 'RightLeg'], 1.5 * h);
            pose(['Spine'], 0.35 * h);
        }
        if (w.flinch > 0) { pose(['Spine', 'Spine02'], -1.6 * w.flinch); pose(['Head'], -1.8 * w.flinch); }
        // snagged on the branches, it doubles over
        if (w.stun > 0 && !w.leap) { pose(['Spine'], 0.55); pose(['Head'], 0.3); pose(['LeftArm', 'RightArm'], -0.4); }
        // running off maimed: bent low, the good arm clutched to the wound
        if (this.phase === 'fled') { pose(['Spine'], 0.5); pose(['RightArm'], -1.1); pose(['RightForeArm'], -1.3); }
    },

    // hunting, it goes down on all fours: back level, hands to the ground, head up and searching
    PROWL: { Hips: 0.6, Spine: 0.35, Spine01: 0.3, Spine02: 0.2, UpLeg: -1.3, Leg: 1.5, Foot: -0.75, Arm: -2.3, ForeArm: 0.25, neck: -0.8, Head: -0.75 },
    prowl(w, dt, pose) {
        const g = w.mesh, r = g.rig;
        const want = this.phase === 'maze' && !(w.swipe > 0) ? 1 : 0;
        r.low = (r.low || 0) + (want - (r.low || 0)) * Math.min(1, dt * 4);
        const k = r.low;
        const lowest = () => {
            g.updateMatrixWorld(true);
            const v = new THREE.Vector3();
            let y = Infinity;
            for (const n of ['LeftFoot', 'RightFoot', 'LeftHand', 'RightHand', 'LeftToeBase', 'RightToeBase']) if (r.bones[n]) y = Math.min(y, g.worldToLocal(r.bones[n].getWorldPosition(v)).y);
            return y;
        };
        if (r.floor === undefined) { r.model.position.y = 0; r.floor = lowest(); }
        r.model.position.y = 0;
        if (k < 0.01) return;
        const P = this.PROWL, feeding = w.feed > 0 ? 1 : 0;
        for (const name of ['Hips', 'Spine', 'Spine01', 'Spine02', 'neck', 'Head']) pose([name], P[name] * k);
        for (const part of ['UpLeg', 'Leg', 'Foot', 'Arm', 'ForeArm']) pose([`Left${part}`, `Right${part}`], P[part] * k);
        // head down over its kill, or swinging side to side for a scent
        if (feeding) pose(['neck', 'Head'], (0.55 + Math.sin(this.t * 9) * 0.18) * k);
        else if (r.speed < 0.4 && r.bones.neck) r.bones.neck.rotateY(Math.sin(this.t * 2.2) * 0.5 * k);
        r.model.position.y = r.floor - lowest();
        g.updateMatrixWorld(true);
    },

    // its own left arm, cut from the body as it is posed this instant
    severedArm(rig) {
        let mesh = null;
        rig.model.traverse((n) => { if (n.isSkinnedMesh) mesh = n; });
        if (!mesh) return null;
        const geo = mesh.geometry, index = geo.index, ids = geo.attributes.skinIndex, wts = geo.attributes.skinWeight, uv = geo.attributes.uv;
        rig.model.updateMatrixWorld(true);
        const gone = new Set(['LeftArm', 'LeftForeArm', 'LeftHand']);
        const mine = (v) => { let sum = 0; for (let k = 0; k < 4; k++) if (gone.has(mesh.skeleton.bones[ids.getComponent(v, k)]?.name)) sum += wts.getComponent(v, k); return sum > 0.5; };
        const pos = [], tex = [], p = new THREE.Vector3();
        for (let i = 0; i < (index ? index.count : geo.attributes.position.count); i += 3) {
            const tri = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
            if (!tri.every(mine)) continue;
            for (const v of tri) {
                p.fromBufferAttribute(geo.attributes.position, v);
                mesh.applyBoneTransform(v, p);
                p.applyMatrix4(mesh.matrixWorld);
                pos.push(p.x, p.y, p.z);
                if (uv) tex.push(uv.getX(v), uv.getY(v));
            }
        }
        if (!pos.length) return null;
        const cut = new THREE.BufferGeometry();
        cut.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        if (uv) cut.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
        cut.computeVertexNormals();
        cut.center();
        const skin = mesh.material.clone();
        skin.side = THREE.DoubleSide;
        const arm = new THREE.Mesh(cut, skin);
        // tip it over so it lies along the ground rather than standing as it hung
        cut.computeBoundingBox();
        const size = cut.boundingBox.getSize(new THREE.Vector3());
        if (size.y > Math.max(size.x, size.z)) cut.rotateZ(Math.PI / 2);
        cut.computeBoundingBox();
        arm.position.y = -cut.boundingBox.min.y;
        arm.castShadow = true;
        return arm;
    },

    moveWendigo(x, z, speed, dt) {
        const w = this.wendigo, dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz), go = Math.min(d, speed * dt);
        if (d > 0.01) { w.x += (dx / d) * go; w.z += (dz / d) * go; w.heading = Math.atan2(dx, dz); }
        return d - go;
    },
    drawWendigo() {
        const w = this.wendigo, m = w.mesh;
        m.position.set(w.x, this.ground(w.x, w.z) + w.y, w.z);
        m.rotation.y = w.heading;
        m.rotation.x = w.flinch > 0 ? -0.18 : 0;
        const reach = w.swipe > 0 ? -2.3 * Math.min(1, Math.max(0, 1 - w.swipe / (this.phase === 'fight' ? 1.0 : 0.7))) : Math.sin(this.t * 7) * 0.5;
        m.arms[0].rotation.x = reach; m.arms[1].rotation.x = w.swipe > 0 ? reach * 0.6 : -reach;
        this.animateWendigo(w);
    },

    // does a hedge stand between two points
    hidden(ax, az, bx, bz) {
        for (const b of this.hedges) {
            const u0 = (ax - b.cx) * b.ux + (az - b.cz) * b.uz, u1 = (bx - b.cx) * b.ux + (bz - b.cz) * b.uz;
            const f0 = (ax - b.cx) * b.fx + (az - b.cz) * b.fz, f1 = (bx - b.cx) * b.fx + (bz - b.cz) * b.fz;
            let lo = 0, hi = 1, hit = true;
            for (const [p, q, h] of [[u0, u1 - u0, b.halfW], [f0, f1 - f0, b.halfD]]) {
                if (Math.abs(q) < 1e-6) { if (Math.abs(p) > h) { hit = false; break; } continue; }
                const a = (-h - p) / q, c = (h - p) / q;
                lo = Math.max(lo, Math.min(a, c)); hi = Math.min(hi, Math.max(a, c));
                if (lo > hi) { hit = false; break; }
            }
            if (hit) return true;
        }
        return false;
    },

    // ---------- words and noises ----------
    ui() {
        if (this.el) return this.el;
        const el = this.el = document.createElement('div');
        el.id = 'df-opening';
        el.innerHTML = `<style>
body.df-in-opening #hud-root{visibility:hidden}
#df-opening{position:fixed;inset:0;z-index:70;pointer-events:none;font-family:Cinzel,Georgia,serif;color:#f4efe2}
#df-opening .say{position:absolute;left:50%;bottom:16%;transform:translateX(-50%);width:min(640px,86vw);background:rgba(8,9,11,.86);border:1px solid #6f675a;padding:12px 18px;font-size:17px;line-height:1.45;text-align:center}
#df-opening .say b{display:block;font-size:12px;letter-spacing:3px;color:#e0a35a;margin-bottom:4px}
#df-opening .goal{position:absolute;left:50%;top:11%;transform:translateX(-50%);font-size:14px;letter-spacing:2px;text-shadow:0 1px 4px #000;text-align:center}
#df-opening .fade{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .7s;display:flex;align-items:center;justify-content:center;font-size:24px;text-align:center;padding:30px}
#df-opening button{position:absolute;right:14px;bottom:14px;pointer-events:auto;background:rgba(8,9,11,.7);border:1px solid #6f675a;color:#b8b2a4;font:inherit;font-size:12px;padding:6px 12px;cursor:pointer}
#df-opening .fight{position:absolute;left:50%;top:17%;transform:translateX(-50%);width:min(340px,70vw);font-size:11px;letter-spacing:3px;text-align:center}
#df-opening .fight i{display:block;height:8px;border:1px solid #8d877a;margin:3px 0 8px}
#df-opening .fight u{display:block;height:100%;background:#d9481c}
#df-opening .keys{position:absolute;left:14px;bottom:14px;font-size:12px;color:#cfc8ba;text-shadow:0 1px 3px #000;letter-spacing:1px}
</style><div class="keys">WASD move &middot; Shift run &middot; J strike &middot; 0 auto-dodge &middot; E speak &middot; Q crouch, or slide while running</div><div class="goal"></div><div class="fight" hidden></div><div class="say" hidden></div><div class="fade"></div><button>Skip the opening</button>`;
        document.body.appendChild(el);
        document.body.classList.add('df-in-opening');
        el.querySelector('button').addEventListener('click', () => this.skip());
        return el;
    },
    say(who, line, seconds = 4.5) {
        const box = this.ui().querySelector('.say');
        box.hidden = false;
        box.innerHTML = `<b>${who.toUpperCase()}</b>${line}`;
        this.sayFor = seconds;
    },
    goal(text) { this.ui().querySelector('.goal').textContent = text; },
    fade(text, dark) { const f = this.ui().querySelector('.fade'); f.textContent = text; f.style.opacity = dark ? 1 : 0; },

    tone(f, d, type, v) { BetaSFX.tone?.(f, d, type, v); },
    sound(kind) {
        const run = (list) => list.forEach(([ms, f, d, type, v]) => this.after(ms / 1000, () => this.tone(f, d, type, v)));
        if (kind === 'powerdown') run([0, 1, 2, 3, 4, 5].map((i) => [i * 220, 190 - i * 27, 0.45, 'sine', 0.07 - i * 0.006]));
        if (kind === 'clash') run([[0, 1900, 0.04, 'square', 0.012], [130, 2400, 0.03, 'square', 0.01], [240, 1700, 0.05, 'square', 0.012]]);
        if (kind === 'thump') run([[0, 62, 0.3, 'sine', 0.2], [90, 45, 0.35, 'sine', 0.14]]);
        if (kind === 'crash') run([[0, 70, 0.6, 'sawtooth', 0.2], [30, 310, 0.3, 'square', 0.08], [90, 140, 0.5, 'sawtooth', 0.12]]);
        if (kind === 'scream') run([0, 1, 2, 3, 4, 5, 6].map((i) => [i * 80, 620 + (i % 2) * 260 - i * 40, 0.14, 'sawtooth', 0.1]));
        if (kind === 'music') run([[0, 392, 0.6, 'sine', 0.025], [420, 466, 0.6, 'sine', 0.022], [840, 587, 0.8, 'sine', 0.02]]);
        if (kind === 'shift') run([[0, 48, 1.6, 'sine', 0.22], [0, 96, 1.2, 'sawtooth', 0.08], [200, 880, 0.9, 'sine', 0.04]]);
    },
    after(seconds, fn) { this.timers.push({ left: seconds, fn }); },

    // ---------- the run of it ----------
    ready() {
        return typeof World3D !== 'undefined' && World3D.scene && World3D.playerKinematics && OldGrowth.kinds && Townsfolk.ready;
    },

    start() {
        if (this.active || this.waiting) return;
        this.waiting = true;
        this.ui(); this.fade('', true);
        GameState.activeModal = 'OPENING';
        const began = Date.now();
        const go = () => {
            if (!this.waiting) return;
            // without the models the stand-ins are plain shapes, but the story still runs
            if (!this.ready() && Date.now() - began < 45000) { setTimeout(go, 250); return; }
            this.waiting = false;
            this.begin();
        };
        go();
    },

    begin() {
        this.bind();
        this.active = true;
        this.t = 0; this.timers = []; this.folk = []; this.wounds = 0; this.strikeWait = 0; this.slide = 0; this.look = null; this.bleeding = false; this.said = new Set(); this.sayFor = 0; this.talked = 0;
        this.clockWas = GameState.clock;
        GameState.clock = 21;
        this.build();
        this.wendigo = this.makeWendigo();
        this.fire = [];
        const sun = World3D.sunLight, r = World3D.renderer;
        this.light = { color: sun.color.getHex(), intensity: sun.intensity, exposure: r.toneMappingExposure };
        sun.color.setHex(0xaab8ff); sun.intensity = 1.7; r.toneMappingExposure = 1.05;
        this.lamps = [[788, -6], [788, 6]].map(([s, t]) => {
            const p = this.at(s, t), l = new THREE.PointLight(0xffa858, 26, 22, 1.5);
            l.position.set(p.x, 4, p.z); this.group.add(l); return l;
        });
        this.party();
        this.teleport(783, 3, Math.atan2(this.U.x, this.U.z));
        GameState.activeModal = null;
        this.after(0.3, () => this.fade('', false));
    },

    teleport(s, t, heading) {
        const p = this.at(s, t);
        Object.assign(GameState, { x: p.x, z: p.z, vx: 0, vz: 0, vy: 0, y: 0, onGround: true, _dashTimer: 0, _lastWorldY: this.ground(p.x, p.z) });
        if (heading !== undefined) GameState.heading = heading;
        const pos = World3D.playerKinematics?.state?.pos;
        if (pos) { pos.x = p.x; pos.z = p.z; }
        if (OldGrowth.origin) OldGrowth.origin = null;
    },

    party() {
        this.phase = 'party';
        this.companion = this.person(785, 2, 'MERCHANT', 'Companion', null);
        this.companion.root.traverse((n) => { if (n.isSkinnedMesh) n.material.emissiveIntensity = 0.5; });
        const guest = (s, t, name, line) => this.person(s, t, 'CIVILIAN', name, [line]);
        this.guests = [
            guest(790, -5, 'Lady Orsolt', '"Good to see you again. We wondered if you would show your face."'),
            guest(794, 3, 'Master Fenn', '"Be seen tonight. A little exposure will do you no end of good."'),
            guest(781, -8, 'Widow Carrow', '"Bad luck passes. Now is the time to get things back in order."'),
            guest(792, 9, 'A guest', '"Have you seen the maze? One could lose a whole season in there."'),
            guest(797, -6, 'A guest', '"The house keeps its own barrier, you know. Old work. Nobody else has one."')
        ];
        this.servant = guest(779, 10, 'A servant', '"Excuse me. I am wanted elsewhere."');
        this.guards = [this.person(798, -3.5, 'GUARD', 'Door guard', ['"Enjoy your evening."']), this.person(798, 3.5, 'GUARD', 'Door guard', ['"Enjoy your evening."'])];
        this.say('Companion', '"There you are. Go and be seen. Speak to a few people." [E to speak]', 7);
        this.goal('Speak with the guests (0 of 3)');
        this.musicIn = 0;
    },

    interact() {
        if (this.phase !== 'party') return true;
        let best = null, near = 3;
        for (const f of this.folk) {
            const d = Math.hypot(f.actor.x - GameState.x, f.actor.z - GameState.z);
            if (f.lines && d < near) { near = d; best = f; }
        }
        if (!best) return true;
        best.actor.heading = Math.atan2(GameState.x - best.actor.x, GameState.z - best.actor.z);
        this.say(best.actor.name, best.lines[0]);
        if (this.guests.includes(best) && !best.said) {
            best.said = 1; this.talked++;
            this.goal(`Speak with the guests (${Math.min(3, this.talked)} of 3)`);
            if (this.talked >= 3) this.after(3.5, () => this.omen());
        }
        return true;
    },

    omen() {
        if (this.phase !== 'party') return;
        this.phase = 'omen';
        this.goal('');
        this.send(this.servant, 774, 13, 1.4);
        this.after(2.5, () => { this.sound('powerdown'); this.deviceLight.intensity = 0; this.device.material.emissiveIntensity = 0; });
        this.after(5, () => this.say('Companion', '"Did you hear something?"', 3));
        for (const [s, k] of [[6, 'clash'], [8.5, 'clash'], [10, 'thump'], [11.5, 'clash'], [13, 'thump'], [14.2, 'thump'], [15.2, 'thump']]) this.after(s, () => this.sound(k));
        this.after(14.5, () => this.say('Lady Orsolt', '"What on earth is at the door?"', 2.5));
        this.after(16.5, () => this.breach());
    },

    breach() {
        this.phase = 'breach';
        this.sound('crash');
        this.solids.splice(this.solids.indexOf(this.doorSolid), 1);
        this.doors.forEach((d, i) => { d.rotation.x = -1.45; const p = this.at(797, i ? 2.5 : -2.5); d.position.set(p.x, this.ground(p.x, p.z) + 0.3, p.z); });
        World3D._shakeIntensity = 0.5;
        const w = this.wendigo, p = this.at(804);
        w.x = p.x; w.z = p.z; w.mesh.visible = true;
        const centre = this.at(792);
        this.victims = [...this.guards, this.guests[1], this.guests[3], this.guests[0]];
        this.guards.forEach((g, i) => this.send(g, 795, i ? 2 : -2, 4));
        this.guests.forEach((g, i) => this.send(g, 779 + (i % 3) * 3, i % 2 ? 11 : -11, 3.2));
        this.send(this.servant, 772, 30, 3);
        this.moveWendigo(centre.x, centre.z, 1, 0.01);
        this.sound('scream');
        this.after(2.6, () => {
            this.say('Companion', '"We need to get out of here. The window. Now!"', 5);
            this.goal('Escape through the garden window  ·  Shift to run');
            this.send(this.companion, 778, 0, 4.5);
            this.solids.splice(this.solids.indexOf(this.windowSolid), 1);
            this.phase = 'window';
        });
    },

    jump() {
        this.phase = 'jump';
        GameState.activeModal = 'OPENING';
        this.sound('crash');
        this.pane.visible = false;
        World3D._shakeIntensity = 0.25;
        this.jumping = { t: 0 };
        World3D.playerKinematics?.triggerJump?.();
    },

    maze() {
        this.phase = 'maze';
        GameState.activeModal = null;
        this.grace = 5; // long enough to read the warning and get down
        this.companion.actor.x = this.at(771, 0).x; this.companion.actor.z = this.at(771, 0).z;
        this.along = 0;
        this.say('Companion', '"Into the hedges. Stay low and stay out of its sight." [Hold Q to crouch]', 7);
        this.hurt();
        this.after(8, () => { if (this.phase === 'maze') this.say('Companion', '"The glass opened my leg. I\'m leaving a trail... keep moving."', 5); });
        this.goal('Follow through the maze without being seen');
        // the house catches, and the thing comes out of it
        for (const [s, t] of [[777, -9], [777, 9], [786, -13], [794, -13], [776, -20], [776, 20]]) {
            const p = this.at(s, t), flame = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.4, 7), new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.85 }));
            flame.position.set(p.x, this.ground(p.x, p.z) + 5.4, p.z);
            this.group.add(flame); this.fire.push(flame);
        }
        this.lamps.forEach((l) => { l.color.setHex(0xff5a14); l.intensity = 90; l.distance = 60; l.position.y = 7; });
        this.victims = [];
        const w = this.wendigo, p = this.at(777);
        w.x = p.x; w.z = p.z; w.mesh.visible = true; w.leap = null; w.y = 0; w.spot = 0; w.feed = 0;
        w.trail = []; w.mind = null; w.printed = w.bled = null;
        this.paths = new Map();
        // two guests freeze beside the way; the rest scatter into the grounds
        const alive = this.guests.filter((g) => !g.down);
        this.runner = null;
        this.prey = alive.map((g, i) => {
            if (i < 2) {
                const c = this.way[Math.floor(this.way.length * (i ? 0.72 : 0.22))];
                const q = this.at(c.s, c.t + 1.1); g.actor.x = q.x; g.actor.z = q.z; g.goal = null;
            } else {
                const u = 708 + i * 13, t = (i % 2 ? 1 : -1) * 34, q = this.at(u + 20, t);
                g.actor.x = q.x; g.actor.z = q.z; this.send(g, u - 8, t, 2.4);
            }
            return g;
        });
    },

    // it stalks the way you came, slowly, and has to find you for itself (05u2_hunt_mind.js)
    stepHunt(dt) {
        const w = this.wendigo;
        const mind = w.mind || (w.mind = HuntMind.create('wendigo'));
        const trail = w.trail || (w.trail = []);
        // your footprints and your companion's blood are what it has to go on
        const mark = (x, z, key) => { const last = w[key]; if (!last || Math.hypot(x - last.x, z - last.z) > 1.2) trail.push(w[key] = { x, z }); };
        mark(GameState.x, GameState.z, 'printed');
        if (this.bleeding && this.companion && Math.hypot(this.companion.actor.x - GameState.x, this.companion.actor.z - GameState.z) < 7) mark(this.companion.actor.x, this.companion.actor.z, 'bled');
        this.grace = Math.max(0, (this.grace || 0) - dt);
        this.stepRunner();
        const d = Math.hypot(GameState.x - w.x, GameState.z - w.z);
        if (w.feed > 0) w.feed -= dt;
        const targets = [];
        if (this.grace <= 0) {
            targets.push(HuntMind.playerTarget());
            // someone else, close and in the open, is easier meat than you
            this.prey.forEach((f, i) => { if (!f.down) targets.push({ id: `guest${i}`, x: f.actor.x, z: f.actor.z, noise: 0, visible: 0, lure: f === this.runner ? 18 : 7, ref: f }); });
        }
        const walls = (ax, az, bx, bz) => this.hidden(ax, az, bx, bz);
        const was = mind.mode;
        const out = mind.step(dt, w, { targets, trail: this.grace > 0 ? null : trail, blocked: walls, memo: this.paths });
        if (out.speed > 0) this.moveWendigo(out.x, out.z, out.speed, dt);
        else w.heading += Math.atan2(Math.sin(out.face - w.heading), Math.cos(out.face - w.heading)) * Math.min(1, dt * 6);
        // for the look of it: how sure it is
        w.spot = out.mode === 'chase' ? 2 : 0;
        if (out.mode !== was) {
            if (out.mode === 'chase') { this.say('Companion', '"It sees you. Get behind a hedge!"', 2); this.sound('scream'); }
            else if (out.mode === 'investigate') this.say('Companion', '"Hold still. It heard something."', 2);
            else if (out.mode === 'search' && was === 'chase') this.say('Companion', '"It lost you. Stay low and move."', 2.5);
        }
        if (out.mode === 'lure') {
            const meat = out.target.ref;
            if (Math.hypot(meat.actor.x - w.x, meat.actor.z - w.z) < 1.6) this.kill(meat);
        } else if ((out.mode === 'chase' && d < 2) || (out.mode === 'feed' && d < 2.5)) this.caught();
    },

    kill(f) {
        const w = this.wendigo;
        f.down = true; f.goal = null;
        w.feed = 7;
        w.mind?.feed(7);
        this.sound('scream'); this.after(0.4, () => this.sound('thump'));
        // the first time, you cannot help looking: the view swings to it and back
        if (!this.said.has('look')) {
            this.said.add('look');
            this.look = { x: f.actor.x, z: f.actor.z, left: 2.8, k: 0 };
            GameState.activeModal = 'OPENING';
            GameState.vx = GameState.vz = 0;
        }
        if (this.dripGeo) for (let i = 0; i < 14; i++) this.drip(f.actor.x + Math.random() * 2 - 1, f.actor.z + Math.random() * 2 - 1, 0.2 + Math.random() * 0.35);
        if (!this.said.has('fed')) { this.said.add('fed'); this.say('Companion', '"Don\'t look back. It\'s feeding... that buys us time."', 4); }
    },

    // where the view is drawn to, and how far it has swung there
    camera(dt) {
        const L = this.look;
        if (!L) return null;
        L.k += ((L.left > 0 ? 1 : 0) - L.k) * Math.min(1, dt * 5);
        if (L.left <= 0 && L.k < 0.02) { this.look = null; return null; }
        return L;
    },

    stepLook(dt) {
        const L = this.look;
        if (!L || L.left <= 0) return;
        L.left -= dt;
        if (L.left <= 0 && GameState.activeModal === 'OPENING' && this.phase === 'maze') GameState.activeModal = null;
    },

    // halfway through, one of the guests loses their head and bolts back past you, into its jaws
    stepRunner() {
        const mid = Math.floor(this.way.length / 2);
        if (!this.runner && this.along >= mid) {
            const from = Math.min(this.way.length - 1, this.along + 3), c = this.way[from];
            const f = this.person(c.s, c.t, 'CIVILIAN', 'A guest', null);
            f.path = this.way.slice(Math.max(0, mid - 6), from).reverse().map((p) => this.at(p.s, p.t));
            f.speed = 5.2;
            this.runner = f;
            this.prey.push(f);
            this.sound('scream');
            this.say('A guest', '"Out of my way! MOVE!"', 2.5);
            this.after(2.6, () => { if (this.phase === 'maze' && !f.down) this.say('Companion', '"No! Not that way!"', 3); });
        }
        const f = this.runner;
        if (!f || f.down || f.goal) return;
        // back along the passages, and then blindly on to where it waits
        f.goal = f.path.shift() || { x: this.wendigo.x, z: this.wendigo.z };
    },

    // the window glass cut your companion: what follows you has something to follow
    hurt() {
        this.bleeding = true;
        this.dripGeo = new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2);
        this.dripMat = new THREE.MeshBasicMaterial({ color: 0x800406, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
        this.drips = 0; this.dripAt = null; this.dripWait = 0;
        this.wound = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xa80808 }));
        this.wound.scale.set(1, 1.7, 1);
        this.group.add(this.wound);
        this.trailInit();
    },

    drip(x, z, size) {
        if (this.drips >= 300) return;
        this.drips++;
        const m = new THREE.Mesh(this.dripGeo, this.dripMat);
        m.position.set(x, this.surface(x, z), z);
        m.scale.set(size, 1, size * (0.6 + Math.random() * 0.5));
        m.rotation.y = Math.random() * 6.3;
        this.group.add(m);
    },

    // one long ribbon of the strip, laid down behind your companion a stride at a time
    trailInit() {
        const MAX = 900, g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 18), 3));
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(MAX * 12), 2));
        g.setDrawRange(0, 0);
        const tex = new THREE.TextureLoader().load(BLOOD_STRIP);
        tex.wrapS = THREE.RepeatWrapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 });
        this.ribbon = new THREE.Mesh(g, mat);
        this.ribbon.frustumCulled = false;
        this.ribbonAt = 0; this.ribbonRun = 0; this.ribbonEdge = null;
        this.group.add(this.ribbon);
    },

    lay(from, to) {
        const g = this.ribbon.geometry, i = this.ribbonAt;
        const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz);
        if (i >= 900 || d < 0.01 || d > 4) { this.ribbonEdge = null; return; }
        const nx = -dz / d * 0.7, nz = dx / d * 0.7;
        const edge = (p, u) => [1, -1].map((k) => ({ x: p.x + nx * k, y: this.surface(p.x + nx * k, p.z + nz * k), z: p.z + nz * k, u, v: k > 0 ? 1 : 0 }));
        const [a, b] = this.ribbonEdge || edge(from, this.ribbonRun);
        this.ribbonRun += d / 9;
        const [c, e] = edge(to, this.ribbonRun);
        [a, b, c, c, b, e].forEach((p, n) => {
            g.attributes.position.setXYZ(i * 6 + n, p.x, p.y, p.z);
            g.attributes.uv.setXY(i * 6 + n, p.u, p.v);
        });
        this.ribbonEdge = [c, e];
        this.ribbonAt++;
        g.setDrawRange(0, this.ribbonAt * 6);
        g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true;
    },

    bleed(dt) {
        const c = this.companion.actor, last = this.dripAt;
        const ahead = Math.sin(c.heading || 0), side = Math.cos(c.heading || 0);
        this.wound.position.set(c.x + side * 0.2, this.ground(c.x, c.z) + 0.8, c.z - ahead * 0.2);
        this.dripWait -= dt;
        if (!last || Math.hypot(c.x - last.x, c.z - last.z) > 0.65) {
            this.dripAt = { x: c.x, z: c.z };
            if (last) this.lay(last, this.dripAt);
        } else if (this.dripWait <= 0) {
            // standing still, it pools
            this.dripWait = 1.6;
            this.drip(c.x + Math.random() * 0.5 - 0.25, c.z + Math.random() * 0.5 - 0.25, 0.1 + Math.random() * 0.12);
        }
    },

    // your companion walks the true way, and waits if you fall behind
    lead(dt, speed) {
        const c = this.companion.actor, next = this.way[this.along];
        if (!next || Math.hypot(c.x - GameState.x, c.z - GameState.z) > 7) return;
        const p = this.at(next.s, next.t), dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
        if (d < 0.4) { this.along++; return; }
        this.companion.goal = p; this.companion.speed = speed;
    },

    breakOut() {
        this.phase = 'break';
        this.say('Companion', '"No more cover. The Capital is close. RUN!"', 4);
        this.goal('Run for the Capital  ·  Shift to sprint  ·  Q to slide');
        const w = this.wendigo, p = this.at(740, this.local(GameState.x, GameState.z).t);
        w.x = p.x; w.z = p.z; w.y = 0; w.leap = null;
        this.sound('scream');
        this.crumbs = [{ x: GameState.x, z: GameState.z }];
        this.checkpoint = 694;
        this.phase = 'chase';
    },

    stepChase(dt) {
        const w = this.wendigo, me = this.local(GameState.x, GameState.z);
        const last = this.crumbs[this.crumbs.length - 1];
        if (Math.hypot(GameState.x - last.x, GameState.z - last.z) > 1.5) this.crumbs.push({ x: GameState.x, z: GameState.z });
        if (me.s < 560 && this.checkpoint > 570) this.checkpoint = 560;
        if (me.s < 448 && this.phase === 'chase') {
            this.phase = 'wheat'; this.checkpoint = 448;
            this.say('Companion', '"The wheat! Straight through it, do not stop!"', 3.5);
        }
        const c = this.companion.actor, ahead = this.local(c.x, c.z);
        const aim = Math.min(me.s - 6, ahead.s - 4), goal = this.at(Math.max(330, aim), aim > 450 ? this.trail(aim) : 0);
        this.companion.goal = goal; this.companion.speed = Math.hypot(c.x - goal.x, c.z - goal.z) > 9 ? 9 : 6.4;
        if (w.stun > 0) { w.stun -= dt; return; }
        const gap = Math.hypot(GameState.x - w.x, GameState.z - w.z), before = this.local(w.x, w.z).s;
        const speed = gap > 26 ? 9 : (gap > 9 ? 5.9 : 5.2);
        const to = this.crumbs[0] || { x: GameState.x, z: GameState.z };
        if (w.swipe > 0) {
            w.swipe -= dt;
            this.moveWendigo(GameState.x, GameState.z, 4, dt);
            if (w.swipe <= 0) {
                if (Math.hypot(GameState.x - w.x, GameState.z - w.z) < 2.6 && !(this.slide > 0)) this.caught();
                else w.stun = 0.6;
            }
        } else {
            if (this.moveWendigo(to.x, to.z, speed, dt) < 0.3 && this.crumbs.length > 1) this.crumbs.shift();
            if (gap < 3.2) w.swipe = 0.7;
        }
        const now = this.local(w.x, w.z).s;
        // arches and low branches were not made for something that size
        if (this.snags.some((s) => before > s && now <= s)) { w.stun = 1.3; this.sound('crash'); World3D._shakeIntensity = 0.2; }
    },

    barrier() {
        this.phase = 'barrier';
        GameState.activeModal = 'OPENING';
        this.goal('');
        this.ui().querySelector('.say').hidden = true;
        const me = this.local(GameState.x, GameState.z);
        this.teleport(344.5, me.t, Math.atan2(-this.U.x, -this.U.z));
        World3D.playerKinematics?.triggerJump?.();
        const w = this.wendigo, p = this.at(349.5, me.t);
        w.x = p.x; w.z = p.z; w.swipe = 0.7; w.stun = 0; w.heading = Math.atan2(-this.U.x, -this.U.z); w.mesh.visible = true;
        const c = this.at(338, me.t + 2);
        this.companion.actor.x = c.x; this.companion.actor.z = c.z; this.companion.goal = null;
        this.slow = 2.6;
    },

    shift() {
        this.phase = 'shift';
        this.sound('shift');
        const flash = document.createElement('div');
        flash.style.cssText = 'position:absolute;inset:0;background:#ffd9a0;opacity:.85;transition:opacity 1.8s';
        this.ui().appendChild(flash);
        this.after(0.35, () => { flash.style.opacity = 0; });
        this.after(2.4, () => flash.remove());
        const p = this.at(this.BARRIER + 6);
        const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 30, 48, 1, true),
            new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
        wall.position.set(p.x, 8, p.z);
        this.group.add(wall);
        this.wave = { mesh: wall, t: 0 };
        this.after(0.8, () => { this.wendigo.mesh.visible = false; });
        this.after(3.2, () => this.say('Companion', '"...It\'s gone. All of it. Just a quiet night."', 4.5));
        this.after(8, () => this.finish('The Shift took whatever was not where it should be.'));
    },

    // ---------- standing your ground ----------
    // Strike it and it turns on you. Drive it to half its strength and it flees; you keep the name and lose an arm.
    FIGHT: ['window', 'maze', 'chase', 'wheat'],
    REACH: 3.2,

    playerStrike() {
        const w = this.wendigo;
        if (this.strikeWait > 0 || GameState.activeModal) return false;
        if (!this.FIGHT.includes(this.phase) && this.phase !== 'fight') return true;
        this.strikeWait = 0.75;
        World3D.triggerPlayerAttack?.();
        BetaSFX.playSwing?.(0.9, true);
        const d = Math.hypot(w.x - GameState.x, w.z - GameState.z);
        if (!w.mesh.visible || d > (this.phase === 'fight' ? this.REACH : 4.5)) return true;
        if (this.phase !== 'fight') this.fight();
        GameState.heading = Math.atan2(w.x - GameState.x, w.z - GameState.z);
        // a blow struck while it recovers from a swing bites far deeper
        w.hp -= w.recover > 0 ? 7 : 3;
        w.flinch = 0.18;
        this.after(0.3, () => this.sound('thump'));
        this.bars2();
        if (w.hp <= 50) this.fled();
        return true;
    },

    fight() {
        const w = this.wendigo;
        this.before = this.phase;
        this.phase = 'fight';
        w.hp ??= 100;
        this.wounds ??= 0;
        w.swipe = 0; w.recover = 0.6; w.stun = 0; w.leap = null; w.y = 0; w.spot = 0; w.feed = 0;
        w.mind?.hurt(GameState.x, GameState.z);
        this.companion.goal = null;
        this.sound('scream');
        this.goal('Cut it down to half its strength, or run');
        this.say('Companion', '"Are you mad? Watch its arms. Strike when it has swung!" [J to strike, Q to dodge]', 4);
        this.bars2();
    },

    bars2() {
        const el = this.ui().querySelector('.fight'), w = this.wendigo;
        el.hidden = false;
        el.innerHTML = `THE WENDIGO<i><u style="width:${Math.max(0, w.hp)}%"></u></i>YOU<i><u style="width:${(4 - this.wounds) * 25}%"></u></i>`;
    },

    stepFight(dt) {
        const w = this.wendigo, dx = GameState.x - w.x, dz = GameState.z - w.z, d = Math.hypot(dx, dz);
        // running from it ends the fight; what you took from it stays taken
        if (d > 14) {
            this.phase = this.before;
            this.ui().querySelector('.fight').hidden = true;
            this.crumbs = [{ x: GameState.x, z: GameState.z }];
            return;
        }
        w.flinch = Math.max(0, (w.flinch || 0) - dt);
        if (w.swipe > 0) {
            w.swipe -= dt;
            if (w.swipe <= 0.3 && !w.read) {
                w.read = true;
                if (Math.hypot(GameState.x - w.x, GameState.z - w.z) < 3.0 && !World3D.playerKinematics?.state?.dodge?.active) w.missed = AutoDodge.try({ x: w.x, z: w.z, name: 'its claws' });
            }
            if (w.swipe <= 0) {
                w.swipe = 0; w.recover = 1.2;
                if (Math.hypot(GameState.x - w.x, GameState.z - w.z) < 3.0 && !(this.slide > 0) && !w.missed && !World3D.playerKinematics?.state?.dodge?.active) {
                    this.wounds++;
                    World3D._shakeIntensity = 0.45;
                    this.sound('crash');
                    this.bars2();
                    if (this.wounds >= 4) this.infirmary(false);
                }
            }
            return;
        }
        w.heading = Math.atan2(dx, dz);
        if (w.recover > 0) { w.recover -= dt; return; }
        if (d > 2.6) this.moveWendigo(GameState.x, GameState.z, 4.6, dt);
        else { w.swipe = 1.0; w.read = w.missed = false; this.sound('clash'); }
    },

    fled() {
        const w = this.wendigo;
        this.phase = 'fled';
        this.ui().querySelector('.fight').hidden = true;
        this.goal('');
        this.sound('scream');
        this.sound('crash');
        World3D._shakeIntensity = 0.6;
        const arm = w.mesh.arms[1];
        const rig = w.mesh.rig;
        let lost = rig && this.severedArm(rig);
        const lay = this.ground(GameState.x, GameState.z);
        if (lost) lost.position.set(GameState.x + 1.2, lay + lost.position.y + 0.05, GameState.z + 0.6);
        else {
            // the stand-in shapes, if the model has not unpacked
            lost = arm.clone();
            lost.traverse((n) => { n.visible = true; });
            lost.position.set(GameState.x + 1.2, lay + 0.15, GameState.z + 0.6);
            lost.rotation.set(0, 0, Math.PI / 2);
        }
        this.group.add(lost);
        this.severed = lost;
        arm.visible = false;
        rig?.bones.LeftArm?.scale.setScalar(0.001);
        const me = this.local(GameState.x, GameState.z), away = this.at(me.s + 40, me.t + 25);
        this.flee = away;
        w.swipe = 0;
        this.say('Companion', '"You took its arm! It\'s running... Don\'t look at yours. Stay with me!"', 5);
        this.after(4.5, () => this.infirmary(true));
    },

    // the reward and the price of standing against it
    champion() {
        GameState.title = 'Slayer of the Wendigos';
        GameState.lostArm = true;
        if (GameState.limbs) GameState.limbs.L_ARM = -100;
        for (const id of ['MELEE_ATT', 'MELEE_DEF', 'SURVIVAL']) {
            const skill = SkillEngine.getSkill(id);
            if (skill) skill.points = Math.min(200, (skill.points || 0) + 15);
        }
        this.keepArm();
        GameState.bleedingLimbs = 0;
    },

    // called every frame, in and out of the opening, so a saved character stays as they were left
    keepArm() {
        if (!GameState.lostArm) return;
        const pk = World3D.playerKinematics;
        if (!pk) return;
        if (!pk.state.damage?.limbs?.L_ARM?.severed) pk.severLimb?.('L_ARM', { cauterized: true, scene: null });
        const model = pk.state.glbTarget?.model;
        if (!model) return;
        if (this.armModel !== model) {
            this.armModel = model;
            this.armBone = null;
            model.traverse((n) => { if (!this.armBone && n.isBone && /left(fore)?arm$/i.test(n.name) && !/fore/i.test(n.name)) this.armBone = n; });
        }
        this.armBone?.scale.setScalar(0.001);
    },

    infirmary(won) {
        this.phase = 'infirmary';
        GameState.activeModal = 'OPENING';
        this.sound('crash');
        this.goal('');
        this.ui().querySelector('.say').hidden = true;
        this.ui().querySelector('.fight').hidden = true;
        this.fade(won ? 'The dark takes you.' : 'You never stood a chance.', true);
        this.after(3, () => this.fade(won ? 'You wake in the Citadel Infirmary, an arm short and no longer nobody.' : 'You wake in the Citadel Infirmary.', true));
        this.after(7, () => {
            let spot = null;
            World3D.scene.traverse((n) => { if (!spot && /Town_13_PlagueInfirmary/.test(n.name)) spot = n.getWorldPosition(new THREE.Vector3()); });
            let x = spot ? spot.x : 0, z = spot ? spot.z + 9 : 14;
            const grid = typeof Townsfolk !== 'undefined' && Townsfolk.grid, cell = grid ? Townsfolk.freeCell(x, z) : -1;
            if (cell >= 0) { const R = Townsfolk.REACH; x = (cell % (R * 2)) + 0.5 - R; z = Math.floor(cell / (R * 2)) + 0.5 - R; }
            if (won) this.champion();
            this.finish(won ? 'You are named Slayer of the Wendigos. Your blade, your guard and your instincts are stronger for it.' : '', { x, z, clock: 8 });
        });
    },

    // being caught never sends you back: you come to in the next part of the escape
    caught() {
        if (this.phase === 'caught') return;
        const from = this.phase;
        this.phase = 'caught';
        GameState.activeModal = 'OPENING';
        this.sound('crash');
        this.fade('It has you.', true);
        this.after(1.8, () => {
            const w = this.wendigo;
            w.swipe = 0; w.stun = 0; w.spot = 0; w.leap = null; w.y = 0;
            GameState.activeModal = null;
            if (from === 'maze') { this.resume(694); this.breakOut(); }
            else if (from === 'chase') {
                this.resume(448);
                this.phase = 'wheat'; this.checkpoint = 448;
                this.say('Companion', '"Up! Through the wheat, do not stop!"', 3.5);
            } else {
                this.resume(this.BARRIER + 3);
                this.barrier();
            }
            this.fade('', false);
        });
    },
    // you, your companion and the thing behind you, set down further along the way
    resume(s) {
        const t = this.trail(s);
        this.teleport(s, t, Math.atan2(-this.U.x, -this.U.z));
        const p = this.at(s - 5, this.trail(s - 5)); this.companion.actor.x = p.x; this.companion.actor.z = p.z; this.companion.goal = null;
        const q = this.at(s + 24, this.trail(s + 24)); this.wendigo.x = q.x; this.wendigo.z = q.z;
        this.crumbs = [{ x: GameState.x, z: GameState.z }];
    },

    // ---------- every frame, in place of the rest of the world's day ----------
    step(dt) {
        if (!this.active) return;
        if (this.bleeding) this.bleed(dt);
        this.stepLook(dt);
        if (this.slow > 0) {
            this.slow -= dt;
            const w = this.wendigo;
            w.swipe = Math.max(0.02, w.swipe - dt * 0.28);
            this.veil.material.opacity = 0.16 + (w.swipe < 0.25 ? 0.6 : 0);
            if (w.swipe < 0.25 && !this.said.has('clang')) { this.said.add('clang'); this.sound('clash'); this.sound('thump'); World3D._shakeIntensity = 0.45; }
            if (this.slow <= 0) {
                w.swipe = 0; this.veil.material.opacity = 0.16;
                this.sound('scream');
                this.after(1.6, () => this.shift());
            }
        }
        this.t += dt;
        for (let i = 0; i < this.timers.length; i++) {
            const tm = this.timers[i];
            tm.left -= dt;
            if (tm.left <= 0) { this.timers.splice(i--, 1); tm.fn(); if (!this.active) return; }
        }
        if (this.sayFor > 0 && (this.sayFor -= dt) <= 0) this.ui().querySelector('.say').hidden = true;
        // fear carries you: the opening is never lost for want of breath
        GameState.ward = Math.max(GameState.ward || 0, (GameState.maxWard || 100) * 0.6);
        GameState._staminaExhausted = false;
        if (this.slide > 0) this.slide -= dt;
        if (this.strikeWait > 0) this.strikeWait -= dt;
        if (this.phase === 'fight') {
            this.stepFight(dt);
            const at = this.local(GameState.x, GameState.z);
            if (this.phase === 'fight' && at.s < this.BARRIER + 3 && at.s > 300) { this.ui().querySelector('.fight').hidden = true; this.barrier(); }
        }
        if (this.phase === 'fled') this.moveWendigo(this.flee.x, this.flee.z, 11, dt);
        const me = this.local(GameState.x, GameState.z);

        if (this.phase === 'party' && (this.musicIn -= dt) <= 0) { this.sound('music'); this.musicIn = 4.2; }
        if (this.phase === 'breach' || this.phase === 'window') {
            const w = this.wendigo, prey = this.victims.find((f) => !f.down);
            if (prey) {
                if (this.moveWendigo(prey.actor.x, prey.actor.z, 2.6, dt) < 1.6) { w.stun += dt; if (w.stun > 1.8) { prey.down = true; w.stun = 0; this.sound('scream'); } }
            } else if (this.phase === 'window') {
                this.moveWendigo(GameState.x, GameState.z, 2.2, dt);
                if (Math.hypot(w.x - GameState.x, w.z - GameState.z) < 1.6) { this.teleport(786, 0); const p = this.at(799); w.x = p.x; w.z = p.z; this.say('Companion', '"Stay away from it! The window!"', 3); }
            }
            if (this.phase === 'window' && me.s < 777.2 && Math.abs(me.t) < 2.4) this.jump();
        }
        if (this.phase === 'jump') {
            const j = this.jumping;
            j.t = Math.min(1, j.t + dt / 0.8);
            const s = 777 - 9 * j.t, p = this.at(s, 0);
            GameState.x = p.x; GameState.z = p.z; GameState.y = Math.sin(j.t * Math.PI) * 1.4;
            if (j.t >= 1) { GameState.y = 0; this.maze(); }
        }
        if (this.phase === 'maze') {
            this.lead(dt, GameState._crouched ? 2.2 : 3.2);
            this.stepHunt(dt);
            if (!this.said.has('hint') && Math.hypot(GameState.x - this.at(770, 9).x, GameState.z - this.at(770, 9).z) < 3.2) {
                this.said.add('hint');
                this.say('The dead barrier stone', 'Scratched low on the stone: a wheat stalk wound round a cleaver.', 5);
            }
            if (this.phase === 'maze' && me.s < this.MAZE_S - 1) this.breakOut();
        }
        if (this.phase === 'chase' || this.phase === 'wheat') {
            this.stepChase(dt);
            if ((this.phase === 'chase' || this.phase === 'wheat') && me.s < this.BARRIER + 3) this.barrier();
        }
        if (this.wave) {
            const v = this.wave;
            v.t += dt;
            v.mesh.scale.set(1 + v.t * 55, 1, 1 + v.t * 55);
            v.mesh.material.opacity = Math.max(0, 0.7 - v.t * 0.35);
            if (v.t > 2) { this.group.remove(v.mesh); this.wave = null; }
        }
        for (const f of this.fire) f.scale.set(1, 0.8 + Math.abs(Math.sin(this.t * 9 + f.position.x)) * 0.5, 1);
        this.stepFolk(dt);
        this.drawWendigo();
    },

    bind() {
        if (this.bound) return;
        this.bound = true;
        window.addEventListener('keydown', (e) => {
            if (!this.active || e.code !== 'KeyQ' || this.phase === 'fight') return;
            e.preventDefault(); e.stopImmediatePropagation();
            if (!e.repeat && GameState._sprinting) { this.slide = 0.75; GameState._dashTimer = 0.22; }
            GameState._crouched = true;
        }, true);
        window.addEventListener('keyup', (e) => { if (e.code === 'KeyQ') GameState._crouched = false; });
    },

    // ---------- the end ----------
    skip() {
        if (this.waiting) { this.waiting = false; GameState.openingPending = false; this.fade('', false); GameState.activeModal = null; this.el.remove(); this.el = null; document.body.classList.remove('df-in-opening'); SaveSystem.save(true); return; }
        if (this.active) this.finish('', { x: 0, z: 14, clock: 8 });
    },

    finish(line, at) {
        const w = this.wendigo;
        // a wounded Wendigo is certain to turn Berserker and be met again among Korvan's ranks
        if (w && w.hp < 100) GameState.markedWendigo = { mark: w.hp <= 50 ? 'severed_arm' : 'scar', destiny: 'BERSERKER', ranks: 'KORVAN', met: false };
        const sun = World3D.sunLight;
        sun.color.setHex(this.light.color); sun.intensity = this.light.intensity;
        World3D.renderer.toneMappingExposure = this.light.exposure;
        World3D.scene.remove(this.group);
        if (World3D.crowMesh) World3D.crowMesh.visible = true;
        this.group.traverse((n) => { if (n.isMesh && !n.isSkinnedMesh) n.geometry.dispose(); });
        this.active = false; this.phase = null; this.slow = 0; this.wave = null; this.timers = [];
        this.solids = []; this.bars = []; this.hedges = []; this.folk = []; this.fire = [];
        GameState._crouched = false;
        GameState.activeModal = null;
        GameState.openingPending = false;
        if (at) { this.teleport0(at.x, at.z); GameState.clock = at.clock; }
        OldGrowth.origin = null;
        this.el.remove(); this.el = null;
        document.body.classList.remove('df-in-opening');
        SaveSystem.save(true);
        if (line) BetaUI.toast(line);
    },
    teleport0(x, z) {
        Object.assign(GameState, { x, z, vx: 0, vz: 0, vy: 0, y: 0, onGround: true, _lastWorldY: this.ground(x, z), heading: Math.PI });
        const pos = World3D.playerKinematics?.state?.pos;
        if (pos) { pos.x = x; pos.z = z; }
    }
};
if (typeof window !== 'undefined') window.Opening = Opening;
