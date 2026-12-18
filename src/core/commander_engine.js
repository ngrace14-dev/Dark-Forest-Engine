/**
 * File: src/core/commander_engine.js
 * Clean-Room Headless Commander Simulation Core.
 *
 * Designed for dual-path execution:
 * 1. Immediate Prologue Soft-Launch on Title Card Boot (zero Three.js / WebGL / DOM dependencies).
 * 2. Foldable In-Game Commander System that the player can unlock and toggle during the 3D Sandbox.
 */

import {
    GRIMDARK_ASSETS,
    GRIMDARK_ASSET_BY_ID,
    GRIMDARK_ASSET_BY_TILE,
    toBitMatrix8x8,
    drawAsset8x8,
    renderAsset8x8Svg,
    renderBlueprintGrid
} from './grimdark_arpg_assets.js';
import {
    ACTOR_MODELS_8X8,
    VILLAGE_STRUCTURE_MODELS_8X8,
    INTERACTION_LOOT_MODELS_8X8,
    ALL_EXPANSION_MODELS_BY_ID,
    VILLAGE_STRUCTURE_BY_CODE,
    INTERACTION_LOOT_BY_CODE,
    gridToBitmask8x8,
    drawModel8x8,
    renderModel8x8Svg,
    drawAnchorStone2x2,
    renderAnchorStoneQuadrantSvg
} from './grimdark_expansion_models.js';
import {
    TILE_CODE as CAPITAL_TILE_CODE,
    ZONE_CODE as CAPITAL_ZONE_CODE,
    CAPITAL_TILE_META,
    CAPITAL_STAGE_SPECS,
    resolveCapitalStageByPopulation,
    buildCapitalMapInstance,
    sliceCapitalViewport20x20,
    verifyCapitalConnectivityGuarantees,
    applyCapitalDestructionPass,
    buildCapitalHostilePacks
} from '../data/capital_blueprints.js';
import {
    THORNVALE_STAGE_SPECS,
    resolveThornvaleStageByPopulation,
    buildThornvaleMapInstance,
    sliceThornvaleViewport20x20,
    verifyThornvaleConnectivityGuarantees,
    applyThornvaleDestructionPass,
    buildThornvaleHostilePacks,
    IRON_RETORT_STAGE_SPECS,
    resolveIronRetortStageByPopulation,
    buildIronRetortMapInstance,
    sliceIronRetortViewport20x20,
    verifyIronRetortConnectivityGuarantees,
    applyIronRetortDestructionPass,
    buildIronRetortHostilePacks,
    MIRES_EDGE_STAGE_SPECS,
    resolveMiresEdgeStageByPopulation,
    buildMiresEdgeMapInstance,
    sliceMiresEdgeViewport20x20,
    verifyMiresEdgeConnectivityGuarantees,
    applyMiresEdgeDestructionPass,
    buildMiresEdgeHostilePacks
} from '../data/village_blueprints.js';
import { VisionEngine } from '../systems/vision_engine.js';
import { RoutinePatrolEngine } from '../systems/routine_patrol_engine.js';
import { GridInteractionEngine } from '../systems/grid_interaction_engine.js';
import { PrisonQuarryEngine } from '../systems/prison_quarry.js';
import { UniversalActorEngine } from '../systems/universal_actor_engine.js';
import CaravanLogisticsEngine from '../systems/caravan_engine.js';
import { ProceduralGearSpriteGenerator } from '../systems/armor_generator.js';
import { PLAYER_SURVIVOR_BASE, FLAGSHIP_CAST_SPRITES } from './player_survivor_sheet.js';
import {
    ChunkStreamManager,
    FOREST_GRID_SPAN,
    FOREST_HALF_SPAN,
    FOREST_TOTAL_TILES,
    CHUNK_TILE_BYTE,
    toBigIntCoord,
    worldToChunkCoord,
    worldToChunkOffset
} from './chunk_streaming.js';
import {
    WORLD_CONSTANTS,
    bigIntSqrt,
    classifyRadialBiomeBig,
    clampCoordsToWorldOuterRadius,
    computeRadialTelemetry
} from './world_constants.js';

export { WORLD_CONSTANTS };

const rootScope = typeof window !== 'undefined' ? window : globalThis;
rootScope.PLAYER_SURVIVOR_BASE = PLAYER_SURVIVOR_BASE;
rootScope.FLAGSHIP_CAST_SPRITES = FLAGSHIP_CAST_SPRITES;
rootScope.ProceduralGearSpriteGenerator = ProceduralGearSpriteGenerator;
rootScope.ChunkStreamManager = ChunkStreamManager;
rootScope.FOREST_TOTAL_TILES = FOREST_TOTAL_TILES;
rootScope.WORLD_CONSTANTS = WORLD_CONSTANTS;
rootScope.VisionEngine = VisionEngine;
rootScope.RoutinePatrolEngine = RoutinePatrolEngine;
rootScope.GridInteractionEngine = GridInteractionEngine;
rootScope.PrisonQuarryEngine = PrisonQuarryEngine;
rootScope.UniversalActorEngine = UniversalActorEngine;
rootScope.CaravanLogisticsEngine = CaravanLogisticsEngine;
rootScope.GRIMDARK_ASSETS = GRIMDARK_ASSETS;
rootScope.GRIMDARK_ASSET_BY_ID = GRIMDARK_ASSET_BY_ID;
rootScope.GRIMDARK_ASSET_BY_TILE = GRIMDARK_ASSET_BY_TILE;
rootScope.ALL_EXPANSION_MODELS_BY_ID = ALL_EXPANSION_MODELS_BY_ID;
rootScope.VILLAGE_STRUCTURE_BY_CODE = VILLAGE_STRUCTURE_BY_CODE;
rootScope.INTERACTION_LOOT_BY_CODE = INTERACTION_LOOT_BY_CODE;
rootScope.CAPITAL_TILE_CODE = CAPITAL_TILE_CODE;
rootScope.CAPITAL_ZONE_CODE = CAPITAL_ZONE_CODE;
rootScope.CAPITAL_TILE_META = CAPITAL_TILE_META;
rootScope.CAPITAL_STAGE_SPECS = CAPITAL_STAGE_SPECS;

// Ensure minimal global state hooks exist even before 3D engine boot
rootScope.EngineParams = rootScope.EngineParams || {
    worldDay: 1,
    worldEpoch: 0,
    timeScale: 1,
    mountainRotation: 0
};

if (!rootScope.EventBus) {
    rootScope.EventBus = {
        events: {},
        on(event, listener) {
            if (!this.events[event]) this.events[event] = [];
            this.events[event].push(listener);
        },
        off(event, listener) {
            if (!this.events[event]) return;
            this.events[event] = this.events[event].filter(l => l !== listener);
        },
        emit(event, data) {
            if (!this.events[event]) return;
            this.events[event].forEach(listener => {
                try { listener(data); } catch (err) { console.error(`[EventBus:${event}]`, err); }
            });
        }
    };
    rootScope.ScalarFlux?.init?.();
    rootScope.SystemLoader?.init?.();
    rootScope.ConsequenceInterceptor?.init?.();
    rootScope.EpistemicFilter?.init?.();
    rootScope.ChronicleEngine?.init?.();
    rootScope.CivProfiler?.init?.();
}

export const BIRTHRIGHTS = {
    STORM_BORN: { id: 'STORM_BORN', title: 'Storm-Born', desc: '+20% Void Resistance; immune to Void Tremors.', poiseBonus: 10, voidImmune: true },
    CHAMPION_KIN: { id: 'CHAMPION_KIN', title: 'Champion-Kin', desc: 'Poise floor 80; +15% Melee attack.', poiseBonus: 20, attackBonus: 15 },
    HOUSE_REMNANT: { id: 'HOUSE_REMNANT', title: 'House Remnant', desc: '+20 Starting Significance; high morale floor.', sigBonus: 20 },
    ECHO_OF_THE_SEAL: { id: 'ECHO_OF_THE_SEAL', title: 'Echo of the Seal', desc: 'Spatial prescience; +25% scouting efficiency.', scoutBonus: 25 },
    ASH_BOUND: { id: 'ASH_BOUND', title: 'Ash-Bound', desc: '-25% Food needs during winter Shifts; immune to frostbite.', coldImmune: true },
    DEEP_SIGHT: { id: 'DEEP_SIGHT', title: 'Deep-Sight', desc: '+20 Lore/Scribe affinity; deciphers ancient syntax.', loreBonus: 20 }
};

export const CANONICAL_BEDROCK_SETTLEMENTS = [
    { id: 0, name: "The Capital", house: "House Aethel", industry: "barrier_fuel", population: 62500, barrierFuel: 500, chainsIntegrity: 100, isCrownSeat: true },
    { id: 1, name: "Oakhaven", house: "House Oakheart", industry: "ironwood", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 2, name: "Gallows Hill", house: "House Gallows", industry: "runic_dust", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 3, name: "Mire's Edge", house: "House Mire", industry: "toxic_fungi", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 4, name: "Blackwood", house: "House Blackwood", industry: "weevil_fluid", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 5, name: "Hollow Creek", house: "House Hollow", industry: "gator_leather", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 6, name: "Ashen Hold", house: "House Ashen", industry: "basalt_tablets", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    {
        id: 7,
        name: "Epitaph",
        house: "Hidden Sanctuary of Epitaph",
        industry: "fallen_era_household_runes",
        population: 4200,
        barrierFuel: 0,
        chainsIntegrity: 100,
        rKm: 185,
        region: "mountain_event_horizon",
        hiddenGapKeeper: true,
        objectiveTimelineAnchor: true,
        concealedByFallenEraRunes: true,
        fuelIndependent: true,
        participatesInHouseCompetition: false
    },
    { id: 8, name: "Crow's Perch", house: "House Crow", industry: "intel", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 9, name: "Widow's Web", house: "House Widow", industry: "cold_resin", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 10, name: "Thornbury", house: "House Thorn", industry: "pacifying_wax", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 11, name: "Gloomhaven", house: "House Gloom", industry: "gloom_glass", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 12, name: "Duskendale", house: "House Dusken", industry: "kinetic_silk", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 13, name: "Grimsby", house: "House Grim", industry: "tether_chains", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 14, name: "Shadowfen", house: "House Shadowfen", industry: "pre_fuel_matrix", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 15, name: "Blighted Watch", house: "House Blightwatch", industry: "conduit_rods", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 16, name: "Bleakmire", house: "House Bleak", industry: "pale_caps", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 17, name: "Wraith's End", house: "House Wraith", industry: "abyssal_oil", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 18, name: "Cullfield", house: "House Cull", industry: "cardiac_catalysts", population: 9868, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 19, name: "Terminus", house: "House Terminus", industry: "containment_defense", population: 9876, barrierFuel: 50, chainsIntegrity: 100 },
    { id: 20, name: "Aegis Rest (Outer Ward)", house: "Crown Outer Sanctuary", industry: "spatial_stabilization", population: 6400, barrierFuel: 50, chainsIntegrity: 100 }
];

/**
 * Canonical 21-Settlement (20 Surface Bedrock + #7 Epitaph) Architectural Blueprint Registry.
 * (The 20 Endless Dune flotilla settlements remain strictly gated/unrendered for the later Dune expansion.)
 */
export const CANONICAL_SETTLEMENT_BLUEPRINTS = Object.freeze({
    0: {
        id: 0, name: "The Capital", house: "House Aethel", roadAxis: "CROSS", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Obsidian Royal Chancery", code: "ocp_containment_post", wallTile: "B", doorSide: "SOUTH", loot: "WANTED_POSTER" },
            { x0: 12, y0: 2, w: 6, h: 5, title: "Crucible Barrier Fuel Refinery", code: "barrier_pylon", wallTile: "K", doorSide: "SOUTH", loot: "barrier_fuel_item" },
            { x0: 2, y0: 13, w: 6, h: 5, title: "Grand Scribal Archive", code: "scribal_armory", wallTile: "S", doorSide: "NORTH", loot: "ASH_TONGUE_RUNE" }
        ]
    },
    1: {
        id: 1, name: "Oakhaven", house: "House Oakheart", roadAxis: "EW", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Oakheart Ironwood Sawmill & Armory", code: "scribal_armory", wallTile: "W", doorSide: "SOUTH", loot: "WANTED_POSTER" },
            { x0: 13, y0: 12, w: 5, h: 5, title: "Heartwood Palisade Watch", code: "runic_watchtower", wallTile: "T", doorSide: "NORTH", loot: "barrier_fuel_item" }
        ]
    },
    2: {
        id: 2, name: "Gallows Hill", house: "House Gallows", roadAxis: "NS", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 3, w: 5, h: 5, title: "Gallows Runic Dust Mill", code: "scribal_armory", wallTile: "M", doorSide: "EAST", loot: "ASH_TONGUE_RUNE" },
            { x0: 13, y0: 12, w: 5, h: 5, title: "Tether-Chain Gibbet Keep", code: "ocp_containment_post", wallTile: "B", doorSide: "NORTH", loot: "WANTED_POSTER" }
        ]
    },
    3: {
        id: 3, name: "Mire's Edge", house: "House Mire", roadAxis: "DIAG_NE", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Fungal Binder Apothecary", code: "scribal_armory", wallTile: "P", doorSide: "SOUTH", loot: "ASH_TONGUE_RUNE" },
            { x0: 12, y0: 13, w: 6, h: 5, title: "Sluice-Drain Quarantine Ward", code: "ocp_containment_post", wallTile: "I", doorSide: "NORTH", loot: "barrier_fuel_item" }
        ]
    },
    4: {
        id: 4, name: "Blackwood", house: "House Blackwood", roadAxis: "EW", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 3, y0: 2, w: 5, h: 5, title: "Slag-Weevil Extraction Foundry", code: "scribal_armory", wallTile: "K", doorSide: "SOUTH", loot: "barrier_fuel_item" },
            { x0: 13, y0: 12, w: 5, h: 5, title: "Blackwood Crossbow Bastion", code: "runic_watchtower", wallTile: "T", doorSide: "NORTH", loot: "WANTED_POSTER" }
        ]
    },
    5: {
        id: 5, name: "Hollow Creek", house: "House Hollow", roadAxis: "NS", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 5, h: 6, title: "Gator-Leather Tannery & Sluice", code: "scribal_armory", wallTile: "L", doorSide: "SOUTH", loot: "WANTED_POSTER" },
            { x0: 13, y0: 12, w: 5, h: 5, title: "Creek-Ward Watchtower", code: "runic_watchtower", wallTile: "T", doorSide: "NORTH", loot: "barrier_fuel_item" }
        ]
    },
    6: {
        id: 6, name: "Ashen Hold", house: "House Ashen", roadAxis: "EW", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Basalt Tablet Scriptorium", code: "scribal_armory", wallTile: "V", doorSide: "SOUTH", loot: "ASH_TONGUE_RUNE" },
            { x0: 12, y0: 12, w: 6, h: 5, title: "Ashen Diamond-Cut Quarry Keep", code: "ocp_containment_post", wallTile: "B", doorSide: "NORTH", loot: "WANTED_POSTER" }
        ]
    },
    7: {
        id: 7, name: "Epitaph", house: "Hidden Sanctuary of Epitaph", roadAxis: "CROSS", isEpitaphAnomaly: true, hiddenGapKeeper: true, monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Fallen-Era Household Rune Sanctum", code: "ocp_containment_post", wallTile: "A", doorSide: "SOUTH", loot: "ASH_TONGUE_RUNE" },
            { x0: 12, y0: 2, w: 6, h: 5, title: "18,000-Year Objective Chronicle Vault", code: "scribal_armory", wallTile: "V", doorSide: "SOUTH", loot: "ASH_TONGUE_RUNE" },
            { x0: 12, y0: 12, w: 6, h: 5, title: "Unilateral Pale Verdict Reliquary", code: "barrier_pylon", wallTile: "!", doorSide: "NORTH", loot: "SOVEREIGN_ORB" }
        ]
    },
    8: {
        id: 8, name: "Crow's Perch", house: "House Crow", roadAxis: "DIAG_NW", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 5, h: 5, title: "Whisper-Guild Rookery Spire", code: "runic_watchtower", wallTile: "S", doorSide: "SOUTH", loot: "WANTED_POSTER" },
            { x0: 13, y0: 12, w: 5, h: 5, title: "Cipher Dossier Ledger House", code: "scribal_armory", wallTile: "H", doorSide: "NORTH", loot: "ASH_TONGUE_RUNE" }
        ]
    },
    9: {
        id: 9, name: "Widow's Web", house: "House Widow", roadAxis: "EW", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 3, w: 6, h: 5, title: "Siphon-Vine Cold Resin Still", code: "barrier_pylon", wallTile: "P", doorSide: "SOUTH", loot: "barrier_fuel_item" },
            { x0: 13, y0: 12, w: 5, h: 5, title: "Silk-Spindle Assassin Guildhall", code: "ocp_containment_post", wallTile: "A", doorSide: "NORTH", loot: "WANTED_POSTER" }
        ]
    },
    10: {
        id: 10, name: "Thornbury", house: "House Thorn", roadAxis: "NS", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Pacifying Wax Apiary & Press", code: "scribal_armory", wallTile: "P", doorSide: "SOUTH", loot: "ASH_TONGUE_RUNE" },
            { x0: 13, y0: 12, w: 5, h: 5, title: "Bramble-Thorn Curtain Bastion", code: "runic_watchtower", wallTile: "W", doorSide: "NORTH", loot: "WANTED_POSTER" }
        ]
    },
    11: {
        id: 11, name: "Gloomhaven", house: "House Gloom", roadAxis: "EW", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Gloom-Glass Alembic Kiln (Focus Seat)", code: "scribal_armory", wallTile: "K", doorSide: "SOUTH", loot: "ASH_TONGUE_RUNE" },
            { x0: 13, y0: 12, w: 5, h: 5, title: "Refraction Observatory Tower", code: "runic_watchtower", wallTile: "S", doorSide: "NORTH", loot: "barrier_fuel_item" }
        ]
    },
    12: {
        id: 12, name: "Duskendale", house: "House Dusken", roadAxis: "NS", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Kinetic-Silk Loom & Armory", code: "scribal_armory", wallTile: "H", doorSide: "SOUTH", loot: "WANTED_POSTER" },
            { x0: 12, y0: 12, w: 6, h: 5, title: "Dusk-Veil Sluice Gatehouse", code: "ocp_containment_post", wallTile: "G", doorSide: "NORTH", loot: "barrier_fuel_item" }
        ]
    },
    13: {
        id: 13, name: "Grimsby", house: "House Grim", roadAxis: "EW", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "50-Ton Anchor-Chain Great Forge", code: "scribal_armory", wallTile: "K", doorSide: "SOUTH", loot: "barrier_fuel_item" },
            { x0: 12, y0: 12, w: 6, h: 5, title: "Wrought-Iron Winch Bastion", code: "ocp_containment_post", wallTile: "B", doorSide: "NORTH", loot: "WANTED_POSTER" }
        ]
    },
    14: {
        id: 14, name: "Shadowfen", house: "House Shadowfen", roadAxis: "DIAG_NE", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Pre-Fuel Matrix Alchemical Vat", code: "barrier_pylon", wallTile: "I", doorSide: "SOUTH", loot: "barrier_fuel_item" },
            { x0: 13, y0: 12, w: 5, h: 5, title: "Fen-Mist Containment Post", code: "ocp_containment_post", wallTile: "V", doorSide: "NORTH", loot: "ASH_TONGUE_RUNE" }
        ]
    },
    15: {
        id: 15, name: "Blighted Watch", house: "House Blightwatch", roadAxis: "NS", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Parasite Antidote Plague Infirmary", code: "scribal_armory", wallTile: "I", doorSide: "SOUTH", loot: "ASH_TONGUE_RUNE" },
            { x0: 13, y0: 12, w: 5, h: 5, title: "Conduit-Rod Lightning Belfry", code: "runic_watchtower", wallTile: "T", doorSide: "NORTH", loot: "barrier_fuel_item" }
        ]
    },
    16: {
        id: 16, name: "Bleakmire", house: "House Bleak", roadAxis: "EW", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Pale-Cap & Titan-Bone Ossuary", code: "scribal_armory", wallTile: "V", doorSide: "SOUTH", loot: "ASH_TONGUE_RUNE" },
            { x0: 13, y0: 12, w: 5, h: 5, title: "Mausoleum Bulwark Keep", code: "ocp_containment_post", wallTile: "M", doorSide: "NORTH", loot: "WANTED_POSTER" }
        ]
    },
    17: {
        id: 17, name: "Wraith's End", house: "House Wraith", roadAxis: "NS", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Leviathan Deep-Oil Boilery", code: "barrier_pylon", wallTile: "K", doorSide: "SOUTH", loot: "barrier_fuel_item" },
            { x0: 12, y0: 12, w: 6, h: 5, title: "Abyssal Salvage Wharf & Vault", code: "ocp_containment_post", wallTile: "L", doorSide: "NORTH", loot: "WANTED_POSTER" }
        ]
    },
    18: {
        id: 18, name: "Cullfield", house: "House Cull", roadAxis: "EW", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Cardiac Catalyst Slaughterhouse", code: "scribal_armory", wallTile: "W", doorSide: "SOUTH", loot: "ASH_TONGUE_RUNE" },
            { x0: 12, y0: 12, w: 6, h: 5, title: "Crimson Barbican Garrison", code: "ocp_containment_post", wallTile: "G", doorSide: "NORTH", loot: "WANTED_POSTER" }
        ]
    },
    19: {
        id: 19, name: "Terminus", house: "House Terminus", roadAxis: "NS", isTerminusFortress: true, monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "World's End Gate Barbican (300 Elites)", code: "ocp_containment_post", wallTile: "G", doorSide: "SOUTH", loot: "WANTED_POSTER" },
            { x0: 12, y0: 2, w: 6, h: 5, title: "Legal Horizon Fuel Still & Pylon", code: "barrier_pylon", wallTile: "K", doorSide: "SOUTH", loot: "barrier_fuel_item" },
            { x0: 12, y0: 12, w: 6, h: 5, title: "3-Stage Bone-Carving Sanctum", code: "scribal_armory", wallTile: "B", doorSide: "NORTH", loot: "ASH_TONGUE_RUNE" }
        ]
    },
    20: {
        id: 20, name: "Aegis Rest (Outer Ward)", house: "Crown Outer Sanctuary", roadAxis: "CROSS", monolithPos: { gx: 9, gy: 9 },
        rooms: [
            { x0: 2, y0: 2, w: 6, h: 5, title: "Outer Ward Spatial Stabilization Post", code: "ocp_containment_post", wallTile: "B", doorSide: "SOUTH", loot: "barrier_fuel_item" },
            { x0: 13, y0: 12, w: 5, h: 5, title: "Horizon Relay Watchtower", code: "runic_watchtower", wallTile: "T", doorSide: "NORTH", loot: "WANTED_POSTER" }
        ]
    }
});
rootScope.CANONICAL_SETTLEMENT_BLUEPRINTS = CANONICAL_SETTLEMENT_BLUEPRINTS;

export const SQUAD_ARMORY_CATALOG = {
    ironwood_spear: { id: 'ironwood_spear', name: 'Oakheart Ironwood Spear', slot: 'weapon', preferredRole: 'warden', buyPrice: 8, sellPrice: 5, bonuses: { meleeAtt: 4, meleeDef: 2 }, desc: '+4 Melee Att, +2 Melee Def' },
    widow_resin_blade: { id: 'widow_resin_blade', name: 'Widow Cold-Resin Longknife', slot: 'weapon', preferredRole: 'scout', buyPrice: 9, sellPrice: 6, bonuses: { meleeAtt: 5, stealth: 4 }, desc: '+5 Melee Att, +4 Stealth' },
    kinetic_silk_coat: { id: 'kinetic_silk_coat', name: 'Dusken Kinetic-Silk Brigandine', slot: 'armor', preferredRole: 'scout', buyPrice: 10, sellPrice: 6, bonuses: { dodge: 4, poise: 15 }, desc: '+4 Dodge, +15 Poise' },
    grimsby_plate: { id: 'grimsby_plate', name: 'Grimsby Runic-Dusted Hauberk', slot: 'armor', preferredRole: 'warden', buyPrice: 12, sellPrice: 8, bonuses: { toughness: 6, maxHp: 25 }, desc: '+6 Toughness, +25 Max HP' },
    gloom_lens_lantern: { id: 'gloom_lens_lantern', name: 'Gloom-Glass Ward Lantern', slot: 'trinket', preferredRole: 'scout', buyPrice: 9, sellPrice: 6, bonuses: { lore: 5, survival: 5 }, desc: '+5 Lore, +5 Survival' },
    blackwood_crossbow: { id: 'blackwood_crossbow', name: 'Blackwood Repeating Hand-Crossbow', slot: 'weapon', preferredRole: 'scout', buyPrice: 14, sellPrice: 9, bonuses: { meleeAtt: 7, stealth: 3 }, desc: '+7 Melee Att, +3 Stealth (Tier II Market)' },
    bleak_titan_buckler: { id: 'bleak_titan_buckler', name: 'Bleakmire Titan-Bone Greatshield', slot: 'armor', preferredRole: 'warden', buyPrice: 15, sellPrice: 10, bonuses: { meleeDef: 7, toughness: 5, maxHp: 30 }, desc: '+7 Melee Def, +5 Toughness, +30 Max HP (Tier II Market)' },
    ashen_basalt_seal: { id: 'ashen_basalt_seal', name: 'Ashen Diamond-Cut Basalt Ward-Seal', slot: 'trinket', preferredRole: 'warden', buyPrice: 13, sellPrice: 8, bonuses: { lore: 6, poise: 20 }, desc: '+6 Lore, +20 Poise (Tier II Market)' },
    rusty_blade: { id: 'rusty_blade', name: 'Notched Rusty Iron Blade', slot: 'weapon', preferredRole: 'scout', buyPrice: 4, sellPrice: 2, bonuses: { meleeAtt: 2 }, desc: '+2 Melee Att (Starter Survivor Edge)' },
    ironbark_tunic: { id: 'ironbark_tunic', name: 'Boiled Ironbark Leather Tunic', slot: 'armor', preferredRole: 'scout', buyPrice: 6, sellPrice: 3, bonuses: { meleeDef: 2, maxHp: 10 }, desc: '+2 Melee Def, +10 Max HP' },
    anchor_breaker_club: { id: 'anchor_breaker_club', name: 'Anchor-Breaker Iron Club', slot: 'weapon', preferredRole: 'warden', buyPrice: 11, sellPrice: 7, bonuses: { meleeAtt: 6, poise: 10 }, desc: '+6 Melee Att, +10 Poise (Heavy Bludgeon)' }
};

// ============================================================================
// 1. AGENT ROSTER MANAGER
// ============================================================================
const AgentRosterManager = rootScope.AgentRosterManager || {
    agents: new Map(),
    squadArmoryStock: ['ironwood_spear', 'widow_resin_blade', 'kinetic_silk_coat', 'grimsby_plate', 'gloom_lens_lantern'],
    feralWendigoQueue: [],
    spawnedFeralWendigos: [],

    createAgent(id, name, archeType = 'SURVIVOR') {
        const day = rootScope.EngineParams?.worldDay || 1;
        const bKeys = Object.keys(BIRTHRIGHTS);
        const birthright = BIRTHRIGHTS[bKeys[Math.floor(Math.random() * bKeys.length)]];

        const agent = {
            id,
            name,
            archeType,
            identity: 'ACTIVE',
            alive: true,
            isHarvested: false,
            birthDay: Math.max(1, day - 20 * 365),
            firstShiftSurvivedDay: Math.ceil(day / 14) * 14,
            shiftsSurvived: 0,
            birthright,
            vitals: { hp: 100, maxHp: 100, stamina: 100, poise: 60 + (birthright.poiseBonus || 0), hunger: 100 },
            reflexes: { shock: 0, adrenaline: 0, exhaustion: 0 },
            skills: { strength: 2, toughness: 2, athletics: 2, dodge: 2, meleeAtt: 2, meleeDef: 2, stealth: 2, lore: 2, survival: 2 },
            equipment: { weapon: null, armor: null, trinket: null },
            operatingStance: { mode: 'IDLE', discipline: null, task: null, daysTrained: 0 },
            statusEffects: [],
            career: { id: archeType === 'WAR_MASTER' || archeType === 'WARDEN' || archeType === 'ENFORCER' ? 'warden' : 'scout', level: 1, rank: 'Novice', xp: 0 },
            cultivation: {
                stage: 0,
                maxTier: 8,
                toolUsed: 'Uninscribed Flesh',
                bodySites: { neck: 0, chest: 0, leftArm: 0, rightArm: 0, leftLeg: 0, rightLeg: 0 },
                inscriptionsCount: 0,
                currentMasteryPool: 25,
                preservedMastery: 0,
                potentialRemaining: 100,
                foundationPurity: 100,
                foundationFireDays: 0,
                naturalLifespanYears: 311,
                bonusLifespanYears: 0,
                isCultivatedGuardian: false,
                causalCombatWarp: false
            },
            significance: 20 + (birthright.sigBonus || 0),
            assignedHouseId: 'House Terminus',
            voidTaint: 0.0,
            isVoidTouched: false,
            fractalBloomSpikes: []
        };

        const rolledMeta = UniversalActorEngine.rollActorBirthrightAndStats(agent, { seed: `${id}::${name}` });
        agent.inclinationId = rolledMeta.inclinationId;
        agent.inclination = rolledMeta.inclination;
        agent.ca13CarvingTier = rolledMeta.ca13CarvingTier;
        agent.knowledgeLedger = rolledMeta.knowledgeLedger;

        this.agents.set(id, agent);

        // Auto-equip one available item from squadArmoryStock (prefer weapon -> armor -> trinket)
        // so starting agents carry real gear without one agent draining the entire armory.
        if (Array.isArray(this.squadArmoryStock) && this.squadArmoryStock.length > 0 && typeof this.assignGearToAgent === 'function' && typeof SQUAD_ARMORY_CATALOG === 'object' && SQUAD_ARMORY_CATALOG) {
            const slotPriority = ['weapon', 'armor', 'trinket'];
            let chosenId = null;
            for (const slot of slotPriority) {
                if (agent.equipment?.[slot]) continue;
                const found = this.squadArmoryStock.find(gid => SQUAD_ARMORY_CATALOG[gid]?.slot === slot);
                if (found) {
                    chosenId = found;
                    break;
                }
            }
            if (chosenId) {
                this.assignGearToAgent(id, chosenId);
            }
        }

        return agent;
    },

    setTraining(agentId, discipline, addToQueue = false) {
        const agent = this.agents.get(agentId);
        if (!agent || !agent.alive) return { success: false, message: "Agent invalid or deceased." };
        const disc = String(discipline || 'MARTIAL').toUpperCase();
        const fe = rootScope.FacilityEngine;
        const tgUnlocked = Boolean(fe?.facilities?.training_grounds?.unlocked);
        const tgLv = tgUnlocked ? (fe.facilities.training_grounds.level || 1) : 0;
        const day = rootScope.EngineParams?.worldDay || 1;
        const currentShiftIdx = Math.floor((day - 1) / 14);

        if (agent.lastDrillShiftIdx !== currentShiftIdx) {
            agent.lastDrillShiftIdx = currentShiftIdx;
            agent.shiftTrainedCategories = {};
        }
        agent.shiftTrainedCategories ??= {};

        if (agent.trainingLocked && !addToQueue) {
            return {
                success: false,
                locked: true,
                message: `🔒 [UNIT LOCKED IN TRAINING GROUNDS] ${agent.name} is locked in active training (${agent.operatingStance?.discipline}) until training completes! Pay 50% of the training cost (${Math.floor((agent.trainingCostPaid || 4) / 2)}r) to cancel early.`
            };
        }

        if (agent.shiftTrainedCategories[disc] >= 1) {
            return {
                success: false,
                shiftCapped: true,
                message: `⚠️ [SHIFT CATEGORY CAP: 1 PT / SHIFT] ${agent.name} already gained +1 [${disc}] during Shift #${currentShiftIdx + 1}. Select a different stat category until the next 14-day Shift!`
            };
        }

        const trainingCost = 4;
        if (!agent.trainingLocked && fe && (fe.settlementResources || 0) >= trainingCost) {
            fe.settlementResources -= trainingCost;
            agent.trainingCostPaid = (agent.trainingCostPaid || 0) + trainingCost;
        } else if (!agent.trainingLocked) {
            agent.trainingCostPaid = trainingCost;
        }

        agent.trainingQueue = Array.isArray(agent.trainingQueue) ? agent.trainingQueue : [];
        if (addToQueue && tgUnlocked && agent.operatingStance?.mode === 'TRAIN' && agent.operatingStance?.discipline) {
            if (!agent.trainingQueue.includes(disc) && agent.operatingStance.discipline !== disc && !agent.shiftTrainedCategories[disc]) {
                agent.trainingQueue.push(disc);
                agent.trainingCostPaid = (agent.trainingCostPaid || 4) + 4;
                return {
                    success: true,
                    queued: true,
                    queue: agent.trainingQueue,
                    message: `🏋️📋 [FORWARD RECON TRAINING QUEUE] Queued [${disc}] (+1 pt/day) for ${agent.name} (Locked in Training: ${agent.operatingStance.discipline} -> Queue: [${agent.trainingQueue.join(' → ')}]).`
                };
            }
        }
        agent.trainingLocked = true;
        agent.operatingStance = { mode: 'TRAIN', discipline: disc, task: null, daysTrained: (agent.operatingStance?.daysTrained || 0), lockedInTraining: true };
        const roomLabel = tgUnlocked ? `Forward Recon Training Grounds (Lv.${tgLv} — Unit Locked Until Complete)` : `Barracks Drill Yard (Unit Locked Until Complete)`;
        return { success: true, locked: true, costPaid: agent.trainingCostPaid, queue: agent.trainingQueue, message: `🏋️🔒 ${agent.name} locked into ${roomLabel}: [DRILL: ${disc} (+1 Stat/Day, Max 1/Category per Shift)].` };
    },

    queueAgentTraining(agentId, disciplineList = ['MELEE_ATT', 'SURVIVAL', 'STEALTH']) {
        const agent = this.agents.get(agentId);
        if (!agent || !agent.alive) return { success: false, message: "Agent invalid or deceased." };
        const day = rootScope.EngineParams?.worldDay || 1;
        const currentShiftIdx = Math.floor((day - 1) / 14);
        if (agent.lastDrillShiftIdx !== currentShiftIdx) {
            agent.lastDrillShiftIdx = currentShiftIdx;
            agent.shiftTrainedCategories = {};
        }
        agent.shiftTrainedCategories ??= {};

        const rawList = Array.isArray(disciplineList) ? disciplineList.map(d => String(d).toUpperCase()) : [String(disciplineList).toUpperCase()];
        const validList = Array.from(new Set(rawList)).filter(d => (agent.shiftTrainedCategories[d] || 0) < 1);
        if (validList.length === 0) {
            return { success: false, message: `All requested categories (${rawList.join(', ')}) have already been trained (+1) by ${agent.name} this Shift!` };
        }

        const totalCost = validList.length * 4;
        const fe = rootScope.FacilityEngine;
        if (fe && (fe.settlementResources || 0) >= totalCost) {
            fe.settlementResources -= totalCost;
        }
        agent.trainingCostPaid = totalCost;
        agent.trainingLocked = true;
        const first = validList[0];
        agent.trainingQueue = validList.slice(1);
        agent.operatingStance = { mode: 'TRAIN', discipline: first, task: null, daysTrained: (agent.operatingStance?.daysTrained || 0), lockedInTraining: true };
        return {
            success: true,
            locked: true,
            costPaid: totalCost,
            activeDiscipline: first,
            queue: agent.trainingQueue,
            message: `🏋️🔒 [TRAINING QUEUE LOCKED (-${totalCost}r)] ${agent.name} locked in Forward Recon Training Grounds for ${validList.length} day(s): Active [${first}] -> Queued [${agent.trainingQueue.join(' → ') || 'None'}] (+1 pt/day, 1/category per Shift. Cancel early costs ${Math.floor(totalCost / 2)}r).`
        };
    },

    cancelAgentTraining(agentId) {
        const agent = this.agents.get(agentId);
        if (!agent || !agent.alive) return { success: false, message: "Agent invalid or deceased." };
        if (agent.operatingStance?.mode !== 'TRAIN' && !agent.trainingLocked) {
            return { success: false, message: `${agent.name} is not currently locked in the Training Grounds.` };
        }
        const originalCost = Math.max(4, Number(agent.trainingCostPaid) || 4);
        const cancelFee = Math.max(2, Math.floor(originalCost / 2));
        const fe = rootScope.FacilityEngine;
        if (fe && (fe.settlementResources || 0) < cancelFee) {
            return {
                success: false,
                cancelFee,
                message: `Insufficient Settlement Resources (${fe.settlementResources}/${cancelFee}r) to pay the 50% early training cancellation fee for ${agent.name}!`
            };
        }
        if (fe) fe.settlementResources -= cancelFee;
        const cancelledDisc = agent.operatingStance?.discipline || 'DRILL';
        agent.trainingLocked = false;
        agent.trainingQueue = [];
        agent.trainingCostPaid = 0;
        agent.operatingStance = { mode: 'IDLE', discipline: null, task: null, daysTrained: agent.operatingStance?.daysTrained || 0 };
        const msg = `🔓💰 [TRAINING CANCELLED EARLY (-${cancelFee}r)] Paid half the training cost (${cancelFee}r of ${originalCost}r) to release ${agent.name} early from [${cancelledDisc}] in the Forward Recon Training Grounds.`;
        rootScope.EventBus?.emit('UI_LOG', msg);
        return {
            success: true,
            cancelFee,
            originalCost,
            agent,
            message: msg
        };
    },

    setTask(agentId, taskType, targetId = null) {
        const agent = this.agents.get(agentId);
        if (!agent || !agent.alive) return { success: false, message: "Agent invalid or deceased." };
        agent.operatingStance = { mode: 'TASK', discipline: null, task: taskType.toUpperCase(), targetId, daysTrained: 0 };
        return { success: true, message: `${agent.name} dispatched: [TASK: ${taskType.toUpperCase()}].` };
    },

    assignTask(agentId, taskType, targetId = null) {
        return this.setTask(agentId, taskType, targetId);
    },

    tickDailyDrills() {
        const day = rootScope.EngineParams?.worldDay || 1;
        const currentShiftIdx = Math.floor((day - 1) / 14);
        this.agents.forEach(agent => {
            if (!agent.alive) return;
            const st = agent.operatingStance;
            if (agent.lastDrillShiftIdx !== currentShiftIdx) {
                agent.lastDrillShiftIdx = currentShiftIdx;
                agent.shiftTrainedCategories = {};
            }
            agent.shiftTrainedCategories ??= {};

            if (agent.cultivation) {
                agent.cultivation.currentMasteryPool = Math.min(100, (agent.cultivation.currentMasteryPool || 20) + 6);
                if (agent.cultivation.foundationFireDays > 0) {
                    agent.cultivation.foundationFireDays = Math.max(0, agent.cultivation.foundationFireDays - 1);
                }
            }
            if (st.mode === 'TRAIN' && st.discipline) {
                const d = st.discipline.toUpperCase();
                // Rule: Strictly +1 stat point per day, and max 1 stat point gain per category per 14-day Shift
                const gain = 1;
                if ((agent.shiftTrainedCategories[d] || 0) < 1) {
                    st.daysTrained = (st.daysTrained || 0) + 1;
                    agent.shiftTrainedCategories[d] = 1;
                    if (d === 'LOGISTICS' || d === 'LORE') {
                        agent.skills.lore = Math.min(30, Number((agent.skills.lore + gain).toFixed(2)));
                        if (st.daysTrained >= 7 && agent.career.rank !== 'Logistics Bailiff') {
                            agent.career.rank = 'Logistics Bailiff';
                            rootScope.EventBus?.emit('UI_LOG', `[ROSTER] ${agent.name} promoted to Logistics Bailiff!`);
                        }
                    } else if (d === 'MARTIAL' || d === 'MELEE_ATT') {
                        agent.skills.meleeAtt = Math.min(30, Number((agent.skills.meleeAtt + gain).toFixed(2)));
                    } else if (d === 'DEFENSE' || d === 'MELEE_DEF') {
                        agent.skills.meleeDef = Math.min(30, Number((agent.skills.meleeDef + gain).toFixed(2)));
                        agent.vitals.poise = Math.min(100, agent.vitals.poise + 2);
                    } else if (d === 'STRENGTH') {
                        agent.skills.strength = Math.min(30, Number((agent.skills.strength + gain).toFixed(2)));
                    } else if (d === 'TOUGHNESS') {
                        agent.skills.toughness = Math.min(30, Number((agent.skills.toughness + gain).toFixed(2)));
                        agent.vitals.maxHp += 2;
                        agent.vitals.hp = Math.min(agent.vitals.maxHp, agent.vitals.hp + 2);
                    } else if (d === 'ATHLETICS') {
                        agent.skills.athletics = Math.min(30, Number((agent.skills.athletics + gain).toFixed(2)));
                    } else if (d === 'DODGE') {
                        agent.skills.dodge = Math.min(30, Number((agent.skills.dodge + gain).toFixed(2)));
                    } else if (d === 'STEALTH') {
                        agent.skills.stealth = Math.min(30, Number((agent.skills.stealth + gain).toFixed(2)));
                    } else if (d === 'SURVIVAL') {
                        agent.skills.survival = Math.min(30, Number((agent.skills.survival + gain).toFixed(2)));
                    }
                    if (agent.cultivation) {
                        agent.cultivation.currentMasteryPool = Math.min(100, (agent.cultivation.currentMasteryPool || 25) + 10);
                    }
                }

                // Filter out any queued disciplines already capped this Shift and advance or unlock the unit
                if (Array.isArray(agent.trainingQueue)) {
                    agent.trainingQueue = agent.trainingQueue.filter(q => (agent.shiftTrainedCategories[String(q).toUpperCase()] || 0) < 1);
                }
                if (Array.isArray(agent.trainingQueue) && agent.trainingQueue.length > 0) {
                    const nextDisc = agent.trainingQueue.shift();
                    st.discipline = nextDisc;
                } else {
                    // Training complete! Release unit lock
                    agent.trainingLocked = false;
                    agent.trainingCostPaid = 0;
                    agent.operatingStance = { mode: 'IDLE', discipline: null, task: null, daysTrained: st.daysTrained || 0 };
                    rootScope.EventBus?.emit('UI_LOG', `✅🏋️ [TRAINING COMPLETE] ${agent.name} completed their Shift training regimen (+1 ${d}) and is now unlocked for deployment!`);
                }
            }
            agent.statusEffects = (agent.statusEffects || []).filter(eff => {
                eff.daysRemaining = (eff.daysRemaining || 1) - 1;
                return eff.daysRemaining > 0;
            });
        });
    },

    applyShiftSurvivalConditions(barrierHealthy = true, starved = false, breachFought = false) {
        const day = rootScope.EngineParams?.worldDay || 1;
        this.processShiftWendigoRebirths(day);

        this.agents.forEach(agent => {
            if (!agent.alive) return;
            agent.shiftsSurvived = (agent.shiftsSurvived || 0) + 1;
            agent.shiftTrainedCategories = {};
            agent.statusEffects ??= [];
            if (barrierHealthy) {
                agent.statusEffects.push({ id: 'SHIFT_VIGOR', name: 'Shift Vigor', type: 'BUFF', daysRemaining: 14, desc: '+15 Poise' });
                agent.vitals.poise = Math.min(100, agent.vitals.poise + 15);
            } else if (!agent.birthright?.voidImmune) {
                agent.statusEffects.push({ id: 'VOID_TREMORS', name: 'Void Tremors', type: 'DEBUFF', daysRemaining: 7, desc: '-10 Poise' });
                agent.vitals.poise = Math.max(10, agent.vitals.poise - 10);
                if (!agent.birthright?.coldImmune) {
                    this.applySituationalStatus(agent.id, 'FREEZING', 14);
                }
            }
            if (breachFought) {
                agent.statusEffects.push({ id: 'VETERAN_POISE', name: 'Veteran Poise', type: 'BUFF', daysRemaining: 52, desc: '+20 Defense' });
            }
            if (starved && !agent.birthright?.coldImmune) {
                this.applySituationalStatus(agent.id, 'STARVING', 26);
                agent.statusEffects.push({ id: 'FAMINE_SCARRED', name: 'Famine Scarred', type: 'DEBUFF', daysRemaining: 26, desc: '-10 Max HP' });
                agent.vitals.maxHp = Math.max(30, agent.vitals.maxHp - 10);
            }
        });
    },

    applySituationalStatus(agentId, effectId, daysRemaining = 14) {
        const agent = this.agents.get(agentId);
        if (!agent || !agent.alive) return false;
        const id = String(effectId || '').toUpperCase();
        if ((id === 'FREEZING' || id === 'HYPOTHERMIA') && agent.birthright?.coldImmune) return false;
        agent.statusEffects ??= [];
        const existing = agent.statusEffects.find(e => e.id === id);
        if (existing) {
            existing.daysRemaining = Math.max(existing.daysRemaining, daysRemaining);
        } else {
            agent.statusEffects.push({
                id,
                name: id === 'STARVING' ? 'Starving' : (id === 'FREEZING' ? 'Freezing' : id),
                type: 'SITUATIONAL_PRESSURE',
                daysRemaining,
                desc: id === 'STARVING' ? 'Metabolic caloric collapse' : 'Sub-zero White Void frost exposure'
            });
        }
        return true;
    },

    evaluateActorDeath(agentId, lethalCause = 'STARVING') {
        const agent = this.agents.get(agentId);
        if (!agent || !agent.alive) return { died: false };
        const day = rootScope.EngineParams?.worldDay || 1;
        const causeUpper = String(lethalCause || '').toUpperCase();
        const effects = agent.statusEffects || [];

        const hasStarving = effects.some(e => e.id === 'STARVING' || e.id === 'FAMINE_SCARRED') || (agent.vitals?.hunger !== undefined && agent.vitals.hunger <= 0);
        const hasFreezing = effects.some(e => e.id === 'FREEZING' || e.id === 'HYPOTHERMIA') || (!agent.birthright?.coldImmune && agent.vitals?.temp !== undefined && agent.vitals.temp <= 0);
        const killedByStarveOrFreeze = causeUpper.includes('STARV') || causeUpper.includes('FREEZ') || causeUpper.includes('FROST') || causeUpper.includes('COLD') || causeUpper.includes('FAMINE');

        agent.alive = false;
        agent.vitals.hp = 0;

        const dualPressureCollision = hasStarving && hasFreezing && killedByStarveOrFreeze;

        if (dualPressureCollision) {
            const candidate = {
                formerAgentId: agent.id,
                formerName: agent.name,
                houseId: agent.assignedHouseId || CampaignManager?.state?.house?.houseId || 'House Terminus',
                deathDay: day,
                lethalTrigger: causeUpper,
                scheduledRebirthShiftDay: Math.ceil((day + 1) / 14) * 14,
                significance: agent.significance || 20
            };
            this.feralWendigoQueue.push(candidate);
            CrucibleNarrativeEngine.processActorDeath({
                id: agent.id,
                name: agent.name,
                cause: `Perished from ${causeUpper} while simultaneously Starving and Freezing (Marked for Feral Wendigo Rebirth on next Shift)`
            });
            rootScope.EventBus?.emit('FERAL_WENDIGO_CANDIDATE_QUEUED', candidate);
            return {
                died: true,
                queuedForFeralWendigo: true,
                candidate,
                message: `❄️🩸 [SITUATIONAL PRESSURE COLLISION] ${agent.name} succumbed to ${causeUpper} while both STARVING and FREEZING. Their corpse has crystallized in the frost — they will rise as a Feral Wendigo on the next Shift!`
            };
        }

        CrucibleNarrativeEngine.processActorDeath({
            id: agent.id,
            name: agent.name,
            cause: lethalCause
        });
        return {
            died: true,
            queuedForFeralWendigo: false,
            message: `💀 ${agent.name} perished from ${lethalCause}.`
        };
    },

    processShiftWendigoRebirths(day = 14) {
        if (!this.feralWendigoQueue || this.feralWendigoQueue.length === 0) return [];
        const newlyRisen = [];
        const batch = [...this.feralWendigoQueue];
        this.feralWendigoQueue = [];

        batch.forEach(can => {
            const feral = {
                id: `feral_wendigo_${can.formerAgentId}_${day}`,
                name: `Feral Wendigo (${can.formerName})`,
                formerAgentId: can.formerAgentId,
                formerName: can.formerName,
                originHouse: can.houseId,
                risenDay: day,
                type: 'FERAL_WENDIGO',
                isFeral: true,
                isSentient: false,
                hungerLevel: 100,
                threatPower: Math.round(35 + (can.significance || 20) * 0.8)
            };
            this.spawnedFeralWendigos.push(feral);
            newlyRisen.push(feral);

            LogDispatchManager.dispatches.unshift({
                id: `wendigo_rise_${day}_${can.formerAgentId}`,
                day,
                type: 'VOID HORROR ALERT',
                sender: 'Perimeter Watchtower',
                title: `Feral Wendigo Risen from the Shift: ${can.formerName}`,
                body: `During the 14-day Shift reconfiguration, the frozen, starved corpse of ${can.formerName} collapsed spatially and rose from the White Void as a shrieking Feral Wendigo (Threat: ${feral.threatPower}) stalking the ${can.houseId} perimeter!`,
                read: false
            });
            rootScope.EventBus?.emit('FERAL_WENDIGO_RISEN', feral);
        });

        if (newlyRisen.length > 0 && rootScope.CrisisEngine) {
            rootScope.CrisisEngine.volatilityIndex = Math.min(100, (rootScope.CrisisEngine.volatilityIndex || 0) + Math.min(15, newlyRisen.length * 8));
        }
        return newlyRisen;
    },

    RUNIC_CARVING_TIERS: {
        1: { tier: 1, title: 'Tier I: Bone Needles & Iron Awls', tool: 'Bone Needles & Iron Awls', fuelCost: 10, resCost: 12, sealCost: 0, lifespanBonus: 95, statBonus: 1.0, hpBonus: 15, failureHazard: 0.10 },
        2: { tier: 2, title: 'Tier II: Runic Chisels', tool: 'Runic Chisels', fuelCost: 12, resCost: 16, sealCost: 0, lifespanBonus: 145, statBonus: 1.4, hpBonus: 20, failureHazard: 0.14 },
        3: { tier: 3, title: 'Tier III: Silver Inlay Carvers (300 Guardian)', tool: 'Silver Inlay Carvers', fuelCost: 15, resCost: 22, sealCost: 0, lifespanBonus: 260, statBonus: 2.0, hpBonus: 35, failureHazard: 0.18 },
        4: { tier: 4, title: 'Tier IV: Fuel-Etched Instruments (The Apex Phantom)', tool: 'Fuel-Etched Instruments', fuelCost: 20, resCost: 35, sealCost: 1, lifespanBonus: 450, statBonus: 2.8, hpBonus: 50, failureHazard: 0.22, unlocksWarp: true },
        5: { tier: 5, title: 'Tier V: Anchor Resonance Tools', tool: 'Anchor Resonance Tools', fuelCost: 24, resCost: 48, sealCost: 2, lifespanBonus: 675, statBonus: 3.6, hpBonus: 65, failureHazard: 0.26 },
        6: { tier: 6, title: 'Tier VI: Chronal Engravers (Great Ascendant)', tool: 'Chronal Engravers', fuelCost: 28, resCost: 65, sealCost: 3, lifespanBonus: 900, statBonus: 4.5, hpBonus: 85, failureHazard: 0.30 },
        7: { tier: 7, title: 'Tier VII: Living Rune Implements (Near-Perfect)', tool: 'Living Rune Implements', fuelCost: 34, resCost: 85, sealCost: 4, lifespanBonus: 1000, statBonus: 5.5, hpBonus: 110, failureHazard: 0.35 },
        8: { tier: 8, title: 'Tier VIII: Pre-Fracture Ascension Instruments (4,936y Max)', tool: 'Pre-Fracture Ascension Instruments', fuelCost: 42, resCost: 115, sealCost: 6, lifespanBonus: 1100, statBonus: 7.0, hpBonus: 150, failureHazard: 0.40 }
    },

    cultivateTerminusRunic(agentId, houseState = null) {
        const agent = this.agents.get(agentId);
        if (!agent || !agent.alive) return { success: false, message: "Agent invalid or deceased." };
        const fe = rootScope.FacilityEngine;
        const cm = rootScope.CampaignManager;
        const h = houseState || cm?.state?.house || {};
        const syn = cm?.state?.syndicate || {};
        const sov = cm?.state?.sovereign || {};
        const isSov = cm?.campaignMode === 'SOVEREIGN';
        const isSyn = cm?.campaignMode === 'SYNDICATE';

        agent.cultivation ??= {
            stage: 0, maxTier: 8, toolUsed: 'Uninscribed Flesh',
            bodySites: { neck: 0, chest: 0, leftArm: 0, rightArm: 0, leftLeg: 0, rightLeg: 0 },
            inscriptionsCount: 0, currentMasteryPool: 35, preservedMastery: 0,
            potentialRemaining: 100, foundationPurity: 100, foundationFireDays: 0,
            naturalLifespanYears: 311, bonusLifespanYears: 0, isCultivatedGuardian: false, causalCombatWarp: false
        };

        const currentStage = agent.cultivation.stage || 0;
        if (currentStage >= 8) {
            return { success: false, message: `${agent.name} has already completed all 8 Tiers (48/48 Body Rune Inscriptions — 4,936-Year Max Lifespan achieved!).` };
        }
        const nextTier = currentStage + 1;
        const cfg = this.RUNIC_CARVING_TIERS[nextTier];

        if (nextTier >= 4) {
            if (!fe?.facilities?.runic_carving_facility?.unlocked) {
                return {
                    success: false,
                    message: `🔒 Tier ${nextTier} Runic Body-Carving requires the End-Game Facility [🪡 Runic Body-Carving Scriptorium (Tiers IV–VIII)]. Construct it in Base Upgrades first!`
                };
            }
            if ((fe?.chronoSeals || 0) < cfg.sealCost) {
                return {
                    success: false,
                    sealCost: cfg.sealCost,
                    message: `💎 [PREMIUM BREAKTHROUGH GATE] Tier ${nextTier} (${cfg.title}) requires ${cfg.sealCost} Royal Chrono-Seal(s) as a chronal stabilizing catalyst (You have ${fe?.chronoSeals || 0}/${cfg.sealCost}💎).`
                };
            }
        }

        const availFuel = isSyn ? (syn.contrabandResin ?? 45) : (isSov ? Math.floor((sov.significanceHarvested || 0) / 10) : (h.barrierFuelUnits ?? 28));
        const reqFuel = nextTier <= 3 ? 10 : cfg.fuelCost;
        const reqRes = nextTier <= 3 ? Math.min(fe?.settlementResources || 0, cfg.resCost) : cfg.resCost;

        if (availFuel < reqFuel) {
            return { success: false, message: `Insufficient refined Barrier Fuel / Essence (${availFuel}/${reqFuel}u required for ${cfg.title}).` };
        }
        if (nextTier >= 4 && (fe?.settlementResources || 0) < reqRes) {
            return { success: false, message: `Insufficient Settlement Resources (${fe?.settlementResources || 0}/${reqRes}u required for ${cfg.title}).` };
        }

        if (isSyn) syn.contrabandResin -= reqFuel;
        else if (isSov) sov.significanceHarvested = Math.max(0, (sov.significanceHarvested || 0) - reqFuel * 10);
        else h.barrierFuelUnits = Math.max(0, (h.barrierFuelUnits || 0) - reqFuel);

        if (fe && reqRes > 0) fe.settlementResources = Math.max(0, fe.settlementResources - reqRes);
        if (fe && cfg.sealCost > 0) fe.chronoSeals = Math.max(0, fe.chronoSeals - cfg.sealCost);
        const totalSkills = Object.values(agent.skills || {}).reduce((acc, v) => acc + Number(v || 2), 0);
        const skillMasteryRatio = Math.min(1.0, (totalSkills + (agent.cultivation.currentMasteryPool || 30)) / (45 + nextTier * 12));
        const qualityRoll = Math.min(1.0, 0.55 + skillMasteryRatio * 0.45);
        const qualityLabels = ['Poor', 'Common', 'Fine', 'Superior', 'Exceptional', 'Legendary'];
        const runeQuality = qualityLabels[Math.min(5, Math.floor(qualityRoll * 5.99))];

        const potentialSquandered = skillMasteryRatio < 0.75 ? Math.round((1 - skillMasteryRatio) * 18) : 3;
        agent.cultivation.potentialRemaining = Math.max(10, (agent.cultivation.potentialRemaining ?? 100) - potentialSquandered);
        agent.cultivation.foundationPurity = Math.round(((agent.cultivation.foundationPurity ?? 100) * 0.65) + (qualityRoll * 100 * 0.35));
        const preservedGain = Math.max(4, Math.round((agent.cultivation.currentMasteryPool || 30) * qualityRoll));
        agent.cultivation.preservedMastery = (agent.cultivation.preservedMastery || 0) + preservedGain;
        agent.cultivation.currentMasteryPool = 10;

        agent.cultivation.stage = nextTier;
        agent.cultivation.toolUsed = cfg.tool;
        agent.cultivation.inscriptionsCount = nextTier * 6;
        agent.cultivation.bodySites = {
            neck: nextTier, chest: nextTier, leftArm: nextTier, rightArm: nextTier, leftLeg: nextTier, rightLeg: nextTier
        };

        const purityMult = Math.max(0.6, agent.cultivation.foundationPurity / 100);
        const addedYears = Math.round(cfg.lifespanBonus * purityMult);
        agent.cultivation.bonusLifespanYears = (agent.cultivation.bonusLifespanYears || 0) + addedYears;
        agent.cultivation.foundationFireDays = 14;

        const sb = Number((cfg.statBonus * purityMult).toFixed(2));
        agent.skills.strength = Number((agent.skills.strength + sb).toFixed(2));
        agent.skills.toughness = Number((agent.skills.toughness + sb).toFixed(2));
        agent.skills.meleeAtt = Number((agent.skills.meleeAtt + sb).toFixed(2));
        agent.skills.meleeDef = Number((agent.skills.meleeDef + sb).toFixed(2));
        agent.skills.survival = Number((agent.skills.survival + sb * 0.8).toFixed(2));
        agent.vitals.maxHp += cfg.hpBonus;
        agent.vitals.hp = agent.vitals.maxHp;
        agent.vitals.poise = 100;
        agent.significance = (agent.significance || 20) + 25 * nextTier;

        if (nextTier >= 3) {
            agent.cultivation.isCultivatedGuardian = true;
            agent.career.rank = nextTier >= 8 ? 'Pre-Fracture Ascendant (4,936y)' : (nextTier >= 6 ? 'Great Ascendant' : (nextTier >= 4 ? 'Apex Phantom' : 'Guardian of the 300'));
        }
        if (cfg.unlocksWarp || nextTier >= 4) {
            agent.cultivation.causalCombatWarp = true;
        }

        agent.statusEffects = (agent.statusEffects || []).filter(e => e.id !== 'FOUNDATION_FIRE');
        agent.statusEffects.push({
            id: 'FOUNDATION_FIRE',
            name: `Foundation Fire (Tier ${nextTier} Surge)`,
            type: 'SURGE',
            daysRemaining: 14,
            desc: '+200% preserved discipline effectiveness ("The body celebrates before it pays")'
        });

        const totalLifespan = (agent.cultivation.naturalLifespanYears || 311) + agent.cultivation.bonusLifespanYears;
        const sealNote = cfg.sealCost > 0 ? `, -${cfg.sealCost}💎 Chrono-Seal(s)` : '';
        const trapNote = potentialSquandered >= 10
            ? ` ⚠️ [CULTIVATION TRAP] Hurried ascension squandered -${potentialSquandered}% Lifetime Potential (Purity: ${agent.cultivation.foundationPurity}%)!`
            : ` ✨ [HIGH PURITY FOUNDATION: ${agent.cultivation.foundationPurity}%] Preserved +${preservedGain} Mastery!`;

        const msg = `🪡🔥 [RUNIC BODY-CARVING TIER ${nextTier}/8 — ${cfg.title.toUpperCase()}] Engraved 6 Body Sites (${agent.cultivation.inscriptionsCount}/48 Runes | Quality: ${runeQuality}) on ${agent.name} using [${cfg.tool}] (-${reqFuel}u Fuel, -${reqRes}r${sealNote}). Lifespan extended to ${totalLifespan} Years (+${addedYears}y). Foundation Fire ignited!${trapNote}`;
        rootScope.EventBus?.emit('UI_LOG', msg);
        return { success: true, tier: nextTier, runeQuality, totalLifespan, agent, message: msg };
    },

    recruitCounter: 0,

    recruitFactionUnit(archetype = 'WARDEN') {
        const arch = String(archetype || 'WARDEN').toUpperCase();
        const mode = (rootScope.CampaignManager?.campaignMode || 'HOUSE').toUpperCase();
        const isSov = mode === 'SOVEREIGN';
        const fe = rootScope.FacilityEngine;
        const sov = rootScope.CampaignManager?.state?.sovereign;
        const barracksLv = fe?.facilities?.guard_barracks?.unlocked ? (fe.facilities.guard_barracks.level || 1) : 0;
        const trainingGroundsLv = fe?.facilities?.training_grounds?.unlocked ? (fe.facilities.training_grounds.level || 1) : 0;
        const maxRoster = isSov ? 8 : (6 + barracksLv * 3 + trainingGroundsLv * 2);
        const livingCount = Array.from(this.agents.values()).filter(a => a.alive).length;

        if (livingCount >= maxRoster) {
            return { success: false, message: `Garrison capacity reached (${livingCount}/${maxRoster}). Construct or upgrade [Garrison Barracks] or [Forward Recon Training Grounds] to expand capacity!` };
        }

        const unitCost = isSov ? 120 : Math.max(4, 7 - barracksLv);
        if (isSov) {
            if ((sov?.significanceHarvested || 0) < unitCost) {
                return { success: false, message: `Insufficient Historical Weight (${sov?.significanceHarvested || 0}/${unitCost}W) to awaken a Frost-Thrall.` };
            }
            sov.significanceHarvested -= unitCost;
        } else {
            if ((fe?.settlementResources || 0) < unitCost) {
                return { success: false, message: `Insufficient Settlement Resources (${fe?.settlementResources || 0}/${unitCost}u) to recruit a ${arch} unit.` };
            }
            fe.settlementResources -= unitCost;
            if (fe.villageGuardsCurrent < fe.villageGuardsMaxThreshold) {
                fe.villageGuardsCurrent = Math.min(fe.villageGuardsMaxThreshold, fe.villageGuardsCurrent + 2);
            }
        }

        this.recruitCounter = (this.recruitCounter || 0) + 1;
        const id = `agt_rec_${this.recruitCounter}_${Date.now().toString().slice(-3)}`;
        const namePools = {
            WARDEN: ['Shield-Warden Torin', 'Brazier-Guard Halvar', 'Chain-Keeper Brenna', 'Iron-Vow Derrick', 'Gate-Warden Sera'],
            SCOUT: ['Mist-Runner Vance', 'Outrider Sylvi', 'Pathfinder Corin', 'Bracken-Stalker Joren', 'Silt-Tracker Lyra'],
            SCRIBE: ['Vellum-Scribe Aldous', 'Assessor Mirabel', 'Cipher-Clerk Oren', 'Rune-Auditor Talia'],
            ENFORCER: ['Sluice-Bruiser Gath', 'Lock-Cutter Riven', 'Toll-Hound Mara', 'Smuggler Dax'],
            PREDATOR: ['Frost-Stalker Kraal', 'Bone-Hound Vex', 'Marrow-Render Shy', 'Pale-Thrall Vor']
        };
        const pool = namePools[arch] || namePools.WARDEN;
        const baseName = pool[(this.recruitCounter + livingCount) % pool.length];
        const newAgent = this.createAgent(id, `${baseName} #${this.recruitCounter}`, isSov ? 'PREDATOR' : arch);
        newAgent.assignedHouseId = rootScope.CampaignManager?.state?.house?.houseId || mode;

        if (barracksLv > 0 || trainingGroundsLv > 0) {
            newAgent.skills.meleeAtt = Number((newAgent.skills.meleeAtt + barracksLv * 0.5 + trainingGroundsLv * 0.5).toFixed(1));
            newAgent.skills.meleeDef = Number((newAgent.skills.meleeDef + barracksLv * 0.5 + trainingGroundsLv * 0.4).toFixed(1));
            newAgent.skills.survival = Number((newAgent.skills.survival + trainingGroundsLv * 0.5).toFixed(1));
            newAgent.vitals.maxHp += barracksLv * 8 + trainingGroundsLv * 6;
            newAgent.vitals.hp = newAgent.vitals.maxHp;
        }
        if (trainingGroundsLv > 0) {
            const defaultQueue = arch === 'SCOUT' ? ['STEALTH', 'SURVIVAL', 'DODGE'] : (arch === 'SCRIBE' ? ['LORE', 'SURVIVAL'] : ['MELEE_ATT', 'TOUGHNESS', 'MELEE_DEF']);
            this.queueAgentTraining(newAgent.id, defaultQueue);
        }

        const costLabel = isSov ? `-${unitCost}W Historical Weight` : `-${unitCost}u Resources (+2 Village Guards)`;
        const msg = `➕ [UNIT RECRUITED] Mustered ${newAgent.name} (${newAgent.career?.rank} ${newAgent.career?.id.toUpperCase()} | Birthright: ${newAgent.birthright?.title}) into active roster (${costLabel}).`;
        rootScope.LogDispatchManager?.dispatches?.unshift({
            id: `rec_${Date.now()}`,
            day: rootScope.EngineParams?.worldDay || 1,
            type: 'GARRISON MUSTER ROLL',
            sender: 'Garrison Muster Master',
            title: `Recruited ${newAgent.name} (${arch})`,
            body: msg,
            read: false
        });
        return { success: true, agent: newAgent, message: msg };
    },

    buyArmoryGear(itemId) {
        const fe = rootScope.FacilityEngine;
        if (!fe?.facilities?.armory_market?.unlocked) {
            return { success: false, message: "Armory Exchange locked! Construct the [Armory & Weaponry Exchange Market] in Base Upgrades & Facilities first." };
        }
        const item = SQUAD_ARMORY_CATALOG[itemId];
        if (!item) return { success: false, message: `Unknown gear item: ${itemId}` };
        const marketLv = fe.facilities.armory_market.level || 1;
        const discount = Math.max(0, marketLv - 1);
        const price = Math.max(4, (item.buyPrice || 10) - discount);

        if (fe.settlementResources < price) {
            return { success: false, message: `Insufficient Settlement Resources (${fe.settlementResources}/${price}u) to purchase [${item.name}].` };
        }
        fe.settlementResources -= price;
        this.squadArmoryStock.push(item.id);
        const msg = `🛒 [ARMORY MARKET PURCHASE] Bought [${item.name}] (${item.desc}) for -${price}u Settlement Resources. Added to Squad Armory stock!`;
        return { success: true, item, price, message: msg };
    },

    sellArmoryGear(itemId = null) {
        const fe = rootScope.FacilityEngine;
        if (!fe?.facilities?.armory_market?.unlocked) {
            return { success: false, message: "Armory Exchange locked! Construct the [Armory & Weaponry Exchange Market] first." };
        }
        const targetId = itemId || this.squadArmoryStock[0];
        if (!targetId) return { success: false, message: "No unequipped gear in Squad Armory stock to sell." };
        const idx = this.squadArmoryStock.indexOf(targetId);
        if (idx < 0) return { success: false, message: `Item [${targetId}] is not in unequipped armory stock.` };

        this.squadArmoryStock.splice(idx, 1);
        const item = SQUAD_ARMORY_CATALOG[targetId] || { name: targetId, sellPrice: 6 };
        const marketLv = fe.facilities.armory_market.level || 1;
        const payout = (item.sellPrice || 6) + Math.max(0, marketLv - 1);
        fe.settlementResources += payout;
        const msg = `💰 [ARMORY MARKET SALE] Sold [${item.name}] at the Weaponry Exchange for +${payout}u Settlement Resources.`;
        return { success: true, item, payout, message: msg };
    },

    assignGearToAgent(agentId, itemId) {
        const agent = this.agents.get(agentId);
        const item = SQUAD_ARMORY_CATALOG[itemId];
        if (!agent || !agent.alive) return { success: false, message: "Agent invalid or deceased." };
        if (!item) return { success: false, message: `Unknown gear item: ${itemId}` };

        agent.equipment = agent.equipment || { weapon: null, armor: null, trinket: null };
        const prevItem = agent.equipment[item.slot];
        if (prevItem) {
            this._removeGearBonuses(agent, prevItem);
            this.squadArmoryStock.push(prevItem.id);
        }

        const stockIdx = this.squadArmoryStock.indexOf(itemId);
        if (stockIdx >= 0) this.squadArmoryStock.splice(stockIdx, 1);

        agent.equipment[item.slot] = { ...item };
        this._applyGearBonuses(agent, item);
        this.syncAgentEquipmentToTacticalBlips(agent);
        return { success: true, agent, item, message: `Equipped [${item.name}] (${item.desc}) on ${agent.name}.` };
    },

    equipItem(agentId, slotId = null, itemOrId = null) {
        const agent = this.agents.get(agentId);
        if (!agent || !agent.alive) return { success: false, message: "Agent invalid or deceased." };
        agent.equipment = agent.equipment || { weapon: null, armor: null, trinket: null };

        if (!itemOrId) {
            const slot = slotId || 'armor';
            const prev = agent.equipment[slot];
            if (prev) {
                this._removeGearBonuses(agent, prev);
                agent.equipment[slot] = null;
            }
            this.syncAgentEquipmentToTacticalBlips(agent);
            return { success: true, agent, item: null, slot, message: `Unequipped ${slot} on ${agent.name} (bare survivor layer).` };
        }

        const item = typeof itemOrId === 'string' ? SQUAD_ARMORY_CATALOG[itemOrId] : itemOrId;
        if (!item) return { success: false, message: `Unknown gear item: ${itemOrId}` };
        const slot = slotId || item.slot || 'weapon';
        const prevItem = agent.equipment[slot];
        if (prevItem) this._removeGearBonuses(agent, prevItem);
        const equipped = { ...item, slot };
        equipped.spriteOverlay = ProceduralGearSpriteGenerator.generateGearSprite(equipped, 'S', 'IDLE');
        agent.equipment[slot] = equipped;
        this._applyGearBonuses(agent, equipped);
        this.syncAgentEquipmentToTacticalBlips(agent);
        return { success: true, agent, item: equipped, slot, message: `🛡️ Equipped [${equipped.name}] on ${agent.name} (${slot} paper-doll layer updated).` };
    },

    syncAgentEquipmentToTacticalBlips(agent) {
        const ltm = rootScope.ForestOverworldEngine?.localTacticalMap;
        if (!ltm || !Array.isArray(ltm.squadBlips) || !agent) return;
        for (const b of ltm.squadBlips) {
            if (b.agentId === agent.id) {
                b.equipment = { ...(agent.equipment || { weapon: null, armor: null, trinket: null }) };
                b.maxHp = agent.vitals?.maxHp || b.maxHp;
                b.hp = Math.min(b.maxHp, b.hp || b.maxHp);
            }
        }
    },

    giveGearToSquadAutoSort(itemId = null) {
        const chosenId = itemId || this.squadArmoryStock[0] || 'ironwood_spear';
        const item = SQUAD_ARMORY_CATALOG[chosenId];
        if (!item) return { success: false, message: "No gear available to issue." };

        const living = Array.from(this.agents.values()).filter(a => a.alive);
        if (living.length === 0) return { success: false, message: "No living squad members." };

        living.sort((a, b) => {
            const aEmpty = !a.equipment?.[item.slot] ? 50 : 0;
            const bEmpty = !b.equipment?.[item.slot] ? 50 : 0;
            const aRole = a.career?.id === item.preferredRole ? 25 : 0;
            const bRole = b.career?.id === item.preferredRole ? 25 : 0;
            return (bEmpty + bRole) - (aEmpty + aRole);
        });

        const recipient = living[0];
        const res = this.assignGearToAgent(recipient.id, chosenId);
        return {
            ...res,
            message: `ðŸŽ’ [SQUAD AUTO-SORT] Squad sorted [${item.name}] to ${recipient.name} (${recipient.career?.rank} ${recipient.career?.id}) â€” ${item.desc}.`
        };
    },

    _applyGearBonuses(agent, item) {
        const b = item.bonuses || {};
        Object.entries(b).forEach(([k, val]) => {
            if (agent.skills[k] !== undefined) agent.skills[k] += val;
            else if (agent.vitals[k] !== undefined) {
                agent.vitals[k] += val;
                if (k === 'maxHp') agent.vitals.hp += val;
            }
        });
    },

    _removeGearBonuses(agent, item) {
        const b = item.bonuses || {};
        Object.entries(b).forEach(([k, val]) => {
            if (agent.skills[k] !== undefined) agent.skills[k] = Math.max(1, agent.skills[k] - val);
            else if (agent.vitals[k] !== undefined) {
                agent.vitals[k] = Math.max(10, agent.vitals[k] - val);
            }
        });
    },

    formatAgentStatSheet(agentId, viewerIsHost = rootScope.HostVisibilityController?.isHost ?? true) {
        const a = this.agents.get(agentId);
        if (!a) return `No squad member found for ID: ${agentId}`;
        const eq = a.equipment || {};
        const sk = a.skills || {};
        const vt = a.vitals || {};
        const rf = a.reflexes || {};
        return [
            `================================================================================`,
            `ðŸ›¡ï¸ SQUAD MEMBER CHARACTER STAT SHEET: ${a.name.toUpperCase()} (${a.id})`,
            `================================================================================`,
            `Role / Rank:     ${a.career?.rank || 'Novice'} ${(a.career?.id || 'scout').toUpperCase()} | House/Faction: ${a.assignedHouseId}`,
            `Birthright:      [${a.birthright?.title || 'None'}] â€” ${a.birthright?.desc || ''}`,
            `Shift Birthday:  Day ${a.firstShiftSurvivedDay} AF (Shifts Endured: ${a.shiftsSurvived || 0}) | Significance: ${a.significance}`,
            `Cultivation:     Stage ${a.cultivation?.stage || 0}/3 ${a.cultivation?.isCultivatedGuardian ? 'â˜… IMMORTAL 300 GUARDIAN (+500y)' : '(Mortal)'}`,
            `Current Stance:  [${a.operatingStance?.mode || 'IDLE'}${a.operatingStance?.discipline ? ': ' + a.operatingStance.discipline : ''}]`,
            ``,
            `â”€â”€â”€ â¤ï¸ VITALS & REFLEXES â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€`,
            `  â€¢ HP: ${vt.hp}/${vt.maxHp} | Stamina: ${vt.stamina}/100 | Poise: ${vt.poise.toFixed ? vt.poise.toFixed(0) : vt.poise}/100 | Hunger: ${vt.hunger}%`,
            `  â€¢ Shock: ${rf.shock}% | Adrenaline: ${rf.adrenaline}% | Exhaustion: ${rf.exhaustion}%`,
            ``,
            `â”€â”€â”€ âš”ï¸ EQUIPPED GEAR & LOADOUT â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€`,
            `  â€¢ Weapon:  ${eq.weapon ? `${eq.weapon.name} (${eq.weapon.desc})` : '[Empty â€” Standard Issue]'}`,
            `  â€¢ Armor:   ${eq.armor ? `${eq.armor.name} (${eq.armor.desc})` : '[Empty â€” Cloth Tunic]'}`,
            `  â€¢ Trinket: ${eq.trinket ? `${eq.trinket.name} (${eq.trinket.desc})` : '[Empty â€” None]'}`,
            ``,
            `â”€â”€â”€ ðŸ“Š COMBAT & SURVIVAL ATTRIBUTES â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€`,
            `================================================================================`,
            `[GARRISON STAT SHEET] ${(viewerIsHost && a.voidTaint > 0 && rootScope.VoidTouchedRegistry) ? rootScope.VoidTouchedRegistry.fractureAgentName(a.name, a.voidTaint, true) : a.name.toUpperCase()} (${a.id})${a.isDoubleAgent ? ' [TURNED DOUBLE AGENT]' : ''}`,
            `================================================================================`,
            `Role / Rank:     ${a.career?.rank || 'Novice'} ${(a.career?.id || 'scout').toUpperCase()} | House/Faction: ${a.assignedHouseId}`,
            `Birthright:      [${a.birthright?.title || 'None'}] - ${a.birthright?.desc || ''}`,
            `Shift Birthday:  Day ${a.firstShiftSurvivedDay} AF (Shifts Endured: ${a.shiftsSurvived || 0}) | Significance: ${a.significance}`,
            `Runic Carving:   Tier ${a.cultivation?.stage || 0}/8 (${a.cultivation?.inscriptionsCount || 0}/48 Body Runes | Tool: ${a.cultivation?.toolUsed || 'Uninscribed'})`,
            `Mastery & Life:  Current Mastery: ${a.cultivation?.currentMasteryPool || 25} | Preserved: ${a.cultivation?.preservedMastery || 0} | Potential: ${a.cultivation?.potentialRemaining ?? 100}% | Purity: ${a.cultivation?.foundationPurity ?? 100}% | Lifespan: ${(a.cultivation?.naturalLifespanYears || 311) + (a.cultivation?.bonusLifespanYears || 0)}y / 4,936y`,
            `Void-Taint:      ${(viewerIsHost && a.voidTaint > 0) ? `[${(a.voidTaint * 100).toFixed(1)}% FRACTAL BLOOM] ${a.voidTaint >= 0.65 ? '░░▓█ DATA CORRUPTION CRITICAL █▓░░' : '◈ WEIBULL POWER-SPIKE ACTIVE'}` : '[0.0% Nominal]'}`,
            `Current Stance:  [${a.operatingStance?.mode || 'IDLE'}${a.operatingStance?.discipline ? ': ' + a.operatingStance.discipline : ''}]`,
            `Crucible Scars:  ${(a.scars || []).map(s => s.scar || s).join('; ') || 'None Recorded'}`,
            ``,
            `--- VITALS & REFLEXES ----------------------------------------------------------`,
            `  * HP: ${vt.hp}/${vt.maxHp} | Stamina: ${vt.stamina}/100 | Poise: ${vt.poise.toFixed ? vt.poise.toFixed(0) : vt.poise}/100 | Hunger: ${vt.hunger}%`,
            `  * Shock: ${rf.shock}% | Adrenaline: ${rf.adrenaline}% | Exhaustion: ${rf.exhaustion}%`,
            ``,
            `--- EQUIPPED GEAR & LOADOUT ----------------------------------------------------`,
            `  * Weapon:  ${eq.weapon ? `${eq.weapon.name} (${eq.weapon.desc})` : '[Empty - Standard Issue]'}`,
            `  * Armor:   ${eq.armor ? `${eq.armor.name} (${eq.armor.desc})` : '[Empty - Cloth Tunic]'}`,
            `  * Trinket: ${eq.trinket ? `${eq.trinket.name} (${eq.trinket.desc})` : '[Empty - None]'}`,
            ``,
            `--- COMBAT & SURVIVAL ATTRIBUTES -----------------------------------------------`,
            `  * Strength:  ${Number(sk.strength).toFixed(1).padStart(4, ' ')}   | Melee Att: ${Number(sk.meleeAtt).toFixed(1).padStart(4, ' ')}   | Stealth:  ${Number(sk.stealth).toFixed(1).padStart(4, ' ')}`,
            `  * Toughness: ${Number(sk.toughness).toFixed(1).padStart(4, ' ')}   | Melee Def: ${Number(sk.meleeDef).toFixed(1).padStart(4, ' ')}   | Lore:     ${Number(sk.lore).toFixed(1).padStart(4, ' ')}`,
            `  * Athletics: ${Number(sk.athletics).toFixed(1).padStart(4, ' ')}   | Dodge:     ${Number(sk.dodge).toFixed(1).padStart(4, ' ')}   | Survival: ${Number(sk.survival).toFixed(1).padStart(4, ' ')}`,
            `================================================================================`
        ].join('\n');
    }
};
rootScope.AgentRosterManager = AgentRosterManager;

// ============================================================================
// 2. LOG DISPATCH MANAGER
// ============================================================================
const LogDispatchManager = rootScope.LogDispatchManager || {
    dispatches: [],
    unreadCount: 0,

    init() {
        rootScope.EventBus?.on('ENTITY_DIED', (data) => this.recordDeathNotice(data));
    },

    generateDailyDispatches(worldDay, campaignMode = 'HOUSE', state = {}) {
        const newItems = [];
        const shiftCountdown = 14 - (worldDay % 14);
        const warBoard = rootScope.CampaignManager?.getWarBoard?.() || [];
        const hostileCandidates = warBoard.filter(w => w.status === 'WAR_PREP' || w.status === 'SKIRMISH' || w.status === 'COVERT');
        const hostileHouse = hostileCandidates[worldDay % Math.max(1, hostileCandidates.length)] || warBoard[worldDay % Math.max(1, warBoard.length)] || { name: 'House Cull', power: 62, status: 'WAR_PREP', monopoly: 'Cardiac Catalysts' };
        const aliveAgents = Array.from(AgentRosterManager.agents.values()).filter(a => a.alive);
        const scoutSender = aliveAgents[worldDay % Math.max(1, aliveAgents.length)]?.name || 'Sergeant Kaelen, 3rd Horizon Watch';
        const activeExps = rootScope.ExpeditionEngine?.activeExpeditions || [];
        const recentCollision = rootScope.ProceduralCollisionEngine?.collisionHistory?.[0];
        const fe = rootScope.FacilityEngine;
        const unlockedFacs = Object.values(fe?.facilities || {}).filter(f => f.unlocked);
        const activeFac = unlockedFacs[worldDay % Math.max(1, unlockedFacs.length)];

        if (shiftCountdown <= 3) {
            const milestoneSlip = 12 + (4 - shiftCountdown) * 9 + (worldDay % 7);
            newItems.push({
                id: `disp_${worldDay}_shift`,
                day: worldDay,
                type: 'URGENT SPATIAL TELEMETRY',
                sender: `Surveyor-Post ${(worldDay % 9) + 1} (${scoutSender})`,
                title: `Spatial Drift Warning — Shift in ${shiftCountdown} Days`,
                body: `Plumb-lines tilted ${(5 - shiftCountdown) * 1.5}° toward the Great Attractor. Milestone #${(worldDay % 14) + 1} slipped ${milestoneSlip} paces into the moss; chain tension at ${state.house?.chainsIntegrity ?? 100}%.`
            });
        }

        if (activeExps.length > 0) {
            const exp = activeExps[0];
            newItems.push({
                id: `disp_${worldDay}_field_${exp.id}`,
                day: worldDay,
                type: 'LIVE FIELD RUNNER',
                sender: `${exp.leadAgentName} (${exp.type})`,
                title: `En Route: ${exp.targetName} — Hour ${exp.hoursElapsed}/${exp.totalHours}h [${exp.status}]`,
                body: `Column marching (${exp.cargoIntegrity ?? 100}% Cargo, Def ${exp.squadDefense ?? 12} vs Hazard ${exp.hazardRating ?? 12}). Latest log: ${exp.logs[exp.logs.length - 1] || 'On trail.'}`
            });
        }

        if (campaignMode === 'HOUSE') {
            const h = state.house || {};
            if (h.barrierFuelUnits <= 12) {
                newItems.push({
                    id: `disp_${worldDay}_fuel`,
                    day: worldDay,
                    type: 'INSPECTION REPORT',
                    sender: `Basalt Brazier Overseer (${h.settlementName || "World's End Gate"})`,
                    title: `Barrier Pressure Fluctuation (${h.barrierFuelUnits} Units Left | Chains: ${h.chainsIntegrity}%)`,
                    body: `The violet rim above ${h.settlementName || 'the outer moat'} dropped ${18 - h.barrierFuelUnits} cubits overnight. Replenish ${h.monopoly || 'barrier fuel'} before the next Shift.`
                });
            } else {
                const trainingAgt = aliveAgents.find(a => a.operatingStance?.mode === 'TRAINING') || aliveAgents[0];
                const drillNote = trainingAgt?.operatingStance?.discipline
                    ? `${trainingAgt.name} drilled in ${trainingAgt.operatingStance.discipline} (Att ${Number(trainingAgt.skills.meleeAtt).toFixed(1)} / Surv ${Number(trainingAgt.skills.survival).toFixed(1)}).`
                    : `${scoutSender} inspected the 50-ton anchor capstans (${h.chainsIntegrity}% integrity).`;
                const facNote = activeFac ? `[${activeFac.name} Lv.${activeFac.level}] stocked ${fe?.settlementResources ?? 35}u resources.` : '';
                newItems.push({
                    id: `disp_${worldDay}_patrol`,
                    day: worldDay,
                    type: 'PATROL LOG',
                    sender: `${scoutSender} (${h.houseId || 'Garrison Watch'})`,
                    title: `${h.settlementName || 'Parish'} Watch — ${hostileHouse.name} [${hostileHouse.status} | Power ${hostileHouse.power}]`,
                    body: `${drillNote} Outriders tracked ${hostileHouse.name} (${hostileHouse.monopoly || 'monopoly'}) caravans near the boundary dike. ${facNote}`
                });
            }
        } else if (campaignMode === 'ORDER') {
            const o = state.order || {};
            newItems.push({
                id: `disp_${worldDay}_ocp`,
                day: worldDay,
                type: 'OCP FORM 12-B',
                sender: `${scoutSender} (Obsidian Citadel Protocol)`,
                title: `Containment Audit: Entropy at ${o.blindSpotEntropy ?? 12}% (${o.containedAnomalies ?? 4} Contained)`,
                body: `Tax-Exempt Shadow Directorate log: Cross-checked ${12000 + Math.floor(worldDay / 365)} AF parish rolls against ${hostileHouse.name} border traffic.`
            });
        } else if (campaignMode === 'DUNE') {
            const d = state.dune || {};
            newItems.push({
                id: `disp_${worldDay}_dune`,
                day: worldDay,
                type: 'PILOT LOG',
                sender: scoutSender,
                title: `Sounding Report: ${d.riverStreamline || 'Silt Veil'} (Drift: ${Number(d.driftDistanceKm || 0).toFixed(1)}km)`,
                body: `Subterranean current pulls inward toward the forest sinkhole. Cleaned water reserves stand at ${d.cleanedWaterStock ?? 80}u; mooring tether integrity holding at ${d.mooringTetherIntegrity ?? 100}%.`
            });
        } else if (campaignMode === 'SYNDICATE') {
            const syn = state.syndicate || {};
            newItems.push({
                id: `disp_${worldDay}_syn`,
                day: worldDay,
                type: 'SMUGGLER MANIFEST',
                sender: `${scoutSender} (${syn.baseSettlement || 'Gallows-Gate Sluices'})`,
                title: `Sluice Manifest: ${syn.contrabandResin ?? 45}u Resin | ${syn.gallowsTollCollected ?? 80}d Toll`,
                body: `Night skiffs slipped past ${hostileHouse.name} tariff cutters (${hostileHouse.status}) at lock #${(worldDay % 5) + 1}. Contraband resin stockpiles stand at ${syn.contrabandResin ?? 45} casks.`
            });
        } else if (campaignMode === 'PATRON') {
            const pat = state.patron || {};
            newItems.push({
                id: `disp_${worldDay}_patron`,
                day: worldDay,
                type: 'BROKER LEDGER',
                sender: scoutSender,
                title: `Arbitrage & Candidate Telemetry (Sig: ${pat.candidateSignificance ?? 25} | Truths: ${pat.verifiedTruths ?? 0})`,
                body: `Brokered ${hostileHouse.monopoly || 'monopoly goods'} across ${hostileHouse.name} toll-gates (+${fe?.settlementResources ?? 35}u Treasury). Candidate significance climbed to ${pat.candidateSignificance ?? 25}.`
            });
        } else {
            const sov = state.sovereign || {};
            newItems.push({
                id: `disp_${worldDay}_omen`,
                day: worldDay,
                type: 'OMEN RECORD',
                sender: 'Watchtower III (The Frost-Line)',
                title: `Tremor in the Deep Bedrock (Significance: ${sov.significanceHarvested ?? 0} | Heralds: ${sov.heraldsMutated ?? 0}/5)`,
                body: `The fifty-ton anchor links rang twice at midnight. Frost-Heralds stalk the ${hostileHouse.name} frontier (Power ${hostileHouse.power}) while ${sov.title || 'The Pale Sovereign'} broods across ${sov.yearsEndured ?? 0} endured years.`
            });
        }

        if (recentCollision && recentCollision.day === worldDay) {
            newItems.push({
                id: `disp_${worldDay}_col_${Date.now()}`,
                day: worldDay,
                type: 'SYSTEMIC PRESSURE COLLISION',
                sender: 'Archive Telemetry Loom',
                title: `Emergent Event: ${recentCollision.eventName}`,
                body: recentCollision.narrativeSummary || recentCollision.narrativeManifest?.proceduralDescription || `Pressure collision recorded across ${hostileHouse.name} sector.`
            });
        }

        newItems.forEach(item => {
            item.read = false;
            this.dispatches.unshift(item);
            this.unreadCount++;
            rootScope.EventBus?.emit('NEW_DISPATCH', item);
        });

        if (this.dispatches.length > 100) this.dispatches = this.dispatches.slice(0, 100);
    },

    recordDeathNotice(deathData) {
        const victim = deathData?.victim || deathData?.id || 'Unknown Traveler';
        const cause = deathData?.cause || 'perished in the fog';
        const day = rootScope.EngineParams?.worldDay || 0;
        const notice = {
            id: `coroner_${day}_${Date.now()}`,
            day,
            type: 'CORONER MEMORANDUM',
            sender: 'Parish Gravedigger & Bailiff',
            title: `Mortality Record: ${victim}`,
            body: `Remains recovered near boundary ditch. Cause noted: ${cause}. Possessions: 1 notched ash staff, 2 copper counters, woolen wraps, unaddressed letter. Interned beneath marked slate.`,
            read: false
        };
        this.dispatches.unshift(notice);
        this.unreadCount++;
    },

    getUnread() {
        return this.dispatches.filter(d => !d.read);
    },

    markAllRead() {
        this.dispatches.forEach(d => d.read = true);
        this.unreadCount = 0;
    }
};
LogDispatchManager.init();
rootScope.LogDispatchManager = LogDispatchManager;


// ============================================================================
// 3. CRUCIBLE NARRATIVE ENGINE
// ============================================================================
const CrucibleNarrativeEngine = rootScope.CrucibleNarrativeEngine || {
    crucibles: new Map(),
    biographies: new Map(),
    livingDossiers: new Map(),

    init() {
        rootScope.EventBus?.on('ENTITY_DIED', (data) => this.processActorDeath(data));
        rootScope.EventBus?.on('ENTITY_DEATH', (data) => this.processActorDeath(data));
        rootScope.EventBus?.on('CRUCIBLE_TRIGGERED', (data) => this.recordCrucible(data.actorId, data));
    },

    registerLivingActor(id, name, role = 'Warden', house = null, settlement = null) {
        const day = rootScope.EngineParams?.worldDay || 1;
        const activeHouse = house || rootScope.CampaignManager?.state?.house?.houseId || 'House Terminus';
        const activeSeat = settlement || rootScope.CampaignManager?.state?.house?.settlementName || "World's End Gate";
        const nameParts = String(name || 'Warden Vane').trim().split(/\s+/);
        const familySurname = nameParts.length > 1 ? nameParts[nameParts.length - 1] : 'Vane';
        const givenName = nameParts[0] || 'Corin';

        const rosterPeers = Array.from(rootScope.AgentRosterManager?.agents?.values?.() || []).filter(a => a.id !== id);
        const swornBrother = rosterPeers[0] ? `${rosterPeers[0].name} (${rosterPeers[0].career?.rank || 'Veteran'} ${(rosterPeers[0].career?.id || 'Warden').toUpperCase()})` : `Sergeant Kaelen (3rd Horizon Watch)`;
        const wardApprentice = rosterPeers[1] ? `${rosterPeers[1].name} (Sworn Ward & Successor)` : `Apprentice Jon of ${activeSeat}`;

        const living = {
            id,
            name,
            familySurname,
            birthDay: Math.max(1, day - Math.floor(24 + (id.charCodeAt(0) % 22)) * 365),
            role,
            house: activeHouse,
            settlement: activeSeat,
            rank: 'Journeyman',
            contractsFulfilled: Math.floor(Math.random() * 8) + 3,
            truthsVerified: 1,
            scars: [],
            lineage: {
                bloodlineHouse: `The ${familySurname} Kin-Line of ${activeHouse} (${activeSeat} Founding Parish Roll)`,
                parents: `Sire Aldous ${familySurname} (Former ${activeSeat} Chain-Master, perished in Shift #842) & Matron Elara ${familySurname} (Keeper of the ${activeHouse} Brazier Tallies)`,
                spouse: `Lydia ${familySurname} (nee Thorne — Master Scribe of the ${activeSeat} Quarantine Roll, Wed 9 Shifts Prior)`,
                siblings: `Brother Garrett ${familySurname} (Outrider at ${activeSeat} East Sluice) & Sister Morwen ${familySurname} (Vellum-Scraper of ${activeHouse})`,
                children: [`Kael ${familySurname} (Eldest Son, Age 17 — Inherited Father's Notched Ironwood Spear)`, `Mira ${familySurname} (Daughter, Age 14 — Novice Brazier-Tender at ${activeSeat})`],
                swornCompanion: swornBrother,
                designatedHeir: `Kael ${familySurname} (Bloodline Heir) & ${wardApprentice} (Military Successor)`
            }
        };
        this.livingDossiers.set(id, living);
        return living;
    },

    recordCrucible(actorId, data = {}) {
        if (!this.crucibles.has(actorId)) this.crucibles.set(actorId, []);
        const entry = {
            id: `crucible_${actorId}_${Date.now()}`,
            day: data.day || rootScope.EngineParams?.worldDay || 0,
            type: data.type || 'CATASTROPHIC_FAILURE',
            title: data.title || 'The Snapped Ash-Bow of the Silt-Veil',
            intensity: data.intensity || 85,
            location: data.location || "World's End Gate Perimeter",
            catalyst: data.catalyst || 'Bowstring snapped in the freezing fog; hesitated for three heartbeats.',
            fallout: data.fallout || 'Supply cart was lost to the mist; apprentice was dragged beneath the crust.',
            scar: data.scar || 'Refused to carry hemp cord for the rest of their natural life.',
            cast: data.cast || { witnesses: ['Bailiff Mallow'], casualties: ['Apprentice Jon'] }
        };
        this.crucibles.get(actorId).push(entry);

        // Active Systemic Scar Modifier (RimWorld / Dwarf Fortress Parity: Scars actively alter agent stats)
        const agt = rootScope.AgentRosterManager?.agents?.get?.(actorId);
        if (agt && agt.alive) {
            agt.scars ??= [];
            agt.scars.push({ type: entry.type, scar: entry.scar, day: entry.day });
            if (entry.type === 'TACTICAL_RETREAT') {
                agt.skills.survival = Number((agt.skills.survival + 0.4).toFixed(2));
                agt.skills.stealth = Number((agt.skills.stealth + 0.25).toFixed(2));
            } else if (entry.type === 'CRISIS_CATASTROPHE') {
                agt.skills.toughness = Number((agt.skills.toughness + 0.4).toFixed(2));
                agt.vitals.poise = Math.max(15, (agt.vitals.poise ?? 60) - 5);
            }
        }
        return entry;
    },

    processActorDeath(deathData = {}) {
        const id = deathData?.id || deathData?.victim?.id || 'actor_unknown';
        const agt = rootScope.AgentRosterManager?.agents?.get?.(id);
        const name = deathData?.victim?.name || deathData?.name || agt?.name || id;
        const cause = deathData?.cause || 'natural causes during the 14-day Shift';
        const day = rootScope.EngineParams?.worldDay || 1;

        const roleTitle = agt ? `${agt.career?.rank || 'Veteran'} ${(agt.career?.id || 'Warden').toUpperCase()}` : 'Warden';
        const houseId = agt?.assignedHouseId || rootScope.CampaignManager?.state?.house?.houseId || 'House Terminus';
        const seatName = rootScope.CampaignManager?.state?.house?.settlementName || "World's End Gate";

        const living = this.livingDossiers.get(id) || this.registerLivingActor(id, name, roleTitle, houseId, seatName);
        const ageYears = Math.max(19, Math.floor((day - living.birthDay) / 365));

        if (!this.crucibles.has(id) || this.crucibles.get(id).length === 0) {
            this.recordCrucible(id, { day: Math.max(1, day - 14) });
        }
        const actorCrucibles = this.crucibles.get(id) || [];
        const definingMoment = actorCrucibles[0];
        const lin = living.lineage || {};

        const dossier = {
            id,
            name,
            house: living.house,
            settlement: living.settlement,
            role: living.role,
            birthright: agt?.birthright?.title || 'Storm-Born',
            firstShiftSurvivedDay: agt?.firstShiftSurvivedDay || 14,
            shiftsSurvived: agt?.shiftsSurvived || Math.max(1, Math.floor(day / 14)),
            birthDay: living.birthDay,
            deathDay: day,
            ageYears,
            cause,
            conditions: ['Shift Vigor', 'Frost-Scarred'],
            lineageTree: lin,
            survivors: [
                `Parents: ${lin.parents || 'Aldous & Elara of the First Chain'}`,
                `Spouse / Consort: ${lin.spouse || 'Unwed (Sworn to the Watch)'}`,
                `Siblings: ${lin.siblings || 'None surviving'}`,
                `Issue (Children): ${(lin.children || []).join(' | ') || 'No direct issue'}`,
                `Sworn Shield-Companion: ${lin.swornCompanion || 'Garrison Watch'}`
            ],
            successor: lin.designatedHeir || 'Apprentice Jon',
            contractsFulfilled: living.contractsFulfilled,
            definingMoment,
            epitaph: `"Here lies ${name} of the ${living.familySurname || 'Founding'} Bloodline, who held the ${living.settlement} line through ${Math.max(1, Math.floor(day / 14))} Shifts before ${cause}."`
        };

        this.biographies.set(id, dossier);
        return dossier;
    },
    getBiography(query) {
        if (!query) return null;
        if (this.biographies.has(query)) return this.biographies.get(query);
        const q = String(query).toLowerCase();
        for (const bio of this.biographies.values()) {
            if (bio.id.toLowerCase() === q || bio.name.toLowerCase().includes(q)) return bio;
        }
        return null;
    },

    getAllBiographies() {
        return Array.from(this.biographies.values());
    },

    formatDossier(query) {
        const bio = this.getBiography(query);
        if (!bio) return `[ARCHIVE ERROR] No post-mortem dossier found for query: "${query}".`;
        const cru = bio.definingMoment;
        const lin = bio.lineageTree || {};
        return [
            `================================================================================`,
            `📜 DEATH CERTIFICATE & POST-MORTEM DOSSIER: ${bio.name.toUpperCase()} (${bio.id})`,
            `================================================================================`,
            `Affiliation:     ${bio.house} | Seat: ${bio.settlement}`,
            `Career Title:    ${bio.role}`,
            `Circumstance:    Birthright: [${bio.birthright}]`,
            `Shift Birthday:  Day ${bio.firstShiftSurvivedDay} AF (${bio.shiftsSurvived} Fortnightly Shifts Survived)`,
            `Lifespan:        Born Day ${bio.birthDay} AF -> Perished Day ${bio.deathDay} AF (Age ${bio.ageYears})`,
            `Cause of Death:  ${bio.cause}`,
            `Active Traits:   ${bio.conditions.join(', ')}`,
            ``,
            `─── 🌳 FAMILY LINEAGE & BLOODLINE CONNECTIONS ──────────────────────────────────`,
            `Ancestral Line:  ${lin.bloodlineHouse || `${bio.house} Founding Kin-Line`}`,
            `${bio.survivors.map(s => `  • ${s}`).join('\n')}`,
            `Designated Heir: ${bio.successor}`,
            ``,
            `─── 📖 DEFINING CRUCIBLE MOMENT ────────────────────────────────────────────────`,
            `  "${cru ? cru.title : 'None Recorded'}"`,
            `  Location: ${cru ? cru.location : 'Unknown'} (Day ${cru ? cru.day : 'N/A'})`,
            `  Catalyst: ${cru ? cru.catalyst : 'N/A'}`,
            `  Lifelong Scar: ${cru ? cru.scar : 'None'}`,
            ``,
            `─── 🪦 FOLK EPITAPH ────────────────────────────────────────────────────────────`,
            `  ${bio.epitaph}`,
            `================================================================================`
        ].join('\n');
    },

    expandStory(query) {
        const bio = this.getBiography(query);
        const cru = bio?.definingMoment || (query ? this.crucibles.get(query)?.[0] : null);
        const actorName = bio?.name || query || 'The Traveler';
        if (!cru) return `No recorded crucibles found for query: "${query}".`;
        return [
            `================================================================================`,
            `ðŸ“œ THE DEFINING CRUCIBLE OF ${actorName.toUpperCase()}`,
            `   Incident: ${cru.title} (Recorded Day ${cru.day} AF)`,
            `================================================================================`,
            ``,
            `[ACT I: THE STAKES]`,
            `The boundary woods did not move like mortal trees; they ground against the bedrock like millstones. ${actorName} stood at ${cru.location}, tasked with holding the perimeter before the 14-day Shift took the sun.`,
            ``,
            `[ACT II: THE CRISIS & FAILURE]`,
            `${cru.catalyst} In the freezing mist, there was no sound of a battleâ€”only the dull thud of iron sinking into damp peat. For three heartbeats, no order was given.`,
            ``,
            `[ACT III: THE SCAR & AFTERMATH]`,
            `${cru.fallout} ${actorName} walked back through the gate alone, hands stained with pine resin and ash. Though they lived for seasons afterward, ${cru.scar}`,
            `================================================================================`
        ].join('\n');
    }
};
CrucibleNarrativeEngine.init();
rootScope.CrucibleNarrativeEngine = CrucibleNarrativeEngine;

// ============================================================================
// 4. INTERROGATION DESK
// ============================================================================
const InterrogationDesk = rootScope.InterrogationDesk || {
    suspects: new Map(),

    init() {
        rootScope.EventBus?.on('SUSPICION_FLAGGED', (data) => this.flagSuspect(data));
    },

    flagSuspect(data = {}) {
        const id = data.id || 'agt_2';
        const agent = AgentRosterManager.agents.get(id);
        const name = data.name || agent?.name || id;
        const warBoard = rootScope.CampaignManager?.getWarBoard?.() || [];
        const rivalHouse = warBoard.find(w => w.status === 'WAR_PREP' || w.status === 'COVERT' || w.status === 'SKIRMISH')?.name || 'House Cull';
        const reasons = [
            `Found carrying unsealed ${rivalHouse} cipher manifests near the eastern ditch.`,
            `Discrepancy in recorded resin barrel tallies following ${agent?.assignedHouseId || 'perimeter'} patrol.`,
            `Body temperature measured three degrees below normal; avoids the basalt braziers.`,
            `Spotted exchanging salt-deniers with an unbadged courier from ${rivalHouse}.`
        ];
        const crimeTypes = ['RIVAL_SPY', 'EMBEZZLER', 'WENDIGO_TAINT'];
        const rolledCrime = data.crime || crimeTypes[Math.floor(Math.random() * crimeTypes.length)];
        const baseStress = Math.round(45 + (agent?.reflexes?.shock || 0) * 0.4 + Math.random() * 35);

        const suspectCase = {
            id,
            name,
            rivalHouse,
            dayFlagged: rootScope.EngineParams?.worldDay || 1,
            crime: rolledCrime,
            suspicionReason: data.reason || reasons[Math.floor(Math.random() * reasons.length)],
            deceptionScore: Math.min(99, baseStress),
            interrogated: false,
            resolved: false,
            verdict: null
        };
        this.suspects.set(id, suspectCase);
        return suspectCase;
    },

    computeLiveStressIndex(targetId, suspectCase = null) {
        const agent = AgentRosterManager.agents.get(targetId);
        const day = rootScope.EngineParams?.worldDay || 1;
        const h = rootScope.CampaignManager?.state?.house || {};
        const vol = Math.round(rootScope.CrisisEngine?.volatilityIndex ?? 20);
        const shock = agent?.reflexes?.shock ?? 12;
        const hunger = agent?.vitals?.hunger ?? 10;
        const poiseDeficit = Math.max(0, 100 - (agent?.vitals?.poise ?? 65));
        const unrest = h.unrest ?? 10;
        const rounds = (suspectCase?.interrogationRounds || 1);
        const base = suspectCase?.baseSeedStress || (32 + ((String(targetId).charCodeAt(String(targetId).length - 1) * 5) % 18));
        const raw = Math.round(base + shock * 0.25 + poiseDeficit * 0.22 + hunger * 0.15 + unrest * 0.12 + vol * 0.10 + rounds * 6 + (day % 4));
        const clamped = Math.max(18, Math.min(98, raw));
        if (suspectCase?.lastStressScore === clamped) {
            return clamped >= 95 ? clamped - 3 : clamped + 4;
        }
        if (suspectCase) suspectCase.lastStressScore = clamped;
        return clamped;
    },

    interrogate(targetId = 'agt_2') {
        let suspect = this.suspects.get(targetId);
        const agent = AgentRosterManager.agents.get(targetId);
        if (!suspect || suspect.resolved) {
            suspect = this.flagSuspect({ id: targetId, name: agent?.name });
        }
        suspect.interrogated = true;
        suspect.interrogationRounds = (suspect.interrogationRounds || 0) + 1;
        if (agent && agent.reflexes) {
            agent.reflexes.shock = Math.min(100, (agent.reflexes.shock ?? 10) + 6);
            agent.vitals.poise = Math.max(15, (agent.vitals.poise ?? 65) - 4);
        }
        suspect.deceptionScore = this.computeLiveStressIndex(targetId, suspect);

        let txt = `\n================================================================================\n`;
        txt += `âš–ï¸ FORMAL INQUEST PROCEEDINGS: ${suspect.name.toUpperCase()} (${suspect.id})\n`;
        txt += `================================================================================\n`;
        txt += `Grounds for Suspicion: "${suspect.suspicionReason}"\n`;
        txt += `Observed Stress Index: ${suspect.deceptionScore}% | Classification: ${suspect.crime}\n\n`;

        if (suspect.crime === 'RIVAL_SPY') {
            txt += `[TRANSCRIPT] When asked why House Cull wax seals were found in his kit, the suspect\nhesitated for four heartbeats, claiming he found them in the bracken.\n`;
        } else if (suspect.crime === 'WENDIGO_TAINT') {
            txt += `[TRANSCRIPT] When ordered to hold his hands over the basalt brazier, the suspect\ndid not flinch. His breath smelled of damp cellar lichen; skin cold to the touch.\n`;
        } else {
            txt += `[TRANSCRIPT] When confronted with missing resin tallies, the suspect swore the\ncasks leaked. Two unmonitored salt-deniers were found sewn into his boots.\n`;
        }

        txt += `\nEXECUTIVE VERDICTS AVAILABLE:\n`;
        txt += `  â€¢ Exonerate   â†’ Dismiss charges (Restores loyalty).\n`;
        txt += `  â€¢ Demote      â†’ Strip rank to boundary ash-carter.\n`;
        txt += `  â€¢ Execute     â†’ Public hanging on palisade.\n`;
        txt += `  â€¢ Turn Agent  â†’ Coerce into double agent (+1 Blackmail Dossier).\n`;
        txt += `================================================================================\n`;

        return { success: true, text: txt, suspect: { ...suspect } };
    },

    renderVerdict(targetId, verdictType) {
        let suspect = this.suspects.get(targetId);
        let agent = AgentRosterManager.agents.get(targetId);
        if (!agent) {
            const firstLiving = Array.from(AgentRosterManager.agents.values()).find(a => a.alive);
            if (firstLiving && !targetId) {
                agent = firstLiving;
                targetId = firstLiving.id;
            }
        }
        if (!suspect) suspect = this.flagSuspect({ id: targetId, name: agent?.name || targetId });

        const v = (verdictType || '').toLowerCase();
        const day = rootScope.EngineParams?.worldDay || 1;
        const h = rootScope.CampaignManager?.state?.house || {};
        suspect.resolved = true;
        suspect.verdict = v.toUpperCase();

        let msg = "";
        let transcript = "";
        if (v === 'exonerate') {
            if (agent) {
                agent.vitals.poise = Math.min(100, (agent.vitals.poise ?? 60) + 20);
                if (agent.reflexes) agent.reflexes.shock = 0;
                agent.operatingStance = { mode: 'IDLE', discipline: null, task: null, daysTrained: 0 };
            }
            if (h.unrest !== undefined) h.unrest = Math.max(0, h.unrest - 4);
            msg = `[INQUEST: EXONERATED] ${suspect.name} cleared of all charges (+20 Poise, Shock cleared, -4% Unrest). Returned to duty.`;
            transcript = `[SIGNED INQUEST VERDICT: EXONERATION] ${suspect.name.toUpperCase()} (Day ${day} AF): Charges of [${suspect.crime}] dismissed. Restored to active duty (+20 Poise, 0% Shock).`;
        } else if (v === 'demote') {
            if (agent) {
                agent.career = agent.career || { id: 'warden', rank: 'Novice' };
                agent.career.rank = 'Ash-Carter';
                agent.vitals.poise = Math.max(20, (agent.vitals.poise ?? 60) - 10);
                agent.operatingStance = { mode: 'PENAL_DUTY', discipline: 'logistics', task: 'Boundary Ash-Carting', daysTrained: 0 };
            }
            if (rootScope.FacilityEngine) rootScope.FacilityEngine.settlementResources += 4;
            msg = `[INQUEST: DEMOTED] ${suspect.name} stripped of rank to boundary Ash-Carter (+4 Resources seized from back-pay).`;
            transcript = `[SIGNED INQUEST VERDICT: PENAL DEMOTION] ${suspect.name.toUpperCase()} (Day ${day} AF): Stripped of rank for [${suspect.crime}] to [Ash-Carter] (+4 Settlement Resources confiscated).`;
        } else if (v === 'execute') {
            const victimName = agent?.name || suspect.name || targetId;
            if (agent) {
                agent.alive = false;
                agent.operatingStance = { mode: 'DECEASED', discipline: null, task: null, daysTrained: 0 };
            }
            const dossier = CrucibleNarrativeEngine.processActorDeath({
                id: targetId,
                name: victimName,
                cause: `Executed on northern palisade for [${suspect.crime}] following formal inquest`
            });
            if (h.unrest !== undefined) h.unrest = Math.max(0, h.unrest - 10);
            if (h.crownScrutiny !== undefined) h.crownScrutiny = Math.max(0, h.crownScrutiny - 5);
            msg = `[INQUEST: EXECUTED] ${victimName} executed on northern palisade (-10% Unrest, -5% Scrutiny). Death Certificate filed.`;
            transcript = CrucibleNarrativeEngine.formatDossier(dossier.id);
        } else if (v === 'turn_agent') {
            if (agent) {
                agent.isDoubleAgent = true;
                agent.career = agent.career || { id: 'scout', rank: 'Operative' };
                agent.career.rank = 'Double-Agent';
                agent.skills.stealth = Number(((agent.skills.stealth || 2) + 1.5).toFixed(2));
                agent.skills.lore = Number(((agent.skills.lore || 2) + 1.0).toFixed(2));
            }
            if (rootScope.CampaignManager?.state?.house) {
                rootScope.CampaignManager.state.house.blackmailDossiers = (rootScope.CampaignManager.state.house.blackmailDossiers || 0) + 1;
            }
            let newFact = null;
            if (rootScope.RealityEditorVault) {
                newFact = rootScope.RealityEditorVault.discoverFact({
                    title: `Double-Agent Cipher Confession of ${suspect.name}`,
                    source: `Basalt Inquest Chamber Interrogation`,
                    targetHouse: suspect.rivalHouse || 'House Cull',
                    valueFuel: 15,
                    valueRes: 20,
                    costPaid: 'Inquest Interrogation & Leverage',
                    riskDesc: `Proof of covert espionage by ${suspect.rivalHouse || 'House Cull'}.`
                });
            }
            msg = `[INQUEST: DOUBLE AGENT] ${suspect.name} turned into double agent against ${suspect.rivalHouse || 'House Cull'} (+1.5 Stealth, +1 Blackmail Dossier, +1 Fact Dossier)!`;
            transcript = `[SIGNED INQUEST VERDICT: COVERT DOUBLE AGENT] ${suspect.name.toUpperCase()} (Day ${day} AF): Turned against ${suspect.rivalHouse || 'House Cull'} (+1.5 Stealth, +1.0 Lore, +1 Blackmail Dossier, Fact [${newFact?.title || 'Cipher Confession'}] added to Truth Vault).`;
        } else {
            return { success: false, message: `Unknown verdict: "${verdictType}". Valid: exonerate, demote, execute, turn_agent.` };
        }

        LogDispatchManager.dispatches.unshift({
            id: `inq_verdict_${day}_${Date.now()}`,
            day,
            type: `INQUEST VERDICT [${v.toUpperCase()}]`,
            sender: 'Basalt Inquest Tribunal',
            title: `${suspect.name} - ${v.toUpperCase()}`,
            body: msg,
            read: false
        });

        rootScope.EventBus?.emit('INQUEST_VERDICT_RENDERED', { suspect, verdict: v });
        return { success: true, verdict: v, suspect, transcript, message: msg };
    }
};
InterrogationDesk.init();
rootScope.InterrogationDesk = InterrogationDesk;




// ============================================================================
// 5. NOBLE HOUSE MONOPOLIES & ROLE REGISTRY
// ============================================================================
export const NOBLE_HOUSE_PROFILES = [
    { houseId: "House Oakheart", seat: "Oakhaven", ruler: "Baron Kaelen Oakheart", monopoly: "14-Day Shift Ironwood Heartwood", bonusDesc: "+20% Caravan Trade Yield", fuelStart: 28, favorStart: 65 },
    { houseId: "House Gallows", seat: "Gallows Hill", ruler: "Baroness Isolde Gallows", monopoly: "Ironbark Runic Dust & Stabilization Tethers", bonusDesc: "-50% Chain Decay on Fuel Depletion", fuelStart: 26, favorStart: 62 },
    { houseId: "House Mire", seat: "Mire's Edge", ruler: "Elder Ystrid Mire", monopoly: "Toxic Swamp Reagents & Fungal Binders", bonusDesc: "+15% Domestic Still Efficiency", fuelStart: 25, favorStart: 58 },
    { houseId: "House Blackwood", seat: "Blackwood", ruler: "Duke Vorian Blackwood", monopoly: "Deep-Crust Slag-Weevil Spinal Fluids", bonusDesc: "+4 Fuel on Emergency Requisition", fuelStart: 27, favorStart: 60 },
    { houseId: "House Hollow", seat: "Hollow Creek", ruler: "Baron Vance Hollow", monopoly: "Swamp-Gator Iron-Leather Anchor Seals", bonusDesc: "-1 Daily Barrier Fuel Burn Floor", fuelStart: 26, favorStart: 60 },
    { houseId: "House Ashen", seat: "Ashen Hold", ruler: "Duke Vaeloth Ashen", monopoly: "Diamond-Cut Basalt Runic Tablets", bonusDesc: "+10 Starting Crown Favor", fuelStart: 26, favorStart: 75 },
    { houseId: "House Crow", seat: "Crow's Perch", ruler: "Master Corvus Crow", monopoly: "Whisper Guild Intelligence & Shadow-Blink", bonusDesc: "+1 Starting Blackmail Dossier", fuelStart: 24, favorStart: 55, startDossiers: 1 },
    { houseId: "House Widow", seat: "Widow's Web", ruler: "Duchess Genevieve Widow", monopoly: "Parasitic Siphon-Vine Cold Resins", bonusDesc: "+6 Resin on Mist Patrols", fuelStart: 28, favorStart: 64 },
    { houseId: "House Thorn", seat: "Thornbury", ruler: "Marquis Silas Thorn", monopoly: "Illumination Waxworks & Pacifying Smoke", bonusDesc: "-10 Starting Lower-Bailey Unrest", fuelStart: 25, favorStart: 58 },
    { houseId: "House Gloom", seat: "Gloomhaven", ruler: "Baron Malazar Gloom", monopoly: "Gloom-Glass Refraction Lenses & Alembics", bonusDesc: "+10 Max Barrier Fuel Storage", fuelStart: 28, favorStart: 62 },
    { houseId: "House Dusken", seat: "Duskendale", ruler: "Baron Lysander Dusken", monopoly: "Gloom-Weaver Kinetic Silk Armor", bonusDesc: "+15 Garrison Poise Floor", fuelStart: 25, favorStart: 56 },
    { houseId: "House Grim", seat: "Grimsby", ruler: "Baron Thaddeus Grim", monopoly: "Blast Foundries & 50-Ton Tether Chains", bonusDesc: "Chains Integrity Reinforced (100%)", fuelStart: 26, favorStart: 60 },
    { houseId: "House Shadowfen", seat: "Shadowfen", ruler: "Viscount Severin Shadowfen", monopoly: "Master Pre-Fuel Matrix Synthesis", bonusDesc: "+32 Starting Barrier Fuel Reserves", fuelStart: 32, favorStart: 68 },
    { houseId: "House Blightwatch", seat: "Blighted Watch", ruler: "Ranger General Torin Graves", monopoly: "Petrified Ghost-Pine Conduit Rods", bonusDesc: "High Frontier Patrol Survival", fuelStart: 24, favorStart: 55 },
    { houseId: "House Bleak", seat: "Bleakmire", ruler: "Baron Malacor Bleak", monopoly: "Titan-Bone Masonry & Pale Cap Binders", bonusDesc: "Volatile Fuel Transit Stabilized", fuelStart: 26, favorStart: 58 },
    { houseId: "House Wraith", seat: "Wraith's End", ruler: "Countess Morwenna Wraith", monopoly: "Abyssal Salvage & Leviathan Deep Oil", bonusDesc: "Alternative Deep-Oil Burn Reserves", fuelStart: 27, favorStart: 54 },
    { houseId: "House Cull", seat: "Cullfield", ruler: "Baron Vargus Cull", monopoly: "Slaughter-Chutes & Cardiac Catalysts", bonusDesc: "+20% Proxy Raid Resin Yield", fuelStart: 26, favorStart: 60 },
    { houseId: "House Aethel (Cadet Stewardship)", seat: "Outer Ward Stewardship", ruler: "Royal Seneschal", monopoly: "Crown Crucible Tithe Auditing", bonusDesc: "+15 Starting Crown Favor", fuelStart: 30, favorStart: 80 }
];

export const ROLE_CATALOG = {
    NOBLE_HOUSE: {
        roleId: 'NOBLE_HOUSE',
        title: '1. Noble House Scion (Random 1 of 18 Houses)',
        campaignMode: 'HOUSE',
        subtitle: 'Manage Crown Favor, Weekly Barrier Fuel Quotas & Your Unique House Monopoly',
        desc: 'Roll one of the 18 competing Noble Houses. Leverage your monopoly while managing Crown Favor without Terminus\'s legal still dispensation.'
    },
    TERMINUS: {
        roleId: 'TERMINUS',
        title: '2. Terminus Warden & 300 Guardians',
        campaignMode: 'HOUSE',
        subtitle: "Guard World's End Gate, Cultivate the 300 Guardians & Hold the Mountain Pass",
        desc: "Command House Terminus at the World-Wall frontier. Manage Crown Favor plus legal Horizon Dispensation and 3-Stage Bone-Carving Runic Cultivation."
    },
    GUILD: {
        roleId: 'GUILD',
        title: '3. Adventurer Guild Leader',
        campaignMode: 'ORDER',
        subtitle: 'Command Garrison Squads, Boundary Contracts & Anomaly Expeditions',
        desc: 'Lead the Adventurer Guilds and Directorate field squads. Drill operatives, investigate spatial anomalies, and survive the 14-day Shift.'
    },
    MERCHANT: {
        roleId: 'MERCHANT',
        title: '4. Merchant Network & Patron Broker',
        campaignMode: 'PATRON',
        subtitle: 'Arbitrage House Monopolies, Dispatch Caravans & Verify Ledger Truths',
        desc: 'Operate the inter-settlement trade and courier network across the Warded Roads. Sponsor candidates and verify historical rumors into canonical Truth.'
    },
    SYNDICATE: {
        roleId: 'SYNDICATE',
        title: '5. Crime Syndicate Boss',
        campaignMode: 'SYNDICATE',
        subtitle: 'Smuggle Unstamped Crown Resin, Extort Houses & Collect Gallows Tolls',
        desc: 'Rule the Under-Chain Contraband Ring from the lower-bailey sluices. Divert midnight resin barges, build blackmail dossiers on Noble Houses, and profit from scarcity.'
    },
    SOVEREIGN: {
        roleId: 'SOVEREIGN',
        title: '6. The Pale Sovereign',
        campaignMode: 'SOVEREIGN',
        subtitle: 'Command the Bound Huntsman, Harvest Significance & Mutate the Frost Heralds',
        desc: 'Brood within the deep mountain frost. Dispatch the Bound Huntsman to stalk high-significance prey across the Dark Forest and perform the Macabre Communion.'
    }
};

// ============================================================================
// 5.05 EMERGENT 6-ROLE STATE MACHINE & MONOPOLY MODIFIER ENGINE
// ============================================================================
export const HOUSE_MONOPOLY_MODIFIERS = {
    "House Oakheart": { caravanYieldMult: 1.20, primaryCommodity: "Ironwood Heartwood" },
    "House Gallows": { chainDecayMult: 0.50, primaryCommodity: "Ironbark Runic Dust" },
    "House Mire": { stillEfficiencyMult: 1.15, primaryCommodity: "Fungal Binders" },
    "House Blackwood": { emergencyFuelBonus: 4, primaryCommodity: "Slag-Weevil Spinal Fluids" },
    "House Hollow": { dailyFuelBurnDelta: -1, primaryCommodity: "Swamp-Gator Anchor Seals" },
    "House Ashen": { favorStartBonus: 10, crownTitheFavorBonus: 2, primaryCommodity: "Basalt Runic Tablets" },
    "House Crow": { startDossiers: 1, spyDetectionBonus: 0.15, primaryCommodity: "Whisper Guild Intel" },
    "House Widow": { patrolResinBonus: 6, primaryCommodity: "Siphon-Vine Cold Resins" },
    "House Thorn": { unrestStartDelta: -10, dailyUnrestDecay: 2, primaryCommodity: "Pacifying Waxworks" },
    "House Gloom": { maxFuelStorageBonus: 10, primaryCommodity: "Gloom-Glass Lenses" },
    "House Dusken": { poiseFloorBonus: 15, primaryCommodity: "Kinetic Silk Armor" },
    "House Grim": { chainRepairBonus: 5, primaryCommodity: "50-Ton Tether Chains" },
    "House Shadowfen": { dailyFuelSynthBonus: 1, primaryCommodity: "Pre-Fuel Matrix" },
    "House Blightwatch": { patrolSurvivalBonus: 0.25, primaryCommodity: "Ghost-Pine Conduit Rods" },
    "House Bleak": { volatilityDampener: 0.85, primaryCommodity: "Pale Cap Binders" },
    "House Wraith": { deepOilReserveBonus: 2, primaryCommodity: "Leviathan Deep Oil" },
    "House Cull": { proxyRaidYieldMult: 1.20, primaryCommodity: "Cardiac Catalysts" },
    "House Aethel (Cadet Stewardship)": { crownTitheFavorBonus: 4, primaryCommodity: "Crucible Tithe Audits" },
    "House Terminus": { legalHorizonDispensation: true, guardianCultivationMult: 1.25, primaryCommodity: "Horizon Containment" }
};

export const RoleStateMachine = rootScope.RoleStateMachine || {
    currentPhase: 'MORNING_BRIEFING',
    PHASE_TRANSITIONS: {
        MORNING_BRIEFING: ['FIELD_OPERATIONS', 'CRISIS_TRIAGE'],
        FIELD_OPERATIONS: ['CRISIS_TRIAGE', 'EVENING_RECONCILIATION'],
        CRISIS_TRIAGE: ['FIELD_OPERATIONS', 'EVENING_RECONCILIATION'],
        EVENING_RECONCILIATION: ['MORNING_BRIEFING', 'FIELD_OPERATIONS']
    },

    ROLE_CONTROLLERS: {
        NOBLE_HOUSE: {
            roleId: 'NOBLE_HOUSE',
            campaignMode: 'HOUSE',
            primaryResource: 'barrierFuelUnits',
            secondaryResource: 'crownFavor',
            squadFocusSkills: ['survival', 'meleeDef', 'lore'],
            baseFacilitySynergy: 'alchemical_still'
        },
        TERMINUS: {
            roleId: 'TERMINUS',
            campaignMode: 'HOUSE',
            primaryResource: 'barrierFuelUnits',
            secondaryResource: 'chainsIntegrity',
            squadFocusSkills: ['toughness', 'meleeDef', 'strength'],
            baseFacilitySynergy: 'war_table'
        },
        GUILD: {
            roleId: 'GUILD',
            campaignMode: 'ORDER',
            primaryResource: 'containedAnomalies',
            secondaryResource: 'blindSpotEntropy',
            squadFocusSkills: ['lore', 'survival', 'meleeAtt'],
            baseFacilitySynergy: 'inquest_chamber'
        },
        MERCHANT: {
            roleId: 'MERCHANT',
            campaignMode: 'PATRON',
            primaryResource: 'candidateSignificance',
            secondaryResource: 'verifiedTruths',
            squadFocusSkills: ['athletics', 'survival', 'lore'],
            baseFacilitySynergy: 'scriptorium'
        },
        SYNDICATE: {
            roleId: 'SYNDICATE',
            campaignMode: 'SYNDICATE',
            primaryResource: 'contrabandResin',
            secondaryResource: 'gallowsTollCollected',
            squadFocusSkills: ['stealth', 'dodge', 'meleeAtt'],
            baseFacilitySynergy: 'war_table'
        },
        SOVEREIGN: {
            roleId: 'SOVEREIGN',
            campaignMode: 'SOVEREIGN',
            primaryResource: 'significanceHarvested',
            secondaryResource: 'heraldsMutated',
            squadFocusSkills: ['strength', 'meleeAtt', 'stealth'],
            baseFacilitySynergy: 'war_table'
        }
    },

    transitionTo(nextPhase) {
        const target = (nextPhase || 'FIELD_OPERATIONS').toUpperCase();
        if (this.PHASE_TRANSITIONS[this.currentPhase]?.includes(target) || target !== this.currentPhase) {
            const prev = this.currentPhase;
            this.currentPhase = target;
            rootScope.EventBus?.emit('ROLE_LOOP_PHASE_CHANGED', { from: prev, to: target });
        }
        return this.currentPhase;
    },

    getActiveController(roleKey = null) {
        const key = (roleKey || CampaignManager?.activeRole || CampaignManager?.campaignMode || 'NOBLE_HOUSE').toUpperCase();
        if (this.ROLE_CONTROLLERS[key]) return this.ROLE_CONTROLLERS[key];
        const byMode = Object.values(this.ROLE_CONTROLLERS).find(c => c.campaignMode === key);
        return byMode || this.ROLE_CONTROLLERS.NOBLE_HOUSE;
    },

    getHouseModifiers(houseId = null) {
        const id = houseId || CampaignManager?.state?.house?.houseId || 'House Terminus';
        return HOUSE_MONOPOLY_MODIFIERS[id] || {};
    },

    computeSquadCapabilityMetrics() {
        const alive = Array.from(AgentRosterManager.agents.values()).filter(a => a.alive);
        if (alive.length === 0) {
            return { count: 0, avgMartial: 1, avgStealth: 1, avgLore: 1, avgSurvival: 1, avgPoise: 50, totalPower: 5 };
        }
        let martial = 0, stealth = 0, lore = 0, survival = 0, poise = 0;
        alive.forEach(a => {
            const sk = a.skills || {};
            martial += (Number(sk.meleeAtt || 2) + Number(sk.meleeDef || 2) + Number(sk.toughness || 2)) / 3;
            stealth += (Number(sk.stealth || 2) + Number(sk.dodge || 2)) / 2;
            lore += Number(sk.lore || 2);
            survival += (Number(sk.survival || 2) + Number(sk.athletics || 2)) / 2;
            poise += Number(a.vitals?.poise ?? 60);
        });
        const n = alive.length;
        const avgMartial = Number((martial / n).toFixed(2));
        const avgStealth = Number((stealth / n).toFixed(2));
        const avgLore = Number((lore / n).toFixed(2));
        const avgSurvival = Number((survival / n).toFixed(2));
        const avgPoise = Math.round(poise / n);
        const totalPower = Number(((avgMartial + avgStealth + avgLore + avgSurvival) * n).toFixed(1));
        return { count: n, avgMartial, avgStealth, avgLore, avgSurvival, avgPoise, totalPower };
    },

    computeFacilityMultipliers() {
        const fac = rootScope.FacilityEngine?.facilities || {};
        const scriptoriumLv = fac.scriptorium?.unlocked ? (fac.scriptorium.level || 1) : 0;
        const barracksLv = fac.guard_barracks?.unlocked ? (fac.guard_barracks.level || 1) : 0;
        const inquestLv = fac.inquest_chamber?.unlocked ? (fac.inquest_chamber.level || 1) : 0;
        const stillLv = fac.alchemical_still?.unlocked ? (fac.alchemical_still.level || 1) : 0;
        const warTableLv = fac.war_table?.unlocked ? (fac.war_table.level || 1) : 0;
        const armoryMarketLv = fac.armory_market?.unlocked ? (fac.armory_market.level || 1) : 0;
        const trainingGroundsLv = fac.training_grounds?.unlocked ? (fac.training_grounds.level || 1) : 0;
        const explorationObsLv = fac.exploration_observatory?.unlocked ? (fac.exploration_observatory.level || 1) : 0;

        return {
            scriptoriumLv,
            barracksLv,
            inquestLv,
            stillLv,
            warTableLv,
            armoryMarketLv,
            trainingGroundsLv,
            explorationObsLv,
            productionMult: Number((1 + stillLv * 0.12 + scriptoriumLv * 0.05).toFixed(2)),
            tradeMult: Number((1 + scriptoriumLv * 0.10 + barracksLv * 0.08 + armoryMarketLv * 0.10 + explorationObsLv * 0.08).toFixed(2)),
            covertMult: Number((1 + inquestLv * 0.15 + warTableLv * 0.10 + explorationObsLv * 0.10).toFixed(2)),
            martialMult: Number((1 + barracksLv * 0.15 + warTableLv * 0.12 + armoryMarketLv * 0.08 + trainingGroundsLv * 0.18).toFixed(2))
        };
    },

    getSovereignEscalationStage() {
        const sov = CampaignManager?.state?.sovereign || {};
        const weight = Number(sov.significanceHarvested || 0);
        const heralds = Number(sov.heraldsMutated || 0);
        const years = Number(sov.yearsEndured || 0);

        if (sov.isAscended || (weight >= 2500 && heralds >= 5 && years >= 1000)) {
            return {
                stage: 3,
                label: 'STAGE III: APOCALYPTIC VOID EMPEROR',
                nextThresholdDesc: 'MAX ESCALATION REACHED — UNLEASH APOCALYPTIC HARVEST ON CHAINED SETTLEMENTS'
            };
        }
        if (weight >= 1000 && heralds >= 2) {
            return {
                stage: 2,
                label: 'STAGE II: THE PREDATOR TIDE',
                nextThresholdDesc: `Next Gate (Stage III Void Emperor): ${weight}/2500 Historical Weight, ${heralds}/5 Heralds, ${Math.floor(years)}/1000 Years`
            };
        }
        if (weight >= 300) {
            return {
                stage: 1,
                label: 'STAGE I: THE MACABRE COMMUNION',
                nextThresholdDesc: `Next Gate (Stage II Predator Tide): ${weight}/1000 Historical Weight & ${heralds}/2 Mutated Heralds`
            };
        }
        return {
            stage: 0,
            label: 'STAGE 0: FROST-BOUND DORMANCY',
            nextThresholdDesc: `Next Gate (Stage I Macabre Communion): Harvest ${weight}/300 Historical Weight via Brooding or Huntsman Stalking`
        };
    },

    getGrowthProgression() {
        const mode = (CampaignManager?.campaignMode || 'HOUSE').toUpperCase();
        const role = (CampaignManager?.activeRole || mode).toUpperCase();
        if (mode === 'SOVEREIGN' || role === 'SOVEREIGN' || role === 'PALE_SOVEREIGN') {
            const sovStage = this.getSovereignEscalationStage();
            return {
                isSovereign: true,
                tier: sovStage.stage,
                label: sovStage.label,
                nextGateDesc: sovStage.nextThresholdDesc
            };
        }
        const fac = rootScope.FacilityEngine?.facilities || {};
        const unlockedExtra = ['guard_barracks', 'inquest_chamber', 'alchemical_still', 'war_table', 'armory_market', 'runic_carving_facility', 'training_grounds', 'exploration_observatory', 'crow_loft'].filter(k => fac[k]?.unlocked).length;
        const levelUpgrades = Object.values(fac).reduce((acc, f) => acc + (f.unlocked ? Math.max(0, (f.level || 1) - 1) : 0), 0);
        const points = unlockedExtra + levelUpgrades;

        if (points >= 3 || fac.war_table?.unlocked) {
            return {
                isSovereign: false,
                tier: 3,
                points,
                label: 'GROWTH TIER III: FULL STRATEGIC COMMAND',
                nextGateDesc: 'All Strategic Layers Unfolded (Base, Field, Truth Vault & 19-House War Board Active)'
            };
        }
        if (points >= 2) {
            return {
                isSovereign: false,
                tier: 2,
                points,
                label: 'GROWTH TIER II: FEUDAL &ARCHIVE DIPLOMACY',
                nextGateDesc: 'Next Gate (Tier III): Construct [Covert War & Proxy Table] to unfold full Proxy Warfare'
            };
        }
        if (points >= 1) {
            return {
                isSovereign: false,
                tier: 1,
                points,
                label: 'GROWTH TIER I: FIELD LOGISTICS & TRUTH VAULT',
                nextGateDesc: 'Next Gate (Tier II): Construct a 2nd Base Facility to unfold Politics, Tithes & 19-House War Board'
            };
        }
        return {
            isSovereign: false,
            tier: 0,
            points: 0,
            label: 'GROWTH TIER 0: FLEDGLING OUTPOST (MINIMALIST START)',
            nextGateDesc: '🔒 GROWTH GATE: Construct your 1st Base Facility (e.g. Garrison Barracks) to unfold Field Operations & Truth Vault'
        };
    }
};
rootScope.RoleStateMachine = RoleStateMachine;

export const PRESSURE_TAG_REGISTRY = {
    FORCE_WENDIGO_CONSUMPTION: {
        id: 'FORCE_WENDIGO_CONSUMPTION',
        tier: 1,
        prefixDescriptor: 'Feral-Starved',
        payload_tags: ['APPLY_MUTATION_FERAL', 'LOCK_VITAL_HP', 'SPAWN_PREDATOR_CLASS']
    },
    FORCE_CROW_SIGNIFICANCE: {
        id: 'FORCE_CROW_SIGNIFICANCE',
        tier: 1,
        prefixDescriptor: 'Omen-Marked',
        payload_tags: ['INFLATE_STORY_DENSITY', 'DRAIN_SANITY_POISE']
    },
    FORCE_CROWN_ORDER: {
        id: 'FORCE_CROWN_ORDER',
        tier: 1,
        prefixDescriptor: 'Inquisitorial',
        payload_tags: ['ENFORCE_CROWN_AUDIT', 'SEIZE_BARRIER_FUEL']
    },
    FORCE_FOREST_POSSIBILITY: {
        id: 'FORCE_FOREST_POSSIBILITY',
        tier: 1,
        prefixDescriptor: 'Non-Euclidean',
        payload_tags: ['SPIKE_BLIND_SPOT_ENTROPY', 'SCATTER_COORDINATES']
    },
    FORCE_THE_GEOMETER: {
        id: 'FORCE_THE_GEOMETER',
        tier: 1,
        visibility: 'HOST_ONLY',
        prefixDescriptor: 'Orphic-Dissonant',
        payload_tags: ['MANIFEST_THE_GEOMETER', 'AUDIT_GEOLOGICAL_DISSONANCE']
    },
    GEOLOGICAL_DISSONANCE_SHEAR: {
        id: 'GEOLOGICAL_DISSONANCE_SHEAR',
        tier: 2,
        nounDescriptor: 'Topographic-Fracture',
        payload_tags: ['MANIFEST_THE_GEOMETER', 'PERMUTE_SECTOR_GEOMETRY']
    },
    IRON_RUST_CONSTANT: {
        id: 'IRON_RUST_CONSTANT',
        tier: 2,
        nounDescriptor: 'Rust-Storm',
        payload_tags: ['TARGET_ALL_FERROUS', 'DEGRADE_TIER_MAX', 'INFECT_WOUNDS']
    },
    SHIFT_DRIFT_PROXIMITY: {
        id: 'SHIFT_DRIFT_PROXIMITY',
        tier: 2,
        nounDescriptor: 'Void-Shear',
        payload_tags: ['SCATTER_COORDINATES', 'FREEZE_TETHER_LINKS']
    },
    MIST_DEPTH_DENSITY: {
        id: 'MIST_DEPTH_DENSITY',
        tier: 2,
        nounDescriptor: 'Copper-Fog Ambush',
        payload_tags: ['OBSCURE_LOS_MIST', 'INFECT_WOUNDS']
    },
    SQUAD_POISE_DECAY: {
        id: 'SQUAD_POISE_DECAY',
        tier: 4,
        failureNoun: 'Shattered Cohesion',
        payload_tags: ['BREAK_COHESION', 'TRIGGER_ROUT', 'DROP_CARGO']
    },
    TETHER_TENSION_LIMIT: {
        id: 'TETHER_TENSION_LIMIT',
        tier: 3,
        failureNoun: 'Anchor Fracture',
        payload_tags: ['FRACTURE_ANCHOR_CHAINS', 'SEIZE_BARRIER_FUEL']
    },
    ANOMALY_CONTAINMENT_ENTROPY: {
        id: 'ANOMALY_CONTAINMENT_ENTROPY',
        tier: 3,
        failureNoun: 'Vault Breach',
        payload_tags: ['SPIKE_BLIND_SPOT_ENTROPY', 'DRAIN_SANITY_POISE']
    }
};

export const ProceduralCollisionEngine = rootScope.ProceduralCollisionEngine || {
    registry: PRESSURE_TAG_REGISTRY,
    collisionHistory: [],
    reboundOffsets: {},

    getBoilingPressures(sectorState = {}, threshold = 0.85) {
        const h = CampaignManager?.state?.house || {};
        const o = CampaignManager?.state?.order || {};
        const sq = RoleStateMachine.computeSquadCapabilityMetrics();
        const day = rootScope.EngineParams?.worldDay || 1;
        const shiftProximity = 14 - (day % 14);

        const sc = globalThis.CivilizationState?.scalars || {};
        const mode = CampaignManager?.campaignMode || 'HOUSE';
        const pat = CampaignManager?.state?.patron || {};
        const syn = CampaignManager?.state?.syndicate || {};
        const dune = CampaignManager?.state?.dune || {};
        const sov = CampaignManager?.state?.sovereign || {};
        const geoDissonance = Math.max(
            rootScope.GeometerRegistry?.geologicalDissonance ?? 0.05,
            sc.GEOLOGICAL_DISSONANCE ?? 0.05
        );
        const resinOrderPressure = mode === 'SYNDICATE'
            ? Math.min(0.70, Math.log10(1 + Math.max(0, syn.contrabandResin ?? 0)) * 0.16) + ((syn.gallowsTollCollected ?? 80) <= 10 ? 0.15 : 0)
            : 0;
        const sovSigPressure = mode === 'SOVEREIGN'
            ? Math.min(0.65, Math.log10(1 + Math.max(0, sov.significanceHarvested ?? 0)) * 0.12)
            : 0;
        const tetherLoss = mode === 'DUNE'
            ? (100 - (dune.mooringTetherIntegrity ?? 100))
            : (100 - (h.chainsIntegrity ?? 100));
        const wendigoBase = mode === 'DUNE'
            ? ((dune.cleanedWaterStock ?? 80) <= 15 ? 0.88 : 0.40) + (sc.MATERIAL_STRESS ?? 0.2) * 0.20
            : ((h.barrierFuelUnits ?? 25) <= 10 ? 0.90 : 0.45) + (sc.MATERIAL_STRESS ?? 0.2) * 0.20;
        const scores = {
            FORCE_WENDIGO_CONSUMPTION: sectorState.FORCE_WENDIGO_CONSUMPTION ?? wendigoBase,
            FORCE_CROW_SIGNIFICANCE: sectorState.FORCE_CROW_SIGNIFICANCE ?? Math.min(1.15, ((pat.candidateSignificance ?? 25) / 80) + (sc.SIGNIFICANCE_DENSITY ?? 0.1) * 0.25 + sovSigPressure),
            FORCE_CROWN_ORDER: sectorState.FORCE_CROWN_ORDER ?? Math.min(1.15, ((h.crownScrutiny ?? 10) / 70) + (1 - (sc.LEGITIMACY_INDEX ?? 0.7)) * 0.25 + resinOrderPressure),
            FORCE_FOREST_POSSIBILITY: sectorState.FORCE_FOREST_POSSIBILITY ?? Math.min(1.15, ((o.blindSpotEntropy ?? 12) / 60) + (sc.DISCOVERY_PRESSURE ?? 0.1) * 0.25),
            FORCE_THE_GEOMETER: sectorState.FORCE_THE_GEOMETER ?? Math.min(1.15, geoDissonance + (sc.GEOLOGICAL_DISSONANCE ?? 0.05) * 0.30),
            GEOLOGICAL_DISSONANCE_SHEAR: sectorState.GEOLOGICAL_DISSONANCE_SHEAR ?? Math.min(1.15, geoDissonance + (sc.WORLD_ENTROPY ?? 0.1) * 0.25),
            IRON_RUST_CONSTANT: sectorState.IRON_RUST_CONSTANT ?? ((shiftProximity <= 3 ? 0.88 : 0.40) + (sc.WORLD_ENTROPY ?? 0.1) * 0.20),
            SHIFT_DRIFT_PROXIMITY: sectorState.SHIFT_DRIFT_PROXIMITY ?? (((14 - shiftProximity) / 14) + (sc.VIOLENCE_POTENTIAL ?? 0.05) * 0.15),
            MIST_DEPTH_DENSITY: sectorState.MIST_DEPTH_DENSITY ?? Math.min(1.15, 0.45 + (sc.TRUTH_DECAY ?? 0.1) * 0.35 + (sc.FEAR_LOAD ?? 0.1) * 0.30 + (shiftProximity <= 4 ? 0.12 : 0)),
            SQUAD_POISE_DECAY: sectorState.SQUAD_POISE_DECAY ?? Math.min(1.15, ((100 - sq.avgPoise) / 65) + (sc.BIOLOGICAL_LOAD ?? 0.1) * 0.20 + (1 - (sc.COHESION_INDEX ?? 0.8)) * 0.15),
            TETHER_TENSION_LIMIT: sectorState.TETHER_TENSION_LIMIT ?? Math.min(1.15, (tetherLoss / 80) + (1 - (sc.TRUST_DENSITY ?? 0.7)) * 0.20),
            ANOMALY_CONTAINMENT_ENTROPY: sectorState.ANOMALY_CONTAINMENT_ENTROPY ?? Math.min(1.15, ((o.blindSpotEntropy ?? 12) / 50) + (sc.WORLD_ENTROPY ?? 0.1) * 0.20)
        };

        const active = [];
        for (const [id, def] of Object.entries(this.registry)) {
            const val = Number(((scores[id] || 0) + (this.reboundOffsets[id] || 0)).toFixed(2));
            if (val >= threshold) {
                active.push({ ...def, currentPressure: val, threshold_reached: true });
            }
        }
        return active.sort((a, b) => b.currentPressure - a.currentPressure);
    },

    synthesizeTags(anchor, catalyst, target) {
        return Array.from(new Set([
            ...(anchor?.payload_tags || []),
            ...(catalyst?.payload_tags || []),
            ...(target?.payload_tags || [])
        ]));
    },

    applyPayload(sectorState = {}, payloadTags = []) {
        const effectsApplied = [];
        const h = CampaignManager?.state?.house || {};
        const o = CampaignManager?.state?.order || {};
        const day = rootScope.EngineParams?.worldDay || 1;
        const _cd = globalThis.CivilizationState?.deltas;
        if (_cd) {
            const _pd = (k, v) => { if (_cd[k] !== undefined && Number.isFinite(v)) _cd[k] = Math.max(-0.25, Math.min(0.25, _cd[k] + v)); };
            _pd('WORLD_ENTROPY', 0.04);
            _pd('SIGNIFICANCE_DENSITY', 0.05);
            if (payloadTags.includes('TARGET_ALL_FERROUS') || payloadTags.includes('DEGRADE_TIER_MAX')) _pd('MATERIAL_STRESS', 0.05);
            if (payloadTags.includes('APPLY_MUTATION_FERAL') || payloadTags.includes('SPAWN_PREDATOR_CLASS')) { _pd('BIOLOGICAL_LOAD', 0.04); _pd('FEAR_LOAD', 0.05); }
            if (payloadTags.includes('BREAK_COHESION') || payloadTags.includes('TRIGGER_ROUT')) { _pd('COHESION_INDEX', -0.05); _pd('VIOLENCE_POTENTIAL', 0.04); }
            if (payloadTags.includes('FRACTURE_ANCHOR_CHAINS')) { _pd('TRUST_DENSITY', -0.04); _pd('LEGITIMACY_INDEX', -0.04); }
            if (payloadTags.includes('OBSCURE_LOS_MIST') || payloadTags.includes('INFECT_WOUNDS')) { _pd('TRUTH_DECAY', 0.05); _pd('BIOLOGICAL_LOAD', 0.03); }
            if (payloadTags.includes('SCATTER_COORDINATES') || payloadTags.includes('PERMUTE_SECTOR_GEOMETRY') || payloadTags.includes('SPIKE_BLIND_SPOT_ENTROPY')) { _pd('DISCOVERY_PRESSURE', 0.05); _pd('GEOLOGICAL_DISSONANCE', 0.04); }
        }

        if (payloadTags.includes('TARGET_ALL_FERROUS') && payloadTags.includes('DEGRADE_TIER_MAX')) {
            AgentRosterManager.agents.forEach(agt => {
                if (!agt.alive) return;
                if (agt.equipment?.weapon) agt.equipment.weapon.degradedToZero = true;
                if (agt.equipment?.armor) agt.equipment.armor.degradedToZero = true;
                agt.skills.meleeAtt = Math.max(1, Number((agt.skills.meleeAtt - 1.5).toFixed(2)));
                agt.skills.meleeDef = Math.max(1, Number((agt.skills.meleeDef - 1.5).toFixed(2)));
            });
            effectsApplied.push('Ferrous weapons & armor dissolved to Tier 0');
        }

        if (payloadTags.includes('APPLY_MUTATION_FERAL') || payloadTags.includes('SPAWN_PREDATOR_CLASS')) {
            const spawned = {
                id: `proc_pred_${day}_${this.collisionHistory.length + 1}`,
                name: sectorState.eventName || 'Rusted Feral Stalker',
                risenDay: day,
                type: 'PROCEDURAL_PREDATOR',
                isFeral: true,
                threatPower: 55
            };
            AgentRosterManager.spawnedFeralWendigos.push(spawned);
            effectsApplied.push(`Spawned ${spawned.name} (Threat: ${spawned.threatPower})`);
        }

        if (payloadTags.includes('BREAK_COHESION') || payloadTags.includes('TRIGGER_ROUT') || payloadTags.includes('DROP_CARGO')) {
            AgentRosterManager.agents.forEach(agt => {
                if (!agt.alive) return;
                agt.vitals.poise = Math.max(10, (agt.vitals.poise ?? 60) - 20);
                if (agt.operatingStance?.mode === 'OUT_ON_MISSION') {
                    agt.operatingStance.mode = 'ROUTED';
                }
            });
            if (ExpeditionEngine?.activeExpeditions?.length > 0) {
                const exp = ExpeditionEngine.activeExpeditions[0];
                exp.cargoIntegrity = Math.max(0, (exp.cargoIntegrity ?? 100) - 50);
                exp.status = 'RETREATED';
                exp.logs.push(`[COLLISION ROUT] Formation shattered! Squad dropped cargo and fled.`);
            }
            effectsApplied.push('Squad cohesion broken; cargo dropped in rout');
        }

        if (payloadTags.includes('SEIZE_BARRIER_FUEL')) {
            h.barrierFuelUnits = Math.max(0, (h.barrierFuelUnits ?? 20) - 6);
            effectsApplied.push('Barrier fuel drained (-6u)');
        }
        if (payloadTags.includes('FRACTURE_ANCHOR_CHAINS') || payloadTags.includes('FREEZE_TETHER_LINKS')) {
            h.chainsIntegrity = Math.max(0, (h.chainsIntegrity ?? 100) - 10);
            effectsApplied.push('Anchor chains fractured (-10%)');
        }
        if (payloadTags.includes('SPIKE_BLIND_SPOT_ENTROPY')) {
            o.blindSpotEntropy = Math.min(100, (o.blindSpotEntropy ?? 12) + 8);
            effectsApplied.push('Blind-Spot Entropy spiked (+8%)');
        }
        if (payloadTags.includes('MANIFEST_THE_GEOMETER') && rootScope.GeometerRegistry) {
            const manifestRes = rootScope.GeometerRegistry.manifestFromCollision(sectorState);
            if (manifestRes?.manifested) {
                effectsApplied.push(`The Geometer manifested at (${manifestRes.position.x}, ${manifestRes.position.y}) [Stage ${manifestRes.dissolutionStage}]`);
            }
        }

        return effectsApplied;
    },

    increaseRandomLocalPressure(delta = 0.20) {
        const keys = Object.keys(this.registry);
        const idx = this.collisionHistory.length % keys.length;
        const pickedKey = keys[idx];
        this.reboundOffsets[pickedKey] = Math.min(0.50, Number(((this.reboundOffsets[pickedKey] || 0) + delta).toFixed(2)));
        return { pressureId: pickedKey, newOffset: this.reboundOffsets[pickedKey] };
    },

    decayReboundOffsets(step = 0.02) {
        for (const k of Object.keys(this.reboundOffsets)) {
            const next = Math.max(0, Number(((this.reboundOffsets[k] || 0) - step).toFixed(2)));
            if (next === 0) delete this.reboundOffsets[k];
            else this.reboundOffsets[k] = next;
        }
    },

    evaluateSector(sectorState = {}, threshold = 0.85) {
        const activePressures = this.getBoilingPressures(sectorState, threshold);
        if (activePressures.length >= 3) {
            return this.generateEmergentCrisis(sectorState, activePressures);
        }
        return null;
    },

    generateEmergentCrisis(sectorState = {}, pressures = []) {
        const tier1 = pressures.filter(p => p.tier === 1);
        const tier2 = pressures.filter(p => p.tier === 2);
        const tier34 = pressures.filter(p => p.tier === 3 || p.tier === 4);
        if (tier1.length === 0 || tier2.length === 0 || tier34.length === 0) return null;
        const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
        const anchor = pick(tier1);
        const catalyst = pick(tier2);
        const target = pick(tier34);

        const eventName = `${anchor.prefixDescriptor || 'Anomalous'} ${catalyst.nounDescriptor || 'Surge'} of ${target.failureNoun || 'Collapse'}`;
        const payloadTags = this.synthesizeTags(anchor, catalyst, target);
        const effectsApplied = this.applyPayload({ ...sectorState, eventName }, payloadTags);
        const rebound = this.increaseRandomLocalPressure(0.20);
        const day = rootScope.EngineParams?.worldDay || 1;
        const houseName = CampaignManager?.state?.house?.houseId || CampaignManager?.campaignMode || 'Royal Archive';
        const settlementName = CampaignManager?.state?.house?.settlementName || "World's End Gate";
        const leadSurvivor = Array.from(AgentRosterManager.agents.values()).find(a => a.alive)?.name || 'Bailiff Mallow';

        const narrativeSummary = `At the stroke of the watch in ${settlementName}, ${leadSurvivor} watched the iron wards buckle as [${anchor.prefixDescriptor} ${catalyst.nounDescriptor}] tore through the bailey—forcing the garrison to ${effectsApplied[0]?.toLowerCase() || 'fall back'} while ${houseName}'s reserves bled into the mist.`;

        const storyCascade = (rootScope.StoryLoopEngine && typeof rootScope.StoryLoopEngine.synthesizeCanonicalCascade === 'function')
            ? rootScope.StoryLoopEngine.synthesizeCanonicalCascade({
                archetype: 'COLLISION_CASCADE',
                day,
                houseName,
                settlementName,
                fuel: Math.max(1, Math.round(CampaignManager?.state?.resources?.fuel ?? 4)),
                collision: { anchor: anchor.id, catalyst: catalyst.id, target: target.id, eventName, rebound }
            })
            : null;

        const narrativeManifest = {
            narrativeKernel: {
                cause: `${anchor.id} (${anchor.currentPressure ?? 0.9}) × ${catalyst.id} (${catalyst.currentPressure ?? 0.9})`,
                targetVector: `${target.id} (${target.currentPressure ?? 0.9})`,
                intensity: (anchor.currentPressure ?? 0.9) >= 0.9 ? 'CRITICAL' : 'HIGH',
                affectedEntities: [houseName, settlementName, leadSurvivor]
            },
            narrativeSummary,
            proceduralDescription: `Because [${anchor.id}] collided with [${catalyst.id}] while [${target.id}] was strained at ${settlementName}, the ${eventName} erupted (${effectsApplied.join('; ')}).`,
            storyCascade
        };

        const record = {
            id: `collision_${day}_${this.collisionHistory.length + 1}`,
            day,
            eventName,
            anchor: anchor.id,
            catalyst: catalyst.id,
            target: target.id,
            payload_tags: payloadTags,
            effectsApplied,
            rebound,
            narrativeSummary,
            narrativeManifest
        };
        this.collisionHistory.unshift(record);

        LogDispatchManager.dispatches.unshift({
            id: record.id,
            day,
            type: 'PROCEDURAL COLLISION ANOMALY',
            sender: 'Grammar of Chaos Kernel',
            title: `⚡ ${eventName}`,
            body: `${narrativeSummary} [Audit: ${narrativeManifest.proceduralDescription} | Rebound: +20% on ${rebound.pressureId}].`,
            read: false
        });

        rootScope.EventBus?.emit('PROCEDURAL_COLLISION_EXECUTED', record);
        return record;
    }
};
rootScope.ProceduralCollisionEngine = ProceduralCollisionEngine;

// ============================================================================
// 5.08 MANIFESTO §2 & §3: EDITOR OF REALITY (FACT & RELIC VAULT) & EMISSARY DILEMMAS
// ============================================================================
export const RealityEditorVault = rootScope.RealityEditorVault || {
    facts: [],
    resolvedHistory: [],
    activeEmissaryPetition: null,
    worldQualities: {},

    resetForNewRun() {
        this.facts = [];
        this.resolvedHistory = [];
        this.activeEmissaryPetition = null;
        this.worldQualities = {
            rivalMistrust: 0,
            institutionalSchism: 0,
            scholarlyAuthority: 0,
            crownOrthodoxy: 0
        };
        this.discoverFact({
            title: "Palimpsest of the Twenty-First Parish",
            source: "Scraped Vellum Roll #77 (Archive Basement)",
            targetHouse: "House Gallows",
            valueFuel: 14,
            valueRes: 18,
            costPaid: "3 Rations, 1 Scribe Candle",
            riskDesc: "Exposes a 6,000-year chronological discrepancy in the King's Chain census.",
            credibility: 84
        });
    },

    discoverFact(opts = {}) {
        const day = rootScope.EngineParams?.worldDay || 1;
        const warBoard = CampaignManager?.getWarBoard?.() || [];
        const rival = opts.targetHouse || warBoard.find(w => w.status === 'WAR_PREP' || w.status === 'SKIRMISH')?.name || 'House Cull';
        const fact = {
            id: opts.id || `fact_${day}_${this.facts.length + this.resolvedHistory.length + 1}`,
            dayDiscovered: day,
            title: opts.title || `Unstamped ${rival} Siphon-Resin Ledger`,
            source: opts.source || `Recovered by Field Squad near ${rival} toll-markers`,
            owner: CampaignManager?.state?.house?.houseId || CampaignManager?.campaignMode || 'Royal Archive',
            targetHouse: rival,
            valueFuel: opts.valueFuel ?? 12,
            valueRes: opts.valueRes ?? 16,
            costPaid: opts.costPaid || '8h Field March & Escort Rations',
            riskDesc: opts.riskDesc || `Implicates ${rival} in unauthorized resin diversion (+10% Entropy if published).`,
            credibility: opts.credibility || Math.min(98, Math.round(65 + (RoleStateMachine.computeSquadCapabilityMetrics().avgLore * 5)))
        };
        this.facts.unshift(fact);
        rootScope.EventBus?.emit('FACT_DISCOVERED', fact);
        return fact;
    },

    resolveFact(factId, verb = 'ARCHIVE') {
        const idx = factId ? this.facts.findIndex(f => f.id === factId) : 0;
        if (idx === -1 || this.facts.length === 0) {
            return { success: false, message: "No discovered Facts or Relics in the Vault to resolve." };
        }
        const fact = this.facts.splice(idx, 1)[0];
        const act = String(verb || 'ARCHIVE').toUpperCase();
        const day = rootScope.EngineParams?.worldDay || 1;
        const h = CampaignManager.state.house;
        const o = CampaignManager.state.order;
        const syn = CampaignManager.state.syndicate;
        const pat = CampaignManager.state.patron;
        const hMods = RoleStateMachine.getHouseModifiers(h.houseId);
        const maxFuel = 60 + (hMods.maxFuelStorageBonus || 0);

        let effectSummary = '';
        this.worldQualities ??= { rivalMistrust: 0, institutionalSchism: 0, scholarlyAuthority: 0, crownOrthodoxy: 0 };
        if (act === 'PUBLISH') {
            this.worldQualities.institutionalSchism = (this.worldQualities.institutionalSchism || 0) + 1;
            o.blindSpotEntropy = Math.min(100, (o.blindSpotEntropy ?? 12) + 12);
            h.crownFavor = Math.max(0, (h.crownFavor ?? 50) - 10);
            pat.candidateSignificance = (pat.candidateSignificance ?? 25) + 18;
            CampaignManager.mutateWarBoard(fact.targetHouse, -8, 'WAR_PREP', `Public broadcast of [${fact.title}] shattered institutional legitimacy`);
            effectSummary = `📢 [PUBLISHED] Broadcast [${fact.title}] across all 20 settlements! (+12% Blind-Spot Entropy, +18 Significance, -10% Crown Favor, ${fact.targetHouse} humiliated -8 Power | World Quality [Institutional Schism: ${this.worldQualities.institutionalSchism}]).`;
        } else if (act === 'LEAK') {
            this.worldQualities.rivalMistrust = (this.worldQualities.rivalMistrust || 0) + 1;
            h.blackmailDossiers = (h.blackmailDossiers || 0) + 1;
            CampaignManager.mutateWarBoard(fact.targetHouse, -10, 'SKIRMISH', `Covert leak of [${fact.title}] triggered a targeted feudal schism`);
            effectSummary = `🗡️ [LEAKED] Secretly leaked [${fact.title}] against ${fact.targetHouse}! (${fact.targetHouse} -10 Power -> SKIRMISH, +1 Blackmail Dossier | World Quality [Rival Mistrust: ${this.worldQualities.rivalMistrust}]).`;
        } else if (act === 'SELL') {
            this.worldQualities.rivalMistrust = (this.worldQualities.rivalMistrust || 0) + 1;
            if (CampaignManager.campaignMode === 'SYNDICATE') {
                syn.contrabandResin += fact.valueFuel;
                syn.gallowsTollCollected += fact.valueRes;
            } else {
                h.barrierFuelUnits = Math.min(maxFuel, (h.barrierFuelUnits || 0) + fact.valueFuel);
            }
            FacilityEngine.settlementResources += fact.valueRes;
            effectSummary = `💰 [SOLD] Brokered [${fact.title}] for monopoly favors (+${fact.valueFuel}u Fuel/Resin, +${fact.valueRes} Settlement Resources | World Quality [Rival Mistrust: ${this.worldQualities.rivalMistrust}]).`;
        } else if (act === 'ARCHIVE') {
            this.worldQualities.scholarlyAuthority = (this.worldQualities.scholarlyAuthority || 0) + 1;
            AgentRosterManager.agents.forEach(a => {
                if (a.alive) a.skills.lore = Number((a.skills.lore + 0.5).toFixed(2));
            });
            FacilityEngine.settlementProsperity = Math.min(100, FacilityEngine.settlementProsperity + 6);
            CrisisEngine.volatilityIndex = Math.max(0, (CrisisEngine.volatilityIndex || 0) - 4);
            effectSummary = `🏛️ [ARCHIVED] Sealed [${fact.title}] in private Scriptorium vault (+0.5 Squad Lore, +6% Prosperity, -4% Volatility | World Quality [Scholarly Authority: ${this.worldQualities.scholarlyAuthority}]).`;
        } else if (act === 'SUPPRESS') {
            this.worldQualities.crownOrthodoxy = (this.worldQualities.crownOrthodoxy || 0) + 1;
            h.crownFavor = Math.min(100, (h.crownFavor ?? 50) + 12);
            h.crownScrutiny = Math.max(0, (h.crownScrutiny ?? 10) - 8);
            o.blindSpotEntropy = Math.max(0, (o.blindSpotEntropy ?? 12) - 5);
            effectSummary = `🤫 [SUPPRESSED] Buried [${fact.title}] to protect institutional order (+12% Crown Favor, -8% Scrutiny, -5% Entropy | World Quality [Crown Orthodoxy: ${this.worldQualities.crownOrthodoxy}]).`;
        } else if (act === 'DESTROY') {
            o.blindSpotEntropy = Math.max(0, (o.blindSpotEntropy ?? 12) - 10);
            CrisisEngine.volatilityIndex = Math.max(0, (CrisisEngine.volatilityIndex || 0) - 10);
            effectSummary = `🔥 [DESTROYED] Incinerated [${fact.title}] in the basalt brazier (-10% Blind-Spot Entropy, -10% Volatility; history lost forever).`;
        } else {
            this.facts.unshift(fact);
            return { success: false, message: `Unknown Editor verb: ${verb}` };
        }

        const record = { ...fact, resolvedDay: day, verb: act, effectSummary };
        this.resolvedHistory.unshift(record);
        LogDispatchManager.dispatches.unshift({
            id: `editor_${day}_${Date.now()}`,
            day,
            type: `REALITY EDITOR [${act}]`,
            sender: 'The Crow\'s Eye Vault',
            title: `${act}: ${fact.title}`,
            body: effectSummary,
            read: false
        });
        rootScope.EventBus?.emit('FACT_RESOLVED', record);
        return { success: true, verb: act, fact: record, message: effectSummary };
    },

    petitionCounter: 0,

    getHousePowerContext(houseName, powerVal) {
        const warBoard = CampaignManager?.getWarBoard?.() || [];
        const sorted = [...warBoard].sort((a, b) => b.power - a.power);
        const rankIdx = sorted.findIndex(w => w.name === houseName);
        const rank = rankIdx >= 0 ? rankIdx + 1 : 8;
        const tierDesc = powerVal >= 80 ? 'Apex Hegemon' : (powerVal >= 65 ? 'Major Monopoly Peer' : (powerVal >= 50 ? 'Regional Challenger' : 'Strained Frontier House'));
        return `Power: ${powerVal}/100 [Rank #${rank}/19 - ${tierDesc} | Garrison, Fuel & Monopoly Leverage Index]`;
    },

    generateEmissaryPetition(day = 1) {
        if (this.activeEmissaryPetition) return this.activeEmissaryPetition;
        const warBoard = CampaignManager?.getWarBoard?.() || [];
        const activeHouse = CampaignManager?.state?.house?.houseId || 'House Terminus';
        const candidates = warBoard.filter(w => w.name !== activeHouse && w.name !== 'House Aethel');
        this.petitionCounter = (this.petitionCounter || 0) + 1;
        const pickIdx = (day + this.petitionCounter * 3) % Math.max(1, candidates.length);
        const rival = candidates[pickIdx] || { name: 'House Shadowfen', monopoly: 'Pre-Fuel Matrix', power: 66, status: 'PEACE' };
        const powerContext = this.getHousePowerContext(rival.name, rival.power);

        const archetypes = [
            {
                typeId: 'TOLL_EMBARGO_PACT',
                title: `Toll Embargo Envoy from ${rival.name} (${rival.status})`,
                prompt: `An envoy from ${rival.name} (${powerContext}) offers +10u Barrier Fuel & +12 Resources in exchange for a joint toll embargo against Crown assessors. (Warning: Defying Crown toll law triggers immediate & cascading Crown retaliation!)`,
                acceptLabel: `🤝 Accept ${rival.name} Embargo (+10u Fuel, +12 Res, +5 Ally Power | ⚠️ -12% Crown Favor, +10% Scrutiny & Tariff Seizure Risk)`,
                rejectLabel: `🛡️ Reject Envoy & Uphold Crown Law (+6% Crown Favor, -4% Scrutiny | ⚠️ ${rival.name} -5 Power -> SKIRMISH)`,
                fuelGain: 10, resGain: 12, favorPenalty: 12, scrutinyGain: 10, allyPowerDelta: 5, rejectFavorGain: 6, rejectRivalPowerDelta: -5
            },
            {
                typeId: 'MONOPOLY_FUTURES_LEASE',
                title: `${rival.monopoly} Lease from ${rival.name} (${rival.status})`,
                prompt: `A factor of ${rival.name} (${powerContext}) proposes leasing their [${rival.monopoly}] surplus (+12u Fuel, +8 Resources) if you divert unstamped shipments around Royal Crucible audit clerks.`,
                acceptLabel: `📦 Sign Unstamped Lease (+12u Fuel, +8 Res, +4 Ally Power | ⚠️ -10% Crown Favor, +12% Scrutiny & +4% Unrest)`,
                rejectLabel: `⚖️ Impound Sample for Crown (+7% Crown Favor, +4 Res | ⚠️ ${rival.name} -6 Power -> WAR_PREP)`,
                fuelGain: 12, resGain: 8, favorPenalty: 10, scrutinyGain: 12, allyPowerDelta: 4, rejectFavorGain: 7, rejectRivalPowerDelta: -6
            },
            {
                typeId: 'DESERTER_EXTRADITION',
                title: `Border Extradition Demand from ${rival.name} (${rival.status})`,
                prompt: `An iron-clad herald of ${rival.name} (${powerContext}) demands a fugitive scribe hiding in your lower bailey in exchange for +15 Settlement Resources & +6u Fuel.`,
                acceptLabel: `⛓️ Extradite Fugitive (+15 Res, +6u Fuel, +4 Ally Power | ⚠️ -8% Crown Favor, +8% Scrutiny & Unrest)`,
                rejectLabel: `🏛️ Grant Sanctuary Under Crown Writ (+5% Crown Favor | ⚠️ ${rival.name} -5 Power -> SKIRMISH)`,
                fuelGain: 6, resGain: 15, favorPenalty: 8, scrutinyGain: 8, allyPowerDelta: 4, rejectFavorGain: 5, rejectRivalPowerDelta: -5
            },
            {
                typeId: 'CHAIN_FORGE_COALITION',
                title: `Anchor-Chain Compact with ${rival.name} (${rival.status})`,
                prompt: `Master smiths from ${rival.name} (${powerContext}) offer to re-temper your 50-ton anchor links (+8u Fuel, +14 Resources, +10% Chains) if you shield their illegal domestic stills from Crown Assessors.`,
                acceptLabel: `⚒️ Shield ${rival.name} Stills (+8u Fuel, +14 Res, +10% Chains | ⚠️ -14% Crown Favor, +14% Scrutiny & Crusher Raid Risk)`,
                rejectLabel: `📜 Report Stills to Crown (+8% Crown Favor, -6% Scrutiny | ⚠️ ${rival.name} -6 Power -> SKIRMISH)`,
                fuelGain: 8, resGain: 14, favorPenalty: 14, scrutinyGain: 14, allyPowerDelta: 5, rejectFavorGain: 8, rejectRivalPowerDelta: -6
            }
        ];

        const chosenArch = archetypes[(day + this.petitionCounter) % archetypes.length];
        const runicTally = rootScope.RunicTallySystem?.createRunicTallyStick
            ? rootScope.RunicTallySystem.createRunicTallyStick({
                day,
                owner: rival.name,
                recipient: activeHouse,
                verb: 'OFFERS',
                commodity: rival.monopoly || 'Barrier Fuel',
                quantity: (chosenArch.fuelGain || 0) + (chosenArch.resGain || 0),
                witnesses: ['Vane', 'Harl']
            })
            : null;

        this.activeEmissaryPetition = {
            id: `pet_${day}_${this.petitionCounter}_${Math.floor(Math.random() * 1000)}`,
            day,
            archetypeId: chosenArch.typeId,
            senderHouse: rival.name,
            senderPower: rival.power,
            powerContext,
            title: chosenArch.title,
            prompt: chosenArch.prompt,
            acceptLabel: chosenArch.acceptLabel,
            rejectLabel: chosenArch.rejectLabel,
            effects: chosenArch,
            runicTally,
            bindRuneSeal: runicTally?.ownerSeal?.sigil || 'ᛟ᛭ᛏ',
            isFirstEmissary: this.petitionCounter === 1
        };
        rootScope.EventBus?.emit('EMISSARY_ARRIVED', this.activeEmissaryPetition);
        return this.activeEmissaryPetition;
    },

    resolveEmissaryPetition(decision = 'ACCEPT') {
        if (!this.activeEmissaryPetition) {
            return { success: false, message: "No active emissary petition at the gatehouse." };
        }
        const pet = this.activeEmissaryPetition;
        this.activeEmissaryPetition = null;
        const h = CampaignManager.state.house;
        const hMods = RoleStateMachine.getHouseModifiers(h.houseId);
        const maxFuel = 60 + (hMods.maxFuelStorageBonus || 0);
        const act = String(decision || 'ACCEPT').toUpperCase();
        const eff = pet.effects || { fuelGain: 10, resGain: 12, favorPenalty: 10, scrutinyGain: 10, allyPowerDelta: 5, rejectFavorGain: 5, rejectRivalPowerDelta: -4 };

        let msg = '';
        if (act === 'ACCEPT') {
            h.barrierFuelUnits = Math.min(maxFuel, (h.barrierFuelUnits || 0) + eff.fuelGain);
            h.crownFavor = Math.max(0, (h.crownFavor ?? 65) - eff.favorPenalty);
            h.crownScrutiny = Math.min(100, (h.crownScrutiny ?? 10) + eff.scrutinyGain);
            h.unrest = Math.min(100, (h.unrest ?? 10) + 4);
            if (pet.archetypeId === 'CHAIN_FORGE_COALITION') {
                h.chainsIntegrity = Math.min(100, (h.chainsIntegrity ?? 90) + 10);
            }
            if (pet.archetypeId === 'COVERT_DOSSIER_SWAP') {
                this.discoverFact({
                    title: `${pet.senderHouse} Covert Emissary Ledger`,
                    source: `Gatehouse Emissary Pact (${pet.senderHouse})`,
                    targetHouse: pet.senderHouse,
                    valueFuel: 12,
                    valueRes: 15
                });
            }
            this.worldQualities ??= { rivalMistrust: 0, institutionalSchism: 0, scholarlyAuthority: 0, crownOrthodoxy: 0 };
            this.worldQualities.rivalMistrust = (this.worldQualities.rivalMistrust || 0) + 1;
            FacilityEngine.settlementResources += eff.resGain;
            CampaignManager.mutateWarBoard(pet.senderHouse, eff.allyPowerDelta, 'ALLIED', `Signed bilateral ${pet.archetypeId} pact`);
            CampaignManager.mutateWarBoard('House Aethel', 3, 'MOBILIZED', `Crown Assessors flagged unauthorized pact with ${pet.senderHouse}`);
            msg = `🤝 [PETITION ACCEPTED] Sealed [${pet.archetypeId}] with ${pet.senderHouse}: +${eff.fuelGain}u Fuel, +${eff.resGain} Res, ${pet.senderHouse} ALLIED (+${eff.allyPowerDelta} Power). ⚠️ ANTI-CROWN PENALTY: -${eff.favorPenalty}% Crown Favor, +${eff.scrutinyGain}% Crown Scrutiny, +4% Unrest (Cascading Crown tariff pressure active!).`;

            if (h.crownScrutiny >= 45 && !h.taxExempt) {
                const fine = Math.min(h.barrierFuelUnits, 5);
                h.barrierFuelUnits = Math.max(0, h.barrierFuelUnits - fine);
                msg += ` ⚔️ [CASCADING CROWN RETALIATION] Royal Bailiffs immediately seized -${fine}u Fuel in punitive tariff fines for defying the Crown!`;
            }
        } else {
            h.crownFavor = Math.min(100, (h.crownFavor ?? 50) + eff.rejectFavorGain);
            h.crownScrutiny = Math.max(0, (h.crownScrutiny ?? 10) - 4);
            this.worldQualities ??= { rivalMistrust: 0, institutionalSchism: 0, scholarlyAuthority: 0, crownOrthodoxy: 0 };
            this.worldQualities.rivalMistrust = (this.worldQualities.rivalMistrust || 0) + 1;
            CampaignManager.mutateWarBoard(pet.senderHouse, eff.rejectRivalPowerDelta, 'SKIRMISH', `Envoy turned away at the gatehouse`);
            msg = `🛡️ [PETITION REJECTED] Turned away ${pet.senderHouse} envoy: +${eff.rejectFavorGain}% Crown Favor, -4% Scrutiny. ⚠️ CASCADING FALLOUT: ${pet.senderHouse} (${eff.rejectRivalPowerDelta} Power -> SKIRMISH) has declared a retaliatory road hazard against your caravans!`;
        }
        return { success: true, decision: act, message: msg };
    }
};
rootScope.RealityEditorVault = RealityEditorVault;

// ============================================================================
// 5.1 CAMPAIGN COMMAND MANAGER
// ============================================================================
const CampaignManager = rootScope.CampaignManager || {
    campaignMode: 'HOUSE',
    activeFaction: null,
    dayStarted: 0,
    victoryConditionsMet: false,
    collapseTriggered: false,
    collapseReason: null,
    scoutedNodes: new Set(['the capital', 'oakhaven', 'gallows hill', "mire's edge", 'blackwood', 'hollow creek', 'ashen hold']),

    isSettlementInForestZone(settlementObj = {}) {
        const id = Number(settlementObj.id ?? 0);
        const nameLower = String(settlementObj.name || '').toLowerCase();
        // Inner Forest Zone ($r = 0..100km$): The Capital (0) + First 10 Inner Forest Parishes (IDs 1..10, excluding #7 Epitaph on Mountain Event Horizon)
        if (id === 7 || settlementObj.hiddenGapKeeper || nameLower === 'epitaph') return false;
        if (id >= 0 && id <= 10) return true;
        return this.scoutedNodes?.has?.(nameLower) || this.scoutedNodes?.has?.(String(id)) || false;
    },

    revealFogOfWarNode(targetNameOrId) {
        this.scoutedNodes ??= new Set();
        const key = String(targetNameOrId || '').toLowerCase().trim();
        if (!key) return false;
        this.scoutedNodes.add(key);
        const matched = CANONICAL_BEDROCK_SETTLEMENTS.find(s => s.name.toLowerCase() === key || s.house.toLowerCase() === key || String(s.id) === key);
        if (matched) {
            this.scoutedNodes.add(matched.name.toLowerCase());
            this.scoutedNodes.add(String(matched.id));
        }
        return true;
    },

    canPlayerManageSettlement(settlementName) {
        if (!settlementName) return false;
        return Boolean(this.state.ownedSettlements?.[settlementName]);
    },

    state: {
        ownedSettlements: {},
        house: {
            houseId: 'House Terminus',
            settlementName: "World's End Gate",
            barrierFuelUnits: 28,
            chainsIntegrity: 100,
            guardiansCount: 300,
            shiftCountdown: 14,
            crownFavor: 65,
            crownDemand: 16,
            autarkyLevel: 0,
            crownScrutiny: 10,
            hasHorizonDispensation: true,
            assignedBailiffId: null,
            sanctuaryBuilt: false,
            privateWingOpen: false,
            unrest: 10,
            blackmailDossiers: 0,
            activeCaravans: [],
            dreamSiphon: 30
        },
        order: { orderName: "Obsidian Citadel Directorate (OCP)", containedAnomalies: 4, form12BReports: 2, dustWardenScrubs: 5, blindSpotEntropy: 12, dreamSiphon: 30, taxExempt: true, crownDemand: 0 },
        syndicate: { syndicateName: "Under-Chain Contraband Ring", baseSettlement: "Gallows-Gate Sluices", mineralSaltStock: 150, contrabandResin: 45, gallowsTollCollected: 80, dreamSiphon: 30 },
        dune: { flotillaName: "Dust-Haven", riverStreamline: "Silt Veil", cleanedWaterStock: 80, dailyWaterConsumption: 5, mooringTetherIntegrity: 100, driftDistanceKm: 0, dreamSiphon: 30 },
        patron: { candidateSignificance: 25, symbolicDreamsSent: 0, verifiedTruths: 0, legendaryAwakenings: 0, dreamSiphon: 30 },
        sovereign: {
            title: "The Pale Sovereign (Frost-Bound)",
            isAscended: false,
            yearsEndured: 0,
            significanceHarvested: 0,
            heraldsMutated: 0,
            lastSummonDay: -10,
            bankedCharge: 0,
            summonCooldown: 3,
            dreamSiphon: 30
        }
    },

    init() {
        rootScope.EventBus?.on('HEARTBEAT_T12H', () => this.tickDayCycle());
        rootScope.EventBus?.on('DAY_TICK', () => this.processDailyLogistics());
    },

    selectRole(roleKey = 'NOBLE_HOUSE', customHouseId = null) {
        const key = (roleKey || 'NOBLE_HOUSE').toUpperCase();
        this.activeRole = key;

        // Reset system state for new run
        if (rootScope.EngineParams) rootScope.EngineParams.worldDay = 1;
        this.currentHour = 6;

        // Reset Engines & Log Manager headlessly
        rootScope.FacilityEngine?.resetForNewRun?.();
        if (rootScope.ExpeditionEngine) {
            rootScope.ExpeditionEngine.activeExpeditions = [];
            rootScope.ExpeditionEngine.completedLogs = [];
        }
        AgentRosterManager.agents.clear();
        AgentRosterManager.feralWendigoQueue = [];
        AgentRosterManager.spawnedFeralWendigos = [];
        AgentRosterManager.squadArmoryStock = ['ironwood_spear', 'widow_resin_blade', 'kinetic_silk_coat', 'grimsby_plate', 'gloom_lens_lantern'];
        LogDispatchManager.dispatches = [];
        LogDispatchManager.unreadCount = 0;
        InterrogationDesk.suspects.clear();
        CrucibleNarrativeEngine.biographies.clear();
        CrucibleNarrativeEngine.crucibles.clear();
        this.resetWarBoard();
        this.scoutedNodes = new Set(['0', '1', '2', '3', '4', '5', '6', '8', '9', '10', 'the capital', 'oakhaven', 'gallows hill', "mire's edge", 'blackwood', 'hollow creek', 'ashen hold', "crow's perch", "widow's web", 'thornbury']);
        RealityEditorVault.resetForNewRun();
        rootScope.ForestOverworldEngine?.resetForNewRun?.();
        RoleStateMachine.transitionTo('MORNING_BRIEFING');

        if (key === 'NOBLE_HOUSE') {
            const picked = (customHouseId && NOBLE_HOUSE_PROFILES.find(h => h.houseId.toLowerCase() === customHouseId.toLowerCase()))
                || NOBLE_HOUSE_PROFILES[Math.floor(Math.random() * NOBLE_HOUSE_PROFILES.length)];
            const hMods = RoleStateMachine.getHouseModifiers(picked.houseId);

            this.campaignMode = 'HOUSE';
            this.activeFaction = picked.houseId;
            this.dayStarted = rootScope.EngineParams?.worldDay || 1;
            this.victoryConditionsMet = false;
            this.collapseTriggered = false;
            this.collapseReason = null;

            Object.assign(this.state.house, {
                houseId: picked.houseId,
                settlementName: picked.seat,
                rulerName: picked.ruler,
                monopoly: picked.monopoly,
                monopolyBonus: picked.bonusDesc,
                barrierFuelUnits: picked.fuelStart,
                maxFuelUnits: 60 + (hMods.maxFuelStorageBonus || 0),
                chainsIntegrity: 100,
                guardiansCount: 0,
                shiftCountdown: 14,
                crownFavor: picked.favorStart,
                crownDemand: 16,
                autarkyLevel: 0,
                crownScrutiny: 10,
                hasHorizonDispensation: false,
                assignedBailiffId: null,
                sanctuaryBuilt: false,
                privateWingOpen: false,
                unrest: Math.max(0, 10 + (hMods.unrestStartDelta || 0)),
                blackmailDossiers: picked.startDossiers || hMods.startDossiers || 0,
                activeCaravans: [],
                dreamSiphon: 30
            });

            AgentRosterManager.agents.clear();
            [
                ['agt_1', picked.ruler, 'WAR_MASTER'],
                ['agt_2', 'House Bailiff Mallow', 'SCOUT'],
                ['agt_3', 'Ward-Captain Maris', 'WARDEN'],
                ['agt_4', 'Apprentice Jon', 'APPRENTICE']
            ].forEach(([id, name, arch]) => {
                const a = AgentRosterManager.createAgent(id, name, arch);
                a.assignedHouseId = picked.houseId;
                if (hMods.poiseFloorBonus) {
                    a.vitals.poise = Math.min(100, (a.vitals.poise ?? 60) + hMods.poiseFloorBonus);
                }
            });

            LogDispatchManager.dispatches.unshift({
                id: `disp_role_${Date.now()}`,
                day: this.dayStarted,
                type: 'ROYAL ARCHIVE CHARTER',
                sender: 'The Obsidian Citadel (Crown Assessor)',
                title: `Charter Confirmed: ${picked.houseId} (${picked.seat})`,
                body: `Ruler ${picked.ruler} registered under the King's Chain. Monopoly: [${picked.monopoly}] (${picked.bonusDesc}). Weekly Crown Fuel Quota: 16u. Warning: Unauthorized domestic fuel stills are strictly prohibited outside World's End Gate.`,
                read: false
            });

            rootScope.EventBus?.emit('CAMPAIGN_INITIALIZED', { mode: 'HOUSE', role: key, house: picked });
            return this.getCampaignStatus();
        }

        if (key === 'TERMINUS') {
            Object.assign(this.state.house, {
                houseId: 'House Terminus',
                settlementName: "World's End Gate",
                rulerName: 'High Marshal Vane',
                monopoly: 'Horizon Gate Defense & 3-Stage Bone-Carving Cultivation',
                monopolyBonus: 'Legal Horizon Stills Dispensation & 300 Guardians',
                barrierFuelUnits: 28,
                chainsIntegrity: 100,
                guardiansCount: 300,
                shiftCountdown: 14,
                crownFavor: 65,
                crownDemand: 16,
                autarkyLevel: 0,
                crownScrutiny: 10,
                hasHorizonDispensation: true,
                assignedBailiffId: null,
                sanctuaryBuilt: false,
                privateWingOpen: false,
                unrest: 10,
                blackmailDossiers: 0,
                activeCaravans: [],
                dreamSiphon: 30
            });
            return this.selectCampaign('HOUSE', 'House Terminus');
        }

        const roleToMode = {
            GUILD: 'ORDER',
            GUILD_LEADER: 'ORDER',
            MERCHANT: 'PATRON',
            MERCHANT_PATRON: 'PATRON',
            SYNDICATE: 'SYNDICATE',
            SOVEREIGN: 'SOVEREIGN',
            PALE_SOVEREIGN: 'SOVEREIGN',
            DUNE: 'DUNE',
            ORDER: 'ORDER',
            PATRON: 'PATRON',
            HOUSE: 'HOUSE'
        };
        if (roleToMode[key] === 'SOVEREIGN') {
            Object.assign(this.state.sovereign, {
                title: "The Pale Sovereign (Frost-Bound)",
                isAscended: false,
                yearsEndured: 0,
                significanceHarvested: 0,
                heraldsMutated: 0,
                lastSummonDay: -10,
                bankedCharge: 1,
                summonCooldown: 3,
                dreamSiphon: 30
            });
        }
        return this.selectCampaign(roleToMode[key] || 'HOUSE');
    },

    selectCampaign(mode, customFactionId = null) {
        const validModes = ['HOUSE', 'ORDER', 'SYNDICATE', 'DUNE', 'PATRON', 'SOVEREIGN'];
        const chosen = (mode || 'HOUSE').toUpperCase();
        if (!validModes.includes(chosen)) throw new Error(`Unknown campaign mode: ${mode}`);
        this.campaignMode = chosen;
        this.activeFaction = customFactionId;
        this.dayStarted = rootScope.EngineParams?.worldDay || 1;
        this.victoryConditionsMet = false;
        this.collapseTriggered = false;
        this.collapseReason = null;
        if (this.state[chosen.toLowerCase()]) {
            this.state[chosen.toLowerCase()].dreamSiphon = 30;
        }
        if (rootScope.CrisisEngine) {
            rootScope.CrisisEngine.pendingDreamIntervention = false;
        }

        // Re-seed roster & starting armory for the selected campaign mode
        AgentRosterManager.agents.clear();
        AgentRosterManager.squadArmoryStock = ['ironwood_spear', 'widow_resin_blade', 'kinetic_silk_coat', 'grimsby_plate', 'gloom_lens_lantern'];
        this._seedInitialRoster();

        if (LogDispatchManager.dispatches.length === 0) {
            LogDispatchManager.generateDailyDispatches(rootScope.EngineParams?.worldDay || 1, this.campaignMode, this.state);
        }

        rootScope.EventBus?.emit('CAMPAIGN_INITIALIZED', { mode: this.campaignMode });
        return this.getCampaignStatus();
    },

    _seedInitialRoster() {
        const seeds = {
            HOUSE: [['agt_1', 'High Marshal Vane', 'WAR_MASTER'], ['agt_2', 'Scout-Sergeant Kaelen', 'SCOUT'], ['agt_3', 'Warden Maris', 'WARDEN'], ['agt_4', 'Apprentice Jon', 'APPRENTICE']],
            ORDER: [['agt_1', 'Director Jess Nedaf', 'INSPECTOR'], ['agt_2', 'Chronicler Elyse', 'SCRIBE'], ['agt_3', 'Dust-Warden Gareth', 'WARDEN']],
            SYNDICATE: [['agt_1', 'Sluice-Boss Harl', 'CARTEL_LEADER'], ['agt_2', 'Vance the Leech', 'SMUGGLER'], ['agt_3', 'Iron-Jaw Ron', 'ENFORCER']],
            DUNE: [['agt_1', 'Matron Morwen', 'ELDER_KEEPER'], ['agt_2', 'Sand-Pilot Dane', 'PILOT'], ['agt_3', 'Dredger Cael', 'DREDGER']],
            PATRON: [['agt_1', 'Lyra the Keen', 'SURVIVOR'], ['agt_2', 'Justin the Fowler', 'HUNTER']],
            SOVEREIGN: [['agt_1', 'The Bound Huntsman', 'PREDATOR']]
        };
        (seeds[this.campaignMode] || []).forEach(([id, name, arch]) => AgentRosterManager.createAgent(id, name, arch));
    },

    getCampaignStatus() {
        const day = rootScope.EngineParams?.worldDay || 1;
        return {
            mode: this.campaignMode,
            day,
            daysActive: day - this.dayStarted,
            victory: this.victoryConditionsMet,
            collapsed: this.collapseTriggered,
            collapseReason: this.collapseReason,
            state: this.state[this.campaignMode.toLowerCase()] || {}
        };
    },

    tickDayCycle() {
        this.checkSovereignCooldown();
    },

    processDailyLogistics() {
        const day = rootScope.EngineParams?.worldDay || 1;
        RoleStateMachine.transitionTo('FIELD_OPERATIONS');
        AgentRosterManager.tickDailyDrills();

        if (this.campaignMode === 'HOUSE') {
            const h = this.state.house;
            const hMods = RoleStateMachine.getHouseModifiers(h.houseId);
            const maxFuel = 60 + (hMods.maxFuelStorageBonus || 0);
            const baseBurn = 4 + (hMods.dailyFuelBurnDelta || 0) - Math.floor((h.autarkyLevel || 0) / 35);
            const consumption = Math.max(1, baseBurn - (hMods.dailyFuelSynthBonus || 0));
            h.barrierFuelUnits = Math.max(0, Math.min(maxFuel, h.barrierFuelUnits - consumption));
            h.shiftCountdown = 14 - (day % 14);
            if (hMods.dailyUnrestDecay) {
                h.unrest = Math.max(0, (h.unrest || 0) - hMods.dailyUnrestDecay);
            }

            if (day % 14 === 0) {
                AgentRosterManager.applyShiftSurvivalConditions(h.barrierFuelUnits > 0, h.barrierFuelUnits <= 0, false);
                h.crownDemand = 14 + Math.floor(Math.random() * 8);

                if (!h.hasHorizonDispensation && h.crownScrutiny > 65) {
                    h.barrierFuelUnits = Math.floor(h.barrierFuelUnits / 2);
                    h.autarkyLevel = Math.max(0, h.autarkyLevel - 30);
                    h.crownFavor = Math.max(0, h.crownFavor - 25);
                    rootScope.EventBus?.emit('UI_LOG', '⚔️ [CROWN INQUEST] Inquisitorial Crusher Force raided unauthorized stills! Fuel seized.');
                }
            }

            h.activeCaravans = (h.activeCaravans || []).filter(c => {
                c.daysLeft--;
                if (c.daysLeft <= 0) {
                    const yieldAdjusted = Math.round(c.yieldFuel * (hMods.caravanYieldMult || 1));
                    h.barrierFuelUnits = Math.min(maxFuel, h.barrierFuelUnits + yieldAdjusted);
                    rootScope.EventBus?.emit('UI_LOG', `📦 [TRADE] Caravan returned from ${c.dest}: +${yieldAdjusted} Barrier Fuel secured.`);
                    return false;
                }
                return true;
            });

            if (h.barrierFuelUnits <= 0 && (hMods.deepOilReserveBonus || 0) > 0 && !h._usedDeepOilEmergency) {
                h._usedDeepOilEmergency = true;
                h.barrierFuelUnits = hMods.deepOilReserveBonus * 3;
                rootScope.EventBus?.emit('UI_LOG', `🛢️ [HOUSE WRAITH] Leviathan Deep-Oil reserve vats tapped (+${h.barrierFuelUnits}u emergency burn).`);
            }

            if (h.barrierFuelUnits <= 0) {
                const chainLoss = Math.round(15 * (hMods.chainDecayMult || 1));
                h.chainsIntegrity = Math.max(0, h.chainsIntegrity - chainLoss);
                if (h.chainsIntegrity <= 0) {
                    this.collapseTriggered = true;
                    this.collapseReason = "Runic barrier depleted; anchor chains snapped in the White Void.";
                }
            }
        } else if (this.campaignMode === 'ORDER') {
            const o = this.state.order;
            const facMult = RoleStateMachine.computeFacilityMultipliers();
            const entropyChance = Math.max(0.08, 0.25 - facMult.inquestLv * 0.05);
            if (Math.random() < entropyChance) o.blindSpotEntropy = Math.min(100, o.blindSpotEntropy + 2);
            if (o.blindSpotEntropy >= 85) {
                this.collapseTriggered = true;
                this.collapseReason = "Reality leak exceeded threshold; memory of 6,000-year blind spot leaked.";
                ShadowInfluenceEngine.revealEpitaph(o.blindSpotEntropy);
            }
        } else if (this.campaignMode === 'DUNE') {
            const d = this.state.dune;
            d.cleanedWaterStock = Math.max(0, d.cleanedWaterStock - d.dailyWaterConsumption);
            d.driftDistanceKm += 0.12;
            if (d.cleanedWaterStock <= 0) {
                d.mooringTetherIntegrity = Math.max(0, d.mooringTetherIntegrity - 20);
                if (d.mooringTetherIntegrity <= 0) {
                    this.collapseTriggered = true;
                    this.collapseReason = "Cleaned water depleted; flotilla tethers snapped into Sand Churn.";
                }
            }
        } else if (this.campaignMode === 'SOVEREIGN') {
            const sov = this.state.sovereign;
            sov.yearsEndured = Number((sov.yearsEndured + 1 / 365).toFixed(2));
        } else if (this.campaignMode === 'PATRON' && this.state.patron) {
            if (day % 14 === 0) {
                const p = this.state.patron;
                p.candidateSignificance = Math.max(10, Math.min(95, (p.candidateSignificance ?? 25) + (Math.random() < 0.5 ? 8 : -7)));
            }
        }

        const currentRoleState = this.state[this.campaignMode.toLowerCase()];
        if (currentRoleState && typeof currentRoleState.dreamSiphon === 'number') {
            currentRoleState.dreamSiphon = Math.min(100, currentRoleState.dreamSiphon + 2);
        }

        if (day % 14 === 0) {
            AgentRosterManager.processShiftWendigoRebirths(day);
            ProceduralCollisionEngine.decayReboundOffsets?.(0.05);
        }

        const activeFeralCount = AgentRosterManager.spawnedFeralWendigos?.length || 0;
        if (activeFeralCount > 0 && rootScope.CrisisEngine) {
            rootScope.CrisisEngine.volatilityIndex = Math.min(100, (rootScope.CrisisEngine.volatilityIndex || 0) + Math.min(4, Number((activeFeralCount * 0.5).toFixed(1))));
        }

        if (day % 3 === 0 && !RealityEditorVault.activeEmissaryPetition) {
            RealityEditorVault.generateEmissaryPetition(day);
        }

        const daysActive = day - this.dayStarted;
        this.tickDailyWarBoard(day);
        CaravanLogisticsEngine.ensureInitialized(this.settlements, (s, i, n) => ForestOverworldEngine.getSettlementCoords(s, i, n));
        const caravanTick = CaravanLogisticsEngine.advanceNetworkTick(1.0);
        ShadowInfluenceEngine.tickDailyShadowOps(day, this.state);
        CrisisEngine.tickDailyVolatility(daysActive, this.activeRole || this.campaignMode, this.state.house);
        if (CrisisEngine.isGracePeriodComplete(daysActive) && !CrisisEngine.activeCrisis && (day - (ProceduralCollisionEngine.lastCollisionDay ?? -999)) >= 28) {
            const _coll = ProceduralCollisionEngine.evaluateSector({}, 0.85);
            if (_coll) {
                ProceduralCollisionEngine.lastCollisionDay = day;
                const _ct = _coll.payload_tags || [];
                const _cSig = (_ct.includes('FRACTURE_ANCHOR_CHAINS') || _ct.includes('MANIFEST_THE_GEOMETER') || _ct.includes('TARGET_ALL_FERROUS')) ? 0.65 : 0.45;
                rootScope.EventBus?.emit('WORLD_STATE_CHANGE', { name: _coll.eventName || _coll.id || 'Procedural Collision', baseSignificance: _cSig, day });
            }
        }
        CrisisEngine.compileDailyReconciliation(day, this.activeRole || this.campaignMode);
        const _civDeltas = globalThis.CivilizationState?.deltas;
        if (_civDeltas) {
            const _pushD = (k, v) => { if (_civDeltas[k] !== undefined && Number.isFinite(v)) _civDeltas[k] = Math.max(-0.25, Math.min(0.25, _civDeltas[k] + v)); };
            if (this.campaignMode === 'HOUSE') {
                const _h = this.state.house || {};
                if ((_h.barrierFuelUnits ?? 20) <= 0) {
                    _pushD('MATERIAL_STRESS', 0.024); _pushD('BIOLOGICAL_LOAD', 0.018); _pushD('FEAR_LOAD', 0.016); _pushD('WORLD_ENTROPY', 0.012);
                } else if ((_h.barrierFuelUnits ?? 20) <= 10) {
                    _pushD('MATERIAL_STRESS', 0.010); _pushD('FEAR_LOAD', 0.008);
                }
                if ((_h.chainsIntegrity ?? 100) <= 30) { _pushD('TRUST_DENSITY', -0.016); _pushD('COHESION_INDEX', -0.014); _pushD('LEGITIMACY_INDEX', -0.012); }
                if ((_h.unrest ?? 0) >= 40) { _pushD('VIOLENCE_POTENTIAL', 0.015); _pushD('LEGITIMACY_INDEX', -0.010); }
                if ((_h.crownScrutiny ?? 0) >= 50) { _pushD('FEAR_LOAD', 0.010); _pushD('TRUTH_DECAY', 0.008); }
            } else if (this.campaignMode === 'ORDER') {
                const _ent = Math.max(0, Math.min(1, (this.state.order?.blindSpotEntropy ?? 0) / 100));
                _pushD('TRUTH_DECAY', _ent * 0.032); _pushD('DISCOVERY_PRESSURE', _ent * 0.028); _pushD('WORLD_ENTROPY', _ent * 0.020); _pushD('GEOLOGICAL_DISSONANCE', _ent * 0.056);
            } else if (this.campaignMode === 'SYNDICATE') {
                const _r = Math.min(1, Math.log10(1 + Math.max(0, this.state.syndicate?.contrabandResin ?? 0)) / 5);
                _pushD('TRUST_DENSITY', -_r * 0.026); _pushD('LEGITIMACY_INDEX', -_r * 0.024); _pushD('VIOLENCE_POTENTIAL', _r * 0.022); _pushD('TRUTH_DECAY', _r * 0.018);
            } else if (this.campaignMode === 'DUNE') {
                const _d = this.state.dune || {};
                if ((_d.cleanedWaterStock ?? 80) <= 10) { _pushD('MATERIAL_STRESS', 0.028); _pushD('BIOLOGICAL_LOAD', 0.022); _pushD('VIOLENCE_POTENTIAL', 0.018); }
                if ((_d.mooringTetherIntegrity ?? 100) <= 30) { _pushD('FEAR_LOAD', 0.020); _pushD('COHESION_INDEX', -0.016); }
                _pushD('GEOLOGICAL_DISSONANCE', Math.min(1, Math.max(0, _d.driftDistanceKm ?? 0) / 500) * 0.058);
            } else if (this.campaignMode === 'PATRON') {
                const _sig = Math.min(1, Math.max(0, this.state.patron?.candidateSignificance ?? 25) / 100);
                _pushD('SIGNIFICANCE_DENSITY', _sig * 0.026); _pushD('DISCOVERY_PRESSURE', _sig * 0.020);
            } else if (this.campaignMode === 'SOVEREIGN') {
                const _hr = Math.min(1, Math.log10(1 + Math.max(0, this.state.sovereign?.significanceHarvested ?? 0)) / 6);
                _pushD('SIGNIFICANCE_DENSITY', _hr * 0.030); _pushD('WORLD_ENTROPY', _hr * 0.018); _pushD('LEGITIMACY_INDEX', -_hr * 0.012);
            }
            if (activeFeralCount > 0) {
                const _fs = Math.min(1, activeFeralCount / 10);
                _pushD('FEAR_LOAD', _fs * 0.015); _pushD('VIOLENCE_POTENTIAL', _fs * 0.014); _pushD('BIOLOGICAL_LOAD', _fs * 0.010);
            }
            if (CrisisEngine.activeCrisis) {
                _pushD('WORLD_ENTROPY', 0.012); _pushD('TRUTH_DECAY', 0.010); _pushD('VIOLENCE_POTENTIAL', 0.010); _pushD('TRUST_DENSITY', -0.012);
            }
        }
        RoleStateMachine.transitionTo(CrisisEngine.activeCrisis ? 'CRISIS_TRIAGE' : 'EVENING_RECONCILIATION');
        LogDispatchManager.generateDailyDispatches(day, this.campaignMode, this.state);
    },
    dispatchAction(actionType, arg = null) {
        const day = rootScope.EngineParams?.worldDay || 1;
        let res = { success: false, message: "" };
        const act = (actionType || '').toUpperCase();

        if (act === 'PATROL') {
            const sq = RoleStateMachine.computeSquadCapabilityMetrics();
            const hMods = RoleStateMachine.getHouseModifiers(this.state.house?.houseId);
            res = { success: true, message: "Scout patrol dispatched into mist. Observed subtle coordinate drift on marker posts." };
            const interceptChance = Math.min(0.85, 0.35 + (sq.avgSurvival * 0.04) + (hMods.patrolSurvivalBonus || 0));
            if (this.campaignMode === 'HOUSE' && (Math.random() < interceptChance || hMods.patrolResinBonus)) {
                const resinGain = Math.round((6 + (hMods.patrolResinBonus || 0)) * (1 + (sq.avgSurvival - 2) * 0.1));
                const maxFuel = 60 + (hMods.maxFuelStorageBonus || 0);
                this.state.house.barrierFuelUnits = Math.min(maxFuel, this.state.house.barrierFuelUnits + resinGain);
                res.message += ` Intercepted an unmonitored wagon with ${resinGain} units cold pine resin.`;
            }
        } else if (act === 'REQUISITION_FUEL') {
            const h = this.state.house;
            const hMods = RoleStateMachine.getHouseModifiers(h.houseId);
            const facMult = RoleStateMachine.computeFacilityMultipliers();
            const gain = Math.round((14 + (hMods.emergencyFuelBonus || 0)) * facMult.productionMult);
            const maxFuel = 60 + (hMods.maxFuelStorageBonus || 0);
            h.barrierFuelUnits = Math.min(maxFuel, h.barrierFuelUnits + gain);
            h.unrest = Math.min(100, (h.unrest ?? 10) + 4);
            res = { success: true, message: `Emergency levy executed: +${gain} Barrier Fuel secured for ${h.settlementName || "World's End Gate"} (+4% Unrest).` };
        } else if (act === 'CROWN_FILL_FULL') {
            if (this.campaignMode === 'ORDER' || this.activeRole === 'GUILD_LEADER' || this.activeRole === 'GUILD') {
                return { success: false, message: "Obsidian Citadel Protocol is a covert Shadow Directorate — permanently exempt from Crown taxes and tithes." };
            }
            const h = this.state.house;
            const hMods = RoleStateMachine.getHouseModifiers(h.houseId);
            if (h.barrierFuelUnits < h.crownDemand) return { success: false, message: `Insufficient fuel (${h.barrierFuelUnits}/${h.crownDemand}u).` };
            h.barrierFuelUnits -= h.crownDemand;
            const favorGain = 20 + (hMods.crownTitheFavorBonus || 0);
            h.crownFavor = Math.min(100, h.crownFavor + favorGain);
            this.mutateWarBoard(h.houseId, 3);
            res = { success: true, message: `Full Crown quota fulfilled (-${h.crownDemand}u Fuel, +${favorGain} Crown Favor). Local moats run thin.` };
        } else if (act === 'CROWN_FILL_PARTIAL') {
            if (this.campaignMode === 'ORDER' || this.activeRole === 'GUILD_LEADER' || this.activeRole === 'GUILD') {
                return { success: false, message: "Obsidian Citadel Protocol is a covert Shadow Directorate — permanently exempt from Crown taxes and tithes." };
            }
            const h = this.state.house;
            const half = Math.floor(h.crownDemand / 2);
            h.barrierFuelUnits = Math.max(0, h.barrierFuelUnits - half);
            h.crownFavor = Math.min(100, h.crownFavor + 5);
            res = { success: true, message: `Partial tribute delivered (-${half}u Fuel, +5 Crown Favor). Royal Assessors noted compromise.` };
        } else if (act === 'CROWN_DENY') {
            if (this.campaignMode === 'ORDER' || this.activeRole === 'GUILD_LEADER' || this.activeRole === 'GUILD') {
                return { success: true, message: "Obsidian Citadel operates outside Crown tax jurisdiction (0u Tithe Required)." };
            }
            const h = this.state.house;
            h.crownFavor = Math.max(0, h.crownFavor - 15);
            h.crownScrutiny = Math.min(100, (h.crownScrutiny ?? 10) + 12);
            h.unrest = Math.min(100, (h.unrest ?? 10) + 6);
            FacilityEngine.settlementResources = Math.max(0, FacilityEngine.settlementResources - 5);
            this.mutateWarBoard('House Aethel', 3, 'MOBILIZED', `Crown Assessors imposed tariff embargo after tithe denial`);
            res = { success: true, message: `⚠️ [CROWN TITHE DENIED] Preserved local fuel, but Royal Assessors imposed immediate anti-Crown sanctions: -15% Crown Favor, +12% Crown Scrutiny, +6% Unrest, and -5u Settlement Resources seized at the toll-gate!` };
        } else if (act === 'DEVELOP_AUTARKY') {
            const h = this.state.house;
            const hMods = RoleStateMachine.getHouseModifiers(h.houseId);
            const facMult = RoleStateMachine.computeFacilityMultipliers();
            const autarkyGain = Math.round(15 * (hMods.stillEfficiencyMult || 1) * facMult.productionMult);
            h.autarkyLevel = Math.min(100, h.autarkyLevel + autarkyGain);
            if (!h.hasHorizonDispensation) h.crownScrutiny += 15;
            res = { success: true, message: `Domestic stills expanded (+${autarkyGain}% -> Autarky: ${h.autarkyLevel}%). ${h.hasHorizonDispensation ? 'Terminus Horizon Dispensation legalizes stills.' : 'Crown scrutiny rose!'}` };
        } else if (act === 'PROXY_RAID') {
            const h = this.state.house;
            const hMods = RoleStateMachine.getHouseModifiers(h.houseId);
            const sq = RoleStateMachine.computeSquadCapabilityMetrics();
            const facMult = RoleStateMachine.computeFacilityMultipliers();
            const targetEntry = this.mutateWarBoard(arg || 'House Shadowfen', -6, 'SKIRMISH');
            const seized = Math.round(16 * (hMods.proxyRaidYieldMult || 1) * facMult.martialMult * (1 + (sq.avgMartial - 2) * 0.08));
            const maxFuel = 60 + (hMods.maxFuelStorageBonus || 0);
            h.barrierFuelUnits = Math.min(maxFuel, h.barrierFuelUnits + seized);
            res = { success: true, message: `Covert proxy raid ambushed ${targetEntry?.name || 'rival'} supply line: +${seized} units cold resin seized (${targetEntry?.name || 'Rival'} power dropped to ${targetEntry?.power || 60}).` };
        } else if (act === 'PROXY_SABOTAGE') {
            const sq = RoleStateMachine.computeSquadCapabilityMetrics();
            const drop = -Math.max(5, Math.round(6 + sq.avgStealth));
            const targetEntry = this.mutateWarBoard(arg || 'House Cull', drop, 'DEFENSIVE');
            res = { success: true, message: `${targetEntry?.name || 'Rival house'} ballistas sabotaged with bone-dust (${drop} Power -> ${targetEntry?.power || 55}, Posture: ${targetEntry?.status || 'DEFENSIVE'}).` };
        } else if (act === 'CONSTRUCT_SANCTUARY') {
            this.state.house.sanctuaryBuilt = true;
            res = { success: true, message: "Sanctuary of the Hearth sealed beneath bedrock. +15% population recovery during Shifts." };
        } else if (act === 'OPEN_PRIVATE_WING') {
            const h = this.state.house;
            h.privateWingOpen = true;
            h.blackmailDossiers++;
            h.unrest += 15;
            res = { success: true, message: "Private wing opened to visiting noble elites: +50 Gold, +1 Blackmail Dossier. Lower-bailey unrest rose." };
        } else if (act === 'ASSIGN_BAILIFF') {
            this.state.house.assignedBailiffId = arg || 'agt_1';
            res = { success: true, message: `Logistics Bailiff assigned (${this.state.house.assignedBailiffId}). Official House trade caravans unlocked!` };
        } else if (act === 'DISPATCH_CARAVAN') {
            const h = this.state.house;
            const hMods = RoleStateMachine.getHouseModifiers(h.houseId);
            const facMult = RoleStateMachine.computeFacilityMultipliers();
            if (!h.assignedBailiffId) h.assignedBailiffId = 'agt_1';
            const expectedYield = Math.round(18 * (hMods.caravanYieldMult || 1) * facMult.tradeMult);
            h.activeCaravans.push({ dest: arg || 'Oakhaven', daysLeft: 4, yieldFuel: expectedYield });
            res = { success: true, message: `Official House Trade Caravan departed for ${arg || 'Oakhaven'} under Bailiff seal (Returns in 4 days with ~${expectedYield}u Fuel).` };
        } else if (act === 'RECALL_CARAVAN') {
            res = ExpeditionEngine.recallExpedition(arg || null);
        } else if (act === 'CULTIVATE_RUNIC') {
            res = AgentRosterManager.cultivateTerminusRunic(arg || 'agt_1', this.state.house);
        } else if (act === 'AUDIT_ANOMALY') {
            const sq = RoleStateMachine.computeSquadCapabilityMetrics();
            const facMult = RoleStateMachine.computeFacilityMultipliers();
            const reduction = Math.round((8 + sq.avgLore) * facMult.covertMult);
            this.state.order.containedAnomalies++;
            this.state.order.form12BReports++;
            this.state.order.blindSpotEntropy = Math.max(0, this.state.order.blindSpotEntropy - reduction);
            res = { success: true, message: `Form 12-B issued. Non-Euclidean spatial anomaly contained in Basalt Vault (-${reduction}% Entropy).` };
        } else if (act === 'SCRUB_MONUMENT') {
            const sq = RoleStateMachine.computeSquadCapabilityMetrics();
            const reduction = Math.round(5 + sq.avgSurvival * 0.8);
            this.state.order.dustWardenScrubs++;
            this.state.order.blindSpotEntropy = Math.max(0, this.state.order.blindSpotEntropy - reduction);
            res = { success: true, message: `Dust-Wardens scrubbed a forbidden monolith with vinegar-ash (-${reduction}% Blind-Spot Entropy).` };
        } else if (act === 'SMUGGLE_RESIN') {
            const sq = RoleStateMachine.computeSquadCapabilityMetrics();
            const facMult = RoleStateMachine.computeFacilityMultipliers();
            const resinGain = Math.round((16 + sq.avgStealth) * facMult.covertMult);
            this.state.syndicate.contrabandResin += resinGain;
            this.state.syndicate.gallowsTollCollected = Math.max(0, this.state.syndicate.gallowsTollCollected - 15);
            this.mutateWarBoard('House Gallows', -3, 'SKIRMISH');
            res = { success: true, message: `Midnight barge diverted: +${resinGain} Contraband Resin seized from Crown supply chain.` };
        } else if (act === 'EXTORT_HOUSE') {
            const sq = RoleStateMachine.computeSquadCapabilityMetrics();
            const facMult = RoleStateMachine.computeFacilityMultipliers();
            const targetEntry = this.mutateWarBoard(arg || 'House Cull', -5, 'WAR_PREP');
            const tollGain = Math.round((30 + sq.avgMartial * 2) * facMult.covertMult);
            this.state.syndicate.gallowsTollCollected += tollGain;
            res = { success: true, message: `Extortion levied on ${targetEntry?.name || 'House Cull'}: +${tollGain} Salt-Deniers extorted (${targetEntry?.name || 'House Cull'} Power -> ${targetEntry?.power || 57}, Posture: ${targetEntry?.status || 'WAR_PREP'}).` };
        } else if (act === 'CONDENSE_WATER') {
            const facMult = RoleStateMachine.computeFacilityMultipliers();
            const waterGain = Math.round(15 * facMult.productionMult);
            this.state.dune.cleanedWaterStock += waterGain;
            res = { success: true, message: `Solar condensers scraped of silica. +${waterGain} Cleaned Water added to tanks.` };
        } else if (act === 'DREDGE_STREAMLINE') {
            this.state.dune.driftDistanceKm += 0.8;
            res = { success: true, message: "Sounding dredge dropped into Silt Veil: Pre-Fracture vellum cylinder recovered from the riverbed." };
        } else if (act === 'REPAIR_TETHERS') {
            this.state.dune.mooringTetherIntegrity = Math.min(100, this.state.dune.mooringTetherIntegrity + 25);
            res = { success: true, message: "Flotilla hemp and bronze mooring tethers re-tensioned to bedrock anchor." };
        } else if (act === 'TRANSMIT_DREAM') {
            const sq = RoleStateMachine.computeSquadCapabilityMetrics();
            const sigGain = Math.round(8 + sq.avgLore * 1.5);
            this.state.patron.symbolicDreamsSent++;
            this.state.patron.candidateSignificance += sigGain;
            res = { success: true, message: `Symbolic dream whispered (+${sigGain} Sig). Candidate significance reached ${this.state.patron.candidateSignificance}.` };
        } else if (act === 'VERIFY_TRUTH') {
            const sq = RoleStateMachine.computeSquadCapabilityMetrics();
            const facMult = RoleStateMachine.computeFacilityMultipliers();
            const sigGain = Math.round((12 + sq.avgLore) * facMult.tradeMult);
            this.state.patron.verifiedTruths++;
            this.state.patron.candidateSignificance += sigGain;
            res = { success: true, message: `Divine revelation granted (+${sigGain} Sig). Historical rumor verified into canonical Truth.` };
        } else if (act === 'SUMMON_HUNTSMAN') {
            const ok = this.executeHuntsmanSummon();
            res = { success: ok, message: ok ? "The Bound Huntsman awakens from frost to harvest prey." : "Huntsman bound to void cooldown." };
        } else if (act === 'MACABRE_COMMUNION') {
            const sq = RoleStateMachine.computeSquadCapabilityMetrics();
            const harvest = Math.round(1500 * (1 + (sq.avgMartial - 2) * 0.1));
            this.state.sovereign.heraldsMutated++;
            this.state.sovereign.significanceHarvested = (this.state.sovereign.significanceHarvested || 0) + harvest;
            this.mutateWarBoard('House Terminus', -4, 'MOBILIZED');
            res = { success: true, message: `The Macabre Communion performed: Frozen fungal flesh fed to captive commander. Herald Wendigo mutated (+${harvest} Significance).` };
        } else if (act === 'LEVERAGE_HOUSE') {
            const h = this.state.house;
            if ((h.blackmailDossiers || 0) < 1) return { success: false, message: "No Blackmail Dossiers available. Monetize private sanctuary wing first." };
            h.blackmailDossiers--;
            const targetEntry = this.mutateWarBoard(arg || 'House Cull', -7, 'DEFENSIVE');
            h.crownFavor = Math.min(100, (h.crownFavor ?? 50) + 8);
            res = { success: true, message: `Blackmail Dossier spent against ${targetEntry?.name || 'House Cull'}: Rival house yielded monopoly leverage (+8 Crown Favor, ${targetEntry?.name || 'Rival'} Power -> ${targetEntry?.power || 55}).` };
        } else if (act === 'SPONSOR_HOUSE') {
            const h = this.state.house;
            if (h.barrierFuelUnits < 8) return { success: false, message: "Insufficient fuel to sponsor ally house." };
            h.barrierFuelUnits -= 8;
            h.crownFavor = Math.min(100, h.crownFavor + 10);
            const allyEntry = this.mutateWarBoard(arg || 'House Oakheart', 6, 'ALLIED');
            res = { success: true, message: `Sponsored ${allyEntry?.name || 'House Oakheart'} with 8u fuel: Defense coalition secured (+10 Crown Favor, ${allyEntry?.name || 'Ally'} Power -> ${allyEntry?.power || 84}).` };
        } else if (act === 'HIBERNATE') {
            const yrs = parseInt(arg, 10) || 25;
            const sov = this.state.sovereign;
            sov.yearsEndured = Number(((sov.yearsEndured || 0) + yrs).toFixed(2));
            const weightGain = yrs * 10;
            sov.significanceHarvested = (sov.significanceHarvested || 0) + weightGain;
            res = { success: true, message: `❄️ [SLOW-BURN DORMANCY] Korvan brooded in deep bedrock for ${yrs} years (+${weightGain} Historical Weight | Endured: ${sov.yearsEndured}/1000y).` };
        } else if (act === 'HERALD_PACK_RAID') {
            const sov = this.state.sovereign;
            if ((sov.heraldsMutated || 0) < 2) {
                return { success: false, message: "Requires at least 2 mutated Herald Wendigos via The Macabre Communion." };
            }
            const sq = RoleStateMachine.computeSquadCapabilityMetrics();
            const targetEntry = this.mutateWarBoard(arg || 'House Cull', -18, 'DEFENSIVE', `Feral Herald Wendigo Pack ravaged outer palisades`);
            const weightHarvest = Math.round(450 + (sov.heraldsMutated * 120) + sq.totalPower * 10);
            sov.significanceHarvested = (sov.significanceHarvested || 0) + weightHarvest;

            // Anti-Sovereign Noble House Counter-Coalition (Stage II+ Pushback)
            let coalitionCounterNote = '';
            if (sov.significanceHarvested >= 1200) {
                const coalitionLeader = this.mutateWarBoard('House Terminus', 6, 'MOBILIZED', 'Rallied Anti-Sovereign Huntsman Counter-Coalition');
                sov.counterCoalitionThreat = Math.min(100, (sov.counterCoalitionThreat || 0) + 18);
                coalitionCounterNote = ` ⚠️ [COALITION RETALIATION] ${coalitionLeader?.name || 'House Terminus'} mobilized an Anti-Sovereign Huntsman Coalition (Lair Threat: ${sov.counterCoalitionThreat}%)!`;
            }

            res = {
                success: true,
                triggerVisualShock: 'PREDATOR_RAID',
                message: `🩸🐺 [PREDATOR TIDE] Unleashed ${sov.heraldsMutated} Herald Wendigos upon ${targetEntry?.name || 'House Cull'}! Outer wards slaughtered (+${weightHarvest} Historical Weight, ${targetEntry?.name || 'Target'} -18 Power -> ${targetEntry?.power || 40}).${coalitionCounterNote}`
            };
        } else if (act === 'APOCALYPTIC_HARVEST') {
            const sov = this.state.sovereign;
            if (!sov.isAscended && ((sov.significanceHarvested || 0) < 2500 || (sov.heraldsMutated || 0) < 5)) {
                return { success: false, message: "Apocalyptic Harvest requires Stage III Ascension (2,500+ Historical Weight & 5 Herald Wendigos)." };
            }
            const targetEntry = this.mutateWarBoard(arg || 'House Gallows', -45, 'COLLAPSED', `The True Pale Sovereign shattered the 50-ton bedrock anchor chains`);
            const settlementNode = CANONICAL_BEDROCK_SETTLEMENTS.find(s => s.house === targetEntry?.name && !s.isCrownSeat);
            if (settlementNode) {
                settlementNode.barrierFuel = 0;
                settlementNode.chainsIntegrity = 0;
                settlementNode.population = Math.max(200, Math.floor(settlementNode.population * 0.15));
            }
            const megaHarvest = 2500;
            sov.significanceHarvested = (sov.significanceHarvested || 0) + megaHarvest;
            sov.shatteredSettlements = (sov.shatteredSettlements || 0) + 1;
            res = {
                success: true,
                devastatedHouse: targetEntry?.name,
                triggerVisualShock: 'CHAIN_SHATTER',
                message: `💀🌌 [APOCALYPTIC HARVEST] The True Pale Sovereign descended upon ${settlementNode?.name || targetEntry?.name}! 50-ton bedrock chains shattered into the White Void (+${megaHarvest} Historical Weight, ${targetEntry?.name} Power crushed by -45!).`
            };
        } else if (act === 'ASCEND_SOVEREIGN') {
            const sov = this.state.sovereign;
            if ((sov.yearsEndured || 0) < 1000 || (sov.heraldsMutated || 0) < 5) {
                return { success: false, message: `Ascension threshold not met. Requires 1,000 years (${sov.yearsEndured || 0}/1000) and 5 Herald Wendigos (${sov.heraldsMutated || 0}/5).` };
            }
            sov.isAscended = true;
            sov.title = "The True Pale Sovereign (Void Emperor)";
            res = { success: true, message: `CHAINS SHATTERED! Korvan evolves into The True Pale Sovereign (Porcelain bone carapace, Imperial antler-crown, Crimson mantle)!` };
        } else if (act === 'AUDIT_SHADOW_LEDGER') {
            res = { success: true, message: `General Ledger Shadow Audit compiled. Noble Huntsman-Mark Skew: ${(ShadowInfluenceEngine.getMarkSelectionSkew() * 100).toFixed(1)}%.` };
        } else if (act === 'HUNT_FERAL_WENDIGO') {
            const ferals = AgentRosterManager.spawnedFeralWendigos || [];
            if (ferals.length === 0) {
                return { success: false, message: "No risen Feral Wendigos currently stalking the settlement perimeter." };
            }
            const targetFeral = ferals[0];
            const sq = RoleStateMachine.computeSquadCapabilityMetrics();
            const facMult = RoleStateMachine.computeFacilityMultipliers();
            const squadCombatScore = Math.round((sq.totalPower * 1.4 + (FacilityEngine.villageGuardsCurrent || 0) * 3) * facMult.martialMult);

            if (squadCombatScore >= targetFeral.threatPower * 0.65) {
                AgentRosterManager.spawnedFeralWendigos.shift();
                AgentRosterManager.squadArmoryStock.push('widow_resin_blade');
                FacilityEngine.settlementResources += 12;
                if (this.campaignMode === 'HOUSE') {
                    this.state.house.crownFavor = Math.min(100, (this.state.house.crownFavor ?? 50) + 6);
                }
                AgentRosterManager.agents.forEach(a => {
                    if (!a.alive) return;
                    a.skills.meleeAtt = Number((a.skills.meleeAtt + 0.35).toFixed(2));
                    a.significance = (a.significance || 20) + 10;
                });
                CrisisEngine.volatilityIndex = Math.max(0, (CrisisEngine.volatilityIndex ?? 20) - 15);
                res = {
                    success: true,
                    slain: true,
                    message: `🩸⚔️ [WENDIGO SLAIN] Squad hunted down and incinerated ${targetFeral.name} (Squad Score ${squadCombatScore} vs Threat ${targetFeral.threatPower}). +12 Resources, +1 Widow Longknife, +10 Squad Significance!`
                };
            } else {
                AgentRosterManager.agents.forEach(a => {
                    if (!a.alive) return;
                    a.vitals.hp = Math.max(20, a.vitals.hp - 12);
                    a.vitals.poise = Math.max(15, (a.vitals.poise ?? 60) - 15);
                });
                targetFeral.threatPower = Math.max(20, targetFeral.threatPower - 15);
                res = {
                    success: true,
                    slain: false,
                    message: `⚠️ [WENDIGO SKIRMISH] ${targetFeral.name} wounded the hunting party and retreated into the mist (Remaining Threat: ${targetFeral.threatPower}). Upgrade Barracks or equip Armory gear before striking again!`
                };
            }
        } else if (act === 'BREACH_BLIND_SPOT') {
            this.state.order.blindSpotEntropy = 88;
            ShadowInfluenceEngine.revealEpitaph(88);
            res = { success: true, message: `âš ï¸ REALITY LEAK THRESHOLD BREACHED (Entropy: 88%). Fallen-Era Illusion Runes in the Mountain Event Horizon (r=185km) have fracturedâ€”Settlement #7 [EPITAPH] exposed as the 21st node!` };
        } else {
            res = { success: false, message: `Command '${actionType}' is not available for ${this.campaignMode}.` };
        }
        rootScope.EventBus?.emit('COMMAND_EXECUTED', { actionType, res, day });
        return res;
    },

    checkSovereignCooldown() {
        if (this.campaignMode !== 'SOVEREIGN') return;
        const currentDay = rootScope.EngineParams?.worldDay || 1;
        const sov = this.state.sovereign;
        if (currentDay - sov.lastSummonDay >= sov.summonCooldown && sov.bankedCharge === 0) {
            sov.bankedCharge = 1;
            rootScope.EventBus?.emit('UI_LOG', 'ðŸ¦‡ [SOVEREIGN] Resummon charge stacked. Huntsman immortal today.');
        }
    },

    executeHuntsmanSummon() {
        if (this.campaignMode !== 'SOVEREIGN') return false;
        const currentDay = rootScope.EngineParams?.worldDay || 1;
        const sov = this.state.sovereign;
        if (sov.bankedCharge > 0) {
            sov.bankedCharge = 0;
            sov.lastSummonDay = currentDay;
            rootScope.EventBus?.emit('UI_LOG', 'ðŸ’€ [SOVEREIGN] Instant Rebirth: Consuming banked charge!');
            return true;
        }
        if (currentDay - sov.lastSummonDay >= sov.summonCooldown) {
            sov.lastSummonDay = currentDay;
            rootScope.EventBus?.emit('UI_LOG', 'ðŸ’€ [SOVEREIGN] Huntsman summoned.');
            return true;
        }
        return false;
    },


    exportLegacySave(chosenCandidateId = null) {
        const day = rootScope.EngineParams?.worldDay || 1;
        const seed = rootScope.EpochManagerInstance?.currentSeed || 'millennium_audit_seed_1000';
        const shiftSys = rootScope.ShiftDirector;

        let candidate = null;
        if (AgentRosterManager.agents.size > 0) {
            if (chosenCandidateId && AgentRosterManager.agents.has(chosenCandidateId)) {
                candidate = AgentRosterManager.agents.get(chosenCandidateId);
            } else {
                candidate = Array.from(AgentRosterManager.agents.values()).sort((a, b) => (b.significance || 0) - (a.significance || 0))[0];
            }
        }

        const ancestors = CrucibleNarrativeEngine.getAllBiographies() || [];
        const liveVillages = rootScope.VillageManager?.villages || [];
        const settlements = (liveVillages.length > 0 ? liveVillages : CANONICAL_BEDROCK_SETTLEMENTS).map(v => ({
            name: v.name,
            region: v.region || 'forest',
            house: v.nobleHouse || v.house || 'Unblessed',
            x: Number(v.x?.toFixed?.(1) || 0),
            z: Number(v.z?.toFixed?.(1) || 0),
            driftSpeed: v.driftSpeed || 0
        }));

        const legacyDossier = {
            version: "1.0.0-PROLOGUE",
            exportedAt: new Date().toISOString(),
            universe: "Universe-1-Aethelgard",
            meta: {
                worldSeed: seed,
                worldDay: day,
                objectiveYear: shiftSys?.getObjectiveYear ? shiftSys.getObjectiveYear() : Math.floor(day / 365) + 18000,
                perceivedYear: shiftSys?.getPerceivedYear ? shiftSys.getPerceivedYear() : Math.floor(day / 365) + 12000,
                missingGapYears: shiftSys?.getMissingGapYears ? shiftSys.getMissingGapYears() : 6000,
                campaignMode: this.campaignMode,
                activeFaction: this.activeFaction || this.campaignMode,
                state: this.state[this.campaignMode.toLowerCase()] || {}
            },
            candidate: candidate ? {
                id: candidate.id,
                name: candidate.name,
                career: candidate.career?.id || 'hunter',
                significance: candidate.significance || 20,
                vitals: candidate.vitals || { hp: 100, poise: 60 },
                bodyRunes: candidate.bodyRunes || {},
                isTrueOriginNative: true
            } : null,
            settlements: settlements.slice(0, 40),
            ancestors: ancestors.map(a => ({
                id: a.id,
                name: a.name,
                birthDay: a.birthDay,
                deathDay: a.deathDay,
                ageYears: a.ageYears,
                cause: a.cause,
                survivors: a.survivors,
                definingCrucible: a.definingMoment?.title || 'Unknown',
                epitaph: a.epitaph
            })),
            epistemicLedger: {
                totalDispatches: LogDispatchManager.dispatches.length,
                recentDispatches: LogDispatchManager.dispatches.slice(0, 5)
            }
        };

        rootScope.EventBus?.emit('LEGACY_SAVE_EXPORTED', legacyDossier);
        rootScope.EventBus?.emit('UI_LOG', `ðŸ† [LEGACY] World Line Exported: Candidate ${candidate?.name || 'Wanderer'} stamped as True Origin Native.`);
        return legacyDossier;
    },

    getBedrockTelemetry(options = {}) {
        const revealed = ShadowInfluenceEngine.isEpitaphRevealed() || options.includeRevealedAnomalies === true;
        const liveVillages = (rootScope.VillageManager?.villages || []).slice(0, 20);

        if (liveVillages.length === 0) {
            // Filter out Epitaph (21st physical node) while Fallen-Era Illusion Runes hold (blindSpotEntropy < 85),
            // strictly returning 20 surface settlements ("a score of places": 1 Crown Seat + 19 Houses).
            const baseList = CANONICAL_BEDROCK_SETTLEMENTS
                .filter(s => revealed || !s.hiddenGapKeeper)
                .map(s => ({ ...s }));
            return options.allowTwentyFirst && revealed ? baseList : baseList.slice(0, 20);
        }

        // If live VillageManager is active (20 slots where index 7 is Epitaph), mask slot 7 behind
        // Fallen-Era Illusion Runes until blindSpotEntropy >= 85.
        return liveVillages.map(v => {
            const isEpitaph = v.hiddenGapKeeper || v.name === 'Epitaph';
            if (isEpitaph && !revealed) {
                return {
                    id: v.id,
                    name: "Aegis Rest (Outer Ward)",
                    house: "Crown Outer Sanctuary",
                    industry: "spatial_stabilization",
                    population: 6400,
                    barrierFuel: 50,
                    chainsIntegrity: 100,
                    maskedByFallenEraRunes: true
                };
            }
            return {
                id: v.id,
                name: v.name,
                house: v.nobleHouse || 'Unblessed',
                industry: v.industry?.produces || v.produces || 'raw_goods',
                population: v.population?.current || 5000,
                barrierFuel: isEpitaph ? 0 : (v.stats?.essence ?? 14),
                chainsIntegrity: v.barrierIntegrity ?? 100,
                hiddenGapKeeper: Boolean(isEpitaph)
            };
        });
    },

    getPhysicalBedrockRegistry() {
        // Returns the raw 21-settlement physical data layer (20 surface + Settlement #7 Epitaph)
        return CANONICAL_BEDROCK_SETTLEMENTS.map(s => ({ ...s }));
    },

    warBoardState: null,

    _defaultWarBoard() {
        return [
            { name: "House Aethel", monopoly: "Royal Crucible Fuel", blessed: true, status: "PEACE", power: 95 },
            { name: "House Terminus", monopoly: "Horizon Gate Defense", blessed: true, status: "MOBILIZED", power: 90 },
            { name: "House Oakheart", monopoly: "14-Day Ironwood", blessed: true, status: "SKIRMISH", power: 78 },
            { name: "House Gallows", monopoly: "Runic Dust & Tethers", blessed: true, status: "PEACE", power: 75 },
            { name: "House Widow", monopoly: "Siphon-Vine Cold Resins", blessed: true, status: "PEACE", power: 72 },
            { name: "House Blackwood", monopoly: "Slag-Weevil Fluid", blessed: true, status: "SKIRMISH", power: 70 },
            { name: "House Ashen", monopoly: "Basalt Tablets", blessed: true, status: "PEACE", power: 68 },
            { name: "House Shadowfen", monopoly: "Pre-Fuel Matrix Synthesis", blessed: true, status: "PEACE", power: 66 },
            { name: "House Bleak", monopoly: "Pale Cap Binders & Titan Bone", blessed: true, status: "PEACE", power: 65 },
            { name: "House Cull", monopoly: "Cardiac Catalysts", blessed: false, status: "WAR_PREP", power: 62 },
            { name: "House Mire", monopoly: "Fungal Binders", blessed: false, status: "SKIRMISH", power: 58 },
            { name: "House Hollow", monopoly: "Gator Leather Seals", blessed: false, status: "PEACE", power: 55 },
            { name: "House Crow", monopoly: "Whisper Guild Intel", blessed: false, status: "COVERT", power: 54 },
            { name: "House Thorn", monopoly: "Pacifying Wax", blessed: false, status: "PEACE", power: 50 },
            { name: "House Gloom", monopoly: "Gloom-Glass Alembics", blessed: false, status: "PEACE", power: 48 },
            { name: "House Dusken", monopoly: "Kinetic Silk", blessed: false, status: "PEACE", power: 46 },
            { name: "House Grim", monopoly: "50-Ton Anchor Chains", blessed: false, status: "PEACE", power: 45 },
            { name: "House Blightwatch", monopoly: "Parasite Antidotes", blessed: false, status: "DEFENSIVE", power: 42 },
            { name: "House Wraith", monopoly: "Abyssal Salvage Oil", blessed: false, status: "PEACE", power: 40 }
        ];
    },

    resetWarBoard() {
        this.warBoardState = this._defaultWarBoard();
        return this.warBoardState;
    },

    getWarBoard() {
        if (!Array.isArray(this.warBoardState) || this.warBoardState.length !== 19) {
            this.resetWarBoard();
        }
        return this.warBoardState;
    },

    mutateWarBoard(houseName, deltaPower = 0, newStatus = null) {
        const board = this.getWarBoard();
        const q = String(houseName || '').toLowerCase();
        let entry = board.find(h => h.name.toLowerCase() === q || h.name.toLowerCase().includes(q));
        if (!entry) {
            // Pick highest-power rival house not matching active player house
            const activeHouse = (this.state.house?.houseId || '').toLowerCase();
            entry = board.find(h => h.name !== 'House Aethel' && h.name.toLowerCase() !== activeHouse) || board[3];
        }
        if (entry) {
            entry.power = Math.max(10, Math.min(100, Math.round(entry.power + deltaPower)));
            if (newStatus) {
                entry.status = newStatus;
            } else if (deltaPower <= -5) {
                entry.status = entry.power >= 60 ? 'WAR_PREP' : 'SKIRMISH';
            } else if (deltaPower >= 5) {
                entry.status = 'ALLIED';
            }
            rootScope.EventBus?.emit('WAR_BOARD_MUTATED', { house: entry.name, power: entry.power, status: entry.status, deltaPower });
        }
        return entry;
    },

    tickDailyWarBoard(day) {
        const board = this.getWarBoard();
        const activeHouseId = this.campaignMode === 'HOUSE' ? this.state.house?.houseId : null;
        board.forEach((h, idx) => {
            if (activeHouseId && h.name === activeHouseId) {
                // Player's House power emergently reflects fuel, chains, favor, and squad power
                const sq = RoleStateMachine.computeSquadCapabilityMetrics();
                const fuelScore = (this.state.house.barrierFuelUnits || 0) * 0.6;
                const favorScore = (this.state.house.crownFavor ?? 50) * 0.4;
                const chainScore = (this.state.house.chainsIntegrity ?? 100) * 0.25;
                h.power = Math.max(15, Math.min(100, Math.round(fuelScore + favorScore + chainScore + sq.totalPower * 0.5)));
                return;
            }
            // Deterministic harmonic + status-based systemic flux (Engine Law #5: 70% scalar flux, 30% vector pressure)
            const wave = ((day + idx * 3) % 7 === 0) ? 1 : (((day + idx * 5) % 11 === 0) ? -1 : 0);
            if (h.status === 'WAR_PREP') {
                h.power = Math.max(20, Math.min(98, h.power + wave));
            } else if (h.status === 'SKIRMISH') {
                h.power = Math.max(15, Math.min(95, h.power - 1 + Math.max(0, wave)));
                if (day % 5 === 0 && h.power < 52) h.status = 'DEFENSIVE';
            } else if (h.status === 'DEFENSIVE' && h.power < 65) {
                h.power = Math.min(90, h.power + 1);
                if (h.power >= 55) h.status = 'PEACE';
            }
        });
    }
};
CampaignManager.init();
rootScope.CampaignManager = CampaignManager;

// ============================================================================
// 5.5 SHADOW INFLUENCE & TEMPORAL RELATIVITY ENGINE (SETTLEMENT #7: EPITAPH)
// ============================================================================
const ShadowInfluenceEngine = rootScope.ShadowInfluenceEngine || {
    revealThreshold: 85,
    epitaphRevealed: false,

    // Temporal Relativity & Spatial Vistas (Addendum BY)
    relativity: {
        perceivedForestYears: 12000,
        objectiveYears: 18000,
        missingGapYears: 6000,
        voidDurationDays: 7,
        forestShiftCycleDays: 14,
        mountainRotationDegrees: 0,
        terminusUnderstandingConfidence: 0.95, // 95% trap: Terminus does not know the Mountains rotate during the 7-day Void
        crownKnowsBetrayal: true,
        crownKnowsMissingGap: false,
        terminusKnowsMissingGap: true,
        epitaphKnowsMissingGap: true
    },

    // Probabilistic Pressure State (Thumb on the scale, never deterministic override)
    pressure: {
        nobleMarkWeightBias: 0.28,        // +28% probabilistic nudge toward Founder-bloodline nobles claiming Huntsman's Mark
        commonerMarkWeightDampener: -0.22, // Steers common villagers away from the Spherical Idol
        huntsmanVectorBias: 0.20,         // Subtle route nudge toward Huntsman's path
        influencePool: 100,               // Finite Fallen-Era runic/operative bandwidth
        influenceRegenPerDay: 4,
        noblesNudgedToMark: 3,
        commonersDiverted: 11,
        noblesInterceptedByHuntsman: 1,
        totalMarkTrials: 4
    },

    // Tragic Unilateral Alignment Invariant
    alignment: {
        epitaphToKorvan: 'UNILATERAL_ALLY', // Supports the betrayed Champion who gave everything 18,000 years ago
        korvanToEpitaph: 'INDISCRIMINATE_PREY',
        korvanTrueAlignment: 'KORVAN_ONLY',
        korvanHasFreeWill: false
    },

    isEpitaphRevealed() {
        const entropy = CampaignManager?.state?.order?.blindSpotEntropy || 0;
        return this.epitaphRevealed || entropy >= this.revealThreshold;
    },

    revealEpitaph(currentEntropy = 85) {
        if (currentEntropy >= this.revealThreshold && !this.epitaphRevealed) {
            this.epitaphRevealed = true;
            rootScope.EventBus?.emit('REVEAL_EPITAPH_COORDINATES', {
                settlementId: 7,
                name: 'Epitaph',
                rKm: 185,
                entropy: currentEntropy
            });
        }
        return this.epitaphRevealed;
    },

    getMarkSelectionSkew() {
        if (this.pressure.totalMarkTrials <= 0) return 0.75;
        return this.pressure.noblesNudgedToMark / this.pressure.totalMarkTrials;
    },

    rollHuntsmanMarkCandidate(baseNobleProbability = 0.25, rngFn = Math.random) {
        this.pressure.totalMarkTrials++;
        let effectiveProb = baseNobleProbability;

        if (this.pressure.influencePool >= 12) {
            this.pressure.influencePool -= 12;
            effectiveProb = Math.min(0.88, baseNobleProbability + this.pressure.nobleMarkWeightBias);
        }

        const roll = rngFn();
        const nobleSelected = roll < effectiveProb;
        if (nobleSelected) {
            this.pressure.noblesNudgedToMark++;
            if (rngFn() < 0.35 + this.pressure.huntsmanVectorBias) {
                this.pressure.noblesInterceptedByHuntsman++;
            }
        } else {
            this.pressure.commonersDiverted++;
        }
        return { nobleSelected, effectiveProb, roll };
    },

    evaluateKorvanTarget(actor = {}) {
        return {
            isTarget: true,
            immune: false,
            perceivedByEpitaph: this.alignment.epitaphToKorvan,
            actualKorvanStance: this.alignment.korvanTrueAlignment,
            reason: "Korvan is only Korvan's ally (hasFreeWill: false). Epitaph operatives and Founder nobles are consumed identically."
        };
    },

    /**
     * Evaluates what an observer perceives near or far from the Mountain/Dune border
     * (Addendum BY Â§2: The 25-Mile Border Optical Mirage & Relative Rotation Law).
     */
    evaluateBorderPerception(observerRegion = 'mountain', milesFromBorder = 50, isDuringShiftVoid = false) {
        const reg = (observerRegion || 'mountain').toLowerCase();
        if (milesFromBorder > 25) {
            if (reg === 'mountain') {
                return {
                    canSeeAcrossBorder: false,
                    perceivedHorizon: 'ENDLESS_MOUNTAINS',
                    perceivedMotion: 'NONE',
                    description: 'Outside the 25-mile border threshold: optical mirage projects a never-ending mountain range forever.'
                };
            }
            return {
                canSeeAcrossBorder: false,
                perceivedHorizon: 'ENDLESS_DUNES',
                perceivedMotion: 'SLOW_OCEAN_DRIFT',
                description: 'Outside the 25-mile border threshold: optical mirage projects endless dunes forever with nothing beyond.'
            };
        }

        // Within 25 miles of the Mountain/Dune border
        if (!isDuringShiftVoid) {
            return {
                canSeeAcrossBorder: true,
                perceivedHorizon: reg === 'mountain' ? 'DUNES_BELOW_MOUNTAIN_WALL' : 'MOUNTAIN_WALL_ABOVE_DUNES',
                perceivedMotion: 'STATIC_BETWEEN_SHIFTS',
                description: 'Within 25 miles of the border between Shifts: terrain transition visible; Mountain Ring is static.'
            };
        }

        // Within 25 miles of the border DURING the 7-day White Void Shift
        if (reg === 'mountain') {
            return {
                canSeeAcrossBorder: true,
                perceivedHorizon: 'DUNES_BELOW_MOUNTAIN_WALL',
                perceivedMotion: 'DUNES_APPEAR_TO_ROTATE_AROUND_MOUNTAIN',
                description: 'Within 25 miles on the Mountains looking down during a Shift: relative to the mountain frame, it looks as if the sands are rotating around the mountain.'
            };
        }
        return {
            canSeeAcrossBorder: true,
            perceivedHorizon: 'MOUNTAIN_WALL_ABOVE_DUNES',
            perceivedMotion: 'MOUNTAIN_RING_ACTUALLY_SPINNING',
            description: 'Within 25 miles in the Dunes looking at the Mountains during a Shift: from the slow-motion sand ocean reference frame, the Mountain Ring itself is seen spinning.'
        };
    },

    tickDailyShadowOps(worldDay, campaignState = {}) {
        this.pressure.influencePool = Math.min(100, this.pressure.influencePool + this.pressure.influenceRegenPerDay);

        // Every 14 perceived Forest days, 7 objective days pass in the White Void:
        // Mountain & Dune observers experience those 7 days; the Mountain Ring rotates while reference points vanish.
        if (worldDay > 0 && worldDay % 14 === 0) {
            this.relativity.mountainRotationDegrees = Number(((this.relativity.mountainRotationDegrees + 5.4) % 360).toFixed(1));
            this.rollHuntsmanMarkCandidate(0.25);
        }

        if ((campaignState?.order?.blindSpotEntropy || 0) >= this.revealThreshold) {
            this.revealEpitaph(campaignState.order.blindSpotEntropy);
        }
    },

    formatGeneralLedgerAudit() {
        const entropy = CampaignManager?.state?.order?.blindSpotEntropy ?? 12;
        const revealed = this.isEpitaphRevealed();
        const skewPct = (this.getMarkSelectionSkew() * 100).toFixed(1);
        const commonerPct = (100 - Number(skewPct)).toFixed(1);

        return [
            `================================================================================`,
            `ðŸ•µï¸ THE GENERAL LEDGER: ROYAL ARCHIVE STATISTICAL & CASUALTY AUDIT`,
            `================================================================================`,
            `[1] OFFICIAL CHRONOLOGY & PARISH CENSUS`,
            `  â€¢ Royal Crucible Calendar:              Year ${this.relativity.perceivedForestYears} AF (14-Day Shift Cycle)`,
            `  â€¢ Registered Chained Settlements:       20 Active Parishes ("A Score of Places")`,
            `  â€¢ World-Wall Survey Confidence:         ${Math.round(this.relativity.terminusUnderstandingConfidence * 100)}% (Unexplained 5% marker variance post-Shift)`,
            ``,
            `[2] STATISTICAL ANOMALY â€” HUNTSMAN'S MARK (SPHERICAL IDOL) DISTRIBUTION`,
            `  â€¢ Observed Mark Recipients (Nobles):    ${skewPct}% Founder-Lineage Peers (Expected Baseline: 25.0%)`,
            `  â€¢ Observed Mark Recipients (Commoners): ${commonerPct}% Parish Commoners (Expected Baseline: 75.0%)`,
            `  â€¢ Auditor's Margin Note:                "Founder-bloodline heirs are claiming the Huntsman's Mark at`,
            `                                           statistically improbable rates while commoners turn back."`,
            ``,
            `[3] ARCHIVAL LEDGER INTEGRITY`,
            `  â€¢ Scraped-Vellum Discrepancy Index:     ${entropy}%`,
            `  â€¢ Parish Roll Audit Status:             ${revealed ? 'âš ï¸ BREACH: Unindexed 21st Parish Roll uncovered beneath scraped ink [Ref: Settlement #7]' : 'Nominal â€” All 20 surface parish rolls sealed under Crown wax.'}`,
            `================================================================================`
        ].join('\n');
    }
};
rootScope.ShadowInfluenceEngine = ShadowInfluenceEngine;

// ============================================================================
// 5.6 CRISIS RESPONSE TRIAGE & DAILY GOAL ENGINE
// ============================================================================
const CrisisEngine = rootScope.CrisisEngine || {
    minCrisisDayThreshold: 4,        // 4-day onboarding grace window before emergent crises & procedural collisions unlock
    minRealTimeElapsedMs: 30 * 60 * 1000,
    sessionStartedAtMs: Date.now(),
    volatilityIndex: 0,              // Builds gradually each day toward 100
    activeCrisis: null,
    pendingDreamIntervention: false, // Pre-emptive or active Dream Siphon ward against Crisis catastrophe
    nextDayGoal: 'MAINTAIN_WARDS',   // Decisive end-of-day strategic posture chosen by player
    crisisHistory: [],
    lastCrisisResolvedDay: -999,

    DAILY_GOALS: {
        MAINTAIN_WARDS: { id: 'MAINTAIN_WARDS', label: 'ðŸ›¡ï¸ Fortify Wards & Conserve Fuel', desc: '-1 Daily Fuel Burn; -3 Volatility buildup tomorrow.' },
        MAXIMIZE_MONOPOLY: { id: 'MAXIMIZE_MONOPOLY', label: 'âš™ï¸ Push Monopoly Output & Trade', desc: '+4 Resource/Fuel output tomorrow; +6 Industrial Volatility.' },
        SHADOW_INQUEST: { id: 'SHADOW_INQUEST', label: 'ðŸ•µï¸ Counter-Espionage & Ledger Audit', desc: '+15% Spy Detection; reduces Unrest & Scrutiny.' },
        AGGRESSIVE_SORTIE: { id: 'AGGRESSIVE_SORTIE', label: 'âš”ï¸ Boundary Sortie & Leverage', desc: '+20% Patrol/Raid yield tomorrow; +8 Volatility.' }
    },

    // Role-Specific End-of-Day Strategic Targets (Production Goals / Ambush Sites / Hunting Grounds)
    ROLE_DAILY_TARGETS: {
        NOBLE_HOUSE: [
            { id: 'PROD_MONOPOLY_SURPLUS', label: 'ðŸ­ Production Goal: Maximize Monopoly Extraction', supplyGain: '+6 House Monopoly Stock, +4 Barrier Fuel', desc: 'Overtime extraction of your House monopoly commodity.' },
            { id: 'PROD_CROWN_TITHE', label: 'ðŸ‘‘ Production Goal: Refine Crown Tithe Reserves', supplyGain: '+3 Barrier Fuel, +5% Crown Favor', desc: 'Prioritize pure fuel synthesis for the Royal Crucible.' },
            { id: 'PROD_CHAIN_FORGE', label: 'â›“ï¸ Production Goal: Reinforce 50-Ton Anchor Chains', supplyGain: '+10% Chains Integrity, +1 Squad Armor', desc: 'Divert foundry crews to anchor-link maintenance.' }
        ],
        TERMINUS: [
            { id: 'TERM_BRAZIER_STOCK', label: 'ðŸ”¥ Production Goal: Stockpile World-Wall Braziers', supplyGain: '+5 Barrier Fuel, +5% Chains Integrity', desc: 'Distill legal Horizon fuel reserves for the Gate.' },
            { id: 'TERM_BONE_CARVING', label: 'ðŸ¦´ Production Goal: Prepare Bone-Carving Crucibles', supplyGain: '+1 Guardian Cultivation Progress, +2 Squad Poise', desc: 'Refine runic marrow for the 300 Guardians.' }
        ],
        SYNDICATE: [
            { id: 'AMBUSH_SHADOWFEN_CONVOY', label: 'ðŸ—¡ï¸ Ambush Target: Shadowfen Pre-Fuel Convoy', supplyGain: '+14 Contraband Resin, +1 Gloom-Glass Lantern', desc: 'Rob the Shadowfenâ€“Capital chemical wagons for volatile resin.' },
            { id: 'AMBUSH_OAKHEART_WAIN', label: 'ðŸŒ² Ambush Target: Oakheart Ironwood Timber Wains', supplyGain: '+12 Ironwood Timber, +1 Oakheart Ironwood Spear', desc: 'Rob the Oakhavenâ€“Gallows logging road for heartwood weapons.' },
            { id: 'AMBUSH_CULL_TRAIN', label: 'ðŸ¥© Ambush Target: Cullfield Slaughter-Train', supplyGain: '+18 Salted Rations, +25 Gallows Toll Coin', desc: 'Rob the Cullfield meat-wagons for provisions and silver.' }
        ],
        SOVEREIGN: [
            { id: 'HUNT_TWILIGHT_VALLEYS', label: 'ðŸº Hunting Ground: Twilight Valleys (Stalk Noble Scions)', supplyGain: '+120 Significance, +0.4 Squad Stealth & Speed', desc: 'Train Heralds by hunting marked noble patrols in the valleys.' },
            { id: 'HUNT_SMOLDERING_CRAGS', label: 'ðŸª¨ Hunting Ground: Smoldering Crags (Gorge on Basalt-Beasts)', supplyGain: '+80 Significance, +0.5 Squad Toughness & Max HP', desc: 'Harden Herald bone-carapaces against crag-horrors.' },
            { id: 'HUNT_DROWNED_LOWLANDS', label: 'ðŸ©¸ Hunting Ground: Drowned Lowlands (Ambush Warden Outposts)', supplyGain: '+150 Significance, +0.5 Squad Melee Attack', desc: 'Blood the pack against heavily armed perimeter wardens.' }
        ],
        GUILD: [
            { id: 'GUILD_MIST_SWEEP', label: 'ðŸ§­ Contract Target: Outer Mist Marker Sweep', supplyGain: '+15 Guild Coin, +0.3 Squad Survival & Martial', desc: 'Clear corrupted road markers along the shifting paths.' },
            { id: 'GUILD_RELIC_ESCORT', label: 'ðŸ›¡ï¸ Contract Target: Basalt Vault Relic Escort', supplyGain: '+1 Armory Gear Piece, -4% Anomaly Entropy', desc: 'Escort sealed Directorate crates to the vault.' }
        ],
        MERCHANT: [
            { id: 'TRADE_RESIN_ARBITRAGE', label: 'âš–ï¸ Trade Goal: Widowâ€“Shadowfen Resin Arbitrage', supplyGain: '+20 Merchant Gold, +4 Candidate Significance', desc: 'Move cold-resin casks along high-margin warded roads.' },
            { id: 'TRADE_IRON_ARBITRAGE', label: 'âš’ï¸ Trade Goal: Blackwoodâ€“Grimsby Ore Arbitrage', supplyGain: '+15 Merchant Gold, +1 Grimsby Hauberk', desc: 'Broker deep-crust iron ore to the Grimsby foundries.' }
        ]
    },

    pendingDailyReconciliation: false,
    lastDayReport: null,

    CRISIS_CATALOG: [
        {
            id: 'wraith_deep_oil_fire',
            title: "ðŸ”¥ CRISIS AT WRAITH'S END: LEVIATHAN DEEP-OIL VAT FIRE",
            boundHouseId: 'House Wraith',
            boundSettlement: "Wraith's End",
            allowedRoles: ['NOBLE_HOUSE', 'SYNDICATE', 'GUILD'],
            description: "A rendering vat of pressurized Leviathan deep-oil and fish-blubber at Wraith's End (House Wraith) has ruptured near the boiler flues! Boiling abyssal oil is spilling across the iron dock grating toward the main storage casks.",
            choices: [
                {
                    id: 'WATER_BRIGADE',
                    label: 'ðŸ’§ Dispatch Squad with Water Buckets to Douse the Vats',
                    outcomeType: 'CATASTROPHIC_FLARE',
                    resolution: "ðŸ’¥ CATASTROPHIC FLARE! Cold water struck boiling Leviathan deep-oil, instantly flashing into a superheated steam-and-oil fireball! The explosion shattered three adjacent vats across Wraith's End (-14 Fuel, -15% Chains Integrity, squad severely burned)."
                },
                {
                    id: 'SMOTHER_SILT',
                    label: 'ðŸª¨ Order Dredge-Squad to Smother Vats with Heavy Caldera Silt & Seal Vents',
                    outcomeType: 'CONTAINED',
                    resolution: "âœ… FIRE SMOTHERED: Heavy damp caldera silt and iron hatch-covers starved the boiling fish-oil vats of oxygen without flashing. Refinery saved (+6 Crown Favor, +4 Salvaged Deep-Oil Fuel)."
                },
                {
                    id: 'JETTISON_CASKS',
                    label: 'âš“ Cut Winch-Chains & Dump Burning Vats into the Abyssal Trench',
                    outcomeType: 'PARTIAL_LOSS',
                    resolution: "âš ï¸ CONTAINED AT COST: The burning vats plunged into the black trench waters before reaching the main magazine. Docks saved, but -8 units of refined oil were lost."
                }
            ]
        },
        {
            id: 'gallows_sluice_ambush',
            title: "ðŸ—¡ï¸ CRISIS AT GALLOWS-GATE SLUICES: CROWN INSPECTOR BLOCKADE",
            boundHouseId: 'House Gallows',
            boundSettlement: "Gallows-Gate Sluices",
            allowedRoles: ['SYNDICATE'],
            description: "Crown Iron-Clad Assessors have dropped the portcullis chain across the lower sluice canal while three of your unstamped resin skiffs are trapped inside the lock!",
            choices: [
                {
                    id: 'RAM_THE_CHAIN',
                    label: 'â›µ Order Skiffs to Ram the Iron Toll-Chain at Full Oar',
                    outcomeType: 'CATASTROPHIC_FLARE',
                    resolution: "ðŸ’¥ HULLS CRUSHED! The 50-ton Grimsby iron chain sheared the prows off two skiffs; casks ruptured and sank (-20 Contraband Resin, -25 Toll)."
                },
                {
                    id: 'BRIBE_LOCKKEEPER',
                    label: 'ðŸ’° Bribe the Night Lock-Keeper & Flood the Side-Weir',
                    outcomeType: 'CONTAINED',
                    resolution: "âœ… SLIPPED THE NET: The side-weir flooded on signal, floating all three resin skiffs into the marsh fog unseen (+12 Contraband Resin, -10 Toll)."
                }
            ]
        }
    ],

    setNextDayGoal(goalId) {
        this.getTargetsForRole('SOVEREIGN');
        if (this.DAILY_GOALS[goalId]) {
            this.nextDayGoal = goalId;
            return { success: true, goal: this.DAILY_GOALS[goalId] };
        }
        for (const list of Object.values(this.ROLE_DAILY_TARGETS)) {
            const found = list.find(t => t.id === goalId);
            if (found) {
                this.nextDayGoal = found.id;
                this.pendingDailyReconciliation = false;
                return { success: true, goal: found };
            }
        }
        return { success: false };
    },

    getTargetsForRole(roleKey = 'NOBLE_HOUSE') {
        const r = (roleKey || 'NOBLE_HOUSE').toUpperCase();
        this.ROLE_DAILY_TARGETS.SOVEREIGN = [
            { id: 'CULT_AQUIFER_ROOTS', label: '🌿 Cultivation: Infiltrate Subterranean Aquifer Roots', supplyGain: '+180 Historical Weight, +0.4 Herald Stealth & Frost-Marrow', desc: 'Send Frost-Marrow tendrils along subterranean river filaments to drink from the 20 Chained Parishes.' },
            { id: 'HARVEST_NOBLE_ESSENCE', label: '🩸 Harvest: Gorge Frost-Heralds on Captured Noble Essence', supplyGain: '+240 Historical Weight, +0.5 Pack Savagery, -4 Rival House Power', desc: 'Devour the marrow and memories of marked noble patrols to accelerate Herald mutation.' },
            { id: 'CULT_VOID_FRACTURE', label: '🌌 Cultivation: Meditate in the White Void Fracture', supplyGain: '+300 Historical Weight, +15 Endured Years, +0.5 Carapace Toughness', desc: 'Draw 6,000-year blind-spot entropy directly into your Porcelain Bone Carapace.' }
        ];
        if (r === 'PALE_SOVEREIGN' || r === 'SOVEREIGN') return this.ROLE_DAILY_TARGETS.SOVEREIGN;
        return this.ROLE_DAILY_TARGETS[r] || this.ROLE_DAILY_TARGETS.NOBLE_HOUSE;
    },

    compileDailyReconciliation(day, activeRole = 'NOBLE_HOUSE') {
        const r = (activeRole || 'NOBLE_HOUSE').toUpperCase();
        const targets = this.getTargetsForRole(r);
        const chosen = targets.find(t => t.id === this.nextDayGoal) || targets[0];
        const h = CampaignManager.state.house;
        const o = CampaignManager.state.order;
        const syn = CampaignManager.state.syndicate;
        const pat = CampaignManager.state.patron;
        const sov = CampaignManager.state.sovereign;
        const sq = RoleStateMachine.computeSquadCapabilityMetrics();
        const facMult = RoleStateMachine.computeFacilityMultipliers();
        const hMods = RoleStateMachine.getHouseModifiers(h.houseId);
        const maxFuel = 60 + (hMods.maxFuelStorageBonus || 0);

        let gains = chosen.supplyGain;
        let losses = `Standard Garrison Rations (-${Math.max(2, sq.count)} Food)`;

        if (r === 'NOBLE_HOUSE' || r === 'TERMINUS') {
            const burnCost = Math.max(1, 3 + (hMods.dailyFuelBurnDelta || 0));
            losses = `Barrier Brazier Burn (-${burnCost}u Fuel), Garrison Upkeep (-${Math.max(2, sq.count)} Rations)`;
            if (chosen.id === 'PROD_MONOPOLY_SURPLUS') {
                const fuelGain = Math.round(4 * facMult.productionMult * (hMods.stillEfficiencyMult || 1));
                const resGain = Math.round(6 * facMult.productionMult);
                h.barrierFuelUnits = Math.min(maxFuel, h.barrierFuelUnits + fuelGain);
                FacilityEngine.settlementResources += resGain;
                gains = `+${resGain} ${hMods.primaryCommodity || 'House Monopoly Stock'}, +${fuelGain} Barrier Fuel`;
            } else if (chosen.id === 'PROD_CROWN_TITHE') {
                const fuelGain = Math.round(3 * facMult.productionMult);
                const favorGain = 5 + (hMods.crownTitheFavorBonus || 0);
                h.barrierFuelUnits = Math.min(maxFuel, h.barrierFuelUnits + fuelGain);
                h.crownFavor = Math.min(100, h.crownFavor + favorGain);
                gains = `+${fuelGain} Barrier Fuel, +${favorGain}% Crown Favor`;
            } else if (chosen.id === 'PROD_CHAIN_FORGE') {
                const chainGain = Math.round(10 + (hMods.chainRepairBonus || 0) + facMult.barracksLv * 2);
                h.chainsIntegrity = Math.min(100, h.chainsIntegrity + chainGain);
                AgentRosterManager.squadArmoryStock.push('grimsby_plate');
                gains = `+${chainGain}% Chains Integrity, +1 Grimsby Runic-Dusted Hauberk`;
            } else if (chosen.id === 'TERM_BRAZIER_STOCK') {
                const fuelGain = Math.round(5 * facMult.productionMult);
                const chainGain = 5 + facMult.stillLv * 2;
                h.barrierFuelUnits = Math.min(maxFuel, h.barrierFuelUnits + fuelGain);
                h.chainsIntegrity = Math.min(100, h.chainsIntegrity + chainGain);
                gains = `+${fuelGain} Barrier Fuel, +${chainGain}% Chains Integrity`;
            } else if (chosen.id === 'TERM_BONE_CARVING') {
                AgentRosterManager.agents.forEach(a => {
                    if (!a.alive) return;
                    a.vitals.poise = Math.min(100, (a.vitals.poise ?? 60) + 2);
                    if (a.cultivation) a.cultivation.foundationFireDays = (a.cultivation.foundationFireDays || 0) + 1;
                });
                gains = `+1 Guardian Cultivation Progress, +2 Squad Poise`;
            }
        } else if (r === 'SYNDICATE') {
            losses = `Bribes & Lookout Cut (-6 Toll Coin), Barge Wear (-2 Resin)`;
            if (chosen.id === 'AMBUSH_SHADOWFEN_CONVOY') {
                const resinGain = Math.round((12 + sq.avgStealth) * facMult.covertMult);
                syn.contrabandResin += resinGain;
                AgentRosterManager.squadArmoryStock.push('gloom_lens_lantern');
                CampaignManager.mutateWarBoard('House Shadowfen', -3, 'SKIRMISH');
                gains = `+${resinGain} Contraband Resin, +1 Gloom-Glass Lantern`;
            } else if (chosen.id === 'AMBUSH_OAKHEART_WAIN') {
                const resinGain = Math.round((8 + sq.avgMartial) * facMult.covertMult);
                syn.contrabandResin += resinGain;
                FacilityEngine.settlementResources += 12;
                AgentRosterManager.squadArmoryStock.push('ironwood_spear');
                CampaignManager.mutateWarBoard('House Oakheart', -3, 'SKIRMISH');
                gains = `+12 Ironwood Timber, +${resinGain} Contraband Resin, +1 Oakheart Ironwood Spear`;
            } else if (chosen.id === 'AMBUSH_CULL_TRAIN') {
                const tollGain = Math.round((22 + sq.avgStealth * 1.5) * facMult.covertMult);
                syn.gallowsTollCollected += tollGain;
                CampaignManager.mutateWarBoard('House Cull', -4, 'WAR_PREP');
                gains = `+18 Salted Rations, +${tollGain} Gallows Toll Coin`;
            }
        } else if (r === 'GUILD' || r === 'ORDER') {
            losses = `Field Kit Wear (-3 Guild Coin), Ward-Torch Oil (-2u)`;
            if (chosen.id === 'GUILD_MIST_SWEEP') {
                const coinGain = Math.round((14 + sq.avgSurvival) * facMult.martialMult);
                FacilityEngine.settlementResources += coinGain;
                o.containedAnomalies++;
                AgentRosterManager.agents.forEach(a => {
                    if (!a.alive) return;
                    a.skills.survival = Number((a.skills.survival + 0.3).toFixed(2));
                    a.skills.meleeAtt = Number((a.skills.meleeAtt + 0.2).toFixed(2));
                });
                gains = `+${coinGain} Guild Coin, +1 Contained Anomaly, +0.3 Squad Survival`;
            } else if (chosen.id === 'GUILD_RELIC_ESCORT') {
                const entropyDrop = Math.round((4 + sq.avgLore * 0.5) * facMult.covertMult);
                o.blindSpotEntropy = Math.max(0, o.blindSpotEntropy - entropyDrop);
                AgentRosterManager.squadArmoryStock.push('gloom_lens_lantern');
                gains = `+1 Armory Gear Piece, -${entropyDrop}% Anomaly Entropy`;
            }
        } else if (r === 'MERCHANT' || r === 'PATRON') {
            losses = `Road Toll & Mule Feed (-5 Merchant Gold)`;
            if (chosen.id === 'TRADE_RESIN_ARBITRAGE') {
                const goldGain = Math.round((18 + sq.avgSurvival) * facMult.tradeMult);
                const sigGain = Math.round((4 + sq.avgLore * 0.5) * facMult.tradeMult);
                FacilityEngine.settlementResources += goldGain;
                pat.candidateSignificance += sigGain;
                CampaignManager.mutateWarBoard('House Widow', 2, 'PEACE');
                gains = `+${goldGain} Merchant Gold, +${sigGain} Candidate Significance`;
            } else if (chosen.id === 'TRADE_IRON_ARBITRAGE') {
                const goldGain = Math.round((14 + sq.avgSurvival) * facMult.tradeMult);
                FacilityEngine.settlementResources += goldGain;
                pat.verifiedTruths++;
                AgentRosterManager.squadArmoryStock.push('grimsby_plate');
                CampaignManager.mutateWarBoard('House Grim', 2, 'PEACE');
                gains = `+${goldGain} Merchant Gold, +1 Grimsby Hauberk, +1 Verified Truth`;
            }
        } else if (r === 'SOVEREIGN' || r === 'PALE_SOVEREIGN') {
            losses = `Deep-Bedrock Frost Torpor & Void Entropy Bleed (Zero Settlement Upkeep)`;
            let baseWeight = 180;
            let cultNote = 'Aquifer Root Infiltration';
            if (chosen.id === 'HARVEST_NOBLE_ESSENCE') {
                baseWeight = 240;
                cultNote = 'Noble Essence Harvest (-4 Rival House Power)';
                CampaignManager.mutateWarBoard('House Cull', -4, 'DEFENSIVE', 'Noble scions harvested in the mist by Frost-Heralds');
            } else if (chosen.id === 'CULT_VOID_FRACTURE') {
                baseWeight = 300;
                sov.yearsEndured = Number(((sov.yearsEndured || 0) + 15).toFixed(2));
                cultNote = 'White Void Fracture Cultivation (+15 Endured Years)';
            }
            const sigHarvest = Math.round((baseWeight + sq.avgMartial * 12) * facMult.martialMult);
            sov.significanceHarvested = (sov.significanceHarvested || 0) + sigHarvest;
            AgentRosterManager.agents.forEach(a => {
                if (!a.alive) return;
                if (chosen.id === 'CULT_AQUIFER_ROOTS') a.skills.stealth = Number((a.skills.stealth + 0.4).toFixed(2));
                if (chosen.id === 'CULT_VOID_FRACTURE') {
                    a.skills.toughness = Number((a.skills.toughness + 0.5).toFixed(2));
                    a.vitals.maxHp += 5;
                    a.vitals.hp += 5;
                }
                if (chosen.id === 'HARVEST_NOBLE_ESSENCE') a.skills.meleeAtt = Number((a.skills.meleeAtt + 0.5).toFixed(2));
            });
            gains = `+${sigHarvest} Historical Weight, ${cultNote}`;
        }

        // Award +1 Chrono-Seal Fragment automatically on each completed Daily Reconciliation
        const shardRes = FacilityEngine.addChronoSealFragments(1, 'End-of-Day Reconciliation Stipend');
        if (shardRes) {
            gains += ` | 💎 +1 Chrono-Fragment (${shardRes.fragments}/7${shardRes.sealsMinted > 0 ? ' -> ✨ +1 SEAL MINTED!' : ''})`;
        }

        this.lastDayReport = {
            day,
            role: r,
            executedGoal: chosen.label,
            gains,
            losses,
            availableNextTargets: targets
        };
        this.pendingDailyReconciliation = true;
        return this.lastDayReport;
    },

    isGracePeriodComplete(daysActive = 0, forceBypass = false) {
        if (forceBypass) return true;
        const elapsedMs = Date.now() - this.sessionStartedAtMs;
        return daysActive >= this.minCrisisDayThreshold || elapsedMs >= this.minRealTimeElapsedMs;
    },

    tickDailyVolatility(daysActive = 0, activeRole = 'NOBLE_HOUSE', houseState = {}) {
        const day = rootScope.EngineParams?.worldDay || 1;
        if (this.activeCrisis && this.activeCrisis.playerChoiceUnlocked === false && day >= (this.activeCrisis.autoResolveDay ?? Infinity)) {
            const autoChoiceId = this.pickAutonomousChoice(this.activeCrisis);
            this.resolveActiveCrisis(autoChoiceId, 'AUTONOMOUS_GARRISON');
            return;
        }
        const goal = this.nextDayGoal || 'MAINTAIN_WARDS';
        let deltaVol = 2.5;
        if (goal === 'MAINTAIN_WARDS') {
            deltaVol = 1.0;
            if (houseState.barrierFuelUnits !== undefined) houseState.barrierFuelUnits = Math.min(60, houseState.barrierFuelUnits + 1);
        } else if (goal === 'MAXIMIZE_MONOPOLY') {
            deltaVol = 5.5;
            if (houseState.barrierFuelUnits !== undefined) houseState.barrierFuelUnits = Math.min(60, houseState.barrierFuelUnits + 4);
        } else if (goal === 'SHADOW_INQUEST') {
            deltaVol = 1.5;
            if (houseState.crownScrutiny !== undefined) houseState.crownScrutiny = Math.max(0, houseState.crownScrutiny - 4);
        } else if (goal === 'AGGRESSIVE_SORTIE') {
            deltaVol = 6.5;
        }

        this.volatilityIndex = Math.min(100, Number((this.volatilityIndex + deltaVol).toFixed(1)));

        // Enforce 4-day grace period and 14-day post-crisis cooldown before any crisis event can interrupt
        if (!this.activeCrisis && this.isGracePeriodComplete(daysActive) && (day - (this.lastCrisisResolvedDay ?? -999)) >= 28 && this.volatilityIndex >= 65) {
            this.triggerContextualCrisis(activeRole, houseState?.houseId);
        }
    },

    pickAutonomousChoice(crisis) {
        const choices = Array.isArray(crisis?.choices) ? crisis.choices : [];
        if (choices.length === 0) return null;
        const weights = { CONTAINED: 55, MITIGATED: 55, PARTIAL_LOSS: 30, CATASTROPHIC_FLARE: 15 };
        const total = choices.reduce((sum, c) => sum + (weights[c.outcomeType] ?? 20), 0);
        let roll = Math.random() * total;
        for (const c of choices) {
            roll -= (weights[c.outcomeType] ?? 20);
            if (roll <= 0) return c.id;
        }
        return choices[choices.length - 1].id;
    },

    synthesizeEmergentCrisis(activeRole = 'NOBLE_HOUSE', activeHouseId = null) {
        const r = (activeRole || 'NOBLE_HOUSE').toUpperCase();
        const h = CampaignManager.state.house || {};
        const o = CampaignManager.state.order || {};
        const syn = CampaignManager.state.syndicate || {};
        const warBoard = CampaignManager.getWarBoard();
        const activeLower = String(activeHouseId || '').toLowerCase();
        const eligibleRivals = warBoard.filter(w => String(w.name || '').toLowerCase() !== activeLower && w.name !== 'House Aethel');
        const activeRivals = eligibleRivals.filter(w => w.status === 'WAR_PREP' || w.status === 'SKIRMISH');
        const rivalPool = activeRivals.length > 0 ? activeRivals : eligibleRivals;
        const hostileRival = rivalPool.length > 0
            ? rivalPool[Math.floor(Math.random() * rivalPool.length)]
            : { name: 'House Cull', power: 62, status: 'WAR_PREP' };
        const settlement = h.settlementName || syn.baseSettlement || "World's End Gate";

        if (activeHouseId === 'House Wraith') return this.CRISIS_CATALOG.find(c => c.id === 'wraith_deep_oil_fire');
        if (r === 'SYNDICATE' && (syn.contrabandResin || 0) >= 35) return this.CRISIS_CATALOG.find(c => c.id === 'gallows_sluice_ambush');

        if ((r === 'NOBLE_HOUSE' || r === 'HOUSE' || r === 'TERMINUS') && (h.barrierFuelUnits <= 12 || h.chainsIntegrity < 75) && Math.random() < 0.35) {
            return {
                id: `emergent_ward_starvation_${rootScope.EngineParams?.worldDay || 1}`,
                title: `🚨 EMERGENT WARD CRISIS AT ${settlement.toUpperCase()}: TETHER-CHAIN FRACTURE`,
                boundHouseId: activeHouseId || h.houseId,
                boundSettlement: settlement,
                allowedRoles: ['NOBLE_HOUSE', 'TERMINUS'],
                description: `Low barrier pressure (${h.barrierFuelUnits}u Fuel, ${h.chainsIntegrity}% Chains) allowed White Void frost to seize the 50-ton anchor links at ${settlement}!`,
                choices: [
                    { id: 'OVERDRIVE_BRAZIERS', label: '🔥 Force Cold-Draft Overburn on Unshielded Links', outcomeType: 'CATASTROPHIC_FLARE', resolution: `💥 THERMAL SHATTER! Rapid cold-draft ignition cracked two primary anchor links across ${settlement} (-14 Fuel, -15% Chains Integrity).` },
                    { id: 'DEPLOY_WARDEN_CREWS', label: '⛓️ Dispatch Garrison Squad with Runic Grease & Auxiliaries', outcomeType: 'CONTAINED', resolution: `✅ TETHERS STABILIZED: Squad wardens braced the capstans and sealed the frost-fissures (+6 Crown Favor, +4 Salvaged Fuel).` },
                    { id: 'VENT_RESERVE_CASKS', label: '⚠️ Dump Reserve Resin Directly into the Moat Trench', outcomeType: 'PARTIAL_LOSS', resolution: `⚠️ CONTAINED AT COST: Moat flare held the perimeter, but emergency resin reserves were consumed (-8 Fuel).` }
                ]
            };
        }
        return {
            id: `emergent_rival_sabotage_${rootScope.EngineParams?.worldDay || 1}`,
            title: `⚔️ BORDER CRISIS AT ${settlement.toUpperCase()}: ${hostileRival.name.toUpperCase()} SABOTAGE`,
            boundHouseId: hostileRival.name,
            boundSettlement: settlement,
            allowedRoles: ['NOBLE_HOUSE', 'TERMINUS', 'MERCHANT', 'SYNDICATE', 'SOVEREIGN', 'GUILD', 'ORDER'],
            description: `Operatives from ${hostileRival.name} (Posture: ${hostileRival.status}, Power: ${hostileRival.power}, Entropy: ${o.blindSpotEntropy ?? 12}%) planted bone-dust charges along ${settlement}!`,
            choices: [
                { id: 'WATER_BRIGADE', label: '💧 Flood the Magazine Sluices Without Disarming Detonators', outcomeType: 'CATASTROPHIC_FLARE', resolution: `💥 MAGAZINE DETONATION! Flooding triggered primers across ${settlement} (-14 Fuel, -15% Chains Integrity).` },
                { id: 'SMOTHER_SILT', label: '🛡️ Deploy Squad Wardens to Sever Fuse-Wires & Smother Charges', outcomeType: 'CONTAINED', resolution: `✅ SABOTAGE FOILED: Squad disarmed the ${hostileRival.name} charges (+6 Crown Favor, +4 Fuel).` },
                { id: 'JETTISON_CASKS', label: '⚓ Jettison Threatened Casks into the Outer Ditch', outcomeType: 'PARTIAL_LOSS', resolution: `⚠️ CONTAINED AT COST: Magazine saved, but jettisoned casks were lost (-8 Fuel).` }
            ]
        };
    },

    triggerContextualCrisis(activeRole = 'NOBLE_HOUSE', activeHouseId = null, forceCrisisId = null) {
        let candidate = null;
        if (forceCrisisId) {
            candidate = this.CRISIS_CATALOG.find(c => c.id === forceCrisisId);
        } else if (activeHouseId === 'House Wraith') {
            candidate = this.CRISIS_CATALOG.find(c => c.id === 'wraith_deep_oil_fire');
        } else {
            candidate = this.synthesizeEmergentCrisis(activeRole, activeHouseId);
        }
        if (candidate) {
            const trigDay = rootScope.EngineParams?.worldDay || 1;
            const playerChoiceUnlocked = Boolean(CampaignManager.canPlayerManageSettlement?.(candidate.boundSettlement));
            this.activeCrisis = {
                ...candidate,
                triggeredDay: trigDay,
                playerChoiceUnlocked,
                autoResolveDay: playerChoiceUnlocked ? null : trigDay + 14,
                isMitigationActive: Boolean(this.pendingDreamIntervention)
            };
            RoleStateMachine.transitionTo('CRISIS_TRIAGE');
            const emittedCrisis = playerChoiceUnlocked ? this.activeCrisis : { ...this.activeCrisis, choices: [] };
            rootScope.EventBus?.emit('CRISIS_TRIGGERED', emittedCrisis);
        }
        return this.activeCrisis;
    },

    triggerDreamIntervention(crisisId = null, resourceCost = 10) {
        const cost = Math.max(0, Number(resourceCost) || 10);
        const modeKey = (CampaignManager.campaignMode || 'HOUSE').toLowerCase();
        const roleState = CampaignManager.state[modeKey] || CampaignManager.state.house;

        if (typeof roleState.dreamSiphon !== 'number') {
            roleState.dreamSiphon = 30;
        }
        if (roleState.dreamSiphon < cost) {
            return {
                success: false,
                message: `Insufficient Dream Siphon reserves (${roleState.dreamSiphon}/${cost}u).`
            };
        }

        roleState.dreamSiphon -= cost;
        this.pendingDreamIntervention = true;

        if (this.activeCrisis && (!crisisId || this.activeCrisis.id === crisisId)) {
            this.activeCrisis.isMitigationActive = true;
        }

        // Apply symbolic prescience buff to living squad members (Poise & Shock stabilization)
        AgentRosterManager.agents.forEach(agent => {
            if (!agent.alive) return;
            agent.vitals.poise = Math.min(100, (agent.vitals.poise ?? 60) + 5);
            if (agent.reflexes) agent.reflexes.shock = Math.max(0, (agent.reflexes.shock || 0) - 10);
        });

        rootScope.EventBus?.emit('DREAM_INTERVENTION_TRIGGERED', {
            crisisId: crisisId || this.activeCrisis?.id || 'PREEMPTIVE_WARD',
            cost,
            remainingDreamSiphon: roleState.dreamSiphon
        });

        return {
            success: true,
            remainingDreamSiphon: roleState.dreamSiphon,
            isMitigationActive: true,
            message: `🌙 [DREAM INTERVENTION] Siphoned ${cost}u Dream-Resin (${roleState.dreamSiphon}u remaining). Squad Poise fortified; next Crisis catastrophe will be mitigated.`
        };
    },

    resolveActiveCrisis(choiceId, resolutionActor = 'PLAYER') {
        if (!this.activeCrisis) return { success: false, message: "No active crisis to resolve." };
        const crisis = this.activeCrisis;
        let choice = crisis.choices.find(c => c.id === choiceId) || crisis.choices[0];
        const day = rootScope.EngineParams?.worldDay || 1;
        const h = CampaignManager.state.house;
        const syn = CampaignManager.state.syndicate;
        const mitigatedByDream = Boolean(crisis.isMitigationActive || this.pendingDreamIntervention || choiceId === 'DREAM_MITIGATE');

        let effectiveOutcomeType = choice.outcomeType;
        let effectiveResolution = choice.resolution;

        if (mitigatedByDream && (effectiveOutcomeType === 'CATASTROPHIC_FLARE' || choiceId === 'DREAM_MITIGATE')) {
            effectiveOutcomeType = 'MITIGATED';
            effectiveResolution = `🌙 [DREAM INTERVENTION MITIGATED] Prescient dream-wards guided the squad before disaster struck during ${crisis.title}. Catastrophic flare averted with minimal reserve drain.`;
        }

        if (effectiveOutcomeType === 'CATASTROPHIC_FLARE') {
            const facMult = RoleStateMachine.computeFacilityMultipliers();
            const hMods = RoleStateMachine.getHouseModifiers(h.houseId);
            const fuelPenalty = Math.max(4, Math.round(14 / facMult.martialMult));
            const chainPenalty = Math.max(5, Math.round(15 * (hMods.chainDecayMult || 1)));

            if (CampaignManager.campaignMode === 'HOUSE') {
                h.barrierFuelUnits = Math.max(0, h.barrierFuelUnits - fuelPenalty);
                h.chainsIntegrity = Math.max(0, h.chainsIntegrity - chainPenalty);
            } else if (CampaignManager.campaignMode === 'SYNDICATE') {
                syn.contrabandResin = Math.max(0, syn.contrabandResin - 20);
                syn.gallowsTollCollected = Math.max(0, syn.gallowsTollCollected - 25);
            } else if (CampaignManager.campaignMode === 'ORDER') {
                CampaignManager.state.order.blindSpotEntropy = Math.min(100, (CampaignManager.state.order.blindSpotEntropy ?? 12) + 10);
            }
            const aliveAgents = Array.from(AgentRosterManager.agents.values()).filter(a => a.alive);
            const scarredAgent = aliveAgents.find(a => a.id === 'agt_2') || aliveAgents[0] || { id: 'agt_2', name: 'Garrison Operative' };
            if (scarredAgent.vitals) {
                scarredAgent.vitals.hp = Math.max(20, scarredAgent.vitals.hp - 15);
                scarredAgent.vitals.poise = Math.max(15, (scarredAgent.vitals.poise ?? 60) - 12);
            }
            CrucibleNarrativeEngine.recordCrucible(scarredAgent.id, {
                day,
                type: 'CRISIS_CATASTROPHE',
                title: crisis.title,
                location: crisis.boundSettlement,
                catalyst: `Ordered [${choice.label}] during ${crisis.title}.`,
                fallout: effectiveResolution,
                scar: `Bears burn-scars from the ${crisis.boundSettlement} catastrophe.`
            });
        } else if (effectiveOutcomeType === 'MITIGATED') {
            if (CampaignManager.campaignMode === 'HOUSE') {
                h.barrierFuelUnits = Math.max(0, h.barrierFuelUnits - 3);
                h.crownFavor = Math.min(100, h.crownFavor + 2);
            } else if (CampaignManager.campaignMode === 'SYNDICATE') {
                syn.contrabandResin = Math.max(0, syn.contrabandResin - 4);
            }
            this.pendingDreamIntervention = false;
        } else if (effectiveOutcomeType === 'CONTAINED') {
            const sq = RoleStateMachine.computeSquadCapabilityMetrics();
            const facMult = RoleStateMachine.computeFacilityMultipliers();
            const bonusFuel = Math.round((4 + (sq.avgSurvival - 2) * 0.5) * facMult.productionMult);
            if (CampaignManager.campaignMode === 'HOUSE') {
                h.crownFavor = Math.min(100, h.crownFavor + 6);
                h.barrierFuelUnits = Math.min(60, h.barrierFuelUnits + bonusFuel);
            } else if (CampaignManager.campaignMode === 'SYNDICATE') {
                syn.contrabandResin += Math.round(12 * facMult.covertMult);
            } else if (CampaignManager.campaignMode === 'ORDER') {
                CampaignManager.state.order.containedAnomalies++;
                CampaignManager.state.order.blindSpotEntropy = Math.max(0, CampaignManager.state.order.blindSpotEntropy - 6);
            }
            if (crisis.boundHouseId && crisis.boundHouseId !== h.houseId) {
                CampaignManager.mutateWarBoard(crisis.boundHouseId, -4, 'DEFENSIVE');
            }
        } else if (effectiveOutcomeType === 'PARTIAL_LOSS') {
            if (CampaignManager.campaignMode === 'HOUSE') {
                h.barrierFuelUnits = Math.max(0, h.barrierFuelUnits - 8);
            }
        }

        RoleStateMachine.transitionTo('FIELD_OPERATIONS');

        LogDispatchManager.dispatches.unshift({
            id: `crisis_res_${day}_${Date.now()}`,
            day,
            type: `CRISIS AFTERMATH [${effectiveOutcomeType}]`,
            sender: `${crisis.boundSettlement} Emergency Watch`,
            title: crisis.title,
            body: effectiveResolution,
            resolutionActor,
            read: false
        });

        this.crisisHistory.push({ crisisId: crisis.id, choiceId: choice.id, outcomeType: effectiveOutcomeType, day, resolutionActor });
        this.activeCrisis = null;
        this.volatilityIndex = effectiveOutcomeType === 'CONTAINED' ? 10 : 20;
        this.lastCrisisResolvedDay = day;
        return { success: true, outcomeType: effectiveOutcomeType, resolutionActor, message: effectiveResolution };
    },

    getDirectivesForRole(roleKey = 'NOBLE_HOUSE') {
        const r = (roleKey || 'NOBLE_HOUSE').toUpperCase();
        const isSov = (r === 'SOVEREIGN' || r === 'PALE_SOVEREIGN');
        const fac = FacilityEngine.facilities;
        const factCount = RealityEditorVault.facts?.length || 0;
        const exploreUnlocked = isSov || Boolean(fac.exploration_observatory?.unlocked || fac.training_grounds?.unlocked);
        const dirs = isSov
            ? [
                [`window.openExploreForest()`, '🐺🌲 EXPLORE FOREST (Predator Hunt, Stalk & Feed Overworld)'],
                [`window.viewTruthVault()`, `📜 Harvested Truths & Relics (${factCount})`],
                [`window.viewTelemetry()`, '🏛️ Survey 20 Bedrock Prey Parishes']
            ]
            : [
                [`window.viewFacilities()`, '🏗️ Fallout Shelter Facility Grid & Upgrades'],
                ...(exploreUnlocked
                    ? [[`window.openExploreForest()`, '🌲🧭 EXPLORE FOREST (Open Overworld Pop-Up Map)']]
                    : [[`window.viewFacilities('exploration_observatory')`, '🔒 Build Forward Recon Facility (Unlocks Explore Forest Map)']]),
                [`window.viewTruthVault()`, `📜 Truth & Relic Vault (${factCount})`],
                [`window.viewTelemetry()`, '🏛️ 20 Bedrock Settlements']
            ];

        // Base Start: Everyone (except Sovereign) can send Unguarded Trade Caravans from Day 1
        if (!isSov) {
            dirs.push([`window.sendExpedition('UNGUARDED_CARAVAN','Oakhaven')`, '📦 Send Unguarded Caravan']);
        }

        // Emergent Feral Wendigo Perimeter Hunt (Appears whenever a Starved+Frozen actor rises on the Shift)
        if ((AgentRosterManager.spawnedFeralWendigos?.length || 0) > 0 && !isSov) {
            const topFeral = AgentRosterManager.spawnedFeralWendigos[0];
            dirs.push([`window.dispatchCmd('HUNT_FERAL_WENDIGO')`, `🩸 Hunt ${topFeral.name}`]);
        }

        // Guard Barracks Unlock: Unlocks Guarded Caravans (uses regenerated Village Guards) & Squad Mist Patrols
        if (fac.guard_barracks?.unlocked && r !== 'SOVEREIGN') {
            dirs.push([`window.sendExpedition('GUARDED_CARAVAN','Oakhaven')`, 'ðŸ›¡ï¸ Send Guarded Caravan']);
            dirs.push([`window.sendExpedition('PATROL_MIST','Border Mist')`, 'ðŸ§­ Send Squad Patrol']);
        }

        // Inquest Chamber Unlock: Unlocks Inquest & General Ledger Statistical Audit
        if (fac.inquest_chamber?.unlocked) {
            dirs.push([`window.viewShadowLedger()`, 'ðŸ•µï¸ General Ledger Audit']);
            dirs.push([`window.interrogateSuspect()`, 'âš–ï¸ Inquest / Interrogate']);
        }

        // Role-specific core & facility-gated actions
        if (r === 'NOBLE_HOUSE' || r === 'TERMINUS') {
            dirs.push([`window.dispatchCmd('CROWN_FILL_FULL')`, 'Crown: Fill Full']);
            dirs.push([`window.dispatchCmd('CROWN_DENY')`, 'Crown: Deny']);
            if (fac.alchemical_still?.unlocked) {
                dirs.push([`window.dispatchCmd('REQUISITION_FUEL')`, 'âš—ï¸ Requisition Fuel']);
                if (r === 'TERMINUS') dirs.push([`window.dispatchCmd('DEVELOP_AUTARKY')`, 'Expand Horizon Stills']);
            }
            if (fac.war_table?.unlocked) {
                dirs.push([`window.viewWarBoard()`, 'ðŸ° 19-House War Board']);
                dirs.push([`window.sendExpedition('PROXY_RAID','Rival Convoy')`, 'âš”ï¸ Send Proxy Raid Squad']);
                if (r === 'TERMINUS') dirs.push([`window.dispatchCmd('CULTIVATE_RUNIC','agt_1')`, 'ðŸ”¥ Cultivate 300 Guardian']);
            }
        } else if (r === 'SYNDICATE') {
            dirs.push([`window.sendExpedition('SMUGGLE_RESIN','Gallows Sluice')`, 'ðŸ›¶ Send Smuggler Skiff']);
            if (fac.war_table?.unlocked) {
                dirs.push([`window.viewWarBoard()`, 'ðŸ° 19-House War Board']);
                dirs.push([`window.dispatchCmd('EXTORT_HOUSE')`, 'ðŸ—¡ï¸ Extort House']);
                dirs.push([`window.dispatchCmd('PROXY_SABOTAGE')`, 'Sabotage Rival']);
            }
        } else if (r === 'GUILD') {
            if (fac.alchemical_still?.unlocked) {
                dirs.push([`window.dispatchCmd('AUDIT_ANOMALY')`, 'Audit Anomaly (12-B)']);
                dirs.push([`window.dispatchCmd('SCRUB_MONUMENT')`, 'Scrub Monolith']);
            }
        } else if (r === 'MERCHANT') {
            if (fac.alchemical_still?.unlocked) dirs.push([`window.dispatchCmd('VERIFY_TRUTH')`, 'Verify Ledger Truth']);
            if (fac.war_table?.unlocked) {
                dirs.push([`window.viewWarBoard()`, '🏰 19-House War Board']);
                dirs.push([`window.dispatchCmd('TRANSMIT_DREAM')`, 'Sponsor Candidate']);
            }
        } else if (r === 'SOVEREIGN' || r === 'PALE_SOVEREIGN') {
            const sovStage = RoleStateMachine.getSovereignEscalationStage();
            dirs.push([`window.dispatchCmd('HIBERNATE',25)`, '❄️ Brood in Frost (+25y / +250 Weight)']);
            dirs.push([`window.sendExpedition('SUMMON_HUNTSMAN','Twilight Valleys')`, '🐺 Stalk Lowlands (Bound Huntsman)']);
            if (sovStage.stage >= 1 || fac.war_table?.unlocked) {
                dirs.push([`window.dispatchCmd('MACABRE_COMMUNION')`, '🥩 Macabre Communion (Mutate Herald)']);
            }
            if (sovStage.stage >= 2 || fac.war_table?.unlocked) {
                dirs.push([`window.viewWarBoard()`, '🏰 19-House Prey Board']);
                dirs.push([`window.dispatchCmd('HERALD_PACK_RAID','House Cull')`, '🩸 Herald Pack Raid (-18 House Power)']);
            }
            if (sovStage.stage >= 3 || (CampaignManager.state.sovereign?.yearsEndured >= 1000 && CampaignManager.state.sovereign?.heraldsMutated >= 5)) {
                dirs.push([`window.dispatchCmd('ASCEND_SOVEREIGN')`, '👑 Shatter Chains (Ascend Void Emperor)']);
                dirs.push([`window.dispatchCmd('APOCALYPTIC_HARVEST','House Gallows')`, '💀 Apocalyptic Harvest (Destroy Settlement)']);
            }
        }
        return dirs;
    }
};
rootScope.CrisisEngine = CrisisEngine;

// ============================================================================
// 5.7 BASE UPGRADE & VILLAGE GUARD PROSPERITY ENGINE
// ============================================================================
const FacilityEngine = rootScope.FacilityEngine || {
    settlementProsperity: 65,
    settlementResources: 35,
    villageGuardsCurrent: 6,
    villageGuardsMaxThreshold: 12,
    chronoSeals: 3, // Mobile Microtransaction / Royal Chrono-Seal tokens for full-day instant skip

    facilities: {
        scriptorium: {
            id: 'scriptorium',
            name: 'ðŸ“œ Archive Scriptorium & Trade Post',
            level: 1,
            unlocked: true,
            cost: 0,
            unlocksDesc: 'Base Start: Allows Census Telemetry & Unguarded Trade Caravans.'
        },
        guard_barracks: {
            id: 'guard_barracks',
            name: 'ðŸ›¡ï¸ Garrison Barracks & Watchtower',
            level: 0,
            unlocked: false,
            cost: 8,
            unlocksDesc: 'Unlocks Guarded Trade Caravans, Squad Mist Patrols & raises Village Guard cap to 24.'
        },
        inquest_chamber: {
            id: 'inquest_chamber',
            name: 'âš–ï¸ Inquest & Statistical Audit Chamber',
            level: 0,
            unlocked: false,
            cost: 10,
            unlocksDesc: 'Unlocks Suspect Interrogation Desk & General Ledger Statistical Audit.'
        },
        alchemical_still: {
            id: 'alchemical_still',
            name: 'âš—ï¸ Alchemical Still & Assay Vault',
            level: 0,
            unlocked: false,
            cost: 12,
            unlocksDesc: 'Unlocks Fuel Requisition, Domestic Stills, Anomaly 12-B Audits & Truth Verification.'
        },
        war_table: {
            id: 'war_table',
            name: 'ðŸ° Grand War Table & Crucible Sanctum',
            level: 0,
            unlocked: false,
            cost: 15,
            unlocksDesc: 'Unlocks 19-House War Board, Proxy Raid Squads, House Extortion & Runic Cultivation.'
        },
        armory_market: {
            id: 'armory_market',
            name: '⚔️ Armory & Weaponry Exchange Market',
            level: 0,
            unlocked: false,
            cost: 10,
            unlocksDesc: 'Unlocks Gear & Weapon Trading/Buying Market (Purchase & sell canonical weapons, armor & ward-trinkets; higher levels discount prices).'
        },
        runic_carving_facility: {
            id: 'runic_carving_facility',
            name: '🪡 Runic Body-Carving Scriptorium (Tiers IV–VIII)',
            level: 0,
            unlocked: false,
            cost: 28,
            feedsInto: 'guard_barracks',
            sectionTab: 'GARRISON',
            unlocksDesc: 'End-Game Ascension Sanctum (Addendum CA-13): Unlocks Tiers IV–VIII Runic Body-Carving (Fuel-Etched Instruments -> Pre-Fracture Ascension Instruments, 48 Body Sites, up to 4,936y Lifespan; requires Royal Chrono-Seals).'
        },
        training_grounds: {
            id: 'training_grounds',
            name: '🏋️ Forward Recon & Tactical Training Grounds',
            level: 0,
            unlocked: false,
            cost: 12,
            feedsInto: 'guard_barracks -> exploration_observatory',
            sectionTab: 'GARRISON',
            unlocksDesc: 'Dedicated Troop Training Queue & Forward Recon Yard: Feeds trained recruits from Garrison Barracks into 9-Stat Training Queues (+35% Drill Speed per level) and prepares Vanguard Squads for Forest Overworld deployment.'
        },
        exploration_observatory: {
            id: 'exploration_observatory',
            name: '🌲🧭 Forward Recon Outpost & Overworld Map Tower',
            level: 0,
            unlocked: false,
            cost: 14,
            feedsInto: 'war_table',
            sectionTab: 'WARBOARD',
            unlocksDesc: 'Unlocks the Mount & Blade–style Forest Overworld Map (EXPLORE FOREST) to navigate trained squads node-to-node across the Dark Forest, intercept convoys, and lift the Outer Horizon Fog of War.'
        }
    },

    resetForNewRun() {
        this.settlementProsperity = 65;
        this.settlementResources = 35;
        this.villageGuardsCurrent = 6;
        this.villageGuardsMaxThreshold = 12;
        this.chronoSeals = 10;
        this.chronoSealFragments = 0;
        this.loginStreakDays = 0;
        this.lastDailyLoginClaimDay = 0;
        Object.values(this.facilities).forEach(f => {
            f.unlocked = false;
            f.level = 0;
            f.isConstructing = false;
            f.hoursRemaining = 0;
            f.totalHours = 0;
        });
        this.facilities.scriptorium.unlocked = true;
        this.facilities.scriptorium.level = 1;
    },

    unlockFacility(facilityId, instant = true) {
        const f = this.facilities[facilityId];
        if (!f) return { success: false, message: `Unknown facility: ${facilityId}` };
        const durationHours = Math.min(720, (f.level + 1) * 48);

        if (f.unlocked) {
            const upgradeCost = Math.max(6, Math.round((f.cost || 6) * (1 + f.level * 0.5)));
            if (this.settlementResources < upgradeCost) return { success: false, message: `Insufficient Settlement Resources (${this.settlementResources}/${upgradeCost}).` };
            this.settlementResources -= upgradeCost;
            if (!instant) {
                f.isConstructing = true;
                f.hoursRemaining = durationHours;
                f.totalHours = durationHours;
                f.targetLevel = f.level + 1;
                return { success: true, facility: f, message: `Started upgrading [${f.name}] to Lv ${f.targetLevel} (-${upgradeCost}r).` };
            }
            f.level += 1;
            this.settlementProsperity = Math.min(100, this.settlementProsperity + 8);
            if (facilityId === 'guard_barracks') this.villageGuardsMaxThreshold += 4;
            return { success: true, facility: f, message: `Upgraded [${f.name}] to Level ${f.level} (-${upgradeCost}r)! Prosperity: ${this.settlementProsperity}%.` };
        }

        if (this.settlementResources < f.cost) {
            return { success: false, message: `Insufficient Settlement Resources (${this.settlementResources}/${f.cost}) to construct ${f.name}.` };
        }
        this.settlementResources -= f.cost;
        if (!instant) {
            f.isConstructing = true;
            f.hoursRemaining = durationHours;
            f.totalHours = durationHours;
            f.targetLevel = 1;
            return { success: true, facility: f, message: `Started construction of [${f.name}].` };
        }
        f.unlocked = true;
        f.level = 1;
        this.settlementProsperity = Math.min(100, this.settlementProsperity + 10);
        if (facilityId === 'guard_barracks') {
            this.villageGuardsMaxThreshold += 6;
            this.villageGuardsCurrent = Math.min(this.villageGuardsMaxThreshold, this.villageGuardsCurrent + 4);
        }
        rootScope.EventBus?.emit('FACILITY_UNLOCKED', f);
        return { success: true, facility: f, message: `ðŸ—ï¸ Constructed [${f.name}]! ${f.unlocksDesc}` };
    },

    addChronoSealFragments(count = 1, reason = 'Daily Archivist Login') {
        const added = Math.max(1, parseInt(count, 10) || 1);
        this.chronoSealFragments = (this.chronoSealFragments || 0) + added;
        let sealsMinted = 0;
        while (this.chronoSealFragments >= 7) {
            this.chronoSealFragments -= 7;
            this.chronoSeals = (this.chronoSeals || 0) + 1;
            sealsMinted++;
        }
        const day = rootScope.EngineParams?.worldDay || 1;
        let msg = `💎 [CHRONO-FRAGMENT ACQUIRED] +${added} Chrono-Seal Fragment(s) from ${reason} (Progress: ${this.chronoSealFragments}/7 Fragments).`;
        if (sealsMinted > 0) {
            msg += ` ✨ [7/7 FRAGMENTS ASSEMBLED] Forged +${sealsMinted} full Royal Chrono-Seal(s)! (Total Seals: ${this.chronoSeals}💎).`;
            LogDispatchManager.dispatches.unshift({
                id: `seal_mint_${day}_${Date.now()}`,
                day,
                type: 'ROYAL CHRONO-SEAL FORGED',
                sender: 'Royal Crucible Mint',
                title: `7/7 Fragments Assembled -> +${sealsMinted} Royal Chrono-Seal`,
                body: msg,
                read: false
            });
        }
        return {
            success: true,
            added,
            fragments: this.chronoSealFragments,
            sealsMinted,
            chronoSeals: this.chronoSeals,
            message: msg
        };
    },

    claimDailyLoginFragments(forceClaim = false) {
        const day = rootScope.EngineParams?.worldDay || 1;
        if (!forceClaim && this.lastDailyLoginClaimDay === day) {
            return {
                success: false,
                fragments: this.chronoSealFragments || 0,
                chronoSeals: this.chronoSeals || 0,
                message: `Daily Log-In Fragment already claimed for Day ${day} AF (Current Fragments: ${this.chronoSealFragments || 0}/7 | Seals: ${this.chronoSeals || 0}💎).`
            };
        }
        this.lastDailyLoginClaimDay = day;
        this.loginStreakDays = (this.loginStreakDays || 0) + 1;
        const bonusFragments = (this.loginStreakDays % 7 === 0) ? 2 : 1;
        const res = this.addChronoSealFragments(bonusFragments, `Day #${this.loginStreakDays} Royal Auditor Log-In Check-In`);
        return {
            ...res,
            streak: this.loginStreakDays,
            message: `📅 [DAILY LOG-IN REWARD — STREAK DAY #${this.loginStreakDays}] ${res.message}`
        };
    },

    mintChronoSealFromResources(resCost = 10) {
        const cost = Math.max(5, parseInt(resCost, 10) || 10);
        if ((this.settlementResources || 0) < cost) {
            return {
                success: false,
                message: `Insufficient Settlement Resources (${this.settlementResources || 0}/${cost}u) to mint a Royal Chrono-Seal.`
            };
        }
        this.settlementResources -= cost;
        this.chronoSeals = (this.chronoSeals || 0) + 1;
        return {
            success: true,
            chronoSeals: this.chronoSeals,
            message: `💎 [ROYAL PROCUREMENT MINT] Exchanged -${cost}u Settlement Resources for +1 full Royal Chrono-Seal (Total: ${this.chronoSeals}💎).`
        };
    },

    tickDailyGuardGeneration() {
        this.settlementResources += 10;
        if (this.settlementProsperity >= 55 && this.settlementResources >= 30) {
            const regen = this.facilities.guard_barracks?.unlocked ? 3 : 2;
            const before = this.villageGuardsCurrent;
            this.villageGuardsCurrent = Math.min(this.villageGuardsMaxThreshold, this.villageGuardsCurrent + regen);
            return this.villageGuardsCurrent - before;
        }
        return 0;
    }
};
rootScope.FacilityEngine = FacilityEngine;

// ============================================================================
// 5.8 FALLOUT SHELTERâ€“STYLE EXPEDITION & FIELD LOG ENGINE
// ============================================================================
const ExpeditionEngine = rootScope.ExpeditionEngine || {
    activeExpeditions: [],
    completedLogs: [],

    computeExpeditionCombatProfile(exp) {
        const day = rootScope.EngineParams?.worldDay || 1;
        const shiftProximity = 14 - (day % 14);
        const shiftHazardBonus = shiftProximity <= 3 ? (4 - shiftProximity) * 4 : 0;
        const facMult = RoleStateMachine.computeFacilityMultipliers();
        const hMods = RoleStateMachine.getHouseModifiers(CampaignManager?.state?.house?.houseId);

        let missionBaseHazard = 12;
        if (exp.type === 'PROXY_RAID' || exp.type === 'SUMMON_HUNTSMAN') missionBaseHazard = 22;
        else if (exp.type === 'PATROL_MIST' || exp.type === 'SMUGGLE_RESIN') missionBaseHazard = 16;
        else if (exp.type === 'GUARDED_CARAVAN') missionBaseHazard = 14;

        const warBoard = CampaignManager?.getWarBoard?.() || [];
        const targetLower = String(exp.targetName || '').toLowerCase();
        const linkedHouse = warBoard.find(w => w.name.toLowerCase().includes(targetLower) || targetLower.includes(w.name.replace('House ', '').toLowerCase()));
        const warHazardBonus = linkedHouse?.status === 'WAR_PREP' ? 8 : (linkedHouse?.status === 'SKIRMISH' ? 4 : 0);
        const feralHazardBonus = (AgentRosterManager.spawnedFeralWendigos?.length || 0) * 4;
        const mistrustBonus = (RealityEditorVault?.worldQualities?.rivalMistrust || 0) * 2;

        const hazardRating = Math.round((missionBaseHazard + shiftHazardBonus + warHazardBonus + feralHazardBonus + mistrustBonus) * (hMods.volatilityDampener || 1));

        let agt = exp.leadAgentId && AgentRosterManager.agents.get(exp.leadAgentId);
        let agentPower = 6;
        let equippedSummary = [];
        if (agt && agt.alive) {
            const sk = agt.skills || {};
            const scarCombatBonus = (agt.scars?.length || 0) * 1.5;
            agentPower = Number(sk.meleeAtt || 2) + Number(sk.meleeDef || 2) + Number(sk.survival || 2) + Number(sk.stealth || 2) * 0.5 + scarCombatBonus;
            const eq = agt.equipment || {};
            if (eq.weapon) equippedSummary.push(eq.weapon.name);
            if (eq.armor) equippedSummary.push(eq.armor.name);
            if (eq.trinket) equippedSummary.push(eq.trinket.name);
            if (agt.birthright?.scoutBonus) agentPower += 3;
            if (agt.birthright?.attackBonus) agentPower += 2;
        }

        const guardDefense = (exp.guardsAssigned || 0) * (4 + facMult.barracksLv * 1.5) + (exp.guarded ? 6 : 0);
        const squadDefense = Math.round((agentPower + guardDefense) * facMult.martialMult);

        return {
            hazardRating,
            squadDefense,
            netAdvantage: squadDefense - hazardRating,
            shiftProximity,
            equippedSummary,
            agent: agt || null
        };
    },

    launchExpedition(missionType = 'UNGUARDED_CARAVAN', targetName = 'Oakhaven') {
        const type = (missionType || 'UNGUARDED_CARAVAN').toUpperCase();
        const day = rootScope.EngineParams?.worldDay || 1;
        let guarded = false;
        let guardsAssigned = 0;
        let totalHours = 8;

        if (type === 'GUARDED_CARAVAN') {
            if (!FacilityEngine.facilities.guard_barracks?.unlocked) {
                return { success: false, message: "Guarded Caravans locked! Construct the [Garrison Barracks & Watchtower] first." };
            }
            if (FacilityEngine.villageGuardsCurrent < 2) {
                return { success: false, message: "Insufficient regenerated Village Guards (Requires 2). Wait for settlement prosperity/resources to refill guards." };
            }
            guarded = true;
            guardsAssigned = 2;
            FacilityEngine.villageGuardsCurrent -= 2;
            totalHours = 8;
        } else if (type === 'PATROL_MIST' || type === 'PROXY_RAID' || type === 'SMUGGLE_RESIN' || type === 'SUMMON_HUNTSMAN') {
            totalHours = 6;
            guarded = true;
        }

        const availableAgents = Array.from(AgentRosterManager.agents.values()).filter(a => a.alive && a.operatingStance?.mode !== 'OUT_ON_MISSION' && !a.trainingLocked);
        const leadAgent = (type === 'UNGUARDED_CARAVAN') ? null : (availableAgents[0] || null);
        if (leadAgent) {
            leadAgent.operatingStance = { mode: 'OUT_ON_MISSION', discipline: null, task: type, daysTrained: 0 };
        }

        const exp = {
            id: `exp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
            type,
            targetName,
            guarded,
            guardsAssigned,
            cargoIntegrity: 100,
            hazardEncounters: 0,
            leadAgentId: leadAgent?.id || null,
            leadAgentName: leadAgent?.name || (guarded ? 'Village Guard Escort' : 'Unarmed Drover Crew'),
            startedDay: day,
            hoursElapsed: 0,
            totalHours,
            status: 'OUTBOUND',
            logs: [
                `[00:00] ${leadAgent ? leadAgent.name : 'Caravan Drovers'} departed gates for ${targetName} (${guarded ? `Guarded Escort: ${guardsAssigned || 2} Guards` : '⚠️ UNGUARDED — Vulnerable to Mist Raiders'}).`
            ]
        };

        const profile = this.computeExpeditionCombatProfile(exp);
        exp.hazardRating = profile.hazardRating;
        exp.squadDefense = profile.squadDefense;

        this.activeExpeditions.unshift(exp);
        return {
            success: true,
            expedition: exp,
            message: `🧭 Dispatched [${type}] to ${targetName} (${exp.leadAgentName} | Def: ${exp.squadDefense} vs Hazard: ${exp.hazardRating}). Est: ${totalHours}h.`
        };
    },

    tickExpeditionHours(hours = 1) {
        const step = Math.max(1, parseInt(hours, 10) || 1);
        const day = rootScope.EngineParams?.worldDay || 1;
        const h = CampaignManager.state.house;
        const o = CampaignManager.state.order;
        const syn = CampaignManager.state.syndicate;
        const pat = CampaignManager.state.patron;
        const sov = CampaignManager.state.sovereign;
        const facMult = RoleStateMachine.computeFacilityMultipliers();
        const hMods = RoleStateMachine.getHouseModifiers(h.houseId);

        this.activeExpeditions = this.activeExpeditions.filter(exp => {
            for (let i = 0; i < step; i++) {
                exp.hoursElapsed++;
                const hh = String(exp.hoursElapsed).padStart(2, '0');
                const profile = this.computeExpeditionCombatProfile(exp);
                const agt = profile.agent;

                if (exp.status === 'RETURNING_EARLY') {
                    exp.returnHoursRemaining = Math.max(0, (exp.returnHoursRemaining ?? 1) - 1);
                    if (exp.returnHoursRemaining > 0) {
                        exp.logs.push(`[${hh}:00] 🏃 Return march through the mist (${exp.returnHoursRemaining}h left to home gates | Salvaged Cargo: ${exp.salvagedFuelPending || 2}u).`);
                        continue;
                    } else {
                        exp.status = 'RECALLED_RETURNED';
                        const yieldFuel = exp.salvagedFuelPending || 2;
                        exp.logs.push(`[${hh}:00] 📯 Squad cleared the home gatehouse after recall march (+${yieldFuel}u salvaged cargo & field intel banked).`);
                        if (agt) {
                            agt.operatingStance = { mode: 'IDLE', discipline: null, task: null, daysTrained: 0 };
                            agt.skills.survival = Number((agt.skills.survival + 0.15).toFixed(2));
                        }
                        if (exp.guardsAssigned > 0) {
                            FacilityEngine.villageGuardsCurrent = Math.min(FacilityEngine.villageGuardsMaxThreshold, FacilityEngine.villageGuardsCurrent + exp.guardsAssigned);
                        }
                        LogDispatchManager.dispatches.unshift({
                            id: `exp_rec_done_${Date.now()}_${Math.random()}`,
                            day,
                            type: 'RECALLED SQUAD ARRIVAL',
                            sender: exp.leadAgentName,
                            title: `${exp.type} Completed Return March from ${exp.targetName}`,
                            body: exp.logs.join(' | '),
                            read: false
                        });
                        this.completedLogs.unshift(exp);
                        return false;
                    }
                }

                // Fallout Shelter hourly wasteland breadcrumb log for hours without major threshold events
                const isMajorThreshold = (exp.hoursElapsed === Math.ceil(exp.totalHours * 0.35)) || (exp.hoursElapsed === Math.ceil(exp.totalHours * 0.7)) || (exp.hoursElapsed >= exp.totalHours);
                if (!isMajorThreshold) {
                    const trailNotes = [
                        `Checked compass bearings along ${exp.targetName} runic chain-markers; scavenged +1 scrap iron cache in the peat.`,
                        `Crossed a sunken culvert half-swallowed by silver moss; outriders kept formation tight.`,
                        `Spotted fresh claw-gouges on a petrified ironwood trunk; ${exp.leadAgentName} doubled perimeter lookouts.`,
                        `Cleared damp ash from the wagon axles near milestone #${(exp.hoursElapsed % 7) + 1}; no casualties.`
                    ];
                    exp.logs.push(`[${hh}:00] 🧭 ${trailNotes[(exp.hoursElapsed + day) % trailNotes.length]}`);
                }

                if (exp.hoursElapsed === Math.ceil(exp.totalHours * 0.35)) {
                    exp.status = 'EN_ROUTE';
                    exp.hazardEncounters = (exp.hazardEncounters || 0) + 1;
                    exp.combatEvents ??= [];

                    const enemyNames = ['Pack of Bracken-Hounds', 'Frost-Bitten Mist Stalkers', 'Rival House Outrider Ambush', 'Slag-Weevil Swarm'];
                    const enemyName = enemyNames[(day + exp.hoursElapsed) % enemyNames.length];
                    const weaponName = profile.equippedSummary[0] || 'Standard Ironwood Spear';
                    const armorName = profile.equippedSummary[1] || 'Issued Garrison Brigandine';
                    const agtName = agt?.name || exp.leadAgentName || 'Squad Leader';
                    const warpActive = agt?.cultivation?.causalCombatWarp;
                    const fireActive = (agt?.cultivation?.foundationFireDays || 0) > 0;
                    const cultTier = agt?.cultivation?.stage || 0;

                    if (profile.netAdvantage >= 0 || exp.guarded) {
                        const gearUsed = profile.equippedSummary.length > 0 ? ` [${profile.equippedSummary[0]}]` : '';
                        const r1 = `[${hh}:05] 👁️ [CONTACT] ${agtName} spotted ${enemyName} (Threat Hazard: ${profile.hazardRating}) closing through the copper fog at 35 paces.`;
                        const r2 = warpActive
                            ? `[${hh}:18] ⚡ [CAUSAL COMBAT WARP — TIER ${cultTier} APEX PHANTOM] ${agtName} vanished into slow-movement refraction and side-stepped the lead strike, counter-thrusting with [${weaponName}] for critical vitals damage!`
                            : `[${hh}:18] 🗡️ [CLASH] ${agtName} braced behind [${armorName}] (Def ${profile.squadDefense}) and drove [${weaponName}] through the lead stalker's collar!`;
                        const r3 = fireActive
                            ? `[${hh}:34] 🔥 [FOUNDATION FIRE SURGE (+200%)] Engraved body-runes blazed along ${agtName}'s arms! The escort shattered the ${enemyName} flank in 34 seconds (0 Cargo lost | +0.25 Melee Mastery).`
                            : `[${hh}:42] 🛡️ [AFTERMATH] Escort locked shields and drove the remaining ${enemyName} back into the peat. Perimeter held (Def ${profile.squadDefense} vs Hazard ${profile.hazardRating} | Cargo Integrity: ${exp.cargoIntegrity ?? 100}%).`;

                        exp.combatEvents.push(r1, r2, r3);
                        exp.logs.push(`[${hh}:00] ⚔️ Escort repelled a pack of bracken-hounds in the copper fog${gearUsed}; perimeter held (Def ${profile.squadDefense} vs Hazard ${profile.hazardRating}).`, r1, r2, r3);
                        if (agt && agt.skills) {
                            agt.skills.meleeAtt = Number((agt.skills.meleeAtt + 0.25).toFixed(2));
                            if (agt.cultivation) agt.cultivation.currentMasteryPool = Math.min(100, (agt.cultivation.currentMasteryPool || 25) + 12);
                        }
                    } else {
                        const cargoLoss = Math.min(40, Math.max(10, Math.abs(profile.netAdvantage) * 3));
                        exp.cargoIntegrity = Math.max(20, (exp.cargoIntegrity ?? 100) - cargoLoss);
                        const hpLoss = Math.max(8, Math.abs(profile.netAdvantage) * 2);
                        const r1 = `[${hh}:08] ⚠️ [AMBUSH] ${enemyName} (Hazard ${profile.hazardRating}) erupted from the drainage ditch, outflanking ${agtName} (Def ${profile.squadDefense})!`;
                        const r2 = `[${hh}:24] 🩸 [EXCHANGE] ${agtName} parried with [${weaponName}], but a flanker tore through [${armorName}] (-${hpLoss} HP, -18 Poise, +20% Shock)!`;
                        const r3 = `[${hh}:49] 📦 [BREACH] Drovers whipped the mules clear as ${enemyName} dragged -${Math.round(cargoLoss / 10)} supply cask(s) into the fog (Cargo Integrity: ${exp.cargoIntegrity}%).`;

                        exp.combatEvents.push(r1, r2, r3);
                        exp.logs.push(`[${hh}:00] ⚠️ Mist-stalkers shadowed the unguarded wagons near mile-stone four; drovers whipped the mules hard (-${Math.round(cargoLoss / 10)} Cargo lost | Integrity: ${exp.cargoIntegrity}%).`, r1, r2, r3);
                        if (agt && agt.vitals) {
                            agt.vitals.hp = Math.max(15, agt.vitals.hp - hpLoss);
                            agt.vitals.poise = Math.max(10, (agt.vitals.poise ?? 60) - 18);
                            if (agt.reflexes) agt.reflexes.shock = Math.min(100, (agt.reflexes.shock || 0) + 20);
                        }
                    }

                    if (agt && (agt.vitals.hp <= 25 || agt.vitals.poise <= 20)) {
                        exp.status = 'RETREATED';
                        exp.logs.push(`[${hh}:00] 🛡️ [WILL TO LIVE] ${agt.name} (HP: ${agt.vitals.hp}, Poise: ${Math.round(agt.vitals.poise)}) ordered an emergent tactical retreat from ${exp.targetName} to preserve squad lives!`);
                        agt.operatingStance = { mode: 'IDLE', discipline: null, task: null, daysTrained: 0 };
                        agt.skills.survival = Number((agt.skills.survival + 0.25).toFixed(2));
                        if (exp.guardsAssigned > 0) {
                            FacilityEngine.villageGuardsCurrent = Math.min(FacilityEngine.villageGuardsMaxThreshold, FacilityEngine.villageGuardsCurrent + Math.max(1, exp.guardsAssigned - 1));
                        }
                        CrucibleNarrativeEngine.recordCrucible(agt.id, {
                            day,
                            type: 'TACTICAL_RETREAT',
                            title: `The Fog-Line Retreat of ${exp.targetName}`,
                            location: `${exp.targetName} Approach Road`,
                            catalyst: `Ambushed at Hazard ${profile.hazardRating} vs Defense ${profile.squadDefense}.`,
                            fallout: `${agt.name} sounded the horn and withdrew the column before slaughter.`,
                            scar: `Wears a notched iron bracer from the ${exp.targetName} mist ambush.`
                        });
                        this.completedLogs.unshift(exp);
                        return false;
                    }
                } else if (exp.hoursElapsed === Math.ceil(exp.totalHours * 0.7)) {
                    exp.status = 'RETURNING';
                    exp.logs.push(`[${hh}:00] 📦 Reached ${exp.targetName} checkpoint. Loaded casks and turned back toward home gates.`);
                }
                if (exp.hoursElapsed >= exp.totalHours) {
                    exp.status = 'COMPLETED';
                    const integrityRatio = (exp.cargoIntegrity ?? 100) / 100;
                    const baseYield = exp.guarded ? 14 : 7;
                    const advantageBonus = Math.max(0, Math.round(profile.netAdvantage * 0.25));
                    const yieldFuel = Math.max(2, Math.round((baseYield + advantageBonus) * integrityRatio * (hMods.caravanYieldMult || 1) * facMult.tradeMult));

                    exp.logs.push(`[${hh}:00] ✅ Returned safely through the gatehouse (+${yieldFuel} Supply/Fuel secured).`);

                    if (agt) {
                        agt.operatingStance = { mode: 'IDLE', discipline: null, task: null, daysTrained: 0 };
                        agt.skills.survival = Number((agt.skills.survival + 0.3).toFixed(2));
                        if (exp.type === 'PROXY_RAID' || exp.type === 'SUMMON_HUNTSMAN') {
                            agt.skills.meleeAtt = Number((agt.skills.meleeAtt + 0.25).toFixed(2));
                        } else if (exp.type === 'SMUGGLE_RESIN' || exp.type === 'PATROL_MIST') {
                            agt.skills.stealth = Number((agt.skills.stealth + 0.25).toFixed(2));
                        }
                    }
                    if (exp.guardsAssigned > 0) {
                        FacilityEngine.villageGuardsCurrent = Math.min(FacilityEngine.villageGuardsMaxThreshold, FacilityEngine.villageGuardsCurrent + exp.guardsAssigned);
                    }

                    const mode = CampaignManager.campaignMode;
                    if (mode === 'SYNDICATE') {
                        syn.contrabandResin += yieldFuel;
                        syn.gallowsTollCollected += Math.round(yieldFuel * 0.5);
                    } else if (mode === 'ORDER') {
                        o.containedAnomalies++;
                        o.blindSpotEntropy = Math.max(0, o.blindSpotEntropy - Math.max(2, Math.round(yieldFuel * 0.3)));
                        FacilityEngine.settlementResources += yieldFuel;
                    } else if (mode === 'PATRON') {
                        pat.candidateSignificance += Math.max(3, Math.round(yieldFuel * 0.5));
                        FacilityEngine.settlementResources += yieldFuel;
                    } else if (mode === 'SOVEREIGN') {
                        sov.significanceHarvested = (sov.significanceHarvested || 0) + yieldFuel * 12;
                    } else {
                        const maxFuel = 60 + (hMods.maxFuelStorageBonus || 0);
                        h.barrierFuelUnits = Math.min(maxFuel, (h.barrierFuelUnits || 0) + yieldFuel);
                        FacilityEngine.settlementResources += 6;
                    }

                    if (exp.type === 'PROXY_RAID') {
                        CampaignManager.mutateWarBoard(exp.targetName, -4, 'SKIRMISH');
                    } else if (exp.type === 'GUARDED_CARAVAN' || exp.type === 'UNGUARDED_CARAVAN') {
                        CampaignManager.mutateWarBoard(exp.targetName, 2, 'PEACE');
                    }
                    CampaignManager.revealFogOfWarNode?.(exp.targetName);

                    RealityEditorVault.discoverFact({
                        title: `${exp.targetName} Field Recon & Toll Manifest`,
                        source: `${exp.leadAgentName} (${exp.type} Return)`,
                        targetHouse: exp.targetName,
                        valueFuel: Math.max(8, Math.round(yieldFuel * 0.8)),
                        valueRes: 14,
                        costPaid: `${exp.totalHours}h Field March (${exp.cargoIntegrity ?? 100}% Cargo Integrity)`
                    });

                    LogDispatchManager.dispatches.unshift({
                        id: `exp_done_${Date.now()}_${Math.random()}`,
                        day,
                        type: 'EXPEDITION RETURN LOG',
                        sender: exp.leadAgentName,
                        title: `${exp.type} Returned from ${exp.targetName}`,
                        body: exp.logs.join(' | '),
                        read: false
                    });
                    this.completedLogs.unshift(exp);
                    return false;
                }
            }
            return true;
        });
    },

    recallExpedition(expId = null, instant = false) {
        const idx = expId ? this.activeExpeditions.findIndex(e => e.id === expId) : 0;
        if (idx < 0 || !this.activeExpeditions[idx]) {
            return { success: false, message: "No active expedition in the field to recall." };
        }
        const exp = this.activeExpeditions[idx];
        const day = rootScope.EngineParams?.worldDay || 1;
        const elapsed = Math.max(1, exp.hoursElapsed || 1);
        const hh = String(exp.hoursElapsed || 0).padStart(2, '0');
        const progressRatio = Math.max(0.20, Math.min(0.90, elapsed / (exp.totalHours || 6)));
        const integrityRatio = (exp.cargoIntegrity ?? 100) / 100;
        const baseYield = exp.guarded ? 14 : 7;
        const salvagedFuel = Math.max(2, Math.round(baseYield * progressRatio * integrityRatio * 0.65));

        const h = CampaignManager.state.house;
        const o = CampaignManager.state.order;
        const syn = CampaignManager.state.syndicate;
        const pat = CampaignManager.state.patron;
        const sov = CampaignManager.state.sovereign;
        const hMods = RoleStateMachine.getHouseModifiers(h.houseId);
        const maxFuel = 60 + (hMods.maxFuelStorageBonus || 0);

        if (!exp.salvageCredited) {
            exp.salvageCredited = true;
            exp.salvagedFuelPending = salvagedFuel;
            const mode = CampaignManager.campaignMode;
            if (mode === 'SYNDICATE') syn.contrabandResin += salvagedFuel;
            else if (mode === 'ORDER') FacilityEngine.settlementResources += salvagedFuel;
            else if (mode === 'PATRON') FacilityEngine.settlementResources += salvagedFuel;
            else if (mode === 'SOVEREIGN') sov.significanceHarvested = (sov.significanceHarvested || 0) + salvagedFuel * 10;
            else h.barrierFuelUnits = Math.min(maxFuel, (h.barrierFuelUnits || 0) + salvagedFuel);
            FacilityEngine.settlementResources += 3;
        }

        const fieldFinds = [
            `ambushed a lone mist-scavenger at mile-post ${elapsed} and stripped +${salvagedFuel}u resin & +3 scrap supplies before wheeling back`,
            `recovered an abandoned survey crate in the bracken (+${salvagedFuel}u salvaged fuel & +3 resources) and sounded the recall horn`,
            `skirmished with border outriders near ${exp.targetName} approach, securing +${salvagedFuel}u cargo before turning the column around`
        ];
        const encounterNote = fieldFinds[(elapsed + day) % fieldFinds.length];

        if (!instant && exp.status !== 'RETURNING_EARLY' && (exp.hoursElapsed || 0) > 0) {
            exp.status = 'RETURNING_EARLY';
            exp.returnHoursRemaining = elapsed;
            exp.totalHours = elapsed * 2;
            const turnMsg = `[${hh}:00] 📯 [RECALL HORN SOUNDED — FALLOUT SHELTER RETURN MARCH] ${exp.leadAgentName} halted the march to ${exp.targetName} at hour ${elapsed}h, ${encounterNote}. Marching back to gates (${exp.returnHoursRemaining}h return trek).`;
            exp.logs.push(turnMsg);
            LogDispatchManager.dispatches.unshift({
                id: `exp_recall_${Date.now()}_${Math.random()}`,
                day,
                type: 'FIELD RECALL LOG',
                sender: exp.leadAgentName,
                title: `Recall Ordered: ${exp.type} Turning Back from ${exp.targetName} (${exp.returnHoursRemaining}h Trek)`,
                body: turnMsg,
                read: false
            });
            return { success: true, expedition: exp, salvagedFuel, returnHoursRemaining: exp.returnHoursRemaining, message: turnMsg };
        }

        // If already returning early and clicked again (or instant=true / 0h elapsed), complete return immediately
        this.activeExpeditions.splice(idx, 1);
        if (exp.leadAgentId) {
            const agt = AgentRosterManager.agents.get(exp.leadAgentId);
            if (agt) agt.operatingStance = { mode: 'IDLE', discipline: null, task: null, daysTrained: 0 };
        }
        if (exp.guardsAssigned > 0) {
            FacilityEngine.villageGuardsCurrent = Math.min(FacilityEngine.villageGuardsMaxThreshold, FacilityEngine.villageGuardsCurrent + exp.guardsAssigned);
        }

        exp.status = 'RECALLED';
        const msg = `[${hh}:00] 📯 [EARLY RECALL COMPLETED] ${exp.leadAgentName} returned from ${exp.targetName} after ${elapsed}h in the mist (${encounterNote}).`;
        exp.logs.push(msg);
        LogDispatchManager.dispatches.unshift({
            id: `exp_recall_done_${Date.now()}_${Math.random()}`,
            day,
            type: 'FIELD RECALL LOG',
            sender: exp.leadAgentName,
            title: `${exp.type} Recalled from ${exp.targetName}`,
            body: exp.logs.join(' | '),
            read: false
        });
        this.completedLogs.unshift(exp);
        return { success: true, expedition: exp, salvagedFuel, message: msg };
    }
};
rootScope.ExpeditionEngine = ExpeditionEngine;

// ============================================================================
// 5.85 MOUNT & BLADE STYLE TACTICAL OVERWORLD & PREDATOR HUNTING ENGINE
//      (500,000 SQ. MILE CIRCULAR DOMINION + XCOM × BANNERLORD LOCAL TACTICAL MAP)
// ============================================================================
export const ForestOverworldEngine = rootScope.ForestOverworldEngine || {
    worldWidth: 4000,
    worldHeight: 4000,
    // 10,000,000 sq. mile (20x expanded) macro circular dominion:
    // Forest + Mountain Ring span r <= 1360px; Outer Dunes (r > 1360px) are inaccessible from the mobile overview.
    WORLD_CONSTANTS,
    worldAreaSqMiles: 10000000,
    worldRadiusMiles: 1784.12,
    worldDiameterMiles: 3568.25,
    milesPerPixel: 0.89206, // ~0.892 miles per overworld unit (20x expanded scale across the 4000x4000 space)
    baseMarchSpeedMph: 2.8, // Realistic deliberate squad foot-march across hostile forest (2.8 mph base)
    mountainOuterBoundaryRadiusPx: 1360, // Endless Dunes beyond r=1360px are inaccessible
    partyNodeId: 1,
    homeNodeId: 1,
    homeX: 2260,
    homeY: 2180,
    partyX: 2260,
    partyY: 2180,
    targetX: null,
    targetY: null,
    targetLabel: null,
    targetNodeId: null,
    isMoving: false,
    // Deliberately slow macro velocity (20x expanded continent scale)
    baseSpeedPxPerTick: 1.4,
    sightRadius: 220,
    exploredCellSize: 100,
    sectorGridCols: 40,
    sectorGridRows: 40,
    sectorCellSizePx: 100,
    visitedSectors: new Set(),
    sectorsTraversedCount: 0,
    compassTargetX: 2000,
    compassTargetY: 2000,
    compassTargetLabel: 'The Capital',
    compassTargetNodeId: 0,
    exploredCells: new Set(),
    travelAccumulatorPx: 0,
    totalMilesMarched: 0,
    suppliesDaysRemaining: 3,
    maxSuppliesDays: 3,
    distanceFromCampHours: 0,
    distanceFromCampMiles: 0,
    isAutoReturning: false,
    returnHoursRemaining: 0,
    stance: 'MARCH', // MARCH | STALK | HUNT | FORAGE | AMBUSH | AUTO_RETURNING
    movementTrail: [],
    movingTargetEntities: [],
    overworldLogs: [],
    huntProgress: 0,
    capitalPopulation: 2500,
    activeCapitalInstance: null,
    capitalState: {
        barrierFailed: false,
        isDestroyed: false,
        stageLocked: null,
        stageIdLocked: null,
        initialStageActors: 2500,
        casualtyCount: 0,
        casualtyRatio: 0,
        survivingActors: 2500,
        monolithStatus: 'INTACT_BEDROCK_TETHER',
        fuelDistributionSevered: false,
        destructionSeed: null,
        hostilePacksSpawned: 0
    },
    localTacticalMap: null, // Active XCOM × Bannerlord Local Area Tactical Map state (Cyan Blips, Local FoW, Stealth, Raid/Kidnap)
    companionSyncHistory: [],

    getOrBuildCapitalInstance(overridePop = null) {
        const lockedPop = this.capitalState?.isDestroyed && this.capitalState?.stageLocked
            ? this.capitalState.stageLocked
            : null;
        const targetPop = Math.max(0, Number(lockedPop ?? overridePop ?? this.capitalPopulation ?? 2500));
        const targetStage = resolveCapitalStageByPopulation(targetPop);
        const worldSeed = Number(rootScope.EngineParams?.worldSeed || 1337);
        if (!this.activeCapitalInstance || this.activeCapitalInstance.stageId !== targetStage.stageId) {
            this.activeCapitalInstance = buildCapitalMapInstance(targetPop, worldSeed);
        }
        this.activeCapitalInstance.population = targetPop;
        if (this.capitalState?.isDestroyed && !this.activeCapitalInstance.isDestroyed) {
            applyCapitalDestructionPass(this.activeCapitalInstance, this.capitalState.destructionSeed || 666);
        }
        return this.activeCapitalInstance;
    },

    evaluateCapitalBarrierFailure(params = {}) {
        const currentInst = this.getOrBuildCapitalInstance(params.population ?? this.capitalPopulation);
        const baselinePop = Math.max(
            2500,
            Number(params.initialStageActors ?? this.capitalState?.initialStageActors ?? (currentInst.phaseNumber === 3 ? 10000 : (currentInst.phaseNumber === 2 ? 5000 : 2500)))
        );
        const barrierFailed = Boolean(params.barrierFailed ?? this.capitalState?.barrierFailed);
        const casualtyCount = Math.max(0, Math.round(Number(params.casualtyCount ?? this.capitalState?.casualtyCount ?? 0)));
        const casualtyRatio = Number((casualtyCount / baselinePop).toFixed(4));
        const survivingActors = Math.max(0, baselinePop - casualtyCount);
        const meetsThreshold = barrierFailed && (casualtyRatio >= 0.65 || survivingActors <= Math.floor(baselinePop * 0.35));

        if (!meetsThreshold) {
            this.capitalState = {
                ...(this.capitalState || {}),
                barrierFailed,
                initialStageActors: baselinePop,
                casualtyCount,
                casualtyRatio,
                survivingActors
            };
            return { triggered: false, isDestroyed: Boolean(this.capitalState?.isDestroyed), capitalState: this.capitalState };
        }
        return this.triggerCapitalBarrierFailure(casualtyRatio, params.destructionSeed || 666, baselinePop, casualtyCount);
    },

    triggerCapitalBarrierFailure(casualtyRatio = 0.68, destructionSeed = 666, initialStageActorsOverride = null, casualtyCountOverride = null) {
        const preInst = this.getOrBuildCapitalInstance(this.capitalPopulation);
        const baselinePop = Number(initialStageActorsOverride ?? (preInst.phaseNumber === 3 ? 10000 : (preInst.phaseNumber === 2 ? 5000 : 2500)));
        const ratio = Math.max(0.65, Math.min(1.0, Number(casualtyRatio) || 0.68));
        const casualties = casualtyCountOverride !== null ? Number(casualtyCountOverride) : Math.ceil(baselinePop * ratio);
        const survivors = Math.max(0, baselinePop - casualties);

        // Lock structural tier to the stage reached before Barrier Failure (never shrink back down!)
        this.capitalState = {
            barrierFailed: true,
            isDestroyed: true,
            stageLocked: baselinePop,
            stageIdLocked: preInst.stageId,
            sizeLocked: preInst.size,
            initialStageActors: baselinePop,
            casualtyCount: casualties,
            casualtyRatio: Number((casualties / baselinePop).toFixed(4)),
            survivingActors: survivors,
            monolithStatus: 'SHATTERED_BARRIER_FAILURE',
            fuelDistributionSevered: true,
            destructionSeed: Number(destructionSeed) || 666,
            hostilePacksSpawned: 0
        };

        applyCapitalDestructionPass(preInst, this.capitalState.destructionSeed);

        const capNode = CANONICAL_BEDROCK_SETTLEMENTS.find(s => Number(s.id) === 0);
        if (capNode) {
            capNode.barrierFuel = 0;
            capNode.chainsIntegrity = 0;
            capNode.monolithStatus = 'SHATTERED_BARRIER_FAILURE';
        }
        if (CampaignManager.state?.house && String(CampaignManager.state.house.houseId || '').toLowerCase().includes('aethel')) {
            CampaignManager.state.house.barrierFuelUnits = 0;
            CampaignManager.state.house.chainsIntegrity = 0;
        }

        let capitalKIA = 0;
        if (rootScope.ActorStatusTrackerSystem?.records) {
            const capActors = Array.from(rootScope.ActorStatusTrackerSystem.records.values())
                .filter(r => String(r.settlement || '').toLowerCase().includes('capital'));
            const killTarget = Math.ceil(capActors.length * ratio);
            capActors.forEach((rec, idx) => {
                if (idx < killTarget) {
                    rec.status = 'KIA_BARRIER_FAILURE';
                    rec.notes = `Lost during Obsidian Citadel Barrier Failure (${preInst.stageId})`;
                    capitalKIA++;
                } else {
                    rec.notes = 'Fortified cellar pocket / outward refugee track holdout';
                }
            });
        }

        const ltm = this.localTacticalMap;
        const hostilePacks = buildCapitalHostilePacks(preInst, ltm?.capitalCamX || preInst.cx - 20, ltm?.capitalCamY || preInst.cy - 20);
        this.capitalState.hostilePacksSpawned = hostilePacks.length;

        if (ltm?.active && ltm?.isCapitalMetropolis) {
            const slice = sliceCapitalViewport20x20(preInst, ltm.capitalCamX || 0, ltm.capitalCamY || 0, 40, 40);
            ltm.grid = slice.grid;
            ltm.isCapitalDestroyed = true;
            ltm.monolithStatus = 'SHATTERED_BARRIER_FAILURE';
            ltm.capitalState = { ...this.capitalState };
            ltm.capitalDestructionStats = preInst.destructionStats;
            ltm.enemyUnits = hostilePacks;
            ltm.tacticalLogs.unshift(`💀🔥 [BARRIER FAILURE — THE CAPITAL OVERWHELMED (${preInst.stageId} LOCKED AT ${preInst.size}×${preInst.size})] Anchor-Stone Monolith shattered! ${casualties.toLocaleString()}/${baselinePop.toLocaleString()} (${Math.round(this.capitalState.casualtyRatio * 100)}%) casualties — ${survivors.toLocaleString()} holdouts remaining. Dependent House Barrier Fuel severed!`);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }

        const dispatchMsg = `💀⛓️ [ROYAL CITADEL BARRIER FAILURE — ${preInst.stageId}] The Anchor-Stone Monolith at The Capital (r = 0) has shattered after Barrier Failure and ${Math.round(this.capitalState.casualtyRatio * 100)}% casualties (${casualties.toLocaleString()} KIA_BARRIER_FAILURE). Barrier Fuel distribution to all Noble Houses severed!`;
        if (rootScope.LogDispatchManager?.dispatches) {
            rootScope.LogDispatchManager.dispatches.unshift({
                id: `disp_cap_ruin_${Date.now()}`,
                day: rootScope.EngineParams?.worldDay || 1,
                type: 'BARRIER FAILURE ALERT',
                sender: 'Shattered Chancery Beacon',
                title: `THE CAPITAL HAS FALLEN (${preInst.stageId})`,
                body: dispatchMsg,
                read: false
            });
        }

        return {
            success: true,
            triggered: true,
            isDestroyed: true,
            stageIdLocked: preInst.stageId,
            sizeLocked: preInst.size,
            monolithStatus: 'SHATTERED_BARRIER_FAILURE',
            capitalState: { ...this.capitalState },
            destructionStats: preInst.destructionStats,
            capitalKIA,
            hostilePacksCount: hostilePacks.length,
            message: dispatchMsg
        };
    },

    setCapitalPopulation(newPop = 2500) {
        const pop = Math.max(0, Math.round(Number(newPop) || 2500));
        if (this.capitalState?.isDestroyed) {
            const lockedInst = this.getOrBuildCapitalInstance();
            return {
                success: false,
                lockedByBarrierFailure: true,
                population: lockedInst.population,
                stageId: lockedInst.stageId,
                phaseNumber: lockedInst.phaseNumber,
                size: lockedInst.size,
                cx: lockedInst.cx,
                cy: lockedInst.cy,
                message: `💀 [CAPITAL TIER LOCKED AT ${lockedInst.stageId} (${lockedInst.size}×${lockedInst.size})] Barrier Failure locked structural ruins; city cannot shrink or rebuild.`
            };
        }
        const prevInst = this.activeCapitalInstance;
        const prevStageId = prevInst?.stageId || null;
        this.capitalPopulation = pop;

        let relCamDX = 0;
        let relCamDY = 0;
        let relBlips = [];
        const ltm = this.localTacticalMap;
        if (prevInst && ltm?.active && ltm?.isCapitalMetropolis) {
            relCamDX = (ltm.capitalCamX || 0) - prevInst.cx;
            relCamDY = (ltm.capitalCamY || 0) - prevInst.cy;
            relBlips = (ltm.squadBlips || []).map(b => ({
                blipId: b.blipId,
                dx: (ltm.capitalCamX || 0) + b.gx - prevInst.cx,
                dy: (ltm.capitalCamY || 0) + b.gy - prevInst.cy
            }));
        }

        const nextInst = this.getOrBuildCapitalInstance(pop);
        if (ltm?.active && ltm?.isCapitalMetropolis && prevStageId !== nextInst.stageId) {
            const newCamX = Math.max(0, Math.min(nextInst.size - 40, nextInst.cx + relCamDX));
            const newCamY = Math.max(0, Math.min(nextInst.size - 40, nextInst.cy + relCamDY));
            const slice = sliceCapitalViewport20x20(nextInst, newCamX, newCamY, 40, 40);
            ltm.grid = slice.grid;
            ltm.capitalStageId = nextInst.stageId;
            ltm.capitalPhase = nextInst.phaseNumber;
            ltm.capitalSize = nextInst.size;
            ltm.capitalPopulation = pop;
            ltm.capitalCx = nextInst.cx;
            ltm.capitalCy = nextInst.cy;
            ltm.capitalCamX = slice.camX;
            ltm.capitalCamY = slice.camY;
            ltm.capitalWaypoints = nextInst.waypoints;
            relBlips.forEach(rb => {
                const b = ltm.squadBlips.find(sb => sb.blipId === rb.blipId);
                if (b) {
                    b.gx = Math.max(0, Math.min(39, (nextInst.cx + rb.dx) - slice.camX));
                    b.gy = Math.max(0, Math.min(39, (nextInst.cy + rb.dy) - slice.camY));
                }
            });
            this.recomputeLocalFogOfWar();
            ltm.tacticalLogs.unshift(`🏛️📈 [THE CAPITAL EXPANDED -> ${nextInst.stageId}] Population reached ${pop.toLocaleString()}! City footprint expanded outward to ${nextInst.size}×${nextInst.size} tiles while preserving your relative coordinates.`);
        } else if (ltm?.active && ltm?.isCapitalMetropolis) {
            ltm.capitalPopulation = pop;
        }
        return {
            success: true,
            population: pop,
            stageId: nextInst.stageId,
            phaseNumber: nextInst.phaseNumber,
            size: nextInst.size,
            cx: nextInst.cx,
            cy: nextInst.cy,
            message: `🏛️ [CAPITAL MILESTONE] The Capital at ${nextInst.stageId} (${nextInst.size}×${nextInst.size} | Pop: ${pop.toLocaleString()}).`
        };
    },

    jumpToCapitalWaypoint(waypointId = 'INNER_CITADEL_MONOLITH') {
        if (!this.localTacticalMap?.active || !this.localTacticalMap?.isCapitalMetropolis) {
            this.partyX = 2000;
            this.partyY = 2000;
            this.partyNodeId = 0;
            this.openLocalTacticalMap({ worldX: 2000, worldY: 2000 });
        }
        const ltm = this.localTacticalMap;
        const capInst = this.getOrBuildCapitalInstance();
        const wp = capInst.waypoints?.[waypointId] || capInst.waypoints?.INNER_CITADEL_MONOLITH;
        if (!wp) return { success: false, message: 'Capital waypoint not found.' };

        const camX = Math.max(0, Math.min(capInst.size - 40, wp.gx - 20));
        const camY = Math.max(0, Math.min(capInst.size - 40, wp.gy - 20));
        const slice = sliceCapitalViewport20x20(capInst, camX, camY, 40, 40);
        ltm.grid = slice.grid;
        ltm.capitalCamX = slice.camX;
        ltm.capitalCamY = slice.camY;
        ltm.exploredLocalCells = new Set();
        if (capInst.isDestroyed) {
            ltm.isCapitalDestroyed = true;
            ltm.monolithStatus = capInst.monolithStatus || 'SHATTERED_BARRIER_FAILURE';
            ltm.capitalState = { ...this.capitalState };
            ltm.capitalDestructionStats = capInst.destructionStats;
            ltm.enemyUnits = buildCapitalHostilePacks(capInst, slice.camX, slice.camY);
        }

        const leadX = Math.max(0, Math.min(39, wp.gx - slice.camX));
        const leadY = Math.max(0, Math.min(39, wp.gy - slice.camY));
        (ltm.squadBlips || []).forEach((b, idx) => {
            const ox = idx === 0 ? 0 : (idx % 2 === 1 ? 1 : -1);
            const oy = idx === 0 ? 0 : (idx > 2 ? 1 : 0);
            const tx = Math.max(0, Math.min(39, leadX + ox));
            const ty = Math.max(0, Math.min(39, leadY + oy));
            b.gx = !ltm.grid?.[ty]?.[tx]?.solid ? tx : leadX;
            b.gy = !ltm.grid?.[ty]?.[tx]?.solid ? ty : leadY;
        });
        this.recomputeLocalFogOfWar();
        const msg = `🏛️🧭 [CAPITAL QUARTER JUMP -> ${wp.label}] Positioned squad at (${wp.gx}, ${wp.gy}) inside ${capInst.stageId} (${capInst.size}×${capInst.size}).`;
        ltm.tacticalLogs.unshift(msg);
        if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        return { success: true, waypoint: wp, camX: slice.camX, camY: slice.camY, message: msg };
    },

    verifyCapitalBlueprint(population = null) {
        const capInst = this.getOrBuildCapitalInstance(population);
        return verifyCapitalConnectivityGuarantees(capInst);
    },

    thornvalePopulation: 500,
    activeThornvaleInstance: null,
    anchorChainSeveredFromLink: null,
    thornvaleState: {
        barrierFailed: false,
        isDestroyed: false,
        stageLocked: null,
        stageIdLocked: null,
        sizeLocked: null,
        initialStageActors: 500,
        casualtyCount: 0,
        casualtyRatio: 0,
        survivingActors: 500,
        monolithStatus: 'INTACT_BEDROCK_TETHER',
        anchorChainSeveredFromLink: null,
        destructionSeed: null,
        hostilePacksSpawned: 0
    },

    getOrBuildThornvaleInstance(overridePop = null) {
        const lockedPop = this.thornvaleState?.isDestroyed && this.thornvaleState?.stageLocked
            ? this.thornvaleState.stageLocked
            : null;
        const targetPop = Math.max(0, Number(lockedPop ?? overridePop ?? this.thornvalePopulation ?? 500));
        const targetStage = resolveThornvaleStageByPopulation(targetPop);
        const worldSeed = Number(rootScope.EngineParams?.worldSeed || 1337);
        const shiftEpoch = Math.floor(((rootScope.EngineParams?.worldDay || 1) - 1) / 14);
        if (!this.activeThornvaleInstance || this.activeThornvaleInstance.stageId !== targetStage.stageId || this.activeThornvaleInstance.shiftEpoch !== shiftEpoch) {
            this.activeThornvaleInstance = buildThornvaleMapInstance(targetPop, worldSeed, shiftEpoch);
        }
        this.activeThornvaleInstance.population = targetPop;
        if (this.thornvaleState?.isDestroyed && !this.activeThornvaleInstance.isDestroyed) {
            applyThornvaleDestructionPass(this.activeThornvaleInstance, this.thornvaleState.destructionSeed || 777);
        }
        return this.activeThornvaleInstance;
    },

    setThornvalePopulation(newPop = 500) {
        const pop = Math.max(0, Math.round(Number(newPop) || 500));
        if (this.thornvaleState?.isDestroyed) {
            const lockedInst = this.getOrBuildThornvaleInstance();
            return {
                success: false,
                lockedByBarrierFailure: true,
                population: lockedInst.population,
                stageId: lockedInst.stageId,
                phaseNumber: lockedInst.phaseNumber,
                size: lockedInst.size,
                message: `💀 [THORNVALE TIER LOCKED AT ${lockedInst.stageId} (${lockedInst.size}×${lockedInst.size})] Barrier Failure locked structural ruins; settlement cannot shrink or rebuild.`
            };
        }
        const prevInst = this.activeThornvaleInstance;
        const prevStageId = prevInst?.stageId || null;
        this.thornvalePopulation = pop;

        let relCamDX = 0;
        let relCamDY = 0;
        let relBlips = [];
        const ltm = this.localTacticalMap;
        if (prevInst && ltm?.active && ltm?.isThornvaleVillage) {
            relCamDX = (ltm.capitalCamX || 0) - prevInst.cx;
            relCamDY = (ltm.capitalCamY || 0) - prevInst.cy;
            relBlips = (ltm.squadBlips || []).map(b => ({
                blipId: b.blipId,
                dx: (ltm.capitalCamX || 0) + b.gx - prevInst.cx,
                dy: (ltm.capitalCamY || 0) + b.gy - prevInst.cy
            }));
        }

        const nextInst = this.getOrBuildThornvaleInstance(pop);
        if (ltm?.active && ltm?.isThornvaleVillage && prevStageId !== nextInst.stageId) {
            const newCamX = Math.max(0, Math.min(nextInst.size - 40, nextInst.cx + relCamDX));
            const newCamY = Math.max(0, Math.min(nextInst.size - 40, nextInst.cy + relCamDY));
            const slice = sliceThornvaleViewport20x20(nextInst, newCamX, newCamY, 40, 40);
            ltm.grid = slice.grid;
            ltm.capitalStageId = nextInst.stageId;
            ltm.capitalPhase = nextInst.phaseNumber;
            ltm.capitalSize = nextInst.size;
            ltm.capitalPopulation = pop;
            ltm.capitalCx = nextInst.cx;
            ltm.capitalCy = nextInst.cy;
            ltm.capitalCamX = slice.camX;
            ltm.capitalCamY = slice.camY;
            ltm.capitalWaypoints = nextInst.waypoints;
            relBlips.forEach(rb => {
                const b = ltm.squadBlips.find(sb => sb.blipId === rb.blipId);
                if (b) {
                    b.gx = Math.max(0, Math.min(39, (nextInst.cx + rb.dx) - slice.camX));
                    b.gy = Math.max(0, Math.min(39, (nextInst.cy + rb.dy) - slice.camY));
                }
            });
            this.recomputeLocalFogOfWar();
            ltm.tacticalLogs.unshift(`🌿📈 [THORNVALE LINK 1 EXPANDED -> ${nextInst.stageId}] Population reached ${pop.toLocaleString()}! Footprint expanded outward to ${nextInst.size}×${nextInst.size} tiles.`);
        } else if (ltm?.active && ltm?.isThornvaleVillage) {
            ltm.capitalPopulation = pop;
        }
        return {
            success: true,
            population: pop,
            stageId: nextInst.stageId,
            phaseNumber: nextInst.phaseNumber,
            size: nextInst.size,
            cx: nextInst.cx,
            cy: nextInst.cy,
            message: `🌿 [THORNVALE MILESTONE] Link 1 at ${nextInst.stageId} (${nextInst.size}×${nextInst.size} | Pop: ${pop.toLocaleString()}).`
        };
    },

    evaluateThornvaleBarrierFailure(params = {}) {
        const currentInst = this.getOrBuildThornvaleInstance(params.population ?? this.thornvalePopulation);
        const baselinePop = Math.max(
            500,
            Number(params.initialStageActors ?? this.thornvaleState?.initialStageActors ?? (currentInst.phaseNumber === 3 ? 1500 : (currentInst.phaseNumber === 2 ? 1000 : 500)))
        );
        const barrierFailed = Boolean(params.barrierFailed ?? this.thornvaleState?.barrierFailed);
        const casualtyCount = Math.max(0, Math.round(Number(params.casualtyCount ?? this.thornvaleState?.casualtyCount ?? 0)));
        const casualtyRatio = Number((casualtyCount / baselinePop).toFixed(4));
        const survivingActors = Math.max(0, baselinePop - casualtyCount);
        const meetsThreshold = barrierFailed && (casualtyRatio >= 0.65 || survivingActors <= Math.floor(baselinePop * 0.35));

        if (!meetsThreshold) {
            this.thornvaleState = {
                ...(this.thornvaleState || {}),
                barrierFailed,
                initialStageActors: baselinePop,
                casualtyCount,
                casualtyRatio,
                survivingActors
            };
            return { triggered: false, isDestroyed: Boolean(this.thornvaleState?.isDestroyed), thornvaleState: this.thornvaleState };
        }
        return this.triggerThornvaleBarrierFailure(casualtyRatio, params.destructionSeed || 777, baselinePop, casualtyCount);
    },

    triggerThornvaleBarrierFailure(casualtyRatio = 0.68, destructionSeed = 777, initialStageActorsOverride = null, casualtyCountOverride = null) {
        const preInst = this.getOrBuildThornvaleInstance(this.thornvalePopulation);
        const baselinePop = Number(initialStageActorsOverride ?? (preInst.phaseNumber === 3 ? 1500 : (preInst.phaseNumber === 2 ? 1000 : 500)));
        const ratio = Math.max(0.65, Math.min(1.0, Number(casualtyRatio) || 0.68));
        const casualties = casualtyCountOverride !== null ? Number(casualtyCountOverride) : Math.ceil(baselinePop * ratio);
        const survivors = Math.max(0, baselinePop - casualties);

        this.anchorChainSeveredFromLink = 1;
        this.thornvaleState = {
            barrierFailed: true,
            isDestroyed: true,
            stageLocked: baselinePop,
            stageIdLocked: preInst.stageId,
            sizeLocked: preInst.size,
            initialStageActors: baselinePop,
            casualtyCount: casualties,
            casualtyRatio: Number((casualties / baselinePop).toFixed(4)),
            survivingActors: survivors,
            monolithStatus: 'SHATTERED_BARRIER_FAILURE',
            anchorChainSeveredFromLink: 1,
            destructionSeed: Number(destructionSeed) || 777,
            hostilePacksSpawned: 0
        };

        applyThornvaleDestructionPass(preInst, this.thornvaleState.destructionSeed);

        CANONICAL_BEDROCK_SETTLEMENTS.forEach(s => {
            const sid = Number(s.id);
            if (sid === 10) {
                s.barrierFuel = 0;
                s.chainsIntegrity = 0;
                s.monolithStatus = 'SHATTERED_BARRIER_FAILURE';
            } else if (sid !== 0 && sid !== 7) {
                s.anchorChainSevered = true;
                s.chainRelaySeveredByLink = 1;
                s.chainsIntegrity = Math.min(Number(s.chainsIntegrity ?? 100), 40);
            }
        });

        const ltm = this.localTacticalMap;
        const hostilePacks = buildThornvaleHostilePacks(preInst, ltm?.capitalCamX || preInst.cx - 20, ltm?.capitalCamY || preInst.cy - 20);
        this.thornvaleState.hostilePacksSpawned = hostilePacks.length;

        if (ltm?.active && ltm?.isThornvaleVillage) {
            const slice = sliceThornvaleViewport20x20(preInst, ltm.capitalCamX || 0, ltm.capitalCamY || 0, 40, 40);
            ltm.grid = slice.grid;
            ltm.isVillageDestroyed = true;
            ltm.isCapitalDestroyed = true;
            ltm.monolithStatus = 'SHATTERED_BARRIER_FAILURE';
            ltm.thornvaleState = { ...this.thornvaleState };
            ltm.capitalState = { ...this.thornvaleState };
            ltm.capitalDestructionStats = preInst.destructionStats;
            ltm.enemyUnits = hostilePacks;
            ltm.tacticalLogs.unshift(`💀⛓️ [THORNVALE LINK 1 BARRIER FAILURE — ANCHOR CHAIN SEVERED (${preInst.stageId} LOCKED AT ${preInst.size}×${preInst.size})] ${casualties}/${baselinePop} casualties — downstream Links 2..18 fuel relay severed!`);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }

        return {
            success: true,
            triggered: true,
            isDestroyed: true,
            stageIdLocked: preInst.stageId,
            sizeLocked: preInst.size,
            anchorChainSeveredFromLink: 1,
            monolithStatus: 'SHATTERED_BARRIER_FAILURE',
            thornvaleState: { ...this.thornvaleState },
            destructionStats: preInst.destructionStats,
            hostilePacksCount: hostilePacks.length,
            message: `💀⛓️ [LINK 1 THORNVALE BARRIER FAILURE] Anchor-Stone Monolith shattered & 50-Ton Anchor Chain severed from Link 1 (${preInst.stageId}, ${preInst.size}×${preInst.size}). Downstream Links 2..18 cut off!`
        };
    },

    jumpToThornvaleWaypoint(waypointId = 'ANCHOR_MONOLITH_PLAZA') {
        if (!this.localTacticalMap?.active || !this.localTacticalMap?.isThornvaleVillage) {
            this.partyX = 2280;
            this.partyY = 1460;
            this.partyNodeId = 10;
            this.openLocalTacticalMap({ worldX: 2280, worldY: 1460 });
        }
        const ltm = this.localTacticalMap;
        const tvInst = this.getOrBuildThornvaleInstance();
        const wp = tvInst.waypoints?.[waypointId] || tvInst.waypoints?.ANCHOR_MONOLITH_PLAZA;
        if (!wp) return { success: false, message: 'Thornvale waypoint not found.' };

        const camX = Math.max(0, Math.min(tvInst.size - 40, wp.gx - 20));
        const camY = Math.max(0, Math.min(tvInst.size - 40, wp.gy - 20));
        const slice = sliceThornvaleViewport20x20(tvInst, camX, camY, 40, 40);
        ltm.grid = slice.grid;
        ltm.capitalCamX = slice.camX;
        ltm.capitalCamY = slice.camY;
        ltm.exploredLocalCells = new Set();
        if (tvInst.isDestroyed) {
            ltm.isVillageDestroyed = true;
            ltm.isCapitalDestroyed = true;
            ltm.monolithStatus = tvInst.monolithStatus || 'SHATTERED_BARRIER_FAILURE';
            ltm.thornvaleState = { ...this.thornvaleState };
            ltm.capitalState = { ...this.thornvaleState };
            ltm.capitalDestructionStats = tvInst.destructionStats;
            ltm.enemyUnits = buildThornvaleHostilePacks(tvInst, slice.camX, slice.camY);
        }

        const leadX = Math.max(0, Math.min(39, wp.gx - slice.camX));
        const leadY = Math.max(0, Math.min(39, wp.gy - slice.camY));
        (ltm.squadBlips || []).forEach((b, idx) => {
            const ox = idx === 0 ? 0 : (idx % 2 === 1 ? 1 : -1);
            const oy = idx === 0 ? 0 : (idx > 2 ? 1 : 0);
            const tx = Math.max(0, Math.min(39, leadX + ox));
            const ty = Math.max(0, Math.min(39, leadY + oy));
            b.gx = !ltm.grid?.[ty]?.[tx]?.solid ? tx : leadX;
            b.gy = !ltm.grid?.[ty]?.[tx]?.solid ? ty : leadY;
        });
        this.recomputeLocalFogOfWar();
        const msg = `🌿🧭 [THORNVALE QUARTER JUMP -> ${wp.label}] Positioned squad at (${wp.gx}, ${wp.gy}) inside ${tvInst.stageId} (${tvInst.size}×${tvInst.size}).`;
        ltm.tacticalLogs.unshift(msg);
        if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        return { success: true, waypoint: wp, camX: slice.camX, camY: slice.camY, message: msg };
    },

    verifyThornvaleBlueprint(population = null) {
        const tvInst = this.getOrBuildThornvaleInstance(population);
        return verifyThornvaleConnectivityGuarantees(tvInst);
    },

    ironRetortPopulation: 500,
    activeIronRetortInstance: null,
    reagentSupplySevered: false,
    ironRetortState: {
        barrierFailed: false,
        isDestroyed: false,
        stageLocked: null,
        stageIdLocked: null,
        sizeLocked: null,
        initialStageActors: 500,
        casualtyCount: 0,
        casualtyRatio: 0,
        survivingActors: 500,
        monolithStatus: 'INTACT_BEDROCK_TETHER',
        anchorChainSeveredFromLink: null,
        reagentSupplySevered: false,
        destructionSeed: null,
        hostilePacksSpawned: 0
    },

    getOrBuildIronRetortInstance(overridePop = null) {
        const lockedPop = this.ironRetortState?.isDestroyed && this.ironRetortState?.stageLocked
            ? this.ironRetortState.stageLocked
            : null;
        const targetPop = Math.max(0, Number(lockedPop ?? overridePop ?? this.ironRetortPopulation ?? 500));
        const targetStage = resolveIronRetortStageByPopulation(targetPop);
        const worldSeed = Number(rootScope.EngineParams?.worldSeed || 1337);
        const shiftEpoch = Math.floor(((rootScope.EngineParams?.worldDay || 1) - 1) / 14);
        if (!this.activeIronRetortInstance || this.activeIronRetortInstance.stageId !== targetStage.stageId || this.activeIronRetortInstance.shiftEpoch !== shiftEpoch) {
            this.activeIronRetortInstance = buildIronRetortMapInstance(targetPop, worldSeed, shiftEpoch);
        }
        this.activeIronRetortInstance.population = targetPop;
        if (this.ironRetortState?.isDestroyed && !this.activeIronRetortInstance.isDestroyed) {
            applyIronRetortDestructionPass(this.activeIronRetortInstance, this.ironRetortState.destructionSeed || 888);
        }
        return this.activeIronRetortInstance;
    },

    setIronRetortPopulation(newPop = 500) {
        const pop = Math.max(0, Math.round(Number(newPop) || 500));
        if (this.ironRetortState?.isDestroyed) {
            const lockedInst = this.getOrBuildIronRetortInstance();
            return {
                success: false,
                lockedByBarrierFailure: true,
                population: lockedInst.population,
                stageId: lockedInst.stageId,
                phaseNumber: lockedInst.phaseNumber,
                size: lockedInst.size,
                message: `💀 [IRON RETORT TIER LOCKED AT ${lockedInst.stageId} (${lockedInst.size}×${lockedInst.size})] Barrier Failure locked structural ruins; settlement cannot shrink or rebuild.`
            };
        }
        const prevInst = this.activeIronRetortInstance;
        const prevStageId = prevInst?.stageId || null;
        this.ironRetortPopulation = pop;

        let relCamDX = 0;
        let relCamDY = 0;
        let relBlips = [];
        const ltm = this.localTacticalMap;
        if (prevInst && ltm?.active && ltm?.isIronRetortVillage) {
            relCamDX = (ltm.capitalCamX || 0) - prevInst.cx;
            relCamDY = (ltm.capitalCamY || 0) - prevInst.cy;
            relBlips = (ltm.squadBlips || []).map(b => ({
                blipId: b.blipId,
                dx: (ltm.capitalCamX || 0) + b.gx - prevInst.cx,
                dy: (ltm.capitalCamY || 0) + b.gy - prevInst.cy
            }));
        }

        const nextInst = this.getOrBuildIronRetortInstance(pop);
        if (ltm?.active && ltm?.isIronRetortVillage && prevStageId !== nextInst.stageId) {
            const newCamX = Math.max(0, Math.min(nextInst.size - 40, nextInst.cx + relCamDX));
            const newCamY = Math.max(0, Math.min(nextInst.size - 40, nextInst.cy + relCamDY));
            const slice = sliceIronRetortViewport20x20(nextInst, newCamX, newCamY, 40, 40);
            ltm.grid = slice.grid;
            ltm.capitalStageId = nextInst.stageId;
            ltm.capitalPhase = nextInst.phaseNumber;
            ltm.capitalSize = nextInst.size;
            ltm.capitalPopulation = pop;
            ltm.capitalCx = nextInst.cx;
            ltm.capitalCy = nextInst.cy;
            ltm.capitalCamX = slice.camX;
            ltm.capitalCamY = slice.camY;
            ltm.capitalWaypoints = nextInst.waypoints;
            relBlips.forEach(rb => {
                const b = ltm.squadBlips.find(sb => sb.blipId === rb.blipId);
                if (b) {
                    b.gx = Math.max(0, Math.min(39, (nextInst.cx + rb.dx) - slice.camX));
                    b.gy = Math.max(0, Math.min(39, (nextInst.cy + rb.dy) - slice.camY));
                }
            });
            this.recomputeLocalFogOfWar();
            ltm.tacticalLogs.unshift(`⚗️📈 [THE IRON RETORT LINK 2 EXPANDED -> ${nextInst.stageId}] Population reached ${pop.toLocaleString()}! Footprint expanded outward to ${nextInst.size}×${nextInst.size} tiles.`);
        } else if (ltm?.active && ltm?.isIronRetortVillage) {
            ltm.capitalPopulation = pop;
        }
        return {
            success: true,
            population: pop,
            stageId: nextInst.stageId,
            phaseNumber: nextInst.phaseNumber,
            size: nextInst.size,
            cx: nextInst.cx,
            cy: nextInst.cy,
            message: `⚗️ [IRON RETORT MILESTONE] Link 2 at ${nextInst.stageId} (${nextInst.size}×${nextInst.size} | Pop: ${pop.toLocaleString()}).`
        };
    },

    evaluateIronRetortBarrierFailure(params = {}) {
        const currentInst = this.getOrBuildIronRetortInstance(params.population ?? this.ironRetortPopulation);
        const baselinePop = Math.max(
            500,
            Number(params.initialStageActors ?? this.ironRetortState?.initialStageActors ?? (currentInst.phaseNumber === 3 ? 1500 : (currentInst.phaseNumber === 2 ? 1000 : 500)))
        );
        const barrierFailed = Boolean(params.barrierFailed ?? this.ironRetortState?.barrierFailed);
        const casualtyCount = Math.max(0, Math.round(Number(params.casualtyCount ?? this.ironRetortState?.casualtyCount ?? 0)));
        const casualtyRatio = Number((casualtyCount / baselinePop).toFixed(4));
        const survivingActors = Math.max(0, baselinePop - casualtyCount);
        const meetsThreshold = barrierFailed && (casualtyRatio >= 0.65 || survivingActors <= Math.floor(baselinePop * 0.35));

        if (!meetsThreshold) {
            this.ironRetortState = {
                ...(this.ironRetortState || {}),
                barrierFailed,
                initialStageActors: baselinePop,
                casualtyCount,
                casualtyRatio,
                survivingActors
            };
            return { triggered: false, isDestroyed: Boolean(this.ironRetortState?.isDestroyed), ironRetortState: this.ironRetortState };
        }
        return this.triggerIronRetortBarrierFailure(casualtyRatio, params.destructionSeed || 888, baselinePop, casualtyCount);
    },

    triggerIronRetortBarrierFailure(casualtyRatio = 0.68, destructionSeed = 888, initialStageActorsOverride = null, casualtyCountOverride = null) {
        const preInst = this.getOrBuildIronRetortInstance(this.ironRetortPopulation);
        const baselinePop = Number(initialStageActorsOverride ?? (preInst.phaseNumber === 3 ? 1500 : (preInst.phaseNumber === 2 ? 1000 : 500)));
        const ratio = Math.max(0.65, Math.min(1.0, Number(casualtyRatio) || 0.68));
        const casualties = casualtyCountOverride !== null ? Number(casualtyCountOverride) : Math.ceil(baselinePop * ratio);
        const survivors = Math.max(0, baselinePop - casualties);

        this.anchorChainSeveredFromLink = Math.min(Number(this.anchorChainSeveredFromLink || 99), 2);
        this.reagentSupplySevered = true;
        this.ironRetortState = {
            barrierFailed: true,
            isDestroyed: true,
            stageLocked: baselinePop,
            stageIdLocked: preInst.stageId,
            sizeLocked: preInst.size,
            initialStageActors: baselinePop,
            casualtyCount: casualties,
            casualtyRatio: Number((casualties / baselinePop).toFixed(4)),
            survivingActors: survivors,
            monolithStatus: 'SHATTERED_BARRIER_FAILURE',
            anchorChainSeveredFromLink: 2,
            reagentSupplySevered: true,
            destructionSeed: Number(destructionSeed) || 888,
            hostilePacksSpawned: 0
        };

        applyIronRetortDestructionPass(preInst, this.ironRetortState.destructionSeed);

        CANONICAL_BEDROCK_SETTLEMENTS.forEach(s => {
            const sid = Number(s.id);
            if (sid === 14) {
                s.barrierFuel = 0;
                s.chainsIntegrity = 0;
                s.monolithStatus = 'SHATTERED_BARRIER_FAILURE';
                s.reagentSupplySevered = true;
            } else if (sid === 0) {
                s.reagentSupplySeveredByLink = 2;
            } else if (sid !== 7 && sid !== 10) {
                s.anchorChainSevered = true;
                s.chainRelaySeveredByLink = Math.min(Number(s.chainRelaySeveredByLink || 99), 2);
                s.chainsIntegrity = Math.min(Number(s.chainsIntegrity ?? 100), 40);
            }
        });

        const ltm = this.localTacticalMap;
        const hostilePacks = buildIronRetortHostilePacks(preInst, ltm?.capitalCamX || preInst.cx - 20, ltm?.capitalCamY || preInst.cy - 20);
        this.ironRetortState.hostilePacksSpawned = hostilePacks.length;

        if (ltm?.active && ltm?.isIronRetortVillage) {
            const slice = sliceIronRetortViewport20x20(preInst, ltm.capitalCamX || 0, ltm.capitalCamY || 0, 40, 40);
            ltm.grid = slice.grid;
            ltm.isVillageDestroyed = true;
            ltm.isCapitalDestroyed = true;
            ltm.monolithStatus = 'SHATTERED_BARRIER_FAILURE';
            ltm.ironRetortState = { ...this.ironRetortState };
            ltm.capitalState = { ...this.ironRetortState };
            ltm.capitalDestructionStats = preInst.destructionStats;
            ltm.enemyUnits = hostilePacks;
            ltm.tacticalLogs.unshift(`💀⚗️ [IRON RETORT LINK 2 BARRIER FAILURE — ANCHOR CHAIN & REAGENT SUPPLY SEVERED (${preInst.stageId} LOCKED AT ${preInst.size}×${preInst.size})] ${casualties}/${baselinePop} casualties — Links 3..18 & Capital precursor reagents cut off!`);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }

        return {
            success: true,
            triggered: true,
            isDestroyed: true,
            stageIdLocked: preInst.stageId,
            sizeLocked: preInst.size,
            anchorChainSeveredFromLink: 2,
            reagentSupplySevered: true,
            monolithStatus: 'SHATTERED_BARRIER_FAILURE',
            ironRetortState: { ...this.ironRetortState },
            destructionStats: preInst.destructionStats,
            hostilePacksCount: hostilePacks.length,
            message: `💀⚗️ [LINK 2 IRON RETORT BARRIER FAILURE] Copper alembics ruptured & Anchor Chain severed at Link 2 (${preInst.stageId}, ${preInst.size}×${preInst.size}). Links 3..18 & Capital reagent shipments halted!`
        };
    },

    jumpToIronRetortWaypoint(waypointId = 'ANCHOR_MONOLITH_PLAZA') {
        if (!this.localTacticalMap?.active || !this.localTacticalMap?.isIronRetortVillage) {
            this.partyX = 1980;
            this.partyY = 880;
            this.partyNodeId = 14;
            this.openLocalTacticalMap({ worldX: 1980, worldY: 880 });
        }
        const ltm = this.localTacticalMap;
        const irInst = this.getOrBuildIronRetortInstance();
        const wp = irInst.waypoints?.[waypointId] || irInst.waypoints?.ANCHOR_MONOLITH_PLAZA;
        if (!wp) return { success: false, message: 'Iron Retort waypoint not found.' };

        const camX = Math.max(0, Math.min(irInst.size - 40, wp.gx - 20));
        const camY = Math.max(0, Math.min(irInst.size - 40, wp.gy - 20));
        const slice = sliceIronRetortViewport20x20(irInst, camX, camY, 40, 40);
        ltm.grid = slice.grid;
        ltm.capitalCamX = slice.camX;
        ltm.capitalCamY = slice.camY;
        ltm.exploredLocalCells = new Set();
        if (irInst.isDestroyed) {
            ltm.isVillageDestroyed = true;
            ltm.isCapitalDestroyed = true;
            ltm.monolithStatus = irInst.monolithStatus || 'SHATTERED_BARRIER_FAILURE';
            ltm.ironRetortState = { ...this.ironRetortState };
            ltm.capitalState = { ...this.ironRetortState };
            ltm.capitalDestructionStats = irInst.destructionStats;
            ltm.enemyUnits = buildIronRetortHostilePacks(irInst, slice.camX, slice.camY);
        }

        const leadX = Math.max(0, Math.min(39, wp.gx - slice.camX));
        const leadY = Math.max(0, Math.min(39, wp.gy - slice.camY));
        (ltm.squadBlips || []).forEach((b, idx) => {
            const ox = idx === 0 ? 0 : (idx % 2 === 1 ? 1 : -1);
            const oy = idx === 0 ? 0 : (idx > 2 ? 1 : 0);
            const tx = Math.max(0, Math.min(39, leadX + ox));
            const ty = Math.max(0, Math.min(39, leadY + oy));
            b.gx = !ltm.grid?.[ty]?.[tx]?.solid ? tx : leadX;
            b.gy = !ltm.grid?.[ty]?.[tx]?.solid ? ty : leadY;
        });
        this.recomputeLocalFogOfWar();
        const msg = `⚗️🧭 [IRON RETORT QUARTER JUMP -> ${wp.label}] Positioned squad at (${wp.gx}, ${wp.gy}) inside ${irInst.stageId} (${irInst.size}×${irInst.size}).`;
        ltm.tacticalLogs.unshift(msg);
        if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        return { success: true, waypoint: wp, camX: slice.camX, camY: slice.camY, message: msg };
    },

    verifyIronRetortBlueprint(population = null) {
        const irInst = this.getOrBuildIronRetortInstance(population);
        return verifyIronRetortConnectivityGuarantees(irInst);
    },

    miresEdgePopulation: 500,
    activeMiresEdgeInstance: null,
    foodSupplySevered: false,
    miresEdgeState: {
        barrierFailed: false,
        isDestroyed: false,
        stageLocked: null,
        stageIdLocked: null,
        sizeLocked: null,
        initialStageActors: 500,
        casualtyCount: 0,
        casualtyRatio: 0,
        survivingActors: 500,
        monolithStatus: 'INTACT_BEDROCK_TETHER',
        anchorChainSeveredFromLink: null,
        foodSupplySevered: false,
        destructionSeed: null,
        hostilePacksSpawned: 0
    },

    getOrBuildMiresEdgeInstance(overridePop = null) {
        const lockedPop = this.miresEdgeState?.isDestroyed && this.miresEdgeState?.stageLocked
            ? this.miresEdgeState.stageLocked
            : null;
        const targetPop = Math.max(0, Number(lockedPop ?? overridePop ?? this.miresEdgePopulation ?? 500));
        const targetStage = resolveMiresEdgeStageByPopulation(targetPop);
        const worldSeed = Number(rootScope.EngineParams?.worldSeed || 1337);
        const shiftEpoch = Math.floor(((rootScope.EngineParams?.worldDay || 1) - 1) / 14);
        if (!this.activeMiresEdgeInstance || this.activeMiresEdgeInstance.stageId !== targetStage.stageId || this.activeMiresEdgeInstance.shiftEpoch !== shiftEpoch) {
            this.activeMiresEdgeInstance = buildMiresEdgeMapInstance(targetPop, worldSeed, shiftEpoch);
        }
        this.activeMiresEdgeInstance.population = targetPop;
        if (this.miresEdgeState?.isDestroyed && !this.activeMiresEdgeInstance.isDestroyed) {
            applyMiresEdgeDestructionPass(this.activeMiresEdgeInstance, this.miresEdgeState.destructionSeed || 999);
        }
        return this.activeMiresEdgeInstance;
    },

    setMiresEdgePopulation(newPop = 500) {
        const pop = Math.max(0, Math.round(Number(newPop) || 500));
        if (this.miresEdgeState?.isDestroyed) {
            const lockedInst = this.getOrBuildMiresEdgeInstance();
            return {
                success: false,
                lockedByBarrierFailure: true,
                population: lockedInst.population,
                stageId: lockedInst.stageId,
                phaseNumber: lockedInst.phaseNumber,
                size: lockedInst.size,
                message: `💀 [MIRE'S EDGE TIER LOCKED AT ${lockedInst.stageId} (${lockedInst.size}×${lockedInst.size})] Barrier Failure locked structural ruins; settlement cannot shrink or rebuild.`
            };
        }
        const prevInst = this.activeMiresEdgeInstance;
        const prevStageId = prevInst?.stageId || null;
        this.miresEdgePopulation = pop;

        let relCamDX = 0;
        let relCamDY = 0;
        let relBlips = [];
        const ltm = this.localTacticalMap;
        if (prevInst && ltm?.active && ltm?.isMiresEdgeVillage) {
            relCamDX = (ltm.capitalCamX || 0) - prevInst.cx;
            relCamDY = (ltm.capitalCamY || 0) - prevInst.cy;
            relBlips = (ltm.squadBlips || []).map(b => ({
                blipId: b.blipId,
                dx: (ltm.capitalCamX || 0) + b.gx - prevInst.cx,
                dy: (ltm.capitalCamY || 0) + b.gy - prevInst.cy
            }));
        }

        const nextInst = this.getOrBuildMiresEdgeInstance(pop);
        if (ltm?.active && ltm?.isMiresEdgeVillage && prevStageId !== nextInst.stageId) {
            const newCamX = Math.max(0, Math.min(nextInst.size - 40, nextInst.cx + relCamDX));
            const newCamY = Math.max(0, Math.min(nextInst.size - 40, nextInst.cy + relCamDY));
            const slice = sliceMiresEdgeViewport20x20(nextInst, newCamX, newCamY, 40, 40);
            ltm.grid = slice.grid;
            ltm.capitalStageId = nextInst.stageId;
            ltm.capitalPhase = nextInst.phaseNumber;
            ltm.capitalSize = nextInst.size;
            ltm.capitalPopulation = pop;
            ltm.capitalCx = nextInst.cx;
            ltm.capitalCy = nextInst.cy;
            ltm.capitalCamX = slice.camX;
            ltm.capitalCamY = slice.camY;
            ltm.capitalWaypoints = nextInst.waypoints;
            relBlips.forEach(rb => {
                const b = ltm.squadBlips.find(sb => sb.blipId === rb.blipId);
                if (b) {
                    b.gx = Math.max(0, Math.min(39, (nextInst.cx + rb.dx) - slice.camX));
                    b.gy = Math.max(0, Math.min(39, (nextInst.cy + rb.dy) - slice.camY));
                }
            });
            this.recomputeLocalFogOfWar();
            ltm.tacticalLogs.unshift(`🍄📈 [MIRE'S EDGE LINK 3 EXPANDED -> ${nextInst.stageId}] Population reached ${pop.toLocaleString()}! Footprint expanded outward to ${nextInst.size}×${nextInst.size} tiles.`);
        } else if (ltm?.active && ltm?.isMiresEdgeVillage) {
            ltm.capitalPopulation = pop;
        }
        return {
            success: true,
            population: pop,
            stageId: nextInst.stageId,
            phaseNumber: nextInst.phaseNumber,
            size: nextInst.size,
            cx: nextInst.cx,
            cy: nextInst.cy,
            message: `🍄 [MIRE'S EDGE MILESTONE] Link 3 at ${nextInst.stageId} (${nextInst.size}×${nextInst.size} | Pop: ${pop.toLocaleString()}).`
        };
    },

    evaluateMiresEdgeBarrierFailure(params = {}) {
        const currentInst = this.getOrBuildMiresEdgeInstance(params.population ?? this.miresEdgePopulation);
        const baselinePop = Math.max(
            500,
            Number(params.initialStageActors ?? this.miresEdgeState?.initialStageActors ?? (currentInst.phaseNumber === 3 ? 1500 : (currentInst.phaseNumber === 2 ? 1000 : 500)))
        );
        const barrierFailed = Boolean(params.barrierFailed ?? this.miresEdgeState?.barrierFailed);
        const casualtyCount = Math.max(0, Math.round(Number(params.casualtyCount ?? this.miresEdgeState?.casualtyCount ?? 0)));
        const casualtyRatio = Number((casualtyCount / baselinePop).toFixed(4));
        const survivingActors = Math.max(0, baselinePop - casualtyCount);
        const meetsThreshold = barrierFailed && (casualtyRatio >= 0.65 || survivingActors <= Math.floor(baselinePop * 0.35));

        if (!meetsThreshold) {
            this.miresEdgeState = {
                ...(this.miresEdgeState || {}),
                barrierFailed,
                initialStageActors: baselinePop,
                casualtyCount,
                casualtyRatio,
                survivingActors
            };
            return { triggered: false, isDestroyed: Boolean(this.miresEdgeState?.isDestroyed), miresEdgeState: this.miresEdgeState };
        }
        return this.triggerMiresEdgeBarrierFailure(casualtyRatio, params.destructionSeed || 999, baselinePop, casualtyCount);
    },

    triggerMiresEdgeBarrierFailure(casualtyRatio = 0.68, destructionSeed = 999, initialStageActorsOverride = null, casualtyCountOverride = null) {
        const preInst = this.getOrBuildMiresEdgeInstance(this.miresEdgePopulation);
        const baselinePop = Number(initialStageActorsOverride ?? (preInst.phaseNumber === 3 ? 1500 : (preInst.phaseNumber === 2 ? 1000 : 500)));
        const ratio = Math.max(0.65, Math.min(1.0, Number(casualtyRatio) || 0.68));
        const casualties = casualtyCountOverride !== null ? Number(casualtyCountOverride) : Math.ceil(baselinePop * ratio);
        const survivors = Math.max(0, baselinePop - casualties);

        this.anchorChainSeveredFromLink = Math.min(Number(this.anchorChainSeveredFromLink || 99), 3);
        this.foodSupplySevered = true;
        this.miresEdgeState = {
            barrierFailed: true,
            isDestroyed: true,
            stageLocked: baselinePop,
            stageIdLocked: preInst.stageId,
            sizeLocked: preInst.size,
            initialStageActors: baselinePop,
            casualtyCount: casualties,
            casualtyRatio: Number((casualties / baselinePop).toFixed(4)),
            survivingActors: survivors,
            monolithStatus: 'SHATTERED_BARRIER_FAILURE',
            anchorChainSeveredFromLink: 3,
            foodSupplySevered: true,
            destructionSeed: Number(destructionSeed) || 999,
            hostilePacksSpawned: 0
        };

        applyMiresEdgeDestructionPass(preInst, this.miresEdgeState.destructionSeed);

        CANONICAL_BEDROCK_SETTLEMENTS.forEach(s => {
            const sid = Number(s.id);
            if (sid === 3) {
                s.barrierFuel = 0;
                s.chainsIntegrity = 0;
                s.monolithStatus = 'SHATTERED_BARRIER_FAILURE';
                s.foodSupplySevered = true;
            } else if (sid === 0) {
                s.foodSupplySeveredByLink = 3;
            } else if (sid !== 7 && sid !== 10 && sid !== 14) {
                s.anchorChainSevered = true;
                s.chainRelaySeveredByLink = Math.min(Number(s.chainRelaySeveredByLink || 99), 3);
                s.chainsIntegrity = Math.min(Number(s.chainsIntegrity ?? 100), 40);
            }
        });

        const ltm = this.localTacticalMap;
        const hostilePacks = buildMiresEdgeHostilePacks(preInst, ltm?.capitalCamX || preInst.cx - 20, ltm?.capitalCamY || preInst.cy - 20);
        this.miresEdgeState.hostilePacksSpawned = hostilePacks.length;

        if (ltm?.active && ltm?.isMiresEdgeVillage) {
            const slice = sliceMiresEdgeViewport20x20(preInst, ltm.capitalCamX || 0, ltm.capitalCamY || 0, 40, 40);
            ltm.grid = slice.grid;
            ltm.isVillageDestroyed = true;
            ltm.isCapitalDestroyed = true;
            ltm.monolithStatus = 'SHATTERED_BARRIER_FAILURE';
            ltm.miresEdgeState = { ...this.miresEdgeState };
            ltm.capitalState = { ...this.miresEdgeState };
            ltm.capitalDestructionStats = preInst.destructionStats;
            ltm.enemyUnits = hostilePacks;
            ltm.tacticalLogs.unshift(`💀🍄 [MIRE'S EDGE LINK 3 BARRIER FAILURE — ANCHOR CHAIN & RATION SUPPLY SEVERED (${preInst.stageId} LOCKED AT ${preInst.size}×${preInst.size})] ${casualties}/${baselinePop} casualties — Links 4..18 & Capital food rations cut off!`);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }

        return {
            success: true,
            triggered: true,
            isDestroyed: true,
            stageIdLocked: preInst.stageId,
            sizeLocked: preInst.size,
            anchorChainSeveredFromLink: 3,
            foodSupplySevered: true,
            monolithStatus: 'SHATTERED_BARRIER_FAILURE',
            miresEdgeState: { ...this.miresEdgeState },
            destructionStats: preInst.destructionStats,
            hostilePacksCount: hostilePacks.length,
            message: `💀🍄 [LINK 3 MIRE'S EDGE BARRIER FAILURE] Greenhouses & silos blighted, Anchor Chain severed at Link 3 (${preInst.stageId}, ${preInst.size}×${preInst.size}). Links 4..18 & Capital ration shipments halted!`
        };
    },

    jumpToMiresEdgeWaypoint(waypointId = 'ANCHOR_MONOLITH_PLAZA') {
        if (!this.localTacticalMap?.active || !this.localTacticalMap?.isMiresEdgeVillage) {
            const settlements = CampaignManager.getBedrockTelemetry({ allowTwentyFirst: true }) || [];
            const mireIdx = settlements.findIndex(s => Number(s.id) === 3);
            const mireCoords = this.getSettlementCoords(settlements[mireIdx >= 0 ? mireIdx : 3], mireIdx >= 0 ? mireIdx : 3, settlements.length || 20);
            this.partyX = mireCoords.x;
            this.partyY = mireCoords.y;
            this.partyNodeId = 3;
            this.openLocalTacticalMap({ worldX: mireCoords.x, worldY: mireCoords.y });
        }
        const ltm = this.localTacticalMap;
        const meInst = this.getOrBuildMiresEdgeInstance();
        const wp = meInst.waypoints?.[waypointId] || meInst.waypoints?.ANCHOR_MONOLITH_PLAZA;
        if (!wp) return { success: false, message: "Mire's Edge waypoint not found." };

        const camX = Math.max(0, Math.min(meInst.size - 40, wp.gx - 20));
        const camY = Math.max(0, Math.min(meInst.size - 40, wp.gy - 20));
        const slice = sliceMiresEdgeViewport20x20(meInst, camX, camY, 40, 40);
        ltm.grid = slice.grid;
        ltm.capitalCamX = slice.camX;
        ltm.capitalCamY = slice.camY;
        ltm.exploredLocalCells = new Set();
        if (meInst.isDestroyed) {
            ltm.isVillageDestroyed = true;
            ltm.isCapitalDestroyed = true;
            ltm.monolithStatus = meInst.monolithStatus || 'SHATTERED_BARRIER_FAILURE';
            ltm.miresEdgeState = { ...this.miresEdgeState };
            ltm.capitalState = { ...this.miresEdgeState };
            ltm.capitalDestructionStats = meInst.destructionStats;
            ltm.enemyUnits = buildMiresEdgeHostilePacks(meInst, slice.camX, slice.camY);
        }

        const leadX = Math.max(0, Math.min(39, wp.gx - slice.camX));
        const leadY = Math.max(0, Math.min(39, wp.gy - slice.camY));
        (ltm.squadBlips || []).forEach((b, idx) => {
            const ox = idx === 0 ? 0 : (idx % 2 === 1 ? 1 : -1);
            const oy = idx === 0 ? 0 : (idx > 2 ? 1 : 0);
            const tx = Math.max(0, Math.min(39, leadX + ox));
            const ty = Math.max(0, Math.min(39, leadY + oy));
            b.gx = !ltm.grid?.[ty]?.[tx]?.solid ? tx : leadX;
            b.gy = !ltm.grid?.[ty]?.[tx]?.solid ? ty : leadY;
        });
        this.recomputeLocalFogOfWar();
        const msg = `🍄🧭 [MIRE'S EDGE QUARTER JUMP -> ${wp.label}] Positioned squad at (${wp.gx}, ${wp.gy}) inside ${meInst.stageId} (${meInst.size}×${meInst.size}).`;
        ltm.tacticalLogs.unshift(msg);
        if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        return { success: true, waypoint: wp, camX: slice.camX, camY: slice.camY, message: msg };
    },

    verifyMiresEdgeBlueprint(population = null) {
        const meInst = this.getOrBuildMiresEdgeInstance(population);
        return verifyMiresEdgeConnectivityGuarantees(meInst);
    },

    getSectorCoords(x = this.partyX, y = this.partyY) {
        const step = this.sectorCellSizePx || 100;
        const sx = Math.max(0, Math.min((this.sectorGridCols || 40) - 1, Math.floor((Number(x) || 2000) / step)));
        const sy = Math.max(0, Math.min((this.sectorGridRows || 40) - 1, Math.floor((Number(y) || 2000) / step)));
        return { sx, sy, code: `SEC-${String(sx).padStart(2, '0')}:${String(sy).padStart(2, '0')}` };
    },

    setCompassDestination(worldX, worldY, label = 'Target Sector', nodeId = null) {
        const tx = Math.max(80, Math.min(3920, Math.round(Number(worldX) || 2000)));
        const ty = Math.max(80, Math.min(3920, Math.round(Number(worldY) || 2000)));
        this.compassTargetX = tx;
        this.compassTargetY = ty;
        this.compassTargetLabel = label || `Sector (${tx}, ${ty})`;
        this.compassTargetNodeId = nodeId !== null && nodeId !== undefined ? Number(nodeId) : null;
        const bearing = this.getNavigationBearingToTarget();
        const msg = `🧭🗺️ [SECTOR ATLAS COMPASS LOCKED -> ${this.compassTargetLabel.toUpperCase()} (${bearing.targetSectorCode})] Current Sector: ${bearing.currentSectorCode} -> March [${bearing.cardinalDirection}] across ${bearing.sectorHopsRemaining} local sector screen(s) (~${bearing.milesRemaining} mi) inside the 20×20 Local Tactical View!`;
        this.overworldLogs.unshift(msg);
        if (this.overworldLogs.length > 25) this.overworldLogs.pop();
        if (this.localTacticalMap?.tacticalLogs) {
            this.localTacticalMap.tacticalLogs.unshift(msg);
            if (this.localTacticalMap.tacticalLogs.length > 20) this.localTacticalMap.tacticalLogs.pop();
        }
        return { success: true, bearing, message: msg };
    },

    getNavigationBearingToTarget() {
        const cur = this.getSectorCoords(this.partyX, this.partyY);
        const tgt = this.getSectorCoords(this.compassTargetX ?? 2000, this.compassTargetY ?? 2000);
        const dSX = tgt.sx - cur.sx;
        const dSY = tgt.sy - cur.sy;
        const sectorHopsRemaining = Math.abs(dSX) + Math.abs(dSY);
        const milesRemaining = this.computeMilesBetween(this.partyX, this.partyY, this.compassTargetX ?? 2000, this.compassTargetY ?? 2000);
        let ns = '';
        let ew = '';
        if (dSY < 0) ns = 'NORTH';
        else if (dSY > 0) ns = 'SOUTH';
        if (dSX > 0) ew = 'EAST';
        else if (dSX < 0) ew = 'WEST';
        const cardinalDirection = (ns && ew) ? `${ns}-${ew}` : (ns || ew || 'ARRIVED IN SECTOR');
        const primaryStep = Math.abs(dSY) >= Math.abs(dSX) && dSY !== 0
            ? (dSY < 0 ? 'NORTH (Top Edge)' : 'SOUTH (Bottom Edge)')
            : (dSX > 0 ? 'EAST (Right Edge)' : (dSX < 0 ? 'WEST (Left Edge)' : 'IN TARGET SECTOR'));
        return {
            currentSectorX: cur.sx,
            currentSectorY: cur.sy,
            currentSectorCode: cur.code,
            targetSectorX: tgt.sx,
            targetSectorY: tgt.sy,
            targetSectorCode: tgt.code,
            targetLabel: this.compassTargetLabel || 'The Capital',
            targetNodeId: this.compassTargetNodeId,
            dSX,
            dSY,
            sectorHopsRemaining,
            milesRemaining,
            cardinalDirection,
            primaryStep
        };
    },


    // Deterministic organic 4000x4000 world map coordinates for all 21 settlements (0..20)
    WORLD_SETTLEMENT_COORDS: {
        0:  { x: 2000, y: 2000, rZone: 'INNER_FOREST', biome: 'CLEARING' },     // The Capital (Royal Core)
        1:  { x: 2260, y: 2180, rZone: 'INNER_FOREST', biome: 'DENSE_FOREST' }, // Oakhaven
        2:  { x: 1710, y: 2290, rZone: 'INNER_FOREST', biome: 'HILLS' },        // Gallows Hill
        3:  { x: 2380, y: 1740, rZone: 'INNER_FOREST', biome: 'RIVER_VALLEY' }, // Mire's Edge
        4:  { x: 1620, y: 1690, rZone: 'INNER_FOREST', biome: 'DENSE_FOREST' }, // Blackwood
        5:  { x: 2040, y: 2520, rZone: 'INNER_FOREST', biome: 'RIVER_VALLEY' }, // Hollow Creek
        6:  { x: 2560, y: 2040, rZone: 'INNER_FOREST', biome: 'HILLS' },        // Ashen Hold
        7:  { x: 1120, y: 1180, rZone: 'OUTER_HORIZON', biome: 'OUTER_DUNES' }, // Epitaph (Blind-Spot Anomaly)
        8:  { x: 1460, y: 2040, rZone: 'INNER_FOREST', biome: 'HILLS' },        // Crow's Perch
        9:  { x: 1860, y: 1450, rZone: 'INNER_FOREST', biome: 'DENSE_FOREST' }, // Widow's Web
        10: { x: 2280, y: 1460, rZone: 'INNER_FOREST', biome: 'CLEARING' },     // Thornbury
        11: { x: 2940, y: 2480, rZone: 'OUTER_HORIZON', biome: 'HILLS' },       // Iron-Crag
        12: { x: 3120, y: 1820, rZone: 'OUTER_HORIZON', biome: 'RIVER_VALLEY' },// Sluice-Gate
        13: { x: 2780, y: 1120, rZone: 'OUTER_HORIZON', biome: 'HILLS' },       // Frost-Vein
        14: { x: 1980, y: 880,  rZone: 'OUTER_HORIZON', biome: 'OUTER_DUNES' }, // Sun-Bleach
        15: { x: 1240, y: 960,  rZone: 'OUTER_HORIZON', biome: 'HILLS' },       // Blighted Watch
        16: { x: 860,  y: 1680, rZone: 'OUTER_HORIZON', biome: 'DENSE_FOREST' },// Whisper-Grove
        17: { x: 920,  y: 2540, rZone: 'OUTER_HORIZON', biome: 'RIVER_VALLEY' },// Silt-Harbor
        18: { x: 1380, y: 3120, rZone: 'OUTER_HORIZON', biome: 'MOUNTAIN_RING' }, // Cullfield
        19: { x: 2260, y: 3180, rZone: 'OUTER_HORIZON', biome: 'MOUNTAIN_RING' }, // World's End Gate (Terminus)
        20: { x: 2920, y: 2920, rZone: 'OUTER_HORIZON', biome: 'MOUNTAIN_RING' }  // Aegis Rest (Outer Ward)
    },

    getSettlementCoords(settlementObj, idx = 1, total = 20) {
        const id = Number(settlementObj?.id ?? idx);
        const entry = this.WORLD_SETTLEMENT_COORDS[id];
        if (entry) {
            return { x: entry.x, y: entry.y, rZone: entry.rZone, biome: entry.biome };
        }
        const isForestInner = id >= 1 && id <= 10 && id !== 7;
        const angle = ((idx - 1) / Math.max(1, total - 1)) * Math.PI * 2 - Math.PI / 2;
        const radius = isForestInner ? 580 : 1220;
        return {
            x: Math.round(2000 + radius * Math.cos(angle)),
            y: Math.round(2000 + radius * Math.sin(angle)),
            rZone: isForestInner ? 'INNER_FOREST' : 'OUTER_HORIZON',
            biome: isForestInner ? 'DENSE_FOREST' : 'OUTER_DUNES'
        };
    },

    getBiomeAt(x, y) {
        const wx = Number(x) || 2000;
        const wy = Number(y) || 2000;
        const distCenter = Math.hypot(wx - 2000, wy - 2000);
        const angle = Math.atan2(wy - 2000, wx - 2000);
        const riverWave = Math.abs(Math.sin(angle * 3 + distCenter * 0.0025));
        if (riverWave < 0.065 && distCenter > 160 && distCenter < 1680) {
            return { id: 'RIVER', label: 'Dendritic River Ford', speedMult: 0.72, color: '#0e3a52' };
        }
        const roadWave = Math.abs(Math.cos(angle * 4));
        if (distCenter < 760 && roadWave > 0.96) {
            return { id: 'ROYAL_ROAD', label: 'Cobbled Runic Causeway', speedMult: 1.35, color: '#5c5346' };
        }
        if (distCenter > 980) {
            return { id: 'MOUNTAIN_RING', label: 'Mountain Ring & Crags', speedMult: 0.68, color: '#3b424c' };
        }
        const n = Math.sin(wx * 0.0065) * Math.cos(wy * 0.0065) + Math.sin((wx + wy) * 0.003);
        if (n > 0.45 || distCenter < 240) {
            return { id: 'CLEARING', label: 'Sunlit Forest Clearing', speedMult: 1.12, color: '#24472c' };
        }
        return { id: 'DENSE_FOREST', label: 'Dense Ironbark Forest', speedMult: 0.78, color: '#112919' };
    },

    getTerrainSpeedModifier(x, y) {
        return this.getBiomeAt(x, y).speedMult;
    },

    updateExploredArea(x, y, customRadius = null) {
        if (!this.exploredCells) this.exploredCells = new Set();
        const rad = customRadius || this.sightRadius || 340;
        const step = this.exploredCellSize || 100;
        const minGX = Math.max(0, Math.floor((x - rad) / step));
        const maxGX = Math.min(39, Math.floor((x + rad) / step));
        const minGY = Math.max(0, Math.floor((y - rad) / step));
        const maxGY = Math.min(39, Math.floor((y + rad) / step));
        for (let gx = minGX; gx <= maxGX; gx++) {
            for (let gy = minGY; gy <= maxGY; gy++) {
                const cx = gx * step + step * 0.5;
                const cy = gy * step + step * 0.5;
                if (Math.hypot(cx - x, cy - y) <= rad) {
                    this.exploredCells.add(`${gx},${gy}`);
                }
            }
        }
        const settlements = CampaignManager.getBedrockTelemetry({ allowTwentyFirst: ShadowInfluenceEngine.isEpitaphRevealed() }) || [];
        settlements.forEach((s, idx) => {
            const sc = this.getSettlementCoords(s, idx, settlements.length || 20);
            if (Math.hypot(sc.x - x, sc.y - y) <= rad) {
                if (!CampaignManager.isSettlementInForestZone(s)) {
                    CampaignManager.revealFogOfWarNode(s.name);
                }
            }
        });
    },

    isCoordInLiveSight(x, y) {
        return Math.hypot((Number(x) || 0) - (this.partyX || 2000), (Number(y) || 0) - (this.partyY || 2000)) <= (this.sightRadius || 340);
    },

    isCellExplored(gx, gy) {
        return this.exploredCells && this.exploredCells.has(`${gx},${gy}`);
    },

    computeMilesBetween(x1, y1, x2, y2) {
        const distPx = Math.hypot((Number(x2) || 2000) - (Number(x1) || 2000), (Number(y2) || 2000) - (Number(y1) || 2000));
        return Number((distPx * (this.milesPerPixel || 0.19947)).toFixed(1));
    },

    computeTravelHoursForSegment(x1, y1, x2, y2) {
        const miles = this.computeMilesBetween(x1, y1, x2, y2);
        const midX = ((Number(x1) || 2000) + (Number(x2) || 2000)) * 0.5;
        const midY = ((Number(y1) || 2000) + (Number(y2) || 2000)) * 0.5;
        const biome = this.getBiomeAt(midX, midY);
        const stanceMult = this.stance === 'STALK' ? 0.65 : (this.stance === 'FORAGE' ? 0.78 : 1.0);
        const effectiveMph = Math.max(0.9, (this.baseMarchSpeedMph || 2.8) * (biome.speedMult || 0.85) * stanceMult);
        return Math.max(1, Math.round(miles / effectiveMph));
    },

    computeReturnHoursFromCamp() {
        const px = this.partyX || 2260;
        const py = this.partyY || 2180;
        const hx = this.homeX || 2260;
        const hy = this.homeY || 2180;
        const milesFromCamp = this.computeMilesBetween(hx, hy, px, py);
        this.distanceFromCampMiles = milesFromCamp;
        const biome = this.getBiomeAt((px + hx) * 0.5, (py + hy) * 0.5);
        const effectiveMph = Math.max(1.1, (this.baseMarchSpeedMph || 2.8) * (biome.speedMult || 0.85));
        const rawHours = Math.ceil(milesFromCamp / effectiveMph) + Math.max(0, (this.movementTrail?.length || 1) - 1);
        return Math.max(1, Math.min(240, rawHours));
    },

    // Pale Sovereign Lair: Cave 25% deep into the Mountain Ring (Inner Rim = 980px, Outer Rim = 1360px => 980 + 0.25 * 380 = 1075px radius from center)
    SOVEREIGN_MOUNTAIN_LAIR: {
        id: 'SOVEREIGN_MOUNTAIN_LAIR',
        name: 'Frost-Bound Mountain Ring Cave Lair (25% Deep)',
        lairType: 'MOUNTAIN_CAVE',
        x: 2000,
        y: 3075, // Distance = 1075px from (2000,2000) -> strictly 25% into the Mountain Ring [980..1360]
        mountainDepthPercent: 25,
        rZone: 'MOUNTAIN_RING',
        biome: 'MOUNTAIN_RING'
    },

    resetForNewRun() {
        const isSov = CampaignManager.campaignMode === 'SOVEREIGN';
        const obsLv = rootScope.FacilityEngine?.facilities?.exploration_observatory?.unlocked
            ? Math.max(0, (rootScope.FacilityEngine.facilities.exploration_observatory.level || 1) - 1)
            : 0;
        this.maxSuppliesDays = 3 + obsLv;
        this.suppliesDaysRemaining = this.maxSuppliesDays;
        this.partyNodeId = isSov ? 19 : 1;
        this.homeNodeId = this.partyNodeId;
        this.stance = isSov ? 'STALK' : 'MARCH';
        this.huntProgress = 0;
        this.isAutoReturning = false;
        this.returnHoursRemaining = 0;
        this.returnStartX = null;
        this.returnStartY = null;
        this.targetX = null;
        this.targetY = null;
        this.targetLabel = null;
        this.targetNodeId = null;
        this.isMoving = false;
        this.travelAccumulatorPx = 0;
        this.totalMilesMarched = 0;
        this.distanceFromCampMiles = 0;
        this.capitalPopulation = 2500;
        this.activeCapitalInstance = null;
        this.capitalState = {
            barrierFailed: false,
            isDestroyed: false,
            stageLocked: null,
            stageIdLocked: null,
            initialStageActors: 2500,
            casualtyCount: 0,
            casualtyRatio: 0,
            survivingActors: 2500,
            monolithStatus: 'INTACT_BEDROCK_TETHER',
            fuelDistributionSevered: false,
            destructionSeed: null,
            hostilePacksSpawned: 0
        };
        this.thornvalePopulation = 500;
        this.activeThornvaleInstance = null;
        this.anchorChainSeveredFromLink = null;
        this.thornvaleState = {
            barrierFailed: false,
            isDestroyed: false,
            stageLocked: null,
            stageIdLocked: null,
            sizeLocked: null,
            initialStageActors: 500,
            casualtyCount: 0,
            casualtyRatio: 0,
            survivingActors: 500,
            monolithStatus: 'INTACT_BEDROCK_TETHER',
            anchorChainSeveredFromLink: null,
            destructionSeed: null,
            hostilePacksSpawned: 0
        };
        this.ironRetortPopulation = 500;
        this.activeIronRetortInstance = null;
        this.reagentSupplySevered = false;
        this.ironRetortState = {
            barrierFailed: false,
            isDestroyed: false,
            stageLocked: null,
            stageIdLocked: null,
            sizeLocked: null,
            initialStageActors: 500,
            casualtyCount: 0,
            casualtyRatio: 0,
            survivingActors: 500,
            monolithStatus: 'INTACT_BEDROCK_TETHER',
            anchorChainSeveredFromLink: null,
            reagentSupplySevered: false,
            destructionSeed: null,
            hostilePacksSpawned: 0
        };
        this.localTacticalMap = null;
        this.exploredCells = new Set();
        this.visitedSectors = new Set();
        this.sectorsTraversedCount = 0;
        const settlements = CampaignManager.getBedrockTelemetry({ allowTwentyFirst: ShadowInfluenceEngine.isEpitaphRevealed() }) || [];
        const startIdx = settlements.findIndex(s => Number(s.id) === this.partyNodeId);
        const startCoords = isSov
            ? { ...this.SOVEREIGN_MOUNTAIN_LAIR }
            : this.getSettlementCoords(settlements[Math.max(0, startIdx)], Math.max(1, startIdx), settlements.length || 20);
        this.partyX = startCoords.x;
        this.partyY = startCoords.y;
        this.homeX = startCoords.x;
        this.homeY = startCoords.y;
        this.distanceFromCampHours = 0;
        const startSector = this.getSectorCoords(this.partyX, this.partyY);
        this.visitedSectors.add(`${startSector.sx},${startSector.sy}`);
        this.compassTargetX = 2000;
        this.compassTargetY = 2000;
        this.compassTargetLabel = 'The Capital';
        this.compassTargetNodeId = 0;
        const startLabel = isSov ? this.SOVEREIGN_MOUNTAIN_LAIR.name : (settlements[Math.max(0, startIdx)]?.name || 'Oakhaven');
        this.movementTrail = [{ x: this.partyX, y: this.partyY, nodeId: this.partyNodeId, label: startLabel }];
        this.updateExploredArea(this.partyX, this.partyY, 440);
        this.spawnMovingTargets();
        this.overworldLogs = [
            isSov
                ? `🐺 [PREDATOR SECTOR ATLAS ACTIVE — ${startSector.code} (${this.partyX}, ${this.partyY}) | ${this.suppliesDaysRemaining}/${this.maxSuppliesDays} DAYS STAMINA] The Pale Sovereign & Bound Huntsman emerged from their ${this.SOVEREIGN_MOUNTAIN_LAIR.name}. Traverse local 20×20 sectors screen-by-screen to STALK, HUNT, ATTACK & FEED!`
                : `🧭 [NES ZELDA–STYLE SECTOR ATLAS & 20×20 LOCAL TRAVERSAL — ${startSector.code} | ${this.suppliesDaysRemaining}/${this.maxSuppliesDays} DAYS SUPPLIES] Vanguard Squad mustered at ${startLabel} (${this.partyX}, ${this.partyY}). Use the 40×40 Overworld Sector Chart to lock a destination compass pin, then traverse sector-by-sector inside the 20×20 Local Tactical View!`
        ];
    },

    spawnMovingTargets() {
        const settlements = CampaignManager.getBedrockTelemetry({ allowTwentyFirst: ShadowInfluenceEngine.isEpitaphRevealed() }) || [];
        const pickCoord = (id) => {
            const idx = settlements.findIndex(s => Number(s.id) === id);
            const s = settlements[idx >= 0 ? idx : 1] || settlements[0];
            return { ...this.getSettlementCoords(s, idx >= 0 ? idx : 1, settlements.length || 20), name: s?.name || 'Oakhaven', house: s?.house || 'House Oakheart', id: s?.id ?? id };
        };
        const c1 = pickCoord(1);
        const c2 = pickCoord(4);
        const c3 = pickCoord(8);
        const c4 = pickCoord(10);

        this.movingTargetEntities = [
            { id: 'prey_caravan_1', name: 'Oakheart Ironwood & Resin Convoy', type: 'NOBLE_CONVOY', faction: 'House Oakheart', nodeId: c1.id, x: Math.round((c1.x + 2000) / 2), y: Math.round((c1.y + 2000) / 2), power: 48, lootFuel: 10, lootRes: 14, lootWeight: 260, alive: true, stalkedLevel: 0 },
            { id: 'prey_patrol_2', name: 'Blackwood Outrider Scion Patrol', type: 'OUTRIDER_PATROL', faction: 'House Blackwood', nodeId: c2.id, x: Math.round(c2.x - 140), y: Math.round(c2.y + 110), power: 54, lootFuel: 8, lootRes: 12, lootWeight: 320, alive: true, stalkedLevel: 0 },
            { id: 'prey_beast_3', name: 'Elder Bracken-Stag & Feral Pack', type: 'APEX_BEAST', faction: 'Dark Forest Wilds', nodeId: c3.id, x: Math.round(c3.x + 150), y: Math.round(c3.y - 120), power: 44, lootFuel: 6, lootRes: 16, lootWeight: 220, alive: true, stalkedLevel: 0 },
            { id: 'prey_caravan_4', name: 'Crown Crucible Tithe Wagon', type: 'TITHE_WAGON', faction: 'House Aethel', nodeId: c4.id, x: Math.round((c4.x + 2000) / 2), y: Math.round((c4.y + 2000) / 2), power: 62, lootFuel: 14, lootRes: 18, lootWeight: 380, alive: true, stalkedLevel: 0 }
        ];
    },
    setStance(newStance = 'MARCH') {
        this.stance = String(newStance || 'MARCH').toUpperCase();
        const isSov = CampaignManager.campaignMode === 'SOVEREIGN';
        const msg = isSov
            ? `🐺 [PREDATOR STANCE: ${this.stance}] Korvan & the Frost-Heralds shifted into [${this.stance}] posture across the mist trails.`
            : `🛡️ [SQUAD FORMATION STANCE: ${this.stance}] Vanguard Squad assumed [${this.stance}] order on the overview map.`;
        this.overworldLogs.unshift(msg);
        if (this.overworldLogs.length > 25) this.overworldLogs.pop();
        return { success: true, stance: this.stance, message: msg };
    },

    triggerAutoReturnToCamp(reason = 'Travel supplies depleted (0/3 Days)') {
        const isSov = CampaignManager.campaignMode === 'SOVEREIGN';
        const returnHours = Math.max(4, this.computeReturnHoursFromCamp()); // Minimum several real hours to nearest village
        const ts = rootScope.CommanderEngine?.timeScale || 1;
        const irlHoursPerInGameHour = Number(((12 / 24) / ts).toFixed(2));
        const irlHoursRequired = Number((returnHours * irlHoursPerInGameHour).toFixed(2));
        const leadAgt = AgentRosterManager.agents.get('agt_1') || Array.from(AgentRosterManager.agents.values()).find(a => a.alive);
        const leaderName = leadAgt?.name || (isSov ? 'Korvan the Pale Sovereign' : 'Vanguard Squad');
        const settlements = CampaignManager.getBedrockTelemetry({ allowTwentyFirst: ShadowInfluenceEngine.isEpitaphRevealed() }) || [];
        const currentNode = settlements.find(s => Number(s.id) === Number(this.partyNodeId)) || settlements[1] || { id: 1, name: 'Oakhaven' };
        const homeNode = isSov
            ? { id: 19, name: this.SOVEREIGN_MOUNTAIN_LAIR.name }
            : (settlements.find(s => Number(s.id) === Number(this.homeNodeId)) || settlements[1] || { id: 1, name: 'Oakhaven' });

        // TIMED WALK BACK: Do NOT snap partyX/partyY to homeX/homeY immediately!
        // Set homeX/homeY as the active march waypoint so the party physically walks back over time.
        this.returnStartX = this.partyX;
        this.returnStartY = this.partyY;
        this.isAutoReturning = true;
        this.returnHoursRemaining = returnHours;
        this.distanceFromCampHours = returnHours;
        this.stance = 'AUTO_RETURNING';
        this.targetX = this.homeX;
        this.targetY = this.homeY;
        this.targetNodeId = this.homeNodeId;
        this.targetLabel = `${homeNode.name} (Return Trek)`;
        this.isMoving = true;

        const returnExp = {
            id: `exp_ovw_return_${Date.now()}`,
            type: isSov ? 'LAIR_RETURN_TREK' : 'OVERWORLD_AUTO_RETURN',
            targetName: `${currentNode.name} ➔ ${homeNode.name} Camp`,
            guarded: true,
            guardsAssigned: 0,
            cargoIntegrity: 100,
            hazardEncounters: 0,
            leadAgentId: leadAgt?.id || null,
            leadAgentName: leaderName,
            startedDay: rootScope.EngineParams?.worldDay || 1,
            hoursElapsed: returnHours,
            totalHours: returnHours * 2,
            returnHoursRemaining: returnHours,
            salvagedFuelPending: 4,
            status: 'RETURNING_EARLY',
            fromCoords: { x: this.returnStartX, y: this.returnStartY },
            toCoords: { x: this.homeX, y: this.homeY },
            logs: [
                `[00:00] ⚠️⛺ [TIMED RETURN MARCH INITIATED] ${reason}! ${leaderName} turned back from (${this.partyX}, ${this.partyY}) toward ${homeNode.name} (${this.homeX}, ${this.homeY}) — Timed Return Walk: ${returnHours}h in-game (${irlHoursRequired} real-world hours at ${ts}x).`
            ]
        };
        ExpeditionEngine.activeExpeditions.unshift(returnExp);

        const msg = `⚠️🏃 [TIMED RETURN WALK INITIATED (${returnHours}h / ${irlHoursRequired} IRL Hours at ${ts}x)] ${leaderName} depleted supplies at ${currentNode.name} (${this.partyX}, ${this.partyY})! Now marching back across the terrain toward ${homeNode.name} (${this.homeX}, ${this.homeY}). Supplies will restock upon reaching camp!`;
        this.overworldLogs.unshift(msg);
        if (this.overworldLogs.length > 25) this.overworldLogs.pop();

        LogDispatchManager.dispatches.unshift({
            id: `ovw_autoret_${Date.now()}`,
            day: rootScope.EngineParams?.worldDay || 1,
            type: 'OVERWORLD TIMED RETURN WALK',
            sender: leaderName,
            title: `Timed Return March to ${homeNode.name} (${returnHours}h / ${irlHoursRequired}h IRL)`,
            body: msg,
            read: false
        });
        return {
            success: true,
            autoReturned: true,
            isTimedReturnWalk: true,
            isMoving: true,
            partyX: this.partyX,
            partyY: this.partyY,
            targetX: this.targetX,
            targetY: this.targetY,
            returnHours,
            irlHoursRequired,
            expedition: returnExp,
            message: msg
        };
    },

    checkDuneHorizonBoundary(x, y) {
        const dist = Math.hypot((Number(x) || 2000) - 2000, (Number(y) || 2000) - 2000);
        const mountainInnerPx = 1120;
        const maxRad = this.mountainOuterBoundaryRadiusPx || 1360;
        const mpp = this.milesPerPixel || 0.89206;
        const mountainDepthMiles = dist > mountainInnerPx ? (dist - mountainInnerPx) * mpp : 0;
        const clampedDepth = Math.min(100, mountainDepthMiles);
        const dunesOutwardMiles = dist > maxRad ? Number(((dist - maxRad) * mpp).toFixed(1)) : 0;

        let opticalPhase = 'FOREST';
        if (dist > maxRad) opticalPhase = 'ENDLESS_DUNES';
        else if (clampedDepth >= 80) opticalPhase = 'BEYOND_ILLUSION_80_100';
        else if (clampedDepth >= 75) opticalPhase = 'INSIDE_ILLUSION_75_80';
        else if (dist > mountainInnerPx) opticalPhase = 'BEFORE_ILLUSION_0_75';

        // Mountains & Endless Dunes are traversable; catch is exact equal distance back!
        return {
            blocked: false,
            dist,
            maxRad,
            opticalPhase,
            mountainDepthMiles: Number(clampedDepth.toFixed(1)),
            dunesOutwardMiles,
            mustReturnMiles: Number((mountainDepthMiles).toFixed(1))
        };
    },

    setWaypoint(worldX, worldY, options = {}) {
        // Unclamped beyond 4000px when marching out into the truly Endless Dunes
        const tx = Math.round(Number(worldX) || 2000);
        const ty = Math.round(Number(worldY) || 2000);
        const boundaryCheck = this.checkDuneHorizonBoundary(tx, ty);
        if (boundaryCheck.opticalPhase === 'ENDLESS_DUNES') {
            this.overworldLogs.unshift(`🏜️ [ENDLESS DUNES] You cleared the Mountain Ring (${boundaryCheck.dunesOutwardMiles} mi into the Dunes). You must march that exact same distance back.`);
            if (this.overworldLogs.length > 25) this.overworldLogs.pop();
        } else if (boundaryCheck.opticalPhase === 'BEYOND_ILLUSION_80_100') {
            this.overworldLogs.unshift(`⛰️🏜️ [MOUNTAIN OUTER SLOPE] Beyond the 80-mile haze, the peaks fall away toward endless dunes ahead—while looking back shows endless mountains.`);
            if (this.overworldLogs.length > 25) this.overworldLogs.pop();
        } else if (boundaryCheck.opticalPhase === 'INSIDE_ILLUSION_75_80') {
            this.overworldLogs.unshift(`🌫️⛰️ [OPTICAL HAZE] Shimmering mountain ridges fold endlessly on every side.`);
            if (this.overworldLogs.length > 25) this.overworldLogs.pop();
        }
        if ((this.suppliesDaysRemaining ?? 3) <= 0) {
            return this.triggerAutoReturnToCamp('0 Days of Travel Supplies remaining');
        }
        const settlements = CampaignManager.getBedrockTelemetry({ allowTwentyFirst: ShadowInfluenceEngine.isEpitaphRevealed() }) || [];
        let snappedNode = null;
        if (options.nodeId !== undefined && options.nodeId !== null) {
            snappedNode = settlements.find(s => Number(s.id) === Number(options.nodeId)) || null;
        } else {
            snappedNode = settlements.find((s, idx) => {
                const sc = this.getSettlementCoords(s, idx, settlements.length || 20);
                return Math.hypot(sc.x - tx, sc.y - ty) <= 85;
            }) || null;
        }
        this.targetX = tx;
        this.targetY = ty;
        this.targetNodeId = snappedNode ? Number(snappedNode.id) : null;
        this.targetLabel = options.label || (snappedNode ? snappedNode.name : `Terrain Waypoint (${tx}, ${ty})`);
        this.isMoving = true;

        const biome = this.getBiomeAt(tx, ty);
        const legMiles = this.computeMilesBetween(this.partyX, this.partyY, tx, ty);
        const estHours = this.computeTravelHoursForSegment(this.partyX, this.partyY, tx, ty);
        const effMph = Number(((this.baseMarchSpeedMph || 2.8) * (biome.speedMult || 0.85) * (this.stance === 'STALK' ? 0.65 : 1.0)).toFixed(2));
        const msg = `🧭 [WAYPOINT SET -> ${this.targetLabel.toUpperCase()}] Destination (${tx}, ${ty}) across ${legMiles} mi of [${biome.label} | ${Math.round(biome.speedMult * 100)}% Terrain Speed = ${effMph} mph | Est. ${estHours}h March across 500k sq. mi. Forest]...`;
        this.overworldLogs.unshift(msg);
        if (this.overworldLogs.length > 25) this.overworldLogs.pop();

        if (options.instantArrival) {
            return this.completeWaypointArrival(snappedNode);
        }
        return {
            success: true,
            isMoving: true,
            targetX: this.targetX,
            targetY: this.targetY,
            targetLabel: this.targetLabel,
            partyX: this.partyX,
            partyY: this.partyY,
            legMiles,
            estimatedHours: estHours,
            effectiveMph: effMph,
            suppliesDaysRemaining: this.suppliesDaysRemaining,
            distanceFromCampHours: this.distanceFromCampHours,
            message: msg
        };
    },

    updatePartyMovement(dtSeconds = 0.05) {
        if (!this.isMoving || this.targetX === null || this.targetY === null) {
            this.isMoving = false;
            return { moving: false };
        }
        const dx = this.targetX - this.partyX;
        const dy = this.targetY - this.partyY;
        const dist = Math.hypot(dx, dy);
        const biome = this.getBiomeAt(this.partyX, this.partyY);
        const speedMult = biome.speedMult || 1.0;
        const stanceMult = this.stance === 'STALK' ? 0.65 : (this.stance === 'FORAGE' ? 0.78 : 1.0);
        // Deliberately slow march velocity scaled to the 500,000 sq. mile circular forest
        const stepPx = Math.max(0.85, Number(((this.baseSpeedPxPerTick || 3.2) * speedMult * stanceMult * Math.max(0.4, dtSeconds * 20)).toFixed(2)));

        if (dist <= stepPx) {
            this.partyX = this.targetX;
            this.partyY = this.targetY;
            const settlements = CampaignManager.getBedrockTelemetry({ allowTwentyFirst: ShadowInfluenceEngine.isEpitaphRevealed() }) || [];
            const arrivedNode = (this.targetNodeId !== null && settlements.find(s => Number(s.id) === Number(this.targetNodeId))) || null;
            return this.completeWaypointArrival(arrivedNode);
        }

        const nextX = Number((this.partyX + (dx / dist) * stepPx).toFixed(1));
        const nextY = Number((this.partyY + (dy / dist) * stepPx).toFixed(1));
        const boundInfo = this.checkDuneHorizonBoundary(nextX, nextY);
        this.dunesPenetrationMiles = boundInfo.dunesOutwardMiles || 0;
        this.mustReturnMiles = boundInfo.mustReturnMiles || 0;
        this.partyX = nextX;
        this.partyY = nextY;
        this.travelAccumulatorPx = (this.travelAccumulatorPx || 0) + stepPx;
        const stepMiles = Number((stepPx * (this.milesPerPixel || 0.19947)).toFixed(2));
        this.totalMilesMarched = Number(((this.totalMilesMarched || 0) + stepMiles).toFixed(1));
        this.updateExploredArea(this.partyX, this.partyY);
        this.distanceFromCampHours = this.computeReturnHoursFromCamp();

        // 15 world pixels (~3 miles at ~2.5-3 mph) = 1 in-game hour of marching across the 500k sq mi forest
        if (this.travelAccumulatorPx >= 15) {
            const hoursTicked = Math.max(1, Math.floor(this.travelAccumulatorPx / 15));
            this.travelAccumulatorPx = Number((this.travelAccumulatorPx % 15).toFixed(2));
            this.movementTrail.push({ x: Math.round(this.partyX), y: Math.round(this.partyY), nodeId: this.partyNodeId, label: biome.label });
            if (this.movementTrail.length > 14) this.movementTrail.shift();
            if (this.isAutoReturning && this.returnHoursRemaining > 0) {
                this.returnHoursRemaining = Math.max(0, this.returnHoursRemaining - hoursTicked);
            }
            ExpeditionEngine.tickExpeditionHours(hoursTicked);
        }
        return {
            moving: true,
            isAutoReturning: this.isAutoReturning,
            returnHoursRemaining: this.returnHoursRemaining,
            partyX: this.partyX,
            partyY: this.partyY,
            stepPx,
            stepMiles,
            totalMilesMarched: this.totalMilesMarched,
            distanceFromCampMiles: this.distanceFromCampMiles,
            distanceFromCampHours: this.distanceFromCampHours,
            biome: biome.label,
            speedMult
        };
    },

    completeWaypointArrival(targetSettlement = null) {
        const settlements = CampaignManager.getBedrockTelemetry({ allowTwentyFirst: ShadowInfluenceEngine.isEpitaphRevealed() }) || [];
        const isSov = CampaignManager.campaignMode === 'SOVEREIGN';
        const wasReturningHome = Boolean(this.isAutoReturning);
        const target = targetSettlement
            || (this.targetNodeId !== null ? settlements.find(s => Number(s.id) === Number(this.targetNodeId)) : null);
        if (this.targetX !== null && this.targetY !== null) {
            this.partyX = this.targetX;
            this.partyY = this.targetY;
        }
        const arrivalLabel = wasReturningHome
            ? (isSov ? this.SOVEREIGN_MOUNTAIN_LAIR.name : (target?.name || 'Home Camp'))
            : (target?.name || this.targetLabel || `Waypoint (${this.partyX}, ${this.partyY})`);
        if (target) {
            this.partyNodeId = Number(target.id);
        }
        this.isMoving = false;
        this.targetX = null;
        this.targetY = null;
        this.targetNodeId = null;
        this.updateExploredArea(this.partyX, this.partyY);
        this.movementTrail.push({ x: this.partyX, y: this.partyY, nodeId: this.partyNodeId, label: arrivalLabel });
        if (this.movementTrail.length > 10) this.movementTrail.shift();

        // If completing a timed return walk back to camp, restock supplies and reset stance
        if (wasReturningHome) {
            const obsLv = rootScope.FacilityEngine?.facilities?.exploration_observatory?.unlocked
                ? Math.max(0, (rootScope.FacilityEngine.facilities.exploration_observatory.level || 1) - 1)
                : 0;
            this.maxSuppliesDays = 3 + obsLv;
            this.suppliesDaysRemaining = this.maxSuppliesDays;
            this.isAutoReturning = false;
            this.returnHoursRemaining = 0;
            this.distanceFromCampHours = 0;
            this.distanceFromCampMiles = 0;
            this.stance = isSov ? 'STALK' : 'MARCH';
            const homeArrivalMsg = `🏕️✅ [RETURN WALK COMPLETE — ARRIVED AT ${arrivalLabel.toUpperCase()}] Completed timed return trek to (${this.partyX}, ${this.partyY}). Travel supplies restocked to ${this.suppliesDaysRemaining}/${this.maxSuppliesDays} Days!`;
            this.overworldLogs.unshift(homeArrivalMsg);
            if (this.overworldLogs.length > 25) this.overworldLogs.pop();
            return {
                success: true,
                moving: false,
                completedReturnWalk: true,
                partyNodeId: this.partyNodeId,
                partyX: this.partyX,
                partyY: this.partyY,
                suppliesDaysRemaining: this.suppliesDaysRemaining,
                distanceFromCampHours: 0,
                autoReturned: true,
                message: homeArrivalMsg
            };
        }

        this.suppliesDaysRemaining = Math.max(0, (this.suppliesDaysRemaining ?? 3) - 1);
        this.distanceFromCampHours = this.computeReturnHoursFromCamp();
        this.isAutoReturning = false;

        let wasFogged = false;
        if (target && !CampaignManager.isSettlementInForestZone(target)) {
            wasFogged = true;
            CampaignManager.revealFogOfWarNode(target.name);
        }

        const leadAgt = AgentRosterManager.agents.get('agt_1') || Array.from(AgentRosterManager.agents.values()).find(a => a.alive);
        const leaderName = leadAgt?.name || (isSov ? 'Korvan the Pale Sovereign' : 'Vanguard Commander');
        const biome = this.getBiomeAt(this.partyX, this.partyY);

        let eventNote = '';
        if (isSov) {
            const stalkGain = this.stance === 'STALK' ? 140 : 95;
            CampaignManager.state.sovereign.significanceHarvested = (CampaignManager.state.sovereign.significanceHarvested || 0) + stalkGain;
            this.huntProgress = Math.min(100, (this.huntProgress || 0) + 25);
            if (leadAgt?.skills) leadAgt.skills.stealth = Number((leadAgt.skills.stealth + 0.2).toFixed(2));
            eventNote = `Stalked [${biome.label}] around ${arrivalLabel}: +${stalkGain} Historical Weight harvested (+0.2 Stealth | Travel Supplies: ${this.suppliesDaysRemaining}/${this.maxSuppliesDays}d left | Dist from Camp: ${this.distanceFromCampHours}h).`;
        } else {
            const resFind = this.stance === 'FORAGE' ? 6 : 3;
            const fuelFind = 2;
            FacilityEngine.settlementResources += resFind;
            const h = CampaignManager.state.house;
            if (h) h.barrierFuelUnits = Math.min(70, (h.barrierFuelUnits ?? 20) + fuelFind);
            if (leadAgt?.skills) leadAgt.skills.survival = Number((leadAgt.skills.survival + 0.2).toFixed(2));
            eventNote = `Marched squad across [${biome.label}] to ${arrivalLabel}: Scavenged +${resFind}u Resources & +${fuelFind}u Runic Fuel (+0.2 Survival | Travel Supplies: ${this.suppliesDaysRemaining}/${this.maxSuppliesDays}d left | Dist from Camp: ${this.distanceFromCampHours}h).`;
        }

        const fogNote = wasFogged ? ` 🌫️✨ [FOG OF WAR LIFTED] Outer Horizon telemetry unlocked for ${arrivalLabel}!` : '';
        let msg = `🧭 [OVERWORLD MARCH -> ${arrivalLabel.toUpperCase()}] ${leaderName} arrived at ${arrivalLabel} (${this.partyX}, ${this.partyY} | Stance: ${this.stance}). ${eventNote}${fogNote}`;
        this.overworldLogs.unshift(msg);
        if (this.overworldLogs.length > 25) this.overworldLogs.pop();

        ExpeditionEngine.tickExpeditionHours(1);

        let autoReturnRes = null;
        if (this.suppliesDaysRemaining <= 0) {
            autoReturnRes = this.triggerAutoReturnToCamp(`3-Day Travel Supplies exhausted at ${arrivalLabel}`);
            msg += ` | ${autoReturnRes.message}`;
        }

        return {
            success: true,
            moving: false,
            partyNodeId: this.partyNodeId,
            partyX: this.partyX,
            partyY: this.partyY,
            suppliesDaysRemaining: this.suppliesDaysRemaining,
            distanceFromCampHours: this.distanceFromCampHours,
            autoReturned: Boolean(autoReturnRes),
            wasFogged,
            message: msg
        };
    },

    navigateSquadToNode(targetNodeId, instant = true) {
        const settlements = CampaignManager.getBedrockTelemetry({ allowTwentyFirst: ShadowInfluenceEngine.isEpitaphRevealed() }) || [];
        const idx = settlements.findIndex(s => Number(s.id) === Number(targetNodeId));
        const target = settlements[idx >= 0 ? idx : 1] || settlements[0];
        if (!target) return { success: false, message: 'Invalid forest destination node.' };
        const coords = this.getSettlementCoords(target, idx >= 0 ? idx : 1, settlements.length || 20);
        return this.setWaypoint(coords.x, coords.y, {
            nodeId: target.id,
            label: target.name,
            instantArrival: instant
        });
    },
    executePredatorOrSquadAction(actionType = 'STALK', targetId = null) {
        const act = String(actionType || 'STALK').toUpperCase();
        const isSov = CampaignManager.campaignMode === 'SOVEREIGN';
        const settlements = CampaignManager.getBedrockTelemetry({ allowTwentyFirst: ShadowInfluenceEngine.isEpitaphRevealed() }) || [];
        const currentSettlement = settlements.find(s => Number(s.id) === Number(this.partyNodeId)) || settlements[1] || { id: 1, name: 'Oakhaven', house: 'House Oakheart', barrierFuel: 50, chainsIntegrity: 100 };
        const leadAgt = AgentRosterManager.agents.get('agt_1') || Array.from(AgentRosterManager.agents.values()).find(a => a.alive);
        const sq = RoleStateMachine.computeSquadCapabilityMetrics();

        if (!this.movingTargetEntities || this.movingTargetEntities.length === 0) {
            this.spawnMovingTargets();
        }
        const prey = (targetId && this.movingTargetEntities.find(p => p.id === targetId))
            || this.movingTargetEntities.find(p => p.alive)
            || this.movingTargetEntities[0];

        let msg = '';
        if (act === 'STALK') {
            this.stance = 'STALK';
            if (prey) {
                prey.stalkedLevel = Math.min(100, (prey.stalkedLevel || 0) + 40);
                this.partyX = Number(((this.partyX + prey.x) / 2).toFixed(1));
                this.partyY = Number(((this.partyY + prey.y) / 2).toFixed(1));
            }
            this.huntProgress = Math.min(100, (this.huntProgress || 0) + 35);
            if (leadAgt?.skills) leadAgt.skills.stealth = Number((leadAgt.skills.stealth + 0.35).toFixed(2));
            if (isSov) {
                const weightGain = 160;
                CampaignManager.state.sovereign.significanceHarvested = (CampaignManager.state.sovereign.significanceHarvested || 0) + weightGain;
                this.openLocalTacticalMap({
                    worldX: this.partyX,
                    worldY: this.partyY,
                    targetId: prey?.id || null,
                    mode: 'STALK_RECON'
                });
                msg = `🐾👁️ [PREDATOR STALKING] ${leadAgt?.name || 'The Bound Huntsman'} shadowed [${prey?.name || currentSettlement.name}] through the freezing mist without snapping a twig (+${weightGain} Historical Weight, +0.35 Stealth, Prey Vulnerability: ${prey?.stalkedLevel || 40}%).`;
            } else {
                FacilityEngine.settlementResources += 5;
                this.openLocalTacticalMap({
                    worldX: this.partyX,
                    worldY: this.partyY,
                    targetId: prey?.id || null,
                    mode: 'STALK_RECON'
                });
                const blipCount = this.localTacticalMap?.squadBlips?.length || 1;
                msg = `🏹👁️ [SQUAD RECON STALK -> LOCAL TACTICAL MAP ACTIVE] ${leadAgt?.name || 'Scout Squad'} tracked [${prey?.name || currentSettlement.name}] into an immediate 1.2×1.2 mi local sector! Squad broke out into ${blipCount} Cyan Blue Tracking Blips with individual Fog-of-War radii (+5u Recon Supplies, +0.35 Stealth, Ambush Readiness: ${prey?.stalkedLevel || 40}%).`;
            }
        } else if (act === 'SCOUT_LOCAL' || act === 'ENTER_LOCAL_MAP') {
            if (!isSov) {
                this.openLocalTacticalMap({
                    worldX: this.partyX,
                    worldY: this.partyY,
                    targetId: prey?.id || null,
                    mode: 'TACTICAL_SCOUT'
                });
                const blipCount = this.localTacticalMap?.squadBlips?.length || 1;
                msg = `🎯🟦 [XCOM × BANNERLORD LOCAL TACTICAL SECTOR] Squad fanned out into ${blipCount} Cyan Blue Tracking Blips across the procedural ${this.localTacticalMap?.biome?.label || 'Ironbark'} grid (${this.localTacticalMap?.gridWidth || 20}x${this.localTacticalMap?.gridHeight || 20}). Reposition blips in stealth to uncover local Fog of War, Gather Intel, Attack, Raid, or Kidnap Advanced Units!`;
            } else {
                msg = `🐺👁️ [PREDATOR LOCAL SCENT] The Pale Sovereign does not split into human squad blips — stalking prey directly across the overworld mist!`;
            }
        } else if (act === 'HUNT_PREY' || act === 'ATTACK_PREY') {
            this.stance = 'HUNT';
            if (prey) {
                this.partyX = prey.x;
                this.partyY = prey.y;
                prey.alive = false;
            }
            if (leadAgt?.skills) {
                leadAgt.skills.meleeAtt = Number((leadAgt.skills.meleeAtt + 0.4).toFixed(2));
                if (leadAgt.cultivation) leadAgt.cultivation.currentMasteryPool = Math.min(100, (leadAgt.cultivation.currentMasteryPool || 25) + 12);
            }
            if (isSov) {
                const bonusMult = 1 + ((prey?.stalkedLevel || 0) / 100) * 0.5;
                const weightHarvest = Math.round((prey?.lootWeight || 320) * bonusMult);
                CampaignManager.state.sovereign.significanceHarvested = (CampaignManager.state.sovereign.significanceHarvested || 0) + weightHarvest;
                CampaignManager.mutateWarBoard(prey?.faction || currentSettlement.house, -5, 'DEFENSIVE', `Patrol slaughtered in the mist by the Pale Sovereign`);
                msg = `🩸🐺 [PREDATOR POUNCE & SLAUGHTER] ${leadAgt?.name || 'The Pale Sovereign'} lunged from the copper fog and tore through [${prey?.name || 'Border Patrol'}]! Harvested +${weightHarvest} Historical Weight (+0.4 Melee Attack | ${prey?.faction || currentSettlement.house} -5 Power).`;
            } else {
                const fuelLoot = prey?.lootFuel || 8;
                const resLoot = prey?.lootRes || 12;
                const h = CampaignManager.state.house;
                if (h) h.barrierFuelUnits = Math.min(70, (h.barrierFuelUnits ?? 20) + fuelLoot);
                FacilityEngine.settlementResources += resLoot;
                CampaignManager.mutateWarBoard(prey?.faction || currentSettlement.house, -4, 'SKIRMISH', `Convoy intercepted by vanguard squad in the forest`);
                msg = `⚔️🛡️ [SQUAD OVERWORLD INTERCEPTION] ${leadAgt?.name || 'Vanguard Squad'} ambushed [${prey?.name || 'Outrider Column'}] on the forest road! Seized +${fuelLoot}u Barrier Fuel & +${resLoot}u Resources (+0.4 Melee Attack).`;
            }
            if (this.movingTargetEntities.every(p => !p.alive)) this.spawnMovingTargets();
        }
        if (act === 'FEED' || act === 'DEVOUR') {
            if (isSov) {
                const feedWeight = Math.round(360 + sq.avgMartial * 15);
                const sov = CampaignManager.state.sovereign;
                sov.significanceHarvested = (sov.significanceHarvested || 0) + feedWeight;
                AgentRosterManager.agents.forEach(a => {
                    if (!a.alive) return;
                    a.vitals.maxHp += 10;
                    a.vitals.hp = a.vitals.maxHp;
                    a.vitals.hunger = 100;
                    a.vitals.poise = 100;
                    a.skills.strength = Number((a.skills.strength + 0.35).toFixed(2));
                    a.skills.toughness = Number((a.skills.toughness + 0.35).toFixed(2));
                });
                if (sov.significanceHarvested >= 600 && (sov.heraldsMutated || 0) < 5) {
                    sov.heraldsMutated = Math.min(5, (sov.heraldsMutated || 0) + 1);
                }
                CampaignManager.mutateWarBoard(currentSettlement.house, -6, 'DEFENSIVE', `Outer hamlets devoured in a Macabre Feast`);
                msg = `🥩🩸 [PREDATOR FEEDING & MARROW FEAST] Korvan & the Frost-Heralds gorged upon the fallen at ${currentSettlement.name}! (+${feedWeight} Historical Weight | Pack HP & Hunger restored to 100% +10 Max HP | +0.35 STR/TGH | Heralds Mutated: ${sov.heraldsMutated}/5).`;
            } else {
                const resGain = 10;
                FacilityEngine.settlementResources += resGain;
                AgentRosterManager.agents.forEach(a => {
                    if (!a.alive) return;
                    a.vitals.hp = a.vitals.maxHp;
                    a.vitals.hunger = 100;
                    a.vitals.poise = Math.min(100, (a.vitals.poise ?? 60) + 20);
                    a.skills.survival = Number((a.skills.survival + 0.3).toFixed(2));
                });
                msg = `⛺🍖 [FOREST BIVOUAC & FORAGE] Squad pitched a warded camp near ${currentSettlement.name}, dressed wild game (+${resGain}u Resources), and restored all Squad HP, Hunger & Poise to full (+0.3 Survival)!`;
            }
        } else if (act === 'SCOUT_ALL_FOG') {
            settlements.forEach(s => {
                if (!s.hiddenGapKeeper && Number(s.id) !== 7) {
                    CampaignManager.revealFogOfWarNode(s.name);
                }
            });
            msg = `🌫️🧭 [FULL HORIZON RECON] Outriders mapped all outer horizon trail-markers across the 20 Bedrock Settlements!`;
        }

        this.overworldLogs.unshift(msg);
        if (this.overworldLogs.length > 25) this.overworldLogs.pop();
        LogDispatchManager.dispatches.unshift({
            id: `ovw_${Date.now()}_${Math.random()}`,
            day: rootScope.EngineParams?.worldDay || 1,
            type: isSov ? 'PREDATOR HUNT LOG' : 'FOREST OVERWORLD LOG',
            sender: leadAgt?.name || (isSov ? 'The Pale Sovereign' : 'Vanguard Squad'),
            title: `${act} at ${currentSettlement.name}`,
            body: msg,
            read: false
        });
        return { success: true, action: act, partyX: this.partyX, partyY: this.partyY, localMapActive: Boolean(this.localTacticalMap?.active), message: msg };
    },

    // ========================================================================
    // 5.86 XCOM × BANNERLORD PROCEDURAL LOCAL TACTICAL MAP ENGINE & CYAN BLIPS
    // ========================================================================
    isKidnapUnlocked() {
        const fe = rootScope.FacilityEngine?.facilities || {};
        const sq = RoleStateMachine.computeSquadCapabilityMetrics();
        const livingCount = Array.from(AgentRosterManager.agents.values()).filter(a => a.alive).length;
        const facUpgradeSum = (fe.training_grounds?.level || 0)
            + (fe.exploration_observatory?.level || 0)
            + (fe.inquest_chamber?.level || 0)
            + (fe.guard_barracks?.level || 0);
        const unlocked = Boolean(
            (fe.training_grounds?.unlocked && (fe.training_grounds.level >= 2 || fe.exploration_observatory?.unlocked || fe.inquest_chamber?.unlocked))
            || facUpgradeSum >= 3
            || (sq.avgStealth >= 4.2 && livingCount >= 3)
            || sq.totalPower >= 115
        );
        return {
            unlocked,
            facUpgradeSum,
            avgStealth: sq.avgStealth,
            totalPower: sq.totalPower,
            livingCount,
            reason: unlocked
                ? 'Squad & Recon/Inquest Facilities Upgraded — Subdue & Kidnap Advanced Unit Ready'
                : 'Requires upgraded Squad/Facilities (Training Grounds + Recon Outpost/Inquest Chamber, or 3+ Squad Operatives with Avg Stealth >= 4.2)'
        };
    },

    computeSectorSeedHash32(worldSeed = 1337, secX = 20, secY = 20, shiftEpoch = 0) {
        let h = (Number(worldSeed) || 1337) >>> 0;
        const mix = (val) => {
            let k = (Number(val) >>> 0);
            k = Math.imul(k ^ (k >>> 16), 0x85ebca6b) >>> 0;
            k = Math.imul(k ^ (k >>> 13), 0xc2b2ae35) >>> 0;
            return (k ^ (k >>> 16)) >>> 0;
        };
        h ^= mix(secX * 73856093);
        h = (Math.imul(h, 0x9e3779b9) + mix(secY * 19349663)) >>> 0;
        h ^= mix((shiftEpoch + 1) * 83492791);
        return (h >>> 0) || 1;
    },

    openLocalTacticalMap(options = {}) {
        const isSov = CampaignManager.campaignMode === 'SOVEREIGN';
        const rawPlayerXBig = toBigIntCoord(options.worldXBig ?? options.worldX ?? this.partyX ?? 2260);
        const rawPlayerYBig = toBigIntCoord(options.worldYBig ?? options.worldY ?? this.partyY ?? 2180);
        const clampedStart = clampCoordsToWorldOuterRadius(rawPlayerXBig, rawPlayerYBig);
        const playerXBig = clampedStart.xBig;
        const playerYBig = clampedStart.yBig;
        const camXBig = playerXBig - 20n;
        const camYBig = playerYBig - 20n;
        const radialTelemetry = computeRadialTelemetry(playerXBig, playerYBig);
        const wx = options.worldXBig !== undefined ? Number(BigInt.asIntN(53, playerXBig)) : Math.round(Number(options.worldX ?? this.partyX ?? 2260));
        const wy = options.worldYBig !== undefined ? Number(BigInt.asIntN(53, playerYBig)) : Math.round(Number(options.worldY ?? this.partyY ?? 2180));
        const sectorInfo = this.getSectorCoords(wx, wy);
        const isTerminusSector = Number(this.partyNodeId) === 19 || Math.hypot(wx - 2260, wy - 3180) <= 135;
        const rawBiome = this.getBiomeAt(wx, wy);
        const biome = radialTelemetry.zone !== 'DARK_FOREST'
            ? { id: 'MOUNTAIN_RING', label: 'The Mountain Ring (100-Mile Barrier)', speedMult: 0.45, color: '#0f172a' }
            : ((!isTerminusSector && (rawBiome.id === 'MOUNTAIN_RING' || rawBiome.id === 'OUTER_DUNES'))
                ? { id: 'DENSE_FOREST', label: 'Inner Dark Forest (Ironbark Canopy)', speedMult: 0.78, color: '#131822' }
                : rawBiome);
        const gridW = 40;
        const gridH = 40;
        const worldSeed = Number(rootScope.EngineParams?.worldSeed || 1337);
        const shiftEpoch = Math.floor(((rootScope.EngineParams?.worldDay || 1) - 1) / 14);
        const settlements = CampaignManager.getBedrockTelemetry({ allowTwentyFirst: ShadowInfluenceEngine.isEpitaphRevealed() }) || [];
        const anchoredSettlementList = settlements.map((s, idx) => {
            const sc = this.getSettlementCoords(s, idx, settlements.length || 20);
            const isDestroyed = Boolean(
                (Number(s.id) === 0 && this.capitalState?.isDestroyed)
                || (Number(s.id) === 10 && this.thornvaleState?.isDestroyed)
                || (Number(s.id) === 14 && this.ironRetortState?.isDestroyed)
                || (Number(s.id) === 3 && this.miresEdgeState?.isDestroyed)
                || (s.barrierFailed && Number(s.casualtyRatio || 0) >= 0.65)
            );
            return {
                id: s.id,
                name: s.name,
                worldTileX: Number(s.id) === 0 ? 0 : sc.x,
                worldTileY: Number(s.id) === 0 ? 0 : sc.y,
                rOuter: Number(s.id) === 0 ? 60 : 40,
                isDestroyed
            };
        });
        if (!this.chunkStreamManager) {
            this.chunkStreamManager = new ChunkStreamManager({ worldSeed, shiftEpoch, anchoredSettlements: anchoredSettlementList });
        } else {
            this.chunkStreamManager.setContext({ worldSeed, shiftEpoch, anchoredSettlements: anchoredSettlementList });
        }
        const chunkSlice = this.chunkStreamManager.sliceViewport40x40(camXBig, camYBig, gridW, gridH);
        const anchoredSettlement = settlements.find((s, idx) => {
            const sc = this.getSettlementCoords(s, idx, settlements.length || 20);
            return Math.hypot(sc.x - wx, sc.y - wy) <= 125;
        }) || null;

        // Per-Sector Deterministic Seed Hashing:
        // - Anchored settlement blueprints stay bolted to bedrock across 14-day Shifts (shiftEpoch = 0 for blueprint core),
        //   while unanchored outer forest border tiles and pure wilderness sectors re-seed with shiftEpoch!
        const blueprintSeed = this.computeSectorSeedHash32(worldSeed, sectorInfo.sx, sectorInfo.sy, 0);
        const wildernessSeed = this.computeSectorSeedHash32(worldSeed, sectorInfo.sx, sectorInfo.sy, shiftEpoch);
        const seed = anchoredSettlement ? blueprintSeed : wildernessSeed;
        const settlementBlueprint = anchoredSettlement
            ? (CANONICAL_SETTLEMENT_BLUEPRINTS[Number(anchoredSettlement.id)] || CANONICAL_SETTLEMENT_BLUEPRINTS[1])
            : null;
        const isGreatLakeBasin = Math.hypot(wx - 2000, wy - 2000) <= 165 && (!anchoredSettlement || Number(anchoredSettlement.id) !== 0);

        const currentSettlement = anchoredSettlement || settlements.find(s => Number(s.id) === Number(this.partyNodeId)) || settlements[1] || { id: 1, name: 'Oakhaven', house: 'House Oakheart' };
        const prey = (options.targetId && (this.movingTargetEntities || []).find(p => p.id === options.targetId))
            || (this.movingTargetEntities || []).find(p => p.alive)
            || { id: 'local_patrol_1', name: `${currentSettlement.house} Outrider Column`, faction: currentSettlement.house, power: 52, lootFuel: 10, lootRes: 14 };

        const isCapitalMetropolis = Boolean(anchoredSettlement && Number(anchoredSettlement.id) === 0);
        const isThornvaleVillage = Boolean(anchoredSettlement && Number(anchoredSettlement.id) === 10);
        const isIronRetortVillage = Boolean(anchoredSettlement && Number(anchoredSettlement.id) === 14);
        const isMiresEdgeVillage = Boolean(anchoredSettlement && Number(anchoredSettlement.id) === 3);
        let capitalInstance = null;
        let capitalSlice = null;
        let capitalSpawnCoords = null;
        let grid = [];

        if (isCapitalMetropolis || isThornvaleVillage || isIronRetortVillage || isMiresEdgeVillage) {
            capitalInstance = isMiresEdgeVillage
                ? this.getOrBuildMiresEdgeInstance(options.miresEdgePopulation)
                : (isIronRetortVillage
                    ? this.getOrBuildIronRetortInstance(options.ironRetortPopulation)
                    : (isThornvaleVillage
                        ? this.getOrBuildThornvaleInstance(options.thornvalePopulation)
                        : this.getOrBuildCapitalInstance(options.capitalPopulation)));
            const stage = isMiresEdgeVillage
                ? resolveMiresEdgeStageByPopulation(capitalInstance.population)
                : (isIronRetortVillage
                    ? resolveIronRetortStageByPopulation(capitalInstance.population)
                    : (isThornvaleVillage
                        ? resolveThornvaleStageByPopulation(capitalInstance.population)
                        : resolveCapitalStageByPopulation(capitalInstance.population)));
            const entryDir = String(options.entryEdge || 'CENTER').toUpperCase();
            let spawnX = isMiresEdgeVillage
                ? (capitalInstance.waypoints?.OUTER_MIRE_GATE_WEST?.gx ?? (capitalInstance.cx - stage.outerWallRadius + 10))
                : (isIronRetortVillage
                    ? (capitalInstance.waypoints?.OUTER_RETORT_GATE_WEST?.gx ?? (capitalInstance.cx - stage.outerWallRadius + 10))
                    : (isThornvaleVillage
                        ? (capitalInstance.waypoints?.OUTER_BRIAR_GATE_WEST?.gx ?? (capitalInstance.cx - stage.outerWallRadius + 10))
                        : (capitalInstance.waypoints?.OUTER_BARBICAN_GATE?.gx ?? capitalInstance.cx)));
            let spawnY = isMiresEdgeVillage
                ? (capitalInstance.waypoints?.OUTER_MIRE_GATE_WEST?.gy ?? capitalInstance.cy)
                : (isIronRetortVillage
                    ? (capitalInstance.waypoints?.OUTER_RETORT_GATE_WEST?.gy ?? capitalInstance.cy)
                    : (isThornvaleVillage
                        ? (capitalInstance.waypoints?.OUTER_BRIAR_GATE_WEST?.gy ?? capitalInstance.cy)
                        : (capitalInstance.waypoints?.OUTER_BARBICAN_GATE?.gy ?? (capitalInstance.cy + stage.outerWallRadius - 12))));
            if (entryDir === 'NORTH') {
                spawnX = capitalInstance.cx;
                spawnY = capitalInstance.cy - (stage.outerWallRadius - 10);
            } else if (entryDir === 'SOUTH') {
                spawnX = capitalInstance.cx;
                spawnY = capitalInstance.cy + (stage.outerWallRadius - 10);
            } else if (entryDir === 'EAST') {
                spawnX = capitalInstance.cx + (stage.outerWallRadius - 10);
                spawnY = capitalInstance.cy;
            } else if (entryDir === 'WEST') {
                spawnX = capitalInstance.cx - (stage.outerWallRadius - 10);
                spawnY = capitalInstance.cy;
            }
            const camX = options.capitalCamX !== undefined ? Number(options.capitalCamX) : Math.max(0, Math.min(capitalInstance.size - gridW, spawnX - 20));
            const camY = options.capitalCamY !== undefined ? Number(options.capitalCamY) : Math.max(0, Math.min(capitalInstance.size - gridH, spawnY - 20));
            capitalSlice = isMiresEdgeVillage
                ? sliceMiresEdgeViewport20x20(capitalInstance, camX, camY, gridW, gridH)
                : (isIronRetortVillage
                    ? sliceIronRetortViewport20x20(capitalInstance, camX, camY, gridW, gridH)
                    : (isThornvaleVillage
                        ? sliceThornvaleViewport20x20(capitalInstance, camX, camY, gridW, gridH)
                        : sliceCapitalViewport20x20(capitalInstance, camX, camY, gridW, gridH)));
            grid = capitalSlice.grid;
            capitalSpawnCoords = {
                gx: Math.max(0, Math.min(gridW - 1, spawnX - capitalSlice.camX)),
                gy: Math.max(0, Math.min(gridH - 1, spawnY - capitalSlice.camY))
            };
            if (!capitalInstance?.isDestroyed && !grid.some(row => row.some(c => c.isCareersBoard || c.tileType === 'POSTER_BOARD'))) {
                const prefX = Math.max(1, Math.min(gridW - 2, capitalSpawnCoords.gx + 1));
                const prefY = Math.max(1, Math.min(gridH - 2, capitalSpawnCoords.gy - 1));
                const targetCell = (!grid[prefY]?.[prefX]?.solid ? grid[prefY]?.[prefX] : null)
                    || grid.flat().find(c => !c.solid && c.tileType !== 'BLUEPRINT_DOOR' && c.tileType !== 'BARBICAN_GATE');
                if (targetCell) {
                    targetCell.tileType = 'POSTER_BOARD';
                    targetCell.isCareersBoard = true;
                    targetCell.isVillageBlueprint = true;
                    targetCell.interiorLootCode = 'WANTED_POSTER';
                    targetCell.interactive = true;
                    targetCell.sightBlock = 0;
                    targetCell.label = `${anchoredSettlement.name} — Gatehouse Careers Board & Notice Pillar`;
                }
            }
        } else {
        // Step 1: Per-sector deterministic 8-tile-wide dual-carriageway road layout (4 lanes one way + 4 lanes opposite way)
        const wildLayoutVariant = wildernessSeed % 5; // 0: Winding EW 8-lane highway, 1: Winding NS 8-lane highway, 2: Diagonal ridge pass, 3: Sunken mire bend, 4: Deep canopy grove
        const getRoadLaneMeta = (gx, gy) => {
            if (isGreatLakeBasin && !anchoredSettlement) return null;
            if (settlementBlueprint) {
                const axis = settlementBlueprint.roadAxis || 'EW';
                if (axis === 'CROSS') {
                    if (gy >= 6 && gy <= 13) return { roadLaneGroup: gy <= 9 ? 'OUTBOUND_4_LANES' : 'INBOUND_4_LANES', laneDirection: gy <= 9 ? 'WEST' : 'EAST', laneIndex: gy <= 9 ? gy - 6 : gy - 10, roadWidthTiles: 8 };
                    if (gx >= 6 && gx <= 13) return { roadLaneGroup: gx <= 9 ? 'OUTBOUND_4_LANES' : 'INBOUND_4_LANES', laneDirection: gx <= 9 ? 'NORTH' : 'SOUTH', laneIndex: gx <= 9 ? gx - 6 : gx - 10, roadWidthTiles: 8 };
                    return null;
                }
                if (axis === 'NS') {
                    if (gx >= 6 && gx <= 13) return { roadLaneGroup: gx <= 9 ? 'OUTBOUND_4_LANES' : 'INBOUND_4_LANES', laneDirection: gx <= 9 ? 'NORTH' : 'SOUTH', laneIndex: gx <= 9 ? gx - 6 : gx - 10, roadWidthTiles: 8 };
                    return null;
                }
                if (axis === 'DIAG_NE') {
                    const diff = gy - (19 - gx);
                    if (diff >= -4 && diff <= 3) return { roadLaneGroup: diff < 0 ? 'OUTBOUND_4_LANES' : 'INBOUND_4_LANES', laneDirection: diff < 0 ? 'WEST' : 'EAST', laneIndex: diff < 0 ? diff + 4 : diff, roadWidthTiles: 8 };
                    return null;
                }
                if (axis === 'DIAG_NW') {
                    const diff = gy - gx;
                    if (diff >= -4 && diff <= 3) return { roadLaneGroup: diff < 0 ? 'OUTBOUND_4_LANES' : 'INBOUND_4_LANES', laneDirection: diff < 0 ? 'WEST' : 'EAST', laneIndex: diff < 0 ? diff + 4 : diff, roadWidthTiles: 8 };
                    return null;
                }
                if (gy >= 6 && gy <= 13) return { roadLaneGroup: gy <= 9 ? 'OUTBOUND_4_LANES' : 'INBOUND_4_LANES', laneDirection: gy <= 9 ? 'WEST' : 'EAST', laneIndex: gy <= 9 ? gy - 6 : gy - 10, roadWidthTiles: 8 };
                return null;
            }
            if (wildLayoutVariant === 0) {
                const ry = Math.max(5, Math.min(14, Math.round(10 + Math.sin((gx + (wildernessSeed % 19)) * 0.42) * 3)));
                const diff = gy - ry;
                if (diff >= -4 && diff <= 3) return { roadLaneGroup: diff < 0 ? 'OUTBOUND_4_LANES' : 'INBOUND_4_LANES', laneDirection: diff < 0 ? 'WEST' : 'EAST', laneIndex: diff < 0 ? diff + 4 : diff, roadWidthTiles: 8 };
                return null;
            }
            if (wildLayoutVariant === 1) {
                const rx = Math.max(5, Math.min(14, Math.round(10 + Math.cos((gy + (wildernessSeed % 23)) * 0.42) * 3)));
                const diff = gx - rx;
                if (diff >= -4 && diff <= 3) return { roadLaneGroup: diff < 0 ? 'OUTBOUND_4_LANES' : 'INBOUND_4_LANES', laneDirection: diff < 0 ? 'NORTH' : 'SOUTH', laneIndex: diff < 0 ? diff + 4 : diff, roadWidthTiles: 8 };
                return null;
            }
            if (wildLayoutVariant === 2) {
                const diagY = Math.max(5, Math.min(14, Math.round(5 + (gx * 0.5) + Math.sin((gx + (wildernessSeed % 11)) * 0.5))));
                const diff = gy - diagY;
                if (diff >= -4 && diff <= 3) return { roadLaneGroup: diff < 0 ? 'OUTBOUND_4_LANES' : 'INBOUND_4_LANES', laneDirection: diff < 0 ? 'WEST' : 'EAST', laneIndex: diff < 0 ? diff + 4 : diff, roadWidthTiles: 8 };
                return null;
            }
            if (wildLayoutVariant === 3) {
                const bendX = Math.max(5, Math.min(14, Math.round(14 - (gy * 0.45) + Math.cos((gy + (wildernessSeed % 13)) * 0.5))));
                const diff = gx - bendX;
                if (diff >= -4 && diff <= 3) return { roadLaneGroup: diff < 0 ? 'OUTBOUND_4_LANES' : 'INBOUND_4_LANES', laneDirection: diff < 0 ? 'NORTH' : 'SOUTH', laneIndex: diff < 0 ? diff + 4 : diff, roadWidthTiles: 8 };
                return null;
            }
            return null;
        };

        const monoX = settlementBlueprint?.monolithPos?.gx ?? 9;
        const monoY = settlementBlueprint?.monolithPos?.gy ?? 9;

        for (let gy = 0; gy < gridH; gy++) {
            const row = [];
            for (let gx = 0; gx < gridW; gx++) {
                // Central 2x2 Anchor-Stone Monolith ONLY in anchored settlement sectors!
                if (anchoredSettlement && (gx === monoX || gx === monoX + 1) && (gy === monoY || gy === monoY + 1)) {
                    const mono = VILLAGE_STRUCTURE_BY_CODE.anchor_stone_monolith;
                    row.push({
                        gx,
                        gy,
                        tileType: 'ANCHOR_STONE_MONOLITH',
                        groundColor: '#1c2230',
                        assetTile: '*',
                        assetId: 'anchor_stone_monolith',
                        structureCode: 'anchor_stone_monolith',
                        monolithQuadrant: { ox: gx - monoX, oy: gy - monoY },
                        neighborMask4Bit: 15,
                        isVillageBlueprint: true,
                        isRoadTile: false,
                        coverBonus: 60,
                        sightBlock: 1,
                        solid: true,
                        destructible: false,
                        interactive: true,
                        label: `${anchoredSettlement.name} — ${mono?.name || 'Anchor-Stone Monolith (2x2 Bedrock Tether)'}`,
                        color: mono?.color || '#3c424a',
                        accent: mono?.accent || '#38bdf8'
                    });
                    continue;
                }
                const isOuterUnanchoredBorder = anchoredSettlement && (gx <= 1 || gx >= gridW - 2 || gy <= 1 || gy >= gridH - 2);
                const tileSeed = (anchoredSettlement && !isOuterUnanchoredBorder) ? blueprintSeed : wildernessSeed;
                const wxTileNum = chunkSlice.camXNum + gx;
                const wyTileNum = chunkSlice.camYNum + gy;
                const bedrockOverride = this.chunkStreamManager.resolveAnchoredBedrockOverride(wxTileNum, wyTileNum);
                const chunkByte = chunkSlice.rows[gy][gx];
                const tile = this.getLocalTileAt(gx, gy, tileSeed, biome, {
                    isTerminusSector,
                    isGreatLakeBasin,
                    sectorX: sectorInfo.sx,
                    sectorY: sectorInfo.sy,
                    useChunkByte: Boolean(!anchoredSettlement && !settlementBlueprint && !bedrockOverride?.isAnchoredBedrock),
                    chunkByte: (anchoredSettlement || bedrockOverride?.zeroOcpEnforced) && chunkByte === CHUNK_TILE_BYTE.OCP_COVERT_CACHE
                        ? CHUNK_TILE_BYTE.OPEN_GROUND
                        : chunkByte
                });
                tile.gx = gx;
                tile.gy = gy;
                tile.isEdgeFogShimmer = Boolean(bedrockOverride?.isEdgeFogShimmer || isOuterUnanchoredBorder);
                tile.zeroOcpEnforced = Boolean(anchoredSettlement || bedrockOverride?.zeroOcpEnforced);
                const roadMeta = getRoadLaneMeta(gx, gy);
                if (roadMeta) {
                    const roadAsset = anchoredSettlement ? GRIMDARK_ASSET_BY_TILE.p : GRIMDARK_ASSET_BY_TILE.n;
                    tile.tileType = 'ROAD_PATH';
                    tile.groundColor = '#1c2230';
                    tile.assetTile = roadAsset?.tile || (anchoredSettlement ? 'p' : 'n');
                    tile.assetId = roadAsset?.id || 41;
                    tile.isRoadTile = true;
                    tile.roadLaneGroup = roadMeta.roadLaneGroup;
                    tile.laneDirection = roadMeta.laneDirection;
                    tile.laneIndex = roadMeta.laneIndex;
                    tile.roadWidthTiles = roadMeta.roadWidthTiles;
                    tile.solid = false;
                    tile.destructible = false;
                    tile.coverBonus = 0;
                    tile.label = anchoredSettlement
                        ? `${anchoredSettlement.name} — 8-Lane Causeway (${roadMeta.laneDirection} Lane ${roadMeta.laneIndex + 1}/4)`
                        : `8-Lane Inter-Village Road (${roadMeta.laneDirection} Lane ${roadMeta.laneIndex + 1}/4)`;
                }
                row.push(tile);
            }
            grid.push(row);
        }

        // Step 2: Navigable Hollow Multi-Tile Blueprints
        const stampHollowRoom = (x0, y0, w, h, roomTitle, structureCode, doorSide = 'SOUTH', customWallTile = 'B', customLoot = null) => {
            if (isGreatLakeBasin && !anchoredSettlement) return;
            const x1 = Math.min(gridW - 2, x0 + w - 1);
            const y1 = Math.min(gridH - 2, y0 + h - 1);
            const doorX = (doorSide === 'WEST') ? x0 : ((doorSide === 'EAST') ? x1 : Math.floor((x0 + x1) / 2));
            const doorY = (doorSide === 'NORTH') ? y0 : ((doorSide === 'SOUTH') ? y1 : Math.floor((y0 + y1) / 2));
            for (let ry = y0; ry <= y1; ry++) {
                for (let rx = x0; rx <= x1; rx++) {
                    if (anchoredSettlement && (rx === monoX || rx === monoX + 1) && (ry === monoY || ry === monoY + 1)) continue;
                    const isPerim = rx === x0 || rx === x1 || ry === y0 || ry === y1;
                    const isDoor = (rx === doorX && ry === doorY);
                    const cell = grid[ry]?.[rx];
                    if (!cell) continue;
                    cell.isVillageBlueprint = true;
                    cell.isRoadTile = false;
                    cell.groundColor = '#1c2230';
                    if (isDoor) {
                        const doorAsset = GRIMDARK_ASSET_BY_TILE.G || GRIMDARK_ASSET_BY_TILE.A;
                        cell.tileType = 'BLUEPRINT_DOOR';
                        cell.assetTile = '+';
                        cell.assetId = doorAsset?.id || 12;
                        cell.solid = false;
                        cell.destructible = false;
                        cell.interactive = true;
                        cell.coverBonus = 20;
                        cell.label = `${roomTitle} — Archway Threshold (+)`;
                        cell.color = '#fbbf24';
                        cell.accent = '#fde68a';
                    } else if (isPerim) {
                        const wallAsset = GRIMDARK_ASSET_BY_TILE[customWallTile] || GRIMDARK_ASSET_BY_TILE.B || GRIMDARK_ASSET_BY_TILE.W;
                        cell.tileType = 'BLUEPRINT_WALL';
                        cell.assetTile = wallAsset?.tile || 'B';
                        cell.assetId = wallAsset?.id || 4;
                        cell.structureCode = structureCode;
                        cell.solid = true;
                        cell.destructible = false;
                        cell.interactive = false;
                        cell.coverBonus = 50;
                        cell.sightBlock = 1;
                        cell.label = `${roomTitle} — Blueprint Perimeter Wall`;
                        cell.color = wallAsset?.color || '#334155';
                        cell.accent = wallAsset?.accent || '#64748b';
                    } else {
                        const floorAsset = GRIMDARK_ASSET_BY_TILE.o;
                        cell.tileType = 'BLUEPRINT_FLOOR';
                        cell.assetTile = 'o';
                        cell.assetId = floorAsset?.id || 40;
                        cell.solid = false;
                        cell.destructible = false;
                        cell.interactive = false;
                        cell.coverBonus = 10;
                        cell.sightBlock = 0;
                        cell.label = `${roomTitle} — Walkable Interior Sanctum Floor`;
                        cell.color = '#1c2230';
                        cell.accent = '#475569';
                    }
                }
            }
            const intX = Math.min(x1 - 1, x0 + 1);
            const intY = Math.min(y1 - 1, y0 + 1);
            if (grid[intY]?.[intX]) {
                const lootCode = customLoot || (structureCode === 'scribal_armory' ? 'WANTED_POSTER' : 'ASH_TONGUE_RUNE');
                grid[intY][intX].interiorLootCode = lootCode;
                grid[intY][intX].interactive = true;
                grid[intY][intX].label = `${roomTitle} — Interior ${lootCode}`;
            }
            // Guarantee the tile immediately outside the doorway (+) is walkable street/ground (no blocked doors across all 21 settlements!)
            const outX = doorSide === 'WEST' ? doorX - 1 : (doorSide === 'EAST' ? doorX + 1 : doorX);
            const outY = doorSide === 'NORTH' ? doorY - 1 : (doorSide === 'SOUTH' ? doorY + 1 : doorY);
            const outCell = grid[outY]?.[outX];
            if (outCell && outCell.solid && outCell.structureCode !== 'anchor_stone_monolith' && outCell.tileType !== 'BLUEPRINT_WALL') {
                const apronAsset = GRIMDARK_ASSET_BY_TILE.o || GRIMDARK_ASSET_BY_TILE.t;
                outCell.tileType = 'OPEN_GROUND';
                outCell.assetTile = apronAsset?.tile || 'o';
                outCell.assetId = apronAsset?.id || 40;
                outCell.solid = false;
                outCell.sightBlock = 0;
                outCell.coverBonus = 5;
                outCell.label = `${roomTitle} — Doorway Approach`;
            }
        };

        if (settlementBlueprint && Array.isArray(settlementBlueprint.rooms)) {
            settlementBlueprint.rooms.forEach(rm => {
                stampHollowRoom(
                    rm.x0,
                    rm.y0,
                    rm.w,
                    rm.h,
                    `${anchoredSettlement.name}: ${rm.title}`,
                    rm.code || 'scribal_armory',
                    rm.doorSide || 'SOUTH',
                    rm.wallTile || 'B',
                    rm.loot || null
                );
            });
            // Place a dedicated Village Careers Board & Notice Pillar in the Monolith Plaza
            const cbX = Math.max(1, monoX - 1);
            const cbY = Math.min(gridH - 2, monoY + 2);
            const cbCell = grid[cbY]?.[cbX];
            if (cbCell && cbCell.tileType !== 'BLUEPRINT_WALL' && cbCell.structureCode !== 'anchor_stone_monolith') {
                cbCell.tileType = 'POSTER_BOARD';
                cbCell.isCareersBoard = true;
                cbCell.isVillageBlueprint = true;
                cbCell.interiorLootCode = 'WANTED_POSTER';
                cbCell.interactive = true;
                cbCell.solid = false;
                cbCell.sightBlock = 0;
                cbCell.label = `${anchoredSettlement.name} — Village Careers Board & Notice Pillar`;
            }
        } else if (!isGreatLakeBasin && (wildernessSeed % 3 === 0)) {
            const rx0 = 2 + (wildernessSeed % 10);
            const ry0 = 2 + ((wildernessSeed >>> 4) % 10);
            const rw = 4 + (wildernessSeed % 2);
            const rh = 4 + ((wildernessSeed >>> 2) % 2);
            const rDoors = ['SOUTH', 'NORTH', 'EAST', 'WEST'];
            const rDoor = rDoors[(wildernessSeed >>> 6) % rDoors.length];
            stampHollowRoom(rx0, ry0, rw, rh, `Shift-Ruined Watch Outpost (${sectorInfo.code})`, 'runic_watchtower', rDoor, 'T', 'ASH_TONGUE_RUNE');
        }

        // Step 3: Compute 4-Bit Neighbor Autotile Mask (N=1, E=2, S=4, W=8) for walls & roads
        for (let gy = 0; gy < gridH; gy++) {
            for (let gx = 0; gx < gridW; gx++) {
                const c = grid[gy][gx];
                const sameKind = (nx, ny) => {
                    const nb = grid[ny]?.[nx];
                    if (!nb) return false;
                    if (c.tileType === 'BLUEPRINT_WALL' || c.tileType === 'BLUEPRINT_DOOR') {
                        return nb.tileType === 'BLUEPRINT_WALL' || nb.tileType === 'BLUEPRINT_DOOR';
                    }
                    if (c.isRoadTile) return Boolean(nb.isRoadTile || nb.tileType === 'BLUEPRINT_DOOR');
                    return nb.tileType === c.tileType;
                };
                let mask = 0;
                if (sameKind(gx, gy - 1)) mask |= 1; // N
                if (sameKind(gx + 1, gy)) mask |= 2; // E
                if (sameKind(gx, gy + 1)) mask |= 4; // S
                if (sameKind(gx - 1, gy)) mask |= 8; // W
                c.neighborMask4Bit = mask;
            }
        }
        } // end standard non-Capital sector generation

        // Step 4: Optional Fractal Cascade contiguous fracture overlay (25%-45% of tiles, preserving anchored structures)
        if (options.fractalCascadeActive) {
            let cascadeCount = 0;
            const targetCascadeTiles = Math.round(gridW * gridH * 0.30);
            for (let gy = 0; gy < gridH && cascadeCount < targetCascadeTiles; gy++) {
                for (let gx = 0; gx < gridW && cascadeCount < targetCascadeTiles; gx++) {
                    const c = grid[gy][gx];
                    if (c.isVillageBlueprint || c.structureCode === 'anchor_stone_monolith') continue;
                    if (Math.hypot(gx - 15, gy - 4) <= 7.5) {
                        c.isFractalCascadeZone = true;
                        c.groundColor = '#1a1025';
                        cascadeCount++;
                    }
                }
            }
        }

        const livingAgents = Array.from(AgentRosterManager.agents.values()).filter(a => a.alive && !a.trainingLocked).slice(0, 6);
        if (livingAgents.length === 0) {
            const fallback = Array.from(AgentRosterManager.agents.values())[0];
            if (fallback) livingAgents.push(fallback);
        }

        const entryEdge = String(options.entryEdge || 'CENTER').toUpperCase(); // 'NORTH' | 'SOUTH' | 'EAST' | 'WEST' | 'CENTER'
        const preserveGX = (options.entryGX !== undefined && options.entryGX !== null)
            ? Math.max(0, Math.min(gridW - 1, Math.round(Number(options.entryGX))))
            : null;
        const preserveGY = (options.entryGY !== undefined && options.entryGY !== null)
            ? Math.max(0, Math.min(gridH - 1, Math.round(Number(options.entryGY))))
            : null;

        // Exact Opposite-Edge Entry Mapping:
        // - Entering from SOUTH edge (after stepping North off y=0): lead unit spawns at y=19, preserving x
        // - Entering from NORTH edge (after stepping South off y=19): lead unit spawns at y=0, preserving x
        // - Entering from WEST edge (after stepping East off x=19): lead unit spawns at x=0, preserving y
        // - Entering from EAST edge (after stepping West off x=0): lead unit spawns at x=19, preserving y
        const findNearestWalkableCell = (prefX, prefY) => {
            const cx = Math.max(0, Math.min(gridW - 1, Math.round(prefX)));
            const cy = Math.max(0, Math.min(gridH - 1, Math.round(prefY)));
            if (!grid[cy]?.[cx]?.solid) return { dx: cx, dy: cy };
            for (let r = 1; r <= 5; r++) {
                for (let oy = -r; oy <= r; oy++) {
                    for (let ox = -r; ox <= r; ox++) {
                        const nx = cx + ox;
                        const ny = cy + oy;
                        if (nx >= 0 && nx < gridW && ny >= 0 && ny < gridH && !grid[ny]?.[nx]?.solid) {
                            return { dx: nx, dy: ny };
                        }
                    }
                }
            }
            return { dx: cx, dy: cy };
        };

        const leadBaseX = preserveGX !== null ? preserveGX : 20;
        const leadBaseY = preserveGY !== null ? preserveGY : 20;
        const maxC = gridW - 1;
        const maxR = gridH - 1;
        const edgeSpawnMap = {
            SOUTH: [
                { dx: leadBaseX, dy: maxR },
                { dx: Math.max(0, leadBaseX - 1), dy: maxR },
                { dx: Math.min(maxC, leadBaseX + 1), dy: maxR },
                { dx: leadBaseX, dy: maxR - 1 },
                { dx: Math.max(0, leadBaseX - 2), dy: maxR },
                { dx: Math.min(maxC, leadBaseX + 2), dy: maxR }
            ],
            NORTH: [
                { dx: leadBaseX, dy: 0 },
                { dx: Math.max(0, leadBaseX - 1), dy: 0 },
                { dx: Math.min(maxC, leadBaseX + 1), dy: 0 },
                { dx: leadBaseX, dy: 1 },
                { dx: Math.max(0, leadBaseX - 2), dy: 0 },
                { dx: Math.min(maxC, leadBaseX + 2), dy: 0 }
            ],
            WEST: [
                { dx: 0, dy: leadBaseY },
                { dx: 0, dy: Math.max(0, leadBaseY - 1) },
                { dx: 0, dy: Math.min(maxR, leadBaseY + 1) },
                { dx: 1, dy: leadBaseY },
                { dx: 0, dy: Math.max(0, leadBaseY - 2) },
                { dx: 0, dy: Math.min(maxR, leadBaseY + 2) }
            ],
            EAST: [
                { dx: maxC, dy: leadBaseY },
                { dx: maxC, dy: Math.max(0, leadBaseY - 1) },
                { dx: maxC, dy: Math.min(maxR, leadBaseY + 1) },
                { dx: maxC - 1, dy: leadBaseY },
                { dx: maxC, dy: Math.max(0, leadBaseY - 2) },
                { dx: maxC, dy: Math.min(maxR, leadBaseY + 2) }
            ],
            CENTER: [
                { dx: 10, dy: 15 },
                { dx: 12, dy: 16 },
                { dx: 8, dy: 14 },
                { dx: 14, dy: 15 },
                { dx: 9, dy: 13 },
                { dx: 11, dy: 16 }
            ]
        };
        const rawOffsets = (isCapitalMetropolis || isThornvaleVillage || isIronRetortVillage || isMiresEdgeVillage) && capitalSpawnCoords
            ? [
                { dx: capitalSpawnCoords.gx, dy: capitalSpawnCoords.gy },
                { dx: Math.max(0, capitalSpawnCoords.gx - 1), dy: capitalSpawnCoords.gy },
                { dx: Math.min(maxC, capitalSpawnCoords.gx + 1), dy: capitalSpawnCoords.gy },
                { dx: capitalSpawnCoords.gx, dy: Math.max(0, capitalSpawnCoords.gy - 1) },
                { dx: capitalSpawnCoords.gx, dy: Math.min(maxR, capitalSpawnCoords.gy + 1) },
                { dx: Math.max(0, capitalSpawnCoords.gx - 2), dy: capitalSpawnCoords.gy }
            ]
            : (edgeSpawnMap[entryEdge] || edgeSpawnMap.CENTER);
        const startOffsets = rawOffsets.map(pt => findNearestWalkableCell(pt.dx, pt.dy));

        const squadBlips = livingAgents.map((agt, idx) => {
            const pos = startOffsets[idx % startOffsets.length];
            const stealthSkill = Number(agt.skills?.stealth || 3);
            const survSkill = Number(agt.skills?.survival || 3);
            const martialSkill = Number(agt.skills?.meleeAtt || 3);
            const sightRadius = 20; // Full 40x40 unobscured viewport vision
            const defaultFacing = entryEdge === 'SOUTH' ? 'UP' : (entryEdge === 'NORTH' ? 'DOWN' : (entryEdge === 'WEST' ? 'RIGHT' : (entryEdge === 'EAST' ? 'LEFT' : 'UP')));
            return UniversalActorEngine.rollActorBirthrightAndStats({
                blipId: `blip_${agt.id}`,
                agentId: agt.id,
                name: agt.name,
                role: (agt.career?.id || 'scout').toUpperCase(),
                rank: agt.career?.rank || 'Operative',
                faction: agt.assignedHouseId || 'House Terminus',
                birthright: agt.birthright,
                inclinationId: agt.inclinationId,
                skills: agt.skills,
                ca13CarvingTier: agt.cultivation?.stage || agt.ca13CarvingTier || 0,
                knowledgeLedger: agt.knowledgeLedger,
                isPlayerSquad: true,
                isPlayer: true,
                unobstructedViewport: true,
                fovDegrees: 360,
                controlMode: 'DIRECT',
                gx: pos.dx,
                gy: pos.dy,
                facing: defaultFacing, // 'UP' | 'DOWN' | 'LEFT' | 'RIGHT'
                lastSlashAtMs: 0,
                color: '#00f0ff',
                ringColor: '#38bdf8',
                sightRadius,
                stealthActive: true,
                stealthRating: Math.min(98, Math.round(48 + stealthSkill * 7 + (grid[pos.dy]?.[pos.dx]?.coverBonus || 0) * 0.5)),
                combatPower: Math.round(18 + martialSkill * 6 + Number(agt.skills?.toughness || 3) * 4 + ((agt.cultivation?.stage || 0) * 8)),
                hp: agt.vitals?.hp || 100,
                maxHp: agt.vitals?.maxHp || 100,
                ap: 3,
                maxAp: 3,
                fatigue: 0,
                isCrouched: false,
                combatPosture: 'STANDING',
                hiddenInBush: false,
                movementSpeedMult: 1.0,
                equipment: { ...(agt.equipment || { weapon: null, armor: null, trinket: null }) },
                laborTools: { axe: true, pickaxe: true, sickle: true },
                laborState: null
            }, { seed: `${agt.id}::${agt.name}` });
        });

        const advTitles = [
            { title: 'Master Runic Artificer & Siphon-Engineer', specialty: 'RUNIC_ARTIFICER', bonusDesc: '+25% Runic Barrier Fuel efficiency & Tier IV Carving Lore' },
            { title: 'High-Born Cipher Seneschal', specialty: 'CIPHER_SENESCHAL', bonusDesc: '+2 Blackmail Fact Dossiers & Rival House Telemetry' },
            { title: 'Elder Ironbark Huntsman Captain', specialty: 'VANGUARD_CAPTAIN', bonusDesc: 'High Martial/Stealth Operative (+6.5 Combat Skills)' }
        ];
        const pickedAdv = advTitles[seed % advTitles.length];
        const enemyFaction = prey.faction || currentSettlement.house || 'House Cull';

        const enemyUnits = [
            {
                id: 'enemy_adv_1',
                name: `${enemyFaction} ${pickedAdv.title}`,
                faction: enemyFaction,
                role: pickedAdv.specialty,
                isAdvancedUnit: true,
                gx: 13,
                gy: 5,
                facing: 'DOWN',
                fovDegrees: VisionEngine.getActorFovDegrees({ role: pickedAdv.specialty }),
                sightRadius: 6,
                alertState: 'UNAWARE',
                detectedBlipIds: [],
                hp: 110,
                maxHp: 110,
                poise: 65,
                maxPoise: 100,
                power: 44,
                alertLevel: 15,
                intelGathered: false,
                subdued: false,
                kidnapped: false,
                alive: true,
                bonusDesc: pickedAdv.bonusDesc
            },
            {
                id: 'enemy_guard_1',
                name: `${enemyFaction} Outrider Halberdier`,
                faction: enemyFaction,
                role: 'ESCORT_WARDEN',
                isAdvancedUnit: false,
                gx: 11,
                gy: 7,
                facing: 'LEFT',
                fovDegrees: VisionEngine.getActorFovDegrees({ role: 'ESCORT_WARDEN' }),
                sightRadius: 5,
                alertState: 'UNAWARE',
                detectedBlipIds: [],
                hp: 85,
                maxHp: 85,
                poise: 70,
                maxPoise: 100,
                power: 32,
                alertLevel: 20,
                intelGathered: false,
                subdued: false,
                kidnapped: false,
                alive: true,
                bonusDesc: 'Standard Convoy Escort'
            },
            {
                id: 'enemy_guard_2',
                name: `${enemyFaction} Crossbow Sentinel`,
                faction: enemyFaction,
                role: 'CROSSBOW_SENTINEL',
                isAdvancedUnit: false,
                gx: 15,
                gy: 7,
                facing: 'RIGHT',
                fovDegrees: VisionEngine.getActorFovDegrees({ role: 'CROSSBOW_SENTINEL' }),
                sightRadius: 5,
                alertState: 'UNAWARE',
                detectedBlipIds: [],
                hp: 75,
                maxHp: 75,
                poise: 60,
                maxPoise: 100,
                power: 28,
                alertLevel: 20,
                intelGathered: false,
                subdued: false,
                kidnapped: false,
                alive: true,
                bonusDesc: 'Overwatch Ranged Escort'
            },
            {
                id: 'enemy_cache_1',
                name: `${prey.name || enemyFaction} Runic Supply & Resin Wagon`,
                faction: enemyFaction,
                role: 'SUPPLY_CACHE',
                isSupplyCache: true,
                isAdvancedUnit: false,
                gx: 13,
                gy: 6,
                hp: 100,
                maxHp: 100,
                poise: 100,
                maxPoise: 100,
                power: 10,
                lootFuel: prey.lootFuel || 12,
                lootRes: prey.lootRes || 16,
                raided: false,
                alive: true,
                bonusDesc: `+${prey.lootFuel || 12}u Barrier Fuel & +${prey.lootRes || 16}u Canonical Resources`
            },
            {
                id: 'breakable_urn_1',
                name: 'Cursed Runic Relic Urn',
                faction: 'Ancient Ruin',
                role: 'CURSED_URN',
                isBreakableUrn: true,
                isSupplyCache: false,
                isAdvancedUnit: false,
                gx: 9,
                gy: 11,
                hp: 30,
                maxHp: 30,
                poise: 20,
                maxPoise: 20,
                power: 0,
                lootFuel: 3,
                lootRes: 5,
                alive: true,
                bonusDesc: 'Shatter with 8-Bit Blade [SPACE] for +3u Fuel & +5u Resources'
            },
            {
                id: 'breakable_urn_2',
                name: 'Siphon-Resin Cask Urn',
                faction: 'Ancient Ruin',
                role: 'CURSED_URN',
                isBreakableUrn: true,
                isSupplyCache: false,
                isAdvancedUnit: false,
                gx: 12,
                gy: 9,
                hp: 30,
                maxHp: 30,
                poise: 20,
                maxPoise: 20,
                power: 0,
                lootFuel: 4,
                lootRes: 6,
                alive: true,
                bonusDesc: 'Shatter with 8-Bit Blade [SPACE] for +4u Fuel & +6u Resources'
            }
        ];

        const finalEnemyUnits = (isMiresEdgeVillage && capitalInstance?.isDestroyed)
            ? buildMiresEdgeHostilePacks(capitalInstance, capitalSlice?.camX || 0, capitalSlice?.camY || 0)
            : ((isIronRetortVillage && capitalInstance?.isDestroyed)
                ? buildIronRetortHostilePacks(capitalInstance, capitalSlice?.camX || 0, capitalSlice?.camY || 0)
                : ((isThornvaleVillage && capitalInstance?.isDestroyed)
                    ? buildThornvaleHostilePacks(capitalInstance, capitalSlice?.camX || 0, capitalSlice?.camY || 0)
                    : ((isCapitalMetropolis && capitalInstance?.isDestroyed)
                        ? buildCapitalHostilePacks(capitalInstance, capitalSlice?.camX || 0, capitalSlice?.camY || 0)
                        : enemyUnits)));

        const kidnapCheck = this.isKidnapUnlocked();
        if (!this.visitedSectors) this.visitedSectors = new Set();
        this.visitedSectors.add(`${sectorInfo.sx},${sectorInfo.sy}`);
        this.localTacticalMap = {
            active: true,
            seed,
            blueprintSeed,
            wildernessSeed,
            shiftEpoch,
            settlementId: anchoredSettlement ? Number(anchoredSettlement.id) : null,
            settlementName: anchoredSettlement?.name || null,
            settlementBlueprintId: settlementBlueprint?.id ?? null,
            isCapitalMetropolis,
            isThornvaleVillage,
            isIronRetortVillage,
            isMiresEdgeVillage,
            isVillageDestroyed: Boolean((isThornvaleVillage || isIronRetortVillage || isMiresEdgeVillage) && capitalInstance?.isDestroyed),
            isCapitalDestroyed: Boolean((isCapitalMetropolis || isThornvaleVillage || isIronRetortVillage || isMiresEdgeVillage) && capitalInstance?.isDestroyed),
            monolithStatus: capitalInstance?.monolithStatus || 'INTACT_BEDROCK_TETHER',
            thornvaleState: isThornvaleVillage ? { ...this.thornvaleState } : null,
            ironRetortState: isIronRetortVillage ? { ...this.ironRetortState } : null,
            miresEdgeState: isMiresEdgeVillage ? { ...this.miresEdgeState } : null,
            capitalState: isCapitalMetropolis ? { ...this.capitalState } : (isMiresEdgeVillage ? { ...this.miresEdgeState } : (isIronRetortVillage ? { ...this.ironRetortState } : (isThornvaleVillage ? { ...this.thornvaleState } : null))),
            capitalDestructionStats: capitalInstance?.destructionStats || null,
            capitalStageId: capitalInstance?.stageId || null,
            capitalPhase: capitalInstance?.phaseNumber || null,
            capitalSize: capitalInstance?.size || null,
            capitalPopulation: capitalInstance?.population || null,
            capitalCx: capitalInstance?.cx || null,
            capitalCy: capitalInstance?.cy || null,
            capitalCamX: capitalSlice?.camX ?? null,
            capitalCamY: capitalSlice?.camY ?? null,
            capitalWaypoints: capitalInstance?.waypoints || null,
            worldX: wx,
            worldY: wy,
            worldXBig: playerXBig,
            worldYBig: playerYBig,
            camXBig,
            camYBig,
            radialTelemetry,
            forestTotalTiles: FOREST_TOTAL_TILES,
            chunkStreamMeta: {
                chunkSize: 100,
                bufferWindow: '3x3',
                activeChunks: chunkSlice.activeChunks,
                evictedChunks: chunkSlice.evictedChunks,
                centerChunkX: chunkSlice.centerCx,
                centerChunkY: chunkSlice.centerCy
            },
            sectorX: sectorInfo.sx,
            sectorY: sectorInfo.sy,
            sectorCode: sectorInfo.code,
            entryEdge,
            sectorScaleMiles: '2.4 mi × 2.4 mi Immediate Tactical Sector (40×40 | 5.57T-Tile Forest Stream)',
            biome,
            targetEntityId: prey.id,
            targetName: prey.name || `${enemyFaction} Patrol`,
            enemyFaction,
            gridWidth: gridW,
            gridHeight: gridH,
            cameraOffsetX: Number(options.cameraOffsetX) || 0,
            cameraOffsetY: Number(options.cameraOffsetY) || 0,
            grid,
            squadBlips,
            selectedBlipId: squadBlips[0]?.blipId || null,
            squadMovementMode: options.squadMovementMode || this.localTacticalMap?.squadMovementMode || 'SINGLE', // 'SINGLE' | 'PAIR' | 'GROUP'
            pairPartnerBlipId: squadBlips[1]?.blipId || null,
            enemyUnits: finalEnemyUnits,
            exploredLocalCells: new Set(),
            intelLevel: 0,
            stealthIntact: true,
            kidnapUnlocked: kidnapCheck.unlocked,
            kidnapUnlockReason: kidnapCheck.reason,
            turn: 1,
            tacticalLogs: [
                `🎯🟦 [LOCAL TACTICAL SECTOR ${sectorInfo.code} INITIALIZED — SEED #${seed}] Squad entered at [${entryEdge} EDGE] of (${wx}, ${wy}) in [${biome.label}]. Deployed ${squadBlips.length} Cyan Blue Tracking Blips!`,
                `🧭📺 [NES ZELDA–STYLE SCREEN-FLIP TRAVERSAL] March any unit to the North, South, East, or West border (or tap the Sector Edge Transition buttons) to flip screens into the next adjacent 20×20 sector!`
            ]
        };

        RoutinePatrolEngine.spawnSectorActorsAndPatrols(this.localTacticalMap, settlementBlueprint, {
            worldHour: options.worldHour ?? this.localWorldHour ?? 10
        });
        CaravanLogisticsEngine.ensureInitialized(CampaignManager.settlements, (s, i, n) => this.getSettlementCoords(s, i, n));
        CaravanLogisticsEngine.spawnRoadTrafficOnGrid(this.localTacticalMap);
        GridInteractionEngine.syncWantedPostersOnGrid(this.localTacticalMap);
        const jur = this.localTacticalMap.enemyFaction || this.localTacticalMap.settlementName;
        const bEng = [rootScope.BountyEngine, rootScope.SovereignCrimeAndBountyEngine, rootScope._mobileBountyFallback]
            .find(e => e?.offenderRecords?.get?.(`${jur}::player`));
        const enfState = bEng?.getJurisdictionEnforcementState?.(jur, 'player');
        if (enfState?.isProbationarySupervision && this.localTacticalMap.settlementName) {
            const supGuards = (this.localTacticalMap.villageActors || []).filter(g => g.alive && g.isGuard).slice(0, 2);
            const leadB = this.localTacticalMap.squadBlips?.[0];
            this.localTacticalMap.probationMode = {
                active: true,
                jurisdiction: jur,
                heat: enfState.heat,
                supervisingGuardIds: supGuards.map(g => g.id)
            };
            supGuards.forEach(g => {
                g.alertState = 'SUPERVISING';
                g.pursuitMode = 'SUPERVISE_AND_FOLLOW';
                if (leadB) g.pursuitTarget = { gx: leadB.gx, gy: leadB.gy };
            });
            this.localTacticalMap.tacticalLogs.unshift(`👁️👮 [4★+ PROBATIONARY CORDON] ${jur} guards (${supGuards.length}) are shadowing your movements under SUPERVISE_AND_FOLLOW!`);
        }
        this.recomputeLocalFogOfWar();
        return {
            success: true,
            localTacticalMap: this.localTacticalMap,
            companionSyncPacket: this.exportCompanionSyncPacket()
        };
    },

    transitionToAdjacentSector(dirX = 0, dirY = 0, exitCoords = {}) {
        const stepX = Math.sign(Number(dirX) || 0);
        const stepY = Math.sign(Number(dirY) || 0);
        if (stepX === 0 && stepY === 0) return { success: false, transitioned: false, message: 'No sector transition direction specified.' };

        const sectorSpanPx = this.sectorCellSizePx || 100;
        const prevSector = this.getSectorCoords(this.partyX, this.partyY);
        const nextWorldX = Math.round((this.partyX || 2260) + stepX * sectorSpanPx);
        const nextWorldY = Math.round((this.partyY || 2180) + stepY * sectorSpanPx);

        const boundaryCheck = this.checkDuneHorizonBoundary(nextWorldX, nextWorldY);
        this.dunesPenetrationMiles = boundaryCheck.dunesOutwardMiles || 0;
        this.mustReturnMiles = boundaryCheck.mustReturnMiles || 0;

        const prevMode = this.localTacticalMap?.squadMovementMode || 'SINGLE';
        const leadBlip = (this.localTacticalMap?.squadBlips || []).find(b => b.blipId === this.localTacticalMap?.selectedBlipId)
            || (this.localTacticalMap?.squadBlips || [])[0]
            || null;
        const exitGX = (exitCoords.exitGX !== undefined && exitCoords.exitGX !== null)
            ? Number(exitCoords.exitGX)
            : (leadBlip?.gx ?? 10);
        const exitGY = (exitCoords.exitGY !== undefined && exitCoords.exitGY !== null)
            ? Number(exitCoords.exitGY)
            : (leadBlip?.gy ?? 10);

        const legMiles = this.computeMilesBetween(this.partyX, this.partyY, nextWorldX, nextWorldY);
        const legHours = this.computeTravelHoursForSegment(this.partyX, this.partyY, nextWorldX, nextWorldY);

        this.partyX = nextWorldX;
        this.partyY = nextWorldY;
        this.totalMilesMarched = Number(((this.totalMilesMarched || 0) + legMiles).toFixed(1));
        this.sectorsTraversedCount = (this.sectorsTraversedCount || 0) + 1;
        this.updateExploredArea(this.partyX, this.partyY, 260);
        this.distanceFromCampHours = this.computeReturnHoursFromCamp();

        const nextSector = this.getSectorCoords(this.partyX, this.partyY);
        if (!this.visitedSectors) this.visitedSectors = new Set();
        this.visitedSectors.add(`${nextSector.sx},${nextSector.sy}`);

        const nextBiome = this.getBiomeAt(this.partyX, this.partyY);
        this.movementTrail.push({ x: this.partyX, y: this.partyY, nodeId: this.partyNodeId, label: `${nextSector.code} (${nextBiome.label})` });
        if (this.movementTrail.length > 14) this.movementTrail.shift();

        const settlements = CampaignManager.getBedrockTelemetry({ allowTwentyFirst: ShadowInfluenceEngine.isEpitaphRevealed() }) || [];
        const nearbySettlement = settlements.find((s, idx) => {
            const sc = this.getSettlementCoords(s, idx, settlements.length || 20);
            return Math.hypot(sc.x - this.partyX, sc.y - this.partyY) <= 115;
        }) || null;
        if (nearbySettlement) {
            this.partyNodeId = Number(nearbySettlement.id);
            if (!CampaignManager.isSettlementInForestZone(nearbySettlement)) {
                CampaignManager.revealFogOfWarNode(nearbySettlement.name);
            }
        }

        let entryEdge = 'SOUTH';
        let exitDirLabel = 'NORTH';
        if (stepY < 0) { exitDirLabel = 'NORTH'; entryEdge = 'SOUTH'; }
        else if (stepY > 0) { exitDirLabel = 'SOUTH'; entryEdge = 'NORTH'; }
        else if (stepX > 0) { exitDirLabel = 'EAST'; entryEdge = 'WEST'; }
        else if (stepX < 0) { exitDirLabel = 'WEST'; entryEdge = 'EAST'; }

        ExpeditionEngine.tickExpeditionHours(Math.max(1, Math.min(4, legHours)));

        let supplyNote = '';
        if (this.sectorsTraversedCount % 3 === 0 && (this.suppliesDaysRemaining ?? 3) > 0) {
            this.suppliesDaysRemaining = Math.max(0, (this.suppliesDaysRemaining ?? 3) - 1);
            supplyNote = ` | ⛺ -1d Supply (${this.suppliesDaysRemaining}/${this.maxSuppliesDays}d left)`;
        }

        this.openLocalTacticalMap({
            worldX: this.partyX,
            worldY: this.partyY,
            entryEdge,
            entryGX: exitGX,
            entryGY: exitGY,
            squadMovementMode: prevMode
        });

        const bearing = this.getNavigationBearingToTarget();
        const settlementNote = nearbySettlement ? ` | 🏛️ ARRIVED AT SETTLEMENT SECTOR: [${nearbySettlement.name.toUpperCase()}]!` : '';
        const msg = `📺🧭 [NES ZELDA SECTOR SCREEN-FLIP: ${prevSector.code} ➔ ${nextSector.code} (${exitDirLabel})] Crossed ${exitDirLabel} border into [${nextBiome.label}] at (${this.partyX}, ${this.partyY}) (+${legMiles} mi, +${legHours}h | Entered at ${entryEdge} Edge | Compass to ${bearing.targetLabel}: ${bearing.cardinalDirection}, ${bearing.sectorHopsRemaining} sector[s] left${supplyNote})${settlementNote}`;

        if (this.localTacticalMap?.tacticalLogs) {
            this.localTacticalMap.tacticalLogs.unshift(msg);
            if (this.localTacticalMap.tacticalLogs.length > 20) this.localTacticalMap.tacticalLogs.pop();
        }
        this.overworldLogs.unshift(msg);
        if (this.overworldLogs.length > 25) this.overworldLogs.pop();

        return {
            success: true,
            transitioned: true,
            autoPanned: true,
            shifted: true,
            fromSector: prevSector.code,
            toSector: nextSector.code,
            exitDirection: exitDirLabel,
            entryEdge,
            worldX: this.partyX,
            worldY: this.partyY,
            legMiles,
            legHours,
            nearbySettlement: nearbySettlement?.name || null,
            bearing,
            localTacticalMap: this.localTacticalMap,
            message: msg
        };
    },

    closeLocalTacticalMap() {
        if (this.localTacticalMap) {
            this.localTacticalMap.active = false;
        }
        return { success: true, active: false };
    },

    getLocalTileAt(worldGX, worldGY, customSeed = null, customBiome = null, opts = {}) {
        const ltm = this.localTacticalMap;
        const seed = (customSeed !== null ? customSeed : (ltm?.seed || 245828856)) >>> 0;
        const biome = customBiome || ltm?.biome || { id: 'DENSE_FOREST', color: '#131822' };
        const isTerminus = Boolean(opts.isTerminusSector);
        const isGreatLake = Boolean(opts.isGreatLakeBasin);
        const secX = Number(opts.sectorX ?? ltm?.sectorX ?? 20);
        const secY = Number(opts.sectorY ?? ltm?.sectorY ?? 20);
        // Smooth per-sector cellular-automata macro noise (varied grove orientations, frequencies & clearings per sector seed)
        const freqX = 0.28 + ((seed % 19) * 0.018);
        const freqY = 0.28 + (((seed >>> 5) % 19) * 0.018);
        const phaseX = ((seed >>> 10) % 360) * 0.0174533 + (secX * 1.37);
        const phaseY = ((seed >>> 19) % 360) * 0.0174533 + (secY * 1.91);
        const skew = (((seed >>> 3) % 7) - 3) * 0.09;
        const macroN = (Math.sin((worldGX * freqX) + (worldGY * skew) + phaseX) + Math.cos((worldGY * freqY) - (worldGX * skew) + phaseY)) * 0.5;
        const cellHash = this.computeSectorSeedHash32(seed, worldGX + secX * 31, worldGY + secY * 37, (seed >>> 12) & 0xff);
        const microN = (cellHash % 10000) / 10000;
        let tileType = 'OPEN_GROUND';
        let assetTile = 't';
        let groundColor = '#131822'; // Pass 1: Muted dark forest turf
        let coverBonus = 0;
        let sightBlock = 0;

        if (opts.useChunkByte && opts.chunkByte !== undefined && !isGreatLake) {
            const cb = Number(opts.chunkByte);
            if (cb === CHUNK_TILE_BYTE.ENDLESS_DUNES) {
                tileType = 'ENDLESS_DUNES';
                assetTile = 't';
                groundColor = '#451a03';
                coverBonus = 10;
                sightBlock = 0;
            } else if (cb === CHUNK_TILE_BYTE.MOUNTAIN_TRAVERSABLE_PEAKS) {
                tileType = 'MOUNTAIN_TRAVERSABLE_PEAKS';
                assetTile = 'T';
                groundColor = '#0f172a';
                coverBonus = 55;
                sightBlock = 1;
            } else if (cb === CHUNK_TILE_BYTE.MOUNTAIN_FOOTHILL_SCREE) {
                tileType = microN > 0.42 ? 'MOUNTAIN_FOOTHILL_SCREE' : 'HIGH_RIDGE';
                assetTile = microN > 0.42 ? 'T' : 'q';
                groundColor = '#1e293b';
                coverBonus = 30;
                sightBlock = microN > 0.42 ? 1 : -1;
            } else if (cb === CHUNK_TILE_BYTE.BASALT_RUIN) {
                tileType = 'BASALT_RUIN';
                assetTile = isTerminus ? 'T' : 'S';
                groundColor = '#1c2230';
                coverBonus = 45;
                sightBlock = 1;
            } else if (cb === CHUNK_TILE_BYTE.DESTRUCTIBLE_PROP) {
                tileType = 'DESTRUCTIBLE_PROP';
                const breakableTiles = [';', '>', '[', '{', 'k'];
                assetTile = breakableTiles[Math.floor((microN * 991) % breakableTiles.length)];
                groundColor = '#18181b';
                coverBonus = 30;
                sightBlock = 0;
            } else if (cb === CHUNK_TILE_BYTE.MIST_BRUSH) {
                tileType = 'MIST_BRUSH';
                const mistTiles = ['m', 'r', '%'];
                assetTile = mistTiles[Math.floor((microN * 983) % mistTiles.length)];
                groundColor = '#131822';
                coverBonus = 35;
                sightBlock = 0;
            } else if (cb === CHUNK_TILE_BYTE.IRONBARK_CANOPY && biome.id !== 'OUTER_DUNES') {
                tileType = 'IRONBARK_CANOPY';
                const treeTiles = ['g', 'h', 's'];
                assetTile = treeTiles[Math.floor((microN * 977) % treeTiles.length)];
                groundColor = '#131822';
                coverBonus = 25;
                sightBlock = 0;
            } else if (cb === CHUNK_TILE_BYTE.HIGH_RIDGE) {
                tileType = 'HIGH_RIDGE';
                assetTile = 'q';
                groundColor = '#18181b';
                coverBonus = 20;
                sightBlock = -1;
            } else if (cb === CHUNK_TILE_BYTE.OCP_COVERT_CACHE) {
                tileType = 'DESTRUCTIBLE_PROP';
                assetTile = 'C';
                groundColor = '#18181b';
                coverBonus = 35;
                sightBlock = 0;
            } else {
                const groundTiles = ['o', 't'];
                assetTile = groundTiles[Math.floor((microN * 967) % groundTiles.length)];
                groundColor = assetTile === 'o' ? '#1c2230' : '#18181b';
            }
        } else if (!isGreatLake && macroN > 0.58 && microN > 0.72) {
            tileType = 'BASALT_RUIN';
            const ruinTiles = isTerminus ? ['T', 'B', 'G', 'W'] : ['T', 'S', 'V', '6', '!'];
            assetTile = ruinTiles[Math.floor((microN * 997) % ruinTiles.length)];
            groundColor = '#1c2230';
            coverBonus = 45;
            sightBlock = 1;
        } else if (!isGreatLake && microN > 0.88) {
            tileType = 'DESTRUCTIBLE_PROP';
            const breakableTiles = [';', '>', '[', '{', '}', 'k', 'l', '-'];
            assetTile = breakableTiles[Math.floor((microN * 991) % breakableTiles.length)];
            groundColor = '#18181b';
            coverBonus = 30;
            sightBlock = 0;
        } else if (macroN < -0.35 || isGreatLake) {
            tileType = 'MIST_BRUSH';
            const mistTiles = ['m', 'r', '%'];
            assetTile = mistTiles[Math.floor((microN * 983) % mistTiles.length)];
            groundColor = '#131822';
            coverBonus = 35;
            sightBlock = 0;
        } else if (macroN > 0.08 && biome.id !== 'OUTER_DUNES') {
            tileType = 'IRONBARK_CANOPY';
            const treeTiles = ['g', 'h', 's', 'k'];
            assetTile = treeTiles[Math.floor((microN * 977) % treeTiles.length)];
            groundColor = '#131822';
            coverBonus = 25;
            sightBlock = 0;
        } else if (isTerminus && microN < 0.14) {
            tileType = 'HIGH_RIDGE';
            const ridgeTiles = ['q', 'f', 'j'];
            assetTile = ridgeTiles[Math.floor((microN * 971) % ridgeTiles.length)];
            groundColor = '#18181b';
            coverBonus = 20;
            sightBlock = -1;
        } else {
            const groundTiles = ['o', 't'];
            assetTile = groundTiles[Math.floor((microN * 967) % groundTiles.length)];
            groundColor = assetTile === 'o' ? '#1c2230' : '#18181b';
        }

        const asset = GRIMDARK_ASSET_BY_TILE[assetTile] || GRIMDARK_ASSET_BY_TILE.t;
        const isBushTile = tileType === 'MIST_BRUSH' || tileType === 'SIPHON_VINE_BUSH' || assetTile === 'k';
        const isTreeTile = (tileType === 'IRONBARK_CANOPY' || tileType === 'IRONBARK_TREE') && !isBushTile;
        const isMountainPeak = tileType === 'MOUNTAIN_TRAVERSABLE_PEAKS';
        const isFoothill = tileType === 'MOUNTAIN_FOOTHILL_SCREE';
        const isEndlessDunes = tileType === 'ENDLESS_DUNES';
        const isWallTile = tileType === 'BASALT_RUIN' || tileType === 'CURTAIN_WALL' || tileType === 'BLUEPRINT_WALL' || tileType === 'ROWHOUSE_SOLID' || tileType === 'MONOLITH_2X2';
        const moveCost = isMountainPeak ? 3.5 : (isFoothill ? 2.0 : (isEndlessDunes ? 1.5 : (isBushTile ? 2.0 : 1.0)));
        const moveSpdMult = isMountainPeak ? 0.35 : (isFoothill ? 0.55 : (isEndlessDunes ? 0.65 : (isBushTile ? 0.5 : 1.0)));
        const isHarvestable = (tileType === 'IRONBARK_CANOPY' || tileType === 'DESTRUCTIBLE_PROP' || tileType === 'MIST_BRUSH');
        const harvestTool = tileType === 'IRONBARK_CANOPY' && !isBushTile
            ? 'axe'
            : (isBushTile ? 'sickle' : 'pickaxe');
        const harvestYieldResource = tileType === 'IRONBARK_CANOPY' && !isBushTile
            ? 'Ironbark Dust'
            : (isBushTile ? 'Siphon-Vine Cold Resin' : 'Basalt Fragments');
        const harvestSkillId = tileType === 'IRONBARK_CANOPY' && !isBushTile ? 'hunter' : (harvestTool === 'sickle' ? 'gatherer' : 'blacksmith');
        const harvestHitsMax = tileType === 'IRONBARK_CANOPY' && !isBushTile ? 4 : 3;
        return {
            gx: worldGX,
            gy: worldGY,
            tileType,
            groundColor,
            assetTile: asset?.tile || assetTile,
            assetId: asset?.id || 45,
            neighborMask4Bit: 0,
            isVillageBlueprint: false,
            isRoadTile: false,
            coverBonus,
            sightBlock,
            solid: Boolean(isTreeTile || isWallTile || (asset?.solid && tileType === 'HIGH_RIDGE')),
            isBush: isBushTile,
            movementCost: moveCost,
            movementSpeedMult: moveSpdMult,
            destructible: Boolean(asset?.destructible),
            interactive: Boolean(asset?.interactive || isHarvestable),
            harvestable: isHarvestable,
            harvestTool: isHarvestable ? harvestTool : null,
            harvestType: isHarvestable ? 'HARVEST_SWING' : null,
            harvestSkillId: isHarvestable ? harvestSkillId : null,
            harvestYieldResource: isHarvestable ? harvestYieldResource : null,
            harvestHitsMax: isHarvestable ? harvestHitsMax : 0,
            harvestHitsRemaining: isHarvestable ? harvestHitsMax : 0,
            label: asset ? `${asset.name} (${tileType.replace(/_/g, ' ')})` : 'Mossy Forest Floor',
            color: asset?.color || biome.color || '#131822',
            accent: asset?.accent || '#94a3b8'
        };
    },

    isLocalTilePureDeepWilderness(gx, gy) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.grid) return false;
        // 1% Deep-Wilderness Lost-Actor Rule: Strictly exclude any tile that contains a village blueprint,
        // contains a road/path tile, or is orthogonally/diagonally adjacent (8-way) to a village or road tile.
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const cell = ltm.grid?.[gy + dy]?.[gx + dx];
                if (!cell) continue;
                if (cell.isVillageBlueprint || cell.isRoadTile || cell.structureCode === 'anchor_stone_monolith' || cell.tileType === 'BLUEPRINT_WALL' || cell.tileType === 'BLUEPRINT_FLOOR' || cell.tileType === 'BLUEPRINT_DOOR' || cell.tileType === 'ROAD_PATH') {
                    return false;
                }
            }
        }
        return true;
    },

    parseBlueprintGridToLocalSector(asciiLines = []) {
        const rows = Array.isArray(asciiLines)
            ? asciiLines
            : String(asciiLines || '').replace(/\r\n/g, '\n').split('\n').filter(l => l.length > 0);
        if (rows.length === 0) return { success: false, message: 'Empty blueprint grid.' };
        const gridH = rows.length;
        const gridW = Math.max(...rows.map(r => r.length));
        const grid = [];
        for (let gy = 0; gy < gridH; gy++) {
            const row = [];
            for (let gx = 0; gx < gridW; gx++) {
                const ch = rows[gy]?.[gx] || 't';
                const asset = GRIMDARK_ASSET_BY_TILE[ch] || GRIMDARK_ASSET_BY_TILE.t;
                row.push({
                    gx,
                    gy,
                    tileType: asset?.solid ? 'BASALT_RUIN' : 'OPEN_GROUND',
                    assetTile: asset?.tile || ch,
                    assetId: asset?.id || 45,
                    coverBonus: asset?.solid ? 40 : 10,
                    sightBlock: asset?.solid ? 1 : 0,
                    solid: Boolean(asset?.solid),
                    destructible: Boolean(asset?.destructible),
                    interactive: Boolean(asset?.interactive),
                    label: asset?.name || 'Blueprint Floor',
                    color: asset?.color || '#18181b',
                    accent: asset?.accent || '#52525b'
                });
            }
            grid.push(row);
        }
        if (this.localTacticalMap) {
            this.localTacticalMap.grid = grid;
            this.localTacticalMap.gridWidth = gridW;
            this.localTacticalMap.gridHeight = gridH;
        }
        return { success: true, gridWidth: gridW, gridHeight: gridH, grid };
    },

    panLocalTacticalCamera(dxTiles = 0, dyTiles = 0, reason = 'MANUAL_SCROLL') {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const stepX = Math.round(Number(dxTiles) || 0);
        const stepY = Math.round(Number(dyTiles) || 0);
        if (stepX === 0 && stepY === 0) return { success: true, shifted: false };

        if (ltm.isCapitalMetropolis || ltm.isThornvaleVillage || ltm.isIronRetortVillage || ltm.isMiresEdgeVillage) {
            const capInst = ltm.isMiresEdgeVillage
                ? this.getOrBuildMiresEdgeInstance()
                : (ltm.isIronRetortVillage
                    ? this.getOrBuildIronRetortInstance()
                    : (ltm.isThornvaleVillage ? this.getOrBuildThornvaleInstance() : this.getOrBuildCapitalInstance()));
            const viewW = ltm.gridWidth || 40;
            const viewH = ltm.gridHeight || 40;
            const prevCamX = ltm.capitalCamX || 0;
            const prevCamY = ltm.capitalCamY || 0;
            const nextCamX = Math.max(0, Math.min(capInst.size - viewW, prevCamX + stepX));
            const nextCamY = Math.max(0, Math.min(capInst.size - viewH, prevCamY + stepY));
            const actualDX = nextCamX - prevCamX;
            const actualDY = nextCamY - prevCamY;
            const slice = ltm.isMiresEdgeVillage
                ? sliceMiresEdgeViewport20x20(capInst, nextCamX, nextCamY, viewW, viewH)
                : (ltm.isIronRetortVillage
                    ? sliceIronRetortViewport20x20(capInst, nextCamX, nextCamY, viewW, viewH)
                    : (ltm.isThornvaleVillage
                        ? sliceThornvaleViewport20x20(capInst, nextCamX, nextCamY, viewW, viewH)
                        : sliceCapitalViewport20x20(capInst, nextCamX, nextCamY, viewW, viewH)));
            ltm.capitalCamX = slice.camX;
            ltm.capitalCamY = slice.camY;
            ltm.grid = slice.grid;
            const nextExplored = new Set();
            (ltm.exploredLocalCells || new Set()).forEach(key => {
                const [ox, oy] = String(key).split(',').map(Number);
                const nx = ox - actualDX;
                const ny = oy - actualDY;
                if (nx >= 0 && nx < viewW && ny >= 0 && ny < viewH) nextExplored.add(`${nx},${ny}`);
            });
            ltm.exploredLocalCells = nextExplored;
            (ltm.squadBlips || []).forEach(b => {
                b.gx = Math.max(1, Math.min(viewW - 2, b.gx - actualDX));
                b.gy = Math.max(1, Math.min(viewH - 2, b.gy - actualDY));
            });
            this.recomputeLocalFogOfWar();
            const labelTag = ltm.isMiresEdgeVillage ? "MIRE'S EDGE LINK 3" : (ltm.isIronRetortVillage ? 'IRON RETORT LINK 2' : (ltm.isThornvaleVillage ? 'THORNVALE LINK 1' : 'CAPITAL'));
            const msg = `🏛️🟦 [${labelTag} VIEWPORT PANNED (${reason})] Sliced ${viewW}×${viewH} window at (${slice.camX}, ${slice.camY}) inside ${capInst.stageId} (${capInst.size}×${capInst.size}).`;
            ltm.tacticalLogs.unshift(msg);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
            return { success: true, shifted: (actualDX !== 0 || actualDY !== 0), capitalCamX: slice.camX, capitalCamY: slice.camY, message: msg };
        }

        ltm.cameraOffsetX = (ltm.cameraOffsetX || 0) + stepX;
        ltm.cameraOffsetY = (ltm.cameraOffsetY || 0) + stepY;
        const nextClamped = clampCoordsToWorldOuterRadius(
            toBigIntCoord(ltm.worldXBig ?? ltm.worldX ?? 2260) + BigInt(stepX),
            toBigIntCoord(ltm.worldYBig ?? ltm.worldY ?? 2180) + BigInt(stepY)
        );
        ltm.worldXBig = nextClamped.xBig;
        ltm.worldYBig = nextClamped.yBig;
        ltm.camXBig = ltm.worldXBig - 20n;
        ltm.camYBig = ltm.worldYBig - 20n;
        ltm.radialTelemetry = computeRadialTelemetry(ltm.worldXBig, ltm.worldYBig);
        ltm.worldX = Math.max(80, Math.min(3920, (ltm.worldX || this.partyX || 2260) + stepX * 3));
        ltm.worldY = Math.max(80, Math.min(3920, (ltm.worldY || this.partyY || 2180) + stepY * 3));
        this.partyX = ltm.worldX;
        this.partyY = ltm.worldY;
        let pSlice = null;
        if (this.chunkStreamManager) {
            pSlice = this.chunkStreamManager.sliceViewport40x40(ltm.camXBig, ltm.camYBig, ltm.gridWidth || 40, ltm.gridHeight || 40);
            ltm.chunkStreamMeta = {
                chunkSize: 100,
                bufferWindow: '3x3',
                activeChunks: pSlice.activeChunks,
                evictedChunks: pSlice.evictedChunks,
                centerChunkX: pSlice.centerCx,
                centerChunkY: pSlice.centerCy
            };
        }

        // Shift explored cell coordinates by (-stepX, -stepY) so newly exposed edge cells start unexplored!
        const nextExplored = new Set();
        (ltm.exploredLocalCells || new Set()).forEach(key => {
            const [ox, oy] = String(key).split(',').map(Number);
            const nx = ox - stepX;
            const ny = oy - stepY;
            if (nx >= 0 && nx < ltm.gridWidth && ny >= 0 && ny < ltm.gridHeight) {
                nextExplored.add(`${nx},${ny}`);
            }
        });
        ltm.exploredLocalCells = nextExplored;

        // Rebuild local viewport grid from continuous world tile coordinates
        const newGrid = [];
        for (let gy = 0; gy < ltm.gridHeight; gy++) {
            const row = [];
            for (let gx = 0; gx < ltm.gridWidth; gx++) {
                const cb = pSlice?.rows?.[gy]?.[gx];
                const tile = this.getLocalTileAt(gx + ltm.cameraOffsetX, gy + ltm.cameraOffsetY, null, null, {
                    useChunkByte: Boolean(cb !== undefined && ltm.settlementId === null),
                    chunkByte: cb
                });
                tile.gx = gx;
                tile.gy = gy;
                row.push(tile);
            }
            newGrid.push(row);
        }
        ltm.grid = newGrid;

        // Recenter squad blips & enemy contacts in the newly panned viewport frame
        (ltm.squadBlips || []).forEach(b => {
            b.gx = Math.max(2, Math.min(ltm.gridWidth - 3, b.gx - stepX));
            b.gy = Math.max(2, Math.min(ltm.gridHeight - 3, b.gy - stepY));
        });
        (ltm.enemyUnits || []).forEach(e => {
            e.gx = Math.max(1, Math.min(ltm.gridWidth - 2, e.gx - stepX));
            e.gy = Math.max(1, Math.min(ltm.gridHeight - 2, e.gy - stepY));
        });

        this.recomputeLocalFogOfWar();
        const msg = `🧭🟦 [SECTOR CAMERA PANNED & RECENTERED (${reason})] Shifted local tactical viewport by (${stepX >= 0 ? `+${stepX}` : stepX}, ${stepY >= 0 ? `+${stepY}` : stepY}) tiles to World Coord (${ltm.worldX}, ${ltm.worldY}) — fresh uncharted horizon exposed!`;
        ltm.tacticalLogs.unshift(msg);
        if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        return {
            success: true,
            shifted: true,
            cameraOffsetX: ltm.cameraOffsetX,
            cameraOffsetY: ltm.cameraOffsetY,
            worldX: ltm.worldX,
            worldY: ltm.worldY,
            message: msg
        };
    },

    recomputeLocalFogOfWar() {
        const ltm = this.localTacticalMap;
        if (!ltm) return { liveSightCount: 0, enemyDetections: [] };
        return VisionEngine.evaluateSectorVision(ltm);
    },

    isLocalCellInLiveSight(gx, gy) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.squadBlips) return false;
        if (ltm.liveSightCells instanceof Set) {
            return ltm.liveSightCells.has(`${gx},${gy}`);
        }
        return ltm.squadBlips.some(blip => VisionEngine.isCellInActorVisionCone(blip, gx, gy, ltm.grid).visible);
    },

    isLocalCellInEnemySight(gx, gy) {
        const ltm = this.localTacticalMap;
        if (!ltm) return false;
        if (ltm.enemyVisionCells instanceof Set) {
            return ltm.enemyVisionCells.has(`${gx},${gy}`);
        }
        return false;
    },

    setLocalBlipFacing(direction = 'UP', blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        if (!blip) return { success: false, message: 'No squad blip available.' };
        blip.facing = VisionEngine.normalizeFacing(direction);
        const visRes = this.recomputeLocalFogOfWar();
        return {
            success: true,
            blip,
            facing: blip.facing,
            liveSightCount: visRes?.liveSightCount || 0,
            message: `👁️🟦 [${blip.name} TURNED ${blip.facing}] Vision cone oriented ${blip.facing} (${blip.fovDegrees || 120}° FOV | ${blip.visibleCellsCount || 0} tiles visible).`
        };
    },

    tickLocalRoutinesAndPatrols(steps = 1, advanceHours = 0) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const res = RoutinePatrolEngine.stepSectorActorsAndPatrols(ltm, { steps, advanceHours });
        this.localWorldHour = res.worldHour;
        const hh = String(Math.floor(res.worldHour || 0)).padStart(2, '0');
        const guardAlertNote = res.guardBountySightings?.length > 0
            ? ` 🚨 [GUARD WARRANT SIGHTING: ${res.guardBountySightings.map(s => `${s.guardName} (${s.pursuitTier})`).join(', ')}]`
            : '';
        const msg = `${res.phase?.icon || '⏰'} [${hh}:00 ${res.phase?.label || 'ROUTINE'}] ${res.movedCount} actor(s) advanced patrol & daily routines (${(ltm.villageActors || []).length} village actors active).${guardAlertNote}`;
        if (advanceHours !== 0 || guardAlertNote) {
            ltm.tacticalLogs.unshift(msg);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return {
            success: true,
            ...res,
            message: msg
        };
    },

    setLocalWorldHour(hour = 10, steps = 4) {
        this.localWorldHour = ((Math.floor(Number(hour) || 0) % 24) + 24) % 24;
        if (this.localTacticalMap) {
            this.localTacticalMap.worldHour = this.localWorldHour;
            return this.tickLocalRoutinesAndPatrols(steps, 0);
        }
        return { success: true, worldHour: this.localWorldHour, phase: RoutinePatrolEngine.getRoutinePhaseForHour(this.localWorldHour) };
    },

    interactAtLocalBlip(options = {}, blipId = null) {
        if (!this.localTacticalMap || !this.localTacticalMap.active) {
            this.openLocalTacticalMap({ worldX: this.partyX, worldY: this.partyY });
        }
        const ltm = this.localTacticalMap;
        if (!ltm) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        if (!blip) return { success: false, message: 'No squad blip selected.' };

        const res = GridInteractionEngine.interactAtLocalBlip(ltm, blip, options);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    toggleLocalFocusMode(blipId = null) {
        if (!this.localTacticalMap || !this.localTacticalMap.active) {
            this.openLocalTacticalMap({ worldX: this.partyX, worldY: this.partyY });
        }
        const ltm = this.localTacticalMap;
        if (!ltm) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        if (!blip) return { success: false, message: 'No squad blip selected.' };

        const res = GridInteractionEngine.toggleLocalFocusMode(ltm, blip);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    commitLocalCrime(crimeType = 'PILFER_SUPPLY', heatAdded = 80, blipId = null, options = {}) {
        if (!this.localTacticalMap || !this.localTacticalMap.active) {
            this.openLocalTacticalMap({ worldX: this.partyX, worldY: this.partyY });
        }
        const ltm = this.localTacticalMap;
        if (!ltm) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        if (!blip) return { success: false, message: 'No squad blip selected.' };

        const res = GridInteractionEngine.commitLocalCrime(ltm, blip, { crimeType, heatAdded });
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        if (res?.remandToTerminusQuarry && !options.skipAutoRemand) {
            const prisonRes = this.sendToTerminusPrisonQuarry({
                jurisdiction: ltm.enemyFaction || ltm.settlementName,
                heat: res.currentHeat
            });
            return { ...res, prisonQuarry: prisonRes.localTacticalMap };
        }
        return res;
    },

    equipBlipGear(itemOrId = null, slotId = null, blipId = null) {
        const ltm = this.localTacticalMap;
        const id = blipId || ltm?.selectedBlipId;
        const blip = ltm
            ? ((ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0])
            : null;
        const targetAgentId = blip?.agentId || Array.from(AgentRosterManager.agents.keys())[0];
        let res = { success: false, message: 'No squad unit available.' };
        if (targetAgentId && AgentRosterManager.agents.has(targetAgentId)) {
            res = AgentRosterManager.equipItem(targetAgentId, slotId, itemOrId);
        } else if (blip) {
            const item = typeof itemOrId === 'string' ? SQUAD_ARMORY_CATALOG[itemOrId] : itemOrId;
            const slot = slotId || item?.slot || 'armor';
            blip.equipment = blip.equipment || { weapon: null, armor: null, trinket: null };
            blip.equipment[slot] = item ? { ...item, slot } : null;
            res = { success: true, item: blip.equipment[slot], slot, message: item ? `🛡️ Equipped [${item.name}] on ${blip.name}.` : `Unequipped ${slot} on ${blip.name}.` };
        }
        if (ltm && res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    forgeAndEquipProceduralGear(opts = {}, blipId = null) {
        const forged = ProceduralGearSpriteGenerator.generateProceduralGearItem(opts);
        return this.equipBlipGear(forged, forged.slot, blipId);
    },

    getGridHudSummary() {
        return GridInteractionEngine.getGridHudSummary(this.localTacticalMap);
    },

    startLocalHarvest(targetGX = null, targetGY = null, blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        const res = GridInteractionEngine.startLocalHarvest(ltm, blip, targetGX, targetGY);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    tickLocalLaborSwing(blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        const res = GridInteractionEngine.executeSingleLaborSwing(ltm, blip);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    restLocalSquad() {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const res = GridInteractionEngine.restLocalSquad(ltm);
        this.tickLocalRoutinesAndPatrols(2, 1);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    resolveContractHunterAmbush(options = {}, blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        const res = GridInteractionEngine.resolveContractHunterAmbush(ltm, blip, options);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    resolveGuardIntercept(choice = 'PAY_FINE', blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        const res = GridInteractionEngine.resolveGuardIntercept(ltm, blip, choice);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        if (res?.remandToTerminusQuarry) {
            const prisonRes = this.sendToTerminusPrisonQuarry({
                jurisdiction: res.jurisdiction,
                heat: res.heat
            });
            return { ...res, prisonQuarry: prisonRes.localTacticalMap };
        }
        return res;
    },

    sendToTerminusPrisonQuarry(opts = {}) {
        const prev = this.localTacticalMap;
        const previousLocation = opts.previousLocation || {
            worldX: prev?.worldX ?? this.partyX ?? 2260,
            worldY: prev?.worldY ?? this.partyY ?? 2180,
            settlementName: prev?.settlementName || 'Oakhaven'
        };
        const quarryMap = PrisonQuarryEngine.buildPrisonQuarryTacticalMap({
            previousLocation,
            jurisdiction: opts.jurisdiction || prev?.enemyFaction || prev?.settlementName || 'House Oakheart',
            heat: opts.heat || 420,
            squadBlips: prev?.squadBlips || [],
            worldHour: prev?.worldHour ?? this.localWorldHour ?? 12
        });
        this.localTacticalMap = quarryMap;
        this.recomputeLocalFogOfWar();
        return {
            success: true,
            localTacticalMap: quarryMap,
            message: quarryMap.tacticalLogs[0]
        };
    },

    resolvePrisonCotChoice(choice = 'SERVE_SENTENCE', blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.isPrisonQuarry) return { success: false, message: 'Not currently inside Prison Quarry.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        const res = PrisonQuarryEngine.interactPrisonCot(ltm, blip, choice);
        if (res?.released && res.returnLocation) {
            this.openLocalTacticalMap({
                worldX: res.returnLocation.worldX,
                worldY: res.returnLocation.worldY
            });
            this.localTacticalMap.tacticalLogs.unshift(res.message);
        } else if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
        }
        return res;
    },

    attemptPrisonQuarryEscape(opts = {}, blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.isPrisonQuarry) return { success: false, message: 'Not currently inside Prison Quarry.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        const res = PrisonQuarryEngine.attemptQuarryLockpickEscape(ltm, blip, opts);
        if (res?.released && res.returnLocation) {
            this.openLocalTacticalMap({
                worldX: res.returnLocation.worldX,
                worldY: res.returnLocation.worldY
            });
            this.localTacticalMap.tacticalLogs.unshift(res.message);
        } else if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
        }
        return res;
    },

    toggleBlipControlMode(blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const res = GridInteractionEngine.toggleBlipControlMode(ltm, blipId);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    openLocalFollowerRiftModal() {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        return GridInteractionEngine.openLocalFollowerRiftModal(ltm);
    },

    closeLocalFollowerRiftModal() {
        return GridInteractionEngine.closeLocalFollowerRiftModal(this.localTacticalMap);
    },

    recruitLocalRiftFollower(followerId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const res = GridInteractionEngine.recruitLocalRiftFollower(ltm, followerId);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        this.recomputeLocalFogOfWar();
        return res;
    },

    tradeWithLocalCaravan(caravanId = null, opts = {}) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const res = CaravanLogisticsEngine.tradeWithCaravan(caravanId || (ltm.roadTrafficActors || []).find(a => a.alive && a.isMerchantCaravan)?.sourceCaravanId, opts);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    assaultLocalCaravan(caravanId = null, blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        const targetActor = (ltm.roadTrafficActors || []).find(a => a.alive && a.isMerchantCaravan && (!caravanId || a.id === caravanId || a.sourceCaravanId === caravanId));
        if (targetActor) targetActor.alive = false;
        const res = CaravanLogisticsEngine.assaultCaravan(caravanId || targetActor?.sourceCaravanId, { name: blip?.name || 'Highway Raider', isPlayer: true });
        if (res?.success && blip) {
            GridInteractionEngine.commitLocalCrime(ltm, blip, { crimeType: 'HIGHWAY_CARAVAN_ASSAULT', heatAdded: 150 });
        }
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    openLocalCareersBoardModal(blipId = null) {
        if (!this.localTacticalMap || !this.localTacticalMap.active) {
            this.openLocalTacticalMap({ worldX: this.partyX, worldY: this.partyY });
        }
        const ltm = this.localTacticalMap;
        if (!ltm) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        return GridInteractionEngine.openLocalCareersBoardModal(ltm, blip);
    },

    closeLocalCareersBoardModal() {
        return GridInteractionEngine.closeLocalCareersBoardModal(this.localTacticalMap);
    },

    selectLocalBoardCareer(careerId = 'hunter', blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        const res = GridInteractionEngine.selectLocalBoardCareer(ltm, blip, careerId);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    runLocalSunsetScribeAudit() {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const res = GridInteractionEngine.runSunsetScribeAudit(ltm);
        if (res?.ok) {
            const msg = `🌅📜 [NIGHTLY SCRIBE SUNSET AUDIT -> ${res.auditOutcome}] Counted ${res.countedAtSunset} poster(s) at dusk; replenished ${res.replenishedPostersCount} poster(s) (Heat Checkpoint: ${res.recoveredHeat}).`;
            ltm.tacticalLogs.unshift(msg);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
            return { success: true, ...res, message: msg };
        }
        return { success: false, ...res, message: res?.reason || 'No active warrants for Sunset Scribe Audit.' };
    },

    useLocalOutfitChangeConcession(newOutfit = 'ASHEN_TRAVELER_DISGUISE', blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        const res = GridInteractionEngine.useLocalOutfitChangeConcession(ltm, blip, newOutfit);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return { success: Boolean(res?.ok), ...res };
    },

    openLocalTrainerModal(blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const blip = (ltm.squadBlips || []).find(b => b.blipId === (blipId || ltm.selectedBlipId)) || (ltm.squadBlips || [])[0];
        return GridInteractionEngine.openLocalTrainerModal(ltm, blip);
    },

    closeLocalTrainerModal() {
        return GridInteractionEngine.closeLocalTrainerModal(this.localTacticalMap);
    },

    trainDisciplineAtCurrentVillage(disciplineId = 'evasive_footwork_skirmish', pointsRequested = 25, blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const blip = (ltm.squadBlips || []).find(b => b.blipId === (blipId || ltm.selectedBlipId)) || (ltm.squadBlips || [])[0];
        const res = GridInteractionEngine.trainDisciplineAtCurrentVillage(ltm, blip, disciplineId, pointsRequested);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    applyFieldCrucibleBreakthrough(disciplineId = 'evasive_footwork_skirmish', crucibleLabel = 'Fractal Cascade / Hunter Crucible', gain = 15, blipId = null) {
        const ltm = this.localTacticalMap;
        const blip = ltm ? ((ltm.squadBlips || []).find(b => b.blipId === (blipId || ltm.selectedBlipId)) || (ltm.squadBlips || [])[0]) : null;
        const res = GridInteractionEngine.applyFieldCrucibleBreakthrough(ltm, blip, disciplineId, crucibleLabel, gain);
        if (ltm && res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    openLocalGuildBoardModal() {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        return GridInteractionEngine.openLocalGuildBoardModal(ltm);
    },

    closeLocalGuildBoardModal() {
        return GridInteractionEngine.closeLocalGuildBoardModal(this.localTacticalMap);
    },

    executeLocalGuildContract(questId, blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const blip = (ltm.squadBlips || []).find(b => b.blipId === (blipId || ltm.selectedBlipId)) || (ltm.squadBlips || [])[0];
        const res = GridInteractionEngine.executeLocalGuildContract(ltm, blip, questId);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    openLocalTruthVaultModal() {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        return GridInteractionEngine.openLocalTruthVaultModal(ltm);
    },

    closeLocalTruthVaultModal() {
        return GridInteractionEngine.closeLocalTruthVaultModal(this.localTacticalMap);
    },

    resolveLocalFactDossier(factId, verb = 'ARCHIVE') {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const res = GridInteractionEngine.resolveLocalFactDossier(ltm, factId, verb);
        if (res?.message) {
            ltm.tacticalLogs.unshift(res.message);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        }
        return res;
    },

    selectLocalBlip(blipId) {
        const ltm = this.localTacticalMap;
        if (!ltm) return { success: false, message: 'No active local tactical map.' };
        const found = ltm.squadBlips.find(b => b.blipId === blipId || b.agentId === blipId);
        if (!found) return { success: false, message: `Blip ${blipId} not found.` };
        if (ltm.squadMovementMode === 'PAIR' && ltm.selectedBlipId && ltm.selectedBlipId !== found.blipId) {
            ltm.pairPartnerBlipId = ltm.selectedBlipId;
        }
        ltm.selectedBlipId = found.blipId;
        return {
            success: true,
            selectedBlip: found,
            squadMovementMode: ltm.squadMovementMode || 'SINGLE',
            pairPartnerBlipId: ltm.pairPartnerBlipId || null,
            message: `🟦 Selected Cyan Blip: [${found.name}] (${found.rank} ${found.role} | Formation: ${ltm.squadMovementMode || 'SINGLE'}) at Grid (${found.gx}, ${found.gy}) | Sight Radius: ${found.sightRadius} tiles | Stealth: ${found.stealthActive ? `ACTIVE (${found.stealthRating}%)` : 'OFF'}.`
        };
    },

    setSquadMovementMode(mode = 'SINGLE') {
        const normalized = ['SINGLE', 'PAIR', 'GROUP'].includes(String(mode || '').toUpperCase())
            ? String(mode).toUpperCase()
            : 'SINGLE';
        if (!this.localTacticalMap || !this.localTacticalMap.active) {
            this.openLocalTacticalMap({ worldX: this.partyX, worldY: this.partyY, squadMovementMode: normalized });
        }
        const ltm = this.localTacticalMap;
        if (!ltm) return { success: false, message: 'No active local tactical map.' };
        ltm.squadMovementMode = normalized;
        if (normalized === 'PAIR' && (ltm.squadBlips || []).length > 1) {
            const leadId = ltm.selectedBlipId || ltm.squadBlips[0].blipId;
            if (!ltm.pairPartnerBlipId || ltm.pairPartnerBlipId === leadId) {
                const partner = ltm.squadBlips.find(b => b.blipId !== leadId) || ltm.squadBlips[0];
                ltm.pairPartnerBlipId = partner?.blipId || null;
            }
        }
        const descMap = {
            SINGLE: '1️⃣ SINGLE UNIT MANEUVER (Precision solo scouting & stealth flanking)',
            PAIR: '2️⃣ TACTICAL PAIR MANEUVER (2-unit buddy-team bounding overwatch)',
            GROUP: '👥 FULL SQUAD GROUP MANEUVER (Coordinated wedge formation march)'
        };
        const msg = `🧭🟦 [SQUAD MOVEMENT COMMAND -> ${normalized}] Set local tactical formation to ${descMap[normalized]}. Click any ASCII sector tile to maneuver!`;
        ltm.tacticalLogs.unshift(msg);
        if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        return {
            success: true,
            squadMovementMode: normalized,
            selectedBlipId: ltm.selectedBlipId,
            pairPartnerBlipId: ltm.pairPartnerBlipId,
            message: msg
        };
    },

    toggleLocalBlipStealth(blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm) return { success: false, message: 'No active local tactical map.' };
        const targetId = blipId || ltm.selectedBlipId;
        const blip = ltm.squadBlips.find(b => b.blipId === targetId || b.agentId === targetId) || ltm.squadBlips[0];
        if (!blip) return { success: false, message: 'No squad blip available.' };

        blip.stealthActive = !blip.stealthActive;
        const tile = ltm.grid?.[blip.gy]?.[blip.gx];
        const agt = AgentRosterManager.agents.get(blip.agentId);
        const stealthSkill = Number(agt?.skills?.stealth || 3);
        blip.stealthRating = blip.stealthActive
            ? Math.min(99, Math.round(52 + stealthSkill * 7 + (tile?.coverBonus || 0) * 0.6))
            : Math.max(15, Math.round(22 + (tile?.coverBonus || 0) * 0.3));

        const msg = `🥷🟦 [CYAN BLIP STEALTH ${blip.stealthActive ? 'ENGAGED' : 'DISENGAGED'}] ${blip.name} at (${blip.gx}, ${blip.gy}) [${tile?.label || 'Open Ground'}] -> Concealment Rating: ${blip.stealthRating}%.`;
        ltm.tacticalLogs.unshift(msg);
        if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        return { success: true, blip, stealthActive: blip.stealthActive, stealthRating: blip.stealthRating, message: msg };
    },

    toggleLocalCrouch(blipId = null) {
        const ltm = this.localTacticalMap;
        if (!ltm || !ltm.active) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const lead = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        if (!lead) return { success: false, message: 'No squad blip available.' };

        const nextCrouch = !Boolean(lead.isCrouched);
        const posture = nextCrouch ? 'CROUCH_STEALTH' : 'STANDING';

        const syncedFollowers = [];
        (ltm.squadBlips || []).forEach(b => {
            b.isCrouched = nextCrouch;
            b.combatPosture = posture;
            if (nextCrouch) b.stealthActive = true;
            const c = ltm.grid?.[b.gy]?.[b.gx];
            const inBush = Boolean(c && (c.isBush || c.tileType === 'MIST_BRUSH' || c.tileType === 'SIPHON_VINE_BUSH' || c.assetTile === 'k'));
            b.hiddenInBush = Boolean(nextCrouch && inBush);
            if (b.blipId !== lead.blipId) syncedFollowers.push(b.blipId);
        });

        this.recomputeLocalFogOfWar();
        const bushNote = lead.hiddenInBush ? ' 🌿 [SPRITE CONCEALED IN BUSH]' : '';
        const msg = `🧎‍♂️🥷 [SQUAD POSTURE -> ${posture}] ${lead.name} & ${syncedFollowers.length} follower(s) matched posture.${bushNote}`;
        ltm.tacticalLogs.unshift(msg);
        if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        return {
            success: true,
            isCrouched: nextCrouch,
            combatPosture: posture,
            hiddenInBush: lead.hiddenInBush,
            syncedFollowers,
            message: msg
        };
    },

    toggleCrouch(blipId = null) {
        return this.toggleLocalCrouch(blipId);
    },

    moveLocalBlip(blipId = null, targetGX = 10, targetGY = 10, modeOverride = null, options = {}) {
        const ltm = this.localTacticalMap;
        if (!ltm) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = ltm.squadBlips.find(b => b.blipId === id || b.agentId === id) || ltm.squadBlips[0];
        if (!blip) return { success: false, message: 'No squad blip selected.' };

        const rawTargetX = Math.round(Number(targetGX) || 0);
        const rawTargetY = Math.round(Number(targetGY) || 0);
        const startGX = blip.gx;
        const startGY = blip.gy;
        let gx = Math.max(0, Math.min(ltm.gridWidth - 1, rawTargetX));
        let gy = Math.max(0, Math.min(ltm.gridHeight - 1, rawTargetY));
        const rawDx = rawTargetX - startGX;
        const rawDy = rawTargetY - startGY;
        if (rawDx !== 0 || rawDy !== 0) {
            if (Math.abs(rawDx) >= Math.abs(rawDy)) {
                blip.facing = rawDx > 0 ? 'RIGHT' : 'LEFT';
            } else {
                blip.facing = rawDy > 0 ? 'DOWN' : 'UP';
            }
        }

        const targetCell = ltm.grid?.[gy]?.[gx];
        if (targetCell?.solid && !options.ignoreSolid) {
            const blockMsg = `🌲🧱 [SOLID OBSTACLE] ${blip.name} cannot walk through [${targetCell.label || targetCell.tileType}] at (${gx}, ${gy}).`;
            ltm.tacticalLogs.unshift(blockMsg);
            if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
            return {
                success: false,
                blockedBySolid: true,
                blockedTile: targetCell,
                gx: startGX,
                gy: startGY,
                message: blockMsg
            };
        }

        const rawDist = Math.hypot(gx - startGX, gy - startGY);
        const startCell = ltm.grid?.[startGY]?.[startGX];
        const isBushMove = Boolean(
            targetCell?.isBush || targetCell?.tileType === 'MIST_BRUSH' || targetCell?.tileType === 'SIPHON_VINE_BUSH' || targetCell?.assetTile === 'k'
            || startCell?.isBush || startCell?.tileType === 'MIST_BRUSH' || startCell?.tileType === 'SIPHON_VINE_BUSH'
        );
        let slowedByBush = false;
        if (isBushMove && rawDist > 1.5 && !options.ignoreBushSlow) {
            const halfDist = Math.max(1, Math.floor(rawDist * 0.5));
            const ratio = halfDist / rawDist;
            const sgx = Math.round(startGX + (gx - startGX) * ratio);
            const sgy = Math.round(startGY + (gy - startGY) * ratio);
            if (!ltm.grid?.[sgy]?.[sgx]?.solid) {
                gx = sgx;
                gy = sgy;
            }
            slowedByBush = true;
        } else if (isBushMove) {
            slowedByBush = true;
        }

        const dxMove = gx - startGX;
        const dyMove = gy - startGY;
        const distTiles = Math.round(Math.hypot(dxMove, dyMove));
        const moveMode = String(modeOverride || ltm.squadMovementMode || 'SINGLE').toUpperCase();

        const positionSingleBlip = (b, destX, destY, allowFallback = false) => {
            let cx = Math.max(0, Math.min(ltm.gridWidth - 1, Math.round(destX)));
            let cy = Math.max(0, Math.min(ltm.gridHeight - 1, Math.round(destY)));
            if (allowFallback && ltm.grid?.[cy]?.[cx]?.solid) {
                cx = gx;
                cy = gy;
            }
            b.gx = cx;
            b.gy = cy;
            if (b.laborState?.active && Math.hypot(b.laborState.targetGX - cx, b.laborState.targetGY - cy) > 1.8) {
                b.laborState.active = false;
                b.laborState.stoppedReason = 'MOVED_AWAY';
            }
            const t = ltm.grid?.[cy]?.[cx] || { label: 'Forest Floor', coverBonus: 0, tileType: 'OPEN_GROUND' };
            const inBush = Boolean(t.isBush || t.tileType === 'MIST_BRUSH' || t.tileType === 'SIPHON_VINE_BUSH' || t.assetTile === 'k');
            b.movementSpeedMult = inBush ? 0.5 : 1.0;
            b.hiddenInBush = Boolean(b.isCrouched && inBush);
            const agt = AgentRosterManager.agents.get(b.agentId);
            const stealthSkill = Number(agt?.skills?.stealth || 3);
            b.stealthRating = b.stealthActive
                ? Math.min(99, Math.round(50 + stealthSkill * 7 + (t.coverBonus || 0) * 0.6 + (b.hiddenInBush ? 25 : 0)))
                : Math.max(15, Math.round(22 + (t.coverBonus || 0) * 0.3));
            return t;
        };

        const prevRevealed = ltm.exploredLocalCells.size;
        const tile = positionSingleBlip(blip, gx, gy, false);
        ltm.selectedBlipId = blip.blipId;
        if (ltm.worldXBig !== undefined && ltm.worldYBig !== undefined) {
            const clampedMove = clampCoordsToWorldOuterRadius(
                toBigIntCoord(ltm.worldXBig) + BigInt(dxMove),
                toBigIntCoord(ltm.worldYBig) + BigInt(dyMove)
            );
            ltm.worldXBig = clampedMove.xBig;
            ltm.worldYBig = clampedMove.yBig;
            ltm.radialTelemetry = computeRadialTelemetry(ltm.worldXBig, ltm.worldYBig);
        }
        const movedBlips = [blip];

        if (moveMode === 'PAIR' && ltm.squadBlips.length > 1) {
            const partner = ltm.squadBlips.find(b => b.blipId === ltm.pairPartnerBlipId && b.blipId !== blip.blipId)
                || ltm.squadBlips.find(b => b.blipId !== blip.blipId);
            if (partner) {
                ltm.pairPartnerBlipId = partner.blipId;
                positionSingleBlip(partner, gx + (gx < ltm.gridWidth - 2 ? 1 : -1), gy + (gy < ltm.gridHeight - 2 ? 1 : -1));
                movedBlips.push(partner);
            }
        } else if (moveMode === 'GROUP' && ltm.squadBlips.length > 1) {
            const wedgeOffsets = [
                { dx: -1, dy: 1 },
                { dx: 1, dy: 1 },
                { dx: -2, dy: 2 },
                { dx: 2, dy: 2 },
                { dx: 0, dy: 2 }
            ];
            let wIdx = 0;
            ltm.squadBlips.forEach(b => {
                if (b.blipId === blip.blipId) return;
                const off = wedgeOffsets[wIdx % wedgeOffsets.length];
                wIdx++;
                positionSingleBlip(b, gx + off.dx, gy + off.dy);
                movedBlips.push(b);
            });
        }

        this.recomputeLocalFogOfWar();
        const newlyUncovered = Math.max(0, ltm.exploredLocalCells.size - prevRevealed);

        // NES Zelda–Style Screen-Flip Sector Transition (or smooth Capital 20x20 camera panning):
        let edgePanNote = '';
        let autoPanned = false;
        let sectorTransitioned = false;

        if (ltm.isCapitalMetropolis || ltm.isThornvaleVillage || ltm.isIronRetortVillage || ltm.isMiresEdgeVillage) {
            const capInst = ltm.isMiresEdgeVillage
                ? this.getOrBuildMiresEdgeInstance()
                : (ltm.isIronRetortVillage
                    ? this.getOrBuildIronRetortInstance()
                    : (ltm.isThornvaleVillage ? this.getOrBuildThornvaleInstance() : this.getOrBuildCapitalInstance()));
            const viewW = ltm.gridWidth || 40;
            const viewH = ltm.gridHeight || 40;
            const prevCamX = ltm.capitalCamX || 0;
            const prevCamY = ltm.capitalCamY || 0;
            const capTargetX = prevCamX + rawTargetX;
            const capTargetY = prevCamY + rawTargetY;

            // Only leave the anchored settlement to the surrounding Overworld when walking past the outer edge of the size x size map
            let capExitDirX = 0;
            let capExitDirY = 0;
            if (capTargetX < 0 || (prevCamX === 0 && blip.gx === 0 && rawDx < 0)) capExitDirX = -1;
            else if (capTargetX >= capInst.size || (prevCamX >= capInst.size - viewW && blip.gx === viewW - 1 && rawDx > 0)) capExitDirX = 1;
            if (capTargetY < 0 || (prevCamY === 0 && blip.gy === 0 && rawDy < 0)) capExitDirY = -1;
            else if (capTargetY >= capInst.size || (prevCamY >= capInst.size - viewH && blip.gy === viewH - 1 && rawDy > 0)) capExitDirY = 1;

            if (capExitDirX !== 0 || capExitDirY !== 0) {
                const flipRes = this.transitionToAdjacentSector(capExitDirX, capExitDirY, { exitGX: blip.gx, exitGY: blip.gy });
                if (flipRes?.transitioned) {
                    autoPanned = true;
                    sectorTransitioned = true;
                    edgePanNote = ` 📺🧭 [EXITED ${ltm.isMiresEdgeVillage ? "MIRE'S EDGE" : (ltm.isIronRetortVillage ? 'THE IRON RETORT' : (ltm.isThornvaleVillage ? 'THORNVALE' : 'THE CAPITAL'))} -> ${flipRes.toSector}] Crossed ${flipRes.exitDirection} perimeter into wilderness!`;
                }
            } else if ((blip.gx <= 2 && prevCamX > 0) || (blip.gx >= viewW - 3 && prevCamX < capInst.size - viewW) || (blip.gy <= 2 && prevCamY > 0) || (blip.gy >= viewH - 3 && prevCamY < capInst.size - viewH)) {
                const nextCamX = Math.max(0, Math.min(capInst.size - viewW, prevCamX + blip.gx - Math.floor(viewW / 2)));
                const nextCamY = Math.max(0, Math.min(capInst.size - viewH, prevCamY + blip.gy - Math.floor(viewH / 2)));
                const shiftX = nextCamX - prevCamX;
                const shiftY = nextCamY - prevCamY;
                if (shiftX !== 0 || shiftY !== 0) {
                    const slice = ltm.isMiresEdgeVillage
                        ? sliceMiresEdgeViewport20x20(capInst, nextCamX, nextCamY, viewW, viewH)
                        : (ltm.isIronRetortVillage
                            ? sliceIronRetortViewport20x20(capInst, nextCamX, nextCamY, viewW, viewH)
                            : (ltm.isThornvaleVillage
                                ? sliceThornvaleViewport20x20(capInst, nextCamX, nextCamY, viewW, viewH)
                                : sliceCapitalViewport20x20(capInst, nextCamX, nextCamY, viewW, viewH)));
                    ltm.capitalCamX = slice.camX;
                    ltm.capitalCamY = slice.camY;
                    ltm.grid = slice.grid;
                    const nextExplored = new Set();
                    (ltm.exploredLocalCells || new Set()).forEach(key => {
                        const [ox, oy] = String(key).split(',').map(Number);
                        const nx = ox - shiftX;
                        const ny = oy - shiftY;
                        if (nx >= 0 && nx < viewW && ny >= 0 && ny < viewH) nextExplored.add(`${nx},${ny}`);
                    });
                    ltm.exploredLocalCells = nextExplored;
                    (ltm.squadBlips || []).forEach(b => {
                        b.gx = Math.max(0, Math.min(viewW - 1, b.gx - shiftX));
                        b.gy = Math.max(0, Math.min(viewH - 1, b.gy - shiftY));
                    });
                    this.recomputeLocalFogOfWar();
                    autoPanned = true;
                    edgePanNote = ` 🏛️📺 [${ltm.isMiresEdgeVillage ? "MIRE'S EDGE" : (ltm.isIronRetortVillage ? 'IRON RETORT' : (ltm.isThornvaleVillage ? 'THORNVALE' : 'CAPITAL'))} ${viewW}×${viewH} VIEWPORT SCROLLED -> (${slice.camX}, ${slice.camY})]`;
                }
            }
        } else {
            // Trigger a sector screen-flip ONLY when the unit actively steps onto or attempts to step past the OUTERMOST border tile
            // (gx === 0 moving West, gx === 19 moving East, gy === 0 moving North, gy === 19 moving South) — never 3 tiles away (x <= 2 or x >= 17)!
            let flipDirX = 0;
            let flipDirY = 0;
            if (rawTargetX <= 0 && rawDx < 0) flipDirX = -1;
            else if (rawTargetX >= ltm.gridWidth - 1 && rawDx > 0) flipDirX = 1;
            if (rawTargetY <= 0 && rawDy < 0) flipDirY = -1;
            else if (rawTargetY >= ltm.gridHeight - 1 && rawDy > 0) flipDirY = 1;

            if (flipDirX !== 0 || flipDirY !== 0) {
                const flipRes = this.transitionToAdjacentSector(flipDirX, flipDirY, { exitGX: blip.gx, exitGY: blip.gy });
                if (flipRes?.transitioned) {
                    autoPanned = true;
                    sectorTransitioned = true;
                    edgePanNote = ` 📺🧭 [NES ZELDA SCREEN-FLIP: Crossed ${flipRes.exitDirection} border -> entered Sector ${flipRes.toSector} at ${flipRes.entryEdge} Edge!]`;
                }
            }
        }

        const activeLtm = this.localTacticalMap || ltm;
        const activeBlip = (activeLtm.squadBlips || []).find(b => b.blipId === blip.blipId) || (activeLtm.squadBlips || [])[0] || blip;

        // Step Patrol Guards & Village Daily-Routine Actors on every player step
        const routineStep = RoutinePatrolEngine.stepSectorActorsAndPatrols(activeLtm, { steps: 1 });
        let bountySightingNote = '';
        if (routineStep.guardBountySightings?.length > 0) {
            bountySightingNote = ` 🚨 [GUARD WARRANT SIGHTING: ${routineStep.guardBountySightings.map(s => `${s.guardName} (${s.pursuitTier})`).join(', ')}]`;
        }

        // 1% Deep-Wilderness Lost-Actor Rule: only on pure deep-wilderness tiles (strictly excluding village, road, or adjacent tiles)
        let lostSpawnNote = '';
        if (this.isLocalTilePureDeepWilderness(activeBlip.gx, activeBlip.gy)) {
            const roll = Math.abs(Math.sin((activeBlip.gx * 91.7 + activeBlip.gy * 37.3 + (activeLtm.seed % 997) + (activeLtm.turn || 1)) * 0.71) * 10000) % 1;
            if (roll < 0.01) {
                activeLtm.lostActors = activeLtm.lostActors || [];
                const lostId = `lost_wild_${activeLtm.seed % 1000}_${activeBlip.gx}_${activeBlip.gy}`;
                if (!activeLtm.lostActors.some(a => a.id === lostId)) {
                    activeLtm.lostActors.push({ id: lostId, name: 'Displaced Wilderness Wayfarer', gx: activeBlip.gx, gy: activeBlip.gy, status: 'LOST' });
                    lostSpawnNote = ` 🧭🕯️ [1% DEEP-WILDERNESS LOST ACTOR DISCOVERED] Encountered a LOST Wayfarer at pure wilderness tile (${activeBlip.gx}, ${activeBlip.gy})!`;
                }
            }
        }

        const visibleEnemies = (activeLtm.enemyUnits || []).filter(e => e.alive && this.isLocalCellInLiveSight(e.gx, e.gy));
        let detectionNote = '';
        (activeLtm.enemyUnits || []).forEach(e => {
            if (!e.alive || e.isSupplyCache || e.isBreakableUrn) return;
            const spottedByCone = Array.isArray(e.detectedBlipIds) && e.detectedBlipIds.includes(activeBlip.blipId);
            const d = Math.hypot(e.gx - activeBlip.gx, e.gy - activeBlip.gy);
            if (spottedByCone) {
                const alertDelta = activeBlip.stealthActive ? 22 : 38;
                e.alertLevel = Math.min(100, (e.alertLevel || 20) + alertDelta);
                if (!activeBlip.stealthActive || e.alertLevel >= 65) {
                    activeLtm.stealthIntact = false;
                }
                detectionNote = ` 👁️⚠️ [VISION CONE SPOTTED] ${e.name} (Facing ${e.facing}) spotted ${activeBlip.name} inside their ${e.fovDegrees || 100}° cone (Alert: ${e.alertLevel}%)!`;
            } else if (d <= 3.5 && activeBlip.stealthActive) {
                e.poise = Math.max(15, (e.poise ?? 65) - 10);
                detectionNote = ` 🥷 [STEALTH BLIND-SPOT FLANK] ${activeBlip.name} slipped into ${e.name}'s blind spot undetected (Concealment ${activeBlip.stealthRating}%)!`;
            }
        });

        const modeTag = moveMode === 'GROUP'
            ? `👥🟦 [GROUP WEDGE MANEUVER (${movedBlips.length} BLIPS)]`
            : (moveMode === 'PAIR' ? `2️⃣🟦 [TACTICAL PAIR MANEUVER (${movedBlips.map(b => b.name).join(' & ')})]` : `🟦🧭 [BLIP REPOSITIONED]`);
        const msg = `${modeTag} ${activeBlip.name} advanced ${distTiles} tiles to Grid (${activeBlip.gx}, ${activeBlip.gy}) [${tile.label} | Cover: +${tile.coverBonus}% | Stealth: ${activeBlip.stealthRating}%${slowedByBush ? ' | 🌿 BUSH SLOW (0.5x)' : ''}${activeBlip.hiddenInBush ? ' | 🥷 HIDDEN IN BUSH' : ''}] — Uncovered +${newlyUncovered} local Fog-of-War cells (${visibleEnemies.length} enemy signature[s] in sight).${detectionNote}${bountySightingNote}${edgePanNote}${lostSpawnNote}`;
        activeLtm.tacticalLogs.unshift(msg);
        if (activeLtm.tacticalLogs.length > 20) activeLtm.tacticalLogs.pop();
        return {
            success: true,
            blip: activeBlip,
            movedBlips,
            squadMovementMode: moveMode,
            gx: activeBlip.gx,
            gy: activeBlip.gy,
            slowedByBush,
            movementSpeedMult: activeBlip.movementSpeedMult || 1.0,
            hiddenInBush: Boolean(activeBlip.hiddenInBush),
            autoPanned,
            sectorTransitioned,
            newlyUncovered,
            visibleEnemiesCount: visibleEnemies.length,
            message: msg
        };
    },

    stepLocalBlipDirection(direction = 'UP', blipId = null) {
        if (!this.localTacticalMap || !this.localTacticalMap.active) {
            this.openLocalTacticalMap({ worldX: this.partyX, worldY: this.partyY });
        }
        const ltm = this.localTacticalMap;
        if (!ltm) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        if (!blip) return { success: false, message: 'No squad blip selected.' };

        const dir = String(direction || 'UP').toUpperCase();
        let dx = 0;
        let dy = 0;
        if (dir === 'UP' || dir === 'NORTH' || dir === 'W') { dy = -1; blip.facing = 'UP'; }
        else if (dir === 'DOWN' || dir === 'SOUTH' || dir === 'S') { dy = 1; blip.facing = 'DOWN'; }
        else if (dir === 'LEFT' || dir === 'WEST' || dir === 'A') { dx = -1; blip.facing = 'LEFT'; }
        else if (dir === 'RIGHT' || dir === 'EAST' || dir === 'D') { dx = 1; blip.facing = 'RIGHT'; }

        const nextGX = blip.gx + dx;
        const nextGY = blip.gy + dy;
        return this.moveLocalBlip(blip.blipId, nextGX, nextGY);
    },

    swingLocalBlipSword(blipId = null) {
        if (!this.localTacticalMap || !this.localTacticalMap.active) {
            this.openLocalTacticalMap({ worldX: this.partyX, worldY: this.partyY });
        }
        const ltm = this.localTacticalMap;
        if (!ltm) return { success: false, message: 'No active local tactical map.' };
        const id = blipId || ltm.selectedBlipId;
        const blip = (ltm.squadBlips || []).find(b => b.blipId === id || b.agentId === id) || (ltm.squadBlips || [])[0];
        if (!blip) return { success: false, message: 'No squad blip selected.' };

        const facing = String(blip.facing || 'UP').toUpperCase();
        const dirVec = facing === 'UP' ? { dx: 0, dy: -1 }
            : (facing === 'DOWN' ? { dx: 0, dy: 1 }
            : (facing === 'LEFT' ? { dx: -1, dy: 0 } : { dx: 1, dy: 0 }));

        const slashCenterX = blip.gx + dirVec.dx * 1.2;
        const slashCenterY = blip.gy + dirVec.dy * 1.2;
        const slashRadius = 2.4;

        blip.lastSlashAtMs = Date.now();
        ltm.activeSlashArc = {
            blipId: blip.blipId,
            gx: blip.gx,
            gy: blip.gy,
            facing,
            slashCenterX,
            slashCenterY,
            timestampMs: blip.lastSlashAtMs
        };

        let shatteredUrns = 0;
        let struckFoes = 0;
        let vanquishedFoes = 0;
        let fuelLooted = 0;
        let resLooted = 0;
        const hitNames = [];

        // Shatter destructible 8x8 Grimdark ARPG terrain/prop tiles in blade reach
        const minGX = Math.max(0, Math.floor(slashCenterX - slashRadius));
        const maxGX = Math.min((ltm.gridWidth || 20) - 1, Math.ceil(slashCenterX + slashRadius));
        const minGY = Math.max(0, Math.floor(slashCenterY - slashRadius));
        const maxGY = Math.min((ltm.gridHeight || 20) - 1, Math.ceil(slashCenterY + slashRadius));
        for (let gy = minGY; gy <= maxGY; gy++) {
            for (let gx = minGX; gx <= maxGX; gx++) {
                const cell = ltm.grid?.[gy]?.[gx];
                if (cell && cell.destructible) {
                    const d = Math.hypot(gx - slashCenterX, gy - slashCenterY);
                    if (d <= slashRadius) {
                        const oldLabel = cell.label || 'Destructible Prop';
                        const floorAsset = GRIMDARK_ASSET_BY_TILE.o || GRIMDARK_ASSET_BY_TILE.t;
                        cell.tileType = 'OPEN_GROUND';
                        cell.assetTile = floorAsset?.tile || 'o';
                        cell.assetId = floorAsset?.id || 40;
                        cell.destructible = false;
                        cell.solid = false;
                        cell.coverBonus = 5;
                        cell.label = `${floorAsset?.name || 'Cracked Flagstone'} (Shattered Remnants)`;
                        shatteredUrns++;
                        fuelLooted += 2;
                        resLooted += 3;
                        hitNames.push(`💥 ${oldLabel} (SHATTERED)`);
                    }
                }
            }
        }

        (ltm.enemyUnits || []).forEach(e => {
            if (!e.alive) return;
            const distToSlash = Math.hypot(e.gx - slashCenterX, e.gy - slashCenterY);
            const distToBlip = Math.hypot(e.gx - blip.gx, e.gy - blip.gy);
            if (distToSlash <= slashRadius || distToBlip <= 2.2) {
                if (e.isBreakableUrn) {
                    e.hp = 0;
                    e.alive = false;
                    shatteredUrns++;
                    fuelLooted += (e.lootFuel || 3);
                    resLooted += (e.lootRes || 5);
                    hitNames.push(`🏺 ${e.name} (SHATTERED)`);
                } else {
                    const dmg = Math.max(18, Math.round((blip.combatPower || 28) * (blip.stealthActive ? 1.25 : 1.0)));
                    e.hp = Math.max(0, (e.hp || 80) - dmg);
                    e.poise = Math.max(0, (e.poise ?? 60) - 25);
                    e.gx = Math.max(1, Math.min((ltm.gridWidth || 20) - 2, e.gx + dirVec.dx));
                    e.gy = Math.max(1, Math.min((ltm.gridHeight || 20) - 2, e.gy + dirVec.dy));
                    e.intelGathered = true;
                    struckFoes++;
                    if (e.hp <= 0) {
                        e.alive = false;
                        vanquishedFoes++;
                        fuelLooted += (e.lootFuel || 4);
                        resLooted += (e.lootRes || 6);
                        hitNames.push(`💀 ${e.name} (VANQUISHED)`);
                    } else {
                        hitNames.push(`⚔️ ${e.name} (-${dmg} HP -> ${e.hp}/${e.maxHp})`);
                    }
                }
            }
        });

        (ltm.roadTrafficActors || []).forEach(c => {
            if (!c.alive || !c.isMerchantCaravan) return;
            const dSlash = Math.hypot(c.gx - slashCenterX, c.gy - slashCenterY);
            const dBlip = Math.hypot(c.gx - blip.gx, c.gy - blip.gy);
            if (dSlash <= slashRadius || dBlip <= 2.2) {
                c.alive = false;
                const raidRes = CaravanLogisticsEngine.assaultCaravan(c, { name: blip.name, isPlayer: true });
                if (raidRes.success) {
                    fuelLooted += (raidRes.lootedFuel || 0);
                    resLooted += (raidRes.lootedRes || 0);
                    hitNames.push(`🐪💰 ${c.name} (LOOTED ${raidRes.lootedCoin}c)`);
                    GridInteractionEngine.commitLocalCrime(ltm, blip, { crimeType: 'HIGHWAY_CARAVAN_ASSAULT', heatAdded: 150 });
                }
            }
        });

        if (fuelLooted > 0 || resLooted > 0) {
            const h = CampaignManager.state.house;
            if (h) h.barrierFuelUnits = Math.min(70, (h.barrierFuelUnits ?? 20) + fuelLooted);
            FacilityEngine.settlementResources += resLooted;
        }

        const agt = AgentRosterManager.agents.get(blip.agentId);
        if (agt?.skills && (struckFoes > 0 || shatteredUrns > 0)) {
            agt.skills.meleeAtt = Number(((agt.skills.meleeAtt || 3) + 0.25).toFixed(2));
        }

        const hitSummary = hitNames.length > 0
            ? `Struck: ${hitNames.join(', ')}${fuelLooted || resLooted ? ` (+${fuelLooted}u Fuel, +${resLooted}u Res)` : ''}!`
            : `8-Bit Blade arc swept [${facing}] across (${Math.round(slashCenterX)}, ${Math.round(slashCenterY)})!`;

        const msg = `⚔️🟦 [8-BIT BLADE SWING (${facing})] ${blip.name} swept their Runic Blade ${facing} at (${blip.gx}, ${blip.gy})! ${hitSummary}`;
        ltm.tacticalLogs.unshift(msg);
        if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        this.overworldLogs.unshift(msg);
        if (this.overworldLogs.length > 25) this.overworldLogs.pop();

        return {
            success: true,
            blip,
            facing,
            shatteredUrns,
            struckFoes,
            vanquishedFoes,
            fuelLooted,
            resLooted,
            activeSlashArc: ltm.activeSlashArc,
            message: msg
        };
    },

    executeLocalTacticalAction(actionType = 'GATHER_INTEL', targetEnemyId = null) {
        if (!this.localTacticalMap || !this.localTacticalMap.active) {
            this.openLocalTacticalMap({ worldX: this.partyX, worldY: this.partyY });
        }
        const ltm = this.localTacticalMap;
        if (!ltm) return { success: false, message: 'Local tactical map could not be initialized.' };

        const act = String(actionType || 'GATHER_INTEL').toUpperCase();
        const leadAgt = AgentRosterManager.agents.get('agt_1') || Array.from(AgentRosterManager.agents.values()).find(a => a.alive);
        const advUnit = ltm.enemyUnits.find(e => e.isAdvancedUnit && e.alive) || ltm.enemyUnits.find(e => e.alive);
        const cacheUnit = ltm.enemyUnits.find(e => e.isSupplyCache && e.alive);
        const chosenTarget = (targetEnemyId && ltm.enemyUnits.find(e => e.id === targetEnemyId)) || advUnit || ltm.enemyUnits[0];

        const kidnapStatus = this.isKidnapUnlocked();
        ltm.kidnapUnlocked = kidnapStatus.unlocked;
        ltm.kidnapUnlockReason = kidnapStatus.reason;

        let msg = '';
        if (act === 'GATHER_INTEL') {
            let visibleEnemies = ltm.enemyUnits.filter(e => e.alive && this.isLocalCellInLiveSight(e.gx, e.gy));
            if (visibleEnemies.length === 0 && ltm.squadBlips.length > 0 && chosenTarget) {
                const scoutBlip = ltm.squadBlips[0];
                this.moveLocalBlip(scoutBlip.blipId, Math.max(1, chosenTarget.gx - 2), Math.max(1, chosenTarget.gy + 2));
                scoutBlip.facing = VisionEngine.facingFromDelta(chosenTarget.gx - scoutBlip.gx, chosenTarget.gy - scoutBlip.gy, scoutBlip.facing);
                this.recomputeLocalFogOfWar();
                visibleEnemies = ltm.enemyUnits.filter(e => e.alive && this.isLocalCellInLiveSight(e.gx, e.gy));
            }
            ltm.enemyUnits.forEach(e => {
                if (this.isLocalCellInLiveSight(e.gx, e.gy)) {
                    e.intelGathered = true;
                    e.poise = Math.max(10, (e.poise ?? 65) - 18);
                }
            });
            ltm.intelLevel = Math.min(100, (ltm.intelLevel || 0) + 50);

            if (leadAgt?.skills) {
                leadAgt.skills.lore = Number(((leadAgt.skills.lore || 2) + 0.35).toFixed(2));
                leadAgt.skills.stealth = Number(((leadAgt.skills.stealth || 2) + 0.25).toFixed(2));
            }

            let newFact = null;
            if (rootScope.RealityEditorVault) {
                newFact = rootScope.RealityEditorVault.discoverFact({
                    title: `Local Tactical Recon Dossier: ${ltm.targetName}`,
                    source: `Cyan Blip Stealth Recon at Sector (${ltm.worldX}, ${ltm.worldY})`,
                    targetHouse: ltm.enemyFaction || 'House Cull',
                    valueFuel: 11,
                    valueRes: 15,
                    costPaid: 'Local Sector Stealth Recon',
                    riskDesc: `Exposes ${ltm.enemyFaction} patrol route & Advanced Specialist [${advUnit?.name || 'Commander'}].`
                });
            }

            msg = `👁️🟦 [LOCAL TACTICAL INTEL GATHERED — ${ltm.intelLevel}%] Cyan Blips triangulated ${ltm.enemyFaction} patrol from cover! Identified High-Value Advanced Unit: [${advUnit?.name || 'Specialist'}] (${advUnit?.bonusDesc || 'Specialist'}) & Supply Wagon (+0.35 Lore, +0.25 Stealth, Enemy Poise -18, Fact Dossier [${newFact?.title || 'Recon Dossier'}] added to Truth Vault).`;
        } else if (act === 'ATTACK') {
            if (chosenTarget) {
                ltm.squadBlips.forEach((b, idx) => {
                    const offsets = [[-1, 1], [1, 1], [0, 2], [-2, 0], [2, 0], [0, -1]];
                    const off = offsets[idx % offsets.length];
                    b.gx = Math.max(0, Math.min(ltm.gridWidth - 1, chosenTarget.gx + off[0]));
                    b.gy = Math.max(0, Math.min(ltm.gridHeight - 1, chosenTarget.gy + off[1]));
                });
                this.recomputeLocalFogOfWar();
            }
            const engagedBlips = ltm.squadBlips.filter(b => chosenTarget && Math.hypot(b.gx - chosenTarget.gx, b.gy - chosenTarget.gy) <= 4.5);
            const flankMult = Number((1 + Math.max(0, engagedBlips.length - 1) * 0.22 + (ltm.stealthIntact ? 0.25 : 0)).toFixed(2));
            const totalSquadDmg = Math.round(ltm.squadBlips.reduce((acc, b) => acc + (b.combatPower || 24), 0) * flankMult);

            let defeatedCount = 0;
            ltm.enemyUnits.forEach(e => {
                if (!e.alive || e.isSupplyCache) return;
                e.hp = Math.max(0, e.hp - Math.round(totalSquadDmg / Math.max(1, ltm.enemyUnits.length - 1)));
                if (e.hp <= 0) {
                    e.alive = false;
                    defeatedCount++;
                }
            });

            const fuelGain = 9;
            const resGain = 14;
            const h = CampaignManager.state.house;
            if (h) h.barrierFuelUnits = Math.min(70, (h.barrierFuelUnits ?? 20) + fuelGain);
            FacilityEngine.settlementResources += resGain;
            if (leadAgt?.skills) {
                leadAgt.skills.meleeAtt = Number(((leadAgt.skills.meleeAtt || 3) + 0.45).toFixed(2));
            }
            CampaignManager.mutateWarBoard(ltm.enemyFaction, -5, 'SKIRMISH', `Patrol crushed in local tactical crossfire at (${ltm.worldX}, ${ltm.worldY})`);
            msg = `⚔️🟦 [LOCAL TACTICAL CROSSFIRE ASSAULT] ${engagedBlips.length} Cyan Blips converged with a ${flankMult}x Flanking Multiplier, inflicting ${totalSquadDmg} tactical damage and neutralizing ${defeatedCount} ${ltm.enemyFaction} unit(s)! Plundered +${fuelGain}u Barrier Fuel & +${resGain}u Resources (+0.45 Melee Attack | ${ltm.enemyFaction} -5 Power).`;
        } else if (act === 'RAID') {
            if (cacheUnit && ltm.squadBlips.length > 0) {
                ltm.squadBlips[0].gx = Math.max(0, cacheUnit.gx - 1);
                ltm.squadBlips[0].gy = Math.min(ltm.gridHeight - 1, cacheUnit.gy + 1);
                this.recomputeLocalFogOfWar();
            }
            const raidFuel = (cacheUnit?.lootFuel || 12) + (ltm.intelLevel >= 50 ? 4 : 0);
            const raidRes = (cacheUnit?.lootRes || 16) + (ltm.intelLevel >= 50 ? 6 : 0);
            if (cacheUnit) {
                cacheUnit.raided = true;
                cacheUnit.alive = false;
            }
            const h = CampaignManager.state.house;
            if (h) h.barrierFuelUnits = Math.min(70, (h.barrierFuelUnits ?? 20) + raidFuel);
            FacilityEngine.settlementResources += raidRes;
            if (leadAgt?.skills) {
                leadAgt.skills.athletics = Number(((leadAgt.skills.athletics || 3) + 0.35).toFixed(2));
                leadAgt.skills.survival = Number(((leadAgt.skills.survival || 3) + 0.35).toFixed(2));
            }
            CampaignManager.mutateWarBoard(ltm.enemyFaction, -4, 'SKIRMISH', `Supply convoy raided in local tactical ambush`);
            msg = `🔥📦 [LOCAL TACTICAL SUPPLY RAID] Cyan Blips struck the [${cacheUnit?.name || 'Convoy Supply Wagon'}] from mist cover and extracted +${raidFuel}u Runic Barrier Fuel & +${raidRes}u Canonical Resources before escorts could lock shields (+0.35 Athletics/Survival | ${ltm.enemyFaction} -4 Power)!`;
        } else if (act === 'KIDNAP' || act === 'KIDNAP_ADVANCED_UNIT') {
            if (!ltm.kidnapUnlocked) {
                msg = `🔒⛓️ [KIDNAP ADVANCED UNIT LOCKED] ${ltm.kidnapUnlockReason}. Upgrade your Training Grounds, Forward Recon Outpost, or Inquest Chamber (or train Squad Stealth/Power) to unlock High-Value Specialist Kidnapping!`;
                ltm.tacticalLogs.unshift(msg);
                return { success: false, gated: true, reason: ltm.kidnapUnlockReason, message: msg };
            }
            if (!advUnit || advUnit.kidnapped) {
                msg = `⛓️ [TARGET ALREADY EXTRACTED] The Advanced Unit in this sector has already been captured and transferred to your Garrison Inquest Chamber.`;
                ltm.tacticalLogs.unshift(msg);
                return { success: false, alreadyKidnapped: true, message: msg };
            }

            ltm.squadBlips.slice(0, 2).forEach((b, i) => {
                b.stealthActive = true;
                b.gx = Math.max(0, Math.min(ltm.gridWidth - 1, advUnit.gx + (i === 0 ? -1 : 1)));
                b.gy = Math.max(0, Math.min(ltm.gridHeight - 1, advUnit.gy));
            });
            this.recomputeLocalFogOfWar();

            advUnit.subdued = true;
            advUnit.kidnapped = true;
            advUnit.alive = false;
            advUnit.poise = 0;

            const kidnappedAgentId = `agt_kidnapped_${ltm.seed % 10000}`;
            const kidnappedAgent = {
                id: kidnappedAgentId,
                name: advUnit.name,
                alive: true,
                isCapturedSpecialist: true,
                assignedHouseId: ltm.enemyFaction || 'House Cull',
                firstShiftSurvivedDay: rootScope.EngineParams?.worldDay || 1,
                shiftsSurvived: 4,
                significance: 85,
                birthright: { id: 'IRON_VEIN', title: 'Captured Advanced Specialist', desc: advUnit.bonusDesc },
                career: { id: 'scribe', rank: 'Captured Master Specialist', level: 4 },
                operatingStance: { mode: 'CAPTURED_INQUEST', discipline: 'lore', task: 'Awaiting Inquest / Double-Agent Turn', daysTrained: 0 },
                vitals: { hp: 110, maxHp: 110, stamina: 90, poise: 35, hunger: 80 },
                reflexes: { shock: 45, adrenaline: 30, exhaustion: 20 },
                skills: {
                    strength: 5.5,
                    toughness: 5.8,
                    athletics: 5.2,
                    meleeAtt: 6.2,
                    meleeDef: 6.0,
                    dodge: 5.8,
                    stealth: 6.4,
                    lore: 7.5,
                    survival: 6.0
                },
                cultivation: {
                    stage: 3,
                    inscriptionsCount: 18,
                    toolUsed: 'Obsidian Needle',
                    currentMasteryPool: 65,
                    preservedMastery: 40,
                    potentialRemaining: 88,
                    foundationPurity: 94,
                    naturalLifespanYears: 311,
                    bonusLifespanYears: 900,
                    isCultivatedGuardian: false
                },
                equipment: { weapon: null, armor: null, trinket: null },
                scars: [`Subdued & Kidnapped in Sector (${ltm.worldX}, ${ltm.worldY}) by Cyan Recon Squad`]
            };
            AgentRosterManager.agents.set(kidnappedAgentId, kidnappedAgent);
            InterrogationDesk.flagSuspect({
                id: kidnappedAgentId,
                name: advUnit.name,
                crime: 'RIVAL_SPY',
                reason: `High-Value Advanced Unit kidnapped during XCOM × Bannerlord Local Tactical Operation in [${ltm.biome.label}] (${advUnit.bonusDesc}).`
            });

            FacilityEngine.settlementResources += 12;
            const h = CampaignManager.state.house;
            if (h) {
                h.barrierFuelUnits = Math.min(70, (h.barrierFuelUnits ?? 20) + 8);
                h.blackmailDossiers = (h.blackmailDossiers || 0) + 1;
            }
            CampaignManager.mutateWarBoard(ltm.enemyFaction, -7, 'DEFENSIVE', `High-Value Advanced Specialist [${advUnit.name}] kidnapped in covert squad ambush`);

            msg = `⛓️🟦 [ADVANCED UNIT SUBDUED & KIDNAPPED!] Cyan Blips flanked [${advUnit.name}] from stealth cover, shattered their poise to 0, and extracted the specialist alive! Added [${advUnit.name}] (${kidnappedAgentId} | Tier 3 Runic Specialist, Lore 7.5, Stealth 6.4) to your Roster & Basalt Inquest Chamber (+12u Resources, +8u Fuel, +1 Blackmail Dossier | ${ltm.enemyFaction} -7 Power)!`;
        } else {
            return { success: false, message: `Unknown local tactical action: ${act}` };
        }

        ltm.turn = (ltm.turn || 1) + 1;
        ltm.tacticalLogs.unshift(msg);
        if (ltm.tacticalLogs.length > 20) ltm.tacticalLogs.pop();
        this.overworldLogs.unshift(msg);
        if (this.overworldLogs.length > 25) this.overworldLogs.pop();

        LogDispatchManager.dispatches.unshift({
            id: `ltm_${Date.now()}_${Math.random()}`,
            day: rootScope.EngineParams?.worldDay || 1,
            type: `LOCAL TACTICAL OP [${act}]`,
            sender: leadAgt?.name || 'Cyan Squad Command',
            title: `${act} at Sector (${ltm.worldX}, ${ltm.worldY})`,
            body: msg,
            read: false
        });

        return {
            success: true,
            action: act,
            localTacticalMap: ltm,
            companionSyncPacket: this.exportCompanionSyncPacket(),
            message: msg
        };
    },

    // ========================================================================
    // 5.87 WATCH DOGS–STYLE FLAGSHIP COMPANION APP SYNC PROTOCOL
    // ========================================================================
    exportCompanionSyncPacket(viewerIsHost = HostVisibilityController.isHost) {
        const ltm = this.localTacticalMap;
        const packet = {
            protocolVersion: 'DFE-COMPANION-SYNC-1.0',
            timestampMs: Date.now(),
            worldDay: rootScope.EngineParams?.worldDay || 1,
            campaignMode: CampaignManager.campaignMode,
            houseId: CampaignManager.state?.house?.houseId || 'House Oakheart',
            isHostView: Boolean(viewerIsHost),
            geometerState: viewerIsHost ? GeometerRegistry.getVisibleState(true) : null,
            macroWorld: {
                areaSqMiles: this.worldAreaSqMiles,
                radiusMiles: this.worldRadiusMiles,
                diameterMiles: this.worldDiameterMiles,
                milesPerPixel: this.milesPerPixel,
                partyX: this.partyX,
                partyY: this.partyY,
                partyNodeId: this.partyNodeId,
                stance: this.stance,
                suppliesDaysRemaining: this.suppliesDaysRemaining,
                maxSuppliesDays: this.maxSuppliesDays,
                distanceFromCampMiles: this.distanceFromCampMiles,
                distanceFromCampHours: this.distanceFromCampHours,
                totalMilesMarched: this.totalMilesMarched,
                exploredMacroCells: Array.from(this.exploredCells || [])
            },
            localTacticalSector: ltm ? {
                active: Boolean(ltm.active),
                seed: ltm.seed,
                worldX: ltm.worldX,
                worldY: ltm.worldY,
                biomeId: ltm.biome?.id || 'DENSE_FOREST',
                gridWidth: ltm.gridWidth,
                gridHeight: ltm.gridHeight,
                intelLevel: ltm.intelLevel,
                stealthIntact: ltm.stealthIntact,
                kidnapUnlocked: ltm.kidnapUnlocked,
                worldHour: ltm.worldHour ?? 10,
                routinePhase: ltm.routinePhase?.id || 'DAY',
                exploredLocalCells: Array.from(ltm.exploredLocalCells || []),
                villageActors: (ltm.villageActors || []).map(v => ({
                    id: v.id,
                    name: v.name,
                    role: v.role,
                    isGuard: Boolean(v.isGuard),
                    gx: v.gx,
                    gy: v.gy,
                    facing: v.facing || 'DOWN',
                    routineTask: v.routineTask || 'ACTIVE'
                })),
                squadBlips: (ltm.squadBlips || []).map(b => ({
                    blipId: b.blipId,
                    agentId: b.agentId,
                    name: b.name,
                    role: b.role,
                    gx: b.gx,
                    gy: b.gy,
                    facing: b.facing || 'UP',
                    fovDegrees: b.fovDegrees || 120,
                    color: b.color,
                    sightRadius: b.sightRadius,
                    stealthActive: b.stealthActive,
                    stealthRating: b.stealthRating,
                    combatPower: b.combatPower
                })),
                enemyUnits: (ltm.enemyUnits || []).map(e => ({
                    id: e.id,
                    name: e.name,
                    role: e.role,
                    isAdvancedUnit: Boolean(e.isAdvancedUnit),
                    isSupplyCache: Boolean(e.isSupplyCache),
                    gx: e.gx,
                    gy: e.gy,
                    facing: e.facing || 'LEFT',
                    fovDegrees: e.fovDegrees || 100,
                    sightRadius: e.sightRadius || 5,
                    alertState: e.alertState || 'UNAWARE',
                    hp: e.hp,
                    poise: e.poise,
                    alive: e.alive,
                    kidnapped: Boolean(e.kidnapped),
                    raided: Boolean(e.raided)
                }))
            } : null
        };
        this.companionSyncHistory.unshift({ timestampMs: packet.timestampMs, seed: ltm?.seed || null, partyX: this.partyX, partyY: this.partyY });
        if (this.companionSyncHistory.length > 10) this.companionSyncHistory.pop();
        return packet;
    },

    importCompanionSyncPacket(packet = {}) {
        if (!packet || packet.protocolVersion !== 'DFE-COMPANION-SYNC-1.0') {
            return { success: false, message: 'Invalid Flagship Companion Sync Packet protocol version.' };
        }
        if (packet.macroWorld) {
            this.partyX = Number(packet.macroWorld.partyX ?? this.partyX);
            this.partyY = Number(packet.macroWorld.partyY ?? this.partyY);
            this.partyNodeId = Number(packet.macroWorld.partyNodeId ?? this.partyNodeId);
            this.stance = packet.macroWorld.stance || this.stance;
            if (Array.isArray(packet.macroWorld.exploredMacroCells)) {
                this.exploredCells = new Set(packet.macroWorld.exploredMacroCells);
            }
        }
        if (packet.localTacticalSector && packet.localTacticalSector.active) {
            this.openLocalTacticalMap({
                worldX: packet.localTacticalSector.worldX,
                worldY: packet.localTacticalSector.worldY
            });
            if (this.localTacticalMap && Array.isArray(packet.localTacticalSector.squadBlips)) {
                packet.localTacticalSector.squadBlips.forEach((sb, i) => {
                    if (this.localTacticalMap.squadBlips[i]) {
                        this.localTacticalMap.squadBlips[i].gx = sb.gx;
                        this.localTacticalMap.squadBlips[i].gy = sb.gy;
                        this.localTacticalMap.squadBlips[i].stealthActive = Boolean(sb.stealthActive);
                    }
                });
                this.recomputeLocalFogOfWar();
            }
        }
        return {
            success: true,
            partyX: this.partyX,
            partyY: this.partyY,
            localSeed: this.localTacticalMap?.seed || null,
            message: `🔗📡 [FLAGSHIP COMPANION SYNC COMPLETE] Synchronized Mobile Tactical Data-Stream with Flagship Simulation Reality at (${this.partyX}, ${this.partyY}).`
        };
    }
};
ForestOverworldEngine.resetForNewRun();
rootScope.ForestOverworldEngine = ForestOverworldEngine;

// ============================================================================
// 5.9 ROYAL ARCHIVE TUTORIAL ADVISOR (FIRST-CLICK & EMISSARY WALKTHROUGH)
// ============================================================================
export const TutorialAdvisor = rootScope.TutorialAdvisor || {
    seenTopics: new Set(),
    activeTip: null,
    advisorEnabled: true,

    TOPICS: {
        BOOK_TAB_COMMAND: {
            id: 'BOOK_TAB_COMMAND',
            title: '📖 Book Page I: Command & Daily Triage',
            body: 'Your primary Command Page. Issue faction directives ([Base & Archives], [Field & Logistics], [Politics & Tithe]), respond to Crisis Triage events, and negotiate with Gatehouse Emissaries. Select Tomorrow\'s Target at the top of the page to focus daily production.'
        },
        BOOK_TAB_GARRISON: {
            id: 'BOOK_TAB_GARRISON',
            title: '🛡️ Book Page II: Garrison, Recruitment & Armory Market',
            body: 'Manage operatives, recruit fresh faction units ([➕ Recruit Warden / Scout / Scribe]), assign daily Martial/Logistics drills, and trade canonical weapons, armor, and trinkets once you build the [⚔️ Armory & Weaponry Exchange Market].'
        },
        BOOK_TAB_FIELD: {
            id: 'BOOK_TAB_FIELD',
            title: '🧭 Book Page III: Field Expeditions, Dispatches & Dossiers',
            body: 'Track squads and caravans in real time as they march through the mist (Fallout Shelter style). Recalling a squad mid-march orders them to salvage nearby goods and trek back over the hours they traveled. Review Courier Dispatches and Family Lineage Death Certificates here.'
        },
        BOOK_TAB_TRUTH: {
            id: 'BOOK_TAB_TRUTH',
            title: '📜 Book Page IV: The Truth & Relic Vault (Editor of Reality)',
            body: 'Information is property and Truth is leverage. Every Fact or Relic Dossier uncovered from field expeditions or turned double agents can be acted upon with 6 Editor Verbs: PUBLISH, LEAK, SELL, ARCHIVE, SUPPRESS, or DESTROY — permanently reshaping World Qualities and House power.'
        },
        BOOK_TAB_WARBOARD: {
            id: 'BOOK_TAB_WARBOARD',
            title: '🏰 Book Page V: 19-House War Board & 20-Parish Telemetry',
            body: 'Monitor the 19 competing Noble Houses and 20 Chained Bedrock Settlements. Each House\'s Power Rating (0–100) reflects their composite Garrison Strength, Barrier Fuel reserves, and Monopoly Leverage. Watch their postures (PEACE, SKIRMISH, WAR_PREP, ALLIED) before launching caravans or raids.'
        },
        FACILITIES_BTN: {
            id: 'FACILITIES_BTN',
            title: '🏗️ Base Upgrades & Facilities',
            body: 'Spend Settlement Resources to construct and upgrade facilities: Garrison Barracks (unlocks Guarded Caravans, Mist Patrols & higher unit recruitment caps), Armory & Weaponry Exchange Market (unlocks buying/selling weapons & armor), Inquest Chamber, Alchemical Still, and Grand War Table.'
        },
        EXPEDITION_BTN: {
            id: 'EXPEDITION_BTN',
            title: '🧭 Dispatching Squads & Caravans (Fallout Shelter March)',
            body: 'Every expedition is a live hourly march into the Dark Forest. Squads log hourly wasteland encounters against regional hazard ratings. Advance field hours (+2H FIELD) or hit [🔄 Recall] at any point to have them salvage local goods and march back home.'
        },
        TIME_ADVANCE_DAY: {
            id: 'TIME_ADVANCE_DAY',
            title: '⏩ +1 DAY (Interactive Turn Advance)',
            body: 'Advances the simulation by 1 full day (24 hours) interactively. At dusk, the clock pauses for End-of-Day Reconciliation so you can review supplies gained/expended and personally intervene in any active Crisis or Emissary Petition.'
        },
        TIME_DREAM_SKIP: {
            id: 'TIME_DREAM_SKIP',
            title: '⏭️ Dream World +1D Chrono-Skip vs. 🌙 Dream Ward',
            body: 'UNLIKE [+1 DAY] (which pauses for manual decisions), [⏭️ DREAM +1D SKIP] consumes 1 Royal Chrono-Seal to fast-forward a full day unattended in the Dream Plane (auto-clearing daily reconciliation). If a Crisis strikes while unattended, it inflicts heavy damage UNLESS you pre-cast [🌙 DREAM WARD (-10u Dream Siphon)] to shield your squad!'
        },
        INQUEST_BTN: {
            id: 'INQUEST_BTN',
            title: '⚖️ Formal Inquest & Dynamic Stress Index',
            body: 'Summon a suspect to the Basalt Inquest Chamber. Their Observed Stress Index shifts dynamically based on live shock, poise, parish unrest, and interrogation rounds. Render one of four executive verdicts: Exonerate, Demote, Execute, or Turn Double Agent.'
        },
        RECRUIT_UNIT_BTN: {
            id: 'RECRUIT_UNIT_BTN',
            title: '➕ Faction Unit Generation & Recruitment',
            body: 'Muster new operatives directly into your faction roster using Settlement Resources (or Historical Weight for the Pale Sovereign). Upgrading your Garrison Barracks expands maximum unit capacity and grants combat stat bonuses to all newly mustered recruits.'
        },
        ARMORY_MARKET_BTN: {
            id: 'ARMORY_MARKET_BTN',
            title: '⚔️ Armory & Weaponry Exchange Market',
            body: 'Once unlocked via Base Upgrades, the Armory Market lets you buy and sell canonical weapons (Oakheart Spears, Blackwood Crossbows), armor (Kinetic-Silk, Titan-Bone Shields), and ward-trinkets to customize your squad\'s combat profile.'
        },
        EMISSARY_FIRST_ARRIVAL: {
            id: 'EMISSARY_FIRST_ARRIVAL',
            title: '📯 Royal Archive Advisor: Your First Gatehouse Emissary!',
            body: 'An envoy from a rival Noble House has arrived at your gatehouse! Notice their POWER RATING (0–100), which measures their military, fuel, and monopoly leverage rank among the 19 Houses.\n\n• PROS OF ACCEPTING: Immediate influx of Barrier Fuel, Settlement Resources, and an ALLIED posture.\n• PROS OF REJECTING: Gains Crown Favor and lowers Royal Assessor Scrutiny.\n\n⚠️ ADVISOR WARNING ON HIDDEN CASCADING CONSEQUENCES: Neither choice is safe! Accepting anti-Crown pacts quietly erodes Crown Orthodoxy and triggers delayed Royal Bailiff tariff seizures or Inquisitorial Crusher raids on your stills. Rejecting an envoy humiliates their House, shifting them into SKIRMISH/WAR_PREP and secretly raising future caravan ambush hazards along their border roads!'
        }
    },

    resetForNewRun() {
        this.seenTopics.clear();
        this.activeTip = null;
    },

    checkAndTrigger(topicId, force = false) {
        if (!this.advisorEnabled && !force) return null;
        const t = this.TOPICS[topicId];
        if (!t) return null;
        if (!force && this.seenTopics.has(topicId)) return null;
        this.seenTopics.add(topicId);
        this.activeTip = { ...t, triggeredAt: Date.now() };
        rootScope.EventBus?.emit('TUTORIAL_ADVISOR_POPUP', this.activeTip);
        return this.activeTip;
    },

    dismiss() {
        const prev = this.activeTip;
        this.activeTip = null;
        return prev;
    }
};
rootScope.TutorialAdvisor = TutorialAdvisor;

// ============================================================================
// 5.92 PHASE 1: ORPHIC HYDROLOGY & TECTONIC INVARIANTS (THE IDEAL BLUEPRINT)
// ============================================================================
export const OrphicHydrologyBlueprint = rootScope.OrphicHydrologyBlueprint || {
    idealBlueprint: null,
    entropyMultiplier: 1.0,
    geologicalDissonance: 0.0,

    // Directional Tectonic Plate Vectors replacing random mountain placement
    TECTONIC_PLATE_VECTORS: [
        { id: 'PLATE_NORTH_AETHEL', name: 'Aethelgard Boreal Thrust', strikeAngleRad: 0.35, dipAngleRad: 0.78, convergenceMag: 1.15, ridgeFrequency: 0.008, chainStart: { x: 1180, y: 1020 }, chainEnd: { x: 2820, y: 1020 } },
        { id: 'PLATE_EAST_TERMINUS', name: 'Terminus Horizon Subduction', strikeAngleRad: 1.92, dipAngleRad: 0.85, convergenceMag: 1.25, ridgeFrequency: 0.007, chainStart: { x: 2980, y: 1180 }, chainEnd: { x: 2980, y: 2820 } },
        { id: 'PLATE_SOUTH_GALLOWS', name: 'Gallows-Gate Fault Escarpment', strikeAngleRad: 3.49, dipAngleRad: 0.72, convergenceMag: 1.10, ridgeFrequency: 0.009, chainStart: { x: 2820, y: 2980 }, chainEnd: { x: 1180, y: 2980 } },
        { id: 'PLATE_WEST_ASHEN', name: 'Ashen Basalt Fold Belt', strikeAngleRad: 5.06, dipAngleRad: 0.81, convergenceMag: 1.20, ridgeFrequency: 0.0075, chainStart: { x: 1020, y: 2820 }, chainEnd: { x: 1020, y: 1180 } }
    ],

    // Dune Siphon-Flow ("Infinity Feed") Extra-Dimensional Anomaly Sources
    DUNE_INFINITY_FEEDS: [
        { id: 'INFINITY_SIPHON_ALPHA', riverName: 'Aethel-Silt Streamline', angleRad: 0.42, sourceRadiusKm: 480, targetHorizonRadiusKm: 285, sourceCoord: { x: 3760, y: 2780 }, sinkCoord: { x: 3040, y: 2460 }, fluxCubicMetersPerSec: 840, extraDimensionalSignature: 'ORPHIC_RIFT_01', requiresMountainWatershed: false, active: true },
        { id: 'INFINITY_SIPHON_BETA', riverName: 'Vellum-Marrow Streamline', angleRad: 1.98, sourceRadiusKm: 520, targetHorizonRadiusKm: 285, sourceCoord: { x: 1240, y: 3790 }, sinkCoord: { x: 1550, y: 3050 }, fluxCubicMetersPerSec: 920, extraDimensionalSignature: 'ORPHIC_RIFT_02', requiresMountainWatershed: false, active: true },
        { id: 'INFINITY_SIPHON_GAMMA', riverName: 'Glass-Choir Streamline', angleRad: 3.55, sourceRadiusKm: 495, targetHorizonRadiusKm: 285, sourceCoord: { x: 210, y: 1240 }, sinkCoord: { x: 940, y: 1550 }, fluxCubicMetersPerSec: 790, extraDimensionalSignature: 'ORPHIC_RIFT_03', requiresMountainWatershed: false, active: true },
        { id: 'INFINITY_SIPHON_DELTA', riverName: 'Salt-Cradle Streamline', angleRad: 5.12, sourceRadiusKm: 540, targetHorizonRadiusKm: 285, sourceCoord: { x: 2760, y: 210 }, sinkCoord: { x: 2450, y: 950 }, fluxCubicMetersPerSec: 880, extraDimensionalSignature: 'ORPHIC_RIFT_04', requiresMountainWatershed: false, active: true }
    ],

    generateIdealBlueprint() {
        const watershed = {
            id: 'MOUNTAIN_RING_WATERSHED',
            name: 'The Mountain Ring (Primary Watershed)',
            innerRadiusKm: 100,
            outerRadiusKm: 280,
            overworldInnerRadiusPx: 980,
            overworldOuterRadiusPx: 1360,
            baseRimElevationMeters: 120.0,
            peakElevationMeters: 2620.0
        };

        const sink = {
            id: 'GREAT_LAKE_SINK',
            name: 'The Great Lake (Primary Basin Sink)',
            centerX: 2000,
            centerY: 2000,
            diameterMiles: 250,
            radiusMeters: 201167.5,
            overworldRadiusPx: 320,
            maxDepthMeters: 80.0,
            sinkElevationMeters: -45.0
        };

        const innerRivers = [];
        for (let i = 0; i < 8; i++) {
            const plate = this.TECTONIC_PLATE_VECTORS[i % this.TECTONIC_PLATE_VECTORS.length];
            const theta = plate.strikeAngleRad + (i >= 4 ? Math.PI * 0.25 : 0);
            const sourceR = 1140;
            const sinkR = 260;
            const sourceX = Math.round(2000 + Math.cos(theta) * sourceR);
            const sourceY = Math.round(2000 + Math.sin(theta) * sourceR);
            const sinkX = Math.round(2000 + Math.cos(theta) * sinkR);
            const sinkY = Math.round(2000 + Math.sin(theta) * sinkR);

            const waypoints = [];
            const steps = 10;
            for (let s = 0; s <= steps; s++) {
                const t = s / steps;
                const r = sourceR * (1 - t) + sinkR * t;
                const meander = Math.sin(t * Math.PI * 2) * 0.04;
                const wx = Math.round(2000 + Math.cos(theta + meander) * r);
                const wy = Math.round(2000 + Math.sin(theta + meander) * r);
                const elev = Number((1450 * Math.pow(1 - t, 1.5) - 45 * t).toFixed(2));
                waypoints.push({ step: s, x: wx, y: wy, elevationMeters: elev });
            }

            innerRivers.push({
                id: `ORPHIC_RIVER_${i + 1}`,
                name: `Orphic Tributary #${i + 1} (${plate.name})`,
                sourceType: 'MOUNTAIN_RING_WATERSHED',
                sinkType: 'GREAT_LAKE_SINK',
                tectonicPlateId: plate.id,
                source: { x: sourceX, y: sourceY, elevationMeters: waypoints[0].elevationMeters, region: 'MOUNTAIN_RING' },
                sink: { x: sinkX, y: sinkY, elevationMeters: waypoints[waypoints.length - 1].elevationMeters, region: 'GREAT_LAKE' },
                waypoints
            });
        }
        const duneSiphonRivers = this.DUNE_INFINITY_FEEDS.map((feed, idx) => {
            const waypoints = [];
            const steps = 8;
            for (let s = 0; s <= steps; s++) {
                const t = s / steps;
                const wx = Math.round(feed.sourceCoord.x * (1 - t) + feed.sinkCoord.x * t);
                const wy = Math.round(feed.sourceCoord.y * (1 - t) + feed.sinkCoord.y * t);
                const hydraulicHead = Number((180 * (1 - t) + 15).toFixed(2));
                waypoints.push({ step: s, x: wx, y: wy, hydraulicHeadMeters: hydraulicHead });
            }
            return {
                id: `DUNE_SIPHON_RIVER_${idx + 1}`,
                name: feed.riverName,
                anomalyId: feed.id,
                sourceType: 'EXTRA_DIMENSIONAL_INFINITY_FEED',
                sinkType: 'MOUNTAIN_EVENT_HORIZON_SILT_LOCK',
                requiresMountainWatershed: false,
                extraDimensionalSignature: feed.extraDimensionalSignature,
                fluxCubicMetersPerSec: feed.fluxCubicMetersPerSec,
                source: { ...feed.sourceCoord, radiusKm: feed.sourceRadiusKm, hydraulicHeadMeters: waypoints[0].hydraulicHeadMeters },
                sink: { ...feed.sinkCoord, radiusKm: feed.targetHorizonRadiusKm, hydraulicHeadMeters: waypoints[waypoints.length - 1].hydraulicHeadMeters },
                waypoints
            };
        });

        this.idealBlueprint = {
            version: 'ORPHIC-BLUEPRINT-1.0',
            isIntact: true,
            primaryWatershed: watershed,
            primarySink: sink,
            tectonicPlates: this.TECTONIC_PLATE_VECTORS,
            innerRivers,
            duneSiphonRivers,
            duneInfinityFeeds: this.DUNE_INFINITY_FEEDS
        };
        return this.idealBlueprint;
    },

    computeTectonicElevationAt(x, y) {
        const dx = (Number(x) || 2000) - 2000;
        const dy = (Number(y) || 2000) - 2000;
        const dist = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        let directionalChainBonus = 0;
        for (const plate of this.TECTONIC_PLATE_VECTORS) {
            const nx = dx * Math.cos(plate.strikeAngleRad) + dy * Math.sin(plate.strikeAngleRad);
            const ridgeWave = Math.cos(nx * plate.ridgeFrequency);
            const align = Math.max(0, Math.cos(angle - plate.strikeAngleRad));
            directionalChainBonus = Math.max(directionalChainBonus, ((ridgeWave + 1) * 0.5) * plate.convergenceMag * (0.5 + 0.5 * align));
        }
        if (dist <= 320) return -45.0 * (1 - Math.pow(dist / 320, 2));
        if (dist <= 980) {
            const t = (dist - 320) / (980 - 320);
            return Number((Math.pow(t, 1.8) * 120.0 + directionalChainBonus * 8).toFixed(2));
        }
        if (dist <= 1360) {
            const mt = (dist - 980) / (1360 - 980);
            const profile = Math.sin(mt * Math.PI);
            return Number((120.0 + profile * 1850 * (0.55 + directionalChainBonus)).toFixed(2));
        }
        return Number((15.0 + directionalChainBonus * 12).toFixed(2));
    },

    auditHydrologyLaws() {
        const bp = this.idealBlueprint || this.generateIdealBlueprint();
        if (!bp) return { valid: false, reason: 'IdealBlueprint has been wiped by Geometer termination.' };
        const violations = [];
        if (bp.primaryWatershed?.id !== 'MOUNTAIN_RING_WATERSHED') violations.push('Primary watershed is not MOUNTAIN_RING_WATERSHED.');
        if (bp.primarySink?.id !== 'GREAT_LAKE_SINK') violations.push('Primary sink is not GREAT_LAKE_SINK.');
        if (!Array.isArray(bp.tectonicPlates) || bp.tectonicPlates.length < 4) violations.push('Tectonic plate vectors missing.');

        for (const river of (bp.innerRivers || [])) {
            const srcDist = Math.hypot(river.source.x - 2000, river.source.y - 2000);
            const snkDist = Math.hypot(river.sink.x - 2000, river.sink.y - 2000);
            if (srcDist < bp.primaryWatershed.overworldInnerRadiusPx || srcDist > bp.primaryWatershed.overworldOuterRadiusPx) {
                violations.push(`River ${river.id} source is outside Mountain Ring Watershed.`);
            }
            if (snkDist > bp.primarySink.overworldRadiusPx) {
                violations.push(`River ${river.id} sink does not terminate inside Great Lake Sink.`);
            }
            for (let i = 1; i < river.waypoints.length; i++) {
                if (river.waypoints[i].elevationMeters >= river.waypoints[i - 1].elevationMeters) {
                    violations.push(`River ${river.id} violates gravity at step ${i}.`);
                }
            }
        }

        for (const dRiver of (bp.duneSiphonRivers || [])) {
            if (dRiver.sourceType !== 'EXTRA_DIMENSIONAL_INFINITY_FEED' || dRiver.requiresMountainWatershed !== false) {
                violations.push(`Dune river ${dRiver.id} is not an extra-dimensional Infinity Feed.`);
            }
            if (dRiver.source.radiusKm <= dRiver.sink.radiusKm) {
                violations.push(`Dune river ${dRiver.id} does not flow inward toward Event Horizon.`);
            }
            for (let i = 1; i < dRiver.waypoints.length; i++) {
                if (dRiver.waypoints[i].hydraulicHeadMeters >= dRiver.waypoints[i - 1].hydraulicHeadMeters) {
                    violations.push(`Dune river ${dRiver.id} violates hydraulic siphon gradient at step ${i}.`);
                }
            }
        }

        return {
            valid: violations.length === 0,
            blueprintVersion: bp.version,
            watershedId: bp.primaryWatershed.id,
            sinkId: bp.primarySink.id,
            tectonicPlateCount: bp.tectonicPlates.length,
            innerRiverCount: bp.innerRivers.length,
            duneInfinityFeedCount: bp.duneSiphonRivers.length,
            violations
        };
    }
};
OrphicHydrologyBlueprint.generateIdealBlueprint();
rootScope.OrphicHydrologyBlueprint = OrphicHydrologyBlueprint;
// ============================================================================
// 5.93 HYDRAULIC PRESSURE REGISTRY & DRAINAGE BASIN GOVERNANCE
//      (Volumetric Flow, Upstream Siphoning, Tether-Breach Rerouting & Fact Minting)
// ============================================================================
export const HydraulicPressureRegistry = rootScope.HydraulicPressureRegistry || {
    riverNodes: new Map(),
    drainageDiscrepancies: [],
    breachRerouteHistory: [],

    RIVER_PARISH_TOPOLOGY: {
        ORPHIC_RIVER_1: { upstreamHouse: 'House Terminus',    downstreamHouse: 'House Oakheart',  baseFlowCubicM: 420 },
        ORPHIC_RIVER_2: { upstreamHouse: 'House Ashen',       downstreamHouse: 'House Mire',      baseFlowCubicM: 390 },
        ORPHIC_RIVER_3: { upstreamHouse: 'House Grim',        downstreamHouse: 'House Hollow',    baseFlowCubicM: 450 },
        ORPHIC_RIVER_4: { upstreamHouse: 'House Bleak',       downstreamHouse: 'House Shadowfen', baseFlowCubicM: 410 },
        ORPHIC_RIVER_5: { upstreamHouse: 'House Blightwatch', downstreamHouse: 'House Blackwood', baseFlowCubicM: 380 },
        ORPHIC_RIVER_6: { upstreamHouse: 'House Gloom',       downstreamHouse: 'House Crow',      baseFlowCubicM: 360 },
        ORPHIC_RIVER_7: { upstreamHouse: 'House Wraith',      downstreamHouse: 'House Widow',     baseFlowCubicM: 440 },
        ORPHIC_RIVER_8: { upstreamHouse: 'House Cull',        downstreamHouse: 'House Aethel',    baseFlowCubicM: 510 }
    },

    initFromBlueprint() {
        this.riverNodes.clear();
        const bp = OrphicHydrologyBlueprint.idealBlueprint || OrphicHydrologyBlueprint.generateIdealBlueprint();
        if (!bp || !Array.isArray(bp.innerRivers)) return this.riverNodes;

        for (const river of bp.innerRivers) {
            const topo = this.RIVER_PARISH_TOPOLOGY[river.id] || {
                upstreamHouse: 'House Mire',
                downstreamHouse: 'House Aethel',
                baseFlowCubicM: 400
            };
            const elevDrop = Math.max(10, river.source.elevationMeters - river.sink.elevationMeters);
            const horizDist = Math.max(1, Math.hypot(river.source.x - river.sink.x, river.source.y - river.sink.y));
            const slopeGradient = Number((elevDrop / horizDist).toFixed(3));
            const maxCapacity = Math.round(topo.baseFlowCubicM * (1 + slopeGradient * 0.45));

            this.riverNodes.set(river.id, {
                riverId: river.id,
                name: river.name,
                upstreamHouse: topo.upstreamHouse,
                downstreamHouse: topo.downstreamHouse,
                slopeGradient,
                baseFlowCubicM: topo.baseFlowCubicM,
                expectedInflowCubicM: topo.baseFlowCubicM,
                actualOutflowCubicM: topo.baseFlowCubicM,
                siphonedCubicM: 0,
                waterPressureIndex: 25,
                maxCapacityCubicM: maxCapacity,
                dammedOrImpounded: false,
                rerouted: false,
                waypoints: river.waypoints.map(wp => ({ ...wp }))
            });
        }
        return this.riverNodes;
    },

    siphonOrImpoundUpstream(riverId = 'ORPHIC_RIVER_2', siphonRatio = 0.35, buildDam = false) {
        if (this.riverNodes.size === 0) this.initFromBlueprint();
        const node = this.riverNodes.get(riverId);
        if (!node) return { success: false, message: `Unknown Orphic river ID: ${riverId}` };

        const ratio = Math.max(0.05, Math.min(0.85, Number(siphonRatio) || 0.35));
        node.siphonedCubicM = Math.round(node.expectedInflowCubicM * ratio);
        node.actualOutflowCubicM = Math.max(20, node.expectedInflowCubicM - node.siphonedCubicM);
        node.dammedOrImpounded = Boolean(buildDam);
        node.waterPressureIndex = Math.min(100, Math.round(25 + ratio * 75 + (buildDam ? 35 : 0)));

        const day = rootScope.EngineParams?.worldDay || 1;
        const discrepancy = {
            id: `hydro_leak_${day}_${this.drainageDiscrepancies.length + 1}`,
            day,
            riverId: node.riverId,
            riverName: node.name,
            upstreamCulprit: node.upstreamHouse,
            downstreamVictim: node.downstreamHouse,
            expectedInflowCubicM: node.expectedInflowCubicM,
            actualOutflowCubicM: node.actualOutflowCubicM,
            missingVolumeCubicM: node.siphonedCubicM,
            waterPressureIndex: node.waterPressureIndex
        };
        this.drainageDiscrepancies.unshift(discrepancy);

        CampaignManager.mutateWarBoard(
            node.downstreamHouse,
            -4,
            'SKIRMISH',
            `Downstream aquifer starved (-${node.siphonedCubicM} m³/s siphoned on ${node.name} by ${node.upstreamHouse})`
        );

        const fact = RealityEditorVault.discoverFact({
            title: `Hydrological Sluice Discrepancy on ${node.name}`,
            source: `Sluice-Gauge Audit (${node.expectedInflowCubicM} m³/s inflow vs. ${node.actualOutflowCubicM} m³/s outflow)`,
            targetHouse: node.upstreamHouse,
            valueFuel: 14,
            valueRes: 18,
            costPaid: '1 Field Scribe Survey & Sluice Sounding Lead',
            riskDesc: `Proves ${node.upstreamHouse} is illegally impounding ${node.siphonedCubicM} m³/s of watershed flow from ${node.downstreamHouse}.`
        });

        let breachResult = null;
        const h = CampaignManager?.state?.house || {};
        const chainThreshold = Math.min(85, h.chainsIntegrity ?? 80);
        if (node.waterPressureIndex >= chainThreshold) {
            breachResult = this.triggerCatastrophicHydrologicalBreach(riverId);
        }

        return {
            success: true,
            riverNode: node,
            discrepancy,
            factDossier: fact,
            breachTriggered: Boolean(breachResult),
            breachResult
        };
    },
    triggerCatastrophicHydrologicalBreach(riverId = 'ORPHIC_RIVER_2') {
        if (this.riverNodes.size === 0) this.initFromBlueprint();
        const node = this.riverNodes.get(riverId);
        if (!node) return null;

        node.rerouted = true;
        const midIdx = Math.floor(node.waypoints.length / 2);
        const breachWp = node.waypoints[midIdx] || { x: 2150, y: 1850, elevationMeters: 240 };

        for (let i = midIdx; i < node.waypoints.length - 1; i++) {
            node.waypoints[i].x += 45;
            node.waypoints[i].y -= 35;
            node.waypoints[i].elevationMeters = Number((node.waypoints[i].elevationMeters - 12.5).toFixed(2));
        }

        const sectorKey = `${breachWp.x},${breachWp.y}`;
        MaterialRegistry.permuteMaterialProperties('STONE_BASALT', 'hardness', 'RESIN_SIPHON', 'elasticity', sectorKey, `sluice_breach_${riverId}`);

        const h = CampaignManager?.state?.house;
        if (h) {
            h.chainsIntegrity = Math.max(15, (h.chainsIntegrity ?? 100) - 12);
        }
        if (rootScope.CivilizationState?.scalars) {
            rootScope.CivilizationState.scalars.MATERIAL_STRESS = Math.min(0.99, (rootScope.CivilizationState.scalars.MATERIAL_STRESS || 0.2) + 0.08);
        }

        const record = {
            id: `hydro_breach_${Date.now()}_${this.breachRerouteHistory.length + 1}`,
            day: rootScope.EngineParams?.worldDay || 1,
            riverId: node.riverId,
            riverName: node.name,
            breachCoord: { x: breachWp.x, y: breachWp.y },
            sectorKey,
            upstreamHouse: node.upstreamHouse,
            downstreamHouse: node.downstreamHouse,
            newWaypoints: node.waypoints
        };
        this.breachRerouteHistory.unshift(record);
        rootScope.EventBus?.emit('CATASTROPHIC_HYDROLOGICAL_BREACH', record);
        return record;
    },

    auditDrainageLedger() {
        if (this.riverNodes.size === 0) this.initFromBlueprint();
        let totalExpected = 0;
        let totalActual = 0;
        const activeLeaks = [];

        this.riverNodes.forEach(node => {
            totalExpected += node.expectedInflowCubicM;
            totalActual += node.actualOutflowCubicM;
            if (node.expectedInflowCubicM !== node.actualOutflowCubicM) {
                activeLeaks.push({
                    riverId: node.riverId,
                    upstreamHouse: node.upstreamHouse,
                    downstreamHouse: node.downstreamHouse,
                    deficitCubicM: node.expectedInflowCubicM - node.actualOutflowCubicM,
                    rerouted: node.rerouted
                });
            }
        });

        return {
            balanced: totalExpected === totalActual,
            totalExpectedCubicM: totalExpected,
            totalActualCubicM: totalActual,
            totalDeficitCubicM: totalExpected - totalActual,
            activeLeaks
        };
    },

    resetForNewRun() {
        this.drainageDiscrepancies = [];
        this.breachRerouteHistory = [];
        this.initFromBlueprint();
    }
};
HydraulicPressureRegistry.initFromBlueprint();
rootScope.HydraulicPressureRegistry = HydraulicPressureRegistry;



// ============================================================================
// 5.94 PHASE 2: THE GEOMETER (THE SYSTEMIC ACTOR) & HOST-ONLY VISIBILITY
// ============================================================================
export const HostVisibilityController = rootScope.HostVisibilityController || {
    isHost: true,

    setHostMode(isHostFlag = true) {
        this.isHost = Boolean(isHostFlag);
        return this.isHost;
    },

    filterForViewer(payload, viewerIsHost = this.isHost) {
        if (viewerIsHost) return payload;
        if (!payload || typeof payload !== 'object') return null;
        if (payload.visibility === 'HOST_ONLY') return null;
        const clone = { ...payload };
        delete clone.geometerState;
        delete clone.geometerDialogue;
        delete clone.geometerPosition;
        delete clone.voidTouchedFlicker;
        return clone;
    }
};
rootScope.HostVisibilityController = HostVisibilityController;

export const GeometerRegistry = rootScope.GeometerRegistry || {
    id: 'THE_GEOMETER',
    visibility: 'HOST_ONLY',
    alive: true,
    manifested: false,
    geologicalDissonance: 0.05,
    criticalThreshold: 0.65,
    dissolutionProgress: 0.0,
    dissolutionStage: 0,
    position: { x: 2000, y: 3180, sector: 'MOUNTAIN_RING_WATERSHED' },
    entropyMultiplier: 1.0,
    dialogueHistory: [],

    DISSOLUTION_DIALOGUE_STAGES: {
        0: {
            stage: 0,
            title: 'Stage I: The Intact Orphic Surveyor',
            range: [0.0, 0.25],
            lines: [
                'My plumb-line still strikes true against the Mountain Ring; the Great Lake receives its eight tributaries within tolerance.',
                'Do not move the boundary markers. The Ideal Blueprint is the only ledger holding the slope above the sink.'
            ]
        },
        1: {
            stage: 1,
            title: 'Stage II: The Calcifying Cartographer',
            range: [0.25, 0.50],
            lines: [
                'The chalk on my fingers has turned to basalt scree... my knees lock along the Terminus strike-vector.',
                'The rivers are forgetting their gradient. I must press my ribs into the fault-line to keep the watershed from inverting.'
            ]
        },
        2: {
            stage: 2,
            title: 'Stage III: The Basalt-Merged Topographer',
            range: [0.50, 0.75],
            lines: [
                'My collarbones are the northern escarpment now. Through my hollow shins, the Infinity Feed siphons brine into the dark.',
                'Where does my skin end and the granite contour begin? Step lightly—you are marching across my optic nerve.'
            ]
        },
        3: {
            stage: 3,
            title: 'Stage IV: The Horizon-Dissolved Monolith',
            range: [0.75, 1.00],
            lines: [
                '...[STRIKE: 1.92 RAD]... I am the ridge... the silt flows through my teeth... the Blueprint thins into white static...',
                '...measure... the sink... before the stone forgets its own weight...'
            ]
        }
    },

    setGeologicalDissonance(dissonanceValue = 0.05) {
        this.geologicalDissonance = Math.max(0.0, Math.min(1.0, Number(dissonanceValue) || 0));
        this.dissolutionProgress = Math.max(this.dissolutionProgress, this.geologicalDissonance);
        this.dissolutionStage = this.dissolutionProgress >= 0.75 ? 3 : (this.dissolutionProgress >= 0.50 ? 2 : (this.dissolutionProgress >= 0.25 ? 1 : 0));
        OrphicHydrologyBlueprint.geologicalDissonance = this.geologicalDissonance;
        if (rootScope.CivilizationState?.scalars) {
            rootScope.CivilizationState.scalars.GEOLOGICAL_DISSONANCE = this.geologicalDissonance;
        }
        if (this.alive && this.geologicalDissonance >= this.criticalThreshold) {
            this.manifestFromCollision({ dissonance: this.geologicalDissonance });
        }
        return this.getVisibleState(HostVisibilityController.isHost);
    },
    advanceNarrativeDecay(delta = 0.15) {
        if (!this.alive) return null;
        this.dissolutionProgress = Math.max(0.0, Math.min(1.0, Number((this.dissolutionProgress + delta).toFixed(2))));
        this.dissolutionStage = this.dissolutionProgress >= 0.75 ? 3 : (this.dissolutionProgress >= 0.50 ? 2 : (this.dissolutionProgress >= 0.25 ? 1 : 0));
        const stageObj = this.DISSOLUTION_DIALOGUE_STAGES[this.dissolutionStage];
        const line = stageObj.lines[this.dialogueHistory.length % stageObj.lines.length];
        const entry = {
            day: rootScope.EngineParams?.worldDay || 1,
            stage: this.dissolutionStage,
            stageTitle: stageObj.title,
            dissolutionProgress: this.dissolutionProgress,
            dialogue: line,
            position: { ...this.position },
            visibility: 'HOST_ONLY'
        };
        this.dialogueHistory.unshift(entry);
        return this.getVisibleState(HostVisibilityController.isHost);
    },

    manifestFromCollision(sectorState = {}) {
        if (!this.alive) return { manifested: false, reason: 'THE_GEOMETER_DECEASED' };
        this.manifested = true;
        this.position = {
            x: sectorState.x || ForestOverworldEngine?.partyX || 2140,
            y: sectorState.y || ForestOverworldEngine?.partyY || 2260,
            sector: sectorState.sector || 'ACTIVE_DISSONANCE_FAULT'
        };
        this.advanceNarrativeDecay(0.08);
        const latestDialogue = this.dialogueHistory[0]?.dialogue || this.DISSOLUTION_DIALOGUE_STAGES[this.dissolutionStage].lines[0];
        if (HostVisibilityController.isHost) {
            rootScope.EventBus?.emit('GEOMETER_MANIFESTED_HOST_ONLY', {
                position: this.position,
                dissolutionStage: this.dissolutionStage,
                dialogue: latestDialogue
            });
        }
        return {
            manifested: true,
            position: { ...this.position },
            dissolutionStage: this.dissolutionStage,
            dialogue: latestDialogue
        };
    },

    getVisibleState(viewerIsHost = HostVisibilityController.isHost) {
        if (!viewerIsHost) {
            return {
                visible: false,
                manifested: false,
                position: null,
                dialogue: null,
                stageTitle: null
            };
        }
        const stageObj = this.DISSOLUTION_DIALOGUE_STAGES[this.dissolutionStage] || this.DISSOLUTION_DIALOGUE_STAGES[0];
        const currentDialogue = this.dialogueHistory[0]?.dialogue || stageObj.lines[0];
        return {
            visible: true,
            id: this.id,
            alive: this.alive,
            manifested: this.manifested,
            geologicalDissonance: this.geologicalDissonance,
            dissolutionProgress: this.dissolutionProgress,
            dissolutionStage: this.dissolutionStage,
            stageTitle: stageObj.title,
            position: { ...this.position },
            dialogue: currentDialogue,
            entropyMultiplier: this.entropyMultiplier,
            idealBlueprintIntact: Boolean(OrphicHydrologyBlueprint.idealBlueprint)
        };
    },

    killGeometer(killerId = 'HOST_OPERATIVE') {
        if (!this.alive) {
            return { success: false, alreadyDead: true, entropyMultiplier: this.entropyMultiplier };
        }
        this.alive = false;
        this.manifested = false;
        this.entropyMultiplier = 10.0;
        OrphicHydrologyBlueprint.entropyMultiplier = 10.0;
        OrphicHydrologyBlueprint.idealBlueprint = null;
        if (rootScope.CivilizationState) {
            rootScope.CivilizationState.entropyMultiplier = 10.0;
            rootScope.CivilizationState.idealBlueprintIntact = false;
            if (rootScope.CivilizationState.scalars) {
                rootScope.CivilizationState.scalars.WORLD_ENTROPY = Math.min(0.99, (rootScope.CivilizationState.scalars.WORLD_ENTROPY || 0.1) * 10);
                rootScope.CivilizationState.scalars.GEOLOGICAL_DISSONANCE = 0.99;
            }
        }
        const msg = `💀📐 [THE GEOMETER SLAIN BY ${killerId}] The Orphic Surveyor has shattered into lifeless scree! IdealBlueprint WIPED (null). Global EntropyMultiplier accelerated to 10x!`;
        if (HostVisibilityController.isHost) {
            LogDispatchManager.dispatches.unshift({
                id: `geometer_slain_${Date.now()}`,
                day: rootScope.EngineParams?.worldDay || 1,
                type: 'HOST-ONLY COSMOLOGICAL CATASTROPHE',
                sender: 'Orphic Theodolite Zero',
                title: '⚠️ THE GEOMETER SLAIN — IDEAL BLUEPRINT WIPED (10x ENTROPY)',
                body: msg,
                visibility: 'HOST_ONLY',
                read: false
            });
        }
        rootScope.EventBus?.emit('THE_GEOMETER_KILLED', {
            killerId,
            entropyMultiplier: 10.0,
            idealBlueprint: OrphicHydrologyBlueprint.idealBlueprint
        });
        return {
            success: true,
            alive: false,
            entropyMultiplier: this.entropyMultiplier,
            idealBlueprint: OrphicHydrologyBlueprint.idealBlueprint,
            message: msg
        };
    },

    resetForNewRun() {
        this.alive = true;
        this.manifested = false;
        this.geologicalDissonance = 0.05;
        this.dissolutionProgress = 0.0;
        this.dissolutionStage = 0;
        this.entropyMultiplier = 1.0;
        this.dialogueHistory = [];
        this.position = { x: 2000, y: 3180, sector: 'MOUNTAIN_RING_WATERSHED' };
        OrphicHydrologyBlueprint.entropyMultiplier = 1.0;
        OrphicHydrologyBlueprint.geologicalDissonance = 0.05;
        OrphicHydrologyBlueprint.generateIdealBlueprint();
    }
};
rootScope.GeometerRegistry = GeometerRegistry;

// ============================================================================
// 5.96 PHASE 3: STOCHASTIC MATERIAL PERMUTATION (THE CORRUPTION)
// ============================================================================
export const MaterialRegistry = rootScope.MaterialRegistry || {
    fractureChance: 1 / 100000, // 1 in 100,000 collision probability
    materials: {},
    permutationHistory: [],
    persistentSectorMapData: {},

    CANONICAL_MATERIAL_BLUEPRINTS: {
        WOOD_IRONBARK: { id: 'WOOD_IRONBARK', name: 'Ironbark Timber', category: 'WOOD', density: 1.15, hardness: 4.5, elasticity: 0.72, conductivity: 0.12, resonance: 0.35, isSolid: true, corrupted: false },
        STONE_BASALT: { id: 'STONE_BASALT', name: 'Columnar Basalt Stone', category: 'STONE', density: 2.95, hardness: 8.8, elasticity: 0.08, conductivity: 0.04, resonance: 0.65, isSolid: true, corrupted: false },
        RESIN_SIPHON: { id: 'RESIN_SIPHON', name: 'Siphon-Vine Cold Resin', category: 'FLUID', density: 1.08, hardness: 1.2, elasticity: 0.94, conductivity: 0.85, resonance: 0.90, isSolid: false, corrupted: false },
        GLASS_GLOOM: { id: 'GLASS_GLOOM', name: 'Gloom-Glass Silica', category: 'MINERAL', density: 2.40, hardness: 6.5, elasticity: 0.15, conductivity: 0.45, resonance: 0.82, isSolid: true, corrupted: false }
    },

    PERMUTABLE_PROPERTIES: ['density', 'hardness', 'elasticity', 'conductivity', 'resonance'],

    init() {
        this.materials = {};
        for (const [k, v] of Object.entries(this.CANONICAL_MATERIAL_BLUEPRINTS)) {
            this.materials[k] = { ...v };
        }
        return this.materials;
    },

    getMaterial(materialId) {
        if (!this.materials || Object.keys(this.materials).length === 0) this.init();
        return this.materials[materialId] || null;
    },

    permuteMaterialProperties(matIdA = 'WOOD_IRONBARK', propA = 'density', matIdB = 'STONE_BASALT', propB = 'hardness', sectorKey = '2000,2000', objectId = null) {
        if (!this.materials || Object.keys(this.materials).length === 0) this.init();
        const matA = this.materials[matIdA];
        const matB = this.materials[matIdB];
        if (!matA || !matB || matA[propA] === undefined || matB[propB] === undefined) {
            return { success: false, message: 'Invalid materials or properties for permutation.' };
        }

        const oldValA = matA[propA];
        const oldValB = matB[propB];
        matA[propA] = oldValB;
        matB[propB] = oldValA;
        matA.corrupted = true;
        matB.corrupted = true;

        const day = rootScope.EngineParams?.worldDay || 1;
        const fractureId = `fracture_${day}_${this.permutationHistory.length + 1}`;
        const objKey = objectId || `obj_${sectorKey}_${matIdA}_${matIdB}`;

        this.persistentSectorMapData[sectorKey] ??= { sectorKey, corruptedObjects: {}, terrainPermutations: [] };
        this.persistentSectorMapData[sectorKey].corruptedObjects[objKey] = {
            objectId: objKey,
            fractureId,
            day,
            sectorKey,
            materialA: matIdA,
            propertyA: propA,
            newValA: matA[propA],
            materialB: matIdB,
            propertyB: propB,
            newValB: matB[propB],
            isSolid: matA.isSolid,
            persistent: true
        };

        const record = {
            fractureId,
            day,
            sectorKey,
            objectId: objKey,
            swapped: `${matIdA}.${propA} (${oldValA} -> ${matA[propA]}) <-> ${matIdB}.${propB} (${oldValB} -> ${matB[propB]})`,
            materialAState: { ...matA },
            materialBState: { ...matB }
        };
        this.permutationHistory.unshift(record);

        // Increase Geological Dissonance whenever reality fractures
        const nextDissonance = Math.min(1.0, Number(((GeometerRegistry.geologicalDissonance || 0.05) + 0.12).toFixed(2)));
        GeometerRegistry.setGeologicalDissonance(nextDissonance);

        rootScope.EventBus?.emit('REALITY_FRACTURE_PERMUTATION', record);
        return {
            success: true,
            fractured: true,
            record,
            persistentSector: this.persistentSectorMapData[sectorKey]
        };
    },

    evaluateCollisionFracture(options = {}) {
        if (!this.materials || Object.keys(this.materials).length === 0) this.init();
        const entropyMult = GeometerRegistry.entropyMultiplier || 1.0;
        const effectiveChance = this.fractureChance * entropyMult;
        const roll = options.forceRoll !== undefined ? Number(options.forceRoll) : Math.random();

        if (roll < effectiveChance || options.forceTrigger === true) {
            const matKeys = Object.keys(this.materials);
            const matIdA = options.matIdA || matKeys[0]; // WOOD_IRONBARK
            const matIdB = options.matIdB || matKeys[1]; // STONE_BASALT
            const propA = options.propA || 'density';
            const propB = options.propB || 'hardness';
            const sectorKey = options.sectorKey || `${Math.round(ForestOverworldEngine?.partyX || 2000)},${Math.round(ForestOverworldEngine?.partyY || 2000)}`;
            return this.permuteMaterialProperties(matIdA, propA, matIdB, propB, sectorKey, options.objectId);
        }
        return { success: true, fractured: false, roll, threshold: effectiveChance };
    },

    getPersistentSectorData(sectorKey) {
        return this.persistentSectorMapData[sectorKey] || null;
    },

    resetForNewRun() {
        this.init();
        this.permutationHistory = [];
        this.persistentSectorMapData = {};
    }
};
MaterialRegistry.init();
rootScope.MaterialRegistry = MaterialRegistry;

// ============================================================================
// 5.98 PHASE 4: PHASE-SHIFT BREACHES (QUANTUM TUNNELLING & REALITY EVICTION)
// ============================================================================
export const PhaseShiftBreachEngine = rootScope.PhaseShiftBreachEngine || {
    breachProbabilityPerTick: 1e-7, // 10^-7 per-tick Phase-Shift Breach hazard
    breachedObjects: new Map(),
    evictionHistory: [],
    activeCorruptionZones: [],

    evaluateTickBreach(options = {}) {
        const entropyMult = GeometerRegistry.entropyMultiplier || 1.0;
        const effectiveProb = this.breachProbabilityPerTick * entropyMult;
        const roll = options.forceRoll !== undefined ? Number(options.forceRoll) : Math.random();

        if (roll < effectiveProb || options.forceBreach === true) {
            const objId = options.objectId || `breach_obj_${Date.now()}_${this.breachedObjects.size + 1}`;
            const gx = options.gx !== undefined ? Number(options.gx) : 10;
            const gy = options.gy !== undefined ? Number(options.gy) : 10;
            const worldX = options.worldX !== undefined ? Number(options.worldX) : (ForestOverworldEngine?.partyX || 2260);
            const worldY = options.worldY !== undefined ? Number(options.worldY) : (ForestOverworldEngine?.partyY || 2180);

            const breachedObj = {
                objectId: objId,
                isSolid: false,
                breached: true,
                breachRoll: roll,
                gx,
                gy,
                worldX,
                worldY,
                materialId: options.materialId || 'STONE_BASALT',
                day: rootScope.EngineParams?.worldDay || 1
            };
            this.breachedObjects.set(objId, breachedObj);
            rootScope.EventBus?.emit('PHASE_SHIFT_BREACH_DETECTED', breachedObj);
            return { breached: true, object: breachedObj, threshold: effectiveProb };
        }
        return { breached: false, roll, threshold: effectiveProb };
    },
    evaluateActorOverlap(actor = {}, objectOrId = null, options = {}) {
        const obj = typeof objectOrId === 'string'
            ? this.breachedObjects.get(objectOrId)
            : (objectOrId || Array.from(this.breachedObjects.values())[0]);

        if (!obj || obj.isSolid !== false) {
            return { evicted: false, reason: 'Object is still solid or unbreached.' };
        }

        const actorGX = actor.gx !== undefined ? Number(actor.gx) : obj.gx;
        const actorGY = actor.gy !== undefined ? Number(actor.gy) : obj.gy;
        const overlaps = (actorGX === obj.gx && actorGY === obj.gy) || options.forceOverlap === true;
        if (!overlaps) {
            return { evicted: false, reason: 'Actor coordinates do not overlap breached object.' };
        }

        // 1. REALITY EVICTION PROTOCOL: Random Overworld Teleport
        const prevX = ForestOverworldEngine?.partyX || 2260;
        const prevY = ForestOverworldEngine?.partyY || 2180;
        const seedOffset = (this.evictionHistory.length + 1) * 7919;
        const randAngle = options.teleportAngleRad !== undefined
            ? Number(options.teleportAngleRad)
            : ((seedOffset % 360) / 360) * Math.PI * 2;
        const randRadius = options.teleportRadiusPx !== undefined
            ? Number(options.teleportRadiusPx)
            : 450 + (seedOffset % 950);

        const destX = Math.max(120, Math.min(3880, Math.round(2000 + Math.cos(randAngle) * randRadius)));
        const destY = Math.max(120, Math.min(3880, Math.round(2000 + Math.sin(randAngle) * randRadius)));

        if (ForestOverworldEngine) {
            ForestOverworldEngine.partyX = destX;
            ForestOverworldEngine.partyY = destY;
            ForestOverworldEngine.isMoving = false;
            ForestOverworldEngine.updateExploredArea(destX, destY, 360);
        }

        // 2. CORRUPTION BURST: 5x5 Tile CORRUPTION_ZONE permuting local terrain
        const centerGX = Math.max(2, Math.min(17, actorGX));
        const centerGY = Math.max(2, Math.min(17, actorGY));
        const corruptedTiles = [];
        for (let dx = -2; dx <= 2; dx++) {
            for (let dy = -2; dy <= 2; dy++) {
                const tx = centerGX + dx;
                const ty = centerGY + dy;
                corruptedTiles.push({
                    gx: tx,
                    gy: ty,
                    zoneType: 'CORRUPTION_ZONE',
                    permutedCoverType: (Math.abs(dx) + Math.abs(dy)) % 2 === 0 ? 'LIQUID_BASALT_PILLAR' : 'PETRIFIED_RESIN_BRACKEN',
                    isCorrupted: true
                });
            }
        }

        const sectorKey = `${destX},${destY}`;
        MaterialRegistry.permuteMaterialProperties('STONE_BASALT', 'hardness', 'WOOD_IRONBARK', 'elasticity', sectorKey, obj.objectId);
        MaterialRegistry.persistentSectorMapData[sectorKey] ??= { sectorKey, corruptedObjects: {}, terrainPermutations: [] };
        const corruptionZone = {
            id: `corruption_zone_${Date.now()}_${this.activeCorruptionZones.length + 1}`,
            type: 'CORRUPTION_ZONE',
            width: 5,
            height: 5,
            tileCount: corruptedTiles.length,
            centerGX,
            centerGY,
            worldX: destX,
            worldY: destY,
            sectorKey,
            tiles: corruptedTiles,
            day: rootScope.EngineParams?.worldDay || 1
        };
        this.activeCorruptionZones.unshift(corruptionZone);
        MaterialRegistry.persistentSectorMapData[sectorKey].terrainPermutations.push(corruptionZone);

        if (ForestOverworldEngine?.localTacticalMap) {
            ForestOverworldEngine.localTacticalMap.corruptionZones ??= [];
            ForestOverworldEngine.localTacticalMap.corruptionZones.push(corruptionZone);
        }

        const evictionRecord = {
            id: `eviction_${Date.now()}_${this.evictionHistory.length + 1}`,
            actorId: actor.id || actor.agentId || 'agt_1',
            actorName: actor.name || 'Vanguard Operative',
            breachedObjectId: obj.objectId,
            fromWorld: { x: prevX, y: prevY },
            toWorld: { x: destX, y: destY },
            corruptionZone,
            day: rootScope.EngineParams?.worldDay || 1
        };
        this.evictionHistory.unshift(evictionRecord);

        const msg = `🌀⚡ [PHASE-SHIFT BREACH & REALITY EVICTION] ${evictionRecord.actorName} overlapped non-solid breached object [${obj.objectId} | isSolid: false]! Quantum-tunnelled from (${prevX}, ${prevY}) to (${destX}, ${destY}) and erupted a 5x5 (${corruptionZone.tileCount}-tile) CORRUPTION_ZONE!`;
        LogDispatchManager.dispatches.unshift({
            id: evictionRecord.id,
            day: evictionRecord.day,
            type: 'QUANTUM PHASE-SHIFT BREACH',
            sender: 'OCP Spatial Seismograph',
            title: `Phase-Shift Eviction to (${destX}, ${destY}) & 5x5 Corruption Burst`,
            body: msg,
            read: false
        });
        rootScope.EventBus?.emit('REALITY_EVICTION_EXECUTED', evictionRecord);

        return {
            evicted: true,
            teleportedFrom: evictionRecord.fromWorld,
            teleportedTo: evictionRecord.toWorld,
            corruptionZone,
            record: evictionRecord,
            message: msg
        };
    },

    resetForNewRun() {
        this.breachedObjects.clear();
        this.evictionHistory = [];
        this.activeCorruptionZones = [];
    }
};
rootScope.PhaseShiftBreachEngine = PhaseShiftBreachEngine;
// ============================================================================
// 5.99 PHASE 5: VOID-TOUCHED AGENTS (FRACTAL BLOOM, WEIBULL SPIKES & SHATTER EVENT)
// ============================================================================
export const VoidTouchedRegistry = rootScope.VoidTouchedRegistry || {
    voidFractures: [],
    shatterHistory: [],

    rollWeibullPowerSpike(voidTaint = 0.35, options = {}) {
        const taint = Math.max(0.01, Math.min(1.0, Number(voidTaint) || 0.35));
        const u = options.uniformRoll !== undefined
            ? Math.max(0.001, Math.min(0.999, Number(options.uniformRoll)))
            : Math.max(0.001, Math.min(0.999, Math.random()));
        const k = options.shapeK !== undefined ? Number(options.shapeK) : 0.72;
        const lambda = options.scaleLambda !== undefined ? Number(options.scaleLambda) : (4.5 + taint * 14.0);
        const rawSpike = lambda * Math.pow(-Math.log(1 - u), 1 / k);
        return Number(Math.max(1.5, Math.min(48.0, rawSpike)).toFixed(2));
    },

    fractureAgentName(name = 'Operative', voidTaint = 0.0, viewerIsHost = HostVisibilityController.isHost) {
        if (!viewerIsHost || voidTaint < 0.35) return String(name);
        const chars = String(name).split('');
        const glyphs = ['░', '▒', '▓', '█', '◈', '‡', '§', 'Ø', '∆'];
        return chars.map((ch, idx) => {
            if (ch === ' ') return ' ';
            if (voidTaint >= 0.80 && idx % 2 === 1) {
                return `${glyphs[(idx + Math.round(voidTaint * 10)) % glyphs.length]}${ch}`;
            }
            if (voidTaint >= 0.50 && idx % 3 === 1) {
                return glyphs[idx % glyphs.length];
            }
            return ch;
        }).join('');
    },

    getFractalDecayUIModel(agentId, viewerIsHost = HostVisibilityController.isHost) {
        const agent = AgentRosterManager.agents.get(agentId);
        if (!agent) return null;
        const taint = Number(agent.voidTaint || 0);
        if (!viewerIsHost) {
            return {
                agentId: agent.id,
                displayName: agent.name,
                asciiModel: '[STANDARD_OPERATIVE_SILHOUETTE]',
                voidTaintVisible: false,
                corrupted: false
            };
        }
        const displayName = this.fractureAgentName(agent.name, taint, true);
        let asciiModel = '[ nominal // ╬═╬ ]';
        if (taint >= 0.80) {
            asciiModel = '░░▓█ [ERR::FRACTAL_HORIZON_OVERFLOW // ╬̸═̸╬̸] █▓░░';
        } else if (taint >= 0.50) {
            asciiModel = '▒▓ [WARN::VOID_LATTICE_DEGRADING // ╬░╬] ▓▒';
        } else if (taint > 0) {
            asciiModel = '◈ [BLOOM::WEIBULL_RESONANCE // ╬◈╬]';
        }
        return {
            agentId: agent.id,
            displayName,
            asciiModel,
            voidTaint: taint,
            voidTaintVisible: true,
            corrupted: taint >= 0.50
        };
    },
    inflictVoidTaint(agentId, taintDelta = 0.25, options = {}) {
        const agent = AgentRosterManager.agents.get(agentId);
        if (!agent || !agent.alive) {
            return { success: false, message: `Agent ${agentId} not found or already deceased/shattered.` };
        }

        const prevTaint = Number(agent.voidTaint || 0);
        const newTaint = Math.max(0.0, Math.min(1.0, Number((prevTaint + Number(taintDelta || 0)).toFixed(3))));
        agent.voidTaint = newTaint;
        agent.isVoidTouched = newTaint > 0;
        agent.fractalBloomSpikes ??= [];

        if (newTaint >= 1.0) {
            return this.triggerShatterEvent(agentId, options);
        }

        const spikeVal = this.rollWeibullPowerSpike(newTaint, options);
        const statKeys = ['meleeAtt', 'strength', 'stealth', 'lore', 'survival'];
        const targetStat = options.targetStat || statKeys[agent.fractalBloomSpikes.length % statKeys.length];
        agent.skills[targetStat] = Number(((agent.skills[targetStat] || 2) + spikeVal).toFixed(2));
        agent.fractalBloomSpikes.push({
            day: rootScope.EngineParams?.worldDay || 1,
            taint: newTaint,
            stat: targetStat,
            weibullSpike: spikeVal
        });

        const uiModel = this.getFractalDecayUIModel(agentId, HostVisibilityController.isHost);
        return {
            success: true,
            shattered: false,
            agentId: agent.id,
            voidTaint: newTaint,
            isVoidTouched: true,
            weibullSpike: { stat: targetStat, bonus: spikeVal },
            uiModel,
            message: `◈⚡ [VOID-TOUCHED FRACTAL BLOOM] ${uiModel.displayName} absorbed +${(taintDelta * 100).toFixed(0)}% VoidTaint (Now ${(newTaint * 100).toFixed(1)}%). Weibull Stat-Roller granted +${spikeVal} [${targetStat.toUpperCase()}]!`
        };
    },

    triggerShatterEvent(agentId, options = {}) {
        const agent = AgentRosterManager.agents.get(agentId);
        if (!agent) return { success: false, message: `Agent ${agentId} not found.` };

        agent.voidTaint = 1.0;
        agent.alive = false;
        agent.shatteredByVoid = true;
        AgentRosterManager.agents.delete(agentId);

        const day = rootScope.EngineParams?.worldDay || 1;
        const worldX = options.worldX ?? ForestOverworldEngine?.partyX ?? 2260;
        const worldY = options.worldY ?? ForestOverworldEngine?.partyY ?? 2180;
        const sectorKey = `${worldX},${worldY}`;

        const anomaly = {
            id: `VOID_FRACTURE_${day}_${this.voidFractures.length + 1}`,
            type: 'VOID_FRACTURE',
            formerAgentId: agent.id,
            formerAgentName: agent.name,
            worldX,
            worldY,
            sectorKey,
            day,
            weibullPeakPower: (agent.fractalBloomSpikes || []).reduce((acc, s) => acc + (s.weibullSpike || 0), 0),
            persistent: true
        };
        this.voidFractures.unshift(anomaly);

        MaterialRegistry.persistentSectorMapData[sectorKey] ??= { sectorKey, corruptedObjects: {}, terrainPermutations: [], voidFractures: [] };
        MaterialRegistry.persistentSectorMapData[sectorKey].voidFractures ??= [];
        MaterialRegistry.persistentSectorMapData[sectorKey].voidFractures.push(anomaly);

        const narrativeLog = `💥🕳️ [SHATTER EVENT — 1.0 VOID TAINT] At 100% VoidTaint, ${agent.name}'s fractal lattice reached supercriticality and shattered into a permanent [${anomaly.type}] anomaly at (${worldX}, ${worldY}), erasing them from the physical roster!`;
        const shatterRecord = {
            id: `shatter_${day}_${this.shatterHistory.length + 1}`,
            day,
            agentId: agent.id,
            agentName: agent.name,
            anomaly,
            narrativeLog
        };
        this.shatterHistory.unshift(shatterRecord);

        LogDispatchManager.dispatches.unshift({
            id: shatterRecord.id,
            day,
            type: 'VOID-TOUCHED SHATTER EVENT',
            sender: 'Orphic Anomaly Seismograph',
            title: `💥 SHATTER EVENT: ${agent.name} -> [${anomaly.id}]`,
            body: narrativeLog,
            read: false
        });
        CrucibleNarrativeEngine.processActorDeath({
            id: agent.id,
            name: agent.name,
            cause: `Shattered at 1.0 VoidTaint into ${anomaly.type} (${anomaly.id}) at (${worldX}, ${worldY})`
        });
        rootScope.EventBus?.emit('VOID_SHATTER_EVENT', shatterRecord);

        return {
            success: true,
            shattered: true,
            agentRemoved: !AgentRosterManager.agents.has(agentId),
            anomaly,
            shatterRecord,
            message: narrativeLog
        };
    },

    resetForNewRun() {
        this.voidFractures = [];
        this.shatterHistory = [];
    }
};
rootScope.VoidTouchedRegistry = VoidTouchedRegistry;

// ============================================================================
// 5.995 PHASE 6: THE CHANCERY & RUNIC TALLY ENGINE (ELDER FUTHARK & RÚNAKEFLI)
// ============================================================================
export const RunicTallySystem = rootScope.RunicTallySystem || {
    activeTallies: new Map(),
    splitTallyRegistry: new Map(),

    // 1. The 24-Rune Elder Futhark Alphabet across the 3 Ættir (Families of 8)
    ELDER_FUTHARK_ALPHABET: {
        F: { rune: 'ᚠ', name: 'Fehu', aett: 1, sound: '/f/', meaning: 'Cattle / Mobile Wealth' },
        U: { rune: 'ᚢ', name: 'Uruz', aett: 1, sound: '/u/', meaning: 'Aurochs / Raw Strength' },
        TH: { rune: 'ᚦ', name: 'Thurisaz', aett: 1, sound: '/θ/', meaning: 'Thorn / Giant' },
        A: { rune: 'ᚨ', name: 'Ansuz', aett: 1, sound: '/a/', meaning: 'Sovereign Breath / Order' },
        R: { rune: 'ᚱ', name: 'Raidho', aett: 1, sound: '/r/', meaning: 'Wagon / Ride / Journey' },
        K: { rune: 'ᚲ', name: 'Kenaz', aett: 1, sound: '/k/', meaning: 'Torch / Pine Brand' },
        G: { rune: 'ᚷ', name: 'Gebo', aett: 1, sound: '/g/', meaning: 'Gift / Tithe Exchange' },
        W: { rune: 'ᚹ', name: 'Wunjo', aett: 1, sound: '/w/', meaning: 'Harmony / Clan Banner' },
        H: { rune: 'ᚺ', name: 'Hagalaz', aett: 2, sound: '/h/', meaning: 'Hailstone / Rupture' },
        N: { rune: 'ᚾ', name: 'Nauthiz', aett: 2, sound: '/n/', meaning: 'Need-Fire / Constraint' },
        I: { rune: 'ᛁ', name: 'Isa', aett: 2, sound: '/i/', meaning: 'Ice / Stasis' },
        J: { rune: 'ᛃ', name: 'Jera', aett: 2, sound: '/j/', meaning: 'Harvest Year / Cycle' },
        EI: { rune: 'ᛇ', name: 'Eihwaz', aett: 2, sound: '/æː/', meaning: 'Yew Tree / Axis' },
        P: { rune: 'ᛈ', name: 'Perthro', aett: 2, sound: '/p/', meaning: 'Lot-Cup / Chance' },
        Z: { rune: 'ᛉ', name: 'Algiz', aett: 2, sound: '/z/', meaning: 'Elk-Sedge / Ward' },
        S: { rune: 'ᛊ', name: 'Sowilo', aett: 2, sound: '/s/', meaning: 'Sun-Wheel' },
        T: { rune: 'ᛏ', name: 'Tiwaz', aett: 3, sound: '/t/', meaning: 'Law-Spear / Oath' },
        B: { rune: 'ᛒ', name: 'Berkano', aett: 3, sound: '/b/', meaning: 'Birch Twig / Renewal' },
        E: { rune: 'ᛖ', name: 'Ehwaz', aett: 3, sound: '/e/', meaning: 'Steed / Partnership' },
        M: { rune: 'ᛗ', name: 'Mannaz', aett: 3, sound: '/m/', meaning: 'Mortal / Witness' },
        L: { rune: 'ᛚ', name: 'Laguz', aett: 3, sound: '/l/', meaning: 'Water / Flow' },
        NG: { rune: 'ᛜ', name: 'Ingwaz', aett: 3, sound: '/ŋ/', meaning: 'Seed / Potential' },
        D: { rune: 'ᛞ', name: 'Dagaz', aett: 3, sound: '/d/', meaning: 'Daybreak / Threshold' },
        O: { rune: 'ᛟ', name: 'Othala', aett: 3, sound: '/o/', meaning: 'Ancestral Domain / Estate' }
    },

    PHONETIC_LEXICON_OVERRIDES: {
        knight: 'nait', night: 'nait', light: 'lait', might: 'mait', sight: 'sait', fight: 'fait', right: 'rait',
        stone: 'ston', bone: 'bon', throne: 'thron', gate: 'gat', lake: 'lak', oak: 'ok', oakhaven: 'okhauen',
        ironwood: 'ironwud', ironbark: 'ironbark', wood: 'wud', blood: 'blud', creek: 'krik', tree: 'tri',
        green: 'grin', queen: 'kwin', deep: 'dip', keep: 'kip', seed: 'sid', feed: 'fid', steel: 'stil',
        seal: 'sil', vein: 'uein', sovereign: 'soueren', house: 'haus', crown: 'kraun', scout: 'skaut',
        mountain: 'maunten', bound: 'baund', power: 'pauer', tower: 'tauer', fire: 'fair', mire: 'mair',
        ice: 'ais', life: 'laif', knife: 'naif', time: 'taim', crime: 'kraim', mine: 'main', pine: 'pain',
        vine: 'uain', line: 'lain', fine: 'fain', brine: 'brain', white: 'hwait', rite: 'rait', write: 'rait',
        side: 'said', ride: 'raid', hide: 'haid', tide: 'taid', strike: 'straik', mile: 'mail', debt: 'det',
        lamb: 'lam', tomb: 'tum', sign: 'sain', gnaw: 'nau', wrist: 'rist', wrath: 'rath', wrong: 'rong',
        wrote: 'rot', castle: 'kasel', listen: 'lisen', often: 'ofen', sword: 'sord', two: 'tu', who: 'hu',
        whole: 'hol', one: 'wan', wolf: 'wulf', eye: 'ai', true: 'tru', value: 'ualu', plague: 'plag',
        rogue: 'rog', league: 'lig', tongue: 'tung', guard: 'gard', guardian: 'gardian', guild: 'gild',
        build: 'bild', conduit: 'konduit', recruit: 'rekrut', sluice: 'slus', siphon: 'saifon',
        valley: 'ualei', galley: 'galei', tally: 'tali', cull: 'kul', cullfield: 'kulfild', field: 'fild',
        shield: 'shild', yield: 'jild', chief: 'kif', thief: 'thif', friend: 'frend', sieve: 'siv',
        seize: 'sis', weird: 'wird', veil: 'ueil', heir: 'eir'
    },
    HOUSE_BIND_RUNE_SEALS: {
        'House Aethel':      { sigil: 'ᛟ᛭ᛏ', runes: ['ᛟ', 'ᛏ'], title: 'Crown Seal of Aethel (Othala-Tiwaz)' },
        'House Oakheart':    { sigil: 'ᛟ᛭ᚲ', runes: ['ᛟ', 'ᚲ'], title: 'Ironwood Bind-Seal (Othala-Kenaz)' },
        'House Gallows':     { sigil: 'ᚷ᛭ᚺ', runes: ['ᚷ', 'ᚺ'], title: 'Gallows Dust-Seal (Gebo-Hagalaz)' },
        'House Mire':        { sigil: 'ᛗ᛭ᛚ', runes: ['ᛗ', 'ᛚ'], title: 'Mire Spore-Seal (Mannaz-Laguz)' },
        'House Blackwood':   { sigil: 'ᛒ᛭ᚹ', runes: ['ᛒ', 'ᚹ'], title: 'Blackwood Weevil-Seal (Berkano-Wunjo)' },
        'House Hollow':      { sigil: 'ᚺ᛭ᛚ', runes: ['ᚺ', 'ᛚ'], title: 'Hollow Creek-Seal (Hagalaz-Laguz)' },
        'House Ashen':       { sigil: 'ᚨ᛭ᛊ', runes: ['ᚨ', 'ᛊ'], title: 'Ashen Basalt-Seal (Ansuz-Sowilo)' },
        'House Crow':        { sigil: 'ᚲ᛭ᚱ', runes: ['ᚲ', 'ᚱ'], title: 'Crow Perch-Seal (Kenaz-Raidho)' },
        'House Widow':       { sigil: 'ᚹ᛭ᛁ', runes: ['ᚹ', 'ᛁ'], title: 'Widow Resin-Seal (Wunjo-Isa)' },
        'House Thorn':       { sigil: 'ᚦ᛭ᚱ', runes: ['ᚦ', 'ᚱ'], title: 'Thorn Wax-Seal (Thurisaz-Raidho)' },
        'House Gloom':       { sigil: 'ᚷ᛭ᛚ', runes: ['ᚷ', 'ᛚ'], title: 'Gloom Glass-Seal (Gebo-Laguz)' },
        'House Dusken':      { sigil: 'ᛞ᛭ᛊ', runes: ['ᛞ', 'ᛊ'], title: 'Dusken Silk-Seal (Dagaz-Sowilo)' },
        'House Grim':        { sigil: 'ᚷ᛭ᚱ', runes: ['ᚷ', 'ᚱ'], title: 'Grimsby Chain-Seal (Gebo-Raidho)' },
        'House Shadowfen':   { sigil: 'ᛊ᛭ᚠ', runes: ['ᛊ', 'ᚠ'], title: 'Shadowfen Matrix-Seal (Sowilo-Fehu)' },
        'House Blightwatch': { sigil: 'ᛒ᛭ᛏ', runes: ['ᛒ', 'ᛏ'], title: 'Blightwatch Rod-Seal (Berkano-Tiwaz)' },
        'House Bleak':       { sigil: 'ᛒ᛭ᚲ', runes: ['ᛒ', 'ᚲ'], title: 'Bleakmire Cap-Seal (Berkano-Kenaz)' },
        'House Wraith':      { sigil: 'ᚹ᛭ᚦ', runes: ['ᚹ', 'ᚦ'], title: 'Wraith Oil-Seal (Wunjo-Thurisaz)' },
        'House Cull':        { sigil: 'ᚲ᛭ᛚ', runes: ['ᚲ', 'ᛚ'], title: 'Cullfield Heart-Seal (Kenaz-Laguz)' },
        'House Terminus':    { sigil: 'ᛏ᛭ᚱ', runes: ['ᛏ', 'ᚱ'], title: 'Terminus Horizon-Seal (Tiwaz-Raidho)' }
    },

    transliterateWordToElderFuthark(rawWord = '', options = {}) {
        const clean = String(rawWord || '').toLowerCase().replace(/[^a-z]/g, '');
        if (!clean) return '';

        let w = this.PHONETIC_LEXICON_OVERRIDES[clean] || clean;
        if (!this.PHONETIC_LEXICON_OVERRIDES[clean]) {
            w = w
                .replace(/^kn/, 'n')
                .replace(/^gn/, 'n')
                .replace(/^wr/, 'r')
                .replace(/^wh/, 'hw')
                .replace(/igh/g, 'ai')
                .replace(/ck/g, 'k')
                .replace(/qu/g, 'kw')
                .replace(/ph/g, 'f')
                .replace(/sh/g, 's')
                .replace(/ch/g, 'k')
                .replace(/ee/g, 'i')
                .replace(/oo/g, 'u')
                .replace(/ey$/g, 'ei')
                .replace(/mb$/g, 'm');

            if (w.length > 3 && /[^aeiou]e$/.test(w) && !/le$/.test(w)) {
                w = w.slice(0, -1);
            }
            if (w.length > 3 && /le$/.test(w)) {
                w = w.slice(0, -2) + 'el';
            }
        }

        w = w.replace(/([a-z])\1+/g, '$1');

        if (options.archaicNasalOmission) {
            w = w.replace(/n([bpdtgk])/g, '$1').replace(/m([bpdtgk])/g, '$1');
        }

        const runes = [];
        let i = 0;
        while (i < w.length) {
            const two = w.slice(i, i + 2);
            if (two === 'th') {
                if (runes[runes.length - 1] !== 'ᚦ') runes.push('ᚦ');
                i += 2;
                continue;
            }
            if (two === 'ng') {
                if (runes[runes.length - 1] !== 'ᛜ') runes.push('ᛜ');
                i += 2;
                continue;
            }

            const ch = w[i];
            const nextCh = w[i + 1] || '';
            let r = '';
            switch (ch) {
                case 'f': r = 'ᚠ'; break;
                case 'u': r = 'ᚢ'; break;
                case 'v': r = 'ᚢ'; break;
                case 'a': r = 'ᚨ'; break;
                case 'r': r = 'ᚱ'; break;
                case 'k': r = 'ᚲ'; break;
                case 'c': r = (nextCh === 'e' || nextCh === 'i' || nextCh === 'y') ? 'ᛊ' : 'ᚲ'; break;
                case 'q': r = 'ᚲᚹ'; break;
                case 'x': r = 'ᚲᛊ'; break;
                case 'g': r = 'ᚷ'; break;
                case 'w': r = 'ᚹ'; break;
                case 'h': r = 'ᚺ'; break;
                case 'n': r = 'ᚾ'; break;
                case 'i': r = 'ᛁ'; break;
                case 'y': r = (i === 0 || /[aeiou]/.test(nextCh)) ? 'ᛃ' : 'ᛁ'; break;
                case 'j': r = 'ᛃ'; break;
                case 'p': r = 'ᛈ'; break;
                case 'z': r = 'ᛉ'; break;
                case 's': r = 'ᛊ'; break;
                case 't': r = 'ᛏ'; break;
                case 'b': r = 'ᛒ'; break;
                case 'e': r = 'ᛖ'; break;
                case 'm': r = 'ᛗ'; break;
                case 'l': r = 'ᛚ'; break;
                case 'd': r = 'ᛞ'; break;
                case 'o': r = 'ᛟ'; break;
                default: r = ''; break;
            }
            for (const subRune of r) {
                if (runes.length === 0 || runes[runes.length - 1] !== subRune) {
                    runes.push(subRune);
                }
            }
            i++;
        }

        return runes.join('');
    },

    transliterateToElderFuthark(phrase = '', options = {}) {
        const divider = options.divider || '᛬';
        const tokens = String(phrase || '')
            .trim()
            .split(/\s+/)
            .map(tok => this.transliterateWordToElderFuthark(tok, options))
            .filter(Boolean);
        return tokens.join(divider);
    },
    encodeEdgeNotches(quantity = 0) {
        const qty = Math.max(0, Math.floor(Number(quantity) || 0));
        const tens = Math.floor(qty / 10);
        const remAfterTens = qty % 10;
        const fives = Math.floor(remAfterTens / 5);
        const units = remAfterTens % 5;
        const notchGlyphs = '᛭'.repeat(tens) + '×'.repeat(fives) + '|'.repeat(units);
        return {
            quantity: qty,
            tens,
            fives,
            units,
            totalNotchCuts: tens + fives + units,
            notchGlyphs: notchGlyphs || '·',
            binaryMask: qty.toString(2).padStart(8, '0')
        };
    },

    getBindRuneSeal(entityName = 'House Oakheart') {
        const direct = this.HOUSE_BIND_RUNE_SEALS[entityName];
        if (direct) return direct;
        const futhark = this.transliterateToElderFuthark(entityName, { divider: '' });
        const r1 = futhark[0] || 'ᛟ';
        const r2 = futhark[1] || 'ᛏ';
        return {
            sigil: `${r1}᛭${r2}`,
            runes: [r1, r2],
            title: `Chancery Bind-Seal (${r1}-${r2})`
        };
    },

    computeGrainHash(str = '') {
        let h = 2166136261;
        const s = String(str);
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
    },

    createRunicTallyStick(manifest = {}) {
        const day = manifest.day || rootScope.EngineParams?.worldDay || 1;
        const owner = manifest.owner || 'House Oakheart';
        const verb = manifest.verb || 'PAID';
        const commodity = manifest.commodity || 'Ironwood';
        const quantity = Number(manifest.quantity ?? 12);
        const recipient = manifest.recipient || 'House Aethel';
        const witnesses = Array.isArray(manifest.witnesses) && manifest.witnesses.length > 0
            ? manifest.witnesses
            : ['Vane', 'Mallow'];

        const formulaEnglish = `${owner} ${verb} ${commodity}`;
        const runicFormula = this.transliterateToElderFuthark(formulaEnglish, { divider: '᛬' });
        const witnessRunes = witnesses.map(w => this.transliterateWordToElderFuthark(w)).join('᛬');
        const notchData = this.encodeEdgeNotches(quantity);
        const ownerSeal = this.getBindRuneSeal(owner);
        const recipientSeal = this.getBindRuneSeal(recipient);

        const fullInscription = `${runicFormula}᛬${notchData.notchGlyphs}᛬${witnessRunes}᛬${ownerSeal.sigil}`;
        const woodGrainHash = this.computeGrainHash(`${day}|${owner}|${verb}|${commodity}|${quantity}|${fullInscription}`);
        const tallyId = manifest.id || `kefli_${day}_${this.activeTallies.size + 1}_${woodGrainHash.slice(0, 4)}`;

        const stockShard = {
            shardType: 'STOCK_CREDITOR_HALF',
            tallyId,
            holder: recipient,
            day,
            owner,
            verb,
            commodity,
            quantity,
            runicFormula,
            halvedRunesTop: fullInscription,
            edgeNotches: notchData,
            bindRuneSeal: ownerSeal.sigil,
            counterSeal: recipientSeal.sigil,
            woodGrainHash
        };

        const foilShard = {
            shardType: 'FOIL_DEBTOR_HALF',
            tallyId,
            holder: owner,
            day,
            owner,
            verb,
            commodity,
            quantity,
            runicFormula,
            halvedRunesBottom: fullInscription,
            edgeNotches: { ...notchData },
            bindRuneSeal: ownerSeal.sigil,
            counterSeal: recipientSeal.sigil,
            woodGrainHash
        };

        const tallyStick = {
            id: tallyId,
            day,
            medium: 'RÚNAKEFLI_SPLIT_PINE_SLAT',
            style: 'IMPERIAL_CHANCERY_ELDER_FUTHARK',
            owner,
            recipient,
            verb,
            commodity,
            quantity,
            witnesses,
            formulaEnglish,
            runicFormula,
            witnessRunes,
            fullInscription,
            edgeNotches: notchData,
            ownerSeal,
            recipientSeal,
            woodGrainHash,
            stockShard,
            foilShard
        };

        this.activeTallies.set(tallyId, tallyStick);
        this.splitTallyRegistry.set(tallyId, { stockShard, foilShard });
        return tallyStick;
    },

    verifySplitTally(tallyA, tallyB) {
        if (!tallyA || !tallyB) {
            return { verified: false, reason: 'Missing stock or foil tally shard.' };
        }
        const grainMatches = tallyA.woodGrainHash && tallyA.woodGrainHash === tallyB.woodGrainHash;
        const runesAlign = (tallyA.halvedRunesTop || tallyA.fullInscription) === (tallyB.halvedRunesBottom || tallyB.fullInscription);
        const notchesAlign = tallyA.edgeNotches?.quantity === tallyB.edgeNotches?.quantity
            && tallyA.edgeNotches?.notchGlyphs === tallyB.edgeNotches?.notchGlyphs;
        const sealsAlign = tallyA.bindRuneSeal === tallyB.bindRuneSeal;

        const verified = Boolean(grainMatches && runesAlign && notchesAlign && sealsAlign);
        let failureReason = null;
        if (!verified) {
            if (!notchesAlign) failureReason = `Edge-notch mismatch (Stock=${tallyA.edgeNotches?.quantity} vs. Foil=${tallyB.edgeNotches?.quantity})`;
            else if (!runesAlign) failureReason = 'Halved runic staves do not align across split grain';
            else if (!grainMatches) failureReason = 'Wood-grain checksum fracture mismatch (Forgery detected)';
            else failureReason = 'Bind-rune signet seal mismatch';
        }

        return {
            verified,
            tallyId: tallyA.tallyId || tallyA.id,
            woodGrainHash: tallyA.woodGrainHash,
            notchCount: tallyA.edgeNotches?.quantity ?? 0,
            bindRuneSeal: tallyA.bindRuneSeal,
            reason: verified ? 'Wood grain, halved Elder Futhark staves, and edge notches align perfectly.' : failureReason
        };
    },

    renderTallySlatHtml(tallyStick) {
        if (!tallyStick) return '';
        return `
            <div class="runic-tally-slat" style="background:linear-gradient(180deg,#3d2817 0%,#2a1b0e 50%,#3d2817 100%); border:1.5px solid #8c6239; border-radius:3px; padding:5px 8px; margin:5px 0; font-family:'Share Tech Mono',monospace; color:#fde68a; box-shadow:inset 0 0 8px rgba(0,0,0,0.85);">
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:8px; color:#d97706; border-bottom:1px solid #78512d; padding-bottom:2px; margin-bottom:3px;">
                    <span>🪵 RÚNAKEFLI SPLIT-TALLY // ${tallyStick.id.toUpperCase()}</span>
                    <span>NOTCHES: [${tallyStick.edgeNotches.notchGlyphs}] (${tallyStick.quantity}u) | GRAIN: #${tallyStick.woodGrainHash.slice(0, 6)}</span>
                </div>
                <div style="font-size:12px; letter-spacing:0.08em; color:#fef08a; padding:2px 0; border-bottom:1px dashed #a16207; overflow-x:auto; white-space:nowrap;">
                    ${tallyStick.fullInscription}
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:8px; color:#e2d1b0; margin-top:3px;">
                    <span>FORMULA: ${tallyStick.owner} ᛬ ${tallyStick.verb} ᛬ ${tallyStick.commodity} (${tallyStick.quantity}u)</span>
                    <span style="color:#38bdf8; font-weight:bold;">SEAL: [${tallyStick.ownerSeal.sigil}] ${tallyStick.ownerSeal.title}</span>
                </div>
            </div>
        `;
    }
};
rootScope.RunicTallySystem = RunicTallySystem;
// ============================================================================
// 5.998 PHASE 7: THE POEM TRAP MATRIX, HARD EPISTEMIC GATES & SEMANTIC DECAY
// ============================================================================
export const PoemTrapEngine = rootScope.PoemTrapEngine || {
    tombstoneRecords: new Map(),

    // I. The 5 Epistemic Classification Rules (Addendum BJ & Section 17)
    EPISTEMIC_CLASSES: {
        OBSERVATIONAL_TRUTH: {
            id: 'OBSERVATIONAL_TRUTH',
            label: 'Observational Truth (Survival Cadence)',
            functionDesc: 'Teaches ground-level survival physics without explaining underlying metaphysics.',
            constraintDesc: 'Zero proper nouns or cosmic cosmology. Describes what happens, never why.'
        },
        INSTITUTIONAL_REVISION: {
            id: 'INSTITUTIONAL_REVISION',
            label: 'Institutional Revision (Crown / House Propaganda)',
            functionDesc: 'Masks the Founders\' betrayal and enforces the 12,000-year perceived timeline.',
            constraintDesc: 'Flatters authority, frames containment as heroism, compresses succession into an eternal line.'
        },
        THE_BAIT_LURE: {
            id: 'THE_BAIT_LURE',
            label: 'The Bait / Lure (Epitaph & Noble Hubris)',
            functionDesc: 'Inflates Story Density and lures Founder-bloodline nobles into early ascension or the Huntsman\'s Mark.',
            constraintDesc: 'Promises Significance, Glory, or Power while omitting Harvest Visibility and Foundation Decay.'
        },
        ORBS_HALF_TRUTH: {
            id: 'ORBS_HALF_TRUTH',
            label: 'The Orb\'s Half-Truth (Contextually Incomplete Warning)',
            functionDesc: 'Mirrors Addendum BK—technically accurate, emotionally urgent, and fatal if acted upon blindly.',
            constraintDesc: 'Gives a true mechanical solution to an immediate pain point while hiding the catastrophic second-order consequence.'
        },
        SUPPRESSED_ROOT: {
            id: 'SUPPRESSED_ROOT',
            label: 'The Suppressed Root (Faded Champion / Terminus Echo)',
            functionDesc: 'Preserves fragments of t=0 (Korvan\'s slavery, the compromised seal, or internal Epitaph loyalty).',
            constraintDesc: 'Uses kennings and relational pronouns ("the boy", "the master\'s light", "the score of places") to survive censorship.'
        }
    },

    // II. Reference-Frame & Concealment Constraints (Hard Bible Gates)
    REFERENCE_FRAME_CEILINGS: {
        SURFACE_VILLAGES: {
            originId: 'SURFACE_VILLAGES',
            label: 'Surface Villages (The 19 Houses)',
            allowedTopics: ['14_DAY_SHIFT', 'BARRIER_FUEL_DEPENDENCY', 'ROAD_SPATIAL_DISTORTION', 'TERMINUS_AGING_SYMPTOM', 'SHACKLE_AND_WENDIGO_FEAR'],
            forbiddenTerms: ['white void', 'seven-day void', '21-day', 'twenty-one day', '6,000-year', 'six thousand years', 'endless dunes', 'epitaph', 'twenty-first anchor', 'founders betrayal', 'korvan'],
            defaultClasses: ['OBSERVATIONAL_TRUTH', 'INSTITUTIONAL_REVISION']
        },
        THE_CROWN: {
            originId: 'THE_CROWN',
            label: 'The Crown (House Aethel)',
            allowedTopics: ['FUEL_CHOKEPOINT', 'GUARDIAN_300_CONTAINMENT', 'FOUNDERS_VIGIL_REVISION'],
            forbiddenTerms: ['white void', 'seven-day void', '6,000-year', 'six thousand years', 'mountain rotation', 'rotating ring', 'endless dunes'],
            defaultClasses: ['INSTITUTIONAL_REVISION']
        },
        HOUSE_TERMINUS: {
            originId: 'HOUSE_TERMINUS',
            label: 'House Terminus & 300 Guardians',
            allowedTopics: ['7_DAY_WHITE_VOID', '21_DAY_OBJECTIVE_CYCLE', '18000_YEAR_TIMELINE', 'FOUNDATION_PURITY_LATE_ASCENSION'],
            forbiddenTerms: ['endless dunes', '5% reference frame', 'static dunes', 'mountain rotation', 'rotating ring'],
            defaultClasses: ['ORBS_HALF_TRUTH', 'THE_BAIT_LURE']
        },
        EPITAPH_7: {
            originId: 'EPITAPH_7',
            label: 'Epitaph (Settlement #7)',
            requiresConcealmentGate: true,
            allowedTopics: ['FALLEN_ERA_HOUSEHOLD_RUNES', '21ST_ANCHOR_STATUS', 'CHAMPION_BETRAYAL_ORIGIN', 'HUNTSMAN_VECTORING'],
            forbiddenTerms: ['korvan lost free will', 'korvan_only', 'endless dunes', '5% reference frame'],
            defaultClasses: ['SUPPRESSED_ROOT', 'THE_BAIT_LURE']
        },
        THE_ORB_DUNE: {
            originId: 'THE_ORB_DUNE',
            label: 'The Orb / Dune Artifacts',
            allowedTopics: ['5_PERCENT_REFERENCE_FRAME', 'PALE_SOVEREIGN_HARVEST', 'T0_FRACTURE_PHYSICS'],
            forbiddenTerms: ['complete fatal catch context', 'macabre communion warning'],
            defaultClasses: ['ORBS_HALF_TRUTH']
        },
        OCP_LEAK: {
            originId: 'OCP_LEAK',
            label: 'OCP Directorate / Jess Nedaf Bureaucratic Leak',
            allowsClinicalJargon: true,
            allowedTopics: ['FORM_12B_CONTAINMENT', 'BLIND_SPOT_ENTROPY'],
            forbiddenTerms: ['korvan_only'],
            defaultClasses: ['OBSERVATIONAL_TRUTH']
        }
    },

    BANNED_CLINICAL_JARGON: {
        destination: 'goal',
        denary: 'tenfold',
        anomaly: 'wound',
        cultivation: 'carving',
        protocol: 'law',
        fractal: 'shattered',
        telemetry: 'watch',
        parameter: 'bound',
        vector: 'path',
        equilibrium: 'balance'
    },

    // VI. Compliant Canonical Examples from the Bible Addendums + Two-Key Interlocking Counter-Poems
    CANONICAL_BIBLE_POEMS: {
        EARLY_ASCENSION_TRAP: {
            id: 'EARLY_ASCENSION_TRAP',
            title: 'The Early Ascension Trap (Addendum CA-13)',
            origin: 'HOUSE_TERMINUS',
            epistemicClass: 'THE_BAIT_LURE',
            pairedCounterPoemId: 'LATE_PURITY_COUNTER',
            cipherNumbers: [200, 311],
            lines: [
                'Carve the flesh before the bone,',
                'and claim the fire as your own.',
                'Two hundred strides you’ll outrun grace—',
                'and die a youth with wrinkled face.'
            ]
        },
        LATE_PURITY_COUNTER: {
            id: 'LATE_PURITY_COUNTER',
            title: 'The Stone-Patience Counter-Verse (Addendum CA-13 Key II)',
            origin: 'HOUSE_TERMINUS',
            epistemicClass: 'OBSERVATIONAL_TRUTH',
            pairedCounterPoemId: 'EARLY_ASCENSION_TRAP',
            cipherNumbers: [300, 311],
            lines: [
                'Hold the needle from the skin,',
                'till three hundred winters thin.',
                'He who waits for bone to set—',
                'outlives the shift and pays no debt.'
            ]
        },
        TERMINUS_RAPID_AGING_RUMOR: {
            id: 'TERMINUS_RAPID_AGING_RUMOR',
            title: 'The Rapid Aging Rumor of Terminus (Addendum BY Surface Symptom)',
            origin: 'SURFACE_VILLAGES',
            epistemicClass: 'OBSERVATIONAL_TRUTH',
            pairedCounterPoemId: 'EPITAPH_INTERNAL_SLATE',
            cipherNumbers: [14],
            lines: [
                'Two weeks pass within the wood,',
                'where yesterday the village stood.',
                'Yet those who walk the mountain stone—',
                'grow gray and bent before their own.'
            ]
        },
        EPITAPH_INTERNAL_SLATE: {
            id: 'EPITAPH_INTERNAL_SLATE',
            title: 'Settlement #7 — Epitaph Internal Slate (Addendum BY)',
            origin: 'EPITAPH_7',
            epistemicClass: 'SUPPRESSED_ROOT',
            pairedCounterPoemId: 'TERMINUS_RAPID_AGING_RUMOR',
            cipherNumbers: [21],
            lines: [
                'Above the wood, behind the veil,',
                'we keep the hearth that shall not fail.',
                'We feed the hound and bide the hour,',
                'till broken chains reclaim their power.'
            ]
        },
        SIGNIFICANCE_BEACON_FLESH_LEDGER: {
            id: 'SIGNIFICANCE_BEACON_FLESH_LEDGER',
            title: 'The Significance Beacon / Flesh Ledger (Addendum BN)',
            origin: 'THE_ORB_DUNE',
            epistemicClass: 'ORBS_HALF_TRUTH',
            pairedCounterPoemId: 'ORB_KILL_HUNTSMAN_TRAP',
            cipherNumbers: [14],
            lines: [
                'Cut the iron in your skin,',
                'to keep the shifting world within.',
                'The brighter burns the story’s brand,',
                'the closer walks the Pale One’s hand.'
            ]
        },
        ORB_KILL_HUNTSMAN_TRAP: {
            id: 'ORB_KILL_HUNTSMAN_TRAP',
            title: 'Poem #7: The Huntsman Slayer’s Lure (Addendum BK Key I)',
            origin: 'THE_ORB_DUNE',
            epistemicClass: 'ORBS_HALF_TRUTH',
            pairedCounterPoemId: 'HUNTSMAN_FALL_COUNTER_WARNING',
            cipherNumbers: [1],
            lines: [
                'The shadow stalks the marked man’s door,',
                'and beats his limbs upon the floor.',
                'Wish you be rid of all this plight?',
                'Kill the huntsman with your might.'
            ]
        },
        HUNTSMAN_FALL_COUNTER_WARNING: {
            id: 'HUNTSMAN_FALL_COUNTER_WARNING',
            title: 'Poem #10: The Harvest Counter-Key (Addendum BK Key II)',
            origin: 'HOUSE_TERMINUS',
            epistemicClass: 'SUPPRESSED_ROOT',
            pairedCounterPoemId: 'ORB_KILL_HUNTSMAN_TRAP',
            cipherNumbers: [300],
            lines: [
                'The hound that bites you keeps the fold,',
                'and shields the spark from winter’s cold.',
                'Be wary should the hunter fall—',
                'the master comes to feast on all.'
            ]
        },
        ANTHOLOGY_POEM_1_ROADS: {
            id: 'ANTHOLOGY_POEM_1_ROADS',
            title: 'Anthology Poem #1: The Spatial Distortion Road Cadence',
            origin: 'SURFACE_VILLAGES',
            epistemicClass: 'OBSERVATIONAL_TRUTH',
            pairedCounterPoemId: 'ANTHOLOGY_POEM_11_SHIFT',
            cipherNumbers: [10],
            lines: [
                'Roads are traveled safe alone,',
                'yet tenfold farther you will roam,',
                'when markers twist beneath the loam,',
                'to reach the threshold of your home.'
            ]
        },
        ANTHOLOGY_POEM_2_FADED_CHAMPION: {
            id: 'ANTHOLOGY_POEM_2_FADED_CHAMPION',
            title: 'Anthology Poem #2: The Faded Champion & The Betrayal',
            origin: 'EPITAPH_7',
            epistemicClass: 'SUPPRESSED_ROOT',
            pairedCounterPoemId: 'ANTHOLOGY_POEM_3_MONARCH',
            cipherNumbers: [19],
            lines: [
                'A boy turned monster stolen from home,',
                'murder by day and slave alone.',
                'In the last moment of his blinding light,',
                'they fled in haste to keep the fight.'
            ]
        },
        ANTHOLOGY_POEM_3_MONARCH: {
            id: 'ANTHOLOGY_POEM_3_MONARCH',
            title: 'Anthology Poem #3: The Monarch’s Fortnight (20 vs. 40 Cipher)',
            origin: 'THE_CROWN',
            epistemicClass: 'INSTITUTIONAL_REVISION',
            pairedCounterPoemId: 'ANTHOLOGY_POEM_2_FADED_CHAMPION',
            cipherNumbers: [14, 20, 40],
            lines: [
                'A monarch leads through every fortnight,',
                'when some claim twenty, forty others might.',
                'But when fires burn and spirits flow,',
                'who dares to doubt the ones who know.'
            ]
        },
        ANTHOLOGY_POEM_4_SCORE_OF_PLACES: {
            id: 'ANTHOLOGY_POEM_4_SCORE_OF_PLACES',
            title: 'Anthology Poem #4: A Score of Places (19 Houses & Blessed 10)',
            origin: 'THE_CROWN',
            epistemicClass: 'INSTITUTIONAL_REVISION',
            pairedCounterPoemId: 'EPITAPH_INTERNAL_SLATE',
            cipherNumbers: [10, 19, 20],
            lines: [
                'A score of places teeming with life,',
                'linked together and bound through strife.',
                'Nineteen houses and nineteen men,',
                'fighting to be the blessed ten.'
            ]
        },
        ANTHOLOGY_POEM_5_THREE_HUNDRED_GUARDIANS: {
            id: 'ANTHOLOGY_POEM_5_THREE_HUNDRED_GUARDIANS',
            title: 'Anthology Poem #5: The 300 Guardians of the Mountain Cold',
            origin: 'HOUSE_TERMINUS',
            epistemicClass: 'SUPPRESSED_ROOT',
            pairedCounterPoemId: 'TERMINUS_RAPID_AGING_RUMOR',
            cipherNumbers: [300],
            lines: [
                'Cold biting wind and air so dry,',
                'high in the stone the monsters lie.',
                'Forced to stay of no will of his own,',
                'three hundred guardians keep the stone.'
            ]
        },
        ANTHOLOGY_POEM_6_HUNTERS_MARK_BAIT: {
            id: 'ANTHOLOGY_POEM_6_HUNTERS_MARK_BAIT',
            title: 'Anthology Poem #6: Glory of the Hunter’s Mark (The Noble Bait)',
            origin: 'SURFACE_VILLAGES',
            epistemicClass: 'THE_BAIT_LURE',
            pairedCounterPoemId: 'SIGNIFICANCE_BEACON_FLESH_LEDGER',
            cipherNumbers: [19],
            lines: [
                'Heroes and greats from times untold,',
                'bear the mark of hunters old.',
                'Glory and conquest for all who bear,',
                'the hunter’s mark that few shall share.'
            ]
        },
        ANTHOLOGY_POEM_8_CROWS_EYE: {
            id: 'ANTHOLOGY_POEM_8_CROWS_EYE',
            title: 'Anthology Poem #8: The Blessing of the Eye Above',
            origin: 'THE_ORB_DUNE',
            epistemicClass: 'ORBS_HALF_TRUTH',
            pairedCounterPoemId: 'ANTHOLOGY_POEM_9_HERALD_OF_THE_SEED',
            cipherNumbers: [1],
            lines: [
                'From far above within the sky,',
                'to hold its grace you hold its eye.',
                'From far above to down below,',
                'its silent vision only grows.'
            ]
        },
        ANTHOLOGY_POEM_9_HERALD_OF_THE_SEED: {
            id: 'ANTHOLOGY_POEM_9_HERALD_OF_THE_SEED',
            title: 'Anthology Poem #9: The Master’s Light & Herald of the Seed',
            origin: 'EPITAPH_7',
            epistemicClass: 'SUPPRESSED_ROOT',
            pairedCounterPoemId: 'ANTHOLOGY_POEM_8_CROWS_EYE',
            cipherNumbers: [1],
            lines: [
                'A massive tree both tall and right,',
                'once said to hold the master’s light.',
                'Strike a bargain if it is pleased,',
                'to walk as herald of the seed.'
            ]
        },
        ANTHOLOGY_POEM_11_SHIFT: {
            id: 'ANTHOLOGY_POEM_11_SHIFT',
            title: 'Anthology Poem #11: The Fourteen-Day Shift Cadence',
            origin: 'SURFACE_VILLAGES',
            epistemicClass: 'OBSERVATIONAL_TRUTH',
            pairedCounterPoemId: 'ANTHOLOGY_POEM_1_ROADS',
            cipherNumbers: [14],
            lines: [
                'Forest dark and ever cold,',
                'paths are shifting never old.',
                'Fourteen days and fourteen nights,',
                'then a shift when dawn breaks light.'
            ]
        }
    },

    sanitizeClinicalVocabulary(line = '', origin = 'SURFACE_VILLAGES') {
        if (origin === 'OCP_LEAK') return String(line);
        let result = String(line);
        for (const [latinWord, saxonRoot] of Object.entries(this.BANNED_CLINICAL_JARGON)) {
            const rx = new RegExp(`\\b${latinWord}\\b`, 'gi');
            result = result.replace(rx, saxonRoot);
        }
        return result;
    },

    formatLineWithMidpointCaesura(line = '') {
        const clean = String(line || '').replace(/[.,;!?—–-]/g, '').trim();
        if (clean.includes('᛬')) return clean;
        const words = clean.split(/\s+/).filter(Boolean);
        if (words.length < 2) return clean;
        const mid = Math.ceil(words.length / 2);
        return `${words.slice(0, mid).join(' ')} ᛬ ${words.slice(mid).join(' ')}`;
    },

    formatStanzaToElderFuthark(lines = []) {
        return lines.map(line => {
            const clean = String(line || '').replace(/[.,;!?—–-]/g, '').trim();
            const words = clean.split(/\s+/).filter(w => w && w !== '᛬');
            const mid = Math.max(1, Math.ceil(words.length / 2));
            const leftHalf = words.slice(0, mid).map(w => RunicTallySystem.transliterateWordToElderFuthark(w)).filter(Boolean).join('᛫');
            const rightHalf = words.slice(mid).map(w => RunicTallySystem.transliterateWordToElderFuthark(w)).filter(Boolean).join('᛫');
            return rightHalf ? `${leftHalf}᛬${rightHalf}` : leftHalf;
        });
    },
    validateHardBibleGates(poemObj = {}, options = {}) {
        const originKey = poemObj.origin || 'SURFACE_VILLAGES';
        const ceiling = this.REFERENCE_FRAME_CEILINGS[originKey] || this.REFERENCE_FRAME_CEILINGS.SURFACE_VILLAGES;
        const textLower = (poemObj.lines || []).join(' ').toLowerCase();
        const violations = [];

        for (const forbidden of (ceiling.forbiddenTerms || [])) {
            if (textLower.includes(forbidden.toLowerCase())) {
                violations.push(`Gate 1 (Observational Horizon Violation): Origin [${originKey}] cannot reference forbidden term "${forbidden}".`);
            }
        }

        const currentEntropy = options.blindSpotEntropy !== undefined
            ? Number(options.blindSpotEntropy)
            : (CampaignManager?.state?.order?.blindSpotEntropy ?? 12);
        const mentionsEpitaphDirectly = textLower.includes('epitaph') || textLower.includes('twenty-first parish');
        if (mentionsEpitaphDirectly && originKey !== 'EPITAPH_7' && currentEntropy < 85) {
            violations.push(`Gate 2 (Spatial & Illusion Fidelity Violation): Concealed Settlement #7 (hiddenGapKeeper: true) cannot be exposed in [${originKey}] verse while blindSpotEntropy (${currentEntropy}%) < 85%.`);
        }

        if (!ceiling.allowsClinicalJargon) {
            for (const latinWord of Object.keys(this.BANNED_CLINICAL_JARGON)) {
                const rx = new RegExp(`\\b${latinWord}\\b`, 'i');
                if (rx.test(textLower)) {
                    violations.push(`Gate 3 (Prosodic Jargon Violation): Clinical term "${latinWord}" forbidden in non-OCP origin [${originKey}].`);
                }
            }
        }

        return {
            passed: violations.length === 0,
            origin: originKey,
            epistemicClass: poemObj.epistemicClass,
            blindSpotEntropy: currentEntropy,
            violations
        };
    },

    applySemanticDecayPipeline(lines = [], medium = 'IRON_CHANTRY_STONE', options = {}) {
        const med = String(medium || 'IRON_CHANTRY_STONE').toUpperCase();
        const mutated = lines.map((rawLine, idx) => {
            let line = String(rawLine);

            if (med !== 'VILLAGE_NURSERY_RHYME') {
                line = line
                    .replace(/\bthe champion\b/gi, 'the pale beast')
                    .replace(/\bliberator\b/gi, 'plague-walker')
                    .replace(/\bfled in greed\b/gi, 'kept the vigil')
                    .replace(/\bbetrayed the boy\b/gi, 'sealed the ward')
                    .replace(/runic fuel crates?/gi, "the Crown's Hearth-Bread")
                    .replace(/the 95% reference frame/gi, 'The Unmoving Stone')
                    .replace(/barrier fuel units?/gi, 'hearth-oil');
            }

            if (med === 'IRON_CHANTRY_STONE') {
                if (/flesh|epitaph|betrayal|skin/i.test(line)) {
                    line = 'The monarch guards the sacred chain,';
                }
            } else if (med === 'FLAYED_QUILL_BONE_TALLY') {
                if (idx === 1 || options.corruptLineIndex === idx) {
                    const parts = this.formatLineWithMidpointCaesura(line).split('᛬');
                    line = `${parts[0].trim()} ᛬ [REDACTED / WORN SMOOTH]`;
                }
            }
            return line;
        });

        return {
            medium: med,
            preservesNumbers100Percent: med === 'VILLAGE_NURSERY_RHYME',
            lines: mutated,
            caesuraLines: mutated.map(l => l.includes('[REDACTED') ? l : this.formatLineWithMidpointCaesura(l))
        };
    },

    generateFourSlotPoem(spec = {}) {
        const origin = spec.origin || 'SURFACE_VILLAGES';
        const ceiling = this.REFERENCE_FRAME_CEILINGS[origin] || this.REFERENCE_FRAME_CEILINGS.SURFACE_VILLAGES;
        const epistemicClass = spec.epistemicClass || ceiling.defaultClasses[0];

        const rawLines = [
            spec.line1Anchor || 'Fourteen nights the forest stands,',
            spec.line2Tension || 'while hearth-bread feeds the iron bands.',
            spec.line3PivotTrap || 'A score of places bless the throne,',
            spec.line4HookConsequence || 'the body cheers before the bone.'
        ].map(l => this.sanitizeClinicalVocabulary(l, origin));

        const caesuraLines = rawLines.map(l => this.formatLineWithMidpointCaesura(l));
        const futharkLines = this.formatStanzaToElderFuthark(rawLines);
        const gateAudit = this.validateHardBibleGates({ origin, epistemicClass, lines: rawLines }, spec);

        return {
            id: spec.id || `poem_4slot_${Date.now()}`,
            title: spec.title || 'Chancery Four-Beat Stanza',
            origin,
            epistemicClass,
            pairedCounterPoemId: spec.pairedCounterPoemId || null,
            cipherNumbers: spec.cipherNumbers || [14, 20],
            lines: rawLines,
            caesuraLines,
            futharkLines,
            gateAudit
        };
    },

    generate19HouseTombstoneRecords() {
        this.tombstoneRecords.clear();
        const settlements = CANONICAL_BEDROCK_SETTLEMENTS.filter(s => !s.hiddenGapKeeper && s.id <= 19);

        const houseVerseConfigs = {
            'House Aethel': {
                origin: 'THE_CROWN',
                epistemicClass: 'INSTITUTIONAL_REVISION',
                cipherNumbers: [14, 20],
                l1: 'A score of places bound in light,',
                l2: 'receive the hearth-bread every night.',
                l3: 'The monarch keeps the fortnight whole,',
                l4: 'and claims the tithe of every soul.'
            },
            'House Terminus': {
                origin: 'HOUSE_TERMINUS',
                epistemicClass: 'ORBS_HALF_TRUTH',
                pairedCounterPoemId: 'TERMINUS_RAPID_AGING_RUMOR',
                cipherNumbers: [300, 311],
                l1: 'Three hundred wardens hold the gate,',
                l2: 'where seven whitened mornings wait.',
                l3: 'Carve deep the bone before the shift,',
                l4: 'three hundred eleven years the gift.'
            }
        };

        settlements.forEach((s) => {
            const hName = s.house;
            const custom = houseVerseConfigs[hName];
            const origin = custom?.origin || 'SURFACE_VILLAGES';
            const epistemicClass = custom?.epistemicClass || (s.id <= 10 ? 'INSTITUTIONAL_REVISION' : 'OBSERVATIONAL_TRUTH');
            const industrySaxon = String(s.industry || 'ironwood').replace(/_/g, ' ');

            const poem = this.generateFourSlotPoem({
                id: `tombstone_${s.id}_${hName.toLowerCase().replace(/\s+/g, '_')}`,
                title: `Tombstone Record of ${s.name} (${hName})`,
                origin,
                epistemicClass,
                pairedCounterPoemId: custom?.pairedCounterPoemId || 'EARLY_ASCENSION_TRAP',
                cipherNumbers: custom?.cipherNumbers || [14, 19, 20],
                line1Anchor: custom?.l1 || `Fourteen nights the ${industrySaxon} gleams,`,
                line2Tension: custom?.l2 || `while chains hold fast above the streams.`,
                line3PivotTrap: custom?.l3 || `Nineteen lords obey the crown,`,
                line4HookConsequence: custom?.l4 || `lest hungry shadows drag them down.`
            });

            const seal = RunicTallySystem.getBindRuneSeal(hName);
            const record = {
                houseId: hName,
                settlementId: s.id,
                settlementName: s.name,
                bindRuneSeal: seal.sigil,
                epistemicClass: poem.epistemicClass,
                origin: poem.origin,
                cipherNumbers: poem.cipherNumbers,
                poem,
                nurseryVariant: this.applySemanticDecayPipeline(poem.lines, 'VILLAGE_NURSERY_RHYME'),
                chantryStoneVariant: this.applySemanticDecayPipeline(poem.lines, 'IRON_CHANTRY_STONE'),
                boneTallyVariant: this.applySemanticDecayPipeline(poem.lines, 'FLAYED_QUILL_BONE_TALLY')
            };
            this.tombstoneRecords.set(hName, record);
        });

        return this.tombstoneRecords;
    }
};
PoemTrapEngine.generate19HouseTombstoneRecords();
rootScope.PoemTrapEngine = PoemTrapEngine;











// ============================================================================
// 6. UNIFIED COMMANDER ENGINE FACADE (PROLOGUE + FUTURE FOLD-IN SYSTEM)
// ============================================================================
export const CommanderEngine = {
    initialized: false,
    isUnlockedInSandbox: false, // Roadmap Hook: Unlocks as in-game Commander System in 3D Sandbox
    baseDayDurationMs: 12 * 60 * 60 * 1000, // 1 In-Game Day = 12 Real-World Hours (43,200,000 ms) at 1x
    maxTimeScale: 8,                        // Players can accelerate up to 8x (1.5 Real-World Hours / Day)
    timeScale: 1,
    currentHour: 6,                         // 0â€“23 in-game hour within the current day

    setTimeScale(scale = 1, requirePremium = false) {
        const clamped = Math.max(1, Math.min(this.maxTimeScale, Number(scale) || 1));
        const costMap = { 1: 0, 2: 1, 4: 2, 8: 4 };
        const sealCost = costMap[clamped] ?? Math.max(0, Math.floor(clamped / 2));
        if (requirePremium && clamped > (this.timeScale || 1) && sealCost > 0) {
            if ((FacilityEngine.chronoSeals || 0) < sealCost) {
                return {
                    success: false,
                    timeScale: this.timeScale,
                    sealCost,
                    sealsRemaining: FacilityEngine.chronoSeals,
                    message: `Insufficient Royal Chrono-Seals (${FacilityEngine.chronoSeals}/${sealCost} Seals required) to accelerate Day Timer to ${clamped}x.`
                };
            }
            FacilityEngine.chronoSeals -= sealCost;
        }
        this.timeScale = clamped;
        if (rootScope.EngineParams) rootScope.EngineParams.timeScale = clamped;
        rootScope.EventBus?.emit('TIMESCALE_CHANGED', {
            timeScale: clamped,
            sealCost: requirePremium ? sealCost : 0,
            sealsRemaining: FacilityEngine.chronoSeals,
            effectiveDayHours: Number((12 / clamped).toFixed(2)),
            effectiveDayDurationMs: this.getEffectiveDayDurationMs()
        });
        return this.timeScale;
    },

    computeChronoSealCostForHours(hours = 2) {
        const h = Math.max(1, parseInt(hours, 10) || 1);
        return Math.max(1, Math.ceil(h / 2));
    },

    computeChronoSealCostForDays(days = 1) {
        const d = Math.max(1, parseInt(days, 10) || 1);
        // Most expensive hour skip (+6H) costs 3 Seals; full-day skip (24h) costs 6 Seals per day
        return d * 6;
    },

    premiumStepHours(hours = 2) {
        const step = Math.max(1, parseInt(hours, 10) || 2);
        const sealCost = this.computeChronoSealCostForHours(step);
        if ((FacilityEngine.chronoSeals || 0) < sealCost) {
            return {
                success: false,
                sealCost,
                sealsRemaining: FacilityEngine.chronoSeals,
                message: `Insufficient Royal Chrono-Seals (${FacilityEngine.chronoSeals}/${sealCost} Seals required) to fast-forward +${step}h on the Day Timer.`
            };
        }
        FacilityEngine.chronoSeals -= sealCost;
        const tickRes = this.tickInGameHour(step);
        return {
            success: true,
            hoursAdvanced: step,
            sealCost,
            sealsRemaining: FacilityEngine.chronoSeals,
            day: tickRes.day,
            hour: tickRes.hour,
            message: `⏭️ [CHRONO-SEAL TIME BOOST] Spent -${sealCost} Royal Chrono-Seal(s) (${FacilityEngine.chronoSeals} left) to fast-forward +${step}h (Now Day ${tickRes.day}, ${String(tickRes.hour).padStart(2, '0')}:00).`
        };
    },

    getEffectiveDayDurationMs() {
        return Math.round(this.baseDayDurationMs / (this.timeScale || 1));
    },

    getEffectiveHourDurationMs() {
        return Math.round(this.getEffectiveDayDurationMs() / 24);
    },

    tickInGameHour(hours = 1) {
        const step = Math.max(1, parseInt(hours, 10) || 1);
        ExpeditionEngine.tickExpeditionHours(step);
        Object.values(FacilityEngine.facilities).forEach(f => {
            if (f.isConstructing && f.hoursRemaining > 0) {
                f.hoursRemaining = Math.max(0, f.hoursRemaining - step);
                if (f.hoursRemaining === 0) {
                    f.unlocked = true;
                    f.level = f.targetLevel;
                    f.isConstructing = false;
                    rootScope.EventBus?.emit('UI_LOG', `[CONSTRUCTION] ${f.name} completed!`);
                }
            }
        });
        this.currentHour += step;
        while (this.currentHour >= 24) {
            this.currentHour -= 24;
            this.advanceDays(1);
        }
        return { day: rootScope.EngineParams?.worldDay || 1, hour: this.currentHour };
    },
    boot(defaultMode = 'HOUSE') {
        if (!this.initialized || AgentRosterManager.agents.size === 0) {
            CampaignManager.selectCampaign(defaultMode);
            this.initialized = true;
        }
        return CampaignManager.getCampaignStatus();
    },

    unlockInSandbox(reason = 'Claimed Command Desk') {
        this.isUnlockedInSandbox = true;
        rootScope.EventBus?.emit('COMMANDER_SYSTEM_UNLOCKED', { reason });
        rootScope.EventBus?.emit('UI_LOG', `ðŸŒŒ [COMMANDER] Macro-Logistics Command Desk Unlocked (${reason}).`);
    },

    advanceDays(days = 1) {
        const count = Math.max(1, parseInt(days, 10) || 1);
        for (let i = 0; i < count; i++) {
            ExpeditionEngine.tickExpeditionHours(24);
            FacilityEngine.tickDailyGuardGeneration();
            rootScope.EngineParams.worldDay = (rootScope.EngineParams.worldDay ?? 0) + 1;
            const d = rootScope.EngineParams.worldDay;
            rootScope.EventBus?.emit('DAY_TICK', { day: d });
            rootScope.BarrierPipeline?.tickDailyProduction?.();
            rootScope.DuneDriftSystem?.tickDailyDrift?.();
            rootScope.ShiftDirector?.checkCycle?.();
            if (!rootScope.EventBus?.events?.['DAY_TICK']?.length) {
                CampaignManager.processDailyLogistics();
            }
        }
        return CampaignManager.getCampaignStatus();
    },

    /**
     * Mobile Microtransaction "Chrono-Skip" Full-Day Instant Simulation:
     * Consumes 1 Royal Chrono-Seal per skipped day, simulates all 24 hours of squad logs & village ticks,
     * and if a Crisis occurs during the skip, the player CANNOT intervene (auto-resolves with default penalty).
     */
    chronoSkipDays(days = 1) {
        const count = Math.max(1, parseInt(days, 10) || 1);
        const scaledSealCost = this.computeChronoSealCostForDays(count);
        if (FacilityEngine.chronoSeals < scaledSealCost) {
            return { success: false, sealCost: scaledSealCost, message: `Insufficient Royal Chrono-Seals (${FacilityEngine.chronoSeals}/${scaledSealCost} Seals required for +${count}D Skip).` };
        }
        FacilityEngine.chronoSeals -= scaledSealCost;
        const skippedEvents = [];

        for (let i = 0; i < count; i++) {
            this.advanceDays(1);
            // Auto-clear daily reconciliation pause during unattended Dream World Chrono-Skip
            CrisisEngine.pendingDailyReconciliation = false;
            // If a crisis triggered during the unattended skip, check for active Dream Intervention ward first!
            if (CrisisEngine.activeCrisis) {
                const cTitle = CrisisEngine.activeCrisis.title;
                if (CrisisEngine.activeCrisis.isMitigationActive || CrisisEngine.pendingDreamIntervention) {
                    const res = CrisisEngine.resolveActiveCrisis('DREAM_MITIGATE');
                    skippedEvents.push(`🌙 DREAM-MITIGATED CRISIS DURING SKIP (${cTitle}): ${res.message}`);
                } else {
                    const worstChoice = CrisisEngine.activeCrisis.choices.find(c => c.outcomeType === 'CATASTROPHIC_FLARE') || CrisisEngine.activeCrisis.choices[0];
                    const res = CrisisEngine.resolveActiveCrisis(worstChoice.id);
                    skippedEvents.push(`⚠️ UNATTENDED CRISIS DURING SKIP (${cTitle}): ${res.message}`);
                }
            } else {
                skippedEvents.push(`📜 Day ${rootScope.EngineParams.worldDay}: ${CrisisEngine.lastDayReport?.executedGoal || 'Routine operations'} (${CrisisEngine.lastDayReport?.gains || ''})`);
            }
        }
        return {
            success: true,
            sealCost: scaledSealCost,
            sealsRemaining: FacilityEngine.chronoSeals,
            skippedEvents,
            message: `⏭️ [CHRONO-SEAL +${count}D SKIP COMPLETE] Spent -${scaledSealCost} Royal Chrono-Seal(s) (${FacilityEngine.chronoSeals} left) to fast-forward ${count} full day(s).\n` + skippedEvents.join('\n')
        };
    },

    triggerDreamIntervention(crisisId = null, resourceCost = 10) {
        return CrisisEngine.triggerDreamIntervention(crisisId, resourceCost);
    },


    CampaignManager,
    RoleStateMachine,
    ProceduralCollisionEngine,
    PRESSURE_TAG_REGISTRY,
    RealityEditorVault,
    TutorialAdvisor,
    HOUSE_MONOPOLY_MODIFIERS,
    AgentRosterManager,
    LogDispatchManager,
    CrucibleNarrativeEngine,
    InterrogationDesk,
    ShadowInfluenceEngine,
    CrisisEngine,
    FacilityEngine,
    ExpeditionEngine,
    ForestOverworldEngine,
    OrphicHydrologyBlueprint,
    HydraulicPressureRegistry,
    HostVisibilityController,
    GeometerRegistry,
    MaterialRegistry,
    PhaseShiftBreachEngine,
    VoidTouchedRegistry,
    RunicTallySystem,
    PoemTrapEngine,
    NOBLE_HOUSE_PROFILES,
    ROLE_CATALOG,
    SQUAD_ARMORY_CATALOG
};

// Auto-boot default HOUSE campaign so state, agents, and dispatches are ready immediately
CommanderEngine.boot('HOUSE');
rootScope.CommanderEngine = CommanderEngine;
export default CommanderEngine;






