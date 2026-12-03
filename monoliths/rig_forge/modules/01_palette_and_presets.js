// ============================================================================
// Dark Forest 64 // Rig Forge - Module 01: Palette & Multi-Chassis Presets
// ============================================================================
const FORGE_PALETTE = {
    INK_BLACK: 0x09080c, OBSIDIAN: 0x16141f, SHADOW_INK: 0x1c2136,
    STONE_DARK: 0x3b3e52, IRON_MID: 0x67708a, STEEL_LIGHT: 0xb1bcd1,
    FOREST_MOSS: 0x1e4a2b, LEAF_GREEN: 0x3f8f47, GLOW_CYAN: 0x2cf4e8,
    CYAN_DARK: 0x117a82, BLOOD_RED: 0x8f1927, CRIMSON: 0xe02844,
    GOLD_DARK: 0x9c6b19, GOLD_BRIGHT: 0xffbe3c, PALE_BONE: 0xe8e0cf,
    WOOD_DARK: 0x422b1a, WOOD_MID: 0x6b4528, SAND_LIGHT: 0xd9bb86,
    CRIMSON_DARK: 0x641220, PURPLE_VOID: 0x5d2899, MAGENTA_GLOW: 0xe33df5,
    EMERALD_GLOW: 0x38f8a8, WHITE_FLASH: 0xf4f7ff
};

const PALETTE_SWATCH_LIST = Object.entries(FORGE_PALETTE).map(([name, hex]) => ({
    name, hex, css: '#' + hex.toString(16).padStart(6, '0')
}));

const PRESETS = [
    // Humanoids
    { id: 'unbound_seeker', label: 'Unbound Seeker', chassis: 'HUMANOID', head: 'HOOD', torso: 'CLOAK', shoulders: 'ASYM', arms: 'GAUNTLET', legs: 'BOOTS', colors: { primary: 0x1e4a2b, secondary: 0x1c2136, trim: 0xffbe3c, skin: 0xd9bb86, eyes: 0x2cf4e8 }, scale: 1.0 },
    { id: 'jess_nedaf', label: 'Dir. Jess Nedaf', chassis: 'HUMANOID', head: 'NEDAF', torso: 'TRENCH', shoulders: 'PACK', arms: 'SLEEVE', legs: 'BOOTS', colors: { primary: 0x1c2136, secondary: 0x3b3e52, trim: 0x2cf4e8, skin: 0xd9bb86, eyes: 0x2cf4e8 }, scale: 1.0 },
    { id: 'guardian_300', label: '300 Elite Guardian', chassis: 'HUMANOID', head: 'GREATHELM', torso: 'PLATE', shoulders: 'TWIN', arms: 'GAUNTLET', legs: 'GREAVES', colors: { primary: 0x67708a, secondary: 0x3b3e52, trim: 0xffbe3c, skin: 0x16141f, eyes: 0x2cf4e8 }, scale: 1.15 },
    { id: 'corvus_crow', label: 'Master Corvus Crow', chassis: 'HUMANOID', head: 'CROW', torso: 'CLOAK', shoulders: 'CAPE', arms: 'WRAPPED', legs: 'STALKER', colors: { primary: 0x16141f, secondary: 0x3b3e52, trim: 0xe8e0cf, skin: 0xe8e0cf, eyes: 0xe02844 }, scale: 1.0 },
    { id: 'wendigo_huntsman', label: 'The Huntsman (Stag)', chassis: 'HUMANOID', head: 'WENDIGO', torso: 'RIBS', shoulders: 'SPIKES', arms: 'CLAWS', legs: 'BEAST', colors: { primary: 0x422b1a, secondary: 0x16141f, trim: 0xe8e0cf, skin: 0xe8e0cf, eyes: 0xe02844 }, scale: 1.25 },
    { id: 'pale_sovereign', label: 'Korvan (Sovereign)', chassis: 'HUMANOID', head: 'CROWN', torso: 'PLATE', shoulders: 'SPIKES', arms: 'GAUNTLET', legs: 'GREAVES', colors: { primary: 0xb1bcd1, secondary: 0x1c2136, trim: 0x2cf4e8, skin: 0xe8e0cf, eyes: 0x2cf4e8 }, scale: 1.35 },
    // Quadrupeds (with mandatory tail)
    { id: 'razor_stag', label: 'Cullfield Razor-Stag', chassis: 'QUADRUPED', head: 'WENDIGO', torso: 'CLOAK', shoulders: 'SPIKES', arms: 'CLAWS', legs: 'BEAST', colors: { primary: 0x422b1a, secondary: 0x6b4528, trim: 0xe8e0cf, skin: 0xe8e0cf, eyes: 0xe02844 }, scale: 1.35 },
    { id: 'dire_wolf', label: 'Ash-Timber Wolf', chassis: 'QUADRUPED', head: 'SKULL', torso: 'RIBS', shoulders: 'NONE', arms: 'CLAWS', legs: 'BEAST', colors: { primary: 0x3b3e52, secondary: 0x16141f, trim: 0xb1bcd1, skin: 0xe8e0cf, eyes: 0xffbe3c }, scale: 1.15 },
    // Arachnids (8-Leg + tail)
    { id: 'slag_weevil', label: 'Slag-Weevil Matriarch', chassis: 'ARACHNID', head: 'GREATHELM', torso: 'PLATE', shoulders: 'SPIKES', arms: 'CLAWS', legs: 'BEAST', colors: { primary: 0x3b3e52, secondary: 0x16141f, trim: 0x38f8a8, skin: 0x67708a, eyes: 0x38f8a8 }, scale: 1.85 },
    { id: 'gloom_weaver', label: 'Gloom-Weaver Brood', chassis: 'ARACHNID', head: 'SKULL', torso: 'RIBS', shoulders: 'NONE', arms: 'CLAWS', legs: 'BEAST', colors: { primary: 0x16141f, secondary: 0x5d2899, trim: 0xe33df5, skin: 0x3b3e52, eyes: 0xe33df5 }, scale: 1.65 },
    // Dragons / Wyverns (dedicated wings OR wingsAsArms + tail)
    { id: 'worldwall_dragon', label: 'Abyssal World-Dragon', chassis: 'DRAGON', wingsAsArms: false, head: 'CROWN', torso: 'PLATE', shoulders: 'SPIKES', arms: 'CLAWS', legs: 'GREAVES', colors: { primary: 0x1c2136, secondary: 0x8f1927, trim: 0x2cf4e8, skin: 0x67708a, eyes: 0x2cf4e8 }, scale: 3.4 },
    { id: 'wyvern_stalker', label: 'Wyvern (Arm-Wings)', chassis: 'DRAGON', wingsAsArms: true, head: 'WENDIGO', torso: 'RIBS', shoulders: 'NONE', arms: 'CLAWS', legs: 'BEAST', colors: { primary: 0x641220, secondary: 0x16141f, trim: 0xffbe3c, skin: 0x422b1a, eyes: 0xffbe3c }, scale: 2.6 },
    // Static 3D Props
    { id: 'fuel_crate', label: 'Barrier Fuel Crate', chassis: 'PROP', head: 'HOOD', torso: 'PLATE', shoulders: 'NONE', arms: 'GAUNTLET', legs: 'BOOTS', colors: { primary: 0x1c2136, secondary: 0x67708a, trim: 0x2cf4e8, skin: 0xffbe3c, eyes: 0x2cf4e8 }, scale: 1.0 },
    { id: 'anchor_stone', label: 'Anchor-Stone Monolith', chassis: 'PROP', head: 'CROWN', torso: 'PLATE', shoulders: 'SPIKES', arms: 'GAUNTLET', legs: 'GREAVES', colors: { primary: 0x3b3e52, secondary: 0x16141f, trim: 0x38f8a8, skin: 0xb1bcd1, eyes: 0x38f8a8 }, scale: 1.4 }
];

const forgeState = {
    presetId: 'unbound_seeker',
    modelName: 'unbound_seeker_v1',
    chassis: 'HUMANOID',
    wingsAsArms: false,
    polySegs: 8,
    head: 'HOOD', torso: 'CLOAK', shoulders: 'ASYM', arms: 'GAUNTLET', legs: 'BOOTS',
    colors: { primary: 0x1e4a2b, secondary: 0x1c2136, trim: 0xffbe3c, skin: 0xd9bb86, eyes: 0x2cf4e8 },
    activeChannel: 'primary',
    paintMode: 'VERTEX',
    vertexAO: true,
    lockHeight: true,
    manifestScale: 1.0,
    bulk: 1.0, shoulderScale: 1.0, headScale: 1.0,
    animMode: 'WALK',
    testWeapon: 'CLEAVER',
    ditherOn: true,
    uhd4kOn: false,
    wireframeOn: false,
    pivotsOn: true,
    isExternalMode: false,
    externalRoot: null,
    externalRawScene: null,
    nodeMap: {},
    customInflatedGroup: null,
    time: 0,
    activeBrushHex: '#2cf4e8',
    brushSize: 2
};
