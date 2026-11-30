// ============================================================================
// Dark Forest Engine - Village Mastery Levels & 75% of 200-Point Ceiling Engine
// File: src/systems/mastery_engine.js
// Implements Addendum BZ-4:
// 1. All attributes, job skills, and combat proficiencies have a 200-point max ceiling.
// 2. Every village has its own Mastery Level per discipline.
// 3. Players must travel across villages to find the True Master of their discipline.
// 4. Even a True Master can ONLY train you to 75% of the 200-point ceiling (150 points).
// 5. Points 151–200 (the final 25%) can ONLY be gained through live field crucibles / Dangerous Understanding.
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const MAX_POINT_CEILING = 200;
export const TRUE_MASTER_CEILING_RATIO = 0.75;
export const TRUE_MASTER_MAX_POINTS = Math.floor(MAX_POINT_CEILING * TRUE_MASTER_CEILING_RATIO); // 150 points

export const VILLAGE_MASTERY_TIERS = {
    NOVICE_OUTPOST: { tier: 1, label: 'Novice Outpost Instructor', maxTrainablePoints: 35 },
    APPRENTICE_HALL: { tier: 2, label: 'Apprentice Guild Instructor', maxTrainablePoints: 60 },
    JOURNEYMAN_LODGE: { tier: 3, label: 'Journeyman Factor', maxTrainablePoints: 95 },
    ARTISAN_SANCTUM: { tier: 4, label: 'Master Artisan', maxTrainablePoints: 125 },
    TRUE_MASTER_SEAT: { tier: 5, label: 'True Master of the Realm (75% Cap)', maxTrainablePoints: TRUE_MASTER_MAX_POINTS }
};

export const CANONICAL_20_VILLAGE_SEATS = [
    { villageId: 'obsidian_citadel', villageName: 'Obsidian Citadel', house: 'House Aethel', trueMasterOf: ['noble_founder', 'councilor', 'registrar', 'bolt_caster_arbalest', 'POISE', 'LORE'] },
    { villageId: 'worlds_end_gate', villageName: "World's End Gate", house: 'House Terminus', trueMasterOf: ['warden', 'levy_commander', 'navigator', 'polearm_halberd_phalanx', 'MELEE_DEF', 'TOUGHNESS'] },
    { villageId: 'the_rookery', villageName: 'The Rookery', house: 'House Crow', trueMasterOf: ['info_broker', 'chronicler', 'shadow_blink_ambush', 'STEALTH', 'DODGE'] },
    { villageId: 'duskendale', villageName: 'Duskendale', house: 'House Dusken', trueMasterOf: ['matchmaker', 'entertainer', 'dueling_blade_riposte', 'MELEE_ATT'] },
    { villageId: 'thornvale', villageName: 'Thornvale', house: 'House Thorn', trueMasterOf: ['diplomat', 'arcane_proprietor', 'teacher'] },
    { villageId: 'drowned_keep', villageName: 'The Drowned Keep', house: 'House Wraith', trueMasterOf: ['trapper', 'harpoon_ballista_ordnance', 'RANGED'] },
    { villageId: 'mires_edge', villageName: "Mire's Edge", house: 'House Mire', trueMasterOf: ['gatherer', 'farmer', 'chef'] },
    { villageId: 'iron_slag_engine', villageName: 'The Iron Slag Engine', house: 'House Blackwood', trueMasterOf: ['bludgeon_anchor_breaker', 'quartermaster'] },
    { villageId: 'hollow_creek', villageName: 'Hollow Creek', house: 'House Hollow', trueMasterOf: ['shield_wall_bastion', 'landlord'] },
    { villageId: 'cullfield', villageName: 'Cullfield', house: 'House Cull', trueMasterOf: ['hunter', 'SURVIVAL'] },
    { villageId: 'ashen_hold', villageName: 'Ashen Hold', house: 'House Ashen', trueMasterOf: ['rune_scholar', 'scribe', 'builder', 'churn_survival_endurance'] },
    { villageId: 'grimsby', villageName: 'Grimsby', house: 'House Grim', trueMasterOf: ['blacksmith', 'heavy_cleaver_mastery'] },
    { villageId: 'gloomhaven', villageName: 'Gloomhaven', house: 'House Gloom', trueMasterOf: ['cartographer', 'scholar', 'recorder', 'FOCUS'] },
    { villageId: 'bleakmire', villageName: 'Bleakmire', house: 'House Bleak', trueMasterOf: ['historian', 'archivist', 'lorekeeper'] },
    { villageId: 'iron_retort', villageName: 'The Iron Retort', house: 'House Shadowfen', trueMasterOf: ['alchemist', 'merchant'] },
    { villageId: 'scorched_bastion', villageName: 'The Scorched Bastion', house: 'House Blightwatch', trueMasterOf: ['rune_engineer', 'runic_ward_channeling'] },
    { villageId: 'oakhaven', villageName: 'Oakhaven', house: 'House Oakheart', trueMasterOf: ['evasive_footwork_skirmish'] },
    { villageId: 'gallows_hill', villageName: 'Gallows Hill', house: 'House Gallows', trueMasterOf: ['recon_engineer'] },
    { villageId: 'widows_web', villageName: "Widow's Web", house: 'House Widow', trueMasterOf: ['alchemical_venom_warfare'] },
    { villageId: 'aegis_rest', villageName: 'Aegis Rest', house: 'Autonomous Sanctuary', trueMasterOf: ['runic_containment_synthesis'] }
];

export class VillageMasteryEngine {
    constructor() {
        this.maxPointCeiling = MAX_POINT_CEILING;
        this.trueMasterCeilingRatio = TRUE_MASTER_CEILING_RATIO;
        this.trueMasterMaxPoints = TRUE_MASTER_MAX_POINTS;
        this.villageProfiles = new Map();
        this._initVillageMasteryProfiles();
    }

    _initVillageMasteryProfiles() {
        for (const seat of CANONICAL_20_VILLAGE_SEATS) {
            this.villageProfiles.set(seat.villageId, {
                ...seat,
                trueMasterSet: new Set(seat.trueMasterOf)
            });
        }
    }

    getVillageMasteryForDiscipline(villageId, disciplineId) {
        const village = this.villageProfiles.get(villageId);
        if (!village) {
            return {
                villageId,
                disciplineId,
                isTrueMaster: false,
                tierLabel: VILLAGE_MASTERY_TIERS.APPRENTICE_HALL.label,
                maxTrainablePoints: VILLAGE_MASTERY_TIERS.APPRENTICE_HALL.maxTrainablePoints,
                globalMaxCeiling: MAX_POINT_CEILING
            };
        }

        if (village.trueMasterSet.has(disciplineId)) {
            return {
                villageId: village.villageId,
                villageName: village.villageName,
                house: village.house,
                disciplineId,
                isTrueMaster: true,
                tierLabel: VILLAGE_MASTERY_TIERS.TRUE_MASTER_SEAT.label,
                maxTrainablePoints: TRUE_MASTER_MAX_POINTS,
                globalMaxCeiling: MAX_POINT_CEILING
            };
        }

        const hash = Array.from(`${villageId}:${disciplineId}`).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
        const nonMasterTiers = [
            VILLAGE_MASTERY_TIERS.APPRENTICE_HALL,
            VILLAGE_MASTERY_TIERS.JOURNEYMAN_LODGE,
            VILLAGE_MASTERY_TIERS.ARTISAN_SANCTUM
        ];
        const chosenTier = nonMasterTiers[hash % nonMasterTiers.length];

        return {
            villageId: village.villageId,
            villageName: village.villageName,
            house: village.house,
            disciplineId,
            isTrueMaster: false,
            tierLabel: chosenTier.label,
            maxTrainablePoints: chosenTier.maxTrainablePoints,
            globalMaxCeiling: MAX_POINT_CEILING
        };
    }

    findTrueMasterVillage(disciplineId) {
        for (const village of this.villageProfiles.values()) {
            if (village.trueMasterSet.has(disciplineId)) {
                return {
                    found: true,
                    villageId: village.villageId,
                    villageName: village.villageName,
                    house: village.house,
                    disciplineId,
                    maxTrainablePoints: TRUE_MASTER_MAX_POINTS,
                    ceilingPercentage: '75%'
                };
            }
        }
        return {
            found: true,
            villageId: 'obsidian_citadel',
            villageName: 'Obsidian Citadel',
            house: 'House Aethel',
            disciplineId,
            maxTrainablePoints: TRUE_MASTER_MAX_POINTS,
            ceilingPercentage: '75%'
        };
    }

    trainWithVillageMaster(villageId, disciplineId, currentPoints = 0, pointsRequested = 10) {
        const current = Math.max(0, Math.min(MAX_POINT_CEILING, Number(currentPoints) || 0));
        const mastery = this.getVillageMasteryForDiscipline(villageId, disciplineId);
        const trueMasterLocation = this.findTrueMasterVillage(disciplineId);

        const effectiveVillageCap = Math.min(TRUE_MASTER_MAX_POINTS, mastery.maxTrainablePoints);

        if (current >= TRUE_MASTER_MAX_POINTS) {
            return {
                ok: false,
                cappedByTrueMasterLimit: true,
                currentPoints: current,
                newPoints: current,
                pointsGained: 0,
                villageCap: effectiveVillageCap,
                trueMasterCap: TRUE_MASTER_MAX_POINTS,
                globalMaxCeiling: MAX_POINT_CEILING,
                reason: `True Master Ceiling Reached (150/200 — 75%): No master in any village can train "${disciplineId}" beyond 150 points. The final 25% (151–200) must be forged through live field crucibles and Dangerous Understanding.`
            };
        }

        if (current >= effectiveVillageCap) {
            return {
                ok: false,
                cappedByLocalVillageMastery: true,
                currentPoints: current,
                newPoints: current,
                pointsGained: 0,
                villageCap: effectiveVillageCap,
                trueMasterVillage: trueMasterLocation,
                reason: `Local Village Mastery Cap Reached (${effectiveVillageCap}/${MAX_POINT_CEILING} at ${mastery.villageName || villageId}): Travel to ${trueMasterLocation.villageName} (${trueMasterLocation.house}) to train with the True Master up to ${TRUE_MASTER_MAX_POINTS} points (75%).`
            };
        }

        const newPoints = Math.min(effectiveVillageCap, current + Math.max(1, Number(pointsRequested) || 1));
        const pointsGained = newPoints - current;

        return {
            ok: true,
            villageId,
            disciplineId,
            isTrueMasterVillage: mastery.isTrueMaster,
            currentPoints: current,
            newPoints,
            pointsGained,
            villageCap: effectiveVillageCap,
            trueMasterCap: TRUE_MASTER_MAX_POINTS,
            globalMaxCeiling: MAX_POINT_CEILING,
            trueMasterVillage: trueMasterLocation
        };
    }

    applyFieldExperienceBeyondMasterCap(disciplineId, currentPoints = 150, fieldGain = 5) {
        const current = Math.max(0, Math.min(MAX_POINT_CEILING, Number(currentPoints) || 0));
        const newPoints = Math.min(MAX_POINT_CEILING, current + Math.max(1, Number(fieldGain) || 1));
        return {
            ok: true,
            disciplineId,
            previousPoints: current,
            newPoints,
            pointsGained: newPoints - current,
            exceededTrueMasterCap: newPoints > TRUE_MASTER_MAX_POINTS,
            reached200Ceiling: newPoints === MAX_POINT_CEILING
        };
    }
}

rootScope.VillageMasteryEngine = rootScope.VillageMasteryEngine || new VillageMasteryEngine();
export default rootScope.VillageMasteryEngine;
