// === [MODULE: 01_codex_registries.js] — Pipe-Delimited Master Codex Registries (Phases 1–6 + 2.1–2.3) ===

const WORLD_SCALE = {
    UNITS_PER_MILE: 1609,            // 1 unit = 1 m, matching the walk (1.65 m/s) and sprint speeds
    MAP_SCALE_MULT: 321.8,           // 1609 / 5.0 relative to legacy 5 u/mi baseline
    FOREST_RADIUS: 643600,           // 400 miles radius (~500,000 sq mi Dark Forest basin)
    MOUNTAIN_WIDTH: 160900,          // 100-mile wide Mountain Ring (r = 643,600..804,500)
    MOUNTAIN_OUTER_RADIUS: 804500,   // Beyond r = 804,500 opens the Truly Endless Dunes
    WORLD_ROAM_LIMIT: 3218000        // Unclamped deep Dunes roaming horizon (2,000 mi)
};

const CHAIN_ORDER_IDS = [
    'aethel', 'oakheart', 'gallows', 'thorn', 'dusken', 'crow', 'widow',
    'mire', 'hollow', 'bleak', 'grim', 'wraith', 'blackwood', 'cull',
    'ashen', 'gloom', 'shadowfen', 'blightwatch', 'aegis_rest', 'terminus'
];

function computeLinearChainCoords(orderIdx, totalCount = 20) {
    if (orderIdx <= 0) return { x: 0, z: 0 };
    const t = orderIdx / (totalCount - 1);
    const minR = Math.round(WORLD_SCALE.FOREST_RADIUS * 0.12); // 77,232 (48 mi)
    const maxR = Math.round(WORLD_SCALE.FOREST_RADIUS * 0.99); // 637,164 (396 mi)
    const radius = Math.round(minR + ((orderIdx - 1) / (totalCount - 2)) * (maxR - minR));
    const theta = 1.5 * Math.PI - t * 2.0 * Math.PI; // Single non-branching outward spiral ending at North Gate (0, -637164)
    return {
        x: Math.round(Math.cos(theta) * radius),
        z: Math.round(Math.sin(theta) * radius)
    };
}

const HOUSES_RAW = [
    'aethel|House Aethel (The Crown)|Obsidian Citadel|King Alaric|Royal Undercroft|Royal Crucible & Final Runic Fuel Imprinting|8: Final Imprinting|councilor|Bleeds a chained proto-wendigo Vampire Lord for Royal Spiced Wine longevity|0|0|#fbbf24|1',
    'terminus|House Terminus|World\'s End Gate|High Marshal Vane|Hidden Deep Manor (Council of 300)|Border Containment & Reality-Metric Surveying|0: Horizon Guard|warden|300 pure-blooded nobles safeguard the 6,000-year White Void memory gap|0|-155|#e2e8f0|2',
    'crow|House Crow|The Rookery|Master Corvus Crow|Subterranean Warrens|Whisper Guild Espionage & Shadow-Blink Transit|0: Intelligence|info_broker|Operatives wear Spatial-Fold Runes for short-range Shadow-Blink assassination|110|78|#a855f7|3',
    'dusken|House Dusken|Duskendale (Velvet Keep)|Baron Lysander Dusken|Gloom-Weaver Silk Vaults|Kinetic-Silk Armor & Royal Textile Luxury|0: Commerce|matchmaker|Lysander slit his father\'s throat to bind the Gloom-Weaver Brood-Mother|-112|82|#ec4899|4',
    'thorn|House Thorn|Thornvale (Amber Keep)|Marquis Silas Thorn|Smoke-Vent Quarters|Waxworks, Lantern Fuels & Pacifying Smoke|0: Commerce|arcane_proprietor|Silas shut off smoke vents to let Grave-Hound wasps slay the old dynasty|-74|-42|#f59e0b|5',
    'wraith|House Wraith|The Drowned Keep|Countess Morwenna & Baron Thallos|The Iron Flotilla|Abyssal Salvage, Leviathan Hide & Deep-Oil|0: Salvage|trapper|Abyssal Bells dredge 18,000-year pre-fracture relics from sunken trenches|-148|22|#0ea5e9|6',
    'mire|House Mire|Mire\'s Edge|Elder Ystrid Mire|Drowned Lowlands|Botanical Reagents & Toxicological Extractions|1: Botanical Reagents|gatherer|12,000-year toxic swamp mapping supplies mandatory fungal fuel bases|98|118|#22c55e|7',
    'blackwood|House Blackwood|The Iron Slag Engine|Duke Vorian Blackwood|Deep Crust Shafts|Subterranean Slag-Weevil Catalysts & Iron Ore|2: Biological Catalysts|quartermaster|Burned their forests 12k years ago; penal miners hunt crust-horrors|-104|-96|#78716c|8',
    'hollow|House Hollow|Hollow Creek|Baron Vance Hollow|Stilt-Ward Sluices|Heavy Iron-Leather & Gator-Bone Waterproofing|2: Biological Catalysts|landlord|Retains 18,000-year stilt architecture against ground-stalking predators|54|128|#14b8a6|9',
    'cull|House Cull|Cullfield|Baron Vargus Cull|Slaughter-Chutes|Surface Predator Cardiac & Adrenal Catalysts|2: Biological Catalysts|hunter|Miles of funneling palisades drive Razor-Stags into mechanized chutes|142|-24|#dc2626|10',
    'ashen|House Ashen|Ashen Hold|Duke Vaeloth Ashen|Smoldering Crags|Diamond-Cut Basalt Tablets & Masonry Chisels|5: Anchor Hardware|scribe|Geothermal basalt resists spatial rot during the 14-day Shift|136|-108|#ea580c|11',
    'grim|House Grim|Grimsby|Baron Thaddeus Grim|Blast Foundries|Anchor-Stone Portcullises & 50-Ton Tether Chains|5: Anchor Hardware|blacksmith|Casts the 50-ton iron chains binding settlements to bedrock|-58|132|#94a3b8|12',
    'gloom|House Gloom|Gloomhaven|Baron Malazar Gloom|Silica Kilns|Gloom-Glass Refraction Lenses & Fuel Alembics|5: Safe Containment|scholar|Fuses silica, salt, and monster bone-dust to contain corrosive Pre-Fuel|-138|-38|#38bdf8|13',
    'bleak|House Bleak|Bleakmire|Baron Malacor Bleak|Titan Graves|Titan-Bone Masonry & Pale Cap Binders|3: Stabilizing Binders|lorekeeper|Quarries colossal fossil skeletons; Pale Cap extract stops fuel detonation|26|138|#cbd5e1|14',
    'shadowfen|House Shadowfen|The Iron Retort|Viscount Severin Shadowfen|Great Retort Vats|Master Pre-Fuel Matrix Synthesis|4: Master Synthesis|alchemist|Cooks Mire/Widow reagents, Blackwood/Cull catalysts & Bleak binders|78|-94|#10b981|15',
    'blightwatch|House Blightwatch|The Scorched Bastion|Ranger General Torin Graves|Fungal Border|Ghost-Pine Petrification & Conduit Rods|6: Thermal Conduits|rune_engineer|Injects living pine with caustic alchemy to channel anchor brazier heat|-48|-126|#84cc16|16',
    'oakheart|House Oakheart|Oakhaven|Baron Kaelen Oakheart|Whispering Wealds|14-Day Reset Gathering & Ironwood Heartwood|7: Structural Milling|evasive_footwork_skirmish|Charts exact Shift coordinate resets to harvest Ironwood without clear-cutting|-76|44|#65a30d|17',
    'gallows|House Gallows|Gallows Hill|Baroness Isolde Gallows|Tether Mills|Ironbark Runic Dust & Stabilization Cables|7: Structural Milling|recon_engineer|Braids Ironbark dust, titan-bone powder & pitch into keep stabilization cables|56|-58|#a16207|18',
    'widow|House Widow|Widow\'s Web|Duchess Widow|Ironwood Canopy|Parasitic Siphon-Vines & Cold Poison Resins|1: Botanical Reagents|alchemical_venom_warfare|Harvests predatory canopy vines for cold poison resins and volatile stabilizers|-18|94|#7e22ce|19'
];

const NOBLE_HOUSES_19 = HOUSES_RAW.map(line => {
    const [id, name, seat, ruler, secondarySeat, monopoly, pipelineStage, capSkill, secret, x, z, col, blessedRank] = line.split('|');
    const chainIdx = CHAIN_ORDER_IDS.indexOf(id);
    const pos = chainIdx >= 0 ? computeLinearChainCoords(chainIdx, CHAIN_ORDER_IDS.length) : { x: Number(x), z: Number(z) };
    return {
        id, name, seat, ruler, secondarySeat, monopoly, pipelineStage, capSkill, secret,
        chainIdx,
        x: pos.x, z: pos.z, col, blessedRank: Number(blessedRank),
        blessed10: Number(blessedRank) <= 10,
        fuelLevel: 0.9, favor: id === 'aethel' ? 55 : 40, allied: false,
        memoryFrame: (id === 'terminus') ? '18,000 Objective (Deep Council)' : '12,000 Perceived'
    };
});


const FUEL_PIPELINE_8 = [
    { stage: 1, name: 'Botanical Reagents', houses: ['mire', 'widow'], input: 'Swamp & Canopy Spores', output: 'Toxic Sap & Fungal Bases', stock: 18 },
    { stage: 2, name: 'Biological Catalysts', houses: ['blackwood', 'cull', 'hollow'], input: 'Slag-Weevils, Stags & Gators', output: 'Adrenal & Spinal Catalysts', stock: 16 },
    { stage: 3, name: 'Stabilizing Binders', houses: ['bleak'], input: 'Titan-Grave Pale Caps', output: 'Anti-Detonant Binder', stock: 14 },
    { stage: 4, name: 'Master Pre-Fuel Synthesis', houses: ['shadowfen'], input: 'Stages 1 + 2 + 3', output: 'Volatile Pre-Fuel Matrix', stock: 10 },
    { stage: 5, name: 'Gloom-Glass & Anchor Hardware', houses: ['gloom', 'ashen', 'grim'], input: 'Silica, Basalt & Slag Iron', output: 'Alembics, Lenses & 50-Ton Chains', stock: 12 },
    { stage: 6, name: 'Thermal Conduit Rods', houses: ['blightwatch'], input: 'Petrified Ghost-Pine', output: 'Acid-Proof Brazier Conduits', stock: 11 },
    { stage: 7, name: 'Runic Dust & Tether Milling', houses: ['oakheart', 'gallows'], input: '14-Day Reset Ironwood', output: 'Ironbark Dust & Winch Cables', stock: 12 },
    { stage: 8, name: 'Royal Crucible Imprinting', houses: ['aethel'], input: 'Pre-Fuel Matrix + Alembics', output: 'Imprinted Barrier Fuel Crates', stock: 8 }
];

const _aegisPos = computeLinearChainCoords(CHAIN_ORDER_IDS.indexOf('aegis_rest'), CHAIN_ORDER_IDS.length);
const SANCTUARIES = {
    epitaph: {
        id: 'epitaph', name: 'Epitaph (Settlement #21)', x: Math.round(WORLD_SCALE.FOREST_RADIUS * 0.795), z: -Math.round(WORLD_SCALE.FOREST_RADIUS * 0.795), // 50mi deep inside the 100-mile Mountain Ring
        sigil: 'Golden Wheat Stalk Wound Around a Blood-Stained Cleaver on White',
        runes: ['Cultivation Runes (18,000y Uncorrupted Grain)', 'Simple House Runes (Smokeless Radiant Heat)', 'Lost Illusion Runes (0 Story Density Sensory Void)'],
        secret: 'Direct descendants of Korvan\'s vanguard; exempt from Crown fuel network; fabricate noble Story Density to draw the Huntsman while holding a Terminus Truce.',
        cleaverStolen: false
    },
    aegis_rest: {
        id: 'aegis_rest', name: 'Aegis Rest (Outer Ward Sanctuary)', seat: 'Aegis Rest', chainIdx: CHAIN_ORDER_IDS.indexOf('aegis_rest'),
        x: _aegisPos.x, z: _aegisPos.z, col: '#38bdf8',
        paragons: [
            { id: 'matias', name: 'Holy General Matias Everfall', discipline: 'Photonic Containment Runes', desc: 'Channels ancient Sunlit Court radiation that incinerates Churn rot via spatial stabilization.' },
            { id: 'nyx', name: 'Duchess Nyx Mercer', discipline: 'Metaphysical Anchor Runes', desc: 'Tethers departing gravitational soul-points back into corporeal vessels before dissolution.' },
            { id: 'kloues', name: 'Viscount Kloues Artflare', discipline: 'Forgotten Armory (2,000y Spatial Vault)', desc: 'Safeguards Korvan\'s original 18,000-year-old Great-Cleaver inside an intact dimensional vault.' },
            { id: 'scarlett', name: 'Marquise Scarlett Raven', discipline: 'Non-Euclidean Shift Scouting', desc: 'Combines alchemical tracking and untainted beasts to chart coordinate rotations across Shifts.' }
        ]
    },
    world_tree: {
        id: 'world_tree', name: 'The Massive World-Tree (Poem #9)', x: -95, z: -20,
        desc: 'Tall and upright, once said to hold the Master\'s Light. Strike a bargain if it is pleased to become a Herald of the Seed.'
    },
    beacon_city: {
        id: 'beacon_city', name: 'Beacon City (Core Anomaly)', x: Math.round(WORLD_SCALE.FOREST_RADIUS * 0.62), z: Math.round(WORLD_SCALE.FOREST_RADIUS * 0.62),
        desc: 'Ancient spherical core relic emitting deep-time telemetry across the Churn.'
    }
};

// All 20 Public Surface Settlements along the Single Non-Branching King's Chain (Link 0 -> Link 19)
const CHAINED_SETTLEMENTS_20 = CHAIN_ORDER_IDS.map((id, idx) => {
    const h = NOBLE_HOUSES_19.find(x => x.id === id);
    if (h) return { ...h, chainIdx: idx, kind: 'HOUSE' };
    return {
        id: 'aegis_rest',
        name: 'Aegis Rest (Outer Ward)',
        seat: 'Aegis Rest',
        ruler: 'Holy General Matias Everfall',
        col: '#38bdf8',
        x: SANCTUARIES.aegis_rest.x,
        z: SANCTUARIES.aegis_rest.z,
        chainIdx: idx,
        kind: 'SANCTUARY'
    };
});

const POEMS_RAW = [
    '1|Poem #1: The Denary Road|OBSERVATIONAL_TRUTH|SURFACE_VILLAGES|11|Denary (10x off-road drift)|Roads are traveled are safe alone but a Denary bit farther you will roam to reach the destination of your home.',
    '2|Poem #2: The Boy Turned Monster|SUPPRESSED_ROOT|EPITAPH_7|5|champion,bondage,he\'s friends|The gods who watch and the god who grows are primordial they’ve always known, a boy turn monster stolen from home. Forced to fight for others alone. Murder by day slave by night came a champion of the light. Bondage is broken and power is freed followers he gathered but disaster it breeds. In the last moment of his blinding light, he’s friends gathered to support him in his final plight try and the may and try as they might they were forced to run to continue the fight.',
    '3|Poem #3: Monarch & Spirits|INSTITUTIONAL_REVISION|THE_CROWN|4|fortnight (14d),20 vs 40,those who "know"|A Monarch leads through every fortnight when some claim 20, 40 others might. But when fires burn and spirits flow. Who’s to doubt those who “know”',
    '4|Poem #4: A Score of Places|INSTITUTIONAL_REVISION|THE_CROWN|3|score (20),19 houses,blessed 10|A score of places teeming with life. Linked together, bound so tight 19 houses and 19 men fighting to be the blessed 10',
    '5|Poem #5: The 300 Keep|SUPPRESSED_ROOT|HOUSE_TERMINUS|2|300 guardians,monster hide|Cold biting wind, air so dry. In the mountains the monster hide. Forced to stay of no will of his own. From fury’s reach the 300 guardians keep.',
    '6|Poem #6: The Hunter\'s Mark|THE_BAIT_LURE|SURFACE_VILLAGES|7|Hero\'s,hunters mark|Hero’s and greats from times untold bear the mark of hunters so old. Be it time for them to fight they conquered all with their wit and might. Glory and conquest for all who bear. The hunters mark who few shall share',
    '7|Poem #7: The Whispering Beacon|ORBS_HALF_TRUTH|THE_ORB_DUNE|10|beacon (Orb),Kill the huntsmen|When given the beacon of times untold. Its whisper lies words cautions of old. Wish you be rid of this plight? Kill the huntsmen with all your might.',
    '8|Poem #8: Hold Its Eye|ORBS_HALF_TRUTH|THE_ORB_DUNE|7|vision only grows|From far above, in the sky. To hold its blessing, you must hold its eye. From far above to down below. Its vision only grows',
    '9|Poem #9: Herald of the Seed|SUPPRESSED_ROOT|SURFACE_VILLAGES|2|Seed,masters light|A massive tree. Tall and upright once said to hold the masters light. Strike a bargain if it’s pleased to become of a herald of the Seed',
    '10|Poem #10: Beware Should He Fall|SUPPRESSED_ROOT|HOUSE_TERMINUS|7|to become of a herald,be wary should he fall|A monster lingers in the night. Some say a man who isn’t right. Though through the huntsmen’s beck and call be wary should he fall',
    '11|Poem #11: Dawn Breaks Light|OBSERVATIONAL_TRUTH|SURFACE_VILLAGES|1|14 days,dawn breaks light|Forest dark and ever cold. Paths shifting never known. 14 days and 14 nights. Then a shift when dawn breaks light'
];

const FOLK_POEMS_11 = POEMS_RAW.map(line => {
    const [id, title, epistemicClass, ceiling, counterId, fossils, verbatim] = line.split('|');
    return { id: Number(id), title, epistemicClass, ceiling, counterId: Number(counterId), fossils: fossils.split(','), verbatim };
});


const SKILLS_RAW = [
    'processor|Smelting, Sawing & Tanning|JOB|1|grim|PRACTICAL|',
    'angler|River & Night-Water Fishing|JOB|1|mire|PRACTICAL|',
    'MELEE_ATT|Melee Attack Precision|CORE|1|dusken|COMBAT|',
    'MELEE_DEF|Melee Parry & Guard Defense|CORE|1|terminus|COMBAT|',
    'RANGED|Ranged Marksmanship & Ballistics|CORE|1|wraith|COMBAT|',
    'TOUGHNESS|Physical Toughness & Bleed Resist|CORE|1|terminus|COMBAT|',
    'DODGE|Evasive Reflex & Footwork|CORE|1|crow|COMBAT|',
    'STEALTH|Shadow Concealment|CORE|1|crow|COMBAT|',
    'SURVIVAL|Frost-Starvation Survival|CORE|1|cull|PRACTICAL|',
    'LORE|Runic Syntax & Epistemic Lore|CORE|1|aethel|PRACTICAL|',
    'RUNECRAFTING|Runic Casting|CORE|1|aethel|PRACTICAL|',
    'POISE|Will-to-Live Poise|CORE|1|aethel|COMBAT|',
    'FOCUS|Seeker Sensory Focus|CORE|1|gloom|PRACTICAL|',
    'heavy_cleaver_mastery|Heavy Cleaver & Great-Blade|COMBAT|1|grim|COMBAT|',
    'polearm_halberd_phalanx|Polearm & Palisade Phalanx|COMBAT|1|terminus|COMBAT|',
    'dueling_blade_riposte|Dueling Blade & Riposte|COMBAT|1|dusken|COMBAT|',
    'bludgeon_anchor_breaker|War-Hammer & Chain-Breaker|COMBAT|1|blackwood|COMBAT|',
    'bolt_caster_arbalest|Compliance Bolt-Caster|COMBAT|1|aethel|COMBAT|',
    'harpoon_ballista_ordnance|Alchemical Harpoon & Ballista|COMBAT|1|wraith|COMBAT|',
    'shield_wall_bastion|Iron-Leather Shield Wall|COMBAT|1|hollow|COMBAT|',
    'evasive_footwork_skirmish|Kinetic-Silk Mist Footwork|COMBAT|1|oakheart|COMBAT|',
    'shadow_blink_ambush|Shadow-Blink Ambush|COMBAT|1|crow|COMBAT|',
    'alchemical_venom_warfare|Siphon-Vine Venom Warfare|COMBAT|1|widow|COMBAT|',
    'runic_ward_channeling|Ghost-Pine Ward Channeling|COMBAT|1|blightwatch|COMBAT|',
    'churn_survival_endurance|White Void Cascade Endurance|COMBAT|1|ashen|COMBAT|',
    'hunter|Apex Predator Hunting & Flaying|JOB|1|cull|COMBAT|',
    'gatherer|14-Day Reset Canopy Foraging|JOB|1|mire|PRACTICAL|',
    'trapper|Abyssal & Swamp-Beast Trapping|JOB|1|wraith|PRACTICAL|',
    'farmer|Runic Thermal Cultivation|JOB|1|mire|PRACTICAL|',
    'scribe|Chancery Rúnakefli Copying|JOB|1|ashen|PRACTICAL|',
    'teacher|Guild Doctrine Pedagogy|JOB|1|thorn|PRACTICAL|',
    'lorekeeper|Oral Verse & 4-Beat Stanzas|JOB|1|bleak|PRACTICAL|',
    'registrar|Feudal Lineage & Tithe Rolls|JOB|1|aethel|PRACTICAL|',
    'scholar|Epistemic Comparative Analysis|JOB|2|gloom|PRACTICAL|',
    'blacksmith|Grimsby Blast-Foundry & Chains|JOB|2|grim|PRACTICAL|',
    'alchemist|Pre-Fuel Matrix & Retort Synthesis|JOB|2|shadowfen|PRACTICAL|',
    'rune_scholar|Elder Futhark Basalt Epigraphy|JOB|2|ashen|PRACTICAL|',
    'rune_engineer|Anchor-Stone & Lens Engineering|JOB|2|blightwatch|PRACTICAL|',
    'chef|Expedition Ration & Spiced Vitae|JOB|2|mire|PRACTICAL|',
    'recorder|Field Chronicle & Witness Attestation|JOB|2|gloom|PRACTICAL|',
    'merchant|Blessed Ten Monopoly Arbitrage|JOB|3|shadowfen|PRACTICAL|',
    'quartermaster|Caravan Logistics & Supply Staging|JOB|3|blackwood|PRACTICAL|',
    'landlord|Stilt-Ward Tenement Governance|JOB|3|hollow|PRACTICAL|',
    'info_broker|Whisper Guild Fact Brokerage|JOB|3|crow|PRACTICAL|',
    'historian|Split-Tally & Tombstone Auditing|JOB|3|bleak|PRACTICAL|',
    'arcane_proprietor|Pacifying-Smoke Hospitality|JOB|4|thorn|PRACTICAL|',
    'diplomat|War Board Posture & Treaties|JOB|4|thorn|PRACTICAL|',
    'matchmaker|Dynastic Bloodline Weaving|JOB|4|dusken|PRACTICAL|',
    'entertainer|Ballad Propagation & Salience|JOB|4|dusken|PRACTICAL|',
    'warden|Perimeter Bastion Containment|JOB|5|terminus|COMBAT|',
    'councilor|High Chancery Policy Governance|JOB|5|aethel|PRACTICAL|',
    'levy_commander|Garrison Muster & Combined-Arms|JOB|5|terminus|COMBAT|',
    'builder|Titan-Bone & Basalt Fortification|JOB|5|ashen|PRACTICAL|',
    'recon_engineer|Post-Shift Anchor Restoration|JOB|5|gallows|PRACTICAL|',
    'navigator|Non-Euclidean Shift Navigation|JOB|6|terminus|PRACTICAL|',
    'cartographer|Living Atlas & Watershed Charts|JOB|6|gloom|PRACTICAL|',
    'archivist|Reality Editor Vault Preservation|JOB|6|bleak|PRACTICAL|',
    'chronicler|Crow Significance & Legend Velocity|JOB|6|crow|PRACTICAL|',
    'noble_founder|Sovereign House & Chain Dominion|JOB|6|aethel|PRACTICAL|'
];

const VOID_NAVIGATOR_CAREER = {
    id: 'void_navigator', name: 'Void-Navigator (Cosmological Witness)', group: 'JOB',
    tier: 6, seat: 'epitaph', atrophyClass: 'PRACTICAL', prereq: 'navigator+cartographer+truth',
    points: 0, lastUsedDay: 1
};

const SKILL_MATRIX_56 = SKILLS_RAW.map(line => {
    const [id, name, group, tier, seat, atrophyClass, prereq] = line.split('|');
    return {
        id, name, group, tier: Number(tier), seat, atrophyClass, prereq: prereq || '',
        points: group === 'CORE' && id !== 'RUNECRAFTING' ? 20 : 0, lastUsedDay: 1
    };
});

const BODY_SITES_6 = [
    { id: 'HEAD', name: 'Cranium / Brow', rune: 'ᚲ Kenaz (Torch)', stat: 'FOCUS', bonus: '+Vision & Story Focus' },
    { id: 'NECK', name: 'Cervical Collar', rune: 'ᛟ Othala (Heritage)', stat: 'TOUGHNESS', bonus: '+10 Max Vitae/Tier' },
    { id: 'CHEST', name: 'Sternum Plate', rune: 'ᛉ Algiz (Ward)', stat: 'MELEE_DEF', bonus: '+Ward Armor & Bleed Resist' },
    { id: 'L_ARM', name: 'Left Gauntlet', rune: 'ᛏ Tiwaz (Spear)', stat: 'MELEE_ATT', bonus: '+Cleaver Strike Power' },
    { id: 'R_ARM', name: 'Right Conduit', rune: 'ᚱ Raido (Bolt)', stat: 'RANGED', bonus: '+Bolt Velocity & Precision' },
    { id: 'LEGS', name: 'Stride Sinew', rune: 'ᛖ Ehwaz (Steed)', stat: 'DODGE', bonus: '+Movement & Shift Dodge' }
];

