// ============================================================================
// Dark Forest Engine - 19-House Self-Contained High Aristocratic Intrigue Stories
// File: src/systems/house_stories.js
// Implements Addendum BZ-9:
// 1. Every Noble House has its own self-contained personal story arc.
// 2. Houses 1–18 are High Aristocratic Intrigue (succession poisonings, parricide cover-ups,
//    monopoly sabotage, split-tally blackmail).
// 3. House Terminus is a brutal Shadow of War–style 300-Elite Mountain Pass Fortress Siege
//    that grows more impossible every wave until the climax reveals the Pale Sovereign.
// 4. Stories are gated from triggering unless the player has already started an interconnected
//    House Leader story backing one of the leaders (with full allegiance flip-flopping allowed).
// ============================================================================

import HousePolitics, { CANONICAL_19_NOBLE_HOUSES } from './house_politics.js';
import TerminusSiege from './terminus_td.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const HOUSE_PERSONAL_STORY_CATALOG = {
    'House Aethel': {
        houseId: 'House Aethel',
        title: 'The Crimson Vintage of the Royal Crucible',
        genre: 'HIGH_ARISTOCRATIC_INTRIGUE',
        synopsis: 'Navigate courtly poisonings and silent chamberlain purges inside the Obsidian Citadel to conceal the chained proto-wendigo beneath the throne whose bled vitae grants the Royal Spiced Wine its longevity.',
        chapters: ['The Taster’s Sudden Chill', 'The Sub-Vault Rúnakefli Audit', 'Silencing the Dissenting Seneschal']
    },
    'House Dusken': {
        houseId: 'House Dusken',
        title: 'Velvet Parricide & The Silken Pact',
        genre: 'HIGH_ARISTOCRATIC_INTRIGUE',
        synopsis: 'Baron Lysander Dusken slit his own father’s throat to seize the Velvet Keep and re-subjugate the Gloom-Weaver Brood-Mother. Intercept blackmailers and rival silk-factors before the parricide blade is exposed at court.',
        chapters: ['The Bloodied Loom-Spindle', 'Bribe at the Cullfield Meat-Sluice', 'The Brood-Mother’s Midnight Banquet']
    },
    'House Thorn': {
        houseId: 'House Thorn',
        title: 'The Purple Smoke Coup of Amber Keep',
        genre: 'HIGH_ARISTOCRATIC_INTRIGUE',
        synopsis: 'Marquis Silas Thorn rose from a lowly smoke-warden by shutting off the pacifying vents and letting giant Grave-Hound wasps slaughter the old dynasty. Outmaneuver surviving royalist heirs in a deadly masque of wax and venom.',
        chapters: ['The Sealed Signet Forgery', 'Sabotage in the Spore-Vats', 'The Masque of Unlit Vents']
    },
    'House Crow': {
        houseId: 'House Crow',
        title: 'The Insomniac’s Ledger of Decapitations',
        genre: 'HIGH_ARISTOCRATIC_INTRIGUE',
        synopsis: 'Orchestrate a three-way shadow-blink extortion war across the subterranean warrens of The Rookery for Master Corvus Crow, playing rival spymasters against each other.',
        chapters: ['The Double-Agent’s Split Tally', 'Knife in the Candle-Shadow', 'The Grand Extortion Auction']
    },
    'House Grim': {
        houseId: 'House Grim',
        title: 'The Cracked 50-Ton Link',
        genre: 'HIGH_ARISTOCRATIC_INTRIGUE',
        synopsis: 'A rival House bribed Grimsby foundrymen to cast brittle slag into a 50-ton bedrock tether chain. Unmask the aristocratic saboteur before the next Shift rips a keep into the White Void.',
        chapters: ['The Brittle Ingot Audit', 'Midnight Interrogation at the Blast-Furnace', 'The Traitor’s Chain-Trial']
    },
    'House Terminus': {
        houseId: 'House Terminus',
        title: "The 300 of World's End Gate: Impossible Fortress Siege",
        genre: 'SHADOW_OF_WAR_FORTRESS_DEFENSE',
        synopsis: "Stand alongside the 300 Elite Guardians in the narrow mountain pass fortress of World's End Gate. Every subsequent siege wave grows exponentially more impossible to hold—until the climax tears the pass open and reveals your first glimpse of the Pale Sovereign.",
        chapters: ['Wave 1: The Outer Gate Breach', 'Wave 3: The Rampart Slaughter', 'Wave 5 Climax: The Sovereign on the Ridge']
    }
};

export class HousePersonalStoriesEngine {
    constructor(options = {}) {
        this.politics = options.politics || rootScope.HousePoliticsAndAsymmetryEngine || HousePolitics;
        this.terminusSiege = options.terminusSiege || rootScope.TerminusFortressSiegeEngine || TerminusSiege;
        this.storyProgress = new Map();
        this._initAll19HouseStories();
    }

    _initAll19HouseStories() {
        for (const h of CANONICAL_19_NOBLE_HOUSES) {
            const spec = HOUSE_PERSONAL_STORY_CATALOG[h.houseId] || {
                houseId: h.houseId,
                title: `The Aristocratic Conspiracy of ${h.houseId}`,
                genre: 'HIGH_ARISTOCRATIC_INTRIGUE',
                synopsis: `Self-contained high aristocratic intrigue inside ${h.seat} under ${h.leaderName}: monopoly blackmail, dynastic succession plots, and Chancery split-tally espionage.`,
                chapters: ['Chapter I: The Emissary’s Secret', 'Chapter II: The Forged Tally', 'Chapter III: The Coup in the Gallery']
            };
            this.storyProgress.set(h.houseId, {
                ...spec,
                leaderName: h.leaderName,
                seat: h.seat,
                currentChapterIndex: 0,
                started: false,
                completed: false
            });
        }
    }

    /**
     * Triggers or advances a Noble House's self-contained personal story.
     * - Strictly gated unless the player has already started an interconnected House Leader story
     *   backing one of the leaders (with full allegiance flip-flopping allowed).
     * - For Houses 1–18: executes High Aristocratic Intrigue chapters.
     * - For House Terminus: executes the brutal Shadow of War–style 300-Elite Mountain Pass Fortress Siege.
     */
    triggerOrAdvanceHouseStory(houseId) {
        const story = this.storyProgress.get(houseId);
        if (!story) {
            return { ok: false, reason: `Unknown House "${houseId}".` };
        }

        const gateCheck = this.politics.canTriggerHousePersonalStory(houseId);
        if (!gateCheck.allowed) {
            return {
                ok: false,
                gatedByInterconnectedLeaderStoryRequirement: true,
                reason: gateCheck.reason
            };
        }

        // If the player is triggering a different House's story than their currently backed leader,
        // automatically execute an allegiance flip-flop to this House Leader!
        let flipFlopResult = null;
        if (this.politics.activeBackedHouseId !== houseId) {
            flipFlopResult = this.politics.flipFlopAllegianceToHouse(houseId);
        }

        story.started = true;

        // Special Campaign: House Terminus (Shadow of War–Style 300-Elite Fortress Siege)
        if (houseId === 'House Terminus') {
            const siegeWaveResult = this.terminusSiege.executeNextFortressSiegeWave(5);
            story.currentChapterIndex = Math.min(story.chapters.length - 1, Math.floor((siegeWaveResult.wave - 1) / 2));
            if (siegeWaveResult.paleSovereignGlimpseTriggered) {
                story.completed = true;
            }
            return {
                ok: true,
                houseId,
                genre: story.genre,
                title: story.title,
                flippedAllegiance: Boolean(flipFlopResult?.flippedFromHouseId),
                flipFlopResult,
                siegeWaveResult,
                storyRecord: story
            };
        }

        // Standard Houses 1–18: Self-Contained High Aristocratic Intrigue
        const activeChapterTitle = story.chapters[story.currentChapterIndex];
        if (story.currentChapterIndex < story.chapters.length - 1) {
            story.currentChapterIndex += 1;
        } else {
            story.completed = true;
        }

        return {
            ok: true,
            houseId,
            genre: story.genre,
            title: story.title,
            chapterPlayed: activeChapterTitle,
            flippedAllegiance: Boolean(flipFlopResult?.flippedFromHouseId),
            flipFlopResult,
            storyRecord: story
        };
    }
}

rootScope.HousePersonalStoriesEngine = rootScope.HousePersonalStoriesEngine || new HousePersonalStoriesEngine();
export default rootScope.HousePersonalStoriesEngine;
