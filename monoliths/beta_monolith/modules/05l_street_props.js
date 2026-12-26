// Capital dressing from the Meshy sets: textured houses in place of the flat blocks, and things left in the street.
const StreetDressing = {
    // flat block type -> one of the three textured houses
    HOUSES: {
        bakery: 'kit_house_residential', weaver: 'kit_house_tavern', plague_infirmary: 'kit_house_tavern',
        sunken_townhouse_facade: 'kit_house_slate', timber_apothecary: 'kit_house_slate'
    },
    // limewash and weather differ from door to door
    WASHES: [0xffffff, 0xe9d9c0, 0xd6c3ae, 0xcfd2cc, 0xf1e3d0, 0xbfae9c],
    // id, size on the ground or in height (metres), solid half width and half depth, how often it turns up
    PROPS: [
        ['barrels', { width: 1.7 }, 0.85, 0.7, 5],
        ['crates', { height: 1.5 }, 0.7, 0.55, 5],
        ['sacks', { width: 1.6 }, 0.75, 0.6, 4],
        ['woodpile', { height: 1.5 }, 0.7, 0.5, 4],
        ['bench', { width: 2.0, longSideX: true }, 1.0, 0.4, 3],
        ['stand', { width: 2.0, longSideX: true }, 1.0, 0.65, 3],
        ['cart', { width: 3.0, longSideX: true }, 1.4, 0.8, 2],
        ['trough', { width: 2.4, longSideX: true }, 1.2, 0.45, 2],
        ['signpost', { height: 2.8 }, 0.35, 0.35, 1],
        ['well', { height: 3.1 }, 1.0, 1.0, 1]
    ],

    async houses(world, city) {
        for (const [assetId, kit] of Object.entries(this.HOUSES)) {
            // houses are pooled block by block; each pool has one mesh per material
            const blocks = new Map(), m = new THREE.Matrix4();
            city.traverse((n) => {
                if (!n.isInstancedMesh || !n.name.startsWith(`Instanced_${assetId}_`)) return;
                n.getMatrixAt(0, m);
                const key = `${m.elements[12]},${m.elements[14]}`;
                if (!blocks.has(key)) blocks.set(key, []);
                blocks.get(key).push(n);
            });
            if (!blocks.size) continue;
            const box = new THREE.Box3();
            for (const part of blocks.values().next().value) { part.geometry.computeBoundingBox(); box.union(part.geometry.boundingBox); }
            const size = box.getSize(new THREE.Vector3());
            // the slate house is narrow and tall, so its height is held to the block it replaces
            const piece = await world.loadKitMesh(kit, { width: size.x, depth: size.z, flat: kit === 'kit_house_slate' ? size.y * 1.3 : 0 });
            if (!piece) continue;
            for (const parts of blocks.values()) {
                parts.forEach((inst, i) => {
                    if (i > 0) { inst.visible = false; return; }
                    inst.geometry = piece.geometry;
                    inst.material = piece.material;
                    const tint = new THREE.Color();
                    for (let k = 0; k < inst.count; k++) {
                        inst.getMatrixAt(k, m);
                        const v = Math.abs(Math.sin(m.elements[12] * 3.17 + m.elements[14] * 7.31)) * 997;
                        inst.setColorAt(k, tint.setHex(this.WASHES[Math.floor(v) % this.WASHES.length]));
                    }
                    inst.computeBoundingBox();
                    inst.computeBoundingSphere();
                });
            }
        }
    },

    // one prop by the front of roughly every third house, clear of walls, roads and each other
    place(layout, solids) {
        const bag = [];
        this.PROPS.forEach((p) => { for (let i = 0; i < p[4]; i++) bag.push(p); });
        const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
        const inBox = (x, z, o, pad) => Math.abs((x - o.cx) * o.ux + (z - o.cz) * o.uz) < o.halfW + pad
            && Math.abs((x - o.cx) * o.fx + (z - o.cz) * o.fz) < o.halfD + pad;
        const onRoad = (x, z, pad) => layout.roads.some((r) => r.points.some((b, i) => {
            if (!i) return false;
            const a = r.points[i - 1], dx = b.x - a.x, dz = b.z - a.z;
            const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
            return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < (r.width || 4) * 0.3 + pad;
        }));
        const out = [];
        for (const b of layout.buildings) {
            if (!this.HOUSES[b.assetId] || Math.hypot(b.x, b.z) > 190) continue;
            if (hash(b.x, b.z) > 0.5) continue;
            const len = Math.hypot(b.forwardNormal.x, b.forwardNormal.z) || 1;
            const fx = b.forwardNormal.x / len, fz = b.forwardNormal.z / len, ux = fz, uz = -fx;
            // the thing drawn for this door, or failing room for it, one of the smaller ones
            const first = bag[Math.floor(hash(b.z, b.x) * bag.length)];
            for (const [id, , halfW, halfD] of [first, this.PROPS[1], this.PROPS[2]]) {
                const ahead = (b.depth || 5) * 0.675 + halfD + 0.15, side = (hash(b.x + 3, b.z) - 0.5) * 3.5;
                const x = b.x + fx * ahead + ux * side, z = b.z + fz * ahead + uz * side;
                // the walk to the castle and the guild forecourt stay open
                if ((z < -28 && Math.abs(x) < 9) || Math.hypot(x + 23.4, z + 13.5) < 15) continue;
                if (onRoad(x, z, halfD) || solids.some((o) => inBox(x, z, o, halfD - 0.15))) continue;
                if (out.some((p) => Math.hypot(p.x - x, p.z - z) < 5)) continue;
                out.push({ id, x, z, rotY: Math.atan2(fx, fz), collider: { cx: x, cz: z, ux, uz, fx, fz, halfW, halfD, topY: 1.2, tag: 'street_prop' } });
                break;
            }
        }
        // wells and carts are too big for a doorstep, so they stand in open ground around each quarter
        const open = (id, halfW, halfD, turn, from) => {
            const pad = Math.max(halfW, halfD);
            for (let r = from; r < 150; r += 1.5) {
                const x = Math.cos(turn) * r, z = Math.sin(turn) * r;
                if ((z < -28 && Math.abs(x) < 9) || Math.hypot(x + 23.4, z + 13.5) < 18 || onRoad(x, z, pad)
                    || solids.some((o) => inBox(x, z, o, pad)) || out.some((p) => Math.hypot(p.x - x, p.z - z) < 5)) continue;
                const rotY = -turn - Math.PI / 2, fx = Math.sin(rotY), fz = Math.cos(rotY);
                out.push({ id, x, z, rotY, collider: { cx: x, cz: z, ux: fz, uz: -fx, fx, fz, halfW, halfD, topY: 1.2, tag: 'street_prop' } });
                return;
            }
        };
        for (const turn of [0.55, 2.55, 3.75, 5.75]) open('well', 1.0, 1.0, turn, 34);
        for (const turn of [0.2, 0.9, 1.9, 2.9, 3.5, 4.3, 5.2, 6.0]) open('cart', 1.4, 0.8, turn, 32);
        return out;
    },

    async props(world, city, layout) {
        const solids = world.houseNodes?.[0]?.solidBoxes;
        if (!solids) return;
        const spots = this.place(layout, solids), dummy = new THREE.Object3D();
        for (const [id, size] of this.PROPS) {
            const here = spots.filter((s) => s.id === id);
            const piece = here.length && await world.loadKitMesh(`kit_prop_${id}`, size);
            if (!piece) continue;
            const inst = new THREE.InstancedMesh(piece.geometry, piece.material, here.length);
            inst.name = `street_${id}`;
            here.forEach((s, i) => {
                dummy.position.set(s.x, 0.05, s.z);
                dummy.rotation.set(0, s.rotY, 0);
                dummy.updateMatrix();
                inst.setMatrixAt(i, dummy.matrix);
                solids.push(s.collider);
            });
            inst.computeBoundingBox();
            inst.computeBoundingSphere();
            city.add(inst);
        }
    },

    async dress(world, city, layout) {
        await this.houses(world, city);
        await this.props(world, city, layout);
        // walls, houses and props are all placed now, so the streets can be mapped
        const solids = world.houseNodes?.[0]?.solidBoxes;
        if (solids && typeof Townsfolk !== 'undefined') Townsfolk.buildGrid(solids);
    }
};
