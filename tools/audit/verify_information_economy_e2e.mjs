import assert from 'node:assert/strict';
import GraphEngine, { PACKET_ALIGNMENT } from '../../src/systems/graph_engine.js';
import { CLAIM_STATES } from '../../src/systems/narrative_manifest.js';
import { CaravanLogisticsEngine } from '../../src/systems/caravan_engine.js';
import { CareerBoardSystem } from '../../src/systems/career_board.js';
import truthRecoveryObservatory from '../../src/systems/truth_recovery_observatory.js';

// Reset test instances cleanly
GraphEngine.setNodeTaint('iron_retort', 0.85);
const caravanEngine = new CaravanLogisticsEngine();
caravanEngine.ensureInitialized();

// 1. Dispatch a hard FACT_DOSSIER along the tainted Shadowfen -> Capital corridor
const shadowfenCaravan = caravanEngine.caravans.find(c => c.originId === 14 && c.destId === 0);
assert.ok(shadowfenCaravan, 'Expected Shadowfen -> Capital caravan');
shadowfenCaravan.directionSign = 1;
shadowfenCaravan.progress = 0.85;

const dispatch = caravanEngine.dispatchCarrierPacket(shadowfenCaravan.id, {
    packetType: 'FACT_DOSSIER',
    title: 'Shadowfen Still Excess Audit',
    source: 'Retort Vat Meter #9',
    owner: 'House Shadowfen',
    targetHouse: 'House Shadowfen',
    valueFuel: 18,
    valueRes: 14,
    coinValue: 60,
    commodity: 'pre_fuel_matrix',
    costPaid: '18h Escort',
    riskDesc: 'Proves unauthorized domestic barrier fuel synthesis.',
    seed: 55101
});
assert.equal(dispatch.success, true);

// Seed a heretical rumor at Blighted Watch and diffuse to neighbor
caravanEngine.seedRumorAtSettlement('blighted_watch', {
    packetType: 'OMEN_HERESY',
    title: 'Pale Sovereign Shadow Sighted at Blightwatch',
    seed: 55202
});

// 2. Advance simulation so physical caravan arrives at Capital AND passive rumor diffuses
const tickRes = caravanEngine.advanceNetworkTick(1.0);
assert.ok(tickRes.packetsDelivered.some(p => p.id === dispatch.packet.id), 'Expected Shadowfen FACT_DOSSIER delivery at Capital');

// 3. CareerBoard ingests arrived Capital packets into Guild / Chancery leads + Calibration Tasks
const boardSys = new CareerBoardSystem();
const capIngest = boardSys.ingestSettlementIntelLeads('capital_aethelgard', { caravanEngine });
assert.ok(capIngest.newLeadsCount >= 1, 'Capital Careers Board should generate actionable leads from arrived caravan packets');

const calLead = capIngest.leads.find(l => l.leadType === 'SPLIT_TALLY_CALIBRATION');
assert.ok(calLead, 'Distorted Shadowfen packet must trigger a SPLIT_TALLY_CALIBRATION lead');
assert.ok(calLead.calibrationCost >= 2, 'Calibration task must calculate non-zero cost');

// Accept the calibration lead as a trackable Guild/Chancery contract
const accepted = boardSys.acceptIntelLeadContract('capital_aethelgard', calLead.leadId, { id: 'player', name: 'Auditor Kael' });
assert.equal(accepted.ok, true);
assert.equal(accepted.contract.status, 'IN_FIELD');
assert.ok(accepted.contract.expectedProficiencyXP >= 100);

// 4. Calibrate the distorted packet in TruthRecoveryObservatory using a matching Rúnakefli split-tally
const stockTally = { id: 'tally_55101', woodGrainHash: 'wg_9981', edgeNotches: { quantity: 18 }, halvedRunesTop: 'ᛊᚺᚨᛞᛟᚹ' };
const foilTally = { id: 'tally_55101', woodGrainHash: 'wg_9981', edgeNotches: { quantity: 18 }, halvedRunesBottom: 'ᛊᚺᚨᛞᛟᚹ' };
const forgedTally = { id: 'tally_55101', woodGrainHash: 'wg_FAKE', edgeNotches: { quantity: 12 }, halvedRunesBottom: 'XXXX' };

const forgeryTest = truthRecoveryObservatory.calibratePacketWithSplitTally(dispatch.packet.id, stockTally, forgedTally);
assert.equal(forgeryTest.calibrated, false);
assert.equal(forgeryTest.reason, 'SPLIT_TALLY_FORGERY');

const calSuccess = truthRecoveryObservatory.calibratePacketWithSplitTally(dispatch.packet.id, stockTally, foilTally);
assert.equal(calSuccess.calibrated, true);
assert.equal(calSuccess.packet.claimState, CLAIM_STATES.VERIFIED);
assert.equal(calSuccess.packet.payload.source, 'Retort Vat Meter #9');

// Complete & redeem the contract at the Capital Careers Board
const fieldDone = boardSys.completeQuestObjectiveInField(accepted.contract.contractId);
assert.equal(fieldDone.ok, true);
const redeemed = boardSys.redeemCareerQuestAtMerchant(accepted.contract.contractId);
assert.equal(redeemed.ok, true);
assert.ok(redeemed.proficiencyReward.awardedXP >= 500, 'Expected 5x Career Quest Proficiency Multiplier payout');

// 5. Verify diffused HERESY rumor generates a TRUE_MASTER_SEAT_LEAD at the receiving neighbor
caravanEngine.totalHoursElapsed = caravanEngine.lastDiffusionHour + 12;
const diff = caravanEngine.stepPassiveRumorDiffusion(false);
assert.ok(diff.diffusedCount >= 1);
const neighbors = GraphEngine.getDiffusionNeighbors('blighted_watch');
const rumorNode = neighbors.find(nb => caravanEngine.getSettlementIntel(nb.neighborId).rumors.length > 0);
assert.ok(rumorNode, 'Expected neighbor with diffused rumor');
const rumorIngest = boardSys.ingestSettlementIntelLeads(rumorNode.neighborId, { caravanEngine });
assert.ok(rumorIngest.leads.some(l => l.leadType === 'TRUE_MASTER_SEAT_LEAD'), 'HERESY rumor must spawn a TRUE_MASTER_SEAT_LEAD');

GraphEngine.setNodeTaint('iron_retort', 0.38);

console.log('✅ End-to-End Information Economy (Steps 1–4) Verified:');
console.log(`   - GraphEngine -> FactPacket -> CaravanLogisticsEngine -> CareerBoardSystem -> TruthRecoveryObservatory`);
console.log(`   - Calibration cost paid: ${calSuccess.calibrationCost} | Redeemed 5x XP: ${redeemed.proficiencyReward.awardedXP} | Forgery rejected cleanly.`);
