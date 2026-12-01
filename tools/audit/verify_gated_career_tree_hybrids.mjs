import assert from 'node:assert/strict';
import {
    GatedCareerProgressionTreeSystem,
    TIER_1_FOUNDATION_CAREERS
} from '../../src/systems/career_progression_tree.js';
import { CareerBoardSystem } from '../../src/systems/career_board.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

console.log('=== [VERIFY] GATED CAREER PROGRESSION TREE, MID-GAME DUAL-PATH HYBRIDS, HIGH GRAND PRIEST & TRUTH-GATED VOID-NAVIGATOR ===');

const careerTree = new GatedCareerProgressionTreeSystem();
rootScope.GatedCareerProgressionTreeSystem = careerTree;
const careerBoard = new CareerBoardSystem();

// 1. Verify Day 1 Gating: Only 8 Tier 1 Foundation Careers are available off rip (no 34-career overwhelm!)
const dayOneBoard = careerBoard.getGatedCareersForPlayer('village_oakhaven', {}, {});
assert.equal(dayOneBoard.unlockedStandardCareers.length, TIER_1_FOUNDATION_CAREERS.length);
assert.equal(dayOneBoard.unlockedStandardCareers.length, 8, 'Day 1 player must only see the 8 Tier 1 Foundation careers');
assert.equal(dayOneBoard.unlockedHybrids.length, 0);
console.log(`[1] Day 1 Tier 1 Foundation Career Gating (${dayOneBoard.unlockedStandardCareers.length} starter careers instead of 34) Verified.`);

// 2. Verify Mid-Game Dual-Path Hybrid Unlocks:
// - Hunter (105) + Info Broker/Thief (105) -> For-Hire Assassin -> Royal Assassin of the Crown
// - Scribe (110) + Alchemist (110) -> Runic Healer (Magic Healer Equivalent) -> Royal Apothecary-Surgeon
// - Lorekeeper (115) + Registrar (115) -> Church Priest -> High Grand Priest
const midGameStats = {
    hunter: 105,
    info_broker: 105,
    scribe: 110,
    alchemist: 110,
    lorekeeper: 115,
    registrar: 115,
    navigator: 150,
    cartographer: 150
};

const midGameCheck = careerTree.getUnlockedCareersAndHybrids(midGameStats, { hasLearnedTheTruthForThemselves: false });
const unlockedHybridIds = midGameCheck.unlockedHybrids.map(h => h.hybridId);
assert.ok(unlockedHybridIds.includes('assassin'), 'Hunter + Info Broker (Thief) must unlock Assassin hybrid');
assert.ok(unlockedHybridIds.includes('runic_healer'), 'Scribe + Alchemist must unlock Runic Healer hybrid');
assert.ok(unlockedHybridIds.includes('church_priest'), 'Lorekeeper + Registrar must unlock Church Priest hybrid');

// 3. Verify Void-Navigator Truth Gate:
// Even with 150 Navigator + 150 Cartographer, Void-Navigator MUST remain locked until the player goes and learns the truth for themselves!
assert.equal(unlockedHybridIds.includes('void_navigator'), false, 'Void-Navigator must remain locked before learning the truth for themselves');
const lockedVoidNav = midGameCheck.lockedHybrids.find(l => l.hybridId === 'void_navigator');
assert.ok(lockedVoidNav?.gatedByTruthRequirement, 'Void-Navigator must be explicitly gated by personal truth discovery');

// Now the player goes and learns the truth for themselves (witnesses Mountain Ring rotation / 6,000-year gap)
careerTree.recordPersonalTruthLearned('WITNESSED_MOUNTAIN_RING_ROTATION_AT_25_MILE_BORDER');
const afterTruthCheck = careerTree.getUnlockedCareersAndHybrids(midGameStats);
assert.ok(afterTruthCheck.unlockedHybrids.some(h => h.hybridId === 'void_navigator'), 'Void-Navigator must unlock after player learns the truth for themselves');
console.log('[2] Mid-Game Dual-Path Hybrids (Assassin, Runic Healer, Church Priest) & Truth-Gated Void-Navigator Verified.');

// 4. Verify Prestige Evolutions: For-Hire Assassin -> Royal Assassin & Church Priest -> High Grand Priest
const royalAssassin = careerTree.evolveHybridToPrestigeOffice('assassin', 85);
assert.equal(royalAssassin.ok, true);
assert.equal(royalAssassin.prestigeId, 'royal_assassin');
assert.equal(royalAssassin.prestigeTitle, 'Royal Assassin of the Crown');

const highGrandPriest = careerTree.evolveHybridToPrestigeOffice('church_priest', 90);
assert.equal(highGrandPriest.ok, true);
assert.equal(highGrandPriest.prestigeId, 'high_grand_priest');
assert.equal(highGrandPriest.deFactoChurchControl, true);
assert.equal(highGrandPriest.subjectToInstitutionalChecksAndBalances, true);

// 5. Verify High Grand Priest De Facto Church Control Under Institutional Checks & Balances
// Attempting an unsubstantiated decree without a verified Fact Dossier is vetoed by the Crown/Chancery/Houses check & balance!
const vetoedDecree = careerTree.executeHighGrandPriestChurchDecree({
    targetHouseId: 'House Dusken',
    hasVerifiedFactDossier: false,
    crownAndChanceryBalanceScore: 70
});
assert.equal(vetoedDecree.ok, false);
assert.equal(vetoedDecree.vetoedByInstitutionalChecksAndBalances, true);

// Executing a substantiated decree backed by a Fact Dossier & institutional balance succeeds!
const validDecree = careerTree.executeHighGrandPriestChurchDecree({
    targetHouseId: 'House Dusken',
    hasVerifiedFactDossier: true,
    crownAndChanceryBalanceScore: 75
});
assert.equal(validDecree.ok, true);
assert.equal(validDecree.deFactoChurchFactionControl, true);
assert.equal(validDecree.checkedAndBalancedByOtherInstitutions, true);
console.log('[3] Prestige Evolutions (Royal Assassin, High Grand Priest) & Institutional Checks and Balances Verified.');
console.log('=== ALL GATED CAREER TREE, DUAL-PATH HYBRIDS, HIGH GRAND PRIEST & VOID-NAVIGATOR CHECKS PASSED (100%) ===');
