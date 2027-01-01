// The castle stands on a rocky hill whose southern shoulder runs down to the square, with a cart track cut into it. The streets are cut to draw a
// runic array across the city, and an aqueduct brings water in from the west wall to the mount.
const CapitalRise = {
    HEIGHT: 24,
    MOUNT: { x: 0, z: -180, r: 112 },
    HALF: 3.2,      // half the width of the cart track
    GRID: { x0: -135, z0: -325, step: 1.5, nx: 181, nz: 219 },
    field: null,
    avoid: [],
    DUCT: { z: -180, from: -322, to: -112, top: 23, span: 14 },
    NODES: [[0, -7], [-14, -14], [-23, -22], [-20, -31], [-5, -35], [16, -38], [27, -45], [21, -54], [6, -59], [-7, -63], [-3, -69], [0, -78]],
    path: null,

    // the cart road as points two metres apart, climbing evenly and levelling off at the gate
    road() {
        if (this.path) return this.path;
        const N = this.NODES, raw = [];
        for (let i = 0; i < N.length - 1; i++) {
            const p = [N[Math.max(0, i - 1)], N[i], N[i + 1], N[Math.min(N.length - 1, i + 2)]];
            for (let k = 0; k < 10; k++) {
                const t = k / 10, at = (a) => 0.5 * (2 * p[1][a] + (p[2][a] - p[0][a]) * t + (2 * p[0][a] - 5 * p[1][a] + 4 * p[2][a] - p[3][a]) * t * t + (3 * p[1][a] - p[0][a] - 3 * p[2][a] + p[3][a]) * t * t * t);
                raw.push({ x: at(0), z: at(1) });
            }
        }
        raw.push({ x: N[N.length - 1][0], z: N[N.length - 1][1] });
        let s = 0;
        raw.forEach((q, i) => { if (i) s += Math.hypot(q.x - raw[i - 1].x, q.z - raw[i - 1].z); q.s = s; });
        for (const q of raw) q.h = this.HEIGHT * Math.min(1, q.s / (s - 9));
        return (this.path = raw);
    },

    // nearest distance to the track, and the height the ground takes from the track legs around it
    nearRoad(x, z) {
        let best = 1e9, h = 0, sum = 0, weight = 0;
        if (Math.abs(x) > 46 || z > 8 || z < -90) return { d: best, h, mean: h };
        const P = this.road();
        for (let i = 1; i < P.length; i++) {
            const a = P[i - 1], b = P[i], dx = b.x - a.x, dz = b.z - a.z;
            const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
            const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t), at = a.h + (b.h - a.h) * t;
            if (d < best) { best = d; h = at; }
            const w = 1 / Math.pow(Math.max(0.05, d - this.HALF * 0.8), 4);
            sum += at * w; weight += w;
        }
        return { d: best, h, mean: sum / weight };
    },

    noise(x, z) {
        return Math.sin(x * 0.19 + z * 0.07) * Math.sin(z * 0.23 - x * 0.05) + 0.5 * Math.sin(x * 0.53 - z * 0.41) * Math.sin(z * 0.61 + x * 0.29);
    },

    // the hill as it would be before the track was cut
    natural(x, z) {
        const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
        const M = this.MOUNT, n = this.noise(x, z), H = this.HEIGHT;
        // the mount: a flat crown for the castle and a broken rocky fall all round
        const r = Math.hypot(x - M.x, z - M.z);
        const crown = H * (1 - Math.pow(step(M.r + 1, M.r + 17 + n * 4, r), 0.8));
        // the shoulder running south, as high at each distance as the track that climbs it
        let spur = 0;
        if (z < -5 && z > -100) {
            const P = this.road();
            for (const q of P) if (q.z >= z - 1.5 && q.h > spur) spur = q.h;
            const halfW = 9 + 27 * step(-6, -30, z);
            spur *= 1 - step(halfW + n * 3, halfW + 15 + n * 5, Math.abs(x));
        }
        let h = Math.max(crown, spur);
        if (h > 0.5 && r > M.r) h += n * 1.1 * step(0.5, 6, h) * (1 - step(H - 3, H, h));
        return Math.max(0, Math.min(H, h));
    },

    shape(x, z) {
        let h = this.natural(x, z);
        const near = this.nearRoad(x, z);
        if (near.d < this.HALF + 9) {
            const t = Math.max(0, Math.min(1, (near.d - this.HALF - 0.6) / 8.4));
            const track = near.d <= this.HALF + 0.3 ? near.h : near.mean;
            h = track + (h - track) * t * t * (3 - 2 * t);
        }
        // the hill stops short of the great houses
        for (const a of this.avoid) {
            const d = Math.hypot(x - a.x, z - a.z) - a.r;
            if (d < 9 && near.d > this.HALF + 0.6) h *= Math.max(0, Math.min(1, d / 9));
        }
        return h;
    },

    // one field of heights serves both the ground you see and the ground you walk on
    heights() {
        if (this.field) return this.field;
        const G = this.GRID, f = new Float32Array(G.nx * G.nz);
        for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) f[j * G.nx + i] = this.shape(G.x0 + i * G.step, G.z0 + j * G.step);
        return (this.field = f);
    },

    terrain(x, z) {
        const G = this.GRID, u = (x - G.x0) / G.step, v = (z - G.z0) / G.step, i = Math.floor(u), j = Math.floor(v);
        if (i < 0 || j < 0 || i >= G.nx - 1 || j >= G.nz - 1) return 0;
        const f = this.heights(), a = f[j * G.nx + i], b = f[j * G.nx + i + 1], c = f[(j + 1) * G.nx + i], d = f[(j + 1) * G.nx + i + 1];
        return (a + (b - a) * (u - i)) * (1 - (v - j)) + (c + (d - c) * (u - i)) * (v - j);
    },

    // The castle's own causeway, measured off the model: up from the moat wall, over the bridge, to the great door.
    WALK: { half: 3.5, door: -115, rise: [[-74, 0], [-80, 0.7], [-84, 1.3], [-88, 2.6], [-92, 4.35], [-95, 5.4], [-99, 5.5], [-116, 5.5]] },
    approach(x, z) {
        const W = this.WALK, R = W.rise;
        if (Math.abs(x) > W.half || z > R[0][0] || z < R[R.length - 1][0]) return null;
        let i = 1;
        while (i < R.length - 1 && z < R[i][0]) i++;
        const t = (z - R[i - 1][0]) / (R[i][0] - R[i - 1][0]);
        return this.HEIGHT - 0.05 + R[i - 1][1] + (R[i][1] - R[i - 1][1]) * t;
    },

    // ground height inside the city, or null where the city is flat
    height(x, z) {
        const deck = this.approach(x, z);
        if (deck !== null) return deck;
        const h = this.terrain(x, z);
        return h > 0.02 ? h : null;
    },

    // ---------------- the plan: streets first, then clear what stands on them
    arrayLines() {
        const lines = [], at = (r, deg) => ({ x: Math.cos(deg * Math.PI / 180) * r, z: Math.sin(deg * Math.PI / 180) * r });
        const star = (r, turn) => { for (let k = 0; k < 6; k++) lines.push({ a: at(r, turn + k * 60), b: at(r, turn + k * 60 + 120), w: 9.2 }); };
        star(305, 0);       // the outer six-pointed star
        star(178, 30);      // the inner one, turned against it
        for (let k = 0; k < 6; k++) lines.push({ a: at(60, 30 + k * 60), b: at(314, 30 + k * 60), w: 6.8 });   // lanes between the avenues
        for (let k = 0; k < 6; k++) {   // a small rune diamond at each point of the star
            const c = at(262, k * 60), out = at(1, k * 60), side = { x: -out.z, z: out.x }, r = 24;
            const p = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([u, v]) => ({ x: c.x + (out.x * u + side.x * v) * r, z: c.z + (out.z * u + side.z * v) * r }));
            p.forEach((q, i) => lines.push({ a: q, b: p[(i + 1) % 4], w: 6.2 }));
        }
        return lines;
    },

    // lines with the parts under the mount or outside the wall cut away
    openRuns() {
        const runs = [], M = this.MOUNT;
        for (const l of this.arrayLines()) {
            const len = Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z), n = Math.ceil(len / 3);
            let start = null, last = null;
            for (let i = 0; i <= n; i++) {
                const p = { x: l.a.x + (l.b.x - l.a.x) * i / n, z: l.a.z + (l.b.z - l.a.z) * i / n };
                const open = Math.hypot(p.x, p.z) < 316 && this.terrain(p.x, p.z) < 0.25 && this.nearRoad(p.x, p.z).d > 6;
                if (open) { start = start || p; last = p; }
                if ((!open || i === n) && start) { if (Math.hypot(last.x - start.x, last.z - start.z) > 5) runs.push({ a: start, b: last, w: l.w }); start = null; }
            }
        }
        return runs;
    },

    // Broader streets: each house on a street front steps back by half of what the street gains; any that would
    // then stand in another street or in its neighbour is taken down.
    GAIN: { AVENUE: 5, RING_BOULEVARD: 3.5, ARTERY: 3.5, ALLEY: 1.5 },
    widen(layout, fixed) {
        const near = (b, road) => {
            let best = null;
            for (let k = 1; k < road.points.length; k++) {
                const a = road.points[k - 1], c = road.points[k], dx = c.x - a.x, dz = c.z - a.z;
                const t = Math.max(0, Math.min(1, ((b.x - a.x) * dx + (b.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
                const ox = b.x - a.x - dx * t, oz = b.z - a.z - dz * t, d = Math.hypot(ox, oz);
                if (!best || d < best.d) best = { d, ox, oz };
            }
            return best;
        };
        const size = (b) => Math.min(b.width || 5, b.depth || 5) * 0.5;
        const houses = layout.buildings.filter((b) => !fixed(b));
        for (const b of houses) {
            let mx = 0, mz = 0;
            for (const road of layout.roads) {
                const n = near(b, road), gain = this.GAIN[road.type] ?? 2.5;
                if (n && n.d > 0.1 && n.d < road.width / 2 + size(b) + 1.8) { mx += n.ox / n.d * gain / 2; mz += n.oz / n.d * gain / 2; }
            }
            b.x += mx; b.z += mz;
        }
        layout.roads = layout.roads.map((r) => ({ ...r, width: r.width + (this.GAIN[r.type] ?? 2.5) }));
        const kept = [], gone = new Set();
        for (const b of houses) {
            if (layout.roads.some((r) => { const n = near(b, r); return n && n.d < r.width / 2 + size(b) * 0.8; })
                || kept.some((k) => Math.hypot(k.x - b.x, k.z - b.z) < (size(k) + size(b)) * 0.85)) gone.add(b);
            else kept.push(b);
        }
        layout.buildings = layout.buildings.filter((b) => !gone.has(b));
    },

    carve(layout) {
        const runs = this.openRuns(), M = this.MOUNT, D = this.DUCT;
        const off = (x, z, r) => {
            const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z, t = Math.max(0, Math.min(1, ((x - r.a.x) * dx + (z - r.a.z) * dz) / (dx * dx + dz * dz || 1)));
            return Math.hypot(x - r.a.x - dx * t, z - r.a.z - dz * t);
        };
        const flat = (x, z, size) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([u, v]) => this.terrain(x + u * size, z + v * size) < 0.3);
        const clear = (x, z, size) => flat(x, z, size + 0.8)
            && this.nearRoad(x, z).d > this.HALF + 2 + size
            && !(x > D.from && x < D.to && Math.abs(z - D.z) < 4 + size)
            && runs.every((r) => off(x, z, r) > r.w / 2 + size);
        const fixed = (b) => /^PERIMETER/.test(b.zoneType || '') || b.zoneType === 'PLAZA_ANCHOR';
        this.widen(layout, fixed);
        // nothing stands in the market, and the wall is open where its gate goes
        const E = Market.GATE, half = Market.WIDTH / 2;
        layout.buildings = layout.buildings.filter((b) => Math.hypot(b.x - E.x, b.z - E.z) > 13
            && (fixed(b) || Market.distance(b.x, b.z) > half + Math.max(b.width || 5, b.depth || 5) * 0.5));
        layout.props = (layout.props || []).filter((p) => Market.distance(p.x, p.z) > half + 0.5);
        layout.corruptionOverlays = (layout.corruptionOverlays || []).filter((p) => Market.distance(p.x, p.z) > half);
        layout.buildings = layout.buildings.filter((b) => fixed(b) || clear(b.x, b.z, Math.min(b.width || 5, b.depth || 5) * 0.5));
        layout.props = (layout.props || []).filter((p) => clear(p.x, p.z, 1));
        layout.corruptionOverlays = (layout.corruptionOverlays || []).filter((p) => clear(p.x, p.z, 0.5));
        // the old streets stop at the foot of the hill
        const streets = [];
        for (const road of layout.roads) {
            let run = [];
            const end = () => { if (run.length > 1) streets.push({ ...road, points: run }); run = []; };
            for (let k = 1; k < road.points.length; k++) {
                const a = road.points[k - 1], b = road.points[k], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 3));
                for (let i = k === 1 ? 0 : 1; i <= n; i++) {
                    const p = { x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n };
                    if (this.terrain(p.x, p.z) < 0.25) run.push(p); else end();
                }
            }
            end();
        }
        layout.roads = streets;
        for (const r of runs) layout.roads.push({ type: 'ALLEY', width: r.w, points: [r.a, r.b] });
        layout.solidColliders = VillageLayoutEngine.extractSolidColliders(layout)
            .filter((b) => !(b.tag === 'capital_slot' && Math.hypot(b.cx - M.x, b.cz - M.z) < 2));   // the castle's square block; colliders() shapes it
    },

    // unseen walls: along the track where the ground falls or rises away, and round the foot of the hill
    colliders() {
        const boxes = [], P = this.road(), D = this.DUCT;
        const box = (cx, cz, ux, uz, halfW, halfD, topY, tag) => boxes.push({ cx, cz, ux, uz, fx: -uz, fz: ux, halfW, halfD, topY, tag });
        for (let i = 2; i < P.length; i += 2) {
            const a = P[i - 2], b = P[i];
            if (b.h < 0.7) continue;
            const len = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / len, uz = (b.z - a.z) / len, o = this.HALF + 0.5;
            for (const side of [-o, o]) {
                const x = (a.x + b.x) / 2 - uz * side, z = (a.z + b.z) / 2 + ux * side;
                if (Math.abs(this.terrain(x - uz * Math.sign(side) * 1.5, z + ux * Math.sign(side) * 1.5) - b.h) < 0.5) continue;
                if (!P.some((q) => Math.abs(q.h - b.h) < 2.5 && Math.hypot(q.x - x, q.z - z) < this.HALF - 0.2)) box(x, z, ux, uz, len / 2 + 0.1, 0.3, b.h + 1.0, 'rampart');
            }
        }
        for (let z = -322; z < 0; z += 2.4) for (let x = -133; x < 133; x += 2.4) {
            const h = this.terrain(x, z);
            if (h < 1.2 || h > this.HEIGHT - 0.5 || this.nearRoad(x, z).d < this.HALF + 1.4) continue;
            if ([[3, 0], [-3, 0], [0, 3], [0, -3]].some(([u, v]) => this.terrain(x + u, z + v) < 0.3)) box(x, z, 1, 0, 1.3, 1.3, h, 'cliff');
        }
        for (let x = D.from; x <= D.to; x += D.span) box(x, D.z, 1, 0, 1.3, 1.9, D.top, 'aqueduct');
        // The castle is closed by its round moat wall, open only where the causeway runs in to the door.
        const M = this.MOUNT, W = this.WALK, R = 105.5, side = W.half + 0.42, deep = 7;
        for (let k = 0; k < 64; k++) {
            const a = (k + 0.5) / 64 * Math.PI * 2, ox = Math.sin(a), oz = Math.cos(a), r = R - deep;
            const x = M.x + ox * r, z = M.z + oz * r, halfW = R * Math.PI / 64 + 0.3;
            if (oz > 0 && Math.abs(x) - halfW * oz < side + deep * Math.abs(ox)) continue;
            box(x, z, oz, -ox, halfW, deep, 212, 'castle_wall');
        }
        // the sides of the causeway (their outer ends close the gap left in the ring) and the shut door
        for (const s of [-1, 1]) box(s * (side + 6), (-74.5 + W.door - 3) / 2, 1, 0, 6, (-74.5 - W.door + 3) / 2, 212, 'castle_wall');
        box(0, W.door - 6, 1, 0, side + 1, 6, 212, 'castle_door');
        return boxes;
    },

    // one skin over the whole hill: limestone on the steeps, scrub on the gentler ground, packed earth and ruts on the track
    ground() {
        const G = this.GRID, f = this.heights(), pos = new Float32Array(G.nx * G.nz * 3), road = new Float32Array(G.nx * G.nz), index = [];
        for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) {
            const k = j * G.nx + i, x = G.x0 + i * G.step, z = G.z0 + j * G.step;
            road[k] = Math.min(12, this.nearRoad(x, z).d);
            // and carries straight on out of the rock at its foot, the way carts have worn it
            const [a, b] = [this.road()[0], this.road()[3]], len = Math.hypot(a.x - b.x, a.z - b.z) || 1, ox = (a.x - b.x) / len, oz = (a.z - b.z) / len;
            const out = Math.max(0, Math.min(7, (x - a.x) * ox + (z - a.z) * oz));
            road[k] = Math.min(road[k], Math.hypot(x - a.x - ox * out, z - a.z - oz * out));
            // the track runs right down into the square, lying just proud of the paving
            pos.set([x, f[k] > 0.02 ? Math.max(f[k], 0.06) : (road[k] < this.HALF + 0.8 ? 0.06 : -0.15), z], k * 3);
            if (i && j) {
                const a = k - G.nx - 1, b = k - G.nx, c = k - 1;
                if (Math.max(f[a], f[b], f[c], f[k]) > 0.02 || Math.min(road[a], road[b], road[c], road[k]) < this.HALF) index.push(a, c, b, b, c, k);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('aTrack', new THREE.BufferAttribute(road, 1));
        geo.setIndex(index);
        geo.computeVertexNormals();
        const sheet = (name) => {
            const t = new THREE.TextureLoader().load(window.DFE_EMBEDDED_TEXTURES[name]);
            t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
            return { value: t };
        };
        const sheets = { uCrag: sheet('castle_rock'), uScrub: sheet('forest_floor_moss'), uTrack: sheet('hill_track') };
        const material = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 });
        material.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, sheets);
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nattribute float aTrack;\nvarying float vTrack;\nvarying vec3 vHill;\nvarying vec3 vHillN;')
                .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrack = aTrack; vHill = position; vHillN = normal;');
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', `#include <common>
                    varying float vTrack; varying vec3 vHill; varying vec3 vHillN;
                    uniform sampler2D uCrag; uniform sampler2D uScrub; uniform sampler2D uTrack;
                    vec3 hillLaid(sampler2D s, vec3 n, float metres) {
                        vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);
                        return texture2D(s, vHill.zy / metres).rgb * w.x + texture2D(s, vHill.xz / metres).rgb * w.y + texture2D(s, vHill.xy / metres).rgb * w.z;
                    }`)
                .replace('#include <map_fragment>', `
                    {
                        vec3 n = normalize(vHillN);
                        float patchy = sin(vHill.x * 0.31) * sin(vHill.z * 0.27) + 0.5 * sin(vHill.x * 0.83 + vHill.z * 0.71);
                        vec3 crag = hillLaid(uCrag, n, 11.0) * 0.62;
                        vec3 scrub = hillLaid(uScrub, n, 7.0);
                        scrub = mix(scrub * vec3(0.42, 0.56, 0.30), vec3(dot(scrub, vec3(0.33))) * vec3(0.55, 0.82, 0.38), 0.5);   // turf under the blades
                        vec3 ground = mix(crag, scrub, smoothstep(0.70, 0.88, n.y + patchy * 0.07));
                        float edge = vTrack + patchy * 0.55;
                        vec3 earth = hillLaid(uTrack, n, 7.0);
                        earth = mix(earth, vec3(dot(earth, vec3(0.3, 0.6, 0.1))), 0.55) * vec3(1.55, 1.34, 1.05);   // worn, dusty brown
                        earth *= 1.0 - 0.42 * (1.0 - smoothstep(0.18, 0.5, abs(vTrack - 1.15)));   // wheel ruts
                        float onTrack = (1.0 - smoothstep(2.5, 3.9, edge)) * smoothstep(0.55, 0.8, n.y);
                        ground = mix(ground, earth, onTrack);
                        // grimed stone where the hill meets the paving, but not across the mouth of the track
                        ground = mix(vec3(dot(crag, vec3(0.33))) * 0.55, ground, max(onTrack, smoothstep(0.05, 0.9, vHill.y)));
                        diffuseColor.rgb = ground;
                    }`);
        };
        material.customProgramCacheKey = () => 'capital_hill';
        material.userData.seeThrough = false;      // ground stays solid; the player's outline shows through a bank
        const mesh = new THREE.Mesh(geo, material);
        mesh.name = 'capital_hill';
        mesh.receiveShadow = true; mesh.castShadow = true;
        return mesh;
    },

    // fallen stones along the track edges and about the slopes
    stones(material) {
        const geo = new THREE.DodecahedronGeometry(1, 0), spots = [];
        let seed = 7;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const P = this.road();
        for (let i = 6; i < P.length - 8; i += 2) {
            const a = P[i - 1], b = P[i], len = Math.hypot(b.x - a.x, b.z - a.z) || 1, side = rnd() < 0.5 ? -1 : 1, o = this.HALF + 0.5 + rnd() * 1.6;
            const x = b.x - (b.z - a.z) / len * o * side, z = b.z + (b.x - a.x) / len * o * side;
            if (this.nearRoad(x, z).d > this.HALF + 0.2) spots.push([x, z, 0.25 + rnd() * 0.6]);
        }
        for (let n = 0; n < 2600 && spots.length < 420; n++) {
            const x = -130 + rnd() * 260, z = -310 + rnd() * 302, h = this.terrain(x, z);
            if (h > 0.4 && h < this.HEIGHT - 0.6 && this.nearRoad(x, z).d > this.HALF + 1.2) spots.push([x, z, 0.4 + rnd() * rnd() * 1.7]);
        }
        const inst = new THREE.InstancedMesh(geo, material, spots.length), dummy = new THREE.Object3D();
        spots.forEach(([x, z, s], i) => {
            dummy.position.set(x, this.terrain(x, z) + s * 0.12, z);
            dummy.rotation.set(rnd() * 3, rnd() * 6, rnd() * 3);
            dummy.scale.set(s, s * (0.5 + rnd() * 0.35), s * (0.7 + rnd() * 0.6));
            dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix);
        });
        inst.name = 'capital_hill_stones';
        inst.castShadow = inst.receiveShadow = true; inst.computeBoundingSphere();
        return inst;
    },

    // One boulder, 80 faces: a squared-off lump with a flattish top, made once and reused for the whole cliff.
    boulder() {
        const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i);
            const rough = 1 + 0.22 * Math.sin(v.x * 5.1 + v.z * 3.3) * Math.sin(v.y * 4.3 - v.x * 2.2) + 0.14 * Math.sin(v.z * 7.7 + v.y * 5.9);
            const box = (c) => Math.sign(c) * Math.pow(Math.abs(c), 0.62);
            p.setXYZ(i, box(v.x) * rough, Math.min(0.62, box(v.y) * rough), box(v.z) * rough);
        }
        geo.computeVertexNormals();
        return geo;
    },

    // One small fern, under 100 triangles: eight arching fronds of paired leaflets, coloured dark at the heart.
    fern() {
        const pos = [], col = [], nor = [];
        const dark = new THREE.Color(0x2d3b19), light = new THREE.Color(0x687a39), c = new THREE.Color();
        const tri = (...pts) => pts.forEach(([v, k]) => { pos.push(v.x, v.y, v.z); c.copy(dark).lerp(light, k); col.push(c.r, c.g, c.b); nor.push(v.x * 0.35, 1, v.z * 0.35); });
        for (let f = 0; f < 8; f++) {
            const a = f * 2.399, reach = 0.75 + 0.25 * Math.sin(f * 5.3), lift = 0.55 + 0.3 * Math.cos(f * 3.1);
            const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-dir.z, 0, dir.x);
            const rib = (t) => dir.clone().multiplyScalar(t * reach).setY(lift * Math.sin(t * 2.2) - 0.18 * t * t);
            for (let i = 0; i < 5; i++) {
                const t = 0.08 + i * 0.18, w = 0.36 * (1 - t * 0.65), a0 = rib(t), a1 = rib(t + 0.17);
                for (const q of [1, -1]) tri([a0, t], [rib(t + 0.2).addScaledVector(side, q * w), t + 0.2], [a1, t + 0.17]);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        geo.computeBoundingSphere();
        return geo;
    },

    // Ferns rooted where each ledge meets the hill (over the top, under the lip, at both ends) to soften the joins.
    ferns(spots, slope) {
        const places = [];
        let seed = 29;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (const s of spots) {
            const nx = Math.sin(s.yaw), nz = Math.cos(s.yaw);
            // [along the ledge in half-widths, height in half-heights, chance]
            for (const [along, up, chance] of [[-0.6, 0.6, 0.7], [0, 0.65, 0.55], [0.6, 0.6, 0.7], [-0.35, -0.75, 0.75], [0.35, -0.75, 0.75], [-0.95, -0.1, 0.65], [0.95, -0.1, 0.65]]) {
                if (rnd() > chance) continue;
                const a = (along + (rnd() - 0.5) * 0.3) * s.wide, y = s.h + up * s.high;
                const bx = s.x + nz * a, bz = s.z - nx * a;
                // walk out along the ledge's facing until the hillside is at the wanted height
                let lo = -6, hi = 8;
                for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (this.terrain(bx + nx * m, bz + nz * m) > y) lo = m; else hi = m; }
                const x = bx + nx * lo, z = bz + nz * lo, h = this.terrain(x, z);
                // bare stretches and thick patches, the way growth follows seeping water
                if (Math.sin(x * 0.11 + z * 0.07) + Math.sin(z * 0.13 - x * 0.05) < -0.45) continue;
                if (Math.abs(h - y) > 1 || h < 0.3 || h > this.HEIGHT - 0.4 || this.nearRoad(x, z).d < this.HALF + 1.2) continue;
                places.push({ x, z, h, size: 1.1 + rnd() * rnd() * 2.2, spin: rnd() * 6.3, shade: 0.8 + rnd() * 0.4 });
            }
        }
        const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
        material.userData.seeThrough = false;
        const inst = new THREE.InstancedMesh(this.fern(), material, places.length), dummy = new THREE.Object3D(), tint = new THREE.Color();
        const up = new THREE.Vector3(0, 1, 0), lean = new THREE.Vector3(), turn = new THREE.Quaternion();
        places.forEach((f, i) => {
            const [gx, gz] = slope(f.x, f.z, 1);
            lean.set(-gx, 1, -gz).normalize().lerp(up, 0.35).normalize();
            dummy.quaternion.setFromUnitVectors(up, lean).multiply(turn.setFromAxisAngle(up, f.spin));
            dummy.scale.setScalar(f.size);
            dummy.position.set(f.x, f.h, f.z).addScaledVector(lean, 0.45);
            dummy.updateMatrix();
            inst.setMatrixAt(i, dummy.matrix);
            inst.setColorAt(i, tint.setScalar(f.shade));
        });
        inst.name = 'hill_ferns';
        inst.receiveShadow = true;
        return inst;
    },

    // Rock faces: that one boulder turned, resized and part buried wherever the hill is too steep to hold soil.
    crags(group) {
        const spots = [];
        let seed = 11;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const slope = (x, z, e = 2.5) => [(this.terrain(x + e, z) - this.terrain(x - e, z)) / (2 * e), (this.terrain(x, z + e) - this.terrain(x, z - e)) / (2 * e)];
        for (let n = 0; n < 9000 && spots.length < 260; n++) {
            const x = -135 + rnd() * 270, z = -315 + rnd() * 275, h = this.terrain(x, z);
            if (h < 0.8 || h > this.HEIGHT - 1.5) continue;
            const [gx, gz] = slope(x, z), steep = Math.hypot(gx, gz);
            if (steep < 1.3) continue;
            const wide = 3 + rnd() * rnd() * 5, high = 1.6 + rnd() * 2.4, deep = 2.4 + rnd() * 1.6;
            if (this.nearRoad(x, z).d < this.HALF + 1 + wide || spots.some((s) => Math.hypot(s.x - x, s.z - z) < 4.2 && Math.abs(s.h - h) < 3)) continue;
            // faces down the slope, stays level like bedding stone, and only its front edge shows
            const nx = -gx / steep, nz = -gz / steep;
            spots.push({ x: x - nx * deep * 0.45, z: z - nz * deep * 0.45, h, yaw: Math.atan2(nx, nz) + (rnd() - 0.5) * 0.5, wide, high, deep, roll: (rnd() - 0.5) * 0.22, shade: 0.98 + rnd() * 0.3, flip: rnd() < 0.5 ? Math.PI : 0 });
        }
        // the hill's own crag sheet, laid in world space so neighbouring rocks read as one face
        const material = new THREE.MeshStandardMaterial({ roughness: 0.97, metalness: 0, flatShading: true });
        // flat facets catch hard shadow underneath, so lean their lighting back towards the sky
        const sky = '#include <normal_fragment_begin>\nnormal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.45));';
        const t = new THREE.TextureLoader().load(window.DFE_EMBEDDED_TEXTURES.castle_rock);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        const moss = new THREE.TextureLoader().load(window.DFE_EMBEDDED_TEXTURES.forest_floor_moss);
        moss.wrapS = moss.wrapT = THREE.RepeatWrapping; moss.colorSpace = THREE.SRGBColorSpace;
        material.onBeforeCompile = (shader) => {
            shader.uniforms.uCrag = { value: t };
            shader.uniforms.uScrub = { value: moss };
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vCrag;')
                .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 cw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ncw = instanceMatrix * cw;\n#endif\nvCrag = (modelMatrix * cw).xyz;');
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vCrag; uniform sampler2D uCrag; uniform sampler2D uScrub;')
                .replace('#include <normal_fragment_begin>', sky)
                .replace('#include <map_fragment>', `
                    {
                        vec3 face = normalize(cross(dFdx(vCrag), dFdy(vCrag)));
                        vec3 w = pow(abs(face), vec3(4.0)); w /= (w.x + w.y + w.z);
                        vec3 rock = texture2D(uCrag, vCrag.zy / 11.0).rgb * w.x + texture2D(uCrag, vCrag.xz / 11.0).rgb * w.y + texture2D(uCrag, vCrag.xy / 11.0).rgb * w.z;
                        vec3 turf = texture2D(uScrub, vCrag.xz / 7.0).rgb * vec3(0.42, 0.56, 0.30);   // the same turf as the hill, caught on the ledges
                        diffuseColor.rgb *= mix(rock * 0.62, turf, smoothstep(0.82, 0.95, abs(face.y)) * 0.8);
                    }`);
        };
        material.customProgramCacheKey = () => 'capital_crags';
        material.userData.seeThrough = false;
        group.add(this.ferns(spots, slope));
        const inst = new THREE.InstancedMesh(this.boulder(), material, spots.length), dummy = new THREE.Object3D(), tint = new THREE.Color();
        spots.forEach((s, i) => {
            dummy.rotation.set(0, s.yaw + s.flip, s.roll, 'YXZ');
            dummy.scale.set(s.wide, s.high, s.deep);
            dummy.position.set(s.x, s.h, s.z);
            dummy.updateMatrix();
            inst.setMatrixAt(i, dummy.matrix);
            inst.setColorAt(i, tint.setScalar(s.shade));
        });
        inst.name = 'hill_crags';      // not thinned by distance: the cliff is a landmark seen from across the city
        inst.receiveShadow = true; inst.computeBoundingSphere();
        group.add(inst);
    },

    // ---------------- what you see
    stone(name, metres, tint) {
        const t = new THREE.TextureLoader().load(window.DFE_EMBEDDED_TEXTURES[`castle_${name}`]);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
        t.repeat.set(1 / metres, 1 / metres);      // surfaces below are mapped in metres
        return new THREE.MeshStandardMaterial({ map: t, color: tint, roughness: 0.95, side: THREE.DoubleSide });
    },

    // a sheet of four-cornered pieces, each mapped in metres
    sheet(quads, material) {
        const pos = [], uv = [];
        for (const [p, t] of quads) for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); uv.push(...t[i]); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.computeVertexNormals();
        const mesh = new THREE.Mesh(g, material);
        mesh.receiveShadow = true; mesh.castShadow = true;
        return mesh;
    },

    build(world, city) {
        const H = this.HEIGHT, D = this.DUCT, group = new THREE.Group();
        group.name = 'capital_rise';
        const wall = this.stone('wall', 6, 0xd8d0c0), slab = this.stone('wall', 9, 0x9a9488), rock = this.stone('rock', 3, 0xb4b6aa);
        group.add(this.ground(), this.stones(rock));
        this.crags(group);

        // the aqueduct: tall piers, round arches and an open channel of water on top
        const bays = Math.floor((D.to - D.from) / D.span), matrix = new THREE.Matrix4();
        const span = D.span, half = span / 2 - 1.3, spring = D.top - 4 - half;
        const shape = new THREE.Shape();                                   // one bay: wall with an arch cut from it
        shape.moveTo(-span / 2, spring); shape.lineTo(-half, spring);
        shape.absarc(0, spring, half, Math.PI, 0, true);
        shape.lineTo(span / 2, spring); shape.lineTo(span / 2, D.top - 2); shape.lineTo(-span / 2, D.top - 2);
        const arch = new THREE.ExtrudeGeometry(shape, { depth: 3.2, bevelEnabled: false, curveSegments: 14 });
        arch.translate(0, 0, -1.6);
        const parts = [
            [arch, wall, bays, (i) => [D.from + span * (i + 0.5), 0]],
            [new THREE.BoxGeometry(2.6, spring, 3.8), wall, bays + 1, (i) => [D.from + span * i, spring / 2]],
            [new THREE.BoxGeometry(span, 0.6, 4.2), slab, bays, (i) => [D.from + span * (i + 0.5), D.top - 1.7]]
        ];
        for (const [geo, material, count, place] of parts) {
            const uv = geo.getAttribute('uv'), pos = geo.getAttribute('position'), nor = geo.getAttribute('normal');
            for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.abs(nor.getX(i)) > 0.7 ? pos.getZ(i) : pos.getX(i), Math.abs(nor.getY(i)) > 0.7 ? pos.getZ(i) : pos.getY(i));
            const inst = new THREE.InstancedMesh(geo, material, count);
            for (let i = 0; i < count; i++) { const [x, y] = place(i); inst.setMatrixAt(i, matrix.makeTranslation(x, y, D.z)); }
            inst.castShadow = inst.receiveShadow = true; inst.computeBoundingSphere();
            group.add(inst);
        }
        const long = D.to - D.from, mid = (D.to + D.from) / 2;
        for (const s of [-1.8, 1.8]) { const lip = new THREE.Mesh(new THREE.BoxGeometry(long, 1.1, 0.5), slab); lip.position.set(mid, D.top - 0.9, D.z + s); group.add(lip); }
        const water = new THREE.Mesh(new THREE.PlaneGeometry(long, 3.1), new THREE.MeshStandardMaterial({ color: 0x1c5566, roughness: 0.12, metalness: 0.1, emissive: 0x041a22 }));
        water.rotation.x = -Math.PI / 2; water.position.set(mid, D.top - 0.7, D.z);
        group.add(water);

        // the array drawn on the ground: paler stone in the lanes, with a thread of ember light down each
        const lanes = [], threads = [];
        const strip = (list, r, w, y) => {
            const len = Math.hypot(r.b.x - r.a.x, r.b.z - r.a.z), nx = -(r.b.z - r.a.z) / len * w / 2, nz = (r.b.x - r.a.x) / len * w / 2;
            list.push([[[r.a.x + nx, y, r.a.z + nz], [r.b.x + nx, y, r.b.z + nz], [r.b.x - nx, y, r.b.z - nz], [r.a.x - nx, y, r.a.z - nz]], [[0, 0], [len, 0], [len, w], [0, w]]]);
        };
        this.openRuns().forEach((r, i) => { strip(lanes, r, r.w, 0.04 + (i % 5) * 0.002); strip(threads, r, 0.12, 0.075); });
        const laneStone = this.stone('wall', 7, 0xeee6d4); laneStone.side = THREE.DoubleSide;
        const ember = new THREE.MeshBasicMaterial({ color: 0xa8481c, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        const laneMesh = this.sheet(lanes, laneStone), threadMesh = this.sheet(threads, ember);
        laneMesh.castShadow = threadMesh.castShadow = false;
        group.add(laneMesh, threadMesh);
        city.add(group);

        const castle = world.capitalSlotContainers?.cap_castle_citadel;
        if (castle) castle.position.y = H - 0.1;
    }
};
