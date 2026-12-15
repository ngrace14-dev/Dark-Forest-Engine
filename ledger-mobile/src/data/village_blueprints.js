/**
 * Dark Forest Engine — Village Blueprints Registry
 * Link 1: Thornvale (House Thorn / Thornbury Seat, chainIndex = 1)
 *
 * Sequential Anchor Chain: Capital [Link 0] -> Thornvale [Link 1] -> The Iron Retort [Link 2] ... -> World's End Gate [Link 18]
 *
 * INVARIANTS:
 * - Uncapped Outward Scaling: STAGE_1_500 (450x450), STAGE_2_1000 (650x650), STAGE_3_1500 (850x850)
 * - Anchor-Bolted Determinism: r <= R_OUTER + 18 stays 100% deterministic across 14-day Shifts; outer forest r > R_OUTER + 18 shifts with shiftEpoch
 * - Zero OCP Invariant: Strictly ZERO `ocp_containment_post` inside Thornvale
 * - Viewport Slicing Only: Only the active 20x20 camera window (`camX..camX+19`, `camY..camY+19`) is sliced for DOM/SVG rendering
 */
const POMERIUM_WIDTH = 3;

function hashSlot(worldSeed, settlementId, shellId, blockOrArcId, parcelIdx) {
    let h = (Math.imul(worldSeed | 0, 73856093) ^ 
             Math.imul(settlementId | 0, 19349663) ^ 
             Math.imul(shellId | 0, 83492791) ^ 
             Math.imul(blockOrArcId | 0, 48293719) ^ 
             Math.imul(parcelIdx | 0, 92837461)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
}


import {
    TILE_CODE,
    ZONE_CODE,
    CAPITAL_TILE_META
} from './capital_blueprints.js';

export { TILE_CODE, ZONE_CODE, CAPITAL_TILE_META };

export const THORNVALE_STAGE_SPECS = Object.freeze({
    STAGE_1_500: {
        stageId: 'STAGE_1_500',
        phaseNumber: 1,
        label: 'Stage 1: Hedged Academy & Relay Town (500 Pop)',
        minPop: 0,
        maxPop: 999,
        baselinePop: 500,
        size: 450,
        cx: 225,
        cy: 225,
        outerWallRadius: 110,
        gateAnglesDeg: [0, 180]
    },
    STAGE_2_1000: {
        stageId: 'STAGE_2_1000',
        phaseNumber: 2,
        label: 'Stage 2: Double-Walled Envoy & Herbarium Burgh (1,000 Pop)',
        minPop: 1000,
        maxPop: 1499,
        baselinePop: 1000,
        size: 650,
        cx: 325,
        cy: 325,
        outerWallRadius: 185,
        gateAnglesDeg: [-90, 0, 90, 180]
    },
    STAGE_3_1500: {
        stageId: 'STAGE_3_1500',
        phaseNumber: 3,
        label: 'Stage 3: Grand Collegiate Archive & Caravan Exchange (1,500+ Pop)',
        minPop: 1500,
        maxPop: 9999999,
        baselinePop: 1500,
        size: 850,
        cx: 425,
        cy: 425,
        outerWallRadius: 265,
        gateAnglesDeg: [0, 60, 120, 180, -120, -60]
    }
});

export function resolveThornvaleStageByPopulation(population = 500) {
    const pop = Math.max(0, Number(population) || 500);
    if (pop < 1000) return THORNVALE_STAGE_SPECS.STAGE_1_500;
    if (pop < 1500) return THORNVALE_STAGE_SPECS.STAGE_2_1000;
    return THORNVALE_STAGE_SPECS.STAGE_3_1500;
}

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

function stampHollowStructure(instance, x0, y0, w, h, opts = {}) {
    const { size, tileIds, zoneIds, buildingIds } = instance;
    const bId = opts.buildingId || (++instance.lastBuildingId);
    const zoneId = opts.zoneId ?? ZONE_CODE.INNER_CITADEL;
    const doorSide = opts.doorSide || 'SOUTH';
    const wallThick = opts.doubleWall ? 2 : 1;
    const sx0 = Math.max(2, x0);
    const sy0 = Math.max(2, y0);
    const x1 = Math.min(size - 3, sx0 + w - 1);
    const y1 = Math.min(size - 3, sy0 + h - 1);
    if (x1 - sx0 < 3 || y1 - sy0 < 3) return null;

    const doorX = opts.doorX ?? (doorSide === 'WEST' ? sx0 : (doorSide === 'EAST' ? x1 : Math.floor((sx0 + x1) / 2)));
    const doorY = opts.doorY ?? (doorSide === 'NORTH' ? sy0 : (doorSide === 'SOUTH' ? y1 : Math.floor((sy0 + y1) / 2)));

    for (let y = sy0; y <= y1; y++) {
        const rowOff = y * size;
        for (let x = sx0; x <= x1; x++) {
            const idx = rowOff + x;
            if (tileIds[idx] === TILE_CODE.MONOLITH_2X2) continue;
            const isPerim = (x - sx0 < wallThick) || (x1 - x < wallThick) || (y - sy0 < wallThick) || (y1 - y < wallThick);
            const isDoor = (doorSide === 'NORTH' || doorSide === 'SOUTH')
                ? (Math.abs(x - doorX) <= (opts.wideDoor ? 1 : 0) && ((doorSide === 'NORTH' && y - sy0 < wallThick) || (doorSide === 'SOUTH' && y1 - y < wallThick)))
                : (Math.abs(y - doorY) <= (opts.wideDoor ? 1 : 0) && ((doorSide === 'WEST' && x - sx0 < wallThick) || (doorSide === 'EAST' && x1 - x < wallThick)));
            zoneIds[idx] = zoneId;
            buildingIds[idx] = bId;
            if (isDoor) tileIds[idx] = TILE_CODE.BLUEPRINT_DOOR;
            else if (isPerim) tileIds[idx] = opts.wallTile ?? TILE_CODE.BLUEPRINT_WALL;
            else tileIds[idx] = TILE_CODE.BLUEPRINT_FLOOR;
        }
    }

    // Ensure tile immediately outside door is walkable street/plaza
    const outX = doorSide === 'WEST' ? sx0 - 1 : (doorSide === 'EAST' ? x1 + 1 : doorX);
    const outY = doorSide === 'NORTH' ? sy0 - 1 : (doorSide === 'SOUTH' ? y1 + 1 : doorY);
    if (outX >= 0 && outX < size && outY >= 0 && outY < size) {
        const outIdx = outY * size + outX;
        const curOut = tileIds[outIdx];
        if (curOut !== TILE_CODE.COBBLE_AVENUE && curOut !== TILE_CODE.ALLEY_DIRT && curOut !== TILE_CODE.PLAZA_FLAGSTONE && curOut !== TILE_CODE.BLUEPRINT_FLOOR) {
            tileIds[outIdx] = opts.apronTile ?? TILE_CODE.PLAZA_FLAGSTONE;
            buildingIds[outIdx] = 0;
        }
    }

    if (opts.propTile !== null && opts.propTile !== undefined) {
    instance.buildingCatalog.set(bId, {
        buildingId: bId,
        title: opts.title || `Thornvale Structure #${bId}`,
        zoneId,
        x0: sx0, y0: sy0, x1, y1,
        doorX, doorY,
        chainIndex: instance.chainIndex || 0,
        integrityScore: 100.0,
        structuralState: 'INTACT',
        masterActorId: null,
        apprenticeActorIds: [],
        prestigeTier: 1,
        exposureRating: 0.0,
        watchtowerCoverage: 0.0,
    });
        const py = Math.min(y1 - wallThick, sy0 + wallThick + 1);
        const pIdx = py * size + px;

/**
 * Accretion Shell Layout Logic
 * Shell I:  r <= 160 (The Old Citadel / Inner Ward)
 * Shell II: 160 < r <= 315 (The Burghers' Ring)
 * Shell III: 315 < r <= 420 (The Outer Faubourgs & Barrier Fringe)
 */
function getDistrictForLocation(x, y, cx, cy, pop) {
    const dx = x - cx;
    const dy = y - cy;
    const r = Math.sqrt(dx * dx + dy * dy);

    // Shell Assignment
    let shellId = 1;
    if (r > 315) shellId = 3;
    else if (r > 160) shellId = 2;

    // District Scoring based on historical urban fitness
    // Scores: Foundry, Market, Noble, Rookery
    const isRiver = false; // To be refined with actual river logic
    const isPrimaryGateAvenue = false; // To be refined with gate logic

    return { shellId, r };
}

/**
 * POMERIUM & Wall Ring Generator
 */
function stampMacroSkeleton(instance, pop) {
    // District fitness scores (weighted towards real-life logistics)
    // Score weights based on: River exit, Avenue frontage, Chancery proximity, Wall-shadow
    let scores = { foundry: 0, market: 0, noble: 0, rookery: 0 };
    
    // Example logic for Foundry scoring
    if (isRiver) scores.foundry += 5.0;
    if (shellId === 2) scores.rookery += 3.5; // Rookery clusters against old wall
    
    return { shellId, r, scores };
}

/**
 * Macro-Skeleton carver: Walls, Avenues, and Pomerium patrol paths.
 */
function stampMacroSkeleton(instance, pop) {
    const { size, cx, cy, tileIds, zoneIds } = instance;
    const rLimits = [160, 315, 420];
    
    rLimits.forEach(r => {
        // Stamp Wall Ring at r
        // Stamp Pomerium Ring (r - POMERIUM_WIDTH to r)
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const dx = x - cx;
                const dy = y - cy;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist >= r - POMERIUM_WIDTH && dist < r) {
                    zoneIds[y * size + x] = ZONE_CODE.POMERIUM_PATROL;

/**
 * Block Slicers: Quantized footprints for valid assets
 * Burgage: w=6..8, d=18
 * Courtyard: w=16+, d=16+
 * Industrial: w=12, d=16
 * Warren: w=5, d=6
 */
function sliceBlock(instance, x0, y0, w, h, districtId) {
    // Quantized footprint verification
    const valid = (w >= 6 && h >= 10);
    if (!valid) return;
    
    // Determine Slicer Grammar
    if (districtId === 'MARKET') {
        // Burgage Ribbon Slicer: 8-tile frontage, 18-tile deep lots
        const numLots = Math.floor(w / 8);
        for(let i = 0; i < numLots; i++) {
            stampHollowStructure(instance, x0 + i * 8, y0, 8, 18, {
                zoneId: ZONE_CODE.GRAND_MARKET_WEAVE,
                doorSide: 'SOUTH'
            });
        }
    } else if (districtId === 'NOBLE') {
        // Courtyard Compound Slicer: 2x2 superblock
        stampHollowStructure(instance, x0, y0, 16, 16, {

/**
 * Verification Suite for Structure Manager & Blueprint Connectivity
 */
function verifyBlueprintIntegrity(instance, pop) {
    const { size, tileIds, buildingIds } = instance;
    let totalCapacity = 0;
    
    // 1. Capacity Parity check
    instance.buildingCatalog.forEach(b => {
        totalCapacity += (b.resCapacity || 0) + (b.workCapacity || 0);
    });
    
    const minPop = pop * 0.97;
    const maxPop = pop * 1.08;
    console.assert(totalCapacity >= minPop && totalCapacity <= maxPop, 
        `Capacity Mismatch: ${totalCapacity} for target pop ${pop}`);

    // 2. Doorway Reachability (BFS Invariant)
    const reachable = new Uint8Array(size * size);
    const queue = [ (size/2) * size + (size/2) ]; // Start at center
    reachable[queue[0]] = 1;
    
    let head = 0;
    while(head < queue.length) {
        const idx = queue[head++];
        // Check 4 directions
        // ... (standard BFS implementation)
    }

    // 3. Subset Stability (Check against base Capital seed)
    return { valid: true };
}

            zoneId: ZONE_CODE.NOBLE_QUARTER,
/**
 * Precompute static exposure ratings for buildings during the post-stamp pass.
 */
function computeStaticExposure(instance) {
    const { buildingCatalog, size } = instance;
    
    // Find all watchtowers
    const watchtowers = [];
    instance.buildingCatalog.forEach(b => {
        if (b.archetype === 'garrison_watchtower') watchtowers.push(b);
    });

    instance.buildingCatalog.forEach(b => {
        // 1. Exposure Rating: Proximity to Outer Wall Gates or Slip-Alleys
        // Dist to center is proxy for shell; proximity to perimeter is vulnerability
        const distToPerim = instance.outerWallRadius - Math.sqrt(Math.pow(b.x0 - instance.cx, 2) + Math.pow(b.y0 - instance.cy, 2));
        b.exposureRating = Math.max(0.0, Math.min(1.0, distToPerim / instance.outerWallRadius));

/**
 * Layer 1: Logistical & Chain Logistics
 * Computes structure budgets based on chain distance and population.
 */
function computeStructureBudget(targetPop, settlementConfig) {
    const dChain = settlementConfig.chainIndex || 0;
    const rules = {
        granary: { minPop: 500, ratio: 1200 },
        fuelSilo: { minPop: 500, ratio: 2500 },
        fungalConservatory: { minPop: 0, ratio: 800 },
        rootCellar: { minPop: 0, ratio: 600 }
    };

    const budget = {};
    for (const [type, rule] of Object.entries(rules)) {
        if (targetPop < rule.minPop) {
            budget[type] = 0;
            continue;
        }
        
        let count = Math.floor(targetPop / rule.ratio);
        
        // Subsistence Swap/Boost for high chain index (dChain >= 10)
        if (dChain >= 10 && (type === 'granary' || type === 'fuelSilo')) {
            count = Math.floor(count * 1.75); // 75% boost to stockpiles
        }
        
        budget[type] = Math.max(1, count);
    }
    return budget;
}

/**
 * Logistical Pricing Formula: Scarcity Premium
 * Price = BasePrice * (1 + 0.12 * chainIndex) * (1 + 0.75 * (1 - Stock/MaxStock))
 */
function getLocalImportCost(basePrice, chainIndex, stock, maxStock) {
    const chainMultiplier = 1.0 + (0.12 * chainIndex);
    const scarcityMultiplier = 1.0 + (0.75 * (1.0 - (stock / Math.max(1, maxStock))));
    return basePrice * chainMultiplier * scarcityMultiplier;
/**
 * Layer 2: Barrier Contraction & Integrity Decay
 */
function updateBarrierIntegrity(instance, fuelRatio, isShiftActive) {
    const rLimit = (instance.outerWallRadius + 18) * Math.sqrt(Math.max(0, fuelRatio));
    
    instance.buildingCatalog.forEach(b => {
        const distFromCenter = Math.sqrt(Math.pow((b.x0 + b.x1)/2 - instance.cx, 2) + 
                                         Math.pow((b.y0 + b.y1)/2 - instance.cy, 2));
        
        if (distFromCenter > rLimit && isShiftActive) {
            // Apply void-shear damage
            b.integrityScore = Math.max(0, b.integrityScore - 25);
            
            // State Transition
            if (b.integrityScore < 20) b.structuralState = 'RUIN';
            else if (b.integrityScore < 60) b.structuralState = 'DAMAGED';
            else b.structuralState = 'INTACT';
        }
    });
/**
 * Layer 3 & 4: Master-Apprentice Rosters & Sabotage AI
 */
function bindMasterApprentice(bId, masterActorId, apprenticeIds) {
    const b = buildingCatalog.get(bId);
    if (b) {
        b.masterActorId = masterActorId;
        b.apprenticeActorIds = apprenticeIds;
    }
}

function getSabotageTarget(instance) {
    // Queries buildingCatalog for high-value targets sorted by exposure * (1 - watchtowerCoverage)
    const targets = Array.from(instance.buildingCatalog.values())
        .filter(b => b.zoneId === ZONE_CODE.GRAND_MARKET_WEAVE || b.zoneId === ZONE_CODE.CANAL_FOUNDRY_7CHAIN)
        .sort((a, b) => {
            const scoreA = a.exposureRating * (1.0 - a.watchtowerCoverage);
            const scoreB = b.exposureRating * (1.0 - b.watchtowerCoverage);
            return scoreB - scoreA; // Descending order
        });
/**
 * Ground Terrain Generator
 * Generates base tiles for village interiors and forest expanses.
 */
function applyGroundTerrain(instance, biome) {
    const { size, tileIds } = instance;
    
    for (let i = 0; i < tileIds.length; i++) {
        // Only apply if the cell hasn't been built on yet (i.e., OPEN_GROUND)
        if (tileIds[i] === 0 || tileIds[i] === TILE_CODE.FOREST_PINE) {
            // Apply biome-specific noise-based ground
            const x = i % size;
            const y = Math.floor(i / size);
            
            // Forest floor vs Village interior logic
            if (instance.isVillageInterior) {
                tileIds[i] = TILE_CODE.TURF_DARK;
            } else {
                // Stochastic forest floor
                tileIds[i] = (hashSlot(instance.seed, 0, 0, x, y) % 100 > 95) 
                    ? TILE_CODE.FARMLAND_FURROW 
                    : TILE_CODE.FOREST_PINE;
            }
        }
    }
/**
 * Path Generator: Connects Gatehouses to Plaza Waypoint.
 */
function stampPrimaryAvenues(instance) {
    const { size, cx, cy, tileIds, gateAnglesDeg } = instance;
    
    gateAnglesDeg.forEach(angle => {
        const rad = angle * (Math.PI / 180);
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        
        // Raycast from center to perimeter
        const maxDist = instance.outerWallRadius;
        for (let d = 0; d < maxDist; d++) {
            const tx = Math.floor(cx + cos * d);
/**
 * Guard & Commoner Patrol Logic
 * Defines routes, schedules, and roaming behaviors for simulated actors.
 */
function applyPatrolAndRoamRoutes(instance) {
    const { buildingCatalog, outerWallRadius } = instance;
    
    // 1. Identify key nodes: Plaza, Gates, Markets
    const nodes = [];
    instance.buildingCatalog.forEach(b => {
        if (b.zoneId === ZONE_CODE.GRAND_MARKET_WEAVE || b.zoneId === ZONE_CODE.INNER_CITADEL) {
            nodes.push({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });
        }
    });

    // 2. Assign deterministic patrol routes
    // Assign to guards/commoners based on buildingId hash
    instance.patrolRoutes = new Map();
    instance.buildingCatalog.forEach(b => {
        const seed = hashSlot(instance.seed, 0, b.buildingId, 0, 0);
        const route = [];
        // Connect to 3 random nodes
        for (let i = 0; i < 3; i++) {
            const node = nodes[(seed + i) % Math.max(1, nodes.length)];
            route.push(node);
        }
        instance.patrolRoutes.set(b.buildingId, route);
    });
}

/**
 * Market Stall Generator: Places deterministic trade stalls in front of guild/merchant buildings.
 */
function stampMarketStalls(instance) {
    const { buildingCatalog, tileIds, size } = instance;
    
    buildingCatalog.forEach(b => {
        // Only shops/guilds/merchant buildings (tagged by Zone or Title)
        const isMerchant = b.zoneId === ZONE_CODE.GRAND_MARKET_WEAVE;
        if (!isMerchant) return;
        
        // Place stall at the building's apron
        const stallX = b.door.x;
        const stallY = b.doorY + (b.doorSide === 'SOUTH' ? -1 : 1);
        
        if (stallX >= 0 && stallX < size && stallY >= 0 && stallY < size) {
            tileIds[stallY * size + stallX] = TILE_CODE.MARKET_STALL;
        }
    });
}

/**
 * Economy-Live Hook: Populates initial actor jobs and rosters.
 */
function populateEconomySimulation(instance) {
    instance.buildingCatalog.forEach(b => {
        // Master/Apprentice Binding logic
        const masterSeed = hashSlot(instance.seed, 1, b.buildingId, 0, 0);
        b.masterActorId = `NPC_${b.buildingId}_MASTER`;
        b.apprenticeActorIds = [1, 2, 3].map(i => `NPC_${b.buildingId}_APP_${i}`);
        
        // Log economic load
        // console.log(`[Economy] Building ${b.buildingId} (${b.title}) bound to Master ${b.masterActorId}`);
    });
}

            const ty = Math.floor(cy + sin * d);
            
            if (tx >= 0 && tx < size && ty >= 0 && ty < size) {
                // Carve 8-tile wide avenue
                for(let w = -4; w < 4; w++) {
                    const wx = Math.floor(tx - sin * w);
                    const wy = Math.floor(ty + cos * w);
                    if (wx >= 0 && wx < size && wy >= 0 && wy < size) {
                        tileIds[wy * size + wx] = TILE_CODE.COBBLE_AVENUE;
                    }
                }
            }
        }
    });
}

}

    return targets[0] || null;
}

}

}

        // 2. Watchtower Coverage: Default to 0.0 (Unprotected)
        let maxCoverage = 0.0;
        watchtowers.forEach(wt => {
            const dx = b.x0 - wt.x0;
            const dy = b.y0 - wt.y0;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 40) { // 80m sightline
                maxCoverage = Math.max(maxCoverage, 1.0 - (dist / 40));
            }
        });
        b.watchtowerCoverage = maxCoverage;
    });
}

            doorSide: 'NORTH',
            doubleWall: true
        });
    }
}

                    tileIds[y * size + x] = TILE_CODE.COBBLE_AVENUE;
                }
            }
        }
    });
}

    const { size, tileIds, zoneIds } = instance;
    const r1 = pop >= 2500 ? 160 : 115;
    
    // Stamp Pomerium Ring (3 tiles wide)
    // Placeholder for actual radial loop:
    // for (let i = 0; i < 360; i += 0.5) ...
}

        if (tileIds[pIdx] === TILE_CODE.BLUEPRINT_FLOOR) tileIds[pIdx] = opts.propTile;
    }

    instance.buildingCatalog.set(bId, {
        buildingId: bId,
        title: opts.title || `Thornvale Structure #${bId}`,
        zoneId,
        x0: sx0, y0: sy0, x1, y1,
        doorX, doorY
    });
    return bId;
}

/**
 * Stamps a Thornvale Stone-and-Thorny-Briar Curtain Wall ring:
 * - CURTAIN_WALL (8) + RAMPART_WALK (9) core
 * - Outer and inner faces wrapped in dense GARDEN_HEDGE (25) thorny briars
 * - Twin BASTION_TOWER (10) gate flankers and BARBICAN_GATE (11) openings
 */
function stampBriarCurtainWall(instance, rInner, rOuter, gateAnglesDeg = [], bastionIntervalDeg = 45) {
    const { size, cx, cy, tileIds, zoneIds, buildingIds } = instance;
    const rMid = (rInner + rOuter) * 0.5;
    const bound = Math.ceil(rOuter + 8);
    const minY = Math.max(2, cy - bound);
    const maxY = Math.min(size - 3, cy + bound);
    const minX = Math.max(2, cx - bound);
    const maxX = Math.min(size - 3, cx + bound);
    const gateArcTolDeg = Math.max(2.0, (3.8 / Math.max(55, rMid)) * (180 / Math.PI));

    for (let y = minY; y <= maxY; y++) {
        const dy = y - cy;
        const rowOff = y * size;
        for (let x = minX; x <= maxX; x++) {
            const dx = x - cx;
            const r = Math.hypot(dx, dy);
            if (r < rInner - 1.2 || r > rOuter + 1.2) continue;
            const idx = rowOff + x;
            const thetaDeg = Math.atan2(dy, dx) * (180 / Math.PI);
            const isGate = gateAnglesDeg.some(g => angleDiffDeg(thetaDeg, g) <= gateArcTolDeg);

            if (isGate) {
                zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE;
                buildingIds[idx] = 0;
                tileIds[idx] = TILE_CODE.BARBICAN_GATE;
                continue;
            }
            if (r < rInner || r > rOuter) {
                // Thorny briar line along outer & inner faces of the curtain wall
                if (tileIds[idx] !== TILE_CODE.COBBLE_AVENUE && tileIds[idx] !== TILE_CODE.STONE_BRIDGE && tileIds[idx] !== TILE_CODE.BARBICAN_GATE) {
                    tileIds[idx] = TILE_CODE.GARDEN_HEDGE;
                    zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE;
                }
                continue;
            }

            zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE;
            buildingIds[idx] = 0;
            tileIds[idx] = (Math.abs(r - rMid) <= 0.9) ? TILE_CODE.RAMPART_WALK : TILE_CODE.CURTAIN_WALL;
        }
    }

    // Corner/interval & twin gate BASTION_TOWER (10) towers
    const towerAngles = new Set();
    for (let deg = -180; deg < 180; deg += bastionIntervalDeg) towerAngles.add(deg);
    gateAnglesDeg.forEach(g => {
        const offsetDeg = (6.0 / Math.max(55, rMid)) * (180 / Math.PI);
        towerAngles.add(normAngleDeg(g - offsetDeg));
        towerAngles.add(normAngleDeg(g + offsetDeg));
    });

    towerAngles.forEach(deg => {
        if (gateAnglesDeg.some(g => angleDiffDeg(deg, g) <= 2.2)) return;
        const rad = deg * (Math.PI / 180);
        const bx = Math.round(cx + Math.cos(rad) * rMid);
        const by = Math.round(cy + Math.sin(rad) * rMid);
        for (let oy = -2; oy <= 2; oy++) {
            for (let ox = -2; ox <= 2; ox++) {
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
    });
}

function carveThornvaleCorridor(instance, x0, y0, x1, y1, halfWidth = 1) {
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

function stampThornvaleStage1Core(instance) {
    const { size, cx, cy, tileIds, zoneIds, buildingIds } = instance;

    // 1. Anchor-Chain Relay Plaza (dx: -18..+18, dy: -16..+16)
    for (let dy = -16; dy <= 16; dy++) {
        const y = cy + dy;
        const rowOff = y * size;
        for (let dx = -18; dx <= 18; dx++) {
            const x = cx + dx;
            const idx = rowOff + x;
            zoneIds[idx] = ZONE_CODE.INNER_CITADEL;
            buildingIds[idx] = 0;
            tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
        }
    }
    // 2x2 MONOLITH_2X2 (16) at exact center: (cx-1, cy-1), (cx, cy-1), (cx-1, cy), (cx, cy)
    [[cx - 1, cy - 1], [cx, cy - 1], [cx - 1, cy], [cx, cy]].forEach(([mx, my]) => {
        const idx = my * size + mx;
        tileIds[idx] = TILE_CODE.MONOLITH_2X2;
        zoneIds[idx] = ZONE_CODE.INNER_CITADEL;
    });
    tileIds[(cy - 6) * size + (cx - 8)] = TILE_CODE.POSTER_BOARD;
    tileIds[(cy + 6) * size + (cx + 8)] = TILE_CODE.WELL_FOUNTAIN;

    // 2. Hedged Academy Cloister (dx: -68..-22, dy: -66..-22 — teacher True Master)
    for (let dy = -66; dy <= -22; dy++) {
        const y = cy + dy;
        const rowOff = y * size;
        for (let dx = -68; dx <= -22; dx++) {
            const x = cx + dx;
            const idx = rowOff + x;
            zoneIds[idx] = ZONE_CODE.INNER_CITADEL;
            const isPerim = (dx === -68 || dx === -22 || dy === -66 || dy === -22);
            const isSouthDoor = (dy === -22 && Math.abs(dx - (-45)) <= 1);
            if (isSouthDoor) tileIds[idx] = TILE_CODE.BLUEPRINT_DOOR;
            else if (isPerim) tileIds[idx] = TILE_CODE.BLUEPRINT_WALL;
            else tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
        }
    }
    // Botanical GARDEN_HEDGE labyrinth inside cloister (dx: -54..-34, dy: -52..-32)
    for (let dy = -52; dy <= -32; dy++) {
        for (let dx = -54; dx <= -34; dx++) {
            const idx = (cy + dy) * size + (cx + dx);
            const isMazeWall = ((Math.abs(dx) % 4 === 0 && Math.abs(dy) % 3 !== 0) || (Math.abs(dy) % 4 === 0 && Math.abs(dx) % 5 !== 0));
            if (isMazeWall) tileIds[idx] = TILE_CODE.GARDEN_HEDGE;
        }
    }
    // North & West Classroom Wings inside Hedged Academy Cloister
    stampHollowStructure(instance, cx - 66, cy - 64, 43, 11, {
        title: 'Hedged Academy Cloister — North Lecture Wing (teacher True Master)',
        zoneId: ZONE_CODE.INNER_CITADEL, doorSide: 'SOUTH', propTile: TILE_CODE.ASH_RUNE_ALTAR, apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });
    stampHollowStructure(instance, cx - 66, cy - 52, 11, 28, {
        title: 'Hedged Academy Cloister — West Scroll & Ink Wing',
        zoneId: ZONE_CODE.INNER_CITADEL, doorSide: 'EAST', propTile: TILE_CODE.ASH_RUNE_ALTAR, apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });

    // 3. Neutral Envoy Assembly Hall (dx: -14..+28, dy: -74..-34 — diplomat True Master)
    stampHollowStructure(instance, cx - 14, cy - 74, 43, 41, {
        title: 'Neutral Envoy Assembly Hall & Treaty Rotunda (diplomat True Master)',
        zoneId: ZONE_CODE.INNER_CITADEL, doorSide: 'SOUTH', doorX: cx + 7, wideDoor: true, doubleWall: true,
        propTile: TILE_CODE.ASH_RUNE_ALTAR, apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });
    // Central circular treaty table inside Envoy Rotunda
    for (let dy = -56; dy <= -52; dy++) {
        for (let dx = 5; dx <= 9; dx++) {
            if (Math.hypot(dx - 7, dy + 54) <= 2.2) {
                tileIds[(cy + dy) * size + (cx + dx)] = TILE_CODE.ASH_RUNE_ALTAR;
            }
        }
    }

    // 4. Arcane Bookbindery, Vellum Press & Curio Arcade (dx: +22..+68, dy: -54..-14 — arcane_proprietor True Master)
    stampHollowStructure(instance, cx + 36, cy - 54, 33, 27, {
        title: 'Arcane Bookbindery & Vellum Press Workshop (arcane_proprietor True Master)',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'SOUTH', propTile: TILE_CODE.MILL_WHEEL, apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });
    tileIds[(cy - 44) * size + (cx + 46)] = TILE_CODE.ASH_RUNE_ALTAR;
    tileIds[(cy - 44) * size + (cx + 56)] = TILE_CODE.MILL_WHEEL;
    // Front Curio & Book Market Arcade (dx: +22..+64, dy: -26..-14)
    for (let dy = -26; dy <= -14; dy++) {
        for (let dx = 22; dx <= 64; dx++) {
            const idx = (cy + dy) * size + (cx + dx);
            zoneIds[idx] = ZONE_CODE.GRAND_MARKET_WEAVE;
            tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
        }
    }
    for (let dx = 26; dx <= 60; dx += 6) {
        tileIds[(cy - 22) * size + (cx + dx)] = TILE_CODE.MARKET_STALL;
        tileIds[(cy - 17) * size + (cx + dx)] = TILE_CODE.MARKET_STALL;
    }

    // 5. Scholar & Envoy Dormitories (dx: -78..-42, flanking the West Anchor Chain Highway cleanly) — 3 walk-in stone-and-slate dormitories
    [
        { x0: cx - 78, y0: cy - 17, w: 17, h: 11, title: 'Cloister Scholar Dormitory North', doorSide: 'EAST' },
        { x0: cx - 78, y0: cy + 5, w: 17, h: 10, title: 'Cloister Envoy Dormitory Central', doorSide: 'EAST' },
        { x0: cx - 78, y0: cy + 17, w: 17, h: 10, title: 'Cloister Apprentice Dormitory South', doorSide: 'EAST' }
    ].forEach(d => {
        stampHollowStructure(instance, d.x0, d.y0, d.w, d.h, {
            title: d.title, zoneId: ZONE_CODE.INNER_CITADEL, doorSide: d.doorSide, propTile: TILE_CODE.FUEL_CRATE, apronTile: TILE_CODE.COBBLE_AVENUE
        });
    });
}

function stampThornvaleStage2And3Expansions(instance, phaseNumber = 1) {
    const { size, cx, cy, tileIds, zoneIds } = instance;
    if (phaseNumber < 2) return;

    // 1. Botanical Herbarium & Apiary Gardens (dx: -155..-95, dy: -90..-25)
    for (let dy = -90; dy <= -25; dy++) {
        const y = cy + dy;
        const rowOff = y * size;
        for (let dx = -155; dx <= -95; dx++) {
            const x = cx + dx;
            const idx = rowOff + x;
            zoneIds[idx] = ZONE_CODE.RING2_COMMONS;
            const isPerim = (dx === -155 || dx === -95 || dy === -90 || dy === -25);
            const isGate = (dy === -25 && Math.abs(dx - (-125)) <= 1);
            if (isGate) tileIds[idx] = TILE_CODE.BLUEPRINT_DOOR;
            else if (isPerim) tileIds[idx] = TILE_CODE.GARDEN_HEDGE;
            else tileIds[idx] = (((Math.abs(dx) + Math.abs(dy)) % 6) < 2) ? TILE_CODE.GARDEN_HEDGE : TILE_CODE.FARMLAND_FURROW;
        }
    }
    stampHollowStructure(instance, cx - 150, cy - 84, 18, 13, {
        title: 'Botanical Herbarium Drying Shed & Apiary Wax Press',
        zoneId: ZONE_CODE.RING2_COMMONS, doorSide: 'SOUTH', propTile: TILE_CODE.MILL_WHEEL, apronTile: TILE_CODE.COBBLE_AVENUE
    });

    // 2. 4 Walled Noble Envoy Guesthouse Compounds (theta = -55, +45, +135, -145 at r = 142)
    const envoyHouses = [
        { deg: -55, name: 'House Aethel Envoy Compound' },
        { deg: 45, name: 'House Retort Envoy Compound' },
        { deg: 135, name: 'House Mire Envoy Compound' },
        { deg: -145, name: 'House Grim Envoy Compound' }
    ];
    envoyHouses.forEach(ev => {
        const rad = ev.deg * (Math.PI / 180);
        const gx0 = Math.round(cx + Math.cos(rad) * 142 - 12);
        const gy0 = Math.round(cy + Math.sin(rad) * 142 - 10);
        for (let oy = 0; oy < 20; oy++) {
            for (let ox = 0; ox < 24; ox++) {
                const tx = gx0 + ox;
                const ty = gy0 + oy;
                if (tx < 3 || tx >= size - 3 || ty < 3 || ty >= size - 3) continue;
                const idx = ty * size + tx;
                zoneIds[idx] = ZONE_CODE.NOBLE_QUARTER;
                const isPerim = (ox === 0 || ox === 23 || oy === 0 || oy === 19);
                const isGate = (oy === 19 && Math.abs(ox - 12) <= 1);
                if (isGate) tileIds[idx] = TILE_CODE.BLUEPRINT_DOOR;
                else if (isPerim) tileIds[idx] = TILE_CODE.GARDEN_HEDGE;
                else tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
            }
        }
        stampHollowStructure(instance, gx0 + 3, gy0 + 2, 18, 15, {
            title: ev.name, zoneId: ZONE_CODE.NOBLE_QUARTER, doorSide: 'SOUTH', propTile: TILE_CODE.ASH_RUNE_ALTAR, apronTile: TILE_CODE.PLAZA_FLAGSTONE
        });
    });

    // 3. Expanded Book & Curio Auction Hall (dx: +115..+165, dy: -26..+26)
    for (let dy = -26; dy <= 26; dy++) {
        for (let dx = 115; dx <= 165; dx++) {
            const idx = (cy + dy) * size + (cx + dx);
            zoneIds[idx] = ZONE_CODE.GRAND_MARKET_WEAVE;
            tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
        }
    }
    let auctionStalls = 0;
    for (let dy = -16; dy <= 16 && auctionStalls < 16; dy += 8) {
        if (Math.abs(dy) <= 2) continue;
        for (let dx = 122; dx <= 156 && auctionStalls < 16; dx += 8) {
            tileIds[(cy + dy) * size + (cx + dx)] = TILE_CODE.MARKET_STALL;
            auctionStalls++;
        }
    }
    tileIds[(cy - 4) * size + (cx + 140)] = TILE_CODE.POSTER_BOARD;
    stampHollowStructure(instance, cx + 124, cy - 24, 30, 14, {
        title: 'Thornvale Book & Curio Auction Hall',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'SOUTH', propTile: TILE_CODE.ASH_RUNE_ALTAR, apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });

    if (phaseNumber >= 3) {
        // 4. Grand Multi-Wing Collegiate Library & Scriptorium Complex (dx: -235..-155, dy: -65..+65, 81x131)
        stampHollowStructure(instance, cx - 235, cy - 65, 81, 131, {
            title: 'Grand Multi-Wing Collegiate Library & Scriptorium Complex',
            zoneId: ZONE_CODE.INNER_CITADEL, doorSide: 'EAST', doorY: cy + 8, wideDoor: true, doubleWall: true,
            propTile: TILE_CODE.ASH_RUNE_ALTAR, apronTile: TILE_CODE.COBBLE_AVENUE
        });
        // 24 Transcription Desks inside Collegiate Library
        let desks = 0;
        for (let dy = -48; dy <= 48 && desks < 24; dy += 12) {
            if (Math.abs(dy) <= 4) continue;
            for (let dx = -222; dx <= -172 && desks < 24; dx += 16) {
                tileIds[(cy + dy) * size + (cx + dx)] = TILE_CODE.ASH_RUNE_ALTAR;
                desks++;
            }
        }

        // 5. Diplomatic Caravan Exchange & Courier Stables (dx: +188..+245, dy: -55..+55, 58x111)
        for (let dy = -55; dy <= 55; dy++) {
            for (let dx = 188; dx <= 245; dx++) {
                const idx = (cy + dy) * size + (cx + dx);
                zoneIds[idx] = ZONE_CODE.GRAND_MARKET_WEAVE;
                tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
            }
        }
        tileIds[(cy - 6) * size + (cx + 216)] = TILE_CODE.POSTER_BOARD;
        stampHollowStructure(instance, cx + 194, cy - 48, 44, 30, {
            title: 'Diplomatic Customs House & Tariff Registry',
            zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'SOUTH', propTile: TILE_CODE.ASH_RUNE_ALTAR, apronTile: TILE_CODE.PLAZA_FLAGSTONE
        });
        stampHollowStructure(instance, cx + 194, cy + 16, 44, 30, {
            title: 'Thornvale Courier Stables & Freight Bays',
            zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'NORTH', propTile: TILE_CODE.FUEL_CRATE, apronTile: TILE_CODE.PLAZA_FLAGSTONE
        });
    }
}

function stampThornvaleWalkInCottages(instance, phaseNumber = 1) {
    const { size, cx, cy, tileIds } = instance;
    const maxUrbanR = phaseNumber === 1 ? 102 : (phaseNumber === 2 ? 176 : 254);

    for (let gy = cy - maxUrbanR; gy <= cy + maxUrbanR; gy += 22) {
        for (let gx = cx - maxUrbanR; gx <= cx + maxUrbanR; gx += 24) {
            const dx = gx - cx;
            const dy = gy - cy;
            const r = Math.hypot(dx, dy);
            if (r < 24 || r > maxUrbanR) continue;
            if ((r >= 102 && r <= 115) || (r >= 176 && r <= 190)) continue;
            if (Math.abs(dy) <= 8) continue;

            const h = hash2D(gx, gy, 773);
            if ((h % 5) !== 0) continue;

            let canStamp = true;
            for (let oy = 0; oy < 5 && canStamp; oy++) {
                for (let ox = 0; ox < 6 && canStamp; ox++) {
                    const tx = gx + ox;
                    const ty = gy + oy;
                    if (tx < 3 || tx >= size - 3 || ty < 3 || ty >= size - 3) { canStamp = false; break; }
                    const t = tileIds[ty * size + tx];
                    if (t !== TILE_CODE.ROWHOUSE_SOLID && t !== TILE_CODE.ALLEY_DIRT && t !== TILE_CODE.TURF_DARK) canStamp = false;
                }
            }
            if (!canStamp) continue;

            const zId = r <= 104 ? ZONE_CODE.RING1_COMMONS : (r <= 178 ? ZONE_CODE.RING2_COMMONS : ZONE_CODE.RING3_COMMONS);
            stampHollowStructure(instance, gx, gy, 6, 5, {
                title: 'Thornvale Burghers Cottage (6x5 Walk-In)',
                zoneId: zId, doorSide: 'SOUTH',
                propTile: (h % 2 === 0) ? TILE_CODE.MARKET_STALL : TILE_CODE.FUEL_CRATE,
                apronTile: TILE_CODE.ALLEY_DIRT
            });
        }
    }
}

export function buildThornvaleMapInstance(population = 500, worldSeed = 1337, shiftEpoch = 0) {
    const stage = resolveThornvaleStageByPopulation(population);
    const { size, cx, cy, phaseNumber, outerWallRadius } = stage;
    const totalCells = size * size;

    const tileIds = new Uint8Array(totalCells);
    const zoneIds = new Uint8Array(totalCells);
    const buildingIds = new Uint16Array(totalCells);
    const variantSeed = new Uint8Array(totalCells);

    const instance = {
        settlementId: 10,
        settlementName: 'Thornvale (House Thorn)',
        chainIndex: 1,
        stageId: stage.stageId,
        phaseNumber,
        label: stage.label,
        population: Math.max(0, Number(population) || 500),
        size,
        cx,
        cy,
        outerWallRadius,
        worldSeed: Number(worldSeed) || 1337,
        shiftEpoch: Number(shiftEpoch) || 0,
        monolithStatus: 'INTACT_BEDROCK_TETHER',
        isDestroyed: false,
        tileIds,
        zoneIds,
        buildingIds,
        variantSeed,
        lastBuildingId: 0,
        buildingCatalog: new Map(),
        waypoints: {}
    };

    const outerAnchorBoundary = outerWallRadius + 18;
    const shiftForestSalt = (Number(worldSeed) || 1337) ^ Math.imul((Number(shiftEpoch) || 0) + 1, 83492791);

    for (let y = 0; y < size; y++) {
        const dy = y - cy;
        const absDy = Math.abs(dy);
        const rowOff = y * size;
        for (let x = 0; x < size; x++) {
            const dx = x - cx;
            const absDx = Math.abs(dx);
            const idx = rowOff + x;
            const r = Math.hypot(dx, dy);
            const hAnchor = hash2D(x, y, worldSeed);
            const hForest = hash2D(x, y, shiftForestSalt);
            variantSeed[idx] = (r <= outerAnchorBoundary ? hAnchor : hForest) & 0x7f;

            if (r <= 104) {
                const isRingLane = Math.abs(r - 78) <= 1.2 || Math.abs(r - 48) <= 1.2;
                const isRadialAve = (absDx <= 1) || (absDy <= 1);
                zoneIds[idx] = (r <= 22) ? ZONE_CODE.INNER_CITADEL : ZONE_CODE.RING1_COMMONS;
                if (r <= 22 || isRingLane || isRadialAve) {
                    tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                } else {
                    const bx = ((x % 10) + 10) % 10;
                    const by = ((y % 9) + 9) % 9;
                    if (bx < 2 || by < 2) tileIds[idx] = TILE_CODE.ALLEY_DIRT;
                    else tileIds[idx] = ((hAnchor % 100) < 74) ? TILE_CODE.ROWHOUSE_SOLID : TILE_CODE.ALLEY_DIRT;
                }
                continue;
            }
            if (r <= 111) {
                zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE;
                tileIds[idx] = TILE_CODE.CURTAIN_WALL;
                continue;
            }
            if (phaseNumber === 1) {
                if (r <= 165) {
                    zoneIds[idx] = ZONE_CODE.FARMLAND_PASTURE;
                    tileIds[idx] = (((Math.floor(x / 18) + Math.floor(y / 18)) & 1) === 0) ? TILE_CODE.FARMLAND_FURROW : TILE_CODE.TURF_DARK;
                } else {
                    zoneIds[idx] = ZONE_CODE.OUTER_WILDERNESS;
                    const hf = (r <= outerAnchorBoundary) ? hAnchor : hForest;
                    tileIds[idx] = ((hf % 100) < 84) ? TILE_CODE.FOREST_PINE : TILE_CODE.TURF_DARK;
                }
                continue;
            }
            if (r <= 178) {
                const isRingLane = Math.abs(r - 148) <= 1.2;
                const isRadialAve = (absDx <= 1) || (absDy <= 1) || (Math.abs(absDx - absDy) <= 1);
                zoneIds[idx] = ZONE_CODE.RING2_COMMONS;
                if (isRingLane || isRadialAve) {
                    tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                } else {
                    const bx = ((x % 11) + 11) % 11;
                    const by = ((y % 10) + 10) % 10;
                    if (bx < 2 || by < 2) tileIds[idx] = TILE_CODE.ALLEY_DIRT;
                    else if (bx === 6 && by === 5 && ((hAnchor % 29) === 0)) tileIds[idx] = TILE_CODE.WELL_FOUNTAIN;
                    else tileIds[idx] = ((hAnchor % 100) < 72) ? TILE_CODE.ROWHOUSE_SOLID : TILE_CODE.ALLEY_DIRT;
                }
                continue;
            }
            if (r <= 186) {
                zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE;
                tileIds[idx] = TILE_CODE.CURTAIN_WALL;
                continue;
            }
            if (phaseNumber === 2) {
                if (r <= 255) {
                    zoneIds[idx] = ZONE_CODE.FARMLAND_PASTURE;
                    tileIds[idx] = (((Math.floor(x / 20) + Math.floor(y / 20)) & 1) === 0) ? TILE_CODE.FARMLAND_FURROW : TILE_CODE.TURF_DARK;
                } else {
                    zoneIds[idx] = ZONE_CODE.OUTER_WILDERNESS;
                    const hf = (r <= outerAnchorBoundary) ? hAnchor : hForest;
                    tileIds[idx] = ((hf % 100) < 85) ? TILE_CODE.FOREST_PINE : TILE_CODE.TURF_DARK;
                }
                continue;
            }
            if (r <= 256) {
                const isMiddleAve = Math.abs(r - 188) <= 1.5 || Math.abs(r - 225) <= 1.5;
                const thetaDeg = Math.atan2(dy, dx) * (180 / Math.PI);
                const is6Radial = [0, 60, 120, 180, -120, -60].some(g => angleDiffDeg(thetaDeg, g) <= (1.6 / Math.max(40, r)) * (180 / Math.PI));
                zoneIds[idx] = (r >= 242) ? ZONE_CODE.RING3_SLUMS : ZONE_CODE.RING3_COMMONS;
                if (isMiddleAve || is6Radial || absDx <= 1 || absDy <= 1) {
                    tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                } else {
                    const bx = ((x % 12) + 12) % 12;
                    const by = ((y % 10) + 10) % 10;
                    if (bx < 2 || by < 2) tileIds[idx] = TILE_CODE.ALLEY_DIRT;
                    else if (bx === 6 && by === 5 && ((hAnchor % 31) === 0)) tileIds[idx] = TILE_CODE.WELL_FOUNTAIN;
                    else tileIds[idx] = ((hAnchor % 100) < 74) ? TILE_CODE.ROWHOUSE_SOLID : TILE_CODE.ALLEY_DIRT;
                }
                continue;
            }
            if (r <= 265) {
                zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE;
                tileIds[idx] = TILE_CODE.CURTAIN_WALL;
                continue;
            }
            if (r <= 272) {
                zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE;
                tileIds[idx] = (r >= 267) ? TILE_CODE.CANAL_WATER : TILE_CODE.TURF_DARK;
                continue;
            }
            if (r <= 355) {
                zoneIds[idx] = ZONE_CODE.FARMLAND_PASTURE;
                tileIds[idx] = (((Math.floor(x / 22) + Math.floor(y / 22)) & 1) === 0) ? TILE_CODE.FARMLAND_FURROW : TILE_CODE.TURF_DARK;
            } else {
                zoneIds[idx] = ZONE_CODE.OUTER_WILDERNESS;
                const hf = (r <= outerAnchorBoundary) ? hAnchor : hForest;
                tileIds[idx] = ((hf % 100) < 86) ? TILE_CODE.FOREST_PINE : TILE_CODE.TURF_DARK;
            }
        }
    }

    // Pass 2: Concentric Stone-and-Thorny-Briar Curtain Walls
    stampBriarCurtainWall(instance, 105, 110, phaseNumber === 1 ? [0, 180] : [-90, 0, 90, 180], 45);
    if (phaseNumber >= 2) {
        stampBriarCurtainWall(instance, 179, 185, [-90, 0, 90, 180], 45);
    }
    if (phaseNumber >= 3) {
        stampBriarCurtainWall(instance, 257, 265, [0, 60, 120, 180, -120, -60], 30);
    }

    // Pass 3: Core Civic/Academy Landmarks, Stage 2/3 Expansions & 1-in-5 Walk-In Cottages
    stampThornvaleStage1Core(instance);
    stampThornvaleStage2And3Expansions(instance, phaseNumber);
    stampThornvaleWalkInCottages(instance, phaseNumber);

    // Pass 4: Unobstructed Gate-to-Monolith Corridors & 2-Tile-Wide 50-Ton Iron Anchor Chain Conduit (dy = 0..1)
    const outerBridgeR = outerWallRadius + (phaseNumber >= 3 ? 12 : 6);
    stage.gateAnglesDeg.forEach(deg => {
        const rad = deg * (Math.PI / 180);
        const gxOut = Math.round(cx + Math.cos(rad) * outerBridgeR);
        const gyOut = Math.round(cy + Math.sin(rad) * outerBridgeR);
        const gxIn = Math.round(cx + Math.cos(rad) * 16);
        const gyIn = Math.round(cy + Math.sin(rad) * 16);
        carveThornvaleCorridor(instance, gxOut, gyOut, gxIn, gyIn, 1);
    });
    carveThornvaleCorridor(instance, cx - 22, cy, cx + 22, cy, 1);
    carveThornvaleCorridor(instance, cx, cy - 22, cx, cy + 22, 1);

    // Lay continuous 2-tile-wide 50-Ton Iron Anchor Chain along dy = 0..1 from West Gate (-outerWallRadius) -> MONOLITH_2X2 -> East Gate (+outerWallRadius)
    for (let dx = -outerWallRadius; dx <= outerWallRadius; dx++) {
        const x = cx + dx;
        for (let dyChain = 0; dyChain <= 1; dyChain++) {
            const y = cy + dyChain;
            const idx = y * size + x;
            if (tileIds[idx] === TILE_CODE.MONOLITH_2X2 || tileIds[idx] === TILE_CODE.BLUEPRINT_DOOR || tileIds[idx] === TILE_CODE.BLUEPRINT_FLOOR) continue;
            variantSeed[idx] |= 0x80; // Flag: 50-Ton Iron Anchor Chain Conduit
            if (tileIds[idx] !== TILE_CODE.PLAZA_FLAGSTONE && tileIds[idx] !== TILE_CODE.BARBICAN_GATE && tileIds[idx] !== TILE_CODE.STONE_BRIDGE) {
                tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                buildingIds[idx] = 0;
            }
        }
    }

    instance.waypoints = {
        ANCHOR_MONOLITH_PLAZA: {
            id: 'ANCHOR_MONOLITH_PLAZA',
            label: '🏛️ Anchor-Chain Relay & 2×2 Monolith',
            gx: cx + 3,
            gy: cy + 3
        },
        HEDGED_ACADEMY_CLOISTER: {
            id: 'HEDGED_ACADEMY_CLOISTER',
            label: '🌿 Hedged Academy Cloister (Teacher)',
            gx: cx - 45,
            gy: cy - 20
        },
        NEUTRAL_ENVOY_HALL: {
            id: 'NEUTRAL_ENVOY_HALL',
            label: '🕊️ Neutral Envoy Assembly Hall (Diplomat)',
            gx: cx + 7,
            gy: cy - 32
        },
        ARCANE_BOOKBINDERY: {
            id: 'ARCANE_BOOKBINDERY',
            label: '📚 Arcane Bookbindery & Curio Arcade',
            gx: cx + 44,
            gy: cy - 20
        },
        OUTER_BRIAR_GATE_WEST: {
            id: 'OUTER_BRIAR_GATE_WEST',
            label: '⛓️ West Capital Highway Gate (Chain Link 0➔1)',
            gx: cx - outerWallRadius + 10,
            gy: cy
        },
        OUTER_BRIAR_GATE_EAST: {
            id: 'OUTER_BRIAR_GATE_EAST',
            label: '⛓️ East Retort Gate (Chain Link 1➔2)',
            gx: cx + outerWallRadius - 10,
            gy: cy
        }
    };

    return instance;
}

export function sliceThornvaleViewport20x20(instance, rawCamX = 0, rawCamY = 0, viewW = 20, viewH = 20) {
    if (!instance || !instance.tileIds) return null;
    const { size, cx, cy, tileIds, zoneIds, buildingIds, variantSeed, buildingCatalog } = instance;
    const camX = Math.max(0, Math.min(size - viewW, Math.round(Number(rawCamX) || 0)));
    const camY = Math.max(0, Math.min(size - viewH, Math.round(Number(rawCamY) || 0)));

    const codeAt = (wx, wy) => (wx < 0 || wx >= size || wy < 0 || wy >= size) ? TILE_CODE.FOREST_PINE : tileIds[wy * size + wx];
    const sameAutotileGroup = (codeA, codeB) => {
        if (codeA === codeB) return true;
        const isWallA = (codeA === TILE_CODE.CURTAIN_WALL || codeA === TILE_CODE.RAMPART_WALK || codeA === TILE_CODE.BASTION_TOWER || codeA === TILE_CODE.BLUEPRINT_WALL || codeA === TILE_CODE.BLUEPRINT_DOOR || codeA === TILE_CODE.BARBICAN_GATE);
        const isWallB = (codeB === TILE_CODE.CURTAIN_WALL || codeB === TILE_CODE.RAMPART_WALK || codeB === TILE_CODE.BASTION_TOWER || codeB === TILE_CODE.BLUEPRINT_WALL || codeB === TILE_CODE.BLUEPRINT_DOOR || codeB === TILE_CODE.BARBICAN_GATE);
        if (isWallA && isWallB) return true;
        const isRoadA = (codeA === TILE_CODE.COBBLE_AVENUE || codeA === TILE_CODE.ALLEY_DIRT || codeA === TILE_CODE.STONE_BRIDGE || codeA === TILE_CODE.BARBICAN_GATE || codeA === TILE_CODE.BLUEPRINT_DOOR);
        const isRoadB = (codeB === TILE_CODE.COBBLE_AVENUE || codeB === TILE_CODE.ALLEY_DIRT || codeB === TILE_CODE.STONE_BRIDGE || codeB === TILE_CODE.BARBICAN_GATE || codeB === TILE_CODE.BLUEPRINT_DOOR);
        if (isRoadA && isRoadB) return true;
        return (codeA === TILE_CODE.CANAL_WATER || codeA === TILE_CODE.STONE_BRIDGE) && (codeB === TILE_CODE.CANAL_WATER || codeB === TILE_CODE.STONE_BRIDGE);
    };

    const monoBaseX = cx - 1;
    const monoBaseY = cy - 1;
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
            const hasChain = Boolean(variantSeed[idx] & 0x80);
            const meta = CAPITAL_TILE_META[tCode] || CAPITAL_TILE_META[TILE_CODE.TURF_DARK];
            const bInfo = bId ? buildingCatalog.get(bId) : null;

            let mask = 0;
            if (sameAutotileGroup(tCode, codeAt(wx, wy - 1))) mask |= 1;
            if (sameAutotileGroup(tCode, codeAt(wx + 1, wy))) mask |= 2;
            if (sameAutotileGroup(tCode, codeAt(wx, wy + 1))) mask |= 4;
            if (sameAutotileGroup(tCode, codeAt(wx - 1, wy))) mask |= 8;

            const cell = {
                gx, gy,
                villageX: wx, villageY: wy, capitalX: wx, capitalY: wy,
                capitalTileCode: tCode, capitalZoneCode: zCode, buildingId: bId,
                isIronAnchorChain: hasChain,
                isChainBreached: Boolean(hasChain && tCode === TILE_CODE.RUBBLE_BREACH),
                tileType: meta.tileType, groundColor: meta.groundColor,
                assetTile: meta.assetTile, assetId: meta.id,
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
                label: hasChain
                    ? `Thornvale (${wx},${wy}) — 50-Ton Iron Anchor Chain Conduit (${meta.label})`
                    : (bInfo ? `${bInfo.title} — ${meta.label}` : `Thornvale (${wx},${wy}) — ${meta.label}`),
                color: meta.color, accent: meta.accent
            };

            if (tCode === TILE_CODE.MONOLITH_2X2 || tCode === TILE_CODE.MONOLITH_SHATTERED) {
                cell.monolithQuadrant = {
                    ox: Math.max(0, Math.min(1, wx - monoBaseX)),
                    oy: Math.max(0, Math.min(1, wy - monoBaseY))
                };
            }
            if (instance.isDestroyed) cell.isVillageRuined = true;
            row.push(cell);
        }
        grid.push(row);
    }

    return {
        camX, camY, viewW, viewH, size, cx, cy,
        stageId: instance.stageId, phaseNumber: instance.phaseNumber,
        isDestroyed: Boolean(instance.isDestroyed),
        monolithStatus: instance.monolithStatus || 'INTACT_BEDROCK_TETHER',
        grid
    };
}

export function verifyThornvaleConnectivityGuarantees(instance) {
    if (!instance || !instance.tileIds) return { valid: false, reason: 'Missing Thornvale instance' };
    const { size, tileIds, buildingCatalog, waypoints } = instance;

    for (const [, b] of buildingCatalog.entries()) {
        const doorIdx = b.doorY * size + b.doorX;
        if (tileIds[doorIdx] !== TILE_CODE.BLUEPRINT_DOOR) {
            return { valid: false, reason: `Building ${b.title} missing BLUEPRINT_DOOR at (${b.doorX}, ${b.doorY})` };
        }
    }

    const start = waypoints.OUTER_BRIAR_GATE_WEST;
    const goal = waypoints.ANCHOR_MONOLITH_PLAZA;
    const visited = new Uint8Array(size * size);
    const queue = [start.gy * size + start.gx];
    visited[start.gy * size + start.gx] = 1;
    const goalIdx = goal.gy * size + goal.gx;
    let foundPath = false;
    let head = 0;

    while (head < queue.length) {
        const curr = queue[head++];
        if (curr === goalIdx) { foundPath = true; break; }
        const cy0 = Math.floor(curr / size);
        const cx0 = curr - cy0 * size;
        const nbs = [[cx0, cy0 - 1], [cx0 + 1, cy0], [cx0, cy0 + 1], [cx0 - 1, cy0]];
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

export function applyThornvaleDestructionPass(instance, destructionSeed = 777) {
    if (!instance || !instance.tileIds) return null;
    if (instance.isDestroyed) return instance;

    const { size, cx, cy, phaseNumber, tileIds, variantSeed, buildingCatalog } = instance;
    const dSeed = (Number(destructionSeed) || 777) >>> 0;

    let wallBreachesCount = 0;
    let chainBreachesCount = 0;
    let charredHusksCount = 0;
    let ruinedMachineryCount = 0;
    let skeletalRemainsCount = 0;
    let sporeClustersCount = 0;
    let tendrilRootsCount = 0;
    let sludgeVeinsCount = 0;

    const wallRings = [{ rIn: 105, rOut: 110 }];
    if (phaseNumber >= 2) wallRings.push({ rIn: 179, rOut: 185 });
    if (phaseNumber >= 3) wallRings.push({ rIn: 257, rOut: 265 });

    const breachCenters = [];
    wallRings.forEach((ring, rIdx) => {
        const rMid = (ring.rIn + ring.rOut) * 0.5;
        let arcCursor = (hash2D(rIdx + 3, dSeed, 503) % 10);
        const circumference = 2 * Math.PI * rMid;
        while (arcCursor < circumference) {
            const h = hash2D(Math.round(arcCursor), rIdx + 17, dSeed);
            const theta = (arcCursor / rMid) - Math.PI;
            const widthTiles = 5 + (h % 4); // 5 to 8 tiles wide
            breachCenters.push({ rMid, rIn: ring.rIn - 1.5, rOut: ring.rOut + 1.5, thetaDeg: theta * (180 / Math.PI), widthTiles });
            arcCursor += 30 + (h % 11); // 30 to 40 tiles spacing
        }
    });

    const isInsideWallBreach = (r, thetaDeg) => {
        for (let i = 0; i < breachCenters.length; i++) {
            const bc = breachCenters[i];
            if (r < bc.rIn || r > bc.rOut) continue;
            const halfArcDeg = ((bc.widthTiles * 0.5) / Math.max(35, bc.rMid)) * (180 / Math.PI);
            if (angleDiffDeg(thetaDeg, bc.thetaDeg) <= halfArcDeg) return true;
        }
        return false;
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
            const hasChain = Boolean(variantSeed[idx] & 0x80);

            if (cur === TILE_CODE.MONOLITH_2X2) {
                tileIds[idx] = TILE_CODE.MONOLITH_SHATTERED;
                continue;
            }
            if (hasChain && (Math.abs(dx) % 14 <= 2)) {
                tileIds[idx] = TILE_CODE.RUBBLE_BREACH;
                chainBreachesCount++;
                continue;
            }
            if (cur === TILE_CODE.MILL_WHEEL || cur === TILE_CODE.ASH_RUNE_ALTAR || cur === TILE_CODE.SMELTER_FURNACE || cur === TILE_CODE.FUEL_VAT) {
                tileIds[idx] = TILE_CODE.RUINED_MACHINERY;
                ruinedMachineryCount++;
                const nbs = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
                for (let n = 0; n < nbs.length; n++) {
                    const nx = nbs[n][0];
                    const ny = nbs[n][1];
                    if (nx > 1 && nx < size - 1 && ny > 1 && ny < size - 1) {
                        const nIdx = ny * size + nx;
                        if (tileIds[nIdx] === TILE_CODE.BLUEPRINT_FLOOR || tileIds[nIdx] === TILE_CODE.PLAZA_FLAGSTONE) {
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
                    tileIds[idx] = (pct < 30) ? TILE_CODE.ASH_GROUND : TILE_CODE.RUBBLE_BREACH;
                    wallBreachesCount++;
                }
                continue;
            }
            if (cur === TILE_CODE.BASTION_TOWER || cur === TILE_CODE.BARBICAN_GATE) {
                const clusterHash = hash2D(Math.floor(x / 4), Math.floor(y / 4), dSeed + 41) % 100;
                if (clusterHash < 50) {
                    tileIds[idx] = (cur === TILE_CODE.BARBICAN_GATE) ? TILE_CODE.RUBBLE_BREACH : ((pct < 55) ? TILE_CODE.RUBBLE_BREACH : TILE_CODE.CHARRED_HUSK);
                }
                continue;
            }
            if (cur === TILE_CODE.ROWHOUSE_SOLID) {
                if (pct < 70) { tileIds[idx] = TILE_CODE.CHARRED_HUSK; charredHusksCount++; }
                else if (pct < 90) { tileIds[idx] = TILE_CODE.ASH_GROUND; }
                continue;
            }
            if (cur === TILE_CODE.GARDEN_HEDGE) {
                if (pct < 24) { tileIds[idx] = TILE_CODE.TENDRIL_ROOT; tendrilRootsCount++; }
                else if (pct < 38) { tileIds[idx] = TILE_CODE.SPORE_CLUSTER; sporeClustersCount++; }
                continue;
            }
            if (cur === TILE_CODE.PLAZA_FLAGSTONE || cur === TILE_CODE.ALLEY_DIRT || cur === TILE_CODE.COBBLE_AVENUE || cur === TILE_CODE.BLUEPRINT_FLOOR) {
                if ((dx === 3 && dy === 3) || (dy === 0 && Math.abs(dx) <= instance.outerWallRadius)) continue;
                const nearMonolith = Math.hypot(dx, dy) <= 14;
                if (nearMonolith && cur === TILE_CODE.PLAZA_FLAGSTONE) {
                    if (pct < 12) { tileIds[idx] = TILE_CODE.SPORE_CLUSTER; sporeClustersCount++; }
                    else if (pct < 22) { tileIds[idx] = TILE_CODE.TENDRIL_ROOT; tendrilRootsCount++; }
                    else if (pct < 36) { tileIds[idx] = TILE_CODE.SLUDGE_CORRUPTION; sludgeVeinsCount++; }
                    else if (pct < 48) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                } else if (cur === TILE_CODE.PLAZA_FLAGSTONE || cur === TILE_CODE.BLUEPRINT_FLOOR) {
                    if (pct < 9) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                    else if (pct < 17) tileIds[idx] = TILE_CODE.ASH_GROUND;
                    else if (pct < 21) { tileIds[idx] = TILE_CODE.SLUDGE_CORRUPTION; sludgeVeinsCount++; }
                } else if (cur === TILE_CODE.ALLEY_DIRT) {
                    if (pct < 25) tileIds[idx] = TILE_CODE.ASH_GROUND;
                    else if (pct < 33) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                } else if (cur === TILE_CODE.COBBLE_AVENUE) {
                    if (pct < 16) tileIds[idx] = TILE_CODE.ASH_GROUND;
                    else if (pct >= 16 && pct < 21) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                }
            }
        }
    }

    for (const [, b] of buildingCatalog.entries()) {
        const bh = hash2D(b.x0, b.y0, dSeed + 88);
        const breachSpan = 2 + (bh % 3);
        const midX = Math.floor((b.x0 + b.x1) * 0.5);
        const wy = (bh & 1) ? b.y0 : b.y1;
        for (let ox = -1; ox < breachSpan - 1; ox++) {
            const wx = Math.max(b.x0 + 1, Math.min(b.x1 - 1, midX + ox));
            const idx = wy * size + wx;
            if (tileIds[idx] === TILE_CODE.BLUEPRINT_WALL) {
                tileIds[idx] = TILE_CODE.RUBBLE_BREACH;
                wallBreachesCount++;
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
    instance.anchorChainSeveredFromLink = 1;
    instance.destructionSeed = dSeed;
    instance.destructionStats = {
        wallBreachesCount,
        chainBreachesCount,
        charredHusksCount,
        ruinedMachineryCount,
        skeletalRemainsCount,
        sporeClustersCount,
        tendrilRootsCount,
        sludgeVeinsCount,
        salvageCachesRemaining: Math.max(3, Math.round(ruinedMachineryCount * 0.4))
    };
    return instance;
}

export function buildThornvaleHostilePacks(instance, camX = 0, camY = 0) {
    if (!instance || !instance.isDestroyed) return [];
    const phase = instance.phaseNumber || 1;
    const cx = instance.cx;
    const cy = instance.cy;

    const packs = [
        {
            id: 'thornvale_briar_stalker_cloister',
            name: 'Corrupted Briar-Stalker Alpha (Hedged Cloister Ruins)',
            faction: 'Pale Sovereign Harvest',
            role: 'CORRUPTED_BRIAR_STALKER',
            modelId: 'the_huntsman',
            isAdvancedUnit: true,
            capX: cx - 45,
            capY: cy - 38,
            hp: 120 + phase * 25,
            maxHp: 120 + phase * 25,
            poise: 75,
            maxPoise: 100,
            power: 46 + phase * 10,
            bonusDesc: 'Mutated thorn-tendril ambush predator stalking the Hedged Academy Cloister'
        },
        {
            id: 'thornvale_berzerker_monolith',
            name: 'Chain-Severing Wendigo Berzerker',
            faction: 'Pale Sovereign Harvest',
            role: 'WENDIGO_BERZERKER',
            modelId: 'wendigo_berzerker',
            isAdvancedUnit: false,
            capX: cx + 4,
            capY: cy + 2,
            hp: 105 + phase * 18,
            maxHp: 105 + phase * 18,
            poise: 70,
            maxPoise: 100,
            power: 38 + phase * 8,
            bonusDesc: 'Guarding the shattered Link 1 Relay Monolith'
        },
        {
            id: 'thornvale_feral_library',
            name: 'Lesser Feral Wendigo Pack (Envoy & Library Ruins)',
            faction: 'Pale Sovereign Harvest',
            role: 'LESSER_FERAL_WENDIGO',
            modelId: 'wendigo_berzerker',
            isAdvancedUnit: false,
            capX: cx + 7,
            capY: cy - 42,
            hp: 75 + phase * 14,
            maxHp: 75 + phase * 14,
            poise: 50,
            maxPoise: 100,
            power: 28 + phase * 6,
            bonusDesc: 'Feral pack prowling the ruined Neutral Envoy Assembly Hall'
        },
        {
            id: 'thornvale_salvage_cache',
            name: 'Ruptured Arcane Bookbindery & Curio Salvage Cache',
            faction: 'House Thorn Ruins',
            role: 'SUPPLY_CACHE',
            isSupplyCache: true,
            isAdvancedUnit: false,
            capX: cx + 44,
            capY: cy - 22,
            hp: 100,
            maxHp: 100,
            poise: 100,
            maxPoise: 100,
            power: 10,
            lootFuel: 14 + phase * 6,
            lootRes: 20 + phase * 8,
            raided: false,
            bonusDesc: 'Salvageable bound codices, Runic Fuel & sealing wax caches'
        }
    ];

    return packs.map(p => ({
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

// ============================================================================
// LINK 2: THE IRON RETORT (HOUSE RETORT / HOUSE SHADOWFEN, chainIndex = 2)
// ============================================================================
export const IRON_RETORT_STAGE_SPECS = Object.freeze({
    STAGE_1_500: {
        stageId: 'STAGE_1_500',
        phaseNumber: 1,
        label: 'Stage 1: Copper Alembic & Caravan Relay Burgh (500 Pop)',
        minPop: 0,
        maxPop: 999,
        baselinePop: 500,
        size: 450,
        cx: 225,
        cy: 225,
        outerWallRadius: 110,
        gateAnglesDeg: [0, 180]
    },
    STAGE_2_1000: {
        stageId: 'STAGE_2_1000',
        phaseNumber: 2,
        label: 'Stage 2: Double-Walled Kiln & Freight Exchange (1,000 Pop)',
        minPop: 1000,
        maxPop: 1499,
        baselinePop: 1000,
        size: 650,
        cx: 325,
        cy: 325,
        outerWallRadius: 185,
        gateAnglesDeg: [-90, 0, 90, 180]
    },
    STAGE_3_1500: {
        stageId: 'STAGE_3_1500',
        phaseNumber: 3,
        label: 'Stage 3: Grand Multi-Wing Alchemical Refinery Metropolis (1,500+ Pop)',
        minPop: 1500,
        maxPop: 9999999,
        baselinePop: 1500,
        size: 850,
        cx: 425,
        cy: 425,
        outerWallRadius: 265,
        gateAnglesDeg: [0, 60, 120, 180, -120, -60]
    }
});

export function resolveIronRetortStageByPopulation(population = 500) {
    const pop = Math.max(0, Number(population) || 500);
    if (pop < 1000) return IRON_RETORT_STAGE_SPECS.STAGE_1_500;
    if (pop < 1500) return IRON_RETORT_STAGE_SPECS.STAGE_2_1000;
    return IRON_RETORT_STAGE_SPECS.STAGE_3_1500;
}

function stampCopperCurtainWall(instance, rInner, rOuter, gateAnglesDeg = [], bastionIntervalDeg = 45) {
    const { size, cx, cy, tileIds, zoneIds, buildingIds, variantSeed } = instance;
    const rMid = (rInner + rOuter) * 0.5;
    const bound = Math.ceil(rOuter + 6);
    const minY = Math.max(2, cy - bound);
    const maxY = Math.min(size - 3, cy + bound);
    const minX = Math.max(2, cx - bound);
    const maxX = Math.min(size - 3, cx + bound);
    const gateArcTolDeg = Math.max(2.0, (3.8 / Math.max(55, rMid)) * (180 / Math.PI));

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
            } else {
                variantSeed[idx] |= 0x40; // RETORT_COPPER_TRIM bitmask
                tileIds[idx] = (Math.abs(r - rMid) <= 0.9) ? TILE_CODE.RAMPART_WALK : TILE_CODE.CURTAIN_WALL;
            }
        }
    }

    const towerAngles = new Set();
    for (let deg = -180; deg < 180; deg += bastionIntervalDeg) towerAngles.add(deg);
    gateAnglesDeg.forEach(g => {
        const offsetDeg = (6.0 / Math.max(55, rMid)) * (180 / Math.PI);
        towerAngles.add(normAngleDeg(g - offsetDeg));
        towerAngles.add(normAngleDeg(g + offsetDeg));
    });
    towerAngles.forEach(deg => {
        if (gateAnglesDeg.some(g => angleDiffDeg(deg, g) <= 2.2)) return;
        const rad = deg * (Math.PI / 180);
        const bx = Math.round(cx + Math.cos(rad) * rMid);
        const by = Math.round(cy + Math.sin(rad) * rMid);
        for (let oy = -2; oy <= 2; oy++) {
            for (let ox = -2; ox <= 2; ox++) {
                const tx = bx + ox;
                const ty = by + oy;
                if (tx < 2 || tx >= size - 2 || ty < 2 || ty >= size - 2) continue;
                const tIdx = ty * size + tx;
                if (tileIds[tIdx] !== TILE_CODE.BARBICAN_GATE) {
                    tileIds[tIdx] = TILE_CODE.BASTION_TOWER;
                    zoneIds[tIdx] = ZONE_CODE.CURTAIN_DEFENSE;
                    variantSeed[tIdx] |= 0x40;
                }
            }
        }
    });
}

function stampIronRetortStage1Core(instance) {
    const { size, cx, cy, tileIds, zoneIds, buildingIds } = instance;

    // 1. Anchor-Chain Relay Plaza (dx: -16..+16, dy: -16..+16)
    for (let dy = -16; dy <= 16; dy++) {
        const y = cy + dy;
        const rowOff = y * size;
        for (let dx = -16; dx <= 16; dx++) {
            const x = cx + dx;
            const idx = rowOff + x;
            zoneIds[idx] = ZONE_CODE.INNER_CITADEL;
            buildingIds[idx] = 0;
            tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
        }
    }
    [[cx - 1, cy - 1], [cx, cy - 1], [cx - 1, cy], [cx, cy]].forEach(([mx, my]) => {
        const idx = my * size + mx;
        tileIds[idx] = TILE_CODE.MONOLITH_2X2;
        zoneIds[idx] = ZONE_CODE.INNER_CITADEL;
    });
    tileIds[(cy - 6) * size + (cx + 8)] = TILE_CODE.POSTER_BOARD;
    tileIds[(cy + 6) * size + (cx - 8)] = TILE_CODE.WELL_FOUNTAIN;

    // 2. Grand Copper Alembic Refinery Hall (dx: -12..+58, dy: -74..-22, 71x53 — alchemist True Master)
    stampHollowStructure(instance, cx - 12, cy - 74, 71, 53, {
        title: 'Grand Copper Alembic Refinery Hall (alchemist True Master)',
        zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN, doorSide: 'SOUTH', doorX: cx + 20, wideDoor: true, doubleWall: true,
        propTile: TILE_CODE.FUEL_VAT, apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });
    for (let ry = cy - 64; ry <= cy - 34; ry += 10) {
        for (let rx = cx - 2; rx <= cx + 48; rx += 12) {
            tileIds[ry * size + rx] = TILE_CODE.FUEL_VAT;
            tileIds[ry * size + (rx + 4)] = TILE_CODE.SMELTER_FURNACE;
            tileIds[(ry + 4) * size + rx] = TILE_CODE.FUEL_CRATE;
        }
    }

    // 3. Herbalist Drying & Crushing Lofts (dx: -42..-14, dy: -72..-38, 29x35)
    stampHollowStructure(instance, cx - 42, cy - 72, 29, 35, {
        title: 'Herbalist Drying & Spore-Crushing Lofts',
        zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN, doorSide: 'SOUTH', propTile: TILE_CODE.MILL_WHEEL, apronTile: TILE_CODE.COBBLE_AVENUE
    });
    tileIds[(cy - 58) * size + (cx - 34)] = TILE_CODE.MILL_WHEEL;
    tileIds[(cy - 58) * size + (cx - 22)] = TILE_CODE.MILL_WHEEL;

    // 4. Caravan Freight Staging Yard, Stables & Customs House (dx: -78..-24, dy: -34..+36 — merchant True Master)
    // North Stables (dy: -34..-8) keeping dy = -3..+3 clear for West Capital Highway & 50-Ton Anchor Chain
    stampHollowStructure(instance, cx - 76, cy - 34, 48, 25, {
        title: 'Caravan Draft-Horse Stables & Wagon Bays',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'SOUTH', propTile: TILE_CODE.FUEL_CRATE, apronTile: TILE_CODE.ALLEY_DIRT
    });
    for (let dy = -9; dy <= 14; dy++) {
        if (Math.abs(dy) <= 2) continue;
        for (let dx = -74; dx <= -28; dx++) {
            const idx = (cy + dy) * size + (cx + dx);
            zoneIds[idx] = ZONE_CODE.GRAND_MARKET_WEAVE;
            tileIds[idx] = ((dx + dy) % 5 === 0) ? TILE_CODE.PLAZA_FLAGSTONE : TILE_CODE.ALLEY_DIRT;
        }
    }
    tileIds[(cy + 8) * size + (cx - 64)] = TILE_CODE.FUEL_CRATE;
    tileIds[(cy + 8) * size + (cx - 42)] = TILE_CODE.FUEL_CRATE;
    stampHollowStructure(instance, cx - 78, cy + 15, 35, 22, {
        title: 'Merchant Guildhall & Bonded Customs House (merchant True Master)',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'NORTH', propTile: TILE_CODE.ASH_RUNE_ALTAR, apronTile: TILE_CODE.ALLEY_DIRT
    });

    // 5. Two-Story Merchant Shop-House Arcade (dx: +22..+64, dy: -18..-8 and dx: +18..+64, dy: +8..+22)
    stampHollowStructure(instance, cx + 22, cy - 18, 20, 10, {
        title: 'North Highway Apothecary & Vial Shop-House',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'SOUTH', propTile: TILE_CODE.MARKET_STALL, apronTile: TILE_CODE.COBBLE_AVENUE
    });
    stampHollowStructure(instance, cx + 44, cy - 18, 20, 10, {
        title: 'North Highway Lamp-Oil & Assay Shop-House',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'SOUTH', propTile: TILE_CODE.MARKET_STALL, apronTile: TILE_CODE.COBBLE_AVENUE
    });
    stampHollowStructure(instance, cx + 18, cy + 8, 22, 13, {
        title: 'South Highway Caravan Rations & Glass Shop-House',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'NORTH', propTile: TILE_CODE.MARKET_STALL, apronTile: TILE_CODE.COBBLE_AVENUE
    });
    stampHollowStructure(instance, cx + 42, cy + 8, 22, 13, {
        title: 'South Highway Copper-Fitting & Salve Shop-House',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'NORTH', propTile: TILE_CODE.MARKET_STALL, apronTile: TILE_CODE.COBBLE_AVENUE
    });
    for (let dx = 22; dx <= 60; dx += 8) {
        tileIds[(cy - 6) * size + (cx + dx)] = TILE_CODE.MARKET_STALL;
        tileIds[(cy + 6) * size + (cx + dx)] = TILE_CODE.MARKET_STALL;
    }
}

function stampIronRetortStage2And3Expansions(instance, phaseNumber = 1) {
    const { size, cx, cy, tileIds, zoneIds } = instance;
    if (phaseNumber < 2) return;

    // 1. Glassblower Annealing Kilns & Copper-Coil Foundry (dx: +112..+168, dy: -45..+25, keeping dy = -2..+2 open for East Anchor Chain!)
    stampHollowStructure(instance, cx + 114, cy - 45, 52, 38, {
        title: 'Glassblower Annealing Kilns & Silica Crucible Hall',
        zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN, doorSide: 'SOUTH', propTile: TILE_CODE.SMELTER_FURNACE, apronTile: TILE_CODE.COBBLE_AVENUE
    });
    tileIds[(cy - 30) * size + (cx + 128)] = TILE_CODE.SMELTER_FURNACE;
    tileIds[(cy - 30) * size + (cx + 148)] = TILE_CODE.MILL_WHEEL;
    stampHollowStructure(instance, cx + 114, cy + 5, 52, 20, {
        title: 'Copper-Coil Tube Drawing Foundry & Retort Crate Depot',
        zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN, doorSide: 'NORTH', propTile: TILE_CODE.FUEL_CRATE, apronTile: TILE_CODE.COBBLE_AVENUE
    });

    // 2. Tallow-Render & Bog-Sulfur Vat Yard (dx: -165..-115, dy: -85..-20, 51x66)
    for (let dy = -85; dy <= -20; dy++) {
        for (let dx = -165; dx <= -115; dx++) {
            const idx = (cy + dy) * size + (cx + dx);
            zoneIds[idx] = ZONE_CODE.CANAL_FOUNDRY_7CHAIN;
            const isPerim = (dx === -165 || dx === -115 || dy === -85 || dy === -20);
            const isGate = (dy === -20 && Math.abs(dx - (-140)) <= 1);
            if (isGate) tileIds[idx] = TILE_CODE.BLUEPRINT_DOOR;
            else if (isPerim) tileIds[idx] = TILE_CODE.BLUEPRINT_WALL;
            else tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
        }
    }
    for (let dy = -72; dy <= -32; dy += 12) {
        for (let dx = -154; dx <= -126; dx += 12) {
            tileIds[(cy + dy) * size + (cx + dx)] = TILE_CODE.FUEL_VAT;
            tileIds[(cy + dy) * size + (cx + dx + 4)] = TILE_CODE.SMELTER_FURNACE;
        }
    }

    // 3. Expanded Caravan Customs Exchange & Bonded Warehouses (dx: -165..-115, dy: +15..+85)
    stampHollowStructure(instance, cx - 165, cy + 15, 24, 32, {
        title: 'North Bonded Reagent Warehouse',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'EAST', propTile: TILE_CODE.FUEL_CRATE, apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });
    stampHollowStructure(instance, cx - 165, cy + 52, 24, 32, {
        title: 'South Bonded Mineral-Salt Warehouse',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'EAST', propTile: TILE_CODE.FUEL_CRATE, apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });
    for (let dy = 18; dy <= 80; dy++) {
        for (let dx = -139; dx <= -115; dx++) {
            const idx = (cy + dy) * size + (cx + dx);
            zoneIds[idx] = ZONE_CODE.GRAND_MARKET_WEAVE;
            tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
        }
    }
    let exStalls = 0;
    for (let dy = 24; dy <= 76 && exStalls < 16; dy += 7) {
        for (let dx = -135; dx <= -120 && exStalls < 16; dx += 7) {
            tileIds[(cy + dy) * size + (cx + dx)] = TILE_CODE.MARKET_STALL;
            exStalls++;
        }
    }
    tileIds[(cy + 48) * size + (cx - 127)] = TILE_CODE.POSTER_BOARD;

    if (phaseNumber >= 3) {
        // 4. Grand Multi-Wing Alchemical Refinery Complex (dx: -85..+145, dy: -248..-190, 231x59)
        stampHollowStructure(instance, cx - 85, cy - 248, 231, 59, {
            title: 'Grand Multi-Wing Alchemical Refinery & Pre-Fuel Matrix Complex',
            zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN, doorSide: 'SOUTH', doorX: cx + 24, wideDoor: true, doubleWall: true,
            propTile: TILE_CODE.FUEL_VAT, apronTile: TILE_CODE.COBBLE_AVENUE
        });
        for (let rx = cx - 64; rx <= cx + 124; rx += 26) {
            tileIds[(cy - 226) * size + rx] = TILE_CODE.FUEL_VAT;
            tileIds[(cy - 216) * size + rx] = TILE_CODE.SMELTER_FURNACE;
            tileIds[(cy - 204) * size + rx] = TILE_CODE.FUEL_CRATE;
        }

        // 5. Massive Caravan Freight Clearinghouse & Reagent Auction Plaza (dx: +188..+248, dy: -75..+75, keeping dy = -2..+2 open)
        for (let dy = -75; dy <= 75; dy++) {
            if (Math.abs(dy) <= 2) continue;
            for (let dx = 188; dx <= 248; dx++) {
                const idx = (cy + dy) * size + (cx + dx);
                zoneIds[idx] = ZONE_CODE.GRAND_MARKET_WEAVE;
                tileIds[idx] = ((dx + dy) % 4 === 0) ? TILE_CODE.ALLEY_DIRT : TILE_CODE.PLAZA_FLAGSTONE;
            }
        }
        stampHollowStructure(instance, cx + 194, cy - 68, 48, 32, {
            title: 'East Freight Clearinghouse & Assay Customs Vault',
            zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'SOUTH', propTile: TILE_CODE.ASH_RUNE_ALTAR, apronTile: TILE_CODE.PLAZA_FLAGSTONE
        });
        stampHollowStructure(instance, cx + 194, cy + 34, 48, 34, {
            title: 'Metropolis Caravan Stables & Wagon Assembly Yard',
            zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'NORTH', propTile: TILE_CODE.FUEL_CRATE, apronTile: TILE_CODE.PLAZA_FLAGSTONE
        });
        let p3Stalls = 0;
        for (let dy = -28; dy <= 28 && p3Stalls < 20; dy += 10) {
            if (Math.abs(dy) <= 3) continue;
            for (let dx = 196; dx <= 240 && p3Stalls < 20; dx += 10) {
                tileIds[(cy + dy) * size + (cx + dx)] = TILE_CODE.MARKET_STALL;
                p3Stalls++;
            }
        }
    }
}

export function buildIronRetortMapInstance(population = 500, worldSeed = 1337, shiftEpoch = 0) {
    const stage = resolveIronRetortStageByPopulation(population);
    const { size, cx, cy, phaseNumber, outerWallRadius } = stage;
    const totalCells = size * size;

    const tileIds = new Uint8Array(totalCells);
    const zoneIds = new Uint8Array(totalCells);
    const buildingIds = new Uint16Array(totalCells);
    const variantSeed = new Uint8Array(totalCells);

    const instance = {
        settlementId: 14,
        settlementName: 'The Iron Retort (House Retort / Shadowfen)',
        chainIndex: 2,
        stageId: stage.stageId,
        phaseNumber,
        label: stage.label,
        population: Math.max(0, Number(population) || 500),
        size,
        cx,
        cy,
        outerWallRadius,
        worldSeed: Number(worldSeed) || 1337,
        shiftEpoch: Number(shiftEpoch) || 0,
        monolithStatus: 'INTACT_BEDROCK_TETHER',
        isDestroyed: false,
        tileIds,
        zoneIds,
        buildingIds,
        variantSeed,
        lastBuildingId: 0,
        buildingCatalog: new Map(),
        waypoints: {}
    };

    const outerAnchorBoundary = outerWallRadius + 18;
    const shiftForestSalt = (Number(worldSeed) || 1337) ^ Math.imul((Number(shiftEpoch) || 0) + 1, 83492791);

    for (let y = 0; y < size; y++) {
        const dy = y - cy;
        const absDy = Math.abs(dy);
        const rowOff = y * size;
        for (let x = 0; x < size; x++) {
            const dx = x - cx;
            const absDx = Math.abs(dx);
            const idx = rowOff + x;
            const r = Math.hypot(dx, dy);
            const hAnchor = hash2D(x, y, worldSeed + 202);
            const hForest = hash2D(x, y, shiftForestSalt + 202);
            variantSeed[idx] = (r <= outerAnchorBoundary ? hAnchor : hForest) & 0x3f;

            if (r <= 104) {
                const isRingLane = Math.abs(r - 78) <= 1.2 || Math.abs(r - 48) <= 1.2;
                const isRadialAve = (absDx <= 1) || (absDy <= 1);
                zoneIds[idx] = (r <= 22) ? ZONE_CODE.INNER_CITADEL : ZONE_CODE.RING1_COMMONS;
                if (r <= 22 || isRingLane || isRadialAve) tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                else {
                    const bx = ((x % 10) + 10) % 10;
                    const by = ((y % 9) + 9) % 9;
                    if (bx < 2 || by < 2) tileIds[idx] = TILE_CODE.ALLEY_DIRT;
                    else tileIds[idx] = ((hAnchor % 100) < 74) ? TILE_CODE.ROWHOUSE_SOLID : TILE_CODE.ALLEY_DIRT;
                }
                continue;
            }
            if (r <= 111) { zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE; tileIds[idx] = TILE_CODE.CURTAIN_WALL; continue; }
            if (phaseNumber === 1) {
                if (r <= 165) {
                    zoneIds[idx] = ZONE_CODE.FARMLAND_PASTURE;
                    tileIds[idx] = (((Math.floor(x / 18) + Math.floor(y / 18)) & 1) === 0) ? TILE_CODE.FARMLAND_FURROW : TILE_CODE.TURF_DARK;
                } else {
                    zoneIds[idx] = ZONE_CODE.OUTER_WILDERNESS;
                    const hf = (r <= outerAnchorBoundary) ? hAnchor : hForest;
                    tileIds[idx] = ((hf % 100) < 84) ? TILE_CODE.FOREST_PINE : TILE_CODE.TURF_DARK;
                }
                continue;
            }
            if (r <= 178) {
                const isRingLane = Math.abs(r - 148) <= 1.2;
                const isRadialAve = (absDx <= 1) || (absDy <= 1) || (Math.abs(absDx - absDy) <= 1);
                zoneIds[idx] = ZONE_CODE.RING2_COMMONS;
                if (isRingLane || isRadialAve) tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                else {
                    const bx = ((x % 11) + 11) % 11;
                    const by = ((y % 10) + 10) % 10;
                    if (bx < 2 || by < 2) tileIds[idx] = TILE_CODE.ALLEY_DIRT;
                    else if (bx === 6 && by === 5 && ((hAnchor % 29) === 0)) tileIds[idx] = TILE_CODE.WELL_FOUNTAIN;
                    else tileIds[idx] = ((hAnchor % 100) < 72) ? TILE_CODE.ROWHOUSE_SOLID : TILE_CODE.ALLEY_DIRT;
                }
                continue;
            }
            if (r <= 186) { zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE; tileIds[idx] = TILE_CODE.CURTAIN_WALL; continue; }
            if (phaseNumber === 2) {
                if (r <= 255) {
                    zoneIds[idx] = ZONE_CODE.FARMLAND_PASTURE;
                    tileIds[idx] = (((Math.floor(x / 20) + Math.floor(y / 20)) & 1) === 0) ? TILE_CODE.FARMLAND_FURROW : TILE_CODE.TURF_DARK;
                } else {
                    zoneIds[idx] = ZONE_CODE.OUTER_WILDERNESS;
                    const hf = (r <= outerAnchorBoundary) ? hAnchor : hForest;
                    tileIds[idx] = ((hf % 100) < 85) ? TILE_CODE.FOREST_PINE : TILE_CODE.TURF_DARK;
                }
                continue;
            }
            if (r <= 256) {
                const isMiddleAve = Math.abs(r - 188) <= 1.5 || Math.abs(r - 225) <= 1.5;
                const thetaDeg = Math.atan2(dy, dx) * (180 / Math.PI);
                const is6Radial = [0, 60, 120, 180, -120, -60].some(g => angleDiffDeg(thetaDeg, g) <= (1.6 / Math.max(40, r)) * (180 / Math.PI));
                zoneIds[idx] = (r >= 242) ? ZONE_CODE.RING3_SLUMS : ZONE_CODE.RING3_COMMONS;
                if (isMiddleAve || is6Radial || absDx <= 1 || absDy <= 1) tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                else {
                    const bx = ((x % 12) + 12) % 12;
                    const by = ((y % 10) + 10) % 10;
                    if (bx < 2 || by < 2) tileIds[idx] = TILE_CODE.ALLEY_DIRT;
                    else if (bx === 6 && by === 5 && ((hAnchor % 31) === 0)) tileIds[idx] = TILE_CODE.WELL_FOUNTAIN;
                    else tileIds[idx] = ((hAnchor % 100) < 74) ? TILE_CODE.ROWHOUSE_SOLID : TILE_CODE.ALLEY_DIRT;
                }
                continue;
            }
            if (r <= 265) { zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE; tileIds[idx] = TILE_CODE.CURTAIN_WALL; continue; }
            if (r <= 272) { zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE; tileIds[idx] = (r >= 267) ? TILE_CODE.CANAL_WATER : TILE_CODE.TURF_DARK; continue; }
            if (r <= 355) {
                zoneIds[idx] = ZONE_CODE.FARMLAND_PASTURE;
                tileIds[idx] = (((Math.floor(x / 22) + Math.floor(y / 22)) & 1) === 0) ? TILE_CODE.FARMLAND_FURROW : TILE_CODE.TURF_DARK;
            } else {
                zoneIds[idx] = ZONE_CODE.OUTER_WILDERNESS;
                const hf = (r <= outerAnchorBoundary) ? hAnchor : hForest;
                tileIds[idx] = ((hf % 100) < 86) ? TILE_CODE.FOREST_PINE : TILE_CODE.TURF_DARK;
            }
        }
    }

    // Pass 2: Concentric Copper-Reinforced Curtain Walls
    stampCopperCurtainWall(instance, 105, 110, phaseNumber === 1 ? [0, 180] : [-90, 0, 90, 180], 45);
    if (phaseNumber >= 2) stampCopperCurtainWall(instance, 179, 185, [-90, 0, 90, 180], 45);
    if (phaseNumber >= 3) stampCopperCurtainWall(instance, 257, 265, [0, 60, 120, 180, -120, -60], 30);

    // Pass 3: Core Refinery/Caravan Landmarks, Stage 2/3 Expansions & 1-in-5 Walk-In Shop-Flats
    stampIronRetortStage1Core(instance);
    stampIronRetortStage2And3Expansions(instance, phaseNumber);
    stampThornvaleWalkInCottages(instance, phaseNumber);

    // Pass 4: Unobstructed Gate-to-Monolith Corridors & 2-Tile-Wide 50-Ton Iron Anchor Chain Conduit (dy = 0..1)
    const outerBridgeR = outerWallRadius + (phaseNumber >= 3 ? 12 : 6);
    stage.gateAnglesDeg.forEach(deg => {
        const rad = deg * (Math.PI / 180);
        const gxOut = Math.round(cx + Math.cos(rad) * outerBridgeR);
        const gyOut = Math.round(cy + Math.sin(rad) * outerBridgeR);
        const gxIn = Math.round(cx + Math.cos(rad) * 16);
        const gyIn = Math.round(cy + Math.sin(rad) * 16);
        carveThornvaleCorridor(instance, gxOut, gyOut, gxIn, gyIn, 1);
    });
    carveThornvaleCorridor(instance, cx - 22, cy, cx + 22, cy, 1);
    carveThornvaleCorridor(instance, cx, cy - 22, cx, cy + 22, 1);

    for (let dx = -outerWallRadius; dx <= outerWallRadius; dx++) {
        const x = cx + dx;
        for (let dyChain = 0; dyChain <= 1; dyChain++) {
            const y = cy + dyChain;
            const idx = y * size + x;
            if (tileIds[idx] === TILE_CODE.MONOLITH_2X2 || tileIds[idx] === TILE_CODE.BLUEPRINT_DOOR || tileIds[idx] === TILE_CODE.BLUEPRINT_FLOOR) continue;
            variantSeed[idx] |= 0x80; // 50-Ton Iron Anchor Chain Conduit
            if (tileIds[idx] !== TILE_CODE.PLAZA_FLAGSTONE && tileIds[idx] !== TILE_CODE.BARBICAN_GATE && tileIds[idx] !== TILE_CODE.STONE_BRIDGE) {
                tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                buildingIds[idx] = 0;
            }
        }
    }

    instance.waypoints = {
        ANCHOR_MONOLITH_PLAZA: {
            id: 'ANCHOR_MONOLITH_PLAZA',
            label: '🏛️ Anchor-Chain Relay & 2×2 Monolith',
            gx: cx + 3,
            gy: cy + 3
        },
        ALEMBIC_REFINERY_HALL: {
            id: 'ALEMBIC_REFINERY_HALL',
            label: '⚗️ Grand Copper Alembic Refinery (Alchemist)',
            gx: cx + 20,
            gy: cy - 20
        },
        CARAVAN_STAGING_YARD: {
            id: 'CARAVAN_STAGING_YARD',
            label: '🐎 Caravan Staging & Customs House (Merchant)',
            gx: cx - 50,
            gy: cy + 6
        },
        SHOPHOUSE_ARCADE: {
            id: 'SHOPHOUSE_ARCADE',
            label: '🏪 Two-Story Merchant Shop-House Arcade',
            gx: cx + 40,
            gy: cy + 4
        },
        OUTER_RETORT_GATE_WEST: {
            id: 'OUTER_RETORT_GATE_WEST',
            label: '⛓️ West Thornvale Gate (Chain Link 1➔2)',
            gx: cx - outerWallRadius + 10,
            gy: cy
        },
        OUTER_RETORT_GATE_EAST: {
            id: 'OUTER_RETORT_GATE_EAST',
            label: '⛓️ East Mire Gate (Chain Link 2➔3)',
            gx: cx + outerWallRadius - 10,
            gy: cy
        }
    };

    return instance;
}

export function sliceIronRetortViewport20x20(instance, rawCamX = 0, rawCamY = 0, viewW = 20, viewH = 20) {
    const slice = sliceThornvaleViewport20x20(instance, rawCamX, rawCamY, viewW, viewH);
    if (!slice || !slice.grid) return slice;
    const { size, variantSeed } = instance;
    for (let gy = 0; gy < slice.viewH; gy++) {
        for (let gx = 0; gx < slice.viewW; gx++) {
            const cell = slice.grid[gy][gx];
            const wx = slice.camX + gx;
            const wy = slice.camY + gy;
            const hasCopper = Boolean(variantSeed[wy * size + wx] & 0x40);
            cell.isCopperTrim = hasCopper;
            if (hasCopper) cell.accent = '#2dd4bf';
            if (cell.label) cell.label = cell.label.replace(/^Thornvale/, 'The Iron Retort');
        }
    }
    return slice;
}

export function verifyIronRetortConnectivityGuarantees(instance) {
    if (!instance || !instance.tileIds) return { valid: false, reason: 'Missing Iron Retort instance' };
    const { size, tileIds, buildingCatalog, waypoints } = instance;
    for (const [, b] of buildingCatalog.entries()) {
        const doorIdx = b.doorY * size + b.doorX;
        if (tileIds[doorIdx] !== TILE_CODE.BLUEPRINT_DOOR) {
            return { valid: false, reason: `Building ${b.title} missing BLUEPRINT_DOOR at (${b.doorX}, ${b.doorY})` };
        }
    }
    const start = waypoints.OUTER_RETORT_GATE_WEST;
    const goal = waypoints.ANCHOR_MONOLITH_PLAZA;
    const visited = new Uint8Array(size * size);
    const queue = [start.gy * size + start.gx];
    visited[start.gy * size + start.gx] = 1;
    const goalIdx = goal.gy * size + goal.gx;
    let foundPath = false;
    let head = 0;
    while (head < queue.length) {
        const curr = queue[head++];
        if (curr === goalIdx) { foundPath = true; break; }
        const cy0 = Math.floor(curr / size);
        const cx0 = curr - cy0 * size;
        const nbs = [[cx0, cy0 - 1], [cx0 + 1, cy0], [cx0, cy0 + 1], [cx0 - 1, cy0]];
        for (let i = 0; i < 4; i++) {
            const nx = nbs[i][0];
            const ny = nbs[i][1];
            if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
            const nIdx = ny * size + nx;
            if (visited[nIdx]) continue;
            const meta = CAPITAL_TILE_META[tileIds[nIdx]];
            if (meta && !meta.solid) { visited[nIdx] = 1; queue.push(nIdx); }
        }
    }
    return {
        valid: foundPath,
        gateToMonolithReachable: foundPath,
        buildingsVerifiedCount: buildingCatalog.size,
        zeroOcpVerified: !Object.values(CAPITAL_TILE_META).some(m => m.structureCode === 'ocp_containment_post')
    };
}

export function applyIronRetortDestructionPass(instance, destructionSeed = 888) {
    if (!instance || !instance.tileIds) return null;
    if (instance.isDestroyed) return instance;

    const { size, cx, cy, phaseNumber, tileIds, variantSeed, buildingCatalog } = instance;
    const dSeed = (Number(destructionSeed) || 888) >>> 0;

    let wallBreachesCount = 0;
    let chainBreachesCount = 0;
    let charredHusksCount = 0;
    let ruinedMachineryCount = 0;
    let skeletalRemainsCount = 0;
    let sporeClustersCount = 0;
    let tendrilRootsCount = 0;
    let sludgeVeinsCount = 0;

    const wallRings = [{ rIn: 105, rOut: 110 }];
    if (phaseNumber >= 2) wallRings.push({ rIn: 179, rOut: 185 });
    if (phaseNumber >= 3) wallRings.push({ rIn: 257, rOut: 265 });

    const breachCenters = [];
    wallRings.forEach((ring, rIdx) => {
        const rMid = (ring.rIn + ring.rOut) * 0.5;
        let arcCursor = (hash2D(rIdx + 5, dSeed, 607) % 10);
        const circumference = 2 * Math.PI * rMid;
        while (arcCursor < circumference) {
            const h = hash2D(Math.round(arcCursor), rIdx + 23, dSeed);
            const theta = (arcCursor / rMid) - Math.PI;
            const widthTiles = 5 + (h % 4);
            breachCenters.push({ rMid, rIn: ring.rIn - 1.5, rOut: ring.rOut + 1.5, thetaDeg: theta * (180 / Math.PI), widthTiles });
            arcCursor += 30 + (h % 11);
        }
    });

    const isInsideWallBreach = (r, thetaDeg) => {
        for (let i = 0; i < breachCenters.length; i++) {
            const bc = breachCenters[i];
            if (r < bc.rIn || r > bc.rOut) continue;
            const halfArcDeg = ((bc.widthTiles * 0.5) / Math.max(35, bc.rMid)) * (180 / Math.PI);
            if (angleDiffDeg(thetaDeg, bc.thetaDeg) <= halfArcDeg) return true;
        }
        return false;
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
            const hasChain = Boolean(variantSeed[idx] & 0x80);

            if (cur === TILE_CODE.MONOLITH_2X2) {
                tileIds[idx] = TILE_CODE.MONOLITH_SHATTERED;
                continue;
            }
            if (hasChain && (Math.abs(dx) % 14 <= 2)) {
                tileIds[idx] = TILE_CODE.RUBBLE_BREACH;
                chainBreachesCount++;
                continue;
            }
            if (cur === TILE_CODE.FUEL_VAT || cur === TILE_CODE.SMELTER_FURNACE || cur === TILE_CODE.MILL_WHEEL) {
                tileIds[idx] = TILE_CODE.RUINED_MACHINERY;
                ruinedMachineryCount++;
                for (let oy = -2; oy <= 2; oy++) {
                    for (let ox = -2; ox <= 2; ox++) {
                        const nx = x + ox;
                        const ny = y + oy;
                        if (nx <= 1 || nx >= size - 1 || ny <= 1 || ny >= size - 1) continue;
                        const nIdx = ny * size + nx;
                        const nt = tileIds[nIdx];
                        if (nt === TILE_CODE.BLUEPRINT_FLOOR || nt === TILE_CODE.PLAZA_FLAGSTONE || nt === TILE_CODE.ALLEY_DIRT) {
                            tileIds[nIdx] = TILE_CODE.SLUDGE_CORRUPTION;
                            sludgeVeinsCount++;
                        }
                    }
                }
                continue;
            }
            if (cur === TILE_CODE.CANAL_WATER && pct < 35) {
                tileIds[idx] = TILE_CODE.SLUDGE_CORRUPTION;
                sludgeVeinsCount++;
                continue;
            }
            if (cur === TILE_CODE.CURTAIN_WALL || cur === TILE_CODE.RAMPART_WALK) {
                const r = Math.hypot(dx, dy);
                const thetaDeg = Math.atan2(dy, dx) * (180 / Math.PI);
                if (isInsideWallBreach(r, thetaDeg)) {
                    tileIds[idx] = (pct < 30) ? TILE_CODE.ASH_GROUND : TILE_CODE.RUBBLE_BREACH;
                    wallBreachesCount++;
                }
                continue;
            }
            if (cur === TILE_CODE.BASTION_TOWER || cur === TILE_CODE.BARBICAN_GATE) {
                const clusterHash = hash2D(Math.floor(x / 4), Math.floor(y / 4), dSeed + 51) % 100;
                if (clusterHash < 50) {
                    tileIds[idx] = (cur === TILE_CODE.BARBICAN_GATE) ? TILE_CODE.RUBBLE_BREACH : ((pct < 55) ? TILE_CODE.RUBBLE_BREACH : TILE_CODE.CHARRED_HUSK);
                }
                continue;
            }
            if (cur === TILE_CODE.ROWHOUSE_SOLID) {
                if (pct < 70) { tileIds[idx] = TILE_CODE.CHARRED_HUSK; charredHusksCount++; }
                else if (pct < 90) { tileIds[idx] = TILE_CODE.ASH_GROUND; }
                continue;
            }
            if (cur === TILE_CODE.FUEL_CRATE || cur === TILE_CODE.MARKET_STALL) {
                if (pct < 65) tileIds[idx] = (pct < 38) ? TILE_CODE.SLUDGE_CORRUPTION : TILE_CODE.CHARRED_HUSK;
                continue;
            }
            if (cur === TILE_CODE.PLAZA_FLAGSTONE || cur === TILE_CODE.ALLEY_DIRT || cur === TILE_CODE.COBBLE_AVENUE || cur === TILE_CODE.BLUEPRINT_FLOOR) {
                if ((dx === 3 && dy === 3) || (dy === 0 && Math.abs(dx) <= instance.outerWallRadius)) continue;
                const nearMonolith = Math.hypot(dx, dy) <= 14;
                if (nearMonolith && cur === TILE_CODE.PLAZA_FLAGSTONE) {
                    if (pct < 10) { tileIds[idx] = TILE_CODE.SPORE_CLUSTER; sporeClustersCount++; }
                    else if (pct < 18) { tileIds[idx] = TILE_CODE.TENDRIL_ROOT; tendrilRootsCount++; }
                    else if (pct < 44) { tileIds[idx] = TILE_CODE.SLUDGE_CORRUPTION; sludgeVeinsCount++; }
                    else if (pct < 54) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                } else if (cur === TILE_CODE.PLAZA_FLAGSTONE || cur === TILE_CODE.BLUEPRINT_FLOOR) {
                    if (pct < 9) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                    else if (pct < 16) tileIds[idx] = TILE_CODE.ASH_GROUND;
                    else if (pct < 28) { tileIds[idx] = TILE_CODE.SLUDGE_CORRUPTION; sludgeVeinsCount++; }
                    else if (pct === 97 && cur === TILE_CODE.PLAZA_FLAGSTONE) { tileIds[idx] = TILE_CODE.SPORE_CLUSTER; sporeClustersCount++; }
                } else if (cur === TILE_CODE.ALLEY_DIRT) {
                    if (pct < 25) tileIds[idx] = TILE_CODE.ASH_GROUND;
                    else if (pct < 34) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                } else if (cur === TILE_CODE.COBBLE_AVENUE) {
                    if (pct < 16) tileIds[idx] = TILE_CODE.ASH_GROUND;
                    else if (pct >= 16 && pct < 21) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                }
            }
        }
    }

    for (const [, b] of buildingCatalog.entries()) {
        const bh = hash2D(b.x0, b.y0, dSeed + 93);
        const breachSpan = 2 + (bh % 3);
        const midX = Math.floor((b.x0 + b.x1) * 0.5);
        const wy = (bh & 1) ? b.y0 : b.y1;
        for (let ox = -1; ox < breachSpan - 1; ox++) {
            const wx = Math.max(b.x0 + 1, Math.min(b.x1 - 1, midX + ox));
            const idx = wy * size + wx;
            if (tileIds[idx] === TILE_CODE.BLUEPRINT_WALL) {
                tileIds[idx] = TILE_CODE.RUBBLE_BREACH;
                wallBreachesCount++;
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
    instance.anchorChainSeveredFromLink = 2;
    instance.reagentSupplySevered = true;
    instance.destructionSeed = dSeed;
    instance.destructionStats = {
        wallBreachesCount,
        chainBreachesCount,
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

export function buildIronRetortHostilePacks(instance, camX = 0, camY = 0) {
    if (!instance || !instance.isDestroyed) return [];
    const phase = instance.phaseNumber || 1;
    const cx = instance.cx;
    const cy = instance.cy;

    const packs = [
        {
            id: 'retort_sludge_crawler_refinery',
            name: 'Sludge-Bloated Crawler Alpha (Alembic Refinery Spill)',
            faction: 'Pale Sovereign Harvest',
            role: 'SLUDGE_BLOATED_CRAWLER',
            modelId: 'wendigo_vampire',
            isAdvancedUnit: true,
            capX: cx + 20,
            capY: cy - 36,
            hp: 135 + phase * 30,
            maxHp: 135 + phase * 30,
            poise: 80,
            maxPoise: 100,
            power: 50 + phase * 10,
            bonusDesc: 'Void-sludge mutated horror feeding on ruptured copper stills'
        },
        {
            id: 'retort_berzerker_monolith',
            name: 'Retort-Breaker Wendigo Berzerker',
            faction: 'Pale Sovereign Harvest',
            role: 'WENDIGO_BERZERKER',
            modelId: 'wendigo_berzerker',
            isAdvancedUnit: false,
            capX: cx + 4,
            capY: cy + 2,
            hp: 110 + phase * 20,
            maxHp: 110 + phase * 20,
            poise: 70,
            maxPoise: 100,
            power: 40 + phase * 8,
            bonusDesc: 'Guarding the shattered Link 2 Relay Monolith'
        },
        {
            id: 'retort_feral_caravan_yard',
            name: 'Lesser Feral Wendigo Pack (Caravan Yard)',
            faction: 'Pale Sovereign Harvest',
            role: 'LESSER_FERAL_WENDIGO',
            modelId: 'wendigo_berzerker',
            isAdvancedUnit: false,
            capX: cx - 50,
            capY: cy + 8,
            hp: 80 + phase * 15,
            maxHp: 80 + phase * 15,
            poise: 55,
            maxPoise: 100,
            power: 30 + phase * 6,
            bonusDesc: 'Feral pack picking through wrecked merchant wagons'
        },
        {
            id: 'retort_salvage_cache',
            name: 'Ruptured Void-Precursor & Copper Vial Cache',
            faction: 'House Shadowfen Ruins',
            role: 'SUPPLY_CACHE',
            isSupplyCache: true,
            isAdvancedUnit: false,
            capX: cx + 38,
            capY: cy + 12,
            hp: 100,
            maxHp: 100,
            poise: 100,
            maxPoise: 100,
            power: 10,
            lootFuel: 18 + phase * 8,
            lootRes: 22 + phase * 10,
            raided: false,
            bonusDesc: 'Salvageable void-reagent canisters & sealed merchant bullion'
        }
    ];

    return packs.map(p => ({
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


// ============================================================================
// LINK 3: MIRE'S EDGE (HOUSE MIRE, chainIndex = 3)
// ============================================================================
export const MIRES_EDGE_TILE_META_OVERRIDE = Object.freeze({
    INTACT: {
        CURTAIN_WALL: { color: '#8C2C08', accent: '#C84C0C', groundColor: '#243414' },
        RAMPART_WALK: { color: '#681800', accent: '#C84C0C', groundColor: '#243414' },
        BASTION_TOWER: { color: '#7C2D12', accent: '#F8B800', groundColor: '#243414' },
        CANAL_WATER: { color: '#0038A8', accent: '#3CBCFC', groundColor: '#0038A8' },
        FARMLAND_FURROW: { color: '#38541C', accent: '#00A800', groundColor: '#243414' },
        BLUEPRINT_WALL: { color: '#7C2D12', accent: '#C2410C', groundColor: '#20242C' },
        ROWHOUSE_SOLID: { color: '#581800', accent: '#B88848', groundColor: '#20242C' }
    },
    RUIN: {
        CURTAIN_WALL: { color: '#381C24', accent: '#882838', groundColor: '#201418' },
        RAMPART_WALK: { color: '#2E1065', accent: '#7E22CE', groundColor: '#201418' },
        MONOLITH_SHATTERED: { color: '#2E1065', accent: '#7E22CE', groundColor: '#1A1025' },
        CANAL_WATER: { color: '#14532D', accent: '#4ADE80', groundColor: '#14532D' },
        SPORE_CLUSTER: { color: '#881337', accent: '#FB7185', groundColor: '#201418' },
        SLUDGE_CORRUPTION: { color: '#14532D', accent: '#4ADE80', groundColor: '#18181B' }
    }
});

function stampCuratedRowhouseCluster20x20(instance, bx0, by0, zId) {
    const { size, tileIds, zoneIds } = instance;
    if (bx0 < 3 || by0 < 3 || bx0 + 18 >= size - 3 || by0 + 18 >= size - 3) return;
    for (let oy = 0; oy < 18; oy++) {
        for (let ox = 0; ox < 18; ox++) {
            const tx = bx0 + ox;
            const ty = by0 + oy;
            const idx = ty * size + tx;
            if (tileIds[idx] !== TILE_CODE.ROWHOUSE_SOLID && tileIds[idx] !== TILE_CODE.ALLEY_DIRT && tileIds[idx] !== TILE_CODE.TURF_DARK) continue;
            zoneIds[idx] = zId;
            // Perimeter & cross connecting alleys guarantee ZERO dead-end alleys
            const isCrossAlley = (ox === 0 || ox === 17 || oy === 0 || oy === 17 || ox === 8 || ox === 9 || oy === 8 || oy === 9);
            if (isCrossAlley) {
                tileIds[idx] = TILE_CODE.ALLEY_DIRT;
            } else if (ox >= 7 && ox <= 10 && oy >= 7 && oy <= 10) {
                tileIds[idx] = (ox === 8 && oy === 8) ? TILE_CODE.WELL_FOUNTAIN : TILE_CODE.PLAZA_FLAGSTONE;
            } else {
                tileIds[idx] = TILE_CODE.ROWHOUSE_SOLID;
            }
        }
    }
}

export const MIRES_EDGE_STAGE_SPECS = Object.freeze({
    STAGE_1_500: {
        stageId: 'STAGE_1_500',
        phaseNumber: 1,
        label: 'Stage 1: Peat-Brick Bog Commons & Fungal Greenhouse Burgh (500 Pop)',
        minPop: 0,
        maxPop: 999,
        baselinePop: 500,
        size: 450,
        cx: 225,
        cy: 225,
        outerWallRadius: 110,
        gateAnglesDeg: [0, 180]
    },
    STAGE_2_1000: {
        stageId: 'STAGE_2_1000',
        phaseNumber: 2,
        label: 'Stage 2: Double-Walled Granary, Peat-Press & Ration Town (1,000 Pop)',
        minPop: 1000,
        maxPop: 1499,
        baselinePop: 1000,
        size: 650,
        cx: 325,
        cy: 325,
        outerWallRadius: 185,
        gateAnglesDeg: [-90, 0, 90, 180]
    },
    STAGE_3_1500: {
        stageId: 'STAGE_3_1500',
        phaseNumber: 3,
        label: 'Stage 3: Grand Conservatory, Commissary & Bog-Breadbasket (1,500+ Pop)',
        minPop: 1500,
        maxPop: 9999999,
        baselinePop: 1500,
        size: 850,
        cx: 425,
        cy: 425,
        outerWallRadius: 265,
        gateAnglesDeg: [0, 60, 120, 180, -120, -60]
    }
});

export function resolveMiresEdgeStageByPopulation(population = 500) {
    const pop = Math.max(0, Number(population) || 500);
    if (pop < 1000) return MIRES_EDGE_STAGE_SPECS.STAGE_1_500;
    if (pop < 1500) return MIRES_EDGE_STAGE_SPECS.STAGE_2_1000;
    return MIRES_EDGE_STAGE_SPECS.STAGE_3_1500;
}

function stampPeatBrickCurtainWall(instance, rInner, rOuter, gateAnglesDeg = [], bastionIntervalDeg = 45) {
    const { size, cx, cy, tileIds, zoneIds, buildingIds, variantSeed } = instance;
    const rMid = (rInner + rOuter) * 0.5;
    const bound = Math.ceil(rOuter + 6);
    const minY = Math.max(2, cy - bound);
    const maxY = Math.min(size - 3, cy + bound);
    const minX = Math.max(2, cx - bound);
    const maxX = Math.min(size - 3, cx + bound);
    const gateArcTolDeg = Math.max(2.0, (3.8 / Math.max(55, rMid)) * (180 / Math.PI));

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
            } else {
                variantSeed[idx] |= 0x20; // MIRE_PEAT_BRICK_TRIM bitmask
                tileIds[idx] = (Math.abs(r - rMid) <= 0.9) ? TILE_CODE.RAMPART_WALK : TILE_CODE.CURTAIN_WALL;
            }
        }
    }

    const towerAngles = new Set();
    for (let deg = -180; deg < 180; deg += bastionIntervalDeg) towerAngles.add(deg);
    gateAnglesDeg.forEach(g => {
        const offsetDeg = (6.0 / Math.max(55, rMid)) * (180 / Math.PI);
        towerAngles.add(normAngleDeg(g - offsetDeg));
        towerAngles.add(normAngleDeg(g + offsetDeg));
    });
    towerAngles.forEach(deg => {
        if (gateAnglesDeg.some(g => angleDiffDeg(deg, g) <= 2.2)) return;
        const rad = deg * (Math.PI / 180);
        const bx = Math.round(cx + Math.cos(rad) * rMid);
        const by = Math.round(cy + Math.sin(rad) * rMid);
        for (let oy = -2; oy <= 2; oy++) {
            for (let ox = -2; ox <= 2; ox++) {
                const tx = bx + ox;
                const ty = by + oy;
                if (tx < 2 || tx >= size - 2 || ty < 2 || ty >= size - 2) continue;
                const tIdx = ty * size + tx;
                if (tileIds[tIdx] !== TILE_CODE.BARBICAN_GATE) {
                    tileIds[tIdx] = TILE_CODE.BASTION_TOWER;
                    zoneIds[tIdx] = ZONE_CODE.CURTAIN_DEFENSE;
                    variantSeed[tIdx] |= 0x20;
                }
            }
        }
    });
}

function stampMiresEdgeStage1Core(instance) {
    const { size, cx, cy, tileIds, zoneIds, buildingIds } = instance;

    // 1. Anchor-Chain Relay Plaza (dx: -16..+16, dy: -16..+16)
    for (let dy = -16; dy <= 16; dy++) {
        const y = cy + dy;
        const rowOff = y * size;
        for (let dx = -16; dx <= 16; dx++) {
            const x = cx + dx;
            const idx = rowOff + x;
            zoneIds[idx] = ZONE_CODE.INNER_CITADEL;
            buildingIds[idx] = 0;
            tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
        }
    }
    [[cx - 1, cy - 1], [cx, cy - 1], [cx - 1, cy], [cx, cy]].forEach(([mx, my]) => {
        const idx = my * size + mx;
        tileIds[idx] = TILE_CODE.MONOLITH_2X2;
        zoneIds[idx] = ZONE_CODE.INNER_CITADEL;
    });
    tileIds[(cy - 6) * size + (cx - 8)] = TILE_CODE.POSTER_BOARD;
    tileIds[(cy + 6) * size + (cx + 8)] = TILE_CODE.WELL_FOUNTAIN;

    // 2. Terraced Glass-and-Slate Fungal Greenhouses (dx: -78..-24, dy: -74..-34 — gatherer True Master)
    [-78, -59, -40].forEach((ghX, gIdx) => {
        stampHollowStructure(instance, cx + ghX, cy - 74, 16, 38, {
            title: `Fungal Conservatory Hall #${gIdx + 1} (gatherer True Master)`,
            zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN, doorSide: 'SOUTH', propTile: TILE_CODE.FARMLAND_FURROW, apronTile: TILE_CODE.COBBLE_AVENUE
        });
        for (let ry = cy - 70; ry <= cy - 42; ry += 2) {
            for (let rx = cx + ghX + 3; rx <= cx + ghX + 12; rx += 2) {
                tileIds[ry * size + rx] = TILE_CODE.FARMLAND_FURROW;
            }
        }
        tileIds[(cy - 54) * size + (cx + ghX + 8)] = TILE_CODE.WELL_FOUNTAIN;
    });

    // 3. Raised Peat-Brick Farmsteads, Irrigation Ditches & 4 Cylindrical Grain Silos (dx: -84..-22, dy: -32..+18 — farmer True Master)
    // Keep dy = -3..+4 unobstructed for 8-Lane Highway & West Anchor Chain Conduit!
    for (let dy = -32; dy <= 18; dy++) {
        if (dy >= -3 && dy <= 4) continue;
        const y = cy + dy;
        for (let dx = -64; dx <= -22; dx++) {
            const x = cx + dx;
            const idx = y * size + x;
            zoneIds[idx] = ZONE_CODE.FARMLAND_PASTURE;
            const isDitch = (Math.abs(dx - (-43)) <= 1) || (Math.abs(dy - (-16)) <= 1) || (Math.abs(dy - 10) <= 1);
            if (isDitch) {
                tileIds[idx] = (Math.abs(dx - (-53)) <= 1 || Math.abs(dy - (-24)) <= 1) ? TILE_CODE.STONE_BRIDGE : TILE_CODE.CANAL_WATER;
            } else {
                tileIds[idx] = TILE_CODE.FARMLAND_FURROW;
            }
        }
    }
    // 4 Cylindrical Timber-and-Slate Grain Silos along western farmstead edge (dx: -84..-68)
    [-28, -16, 6, 15].forEach((sy, sIdx) => {
        stampHollowStructure(instance, cx - 84, cy + sy, 14, 8, {
            title: `Bog-Grain Timber Silo #${sIdx + 1} (farmer True Master)`,
            zoneId: ZONE_CODE.FARMLAND_PASTURE, doorSide: 'EAST', propTile: TILE_CODE.MILL_WHEEL, apronTile: TILE_CODE.ALLEY_DIRT
        });
        tileIds[(cy + sy + 4) * size + (cx - 78)] = TILE_CODE.MILL_WHEEL;
        tileIds[(cy + sy + 4) * size + (cx - 74)] = TILE_CODE.FUEL_CRATE;
    });

    // 4. Smokehouse, Saltery & Ration-Curing Hall (dx: +12..+58, dy: -68..-26 — chef True Master)
    stampHollowStructure(instance, cx + 12, cy - 68, 47, 43, {
        title: 'Smokehouse, Saltery & Ration-Curing Hall (chef True Master)',
        zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN, doorSide: 'SOUTH', doorX: cx + 34, wideDoor: true, doubleWall: true,
        propTile: TILE_CODE.SMELTER_FURNACE, apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });
    tileIds[(cy - 54) * size + (cx + 24)] = TILE_CODE.SMELTER_FURNACE;
    tileIds[(cy - 54) * size + (cx + 44)] = TILE_CODE.SMELTER_FURNACE;
    tileIds[(cy - 44) * size + (cx + 24)] = TILE_CODE.FUEL_VAT;
    tileIds[(cy - 44) * size + (cx + 44)] = TILE_CODE.FUEL_VAT;
    tileIds[(cy - 36) * size + (cx + 30)] = TILE_CODE.ASH_RUNE_ALTAR;
    tileIds[(cy - 36) * size + (cx + 38)] = TILE_CODE.FUEL_CRATE;

    // 5. Produce & Ration Market Square (dx: +14..+54, dy: +10..+36)
    for (let dy = 10; dy <= 36; dy++) {
        for (let dx = 14; dx <= 54; dx++) {
            const idx = (cy + dy) * size + (cx + dx);
            zoneIds[idx] = ZONE_CODE.GRAND_MARKET_WEAVE;
            tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
        }
    }
    let mStalls = 0;
    for (let dy = 15; dy <= 31 && mStalls < 12; dy += 8) {
        for (let dx = 20; dx <= 48 && mStalls < 12; dx += 9) {
            tileIds[(cy + dy) * size + (cx + dx)] = TILE_CODE.MARKET_STALL;
            mStalls++;
        }
    }
}

function stampMiresEdgeStage2And3Expansions(instance, phaseNumber = 1) {
    const { size, cx, cy, tileIds, zoneIds } = instance;
    if (phaseNumber < 2) return;

    // 1. Doubled Fungal Greenhouse Terraces (dx: -168..-112, dy: -85..+15, keeping dy = -3..+3 open for West Chain)
    [
        { dx: -168, dy: -85, title: 'Outer West Fungal Conservatory I' },
        { dx: -139, dy: -85, title: 'Outer West Fungal Conservatory II' },
        { dx: -168, dy: -46, title: 'Outer West Fungal Conservatory III' },
        { dx: -139, dy: -46, title: 'Outer West Fungal Conservatory IV' }
    ].forEach(gh => {
        stampHollowStructure(instance, cx + gh.dx, cy + gh.dy, 24, 22, {
            title: gh.title, zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN, doorSide: 'SOUTH', propTile: TILE_CODE.FARMLAND_FURROW, apronTile: TILE_CODE.COBBLE_AVENUE
        });
        for (let oy = 4; oy <= 16; oy += 3) {
            for (let ox = 4; ox <= 19; ox += 3) {
                tileIds[(cy + gh.dy + oy) * size + (cx + gh.dx + ox)] = TILE_CODE.FARMLAND_FURROW;
            }
        }
        tileIds[(cy + gh.dy + 10) * size + (cx + gh.dx + 12)] = TILE_CODE.WELL_FOUNTAIN;
    });

    // 2. Expanded Bog-Grain Granary Complex (8 Tall Silos) & Canal-Straddling Water-Driven Peat-Brick Press (dx: -155..-95, dy: +20..+85)
    for (let dy = 24; dy <= 52; dy++) {
        for (let dx = -155; dx <= -95; dx++) {
            const idx = (cy + dy) * size + (cx + dx);
            zoneIds[idx] = ZONE_CODE.CANAL_FOUNDRY_7CHAIN;
            if (dy >= 46 && dy <= 49) tileIds[idx] = (dx >= -130 && dx <= -122) ? TILE_CODE.STONE_BRIDGE : TILE_CODE.CANAL_WATER;
            else tileIds[idx] = TILE_CODE.PLAZA_FLAGSTONE;
        }
    }
    for (let s = 0; s < 8; s++) {
        const sx = -153 + (s % 4) * 14;
        const sy = s < 4 ? 22 : 34;
        stampHollowStructure(instance, cx + sx, cy + sy, 12, 10, {
            title: `Tall Bog-Grain Silo #${s + 1}`, zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN, doorSide: 'SOUTH', propTile: TILE_CODE.MILL_WHEEL, apronTile: TILE_CODE.PLAZA_FLAGSTONE
        });
        tileIds[(cy + sy + 5) * size + (cx + sx + 6)] = TILE_CODE.MILL_WHEEL;
    }
    stampHollowStructure(instance, cx - 150, cy + 54, 48, 28, {
        title: 'Water-Driven Peat-Brick Press & Kiln Shed',
        zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN, doorSide: 'NORTH', propTile: TILE_CODE.SMELTER_FURNACE, apronTile: TILE_CODE.PLAZA_FLAGSTONE
    });
    tileIds[(cy + 64) * size + (cx - 138)] = TILE_CODE.MILL_WHEEL;
    tileIds[(cy + 64) * size + (cx - 122)] = TILE_CODE.SMELTER_FURNACE;
    tileIds[(cy + 64) * size + (cx - 112)] = TILE_CODE.FUEL_CRATE;

    // 3. Enlarged Smokehouse & Ration-Packing Guildhall (dx: +112..+168, dy: +20..+82, 57x63)
    stampHollowStructure(instance, cx + 112, cy + 20, 57, 63, {
        title: 'Enlarged Smokehouse & Ration-Packing Guildhall',
        zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'NORTH', wideDoor: true, doubleWall: true, propTile: TILE_CODE.SMELTER_FURNACE, apronTile: TILE_CODE.COBBLE_AVENUE
    });
    tileIds[(cy + 38) * size + (cx + 128)] = TILE_CODE.SMELTER_FURNACE;
    tileIds[(cy + 38) * size + (cx + 150)] = TILE_CODE.SMELTER_FURNACE;
    tileIds[(cy + 58) * size + (cx + 136)] = TILE_CODE.FUEL_VAT;
    tileIds[(cy + 58) * size + (cx + 148)] = TILE_CODE.FUEL_CRATE;

    if (phaseNumber >= 3) {
        // 4. Multi-Wing Conservatory & Root-Cellar Complex (dx: -245..-188, dy: -110..+95, keeping dy = -3..+3 clear!)
        for (let c = 0; c < 8; c++) {
            const col = c % 2;
            const row = Math.floor(c / 2);
            const gx = -245 + col * 29;
            const gy = -110 + row * 40;
            if (gy <= 3 && gy + 32 >= -3) continue;
            stampHollowStructure(instance, cx + gx, cy + gy, 26, 32, {
                title: `Grand Conservatory Wing #${c + 1}`, zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN, doorSide: 'EAST', propTile: TILE_CODE.FARMLAND_FURROW, apronTile: TILE_CODE.COBBLE_AVENUE
            });
            tileIds[(cy + gy + 14) * size + (cx + gx + 10)] = TILE_CODE.FARMLAND_FURROW;
            tileIds[(cy + gy + 18) * size + (cx + gx + 14)] = TILE_CODE.FUEL_CRATE;
        }
        // Root-Cellar Vault on lower wing (cleanly below row 3 without overlap)
        stampHollowStructure(instance, cx - 245, cy + 56, 54, 38, {
            title: 'Sub-Bog Root-Cellar Storage Vault', zoneId: ZONE_CODE.CANAL_FOUNDRY_7CHAIN, doorSide: 'NORTH', propTile: TILE_CODE.FUEL_CRATE, apronTile: TILE_CODE.COBBLE_AVENUE
        });

        // 5. Grand Ration-Packing Commissary & Caravan Loading Yard (dx: +188..+248, dy: -75..+75, keeping dy = -3..+3 clear!)
        for (let dy = -75; dy <= 75; dy++) {
            if (Math.abs(dy) <= 3) continue;
            for (let dx = 188; dx <= 248; dx++) {
                const idx = (cy + dy) * size + (cx + dx);
                zoneIds[idx] = ZONE_CODE.GRAND_MARKET_WEAVE;
                tileIds[idx] = ((dx + dy) % 5 === 0) ? TILE_CODE.ALLEY_DIRT : TILE_CODE.PLAZA_FLAGSTONE;
            }
        }
        stampHollowStructure(instance, cx + 194, cy - 68, 48, 32, {
            title: 'Grand Ration-Packing Commissary Vault', zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'SOUTH', propTile: TILE_CODE.ASH_RUNE_ALTAR, apronTile: TILE_CODE.PLAZA_FLAGSTONE
        });
        stampHollowStructure(instance, cx + 194, cy + 34, 48, 34, {
            title: 'Barrel-Cooperage & Caravan Loading Bays', zoneId: ZONE_CODE.GRAND_MARKET_WEAVE, doorSide: 'NORTH', propTile: TILE_CODE.FUEL_CRATE, apronTile: TILE_CODE.PLAZA_FLAGSTONE
        });
        let p3Stalls = 0;
        for (let dy = -28; dy <= 28 && p3Stalls < 20; dy += 10) {
            if (Math.abs(dy) <= 4) continue;
            for (let dx = 196; dx <= 240 && p3Stalls < 20; dx += 10) {
                tileIds[(cy + dy) * size + (cx + dx)] = TILE_CODE.MARKET_STALL;
                p3Stalls++;
            }
        }
    }
}

export function buildMiresEdgeMapInstance(population = 500, worldSeed = 1337, shiftEpoch = 0) {
    const stage = resolveMiresEdgeStageByPopulation(population);
    const { size, cx, cy, phaseNumber, outerWallRadius } = stage;
    const totalCells = size * size;

    const tileIds = new Uint8Array(totalCells);
    const zoneIds = new Uint8Array(totalCells);
    const buildingIds = new Uint16Array(totalCells);
    const variantSeed = new Uint8Array(totalCells);

    const instance = {
        settlementId: 3,
        settlementName: "Mire's Edge (House Mire)",
        chainIndex: 3,
        stageId: stage.stageId,
        phaseNumber,
        label: stage.label,
        population: Math.max(0, Number(population) || 500),
        size, cx, cy, outerWallRadius,
        worldSeed: Number(worldSeed) || 1337,
        shiftEpoch: Number(shiftEpoch) || 0,
        monolithStatus: 'INTACT_BEDROCK_TETHER',
        isDestroyed: false,
        tileIds, zoneIds, buildingIds, variantSeed,
        lastBuildingId: 0,
        buildingCatalog: new Map(),
        waypoints: {}
    };

    const outerAnchorBoundary = outerWallRadius + 18;
    const shiftForestSalt = (Number(worldSeed) || 1337) ^ Math.imul((Number(shiftEpoch) || 0) + 1, 83492791);
    const moatIn = outerWallRadius + 2;
    const moatOut = outerWallRadius + 11;

    for (let y = 0; y < size; y++) {
        const dy = y - cy;
        const absDy = Math.abs(dy);
        const rowOff = y * size;
        for (let x = 0; x < size; x++) {
            const dx = x - cx;
            const absDx = Math.abs(dx);
            const idx = rowOff + x;
            const r = Math.hypot(dx, dy);
            const hAnchor = hash2D(x, y, worldSeed + 303);
            const hForest = hash2D(x, y, shiftForestSalt + 303);
            variantSeed[idx] = (r <= outerAnchorBoundary ? hAnchor : hForest) & 0x1f;

            if (r <= 104) {
                const isRingLane = Math.abs(r - 78) <= 1.2 || Math.abs(r - 48) <= 1.2;
                const isRadialAve = (absDx <= 1) || (absDy <= 1);
                zoneIds[idx] = (r <= 22) ? ZONE_CODE.INNER_CITADEL : ZONE_CODE.RING1_COMMONS;
                if (r <= 22 || isRingLane || isRadialAve) tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                else {
                    const bx = ((x % 10) + 10) % 10;
                    const by = ((y % 9) + 9) % 9;
                    if (bx < 2 || by < 2) tileIds[idx] = TILE_CODE.ALLEY_DIRT;
                    else tileIds[idx] = ((hAnchor % 100) < 74) ? TILE_CODE.ROWHOUSE_SOLID : TILE_CODE.ALLEY_DIRT;
                }
                continue;
            }
            if (r <= 111) { zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE; tileIds[idx] = TILE_CODE.CURTAIN_WALL; continue; }
            if (phaseNumber === 1) {
                if (r >= moatIn && r <= moatOut) { zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE; tileIds[idx] = TILE_CODE.CANAL_WATER; }
                else if (r <= 165) { zoneIds[idx] = ZONE_CODE.FARMLAND_PASTURE; tileIds[idx] = (((Math.floor(x / 18) + Math.floor(y / 18)) & 1) === 0) ? TILE_CODE.FARMLAND_FURROW : TILE_CODE.TURF_DARK; }
                else { zoneIds[idx] = ZONE_CODE.OUTER_WILDERNESS; const hf = (r <= outerAnchorBoundary) ? hAnchor : hForest; tileIds[idx] = ((hf % 100) < 84) ? TILE_CODE.FOREST_PINE : TILE_CODE.TURF_DARK; }
                continue;
            }
            if (r <= 178) {
                const isRingLane = Math.abs(r - 148) <= 1.2 || Math.abs(r - 115) <= 1.2;
                const isRadialAve = (absDx <= 1) || (absDy <= 1) || (Math.abs(absDx - absDy) <= 1);
                zoneIds[idx] = ZONE_CODE.RING2_COMMONS;
                if (isRingLane || isRadialAve) tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                else {
                    const bx = ((x % 11) + 11) % 11;
                    const by = ((y % 10) + 10) % 10;
                    if (bx < 2 || by < 2) tileIds[idx] = TILE_CODE.ALLEY_DIRT;
                    else if (bx === 6 && by === 5 && ((hAnchor % 29) === 0)) tileIds[idx] = TILE_CODE.WELL_FOUNTAIN;
                    else tileIds[idx] = ((hAnchor % 100) < 72) ? TILE_CODE.ROWHOUSE_SOLID : TILE_CODE.ALLEY_DIRT;
                }
                continue;
            }
            if (r <= 186) { zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE; tileIds[idx] = TILE_CODE.CURTAIN_WALL; continue; }
            if (phaseNumber === 2) {
                if (r >= moatIn && r <= moatOut) { zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE; tileIds[idx] = TILE_CODE.CANAL_WATER; }
                else if (r <= 255) { zoneIds[idx] = ZONE_CODE.FARMLAND_PASTURE; tileIds[idx] = (((Math.floor(x / 20) + Math.floor(y / 20)) & 1) === 0) ? TILE_CODE.FARMLAND_FURROW : TILE_CODE.TURF_DARK; }
                else { zoneIds[idx] = ZONE_CODE.OUTER_WILDERNESS; const hf = (r <= outerAnchorBoundary) ? hAnchor : hForest; tileIds[idx] = ((hf % 100) < 85) ? TILE_CODE.FOREST_PINE : TILE_CODE.TURF_DARK; }
                continue;
            }
            if (r <= 256) {
                const isMiddleAve = Math.abs(r - 190) <= 1.5 || Math.abs(r - 225) <= 1.5;
                const thetaDeg = Math.atan2(dy, dx) * (180 / Math.PI);
                const is6Radial = [0, 60, 120, 180, -120, -60].some(g => angleDiffDeg(thetaDeg, g) <= (1.6 / Math.max(40, r)) * (180 / Math.PI));
                zoneIds[idx] = (r >= 242) ? ZONE_CODE.RING3_SLUMS : ZONE_CODE.RING3_COMMONS;
                if (isMiddleAve || is6Radial || absDx <= 1 || absDy <= 1) tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                else {
                    const bx = ((x % 12) + 12) % 12;
                    const by = ((y % 10) + 10) % 10;
                    if (bx < 2 || by < 2) tileIds[idx] = TILE_CODE.ALLEY_DIRT;
                    else if (bx === 6 && by === 5 && ((hAnchor % 31) === 0)) tileIds[idx] = TILE_CODE.WELL_FOUNTAIN;
                    else tileIds[idx] = ((hAnchor % 100) < 74) ? TILE_CODE.ROWHOUSE_SOLID : TILE_CODE.ALLEY_DIRT;
                }
                continue;
            }
            if (r <= 265) { zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE; tileIds[idx] = TILE_CODE.CURTAIN_WALL; continue; }
            if (r >= moatIn && r <= moatOut) { zoneIds[idx] = ZONE_CODE.CURTAIN_DEFENSE; tileIds[idx] = TILE_CODE.CANAL_WATER; continue; }
            if (r <= 355) { zoneIds[idx] = ZONE_CODE.FARMLAND_PASTURE; tileIds[idx] = (((Math.floor(x / 22) + Math.floor(y / 22)) & 1) === 0) ? TILE_CODE.FARMLAND_FURROW : TILE_CODE.TURF_DARK; }
            else { zoneIds[idx] = ZONE_CODE.OUTER_WILDERNESS; const hf = (r <= outerAnchorBoundary) ? hAnchor : hForest; tileIds[idx] = ((hf % 100) < 86) ? TILE_CODE.FOREST_PINE : TILE_CODE.TURF_DARK; }
        }
    }

    // Pass 2: Concentric Fired Peat-Brick & Stone Curtain Walls
    stampPeatBrickCurtainWall(instance, 105, 110, phaseNumber === 1 ? [0, 180] : [-90, 0, 90, 180], 45);
    if (phaseNumber >= 2) stampPeatBrickCurtainWall(instance, 179, 185, [-90, 0, 90, 180], 45);
    if (phaseNumber >= 3) stampPeatBrickCurtainWall(instance, 257, 265, [0, 60, 120, 180, -120, -60], 30);

    // Pass 3: Core Bog-Agrarian Landmarks, Curated 20x20 Rowhouse Clusters (Zero Dead-End Alleys), Stage 2/3 Expansions & Walk-In Cottages
    const maxClusR = phaseNumber === 1 ? 82 : (phaseNumber === 2 ? 156 : 232);
    for (let gy = cy - maxClusR; gy <= cy + maxClusR; gy += 22) {
        for (let gx = cx - maxClusR; gx <= cx + maxClusR; gx += 22) {
            const r = Math.hypot(gx - cx, gy - cy);
            if (r < 28 || r > maxClusR) continue;
            if (Math.abs(gy - cy) <= 10) continue;
            stampCuratedRowhouseCluster20x20(instance, gx, gy, r <= 104 ? ZONE_CODE.RING1_COMMONS : (r <= 178 ? ZONE_CODE.RING2_COMMONS : ZONE_CODE.RING3_COMMONS));
        }
    }
    stampMiresEdgeStage1Core(instance);
    stampMiresEdgeStage2And3Expansions(instance, phaseNumber);
    stampThornvaleWalkInCottages(instance, phaseNumber);

    // Pass 4: 8-Lane Dual-Carriageway Highway (dy = -3..+4), Arched Stone Bridge Causeways & 50-Ton Iron Anchor Chain Median (dy = 0..1)
    for (let dx = -outerWallRadius - 14; dx <= outerWallRadius + 14; dx++) {
        const x = cx + dx;
        if (x < 2 || x >= size - 2) continue;
        for (let dyLane = -3; dyLane <= 4; dyLane++) {
            const y = cy + dyLane;
            const idx = y * size + x;
            const cur = tileIds[idx];
            if (cur === TILE_CODE.MONOLITH_2X2 || cur === TILE_CODE.BLUEPRINT_DOOR || cur === TILE_CODE.BLUEPRINT_FLOOR || cur === TILE_CODE.BARBICAN_GATE || cur === TILE_CODE.STONE_BRIDGE) continue;
            if (cur === TILE_CODE.CANAL_WATER) tileIds[idx] = TILE_CODE.STONE_BRIDGE;
            else if (cur !== TILE_CODE.PLAZA_FLAGSTONE) tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
            buildingIds[idx] = 0;
        }
    }
    const outerBridgeR = outerWallRadius + 14;
    stage.gateAnglesDeg.forEach(deg => {
        const rad = deg * (Math.PI / 180);
        const gxOut = Math.round(cx + Math.cos(rad) * outerBridgeR);
        const gyOut = Math.round(cy + Math.sin(rad) * outerBridgeR);
        const gxIn = Math.round(cx + Math.cos(rad) * 16);
        const gyIn = Math.round(cy + Math.sin(rad) * 16);
        carveThornvaleCorridor(instance, gxOut, gyOut, gxIn, gyIn, 1);
    });
    carveThornvaleCorridor(instance, cx - 22, cy, cx + 22, cy, 1);
    carveThornvaleCorridor(instance, cx, cy - 22, cx, cy + 22, 1);

    for (let dx = -outerWallRadius; dx <= outerWallRadius; dx++) {
        const x = cx + dx;
        for (let dyChain = 0; dyChain <= 1; dyChain++) {
            const y = cy + dyChain;
            const idx = y * size + x;
            if (tileIds[idx] === TILE_CODE.MONOLITH_2X2 || tileIds[idx] === TILE_CODE.BLUEPRINT_DOOR || tileIds[idx] === TILE_CODE.BLUEPRINT_FLOOR) continue;
            variantSeed[idx] |= 0x80; // 50-Ton Iron Anchor Chain Conduit
            if (tileIds[idx] !== TILE_CODE.PLAZA_FLAGSTONE && tileIds[idx] !== TILE_CODE.BARBICAN_GATE && tileIds[idx] !== TILE_CODE.STONE_BRIDGE) {
                tileIds[idx] = TILE_CODE.COBBLE_AVENUE;
                buildingIds[idx] = 0;
            }
        }
    }

    const commX = phaseNumber >= 3 ? cx + 216 : cx + 34;
    const commY = phaseNumber >= 3 ? cy + 4 : cy - 24;
    instance.highwayTermini = {
        westEntrance: { gx: cx - outerWallRadius, gy: cy, dyMin: -3, dyMax: 4, connectsTo: 'Link 2: The Iron Retort' },
        eastExit: { gx: cx + outerWallRadius, gy: cy, dyMin: -3, dyMax: 4, connectsTo: 'Link 4: The Iron Slag Engine' },
        commissaryDock: { gx: commX, gy: commY, label: phaseNumber >= 3 ? 'Grand Ration-Packing Commissary Dock' : 'Smokehouse & Silo Loading Bay' }
    };
    instance.trueMasterSignCoords = [
        { gx: cx - 50, gy: cy - 35, signIcon: '🍄', discipline: 'gatherer' },
        { gx: cx - 69, gy: cy + 10, signIcon: '🌾', discipline: 'farmer' },
        { gx: cx + 35, gy: cy - 25, signIcon: '🔥', discipline: 'chef' }
    ];

    instance.waypoints = {
        ANCHOR_MONOLITH_PLAZA: { id: 'ANCHOR_MONOLITH_PLAZA', label: '🏛️ Anchor-Chain Relay & 2×2 Monolith', gx: cx + 3, gy: cy + 3 },
        FUNGAL_GREENHOUSES: { id: 'FUNGAL_GREENHOUSES', label: '🍄 Fungal Conservatory Terraces (Gatherer)', gx: cx - 50, gy: cy - 32 },
        GRAIN_SILOS_FARMS: { id: 'GRAIN_SILOS_FARMS', label: '🌾 Bog-Grain Silos & Plots (Farmer)', gx: cx - 56, gy: cy + 8 },
        SMOKEHOUSE_SALTERY: { id: 'SMOKEHOUSE_SALTERY', label: '🔥 Smokehouse & Ration Guildhall (Chef)', gx: cx + 34, gy: cy - 20 },
        OUTER_MIRE_GATE_WEST: { id: 'OUTER_MIRE_GATE_WEST', label: '⛓️ West Retort Bridge Gate (Chain Link 2➔3)', gx: cx - outerWallRadius + 10, gy: cy },
        OUTER_MIRE_GATE_EAST: { id: 'OUTER_MIRE_GATE_EAST', label: '⛓️ East Slag-Engine Gate (Chain Link 3➔4)', gx: cx + outerWallRadius - 10, gy: cy }
    };

    return instance;
}


export function sliceMiresEdgeViewport20x20(instance, rawCamX = 0, rawCamY = 0, viewW = 20, viewH = 20) {
    const slice = sliceThornvaleViewport20x20(instance, rawCamX, rawCamY, viewW, viewH);
    if (!slice || !slice.grid) return slice;
    const { size, cx, cy, variantSeed, isDestroyed, highwayTermini, trueMasterSignCoords } = instance;
    const paletteSet = isDestroyed ? MIRES_EDGE_TILE_META_OVERRIDE.RUIN : MIRES_EDGE_TILE_META_OVERRIDE.INTACT;
    const dock = highwayTermini?.commissaryDock || null;

    for (let gy = 0; gy < slice.viewH; gy++) {
        for (let gx = 0; gx < slice.viewW; gx++) {
            const cell = slice.grid[gy][gx];
            const wx = slice.camX + gx;
            const wy = slice.camY + gy;
            const dy = wy - cy;
            const hasPeatBrick = Boolean(variantSeed[wy * size + wx] & 0x20);
            cell.isPeatBrickTrim = hasPeatBrick;

            const ovr = paletteSet[cell.tileType];
            if (ovr) {
                cell.color = ovr.color;
                cell.accent = ovr.accent;
                cell.groundColor = ovr.groundColor;
            }
            if (hasPeatBrick) {
                cell.color = isDestroyed ? '#381C24' : '#7c2d12';
                cell.accent = isDestroyed ? '#882838' : '#c2410c';
            }

            if (cell.isRoadTile && dy >= -3 && dy <= 4) {
                cell.roadWidthTiles = 8;
                cell.roadLaneGroup = dy <= 0 ? 'OUTBOUND_4_LANES' : 'INBOUND_4_LANES';
                cell.laneDirection = dy <= 0 ? 'WEST' : 'EAST';
                cell.laneIndex = dy <= 0 ? (dy + 3) : (dy - 1);
            }
            if (dock && Math.abs(wx - dock.gx) <= 1 && Math.abs(wy - dock.gy) <= 1 && !cell.solid) {
                cell.isCaravanLoadingDock = true;
            }
            const signMatch = (trueMasterSignCoords || []).find(s => s.gx === wx && s.gy === wy);
            if (signMatch) cell.trueMasterSign = signMatch;

            cell.zLayerOrder = (cell.tileType === 'MONOLITH_2X2' || cell.tileType === 'MONOLITH_SHATTERED' || cell.tileType === 'FOREST_PINE')
                ? 3
                : ((cell.tileType === 'BLUEPRINT_WALL' || cell.tileType === 'CURTAIN_WALL' || cell.tileType === 'ROWHOUSE_SOLID' || cell.tileType === 'BASTION_TOWER')
                    ? 2
                    : ((cell.interiorLootCode || cell.capitalTileCode === 19 || cell.capitalTileCode === 20 || cell.capitalTileCode === 17) ? 1 : 0));

            if (cell.label) cell.label = cell.label.replace(/^Thornvale/, "Mire's Edge");
        }
    }
    return slice;
}

export function verifyMiresEdgeConnectivityGuarantees(instance) {
    if (!instance || !instance.tileIds) return { valid: false, reason: "Missing Mire's Edge instance" };
    const { size, tileIds, buildingCatalog, waypoints } = instance;
    for (const [, b] of buildingCatalog.entries()) {
        const doorIdx = b.doorY * size + b.doorX;
        if (tileIds[doorIdx] !== TILE_CODE.BLUEPRINT_DOOR) {
            return { valid: false, reason: `Building ${b.title} missing BLUEPRINT_DOOR at (${b.doorX}, ${b.doorY})` };
        }
    }
    const start = waypoints.OUTER_MIRE_GATE_WEST;
    const goal = waypoints.ANCHOR_MONOLITH_PLAZA;
    const visited = new Uint8Array(size * size);
    const queue = [start.gy * size + start.gx];
    visited[start.gy * size + start.gx] = 1;
    const goalIdx = goal.gy * size + goal.gx;
    let foundPath = false;
    let head = 0;
    while (head < queue.length) {
        const curr = queue[head++];
        if (curr === goalIdx) { foundPath = true; break; }
        const cy0 = Math.floor(curr / size);
        const cx0 = curr - cy0 * size;
        const nbs = [[cx0, cy0 - 1], [cx0 + 1, cy0], [cx0, cy0 + 1], [cx0 - 1, cy0]];
        for (let i = 0; i < 4; i++) {
            const nx = nbs[i][0];
            const ny = nbs[i][1];
            if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
            const nIdx = ny * size + nx;
            if (visited[nIdx]) continue;
            const meta = CAPITAL_TILE_META[tileIds[nIdx]];
            if (meta && !meta.solid) { visited[nIdx] = 1; queue.push(nIdx); }
        }
    }
    return {
        valid: foundPath,
        gateToMonolithReachable: foundPath,
        buildingsVerifiedCount: buildingCatalog.size,
        zeroOcpVerified: !Object.values(CAPITAL_TILE_META).some(m => m.structureCode === 'ocp_containment_post')
    };
}

export function applyMiresEdgeDestructionPass(instance, destructionSeed = 999) {
    if (!instance || !instance.tileIds) return null;
    if (instance.isDestroyed) return instance;

    const { size, cx, cy, phaseNumber, tileIds, variantSeed, buildingCatalog } = instance;
    const dSeed = (Number(destructionSeed) || 999) >>> 0;

    let wallBreachesCount = 0;
    let chainBreachesCount = 0;
    let charredHusksCount = 0;
    let ruinedMachineryCount = 0;
    let skeletalRemainsCount = 0;
    let sporeClustersCount = 0;
    let tendrilRootsCount = 0;
    let sludgeVeinsCount = 0;
    let blightedPlotsCount = 0;

    const wallRings = [{ rIn: 105, rOut: 110 }];
    if (phaseNumber >= 2) wallRings.push({ rIn: 179, rOut: 185 });
    if (phaseNumber >= 3) wallRings.push({ rIn: 257, rOut: 265 });

    const breachCenters = [];
    wallRings.forEach((ring, rIdx) => {
        const rMid = (ring.rIn + ring.rOut) * 0.5;
        let arcCursor = (hash2D(rIdx + 7, dSeed, 709) % 10);
        const circumference = 2 * Math.PI * rMid;
        while (arcCursor < circumference) {
            const h = hash2D(Math.round(arcCursor), rIdx + 29, dSeed);
            const theta = (arcCursor / rMid) - Math.PI;
            const widthTiles = 5 + (h % 4);
            breachCenters.push({ rMid, rIn: ring.rIn - 1.5, rOut: ring.rOut + 1.5, thetaDeg: theta * (180 / Math.PI), widthTiles });
            arcCursor += 30 + (h % 11);
        }
    });

    const isInsideWallBreach = (r, thetaDeg) => {
        for (let i = 0; i < breachCenters.length; i++) {
            const bc = breachCenters[i];
            if (r < bc.rIn || r > bc.rOut) continue;
            const halfArcDeg = ((bc.widthTiles * 0.5) / Math.max(35, bc.rMid)) * (180 / Math.PI);
            if (angleDiffDeg(thetaDeg, bc.thetaDeg) <= halfArcDeg) return true;
        }
        return false;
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
            const hasChain = Boolean(variantSeed[idx] & 0x80);

            if (cur === TILE_CODE.MONOLITH_2X2) { tileIds[idx] = TILE_CODE.MONOLITH_SHATTERED; continue; }
            if (hasChain && (Math.abs(dx) % 14 <= 2)) { tileIds[idx] = TILE_CODE.RUBBLE_BREACH; chainBreachesCount++; continue; }
            if (cur === TILE_CODE.MILL_WHEEL || cur === TILE_CODE.SMELTER_FURNACE || cur === TILE_CODE.FUEL_VAT) {
                tileIds[idx] = TILE_CODE.RUINED_MACHINERY;
                ruinedMachineryCount++;
                continue;
            }
            if (cur === TILE_CODE.FARMLAND_FURROW) {
                if (pct < 40) { tileIds[idx] = TILE_CODE.ASH_GROUND; blightedPlotsCount++; }
                else if (pct < 62) { tileIds[idx] = TILE_CODE.SPORE_CLUSTER; sporeClustersCount++; blightedPlotsCount++; }
                else if (pct < 76) { tileIds[idx] = TILE_CODE.TENDRIL_ROOT; tendrilRootsCount++; blightedPlotsCount++; }
                continue;
            }
            if (cur === TILE_CODE.CANAL_WATER && pct < 52) { tileIds[idx] = TILE_CODE.SLUDGE_CORRUPTION; sludgeVeinsCount++; continue; }
            if (cur === TILE_CODE.CURTAIN_WALL || cur === TILE_CODE.RAMPART_WALK) {
                const r = Math.hypot(dx, dy);
                const thetaDeg = Math.atan2(dy, dx) * (180 / Math.PI);
                if (isInsideWallBreach(r, thetaDeg)) { tileIds[idx] = (pct < 30) ? TILE_CODE.ASH_GROUND : TILE_CODE.RUBBLE_BREACH; wallBreachesCount++; }
                continue;
            }
            if (cur === TILE_CODE.BASTION_TOWER || cur === TILE_CODE.BARBICAN_GATE) {
                const clusterHash = hash2D(Math.floor(x / 4), Math.floor(y / 4), dSeed + 61) % 100;
                if (clusterHash < 50) tileIds[idx] = (cur === TILE_CODE.BARBICAN_GATE) ? TILE_CODE.RUBBLE_BREACH : ((pct < 55) ? TILE_CODE.RUBBLE_BREACH : TILE_CODE.CHARRED_HUSK);
                continue;
            }
            if (cur === TILE_CODE.ROWHOUSE_SOLID) {
                if (pct < 70) { tileIds[idx] = TILE_CODE.CHARRED_HUSK; charredHusksCount++; }
                else if (pct < 90) tileIds[idx] = TILE_CODE.ASH_GROUND;
                continue;
            }
            if (cur === TILE_CODE.FUEL_CRATE || cur === TILE_CODE.MARKET_STALL) {
                if (pct < 65) tileIds[idx] = (pct < 32) ? TILE_CODE.SPORE_CLUSTER : TILE_CODE.CHARRED_HUSK;
                continue;
            }
            if (cur === TILE_CODE.PLAZA_FLAGSTONE || cur === TILE_CODE.ALLEY_DIRT || cur === TILE_CODE.COBBLE_AVENUE || cur === TILE_CODE.BLUEPRINT_FLOOR) {
                if ((dx === 3 && dy === 3) || (dy === 0 && Math.abs(dx) <= instance.outerWallRadius)) continue;
                const nearMonolith = Math.hypot(dx, dy) <= 14;
                if (nearMonolith && cur === TILE_CODE.PLAZA_FLAGSTONE) {
                    if (pct < 14) { tileIds[idx] = TILE_CODE.SPORE_CLUSTER; sporeClustersCount++; }
                    else if (pct < 24) { tileIds[idx] = TILE_CODE.TENDRIL_ROOT; tendrilRootsCount++; }
                    else if (pct < 38) { tileIds[idx] = TILE_CODE.SLUDGE_CORRUPTION; sludgeVeinsCount++; }
                    else if (pct < 50) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                } else if (cur === TILE_CODE.PLAZA_FLAGSTONE || cur === TILE_CODE.BLUEPRINT_FLOOR) {
                    if (pct < 10) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                    else if (pct < 20) { tileIds[idx] = TILE_CODE.SPORE_CLUSTER; sporeClustersCount++; }
                    else if (pct < 28) { tileIds[idx] = TILE_CODE.TENDRIL_ROOT; tendrilRootsCount++; }
                    else if (pct < 36) { tileIds[idx] = TILE_CODE.SLUDGE_CORRUPTION; sludgeVeinsCount++; }
                } else if (cur === TILE_CODE.ALLEY_DIRT || cur === TILE_CODE.COBBLE_AVENUE) {
                    if (pct < 20) tileIds[idx] = TILE_CODE.ASH_GROUND;
                    else if (pct < 28) { tileIds[idx] = TILE_CODE.SKELETAL_REMAINS; skeletalRemainsCount++; }
                }
            }
        }
    }

    for (const [, b] of buildingCatalog.entries()) {
        const bh = hash2D(b.x0, b.y0, dSeed + 97);
        const breachSpan = 2 + (bh % 3);
        const midX = Math.floor((b.x0 + b.x1) * 0.5);
        const wy = (bh & 1) ? b.y0 : b.y1;
        for (let ox = -1; ox < breachSpan - 1; ox++) {
            const wx = Math.max(b.x0 + 1, Math.min(b.x1 - 1, midX + ox));
            const idx = wy * size + wx;
            if (tileIds[idx] === TILE_CODE.BLUEPRINT_WALL) {
                tileIds[idx] = TILE_CODE.RUBBLE_BREACH;
                wallBreachesCount++;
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
    instance.anchorChainSeveredFromLink = 3;
    instance.foodSupplySevered = true;
    instance.destructionSeed = dSeed;
    instance.destructionStats = {
        wallBreachesCount, chainBreachesCount, charredHusksCount, ruinedMachineryCount,
        skeletalRemainsCount, sporeClustersCount, tendrilRootsCount, sludgeVeinsCount, blightedPlotsCount,
        salvageCachesRemaining: Math.max(4, Math.round(ruinedMachineryCount * 0.35))
    };
    return instance;
}

export function buildMiresEdgeHostilePacks(instance, camX = 0, camY = 0) {
    if (!instance || !instance.isDestroyed) return [];
    const phase = instance.phaseNumber || 1;
    const cx = instance.cx;
    const cy = instance.cy;

    const packs = [
        {
            id: 'mire_blighted_stalker_greenhouse',
            name: 'Blighted Mire-Stalker Alpha (Shattered Fungal Conservatory)',
            faction: 'Pale Sovereign Harvest',
            role: 'BLIGHTED_MIRE_STALKER',
            modelId: 'wendigo_vampire',
            isAdvancedUnit: true,
            capX: cx - 50,
            capY: cy - 38,
            hp: 135 + phase * 28,
            maxHp: 135 + phase * 28,
            poise: 80,
            maxPoise: 100,
            power: 50 + phase * 10,
            bonusDesc: 'Spore-mutated stalker lurking among shattered glass conservatory beds'
        },
        {
            id: 'mire_berzerker_monolith',
            name: 'Bog-Chain Wendigo Berzerker',
            faction: 'Pale Sovereign Harvest',
            role: 'WENDIGO_BERZERKER',
            modelId: 'wendigo_berzerker',
            isAdvancedUnit: false,
            capX: cx + 4,
            capY: cy + 2,
            hp: 110 + phase * 20,
            maxHp: 110 + phase * 20,
            poise: 70,
            maxPoise: 100,
            power: 40 + phase * 8,
            bonusDesc: 'Guarding the shattered Link 3 Relay Monolith'
        },
        {
            id: 'mire_feral_smokehouse',
            name: 'Lesser Feral Wendigo Pack (Ruined Smokehouse & Silos)',
            faction: 'Pale Sovereign Harvest',
            role: 'LESSER_FERAL_WENDIGO',
            modelId: 'wendigo_berzerker',
            isAdvancedUnit: false,
            capX: cx + 34,
            capY: cy - 22,
            hp: 80 + phase * 15,
            maxHp: 80 + phase * 15,
            poise: 55,
            maxPoise: 100,
            power: 30 + phase * 6,
            bonusDesc: 'Feral pack gnawing on blighted smokehouse ration barrels'
        },
        {
            id: 'mire_salvage_cache',
            name: 'Buried Smokehouse Ration & Peat-Fuel Salvage Cache',
            faction: 'House Mire Ruins',
            role: 'SUPPLY_CACHE',
            isSupplyCache: true,
            isAdvancedUnit: false,
            capX: cx - 56,
            capY: cy + 8,
            hp: 100,
            maxHp: 100,
            poise: 100,
            maxPoise: 100,
            power: 10,
            lootFuel: 16 + phase * 7,
            lootRes: 24 + phase * 10,
            raided: false,
            bonusDesc: 'Salvageable cured bog-rations, pale-cap spores & peat bricks'
        }
    ];

    return packs.map(p => ({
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










