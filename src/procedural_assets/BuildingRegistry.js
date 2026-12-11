import * as THREE from 'three';
import { PALETTE, PrimitiveFactory } from './PrimitiveFactory.js';
import { GeometryCollector } from './GeometryComposer.js';
import {
    AddCornerQuoins,
    AddGableRoof,
    AddTimberJoineryWall,
    AddStoneChimney,
    BuildWaterwheelRotor,
    BuildWindmillSailCross,
    BuildDoubleBellows
} from './MicroDetails.js';
import {
    buildWatermill,
    buildBlacksmith,
    buildWindmill,
    buildSawmill
} from './recipes/batch1_water_forge_wind_lumber.js';
import {
    buildBrewery,
    buildTannery,
    buildStoneMason,
    buildBakery
} from './recipes/batch2_brew_tannery_mason_bakery.js';
import {
    buildWeaver,
    buildAlchemist,
    buildCooperage,
    buildFishery
} from './recipes/batch3_weaver_alchemist_cooper_fishery.js';
import {
    buildPaladinKnight,
    buildHeaterShield,
    buildPaladinSword,
    buildIronbarkBundle,
    buildSiphonVineFlask,
    buildSlagWeevilLantern,
    buildPaleCapReliquary,
    buildVillagerArchetype,
    buildCaravanGuardArchetype,
    buildEnemyArchetype
} from './recipes/batch4_characters_items.js';
import {
    buildRuinedBasilicaSpire,
    buildDefiledStainedGlassArchway,
    buildMonolithicFlyingButtress,
    buildStoneOssuaryVault,
    buildDomedMausoleumTomb,
    buildBarbicanGatehouse,
    buildSpikedCurtainWall,
    buildGarrisonWatchtower,
    buildIronDrawbridgeRampart,
    buildBattlementCornerBastion
} from './recipes/batch5_sacred_fortifications.js';
import {
    buildTimberApothecary,
    buildBlacksmithForgeSmelter,
    buildPlagueInfirmary,
    buildSunkenTownhouseFacade,
    buildWeatheredStoneWatermill,
    buildWallNicheBurialArch,
    buildVaultedCryptCorner,
    buildStatueCryptPillar,
    buildSpiralStoneStaircase,
    buildSarcophagusChamberAlcove
} from './recipes/batch6_town_catacombs.js';
import {
    buildIronCellDoorFrame,
    buildDampWallWithShackles,
    buildSubterraneanGuardAlcove,
    buildDrainageGrateFloorTile,
    buildRaisedInterrogationPlatform,
    buildVaultedBrickDrainTunnel,
    buildRustedPipeManifold,
    buildAqueductPillarArch,
    buildSluiceGateControlFrame,
    buildSlimeInspectionWalkway
} from './recipes/batch7_dungeon_sewer.js';
import {
    buildGnarledDeadOak,
    buildWeepingWillowLichen,
    buildTwistedBrambleThicket,
    buildHollowBurntStumpCluster,
    buildBioluminescentMushrooms,
    buildRazorEdgedSlateSpire,
    buildMossyBoulderCluster,
    buildOverhangingCliffFacade,
    buildFracturedCaveArch,
    buildCrumblingLedgeShelf,
    buildMuddyCartTrackSegment,
    buildCrackedFlagstonePaving,
    buildBrokenCobblestoneJunction,
    buildSludgePuddleOverlay,
    buildBlackenedAshSoilPatch
} from './recipes/batch8_foliage_geology_roads.js';
import {
    buildSpikedKneelingBench,
    buildBlindfoldedSaintEffigy,
    buildPenitentialPillar,
    buildRunicObsidianAltar,
    buildCharcoalSacrificePit,
    buildSkullFusedPillarColumn,
    buildBoneVaultingArchway,
    buildGargoyleSanguineSpout,
    buildInterlockedJawBalustrade,
    buildRelicWallPanel,
    buildChitinousDoorOvergrowth,
    buildBlackSludgeVeinOverlay,
    buildFleshySporePodCluster,
    buildFloatingObsidianMonolith,
    buildCorruptedTendrilRoot
} from './recipes/batch9_reliquaries_eldritch.js';
import {
    buildRustedIronBoundChest,
    buildOrnateStoneSarcophagus,
    buildRottenWoodenStorageCask,
    buildCarvedBoneUrn,
    buildIronVaultLocker,
    buildFragileClayAmphora,
    buildStackedWineBarrels,
    buildBrittleSkeletalRemains,
    buildRottenCargoCrate,
    buildDryTimberBarricade,
    buildIronBrazier,
    buildHangingCageTorchSconce,
    buildRunicWaypointObelisk,
    buildDrippingCandleCluster,
    buildWeatheredStreetLampPost
} from './recipes/batch10_props_lighting.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/**
 * Master Registry of all 12 Low-Poly Fantasy Industry Buildings
 */
export const BUILDING_DEFINITIONS = Object.freeze([
    { id: 'watermill', index: 1, name: 'WATERMILL & GRAIN MILL', seed: 101, build: buildWatermill },
    { id: 'blacksmith', index: 2, name: 'BLACKSMITH & SMELTER', seed: 202, build: buildBlacksmith },
    { id: 'windmill', index: 3, name: 'WINDMILL', seed: 303, build: buildWindmill },
    { id: 'sawmill', index: 4, name: 'LUMBER MILL & SAWMILL', seed: 404, build: buildSawmill },
    { id: 'brewery', index: 5, name: 'BREWERY & MALT HOUSE', seed: 505, build: buildBrewery },
    { id: 'tannery', index: 6, name: 'TANNERY & LEATHERWORKER', seed: 606, build: buildTannery },
    { id: 'stonemason', index: 7, name: 'STONE MASON & QUARRY SHED', seed: 707, build: buildStoneMason },
    { id: 'bakery', index: 8, name: 'BAKERY & FLOUR STORE', seed: 808, build: buildBakery },
    { id: 'weaver', index: 9, name: 'WEAVER & CLOTHIER', seed: 909, build: buildWeaver },
    { id: 'alchemist', index: 10, name: 'ALCHEMIST & APOTHECARY', seed: 1010, build: buildAlchemist },
    { id: 'cooperage', index: 11, name: 'COOPERAGE & CARTSMITH', seed: 1111, build: buildCooperage },
    { id: 'fishery', index: 12, name: 'FISHERY & SMOKEHOUSE', seed: 1212, build: buildFishery }
]);

export const BuildingRegistry = {
    definitions: BUILDING_DEFINITIONS,

    getDefinition(id) {
        return BUILDING_DEFINITIONS.find((d) => d.id === id) || null;
    },

    buildBuilding(id, seedOverride = null) {
        const def = this.getDefinition(id);
        if (!def) {
            throw new Error(`Unknown industry building id: "${id}"`);
        }
        const group = def.build(seedOverride ?? def.seed);
        group.userData.industryId = def.id;
        group.userData.industryName = def.name;
        return group;
    },

    buildAll() {
        return BUILDING_DEFINITIONS.map((def) => this.buildBuilding(def.id, def.seed));
    },

    buildModularComponents() {
        return _buildModularComponents();
    }
};

export const CHARACTER_ITEM_DEFINITIONS = Object.freeze([
    { id: 'paladin_knight', category: 'character', name: 'STAINED-GLASS PALADIN KNIGHT', seed: 4200, build: buildPaladinKnight },
    { id: 'heater_shield', category: 'shield', name: 'HERALDIC HEATER SHIELD', seed: 4101, build: buildHeaterShield },
    { id: 'paladin_sword', category: 'weapon', name: 'PALADIN BROAD SWORD', seed: 4102, build: buildPaladinSword },
    { id: 'ironbark_bundle', category: 'commodity', name: 'IRONBARK BILLETS', seed: 4301, build: buildIronbarkBundle },
    { id: 'siphon_vine_flask', category: 'commodity', name: 'SIPHON-VINE COLD RESIN', seed: 4302, build: buildSiphonVineFlask },
    { id: 'slag_weevil_lantern', category: 'commodity', name: 'SLAG-WEEVIL FLUID LANTERN', seed: 4303, build: buildSlagWeevilLantern },
    { id: 'pale_cap_reliquary', category: 'commodity', name: 'PALE CAP & BASALT TABLET', seed: 4304, build: buildPaleCapReliquary },
    { id: 'villager_archetype', category: 'character', name: 'LEAN CIVILIAN TOWNSFOLK', seed: 4401, build: buildVillagerArchetype },
    { id: 'caravan_guard_archetype', category: 'character', name: 'CARAVAN & TOWN GUARD', seed: 4402, build: buildCaravanGuardArchetype },
    { id: 'enemy_archetype', category: 'character', name: 'ENTROPY SHADE / WENDIGO', seed: 4403, build: buildEnemyArchetype }
]);

export const WORLD_ARCHITECTURE_DEFINITIONS = Object.freeze([
    { id: 'ruined_basilica_spire', index: 1, category: 'sacred_architecture', workflow: 'IDEAL', name: 'RUINED GOTHIC BASILICA SPIRE', seed: 5001, build: buildRuinedBasilicaSpire },
    { id: 'defiled_stained_glass_archway', index: 2, category: 'sacred_architecture', workflow: 'IDEAL', name: 'DEFILED STAINED-GLASS ARCHWAY', seed: 5002, build: buildDefiledStainedGlassArchway },
    { id: 'monolithic_flying_buttress', index: 3, category: 'sacred_architecture', workflow: 'IDEAL', name: 'MONOLITHIC FLYING BUTTRESS', seed: 5003, build: buildMonolithicFlyingButtress },
    { id: 'stone_ossuary_vault_entrance', index: 4, category: 'sacred_architecture', workflow: 'IDEAL', name: 'STONE OSSUARY VAULT ENTRANCE', seed: 5004, build: buildStoneOssuaryVault },
    { id: 'domed_mausoleum_tomb', index: 5, category: 'sacred_architecture', workflow: 'IDEAL', name: 'DOMED MAUSOLEUM TOMB', seed: 5005, build: buildDomedMausoleumTomb },
    { id: 'barbican_gatehouse', index: 6, category: 'fortification', workflow: 'IDEAL', name: 'BARBICAN GATEHOUSE', seed: 5006, build: buildBarbicanGatehouse },
    { id: 'spiked_curtain_wall', index: 7, category: 'fortification', workflow: 'SETUP', name: 'SPIKED CURTAIN WALL SEGMENT', seed: 5007, build: buildSpikedCurtainWall },
    { id: 'garrison_watchtower', index: 8, category: 'fortification', workflow: 'IDEAL', name: 'GARRISON WATCHTOWER', seed: 5008, build: buildGarrisonWatchtower },
    { id: 'iron_drawbridge_rampart', index: 9, category: 'fortification', workflow: 'SETUP', name: 'IRON DRAWBRIDGE RAMPART', seed: 5009, build: buildIronDrawbridgeRampart },
    { id: 'battlement_corner_bastion', index: 10, category: 'fortification', workflow: 'IDEAL', name: 'BATTLEMENT CORNER BASTION', seed: 5010, build: buildBattlementCornerBastion },
    { id: 'timber_apothecary', index: 11, category: 'town_building', workflow: 'IDEAL', name: 'TIMBER APOTHECARY', seed: 5011, build: buildTimberApothecary },
    { id: 'blacksmith_forge_smelter', index: 12, category: 'town_building', workflow: 'IDEAL', name: 'BLACKSMITH FORGE & SMELTER', seed: 5012, build: buildBlacksmithForgeSmelter },
    { id: 'plague_infirmary', index: 13, category: 'town_building', workflow: 'IDEAL', name: 'PLAGUE INFIRMARY', seed: 5013, build: buildPlagueInfirmary },
    { id: 'sunken_townhouse_facade', index: 14, category: 'town_building', workflow: 'IDEAL', name: 'SUNKEN TOWNHOUSE FACADE', seed: 5014, build: buildSunkenTownhouseFacade },
    { id: 'weathered_stone_watermill', index: 15, category: 'town_building', workflow: 'SETUP', name: 'WEATHERED STONE WATERMILL', seed: 5015, build: buildWeatheredStoneWatermill },
    { id: 'wall_niche_burial_arch', index: 16, category: 'catacomb_kit', workflow: 'SETUP', name: 'WALL NICHE BURIAL ARCH', seed: 5016, build: buildWallNicheBurialArch },
    { id: 'vaulted_crypt_corner', index: 17, category: 'catacomb_kit', workflow: 'SETUP', name: 'VAULTED CRYPT CORNER', seed: 5017, build: buildVaultedCryptCorner },
    { id: 'statue_crypt_pillar', index: 18, category: 'catacomb_kit', workflow: 'IDEAL', name: 'STATUE CRYPT PILLAR', seed: 5018, build: buildStatueCryptPillar },
    { id: 'spiral_stone_staircase', index: 19, category: 'catacomb_kit', workflow: 'IDEAL', name: 'SPIRAL STONE STAIRCASE', seed: 5019, build: buildSpiralStoneStaircase },
    { id: 'sarcophagus_chamber_alcove', index: 20, category: 'catacomb_kit', workflow: 'IDEAL', name: 'SARCOPHAGUS CHAMBER ALCOVE', seed: 5020, build: buildSarcophagusChamberAlcove },
    { id: 'iron_cell_door_frame', index: 21, category: 'dungeon_kit', workflow: 'SETUP', name: 'IRON CELL DOOR FRAME', seed: 5021, build: buildIronCellDoorFrame },
    { id: 'damp_wall_with_shackles', index: 22, category: 'dungeon_kit', workflow: 'SETUP', name: 'DAMP WALL WITH SHACKLES', seed: 5022, build: buildDampWallWithShackles },
    { id: 'subterranean_guard_alcove', index: 23, category: 'dungeon_kit', workflow: 'IDEAL', name: 'SUBTERRANEAN GUARD ALCOVE', seed: 5023, build: buildSubterraneanGuardAlcove },
    { id: 'drainage_grate_floor_tile', index: 24, category: 'dungeon_kit', workflow: 'SETUP', name: 'DRAINAGE GRATE FLOOR TILE', seed: 5024, build: buildDrainageGrateFloorTile },
    { id: 'raised_interrogation_platform', index: 25, category: 'dungeon_kit', workflow: 'IDEAL', name: 'RAISED INTERROGATION PLATFORM', seed: 5025, build: buildRaisedInterrogationPlatform },
    { id: 'vaulted_brick_drain_tunnel', index: 26, category: 'sewer_kit', workflow: 'SETUP', name: 'VAULTED BRICK DRAIN TUNNEL', seed: 5026, build: buildVaultedBrickDrainTunnel },
    { id: 'rusted_pipe_manifold', index: 27, category: 'sewer_kit', workflow: 'IDEAL', name: 'RUSTED PIPE MANIFOLD', seed: 5027, build: buildRustedPipeManifold },
    { id: 'aqueduct_pillar_arch', index: 28, category: 'sewer_kit', workflow: 'IDEAL', name: 'AQUEDUCT PILLAR ARCH', seed: 5028, build: buildAqueductPillarArch },
    { id: 'sluice_gate_control_frame', index: 29, category: 'sewer_kit', workflow: 'SETUP', name: 'SLUICE GATE CONTROL FRAME', seed: 5029, build: buildSluiceGateControlFrame },
    { id: 'slime_inspection_walkway', index: 30, category: 'sewer_kit', workflow: 'IDEAL', name: 'SLIME INSPECTION WALKWAY', seed: 5030, build: buildSlimeInspectionWalkway },
    { id: 'gnarled_dead_oak', index: 31, category: 'foliage', workflow: 'IDEAL', name: 'GNARLED DEAD OAK', seed: 5031, build: buildGnarledDeadOak },
    { id: 'weeping_willow_lichen', index: 32, category: 'foliage', workflow: 'IDEAL', name: 'WEEPING WILLOW WITH LICHEN', seed: 5032, build: buildWeepingWillowLichen },
    { id: 'twisted_bramble_thicket', index: 33, category: 'foliage', workflow: 'IDEAL', name: 'TWISTED BRAMBLE THICKET', seed: 5033, build: buildTwistedBrambleThicket },
    { id: 'hollow_burnt_stump_cluster', index: 34, category: 'foliage', workflow: 'IDEAL', name: 'HOLLOW BURNT STUMP CLUSTER', seed: 5034, build: buildHollowBurntStumpCluster },
    { id: 'bioluminescent_mushrooms', index: 35, category: 'foliage', workflow: 'IDEAL', name: 'BIOLUMINESCENT MUSHROOMS', seed: 5035, build: buildBioluminescentMushrooms },
    { id: 'razor_edged_slate_spire', index: 36, category: 'geology', workflow: 'IDEAL', name: 'RAZOR-EDGED SLATE SPIRE', seed: 5036, build: buildRazorEdgedSlateSpire },
    { id: 'mossy_boulder_cluster', index: 37, category: 'geology', workflow: 'IDEAL', name: 'MOSSY BOULDER CLUSTER', seed: 5037, build: buildMossyBoulderCluster },
    { id: 'overhanging_cliff_facade', index: 38, category: 'geology', workflow: 'IDEAL', name: 'OVERHANGING CLIFF FACADE', seed: 5038, build: buildOverhangingCliffFacade },
    { id: 'fractured_cave_arch', index: 39, category: 'geology', workflow: 'IDEAL', name: 'FRACTURED CAVE ARCH', seed: 5039, build: buildFracturedCaveArch },
    { id: 'crumbling_ledge_shelf', index: 40, category: 'geology', workflow: 'IDEAL', name: 'CRUMBLING LEDGE SHELF', seed: 5040, build: buildCrumblingLedgeShelf },
    { id: 'muddy_cart_track_segment', index: 41, category: 'terrain', workflow: 'SETUP', name: 'MUDDY CART TRACK SEGMENT', seed: 5041, build: buildMuddyCartTrackSegment },
    { id: 'cracked_flagstone_paving', index: 42, category: 'terrain', workflow: 'SETUP', name: 'CRACKED FLAGSTONE PAVING', seed: 5042, build: buildCrackedFlagstonePaving },
    { id: 'broken_cobblestone_junction', index: 43, category: 'terrain', workflow: 'SETUP', name: 'BROKEN COBBLESTONE JUNCTION', seed: 5043, build: buildBrokenCobblestoneJunction },
    { id: 'sludge_puddle_overlay', index: 44, category: 'terrain', workflow: 'ENGINE', name: 'SLUDGE PUDDLE OVERLAY', seed: 5044, build: buildSludgePuddleOverlay },
    { id: 'blackened_ash_soil_patch', index: 45, category: 'terrain', workflow: 'SETUP', name: 'BLACKENED ASH SOIL PATCH', seed: 5045, build: buildBlackenedAshSoilPatch },
    { id: 'spiked_kneeling_bench', index: 46, category: 'reliquary', workflow: 'IDEAL', name: 'SPIKED KNEELING BENCH', seed: 5046, build: buildSpikedKneelingBench },
    { id: 'blindfolded_saint_effigy', index: 47, category: 'reliquary', workflow: 'IDEAL', name: 'BLINDFOLDED SAINT EFFIGY', seed: 5047, build: buildBlindfoldedSaintEffigy },
    { id: 'penitential_pillar', index: 48, category: 'reliquary', workflow: 'IDEAL', name: 'PENITENTIAL PILLAR', seed: 5048, build: buildPenitentialPillar },
    { id: 'runic_obsidian_altar', index: 49, category: 'reliquary', workflow: 'IDEAL', name: 'RUNIC OBSIDIAN ALTAR', seed: 5049, build: buildRunicObsidianAltar },
    { id: 'charcoal_sacrifice_pit', index: 50, category: 'reliquary', workflow: 'IDEAL', name: 'CHARCOAL SACRIFICE PIT', seed: 5050, build: buildCharcoalSacrificePit },
    { id: 'skull_fused_pillar_column', index: 51, category: 'necrotic', workflow: 'IDEAL', name: 'SKULL-FUSED PILLAR COLUMN', seed: 5051, build: buildSkullFusedPillarColumn },
    { id: 'bone_vaulting_archway', index: 52, category: 'necrotic', workflow: 'IDEAL', name: 'BONE VAULTING ARCHWAY', seed: 5052, build: buildBoneVaultingArchway },
    { id: 'gargoyle_sanguine_spout', index: 53, category: 'necrotic', workflow: 'IDEAL', name: 'GARGOYLE SANGUINE SPOUT', seed: 5053, build: buildGargoyleSanguineSpout },
    { id: 'interlocked_jaw_balustrade', index: 54, category: 'necrotic', workflow: 'IDEAL', name: 'INTERLOCKED JAW BALUSTRADE', seed: 5054, build: buildInterlockedJawBalustrade },
    { id: 'relic_wall_panel', index: 55, category: 'necrotic', workflow: 'IDEAL', name: 'RELIC WALL PANEL', seed: 5055, build: buildRelicWallPanel },
    { id: 'chitinous_door_overgrowth', index: 56, category: 'eldritch', workflow: 'IDEAL', name: 'CHITINOUS DOOR OVERGROWTH', seed: 5056, build: buildChitinousDoorOvergrowth },
    { id: 'black_sludge_vein_overlay', index: 57, category: 'eldritch', workflow: 'ENGINE', name: 'BLACK SLUDGE VEIN OVERLAY', seed: 5057, build: buildBlackSludgeVeinOverlay },
    { id: 'fleshy_spore_pod_cluster', index: 58, category: 'eldritch', workflow: 'IDEAL', name: 'FLESHY SPORE POD CLUSTER', seed: 5058, build: buildFleshySporePodCluster },
    { id: 'floating_obsidian_monolith', index: 59, category: 'eldritch', workflow: 'IDEAL', name: 'FLOATING OBSIDIAN MONOLITH', seed: 5059, build: buildFloatingObsidianMonolith },
    { id: 'corrupted_tendril_root', index: 60, category: 'eldritch', workflow: 'IDEAL', name: 'CORRUPTED TENDRIL ROOT', seed: 5060, build: buildCorruptedTendrilRoot },
    { id: 'rusted_iron_bound_chest', index: 61, category: 'prop', workflow: 'SETUP', name: 'RUSTED IRON-BOUND CHEST', seed: 5061, build: buildRustedIronBoundChest },
    { id: 'ornate_stone_sarcophagus', index: 62, category: 'prop', workflow: 'SETUP', name: 'ORNATE STONE SARCOPHAGUS', seed: 5062, build: buildOrnateStoneSarcophagus },
    { id: 'rotten_wooden_storage_cask', index: 63, category: 'prop', workflow: 'IDEAL', name: 'ROTTEN WOODEN STORAGE CASK', seed: 5063, build: buildRottenWoodenStorageCask },
    { id: 'carved_bone_urn', index: 64, category: 'prop', workflow: 'IDEAL', name: 'CARVED BONE URN', seed: 5064, build: buildCarvedBoneUrn },
    { id: 'iron_vault_locker', index: 65, category: 'prop', workflow: 'SETUP', name: 'IRON VAULT LOCKER', seed: 5065, build: buildIronVaultLocker },
    { id: 'fragile_clay_amphora', index: 66, category: 'prop', workflow: 'SETUP', name: 'FRAGILE CLAY AMPHORA', seed: 5066, build: buildFragileClayAmphora },
    { id: 'stacked_wine_barrels', index: 67, category: 'prop', workflow: 'SETUP', name: 'STACKED WINE BARRELS', seed: 5067, build: buildStackedWineBarrels },
    { id: 'brittle_skeletal_remains', index: 68, category: 'prop', workflow: 'SETUP', name: 'BRITTLE SKELETAL REMAINS', seed: 5068, build: buildBrittleSkeletalRemains },
    { id: 'rotten_cargo_crate', index: 69, category: 'prop', workflow: 'SETUP', name: 'ROTTEN CARGO CRATE', seed: 5069, build: buildRottenCargoCrate },
    { id: 'dry_timber_barricade', index: 70, category: 'prop', workflow: 'SETUP', name: 'DRY TIMBER BARRICADE', seed: 5070, build: buildDryTimberBarricade },
    { id: 'iron_brazier', index: 71, category: 'lighting', workflow: 'SETUP', name: 'IRON BRAZIER', seed: 5071, build: buildIronBrazier },
    { id: 'hanging_cage_torch_sconce', index: 72, category: 'lighting', workflow: 'SETUP', name: 'HANGING CAGE TORCH SCONCE', seed: 5072, build: buildHangingCageTorchSconce },
    { id: 'runic_waypoint_obelisk', index: 73, category: 'lighting', workflow: 'IDEAL', name: 'RUNIC WAYPOINT OBELISK', seed: 5073, build: buildRunicWaypointObelisk },
    { id: 'dripping_candle_cluster', index: 74, category: 'lighting', workflow: 'IDEAL', name: 'DRIPPING CANDLE CLUSTER', seed: 5074, build: buildDrippingCandleCluster },
    { id: 'weathered_street_lamp_post', index: 75, category: 'lighting', workflow: 'SETUP', name: 'WEATHERED STREET LAMP POST', seed: 5075, build: buildWeatheredStreetLampPost }
]);

export const WorldArchitectureRegistry = {
    definitions: WORLD_ARCHITECTURE_DEFINITIONS,

    getDefinition(id) {
        return WORLD_ARCHITECTURE_DEFINITIONS.find((d) => d.id === id) || null;
    },

    buildArchitecture(id, seedOverride = null, opts = {}) {
        const def = this.getDefinition(id);
        if (!def) {
            throw new Error(`Unknown world architecture id: "${id}"`);
        }
        const group = def.build(seedOverride ?? def.seed, opts);
        group.userData.assetId = def.id;
        group.userData.assetCategory = def.category;
        group.userData.workflow = def.workflow;
        group.userData.assetName = def.name;
        return group;
    }
};

export const CharacterItemRegistry = {
    definitions: CHARACTER_ITEM_DEFINITIONS,

    getDefinition(id) {
        return CHARACTER_ITEM_DEFINITIONS.find((d) => d.id === id) || null;
    },

    buildAsset(id, seedOverride = null, opts = {}) {
        const def = this.getDefinition(id);
        if (!def) {
            throw new Error(`Unknown character/item id: "${id}"`);
        }
        const group = def.build(seedOverride ?? def.seed, opts);
        group.userData.assetId = def.id;
        group.userData.assetCategory = def.category;
        group.userData.assetName = def.name;
        return group;
    }
};

export { PrimitiveFactory };


function _buildModularComponents() {
    const components = [];

    {
        const c = new GeometryCollector(9001, 'Mod_Foundation_Block');
        c.box(V3(0, 0.4, 0), V3(4.0, 0.8, 4.0), PALETTE.STONE_BASE);
        AddCornerQuoins(c, 0, 0, 4.0, 4.0, 0, 0.8, 3, PALETTE.STONE_BRICK);
        c.addSocket('top', V3(0, 0.8, 0));
        c.addSocket('north', V3(0, 0.4, -2.0));
        c.addSocket('south', V3(0, 0.4, 2.0));
        components.push({ id: 'mod_foundation', label: 'FOUNDATION BLOCK', group: c.compileToGroup('Mod_Foundation_Block') });
    }

    {
        const c = new GeometryCollector(9002, 'Mod_Wall_Block');
        AddTimberJoineryWall(c, V3(0, 1.2, 0), 4.0, 2.4, 0, { panels: 3 });
        c.addSocket('bottom', V3(0, 0, 0));
        c.addSocket('top', V3(0, 2.4, 0));
        components.push({ id: 'mod_wall', label: 'WALL BLOCK', group: c.compileToGroup('Mod_Wall_Block') });
    }

    {
        const c = new GeometryCollector(9003, 'Mod_Roof_Block');
        AddGableRoof(c, V3(0, 0.2, 0), 4.2, 4.0, 1.6, PALETTE.ROOF_TILE, PALETTE.WOOD_DARK, PALETTE.CLOTH, {
            courses: 6,
            cols: 10,
            jitterDeg: 2.0
        });
        c.addSocket('base', V3(0, 0.2, 0));
        components.push({ id: 'mod_roof', label: 'ROOF BLOCK', group: c.compileToGroup('Mod_Roof_Block') });
    }

    {
        const c = new GeometryCollector(9004, 'Mod_Waterwheel');
        const kc = c.createKinematicGroup('Mod_Waterwheel_Rotor', V3(0, 2.0, 0), { type: 'rotate', axis: 'x', speed: 0.85 });
        BuildWaterwheelRotor(kc, 1.8, 0.85);
        c.box(V3(-1.35, 1.0, 0), V3(0.35, 2.0, 0.5), PALETTE.STONE_BRICK);
        c.box(V3(1.35, 1.0, 0), V3(0.35, 2.0, 0.5), PALETTE.STONE_BRICK);
        c.addSocket('axle', V3(0, 2.0, 0));
        components.push({ id: 'mod_waterwheel', label: 'WATERWHEEL', group: c.compileToGroup('Mod_Waterwheel') });
    }

    {
        const c = new GeometryCollector(9005, 'Mod_Windmill_Sail');
        const kc = c.createKinematicGroup('Mod_Windmill_SailCross', V3(0, 3.8, 0), { type: 'rotate', axis: 'z', speed: -0.65 });
        BuildWindmillSailCross(kc, 3.1);
        c.box(V3(0, 1.9, -0.35), V3(0.38, 3.8, 0.38), PALETTE.WOOD_DARK);
        c.addSocket('shaft', V3(0, 3.8, 0));
        components.push({ id: 'mod_sail', label: 'WINDMILL SAIL', group: c.compileToGroup('Mod_Windmill_Sail') });
    }

    {
        const c = new GeometryCollector(9006, 'Mod_Chimney');
        AddStoneChimney(c, V3(0, 0, 0), 1.2, 1.2, 4.6, PALETTE.STONE_BASE);
        c.addSocket('base', V3(0, 0, 0));
        components.push({ id: 'mod_chimney', label: 'CHIMNEY', group: c.compileToGroup('Mod_Chimney') });
    }

    {
        const c = new GeometryCollector(9007, 'Mod_Bellows');
        BuildDoubleBellows(c, V3(0, 0, 0), 0);
        c.addSocket('nozzle', V3(-0.95, 0.72, 0));
        components.push({ id: 'mod_bellows', label: 'BELLOWS', group: c.compileToGroup('Mod_Bellows') });
    }

    return components;
}