// Goods, recipes and trades as data. The keys of GOODS are the names kept in GameState.materials, so old saves still load.
// A new thing to gather, make or learn is a new row here, not new code. Weight is carried for the load limit to come.
const GOODS = {
    'iron ore': { tier: 1, weight: 2, price: 3 },
    'copper ore': { tier: 2, weight: 2, price: 4 },
    stone: { tier: 0, weight: 3, price: 1 },
    timber: { tier: 0, weight: 3, price: 1 },
    'healing herbs': { tier: 0, weight: 0.2, price: 2 },
    pelt: { tier: 1, weight: 1.5, price: 6 },
    hide: { tier: 1, weight: 1.5, price: 5 },
    meat: { tier: 0, weight: 1, price: 2 },
    // only from the deep woods, and only to a practised hand
    'silver ore': { tier: 3, weight: 2, price: 14 },
    heartwood: { tier: 3, weight: 2, price: 9 },
    bloodroot: { tier: 2, weight: 0.2, price: 8 },
    // what a Mourner leaves: worked into a weapon, it makes the piece a grade better
    rootwood: { tier: 3, weight: 1, price: 30 },
    // worked goods: worth more than what went into them
    'iron ingot': { tier: 1, weight: 2, price: 8 },
    'silver ingot': { tier: 3, weight: 2, price: 36 },
    plank: { tier: 0, weight: 2, price: 3 },
    leather: { tier: 1, weight: 1, price: 15 },
    // made to be used: gives is what it does to you
    'travel ration': { tier: 1, weight: 0.5, price: 10, use: 'Eat', gives: { hunger: 45 } },
    'herb salve': { tier: 0, weight: 0.3, price: 8, use: 'Apply', gives: { hp: 35, cure: true } },
    'blood tonic': { tier: 2, weight: 0.3, price: 24, use: 'Drink', gives: { blood: 30 } },
    'staunching draught': { tier: 1, weight: 0.3, price: 14, use: 'Drink', gives: { staunch: 120 } }
};
const GRADES = [['Crude', 0.85], ['Plain', 1], ['Fine', 1.15], ['Masterwork', 1.3]];

// A tool is bought from the merchant or made at the forge, and is kept. Bare hands still work, at a cost.
const TOOLS = {
    pick: { name: 'Pickaxe', price: 30, bare: 0.5 },
    hatchet: { name: 'Hatchet', price: 25, bare: 0.5 },
    sickle: { name: 'Sickle', price: 15, bare: 0.75 },
    knife: { name: 'Skinning knife', price: 20, bare: 0.5 }
};
const DEEP_WOODS = 620;   // metres from the Capital

// station: forge (the Capital's smiths) or camp (a fire of your own). makes: an item from the catalog. gives: what it does to you.
const RECIPES = (() => {
    const out = {};
    const add = (station, trade, id, tier, need, more) => { out[id] = { station, trade, tier, need, ...more }; };
    // smelting and working
    add('forge', 'processing', 'iron_ingot', 0, { 'iron ore': 2 }, { name: 'Iron ingot', yields: 'iron ingot' });
    add('forge', 'processing', 'silver_ingot', 2, { 'silver ore': 2 }, { name: 'Silver ingot', yields: 'silver ingot' });
    add('camp', 'processing', 'plank', 0, { timber: 2 }, { name: 'Planks', yields: 'plank' });
    add('camp', 'processing', 'leather_pelt', 1, { pelt: 2 }, { name: 'Leather from pelts', yields: 'leather' });
    add('camp', 'processing', 'leather_hide', 1, { hide: 2 }, { name: 'Leather from hide', yields: 'leather' });
    // arms
    const arms = (id, tier, need) => add('forge', 'smithing', id, tier, need, { makes: id });
    arms('arm_dagger', 0, { 'iron ingot': 1 });
    arms('arm_shortsword', 1, { 'iron ingot': 2, plank: 1 });
    arms('arm_axe', 1, { 'iron ingot': 2, plank: 1 });
    arms('arm_spear', 1, { 'iron ingot': 1, plank: 3 });
    arms('arm_longsword', 2, { 'iron ingot': 3, plank: 1, leather: 1 });
    arms('arm_greatsword', 3, { 'iron ingot': 5, plank: 1, leather: 1 });
    arms('arm_crossbow', 3, { 'iron ingot': 2, 'copper ore': 2, plank: 3 });
    // armour
    arms('arm_set_belt', 0, { leather: 1 });
    arms('arm_set_bracers', 0, { leather: 2 });
    arms('arm_set_boots', 1, { leather: 2 });
    arms('arm_set_pauldron', 1, { 'iron ingot': 1, leather: 1 });
    arms('arm_set_cuirass', 2, { leather: 4 });
    arms('arm_set_greaves', 2, { 'iron ingot': 3, leather: 1 });
    // tools, from raw stock so the first can be made early
    add('forge', 'smithing', 'pick', 0, { 'iron ore': 3, timber: 2 }, { name: 'Pickaxe', tool: 'pick' });
    add('forge', 'smithing', 'hatchet', 0, { 'iron ore': 2, timber: 2 }, { name: 'Hatchet', tool: 'hatchet' });
    add('forge', 'smithing', 'sickle', 0, { 'iron ore': 1, timber: 1 }, { name: 'Sickle', tool: 'sickle' });
    add('forge', 'smithing', 'knife', 0, { 'iron ore': 2 }, { name: 'Skinning knife', tool: 'knife' });
    // food: eaten at the fire, or packed for the road
    add('camp', 'cooking', 'roast', 0, { meat: 1, timber: 1 }, { name: 'Roast meat', text: '+30 hunger, +15 warmth', gives: { hunger: 30, warmth: 15 } });
    add('camp', 'cooking', 'stew', 1, { meat: 2, 'healing herbs': 1, timber: 1 }, { name: 'Hunter\'s stew', text: '+60 hunger, +30 warmth', gives: { hunger: 60, warmth: 30 } });
    add('camp', 'cooking', 'ration', 1, { meat: 2, timber: 1 }, { name: 'Travel ration', yields: 'travel ration' });
    // remedies, carried until needed
    add('camp', 'alchemy', 'salve', 0, { 'healing herbs': 3 }, { name: 'Herb salve', yields: 'herb salve' });
    add('camp', 'alchemy', 'staunch', 1, { 'healing herbs': 4 }, { name: 'Staunching draught', yields: 'staunching draught' });
    add('camp', 'alchemy', 'tonic', 2, { bloodroot: 1, 'healing herbs': 2 }, { name: 'Blood tonic', yields: 'blood tonic' });
    return out;
})();

// Life skills: learnt only by doing, on the same 0-200 points as every other discipline.
const LifeSkills = {
    RANKS: [['Beginner', 0], ['Apprentice', 20], ['Skilled', 45], ['Professional', 75], ['Artisan', 105], ['Master', 140], ['Guru', 175]],
    // trade -> the discipline in the codex that holds its points
    TRADES: {
        gathering: { name: 'Gathering', id: 'gatherer' },
        hunting: { name: 'Hunting', id: 'hunter' },
        processing: { name: 'Processing', id: 'processor' },
        smithing: { name: 'Smithing', id: 'blacksmith' },
        cooking: { name: 'Cooking', id: 'chef' },
        alchemy: { name: 'Alchemy', id: 'alchemist' },
        trading: { name: 'Trading', id: 'merchant' },
        fishing: { name: 'Fishing', id: 'angler' },
        farming: { name: 'Farming', id: 'farmer' }
    },
    points(trade) { return SkillEngine.getSkill(this.TRADES[trade].id)?.points || 0; },
    rank(trade) { const p = this.points(trade); let i = 0; while (i + 1 < this.RANKS.length && p >= this.RANKS[i + 1][1]) i++; return i; },
    rankName(trade) { return this.RANKS[this.rank(trade)][0]; },
    // how good a piece of your gear is (gear you came by another way counts as plain)
    grade(id) { return GameState.quality?.[id] ?? 1; },
    quality(id) { return GRADES[this.grade(id)][1]; },
    // better hands, and work well within them, turn out better pieces
    rollGrade(tier) { const r = Math.random() * 2 + this.rank('smithing') - tier; return r < 0.8 ? 0 : r < 2.8 ? 1 : r < 4.8 ? 2 : 3; },
    // worn armour, each piece counted by its grade
    armour(loadout = GameState.loadout) {
        return Object.values(loadout?.equipped || {}).reduce((sum, id) => sum + (ItemAndMagicCatalog.getItemById(id)?.armor || 0) * this.quality(id), 0);
    },
    // eat, apply or drink something you carry; a practised maker's remedies do more
    use(name) {
        const item = GOODS[name], m = GameState.materials || {};
        if (!item?.gives || !(m[name] >= 1) || Vitals.out()) return false;
        m[name]--;
        this.take(item.gives, item.gives.hunger ? 'cooking' : 'alchemy');
        BetaUI.toast(`${item.use === 'Eat' ? 'You eat the' : item.use === 'Apply' ? 'You apply the' : 'You drink the'} ${name}.`);
        return true;
    },
    take(g, trade) {
        const k = 1 + this.rank(trade) * 0.1;
        if (g.hunger) GameState.hunger = Math.min(100, GameState.hunger + g.hunger * k);
        if (g.warmth) GameState.warmth = Math.min(100, GameState.warmth + g.warmth * k);
        if (g.hp) GameState.hp = Math.min(GameState.maxHp, GameState.hp + g.hp * k);
        if (g.blood) GameState.blood = Math.min(Vitals.BLOOD, Vitals.blood() + g.blood * k);
        if (g.cure) GameState.venom = 0;
        if (g.staunch) { GameState.staunch = g.staunch * k; GameState.bleed = 0; }
    },
    has(tool) { return Boolean(GameState.tools?.[tool]); },
    // each rank works 15% faster than the last
    speed(trade) { return 1 + this.rank(trade) * 0.15; },
    // each unit has a chance, 12% a rank, of bringing a second with it
    yield(trade, n = 1) { const p = this.rank(trade) * 0.12; let out = n; for (let i = 0; i < n; i++) if (Math.random() < p) out++; return out; },
    // what comes off a kill: without a knife half the skin is spoiled
    skin(n) { if (!n) return 0; return this.yield('hunting', this.has('knife') ? n : Math.max(1, Math.floor(n * TOOLS.knife.bare))); },
    // work far beneath your rank teaches little
    train(trade, gain, tier = 0) {
        const before = this.rank(trade);
        SkillEngine.evolveInField(this.TRADES[trade].id, gain / (1 + Math.max(0, before - tier - 1)));
        if (this.rank(trade) > before) BetaUI.toast(`${this.TRADES[trade].name}: you are now ${this.rankName(trade)}.`);
    }
};

// a better-made weapon strikes harder
const baseWeaponDamage = ItemAndMagicCatalog.computeWeaponDamage;
ItemAndMagicCatalog.computeWeaponDamage = (loadout, ...rest) => Math.round(baseWeaponDamage(loadout, ...rest) * LifeSkills.quality(loadout?.equipped?.weapon));
