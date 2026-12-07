// [INDEXED_KEY]: VOXEL_TERRAIN_MODULE
// Heightmap generation and voxel material logic

const TerrainEngine = {
    getGroundY(x, z, seed = 12345) {
        if (Math.abs(x) < 3.5 || Math.abs(z) < 3.5) return 0;
        const val = (Math.sin(x * 0.08 + seed) * Math.cos(z * 0.08 + seed)) * 3.5 + Math.sin((x + z) * 0.04) * 2.0;
        return Math.floor(val);
    },
    getSurfaceMaterial(x, z, y, groundY) {
        if (Math.abs(x) < 3.5 || Math.abs(z) < 3.5) return 10; // Stone King's Road
        if (y < groundY - 2) return 3; // Bedrock
        if (y < groundY) return 2;     // Subsurface
        return (Math.abs(Math.floor(x) + Math.floor(z)) % 7 === 0) ? 2 : 1; // Grass/moss variation
    }
};

window.TerrainEngine = TerrainEngine;
