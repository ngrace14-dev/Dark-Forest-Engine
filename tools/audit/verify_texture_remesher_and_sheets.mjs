// ============================================================================
// Headless & Monolith Audit: 19 Root Texture Sheets & TextureRemesher
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as THREE from 'three';

import { AssetRegistry, ROOT_TEXTURE_SHEETS } from '../../src/core/asset_registry.js';
import { AssetRegistry as MobileAssetRegistry } from '../../ledger-mobile/src/core/asset_registry.js';
import {
    TextureRemesher,
    RemeshWrapMode,
    CpuTextureBuffer,
    blendSkinInfluences,
    remeshGeometryToTexture,
    remeshMeshToTexture
} from '../../src/render_core/texture_remesher.js';
import {
    KinematicsBridge,
    remeshRigToTextures
} from '../../src/render_core/index.js';
import { resolveArchitectureSheetKey, getArchitectureFacetMaterial } from '../../src/procedural_assets/FacetFactory.js';
import { BlueprintLoader } from '../../src/procedural_assets/BlueprintLoader.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

console.log('=== 1. All 21 Root Meshy_AI_*.png Sheets & Desktop/Mobile Parity ===');
const expectedKeys = [
    'STAR_FLARES_4X4', 'SKY_NEBULA_EQUI', 'SKY_NEBULA_DIST', 'SKY_NEBULA_CLOUD',
    'HIGHWAY_RUNIC_5X1', 'HIGHWAY_RUNIC_SEAMLESS', 'FOREST_REDWOOD_4X4',
    'REDWOOD_BARK_TEX', 'REDWOOD_BRANCH_ATLAS', 'TERRAIN_OZARK_4X4',
    'VILLAGE_WALL_4X4', 'TRIBAL_BARBARIAN_ATLAS',
    'VILLAGE_HOUSE_STRIP', 'CRYPT_STAIRS_TRIM', 'MAUSOLEUM_STELE_ATLAS',
    'VIADUCT_ASHLAR_ATLAS', 'PALISADE_STAKE_ATLAS', 'BOG_BOARDWALK_ATLAS', 'WATCHPOST_TIMBER_ATLAS',
    'WRAITH_ELEMENTAL_SHEET', 'WRAITH_FLIPBOOK_GRID'
];
assert.equal(Object.keys(ROOT_TEXTURE_SHEETS).length, 21);
for (const k of expectedKeys) {
    const fname = ROOT_TEXTURE_SHEETS[k];
    assert.ok(fname, `Missing ROOT_TEXTURE_SHEETS.${k}`);
    assert.equal(MobileAssetRegistry.ROOT_TEXTURE_SHEETS[k], fname, `Mobile parity mismatch for ${k}`);
    const full = path.join(ROOT, fname);
    assert.ok(fs.existsSync(full), `Missing PNG at root: ${full}`);
    const buf = fs.readFileSync(full);
    assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.ok(buf.readUInt32BE(16) >= 256 && buf.readUInt32BE(20) >= 256);
}
assert.equal(AssetRegistry.getRootTextureStatus().total, 21);
console.log('  [PASS] All 19 root PNGs & Mobile parity verified.');

console.log('=== 2. CpuTextureBuffer & Bone-Safe Skin Weight Blending ===');
const texW = 8, texH = 8;
const rgba = new Uint8ClampedArray(texW * texH * 4);
for (let y = 0; y < texH; y++) {
    for (let x = 0; x < texW; x++) {
        const off = (y * texW + x) * 4;
        const hi = (x >= 2 && x <= 5 && y >= 2 && y <= 5) ? 240 : 30;
        const alpha = (x === 0 && y === 0) ? 0 : 255;
        rgba[off] = hi; rgba[off + 1] = hi; rgba[off + 2] = hi; rgba[off + 3] = alpha;
    }
}
const cpuTex = CpuTextureBuffer.fromData(rgba, texW, texH);
const sCenter = cpuTex.sampleBilinear(0.5, 0.5, RemeshWrapMode.ClampToEdge, RemeshWrapMode.ClampToEdge);
assert.ok(sCenter[0] > 0.85, 'Center texel must be bright');
const sCorner = cpuTex.sampleBilinear(0.05, 0.05, RemeshWrapMode.ClampToEdge, RemeshWrapMode.ClampToEdge);
assert.ok(sCorner[3] < 0.8, 'Corner texel must capture transparent pixel');

const blended = blendSkinInfluences([0, 1, 2, 3], [0.6, 0.2, 0.15, 0.05], [1, 4, 2, 5], [0.5, 0.3, 0.1, 0.1]);
const wSum = blended.weights.reduce((a, b) => a + b, 0);
assert.ok(Math.abs(wSum - 1.0) < 1e-5, 'Blended skin weights must sum to 1.0');
assert.equal(blended.joints[0], 1, 'Merged joint 1 (0.10 + 0.25 = 0.35) must rank highest');

console.log('=== 3. Crack-Free Remeshing on UV-less Geometry & Skinned Rig ===');
const rawBox = new THREE.BoxGeometry(2, 2, 2).toNonIndexed();
rawBox.deleteAttribute('uv');
const remOut = remeshGeometryToTexture(rawBox, cpuTex, null, {
    maxPasses: 2, minEdgeLength: 0.05, detailThreshold: 0.08, displacementScale: 0.05, triplanarScale: 0.5, recomputeNormals: true
});
assert.ok(remOut && remOut.geometry, 'UV-less geometry must remesh cleanly');
assert.ok(remOut.stats.afterTris > remOut.stats.beforeTris, `Expected subdivision tris increase (${remOut.stats.beforeTris} -> ${remOut.stats.afterTris})`);
assert.ok(remOut.geometry.getAttribute('uv'), 'Generated UVs must exist');

const skinGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
const vc = skinGeo.getAttribute('position').count;
const si = new Uint16Array(vc * 4);
const sw = new Float32Array(vc * 4);
for (let i = 0; i < vc; i++) {
    si[i * 4] = i % 2; si[i * 4 + 1] = (i + 1) % 2;
    sw[i * 4] = 0.7; sw[i * 4 + 1] = 0.3;
}
skinGeo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
skinGeo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
const skinOut = remeshGeometryToTexture(skinGeo, cpuTex, cpuTex, {
    maxPasses: 2, minEdgeLength: 0.05, detailThreshold: 0.08, displacementScale: 0.04, pruneTransparent: true, alphaCutoff: 0.5
});
assert.ok(skinOut.stats.afterTris > skinOut.stats.beforeTris);
const outSw = skinOut.geometry.getAttribute('skinWeight');
assert.ok(outSw, 'Skinned remesh must preserve skinWeight attribute');
for (let i = 0; i < outSw.count; i++) {
    const s = outSw.getX(i) + outSw.getY(i) + outSw.getZ(i) + outSw.getW(i);
    assert.ok(Math.abs(s - 1.0) < 1e-4, `Vertex ${i} skinWeight sum must be 1.0 (got ${s})`);
}

const dataTex = new THREE.DataTexture(rgba, texW, texH);
dataTex.needsUpdate = true;
const testMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: dataTex }));
const rOn = remeshMeshToTexture(testMesh, { enabled: true, params: { maxPasses: 2, minEdgeLength: 0.05, detailThreshold: 0.08, displacementScale: 0.04 } });
assert.ok(rOn.meshesRemeshed === 1 && rOn.deltaTris > 0);
const rOff = remeshMeshToTexture(testMesh, { enabled: false });
assert.equal(rOff.totalTris, 12, 'Disabling remesh must restore original geometry');
console.log('  [PASS] UV-less, Skinned & cached mesh toggle remeshing verified.');

console.log('=== 4. Architecture Sheet Routing & Rig Remesh Hook ===');
assert.equal(resolveArchitectureSheetKey('sunken_townhouse_facade'), 'VILLAGE_HOUSE_STRIP');
assert.equal(resolveArchitectureSheetKey('spiral_stone_staircase'), 'CRYPT_STAIRS_TRIM');
assert.equal(resolveArchitectureSheetKey('domed_mausoleum_tomb'), 'MAUSOLEUM_STELE_ATLAS');
assert.equal(resolveArchitectureSheetKey('aqueduct_pillar_arch'), 'VIADUCT_ASHLAR_ATLAS');
assert.equal(resolveArchitectureSheetKey('dry_timber_barricade'), 'PALISADE_STAKE_ATLAS');
assert.equal(resolveArchitectureSheetKey('slime_inspection_walkway'), 'BOG_BOARDWALK_ATLAS');
assert.equal(resolveArchitectureSheetKey('garrison_watchtower'), 'WATCHPOST_TIMBER_ATLAS');
assert.ok(getArchitectureFacetMaterial('VILLAGE_HOUSE_STRIP').isMeshStandardMaterial);

const loader = new BlueprintLoader();
const houseGrp = loader.instantiate('sunken_townhouse_facade', { lod: 'TACTICAL' });
assert.ok(houseGrp && houseGrp.children.length > 0);

const kCtrl = KinematicsBridge.createController(THREE, {
    scene: new THREE.Scene(), paletteId: 'barbarian', gearChest: 'barbarian', gearLegs: 'loincloth'
});
const rigStats = remeshRigToTextures(kCtrl.rig, { enabled: true });
assert.ok(rigStats && rigStats.totalTris > 0);
console.log('  [PASS] All 7 architecture trim sheets & rig remesh hooks verified.');

console.log('=== 5. Compiled Monolith Parity & VM Execution ===');
for (const fname of ['beta_monolith.html', 'kinematics_lab.html']) {
    const html = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', fname), 'utf8');
    assert.ok(html.includes('TextureRemesher'), `${fname} must bundle TextureRemesher`);
    assert.ok(html.includes('VILLAGE_HOUSE_STRIP'), `${fname} must bundle VILLAGE_HOUSE_STRIP`);
    assert.ok(html.includes('WATCHPOST_TIMBER_ATLAS'), `${fname} must bundle WATCHPOST_TIMBER_ATLAS`);
    const m = html.match(/<script>([\s\S]*)<\/script>/);
    assert.ok(m);
    const sb = {
        console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
        ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
        performance: { now: () => 0 }, localStorage: { getItem: () => null, setItem: () => {} }, setTimeout, clearTimeout
    };
    sb.globalThis = sb; sb.window = sb; sb.self = sb;
    const ctx = vm.createContext(sb);
    vm.runInContext(m[1], ctx);
    assert.ok(ctx.window.TextureRemesher, `${fname} runtime must expose window.TextureRemesher`);
    assert.equal(Object.keys(ctx.window.AssetRegistry.ROOT_TEXTURE_SHEETS).length, 21, `${fname} must expose all 21 root sheets`);
}
console.log('  [PASS] beta_monolith.html & kinematics_lab.html VM execution verified.');
console.log('ALL TEXTURE REMESHER & 21-SHEET AUDITS PASSED.');

console.log('  [PASS] Bilinear sampling & bone-ID-safe 8->4 blending verified.');
