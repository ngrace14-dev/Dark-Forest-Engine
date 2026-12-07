// [INDEXED_KEY]: VOXEL_BRIDGE_ENGINE
// Bridges main game state to the Voxel monolith renderer

window.VoxelBridge = {
    init() {
        console.log('Voxel Bridge initialized');
    },
    
    // Sync state: Should be called within the engine's main requestAnimationFrame loop
    syncState(engineState) {
        if (!engineState) return;
        
        // Voxel World scaling: 1 engine unit = 2.0 voxel units
        const voxelX = Math.floor((engineState.partyX || 0) * 0.5);
        const voxelZ = Math.floor((engineState.partyZ || 0) * 0.5);
        
        // Push state to Voxel monolith renderer
        if (window.RendererEngine && typeof window.RendererEngine.updatePlayerPosition === 'function') {
            window.RendererEngine.updatePlayerPosition(voxelX, 0, voxelZ);
        }
    }
};
