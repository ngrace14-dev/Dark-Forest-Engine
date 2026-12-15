// ============================================================================
// Verification Script: Procedural Outpost Placement & Career-End Building
// ============================================================================
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import {
    ProceduralPlacementEngine,
    PLACEMENT_STRUCTURE_DEFS,
    evaluateCareerBaseBuildGate,
    validatePlacement,
    createOutpostState,
    getOutpostTelemetry,
    stepDropSpringAnimation,
    exportOutpostJson
} from '../../src/systems/procedural_placement.js';
import {
    PlacementVfx,
    buildKenshiStructureMesh,
    createGhostPreview,
    updateGhostPreview,
    createPlacementEffectsManager
} from '../../src/render_core/placement_vfx.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

console.log('=== Dark Forest Engine: Procedural Placement & Base-Building Verification ===');

// 1. Structure definitions & Career-End Gating
assert.equal(PLACEMENT_STRUCTURE_DEFS.length, 6, 'Must define all 6 Kenshi-inspired outpost structures');
const lockedGate = evaluateCareerBaseBuildGate([{ id: 'squire', name: 'Squire', group: 'JOB', tier: 1, points: 45 }], {});
assert.equal(lockedGate.unlocked, false, 'Tier-1 career < 150 must keep outpost base-building locked');
const masteredGate = evaluateCareerBaseBuildGate([{ id: 'warden', name: 'Warden', group: 'JOB', tier: 4, points: 150 }], {});
assert.equal(masteredGate.unlocked, true, 'Reaching True Master (150) must unlock career-end outpost base-building');
const sandboxGate = evaluateCareerBaseBuildGate([], { baseBuildingUnlocked: true });
assert.equal(sandboxGate.unlocked, true, 'Sandbox override must unlock base-building');

// 2. Placement validation (bounds, blocked road/settlement, overlap)
const os = createOutpostState();
os.structures.push({ id: 'st_1', type: 'shack', def: ProceduralPlacementEngine.getStructureDef('shack'), position: { x: 10, z: 10 }, rotation: 0 });
assert.equal(validatePlacement({ x: 11, z: 11 }, 2.35, { placedStructures: os.structures }).valid, false, 'Must reject overlapping structure');
assert.equal(validatePlacement({ x: 22, z: 10 }, 2.35, { placedStructures: os.structures }).valid, true, 'Must accept clear build site');
assert.equal(validatePlacement({ x: 30, z: 30 }, 2.0, { isBlockedFn: () => true }).valid, false, 'Must reject blocked road/settlement');

// 3. Harmonic Drop & Squash Spring Animation
const dropAnim = { phase: 'falling', vy: -6.5, springTime: 0, impactFired: false };
let curY = 4.2, impacted = false;
for (let i = 0; i < 60; i++) {
    const s = stepDropSpringAnimation(dropAnim, curY, 0, 0.016);
    curY = s.y;
    if (s.impactJustFired) impacted = true;
}
assert.equal(impacted, true, 'Drop spring animation must fire impact callback once upon hitting ground');
assert.equal(curY, 0, 'Drop animation must settle at groundY');

// 4. 3D Kenshi structure builders & 5-Step Placement Effects Manager
const scene = new THREE.Scene();
for (const def of PLACEMENT_STRUCTURE_DEFS) {
    const built = buildKenshiStructureMesh(THREE, def.id, { isGhost: false });
    assert.ok(built.group.children.length > 0, `Built mesh for ${def.id} must have geometry parts`);
}
const ghost = createGhostPreview(THREE, scene, 'shack', 2.35);
updateGhostPreview(THREE, ghost, { visible: true, pos: { x: 5, y: 0, z: 5 }, valid: true, elapsed: 1.0 });
assert.equal(ghost.root.visible, true);

const mgr = createPlacementEffectsManager(THREE, scene);
mgr.spawnDustRing({ x: 5, y: 0, z: 5 }, 2.35);
assert.ok(mgr.dustParticles.length > 10, 'Dust ring must spawn radial dust puffs');
mgr.spawnNeighborLink(
    { id: 'st_1', type: 'windmill', def: { radius: 2 }, position: { x: 0, y: 0, z: 0 } },
    { id: 'st_2', type: 'shack', def: { radius: 2.35 }, position: { x: 8, y: 0, z: 0 } },
    'cable', false
);
assert.equal(mgr.neighborLinks.length, 1);
mgr.step(0.05, 0.05, []);

const jsonOut = exportOutpostJson(os);
assert.ok(jsonOut.includes('dark-forest-outpost-v1'), 'Export JSON must contain schema header');

// 5. Compiled Monolith Parity Check (kinematics_lab.html & beta_monolith.html)
for (const file of ['kinematics_lab.html', 'beta_monolith.html']) {
    const html = fs.readFileSync(path.join(rootDir, 'monoliths/exports', file), 'utf8');
    assert.ok(html.includes('ProceduralPlacementEngine'), `${file} must bundle ProceduralPlacementEngine`);
    assert.ok(html.includes('PlacementVfx'), `${file} must bundle PlacementVfx`);
    const match = html.match(/<script>([\s\S]*)<\/script>/);
    assert.ok(match, `${file} must contain main script`);
    const ctx = {
        console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
        ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
        performance: { now: () => 0 }, localStorage: { getItem: () => null, setItem: () => {} }, setTimeout, clearTimeout
    };
    ctx.window = ctx; ctx.globalThis = ctx;
    const vmCtx = vm.createContext(ctx);
    vm.runInContext(match[1], vmCtx);
    assert.ok(ctx.ProceduralPlacementEngine, `${file} VM must expose ProceduralPlacementEngine`);
    assert.ok(ctx.PlacementVfx, `${file} VM must expose PlacementVfx`);
    if (file === 'kinematics_lab.html') {
        const out = vm.runInContext('({ lr: LabRig })', vmCtx);
        assert.equal(typeof out.lr.placeOutpostAhead, 'function');
        assert.equal(typeof out.lr.undoOutpostStructure, 'function');
    } else {
        const out = vm.runInContext('({ gs: GameState, se: SkillEngine, sfx: BetaSFX, w3d: World3D })', vmCtx);
        assert.equal(out.gs.fxSettings.placeGhost, true);
        assert.equal(out.gs.fxSettings.placeNeighbors, true);
        assert.equal(typeof out.se.checkBaseBuildingUnlock, 'function');
        assert.equal(typeof out.sfx.playPlacementThunk, 'function');
        assert.equal(typeof out.w3d.placeOutpostStructure, 'function');
        assert.equal(out.se.checkBaseBuildingUnlock().unlocked, false, 'Day-1 beta character must start with career-end base building locked');
    }
}

console.log('✅ ALL PROCEDURAL OUTPOST PLACEMENT & CAREER-END BUILDING CHECKS PASSED.');
