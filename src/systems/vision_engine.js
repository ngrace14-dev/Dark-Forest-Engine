/**
 * ============================================================================
 * Dark Forest Engine — Universal 8-Bit Actor Vision & Line-of-Sight Engine
 * File: src/systems/vision_engine.js
 *
 * Pure headless grid-based Field of Vision (FOV) & Directional Cones of Vision:
 * - Every actor (Player Squad Blips, Guards, Patrols, Villagers, Monsters)
 *   projects a directional Cone of Vision + close peripheral awareness.
 * - Solid structures & terrain strictly block Line of Sight.
 * - Archways/Doors allow peering inside rooms.
 * - Foliage/Mist attenuate sight distance; elevated ridges grant +1 range.
 * ============================================================================
 */

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const FACING_VECTORS = Object.freeze({
    UP:    { key: 'UP',    dx: 0,  dy: -1, angleDeg: -90 },
    DOWN:  { key: 'DOWN',  dx: 0,  dy: 1,  angleDeg: 90 },
    LEFT:  { key: 'LEFT',  dx: -1, dy: 0,  angleDeg: 180 },
    RIGHT: { key: 'RIGHT', dx: 1,  dy: 0,  angleDeg: 0 }
});

export const OPAQUE_TILE_TYPES = new Set([
    'BLUEPRINT_WALL',
    'CURTAIN_WALL',
    'BASTION_TOWER',
    'ROWHOUSE_SOLID',
    'ANCHOR_STONE_MONOLITH',
    'MONOLITH_SHATTERED',
    'BASALT_RUIN',
    'RUINED_MACHINERY',
    'SPORE_CLUSTER',
    'TENDRIL_ROOT',
    'MOUNTAIN_PEAK_IMPASSABLE',
    'VOID_ABYSS_BOUNDARY'
]);

export const ATTENUATING_TILE_TYPES = new Set([
    'MIST_BRUSH',
    'IRONBARK_CANOPY'
]);

export const ELEVATED_TILE_TYPES = new Set([
    'HIGH_RIDGE',
    'RAMPART_WALK'
]);

export const ROLE_FOV_DEGREES = Object.freeze({
    SQUAD_BLIP: 120,
    SCOUT: 120,
    GUARD: 100,
    ESCORT_WARDEN: 100,
    CROSSBOW_SENTINEL: 105,
    WATCHMAN: 100,
    LOOKOUT: 135,
    RUNIC_ARTIFICER: 115,
    CIPHER_SENESCHAL: 110,
    VANGUARD_CAPTAIN: 120,
    VILLAGER: 95,
    MERCHANT: 95,
    SCRIBE: 95,
    MONSTER: 110,
    WENDIGO_VAMPIRE: 125,
    WENDIGO_BERZERKER: 110,
    LESSER_WENDIGO: 110,
    CORRUPTED_BRIAR_STALKER: 115,
    SLUDGE_BLOATED_CRAWLER: 100
});

export function normalizeFacing(dir = 'UP') {
    const u = String(dir || 'UP').trim().toUpperCase();
    if (u === 'UP' || u === 'NORTH' || u === 'N') return 'UP';
    if (u === 'DOWN' || u === 'SOUTH' || u === 'S') return 'DOWN';
    if (u === 'LEFT' || u === 'WEST' || u === 'W') return 'LEFT';
    if (u === 'RIGHT' || u === 'EAST' || u === 'E') return 'RIGHT';
    return 'UP';
}

export function facingFromDelta(dx = 0, dy = 0, fallback = 'UP') {
    if (dx === 0 && dy === 0) return normalizeFacing(fallback);
    if (Math.abs(dx) >= Math.abs(dy)) {
        return dx > 0 ? 'RIGHT' : 'LEFT';
    }
    return dy > 0 ? 'DOWN' : 'UP';
}

export function isTileOpaque(cell) {
    if (!cell) return true;
    if (cell.tileType === 'BLUEPRINT_DOOR' || cell.tileType === 'BARBICAN_GATE' || cell.tileType === 'OPEN_GROUND' || cell.tileType === 'BLUEPRINT_FLOOR' || cell.isRoadTile) {
        return false;
    }
    if ((Number(cell.sightBlock) || 0) >= 1) return true;
    if (OPAQUE_TILE_TYPES.has(cell.tileType)) return true;
    return false;
}

export function getTileOpacity(cell) {
    if (!cell) return 1.0;
    if (isTileOpaque(cell)) return 1.0;
    const rules = rootScope.TilesetBridge?.getTilesetVisionRules?.();
    const foliageAtten = rules?.foliageSightAttenuation ?? 0.45;
    if (ATTENUATING_TILE_TYPES.has(cell.tileType)) return foliageAtten;
    return 0.0;
}

export function isCellElevated(cell) {
    if (!cell) return false;
    return (Number(cell.sightBlock) || 0) < 0 || ELEVATED_TILE_TYPES.has(cell.tileType);
}

export function getActorFovDegrees(actor) {
    if (!actor) return 100;
    if ((actor.isPlayer || actor.unobstructedViewport) && !(Number.isFinite(Number(actor.fovDegrees)) && Number(actor.fovDegrees) > 0 && Number(actor.fovDegrees) < 360)) {
        return 360;
    }
    if (Number.isFinite(Number(actor.fovDegrees)) && Number(actor.fovDegrees) > 0) {
        return Math.max(30, Math.min(360, Number(actor.fovDegrees)));
    }
    const rules = rootScope.TilesetBridge?.getTilesetVisionRules?.();
    if (actor.blipId) return rules?.defaultSquadFovDegrees ?? ROLE_FOV_DEGREES.SQUAD_BLIP;
    const roleKey = String(actor.role || '').toUpperCase();
    if (ROLE_FOV_DEGREES[roleKey]) return ROLE_FOV_DEGREES[roleKey];
    if (roleKey.includes('GUARD') || roleKey.includes('WARDEN') || roleKey.includes('SENTINEL')) {
        return rules?.defaultGuardFovDegrees ?? 100;
    }
    if (roleKey.includes('WENDIGO') || roleKey.includes('STALKER') || roleKey.includes('CRAWLER')) {
        return rules?.defaultMonsterFovDegrees ?? 110;
    }
    if (actor.isVillageActor) {
        return rules?.defaultVillagerFovDegrees ?? 95;
    }
    return rules?.defaultGuardFovDegrees ?? 100;
}

export function getActorSightRadius(actor, grid = null) {
    if (!actor) return 0;
    if (actor.isSupplyCache || actor.isBreakableUrn) return 0;
    if (actor.isPlayer || actor.unobstructedViewport) {
        return Math.max(20, Number(actor.sightRadius || 20));
    }
    const base = Number.isFinite(Number(actor.sightRadius))
        ? Number(actor.sightRadius)
        : (actor.isAdvancedUnit ? 6 : (actor.blipId ? 4 : 5));
    const standingCell = grid?.[actor.gy]?.[actor.gx];
    const rules = rootScope.TilesetBridge?.getTilesetVisionRules?.();
    const elevBonus = isCellElevated(standingCell) ? (rules?.elevationSightBonus ?? 1) : 0;
    return Math.max(1, base + elevBonus);
}

/**
 * Grid Line-of-Sight ray-walk (integer Bresenham with diagonal corner-pinch blocking
 * and foliage/mist opacity attenuation).
 * Origin (x0, y0) never blocks; Target (x1, y1) itself is visible even if opaque,
 * while anything strictly BEYOND an opaque cell is blocked.
 */
export function hasLineOfSight(grid, x0, y0, x1, y1, opts = {}) {
    if (!Array.isArray(grid) || grid.length === 0) {
        return { clear: true, cumulativeOpacity: 0, blockedBy: null };
    }
    const ix0 = Math.round(x0);
    const iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);

    if (ix0 === ix1 && iy0 === iy1) {
        return { clear: true, cumulativeOpacity: 0, blockedBy: null };
    }

    const h = grid.length;
    const w = grid[0]?.length || 20;
    if (ix1 < 0 || ix1 >= w || iy1 < 0 || iy1 >= h) {
        return { clear: false, cumulativeOpacity: 1, blockedBy: { gx: ix1, gy: iy1, tileType: 'OUT_OF_BOUNDS' } };
    }

    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;

    let err = dx - dy;
    let cx = ix0;
    let cy = iy0;
    let cumulativeOpacity = 0;
    const maxOpacity = Number.isFinite(Number(opts.maxOpacity)) ? Number(opts.maxOpacity) : 1.0;

    while (cx !== ix1 || cy !== iy1) {
        const e2 = 2 * err;
        let stepX = 0;
        let stepY = 0;
        if (e2 > -dy) {
            err -= dy;
            stepX = sx;
        }
        if (e2 < dx) {
            err += dx;
            stepY = sy;
        }

        const nx = cx + stepX;
        const ny = cy + stepY;

        // Prevent corner-peeking diagonally through two touching opaque wall blocks
        if (stepX !== 0 && stepY !== 0) {
            const sideA = grid[cy]?.[nx];
            const sideB = grid[ny]?.[cx];
            if (isTileOpaque(sideA) && isTileOpaque(sideB)) {
                return {
                    clear: false,
                    cumulativeOpacity: 1.0,
                    blockedBy: { gx: nx, gy: cy, tileType: sideA?.tileType || 'CORNER_WALL' }
                };
            }
        }

        cx = nx;
        cy = ny;

        if (cx === ix1 && cy === iy1) {
            return { clear: true, cumulativeOpacity, blockedBy: null };
        }

        const cell = grid[cy]?.[cx];
        if (isTileOpaque(cell)) {
            return {
                clear: false,
                cumulativeOpacity: 1.0,
                blockedBy: { gx: cx, gy: cy, tileType: cell?.tileType || 'WALL' }
            };
        }

        cumulativeOpacity += getTileOpacity(cell);
        if (cumulativeOpacity >= maxOpacity) {
            return {
                clear: false,
                cumulativeOpacity,
                blockedBy: { gx: cx, gy: cy, tileType: cell?.tileType || 'DENSE_COVER' }
            };
        }
    }

    return { clear: true, cumulativeOpacity, blockedBy: null };
}

export function isCellInActorVisionCone(actor, gx, gy, grid = null, opts = {}) {
    if (!actor || actor.alive === false) {
        return { visible: false, inCone: false, inPeripheral: false, distance: Infinity };
    }
    const sightRadius = getActorSightRadius(actor, grid);
    if (sightRadius <= 0) {
        return { visible: false, inCone: false, inPeripheral: false, distance: Infinity };
    }

    const ax = Number(actor.gx ?? 0);
    const ay = Number(actor.gy ?? 0);
    const dx = gx - ax;
    const dy = gy - ay;
    const distance = Math.hypot(dx, dy);

    if (distance === 0) {
        return { visible: true, inCone: true, inPeripheral: true, distance: 0 };
    }
    if ((actor.isPlayer || actor.unobstructedViewport) && !(Number.isFinite(Number(actor.fovDegrees)) && Number(actor.fovDegrees) > 0 && Number(actor.fovDegrees) < 360)) {
        const inViewport = Math.max(Math.abs(dx), Math.abs(dy)) <= sightRadius;
        return { visible: inViewport, inCone: true, inPeripheral: true, distance, unobstructed: true };
    }
    if (distance > sightRadius) {
        return { visible: false, inCone: false, inPeripheral: false, distance };
    }

    const rules = rootScope.TilesetBridge?.getTilesetVisionRules?.();
    const peripheralRadius = opts.peripheralRadius !== undefined
        ? Number(opts.peripheralRadius)
        : (actor.peripheralRadius !== undefined ? Number(actor.peripheralRadius) : (rules?.peripheralRadiusTiles ?? 1.5));

    const inPeripheral = distance <= peripheralRadius;

    const facingKey = normalizeFacing(actor.facing || 'UP');
    const fv = FACING_VECTORS[facingKey] || FACING_VECTORS.UP;
    const fovDeg = getActorFovDegrees(actor);
    let inCone = false;

    if (fovDeg >= 360) {
        inCone = true;
    } else {
        const halfRad = ((fovDeg * 0.5) * Math.PI) / 180;
        const cosHalf = Math.cos(halfRad) - 1e-6;
        const dot = (dx / distance) * fv.dx + (dy / distance) * fv.dy;
        inCone = dot >= cosHalf;
    }

    if (!inCone && !inPeripheral) {
        return { visible: false, inCone: false, inPeripheral: false, distance };
    }

    const los = hasLineOfSight(grid, ax, ay, gx, gy, opts);
    if (!los.clear) {
        return {
            visible: false,
            inCone,
            inPeripheral,
            distance,
            blockedBy: los.blockedBy
        };
    }

    return {
        visible: true,
        inCone,
        inPeripheral,
        distance,
        cumulativeOpacity: los.cumulativeOpacity
    };
}

export function computeActorVisibleCells(actor, grid, opts = {}) {
    const cells = new Set();
    if (!actor || actor.alive === false || !Array.isArray(grid) || grid.length === 0) {
        return cells;
    }
    const sightRadius = getActorSightRadius(actor, grid);
    if (sightRadius <= 0) return cells;

    const h = grid.length;
    const w = grid[0]?.length || 40;
    if ((actor.isPlayer || actor.unobstructedViewport) && !(Number.isFinite(Number(actor.fovDegrees)) && Number(actor.fovDegrees) > 0 && Number(actor.fovDegrees) < 360)) {
        for (let gy = 0; gy < h; gy++) {
            for (let gx = 0; gx < w; gx++) {
                cells.add(`${gx},${gy}`);
            }
        }
        return cells;
    }
    const minX = Math.max(0, Math.floor((actor.gx || 0) - sightRadius));
    const maxX = Math.min(w - 1, Math.ceil((actor.gx || 0) + sightRadius));
    const minY = Math.max(0, Math.floor((actor.gy || 0) - sightRadius));
    const maxY = Math.min(h - 1, Math.ceil((actor.gy || 0) + sightRadius));

    for (let gy = minY; gy <= maxY; gy++) {
        for (let gx = minX; gx <= maxX; gx++) {
            const res = isCellInActorVisionCone(actor, gx, gy, grid, opts);
            if (res.visible) {
                cells.add(`${gx},${gy}`);
            }
        }
    }
    return cells;
}

export function canActorSeeTarget(observer, target, grid = null) {
    if (!observer || observer.alive === false || !target || target.alive === false) {
        return { canSee: false, inCone: false, distance: Infinity, concealedByCover: false, blockedByWall: false };
    }
    if (observer.isSupplyCache || observer.isBreakableUrn) {
        return { canSee: false, inCone: false, distance: Infinity, concealedByCover: false, blockedByWall: false };
    }

    const targetStealth = Boolean(target.stealthActive);
    const targetTile = grid?.[target.gy]?.[target.gx];
    const targetIsInBush = Boolean(targetTile && (targetTile.isBush || targetTile.tileType === 'MIST_BRUSH' || targetTile.tileType === 'SIPHON_VINE_BUSH' || targetTile.assetTile === 'k'));
    if (target.isCrouched && targetIsInBush) {
        const bushDist = Math.hypot((target.gx || 0) - (observer.gx || 0), (target.gy || 0) - (observer.gy || 0));
        if (bushDist > 1.1) {
            return {
                canSee: false,
                inCone: false,
                distance: bushDist,
                concealedByCover: true,
                hiddenInBush: true,
                blockedByWall: false
            };
        }
    }
    const peripheralRadius = targetStealth ? 0.5 : 1.5;

    const check = isCellInActorVisionCone(observer, target.gx, target.gy, grid, { peripheralRadius });
    if (!check.visible) {
        return {
            canSee: false,
            inCone: Boolean(check.inCone),
            distance: check.distance,
            concealedByCover: false,
            blockedByWall: Boolean(check.blockedBy)
        };
    }

    const targetCell = grid?.[target.gy]?.[target.gx];
    const coverBonus = Number(targetCell?.coverBonus || 0);
    const stealthRating = Number(target.stealthRating || 0);
    if (targetStealth && (coverBonus >= 25 || stealthRating >= 65) && (observer.alertLevel || 0) < 70) {
        const effDetectionRange = Math.max(1.5, getActorSightRadius(observer, grid) - (coverBonus >= 35 ? 2 : 1));
        if (check.distance > effDetectionRange) {
            return {
                canSee: false,
                inCone: check.inCone,
                distance: check.distance,
                concealedByCover: true,
                blockedByWall: false
            };
        }
    }

    return {
        canSee: true,
        inCone: check.inCone,
        distance: check.distance,
        concealedByCover: false,
        blockedByWall: false
    };
}

export function evaluateSectorVision(ltm) {
    if (!ltm || !Array.isArray(ltm.grid)) {
        return { liveSightCount: 0, enemyVisionCount: 0, enemyDetections: [], actorSightings: [] };
    }
    if (!(ltm.exploredLocalCells instanceof Set)) {
        ltm.exploredLocalCells = new Set(Array.isArray(ltm.exploredLocalCells) ? ltm.exploredLocalCells : []);
    }

    const liveSightCells = new Set();
    (ltm.squadBlips || []).forEach(blip => {
        if (blip.alive === false) return;
        blip.facing = normalizeFacing(blip.facing || 'UP');
        blip.fovDegrees = getActorFovDegrees(blip);
        const vis = computeActorVisibleCells(blip, ltm.grid);
        blip.visibleCellsCount = vis.size;
        vis.forEach(k => {
            liveSightCells.add(k);
            ltm.exploredLocalCells.add(k);
        });
    });
    ltm.liveSightCells = liveSightCells;

    const enemyVisionCells = new Set();
    const enemyDetections = [];
    const livingBlips = (ltm.squadBlips || []).filter(b => b.alive !== false);

    (ltm.enemyUnits || []).forEach(enemy => {
        if (!enemy.alive || enemy.isSupplyCache || enemy.isBreakableUrn) {
            enemy.detectedBlipIds = [];
            enemy.visibleCellsCount = 0;
            return;
        }
        enemy.facing = normalizeFacing(enemy.facing || 'LEFT');
        enemy.fovDegrees = getActorFovDegrees(enemy);
        enemy.sightRadius = getActorSightRadius(enemy, ltm.grid);

        const eVis = computeActorVisibleCells(enemy, ltm.grid, { peripheralRadius: 1.0 });
        enemy.visibleCellsCount = eVis.size;
        eVis.forEach(k => enemyVisionCells.add(k));

        const spottedIds = [];
        livingBlips.forEach(blip => {
            const seeRes = canActorSeeTarget(enemy, blip, ltm.grid);
            if (seeRes.canSee) {
                spottedIds.push(blip.blipId);
                enemyDetections.push({
                    observerId: enemy.id,
                    observerName: enemy.name,
                    targetBlipId: blip.blipId,
                    targetName: blip.name,
                    distance: Number(seeRes.distance.toFixed(2)),
                    inCone: seeRes.inCone
                });
            }
        });
        enemy.detectedBlipIds = spottedIds;
        enemy.alertState = spottedIds.length > 0
            ? 'ALERTED'
            : ((enemy.alertLevel || 0) >= 40 ? 'SUSPICIOUS' : 'UNAWARE');
    });
    ltm.enemyVisionCells = enemyVisionCells;

    const actorSightings = [];
    (ltm.villageActors || []).forEach(npc => {
        if (!npc.alive) {
            npc.detectedActorIds = [];
            npc.visibleCellsCount = 0;
            return;
        }
        npc.facing = normalizeFacing(npc.facing || 'DOWN');
        npc.fovDegrees = getActorFovDegrees(npc);
        npc.sightRadius = getActorSightRadius(npc, ltm.grid);
        const nVis = computeActorVisibleCells(npc, ltm.grid, { peripheralRadius: 1.0 });
        npc.visibleCellsCount = nVis.size;

        const seenIds = [];
        livingBlips.forEach(blip => {
            const seeRes = canActorSeeTarget(npc, blip, ltm.grid);
            if (seeRes.canSee) {
                seenIds.push(blip.blipId);
                actorSightings.push({
                    observerId: npc.id,
                    observerName: npc.name,
                    targetId: blip.blipId,
                    distance: Number(seeRes.distance.toFixed(2))
                });
            }
        });
        npc.detectedActorIds = seenIds;
    });

    return {
        liveSightCount: liveSightCells.size,
        enemyVisionCount: enemyVisionCells.size,
        enemyDetections,
        actorSightings
    };
}

export const VisionEngine = {
    FACING_VECTORS,
    OPAQUE_TILE_TYPES,
    ATTENUATING_TILE_TYPES,
    ELEVATED_TILE_TYPES,
    ROLE_FOV_DEGREES,
    normalizeFacing,
    facingFromDelta,
    isTileOpaque,
    getTileOpacity,
    isCellElevated,
    getActorFovDegrees,
    getActorSightRadius,
    hasLineOfSight,
    isCellInActorVisionCone,
    computeActorVisibleCells,
    canActorSeeTarget,
    evaluateSectorVision
};

rootScope.VisionEngine = VisionEngine;
export default VisionEngine;

