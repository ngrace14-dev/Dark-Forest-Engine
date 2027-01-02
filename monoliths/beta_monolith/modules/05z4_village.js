// A village a short walk from the Capital, and the trade between them: goods fetch different prices in each, crates
// are carried on your back, the road between is watched, and a hired hand will walk it with you.
const Village = {
    NAME: 'Fernmere',
    x: 470, z: 360, RADIUS: 34,
    ESCORT_COST: 25,
    // crates made for carrying: what they cost where they are made, what they fetch where they are wanted
    CARGO: {
        'salt sack': { from: 'capital', buy: 10, sell: 20 },
        'cloth bolt': { from: 'capital', buy: 16, sell: 30 },
        'honey cask': { from: 'village', buy: 14, sell: 26 },
        'fur bale': { from: 'village', buy: 18, sell: 34 }
    },
    // what each place pays for ordinary goods, against their common price
    WANTS: {
        capital: {},
        village: { 'iron ingot': 1.5, 'silver ingot': 1.3, 'travel ration': 1.4, 'herb salve': 1.5, 'blood tonic': 1.4, timber: 0.5, 'healing herbs': 0.5, pelt: 0.6, hide: 0.6 }
    },
    built: false, solid: [], pack: null,

    where() { return Math.hypot(GameState.x, GameState.z) < 340 ? 'capital' : Math.hypot(GameState.x - this.x, GameState.z - this.z) < this.RADIUS ? 'village' : null; },
    state() { return (GameState.trade ||= { day: -1, sold: {}, loaded: false, ambushed: false, escort: false, from: null }); },
    // every sale of a thing in one place makes the next one there worth a little less, until morning
    glut(town, kind) {
        const t = this.state(), today = Feral.today();
        if (t.day !== today) { t.day = today; t.sold = {}; }
        return t.sold[`${town}:${kind}`] || 0;
    },
    price(town, kind) {
        const c = this.CARGO[kind];
        const base = c ? (c.from === town ? c.buy * 0.7 : c.sell) : (GOODS[kind]?.price || 0) * (this.WANTS[town]?.[kind] || 1);
        return Math.max(1, Math.round(base * Math.max(0.5, 1 - 0.06 * this.glut(town, kind))));
    },
    sell(kind) {
        const town = this.where(), m = GameState.materials || {};
        let n = m[kind] || 0, paid = 0;
        if (!town || !n || !GOODS[kind]) return 0;
        const count = n;
        while (n-- > 0) { paid += this.price(town, kind); const t = this.state(); t.sold[`${town}:${kind}`] = (t.sold[`${town}:${kind}`] || 0) + 1; }
        m[kind] = 0;
        GameState.tallies += paid;
        // haulage teaches trade; shifting odds and ends teaches a little
        const c = this.CARGO[kind];
        LifeSkills.train('trading', c && c.from !== town ? count * 1.2 : Math.min(3, paid * 0.05), GOODS[kind].tier);
        BetaUI.toast(`Sold ${count} ${kind} for ${paid} tallies.`);
        return paid;
    },
    buy(kind) {
        const c = this.CARGO[kind];
        if (!c || this.where() !== c.from || GameState.tallies < c.buy || Vitals.out()) return false;
        GameState.tallies -= c.buy;
        const m = GameState.materials || (GameState.materials = {});
        m[kind] = (m[kind] || 0) + 1;
        const t = this.state();
        t.from = c.from; t.ambushed = false;
        BetaUI.toast(`You rope a ${kind} to your back.`);
        return true;
    },
    cargo() { return Object.keys(this.CARGO).reduce((s, k) => s + (GameState.materials?.[k] || 0), 0); },

    // ---- the hired hand ----
    hire() {
        const t = this.state();
        if (!this.where() || t.escort || GameState.tallies < this.ESCORT_COST) return false;
        GameState.tallies -= this.ESCORT_COST;
        t.escort = true; t.bound = this.where() === 'capital' ? 'village' : 'capital';
        this.escortActor();
        BetaUI.toast(`A road guard will walk with you to ${t.bound === 'village' ? this.NAME : 'the Capital'}.`);
        return true;
    },
    actor(id, name, role, x, z, like) {
        let a = WorldNodesSystem.getActor(id);
        if (!a) {
            a = { id, name, role, actorCategory: like?.actorCategory, presetId: like?.presetId, isHumanoid: true, houseId: 'wilds', stationary: true,
                x, z, hp: 140, maxHp: 140, isKO: false, bound: false, carriedBy: null, containedIn: null, inventory: {}, baseTallyReserve: 0 };
            WorldNodesSystem.actors.push(a);
        }
        return a;
    },
    escortActor() {
        const guard = WorldNodesSystem.actors.find((a) => a.role === 'GUARD');
        return this.actor('road_escort', 'Hired Road Guard', 'ESCORT', GameState.x + 1.5, GameState.z + 1.5, guard);
    },
    dismiss() {
        this.state().escort = false;
        const i = WorldNodesSystem.actors.findIndex((a) => a.id === 'road_escort');
        if (i >= 0) { World3D?.dropActorMesh?.('road_escort'); WorldNodesSystem.actors[i].x = 1e5; WorldNodesSystem.actors.splice(i, 1); }
    },
    guard(dt) {
        const t = this.state();
        if (!t.escort) return;
        const a = this.escortActor();
        if (this.where() === t.bound) { this.dismiss(); BetaUI.toast('Your road guard takes his leave.'); return; }
        const foe = Spoils.bandits().find((b) => Spoils.up(b) && Math.hypot(b.x - GameState.x, b.z - GameState.z) < 14);
        const [tx, tz, keep] = foe ? [foe.x, foe.z, 1.4] : [GameState.x, GameState.z, 2.2];
        const d = Math.hypot(tx - a.x, tz - a.z);
        // never left behind: a long way off, he has run to catch up
        if (d > 45) { a.x = GameState.x - 2; a.z = GameState.z - 2; return; }
        a.isMoving = d > keep;
        if (d > keep) { const s = Math.min(d - keep, 4.4 * dt); a.x += (tx - a.x) / d * s; a.z += (tz - a.z) / d * s; a.heading = Math.atan2(tx - a.x, tz - a.z); }
        a.swing = Math.max(0, (a.swing || 0) - dt);
        if (foe && d < 2.4 && a.swing <= 0) {
            a.swing = 1.6;
            foe.hp = Math.max(1, foe.hp - 16);
            World3D?.triggerImpactVfx?.({ x: foe.x, y: 0.8, z: foe.z }, 12);
            if (foe.hp <= foe.maxHp * 0.15) { foe.isKO = true; foe.ambushT = 0; BetaUI.toast(`Your road guard fells ${foe.name}.`); }
        }
    },

    // ---- the road ----
    // once a loaded trip, somebody may be waiting for it
    ambush(dt) {
        const t = this.state(), here = this.where();
        for (const b of Spoils.bandits()) if (b.ambushT > 0) b.ambushT = Math.max(0, b.ambushT - dt);
        if (here) { if (here !== t.from) t.ambushed = false; return; }
        if (!this.cargo() || t.ambushed || GameState.down) return;
        const fromCity = Math.hypot(GameState.x, GameState.z) - 340, fromHere = Math.hypot(GameState.x - this.x, GameState.z - this.z) - this.RADIUS;
        if (Math.min(fromCity, fromHere) < 55) return;
        t.ambushed = true;
        if (Math.random() < (t.escort ? 0.35 : 0.65)) this.spring();
    },
    spring() {
        const free = Spoils.bandits().filter((b) => Spoils.up(b));
        if (!free.length) return false;
        const b = free[Math.floor(Math.random() * free.length)];
        // ahead of you, toward where the crates are wanted, and off to one side
        const to = this.state().from === 'capital' ? { x: this.x, z: this.z } : { x: 0, z: 0 };
        const d = Math.hypot(to.x - GameState.x, to.z - GameState.z) || 1, ux = (to.x - GameState.x) / d, uz = (to.z - GameState.z) / d;
        Object.assign(b, { x: GameState.x + ux * 30 - uz * 9, z: GameState.z + uz * 30 + ux * 9, ambushT: 45, sated: 0, routed: false, tradeCooldown: 1 });
        BetaUI.toast('Somebody steps out onto the road ahead.');
        return true;
    },

    // ---- the place itself ----
    HOUSES: [['kit_house_tavern', -10, -7, 7, 0.5], ['kit_house_residential', 9, -8, 6, -0.6], ['kit_house_slate', -10, 8, 5.5, 2.2], ['kit_house_alchemist', 10, 7, 5.5, -2.3]],
    PROPS: [['cap_merchant_stall', 2, -4, 3.6, 0], ['kit_prop_cart', -5, 4, 2.6, 1.1], ['kit_prop_crates', 5, -2, 1.5, 0.3], ['kit_prop_barrels', -2, -5, 1.4, 0]],
    async build(world) {
        this.built = true;
        // the people are there at once; the houses arrive as they load
        const guard = WorldNodesSystem.actors.find((a) => a.role === 'GUARD'), merchant = WorldNodesSystem.actors.find((a) => a.role === 'MERCHANT');
        this.actor('village_trader', 'Ysolde, Fernmere Trader', 'FACTOR', this.x + 2, this.z - 1.8, merchant);
        this.actor('village_watch', 'Fernmere Watchman', 'WATCH', this.x - 4, this.z - 14, guard);
        const put = async ([kit, dx, dz, width, turn], solid) => {
            const piece = await world.loadKitMesh(kit, { width });
            if (!piece) return;
            const mesh = new THREE.Mesh(piece.geometry, piece.material);
            mesh.position.set(this.x + dx, 0, this.z + dz);
            mesh.rotation.y = turn;
            mesh.receiveShadow = true;
            world.scene.add(mesh);
            this.solid.push({ x: this.x + dx, z: this.z + dz, r: width * solid });
        };
        for (const h of this.HOUSES) await put(h, 0.46);
        for (const p of this.PROPS) await put(p, 0.35);
        const fire = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.1, 6), new THREE.MeshBasicMaterial({ color: 0xff9b32 }));
        fire.position.set(this.x, 0.55, this.z + 2);
        world.scene.add(fire);
    },
    obstacles() {
        return this.solid.filter((s) => Math.hypot(s.x - GameState.x, s.z - GameState.z) < 30).map((s) => ({ kind: 'circle', x: s.x, z: s.z, r: s.r, topY: 6, tag: 'village' }));
    },

    // a roped load that shows on your back
    burden() {
        const n = this.cargo();
        if (!n) { if (this.pack) this.pack.visible = false; return; }
        if (!this.pack) {
            this.pack = new THREE.Group();
            const wood = new THREE.MeshStandardMaterial({ color: 0x6e4f2e, roughness: 1 }), sack = new THREE.MeshStandardMaterial({ color: 0x8c7a52, roughness: 1 });
            for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.32), i % 2 ? sack : wood); m.position.y = i * 0.31; this.pack.add(m); }
            World3D.scene.add(this.pack);
        }
        this.pack.visible = !GameState.down && !GuildHall.inside;
        this.pack.children.forEach((c, i) => { c.visible = i < n; });
        const h = GameState.heading || 0;
        this.pack.position.set(GameState.x - Math.sin(h) * 0.34, (GameState.y || 0) + 1.05, GameState.z - Math.cos(h) * 0.34);
        this.pack.rotation.y = h;
    },

    step(dt) {
        if (typeof Opening !== 'undefined' && Opening.active) return;
        if (!World3D?.scene) return;
        if (!this.built && Math.hypot(GameState.x - this.x, GameState.z - this.z) < 260) this.build(World3D);
        if (!Coop.guest()) { this.guard(dt); this.ambush(dt); }
        this.burden();
    }
};
for (const [kind, c] of Object.entries(Village.CARGO)) GOODS[kind] = { tier: 1, weight: 14, price: c.buy };
