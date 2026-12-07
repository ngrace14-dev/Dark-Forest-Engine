// [INDEXED_KEY]: VOXEL_FLORA_MODULE
// Trees, redwoods, and foliage scattering

const FloraEngine = {
    generateTree(x, y, z) {
        return { type: 'TREE', height: 8 };
    },
    generateRedwood(x, y, z) {
        return { type: 'REDWOOD', height: 32 };
    }
};
