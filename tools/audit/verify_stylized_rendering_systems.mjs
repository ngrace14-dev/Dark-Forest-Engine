// ============================================================================
// Dark Forest Engine — Verification Suite: Stylized 2.5D Proxy Projection,
// Mesh-Flattened Planar Shadows (Actors, Studio Objects & Grass Blades),
// & Time-Encoded Ground Effect Render Target + Spatial Grid
// File: tools/audit/verify_stylized_rendering_systems.mjs
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

import {
    IsometricProxyVfx,
    projectIsometricUV,
    createIsometricProxyProp,
    PlanarShadowVfx,
    computePlanarShadowWPO,
    createPlanarShadowMaterial,
    createPlanarShadowManager,
    GroundEffectVfx,
    evaluateTexelMask,
    createGroundEffectRenderer,
    WeatherAndGrassVfx,
    ProceduralForestSystem
} from '../../src/render_core/index.js';
import {
    createGroundEffectSubsystem
} from '../../src/systems/ground_effect_subsystem.js';

console.log('================================================================================');
console.log('🎨🌑❄️ VERIFYING STYLIZED 2.5D PROXY, PLANAR SHADOWS (ACTORS/PROPS/GRASS) & GROUND RT');
console.log('================================================================================');

// PHASE 1: 2D Illustrated Assets on 3D Convex Proxy Primitives
const uvCenter = projectIsometricUV(
    { x: 0, y: 1.0, z: 0 }, { x: 0, y: 1.0, z: 0 },
    IsometricProxyVfx.DEFAULTS.artRightLocal, IsometricProxyVfx.DEFAULTS.artUpLocal, { x: 2.0, y: 2.0 }
);
assert.ok(Math.abs(uvCenter.u - 0.5) < 1e-5 && Math.abs(uvCenter.v - 0.5) < 1e-5, 'Center of bounds must project to UV (0.5, 0.5)');

const uvRight = projectIsometricUV(
    { x: IsometricProxyVfx.DEFAULTS.artRightLocal[0], y: 1.0, z: IsometricProxyVfx.DEFAULTS.artRightLocal[2] },
    { x: 0, y: 1.0, z: 0 },
    IsometricProxyVfx.DEFAULTS.artRightLocal, IsometricProxyVfx.DEFAULTS.artUpLocal, { x: 2.0, y: 2.0 }
);
assert.ok(Math.abs(uvRight.u - 1.0) < 1e-5 && Math.abs(uvRight.v - 0.5) < 1e-5, '+ArtRight offset must map to u=1.0');

const boxProxy = createIsometricProxyProp(THREE, { kind: 'runic_obelisk', shape: 'box', width: 1.4, height: 2.2, depth: 1.4 });
const cylProxy = createIsometricProxyProp(THREE, { kind: 'hearth_brazier', shape: 'cylinder', width: 1.2, height: 1.6 });
assert.equal(boxProxy.material.alphaTest, 0.333, 'Proxy material must use Masked alphaTest = 0.333');
assert.equal(boxProxy.material.transparent, false, 'Proxy material must write SceneDepth (transparent = false)');
assert.equal(boxProxy.material.side, THREE.FrontSide, 'Proxy material must enforce backface culling (FrontSide)');
assert.equal(boxProxy.userData.triangleCount, 12, 'Box proxy primitive must be 12 triangles');
assert.equal(cylProxy.userData.triangleCount, 32, '8-sided cylinder proxy primitive must be 32 triangles');
assert.equal(boxProxy.castShadow, false, 'Proxy props bypass dynamic shadow-map casting');
console.log('  [PASS] Phase 1: Isometric UV projection, alphaTest=0.333, FrontSide culling, 12/32-tri hulls');

// PHASE 2: Mesh-Flattened Planar Shadows (Actors, Studio Objects & Grass Blades)
const wpoAirborne = computePlanarShadowWPO(
    { x: 2.0, y: 4.0, z: 1.0 }, { x: 2.0, y: 0.0, z: 1.0 }, { x: 0, y: 1, z: 0 }, { x: -0.5, y: -0.8, z: -0.3 }, 0.014
);
assert.ok(Math.abs(wpoAirborne.projectedY - 0.014) < 1e-5, 'Airborne vertex must flatten exactly onto FloorY + ZBias');
assert.ok(wpoAirborne.projectedX < 2.0 && wpoAirborne.projectedZ < 1.0, 'Airborne shadow must offset laterally along lightDir');

const wpoPenetrating = computePlanarShadowWPO(
    { x: 1.0, y: -0.25, z: 1.0 }, { x: 1.0, y: 0.0, z: 1.0 }, { x: 0, y: 1, z: 0 }, { x: -0.5, y: -0.8, z: -0.3 }, 0.014
);
assert.ok(Math.abs(wpoPenetrating.projectedX - 1.0) < 1e-5 && Math.abs(wpoPenetrating.projectedZ - 1.0) < 1e-5, 'Floor-penetrating foot must snap along N without backward projection');
assert.ok(Math.abs(wpoPenetrating.projectedY - 0.014) < 1e-5, 'Floor-penetrating foot must snap to FloorY + ZBias');

const planarMat = createPlanarShadowMaterial(THREE);
assert.equal(planarMat.stencilWrite, true, 'Planar shadow material must enable Stencil Single-Hit Guard');
assert.equal(planarMat.stencilFunc, THREE.NotEqualStencilFunc, 'Stencil Comp must be NotEqual to prevent double-darkening');
assert.equal(planarMat.stencilZPass, THREE.ReplaceStencilOp, 'Stencil ZPass must Replace ref bit on first hit');
assert.equal(planarMat.depthWrite, false, 'Planar shadow material must disable depthWrite');

const scene = new THREE.Scene();
const mgr = createPlanarShadowManager(THREE, scene, { sampleHeight: () => 0.5 });
const dummyActor = new THREE.Group();
const limbA = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 0.4), new THREE.MeshStandardMaterial());
limbA.castShadow = true;
dummyActor.add(limbA);
dummyActor.position.set(3, 2.5, -2);
scene.add(dummyActor);

const entry = mgr.registerActor('hero', dummyActor);
assert.equal(limbA.castShadow, false, 'Registering actor must disable dynamic shadow-map castShadow');
assert.equal(entry.bindings.length, 1, 'Actor proxy must bind limb geometry');
assert.equal(entry.bindings[0].proxy.frustumCulled, false, 'Shadow proxy must disable frustum culling to prevent WPO border pops');
mgr.update({ x: 3, z: -2 });
assert.equal(entry.material.uniforms.uFloorOrigin.value.y, 0.5, 'FloorOrigin Y must track sampleHeight under airborne actor');
// Verify GPU Grass Planar Shadows (weather_and_grass_vfx.js) + Demo Wind Grass Planar Shadows (procedural_forest.js)
const gpuGrass = WeatherAndGrassVfx.createGpuGrassField(THREE, scene, { gridDim: 3, planarShadows: true });
assert.ok(gpuGrass.planarShadowMat && gpuGrass.planarShadowMat.stencilWrite, 'GPU grass must provide stencil-guarded planarShadowMat');
assert.equal(gpuGrass.tiles[0].mesh.castShadow, false, 'GPU grass tiles must disable expensive shadow-map casting in planar mode');
assert.ok(gpuGrass.tiles[0].shadowMesh && gpuGrass.tiles[0].shadowMesh.visible, 'GPU grass tiles must attach active planar shadowMesh');
const gStats = gpuGrass.update(1.0, null, { planarShadows: true });
assert.ok(gStats.planarShadowTiles > 0, 'GPU grass update must report active planarShadowTiles');

const windGrass = ProceduralForestSystem.createWindGrassField(THREE, { count: 200 });
assert.equal(windGrass.mesh.castShadow, false, 'Demo wind grass must disable shadow-map casting');
assert.ok(windGrass.shadowMesh && windGrass.shadowMesh.material.stencilWrite, 'Demo wind grass must attach stencil-guarded planar shadowMesh');
assert.equal(windGrass.shadowMesh.count, windGrass.mesh.count, 'Demo wind grass shadowMesh instance count must match grass blades');
console.log('  [PASS] Phase 2: Planar WPO math, Stencil Single-Hit Guard, actor/prop proxy sync & GPU/Demo grass planar shadows');

// PHASE 3: Time-Encoded Render Target Ground Effects & Data-Driven Spatial Grid
const sub = createGroundEffectSubsystem({ cellSize: 0.60, gridWidth: 64, gridHeight: 64 });
const rt = createGroundEffectRenderer(THREE, scene, sub, { texSize: 128 });
assert.equal(rt.effectTex.minFilter, THREE.NearestFilter, 'GroundEffectRT must use NearestFilter (no raw-timestamp bilinear artifacts)');
assert.equal(rt.effectTex.magFilter, THREE.NearestFilter, 'GroundEffectRT must use NearestFilter magFilter');
assert.equal(rt.effectTex.type, THREE.FloatType, 'GroundEffectRT must use RGBA32F FloatType');

const events = [];
const pos = { x: 0, y: 0, z: 0 };
const tr = sub.registerTracker('seeker', {
    getPosition: () => pos,
    onSurfaceEntered: (def) => events.push(`ENTER:${def.surfaceTag}`),
    onSurfaceExited: (def) => events.push(`EXIT:${def.surfaceTag}`)
});
sub.applyGroundSurfaceStamp({ x: 0, z: 0 }, 2.2, 'Surface.FrozenGround', { duration: 2.0 });
rt.step(0.05);
assert.deepEqual(events, ['ENTER:Surface.FrozenGround'], 'Entering trail must fire onSurfaceEntered once');
const firstCell = tr.cachedCellID;
pos.x = 0.85;
rt.step(0.05);
assert.notEqual(tr.cachedCellID, firstCell, 'Walking 0.85m must traverse to a new P<CellID>');
assert.deepEqual(events, ['ENTER:Surface.FrozenGround'], 'Traversing contiguous same-surface cells must NOT churn exit/enter');

sub.applyGroundSurfaceStamp({ x: 0.85, z: 0 }, 1.2, 'Surface.ScorchedAsh', { duration: 1.0 });
rt.step(0.05);
assert.deepEqual(events, ['ENTER:Surface.FrozenGround', 'EXIT:Surface.FrozenGround', 'ENTER:Surface.ScorchedAsh'], 'Higher-priority Fire must cleanly transition FrozenGround -> ScorchedAsh');

rt.step(1.2);
assert.deepEqual(events, ['ENTER:Surface.FrozenGround', 'EXIT:Surface.FrozenGround', 'ENTER:Surface.ScorchedAsh', 'EXIT:Surface.ScorchedAsh'], 'Stationary actor must automatically fire onSurfaceExited on expiration');

const baseSceneChildren = scene.children.length;
for (let i = 0; i < 600; i++) {
    const ang = i * 0.08;
    sub.applyGroundSurfaceStamp({ x: Math.cos(ang) * 8.0, z: Math.sin(ang) * 8.0 }, 1.0, 'Surface.FrozenGround');
    rt.step(0.1);
}
assert.equal(scene.children.length, baseSceneChildren, '600 continuous stamps over 60s must allocate ZERO extra scene actors/meshes');
assert.ok(evaluateTexelMask(0.0, 4.0, 2.0, 0.22) === 1.0 && evaluateTexelMask(0.0, 4.0, 4.01, 0.22) === 0.0, 'EvaluateTexelMask fade/expire math must match spec');
rt.setDebugGrid(true);
sub.applyGroundSurfaceStamp({ x: 0, z: 0 }, 1.5, 'Surface.FrozenGround');
rt.step(0.05);
assert.ok(rt.debugLines.visible && rt.debugLines.geometry.drawRange.count > 0, 'DebugGrid must render active cyan wireframe cells');
console.log('  [PASS] Phase 3: RGBA32F NearestFilter RT, 600-stamp/60s zero-bloat stress test, cell-churn immunity & stationary exit');

// PHASE 4: Compiled Monolith Integration Checks (kinematics_lab, combat_juice_studio, beta_monolith)
const exportsDir = path.resolve('monoliths/exports');
for (const file of ['beta_monolith.html', 'kinematics_lab.html', 'combat_juice_studio.html']) {
    const html = fs.readFileSync(path.join(exportsDir, file), 'utf8');
    assert.ok(html.includes('createIsometricProxyProp'), `${file} must bundle IsometricProxyVfx`);
    assert.ok(html.includes('createPlanarShadowManager'), `${file} must bundle PlanarShadowVfx`);
    assert.ok(html.includes('createGroundEffectRenderer'), `${file} must bundle GroundEffectVfx`);
    assert.ok(html.includes('createGroundEffectSubsystem'), `${file} must bundle GroundEffectEngine`);
    assert.ok(html.includes('ComputePlanarShadowWPO'), `${file} must include ComputePlanarShadowWPO shader`);
    assert.ok(html.includes('SampleGroundEffectSmooth'), `${file} must include SampleGroundEffectSmooth shader`);
}
console.log('  [PASS] Phase 4: All 3 compiled offline monoliths bundle Systems 1-3 cleanly');
console.log('✅ ALL STYLIZED 2.5D PROXY, PLANAR SHADOW & GROUND EFFECT CHECKS PASSED!');
