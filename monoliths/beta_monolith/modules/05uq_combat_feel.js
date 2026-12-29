// The timing and weight of a fight. A swing has three parts: windup (can be dodged out of, and then lands nothing),
// strike (carries you forward), and recovery (can be broken by a dodge, a spell or walking off). Presses a moment early
// are kept. Turns bank the body and hard landings press it down.
const Combat = {
    BUFFER: 0.13, ACTIVE_AT: 0.42, RECOVERY_AT: 0.6,
    pendingSpell: null, spellLeft: 0, lastHeading: 0, bank: 0, squash: 0, squashVel: 0, base: null, lunged: 0,

    swing() { return World3D?.playerKinematics?.getSwing?.() || null; },
    phase(s = this.swing()) {
        if (!s) return null;
        const f = s.time / Math.max(0.01, s.duration);
        return f < this.ACTIVE_AT ? 'windup' : f < this.RECOVERY_AT ? 'active' : 'recovery';
    },

    // a dodge got out: a blow not yet thrown is gone, and a spell still gathering is called back
    dodged() {
        const p = GameState._pendingStrikeHit;
        if (p && !p.fired) p.fired = true;
        GameState._bufferedStrike = 0; GameState._attackLockTimer = 0; this.pendingSpell = null;
        if (typeof FXDirector !== 'undefined' && FXDirector.cancel()) BetaUI.toast('You break off the casting.');
    },

    // true if the press was put by for a moment rather than refused
    holdSpell(id, check) {
        const soon = !check.ok && check.cooldown !== undefined && check.cooldown <= this.BUFFER;
        const midWindup = check.ok && this.phase() === 'windup';
        if (!soon && !midWindup) return false;
        this.pendingSpell = id;
        this.spellLeft = midWindup ? 0.6 : this.BUFFER + 0.05;
        return true;
    },

    // the forward drive of the strike frames: a quick start and a soft stop, and never through whoever is in front
    lunge(dt) {
        const s = this.swing();
        if (!s) { this.lunged = 0; return; }
        const f = s.time / Math.max(0.01, s.duration), from = 0.2, to = this.RECOVERY_AT - 0.1;
        const k = Math.max(0, Math.min(1, (f - from) / (to - from))), c = Math.max(0, Math.min(1, (f - 0.6) / 0.3));
        // then the feet come up under the body as it recovers, so the ground gained is kept, not sprung back from
        const want = (s.step === 3 ? 0.85 : 0.5) * (1 - (1 - k) * (1 - k)) + 0.22 * c * c * (3 - 2 * c);
        if (s.time < (this.lastTime ?? 0) || s.step !== this.lastStep) this.lunged = 0;
        this.lastTime = s.time; this.lastStep = s.step;
        let go = want - this.lunged;
        this.lunged = want;
        // a gun is fired from where you stand
        if (go <= 0 || !GameState.onGround || /crossbow|rifle/.test(World3D?.playerKinematics?.state?.weaponType || '')) return;
        const h = GameState.heading, fx = Math.sin(h), fz = Math.cos(h);
        if (typeof FXDirector !== 'undefined') for (const { e } of FXDirector.foes(GameState.x, GameState.z, 4)) {
            const dx = e.x - GameState.x, dz = e.z - GameState.z, along = dx * fx + dz * fz;
            if (along > 0 && Math.abs(dx * fz - dz * fx) < 1) go = Math.min(go, Math.max(0, along - 1.3));
        }
        const stretch = TileGrid5x5.roadStretch(GameState.x, GameState.z);
        GameState.x += fx * go / stretch; GameState.z += fz * go / stretch;
    },

    landed(impact) { this.squashVel -= Math.min(1, impact) * 1.6; },

    // a shove with a gun: whoever is close in front is driven back over a fifth of a second
    shoved: [],
    shove(dt) {
        const s = World3D?.playerKinematics?.state?.shove;
        if (s?.active && !s.hit && s.time >= 0.18) {
            s.hit = true;
            if (canSpendStamina(12) && typeof FXDirector !== 'undefined') {
                spendStamina(12, 0.55);
                const h = GameState.heading, fx = Math.sin(h), fz = Math.cos(h);
                let landed = false;
                for (const f of FXDirector.foes(GameState.x, GameState.z, 2.4)) {
                    const dx = f.e.x - GameState.x, dz = f.e.z - GameState.z, d = Math.hypot(dx, dz) || 1;
                    if ((dx * fx + dz * fz) / d < 0.5) continue;
                    const far = 1.8 / (FXDirector.MASS[f.kind] || 1);
                    this.shoved.push({ e: f.e, x: fx * far, z: fz * far, left: 0.2 });
                    FXDirector.glow(FXDirector.meshOf(f), 0xffffff, 0.12);
                    landed = true;
                }
                if (landed) World3D._hitStopTimer = Math.max(World3D._hitStopTimer || 0, 0.05);
                BetaSFX.playSwing?.(0.7, true);
            }
        }
        const guest = typeof Coop !== 'undefined' && Coop.guest();
        this.shoved = this.shoved.filter((p) => {
            const k = Math.min(dt, p.left) / 0.2;
            if (!guest) { p.e.x += p.x * k; p.e.z += p.z * k; }
            return (p.left -= dt) > 0;
        });
    },

    step(dt) {
        this.shove(dt);
        if (this.pendingSpell) {
            this.spellLeft -= dt;
            const check = ItemAndMagicCatalog.canCastSpell(ensurePlayerLoadout(), this.pendingSpell);
            if (check.ok && this.phase() !== 'windup') { const id = this.pendingSpell; this.pendingSpell = null; castPlayerSpell(id); }
            else if (this.spellLeft <= 0) this.pendingSpell = null;
        }
        // lean into a turn, the more the faster you go
        const h = GameState.heading || 0, turn = Math.atan2(Math.sin(h - this.lastHeading), Math.cos(h - this.lastHeading)) / Math.max(0.001, dt);
        this.lastHeading = h;
        const speed = Math.hypot(GameState.vx || 0, GameState.vz || 0);
        const busy = this.swing() || World3D?.playerKinematics?.state?.dodge?.active || !GameState.onGround;
        const want = busy ? 0 : Math.max(-0.14, Math.min(0.14, turn * speed * 0.0045));
        this.bank += (want - this.bank) * (1 - Math.exp(-9 * dt));
        // a critically damped spring back from a landing
        this.squashVel += (-150 * this.squash - 24 * this.squashVel) * Math.min(dt, 0.033);
        this.squash += this.squashVel * Math.min(dt, 0.033);
    },

    // after the body has been posed for this frame
    pose() {
        const model = World3D?.playerKinematics?.state?.glbTarget?.model;
        if (!model) return;
        if (this.base?.model !== model) this.base = { model, z: model.rotation.z, y: model.scale.y };
        // the lean and the dip move the hand, so whatever it holds goes with it
        const kin = World3D.playerKinematics, rig = kin.rig;
        const held = [rig?.twoHandWeaponRoot, rig?.oneHandWeaponRoot].find((r) => r?.visible);
        let hand = this.base.hand;
        if (hand === undefined) { hand = null; model.traverse((n) => { if (!hand && n.isBone && /^r(ight)?_?hand$/i.test(n.name)) hand = n; }); this.base.hand = hand; }
        const carry = held && hand && !kin.state.swordIsSheathed;
        const before = carry ? (model.updateMatrixWorld(true), hand.getWorldPosition(new THREE.Vector3())) : null;
        model.rotation.z = this.base.z - this.bank * Math.cos(model.rotation.y);
        model.scale.y = this.base.y * (1 + Math.max(-0.09, Math.min(0.04, this.squash)));
        if (carry) { model.updateMatrixWorld(true); held.position.add(hand.getWorldPosition(new THREE.Vector3()).sub(before)); }
    }
};
if (typeof window !== 'undefined') window.Combat = Combat;
