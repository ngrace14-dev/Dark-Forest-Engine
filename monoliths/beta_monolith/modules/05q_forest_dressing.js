// What lies between the redwoods: fallen timber, stone, fern and brush, with the odd wayside shrine
// by the King's Chain. Streamed with the old growth, and the same on every visit to the same spot.
const ForestDressing = {
    CELL: 7, RADIUS: 70,
    // id, size in metres, share of the ground, solid radius (0 = walk through)
    KINDS: [
        ['fern', { height: 1.6 }, 34, 0], ['shrub', { height: 1.7 }, 14, 0], ['rocks', { width: 1.8 }, 10, 0],
        ['log', { width: 7.5, longSideX: true }, 5, 0], ['stump', { height: 2.6 }, 4, 1.3],
        ['boulders', { width: 4.0 }, 4, 1.7], ['snag', { height: 9 }, 2, 0.9]
    ],
    meshes: null, loading: false, solid: [],

    async load(world) {
        if (this.loading) return;
        this.loading = true;
        const room = Math.ceil(Math.PI * (this.RADIUS / this.CELL + 2) ** 2), meshes = {};
        for (const [id, size] of [...this.KINDS, ['shrine', { height: 2.8 }]]) {
            const piece = await world.loadKitMesh(id === 'shrine' ? 'kit_mark_shrine' : `kit_forest_${id}`, size);
            if (!piece) continue;
            // the painted textures are dark for the canopy's shade; lift them so shapes read from above
            const material = piece.material.clone(), leafy = id === 'fern' || id === 'shrub';
            material.color.setRGB(...(leafy ? [2.0, 2.5, 1.6] : [1.6, 1.6, 1.5]));
            if (leafy) material.side = THREE.DoubleSide;
            const m = new THREE.InstancedMesh(piece.geometry, material, room);
            m.name = `dressing_${id}`;
            m.count = 0;
            m.frustumCulled = false;
            m.receiveShadow = true;
            meshes[id] = m;
        }
        this.meshes = meshes;
        if (OldGrowth.origin) OldGrowth.origin = null;   // lay the ground again now the models are in
    },

    place(world) {
        if (!this.meshes) { this.load(world); return; }
        for (const m of Object.values(this.meshes)) { if (m.parent !== OldGrowth.group) OldGrowth.group.add(m); m.count = 0; }
        const px = GameState.x, pz = GameState.z, c = this.CELL, span = Math.ceil(this.RADIUS / c);
        const ci = Math.round(px / c), cj = Math.round(pz / c), total = this.KINDS.reduce((n, k) => n + k[2], 0);
        const chain = world._kingsChainHighway, dummy = new THREE.Object3D(), shrines = new Set();
        const put = (id, x, z, turn, scale) => {
            const m = this.meshes[id];
            if (!m || m.count >= m.instanceMatrix.count) return false;
            dummy.position.set(x, world.sampleGroundHeight(x, z, true) - 0.08, z);
            dummy.rotation.set(0, turn, 0);
            dummy.scale.setScalar(scale);
            dummy.updateMatrix();
            m.setMatrixAt(m.count++, dummy.matrix);
            return true;
        };
        this.solid = [];
        for (let i = ci - span; i <= ci + span; i++) {
            for (let j = cj - span; j <= cj + span; j++) {
                const h = (k) => OldGrowth.hash(i, j, k + 20);
                const x = i * c + (h(1) - 0.5) * c * 0.9, z = j * c + (h(2) - 0.5) * c * 0.9;
                if (Math.hypot(x - px, z - pz) > this.RADIUS || Math.hypot(x, z) < 335 || world.isPointInSettlementPlaza(x, z)) continue;
                if (typeof Opening !== 'undefined' && Opening.reserved(x, z)) continue;
                if (typeof TileGrid5x5 !== 'undefined' && TileGrid5x5.isPointOnAnchoredRoad(x, z)) continue;
                const near = chain?.findNearestSegment(x, z);
                if (near && near.dist < chain.bedHalfWidth + 1.5) continue;
                // one shrine to about 160 m of road, turned to face it
                if (near && near.dist < chain.bedHalfWidth + 8) {
                    const stretch = Math.floor(near.along / 160);
                    if (!shrines.has(stretch) && Math.abs(near.along - stretch * 160 - 80) < c * 2
                        && !OldGrowth.trees.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 2)) {
                        const gx = chain.findNearestSegment(x + 1, z).dist - chain.findNearestSegment(x - 1, z).dist;
                        const gz = chain.findNearestSegment(x, z + 1).dist - chain.findNearestSegment(x, z - 1).dist;
                        if (put('shrine', x, z, Math.atan2(-gx, -gz), 1)) { shrines.add(stretch); this.solid.push({ x, z, r: 0.8 }); continue; }
                    }
                }
                if (h(3) > 0.78) continue;
                let roll = h(4) * total, kind = this.KINDS[0];
                for (const k of this.KINDS) { kind = k; roll -= k[2]; if (roll < 0) break; }
                const scale = 0.75 + h(5) * 0.6;
                // nothing solid through a trunk
                if (OldGrowth.trees.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + (kind[0] === 'log' ? 3.5 : 1.0))) continue;
                if (!kind[3] && h(7) >= Graphics.share()) continue;   // walk-through growth can be thinned or left out
                if (put(kind[0], x, z, h(6) * Math.PI * 2, scale) && kind[3]) this.solid.push({ x, z, r: kind[3] * scale });
            }
        }
        for (const m of Object.values(this.meshes)) m.instanceMatrix.needsUpdate = true;
    },

    obstacles() {
        return this.solid.filter((s) => Math.hypot(s.x - GameState.x, s.z - GameState.z) < 30)
            .map((s) => ({ kind: 'circle', x: s.x, z: s.z, r: s.r, topY: 2.5, tag: 'forest_dressing' }));
    }
};

// The plaza's monuments and last flat buildings, each swapped for a textured model of the same height.
const CapitalLandmarks = {
    // name in the town, model, and whether it is fitted to the old footprint (buildings) or height (monuments)
    SINGLES: [
        ['Arch_02_DefiledStainedGlassArchway', 'kit_mark_gatearch'], ['Relic_47_BlindfoldedSaintEffigy', 'kit_mark_statue'],
        ['Light_73_RunicWaypointObelisk', 'kit_mark_waystone'], ['Town_13_PlagueInfirmary', 'kit_mark_infirmary', true],
        ['Town_11_TimberApothecary', 'kit_house_alchemist', true], ['Town_14_SunkenTownhouseFacade', 'kit_house_slate', true],
        ['Building_09_Weaver', 'kit_house_tavern', true]
    ],
    SPIRES: { ruined_basilica_spire: 'kit_mark_spire', domed_mausoleum_tomb: 'kit_mark_mausoleum' },
    done: {}, pieces: {},

    // each model is read once, at one metre, and every town's copy is scaled from it
    piece(world, kit, footprint) {
        const key = `${kit}:${footprint ? 'w' : 'h'}`;
        return this.pieces[key] || (this.pieces[key] = world.loadKitMesh(kit, footprint ? { width: 1, depth: 1 } : { height: 1 }));
    },

    async dress(world, city) {
        for (const [name, kit, footprint] of this.SINGLES) {
            const found = [], stood = new Set();
            world.scene.traverse((n) => {
                if (n.name !== name || n.userData.replaced) return;
                for (let p = n.parent; p; p = p.parent) if (p.name === name) return;
                found.push(n);
            });
            for (const old of found) {
                old.updateWorldMatrix(true, true);
                const inverse = old.matrixWorld.clone().invert(), box = new THREE.Box3(), part = new THREE.Box3();
                old.traverse((n) => {
                    if (!n.isMesh) return;
                    n.geometry.computeBoundingBox();
                    box.union(part.copy(n.geometry.boundingBox).applyMatrix4(inverse.clone().multiply(n.matrixWorld)));
                });
                if (box.isEmpty()) continue;
                const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
                const spot = old.getWorldPosition(new THREE.Vector3()), at = `${Math.round(spot.x)},${Math.round(spot.z)}`;
                if (stood.has(at)) { old.visible = false; continue; }   // two stand-ins on one spot need only one model
                stood.add(at);
                const piece = await this.piece(world, kit, footprint);
                if (!piece) continue;
                const mesh = new THREE.Mesh(piece.geometry, piece.material);
                mesh.name = `landmark_${name}`;
                mesh.castShadow = mesh.receiveShadow = true;
                mesh.position.set(centre.x, box.min.y, centre.z);
                if (footprint) mesh.scale.set(size.x, size.x, size.z); else mesh.scale.setScalar(size.y);
                old.add(mesh);
                // only the flat parts go; lamps, markers and floating crystals stay
                old.traverse((n) => { if (n.isMesh && n !== mesh && !/Crystal/.test(n.name)) n.visible = false; });
                old.userData.replaced = true;
                this.done[name] = (this.done[name] || 0) + 1;
            }
        }
        const pooled = [];
        city.traverse((n) => { if (n.isInstancedMesh) pooled.push(n); });
        for (const [assetId, kit] of Object.entries(this.SPIRES)) {
            for (const inst of pooled.filter((n) => n.name.startsWith(`Instanced_${assetId}_`))) {
                inst.geometry.computeBoundingBox();
                const size = inst.geometry.boundingBox.getSize(new THREE.Vector3());
                const piece = await this.piece(world, kit, false);
                if (!piece) continue;
                inst.geometry = piece.geometry.clone().scale(size.y, size.y, size.y);
                inst.material = piece.material;
                inst.computeBoundingBox();
                inst.computeBoundingSphere();
                this.done[assetId] = (this.done[assetId] || 0) + inst.count;
            }
        }
    }
};
