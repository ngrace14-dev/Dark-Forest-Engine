import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import GatheringAndHitboxEngine, {
    GATHERING_NODE_TYPES,
    UPDATE5_DEFAULT_LAYERS,
    computeCrackStage,
    evaluateMeleeHitbox,
    createResourceNodeState,
    applyGatheringStrike,
    evaluateHitReaction,
    evaluateParryWindow,
    computeParryOutcome,
    createBossEncounterState,
    applyBossDamage,
    stepBossDesperation,
    evaluatePlayerMercyDamage
} from '../../src/systems/resource_gathering_and_hitbox.js';
import GatheringAndHitboxVfx, {
    createGatherableNodeMesh,
    syncGatherableNodeVisuals,
    createHitboxDebugPair,
    createLavaCoreGolemRig,
    createTransientFxManager
} from '../../src/render_core/gathering_and_hitbox_vfx.js';

console.log('================================================================================');
console.log('⛏️🛡️🔥 VERIFYING RESOURCE GATHERING, HITBOX/REACTION, PARRY & BOSS KERNEL');
console.log('================================================================================');

assert.equal(GATHERING_NODE_TYPES.ironwood.canonicalCommodity, 'ironbark_dust');
assert.equal(GATHERING_NODE_TYPES.siphon_vine.canonicalCommodity, 'siphon_vine_resin');
assert.equal(computeCrackStage(100, 100), 0);
assert.equal(computeCrackStage(80, 100), 1);
assert.equal(computeCrackStage(50, 100), 2);
assert.equal(computeCrackStage(20, 100), 3);

const hbRes = evaluateMeleeHitbox(
    { pos: { x: 0, y: 0, z: 0 }, heading: 0, reach: 1.5 },
    [{ id: 'n1', x: 0, y: 0, z: 1.6 }, { id: 'far', x: 10, y: 0, z: 10 }]
);
assert.equal(hbRes.hits.length, 1);
assert.equal(hbRes.primaryHit.target.id, 'n1');

const node = createResourceNodeState('ironwood', { x: 2, z: 3 });
const s1 = applyGatheringStrike(node, { layers: { ...UPDATE5_DEFAULT_LAYERS, mercyFrames: true, impactFrame: true } });
assert.equal(s1.hit, true);
assert.equal(s1.crackStage, 1);
assert.equal(s1.impactFrames, 2);
const sBlocked = applyGatheringStrike(node, { layers: { ...UPDATE5_DEFAULT_LAYERS, mercyFrames: true } });
assert.equal(sBlocked.immune, true, 'Mercy i-Frame must block immediate follow-up');
node.mercyTimer = 0;
applyGatheringStrike(node);
applyGatheringStrike(node);
const sBreak = applyGatheringStrike(node);
assert.equal(sBreak.broken, true);
assert.equal(sBreak.loot.canonicalCommodity, 'ironbark_dust');

const dummy = { hp: 35, maxHp: 100, mercyTimer: 0 };
const hitR = evaluateHitReaction(dummy, { damage: 15, dirX: 0, dirZ: 1, layers: { ...UPDATE5_DEFAULT_LAYERS, impactFrame: true, mercyFrames: true } });
assert.equal(hitR.applied, true);
assert.equal(hitR.lowHealth, true, '20/100 HP must activate lowHealth <= 30%');
assert.equal(hitR.impactFrames, 2);

assert.equal(evaluateParryWindow(0.30, 'interactive').hit, false);
assert.equal(evaluateParryWindow(0.68, 'interactive').grade, 'perfect');
assert.equal(evaluateParryWindow(0.82, 'interactive').grade, 'late');
const pOut = computeParryOutcome('perfect');
assert.equal(pOut.callout, 'PERFECT PARRY!');
assert.ok(pOut.cinematicSlowMoSec > 1.0 && pOut.sparkCount >= 20);

const boss = createBossEncounterState({ maxHp: 400 });
const bPhase2 = applyBossDamage(boss, 240);
assert.equal(bPhase2.phaseTransition, true);
assert.equal(boss.hp, 200, 'Phase 2 gate must clamp at 50% checkpoint');
assert.equal(boss.immune, true);
boss.immune = false;
const bDesp = applyBossDamage(boss, 155);
assert.equal(bDesp.desperationTriggered, true, '<=15% HP must trigger Desperation');
const dStep = stepBossDesperation(boss, 7.0);
assert.equal(dStep.explosionTriggered, true);
const mercy = evaluatePlayerMercyDamage(18, 100, 22, true);
assert.equal(mercy.mercyTriggered, true);
assert.ok(mercy.nextHp >= 6 && !mercy.fell, 'Mercy x2 must prevent 1-shot in last 20% HP');
const bKill = applyBossDamage(boss, 120);
assert.equal(bKill.dead, true);
assert.equal(bKill.rewardExitBridge, true);

const scene = new THREE.Scene();
const nodeMesh = createGatherableNodeMesh(THREE, GATHERING_NODE_TYPES.ruby);
syncGatherableNodeVisuals(nodeMesh, 0.2, { cracks: true, oreGlints: true });
assert.ok(nodeMesh.userData.nodeParts.crackGroup.children.every(c => c.visible));
const golem = createLavaCoreGolemRig(THREE, scene);
const hbPair = createHitboxDebugPair(THREE, scene);
assert.ok(golem.coreOrb && hbPair.hitboxWire && hbPair.hurtboxWire);
const fxMgr = createTransientFxManager(THREE, scene);
fxMgr.spawnDecal(1, 0, 1, 0xdc2626);
fxMgr.spawnLightRing({ x: 0, y: 1, z: 0 }, 0x6ee7b7);
fxMgr.spawnTelegraphRing(0, 0, 2.4, 1.0, 0xef4444);
fxMgr.triggerLevelUpPillarAndRings({ x: 0, z: 0 });
const cRocks = GatheringAndHitboxVfx.createBossCoverRocks(THREE, scene, { x: 0, z: -3.6 });
assert.equal(cRocks.length, 3);
const beamCheck = GatheringAndHitboxEngine.evaluateCoreBeamLine({ x: 0, z: -3.6 }, Math.atan2(cRocks[0].pos.x, cRocks[0].pos.z + 3.6), cRocks, 15);
assert.ok(beamCheck.blockedByRock && beamCheck.beamLen < 6.0, 'Cover rock must block Core Beam');

const boss2 = createBossEncounterState({ maxHp: 400, facing: 0, x: 0, z: -3.6 });
const rearHit = GatheringAndHitboxEngine.evaluateBossStrike(boss2, { x: 0, z: -8.0 }, { coreCritDmg: 52, armorDmg: 6 });
assert.equal(rearHit.isCoreHit, false);
assert.equal(rearHit.damage, 6, 'Rear strike during IDLE must hit armor');
for (let s = 0; s < 3; s++) GatheringAndHitboxEngine.evaluateBossStrike(boss2, { x: 0, z: 0 }, { coreCritDmg: 52, staggerGain: 45 });
assert.equal(boss2.aiState, 'STAGGERED', 'Front Core hits must build Stagger to STAGGERED');

const lu = GatheringAndHitboxEngine.createLevelUpState();
const gRes = GatheringAndHitboxEngine.grantXp(lu, 120, true);
assert.equal(gRes.queued, true);
let climaxSeen = false, tickSeen = false;
for (let i = 0; i < 65; i++) {
    const ls = GatheringAndHitboxEngine.stepLevelUpState(lu, 0.06);
    if (ls.climaxTriggered) climaxSeen = true;
    if (ls.statTicked) tickSeen = true;
}
assert.ok(climaxSeen && tickSeen && lu.level === 2 && lu.str === 15, '5-step Level-Up must fill -> climax -> roll stats');

let collected = false;
fxMgr.spawnArcingLoot({ x: 0, y: 0, z: 0 }, () => ({ x: 1, y: 0, z: 1 }), 0x22d3ee, () => { collected = true; });
for (let i = 0; i < 60; i++) fxMgr.step(0.02, null, { x: 0, z: 0 });
assert.equal(collected, true, 'Arcing loot must reach player target and invoke onCollect');

for (const [label, relPath] of [
    ['kinematics_lab.html', '../../monoliths/exports/kinematics_lab.html'],
    ['beta_monolith.html', '../../monoliths/exports/beta_monolith.html']
]) {
    const html = fs.readFileSync(new URL(relPath, import.meta.url), 'utf8');
    const match = html.match(/<script>([\s\S]*)<\/script>/);
    assert.ok(match, `${label} missing <script> payload`);
    const ctx = {
        console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
        ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
        performance: { now: () => 0 }, localStorage: { getItem: () => null, setItem: () => {} }, setTimeout, clearTimeout
    };
    ctx.globalThis = ctx; ctx.window = ctx;
    const vmCtx = vm.createContext(ctx);
    vm.runInContext(match[1], vmCtx);
    assert.ok(ctx.GatheringAndHitboxEngine, `Expected GatheringAndHitboxEngine in ${label}`);
    assert.ok(ctx.GatheringAndHitboxVfx, `Expected GatheringAndHitboxVfx in ${label}`);
    if (label === 'beta_monolith.html') {
        const out = vm.runInContext('({ gs: GameState, fs: FloraSystem, w3: World3D })', vmCtx);
        assert.equal(out.gs.fxSettings.oreCracksEnabled, true);
        assert.equal(out.gs.fxSettings.bossMercyEnabled, true);
        assert.equal(out.gs.fxSettings.levelUpJuiceEnabled, true);
        assert.equal(typeof out.fs.strikeNearest, 'function');
        assert.equal(typeof out.w3.triggerResourceHitJuice, 'function');
        assert.equal(typeof out.w3.triggerParryFeedback, 'function');
        assert.equal(typeof out.w3.grantPlayerXp, 'function');
    } else {
        const out = vm.runInContext('({ lr: LabRig, ls: LabScene })', vmCtx);
        assert.equal(typeof out.lr.u5SetTarget, 'function');
        assert.equal(typeof out.lr.u5TriggerBossAction, 'function');
        assert.equal(typeof out.lr.u5GrantXP, 'function');
        assert.equal(typeof out.lr.u5StartBossMove, 'function');
        assert.equal(typeof out.lr.u5StepBossAI, 'function');
    }
}

console.log('✅ All Resource Gathering, Hitbox/Reaction, Parry & Boss checks passed in Headless + Studio + Beta!');

