import assert from 'node:assert/strict';
import { AdventurerGuildCareerPathSystem } from '../../src/systems/guild_contract_generator.js';
import { HousePoliticsAndAsymmetryEngine } from '../../src/systems/house_politics.js';
import { HousePersonalStoriesEngine } from '../../src/systems/house_stories.js';
import { TerminusFortressSiegeEngine } from '../../src/systems/terminus_td.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;
rootScope.EventBus = {
    _handlers: new Map(),
    on(evt, fn) {
        if (!this._handlers.has(evt)) this._handlers.set(evt, []);
        this._handlers.get(evt).push(fn);
    },
    emit(evt, payload) {
        for (const fn of (this._handlers.get(evt) || [])) fn(payload);
    }
};
rootScope.EngineParams = { worldDay: 14, worldEpoch: 1 };

console.log('=== [VERIFY] ADVENTURERS GUILD ANIME TROPES, BAD DEALS, 19-HOUSE INTRIGUE, TERMINUS 300-ELITE SIEGE & HIRED-HELP ASYMMETRY ===');

const politics = new HousePoliticsAndAsymmetryEngine();
const terminusSiege = new TerminusFortressSiegeEngine();
const houseStories = new HousePersonalStoriesEngine({ politics, terminusSiege });
const guildCareer = new AdventurerGuildCareerPathSystem({ housePolitics: politics });

rootScope.HousePoliticsAndAsymmetryEngine = politics;
rootScope.TerminusFortressSiegeEngine = terminusSiege;
rootScope.HousePersonalStoriesEngine = houseStories;
rootScope.AdventurerGuildCareerPathSystem = guildCareer;

// 1. Adventurers Guild Career Path & Classic Anime Quest Tropes
assert.equal(guildCareer.getCurrentGuildRank().id, 'COPPER_INITIATE');
const trope1 = guildCareer.issueAnimeTropeQuest('SLAY_THE_CULL_CHUTE_BEAST');
const trope2 = guildCareer.issueAnimeTropeQuest('GUILD_RANK_PROMOTION_TRIAL');
guildCareer.completeAnimeTropeQuest(trope1.questId);
const promoRes = guildCareer.completeAnimeTropeQuest(trope2.questId);
assert.equal(promoRes.ok, true);
assert.equal(promoRes.promoted, true);
assert.equal(promoRes.rankAfter.id, 'IRONBARK_DELVER');
console.log(`[1] Adventurers Guild Career Path & Anime Trope Promotion (${promoRes.rankBefore.title} -> ${promoRes.rankAfter.title}) Verified.`);

// 2. Hidden "Bad Deal" Quest Mints 5-Property Fact Dossier
const hiddenBad = guildCareer.issueHiddenBadDealQuest('House Dusken');
assert.equal(hiddenBad.isHiddenBadDeal, true);
const hiddenRes = guildCareer.resolveHiddenBadDealQuest(hiddenBad.questId, { exposeDeception: true });
assert.equal(hiddenRes.ok, true);
assert.ok(hiddenRes.factDossierMinted.source && hiddenRes.factDossierMinted.risk);
console.log('[2] Hidden "Bad Deal" Contract Trap & 5-Property Fact Dossier Minting Verified.');

// 3. House Stories Gated Before Backing Leader; ONLY Blatant Bad Deals Grant Outside Favor
const prematureStory = houseStories.triggerOrAdvanceHouseStory('House Dusken');
assert.equal(prematureStory.ok, false);
assert.equal(prematureStory.gatedByInterconnectedLeaderStoryRequirement, true);

const normalFavorAttempt = politics.attemptOutsideStoryFavorGain('House Grim', 25, 'NORMAL_QUEST');
assert.equal(normalFavorAttempt.ok, false);

const blatant1 = guildCareer.issueBlatantBadDealLoyaltyTest('House Grim');
assert.ok(blatant1.payoutToRiskRatio < 0.10);
guildCareer.completeBlatantBadDealLoyaltyTest(blatant1.questId);

const blatant2 = guildCareer.issueBlatantBadDealLoyaltyTest('House Grim');
const bRes2 = guildCareer.completeBlatantBadDealLoyaltyTest(blatant2.questId);
assert.equal(bRes2.favorResult.newFavor, 50);
assert.equal(bRes2.favorResult.unlockedFirstLeaderBacking, true);
console.log(`[3] Blatant Bad Deal Loyalty Tests (Payout/Risk Ratio: ${blatant1.payoutToRiskRatio}) as Exclusive Outside-Story Favor Path Verified.`);

// 4. Backing First House Leader, Playing Aristocratic Intrigue & Flip-Flopping Allegiances
const backGrim = politics.backHouseLeaderAndStartInterconnectedStory('House Grim');
assert.equal(backGrim.ok, true);
assert.equal(politics.hasStartedInterconnectedLeaderStory, true);

const grimStory = houseStories.triggerOrAdvanceHouseStory('House Grim');
assert.equal(grimStory.ok, true);
assert.equal(grimStory.genre, 'HIGH_ARISTOCRATIC_INTRIGUE');

const duskenStory = houseStories.triggerOrAdvanceHouseStory('House Dusken');
assert.equal(duskenStory.ok, true);
assert.equal(duskenStory.flippedAllegiance, true);
assert.equal(politics.activeBackedHouseId, 'House Dusken');
console.log('[4] 19-House Self-Contained High Aristocratic Intrigue & Mid-Campaign Allegiance Flip-Flopping Verified.');

// 5. Flip-Flopping to House Terminus: 300-Elite Mountain Pass Fortress Siege & Pale Sovereign Glimpse
let lastImp = 1.0;
let finalStep = null;
for (let wave = 1; wave <= 5; wave++) {
    finalStep = houseStories.triggerOrAdvanceHouseStory('House Terminus');
    assert.equal(finalStep.ok, true);
    assert.equal(finalStep.genre, 'SHADOW_OF_WAR_FORTRESS_DEFENSE');
    const sw = finalStep.siegeWaveResult;
    assert.equal(sw.moreImpossibleThanPrevious, true);
    assert.ok(sw.impossibilityMultiplier > lastImp);
    lastImp = sw.impossibilityMultiplier;
}
assert.equal(finalStep.siegeWaveResult.paleSovereignGlimpseTriggered, true);
assert.ok(finalStep.siegeWaveResult.paleSovereignGlimpseManifest.entitySeen.includes('Pale Sovereign'));
console.log(`[5] House Terminus 300-Elite Fortress Siege (Wave 1 -> Wave 5 Escalating Impossibility: ${lastImp}x) & First Glimpse of the Pale Sovereign Verified.`);

// 6. Flagship ("Hired Help") vs. Mobile ("Over-Privileged Commander") Asymmetry
const flagshipProfile = politics.getRuntimePerspectiveProfile('FLAGSHIP_3D');
const mobileProfile = politics.getRuntimePerspectiveProfile('MOBILE_LEDGER');
assert.equal(flagshipProfile.playerRoleIdentity, 'EXPENDABLE_HIRED_HELP');
assert.equal(flagshipProfile.canViewGlobal19HouseWarBoard, false);
assert.equal(mobileProfile.playerRoleIdentity, 'OVER_PRIVILEGED_COMMANDER_TERMINAL');
assert.equal(mobileProfile.canViewGlobal19HouseWarBoard, true);
console.log('[6] Flagship 3D ("Expendable Hired Help") vs. Mobile General Ledger ("Over-Privileged Commander") Asymmetry Verified.');
console.log('=== ALL GUILD TROPES, BAD DEALS, 19-HOUSE INTRIGUE, TERMINUS 300 SIEGE & ASYMMETRY CHECKS PASSED (100%) ===');

