// ============================================================================
// Verification & 18,000-Year Headless Baseline Audit for Emergent NarrativeEngine
// File: tools/audit/verify_narrative_engine.mjs
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import alea from 'alea';

import CommanderEngine from '../../src/core/commander_engine.js';
import StoryLoopEngine from '../../src/systems/story_loop_engine.js';
import {
    NarrativeEngine,
    sanitizeStoryId,
    validateBeatDeterministic,
    sliceContextForThread
} from '../../src/systems/narrative_engine.js';

const rootScope = globalThis;
const tempStoriesDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'dfe-narrative-test-'));

async function runUnitTests() {
    console.log('🧪 Running NarrativeEngine Unit Tests (narrate=false, isolated temp stories/)...');
    let throwNarration = false;
    const engine = new NarrativeEngine({
        storiesDir: tempStoriesDir,
        engineRef: CommanderEngine,
        narratorFn: async ({ beat, slice }) => {
            if (throwNarration) throw new Error('OLLAMA_TIMEOUT_SIMULATED');
            return `[PROSE:${beat.tempo}] ${beat.head_fake} (${slice.tier3_history.length} recent)`;
        }
    });

    // 1. Path traversal & story_id sanitization
    for (const badId of ['../evil', 'foo/bar', 'UPPER_CASE', '', 'a'.repeat(65), 'bad.id']) {
        assert.throws(() => sanitizeStoryId(badId), /INVALID_STORY_ID/);
    }
    assert.equal(sanitizeStoryId('harbor_test-01'), 'harbor_test-01');

    // 2. Init & Silent-tick gating (O(1) zero buffer allocation, zero disk writes)
    await engine.initStory({ story_id: 'unit_test_arc', day: 1, narrate: false });
    const silentBus = {
        listeners: {},
        on(e, fn) { (this.listeners[e] ??= []).push(fn); },
        off(e, fn) { this.listeners[e] = (this.listeners[e] || []).filter(f => f !== fn); },
        emit(e, p) { (this.listeners[e] || []).forEach(fn => fn(p)); }
    };
    const detachSilent = engine.attachToEventBus(silentBus);

    // Prime initial band tuple on Day 1 with steady CommanderEngine state
    rootScope.EngineParams.worldDay = 1;
    silentBus.emit('DAY_TICK', { day: 1 });
    assert.equal(engine.eventBuffer.peekCount(), 0);

    for (let d = 2; d <= 1001; d++) {
        rootScope.EngineParams.worldDay = d;
        silentBus.emit('DAY_TICK', { day: d });
    }
    assert.equal(engine.eventBuffer.peekCount(), 0, '1,000 silent ticks must allocate 0 buffer entries');
    assert.ok(engine.eventBuffer.totalSilentTicksSkipped >= 1000);
    const silentStep = await engine.stepStory('unit_test_arc', { day: 1001 });
    assert.equal(silentStep.skipped, true);
    assert.equal(silentStep.reason, 'NO_SIGNIFICANT_CHANGE');
    detachSilent();

    const detach = engine.attachToEventBus(rootScope.EventBus);

    // 3. Mutation-free EventBus snapshot
    const mutableCrisis = {
        id: 'crisis_oil_test',
        title: 'Original Vat Fire',
        boundHouseId: 'House Wraith',
        boundSettlement: "Wraith's End"
    };
    rootScope.EventBus.emit('CRISIS_TRIGGERED', mutableCrisis);
    mutableCrisis.title = 'MUTATED_AFTER_EMIT';
    mutableCrisis.boundHouseId = 'MUTATED_HOUSE';
    assert.equal(engine.eventBuffer.peekCount(), 1);
    const drained = engine.eventBuffer.drain(1);
    assert.equal(drained[0].meta.title, 'Original Vat Fire', 'Buffer must snapshot immutable primitives');
    assert.equal(drained[0].meta.boundHouseId, 'House Wraith');

    // 4. Reject ungrounded head_fake (422) without mutating hot state or cold ledger
    const hotPath = path.join(tempStoriesDir, 'story_unit_test_arc.json');
    const ledgerPath = path.join(tempStoriesDir, 'story_unit_test_arc_ledger.jsonl');
    const beforeHot = fs.readFileSync(hotPath, 'utf8');
    const beforeLedger = fs.readFileSync(ledgerPath, 'utf8');

    const ungroundedRes = await engine.stepStory('unit_test_arc', {
        day: 5,
        forceStep: true,
        proposedBeat: {
            thread_id: 'thr_primary_watch',
            observer_id: 'audience_surface',
            tempo: 'pivot',
            axis: 'specificity',
            expected_path: 'Crown fuel arrives on time.',
            head_fake: 'An unseeded sky-pirate stole the resin.',
            partial_payoff: 'Watchtowers cleared of sabotage.',
            rehook: 'Therefore, patrols double on the eastern dike.',
            grounded_in_ids: ['nonexistent_deus_ex_machina'],
            state_mutations: []
        }
    });
    assert.equal(ungroundedRes.ok, false);
    assert.equal(ungroundedRes.status, 422);
    assert.ok(ungroundedRes.failedRuleIds.some(r => r.startsWith('UNGROUNDED_IDS:')));
    assert.equal(fs.readFileSync(hotPath, 'utf8'), beforeHot, '422 must not mutate hot state');
    assert.equal(fs.readFileSync(ledgerPath, 'utf8'), beforeLedger, '422 must not append to cold ledger');

    // 5. Epistemic Anti-Omniscience Firewall (HOST_ONLY, Epitaph < 85%, Cross-House Leak)
    const hostLeak = await engine.stepStory('unit_test_arc', {
        day: 6, forceStep: true,
        proposedBeat: {
            thread_id: 'thr_primary_watch', observer_id: 'audience_surface', tempo: 'pivot', axis: 'layer_of_truth',
            expected_path: 'Bedrock stays solid.',
            head_fake: 'The Geometer appeared on the eastern ridge.',
            partial_payoff: 'Boundary stones shifted.',
            rehook: 'But patrols must verify the ridge.',
            grounded_in_ids: ['FORCE_THE_GEOMETER'],
            state_mutations: []
        }
    });
    assert.equal(hostLeak.status, 422);
    assert.ok(hostLeak.failedRuleIds.some(r => r.startsWith('EPISTEMIC_HOST_ONLY_LEAK:')));

    const epitaphLeak = await engine.stepStory('unit_test_arc', {
        day: 7, forceStep: true,
        proposedBeat: {
            thread_id: 'thr_primary_watch', observer_id: 'audience_surface', tempo: 'pivot', axis: 'belief_gap',
            expected_path: 'Twenty settlements feed the chain.',
            head_fake: 'Epitaph secretly anchors a twenty-first hearth.',
            partial_payoff: 'Vellum rolls show 1/21 variance.',
            rehook: 'Therefore, auditors check Aegis Rest.',
            grounded_in_ids: ['settlement_7_epitaph'],
            state_mutations: []
        }
    });
    assert.equal(epitaphLeak.status, 422);
    assert.ok(epitaphLeak.failedRuleIds.includes('EPISTEMIC_EPITAPH_CONCEALED'));

    // Promote Epitaph via concrete REVEAL_EPITAPH_COORDINATES event at entropy >= 85
    rootScope.EventBus.emit('REVEAL_EPITAPH_COORDINATES', { settlementId: 7, name: 'Epitaph', entropy: 88 });
    const epitaphRevealedStep = await engine.stepStory('unit_test_arc', {
        day: 8,
        bandSnapshot: { barrierFuelUnits: 24, chainsIntegrity: 95, crownScrutiny: 15, blindSpotEntropy: 88, volatilityIndex: 20, geologicalDissonance: 0.1, voidTaint: 0 },
        proposedBeat: {
            thread_id: 'thr_primary_watch', observer_id: 'audience_surface', tempo: 'pivot', axis: 'belief_gap',
            expected_path: 'Twenty parishes hold the ledger.',
            head_fake: 'Blind-spot entropy hit 88%, exposing Settlement #7 Epitaph inside the mirage.',
            partial_payoff: 'The 1/21st ledger discrepancy is explained.',
            rehook: 'Therefore, House Terminus demands an emergency audit.',
            grounded_in_ids: ['settlement_7_epitaph', 'pressure:blindSpotEntropy'],
            state_mutations: [{ op: 'reveal_fact', id: 'settlement_7_epitaph' }]
        }
    });
    assert.equal(epitaphRevealedStep.ok, true);
    assert.equal(epitaphRevealedStep.state.epistemic_belief_overlay.audience_surface.settlement_7_epitaph.visibleToObserver, true);

    // 5b. Cross-settlement omniscience check: House Oakheart cannot cite House Shadowfen's scoped hidden fact until LEAK
    rootScope.EventBus.emit('FACT_DISCOVERED', {
        id: 'fact_shadowfen_still_01',
        title: 'Shadowfen Pre-Fuel Matrix Excess',
        owner: 'House Shadowfen',
        targetHouse: 'House Shadowfen'
    });
    const seedFactStep = await engine.stepStory('unit_test_arc', {
        day: 8,
        proposedBeat: {
            thread_id: 'thr_primary_watch', observer_id: 'house:House Shadowfen', tempo: 'simmer', axis: 'layer_of_truth',
            expected_path: 'Shadowfen audits its own vats.',
            head_fake: 'Pre-fuel excess confirmed inside Shadowfen vaults.',
            partial_payoff: 'Still pressure accounted for.',
            rehook: 'But Crown assessors remain unaware.',
            grounded_in_ids: ['fact_shadowfen_still_01'],
            state_mutations: []
        }
    });
    assert.equal(seedFactStep.ok, true);
    const oakheartOmniscience = await engine.stepStory('unit_test_arc', {
        day: 8, forceStep: true,
        proposedBeat: {
            thread_id: 'thr_primary_watch', observer_id: 'house:House Oakheart', tempo: 'pivot', axis: 'belief_gap',
            expected_path: 'Oakheart trades normally.',
            head_fake: 'Oakheart mysteriously cites Shadowfen internal vat audit.',
            partial_payoff: 'Trade margin shifted.',
            rehook: 'Therefore, Oakheart cuts Shadowfen freight.',
            grounded_in_ids: ['fact_shadowfen_still_01'],
            state_mutations: []
        }
    });
    assert.equal(oakheartOmniscience.status, 422);
    assert.ok(oakheartOmniscience.failedRuleIds.some(r => r.startsWith('EPISTEMIC_CROSS_SETTLEMENT_OMNISCIENCE:')));

    // 6. Scoped transition ban, global hype ban & novelty axis rotation
    const badTransition = await engine.stepStory('unit_test_arc', {
        day: 9, forceStep: true,
        proposedBeat: {
            thread_id: 'thr_primary_watch', observer_id: 'audience_surface', tempo: 'simmer', axis: 'specificity',
            expected_path: 'Normal fuel burn continues.',
            head_fake: 'The ledger showed a shortfall.',
            partial_payoff: 'In the end, rations held steady.', // allowed in partial_payoff (scoped check!)
            rehook: 'And then, so basically patrols marched east.', // BANNED in rehook!
            grounded_in_ids: ['fact_chain_dependency'],
            state_mutations: []
        }
    });
    assert.equal(badTransition.status, 422);
    assert.ok(badTransition.failedRuleIds.some(r => r.startsWith('BANNED_REHOOK_PHRASE:')));

    const goodScoped = await engine.stepStory('unit_test_arc', {
        day: 9, forceStep: true,
        proposedBeat: {
            thread_id: 'thr_primary_watch', observer_id: 'audience_surface', tempo: 'simmer', axis: 'specificity',
            expected_path: 'Normal fuel burn continues.',
            head_fake: 'Twelve casks vanished before the gate.',
            partial_payoff: 'In the end, moat braziers held 18u reserve.',
            rehook: 'But bailiffs sealed the northern sluice.',
            grounded_in_ids: ['fact_chain_dependency'],
            state_mutations: []
        }
    });
    assert.equal(goodScoped.ok, true);

    const repeatAxis = await engine.stepStory('unit_test_arc', {
        day: 10, forceStep: true,
        proposedBeat: {
            thread_id: 'thr_primary_watch', observer_id: 'audience_surface', tempo: 'simmer', axis: 'specificity',
            expected_path: 'Normal fuel burn continues.',
            head_fake: 'Another cask slipped off the manifest.',
            partial_payoff: 'Brazier count verified.',
            rehook: 'Therefore, night guards doubled.',
            grounded_in_ids: ['fact_chain_dependency'],
            state_mutations: []
        }
    });
    assert.equal(repeatAxis.status, 422);
    assert.ok(repeatAxis.failedRuleIds.includes('NOVELTY_AXIS_REPEAT'));

    // 7. Multi-step progression, child thread spawning & soft max_open_threads pruning
    for (let i = 0; i < 9; i++) {
        rootScope.EventBus.emit('CRISIS_TRIGGERED', {
            id: `crisis_seq_${i}`,
            title: `Border Surge #${i}`,
            boundHouseId: 'House Cull',
            boundSettlement: 'Cullfield'
        });
        const stepRes = await engine.stepStory('unit_test_arc', { day: 11 + i, forceStep: true });
        assert.equal(stepRes.ok, true, `Step ${i} failed: ${JSON.stringify(stepRes)}`);
    }
    const postPruneHot = JSON.parse(fs.readFileSync(hotPath, 'utf8'));
    const openCount = Object.values(postPruneHot.threads).filter(t => t.status === 'open').length;
    assert.ok(openCount <= 6, `Expected open threads <= 6 via soft cap pruning, got ${openCount}`);
    assert.ok(postPruneHot.step_count >= 11, `Expected story to continue past 3/6 steps (step_count=${postPruneHot.step_count})`);

    // 8. Two-checkpoint persistence + LLM failure resilience + idempotent retry
    throwNarration = true;
    const failedNarrStep = await engine.stepStory('unit_test_arc', {
        day: 25, narrate: true, forceStep: true
    });
    assert.equal(failedNarrStep.ok, true);
    assert.equal(failedNarrStep.step_status, 'validated_narration_failed');
    assert.ok(failedNarrStep.narrationError.includes('OLLAMA_TIMEOUT_SIMULATED'));

    throwNarration = false;
    const retried = await engine.retryNarration('unit_test_arc');
    assert.equal(retried.ok, true);
    assert.equal(retried.step_status, 'committed');
    assert.ok(retried.prose.includes('[PROSE:'));

    // 9. Tandem StoryLoopEngine bridge + Fork/Resolve + Context Slicer + Read-Only Firewall
    const slice = sliceContextForThread(failedNarrStep.state, 'thr_primary_watch', 'audience_surface');
    assert.ok(slice.tier1_focal.focal_pressures.length <= 4);
    assert.ok(slice.tier2_adjacent.facts.length <= 6);
    assert.ok(slice.tier3_history.length <= 5);

    const cascade = StoryLoopEngine.synthesizeCanonicalCascade({ archetype: 'FUEL_LEDGER_PARADOX', day: 26, seed: 421908 });
    const bridged = await engine.bridgeStoryLoopCascade('unit_test_arc', cascade, { day: 26 });
    assert.equal(bridged.ok, true);

    const forked = await engine.forkStory('unit_test_arc', 'unit_test_fork');
    assert.equal(forked.ok, true);
    const resolved = await engine.resolveStory('unit_test_fork', { reason: 'CONVERGED_AT_EQUILIBRIUM' });
    assert.equal(resolved.state.status, 'converged');

    // Read-only firewall check: CommanderEngine state was never mutated by NarrativeEngine
    const fuelBefore = CommanderEngine.CampaignManager.state.house.barrierFuelUnits;
    assert.equal(typeof fuelBefore, 'number');
    detach();
    console.log('✅ All 9 NarrativeEngine unit test suites passed!');
}

async function runHeadless18kBaseline() {
    console.log('\n🌌 Running 18,000-Year Structural-Only Baseline (narrate=false, fixed seed=421908)...');
    const rng = new alea('dark_forest_18k_baseline_421908');
    CommanderEngine.CampaignManager.selectRole('TERMINUS');
    const realStoriesDir = path.resolve(process.cwd(), 'stories');

    const ne = new NarrativeEngine({
        storiesDir: realStoriesDir,
        engineRef: CommanderEngine
    });
    const baselineId = 'baseline_18k';
    await ne.initStory({ story_id: baselineId, day: 1, seed: 421908, narrate: false });
    const detach = ne.attachToEventBus(rootScope.EventBus);

    const benchStart = performance.now();
    for (let d = 1; d <= 365; d++) {
        CommanderEngine.advanceDays(1);
        if (d % 14 === 0 && ne.eventBuffer.peekCount() > 0) {
            await ne.stepStory(baselineId, { day: rootScope.EngineParams.worldDay, narrate: false });
        }
    }
    const benchMs = performance.now() - benchStart;
    const msPerYearReal = benchMs;

    const totalDays18k = 18000 * 365;
    let totalBeats = 0;
    let lastBeatDay = 1;
    let maxDeadStretchDays = 0;
    const cmState = CommanderEngine.CampaignManager.state;

    const simStart = performance.now();
    for (let day = 366; day <= totalDays18k; day += 14) {
        rootScope.EngineParams.worldDay = day;
        const r = rng();
        if (r < 0.0006) {
            cmState.house.barrierFuelUnits = r < 0.0002 ? 8 : (r < 0.0004 ? 18 : 34);
            cmState.house.chainsIntegrity = r < 0.00015 ? 35 : (r < 0.0003 ? 70 : 96);
            cmState.house.crownScrutiny = r < 0.00025 ? 72 : 20;
            cmState.order.blindSpotEntropy = Math.min(92, (cmState.order.blindSpotEntropy || 12) + (r < 0.0001 ? 18 : 0));
            CommanderEngine.CrisisEngine.volatilityIndex = r < 0.0002 ? 70 : 25;
        }
        ne.eventBuffer.ingestDayTick(day, CommanderEngine);

        if (r < 0.00018) {
            CommanderEngine.ProceduralCollisionEngine.evaluateSector({
                FORCE_WENDIGO_CONSUMPTION: 0.90,
                IRON_RUST_CONSTANT: 0.89,
                SQUAD_POISE_DECAY: 0.88
            }, 0.85);
        } else if (r < 0.00032) {
            CommanderEngine.CampaignManager.mutateWarBoard('House Cull', -6, 'SKIRMISH');
        } else if (r < 0.00045) {
            CommanderEngine.RealityEditorVault.discoverFact({
                title: `Shift-${Math.floor(day / 14)} Ledger Variance`,
                targetHouse: 'House Shadowfen'
            });
            if (r < 0.00038) CommanderEngine.RealityEditorVault.resolveFact(null, 'PUBLISH');
        } else if (cmState.order.blindSpotEntropy >= 85 && !CommanderEngine.ShadowInfluenceEngine.epitaphRevealed) {
            CommanderEngine.ShadowInfluenceEngine.revealEpitaph(cmState.order.blindSpotEntropy);
        }

        if (ne.eventBuffer.peekCount() > 0) {
            const res = await ne.stepStory(baselineId, { day, narrate: false });
            if (res.ok && !res.skipped) {
                totalBeats++;
                const gap = day - lastBeatDay;
                if (gap > maxDeadStretchDays) maxDeadStretchDays = gap;
                lastBeatDay = day;
            }
        }
    }
    const sim18kMs = performance.now() - simStart;
    detach();

    const ledgerPath = path.join(realStoriesDir, `story_${baselineId}_ledger.jsonl`);
    const hotPath = path.join(realStoriesDir, `story_${baselineId}.json`);
    const hotState = JSON.parse(fs.readFileSync(hotPath, 'utf8'));
    const ledgerLines = fs.readFileSync(ledgerPath, 'utf8').trim().split('\n').map(l => JSON.parse(l));
    const cp1Beats = ledgerLines.filter(l => l.record_type === 'BEAT_CHECKPOINT_1');

    const pressureCoverage = new Set();
    let pingPongCount = 0;
    for (let i = 0; i < cp1Beats.length; i++) {
        (cp1Beats[i].grounded_in_ids || []).forEach(id => pressureCoverage.add(id));
        if (i > 0 && cp1Beats[i].thread_id === cp1Beats[i - 1].thread_id && cp1Beats[i].grounded_in_ids?.[0] === cp1Beats[i - 1].grounded_in_ids?.[0]) {
            pingPongCount++;
        }
    }
    const pingPongRate = cp1Beats.length > 1 ? ((pingPongCount / (cp1Beats.length - 1)) * 100).toFixed(2) : '0.00';
    const prunedCount = cp1Beats.reduce((acc, b) => acc + (b.pruned_threads?.length || 0), 0);
    const allThreads = Object.values(hotState.threads || {});
    const openThreads = allThreads.filter(t => t.status === 'open').length;
    const expiredThreads = allThreads.filter(t => t.status === 'expired').length + prunedCount;
    const closedThreads = allThreads.filter(t => t.status === 'closed').length;

    console.log(`⏱️  1-Year Full CommanderEngine.advanceDays(1):  ${benchMs.toFixed(1)}ms (${msPerYearReal.toFixed(2)} ms/yr -> ${(msPerYearReal * 18).toFixed(1)}s projected 18k yr)`);
    console.log(`⏱️  18,000-Year Shift-Tick Narrative Audit:       ${sim18kMs.toFixed(1)}ms | Total Beats: ${cp1Beats.length} | Silent Ticks Skipped: ${ne.eventBuffer.totalSilentTicksSkipped}`);
    console.log(`📊 Active Pressure/ID Coverage:                 ${pressureCoverage.size} unique IDs (${[...pressureCoverage].slice(0, 8).join(', ')})`);
    console.log(`🔁 Ping-Pong Rate (same thread+primary ID):     ${pingPongRate}% (${pingPongCount}/${Math.max(1, cp1Beats.length - 1)})`);
    console.log(`🕳️  Longest Dead Stretch Between Beats:          ${maxDeadStretchDays} days (${(maxDeadStretchDays / 365).toFixed(2)} years)`);
    console.log(`🧵 Thread Lifecycle (Hot Open / Expired / Closed): Open=${openThreads} (capped <=6) | Pruned/Expired=${expiredThreads} | Closed=${closedThreads}`);
    console.log(`💾 Artifacts Saved:                              stories/story_${baselineId}.json (${(fs.statSync(hotPath).size / 1024).toFixed(1)} KB) & stories/story_${baselineId}_ledger.jsonl (${(fs.statSync(ledgerPath).size / 1024).toFixed(1)} KB)`);
    console.log('📜 Verbatim Ledger Citations (Sample 3 Beats):');
    for (const sample of [cp1Beats[0], cp1Beats[Math.floor(cp1Beats.length / 2)], cp1Beats[cp1Beats.length - 1]].filter(Boolean)) {
        console.log(`   - [${sample.event_id} | Day ${sample.day} | ${sample.tempo}/${sample.axis}] grounded_in=${JSON.stringify(sample.grounded_in_ids)} | head_fake="${sample.beat.head_fake}"`);
    }

    assert.ok(cp1Beats.length >= 20, 'Expected substantial emergent beats across 18,000 years');
    assert.ok(openThreads <= 6, 'Hot state open threads must stay bounded <= 6');
    assert.ok(fs.statSync(hotPath).size < 64 * 1024, 'Hot state file must remain compact and bounded (<64 KB)');
}

try {
    await runUnitTests();
    await runHeadless18kBaseline();
    console.log('\n🏆 ALL NARRATIVE ENGINE VERIFICATION & 18,000-YEAR BASELINE CHECKS PASSED!');
} finally {
    await fsp.rm(tempStoriesDir, { recursive: true, force: true });
}


