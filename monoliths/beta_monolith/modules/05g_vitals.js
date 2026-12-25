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
// No village has ever been lost, so the convoys are the best guarded thing in the world and each
// village holds a week in reserve. Deliveries only fail if someone gets through all two hundred guards.
const Fuel = {
    CRATE_DAYS: 7,      // one crate keeps a barrier up for a week
    MOST_DAYS: 14,     // this week's crate and one in reserve
    // two hundred elite guards march with every fuel convoy
    FORCE: { arms: 10, ranged: 80, sword: 70, spear: 40 },
    NAMES: { arms: 'Man-at-Arms', ranged: 'Convoy Archer', sword: 'Convoy Swordsman', spear: 'Convoy Spearman' },

    caravans() { return WorldNodesSystem.actors.filter((a) => a.role === 'CARAVAN' && a.route); },
    guard(c) { return ((GameState.convoyGuard ||= {})[c.id] ||= { ...this.FORCE }); },
    strength(c) { return Object.values(this.guard(c)).reduce((n, v) => n + v, 0); },

    // the convoy whose column (x, z) is in or against
    convoyAt(x, z) { return this.caravans().find((c) => !c.isKO && this.strength(c) > 0 && Math.hypot(c.x - x, c.z - z) < 18) || null; },

    // a blow at the column meets one of the guard: elite, so most are turned aside
    strike(c, dmg, roll = Math.random()) {
        const g = this.guard(c);
        const type = ['spear', 'sword', 'arms', 'ranged'].find((t) => g[t] > 0);
        c.alarm = 30;
        const actor = { id: `${c.id}_${type}`, name: this.NAMES[type], x: c.x, z: c.z, maxHp: 260, hp: 260 - (c.wound || 0) };
        if (roll > 0.15) return { hit: true, blocked: true, partial: false, knockedOut: false, damage: 0, actor };
        c.wound = (c.wound || 0) + dmg;
        const fell = c.wound >= 260;
        if (fell) { g[type]--; c.wound = 0; }
        actor.hp = fell ? 0 : 260 - c.wound;
        return { hit: true, blocked: false, partial: false, knockedOut: fell, damage: dmg, actor };
    },

    // archers shoot from the column, the rest close with whoever reaches it
    defend(c, dt, px, pz) {
        if (!(c.alarm > 0)) return;
        if (Vitals.out()) { c.alarm = 0; return; }
        c.alarm -= dt;
        const d = Math.hypot(px - c.x, pz - c.z), g = this.guard(c);
        c.volley = Math.max(0, (c.volley || 0) - dt);
        c.blow = Math.max(0, (c.blow || 0) - dt);
        if (d < 60 && g.ranged && !c.volley) {
            c.volley = 1.6;
            Vitals.hurt(Math.ceil(24 * g.ranged / this.FORCE.ranged), false, 'the convoy archers');
        }
        if (d < 18 && g.sword + g.spear + g.arms && !c.blow) {
            c.blow = 0.9;
            Vitals.hurt(22, false, 'the convoy guard');
        }
    },

    ambush(actor) {
        if (actor?.role !== 'CARAVAN' || this.strength(actor) > 0) return;
        (GameState.ambushed ||= {})[actor.id] = true;
    },

    // files and ranks around the cart: spears outermost, then swords, archers inside, men-at-arms at the cart
    slots() {
        if (this._slots) return this._slots;
        const all = [];
        for (let r = 0; r < 21; r++) for (let f = 0; f < 10; f++) {
            const x = (f - 4.5) * 1.5, z = (r - 10) * 1.5;
            if (Math.abs(x) < 2 && Math.abs(z) < 2.5) continue;   // the cart itself
            all.push({ x, z, out: Math.max(Math.abs(x) / 7, Math.abs(z) / 15) });
        }
        all.sort((a, b) => b.out - a.out);
        const spear = all.splice(0, 40), sword = all.splice(0, 70), arms = all.splice(all.length - 10, 10);
        return (this._slots = { spear, sword, arms, ranged: all.slice(0, 80) });
    },

    // simple figures, one draw call a part, so two hundred cost little
    figures(c) {
        const col = (this._cols ||= {});
        if (col[c.id]) return col[c.id];
        const part = (geo, color) => {
            const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color }), 80);
            m.frustumCulled = false;
            World3D.scene.add(m);
            return m;
        };
        const set = {};
        const kit = { arms: [0xb8bcc4, 0.12, 1.5, 0.04], ranged: [0x4d6b3a, 0.05, 1.3, 0.05], sword: [0x7a3b32, 0.07, 1.0, 0.03], spear: [0x35507a, 0.05, 2.6, 0.05] };
        for (const [type, [color, w, len, deep]] of Object.entries(kit)) {
            set[type] = {
                body: part(new THREE.CylinderGeometry(0.24, 0.18, 1.45, 7).translate(0, 0.72, 0), color),
                head: part(new THREE.SphereGeometry(0.16, 8, 6).translate(0, 1.62, 0), 0xc9a183),
                arm: part(new THREE.BoxGeometry(w, len, deep).translate(0.34, 0.35 + len / 2, 0), type === 'ranged' ? 0x6b4a2a : 0xd4d8de)
            };
        }
        return (col[c.id] = set);
    },

    march() {
        if (!World3D?.scene) return;
        const slots = this.slots(), at = (this._at ||= new THREE.Object3D());
        for (const c of this.caravans()) {
            const near = Math.hypot(c.x - GameState.x, c.z - GameState.z) < 250;
            if (!near && !this._cols?.[c.id]) continue;
            const set = this.figures(c), g = this.guard(c);
            const h = c.heading || 0, cos = Math.cos(h), sin = Math.sin(h);
            for (const [type, parts] of Object.entries(set)) {
                const count = near ? g[type] : 0;
                for (let i = 0; i < count; i++) {
                    const s = slots[type][i];
                    const x = c.x + s.x * cos + s.z * sin, z = c.z - s.x * sin + s.z * cos;
                    at.position.set(x, World3D.sampleGroundHeight?.(x, z) || 0, z);
                    at.rotation.y = h;
                    at.updateMatrix();
                    for (const m of Object.values(parts)) m.setMatrixAt(i, at.matrix);
                }
                for (const m of Object.values(parts)) { m.count = count; m.instanceMatrix.needsUpdate = true; }
            }
        }
    },

    // stealing what they cannot spare: almost hopeless, a little less so for a shadow working at night
    odds() {
        const stealth = SkillEngine.getSkill('STEALTH')?.points || 0;
        const night = GameState.clock >= 19 || GameState.clock < 5;
        return (0.005 + 0.045 * Math.min(1, stealth / 200)) * (night ? 2 : 1);
    },

    caught(by) {
        GameState.heat = Math.min(600, GameState.heat + 200);
        GameState.heatCheckpoint = Math.max(GameState.heatCheckpoint, GameState.heat);
        Vitals.hurt(Math.max(1, GameState.hp + 1), false, by);   // beaten down, not killed
    },

    // every crate a village has
    heist(id, roll = Math.random()) {
        const s = CHAINED_SETTLEMENTS_20.find((x) => x.id === id);
        if (!s || id === 'aethel' || this.down(id)) return { ok: false, tried: false };
        if (roll >= this.odds()) { this.caught(`the store guard of ${s.seat}`); return { ok: false, tried: true }; }
        const crates = Math.ceil(this.stock()[id] / this.CRATE_DAYS);
        this.stock()[id] = 0;
        GameState.fuel += crates;
        GameState.heat = GameState.heatCheckpoint = 600;
        Chronicle.note('heist', { name: s.seat });
        this.tell(`You took every crate ${s.seat} had. Its barrier has gone out.`);
        return { ok: true, tried: true, crates };
    },

    // the cart itself: the player has to be standing at it
    cartAt(x, z) { return this.caravans().find((c) => !c.isKO && !GameState.ambushed?.[c.id] && Math.hypot(c.x - x, c.z - z) < 4) || null; },

    robCart(roll = Math.random()) {
        const c = this.cartAt(GameState.x, GameState.z);
        if (!c) return false;
        if (roll >= this.odds()) { c.alarm = 30; this.caught('the convoy guard'); return true; }
        const crates = c.route.filter((id) => id !== 'aethel').length;
        (GameState.ambushed ||= {})[c.id] = true;
        GameState.fuel += crates;
        GameState.heat = GameState.heatCheckpoint = 600;
        Chronicle.note('heist', { name: `${c.name}'s convoy` });
        this.tell(`You emptied the convoy: ${crates} crates. Its villages get nothing this week.`);
        return true;
    },

    // who gets nothing this week
    blocked() {
        const out = {};
        for (const c of this.caravans()) {
            if (!GameState.ambushed?.[c.id]) continue;
            this.tell(`${c.name}'s convoy was taken. Its villages get no fuel this week.`);
            for (const id of c.route) if (id !== 'aethel') out[id] = true;
        }
        GameState.ambushed = {};
        GameState.convoyGuard = {};   // the fallen are replaced at the depot
        return out;
    },

    stock() {
        if (!GameState.villageFuel) GameState.villageFuel = Object.fromEntries(CHAINED_SETTLEMENTS_20.map((s) => [s.id, this.MOST_DAYS]));
        return GameState.villageFuel;
    },

    days(id) { return id === 'aethel' ? this.MOST_DAYS : (this.stock()[id] ?? this.MOST_DAYS); },
    down(id) { return this.days(id) <= 0; },
    standing() { return CHAINED_SETTLEMENTS_20.filter((s) => !this.down(s.id)); },

    // once a day: burn a day's fuel, and on the seventh day the Crown's crates come in
    daily() {
        const stock = this.stock();
        GameState.fuelClock = (GameState.fuelClock || 0) + 1;
        const delivery = GameState.fuelClock % 7 === 0;
        const missed = delivery ? this.blocked() : {};
        for (const s of CHAINED_SETTLEMENTS_20) {
            if (s.id === 'aethel') continue;
            const was = stock[s.id];
            stock[s.id] = Math.max(0, was - 1);
            if (delivery && !missed[s.id]) stock[s.id] = this.MOST_DAYS;   // the Crown fills the reserve too
            if (was > 0 && stock[s.id] <= 0) this.tell(`The barrier at ${s.seat} has gone out: no fuel.`);
            else if (was <= 0 && stock[s.id] > 0) this.tell(`The Crown's fuel reached ${s.seat}. Its barrier is up again.`);
        }
    },

    // only the reserve can be taken: a village never gives up what it needs to reach the next delivery
    take(id) {
        const stock = this.stock();
        const toDelivery = 7 - ((GameState.fuelClock || 0) % 7);
        if (id === 'aethel' || stock[id] - this.CRATE_DAYS < toDelivery) return false;
        stock[id] -= this.CRATE_DAYS;
        return true;
    },

    tell(msg) {
        NavigationAgendaSystem?.logFeed?.(msg);
        BetaUI?.toast?.(msg);
    },

    // a dry village shows no dome
    show() {
        this.march();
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
