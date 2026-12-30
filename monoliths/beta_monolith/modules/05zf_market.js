// The Capital's great market: a wide paved street from the plaza, west and round the foot of the castle mount, out to
// the gate where the runic highway leaves for the next village. Faded canvas awnings, weathered timber, heaped
// counters, strung lanterns and bunting: a busy market day in a hard-used town. All of it is baked into a few vertex-coloured meshes so it stays cheap.
const Market = {
    WIDTH: 17,
    PATH: [[-9, 8], [-60, 8], [-115, -6], [-146, -44], [-160, -110], [-161, -180], [-154, -232], [-126, -266], [-99, -288.3], [-103.5, -301.5], [-112.5, -327]],
    GATE: { x: -103.5, z: -301.5 },
    CLOTH: [0x7d3f35, 0x45605c, 0x8a7040, 0x57475c, 0x505c3e, 0x414e64, 0x7c5450],
    plan: null, vendors: [], lastVendor: null,

    at(s) {
        const P = this.PATH;
        for (let i = 1; i < P.length; i++) {
            const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], len = Math.hypot(dx, dz);
            if (s <= len || i === P.length - 1) return { x: P[i - 1][0] + dx * s / len, z: P[i - 1][1] + dz * s / len, ux: dx / len, uz: dz / len };
            s -= len;
        }
    },
    length() { return this.PATH.reduce((n, p, i) => i ? n + Math.hypot(p[0] - this.PATH[i - 1][0], p[1] - this.PATH[i - 1][1]) : 0, 0); },
    distance(x, z) {
        let best = Infinity;
        for (let i = 1; i < this.PATH.length; i++) {
            const [ax, az] = this.PATH[i - 1], dx = this.PATH[i][0] - ax, dz = this.PATH[i][1] - az;
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
            best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
        }
        return best;
    },

    // where each stall stands: both sides of the street, facing in
    stalls() {
        if (this.plan) return this.plan;
        const out = [], end = this.length() - 44, duct = typeof CapitalRise !== 'undefined' ? CapitalRise.DUCT : null;
        let n = 0;
        for (let s = 19; s < end; s += 6.4) for (const side of [-1, 1]) {
            const p = this.at(s + (side > 0 ? 2.6 : 0)), off = this.WIDTH / 2 - 2.3;
            const x = p.x - p.uz * off * side, z = p.z + p.ux * off * side;
            n++;
            if (this.distance(x, z) < off - 0.8) continue;                        // the inside of a bend
            if (duct && x < duct.to + 2 && Math.abs(z - duct.z) < 6) continue;    // the aqueduct's piers
            out.push({ x, z, fx: p.uz * side, fz: -p.ux * side, n, side });
        }
        return (this.plan = out);
    },

    colliders() {
        return this.stalls().map((t) => ({ cx: t.x, cz: t.z, ux: -t.fz, uz: t.fx, fx: t.fx, fz: t.fz, halfW: 1.55, halfD: 0.95, topY: 2.8, tag: 'market_stall' }));
    },

    build(world, city) {
        const group = new THREE.Group();
        group.name = 'capital_market';
        const col = new THREE.Color(), v = new THREE.Vector3(), nv = new THREE.Vector3(), m = new THREE.Matrix4(), nm = new THREE.Matrix3();
        const shapes = {
            box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.IcosahedronGeometry(0.5, 0),
            tube: new THREE.CylinderGeometry(0.5, 0.5, 1, 8), cone: new THREE.ConeGeometry(0.5, 1, 8)
        };
        for (const k of Object.keys(shapes)) shapes[k] = shapes[k].index ? shapes[k].toNonIndexed() : shapes[k];
        // one bag of triangles per stretch of street, so what is off screen is not drawn
        const bags = new Map();
        const bag = (x, z, glow) => {
            const key = `${Math.round(x / 36)},${Math.round(z / 36)},${glow ? 1 : 0}`;
            if (!bags.has(key)) bags.set(key, { pos: [], nor: [], col: [], glow });
            return bags.get(key);
        };
        const put = (b, geo, color, matrix) => {
            const p = geo.getAttribute('position'), n = geo.getAttribute('normal');
            nm.getNormalMatrix(matrix); col.set(color);
            for (let i = 0; i < p.count; i++) {
                v.fromBufferAttribute(p, i).applyMatrix4(matrix); b.pos.push(v.x, v.y, v.z);
                nv.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); b.nor.push(nv.x, nv.y, nv.z);
                b.col.push(col.r, col.g, col.b);
            }
        };
        const tri = (b, pts, color) => {
            col.set(color);
            const [a, c, d] = pts.map((p) => new THREE.Vector3(...p)), n = c.clone().sub(a).cross(d.clone().sub(a)).normalize();
            for (const p of [a, c, d]) { b.pos.push(p.x, p.y, p.z); b.nor.push(n.x, n.y, n.z); b.col.push(col.r, col.g, col.b); }
        };
        const rand = (i) => { const s = Math.sin(i * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };
        const spin = new THREE.Quaternion(), tip = new THREE.Euler(), scale = new THREE.Vector3(), place = new THREE.Vector3();

        for (const t of this.stalls()) {
            const b = bag(t.x, t.z), yaw = Math.atan2(t.fx, t.fz);
            const base = new THREE.Matrix4().makeRotationY(yaw).setPosition(t.x, 0, t.z);
            // x along the counter, y up, z out toward the street
            const add = (shape, color, x, y, z, sx, sy, sz, rx = 0, rz = 0, into = b) => {
                m.compose(place.set(x, y, z), spin.setFromEuler(tip.set(rx, 0, rz)), scale.set(sx, sy, sz)).premultiply(base);
                put(into, shapes[shape], color, m);
            };
            const at = (x, y, z) => v.set(x, y, z).applyMatrix4(base).toArray();
            const cloth = this.CLOTH[Math.floor(rand(t.n) * this.CLOTH.length)], cream = 0x9c8f74, wood = 0x5e4a36, dark = 0x37291c;
            add('box', wood, 0, 0.45, 0.35, 2.7, 0.9, 0.75);
            add('box', dark, 0, 0.93, 0.35, 2.9, 0.08, 0.95);
            add('box', cloth, 0, 0.62, 0.76, 2.2, 0.5, 0.04);                                    // skirt cloth
            for (const x of [-1.4, 1.4]) { add('box', dark, x, 1.3, -0.75, 0.13, 2.6, 0.13); add('box', dark, x, 1.15, 0.78, 0.13, 2.3, 0.13); }
            // the striped awning, falling toward the street, with a scalloped edge
            for (let k = 0; k < 8; k++) {
                const x0 = -1.6 + k * 0.4, x1 = x0 + 0.4, c = k % 2 ? cream : cloth;
                const a = at(x0, 2.75, -0.95), d = at(x1, 2.75, -0.95), e = at(x1, 2.25, 1.15), f = at(x0, 2.25, 1.15);
                tri(b, [a, f, e], c); tri(b, [a, e, d], c);
                tri(b, [f, at((x0 + x1) / 2, 1.98, 1.17), e], c);
            }
            // what is for sale
            const trade = Math.floor(rand(t.n + 0.5) * 4);
            for (let k = 0; k < 3; k++) {
                const x = -0.9 + k * 0.9;
                if (trade === 0) {          // fruit and greens heaped in trays
                    const fruit = [0x8e3a2e, 0xa4682e, 0x6f7c3e, 0xa88a3c, 0x5e3450][Math.floor(rand(t.n + k) * 5)];
                    add('box', dark, x, 1.02, 0.38, 0.72, 0.1, 0.62);
                    for (let j = 0; j < 9; j++) add('ball', fruit, x - 0.22 + (j % 3) * 0.22, 1.13, 0.16 + Math.floor(j / 3) * 0.22, 0.22, 0.22, 0.22);
                    add('ball', fruit, x, 1.29, 0.38, 0.22, 0.22, 0.22);
                } else if (trade === 1) {   // bread and cheese
                    for (let j = 0; j < 3; j++) add('ball', 0x94703f, x, 1.07, 0.14 + j * 0.24, 0.55, 0.22, 0.22);
                    add('tube', 0xae9752, x, 1.22, 0.38, 0.36, 0.16, 0.36);
                } else if (trade === 2) {   // bolts of dyed cloth
                    for (let j = 0; j < 3; j++) add('tube', this.CLOTH[(k * 3 + j + t.n) % this.CLOTH.length], x, 1.09 + (j === 2 ? 0.2 : 0), j === 2 ? 0.38 : 0.2 + j * 0.34, 0.24, 0.8, 0.24, 0, Math.PI / 2);
                } else {                    // potions and pots
                    for (let j = 0; j < 4; j++) {
                        const px = x - 0.18 + (j % 2) * 0.34, pz = 0.2 + Math.floor(j / 2) * 0.32, glass = [0x3f776f, 0x854652, 0x63517a, 0x587545][(j + k + t.n) % 4];
                        add('ball', glass, px, 1.1, pz, 0.24, 0.26, 0.24);
                        add('tube', 0xd8c8a0, px, 1.27, pz, 0.08, 0.14, 0.08);
                    }
                }
            }
            // barrels, crates and a hanging signboard
            const s = rand(t.n + 2) > 0.5 ? 1 : -1;
            add('tube', wood, 1.85 * s, 0.45, -0.1, 0.62, 0.9, 0.62); add('tube', dark, 1.85 * s, 0.45, -0.1, 0.66, 0.1, 0.66);
            add('box', 0x6a5238, -1.85 * s, 0.28, 0.2, 0.56, 0.56, 0.56); add('box', 0x6a5238, -1.82 * s, 0.76, 0.16, 0.4, 0.4, 0.4);
            add('box', dark, 1.4 * s, 2.05, 1.05, 0.06, 0.06, 0.5); add('box', 0x80683f, 1.4 * s, 1.72, 1.2, 0.06, 0.45, 0.55);
            add('ball', 0xffc36a, -1.4, 1.98, 1.02, 0.3, 0.38, 0.3, 0, 0, bag(t.x, t.z, true));
            add('cone', dark, -1.4, 2.2, 1.02, 0.34, 0.14, 0.34);
        }

        // bunting and lanterns strung high across the street
        const end = this.length() - 40;
        for (let s = 16, k = 0; s < end; s += 12.8, k++) {
            const p = this.at(s), half = this.WIDTH / 2 - 0.6, b = bag(p.x, p.z), g = bag(p.x, p.z, true);
            const ax = p.x + p.uz * half, az = p.z - p.ux * half, bx = p.x - p.uz * half, bz = p.z + p.ux * half;
            for (const [x, z] of [[ax, az], [bx, bz]]) put(b, shapes.box, 0x3a2b1d, m.makeScale(0.18, 5.6, 0.18).setPosition(x, 2.8, z));
            const hang = (u) => [ax + (bx - ax) * u, 5.5 - Math.sin(u * Math.PI) * 0.9, az + (bz - az) * u];
            for (let i = 0; i < 24; i++) {
                const a = hang(i / 24), c = hang((i + 1) / 24), mid = hang((i + 0.5) / 24);
                put(b, shapes.box, 0x2a2018, m.makeTranslation(...mid).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(c[0] - a[0], c[2] - a[2]))).multiply(new THREE.Matrix4().makeScale(0.03, 0.03, Math.hypot(c[0] - a[0], c[2] - a[2]) + 0.04)));
                if (k % 2) { if (i % 3 === 1) put(g, shapes.ball, i % 6 === 1 ? 0xd9733a : 0xd9a862, m.makeScale(0.34, 0.46, 0.34).setPosition(mid[0], mid[1] - 0.3, mid[2])); }
                else if (i % 2) { const flag = this.CLOTH[(i + k) % this.CLOTH.length], low = [mid[0], mid[1] - 0.55, mid[2]]; tri(b, [a, low, c], flag); tri(b, [a, c, low], flag); }
            }
        }

        const solid = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
        this.weather(solid);
        const bright = new THREE.MeshBasicMaterial({ vertexColors: true });
        for (const data of bags.values()) {
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
            geo.setAttribute('normal', new THREE.Float32BufferAttribute(data.nor, 3));
            geo.setAttribute('color', new THREE.Float32BufferAttribute(data.col, 3));
            geo.computeBoundingSphere();
            const mesh = new THREE.Mesh(geo, data.glow ? bright : solid);
            mesh.castShadow = !data.glow; mesh.receiveShadow = !data.glow;
            group.add(mesh);
        }

        // the street itself: warm flagstones with a darker kerb
        const flags = [], kerbs = [];
        for (let i = 1; i < this.PATH.length; i++) {
            const [ax, az] = this.PATH[i - 1], [bx, bz] = this.PATH[i], len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
            const strip = (list, from, to, y, pad) => {
                const p = (along, off) => [ax + ux * along - uz * off, y, az + uz * along + ux * off];
                list.push([[p(-pad, from), p(len + pad, from), p(len + pad, to), p(-pad, to)], [[0, from], [len, from], [len, to], [0, to]]]);
            };
            const w = this.WIDTH / 2;
            strip(flags, -w, w, 0.052 + (i % 2) * 0.002, 2.2);
            for (const side of [-1, 1]) strip(kerbs, side * w - 0.3, side * w + 0.3, 0.085 + (i % 2) * 0.002, 0.3);
        }
        const paving = CapitalRise.stone('wall', 5, 0xe8d6b4), kerb = CapitalRise.stone('wall', 3, 0x8d8272);
        for (const mesh of [CapitalRise.sheet(flags, paving), CapitalRise.sheet(kerbs, kerb)]) { mesh.castShadow = false; group.add(mesh); }
        city.add(group);
        this.group = group; this.vendors = []; this.lastVendor = null;
    },

    // grain, stains and sun-fade worked into the flat colour from where each point stands, so no texture is needed
    weather(material) {
        material.onBeforeCompile = (shader) => {
            shader.vertexShader = 'varying vec3 vWorn;\n' + shader.vertexShader.replace('#include <project_vertex>', 'vWorn = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>');
            shader.fragmentShader = `varying vec3 vWorn;
float wornHash(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
float wornNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(wornHash(i), wornHash(i + vec3(1,0,0)), f.x), mix(wornHash(i + vec3(0,1,0)), wornHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(wornHash(i + vec3(0,0,1)), wornHash(i + vec3(1,0,1)), f.x), mix(wornHash(i + vec3(0,1,1)), wornHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= 0.66 + 0.42 * wornNoise(vWorn * 3.1) + 0.26 * wornNoise(vWorn * vec3(19.0, 3.0, 19.0));`);
        };
        material.customProgramCacheKey = () => 'market_weathered';
    },

    // a keeper behind every third stall, built once the townsfolk models are in; only the near ones are drawn
    sync() {
        if (!this.group || typeof Townsfolk === 'undefined' || !Townsfolk.ready) return;
        if (!this.vendors.length) {
            this.stalls().forEach((t, i) => {
                if (i % 3) return;
                // out in front, at the corner of the counter, where the awning does not hide them from above
                const along = i % 2 ? 1.15 : -1.15, x = t.x + t.fx * 1.5 - t.fz * along, z = t.z + t.fz * 1.5 + t.fx * along;
                const body = Townsfolk.build({ id: `vendor_${i}`, name: i % 2 ? 'Hawker' : 'Trader', role: 'MERCHANT', x, z, isMoving: false }, i, 'CIVILIAN', i % 2 ? 'female' : 'male');
                if (!body) return;
                body.position.set(x, 0, z); body.rotation.y = Math.atan2(t.fx, t.fz);
                this.group.add(body);
                this.vendors.push(body);
            });
        }
        if (this.lastVendor && Math.hypot(GameState.x - this.lastVendor.x, GameState.z - this.lastVendor.z) < 3) return;
        this.lastVendor = { x: GameState.x, z: GameState.z };
        const range = Graphics.get().view === 'near' ? 22 : 40;   // fewer keepers on the lightest setting
        for (const body of this.vendors) body.visible = Math.hypot(body.position.x - GameState.x, body.position.z - GameState.z) < range;
    }
};
