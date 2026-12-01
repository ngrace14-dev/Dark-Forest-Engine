// ============================================================================
// Dark Forest Engine - Village Careers Board & Merchant Liaison Quest System
// File: src/systems/career_board.js
// 1. Places a Careers Board in every village where the player can pick a career.
// 2. Directs the player to the village's specialist Merchant / Master Liaison for that career.
// 3. The Merchant assigns a career-equivalent quest (fetch & recover canonical monopoly items,
//    investigate field anomalies, or audit split-tallies) with actionable advice logged in the Log Book.
// 4. Completing a career quest generates 5x more proficiency points (CAREER_QUEST_PROFICIENCY_MULTIPLIER = 5.0).
// ============================================================================

import CareerManager, { CAREER_QUEST_PROFICIENCY_MULTIPLIER } from './careers.js';
import LogBook from './log_book.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const CANONICAL_CAREER_MERCHANT_TEMPLATES = {
    hunter: {
        merchantTitle: 'Master Flayer & Apex Faktor',
        quarter: 'Slaughter-Chute Exchange',
        questType: 'FETCH_AND_RECOVER',
        canonicalItem: 'slag_weevil_spinal_fluid',
        itemDisplayName: 'Slag-Weevil Spinal Fluid & Razor-Stag Adrenal Gland',
        baseProficiencyXP: 60,
        advice: 'Strike the outer timberline before dusk; pack cold-resin wraps to mask the blood-scent from rival Contract Hunters watching the road back.'
    },
    gatherer: {
        merchantTitle: 'Canopy Apothecary & Siphon Broker',
        quarter: 'Artisan Quarter',
        questType: 'FETCH_AND_RECOVER',
        canonicalItem: 'siphon_vine_cold_resin',
        itemDisplayName: 'Parasitic Siphon-Vine Cold Resin & Pale Cap Spores',
        baseProficiencyXP: 55,
        advice: 'Harvest strictly from Ironwood boughs inside the 14-day reset perimeter. Never linger once your satchel is full—the board is watched.'
    },
    alchemist: {
        merchantTitle: 'Pre-Fuel Retort Factor',
        quarter: 'Alchemical Still District',
        questType: 'FETCH_AND_RECOVER',
        canonicalItem: 'pale_cap_stabilizer_extract',
        itemDisplayName: 'Gloom-Glass Alembic of Pale Cap Stabilizer Extract',
        baseProficiencyXP: 80,
        advice: 'Keep the Gloom-Glass canister upright during transit. If a Contract Hunter ambushes you after recovery, protect the alembic first.'
    },
    blacksmith: {
        merchantTitle: 'Ironbark Foundry Guildmaster',
        quarter: 'Blast-Furnace Ward',
        questType: 'FETCH_AND_RECOVER',
        canonicalItem: 'ironbark_runic_dust',
        itemDisplayName: 'Cask of Milled Ironbark Runic Dust & Tether Links',
        baseProficiencyXP: 75,
        advice: 'Recover the spilled Ironbark Runic Dust crate from the ambush ravine. Move under cover on the return march; rival hunters covet sealed foundry contracts.'
    },
    rune_scholar: {
        merchantTitle: 'Basalt Epigraphy Factor',
        quarter: 'Chancery Scriptorium',
        questType: 'INVESTIGATE_ANOMALY',
        canonicalItem: 'basalt_runic_tablet_rubbing',
        itemDisplayName: 'Inscribed Basalt Runic Tablet & Elder Futhark Rubbing',
        baseProficiencyXP: 90,
        advice: 'Cross-reference the midpoint double-dot caesura on the monument stone before returning. Guard the rubbing with your life on the road home.'
    },
    historian: {
        merchantTitle: 'Grand Chancery Chronicler-Factor',
        quarter: 'Archive Vaults',
        questType: 'INVESTIGATE_ANOMALY',
        canonicalItem: 'split_runakefli_stock_shard',
        itemDisplayName: 'Pre-Shift Rúnakefli Split-Tally Stock Shard',
        baseProficiencyXP: 100,
        advice: 'Verify the wood-grain fracture hash at the ruined outpost. Once you pocket the stock shard, expect a Contract Hunter to test your blade.'
    },
    merchant: {
        merchantTitle: 'High Factor of the Blessed Ten',
        quarter: 'Merchant Quarter',
        questType: 'FETCH_AND_RECOVER',
        canonicalItem: 'barrier_fuel_alembic_crate',
        itemDisplayName: 'Sealed Royal Crucible Barrier Fuel Crate',
        baseProficiencyXP: 110,
        advice: 'Recover the stranded caravan manifest and fuel alembic. Travel off the main causeway once the crate is in your possession.'
    }
};

export class CareerBoardSystem {
    constructor(options = {}) {
        this.careerManager = options.careerManager || rootScope.CareerManager || CareerManager;
        this.logBook = options.logBook || rootScope.LogBookSystem || LogBook;
        this.villageBoards = new Map();
        this.activeContracts = new Map();
        this._nextContractId = 1;

        this.systemicTelemetry = {
            careerCommerceScalar: 50.0,
            frameworkVectorPressure: 0.0
        };
    }

    _applyEngineLaw5Nudge(scalarKey, deltaAmount) {
        const scalarFlux = deltaAmount * 0.70;
        const vectorPressure = Math.abs(deltaAmount) * 0.30;
        if (typeof this.systemicTelemetry[scalarKey] === 'number') {
            this.systemicTelemetry[scalarKey] = Math.max(0, Number((this.systemicTelemetry[scalarKey] + scalarFlux).toFixed(4)));
        }
        this.systemicTelemetry.frameworkVectorPressure = Number(
            (this.systemicTelemetry.frameworkVectorPressure + vectorPressure).toFixed(4)
        );
    }

    _getTemplateForCareer(careerId) {
        if (CANONICAL_CAREER_MERCHANT_TEMPLATES[careerId]) {
            return CANONICAL_CAREER_MERCHANT_TEMPLATES[careerId];
        }
        const def = this.careerManager?.definitions?.[careerId] || { name: careerId, tier: 1, produces: ['Runic Goods'] };
        const isInvestigative = ['scribe', 'scholar', 'lorekeeper', 'registrar', 'recorder', 'info_broker', 'archivist', 'chronicler', 'navigator', 'cartographer'].includes(careerId);
        return {
            merchantTitle: `Master ${def.name} Factor`,
            quarter: 'Artisan & Guild Quarter',
            questType: isInvestigative ? 'INVESTIGATE_ANOMALY' : 'FETCH_AND_RECOVER',
            canonicalItem: `${careerId}_canonical_manifest`,
            itemDisplayName: `Verified ${def.name} Monopoly Manifest (${(def.produces || ['Relic'])[0]})`,
            baseProficiencyXP: 50 * (def.tier || 1),
            advice: `Consult the ${def.name} ledger markers along the outer perimeter, secure the target quickly, and watch your back for Contract Hunters on the return trek.`
        };
    }

    ensureVillageCareerBoard(villageId = 'village_oakhaven', villageName = 'Oakhaven') {
        if (this.villageBoards.has(villageId)) {
            return this.villageBoards.get(villageId);
        }

        const careerDefs = this.careerManager?.definitions || {};
        const merchantsByCareer = new Map();

        for (const [careerId, def] of Object.entries(careerDefs)) {
            const tpl = this._getTemplateForCareer(careerId);
            const merchantId = `merchant_${villageId}_${careerId}`;
            merchantsByCareer.set(careerId, {
                merchantId,
                merchantName: `${tpl.merchantTitle} of ${villageName}`,
                careerId,
                careerName: def.name,
                tier: def.tier || 1,
                villageId,
                villageName,
                locationQuarter: tpl.quarter,
                questType: tpl.questType,
                canonicalItem: tpl.canonicalItem,
                itemDisplayName: tpl.itemDisplayName,
                baseProficiencyXP: tpl.baseProficiencyXP,
                proficiencyMultiplier: CAREER_QUEST_PROFICIENCY_MULTIPLIER,
                advice: tpl.advice
            });
        }

        const board = {
            villageId,
            villageName,
            boardTitle: `${villageName} Village Careers Board`,
            availableCareers: Array.from(merchantsByCareer.keys()),
            merchantsByCareer
        };

        this.villageBoards.set(villageId, board);
        return board;
    }

    /**
     * Returns only the gated careers currently unlocked for the player on the village Careers Board
     * (starting with Tier 1 Foundations on Day 1 instead of overwhelming the player with all 34 careers).
     */
    getGatedCareersForPlayer(villageId = 'village_oakhaven', playerSkillPoints = {}, playerState = {}) {
        const board = this.ensureVillageCareerBoard(villageId);
        const tree = rootScope.GatedCareerProgressionTreeSystem;
        if (!tree || typeof tree.getUnlockedCareersAndHybrids !== 'function') {
            return {
                unlockedStandardCareers: board.availableCareers.slice(0, 8),
                unlockedHybrids: []
            };
        }
        return tree.getUnlockedCareersAndHybrids(playerSkillPoints, playerState);
    }

    selectCareerOnBoard(villageId, careerId, playerActor = { id: 'player', name: 'Player' }, villageName = 'Oakhaven') {
        const board = this.ensureVillageCareerBoard(villageId, villageName);
        const merchant = board.merchantsByCareer.get(careerId);
        if (!merchant) {
            return { ok: false, reason: `Career "${careerId}" not listed on ${board.boardTitle}.` };
        }

        const directionEntry = this.logBook.recordTask({
            villageId,
            villageName: board.villageName,
            careerId,
            careerName: merchant.careerName,
            merchantId: merchant.merchantId,
            merchantName: merchant.merchantName,
            merchantLocation: merchant.locationQuarter,
            taskType: 'CAREER_BOARD_DIRECTION',
            title: `Report to ${merchant.merchantName} (${merchant.careerName} Career)`,
            objectiveDescription: `You selected the ${merchant.careerName} career at the ${board.boardTitle}. Go speak with ${merchant.merchantName} in the ${merchant.locationQuarter} to receive your career contract.`,
            targetItem: merchant.itemDisplayName,
            targetSector: `${board.villageName} — ${merchant.locationQuarter}`,
            initialAdvice: `Board Notice: Seek out ${merchant.merchantName} in the ${merchant.locationQuarter}. Completing their career contract grants ${CAREER_QUEST_PROFICIENCY_MULTIPLIER}x Career Proficiency Points.`,
            status: 'DIRECTED_TO_MERCHANT'
        });

        return {
            ok: true,
            villageId,
            careerId,
            directedToMerchant: merchant,
            logBookEntry: directionEntry
        };
    }

    acceptCareerQuestFromMerchant(villageId, careerId, playerActor = { id: 'player', name: 'Player' }, targetSector = 'Sector (6,7)') {
        const board = this.ensureVillageCareerBoard(villageId);
        const merchant = board.merchantsByCareer.get(careerId);
        if (!merchant) {
            return { ok: false, reason: `No merchant liaison found for career "${careerId}" in ${villageId}.` };
        }

        const contractId = `career_contract_${this._nextContractId++}_${careerId}`;
        const actionVerb = merchant.questType === 'INVESTIGATE_ANOMALY' ? 'Investigate & Verify' : 'Fetch & Recover';
        const title = `${merchant.careerName} Contract: ${actionVerb} ${merchant.itemDisplayName}`;
        const objectiveDescription = `${merchant.merchantName} tasked you to ${actionVerb.toLowerCase()} [${merchant.itemDisplayName}] at ${targetSector} and return it to the ${merchant.locationQuarter} in ${board.villageName}.`;

        const contract = {
            contractId,
            villageId,
            villageName: board.villageName,
            careerId,
            careerName: merchant.careerName,
            merchantId: merchant.merchantId,
            merchantName: merchant.merchantName,
            merchantLocation: merchant.locationQuarter,
            questType: merchant.questType,
            title,
            objectiveDescription,
            targetItemKey: merchant.canonicalItem,
            targetItemDisplayName: merchant.itemDisplayName,
            targetSector,
            baseProficiencyXP: merchant.baseProficiencyXP,
            proficiencyMultiplier: CAREER_QUEST_PROFICIENCY_MULTIPLIER,
            expectedProficiencyXP: merchant.baseProficiencyXP * CAREER_QUEST_PROFICIENCY_MULTIPLIER,
            advice: merchant.advice,
            holderId: playerActor.id || 'player',
            holderName: playerActor.name || 'Player',
            hasContractDocument: true,
            hasObjectiveItem: false,
            status: 'IN_FIELD'
        };

        this.activeContracts.set(contractId, contract);

        const logEntry = this.logBook.recordTask({
            questId: contractId,
            villageId,
            villageName: board.villageName,
            careerId,
            careerName: merchant.careerName,
            merchantId: merchant.merchantId,
            merchantName: merchant.merchantName,
            merchantLocation: merchant.locationQuarter,
            taskType: merchant.questType,
            title,
            objectiveDescription,
            targetItem: merchant.itemDisplayName,
            targetSector,
            initialAdvice: merchant.advice,
            status: 'IN_FIELD'
        });

        this._applyEngineLaw5Nudge('careerCommerceScalar', 4.0);
        rootScope.EventBus?.emit?.('CAREER_CONTRACT_ACCEPTED', { contract, playerActor, logEntry });

        return { ok: true, contract, logEntry };
    }

    completeQuestObjectiveInField(contractId, playerActor = { id: 'player', name: 'Player' }) {
        const contract = this.activeContracts.get(contractId);
        if (!contract || contract.status !== 'IN_FIELD') {
            return { ok: false, reason: `Active field contract "${contractId}" not found.` };
        }

        contract.hasObjectiveItem = true;
        contract.status = 'OBJECTIVE_ACQUIRED';

        const logEntry = this.logBook.updateTaskStatus(
            contractId,
            'OBJECTIVE_ACQUIRED',
            `Secured [${contract.targetItemDisplayName}] at ${contract.targetSector}. Return to ${contract.merchantName} in ${contract.villageName}—stay alert for stalking Contract Hunters!`,
            { hasObjectiveItem: true }
        );

        rootScope.EventBus?.emit?.('CAREER_OBJECTIVE_ACQUIRED', { contract, playerActor, logEntry });
        return { ok: true, contract, logEntry };
    }

    redeemCareerQuestAtMerchant(contractId, playerActor = { id: 'player', name: 'Player' }) {
        const contract = this.activeContracts.get(contractId);
        if (!contract) {
            return { ok: false, reason: `Contract "${contractId}" not found.` };
        }
        if (contract.status === 'STOLEN_AND_REDEEMED_BY_HUNTER' || !contract.hasContractDocument || !contract.hasObjectiveItem) {
            return {
                ok: false,
                reason: `Cannot redeem contract "${contractId}": contract and/or objective item is missing or was stolen by a Contract Hunter!`
            };
        }
        if (contract.status === 'COMPLETED') {
            return { ok: false, reason: `Contract "${contractId}" was already redeemed.` };
        }

        contract.status = 'COMPLETED';
        const xpReward = this.careerManager.addXP(contract.careerId, contract.baseProficiencyXP, {
            isCareerQuest: true,
            source: 'CAREER_BOARD_QUEST'
        });

        const logEntry = this.logBook.updateTaskStatus(
            contractId,
            'COMPLETED',
            `Delivered [${contract.targetItemDisplayName}] to ${contract.merchantName} and earned ${xpReward.awardedXP} Proficiency Points (${xpReward.multiplierApplied}x Career Quest Multiplier).`
        );

        this._applyEngineLaw5Nudge('careerCommerceScalar', 12.0);
        rootScope.EventBus?.emit?.('CAREER_CONTRACT_REDEEMED', { contract, playerActor, xpReward, logEntry });

        return {
            ok: true,
            contract,
            proficiencyReward: xpReward,
            logEntry
        };
    }
}

rootScope.CareerBoardSystem = rootScope.CareerBoardSystem || new CareerBoardSystem();
export default rootScope.CareerBoardSystem;
