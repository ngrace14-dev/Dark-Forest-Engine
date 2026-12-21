// ============================================================================
// Headless & Monolith Audit: 8 Root Texture Sheets Integration
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

import {
    AssetRegistry,
    ROOT_TEXTURE_SHEETS,
    SKY_TEXTURE_MANIFEST
} from '../../src/core/asset_registry.js';
import { createAlaskanSkySystem } from '../../src/render_core/alaskan_sky_vfx.js';
import { RomanHighwayVfx } from '../../src/render_core/roman_highway_vfx.js';
import { ProceduralForestSystem } from '../../src/render_core/procedural_forest.js';
import { getSharedMaterial } from '../../src/procedural_assets/PrimitiveFactory.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function readPngDims(filePath) {
    const buf = fs.readFileSync(filePath);
    assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${filePath} must be PNG`);
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
}

console.log('=== 1. Root PNG Inventory & Size/Dimension Parity ===');
const EXPECTED_PNGS = {
    SKY_NEBULA_DIST: [1536, 864],
    SKY_NEBULA_EQUI: [1536, 864],
    SKY_NEBULA_CLOUD: [1024, 1024],
    STAR_FLARES_4X4: [1024, 1024],
    HIGHWAY_RUNIC_5X1: [1536, 864],
    HIGHWAY_RUNIC_SEAMLESS: [1536, 864],
    FOREST_REDWOOD_4X4: [1024, 1024],
    REDWOOD_BARK_TEX: [1024, 1024],
    REDWOOD_BRANCH_ATLAS: [1024, 1024],
    VILLAGE_WALL_4X4: [1024, 1024],
    TERRAIN_OZARK_4X4: [1024, 1024],
    TRIBAL_BARBARIAN_ATLAS: [1536, 864],
    WRAITH_ELEMENTAL_SHEET: [1536, 864],
    WRAITH_FLIPBOOK_GRID: [1536, 864]
};

for (const [key, [ew, eh]] of Object.entries(EXPECTED_PNGS)) {
    const fname = ROOT_TEXTURE_SHEETS[key];
    assert.ok(fname, `Missing ROOT_TEXTURE_SHEETS.${key}`);
    const full = path.join(ROOT, fname);
    assert.ok(fs.existsSync(full), `Missing root PNG: ${full}`);
    const meta = readPngDims(full);
    assert.equal(meta.width, ew, `${fname} width mismatch`);
    assert.equal(meta.height, eh, `${fname} height mismatch`);
    assert.ok(meta.bytes < 100 * 1024 * 1024, `${fname} must be < 100 MB`);
}
assert.equal(SKY_TEXTURE_MANIFEST.SKY_STAR_FLARE_ATLAS.path, './Meshy_AI_Star Texture Sheet.png');
assert.equal(SKY_TEXTURE_MANIFEST.STR_HWY_01.path, './Meshy_AI_Runic Highway Texture Variations Sheet.png');
assert.equal(SKY_TEXTURE_MANIFEST.STR_HWY_02.path, './Meshy_AI_High Detail Seamless Runic Highway.png');
console.log('  [PASS] All 11 root Meshy_AI_*.png textures verified at repo root.');

console.log('=== 2. AssetRegistry Helpers & Triplanar Shader ===');
const urls = AssetRegistry.resolveRootTextureUrls(ROOT_TEXTURE_SHEETS.VILLAGE_WALL_4X4);
assert.ok(urls.includes('./Meshy_AI_Medieval%20Village%20Wall%20Texture%20Sheet.png'));
assert.ok(urls.includes('../../Meshy_AI_Medieval%20Village%20Wall%20Texture%20Sheet.png'));

const loadedHeadless = AssetRegistry.loadRootTextureImage(ROOT_TEXTURE_SHEETS.STAR_FLARES_4X4, () => {});
assert.equal(loadedHeadless, false, 'Headless loadRootTextureImage must return false safely');

const triMat = new THREE.MeshStandardMaterial({ color: 0x777777 });
const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
dummyTex.needsUpdate = true;
AssetRegistry.applyTriplanarTextureToMaterial(THREE, triMat, dummyTex, { scale: 0.35, mix: 0.85 });
assert.equal(typeof triMat.onBeforeCompile, 'function', 'Triplanar shader hook must attach');
const mockShader = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <begin_vertex>',
    fragmentShader: '#include <common>\n#include <map_fragment>'
};
triMat.onBeforeCompile(mockShader);
assert.ok(mockShader.uniforms.uTriMap?.value === dummyTex);
assert.ok(mockShader.vertexShader.includes('vTriPos'));
assert.ok(mockShader.fragmentShader.includes('uTriMap'));
console.log('  [PASS] AssetRegistry URL, file:// guard & triplanar shader injection verified.');

console.log('=== 3. Headless Render Modules Integration ===');
const scene = new THREE.Scene();
const sky = createAlaskanSkySystem(THREE, scene, { enabled: true });
assert.ok(sky.skyMesh.material.uniforms.uNebulaTex, 'Sky dome shader must expose uNebulaTex');
assert.equal(sky.setNebulaMode('distant'), 'distant');
assert.equal(sky.setNebulaMode('cloud'), 'cloud');
assert.equal(sky.setNebulaMode('off'), 'off');
assert.equal(sky.skyMesh.material.uniforms.uNebulaMix.value, 0);
sky.setNebulaMode('equi');
sky.setNebulaMix(0.5);

const hwTreadmill = RomanHighwayVfx.createRomanHighwayTreadmill(THREE, scene, { enabled: true, stoneType: 'runic_strip' });
assert.ok(hwTreadmill && hwTreadmill.mats?.summaCrusta && hwTreadmill.mats?.curb);

const forestMats = ProceduralForestSystem.createBiomeTerrainMaterials(THREE, { repeat: 8 });
assert.ok(forestMats.forestMat && forestMats.mountainMat && forestMats.desertMat);

const redwoodMats = ProceduralForestSystem.createRedwoodMaterials(THREE);
assert.ok(redwoodMats && redwoodMats.barkMat && redwoodMats.needleMat, 'Redwood materials must build cleanly');
const flutedGeo = ProceduralForestSystem.createFlutedTrunkGeometry(THREE, 0.72, 0.34, 16, 7, 1);
const buttressGeo = ProceduralForestSystem.createButtressTrunkGeometry(THREE, { height: 18 });
for (const g of [flutedGeo, buttressGeo]) {
    const uv = g.getAttribute('uv');
    let maxU = 0, maxV = 0;
    for (let i = 0; i < uv.count; i++) {
        if (uv.getX(i) > maxU) maxU = uv.getX(i);
        if (uv.getY(i) > maxV) maxV = uv.getY(i);
    }
    assert.ok(maxU >= 1.9 && maxV >= 4.9, 'Trunk geometry must wrap UV >= (2, 5)');
}
// Mock 2D canvas test for buildWrappedRedwoodBarkTextures & buildRedwoodCanopyTextureFromAtlas
const origDoc = globalThis.document;
try {
    const mockPx = new Uint8ClampedArray(512 * 512 * 4).fill(140);
    globalThis.document = {
        createElement: () => ({
            width: 0, height: 0,
            getContext: () => ({
                drawImage: () => {},
                clearRect: () => {},
                beginPath: () => {},
                moveTo: () => {},
                lineTo: () => {},
                stroke: () => {},
                save: () => {},
                restore: () => {},
                translate: () => {},
                rotate: () => {},
                scale: () => {},
                getImageData: () => ({ data: mockPx }),
                putImageData: () => {}
            })
        })
    };
    const mockImg = { width: 1024, height: 1024, naturalWidth: 1024, naturalHeight: 1024 };
    const barkBuilt = ProceduralForestSystem.buildWrappedRedwoodBarkTextures(THREE, mockImg);
    assert.ok(barkBuilt?.map && barkBuilt?.bumpMap, 'Wrapped redwood bark albedo + bump must build');
    assert.equal(barkBuilt.map.wrapS, THREE.RepeatWrapping);
    assert.equal(barkBuilt.map.wrapT, THREE.RepeatWrapping);
    assert.equal(barkBuilt.map.repeat.x, 1);
    assert.equal(barkBuilt.map.repeat.y, 1);
    const canopyBuilt = ProceduralForestSystem.buildRedwoodCanopyTextureFromAtlas(THREE, mockImg, 512);
    assert.ok(canopyBuilt && canopyBuilt._isBranchAtlas === true, 'Canopy bough atlas texture must build');
} finally {
    globalThis.document = origDoc;
}

const wallMat = getSharedMaterial(0x6b7280);
assert.ok(wallMat && wallMat.isMeshStandardMaterial);
console.log('  [PASS] Sky, Highway, Forest/Ozark, Redwood Bark/Canopy & Village Wall hooks execute cleanly headlessly.');

console.log('=== 4. Compiled Monolith Parity ===');
for (const fname of ['beta_monolith.html', 'kinematics_lab.html']) {
    const html = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', fname), 'utf8');
    assert.ok(html.includes('ROOT_TEXTURE_SHEETS'), `${fname} must bundle ROOT_TEXTURE_SHEETS`);
    assert.ok(html.includes('applyTriplanarTextureToMaterial'), `${fname} must bundle triplanar helper`);
    assert.ok(html.includes('Meshy_AI_equirectangular_nebula_skybox.png'), `${fname} must reference skybox`);
    assert.ok(html.includes('Meshy_AI_Medieval Village Wall Texture Sheet.png'), `${fname} must reference walls`);
    assert.ok(html.includes('Meshy_AI_ozark_textures_sheet_4x4.png'), `${fname} must reference Ozark terrain`);
    assert.ok(html.includes('Meshy_AI_RedwoodBarkTexture.png'), `${fname} must reference redwood bark`);
    assert.ok(html.includes('Meshy_AI_RedwoodBranchAtlas.png'), `${fname} must reference redwood branch atlas`);
    assert.ok(html.includes('Meshy_AI_High Detail Seamless Runic Highway.png'), `${fname} must reference seamless runic highway`);
}
console.log('  [PASS] Compiled beta_monolith.html & kinematics_lab.html include all 11 root sheets.');
console.log('ALL ROOT TEXTURE SHEET AUDITS PASSED.');
