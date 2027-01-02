// Knockout and death, after Kenshi. Two pools. Health is how tough you are: run out of it and you drop
// unconscious, and until it comes back you fall to anything and recover slowly. Blood is your life:
// wounds and severed limbs drain it, and only an empty body dies. A stump never closes by itself;
// somebody has to bandage it (your companion, a city guard, a friend).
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
    convoyAt(x, z, within = 18) { return this.caravans().find((c) => !c.isKO && this.strength(c) > 0 && Math.hypot(c.x - x, c.z - z) < within) || null; },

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
                    let x = c.x + s.x * cos + s.z * sin, z = c.z - s.x * sin + s.z * cos;
                    const from = Math.hypot(x - c.x, z - c.z);
                    if (Raid.duel?.c === c && from < 9) { x = c.x + (x - c.x) * 9 / from; z = c.z + (z - c.z) * 9 / from; }
                    at.position.set(x, World3D.sampleGroundHeight?.(x, z) || 0, z);
                    at.rotation.y = h;
                    at.updateMatrix();
                    for (const m of Object.values(parts)) m.setMatrixAt(i, at.matrix);
                }
                for (const m of Object.values(parts)) { m.count = count; m.instanceMatrix.needsUpdate = true; }
            }
        }
    },

    // the cart itself: the player has to be standing at it
    cartAt(x, z) { return Raid.duel ? null : this.caravans().find((c) => !c.isKO && !GameState.ambushed?.[c.id] && Math.hypot(c.x - x, c.z - z) < 4) || null; },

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
    BLOOD: 100,
    STUMP_RATE: 0.5,        // blood a second from each unbandaged stump: a little over three minutes
    WOUND_RATE: 0.3,        // blood a second per point of open wound, which clots by itself
    STUMPS: ['L_ARM', 'R_ARM', 'L_LEG', 'R_LEG'],

    toughness() { return (typeof SkillEngine !== 'undefined' ? SkillEngine.getSkill('TOUGHNESS')?.points : 0) || 0; },
    out() { return Boolean(GameState.down || GameState.dead); },
    blood() { return GameState.blood ?? this.BLOOD; },
    stumps() { return Object.keys(GameState.stumps || {}); },
    bleeding() { return this.stumps().length > 0 || GameState.bleed > 0.05; },
    // knocked about or drained: easy to drop again, and slow to get wind and weapon back
    winded() { return GameState.hp < GameState.maxHp * 0.25 || this.blood() < this.BLOOD * 0.35; },
    staminaRate() { return this.winded() ? 0.35 : 1; },
    swingDrag(duration) { return this.winded() ? duration * 0.8 : 0; },

    hurt(damage, relentless = false, by = '') {
        if (GuildHall.inside) return;        // whoever swung is in the street, and you are not
        if (typeof Armory !== 'undefined') damage = Armory.soften(damage);
        if (typeof Runecraft !== 'undefined') damage = Runecraft.absorb(damage);
        if (GameState.dead || !(damage > 0)) return;
        if (by) GameState.lastFoe = by;
        if (typeof Combat !== 'undefined') Combat.struck?.(damage, by);
        if (GameState.down) {
            // only a broken creature keeps tearing at the fallen, and what it takes is blood
            if (!relentless) return;
            GameState.blood = Math.max(0, this.blood() - damage * 0.25);
        } else {
            GameState.hp = Math.max(0, GameState.hp - damage);
        }
        GameState.bleed = Math.min(this.BLEED_CAP, (GameState.bleed || 0) + damage * this.BLEED_PER_DAMAGE);
        if (this.blood() <= 0) this.die();
        else if (!GameState.down && GameState.hp <= 0) this.knockOut();
        BetaUI?.syncHud?.();
    },

    // a limb has just come off
    lost(limbId) {
        if (!this.STUMPS.includes(limbId) || GameState.dead) return;
        (GameState.stumps ||= {})[limbId] = true;
        BetaUI?.toast?.('A limb is gone. The stump will not close on its own: get it bandaged.');
    },

    bandage(by = '', stumps = true) {
        const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
        const open = this.stumps();
        pk?.cauterizeLimbs?.();
        // a dressed wound on a whole limb can open again later
        for (const [k, slot] of Object.entries(pk?.state?.damage?.limbs || {})) if (!slot.severed) slot.cauterized = false;
        if (stumps) GameState.stumps = {};
        else for (const k of open) { const slot = pk?.state?.damage?.limbs?.[k]; if (slot) slot.bleeding = 3.5; }
        GameState.bleed = 0;
        GameState.bleedingLimbs = 0;
        if (by) BetaUI?.toast?.(`${by} binds your wounds. The bleeding stops.`);
        BetaUI?.syncHud?.();
    },

    // toughness adds to the health pool, on top of whatever levels have given
    harden() {
        const bonus = Math.round(this.toughness() * 1.5), had = GameState.toughHp || 0;
        if (bonus === had) return;
        GameState.maxHp += bonus - had;
        if (!GameState.down) GameState.hp = Math.max(0, Math.min(GameState.maxHp, GameState.hp + Math.max(0, bonus - had)));
        GameState.toughHp = bonus;
        if (typeof World3D !== 'undefined') World3D._luState = null;
    },

    // a saved game remembers a missing limb; the body is rebuilt to match
    remember() {
        const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
        if (!pk?.state?.damage?.limbs || this.remembered === pk) return;
        this.remembered = pk;
        for (const k of this.STUMPS) {
            if ((GameState.limbs?.[k] ?? 100) > -100 || pk.state.damage.limbs[k]?.severed) continue;
            pk.severLimb(k, { cauterized: !GameState.stumps?.[k], scene: null });
        }
    },

    // the body on screen is missing what the rules say is missing
    show() {
        const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
        const model = pk?.state?.glbTarget?.model;
        if (!model) return;
        if (this.shownModel !== model) {
            this.shownModel = model;
            this.bones = {};
            const NAMES = { L_ARM: /left_?arm$/i, R_ARM: /right_?arm$/i, L_LEG: /left_?up_?leg$/i, R_LEG: /right_?up_?leg$/i };
            model.traverse((n) => { if (n.isBone) for (const [k, re] of Object.entries(NAMES)) if (!this.bones[k] && re.test(n.name)) this.bones[k] = n; });
        }
        for (const [k, bone] of Object.entries(this.bones)) bone.scale.setScalar(pk.state.damage?.limbs?.[k]?.severed ? 0.001 : 1);
    },

    // who will see to you: a guard who is not after you, or your companion
    helper() {
        if (typeof WorldNodesSystem === 'undefined' || GuildHall.inside) return null;
        let best = null, bestD = 45;
        for (const a of WorldNodesSystem.actors) {
            const guard = (a.role === 'GUARD' || a.role === 'CASTLE_WARDEN') && !(GameState.heat > 0) && a.agenda !== 'PURSUE_CRIMINAL';
            if (!(guard || a.id === 'npc_companion') || a.isKO || a.containedIn || a.carriedBy) continue;
            const d = Math.hypot(a.x - GameState.x, a.z - GameState.z);
            if (d < bestD) { bestD = d; best = a; }
        }
        return best;
    },

    tend(dt) {
        const need = !GameState.dead && (this.stumps().length > 0 || (GameState.down && GameState.bleed > 0.05));
        if (!need) {
            this.release(dt);
            return;
        }
        // a friend standing over you
        const friend = typeof Coop !== 'undefined' && Coop.peers?.().find((p) => p.hp > 0 && !p.hall && Math.hypot(p.x - GameState.x, p.z - GameState.z) < 2.2);
        const a = friend ? null : this.helper();
        if (this.medic && this.medic !== a) this.release(0);
        let close = Boolean(friend);
        if (a) {
            if (!this.medic) { this.medic = a; a.tending = true; a.postX = a.x; a.postZ = a.z; BetaUI?.toast?.(`${a.name} is coming to help you.`); }
            close = this.walk(a, GameState.x, GameState.z, 1.5, dt);
        }
        this.binding = close ? (this.binding || 0) + dt : 0;
        if (this.binding >= 3) {
            this.binding = 0;
            this.bandage(friend ? friend.playerName || friend.name || 'Your friend' : a.name);
        }
    },

    walk(a, x, z, reach, dt) {
        const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz);
        if (d <= reach) return true;
        const go = Math.min(d - reach, 4 * dt);
        a.x += (dx / d) * go; a.z += (dz / d) * go;
        a.heading = Math.atan2(dx, dz);
        return d - go <= reach + 0.01;
    },

    // back to their post
    release(dt) {
        const a = this.medic;
        if (!a) return;
        this.binding = 0;
        if (dt && !this.walk(a, a.postX, a.postZ, 0.1, dt)) return;
        a.tending = false;
        this.medic = null;
    },

    knockOut() {
        if (this.out()) return;
        Object.assign(GameState, { down: true, downTime: 0, hp: 0, _moving: false, _sprinting: false, vx: 0, vz: 0 });
        Chronicle.note('knockout', { by: GameState.lastFoe });
        BetaUI?.toast?.('You are knocked unconscious.');
        if (typeof Spoils !== 'undefined') Spoils.robbed();
        SaveSystem?.save?.(true);
    },

    wake() {
        Object.assign(GameState, { down: false, downTime: 0, hp: Math.max(1, GameState.hp) });
        if (typeof SkillEngine !== 'undefined') SkillEngine.evolveInField?.('TOUGHNESS', 2);
        Chronicle.note('wake');
        BetaUI?.toast?.(this.stumps().length ? 'You come round, still bleeding. Find a guard or your companion.' : 'You come round, barely. Anything will put you down again.');
    },

    die() {
        if (GameState.dead) return;
        // the Bible's one exception: whoever dies starving and freezing rises as something else
        if (GameState.hunger <= 0 && GameState.warmth <= 0 && !GameState.wendigoForm && !GameState.vampire) {
            Feral.turn();
            Object.assign(GameState, { hp: Math.round(GameState.maxHp * 0.5), bleed: 0, blood: this.BLOOD, stumps: {}, hunger: 40, warmth: 40 });
            this.wake();
            BetaUI?.toast?.('Starved and frozen, you do not stay dead.');
            return;
        }
        this.release(0);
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
        this.harden();
        this.remember();
        this.show();
        if (!GameState.down && GameState.hp <= 0) this.knockOut();
        // ordinary wounds clot in time, sooner for the hardened; a stump does not
        GameState.bleed = Math.max(0, (GameState.bleed || 0) - (0.06 + tough * 0.001) * dt);
        let scrapes = 0;
        for (const [k, slot] of Object.entries((typeof World3D !== 'undefined' && World3D.playerKinematics?.state?.damage?.limbs) || {})) {
            if (slot.severed || !slot.bleeding) continue;
            scrapes += slot.bleeding;
            slot.bleeding = Math.max(0, slot.bleeding - 0.15 * dt);
        }
        // a staunching draught slows what a stump loses; only a bandage closes it
        const slow = GameState.staunch > 0 ? 0.4 : 1;
        GameState.staunch = Math.max(0, (GameState.staunch || 0) - dt);
        const drain = (GameState.bleed * this.WOUND_RATE + this.stumps().length * this.STUMP_RATE + Math.min(4, scrapes) * 0.05) * slow;
        const blood = this.blood();
        GameState.blood = drain > 0 ? Math.max(0, blood - drain * dt) : Math.min(this.BLOOD, blood + 0.25 * dt);
        if (GameState.blood <= 0) { this.die(); return; }
        this.tend(dt);
        if (GameState.down) {
            GameState.downTime += dt;
            if (GameState.downTime > Math.max(6, 14 - tough * 0.1)) this.wake();
        } else if (!drain && GameState.hp < GameState.maxHp * 0.3) {
            GameState.hp = Math.min(GameState.maxHp, GameState.hp + (0.8 + tough * 0.02) * dt);
        }
        if (drain || GameState.down || blood < this.BLOOD) BetaUI?.syncHud?.();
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
        const share = Math.max(0, Math.min(1, this.blood() / this.BLOOD));
        el.children[0].textContent = dead ? 'YOU HAVE DIED' : 'UNCONSCIOUS';
        el.children[1].textContent = dead ? `Day ${GameState.day}.`
            : `${this.bleeding() ? 'Bleeding' : 'Recovering'} · ${Math.round(share * 100)}% of your blood left`;
    },

    boot() {
        if (typeof window === 'undefined') return;
        // the fallen do not act
        window.addEventListener('keydown', (e) => { if (this.out() && e.code !== 'Escape') e.stopImmediatePropagation(); }, true);
    }
};
