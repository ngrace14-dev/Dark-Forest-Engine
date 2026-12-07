// [INDEXED_KEY]: VOXEL_BRIDGE_ENGINE
// Bridges main game state to the Voxel monolith renderer

window.VoxelBridge = {
    init() {
        console.log('Voxel Bridge initialized');
    },
    
    // Maps game state (Engine party pos, etc) to Voxel grid coordinates
    syncState(engineState) {
        if (!engineState || !engineState.partyX || !engineState.partyZ) return;
        
        // Voxel World scaling: 1 engine unit = 2.0 voxel units
        const voxelX = Math.floor(engineState.partyX * 0.5);
        const voxelZ = Math.floor(engineState.partyZ * 0.5);
        
        console.log(Syncing party to Voxel World at [, ]);
        
        // If Voxel Engine exists, update its local controller/renderer
        if (window.RendererEngine) {
            // Placeholder: Call RendererEngine.updatePlayerPosition(voxelX, voxelZ)
        }
    }
};
