/**
 * Dark Forest Engine — The Capital (Obsidian Citadel / House Aethel at r = 0)
 * Dynamic 3-Phase Radial Metropolis Blueprint & TypedArray Generator
 *
 * CRITICAL SCALE RULE:
 * - Phase 1 (`STAGE_1_2500`, pop < 5,000):    size = 1000 (1,000 x 1,000 = 1,000,000 tiles), center (cx = 500, cy = 500)
 * - Phase 2 (`STAGE_2_5000`, pop 5,000-9,999): size = 1450 (1,450 x 1,450 = 2,102,500 tiles), center (cx = 725, cy = 725)
 * - Phase 3 (`STAGE_3_10000`, pop >= 10,000):  size = 2050 (2,050 x 2,050 = 4,202,500 tiles), center (cx = 1025, cy = 1025)
 *
 * INVARIANTS:
 * - Static Core Invariant: The Capital sits at r = 0 and NEVER relocates or re-rolls during the 14-day Shift.
 * - Zero OCP Invariant: Strictly ZERO `ocp_containment_post` or OCP bunkers exist inside The Capital.
 * - Viewport Slicing Only: Only the active 20x20 camera window (`camX..camX+19`, `camY..camY+19`) is sliced for DOM/SVG rendering.
 */

export const TILE_CODE = Object.freeze({
    FOREST_PINE: 0,
    TURF_DARK: 1,
    FARMLAND_FURROW: 2,
    COBBLE_AVENUE: 3,
    ALLEY_DIRT: 4,
    PLAZA_FLAGSTONE: 5,
    CANAL_WATER: 6,
    STONE_BRIDGE: 7,
    CURTAIN_WALL: 8,
    RAMPART_WALK: 9,
    BASTION_TOWER: 10,
    BARBICAN_GATE: 11,
    BLUEPRINT_WALL: 12,
    BLUEPRINT_DOOR: 13,
    BLUEPRINT_FLOOR: 14,
    ROWHOUSE_SOLID: 15,
    MONOLITH_2X2: 16,
    FUEL_VAT: 17,
    FUEL_CRATE: 18,
    SMELTER_FURNACE: 19,
    MILL_WHEEL: 20,
    MARKET_STALL: 21,
    POSTER_BOARD: 22,
    ASH_RUNE_ALTAR: 23,
    WELL_FOUNTAIN: 24,
    GARDEN_HEDGE: 25,
    RUBBLE_BREACH: 26,
    CHARRED_HUSK: 27,
    ASH_GROUND: 28,
    SLUDGE_CORRUPTION: 29,
    SPORE_CLUSTER: 30,
    TENDRIL_ROOT: 31,
    SKELETAL_REMAINS: 32,
    MONOLITH_SHATTERED: 33,
    RUINED_MACHINERY: 34,
    PRISON_BED: 35,
    QUARRY_ROCK_PILE: 36,
    IRONBARK_TREE: 37,
    SIPHON_VINE_BUSH: 38
});

export const ZONE_CODE = Object.freeze({
    OUTER_WILDERNESS: 0,
    FARMLAND_PASTURE: 1,
    INNER_CITADEL: 2,
    NOBLE_QUARTER: 3,
    GRAND_MARKET_WEAVE: 4,
    CANAL_FOUNDRY_7CHAIN: 5,
    RING1_COMMONS: 6,
    RING1_SLUMS: 7,
    RING2_COMMONS: 8,
    RING2_SLUMS: 9,
    RING3_COMMONS: 10,
    RING3_SLUMS: 11,
    CURTAIN_DEFENSE: 12
});

export const CAPITAL_STAGE_SPECS = Object.freeze({
    STAGE_1_2500: {
        stageId: 'STAGE_1_2500',
        phaseNumber: 1,
        label: 'Phase 1: Walled Royal Citadel & Ring 1 Ward (2,500 Pop)',
        minPop: 0,
        maxPop: 4999,
        size: 1000,
        cx: 500,
        cy: 500,
        outerWallRadius: 249,
        outerMoatRadius: 259,
        farmlandRadius: 420,
        gateAnglesDeg: [45, 135, -135, -45]
    },
    STAGE_2_5000: {
        stageId: 'STAGE_2_5000',
        phaseNumber: 2,
        label: 'Phase 2: Double-Walled Royal City & Ring 2 Expansion (5,000 Pop)',
        minPop: 5000,
        maxPop: 9999,
        size: 1450,
        cx: 725,
        cy: 725,
        outerWallRadius: 465,
        outerMoatRadius: 477,
        farmlandRadius: 640,
        gateAnglesDeg: [0, 45, 90, 135, 180, -135, -90, -45]
    },
    STAGE_3_10000: {
        stageId: 'STAGE_3_10000',
        phaseNumber: 3,
        label: 'Phase 3: Colossal Triple-Walled Metropolis (10,000+ Pop)',
        minPop: 10000,
        maxPop: 9999999,
        size: 2050,
        cx: 1025,
        cy: 1025,
        outerWallRadius: 766,
        outerMoatRadius: 780,
        farmlandRadius: 940,
        gateAnglesDeg: [0, 30, 60, 90, 120, 150, 180, -150, -120, -90, -60, -30]
    }
});

export function resolveCapitalStageByPopulation(population = 2500) {
    const pop = Math.max(0, Number(population) || 2500);
    if (pop < 5000) return CAPITAL_STAGE_SPECS.STAGE_1_2500;
    if (pop < 10000) return CAPITAL_STAGE_SPECS.STAGE_2_5000;
    return CAPITAL_STAGE_SPECS.STAGE_3_10000;
}

export const CAPITAL_TILE_META = {
    [TILE_CODE.FOREST_PINE]: {
        id: TILE_CODE.FOREST_PINE, code: 'FOREST_PINE', label: 'Dark Pine Forest (Outer Perimeter)',
        tileType: 'IRONBARK_CANOPY', assetTile: 'g', groundColor: '#0e141d', color: '#14532d', accent: '#166534',
        solid: true, destructible: false, interactive: false, coverBonus: 45, sightBlock: 1
    },
    [TILE_CODE.TURF_DARK]: {
        id: TILE_CODE.TURF_DARK, code: 'TURF_DARK', label: 'Cleared Meadow & Pasture Turf',
        tileType: 'OPEN_GROUND', assetTile: 't', groundColor: '#131822', color: '#131822', accent: '#1e293b',
        solid: false, destructible: false, interactive: false, coverBonus: 0, sightBlock: 0
    },
    [TILE_CODE.FARMLAND_FURROW]: {
        id: TILE_CODE.FARMLAND_FURROW, code: 'FARMLAND_FURROW', label: 'Ploughed Grain & Peat Field',
        tileType: 'OPEN_GROUND', assetTile: 'r', groundColor: '#18181b', color: '#3f2e21', accent: '#713f12',
        solid: false, destructible: false, interactive: false, coverBonus: 10, sightBlock: 0
    },
    [TILE_CODE.COBBLE_AVENUE]: {
        id: TILE_CODE.COBBLE_AVENUE, code: 'COBBLE_AVENUE', label: 'Primary Cobble Avenue',
        tileType: 'ROAD_PATH', assetTile: 'p', groundColor: '#2d3748', color: '#334155', accent: '#64748b',
        solid: false, destructible: false, interactive: false, isRoadTile: true, coverBonus: 0, sightBlock: 0
    },
    [TILE_CODE.ALLEY_DIRT]: {
        id: TILE_CODE.ALLEY_DIRT, code: 'ALLEY_DIRT', label: 'Packed Mud & Narrow Alley',
        tileType: 'ROAD_PATH', assetTile: 'n', groundColor: '#1f242d', color: '#27272a', accent: '#52525b',
        solid: false, destructible: false, interactive: false, isRoadTile: true, coverBonus: 5, sightBlock: 0
    },
    [TILE_CODE.PLAZA_FLAGSTONE]: {
        id: TILE_CODE.PLAZA_FLAGSTONE, code: 'PLAZA_FLAGSTONE', label: 'Cracked Flagstone Market Courtyard',
        tileType: 'BLUEPRINT_FLOOR', assetTile: 'o', groundColor: '#262e3d', color: '#262e3d', accent: '#475569',
        solid: false, destructible: false, interactive: false, isVillageBlueprint: true, coverBonus: 5, sightBlock: 0
    },
    [TILE_CODE.CANAL_WATER]: {
        id: TILE_CODE.CANAL_WATER, code: 'CANAL_WATER', label: 'Deep Canal & Moat Water',
        tileType: 'CANAL_WATER', assetTile: 'w', groundColor: '#0f294a', color: '#0f294a', accent: '#0284c7',
        solid: true, destructible: false, interactive: false, coverBonus: 0, sightBlock: 0
    },
    [TILE_CODE.STONE_BRIDGE]: {
        id: TILE_CODE.STONE_BRIDGE, code: 'STONE_BRIDGE', label: 'Arched Stone Bridge',
        tileType: 'ROAD_PATH', assetTile: 'b', groundColor: '#334155', color: '#475569', accent: '#94a3b8',
        solid: false, destructible: false, interactive: false, isRoadTile: true, isVillageBlueprint: true, coverBonus: 15, sightBlock: 0
    },
    [TILE_CODE.CURTAIN_WALL]: {
        id: TILE_CODE.CURTAIN_WALL, code: 'CURTAIN_WALL', label: 'Concentric Stone Curtain Wall',
        tileType: 'BLUEPRINT_WALL', assetTile: 'W', groundColor: '#1c2230', color: '#475569', accent: '#94a3b8',
        solid: true, destructible: false, interactive: false, isVillageBlueprint: true, coverBonus: 65, sightBlock: 1
    },
    [TILE_CODE.RAMPART_WALK]: {
        id: TILE_CODE.RAMPART_WALK, code: 'RAMPART_WALK', label: 'Walkable Battlement Rampart Walkway',
        tileType: 'HIGH_RIDGE', assetTile: 'o', groundColor: '#334155', color: '#475569', accent: '#cbd5e1',
        solid: false, destructible: false, interactive: false, isVillageBlueprint: true, coverBonus: 35, sightBlock: -1
    },
    [TILE_CODE.BASTION_TOWER]: {
        id: TILE_CODE.BASTION_TOWER, code: 'BASTION_TOWER', label: 'Battlement Bastion Watchtower',
        tileType: 'BLUEPRINT_WALL', assetTile: 'T', structureCode: 'runic_watchtower', groundColor: '#1c2230', color: '#334155', accent: '#38bdf8',
        solid: true, destructible: false, interactive: false, isVillageBlueprint: true, coverBonus: 75, sightBlock: 1
    },
    [TILE_CODE.BARBICAN_GATE]: {
        id: TILE_CODE.BARBICAN_GATE, code: 'BARBICAN_GATE', label: 'Fortified Barbican Gatehouse Archway',
        tileType: 'BLUEPRINT_DOOR', assetTile: '+', groundColor: '#262e3d', color: '#fbbf24', accent: '#fde68a',
        solid: false, destructible: false, interactive: true, isVillageBlueprint: true, isRoadTile: true, coverBonus: 30, sightBlock: 0
    },
    [TILE_CODE.BLUEPRINT_WALL]: {
        id: TILE_CODE.BLUEPRINT_WALL, code: 'BLUEPRINT_WALL', label: 'Citadel Building Perimeter Wall',
        tileType: 'BLUEPRINT_WALL', assetTile: 'B', groundColor: '#1c2230', color: '#334155', accent: '#64748b',
        solid: true, destructible: false, interactive: false, isVillageBlueprint: true, coverBonus: 55, sightBlock: 1
    },
    [TILE_CODE.BLUEPRINT_DOOR]: {
        id: TILE_CODE.BLUEPRINT_DOOR, code: 'BLUEPRINT_DOOR', label: 'Walkable Archway Threshold (+)',
        tileType: 'BLUEPRINT_DOOR', assetTile: '+', groundColor: '#1c2230', color: '#fbbf24', accent: '#fde68a',
        solid: false, destructible: false, interactive: true, isVillageBlueprint: true, coverBonus: 20, sightBlock: 0
    },
    [TILE_CODE.BLUEPRINT_FLOOR]: {
        id: TILE_CODE.BLUEPRINT_FLOOR, code: 'BLUEPRINT_FLOOR', label: 'Walkable Interior Sanctum Floor',
        tileType: 'BLUEPRINT_FLOOR', assetTile: 'o', groundColor: '#1c2230', color: '#1c2230', accent: '#475569',
        solid: false, destructible: false, interactive: false, isVillageBlueprint: true, coverBonus: 10, sightBlock: 0
    },
    [TILE_CODE.ROWHOUSE_SOLID]: {
        id: TILE_CODE.ROWHOUSE_SOLID, code: 'ROWHOUSE_SOLID', label: 'Packed Medieval Rowhouse & Pitched Slate Roof',
        tileType: 'BASALT_RUIN', assetTile: 'H', groundColor: '#1c2230', color: '#3b2f2f', accent: '#78350f',
        solid: true, destructible: false, interactive: false, isVillageBlueprint: true, coverBonus: 50, sightBlock: 1
    },
    [TILE_CODE.MONOLITH_2X2]: {
        id: TILE_CODE.MONOLITH_2X2, code: 'MONOLITH_2X2', label: 'Obsidian Citadel 2x2 Anchor-Stone Monolith (r = 0 Tether)',
        tileType: 'ANCHOR_STONE_MONOLITH', assetTile: '*', structureCode: 'anchor_stone_monolith', groundColor: '#1c2230', color: '#3c424a', accent: '#38bdf8',
        solid: true, destructible: false, interactive: true, isVillageBlueprint: true, coverBonus: 80, sightBlock: 1
    },
    [TILE_CODE.FUEL_VAT]: {
        id: TILE_CODE.FUEL_VAT, code: 'FUEL_VAT', label: 'Royal Barrier Fuel Distillation Vat',
        tileType: 'BASALT_RUIN', assetTile: 'I', structureCode: 'barrier_pylon', interiorLootCode: 'barrier_fuel_item', groundColor: '#1c2230', color: '#0284c7', accent: '#38bdf8',
        solid: true, destructible: false, interactive: true, isVillageBlueprint: true, coverBonus: 45, sightBlock: 1
    },
    [TILE_CODE.FUEL_CRATE]: {
        id: TILE_CODE.FUEL_CRATE, code: 'FUEL_CRATE', label: 'Sealed Royal Barrier Fuel Crate Stack',
        tileType: 'BASALT_RUIN', assetTile: '[', interiorLootCode: 'barrier_fuel_item', groundColor: '#1c2230', color: '#0369a1', accent: '#67e8f9',
        solid: true, destructible: false, interactive: true, isVillageBlueprint: true, coverBonus: 35, sightBlock: 0
    },
    [TILE_CODE.SMELTER_FURNACE]: {
        id: TILE_CODE.SMELTER_FURNACE, code: 'SMELTER_FURNACE', label: 'Blast Smeltery & Heavy Chain-Forge Anvil',
        tileType: 'BASALT_RUIN', assetTile: 'K', groundColor: '#1c2230', color: '#b45309', accent: '#f59e0b',
        solid: true, destructible: false, interactive: true, isVillageBlueprint: true, coverBonus: 45, sightBlock: 1
    },
    [TILE_CODE.MILL_WHEEL]: {
        id: TILE_CODE.MILL_WHEEL, code: 'MILL_WHEEL', label: 'Canal Watermill / Weaver Loom / Tannery Vat',
        tileType: 'BASALT_RUIN', assetTile: 'M', groundColor: '#1c2230', color: '#78350f', accent: '#d97706',
        solid: true, destructible: false, interactive: true, isVillageBlueprint: true, coverBonus: 40, sightBlock: 1
    },
    [TILE_CODE.MARKET_STALL]: {
        id: TILE_CODE.MARKET_STALL, code: 'MARKET_STALL', label: 'Grand Market Merchant Stall & Counter',
        tileType: 'BASALT_RUIN', assetTile: 'P', groundColor: '#262e3d', color: '#92400e', accent: '#fbbf24',
        solid: true, destructible: false, interactive: true, isVillageBlueprint: true, coverBonus: 30, sightBlock: 0
    },
    [TILE_CODE.POSTER_BOARD]: {
        id: TILE_CODE.POSTER_BOARD, code: 'POSTER_BOARD', label: 'Wanted Poster & Village Careers Board',
        tileType: 'POSTER_BOARD', assetTile: '"', interiorLootCode: 'WANTED_POSTER', isCareersBoard: true, groundColor: '#262e3d', color: '#dc2626', accent: '#fca5a5',
        solid: true, destructible: false, interactive: true, isVillageBlueprint: true, coverBonus: 25, sightBlock: 0
    },
    [TILE_CODE.ASH_RUNE_ALTAR]: {
        id: TILE_CODE.ASH_RUNE_ALTAR, code: 'ASH_RUNE_ALTAR', label: 'High Chancery Rúnakefli Split-Tally Desk & Ash-Rune Altar',
        tileType: 'BASALT_RUIN', assetTile: '!', interiorLootCode: 'ASH_TONGUE_RUNE', groundColor: '#1c2230', color: '#7e22ce', accent: '#c084fc',
        solid: true, destructible: false, interactive: true, isVillageBlueprint: true, coverBonus: 40, sightBlock: 0
    },
    [TILE_CODE.WELL_FOUNTAIN]: {
        id: TILE_CODE.WELL_FOUNTAIN, code: 'WELL_FOUNTAIN', label: 'Stone Neighborhood Well & Courtyard Fountain',
        tileType: 'BASALT_RUIN', assetTile: 'U', groundColor: '#262e3d', color: '#0369a1', accent: '#7dd3fc',
        solid: true, destructible: false, interactive: true, isVillageBlueprint: true, coverBonus: 30, sightBlock: 0
    },
    [TILE_CODE.GARDEN_HEDGE]: {
        id: TILE_CODE.GARDEN_HEDGE, code: 'GARDEN_HEDGE', label: 'Noble Estate Topiary Hedge & Courtyard Tree',
        tileType: 'IRONBARK_CANOPY', assetTile: 'h', groundColor: '#131822', color: '#15803d', accent: '#4ade80',
        solid: true, destructible: false, interactive: false, isVillageBlueprint: true, coverBonus: 35, sightBlock: 1
    },
    [TILE_CODE.RUBBLE_BREACH]: {
        id: TILE_CODE.RUBBLE_BREACH, code: 'RUBBLE_BREACH', label: 'Shattered Curtain & Building Wall Rubble Breach',
        tileType: 'RUBBLE_BREACH', assetTile: '6', groundColor: '#1f2937', color: '#374151', accent: '#6b7280',
        solid: false, destructible: false, interactive: false, isVillageBlueprint: true, coverBonus: 20, sightBlock: 0
    },
    [TILE_CODE.CHARRED_HUSK]: {
        id: TILE_CODE.CHARRED_HUSK, code: 'CHARRED_HUSK', label: 'Burned Rowhouse Skeleton & Smoldering Timber',
        tileType: 'CHARRED_HUSK', assetTile: 'k', groundColor: '#18181b', color: '#1c1917', accent: '#ea580c',
        solid: true, destructible: false, interactive: false, isVillageBlueprint: true, coverBonus: 45, sightBlock: 1
    },
    [TILE_CODE.ASH_GROUND]: {
        id: TILE_CODE.ASH_GROUND, code: 'ASH_GROUND', label: 'Blackened Ash & Cinder Soil',
        tileType: 'OPEN_GROUND', assetTile: 't', groundColor: '#18181b', color: '#18181b', accent: '#3f3f46',
        solid: false, destructible: false, interactive: false, coverBonus: 0, sightBlock: 0
    },
    [TILE_CODE.SLUDGE_CORRUPTION]: {
        id: TILE_CODE.SLUDGE_CORRUPTION, code: 'SLUDGE_CORRUPTION', label: 'Black Sludge Vein & Ruptured Barrier Fuel Residue',
        tileType: 'SLUDGE_CORRUPTION', assetTile: '%', groundColor: '#09090b', color: '#09090b', accent: '#22d3ee',
        solid: false, destructible: false, interactive: false, coverBonus: 0, sightBlock: 0
    },
    [TILE_CODE.SPORE_CLUSTER]: {
        id: TILE_CODE.SPORE_CLUSTER, code: 'SPORE_CLUSTER', label: 'Fleshy Spore Pod Cluster',
        tileType: 'SPORE_CLUSTER', assetTile: '^', groundColor: '#18181b', color: '#881337', accent: '#fb7185',
        solid: true, destructible: true, interactive: false, coverBonus: 35, sightBlock: 1
    },
    [TILE_CODE.TENDRIL_ROOT]: {
        id: TILE_CODE.TENDRIL_ROOT, code: 'TENDRIL_ROOT', label: 'Corrupted Tendril Root',
        tileType: 'TENDRIL_ROOT', assetTile: ')', groundColor: '#18181b', color: '#581c87', accent: '#e879f9',
        solid: true, destructible: true, interactive: false, coverBonus: 30, sightBlock: 1
    },
    [TILE_CODE.SKELETAL_REMAINS]: {
        id: TILE_CODE.SKELETAL_REMAINS, code: 'SKELETAL_REMAINS', label: 'Brittle Skeletal Remains (Barrier Failure Casualty)',
        tileType: 'SKELETAL_REMAINS', assetTile: '-', groundColor: '#18181b', color: '#d6d3d1', accent: '#fafaf9',
        solid: false, destructible: true, interactive: true, coverBonus: 5, sightBlock: 0
    },
    [TILE_CODE.MONOLITH_SHATTERED]: {
        id: TILE_CODE.MONOLITH_SHATTERED, code: 'MONOLITH_SHATTERED', label: 'Shattered 2x2 Anchor-Stone Monolith (Broken 50-Ton Chains)',
        tileType: 'MONOLITH_SHATTERED', assetTile: '*', structureCode: 'anchor_stone_monolith', groundColor: '#1a1025', color: '#2e1065', accent: '#a855f7',
        solid: true, destructible: false, interactive: true, isVillageBlueprint: true, coverBonus: 70, sightBlock: 1
    },
    [TILE_CODE.RUINED_MACHINERY]: {
        id: TILE_CODE.RUINED_MACHINERY, code: 'RUINED_MACHINERY', label: 'Cold Smelter / Ruptured Fuel Vat / Broken Mill Wheel',
        tileType: 'RUINED_MACHINERY', assetTile: '[', groundColor: '#18181b', color: '#3f3f46', accent: '#71717a',
        solid: true, destructible: false, interactive: true, isVillageBlueprint: true, coverBonus: 40, sightBlock: 1
    },
    [TILE_CODE.PRISON_BED]: {
        id: TILE_CODE.PRISON_BED, code: 'PRISON_BED', label: 'Hardened Straw Prisoner Cot',
        tileType: 'PRISON_BED', assetTile: 'x', groundColor: '#0c0a09', color: '#451a03', accent: '#78350f',
        solid: false, destructible: false, interactive: true, isVillageBlueprint: true, coverBonus: 5, sightBlock: 0
    },
    [TILE_CODE.QUARRY_ROCK_PILE]: {
        id: TILE_CODE.QUARRY_ROCK_PILE, code: 'QUARRY_ROCK_PILE', label: 'Quarry Physical Labor Rock Pile',
        tileType: 'QUARRY_ROCK_PILE', assetTile: 'o', interiorLootCode: 'BASALT_FRAGMENT', harvestable: true, harvestTool: 'pickaxe', harvestType: 'HARVEST_SWING', harvestSkillId: 'blacksmith', harvestHitsMax: 4, harvestYieldResource: 'Basalt Fragments', groundColor: '#09090b', color: '#52525b', accent: '#a1a1aa',
        solid: true, destructible: true, interactive: true, isVillageBlueprint: true, coverBonus: 10, sightBlock: 0
    },
    [TILE_CODE.IRONBARK_TREE]: {
        id: TILE_CODE.IRONBARK_TREE, code: 'IRONBARK_TREE', label: 'Mature Ironbark Tree',
        tileType: 'IRONBARK_CANOPY', assetTile: 'g', interiorLootCode: 'IRONBARK_HEARTWOOD', harvestable: true, harvestTool: 'axe', harvestType: 'HARVEST_SWING', harvestSkillId: 'hunter', harvestHitsMax: 4, harvestYieldResource: 'Ironbark Dust', groundColor: '#0e141d', color: '#14532d', accent: '#166534',
        solid: true, destructible: true, interactive: true, coverBonus: 45, sightBlock: 1
    },
    [TILE_CODE.SIPHON_VINE_BUSH]: {
        id: TILE_CODE.SIPHON_VINE_BUSH, code: 'SIPHON_VINE_BUSH', label: 'Parasitic Siphon-Vine',
        tileType: 'DESTRUCTIBLE_PROP', assetTile: 'k', interiorLootCode: 'SIPHON_VINE_COLD_RESIN', harvestable: true, harvestTool: 'sickle', harvestType: 'HARVEST_SWING', harvestSkillId: 'gatherer', harvestHitsMax: 3, harvestYieldResource: 'Siphon-Vine Cold Resin', groundColor: '#0e141d', color: '#3b82f6', accent: '#7dd3fc',
        solid: false, destructible: true, interactive: true, coverBonus: 15, sightBlock: 0
    }
};

function hash2D(x, y, salt = 1337) {
    let h = (Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ Math.imul(salt | 0, 83492791)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
}

function normAngleDeg(deg) {
    let a = deg % 360;
    if (a > 180) a -= 360;
    if (a <= -180) a += 360;
    return a;
}

function angleDiffDeg(a, b) {
    return Math.abs(normAngleDeg(a - b));
}

function stampCapitalHollowBuilding(instance, x0, y0, w, h, opts = {}) {
    const { size, tileIds, zoneIds, buildingIds } = instance;
    const bId = opts.buildingId || (++instance.lastBuildingId);
    const zoneId = opts.zoneId ?? ZONE_CODE.INNER_CITADEL;
    const doorSide = opts.doorSide || 'SOUTH';
    const propTile = opts.propTile ?? null;
    const x1 = Math.min(size - 3, Math.max(2, x0 + w - 1));
    const y1 = Math.min(size - 3, Math.max(2, y0 + h - 1));
    const sx0 = Math.max(2, x0);
    const sy0 = Math.max(2, y0);
    if (x1 - sx0 < 3 || y1 - sy0 < 3) return null;

    const doorX = doorSide === 'WEST' ? sx0 : (doorSide === 'EAST' ? x1 : Math.floor((sx0 + x1) / 2));
    const doorY = doorSide === 'NORTH' ? sy0 : (doorSide === 'SOUTH' ? y1 : Math.floor((sy0 + y1) / 2));

    for (let y = sy0; y <= y1; y++) {
        const rowOff = y * size;
        for (let x = sx0; x <= x1; x++) {
            const idx = rowOff + x;
            if (tileIds[idx] === TILE_CODE.MONOLITH_2X2) continue;
            const isPerim = (x === sx0 || x === x1 || y === sy0 || y === y1);
            const isDoor = (x === doorX && y === doorY);
            zoneIds[idx] = zoneId;
            buildingIds[idx] = bId;
            if (isDoor) {
                tileIds[idx] = TILE_CODE.BLUEPRINT_DOOR;
            } else if (isPerim) {
                tileIds[idx] = opts.wallTile ?? TILE_CODE.BLUEPRINT_WALL;
            } else {
                tileIds[idx] = TILE_CODE.BLUEPRINT_FLOOR;
            }
        }
    }

    const outX = doorSide === 'WEST' ? doorX - 1 : (doorSide === 'EAST' ? doorX + 1 : doorX);
    const outY = doorSide === 'NORTH' ? doorY - 1 : (doorSide === 'SOUTH' ? doorY + 1 : doorY);
    if (outX >= 0 && outX < size && outY >= 0 && outY < size) {
        const outIdx = outY * size + outX;
        const curOut = tileIds[outIdx];
        if (curOut !== TILE_CODE.COBBLE_AVENUE && curOut !== TILE_CODE.ALLEY_DIRT && curOut !== TILE_CODE.PLAZA_FLAGSTONE) {
            tileIds[outIdx] = opts.apronTile ?? TILE_CODE.PLAZA_FLAGSTONE;
            buildingIds[outIdx] = 0;
        }
    }

    if (propTile !== null) {
        const px = Math.min(x1 - 1, sx0 + 1);
        const py = Math.min(y1 - 1, sy0 + 1);
        const pIdx = py * size + px;
        if (tileIds[pIdx] === TILE_CODE.BLUEPRINT_FLOOR) {
            tileIds[pIdx] = propTile;
        }
    }

    instance.buildingCatalog.set(bId, {
        buildingId: bId,
        title: opts.title || `Citadel Structure #${bId}`,
        zoneId,
        x0: sx0,
        y0: sy0,
        x1,
        y1,
        doorX,
        doorY
    });
    return bId;
}

function stampNobleEstateCompound(instance, x0, y0, w, h, title, doorSide = 'SOUTH') {
    const { size, tileIds, zoneIds } = instance;
    const sx0 = Math.max(4, x0);
    const sy0 = Math.max(4, y0);
    const x1 = Math.min(size - 5, sx0 + w - 1);
    const y1 = Math.min(size - 5, sy0 + h - 1);
    const gateX = Math.floor((sx0 + x1) / 2);
    const gateY = doorSide === 'NORTH' ? sy0 : y1;

    for (let y = sy0; y <= y1; y++) {
        const rowOff = y * size;
        for (let x = sx0; x <= x1; x++) {
            const idx = rowOff + x;
            const isPerim = (x === sx0 || x === x1 || y === sy0 || y === y1);
            const isGate = (Math.abs(x - gateX) <= 1 && y === gateY);
            zoneIds[idx] = ZONE_CODE.NOBLE_QUARTER;
            if (isGate) {
                tileIds[idx] = TILE_CODE.BLUEPRINT_DOOR;
            } else if (isPerim) {
                tileIds[idx] = TILE_CODE.CURTAIN_WALL;
            } else if (x === sx0 + 2 || x === x1 - 2 || y === sy0 + 2 || y === y1 - 2) {
                tileIds[idx] = ((x + y) % 2 === 0) ? TILE_CODE.GARDEN_HEDGE : TILE_CODE.PLAZA_FLAGSTONE;
            } else {
                tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
            }
        }
    }
    const apronY = doorSide === 'NORTH' ? sy0 - 1 : y1 + 1;
    if (apronY >= 0 && apronY < size) {
        tileIds[apronY * size + gateX] = TILE_CODE.COBBLE_AVENUE;
    }

    const mw = Math.min(22, Math.max(8, (x1 - sx0) - 8));
    const mh = Math.min(18, Math.max(7, (y1 - sy0) - 8));
    const mx0 = sx0 + Math.floor(((x1 - sx0 + 1) - mw) / 2);
    const my0 = sy0 + Math.floor(((y1 - sy0 + 1) - mh) / 2);
    stampCapitalHollowBuilding(instance, mx0, my0, mw, mh, {
        title,
        zoneId: ZONE_CODE.NOBLE_QUARTER,
        doorSide,
        propTile: TILE_CODE.ASH_RUNE_ALTAR
    });

    const fy = doorSide === 'NORTH' ? Math.max(sy0 + 2, my0 - 2) : Math.min(y1 - 2, my0 + mh + 1);
    const fIdx = fy * size + (gateX + 2);
    if (fIdx >= 0 && fIdx < tileIds.length) {
        tileIds[fIdx] = TILE_CODE.WELL_FOUNTAIN;
    }
}

/**
 * Carves an unobstructed 3-tile-wide walkable highway (`COBBLE_AVENUE`, upgrading `CANAL_WATER` to `STONE_BRIDGE`
 * and `CURTAIN_WALL` / `RAMPART_WALK` / `BASTION_TOWER` to `BARBICAN_GATE`) between `(x0, y0)` and `(x1, y1)`.
 * Guarantees Gate-to-Keep connectivity across all 3 phases.
 */
function carveWalkableCorridor(instance, x0, y0, x1, y1, halfWidth = 1) {
    const { size, tileIds, buildingIds } = instance;
    const dist = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let s = 0; s <= dist; s++) {
        const t = s / dist;
        const px = Math.round(x0 + (x1 - x0) * t);
        const py = Math.round(y0 + (y1 - y0) * t);
        for (let oy = -halfWidth; oy <= halfWidth; oy++) {
            for (let ox = -halfWidth; ox <= halfWidth; ox++) {
                const gx = px + ox;
                const gy = py + oy;
                if (gx < 1 || gx >= size - 1 || gy < 1 || gy >= size - 1) continue;
                const idx = gy * size + gx;
                const cur = tileIds[idx];
                if (cur === TILE_CODE.MONOLITH_2X2 || cur === TILE_CODE.BLUEPRINT_DOOR || cur === TILE_CODE.BLUEPRINT_FLOOR) continue;
                buildingIds[idx] = 0;
                if (cur === TILE_CODE.CANAL_WATER || cur === TILE_CODE.STONE_BRIDGE) {
                    tileIds[idx] = TILE_CODE.STONE_BRIDGE;
                } else if (cur === TILE_CODE.CURTAIN_WALL || cur === TILE_CODE.RAMPART_WALK || cur === TILE_CODE.BASTION_TOWER || cur === TILE_CODE.BARBICAN_GATE) {
                    tileIds[idx] = TILE_CODE.BARBICAN_GATE;
                } else if (cur !== TILE_CODE.PLAZA_FLAGSTONE) {
                    tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                }
            }
        }
    }
}

function stampConcentricCurtainWall(instance, rInner, rOuter, gateAnglesDeg = [], bastionIntervalDeg = 45) {
    const { size, cx, cy, tileIds, zoneIds, buildingIds } = instance;
    const rMid = (rInner + rOuter) * 0.5;
    const bound = Math.ceil(rOuter + 8);
    const minY = Math.max(2, cy - bound);
    const maxY = Math.min(size - 3, cy + bound);
    const minX = Math.max(2, cx - bound);
    const maxX = Math.min(size - 3, cx + bound);
    const gateArcTolDeg = Math.max(1.8, (3.6 / Math.max(60, rMid)) * (180 / Math.PI));

    for (let y = minY; y <= maxY; y++) {
        const dy = y - cy;
        const rowOff = y * size;
        for (let x = minX; x <= maxX; x++) {
            const dx = x - cx;
            const r = Math.hypot(dx, dy);
            if (r < rInner || r > rOuter) continue;
            const idx = rowOff + x;
            const thetaDeg = Math.atan2(dy, dx) * (180 / Math.PI);
            const isGate = gateAnglesDeg.some(g => angleDiffDeg(thetaDeg, g) <= gateArcTolDeg);
            zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE;
            buildingIds[idx] = 0;
            if (isGate) {
                tileIds[idx] = TILE_CODE.BARBICAN_GATE;
            } else if (Math.abs(r - rMid) <= 0.9) {
                tileIds[idx] = TILE_CODE.RAMPART_WALK;
            } else {
                tileIds[idx] = TILE_CODE.CURTAIN_WALL;
            }
        }
    }

    for (let deg = -180; deg < 180; deg += bastionIntervalDeg) {
        if (gateAnglesDeg.some(g => angleDiffDeg(deg, g) <= 8)) continue;
        const rad = deg * (Math.PI / 180);
        const bx = Math.round(cx + Math.cos(rad) * rMid);
        const by = Math.round(cy + Math.sin(rad) * rMid);
        for (let oy = -3; oy <= 3; oy++) {
            for (let ox = -3; ox <= 3; ox++) {
                const tx = bx + ox;
                const ty = by + oy;
                if (tx < 2 || tx >= size - 2 || ty < 2 || ty >= size - 2) continue;
                const tIdx = ty * size + tx;
                if (tileIds[tIdx] !== TILE_CODE.BARBICAN_GATE) {
                    tileIds[tIdx] = TILE_CODE.BASTION_TOWER;
                    zoneIds[tIdx] = ZONE_CODE.CURTAIN_DEFENSE;
                }
            }
        }
    }
}

function stampCanalAndProductionChains(instance, phaseNumber = 1) {
    const { cx, cy } = instance;

    // 7 Canonical Production Chain Complexes in Ring 1 along West/SW Canal (r ≈ 138..168)
    const chainSpecs = [
        { deg: 120, r: 138, w: 12, h: 9, title: 'Chain 1: Royal Blast Smeltery & Iron Bloomery', prop: TILE_CODE.SMELTER_FURNACE, doorSide: 'EAST' },
        { deg: 138, r: 168, w: 12, h: 9, title: 'Chain 2: Royal Armory, Pike Forge & Bowyer', prop: TILE_CODE.SMELTER_FURNACE, doorSide: 'NORTH' },
        { deg: 156, r: 138, w: 12, h: 9, title: 'Chain 3: Canal Water-Powered Gristmill & Granary Silos', prop: TILE_CODE.MILL_WHEEL, doorSide: 'EAST' },
        { deg: 174, r: 168, w: 11, h: 9, title: 'Chain 4: Royal Smokehouse, Salt-Curing Vat & Bakery', prop: TILE_CODE.SMELTER_FURNACE, doorSide: 'EAST' },
        { deg: 192, r: 138, w: 12, h: 9, title: 'Chain 5: Timber Saw-Pit & Basalt Masonry Yard', prop: TILE_CODE.MILL_WHEEL, doorSide: 'EAST' },
        { deg: 210, r: 168, w: 12, h: 9, title: 'Chain 6: Gator-Hide Tannery Pits & Weaver Loom-House', prop: TILE_CODE.MILL_WHEEL, doorSide: 'SOUTH' },
        { deg: 226, r: 140, w: 11, h: 9, title: 'Chain 7: Alchemical Apothecary & Alembic Still-House', prop: TILE_CODE.FUEL_VAT, doorSide: 'SOUTH' }
    ];

    chainSpecs.forEach(spec => {
        const rad = spec.deg * (Math.PI / 180);
        const bx = Math.round(cx + Math.cos(rad) * spec.r - spec.w * 0.5);
        const by = Math.round(cy + Math.sin(rad) * spec.r - spec.h * 0.5);
        stampCapitalHollowBuilding(instance, bx, by, spec.w, spec.h, {
            title: spec.title,
            zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN,
            doorSide: spec.doorSide,
            propTile: spec.prop,
            apronTile: TILE_CODE.COBBLE_AVENUE
        });
    });

    if (phaseNumber >= 2) {
        const p2Foundries = [
            { deg: 132, r: 295, w: 14, h: 10, title: 'Ring 2 Twin Blast-Smelter & Anchor-Chain Forge', prop: TILE_CODE.SMELTER_FURNACE },
            { deg: 158, r: 332, w: 14, h: 10, title: 'Ring 2 Heavy Crucible Cooperage & Fuel Depot', prop: TILE_CODE.FUEL_CRATE },
            { deg: 196, r: 295, w: 14, h: 10, title: 'Ring 2 Bulk Grain & Salt Warehouse Complex', prop: TILE_CODE.MILL_WHEEL },
            { deg: 210, r: 332, w: 14, h: 10, title: 'Ring 2 Sluice-Powered Loom & Dye Works', prop: TILE_CODE.MILL_WHEEL }
        ];
        p2Foundries.forEach(spec => {
            const rad = spec.deg * (Math.PI / 180);
            const bx = Math.round(cx + Math.cos(rad) * spec.r - spec.w * 0.5);
            const by = Math.round(cy + Math.sin(rad) * spec.r - spec.h * 0.5);
            stampCapitalHollowBuilding(instance, bx, by, spec.w, spec.h, {
                title: spec.title,
                zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN,
                doorSide: 'EAST',
                propTile: spec.prop,
                apronTile: TILE_CODE.COBBLE_AVENUE
            });
        });
    }

    if (phaseNumber >= 3) {
        for (let deg = 122; deg <= 228; deg += 18) {
            const r = (deg % 36 === 0) ? 518 : 562;
            const rad = deg * (Math.PI / 180);
            const bx = Math.round(cx + Math.cos(rad) * r - 7);
            const by = Math.round(cy + Math.sin(rad) * r - 5);
            stampCapitalHollowBuilding(instance, bx, by, 14, 10, {
                title: `Metropolis Western Canal Mill & Smeltery (${deg}°)`,
                zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN,
                doorSide: 'EAST',
                propTile: (deg % 36 === 0) ? TILE_CODE.SMELTER_FURNACE : TILE_CODE.MILL_WHEEL,
                apronTile: TILE_CODE.COBBLE_AVENUE
            });
        }
    }
}

function stampInnerCitadelCore(instance, phaseNumber = 1) {
    const { size, cx, cy, tileIds, zoneIds, buildingIds } = instance;

    // 1. House Aethel Sovereign Keep (dx: +5..+58, dy: -78..-24, 54x55 brutalist fortress with South Portal at dx: +30..+34, dy: -24)
    const keepId = ++instance.lastBuildingId;
    for (let dy = -78; dy <= -24; dy++) {
        const y = cy + dy;
        const rowOff = y * size;
        for (let dx = 5; dx <= 58; dx++) {
            const x = cx + dx;
            const idx = rowOff + x;
            zoneIds[idx] = ZONE_CODE.INNER_CITADEL;
            buildingIds[idx] = keepId;
            const isPerim = (dx === 5 || dx === 58 || dy === -78 || dy === -24);
            const isSouthPortal = (dy === -24 && dx >= 30 && dx <= 34);
            const isInnerCourtWall = (dx >= 15 && dx <= 48 && dy >= -68 && dy <= -34) && (dx === 15 || dx === 48 || dy === -68 || dy === -34);
            const isInnerCourtDoor = (dy === -34 && dx >= 30 && dx <= 33);
            if (isSouthPortal || isInnerCourtDoor) {
                tileIds[idx] = TILE_CODE.BLUEPRINT_DOOR;
            } else if (isPerim || isInnerCourtWall) {
                tileIds[idx] = TILE_CODE.BLUEPRINT_WALL;
            } else {
                tileIds[idx] = TILE_CODE.BLUEPRINT_FLOOR;
            }
        }
    }
    tileIds[(cy - 56) * size + (cx + 31)] = TILE_CODE.ASH_RUNE_ALTAR;
    tileIds[(cy - 56) * size + (cx + 32)] = TILE_CODE.ASH_RUNE_ALTAR;
    tileIds[(cy - 62) * size + (cx + 22)] = TILE_CODE.FUEL_CRATE;
    tileIds[(cy - 62) * size + (cx + 41)] = TILE_CODE.FUEL_CRATE;
    instance.buildingCatalog.set(keepId, {
        buildingId: keepId,
        title: 'House Aethel Sovereign Keep & Obsidian Throne Hall (54x55)',
        zoneId: ZONE_CODE.INNER_CITADEL,
        x0: cx + 5, y0: cy - 78, x1: cx + 58, y1: cy - 24,
        doorX: cx + 31, doorY: cy - 24
    });

    // 2. Anchor-Stone Plaza & 2x2 Monolith (dx: +16..+48, dy: -23..-4, MONOLITH_2X2 at (cx+31, cy-16)..(cx+32, cy-15))
    for (let dy = -23; dy <= -4; dy++) {
        const y = cy + dy;
        const rowOff = y * size;
        for (let dx = 16; dx <= 48; dx++) {
            const x = cx + dx;
            const idx = rowOff + x;
            zoneIds[idx] = ZONE_CODE.INNER_CITADEL;
            buildingIds[idx] = 0;
            tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
        }
    }
    [
        [cx + 31, cy - 16],
        [cx + 32, cy - 16],
        [cx + 31, cy - 15],
        [cx + 32, cy - 15]
    ].forEach(([mx, my]) => {
        const mIdx = my * size + mx;
        tileIds[mIdx] = TILE_CODE.MONOLITH_2X2;
        zoneIds[mIdx] = ZONE_CODE.INNER_CITADEL;
    });

    // 3. Royal Barrier Fuel Refinery & Cooperage (dx: +52..+84, dy: -18..+26)
    stampCapitalHollowBuilding(instance, cx + 52, cy - 18, 33, 45, {
        title: 'Royal Barrier Fuel Refinery & Crucible Cooperage',
        zoneId: ZONE_CODE.INNER_CITADEL,
        doorSide: 'WEST',
        propTile: TILE_CODE.FUEL_VAT,
        apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });
    for (let ry = cy - 12; ry <= cy + 18; ry += 6) {
        tileIds[ry * size + (cx + 62)] = TILE_CODE.FUEL_VAT;
        tileIds[ry * size + (cx + 68)] = TILE_CODE.FUEL_VAT;
        tileIds[ry * size + (cx + 74)] = TILE_CODE.FUEL_CRATE;
    }

    // 4. High Chancery & Split-Tally Vault (dx: -72..-16, dy: -74..-32)
    stampCapitalHollowBuilding(instance, cx - 72, cy - 74, 57, 43, {
        title: 'High Chancery & Rúnakefli Split-Tally Archive Vault',
        zoneId: ZONE_CODE.INNER_CITADEL,
        doorSide: 'SOUTH',
        propTile: TILE_CODE.ASH_RUNE_ALTAR,
        apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });
    for (let rx = cx - 62; rx <= cx - 26; rx += 8) {
        tileIds[(cy - 54) * size + rx] = TILE_CODE.ASH_RUNE_ALTAR;
    }

    // 5. Iron Chantry Cathedral (dx: -78..-32, dy: -24..+22; Phase 3 expands to dx: -82..-22, dy: -28..+28)
    const catX0 = phaseNumber >= 3 ? (cx - 82) : (cx - 78);
    const catY0 = phaseNumber >= 3 ? (cy - 28) : (cy - 24);
    const catW = phaseNumber >= 3 ? 61 : 47;
    const catH = phaseNumber >= 3 ? 57 : 47;
    stampCapitalHollowBuilding(instance, catX0, catY0, catW, catH, {
        title: phaseNumber >= 3 ? 'Grand Iron Chantry Cathedral & Twin Gothic Spires' : 'Iron Chantry Cathedral',
        zoneId: ZONE_CODE.INNER_CITADEL,
        doorSide: 'EAST',
        propTile: TILE_CODE.ASH_RUNE_ALTAR,
        apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });
    tileIds[cy * size + (catX0 + Math.floor(catW * 0.5))] = TILE_CODE.ASH_RUNE_ALTAR;

    // 6. Inner Noble Quarter (2 Walled Manor Compounds: dx: +44..+84, dy: +34..+74 and dx: -74..-36, dy: +32..+68)
    stampNobleEstateCompound(instance, cx + 44, cy + 34, 41, 41, 'East Inner Noble Manor Compound (House Aethel Cadet Seat)', 'NORTH');
    stampNobleEstateCompound(instance, cx - 74, cy + 32, 39, 37, 'West Inner Noble Manor Compound (High Seneschal Estate)', 'NORTH');

    // 7. Grand Market Plaza, The Weave Tavern & Adventurers Guild (dx: -28..+38, dy: +4..+68)
    for (let dy = 4; dy <= 68; dy++) {
        const y = cy + dy;
        const rowOff = y * size;
        for (let dx = -28; dx <= 38; dx++) {
            const x = cx + dx;
            const idx = rowOff + x;
            zoneIds[idx] = ZONE_CODE.GRAND_MARKET_WEAVE;
            buildingIds[idx] = 0;
            tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
        }
    }
    let stallsPlaced = 0;
    for (let sy = cy + 10; sy <= cy + 35 && stallsPlaced < 36; sy += 5) {
        for (let sx = cx - 20; sx <= cx + 25 && stallsPlaced < 36; sx += 9) {
            tileIds[sy * size + sx] = TILE_CODE.MARKET_STALL;
            stallsPlaced++;
        }
    }
    tileIds[(cy + 22) * size + (cx + 4)] = TILE_CODE.WELL_FOUNTAIN;
    tileIds[(cy + 40) * size + (cx + 4)] = TILE_CODE.POSTER_BOARD;

    stampCapitalHollowBuilding(instance, cx - 28, cy + 44, 23, 23, {
        title: 'The Weave Tavern & Whisperer Hearth',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE,
        doorSide: 'NORTH',
        propTile: TILE_CODE.MARKET_STALL,
        apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });

    stampCapitalHollowBuilding(instance, cx + 16, cy + 44, 23, 23, {
        title: 'Capital Adventurers Guildhall & Search-and-Recovery Ledger',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE,
        doorSide: 'NORTH',
        propTile: TILE_CODE.POSTER_BOARD,
        apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });
}

function stampPhase2And3Landmarks(instance, phaseNumber = 1) {
    const { size, cx, cy, tileIds, zoneIds } = instance;
    if (phaseNumber < 2) return;

    [-65, 25].forEach((deg, i) => {
        const rad = deg * (Math.PI / 180);
        const ex = Math.round(cx + Math.cos(rad) * 300 - 18);
        const ey = Math.round(cy + Math.sin(rad) * 300 - 16);
        stampNobleEstateCompound(instance, ex, ey, 36, 32, `Phase 2 Outer Noble Estate #${i + 1} (${deg}°)`, 'SOUTH');
    });

    for (let dy = -28; dy <= 28; dy++) {
        const y = cy + dy;
        const rowOff = y * size;
        for (let dx = 275; dx <= 335; dx++) {
            const x = cx + dx;
            const idx = rowOff + x;
            zoneIds[idx] = ZONE_CODE.GRAND_MARKET_WEAVE;
            tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
        }
    }
    tileIds[cy * size + (cx + 305)] = TILE_CODE.WELL_FOUNTAIN;
    tileIds[(cy - 2) * size + (cx + 305)] = TILE_CODE.POSTER_BOARD;
    stampCapitalHollowBuilding(instance, cx + 278, cy - 24, 22, 18, {
        title: 'East Ward Branch Weave Tavern',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE,
        doorSide: 'SOUTH',
        propTile: TILE_CODE.MARKET_STALL,
        apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });
    stampCapitalHollowBuilding(instance, cx + 308, cy + 6, 22, 18, {
        title: 'East Ward Scribal Armory & Garrison Ledger',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE,
        doorSide: 'NORTH',
        propTile: TILE_CODE.POSTER_BOARD,
        apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });

    if (phaseNumber >= 3) {
        [-155, 155].forEach((deg, i) => {
            const rad = deg * (Math.PI / 180);
            const ex = Math.round(cx + Math.cos(rad) * 300 - 18);
            const ey = Math.round(cy + Math.sin(rad) * 300 - 16);
            stampNobleEstateCompound(instance, ex, ey, 36, 32, `Phase 3 Metropolis Noble Estate #${i + 5} (${deg}°)`, 'SOUTH');
        });

        for (let dy = -28; dy <= 28; dy++) {
            const y = cy + dy;
            const rowOff = y * size;
            for (let dx = -340; dx <= -280; dx++) {
                const x = cx + dx;
                const idx = rowOff + x;
                zoneIds[idx] = ZONE_CODE.GRAND_MARKET_WEAVE;
                tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
            }
        }
        for (let sy = cy - 18; sy <= cy + 18; sy += 6) {
            for (let sx = cx - 332; sx <= cx - 288; sx += 10) {
                tileIds[sy * size + sx] = TILE_CODE.MARKET_STALL;
            }
        }
        tileIds[cy * size + (cx - 310)] = TILE_CODE.WELL_FOUNTAIN;
        tileIds[(cy + 3) * size + (cx - 310)] = TILE_CODE.POSTER_BOARD;
        stampCapitalHollowBuilding(instance, cx - 336, cy - 25, 24, 16, {
            title: 'West Bazaar Caravan Master & Wayfarer Registry',
            zoneId: ZONE_CODE.GRAND_MARKET_WEAVE,
            doorSide: 'SOUTH',
            propTile: TILE_CODE.POSTER_BOARD,
            apronTile: TILE_CODE.PLAZA_FLAGSTONE
        });
    }
}

function stampWalkInTenementsAndWells(instance, phaseNumber = 1) {
    const { size, cx, cy, tileIds } = instance;
    const maxUrbanR = phaseNumber === 1 ? 238 : (phaseNumber === 2 ? 452 : 750);

    for (let gy = cy - maxUrbanR; gy <= cy + maxUrbanR; gy += 28) {
        for (let gx = cx - maxUrbanR; gx <= cx + maxUrbanR; gx += 32) {
            const dx = gx - cx;
            const dy = gy - cy;
            const r = Math.hypot(dx, dy);
            if (r < 112 || r > maxUrbanR) continue;
            if ((r >= 240 && r <= 268) || (r >= 454 && r <= 488)) continue;

            const h = hash2D(gx, gy, 991);
            if ((h % 5) !== 0) continue;

            let canStamp = true;
            for (let oy = 0; oy < 7 && canStamp; oy++) {
                for (let ox = 0; ox < 7 && canStamp; ox++) {
                    const tx = gx + ox;
                    const ty = gy + oy;
                    if (tx < 3 || tx >= size - 3 || ty < 3 || ty >= size - 3) { canStamp = false; break; }
                    const t = tileIds[ty * size + tx];
                    if (t !== TILE_CODE.ROWHOUSE_SOLID && t !== TILE_CODE.ALLEY_DIRT && t !== TILE_CODE.TURF_DARK) {
                        canStamp = false;
                    }
                }
            }
            if (!canStamp) continue;

            const isSlum = (phaseNumber === 1 && r >= 207)
                || (phaseNumber === 2 && r >= 415 && r <= 459)
                || (phaseNumber === 3 && r >= 700 && r <= 759);
            const zId = r <= 244
                ? (isSlum ? ZONE_CODE.RING1_SLUMS : ZONE_CODE.RING1_COMMONS)
                : (r <= 459 ? (isSlum ? ZONE_CODE.RING2_SLUMS : ZONE_CODE.RING2_COMMONS) : (isSlum ? ZONE_CODE.RING3_SLUMS : ZONE_CODE.RING3_COMMONS));

            stampCapitalHollowBuilding(instance, gx, gy, 7, 6, {
                title: isSlum ? 'Outer Ward Shanty Tenement (7x6 Walk-In)' : 'Commons Burghers Rowhouse Tenement (7x6 Walk-In)',
                zoneId: zId,
                doorSide: 'SOUTH',
                propTile: (h % 2 === 0) ? TILE_CODE.FUEL_CRATE : TILE_CODE.MARKET_STALL,
                apronTile: TILE_CODE.ALLEY_DIRT
            });
        }
    }
}

export function buildCapitalMapInstance(population = 2500, worldSeed = 1337) {
    const stage = resolveCapitalStageByPopulation(population);
    const { size, cx, cy, phaseNumber } = stage;
    const totalCells = size * size;

    const tileIds = new Uint8Array(totalCells);
    const zoneIds = new Uint8Array(totalCells);
    const buildingIds = new Uint16Array(totalCells);
    const variantSeed = new Uint8Array(totalCells);

    const instance = {
        stageId: stage.stageId,
        phaseNumber,
        label: stage.label,
        population: Math.max(0, Number(population) || 2500),
        size,
        cx,
        cy,
        worldSeed: Number(worldSeed) || 1337,
        tileIds,
        zoneIds,
        buildingIds,
        variantSeed,
        lastBuildingId: 0,
        buildingCatalog: new Map(),
        waypoints: {}
    };

    const ring1Avenues = [148, 190, 232];
    const ring2Avenues = [305, 350, 395, 440];
    const ring3Avenues = [528, 574, 620, 666, 712];

    for (let y = 0; y < size; y++) {
        const dy = y - cy;
        const absDy = Math.abs(dy);
        const rowOff = y * size;
        for (let x = 0; x < size; x++) {
            const dx = x - cx;
            const absDx = Math.abs(dx);
            const idx = rowOff + x;
            const r = Math.hypot(dx, dy);
            const h = hash2D(x, y, worldSeed);
            variantSeed[idx] = h & 0xff;

            if (r < 96) {
                zoneIds[idx] = ZONE_CODE.INNER_CITADEL;
                tileIds[idx] = (absDx <= 2 || absDy <= 2) ? TILE_CODE.COBBLE_AVENUE : TILE_CODE.PLAZA_FLAGSTONE;
                continue;
            }
            if (r <= 102) {
                zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE;
                tileIds[idx] = TILE_CODE.CURTAIN_WALL;
                continue;
            }
            if (r <= 244) {
                const thetaDeg = Math.atan2(dy, dx) * (180 / Math.PI);
                const normTheta360 = thetaDeg < 0 ? thetaDeg + 360 : thetaDeg;
                const isCanalArc = (normTheta360 >= 110 && normTheta360 <= 235);
                if (isCanalArc && Math.abs(r - 155) <= 3.0) {
                    zoneIds[idx] = ZONE_CODE.CANAL_FOUNDRY_7CHAIN;
                    const isBridge = (absDy <= 2) || (Math.abs(absDx - absDy) <= 2);
                    tileIds[idx] = isBridge ? TILE_CODE.STONE_BRIDGE : TILE_CODE.CANAL_WATER;
                    continue;
                }
                const isRingAve = ring1Avenues.some(ra => Math.abs(r - ra) <= 1.2);
                const isRadialAve = (absDx <= 2) || (absDy <= 2) || (Math.abs(absDx - absDy) <= 2);
                const isSlum = (phaseNumber === 1 && r >= 207);
                zoneIds[idx] = isCanalArc ? ZONE_CODE.CANAL_FOUNDRY_7CHAIN : (isSlum ? ZONE_CODE.RING1_SLUMS : ZONE_CODE.RING1_COMMONS);

                if (isRingAve || isRadialAve) {
                    tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                } else {
                    const bx = ((x % 14) + 14) % 14;
                    const by = ((y % 12) + 12) % 12;
                    if (bx < 2 || by < 2) tileIds[idx] = TILE_CODE.ALLEY_DIRT;
                    else if (bx === 7 && by === 6 && ((h % 29) === 0)) tileIds[idx] = TILE_CODE.WELL_FOUNTAIN;
                    else tileIds[idx] = ((h % 100) < 72) ? TILE_CODE.ROWHOUSE_SOLID : TILE_CODE.ALLEY_DIRT;
                }
                continue;
            }
            if (r <= 263) {
                zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE;
                if (r <= 253) tileIds[idx] = TILE_CODE.CURTAIN_WALL;
                else if (r < 256) tileIds[idx] = TILE_CODE.TURF_DARK;
                else tileIds[idx] = (phaseNumber === 1) ? TILE_CODE.CANAL_WATER : TILE_CODE.COBBLE_AVENUE;
                continue;
            }
            if (phaseNumber === 1) {
                if (r <= 420) {
                    zoneIds[idx] = ZONE_CODE.FARMLAND_PASTURE;
                    const isFarmPatch = (((Math.floor(x / 24) + Math.floor(y / 24)) & 1) === 0);
                    tileIds[idx] = isFarmPatch ? TILE_CODE.FARMLAND_FURROW : TILE_CODE.TURF_DARK;
                } else {
                    zoneIds[idx] = ZONE_CODE.OUTER_WILDERNESS;
                    tileIds[idx] = ((h % 100) < 84) ? TILE_CODE.FOREST_PINE : TILE_CODE.TURF_DARK;
                }
                continue;
            }
            if (r <= 459) {
                const thetaDeg = Math.atan2(dy, dx) * (180 / Math.PI);
                const normTheta360 = thetaDeg < 0 ? thetaDeg + 360 : thetaDeg;
                const isCanalExt = (normTheta360 >= 115 && normTheta360 <= 225);
                if (isCanalExt && Math.abs(r - 314) <= 3.0) {
                    zoneIds[idx] = ZONE_CODE.CANAL_FOUNDRY_7CHAIN;
                    const isBridge = (absDy <= 2) || (Math.abs(absDx - absDy) <= 2);
                    tileIds[idx] = isBridge ? TILE_CODE.STONE_BRIDGE : TILE_CODE.CANAL_WATER;
                    continue;
                }
                const isRingAve = ring2Avenues.some(ra => Math.abs(r - ra) <= 1.2);
                const isRadialAve = (absDx <= 2) || (absDy <= 2) || (Math.abs(absDx - absDy) <= 2);
                const isSlum = (r >= 415);
                zoneIds[idx] = isCanalExt ? ZONE_CODE.CANAL_FOUNDRY_7CHAIN : (isSlum ? ZONE_CODE.RING2_SLUMS : ZONE_CODE.RING2_COMMONS);

                if (isRingAve || isRadialAve) {
                    tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                } else {
                    const bx = ((x % 15) + 15) % 15;
                    const by = ((y % 12) + 12) % 12;
                    if (bx < 2 || by < 2) tileIds[idx] = TILE_CODE.ALLEY_DIRT;
                    else if (bx === 7 && by === 6 && ((h % 31) === 0)) tileIds[idx] = TILE_CODE.WELL_FOUNTAIN;
                    else tileIds[idx] = ((h % 100) < 72) ? TILE_CODE.ROWHOUSE_SOLID : TILE_CODE.ALLEY_DIRT;
                }
                continue;
            }
            if (r <= 482) {
                zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE;
                if (r <= 470) tileIds[idx] = TILE_CODE.CURTAIN_WALL;
                else if (r < 473) tileIds[idx] = TILE_CODE.TURF_DARK;
                else tileIds[idx] = (phaseNumber === 2) ? TILE_CODE.CANAL_WATER : TILE_CODE.COBBLE_AVENUE;
                continue;
            }
            if (phaseNumber === 2) {
                if (r <= 640) {
                    zoneIds[idx] = ZONE_CODE.FARMLAND_PASTURE;
                    const isFarmPatch = (((Math.floor(x / 26) + Math.floor(y / 26)) & 1) === 0);
                    tileIds[idx] = isFarmPatch ? TILE_CODE.FARMLAND_FURROW : TILE_CODE.TURF_DARK;
                } else {
                    zoneIds[idx] = ZONE_CODE.OUTER_WILDERNESS;
                    tileIds[idx] = ((h % 100) < 85) ? TILE_CODE.FOREST_PINE : TILE_CODE.TURF_DARK;
                }
                continue;
            }
            if (r <= 759) {
                const thetaDeg = Math.atan2(dy, dx) * (180 / Math.PI);
                const normTheta360 = thetaDeg < 0 ? thetaDeg + 360 : thetaDeg;
                const isCanalMetro = (normTheta360 >= 110 && normTheta360 <= 240);
                if (isCanalMetro && Math.abs(r - 540) <= 3.5) {
                    zoneIds[idx] = ZONE_CODE.CANAL_FOUNDRY_7CHAIN;
                    const isBridge = (absDy <= 2) || (Math.abs(absDx - absDy) <= 2);
                    tileIds[idx] = isBridge ? TILE_CODE.STONE_BRIDGE : TILE_CODE.CANAL_WATER;
                    continue;
                }
                const isRingAve = ring3Avenues.some(ra => Math.abs(r - ra) <= 1.2);
                const isRadialAve = (absDx <= 2) || (absDy <= 2) || (Math.abs(absDx - absDy) <= 2);
                const isSlum = (r >= 700);
                zoneIds[idx] = isCanalMetro ? ZONE_CODE.CANAL_FOUNDRY_7CHAIN : (isSlum ? ZONE_CODE.RING3_SLUMS : ZONE_CODE.RING3_COMMONS);

                if (isRingAve || isRadialAve) {
                    tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                } else {
                    const bx = ((x % 15) + 15) % 15;
                    const by = ((y % 13) + 13) % 13;
                    if (bx < 2 || by < 2) tileIds[idx] = TILE_CODE.ALLEY_DIRT;
                    else if (bx === 7 && by === 6 && ((h % 31) === 0)) tileIds[idx] = TILE_CODE.WELL_FOUNTAIN;
                    else tileIds[idx] = ((h % 100) < 74) ? TILE_CODE.ROWHOUSE_SOLID : TILE_CODE.ALLEY_DIRT;
                }
                continue;
            }
            if (r <= 785) {
                zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE;
                if (r <= 772) tileIds[idx] = TILE_CODE.CURTAIN_WALL;
                else if (r < 775) tileIds[idx] = TILE_CODE.TURF_DARK;
                else tileIds[idx] = TILE_CODE.CANAL_WATER;
                continue;
            }
            if (r <= 940) {
                zoneIds[idx] = ZONE_CODE.FARMLAND_PASTURE;
                const isFarmPatch = (((Math.floor(x / 28) + Math.floor(y / 28)) & 1) === 0);
                tileIds[idx] = isFarmPatch ? TILE_CODE.FARMLAND_FURROW : TILE_CODE.TURF_DARK;
            } else {
                zoneIds[idx] = ZONE_CODE.OUTER_WILDERNESS;
                tileIds[idx] = ((h % 100) < 86) ? TILE_CODE.FOREST_PINE : TILE_CODE.TURF_DARK;
            }
        }
    }

    // Pass 2: Concentric Curtain Walls, Ramparts, 7x7 Bastion Towers & Barbican Gatehouses
    stampConcentricCurtainWall(instance, 96, 102, [-90, 0, 90, 180], 45);
    stampConcentricCurtainWall(instance, 245, 253, [45, 135, -135, -45], 45);
    if (phaseNumber >= 2) {
        stampConcentricCurtainWall(instance, 460, 470, [0, 45, 90, 135, 180, -135, -90, -45], 22.5);
    }
    if (phaseNumber >= 3) {
        stampConcentricCurtainWall(instance, 760, 772, [0, 30, 60, 90, 120, 150, 180, -150, -120, -90, -60, -30], 15);
    }

    // Pass 3: Inner Citadel Landmarks, 7-Chain Canal Foundries, Phase 2/3 Landmarks & 1-in-5 Walk-In Tenements
    stampInnerCitadelCore(instance, phaseNumber);
    stampCanalAndProductionChains(instance, phaseNumber);
    stampPhase2And3Landmarks(instance, phaseNumber);
    stampWalkInTenementsAndWells(instance, phaseNumber);

    // Pass 4: Guarantee 1 (Gate-to-Keep Unobstructed Walkable Path from every outermost Barbican Gate to the Monolith Plaza)
    const outerGateR = stage.outerWallRadius;
    const outerBridgeR = stage.outerMoatRadius + 5;
    // Inner Citadel Perimeter Ring Road (r in [87, 90]) connecting all cardinal & diagonal gates safely around landmark buildings
    for (let y = cy - 92; y <= cy + 92; y++) {
        const dy = y - cy;
        for (let x = cx - 92; x <= cx + 92; x++) {
            const dx = x - cx;
            const r = Math.hypot(dx, dy);
            if (r >= 87.0 && r <= 90.0) {
                const idx = y * size + x;
                const cur = tileIds[idx];
                if (cur !== TILE_CODE.MONOLITH_2X2 && cur !== TILE_CODE.BLUEPRINT_DOOR && cur !== TILE_CODE.BLUEPRINT_FLOOR) {
                    tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                    buildingIds[idx] = 0;
                }
            }
        }
    }
    stage.gateAnglesDeg.forEach(deg => {
        const rad = deg * (Math.PI / 180);
        const gxOut = Math.round(cx + Math.cos(rad) * outerBridgeR);
        const gyOut = Math.round(cy + Math.sin(rad) * outerBridgeR);
        const gxIn = Math.round(cx + Math.cos(rad) * 88);
        const gyIn = Math.round(cy + Math.sin(rad) * 88);
        carveWalkableCorridor(instance, gxOut, gyOut, gxIn, gyIn, 1);
    });
    // Connect South/West/North/East inner ring r=88 straight to center plaza (cx, cy) and Anchor-Stone Monolith plaza (cx+31, cy-12)
    carveWalkableCorridor(instance, cx, cy + 89, cx, cy - 89, 1);
    carveWalkableCorridor(instance, cx - 89, cy, cx + 48, cy, 1);
    carveWalkableCorridor(instance, cx, cy, cx + 31, cy - 12, 1);
    carveWalkableCorridor(instance, cx + 31, cy - 22, cx + 31, cy + 2, 1);

    const swRad = 135 * (Math.PI / 180);
    const entryR = outerGateR - 12;
    instance.waypoints = {
        INNER_CITADEL_MONOLITH: {
            id: 'INNER_CITADEL_MONOLITH',
            label: '🏛️ Inner Citadel & 2×2 Monolith',
            gx: cx + 31,
            gy: cy - 12
        },
        GRAND_MARKET_WEAVE: {
            id: 'GRAND_MARKET_WEAVE',
            label: '⚖️ Grand Market, Weave & Guild',
            gx: cx + 4,
            gy: cy + 38
        },
        CANAL_FOUNDRY_7CHAIN: {
            id: 'CANAL_FOUNDRY_7CHAIN',
            label: '⚙️ 7-Chain Canal Foundry Ward',
            gx: Math.round(cx + Math.cos(156 * Math.PI / 180) * 148),
            gy: Math.round(cy + Math.sin(156 * Math.PI / 180) * 148)
        },
        NOBLE_QUARTER: {
            id: 'NOBLE_QUARTER',
            label: '👑 Walled Noble Manor Quarter',
            gx: cx + 64,
            gy: cy + 31
        },
        OUTER_COMMONS_SLUMS: {
            id: 'OUTER_COMMONS_SLUMS',
            label: '🏘️ Outer Commons & Slum Ring',
            gx: cx,
            gy: cy + (phaseNumber === 1 ? 225 : (phaseNumber === 2 ? 435 : 715))
        },
        OUTER_BARBICAN_GATE: {
            id: 'OUTER_BARBICAN_GATE',
            label: '⛩️ Outermost Barbican Gate',
            gx: Math.round(cx + Math.cos(swRad) * entryR),
            gy: Math.round(cy + Math.sin(swRad) * entryR)
        }
    };

    return instance;
}

export function sliceCapitalViewport20x20(instance, rawCamX = 0, rawCamY = 0, viewW = 20, viewH = 20) {
    if (!instance || !instance.tileIds) return null;
    const { size, cx, cy, tileIds, zoneIds, buildingIds, buildingCatalog } = instance;
    const camX = Math.max(0, Math.min(size - viewW, Math.round(Number(rawCamX) || 0)));
    const camY = Math.max(0, Math.min(size - viewH, Math.round(Number(rawCamY) || 0)));

    const codeAt = (wx, wy) => {
        if (wx < 0 || wx >= size || wy < 0 || wy >= size) return TILE_CODE.FOREST_PINE;
        return tileIds[wy * size + wx];
    };

    const sameAutotileGroup = (codeA, codeB) => {
        if (codeA === codeB) return true;
        const isWallA = (codeA === TILE_CODE.CURTAIN_WALL || codeA === TILE_CODE.RAMPART_WALK || codeA === TILE_CODE.BASTION_TOWER || codeA === TILE_CODE.BLUEPRINT_WALL || codeA === TILE_CODE.BLUEPRINT_DOOR || codeA === TILE_CODE.BARBICAN_GATE);
        const isWallB = (codeB === TILE_CODE.CURTAIN_WALL || codeB === TILE_CODE.RAMPART_WALK || codeB === TILE_CODE.BASTION_TOWER || codeB === TILE_CODE.BLUEPRINT_WALL || codeB === TILE_CODE.BLUEPRINT_DOOR || codeB === TILE_CODE.BARBICAN_GATE);
        if (isWallA && isWallB) return true;
        const isRoadA = (codeA === TILE_CODE.COBBLE_AVENUE || codeA === TILE_CODE.ALLEY_DIRT || codeA === TILE_CODE.STONE_BRIDGE || codeA === TILE_CODE.BARBICAN_GATE || codeA === TILE_CODE.BLUEPRINT_DOOR);
        const isRoadB = (codeB === TILE_CODE.COBBLE_AVENUE || codeB === TILE_CODE.ALLEY_DIRT || codeB === TILE_CODE.STONE_BRIDGE || codeB === TILE_CODE.BARBICAN_GATE || codeB === TILE_CODE.BLUEPRINT_DOOR);
        if (isRoadA && isRoadB) return true;
        const isWaterA = (codeA === TILE_CODE.CANAL_WATER || codeA === TILE_CODE.STONE_BRIDGE);
        const isWaterB = (codeB === TILE_CODE.CANAL_WATER || codeB === TILE_CODE.STONE_BRIDGE);
        if (isWaterA && isWaterB) return true;
        return false;
    };

    const monoBaseX = cx + 31;
    const monoBaseY = cy - 16;

    const grid = [];
    for (let gy = 0; gy < viewH; gy++) {
        const wy = camY + gy;
        const row = [];
        for (let gx = 0; gx < viewW; gx++) {
            const wx = camX + gx;
            const idx = wy * size + wx;
            const tCode = tileIds[idx];
            const zCode = zoneIds[idx];
            const bId = buildingIds[idx];
            const meta = CAPITAL_TILE_META[tCode] || CAPITAL_TILE_META[TILE_CODE.TURF_DARK];
            const bInfo = bId ? buildingCatalog.get(bId) : null;

            let mask = 0;
            if (sameAutotileGroup(tCode, codeAt(wx, wy - 1))) mask |= 1;
            if (sameAutotileGroup(tCode, codeAt(wx + 1, wy))) mask |= 2;
            if (sameAutotileGroup(tCode, codeAt(wx, wy + 1))) mask |= 4;
            if (sameAutotileGroup(tCode, codeAt(wx - 1, wy))) mask |= 8;

            const cell = {
                gx,
                gy,
                capitalX: wx,
                capitalY: wy,
                capitalTileCode: tCode,
                capitalZoneCode: zCode,
                buildingId: bId,
                tileType: meta.tileType,
                groundColor: meta.groundColor,
                assetTile: meta.assetTile,
                assetId: meta.id,
                structureCode: meta.structureCode || null,
                interiorLootCode: meta.interiorLootCode || null,
                neighborMask4Bit: mask,
                isVillageBlueprint: Boolean(meta.isVillageBlueprint),
                isRoadTile: Boolean(meta.isRoadTile),
                isCareersBoard: Boolean(meta.isCareersBoard),
                coverBonus: meta.coverBonus || 0,
                sightBlock: meta.sightBlock || 0,
                solid: Boolean(meta.solid),
                destructible: Boolean(meta.destructible),
                interactive: Boolean(meta.interactive),
                label: bInfo ? `${bInfo.title} — ${meta.label}` : `The Capital (${wx},${wy}) — ${meta.label}`,
                color: meta.color,
                accent: meta.accent
            };

            if (tCode === TILE_CODE.MONOLITH_2X2 || tCode === TILE_CODE.MONOLITH_SHATTERED) {
                cell.monolithQuadrant = {
                    ox: Math.max(0, Math.min(1, wx - monoBaseX)),
                    oy: Math.max(0, Math.min(1, wy - monoBaseY))
                };
            }
            if (instance.isDestroyed) {
                cell.isCapitalRuined = true;
            }
            row.push(cell);
        }
        grid.push(row);
    }

    return {
        camX,
        camY,
        viewW,
        viewH,
        size,
        cx,
        cy,
        stageId: instance.stageId,
        phaseNumber: instance.phaseNumber,
        isDestroyed: Boolean(instance.isDestroyed),
        monolithStatus: instance.monolithStatus || 'INTACT_BEDROCK_TETHER',
        grid
    };
}

export function verifyCapitalConnectivityGuarantees(instance) {
    if (!instance || !instance.tileIds) return { valid: false, reason: 'Missing CapitalMapInstance' };
    const { size, tileIds, buildingCatalog, waypoints } = instance;

    for (const [, b] of buildingCatalog.entries()) {
        const doorIdx = b.doorY * size + b.doorX;
        if (tileIds[doorIdx] !== TILE_CODE.BLUEPRINT_DOOR) {
            return { valid: false, reason: `Building ${b.title} missing BLUEPRINT_DOOR at (${b.doorX}, ${b.doorY})` };
        }
        const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
        const touchesStreet = dirs.some(([ox, oy]) => {
            const nx = b.doorX + ox;
            const ny = b.doorY + oy;
            if (nx < 0 || nx >= size || ny < 0 || ny >= size) return false;
            const nt = tileIds[ny * size + nx];
            return nt === TILE_CODE.COBBLE_AVENUE
                || nt === TILE_CODE.ALLEY_DIRT
                || nt === TILE_CODE.PLAZA_FLAGSTONE
                || nt === TILE_CODE.BLUEPRINT_FLOOR
                || nt === TILE_CODE.RUBBLE_BREACH
                || nt === TILE_CODE.ASH_GROUND
                || nt === TILE_CODE.SLUDGE_CORRUPTION
                || nt === TILE_CODE.SKELETAL_REMAINS;
        });
        if (!touchesStreet) {
            return { valid: false, reason: `Building ${b.title} door at (${b.doorX}, ${b.doorY}) does not touch walkable street/plaza` };
        }
    }

    const start = waypoints.OUTER_BARBICAN_GATE;
    const goal = waypoints.INNER_CITADEL_MONOLITH;
    const visited = new Uint8Array(size * size);
    const queue = [start.gy * size + start.gx];
    visited[start.gy * size + start.gx] = 1;
    const goalIdx = goal.gy * size + goal.gx;
    let foundPath = false;

    let head = 0;
    while (head < queue.length) {
        const curr = queue[head++];
        if (curr === goalIdx) {
            foundPath = true;
            break;
        }
        const cy0 = Math.floor(curr / size);
        const cx0 = curr - cy0 * size;
        const nbs = [
            [cx0, cy0 - 1],
            [cx0 + 1, cy0],
            [cx0, cy0 + 1],
            [cx0 - 1, cy0]
        ];
        for (let i = 0; i < 4; i++) {
            const nx = nbs[i][0];
            const ny = nbs[i][1];
            if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
            const nIdx = ny * size + nx;
            if (visited[nIdx]) continue;
            const meta = CAPITAL_TILE_META[tileIds[nIdx]];
            if (meta && !meta.solid) {
                visited[nIdx] = 1;
                queue.push(nIdx);
            }
        }
    }

    return {
        valid: foundPath,
        gateToMonolithReachable: foundPath,
        buildingsVerifiedCount: buildingCatalog.size,
        zeroOcpVerified: !Object.values(CAPITAL_TILE_META).some(m => m.structureCode === 'ocp_containment_post')
    };
}

export function applyCapitalDestructionPass(instance, destructionSeed = 666) {
    if (!instance || !instance.tileIds) return null;
    if (instance.isDestroyed) return instance;

    const { size, cx, cy, phaseNumber, tileIds, buildingCatalog } = instance;
    const dSeed = (Number(destructionSeed) || 666) >>> 0;

    let wallBreachesCount = 0;
    let charredHusksCount = 0;
    let ruinedMachineryCount = 0;
    let skeletalRemainsCount = 0;
    let sporeClustersCount = 0;
    let tendrilRootsCount = 0;
    let sludgeVeinsCount = 0;

    const wallRings = [
        { rIn: 96, rOut: 102 },
        { rIn: 245, rOut: 253 }
    ];
    if (phaseNumber >= 2) wallRings.push({ rIn: 460, rOut: 470 });
    if (phaseNumber >= 3) wallRings.push({ rIn: 760, rOut: 772 });

    const breachCenters = [];
    wallRings.forEach((ring, rIdx) => {
        const rMid = (ring.rIn + ring.rOut) * 0.5;
        let arcCursor = (hash2D(rIdx + 1, dSeed, 701) % 12);
        const circumference = 2 * Math.PI * rMid;
        while (arcCursor < circumference) {
            const h = hash2D(Math.round(arcCursor), rIdx + 11, dSeed);
            const theta = (arcCursor / rMid) - Math.PI;
            const widthTiles = 6 + (h % 5);
            breachCenters.push({ rMid, rIn: ring.rIn - 1, rOut: ring.rOut + 1, thetaDeg: theta * (180 / Math.PI), widthTiles, h });
            arcCursor += 34 + (h % 13);
        }
    });

    const isInsideWallBreach = (r, thetaDeg) => {
        for (let i = 0; i < breachCenters.length; i++) {
            const bc = breachCenters[i];
            if (r < bc.rIn || r > bc.rOut) continue;
            const halfArcDeg = ((bc.widthTiles * 0.5) / Math.max(40, bc.rMid)) * (180 / Math.PI);
            if (angleDiffDeg(thetaDeg, bc.thetaDeg) <= halfArcDeg) return bc;
        }
        return null;
    };

    for (let y = 0; y < size; y++) {
        const dy = y - cy;
        const rowOff = y * size;
        for (let x = 0; x < size; x++) {
            const dx = x - cx;
            const idx = rowOff + x;
            const cur = tileIds[idx];
            const h = hash2D(x, y, dSeed);
            const pct = h % 100;

            if (cur === TILE_CODE.MONOLITH_2X2) {
                tileIds[idx] = TILE_CODE.MONOLITH_SHATTERED;
                continue;
            }
            if (cur === TILE_CODE.FUEL_VAT || cur === TILE_CODE.SMELTER_FURNACE || cur === TILE_CODE.MILL_WHEEL) {
                tileIds[idx] = TILE_CODE.RUINED_MACHINERY;
                ruinedMachineryCount++;
                const nbs = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
                for (let n = 0; n < nbs.length; n++) {
                    const nx = nbs[n][0];
                    const ny = nbs[n][1];
                    if (nx > 1 && nx < size - 1 && ny > 1 && ny < size - 1) {
                        const nIdx = ny * size + nx;
                        const nt = tileIds[nIdx];
                        if (nt === TILE_CODE.BLUEPRINT_FLOOR || nt === TILE_CODE.PLAZA_FLAGSTONE || nt === TILE_CODE.COBBLE_AVENUE) {
                            tileIds[nIdx] = TILE_CODE.SLUDGE_CORRUPTION;
                            sludgeVeinsCount++;
                        }
                    }
                }
                continue;
            }
            if (cur === TILE_CODE.CURTAIN_WALL || cur === TILE_CODE.RAMPART_WALK) {
                const r = Math.hypot(dx, dy);
                const thetaDeg = Math.atan2(dy, dx) * (180 / Math.PI);
                if (isInsideWallBreach(r, thetaDeg)) {
                    tileIds[idx] = (pct < 32) ? TILE_CODE.ASH_GROUND : TILE_CODE.RUBBLE_BREACH;
                    wallBreachesCount++;
                }
                continue;
            }
            if (cur === TILE_CODE.BASTION_TOWER || cur === TILE_CODE.BARBICAN_GATE) {
                const clusterHash = hash2D(Math.floor(x / 4), Math.floor(y / 4), dSeed + 33) % 100;
                if (clusterHash < 60) {
                    if (cur === TILE_CODE.BARBICAN_GATE) {
                        tileIds[idx] = (pct < 25) ? TILE_CODE.ASH_GROUND : TILE_CODE.RUBBLE_BREACH;
                    } else {
                        tileIds[idx] = (pct < 55) ? TILE_CODE.RUBBLE_BREACH : TILE_CODE.CHARRED_HUSK;
                    }
                }
                continue;
            }
            if (cur === TILE_CODE.ROWHOUSE_SOLID) {
                if (pct < 72) {
                    tileIds[idx] = TILE_CODE.CHARRED_HUSK;
                    charredHusksCount++;
                } else if (pct < 92) {
                    tileIds[idx] = (h & 1) ? TILE_CODE.ASH_GROUND : TILE_CODE.RUBBLE_BREACH;
                }
                continue;
            }
            if (cur === TILE_CODE.FUEL_CRATE || cur === TILE_CODE.MARKET_STALL) {
                if (pct < 65) tileIds[idx] = (pct < 28) ? TILE_CODE.SLUDGE_CORRUPTION : TILE_CODE.CHARRED_HUSK;
                continue;
            }
            if (cur === TILE_CODE.PLAZA_FLAGSTONE || cur === TILE_CODE.ALLEY_DIRT || cur === TILE_CODE.COBBLE_AVENUE || cur === TILE_CODE.BLUEPRINT_FLOOR) {
                const nearMonolith = Math.hypot(x - (cx + 31), y - (cy - 16)) <= 16;
                if (nearMonolith && cur === TILE_CODE.PLAZA_FLAGSTONE) {
                    if (pct < 12) { tileIds[idx] = TILE_CODE.SPORE_CLUSTER; sporeClustersCount++; }
                    else if (pct < 22) { tileIds[idx] = TILE_CODE.TENDRIL_ROOT; tendrilRootsCount++; }
                    else if (pct < 38) { tileIds[idx] = TILE_CODE.SLUDGE_CORRUPTION; sludgeVeinsCount++; }
                    else if (pct < 48) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                } else if (cur === TILE_CODE.PLAZA_FLAGSTONE || cur === TILE_CODE.BLUEPRINT_FLOOR) {
                    if (pct < 9) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                    else if (pct < 16) tileIds[idx] = TILE_CODE.ASH_GROUND;
                    else if (pct < 20) { tileIds[idx] = TILE_CODE.SLUDGE_CORRUPTION; sludgeVeinsCount++; }
                    else if (pct === 97 && cur === TILE_CODE.PLAZA_FLAGSTONE) { tileIds[idx] = TILE_CODE.SPORE_CLUSTER; sporeClustersCount++; }
                    else if (pct === 98 && cur === TILE_CODE.PLAZA_FLAGSTONE) { tileIds[idx] = TILE_CODE.TENDRIL_ROOT; tendrilRootsCount++; }
                } else if (cur === TILE_CODE.ALLEY_DIRT) {
                    if (pct < 28) tileIds[idx] = TILE_CODE.ASH_GROUND;
                    else if (pct < 36) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                    else if (pct === 96) { tileIds[idx] = TILE_CODE.SPORE_CLUSTER; sporeClustersCount++; }
                } else if (cur === TILE_CODE.COBBLE_AVENUE) {
                    if (pct < 18) tileIds[idx] = TILE_CODE.ASH_GROUND;
                    else if (pct >= 18 && pct < 24) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                }
            }
        }
    }

    for (const [, b] of buildingCatalog.entries()) {
        const bh = hash2D(b.x0, b.y0, dSeed + 99);
        const breachSpan = 2 + (bh % 3); // 2 to 4 tiles wide
        const breachSide = bh % 4;
        const midX = Math.floor((b.x0 + b.x1) * 0.5);
        const midY = Math.floor((b.y0 + b.y1) * 0.5);

        if (breachSide === 0 || breachSide === 2) {
            const wy = breachSide === 0 ? b.y0 : b.y1;
            for (let ox = -1; ox < breachSpan - 1; ox++) {
                const wx = Math.max(b.x0 + 1, Math.min(b.x1 - 1, midX + ox));
                const idx = wy * size + wx;
                if (tileIds[idx] === TILE_CODE.BLUEPRINT_WALL) {
                    tileIds[idx] = TILE_CODE.RUBBLE_BREACH;
                    wallBreachesCount++;
                }
            }
        } else {
            const wx = breachSide === 3 ? b.x0 : b.x1;
            for (let oy = -1; oy < breachSpan - 1; oy++) {
                const wy = Math.max(b.y0 + 1, Math.min(b.y1 - 1, midY + oy));
                const idx = wy * size + wx;
                if (tileIds[idx] === TILE_CODE.BLUEPRINT_WALL) {
                    tileIds[idx] = TILE_CODE.RUBBLE_BREACH;
                    wallBreachesCount++;
                }
            }
        }

        const intIdx = Math.min(b.y1 - 1, b.y0 + 2) * size + Math.min(b.x1 - 1, b.x0 + 2);
        if (tileIds[intIdx] === TILE_CODE.BLUEPRINT_FLOOR) {
            tileIds[intIdx] = TILE_CODE.SKELETAL_REMAINS;
            skeletalRemainsCount++;
        }
    }

    instance.isDestroyed = true;
    instance.monolithStatus = 'SHATTERED_BARRIER_FAILURE';
    instance.destructionSeed = dSeed;
    instance.destructionStats = {
        wallBreachesCount,
        charredHusksCount,
        ruinedMachineryCount,
        skeletalRemainsCount,
        sporeClustersCount,
        tendrilRootsCount,
        sludgeVeinsCount,
        salvageCachesRemaining: Math.max(4, Math.round(ruinedMachineryCount * 0.35))
    };

    return instance;
}

export function buildCapitalHostilePacks(instance, camX = 0, camY = 0) {
    if (!instance || !instance.isDestroyed) return [];
    const phase = instance.phaseNumber || 1;
    const cx = instance.cx;
    const cy = instance.cy;

    const worldPacks = [
        {
            id: 'cap_hostile_vampire_keep',
            name: 'Ash-Crowned Wendigo Vampire (Sovereign Keep Stalker)',
            faction: 'Pale Sovereign Harvest',
            role: 'WENDIGO_VAMPIRE',
            modelId: 'wendigo_vampire',
            isAdvancedUnit: true,
            capX: cx + 31,
            capY: cy - 30,
            hp: 150 + phase * 35,
            maxHp: 150 + phase * 35,
            poise: 85,
            maxPoise: 100,
            power: 58 + phase * 12,
            bonusDesc: 'High-tier Crimson Harvester stalking the breached Sovereign Keep'
        },
        {
            id: 'cap_hostile_berzerker_monolith',
            name: 'Chain-Breaker Wendigo Berzerker',
            faction: 'Pale Sovereign Harvest',
            role: 'WENDIGO_BERZERKER',
            modelId: 'wendigo_berzerker',
            isAdvancedUnit: false,
            capX: cx + 28,
            capY: cy - 14,
            hp: 115 + phase * 20,
            maxHp: 115 + phase * 20,
            poise: 75,
            maxPoise: 100,
            power: 44 + phase * 8,
            bonusDesc: 'Heavy shock predator guarding the Shattered Anchor-Stone Monolith'
        },
        {
            id: 'cap_hostile_feral_cathedral',
            name: 'Lesser Feral Wendigo Pack (Cathedral Ruins)',
            faction: 'Pale Sovereign Harvest',
            role: 'LESSER_FERAL_WENDIGO',
            modelId: 'wendigo_berzerker',
            isAdvancedUnit: false,
            capX: cx - 35,
            capY: cy + 2,
            hp: 80 + phase * 15,
            maxHp: 80 + phase * 15,
            poise: 55,
            maxPoise: 100,
            power: 32 + phase * 6,
            bonusDesc: 'Ravenous feral pack scavenging Iron Chantry Cathedral remains'
        },
        {
            id: 'cap_hostile_salvage_cache',
            name: 'Ruptured Royal Fuel & Armory Salvage Cache',
            faction: 'House Aethel Ruins',
            role: 'SUPPLY_CACHE',
            isSupplyCache: true,
            isAdvancedUnit: false,
            capX: cx + 60,
            capY: cy - 8,
            hp: 100,
            maxHp: 100,
            poise: 100,
            maxPoise: 100,
            power: 10,
            lootFuel: 18 + phase * 8,
            lootRes: 24 + phase * 10,
            raided: false,
            bonusDesc: 'Salvageable Royal Barrier Fuel & Armory Cache amid Ruined Machinery'
        }
    ];

    return worldPacks.map(p => ({
        ...p,
        gx: Math.max(1, Math.min(18, p.capX - camX)),
        gy: Math.max(1, Math.min(18, p.capY - camY)),
        alertLevel: 45,
        intelGathered: false,
        subdued: false,
        kidnapped: false,
        alive: true
    }));
}














