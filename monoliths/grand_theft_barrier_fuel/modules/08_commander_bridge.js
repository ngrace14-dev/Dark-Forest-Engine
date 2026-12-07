// ============================================================================
// COMMANDER ENGINE BRIDGE HOOKS (DFE-COMMANDER-BRIDGE-1.0)
// ============================================================================
(() => {
    if (typeof CommanderBridge === 'undefined') return;
    CommanderBridge.autoAttach?.();

    const wrap = (fnName, eventName, summaryFn) => {
        const orig = globalThis[fnName];
        if (typeof orig !== 'function') return;
        globalThis[fnName] = function (...args) {
            const res = orig.apply(this, args);
            CommanderBridge.syncFromGame(game);
            CommanderBridge.emitEvent(eventName, { summary: summaryFn(...args), day: game.day, heat: game.p.heat, fuelCrates: game.p.fuelCrates });
            return res;
        };
    };

    wrap('commitCrime', 'GTBF_CRIME', (h, r) => `${r} (+${h} Heat)`);
    wrap('trigger14DayShift', 'GTBF_SHIFT_14D', () => `14-Day Shift resolved (Year ${game.perceivedYear} AF)`);
    wrap('triggerFractalCascade', 'GTBF_FRACTAL_CASCADE', (gx, gy) => `Cascade erupted at (${gx},${gy})`);
    wrap('carveFleshRune', 'GTBF_FLESH_RUNE', (idx) => `Carved body site #${idx}`);
    wrap('runSunsetScribeAudit', 'GTBF_SUNSET_AUDIT', () => `19:00 Sunset Audit complete`);
})();
