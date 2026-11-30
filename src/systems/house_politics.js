// ============================================================================
// Dark Forest Engine - 19-House Leader Favor, Interconnected Story Gate, Flip-Flopping
// & Flagship ("Hired Help") vs. Mobile ("Omniscient Commander") Asymmetry Engine
// File: src/systems/house_politics.js
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const CANONICAL_19_NOBLE_HOUSES = [
    { houseId: 'House Aethel', leaderName: 'King Alaric', seat: 'Obsidian Citadel', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Terminus', leaderName: 'High Marshal Vane & The Council of 300', seat: "World's End Gate", storyArchetype: 'BRUTAL_FORTRESS_SIEGE_300' },
    { houseId: 'House Crow', leaderName: 'Master Corvus Crow', seat: 'The Rookery', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Dusken', leaderName: 'Baron Lysander Dusken', seat: 'Duskendale', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Thorn', leaderName: 'Marquis Silas Thorn', seat: 'Thornvale', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Wraith', leaderName: 'Countess Morwenna Wraith', seat: 'The Drowned Keep', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Mire', leaderName: 'Elder Ystrid Mire', seat: "Mire's Edge", storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Blackwood', leaderName: 'Duke Vorian Blackwood', seat: 'The Iron Slag Engine', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Hollow', leaderName: 'Baron Vance Hollow', seat: 'Hollow Creek', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Cull', leaderName: 'Baron Vargus Cull', seat: 'Cullfield', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Ashen', leaderName: 'Duke Vaeloth Ashen', seat: 'Ashen Hold', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Grim', leaderName: 'Baron Thaddeus Grim', seat: 'Grimsby', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Gloom', leaderName: 'Baron Malazar Gloom', seat: 'Gloomhaven', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Bleak', leaderName: 'Baron Malacor Bleak', seat: 'Bleakmire', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Shadowfen', leaderName: 'Viscount Severin Shadowfen', seat: 'The Iron Retort', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Blightwatch', leaderName: 'Ranger General Torin Graves', seat: 'The Scorched Bastion', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Oakheart', leaderName: 'Baron Kaelen Oakheart', seat: 'Oakhaven', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Gallows', leaderName: 'Baroness Isolde Gallows', seat: 'Gallows Hill', storyArchetype: 'ARISTOCRATIC_INTRIGUE' },
    { houseId: 'House Widow', leaderName: 'Duchess Genevieve Widow', seat: "Widow's Web", storyArchetype: 'ARISTOCRATIC_INTRIGUE' }
];

export const FAVOR_THRESHOLD_FOR_FIRST_LEADER_STORY = 50;

export class HousePoliticsAndAsymmetryEngine {
    constructor() {
        this.houseFavor = new Map();
        this.activeBackedHouseId = null;
        this.hasStartedInterconnectedLeaderStory = false;
        this.allegianceFlipFlopHistory = [];

        for (const h of CANONICAL_19_NOBLE_HOUSES) {
            this.houseFavor.set(h.houseId, 0);
        }
    }

    attemptOutsideStoryFavorGain(houseId, amount, source = 'NORMAL_QUEST') {
        if (source !== 'BLATANT_BAD_DEAL_LOYALTY_TEST' && source !== 'PERSONAL_HOUSE_STORY') {
            return {
                ok: false,
                favorAdded: 0,
                currentFavor: this.houseFavor.get(houseId) || 0,
                reason: `House Leaders ignore routine mercenaries. Outside of their personal stories, ONLY completing a Blatant Bad Deal Loyalty Test can earn ${houseId}'s personal favor.`
            };
        }
        return this.grantFavorFromBlatantBadDeal(houseId, amount);
    }

    grantFavorFromBlatantBadDeal(houseId, amount = 25, questId = null) {
        if (!this.houseFavor.has(houseId)) {
            return { ok: false, reason: `Unknown Noble House "${houseId}".` };
        }
        const prev = this.houseFavor.get(houseId) || 0;
        const next = Math.min(100, prev + Math.max(1, Number(amount) || 25));
        this.houseFavor.set(houseId, next);

        return {
            ok: true,
            houseId,
            previousFavor: prev,
            newFavor: next,
            questId,
            unlockedFirstLeaderBacking: next >= FAVOR_THRESHOLD_FOR_FIRST_LEADER_STORY
        };
    }

    backHouseLeaderAndStartInterconnectedStory(houseId) {
        if (!this.houseFavor.has(houseId)) {
            return { ok: false, reason: `Unknown Noble House "${houseId}".` };
        }

        const currentFavor = this.houseFavor.get(houseId) || 0;
        if (!this.hasStartedInterconnectedLeaderStory && currentFavor < FAVOR_THRESHOLD_FOR_FIRST_LEADER_STORY) {
            return {
                ok: false,
                reason: `Cannot start ${houseId}'s personal story yet (Favor: ${currentFavor}/${FAVOR_THRESHOLD_FOR_FIRST_LEADER_STORY}). Complete Blatant Bad Deal Loyalty Tests to earn your first House Leader's backing.`
            };
        }

        const previousBacked = this.activeBackedHouseId;
        const isFlipFlop = Boolean(previousBacked && previousBacked !== houseId);

        if (isFlipFlop) {
            const oldFavor = this.houseFavor.get(previousBacked) || 0;
            this.houseFavor.set(previousBacked, Math.floor(oldFavor * 0.6));
            this.allegianceFlipFlopHistory.push({
                fromHouseId: previousBacked,
                toHouseId: houseId,
                day: rootScope.EngineParams?.worldDay || 1
            });
        }

        this.activeBackedHouseId = houseId;
        this.hasStartedInterconnectedLeaderStory = true;

        return {
            ok: true,
            activeBackedHouseId: this.activeBackedHouseId,
            hasStartedInterconnectedLeaderStory: this.hasStartedInterconnectedLeaderStory,
            flippedFromHouseId: isFlipFlop ? previousBacked : null,
            totalFlipFlops: this.allegianceFlipFlopHistory.length
        };
    }

    flipFlopAllegianceToHouse(newHouseId) {
        if (!this.hasStartedInterconnectedLeaderStory) {
            return {
                ok: false,
                reason: 'You must first start an interconnected House Leader story before you can flip-flop between rival House Leaders.'
            };
        }
        return this.backHouseLeaderAndStartInterconnectedStory(newHouseId);
    }

    canTriggerHousePersonalStory(houseId) {
        if (!this.hasStartedInterconnectedLeaderStory || !this.activeBackedHouseId) {
            return {
                allowed: false,
                reason: `House Personal Story Gated: You must first earn a House Leader's backing (via Blatant Bad Deal quests) and start an interconnected House Leader story before ${houseId}'s story can trigger.`
            };
        }
        return {
            allowed: true,
            activeBackedHouseId: this.activeBackedHouseId,
            targetHouseId: houseId
        };
    }

    getRuntimePerspectiveProfile(runtimeMode = 'FLAGSHIP_3D') {
        if (runtimeMode === 'MOBILE_LEDGER') {
            return {
                runtimeMode: 'MOBILE_LEDGER',
                playerRoleIdentity: 'OVER_PRIVILEGED_COMMANDER_TERMINAL',
                description: 'The Mobile General Ledger grants far more systemic information and macro-control than a mortal hired hand should actually have.',
                canViewGlobal19HouseWarBoard: true,
                canViewAllHiddenHouseFavorAndIntrigueWebs: true,
                canIssueMacroFactionDirectives: true,
                canExecuteRealityEditorGlobalBroadcasts: true
            };
        }

        return {
            runtimeMode: 'FLAGSHIP_3D',
            playerRoleIdentity: 'EXPENDABLE_HIRED_HELP',
            description: 'In the Flagship 3D game, you are just some hired help on the ground—privy only to your immediate contract, tavern whispers, and personal Log Book.',
            canViewGlobal19HouseWarBoard: false,
            canViewAllHiddenHouseFavorAndIntrigueWebs: false,
            canIssueMacroFactionDirectives: false,
            canExecuteRealityEditorGlobalBroadcasts: false,
            allowedGroundViews: ['LOCAL_TAVERN_WHISPERS', 'VILLAGE_CAREERS_BOARD', 'PERSONAL_LOG_BOOK', 'FOCUS_MODE_PULSE']
        };
    }
}

rootScope.HousePoliticsAndAsymmetryEngine = rootScope.HousePoliticsAndAsymmetryEngine || new HousePoliticsAndAsymmetryEngine();
export default rootScope.HousePoliticsAndAsymmetryEngine;
