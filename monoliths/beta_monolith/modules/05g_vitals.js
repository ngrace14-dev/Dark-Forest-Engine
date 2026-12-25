// Knockout and death, after Kenshi. Running out of vitae drops you unconscious; it does not kill.
// Death needs far more: wounds that keep coming while you lie there, or bleeding out after them.
// It is permanent. Only a broken creature keeps tearing at the fallen (Design Bible BQ).
const Vitals = {
    BLEED_PER_DAMAGE: 0.02, BLEED_CAP: 2.5,

    toughness() { return (typeof SkillEngine !== 'undefined' ? SkillEngine.getSkill('TOUGHNESS')?.points : 0) || 0; },
    // how far below nothing a body can go and still live
    deathAt() { return -Math.round((GameState.maxHp || 100) * (0.6 + this.toughness() / 250)); },
    out() { return Boolean(GameState.down || GameState.dead); },

    hurt(damage, relentless = false, by = '') {
        if (GameState.dead || !(damage > 0)) return;
        if (by) GameState.lastFoe = by;
        if (GameState.down) {
            if (!relentless) return;
            GameState.hp -= damage;
        } else {
            // the blow that drops you cannot also be the one that kills you
            GameState.hp = Math.max(0, GameState.hp - damage);
        }
        GameState.bleed = Math.min(this.BLEED_CAP, (GameState.bleed || 0) + damage * this.BLEED_PER_DAMAGE);
        if (!GameState.down && GameState.hp <= 0) this.knockOut();
        else if (GameState.hp <= this.deathAt()) this.die();
        BetaUI?.syncHud?.();
    },

    knockOut() {
        if (this.out()) return;
        Object.assign(GameState, { down: true, downTime: 0, hp: Math.min(0, GameState.hp), _moving: false, _sprinting: false, vx: 0, vz: 0 });
        Chronicle.note('knockout', { by: GameState.lastFoe });
        BetaUI?.toast?.('You are knocked unconscious.');
        SaveSystem?.save?.(true);
    },

    wake() {
        Object.assign(GameState, { down: false, downTime: 0 });
        if (typeof SkillEngine !== 'undefined') SkillEngine.evolveInField?.('TOUGHNESS', 2);
        Chronicle.note('wake');
        BetaUI?.toast?.('You come round. Find rest before you fight again.');
    },

    die() {
        if (GameState.dead) return;
        // the Bible's one exception: whoever dies starving and freezing rises as something else
        if (GameState.hunger <= 0 && GameState.warmth <= 0 && !GameState.wendigoForm) {
            Object.assign(GameState, { wendigoForm: true, wendigoKillsNeeded: 3, hp: Math.round(GameState.maxHp * 0.5), bleed: 0, hunger: 40, warmth: 40 });
            this.wake();
            BetaUI?.toast?.('Starved and frozen, you do not stay dead.');
            return;
        }
        Object.assign(GameState, { dead: true, down: true, bleed: 0 });
        Chronicle.note('death', { by: GameState.lastFoe, near: this.nearest() });
        GameState.lifeStory = Chronicle.story();   // kept with the save, so it can be read again
        SaveSystem?.saveDeath?.();
        this.hud();
        if (typeof document !== 'undefined') setTimeout(() => Chronicle.show(), 2500);
    },

    nearest() {
        const p = WorldMapView.places().map((q) => ({ name: q.name, d: Math.hypot(q.x - GameState.x, q.z - GameState.z) })).sort((a, b) => a.d - b.d)[0];
        return p && p.d < 900 ? (p.name === 'Obsidian Citadel' ? 'the Obsidian Citadel' : p.name) : '';
    },

    step(dt) {
        this.sinceLook = (this.sinceLook || 0) + dt;
        if (this.sinceLook >= 1) { this.sinceLook = 0; Chronicle.watch(); }
        if (GameState.dead) { this.hud(); return; }
        const tough = this.toughness();
        if (!GameState.down && GameState.hp <= 0) this.knockOut();
        // wounds close by themselves in time, sooner for the hardened
        GameState.bleed = Math.max(0, (GameState.bleed || 0) - (0.06 + tough * 0.001) * dt);
        if (GameState.down) {
            GameState.downTime += dt;
            if (GameState.bleed > 0.05) GameState.hp -= GameState.bleed * dt;
            else GameState.hp += (1.2 + tough * 0.01) * dt;
            if (GameState.hp <= this.deathAt()) this.die();
            else if (GameState.hp >= GameState.maxHp * 0.12 && GameState.downTime > 8) this.wake();
            BetaUI?.syncHud?.();
        }
        this.hud();
    },

    hud() {
        if (typeof document === 'undefined') return;
        let el = document.getElementById('vitals-screen');
        if (!this.out()) { if (el) el.style.display = 'none'; return; }
        if (!el) {
            el = document.createElement('div');
            el.id = 'vitals-screen';
            el.innerHTML = '<div style="font-size:26px;letter-spacing:6px"></div><div style="margin-top:8px;font-size:14px"></div>';
            document.body.appendChild(el);
        }
        const dead = Boolean(GameState.dead);
        el.style.cssText = `position:fixed;inset:0;z-index:${dead ? 75 : 25};display:flex;flex-direction:column;align-items:center;justify-content:${dead ? 'center' : 'flex-end'};padding-bottom:${dead ? 0 : '130px'};color:#f4efe2;font-family:Cinzel,Georgia,serif;text-shadow:0 1px 4px #000;pointer-events:none;background:${dead ? 'rgba(8,4,4,.93)' : 'radial-gradient(transparent 35%,rgba(30,0,0,.75))'}`;
        const share = Math.max(0, Math.min(1, (GameState.hp - this.deathAt()) / -this.deathAt()));
        el.children[0].textContent = dead ? 'YOU HAVE DIED' : 'UNCONSCIOUS';
        el.children[1].textContent = dead ? `Day ${GameState.day}.`
            : `${GameState.bleed > 0.05 ? 'Bleeding' : 'Recovering'} · ${Math.round(share * 100)}% of the way from death`;
    },

    boot() {
        if (typeof window === 'undefined') return;
        // the fallen do not act
        window.addEventListener('keydown', (e) => { if (this.out() && e.code !== 'Escape') e.stopImmediatePropagation(); }, true);
    }
};
