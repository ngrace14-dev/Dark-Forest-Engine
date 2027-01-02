// The stakes. What you carry has weight. A beaten man drops what he had, and a bandit who beats you does not kill you:
// he takes your things back to his camp, where they stay until you come for them (asleep, beaten or sneaked past).
const Spoils = {
    // each bandit's camp, out past the barrier, and what he carries on him
    CAMPS: {
        bandit_brigand_1: { x: 452, z: -70, items: ['arm_shortsword'], mats: { leather: 1, 'iron ingot': 1 } },
        bandit_raider_1: { x: -84, z: 456, items: ['arm_axe', 'arm_set_bracers'], mats: { leather: 2, 'travel ration': 2 } }
    },
    SATED: 150,             // seconds a robber leaves you be afterwards
    meshes: {},

    // ---- carrying ----
    load() {
        const mats = Object.entries(GameState.materials || {}).reduce((s, [k, n]) => s + (GOODS[k]?.weight || 0) * n, 0);
        const worn = Object.values(GameState.loadout?.equipped || {}).reduce((s, id) => s + (ItemAndMagicCatalog.getItemById(id)?.weight || 0), 0);
        return mats + worn;
    },
    capacity() { return 60 + (SkillEngine.getSkill('TOUGHNESS')?.points || 0) * 0.4; },
    overloaded() { return this.load() > this.capacity(); },
    // every kilo past what you can bear slows you
    pace() { const over = this.load() / this.capacity() - 1; return over <= 0 ? 1 : Math.max(0.35, 1 - over); },
    drop(name) {
        if (!GameState.materials?.[name]) return false;
        GameState.materials[name] = 0;
        BetaUI.toast(`You leave the ${name} behind.`);
        return true;
    },

    // ---- robbery ----
    bandits() { return WorldNodesSystem.actors.filter((a) => this.CAMPS[a.id]); },
    up(a) { return a && !a.isKO && !a.bound && !a.containedIn; },
    robbed() {
        const a = this.bandits().find((b) => this.up(b) && b.name === GameState.lastFoe && Math.hypot(b.x - GameState.x, b.z - GameState.z) < 8);
        if (!a) return false;
        const ld = ensurePlayerLoadout(), m = GameState.materials || (GameState.materials = {});
        const stash = (GameState.stashes || (GameState.stashes = {}))[a.id] || { mats: {}, items: [], tallies: 0 };
        for (const [k, n] of Object.entries(m)) if (n > 0) { stash.mats[k] = (stash.mats[k] || 0) + n; m[k] = 0; }
        stash.tallies += GameState.tallies || 0;
        GameState.tallies = 0;
        // the weapon in your hand and anything that would turn a blade; your rags and tools he leaves you
        for (const [slot, id] of Object.entries(ld?.equipped || {})) {
            const it = id && ItemAndMagicCatalog.getItemById(id);
            if (!it || id === 'wpn_unarmed_cestus' || !(slot === 'weapon' || it.armor > 0)) continue;
            stash.items.push({ id, slot, grade: LifeSkills.grade(id) });
            ld.items[id] = Math.max(0, (ld.items[id] || 0) - 1);
            ItemAndMagicCatalog.unequipSlotFromLoadout(ld, slot);
        }
        GameState.stashes[a.id] = stash;
        GameState.bleed = 0;            // he wants you alive to rob again
        a.sated = this.SATED;
        a.ambushT = 0;
        World3D?.syncPlayerEquipmentFromLoadout?.();
        BetaUI.toast(`${a.name} strips you and leaves. ${this.where(a.id)}`);
        Chronicle.note('robbed', { by: a.name });
        return true;
    },
    where(id) {
        const c = this.CAMPS[id], d = Math.round(Math.hypot(c.x - GameState.x, c.z - GameState.z) / 10) * 10;
        return `The tracks lead ${Woods.heading(c.x, c.z, GameState.x, GameState.z)}, about ${d} m.`;
    },
    // what is waiting for you, for the pack screen
    owed() {
        return Object.keys(GameState.stashes || {}).map((id) => `${WorldNodesSystem.getActor(id)?.name || 'A bandit'} has your things. ${this.where(id)}`);
    },

    nearCamp(x, z, reach = 3.5) { return Object.keys(this.CAMPS).find((id) => Math.hypot(this.CAMPS[id].x - x, this.CAMPS[id].z - z) < reach) || null; },
    // take your things back
    recover() {
        const id = this.nearCamp(GameState.x, GameState.z);
        const stash = id && GameState.stashes?.[id];
        if (!stash) return false;
        const a = WorldNodesSystem.getActor(id);
        if (this.up(a) && !(a.sated > 0) && Math.hypot(a.x - GameState.x, a.z - GameState.z) < 14) { BetaUI.toast(`Not while ${a.name} is watching.`); return true; }
        const ld = ensurePlayerLoadout(), m = GameState.materials || (GameState.materials = {});
        for (const [k, n] of Object.entries(stash.mats)) m[k] = (m[k] || 0) + n;
        GameState.tallies += stash.tallies;
        for (const { id: item, slot, grade } of stash.items) {
            const had = ld.items[item] > 0;
            ld.items[item] = (ld.items[item] || 0) + 1;
            (GameState.quality || (GameState.quality = {}))[item] = had ? Math.max(LifeSkills.grade(item), grade) : grade;
            if (!ld.equipped[slot] || ld.equipped[slot] === 'wpn_unarmed_cestus') equipPlayerItem(item);
        }
        delete GameState.stashes[id];
        BetaUI.toast('You take back what was yours.');
        return true;
    },

    // ---- what the beaten drop ----
    isBandit(a) { return Boolean(a && this.CAMPS[a.id]); },
    loot(a) {
        if (a.looted) return { ok: false, msg: `${a.name} has nothing left on him.` };
        a.looted = true;
        const kit = this.CAMPS[a.id], ld = ensurePlayerLoadout(), m = GameState.materials || (GameState.materials = {}), got = [];
        for (const id of kit.items) {
            const grade = Math.random() < 0.5 ? 0 : 1, had = ld.items[id] > 0;
            ld.items[id] = (ld.items[id] || 0) + 1;
            (GameState.quality || (GameState.quality = {}))[id] = had ? Math.max(LifeSkills.grade(id), grade) : grade;
            got.push(ItemAndMagicCatalog.getItemById(id).name);
        }
        for (const [k, n] of Object.entries(kit.mats)) { m[k] = (m[k] || 0) + n; got.push(`${n} ${k}`); }
        const tallies = a.baseTallyReserve || 0, rations = a.inventory?.rations || 0;
        GameState.tallies += tallies; a.baseTallyReserve = 0;
        if (rations) { GameState.hunger = Math.min(100, GameState.hunger + rations * 12); a.inventory.rations = 0; }
        if (tallies) got.push(`${tallies} tallies`);
        return { ok: true, msg: `From ${a.name}: ${got.join(', ')}.` };
    },

    // ---- camps ----
    build(id) {
        const c = this.CAMPS[id], g = new THREE.Group();
        const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1 });
        const put = (geo, color, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
        // pale canvas, a strapped chest and a fire that shows through the gloom
        put(new THREE.ConeGeometry(1.9, 2.3, 4), 0x8a7d62, -2.6, 1.15, -1.4, 0.6);
        put(new THREE.BoxGeometry(1.1, 0.7, 0.75), 0x6e4f2e, 0.4, 0.35, -0.5, 0.3);
        put(new THREE.BoxGeometry(1.16, 0.1, 0.8), 0x6b6a66, 0.4, 0.55, -0.5, 0.3);
        put(new THREE.SphereGeometry(0.45, 8, 6), 0x8c7a52, 1.5, 0.35, 0.1);
        for (let i = 0; i < 8; i++) put(new THREE.DodecahedronGeometry(0.2), 0x77746c, Math.sin(i * 0.8) * 0.75, 0.12, 1.7 + Math.cos(i * 0.8) * 0.75);
        const flame = new THREE.MeshBasicMaterial({ color: 0xff9b32 });
        for (const [r, h, x, z] of [[0.3, 0.9, 0, 1.7], [0.18, 0.55, 0.22, 1.85], [0.16, 0.5, -0.2, 1.6]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), flame); m.position.set(x, h / 2 + 0.05, z); g.add(m); }
        g.position.set(c.x, Math.max(0, World3D.sampleGroundHeight?.(c.x, c.z) || 0), c.z);
        World3D.scene.add(g);
        return g;
    },
    step(dt) {
        if (typeof Opening !== 'undefined' && Opening.active) return;
        for (const a of this.bandits()) {
            const c = this.CAMPS[a.id];
            // he lives at his camp now (and in saves from before there were camps)
            if (a.homeX !== c.x || a.homeZ !== c.z) { Object.assign(a, { homeX: c.x, homeZ: c.z }); if (this.up(a)) { a.x = c.x + 3; a.z = c.z + 3; } }
            if (a.sated > 0) a.sated = Math.max(0, a.sated - dt);
            // beaten men get up again after a night, and find new things to carry
            if (a.isKO && !a.bound && !a.containedIn && WorldNodesSystem.carriedActorId !== a.id) {
                if (a.koDay === undefined) a.koDay = Feral.today();
                else if (Feral.today() > a.koDay) Object.assign(a, { isKO: false, hp: a.maxHp, looted: false, koDay: undefined, x: c.x, z: c.z });
            } else if (!a.isKO) a.koDay = undefined;
        }
        if (!World3D?.scene) return;
        for (const id of Object.keys(this.CAMPS)) {
            if (!this.meshes[id] && Math.hypot(this.CAMPS[id].x - GameState.x, this.CAMPS[id].z - GameState.z) < 220) this.meshes[id] = this.build(id);
        }
    }
};
