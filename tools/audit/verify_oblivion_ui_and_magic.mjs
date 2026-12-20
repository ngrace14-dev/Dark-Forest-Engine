import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {
    MASTER_ITEM_CATALOG, MASTER_MAGIC_CATALOG, getSkillMasteryTier, createDefaultLoadoutState,
    computeArmorRating, computeWeaponDamage, equipItemToLoadout, unequipSlotFromLoadout,
    consumeItemFromLoadout, setQuickSlotBinding, equipActiveSpell, canCastSpell,
    consumeSpellCast, stepMagickaAndCooldowns
} from '../../src/systems/item_and_magic_catalog.js';

console.log('Running Oblivion UI, Master Item Selection & Decoupled Magic Audit...');

// 1. Pure headless catalog & loadout logic verification
assert.ok(MASTER_ITEM_CATALOG.length >= 30, 'Expected >= 30 canonical catalog items');
assert.ok(MASTER_MAGIC_CATALOG.length >= 13, 'Expected >= 13 castable magic spells');
assert.equal(getSkillMasteryTier(10).id, 'NOVICE');
assert.equal(getSkillMasteryTier(140).id, 'MASTER');
assert.equal(getSkillMasteryTier(190).id, 'LEGENDARY');

const ld = createDefaultLoadoutState();
assert.equal(ld.equipped.weapon, 'wpn_ironbark_greatsword');
assert.equal(ld.activeSpellId, 'stroke');
assert.equal(ld.illuminationActive, false);
assert.equal(ld.quickSlots['3'].id, 'stroke');
assert.equal(ld.quickSlots['8'].id, 'illumination');

const armBefore = computeArmorRating(ld);
assert.ok(equipItemToLoadout(ld, 'arm_chest_plate').ok);
assert.ok(equipItemToLoadout(ld, 'off_heater_shield').ok);
assert.ok(computeArmorRating(ld) > armBefore, 'Equipping plate + shield must raise armor rating');

const wpnEq = equipItemToLoadout(ld, 'wpn_dusken_katana');
assert.equal(wpnEq.rigValue, 'sword_1h');
assert.ok(computeWeaponDamage(ld, 14, 40) > 30);

const unEq = unequipSlotFromLoadout(ld, 'weapon');
assert.equal(unEq.fallbackId, 'wpn_unarmed_cestus');
assert.equal(ld.equipped.weapon, 'wpn_unarmed_cestus');

const useTonic = consumeItemFromLoadout(ld, 'con_pale_cap_extract');
assert.equal(useTonic.ok, true);
assert.equal(useTonic.effect.magicka, 55);

assert.ok(setQuickSlotBinding(ld, '7', 'SPELL', 'sky_bolt').ok);
assert.equal(ld.quickSlots['7'].id, 'sky_bolt');
assert.ok(equipActiveSpell(ld, 'blast').ok);
assert.equal(ld.activeSpellId, 'blast');

// Verify spell cast cost, cooldown, illumination toggle, and multi-tick regen determinism
const cast1 = consumeSpellCast(ld, 'illumination');
assert.equal(cast1.ok, true);
assert.equal(ld.illuminationActive, true);
assert.equal(canCastSpell(ld, 'illumination').ok, false, 'Cooldown should block instant recast');
for (let i = 0; i < 1200; i++) stepMagickaAndCooldowns(ld, 0.05, { lorePoints: 40, wardPoints: 30 });
assert.ok(Number.isFinite(ld.magicka) && ld.magicka <= ld.maxMagicka && ld.magicka > 50);
const castOff = consumeSpellCast(ld, 'illumination');
assert.equal(castOff.ok, true);
assert.equal(castOff.cost, 0, 'Dismissing illumination aura must cost 0 Magicka');
assert.equal(ld.illuminationActive, false);
console.log('  [PASS] 1. Headless ItemAndMagicCatalog, Loadout, Mastery Tiers & Magicka/Cooldown Determinism');
// 2. Live VM boot of compiled monoliths/exports/beta_monolith.html
const html = fs.readFileSync(new URL('../../monoliths/exports/beta_monolith.html', import.meta.url), 'utf8');
assert.ok(html.includes('hud-magicka-bar') && html.includes('hud-active-spell') && html.includes('hud-quickbar') && html.includes('modal-pillars'));

const mockCtx2D = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', globalAlpha: 1,
    clearRect: () => {}, fillRect: () => {}, strokeRect: () => {}, fillText: () => {},
    beginPath: () => {}, closePath: () => {}, moveTo: () => {}, lineTo: () => {}, arc: () => {},
    quadraticCurveTo: () => {}, bezierCurveTo: () => {}, ellipse: () => {}, rect: () => {}, clip: () => {},
    save: () => {}, restore: () => {}, translate: () => {}, rotate: () => {}, scale: () => {},
    stroke: () => {}, fill: () => {}, drawImage: () => {},
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    putImageData: () => {}, createLinearGradient: () => ({ addColorStop: () => {} }), createRadialGradient: () => ({ addColorStop: () => {} })
};
const mkEl = () => ({
    innerHTML: '', textContent: '', value: '', style: {}, width: 256, height: 256, children: [],
    getContext: () => mockCtx2D,
    classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
    appendChild(c) { this.children.push(c); return c; }, append(...cs) { this.children.push(...cs); },
    removeChild: () => {}, remove: () => {}, addEventListener: () => {},
    querySelector: () => mkEl(), querySelectorAll: () => [], getAttribute: () => '', setAttribute: () => {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 })
});
const ctx = {
    console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
    ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL, URLSearchParams,
    performance: { now: () => 1000 }, localStorage: { getItem: () => null, setItem: () => {} },
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    addEventListener: () => {}, removeEventListener: () => {},
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {}, setTimeout: () => 0, clearTimeout: () => {},
    document: {
        readyState: 'loading', body: mkEl(), getElementById: () => mkEl(), querySelectorAll: () => [],
        createElement: (tag) => tag === 'canvas' ? { width: 256, height: 256, style: {}, getContext: () => mockCtx2D } : mkEl(),
        createElementNS: (_, tag) => tag === 'canvas' ? { width: 256, height: 256, style: {}, getContext: () => mockCtx2D } : mkEl(),
        addEventListener: () => {}
    }
};
ctx.globalThis = ctx; ctx.window = ctx;
const vmCtx = vm.createContext(ctx);
vm.runInContext(html.match(/<script>([\s\S]*)<\/script>/)[1], vmCtx);

const out = vm.runInContext(`
    Object.defineProperty(THREE, 'WebGLRenderer', {
        configurable: true,
        value: class {
            constructor() { this.domElement = { style: {}, addEventListener: () => {} }; this.shadowMap = {}; }
            setSize() {} setPixelRatio() {} render() {} dispose() {}
        }
    });
    World3D.init();
    World3D.syncPlayerEquipmentFromLoadout();

    const defaultLightningOnHit = GameState.fxSettings.lightningOnHit;
    const boltsBeforeStrike = (World3D._lightningBolts || []).length;
    World3D.triggerActorHitJuice({ id: '_t', x: GameState.x + 2, z: GameState.z }, 30, false);
    const boltsAfterStrike = (World3D._lightningBolts || []).length;

    equipPlayerItem('wpn_dusken_katana');
    equipPlayerItem('arm_chest_plate');
    equipPlayerItem('off_slag_torch');
    const wTypeAfter = World3D.playerKinematics.state.weaponType;
    const chestAfter = World3D.playerKinematics.state.gearChest;
    const offAfter = World3D.playerKinematics.state.offHandType;

    const rStroke = castPlayerSpell('stroke');
    const rSky = castPlayerSpell('sky_bolt');
    const boltsAfterSkySpell = (World3D._lightningBolts || []).length;
    const rEarth = castPlayerSpell('earth');
    const rIllum = castPlayerSpell('illumination');
    World3D.updateCameraAndScene(2.0, 0.05);
    const illumLightOn = World3D._playerIllumLight.intensity > 0.2 && World3D._playerIllumOrb.visible === true;
    GameState.loadout.magicka = 100;
    const rQuick4 = activateQuickSlot('4');

    ['CHARACTER', 'INVENTORY', 'MAGIC', 'WORLD'].forEach(sec => BetaUI.openMasterMenu(sec));
    BetaUI.openMasterMenu('CHARACTER', 'SKILLS');
    BetaUI.openMasterMenu('INVENTORY', 'CATALOG');
    BetaUI.openMasterMenu('MAGIC', 'ACTIVE');
    BetaUI.closeModal();

    ({
        defaultLightningOnHit, boltsBeforeStrike, boltsAfterStrike,
        wTypeAfter, chestAfter, offAfter,
        rStroke: rStroke.ok, rSky: rSky.ok, boltsAfterSkySpell,
        rEarth: rEarth.ok, rIllum: rIllum.ok, illumLightOn, rQuick4: rQuick4.ok
    });
`, vmCtx);

assert.equal(out.defaultLightningOnHit, false, 'lightningOnHit must be false by default');
assert.equal(out.boltsBeforeStrike, out.boltsAfterStrike, 'Default melee hit must NOT fire sky lightning bolt');
assert.equal(out.wTypeAfter, 'sword_1h');
assert.equal(out.chestAfter, 'plate');
assert.equal(out.offAfter, 'torch');
assert.equal(out.rStroke, true);
assert.equal(out.rSky, true);
assert.ok(out.boltsAfterSkySpell > out.boltsAfterStrike, 'Casting Sky Conduit Bolt must fire 3D lightning bolt');
assert.equal(out.rEarth, true);
assert.equal(out.rIllum, true);
assert.equal(out.illumLightOn, true, 'Runic Illumination must activate _playerIllumLight & _playerIllumOrb');
assert.equal(out.rQuick4, true);

console.log('  [PASS] 2. beta_monolith.html VM: Decoupled Melee/Magic, 3D Rig Equip, Spell Casting & All 4 Oblivion Pillars');
console.log('ALL OBLIVION UI & DECOUPLED MAGIC AUDITS PASSED.');
