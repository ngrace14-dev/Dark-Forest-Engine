// Somewhere to hide, as the Alien's lockers: hollows rotted into the foot of some redwoods. Inside one, nothing sees you,
// but it can hear you breathe unless you hold your breath, and you can only hold it so long. Slip away from hunters this
// way often enough and the Wendigo learns to look in them.
const HuntHide = {
    REACH: 2, BREATH: 8, LEARNS: 3,
    in: null, breath: 8, holding: false, spent: false, held: false, had: false, marks: null, checked: new Set(), near: null, el: null, button: null,

    // which trunks are hollow never changes, and where the hollow faces
    hollow(t) {
        const v = Math.sin(t.x * 12.9898 + t.z * 78.233) * 43758.5453, r = v - Math.floor(v);
        if (r > 0.22) return null;
        const a = r * 28.5599;                        // spread the faces round the compass
        return { x: t.x + Math.sin(a) * (t.r + 0.25), z: t.z + Math.cos(a) * (t.r + 0.25), a, key: `${Math.round(t.x)},${Math.round(t.z)}` };
    },
    spots(x, z, reach) {
        const out = [];
        if (typeof OldGrowth === 'undefined') return out;
        for (const t of OldGrowth.trees) {
            if (Math.abs(t.x - x) > reach + 6 || Math.abs(t.z - z) > reach + 6) continue;
            const s = this.hollow(t);
            if (s && Math.hypot(s.x - x, s.z - z) <= reach) out.push(s);
        }
        return out.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    },
    learned() { return (GameState.huntHides || 0) >= this.LEARNS; },

    enter(spot = this.spots(GameState.x, GameState.z, this.REACH)[0]) {
        if (!spot || this.in || GameState.down || GameState.dead) return false;
        this.in = spot; this.at = { x: GameState.x, z: GameState.z };
        this.breath = this.BREATH; this.spent = false; this.had = false;
        this.checked.clear();
        // one with its eyes on you watched you climb in
        for (const h of typeof Hunters !== 'undefined' ? Hunters.minds.values() : []) {
            if (h.mind.targetId === 'player' && h.mind.aware >= 0.55) this.had = true;
            if (h.mind.mode === 'chase' && h.mind.quiet === 0) h.saw = spot;
        }
        if (typeof Leafborn !== 'undefined') Leafborn.body(false);
        BetaUI.toast('You fold yourself into the hollow. [Shift] holds your breath.');
        return true;
    },
    leave(why = null) {
        if (!this.in) return;
        this.in = null; this.holding = false; this.held = false;
        if (typeof Leafborn !== 'undefined' && !(Leafborn.left > 0)) Leafborn.body(true);
        if (why) BetaUI.toast(why);
    },
    // how you give yourself away from inside
    noise() { return this.holding ? 0 : 2.5; },

    // a hunter at the mouth of your hollow
    search(h, t) {
        if (!this.in) return false;
        if (this.holding && Math.random() < 0.75) { BetaUI.toast('Something breathes at the mouth of the hollow, and moves on.'); return false; }
        const x = GameState.x, z = GameState.z;
        this.leave('It reaches in. It has found you.');
        h.mind.hurt(x, z); h.saw = null;
        return true;
    },
    // the hollow it means to look in, if it has one in mind
    wanted(h, t) {
        if (h.saw) return h.saw;
        const m = h.mind;
        if (!this.learned() || !m.last || (m.mode !== 'search' && m.mode !== 'investigate')) return null;
        return this.spots(m.last.x, m.last.z, 16).find((s) => !this.checked.has(`${t.id}:${s.key}`)) || null;
    },
    // returns where a hunter should step, when a hollow has its attention
    hunt(h, t) {
        const s = this.wanted(h, t);
        if (!s) return null;
        const d = Math.hypot(s.x - t.x, s.z - t.z);
        if (d < 2) {
            this.checked.add(`${t.id}:${s.key}`); h.saw = null;
            if (this.in?.key === s.key) this.search(h, t);
            return null;
        }
        t.heading = Math.atan2(s.x - t.x, s.z - t.z);
        return { tx: s.x, tz: s.z, spd: t.speed, mode: 'checking', after: null, peer: null };
    },

    mark() {
        const g = new THREE.Group();
        const dark = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), new THREE.MeshBasicMaterial({ color: 0x050302 }));
        dark.scale.set(1, 1.35, 0.45); dark.position.set(0, 0.55, -0.35);
        const bark = new THREE.MeshLambertMaterial({ color: 0x4a2a16 });
        const lip = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.14, 5, 14, Math.PI), bark);
        lip.scale.set(1, 1.35, 1); lip.position.set(0, 0.1, -0.02);
        g.add(dark, lip);
        World3D.scene.add(g);
        return g;
    },
    draw(px, pz) {
        if (!World3D?.scene) return;
        const near = this.spots(px, pz, 40).slice(0, 8);
        const marks = this.marks || (this.marks = []);
        while (marks.length < near.length) marks.push(this.mark());
        marks.forEach((g, i) => {
            const s = near[i];
            g.visible = Boolean(s);
            if (!s) return;
            g.position.set(s.x, Math.max(0, World3D.sampleGroundHeight?.(s.x, s.z) || 0), s.z);
            g.rotation.y = s.a;
        });
    },
    show() {
        if (!this.el) {
            if (typeof document === 'undefined') return;
            const el = this.el = document.createElement('div');
            el.style.cssText = 'position:fixed;left:50%;bottom:104px;transform:translateX(-50%);z-index:8;pointer-events:none;font:13px Georgia,serif;color:#cfe3ff;text-shadow:0 1px 3px #000;text-align:center';
            const b = this.button = document.createElement('button');
            b.id = 'df-hide-btn';
            b.style.cssText = 'position:fixed;right:210px;top:calc(42% + 68px);z-index:9;width:58px;height:58px;border-radius:50%;border:1px solid #8fa7c4;background:rgba(10,16,24,.82);color:#e4f0ff;font:12px Georgia,serif;touch-action:none;display:none';
            b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.in) this.held = true; else this.enter(); });
            for (const up of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(up, () => { this.held = false; });
            document.body.append(el, b);
        }
        const show = !GameState.activeModal && (this.in || this.near);
        this.button.style.display = show ? '' : 'none';
        this.button.textContent = this.in ? 'Breath' : 'Hide';
        const n = Math.ceil(this.breath / this.BREATH * 10);
        const text = this.in ? `${this.holding ? 'Holding your breath' : 'Hidden'}  ${'●'.repeat(n)}${'○'.repeat(10 - n)}  (move to climb out)` : (this.near ? '[E] Hide in the hollow' : '');
        if (text !== this.text) this.el.textContent = this.text = text;
        this.el.style.display = GameState.activeModal ? 'none' : '';
    },

    step(dt) {
        if (typeof Opening !== 'undefined' && Opening.active) return;
        const px = GameState.x, pz = GameState.z, out = Math.hypot(px, pz) > 380;
        if (this.in && (Math.hypot(px - this.at.x, pz - this.at.z) > 0.5 || GameState.down || GameState.dead || World3D?.playerKinematics?.getSwing?.())) this.leave();
        this.near = !this.in && out ? this.spots(px, pz, this.REACH)[0] || null : null;
        if (out) this.draw(px, pz);
        this.holding = Boolean(this.in) && this.held && !this.spent;
        if (this.holding) {
            if ((this.breath -= dt) <= 0) {
                this.breath = 0; this.spent = true; this.holding = false;
                Hunters.noise(px, pz, 14); BetaUI.toast('You gasp.');
            }
        } else {
            this.breath = Math.min(this.BREATH, this.breath + dt * 1.5);
            if (this.spent && this.breath > 3) this.spent = false;
        }
        if (this.in) {
            if (typeof Leafborn !== 'undefined') Leafborn.body(false);
            // gone to ground with them after you, and they have lost you: that is remembered
            if (this.had && [...Hunters.minds.values()].every((h) => h.mind.aware < 0.35)) { this.had = false; GameState.huntHides = (GameState.huntHides || 0) + 1; }
        }
        this.show();
    }
};
window.addEventListener('keydown', (e) => {
    if (e.key === 'Shift') HuntHide.held = true;
    if (e.code !== 'KeyE' || GameState.activeModal || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '') || !(HuntHide.in || HuntHide.near)) return;
    e.stopImmediatePropagation();
    if (!e.repeat) { if (HuntHide.in) HuntHide.leave(); else HuntHide.enter(); }
}, true);
window.addEventListener('keyup', (e) => { if (e.key === 'Shift') HuntHide.held = false; });
if (typeof window !== 'undefined') window.HuntHide = HuntHide;
