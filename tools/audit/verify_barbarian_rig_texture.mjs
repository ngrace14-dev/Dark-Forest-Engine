// ============================================================================
// Headless & Monolith Audit: Tribal Barbarian Starter Rig & Texture Sheet
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as THREE from 'three';

import {
    AssetRegistry,
    ROOT_TEXTURE_SHEETS,
    ACTOR_CATEGORY_FRAME_MANIFEST
} from '../../src/core/asset_registry.js';
import {
    ARMOR_PALETTES,
    GEAR_SLOT_WEIGHTS
} from '../../src/render_core/kinematics/presets.js';
import {
    KinematicsBridge,
    applyArmorPalette,
    applyKenshiGearSlots
} from '../../src/render_core/index.js';
import {
    createDefaultLoadoutState,
    getItemById,
    equipItemToLoadout
} from '../../src/systems/item_and_magic_catalog.js';
import { AssetRegistry as MobileAssetRegistry } from '../../ledger-mobile/src/core/asset_registry.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

console.log('=== 1. Barbarian PNG & Registry Parity ===');
const pngName = ROOT_TEXTURE_SHEETS.TRIBAL_BARBARIAN_ATLAS;
assert.equal(pngName, 'Meshy_AI_Tribal Barbarian Character Texture Sheet.png');
assert.equal(MobileAssetRegistry.ROOT_TEXTURE_SHEETS.TRIBAL_BARBARIAN_ATLAS, pngName);
const pngPath = path.join(ROOT, pngName);
assert.ok(fs.existsSync(pngPath), 'Missing Barbarian PNG at repo root');
const buf = fs.readFileSync(pngPath);
assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
assert.equal(buf.readUInt32BE(16), 1536);
assert.equal(buf.readUInt32BE(20), 864);
assert.ok(ACTOR_CATEGORY_FRAME_MANIFEST.actor_preset_barbarian_starter, 'Missing actor_preset_barbarian_starter slot');
assert.ok(ARMOR_PALETTES.barbarian, 'Missing ARMOR_PALETTES.barbarian');
assert.equal(GEAR_SLOT_WEIGHTS.chest.barbarian, 0.8);
assert.equal(GEAR_SLOT_WEIGHTS.legs.loincloth, 0.6);
console.log('  [PASS] PNG dimensions (1536x864), Registry & Mobile sync verified.');

console.log('=== 2. Crop Slicer & Barbarian Texture Slices (Mock Canvas) ===');
const origDoc = globalThis.document;
try {
    const drawCalls = [];
    globalThis.document = {
        createElement: () => ({
            width: 0,
            height: 0,
            getContext: () => ({
                drawImage: (...args) => drawCalls.push(args)
            })
        })
    };
    const mockImg = { naturalWidth: 1536, naturalHeight: 864, width: 1536, height: 864 };
    const cropTex = AssetRegistry.sliceAtlasTileTexture(THREE, mockImg, {
        crop: [0.688, 0.285, 0.275, 0.062],
        outWidth: 512,
        outHeight: 256,
        srgb: true
    });
    assert.ok(cropTex && cropTex.isTexture, 'Cropped CanvasTexture must build cleanly');
    assert.equal(drawCalls.length, 1);
    assert.equal(drawCalls[0][1], Math.floor(0.688 * 1536));
    assert.equal(drawCalls[0][2], Math.floor(0.285 * 864));
} finally {
    globalThis.document = origDoc;
}
console.log('  [PASS] sliceAtlasTileTexture crop mode verified.');
console.log('=== 3. Studio Rig Barbarian Mode, Gear Toggle & IK Walk Stability ===');
const scene = new THREE.Scene();
const ctrl = KinematicsBridge.createController(THREE, {
    scene,
    paletteId: 'barbarian',
    gearChest: 'barbarian',
    gearLegs: 'loincloth',
    gearBoots: 'sandals',
    weaponType: 'sword_2h'
});
const rig = ctrl.rig;
assert.equal(rig._barbarianActive, true, 'Barbarian mode must activate at init');
assert.ok(Array.isArray(rig.bodyMeshes.headBox.material) && rig.bodyMeshes.headBox.material.length === 6);
assert.ok(Array.isArray(rig.bodyMeshes.chestBox.material) && rig.bodyMeshes.chestBox.material.length === 6);
assert.equal(rig.gearMeshes.barbarianHarnessGroup.visible, true);
assert.equal(rig.gearMeshes.barbarianLoinclothGroup.visible, true);
assert.equal(rig.gearMeshes.barbarianHairGroup.visible, true);
assert.equal(rig.leftArm.bracer.visible, true);
assert.equal(rig.leftLeg.sandalWrap.visible, true);
assert.equal(rig.bodyMeshes.visor.visible, false, 'Sci-fi visor must hide in Barbarian mode');
assert.equal(rig.bodyMeshes.hipGearL.visible, false, 'Sci-fi hip gears must hide in Barbarian mode');

for (let i = 0; i < 30; i++) {
    ctrl.stepFromExternal(0.033, { x: i * 0.12, z: 0, vx: 3.6, vz: 0, yaw: 0 });
}
assert.ok(Number.isFinite(rig.pelvis.position.y) && Number.isFinite(rig.leftLeg.footGroup.position.x));

ctrl.setPalette('obsidian');
ctrl.setGearSlots({ head: 'kabuto', chest: 'plate', legs: 'plated', boots: 'plated' });
assert.equal(rig._barbarianActive, false, 'Switching to armored palette+slots must exit Barbarian mode');
assert.ok(!Array.isArray(rig.bodyMeshes.headBox.material));
assert.equal(rig.gearMeshes.barbarianHarnessGroup.visible, false);
assert.equal(rig.gearMeshes.barbarianLoinclothGroup.visible, false);
assert.equal(rig.bodyMeshes.visor.visible, true);
assert.equal(rig.bodyMeshes.hipGearL.visible, true);

applyArmorPalette(rig, 'barbarian');
applyKenshiGearSlots(rig, { gearHead: 'none', gearChest: 'barbarian', gearLegs: 'loincloth', gearBoots: 'sandals', paletteId: 'barbarian' });
assert.equal(rig._barbarianActive, true);
console.log('  [PASS] Rig material swap, gear toggle, restoration & IK stability verified.');

console.log('=== 4. ItemAndMagicCatalog Default Starter Loadout ===');
const ld = createDefaultLoadoutState();
assert.equal(ld.equipped.chest, 'arm_chest_barbarian');
assert.equal(ld.equipped.legs, 'arm_legs_loincloth');
assert.equal(ld.equipped.palette, 'pal_barbarian');
assert.equal(getItemById('arm_legs_loincloth')?.rigValue, 'loincloth');
assert.equal(equipItemToLoadout(ld, 'arm_chest_plate').ok, true);
console.log('  [PASS] Starter Barbarian catalog & loadout defaults verified.');

console.log('=== 5. Compiled Monolith Parity (beta_monolith & kinematics_lab) ===');
for (const fname of ['beta_monolith.html', 'kinematics_lab.html']) {
    const html = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', fname), 'utf8');
    assert.ok(html.includes('TRIBAL_BARBARIAN_ATLAS'), `${fname} must bundle TRIBAL_BARBARIAN_ATLAS`);
    assert.ok(html.includes('Meshy_AI_Tribal Barbarian Character Texture Sheet.png'), `${fname} must reference Barbarian PNG`);
    assert.ok(html.includes('barbarianLoinclothGroup'), `${fname} must bundle Barbarian loincloth rig`);
}
const klHtml = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', 'kinematics_lab.html'), 'utf8');
assert.ok(klHtml.includes('value="barbarian" selected>Tribal Barbarian</option>'));
assert.ok(klHtml.includes('value="loincloth" selected>Frayed Pelt Loincloth</option>'));

const bmHtml = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', 'beta_monolith.html'), 'utf8');
const m = bmHtml.match(/<script>([\s\S]*)<\/script>/);
assert.ok(m);
const bmCtx = {
    console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
    ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
    performance: { now: () => 0 }, localStorage: { getItem: () => null, setItem: () => {} }, setTimeout, clearTimeout
};
bmCtx.globalThis = bmCtx; bmCtx.window = bmCtx;
const vmCtx = vm.createContext(bmCtx);
vm.runInContext(m[1], vmCtx);
const ldVm = vm.runInContext('GameState.loadout', vmCtx);
assert.equal(ldVm.equipped.palette, 'pal_barbarian');
assert.equal(ldVm.equipped.legs, 'arm_legs_loincloth');
assert.equal(ldVm.equipped.chest, 'arm_chest_barbarian');
console.log('  [PASS] Compiled monoliths verified.');
console.log('ALL BARBARIAN RIG & TEXTURE AUDITS PASSED.');

