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
    meat: { tier: 0, weight: 1, price: 2 }
};

// station: forge (the Capital's smiths) or camp (a fire of your own). makes: an item from the catalog. gives: what it does to you.
const RECIPES = {
    arm_dagger: { station: 'forge', trade: 'smithing', tier: 0, need: { 'iron ore': 2 }, makes: 'arm_dagger' },
    arm_shortsword: { station: 'forge', trade: 'smithing', tier: 1, need: { 'iron ore': 4, timber: 1 }, makes: 'arm_shortsword' },
    arm_axe: { station: 'forge', trade: 'smithing', tier: 1, need: { 'iron ore': 4, timber: 2 }, makes: 'arm_axe' },
    arm_spear: { station: 'forge', trade: 'smithing', tier: 1, need: { 'iron ore': 3, timber: 4 }, makes: 'arm_spear' },
    arm_longsword: { station: 'forge', trade: 'smithing', tier: 2, need: { 'iron ore': 6, timber: 2 }, makes: 'arm_longsword' },
    arm_greatsword: { station: 'forge', trade: 'smithing', tier: 3, need: { 'iron ore': 9, timber: 2 }, makes: 'arm_greatsword' },
    arm_crossbow: { station: 'forge', trade: 'smithing', tier: 3, need: { 'iron ore': 3, 'copper ore': 2, timber: 5 }, makes: 'arm_crossbow' },
    roast: { station: 'camp', trade: 'cooking', tier: 0, name: 'Roast meat', need: { meat: 1, timber: 1 }, text: '+30 hunger, +15 warmth', gives: { hunger: 30, warmth: 15 } },
    salve: { station: 'camp', trade: 'alchemy', tier: 0, name: 'Herb salve', need: { 'healing herbs': 3 }, text: '+35 vitae', gives: { hp: 35, cure: true } }
};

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
    // work far beneath your rank teaches little
    train(trade, gain, tier = 0) {
        const before = this.rank(trade);
        SkillEngine.evolveInField(this.TRADES[trade].id, gain / (1 + Math.max(0, before - tier - 1)));
        if (this.rank(trade) > before) BetaUI.toast(`${this.TRADES[trade].name}: you are now ${this.rankName(trade)}.`);
    }
};
