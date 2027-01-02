// The Mourners: those who bled out in the deep wood, taken up by its roots. Our own still-while-watched thing.
// One holds perfectly still while anybody's character is facing it. Turn your back, or lie senseless, and
// it comes. It can only be broken while it stands: face it and strike.
const Mourners = {
    HP: 140, SPEED: 3.2, BLOODED: 4.6, REACH: 1.7, HIT: 26,
    SIGHT: Math.PI * 0.36,   // half the angle a character takes in: about 130 degrees in all
    FAR: 40,                 // beyond this nobody can hold one with a look
    EVERY: 10, CHANCE: 1 / 18, QUIET: 240,
    list: [], next: 20, seq: 0, sendAt: 0, told: false, group: null, shapes: null,

    // a limb of three thin roots wound about each other, thinning to the end
    limb(points, radius, thin = 0.7) {
        const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
        const SEG = 22, SIDES = 5, out = [];
        const side = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
        for (let strand = 0; strand < 3; strand++) {
            const path = [];
            for (let i = 0; i <= 9; i++) {
                const u = i / 9, mid = curve.getPointAt(u), along = curve.getTangentAt(u);
                side.crossVectors(along, Math.abs(along.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : Y).normalize(); up.crossVectors(side, along).normalize();
                const a = u * 5.5 + strand * 2.094 + radius * 40, off = radius * (1 - thin * u * 0.8) * (0.62 + 0.25 * Math.sin(u * 11 + strand * 3));
                path.push(mid.addScaledVector(side, Math.cos(a) * off).addScaledVector(up, Math.sin(a) * off));
            }
            const line = new THREE.CatmullRomCurve3(path), r = radius * (strand ? 0.46 : 0.62);
            const geo = new THREE.TubeGeometry(line, SEG, r, SIDES, false), p = geo.getAttribute('position'), v = new THREE.Vector3();
            for (let i = 0; i <= SEG; i++) {
                const mid = line.getPointAt(i / SEG), k = 1 - thin * (i / SEG);
                for (let j = 0; j <= SIDES; j++) {
                    const n = i * (SIDES + 1) + j;
                    v.fromBufferAttribute(p, n).sub(mid).multiplyScalar(k).add(mid);
                    p.setXYZ(n, v.x, v.y, v.z);
                }
            }
            geo.computeVertexNormals();
            out.push(geo);
        }
        return out;
    },

    // one mesh out of many strands, so a Mourner costs three draws and not sixty
    weld(parts) {
        const pos = [], norm = [], uv = [];
        for (const part of parts) {
            const g = part.toNonIndexed();
            pos.push(...g.getAttribute('position').array); norm.push(...g.getAttribute('normal').array); uv.push(...g.getAttribute('uv').array);
        }
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
        out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        return out;
    },

    // grain along a strand, or the stains and cracks of an old mask
    grain(base, marks, count, long) {
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const g = c.getContext('2d'), rnd = (i, k) => OldGrowth.hash(i, k, 57);
        g.fillStyle = base; g.fillRect(0, 0, 128, 128);
        for (let i = 0; i < count; i++) {
            g.strokeStyle = marks[i % marks.length]; g.lineWidth = 0.5 + rnd(i, 1) * 2.5;
            const x = rnd(i, 2) * 128, y = rnd(i, 3) * 128, len = 4 + rnd(i, 4) * long;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (rnd(i, 5) - 0.5) * 7); g.stroke();
        }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return t;
    },

    // three ways it is found standing, facing +z: slumped, reaching, and close to lunging
    build() {
        if (this.shapes) return;
        const bark = new THREE.MeshLambertMaterial({ map: this.grain('#4a3a2c', ['#1c140e', '#6d5942', '#2e231a'], 220, 40), emissive: 0x0b0806 });
        const bone = new THREE.MeshLambertMaterial({ map: this.grain('#a89c84', ['#5c5243', '#c4baa2', '#3a3128'], 90, 22), emissive: 0x16130e });
        const hollow = new THREE.MeshBasicMaterial({ color: 0x070504 });
        const ember = new THREE.MeshBasicMaterial({ color: 0xd8862a });
        const pose = (lean, head, lArm, rArm) => {
            const g = new THREE.Group(), wood = [];
            const add = (parts) => wood.push(...parts);
            for (const s of [-1, 1]) {
                add(this.limb([[s * 0.36, 0, 0.12 * s], [s * 0.2, 0.52, 0.1], [s * 0.11, 1.08, -0.02]], 0.12, -0.15));
                for (let k = 0; k < 3; k++) add(this.limb([[s * 0.33, 0.2, 0.1 * s], [s * (0.45 + k * 0.08), 0.07, (k - 1) * 0.22], [s * (0.65 + k * 0.1), -0.03, (k - 1) * 0.42]], 0.05, 0.9));
            }
            add(this.limb([[0, 0.95, -0.02], [0.09, 1.38, lean * 0.15 - 0.12], [-0.02, 1.86, lean * 0.8]], 0.19, 0.15));
            add(this.limb([[-0.25, 1.72, lean * 0.7], [0, 1.9, lean * 0.6 - 0.1], [0.27, 1.7, lean * 0.7]], 0.09, 0));
            // bare branches where hair would be
            for (let k = 0; k < 5; k++) add(this.limb([[0.07 * (k - 2), 1.8, lean * 0.6 - 0.08], [0.2 * (k - 2), 2.2 + 0.1 * (k % 2), lean - 0.4], [0.42 * (k - 2), 2.32 + 0.28 * ((k * 3) % 2), lean - 0.5 + 0.06 * k]], 0.042, 0.92));
            for (const [s, arm] of [[-1, lArm], [1, rArm]]) {
                const [elbow, hand] = arm;
                add(this.limb([[s * 0.24, 1.7, lean * 0.75], [s * elbow[0], elbow[1], elbow[2]], [s * hand[0], hand[1], hand[2]]], 0.085, 0.45));
                for (let f = -1; f <= 2; f++) add(this.limb([[s * hand[0], hand[1], hand[2]], [s * (hand[0] + f * 0.09), hand[1] - 0.14, hand[2] + 0.2], [s * (hand[0] + f * 0.15), hand[1] - 0.46 + Math.abs(f) * 0.05, hand[2] + 0.22]], 0.028, 0.92));
            }
            const body = new THREE.Mesh(this.weld(wood), bark); body.castShadow = true; g.add(body);
            // a long, narrow death mask sunk into the wood
            const face = new THREE.Group();
            face.position.set(head[0], head[1], lean * 0.8 + head[2]); face.rotation.set(head[3], 0, head[4]);
            const part = (geo, mat, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); face.add(m); return m; };
            const ball = new THREE.SphereGeometry(1, 12, 10);
            part(ball, bone, 0, 0, 0, 0.125, 0.21, 0.09);
            for (const s of [-1, 1]) {
                part(ball, hollow, s * 0.052, 0.035, 0.078, 0.036, 0.024, 0.022).rotation.z = s * 0.35;
                part(ball, ember, s * 0.05, 0.032, 0.099, 0.008, 0.008, 0.006);
            }
            part(ball, hollow, 0.006, -0.105, 0.07, 0.022, 0.07, 0.025);
            g.add(face);
            return g;
        };
        this.shapes = [
            pose(0.24, [0.05, 1.93, 0.16, 0.45, 0.42], [[0.5, 1.15, 0.02], [0.44, 0.6, 0.14]], [[0.4, 1.2, 0], [0.5, 0.74, 0.08]]),
            pose(0.4, [-0.02, 1.96, 0.2, 0.1, -0.38], [[0.55, 1.45, 0.4], [0.28, 1.6, 1.05]], [[0.46, 1.18, 0.02], [0.42, 0.7, 0.2]]),
            pose(0.66, [0.02, 1.84, 0.24, -0.2, 0.2], [[0.72, 1.8, 0.45], [0.36, 1.78, 1.2]], [[0.72, 1.72, 0.4], [0.3, 1.48, 1.25]])
        ];
    },

    body() {
        const g = new THREE.Group();
        this.shapes.forEach((s, i) => { const c = s.clone(); c.visible = i === 0; g.add(c); });
        g.scale.setScalar(1.45);
        return g;
    },

    watchers() {
        const out = [];
        if (!GameState.down && !GameState.dead) out.push({ x: GameState.x, z: GameState.z, h: GameState.heading || 0 });
        for (const p of (typeof Coop !== 'undefined' && Coop.peers?.()) || []) if (p.hp > 0 && !p.hall) out.push({ x: p.x, z: p.z, h: p.heading || 0 });
        return out;
    },

    watched(m, watchers = this.watchers()) {
        return watchers.some((w) => {
            const dx = m.x - w.x, dz = m.z - w.z, d = Math.hypot(dx, dz);
            if (d > this.FAR) return false;
            const off = Math.atan2(dx, dz) - w.h;
            return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < this.SIGHT;
        });
    },

    open(x, z) { return typeof OldGrowth !== 'undefined' && World3D && OldGrowth.clear(World3D, x, z) && !OldGrowth.trees.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.5); },

    spawn(x, z) {
        const m = { id: ++this.seq, x, z, heading: Math.atan2(GameState.x - x, GameState.z - z), hp: this.HP, pose: 0, wait: 0, mesh: null };
        this.list.push(m);
        return m;
    },

    // somewhere behind you, where you are not looking
    gather() {
        const n = 1 + (Math.random() < 0.35 ? 1 : 0), h = GameState.heading || 0;
        for (let k = 0, made = 0; k < 40 && made < n; k++) {
            const a = h + Math.PI + (Math.random() - 0.5) * 2, d = 22 + Math.random() * 12;
            const x = GameState.x + Math.sin(a) * d, z = GameState.z + Math.cos(a) * d;
            if (this.open(x, z) && !this.watched({ x, z })) { this.spawn(x, z); made++; }
        }
    },

    move(m, dt, watchers) {
        // (the senseless are left lying: their blows only land on someone standing)
        const targets = GameState.dead || GameState.down ? [] : [{ x: GameState.x, z: GameState.z }];
        for (const p of (typeof Coop !== 'undefined' && Coop.peers?.()) || []) if (p.hp > 0 && !p.hall) targets.push({ x: p.x, z: p.z, peer: p });
        const t = targets.sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
        m.wait = Math.max(0, m.wait - dt);
        if (!t || this.watched(m, watchers)) return;
        const dx = t.x - m.x, dz = t.z - m.z, d = Math.hypot(dx, dz) || 1;
        m.heading = Math.atan2(dx, dz);
        m.pose = d < 5 ? 2 : d < 14 ? 1 : 0;
        if (d > this.REACH) {
            const go = Math.min(d - this.REACH * 0.9, (typeof Vitals !== 'undefined' && Vitals.bleeding() ? this.BLOODED : this.SPEED) * dt);
            let x = m.x + (dx / d) * go, z = m.z + (dz / d) * go;
            // round the trunks, not through them
            for (const tree of OldGrowth.trees) {
                const ox = x - tree.x, oz = z - tree.z, o = Math.hypot(ox, oz), room = tree.r + 0.45;
                if (o < room && o > 0.01) { x = tree.x + (ox / o) * room; z = tree.z + (oz / o) * room; }
            }
            if (OldGrowth.clear(World3D, x, z)) { m.x = x; m.z = z; }
        } else if (!m.wait) {
            m.wait = 1.8;
            BetaSFX?.carve?.();
            if (t.peer) Coop.hurt(t.peer, this.HIT, 'a Mourner');
            else Vitals.hurt(this.HIT, false, 'a Mourner');
        }
    },

    // the player's blow: only what is standing still in front of you can be broken
    strike(x, z, heading, dmg) {
        const m = this.list.find((e) => Math.hypot(e.x - x, e.z - z) < 3.4 && Math.cos(Math.atan2(e.x - x, e.z - z) - heading) > 0.2);
        if (!m) return null;
        if (typeof Coop !== 'undefined' && Coop.guest?.()) Coop.blow('mourner', m.id, dmg);
        else this.hurt(m, dmg);
        return m;
    },

    hurt(m, dmg) {
        m.hp -= dmg;
        if (m.hp > 0) return;
        this.remove(m);
        const bag = GameState.materials || (GameState.materials = {});
        bag.rootwood = (bag.rootwood || 0) + 1;
        BetaUI?.toast?.('The Mourner comes apart into dead roots. +1 rootwood.');
    },

    remove(m) {
        if (m.mesh) World3D.scene.remove(m.mesh);
        this.list = this.list.filter((o) => o !== m);
    },

    draw(m) {
        this.build();
        if (!m.mesh) { m.mesh = this.body(); World3D.scene.add(m.mesh); m.drawn = null; }
        // it is never seen to change: pose, place and turn only ever alter while nobody faces it
        const key = `${m.x.toFixed(2)},${m.z.toFixed(2)},${m.pose}`;
        if (m.drawn === key) return;
        m.drawn = key;
        m.mesh.position.set(m.x, World3D.sampleGroundHeight?.(m.x, m.z) || 0, m.z);
        m.mesh.rotation.y = m.heading;
        m.mesh.children.forEach((c, i) => { c.visible = i === m.pose; });
    },

    step(dt) {
        if (typeof World3D === 'undefined' || !World3D?.scene || typeof OldGrowth === 'undefined') return;
        const guest = typeof Coop !== 'undefined' && Coop.guest?.();
        const inWood = Boolean(OldGrowth.group?.visible) && !GuildHall.inside && !(typeof Opening !== 'undefined' && Opening.active) && !GameState.openingPending;
        if (!inWood) { if (!guest) [...this.list].forEach((m) => this.remove(m)); return; }
        const watchers = this.watchers();
        if (!guest) {
            if ((this.next -= dt) <= 0) {
                this.next = this.EVERY;
                const odds = this.CHANCE * (Vitals.bleeding() ? 3 : 1);
                if (!this.list.length && !GameState.down && Math.random() < odds) { this.gather(); if (this.list.length) this.next = this.QUIET; }
            }
            for (const m of [...this.list]) {
                if (Math.hypot(m.x - GameState.x, m.z - GameState.z) > 80) this.remove(m);
                else this.move(m, dt, watchers);
            }
            if (typeof Coop !== 'undefined' && Coop.hosting?.() && (this.sendAt += dt) >= 0.15) {
                this.sendAt = 0;
                Coop.send('MOURN', { list: this.list.map((m) => [m.id, +m.x.toFixed(2), +m.z.toFixed(2), +m.heading.toFixed(2), m.pose, m.hp]) });
            }
        }
        for (const m of this.list) {
            this.draw(m);
            if (!this.told && this.watched(m, watchers) && Math.hypot(m.x - GameState.x, m.z - GameState.z) < 22) {
                this.told = true;
                BetaUI?.toast?.('Something stands among the trees that was not there before.');
            }
        }
    },

    take(list) {
        const ids = new Set(list.map((e) => e[0]));
        [...this.list].forEach((m) => { if (!ids.has(m.id)) this.remove(m); });
        for (const [id, x, z, heading, pose, hp] of list) {
            const m = this.list.find((o) => o.id === id) || this.spawn(x, z);
            Object.assign(m, { id, x, z, heading, pose, hp });
        }
    }
};
