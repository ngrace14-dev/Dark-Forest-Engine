// [INDEXED_KEY]: VOXEL_CONTROLLER
// Mapping game controls to Voxel character rig

window.VoxelController = {
    state: { x: 0, z: 0, yaw: 0 },

    handleMovement(input) {
        // Rotation: Q and E rotate the camera yaw
        if (input.key === 'q' || input.key === 'Q') this.state.yaw += 0.1;
        if (input.key === 'e' || input.key === 'E') this.state.yaw -= 0.1;
        
        // Movement: Forward based on yaw
        if (input.dx) {
            this.state.x += Math.sin(this.state.yaw) * input.dx;
            this.state.z += Math.cos(this.state.yaw) * input.dx;
        }

        if (window.RendererEngine) {
            window.RendererEngine.updatePlayerPosition(this.state.x, 0, this.state.z);
            // Apply yaw to renderer
            if (window.RendererEngine.setCameraYaw) {
                window.RendererEngine.setCameraYaw(this.state.yaw);
            }
        }
    }
};
