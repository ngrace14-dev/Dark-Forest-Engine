// [INDEXED_KEY]: VOXEL_CHARACTERS_MODULE
// Articulated voxel character rig system & world NPC instances

const CharacterEngine = {
    RIG_TEMPLATE: {
        torso: { offset: [0, 0, 0], size: [4, 4, 2] },
        head: { offset: [0, 4, 0], size: [2, 2, 2] },
        leftArm: { offset: [-3, 2, 0], size: [1, 4, 1] },
        rightArm: { offset: [3, 2, 0], size: [1, 4, 1] },
        leftLeg: { offset: [-1, -4, 0], size: [1, 4, 1] },
        rightLeg: { offset: [1, -4, 0], size: [1, 4, 1] }
    },
    actors: [
        { id: 'warden_1', name: 'Terminus Sentinel', x: -3, z: -6, tunic: '#3b82f6', phase: 0.0, patrolR: 4 },
        { id: 'warden_2', name: 'Guild Outrider', x: 5, z: -8, tunic: '#f59e0b', phase: 1.8, patrolR: 5 },
        { id: 'wendigo_1', name: 'Churn Stalker', x: 10, z: 6, tunic: '#991b1b', phase: 3.1, patrolR: 6 }
    ],

    createRig(modelId) {
        return { id: modelId, parts: this.RIG_TEMPLATE };
    },

    updateActors(t) {
        this.actors.forEach(a => {
            a.curX = a.x + Math.cos(t * 0.7 + a.phase) * a.patrolR;
            a.curZ = a.z + Math.sin(t * 0.55 + a.phase) * a.patrolR;
            a.curY = window.TerrainEngine ? window.TerrainEngine.getGroundY(a.curX, a.curZ) : 0;
        });
    }
};

window.CharacterEngine = CharacterEngine;
