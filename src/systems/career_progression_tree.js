// ============================================================================
// Dark Forest Engine - Gated Career Progression Tree, Mid-Game Dual-Path Hybrids,
// Royal Prestige Evolutions, Church High Grand Priest & Truth-Gated Void-Navigator
// File: src/systems/career_progression_tree.js
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const TIER_1_FOUNDATION_CAREERS = [
    'hunter',
    'gatherer',
    'trapper',
    'farmer',
    'scribe',
    'teacher',
    'lorekeeper',
    'registrar'
];

export const SINGLE_PATH_CAREER_TREE_GATES = {
    chef: { tier: 2, requiredParentCareers: ['hunter', 'farmer', 'gatherer'], minPoints: 75 },
    alchemist: { tier: 2, requiredParentCareers: ['gatherer', 'farmer'], minPoints: 75 },
    blacksmith: { tier: 2, requiredParentCareers: ['trapper', 'hunter', 'gatherer'], minPoints: 75 },
    rune_scholar: { tier: 2, requiredParentCareers: ['scribe', 'lorekeeper'], minPoints: 75 },
    rune_engineer: { tier: 2, requiredParentCareers: ['scribe', 'trapper'], minPoints: 75 },
    recorder: { tier: 2, requiredParentCareers: ['scribe', 'registrar'], minPoints: 75 },
    scholar: { tier: 2, requiredParentCareers: ['teacher', 'scribe', 'lorekeeper'], minPoints: 75 },

    quartermaster: { tier: 3, requiredParentCareers: ['chef', 'blacksmith'], minPoints: 100 },
    merchant: { tier: 3, requiredParentCareers: ['alchemist', 'blacksmith'], minPoints: 100 },
    landlord: { tier: 3, requiredParentCareers: ['registrar', 'farmer'], minPoints: 100 },
    info_broker: { tier: 3, requiredParentCareers: ['recorder', 'trapper'], minPoints: 100 },
    historian: { tier: 3, requiredParentCareers: ['scholar', 'recorder', 'rune_scholar'], minPoints: 100 },

    arcane_proprietor: { tier: 4, requiredParentCareers: ['merchant', 'alchemist'], minPoints: 115 },
    diplomat: { tier: 4, requiredParentCareers: ['historian', 'merchant'], minPoints: 115 },
    matchmaker: { tier: 4, requiredParentCareers: ['landlord', 'info_broker'], minPoints: 115 },
    entertainer: { tier: 4, requiredParentCareers: ['lorekeeper', 'info_broker'], minPoints: 115 },

    warden: { tier: 5, requiredParentCareers: ['quartermaster', 'hunter'], minPoints: 130 },
    councilor: { tier: 5, requiredParentCareers: ['diplomat', 'landlord'], minPoints: 130 },
    levy_commander: { tier: 5, requiredParentCareers: ['quartermaster', 'blacksmith'], minPoints: 130 },
    builder: { tier: 5, requiredParentCareers: ['blacksmith', 'rune_engineer'], minPoints: 130 },
    recon_engineer: { tier: 5, requiredParentCareers: ['rune_engineer', 'quartermaster'], minPoints: 130 },

    navigator: { tier: 6, requiredParentCareers: ['warden', 'recon_engineer'], minPoints: 150 },
    cartographer: { tier: 6, requiredParentCareers: ['recon_engineer', 'rune_scholar'], minPoints: 150 },
    archivist: { tier: 6, requiredParentCareers: ['historian', 'rune_scholar'], minPoints: 150 },
    chronicler: { tier: 6, requiredParentCareers: ['historian', 'entertainer'], minPoints: 150 },
    noble_founder: { tier: 6, requiredParentCareers: ['councilor', 'levy_commander'], minPoints: 150 }
};

export const DUAL_PATH_HYBRID_CAREER_CATALOG = {
    assassin: {
        hybridId: 'assassin',
        name: 'For-Hire Shadow Assassin',
        stage: 'MID_GAME_HYBRID',
        requiredCareers: ['hunter', 'info_broker'],
        minPointsEach: 100,
        requiresPersonalTruthDiscovery: false,
        trueMasterVillageId: 'the_rookery',
        prestigeEvolution: {
            prestigeId: 'royal_assassin',
            title: 'Royal Assassin of the Crown',
            requiredHouseFavor: 80,
            patronEntity: 'The Crown (House Aethel) / Backed Noble House'
        }
    },
    runic_healer: {
        hybridId: 'runic_healer',
        name: 'Runic Healer (Flesh-Ledger Surgeon)',
        stage: 'MID_GAME_HYBRID',
        requiredCareers: ['scribe', 'alchemist'],
        minPointsEach: 100,
        requiresPersonalTruthDiscovery: false,
        trueMasterVillageId: 'bleakmire',
        prestigeEvolution: {
            prestigeId: 'royal_apothecary_surgeon',
            title: 'Royal Apothecary-Surgeon',
            requiredHouseFavor: 80,
            patronEntity: 'The High Chancery & Royal Crucible'
        }
    },
    church_priest: {
        hybridId: 'church_priest',
        name: 'Ordained Church Priest of the Chantry',
        stage: 'MID_GAME_HYBRID',
        requiredCareers: ['lorekeeper', 'registrar'],
        minPointsEach: 100,
        requiresPersonalTruthDiscovery: false,
        trueMasterVillageId: 'bleakmire',
        prestigeEvolution: {
            prestigeId: 'high_grand_priest',
            title: 'High Grand Priest of the Church',
            requiredHouseFavor: 85,
            patronEntity: 'The Iron Chantry (De Facto Church Faction Control)',
            subjectToInstitutionalChecksAndBalances: true
        }
    },
    warden_architect: {
        hybridId: 'warden_architect',
        name: 'Runic Warden-Architect',
        stage: 'MID_GAME_HYBRID',
        requiredCareers: ['rune_engineer', 'builder'],
        minPointsEach: 100,
        requiresPersonalTruthDiscovery: false,
        trueMasterVillageId: 'ashen_hold',
        prestigeEvolution: {
            prestigeId: 'grand_world_wall_warden',
            title: 'Grand World-Wall Architect',
            requiredHouseFavor: 80,
            patronEntity: 'House Terminus & House Ashen'
        }
    },
    reality_auditor: {
        hybridId: 'reality_auditor',
        name: 'Chancery Reality-Auditor',
        stage: 'MID_GAME_HYBRID',
        requiredCareers: ['historian', 'recorder'],
        minPointsEach: 100,
        requiresPersonalTruthDiscovery: false,
        trueMasterVillageId: 'gloomhaven',
        prestigeEvolution: {
            prestigeId: 'grand_chancery_auditor',
            title: 'Grand Chancery Auditor',
            requiredHouseFavor: 80,
            patronEntity: 'The Royal Historical Office'
        }
    },
    void_navigator: {
        hybridId: 'void_navigator',
        name: 'Void-Navigator of the Rotating Ring',
        stage: 'ENDGAME_TRUTH_GATED_HYBRID',
        requiredCareers: ['navigator', 'cartographer'],
        minPointsEach: 100,
        requiresPersonalTruthDiscovery: true,
        acceptedTruthDiscoveries: [
            'WITNESSED_MOUNTAIN_RING_ROTATION_AT_25_MILE_BORDER',
            'UNCOVERED_6000_YEAR_WHITE_VOID_GAP',
            'BEHELD_PALE_SOVEREIGN_AT_TERMINUS_CLIMAX'
        ],
        trueMasterVillageId: 'worlds_end_gate',
        prestigeEvolution: {
            prestigeId: 'master_of_the_living_atlas',
            title: 'Master of the Living Atlas',
            requiredHouseFavor: 90,
            patronEntity: '5% Absolute Reference Frame Observatory'
        }
    }
};

export class GatedCareerProgressionTreeSystem {
    constructor() {
        this.unlockedHybrids = new Set();
        this.unlockedPrestigeTitles = new Map();
        this.personalTruthsLearned = new Set();
    }

    recordPersonalTruthLearned(truthKey = 'WITNESSED_MOUNTAIN_RING_ROTATION_AT_25_MILE_BORDER') {
        this.personalTruthsLearned.add(truthKey);
        return {
            ok: true,
            truthKey,
            hasLearnedTheTruthForThemselves: this.personalTruthsLearned.size > 0,
            allTruthsLearned: Array.from(this.personalTruthsLearned)
        };
    }

    getUnlockedCareersAndHybrids(playerSkillPoints = {}, playerState = {}) {
        const unlockedStandardCareers = [...TIER_1_FOUNDATION_CAREERS];

        for (const [careerId, gate] of Object.entries(SINGLE_PATH_CAREER_TREE_GATES)) {
            const meetsParent = gate.requiredParentCareers.some(
                parentKey => Number(playerSkillPoints[parentKey] || 0) >= gate.minPoints
            );
            if (meetsParent) {
                unlockedStandardCareers.push(careerId);
            }
        }

        const unlockedHybrids = [];
        const lockedHybrids = [];
        const hasLearnedTruth = Boolean(
            playerState.hasLearnedTheTruthForThemselves ||
            this.personalTruthsLearned.size > 0
        );

        for (const [hybridId, spec] of Object.entries(DUAL_PATH_HYBRID_CAREER_CATALOG)) {
            const [cA, cB] = spec.requiredCareers;
            const ptsA = Number(playerSkillPoints[cA] || 0);
            const ptsB = Number(playerSkillPoints[cB] || 0);
            const meetsDualProficiency = ptsA >= spec.minPointsEach && ptsB >= spec.minPointsEach;

            if (!meetsDualProficiency) {
                lockedHybrids.push({
                    hybridId,
                    reason: `Requires ${spec.minPointsEach}+ proficiency in BOTH "${cA}" (${ptsA}) and "${cB}" (${ptsB}).`
                });
                continue;
            }

            if (spec.requiresPersonalTruthDiscovery && !hasLearnedTruth) {
                lockedHybrids.push({
                    hybridId,
                    gatedByTruthRequirement: true,
                    reason: `Dual proficiency met (${cA}/${cB}), but "${spec.name}" is locked until you go learn the cosmological truth of the rotating Mountain Ring / 6,000-year gap for yourself!`
                });
                continue;
            }

            this.unlockedHybrids.add(hybridId);
            unlockedHybrids.push(spec);
        }

        return {
            dayOneTier1FoundationsCount: TIER_1_FOUNDATION_CAREERS.length,
            unlockedStandardCareers,
            unlockedHybrids,
            lockedHybrids
        };
    }

    evolveHybridToPrestigeOffice(hybridId, houseFavor = 85) {
        const spec = DUAL_PATH_HYBRID_CAREER_CATALOG[hybridId];
        if (!spec) return { ok: false, reason: `Unknown hybrid class "${hybridId}".` };
        if (!this.unlockedHybrids.has(hybridId)) {
            return { ok: false, reason: `You must first unlock the "${spec.name}" hybrid class before ascending to ${spec.prestigeEvolution.title}.` };
        }

        const reqFavor = spec.prestigeEvolution.requiredHouseFavor || 80;
        if (Number(houseFavor) < reqFavor) {
            return {
                ok: false,
                reason: `Insufficient House/Institutional Favor (${houseFavor}/${reqFavor}) to ascend to ${spec.prestigeEvolution.title}.`
            };
        }

        this.unlockedPrestigeTitles.set(hybridId, spec.prestigeEvolution);
        return {
            ok: true,
            hybridId,
            prestigeId: spec.prestigeEvolution.prestigeId,
            prestigeTitle: spec.prestigeEvolution.title,
            patronEntity: spec.prestigeEvolution.patronEntity,
            deFactoChurchControl: spec.prestigeEvolution.prestigeId === 'high_grand_priest',
            subjectToInstitutionalChecksAndBalances: Boolean(spec.prestigeEvolution.subjectToInstitutionalChecksAndBalances)
        };
    }

    executeHighGrandPriestChurchDecree({
        targetHouseId = 'House Dusken',
        decreeType = 'ECCLESIASTICAL_CENSURE_AND_TITHE_AUDIT',
        hasVerifiedFactDossier = true,
        crownAndChanceryBalanceScore = 65
    } = {}) {
        const priestPrestige = this.unlockedPrestigeTitles.get('church_priest');
        if (!priestPrestige || priestPrestige.prestigeId !== 'high_grand_priest') {
            return { ok: false, reason: 'Only the High Grand Priest holds de facto control of the Church faction.' };
        }

        if (!hasVerifiedFactDossier || Number(crownAndChanceryBalanceScore) < 40) {
            return {
                ok: false,
                vetoedByInstitutionalChecksAndBalances: true,
                targetHouseId,
                decreeType,
                reason: 'Institutional Check & Balance Triggered: The Crown, High Chancery, and Noble House Coalition vetoed your unsubstantiated Church decree to prevent unilateral theocratic tyranny!'
            };
        }

        return {
            ok: true,
            executedBy: 'High Grand Priest of the Church',
            deFactoChurchFactionControl: true,
            checkedAndBalancedByOtherInstitutions: true,
            targetHouseId,
            decreeType,
            effect: `Church decree enforced against ${targetHouseId} with Chancery & Crown ratification.`
        };
    }
}

rootScope.GatedCareerProgressionTreeSystem = rootScope.GatedCareerProgressionTreeSystem || new GatedCareerProgressionTreeSystem();
export default rootScope.GatedCareerProgressionTreeSystem;

