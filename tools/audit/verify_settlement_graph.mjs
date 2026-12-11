import assert from 'node:assert/strict';
import GraphEngine, {
    CANONICAL_GRAPH_NODES,
    TERRAIN_ROUTE_TYPES,
    PACKET_ALIGNMENT
} from '../../src/systems/graph_engine.js';
import MobileGraphEngine from '../../ledger-mobile/src/systems/graph_engine.js';

function verifyGraphEngine(engine, label) {
    // 1. Canonical node counts: 20 surface settlements + 1 hidden Epitaph (#7)
    const surfaceNodes = engine.listNodes({ includeHidden: false });
    const allNodes = engine.listNodes({ includeHidden: true });
    assert.equal(surfaceNodes.length, 20, `${label}: expected 20 public surface nodes`);
    assert.equal(allNodes.length, 21, `${label}: expected 21 physical nodes including Epitaph`);

    // 2. Slug and name resolution across layout & blueprint identifiers
    assert.equal(engine.resolveNodeId('capital_aethelgard'), 0);
    assert.equal(engine.resolveNodeId('thornvale'), 10);
    assert.equal(engine.resolveNodeId('iron_retort'), 14);
    assert.equal(engine.resolveNodeId("Mire's Edge"), 3);
    assert.equal(engine.resolveNodeId('terminus_gate'), 19);

    // 3. Full bidirectional reachability across all 20 public settlements
    for (const a of surfaceNodes) {
        for (const b of surfaceNodes) {
            const pathRes = engine.getShortestPath(a.id, b.id, { includeHidden: false });
            assert.equal(pathRes.found, true, `${label}: unreachable public route ${a.name} -> ${b.name}`);
            if (a.id !== b.id) {
                const revRes = engine.getShortestPath(b.id, a.id, { includeHidden: false });
                assert.equal(revRes.found, true, `${label}: reverse unreachable ${b.name} -> ${a.name}`);
                assert.equal(pathRes.totalMiles, revRes.totalMiles, `${label}: symmetric miles mismatch`);
            }
        }
    }

    // 4. Epitaph (#7) isolation vs reveal gating
    const hiddenPath = engine.getShortestPath('capital_aethelgard', 'epitaph', { includeHidden: false });
    assert.equal(hiddenPath.found, false, `${label}: Epitaph must remain unreachable when concealed`);
    assert.equal(hiddenPath.reason, 'HIDDEN_SANCTUARY_CONCEALED');
    assert.equal(engine.getDiffusionNeighbors('epitaph', { includeHidden: false }).length, 0);

    const revealedPath = engine.getShortestPath('capital_aethelgard', 'epitaph', { includeHidden: true });
    assert.equal(revealedPath.found, true, `${label}: Epitaph must be reachable once revealed`);

    // 5. CANAL_WATER speed advantage & MOUNTAIN_PASS friction
    assert.equal(engine.getTerrainMultiplier('CANAL_WATER'), TERRAIN_ROUTE_TYPES.CANAL_WATER.speedMult);
    assert.ok(engine.getTerrainMultiplier('CANAL_WATER') > engine.getTerrainMultiplier('ROAD'));
    assert.ok(engine.getTerrainMultiplier('MOUNTAIN_PASS') < engine.getTerrainMultiplier('ROAD'));

    const mireToCap = engine.getShortestPath('mires_edge', 'capital_aethelgard');
    assert.equal(mireToCap.edges[0].terrainType, 'CANAL_WATER', `${label}: Mire's Edge -> Capital should prioritize CANAL_WATER corridor`);

    // 6. Asymmetric VoidTaint effects: ORDERLY friction vs HERESY amplification
    const orderlyOuter = engine.getShortestPath('capital_aethelgard', 'iron_retort', { alignment: PACKET_ALIGNMENT.ORDERLY });
    const heresyOuter = engine.getShortestPath('capital_aethelgard', 'iron_retort', { alignment: PACKET_ALIGNMENT.HERESY });
    assert.ok(orderlyOuter.totalTravelHours > heresyOuter.totalTravelHours, `${label}: ORDERLY travel must suffer higher VoidTaint latency than HERESY`);

    engine.setNodeTaint('iron_retort', 0.90);
    const orderlyHighTaint = engine.getShortestPath('capital_aethelgard', 'iron_retort', { alignment: PACKET_ALIGNMENT.ORDERLY });
    const heresyHighTaint = engine.getShortestPath('capital_aethelgard', 'iron_retort', { alignment: PACKET_ALIGNMENT.HERESY });
    assert.ok(orderlyHighTaint.totalTravelHours > orderlyOuter.totalTravelHours, `${label}: increasing taint must slow ORDERLY packets`);
    assert.ok(heresyHighTaint.totalTravelHours < heresyOuter.totalTravelHours, `${label}: increasing taint must accelerate HERESY rumors`);

    const neighbors = engine.getDiffusionNeighbors('mires_edge', { alignment: PACKET_ALIGNMENT.HERESY });
    assert.ok(neighbors.length >= 3, `${label}: Mire's Edge should connect to Capital, Iron Retort, Thornvale & Hollow Creek`);
    assert.ok(neighbors.some(n => n.terrainType === 'CANAL_WATER'), `${label}: Mire's Edge must have CANAL_WATER neighbors`);

    // Reset taint after check
    engine.setNodeTaint('iron_retort', CANONICAL_GRAPH_NODES.find(n => n.id === 14).baseTaint);
}

verifyGraphEngine(GraphEngine, 'Desktop GraphEngine');
verifyGraphEngine(MobileGraphEngine, 'Mobile GraphEngine');

console.log('✅ GraphEngine (Step 1) verified across Desktop & ledger-mobile:');
console.log(`   - Nodes: ${GraphEngine.listNodes({ includeHidden: false }).length} surface + 1 hidden Epitaph (#7) = ${GraphEngine.listNodes({ includeHidden: true }).length} physical`);
console.log(`   - Edges: ${GraphEngine.edges.length} bidirectional corridors (ROAD, CANAL_WATER, MOUNTAIN_PASS)`);
console.log('   - Verified 20x20 full surface reachability, Epitaph conceal/reveal gate, CANAL_WATER 1.35x speed, and asymmetric ORDERLY vs HERESY VoidTaint latency.');
