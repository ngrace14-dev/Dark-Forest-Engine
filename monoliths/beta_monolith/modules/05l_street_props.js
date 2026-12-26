// Capital dressing from the Meshy sets: textured houses in place of the flat blocks, and things left in the street.
const StreetDressing = {
    // flat block type -> one of the three textured houses
    HOUSES: {
        bakery: 'kit_house_residential', weaver: 'kit_house_tavern', plague_infirmary: 'kit_house_tavern',
        sunken_townhouse_facade: 'kit_house_slate', timber_apothecary: 'kit_house_slate',
        brewery: 'kit_house_brewery', alchemist: 'kit_house_alchemist'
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

    // the lone brewery standing on the plaza is a placeholder too
    async plazaBrewery(world, city) {
        const old = city.getObjectByName('Building_05_Brewery');
        if (!old) return;
        old.updateWorldMatrix(true, true);
        // measured square to its own axes, so a turned building is not oversized
        const inverse = old.matrixWorld.clone().invert(), box = new THREE.Box3(), part = new THREE.Box3();
        old.traverse((n) => {
            if (!n.isMesh) return;
            n.geometry.computeBoundingBox();
            box.union(part.copy(n.geometry.boundingBox).applyMatrix4(inverse.clone().multiply(n.matrixWorld)));
        });
        const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
        const piece = await world.loadKitMesh('kit_house_brewery', { width: size.x, depth: size.z });
        if (!piece) return;
        const mesh = new THREE.Mesh(piece.geometry, piece.material);
        mesh.name = 'plaza_brewery';
        mesh.position.set(centre.x, box.min.y, centre.z).applyMatrix4(old.matrixWorld);
        old.matrixWorld.decompose(new THREE.Vector3(), mesh.quaternion, new THREE.Vector3());
        old.parent.worldToLocal(mesh.position);
        mesh.quaternion.premultiply(old.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
        old.parent.add(mesh);
        old.visible = false;
    },

    // flagstones for the floors under the houses and for the practice walls by the start
    surfaces(world, city) {
        if (!world.capitalPaveMat) return;
        const stone = (tint) => { const m = world.capitalPaveMat.clone(); m.color.setHex(tint); return m; };
        // texture laid by world position, on whichever pair of axes each face looks along
        const lay = (mesh, material, metres) => {
            mesh.updateWorldMatrix(true, false);
            const geo = mesh.geometry.clone();
            if (!geo.getAttribute('normal')) geo.computeVertexNormals();
            const pos = geo.getAttribute('position'), normal = geo.getAttribute('normal'), uv = new Float32Array(pos.count * 2);
            const p = new THREE.Vector3(), n = new THREE.Vector3(), turn = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
            for (let i = 0; i < pos.count; i++) {
                p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
                n.fromBufferAttribute(normal, i).applyMatrix3(turn);
                const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
                uv.set(ay >= ax && ay >= az ? [p.x / metres, p.z / metres] : ax > az ? [p.z / metres, p.y / metres] : [p.x / metres, p.y / metres], i * 2);
            }
            geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
            mesh.geometry = geo;
            mesh.material = material;
        };
        const walks = city.getObjectByName('Settlement_Sidewalks_And_Foundations');
        if (walks) lay(walks, stone(0xb9ad9c), 3.5);
        const blocks = stone(0xffffff);
        blocks.color.setRGB(1.8, 1.72, 1.6);   // paler dressed stone, so they read as something to climb
        world.parkourMeshes?.forEach((mesh) => lay(mesh, blocks, 2.5));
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
        this.surfaces(world, city);
        await this.houses(world, city);
        await this.plazaBrewery(world, city);
        await this.props(world, city, layout);
        if (typeof CapitalLandmarks !== 'undefined') await CapitalLandmarks.dress(world, city);
        // walls, houses and props are all placed now, so the streets can be mapped
        const solids = world.houseNodes?.[0]?.solidBoxes;
        if (solids && typeof Townsfolk !== 'undefined') Townsfolk.buildGrid(solids);
    }
};
