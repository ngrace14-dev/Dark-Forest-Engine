/**
 * ============================================================================
 * Headless Verification Audit: Link 3 — Mire's Edge (House Mire)
 * (Stages 1/2/3: 450x450 -> 650x650 -> 850x850, Peat-Brick Walls, Greenhouses,
 *  Silos, Peat Press, Smokehouse, Chain Conduit & Barrier Failure Ruin State)
 * File: tools/audit/verify_mires_edge_link3.mjs
 * ============================================================================
 */

import assert from 'node:assert/strict';
import {
    buildMiresEdgeMapInstance,
    sliceMiresEdgeViewport20x20,
    verifyMiresEdgeConnectivityGuarantees
} from '../../src/data/village_blueprints.js';
import CommanderEngine from '../../src/core/commander_engine.js';
import MobileCommanderEngine from '../../ledger-mobile/src/core/commander_engine.js';
import CommanderUI from '../../src/systems/commander_ui.js';

globalThis.window = globalThis;

console.log('================================================================================');
console.log("🍄🌾🔥 VERIFYING LINK 3: MIRE'S EDGE (HOUSE MIRE) — 3 STAGES & BARRIER FAILURE");
console.log('================================================================================');

// 1. Verify all 3 Radial Stages & Connectivity Guarantees
const s1 = buildMiresEdgeMapInstance(500, 1337, 0);
const s2 = buildMiresEdgeMapInstance(1000, 1337, 0);
const s3 = buildMiresEdgeMapInstance(1500, 1337, 0);
assert.equal(s1.size, 450);
assert.equal(s2.size, 650);
assert.equal(s3.size, 850);
assert.equal(s1.outerWallRadius, 110);
assert.equal(s2.outerWallRadius, 185);
assert.equal(s3.outerWallRadius, 265);

[s1, s2, s3].forEach(inst => {
    const conn = verifyMiresEdgeConnectivityGuarantees(inst);
    assert.equal(conn.valid, true, `${inst.stageId} Gate-to-Monolith path must be valid`);
    assert.equal(conn.zeroOcpVerified, true, 'Zero OCP invariant must hold');
});
console.log(`[1] Verified 3 stages: S1=${s1.size}x${s1.size} (${s1.buildingCatalog.size} bldgs) -> S2=${s2.size}x${s2.size} (${s2.buildingCatalog.size} bldgs) -> S3=${s3.size}x${s3.size} (${s3.buildingCatalog.size} bldgs).`);

// 2. Verify Peat-Brick Curtain Wall Trim (0x20), Anchor Chain Conduit (0x80), 8-Lane Highway, Z-Order, & Commissary Dock
const wallSlice = sliceMiresEdgeViewport20x20(s1, s1.cx - s1.outerWallRadius - 2, s1.cy - 10, 20, 20);
assert.ok(wallSlice.grid.flat().some(c => c.isPeatBrickTrim), 'Curtain walls must carry MIRE_PEAT_BRICK_TRIM');
assert.ok(wallSlice.grid.flat().some(c => c.isIronAnchorChain), 'West Gate causeway must carry 50-Ton Iron Anchor Chain conduit');
const highwaySlice = sliceMiresEdgeViewport20x20(s1, s1.cx - 40, s1.cy - 10, 20, 20);
const outLanes = highwaySlice.grid.map(r => r[10]).filter(c => c.roadLaneGroup === 'OUTBOUND_4_LANES');
const inLanes = highwaySlice.grid.map(r => r[10]).filter(c => c.roadLaneGroup === 'INBOUND_4_LANES');
assert.equal(outLanes.length, 4, 'Mire\'s Edge highway must have 4 outbound lanes');
assert.equal(inLanes.length, 4, 'Mire\'s Edge highway must have 4 inbound opposite-way lanes');
assert.ok(s1.highwayTermini?.commissaryDock, 'Mire\'s Edge must expose physical Commissary Caravan Loading Dock');

// 3. Verify ForestOverworldEngine Live Integration, Population Expansion, 2-Frame Chain Pulse, Anchor Pips & Commissary Delivery
const j1 = CommanderEngine.ForestOverworldEngine.jumpToMiresEdgeWaypoint('ANCHOR_MONOLITH_PLAZA');
assert.equal(j1.success, true);
assert.equal(CommanderEngine.ForestOverworldEngine.localTacticalMap.isMiresEdgeVillage, true);
const pop2 = CommanderEngine.ForestOverworldEngine.setMiresEdgePopulation(1000);
assert.equal(pop2.size, 650);
const pop3 = CommanderEngine.ForestOverworldEngine.setMiresEdgePopulation(1500);
assert.equal(pop3.size, 850);
const uiHtml = CommanderUI.buildLocalTacticalOverlayHtml(CommanderEngine.ForestOverworldEngine, false);
assert.ok(uiHtml.includes("MIRE'S EDGE • HOUSE MIRE (LINK 3)"), 'CommanderUI must render Mire\'s Edge sidebar panel');
assert.ok(uiHtml.includes('#22d3ee'), 'Intact settlement must render 2-frame cyan Anchor-Chain Barrier Fuel pulse');
assert.ok(uiHtml.includes('ANCHOR PIPS:'), 'Stage 1/2/3 settlement must render Edge-of-Viewport Anchor Pips');
const dockDeliv = globalThis.CaravanLogisticsEngine.dockCaravanAtCommissary(
    CommanderEngine.ForestOverworldEngine.localTacticalMap,
    { id: 'caravan_route_retort_mire', sourceCaravanId: 'caravan_route_retort_mire', isMerchantCaravan: true }
);
assert.ok(dockDeliv && dockDeliv.unitsDelivered > 0, 'Commissary dock arrival must execute physical cargo delivery');
console.log('[2] 8-lane highway, 2-frame cyan Chain Pulse, Anchor Pips, Commissary Delivery, Stage 1->2->3 & CommanderUI verified.');

// 4. Verify Barrier Failure (>=65% Casualties) -> Shatters Monolith, Severs Link 3->4..18 & Rations, Locks Tier
const failRes = CommanderEngine.ForestOverworldEngine.triggerMiresEdgeBarrierFailure(0.68);
assert.equal(failRes.isDestroyed, true);
assert.equal(failRes.sizeLocked, 850);
assert.equal(failRes.anchorChainSeveredFromLink, 3);
assert.equal(failRes.foodSupplySevered, true);
assert.equal(failRes.monolithStatus, 'SHATTERED_BARRIER_FAILURE');
assert.ok(failRes.destructionStats.blightedPlotsCount > 0 && failRes.destructionStats.ruinedMachineryCount > 0);
const rebuildBlocked = CommanderEngine.ForestOverworldEngine.setMiresEdgePopulation(500);
assert.equal(rebuildBlocked.lockedByBarrierFailure, true);

// 5. Mobile Parity Check
const mJump = MobileCommanderEngine.ForestOverworldEngine.jumpToMiresEdgeWaypoint('FUNGAL_GREENHOUSES');
assert.equal(mJump.success, true);
assert.equal(MobileCommanderEngine.ForestOverworldEngine.localTacticalMap.isMiresEdgeVillage, true);
console.log('[3] Barrier Failure Ruin State, Tier Lock, Food/Chain Severance & Mobile Parity verified.');
console.log("✅ ALL LINK 3 (MIRE'S EDGE) CHECKS PASSED!");
