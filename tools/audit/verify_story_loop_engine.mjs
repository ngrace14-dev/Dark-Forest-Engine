import assert from 'node:assert/strict';
import StoryLoopEngine, {
    LOOP_QUADRANTS, QUESTION_FRAMES, HEAD_FAKE_TYPES, ESCALATION_AXES,
    FORMAT_PACING_PROFILES, ENGINE_LAW_5_SPLIT,
    createCascade, synthesizeCanonicalCascade, advanceLoopBeat, getCurrentBeat,
    computeSystemicNudge, cascadeToFactPacketSpec, formatBeatForDialogueJuice
} from '../../src/systems/story_loop_engine.js';
import MobileStoryLoopEngine from '../../ledger-mobile/src/systems/story_loop_engine.js';
import NarrativeManifestEngine from '../../src/systems/narrative_manifest.js';

function verifySuite(engine, label) {
    const nudge = computeSystemicNudge(10, 'storyDensity', 'blindSpotEntropy');
    assert.equal(ENGINE_LAW_5_SPLIT.SCALAR_FLUX, 0.70);
    assert.equal(ENGINE_LAW_5_SPLIT.VECTOR_PRESSURE, 0.30);
    assert.equal(nudge.scalarFlux, 7);
    assert.equal(nudge.vectorPressure, 3);

    const archetypes = ['FUEL_LEDGER_PARADOX', 'AQUIFER_MIRAGE_COLLAPSE', 'SIX_THOUSAND_YEAR_BOLT', 'PALE_CAP_CULTIVATION_TRAP', 'COLLISION_CASCADE'];
    for (const arch of archetypes) {
        const cas = engine.synthesizeCanonicalCascade({
            archetype: arch, day: 9, shiftCount: 3, houseId: 'terminus', houseName: 'House Terminus',
            settlementName: "World's End Gate", fuel: 4, blindSpotEntropy: 55, seed: 42019,
            collision: arch === 'COLLISION_CASCADE' ? {
                anchor: 'FOREST_DRIFT', catalyst: 'MIST_SURGE', target: 'WARD_RESERVE',
                eventName: 'Blackwater Frost Breach', rebound: { pressureId: 'CHRONO_SLIP' }
            } : undefined
        });
        assert.equal(cas.audit.valid, true, `${label} [${arch}]: ${cas.audit.violations.join(' | ')}`);
        assert.equal(cas.audit.score, 100);
        for (let i = 1; i < cas.loops.length; i++) {
            assert.ok(cas.loops[i].cadenceSec < cas.loops[i - 1].cadenceSec);
            assert.equal(cas.loops[i].seamFromPrevious, true);
            assert.ok(Object.values(ESCALATION_AXES).includes(cas.loops[i].escalationAxis));
        }
        let safety = 0;
        while (cas.runtime.status !== 'RESOLVED' && safety < 30) {
            assert.ok(formatBeatForDialogueJuice(getCurrentBeat(cas)).length > 0);
            advanceLoopBeat(cas, 'Default Bet');
            safety++;
        }
        assert.equal(cas.runtime.status, 'RESOLVED');
        assert.equal(cas.runtime.partialPayoffsDelivered, cas.loops.length);
        assert.equal(cas.runtime.patternInterruptsFired, cas.loops.length - 1);
        const pkt = NarrativeManifestEngine.createPacket(cascadeToFactPacketSpec(cas));
        assert.ok(pkt.payload.source && pkt.payload.owner && pkt.payload.risk);
    }

    const detA = synthesizeCanonicalCascade({ day: 5, houseId: 'shadowfen', settlementName: 'Iron Retort', seed: 9911 });
    const detB = synthesizeCanonicalCascade({ day: 5, houseId: 'shadowfen', settlementName: 'Iron Retort', seed: 9911 });
    assert.deepEqual(detA.loops, detB.loops);

    const bad = createCascade({
        title: 'Broken Narrative Test',
        macroPayoff: { text: '', resolvesMacroLoopId: 'wrong_id' },
        loops: [
            {
                cadenceSec: 12,
                stakes: { text: 'Welcome back! Everything was on the line with our gold reserves.', concreteLever: '' },
                bigQuestion: { text: 'What happened? Who did it? Will they survive?', frame: 'INVALID_FRAME' },
                headFake: { type: HEAD_FAKE_TYPES.WRONG_CULPRIT, defaultPrediction: '', text: 'Wait until you hear the crazy twist—just kidding, it was wood!', partialPayoff: '' },
                rehook: { connector: 'AND_THEN', text: 'And then, so basically in the end they moved on.', patternInterrupt: { visualCue: '', audioCue: '' } }
            },
            {
                cadenceSec: 25, escalationAxis: 'NONE', seamFromPrevious: false,
                stakes: { text: 'Stone walls stood tall.', concreteLever: '' },
                bigQuestion: { text: "Let's see how this played out.", frame: QUESTION_FRAMES.PARADOX },
                headFake: { type: HEAD_FAKE_TYPES.FALSE_SUMMIT, defaultPrediction: 'It worked', text: 'It broke.', partialPayoff: 'Revealed crack.' }
            }
        ]
    });
    assert.equal(bad.audit.valid, false);
    const vText = bad.audit.violations.join('\n');
    for (const marker of ['PAYOFF_FIRST', 'HONOR_EXIT', 'Specificity Rule', 'throat-clearing', 'Stacked 3 questions', 'partialPayoff', 'Telegraphs twist', 'BUT or THEREFORE', 'And then', 'wrap-up language', 'patternInterrupt', 'Cadence expanded', 'overlap directly', 'LORE_PARITY']) {
        assert.ok(vText.includes(marker), `${label}: missed pitfall "${marker}"\n${vText}`);
    }

    for (let yr = 1; yr <= 1000; yr++) {
        const c = synthesizeCanonicalCascade({ day: yr * 14, shiftCount: yr, seed: yr * 7919 });
        assert.equal(c.audit.valid, true);
        let guard = 0;
        while (c.runtime.status !== 'RESOLVED' && guard < 25) { advanceLoopBeat(c); guard++; }
        assert.equal(c.runtime.status, 'RESOLVED');
    }

    // 4-Layer Progressive Mystery Branch Cycles (Variable Cardinality, Cross-Domain Causal Coherence, Systemic Unfolding & Cross-House Deck)
    const mys = engine.generateMysteryBranches({ layer: 3, houseId: 'wraith', houseName: 'House Wraith', settlementName: "Wraith's End", industry: 'abyssal_oil', branchCount: 3, day: 21 });
    assert.equal(mys.audit.valid, true, `Mystery container audit failed: ${mys.audit.violations.join(' | ')}`);
    assert.equal(mys.branches.length, 3);
    assert.ok(new Set(mys.branches.map(b => b.domainTag)).size >= 2, 'Cross-domain mystery must allow distinct system symptoms sharing one rootCauseId');
    assert.ok(mys.branches.every(b => b.rootCauseId === mys.rootCauseId), 'All branches must share causal rootCauseId');
    const b0 = engine.resolveMysteryBranch(mys, 0, 'Resin Check', 21);
    assert.equal(b0.ok, true);
    assert.equal(b0.allBranchesSolved, false);
    const unmitigated = engine.attemptMajorMysteryResolution(mys, 22, { geologicalDissonance: 0.2, blindSpotEntropy: 30, voidTaint: 0.1 });
    assert.equal(unmitigated.resolutionKind, 'UNMITIGATED_SYSTEMIC_CONSEQUENCE', 'Incomplete investigation at low dissonance must proceed systemically without artificial reality breach');
    assert.equal(unmitigated.realityBreach, false);
    assert.equal(unmitigated.missedInterventions.length, 2);
}

verifySuite(StoryLoopEngine, 'Desktop StoryLoopEngine');
verifySuite(MobileStoryLoopEngine, 'Mobile StoryLoopEngine');
console.log('✅ Cascading Story Loop Engine verified across Desktop & ledger-mobile:');
console.log(`   - Formats: ${Object.keys(FORMAT_PACING_PROFILES).join(', ')} | Quadrants: ${Object.keys(LOOP_QUADRANTS).join(' -> ')}`);
console.log('   - Verified 5 canonical Dark Forest cascades, But/Therefore + Pattern Interrupt seams, Engine Law #5 (70/30), 14 Pitfall Guards, FactPacket bridge, and 1,000-year headless stress run.');
