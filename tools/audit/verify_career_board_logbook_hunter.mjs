import assert from 'node:assert/strict';
import CareerManager, { CAREER_QUEST_PROFICIENCY_MULTIPLIER } from '../../src/systems/careers.js';
import { LogBookSystem } from '../../src/systems/log_book.js';
import { CareerBoardSystem } from '../../src/systems/career_board.js';
import { ContractHunterSystem } from '../../src/systems/contract_hunter.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

rootScope.EventBus = {
    _handlers: new Map(),
    on(evt, fn) {
        if (!this._handlers.has(evt)) this._handlers.set(evt, []);
        this._handlers.get(evt).push(fn);
    },
    emit(evt, payload) {
        const list = this._handlers.get(evt) || [];
        for (const fn of list) fn(payload);
    }
};

rootScope.EngineParams = { worldDay: 9, worldEpoch: 1 };

console.log('=== [VERIFY] VILLAGE CAREERS BOARD, LOG BOOK, 5X PROFICIENCY & CONTRACT HUNTER ===');

CareerManager.init();
const logBook = new LogBookSystem();
const careerBoard = new CareerBoardSystem({ careerManager: CareerManager, logBook });
const hunterSystem = new ContractHunterSystem({ logBook });

rootScope.LogBookSystem = logBook;
rootScope.CareerBoardSystem = careerBoard;
rootScope.ContractHunterSystem = hunterSystem;

// 1. Verify Village Careers Board & Direction to Career Merchant Liaison
const board = careerBoard.ensureVillageCareerBoard('village_oakhaven', 'Oakhaven');
assert.ok(board.availableCareers.includes('alchemist') && board.availableCareers.includes('blacksmith'));

const player = { id: 'player_1', name: 'Rowan', hp: 100, martial: 24, survival: 20 };
const pickRes = careerBoard.selectCareerOnBoard('village_oakhaven', 'alchemist', player, 'Oakhaven');
assert.equal(pickRes.ok, true);
assert.equal(pickRes.directedToMerchant.careerId, 'alchemist');

const reminderAfterBoard = logBook.getLastTaskReminder();
assert.ok(reminderAfterBoard);
assert.equal(reminderAfterBoard.status, 'DIRECTED_TO_MERCHANT');
assert.ok(reminderAfterBoard.whatYouWereTaskedWithLast.includes(pickRes.directedToMerchant.merchantName));
assert.ok(reminderAfterBoard.adviceOnHowToHandleIt.length >= 1);
console.log(`[1] Village Careers Board Selection & Merchant Liaison Routing (${pickRes.directedToMerchant.merchantName}) Verified.`);

// 2. Scenario A: Accept Quest -> Hunter Stalks -> Complete Objective -> Hunter Ambushes -> Player Wins & Redeems for 5x Proficiency
const acceptRes1 = careerBoard.acceptCareerQuestFromMerchant('village_oakhaven', 'alchemist', player, 'Sector (4,6)');
assert.equal(acceptRes1.ok, true);
const contract1 = acceptRes1.contract;

const reminderInField = logBook.getLastTaskReminder();
assert.equal(reminderInField.entryId, contract1.contractId);
assert.equal(reminderInField.status, 'IN_FIELD');
assert.ok(reminderInField.whatYouWereTaskedWithLast.includes(contract1.targetItemDisplayName));
assert.ok(reminderInField.adviceOnHowToHandleIt.some(a => a.includes('Gloom-Glass')));

const hunter1 = hunterSystem.activeHunters.get(contract1.contractId);
assert.ok(hunter1);
assert.equal(hunter1.state, 'WATCHING_BOARD');

const stalk1 = hunterSystem.stalkAndTrackPlayer(contract1.contractId, 'Ironbark Trail Mile 3');
assert.equal(stalk1.ok, true);
assert.equal(stalk1.state, 'STALKING_AND_TRACKING');
assert.equal(stalk1.attackingNow, false);

const prematureAmbush = hunterSystem.executeHunterAmbush(contract1.contractId, player);
assert.equal(prematureAmbush.ok, false);

const objRes1 = careerBoard.completeQuestObjectiveInField(contract1.contractId, player);
assert.equal(objRes1.ok, true);
assert.equal(contract1.hasObjectiveItem, true);
assert.equal(hunter1.state, 'AMBUSH_READY');

const ambushWin = hunterSystem.executeHunterAmbush(contract1.contractId, player, { forceOutcome: 'PLAYER_DEFEATS_HUNTER' });
assert.equal(ambushWin.ok, true);
assert.equal(ambushWin.outcome, 'PLAYER_DEFEATED_HUNTER_KEPT_CONTRACT');
assert.equal(contract1.hasContractDocument, true);
assert.equal(contract1.hasObjectiveItem, true);

const redeemRes1 = careerBoard.redeemCareerQuestAtMerchant(contract1.contractId, player);
assert.equal(redeemRes1.ok, true);
assert.equal(redeemRes1.proficiencyReward.multiplierApplied, CAREER_QUEST_PROFICIENCY_MULTIPLIER);
assert.equal(redeemRes1.proficiencyReward.multiplierApplied, 5.0);
assert.equal(redeemRes1.proficiencyReward.awardedXP, contract1.baseProficiencyXP * 5.0);
console.log(`[2] Log Book Task/Advice Tracking, Hunter Stalking, Repelled Ambush & 5x Career Proficiency Reward (${redeemRes1.proficiencyReward.awardedXP} XP = ${contract1.baseProficiencyXP} x 5) Verified.`);

// 3. Scenario B: Hunter Ambushes & Kills Player -> Steals Contract & Item and Redeems It for Themselves
const acceptRes2 = careerBoard.acceptCareerQuestFromMerchant('village_oakhaven', 'blacksmith', player, 'Sector (11,12)');
const contract2 = acceptRes2.contract;
hunterSystem.stalkAndTrackPlayer(contract2.contractId, 'Slag Ravine Approach');
careerBoard.completeQuestObjectiveInField(contract2.contractId, player);

const ambushLoss = hunterSystem.executeHunterAmbush(contract2.contractId, player, { forceOutcome: 'HUNTER_KILLS_PLAYER' });
assert.equal(ambushLoss.ok, true);
assert.equal(ambushLoss.outcome, 'HUNTER_KILLED_PLAYER_AND_REDEEMED_CONTRACT');
assert.equal(player.hp, 0);
assert.equal(ambushLoss.hunter.hasStolenContract, true);
assert.equal(ambushLoss.hunter.hasStolenItem, true);
assert.equal(ambushLoss.hunter.state, 'REDEEMED_STOLEN_CONTRACT');
assert.equal(contract2.hasContractDocument, false);
assert.equal(contract2.hasObjectiveItem, false);
assert.equal(hunterSystem.redeemedByHuntersLedger.length, 1);

const blockedRedeem = careerBoard.redeemCareerQuestAtMerchant(contract2.contractId, player);
assert.equal(blockedRedeem.ok, false);
console.log(`[3] Contract Hunter Kill, Contract + Item Theft & Self-Redemption by "${ambushLoss.hunter.name}" Verified.`);
console.log('=== ALL CAREERS BOARD, LOG BOOK, 5X PROFICIENCY & CONTRACT HUNTER CHECKS PASSED (100%) ===');
