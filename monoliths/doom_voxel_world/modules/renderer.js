// [INDEXED_KEY]: VOXEL_RENDERER_MODULE
const RendererEngine = {
    playerPos: { x: 0, y: 0, z: 0 },
    chunks: new Map(),
    init(canvasId) {},
    updatePlayerPosition(vx, vy, vz) {
        this.playerPos = { x: vx, y: vy, z: vz };
        this.renderChunksAroundPlayer();
    },
    renderChunksAroundPlayer() {
        const cx = Math.floor(this.playerPos.x / 16);
        const cz = Math.floor(this.playerPos.z / 16);
        for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
                const chunkId = (cx + dx).toString() + '_' + (cz + dz).toString();
                if (!this.chunks.has(chunkId)) {
                    this.generateChunk(cx + dx, cz + dz);
                }
            }
        }
    },
    generateChunk(cx, cz) {
        this.chunks.set(cx.toString() + '_' + cz.toString(), { generated: true });
    }
};
window.RendererEngine = RendererEngine;
