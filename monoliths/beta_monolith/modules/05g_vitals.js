// Knockout and death, after Kenshi. Running out of vitae drops you unconscious; it does not kill.
// Death needs far more: wounds that keep coming while you lie there, or bleeding out after them.
// It is permanent. Only a broken creature keeps tearing at the fallen (Design Bible BQ).
// Two branches that never cross. Whoever dies starving and freezing rises feral (a monster) and,
// fed steadily for four Shifts, becomes a berserker. Whoever starves and does not die becomes a
// vampire (a hybrid): it keeps its mind, is half again as strong, and can feed on corpses.
const Feral = {
    VAMPIRE: 1.5,
    STARVE_DAYS: 14,        // placeholder: days at empty without dying before the change
    BARRIER_WEAKENS: 8,     // after this day of the Shift a hybrid can cross a barrier
    CORPSE_FOOD: 40,
    HEALTH: 2.5, SPEED: 1.25, VS_MONSTERS: 0.6, VS_PEOPLE: 1.5,
    BERSERK_DAYS: 4 * 14,   // four Shifts
    FAST_DAYS: 3,           // go longer than this unfed and the count starts again

    // the day count restarts every Shift, so anything timed across Shifts counts from the start
    today() { return GameState.shiftCount * 14 + GameState.day; },

    turnVampire() {
        Object.assign(GameState, { vampire: true, starveSince: 0, maxHp: Math.round(GameState.maxHp * this.VAMPIRE), hp: Math.round(GameState.hp * this.VAMPIRE) });
        if (typeof World3D !== 'undefined') World3D._luState = null;
        Chronicle.note('vampire');
        BetaUI?.toast?.('You should have starved to death. Instead, you thirst.');
    },

    hunger() {
        if (GameState.vampire || GameState.wendigoForm || GameState.hunger > 0) { GameState.starveSince = 0; return; }
        if (!GameState.starveSince) GameState.starveSince = this.today();
        else if (this.today() - GameState.starveSince >= this.STARVE_DAYS) this.turnVampire();
    },

    corpse() {
        if (!GameState.vampire) return null;
        return HostileThreatsSystem.threats.find((t) => t.hp <= 0 && !t.eaten && Math.hypot(t.x - GameState.x, t.z - GameState.z) < 4) || null;
    },

    eat() {
        const body = this.corpse();
        if (!body) return false;
        body.eaten = true;
        GameState.hunger = Math.min(100, GameState.hunger + this.CORPSE_FOOD);
        BetaUI?.toast?.(`You feed on ${body.name}.`);
        return true;
    },

    mayCross(barrierDown) {
        if (!GameState.vampire && !GameState.wendigoForm) return true;
        return ActorCategorySystem.evaluateBarrierPermission({ isPlayer: true, wendigoForm: GameState.wendigoForm, vampire: GameState.vampire,
            shiftDay: GameState.day, barrierDown }).allowed;
    },

    // turned away at the barrier, however they came at it (on foot, a dash, a blink)
    holdAtBarrier() {
        const cfgs = typeof EMBEDDED_SETTLEMENT_LAYOUTS !== 'undefined' ? (EMBEDDED_SETTLEMENT_LAYOUTS.settlements || {}) : null;
        const inside = ActorCategorySystem.isPointInsideSettlementBarrier(GameState.x, GameState.z, Fuel.standing(), cfgs).inside;
        const was = this.outside;
        if (inside && !this.mayCross(false) && was && Math.hypot(GameState.x - was.x, GameState.z - was.z) < 40) {
            Object.assign(GameState, { x: was.x, z: was.z, vx: 0, vz: 0, _dashTimer: 0 });
            if (!this.warned || performance.now() - this.warned > 4000) {
                this.warned = performance.now();
                BetaUI?.toast?.(GameState.vampire ? 'The barrier holds you out until it weakens, after day 8 of the Shift.' : 'The barrier will not let a monster through.');
            }
            return;
        }
        this.outside = inside ? null : { x: GameState.x, z: GameState.z };
    },

    turn() {
        Object.assign(GameState, { wendigoForm: true, berserker: false, feralSince: 0, lastFed: 0, maxHp: Math.round(GameState.maxHp * this.HEALTH) });
        if (typeof World3D !== 'undefined') World3D._luState = null;   // levels build on the new health
    },

    damage(dmg, monster) {
        if (GameState.vampire) return Math.round(dmg * this.VAMPIRE);
        return GameState.wendigoForm ? Math.round(dmg * (monster ? this.VS_MONSTERS : this.VS_PEOPLE)) : dmg;
    },

    speed() { return GameState.vampire ? this.VAMPIRE : GameState.wendigoForm ? this.SPEED : 1; },

    name() { return GameState.vampire ? 'VAMPIRE' : GameState.berserker ? 'BERSERKER WENDIGO' : 'FERAL WENDIGO'; },

    feed() {
        if (!GameState.wendigoForm || GameState.berserker) return;
        const day = this.today();
        if (!GameState.feralSince || day - GameState.lastFed > this.FAST_DAYS) GameState.feralSince = day;
        GameState.lastFed = day;
        if (day - GameState.feralSince < this.BERSERK_DAYS) return;
        GameState.berserker = true;
        Chronicle.note('berserker');
        BetaUI?.toast?.('Four Shifts of feeding. You are a berserker now.');
    }
};

// Every barrier burns fuel, and the Crown delivers it each week. A village that runs dry has no
// barrier until the next crate arrives. The Capital makes the fuel, so it never runs out.
// A delivery can fail two ways: the Crown withholds it from a House that defies it, or the
// caravan carrying it is ambushed.
const Fuel = {
    CRATE_DAYS: 7,      // one crate keeps a barrier up for a week
    MOST_DAYS: 14,
    DEFY_CHANCE: 0.04,      // each week, a House falls short of its obedience quota
    AMBUSH_CHANCE: 0.08,    // each week, a caravan is taken on the road
    HARBOURING_HEAT: 250,   // backing a House while this wanted makes it defiant too

    caravans() { return WorldNodesSystem.actors.filter((a) => a.role === 'CARAVAN' && a.route); },

    ambush(actor) {
        if (actor?.role !== 'CARAVAN') return;
        (GameState.ambushed ||= {})[actor.id] = true;
    },

    defiant(id, rand = Math.random) {
        const harbouring = GuildAndPoliticsSystem.patronHouseId === id && GameState.heat >= this.HARBOURING_HEAT;
        return harbouring || rand() < this.DEFY_CHANCE;
    },

    // who gets nothing this week, and why
    blocked(rand = Math.random) {
        const out = {};
        for (const c of this.caravans()) {
            if (!GameState.ambushed?.[c.id] && rand() >= this.AMBUSH_CHANCE) continue;
            this.tell(`${c.name}'s caravan was ambushed. Its villages get no fuel this week.`, true);
            for (const id of c.route) if (id !== 'aethel') out[id] = 'ambush';
        }
        GameState.ambushed = {};
        for (const s of CHAINED_SETTLEMENTS_20) {
            if (s.id === 'aethel' || !this.defiant(s.id, rand)) continue;
            this.tell(`The Crown withholds fuel from ${s.seat}.`, true);
            out[s.id] = 'withheld';
        }
        return out;
    },

    stock() {
        if (!GameState.villageFuel) GameState.villageFuel = Object.fromEntries(CHAINED_SETTLEMENTS_20.map((s) => [s.id, this.CRATE_DAYS]));
        return GameState.villageFuel;
    },

    days(id) { return id === 'aethel' ? this.MOST_DAYS : (this.stock()[id] ?? this.CRATE_DAYS); },
    down(id) { return this.days(id) <= 0; },
    standing() { return CHAINED_SETTLEMENTS_20.filter((s) => !this.down(s.id)); },

    // once a day: burn a day's fuel, and on the seventh day the Crown's crates come in
    daily(rand = Math.random) {
        const stock = this.stock();
        GameState.fuelClock = (GameState.fuelClock || 0) + 1;
        const delivery = GameState.fuelClock % 7 === 0;
        const missed = delivery ? this.blocked(rand) : {};
        for (const s of CHAINED_SETTLEMENTS_20) {
            if (s.id === 'aethel') continue;
            const was = stock[s.id];
            stock[s.id] = Math.max(0, was - 1);
            if (delivery && !missed[s.id]) stock[s.id] = Math.min(this.MOST_DAYS, stock[s.id] + this.CRATE_DAYS);
            if (was > 0 && stock[s.id] <= 0) this.tell(`The barrier at ${s.seat} has gone out: no fuel.`);
            else if (was <= 0 && stock[s.id] > 0) this.tell(`The Crown's fuel reached ${s.seat}. Its barrier is up again.`);
        }
    },

    // taking a crate costs the village a week
    take(id) {
        if (id === 'aethel' || this.down(id)) return false;
        const stock = this.stock();
        stock[id] = Math.max(0, stock[id] - this.CRATE_DAYS);
        if (!stock[id]) this.tell(`The barrier at ${CHAINED_SETTLEMENTS_20.find((s) => s.id === id).seat} has gone out: no fuel.`);
        return true;
    },

    // quiet news goes to the world feed only
    tell(msg, quiet = false) {
        NavigationAgendaSystem?.logFeed?.(msg);
        if (!quiet) BetaUI?.toast?.(msg);
    },

    // a dry village shows no dome
    show() {
        for (const n of World3D?.houseNodes || []) {
            const up = !this.down(n.house.id);
            if (n.dome) n.dome.visible = up;
            if (n.barrierRing) n.barrierRing.visible = up;
        }
    }
};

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
        if (GameState.hunger <= 0 && GameState.warmth <= 0 && !GameState.wendigoForm && !GameState.vampire) {
            Feral.turn();
            Object.assign(GameState, { hp: Math.round(GameState.maxHp * 0.5), bleed: 0, hunger: 40, warmth: 40 });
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
