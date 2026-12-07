// [INDEXED_KEY]: VOXEL_TERRAIN_MODULE
const TerrainEngine = {
    // Deterministic heightmap params for regional profiles
    getGroundY(x, z, seed = 12345) {
        // Simple deterministic noise proxy
        const val = (Math.sin(x * 0.1 + seed) * Math.cos(z * 0.1 + seed)) * 5;
        return Math.floor(val);
    },
    getSurfaceMaterial(x, z, y, groundY) {
        if (y < groundY - 2) return 3; // Bedrock
        if (y < groundY) return 2;     // Subsurface
        return 1;                      // Surface
    }
};
