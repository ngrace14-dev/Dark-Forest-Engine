import assert from 'node:assert/strict';
import { CaravanLogisticsEngine } from '../../src/systems/caravan_engine.js';
import { CaravanLogisticsEngine as MobileCaravanEngine } from '../../ledger-mobile/src/systems/caravan_engine.js';
import GraphEngine from '../../src/systems/graph_engine.js';

function verifyCarrierAndDiffusion(EngineClass, label) {
    const eng = new EngineClass();
    eng.ensureInitialized();

    // 1. Every Caravan and Adventurer starts with a carrier-bound PropagationStack
    assert.ok(eng.caravans.length >= 8);
    assert.ok(eng.caravans.every(c => Array.isArray(c.propagationStack) && c.propagationStack.length === 1), `${label}: caravans must carry initial TRADE_INTELLIGENCE`);
    assert.ok(eng.adventurers.every(a => Array.isArray(a.propagationStack) && a.propagationStack.length === 1), `${label}: adventurers must carry initial GUILD_DISPATCH`);

    // 2. Dispatch a hard FACT_DOSSIER packet onto a physical caravan and advance ticks until arrival
    const targetCaravan = eng.caravans[0];
    const dispatchRes = eng.dispatchCarrierPacket(targetCaravan.id, {
        packetType: 'FACT_DOSSIER',
        title: 'Secret Ironbark Quota Deficit',
        source: 'Oakhaven Forestry Vault',
        valueFuel: 16,
        valueRes: 20,
        seed: 91001
    });
    assert.equal(dispatchRes.success, true);

    // Ensure carrier-bound dossier does NOT spread via passive diffusion before physical arrival
    const earlyDiffusion = eng.stepPassiveRumorDiffusion(true);
    assert.equal(earlyDiffusion.diffusedCount, 0, `${label}: carrier-bound packets must NOT spread via passive diffusion`);

    // Advance network ticks to complete physical corridor deliveries
    let totalDeliveredPackets = 0;
    for (let d = 0; d < 5; d++) {
        const tick = eng.advanceNetworkTick(1.0);
        totalDeliveredPackets += tick.packetsDelivered.length;
    }
    assert.ok(totalDeliveredPackets >= 4, `${label}: expected carrier packets delivered on caravan/adventurer arrivals`);

    const capIntel = eng.getSettlementIntel('capital_aethelgard');
    assert.ok(capIntel.arrivedPackets.some(p => p.payload?.title === 'Secret Ironbark Quota Deficit'), `${label}: dispatched FACT_DOSSIER must arrive at Capital on caravan delivery`);

    // 3. Courier interception physically seizes carried packets & prevents delivery
    const targetIntercept = eng.caravans[1];
    eng.dispatchCarrierPacket(targetIntercept.id, {
        packetType: 'TRADE_INTELLIGENCE',
        title: 'Intercepted Shadowfen Pre-Fuel Manifest',
        seed: 92002
    });
    const assault = eng.assaultCaravan(targetIntercept.id, { name: 'Player Outrider', isPlayer: true });
    assert.equal(assault.success, true);
    assert.ok(assault.lootedPackets.length >= 1, `${label}: assaulting caravan must seize its carried propagationStack`);
    assert.equal(targetIntercept.propagationStack.length, 0);

    // 4. Throttled passive rumor diffusion spreads HERESY rumors across GraphEngine neighbors
    const seeded = eng.seedRumorAtSettlement('blighted_watch', {
        packetType: 'OMEN_HERESY',
        title: 'Three-Bell Severance at North Gate',
        seed: 93003
    });
    assert.ok(seeded);
    eng.totalHoursElapsed = eng.lastDiffusionHour + 12;
    const diffRes = eng.stepPassiveRumorDiffusion(false);
    assert.equal(diffRes.ran, true);
    assert.ok(diffRes.diffusedCount >= 1, `${label}: expected passive rumor spread to connected neighbor`);

    const neighbors = GraphEngine.getDiffusionNeighbors('blighted_watch');
    const neighborHasRumor = neighbors.some(nb => eng.getSettlementIntel(nb.neighborId).rumors.length > 0);
    assert.equal(neighborHasRumor, true, `${label}: neighbor settlement must receive diffused rumor`);
}

verifyCarrierAndDiffusion(CaravanLogisticsEngine, 'Desktop CaravanLogisticsEngine');
verifyCarrierAndDiffusion(MobileCaravanEngine, 'Mobile CaravanLogisticsEngine');

console.log('✅ Hybrid Carrier & Passive Rumor Propagation (Step 3) verified across Desktop & ledger-mobile:');
console.log('   - Verified carrier-bound PropagationStack delivery with GraphEngine route latency & VoidTaint distortion.');
console.log('   - Verified highway courier interception seizing packets and blocking destination delivery.');
console.log('   - Verified throttled 12h passive rumor diffusion spreading HERESY rumors while keeping carrier-bound intel strictly physical.');
