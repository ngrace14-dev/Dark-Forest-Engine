// [INDEXED_KEY]: VOXEL_FLORA_MODULE
// Standard trees, redwoods, and foliage scattering

const FloraEngine = {
    populateChunk(cx, cz) {
        console.log('Scattering flora for chunk ' + cx + ', ' + cz);
        const seed = cx * 1000 + cz;
    }
};

window.FloraEngine = FloraEngine;
