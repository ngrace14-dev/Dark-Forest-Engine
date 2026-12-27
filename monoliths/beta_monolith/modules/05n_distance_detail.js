// Things far from the player are drawn with a much lighter copy of the same model. Each set keeps
// its full list of places and shares them out between a near and a far mesh as the player moves.
const DistanceDetail = {
    sets: [], at: null, timer: null,

    add(near, farPiece, radius) {
        if (!near || !farPiece) return;
        const count = near.count;
        const matrices = Array.from({ length: count }, (_, i) => { const m = new THREE.Matrix4(); near.getMatrixAt(i, m); return m; });
        const colors = near.instanceColor ? Array.from({ length: count }, (_, i) => { const c = new THREE.Color(); near.getColorAt(i, c); return c; }) : null;
        const far = new THREE.InstancedMesh(farPiece.geometry, near.material, count);
        far.name = `far_detail_${near.name}`;
        far.userData.noShadowCast = true;    // out of reach of the shadow around the player
        near.parent.add(far);
        this.sets.push({ near, far, matrices, colors, radius });
        this.at = null;
        this.update();
        if (!this.timer) this.timer = setInterval(() => this.update(), 300);
    },

    update() {
        const px = GameState.x, pz = GameState.z;
        const low = GameState.fxSettings?.qualityTier === 'low' || World3D._smBudget?.gradeName === 'low';
        if (this.at && Math.hypot(px - this.at.x, pz - this.at.z) < 3 && low === this.at.low) return;
        this.at = { x: px, z: pz, low };
        for (const set of this.sets) {
            const reach = set.radius * (Graphics.get().view === 'near' ? 0.4 : low ? 0.7 : 1), edge = Graphics.reach + 8;
            let n = 0, f = 0;
            set.matrices.forEach((m, i) => {
                const off = Math.hypot(m.elements[12] - px, m.elements[14] - pz);
                if (off > edge) return;
                const close = off < reach;
                const mesh = close ? set.near : set.far, slot = close ? n++ : f++;
                mesh.setMatrixAt(slot, m);
                if (set.colors) mesh.setColorAt(slot, set.colors[i]);
            });
            for (const [mesh, used] of [[set.near, n], [set.far, f]]) {
                mesh.count = used;
                mesh.instanceMatrix.needsUpdate = true;
                if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
                mesh.computeBoundingBox();
                mesh.computeBoundingSphere();
            }
        }
    }
};
