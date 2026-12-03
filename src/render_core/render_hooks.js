// ============================================================================
// Dark Forest Engine - Isolated Living Renderer: RenderHooks Plugin System
// File: src/render_core/render_hooks.js
// ============================================================================

const VALID_PHASES = ['pre-terrain', 'post-terrain', 'post-entities', 'post-render'];

export function createRenderHooks() {
    const registry = {
        'pre-terrain': [],
        'post-terrain': [],
        'post-entities': [],
        'post-render': []
    };

    const enabledBuiltIns = {
        vignette: true,
        scanlineOverlay: false
    };

    return {
        addHook(phase, idOrFn, maybeFn) {
            if (!registry[phase]) throw new Error(`Unknown render hook phase: ${phase}`);
            const id = typeof idOrFn === 'string' ? idOrFn : `hook_${registry[phase].length + 1}`;
            const fn = typeof idOrFn === 'function' ? idOrFn : maybeFn;
            if (typeof fn !== 'function') throw new Error('Render hook callback must be a function.');
            registry[phase] = registry[phase].filter(h => h.id !== id);
            registry[phase].push({ id, fn });
            return id;
        },

        removeHook(phase, id) {
            if (!registry[phase]) return false;
            const before = registry[phase].length;
            registry[phase] = registry[phase].filter(h => h.id !== id);
            return registry[phase].length !== before;
        },

        clearPhase(phase) {
            if (registry[phase]) registry[phase] = [];
        },

        listHooks() {
            const out = {};
            for (const p of VALID_PHASES) out[p] = registry[p].map(h => h.id);
            return out;
        },

        setBuiltIn(name, isEnabled) {
            if (Object.prototype.hasOwnProperty.call(enabledBuiltIns, name)) {
                enabledBuiltIns[name] = Boolean(isEnabled);
            }
        },

        run(phase, ctx, frame = {}) {
            if (!ctx || !registry[phase]) return;
            for (const entry of registry[phase]) {
                try {
                    entry.fn(ctx, frame);
                } catch (err) {
                    console.error(`[RenderHooks:${phase}:${entry.id}]`, err);
                }
            }
            if (phase === 'post-render') {
                const w = frame.width || ctx.canvas?.width || 320;
                const h = frame.height || ctx.canvas?.height || 240;
                if (enabledBuiltIns.vignette && typeof ctx.createRadialGradient === 'function') {
                    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
                    grad.addColorStop(0, 'rgba(0,0,0,0)');
                    grad.addColorStop(1, 'rgba(4,6,10,0.38)');
                    ctx.fillStyle = grad;
                    ctx.fillRect(0, 0, w, h);
                }
                if (enabledBuiltIns.scanlineOverlay) {
                    ctx.fillStyle = 'rgba(0,0,0,0.16)';
                    for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
                }
            }
        }
    };
}

export const RenderHooks = createRenderHooks();
export default RenderHooks;
