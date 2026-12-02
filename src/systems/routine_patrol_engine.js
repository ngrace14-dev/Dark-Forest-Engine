/**
 * ============================================================================
 * Dark Forest Engine — 8-Bit Village Routines & Guard Patrol Engine
 * File: src/systems/routine_patrol_engine.js
 *
 * Pure headless, deterministic 8-bit simulation for:
 * - Village Citizen Daily Routines (DAWN -> DAY -> DUSK -> NIGHT task-buckets)
 * - Settlement Guard & Wilderness Enemy Patrol Waypoint Loops
 * - Walkable-tile path stepping & facing updates synced with VisionEngine
 * - Guard Warrant / Heat Awareness via BountyEngine
 * ============================================================================
 */

import { VisionEngine } from './vision_engine.js';
import { UniversalActorEngine } from './universal_actor_engine.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const ROUTINE_PHASES = Object.freeze({
    DAWN:  { id: 'DAWN',  label: 'Dawn Awakening',    hours: [5, 6, 7, 8],      icon: '🌅' },
    DAY:   { id: 'DAY',   label: 'Daylight Duties',   hours: [9, 10, 11, 12, 13, 14, 15, 16], icon: '☀️' },
    DUSK:  { id: 'DUSK',  label: 'Dusk Gathering',    hours: [17, 18, 19, 20],  icon: '🌆' },
    NIGHT: { id: 'NIGHT', label: 'Night Watch & Rest', hours: [21, 22, 23, 0, 1, 2, 3, 4], icon: '🌙' }
});

export function getRoutinePhaseForHour(hour = 9) {
    const h = ((Math.floor(Number(hour) || 0) % 24) + 24) % 24;
    if (h >= 5 && h <= 8) return ROUTINE_PHASES.DAWN;
    if (h >= 9 && h <= 16) return ROUTINE_PHASES.DAY;
    if (h >= 17 && h <= 20) return ROUTINE_PHASES.DUSK;
    return ROUTINE_PHASES.NIGHT;
}

function isWalkableCell(grid, gx, gy) {
    const h = grid?.length || 0;
    const w = grid?.[0]?.length || 0;
    if (gx < 0 || gx >= w || gy < 0 || gy >= h) return false;
    const cell = grid[gy]?.[gx];
    if (!cell) return false;
    return !cell.solid;
}

function findNearestWalkable(grid, prefX, prefY, maxR = 4) {
    const h = grid?.length || 20;
    const w = grid?.[0]?.length || 20;
    const cx = Math.max(0, Math.min(w - 1, Math.round(prefX)));
    const cy = Math.max(0, Math.min(h - 1, Math.round(prefY)));
    if (isWalkableCell(grid, cx, cy)) return { gx: cx, gy: cy };
    for (let r = 1; r <= maxR; r++) {
        for (let oy = -r; oy <= r; oy++) {
            for (let ox = -r; ox <= r; ox++) {
                const nx = cx + ox;
                const ny = cy + oy;
                if (isWalkableCell(grid, nx, ny)) return { gx: nx, gy: ny };
            }
        }
    }
    return { gx: cx, gy: cy };
}

function dedupeWaypoints(pts = []) {
    const out = [];
    const seen = new Set();
    for (const p of pts) {
        if (!p) continue;
        const k = `${p.gx},${p.gy}`;
        if (!seen.has(k)) {
            seen.add(k);
            out.push({ gx: p.gx, gy: p.gy });
        }
    }
    return out;
}

function buildSettlementPatrolRoutes(grid, settlementBlueprint) {
    const monoX = settlementBlueprint?.monolithPos?.gx ?? 9;
    const monoY = settlementBlueprint?.monolithPos?.gy ?? 9;
    const axis = settlementBlueprint?.roadAxis || 'EW';

    // Guard 1: Monolith Perimeter Loop (clockwise around the 2x2 Anchor-Stone Monolith)
    const rawMonoLoop = [
        { gx: monoX - 1, gy: monoY - 1 },
        { gx: monoX + 2, gy: monoY - 1 },
        { gx: monoX + 2, gy: monoY + 2 },
        { gx: monoX - 1, gy: monoY + 2 }
    ].map(p => findNearestWalkable(grid, p.gx, p.gy, 3));

    // Guard 2: Road & Gate Checkpoint Patrol
    let rawRoadLoop;
    if (axis === 'NS') {
        rawRoadLoop = [
            { gx: 10, gy: 2 },
            { gx: 10, gy: 7 },
            { gx: 10, gy: 13 },
            { gx: 10, gy: 17 }
        ];
    } else if (axis === 'DIAG_NE') {
        rawRoadLoop = [
            { gx: 16, gy: 3 },
            { gx: 12, gy: 7 },
            { gx: 7, gy: 12 },
            { gx: 3, gy: 16 }
        ];
    } else if (axis === 'DIAG_NW') {
        rawRoadLoop = [
            { gx: 3, gy: 3 },
            { gx: 7, gy: 7 },
            { gx: 12, gy: 12 },
            { gx: 16, gy: 16 }
        ];
    } else {
        rawRoadLoop = [
            { gx: 2, gy: 10 },
            { gx: 7, gy: 10 },
            { gx: 13, gy: 10 },
            { gx: 17, gy: 10 }
        ];
    }
    const roadLoop = dedupeWaypoints(rawRoadLoop.map(p => findNearestWalkable(grid, p.gx, p.gy, 3)));

    // Guard 3: Outer Ward / Building Doorstep Circuit
    const rooms = settlementBlueprint?.rooms || [];
    const doorstepPts = rooms.map(rm => {
        const doorX = rm.doorSide === 'WEST' ? rm.x0 - 1 : (rm.doorSide === 'EAST' ? rm.x0 + rm.w : Math.floor(rm.x0 + rm.w / 2));
        const doorY = rm.doorSide === 'NORTH' ? rm.y0 - 1 : (rm.doorSide === 'SOUTH' ? rm.y0 + rm.h : Math.floor(rm.y0 + rm.h / 2));
        return findNearestWalkable(grid, doorX, doorY, 3);
    });
    const wardLoop = dedupeWaypoints([
        ...doorstepPts,
        findNearestWalkable(grid, monoX - 2, monoY + 1, 3),
        findNearestWalkable(grid, monoX + 3, monoY - 1, 3)
    ]);

    return {
        monolithLoop: dedupeWaypoints(rawMonoLoop),
        roadLoop,
        wardLoop
    };
}

function collectWalkableAnchors(grid) {
    const streets = [];
    const floors = [];
    const open = [];
    for (let gy = 1; gy < (grid?.length || 20) - 1; gy++) {
        for (let gx = 1; gx < (grid[0]?.length || 20) - 1; gx++) {
            const c = grid[gy]?.[gx];
            if (!c || c.solid) continue;
            if (c.tileType === 'BLUEPRINT_FLOOR') floors.push({ gx, gy });
            else if (c.isRoadTile || c.tileType === 'PLAZA_FLAGSTONE') streets.push({ gx, gy });
            else open.push({ gx, gy });
        }
    }
    return { streets, floors, open };
}

function assignEnemyPatrolRoutes(ltm, grid) {
    let patrolsAssigned = 0;
    (ltm.enemyUnits || []).forEach((enemy, idx) => {
        if (!enemy.alive || enemy.isSupplyCache || enemy.isBreakableUrn) return;
        if (!Array.isArray(enemy.patrolWaypoints) || enemy.patrolWaypoints.length === 0) {
            if (enemy.isAdvancedUnit) {
                enemy.patrolWaypoints = dedupeWaypoints([
                    findNearestWalkable(grid, enemy.gx, enemy.gy, 2),
                    findNearestWalkable(grid, Math.min(18, enemy.gx + 1), enemy.gy, 2),
                    findNearestWalkable(grid, enemy.gx, Math.min(18, enemy.gy + 1), 2)
                ]);
            } else {
                const offset = idx % 2 === 0 ? -2 : 2;
                enemy.patrolWaypoints = dedupeWaypoints([
                    findNearestWalkable(grid, enemy.gx, enemy.gy, 2),
                    findNearestWalkable(grid, enemy.gx + offset, enemy.gy, 2),
                    findNearestWalkable(grid, enemy.gx + offset, enemy.gy + 2, 2),
                    findNearestWalkable(grid, enemy.gx, enemy.gy + 2, 2)
                ]);
            }
            enemy.patrolIndex = 0;
            enemy.waitTicks = 0;
            patrolsAssigned++;
        }
    });
    return patrolsAssigned;
}

export function spawnSectorActorsAndPatrols(ltm, settlementBlueprint = null, opts = {}) {
    if (!ltm || !Array.isArray(ltm.grid)) return { villageActors: [], patrolsAssigned: 0 };
    const grid = ltm.grid;
    const hour = Number.isFinite(Number(opts.worldHour)) ? Number(opts.worldHour) : (ltm.worldHour ?? 10);
    ltm.worldHour = ((Math.floor(hour) % 24) + 24) % 24;
    ltm.routinePhase = getRoutinePhaseForHour(ltm.worldHour);

    let patrolsAssigned = assignEnemyPatrolRoutes(ltm, grid);
    const villageActors = [];
    const isDestroyedSettlement = Boolean(ltm.isCapitalDestroyed || ltm.isVillageDestroyed);

    if (ltm.settlementId !== null && ltm.settlementId !== undefined && !isDestroyedSettlement) {
        const settlementName = ltm.settlementName || settlementBlueprint?.name || 'Settlement';
        const houseName = ltm.enemyFaction || settlementBlueprint?.house || 'House Watch';

        if (ltm.isCapitalMetropolis || ltm.isThornvaleVillage || ltm.isIronRetortVillage || ltm.isMiresEdgeVillage) {
            const { streets, floors, open } = collectWalkableAnchors(grid);
            const fallbackPt = streets[0] || floors[0] || open[0] || { gx: 10, gy: 10 };
            const sLoop = streets.length >= 4
                ? dedupeWaypoints([streets[0], streets[Math.floor(streets.length * 0.33)], streets[Math.floor(streets.length * 0.66)], streets[streets.length - 1]])
                : dedupeWaypoints([fallbackPt, findNearestWalkable(grid, fallbackPt.gx + 2, fallbackPt.gy, 3)]);

            villageActors.push({
                id: `guard_metro_1_${ltm.settlementId}`,
                name: `${houseName} Avenue Watchman`,
                isVillageActor: true, isGuard: true, role: 'WATCHMAN',
                occupation: 'Avenue Patrol Guard', faction: houseName, settlementName, modelId: 'armed_villagers',
                gx: sLoop[0].gx, gy: sLoop[0].gy, facing: 'RIGHT', fovDegrees: 100, sightRadius: 5,
                patrolWaypoints: sLoop, patrolIndex: 0, waitTicks: 0,
                routineTask: 'PATROL_AVENUE', alive: true, detectedActorIds: []
            });
            patrolsAssigned++;

            const resHome = floors[0] || fallbackPt;
            const resWork = streets[Math.floor(streets.length / 2)] || fallbackPt;
            const resStart = ltm.routinePhase.id === 'NIGHT' ? resHome : resWork;
            villageActors.push({
                id: `resident_metro_1_${ltm.settlementId}`,
                name: `${settlementName} Master Guild-Factor`,
                isVillageActor: true, isGuard: false, role: 'MERCHANT',
                assignedCareerId: ltm.isIronRetortVillage ? 'alchemist' : (ltm.isThornvaleVillage ? 'teacher' : 'merchant'),
                locationQuarter: ltm.isIronRetortVillage ? 'Grand Copper Alembic Refinery' : (ltm.isThornvaleVillage ? 'Hedged Academy Cloister' : 'Grand Market Weave'),
                occupation: 'Guild Merchant Factor', faction: houseName, settlementName, modelId: 'house_noble',
                gx: resStart.gx, gy: resStart.gy, facing: 'DOWN', fovDegrees: 95, sightRadius: 4,
                scheduleTargets: { DAWN: resWork, DAY: resWork, DUSK: fallbackPt, NIGHT: resHome },
                waitTicks: 0, routineTask: ltm.routinePhase.id === 'NIGHT' ? 'SHELTERED_AT_HOME' : 'TENDING_COMMERCE',
                alive: true, detectedActorIds: []
            });
        } else if (settlementBlueprint) {
            const routes = buildSettlementPatrolRoutes(grid, settlementBlueprint);
            const g1Pos = routes.monolithLoop[0] || { gx: 8, gy: 8 };
            const g2Pos = routes.roadLoop[0] || { gx: 4, gy: 10 };

            villageActors.push({
                id: `guard_mono_${ltm.settlementId}`,
                name: `${houseName} Monolith Sentinel`,
                isVillageActor: true, isGuard: true, role: 'WATCHMAN',
                occupation: 'Anchor-Stone Guard', faction: houseName, settlementName, modelId: 'armed_villagers',
                gx: g1Pos.gx, gy: g1Pos.gy, facing: 'RIGHT', fovDegrees: 100, sightRadius: 5,
                patrolWaypoints: routes.monolithLoop, patrolIndex: 0, waitTicks: 0,
                routineTask: 'PATROL_MONOLITH_PERIMETER', alive: true, detectedActorIds: []
            });
            villageActors.push({
                id: `guard_road_${ltm.settlementId}`,
                name: `${houseName} Causeway Patrolman`,
                isVillageActor: true, isGuard: true, role: 'ESCORT_WARDEN',
                occupation: 'Road & Gate Patrol', faction: houseName, settlementName, modelId: 'armed_villagers',
                gx: g2Pos.gx, gy: g2Pos.gy, facing: 'RIGHT', fovDegrees: 100, sightRadius: 5,
                patrolWaypoints: routes.roadLoop, patrolIndex: 0, waitTicks: 0,
                routineTask: 'PATROL_CAUSEWAY_GATES', alive: true, detectedActorIds: []
            });
            patrolsAssigned += 2;
            populateSettlementResidents(villageActors, grid, settlementBlueprint, routes, ltm.routinePhase.id, settlementName, houseName, ltm.settlementId);
        }
    }

    // Universal Actor Symmetry: roll Birthrights, Stat Blocks, CA-13 Carvings, Weibull Variance & Inclinations for ALL NPCs & Enemies
    for (let i = 0; i < villageActors.length; i++) {
        villageActors[i] = UniversalActorEngine.rollActorBirthrightAndStats(villageActors[i], { seed: `${ltm.seed || 1}::va::${villageActors[i].id}` });
        if (settlementBlueprint?.monolithPos) {
            UniversalActorEngine.recordActorKnowledge(villageActors[i], 'knownPOIs', {
                gx: settlementBlueprint.monolithPos.gx,
                gy: settlementBlueprint.monolithPos.gy,
                label: `${ltm.settlementName || 'Settlement'} Anchor-Stone Monolith`
            });
        }
    }
    if (Array.isArray(ltm.enemyUnits)) {
        for (let i = 0; i < ltm.enemyUnits.length; i++) {
            const eu = ltm.enemyUnits[i];
            if (eu && !eu.isSupplyCache && !eu.isBreakableUrn) {
                ltm.enemyUnits[i] = UniversalActorEngine.rollActorBirthrightAndStats(eu, { seed: `${ltm.seed || 1}::eu::${eu.id}` });
            }
        }
    }

    ltm.villageActors = villageActors;
    return { villageActors, patrolsAssigned };
}

const SETTLEMENT_CAREER_SPECIALTIES = Object.freeze({
    0: ['merchant', 'historian', 'scribe'],
    1: ['alchemist', 'hunter'],
    2: ['blacksmith', 'warden'],
    3: ['gatherer', 'alchemist'],
    4: ['blacksmith', 'trapper'],
    5: ['trapper', 'hunter'],
    6: ['rune_scholar', 'scribe'],
    7: ['rune_scholar', 'historian', 'lorekeeper'],
    8: ['info_broker', 'scribe'],
    9: ['gatherer', 'alchemist'],
    10: ['teacher', 'diplomat'],
    11: ['alchemist', 'historian'],
    12: ['farmer', 'scribe'],
    13: ['blacksmith', 'rune_engineer'],
    14: ['alchemist', 'merchant'],
    15: ['gatherer', 'scribe'],
    16: ['lorekeeper', 'registrar'],
    17: ['merchant', 'hunter'],
    18: ['hunter', 'blacksmith'],
    19: ['warden', 'historian', 'scribe'],
    20: ['warden', 'scribe']
});

function populateSettlementResidents(villageActors, grid, settlementBlueprint, routes, phaseId, settlementName, houseName, settlementId) {
    const monoPlaza = findNearestWalkable(grid, (settlementBlueprint.monolithPos?.gx ?? 9) - 1, (settlementBlueprint.monolithPos?.gy ?? 9) + 2, 3);
    const roadMid = routes.roadLoop[Math.floor(routes.roadLoop.length / 2)] || monoPlaza;
    const rooms = settlementBlueprint.rooms || [];
    const specialties = SETTLEMENT_CAREER_SPECIALTIES[Number(settlementId)] || ['hunter', 'scribe'];

    rooms.forEach((rm, rIdx) => {
        const interiorPt = findNearestWalkable(grid, rm.x0 + 2, rm.y0 + 2, 2);
        const doorPt = findNearestWalkable(
            grid,
            rm.doorSide === 'WEST' ? rm.x0 - 1 : (rm.doorSide === 'EAST' ? rm.x0 + rm.w : Math.floor(rm.x0 + rm.w / 2)),
            rm.doorSide === 'NORTH' ? rm.y0 - 1 : (rm.doorSide === 'SOUTH' ? rm.y0 + rm.h : Math.floor(rm.y0 + rm.h / 2)),
            2
        );
        const isArtisan = rIdx === 0;
        const assignedCareerId = specialties[rIdx % specialties.length] || (isArtisan ? 'hunter' : 'scribe');
        const sched = { DAWN: doorPt, DAY: isArtisan ? interiorPt : doorPt, DUSK: monoPlaza, NIGHT: interiorPt };
        const startPt = sched[phaseId] || doorPt;
        villageActors.push({
            id: `villager_${settlementId}_${rIdx}`,
            name: isArtisan ? `${settlementName} Master Liaison (${assignedCareerId.toUpperCase()})` : `${settlementName} Parish Scribe (${assignedCareerId.toUpperCase()})`,
            isVillageActor: true, isGuard: false, role: isArtisan ? 'MERCHANT' : 'SCRIBE',
            assignedCareerId,
            locationQuarter: rm.title,
            occupation: `${rm.title} (${assignedCareerId})`, faction: houseName, settlementName,
            modelId: isArtisan ? 'house_noble' : 'expedition_scouts',
            gx: startPt.gx, gy: startPt.gy, facing: 'DOWN', fovDegrees: 95, sightRadius: 4,
            scheduleTargets: sched, waitTicks: 0,
            routineTask: phaseId === 'NIGHT' ? 'SHELTERED_INDOORS' : (isArtisan ? `WORK_${rm.title.toUpperCase()}` : `TEND_${rm.title.toUpperCase()}`),
            alive: true, detectedActorIds: []
        });
    });

    const folkSched = {
        DAWN: roadMid, DAY: monoPlaza, DUSK: roadMid,
        NIGHT: findNearestWalkable(grid, (rooms[0]?.x0 ?? 3) + 2, (rooms[0]?.y0 ?? 3) + 2, 3)
    };
    const folkStart = folkSched[phaseId] || monoPlaza;
    villageActors.push({
        id: `villager_folk_${settlementId}`,
        name: `${settlementName} Wayward Villager`,
        isVillageActor: true, isGuard: false, role: 'VILLAGER',
        occupation: 'Settlement Commoner', faction: houseName, settlementName, modelId: 'expedition_scouts',
        gx: folkStart.gx, gy: folkStart.gy, facing: 'LEFT', fovDegrees: 95, sightRadius: 4,
        scheduleTargets: folkSched, patrolWaypoints: dedupeWaypoints([monoPlaza, roadMid]),
        patrolIndex: 0, waitTicks: 0,
        routineTask: phaseId === 'NIGHT' ? 'SHELTERED_INDOORS' : 'DAILY_VILLAGE_ERRANDS',
        alive: true, detectedActorIds: []
    });
}

function findNextStepBFS(grid, startX, startY, goalX, goalY, occupiedKeys) {
    const h = grid?.length || 20;
    const w = grid?.[0]?.length || 20;
    const tx = Math.max(0, Math.min(w - 1, Math.round(goalX)));
    const ty = Math.max(0, Math.min(h - 1, Math.round(goalY)));
    if (startX === tx && startY === ty) return null;

    const visited = new Uint8Array(w * h);
    const parent = new Int16Array(w * h).fill(-1);
    const queue = [];
    const startIdx = startY * w + startX;
    visited[startIdx] = 1;
    queue.push(startIdx);

    const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    let foundIdx = -1;
    let closestIdx = -1;
    let closestDist = Math.hypot(tx - startX, ty - startY);

    let head = 0;
    while (head < queue.length) {
        const cur = queue[head++];
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (cx === tx && cy === ty) {
            foundIdx = cur;
            break;
        }
        const dGoal = Math.hypot(tx - cx, ty - cy);
        if (dGoal < closestDist && cur !== startIdx) {
            closestDist = dGoal;
            closestIdx = cur;
        }
        for (const [ox, oy] of dirs) {
            const nx = cx + ox;
            const ny = cy + oy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            const nIdx = ny * w + nx;
            if (visited[nIdx]) continue;
            if (!isWalkableCell(grid, nx, ny)) continue;
            const isGoal = (nx === tx && ny === ty);
            if (!isGoal && occupiedKeys && occupiedKeys.has(`${nx},${ny}`)) continue;
            visited[nIdx] = 1;
            parent[nIdx] = cur;
            queue.push(nIdx);
        }
    }

    let trace = foundIdx >= 0 ? foundIdx : closestIdx;
    if (trace < 0) return null;
    while (parent[trace] >= 0 && parent[trace] !== startIdx) {
        trace = parent[trace];
    }
    const nextX = trace % w;
    const nextY = (trace - nextX) / w;
    if (occupiedKeys && occupiedKeys.has(`${nextX},${nextY}`)) return null;
    return { gx: nextX, gy: nextY };
}

function stepActorToward(actor, target, grid, occupiedKeys) {
    if (!actor || !target || actor.alive === false) return false;
    const dx = target.gx - actor.gx;
    const dy = target.gy - actor.gy;
    if (dx === 0 && dy === 0) return false;

    const bfsStep = findNextStepBFS(grid, actor.gx, actor.gy, target.gx, target.gy, occupiedKeys);
    if (bfsStep) {
        const stepDx = bfsStep.gx - actor.gx;
        const stepDy = bfsStep.gy - actor.gy;
        actor.gx = bfsStep.gx;
        actor.gy = bfsStep.gy;
        actor.facing = VisionEngine.facingFromDelta(stepDx, stepDy, actor.facing);
        return true;
    }

    const candidates = [];
    if (Math.abs(dx) >= Math.abs(dy)) {
        if (dx !== 0) candidates.push({ gx: actor.gx + Math.sign(dx), gy: actor.gy });
        if (dy !== 0) candidates.push({ gx: actor.gx, gy: actor.gy + Math.sign(dy) });
    } else {
        if (dy !== 0) candidates.push({ gx: actor.gx, gy: actor.gy + Math.sign(dy) });
        if (dx !== 0) candidates.push({ gx: actor.gx + Math.sign(dx), gy: actor.gy });
    }

    for (const c of candidates) {
        if (!isWalkableCell(grid, c.gx, c.gy)) continue;
        if (occupiedKeys && occupiedKeys.has(`${c.gx},${c.gy}`)) continue;
        const stepDx = c.gx - actor.gx;
        const stepDy = c.gy - actor.gy;
        actor.gx = c.gx;
        actor.gy = c.gy;
        actor.facing = VisionEngine.facingFromDelta(stepDx, stepDy, actor.facing);
        return true;
    }
    return false;
}

const CARDINAL_ROTATE = ['UP', 'RIGHT', 'DOWN', 'LEFT'];

function stepEnemyPatrolsPass(ltm, grid, occupied) {
    let moved = 0;
    const leadBlip = (ltm.squadBlips || []).find(b => b.blipId === ltm.selectedBlipId) || (ltm.squadBlips || [])[0] || null;
    (ltm.enemyUnits || []).forEach(enemy => {
        if (!enemy.alive || enemy.isSupplyCache || enemy.isBreakableUrn) return;

        // Special AI: Stalking/Ambushing Contract Hunter or Tier 5 Guild Bounty Hunter
        if ((enemy.isContractHunter || enemy.isGuildBountyHunter) && leadBlip) {
            const dist = Math.hypot(leadBlip.gx - enemy.gx, leadBlip.gy - enemy.gy);
            if (enemy.isContractHunter && enemy.hunterState === 'STALKING_AND_TRACKING') {
                // Trail player at 4-6 tiles without prematurely attacking
                if (dist > 5.0 && stepActorToward(enemy, leadBlip, grid, occupied)) {
                    moved++;
                    occupied.add(`${enemy.gx},${enemy.gy}`);
                } else {
                    enemy.facing = VisionEngine.facingFromDelta(leadBlip.gx - enemy.gx, leadBlip.gy - enemy.gy, enemy.facing);
                }
                return;
            }
            if ((enemy.hunterState === 'AMBUSH_READY' || enemy.hunterState === 'AMBUSHING' || enemy.isGuildBountyHunter) && dist > 1.2) {
                if (stepActorToward(enemy, leadBlip, grid, occupied)) {
                    moved++;
                    occupied.add(`${enemy.gx},${enemy.gy}`);
                }
                return;
            }
            return;
        }

        if (!Array.isArray(enemy.patrolWaypoints) || enemy.patrolWaypoints.length === 0) return;

        if ((enemy.waitTicks || 0) > 0) {
            enemy.waitTicks -= 1;
            const nextFaceIdx = (CARDINAL_ROTATE.indexOf(VisionEngine.normalizeFacing(enemy.facing)) + 1) % 4;
            enemy.facing = CARDINAL_ROTATE[nextFaceIdx];
            return;
        }

        const wp = enemy.patrolWaypoints[(enemy.patrolIndex || 0) % enemy.patrolWaypoints.length];
        if (enemy.gx === wp.gx && enemy.gy === wp.gy) {
            enemy.patrolIndex = ((enemy.patrolIndex || 0) + 1) % enemy.patrolWaypoints.length;
            enemy.waitTicks = 1;
            return;
        }

        if (stepActorToward(enemy, wp, grid, occupied)) {
            moved++;
            occupied.add(`${enemy.gx},${enemy.gy}`);
        } else {
            enemy.patrolIndex = ((enemy.patrolIndex || 0) + 1) % enemy.patrolWaypoints.length;
        }
    });
    return moved;
}

function stepVillageActorsPass(ltm, grid, occupied, phase) {
    let moved = 0;
    (ltm.villageActors || []).forEach(actor => {
        if (!actor.alive) return;
        let target = null;

        if (actor.isGuard && actor.pursuitTarget && (actor.alertState === 'ALERTED' || actor.alertState === 'SUPERVISING')) {
            const pDist = Math.hypot(actor.pursuitTarget.gx - actor.gx, actor.pursuitTarget.gy - actor.gy);
            const minStandoff = (actor.pursuitMode === 'FOLLOW_AND_QUESTION' || actor.pursuitMode === 'SUPERVISE_AND_FOLLOW') ? 2.0 : 1.0;
            if (pDist > minStandoff) {
                target = actor.pursuitTarget;
                actor.routineTask = actor.pursuitMode === 'SUPERVISE_AND_FOLLOW'
                    ? 'PROBATION_SUPERVISE_AND_FOLLOW'
                    : `PURSUIT_${actor.pursuitMode || 'ACTIVE'}`;
            } else {
                actor.facing = VisionEngine.facingFromDelta(actor.pursuitTarget.gx - actor.gx, actor.pursuitTarget.gy - actor.gy, actor.facing);
                actor.routineTask = actor.pursuitMode === 'SUPERVISE_AND_FOLLOW'
                    ? 'PROBATION_SHADOW_HOLD'
                    : `CORDON_${actor.pursuitMode || 'HOLD'}`;
                return;
            }
        } else if (actor.isGuard && Array.isArray(actor.patrolWaypoints) && actor.patrolWaypoints.length > 0) {
            if ((actor.waitTicks || 0) > 0) {
                actor.waitTicks -= 1;
                const idx = (CARDINAL_ROTATE.indexOf(VisionEngine.normalizeFacing(actor.facing)) + 1) % 4;
                actor.facing = CARDINAL_ROTATE[idx];
                return;
            }
            const wp = actor.patrolWaypoints[(actor.patrolIndex || 0) % actor.patrolWaypoints.length];
            if (actor.gx === wp.gx && actor.gy === wp.gy) {
                actor.patrolIndex = ((actor.patrolIndex || 0) + 1) % actor.patrolWaypoints.length;
                actor.waitTicks = 1;
                return;
            }
            target = wp;
            actor.routineTask = phase.id === 'NIGHT' ? 'NIGHT_WATCH_PATROL' : 'PATROL_ROUTE';
        } else if (actor.scheduleTargets) {
            const schedTarget = actor.scheduleTargets[phase.id] || actor.scheduleTargets.DAY;
            if (phase.id === 'DAY' && Array.isArray(actor.patrolWaypoints) && actor.patrolWaypoints.length > 1) {
                const wp = actor.patrolWaypoints[(actor.patrolIndex || 0) % actor.patrolWaypoints.length];
                if (actor.gx === wp.gx && actor.gy === wp.gy) {
                    actor.patrolIndex = ((actor.patrolIndex || 0) + 1) % actor.patrolWaypoints.length;
                    actor.waitTicks = 1;
                }
                target = actor.patrolWaypoints[(actor.patrolIndex || 0) % actor.patrolWaypoints.length];
                actor.routineTask = 'DAY_ERRANDS';
            } else {
                target = schedTarget;
                actor.routineTask = phase.id === 'NIGHT'
                    ? 'SHELTERED_FOR_NIGHT'
                    : (phase.id === 'DUSK' ? 'EVENING_PLAZA_GATHERING' : (phase.id === 'DAWN' ? 'DAWN_COMMUTE' : `WORKING_${String(actor.role || 'TRADE').toUpperCase()}`));
            }
        }

        if (target && (actor.gx !== target.gx || actor.gy !== target.gy)) {
            if (stepActorToward(actor, target, grid, occupied)) {
                moved++;
                occupied.add(`${actor.gx},${actor.gy}`);
            } else if (actor.isGuard && Array.isArray(actor.patrolWaypoints) && actor.patrolWaypoints.length > 1) {
                actor.patrolIndex = ((actor.patrolIndex || 0) + 1) % actor.patrolWaypoints.length;
            }
        }
    });
    return moved;
}

export function stepSectorActorsAndPatrols(ltm, opts = {}) {
    if (!ltm || !Array.isArray(ltm.grid)) return { movedCount: 0, guardBountySightings: [], phase: null };
    const steps = Math.max(1, Math.round(Number(opts.steps) || 1));
    const grid = ltm.grid;

    const prevHour = ltm.worldHour ?? 10;
    if (Number.isFinite(Number(opts.advanceHours)) && Number(opts.advanceHours) !== 0) {
        ltm.worldHour = (((prevHour + Number(opts.advanceHours)) % 24) + 24) % 24;
    }
    const phase = getRoutinePhaseForHour(ltm.worldHour ?? 10);
    ltm.routinePhase = phase;
    const crossedSunset = Number(opts.advanceHours) > 0 && ((prevHour < 18 && ltm.worldHour >= 18) || (prevHour > ltm.worldHour && (ltm.worldHour >= 18 || prevHour < 18)));

    let movedCount = 0;
    const guardBountySightings = [];

    const laborSwingResults = [];
    const autonomousActions = [];
    for (let s = 0; s < steps; s++) {
        const occupied = new Set();
        (ltm.squadBlips || []).forEach(b => {
            if (b.alive !== false) occupied.add(`${b.gx},${b.gy}`);
            if (b.alive !== false && b.controlMode === 'AUTONOMOUS') {
                const autoAct = UniversalActorEngine.stepAutonomousActorDecision(b, ltm);
                if (autoAct) {
                    autonomousActions.push(autoAct);
                    if (autoAct.message && Array.isArray(ltm.tacticalLogs)) {
                        ltm.tacticalLogs.unshift(autoAct.message);
                    }
                }
            }
            if (b.alive !== false && b.laborState?.active && rootScope.GridInteractionEngine?.executeSingleLaborSwing) {
                const swingRes = rootScope.GridInteractionEngine.executeSingleLaborSwing(ltm, b);
                if (swingRes) laborSwingResults.push(swingRes);
            }
        });
        movedCount += stepEnemyPatrolsPass(ltm, grid, occupied);
        movedCount += stepVillageActorsPass(ltm, grid, occupied, phase);
        if (rootScope.CaravanLogisticsEngine?.stepRoadTrafficOnGrid) {
            movedCount += rootScope.CaravanLogisticsEngine.stepRoadTrafficOnGrid(ltm);
        }
    }

    const visionResult = VisionEngine.evaluateSectorVision(ltm);

    const jurisdiction = ltm.enemyFaction || ltm.settlementName;
    const recKey = jurisdiction ? `${jurisdiction}::player` : null;
    const bountyCandidates = [rootScope.BountyEngine, rootScope.SovereignCrimeAndBountyEngine, rootScope._mobileBountyFallback];
    const bountyEngine = (recKey && bountyCandidates.find(eng => eng?.offenderRecords?.get?.(recKey)))
        || rootScope.BountyEngine
        || rootScope.SovereignCrimeAndBountyEngine
        || rootScope._mobileBountyFallback
        || null;
    const leadBlip = (ltm.squadBlips || []).find(b => b.blipId === ltm.selectedBlipId) || (ltm.squadBlips || [])[0] || null;
    if (bountyEngine && jurisdiction) {
        const rec = bountyEngine.offenderRecords?.get?.(recKey);
        if (rec && rec.currentHeat > 0) {
            const tier = bountyEngine.getPursuitTierForHeat(rec.currentHeat);
            const isProbationSupervision = rec.currentHeat >= 400 && !rec.activeHostileManhunt && !ltm.isPrisonQuarry && Boolean(ltm.settlementName);
            if (isProbationSupervision) {
                const guards = (ltm.villageActors || []).filter(g => g.alive && g.isGuard).slice(0, 2);
                ltm.probationMode = {
                    active: true,
                    jurisdiction,
                    heat: rec.currentHeat,
                    supervisingGuardIds: guards.map(g => g.id)
                };
                guards.forEach(g => {
                    g.alertState = 'SUPERVISING';
                    g.pursuitMode = 'SUPERVISE_AND_FOLLOW';
                    if (leadBlip) g.pursuitTarget = { gx: leadBlip.gx, gy: leadBlip.gy };
                });
            } else {
                (ltm.villageActors || []).forEach(g => {
                    if (!g.alive || !g.isGuard) return;
                    const spotted = Array.isArray(g.detectedActorIds) && g.detectedActorIds.length > 0;
                    if (spotted) {
                        g.alertState = 'ALERTED';
                        g.pursuitMode = tier?.guardBehavior || 'FOLLOW_AND_QUESTION';
                        if (leadBlip) g.pursuitTarget = { gx: leadBlip.gx, gy: leadBlip.gy };
                        guardBountySightings.push({
                            guardId: g.id,
                            guardName: g.name,
                            jurisdiction,
                            heat: rec.currentHeat,
                            pursuitTier: tier?.id || 'NOTICE_AND_SHADOW',
                            guardBehavior: g.pursuitMode
                        });
                    }
                    if (g.alertState === 'ALERTED' && leadBlip && tier?.tier >= 2) {
                        const gDist = Math.hypot(leadBlip.gx - g.gx, leadBlip.gy - g.gy);
                        if (gDist <= 1.5 && !ltm.pendingGuardIntercept) {
                            ltm.pendingGuardIntercept = {
                                guardId: g.id,
                                guardName: g.name,
                                jurisdiction,
                                heat: rec.currentHeat,
                                pursuitTier: tier.id,
                                guardBehavior: tier.guardBehavior
                            };
                        }
                    }
                });
            }
            // Tier 5 (550+ Heat): Open Adventurers Guild Bounty Hunter spawns on grid
            if (rec.currentHeat >= 550 && leadBlip && !(ltm.enemyUnits || []).some(e => e.isGuildBountyHunter && e.alive)) {
                const spawnPt = findNearestWalkable(grid, leadBlip.gx < 10 ? 18 : 1, leadBlip.gy < 10 ? 18 : 1, 3);
                ltm.enemyUnits = ltm.enemyUnits || [];
                ltm.enemyUnits.push({
                    id: `guild_bounty_hunter_${Date.now()}`,
                    name: `${jurisdiction} Guild Bounty Hunter`,
                    faction: 'Adventurers Guild',
                    role: 'VANGUARD_CAPTAIN',
                    isGuildBountyHunter: true,
                    modelId: 'the_huntsman',
                    gx: spawnPt.gx,
                    gy: spawnPt.gy,
                    facing: VisionEngine.facingFromDelta(leadBlip.gx - spawnPt.gx, leadBlip.gy - spawnPt.gy, 'LEFT'),
                    fovDegrees: 120,
                    sightRadius: 7,
                    alertState: 'ALERTED',
                    detectedBlipIds: [leadBlip.blipId],
                    hp: 150, maxHp: 150, poise: 90, maxPoise: 100, power: 55, alertLevel: 100,
                    alive: true
                });
            }
        }
    }

    // Check if an Ambush-Ready Contract Hunter has closed to ambush distance (<= 1.8 tiles)
    let pendingHunterAmbush = ltm.pendingHunterAmbush || null;
    if (leadBlip) {
        const hunterUnit = (ltm.enemyUnits || []).find(e => e.isContractHunter && e.alive && (e.hunterState === 'AMBUSH_READY' || e.hunterState === 'AMBUSHING'));
        if (hunterUnit) {
            const hDist = Math.hypot(leadBlip.gx - hunterUnit.gx, leadBlip.gy - hunterUnit.gy);
            if (hDist <= 1.8) {
                hunterUnit.hunterState = 'AMBUSHING';
                pendingHunterAmbush = {
                    hunterUnitId: hunterUnit.id,
                    hunterName: hunterUnit.name,
                    contractId: hunterUnit.targetContractId,
                    distance: Number(hDist.toFixed(2))
                };
                ltm.pendingHunterAmbush = pendingHunterAmbush;
            }
        }
    }

    let sunsetAudit = null;
    if (crossedSunset && rootScope.GridInteractionEngine?.runSunsetScribeAudit) {
        const auditRes = rootScope.GridInteractionEngine.runSunsetScribeAudit(ltm);
        if (auditRes?.ok) sunsetAudit = auditRes;
    }

    return {
        movedCount,
        phase,
        worldHour: ltm.worldHour,
        visionResult,
        guardBountySightings,
        pendingGuardIntercept: ltm.pendingGuardIntercept || null,
        pendingHunterAmbush,
        sunsetAudit,
        laborSwingResults,
        autonomousActions
    };
}

export const RoutinePatrolEngine = {
    ROUTINE_PHASES,
    getRoutinePhaseForHour,
    spawnSectorActorsAndPatrols,
    stepSectorActorsAndPatrols
};

rootScope.RoutinePatrolEngine = RoutinePatrolEngine;
export default RoutinePatrolEngine;

