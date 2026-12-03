// ============================================================================
// CANONICAL LORE REGISTRY: 22 SETTLEMENTS (20 PUBLIC + EPITAPH #21 + AEGIS REST)
// Placed across our 7x7 Multi-Screen Scrolling Zelda Grid (gx: 0..6, gy: 0..6)
// ============================================================================
const SETTLEMENTS = [
    {
        id: 'aethel', num: 1, name: 'OBSIDIAN CITADEL', house: 'House Aethel (Crown)',
        gx: 3, gy: 3, biome: 'citadel',
        ruler: 'King Alaric & Dir. Jess Nedaf',
        masterStat: 'LORE', masterSkill: 'Bolt-Caster & Registrar',
        fuelLevel: 100, monopoly: 'Royal Crucible Fuel Imprinting & OCP Base',
        loreNote: 'Ground Zero (r=0). King Alaric bleeds a chained Vampire Lord below; Dir. Nedaf runs OCP & Form 12-B.'
    },
    {
        id: 'terminus', num: 2, name: "WORLD'S END GATE", house: 'House Terminus',
        gx: 3, gy: 0, biome: 'mountain',
        ruler: 'High Marshal Vane & 300 Elites',
        masterStat: 'MELEE_DEF', masterSkill: 'Polearm Phalanx & Quarry',
        fuelLevel: 100, monopoly: 'Reality Surveying & 300 Guardian Containment',
        loreNote: 'Guards the 18,000-yr gap secret, unaware the Mountain Ring rotates (95% Trap). Prison Quarry below!'
    },
    {
        id: 'crow', num: 3, name: 'THE ROOKERY', house: 'House Crow',
        gx: 2, gy: 3, biome: 'forest',
        ruler: 'Master Corvus Crow',
        masterStat: 'STEALTH', masterSkill: 'Shadow-Blink & Info Broker',
        fuelLevel: 85, monopoly: 'Whisper Guild Fence & Spatial-Fold Blink',
        loreNote: 'Buys stolen Fact Dossiers, Rúnakefli Tallies & hijacked Fuel Crates.'
    },
    {
        id: 'dusken', num: 4, name: 'DUSKENDALE', house: 'House Dusken',
        gx: 4, gy: 3, biome: 'forest',
        ruler: 'Baron Lysander Dusken',
        masterStat: 'MELEE_ATT', masterSkill: 'Dueling Blade & Kinetic-Silk',
        fuelLevel: 82, monopoly: 'Gloom-Weaver Spider Kinetic-Silk Armor',
        loreNote: 'Lysander slew his father & bound the Brood-Mother with modified silk-runes.'
    },
    {
        id: 'thorn', num: 5, name: 'THORNVALE', house: 'House Thorn',
        gx: 3, gy: 2, biome: 'forest',
        ruler: 'Marquis Silas Thorn',
        masterStat: 'POISE', masterSkill: 'Arcane Wax & Wasp-Smoke',
        fuelLevel: 80, monopoly: 'Illumination Waxworks & Grave-Hound Smoke',
        loreNote: 'Silas shut off purple smoke vents so Grave-Hound wasps slew the old dynasty.'
    },
    {
        id: 'wraith', num: 6, name: 'THE DROWNED KEEP', house: 'House Wraith',
        gx: 1, gy: 3, biome: 'lake',
        ruler: 'Countess Morwenna Wraith',
        masterStat: 'RANGED', masterSkill: 'Alchemical Harpoon & Bells',
        fuelLevel: 78, monopoly: 'Abyssal Salvage & Leviathan Oil',
        loreNote: 'Iron Flotilla & pressurized Abyssal Bells dredging pre-fracture relics.'
    },
    {
        id: 'mire', num: 7, name: "MIRE'S EDGE", house: 'House Mire',
        gx: 2, gy: 4, biome: 'swamp',
        ruler: 'Elder Ystrid Mire',
        masterStat: 'SURVIVAL', masterSkill: 'Botanical Fuel Reagents',
        fuelLevel: 75, monopoly: 'Toxic Swamp Root & Fungal Fuel Extracts',
        loreNote: '12,000 perceived years mapping hyper-toxic swamp flora for Pre-Fuel.'
    },
    {
        id: 'blackwood', num: 8, name: 'IRON SLAG ENGINE', house: 'House Blackwood',
        gx: 4, gy: 2, biome: 'crag',
        ruler: 'Duke Vorian Blackwood',
        masterStat: 'TOUGHNESS', masterSkill: 'Anchor-Breaker Mace',
        fuelLevel: 76, monopoly: 'Slag-Weevil Spinal Catalysts & Raw Iron',
        loreNote: 'Burned their woods millennia ago; penal miners harvest subterranean Slag-Weevils.'
    },
    {
        id: 'hollow', num: 9, name: 'HOLLOW CREEK', house: 'House Hollow',
        gx: 1, gy: 4, biome: 'swamp',
        ruler: 'Baron Vance Hollow',
        masterStat: 'MELEE_DEF', masterSkill: 'Gator Iron-Leather Bastion',
        fuelLevel: 74, monopoly: 'Swamp-Gator Iron-Leather Anchor Seals',
        loreNote: '18,000-yr carryover stilt village insulating Anchor-Stones against rot.'
    },
    {
        id: 'cull', num: 10, name: 'CULLFIELD', house: 'House Cull',
        gx: 5, gy: 3, biome: 'forest',
        ruler: 'Baron Vargus Cull',
        masterStat: 'SURVIVAL', masterSkill: 'Slaughter-Chute Hunter',
        fuelLevel: 79, monopoly: 'Razor-Stag & Gore-Hound Cardiac Catalysts',
        loreNote: 'Miles of funneling palisades harvesting predator adrenal glands for fuel.'
    },
    {
        id: 'ashen', num: 11, name: 'ASHEN HOLD', house: 'House Ashen',
        gx: 5, gy: 2, biome: 'crag',
        ruler: 'Duke Vaeloth Ashen',
        masterStat: 'LORE', masterSkill: 'Basalt Rune Tablets & Chisels',
        fuelLevel: 80, monopoly: 'Smoldering Crags Basalt Carving Tablets',
        loreNote: 'Carve Elder Futhark Flesh-Runes here at the Basalt Altar!'
    },
    {
        id: 'grim', num: 12, name: 'GRIMSBY', house: 'House Grim',
        gx: 4, gy: 1, biome: 'crag',
        ruler: 'Baron Thaddeus Grim',
        masterStat: 'MELEE_ATT', masterSkill: 'Heavy Cleaver & 50-Ton Chains',
        fuelLevel: 84, monopoly: '50-Ton Anchor Tether Chains & Foundries',
        loreNote: 'Casts the massive iron chains bolting the 20 settlements to bedrock.'
    },
    {
        id: 'gloom', num: 13, name: 'GLOOMHAVEN', house: 'House Gloom',
        gx: 2, gy: 2, biome: 'crag',
        ruler: 'Baron Malazar Gloom',
        masterStat: 'FOCUS', masterSkill: 'Seeker Focus & Gloom-Glass',
        fuelLevel: 83, monopoly: 'Refraction Lenses & Gloom-Glass Alembics',
        loreNote: 'TRUE MASTER OF FOCUS (150/200 Cap). Blows bone-ash glass fuel canisters.'
    },
    {
        id: 'bleak', num: 14, name: 'BLEAKMIRE', house: 'House Bleak',
        gx: 1, gy: 5, biome: 'swamp',
        ruler: 'Baron Malacor Bleak',
        masterStat: 'LORE', masterSkill: 'Titan-Bone Lore & Pale Caps',
        fuelLevel: 72, monopoly: 'Pale Cap Anti-Detonant Fuel Binders',
        loreNote: 'Quarries colossal fossil skeletons; Pale Caps keep Pre-Fuel from exploding.'
    },
    {
        id: 'shadowfen', num: 15, name: 'THE IRON RETORT', house: 'House Shadowfen',
        gx: 3, gy: 4, biome: 'swamp',
        ruler: 'Viscount Severin Shadowfen',
        masterStat: 'LORE', masterSkill: 'Master Pre-Fuel Alchemist',
        fuelLevel: 90, monopoly: 'Master Pre-Fuel Matrix Synthesis Refinery',
        loreNote: 'PRIME CONVOY HUB! Synthesizes all province reagents into Pre-Fuel Tankers.'
    },
    {
        id: 'blightwatch', num: 16, name: 'SCORCHED BASTION', house: 'House Blightwatch',
        gx: 2, gy: 1, biome: 'forest',
        ruler: 'Ranger Gen. Torin Graves',
        masterStat: 'POISE', masterSkill: 'Ghost-Pine Ward Channeling',
        fuelLevel: 77, monopoly: 'Petrified Ghost-Pine Conduit Rods',
        loreNote: 'Injects border pines with caustic alchemy to carve rot-proof fuel rods.'
    },
    {
        id: 'oakheart', num: 17, name: 'OAKHAVEN', house: 'House Oakheart',
        gx: 4, gy: 4, biome: 'forest',
        ruler: 'Baron Kaelen Oakheart',
        masterStat: 'DODGE', masterSkill: '14-Day Ironwood Skirmisher',
        fuelLevel: 81, monopoly: '14-Day Shift Respawn Ironwood Heartwood',
        loreNote: 'Charts exact 14-day Shift resets to harvest dense Ironwood without clear-cutting.'
    },
    {
        id: 'gallows', num: 18, name: 'GALLOWS HILL', house: 'House Gallows',
        gx: 5, gy: 4, biome: 'forest',
        ruler: 'Baroness Isolde Gallows',
        masterStat: 'TOUGHNESS', masterSkill: 'Ironbark Dust & Recon Cables',
        fuelLevel: 75, monopoly: 'Glowing Ironbark Runic Dust & Tethers',
        loreNote: 'Mills Oakheart heartwood into runic dust & braids stabilization cables.'
    },
    {
        id: 'widow', num: 19, name: "WIDOW'S WEB", house: 'House Widow',
        gx: 3, gy: 5, biome: 'swamp',
        ruler: 'Duchess Widow',
        masterStat: 'STEALTH', masterSkill: 'Siphon-Vine Cold Venom',
        fuelLevel: 73, monopoly: 'Parasitic Siphon-Vines & Cold Poison Resins',
        loreNote: 'Distills canopy vine sap into weapon venoms and volatile fuel coolants.'
    },
    {
        id: 'aegis', num: 20, name: 'AEGIS REST', house: 'Origin Native Sanctuary',
        gx: 1, gy: 1, biome: 'forest',
        ruler: 'Matias, Nyx, Kloues & Scarlett',
        masterStat: 'POISE', masterSkill: 'Photonic & Forgotten Armory',
        fuelLevel: 100, monopoly: 'Origin Immunity & Korvan Ancestral Vault',
        loreNote: 'Kloues Artflare guards Korvan’s 18,000-yr Great-Cleaver inside his spatial vault!'
    },
    {
        id: 'epitaph', num: 21, name: 'EPITAPH (#21)', house: 'Fallen-Era Vanguard',
        gx: 5, gy: 0, biome: 'mountain_hidden',
        hidden: true,
        ruler: 'Epitaph Elder Vanguard',
        masterStat: 'LORE', masterSkill: 'Lost Illusion & 18,000-Yr Truth',
        fuelLevel: 100, monopoly: 'Cultivation Runes & Noble Story-Baiting',
        loreNote: '21st Settlement! Holds unbroken 18,000-yr memory & Founder betrayal genealogies.'
    }
];
// Canonical Named Characters for Live Dossier Tracker (ALIVE / DEAD / LOST)
const INITIAL_DOSSIER = [
    { id: 'barkeep', name: 'Marta (Max-Rank Innkeeper)', loc: 'The Weave (3,3)', role: 'Weave Host', train: 'Whispers & Rumors', status: 'ALIVE' },
    { id: 'nedaf', name: 'Director Jess Nedaf', loc: 'Obsidian Citadel (3,3)', role: 'OCP Director', train: 'Bolt-Caster (150)', status: 'ALIVE' },
    { id: 'alaric', name: 'King Alaric I', loc: 'Obsidian Citadel (3,3)', role: 'Crown Monarch', train: 'POISE (150)', status: 'ALIVE' },
    { id: 'vane', name: 'High Marshal Vane', loc: "World's End Gate (3,0)", role: '300 Commander', train: 'MELEE_DEF (150)', status: 'ALIVE' },
    { id: 'corvus', name: 'Master Corvus Crow', loc: 'The Rookery (2,3)', role: 'Whisper Fence', train: 'STEALTH/DODGE (150)', status: 'ALIVE' },
    { id: 'lysander', name: 'Baron Lysander Dusken', loc: 'Duskendale (4,3)', role: 'House Leader', train: 'MELEE_ATT (150)', status: 'ALIVE' },
    { id: 'malazar', name: 'Baron Malazar Gloom', loc: 'Gloomhaven (2,2)', role: 'House Leader', train: 'FOCUS (150)', status: 'ALIVE' },
    { id: 'severin', name: 'Viscount Severin Shadowfen', loc: 'Iron Retort (3,4)', role: 'Fuel Synthesizer', train: 'Alchemy (150)', status: 'ALIVE' },
    { id: 'thaddeus', name: 'Baron Thaddeus Grim', loc: 'Grimsby (4,1)', role: 'Chain Forger', train: 'Heavy Cleaver (150)', status: 'ALIVE' },
    { id: 'kloues', name: 'Viscount Kloues Artflare', loc: 'Aegis Rest (1,1)', role: 'Origin Native', train: 'Forgotten Armory', status: 'ALIVE' },
    { id: 'flayed', name: 'Scribe Vael (Flayed Quill)', loc: 'Ashen Hold (5,2)', role: 'Flesh-Carver', train: '48 Flesh Runes', status: 'ALIVE' },
    { id: 'epitaph_elder', name: 'Archivist Soren of Epitaph', loc: 'Hidden Mountain (5,0)', role: 'Gap Keeper', train: '18,000-Yr Truth', status: 'ALIVE' }
];

const POEMS = [
    '"14 days and 14 nights ᛬ Then a shift when dawn breaks light." (Class 1: Observational)',
    '"A score of places teeming with life ᛬ 19 houses and 19 men fighting to be the blessed 10." (Cipher: 20 Anchors)',
    '"Murder by day slave by night came a champion of light ᛬ His friends ran to continue the fight..." (Institutional Lie!)',
    '"Wish you be rid of this plight? ᛬ Kill the Huntsman with all your might." (WARNING: Orb Bait Trap!)',
    '"In the mountains the monster hide ᛬ From fury’s reach the 300 guardians keep." (Mountain Containment)'
];
