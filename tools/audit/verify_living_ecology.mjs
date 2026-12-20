import assert from 'node:assert/strict';
import { LivingEcologyDirector } from '../../src/systems/living_ecology_director.js';

const {
    createEcologyWorld, registerSettlementZone, createCohort, cellToWorld,
    tickMacroEcology, tickHydrationDirector, cullVulnerablePreyFirst, recordPlayerKill,
    applyDay14ChunkShuffle, getEcologyTelemetry,
    ECOLOGY_INTENTS, EMBODIMENT_STATES
} = LivingEcologyDirector;

let passed = 0;
function test(name, fn) {
    fn();
    passed++;
    console.log(`  [PASS] ${name}`);
}

console.log('=== Dark Forest Engine: Living Ecology & Actor LoS Hydration Audit ===');

test('1. Forage Depletion & Migration (Grazing -> Migrating when forage < 0.18)', () => {
    const s = createEcologyWorld({ seed: 101, allWalkable: true });
    s.grid[20][20].forage = 0.24;
    s.grid[21][20].forage = 0.95;
    const herd = createCohort(s, { species: 'HIGHLAND_CATTLE', cx: 20, cy: 20, count: 10 });
    for (let t = 0; t < 8; t++) tickMacroEcology(s, 1.0);
    assert.ok(s.grid[20][20].forage < 0.18, `Expected forage < 0.18, got ${s.grid[20][20].forage}`);
    assert.equal(herd.intent, ECOLOGY_INTENTS.MIGRATING);
});

test('2. Predator Age-Bracket Priority (Wolves cull Young & Old before Healthy Adult)', () => {
    const s = createEcologyWorld({ seed: 102, allWalkable: true });
    const prey = createCohort(s, {
        species: 'HIGHLAND_CATTLE', cx: 30, cy: 30,
        members: [
            { animalId: 10, ageDays: 10.0, health: 1.0, sex: 'Female' },
            { animalId: 11, ageDays: 1.2,  health: 1.0, sex: 'Male' },
            { animalId: 12, ageDays: 24.0, health: 1.0, sex: 'Male' }
        ]
    });
    const wolves = createCohort(s, { species: 'TIMBER_WOLF', cx: 30, cy: 30, count: 2, hunger: 0.85 });
    cullVulnerablePreyFirst(s, wolves, prey);
    cullVulnerablePreyFirst(s, wolves, prey);
    assert.equal(prey.members.length, 1);
    assert.equal(prey.members[0].animalId, 10);
});

test('3. Overhunting Memory & Valley Relocation (No timer respawns)', () => {
    const s = createEcologyWorld({ seed: 103, allWalkable: true });
    const boars = createCohort(s, { species: 'WILD_BOAR', cx: 22, cy: 22, count: 9 });
    const pos = cellToWorld(s, 22, 22);
    for (let k = 0; k < 4; k++) recordPlayerKill(s, boars, boars.members[0].animalId, pos.x, pos.z);
    assert.equal(boars.members.length, 5);
    assert.ok(s.grid[22][22].dangerHeat > 0.8);
    assert.ok(boars.homeCell.cx !== 22 || boars.homeCell.cy !== 22);
});

test('4. 300m / 350m Hysteresis Ring Stability (Zero thrashing in 300-350m band)', () => {
    const s = createEcologyWorld({ seed: 104, allWalkable: true });
    s.players = [{ x: 200, z: 500, yaw: Math.PI, cosHalfFov: Math.cos((55 * Math.PI) / 180) }];
    const deer = createCohort(s, { species: 'MEADOW_DEER', x: 560, z: 500, count: 3 });

    tickHydrationDirector(s);
    assert.equal(deer.state, EMBODIMENT_STATES.ABSTRACT_NUMBERS);

    s.players[0].x = 560 - 295;
    tickHydrationDirector(s);
    assert.equal(deer.state, EMBODIMENT_STATES.MATERIALIZED_BODIES);

    s.players[0].x = 560 - 325;
    tickHydrationDirector(s);
    assert.equal(deer.state, EMBODIMENT_STATES.MATERIALIZED_BODIES);

    s.players[0].x = 560 - 355;
    tickHydrationDirector(s);
    assert.equal(deer.state, EMBODIMENT_STATES.ABSTRACT_NUMBERS);
});

test('5. 250m Line-of-Sight Hard Rule & Ridge Occlusion', () => {
    const s = createEcologyWorld({ seed: 105, allWalkable: true });
    const pPos = cellToWorld(s, 15, 30);
    const hPos = cellToWorld(s, 25, 30);
    s.players = [{ x: pPos.x, z: pPos.z, yaw: 0, cosHalfFov: Math.cos((55 * Math.PI) / 180) }];
    const herd = createCohort(s, { species: 'HIGHLAND_CATTLE', x: hPos.x, z: hPos.z, count: 2 });

    tickHydrationDirector(s);
    assert.equal(herd.state, EMBODIMENT_STATES.ABSTRACT_NUMBERS, 'Must NOT pop in inside unobstructed 250m LoS');

    s.grid[20][30].isRidge = true;
    tickHydrationDirector(s);
    assert.equal(herd.state, EMBODIMENT_STATES.MATERIALIZED_BODIES);
});

test('6. Village Citizens, Town Watch, BERKANO Boost & ALGIZ Ward Deterrence', () => {
    const s = createEcologyWorld({ seed: 106, allWalkable: true });
    const thorn = registerSettlementZone(s, { id: 'thorn', name: 'Thornvale', cx: 18, cy: 18, radiusCells: 3, wardedAlgiz: true, shrineBerkano: true });
    const citizens = createCohort(s, { species: 'VILLAGE_CITIZEN', cx: 18, cy: 18, count: 10, settlementId: 'thorn' });
    const watch = createCohort(s, { species: 'TOWN_WATCH', cx: 19, cy: 18, count: 6, settlementId: 'thorn' });
    const bandits = createCohort(s, { species: 'BANDIT_WARBAND', cx: 20, cy: 18, count: 4 });
    s.players = [{ x: 950, z: 950, yaw: 0, cosHalfFov: 0.57 }];

    const initRations = thorn.stock.rations;
    for (let t = 0; t < 12; t++) tickMacroEcology(s, 1.0);

    assert.ok(thorn.stock.rations > initRations + 4, `Expected BERKANO-boosted rations: ${initRations} -> ${thorn.stock.rations}`);
    assert.equal(citizens.intent, ECOLOGY_INTENTS.WORKING_QUOTA, 'ALGIZ ward must NOT scare allied villagers');
    assert.ok(thorn.raidsRepelled >= 1 || bandits.members.length < 4, 'Town Watch must intercept approaching bandits');
    assert.equal(watch.members.length, 6);
});

test('7. Village Actor Round-Trip Hydration Preserves Individual Health & Wounds', () => {
    const s = createEcologyWorld({ seed: 107, allWalkable: true });
    registerSettlementZone(s, { id: 'aethel', name: 'Aethelgard', cx: 30, cy: 30, radiusCells: 3 });
    const vPos = cellToWorld(s, 30, 30);
    const citizens = createCohort(s, { species: 'VILLAGE_CITIZEN', x: vPos.x, z: vPos.z, count: 5, settlementId: 'aethel' });
    s.players = [{ x: vPos.x - 280, z: vPos.z, yaw: Math.PI, cosHalfFov: 0.57 }];
    tickHydrationDirector(s);
    assert.equal(citizens.state, EMBODIMENT_STATES.MATERIALIZED_BODIES);

    const targetId = citizens.members[0].animalId;
    s.bodies.get(targetId).health = 0.42;

    s.players[0].x = vPos.x - 420;
    tickHydrationDirector(s);
    assert.equal(citizens.state, EMBODIMENT_STATES.ABSTRACT_NUMBERS);
    assert.equal(citizens.members[0].health, 0.42);
    assert.equal(s.bodies.size, 0);
});

test('8. 14-Day Chunk Shuffle Locks Settlement Chunks & Rotates Unpinned Forest Cohorts', () => {
    const s = createEcologyWorld({ seed: 108, allWalkable: true });
    registerSettlementZone(s, { id: 'terminus', name: 'House Terminus', cx: 4, cy: 4, radiusCells: 2 });
    const villagers = createCohort(s, { species: 'VILLAGE_CITIZEN', cx: 4, cy: 4, count: 6, settlementId: 'terminus' });
    const forestDeer = createCohort(s, { species: 'MEADOW_DEER', cx: 20, cy: 20, count: 6 });
    const origVillagerX = villagers.x, origDeerX = forestDeer.x, origDeerZ = forestDeer.z;

    const res = applyDay14ChunkShuffle(s, { seed: 3 });
    assert.equal(res.shuffled, true);
    assert.ok(res.lockedChunks.includes('0,0'));
    assert.equal(villagers.x, origVillagerX, 'Crown-locked settlement villagers must stay anchored');
    assert.ok(forestDeer.x !== origDeerX || forestDeer.z !== origDeerZ, 'Unpinned forest herd must shift with its host chunk');

    const tel = getEcologyTelemetry(s);
    assert.equal(tel.totalMembers, 12);
    assert.equal(tel.villageMembers, 6);
    assert.equal(tel.forestMembers, 6);
});

test('9. Multi-Shift Headless Stress Run (500 ticks, zero NaN, bounded memory)', () => {
    const s = createEcologyWorld({ seed: 2026 });
    registerSettlementZone(s, { id: 'aethel', name: 'Aethelgard', cx: 20, cy: 20, radiusCells: 3, wardedAlgiz: true, shrineBerkano: true });
    registerSettlementZone(s, { id: 'thorn', name: 'Thornvale', cx: 42, cy: 42, radiusCells: 3, wardedAlgiz: true });
    createCohort(s, { species: 'VILLAGE_CITIZEN', cx: 20, cy: 20, count: 12, settlementId: 'aethel' });
    createCohort(s, { species: 'TOWN_WATCH', cx: 21, cy: 20, count: 6, settlementId: 'aethel' });
    createCohort(s, { species: 'MERCHANT_CARAVAN', cx: 20, cy: 21, count: 4, settlementId: 'aethel', tradeTargetSettlementId: 'thorn' });
    for (let i = 0; i < 20; i++) {
        createCohort(s, { species: i % 4 === 0 ? 'TIMBER_WOLF' : i % 3 === 0 ? 'WILD_BOAR' : 'HIGHLAND_CATTLE', cx: 12 + (i * 2) % 38, cy: 12 + (i * 3) % 38, count: 6 });
    }
    for (let t = 0; t < 500; t++) {
        tickMacroEcology(s, 1.0);
        if (t % 25 === 0) tickHydrationDirector(s);
        if (t === 350) applyDay14ChunkShuffle(s, { seed: 7 });
    }
    const tel = getEcologyTelemetry(s);
    assert.ok(Number.isFinite(tel.worldDays) && tel.worldDays > 20);
    assert.ok(tel.cohortCount > 0 && tel.cohortCount <= 140);
    for (const c of s.cohorts) {
        assert.ok(Number.isFinite(c.x) && Number.isFinite(c.z), 'Cohort coordinates must stay finite');
    }
});

console.log(`ALL ${passed} LIVING ECOLOGY & ACTOR HYDRATION AUDITS PASSED.`);
