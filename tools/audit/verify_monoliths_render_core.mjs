import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { RendererCore, UltraHD4KRenderer, RigController, BODY_PLANS, animateChassis, getRequiredNodesForPlan, StructuralProjection, STRUCTURAL_SCALE, buildCapitalCoreLayout, projectGridTo64BitGroup, RenderHooks, PaletteManager } from '../../src/render_core/index.js';
import MobileRendererCore from '../../ledger-mobile/src/render_core/index.js';
import { MnemonicCalibration } from '../../src/systems/mnemonic_calibration.js';
import MobileMnemonicCalibration from '../../ledger-mobile/src/systems/mnemonic_calibration.js';
import { BetaGateway } from '../../src/systems/beta_gateway.js';
import MobileBetaGateway from '../../ledger-mobile/src/systems/beta_gateway.js';
import { MONOLITH_CATALOG } from '../../monoliths/monolith_registry.js';

console.log('================================================================================');
console.log('🎨🛡️ VERIFYING ISOLATED RENDER CORE, RIG CONTROLLER, 4K UHD & 4 OFFLINE MONOLITHS');
console.log('================================================================================');

// 1. Desktop & Mobile RenderCore + MnemonicCalibration Parity
assert.equal(RendererCore.version, MobileRendererCore.version);
assert.equal(MnemonicCalibration.computeCoherence(), MobileMnemonicCalibration.computeCoherence());
MnemonicCalibration.state.freq = MnemonicCalibration.state.targetFreq;
MnemonicCalibration.state.phase = MnemonicCalibration.state.targetPhase;
MnemonicCalibration.state.gain = MnemonicCalibration.state.targetGain;
assert.equal(MnemonicCalibration.computeCoherence(), 100, 'MnemonicCalibration must lock at 100% coherence when aligned');
assert.equal(PaletteManager.PAL.CYAN, '#00e8d8');
assert.ok(BODY_PLANS.DRAGON.tail && BODY_PLANS.QUADRUPED.tail && BODY_PLANS.ARACHNID.tail, 'All beast/dragon chassis must have tail enabled');
assert.deepEqual(getRequiredNodesForPlan('DRAGON', true).slice(0, 4), ['torso', 'head', 'left_arm', 'right_arm']);

// 1b. Headless Multi-Chassis RigController Verification (Dragon Wings, Universal Tail & Static Prop)
const mkNode = () => ({ position: { x: 0, y: 0, z: 0, copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; }, clone() { return { ...this }; } }, rotation: { x: 0, y: 0, z: 0, copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; }, clone() { return { ...this }; } } });
const dRefs = { torso: mkNode(), head: mkNode(), left_leg: mkNode(), right_leg: mkNode(), left_wing: mkNode(), right_wing: mkNode(), tail: mkNode() };
const dRest = Object.fromEntries(Object.entries(dRefs).map(([k, v]) => [k, { pos: v.position.clone(), rot: v.rotation.clone() }]));
animateChassis(dRefs, dRest, 'WALK', 0.5, 'DRAGON');
assert.ok(dRefs.left_wing.rotation.z > 0.45, 'Dragon wings must stay tucked during WALK');
assert.notEqual(dRefs.tail.rotation.y, 0, 'Dragon tail must sway during WALK');
animateChassis(dRefs, dRest, 'FLIGHT', 0.25, 'DRAGON');
assert.ok(dRefs.left_wing.rotation.z > 0.30, 'Dragon wings must flap during FLIGHT');
animateChassis(dRefs, dRest, 'DODGE_HOP', 0.25, 'DRAGON');
assert.ok(dRefs.torso.position.y > 0.05, 'Dragon wing dodge hop must elevate torso');
animateChassis(dRefs, dRest, 'WING_KNOCKBACK', 0.5, 'DRAGON');
assert.ok(Math.abs(dRefs.left_wing.rotation.y) > 0.1, 'Dragon wing knockback must sweep forward');
const propRef = { torso: mkNode() };
const propRest = { torso: { pos: propRef.torso.position.clone(), rot: propRef.torso.rotation.clone() } };
animateChassis(propRef, propRest, 'WALK', 1.0, 'PROP');
assert.equal(propRef.torso.position.y, 0, 'Static PROP must skip animateChassis');

// 1c. 8-Bit Capital -> 64-Bit Structural Projection Verification (Grid-Scaled 2.0u/tile, Decoupled Fluid Movement)
assert.equal(STRUCTURAL_SCALE.CELL_WORLD_SIZE, 2.0);
assert.equal(STRUCTURAL_SCALE.STAGE_SPECS[1].worldSize, 2000);
assert.equal(STRUCTURAL_SCALE.STAGE_SPECS[2].worldSize, 2900);
assert.equal(STRUCTURAL_SCALE.STAGE_SPECS[3].worldSize, 4100);
const capS1 = buildCapitalCoreLayout(1, { halfSpan: 34, ruined: false });
assert.equal(capS1.size, 69);
assert.equal(capS1.sliceWorldDiameter, 138);
assert.ok(capS1.tiles.includes(16) && capS1.tiles.includes(8) && capS1.tiles.includes(11), 'Capital slice must project MONOLITH_2X2, CURTAIN_WALL, and BARBICAN_GATE');

let hookFired = false;
RenderHooks.addHook('post-render', 'audit_test_hook', (_ctx, frame) => {
    if (frame?.tag === 'audit') hookFired = true;
});
RenderHooks.run('post-render', { fillStyle: '', fillRect() {} }, { width: 320, height: 240, tag: 'audit' });
assert.equal(hookFired, true, 'RenderHooks must execute registered post-render hooks');
RenderHooks.removeHook('post-render', 'audit_test_hook');

// 2. Verify all offline-first monolith exports exist & contain zero external http(s) script/link CDNs
const exportsDir = path.resolve('monoliths/exports');
for (const file of ['beta_monolith.html', 'grand_theft_barrier_fuel.html', 'fuel_crisis.html', 'dark_forest_64.html', 'rig_forge.html', 'terrain_forge.html']) {
    const html = fs.readFileSync(path.join(exportsDir, file), 'utf8');
    assert.ok(html.includes('[INDEXED_KEY]'), `${file} must have [INDEXED_KEY] header`);
    assert.equal(/<(script|link)[^>]+(src|href)=["']https?:\/\//i.test(html), false, `${file} must be 100% offline-first (zero CDNs)`);
}

// 2b. Verify BetaGateway parity, Beta Monolith Phase 2.3R VM execution, and Home Screen button order
assert.equal(BetaGateway.state.targetFile, MobileBetaGateway.state.targetFile);
const betaEntry = MONOLITH_CATALOG.find(m => m.id === 'beta_monolith');
assert.ok(betaEntry && betaEntry.rosterHidden === true, 'beta_monolith must register with rosterHidden: true so it stays separate from legacy module roster');
for (const homePath of ['index.html', 'ledger-mobile/index.html']) {
    const homeHtml = fs.readFileSync(homePath, 'utf8');
    const betaIdx = homeHtml.indexOf('id="btn-begin-beta"');
    const archiveIdx = homeHtml.indexOf('monolith-actions-row');
    assert.ok(betaIdx !== -1 && archiveIdx !== -1 && betaIdx < archiveIdx, `${homePath} must place btn-begin-beta above monolith-actions-row`);
}
const betaHtml = fs.readFileSync(path.join(exportsDir, 'beta_monolith.html'), 'utf8');
const betaIdxJson = JSON.parse(fs.readFileSync('monoliths/beta_monolith/monolith.index.json', 'utf8'));
const betaLines = betaHtml.split('\n');
const betaMods = betaIdxJson.modules.filter(m => m.file.startsWith('modules/'));
assert.equal(betaMods.length, 6, 'beta_monolith must compile all 6 Phase 2.3R modules');
const betaSlice = [
    ...betaMods.flatMap(m => betaLines.slice(m.exportLineRange[0] - 1, m.exportLineRange[1])),
    '({ BetaMonolith, GameState, NOBLE_HOUSES_19, FUEL_PIPELINE_8, SANCTUARIES, FOLK_POEMS_11, SKILL_MATRIX_56, SkillEngine, RunicTallyEngine, CompactedHistoryEngine })'
].join('\n');
const betaVm = {
    window: {},
    document: { readyState: 'loading', getElementById: () => null, addEventListener: () => {} },
    addEventListener: () => {},
    performance: { now: () => 0 }
};
betaVm.window = betaVm;
const betaOut = vm.runInNewContext(betaSlice, betaVm);
assert.equal(betaOut.BetaMonolith.status, 'PHASE_2_3R_ACTIVE');
assert.equal(betaOut.NOBLE_HOUSES_19.length, 19);
assert.equal(betaOut.NOBLE_HOUSES_19.filter(h => h.blessed10).length, 10);
assert.equal(betaOut.FUEL_PIPELINE_8.length, 8);
assert.equal(betaOut.FOLK_POEMS_11.length, 11);
assert.equal(betaOut.SKILL_MATRIX_56.length, 56);
assert.equal(betaOut.SANCTUARIES.aegis_rest.paragons.length, 4);

// Verify Day-1 Tier-1 Career Gating & Void-Navigator truth gating
const day1Careers = betaOut.SKILL_MATRIX_56.filter(s => betaOut.SkillEngine.canSeeCareerOnBoard(s, 1, betaOut.GameState.houseFavor));
assert.ok(day1Careers.length > 0 && day1Careers.every(s => s.tier === 1), 'Day 1 Careers Board must strictly expose Tier-1 careers only');
const voidNav = betaOut.SkillEngine.getSkill('void_navigator');
assert.equal(betaOut.SkillEngine.canSeeCareerOnBoard(voidNav, 5, betaOut.GameState.houseFavor), false, 'Void-Navigator must stay locked without 100+ Nav/Cart & truth');
betaOut.SkillEngine.getSkill('navigator').points = 110;
betaOut.SkillEngine.getSkill('cartographer').points = 110;
betaOut.GameState.witnessedCosmologicalTruth = true;
assert.equal(betaOut.SkillEngine.canSeeCareerOnBoard(voidNav, 5, betaOut.GameState.houseFavor), true, 'Void-Navigator must unlock once Nav/Cart >=100 & truth witnessed');

// Verify Differential >185 Atrophy (1.50/d Combat vs 0.20/d Practical) & >195 Breakthrough
const combatSk = betaOut.SkillEngine.getSkill('MELEE_ATT');
const practicalSk = betaOut.SkillEngine.getSkill('chef');
combatSk.points = 196; combatSk.lastUsedDay = 1;
practicalSk.points = 196; practicalSk.lastUsedDay = 1;
betaOut.SkillEngine.getSkill('FOCUS').points = 197;
betaOut.SkillEngine.evolveInField('LORE', 176); // 20 + 176 = 196 -> 3+ skills > 195
assert.equal(betaOut.GameState.perfectBreakthrough, true, '3+ skills >195 must trigger Perfect Cultivation Breakthrough');
betaOut.SkillEngine.applyDailyAtrophyRollover(3);
assert.equal(combatSk.points, 194.5, 'Combat skill >185 must decay at 1.50 pts/day');
assert.equal(practicalSk.points, 195.8, 'Practical skill >185 must decay at 0.20 pts/day');

// Verify RunicTallyEngine Stock/Foil checksums & CompactedHistoryEngine 5-stage erosion
const stick = betaOut.RunicTallyEngine.mintSplitTally('aethel', 'ISSUE', 'FUEL', 15);
assert.equal(betaOut.RunicTallyEngine.verifySplitTally(stick.stockShard, stick.foilShard).valid, true);
assert.equal(betaOut.RunicTallyEngine.verifySplitTally(stick.stockShard, { ...stick.foilShard, notches: '|' }).valid, false);
const pkt = betaOut.CompactedHistoryEngine.mintFactPacket('TEST', 'Test Event', 'Raw telemetry event');
assert.equal(pkt.stage, 0);
for (let i = 0; i < 4; i++) betaOut.CompactedHistoryEngine.erodeAllPackets();
assert.equal(pkt.stage, 4);

// 3. Verify bundled Three.js + Addons + UltraHD4KRenderer + RigController inside rig_forge.html & dark_forest_64.html execute cleanly in headless VM
const rfHtml = fs.readFileSync(path.join(exportsDir, 'rig_forge.html'), 'utf8');
const rfIdx = JSON.parse(fs.readFileSync('monoliths/rig_forge/monolith.index.json', 'utf8'));
const rfThree = rfIdx.modules.find(m => m.file === 'node_modules/three/' && m.summary.includes('WebGL runtime'));
const rfAddons = rfIdx.modules.find(m => m.summary.includes('OrbitControls'));
const rfCore = rfIdx.modules.find(m => m.file === 'src/render_core/');
assert.ok(rfThree && rfAddons && rfCore, 'rig_forge index must track Three.js, Three addons, and src/render_core/');
const rfLines = rfHtml.split('\n');
const rfSlice = [
    ...rfLines.slice(rfThree.exportLineRange[0] - 1, rfThree.exportLineRange[1]),
    ...rfLines.slice(rfAddons.exportLineRange[0] - 1, rfAddons.exportLineRange[1]),
    ...rfLines.slice(rfCore.exportLineRange[0] - 1, rfCore.exportLineRange[1]),
    '({ OrbitControls, GLTFExporter, GLTFLoader, RigController, StructuralProjection, THREE })'
].join('\n');
const rfSandbox = { window: undefined, self: undefined };
rfSandbox.window = rfSandbox; rfSandbox.self = rfSandbox;
const rfOut = vm.runInNewContext(rfSlice, rfSandbox);
assert.equal(typeof rfOut.OrbitControls, 'function', 'Bundled OrbitControls must exist');
assert.equal(typeof rfOut.GLTFExporter, 'function', 'Bundled GLTFExporter must exist');
assert.equal(typeof rfOut.GLTFLoader, 'function', 'Bundled GLTFLoader must exist');
assert.equal(typeof rfOut.RigController.animateChassis, 'function', 'Bundled RigController.animateChassis must exist');
const projectedCapital = rfOut.StructuralProjection.projectGridTo64BitGroup(rfOut.THREE, capS1, { cellSize: 2.0 });
assert.ok(projectedCapital.stats.mergedMeshes < projectedCapital.stats.rawTiles, 'Greedy horizontal run-merging must condense Capital tile draw calls');
assert.ok(projectedCapital.colliders.length > 20, 'Projected Capital walls & towers must emit solid colliders');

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

// 3b. Verify dark_forest_64 unified Forest -> Mountain -> Dunes heightfield continuity (zero detached plane)
const loreMod = idxJson.modules.find(m => m.file === 'modules/02_world_and_lore_data.js');
const heightSlice = [
    ...lines.slice(loreMod.exportLineRange[0] - 1, loreMod.exportLineRange[1]),
    '({ getTerrainHeight })'
].join('\n');
const hOut = vm.runInNewContext(heightSlice, {});
assert.ok(Math.abs(hOut.getTerrainHeight(0, -135) - hOut.getTerrainHeight(0, -136)) < 1.0, 'Forest->Mountain boundary must be continuous');
assert.ok(Math.abs(hOut.getTerrainHeight(0, -395) - hOut.getTerrainHeight(0, -397)) < 1.5, 'Mountain->Dunes boundary must be continuous');
assert.ok(hOut.getTerrainHeight(0, -245) > hOut.getTerrainHeight(0, -100), 'Mountain hills must rise smoothly above forest floor');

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
