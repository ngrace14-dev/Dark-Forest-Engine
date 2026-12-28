// The rune charm, the hunted's motion tracker. Held up, it beats faster as something moving comes nearer and points the
// way. It reads movement only, so what lies still in ambush it misses. The price: every beat can be heard by whatever is
// close, and it shines in your hand.
const HuntCharm = {
    REACH: 60, HEARD: 14, on: false, wait: 0, seen: new Map(), found: null, button: null, dial: null, glow: null,

    // the nearest thing that moved since the last beat
    sweep() {
        let best = null;
        const now = new Map();
        for (const [who] of HuntSound.near()) {
            const d = Math.hypot(who.x - GameState.x, who.z - GameState.z);
            if (d > this.REACH) continue;
            const was = this.seen.get(who);
            now.set(who, { x: who.x, z: who.z });
            if (was && Math.hypot(who.x - was.x, who.z - was.z) > 0.15 && (!best || d < best.d)) best = { who, d, x: who.x, z: who.z };
        }
        this.seen = now;
        return best;
    },
    toggle(on = !this.on) {
        if (on && (GameState.down || GameState.dead || Math.hypot(GameState.x, GameState.z) < 372 || (typeof Opening !== 'undefined' && Opening.active))) return this.on;
        this.on = on; this.wait = 0; this.found = null; this.seen = new Map();
        if (on && !GameState.charmTold) { GameState.charmTold = true; BetaUI.toast('The charm beats for what moves. What is near can hear it.'); }
        return this.on;
    },
    beat() {
        const f = this.found = this.sweep();
        const near = f ? 1 - f.d / this.REACH : 0;
        if (typeof BetaSFX !== 'undefined') BetaSFX.tone(f ? 620 + near * 700 : 420, 0.07, 'sine', 0.05);
        Hunters.noise(GameState.x, GameState.z, this.HEARD, 'charm');
        this.lit = 1;
        return f ? 1.3 - near * 1.1 : 1.6;                       // seconds to the next beat
    },

    // where the arrow points on the screen, in radians clockwise from up
    bearing(x, z) {
        const e = World3D?.camera?.matrixWorld?.elements, dx = x - GameState.x, dz = z - GameState.z;
        if (!e) return Math.atan2(dx, -dz);
        const r = Math.hypot(e[0], e[2]) || 1, f = Math.hypot(e[8], e[10]) || 1;
        return Math.atan2((dx * e[0] + dz * e[2]) / r, -(dx * e[8] + dz * e[10]) / f);
    },
    draw(show) {
        if (typeof document === 'undefined') return;
        if (!this.button) {
            if (!show) return;
            const b = this.button = document.createElement('button');
            b.id = 'df-charm-btn'; b.textContent = 'Charm'; b.title = 'Raise or lower the rune charm  [Backspace]';
            b.style.cssText = 'position:fixed;right:144px;top:calc(42% + 68px);z-index:9;width:58px;height:58px;border-radius:50%;border:2px solid #c2553a;background:rgba(20,20,18,.82);color:#f0d9c8;font:12px Georgia,serif;touch-action:none';
            b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.toggle(); });
            const d = this.dial = document.createElement('div');
            d.id = 'df-charm-dial';
            d.style.cssText = 'position:fixed;right:144px;top:calc(42% + 132px);z-index:9;width:58px;height:58px;pointer-events:none;text-align:center;color:#ff9a62;font:11px Georgia,serif;text-shadow:0 0 4px #000';
            d.innerHTML = '<div style="font-size:30px;line-height:40px">▲</div><span></span>';
            document.body.append(b, d);
        }
        this.button.style.display = show ? '' : 'none';
        this.button.style.boxShadow = this.on ? `0 0 ${6 + this.lit * 14}px #e2582f` : 'none';
        this.dial.style.display = show && this.on ? '' : 'none';
        const f = this.found, arrow = this.dial.firstChild;
        arrow.style.visibility = f ? 'visible' : 'hidden';
        if (f) arrow.style.transform = `rotate(${this.bearing(f.x, f.z)}rad)`;
        this.dial.lastChild.textContent = !f ? 'still' : f.d < 12 ? 'very near' : f.d < 28 ? 'near' : 'far';
        if (this.on && !this.glow && World3D?.scene) {
            this.glow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff6a32, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
            World3D.scene.add(this.glow);
        }
        if (this.glow) {
            this.glow.visible = this.on && show;
            const h = GameState.heading || 0;
            this.glow.position.set(GameState.x + Math.sin(h) * 0.45, 1.25, GameState.z + Math.cos(h) * 0.45);
            this.glow.scale.setScalar(0.6 + this.lit * 1.2);
            this.glow.material.opacity = 0.35 + this.lit * 0.6;
        }
    },
    lit: 0,
    step(dt) {
        const out = Math.hypot(GameState.x, GameState.z) > 372 && !(typeof Opening !== 'undefined' && Opening.active);
        if (this.on && (!out || GameState.down || GameState.dead)) this.on = false;
        this.lit = Math.max(0, this.lit - dt * 4);
        if (this.on && (this.wait -= dt) <= 0) this.wait = this.beat();
        this.draw(out && !GameState.activeModal);
    }
};
window.addEventListener('keydown', (e) => {
    if (e.code !== 'Backspace' || e.repeat || GameState.activeModal || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '')) return;
    e.preventDefault();
    HuntCharm.toggle();
});
if (typeof window !== 'undefined') window.HuntCharm = HuntCharm;
