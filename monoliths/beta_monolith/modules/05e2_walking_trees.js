// The deep wood does not stay where you left it. A redwood that nobody can see creeps toward the way you
// came, a little at a time, and faster when you are bleeding. Nothing moves in the picture. Only trees shift,
// never so close to one another that a body cannot pass, and never onto roads, villages or the Capital.
const WalkingTrees = {
    SPEED: 0.8,         // metres a second, unseen
    BLOODED: 2.4,       // while a wound is open
    ROAM: 14,           // how far from where it grew
    GAP: 3,             // clear ground always left between two trunks
    trail: [], moved: new Map(), told: false, sendAt: 0, frustumAt: null,

    PATCHES: 260,      // churned soil kept on the ground at once
    SOIL_FADE: 35,     // seconds for a patch to heal, counted from when it is first seen
    ROOTED: 12,        // trees that can show their roots at once
    soil: [], roots: new Map(), marks: null,

    // churned earth: a soft-edged dark smear with furrows dragged along it, clods and snapped rootlets
    soilTexture() {
        const c = document.createElement('canvas'); c.width = 256; c.height = 128;
        const g = c.getContext('2d'), rnd = (i, k) => OldGrowth.hash(i, k, 91);
        for (let i = 0; i < 520; i++) {
            const a = rnd(i, 1) * Math.PI * 2, d = Math.sqrt(rnd(i, 2));
            const x = 128 + Math.cos(a) * d * 112, y = 64 + Math.sin(a) * d * 48, v = rnd(i, 3);
            g.fillStyle = v > 0.88 ? 'rgba(104,80,56,.7)' : v > 0.45 ? 'rgba(62,43,28,.42)' : 'rgba(34,22,14,.45)';
            g.beginPath(); g.ellipse(x, y, 3 + rnd(i, 4) * 9, 2 + rnd(i, 5) * 5, rnd(i, 6) * 3, 0, Math.PI * 2); g.fill();
        }
        g.lineCap = 'round';
        // short broken drag marks at odd angles, never a ruled line
        for (let k = 0; k < 16; k++) {
            const x = 45 + rnd(k, 7) * 140, y = 30 + rnd(k, 8) * 68, len = 16 + rnd(k, 9) * 40, bend = (rnd(k, 10) - 0.5) * 24;
            g.strokeStyle = k % 4 ? 'rgba(10,6,3,.7)' : 'rgba(112,88,62,.6)';
            g.lineWidth = 1.5 + rnd(k, 11) * 3.5; g.beginPath(); g.moveTo(x, y);
            g.quadraticCurveTo(x + len / 2, y + bend, x + len, y + bend * 0.3); g.stroke();
        }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
        return t;
    },

    // one root, seven metres along +x, twisting: humped out of the ground and tapering to a tip that digs back in
    rootGeometry() {
        const curve = new THREE.CatmullRomCurve3([[0, 1.3, 0], [1.1, 0.95, 0.9], [2.4, 0.15, -0.5], [3.6, 0.9, -0.8], [4.7, 0.25, 0.7], [5.9, 0.6, 0.2], [7, -0.15, -0.5]].map((p) => new THREE.Vector3(...p)));
        const SEG = 40, SIDES = 6, geo = new THREE.TubeGeometry(curve, SEG, 0.34, SIDES, false);
        const p = geo.getAttribute('position'), v = new THREE.Vector3();
        for (let i = 0; i <= SEG; i++) {
            const mid = curve.getPointAt(i / SEG), thin = 1 - 0.85 * (i / SEG);
            for (let j = 0; j <= SIDES; j++) {
                const n = i * (SIDES + 1) + j;
                v.fromBufferAttribute(p, n).sub(mid).multiplyScalar(thin).add(mid);
                p.setXYZ(n, v.x, v.y, v.z);
            }
        }
        geo.computeVertexNormals();
        return geo;
    },

    build(world) {
        if (this.marks) return;
        const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
        this.fade = new THREE.InstancedBufferAttribute(new Float32Array(this.PATCHES), 1);
        flat.setAttribute('aFade', this.fade);
        const mat = new THREE.MeshLambertMaterial({ map: this.soilTexture(), side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
        mat.onBeforeCompile = (shader) => {
            shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFade;\nvarying float vFade;')
                .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade;');
            shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;')
                .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vFade;');
        };
        const soil = new THREE.InstancedMesh(flat, mat, this.PATCHES);
        const roots = new THREE.InstancedMesh(this.rootGeometry(), new THREE.MeshLambertMaterial({ color: 0x7d5a3c, emissive: 0x140c06, side: THREE.DoubleSide }), this.ROOTED * 7);
        soil.frustumCulled = roots.frustumCulled = false;
        soil.count = roots.count = 0;
        this.marks = new THREE.Group(); this.marks.name = 'walking_trees';
        this.marks.add(soil, roots);
        world.scene.add(this.marks);
        this.soilMesh = soil; this.rootMesh = roots; this.next = 0;
    },

    inView(x, z) {
        const p = (this.probe ||= new THREE.Vector3()), cam = World3D.camera;
        p.set(x, World3D.sampleGroundHeight?.(x, z) || 0, z).project(cam);
        return p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1;
    },

    // a tree has just shifted by (ux, uz): tear up the ground it left and send roots out ahead
    trace(world, t, ux, uz) {
        this.build(world);
        const root = this.roots.get(t.key) || { seen: 0 };
        root.ux = ux; root.uz = uz; root.seen = 0;
        this.roots.delete(t.key); this.roots.set(t.key, root);
        if (this.roots.size > this.ROOTED) this.roots.delete(this.roots.keys().next().value);
        if (t.last && Math.hypot(t.x - t.last.x, t.z - t.last.z) < 1.3) return;
        t.last = { x: t.x, z: t.z };
        const i = this.next, d = (this.dummy ||= new THREE.Object3D()), jig = OldGrowth.hash(i, 5, 3) - 0.5;
        this.next = (this.next + 1) % this.PATCHES;
        // under the trailing edge of the roots, where it shows once the tree has moved on
        const x = t.x - ux * t.r * 0.9, z = t.z - uz * t.r * 0.9;
        d.position.set(x, (world.sampleGroundHeight?.(x, z) || 0) + 0.07 + (i % 7) * 0.003, z);
        d.rotation.set(0, Math.atan2(-uz, ux) + jig * 0.5, 0);
        d.scale.set((t.r * 1.2 + 1.5) * (1 + jig * 0.4), 1, (t.r * 1.1 + jig * 2) * (i % 2 ? 1 : -1));
        d.updateMatrix();
        this.soilMesh.setMatrixAt(i, d.matrix);
        this.soilMesh.count = Math.max(this.soilMesh.count, i + 1);
        this.soilMesh.instanceMatrix.needsUpdate = true;
        this.soil[i] = { x, z, seen: 0, left: 1 };
        this.fade.array[i] = 1; this.fade.needsUpdate = true;
    },

    // heal the soil that has been looked at, and draw the roots: still while unseen, then writhing back under
    ground(world, dt) {
        if (!this.marks) return;
        this.marks.visible = OldGrowth.group.visible;
        this.clock = (this.clock || 0) + dt;
        const look = (this.soilLook = (this.soilLook || 0) + dt) > 0.25;
        if (look) this.soilLook = 0;
        this.soil.forEach((p, i) => {
            if (!p || !p.left) return;
            if (!p.seen) { if (look && this.inView(p.x, p.z)) p.seen = 1; return; }
            p.left = Math.max(0, p.left - dt / this.SOIL_FADE);
            this.fade.array[i] = Math.min(1, p.left * 1.6); this.fade.needsUpdate = true;
        });
        const trees = new Map(OldGrowth.trees.map((t) => [t.key, t]));
        const d = (this.dummy ||= new THREE.Object3D());
        let n = 0;
        for (const [key, root] of this.roots) {
            const t = trees.get(key);
            if (!t) { this.roots.delete(key); continue; }
            if (!root.seen && this.inView(t.x - root.ux * t.r, t.z - root.uz * t.r)) root.seen = 0.001;
            else if (root.seen) root.seen += dt;
            const held = 1 - Math.max(0, root.seen - 2) / 4;      // grip, then slide back under the soil
            if (held <= 0) { this.roots.delete(key); continue; }
            const heading = Math.atan2(-root.uz, root.ux);
            for (let k = 0; k < 7; k++) {
                // five reach ahead and haul, two drag behind
                const fan = k < 5 ? (k - 2) * 0.42 : Math.PI + (k - 5.5) * 0.8;
                const writhe = root.seen ? Math.sin(this.clock * 5 + k * 1.9) * 0.16 * held : 0;
                const a = heading + fan + writhe, from = t.r * 1.15;
                const x = t.x + Math.cos(a) * from, z = t.z - Math.sin(a) * from;
                d.position.set(x, (world.sampleGroundHeight?.(x, z) || 0) - (1 - held) * 1.2, z);
                d.rotation.set(0, a, root.seen ? Math.sin(this.clock * 7 + k) * 0.05 : 0);
                d.scale.setScalar((k < 5 ? 1.05 + (k % 2) * 0.3 : 0.75) * (0.35 + 0.65 * held));
                d.scale.z *= k % 2 ? 1 : -1;
                // the drawn trunk spreads wider than the part that stops you, so the root begins under it
                d.updateMatrix();
                this.rootMesh.setMatrixAt(n++, d.matrix);
            }
        }
        this.rootMesh.count = n;
        this.rootMesh.instanceMatrix.needsUpdate = true;
    },

    offsets() { return (GameState.walkers ||= {}); },

    // is any part of this tree, root to crown, in the picture (with room to spare)?
    seen(x, z, r, height) {
        const cam = World3D?.camera;
        if (!cam) return true;
        const p = (this.probe ||= new THREE.Vector3());
        const ground = World3D.sampleGroundHeight?.(x, z) || 0;
        cam.updateMatrixWorld();
        for (const h of [0, height * 0.25, height * 0.5, height * 0.75, height]) {
            for (const [dx, dz] of [[0, 0], [r + 2, 0], [-r - 2, 0], [0, r + 2], [0, -r - 2]]) {
                p.set(x + dx, ground + h, z + dz).project(cam);
                if (p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1) return true;
            }
        }
        return false;
    },

    // nobody in the party may see it go
    watched(x, z, r, height) {
        if (this.seen(x, z, r, height)) return true;
        return typeof Coop !== 'undefined' && Coop.peers?.().some((p) => Math.hypot(p.x - x, p.z - z) < 55);
    },

    room(world, t, x, z) {
        if (Math.hypot(x - GameState.x, z - GameState.z) < t.r + 5) return false;
        if (!OldGrowth.clear(world, x, z)) return false;
        for (const o of OldGrowth.trees) {
            if (o === t) continue;
            const now = Math.hypot(o.x - t.x, o.z - t.z) - o.r - t.r, then = Math.hypot(o.x - x, o.z - z) - o.r - t.r;
            if (then < Math.min(this.GAP, now)) return false;
        }
        const things = (typeof Resources !== 'undefined' ? Resources.nodes : []).concat(typeof ForestDressing !== 'undefined' ? ForestDressing.obstacles() : []);
        if (typeof Spoils !== 'undefined' && Object.values(Spoils.CAMPS).some((c) => Math.hypot(c.x - x, c.z - z) < t.r + 9)) return false;
        if (typeof Village !== 'undefined' && Math.hypot(Village.x - x, Village.z - z) < t.r + Village.RADIUS) return false;
        return !things.some((n) => Math.hypot(n.x - x, n.z - z) < t.r + (n.r || 1) + 0.5);
    },

    draw(world, t) {
        if (t.slot === undefined) return;
        const m = OldGrowth.kinds[t.kind][`${t.level}Mesh`], d = (this.dummy ||= new THREE.Object3D());
        d.position.set(t.x, (world.sampleGroundHeight?.(t.x, t.z) || 0) - 0.3, t.z);
        const settle = t.settle > 0 ? Math.sin(t.settle * 26) * 0.012 * t.settle : 0;
        d.rotation.set(settle, t.turn, -settle);
        d.scale.setScalar(t.height);
        d.updateMatrix();
        m.setMatrixAt(t.slot, d.matrix);
        m.instanceMatrix.needsUpdate = true;
    },

    remember() {
        const last = this.trail[this.trail.length - 1], gap = last ? Math.hypot(GameState.x - last.x, GameState.z - last.z) : Infinity;
        if (gap > 120) this.trail = [];        // travelled by some other way than walking
        if (gap > 4) this.trail.push({ x: GameState.x, z: GameState.z });
        if (this.trail.length > 60) this.trail.shift();
    },

    step(dt) {
        const world = typeof World3D !== 'undefined' ? World3D : null;
        if (!world || typeof OldGrowth === 'undefined' || !OldGrowth.origin || GameState.dead) return;
        const guest = typeof Coop !== 'undefined' && Coop.guest?.();
        this.ground(world, dt);
        this.remember();
        const blooded = typeof Vitals !== 'undefined' && Vitals.bleeding();
        const pace = (blooded ? this.BLOODED : this.SPEED) * dt;
        const behind = this.trail.filter((c) => Math.hypot(c.x - GameState.x, c.z - GameState.z) > 16);
        const offs = this.offsets();
        for (const t of OldGrowth.trees) {
            if (t.settle > 0) { t.settle = Math.max(0, t.settle - dt); this.draw(world, t); }
            const away = Math.hypot(t.x - GameState.x, t.z - GameState.z);
            if (away > 110) continue;
            // it shudders to rest as it comes back into view
            if (t.crept) {
                t.look = (t.look || 0) - dt;
                if (t.look <= 0) {
                    t.look = 0.2;
                    if (this.seen(t.x, t.z, t.r, t.height)) {
                        t.crept = false; t.settle = 0.9;
                        if (!this.told && away < 45) { this.told = true; BetaUI?.toast?.('The wood is not where you left it.'); }
                    }
                }
            }
            if (guest) continue;
            let goal = null, best = this.ROAM + 16;
            for (const c of behind) {
                const d = Math.hypot(c.x - t.hx, c.z - t.hz);
                if (d < best) { best = d; goal = c; }
            }
            if (!goal) continue;
            const dx = goal.x - t.x, dz = goal.z - t.z, d = Math.hypot(dx, dz);
            if (d < t.r * 0.4 + 0.3) continue;
            const x = t.x + (dx / d) * Math.min(d, pace), z = t.z + (dz / d) * Math.min(d, pace);
            if (Math.hypot(x - t.hx, z - t.hz) > this.ROAM) continue;
            if (this.watched(t.x, t.z, t.r, t.height) || this.watched(x, z, t.r, t.height) || !this.room(world, t, x, z)) continue;
            t.x = x; t.z = z; t.crept = true;
            this.trace(world, t, dx / d, dz / d);
            offs[t.key] = [Math.round((x - t.hx) * 100) / 100, Math.round((z - t.hz) * 100) / 100];
            this.draw(world, t);
        }
        // far behind, the wood goes home; nobody is there to see it
        if ((this.sweep = (this.sweep || 0) + dt) > 5) {
            this.sweep = 0;
            for (const key of Object.keys(offs)) {
                const [i, j] = key.split(',').map(Number);
                if (Math.hypot(i * OldGrowth.CELL - GameState.x, j * OldGrowth.CELL - GameState.z) > 260) delete offs[key];
            }
        }
        if (typeof Coop !== 'undefined' && Coop.hosting?.() && (this.sendAt += dt) >= 1) { this.sendAt = 0; Coop.send('TREES', { offs }); }
    },

    // the host's wood is the party's wood
    take(offs) {
        GameState.walkers = offs || {};
        for (const t of OldGrowth.trees) {
            const [dx, dz] = GameState.walkers[t.key] || [0, 0];
            if (Math.abs(t.hx + dx - t.x) + Math.abs(t.hz + dz - t.z) < 0.02) continue;
            const mx = t.hx + dx - t.x, mz = t.hz + dz - t.z, m = Math.hypot(mx, mz) || 1;
            t.x = t.hx + dx; t.z = t.hz + dz; t.crept = true;
            this.trace(World3D, t, mx / m, mz / m);
            this.draw(World3D, t);
        }
    }
};
