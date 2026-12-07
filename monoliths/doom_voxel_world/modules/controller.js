// [INDEXED_KEY]: VOXEL_CONTROLLER
// Mapping game controls to Voxel character rig

window.VoxelController = {
    state: { x: 0, z: 0 },

    handleMovement(input) {
        // Translate WASD input -> voxel grid movement
        if (input.dx) this.state.x += input.dx;
        if (input.dz) this.state.z += input.dz;
        
        // Snap to terrain
        if (window.TerrainEngine) {
            const y = window.TerrainEngine.getGroundY(this.state.x, this.state.z);
            console.log(Voxel Controller moved to [, , ]);
            
            // Sync with global bridge
            if (window.RendererEngine) {
                window.RendererEngine.updatePlayerPosition(this.state.x, y, this.state.z);
            }
        }
    }
};
