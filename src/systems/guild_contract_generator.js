// ============================================================================
// Dark Forest Engine - Adventurers Guild Career Path, Anime Tropes & Bad Deal Quests
// File: src/systems/guild_contract_generator.js
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const ADVENTURER_GUILD_RANKS = [
    { rankIndex: 1, id: 'COPPER_INITIATE', title: 'Copper-Plate Initiate', minXP: 0 },
    { rankIndex: 2, id: 'IRONBARK_DELVER', title: 'Ironbark Delver', minXP: 250 },
    { rankIndex: 3, id: 'GLOOM_GLASS_VANGUARD', title: 'Gloom-Glass Vanguard', minXP: 750 },
    { rankIndex: 4, id: 'BASALT_SOVEREIGN_STALKER', title: 'Basalt Sovereign-Stalker', minXP: 1600 },
    { rankIndex: 5, id: 'OBSIDIAN_HORIZON_LEGEND', title: 'Obsidian Horizon Legend', minXP: 3000 }
];

export const ANIME_GUILD_TROPE_CATALOG = {
    SLAY_THE_CULL_CHUTE_BEAST: {
        tropeId: 'SLAY_THE_CULL_CHUTE_BEAST',
        animeTropeArchetype: 'SUBJUGATE_THE_GIANT_BOSS_MONSTER',
        title: 'Emergency Subjugation: The Mutated Slag-Weevil King of Sector (9,4)',
        description: 'A colossal, carapace-armored Slag-Weevil King broke out of a collapsed deep-crust shaft and is terrorizing local gatherers. Subjugate it and bring back its adrenal core!',
        hazardRating: 55,
        rewardResources: { ironbark_dust: 16, barrier_fuel: 10 },
        guildXP: 140
    },
    ESCORT_THE_ARROGANT_SCION: {
        tropeId: 'ESCORT_THE_ARROGANT_SCION',
        animeTropeArchetype: 'ESCORT_THE_HAUGHTY_NOBLE_VIP',
        title: 'VIP Escort: Guard the Arrogant Noble Scion Through Mist-Hound Territory',
        description: 'A pampered minor scion insists on inspecting a frontier stilt-estate during peak mist-hound hunting hours. Keep them breathing despite their loud complaints.',
        hazardRating: 48,
        rewardResources: { siphon_resin: 14, barrier_fuel: 8 },
        guildXP: 120
    },
    HARVEST_THE_MIDNIGHT_SPORE: {
        tropeId: 'HARVEST_THE_MIDNIGHT_SPORE',
        animeTropeArchetype: 'RARE_HERB_GATHERING_IN_LETHAL_BIOME',
        title: 'Rare Reagent Fetch: Bioluminescent Pale Cap Spores from the Titan Graves',
        description: 'Collect 5 unblemished Pale Cap mushroom caps blooming on prehistoric titan ribs before dawn breaks.',
        hazardRating: 42,
        rewardResources: { pale_cap_extract: 18, ironbark_dust: 8 },
        guildXP: 110
    },
    DUNGEON_RELIC_DELVE: {
        tropeId: 'DUNGEON_RELIC_DELVE',
        animeTropeArchetype: 'ANCIENT_LABYRINTH_DUNGEON_CRAWL',
        title: 'Abyssal Labyrinth Delve: Clear the Sunken Pre-Fracture Runic Vault',
        description: 'Descend into a non-Euclidean basalt ruin exposed by the last Shift, disarm its runic wards, and extract the intact Basalt Tablet.',
        hazardRating: 68,
        rewardResources: { basalt_tablets: 20, barrier_fuel: 14 },
        guildXP: 200
    },
    GUILD_RANK_PROMOTION_TRIAL: {
        tropeId: 'GUILD_RANK_PROMOTION_TRIAL',
        animeTropeArchetype: 'GUILD_EXAMINER_TOURNAMENT_CRUCIBLE',
        title: 'Guild Rank-Up Promotion Exam: Live Crucible Against the Guild Veteran',
        description: 'Face the scarred Guild Examiner in a live weapons-and-focus crucible to prove you are worthy of advancing to the next Adventurers Guild plate.',
        hazardRating: 60,
        rewardResources: { ironbark_dust: 12, basalt_tablets: 10 },
        guildXP: 250
    }
};

export class AdventurerGuildCareerPathSystem {
    constructor(options = {}) {
        this.housePolitics = options.housePolitics || rootScope.HousePoliticsAndAsymmetryEngine || null;
        this.guildXP = 0;
        this.activeGuildQuests = new Map();
        this._nextQuestId = 1;
    }

    getCurrentGuildRank() {
        let current = ADVENTURER_GUILD_RANKS[0];
        for (const r of ADVENTURER_GUILD_RANKS) {
            if (this.guildXP >= r.minXP) current = r;
        }
        return { ...current, currentGuildXP: this.guildXP };
    }

    issueAnimeTropeQuest(tropeId = 'SLAY_THE_CULL_CHUTE_BEAST') {
        const spec = ANIME_GUILD_TROPE_CATALOG[tropeId] || ANIME_GUILD_TROPE_CATALOG.SLAY_THE_CULL_CHUTE_BEAST;
        const questId = `guild_anime_${this._nextQuestId++}`;
        const quest = {
            questId,
            contractCategory: 'ANIME_TROPE_CONTRACT',
            ...spec,
            status: 'OPEN'
        };
        this.activeGuildQuests.set(questId, quest);
        return quest;
    }

    completeAnimeTropeQuest(questId) {
        const quest = this.activeGuildQuests.get(questId);
        if (!quest || quest.contractCategory !== 'ANIME_TROPE_CONTRACT') {
            return { ok: false, reason: `Anime trope quest "${questId}" not found.` };
        }
        quest.status = 'COMPLETED';
        const rankBefore = this.getCurrentGuildRank();
        this.guildXP += quest.guildXP;
        const rankAfter = this.getCurrentGuildRank();

        return {
            ok: true,
            quest,
            guildXPAwarded: quest.guildXP,
            rankBefore,
            rankAfter,
            promoted: rankAfter.rankIndex > rankBefore.rankIndex
        };
    }

    issueHiddenBadDealQuest(sponsorHouseId = 'House Dusken') {
        const questId = `guild_hidden_bad_deal_${this._nextQuestId++}`;
        const quest = {
            questId,
            contractCategory: 'HIDDEN_BAD_DEAL_CONTRACT',
            sponsorHouseId,
            title: `High-Bounty Escort & Delivery: Sealed Silk-Cask for ${sponsorHouseId}`,
            advertisedPayout: { barrier_fuel: 30, ironbark_dust: 25 },
            advertisedHazard: 25,
            isHiddenBadDeal: true,
            hiddenTwistRevealed: false,
            _hiddenTrapPayload: {
                actualHazard: 88,
                trueNature: `The sealed cask contains stolen Brood-Mother pheromones meant to lure a rival caravan ambush onto your squad so ${sponsorHouseId} can claim insurance salvage!`,
                mintsFactDossier: true
            },
            status: 'OPEN'
        };
        Object.defineProperty(quest, '_hiddenTrapPayload', { enumerable: false });
        this.activeGuildQuests.set(questId, quest);
        return quest;
    }

    resolveHiddenBadDealQuest(questId, { exposeDeception = true } = {}) {
        const quest = this.activeGuildQuests.get(questId);
        if (!quest || quest.contractCategory !== 'HIDDEN_BAD_DEAL_CONTRACT') {
            return { ok: false, reason: `Hidden Bad Deal quest "${questId}" not found.` };
        }

        quest.hiddenTwistRevealed = true;
        quest.status = 'COMPLETED';
        this.guildXP += 180;

        const factDossier = exposeDeception ? {
            id: `fact_bad_deal_${quest.questId}`,
            title: `Exposed Guild Contract Trap: ${quest.sponsorHouseId} Pheromone Setup`,
            source: { discovererName: 'Adventurer Vanguard', credibility: 0.88 },
            owner: { holderName: 'Player Log Book', exclusivity: 'PRIVATE' },
            value: { significance: 82, truthScore: 0.94 },
            cost: { hazardEndured: quest._hiddenTrapPayload.actualHazard },
            risk: { consequenceIfPublished: `Exposes ${quest.sponsorHouseId} for using the Adventurers Guild as expendable bait.` }
        } : null;

        return {
            ok: true,
            quest,
            twistRevealed: quest._hiddenTrapPayload.trueNature,
            factDossierMinted: factDossier
        };
    }

    issueBlatantBadDealLoyaltyTest(houseId = 'House Grim') {
        const questId = `guild_blatant_bad_deal_${this._nextQuestId++}`;
        const quest = {
            questId,
            contractCategory: 'BLATANT_BAD_DEAL_LOYALTY_TEST',
            houseId,
            title: `Blatant Bad Deal (${houseId} Loyalty Test): Bare-Handed Slag-Tether Retrieval in Active Rift`,
            description: `An insultingly underpaid suicide contract posted by ${houseId}'s factor. The material reward is practically nothing (1 Ration & 2 Ironbark Dust) against a Hazard-96 death zone—only a fool or someone desperate to earn ${houseId}'s personal favor would take this.`,
            hazardRating: 96,
            meagerMaterialReward: { rations: 1, ironbark_dust: 2 },
            materialPayoutValue: 5,
            payoutToRiskRatio: Number((5 / 96).toFixed(4)),
            houseLeaderFavorReward: 25,
            status: 'OPEN'
        };
        this.activeGuildQuests.set(questId, quest);
        return quest;
    }

    completeBlatantBadDealLoyaltyTest(questId) {
        const quest = this.activeGuildQuests.get(questId);
        if (!quest || quest.contractCategory !== 'BLATANT_BAD_DEAL_LOYALTY_TEST') {
            return { ok: false, reason: `Blatant Bad Deal quest "${questId}" not found.` };
        }

        quest.status = 'COMPLETED';
        this.guildXP += 150;

        const politics = this.housePolitics || rootScope.HousePoliticsAndAsymmetryEngine;
        let favorResult = null;
        if (politics && typeof politics.grantFavorFromBlatantBadDeal === 'function') {
            favorResult = politics.grantFavorFromBlatantBadDeal(quest.houseId, quest.houseLeaderFavorReward, quest.questId);
        }

        return {
            ok: true,
            quest,
            payoutToRiskRatio: quest.payoutToRiskRatio,
            favorResult
        };
    }
}

rootScope.AdventurerGuildCareerPathSystem = rootScope.AdventurerGuildCareerPathSystem || new AdventurerGuildCareerPathSystem();
export default rootScope.AdventurerGuildCareerPathSystem;
