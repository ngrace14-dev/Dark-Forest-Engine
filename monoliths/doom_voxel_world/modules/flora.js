// [INDEXED_KEY]: VOXEL_FLORA_MODULE
// Standard trees, redwoods, and foliage scattering

const FloraEngine = {
    trees: [],
    seededChunks: new Set(),

    populateChunk(cx, cz) {
        const key = cx + '_' + cz;
        if (this.seededChunks.has(key)) return;
        this.seededChunks.add(key);
        const seed = Math.abs(cx * 73856093 ^ cz * 19349663) || 17;
        for (let i = 0; i < 6; i++) {
            const lx = ((seed + i * 37) % 14) - 7;
            const lz = ((seed + i * 53) % 14) - 7;
            const wx = cx * 16 + lx + 8;
            const wz = cz * 16 + lz + 8;
            if (Math.abs(wx) < 5 || Math.abs(wz) < 5) continue;
            if (window.BuildingEngine && window.BuildingEngine.isSolidAt(wx, wz)) continue;
            this.trees.push({
                x: wx, z: wz,
                height: 6 + (i % 4) * 2,
                radius: 1.6 + (i % 2) * 0.6,
                isRedwood: i % 3 === 0
            });
        }
    }
};

window.FloraEngine = FloraEngine;
