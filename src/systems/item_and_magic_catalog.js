// ============================================================================
// Dark Forest Engine — Headless Master Item, Loadout & Magic Spell Catalog
// File: src/systems/item_and_magic_catalog.js
// Pure ES Module (Zero DOM / Zero Three.js dependencies, deterministic & null-safe)
// ============================================================================

export const ITEM_CATEGORIES = Object.freeze({
    ALL: 'ALL',
    WEAPONS: 'WEAPONS',
    APPAREL: 'APPAREL',
    CONSUMABLES: 'CONSUMABLES',
    RELICS: 'RELICS'
});

export const MAGIC_SCHOOLS = Object.freeze({
    ALL: 'ALL',
    DESTRUCTION: 'DESTRUCTION',
    VOID_ALTERATION: 'VOID_ALTERATION',
    SHADOW_LIGHT: 'SHADOW_LIGHT',
    CONJURATION: 'CONJURATION'
});

export const QUICK_SLOT_KEYS = Object.freeze(['3', '4', '5', '6', '7', '8']);

export const OBLIVION_MASTERY_TIERS = Object.freeze([
    { id: 'NOVICE',      label: 'Novice',      min: 0,   max: 24.99,  color: '#94a3b8' },
    { id: 'APPRENTICE',  label: 'Apprentice',  min: 25,  max: 49.99,  color: '#cbd5e1' },
    { id: 'JOURNEYMAN',  label: 'Journeyman',  min: 50,  max: 74.99,  color: '#34d399' },
    { id: 'EXPERT',      label: 'Expert',      min: 75,  max: 119.99, color: '#38bdf8' },
    { id: 'MASTER',      label: 'True Master', min: 120, max: 150.99, color: '#fbbf24' },
    { id: 'GRANDMASTER', label: 'Ascendant',   min: 151, max: 184.99, color: '#c084fc' },
    { id: 'LEGENDARY',   label: 'Legendary (>185 Atrophy)', min: 185, max: 200, color: '#f43f5e' }
]);

export function getSkillMasteryTier(points = 0) {
    const p = Math.max(0, Math.min(200, Number(points) || 0));
    for (let i = OBLIVION_MASTERY_TIERS.length - 1; i >= 0; i--) {
        if (p >= OBLIVION_MASTERY_TIERS[i].min) return OBLIVION_MASTERY_TIERS[i];
    }
    return OBLIVION_MASTERY_TIERS[0];
}

export const MASTER_ITEM_CATALOG = Object.freeze([
    // --- WEAPONS (1:1 mapped to KinematicsBridge WEAPON_CONFIGS) ---
    { id: 'wpn_ironbark_greatsword', name: 'Ironbark Great-Cleaver', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'sword_2h', icon: '⚔️', weight: 9.5, value: 85, damage: 44, reach: 2.5, speed: 0.85, houseOrigin: 'House Grim', lore: 'Heavy 2H cleaver forged with Grimsby chain-slag and Ironbark grip wrappings. Supports 15 greatsword stances.', stackable: false, starterQty: 1 },
    { id: 'wpn_dusken_katana', name: 'Dusken Velvet-Edge Katana', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'sword_1h', icon: '🗡️', weight: 3.4, value: 78, damage: 34, reach: 1.9, speed: 1.15, houseOrigin: 'House Dusken', lore: 'Curved 1H dueling blade balanced for kinetic-silk footwork. Supports 15 katana stances and scabbard draws.', stackable: false, starterQty: 1 },
    { id: 'wpn_terminus_spear', name: 'Terminus Palisade Spear', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'spear', icon: '🔱', weight: 4.8, value: 62, damage: 36, reach: 3.1, speed: 1.0, houseOrigin: 'House Terminus', lore: 'Ghost-Pine haft tipped with basalt-hardened steel issued to the 300 Guardians of World\'s End Gate.', stackable: false, starterQty: 1 },
    { id: 'wpn_blackwood_greataxe', name: 'Blackwood Slag-Cleaver Greataxe', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'axe_2h', icon: '🪓', weight: 11.2, value: 92, damage: 50, reach: 2.4, speed: 0.78, houseOrigin: 'House Blackwood', lore: 'Broad crust-mining execution axe quenched in Slag-Weevil catalyst oils.', stackable: false, starterQty: 1 },
    { id: 'wpn_grimsby_warhammer', name: 'Grimsby Anchor Warhammer', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'warhammer_2h', icon: '🔨', weight: 12.6, value: 96, damage: 54, reach: 2.3, speed: 0.72, houseOrigin: 'House Grim', lore: 'Cast from excess 50-ton bedrock chain iron. Delivers staggering blunt trauma through armor.', stackable: false, starterQty: 0 },
    { id: 'wpn_hollow_hatchet', name: 'Hollow-Creek Boarding Axe', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'axe_1h', icon: '🪓', weight: 3.2, value: 44, damage: 30, reach: 1.8, speed: 1.08, houseOrigin: 'House Hollow', lore: 'One-handed iron-leather wrapped axe favored along stilt-ward sluices.', stackable: false, starterQty: 0 },
    { id: 'wpn_ashen_mace', name: 'Ashen Basalt Flanged Mace', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'mace_1h', icon: '🏏', weight: 4.1, value: 52, damage: 33, reach: 1.75, speed: 1.02, houseOrigin: 'House Ashen', lore: 'Geothermal basalt flanges resisting spatial rot across fortnightly Shifts.', stackable: false, starterQty: 0 },
    { id: 'wpn_crow_dagger', name: 'Rookery Shadow-Fang Dagger', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'dagger_1h', icon: '🔪', weight: 1.1, value: 48, damage: 24, reach: 1.4, speed: 1.38, houseOrigin: 'House Crow', lore: 'Whisper Guild stiletto grooved for Siphon-Vine cold resin coatings and rapid parries.', stackable: false, starterQty: 1 },
    { id: 'wpn_chancery_crossbow', name: 'Chancery Compliance Arbalest', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'crossbow', icon: '🏹', weight: 5.8, value: 88, damage: 42, reach: 14.0, speed: 0.9, houseOrigin: 'House Aethel', lore: 'Winch-drawn heavy arbalest piercing fortified palisades at distance.', stackable: false, starterQty: 0 },
    { id: 'wpn_blightwatch_carbine', name: 'Blightwatch Conduit-Carbine', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'rifle', icon: '🔫', weight: 6.2, value: 115, damage: 48, reach: 16.0, speed: 0.88, houseOrigin: 'House Blightwatch', lore: 'Petrified Ghost-Pine thermal conduit launcher firing pressurized Pre-Fuel slugs.', stackable: false, starterQty: 0 },
    { id: 'arm_dagger', name: 'Quillon Dagger', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'dagger_1h', icon: '🔪', weight: 1.0, value: 66, damage: 22, reach: 1.4, speed: 1.4, model: 'wpn_dagger', tier: 'common', length: 0.44, grip: 0.2, houseOrigin: 'Unaligned', lore: 'Quillon Dagger.', stackable: false, starterQty: 0 },
    { id: 'arm_shortsword', name: 'Arming Sword', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'sword_1h', icon: '🗡️', weight: 2.6, value: 90, damage: 30, reach: 1.8, speed: 1.2, model: 'wpn_shortsword', tier: 'common', length: 0.8, grip: 0.11, houseOrigin: 'Unaligned', lore: 'Arming Sword.', stackable: false, starterQty: 0 },
    { id: 'arm_longsword', name: 'Hand-and-a-Half Longsword', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'sword_2h', icon: '⚔️', weight: 4.2, value: 120, damage: 40, reach: 2.4, speed: 0.98, model: 'wpn_longsword', tier: 'common', length: 1.2, grip: 0.14, houseOrigin: 'Unaligned', lore: 'Hand-and-a-Half Longsword.', stackable: false, starterQty: 0 },
    { id: 'arm_greatsword', name: 'Zweihander', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'sword_2h', icon: '⚔️', weight: 8.5, value: 150, damage: 50, reach: 2.7, speed: 0.8, model: 'wpn_greatsword', tier: 'common', length: 1.65, grip: 0.17, houseOrigin: 'Unaligned', lore: 'Zweihander.', stackable: false, starterQty: 0 },
    { id: 'arm_spear', name: 'Winged War Spear', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'spear', icon: '🔱', weight: 4.4, value: 108, damage: 36, reach: 3.1, speed: 1.0, model: 'wpn_spear', tier: 'common', length: 2.1, grip: 0.36, houseOrigin: 'Unaligned', lore: 'Winged War Spear.', stackable: false, starterQty: 0 },
    { id: 'arm_axe', name: 'Bearded War Axe', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'axe_1h', icon: '🪓', weight: 3.0, value: 96, damage: 32, reach: 1.8, speed: 1.06, model: 'wpn_axe', tier: 'common', length: 0.8, grip: 0.14, houseOrigin: 'Unaligned', lore: 'Bearded War Axe.', stackable: false, starterQty: 0 },
    { id: 'arm_crossbow', name: 'Stirrup Crossbow', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'crossbow', icon: '🏹', weight: 5.6, value: 126, damage: 42, reach: 14.0, speed: 0.8, model: 'wpn_crossbow', tier: 'common', length: 0.9, grip: 0.4, houseOrigin: 'Unaligned', lore: 'Stirrup Crossbow.', stackable: false, starterQty: 0 },
    { id: 'arm_staff', name: 'Wayfarer Staff', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'spear', icon: '🌿', weight: 3.0, value: 72, damage: 24, reach: 2.6, speed: 1.1, model: 'wpn_staff', tier: 'common', length: 1.8, grip: 0.4, houseOrigin: 'Unaligned', lore: 'Wayfarer Staff.', stackable: false, starterQty: 0 },
    { id: 'myth_greatsword', name: 'Sovereign Grief', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'sword_2h', icon: '⚔️', weight: 9, value: 264, damage: 88, reach: 2.9, speed: 0.85, model: 'myth_greatsword', tier: 'mythic', length: 1.85, grip: 0.18, houseOrigin: 'Unaligned', lore: 'Sovereign Grief.', stackable: false, starterQty: 0 },
    { id: 'myth_longsword', name: 'Pale Oath', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'sword_2h', icon: '⚔️', weight: 4, value: 210, damage: 70, reach: 2.5, speed: 1.05, model: 'myth_longsword', tier: 'mythic', length: 1.3, grip: 0.16, houseOrigin: 'Unaligned', lore: 'Pale Oath.', stackable: false, starterQty: 0 },
    { id: 'myth_spear', name: 'Antlered Vigil', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'spear', icon: '⚔️', weight: 5, value: 198, damage: 66, reach: 3.3, speed: 1.05, model: 'myth_spear', tier: 'mythic', length: 2.2, grip: 0.34, houseOrigin: 'Unaligned', lore: 'Antlered Vigil.', stackable: false, starterQty: 0 },
    { id: 'myth_axe', name: 'Crownsplitter', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'axe_2h', icon: '⚔️', weight: 11, value: 276, damage: 92, reach: 2.6, speed: 0.78, model: 'myth_axe', tier: 'mythic', length: 1.55, grip: 0.16, houseOrigin: 'Unaligned', lore: 'Crownsplitter.', stackable: false, starterQty: 0 },
    { id: 'myth_dagger', name: 'Kingsfang', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'dagger_1h', icon: '⚔️', weight: 1, value: 132, damage: 44, reach: 1.5, speed: 1.45, model: 'myth_dagger', tier: 'mythic', length: 0.5, grip: 0.2, houseOrigin: 'Unaligned', lore: 'Kingsfang.', stackable: false, starterQty: 0 },
    { id: 'myth_crossbow', name: 'Stagheart Arbalest', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'crossbow', icon: '⚔️', weight: 7, value: 228, damage: 76, reach: 16.0, speed: 0.85, model: 'myth_crossbow', tier: 'mythic', length: 1.0, grip: 0.4, houseOrigin: 'Unaligned', lore: 'Stagheart Arbalest.', stackable: false, starterQty: 0 },
    { id: 'evil_greatsword', name: 'Gravemaw', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'sword_2h', icon: '⚔️', weight: 10, value: 282, damage: 94, reach: 2.9, speed: 0.8, model: 'evil_greatsword', tier: 'evil', length: 1.85, grip: 0.18, houseOrigin: 'Unaligned', lore: 'Gravemaw.', stackable: false, starterQty: 0 },
    { id: 'evil_axe', name: 'Widowmaker', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'axe_2h', icon: '⚔️', weight: 12, value: 294, damage: 98, reach: 2.6, speed: 0.74, model: 'evil_axe', tier: 'evil', length: 1.55, grip: 0.16, houseOrigin: 'Unaligned', lore: 'Widowmaker.', stackable: false, starterQty: 0 },
    { id: 'evil_dagger', name: 'Carrion Tooth', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'dagger_1h', icon: '⚔️', weight: 1, value: 144, damage: 48, reach: 1.5, speed: 1.45, model: 'evil_dagger', tier: 'evil', length: 0.5, grip: 0.2, houseOrigin: 'Unaligned', lore: 'Carrion Tooth.', stackable: false, starterQty: 0 },
    { id: 'evil_spear', name: 'Reaping Hymn', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'spear', icon: '⚔️', weight: 6, value: 216, damage: 72, reach: 3.3, speed: 1.0, model: 'evil_spear', tier: 'evil', length: 2.2, grip: 0.34, houseOrigin: 'Unaligned', lore: 'Reaping Hymn.', stackable: false, starterQty: 0 },
    { id: 'evil_crossbow', name: 'Nightwing', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'crossbow', icon: '⚔️', weight: 7, value: 246, damage: 82, reach: 16.0, speed: 0.8, model: 'evil_crossbow', tier: 'evil', length: 1.0, grip: 0.4, houseOrigin: 'Unaligned', lore: 'Nightwing.', stackable: false, starterQty: 0 },
    { id: 'evil_staff', name: 'Horned Testament', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'spear', icon: '⚔️', weight: 4, value: 180, damage: 60, reach: 2.8, speed: 1.0, model: 'evil_staff', tier: 'evil', length: 1.9, grip: 0.4, houseOrigin: 'Unaligned', lore: 'Horned Testament.', stackable: false, starterQty: 0 },
    { id: 'nor_axe', name: 'Levy Hand Axe', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'axe_1h', icon: '🪓', weight: 2.6, value: 90, damage: 30, reach: 1.8, speed: 1.08, model: 'wpn_norse_axe', tier: 'common', length: 0.75, grip: 0.14, houseOrigin: 'Unaligned', lore: 'Levy Hand Axe.', stackable: false, starterQty: 0 },
    { id: 'nor_sword', name: 'Oath-Sworn Blade', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'sword_2h', icon: '⚔️', weight: 3.6, value: 160, damage: 46, reach: 2.4, speed: 1.04, model: 'wpn_norse_sword', tier: 'rare', length: 1.15, grip: 0.13, houseOrigin: 'Unaligned', lore: 'Oath-Sworn Blade.', stackable: false, starterQty: 0 },
    { id: 'nor_spear', name: 'Jarl\'s Winged Spear', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'spear', icon: '🔱', weight: 4.6, value: 200, damage: 58, reach: 3.2, speed: 1.0, model: 'wpn_norse_spear', tier: 'legendary', length: 2.2, grip: 0.36, houseOrigin: 'Unaligned', lore: 'Jarl\'s Winged Spear.', stackable: false, starterQty: 0 },
    { id: 'nor_greataxe', name: 'Serpent-Coil Dane Axe', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'axe_2h', icon: '🪓', weight: 9.5, value: 276, damage: 90, reach: 2.7, speed: 0.8, model: 'wpn_norse_greataxe', tier: 'mythic', length: 1.6, grip: 0.16, houseOrigin: 'Unaligned', lore: 'Serpent-Coil Dane Axe.', stackable: false, starterQty: 0 },
    { id: 'nor_greatsword', name: 'Raven King\'s Due', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'sword_2h', icon: '⚔️', weight: 8, value: 400, damage: 120, reach: 3.0, speed: 0.92, model: 'wpn_norse_greatsword', tier: 'ultima', length: 1.85, grip: 0.18, houseOrigin: 'Unaligned', lore: 'Raven King\'s Due.', stackable: false, starterQty: 0 },
    { id: 'nor_ultima_spear', name: 'Pale Morning', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'spear', icon: '🔱', weight: 5.5, value: 400, damage: 104, reach: 3.5, speed: 1.05, model: 'wpn_norse_ultima_spear', tier: 'ultima', length: 2.35, grip: 0.36, houseOrigin: 'Unaligned', lore: 'Pale Morning.', stackable: false, starterQty: 0 },
    { id: 'wpn_unarmed_cestus', name: 'Bare Seeker Knuckles', category: ITEM_CATEGORIES.WEAPONS, slot: 'weapon', rigKey: 'weaponType', rigValue: 'unarmed', icon: '✊', weight: 0.0, value: 0, damage: 16, reach: 1.25, speed: 1.35, houseOrigin: 'Unaligned', lore: 'Unencumbered hand-to-hand striking stance with minimal stamina draw.', stackable: false, starterQty: 1 },
    // --- OFF-HAND GEAR (1:1 mapped to KinematicsBridge setOffHand) ---
    { id: 'off_heater_shield', name: 'Iron-Leather Heater Shield', category: ITEM_CATEGORIES.APPAREL, slot: 'offhand', rigKey: 'offHandType', rigValue: 'shield', icon: '🛡️', weight: 4.4, value: 56, armor: 14, houseOrigin: 'House Hollow', lore: 'Waterproofed iron-leather kite shield granting major Kenshi parry and auto-block reliability.', stackable: false, starterQty: 1 },
    { id: 'off_slag_torch', name: 'Slag-Weevil Torch Lantern', category: ITEM_CATEGORIES.APPAREL, slot: 'offhand', rigKey: 'offHandType', rigValue: 'torch', icon: '🔥', weight: 1.4, value: 22, armor: 0, providesLight: true, houseOrigin: 'House Thorn', lore: 'Smokeless wax-and-slag lantern illuminating the Dark Forest canopy without tying light to weapon attacks.', stackable: false, starterQty: 1 },
    { id: 'off_lacquered_scabbard', name: 'Dusken Lacquered Scabbard', category: ITEM_CATEGORIES.APPAREL, slot: 'offhand', rigKey: 'offHandType', rigValue: 'scabbard', icon: '🎋', weight: 0.9, value: 26, armor: 2, houseOrigin: 'House Dusken', lore: 'Paired off-hand saya for 1H Katanas enabling iaijutsu quick-draw posture.', stackable: false, starterQty: 1 },
    { id: 'off_parrying_dirk', name: 'Crow Parrying Dirk', category: ITEM_CATEGORIES.APPAREL, slot: 'offhand', rigKey: 'offHandType', rigValue: 'dagger', icon: '🗡️', weight: 1.0, value: 38, armor: 6, houseOrigin: 'House Crow', lore: 'Main-gauche off-hand blade adding parry deflection against sword strikes.', stackable: false, starterQty: 0 },
    // --- THE SEEKER'S OWN SET (each piece is its own mesh on the body) ---
    { id: 'arm_set_pauldron', name: 'Dented Iron Pauldron', category: ITEM_CATEGORIES.APPAREL, slot: 'shoulder', rigKey: 'gearShoulder', rigValue: 'none', wear: 'armor_shoulder', icon: '🛡️', weight: 2.5, value: 60, armor: 7, houseOrigin: 'Unaligned', starterQty: 1, lore: 'One plate, for the side that leads.' },
    { id: 'arm_set_cuirass', name: 'Patched Leather Cuirass', category: ITEM_CATEGORIES.APPAREL, slot: 'chest', rigKey: 'gearChest', rigValue: 'gi', wear: 'armor_chest', icon: '🦺', weight: 5.0, value: 70, armor: 14, houseOrigin: 'Unaligned', starterQty: 1, lore: 'Boiled hide, restrapped more than once.' },
    { id: 'arm_set_bracers', name: 'Wrapped Leather Bracers', category: ITEM_CATEGORIES.APPAREL, slot: 'arms', rigKey: 'gearArms', rigValue: 'none', wear: 'armor_arms', icon: '🧤', weight: 1.2, value: 30, armor: 5, houseOrigin: 'Unaligned', starterQty: 1, lore: 'Linen under leather, tied off with cord.' },
    { id: 'arm_set_belt', name: 'Pouched War Belt', category: ITEM_CATEGORIES.APPAREL, slot: 'waist', rigKey: 'gearWaist', rigValue: 'none', wear: 'armor_waist', icon: '🪢', weight: 1.0, value: 22, armor: 2, houseOrigin: 'Unaligned', starterQty: 1, lore: 'Three pouches and a long tongue of strap.' },
    { id: 'arm_set_greaves', name: 'Iron Greaves', category: ITEM_CATEGORIES.APPAREL, slot: 'legs', rigKey: 'gearLegs', rigValue: 'plated', wear: 'armor_legs', icon: '🦵', weight: 4.0, value: 55, armor: 10, houseOrigin: 'Unaligned', starterQty: 1, lore: 'Shin and knee, hammered out of old stock.' },
    { id: 'arm_set_boots', name: 'Worn Marching Boots', category: ITEM_CATEGORIES.APPAREL, slot: 'boots', rigKey: 'gearBoots', rigValue: 'plated', wear: 'armor_feet', icon: '🥾', weight: 2.0, value: 28, armor: 5, houseOrigin: 'Unaligned', starterQty: 1, lore: 'Resoled twice and still holding.' },
    // --- HEAD / CHEST / PACK / LEGS / BOOTS (1:1 mapped to KinematicsBridge setGearSlots) ---
    { id: 'rag_shirt', name: 'Tattered Shirt', category: ITEM_CATEGORIES.APPAREL, slot: 'chest', rigKey: 'gearChest', rigValue: 'gi', wear: 'rag_shirt', icon: '👕', weight: 0.4, value: 1, armor: 0, houseOrigin: 'Unaligned', lore: 'What the night in the woods left of a good linen shirt.' },
    { id: 'rag_trousers', name: 'Tattered Trousers', category: ITEM_CATEGORIES.APPAREL, slot: 'legs', rigKey: 'gearLegs', rigValue: 'cargo', icon: '👖', weight: 0.5, value: 1, armor: 0, houseOrigin: 'Unaligned', lore: 'Torn at the shin and stiff with mud.' },
    { id: 'arm_head_kabuto', name: 'Obsidian Crest Kabuto', category: ITEM_CATEGORIES.APPAREL, slot: 'head', rigKey: 'gearHead', rigValue: 'kabuto', icon: '⛑️', weight: 3.5, value: 68, armor: 12, houseOrigin: 'House Terminus', lore: 'Heavy faceted helm with iron neck-guard plates forged for mountain-gate sentinels.', stackable: false, starterQty: 1 },
    { id: 'arm_head_hood', name: 'Whisper-Guild Shadow Hood', category: ITEM_CATEGORIES.APPAREL, slot: 'head', rigKey: 'gearHead', rigValue: 'hood', icon: '🥷', weight: 1.0, value: 34, armor: 5, houseOrigin: 'House Crow', lore: 'Light cowl woven with soot-dyed kinetic silk that masks identity in fog.', stackable: false, starterQty: 1 },
    { id: 'arm_head_strawhat', name: 'Rattan Shift-Wanderer Hat', category: ITEM_CATEGORIES.APPAREL, slot: 'head', rigKey: 'gearHead', rigValue: 'strawhat', icon: '👒', weight: 0.8, value: 20, armor: 3, houseOrigin: 'House Oakheart', lore: 'Wide-brimmed ironwood-reed hat worn by shift scouts and wandering ronin.', stackable: false, starterQty: 1 },
    { id: 'arm_head_topknot', name: 'Chancery Topknot Circlet', category: ITEM_CATEGORIES.APPAREL, slot: 'head', rigKey: 'gearHead', rigValue: 'topknot', icon: '👑', weight: 0.2, value: 28, armor: 1, houseOrigin: 'House Aethel', lore: 'Zero-encumbrance ceremonial iron hair-clasp signifying noble literacy.', stackable: false, starterQty: 0 },
    { id: 'arm_chest_plate', name: 'Chain-Warden Faceted Plate', category: ITEM_CATEGORIES.APPAREL, slot: 'chest', rigKey: 'gearChest', rigValue: 'plate', icon: '🦺', weight: 8.0, value: 110, armor: 24, houseOrigin: 'House Aethel', lore: 'Beveled obsidian-iron cuirass with 3-tier sode shoulder pauldrons.', stackable: false, starterQty: 1 },
    { id: 'arm_chest_dustcoat', name: 'Dunes-Drifter Heavy Dustcoat', category: ITEM_CATEGORIES.APPAREL, slot: 'chest', rigKey: 'gearChest', rigValue: 'dustcoat', icon: '🧥', weight: 3.5, value: 64, armor: 12, houseOrigin: 'House Wraith', lore: 'Leviathan-hide longcoat resisting sand-scour and freezing forest drizzle.', stackable: false, starterQty: 1 },
    { id: 'arm_chest_gi', name: 'Kinetic-Silk Seeker Gi', category: ITEM_CATEGORIES.APPAREL, slot: 'chest', rigKey: 'gearChest', rigValue: 'gi', icon: '🥋', weight: 1.5, value: 42, armor: 7, houseOrigin: 'House Dusken', lore: 'Supple Gloom-Weaver textile allowing full athletic stride and rapid sword stances.', stackable: false, starterQty: 1 },
    { id: 'arm_chest_barbarian', name: 'Tribal Cross-Strap Harness', category: ITEM_CATEGORIES.APPAREL, slot: 'chest', rigKey: 'gearChest', rigValue: 'barbarian', icon: '🦴', weight: 0.8, value: 14, armor: 5, houseOrigin: 'Unaligned', lore: 'Rough-cut resin-stitched leather cross-harness worn by Wasteland & Forest wanderers.', stackable: false, starterQty: 1 },
    { id: 'arm_pack_thief', name: 'Rookery Courier Satchel', category: ITEM_CATEGORIES.APPAREL, slot: 'pack', rigKey: 'gearPack', rigValue: 'thief', icon: '🎒', weight: 4.5, value: 46, armor: 2, carryBonus: 30, houseOrigin: 'House Crow', lore: 'Low-profile leather pack adding +30 kg carry capacity with minimal sprint penalty.', stackable: false, starterQty: 1 },
    { id: 'arm_pack_trader', name: 'Factor Barrier-Fuel Frame Pack', category: ITEM_CATEGORIES.APPAREL, slot: 'pack', rigKey: 'gearPack', rigValue: 'trader', icon: '🧳', weight: 14.0, value: 75, armor: 4, carryBonus: 75, houseOrigin: 'House Shadowfen', lore: 'Heavy timber-and-chain cargo frame (+75 kg carry capacity) built for King\'s Chain hauls.', stackable: false, starterQty: 0 },
    { id: 'arm_legs_plated', name: 'Kusazuri Plated Greaves', category: ITEM_CATEGORIES.APPAREL, slot: 'legs', rigKey: 'gearLegs', rigValue: 'plated', icon: '🦵', weight: 5.5, value: 72, armor: 15, houseOrigin: 'House Grim', lore: 'Three-tier articulated iron tassets guarding thighs against severing strikes.', stackable: false, starterQty: 1 },
    { id: 'arm_legs_hakama', name: 'Velvet-Keep Pleated Hakama', category: ITEM_CATEGORIES.APPAREL, slot: 'legs', rigKey: 'gearLegs', rigValue: 'hakama', icon: '👖', weight: 2.5, value: 44, armor: 8, houseOrigin: 'House Dusken', lore: 'Flowing armored pleats obscuring footwork telemetry from rival duelists.', stackable: false, starterQty: 1 },
    { id: 'arm_legs_cargo', name: 'Mire-Stalker Field Trousers', category: ITEM_CATEGORIES.APPAREL, slot: 'legs', rigKey: 'gearLegs', rigValue: 'cargo', icon: '🩳', weight: 1.2, value: 24, armor: 4, houseOrigin: 'House Mire', lore: 'Waxed swamp-cloth legwear fitted with reagent specimen pouches.', stackable: false, starterQty: 1 },
    { id: 'arm_legs_loincloth', name: 'Frayed Hide Loincloth', category: ITEM_CATEGORIES.APPAREL, slot: 'legs', rigKey: 'gearLegs', rigValue: 'loincloth', icon: '🐺', weight: 0.6, value: 10, armor: 3, houseOrigin: 'Unaligned', lore: 'Frayed animal pelt loincloth bound with a carved bone clasp and leather waist belt.', stackable: false, starterQty: 1 },
    { id: 'arm_boots_plated', name: 'Iron-Shod Sabatons', category: ITEM_CATEGORIES.APPAREL, slot: 'boots', rigKey: 'gearBoots', rigValue: 'plated', icon: '🥾', weight: 3.0, value: 45, armor: 8, houseOrigin: 'House Terminus', lore: 'Hobnailed iron boots offering solid footing on wet cobblestones and alpine scree.', stackable: false, starterQty: 1 },
    { id: 'arm_boots_sandals', name: 'Ghost-Pine Ash Sandals', category: ITEM_CATEGORIES.APPAREL, slot: 'boots', rigKey: 'gearBoots', rigValue: 'sandals', icon: '🩴', weight: 0.8, value: 16, armor: 2, houseOrigin: 'House Oakheart', lore: 'Feather-light woven sandals ideal for silent stealth and wall-running sprints.', stackable: false, starterQty: 1 },
    // --- HOUSE ARMOR PALETTES ---
    { id: 'pal_barbarian', name: 'Tribal Barbarian Skin & Pelt', category: ITEM_CATEGORIES.APPAREL, slot: 'palette', rigKey: 'paletteId', rigValue: 'barbarian', icon: '🪵', weight: 0.0, value: 15, armor: 0, houseOrigin: 'Unaligned', lore: 'Weathered bare-chested barbarian complexion paired with frayed fur pelt and bone toggles.', stackable: false, starterQty: 1 },
    { id: 'pal_obsidian', name: 'Shadow Steel Livery', category: ITEM_CATEGORIES.APPAREL, slot: 'palette', rigKey: 'paletteId', rigValue: 'obsidian', icon: '🎨', weight: 0.0, value: 30, armor: 0, houseOrigin: 'House Terminus', lore: 'Dark slate steel finish trimmed with cyan runic frost.', stackable: false, starterQty: 1 },
    { id: 'pal_vermilion', name: 'Concept Vermilion Livery', category: ITEM_CATEGORIES.APPAREL, slot: 'palette', rigKey: 'paletteId', rigValue: 'vermilion', icon: '🎨', weight: 0.0, value: 30, armor: 0, houseOrigin: 'House Aethel', lore: 'Burnished vermilion lacquer and antique gold trim.', stackable: false, starterQty: 1 },
    { id: 'pal_crimson', name: 'Crimson Ronin Livery', category: ITEM_CATEGORIES.APPAREL, slot: 'palette', rigKey: 'paletteId', rigValue: 'crimson', icon: '🎨', weight: 0.0, value: 30, armor: 0, houseOrigin: 'House Cull', lore: 'Deep blood-lacquer armor with amber heraldic cords.', stackable: false, starterQty: 1 },
    { id: 'pal_teal', name: 'Vanguard Teal Livery', category: ITEM_CATEGORIES.APPAREL, slot: 'palette', rigKey: 'paletteId', rigValue: 'teal', icon: '🎨', weight: 0.0, value: 30, armor: 0, houseOrigin: 'House Wraith', lore: 'Deep abyssal-teal plate paired with crimson mantle scarf.', stackable: false, starterQty: 1 },
    { id: 'pal_cobalt', name: 'Royal Cobalt Livery', category: ITEM_CATEGORIES.APPAREL, slot: 'palette', rigKey: 'paletteId', rigValue: 'cobalt', icon: '🎨', weight: 0.0, value: 30, armor: 0, houseOrigin: 'House Gloom', lore: 'Imperial cobalt steel inlaid with gilded silica filigree.', stackable: false, starterQty: 1 },
    // --- CANONICAL CONSUMABLES & ALCHEMICAL REAGENTS ---
    { id: 'con_spiced_ration', name: 'Royal Spiced Expedition Ration', category: ITEM_CATEGORIES.CONSUMABLES, slot: 'consumable', icon: '🍖', weight: 0.6, value: 8, effect: { hunger: 38, warmth: 18, hp: 12 }, houseOrigin: 'House Mire', lore: 'Smoked venison and thermal-cultivated grain cake restoring Hunger (+38), Warmth (+18), and Vitae (+12).', stackable: true, starterQty: 3 },
    { id: 'con_pale_cap_extract', name: 'Bleakmire Pale Cap Tonic', category: ITEM_CATEGORIES.CONSUMABLES, slot: 'consumable', icon: '🧪', weight: 0.4, value: 16, effect: { magicka: 55, ward: 25 }, houseOrigin: 'House Bleak', lore: 'Stabilizing fungal extract from the Titan Graves restoring Runic Magicka (+55) and Ward (+25).', stackable: true, starterQty: 3 },
    { id: 'con_siphon_vine_resin', name: 'Siphon-Vine Cold Resin', category: ITEM_CATEGORIES.CONSUMABLES, slot: 'consumable', icon: '🫙', weight: 0.5, value: 14, effect: { hp: 35, magicka: 20, cauterize: true }, houseOrigin: 'House Widow', lore: 'Chilled canopy sap sealing bleeding wounds immediately (+35 Vitae, +20 Magicka, stops limb bleed).', stackable: true, starterQty: 2 },
    { id: 'con_ironbark_salve', name: 'Ironbark Runic Dust Salve', category: ITEM_CATEGORIES.CONSUMABLES, slot: 'consumable', icon: '✨', weight: 0.4, value: 20, effect: { ward: 60, warmth: 35, speedBuffSec: 10 }, houseOrigin: 'House Gallows', lore: 'Milled 14-day reset Ironbark dust brewed into a stimulant (+60 Ward, +35 Warmth, 10s Speed Rush).', stackable: true, starterQty: 2 },
    { id: 'con_barrier_fuel_crate', name: 'Imprinted Barrier Fuel Crate', category: ITEM_CATEGORIES.CONSUMABLES, slot: 'consumable', icon: '🛢️', weight: 4.0, value: 28, effect: { fuelAdd: 1, warmth: 45, magicka: 35 }, houseOrigin: 'House Aethel', lore: 'Stage-8 Royal Crucible Barrier Fuel for anchor braziers or emergency warmth and runic charge.', stackable: true, starterQty: 2 },
    // --- RELICS, KEY ITEMS & CANONICAL COMMODITIES ---
    { id: 'rel_ancient_tome', name: 'Ancient Tome of The Weave', category: ITEM_CATEGORIES.RELICS, slot: 'relic', icon: '📖', weight: 1.5, value: 250, effect: { unlockAncientTome: true }, houseOrigin: 'The Weave', lore: 'Pre-fracture leather codex unlocking party-only Purple Pocket-Storage Portals ([2]) with two-way scrying.', stackable: false, starterQty: 0 },
    { id: 'rel_basalt_tablet', name: 'Ashen Diamond-Cut Basalt Tablet', category: ITEM_CATEGORIES.RELICS, slot: 'relic', icon: '🪨', weight: 2.2, value: 40, effect: { loreXp: 8 }, houseOrigin: 'House Ashen', lore: 'Shift-proof Elder Futhark slab preserving objective 18,000-year chronicles. Study for +8 Lore XP.', stackable: true, starterQty: 1 },
    { id: 'rel_iron_cage', name: 'Chancery Containment Iron Cage', category: ITEM_CATEGORIES.RELICS, slot: 'relic', icon: '⛓️', weight: 8.5, value: 18, houseOrigin: 'House Grim', lore: 'Collapsible restraint cage used to transport KO\'d targets to Settlement Inquest Chambers.', stackable: true, starterQty: 1 }
]);
export const MASTER_MAGIC_CATALOG = Object.freeze([
    { id: 'stroke', name: 'Arc Lightning Stroke', school: MAGIC_SCHOOLS.DESTRUCTION, icon: '⚡', runeGlyph: 'ᛊ Sowilo', magickaCost: 18, cooldown: 0.75, damage: 42, radius: 4.2, range: 9.0, vfxKind: 'stroke', skillId: 'runic_ward_channeling', defaultQuickSlot: '3', lore: 'Fires a forked Elder Futhark arc-lightning bolt directly ahead, scorching ground ash and shocking hostiles. Decoupled from melee swings.' },
    { id: 'sky_bolt', name: '7-Step Sky Conduit Bolt', school: MAGIC_SCHOOLS.DESTRUCTION, icon: '🌩️', runeGlyph: 'ᚦ Thurisaz', magickaCost: 26, cooldown: 1.4, damage: 58, radius: 4.8, range: 12.0, vfxKind: 'sky_bolt', skillId: 'runic_ward_channeling', lore: 'Calls a vertical 7-step sky lightning strike down upon the nearest enemy or target point ahead. Decoupled from default melee attacks.' },
    { id: 'blast', name: '6-Sigil Solar Fire Blast', school: MAGIC_SCHOOLS.DESTRUCTION, icon: '🔥', runeGlyph: 'ᚲ Kenaz', magickaCost: 34, cooldown: 2.6, damage: 74, radius: 6.5, range: 8.5, vfxKind: 'blast', skillId: 'runic_ward_channeling', defaultQuickSlot: '4', lore: 'Manifests six rotating vertical rune rings condensing into a boiling solar detonation that scorches all foes in radius.' },
    { id: 'cleave', name: 'Spatial Rift Cleave', school: MAGIC_SCHOOLS.DESTRUCTION, icon: '✂️', runeGlyph: 'ᛏ Tiwaz', magickaCost: 24, cooldown: 1.2, damage: 54, radius: 5.0, range: 5.5, vfxKind: 'cleave', skillId: 'heavy_cleaver_mastery', defaultQuickSlot: '6', lore: 'Slices a glowing planar seam across space ahead, releasing a golden shock ring that cuts through guards and mineral nodes.' },
    { id: 'earth', name: 'Basalt Earth Fissure', school: MAGIC_SCHOOLS.DESTRUCTION, icon: '🪨', runeGlyph: 'ᛟ Othala', magickaCost: 28, cooldown: 2.0, damage: 62, radius: 5.5, range: 8.0, vfxKind: 'earth', skillId: 'rune_engineer', defaultQuickSlot: '7', lore: 'Splits bedrock along a tectonic fissure ahead, erupting jagged basalt pillars that launch and stagger surrounding threats.' },
    { id: 'singularity', name: 'Void Accretion Singularity', school: MAGIC_SCHOOLS.VOID_ALTERATION, icon: '🕳️', runeGlyph: 'ᚺ Hagalaz', magickaCost: 42, cooldown: 4.0, damage: 86, radius: 8.5, range: 9.0, vfxKind: 'singularity', skillId: 'LORE', defaultQuickSlot: '5', lore: 'Tears open a differential-rotation Void horizon pulling nearby foes inward before collapsing in a gravitational rupture.' },
    { id: 'shrine', name: 'Crimson Shrine Domain', school: MAGIC_SCHOOLS.VOID_ALTERATION, icon: '⛩️', runeGlyph: 'ᛉ Algiz', magickaCost: 52, cooldown: 6.5, damage: 95, radius: 14.0, range: 0.0, vfxKind: 'shrine', skillId: 'LORE', lore: 'Raises a swirling crimson sanctuary dome around the caster, unleashing relentless spatial slashes across the domain.' },
    { id: 'frost', name: 'Pale Frost Ground Ward', school: MAGIC_SCHOOLS.VOID_ALTERATION, icon: '❄️', runeGlyph: 'ᛁ Isa', magickaCost: 16, cooldown: 1.0, damage: 24, radius: 4.5, range: 6.5, vfxKind: 'frost', skillId: 'churn_survival_endurance', lore: 'Stamps a time-encoded Pale Frost patch onto the ground RT & spatial grid, chilling and slowing hostiles.' },
    { id: 'illumination', name: 'Runic Illumination Aura', school: MAGIC_SCHOOLS.SHADOW_LIGHT, icon: '💡', runeGlyph: 'ᛞ Dagaz', magickaCost: 10, cooldown: 0.4, damage: 0, radius: 16.0, range: 0.0, vfxKind: 'illumination', isToggle: true, skillId: 'FOCUS', defaultQuickSlot: '8', lore: 'Summons or dismisses a hovering golden Dagaz wisp light above the Seeker, illuminating the Dark Forest independently of attacks.' },
    { id: 'shadow_blink', name: 'Crow Shadow-Blink', school: MAGIC_SCHOOLS.SHADOW_LIGHT, icon: '🐦‍⬛', runeGlyph: 'ᚱ Raido', magickaCost: 15, cooldown: 1.0, damage: 0, radius: 0, range: 12.0, vfxKind: 'shadow_blink', skillId: 'shadow_blink_ambush', lore: 'House Crow spatial-fold transit: warps the caster 12m forward along their facing heading.' },
    { id: 'sensory_void', name: 'Lost Illusion Sensory Void', school: MAGIC_SCHOOLS.SHADOW_LIGHT, icon: '👁️', runeGlyph: 'ᛈ Perthro', magickaCost: 12, cooldown: 0.5, damage: 0, radius: 0, range: 0, vfxKind: 'sensory_void', isToggle: true, skillId: 'STEALTH', lore: 'Epitaph illusion veil masking Story Density to 0, hiding the Seeker from The Huntsman & Orb.' },
    { id: 'weave_blue', name: 'Weave Blue Tavern Portal', school: MAGIC_SCHOOLS.CONJURATION, icon: '🌀', runeGlyph: 'ᛖ Ehwaz', magickaCost: 22, cooldown: 2.0, damage: 0, radius: 0, range: 4.5, vfxKind: 'weave_blue', skillId: 'arcane_proprietor', lore: 'Opens a bi-directional Blue Portal into The Weave Magic Tavern (requires Max Innkeeper Rank 150/200 or Sandbox Unlock).' },
    { id: 'weave_purple', name: 'Weave Purple Pocket Rift', school: MAGIC_SCHOOLS.CONJURATION, icon: '🟣', runeGlyph: 'ᛜ Ingwaz', magickaCost: 24, cooldown: 2.0, damage: 0, radius: 0, range: 4.5, vfxKind: 'weave_purple', skillId: 'arcane_proprietor', lore: 'Opens a party-only Purple Pocket-Storage rift with two-way scrying (requires Ancient Tome of The Weave).' }
]);
const ITEM_MAP = new Map(MASTER_ITEM_CATALOG.map(it => [it.id, it]));
const SPELL_MAP = new Map(MASTER_MAGIC_CATALOG.map(sp => [sp.id, sp]));

export function getItemById(id) { return ITEM_MAP.get(id) || null; }
export function getSpellById(id) { return SPELL_MAP.get(id) || null; }

export function listItemsByCategory(category = ITEM_CATEGORIES.ALL) {
    if (!category || category === ITEM_CATEGORIES.ALL) return MASTER_ITEM_CATALOG.slice();
    return MASTER_ITEM_CATALOG.filter(it => it.category === category);
}

export function listSpellsBySchool(school = MAGIC_SCHOOLS.ALL) {
    if (!school || school === MAGIC_SCHOOLS.ALL) return MASTER_MAGIC_CATALOG.slice();
    return MASTER_MAGIC_CATALOG.filter(sp => sp.school === school);
}

export function createDefaultLoadoutState() {
    const items = {};
    for (const it of MASTER_ITEM_CATALOG) {
        if ((it.starterQty || 0) > 0) items[it.id] = it.starterQty;
    }
    const quickSlots = {};
    for (const k of QUICK_SLOT_KEYS) quickSlots[k] = null;
    for (const sp of MASTER_MAGIC_CATALOG) {
        if (sp.defaultQuickSlot && QUICK_SLOT_KEYS.includes(sp.defaultQuickSlot)) {
            quickSlots[sp.defaultQuickSlot] = { kind: 'SPELL', id: sp.id };
        }
    }
    return {
        items,
        equipped: {
            weapon: 'wpn_ironbark_greatsword',
            offhand: null,
            head: null,
            shoulder: 'arm_set_pauldron',
            chest: 'arm_set_cuirass',
            arms: 'arm_set_bracers',
            waist: 'arm_set_belt',
            pack: null,
            legs: 'arm_set_greaves',
            boots: 'arm_set_boots',
            palette: 'pal_barbarian'
        },
        activeSpellId: 'stroke',
        knownSpells: MASTER_MAGIC_CATALOG.map(s => s.id),
        quickSlots,
        spellCooldowns: {},
        illuminationActive: false,
        magicka: 100,
        maxMagicka: 100,
        baseCarryCapacity: 90,
        selectedItemId: 'wpn_ironbark_greatsword',
        selectedSpellId: 'stroke'
    };
}

// With nothing: bare hands and the torn clothes he stands in. What he has learned stays with him.
export function stripLoadoutToRags(loadout) {
    if (!loadout) return loadout;
    const livery = loadout.equipped?.palette || 'pal_barbarian';
    loadout.items = { wpn_unarmed_cestus: 1, rag_shirt: 1, rag_trousers: 1, [livery]: 1 };
    loadout.equipped = { weapon: 'wpn_unarmed_cestus', offhand: null, head: null, shoulder: null, chest: 'rag_shirt', arms: null, waist: null, pack: null, legs: 'rag_trousers', boots: null, palette: livery };
    loadout.selectedItemId = 'rag_shirt';
    for (const k of Object.keys(loadout.quickSlots || {})) if (loadout.quickSlots[k] && loadout.quickSlots[k].kind !== 'SPELL') loadout.quickSlots[k] = null;
    return loadout;
}

export function computeCarryCapacity(loadout, strStat = 12) {
    const base = loadout?.baseCarryCapacity ?? 90;
    const strBonus = Math.max(0, (Number(strStat) || 12) - 10) * 2.5;
    const packItem = loadout?.equipped?.pack ? getItemById(loadout.equipped.pack) : null;
    return Number((base + strBonus + (packItem?.carryBonus || 0)).toFixed(1));
}

export function computeCarryWeight(loadout) {
    if (!loadout || !loadout.items) return 0;
    let total = 0;
    for (const [id, qty] of Object.entries(loadout.items)) {
        if (qty <= 0) continue;
        const item = getItemById(id);
        if (item) total += (item.weight || 0) * qty;
    }
    return Number(total.toFixed(1));
}

export function computeArmorRating(loadout) {
    if (!loadout || !loadout.equipped) return 0;
    let rating = 0;
    for (const slot of ['offhand', 'head', 'shoulder', 'chest', 'arms', 'waist', 'pack', 'legs', 'boots']) {
        const it = loadout.equipped[slot] ? getItemById(loadout.equipped[slot]) : null;
        if (it && it.armor) rating += it.armor;
    }
    return rating;
}

export function computeWeaponDamage(loadout, strStat = 12, meleeAttPoints = 20) {
    const it = loadout?.equipped?.weapon ? getItemById(loadout.equipped.weapon) : null;
    const base = it?.damage ?? 22;
    const strMult = 1 + Math.max(0, (Number(strStat) || 12) - 10) * 0.02;
    const skillMult = 1 + Math.min(200, Math.max(0, Number(meleeAttPoints) || 0)) * 0.004;
    return Math.round(base * strMult * skillMult);
}
export function grantItemToLoadout(loadout, itemId, qty = 1) {
    if (!loadout || !loadout.items) return { ok: false, reason: 'Invalid loadout.' };
    const item = getItemById(itemId);
    if (!item) return { ok: false, reason: `Unknown item: ${itemId}` };
    const add = Math.max(1, Math.floor(qty));
    loadout.items[itemId] = item.stackable ? (loadout.items[itemId] || 0) + add : Math.max(1, loadout.items[itemId] || 0);
    return { ok: true, item, qty: loadout.items[itemId] };
}

export function equipItemToLoadout(loadout, itemId) {
    if (!loadout || !loadout.equipped) return { ok: false, reason: 'Invalid loadout.' };
    const item = getItemById(itemId);
    if (!item) return { ok: false, reason: `Unknown item: ${itemId}` };
    if (!item.slot || item.slot === 'consumable' || item.slot === 'relic') {
        return { ok: false, reason: `${item.name} cannot be equipped into a gear slot.` };
    }
    if (!loadout.items[itemId] || loadout.items[itemId] <= 0) loadout.items[itemId] = 1;
    loadout.equipped[item.slot] = itemId;
    if (item.slot === 'weapon' && item.rigValue !== 'sword_1h' && loadout.equipped.offhand === 'off_lacquered_scabbard') {
        loadout.equipped.offhand = null;
    }
    if (item.slot === 'offhand' && item.rigValue === 'scabbard') {
        const wpn = getItemById(loadout.equipped.weapon);
        if (!wpn || wpn.rigValue !== 'sword_1h') {
            loadout.equipped.weapon = 'wpn_dusken_katana';
            loadout.items['wpn_dusken_katana'] = Math.max(1, loadout.items['wpn_dusken_katana'] || 0);
        }
    }
    loadout.selectedItemId = itemId;
    return { ok: true, item, slot: item.slot, rigKey: item.rigKey, rigValue: item.rigValue };
}

export function unequipSlotFromLoadout(loadout, slot) {
    if (!loadout || !loadout.equipped || !(slot in loadout.equipped)) return { ok: false, reason: `Unknown slot: ${slot}` };
    if (slot === 'weapon') {
        loadout.equipped.weapon = 'wpn_unarmed_cestus';
        loadout.items['wpn_unarmed_cestus'] = Math.max(1, loadout.items['wpn_unarmed_cestus'] || 0);
        return { ok: true, slot, fallbackId: 'wpn_unarmed_cestus' };
    }
    loadout.equipped[slot] = null;
    return { ok: true, slot, fallbackId: null };
}

export function consumeItemFromLoadout(loadout, itemId) {
    if (!loadout || !loadout.items) return { ok: false, reason: 'Invalid loadout.' };
    const item = getItemById(itemId);
    if (!item) return { ok: false, reason: `Unknown item: ${itemId}` };
    const cur = loadout.items[itemId] || 0;
    if (cur <= 0) return { ok: false, reason: `None remaining: ${item.name}` };
    if (!item.effect) return { ok: false, reason: `${item.name} has no consumable use effect.` };
    if (item.stackable) {
        loadout.items[itemId] = cur - 1;
        if (loadout.items[itemId] <= 0) delete loadout.items[itemId];
    }
    return { ok: true, item, effect: { ...item.effect }, remaining: loadout.items[itemId] || 0 };
}
export function setQuickSlotBinding(loadout, keyStr, kind, id) {
    const k = String(keyStr);
    if (!loadout || !loadout.quickSlots || !QUICK_SLOT_KEYS.includes(k)) {
        return { ok: false, reason: `Quick-slot key must be one of ${QUICK_SLOT_KEYS.join(', ')}` };
    }
    if (!id) { loadout.quickSlots[k] = null; return { ok: true, key: k, binding: null }; }
    if (kind === 'SPELL' && !getSpellById(id)) return { ok: false, reason: `Unknown spell: ${id}` };
    if (kind === 'ITEM' && !getItemById(id)) return { ok: false, reason: `Unknown item: ${id}` };
    loadout.quickSlots[k] = { kind, id };
    return { ok: true, key: k, binding: loadout.quickSlots[k] };
}

export function equipActiveSpell(loadout, spellId) {
    if (!loadout) return { ok: false, reason: 'Invalid loadout.' };
    const sp = getSpellById(spellId);
    if (!sp) return { ok: false, reason: `Unknown spell: ${spellId}` };
    loadout.activeSpellId = sp.id;
    loadout.selectedSpellId = sp.id;
    return { ok: true, spell: sp };
}

export function canCastSpell(loadout, spellId) {
    if (!loadout) return { ok: false, reason: 'Invalid loadout.' };
    const sp = getSpellById(spellId || loadout.activeSpellId);
    if (!sp) return { ok: false, reason: 'No spell selected.' };
    const cd = loadout.spellCooldowns?.[sp.id] || 0;
    if (cd > 0.01) return { ok: false, reason: `${sp.name} recharging (${cd.toFixed(1)}s).`, cooldown: cd, spell: sp };
    const isTurningOff = Boolean(sp.isToggle && sp.id === 'illumination' && loadout.illuminationActive);
    const effCost = isTurningOff ? 0 : (sp.magickaCost || 0);
    if ((loadout.magicka || 0) < effCost) {
        return { ok: false, reason: `Need ${effCost} Magicka for ${sp.name} (have ${Math.floor(loadout.magicka || 0)}).`, spell: sp };
    }
    return { ok: true, spell: sp, cost: effCost };
}

export function consumeSpellCast(loadout, spellId) {
    const check = canCastSpell(loadout, spellId);
    if (!check.ok) return check;
    const sp = check.spell;
    loadout.magicka = Math.max(0, (loadout.magicka || 0) - check.cost);
    loadout.spellCooldowns = loadout.spellCooldowns || {};
    loadout.spellCooldowns[sp.id] = sp.cooldown || 0.5;
    if (sp.id === 'illumination') loadout.illuminationActive = !loadout.illuminationActive;
    return { ok: true, spell: sp, cost: check.cost, illuminationActive: loadout.illuminationActive };
}

export function stepMagickaAndCooldowns(loadout, dt = 0.016, opts = {}) {
    if (!loadout) return;
    const step = Math.max(0, Math.min(0.25, Number(dt) || 0));
    const lorePts = Math.max(0, Number(opts.lorePoints) || 0);
    const wardPts = Math.max(0, Number(opts.wardPoints) || 0);
    const regenRate = 7.5 + (lorePts + wardPts) * 0.035;
    const drain = loadout.illuminationActive ? 1.2 : 0;
    const maxM = loadout.maxMagicka || 100;
    loadout.magicka = Math.max(0, Math.min(maxM, (loadout.magicka ?? maxM) + (regenRate - drain) * step));
    if (loadout.illuminationActive && loadout.magicka <= 0.1) loadout.illuminationActive = false;
    if (loadout.spellCooldowns) {
        for (const k of Object.keys(loadout.spellCooldowns)) {
            const rem = (loadout.spellCooldowns[k] || 0) - step;
            if (rem <= 0) delete loadout.spellCooldowns[k];
            else loadout.spellCooldowns[k] = rem;
        }
    }
}

export const ItemAndMagicCatalog = {
    ITEM_CATEGORIES, MAGIC_SCHOOLS, QUICK_SLOT_KEYS, OBLIVION_MASTERY_TIERS,
    MASTER_ITEM_CATALOG, MASTER_MAGIC_CATALOG, getSkillMasteryTier, getItemById, getSpellById,
    listItemsByCategory, listSpellsBySchool, createDefaultLoadoutState, stripLoadoutToRags, computeCarryCapacity,
    computeCarryWeight, computeArmorRating, computeWeaponDamage, grantItemToLoadout,
    equipItemToLoadout, unequipSlotFromLoadout, consumeItemFromLoadout, setQuickSlotBinding,
    equipActiveSpell, canCastSpell, consumeSpellCast, stepMagickaAndCooldowns
};

export default ItemAndMagicCatalog;
