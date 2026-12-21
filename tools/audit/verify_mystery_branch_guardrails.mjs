// ============================================================================
// Verification: 4-Layer Progressive Narrative & Nested Mystery Branch Guardrails
// File: tools/audit/verify_mystery_branch_guardrails.mjs
// ============================================================================

import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

import CommanderEngine from '../../src/core/commander_engine.js';
import StoryLoopEngine, {
    NARRATIVE_LAYERS,
    MYSTERY_THEMATIC_TAGS,
    generateMysteryBranches,
    resolveMysteryBranch,
    attemptMajorMysteryResolution,
    createHouseMysteryDeck,
    drawFromMysteryDeck,
    auditMysteryContainer
} from '../../src/systems/story_loop_engine.js';
import { NarrativeEngine } from '../../src/systems/narrative_engine.js';

const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'dfe-mystery-guard-'));

console.log('=== 1. Flexible Branch Cardinality (2..5) & Cross-Domain Causal Coherence ===');
assert.equal(Object.keys(NARRATIVE_LAYERS).length, 4);
const cL1Simple = generateMysteryBranches({ layer: 1, branchCount: 2, houseId: 'aethel', houseName: 'House Aethel', settlementName: 'Obsidian Citadel', industry: 'conduit_rods', day: 3 });
const cL2Std = generateMysteryBranches({ layer: 2, branchCount: 3, houseId: 'terminus', houseName: 'House Terminus', settlementName: "World's End Gate", industry: 'containment_defense', day: 14 });
const cL4Epic = generateMysteryBranches({ layer: 4, branchCount: 4, houseId: 'wraith', houseName: 'House Wraith', settlementName: "Wraith's End", industry: 'abyssal_oil', day: 28 });
for (const c of [cL1Simple, cL2Std, cL4Epic]) {
    assert.equal(c.audit.valid, true, c.audit.violations.join(' | '));
    assert.ok(c.branches.every(b => b.cascade.audit.valid && b.cascade.audit.score === 100));
    assert.ok(c.branches.every(b => b.rootCauseId === c.rootCauseId));
}
assert.equal(cL1Simple.branches.length, 2);
assert.equal(cL4Epic.branches.length, 4);
assert.ok(new Set(cL2Std.branches.map(b => b.domainTag)).size === 3, 'Cross-domain mystery must link Runic + Ecology + Migration to one shared rootCauseId');

// Broken causal link must fail auditMysteryContainer even if branch count is 3
const brokenCausal = structuredClone(cL2Std);
brokenCausal.branches[1].rootCauseId = 'UNRELATED_CAUSE';
const brokenAudit = auditMysteryContainer(brokenCausal);
assert.equal(brokenAudit.valid, false);
assert.ok(brokenAudit.violations.some(v => v.includes('causal coherence')));
console.log('  [PASS] Flexible branch counts (2, 3, 4) and cross-domain causal coherence verified.');

console.log('=== 2. House Mystery Decks & Cross-House Key Chain ===');
const deckA = createHouseMysteryDeck({ houseId: 'aethel', houseName: 'House Aethel', settlementName: 'Obsidian Citadel', industry: 'conduit_rods' });
const deckB = createHouseMysteryDeck({
    houseId: 'wraith', houseName: 'House Wraith', settlementName: "Wraith's End",
    industry: 'abyssal_oil', initialRequiredKeyId: `key_aethel_${MYSTERY_THEMATIC_TAGS.RUNIC_PIPELINE}_L1`
});
const lockedB = drawFromMysteryDeck(deckB, { unlockedKeys: [], day: 1 });
assert.equal(lockedB.ok, false);
assert.equal(lockedB.reason, 'KEY_LOCKED');

const drawA = drawFromMysteryDeck(deckA, { unlockedKeys: [], day: 1 });
assert.equal(drawA.ok, true);
for (let i = 0; i < drawA.container.branches.length; i++) resolveMysteryBranch(drawA.container, i, 'Check', 2 + i);
const fullResA = attemptMajorMysteryResolution(drawA.container, 5);
assert.equal(fullResA.resolutionKind, 'FULL_DEDUCTION_RESOLVED');
assert.equal(fullResA.realityBreach, false);

const unlockB = drawFromMysteryDeck(deckB, { unlockedKeys: [fullResA.mintedCrossKeyId], day: 6 });
assert.equal(unlockB.ok, true);
assert.equal(unlockB.card.layer, 1);
console.log('  [PASS] Cross-house Mystery Deck key-gating verified.');

console.log('=== 3. Systemic Unfolding vs Threshold-Gated Reality Breaches & Anti-Stall ===');
const ne = new NarrativeEngine({ storiesDir: tmpDir, engineRef: CommanderEngine });
await ne.initStory({ story_id: 'mystery_guard_arc', day: 1, narrate: false });

const opened = await ne.openMysteryContainer('mystery_guard_arc', {
    layer: 2, houseId: 'terminus', houseName: 'House Terminus',
    settlementName: "World's End Gate", industry: 'containment_defense', day: 14
});
assert.equal(opened.ok, true);
for (let i = 0; i < opened.container.branches.length; i++) {
    const adv = await ne.advanceMysteryBranch('mystery_guard_arc', opened.container, i, `Clue_${i}`);
    assert.equal(adv.ok, true);
}
const resolvedL2 = await ne.resolveMysteryContainer('mystery_guard_arc', opened.container);
assert.equal(resolvedL2.resolutionKind, 'FULL_DEDUCTION_RESOLVED');
assert.equal(resolvedL2.current_layer, 3);

// Incomplete investigation under normal world thresholds -> UNMITIGATED_SYSTEMIC_CONSEQUENCE (no artificial reality breach!)
const openedL3Normal = await ne.openMysteryContainer('mystery_guard_arc', {
    layer: 3, houseId: 'wraith', houseName: 'House Wraith',
    settlementName: "Wraith's End", industry: 'abyssal_oil',
    requiredCrossKeyId: resolvedL2.mintedCrossKeyId, day: 28
});
await ne.advanceMysteryBranch('mystery_guard_arc', openedL3Normal.container, 0, 'Quick Check');
const unmitigatedL3 = await ne.resolveMysteryContainer('mystery_guard_arc', openedL3Normal.container, {
    simState: { geologicalDissonance: 0.25, voidTaint: 0.10, blindSpotEntropy: 40 }
});
assert.equal(unmitigatedL3.resolutionKind, 'UNMITIGATED_SYSTEMIC_CONSEQUENCE', 'Missed clues alone must NOT force an artificial reality breach');
assert.equal(unmitigatedL3.realityBreach, false);
assert.equal(unmitigatedL3.missedInterventions.length, 2);

// Incomplete investigation when actual causal simulation threshold IS crossed -> REALITY_BREACH_MANIFESTED
const openedL3Breach = await ne.openMysteryContainer('mystery_guard_arc', {
    layer: 3, branchCount: 4, houseId: 'bleak', houseName: 'House Bleak',
    settlementName: 'Bleakmire', industry: 'pale_caps', day: 35
});
await ne.advanceMysteryBranch('mystery_guard_arc', openedL3Breach.container, 0, 'Spore Check');
const justifiedBreach = await ne.resolveMysteryContainer('mystery_guard_arc', openedL3Breach.container, {
    simState: { geologicalDissonance: 0.72, voidTaint: 0.20, blindSpotEntropy: 55 }
});
assert.equal(justifiedBreach.resolutionKind, 'REALITY_BREACH_MANIFESTED', 'Reality breach must trigger when real dissonance/taint/entropy threshold is crossed');
assert.equal(justifiedBreach.realityBreach, true);
assert.equal(justifiedBreach.current_layer, 4);

// Anti-stall catalyst guardrail (>= 42 idle days)
const noStall = await ne.checkAntiStallCatalyst('mystery_guard_arc', 40);
assert.equal(noStall.stalled, false);
const stallInjected = await ne.checkAntiStallCatalyst('mystery_guard_arc', 80);
assert.equal(stallInjected.stalled, true);
assert.equal(stallInjected.catalystInjected, true);
assert.equal(stallInjected.stepResult.ok, true);

await fsp.rm(tmpDir, { recursive: true, force: true });
console.log('✅ ALL 4-LAYER PROGRESSIVE NARRATIVE & NESTED MYSTERY BRANCH GUARDRAILS PASSED!');
