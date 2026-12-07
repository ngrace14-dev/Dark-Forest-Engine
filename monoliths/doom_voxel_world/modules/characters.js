// [INDEXED_KEY]: VOXEL_CHARACTERS_MODULE
// Articulated voxel character rig system

const CharacterEngine = {
    // Defines articulation points (offsets from torso origin)
    RIG_TEMPLATE: {
        torso: { offset: [0, 0, 0], size: [4, 4, 2] },
        head: { offset: [0, 4, 0], size: [2, 2, 2] },
        leftArm: { offset: [-3, 2, 0], size: [1, 4, 1] },
        rightArm: { offset: [3, 2, 0], size: [1, 4, 1] },
        leftLeg: { offset: [-1, -4, 0], size: [1, 4, 1] },
        rightLeg: { offset: [1, -4, 0], size: [1, 4, 1] }
    },

    createRig(modelId) {
        // Returns rig structure for the renderer to instance
        return {
            id: modelId,
            parts: this.RIG_TEMPLATE
        };
    }
};

window.CharacterEngine = CharacterEngine;
