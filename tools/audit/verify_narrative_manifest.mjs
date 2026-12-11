import assert from 'node:assert/strict';
import GraphEngine, { PACKET_ALIGNMENT } from '../../src/systems/graph_engine.js';
import NarrativeManifestEngine, {
    PACKET_TYPES,
    CLAIM_STATES,
    createFactPacket,
    propagatePacketAlongEdge,
    calibrateFactPacket,
    toRealityVaultFact
} from '../../src/systems/narrative_manifest.js';
import MobileNarrativeManifestEngine from '../../ledger-mobile/src/systems/narrative_manifest.js';

function verifyManifestSuite(engine, label) {
    // 1. Canonical 5-property FactPacket schema & carrier/passive classification
    const tradePkt = createFactPacket({
        packetType: 'TRADE_INTELLIGENCE',
        originNodeId: 14, // Iron Retort / Shadowfen
        targetNodeId: 0,  // The Capital
        originHouse: 'House Shadowfen',
        targetHouse: 'House Aethel',
        title: 'Pre-Fuel Matrix Shipment Ledger',
        source: 'Shadowfen Retort Ledger #44',
        owner: 'House Shadowfen',
        valueFuel: 18,
        valueRes: 12,
        coinValue: 60,
        commodity: 'pre_fuel_matrix',
        costPaid: '18h Sluice Escort',
        riskDesc: 'Reveals Shadowfen still pressure.',
        seed: 77101
    });

    assert.equal(tradePkt.alignment, PACKET_ALIGNMENT.ORDERLY);
    assert.equal(tradePkt.carrierBound, true);
    assert.equal(tradePkt.allowPassiveDiffusion, false);
    assert.equal(tradePkt.claimState, CLAIM_STATES.VERIFIED);
    assert.ok(tradePkt.payload.source && tradePkt.payload.owner && tradePkt.payload.value && tradePkt.payload.cost && tradePkt.payload.risk);

    // 2. Deterministic seed-based propagation across GraphEngine shortest path
    GraphEngine.setNodeTaint('iron_retort', 0.85);
    const path = GraphEngine.getShortestPath('iron_retort', 'capital_aethelgard', { alignment: PACKET_ALIGNMENT.ORDERLY });
    const deliveredA = engine.propagateAlongPath(tradePkt, path, { day: 3, hour: 10 });
    const deliveredB = engine.propagateAlongPath(tradePkt, path, { day: 3, hour: 10 });

    assert.deepEqual(deliveredA.payload, deliveredB.payload, `${label}: propagation must be 100% deterministic for fixed seed`);
    assert.equal(deliveredA.hops, path.hops);
    assert.equal(deliveredA.currentNodeId, 0);
    assert.ok(deliveredA.distortionScore > 0.14, `${label}: ORDERLY packet should accumulate VoidTaint distortion`);
    assert.notEqual(deliveredA.claimState, CLAIM_STATES.VERIFIED, `${label}: tainted transit must degrade claimState`);
    assert.equal(deliveredA.calibrationRequired, true, `${label}: distorted packet must require TruthRecovery calibration`);

    // 3. Asymmetric HERESY amplification & semantic mutation (never deletes fields)
    const rumorPkt = createFactPacket({
        packetType: 'OMEN_HERESY',
        originNodeId: 15, // Blighted Watch
        targetNodeId: 0,
        originHouse: 'House Blightwatch',
        targetHouse: 'House Blightwatch',
        title: 'Anchor Brazier Flicker at Watchtower IV',
        source: 'Night Watch Whisper',
        owner: 'Blighted Commons',
        valueFuel: 10,
        valueRes: 12,
        coinValue: 20,
        seed: 88202
    });
    assert.equal(rumorPkt.alignment, PACKET_ALIGNMENT.HERESY);
    assert.equal(rumorPkt.allowPassiveDiffusion, true);

    const heresyPath = GraphEngine.getShortestPath('blighted_watch', 'capital_aethelgard', { alignment: PACKET_ALIGNMENT.HERESY });
    const mutated = engine.propagateAlongPath(rumorPkt, heresyPath, { day: 4, hour: 18 });
    assert.equal(mutated.missingFields.length, 0, `${label}: HERESY rumors mutate claims rather than deleting Manifesto fields`);
    assert.ok(mutated.mutationScore > 0.25, `${label}: HERESY rumors must gain mutationScore along tainted edges`);
    assert.ok(mutated.payload.value.fuel > rumorPkt.payload.value.fuel, `${label}: HERESY rumors amplify perceived magnitude`);
    assert.ok(mutated.mutations.length >= 1, `${label}: expected semantic mutation entry`);

    // 4. TruthRecoveryObservatory calibration restores redacted fields with verified split-tally
    const calRes = calibrateFactPacket(deliveredA, { verified: true });
    assert.equal(calRes.calibrated, true);
    assert.equal(calRes.packet.claimState, CLAIM_STATES.VERIFIED);
    assert.equal(calRes.packet.missingFields.length, 0);
    assert.equal(calRes.packet.payload.source, tradePkt.canonicalSnapshot.source);

    const forgedRes = calibrateFactPacket(deliveredA, { verified: false, forgeryDetected: true });
    assert.equal(forgedRes.calibrated, false);
    assert.equal(forgedRes.packet.claimState, CLAIM_STATES.CORRUPTED);

    // 5. RealityEditorVault conversion check (5-property Dossier parity)
    const vaultFact = toRealityVaultFact(calRes.packet);
    assert.ok(vaultFact.title && vaultFact.source && vaultFact.owner && vaultFact.costPaid && vaultFact.riskDesc);
    assert.equal(vaultFact.packetId, deliveredA.id);

    GraphEngine.setNodeTaint('iron_retort', 0.38);
}

verifyManifestSuite(NarrativeManifestEngine, 'Desktop NarrativeManifestEngine');
verifyManifestSuite(MobileNarrativeManifestEngine, 'Mobile NarrativeManifestEngine');

console.log('✅ NarrativeManifestEngine & FactPacket (Step 2) verified across Desktop & ledger-mobile:');
console.log(`   - Packet Types: ${Object.keys(PACKET_TYPES).join(', ')}`);
console.log('   - Verified 5-property FactPacket schema, deterministic seeded distortion, HERESY claim mutation, split-tally calibration, and RealityEditorVault conversion.');
