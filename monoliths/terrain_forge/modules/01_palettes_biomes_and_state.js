// ============================================================================
// Dark Forest 64 // Terrain Forge - Module 01: Palettes, Biomes, Props & State
// ============================================================================
const PALETTE_MANAGER = [
    { name: 'Void Black',       hex: '#08080c' },
    { name: 'Obsidian Slate',   hex: '#1b1d2b' },
    { name: 'Duskendale Cloak', hex: '#31264a' },
    { name: 'Grimsby Iron',     hex: '#4a4e68' },
    { name: 'Aethelian Steel',  hex: '#8e9bb5' },
    { name: 'Gloom-Glass Cyan', hex: '#2cf4e8' },
    { name: 'Pre-Fuel Emerald', hex: '#38f8a8' },
    { name: 'Focus Amber',      hex: '#ffbe3c' },
    { name: 'OCP Crimson',      hex: '#e02844' },
    { name: 'Chantry Burgundy', hex: '#6e192b' },
    { name: 'Mire Leather',     hex: '#52341e' },
    { name: 'Oakheart Moss',    hex: '#22422d' },
    { name: 'Parchment Bone',   hex: '#dfd3b8' },
    { name: 'Mortal Pale Sand', hex: '#d4b499' },
    { name: 'Frost Wendigo',    hex: '#cad8e8' },
    { name: 'Weave Violet',     hex: '#9b4dff' }
];

const BIOME_PRESETS = [
    { id: 'oakheart_dark_forest',    label: '🌲 Oakheart Forest',   sky: '#0e1322', water: '#176b7d', waterY: -0.55, showWater: true,  palette: { low: '#52341e', flat: '#22422d', cliff: '#4a4e68', peak: '#8e9bb5', path: '#52341e' } },
    { id: 'cullfield_prison_quarry', label: '⛏ Cullfield Quarry',   sky: '#161118', water: '#8a182a', waterY: -2.10, showWater: true,  palette: { low: '#1b1d2b', flat: '#52341e', cliff: '#4a4e68', peak: '#dfd3b8', path: '#4a4e68' } },
    { id: 'world_wall_dragon_peak',  label: '🐉 World-Wall Peak',   sky: '#180d16', water: '#1a1836', waterY: -1.80, showWater: false, palette: { low: '#1b1d2b', flat: '#31264a', cliff: '#6e192b', peak: '#cad8e8', path: '#4a4e68' } },
    { id: 'hollow_swamp_mire',       label: '🐊 Hollow Swamp Mire', sky: '#0b1614', water: '#234d2e', waterY: 0.25,  showWater: true,  palette: { low: '#1b1d2b', flat: '#22422d', cliff: '#52341e', peak: '#38f8a8', path: '#52341e' } },
    { id: 'duskendale_ruined_keep',  label: '🏰 Duskendale Keep',   sky: '#101224', water: '#176b7d', waterY: -0.60, showWater: true,  palette: { low: '#52341e', flat: '#31264a', cliff: '#4a4e68', peak: '#8e9bb5', path: '#8e9bb5' } },
    { id: 'frost_wendigo_pass',      label: '❄ Wendigo Snow Pass',  sky: '#131c2e', water: '#6fa8dc', waterY: -0.80, showWater: true,  palette: { low: '#4a4e68', flat: '#cad8e8', cliff: '#4a4e68', peak: '#dfd3b8', path: '#8e9bb5' } },
    { id: 'terminus_300_bastion',    label: '🛡 Terminus Bastion',  sky: '#12101c', water: '#1a1836', waterY: -1.50, showWater: true,  palette: { low: '#08080c', flat: '#1b1d2b', cliff: '#4a4e68', peak: '#ffbe3c', path: '#6e192b' } },
    { id: 'flat_blank_slate',        label: '⬜ Flat Blank Slate',  sky: '#111424', water: '#176b7d', waterY: -1.00, showWater: false, palette: { low: '#52341e', flat: '#22422d', cliff: '#4a4e68', peak: '#cad8e8', path: '#52341e' } }
];

const PROP_CATALOG = [
    { id: 'PINE_TREE',     label: '🌲 Dark Pine' },
    { id: 'DEAD_OAK',      label: '🪵 Gnarled Oak' },
    { id: 'GLOOM_CRYSTAL', label: '💎 Gloom Crystal' },
    { id: 'BOULDER',       label: '🪨 Basalt Crag' },
    { id: 'RUIN_PILLAR',   label: '🏛 Gothic Pillar' },
    { id: 'STONE_WALL',    label: '🧱 Rampart Wall' },
    { id: 'WOOD_BRIDGE',   label: '🌉 Mire Bridge' },
    { id: 'RUNE_OBELISK',  label: '🗿 Rune Obelisk' }
];

const SPAWN_CATALOG = [
    { id: 'player_spawn', label: '⊕ Player', color: '#38f8a8' },
    { id: 'enemy_spawn',  label: '⚔ Enemy',  color: '#e02844' },
    { id: 'boss_spawn',   label: '💀 Boss',   color: '#9b4dff' },
    { id: 'portal_gate',  label: '🌀 Portal', color: '#2cf4e8' },
    { id: 'loot_anchor',  label: '★ Loot',   color: '#ffbe3c' },
    { id: 'waypoint',     label: '⚑ Path',   color: '#dfd3b8' }
];

const forgeState = {
    sourceMode: 'PROCEDURAL', mapName: 'oakheart_dark_forest_v1', activeBiome: BIOME_PRESETS[0],
    gridRes: 32, worldSize: 32, skirtRim: true, skirtBaseY: -4.5,
    showWater: true, waterLevel: -0.55, waterTint: '#176b7d',
    activeTool: 'RAISE', brushRadius: 4.5, brushStrength: 0.45, falloff: 'SMOOTH', terraceStep: 1.0,
    paintRampRoad: true, flattenTargetY: 0.0,
    colorMode: 'VERTEX', vertexAO: true, paintHex: '#22422d',
    hmMode: 'BIOME', hmMaxHeight: 7.5, hmTerrace: 0.0, hmSmooth: 1, hmInvert: false,
    placeCategory: 'PROP', selectedPropType: 'PINE_TREE', selectedSpawnType: 'enemy_spawn',
    propScale: 1.0, propRandYaw: true, propAlignSlope: false,
    useDither64: true, showWireframe: false, showGuides: true,
    heights: null, vertColors: null, placedRecords: [], undoStack: [], redoStack: [],
    stats: { tris: 0, minElev: 0, maxElev: 0, propCount: 0, spawnCount: 0 }
};

function hash2D(ix, iz, seed = 1337) {
    let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0; n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2D(x, z, seed = 1337) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = hash2D(ix, iz, seed), b = hash2D(ix + 1, iz, seed), c = hash2D(ix, iz + 1, seed), d = hash2D(ix + 1, iz + 1, seed);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x, z, octaves = 4, seed = 1337) {
    let val = 0, amp = 0.5, freq = 1.0, norm = 0;
    for (let i = 0; i < octaves; i++) {
        val += (valueNoise2D(x * freq, z * freq, seed + i * 71) * 2 - 1) * amp;
        norm += amp; amp *= 0.5; freq *= 2.05;
    }
    return val / norm;
}
