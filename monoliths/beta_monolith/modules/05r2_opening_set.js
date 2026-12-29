// The opening's sets, dressed: the manor, its grounds, the root snags on the run and the wheat field. Every solid
// (what you bump into) is the same as the rough cut had; only what is drawn has changed. Textures are drawn here in
// code and pieces that share one are welded into a single mesh, so a weak machine draws a dozen things, not hundreds.
Object.assign(Opening, {
    // ---------- painted textures ----------
    paint(name, size, draw) {
        const kept = this.paints || (this.paints = {});
        if (kept[name]) return kept[name];
        const c = document.createElement('canvas'); c.width = c.height = size;
        let seed = 17;
        draw(c.getContext('2d'), size, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        return (kept[name] = t);
    },
    speckle(g, n, rnd, count, colours, min = 1, max = 3) {
        for (let i = 0; i < count; i++) { g.fillStyle = colours[Math.floor(rnd() * colours.length)]; const s = min + rnd() * (max - min); g.fillRect(rnd() * n, rnd() * n, s, s); }
    },
    paints_: {
        ashlar(g, n, rnd) {
            g.fillStyle = '#3c3a3f'; g.fillRect(0, 0, n, n);
            for (let row = 0; row < 4; row++) for (let k = -1; k < 2; k++) {
                const x = k * n / 2 + (row % 2) * n / 4, y = row * n / 4, v = 112 + rnd() * 40;
                g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.fillRect(x + 2, y + 2, n / 2 - 4, n / 4 - 4);
                g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + 2, y + 2, n / 2 - 4, 3);
                g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 2, y + n / 4 - 6, n / 2 - 4, 4);
            }
            Opening.speckle(g, n, rnd, 1400, ['rgba(0,0,0,.18)', 'rgba(255,255,255,.08)']);
        },
        damask(g, n, rnd) {
            g.fillStyle = '#5a2a33'; g.fillRect(0, 0, n, n);
            g.fillStyle = '#6e3440'; for (let x = 0; x < n; x += n / 4) g.fillRect(x, 0, n / 10, n);
            g.strokeStyle = 'rgba(214,170,96,.38)'; g.lineWidth = 2;
            for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
                const x = i * n / 2 + (j % 2) * n / 4, y = j * n / 2;
                g.beginPath(); g.moveTo(x, y - 26); g.bezierCurveTo(x + 24, y - 6, x + 8, y + 4, x, y + 26); g.bezierCurveTo(x - 8, y + 4, x - 24, y - 6, x, y - 26); g.stroke();
                g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.stroke();
            }
            Opening.speckle(g, n, rnd, 700, ['rgba(0,0,0,.15)']);
        },
        panel(g, n, rnd) {
            g.fillStyle = '#4b2d1c'; g.fillRect(0, 0, n, n);
            for (let x = 0; x < n; x += 3) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,190,120'},${0.04 + rnd() * 0.1})`; g.fillRect(x, 0, 2, n); }
            for (const x of [0, n / 2]) {
                g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 7; g.strokeRect(x + 18, 26, n / 2 - 36, n - 52);
                g.strokeStyle = 'rgba(255,205,140,.3)'; g.lineWidth = 2; g.strokeRect(x + 23, 31, n / 2 - 46, n - 62);
            }
        },
        parquet(g, n, rnd) {
            const c = n / 8;
            for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) for (let k = 0; k < 3; k++) {
                const v = rnd() * 28, across = (i + j) % 2;
                g.fillStyle = `rgb(${96 + v},${62 + v * 0.7},${38 + v * 0.4})`;
                if (across) g.fillRect(i * c, j * c + k * c / 3, c - 1, c / 3 - 1); else g.fillRect(i * c + k * c / 3, j * c, c / 3 - 1, c - 1);
            }
        },
        carpet(g, n, rnd) {
            g.fillStyle = '#4a161b'; g.fillRect(0, 0, n, n);
            for (const [inset, w, colour] of [[6, 10, '#94773f'], [22, 4, '#1f2a44'], [34, 22, '#642024'], [62, 4, '#94773f']]) { g.strokeStyle = colour; g.lineWidth = w; g.strokeRect(inset, inset, n - inset * 2, n - inset * 2); }
            g.fillStyle = '#94773f';
            for (let i = 40; i < n - 30; i += 26) for (const [x, y] of [[i, 34], [i, n - 34], [34, i], [n - 34, i]]) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-4, -4, 8, 8); g.restore(); }
            g.strokeStyle = '#94773f'; g.lineWidth = 3;
            for (const r of [58, 46, 18]) { g.beginPath(); g.arc(n / 2, n / 2, r, 0, Math.PI * 2); g.stroke(); }
            for (let a = 0; a < 12; a++) { g.save(); g.translate(n / 2, n / 2); g.rotate(a / 12 * Math.PI * 2); g.beginPath(); g.ellipse(0, -32, 5, 13, 0, 0, Math.PI * 2); g.stroke(); g.restore(); }
            Opening.speckle(g, n, rnd, 2600, ['rgba(0,0,0,.2)', 'rgba(255,220,170,.08)']);
        },
        lawn(g, n, rnd) {
            g.fillStyle = '#26361f'; g.fillRect(0, 0, n, n);
            Opening.speckle(g, n, rnd, 5200, ['#1c2a18', '#31462a', '#3a5030', '#223019'], 1, 4);
        },
        gravel(g, n, rnd) {
            g.fillStyle = '#57524a'; g.fillRect(0, 0, n, n);
            Opening.speckle(g, n, rnd, 3400, ['#6f695e', '#47433d', '#837b6c', '#3c3934'], 2, 6);
        },
        slate(g, n, rnd) {
            g.fillStyle = '#23262e'; g.fillRect(0, 0, n, n);
            for (let row = 0; row < 8; row++) for (let k = -1; k < 8; k++) { const v = 48 + rnd() * 30; g.fillStyle = `rgb(${v},${v + 4},${v + 14})`; g.fillRect(k * n / 8 + (row % 2) * n / 16 + 1, row * n / 8, n / 8 - 2, n / 8 - 3); }
        },
        bark(g, n, rnd) {
            g.fillStyle = '#4a3322'; g.fillRect(0, 0, n, n);
            for (let i = 0; i < 90; i++) {
                let x = rnd() * n; g.strokeStyle = rnd() < 0.6 ? 'rgba(20,10,4,.6)' : 'rgba(176,128,84,.35)'; g.lineWidth = 1 + rnd() * 3;
                g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= n; y += 32) g.lineTo((x += (rnd() - 0.5) * 12), y); g.stroke();
            }
        }
    },
    skin(name, extra) { return this.mat(0xffffff, { map: this.paint(name, 256, this.paints_[name]), ...extra }); },

    // ---------- welding ----------
    // positions are given across (t), up (y) and along (s) the route, in a frame squared to it
    weld() {
        const bags = new Map(), turn = Math.atan2(this.U.x, this.U.z);
        const add = (material, geo, t, y, s, rx = 0, ry = 0, rz = 0, tile = 0) => {
            const g = geo.index ? geo.toNonIndexed() : geo.clone();
            g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(-t, y, s), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
            const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
            // lay the picture by real size, so a long wall is not one stretched stone
            if (tile) for (let i = 0; i < P.count; i++) {
                const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i));
                U.setXY(i, (ax > ay && ax > az ? P.getZ(i) : P.getX(i)) / tile, (ay >= ax && ay >= az ? P.getZ(i) : P.getY(i)) / tile);
            }
            let bag = bags.get(material);
            if (!bag) bags.set(material, (bag = { p: [], n: [], u: [] }));
            for (let i = 0; i < P.count; i++) { bag.p.push(P.getX(i), P.getY(i), P.getZ(i)); bag.n.push(N.getX(i), N.getY(i), N.getZ(i)); bag.u.push(U.getX(i), U.getY(i)); }
            g.dispose();
        };
        const box = (material, t, y, s, w, h, d, tile = 0, ry = 0) => add(material, new THREE.BoxGeometry(w, h, d), t, y + h / 2, s, 0, ry, 0, tile);
        const finish = (y0 = 0) => {
            for (const [material, bag] of bags) {
                const g = new THREE.BufferGeometry();
                for (const [name, list, size] of [['position', bag.p, 3], ['normal', bag.n, 3], ['uv', bag.u, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
                g.computeBoundingSphere();
                const m = new THREE.Mesh(g, material);
                m.rotation.y = turn; m.position.y = y0;
                m.castShadow = !material.isMeshBasicMaterial; m.receiveShadow = true;
                this.group.add(m);
            }
        };
        return { add, box, finish };
    },

    // a pitched roof: ridge along s, as wide as w, rising h
    roofShape(w, h, d) {
        const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
        return g;
    },

    // ---------- the manor ----------
    buildManor() {
        const K = this.weld(), y0 = this.ground(this.at(788).x, this.at(788).z);
        const stone = this.skin('ashlar'), paper = this.skin('damask'), wood = this.skin('panel'), roof = this.skin('slate', { side: THREE.DoubleSide });
        const gilt = this.mat(0xb08a48, { roughness: 0.45, metalness: 0.5 }), iron = this.mat(0x1b1a1e, { roughness: 0.6, metalness: 0.6 });
        const velvet = this.mat(0x6d1a24), linen = this.mat(0xd8cdb4);
        const night = new THREE.MeshBasicMaterial({ color: 0x35507e }), lit = new THREE.MeshBasicMaterial({ color: 0xffb65c }), flame = new THREE.MeshBasicMaterial({ color: 0xffd58a });
        const solid = (s, t, w, d) => this.solids.push(this.box(s, t, w, d));
        const candle = (t, y, s) => { K.box(linen, t, y, s, 0.07, 0.22, 0.07); K.add(flame, new THREE.ConeGeometry(0.05, 0.16, 6), t, y + 0.32, s); };

        // floors
        const floor = (material, s, t, w, d, lift, tile) => {
            const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
            if (!tile) K.add(material, g, t, lift, s);
            else K.add(material, g, t, lift, s, 0, 0, 0, tile);
        };
        floor(this.skin('lawn'), 769, 0, 96, 154, 0.07, 5);
        floor(this.skin('parquet', { color: 0xc8c0b8 }), 788, 0, 28, 24, 0.09, 3.2);
        floor(this.skin('carpet'), 788, 0, 12, 18, 0.12);
        floor(this.skin('gravel'), 818, 0, 70, 34, 0.078, 4);

        // a wall running along one side; `face` points into the room, `run` is the wall's long direction
        const wall = (s, t, len, run, face, tall) => {
            const across = run === 't';
            const slab = (material, at, y, l, h, thick, tile) => K.box(material, t + (across ? at : 0), y, s + (across ? 0 : at), across ? l : thick, h, across ? thick : l, tile);
            const off = (at, y, out) => [t + (across ? at : face * out), y, s + (across ? face * out : at)];
            slab(stone, 0, 0, len, 0.35, 0.96, 1.6);
            if (!tall) {   // the near sides: panelled to the waist, so the room can be seen into
                slab(wood, 0, 0.35, len, 0.55, 0.7, 1.4); slab(stone, 0, 0.9, len, 0.14, 0.92, 1.6);
                for (let at = -len / 2 + 0.3; at <= len / 2; at += 2.6) slab(stone, at, 0.35, 0.42, 0.85, 0.9, 1.6);
                return;
            }
            slab(wood, 0, 0.35, len, 0.95, 0.82, 1.6);
            slab(paper, 0, 1.3, len, 2.55, 0.74, 1.8);
            slab(gilt, 0, 1.3, len, 0.07, 0.86); slab(wood, 0, 3.85, len, 0.35, 0.96, 1.2); slab(gilt, 0, 4.2, len, 0.07, 1.02);
            const bays = Math.max(1, Math.round(len / 4));
            for (let i = 0; i <= bays; i++) {
                const at = -len / 2 + 0.2 + i * (len - 0.4) / bays;
                slab(wood, at, 0.35, 0.34, 3.5, 0.98, 1.2); slab(gilt, at, 3.6, 0.44, 0.14, 1.04);
                if (i === bays) continue;
                // between each pair of posts: a tall window, or a candle sconce, turn about
                const mid = at + (len - 0.4) / bays / 2;
                const piece = (material, da, y, w, h, out) => { const [pt, py, ps] = off(mid + da, y, out); K.box(material, pt, py, ps, across ? w : 0.06, h, across ? 0.06 : w); };
                if (i % 2 === 0) {
                    piece(night, 0, 1.55, 1.3, 1.95, 0.4);
                    for (const da of [-0.7, 0, 0.7]) piece(wood, da, 1.5, 0.09, 2.05, 0.44);
                    for (const y of [1.5, 2.45, 3.46]) piece(wood, 0, y, 1.48, 0.09, 0.45);
                    for (const da of [-0.92, 0.92]) piece(velvet, da, 1.3, 0.36, 2.4, 0.5);
                    piece(gilt, 0, 3.68, 2.4, 0.09, 0.52);
                } else {
                    piece(gilt, 0, 2.0, 0.5, 0.09, 0.45); piece(gilt, 0, 1.75, 0.09, 0.3, 0.45);
                    for (const da of [-0.2, 0.2]) { const [pt, py, ps] = off(mid + da, 2.09, 0.52); candle(pt, py, ps); }
                }
            }
        };
        wall(776, -8, 12, 't', 1, true); wall(776, 8, 12, 't', 1, true);
        wall(788, -14, 24, 's', 1, true); wall(788, 14, 24, 's', -1, false);
        wall(800, -8.5, 11, 't', -1, false); wall(800, 8.5, 11, 't', -1, false);
        solid(776, -8, 12, 0.8); solid(776, 8, 12, 0.8); solid(788, -14, 0.8, 24); solid(788, 14, 0.8, 24); solid(800, -8.5, 11, 0.8); solid(800, 8.5, 11, 0.8);
        // the garden window: an arch of timber over the glass you leave by
        K.box(wood, 0, 3.5, 776, 4.6, 0.7, 0.9, 1.2); K.box(gilt, 0, 4.2, 776, 4.8, 0.07, 1.02);
        for (const t of [-2.15, 2.15]) { K.box(wood, t, 0, 776, 0.34, 3.5, 0.98, 1.2); K.box(velvet, t * 1.17, 0.4, 776.52, 0.4, 3.1, 0.1); }
        K.box(stone, 0, 0, 776, 4, 0.55, 0.9, 1.6);
        this.pane = this.block(776, 0, 4, 0.06, 2.95, this.mat(0x9fc4ff, { transparent: true, opacity: 0.3, emissive: 0x223a66, depthWrite: false }), false, 0.55);
        const lead = this.mat(0x2a2a30, { metalness: 0.5 });
        for (const x of [-1.33, 0, 1.33]) this.pane.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.95, 0.09), lead));
        for (const y of [-0.5, 0.5]) this.pane.add(new THREE.Mesh(new THREE.BoxGeometry(4, 0.07, 0.09), lead));
        this.windowSolid = this.box(776, 0, 4, 0.8); this.solids.push(this.windowSolid);

        // front doors: two leaves, banded in iron, that the thing will throw down
        this.doors = [-1.5, 1.5].map((t) => {
            const door = this.block(800, t, 3, 0.3, 3.0, this.skin('panel'), false);
            for (const y of [-1.05, 0, 1.05]) door.add(new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 0.38), iron));
            const knob = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 6, 14), gilt); knob.position.set(t < 0 ? -1.2 : 1.2, -0.25, -0.24); door.add(knob);
            return door;
        });
        this.doorSolid = this.box(800, 0, 6, 0.6); this.solids.push(this.doorSolid);
        for (const t of [-3.2, 3.2]) { K.box(stone, t, 0, 800, 0.5, 3.4, 1.0, 1.6); K.add(gilt, new THREE.SphereGeometry(0.2, 10, 8), t, 3.6, 800); }

        // columns
        for (const t of [-10, 10]) for (const s of [780, 796]) {
            K.box(stone, t, 0, s, 1.0, 0.3, 1.0, 1.2); K.box(stone, t, 0.3, s, 0.78, 0.18, 0.78, 1.2);
            K.add(stone, new THREE.CylinderGeometry(0.26, 0.31, 2.9, 10), t, 1.93, s, 0, 0, 0, 1.4);
            K.box(gilt, t, 3.38, s, 0.6, 0.1, 0.6); K.box(stone, t, 3.48, s, 0.86, 0.22, 0.86, 1.2);
            solid(s, t, 1, 1);
        }
        // supper tables under cloth, with candelabra and cups
        for (const [s, t] of [[786, -12], [793, 12]]) {
            K.box(linen, t, 0.82, s, 3.5, 0.08, 1.5); K.box(linen, t, 0.42, s + 0.73, 3.5, 0.44, 0.04); K.box(linen, t, 0.42, s - 0.73, 3.5, 0.44, 0.04);
            for (const [dt, ds] of [[-1.6, -0.6], [1.6, -0.6], [-1.6, 0.6], [1.6, 0.6]]) K.box(wood, t + dt, 0, s + ds, 0.12, 0.82, 0.12, 1);
            K.box(gilt, t, 0.9, s, 0.08, 0.34, 0.08); K.box(gilt, t, 1.2, s, 0.64, 0.05, 0.08);
            for (const dt of [-0.3, 0, 0.3]) candle(t + dt, 1.25, s);
            for (const [dt, ds] of [[-1.2, 0.3], [-0.7, -0.35], [0.8, 0.4], [1.3, -0.2]]) K.add(gilt, new THREE.CylinderGeometry(0.08, 0.04, 0.2, 8), t + dt, 1.0, s + ds);
            solid(s, t, 3.4, 1.4);
        }

        // the wings: stone ranges with lit windows and slate roofs
        for (const t of [-24, -18, 18, 24]) {
            K.box(stone, t, 0, 778, 4, 4.6, 8, 2.2); K.box(wood, t, 4.6, 778, 4.3, 0.22, 8.3, 1.2);
            K.add(roof, this.roofShape(4.7, 2.3, 8.6), t, 4.82, 778, 0, 0, 0, 1.8);
            K.box(stone, t + 1.1, 4.8, 776.2, 0.6, 2.4, 0.6, 1.2);
            for (const y of [0.9, 2.8]) for (const dt of [-0.95, 0.95]) for (const [ds, out] of [[4.02, 1], [-4.02, -1]]) {
                K.box(lit, t + dt, y, 778 + ds, 0.7, 1.15, 0.04);
                K.box(wood, t + dt, y, 778 + ds + out * 0.03, 0.07, 1.15, 0.04); K.box(wood, t + dt, y + 0.55, 778 + ds + out * 0.03, 0.7, 0.07, 0.04);
                K.box(stone, t + dt, y - 0.12, 778 + ds + out * 0.06, 0.92, 0.12, 0.16, 1.2);
            }
            solid(778, t, 4, 8);
        }

        // the fountain
        const water = this.mat(0x2b5d78, { emissive: 0x0a2030, roughness: 0.2, metalness: 0.3 });
        K.add(stone, new THREE.CylinderGeometry(4.2, 4.5, 0.7, 32, 1, true), 0, 0.35, 820, 0, 0, 0, 1.6);
        K.add(stone, new THREE.TorusGeometry(4.1, 0.24, 8, 40), 0, 0.74, 820, Math.PI / 2, 0, 0, 1.6);
        K.add(water, new THREE.CircleGeometry(3.95, 32), 0, 0.6, 820, -Math.PI / 2);
        K.add(stone, new THREE.CylinderGeometry(0.35, 0.65, 1.7, 10), 0, 1.3, 820, 0, 0, 0, 1.4);
        K.add(stone, new THREE.CylinderGeometry(1.5, 0.5, 0.45, 20), 0, 2.3, 820, 0, 0, 0, 1.4);
        K.add(water, new THREE.CircleGeometry(1.35, 20), 0, 2.54, 820, -Math.PI / 2);
        K.add(stone, new THREE.CylinderGeometry(0.18, 0.3, 1.0, 8), 0, 3.0, 820, 0, 0, 0, 1.4);
        K.add(stone, new THREE.SphereGeometry(0.3, 10, 8), 0, 3.7, 820, 0, 0, 0, 1.4);
        const c = this.at(820);
        this.solids.push({ kind: 'circle', x: c.x, z: c.z, r: 4.2, topY: 6, tag: 'opening' });
        const loop = new THREE.RingGeometry(8, 11.4, 48); loop.rotateX(-Math.PI / 2);
        K.add(this.skin('ashlar', { color: 0xa89c88 }), loop, 0, 0.095, 820, 0, 0, 0, 2);

        // waiting carriages
        const lacquer = this.mat(0x1d1420, { roughness: 0.35, metalness: 0.35 });
        for (const t of [-16, 15]) {
            K.box(lacquer, t, 0.85, 822, 1.9, 1.25, 2.6); K.box(gilt, t, 0.82, 822, 2.0, 0.07, 2.7); K.box(gilt, t, 2.08, 822, 2.0, 0.07, 2.7);
            K.add(lacquer, new THREE.CylinderGeometry(1.0, 1.0, 2.7, 14, 1, false, -Math.PI / 2, Math.PI), t, 2.12, 822, -Math.PI / 2);
            K.box(wood, t, 1.2, 823.7, 1.6, 0.14, 0.7, 1); K.box(wood, t, 0.7, 824.9, 0.12, 0.12, 2.2, 1);
            for (const dt of [-0.98, 0.98]) {
                K.box(lit, t + dt * 0.99, 1.3, 822, 0.04, 0.55, 0.9);
                K.box(gilt, t + dt, 1.7, 823.35, 0.16, 0.26, 0.16);
                for (const [ds, r] of [[-1.0, 0.72], [1.15, 0.55]]) {
                    K.add(wood, new THREE.TorusGeometry(r, 0.07, 6, 18), t + dt * 1.12, r, 822 + ds, 0, Math.PI / 2, 0);
                    for (let k = 0; k < 4; k++) K.add(wood, new THREE.BoxGeometry(0.05, r * 1.95, 0.05), t + dt * 1.12, r, 822 + ds, k * Math.PI / 4);
                }
            }
            solid(822, t, 2.2, 4);
        }

        // musicians' corner: chairs and stands against the far wall
        for (const [s, t] of [[778.2, -12.2], [779.6, -12.5], [781, -12.2]]) {
            K.box(velvet, t, 0.42, s, 0.55, 0.1, 0.55); K.box(wood, t - 0.26, 0.42, s, 0.07, 0.75, 0.55, 1);
            for (const [dt, ds] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) K.box(wood, t + dt, 0, s + ds, 0.07, 0.42, 0.07, 1);
            K.box(iron, t + 0.8, 0, s, 0.05, 1.05, 0.05); K.box(linen, t + 0.8, 1.05, s, 0.05, 0.32, 0.46);
        }
        // the steps to the front door, flanked by clipped yews in stone tubs
        for (let i = 0; i < 3; i++) K.box(stone, 0, 0.07, 800.6 + i * 0.45, 7.4 - i * 0.2, 0.2 - i * 0.06, 0.45, 1.4);
        const yew = this.mat(0x24452a);
        for (const t of [-4.6, 4.6, -12.4, 12.4]) {
            K.add(stone, new THREE.CylinderGeometry(0.48, 0.36, 0.7, 10), t, 0.35, 801.3, 0, 0, 0, 1.2);
            for (const [y, r] of [[1.05, 0.5], [1.65, 0.38], [2.15, 0.25]]) K.add(yew, new THREE.IcosahedronGeometry(r, 1), t, y, 801.3);
            solid(801.3, t, 0.9, 0.9);
        }
        // lamps round the carriage loop: a flame and a pool of its light, with no real lamp to pay for
        const pool = new THREE.MeshBasicMaterial({ color: 0x3a2408, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, map: this.paint('pool', 64, (g, n) => {
            const fade = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
            fade.addColorStop(0, '#fff'); fade.addColorStop(1, '#000'); g.fillStyle = fade; g.fillRect(0, 0, n, n);
        }) });
        pool.color.setHex(0x8a5a1c);
        const lamp = (s, t, y = 0) => {
            K.add(iron, new THREE.CylinderGeometry(0.06, 0.09, 2.6, 8), t, y + 1.3, s);
            K.box(iron, t, y + 2.55, s, 0.36, 0.06, 0.36); K.box(flame, t, y + 2.61, s, 0.22, 0.3, 0.22); K.add(iron, new THREE.ConeGeometry(0.26, 0.24, 4), t, y + 3.03, s, 0, Math.PI / 4, 0);
            const disc = new THREE.PlaneGeometry(5, 5); disc.rotateX(-Math.PI / 2); K.add(pool, disc, t, 0.14, s);
        };
        for (const a of [0.7, 2.45, 3.85, 5.6]) { const s = 820 + Math.sin(a) * 12.4, t = Math.cos(a) * 12.4; lamp(s, t); solid(s, t, 0.3, 0.3); }
        // and one either side of each mouth of the maze
        for (const [s, t] of [[760.9, -6], [760.9, 0], [699.1, 0], [699.1, 6]]) lamp(s, t);
        // flower beds under the garden windows, either side of the way out
        const soil = this.mat(0x2a1a12), blooms = [0xd8d0e8, 0xb8384a, 0xe0b040].map((c) => this.mat(c, { emissive: c, emissiveIntensity: 0.18 }));
        let seed = 91;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (const mid of [-9, 9]) {
            K.box(soil, mid, 0.07, 774.4, 7, 0.14, 1.3); K.box(stone, mid, 0.07, 773.68, 7.2, 0.22, 0.16, 1.2);
            for (let i = 0; i < 46; i++) {
                const t = mid + (rnd() - 0.5) * 6.6, at = 774.4 + (rnd() - 0.5);
                K.add(yew, new THREE.IcosahedronGeometry(0.13, 0), t, 0.24, at);
                if (i % 2 === 0) K.add(blooms[i % 3], new THREE.IcosahedronGeometry(0.07, 0), t, 0.39, at);
            }
        }

        // the thing that holds the manor's own barrier, out in the garden
        this.device = this.block(770, 9, 0.7, 0.7, 2.4, this.mat(0x574a44, { emissive: 0xe2541c, emissiveIntensity: 1.1 }));
        K.box(stone, 9, 0, 770, 1.5, 0.35, 1.5, 1.2); K.box(stone, 9, 0.35, 770, 1.1, 0.25, 1.1, 1.2);
        for (const y of [1.0, 1.8]) K.box(iron, 9, y, 770, 0.82, 0.12, 0.82);
        K.finish(y0);
        this.deviceLight = new THREE.PointLight(0xff7a26, 14, 18, 1.6);
        const d = this.at(770, 9); this.deviceLight.position.set(d.x, y0 + 3, d.z); this.group.add(this.deviceLight);
    },

    // a tongue of fire that always faces you, for when the house catches
    flameShape() {
        const map = this.paint('flame', 128, (g, n) => {
            for (const [w, h, colour] of [[0.46, 0.96, 'rgba(190,40,6,.75)'], [0.34, 0.74, 'rgba(255,116,20,.9)'], [0.2, 0.46, 'rgba(255,214,110,.95)']]) {
                g.fillStyle = colour; g.beginPath(); g.moveTo(n / 2, n * (1 - h));
                g.bezierCurveTo(n * (0.5 + w * 0.3), n * (1 - h * 0.6), n * (0.5 + w), n * 0.78, n / 2, n * 0.98);
                g.bezierCurveTo(n * (0.5 - w), n * 0.78, n * (0.5 - w * 0.3), n * (1 - h * 0.6), n / 2, n * (1 - h)); g.fill();
            }
        });
        const g = new THREE.Group(), material = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        for (const [x, y, w] of [[0, 0.2, 3.2], [-0.9, -0.5, 2.1], [0.9, -0.4, 2.3]]) { const s = new THREE.Sprite(material); s.position.set(x, y, 0); s.scale.set(w, w * 1.5, 1); g.add(s); }
        return g;
    },

    // ---------- the run: fallen boughs to slide under and root arches to thread ----------
    buildChase() {
        const K = this.weld(), bark = this.skin('bark');
        let seed = 53;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const limb = (points, thick) => {
            const curve = new THREE.CatmullRomCurve3(points.map(([t, y, s]) => new THREE.Vector3(-t, y, s)));
            const g = new THREE.TubeGeometry(curve, 10, thick, 7);
            const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 2, uv.getX(i) * curve.getLength() / 2);
            K.add(bark, g, 0, 0, 0);
        };
        this.snags = [];
        for (const [s, kind] of [[650, 'bar'], [616, 'arch'], [580, 'bar'], [545, 'arch'], [508, 'bar'], [476, 'arch']]) {
            const t = this.trail(s), gap = kind === 'bar' ? 5 : 3.4, p = this.at(s, t), h = this.ground(p.x, p.z);
            for (const side of [-1, 1]) {
                const inner = t + side * gap / 2, outer = t + side * (gap / 2 + 7);
                // a knot of roots filling the same ground the block did
                for (let i = 0; i < 7; i++) {
                    const a = inner + side * (0.2 + rnd() * 1.5), b = outer - side * rnd() * 1.2, lift = 0.5 + rnd() * 1.3;
                    limb([[a, h - 0.2, s + (rnd() - 0.5)], [(a * 2 + b) / 3, h + lift, s + (rnd() - 0.5) * 1.1], [(a + b * 2) / 3, h + lift * 0.5, s + (rnd() - 0.5) * 1.1], [b, h - 0.1, s + (rnd() - 0.5)]], 0.16 + rnd() * 0.2);
                }
                K.add(bark, new THREE.CylinderGeometry(0.55, 0.95, 2.3, 9), inner + side * 0.6, h + 1.0, s, (rnd() - 0.5) * 0.2, 0, side * 0.16);
                limb([[inner + side * 0.6, h + 2.0, s], [inner + side * 0.2, h + 2.6, s + 0.2], [inner - side * 0.1, h + 3.0, s - 0.1]], 0.14);
                this.solids.push(this.box(s, t + side * (gap / 2 + 3.5), 7, 1.4));
            }
            if (kind === 'bar') {
                K.add(bark, new THREE.CylinderGeometry(0.34, 0.42, gap + 1.4, 10), t, h + 1.5, s, 0, 0, Math.PI / 2 + (rnd() - 0.5) * 0.08);
                for (let i = 0; i < 6; i++) { const at = t + (rnd() - 0.5) * gap; limb([[at, h + 1.5, s], [at + (rnd() - 0.5) * 0.5, h + 2.0 + rnd() * 0.5, s + (rnd() - 0.5) * 0.7], [at + (rnd() - 0.5), h + 2.3 + rnd() * 0.7, s + (rnd() - 0.5) * 1.2]], 0.05 + rnd() * 0.05); }
                this.bars.push(this.box(s, t, gap, 0.8));
            } else {
                for (let i = 0; i < 4; i++) {
                    const r = gap / 2 + 0.15 + i * 0.16, ds = (i - 1.5) * 0.3;
                    limb([[t - r, h - 0.2, s + ds], [t - r * 0.86, h + 1.8, s - ds * 0.6], [t + (rnd() - 0.5) * 0.4, h + 2.3 + i * 0.2, s + (rnd() - 0.5) * 0.5], [t + r * 0.86, h + 1.8, s + ds * 0.6], [t + r, h - 0.2, s - ds]], 0.2 - i * 0.025);
                }
            }
            this.snags.push(s);
        }
        K.finish();
    },

    // ---------- the wheat and the edge of the barrier ----------
    // one tuft: a handful of bowed stalks with ears, and a few leaves; dark at the foot and gold at the head
    wheatTuft() {
        let seed = 31;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const pos = [], col = [], root = new THREE.Color(0x7a6426), stem = new THREE.Color(0xd2ab48), ear = new THREE.Color(0xffdc7a);
        const tri = (...corners) => { for (const [x, y, z, c] of corners) { pos.push(x, y, z); col.push(c.r, c.g, c.b); } };
        for (let i = 0; i < 10; i++) {
            const a = rnd() * 6.28, x = (rnd() - 0.5) * 1.05, z = (rnd() - 0.5) * 1.05, h = 0.8 + rnd() * 0.45;
            const lx = Math.cos(a) * 0.2 * rnd(), lz = Math.sin(a) * 0.2 * rnd(), tx = x + lx, tz = z + lz;
            const wx = -Math.sin(a) * 0.046, wz = Math.cos(a) * 0.046;
            tri([x - wx, 0, z - wz, root], [x + wx, 0, z + wz, root], [tx, h, tz, stem]);
            const top = [tx + lx * 0.35, h + 0.26, tz + lz * 0.35, ear], foot = [tx, h - 0.03, tz, stem];
            tri(foot, [tx + wx * 2.4, h + 0.08, tz + wz * 2.4, ear], top);
            tri(foot, top, [tx - wx * 2.4, h + 0.08, tz - wz * 2.4, ear]);
        }
        for (let i = 0; i < 5; i++) {
            const a = rnd() * 6.28, dx = Math.cos(a), dz = Math.sin(a), h = 0.3 + rnd() * 0.35;
            tri([-dz * 0.03, 0, dx * 0.03, root], [dz * 0.03, 0, -dx * 0.03, root], [dx * 0.38, h, dz * 0.38, stem]);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        // lit from above like the ground, so no side of a stalk is black
        g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
        g.computeBoundingSphere();
        return g;
    },

    buildWheat() {
        const tuft = this.wheatTuft(), wind = { value: 0 }, you = { value: new THREE.Vector3() };
        const straw = this.mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, emissive: 0x4a370c });
        straw.customProgramCacheKey = () => 'wheat';
        straw.onBeforeCompile = (shader) => {
            shader.uniforms.uWind = wind;
            shader.uniforms.uYou = you;
            // the heads lean together in slow waves across the field
            shader.vertexShader = 'uniform float uWind; uniform vec3 uYou;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
                vec3 at = instanceMatrix[3].xyz;
                transformed.x += sin(uWind * 1.7 + at.x * 0.35 + at.z * 0.22) * 0.13 * position.y * position.y;
                // the stalks bend away from whoever is wading through them
                vec3 here = (instanceMatrix * vec4(transformed, 1.0)).xyz;
                vec2 away = here.xz - uYou.xz;
                float near = (1.0 - smoothstep(0.35, 1.5, length(away))) * step(0.05, position.y);
                vec2 shove = normalize(away + 1e-4) * near * 0.7;
                transformed += (vec3(shove.x, -near * position.y * 0.45, shove.y) * mat3(instanceMatrix)) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);`);
        };
        let seed = 7;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const patches = new Map(), dummy = new THREE.Object3D();
        for (let gs = 355; gs < 447; gs += 1.08) for (let gt = -40; gt < 40; gt += 1.08) {
            const at = gs + rnd() * 0.85, t = gt + rnd() * 0.85, p = this.at(at, t);
            const key = `${Math.floor((at - 355) / 18.5)}:${Math.floor((t + 40) / 16)}`;
            dummy.position.set(p.x, this.ground(p.x, p.z), p.z);
            dummy.rotation.set(0, rnd() * 6.3, 0);
            dummy.scale.setScalar(0.8 + rnd() * 0.3);
            dummy.updateMatrix();
            if (!patches.has(key)) patches.set(key, []);
            // dealt into the list in no order, so thinning it thins the whole patch evenly
            const list = patches.get(key);
            list.splice(Math.floor(rnd() * (list.length + 1)), 0, dummy.matrix.clone());
        }
        // straw underfoot, so the field reads as one crop even where it is thinned
        const bed = this.paint('straw', 256, (g, n, roll) => {
            g.fillStyle = '#5c4a1e'; g.fillRect(0, 0, n, n);
            for (let i = 0; i < 1500; i++) { const x = roll() * n, y = roll() * n; g.strokeStyle = ['#7d6529', '#998038', '#43361a'][i % 3]; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (roll() - 0.5) * 18, y + (roll() - 0.5) * 18); g.stroke(); }
        });
        // draped over the ground point by point: the land rolls out here
        const floor = new THREE.PlaneGeometry(80, 93, 60, 70), P = floor.attributes.position, uv = floor.attributes.uv;
        for (let i = 0; i < P.count; i++) {
            const t = P.getX(i), p = this.at(401 + P.getY(i), t);
            P.setXYZ(i, p.x, this.ground(p.x, p.z) + 0.09, p.z);
            uv.setXY(i, uv.getX(i) * 20, uv.getY(i) * 23);
        }
        floor.computeVertexNormals();
        if (floor.attributes.normal.getY(0) < 0) { floor.index.array.reverse(); floor.computeVertexNormals(); }
        const ground = new THREE.Mesh(floor, this.mat(0xffffff, { map: bed }));
        ground.receiveShadow = true;
        this.group.add(ground);
        const share = [0.45, 0.7, 1][Graphics.get().clutter] ?? 1;   // the field is thinned with the other greenery
        for (const list of patches.values()) {
            const field = new THREE.InstancedMesh(tuft, straw, list.length);
            list.forEach((m, i) => field.setMatrixAt(i, m));
            field.computeBoundingSphere();
            field.count = Math.round(list.length * share);
            field.onBeforeRender = () => { wind.value = this.t; you.value.set(GameState.x, 0, GameState.z); };
            this.group.add(field);
        }
        // the edge of the Capital's barrier
        const glow = new THREE.MeshBasicMaterial({ color: 0xd9360c, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
        const mid = Math.atan2(this.U.x, this.U.z);
        this.veil = new THREE.Mesh(new THREE.CylinderGeometry(this.BARRIER, this.BARRIER, 3.2, 160, 1, true, mid - 0.14, 0.28), glow);
        this.veil.position.y = 1.6;
        this.group.add(this.veil);
    }
});
