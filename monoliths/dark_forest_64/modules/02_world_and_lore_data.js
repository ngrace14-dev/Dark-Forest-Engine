// ============================================================================
// 3. TERRAIN HEIGHT FUNCTION & SETTLEMENT / LANDMARK DEFINITIONS
// ============================================================================
function getTerrainHeight(x, z) {
    // Basin Topography: The Forest is a grand geological bowl
    const r = Math.hypot(x, z);
    const forestRadius = 211200000;
    const depth = 5000;
    let h = (r / forestRadius) * depth - depth;

    // Mountain Ring (Appalachian & Ozark Styling)
    if (r >= forestRadius && r <= 264000000) {
        // Appalachian parallel ridge-and-valley folding (linear bands)
        const angle = Math.atan2(z, x);
        const fold = Math.sin(r * 0.0000005) * 1200;
        
        // Ozark dissected plateau undulation
        const dome = Math.cos(x * 0.0000002) * Math.sin(z * 0.0000002) * 800;
        
        h += fold + dome + 4000;
    }
    
    return h;
}

const SETTLEMENTS = [
    { id: 'citadel',   name: 'OBSIDIAN CITADEL',           house: 'House Aethel & OCP',                 x: 0,    z: 0,    domeRadius: 34, fuelLevel: 1.0,  col: '#2cf4e8' },
    { id: 'shadowfen', name: 'SHADOWFEN IRON RETORT',      house: 'House Shadowfen // Pre-Fuel Hub',    x: -130, z: 110,  domeRadius: 26, fuelLevel: 0.9,  col: '#38f8a8' },
    { id: 'rookery',   name: 'THE ROOKERY & DUSKENDALE',   house: 'House Crow // Whisper Guild',        x: 135,  z: 95,   domeRadius: 26, fuelLevel: 0.85, col: '#a855f7' },
    { id: 'oakhaven',  name: "OAKHAVEN & MIRE'S EDGE",     house: 'House Oakheart // Ironwood Wealds',  x: -135, z: -85,  domeRadius: 25, fuelLevel: 0.85, col: '#4ade80' },
    { id: 'cullfield', name: 'CULLFIELD SLAUGHTER-CHUTES', house: 'House Cull // Bio-Catalysts',        x: 125,  z: -95,  domeRadius: 24, fuelLevel: 0.8,  col: '#f97316' },
    { id: 'terminus',  name: "WORLD'S END GATE",           house: 'House Terminus // 300 Guardians',    x: 0,    z: -185, domeRadius: 28, fuelLevel: 1.0,  col: '#93c5fd' },
    { id: 'epitaph',   name: 'SETTLEMENT #21: EPITAPH',    house: 'Hidden Fallen-Era Vanguard (18,000 AF)', x: 175, z: -175, domeRadius: 20, fuelLevel: 1.0, hidden: true, col: '#ffbe3c' }
];

const CORE_ATTR_DEFS = [
    { key: 'MELEE_ATT', name: 'Melee Attack Precision', seat: 'Duskendale' },
    { key: 'MELEE_DEF', name: 'Melee Parry & Defense',  seat: "World's End Gate" },
    { key: 'RANGED',    name: 'Ranged Bolt Ballistics', seat: 'Obsidian Citadel' },
    { key: 'TOUGHNESS', name: 'Physical Toughness',     seat: "World's End Gate" },
    { key: 'DODGE',     name: 'Evasive Footwork',       seat: 'The Rookery' },
    { key: 'STEALTH',   name: 'Shadow Concealment',     seat: 'The Rookery' },
    { key: 'SURVIVAL',  name: 'Churn Frost Survival',   seat: 'Cullfield' },
    { key: 'LORE',      name: 'Ash-Tongue Runic Lore',  seat: 'Obsidian Citadel' },
    { key: 'POISE',     name: 'Will-to-Live Poise',     seat: 'Obsidian Citadel' },
    { key: 'FOCUS',     name: "Seeker's Eagle-Eye Focus", seat: 'Gloomhaven / Citadel' }
];

const BODY_SITES = [
    { id: 'NECK',  name: 'Neck Stave',     rune: 'ᛉ Algiz (Bone Ward)',     stat: 'POISE',     bonus: '+8 Max HP & Poise' },
    { id: 'CHEST', name: 'Sternum Ledger', rune: 'ᚦ Thurisaz (Scourge)',    stat: 'TOUGHNESS', bonus: '+10 Toughness & Armor' },
    { id: 'L_ARM', name: 'Left Forearm',   rune: 'ᚠ Fehu (Blood-Tithe)',    stat: 'MELEE_ATT', bonus: '+10 Cleaver Damage' },
    { id: 'R_ARM', name: 'Right Forearm',  rune: 'ᛞ Dagaz (Pale Dawn)',     stat: 'RANGED',    bonus: '+10 Bolt-Caster Velocity' },
    { id: 'L_LEG', name: 'Left Shin',      rune: 'ᚾ Nauthiz (Iron Stride)', stat: 'DODGE',     bonus: '+8% Sprint & Dodge' },
    { id: 'R_LEG', name: 'Right Shin',     rune: 'ᚺ Hagalaz (Black Frost)', stat: 'STEALTH',   bonus: '+10 Stealth & Focus' }
];
const state = {
    started: false, mode: 'OVERWORLD', ultraHD: false,
    camMode: 0, camYawOffset: 0, camZoom: 1.0,
    focusActive: false, focusBlend: 0, voidFlash: 0, dmgFlash: 0, time: 0,
    day: 1, dayClock: 0.20, sunsetAuditedToday: false, lastHuntsmanDay: -5,
    hp: 100, maxHp: 100, stamina: 100, tallies: 45, fuelCrates: 1, dossiers: 0, storyDensity: 6, favor: 0,
    outfitUsed: false, foundationFireTimer: 0, scornTimer: 0, shackleDebuff: 0,
    orbActive: false, wendigoForm: false, wendigoKillsNeeded: 0,
    heat: 0, heatCheckpoint: 0, peacefulTimer: 0, quarryHours: 0,
    visitedWeave: false, epitaphRevealed: false,
    truths: { sixThousandGap: false, founderBetrayal: false, cascadeForensics: false },
    activeContract: null,
    attrs: { MELEE_ATT: 38, MELEE_DEF: 34, RANGED: 36, TOUGHNESS: 40, DODGE: 35, STEALTH: 32, SURVIVAL: 35, LORE: 30, POISE: 36, FOCUS: 32 },
    attrUsedToday: {},
    bodyRunes: { NECK: 0, CHEST: 0, L_ARM: 0, R_ARM: 0, L_LEG: 0, R_LEG: 0 },
    actorsDossier: [
        { id: 'nedaf',    name: 'Director Jess Nedaf',        role: 'OCP Site Director (Bolt-Caster Tech)', loc: 'Obsidian Citadel [0,0]',      status: 'ALIVE', trainer: 'RANGED / LORE (150)' },
        { id: 'corvus',   name: 'Master Corvus Crow',         role: 'Whisper Guild Black-Market Fence',     loc: 'The Rookery [135,95]',        status: 'ALIVE', trainer: 'STEALTH / DODGE (150)' },
        { id: 'severin',  name: 'Viscount Severin Shadowfen', role: 'Master Pre-Fuel Synthesizer',          loc: 'Shadowfen Retort [-130,110]', status: 'ALIVE', trainer: 'Fuel Liaison (5x)' },
        { id: 'vane',     name: 'High Marshal Vane',          role: "Commander of World's End Gate",        loc: "World's End Gate [0,-185]",  status: 'ALIVE', trainer: 'TOUGHNESS / DEF (150)' },
        { id: 'oakheart', name: 'Baron Kaelen Oakheart',      role: '14-Day Shift Ranger Master',           loc: 'Oakhaven [-135,-85]',         status: 'ALIVE', trainer: 'MELEE_ATT (150)' },
        { id: 'cull',     name: 'Baron Vargus Cull',          role: 'Slaughter-Chute Catalyst Lord',        loc: 'Cullfield [125,-95]',         status: 'ALIVE', trainer: 'SURVIVAL (150)' },
        { id: 'epitaph',  name: 'Elder Halldor of Epitaph',   role: '18,000-Year Objective Gap Keeper',     loc: 'Hidden Mountain Mirage',      status: 'LOST',  trainer: 'Fallen-Era Truth' }
    ],
    sectorKills: {}, activeTab: 'QUESTS'
};