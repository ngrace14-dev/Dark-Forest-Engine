// ============================================================================
// Dark Forest Engine - Meshy .GLB Asset Manifest, Bloodlines & IndexedDB Registry
// File: src/core/asset_registry.js
// ============================================================================

export const ASSET_DB_NAME = 'df_meshy_asset_forge_v1';
export const ASSET_DB_STORE = 'glb_overrides';
export const LOCAL_ASSET_ROOT = './assets-local';

export const BLOODLINE_TINTS = Object.freeze({
    PALE_ASH:       { id: 'PALE_ASH',       name: 'Pale Ash (Base Canvas)', color: '#d8dde6', glow: '#22d3ee' },
    CRIMSON_WYRM:   { id: 'CRIMSON_WYRM',   name: 'Crimson Red Bloodline',  color: '#b91c1c', glow: '#f97316' },
    FROST_WYRM:     { id: 'FROST_WYRM',     name: 'Glacial White Bloodline', color: '#bae6fd', glow: '#38bdf8' },
    OBSIDIAN_BLACK: { id: 'OBSIDIAN_BLACK', name: 'Obsidian Acid Bloodline', color: '#334155', glow: '#4ade80' },
    STORM_BLUE:     { id: 'STORM_BLUE',     name: 'Storm Blue Bloodline',   color: '#1d4ed8', glow: '#67e8f9' },
    VENOM_GREEN:    { id: 'VENOM_GREEN',    name: 'Siphon-Vine Green',      color: '#15803d', glow: '#a3e635' },
    GOLD_SOLAR:     { id: 'GOLD_SOLAR',     name: 'Aethel Solar Gold',      color: '#d97706', glow: '#fde047' },
    SILVER_MOON:    { id: 'SILVER_MOON',    name: 'Terminus Quicksilver',   color: '#94a3b8', glow: '#e2e8f0' },
    BRASS_FORGE:    { id: 'BRASS_FORGE',    name: 'Grimsby Molten Brass',   color: '#b45309', glow: '#fb923c' },
    BRONZE_DUNE:    { id: 'BRONZE_DUNE',    name: 'Endless Dune Bronze',    color: '#92400e', glow: '#fbbf24' },
    COPPER_RETORT:  { id: 'COPPER_RETORT',  name: 'Shadowfen Copper',       color: '#c2410c', glow: '#2dd4bf' },
    AMETHYST_VOID:  { id: 'AMETHYST_VOID',  name: 'White Void Amethyst',    color: '#7e22ce', glow: '#e879f9' },
    BONE_SOVEREIGN: { id: 'BONE_SOVEREIGN', name: 'Pale Sovereign Bone',    color: '#e5dcc8', glow: '#f43f5e' }
});

export const ASSET_MANIFEST = Object.freeze({
    dragon_hatchling:      { id: 'dragon_hatchling',      label: 'Stage I Hatchling',       chassis: 'DRAGON',    defaultScale: 0.55, path: './assets/dragon_hatchling.glb' },
    dragon_western:        { id: 'dragon_western',        label: 'Western High Dragon',     chassis: 'DRAGON',    defaultScale: 3.00, path: './assets/dragon_western.glb' },
    dragon_wyvern:         { id: 'dragon_wyvern',         label: 'Folklore Wyvern',         chassis: 'DRAGON',    defaultScale: 2.60, path: './assets/dragon_wyvern.glb' },
    dragon_drake:          { id: 'dragon_drake',          label: 'Wingless Earth Drake',    chassis: 'QUADRUPED', defaultScale: 2.40, path: './assets/dragon_drake.glb' },
    dragon_lung:           { id: 'dragon_lung',           label: 'Imperial Lung Dragon',    chassis: 'QUADRUPED', defaultScale: 3.20, path: './assets/dragon_lung.glb' },
    dragon_hydra:          { id: 'dragon_hydra',          label: 'Lernaean Hydra',          chassis: 'QUADRUPED', defaultScale: 3.80, path: './assets/dragon_hydra.glb' },
    dragon_lindworm:       { id: 'dragon_lindworm',       label: 'Clawed Lindworm',         chassis: 'QUADRUPED', defaultScale: 2.80, path: './assets/dragon_lindworm.glb' },
    dragon_guivre:         { id: 'dragon_guivre',         label: 'Crowned Guivre Serpent',  chassis: 'QUADRUPED', defaultScale: 2.90, path: './assets/dragon_guivre.glb' },
    dragon_amphiptere:     { id: 'dragon_amphiptere',     label: 'Winged Amphiptere',       chassis: 'DRAGON',    defaultScale: 2.70, path: './assets/dragon_amphiptere.glb' },
    npc_knight_silverlance:{ id: 'npc_knight_silverlance',label: 'Silverlance Knight',      chassis: 'HUMANOID',  defaultScale: 1.00, path: './assets/npc_knight_silverlance.glb' },
    npc_soldier_vaelgard:  { id: 'npc_soldier_vaelgard',  label: 'Vaelgard Pikeman',        chassis: 'HUMANOID',  defaultScale: 1.00, path: './assets/npc_soldier_vaelgard.glb' },
    npc_mage_astral:       { id: 'npc_mage_astral',       label: 'Astral Battle-Mage',      chassis: 'HUMANOID',  defaultScale: 1.00, path: './assets/npc_mage_astral.glb' },
    npc_bandit_ironfang:   { id: 'npc_bandit_ironfang',   label: 'Ironfang Brigand',        chassis: 'HUMANOID',  defaultScale: 1.00, path: './assets/npc_bandit_ironfang.glb' },
    siege_harpoon_ballista:{ id: 'siege_harpoon_ballista',label: 'Siege Harpoon Ballista',  chassis: 'PROP',      defaultScale: 1.80, path: './assets/siege_harpoon_ballista.glb' },
    fauna_stag:            { id: 'fauna_stag',            label: 'Forest Stag',             chassis: 'QUADRUPED', defaultScale: 1.15, path: './assets/fauna_stag.glb' },
    seeker_player:         { id: 'seeker_player',         label: 'Unbound Seeker (Player)', chassis: 'HUMANOID',  defaultScale: 1.00, path: './assets/seeker_player.glb' },
    pale_sovereign:        { id: 'pale_sovereign',        label: 'Korvan (Pale Sovereign)', chassis: 'HUMANOID',  defaultScale: 1.45, path: './assets/pale_sovereign.glb' },
    bound_huntsman:        { id: 'bound_huntsman',        label: 'The Bound Huntsman',      chassis: 'HUMANOID',  defaultScale: 1.15, path: './assets/bound_huntsman.glb' }
});

export const AAA_ENV_MANIFEST = Object.freeze({
    TRN_WAT_01: { id: 'TRN_WAT_01', label: 'Stagnant Blackwater Bog Shader', category: 'HYDROLOGY', chassis: 'PROP', priority: 'P0', phase: 1, variants: 1, defaultScale: 1.0, path: './assets/env/TRN_WAT_01.glb' },
    TRN_WAT_02: { id: 'TRN_WAT_02', label: 'Spline Forest Brook & Ravine Trickle', category: 'HYDROLOGY', chassis: 'PROP', priority: 'P1', phase: 2, variants: 1, defaultScale: 1.0, path: './assets/env/TRN_WAT_02.glb' },
    TRN_SPL_01: { id: 'TRN_SPL_01', label: 'Deep Wagon-Rut Mud Road', category: 'HYDROLOGY', chassis: 'PROP', priority: 'P0', phase: 2, variants: 1, defaultScale: 1.0, path: './assets/env/TRN_SPL_01.glb' },
    TRN_SPL_02: { id: 'TRN_SPL_02', label: 'Sunken Flagstone Pilgrim Path', category: 'HYDROLOGY', chassis: 'PROP', priority: 'P1', phase: 3, variants: 1, defaultScale: 1.0, path: './assets/env/TRN_SPL_02.glb' },
    TRN_DCL_01: { id: 'TRN_DCL_01', label: 'Bog Scum, Algae & Duckweed Decals', category: 'DECAL', chassis: 'PROP', priority: 'P1', phase: 4, variants: 6, defaultScale: 1.0, path: './assets/env/TRN_DCL_01.glb' },
    TRN_DCL_02: { id: 'TRN_DCL_02', label: 'Erosion Gullies, Blood/Tar & Ash Decals', category: 'DECAL', chassis: 'PROP', priority: 'P2', phase: 4, variants: 10, defaultScale: 1.0, path: './assets/env/TRN_DCL_02.glb' },
    GEO_CLF_01: { id: 'GEO_CLF_01', label: 'Stratified Basalt Cliff Wall (30m x 20m)', category: 'GEOLOGY', chassis: 'PROP', priority: 'P0', phase: 2, variants: 3, defaultScale: 1.0, path: './assets/env/GEO_CLF_01.glb' },
    GEO_CLF_02: { id: 'GEO_CLF_02', label: 'Overhanging Crag & Cave Brow (18m)', category: 'GEOLOGY', chassis: 'PROP', priority: 'P0', phase: 2, variants: 3, defaultScale: 1.0, path: './assets/env/GEO_CLF_02.glb' },
    GEO_CLF_03: { id: 'GEO_CLF_03', label: 'Vertical Ravine Buttress / Spire (25m)', category: 'GEOLOGY', chassis: 'PROP', priority: 'P1', phase: 2, variants: 4, defaultScale: 1.0, path: './assets/env/GEO_CLF_03.glb' },
    GEO_CLF_04: { id: 'GEO_CLF_04', label: 'Natural Stone Arch / Hollow Ledge (16m)', category: 'GEOLOGY', chassis: 'PROP', priority: 'P1', phase: 2, variants: 2, defaultScale: 1.0, path: './assets/env/GEO_CLF_04.glb' },
    GEO_CLF_05: { id: 'GEO_CLF_05', label: 'Sunken Quarry / Fault Step Ledge (12m)', category: 'GEOLOGY', chassis: 'PROP', priority: 'P1', phase: 2, variants: 4, defaultScale: 1.0, path: './assets/env/GEO_CLF_05.glb' },
    GEO_BLD_01: { id: 'GEO_BLD_01', label: 'Moss-Shrouded Hero Boulders (4m-7m)', category: 'GEOLOGY', chassis: 'PROP', priority: 'P0', phase: 2, variants: 5, defaultScale: 1.0, path: './assets/env/GEO_BLD_01.glb' },
    GEO_BLD_02: { id: 'GEO_BLD_02', label: 'Mid-Scale Fractured Rocks (1.5m-3m)', category: 'GEOLOGY', chassis: 'PROP', priority: 'P0', phase: 2, variants: 6, defaultScale: 1.0, path: './assets/env/GEO_BLD_02.glb' },
    GEO_BLD_03: { id: 'GEO_BLD_03', label: 'Talus & Scree Apron Skirt (8m x 6m)', category: 'GEOLOGY', chassis: 'PROP', priority: 'P1', phase: 2, variants: 4, defaultScale: 1.0, path: './assets/env/GEO_BLD_03.glb' },
    GEO_BNK_01: { id: 'GEO_BNK_01', label: 'Undercut Mud & Root Riverbank (8m)', category: 'GEOLOGY', chassis: 'PROP', priority: 'P1', phase: 2, variants: 5, defaultScale: 1.0, path: './assets/env/GEO_BNK_01.glb' },
    GEO_SCT_01: { id: 'GEO_SCT_01', label: 'Instanced Cobble & Shale Scatter Pack', category: 'GEOLOGY', chassis: 'PROP', priority: 'P1', phase: 2, variants: 12, defaultScale: 1.0, path: './assets/env/GEO_SCT_01.glb' },
    FLR_TRE_01: { id: 'FLR_TRE_01', label: 'Ancient Gnarled Blackwood (Hero 28m-35m)', category: 'FLORA', chassis: 'PROP', priority: 'P0', phase: 2, variants: 4, defaultScale: 1.0, path: './assets/env/FLR_TRE_01.glb' },
    FLR_TRE_02: { id: 'FLR_TRE_02', label: 'Tall Stricken Conifer / Dark Spruce (24m-32m)', category: 'FLORA', chassis: 'PROP', priority: 'P0', phase: 2, variants: 6, defaultScale: 1.0, path: './assets/env/FLR_TRE_02.glb' },
    FLR_TRE_03: { id: 'FLR_TRE_03', label: 'Weeping Gallows Willow (16m-22m)', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 3, variants: 3, defaultScale: 1.0, path: './assets/env/FLR_TRE_03.glb' },
    FLR_TRE_04: { id: 'FLR_TRE_04', label: 'Lightning-Split / Ash-Charred Snag (18m-26m)', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 2, variants: 5, defaultScale: 1.0, path: './assets/env/FLR_TRE_04.glb' },
    FLR_TRE_05: { id: 'FLR_TRE_05', label: 'Fused Twin-Husk Ritual Tree (Hero)', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 3, variants: 2, defaultScale: 1.0, path: './assets/env/FLR_TRE_05.glb' },
    FLR_SUB_01: { id: 'FLR_SUB_01', label: 'Twisted Hornbeam / Witch-Hazel (7m-11m)', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 2, variants: 5, defaultScale: 1.0, path: './assets/env/FLR_SUB_01.glb' },
    FLR_SUB_02: { id: 'FLR_SUB_02', label: 'Spindly Dead Sapling Cluster (3m-6m)', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 2, variants: 6, defaultScale: 1.0, path: './assets/env/FLR_SUB_02.glb' },
    FLR_SUB_03: { id: 'FLR_SUB_03', label: 'Bog Alder & Bent Birch Clump (6m-9m)', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 3, variants: 4, defaultScale: 1.0, path: './assets/env/FLR_SUB_03.glb' },
    FLR_UND_01: { id: 'FLR_UND_01', label: 'Razor-Briar & Blackthorn Thicket', category: 'FLORA', chassis: 'PROP', priority: 'P0', phase: 2, variants: 6, defaultScale: 1.0, path: './assets/env/FLR_UND_01.glb' },
    FLR_UND_02: { id: 'FLR_UND_02', label: 'Frost-Bitten Bracken & Coffin Ferns', category: 'FLORA', chassis: 'PROP', priority: 'P0', phase: 2, variants: 8, defaultScale: 1.0, path: './assets/env/FLR_UND_02.glb' },
    FLR_UND_03: { id: 'FLR_UND_03', label: 'Bog Reeds, Cattails & Sedge Tussocks', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 3, variants: 7, defaultScale: 1.0, path: './assets/env/FLR_UND_03.glb' },
    FLR_UND_04: { id: 'FLR_UND_04', label: 'Blighted Nettles, Hemlock & Nightshade', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 3, variants: 5, defaultScale: 1.0, path: './assets/env/FLR_UND_04.glb' },
    FLR_UND_05: { id: 'FLR_UND_05', label: 'Patchy Forest Grass & Dead Clovers', category: 'FLORA', chassis: 'PROP', priority: 'P0', phase: 2, variants: 8, defaultScale: 1.0, path: './assets/env/FLR_UND_05.glb' },
    FLR_PAR_01: { id: 'FLR_PAR_01', label: 'Strangler Ivy & Dead Creeper Vines', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 3, variants: 8, defaultScale: 1.0, path: './assets/env/FLR_PAR_01.glb' },
    FLR_PAR_02: { id: 'FLR_PAR_02', label: 'Shelf Fungi & Hoof Polypore Clusters', category: 'FLORA', chassis: 'PROP', priority: 'P2', phase: 4, variants: 6, defaultScale: 1.0, path: './assets/env/FLR_PAR_02.glb' },
    FLR_PAR_03: { id: 'FLR_PAR_03', label: 'Corpse-Candle / Pale Ghost Fungi', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 3, variants: 5, defaultScale: 1.0, path: './assets/env/FLR_PAR_03.glb' },
    FLR_PAR_04: { id: 'FLR_PAR_04', label: 'Hanging Beard Lichen / Old Man Moss', category: 'FLORA', chassis: 'PROP', priority: 'P2', phase: 4, variants: 6, defaultScale: 1.0, path: './assets/env/FLR_PAR_04.glb' },
    FLR_PAR_05: { id: 'FLR_PAR_05', label: 'Slime Mold & Mycelium Web Decals', category: 'DECAL', chassis: 'PROP', priority: 'P2', phase: 4, variants: 6, defaultScale: 1.0, path: './assets/env/FLR_PAR_05.glb' },
    FLR_DED_01: { id: 'FLR_DED_01', label: 'Hollow Fallen Giant Trunk (10m-16m)', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 2, variants: 3, defaultScale: 1.0, path: './assets/env/FLR_DED_01.glb' },
    FLR_DED_02: { id: 'FLR_DED_02', label: 'Uprooted Windfall Root-Plate (5m Tall)', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 2, variants: 3, defaultScale: 1.0, path: './assets/env/FLR_DED_02.glb' },
    FLR_DED_03: { id: 'FLR_DED_03', label: 'Rotting Logs & Splintered Stumps', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 2, variants: 8, defaultScale: 1.0, path: './assets/env/FLR_DED_03.glb' },
    FLR_DED_04: { id: 'FLR_DED_04', label: 'Arching Surface Root Kit', category: 'FLORA', chassis: 'PROP', priority: 'P1', phase: 2, variants: 6, defaultScale: 1.0, path: './assets/env/FLR_DED_04.glb' },
    FLR_DED_05: { id: 'FLR_DED_05', label: 'Stick Litter, Bark Slabs & Pinecones', category: 'FLORA', chassis: 'PROP', priority: 'P2', phase: 4, variants: 10, defaultScale: 1.0, path: './assets/env/FLR_DED_05.glb' },
    STR_STN_01: { id: 'STR_STN_01', label: 'Ashlar Curtain Wall (4m Straight / Broken)', category: 'STRUCTURE', chassis: 'PROP', priority: 'P0', phase: 2, variants: 6, defaultScale: 1.0, path: './assets/env/STR_STN_01.glb' },
    STR_STN_02: { id: 'STR_STN_02', label: 'Gothic Lancet Archway & Gatehouse Frame', category: 'STRUCTURE', chassis: 'PROP', priority: 'P0', phase: 2, variants: 4, defaultScale: 1.0, path: './assets/env/STR_STN_02.glb' },
    STR_STN_03: { id: 'STR_STN_03', label: 'Corner Pillars, Buttresses & Spire Caps', category: 'STRUCTURE', chassis: 'PROP', priority: 'P0', phase: 2, variants: 6, defaultScale: 1.0, path: './assets/env/STR_STN_03.glb' },
    STR_STN_04: { id: 'STR_STN_04', label: 'Ruined Watchtower / Bastion Shell (Curved)', category: 'STRUCTURE', chassis: 'PROP', priority: 'P1', phase: 3, variants: 4, defaultScale: 1.0, path: './assets/env/STR_STN_04.glb' },
    STR_STN_05: { id: 'STR_STN_05', label: 'Cracked Vaulted Ceiling & Rib Arches', category: 'STRUCTURE', chassis: 'PROP', priority: 'P1', phase: 3, variants: 4, defaultScale: 1.0, path: './assets/env/STR_STN_05.glb' },
    STR_STN_06: { id: 'STR_STN_06', label: 'Worn Stone Stairways & Landings (2m/4m)', category: 'STRUCTURE', chassis: 'PROP', priority: 'P1', phase: 3, variants: 5, defaultScale: 1.0, path: './assets/env/STR_STN_06.glb' },
    STR_STN_07: { id: 'STR_STN_07', label: 'Masonry Rubble Piles & Fallen Voussoirs', category: 'STRUCTURE', chassis: 'PROP', priority: 'P1', phase: 3, variants: 8, defaultScale: 1.0, path: './assets/env/STR_STN_07.glb' },
    STR_CRP_01: { id: 'STR_CRP_01', label: 'Sunken Crypt Threshold & Descent Stairs', category: 'CRYPT', chassis: 'PROP', priority: 'P1', phase: 3, variants: 2, defaultScale: 1.0, path: './assets/env/STR_CRP_01.glb' },
    STR_CRP_02: { id: 'STR_CRP_02', label: 'Decrepit Family Mausoleum (6m x 8m)', category: 'CRYPT', chassis: 'PROP', priority: 'P1', phase: 3, variants: 3, defaultScale: 1.0, path: './assets/env/STR_CRP_02.glb' },
    STR_CRP_03: { id: 'STR_CRP_03', label: 'Weathered Gravestones, Crosses & Stele', category: 'CRYPT', chassis: 'PROP', priority: 'P1', phase: 3, variants: 12, defaultScale: 1.0, path: './assets/env/STR_CRP_03.glb' },
    STR_CRP_04: { id: 'STR_CRP_04', label: 'Cracked Stone Sarcophagus & Tomb Slabs', category: 'CRYPT', chassis: 'PROP', priority: 'P1', phase: 3, variants: 4, defaultScale: 1.0, path: './assets/env/STR_CRP_04.glb' },
    STR_CRP_05: { id: 'STR_CRP_05', label: 'Ossuary Niche Wall & Bone Alcoves', category: 'CRYPT', chassis: 'PROP', priority: 'P1', phase: 3, variants: 3, defaultScale: 1.0, path: './assets/env/STR_CRP_05.glb' },
    STR_TMB_01: { id: 'STR_TMB_01', label: 'Log & Daub Cabin Wall Kit (4m Grid)', category: 'TIMBER', chassis: 'PROP', priority: 'P1', phase: 3, variants: 8, defaultScale: 1.0, path: './assets/env/STR_TMB_01.glb' },
    STR_TMB_02: { id: 'STR_TMB_02', label: 'Sagging Shingle & Moss-Thatch Roof Kit', category: 'TIMBER', chassis: 'PROP', priority: 'P1', phase: 3, variants: 6, defaultScale: 1.0, path: './assets/env/STR_TMB_02.glb' },
    STR_TMB_03: { id: 'STR_TMB_03', label: 'Sharpened Stake Palisade & Gate', category: 'TIMBER', chassis: 'PROP', priority: 'P0', phase: 3, variants: 5, defaultScale: 1.0, path: './assets/env/STR_TMB_03.glb' },
    STR_TMB_04: { id: 'STR_TMB_04', label: 'Skeletal Wood Watch-Post / Hunter Blind', category: 'TIMBER', chassis: 'PROP', priority: 'P1', phase: 3, variants: 2, defaultScale: 1.0, path: './assets/env/STR_TMB_04.glb' },
    STR_TRV_01: { id: 'STR_TRV_01', label: 'Sunken Bog Plank Boardwalk Kit', category: 'TRAVERSAL', chassis: 'PROP', priority: 'P1', phase: 3, variants: 6, defaultScale: 1.0, path: './assets/env/STR_TRV_01.glb' },
    STR_TRV_02: { id: 'STR_TRV_02', label: 'Ruined Stone Viaduct / Ravine Bridge', category: 'TRAVERSAL', chassis: 'PROP', priority: 'P1', phase: 3, variants: 3, defaultScale: 1.0, path: './assets/env/STR_TRV_02.glb' },
    STR_TRV_03: { id: 'STR_TRV_03', label: 'Rotted Rope & Plank Suspension Bridge', category: 'TRAVERSAL', chassis: 'PROP', priority: 'P1', phase: 3, variants: 2, defaultScale: 1.0, path: './assets/env/STR_TRV_03.glb' },
    STR_TRV_04: { id: 'STR_TRV_04', label: 'Crude Timber Ladders & Scaffolds', category: 'TRAVERSAL', chassis: 'PROP', priority: 'P1', phase: 3, variants: 5, defaultScale: 1.0, path: './assets/env/STR_TRV_04.glb' },
    STR_FLK_01: { id: 'STR_FLK_01', label: 'Roadside Wayshrine & Weeping Idol', category: 'FOLKLORE', chassis: 'PROP', priority: 'P1', phase: 3, variants: 4, defaultScale: 1.0, path: './assets/env/STR_FLK_01.glb' },
    STR_FLK_02: { id: 'STR_FLK_02', label: 'Oak Gallows, Gibbet Posts & Hanging Cages', category: 'FOLKLORE', chassis: 'PROP', priority: 'P1', phase: 3, variants: 4, defaultScale: 1.0, path: './assets/env/STR_FLK_02.glb' },
    STR_FLK_03: { id: 'STR_FLK_03', label: 'Runic Boundary Monoliths & Ward Stones', category: 'FOLKLORE', chassis: 'PROP', priority: 'P1', phase: 3, variants: 5, defaultScale: 1.0, path: './assets/env/STR_FLK_03.glb' },
    STR_FLK_04: { id: 'STR_FLK_04', label: 'Wrought-Iron Fence, Spikes & Cemetery Gate', category: 'FOLKLORE', chassis: 'PROP', priority: 'P1', phase: 3, variants: 6, defaultScale: 1.0, path: './assets/env/STR_FLK_04.glb' },
    STR_FLK_05: { id: 'STR_FLK_05', label: 'Iron Braziers, Cressets & Lantern Posts', category: 'FOLKLORE', chassis: 'PROP', priority: 'P0', phase: 3, variants: 6, defaultScale: 1.0, path: './assets/env/STR_FLK_05.glb' },
    STR_FLK_06: { id: 'STR_FLK_06', label: 'Wicker Effigies, Bone Chimes & Ward Totems', category: 'FOLKLORE', chassis: 'PROP', priority: 'P1', phase: 3, variants: 6, defaultScale: 1.0, path: './assets/env/STR_FLK_06.glb' },
    PRP_CMP_01: { id: 'PRP_CMP_01', label: 'Abandoned Woodland Camp Kit (10 pcs)', category: 'CLUTTER', chassis: 'PROP', priority: 'P1', phase: 3, variants: 10, defaultScale: 1.0, path: './assets/env/PRP_CMP_01.glb' },
    PRP_WGN_01: { id: 'PRP_WGN_01', label: 'Wrecked Pilgrim Cart & Wagon Kit (6 pcs)', category: 'CLUTTER', chassis: 'PROP', priority: 'P1', phase: 3, variants: 6, defaultScale: 1.0, path: './assets/env/PRP_WGN_01.glb' },
    PRP_REM_01: { id: 'PRP_REM_01', label: 'Skeletal Remains & Carrion Kit (12 pcs)', category: 'CLUTTER', chassis: 'PROP', priority: 'P1', phase: 3, variants: 12, defaultScale: 1.0, path: './assets/env/PRP_REM_01.glb' },
    PRP_SIG_01: { id: 'PRP_SIG_01', label: 'Crooked Trail Signposts & Warning Boards (5 pcs)', category: 'CLUTTER', chassis: 'PROP', priority: 'P1', phase: 3, variants: 5, defaultScale: 1.0, path: './assets/env/PRP_SIG_01.glb' },
    PRP_CON_01: { id: 'PRP_CON_01', label: 'Rotted Barrels, Crates & Burlap Sacks (8 pcs)', category: 'CLUTTER', chassis: 'PROP', priority: 'P2', phase: 4, variants: 8, defaultScale: 1.0, path: './assets/env/PRP_CON_01.glb' },
    def_stake_barricade: { id: 'def_stake_barricade', label: 'Tactical Barricade Stake', category: 'TACTICAL', chassis: 'PROP', priority: 'P0', phase: 1, variants: 1, defaultScale: 1.0, path: './assets/env/def_stake_barricade.glb' },
    def_punji_trap: { id: 'def_punji_trap', label: 'Camouflaged Punji Trap', category: 'TACTICAL', chassis: 'PROP', priority: 'P0', phase: 1, variants: 1, defaultScale: 1.0, path: './assets/env/def_punji_trap.glb' },
    prop_evidence_cache: { id: 'prop_evidence_cache', label: 'Sealed Evidence Cache', category: 'TACTICAL', chassis: 'PROP', priority: 'P0', phase: 1, variants: 1, defaultScale: 1.0, path: './assets/env/prop_evidence_cache.glb' },
    prop_shackles: { id: 'prop_shackles', label: 'Inquest Floor Shackles', category: 'TACTICAL', chassis: 'PROP', priority: 'P0', phase: 1, variants: 1, defaultScale: 1.0, path: './assets/env/prop_shackles.glb' },
    flora_void_spore_tree: { id: 'flora_void_spore_tree', label: 'Void-Touched Spore Tree', category: 'VOID_FLORA', chassis: 'PROP', priority: 'P1', phase: 2, variants: 1, defaultScale: 1.5, path: './assets/env/flora_void_spore_tree.glb' },
    flora_void_dune_cactus: { id: 'flora_void_dune_cactus', label: 'Void-Touched Dune Cactus', category: 'VOID_FLORA', chassis: 'PROP', priority: 'P1', phase: 2, variants: 1, defaultScale: 1.0, path: './assets/env/flora_void_dune_cactus.glb' },
    vfx_rift_portal: { id: 'vfx_rift_portal', label: 'Phase-Shift Rift Portal', category: 'VFX', chassis: 'PROP', priority: 'P1', phase: 2, variants: 1, defaultScale: 2.0, path: './assets/env/vfx_rift_portal.glb' },
    vfx_impact_debris: { id: 'vfx_impact_debris', label: 'Geometer Shatter Debris', category: 'VFX', chassis: 'PROP', priority: 'P1', phase: 2, variants: 1, defaultScale: 1.0, path: './assets/env/vfx_impact_debris.glb' }
});

export const ROOT_TEXTURE_SHEETS = Object.freeze({
    STAR_FLARES_4X4:    'Meshy_AI_Star Texture Sheet.png',
    SKY_NEBULA_EQUI:    'Meshy_AI_equirectangular_nebula_skybox.png',
    SKY_NEBULA_DIST:    'Meshy_AI_distant_nebulas_skybox.png',
    SKY_NEBULA_CLOUD:   'Meshy_AI_night_sky_nebula_texture.png',
    HIGHWAY_RUNIC_5X1:  'Meshy_AI_Runic Highway Texture Variations Sheet.png',
    HIGHWAY_RUNIC_SEAMLESS: 'Meshy_AI_High Detail Seamless Runic Highway.png',
    FOREST_REDWOOD_4X4: 'Meshy_AI_Grimdark Redwood Forest Texture Sheet.png',
    REDWOOD_BARK_TEX:   'Meshy_AI_RedwoodBarkTexture.png',
    REDWOOD_BRANCH_ATLAS:'Meshy_AI_RedwoodBranchAtlas.png',
    TERRAIN_OZARK_4X4:  'Meshy_AI_ozark_textures_sheet_4x4.png',
    VILLAGE_WALL_4X4:   'Meshy_AI_Medieval Village Wall Texture Sheet.png',
    TRIBAL_BARBARIAN_ATLAS: 'Meshy_AI_Tribal Barbarian Character Texture Sheet.png',
    VILLAGE_HOUSE_STRIP:   'Meshy_AI_Village House Wall Roof Texture Strip.png',
    CRYPT_STAIRS_TRIM:     'Meshy_AI_Crypt Stairs Modular Trim Sheet.png',
    MAUSOLEUM_STELE_ATLAS: 'Meshy_AI_Mausoleum Gravestone Inscribed Atlas.png',
    VIADUCT_ASHLAR_ATLAS:  'Meshy_AI_Ruined Stone Viaduct Ashlar Atlas.png',
    PALISADE_STAKE_ATLAS:  'Meshy_AI_Sharpened Stake Palisade Texture Atlas.png',
    BOG_BOARDWALK_ATLAS:   'Meshy_AI_Sunken Bog Boardwalk Texture Atlas.png',
    WATCHPOST_TIMBER_ATLAS:'Meshy_AI_Watch Post Hunter Blind Timber Atlas.png',
    WRAITH_ELEMENTAL_SHEET:'Meshy_AI_Wraith Droplet Elemental Shader Sheet.png',
    WRAITH_FLIPBOOK_GRID:  'Meshy_AI_Wraith Droplet Wrap Flipbook Grid.png',
    MAGIC_CASTING_STRIP:   'Meshy_AI_Magic Casting Keyframes Strip.png',
    COLD_RESIN_KEYFRAMES:  'Meshy_AI_Cold Resin Synthesis Keyframes.png',
    SLAG_WEEVIL_SHEET:     'Meshy_AI_Slag Weevil Fluid Manipulation Sheet.png',
    ELDER_FUTHARK_RITUALS: 'Meshy_AI_Elder Futhark Grand Rituals Sheet.png',
    ANIME_WEAPON_LOCO_STRIP:   'Meshy_AI_Anime Weapon Locomotion Postures Strip.png',
    COMBAT_ARCHERY_STRIP:      'Meshy_AI_Combat Melee and Archery Keyframes Strip.png',
    LIGHT_MELEE_SPEAR_SHIELD:  'Meshy_AI_Light Melee Spear and Shield Keyframes.png',
    LOCOMOTION_STEALTH_SHEET:  'Meshy_AI_Locomotion and Stealth Traversal.png',
    PARKOUR_HEAVY_CARRY_SHEET: 'Meshy_AI_Parkour and Heavy Object Interaction.png',
    SOULS_DODGE_JUMP_SHEET:    'Meshy_AI_Souls Like Dodge Roll Jump Keyframes.png',
    MAPLE_AUTUMN_VFX_SHEET:    'Meshy_AI_Maple Autumn Elemental VFX Technical.png'
});

export const SKY_TEXTURE_MANIFEST = Object.freeze({
    SKY_STAR_FLARE_ATLAS: { id: 'SKY_STAR_FLARE_ATLAS', label: '4x4 Star Diffraction Flare Atlas', category: 'SKY_OPTICS', chassis: 'TEXTURE', priority: 'P0', localPath: './Meshy_AI_Star Texture Sheet.png', path: './Meshy_AI_Star Texture Sheet.png' },
    STR_HWY_01: { id: 'STR_HWY_01', label: '8-Cart Runic Roman Highway Strip (5-Row)', category: 'HIGHWAY', chassis: 'TEXTURE', priority: 'P0', localPath: './Meshy_AI_Runic Highway Texture Variations Sheet.png', path: './Meshy_AI_Runic Highway Texture Variations Sheet.png' },
    STR_HWY_02: { id: 'STR_HWY_02', label: '8-Cart High-Detail Seamless Runic Highway', category: 'HIGHWAY', chassis: 'TEXTURE', priority: 'P0', localPath: './Meshy_AI_High Detail Seamless Runic Highway.png', path: './Meshy_AI_High Detail Seamless Runic Highway.png' }
});

export const ACTOR_CATEGORY_FRAME_MANIFEST = Object.freeze({
    actor_cat_main_key:              { id: 'actor_cat_main_key',              label: 'Category 1: Main Key Actors (Default Studio)',            category: 'MAIN_KEY_ACTOR',        chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_cat_main_key.glb' },
    actor_cat_villager:              { id: 'actor_cat_villager',              label: 'Category 2: Vanilla Villagers (Default Studio)',          category: 'VILLAGER',              chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_cat_villager.glb' },
    actor_cat_merchant_quest_career: { id: 'actor_cat_merchant_quest_career', label: 'Category 3: Merchants / Quest / Career (Default Studio)', category: 'MERCHANT_QUEST_CAREER', chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_cat_merchant_quest_career.glb' },
    actor_cat_tame_animal:           { id: 'actor_cat_tame_animal',           label: 'Category 4: Tame / Passive Animals (Default Quadruped)',category: 'TAME_PASSIVE_ANIMAL',   chassis: 'QUADRUPED', defaultScale: 1.0, path: './assets/actor_cat_tame_animal.glb' },
    actor_cat_hostile_predator:      { id: 'actor_cat_hostile_predator',      label: 'Category 5: Hostile Predators (Default Quadruped)',     category: 'HOSTILE_PREDATOR',      chassis: 'QUADRUPED', defaultScale: 1.0, path: './assets/actor_cat_hostile_predator.glb' },
    actor_cat_hostile_bandit:        { id: 'actor_cat_hostile_bandit',        label: 'Category 6: Hostile Bandits (Default Studio)',          category: 'HOSTILE_BANDIT',        chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_cat_hostile_bandit.glb' },
    actor_cat_monster:               { id: 'actor_cat_monster',               label: 'Category 7: Monsters & Horrors (Default Swarm/Wendigo)',category: 'MONSTER',               chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_cat_monster.glb' },
    actor_preset_key_champion:       { id: 'actor_preset_key_champion',       label: 'Preset: Key Champion / Warden',                         category: 'MAIN_KEY_ACTOR',        chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_key_champion.glb' },
    actor_preset_key_tavern:         { id: 'actor_preset_key_tavern',         label: 'Preset: Key Tavern Keep',                               category: 'MAIN_KEY_ACTOR',        chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_key_tavern.glb' },
    actor_preset_key_specialist:     { id: 'actor_preset_key_specialist',     label: 'Preset: Key Specialist / Envoy',                        category: 'MAIN_KEY_ACTOR',        chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_key_specialist.glb' },
    actor_preset_villager_citizen:   { id: 'actor_preset_villager_citizen',   label: 'Preset: Vanilla Villager (Citizen)',                    category: 'VILLAGER',              chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_villager_citizen.glb' },
    actor_preset_villager_farmer:    { id: 'actor_preset_villager_farmer',    label: 'Preset: Vanilla Villager (Farmer / Porter)',            category: 'VILLAGER',              chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_villager_farmer.glb' },
    actor_preset_villager_guard:     { id: 'actor_preset_villager_guard',     label: 'Preset: Town Watch / Gate Guard',                       category: 'VILLAGER',              chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_villager_guard.glb' },
    actor_preset_merchant:           { id: 'actor_preset_merchant',           label: 'Preset: Merchant / Quartermaster',                      category: 'MERCHANT_QUEST_CAREER', chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_merchant.glb' },
    actor_preset_quest_giver:        { id: 'actor_preset_quest_giver',        label: 'Preset: Quest Giver / Guild Liaison',                   category: 'MERCHANT_QUEST_CAREER', chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_quest_giver.glb' },
    actor_preset_career_path:        { id: 'actor_preset_career_path',        label: 'Preset: Career Path Master / Instructor',               category: 'MERCHANT_QUEST_CAREER', chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_career_path.glb' },
    actor_preset_tame_stag:          { id: 'actor_preset_tame_stag',          label: 'Preset: Passive Forest Stag',                           category: 'TAME_PASSIVE_ANIMAL',   chassis: 'QUADRUPED', defaultScale: 1.0, path: './assets/actor_preset_tame_stag.glb' },
    actor_preset_tame_hound:         { id: 'actor_preset_tame_hound',         label: 'Preset: Tame Camp Hound',                               category: 'TAME_PASSIVE_ANIMAL',   chassis: 'QUADRUPED', defaultScale: 1.0, path: './assets/actor_preset_tame_hound.glb' },
    actor_preset_predator_wolf:      { id: 'actor_preset_predator_wolf',      label: 'Preset: Hostile Dire Wolf',                             category: 'HOSTILE_PREDATOR',      chassis: 'QUADRUPED', defaultScale: 1.0, path: './assets/actor_preset_predator_wolf.glb' },
    actor_preset_predator_stalker:   { id: 'actor_preset_predator_stalker',   label: 'Preset: Hostile Winged Ash Stalker',                    category: 'HOSTILE_PREDATOR',      chassis: 'QUADRUPED', defaultScale: 1.0, path: './assets/actor_preset_predator_stalker.glb' },
    actor_preset_bandit_brigand:     { id: 'actor_preset_bandit_brigand',     label: 'Preset: Hostile Brigand (1H)',                          category: 'HOSTILE_BANDIT',        chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_bandit_brigand.glb' },
    actor_preset_bandit_raider:      { id: 'actor_preset_bandit_raider',      label: 'Preset: Hostile Bandit Raider (2H)',                    category: 'HOSTILE_BANDIT',        chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_bandit_raider.glb' },
    actor_preset_monster_wendigo:    { id: 'actor_preset_monster_wendigo',    label: 'Preset: Feral Wendigo',                                 category: 'MONSTER',               chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_monster_wendigo.glb' },
    actor_preset_monster_huntsman:   { id: 'actor_preset_monster_huntsman',   label: 'Preset: The Bound Huntsman',                            category: 'MONSTER',               chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_monster_huntsman.glb' },
    actor_preset_barbarian_starter:  { id: 'actor_preset_barbarian_starter',  label: 'Preset: Tribal Barbarian Starter (Loincloth)',          category: 'MAIN_KEY_ACTOR',        chassis: 'HUMANOID',  defaultScale: 1.0, path: './assets/actor_preset_barbarian_starter.glb' }
});

export const CAPITAL_BUILDING_MANIFEST = Object.freeze({
    cap_castle_citadel: {
        id: 'cap_castle_citadel',
        label: 'Ring 1: Royal Citadel Castle (Castle)',
        quarter: 'Castle',
        ringNumber: 1,
        category: 'CAPITAL_BUILDING',
        chassis: 'STRUCTURE',
        placeholderShape: 'castle_keep',
        accentColor: 0x6d28d9,
        baseColor: 0x475569,
        rawSize: [1.833, 1.849, 1.901],
        targetSize: [211.2, 212.6, 211.2],
        defaultScale: 1.0,
        localPath: './assets-local/models/Capital city 1 building models/Castle/Capital castle.glb',
        path: './assets/capital/Capital castle.glb'
    },
    cap_noble_house: {
        id: 'cap_noble_house',
        label: 'Ring 2: Capital Noble House (Noble Quarter)',
        quarter: 'Noble Quater',
        ringNumber: 2,
        category: 'CAPITAL_BUILDING',
        chassis: 'STRUCTURE',
        placeholderShape: 'noble_manor',
        accentColor: 0xb45309,
        baseColor: 0x64748b,
        rawSize: [1.341, 1.902, 1.435],
        targetSize: [15.4, 21.9, 16.5],
        defaultScale: 1.0,
        localPath: './assets-local/models/Capital city 1 building models/Noble Quater/Capital Noble house.glb',
        path: './assets/capital/Capital Noble house.glb'
    },
    cap_guild_hall: {
        id: 'cap_guild_hall',
        label: "Ring 2: Adventurers' Guild Hall (Capital square)",
        quarter: 'Noble Quater',
        ringNumber: 2,
        category: 'CAPITAL_BUILDING',
        chassis: 'STRUCTURE',
        placeholderShape: 'gabled_hall',
        accentColor: 0x991b1b,
        baseColor: 0x57534e,
        rawSize: [1.47, 1.9, 1.9],
        targetSize: [10.1, 13.0, 13.0],
        defaultScale: 1.0,
        localPath: './assets-local/models/capital/cap_guild_hall.glb',
        path: './assets/capital/cap_guild_hall.glb'
    },
    cap_merchant_tavern: {
        id: 'cap_merchant_tavern',
        label: 'Ring 3/4: Neighborhood Tavern & Inn (Merchant & Residential)',
        quarter: 'Merchant quarter',
        ringNumber: 3,
        category: 'CAPITAL_BUILDING',
        chassis: 'STRUCTURE',
        placeholderShape: 'tavern_inn',
        accentColor: 0xca8a04,
        baseColor: 0x78624d,
        rawSize: [1.861, 1.903, 1.167],
        targetSize: [12.3, 12.6, 7.7],
        defaultScale: 1.0,
        localPath: './assets-local/models/Capital city 1 building models/Merchant quarter/Meshy_AI_Neighborhood_Tavern_and_Inn_20261223_image-to-3d-texture.glb',
        altLocalPaths: [
            './assets-local/models/Capital city 1 building models/Residental Quarter/Meshy_AI_Neighborhood_Tavern_and_Inn_20261223_image-to-3d-texture.glb'
        ],
        path: './assets/capital/Meshy_AI_Neighborhood_Tavern_and_Inn_20261223_image-to-3d-texture.glb'
    },
    cap_merchant_stall: {
        id: 'cap_merchant_stall',
        label: 'Ring 3: Medieval Merchant Stall (Merchant Quarter)',
        quarter: 'Merchant quarter',
        ringNumber: 3,
        category: 'CAPITAL_BUILDING',
        chassis: 'STRUCTURE',
        placeholderShape: 'merchant_stall',
        accentColor: 0xd97706,
        baseColor: 0x92400e,
        rawSize: [1.714, 1.902, 1.409],
        targetSize: [3.6, 4.0, 3.0],
        defaultScale: 1.0,
        localPath: './assets-local/models/Capital city 1 building models/Merchant quarter/_Medieval_Merchant_Stall.glb',
        path: './assets/capital/_Medieval_Merchant_Stall.glb'
    },
    cap_residential_house: {
        id: 'cap_residential_house',
        label: 'Ring 4: Medieval Village House (Residential Quarter)',
        quarter: 'Residental Quarter',
        ringNumber: 4,
        category: 'CAPITAL_BUILDING',
        chassis: 'STRUCTURE',
        placeholderShape: 'village_cottage',
        accentColor: 0x15803d,
        baseColor: 0x7c6f64,
        rawSize: [1.600, 1.903, 1.206],
        targetSize: [10.1, 12.0, 7.6],
        defaultScale: 1.0,
        localPath: './assets-local/models/Capital city 1 building models/Residental Quarter/Capital Medieval_Village_House.glb',
        path: './assets/capital/Capital Medieval_Village_House.glb'
    },
    cap_industry_forge: {
        id: 'cap_industry_forge',
        label: 'Ring 5: Medieval Blacksmith Forge (Industry Quarter)',
        quarter: 'Industry Quarter',
        ringNumber: 5,
        category: 'CAPITAL_BUILDING',
        chassis: 'STRUCTURE',
        placeholderShape: 'forge_chimney',
        accentColor: 0xc2410c,
        baseColor: 0x57534e,
        rawSize: [1.868, 1.772, 1.341],
        targetSize: [9.0, 8.5, 6.4],
        defaultScale: 1.0,
        localPath: './assets-local/models/Capital city 1 building models/Industry Quarter/Capital_Medieval_Blacksmith_Forge.glb',
        path: './assets/capital/Capital_Medieval_Blacksmith_Forge.glb'
    },
    cap_industry_warehouse: {
        id: 'cap_industry_warehouse',
        label: 'Ring 5: Medieval Industrial Warehouse (Industry Quarter)',
        quarter: 'Industry Quarter',
        ringNumber: 5,
        category: 'CAPITAL_BUILDING',
        chassis: 'STRUCTURE',
        placeholderShape: 'warehouse_gabled',
        accentColor: 0xea580c,
        baseColor: 0x6b5b4b,
        rawSize: [1.918, 1.718, 1.480],
        targetSize: [12.5, 11.2, 9.6],
        defaultScale: 1.0,
        localPath: './assets-local/models/Capital city 1 building models/Industry Quarter/Capital_Medieval_Industrial_Warehouse.glb',
        path: './assets/capital/Capital_Medieval_Industrial_Warehouse.glb'
    },
    cap_guard_armory: {
        id: 'cap_guard_armory',
        label: 'Ring 6: City Guard Armory (Guard Quarter)',
        quarter: 'Guard Quarter',
        ringNumber: 6,
        category: 'CAPITAL_BUILDING',
        chassis: 'STRUCTURE',
        placeholderShape: 'gabled_hall',
        accentColor: 0x991b1b,
        baseColor: 0x525866,
        rawSize: [1.903, 1.552, 0.992],
        targetSize: [14.8, 12.1, 7.7],
        defaultScale: 1.0,
        localPath: './assets-local/models/Capital city 1 building models/Guard Quarter/Capital_City_Guard_Armory.glb',
        path: './assets/capital/Capital_City_Guard_Armory.glb'
    },
    cap_guard_barracks: {
        id: 'cap_guard_barracks',
        label: 'Ring 6: City Guard Barracks (Guard Quarter)',
        quarter: 'Guard Quarter',
        ringNumber: 6,
        category: 'CAPITAL_BUILDING',
        chassis: 'STRUCTURE',
        placeholderShape: 'long_barracks',
        accentColor: 0xb91c1c,
        baseColor: 0x5b6270,
        rawSize: [1.902, 1.359, 0.914],
        targetSize: [14.8, 10.6, 7.1],
        defaultScale: 1.0,
        localPath: './assets-local/models/Capital city 1 building models/Guard Quarter/Capital_City_Guard_Barracks.glb',
        path: './assets/capital/Capital_City_Guard_Barracks.glb'
    },
    cap_defensive_gatehouse: {
        id: 'cap_defensive_gatehouse',
        label: 'Ring 7: Fortified Gatehouse (Defensive Wall)',
        quarter: 'Defensive wall',
        ringNumber: 7,
        category: 'CAPITAL_BUILDING',
        chassis: 'STRUCTURE',
        placeholderShape: 'gatehouse_twin_tower',
        accentColor: 0x38bdf8,
        baseColor: 0x475569,
        rawSize: [1.904, 1.717, 1.304],
        targetSize: [22.8, 20.6, 15.6],
        defaultScale: 1.0,
        localPath: './assets-local/models/Capital city 1 building models/Defensive wall/Capital_Fortified_Gatehouse_.glb',
        path: './assets/capital/Capital_Fortified_Gatehouse_.glb'
    }
});

const _memoryOverrides = new Map();
const _rootImageCache = new Map();
const _rootImagePending = new Map();
const _rootTextureStatus = new Map();

function _openAssetDb() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
        try {
            const req = indexedDB.open(ASSET_DB_NAME, 1);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(ASSET_DB_STORE)) {
                    db.createObjectStore(ASSET_DB_STORE, { keyPath: 'slotId' });
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
        } catch (_e) { resolve(null); }
    });
}


export const AssetRegistry = {
    ASSET_MANIFEST,
    AAA_ENV_MANIFEST,
    ACTOR_CATEGORY_FRAME_MANIFEST,
    CAPITAL_BUILDING_MANIFEST,
    SKY_TEXTURE_MANIFEST,
    ROOT_TEXTURE_SHEETS,
    BLOODLINE_TINTS,
    LOCAL_ASSET_ROOT,

    resolveRootTextureUrls(filename) {
        if (!filename) return [];
        const enc = String(filename).split('/').map(s => encodeURIComponent(s)).join('/');
        const pName = (typeof window !== 'undefined' && window.location && window.location.pathname) ? window.location.pathname : '';
        if (pName.includes('/monoliths/exports/') || pName.includes('\\monoliths\\exports\\')) {
            return [`../../${enc}`, `./${enc}`];
        }
        return [`./${enc}`, `../../${enc}`];
    },

    loadRootTextureImage(filename, onDone = null) {
        if (!filename || typeof Image === 'undefined' || typeof window === 'undefined') return false;
        if (_rootImageCache.has(filename)) {
            const cached = _rootImageCache.get(filename);
            if (cached) onDone?.({ ok: true, image: cached, name: filename });
            else onDone?.({ ok: false, name: filename });
            return Boolean(cached);
        }
        if (_rootImagePending.has(filename)) {
            if (onDone) _rootImagePending.get(filename).push(onDone);
            return true;
        }
        // packed into the built game, so it also loads when opened straight from disk
        const packed = window.DFE_EMBEDDED_TEXTURES?.[filename];
        if (packed) {
            const image = new Image();
            const waiting = onDone ? [onDone] : [];
            _rootImagePending.set(filename, waiting);
            const settle = (ok) => {
                _rootImageCache.set(filename, ok ? image : null);
                _rootTextureStatus.set(filename, ok ? 'LOADED' : 'ERROR');
                _rootImagePending.delete(filename);
                for (const cb of waiting) cb({ ok, image: ok ? image : null, name: filename });
            };
            image.onload = () => settle(true);
            image.onerror = () => settle(false);
            image.src = packed;
            return true;
        }
        const proto = window.location?.protocol || '';
        if (proto && !/^https?:$/i.test(proto)) {
            _rootImageCache.set(filename, null);
            _rootTextureStatus.set(filename, 'FILE_BLOCKED');
            onDone?.({ ok: false, name: filename, reason: 'file_protocol' });
            return false;
        }
        _rootTextureStatus.set(filename, 'LOADING');
        const callbacks = onDone ? [onDone] : [];
        _rootImagePending.set(filename, callbacks);
        const urls = this.resolveRootTextureUrls(filename);
        let idx = 0;
        const finish = (ok, img = null) => {
            _rootImageCache.set(filename, ok ? img : null);
            _rootTextureStatus.set(filename, ok ? 'LOADED' : 'ERROR');
            const cbs = _rootImagePending.get(filename) || [];
            _rootImagePending.delete(filename);
            for (const cb of cbs) cb({ ok, image: img, name: filename });
        };
        const tryNext = () => {
            if (idx >= urls.length) { finish(false, null); return; }
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => finish(true, img);
            img.onerror = () => { idx++; tryNext(); };
            img.src = urls[idx];
        };
        tryNext();
        return true;
    },

    sliceAtlasTileTexture(THREE, img, opts = {}) {
        if (!THREE || !img || typeof document === 'undefined' || !THREE.CanvasTexture) return null;
        const imgW = img.naturalWidth || img.width || 1024;
        const imgH = img.naturalHeight || img.height || 1024;
        const tileSize = opts.tileSize || (opts.mosaic ? 512 : 256);
        const outW = opts.outWidth || tileSize;
        const outH = opts.outHeight || tileSize;
        const c = document.createElement('canvas');
        c.width = outW; c.height = outH;
        const ctx = c.getContext?.('2d');
        if (!ctx || typeof ctx.drawImage !== 'function') return null;
        try {
            if (Array.isArray(opts.crop) && opts.crop.length >= 4) {
                const sx = Math.max(0, Math.floor(opts.crop[0] * imgW));
                const sy = Math.max(0, Math.floor(opts.crop[1] * imgH));
                const sw = Math.max(4, Math.min(imgW - sx, Math.floor(opts.crop[2] * imgW)));
                const sh = Math.max(4, Math.min(imgH - sy, Math.floor(opts.crop[3] * imgH)));
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
            } else {
                const cols = opts.cols || 4, rows = opts.rows || 4;
                const sw = Math.floor(imgW / cols);
                const sh = Math.floor(imgH / rows);
                if (sw < 8 || sh < 8) return null;
                const pad = opts.pad ?? 4;
                if (Array.isArray(opts.mosaic) && opts.mosaic.length >= 4) {
                    const half = tileSize * 0.5;
                    for (let k = 0; k < 4; k++) {
                        const [mc, mr] = opts.mosaic[k];
                        const dx = (k % 2) * half, dy = Math.floor(k / 2) * half;
                        ctx.drawImage(img, mc * sw + pad, mr * sh + pad, sw - pad * 2, sh - pad * 2, dx, dy, half, half);
                    }
                } else {
                    const col = opts.col ?? 0, row = opts.row ?? 0;
                    ctx.drawImage(img, col * sw + pad, row * sh + pad, sw - pad * 2, sh - pad * 2, 0, 0, outW, outH);
                }
            }
        } catch (_e) { return null; }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
        tex.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
        const rep = opts.repeat ?? 1;
        tex.repeat.set(opts.repeatX ?? rep, opts.repeatY ?? rep);
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = 8;
        if (opts.flipY === false) tex.flipY = false;
        if (opts.srgb !== false && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        return tex;
    },

    loadBarbarianTextureSlices(THREE, onReady = null) {
        if (!THREE) return null;
        if (this._barbarianSlicesCache) {
            onReady?.(this._barbarianSlicesCache);
            return this._barbarianSlicesCache;
        }
        this.loadRootTextureImage(ROOT_TEXTURE_SHEETS.TRIBAL_BARBARIAN_ATLAS, (r) => {
            if (!r?.ok || !r.image) return;
            const img = r.image;
            const slices = {
                skinMap:       this.sliceAtlasTileTexture(THREE, img, { crop: [0.735, 0.445, 0.080, 0.032], tileSize: 256, repeat: 1, srgb: true }),
                torsoFrontMap: this.sliceAtlasTileTexture(THREE, img, { crop: [0.727, 0.578, 0.056, 0.165], outWidth: 256, outHeight: 384, clamp: true, srgb: true }),
                torsoBackMap:  this.sliceAtlasTileTexture(THREE, img, { crop: [0.788, 0.578, 0.056, 0.165], outWidth: 256, outHeight: 384, clamp: true, srgb: true }),
                faceMap:       this.sliceAtlasTileTexture(THREE, img, { crop: [0.865, 0.578, 0.072, 0.088], tileSize: 256, clamp: true, srgb: true }),
                hairMap:       this.sliceAtlasTileTexture(THREE, img, { crop: [0.938, 0.578, 0.048, 0.105], tileSize: 256, repeat: 1, srgb: true }),
                peltMap:       this.sliceAtlasTileTexture(THREE, img, { crop: [0.688, 0.285, 0.275, 0.062], outWidth: 512, outHeight: 256, repeatX: 1, repeatY: 1, srgb: true }),
                strapMap:      this.sliceAtlasTileTexture(THREE, img, { crop: [0.688, 0.088, 0.275, 0.038], outWidth: 512, outHeight: 128, repeatX: 2, repeatY: 1, srgb: true }),
                stitchMap:     this.sliceAtlasTileTexture(THREE, img, { crop: [0.688, 0.180, 0.275, 0.032], outWidth: 512, outHeight: 128, repeatX: 2, repeatY: 1, srgb: true }),
                boneMap:       this.sliceAtlasTileTexture(THREE, img, { crop: [0.688, 0.365, 0.275, 0.045], outWidth: 512, outHeight: 128, clamp: true, srgb: true })
            };
            this._barbarianSlicesCache = slices;
            onReady?.(slices);
        });
        return this._barbarianSlicesCache || null;
    },

    getRootTextureStatus() {
        const entries = Object.entries(ROOT_TEXTURE_SHEETS);
        let loaded = 0, failed = 0, loading = 0, fileBlocked = 0;
        const byKey = {};
        for (const [key, fname] of entries) {
            const st = _rootTextureStatus.get(fname) || (_rootImageCache.has(fname) ? (_rootImageCache.get(fname) ? 'LOADED' : 'ERROR') : 'UNLOADED');
            byKey[key] = { file: fname, status: st };
            if (st === 'LOADED') loaded++;
            else if (st === 'LOADING') loading++;
            else if (st === 'FILE_BLOCKED') fileBlocked++;
            else if (st === 'ERROR') failed++;
        }
        const proto = typeof window !== 'undefined' ? (window.location?.protocol || '') : 'headless';
        return { total: entries.length, loaded, failed, loading, fileBlocked, protocol: proto, isFileProtocol: proto === 'file:', byKey };
    },

    loadStudioCharacterTextures(THREE, onReady = null) {
        if (!THREE) return null;
        if (this._studioCharTexCache) {
            onReady?.(this._studioCharTexCache);
            return this._studioCharTexCache;
        }
        const out = { clothMap: null, leatherMap: null, armorMap: null, woodMap: null, skinMap: null };
        let pending = 3;
        const finishOne = () => {
            pending--;
            if (pending <= 0) {
                this._studioCharTexCache = out;
                onReady?.(out);
            }
        };
        this.loadRootTextureImage(ROOT_TEXTURE_SHEETS.TRIBAL_BARBARIAN_ATLAS, (r) => {
            if (r?.ok && r.image) {
                out.skinMap = this.sliceAtlasTileTexture(THREE, r.image, { crop: [0.735, 0.445, 0.080, 0.032], tileSize: 256, repeat: 1, srgb: true });
                out.leatherMap = this.sliceAtlasTileTexture(THREE, r.image, { crop: [0.688, 0.088, 0.275, 0.038], outWidth: 256, outHeight: 128, repeatX: 2, repeatY: 1, srgb: true });
                out.clothMap = this.sliceAtlasTileTexture(THREE, r.image, { crop: [0.688, 0.180, 0.275, 0.032], outWidth: 256, outHeight: 128, repeatX: 2, repeatY: 2, srgb: true });
            }
            finishOne();
        });
        this.loadRootTextureImage(ROOT_TEXTURE_SHEETS.VIADUCT_ASHLAR_ATLAS, (r) => {
            if (r?.ok && r.image) {
                out.armorMap = this.sliceAtlasTileTexture(THREE, r.image, { cols: 2, rows: 2, col: 0, row: 0, tileSize: 256, repeat: 2, srgb: true });
            }
            finishOne();
        });
        this.loadRootTextureImage(ROOT_TEXTURE_SHEETS.WATCHPOST_TIMBER_ATLAS, (r) => {
            if (r?.ok && r.image) {
                out.woodMap = this.sliceAtlasTileTexture(THREE, r.image, { cols: 2, rows: 2, col: 0, row: 0, tileSize: 256, repeat: 2, srgb: true });
            }
            finishOne();
        });
        return null;
    },

    loadBuildingTrimTexture(THREE, sheetKey, onReady = null) {
        if (!THREE || !sheetKey) return null;
        this._trimTexCache = this._trimTexCache || new Map();
        if (this._trimTexCache.has(sheetKey)) {
            const cached = this._trimTexCache.get(sheetKey);
            onReady?.(cached);
            return cached;
        }
        const fname = ROOT_TEXTURE_SHEETS[sheetKey];
        if (!fname) return null;
        this.loadRootTextureImage(fname, (r) => {
            if (!r?.ok || !r.image) return;
            const imgW = r.image.naturalWidth || r.image.width || 1024;
            const imgH = r.image.naturalHeight || r.image.height || 1024;
            let tex = null;
            if (sheetKey === 'VILLAGE_WALL_4X4') {
                // Use strictly the dressed ashlar stone masonry row (row 3) so timber/plaster rows never bleed onto stone walls
                tex = this.sliceAtlasTileTexture(THREE, r.image, {
                    cols: 4, rows: 4, mosaic: [[0, 3], [1, 3], [2, 3], [3, 3]], tileSize: 512, repeat: 1, srgb: true
                });
            } else {
                const cols = imgW > imgH * 1.3 ? 4 : 2;
                const rows = imgW > imgH * 1.3 ? 2 : 2;
                tex = this.sliceAtlasTileTexture(THREE, r.image, {
                    crop: [0.02, 0.02, 0.96, 0.96],
                    outWidth: Math.min(1024, imgW),
                    outHeight: Math.min(1024, imgH),
                    repeat: 1,
                    srgb: true
                }) || this.sliceAtlasTileTexture(THREE, r.image, { cols, rows, col: 0, row: 0, tileSize: 512, repeat: 1, srgb: true });
            }
            if (tex) {
                this._trimTexCache.set(sheetKey, tex);
                onReady?.(tex);
            }
        });
        return null;
    },

    _sliceWraithShaderElement(THREE, img, rIdx) {
        if (!THREE || !img || typeof document === 'undefined' || !THREE.CanvasTexture) return null;
        const shRowY = [0.025, 0.255, 0.495, 0.735], shRowH = [0.220, 0.230, 0.230, 0.235];
        const iw = img.naturalWidth || img.width || 1536, ih = img.naturalHeight || img.height || 864;
        const sy = Math.floor(shRowY[rIdx] * ih), sh = Math.floor(shRowH[rIdx] * ih);
        const makeTex = (canvas, wrapU, wrapV) => {
            const t = new THREE.CanvasTexture(canvas);
            t.wrapS = wrapU ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
            t.wrapT = wrapV ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
            t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4;
            if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
            t.needsUpdate = true;
            return t;
        };
        const wc = document.createElement('canvas'); wc.width = 1024; wc.height = 256;
        const wctx = wc.getContext?.('2d');
        if (!wctx) return null;
        wctx.drawImage(img, Math.floor(0.012 * iw), sy, Math.floor(0.252 * iw), sh, 0, 0, 320, 256);
        wctx.globalAlpha = 0.92; wctx.drawImage(img, Math.floor(0.270 * iw), sy, Math.floor(0.280 * iw), sh, 260, 0, 460, 256);
        wctx.globalAlpha = 0.88; wctx.drawImage(img, Math.floor(0.555 * iw), sy, Math.floor(0.250 * iw), sh, 660, 0, 364, 256);
        wctx.globalAlpha = 1.0;
        try {
            const id = wctx.getImageData(0, 0, 1024, 256), d = id.data;
            for (let y = 0; y < 256; y++) {
                const eY = Math.max(0, 1 - Math.pow(Math.abs(y / 127.5 - 1), 2.2));
                for (let x = 0; x < 1024; x++) {
                    const i = (y * 1024 + x) * 4, mx = Math.max(d[i], d[i + 1], d[i + 2]);
                    const tFade = x > 860 ? Math.max(0, 1 - (x - 860) / 164) : 1.0;
                    d[i + 3] = Math.min(255, Math.round(Math.max(0, (mx - 10) * 1.45) * eY * tFade));
                }
            }
            wctx.putImageData(id, 0, 0);
        } catch (_e) {}
        const hc = document.createElement('canvas'); hc.width = 512; hc.height = 256;
        const hctx = hc.getContext?.('2d');
        if (hctx) {
            hctx.drawImage(img, Math.floor(0.272 * iw), sy, Math.floor(0.275 * iw), sh, 0, 0, 512, 256);
            try {
                const id = hctx.getImageData(0, 0, 512, 256), d = id.data;
                for (let y = 0; y < 256; y++) {
                    const eY = Math.max(0, 1 - Math.pow(Math.abs(y / 127.5 - 1), 2.2));
                    for (let x = 0; x < 512; x++) {
                        const i = (y * 512 + x) * 4, mx = Math.max(d[i], d[i + 1], d[i + 2]);
                        d[i + 3] = Math.min(255, Math.round(Math.max(0, (mx - 10) * 1.45) * eY));
                    }
                }
                hctx.putImageData(id, 0, 0);
            } catch (_e) {}
        }
        const bc = document.createElement('canvas'); bc.width = 256; bc.height = 256;
        const bctx = bc.getContext?.('2d');
        if (bctx) {
            bctx.drawImage(img, Math.floor(0.808 * iw), sy, Math.floor(0.184 * iw), sh, 0, 0, 256, 256);
            try {
                const id = bctx.getImageData(0, 0, 256, 256), d = id.data;
                for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
                    const i = (y * 256 + x) * 4, rad = Math.hypot(x / 127.5 - 1, y / 127.5 - 1);
                    const mask = rad < 1 ? Math.pow(1 - rad, 0.35) : 0, mx = Math.max(d[i], d[i + 1], d[i + 2]);
                    d[i + 3] = Math.min(255, Math.round(Math.max(0, (mx - 12) * 1.55) * mask));
                }
                bctx.putImageData(id, 0, 0);
            } catch (_e) {}
        }
        return { coneStripTex: makeTex(wc, false, true), helixTex: makeTex(hc, true, true), burstTex: makeTex(bc, false, false) };
    },

    _sliceWraithFlipbookRow(THREE, img, rIdx) {
        if (!THREE || !img || typeof document === 'undefined' || !THREE.CanvasTexture) return [];
        const fbRowY = [0.104, 0.320, 0.536, 0.752], fbColX = [0.098, 0.318, 0.544, 0.770];
        const iw = img.naturalWidth || img.width || 1536, ih = img.naturalHeight || img.height || 864;
        const sy = Math.floor(fbRowY[rIdx] * ih), sh = Math.floor(0.172 * ih), sw = Math.floor(0.206 * iw);
        const frames = [];
        for (let cIdx = 0; cIdx < 4; cIdx++) {
            const fc = document.createElement('canvas'); fc.width = 512; fc.height = 256;
            const fctx = fc.getContext?.('2d');
            if (!fctx) continue;
            fctx.drawImage(img, Math.floor(fbColX[cIdx] * iw), sy, sw, sh, 0, 0, 512, 256);
            try {
                const id = fctx.getImageData(0, 0, 512, 256), d = id.data;
                for (let y = 0; y < 256; y++) {
                    const ny = Math.abs(y / 127.5 - 1);
                    for (let x = 0; x < 512; x++) {
                        const nx = Math.abs(x / 255.5 - 1), i = (y * 512 + x) * 4;
                        const r = d[i], g = d[i + 1], b = d[i + 2];
                        const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
                        const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
                        const ellip = Math.hypot(nx * 0.96, ny * 1.04);
                        const vig = ellip < 1.0 ? Math.min(1, Math.pow(Math.max(0, 1 - ellip), 0.45) * 1.45) : 0;
                        const isWhiteBg = minC > 175 && sat < 0.25;
                        const rawAlpha = isWhiteBg ? 0 : Math.max(0, ((maxC - 18) / 145) + sat * 0.74);
                        d[i + 3] = Math.min(255, Math.round(Math.min(1, rawAlpha) * vig * 255));
                    }
                }
                fctx.putImageData(id, 0, 0);
            } catch (_e) {}
            const t = new THREE.CanvasTexture(fc);
            t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
            t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4;
            if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
            t.needsUpdate = true;
            frames.push(t);
        }
        return frames;
    },

    loadWraithElementalTextures(THREE, onReady = null) {
        if (!THREE) return null;
        if (this._wraithElemTexCache) { onReady?.(this._wraithElemTexCache); return this._wraithElemTexCache; }
        if (typeof document === 'undefined' || !THREE.CanvasTexture) return null;
        const elemKeys = ['leaves', 'smoke_fire', 'lightning', 'ice'];
        const result = {
            leaves: { coneStripTex: null, helixTex: null, burstTex: null, flipbook: [] },
            smoke_fire: { coneStripTex: null, helixTex: null, burstTex: null, flipbook: [] },
            lightning: { coneStripTex: null, helixTex: null, burstTex: null, flipbook: [] },
            ice: { coneStripTex: null, helixTex: null, burstTex: null, flipbook: [] }
        };
        let pending = 2;
        const doneOne = () => {
            pending--;
            if (pending <= 0) { this._wraithElemTexCache = result; onReady?.(result); }
        };
        this.loadRootTextureImage(ROOT_TEXTURE_SHEETS.WRAITH_ELEMENTAL_SHEET, (r) => {
            if (r?.ok && r.image) elemKeys.forEach((k, idx) => { const s = this._sliceWraithShaderElement(THREE, r.image, idx); if (s) Object.assign(result[k], s); });
            doneOne();
        });
        this.loadRootTextureImage(ROOT_TEXTURE_SHEETS.WRAITH_FLIPBOOK_GRID, (r) => {
            if (r?.ok && r.image) elemKeys.forEach((k, idx) => { result[k].flipbook = this._sliceWraithFlipbookRow(THREE, r.image, idx); });
            doneOne();
        });
        return result;
    },

    applyTriplanarTextureToMaterial(THREE, mat, tex, opts = {}) {
        if (!THREE || !mat || !tex) return false;
        const uTri = mat.userData || (mat.userData = {});
        if (!uTri._triUniforms) {
            uTri._triUniforms = {
                uTriMap: { value: tex },
                uTriScale: { value: opts.scale ?? 0.38 },
                uTriMix: { value: opts.mix ?? 0.85 },
                uUVScale: { value: opts.uvScale ? new THREE.Vector2(opts.uvScale[0] ?? 1, opts.uvScale[1] ?? 1) : new THREE.Vector2(1, 1) },
                uUVOffset: { value: opts.uvOffset ? new THREE.Vector2(opts.uvOffset[0] ?? 0, opts.uvOffset[1] ?? 0) : new THREE.Vector2(0, 0) }
            };
            const prevCompile = mat.onBeforeCompile;
            mat.onBeforeCompile = (shader, renderer) => {
                if (typeof prevCompile === 'function') prevCompile(shader, renderer);
                shader.uniforms.uTriMap = uTri._triUniforms.uTriMap;
                shader.uniforms.uTriScale = uTri._triUniforms.uTriScale;
                shader.uniforms.uTriMix = uTri._triUniforms.uTriMix;
                shader.uniforms.uUVScale = uTri._triUniforms.uUVScale;
                shader.uniforms.uUVOffset = uTri._triUniforms.uUVOffset;
                shader.vertexShader = shader.vertexShader
                    .replace('#include <common>', '#include <common>\nvarying vec3 vTriPos;\nvarying vec3 vTriNorm;')
                    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTriPos = position;\nvTriNorm = normal;');
                shader.fragmentShader = shader.fragmentShader
                    .replace('#include <common>', '#include <common>\nuniform sampler2D uTriMap;\nuniform float uTriScale;\nuniform float uTriMix;\nuniform vec2 uUVScale;\nuniform vec2 uUVOffset;\nvarying vec3 vTriPos;\nvarying vec3 vTriNorm;')
                    .replace('#include <map_fragment>', '#include <map_fragment>\n{\n  vec3 an = abs(normalize(vTriNorm));\n  vec2 tuv = (an.y > an.x && an.y > an.z) ? vTriPos.xz : ((an.x > an.z) ? vTriPos.zy : vTriPos.xy);\n  vec2 stuv = tuv * uTriScale * uUVScale + uUVOffset;\n  vec3 tCol = texture2D(uTriMap, stuv).rgb;\n  float tLuma = dot(tCol, vec3(0.299, 0.587, 0.114));\n  vec3 modulated = diffuseColor.rgb * (0.55 + tLuma * 0.95);\n  vec3 tintedTex = mix(tCol, modulated, 0.58);\n  diffuseColor.rgb = mix(diffuseColor.rgb, tintedTex, uTriMix);\n}');
            };
            mat.customProgramCacheKey = () => 'df_triplanar_v2';
            mat.needsUpdate = true;
        } else {
            uTri._triUniforms.uTriMap.value = tex;
            if (opts.scale !== undefined) uTri._triUniforms.uTriScale.value = opts.scale;
            if (opts.mix !== undefined) uTri._triUniforms.uTriMix.value = opts.mix;
        }
        return true;
    },


    getLocalAssetCandidates(slotId) {
        const slot = ASSET_MANIFEST[slotId] || AAA_ENV_MANIFEST[slotId] || ACTOR_CATEGORY_FRAME_MANIFEST[slotId] || CAPITAL_BUILDING_MANIFEST[slotId] || SKY_TEXTURE_MANIFEST[slotId] || null;
        const isEnv = Boolean(AAA_ENV_MANIFEST[slotId]);
        const list = [];
        if (slot?.localPath) list.push(slot.localPath);
        if (Array.isArray(slot?.altLocalPaths)) list.push(...slot.altLocalPaths);
        if (isEnv) {
            list.push(`${LOCAL_ASSET_ROOT}/env/${slotId}.glb`);
            list.push(`${LOCAL_ASSET_ROOT}/env/${slotId}.gltf`);
        } else {
            list.push(`${LOCAL_ASSET_ROOT}/models/${slotId}.glb`);
            list.push(`${LOCAL_ASSET_ROOT}/models/${slotId}.gltf`);
        }
        list.push(`${LOCAL_ASSET_ROOT}/${slotId}.glb`);
        list.push(`${LOCAL_ASSET_ROOT}/raw/${slotId}.glb`);
        return Array.from(new Set(list));
    },

    async saveGlbOverride(slotId, buffer, meta = {}) {
        const slot = ASSET_MANIFEST[slotId] || AAA_ENV_MANIFEST[slotId] || ACTOR_CATEGORY_FRAME_MANIFEST[slotId] || CAPITAL_BUILDING_MANIFEST[slotId] || { id: slotId, label: slotId, chassis: meta.chassis || 'PROP', defaultScale: 1.0 };
        const correctorMeta = meta.modelModeCorrector && typeof meta.modelModeCorrector === 'object'
            ? { ...meta.modelModeCorrector }
            : {
                status: 'PENDING_CORRECTION',
                sourceMode: 'RAW_UPLOAD',
                orientationDeg: Number(meta.rotationYDeg || 0),
                scaleFactor: Number(meta.scale || slot.defaultScale || 1.0),
                heightOffset: 0,
                forwardAxis: '+Z',
                upAxis: '+Y',
                groundSnap: true,
                correctorVersion: '1.0',
                updatedAt: Date.now()
            };
        const record = {
            slotId,
            buffer,
            rotationYDeg: Number(meta.rotationYDeg || 0),
            scale: Number(meta.scale || slot.defaultScale || 1.0),
            bloodline: meta.bloodline || 'PALE_ASH',
            titanStage: Number(meta.titanStage || 1),
            chassis: meta.chassis || slot.chassis || 'PROP',
            actorCategory: meta.actorCategory || slot.category || null,
            actorPreset: meta.actorPreset || null,
            modelModeCorrector: correctorMeta,
            fileName: meta.fileName || `${slotId}.glb`,
            boneMapping: meta.boneMapping || null,
            glbOffsets: meta.glbOffsets || null,
            weaponOffset: meta.weaponOffset || null,
            offhandOffset: meta.offhandOffset || null,
            isQuadruped: Boolean(meta.isQuadruped),
            hasWings: Boolean(meta.hasWings),
            archetype: meta.archetype || null,
            updatedAt: Date.now()
        };
        _memoryOverrides.set(slotId, record);
        const db = await _openAssetDb();
        if (!db) return record;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(ASSET_DB_STORE, 'readwrite');
                tx.objectStore(ASSET_DB_STORE).put(record);
                tx.oncomplete = () => resolve(record);
                tx.onerror = () => resolve(record);
            } catch (_e) { resolve(record); }
        });
    },

    async loadGlbOverride(slotId) {
        if (_memoryOverrides.has(slotId)) return _memoryOverrides.get(slotId);
        const db = await _openAssetDb();
        if (!db) return null;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(ASSET_DB_STORE, 'readonly');
                const req = tx.objectStore(ASSET_DB_STORE).get(slotId);
                req.onsuccess = () => {
                    if (req.result) _memoryOverrides.set(slotId, req.result);
                    resolve(req.result || null);
                };
                req.onerror = () => resolve(null);
            } catch (_e) { resolve(null); }
        });
    },

    async deleteGlbOverride(slotId) {
        _memoryOverrides.delete(slotId);
        const db = await _openAssetDb();
        if (!db) return true;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(ASSET_DB_STORE, 'readwrite');
                tx.objectStore(ASSET_DB_STORE).delete(slotId);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (_e) { resolve(false); }
        });
    },

    async listOverrides() {
        const db = await _openAssetDb();
        if (!db) return Array.from(_memoryOverrides.values());
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(ASSET_DB_STORE, 'readonly');
                const req = tx.objectStore(ASSET_DB_STORE).getAll();
                req.onsuccess = () => {
                    const list = req.result || [];
                    list.forEach(r => _memoryOverrides.set(r.slotId, r));
                    resolve(list);
                };
                req.onerror = () => resolve(Array.from(_memoryOverrides.values()));
            } catch (_e) { resolve(Array.from(_memoryOverrides.values())); }
        });
    },

    async resolveAssetSource(slotId, customUrl = '') {
        const slot = ASSET_MANIFEST[slotId] || AAA_ENV_MANIFEST[slotId] || ACTOR_CATEGORY_FRAME_MANIFEST[slotId] || CAPITAL_BUILDING_MANIFEST[slotId] || { id: slotId, label: slotId, chassis: 'PROP', defaultScale: 1.0, path: `./assets/${slotId}.glb` };
        const override = await this.loadGlbOverride(slotId);
        if (override && override.buffer) {
            return { sourceType: 'INDEXED_DB', slot, override, url: null };
        }
        const packed = globalThis.DFE_EMBEDDED_ASSETS?.[slotId];
        if (packed) {
            const buffer = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)).buffer;
            return { sourceType: 'EMBEDDED', slot, override: { buffer }, url: null };
        }
        const localCandidates = this.getLocalAssetCandidates(slotId);
        if (typeof process !== 'undefined' && process.versions?.node && typeof process.getBuiltinModule === 'function') {
            try {
                const fsMod = process.getBuiltinModule('node:fs');
                const pathMod = process.getBuiltinModule('node:path');
                if (fsMod && pathMod) {
                    for (const rel of localCandidates) {
                        const abs = pathMod.resolve(process.cwd(), rel);
                        if (fsMod.existsSync(abs)) {
                            return { sourceType: 'LOCAL_FILESYSTEM', slot, override: null, url: rel, localPath: abs };
                        }
                    }
                }
            } catch (_e) {}
        }
        const candidateUrls = [
            ...(customUrl ? [customUrl] : []),
            ...(slot.url ? [slot.url] : []),
            ...localCandidates,
            ...(slot.path ? [slot.path] : [])
        ];
        if (typeof fetch === 'function' && typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.protocol) && !window.DFE_NO_ASSET_PROBE) {
            const pName = window.location.pathname || '';
            const prefix = (pName.includes('/monoliths/exports/') || pName.includes('\\monoliths\\exports\\')) ? '../../' : './';
            for (const candidateUrl of candidateUrls) {
                const relClean = candidateUrl.startsWith('./') ? `${prefix}${candidateUrl.slice(2)}` : candidateUrl;
                const tryUrls = Array.from(new Set([encodeURI(relClean), candidateUrl, encodeURI(candidateUrl)]));
                for (const u of tryUrls) {
                    try {
                        const head = await fetch(u, { method: 'HEAD' });
                        if (head.ok) {
                            const isLocal = candidateUrl.startsWith(LOCAL_ASSET_ROOT);
                            return { sourceType: isLocal ? 'LOCAL_ASSET_CACHE' : 'URL_OR_LOCAL', slot, override: null, url: u };
                        }
                    } catch (_e) {}
                }
            }
        }
        return { sourceType: 'PROCEDURAL_FALLBACK', slot, override: null, url: null };
    },

    async resolveActorFrameOverride(presetSlotId, categorySlotId = null) {
        if (presetSlotId) {
            const p = await this.loadGlbOverride(presetSlotId);
            if (p && p.buffer) return { sourceType: 'INDEXED_DB_PRESET', slotId: presetSlotId, override: p };
        }
        if (categorySlotId) {
            const c = await this.loadGlbOverride(categorySlotId);
            if (c && c.buffer) return { sourceType: 'INDEXED_DB_CATEGORY', slotId: categorySlotId, override: c };
        }
        return { sourceType: 'DEFAULT_PRESET', slotId: presetSlotId || categorySlotId, override: null };
    }
};

export default AssetRegistry;
