// ============================================================================
// Dark Forest Engine - House Terminus Subterranean Prison Quarry & Penal Loop
// File: src/systems/prison_quarry.js
// Implements Addendum BZ-17:
// 1. 20x20 Subterranean Anchor-Chain Foundry & Prison Quarry beneath World's End Gate.
// 2. Physical Quarry Labor (QUARRY_ROCK_PILE) reducing sentence hours & growing stats.
// 3. Prisoner Cot (PRISON_BED): [Serve Sentence] (clear warrant) vs [Just Sleep] (recover fatigue).
// 4. Lockpicking Escape (LOCKED_QUARRY_GATE) via STEALTH + LORE check.
// ============================================================================

import { VisionEngine } from './vision_engine.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const QUARRY_ROCK_COORDS = [
    { gx: 11, gy: 7 }, { gx: 14, gy: 7 },
    { gx: 12, gy: 10 }, { gx: 15, gy: 10 },
    { gx: 11, gy: 13 }, { gx: 14, gy: 13 }
];

export const PRISON_COT_COORDS = [
    { gx: 3, gy: 15 },
    { gx: 5, gy: 15 }
];

export const QUARRY_ESCAPE_GATE = { gx: 10, gy: 1 };

function getBountyEngine(jurisdiction) {
    const recKey = jurisdiction ? `${jurisdiction}::player` : null;
    const candidates = [rootScope.BountyEngine, rootScope.SovereignCrimeAndBountyEngine, rootScope._mobileBountyFallback];
    return (recKey && candidates.find(eng => eng?.offenderRecords?.get?.(recKey)))
        || rootScope.SovereignCrimeAndBountyEngine
        || rootScope.BountyEngine
        || rootScope._mobileBountyFallback
        || null;
}

export function buildPrisonQuarryTacticalMap({
    previousLocation = null,
    jurisdiction = 'House Oakheart',
    heat = 420,
    squadBlips = [],
    worldHour = 12
} = {}) {
    const gridWidth = 20;
    const gridHeight = 20;
    const grid = [];

    for (let gy = 0; gy < gridHeight; gy++) {
        const row = [];
        for (let gx = 0; gx < gridWidth; gx++) {
            const isBorder = gx === 0 || gy === 0 || gx === gridWidth - 1 || gy === gridHeight - 1;
            const isCellWall = (gx === 7 && gy >= 11 && gy <= 18 && gy !== 14) || (gy === 11 && gx >= 1 && gx <= 7 && gx !== 4);
            const isWall = isBorder || isCellWall;
            row.push({
                gx,
                gy,
                tileType: isWall ? 'CURTAIN_WALL' : 'OPEN_GROUND',
                groundColor: isWall ? '#1e293b' : '#09090b',
                assetTile: isWall ? 'W' : 'o',
                assetId: isWall ? 8 : 40,
                solid: isWall,
                destructible: false,
                interactive: false,
                harvestable: false,
                sightBlock: isWall ? 1 : 0,
                coverBonus: isWall ? 75 : 5,
                isVillageBlueprint: true,
                isRoadTile: gx === 10 && gy >= 2 && gy <= 16,
                label: isWall ? 'Subterranean Basalt Wall' : 'Quarry Cavern Floor',
                color: isWall ? '#334155' : '#18181b',
                accent: isWall ? '#64748b' : '#52525b'
            });
        }
        grid.push(row);
    }

    const gateCell = grid[QUARRY_ESCAPE_GATE.gy][QUARRY_ESCAPE_GATE.gx];
    gateCell.tileType = 'BLUEPRINT_DOOR';
    gateCell.assetTile = '+';
    gateCell.solid = false;
    gateCell.sightBlock = 0;
    gateCell.interactive = true;
    gateCell.isQuarryEscapeGate = true;
    gateCell.groundColor = '#1e1b4b';
    gateCell.label = 'Chain-Locked Quarry Gate (Lockpick Escape)';

    PRISON_COT_COORDS.forEach((pt, idx) => {
        const c = grid[pt.gy][pt.gx];
        c.tileType = 'PRISON_BED';
        c.assetTile = 'x';
        c.assetId = 35;
        c.solid = false;
        c.interactive = true;
        c.isPrisonBed = true;
        c.groundColor = '#27170b';
        c.color = '#78350f';
        c.accent = '#d97706';
        c.label = `Prisoner Straw Cot #${idx + 1} (Serve Sentence / Just Sleep)`;
    });

    QUARRY_ROCK_COORDS.forEach((pt, idx) => {
        const c = grid[pt.gy][pt.gx];
        c.tileType = 'QUARRY_ROCK_PILE';
        c.assetTile = 'o';
        c.assetId = 36;
        c.solid = true;
        c.destructible = true;
        c.interactive = true;
        c.harvestable = true;
        c.isQuarryRockPile = true;
        c.harvestTool = 'pickaxe';
        c.harvestType = 'HARVEST_SWING';
        c.harvestSkillId = 'blacksmith';
        c.harvestYieldResource = 'Basalt Anchor-Slab';
        c.harvestHitsMax = 4;
        c.harvestHitsRemaining = 4;
        c.groundColor = '#18181b';
        c.color = '#52525b';
        c.accent = '#a1a1aa';
        c.label = `Quarry Rock Pile #${idx + 1} (Hard Labor -> -Sentence)`;
    });

    const sentenceHours = Math.max(8, Math.min(72, Math.round(Number(heat || 400) / 25)));
    const placedBlips = (squadBlips && squadBlips.length > 0 ? squadBlips : [{
        blipId: 'blip_prisoner_lead',
        agentId: 'player',
        name: 'Prisoner',
        role: 'WARDEN',
        gx: 4,
        gy: 14,
        facing: 'UP',
        sightRadius: 5,
        fatigue: 0,
        hp: 100,
        maxHp: 100
    }]).map((b, i) => ({
        ...b,
        gx: Math.min(6, 4 + (i % 2)),
        gy: Math.min(16, 13 + Math.floor(i / 2)),
        facing: 'RIGHT',
        laborTools: { axe: true, pickaxe: true, sickle: true },
        laborState: null
    }));

    const villageActors = [
        {
            id: 'terminus_quarry_warden_1',
            name: 'Terminus Chain-Warden I',
            role: 'GUARD',
            isGuard: true,
            isQuarryWarden: true,
            modelId: 'house_guard',
            gx: 10,
            gy: 5,
            homeGX: 10,
            homeGY: 5,
            facing: 'DOWN',
            fovDegrees: 95,
            sightRadius: 6,
            alive: true,
            alertState: 'UNAWARE',
            routineWaypoints: [{ gx: 10, gy: 5 }, { gx: 16, gy: 5 }, { gx: 16, gy: 15 }, { gx: 9, gy: 15 }]
        },
        {
            id: 'terminus_quarry_warden_2',
            name: 'Terminus Chain-Warden II',
            role: 'GUARD',
            isGuard: true,
            isQuarryWarden: true,
            modelId: 'house_guard',
            gx: 15,
            gy: 15,
            homeGX: 15,
            homeGY: 15,
            facing: 'LEFT',
            fovDegrees: 95,
            sightRadius: 6,
            alive: true,
            alertState: 'UNAWARE',
            routineWaypoints: [{ gx: 15, gy: 15 }, { gx: 9, gy: 15 }, { gx: 9, gy: 5 }, { gx: 15, gy: 5 }]
        }
    ];

    const ltm = {
        active: true,
        isPrisonQuarry: true,
        sectorId: 'TERMINUS_QUARRY_SUB_01',
        sectorName: "House Terminus — Subterranean Prison Quarry",
        settlementName: "World's End Gate (Subterranean Quarry)",
        enemyFaction: 'House Terminus',
        worldX: 2800,
        worldY: 2000,
        gridWidth,
        gridHeight,
        biome: { id: 'SUBTERRANEAN_QUARRY', color: '#09090b' },
        grid,
        squadBlips: placedBlips,
        selectedBlipId: placedBlips[0].blipId,
        villageActors,
        enemyUnits: [],
        worldHour,
        routinePhase: 'DAY',
        prisonState: {
            active: true,
            facilityName: "House Terminus — Subterranean Anchor-Chain Quarry",
            jurisdiction,
            heatAtCapture: heat,
            sentenceHoursTotal: sentenceHours,
            sentenceHoursRemaining: sentenceHours,
            slabsMined: 0,
            lockpickDifficulty: 45,
            previousLocation: previousLocation || { worldX: 2200, worldY: 2100, settlementName: jurisdiction },
            releaseState: null
        },
        tacticalLogs: [
            `⛓️⛏️ [REMANDED TO TERMINUS PRISON QUARRY] Sentenced to ${sentenceHours}h basalt labor for ${jurisdiction} warrant (${heat} Heat). Mine Rock Piles, Sleep on Cot, or Pick the North Gate Lock!`
        ]
    };

    VisionEngine.evaluateSectorVision(ltm);
    const bounty = getBountyEngine(jurisdiction);
    const rec = bounty?.offenderRecords?.get?.(`${jurisdiction}::player`);
    if (rec) rec.inTerminusPrison = true;

    return ltm;
}

export function applyQuarryLaborProgress(ltm, hoursShaved = 0.5, depletedPile = false) {
    if (!ltm?.isPrisonQuarry || !ltm.prisonState?.active) return null;
    const ps = ltm.prisonState;
    const totalReduction = Number((hoursShaved + (depletedPile ? 1.5 : 0)).toFixed(2));
    ps.sentenceHoursRemaining = Math.max(0, Number((ps.sentenceHoursRemaining - totalReduction).toFixed(2)));
    if (depletedPile) {
        ps.slabsMined = (ps.slabsMined || 0) + 1;
        let remainingPiles = 0;
        QUARRY_ROCK_COORDS.forEach(pt => {
            if (ltm.grid?.[pt.gy]?.[pt.gx]?.harvestable) remainingPiles++;
        });
        if (remainingPiles < 2) {
            QUARRY_ROCK_COORDS.forEach((pt, idx) => {
                const c = ltm.grid?.[pt.gy]?.[pt.gx];
                if (c && !c.harvestable) {
                    c.tileType = 'QUARRY_ROCK_PILE';
                    c.assetTile = 'o';
                    c.solid = true;
                    c.harvestable = true;
                    c.destructible = true;
                    c.isQuarryRockPile = true;
                    c.harvestTool = 'pickaxe';
                    c.harvestSkillId = 'blacksmith';
                    c.harvestYieldResource = 'Basalt Anchor-Slab';
                    c.harvestHitsMax = 4;
                    c.harvestHitsRemaining = 4;
                    c.label = `Quarry Rock Pile #${idx + 1} (Hard Labor -> -Sentence)`;
                }
            });
        }
    }

    let released = false;
    if (ps.sentenceHoursRemaining <= 0) {
        released = true;
        ps.active = false;
        ps.releaseState = 'COMPLETED_HARD_LABOR';
        const bounty = getBountyEngine(ps.jurisdiction);
        bounty?.clearJurisdictionWarrant?.(ps.jurisdiction, 'player');
    }
    return {
        sentenceHoursRemaining: ps.sentenceHoursRemaining,
        slabsMined: ps.slabsMined,
        released,
        releaseState: ps.releaseState
    };
}

export function interactPrisonCot(ltm, blip, choice = 'SERVE_SENTENCE') {
    if (!ltm?.isPrisonQuarry || !ltm.prisonState) {
        return { success: false, message: 'No active Prison Quarry sentence.' };
    }
    const act = String(choice || 'SERVE_SENTENCE').toUpperCase();
    const ps = ltm.prisonState;
    ltm.activePrisonCotModal = null;

    (ltm.squadBlips || []).forEach(b => {
        b.fatigue = 0;
        if (b.laborState) b.laborState.active = false;
        b.hp = Math.min(b.maxHp || 100, (b.hp || 100) + 30);
    });

    if (act === 'JUST_SLEEP') {
        ltm.worldHour = (Number(ltm.worldHour || 12) + 6) % 24;
        return {
            success: true,
            choice: 'JUST_SLEEP',
            released: false,
            fatigue: 0,
            sentenceHoursRemaining: ps.sentenceHoursRemaining,
            message: `🛏️😴 [JUST SLEPT IN QUARRY COT] Fatigue cleared to 0% & HP recovered (+30). ${ps.sentenceHoursRemaining}h sentence still remains.`
        };
    }

    const servedHours = ps.sentenceHoursRemaining;
    ps.sentenceHoursRemaining = 0;
    ps.active = false;
    ps.releaseState = 'SERVED_SENTENCE';
    const bounty = getBountyEngine(ps.jurisdiction);
    const clearRes = bounty?.clearJurisdictionWarrant?.(ps.jurisdiction, 'player') || { clearedHeat: ps.heatAtCapture };

    return {
        success: true,
        choice: 'SERVE_SENTENCE',
        released: true,
        servedHours,
        clearedHeat: clearRes.clearedHeat || ps.heatAtCapture,
        returnLocation: ps.previousLocation,
        message: `⚖️⛓️ [SENTENCE SERVED AT TERMINUS QUARRY] Slept through remaining ${servedHours}h sentence. Warrant for ${ps.jurisdiction} cleared and released to surface!`
    };
}

export function attemptQuarryLockpickEscape(ltm, blip, opts = {}) {
    if (!ltm?.isPrisonQuarry || !ltm.prisonState) {
        return { success: false, message: 'Not inside House Terminus Prison Quarry.' };
    }
    const nearGate = opts.forceNearGate || (blip && Math.hypot(blip.gx - QUARRY_ESCAPE_GATE.gx, blip.gy - QUARRY_ESCAPE_GATE.gy) <= 2.5);
    if (!nearGate) {
        return { success: false, message: `Move beside the North Chain-Locked Gate (${QUARRY_ESCAPE_GATE.gx}, ${QUARRY_ESCAPE_GATE.gy}) to attempt lockpicking!` };
    }

    const store = rootScope._playerGridDisciplinePoints || new Map();
    const stealthPts = Number(store.get('STEALTH') ?? opts.stealthPoints ?? 25);
    const lorePts = Number(store.get('LORE') ?? opts.lorePoints ?? 20);
    const bonus = Number(opts.bonusRoll ?? 15);
    const totalScore = Math.round(stealthPts * 0.7 + lorePts * 0.4 + bonus);
    const dc = ltm.prisonState.lockpickDifficulty || 45;

    if (totalScore >= dc) {
        ltm.prisonState.active = false;
        ltm.prisonState.releaseState = 'LOCKPICK_ESCAPE';
        const bounty = getBountyEngine(ltm.prisonState.jurisdiction);
        const rec = bounty?.offenderRecords?.get?.(`${ltm.prisonState.jurisdiction}::player`);
        if (rec) rec.inTerminusPrison = false;
        return {
            success: true,
            escaped: true,
            released: true,
            releaseMethod: 'LOCKPICK_ESCAPE',
            totalScore,
            difficulty: dc,
            returnLocation: ltm.prisonState.previousLocation,
            message: `🗝️🌑 [QUARRY LOCKPICK ESCAPE!] Slipped the Chain-Gate tumbler (Score ${totalScore} >= DC ${dc}) and escaped House Terminus Quarry as a fugitive!`
        };
    }

    ltm.prisonState.sentenceHoursRemaining += 2;
    (ltm.villageActors || []).forEach(w => {
        if (w.isQuarryWarden) w.alertState = 'ALERTED';
    });
    return {
        success: false,
        escaped: false,
        released: false,
        totalScore,
        difficulty: dc,
        sentenceHoursRemaining: ltm.prisonState.sentenceHoursRemaining,
        message: `🚨🔒 [LOCKPICK JAMMED!] Score ${totalScore} < DC ${dc}. Terminus Wardens alerted and +2h added (${ltm.prisonState.sentenceHoursRemaining}h left)!`
    };
}

export const PrisonQuarryEngine = {
    QUARRY_ROCK_COORDS,
    PRISON_COT_COORDS,
    QUARRY_ESCAPE_GATE,
    buildPrisonQuarryTacticalMap,
    applyQuarryLaborProgress,
    interactPrisonCot,
    attemptQuarryLockpickEscape
};

rootScope.PrisonQuarryEngine = PrisonQuarryEngine;
export default PrisonQuarryEngine;

