// Snakes that move as snakes do. The head weaves on a serpenoid curve (Hirose: the heading is a sine of distance
// travelled) and every part of the body passes where the head passed, so nothing slides sideways. Threatened, it
// draws into a coil with the head raised; the strike throws out the front of the body and draws it back.
const Snakes = {
    KINDS: {
        adder: { name: 'Briar Adder', length: 1.5, girth: 0.055, speed: 1.3, wave: 0.55, strike: 0.9, sense: 5, hp: 22, bite: 5, venom: 9, colour: ['#6a5a34', '#241b10'] },
        python: { name: 'Root Constrictor', length: 5.5, girth: 0.19, speed: 1.0, wave: 0.9, strike: 2.4, sense: 8, hp: 160, bite: 14, venom: 0, colour: ['#4a5230', '#1b1d10'] }
    },
    SEGMENTS: 56, SIDES: 9, list: [], seeded: false, skins: {},

    skin(kind) {
        if (this.skins[kind]) return this.skins[kind];
        const [base, mark] = this.KINDS[kind].colour, c = document.createElement('canvas');
        c.width = 128; c.height = 512;
        const g = c.getContext('2d');
        g.fillStyle = base; g.fillRect(0, 0, 128, 512);
        // saddles along the back, then overlapping scales
        g.fillStyle = mark;
        for (let y = 0; y < 512; y += 46) { g.beginPath(); g.moveTo(32, y); g.lineTo(52, y + 20); g.lineTo(32, y + 36); g.lineTo(12, y + 20); g.fill(); }
        g.fillStyle = '#b8ab7a'; g.fillRect(80, 0, 36, 512);                    // pale belly
        g.strokeStyle = 'rgba(0,0,0,.35)';
        for (let y = 0; y < 516; y += 7) for (let x = 0; x < 132; x += 8) { g.beginPath(); g.arc(x + (y / 7 % 2) * 4, y, 4.2, 0, Math.PI); g.stroke(); }
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
        return (this.skins[kind] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.05 }));
    },

    add(kind, x, z, heading = 0) {
        const k = this.KINDS[kind];
        const s = { kind, name: k.name, x, z, homeX: x, homeZ: z, heading, hp: k.hp, maxHp: k.hp, isKO: false, state: 'roam', t: 0, dist: 0, coil: 0, rest: 0, trail: [], mesh: null };
        // start stretched out behind the head, already in its wave
        for (let i = 0; i <= 80; i++) {
            const back = i / 80 * k.length * 1.4, side = Math.sin(back / k.length * Math.PI * 3) * k.length * 0.07;
            s.trail.push([x - Math.sin(heading) * back + Math.cos(heading) * side, z - Math.cos(heading) * back - Math.sin(heading) * side]);
        }
        this.list.push(s);
        return s;
    },
    seed() {
        if (this.seeded) return;
        this.seeded = true;
        [[0.9, 410], [1.9, 470], [3.3, 520], [5.2, 600]].forEach(([a, r]) => this.add('adder', Math.sin(a) * r, Math.cos(a) * r, a));
        this.add('python', Math.sin(0.55) * 700, Math.cos(0.55) * 700, 2);
    },

    build(s) {
        const n = this.SEGMENTS, m = this.SIDES + 1;
        const geo = new THREE.BufferGeometry();
        const pos = new Float32Array(n * m * 3), uv = new Float32Array(n * m * 2), idx = [];
        const k = this.KINDS[s.kind];
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
            uv[(i * m + j) * 2] = j / this.SIDES + 0.25; uv[(i * m + j) * 2 + 1] = i / n * k.length * 1.6;
            if (i < n - 1 && j < this.SIDES) { const a = i * m + j, b = a + m; idx.push(a, a + 1, b, a + 1, b + 1, b); }
        }
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geo.setIndex(idx);
        const g = new THREE.Group();
        const body = new THREE.Mesh(geo, this.skin(s.kind));
        body.frustumCulled = false; body.castShadow = true;
        const head = new THREE.Group(), r = k.girth;
        const skull = new THREE.Mesh(new THREE.SphereGeometry(r * 1.25, 14, 10), this.skin(s.kind));
        skull.scale.set(1, 0.62, 1.7);
        const eye = new THREE.MeshBasicMaterial({ color: 0xd8a21c });
        for (const side of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 8, 8), eye); e.position.set(side * r * 0.85, r * 0.35, r * 0.9); head.add(e); }
        const tongue = new THREE.Mesh(new THREE.BoxGeometry(r * 0.16, r * 0.05, r * 2.2), new THREE.MeshBasicMaterial({ color: 0x7a1420 }));
        tongue.position.z = r * 2.8;
        head.add(skull, tongue);
        g.add(body, head);
        s.mesh = { g, body, head, tongue };
        World3D.scene.add(g);
    },

    // the point a given arc length behind the head, along the path the head actually took
    along(trail, want) {
        let run = 0;
        for (let i = 1; i < trail.length; i++) {
            const a = trail[i - 1], b = trail[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (run + d >= want && d > 0) { const u = (want - run) / d; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
            run += d;
        }
        return trail[trail.length - 1];
    },

    think(s, dt, px, pz) {
        const k = this.KINDS[s.kind], dx = px - s.x, dz = pz - s.z, d = Math.hypot(dx, dz);
        s.rest -= dt; s.t += dt;
        const veiled = typeof Runecraft !== 'undefined' && (Runecraft.veil > 0 || Runecraft.still > 0);
        const quiet = GameState._crouched ? 0.5 : 1;       // snakes feel footfalls through the ground
        const near = Coop.target ? d < k.sense : !veiled && !GameState.down && d < k.sense * quiet;
        if (s.state === 'roam' && near) { s.state = 'coil'; s.t = 0; if (d < 14) BetaUI.toast(`${s.name} draws into a coil and hisses.`); }
        else if (s.state === 'coil') {
            if (d > k.sense * 1.8 || veiled) s.state = 'roam';
            else if (d < k.strike && s.rest <= 0 && s.t > 0.7) { s.state = 'strike'; s.t = 0; s.from = [s.x, s.z]; s.aim = [s.x + dx / d * Math.min(d, k.strike), s.z + dz / d * Math.min(d, k.strike)]; s.bit = false; }
            else if (s.kind === 'python' && d > k.strike && s.t > 2.5) s.state = 'stalk';
        } else if (s.state === 'stalk') {
            if (d < k.strike) { s.state = 'coil'; s.t = 0.4; } else if (d > k.sense * 2) s.state = 'roam';
        }
        const want = s.state === 'coil' || s.state === 'strike' ? 1 : 0;
        s.coil += (want - s.coil) * Math.min(1, 3.5 * dt);
        if (s.state === 'strike') {
            // out in a tenth of a second, back in four: the classic S thrown straight
            const u = s.t < 0.14 ? s.t / 0.14 : 1 - Math.min(1, (s.t - 0.14) / 0.45);
            const nx = s.from[0] + (s.aim[0] - s.from[0]) * u, nz = s.from[1] + (s.aim[1] - s.from[1]) * u;
            s.heading = Math.atan2(s.aim[0] - s.from[0], s.aim[1] - s.from[1]);
            s.x = nx; s.z = nz; s.lift = 0.25 + u * 0.35;
            if (!s.bit && s.t > 0.1 && Math.hypot(px - s.x, pz - s.z) < 0.9) {
                s.bit = true;
                if (Coop.target) Coop.hurt(Coop.target, k.bite, s.name, k.venom);
                else
                if (!(typeof AutoDodge !== 'undefined' && AutoDodge.try(s))) {
                    Vitals.hurt(k.bite, false, s.name);
                    if (k.venom) { GameState.venom = k.venom; BetaUI.toast('Venom! It burns in your leg.'); }
                }
            }
            if (s.t > 0.6) { s.state = 'coil'; s.t = 0; s.rest = 2.5; s.x = s.from[0]; s.z = s.from[1]; }
            return;
        }
        if (s.state === 'coil') {
            s.heading += Math.atan2(Math.sin(Math.atan2(dx, dz) - s.heading), Math.cos(Math.atan2(dx, dz) - s.heading)) * Math.min(1, 5 * dt);
            return;
        }
        let aim;
        if (s.state === 'stalk') aim = Math.atan2(dx, dz);
        else {
            const hx = s.homeX - s.x, hz = s.homeZ - s.z;
            s.wander = (s.wander ?? s.heading) + (Math.random() - 0.5) * dt * 1.2;
            if (Math.hypot(hx, hz) > 14) s.wander = Math.atan2(hx, hz);
            aim = s.wander;
        }
        // roaming snakes stop often to taste the air
        const pausing = s.state === 'roam' && (s.t % 11) > 8;
        s.base = (s.base ?? s.heading) + Math.atan2(Math.sin(aim - (s.base ?? s.heading)), Math.cos(aim - (s.base ?? s.heading))) * Math.min(1, 1.2 * dt);
        if (pausing) return;
        const v = k.speed * (s.state === 'stalk' ? 0.8 : 1) * (s.chill > 0 ? 0.35 : 1);
        s.dist += v * dt;
        s.heading = s.base + k.wave * Math.sin(s.dist / (k.length * 0.55) * Math.PI * 2);
        s.x += Math.sin(s.heading) * v * dt; s.z += Math.cos(s.heading) * v * dt;
        const t0 = s.trail[0];
        if (Math.hypot(s.x - t0[0], s.z - t0[1]) > k.length / 90) { s.trail.unshift([s.x, s.z]); if (s.trail.length > 200) s.trail.length = 200; }
    },

    pose(s) {
        const k = this.KINDS[s.kind], n = this.SEGMENTS, m = this.SIDES + 1;
        const ground = World3D.sampleGroundHeight?.(s.x, s.z) || 0;
        const attr = s.mesh.body.geometry.getAttribute('position'), P = attr.array;
        const pts = [];
        const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
        const trail = s.state === 'strike' ? [[s.x, s.z], s.from, ...s.trail] : [[s.x, s.z], ...s.trail];
        for (let i = 0; i < n; i++) {
            const u = i / (n - 1);
            const free = this.along(trail, u * k.length);
            let x = free[0], z = free[1], y = 0;
            if (s.coil > 0.01) {
                // wound flat from the tail inward-out, neck reared above the coil
                const turns = 1.55, ang = s.heading + Math.PI + u * turns * Math.PI * 2, r = k.length / (turns * Math.PI * 2) * (0.5 + u);
                const bx = (s.state === 'strike' ? s.from[0] : s.x) - fx * r * 0.6, bz = (s.state === 'strike' ? s.from[1] : s.z) - fz * r * 0.6;
                const neck = Math.max(0, 1 - u / 0.22);
                const cx = bx + Math.sin(ang) * r * (1 - neck) + fx * r * 0.7 * neck, cz = bz + Math.cos(ang) * r * (1 - neck) + fz * r * 0.7 * neck;
                const t = s.state === 'strike' ? s.coil * (u < 0.35 ? 1 - Math.sin(Math.min(1, s.t / 0.6) * Math.PI) * (1 - u / 0.35) : 1) : s.coil;
                const sx = s.state === 'strike' && u < 0.35 ? s.x + (s.from[0] - s.x) * (u / 0.35) : x, sz = s.state === 'strike' && u < 0.35 ? s.z + (s.from[1] - s.z) * (u / 0.35) : z;
                x = sx + (cx - sx) * t; z = sz + (cz - sz) * t;
                y = neck * neck * s.coil * (s.state === 'strike' ? (s.lift || 0.3) : 0.6 * Math.min(1.4, k.length / 2.5)) + s.coil * Math.max(0, 0.5 - u) * k.girth * 0.9;
            }
            pts.push([x, y, z]);
        }
        const flat = s.isKO;
        for (let i = 0; i < n; i++) {
            const u = i / (n - 1), a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
            let tx = a[0] - b[0], tz = a[2] - b[2]; const len = Math.hypot(tx, tz) || 1; tx /= len; tz /= len;
            // neck, a heavy middle, a tapering tail
            const r = k.girth * (u < 0.08 ? 0.78 + u * 2.75 : (u < 0.6 ? 1 : Math.max(0.08, 1 - (u - 0.6) / 0.42)));
            const cy = ground + r * 0.85 + (flat ? 0 : pts[i][1]);
            for (let j = 0; j < m; j++) {
                const th = j / this.SIDES * Math.PI * 2, o = (i * m + j) * 3;
                const side = Math.sin(th) * r * 1.08, up = Math.cos(th) * r * 0.85 * (flat ? -1 : 1);
                P[o] = pts[i][0] + tz * side; P[o + 1] = cy + up; P[o + 2] = pts[i][2] - tx * side;
            }
        }
        attr.needsUpdate = true;
        s.mesh.body.geometry.computeVertexNormals();
        const h = s.mesh.head, p0 = pts[0], p1 = pts[2];
        h.position.set(p0[0], ground + k.girth * 0.85 + (flat ? 0 : p0[1]), p0[2]);
        h.rotation.y = s.coil > 0.5 ? s.heading : Math.atan2(p0[0] - p1[0], p0[2] - p1[2]);
        h.rotation.z = flat ? Math.PI : 0;
        const flick = (s.t * (s.state === 'coil' ? 4 : 1.7)) % 1;
        s.mesh.tongue.visible = !flat && flick < 0.3 && s.state !== 'strike';
    },

    strike(x, z, heading, dmg) {
        const s = this.list.filter((e) => !e.isKO && Math.hypot(e.x - x, e.z - z) < 3 && Math.cos(Math.atan2(e.x - x, e.z - z) - heading) > 0.1)[0];
        if (!s) return null;
        this.hurt(s, dmg);
        return s;
    },
    hurt(s, dmg) {
        if (Coop.guest()) { Coop.blow('snake', this.list.indexOf(s), dmg); return; }
        s.hp = Math.max(0, s.hp - dmg);
        World3D?.triggerImpactVfx?.({ x: s.x, y: 0.3, z: s.z }, dmg);
        if (s.hp <= 0 && !s.isKO) {
            s.isKO = true; s.echoReady = 0;
            const m = GameState.materials || (GameState.materials = {});
            m.hide = (m.hide || 0) + (s.kind === 'python' ? 4 : 1);
            Chronicle.note('slain', { name: s.name });
            Woods.slain('snake', s.kind);
            BetaUI.toast(`${s.name} is dead. +${s.kind === 'python' ? 4 : 1} scaled hide.`);
        }
    },

    step(dt, px, pz) {
        if (typeof Opening !== 'undefined' && Opening.active) return;
        if (!Coop.guest()) this.seed();
        if (GameState.venom > 0) { GameState.venom -= dt; Vitals.hurt(1.1 * dt, false, 'adder venom'); }
        for (const s of this.list) {
            if (Math.hypot(s.x - px, s.z - pz) > 90 && !(Coop.hosting() && Coop.peers().some((q) => Math.hypot(s.x - q.x, s.z - q.z) < 60))) { if (s.mesh) { World3D.scene.remove(s.mesh.g); s.mesh.body.geometry.dispose(); s.mesh = null; } continue; }
            if (!World3D?.scene) return;
            if (!s.mesh) this.build(s);
            if (s.chill > 0) s.chill -= dt;
            if (Coop.guest()) { this.pose(s); continue; }
            if (s.burn > 0 && !s.isKO) { s.burn -= dt; this.hurt(s, 6 * dt); }
            Coop.target = Coop.nearest(s.x, s.z);
            if (!s.isKO) this.think(s, dt, Coop.target ? Coop.target.x : px, Coop.target ? Coop.target.z : pz);
            Coop.target = null;
            this.pose(s);
        }
    }
};
