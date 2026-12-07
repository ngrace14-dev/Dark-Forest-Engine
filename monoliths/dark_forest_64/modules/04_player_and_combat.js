// [INDEXED_KEY]: PLAYER_RIG_BRIDGE
// Replaced GLB skeleton with DOOM Voxel articulation
const { CharacterEngine } = window;

const createVoxelPlayer = (modelId) => {
    return CharacterEngine.createRig(modelId);
};
window.createVoxelPlayer = createVoxelPlayer;
