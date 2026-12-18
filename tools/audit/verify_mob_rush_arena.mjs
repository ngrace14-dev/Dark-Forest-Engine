// ============================================================================
// Dark Forest Engine — Verification Suite: Kinematics Mob Rush Arena,
// Hitboxes & Weapon Ranges, and [0] Key Target Lock-On / Cycling
// File: tools/audit/verify_mob_rush_arena.mjs
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as THREE from 'three';

import {
    WEAPON_COMBAT_RANGES,
    getWeaponCombatRange,
    computeBladeWrappedHitbox,
    evaluateArenaStrike,
    createMobRushState,
    cycleLockTarget,
    resolveLockedTarget
} from '../../src/systems/mob_rush_arena.js';
import { createMobRushArena3D } from '../../src/render_core/mob_rush_vfx.js';

console.log('================================================================================');
console.log('🏟️🎯⚔️ VERIFYING KINEMATICS MOB RUSH ARENA, HITBOXES/RANGE & [0] KEY LOCK-ON');
console.log('================================================================================');

// 1. Headless Weapon Ranges & Oriented 3D Hitbox Evaluation
assert.ok(WEAPON_COMBAT_RANGES.spear.reach > WEAPON_COMBAT_RANGES.sword_2h.reach);
assert.ok(WEAPON_COMBAT_RANGES.sword_2h.reach > WEAPON_COMBAT_RANGES.sword_1h.reach);
assert.ok(WEAPON_COMBAT_RANGES.sword_1h.reach > WEAPON_COMBAT_RANGES.dagger_1h.reach);

const katanaR = getWeaponCombatRange('sword_1h', 1);
const whirlwindR = getWeaponCombatRange('sword_1h', 3);
assert.equal(whirlwindR.arcCos, -1.0, 'Combo 3 finisher must use 360-degree arc');
assert.ok(whirlwindR.reach > katanaR.reach, 'Combo 3 finisher must expand reach');

const mockMobs = [
    { id: 'front_in', x: 0, y: 0, z: 1.7, radius: 0.5, height: 1.8, hp: 80, dead: false },
    { id: 'behind', x: 0, y: 0, z: -1.6, radius: 0.5, height: 1.8, hp: 80, dead: false },
    { id: 'too_far', x: 0, y: 0, z: 4.5, radius: 0.5, height: 1.8, hp: 80, dead: false }
];
const slash1 = evaluateArenaStrike({ pos: { x: 0, y: 0, z: 0 }, heading: 0, weaponType: 'sword_1h', comboStep: 1 }, mockMobs);
assert.deepEqual(slash1.hits.map(h => h.target.id), ['front_in']);
const slash3 = evaluateArenaStrike({ pos: { x: 0, y: 0, z: 0 }, heading: 0, weaponType: 'sword_1h', comboStep: 3 }, mockMobs);
assert.deepEqual(slash3.hits.map(h => h.target.id).sort(), ['behind', 'front_in']);

// 1b. Blade-Wrapped 3D Hitbox (segment-to-capsule collision & anti-tunneling sweep)
const bh = computeBladeWrappedHitbox({ x: 0.2, y: 1.0, z: 0.4 }, { x: 0.2, y: 1.0, z: 1.6 }, WEAPON_COMBAT_RANGES.sword_1h);
assert.equal(bh.isBladeWrapped, true);
assert.ok(Math.abs(bh.bladeLength - 1.2) < 1e-4 && Math.abs(bh.centerZ - 1.0) < 1e-4);
const bladeHit = evaluateArenaStrike({
    pos: { x: 0, y: 0, z: 0 }, heading: 0, weaponType: 'sword_1h',
    bladeStart: { x: 0.1, y: 1.0, z: 0.4 }, bladeEnd: { x: 0.1, y: 1.0, z: 1.6 }
}, mockMobs);
assert.deepEqual(bladeHit.hits.map(h => h.target.id), ['front_in'], 'Blade segment intersecting front target must register exact blade hit');
const bladeMiss = evaluateArenaStrike({
    pos: { x: 0, y: 0, z: 0 }, heading: 0, weaponType: 'sword_1h',
    bladeStart: { x: 2.0, y: 1.0, z: 0.4 }, bladeEnd: { x: 2.0, y: 1.0, z: 1.6 }
}, mockMobs);
assert.equal(bladeMiss.hits.length, 0, 'Blade swung 2m off to the side must miss target cleanly');
console.log('  [PASS] 1. Weapon combat ranges, blade-wrapped 3D segment-to-capsule hitboxes & sweep tests');

// 2. [0] Key Target Lock-On / Cycling & Auto-Reacquire
const st = createMobRushState({ maxSimultaneous: 5 });
const cands = [
    { id: 'm1', x: 0, z: 3, hp: 80, dead: false },
    { id: 'm2', x: 2, z: 5, hp: 80, dead: false },
    { id: 'm3', x: -3, z: 7, hp: 80, dead: false }
];
assert.equal(cycleLockTarget(st, { x: 0, z: 0 }, cands, { x: 0, z: 1 }).id, 'm1');
assert.equal(cycleLockTarget(st, { x: 0, z: 0 }, cands, { x: 0, z: 1 }).id, 'm2');
assert.equal(cycleLockTarget(st, { x: 0, z: 0 }, cands, { x: 0, z: 1 }).id, 'm3');
assert.equal(cycleLockTarget(st, { x: 0, z: 0 }, cands, { x: 0, z: 1 }), null);
assert.equal(st.lockTargetId, null);

cycleLockTarget(st, { x: 0, z: 0 }, cands, { x: 0, z: 1 });
cands[0].hp = 0; cands[0].dead = true;
assert.equal(resolveLockedTarget(st, { x: 0, z: 0 }, cands).target.id, 'm2');
console.log('  [PASS] 2. [0] Key Lock-On toggle, multi-target cycling & death auto-reacquire');

// 3. 3D Studio-Kinematic Mob Rush Arena (identical studio_seeker_rig for every mob!)
const scene = new THREE.Scene();
const arena3D = createMobRushArena3D(THREE, scene, { maxSimultaneous: 4 });
assert.equal(arena3D.start(1), 3, 'Wave 1 must spawn 3 studio-kinematic rushing mobs');
assert.equal(arena3D.mobControllers.size, 3);
for (const ctrl of arena3D.mobControllers.values()) {
    assert.equal(ctrl.rig.root.name, 'studio_seeker_rig', 'Rushing mobs must use studio_seeker_rig');
}
arena3D.setShowHitboxes(true);
arena3D.step(0.05, { pos: { x: 0, y: 0, z: 0 }, yaw: 0, weaponType: 'sword_2h', comboStep: 1 });
assert.equal(arena3D.vizGroup.visible, true);

const firstMob = arena3D.state.mobs[0];
firstMob.x = 0; firstMob.z = 1.6;
const strikeRes = arena3D.applyPlayerStrike({ pos: { x: 0, y: 0, z: 0 }, heading: 0, weaponType: 'warhammer_2h', damage: 500 });
assert.equal(strikeRes.hits.length, 1);
assert.equal(strikeRes.hits[0].killed, true);
assert.equal(arena3D.mobControllers.has(firstMob.id), false);
arena3D.stop();
assert.equal(arena3D.mobControllers.size, 0);
console.log('  [PASS] 3. 3D Studio-Kinematic Mob Rush Arena (studio_seeker_rig per mob, hitboxes & cleanup)');

// 4. Live VM Verification inside compiled kinematics_lab.html (Menu attachment + [0] Digit0 Lock-On + Studio Rigs)
const html = fs.readFileSync(path.resolve('monoliths/exports/kinematics_lab.html'), 'utf8');
assert.ok(html.includes('id="btn-mob-rush-menu"'));
assert.ok(html.includes('id="mob-rush-addon"'));
assert.ok(html.includes("bindAction('Digit0'"));
assert.ok(html.includes('createMobRushArena3D'));

const mockCtx2D = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', globalAlpha: 1,
    clearRect() {}, fillRect() {}, strokeRect() {}, fillText() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
    arc() {}, quadraticCurveTo() {}, bezierCurveTo() {}, ellipse() {}, rect() {}, clip() {}, save() {}, restore() {},
    translate() {}, rotate() {}, scale() {}, stroke() {}, fill() {}, drawImage() {},
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} })
};
const mkEl = () => ({
    innerHTML: '', textContent: '', value: '', style: {}, width: 256, height: 256, getContext: () => mockCtx2D,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    appendChild() {}, append() {}, removeChild() {}, remove() {}, addEventListener() {},
    getAttribute: () => '', setAttribute() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 })
});
const ctx = {
    console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
    ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL, URLSearchParams,
    performance: { now: () => 1000 }, localStorage: { getItem: () => null, setItem() {} },
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {},
    document: { readyState: 'loading', body: mkEl(), getElementById: () => mkEl(), querySelectorAll: () => [], createElement: () => mkEl(), createElementNS: () => mkEl(), addEventListener() {} }
};
ctx.globalThis = ctx; ctx.window = ctx;
const vmCtx = vm.createContext(ctx);
vm.runInContext(html.match(/<script>([\s\S]*)<\/script>/)[1], vmCtx);
const liveOut = vm.runInContext(`
    Object.defineProperty(THREE, 'WebGLRenderer', { configurable: true, value: class { constructor() { this.domElement = { style: {}, addEventListener() {} }; this.shadowMap = {}; } setSize() {} setPixelRatio() {} render() {} dispose() {} } });
    LabScene.init(); LabRig.init(); LabUI.init();
    const spawned = LabRig.mobRush.start(1);
    LabRig.mobRush.setShowHitboxes(true);
    const lock1 = LabRig.toggleOrCycleLockOn();
    LabRig.updateVfxAndDebug(0.05);
    const lock2 = LabRig.toggleOrCycleLockOn();
    LabRig.mobRush.state.mobs[0].x = 0; LabRig.mobRush.state.mobs[0].z = 1.5;
    const hit = LabRig.mobRush.applyPlayerStrike({
        pos: { x: 0, y: 0, z: 0 }, heading: 0, weaponType: 'sword_1h', comboStep: 1,
        bladeStart: { x: 0, y: 1.0, z: 0.4 }, bladeEnd: { x: 0, y: 1.0, z: 1.5 }
    });
    const segLive = LabRig.getActiveBladeSegment();
    LabUI.syncMobRushUI();
    ({
        spawned, rigs: LabRig.mobRush.mobControllers.size,
        rigName: LabRig.mobRush.mobControllers.values().next().value.rig.root.name,
        lock1: lock1?.id, lock2: lock2?.id, hits: hit.hits.length,
        reticleVis: LabRig.mobRush.lockGroup.visible,
        bladeWrapped: hit.hitbox?.isBladeWrapped === true,
        hasLiveBladeSeg: Boolean(segLive?.bladeStart && segLive?.bladeEnd)
    });
`, vmCtx);
assert.equal(liveOut.spawned, 3);
assert.equal(liveOut.rigs, 3);
assert.equal(liveOut.rigName, 'studio_seeker_rig');
assert.ok(liveOut.lock1 && liveOut.lock2 && liveOut.lock1 !== liveOut.lock2);
assert.ok(liveOut.hits >= 1 && liveOut.reticleVis === true && liveOut.bladeWrapped === true && liveOut.hasLiveBladeSeg === true);
console.log('  [PASS] 4. Live VM kinematics_lab.html: Mob Rush Add-On Menu, studio_seeker_rig mobs, hitboxes & [0] Lock-On verified!', liveOut);
console.log('✅ ALL KINEMATICS MOB RUSH ARENA, HITBOX & [0] LOCK-ON CHECKS PASSED!');
