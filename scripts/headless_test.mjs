/**
 * Dark Forest Engine — Permanent Zero-Dependency Headless Test Suite
 * File: scripts/headless_test.mjs
 *
 * Usage:
 *   node --check scripts/headless_test.mjs
 *   node scripts/headless_test.mjs
 *   node scripts/headless_test.mjs --soak-years 50
 */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const BRIDGE_URL = pathToFileURL(path.resolve(ROOT_DIR, 'src/core/headless_bridge.js')).href;

const RESULT_PREFIX = '__DFE_RESULT_JSON__:';
const IGNORED_LOG_FRAGMENTS = ['HERO_SCARCITY', '[PROFILER] High Flux', 'STATIC_WORLD'];

function parseCliArgs(argv) {
    let soakYears = 5;
    let worker = null;
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === '--soak-years') {
            const raw = argv[++i];
            const parsed = Number.parseInt(raw, 10);
            if (!Number.isFinite(parsed) || parsed < 1) {
                throw new Error(`Invalid --soak-years value: ${raw}`);
            }
            soakYears = parsed;
        } else if (arg.startsWith('--soak-years=')) {
            const raw = arg.slice('--soak-years='.length);
            const parsed = Number.parseInt(raw, 10);
            if (!Number.isFinite(parsed) || parsed < 1) {
                throw new Error(`Invalid --soak-years value: ${raw}`);
            }
            soakYears = parsed;
        } else if (arg === '--worker') {
            worker = argv[++i] || null;
        } else if (arg.startsWith('--worker=')) {
            worker = arg.slice('--worker='.length) || null;
        } else if (arg === '--help' || arg === '-h') {
            console.log('Usage: node scripts/headless_test.mjs [--soak-years N]');
            process.exit(0);
        } else {
            throw new Error(`Unknown CLI argument: ${arg}`);
        }
    }
    return { soakYears, worker };
}

function isIgnoredMessage(msg) {
    return IGNORED_LOG_FRAGMENTS.some((frag) => msg.includes(frag));
}

function formatConsoleArgs(args) {
    return args.map((a) => {
        if (a instanceof Error) return a.stack || a.message;
        if (typeof a === 'string') return a;
        try { return JSON.stringify(a); } catch { return String(a); }
    }).join(' ');
}

function installConsoleGuard() {
    const unexpectedErrors = [];
    const unexpectedWarnings = [];
    const ignoredAlerts = [];
    const eventBusExceptions = [];

    const origError = console.error.bind(console);
    const origWarn = console.warn.bind(console);

    console.error = (...args) => {
        const msg = formatConsoleArgs(args);
        if (msg.includes('[EventBus:')) {
            eventBusExceptions.push(msg);
        }
        if (isIgnoredMessage(msg)) {
            ignoredAlerts.push({ level: 'error', msg });
            return;
        }
        unexpectedErrors.push(msg);
        origError(...args);
    };

    console.warn = (...args) => {
        const msg = formatConsoleArgs(args);
        if (isIgnoredMessage(msg)) {
            ignoredAlerts.push({ level: 'warn', msg });
            return;
        }
        unexpectedWarnings.push(msg);
        origWarn(...args);
    };

    return { unexpectedErrors, unexpectedWarnings, ignoredAlerts, eventBusExceptions };
}

function makeSuiteTracker(name) {
    const checks = [];
    const startedAt = performance.now();

    function check(label, fn) {
        try {
            const detail = fn();
            checks.push({ label, pass: true, detail: detail ? String(detail) : 'OK' });
        } catch (err) {
            checks.push({
                label,
                pass: false,
                detail: err?.message || String(err),
                stack: err?.stack || null
            });
        }
    }

    return {
        name,
        checks,
        check,
        elapsedMs: () => Math.round(performance.now() - startedAt)
    };
}

function resolveModuleUrl(relPath) {
    return pathToFileURL(path.resolve(ROOT_DIR, relPath)).href;
}

async function runCampaignSuite(mode) {
    globalThis.isHeadless = true;
    const guard = installConsoleGuard();
    const tracker = makeSuiteTracker(`Campaign-10Y:${mode}`);

    const { HeadlessBridge } = await import(BRIDGE_URL);
    const CM = globalThis.CampaignManager;
    const ARM = globalThis.AgentRosterManager;
    const ScalarFlux = globalThis.ScalarFlux;
    const EventBus = globalThis.EventBus;

    HeadlessBridge.resetBridgeClock();
    CM.selectCampaign(mode);

    const expectedAgents = mode === 'HOUSE' ? 4 : 3;
    const expectedLeftoverStock = mode === 'HOUSE'
        ? ['gloom_lens_lantern']
        : ['grimsby_plate', 'gloom_lens_lantern'];

    tracker.check('Initial armory & 1-item auto-equip', () => {
        assert.equal(ARM.agents.size, expectedAgents, `Expected ${expectedAgents} starting agents in ${mode}`);
        ARM.agents.forEach((agt) => {
            const equipped = Object.values(agt.equipment || {}).filter(Boolean);
            assert.equal(equipped.length, 1, `Agent ${agt.id} should auto-equip exactly 1 item, got ${equipped.length}`);
        });
        assert.deepEqual(
            ARM.squadArmoryStock,
            expectedLeftoverStock,
            `Expected squadArmoryStock=${JSON.stringify(expectedLeftoverStock)}, got ${JSON.stringify(ARM.squadArmoryStock)}`
        );
        return `agents=${ARM.agents.size}, leftover=${JSON.stringify(ARM.squadArmoryStock)}`;
    });

    const initialCombatSkills = new Map();
    ARM.agents.forEach((agt) => {
        initialCombatSkills.set(agt.id, {
            meleeAtt: agt.skills?.meleeAtt,
            meleeDef: agt.skills?.meleeDef
        });
    });

    const hbEvents = [
        'DAY_TICK', 'HEARTBEAT_TICK', 'HEARTBEAT_T1', 'HEARTBEAT_T6H',
        'HEARTBEAT_T12H', 'HEARTBEAT_T7D', 'SHIFT_START', 'SHIFT_COMPLETE',
        'HEARTBEAT_T30D', 'HEARTBEAT_T365D'
    ];
    const hbCounts = Object.fromEntries(hbEvents.map((e) => [e, 0]));
    for (const evt of hbEvents) {
        EventBus.on(evt, () => { hbCounts[evt]++; });
    }

    let emissaryCount = 0;
    EventBus.on('EMISSARY_ARRIVED', () => { emissaryCount++; });

    const geometerCriticalPayloads = [];
    EventBus.on('GEOMETER_DISSONANCE_CRITICAL', (payload) => {
        geometerCriticalPayloads.push(payload);
    });

    let rustStormObservations = 0;
    EventBus.on('PROCEDURAL_COLLISION_EXECUTED', (rec) => {
        if (rec?.payload_tags?.includes('TARGET_ALL_FERROUS') && rec?.payload_tags?.includes('DEGRADE_TIER_MAX')) {
            rustStormObservations++;
        }
    });

    tracker.check('worldDay starts at 1', () => {
        assert.equal(globalThis.EngineParams.worldDay, 1, `Expected initial worldDay=1, got ${globalThis.EngineParams.worldDay}`);
        return 'worldDay=1';
    });

    if (mode === 'HOUSE') {
        if (globalThis.CrisisEngine) globalThis.CrisisEngine.nextDayGoal = 'PROD_MONOPOLY_SURPLUS';
        CM.state.house.chainsIntegrity = 0;
    } else {
        if (globalThis.CrisisEngine) globalThis.CrisisEngine.nextDayGoal = 'GUILD_MIST_SWEEP';
        CM.state.house.barrierFuelUnits = 0;
        CM.state.house.chainsIntegrity = 0;
    }

    HeadlessBridge.stepDays(1);

    tracker.check('worldDay advances to 2 after stepDays(1)', () => {
        assert.equal(globalThis.EngineParams.worldDay, 2, `Expected worldDay=2 after stepDays(1), got ${globalThis.EngineParams.worldDay}`);
        return 'worldDay=2';
    });

    tracker.check('Falsy-zero protection after 1 tick', () => {
        if (mode === 'HOUSE') {
            assert.equal(CM.state.house.chainsIntegrity, 0, `chainsIntegrity snapped from 0 to ${CM.state.house.chainsIntegrity}`);
            CM.state.house.chainsIntegrity = 100;
            return 'house.chainsIntegrity stayed 0';
        }
        assert.equal(CM.state.house.barrierFuelUnits, 0, `barrierFuelUnits snapped from 0 to ${CM.state.house.barrierFuelUnits}`);
        assert.equal(CM.state.house.chainsIntegrity, 0, `chainsIntegrity snapped from 0 to ${CM.state.house.chainsIntegrity}`);
        return 'house.barrierFuelUnits=0 & chainsIntegrity=0 stayed 0';
    });

    HeadlessBridge.stepDays(3649);

    tracker.check('worldDay reaches 3651 after stepDays(3649)', () => {
        assert.equal(globalThis.EngineParams.worldDay, 3651, `Expected worldDay=3651, got ${globalThis.EngineParams.worldDay}`);
        return 'worldDay=3651';
    });

    tracker.check('ScalarFlux bus binding & 3650 cyclesCompleted', () => {
        assert.equal(ScalarFlux._heartbeatBoundBus, globalThis.EventBus, 'ScalarFlux._heartbeatBoundBus !== globalThis.EventBus');
        assert.equal(ScalarFlux.metrics.cyclesCompleted, 3650, `Expected cyclesCompleted=3650, got ${ScalarFlux.metrics.cyclesCompleted}`);
        return `boundBusMatch=true, cyclesCompleted=${ScalarFlux.metrics.cyclesCompleted}`;
    });

    const expectedHeartbeats = {
        DAY_TICK: 3650, HEARTBEAT_TICK: 3650, HEARTBEAT_T1: 3650, HEARTBEAT_T6H: 14600,
        HEARTBEAT_T12H: 3650, HEARTBEAT_T7D: 521, SHIFT_START: 260, SHIFT_COMPLETE: 260,
        HEARTBEAT_T30D: 121, HEARTBEAT_T365D: 10
    };

    tracker.check('10-Year Heartbeat parity (10 signals)', () => {
        for (const [evt, exp] of Object.entries(expectedHeartbeats)) {
            assert.equal(hbCounts[evt], exp, `${evt}: expected ${exp}, got ${hbCounts[evt]}`);
        }
        return Object.entries(hbCounts).map(([k, v]) => `${k}=${v}`).join(', ');
    });

    tracker.check('EMISSARY_ARRIVED > 100 (headless auto-resolve prevents deadlock)', () => {
        assert.ok(emissaryCount > 100, `Expected EMISSARY_ARRIVED > 100 in ${mode}, got ${emissaryCount}`);
        return `EMISSARY_ARRIVED=${emissaryCount}`;
    });

    if (mode === 'HOUSE') {
        tracker.check('Rust-Storm degradation (degradedToZero === true & meleeAtt/Def drop toward floor 1)', () => {
            let degradedItems = 0;
            let droppedAgents = 0;
            ARM.agents.forEach((agt) => {
                for (const slot of ['weapon', 'armor']) {
                    const eq = agt.equipment?.[slot];
                    if (eq && eq.degradedToZero === true) degradedItems++;
                }
                const init = initialCombatSkills.get(agt.id);
                assert.ok(agt.skills.meleeAtt >= 1, `${agt.id} meleeAtt fell below floor 1 (${agt.skills.meleeAtt})`);
                assert.ok(agt.skills.meleeDef >= 1, `${agt.id} meleeDef fell below floor 1 (${agt.skills.meleeDef})`);
                if (init && (agt.skills.meleeAtt < init.meleeAtt || agt.skills.meleeDef < init.meleeDef)) {
                    droppedAgents++;
                }
            });
            assert.ok(degradedItems > 0, `Expected at least 1 equipped weapon/armor with degradedToZero===true in HOUSE 10y run (rustStormEvents=${rustStormObservations})`);
            assert.ok(droppedAgents > 0, `Expected meleeAtt/meleeDef to drop toward floor 1 on at least 1 agent`);
            return `rustStorms=${rustStormObservations}, degradedItems=${degradedItems}, droppedAgents=${droppedAgents}`;
        });
    } else if (mode === 'ORDER') {
        tracker.check('ORDER edge-triggers GEOMETER_DISSONANCE_CRITICAL exactly 1 time (>= 0.65)', () => {
            assert.equal(geometerCriticalPayloads.length, 1, `Expected GEOMETER_DISSONANCE_CRITICAL count=1, got ${geometerCriticalPayloads.length}`);
            const diss = geometerCriticalPayloads[0]?.geologicalDissonance;
            assert.ok(typeof diss === 'number' && diss >= 0.65, `Expected geologicalDissonance >= 0.65, got ${diss}`);
            return `count=1, geologicalDissonance=${diss.toFixed(4)}`;
        });
    }

    tracker.check('Zero uncaught EventBus exceptions & zero unexpected console errors/warnings', () => {
        assert.equal(guard.eventBusExceptions.length, 0, `EventBus exceptions: ${guard.eventBusExceptions.join(' | ')}`);
        assert.equal(guard.unexpectedErrors.length, 0, `Unexpected console.error: ${guard.unexpectedErrors.join(' | ')}`);
        assert.equal(guard.unexpectedWarnings.length, 0, `Unexpected console.warn: ${guard.unexpectedWarnings.join(' | ')}`);
        return `ignoredAlerts=${guard.ignoredAlerts.length}`;
    });

    return {
        suite: tracker.name,
        elapsedMs: tracker.elapsedMs(),
        checks: tracker.checks,
        metrics: {
            mode,
            worldDay: globalThis.EngineParams.worldDay,
            emissaryCount,
            geometerCriticalCount: geometerCriticalPayloads.length,
            ignoredAlertsCount: guard.ignoredAlerts.length
        },
        warnings: guard.unexpectedWarnings,
        errors: guard.unexpectedErrors
    };
}


async function runFullWorldSuite(soakYears) {
    globalThis.isHeadless = true;
    const guard = installConsoleGuard();
    const tracker = makeSuiteTracker(`FullWorld-39Mod-${soakYears}Y`);

    const { HeadlessBridge } = await import(BRIDGE_URL);
    HeadlessBridge.resetBridgeClock();

    const boot = await HeadlessBridge.bootFullWorld({
        resolver: resolveModuleUrl,
        headless: true,
        generateWeb: true
    });

    const EventBus = globalThis.EventBus;
    const DynastyManager = globalThis.DynastyManager;
    const VillageManager = globalThis.VillageManager;
    const EngineConfig = globalThis.EngineConfig;
    const DuneDriftSystem = globalThis.DuneDriftSystem;

    tracker.check('39-module boot integrity', () => {
        assert.equal(boot.totalModules, 39, `Expected totalModules=39, got ${boot.totalModules}`);
        assert.equal(boot.companionFailed.length, 0, `Failed companion modules: ${JSON.stringify(boot.companionFailed)}`);
        assert.equal(boot.busChanged, false, 'Expected boot.busChanged === false');
        assert.equal(boot.boundBusMatch, true, 'Expected boot.boundBusMatch === true');
        return `totalModules=${boot.totalModules}, companionLoaded=${boot.companionLoaded}`;
    });

    tracker.check('20 Dynasty houses & 40 Villages (20 forest + 20 dunes)', () => {
        assert.equal(DynastyManager.houses.size, 20, `Expected DynastyManager.houses.size=20, got ${DynastyManager.houses.size}`);
        assert.equal(VillageManager.villages.length, 40, `Expected VillageManager.villages.length=40, got ${VillageManager.villages.length}`);
        const forestCount = VillageManager.villages.filter((v) => v.region !== 'dunes').length;
        const duneCount = VillageManager.villages.filter((v) => v.region === 'dunes').length;
        assert.equal(forestCount, 20, `Expected 20 forest/mountain settlements, got ${forestCount}`);
        assert.equal(duneCount, 20, `Expected 20 dune settlements, got ${duneCount}`);
        return `houses=${DynastyManager.houses.size}, forest=${forestCount}, dunes=${duneCount}`;
    });

    tracker.check('EngineConfig.kinship.courtship defaults', () => {
        const c = EngineConfig?.kinship?.courtship;
        assert.ok(c, 'EngineConfig.kinship.courtship missing');
        assert.equal(c.attractionChance, 0.35, `Expected attractionChance=0.35, got ${c.attractionChance}`);
        assert.equal(c.progressionBase, 45, `Expected progressionBase=45, got ${c.progressionBase}`);
        assert.equal(c.marriageThreshold, 100, `Expected marriageThreshold=100, got ${c.marriageThreshold}`);
        return `attraction=${c.attractionChance}, progression=${c.progressionBase}, threshold=${c.marriageThreshold}`;
    });

    let starvingEvents = 0;
    EventBus.on('VILLAGE_STARVING', () => { starvingEvents++; });

    const totalDays = soakYears * 365;
    const soakStart = performance.now();
    HeadlessBridge.stepDays(totalDays);
    const soakElapsedMs = Math.round(performance.now() - soakStart);

    tracker.check(`Zero VILLAGE_STARVING events over ${soakYears}y (${totalDays}d)`, () => {
        assert.equal(starvingEvents, 0, `Expected 0 VILLAGE_STARVING events, got ${starvingEvents}`);
        return `starvingEvents=0 (${soakElapsedMs}ms)`;
    });

    tracker.check('DuneDriftSystem.metrics.severedMoorings === 0', () => {
        assert.equal(DuneDriftSystem.metrics.severedMoorings, 0, `Expected severedMoorings=0, got ${DuneDriftSystem.metrics.severedMoorings}`);
        return `severedMoorings=0, driftKm=${DuneDriftSystem.metrics.totalDriftDistanceKm.toFixed(2)}`;
    });

    tracker.check('Zero non-finite values in every village refinementStock', () => {
        let checkedKeys = 0;
        for (const v of VillageManager.villages) {
            const stock = v.stats?.refinementStock || {};
            for (const [k, val] of Object.entries(stock)) {
                checkedKeys++;
                assert.ok(Number.isFinite(val), `Non-finite refinementStock.${k}=${val} in village ${v.id} (${v.name})`);
            }
            assert.ok(Number.isFinite(v.stats?.food), `Non-finite stats.food in village ${v.id}`);
            assert.ok(Number.isFinite(v.population?.current), `Non-finite population.current in village ${v.id}`);
        }
        return `villages=40, stockKeysChecked=${checkedKeys}`;
    });

    tracker.check('Zero uncaught EventBus exceptions & zero unexpected console errors/warnings', () => {
        assert.equal(guard.eventBusExceptions.length, 0, `EventBus exceptions: ${guard.eventBusExceptions.join(' | ')}`);
        assert.equal(guard.unexpectedErrors.length, 0, `Unexpected console.error: ${guard.unexpectedErrors.join(' | ')}`);
        assert.equal(guard.unexpectedWarnings.length, 0, `Unexpected console.warn: ${guard.unexpectedWarnings.join(' | ')}`);
        return `ignoredAlerts=${guard.ignoredAlerts.length}`;
    });

    const forestVillages = VillageManager.villages.filter((v) => v.region !== 'dunes');
    const duneVillages = VillageManager.villages.filter((v) => v.region === 'dunes');
    const forestPop = forestVillages.reduce((s, v) => s + (v.population?.current || 0), 0);
    const forestFood = Math.round(forestVillages.reduce((s, v) => s + (v.stats?.food || 0), 0));
    const dunePop = duneVillages.reduce((s, v) => s + (v.population?.current || 0), 0);
    const duneFood = Math.round(duneVillages.reduce((s, v) => s + (v.stats?.food || 0), 0));

    let totalLineageEntries = 0;
    let totalHouseMembers = 0;
    let housesWithLineage = 0;
    DynastyManager.houses.forEach((h) => {
        const len = h.lineage?.length || 0;
        if (len > 0) housesWithLineage++;
        totalLineageEntries += len;
        totalHouseMembers += (h.members?.length || 0);
    });

    return {
        suite: tracker.name,
        elapsedMs: tracker.elapsedMs(),
        checks: tracker.checks,
        metrics: {
            soakYears,
            totalDays,
            soakElapsedMs,
            forestPop,
            forestFood,
            dunePop,
            duneFood,
            duneDriftMetrics: { ...DuneDriftSystem.metrics },
            dynastySummary: {
                houses: DynastyManager.houses.size,
                housesWithLineage,
                totalLineageEntries,
                totalHouseMembers,
                feuds: DynastyManager.feuds.length
            },
            ignoredAlertsCount: guard.ignoredAlerts.length
        },
        warnings: guard.unexpectedWarnings,
        errors: guard.unexpectedErrors
    };
}


async function runKinshipFeudsE2ESuite() {
    globalThis.isHeadless = true;
    const guard = installConsoleGuard();
    const tracker = makeSuiteTracker('Household-Kinship-Feuds-E2E');

    const { HeadlessBridge } = await import(BRIDGE_URL);
    HeadlessBridge.resetBridgeClock();

    const boot = await HeadlessBridge.bootFullWorld({
        resolver: resolveModuleUrl,
        headless: true,
        generateWeb: true
    });
    assert.equal(boot.totalModules, 39);

    const EventBus = globalThis.EventBus;
    const EngineConfig = globalThis.EngineConfig;
    const HouseholdManager = globalThis.HouseholdManager;
    const PersonhoodManager = globalThis.PersonhoodManager;
    const KinshipManager = globalThis.KinshipManager;
    const FeudManager = globalThis.FeudManager;
    const DynastyManager = globalThis.DynastyManager;
    const VillageManager = globalThis.VillageManager;

    const seededHouseholds = [];
    const houseIds = Array.from(DynastyManager.houses.keys());
    const forestVillages = VillageManager.villages.filter((v) => v.region !== 'dunes');

    tracker.check('Seed 20 noble households with canonical house_* & micro householdId', () => {
        for (let i = 0; i < 20; i++) {
            const vId = forestVillages[i].id;
            const houseId = houseIds[i];
            const lordId = `e2e_lord_${i}`;
            const profile = PersonhoodManager.getProfile(lordId);
            profile.houseId = houseId;
            profile.property.homeVillageId = vId;

            const hhId = HouseholdManager.createHousehold(vId, [lordId]);
            const hh = HouseholdManager.households.get(hhId);
            hh.assets = { food: 500, tools: 5, wealth: 100 };
            profile.householdId = hhId;

            seededHouseholds.push({ hhId, lordId, houseId, vId });
        }
        assert.equal(HouseholdManager.households.size, 20, `Expected 20 households, got ${HouseholdManager.households.size}`);
        for (const s of seededHouseholds) {
            const p = PersonhoodManager.profiles.get(s.lordId);
            assert.ok(String(p.houseId).startsWith('house_'), `Expected canonical house_* on profile.houseId, got ${p.houseId}`);
            assert.equal(p.householdId, s.hhId, `Expected profile.householdId=${s.hhId}, got ${p.householdId}`);
        }
        return 'seeded=20';
    });

    HeadlessBridge.stepDays(1);
    tracker.check('Daily survival tick: 1-member food -5 & wealth +0.5', () => {
        for (const s of seededHouseholds) {
            const hh = HouseholdManager.households.get(s.hhId);
            assert.equal(hh.assets.food, 495, `Expected food=495 for ${s.hhId}, got ${hh.assets.food}`);
            assert.equal(hh.assets.wealth, 100.5, `Expected wealth=100.5 for ${s.hhId}, got ${hh.assets.wealth}`);
        }
        return 'all 20 households food=495 (-5), wealth=100.5 (+0.5)';
    });

    tracker.check('Starvation tick: food clamps to 0 & riskTolerance increases', () => {
        const starvNpcId = 'e2e_starv_npc';
        const p = PersonhoodManager.getProfile(starvNpcId);
        p.property.homeVillageId = forestVillages[0].id;
        const hhId = HouseholdManager.createHousehold(forestVillages[0].id, [starvNpcId]);
        const hh = HouseholdManager.households.get(hhId);
        hh.assets.food = 1;
        p.householdId = hhId;
        const preRisk = hh.riskTolerance;

        HeadlessBridge.stepDays(1);

        assert.equal(hh.assets.food, 0, `Expected starving food to clamp to 0, got ${hh.assets.food}`);
        assert.ok(hh.riskTolerance > preRisk, `Expected riskTolerance (${hh.riskTolerance}) > preRisk (${preRisk})`);
        return `food: 1->0, riskTolerance: ${preRisk}->${hh.riskTolerance.toFixed(2)}`;
    });

    tracker.check('preserveKnowledge(hhId): exact +1.0 farming & +2.0 crafting deltas', () => {
        const elderId = 'e2e_venerable_elder';
        const childId = 'e2e_knowledge_child';
        const elder = PersonhoodManager.getProfile(elderId);
        elder.age = 85;
        elder.lifeStage = 'VENERABLE';
        elder.skills = { farming: 20, crafting: { level: 40 } };

        const child = PersonhoodManager.getProfile(childId);
        child.age = 8;
        child.lifeStage = 'CHILD';

        const readSkillLevel = (prof, skill) => {
            const val = prof.skills?.[skill];
            if (typeof val === 'number') return val;
            if (val && typeof val === 'object' && Number.isFinite(val.level)) return val.level;
            return 0;
        };

        const preFarming = readSkillLevel(child, 'farming');
        const preCrafting = readSkillLevel(child, 'crafting');

        const hhId = HouseholdManager.createHousehold(forestVillages[1].id, [elderId, childId]);
        HouseholdManager.preserveKnowledge(hhId);

        const postFarming = readSkillLevel(child, 'farming');
        const postCrafting = readSkillLevel(child, 'crafting');
        const deltaFarming = postFarming - preFarming;
        const deltaCrafting = postCrafting - preCrafting;

        assert.ok(Math.abs(deltaFarming - 1.0) < 1e-9, `Expected farming delta +1.0, got ${deltaFarming}`);
        assert.ok(Math.abs(deltaCrafting - 2.0) < 1e-9, `Expected crafting delta +2.0, got ${deltaCrafting}`);
        return `deltaFarming=+${deltaFarming.toFixed(2)}, deltaCrafting=+${deltaCrafting.toFixed(2)}`;
    });

    let spouseAId = 'e2e_spouse_a';
    let spouseBId = 'e2e_spouse_b';
    let marriedHhAId = null;

    tracker.check('Marriage merge: absorbed household deleted, assets summed, no duplicate members, house_* preserved', () => {
        const pA = PersonhoodManager.getProfile(spouseAId);
        const pB = PersonhoodManager.getProfile(spouseBId);
        pA.age = 24; pA.lifeStage = 'ADULT'; pA.houseId = 'house_oakheart'; pA.property.homeVillageId = forestVillages[1].id;
        pB.age = 23; pB.lifeStage = 'ADULT'; pB.houseId = 'house_gallows'; pB.property.homeVillageId = forestVillages[1].id;

        const hhAId = HouseholdManager.createHousehold(forestVillages[1].id, [spouseAId]);
        const hhBId = HouseholdManager.createHousehold(forestVillages[1].id, [spouseBId]);
        const hhA = HouseholdManager.households.get(hhAId);
        const hhB = HouseholdManager.households.get(hhBId);
        hhA.assets = { food: 120, tools: 4, wealth: 80 };
        hhB.assets = { food: 80, tools: 6, wealth: 120 };
        pA.householdId = hhAId;
        pB.householdId = hhBId;
        marriedHhAId = hhAId;

        KinshipManager.executeMarriage(spouseAId, spouseBId);

        assert.equal(HouseholdManager.households.has(hhBId), false, `Absorbed household ${hhBId} was not deleted`);
        assert.equal(hhA.assets.food, 200, `Expected summed food=200, got ${hhA.assets.food}`);
        assert.equal(hhA.assets.tools, 10, `Expected summed tools=10, got ${hhA.assets.tools}`);
        assert.equal(hhA.assets.wealth, 200, `Expected summed wealth=200, got ${hhA.assets.wealth}`);
        assert.equal(new Set(hhA.members).size, hhA.members.length, 'Merged household members contain duplicates');
        assert.ok(hhA.members.includes(spouseAId) && hhA.members.includes(spouseBId), 'Merged household missing spouse(s)');
        assert.equal(pA.houseId, 'house_oakheart', `spouseA.houseId clobbered: ${pA.houseId}`);
        assert.equal(pB.houseId, 'house_gallows', `spouseB.houseId clobbered: ${pB.houseId}`);
        assert.equal(pA.householdId, hhAId, `spouseA.householdId expected ${hhAId}, got ${pA.householdId}`);
        assert.equal(pB.householdId, hhAId, `spouseB.householdId expected ${hhAId}, got ${pB.householdId}`);
        return `mergedInto=${hhAId}, members=${hhA.members.length}, food=200, tools=10, wealth=200`;
    });

    tracker.check('Noble procreation: child inherits canonical house_* & micro householdId', () => {
        const pA = PersonhoodManager.profiles.get(spouseAId);
        const rels = KinshipManager.socialGraph.get(spouseAId);
        const preChildrenCount = pA.ancestry?.children?.length || 0;

        const prevBirthChance = EngineConfig.kinship.procreation.birthChance;
        try {
            EngineConfig.kinship.procreation.birthChance = 1.0;
            KinshipManager.evaluateProcreation(pA, rels);
        } finally {
            EngineConfig.kinship.procreation.birthChance = prevBirthChance;
        }

        const children = pA.ancestry?.children || [];
        assert.equal(children.length, preChildrenCount + 1, `Expected 1 newborn child, got ${children.length - preChildrenCount}`);
        const childId = children[children.length - 1];
        const childProfile = PersonhoodManager.profiles.get(childId);
        assert.ok(childProfile, `Newborn profile ${childId} missing`);
        assert.equal(childProfile.houseId, 'house_oakheart', `Expected child.houseId='house_oakheart', got ${childProfile.houseId}`);
        assert.equal(childProfile.householdId, marriedHhAId, `Expected child.householdId='${marriedHhAId}', got ${childProfile.householdId}`);
        return `child=${childId}, houseId=${childProfile.houseId}, householdId=${childProfile.householdId}`;
    });

    tracker.check('FeudManager harm + Weregild (harmSev=25, reject 50, accept 250, grudge deleted)', () => {
        const victimId = 'e2e_harm_victim';
        const offenderId = 'e2e_harm_offender';
        const victim = PersonhoodManager.getProfile(victimId);
        const offender = PersonhoodManager.getProfile(offenderId);
        victim.houseId = 'house_mire';
        victim.traits.cynicism = 0.2;
        offender.houseId = 'house_blackwood';

        EventBus.emit('ENTITY_DAMAGED', { victimId, attackerId: offenderId, damage: 25 });

        const harmSev = FeudManager.grudges.get(victimId)?.get(offenderId)?.severity;
        assert.equal(harmSev, 25, `Expected harmSev===25, got ${harmSev}`);
        assert.equal(FeudManager.offerWeregild(offenderId, victimId, 50), false, 'Expected Weregild 50 to be rejected');
        assert.equal(FeudManager.offerWeregild(offenderId, victimId, 250), true, 'Expected Weregild 250 to be accepted');
        assert.equal(FeudManager.grudges.get(victimId)?.has(offenderId), false, 'Expected grudge to be deleted after full Weregild');
        return `harmSev=${harmSev}, rejected=50, accepted=250, deleted=true`;
    });

    tracker.check('FeudManager.challengeToDuel: decline records COWARDICE 30; accept sets ACCEPTED', () => {
        const challengerId = 'e2e_duel_challenger';
        const cowardId = 'e2e_duel_coward';
        const braveId = 'e2e_duel_brave';

        const ch = PersonhoodManager.getProfile(challengerId);
        ch.houseId = 'house_hollow';
        const cw = PersonhoodManager.getProfile(cowardId);
        cw.houseId = 'house_ashen';
        cw.traits.riskTolerance = 0.1;
        cw.traits.ambition = 0.2;
        const br = PersonhoodManager.getProfile(braveId);
        br.houseId = 'house_crow';
        br.traits.riskTolerance = 0.8;
        br.traits.ambition = 0.8;

        FeudManager.challengeToDuel(challengerId, cowardId, 'FIRST_BLOOD');
        const cowardGrudge = FeudManager.grudges.get(challengerId)?.get(cowardId);
        assert.ok(cowardGrudge, 'Expected COWARDICE grudge against declining target');
        assert.equal(cowardGrudge.type, 'COWARDICE', `Expected grudge.type='COWARDICE', got ${cowardGrudge.type}`);
        assert.equal(cowardGrudge.severity, 30, `Expected COWARDICE severity=30, got ${cowardGrudge.severity}`);

        const preDuels = new Set(FeudManager.activeDuels.keys());
        FeudManager.challengeToDuel(challengerId, braveId, 'FIRST_BLOOD');
        const newDuels = Array.from(FeudManager.activeDuels.entries()).filter(([id]) => !preDuels.has(id));
        assert.equal(newDuels.length, 1, `Expected 1 active accepted duel, got ${newDuels.length}`);
        assert.equal(newDuels[0][1].status, 'ACCEPTED', `Expected duel.status==='ACCEPTED', got ${newDuels[0][1].status}`);
        return `decline=COWARDICE(30), accept=${newDuels[0][1].status}`;
    });

    tracker.check('FeudManager murder escalation: canonical house feud (+1), victim grudges cleared, heir inherits sev=70', () => {
        const victimHouse = 'house_widow';
        const offenderHouse = 'house_thorn';
        const victimId = 'e2e_murder_victim';
        const heirId = 'e2e_murder_heir';
        const offenderId = 'e2e_murder_offender';

        const vProf = PersonhoodManager.getProfile(victimId);
        const hProf = PersonhoodManager.getProfile(heirId);
        const oProf = PersonhoodManager.getProfile(offenderId);
        vProf.houseId = victimHouse;
        hProf.houseId = victimHouse;
        oProf.houseId = offenderHouse;

        const vHhId = HouseholdManager.createHousehold(forestVillages[2].id, [victimId, heirId]);
        const oHhId = HouseholdManager.createHousehold(forestVillages[3].id, [offenderId]);
        vProf.householdId = vHhId;
        hProf.householdId = vHhId;
        oProf.householdId = oHhId;

        KinshipManager.addRelation(victimId, heirId, 'CHILD', 100);

        const preFeudsLen = DynastyManager.feuds.length;
        EventBus.emit('ENTITY_DIED', { id: victimId, lastAttacker: { id: offenderId } });

        assert.equal(FeudManager.isHouseFeudActive(victimHouse, offenderHouse), true, 'Expected FeudManager.isHouseFeudActive === true');
        assert.equal(DynastyManager.feuds.length, preFeudsLen + 1, `Expected DynastyManager.feuds to increment by 1 (was ${preFeudsLen}, now ${DynastyManager.feuds.length})`);

        const newFeud = DynastyManager.feuds[DynastyManager.feuds.length - 1];
        assert.ok(
            String(newFeud.houseA).startsWith('house_') && String(newFeud.houseB).startsWith('house_'),
            `Expected canonical house_* IDs in DynastyManager.feuds, got ${newFeud.houseA} vs ${newFeud.houseB}`
        );
        assert.ok(
            !String(newFeud.houseA).startsWith('household_') && !String(newFeud.houseB).startsWith('household_'),
            `Found forbidden household_* entry in DynastyManager.feuds: ${JSON.stringify(newFeud)}`
        );

        assert.equal(FeudManager.grudges.has(victimId), false, 'Expected victim outgoing grudges to be deleted');

        const inherited = FeudManager.grudges.get(heirId)?.get(offenderId);
        assert.ok(inherited, `Expected heir ${heirId} to inherit grudge against ${offenderId}`);
        assert.equal(inherited.isInherited, true, `Expected inherited.isInherited === true, got ${inherited.isInherited}`);
        assert.equal(inherited.severity, 70, `Expected inherited.severity === 70, got ${inherited.severity}`);

        return `feud=${newFeud.houseA}<->${newFeud.houseB}, feudsTotal=${DynastyManager.feuds.length}, heirSev=${inherited.severity}`;
    });

    tracker.check('Zero uncaught EventBus exceptions & zero unexpected console errors/warnings', () => {
        assert.equal(guard.eventBusExceptions.length, 0, `EventBus exceptions: ${guard.eventBusExceptions.join(' | ')}`);
        assert.equal(guard.unexpectedErrors.length, 0, `Unexpected console.error: ${guard.unexpectedErrors.join(' | ')}`);
        assert.equal(guard.unexpectedWarnings.length, 0, `Unexpected console.warn: ${guard.unexpectedWarnings.join(' | ')}`);
        return `ignoredAlerts=${guard.ignoredAlerts.length}`;
    });

    return {
        suite: tracker.name,
        elapsedMs: tracker.elapsedMs(),
        checks: tracker.checks,
        metrics: { ignoredAlertsCount: guard.ignoredAlerts.length },
        warnings: guard.unexpectedWarnings,
        errors: guard.unexpectedErrors
    };
}


function spawnWorkerSuite(suiteArg, extraArgs = []) {
    return new Promise((resolve) => {
        const child = spawn(
            process.execPath,
            [__filename, `--worker=${suiteArg}`, ...extraArgs],
            { cwd: ROOT_DIR, stdio: ['ignore', 'pipe', 'pipe'] }
        );

        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
        child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });

        child.on('close', (code) => {
            const lines = stdout.split(/\r?\n/);
            const resultLine = lines.find((l) => l.startsWith(RESULT_PREFIX));
            let parsed = null;
            if (resultLine) {
                try {
                    parsed = JSON.parse(resultLine.slice(RESULT_PREFIX.length));
                } catch {
                    parsed = null;
                }
            }
            resolve({ code, parsed, stdout, stderr });
        });
    });
}

function printSummaryTable(results, totalElapsedMs) {
    console.log('\n================================================================================');
    console.log('                 DARK FOREST ENGINE — HEADLESS TEST SUMMARY                     ');
    console.log('================================================================================');
    const colSuite = 32;
    const colStatus = 8;
    const colChecks = 10;
    const colTime = 10;
    console.log(
        'Suite'.padEnd(colSuite) +
        'Status'.padEnd(colStatus) +
        'Checks'.padEnd(colChecks) +
        'Time'.padEnd(colTime) +
        'Notes'
    );
    console.log('-'.repeat(80));

    let totalPassed = 0;
    let totalChecks = 0;
    let allPassed = true;

    for (const r of results) {
        const passed = r.checks.filter((c) => c.pass).length;
        const count = r.checks.length;
        const ok = passed === count && r.code === 0 && r.errors.length === 0 && r.warnings.length === 0;
        if (!ok) allPassed = false;
        totalPassed += passed;
        totalChecks += count;

        const notes = ok
            ? `ignoredAlerts=${r.metrics?.ignoredAlertsCount ?? 0}`
            : `failed=${count - passed}, err=${r.errors.length}, warn=${r.warnings.length}`;

        console.log(
            r.suite.padEnd(colSuite) +
            (ok ? 'PASS' : 'FAIL').padEnd(colStatus) +
            `${passed}/${count}`.padEnd(colChecks) +
            `${r.elapsedMs}ms`.padEnd(colTime) +
            notes
        );
    }

    console.log('-'.repeat(80));
    console.log(`TOTAL: ${totalPassed}/${totalChecks} checks passed across ${results.length} isolated suites in ${totalElapsedMs}ms`);
    console.log('================================================================================');

    for (const r of results) {
        console.log(`\n[${r.suite}] (${r.elapsedMs}ms)`);
        for (const c of r.checks) {
            console.log(`  ${c.pass ? 'PASS' : 'FAIL'}  ${c.label} :: ${c.detail}`);
            if (!c.pass && c.stack) {
                console.log(`        ${c.stack.split('\n').slice(0, 4).join('\n        ')}`);
            }
        }
        if (r.errors.length > 0) {
            console.log(`  [UNEXPECTED ERRORS] ${r.errors.join(' | ')}`);
        }
        if (r.warnings.length > 0) {
            console.log(`  [UNEXPECTED WARNINGS] ${r.warnings.join(' | ')}`);
        }
        if (r.metrics?.soakYears) {
            const m = r.metrics;
            console.log(`  [SOAK ${m.soakYears}Y TELEMETRY] soakTime=${m.soakElapsedMs}ms | ForestPop=${m.forestPop.toLocaleString()} | ForestFood=${m.forestFood.toLocaleString()} | DunePop=${m.dunePop.toLocaleString()} | DuneFood=${m.duneFood.toLocaleString()}`);
            console.log(`  [DUNE DRIFT METRICS] ${JSON.stringify(m.duneDriftMetrics)}`);
            console.log(`  [DYNASTY LINEAGES]   ${JSON.stringify(m.dynastySummary)}`);
        }
    }

    return allPassed;
}


async function main() {
    const { soakYears, worker } = parseCliArgs(process.argv.slice(2));

    if (worker) {
        let result;
        if (worker === 'campaign-house') {
            result = await runCampaignSuite('HOUSE');
        } else if (worker === 'campaign-order') {
            result = await runCampaignSuite('ORDER');
        } else if (worker === 'full-world') {
            result = await runFullWorldSuite(soakYears);
        } else if (worker === 'kinship-e2e') {
            result = await runKinshipFeudsE2ESuite();
        } else {
            throw new Error(`Unknown worker suite: ${worker}`);
        }

        const allOk = result.checks.every((c) => c.pass) && result.errors.length === 0 && result.warnings.length === 0;
        console.log(RESULT_PREFIX + JSON.stringify(result));
        process.exit(allOk ? 0 : 1);
        return;
    }

    const totalStart = performance.now();
    const specs = [
        { name: 'campaign-house', args: [] },
        { name: 'campaign-order', args: [] },
        { name: 'full-world', args: [`--soak-years=${soakYears}`] },
        { name: 'kinship-e2e', args: [] }
    ];

    const results = await Promise.all(specs.map(async (spec) => {
        const res = await spawnWorkerSuite(spec.name, spec.args);
        if (!res.parsed) {
            return {
                suite: spec.name,
                code: res.code ?? 1,
                elapsedMs: 0,
                checks: [{
                    label: 'Subprocess execution',
                    pass: false,
                    detail: `Worker exited with code ${res.code}; stderr=${res.stderr.trim() || '(none)'}`
                }],
                metrics: {},
                warnings: [],
                errors: [res.stderr.trim() || `Exit code ${res.code}`]
            };
        }
        return { ...res.parsed, code: res.code ?? 1 };
    }));

    const totalElapsedMs = Math.round(performance.now() - totalStart);
    const allPassed = printSummaryTable(results, totalElapsedMs);
    process.exit(allPassed ? 0 : 1);
}

main().catch((err) => {
    console.error('[HEADLESS TEST FATAL]', err);
    process.exit(1);
});

