import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { RendererCore, UltraHD4KRenderer, RenderHooks, PaletteManager } from '../../src/render_core/index.js';
import MobileRendererCore from '../../ledger-mobile/src/render_core/index.js';

console.log('================================================================================');
console.log('🎨🛡️ VERIFYING ISOLATED RENDER CORE, 4K UHD PIPELINE & OFFLINE MONOLITHS');
console.log('================================================================================');

// 1. Desktop & Mobile RenderCore Parity
assert.equal(RendererCore.version, MobileRendererCore.version);
assert.equal(PaletteManager.PAL.CYAN, '#00e8d8');

let hookFired = false;
RenderHooks.addHook('post-render', 'audit_test_hook', (_ctx, frame) => {
    if (frame?.tag === 'audit') hookFired = true;
});
RenderHooks.run('post-render', { fillStyle: '', fillRect() {} }, { width: 320, height: 240, tag: 'audit' });
assert.equal(hookFired, true, 'RenderHooks must execute registered post-render hooks');
RenderHooks.removeHook('post-render', 'audit_test_hook');

// 2. Verify all 3 offline-first monolith exports exist & contain zero external http(s) script/link CDNs
const exportsDir = path.resolve('monoliths/exports');
for (const file of ['grand_theft_barrier_fuel.html', 'fuel_crisis.html', 'dark_forest_64.html']) {
    const html = fs.readFileSync(path.join(exportsDir, file), 'utf8');
    assert.ok(html.includes('[INDEXED_KEY]'), `${file} must have [INDEXED_KEY] header`);
    assert.equal(/<(script|link)[^>]+(src|href)=["']https?:\/\//i.test(html), false, `${file} must be 100% offline-first (zero CDNs)`);
}

// 3. Verify bundled Three.js + UltraHD4KRenderer inside dark_forest_64.html executes cleanly in headless VM
const df64Html = fs.readFileSync(path.join(exportsDir, 'dark_forest_64.html'), 'utf8');
const idxJson = JSON.parse(fs.readFileSync('monoliths/dark_forest_64/monolith.index.json', 'utf8'));
const threeMod = idxJson.modules.find(m => m.file === 'node_modules/three/');
const coreMod = idxJson.modules.find(m => m.file === 'src/render_core/');
assert.ok(threeMod && coreMod, 'dark_forest_64 index must track bundled Three.js and src/render_core/');

const lines = df64Html.split('\n');
const threeAndCoreSlice = [
    ...lines.slice(threeMod.exportLineRange[0] - 1, threeMod.exportLineRange[1]),
    ...lines.slice(coreMod.exportLineRange[0] - 1, coreMod.exportLineRange[1]),
    '({ THREE, UltraHD4KRenderer, RendererCore, RenderHooks })'
].join('\n');

const sandbox = { window: undefined, self: undefined };
sandbox.window = sandbox;
sandbox.self = sandbox;
const ctxObj = vm.runInNewContext(threeAndCoreSlice, sandbox);

assert.equal(typeof ctxObj.THREE.WebGLRenderer, 'function', 'Bundled THREE.WebGLRenderer must exist');
assert.equal(typeof ctxObj.THREE.ShaderMaterial, 'function', 'Bundled THREE.ShaderMaterial must exist');
assert.notEqual(ctxObj.THREE.ACESFilmicToneMapping, undefined, 'ACESFilmicToneMapping must be exported for 4K UHD');

// 4. Test 4K Ultra-HD Quality Preset Switching headlessly
const uhdDims = UltraHD4KRenderer.compute4KTargetDimensions(2560, 1440, 1, 1.5);
assert.equal(uhdDims.width, 3840);
assert.equal(uhdDims.height, 2160);

const mockRenderer = {
    pixelRatio: 1,
    shadowMap: { enabled: false, type: null },
    toneMapping: 0,
    toneMappingExposure: 1.0,
    capabilities: { getMaxAnisotropy: () => 16 },
    setPixelRatio(r) { this.pixelRatio = r; }
};
const mockPostMat = {
    uniforms: {
        tDiffuse: { value: null },
        uResolution: { value: { x: 480, y: 270, set(x, y) { this.x = x; this.y = y; } } },
        uUltraHD: { value: 0.0 }
    }
};
const mockSun = { castShadow: false, shadow: { mapSize: { width: 512, height: 512 }, camera: { near: 1, far: 100, left: -10, right: 10, top: 10, bottom: -10 }, bias: 0 } };
const mockRt64 = { width: 480, height: 270, texture: 'tex64' };
const mockRt4K = { width: 1920, height: 1080, texture: 'tex4k', setSize(w, h) { this.width = w; this.height = h; } };
const mockTex = { magFilter: null, minFilter: null, anisotropy: 1, needsUpdate: false };

globalThis.THREE = ctxObj.THREE;
UltraHD4KRenderer.applyQualityPreset({
    ultraHD: true, renderer: mockRenderer, rt64: mockRt64, rt4K: mockRt4K,
    postMat: mockPostMat, sunLight: mockSun, textures: { t: mockTex }
});
assert.equal(mockPostMat.uniforms.uUltraHD.value, 1.0, 'uUltraHD shader uniform must enable in 4K mode');
assert.equal(mockRenderer.shadowMap.enabled, true, '4K mode must enable PCFSoftShadowMap');
assert.equal(mockSun.castShadow, true, '4K mode must enable directional sun shadows');
assert.equal(mockTex.anisotropy, 16, '4K mode must enable max anisotropic texture filtering');

UltraHD4KRenderer.applyQualityPreset({
    ultraHD: false, renderer: mockRenderer, rt64: mockRt64, rt4K: mockRt4K,
    postMat: mockPostMat, sunLight: mockSun, textures: { t: mockTex }
});
assert.equal(mockPostMat.uniforms.uUltraHD.value, 0.0, '64-Bit mode must disable uUltraHD');
assert.equal(mockRenderer.shadowMap.enabled, false, '64-Bit mode must disable soft shadows');

console.log('✅ ALL RENDER CORE, 4K UHD PIPELINE & 3 OFFLINE MONOLITH CHECKS PASSED!');
