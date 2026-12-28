// What the old stories of the Wendigo add to the hunt: it keeps back from a fire and waits for someone alone, sees
// best at night, smells of rot, grows with every meal instead of resting, and gets up again unless its ice heart is burned.
const WendigoLore = {
    REACH: 9, COST: 2, BURNS: 90, RISES: 45, MEALS: 4,
    fires: [], sinceStench: 99, wasDown: false, button: null,

    night() { const h = (GameState.clock || 0) % 24; return h >= 19 || h < 6; },
    fireAt(x, z, reach = this.REACH) { return this.fires.find((f) => Math.hypot(f.x - x, f.z - z) <= reach) || null; },
    torch() { return typeof ensurePlayerLoadout === 'function' && ensurePlayerLoadout()?.equipped?.offhand === 'off_slag_torch'; },
    company() { return typeof Coop !== 'undefined' && Coop.hosting() && Coop.peers().some((p) => p.hp > 0 && Math.hypot(p.x - GameState.x, p.z - GameState.z) < 12); },

    // two lengths of timber make a fire
    light() {
        if (GameState.down || GameState.dead || (typeof Opening !== 'undefined' && Opening.active) || (typeof Coop !== 'undefined' && Coop.guest())) return false;
        if (Math.hypot(GameState.x, GameState.z) < 372) { BetaUI.toast('No need for a fire inside the barrier.'); return false; }
        if (this.fireAt(GameState.x, GameState.z, 3)) return false;
        const m = GameState.materials || (GameState.materials = {});
        if ((m.timber || 0) < this.COST) { BetaUI.toast(`A fire takes ${this.COST} timber. Cut a fallen redwood.`); return false; }
        m.timber -= this.COST;
        const f = { x: GameState.x + Math.sin(GameState.heading || 0) * 1.4, z: GameState.z + Math.cos(GameState.heading || 0) * 1.4, left: this.BURNS, mesh: null };
        this.fires.push(f);
        BetaUI.toast('The fire catches.');
        // set beside a fallen one, it takes the heart
        for (const t of HostileThreatsSystem.threats) {
            if (t.kind === 'WENDIGO' && t.hp <= 0 && !t.burned && Math.hypot(t.x - f.x, t.z - f.z) < 6) { t.burned = true; HuntControl.brain(t.id).forget(); BetaUI.toast('The ice heart hisses and melts. It will not get up again.'); }
        }
        return true;
    },

    // food does not fill it, it only makes it bigger
    feed(t) {
        if ((t.meals || 0) >= this.MEALS) return;
        t.meals = (t.meals || 0) + 1;
        HuntNeeds.fed(t);
        t.maxHp += 25; t.hp = t.maxHp; t.speed += 0.12;
        if (Math.hypot(t.x - GameState.x, t.z - GameState.z) < 70) BetaUI.toast('It has fed, and it stands taller than before.');
    },
    // a wolf or a bear lying dead nearby is a meal
    carrion(x, z) {
        const t = HostileThreatsSystem.threats.find((e) => e.kind === 'WENDIGO' && e.active && e.hp > 0 && Math.hypot(e.x - x, e.z - z) < 60);
        if (t) this.feed(t);
    },

    flame(f) {
        const g = new THREE.Group();
        const log = new THREE.MeshLambertMaterial({ color: 0x3a2414 });
        for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.9, 6), log); l.rotation.set(Math.PI / 2, i * Math.PI / 3, 0, 'YXZ'); l.position.y = 0.1; g.add(l); }
        const c = document.createElement('canvas'); c.width = c.height = 64;
        const q = c.getContext('2d'), r = q.createRadialGradient(32, 32, 2, 32, 32, 32);
        r.addColorStop(0, 'rgba(255,230,150,1)'); r.addColorStop(0.4, 'rgba(255,130,30,0.7)'); r.addColorStop(1, 'rgba(255,80,0,0)');
        q.fillStyle = r; q.fillRect(0, 0, 64, 64);
        const map = new THREE.CanvasTexture(c), add = { map, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false };
        const tongue = new THREE.Sprite(new THREE.SpriteMaterial(add)); tongue.position.y = 0.6;
        // the ring of light shows how far it will keep off
        const glow = new THREE.Mesh(new THREE.CircleGeometry(this.REACH, 32), new THREE.MeshBasicMaterial({ ...add, opacity: 0.28 }));
        glow.rotation.x = -Math.PI / 2; glow.position.y = 0.06;
        g.add(tongue, glow);
        g.position.set(f.x, Math.max(0, World3D.sampleGroundHeight?.(f.x, f.z) || 0), f.z);
        World3D.scene.add(g);
        f.mesh = { g, tongue };
    },

    step(dt) {
        if (typeof Opening !== 'undefined' && Opening.active) return;
        const t0 = performance.now() / 1000;
        this.fires = this.fires.filter((f) => {
            f.left -= dt;
            if (f.left <= 0) { if (f.mesh) World3D.scene.remove(f.mesh.g); return false; }
            if (World3D?.scene) { if (!f.mesh) this.flame(f); const s = 1.1 + Math.sin(t0 * 11) * 0.14 + Math.sin(t0 * 17) * 0.09; f.mesh.tongue.scale.set(s, s * 1.5, 1); }
            return true;
        });
        const out = Math.hypot(GameState.x, GameState.z) > 372;
        this.show(out && !GameState.activeModal);

        const down = Boolean(GameState.down || GameState.dead);
        this.sinceStench += dt;
        for (const t of HostileThreatsSystem.threats) {
            if (t.kind !== 'WENDIGO') continue;
            const d = Math.hypot(t.x - GameState.x, t.z - GameState.z);
            const mesh = World3D?.threatMeshes?.[t.id];
            if (mesh) { mesh.userData.baseScale ??= mesh.scale.x; mesh.scale.setScalar(mesh.userData.baseScale * (1 + (t.meals || 0) * 0.09)); }
            if (t.hp <= 0) {
                if (t.burned || (typeof Coop !== 'undefined' && Coop.guest())) continue;
                t.isKO = true; t.active = false;
                if (t.rise === undefined || t.rise === null) { t.rise = this.RISES; if (d < 60) BetaUI.toast('It is down, but its heart is still cold. Burn it: light a fire beside it.'); }
                if (this.fireAt(t.x, t.z, 6)) { t.burned = true; HuntControl.brain(t.id).forget(); BetaUI.toast('The ice heart hisses and melts. It will not get up again.'); continue; }
                if ((t.rise -= dt) <= 0) {
                    t.hp = Math.round(t.maxHp * 0.6); t.isKO = false; t.rise = null; t.risen = true;
                    if (d < 90) BetaUI.toast('Something you left for dead gets up.');
                }
                continue;
            }
            if (down && !this.wasDown && t.active && d < 6) this.feed(t);
            // downwind of it, the rot reaches you before the sight does
            if (t.active && d < 32 && this.sinceStench > 25 && typeof Hunters !== 'undefined') {
                const w = Hunters.wind();
                if (((GameState.x - t.x) * w.x + (GameState.z - t.z) * w.z) / (d || 1) > 0.6) { this.sinceStench = 0; BetaUI.toast('A stench of rot comes on the wind.'); }
            }
        }
        this.wasDown = down;
    },

    show(on) {
        if (!this.button) {
            if (!on || typeof document === 'undefined') return;
            const b = this.button = document.createElement('button');
            b.id = 'df-fire-btn'; b.textContent = 'Fire'; b.title = 'Light a fire (2 timber)  [=]';
            b.style.cssText = 'position:fixed;right:12px;top:calc(42% + 68px);z-index:9;width:58px;height:58px;border-radius:50%;border:1px solid #d9822b;background:rgba(28,16,8,.8);color:#ffd9a0;font:12px Georgia,serif;touch-action:none';
            b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.light(); });
            document.body.appendChild(b);
        }
        this.button.style.display = on ? '' : 'none';
    }
};
window.addEventListener('keydown', (e) => {
    if (e.code !== 'Equal' || e.repeat || GameState.activeModal || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '')) return;
    WendigoLore.light();
});
if (typeof window !== 'undefined') window.WendigoLore = WendigoLore;
