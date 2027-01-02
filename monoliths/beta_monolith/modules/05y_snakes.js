// Snakes that move as snakes do. The head weaves on a serpenoid curve (Hirose: the heading is a sine of distance
// travelled) and every part of the body passes where the head passed, so nothing slides sideways. Threatened, it
// draws into a coil with the head raised; the strike throws out the front of the body and draws it back.
const Snakes = {
    KINDS: {
        adder: { name: 'Briar Adder', length: 1.5, girth: 0.055, speed: 1.3, wave: 0.55, strike: 0.9, sense: 5, hp: 22, bite: 5, venom: 9, colour: ['#6a5a34', '#241b10'] },
        python: { name: 'Root Constrictor', length: 5.5, girth: 0.19, speed: 1.0, wave: 0.9, strike: 3.6, sense: 14, hp: 160, bite: 10, venom: 0, colour: ['#4a5230', '#1b1d10'] }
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
        g.userData.creature = true; World3D.scene.add(g);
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

    // The constrictor does not come looking. It takes a trunk beside ground you walk, hangs motionless, feels your warmth
    // whether you crouch or not, strikes once from close, and winds round what it catches. Hurt it or struggle to get loose.
    HANG: 2.5,                      // how high the head waits
    perch(s) {
        const near = typeof HuntTactics !== 'undefined' ? HuntTactics.corridor(s.homeX, s.homeZ, GameState.trodden, 80) : null;
        const at = near || { x: s.homeX, z: s.homeZ };
        let best = null, gap = 22;
        for (const list of Hunters.trees.values()) for (const t of list) { const g = Math.hypot(t.x - at.x, t.z - at.z); if (g < gap) { best = t; gap = g; } }
        if (!best) return null;
        const a = Math.atan2(at.x - best.x, at.z - best.z);
        // wound on the bark, the head reaching out past the roots, where something can walk under it
        return { tree: { x: best.x, z: best.z, r: best.r * 0.88 }, a, x: best.x + Math.sin(a) * (best.r + 1.4), z: best.z + Math.cos(a) * (best.r + 1.4) };
    },
    release(s, why) {
        if (GameState.grip !== s) return;
        GameState.grip = null; s.state = 'roam'; s.coil = 0; s.rest = 12; s.lair = null; s.lairT = 0; s.t = 0;
        if (why) BetaUI.toast(why);
    },
    ambusher(s, dt, px, pz) {
        const k = this.KINDS[s.kind], dx = px - s.x, dz = pz - s.z, d = Math.hypot(dx, dz) || 1;
        const veiled = typeof Runecraft !== 'undefined' && (Runecraft.veil > 0 || Runecraft.still > 0);
        const hidden = !Coop.target && (veiled || GameState.down || GameState.dead);
        s.rest -= dt; s.t += dt;
        HuntNeeds.tick(s, 'serpent', dt);
        if (s.state === 'grip') {
            if (GameState.grip !== s) { s.state = 'roam'; return; }
            const g = s.grip;
            GameState.x = g.x; GameState.z = g.z;
            s.x = g.x; s.z = g.z; s.heading += dt * 1.5;
            g.t += dt;
            const keys = typeof InputState !== 'undefined' ? InputState : null;
            if (Math.hypot(GameState.vx || 0, GameState.vz || 0) > 0.2 || keys?.moving) g.fight += dt;
            Vitals.hurt(5 * dt, false, s.name);
            // it stops squeezing once you stop moving
            if (GameState.down || GameState.dead) { HuntNeeds.fed(s); this.release(s, 'The coils go slack. It has lost interest in what no longer moves.'); s.rest = 300; }
            else if (g.fight > 3.5) this.release(s, 'You wrench free of the coils.');
            else if (g.t > 11) this.release(s, 'The coils slip.');
            return;
        }
        if (s.state === 'drop') {
            const u = Math.min(1, s.t / 0.28);
            s.x = s.from[0] + (s.aim[0] - s.from[0]) * u; s.z = s.from[1] + (s.aim[1] - s.from[1]) * u; s.hang = this.HANG * (1 - u) + 1 * u;
            if (u < 1) return;
            const caught = !hidden && Math.hypot(px - s.x, pz - s.z) < 1.3;
            const dodged = caught && !Coop.target && typeof AutoDodge !== 'undefined' && AutoDodge.try(s);
            if (caught && Coop.target) Coop.hurt(Coop.target, k.bite * 2, s.name, 0);
            if (caught && !dodged && !Coop.target && !GameState.grip) {
                Vitals.hurt(k.bite, false, s.name);
                GameState.grip = s; s.state = 'grip'; s.t = 0; s.coil = 1;
                s.grip = { x: GameState.x, z: GameState.z, t: 0, fight: 0, hp: s.hp };
                BetaUI.toast('A serpent drops on you and winds tight! Strike it, or struggle free.');
            } else { s.state = 'roam'; s.coil = 0; s.rest = 15; s.lair = null; s.lairT = 0; s.t = 0; }
            return;
        }
        // hurt, it comes down and fights on the ground
        if (s.hp < s.maxHp) return this.think(s, dt, px, pz, true);
        if (s.state === 'lurk') {
            s.heading = Math.atan2(dx, dz); s.hang = this.HANG;
            if (!hidden && d < k.strike && s.rest <= 0) { s.state = 'drop'; s.t = 0; s.from = [s.x, s.z]; s.aim = [px, pz]; }
            // nothing has passed for a long while: find a better path
            else if (s.t > 150 && d > 30) { s.state = 'roam'; s.lair = null; s.lairT = 0; s.t = 0; }
            return;
        }
        s.hang = 0;
        s.lairT = (s.lairT || 0) - dt;
        if (!s.lair && s.lairT <= 0 && s.rest <= 0) { s.lair = this.perch(s); s.lairT = 4; }
        if (!s.lair) return this.think(s, dt, px, pz, true);
        const l = s.lair, gx = l.x - s.x, gz = l.z - s.z, gap = Math.hypot(gx, gz);
        if (gap < 0.8 || (d > 45 && s.rest <= 0)) { s.x = l.x; s.z = l.z; s.state = 'lurk'; s.t = 0; s.coil = 0; return; }
        s.dist += k.speed * dt;
        s.heading = Math.atan2(gx, gz) + k.wave * Math.sin(s.dist / (k.length * 0.55) * Math.PI * 2) * Math.min(1, gap / 3);
        s.x += Math.sin(s.heading) * k.speed * dt; s.z += Math.cos(s.heading) * k.speed * dt;
        const t0 = s.trail[0];
        if (Math.hypot(s.x - t0[0], s.z - t0[1]) > k.length / 90) { s.trail.unshift([s.x, s.z]); if (s.trail.length > 200) s.trail.length = 200; }
    },
    // hung about a trunk: wound down round the bark, the front of the body reaching out and down toward the path
    hanging(s) {
        const k = this.KINDS[s.kind], n = this.SEGMENTS, l = s.lair, pts = [], reach = 0.42;
        const t = l.tree, grip = t.r + k.girth, neckZ = t.x + Math.sin(l.a) * grip, neckW = t.z + Math.cos(l.a) * grip;
        for (let i = 0; i < n; i++) {
            const u = i / (n - 1);
            if (u < reach) {
                const v = u / reach, sway = Math.sin(performance.now() / 900) * 0.08 * (1 - v);
                pts.push([s.x + (neckZ - s.x) * v + sway, s.hang + Math.sin(v * Math.PI) * 0.5 + v * 0.7, s.z + (neckW - s.z) * v]);
            } else {
                const along = (u - reach) * k.length, a = l.a + along / Math.max(0.5, grip);
                const rise = along * 0.35, r = grip * (1 - rise * 0.05);          // the trunk narrows as it goes up
                pts.push([t.x + Math.sin(a) * r, this.HANG + 0.7 + rise, t.z + Math.cos(a) * r]);
            }
        }
        return pts;
    },

    // hurt, it lets go and makes off
    slither(s, dt, dx, dz, gap) {
        this.release(s, 'The serpent lets go and makes off.');
        const k = this.KINDS[s.kind];
        s.state = 'roam'; s.coil = 0; s.lair = null; s.hang = 0; s.rest = 8;
        if (gap > 40) return;
        const v = k.speed * 2.2;
        s.dist += v * dt;
        s.heading = Math.atan2(dx, dz) + k.wave * Math.sin(s.dist / (k.length * 0.55) * Math.PI * 2);
        s.x += Math.sin(s.heading) * v * dt; s.z += Math.cos(s.heading) * v * dt;
        const t0 = s.trail[0];
        if (Math.hypot(s.x - t0[0], s.z - t0[1]) > k.length / 90) { s.trail.unshift([s.x, s.z]); if (s.trail.length > 200) s.trail.length = 200; }
    },

    think(s, dt, px, pz, grounded = false) {
        if (s.kind === 'python' && !grounded) return this.ambusher(s, dt, px, pz);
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
        s.coil += (want - s.coil) * (1 - Math.exp(-3.5 * dt));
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
            s.heading += Math.atan2(Math.sin(Math.atan2(dx, dz) - s.heading), Math.cos(Math.atan2(dx, dz) - s.heading)) * (1 - Math.exp(-5 * dt));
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
        s.base = (s.base ?? s.heading) + Math.atan2(Math.sin(aim - (s.base ?? s.heading)), Math.cos(aim - (s.base ?? s.heading))) * (1 - Math.exp(-1.2 * dt));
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
        let pts = [];
        const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
        const trail = s.state === 'strike' ? [[s.x, s.z], s.from, ...s.trail] : [[s.x, s.z], ...s.trail];
        const up = !s.isKO && s.lair && (s.state === 'lurk' || s.state === 'drop');
        if (up) pts = this.hanging(s);
        else for (let i = 0; i < n; i++) {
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
        h.rotation.y = up || s.coil > 0.5 ? s.heading : Math.atan2(p0[0] - p1[0], p0[2] - p1[2]);
        h.rotation.z = flat ? Math.PI : 0;
        const flick = (s.t * (s.state === 'coil' ? 4 : 1.7)) % 1;
        s.mesh.tongue.visible = !flat && flick < 0.3 && s.state !== 'strike';
    },

    strike(x, z, heading, dmg) {
        // wound round you there is no missing it
        const s = GameState.grip && !GameState.grip.isKO ? GameState.grip : this.list.filter((e) => !e.isKO && Math.hypot(e.x - x, e.z - z) < 3 && (e.state === 'lurk' || Math.cos(Math.atan2(e.x - x, e.z - z) - heading) > 0.1))[0];
        if (!s) return null;
        this.hurt(s, dmg);
        return s;
    },
    hurt(s, dmg) {
        if (Coop.guest()) { Coop.blow('snake', this.list.indexOf(s), dmg); return; }
        s.hp = Math.max(0, s.hp - dmg);
        if (GameState.grip === s && (s.grip.hp - s.hp >= 45 || s.hp <= 0)) this.release(s, s.hp > 0 ? 'The serpent lets go.' : null);
        World3D?.triggerImpactVfx?.({ x: s.x, y: 0.3, z: s.z }, dmg);
        if (s.hp <= 0 && !s.isKO) {
            s.isKO = true; s.echoReady = 0;
            const m = GameState.materials || (GameState.materials = {});
            const hide = LifeSkills.skin(s.kind === 'python' ? 4 : 1);
            m.hide = (m.hide || 0) + hide;
            LifeSkills.train('hunting', s.kind === 'python' ? 3 : 1, 1);
            Chronicle.note('slain', { name: s.name });
            Woods.slain('snake', s.kind);
            BetaUI.toast(`${s.name} is dead. +${hide} scaled hide.`);
        }
    },

    step(dt, px, pz) {
        if (typeof Opening !== 'undefined' && Opening.active) return;
        if (!Coop.guest()) this.seed();
        if (GameState.grip && (GameState.grip.isKO || !this.list.includes(GameState.grip))) GameState.grip = null;
        if (GameState.venom > 0) { GameState.venom -= dt; Vitals.hurt(1.1 * dt, false, 'adder venom'); }
        for (const s of this.list) {
            if (Math.hypot(s.x - px, s.z - pz) > 90 && !(Coop.hosting() && Coop.peers().some((q) => Math.hypot(s.x - q.x, s.z - q.z) < 60))) { if (GameState.grip === s) this.release(s); if (s.mesh) { World3D.scene.remove(s.mesh.g); s.mesh.body.geometry.dispose(); s.mesh = null; } continue; }
            if (!World3D?.scene) return;
            if (!s.mesh) this.build(s);
            if (s.chill > 0) s.chill -= dt;
            if (Coop.guest()) { this.pose(s); continue; }
            if (s.burn > 0 && !s.isKO) { s.burn -= dt; this.hurt(s, 6 * dt); }
            Coop.target = Coop.nearest(s.x, s.z);
            const sx = Coop.target ? Coop.target.x : px, sz = Coop.target ? Coop.target.z : pz, gap = Math.hypot(sx - s.x, sz - s.z) || 1;
            if (!s.isKO && HuntMind.nerve(s, s.hp, s.maxHp, dt, gap, 0.35)) this.slither(s, dt, (s.x - sx) / gap, (s.z - sz) / gap, gap);
            else if (!s.isKO) this.think(s, dt, sx, sz);
            Coop.target = null;
            this.pose(s);
        }
    }
};
