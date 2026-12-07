// ============================================================================
// Dark Forest Engine - Canonical World-Scale & Mountain Ring Constants (BigInt)
// File: src/core/world_constants.js
// ============================================================================

// ============================================================================
// Dark Forest Engine - Canonical World-Scale & Mountain Ring Constants (BigInt)
// File: src/core/world_constants.js
// ============================================================================

export const WORLD_CONSTANTS = Object.freeze({
    TILE_SIZE_FEET: 5n,
    TILES_PER_MILE: 1056n,                  // 5,280 ft / 5 ft
    CHUNK_SIZE: 100n,                       // 100x100 tiles (500 ft x 500 ft)
    WORLD_DIAMETER_MILES: 500000n,
    WORLD_RADIUS_MILES: 250000n,
    FOREST_AREA_SQ_MILES: 196349540849,
    FOREST_INNER_RADIUS_TILES: 211200000n,
    MOUNTAIN_RING_THICKNESS_MILES: 50000n,
    MOUNTAIN_RING_THICKNESS_TILES: 52800000n,
    MOUNTAIN_FOOTHILLS_THICKNESS_TILES: 2640000n,
    MOUNTAIN_FOOTHILLS_LIMIT: 213840000n,
    MOUNTAIN_ILLUSION_START_MILES: 37500n,
    MOUNTAIN_ILLUSION_END_MILES: 40000n,
    MOUNTAIN_ILLUSION_START_TILES: 250800000n,
    MOUNTAIN_ILLUSION_END_TILES: 253440000n,
    WORLD_OUTER_RADIUS_TILES: 264000000n,
    MOUNTAIN_APPROACH_WARNING_TILES: 200000000n
});


const R_FOREST_SQ = WORLD_CONSTANTS.FOREST_INNER_RADIUS_TILES * WORLD_CONSTANTS.FOREST_INNER_RADIUS_TILES;
const R_FOOTHILLS_SQ = WORLD_CONSTANTS.MOUNTAIN_FOOTHILLS_LIMIT * WORLD_CONSTANTS.MOUNTAIN_FOOTHILLS_LIMIT;
const R_OUTER_SQ = WORLD_CONSTANTS.WORLD_OUTER_RADIUS_TILES * WORLD_CONSTANTS.WORLD_OUTER_RADIUS_TILES;

export function bigIntSqrt(value) {
    const v = BigInt(value);
    if (v < 0n) throw new RangeError('Square root of negative BigInt');
    if (v < 2n) return v;
    let x0 = v >> 1n;
    let x1 = (x0 + v / x0) >> 1n;
    while (x1 < x0) {
        x0 = x1;
        x1 = (x0 + v / x0) >> 1n;
    }
    return x0;
}

export function computeRadialDistSqBig(xBig = 0n, yBig = 0n) {
    const bx = typeof xBig === 'bigint' ? xBig : BigInt(Math.trunc(Number(xBig) || 0));
    const by = typeof yBig === 'bigint' ? yBig : BigInt(Math.trunc(Number(yBig) || 0));
    return bx * bx + by * by;
}

export function classifyRadialBiomeBig(xBig = 0n, yBig = 0n) {
    const rSq = computeRadialDistSqBig(xBig, yBig);
    if (rSq <= R_FOREST_SQ) return 'DARK_FOREST';
    if (rSq <= R_FOOTHILLS_SQ) return 'MOUNTAIN_FOOTHILLS_SCREE';
    if (rSq <= R_OUTER_SQ) return 'MOUNTAIN_TRAVERSABLE_PEAKS';
    return 'ENDLESS_DUNES';
}

export function evaluateMountainOpticalZone(rTiles = 0n) {
    if (rTiles <= WORLD_CONSTANTS.FOREST_INNER_RADIUS_TILES) {
        return {
            zone: 'DARK_FOREST',
            mountainDepthMiles: 0,
            dunesOutwardMiles: 0,
            mustReturnMiles: 0,
            forwardHorizon: 'DARK_FOREST',
            backwardHorizon: 'DARK_FOREST',
            inIllusion: false
        };
    }
    const depthMiles = Number((rTiles - WORLD_CONSTANTS.FOREST_INNER_RADIUS_TILES) / WORLD_CONSTANTS.TILES_PER_MILE);
    if (depthMiles < 75) {
        return {
            zone: 'MOUNTAIN_BEFORE_ILLUSION',
            mountainDepthMiles: depthMiles,
            dunesOutwardMiles: 0,
            mustReturnMiles: depthMiles,
            forwardHorizon: 'INFINITE_MOUNTAINS',
            backwardHorizon: 'FOREST_DESCENT',
            inIllusion: false
        };
    }
    if (depthMiles < 80) {
        return {
            zone: 'INSIDE_OPTICAL_ILLUSION',
            mountainDepthMiles: depthMiles,
            dunesOutwardMiles: 0,
            mustReturnMiles: depthMiles,
            forwardHorizon: 'SHIMMERING_MIRAGE_PEAKS',
            backwardHorizon: 'SHIMMERING_MIRAGE_PEAKS',
            inIllusion: true
        };
    }
    if (rTiles <= WORLD_CONSTANTS.WORLD_OUTER_RADIUS_TILES) {
        return {
            zone: 'MOUNTAIN_BEYOND_ILLUSION',
            mountainDepthMiles: Math.min(100, depthMiles),
            dunesOutwardMiles: 0,
            mustReturnMiles: Math.min(100, depthMiles),
            forwardHorizon: 'ENDLESS_DUNES_APPROACH',
            backwardHorizon: 'INFINITE_MOUNTAINS',
            inIllusion: false
        };
    }
    const dunesOutwardMiles = Math.max(0, depthMiles - 100);
    return {
        zone: 'ENDLESS_DUNES',
        mountainDepthMiles: 100,
        dunesOutwardMiles,
        mustReturnMiles: depthMiles,
        forwardHorizon: 'TRULY_ENDLESS_DUNES',
        backwardHorizon: 'INFINITE_MOUNTAINS',
        inIllusion: false
    };
}

export function clampCoordsToWorldOuterRadius(xBig = 0n, yBig = 0n) {
    // Mountains & Endless Dunes are traversable; preserves helper signature without blocking outer dunes
    const bx = typeof xBig === 'bigint' ? xBig : BigInt(Math.trunc(Number(xBig) || 0));
    const by = typeof yBig === 'bigint' ? yBig : BigInt(Math.trunc(Number(yBig) || 0));
    const rSq = bx * bx + by * by;
    return { xBig: bx, yBig: by, clamped: false, rTiles: bigIntSqrt(rSq) };
}

export function computeRadialTelemetry(xBig = 0n, yBig = 0n) {
    const rSq = computeRadialDistSqBig(xBig, yBig);
    const rTiles = bigIntSqrt(rSq);
    const miles = Number(rTiles / WORLD_CONSTANTS.TILES_PER_MILE);
    const mountainApproachWarning = rTiles >= WORLD_CONSTANTS.MOUNTAIN_APPROACH_WARNING_TILES;
    const zone = classifyRadialBiomeBig(xBig, yBig);
    const optical = evaluateMountainOpticalZone(rTiles);

    return {
        rTiles,
        miles,
        zone,
        opticalZone: optical.zone,
        forwardHorizon: optical.forwardHorizon,
        backwardHorizon: optical.backwardHorizon,
        inIllusion: optical.inIllusion,
        mountainApproachWarning,
        mountainPenetrationMiles: optical.mountainDepthMiles,
        dunesOutwardMiles: optical.dunesOutwardMiles,
        mustReturnMiles: optical.mustReturnMiles,
        label: `DIST FROM CAPITAL: ${miles.toLocaleString()} MI (${rTiles.toLocaleString()} TILES)`
    };
}

export default WORLD_CONSTANTS;
