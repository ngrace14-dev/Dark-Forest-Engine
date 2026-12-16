// ============================================================================
// Headless Verification Suite: The Weave (Magic Tavern), 50 Random Doors,
// Player-Spawned Filtering Portals & Ancient-Tome Purple Pocket Portals
// Run: node tools/audit/verify_weave_engine.mjs
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import WeaveEngine, {
    WEAVE_RANDOM_DOOR_COUNT,
    WEAVE_UNLOCK_POINTS,
    PORTAL_TYPES
} from '../../src/systems/weave_engine.js';
import { createWeavePortalMesh, updateWeavePortalMesh } from '../../src/render_core/placement_vfx.js';

const mockSettlements = [
    { id: 'aethel', seat: 'Obsidian Citadel', x: 0, z: 0 },
    { id: 'thorn', seat: 'Thornvale', x: -74, z: -42 },
    { id: 'crow', seat: 'The Rookery', x: 110, z: 78 },
    { id: 'terminus', seat: "World's End Gate", x: 0, z: -155 }
];

let s = 42;
function detRng() {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
}

console.log('1. Testing strict Innkeeper Max Rank career gate...');
const ws = WeaveEngine.createWeaveState();
const lowSkills = [{ id: 'arcane_proprietor', points: 90 }];
assert.equal(WeaveEngine.evaluateTavernUnlock(lowSkills, {}).unlocked, false);
assert.equal(WeaveEngine.stepRandomDoors(ws, lowSkills, {}, mockSettlements, 0, detRng).length, 0, 'No random doors before Tavern unlock');
assert.equal(WeaveEngine.spawnPlayerPortal(ws, lowSkills, {}, { x: 10, z: 10 }).ok, false, 'Player portal spawn blocked before Tavern unlock');

console.log('2. Unlocking Innkeeper Max (150/200) -> 50 Random Doors (populated-biased + random times)...');
const maxSkills = [{ id: 'arcane_proprietor', points: WEAVE_UNLOCK_POINTS }];
assert.equal(WeaveEngine.evaluateTavernUnlock(maxSkills, {}).unlocked, true);
const doors0 = WeaveEngine.stepRandomDoors(ws, maxSkills, {}, mockSettlements, 0, detRng);
assert.equal(doors0.length, WEAVE_RANDOM_DOOR_COUNT, 'Must spawn exactly 50 random Magic Doors');
const popCount = doors0.filter(d => d.zone === 'POPULATED').length;
const forCount = doors0.filter(d => d.zone === 'FOREST').length;
assert.ok(popCount > forCount && forCount > 0, `Expected populated bias with some forest doors (pop=${popCount}, forest=${forCount})`);
const snapshotIdsAndPos = doors0.map(d => `${d.active}:${d.x},${d.z}`).join('|');
WeaveEngine.stepRandomDoors(ws, maxSkills, {}, mockSettlements, 120, detRng);
const snapshotLater = ws.randomDoors.map(d => `${d.active}:${d.x},${d.z}`).join('|');
assert.notEqual(snapshotIdsAndPos, snapshotLater, 'Random doors must shift/toggle over random time');


console.log('3. Testing Player-Spawned Blue Portals + Known/Unknown/Hostile entry filtering...');
const blueRes = WeaveEngine.spawnPlayerPortal(ws, maxSkills, {}, { x: 15, z: -20 }, { type: PORTAL_TYPES.BLUE_TAVERN });
assert.equal(blueRes.ok, true);
const bluePortal = blueRes.portal;
const knownSet = new Set(['npc_vane', 'npc_corvus']);
assert.equal(WeaveEngine.evaluatePortalEntry(ws, bluePortal, { id: 'npc_vane', name: 'Marshal Vane' }, { knownActorIds: knownSet }).allowed, true);
WeaveEngine.disallowKnownActor(ws, 'npc_vane');
assert.equal(WeaveEngine.evaluatePortalEntry(ws, bluePortal, { id: 'npc_vane', name: 'Marshal Vane' }, { knownActorIds: knownSet }).allowed, false, 'Disallowed known actor must be barred');
WeaveEngine.allowKnownActor(ws, 'npc_vane');
assert.equal(WeaveEngine.evaluatePortalEntry(ws, bluePortal, { id: 'npc_vane', name: 'Marshal Vane' }, { knownActorIds: knownSet }).allowed, true, 'Re-allowed known actor permitted');
const unkEntry = WeaveEngine.evaluatePortalEntry(ws, bluePortal, { id: 'stranger_99', name: 'Desert Pilgrim' }, { knownActorIds: knownSet });
assert.equal(unkEntry.allowed, true, 'Unknown actors must be allowed by default');
assert.equal(unkEntry.isUnknown, true);
assert.equal(WeaveEngine.evaluatePortalEntry(ws, bluePortal, { id: 'mob_wendigo', kind: 'WENDIGO', isHostile: true }).allowed, false, 'Actively hostile actor must be barred');
assert.equal(WeaveEngine.evaluatePortalEntry(ws, bluePortal, { id: 'hun_vesper', role: 'CONTRACT_HUNTER', aggroToPlayer: true }).allowed, false, 'Hostile hunter must be barred');

console.log('4. Testing Conservation Law (exact origin anchor) & Reality Rebound...');
assert.equal(WeaveEngine.enterTavern(ws, bluePortal, { x: 15, z: -20 }, { day: 4, clock: 14.5 }).ok, true);
const cleanExit = WeaveEngine.exitTavern(ws, { x: 15, z: -20 });
assert.equal(cleanExit.rebound, false);
assert.deepEqual(cleanExit.pos, { x: 15, z: -20 });
assert.deepEqual(cleanExit.time, { day: 4, clock: 14.5 });
WeaveEngine.enterTavern(ws, bluePortal, { x: 15, z: -20 }, { day: 4, clock: 14.5 });
const badExit = WeaveEngine.exitTavern(ws, { x: 999, z: 999 });
assert.equal(badExit.rebound, true);
assert.equal(ws.memorySuppressed, true);

console.log('5. Testing Ancient-Tome Purple Pocket-Storage Portals (Party-Only, Non-Enterable, Two-Way Scry)...');
assert.equal(WeaveEngine.spawnPlayerPortal(ws, maxSkills, {}, { x: 2, z: 3 }, { type: PORTAL_TYPES.PURPLE_POCKET }).ok, false, 'Purple portal blocked without Ancient Tome');
ws.hasAncientTome = true;
const purpRes = WeaveEngine.spawnPlayerPortal(ws, maxSkills, { hasAncientTome: true }, { x: 2, z: 3 }, { type: PORTAL_TYPES.PURPLE_POCKET });
assert.equal(purpRes.ok, true);
const purp = purpRes.portal;
assert.equal(purp.canEnter, false);
assert.equal(purp.canSeeInto, true);
assert.equal(purp.canSeeOutOf, true);
assert.equal(WeaveEngine.isPortalVisibleToViewer(purp, 'player'), true);
assert.equal(WeaveEngine.isPortalVisibleToViewer(purp, 'party_member'), true);
assert.equal(WeaveEngine.isPortalVisibleToViewer(purp, 'npc'), false, 'NPC must NOT see Purple Portal');
assert.equal(WeaveEngine.isPortalVisibleToViewer(purp, 'hostile'), false, 'Hostile must NOT see Purple Portal');
assert.equal(WeaveEngine.evaluatePortalEntry(ws, purp, { id: 'player' }).allowed, false, 'Purple Portal cannot be entered');
assert.equal(WeaveEngine.enterTavern(ws, purp, { x: 2, z: 3 }).ok, false);
assert.equal(WeaveEngine.scryThroughPurplePortal(ws, purp, 'npc').ok, false, 'Non-party cannot scry Purple Portal');
const scryOk = WeaveEngine.scryThroughPurplePortal(ws, purp, 'party_member');
assert.equal(scryOk.ok, true);
assert.equal(scryOk.canSeeInto, true);
assert.equal(scryOk.canSeeOutOf, true);
assert.equal(WeaveEngine.depositToPocketStorage(ws, purp, 'player', { id: 'test_crate', name: 'Runic Fuel Crate', qty: 3 }).ok, true);
assert.equal(WeaveEngine.withdrawFromPocketStorage(ws, purp, 'party_member', 'test_crate', 1).ok, true);

console.log('6. Testing 3D Portal Mesh construction & beta_monolith export check...');
const mockThree = {
    Group: class { constructor() { this.children = []; this.position = { set() {} }; this.rotation = { y: 0 }; this.visible = true; this.userData = {}; } add(...a) { this.children.push(...a); } },
    Mesh: class { constructor() { this.position = { set() {} }; this.rotation = { z: 0, y: 0 }; this.scale = { set() {} }; } },
    MeshStandardMaterial: class {},
    MeshBasicMaterial: class {},
    BoxGeometry: class {},
    TorusGeometry: class {},
    CircleGeometry: class {},
    OctahedronGeometry: class {},
    DoubleSide: 2
};
const mBlue = createWeavePortalMesh(mockThree, bluePortal);
const mPurp = createWeavePortalMesh(mockThree, purp);
updateWeavePortalMesh(mBlue, bluePortal, 1.5);
updateWeavePortalMesh(mPurp, purp, 1.5);
assert.equal(mPurp.userData.innerOrbs.length, 3, 'Purple portal shows interior floating pocket-storage relics');

const betaHtml = fs.readFileSync(path.resolve('monoliths/exports/beta_monolith.html'), 'utf8');
assert.ok(betaHtml.includes('WeaveEngine') && betaHtml.includes('WEAVE_TAVERN') && betaHtml.includes('POCKET_SCRY'), 'beta_monolith.html must contain WeaveEngine & modals');

console.log('ALL WEAVE ENGINE & PURPLE SCRY PORTAL AUDITS PASSED!');
