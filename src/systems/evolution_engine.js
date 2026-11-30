// ============================================================================
// Dark Forest Engine - Kenshi-Style Experiential Evolution & 185 Legendary Atrophy Engine
// File: src/systems/evolution_engine.js
// ============================================================================

import { MAX_POINT_CEILING, TRUE_MASTER_MAX_POINTS } from './mastery_engine.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const LEGENDARY_ATROPHY_FLOOR = 185;

export const ATROPHY_RATES_BY_PRACTICALITY = {
    COMBAT_SKILL: {
        category: 'COMBAT_SKILL',
        usageRequirement: 'HEAVY_USE_REQUIRED',
        decayPerIdleDay: 1.50
    },
    COMBAT_ATTRIBUTE: {
        category: 'COMBAT_ATTRIBUTE',
        usageRequirement: 'HEAVY_USE_REQUIRED',
        decayPerIdleDay: 1.25
    },
    TACTICAL_SENSORY_ATTRIBUTE: {
        category: 'TACTICAL_SENSORY_ATTRIBUTE',
        usageRequirement: 'MODERATE_TO_HEAVY_USE_REQUIRED',
        decayPerIdleDay: 0.75
    },
    ARCANE_SCHOLAR_JOB: {
        category: 'ARCANE_SCHOLAR_JOB',
        usageRequirement: 'MODERATE_USE_REQUIRED',
        decayPerIdleDay: 0.45
    },
    PRACTICAL_DAILY_JOB: {
        category: 'PRACTICAL_DAILY_JOB',
        usageRequirement: 'MODERATE_PRACTICAL_USE',
        decayPerIdleDay: 0.20
    }
};

export class EvolutionEngine {
    constructor() {
        this.legendaryFloor = LEGENDARY_ATROPHY_FLOOR;
        this.maxCeiling = MAX_POINT_CEILING;
        this.trueMasterCap = TRUE_MASTER_MAX_POINTS;
    }

    getAtrophyProfile(record = {}) {
        const id = String(record.id || '').toLowerCase();
        const kind = String(record.recordType || record.category || '').toUpperCase();

        if (kind.includes('MELEE') || kind.includes('RANGED') || kind.includes('DEFENSE') || kind.includes('TACTICAL_') || kind === 'COMBAT_SKILL') {
            return ATROPHY_RATES_BY_PRACTICALITY.COMBAT_SKILL;
        }
        if (['melee_att', 'melee_def', 'ranged', 'toughness', 'dodge', 'poise'].includes(id)) {
            return ATROPHY_RATES_BY_PRACTICALITY.COMBAT_ATTRIBUTE;
        }
        if (['focus', 'stealth', 'survival', 'lore'].includes(id)) {
            return ATROPHY_RATES_BY_PRACTICALITY.TACTICAL_SENSORY_ATTRIBUTE;
        }
        if (['chef', 'farmer', 'gatherer', 'hunter', 'trapper', 'blacksmith', 'builder', 'quartermaster'].includes(id)) {
            return ATROPHY_RATES_BY_PRACTICALITY.PRACTICAL_DAILY_JOB;
        }
        return ATROPHY_RATES_BY_PRACTICALITY.ARCANE_SCHOLAR_JOB;
    }

    applyKenshiActionGrowth(record, {
        baseActionXP = 2.0,
        pressureMultiplier = 1.0,
        opponentPowerRatio = 1.0,
        currentDay = null
    } = {}) {
        if (!record) return { ok: false, reason: 'Missing skill/attribute record.' };
        const day = currentDay ?? (rootScope.EngineParams?.worldDay || 1);
        const beforePoints = Number(record.points || 0);

        const effectiveGain = Number((baseActionXP * Math.max(0.5, pressureMultiplier) * Math.max(0.5, opponentPowerRatio)).toFixed(2));
        const afterPoints = Math.min(MAX_POINT_CEILING, Number((beforePoints + effectiveGain).toFixed(2)));

        record.points = afterPoints;
        record.lastUsedDay = day;
        record.totalExperientialActions = (record.totalExperientialActions || 0) + 1;

        return {
            ok: true,
            id: record.id,
            previousPoints: beforePoints,
            newPoints: afterPoints,
            pointsGained: Number((afterPoints - beforePoints).toFixed(2)),
            lastUsedDay: day,
            inLegendaryAtrophyZone: afterPoints > LEGENDARY_ATROPHY_FLOOR
        };
    }

    applyAtrophyForIdleDays(record, idleDays = 1) {
        if (!record) return { ok: false, reason: 'Missing record.' };
        const currentPoints = Number(record.points || 0);
        const profile = this.getAtrophyProfile(record);

        if (currentPoints <= LEGENDARY_ATROPHY_FLOOR || Number(idleDays) <= 0) {
            return {
                ok: true,
                id: record.id,
                atrophied: false,
                previousPoints: currentPoints,
                newPoints: currentPoints,
                pointsLost: 0,
                floorEnforced: LEGENDARY_ATROPHY_FLOOR,
                decayPerIdleDay: profile.decayPerIdleDay
            };
        }

        const rawLoss = Number(idleDays) * profile.decayPerIdleDay;
        const newPoints = Math.max(LEGENDARY_ATROPHY_FLOOR, Number((currentPoints - rawLoss).toFixed(2)));
        const pointsLost = Number((currentPoints - newPoints).toFixed(2));

        record.points = newPoints;

        return {
            ok: true,
            id: record.id,
            category: profile.category,
            atrophied: pointsLost > 0,
            previousPoints: currentPoints,
            newPoints,
            pointsLost,
            floorEnforced: LEGENDARY_ATROPHY_FLOOR,
            decayPerIdleDay: profile.decayPerIdleDay
        };
    }

    evaluatePerfectCultivationBreakthrough(records = [], requiredPeakThreshold = 195) {
        if (!Array.isArray(records) || records.length === 0) {
            return { ready: false, reason: 'No discipline records supplied.' };
        }

        const laggingDisciplines = [];
        for (const rec of records) {
            if ((rec.points || 0) < requiredPeakThreshold) {
                laggingDisciplines.push({
                    id: rec.id,
                    currentPoints: rec.points || 0,
                    deficit: Number((requiredPeakThreshold - (rec.points || 0)).toFixed(2))
                });
            }
        }

        return {
            ready: laggingDisciplines.length === 0,
            requiredPeakThreshold,
            legendaryAtrophyFloor: LEGENDARY_ATROPHY_FLOOR,
            laggingDisciplines
        };
    }
}

rootScope.EvolutionEngine = rootScope.EvolutionEngine || new EvolutionEngine();
export default rootScope.EvolutionEngine;
