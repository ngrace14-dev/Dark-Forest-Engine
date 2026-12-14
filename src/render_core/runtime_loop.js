// ============================================================================
// Dark Forest Engine - Unified Game Loop & Throttled HUD Diff Cache
// File: src/render_core/runtime_loop.js
// ============================================================================

export function createHudDiffCache() {
    const cache = new Map();

    return {
        setText(elOrId, text) {
            const str = String(text ?? '');
            const key = typeof elOrId === 'string' ? `txt:${elOrId}` : elOrId;
            if (!key) return false;
            if (cache.get(key) === str) return false;
            const el = typeof elOrId === 'string'
                ? (typeof document !== 'undefined' ? document.getElementById(elOrId) : null)
                : elOrId;
            if (!el) return false;
            el.textContent = str;
            cache.set(key, str);
            return true;
        },

        setStyle(elOrId, prop, value) {
            const valStr = String(value ?? '');
            const key = typeof elOrId === 'string' ? `sty:${elOrId}:${prop}` : `${prop}`;
            if (typeof elOrId !== 'string') {
                if (!elOrId?.style) return false;
                if (elOrId.style[prop] === valStr) return false;
                elOrId.style[prop] = valStr;
                return true;
            }
            if (cache.get(key) === valStr) return false;
            const el = typeof document !== 'undefined' ? document.getElementById(elOrId) : null;
            if (!el) return false;
            el.style[prop] = valStr;
            cache.set(key, valStr);
            return true;
        },

        setHtml(elOrId, html) {
            const str = String(html ?? '');
            const key = typeof elOrId === 'string' ? `html:${elOrId}` : elOrId;
            if (!key) return false;
            if (cache.get(key) === str) return false;
            const el = typeof elOrId === 'string'
                ? (typeof document !== 'undefined' ? document.getElementById(elOrId) : null)
                : elOrId;
            if (!el) return false;
            el.innerHTML = str;
            cache.set(key, str);
            return true;
        },

        setClassToggle(elOrId, cls, force) {
            const flag = Boolean(force);
            const key = typeof elOrId === 'string' ? `cls:${elOrId}:${cls}` : null;
            if (key && cache.get(key) === flag) return false;
            const el = typeof elOrId === 'string'
                ? (typeof document !== 'undefined' ? document.getElementById(elOrId) : null)
                : elOrId;
            if (!el) return false;
            el.classList.toggle(cls, flag);
            if (key) cache.set(key, flag);
            return true;
        },

        clear() {
            cache.clear();
        }
    };
}

export function createGameLoop({
    onUpdate = null,
    onRender = null,
    onHudSync = null,
    hudHz = 12,
    maxDt = 0.05,
    minDt = 0.0005
} = {}) {
    let running = false;
    let paused = false;
    let rafId = null;
    let prevTime = 0;
    let hudAccum = 0;
    const hudInterval = hudHz > 0 ? (1 / hudHz) : 0;

    const raf = (cb) => {
        if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(cb);
        return setTimeout(() => cb(Date.now()), 16);
    };
    const cancelRaf = (id) => {
        if (id == null) return;
        if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id);
        else clearTimeout(id);
    };

    const stepFrame = (now) => {
        const rawDt = prevTime > 0 ? (now - prevTime) / 1000 : 0.016;
        prevTime = now;
        const dt = Math.min(maxDt, Math.max(minDt, rawDt));

        if (!paused && typeof onUpdate === 'function') {
            onUpdate(dt, now * 0.001);
        }
        if (typeof onRender === 'function') {
            onRender(now * 0.001, dt);
        }
        if (typeof onHudSync === 'function') {
            hudAccum += Math.min(0.25, Math.max(minDt, rawDt));
            if (hudInterval === 0 || hudAccum >= hudInterval) {
                hudAccum = hudInterval > 0 ? (hudAccum % hudInterval) : 0;
                onHudSync(dt, now * 0.001);
            }
        }
    };

    const tick = (now) => {
        if (!running) return;
        stepFrame(now);
        if (running) rafId = raf(tick);
    };

    return {
        start(nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now())) {
            if (running) return this;
            running = true;
            prevTime = nowMs;
            hudAccum = hudInterval; // Force immediate first HUD sync
            rafId = raf(tick);
            return this;
        },
        stop() {
            running = false;
            cancelRaf(rafId);
            rafId = null;
            return this;
        },
        setPaused(flag) {
            paused = Boolean(flag);
            return this;
        },
        isRunning() { return running; },
        isPaused() { return paused; },
        stepOnce: stepFrame,
        forceHudSync() {
            if (typeof onHudSync === 'function') onHudSync(0, prevTime * 0.001);
        }
    };
}

export const RuntimeLoop = { createGameLoop, createHudDiffCache };
export default RuntimeLoop;
