// The castle stands on a cliff, reached by a winding cart road from the square. The streets are cut to draw a
// runic array across the city, and an aqueduct brings water in from the west wall to the mount.
const CapitalRise = {
    HEIGHT: 24,
    MOUNT: { x: 0, z: -180, r: 112 },
    HALF: 3.2,      // half the width of the cart road
    DUCT: { z: -180, from: -322, to: -112, top: 23, span: 14 },
    NODES: [[0, -7], [-22, -14], [-34, -22], [-28, -31], [-6, -34], [22, -38], [35, -45], [28, -54], [8, -59], [-7, -63], [-3, -69], [0, -78]],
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

    nearRoad(x, z) {
        let best = 1e9, h = 0;
        if (Math.abs(x) > 46 || z > 0 || z < -84) return { d: best, h };
        const P = this.road();
        for (let i = 1; i < P.length; i++) {
            const a = P[i - 1], b = P[i], dx = b.x - a.x, dz = b.z - a.z;
            const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
            const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
            if (d < best) { best = d; h = a.h + (b.h - a.h) * t; }
        }
        return { d: best, h };
    },

    // ground height inside the city, or null where the city is flat
    height(x, z) {
        const near = this.nearRoad(x, z);
        if (near.d <= this.HALF + 0.5) return near.h;
        if (Math.hypot(x - this.MOUNT.x, z - this.MOUNT.z) < this.MOUNT.r) return this.HEIGHT;
        return null;
    },

    // ---------------- the plan: streets first, then clear what stands on them
    arrayLines() {
        const lines = [], at = (r, deg) => ({ x: Math.cos(deg * Math.PI / 180) * r, z: Math.sin(deg * Math.PI / 180) * r });
        const star = (r, turn) => { for (let k = 0; k < 6; k++) lines.push({ a: at(r, turn + k * 60), b: at(r, turn + k * 60 + 120), w: 6.4 }); };
        star(305, 0);       // the outer six-pointed star
        star(178, 30);      // the inner one, turned against it
        for (let k = 0; k < 6; k++) lines.push({ a: at(60, 30 + k * 60), b: at(314, 30 + k * 60), w: 4.6 });   // lanes between the avenues
        for (let k = 0; k < 6; k++) {   // a small rune diamond at each point of the star
            const c = at(262, k * 60), out = at(1, k * 60), side = { x: -out.z, z: out.x }, r = 24;
            const p = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([u, v]) => ({ x: c.x + (out.x * u + side.x * v) * r, z: c.z + (out.z * u + side.z * v) * r }));
            p.forEach((q, i) => lines.push({ a: q, b: p[(i + 1) % 4], w: 4.4 }));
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
                const open = Math.hypot(p.x, p.z) < 316 && Math.hypot(p.x - M.x, p.z - M.z) > M.r + 9 && this.nearRoad(p.x, p.z).d > 7;
                if (open) { start = start || p; last = p; }
                if ((!open || i === n) && start) { if (Math.hypot(last.x - start.x, last.z - start.z) > 5) runs.push({ a: start, b: last, w: l.w }); start = null; }
            }
        }
        return runs;
    },

    carve(layout) {
        const runs = this.openRuns(), M = this.MOUNT, D = this.DUCT;
        const off = (x, z, r) => {
            const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z, t = Math.max(0, Math.min(1, ((x - r.a.x) * dx + (z - r.a.z) * dz) / (dx * dx + dz * dz || 1)));
            return Math.hypot(x - r.a.x - dx * t, z - r.a.z - dz * t);
        };
        const clear = (x, z, size) => Math.hypot(x - M.x, z - M.z) > M.r + 9 + size
            && this.nearRoad(x, z).d > this.HALF + 2.5 + size
            && !(x > D.from && x < D.to && Math.abs(z - D.z) < 4 + size)
            && runs.every((r) => off(x, z, r) > r.w / 2 + size);
        const fixed = (b) => /^PERIMETER/.test(b.zoneType || '') || b.zoneType === 'PLAZA_ANCHOR';
        layout.buildings = layout.buildings.filter((b) => fixed(b) || clear(b.x, b.z, Math.min(b.width || 5, b.depth || 5) * 0.5));
        layout.props = (layout.props || []).filter((p) => clear(p.x, p.z, 1));
        layout.corruptionOverlays = (layout.corruptionOverlays || []).filter((p) => clear(p.x, p.z, 0.5));
        for (const r of runs) layout.roads.push({ type: 'ALLEY', width: r.w, points: [r.a, r.b] });
        layout.solidColliders = VillageLayoutEngine.extractSolidColliders(layout);
    },

    // walls along the road's edges and round the foot of the cliff
    colliders() {
        const boxes = [], P = this.road(), M = this.MOUNT, D = this.DUCT;
        const box = (ax, az, bx, bz, thick, topY, tag) => {
            const len = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / len, uz = (bz - az) / len;
            boxes.push({ cx: (ax + bx) / 2, cz: (az + bz) / 2, ux, uz, fx: -uz, fz: ux, halfW: len / 2 + 0.1, halfD: thick, topY, tag });
        };
        for (let i = 2; i < P.length; i += 2) {
            const a = P[i - 2], b = P[i];
            if (b.h < 0.7) continue;
            const len = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / len, nz = (b.x - a.x) / len, o = this.HALF + 0.45;
            for (const side of [-o, o]) {
                const mx = (a.x + b.x) / 2 + nx * side, mz = (a.z + b.z) / 2 + nz * side;
                const crosses = P.some((q) => Math.abs(q.h - b.h) < 2.5 && Math.hypot(q.x - mx, q.z - mz) < this.HALF - 0.2);
                if (!crosses) box(a.x + nx * side, a.z + nz * side, b.x + nx * side, b.z + nz * side, 0.3, b.h + 1.0, 'rampart');
            }
        }
        for (let k = 0; k < 110; k++) {
            const p = (j) => [M.x + Math.cos(j / 110 * Math.PI * 2) * (M.r + 2), M.z + Math.sin(j / 110 * Math.PI * 2) * (M.r + 2)];
            box(...p(k), ...p(k + 1), 1.6, this.HEIGHT - 1.2, 'cliff');
        }
        for (let x = D.from; x <= D.to; x += D.span) boxes.push({ cx: x, cz: D.z, ux: 1, uz: 0, fx: 0, fz: 1, halfW: 1.3, halfD: 1.9, topY: D.top, tag: 'aqueduct' });
        return boxes;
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
        const H = this.HEIGHT, M = this.MOUNT, D = this.DUCT, P = this.road(), group = new THREE.Group();
        group.name = 'capital_rise';
        const rock = this.stone('rock', 11, 0xc4c6bc), wall = this.stone('wall', 6, 0xd8d0c0), slab = this.stone('wall', 9, 0x9a9488);

        // the cliff: a broken face all the way round, wider at the foot, with a flat top
        const around = 180, up = 6, ring = (k, j) => {
            const a = (k % around) / around * Math.PI * 2, t = j / up;
            const jag = j === 0 || j === up ? 0 : 3.4 * Math.sin(k % around * 0.9 + j * 2.1) * Math.sin(k % around * 0.23 + j);
            const r = M.r + 1 + (1 - t) * (1 - t) * 8 + jag + (j === up ? -0.5 : 0);
            return [M.x + Math.cos(a) * r, H * t - (j === up ? 0.05 : 0), M.z + Math.sin(a) * r];
        };
        const face = [];
        const su = (k) => k / around * Math.PI * 2 * M.r;
        for (let k = 0; k < around; k++) for (let j = 0; j < up; j++) {
            const y0 = H * j / up, y1 = H * (j + 1) / up;
            face.push([[ring(k, j), ring(k + 1, j), ring(k + 1, j + 1), ring(k, j + 1)], [[su(k), y0], [su(k + 1), y0], [su(k + 1), y1], [su(k), y1]]]);
        }
        const top = [];
        for (let k = 0; k < around; k++) {
            const a = ring(k, up), b = ring(k + 1, up), c = [M.x, H - 0.05, M.z];
            top.push([[c, a, b, c], [c, a, b, c].map((p) => [p[0], p[2]])]);
        }
        group.add(this.sheet(face, rock), this.sheet(top, rock));

        // the cart road: paving with two wheel ruts, stone sides down to the ground, and a low wall each side
        const deck = [], ruts = [], sides = [], parapet = [];
        const edge = (i, off, lift = 0) => {
            const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
            return [P[i].x - (b.z - a.z) / len * off, P[i].h + lift, P[i].z + (b.x - a.x) / len * off];
        };
        const W = this.HALF + 0.3;
        for (let i = 1; i < P.length; i++) {
            const u = [P[i - 1].s, P[i].s];
            deck.push([[edge(i - 1, -W, 0.06), edge(i, -W, 0.06), edge(i, W, 0.06), edge(i - 1, W, 0.06)], [[u[0], 0], [u[1], 0], [u[1], 2 * W], [u[0], 2 * W]]]);
            for (const c of [-1.0, 1.0]) ruts.push([[edge(i - 1, c - 0.22, 0.09), edge(i, c - 0.22, 0.09), edge(i, c + 0.22, 0.09), edge(i - 1, c + 0.22, 0.09)], [[0, 0], [1, 0], [1, 1], [0, 1]]]);
            for (const s of [-1, 1]) {
                const a = edge(i - 1, s * (W + 0.35)), b = edge(i, s * (W + 0.35)), foot = (p) => [p[0], -0.2, p[2]];
                sides.push([[foot(a), foot(b), b, a], [[u[0], 0], [u[1], 0], [u[1], P[i].h], [u[0], P[i - 1].h]]]);
                const mid = edge(i, s * (W + 0.15));
                if (P[i].h < 0.7 || P.some((q) => Math.abs(q.h - P[i].h) < 2.5 && Math.hypot(q.x - mid[0], q.z - mid[2]) < this.HALF - 0.2)) continue;
                const lift = (p, y) => [p[0], p[1] + y, p[2]], inA = edge(i - 1, s * W), inB = edge(i, s * W);
                for (const [p, q] of [[a, b], [inA, inB]]) parapet.push([[p, q, lift(q, 0.95), lift(p, 0.95)], [[u[0], 0], [u[1], 0], [u[1], 0.95], [u[0], 0.95]]]);
                parapet.push([[lift(a, 0.95), lift(b, 0.95), lift(inB, 0.95), lift(inA, 0.95)], [[u[0], 0], [u[1], 0], [u[1], 0.4], [u[0], 0.4]]]);
            }
        }
        // the same worn setts as the city streets, a little paler so the climb reads from below
        const art = world.drawCobbles(512), tiled = (canvas) => {
            const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 6, 1 / 6); t.anisotropy = 8; return t;
        };
        const paving = new THREE.MeshStandardMaterial({ map: tiled(art.colour), bumpMap: tiled(art.height), bumpScale: 1.5, roughness: 0.92, color: 0xf2efe6, side: THREE.DoubleSide });
        paving.map.colorSpace = THREE.SRGBColorSpace;
        group.add(this.sheet(deck, paving),
            this.sheet(ruts, new THREE.MeshStandardMaterial({ color: 0x1b1712, roughness: 1, transparent: true, opacity: 0.55, side: THREE.DoubleSide })),
            this.sheet(sides, wall), this.sheet(parapet, slab));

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
        this.openRuns().forEach((r, i) => { strip(lanes, r, r.w, 0.04 + (i % 5) * 0.002); strip(threads, r, 1.0, 0.075); });
        const laneStone = this.stone('wall', 7, 0xeee6d4); laneStone.side = THREE.DoubleSide;
        const ember = new THREE.MeshBasicMaterial({ color: 0xff6a1f, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        const laneMesh = this.sheet(lanes, laneStone), threadMesh = this.sheet(threads, ember);
        laneMesh.castShadow = threadMesh.castShadow = false;
        group.add(laneMesh, threadMesh);
        city.add(group);

        const castle = world.capitalSlotContainers?.cap_castle_citadel;
        if (castle) castle.position.y = H - 0.1;
    }
};
