// ============================================================================
// Dark Forest Engine — Unified Living Ecology & Actor LOD Hydration Director
// File: src/systems/living_ecology_director.js
// Pure ES Module (Zero DOM / Zero Three.js dependencies, deterministic & null-safe)
// Unifies Wild Forest Fauna & Village/Settlement Humanoids ("Numbers vs. Bodies")
// ============================================================================

export const ECOLOGY_DEFAULTS = Object.freeze({
    GRID_SIZE: 64,
    CELL_METERS: 16,
    CHUNK_CELLS: 8,
    VISUAL_LOCK_METERS: 250,
    PERSONAL_BUBBLE_METERS: 18,
    HYDRATE_METERS: 300,
    DEHYDRATE_METERS: 350,
    DEFAULT_COS_HALF_FOV: Math.cos((55 * Math.PI) / 180),
    REGROWTH_RATE: 0.004,
    DANGER_DECAY: 0.005,
    IN_GAME_DAYS_PER_SEC: 0.04
});

export const ECOLOGY_INTENTS = Object.freeze({
    GRAZING: 'Grazing',
    RESTING: 'Resting',
    MIGRATING: 'Migrating',
    FLEEING: 'Fleeing',
    HUNTING: 'Hunting',
    WORKING_QUOTA: 'WorkingQuota',
    PATROLLING: 'Patrolling',
    CARAVAN_TRADE: 'CaravanTrade',
    RAIDING: 'Raiding',
    SHELTERING: 'Sheltering'
});

export const EMBODIMENT_STATES = Object.freeze({
    ABSTRACT_NUMBERS: 'AbstractNumbers',
    MATERIALIZED_BODIES: 'MaterializedBodies',
    PENDING_DEHYDRATE: 'PendingDehydrate'
});

export const ECOLOGY_COHORT_SPECIES = Object.freeze({
    HIGHLAND_CATTLE: Object.freeze({
        id: 'HIGHLAND_CATTLE', label: 'Highland Cattle', domain: 'FOREST',
        actorCategory: 'TAME_PASSIVE_ANIMAL', diet: 'HERBIVORE', barrierAllowed: false,
        maxSize: 12, adultAgeDays: 5, oldAgeDays: 20, maxLifespanDays: 28,
        grazeRate: 0.016, moveSpeed: 3.2, homeTetherWeight: 0.14, fearDecayPerSec: 0.018, reproCooldownDays: 2.3
    }),
    WILD_BOAR: Object.freeze({
        id: 'WILD_BOAR', label: 'Wild Boar', domain: 'FOREST',
        actorCategory: 'TAME_PASSIVE_ANIMAL', diet: 'HERBIVORE', barrierAllowed: false,
        maxSize: 14, adultAgeDays: 4, oldAgeDays: 16, maxLifespanDays: 23,
        grazeRate: 0.014, moveSpeed: 4.1, homeTetherWeight: 0.18, fearDecayPerSec: 0.012, reproCooldownDays: 1.9
    }),
    MEADOW_DEER: Object.freeze({
        id: 'MEADOW_DEER', label: 'Meadow Stag', domain: 'FOREST',
        actorCategory: 'TAME_PASSIVE_ANIMAL', diet: 'HERBIVORE', barrierAllowed: false,
        maxSize: 11, adultAgeDays: 4.5, oldAgeDays: 18, maxLifespanDays: 25,
        grazeRate: 0.012, moveSpeed: 5.0, homeTetherWeight: 0.11, fearDecayPerSec: 0.020, reproCooldownDays: 2.1
    }),
    TIMBER_WOLF: Object.freeze({
        id: 'TIMBER_WOLF', label: 'Timber Wolf Pack', domain: 'FOREST',
        actorCategory: 'HOSTILE_PREDATOR', diet: 'PREDATOR', barrierAllowed: false,
        maxSize: 7, adultAgeDays: 5, oldAgeDays: 19, maxLifespanDays: 26,
        grazeRate: 0, moveSpeed: 5.6, homeTetherWeight: 0.08, fearDecayPerSec: 0.030, reproCooldownDays: 3.4
    }),
    VILLAGE_CITIZEN: Object.freeze({
        id: 'VILLAGE_CITIZEN', label: 'Settlement Villagers', domain: 'VILLAGE',
        actorCategory: 'VILLAGER', diet: 'CIVIC', barrierAllowed: true,
        maxSize: 18, adultAgeDays: 12, oldAgeDays: 55, maxLifespanDays: 80,
        grazeRate: 0, moveSpeed: 2.8, homeTetherWeight: 0.45, fearDecayPerSec: 0.025, reproCooldownDays: 8.0
    }),
    TOWN_WATCH: Object.freeze({
        id: 'TOWN_WATCH', label: 'Settlement Garrison Watch', domain: 'VILLAGE',
        actorCategory: 'VILLAGER', diet: 'GARRISON', barrierAllowed: true,
        maxSize: 10, adultAgeDays: 12, oldAgeDays: 50, maxLifespanDays: 75,
        grazeRate: 0, moveSpeed: 3.9, homeTetherWeight: 0.55, fearDecayPerSec: 0.050, reproCooldownDays: 12.0
    }),
    MERCHANT_CARAVAN: Object.freeze({
        id: 'MERCHANT_CARAVAN', label: 'Runic Supply Caravan', domain: 'VILLAGE',
        actorCategory: 'MERCHANT_QUEST_CAREER', diet: 'CARAVAN', barrierAllowed: true,
        maxSize: 6, adultAgeDays: 12, oldAgeDays: 55, maxLifespanDays: 78,
        grazeRate: 0, moveSpeed: 3.6, homeTetherWeight: 0.10, fearDecayPerSec: 0.022, reproCooldownDays: 14.0
    }),
    BANDIT_WARBAND: Object.freeze({
        id: 'BANDIT_WARBAND', label: 'Outlaw Bandit Warband', domain: 'FOREST',
        actorCategory: 'HOSTILE_BANDIT', diet: 'RAIDER', barrierAllowed: true,
        maxSize: 9, adultAgeDays: 12, oldAgeDays: 48, maxLifespanDays: 68,
        grazeRate: 0, moveSpeed: 4.5, homeTetherWeight: 0.12, fearDecayPerSec: 0.028, reproCooldownDays: 9.0
    })
});

export function createDeterministicRng(seed = 2026) {
    let s = (Number(seed) || 2026) >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}

export function getMemberLifeStage(member, species) {
    if (!member || !species) return 'Adult';
    if (member.ageDays < species.adultAgeDays) return 'Young';
    if (member.ageDays >= species.oldAgeDays) return 'Old';
    return 'Adult';
}

export function worldToCell(sim, x, z) {
    const sz = sim.gridSize;
    const cm = sim.cellMeters;
    return {
        cx: Math.max(0, Math.min(sz - 1, Math.floor(x / cm))),
        cy: Math.max(0, Math.min(sz - 1, Math.floor(z / cm)))
    };
}

export function cellToWorld(sim, cx, cy) {
    const cm = sim.cellMeters;
    return { x: (cx + 0.5) * cm, z: (cy + 0.5) * cm };
}

export function createEcologyWorld(opts = {}) {
    const gridSize = opts.gridSize || ECOLOGY_DEFAULTS.GRID_SIZE;
    const cellMeters = opts.cellMeters || ECOLOGY_DEFAULTS.CELL_METERS;
    const seed = opts.seed ?? 2026;
    const rng = createDeterministicRng(seed);

    const grid = [];
    for (let x = 0; x < gridSize; x++) {
        const col = [];
        for (let y = 0; y < gridSize; y++) {
            const nx = (x - gridSize / 2) / (gridSize / 2);
            const ny = (y - gridSize / 2) / (gridSize / 2);
            const radial = Math.hypot(nx, ny);
            const wobble = 0.08 * Math.sin(x * 0.25) * Math.cos(y * 0.25);
            const walkable = opts.allWalkable ? true : (radial + wobble) < 0.90;
            col.push({
                walkable,
                isRidge: false,
                settlementId: null,
                runeType: null,
                forage: walkable ? (0.58 + rng() * 0.36) : 0,
                dangerHeat: 0,
                unrest: 0
            });
        }
        grid.push(col);
    }

    return {
        seed, rng, gridSize, cellMeters,
        worldMeters: gridSize * cellMeters,
        config: {
            regrowthRate: opts.regrowthRate ?? ECOLOGY_DEFAULTS.REGROWTH_RATE,
            grazeMultiplier: opts.grazeMultiplier ?? 1.0,
            dangerDecay: opts.dangerDecay ?? ECOLOGY_DEFAULTS.DANGER_DECAY,
            visualLockMeters: opts.visualLockMeters ?? ECOLOGY_DEFAULTS.VISUAL_LOCK_METERS,
            personalBubbleMeters: opts.personalBubbleMeters ?? ECOLOGY_DEFAULTS.PERSONAL_BUBBLE_METERS,
            hydrateMeters: opts.hydrateMeters ?? ECOLOGY_DEFAULTS.HYDRATE_METERS,
            dehydrateMeters: opts.dehydrateMeters ?? ECOLOGY_DEFAULTS.DEHYDRATE_METERS,
            inGameDaysPerSec: opts.inGameDaysPerSec ?? ECOLOGY_DEFAULTS.IN_GAME_DAYS_PER_SEC
        },
        grid,
        settlements: new Map(),
        cohorts: [],
        bodies: new Map(),
        nextCohortId: 1,
        nextMemberId: 1,
        worldDays: 1.0,
        players: [{ x: (gridSize * 0.5) * cellMeters, z: (gridSize * 0.5) * cellMeters, yaw: 0, cosHalfFov: ECOLOGY_DEFAULTS.DEFAULT_COS_HALF_FOV }]
    };
}

export function registerSettlementZone(sim, spec) {
    const { id, name, cx, cy, radiusCells = 3, wardedAlgiz = false, shrineBerkano = false } = spec;
    const chunkCells = ECOLOGY_DEFAULTS.CHUNK_CELLS;
    const lockedChunk = `${Math.floor(cx / chunkCells)},${Math.floor(cy / chunkCells)}`;
    const zone = {
        id, name: name || id, cx, cy, radiusCells, lockedChunk,
        stock: { ironbarkDust: 20, rations: 40, coldResin: 12 },
        raidsRepelled: 0
    };
    sim.settlements.set(id, zone);

    for (let dx = -radiusCells; dx <= radiusCells; dx++) {
        for (let dy = -radiusCells; dy <= radiusCells; dy++) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || nx >= sim.gridSize || ny < 0 || ny >= sim.gridSize) continue;
            if (dx * dx + dy * dy <= radiusCells * radiusCells) {
                const c = sim.grid[nx][ny];
                c.walkable = true;
                c.isRidge = false;
                c.settlementId = id;
                if (wardedAlgiz && (Math.abs(dx) === radiusCells || Math.abs(dy) === radiusCells)) c.runeType = 'ALGIZ';
                if (shrineBerkano && dx === 0 && dy === 0) c.runeType = 'BERKANO';
            }
        }
    }
    return zone;
}

export function createCohort(sim, opts) {
    const sp = typeof opts.species === 'string' ? ECOLOGY_COHORT_SPECIES[opts.species] : opts.species;
    if (!sp) throw new Error(`Unknown ecology species: ${opts.species}`);
    const cx = opts.cx ?? Math.floor(sim.gridSize / 2);
    const cy = opts.cy ?? Math.floor(sim.gridSize / 2);
    const pos = opts.x !== undefined && opts.z !== undefined ? { x: opts.x, z: opts.z } : cellToWorld(sim, cx, cy);
    const count = opts.count ?? (sp.diet === 'PREDATOR' ? 4 : 8);

    const members = Array.isArray(opts.members) ? opts.members.map((m) => ({
        animalId: m.animalId ?? sim.nextMemberId++,
        ageDays: m.ageDays ?? (sp.adultAgeDays + 2),
        health: m.health ?? 1.0,
        sex: m.sex ?? 'Female',
        role: m.role ?? sp.id
    })) : Array.from({ length: count }, (_, i) => ({
        animalId: sim.nextMemberId++,
        ageDays: 1.5 + sim.rng() * (sp.oldAgeDays * 0.92),
        health: 1.0,
        sex: i % 2 === 0 ? 'Female' : 'Male',
        role: sp.id
    }));

    const defaultIntent = sp.diet === 'CIVIC' ? ECOLOGY_INTENTS.WORKING_QUOTA
        : sp.diet === 'GARRISON' ? ECOLOGY_INTENTS.PATROLLING
        : sp.diet === 'CARAVAN' ? ECOLOGY_INTENTS.CARAVAN_TRADE
        : ECOLOGY_INTENTS.GRAZING;

    const cohort = {
        cohortId: sim.nextCohortId++,
        species: sp,
        domain: sp.domain,
        actorCategory: sp.actorCategory,
        settlementId: opts.settlementId || null,
        tradeTargetSettlementId: opts.tradeTargetSettlementId || null,
        homeCell: { cx, cy },
        x: pos.x, z: pos.z, targetX: pos.x, targetZ: pos.z,
        hunger: opts.hunger ?? 0.2,
        fear: opts.fear ?? 0.0,
        reproCooldownDays: opts.reproCooldownDays ?? (sp.reproCooldownDays * 0.6),
        intent: opts.intent || defaultIntent,
        state: EMBODIMENT_STATES.ABSTRACT_NUMBERS,
        members,
        history: [{ day: sim.worldDays, count: members.length, hunted: false }]
    };
    sim.cohorts.push(cohort);
    return cohort;
}

// --- Visibility Guard (250m Visual Lock + Padded Frustum + Terrain Ridge Occlusion) ---
export function isSegmentOccludedByTerrain(sim, x0, z0, x1, z1, customTerrainQuery = null) {
    if (typeof customTerrainQuery === 'function') return Boolean(customTerrainQuery(x0, z0, x1, z1));
    const dx = x1 - x0, dz = z1 - z0;
    const dist = Math.hypot(dx, dz);
    if (dist < 1) return false;
    const steps = Math.ceil(dist / (sim.cellMeters * 0.45));
    for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const { cx, cy } = worldToCell(sim, x0 + dx * t, z0 + dz * t);
        if (sim.grid[cx]?.[cy]?.isRidge) return true;
    }
    return false;
}

export function isPointObservedByAnyPlayer(sim, wx, wz, players = null, customTerrainQuery = null) {
    const list = Array.isArray(players) ? players : (sim.players || []);
    const lockSq = sim.config.visualLockMeters ** 2;
    const bubbleSq = sim.config.personalBubbleMeters ** 2;

    for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const dx = wx - p.x, dz = wz - p.z;
        const distSq = dx * dx + dz * dz;
        if (distSq > lockSq) continue;
        if (distSq < bubbleSq) return true;

        const dist = Math.sqrt(distSq);
        const fx = Math.cos(p.yaw || 0), fz = Math.sin(p.yaw || 0);
        const dot = (dx / dist) * fx + (dz / dist) * fz;
        const cosHalf = p.cosHalfFov ?? ECOLOGY_DEFAULTS.DEFAULT_COS_HALF_FOV;
        if (dot < cosHalf) continue;
        if (!isSegmentOccludedByTerrain(sim, p.x, p.z, wx, wz, customTerrainQuery)) return true;
    }
    return false;
}

// --- Hysteresis Hydration & Body Pool Director (300m Hydrate / 350m Dehydrate) ---
export function computeFormationOffset(index, spacing = 3.2) {
    const angle = index * 2.399963;
    const r = spacing * Math.sqrt(index + 1);
    return { ox: Math.cos(angle) * r, oz: Math.sin(angle) * r };
}

export function tryHydrateCohort(sim, cohort, opts = {}) {
    const players = opts.players || sim.players;
    const terrainQuery = opts.terrainQuery || null;
    if (isPointObservedByAnyPlayer(sim, cohort.x, cohort.z, players, terrainQuery)) return false;

    const bridge = opts.bodyBridge || null;
    const spacing = cohort.domain === 'VILLAGE' ? 2.4 : 3.2;
    for (let i = 0; i < cohort.members.length; i++) {
        const m = cohort.members[i];
        const { ox, oz } = computeFormationOffset(i, spacing);
        let sx = cohort.x + ox, sz = cohort.z + oz;
        if (isPointObservedByAnyPlayer(sim, sx, sz, players, terrainQuery)) { sx = cohort.x; sz = cohort.z; }
        sim.bodies.set(m.animalId, { x: sx, z: sz, vx: 0, vz: 0, health: m.health, cohortId: cohort.cohortId });
        if (bridge?.spawnBody) bridge.spawnBody(cohort, m, { x: sx, z: sz }, cohort.intent);
    }
    cohort.state = EMBODIMENT_STATES.MATERIALIZED_BODIES;
    if (typeof opts.onLog === 'function') opts.onLog(`Hydrated ${cohort.species.label} #${cohort.cohortId} -> ${cohort.members.length} bodies`, 'amber');
    return true;
}

export function tryDehydrateCohort(sim, cohort, opts = {}) {
    const players = opts.players || sim.players;
    const terrainQuery = opts.terrainQuery || null;
    const bridge = opts.bodyBridge || null;

    for (const m of cohort.members) {
        const live = bridge?.tryReadBodyState ? bridge.tryReadBodyState(m.animalId) : sim.bodies.get(m.animalId);
        const px = live ? live.x : cohort.x;
        const pz = live ? live.z : cohort.z;
        if (isPointObservedByAnyPlayer(sim, px, pz, players, terrainQuery)) return false;
    }

    let sumX = 0, sumZ = 0, cnt = 0;
    for (const m of cohort.members) {
        const live = bridge?.tryReadBodyState ? bridge.tryReadBodyState(m.animalId) : sim.bodies.get(m.animalId);
        if (live) {
            m.health = live.health;
            sumX += live.x; sumZ += live.z; cnt++;
        }
        sim.bodies.delete(m.animalId);
        if (bridge?.despawnBody) bridge.despawnBody(m.animalId);
    }
    if (cnt > 0) { cohort.x = sumX / cnt; cohort.z = sumZ / cnt; }
    cohort.state = EMBODIMENT_STATES.ABSTRACT_NUMBERS;
    if (typeof opts.onLog === 'function') opts.onLog(`Dehydrated ${cohort.species.label} #${cohort.cohortId} -> numbers`, 'stone');
    return true;
}

export function tickHydrationDirector(sim, opts = {}) {
    const players = opts.players || sim.players || [];
    const bridge = opts.bodyBridge || null;
    const hydSq = sim.config.hydrateMeters ** 2;
    const dehydSq = sim.config.dehydrateMeters ** 2;
    let hydratedCount = 0, dehydratedCount = 0, deferredCount = 0;

    for (const cohort of sim.cohorts) {
        if (cohort.members.length === 0) continue;
        if (cohort.state !== EMBODIMENT_STATES.ABSTRACT_NUMBERS) {
            let sx = 0, sz = 0, c = 0;
            for (const m of cohort.members) {
                const b = bridge?.tryReadBodyState ? bridge.tryReadBodyState(m.animalId) : sim.bodies.get(m.animalId);
                if (b) { sx += b.x; sz += b.z; c++; }
            }
            if (c > 0) { cohort.x = sx / c; cohort.z = sz / c; }
        }

        let minDistSq = Infinity;
        for (const p of players) {
            const dSq = (cohort.x - p.x) ** 2 + (cohort.z - p.z) ** 2;
            if (dSq < minDistSq) minDistSq = dSq;
        }

        if (cohort.state === EMBODIMENT_STATES.ABSTRACT_NUMBERS) {
            if (minDistSq <= hydSq && tryHydrateCohort(sim, cohort, opts)) hydratedCount++;
        } else if (cohort.state === EMBODIMENT_STATES.MATERIALIZED_BODIES) {
            if (minDistSq >= dehydSq) {
                cohort.state = EMBODIMENT_STATES.PENDING_DEHYDRATE;
                if (tryDehydrateCohort(sim, cohort, opts)) dehydratedCount++;
                else deferredCount++;
            }
        } else if (cohort.state === EMBODIMENT_STATES.PENDING_DEHYDRATE) {
            if (minDistSq < hydSq) cohort.state = EMBODIMENT_STATES.MATERIALIZED_BODIES;
            else if (tryDehydrateCohort(sim, cohort, opts)) dehydratedCount++;
            else deferredCount++;
        }
    }
    return { hydratedCount, dehydratedCount, deferredCount };
}

// --- Macro Ecology & Village Helpers ---
export function recordCohortHistory(sim, cohort, hunted = false) {
    cohort.history.push({ day: Number(sim.worldDays.toFixed(2)), count: cohort.members.length, hunted });
    if (cohort.history.length > 60) cohort.history.shift();
}

export function findBestPastureTarget(sim, cohort, cx, cy, radiusCells = 6) {
    let bestScore = -Infinity, bestCx = cx, bestCy = cy;
    const sp = cohort.species;

    for (let dx = -radiusCells; dx <= radiusCells; dx++) {
        for (let dy = -radiusCells; dy <= radiusCells; dy++) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || nx >= sim.gridSize || ny < 0 || ny >= sim.gridSize) continue;
            const c = sim.grid[nx][ny];
            if (!c.walkable || c.isRidge) continue;
            // Enforce wall-extended settlement barrier: non-humanoids stay outside settlements!
            if (!sp.barrierAllowed && c.settlementId) continue;

            const distHome = Math.hypot(nx - cohort.homeCell.cx, ny - cohort.homeCell.cy);
            const forageScore = sp.diet === 'HERBIVORE' ? c.forage * 2.2 : 0.4;
            const algizPenalty = (c.runeType === 'ALGIZ' && cohort.domain !== 'VILLAGE') ? 4.5 : 0;
            const dangerPenalty = (cohort.domain === 'VILLAGE' && c.runeType === 'ALGIZ') ? 0 : (c.dangerHeat * 4.8);
            const homePenalty = distHome * sp.homeTetherWeight;
            const jitter = sim.rng() * 0.14;

            const utility = forageScore - dangerPenalty - algizPenalty - homePenalty + jitter;
            if (utility > bestScore) { bestScore = utility; bestCx = nx; bestCy = ny; }
        }
    }
    return cellToWorld(sim, bestCx, bestCy);
}

export function moveCohortStep(sim, cohort, dtSec, speedMul = 1.0) {
    const dx = cohort.targetX - cohort.x;
    const dz = cohort.targetZ - cohort.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.0) return true;

    const step = Math.min(dist, cohort.species.moveSpeed * speedMul * dtSec);
    const nx = cohort.x + (dx / dist) * step;
    const nz = cohort.z + (dz / dist) * step;
    const { cx, cy } = worldToCell(sim, nx, nz);
    const cell = sim.grid[cx]?.[cy];

    if (cell && cell.walkable && !cell.isRidge && (cohort.species.barrierAllowed || !cell.settlementId)) {
        cohort.x = nx; cohort.z = nz;
        return false;
    }
    const cur = worldToCell(sim, cohort.x, cohort.z);
    const detour = findBestPastureTarget(sim, cohort, cur.cx, cur.cy, 4);
    cohort.targetX = detour.x; cohort.targetZ = detour.z;
    return false;
}

export function cullVulnerablePreyFirst(sim, predator, preyCohort, onLog = null) {
    if (!preyCohort || preyCohort.members.length === 0) return null;
    let bestIdx = 0, bestScore = -1;
    for (let i = 0; i < preyCohort.members.length; i++) {
        const m = preyCohort.members[i];
        const stage = getMemberLifeStage(m, preyCohort.species);
        let score = stage === 'Young' ? 30 : stage === 'Old' ? 28 : 10;
        score += Math.round((1 - m.health) * 15);
        if (score > bestScore) { bestScore = score; bestIdx = i; }
    }
    const victim = preyCohort.members[bestIdx];
    const victimStage = getMemberLifeStage(victim, preyCohort.species);
    sim.bodies.delete(victim.animalId);
    preyCohort.members.splice(bestIdx, 1);

    preyCohort.fear = Math.min(1, preyCohort.fear + 0.55);
    const { cx, cy } = worldToCell(sim, preyCohort.x, preyCohort.z);
    sim.grid[cx][cy].dangerHeat = Math.min(1, sim.grid[cx][cy].dangerHeat + 0.35);

    predator.hunger = Math.max(0, predator.hunger - 0.68);
    predator.intent = ECOLOGY_INTENTS.RESTING;
    recordCohortHistory(sim, preyCohort, false);
    if (typeof onLog === 'function') onLog(`${predator.species.label} #${predator.cohortId} culled ${victimStage} in #${preyCohort.cohortId}`, 'sky');
    return { victim, victimStage };
}

export function recordPlayerKill(sim, cohort, killedMemberId, killX, killZ, onLog = null) {
    let idx = cohort.members.findIndex((m) => m.animalId === killedMemberId);
    if (idx === -1 && cohort.members.length > 0) idx = 0;
    let removed = null;
    if (idx !== -1) {
        removed = cohort.members[idx];
        sim.bodies.delete(removed.animalId);
        cohort.members.splice(idx, 1);
    }

    cohort.fear = 1.0;
    cohort.intent = cohort.domain === 'VILLAGE' ? ECOLOGY_INTENTS.SHELTERING : ECOLOGY_INTENTS.FLEEING;
    const { cx, cy } = worldToCell(sim, killX, killZ);
    sim.grid[cx][cy].dangerHeat = Math.min(1, sim.grid[cx][cy].dangerHeat + 0.45);
    if (sim.grid[cx][cy].settlementId) sim.grid[cx][cy].unrest = Math.min(1, sim.grid[cx][cy].unrest + 0.30);

    if (cohort.domain !== 'VILLAGE') {
        const safe = findBestPastureTarget(sim, cohort, cx, cy, 7);
        cohort.targetX = safe.x; cohort.targetZ = safe.z;
        cohort.homeCell = worldToCell(sim, safe.x, safe.z);
    }
    recordCohortHistory(sim, cohort, true);
    if (typeof onLog === 'function') onLog(`Player kill on ${cohort.species.label} #${cohort.cohortId} (${cohort.members.length} left)`, 'rose');
    return removed;
}

function tickVillageCohort(sim, cohort, cx, cy, cell, dtSec, onLog) {
    const sp = cohort.species;
    const zone = cohort.settlementId ? sim.settlements.get(cohort.settlementId) : null;
    const homePos = cellToWorld(sim, cohort.homeCell.cx, cohort.homeCell.cy);

    if (sp.diet === 'CIVIC') {
        const externalDanger = cell.runeType === 'ALGIZ' ? 0 : cell.dangerHeat;
        if (cohort.fear > 0.45 || externalDanger > 0.45) {
            cohort.intent = ECOLOGY_INTENTS.SHELTERING;
            cohort.targetX = homePos.x; cohort.targetZ = homePos.z;
            moveCohortStep(sim, cohort, dtSec, 1.35);
            return;
        }
        cohort.intent = ECOLOGY_INTENTS.WORKING_QUOTA;
        if (zone) {
            const berkanoBoost = cell.runeType === 'BERKANO' ? 1.45 : 1.0;
            const prod = cohort.members.length * 0.04 * berkanoBoost * dtSec;
            zone.stock.rations = Number((zone.stock.rations + prod).toFixed(3));
            zone.stock.ironbarkDust = Number((zone.stock.ironbarkDust + prod * 0.35).toFixed(3));
        }
        cohort.hunger = Math.max(0, cohort.hunger - 0.03 * dtSec);
        if (Math.hypot(cohort.x - cohort.targetX, cohort.z - cohort.targetZ) < 2) {
            const ox = Math.max(-2, Math.min(2, Math.round((sim.rng() - 0.5) * 4)));
            const oy = Math.max(-2, Math.min(2, Math.round((sim.rng() - 0.5) * 4)));
            const t = cellToWorld(sim, Math.max(0, Math.min(sim.gridSize - 1, cohort.homeCell.cx + ox)), Math.max(0, Math.min(sim.gridSize - 1, cohort.homeCell.cy + oy)));
            cohort.targetX = t.x; cohort.targetZ = t.z;
        }
        moveCohortStep(sim, cohort, dtSec, 0.85);
        return;
    }

    if (sp.diet === 'GARRISON') {
        let threat = null, bestSq = 180 * 180;
        for (const other of sim.cohorts) {
            if ((other.species.diet !== 'RAIDER' && other.species.diet !== 'PREDATOR') || other.members.length === 0) continue;
            const dSq = (other.x - cohort.x) ** 2 + (other.z - cohort.z) ** 2;
            if (dSq < bestSq) { bestSq = dSq; threat = other; }
        }
        if (threat) {
            cohort.intent = ECOLOGY_INTENTS.HUNTING;
            cohort.targetX = threat.x; cohort.targetZ = threat.z;
            moveCohortStep(sim, cohort, dtSec, 1.3);
            if ((threat.x - cohort.x) ** 2 + (threat.z - cohort.z) ** 2 <= 144) {
                if (!isPointObservedByAnyPlayer(sim, threat.x, threat.z)) {
                    cullVulnerablePreyFirst(sim, cohort, threat, onLog);
                    threat.fear = 1.0;
                    threat.intent = ECOLOGY_INTENTS.FLEEING;
                    if (zone) zone.raidsRepelled++;
                }
            }
            return;
        }
        cohort.intent = ECOLOGY_INTENTS.PATROLLING;
        cell.dangerHeat = Math.max(0, cell.dangerHeat - 0.03 * dtSec);
        cell.unrest = Math.max(0, cell.unrest - 0.04 * dtSec);
        if (Math.hypot(cohort.x - cohort.targetX, cohort.z - cohort.targetZ) < 2) {
            const ang = sim.worldDays * 4 + cohort.cohortId;
            const r = (zone?.radiusCells || 2) * sim.cellMeters * 0.75;
            cohort.targetX = homePos.x + Math.cos(ang) * r;
            cohort.targetZ = homePos.z + Math.sin(ang) * r;
        }
        moveCohortStep(sim, cohort, dtSec, 1.0);
        return;
    }

    if (sp.diet === 'CARAVAN') {
        cohort.intent = cohort.fear > 0.5 ? ECOLOGY_INTENTS.FLEEING : ECOLOGY_INTENTS.CARAVAN_TRADE;
        const destZone = cohort.tradeTargetSettlementId ? sim.settlements.get(cohort.tradeTargetSettlementId) : null;
        if (destZone && Math.hypot(cohort.x - cohort.targetX, cohort.z - cohort.targetZ) < 8) {
            const destPt = cellToWorld(sim, destZone.cx, destZone.cy);
            const atDest = Math.hypot(cohort.x - destPt.x, cohort.z - destPt.z) < 24;
            const nextPt = atDest ? homePos : destPt;
            cohort.targetX = nextPt.x; cohort.targetZ = nextPt.z;
            if (zone) zone.stock.ironbarkDust = Number((zone.stock.ironbarkDust + 2.5).toFixed(2));
        }
        moveCohortStep(sim, cohort, dtSec, cohort.fear > 0.5 ? 1.45 : 1.0);
    }
}

function tickForestCohort(sim, cohort, cx, cy, cell, dtSec, onLog) {
    const sp = cohort.species;
    if (sp.diet === 'HERBIVORE') {
        const needsMove = cohort.fear > 0.4 || cell.forage < 0.18;
        if (cohort.intent !== ECOLOGY_INTENTS.MIGRATING && cohort.intent !== ECOLOGY_INTENTS.FLEEING && !needsMove) {
            cohort.intent = ECOLOGY_INTENTS.GRAZING;
            const demand = cohort.members.length * sp.grazeRate * sim.config.grazeMultiplier * dtSec;
            const eaten = Math.min(cell.forage, demand);
            cell.forage -= eaten;
            if (demand > 0) cohort.hunger = Math.max(0, cohort.hunger - (eaten / demand) * 0.045 * dtSec);
            return;
        }
        if ((cohort.x - cohort.targetX) ** 2 + (cohort.z - cohort.targetZ) ** 2 < 9 || cohort.intent === ECOLOGY_INTENTS.GRAZING) {
            const best = findBestPastureTarget(sim, cohort, cx, cy, 6);
            cohort.targetX = best.x; cohort.targetZ = best.z;
            cohort.intent = cohort.fear > 0.4 ? ECOLOGY_INTENTS.FLEEING : ECOLOGY_INTENTS.MIGRATING;
            if (cohort.fear > 0.7) cohort.homeCell = worldToCell(sim, best.x, best.z);
        }
        moveCohortStep(sim, cohort, dtSec, cohort.intent === ECOLOGY_INTENTS.FLEEING ? 1.55 : 1.0);
        return;
    }

    if (cohort.fear > 0.65) {
        cohort.intent = ECOLOGY_INTENTS.FLEEING;
        const safe = findBestPastureTarget(sim, cohort, cx, cy, 6);
        cohort.targetX = safe.x; cohort.targetZ = safe.z;
        moveCohortStep(sim, cohort, dtSec, 1.45);
        return;
    }
    if (cohort.hunger > 0.42 || sp.diet === 'RAIDER') {
        let prey = null, bestSq = 190 * 190;
        for (const other of sim.cohorts) {
            const validPrey = sp.diet === 'PREDATOR'
                ? (other.species.diet === 'HERBIVORE')
                : (other.species.diet === 'CARAVAN' || other.species.diet === 'CIVIC');
            if (!validPrey || other.members.length === 0) continue;
            const dSq = (other.x - cohort.x) ** 2 + (other.z - cohort.z) ** 2;
            if (dSq < bestSq) { bestSq = dSq; prey = other; }
        }
        if (prey) {
            cohort.intent = sp.diet === 'RAIDER' ? ECOLOGY_INTENTS.RAIDING : ECOLOGY_INTENTS.HUNTING;
            cohort.targetX = prey.x; cohort.targetZ = prey.z;
            moveCohortStep(sim, cohort, dtSec, 1.35);
            if ((prey.x - cohort.x) ** 2 + (prey.z - cohort.z) ** 2 <= 100 && !isPointObservedByAnyPlayer(sim, prey.x, prey.z)) {
                cullVulnerablePreyFirst(sim, cohort, prey, onLog);
            }
            return;
        }
    }
    cohort.intent = ECOLOGY_INTENTS.MIGRATING;
    if ((cohort.x - cohort.targetX) ** 2 + (cohort.z - cohort.targetZ) ** 2 < 16) {
        const best = findBestPastureTarget(sim, cohort, cx, cy, 5);
        cohort.targetX = best.x; cohort.targetZ = best.z;
    }
    moveCohortStep(sim, cohort, dtSec, 1.0);
}

export function tickMacroEcology(sim, dtSec = 1.0, opts = {}) {
    const onLog = opts.onLog || null;
    const dtDays = dtSec * sim.config.inGameDaysPerSec;
    sim.worldDays += dtDays;

    // 1. Regrow biomass, apply Elder Futhark rune coupling (BERKANO / ALGIZ / THURISAZ_LEAK), decay danger
    for (let x = 0; x < sim.gridSize; x++) {
        for (let y = 0; y < sim.gridSize; y++) {
            const c = sim.grid[x][y];
            if (!c.walkable || c.isRidge) continue;
            if (c.runeType === 'THURISAZ_LEAK') {
                c.forage = Math.max(0, c.forage - sim.config.regrowthRate * 2.5 * dtSec);
                c.unrest = Math.min(1, c.unrest + 0.02 * dtSec);
            } else {
                const runeMul = c.runeType === 'BERKANO' ? 2.5 : 1.0;
                c.forage = Math.min(1, c.forage + sim.config.regrowthRate * runeMul * dtSec);
            }
            if (c.runeType === 'ALGIZ') c.dangerHeat = Math.max(c.dangerHeat, 0.68);
            else c.dangerHeat = Math.max(0, c.dangerHeat - sim.config.dangerDecay * dtSec);
        }
    }

    const newSplitCohorts = [];
    for (let i = sim.cohorts.length - 1; i >= 0; i--) {
        const cohort = sim.cohorts[i];
        if (cohort.members.length === 0) {
            // Extinct cohort: zero magical timer respawns
            sim.cohorts.splice(i, 1);
            continue;
        }
        const sp = cohort.species;
        const observed = cohort.state !== EMBODIMENT_STATES.ABSTRACT_NUMBERS && isPointObservedByAnyPlayer(sim, cohort.x, cohort.z);

        // Lifecycle aging & old-age mortality (deferred if watched!)
        let fertileF = 0, fertileM = 0;
        for (let mIdx = cohort.members.length - 1; mIdx >= 0; mIdx--) {
            const m = cohort.members[mIdx];
            m.ageDays += dtDays;
            if (m.ageDays >= sp.maxLifespanDays && !observed) {
                sim.bodies.delete(m.animalId);
                cohort.members.splice(mIdx, 1);
                recordCohortHistory(sim, cohort, false);
                continue;
            }
            if (getMemberLifeStage(m, sp) === 'Adult') {
                if (m.sex === 'Female') fertileF++;
                else fertileM++;
            }
        }
        if (cohort.members.length === 0) continue;

        const { cx, cy } = worldToCell(sim, cohort.x, cohort.z);
        const cell = sim.grid[cx][cy];
        const reproMul = cell.runeType === 'BERKANO' ? 0.5 : 1.0;

        cohort.reproCooldownDays = Math.max(0, cohort.reproCooldownDays - dtDays);
        if (!observed && cohort.reproCooldownDays <= 0 && fertileF > 0 && fertileM > 0 && cohort.hunger < 0.48 && cohort.fear < 0.35 && cohort.members.length < sp.maxSize) {
            const newborn = { animalId: sim.nextMemberId++, ageDays: 0.05, health: 1.0, sex: sim.rng() < 0.5 ? 'Female' : 'Male', role: sp.id };
            cohort.members.push(newborn);
            if (cohort.state !== EMBODIMENT_STATES.ABSTRACT_NUMBERS) {
                sim.bodies.set(newborn.animalId, { x: cohort.x + 2, z: cohort.z + 2, vx: 0, vz: 0, health: 1.0, cohortId: cohort.cohortId });
            }
            cohort.reproCooldownDays = sp.reproCooldownDays * reproMul;
            recordCohortHistory(sim, cohort, false);
        }

        // Natural forest herd splitting when at max capacity
        if (!observed && cohort.domain === 'FOREST' && cohort.members.length >= sp.maxSize && sim.cohorts.length + newSplitCohorts.length < 140) {
            const migrants = cohort.members.splice(0, Math.floor(cohort.members.length / 2));
            for (const mig of migrants) sim.bodies.delete(mig.animalId);
            const t = findBestPastureTarget(sim, cohort, cx, cy, 8);
            newSplitCohorts.push({
                cohortId: sim.nextCohortId++, species: sp, domain: sp.domain, actorCategory: sp.actorCategory,
                settlementId: null, tradeTargetSettlementId: null, homeCell: worldToCell(sim, t.x, t.z),
                x: cohort.x, z: cohort.z, targetX: t.x, targetZ: t.z,
                hunger: cohort.hunger, fear: 0.1, reproCooldownDays: sp.reproCooldownDays,
                intent: ECOLOGY_INTENTS.MIGRATING, state: EMBODIMENT_STATES.ABSTRACT_NUMBERS,
                members: migrants, history: [{ day: sim.worldDays, count: migrants.length, hunted: false }]
            });
            recordCohortHistory(sim, cohort, false);
        }

        cohort.fear = Math.max(0, cohort.fear - sp.fearDecayPerSec * dtSec);
        cohort.hunger = Math.min(1, cohort.hunger + 0.007 * dtSec);
        if (cell.dangerHeat > 0.35 && !(cohort.domain === 'VILLAGE' && cell.runeType === 'ALGIZ')) {
            cohort.fear = Math.max(cohort.fear, cell.dangerHeat);
        }

        if (cohort.domain === 'VILLAGE') tickVillageCohort(sim, cohort, cx, cy, cell, dtSec, onLog);
        else tickForestCohort(sim, cohort, cx, cy, cell, dtSec, onLog);

        // Smooth micro-steering for materialized 3D bodies
        if (cohort.state !== EMBODIMENT_STATES.ABSTRACT_NUMBERS) {
            const spacing = cohort.domain === 'VILLAGE' ? 2.4 : 3.2;
            for (let mIdx = 0; mIdx < cohort.members.length; mIdx++) {
                const m = cohort.members[mIdx], b = sim.bodies.get(m.animalId);
                if (!b) continue;
                const { ox, oz } = computeFormationOffset(mIdx, spacing);
                const bdx = (cohort.x + ox) - b.x, bdz = (cohort.z + oz) - b.z;
                const bDist = Math.hypot(bdx, bdz);
                if (bDist > 0.25) {
                    const step = Math.min(bDist, sp.moveSpeed * 1.25 * dtSec);
                    b.x += (bdx / bDist) * step; b.z += (bdz / bDist) * step;
                }
            }
        }
    }
    for (const s of newSplitCohorts) sim.cohorts.push(s);
}

// --- 14-Day Spatial Chunk Shuffle (Locks Settlement Chunks, Rotates Unpinned Forest Chunks) ---
export function applyDay14ChunkShuffle(sim, opts = {}) {
    const chunkCells = opts.chunkCells || ECOLOGY_DEFAULTS.CHUNK_CELLS;
    const chunksPerSide = Math.floor(sim.gridSize / chunkCells);
    const lockedChunks = new Set();
    for (const zone of sim.settlements.values()) lockedChunks.add(zone.lockedChunk);
    if (Array.isArray(opts.lockedChunks)) for (const id of opts.lockedChunks) lockedChunks.add(id);

    const movable = [];
    for (let cy = 0; cy < chunksPerSide; cy++) {
        for (let cx = 0; cx < chunksPerSide; cx++) {
            const id = `${cx},${cy}`;
            if (!lockedChunks.has(id)) movable.push({ cx, cy, id });
        }
    }
    if (movable.length < 2) return { shuffled: false, lockedChunks: Array.from(lockedChunks), movedChunks: 0 };

    const seed = Number.isFinite(opts.seed) ? opts.seed : Math.floor(sim.worldDays * 10);
    const shiftBy = 1 + (Math.abs(seed) % (movable.length - 1));
    const oldGrid = sim.grid.map((col) => col.map((cell) => ({ ...cell })));
    const chunkMap = new Map();

    for (let i = 0; i < movable.length; i++) {
        const src = movable[i];
        const dst = movable[(i + shiftBy) % movable.length];
        chunkMap.set(src.id, dst);
        for (let dx = 0; dx < chunkCells; dx++) {
            for (let dy = 0; dy < chunkCells; dy++) {
                sim.grid[dst.cx * chunkCells + dx][dst.cy * chunkCells + dy] = { ...oldGrid[src.cx * chunkCells + dx][src.cy * chunkCells + dy] };
            }
        }
    }

    // Relocate unpinned cohorts along with their host chunk payload
    let relocatedCohorts = 0;
    for (const cohort of sim.cohorts) {
        const { cx, cy } = worldToCell(sim, cohort.x, cohort.z);
        const srcId = `${Math.floor(cx / chunkCells)},${Math.floor(cy / chunkCells)}`;
        const dst = chunkMap.get(srcId);
        if (!dst) continue;
        const deltaX = (dst.cx - Math.floor(cx / chunkCells)) * chunkCells * sim.cellMeters;
        const deltaZ = (dst.cy - Math.floor(cy / chunkCells)) * chunkCells * sim.cellMeters;
        cohort.x += deltaX; cohort.z += deltaZ;
        cohort.targetX += deltaX; cohort.targetZ += deltaZ;
        cohort.homeCell = worldToCell(sim, cohort.x, cohort.z);
        for (const m of cohort.members) {
            const b = sim.bodies.get(m.animalId);
            if (b) { b.x += deltaX; b.z += deltaZ; }
        }
        relocatedCohorts++;
    }
    return { shuffled: true, lockedChunks: Array.from(lockedChunks), movedChunks: movable.length, relocatedCohorts };
}

export function getEcologyTelemetry(sim) {
    let totalMembers = 0, forestMembers = 0, villageMembers = 0, materializedBodies = 0, deferredBodies = 0;
    for (const c of sim.cohorts) {
        const n = c.members.length;
        totalMembers += n;
        if (c.domain === 'VILLAGE') villageMembers += n;
        else forestMembers += n;
        if (c.state === EMBODIMENT_STATES.MATERIALIZED_BODIES) materializedBodies += n;
        else if (c.state === EMBODIMENT_STATES.PENDING_DEHYDRATE) { materializedBodies += n; deferredBodies += n; }
    }
    const abstractMembers = totalMembers - materializedBodies;
    const savedPct = totalMembers > 0 ? Math.round((abstractMembers / totalMembers) * 100) : 100;
    return {
        worldDays: Number(sim.worldDays.toFixed(2)),
        cohortCount: sim.cohorts.length,
        totalMembers, forestMembers, villageMembers,
        abstractMembers, materializedBodies, deferredBodies,
        replicationSavedPct: savedPct
    };
}

export const LivingEcologyDirector = Object.freeze({
    ECOLOGY_DEFAULTS,
    ECOLOGY_INTENTS,
    EMBODIMENT_STATES,
    ECOLOGY_COHORT_SPECIES,
    createDeterministicRng,
    getMemberLifeStage,
    worldToCell,
    cellToWorld,
    createEcologyWorld,
    registerSettlementZone,
    createCohort,
    isSegmentOccludedByTerrain,
    isPointObservedByAnyPlayer,
    computeFormationOffset,
    tryHydrateCohort,
    tryDehydrateCohort,
    tickHydrationDirector,
    recordCohortHistory,
    findBestPastureTarget,
    moveCohortStep,
    cullVulnerablePreyFirst,
    recordPlayerKill,
    tickMacroEcology,
    applyDay14ChunkShuffle,
    getEcologyTelemetry
});

export default LivingEcologyDirector;

