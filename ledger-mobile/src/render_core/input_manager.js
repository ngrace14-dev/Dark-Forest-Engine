// ============================================================================
// Dark Forest Engine - Unified Input Manager (Keyboard, Pointer, Touch)
// File: src/render_core/input_manager.js
// ============================================================================

export function createInputManager(opts = {}) {
    const keys = opts.keysTarget || {};
    const pressed = opts.pressedTarget || {};
    const actions = new Map();
    const listeners = [];
    const pointer = { dragging: false, lastX: 0, lastY: 0 };
    let firstFired = false;

    const triggerFirst = () => {
        if (!firstFired) {
            firstFired = true;
            if (typeof opts.onFirstInput === 'function') opts.onFirstInput();
        }
    };
    const isBlocked = () => (typeof opts.isBlocked === 'function' ? Boolean(opts.isBlocked()) : false);
    const setKeyState = (code, isDown) => {
        if (isDown && !keys[code]) pressed[code] = true;
        keys[code] = isDown;
        if (isDown) triggerFirst();
    };
    const listen = (target, type, fn, options) => {
        if (!target || typeof target.addEventListener !== 'function') return;
        target.addEventListener(type, fn, options);
        listeners.push({ target, type, fn, options });
    };
    const prevent = new Set(opts.preventDefaultCodes || ['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    const manager = {
        keys, pressed, pointer,
        bindAction(codeOrCodes, handler, { allowWhenBlocked = false } = {}) {
            const list = Array.isArray(codeOrCodes) ? codeOrCodes : [codeOrCodes];
            for (const c of list) actions.set(c, { handler, allowWhenBlocked });
            return manager;
        },
        unbindAction(code) { actions.delete(code); },
        isDown(code) { return Boolean(keys[code]); },
        anyDown(codes) {
            for (let i = 0; i < codes.length; i++) if (keys[codes[i]]) return true;
            return false;
        },
        consumePress(code) {
            if (!pressed[code]) return false;
            pressed[code] = false;
            return true;
        },
        clearPressed() { for (const k of Object.keys(pressed)) pressed[k] = false; },
        getMoveVector(b = {}) {
            const x = (manager.anyDown(b.right || ['KeyD', 'ArrowRight']) ? 1 : 0) - (manager.anyDown(b.left || ['KeyA', 'ArrowLeft']) ? 1 : 0);
            const y = (manager.anyDown(b.down || ['KeyS', 'ArrowDown']) ? 1 : 0) - (manager.anyDown(b.up || ['KeyW', 'ArrowUp']) ? 1 : 0);
            const mag = Math.hypot(x, y);
            return mag > 0 ? { x: x / mag, y: y / mag, rawX: x, rawY: y, mag } : { x: 0, y: 0, rawX: 0, rawY: 0, mag: 0 };
        },
        setKey(code, isDown) { setKeyState(code, Boolean(isDown)); }
    };
    manager._internal = { actions, listeners, pointer, triggerFirst, isBlocked, setKeyState, listen, prevent, opts };

    manager.attachWindowListeners = function attachWindowListeners(win = (typeof window !== 'undefined' ? window : null), doc = (typeof document !== 'undefined' ? document : null)) {
        if (!win) return manager;
        listen(win, 'keydown', (e) => {
            if (prevent.has(e.code)) e.preventDefault();
            const wasDown = Boolean(keys[e.code]);
            setKeyState(e.code, true);
            if (!wasDown) {
                const act = actions.get(e.code);
                if (act && (act.allowWhenBlocked || !isBlocked())) act.handler(e);
            }
        });
        listen(win, 'keyup', (e) => setKeyState(e.code, false));
        listen(win, 'blur', () => {
            for (const k of Object.keys(keys)) keys[k] = false;
            manager.clearPressed();
            pointer.dragging = false;
        });
        if (doc && typeof doc.querySelectorAll === 'function') {
            doc.querySelectorAll('[data-key]').forEach((btn) => {
                const code = btn.getAttribute('data-key');
                if (!code) return;
                listen(btn, 'touchstart', (e) => { e.preventDefault(); setKeyState(code, true); }, { passive: false });
                listen(btn, 'touchend', (e) => { e.preventDefault(); setKeyState(code, false); }, { passive: false });
                listen(btn, 'mousedown', () => setKeyState(code, true));
                listen(btn, 'mouseup', () => setKeyState(code, false));
            });
            doc.querySelectorAll('[data-hold]').forEach((btn) => {
                const code = btn.getAttribute('data-hold');
                if (!code) return;
                listen(btn, 'touchstart', (e) => { e.preventDefault(); setKeyState(code, true); }, { passive: false });
                listen(btn, 'touchend', () => setKeyState(code, false));
            });
            doc.querySelectorAll('[data-tap]').forEach((btn) => {
                const code = btn.getAttribute('data-tap');
                if (!code) return;
                listen(btn, 'touchstart', (e) => {
                    e.preventDefault();
                    triggerFirst();
                    const mapped = typeof opts.mapTapCode === 'function' ? opts.mapTapCode(code) : code;
                    pressed[mapped] = true;
                    const act = actions.get(mapped);
                    if (act && (act.allowWhenBlocked || !isBlocked())) act.handler(e);
                }, { passive: false });
            });
        }
        if (opts.pointerTarget) {
            listen(opts.pointerTarget, 'mousedown', (e) => {
                if (isBlocked()) return;
                triggerFirst();
                if (typeof opts.onPointerDown === 'function') opts.onPointerDown(e, pointer);
            });
            listen(win, 'mouseup', (e) => { pointer.dragging = false; opts.onPointerUp?.(e, pointer); });
            listen(win, 'mousemove', (e) => { opts.onPointerMove?.(e, pointer); });
            listen(win, 'wheel', (e) => { opts.onWheel?.(e); }, { passive: true });
        }
        return manager;
    };

    manager.dispose = function dispose() {
        while (listeners.length) {
            const l = listeners.pop();
            l.target.removeEventListener(l.type, l.fn, l.options);
        }
    };

    return manager;
}

export const InputManager = { create: createInputManager };
export default InputManager;
