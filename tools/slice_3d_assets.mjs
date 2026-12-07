// ============================================================================
// Dark Forest Engine - Layer 1 Offline 3D Asset Tomographic Slice Baker
// Usage: node tools/slice_3d_assets.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ASSET_MANIFEST } from '../src/core/asset_registry.js';
import { TomographicLayer1Atlas } from '../src/render_core/tomographic_pipeline.js';

const ROOT = process.cwd();
const OUT_FILE = path.join(ROOT, 'assets', 'tomographic_atlas.json');

const ARCHETYPES = [
    'obsidian_citadel',
    'anchor_monolith',
    'world_tree',
    'inquest_chamber',
    ...Object.keys(ASSET_MANIFEST)
];

const baked = {};
for (const id of ARCHETYPES) {
    const atlas = TomographicLayer1Atlas.bakeArchetypeSlices(id, 32, 16);
    baked[id] = {
        sliceCount: atlas.sliceCount,
        gridSize: atlas.gridSize,
        nonEmptyVoxels: atlas.nonEmptyVoxels,
        sha16: crypto.createHash('sha256').update(JSON.stringify(atlas.slices)).digest('hex').slice(0, 16)
    };
}

const payload = {
    protocol: 'TOMOGRAPHIC-LAYER1-ATLAS-1.0',
    generatedAt: new Date().toISOString(),
    archetypeCount: Object.keys(baked).length,
    archetypes: baked
};

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2), 'utf8');
console.log(`Baked Layer 1 Tomographic Atlas (${payload.archetypeCount} archetypes) -> ${OUT_FILE}`);
