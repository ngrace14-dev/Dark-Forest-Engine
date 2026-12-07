// [INDEXED_KEY]: VOXEL_CHARACTERS_MODULE
// Articulated voxel character rig system

const CharacterEngine = {
    createRig(modelId) {
        return {
            torso: { x: 0, y: 10, z: 0 },
            head: { x: 0, y: 14, z: 0 },
            arms: { left: [-2, 12, 0], right: [2, 12, 0] }
        };
    }
};

window.CharacterEngine = CharacterEngine;
