// ============================================================================
// Audit: Main Rune Path Exclusion, Ramps, Step-Up/Down, Capital Stone Textures & Solid Buildings
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as THREE from 'three';

import { AssetRegistry, ROOT_TEXTURE_SHEETS } from '../../src/core/asset_registry.js';
import { ProceduralSurfaceManager } from '../../src/render_core/renderer_4k.js';
import { createBetaKingsChainHighway } from '../../src/render_core/roman_highway_vfx.js';
import {
    resolveCircleObbPushOut,
    resolveSolidBuildingCollisions,
    sampleSolidBuildingTopHeight
} from '../../src/render_core/kinematics/wall_run.js';
import { VillageLayoutEngine, OBB2D } from '../../src/procedural_assets/VillageLayoutEngine.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const layoutsJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'blueprints', 'settlement_layouts.json'), 'utf8'));

console.log('=== 1. Main Rune Path Building/Wall Exclusion in VillageLayoutEngine ===');
const capCfg = {
    ...layoutsJson.settlements.capital_aethelgard,
    externalHighways: [
        { dirX: -0.3247, dirZ: -0.9458, rStart: 18, rEnd: 245, width: 26.5 }
    ]
};
const capLayout = VillageLayoutEngine.generate(capCfg);
assert.equal(VillageLayoutEngine.verifyLayoutOBBs(capLayout).ok, true, 'Capital layout with Main Rune Path exclusion must have zero OBB overlaps');

const runeCorridorOBB = new OBB2D((-0.3247 * 135), (-0.9458 * 135), -0.3247, -0.9458, 12.2, 110, 'test_corridor');
for (const b of capLayout.buildings) {
    if (b.zoneType === 'PLAZA_ANCHOR') continue;
    const bOBB = new OBB2D(b.x, b.z, b.forwardNormal.x, b.forwardNormal.z, (b.width || 4) * 0.45, (b.depth || 4) * 0.45, 'b');
    assert.equal(bOBB.intersects(runeCorridorOBB, 0.05), false, `Building/wall ${b.assetId} (${b.zoneType}) at (${b.x.toFixed(1)}, ${b.z.toFixed(1)}) must NOT spawn on Main Rune Path`);
}
for (const p of capLayout.props) {
    const pOBB = new OBB2D(p.x, p.z, 0, 1, 0.8, 0.8, 'p');
    assert.equal(pOBB.intersects(runeCorridorOBB, 0.05), false, `Prop ${p.assetId} must NOT spawn on Main Rune Path`);
}
assert.ok(Array.isArray(capLayout.solidColliders) && capLayout.solidColliders.length > 500, 'Capital layout must emit solidColliders');
console.log(`  [PASS] Capital generated ${capLayout.buildings.length} buildings & ${capLayout.solidColliders.length} solid colliders with 0 on Main Rune Path.`);

console.log('=== 2. Main Rune Path Solid Height & Start/End Village Ramps ===');
const scene = new THREE.Scene();
const mockChain = [
    { id: 'aethel', x: 0, z: 0, plazaRadius: 28, perimeterRadius: 195 },
    { id: 'oakheart', x: 0, z: -1000, plazaRadius: 15, perimeterRadius: 52 },
    { id: 'gallows', x: 1000, z: -1500, plazaRadius: 15, perimeterRadius: 52 }
];
const hw = createBetaKingsChainHighway(THREE, scene, mockChain, { rampLength: 12.0 });
const rampNames = hw.macroRoot.children.map(c => c.name).filter(n => n.includes('ramp'));
assert.deepEqual(rampNames, ['highway_start_ramp_0', 'highway_end_ramp_0', 'highway_start_ramp_1', 'highway_end_ramp_1']);
assert.equal(hw.sampleRoadSurfaceHeight(0, -10), 0, 'Inside central plaza (along < 28) height must be 0');
const hStartMid = hw.sampleRoadSurfaceHeight(0, -34);
assert.ok(hStartMid > 0.18 && hStartMid < 0.28, `Start ramp midpoint height expected ~0.225, got ${hStartMid}`);
const hMidRoad = hw.sampleRoadSurfaceHeight(0, -500);
assert.ok(Math.abs(hMidRoad - 0.45) < 1e-4, `Main highway crown expected 0.45, got ${hMidRoad}`);
const hSidewalk = hw.sampleRoadSurfaceHeight(10.8, -500);
assert.ok(Math.abs(hSidewalk - 0.29) < 1e-4, `Crepido sidewalk expected 0.29, got ${hSidewalk}`);
const hEndMid = hw.sampleRoadSurfaceHeight(0, -979);
assert.ok(hEndMid > 0.18 && hEndMid < 0.28, `End ramp midpoint height expected ~0.225, got ${hEndMid}`);
assert.equal(hw.sampleRoadSurfaceHeight(0, -992), 0, 'Inside destination central plaza height must be 0');
console.log('  [PASS] Start/End village ramps & solid stepped carriageway/sidewalk heights verified.');
console.log('=== 3. Solid Building Collision & Rooftop Support Math ===');
const testHouseNode = {
    house: { x: 0, z: 0 },
    perimeterRadius: 195,
    solidBoxes: [
        { cx: 10, cz: 0, ux: 1, uz: 0, fx: 0, fz: 1, halfW: 2.5, halfD: 2.5, topY: 6.5, tag: 'building' },
        { cx: -2.45, cz: -30, ux: 1, uz: 0, fx: 0, fz: 1, halfW: 1.30, halfD: 1.70, topY: 6.0, tag: 'perimeter_gate_tower' },
        { cx:  2.45, cz: -30, ux: 1, uz: 0, fx: 0, fz: 1, halfW: 1.30, halfD: 1.70, topY: 6.0, tag: 'perimeter_gate_tower' }
    ]
};
const pWalk = { x: 8.0, y: 0, z: 0 };
const vWalk = { x: 5.0, z: 0 };
const colHit = resolveSolidBuildingCollisions(pWalk, vWalk, { radius: 0.42, houseNodes: [testHouseNode] });
assert.equal(colHit.collided, true);
assert.ok(pWalk.x <= 10 - 2.5 - 0.42 + 1e-4, `Player must be pushed outside solid building face (got x=${pWalk.x})`);
assert.ok(Math.abs(vWalk.x) < 1e-4, 'Inward velocity into building wall must be stripped');

const gateCenter = { x: 0, y: 0, z: -30 };
assert.equal(resolveSolidBuildingCollisions(gateCenter, null, { radius: 0.42, houseNodes: [testHouseNode] }).collided, false, 'Barbican gatehouse central archway must remain walkable');
assert.equal(sampleSolidBuildingTopHeight(10, 0, 6.4, [testHouseNode]), 6.5, 'Jumping above building topY must support player on roof');
console.log('  [PASS] Solid building OBB push-out, velocity slide, gatehouse archway & roof support verified.');

console.log('=== 4. Stone Atlas Trim Slicing & Capital Material Support ===');
assert.ok(ROOT_TEXTURE_SHEETS.VILLAGE_WALL_4X4 && ROOT_TEXTURE_SHEETS.VIADUCT_ASHLAR_ATLAS);
const capCob = ProceduralSurfaceManager.createWetCobbleMaterial(THREE, {
    cacheKey: 'test_cap_cob', atlasSheet: 'VILLAGE_WALL_4X4', atlasMosaic: [[0, 0], [1, 0], [2, 0], [3, 0]]
});
const capSw = ProceduralSurfaceManager.createSidewalkMaterial(THREE, {
    cacheKey: 'test_cap_sw', atlasSheet: 'VIADUCT_ASHLAR_ATLAS', atlasCols: 2, atlasRows: 2, atlasMosaic: [[0, 0], [1, 0], [0, 1], [1, 1]]
});
assert.ok(capCob && capSw);
console.log('ALL HEADLESS RUNE PATH, RAMP, CAPITAL STONE & SOLID BUILDING AUDITS PASSED.');
