# Dark Forest Engine - Architecture Brief

## 1. Stack, Build System & Workspace Map
- Runtime: Node.js, Browser native ES Modules
- Languages: JavaScript (ESNext), GLSL, HTML5, CSS3
- Dependencies (package.json): alea, poisson-disk-sampling, rapier, recast-navigation, seedrandom, simplex-noise, three, three-pathfinding, ws.

## 2. Headless Simulation Core & Data Structures
- WORLD_CONSTANTS (src/core/world_constants.js):
`javascript
export const WORLD_CONSTANTS = Object.freeze({
    TILE_SIZE_FEET: 5n,
    TILES_PER_MILE: 1056n,
    CHUNK_SIZE: 100n,
    WORLD_DIAMETER_MILES: 500000n,
    WORLD_RADIUS_MILES: 250000n,
    FOREST_AREA_SQ_MILES: 196349540849,
    FOREST_INNER_RADIUS_TILES: 211200000n,
    MOUNTAIN_RING_THICKNESS_MILES: 50000n,
    MOUNTAIN_RING_THICKNESS_TILES: 52800000n
});
`

## 3. Render Pipeline & Monolith Build Architecture
- Monolith Builder (monoliths/build_monolith.mjs): Compiles modular JS + zero-CDN inline CSS into standalone .html exports in monoliths/exports/.
- Shared Render Core (src/render_core/index.js): PaletteManager, RenderHooks, SpriteCache, CanvasRenderer, UltraHD4KRenderer.

## 4. Coordinate Systems & Floating-Origin Precision
- Simulation Space: 64-bit BigInt / Float64 global world coordinates (wx, wz).
- Renderer Space: Camera-relative 32-bit Float32 GPU space (gpuX = wx - camX, gpuZ = wz - camZ).

## 5. Simulation-to-Renderer Integration Seams
- Simulation Tick: Fixed-rate headless tick updating agent positions.
- Render Interop: SimBridge snapshot ingestion & ring-buffer interpolation (sampleRenderState).

## 6. Asset & Rig Pipeline
- Chassis Binding (src/render_core/rig_controller.js): BODY_PLANS (HUMANOID, QUADRUPED, ARACHNID, DRAGON, PROP).
- Tileset (assets/tileset.json): Material palettes and Shift lighting states (normalCycle vs whiteVoidShift).

## 7. Known Constraints & Guardrails
1. Strict Topic Isolation.
2. Simulation-First (headless capable).
3. Player-Facing Systems Frozen (July Push).
4. No Full-File Rewrites on Monoliths (use build_monolith.mjs).
