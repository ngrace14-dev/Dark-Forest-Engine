// Tricks against hunters, and how they wear off, as the Alien grows used to the flamethrower and the noise maker. A
// thrown stone draws an ear; do it often and they look to where it came from. Fire holds the Wendigo off; lean on it and
// it comes closer, and at last walks in. What is left unused is slowly forgotten.
const HuntTricks = {
    THROW: 14, LOUD: 34, AGAIN: 4, WISE: 3, BOLD: 6, FORGETS: 3,          // metres, metres, seconds, uses, uses, days
    cool: 0, stone: null, button: null,

    state() {
        const s = GameState.huntTricks || (GameState.huntTricks = { stone: 0, fire: 0, day: GameState.day || 0 });
        const faded = Math.floor(((GameState.day || 0) - s.day) / this.FORGETS);
        if (faded > 0) { s.stone = Math.max(0, s.stone - faded); s.fire = Math.max(0, s.fire - faded); s.day = GameState.day; }
        return s;
    },
    // how far from a fire the Wendigo keeps; 0 once it no longer cares
    fireKeep() { const n = this.state().fire; return n <= this.WISE ? 12.5 : n <= this.BOLD ? 7 : 0; },
    // called each time a fire turns it back; one fire teaches once
    fire(f) {
        if (f.taught) return;
        f.taught = true;
        const before = this.fireKeep();
        this.state().fire++;
        const now = this.fireKeep();
        if (now !== before) BetaUI.toast(now ? 'It has stood outside your fires too often. It comes closer now.' : 'It no longer fears your fire.');
    },

    throwStone() {
        if (this.cool > 0 || this.stone || GameState.down || GameState.dead || (typeof Opening !== 'undefined' && Opening.active) || Math.hypot(GameState.x, GameState.z) < 372) return false;
        this.cool = this.AGAIN;
        const h = GameState.heading || 0;
        const from = { x: GameState.x, z: GameState.z }, to = { x: from.x + Math.sin(h) * this.THROW, z: from.z + Math.cos(h) * this.THROW };
        let mesh = null;
        if (World3D?.scene) { mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14), new THREE.MeshLambertMaterial({ color: 0x8d8a80 })); World3D.scene.add(mesh); }
        this.stone = { from, to, t: 0, mesh };
        return true;
    },
    land(s) {
        // did it fool anyone who was after you?
        const hearing = [...(typeof Hunters !== 'undefined' ? Hunters.minds.values() : [])].map((h) => h.mind)
            .concat(typeof Wolves !== 'undefined' ? Wolves.all().filter((w) => w.hunt && !w.isKO).map((w) => w.hunt.mind) : [])
            .filter((m) => m.last || m.aware > 0.25);
        const wise = this.state().stone >= this.WISE;
        if (hearing.length) this.state().stone++;
        // once it knows the trick, the sound of a stone tells it where the thrower is
        const at = wise ? s.from : s.to;
        Hunters.noise(at.x, at.z, this.LOUD, 'stone');
        if (wise && hearing.length) BetaUI.toast('It does not turn to where the stone fell. It turns to where it came from.');
        if (typeof HuntSound !== 'undefined') HuntSound.play('twig', s.to.x, s.to.z);
    },

    show(on) {
        if (!this.button) {
            if (!on || typeof document === 'undefined') return;
            const b = this.button = document.createElement('button');
            b.id = 'df-stone-btn'; b.textContent = 'Stone'; b.title = 'Throw a stone as a decoy  [Enter]';
            b.style.cssText = 'position:fixed;right:78px;top:calc(42% + 68px);z-index:9;width:58px;height:58px;border-radius:50%;border:1px solid #a5a196;background:rgba(20,20,18,.82);color:#eee9dc;font:12px Georgia,serif;touch-action:none';
            b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.throwStone(); });
            document.body.appendChild(b);
        }
        this.button.style.display = on ? '' : 'none';
    },
    step(dt) {
        if (typeof Opening !== 'undefined' && Opening.active) return;
        this.cool = Math.max(0, this.cool - dt);
        const s = this.stone;
        if (s) {
            s.t += dt / 0.7;
            const k = Math.min(1, s.t);
            if (s.mesh) s.mesh.position.set(s.from.x + (s.to.x - s.from.x) * k, 1.4 * (1 - k) + Math.sin(k * Math.PI) * 2.4 + 0.1, s.from.z + (s.to.z - s.from.z) * k);
            if (s.t >= 1) { this.land(s); if (s.mesh) World3D.scene.remove(s.mesh); this.stone = null; }
        }
        this.show(Math.hypot(GameState.x, GameState.z) > 372 && !GameState.activeModal);
    }
};
window.addEventListener('keydown', (e) => {
    if (e.code !== 'Enter' || e.repeat || GameState.activeModal || /INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target?.tagName || '')) return;
    HuntTricks.throwStone();
});
if (typeof window !== 'undefined') window.HuntTricks = HuntTricks;
