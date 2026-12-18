/**
 * File: src/core/headless_bridge.js
 * Unified Clock & Boot Bridge connecting:
 *  - Island A: CommanderEngine + CivilizationState / ScalarFlux (F1-F5)
 *  - Island B: Living World modules (via opt-in dynamic loader)
 *
 * Static import order guarantees EventBus exists before civilization.js binds ScalarFlux.
 */
import CommanderEngine from './commander_engine.js';
import { CivilizationState, ScalarFlux, ForceCatalog } from './civilization.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

// Re-bind ScalarFlux idempotently in case EventBus was replaced after initial import
ScalarFlux?.init?.();

let _lastBridgedDay = null;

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
 * Advance simulation by N days across CommanderEngine, ScalarFlux (F1-F5), and Living World.
 */
export function stepDays(days = 1) {
    const count = Math.max(1, parseInt(days, 10) || 1);
    let lastStatus = null;
    for (let i = 0; i < count; i++) {
        lastStatus = CommanderEngine.advanceDays(1);
        emitUnifiedDayHeartbeats(rootScope.EngineParams?.worldDay);
    }
    return lastStatus;
}

/**
 * Reset internal day-guard state (useful between independent headless test runs).
 */
export function resetBridgeClock() {
    _lastBridgedDay = null;
}

/**
 * Optionally load an array of relative module paths (from repo root) in order
 * and report per-module status without halting on missing/browser-only modules.
 */
export async function loadLivingWorldModules(modulePaths = [], resolver = (p) => p) {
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

export const HeadlessBridge = {
    CommanderEngine,
    CivilizationState,
    ScalarFlux,
    ForceCatalog,
    emitUnifiedDayHeartbeats,
    stepDays,
    resetBridgeClock,
    loadLivingWorldModules
};

rootScope.HeadlessBridge = HeadlessBridge;
export default HeadlessBridge;
