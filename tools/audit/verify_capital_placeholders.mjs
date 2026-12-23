import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';
import { AssetRegistry, CAPITAL_BUILDING_MANIFEST } from '../../src/core/asset_registry.js';
import {
    computeCapitalSlotPlacements,
    buildCapitalSlotPlaceholderMesh,
    createCapitalSlotContainer,
    pasteGlbIntoCapitalSlot,
    revertCapitalSlotToPlaceholder,
    extractCapitalSlotSolidColliders
} from '../../src/render_core/capital_placeholder_slots.js';
import { VillageLayoutEngine } from '../../src/procedural_assets/VillageLayoutEngine.js';

console.log('Running Capital City 1 Placeholder Slots -> GLB Paste-Over Audit...');

const slots = Object.values(CAPITAL_BUILDING_MANIFEST);
assert.equal(slots.length, 10, 'Expected 10 Capital City 1 building slots');
const quarters = new Set(slots.map(s => s.quarter));
assert.equal(quarters.size, 7, 'Expected all 7 Capital City 1 district folders represented');

for (const s of slots) {
    const res = await AssetRegistry.resolveAssetSource(s.id);
    assert.equal(res.sourceType, 'LOCAL_FILESYSTEM', `${s.id} must resolve on local disk (${s.localPath})`);
    assert.ok(fs.existsSync(res.localPath), `Missing disk file for ${s.id}: ${res.localPath}`);
}

for (const s of slots) {
    const ph = buildCapitalSlotPlaceholderMesh(THREE, s);
    const box = new THREE.Box3().setFromObject(ph);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    assert.ok(box.min.y >= -0.02, `${s.id} placeholder must rest on y=0, got min.y=${box.min.y}`);
    assert.ok(Math.abs(sz.x - s.targetSize[0]) < 0.35, `${s.id} width mismatch: ${sz.x} vs ${s.targetSize[0]}`);
    assert.ok(Math.abs(sz.y - s.targetSize[1]) < 0.35, `${s.id} height mismatch: ${sz.y} vs ${s.targetSize[1]}`);
    assert.ok(Math.abs(sz.z - s.targetSize[2]) < 0.35, `${s.id} depth mismatch: ${sz.z} vs ${s.targetSize[2]}`);
}

const layoutsJson = JSON.parse(fs.readFileSync('assets/blueprints/settlement_layouts.json', 'utf8'));
const capCfg = layoutsJson.settlements.capital_aethelgard;
const placements = computeCapitalSlotPlacements(capCfg);
assert.equal(placements.length, 10);

const capLayout = VillageLayoutEngine.generate({
    ...capCfg,
    externalHighways: [{ dirX: -0.3247, dirZ: -0.9458, rStart: 18, rEnd: 243, width: 26.5 }],
    reservedSlots: placements
});
const obbCheck = VillageLayoutEngine.verifyLayoutOBBs(capLayout);
assert.equal(obbCheck.ok, true, `Capital layout with reservedSlots OBB failed: ${obbCheck.error}`);

const slotColliders = extractCapitalSlotSolidColliders(placements);
assert.equal(slotColliders.length, 11, '9 single-box slots + 2 gate tower colliders = 11 solid colliders');
for (const cp of placements) {
    const def = CAPITAL_BUILDING_MANIFEST[cp.slotId];
    const slotRoot = createCapitalSlotContainer(THREE, def, cp);
    assert.equal(slotRoot.userData.hasLoadedGlb, false);
    assert.equal(slotRoot.userData.placeholderGroup.visible, true);

    const [rw, rh, rd] = def.rawSize;
    const mockGlbScene = new THREE.Group();
    const mockMesh = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, rd), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    mockGlbScene.add(mockMesh);

    const pasted = pasteGlbIntoCapitalSlot(THREE, slotRoot, { scene: mockGlbScene }, { sourceType: 'TEST_GLB' });
    assert.ok(pasted, `${cp.slotId} pasteGlbIntoCapitalSlot failed`);
    assert.equal(slotRoot.userData.hasLoadedGlb, true);
    assert.equal(slotRoot.userData.placeholderGroup.visible, false);
    assert.equal(slotRoot.userData.placeholderGroup.parent, null);

    const gBox = new THREE.Box3().setFromObject(pasted);
    assert.ok(Math.abs(gBox.min.y) < 0.02, `${cp.slotId} pasted GLB must be grounded at y=0, got ${gBox.min.y}`);
    assert.ok(gBox.max.y <= def.targetSize[1] + 0.05, `${cp.slotId} pasted GLB exceeds target height`);

    revertCapitalSlotToPlaceholder(slotRoot);
    assert.equal(slotRoot.userData.hasLoadedGlb, false);
    assert.equal(slotRoot.userData.placeholderGroup.visible, true);
    assert.equal(slotRoot.userData.placeholderGroup.parent, slotRoot);

const betaHtml = fs.readFileSync('monoliths/exports/beta_monolith.html', 'utf8');
assert.ok(betaHtml.includes('CAPITAL_BUILDING_MANIFEST'), 'beta_monolith.html must include CAPITAL_BUILDING_MANIFEST');
assert.ok(betaHtml.includes('pasteGlbIntoCapitalSlot'), 'beta_monolith.html must include pasteGlbIntoCapitalSlot');
assert.ok(betaHtml.includes('CAPITAL CITY 1 — 7-RING PLACEHOLDER SLOTS'), 'beta_monolith.html must include Capital UI drawer');

const match = betaHtml.match(/<script>([\s\S]*)<\/script>/);
assert.ok(match, 'beta_monolith.html missing <script> block');
const mockEl = () => ({
    innerHTML: '', textContent: '', style: {},
    classList: { add() {}, remove() {}, toggle() {} },
    appendChild() {}, addEventListener() {}
});
const ctx = {
    console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
    ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
    performance: { now: () => 0 },
    localStorage: { getItem: () => null, setItem() {} },
    setTimeout, clearTimeout,
    document: {
        getElementById: () => mockEl(),
        createElement: (tag) => tag === 'canvas'
            ? { width: 64, height: 64, getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillStyle: '', fillRect() {}, strokeRect() {}, fillText() {} }) }
            : mockEl(),
        addEventListener() {},
        readyState: 'loading'
    },
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, addEventListener() {}
};
ctx.globalThis = ctx; ctx.window = ctx;
const vmCtx = vm.createContext(ctx);
vm.runInContext(match[1], vmCtx);

const vmOut = vm.runInContext(`
    Object.defineProperty(THREE, 'WebGLRenderer', {
        configurable: true,
        value: class { constructor() { this.domElement = { style: {} }; this.shadowMap = {}; } setSize() {} setPixelRatio() {} render() {} }
    });
    World3D.init();
    const slotIds = Object.keys(World3D.capitalSlotContainers || {});
    const castleRoot = World3D.capitalSlotContainers.cap_castle_citadel;
    const castlePlaceholderVisibleBefore = Boolean(castleRoot?.userData?.placeholderGroup?.visible);

    const mockMesh = new THREE.Mesh(new THREE.BoxGeometry(1.83, 1.85, 1.90), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    pasteGlbIntoCapitalSlot(THREE, castleRoot, { scene: mockMesh }, { sourceType: 'VM_TEST' });
    const castleLoadedAfter = Boolean(castleRoot?.userData?.hasLoadedGlb);
    const castlePlaceholderVisibleDuring = Boolean(castleRoot?.userData?.placeholderGroup?.visible);

    World3D.revertCapitalSlot('cap_castle_citadel');
    const castleLoadedAfterRevert = Boolean(castleRoot?.userData?.hasLoadedGlb);
    const castlePlaceholderVisibleAfterRevert = Boolean(castleRoot?.userData?.placeholderGroup?.visible);

    const capNode = World3D.houseNodes[0];
    const slotBox = capNode.solidBoxes.find(b => b.tag === 'capital_slot');
    const colRes = World3D.resolveSolidCollisions({ x: slotBox.cx, y: 0, z: slotBox.cz }, { x: 1, z: 0 }, 0.42);
    ({
        slotCount: slotIds.length,
        castlePlaceholderVisibleBefore,
        castleLoadedAfter,
        castlePlaceholderVisibleDuring,
        castleLoadedAfterRevert,
        castlePlaceholderVisibleAfterRevert,
        slotColliderTriggered: Boolean(colRes.collided)
    });
`, vmCtx);

assert.equal(vmOut.slotCount, 10);
assert.equal(vmOut.castlePlaceholderVisibleBefore, true);
assert.equal(vmOut.castleLoadedAfter, true);
assert.equal(vmOut.castlePlaceholderVisibleDuring, false);
assert.equal(vmOut.castleLoadedAfterRevert, false);
assert.equal(vmOut.castlePlaceholderVisibleAfterRevert, true);
assert.equal(vmOut.slotColliderTriggered, true);

console.log('ALL CAPITAL CITY 1 PLACEHOLDER SLOTS & GLB PASTE-OVER CHECKS PASSED!', vmOut);

}

