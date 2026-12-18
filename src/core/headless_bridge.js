/**
 * File: src/core/headless_bridge.js
 * Unified Clock & Boot Bridge connecting:
 *  - Island A: CommanderEngine + CivilizationState / ScalarFlux (F1-F5)
 *  - Island B: Living World (37 verified companion modules -> 39 total with commander_engine & civilization)
 *
 * Static import order guarantees EventBus exists before civilization.js binds ScalarFlux.
 */
import CommanderEngine from './commander_engine.js';
import { CivilizationState, ScalarFlux, ForceCatalog } from './civilization.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

/**
 * Verified living-world module roster in load order (excludes commander_engine.js and civilization.js,
 * which are already statically imported above).
 */
export const LIVING_WORLD_MODULES = [
    'src/core/state.js',
    'src/core/config.js',
    'src/systems/household.js',
    'src/systems/feuds.js',
    'src/systems/agriculture.js',
    'src/systems/dune_drift.js',
    'src/systems/calibration.js',
    'src/epoch_manager.js',
    'src/systems/world.js',
    'src/systems/forces.js',
    'src/systems/urban_planning.js',
    'src/systems/roads.js',
    'src/systems/tree.js',
    'src/systems/archives.js',
    'src/systems/personhood/TraitSystem.js',
    'src/systems/personhood.js',
    'src/systems/kinship.js',
    'src/systems/villages.js',
    'src/systems/village_demographics.js',
    'src/systems/village_institutions.js',
    'src/systems/village_economy.js',
    'src/systems/trait_evolution.js',
    'src/systems/institutional_continuity.js',
    'src/systems/dynasty.js',
    'src/systems/dynastic_continuity.js',
    'src/systems/legacy.js',
    'src/systems/chronicle.js',
    'src/systems/folklore.js',
    'src/systems/investigation.js',
    'src/systems/intel.js',
    'src/systems/total_war.js',
    'src/systems/demographic_directorate.js',
    'src/systems/civilizational_vitality_bureau.js',
    'src/systems/legend_generation_observatory.js',
    'src/systems/significance_economy.js',
    'src/systems/political_observatory.js',
    'src/systems/DemographicDirectorate.js'
];

// Re-bind ScalarFlux idempotently in case EventBus was replaced after initial import
ScalarFlux?.init?.();

let _lastBridgedDay = null;
let _emissaryResolveSeq = 0;

/**
 * Emit one verified day of Island A (HEARTBEAT_TICK) + Island B (Living World) heartbeats.
 * Idempotent per worldDay so duplicate callers cannot double-tick a single day.
 */
export function emitUnifiedDayHeartbeats(day) {
    const d = Number(day);
    if (!Number.isFinite(d)) return false;
    if (_lastBridgedDay === d) return false;
    _lastBridgedDay = d;

    const bus = rootScope.EventBus;
    if (!bus?.emit) return false;

    const ev = { day: d };
    bus.emit('HEARTBEAT_TICK', ev);

    // Living World cadence (matches calibrated 50-year baseline)
    bus.emit('HEARTBEAT_T1', ev);
    for (let h = 0; h < 4; h++) bus.emit('HEARTBEAT_T6H', { day: d, slot: h });
    bus.emit('HEARTBEAT_T12H', ev);
    bus.emit('HEARTBEAT_T24H', ev);
    bus.emit('HEARTBEAT_T30S', ev);

    if (d > 0 && d % 7 === 0) bus.emit('HEARTBEAT_T7D', ev);
    if (d > 0 && d % 14 === 0) {
        bus.emit('SHIFT_START', ev);
        bus.emit('SHIFT_COMPLETE', ev);
    }
    if (d > 0 && d % 30 === 0) bus.emit('HEARTBEAT_T30D', ev);
    if (d > 0 && d % 365 === 0) bus.emit('HEARTBEAT_T365D', ev);

    return true;
}

/**
 * Headless-only stale emissary resolver so petitions do not deadlock long automated runs.
 * Alternates REJECT / ACCEPT deterministically after maxAgeDays (default: 1 Shift = 14 days).
 */
export function autoResolveStaleEmissary(day, maxAgeDays = 14) {
    const rev = rootScope.RealityEditorVault;
    const cm = rootScope.CampaignManager;
    const pet = rev?.activeEmissaryPetition;
    if (!pet || typeof rev?.resolveEmissaryPetition !== 'function' || !cm?.state?.house) return null;

    const age = Number(day) - Number(pet.day ?? day);
    if (age < maxAgeDays) return null;

    const decision = (_emissaryResolveSeq++ % 2 === 0) ? 'REJECT' : 'ACCEPT';
    return rev.resolveEmissaryPetition(decision);
}

/**
 * Advance simulation by N days across CommanderEngine, ScalarFlux (F1-F5), and Living World.
 */
export function stepDays(days = 1, opts = {}) {
    const count = Math.max(1, parseInt(days, 10) || 1);
    const shouldAutoResolve = opts.autoResolveEmissary ?? (rootScope.isHeadless === true);
    const maxEmissaryAge = opts.maxEmissaryAgeDays ?? 14;
    let lastStatus = null;

    for (let i = 0; i < count; i++) {
        lastStatus = CommanderEngine.advanceDays(1);
        const d = rootScope.EngineParams?.worldDay;
        emitUnifiedDayHeartbeats(d);
        if (shouldAutoResolve) autoResolveStaleEmissary(d, maxEmissaryAge);
    }
    return lastStatus;
}

/**
 * Reset internal day-guard and emissary alternation state (for isolated test runs).
 */
export function resetBridgeClock() {
    _lastBridgedDay = null;
    _emissaryResolveSeq = 0;
}

/**
 * Load an array of relative module paths in order and report per-module status.
 */
export async function loadLivingWorldModules(modulePaths = LIVING_WORLD_MODULES, resolver = (p) => p) {
    const loaded = [];
    const failed = [];
    for (const rel of modulePaths) {
        try {
            await import(resolver(rel));
            loaded.push(rel);
        } catch (err) {
            failed.push({ rel, error: err?.message || String(err) });
        }
    }
    return { loaded, failed };
}

/**
 * Boot the full 39-module runtime (CommanderEngine + CivilizationState/F1-F5 + 37 Living World modules).
 * Safe to call in Node (pass a file URL resolver) or browser.
 */
export async function bootFullWorld({
    resolver = (p) => p,
    modulePaths = LIVING_WORLD_MODULES,
    headless = (typeof document === 'undefined'),
    generateWeb = true
} = {}) {
    if (typeof globalThis.window === 'undefined') {
        globalThis.window = globalThis;
    }
    if (headless) rootScope.isHeadless = true;

    const preBus = rootScope.EventBus;
    const { loaded, failed } = await loadLivingWorldModules(modulePaths, resolver);
    const busChanged = Boolean(preBus && rootScope.EventBus && preBus !== rootScope.EventBus);

    // Ensure ScalarFlux stays bound even if a loaded module replaced EventBus
    ScalarFlux?.init?.();

    // Idempotent manual inits for modules without ENGINE_READY auto-init
    const inits = {};
    for (const [key, obj] of [
        ['PersonhoodManager', rootScope.PersonhoodManager],
        ['VillageDemographics', rootScope.VillageDemographics],
        ['VillageInstitutions', rootScope.VillageInstitutions],
        ['VillageEconomy', rootScope.VillageEconomy]
    ]) {
        if (typeof obj?.init === 'function') {
            try {
                obj.init();
                inits[key] = 'OK';
            } catch (err) {
                inits[key] = 'ERR:' + (err?.message || String(err));
            }
        }
    }

    rootScope.EventBus?.emit?.('ENGINE_READY', { headless });

    // Instantiate DemographicDirectorate orchestrator if exported but not yet active
    if (!rootScope.DDOrchestrator) {
        try {
            const ddMod = await import(resolver('src/systems/DemographicDirectorate.js'));
            if (typeof ddMod.DemographicDirectorate === 'function') {
                rootScope.DDOrchestrator = new ddMod.DemographicDirectorate(rootScope.VillageManager);
            }
        } catch (err) {
            inits.DemographicDirectorate = 'ERR:' + (err?.message || String(err));
        }
    }

    if (generateWeb && rootScope.VillageManager?.generateWeb && (!rootScope.VillageManager.villages || rootScope.VillageManager.villages.length === 0)) {
        try {
            rootScope.VillageManager.generateWeb();
            inits.generateWeb = 'OK:' + (rootScope.VillageManager.villages?.length || 0);
        } catch (err) {
            inits.generateWeb = 'ERR:' + (err?.message || String(err));
        }
    }

    return {
        totalModules: loaded.length + 2,
        companionLoaded: loaded.length,
        companionFailed: failed,
        busChanged,
        boundBusMatch: ScalarFlux?._heartbeatBoundBus === rootScope.EventBus,
        inits
    };
}

export const HeadlessBridge = {
    LIVING_WORLD_MODULES,
    CommanderEngine,
    CivilizationState,
    ScalarFlux,
    ForceCatalog,
    emitUnifiedDayHeartbeats,
    autoResolveStaleEmissary,
    stepDays,
    resetBridgeClock,
    loadLivingWorldModules,
    bootFullWorld
};

rootScope.HeadlessBridge = HeadlessBridge;
export default HeadlessBridge;
