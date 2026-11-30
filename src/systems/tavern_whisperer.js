// ============================================================================
// Dark Forest Engine - Day One Spawn & Tavern Keep Whisper System
// File: src/systems/tavern_whisperer.js
// ============================================================================

import LogBook from './log_book.js';
import ActorStatusTracker from './actor_census.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const TAVERN_CATALOG_BY_VILLAGE = {
    oakhaven: {
        tavernName: 'The Ironbark Lantern Tavern',
        keeperId: 'npc_keeper_bren_oakhaven',
        keeperName: 'Barkeep Bren of the Ironbark Lantern',
        hintedCareer: 'alchemist',
        hintedMerchantId: 'merchant_oakhaven_alchemist',
        hintedMerchantName: 'Pre-Fuel Retort Factor of Oakhaven',
        hintedMerchantLocation: 'Oakhaven — Alchemical Still District',
        hintedTrainerId: 'trainer_oakhaven_footwork',
        hintedTrainerName: 'Ranger-Master Kaelen (True Master of Evasive Footwork)',
        hintedTrainerDiscipline: 'evasive_footwork_skirmish',
        hintedTrainerLocation: 'Oakhaven — Whispering Weald Drill-Yard',
        flavoredWhisper: 'Barkeep Bren wipes a pewter mug and leans across the counter in a low whisper: "New to Oakhaven? Keep your cloak dry and your eyes on the anchor-chains. If you need coin and purpose, check the Village Careers Board outside in the square—the Pre-Fuel Retort Factor over in the Alchemical Still District is paying fivefold proficiency for anyone brave enough to fetch Gloom-Glass stabilizers. And if you want to stay alive when the Contract Hunters come sniffing, visit Ranger-Master Kaelen at the Whispering Weald Drill-Yard; he is a True Master of Evasive Footwork and can train you up to the 150-point mastery mark."'
    },
    grimsby: {
        tavernName: 'The Slag-Anvil Taproom',
        keeperId: 'npc_keeper_marta_grimsby',
        keeperName: 'Hostess Marta Iron-Thumb',
        hintedCareer: 'blacksmith',
        hintedMerchantId: 'merchant_grimsby_blacksmith',
        hintedMerchantName: 'Ironbark Foundry Guildmaster of Grimsby',
        hintedMerchantLocation: 'Grimsby — Blast-Furnace Ward',
        hintedTrainerId: 'trainer_grimsby_cleaver',
        hintedTrainerName: 'Forge-Lord Thaddeus (True Master of Blacksmithing & Heavy Cleavers)',
        hintedTrainerDiscipline: 'heavy_cleaver_mastery',
        hintedTrainerLocation: 'Grimsby — Great Chain Foundry',
        flavoredWhisper: 'Hostess Marta slides a mug of cinder-ale toward you and lowers her voice: "First day under Grimsby’s smoke? Start at the Village Careers Board by the foundry gates. The Ironbark Foundry Guildmaster in the Blast-Furnace Ward has a high-value recovery contract waiting, and Forge-Lord Thaddeus at the Great Chain Foundry can train your Heavy Cleaver and Blacksmithing skills all the way to the 150-point True Master ceiling."'
    }
};

export class TavernWhisperSystem {
    constructor(options = {}) {
        this.logBook = options.logBook || rootScope.LogBookSystem || LogBook;
        this.actorTracker = options.actorTracker || rootScope.ActorStatusTrackerSystem || ActorStatusTracker;
    }

    triggerDayOneSpawn(villageId = 'oakhaven', villageName = 'Oakhaven') {
        const tavernSpec = TAVERN_CATALOG_BY_VILLAGE[villageId] || TAVERN_CATALOG_BY_VILLAGE.oakhaven;
        const taskEntry = this.logBook.initDayOneSpawnObjective(villageId, villageName, tavernSpec.tavernName);

        this.actorTracker.registerActor({
            id: tavernSpec.keeperId,
            name: tavernSpec.keeperName,
            whatTheyDo: 'Tavern Keep & Town Whisper Broker',
            isTrainer: false,
            homeVillageId: villageId,
            homeVillageName: villageName,
            whereToFindThem: `${villageName} — ${tavernSpec.tavernName}`,
            status: 'ALIVE'
        });

        this.actorTracker.registerActor({
            id: tavernSpec.hintedMerchantId,
            name: tavernSpec.hintedMerchantName,
            whatTheyDo: `Career Merchant Liaison (${tavernSpec.hintedCareer})`,
            careerId: tavernSpec.hintedCareer,
            isTrainer: false,
            homeVillageId: villageId,
            homeVillageName: villageName,
            whereToFindThem: tavernSpec.hintedMerchantLocation,
            status: 'ALIVE'
        });

        this.actorTracker.registerActor({
            id: tavernSpec.hintedTrainerId,
            name: tavernSpec.hintedTrainerName,
            whatTheyDo: `True Master Trainer (${tavernSpec.hintedTrainerDiscipline})`,
            isTrainer: true,
            isTrueMaster: true,
            trainerDiscipline: tavernSpec.hintedTrainerDiscipline,
            trainerMasteryCap: 150,
            homeVillageId: villageId,
            homeVillageName: villageName,
            whereToFindThem: tavernSpec.hintedTrainerLocation,
            status: 'ALIVE'
        });

        rootScope.EventBus?.emit?.('UI_LOG', `🌅 [DAY 1 SPAWN] Get your bearings and head to the local tavern (${tavernSpec.tavernName} in ${villageName}).`);
        return {
            ok: true,
            villageId,
            villageName,
            tavernName: tavernSpec.tavernName,
            logBookTask: taskEntry
        };
    }

    visitTavernAndHearWhisper(villageId = 'oakhaven', villageName = 'Oakhaven') {
        const tavernSpec = TAVERN_CATALOG_BY_VILLAGE[villageId] || TAVERN_CATALOG_BY_VILLAGE.oakhaven;

        const keeperDossier = this.logBook.recordKnownCharacter(this.actorTracker.actors.get(tavernSpec.keeperId) || {
            id: tavernSpec.keeperId,
            name: tavernSpec.keeperName,
            whatTheyDo: 'Tavern Keep & Town Whisper Broker',
            isTrainer: false,
            whereToFindThem: `${villageName} — ${tavernSpec.tavernName}`,
            status: 'ALIVE'
        });

        const merchantDossier = this.logBook.recordKnownCharacter(this.actorTracker.actors.get(tavernSpec.hintedMerchantId) || {
            id: tavernSpec.hintedMerchantId,
            name: tavernSpec.hintedMerchantName,
            whatTheyDo: `Career Merchant Liaison (${tavernSpec.hintedCareer})`,
            isTrainer: false,
            whereToFindThem: tavernSpec.hintedMerchantLocation,
            status: 'ALIVE'
        });

        const trainerDossier = this.logBook.recordKnownCharacter(this.actorTracker.actors.get(tavernSpec.hintedTrainerId) || {
            id: tavernSpec.hintedTrainerId,
            name: tavernSpec.hintedTrainerName,
            whatTheyDo: `True Master Trainer (${tavernSpec.hintedTrainerDiscipline})`,
            isTrainer: true,
            isTrueMaster: true,
            trainerDiscipline: tavernSpec.hintedTrainerDiscipline,
            trainerMasteryCap: 150,
            whereToFindThem: tavernSpec.hintedTrainerLocation,
            status: 'ALIVE'
        });

        this.logBook.addAdvice('day_one_spawn_tavern', tavernSpec.flavoredWhisper, tavernSpec.keeperName);
        this.logBook.updateTaskStatus(
            'day_one_spawn_tavern',
            'DIRECTED_TO_CAREERS_BOARD',
            `Spoke with ${tavernSpec.keeperName} at ${tavernSpec.tavernName}. Next step in town: Visit the ${villageName} Careers Board, consult ${tavernSpec.hintedMerchantName} (${tavernSpec.hintedMerchantLocation}), or train with ${tavernSpec.hintedTrainerName}.`,
            {
                objectiveDescription: `Follow ${tavernSpec.keeperName}'s whisper: Head to the ${villageName} Village Careers Board in the town square or speak directly with ${tavernSpec.hintedMerchantName} at ${tavernSpec.hintedMerchantLocation}.`
            }
        );

        rootScope.EventBus?.emit?.('UI_LOG', `🍺🗣️ [TAVERN WHISPER] ${tavernSpec.flavoredWhisper}`);

        return {
            ok: true,
            keeperName: tavernSpec.keeperName,
            tavernName: tavernSpec.tavernName,
            flavoredWhisper: tavernSpec.flavoredWhisper,
            hintedNextStepsInTown: {
                careersBoard: `${villageName} Village Careers Board`,
                merchantLiaison: merchantDossier,
                trainer: trainerDossier
            },
            knownCharactersAdded: [keeperDossier, merchantDossier, trainerDossier]
        };
    }
}

rootScope.TavernWhisperSystem = rootScope.TavernWhisperSystem || new TavernWhisperSystem();
export default rootScope.TavernWhisperSystem;
