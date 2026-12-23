import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const html = fs.readFileSync(path.join(ROOT, 'monoliths', 'exports', 'beta_monolith.html'), 'utf8');
const match = html.match(/<script>([\s\S]*)<\/script>/);
assert.ok(match);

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

const vmRes = vm.runInContext(`
    Object.defineProperty(THREE, 'WebGLRenderer', {
        configurable: true,
        value: class { constructor() { this.domElement = { style: {} }; this.shadowMap = {}; } setSize() {} setPixelRatio() {} render() {} }
    });
    World3D.init();
    const capNode = World3D.houseNodes[0];
    if (!World3D.capitalCobbleMat || !World3D.capitalSidewalkMat) throw new Error('Missing Capital stone materials');
    if (capNode.solidBoxes.length < 500) throw new Error('Expected Capital solidBoxes >= 500, got ' + capNode.solidBoxes.length);

    const testB = capNode.solidBoxes.find(b => b.tag === 'building');
    const pTest = { x: testB.cx, y: 0, z: testB.cz };
    const colRes = World3D.resolveSolidCollisions(pTest, { x: 1, z: 0 }, 0.42);
    if (!colRes.collided) throw new Error('Expected player inside Capital building to be pushed out');

    const seg0 = World3D._kingsChainHighway.segments[0];
    const rampMidX = seg0.ax + seg0.dirX * (seg0.startPlazaR + seg0.rampLen * 0.5);
    const rampMidZ = seg0.az + seg0.dirZ * (seg0.startPlazaR + seg0.rampLen * 0.5);
    const rampH = World3D.sampleGroundHeight(rampMidX, rampMidZ);
    const hwMidX = seg0.ax + seg0.dirX * (seg0.startRampEnd + 20);
    const hwMidZ = seg0.az + seg0.dirZ * (seg0.startRampEnd + 20);
    const hwH = World3D.sampleGroundHeight(hwMidX, hwMidZ);

    GameState.x = hwMidX + seg0.dirZ * 12.20;
    GameState.z = hwMidZ - seg0.dirX * 12.20;
    GameState.y = 0; GameState.onGround = true; GameState._lastWorldY = 0; GameState._stepVisualOffset = 0;
    GameState.camMode = 'OTS';
    GameState.camYaw = Math.atan2((hwMidX + seg0.dirZ * 11.0) - GameState.x, (hwMidZ - seg0.dirX * 11.0) - GameState.z);
    keys['KeyW'] = true;
    stepSimulation(0.05);
    keys['KeyW'] = false;
    const steppedUpOnGround = GameState.onGround;
    const steppedUpVisual = GameState._stepVisualOffset;
    const steppedUpFloorH = World3D.sampleGroundHeight(GameState.x, GameState.z);

    GameState.x = hwMidX + seg0.dirZ * 12.08;
    GameState.z = hwMidZ - seg0.dirX * 12.08;
    GameState.y = 0; GameState.onGround = true; GameState._lastWorldY = 0.29;
    const offX = hwMidX + seg0.dirZ * 13.5;
    const offZ = hwMidZ - seg0.dirX * 13.5;
    GameState.camMode = 'OTS';
    GameState.camYaw = Math.atan2(offX - GameState.x, offZ - GameState.z);
    keys['KeyW'] = true;
    stepSimulation(0.05);
    keys['KeyW'] = false;
    ({
        rampH, hwH,
        steppedUpOnGround, steppedUpVisual, steppedUpFloorH,
        steppedDownAirborne: !GameState.onGround && GameState.y > 0.05,
        afterStepY: GameState.y, afterStepOnGround: GameState.onGround
    });
`, vmCtx);

assert.ok(vmRes.rampH > 0.15 && vmRes.rampH < 0.30);
assert.ok(vmRes.hwH > 0.40);
assert.equal(vmRes.steppedUpOnGround, true);
assert.ok(vmRes.steppedUpFloorH > 0.25 && vmRes.steppedUpVisual < -0.1);
assert.equal(vmRes.steppedDownAirborne, true);
console.log('PASS VM RUNE PATH & SOLIDS:', vmRes);