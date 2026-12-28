// Phones and tablets: a thumb stick on the left, action buttons on the right, pinch to zoom, and a slimmer HUD.
// The buttons press the same keys a keyboard would, so every action behaves exactly as it does on a computer.
const Touch = {
    on: typeof window !== 'undefined' && (/[?&]touch\b/.test(location.search)
        || (navigator.maxTouchPoints > 0 && window.matchMedia?.('(pointer: coarse)').matches)),
    root: null, stick: null, knob: null, finger: null, pinch: 0,
    BUTTONS: [['KeyJ', 'Attack', 'big'], ['KeyQ', 'Dodge', 'a'], ['KeyH', 'Block', 'b'], ['Space', 'Jump', 'c'],
        ['KeyE', 'Use', 'd'], ['KeyY', 'Cast', 'e'], ['Backquote', 'Sneak', 'f']],

    // upright phones see a narrow slice of the world, so the lens is widened to keep the sides in view
    fov(base) {
        const aspect = window.innerWidth / Math.max(1, window.innerHeight);
        return aspect >= 1 ? base : Math.min(base * 1.7, base / Math.pow(aspect, 0.6));
    },

    // a thumb cannot aim finely: a blow or a cast turns to the nearest foe within reach
    faceFoe(reach = 6) {
        const foes = [...(typeof Leafborn !== 'undefined' ? Leafborn.foes() : []), ...Wolves.all(), ...(typeof Bears !== 'undefined' ? Bears.foes() : []), ...Snakes.list, ...HostileThreatsSystem.threats.filter((t) => t.active)];
        let best = null, near = reach;
        for (const f of foes) {
            const d = Math.hypot(f.x - GameState.x, f.z - GameState.z);
            if (!f.isKO && d < near) { near = d; best = f; }
        }
        if (best) GameState.heading = Math.atan2(best.x - GameState.x, best.z - GameState.z);
        return best;
    },

    key(code, down) { window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true })); },

    start() {
        if (!this.on || this.root) return;
        document.body.classList.add('touch');
        const meta = document.querySelector('meta[name="viewport"]');
        if (meta) meta.content += ', viewport-fit=cover';
        const style = document.createElement('style');
        style.textContent = `
body.touch { overscroll-behavior:none; -webkit-user-select:none; user-select:none; -webkit-touch-callout:none; }
body.touch canvas, body.touch #touch { touch-action:none; }
#touch { position:fixed; inset:0; z-index:20; pointer-events:none; }
#touch .stick, #touch button, #touch .zone { position:absolute; pointer-events:auto; touch-action:none; }
#touch .zone { left:0; bottom:0; width:44vw; height:52vh; }
#touch .stick { pointer-events:none; }
#touch .stick { left:calc(14px + env(safe-area-inset-left)); bottom:calc(20px + env(safe-area-inset-bottom)); width:132px; height:132px; border-radius:50%; border:1.5px solid rgba(253,230,138,.45); background:rgba(10,12,18,.38); }
#touch .knob { position:absolute; left:38px; top:38px; width:56px; height:56px; border-radius:50%; background:rgba(253,230,138,.55); }
#touch button { width:56px; height:56px; border-radius:50%; border:1.5px solid rgba(253,230,138,.5); background:rgba(14,12,10,.62); color:#fde68a; font:700 11px 'JetBrains Mono',monospace; padding:0; margin-right:env(safe-area-inset-right); margin-bottom:env(safe-area-inset-bottom); }
#touch button.held { background:rgba(217,119,6,.75); }
#touch .big { width:78px; height:78px; right:16px; bottom:34px; font-size:13px; }
#touch .a { right:104px; bottom:20px; } #touch .b { right:98px; bottom:86px; } #touch .c { right:30px; bottom:122px; }
#touch .d { right:164px; bottom:54px; } #touch .e { right:92px; bottom:154px; } #touch .f { right:24px; bottom:188px; width:46px; height:46px; }
body.touch .hotkey-bar, body.touch .obl-hud-corner, body.touch #hud-prompt, body.touch #hud-coords,
body.touch #btn-items, body.touch #btn-magic, body.touch #btn-site, body.touch #btn-cam, body.touch #btn-settings, body.touch #btn-audio { display:none !important; }
body.touch .hud-layer { padding: calc(6px + env(safe-area-inset-top)) calc(6px + env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) calc(6px + env(safe-area-inset-left)); }
body.touch #hud-root > .hud-row:first-child { flex-wrap:nowrap; }
body.touch #hud-root > .hud-row:first-child > .iron-card { min-width:0 !important; width:172px; flex:none; padding:5px 7px; }
body.touch #hud-root > .hud-row:first-child > .iron-card > .font-mono-ui { display:none !important; }
body.touch #hud-root .btn-ui { min-height:34px; }
body.touch #hud-status-pills > :not(.badge) { display:none; }
@media (orientation:landscape) { body.touch #hud-status-pills > :nth-child(n+4) { display:none; } }
body.touch #toast-box { position:fixed; left:50%; transform:translateX(-50%); top:calc(250px + env(safe-area-inset-top)); width:86vw; }
body.touch #df-tutorial { top:calc(214px + env(safe-area-inset-top)) !important; width:88vw; font-size:13px !important; white-space:normal !important; text-align:center; }
body.touch-menu #df-tutorial { display:none; }
@media (orientation:landscape) { body.touch #df-tutorial { top:calc(14px + env(safe-area-inset-top)) !important; width:42vw; } body.touch #toast-box { top:calc(52px + env(safe-area-inset-top)); width:44vw; } }
body.touch #hud-site-name { font-size:9px !important; }
body.touch #kenshi-dialogue-box { margin-bottom:214px; max-height:42vh; overflow-y:auto; }
body.touch #kd-options button { min-height:38px; }
body.touch .modal-backdrop { padding:0; }
body.touch .modal-shell { max-height:100%; height:100%; border-radius:0; padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom); }
body.touch .obl-pillar-bar { grid-template-columns:repeat(2,1fr); }
body.touch .obl-list-scroll { max-height:none; }
body.touch .obl-split { min-height:0; }
body.touch .modal-body .grid-2, body.touch .modal-body .grid-3 { grid-template-columns:1fr; }
body.touch .modal-body > * { flex-shrink:0; }
body.touch #df-opening .keys, body.touch-menu #df-opening { display:none; }
body.touch #df-opening .goal { top:calc(214px + env(safe-area-inset-top)); width:88vw; font-size:12px; letter-spacing:1px; }
@media (orientation:landscape) { body.touch #df-opening .goal { top:calc(14px + env(safe-area-inset-top)); width:42vw; } }
body.touch #hud-root > .hud-row:first-child > .iron-card div:has(> #hud-hunger) { display:none; }
body.touch #df-opening button { bottom:auto; top:calc(8px + env(safe-area-inset-top)); right:8px; min-height:34px; }
body.touch #df-opening .say { bottom:236px; font-size:15px; }
@media (orientation:landscape) { body.touch #df-opening .say { bottom:8px; width:min(48vw,520px); font-size:13px; } }
@media (orientation:landscape) { body.touch #kenshi-dialogue-box { margin-bottom:4px; max-height:60vh; width:min(52vw,520px) !important; } }`;
        document.head.appendChild(style);
        // there is no Tab or M key to mention on a phone
        for (const [id, name] of [['btn-master-menu', 'Menu'], ['btn-atlas', 'Map'], ['btn-gfx', '⚙']]) {
            const b = document.getElementById(id); if (b) b.textContent = name;
        }

        this.root = document.createElement('div');
        this.root.id = 'touch';
        this.stick = document.createElement('div'); this.stick.className = 'stick';
        this.knob = document.createElement('div'); this.knob.className = 'knob';
        this.stick.appendChild(this.knob);
        const zone = document.createElement('div'); zone.className = 'zone';
        this.root.appendChild(zone);
        this.root.appendChild(this.stick);

        // the stick: push a little to walk, to the rim to run
        const move = (e) => {
            const r = this.stick.getBoundingClientRect();   // wherever the thumb put it
            let x = (e.clientX - r.left - r.width / 2) / (r.width / 2 - 18), y = (e.clientY - r.top - r.height / 2) / (r.height / 2 - 18);
            const m = Math.hypot(x, y);
            betaGamepadState.sprint = m > 1.15;
            if (m > 1) { x /= m; y /= m; }
            this.knob.style.transform = `translate(${x * 44}px, ${y * 44}px)`;
            betaGamepadState.x = m > 0.18 ? x : 0; betaGamepadState.z = m > 0.18 ? y : 0;
        };
        const rest = () => { this.finger = null; this.knob.style.transform = ''; this.stick.style.left = this.stick.style.top = this.stick.style.bottom = ''; betaGamepadState.x = betaGamepadState.z = 0; betaGamepadState.sprint = false; };
        zone.addEventListener('pointerdown', (e) => {
            e.preventDefault(); this.finger = e.pointerId; zone.setPointerCapture?.(e.pointerId);
            const half = this.stick.offsetWidth / 2;
            Object.assign(this.stick.style, { left: `${Math.max(4, e.clientX - half)}px`, top: `${Math.min(window.innerHeight - 2 * half - 4, e.clientY - half)}px`, bottom: 'auto' });
            move(e);
        });
        zone.addEventListener('pointermove', (e) => { if (e.pointerId === this.finger) move(e); });
        for (const type of ['pointerup', 'pointercancel']) zone.addEventListener(type, (e) => { if (e.pointerId === this.finger) rest(); });

        for (const [code, label, where] of this.BUTTONS) {
            const b = document.createElement('button');
            b.className = where; b.textContent = label; b.dataset.key = code;
            const up = () => { if (!b.classList.contains('held')) return; b.classList.remove('held'); this.key(code, false); };
            b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('held'); if (code === 'KeyJ' || code === 'KeyY') this.faceFoe(); this.key(code, true); });
            for (const type of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(type, up);
            this.root.appendChild(b);
        }
        document.body.appendChild(this.root);

        // two fingers on the world pull the camera in and out
        const spread = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
        const view = document.getElementById('viewport-wrap');
        view.addEventListener('touchstart', (e) => { if (e.touches.length === 2) this.pinch = spread(e.touches); }, { passive: true });
        view.addEventListener('touchmove', (e) => {
            e.preventDefault();
            if (e.touches.length !== 2 || !this.pinch) return;
            const now = spread(e.touches);
            GameState.camZoom = Math.max(0.34, Math.min(1.8, (GameState.camZoom ?? 0.72) * this.pinch / Math.max(1, now)));
            this.pinch = now;
        }, { passive: false });

        // a buzz when a blow lands on you (where the phone allows it)
        const hurt = Vitals.hurt.bind(Vitals);
        Vitals.hurt = (damage, ...rest) => {
            const before = GameState.hp;
            hurt(damage, ...rest);
            if (before - GameState.hp >= 4) navigator.vibrate?.(45);
        };

        // the screen stays lit while you play
        const awake = () => navigator.wakeLock?.request('screen').catch(() => {});
        window.addEventListener('pointerdown', awake, { once: true });
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') awake(); else rest(); });

        // out of the way while a menu has the screen (the intro is played, so they stay for it)
        setInterval(() => {
            const busy = Boolean(GameState.activeModal);
            if (busy && this.root.style.display !== 'none') rest();
            this.root.style.display = busy ? 'none' : '';
            document.body.classList.toggle('touch-menu', busy);
            // words to choose from must not sit under the stick
            const talk = document.getElementById('kenshi-dialogue-box');
            zone.style.pointerEvents = talk && talk.offsetParent && !talk.classList.contains('hidden') ? 'none' : '';
        }, 200);
    }
};
window.addEventListener('load', () => Touch.start());
