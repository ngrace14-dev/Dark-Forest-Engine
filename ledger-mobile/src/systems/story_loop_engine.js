// ============================================================================
// Dark Forest Engine - Cascading Narrative Loop Story Event Engine
// Pure JS / Zero Three.js / Zero DOM — Headless & Multi-Century Safe
// File: src/systems/story_loop_engine.js
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const LOOP_QUADRANTS = Object.freeze({
    STAKES: 'STAKES',
    BIG_QUESTION: 'BIG_QUESTION',
    HEAD_FAKE: 'HEAD_FAKE',
    REHOOK: 'REHOOK'
});

export const QUADRANT_SEQUENCE = Object.freeze([
    LOOP_QUADRANTS.STAKES,
    LOOP_QUADRANTS.BIG_QUESTION,
    LOOP_QUADRANTS.HEAD_FAKE,
    LOOP_QUADRANTS.REHOOK
]);

export const QUESTION_FRAMES = Object.freeze({
    PREDICTION: 'PREDICTION',
    PARADOX: 'PARADOX',
    HIDDEN_LEVER: 'HIDDEN_LEVER'
});

export const HEAD_FAKE_TYPES = Object.freeze({
    FALSE_SUMMIT: 'FALSE_SUMMIT',
    FALSE_COLLAPSE: 'FALSE_COLLAPSE',
    WRONG_CULPRIT: 'WRONG_CULPRIT',
    FLIPPED_ADVICE: 'FLIPPED_ADVICE',
    ZOOM_OUT_SHIFT: 'ZOOM_OUT_SHIFT'
});

export const REHOOK_CONNECTORS = Object.freeze({
    BUT: 'BUT',
    THEREFORE: 'THEREFORE'
});

export const ESCALATION_AXES = Object.freeze({
    STAKES: 'STAKES',
    SPECIFICITY: 'SPECIFICITY',
    LAYER_OF_TRUTH: 'LAYER_OF_TRUTH'
});

export const TRUTH_LAYERS = Object.freeze({
    FACTS: 'FACTS',
    HIDDEN_MECHANIC: 'HIDDEN_MECHANIC',
    INSIGHT_PAYOFF: 'INSIGHT_PAYOFF'
});

export const FORMAT_PACING_PROFILES = Object.freeze({
    GAME_SHIFT_ARC: Object.freeze({
        id: 'GAME_SHIFT_ARC',
        label: '14-Day Shift Crisis Cascade',
        minMicroLoops: 2,
        maxMicroLoops: 4,
        baseCadenceSec: 20,
        minCadenceSec: 8,
        compressionFactor: 0.78
    }),
    SHORT_FORM: Object.freeze({
        id: 'SHORT_FORM',
        label: 'Short-Form Dispatch (45-90s)',
        minMicroLoops: 2,
        maxMicroLoops: 3,
        baseCadenceSec: 18,
        minCadenceSec: 10,
        compressionFactor: 0.76
    }),
    LONG_FORM: Object.freeze({
        id: 'LONG_FORM',
        label: 'Long-Form Chronicle (10-25m)',
        minMicroLoops: 5,
        maxMicroLoops: 8,
        baseCadenceSec: 180,
        minCadenceSec: 90,
        compressionFactor: 0.85
    }),
    DISPATCH_ESSAY: Object.freeze({
        id: 'DISPATCH_ESSAY',
        label: 'Chancery Dossier / Essay',
        minMicroLoops: 2,
        maxMicroLoops: 5,
        baseCadenceSec: 45,
        minCadenceSec: 20,
        compressionFactor: 0.82
    }),
    FICTION_SCREENPLAY: Object.freeze({
        id: 'FICTION_SCREENPLAY',
        label: 'Scene / Act Spine Cascade',
        minMicroLoops: 2,
        maxMicroLoops: 6,
        baseCadenceSec: 60,
        minCadenceSec: 22,
        compressionFactor: 0.80
    })
});

// Engine Law #5: 70% scalar-to-scalar flux + 30% scalar-to-framework vector pressure
export const ENGINE_LAW_5_SPLIT = Object.freeze({
    SCALAR_FLUX: 0.70,
    VECTOR_PRESSURE: 0.30
});

const VAGUE_STAKES_RE = /\b(everything was on the line|life-changing|the secret nobody wants you to know|hello everyone|welcome back|let's see how this played out|today we are going to)\b/i;
const TELEGRAPH_TWIST_RE = /\b(wait until you hear|crazy twist|you won't believe what happened next|just kidding|that wasn't true|plot twist)\b/i;
const WRAP_UP_CUE_RE = /\b(so basically|in the end|to wrap up|all in all|in conclusion|that's all for now)\b/i;
const WEAK_AND_THEN_RE = /^\s*(and then|next,|also,|meanwhile,)\b/i;
const GENERIC_COMMODITY_RE = /\b(wood|stone|gold)\b/i;
const CONCRETE_NUMBER_RE = /\d+(?:[.,]\d+)?/;

function hash32(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'df_story_loop');
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function computeSystemicNudge(magnitude = 1.0, scalarTarget = 'storyDensity', vectorTarget = 'blindSpotEntropy') {
    const mag = Number.isFinite(Number(magnitude)) ? Number(magnitude) : 1.0;
    return {
        magnitude: Number(mag.toFixed(3)),
        scalarTarget,
        scalarFlux: Number((mag * ENGINE_LAW_5_SPLIT.SCALAR_FLUX).toFixed(3)),
        vectorTarget,
        vectorPressure: Number((mag * ENGINE_LAW_5_SPLIT.VECTOR_PRESSURE).toFixed(3))
    };
}

export function auditLoop(loop, index = 0, prevLoop = null, isLastLoop = false) {
    const violations = [];
    if (!loop || typeof loop !== 'object') {
        return { valid: false, violations: [`Loop #${index + 1} is missing or invalid.`] };
    }
    const stakesText = String(loop.stakes?.text || '');
    const questionText = String(loop.bigQuestion?.text || '');
    const headFakeText = String(loop.headFake?.text || '');
    const rehookText = String(loop.rehook?.text || '');

    // 1. Stakes: Specificity rule & no throat-clearing
    if (!stakesText.trim()) {
        violations.push(`Loop ${index + 1} [STAKES]: Missing stakes statement.`);
    } else {
        if (!CONCRETE_NUMBER_RE.test(stakesText) || !loop.stakes?.concreteLever) {
            violations.push(`Loop ${index + 1} [STAKES]: Violates Specificity Rule — must anchor a concrete numeric lever.`);
        }
        if (VAGUE_STAKES_RE.test(stakesText)) {
            violations.push(`Loop ${index + 1} [STAKES]: Contains banned throat-clearing or vague hype phrasing.`);
        }
    }

    // 2. Big Question: Single trackable gap & strong framing
    if (!questionText.trim()) {
        violations.push(`Loop ${index + 1} [BIG_QUESTION]: Missing knowledge gap.`);
    } else {
        if (!Object.values(QUESTION_FRAMES).includes(loop.bigQuestion?.frame)) {
            violations.push(`Loop ${index + 1} [BIG_QUESTION]: Invalid frame "${loop.bigQuestion?.frame}".`);
        }
        if (index === 0) {
            const qMarks = (questionText.match(/\?/g) || []).length;
            if (qMarks > 1) violations.push(`Loop 1 [BIG_QUESTION]: Stacked ${qMarks} questions in Macro Loop 1.`);
        }
        if (VAGUE_STAKES_RE.test(questionText)) {
            violations.push(`Loop ${index + 1} [BIG_QUESTION]: Weak/vague setup phrasing detected.`);
        }
    }

    // 3. Head Fake: Breaks default prediction with partial payoff
    if (!headFakeText.trim()) {
        violations.push(`Loop ${index + 1} [HEAD_FAKE]: Missing Head Fake reversal.`);
    } else {
        if (!Object.values(HEAD_FAKE_TYPES).includes(loop.headFake?.type)) {
            violations.push(`Loop ${index + 1} [HEAD_FAKE]: Invalid Head Fake type "${loop.headFake?.type}".`);
        }
        if (!String(loop.headFake?.defaultPrediction || '').trim()) {
            violations.push(`Loop ${index + 1} [HEAD_FAKE]: Must declare defaultPrediction being broken.`);
        }
        if (!String(loop.headFake?.partialPayoff || '').trim()) {
            violations.push(`Loop ${index + 1} [HEAD_FAKE]: Missing partialPayoff (Loop Fatigue risk).`);
        }
        if (TELEGRAPH_TWIST_RE.test(headFakeText)) {
            violations.push(`Loop ${index + 1} [HEAD_FAKE]: Telegraphs twist or uses cheap swerve.`);
        }
    }

    // 4. Rehook: Mandatory for non-final loops on But/Therefore + Pattern Interrupt
    if (!isLastLoop) {
        if (!rehookText.trim()) {
            violations.push(`Loop ${index + 1} [REHOOK]: Missing Rehook bridge into Loop ${index + 2}.`);
        } else {
            if (!Object.values(REHOOK_CONNECTORS).includes(loop.rehook?.connector)) {
                violations.push(`Loop ${index + 1} [REHOOK]: Connector must be BUT or THEREFORE.`);
            }
            if (WEAK_AND_THEN_RE.test(rehookText)) {
                violations.push(`Loop ${index + 1} [REHOOK]: Uses weak "And then..." instead of But/Therefore.`);
            }
            if (WRAP_UP_CUE_RE.test(rehookText)) {
                violations.push(`Loop ${index + 1} [REHOOK]: Uses wrap-up language right before a Rehook.`);
            }
            if (!loop.rehook?.patternInterrupt || (!loop.rehook.patternInterrupt.visualCue && !loop.rehook.patternInterrupt.audioCue)) {
                violations.push(`Loop ${index + 1} [REHOOK]: Missing patternInterrupt (visual/sonic shift).`);
            }
        }
    }

    // 5. Escalation, Pacing Compression & Overlapping Seam
    if (prevLoop) {
        if (!Object.values(ESCALATION_AXES).includes(loop.escalationAxis)) {
            violations.push(`Loop ${index + 1} [CASCADE]: Must shift STAKES, SPECIFICITY, or LAYER_OF_TRUTH.`);
        }
        if (Number(loop.cadenceSec) > Number(prevLoop.cadenceSec)) {
            violations.push(`Loop ${index + 1} [PACING]: Cadence expanded (${loop.cadenceSec}s > ${prevLoop.cadenceSec}s).`);
        }
        if (loop.seamFromPrevious !== true) {
            violations.push(`Loop ${index + 1} [SEAM]: Must overlap directly from Loop ${index}'s Rehook.`);
        }
    }

    // 6. Canonical Dark Forest Lore Parity
    const combined = `${stakesText} ${questionText} ${headFakeText} ${rehookText}`;
    if (GENERIC_COMMODITY_RE.test(combined)) {
        violations.push(`Loop ${index + 1} [LORE_PARITY]: Generic commodity (wood/stone/gold) found.`);
    }

    return { valid: violations.length === 0, violations };
}

export function auditCascade(cascade) {
    const violations = [];
    if (!cascade || typeof cascade !== 'object') {
        return { valid: false, score: 0, violations: ['Cascade object is missing.'] };
    }
    if (!String(cascade.macroPayoff?.text || '').trim()) {
        violations.push('Workflow Step 1 [PAYOFF_FIRST]: Missing locked macroPayoff.');
    }
    const loops = Array.isArray(cascade.loops) ? cascade.loops : [];
    if (loops.length < 2) {
        violations.push(`Cascade requires 1 Macro Loop + at least 1 nested Micro Loop (found ${loops.length}).`);
    }
    for (let i = 0; i < loops.length; i++) {
        const res = auditLoop(loops[i], i, i > 0 ? loops[i - 1] : null, i === loops.length - 1);
        violations.push(...res.violations);
    }
    if (!cascade.macroPayoff?.resolvesMacroLoopId || (loops[0] && cascade.macroPayoff.resolvesMacroLoopId !== loops[0].id)) {
        violations.push('Workflow Step 5 [HONOR_EXIT]: macroPayoff must explicitly resolve Macro Loop 1.');
    }
    const truthLayers = new Set(loops.map(l => l.truthLayer).filter(Boolean));
    if (loops.length >= 3 && truthLayers.size < 2) {
        violations.push('Cascade [LAYER_OF_TRUTH]: Multi-loop arc must deepen truth layers.');
    }
    const score = Math.max(0, Math.round(100 - violations.length * 14));
    return { valid: violations.length === 0, score, loopCount: loops.length, violations };
}

export function createCascade(spec = {}) {
    const profile = FORMAT_PACING_PROFILES[spec.formatProfile] || FORMAT_PACING_PROFILES.GAME_SHIFT_ARC;
    const id = spec.id || `cascade_${hash32(`${spec.archetype || 'custom'}|${spec.day || 1}|${spec.seed || 1}`)}`;
    const rawLoops = Array.isArray(spec.loops) ? spec.loops : [];

    const loops = rawLoops.map((l, idx) => {
        const defaultCadence = Math.max(
            profile.minCadenceSec,
            Math.round(profile.baseCadenceSec * Math.pow(profile.compressionFactor, idx))
        );
        const isLast = idx === rawLoops.length - 1;
        return {
            id: l.id || `${id}_L${idx + 1}`,
            index: idx,
            tier: idx === 0 ? 'MACRO' : 'MICRO',
            cadenceSec: Number(l.cadenceSec ?? defaultCadence),
            escalationAxis: idx === 0 ? null : (l.escalationAxis || ESCALATION_AXES.SPECIFICITY),
            truthLayer: l.truthLayer || (idx === 0 ? TRUTH_LAYERS.FACTS : (isLast ? TRUTH_LAYERS.INSIGHT_PAYOFF : TRUTH_LAYERS.HIDDEN_MECHANIC)),
            seamFromPrevious: idx === 0 ? false : (l.seamFromPrevious !== undefined ? Boolean(l.seamFromPrevious) : true),
            stakes: {
                text: String(l.stakes?.text || ''),
                concreteLever: String(l.stakes?.concreteLever || ''),
                leverType: String(l.stakes?.leverType || 'RISK')
            },
            bigQuestion: {
                text: String(l.bigQuestion?.text || ''),
                frame: l.bigQuestion?.frame || QUESTION_FRAMES.PARADOX,
                implied: Boolean(l.bigQuestion?.implied)
            },
            headFake: {
                type: l.headFake?.type || HEAD_FAKE_TYPES.WRONG_CULPRIT,
                defaultPrediction: String(l.headFake?.defaultPrediction || ''),
                text: String(l.headFake?.text || ''),
                partialPayoff: String(l.headFake?.partialPayoff || ''),
                hindsightLogic: String(l.headFake?.hindsightLogic || 'Surprising yet inevitable from prior telemetry.')
            },
            rehook: isLast ? null : {
                connector: l.rehook?.connector || REHOOK_CONNECTORS.THEREFORE,
                text: String(l.rehook?.text || ''),
                bridgesIntoLoopId: l.rehook?.bridgesIntoLoopId || `${id}_L${idx + 2}`,
                patternInterrupt: l.rehook?.patternInterrupt !== undefined ? {
                    visualCue: String(l.rehook.patternInterrupt?.visualCue ?? ''),
                    audioCue: String(l.rehook.patternInterrupt?.audioCue ?? '')
                } : {
                    visualCue: 'CAMERA_TIGHTEN_AND_TORCH_FLICKER',
                    audioCue: 'LOW_RUNE_PULSE_DROP'
                }
            },
            nudge: l.nudge || computeSystemicNudge(1.5 + idx * 0.6, 'storyDensity', 'blindSpotEntropy')
        };
    });

    const macroLoopId = loops[0]?.id || `${id}_L1`;
    const macroPayoff = {
        resolvesMacroLoopId: spec.macroPayoff?.resolvesMacroLoopId || macroLoopId,
        text: String(spec.macroPayoff?.text || ''),
        mechanicalOutcome: spec.macroPayoff?.mechanicalOutcome || {
            talliesDelta: 25,
            storyDensityDelta: 6,
            fuelDelta: 2,
            nudge: computeSystemicNudge(3.0, 'storyDensity', 'worldContinuity')
        },
        nextArcHook: String(spec.macroPayoff?.nextArcHook || '')
    };

    const cascade = {
        id,
        archetype: String(spec.archetype || 'CUSTOM_CASCADE'),
        title: String(spec.title || 'Untitled Dark Forest Cascade'),
        formatProfile: profile.id,
        day: Number(spec.day ?? 1),
        shiftCount: Number(spec.shiftCount ?? 0),
        houseId: String(spec.houseId || 'terminus'),
        houseName: String(spec.houseName || 'House Terminus'),
        settlementName: String(spec.settlementName || "World's End Gate"),
        seed: Number(spec.seed ?? hash32(id)) >>> 0,
        macroPayoff,
        loops,
        runtime: {
            activeLoopIndex: 0,
            activeQuadrantIndex: 0,
            status: 'ACTIVE',
            beatsRevealed: 0,
            partialPayoffsDelivered: 0,
            patternInterruptsFired: 0,
            cumulativeNudges: [],
            historyLog: []
        }
    };

    cascade.audit = auditCascade(cascade);
    return cascade;
}

export function getCurrentBeat(cascade) {
    if (!cascade || !Array.isArray(cascade.loops) || cascade.loops.length === 0) return null;
    if (cascade.runtime.status === 'RESOLVED') {
        return {
            resolved: true, loopIndex: cascade.loops.length - 1, quadrant: 'MACRO_RESOLUTION',
            text: cascade.macroPayoff.text, nextArcHook: cascade.macroPayoff.nextArcHook,
            mechanicalOutcome: cascade.macroPayoff.mechanicalOutcome
        };
    }
    const loop = cascade.loops[cascade.runtime.activeLoopIndex] || cascade.loops[0];
    const quadrant = QUADRANT_SEQUENCE[cascade.runtime.activeQuadrantIndex] || LOOP_QUADRANTS.STAKES;
    const isLast = cascade.runtime.activeLoopIndex === cascade.loops.length - 1;

    if (quadrant === LOOP_QUADRANTS.STAKES) {
        return {
            resolved: false, loopId: loop.id, loopIndex: loop.index, tier: loop.tier,
            cadenceSec: loop.cadenceSec, quadrant, text: loop.stakes.text,
            concreteLever: loop.stakes.concreteLever, escalationAxis: loop.escalationAxis, truthLayer: loop.truthLayer
        };
    }
    if (quadrant === LOOP_QUADRANTS.BIG_QUESTION) {
        return {
            resolved: false, loopId: loop.id, loopIndex: loop.index, tier: loop.tier,
            cadenceSec: loop.cadenceSec, quadrant, text: loop.bigQuestion.text, frame: loop.bigQuestion.frame
        };
    }
    if (quadrant === LOOP_QUADRANTS.HEAD_FAKE) {
        return {
            resolved: false, loopId: loop.id, loopIndex: loop.index, tier: loop.tier,
            cadenceSec: loop.cadenceSec, quadrant, text: loop.headFake.text,
            headFakeType: loop.headFake.type, defaultPrediction: loop.headFake.defaultPrediction,
            partialPayoff: loop.headFake.partialPayoff
        };
    }
    if (!isLast && loop.rehook) {
        return {
            resolved: false, loopId: loop.id, loopIndex: loop.index, tier: loop.tier,
            cadenceSec: loop.cadenceSec, quadrant: LOOP_QUADRANTS.REHOOK,
            connector: loop.rehook.connector, text: loop.rehook.text,
            patternInterrupt: loop.rehook.patternInterrupt
        };
    }
    return {
        resolved: true, loopIndex: loop.index, quadrant: 'MACRO_RESOLUTION',
        text: cascade.macroPayoff.text, nextArcHook: cascade.macroPayoff.nextArcHook,
        mechanicalOutcome: cascade.macroPayoff.mechanicalOutcome
    };
}

export function advanceLoopBeat(cascade, playerBet = null) {
    if (!cascade || !cascade.runtime) return { ok: false, reason: 'INVALID_CASCADE' };
    if (cascade.runtime.status === 'RESOLVED') {
        return { ok: true, alreadyResolved: true, beat: getCurrentBeat(cascade) };
    }
    const beat = getCurrentBeat(cascade);
    const loop = cascade.loops[cascade.runtime.activeLoopIndex];
    const isLast = cascade.runtime.activeLoopIndex === cascade.loops.length - 1;
    cascade.runtime.beatsRevealed += 1;
    let patternInterrupt = null;
    let nudgeApplied = null;

    if (beat.quadrant === LOOP_QUADRANTS.HEAD_FAKE) {
        cascade.runtime.partialPayoffsDelivered += 1;
        nudgeApplied = loop.nudge;
        cascade.runtime.cumulativeNudges.push(nudgeApplied);
    } else if (beat.quadrant === LOOP_QUADRANTS.REHOOK) {
        cascade.runtime.patternInterruptsFired += 1;
        patternInterrupt = beat.patternInterrupt;
    }

    cascade.runtime.historyLog.push({
        step: cascade.runtime.beatsRevealed, loopIndex: loop.index, tier: loop.tier,
        quadrant: beat.quadrant, text: beat.text,
        playerBet: playerBet ? String(playerBet) : null, patternInterrupt, nudgeApplied
    });

    if (cascade.runtime.activeQuadrantIndex < 2) {
        cascade.runtime.activeQuadrantIndex += 1;
    } else if (cascade.runtime.activeQuadrantIndex === 2) {
        if (isLast) {
            cascade.runtime.status = 'RESOLVED';
            const finalNudge = cascade.macroPayoff.mechanicalOutcome?.nudge || computeSystemicNudge(3.0);
            cascade.runtime.cumulativeNudges.push(finalNudge);
            cascade.runtime.historyLog.push({
                step: cascade.runtime.beatsRevealed + 1, loopIndex: loop.index, tier: 'MACRO_EXIT',
                quadrant: 'MACRO_RESOLUTION', text: cascade.macroPayoff.text, nudgeApplied: finalNudge
            });
        } else {
            cascade.runtime.activeQuadrantIndex = 3;
        }
    } else {
        cascade.runtime.activeLoopIndex += 1;
        cascade.runtime.activeQuadrantIndex = 0;
    }

    return { ok: true, deliveredBeat: beat, nextBeat: getCurrentBeat(cascade), resolved: cascade.runtime.status === 'RESOLVED', patternInterrupt, nudgeApplied };
}


function buildCollisionCascade(ctx) {
    const { day, shiftCount, houseId, houseName, settlementName, fuelLeft, ticksLeft, seed, collision } = ctx;
    const anchor = String(collision?.anchor || 'METAPHYSICAL_DRIFT');
    const catalyst = String(collision?.catalyst || 'MIST_SURGE');
    const target = String(collision?.target || 'WARD_RESERVE');
    const eventName = String(collision?.eventName || 'Ward Breach Anomaly');
    const reboundId = String(collision?.rebound?.pressureId || 'CHRONO_SLIP');
    return createCascade({
        archetype: 'COLLISION_CASCADE',
        title: `${eventName} — ${settlementName}`,
        formatProfile: 'GAME_SHIFT_ARC',
        day, shiftCount, houseId, houseName, settlementName, seed,
        macroPayoff: {
            text: `Re-seating the ${settlementName} siphon valves around ${reboundId} seals the ${eventName} with ${fuelLeft} Runic Barrier Fuel drums spared before Shift #${shiftCount + 1}.`,
            mechanicalOutcome: { talliesDelta: 32, storyDensityDelta: 7, fuelDelta: 2, nudge: computeSystemicNudge(3.2, 'storyDensity', 'blindSpotEntropy') },
            nextArcHook: `Yet the split Basalt tally from ${houseName} still shows 7 missing hours on the outer ridge.`
        },
        loops: [
            {
                cadenceSec: 20, truthLayer: TRUTH_LAYERS.FACTS,
                stakes: { text: `${settlementName} holds ${fuelLeft} liters of Siphon-Vine cold resin and ${ticksLeft} settlement ticks before absolute frost locks the bailey under ${eventName}.`, concreteLever: `${fuelLeft}L resin / ${ticksLeft} ticks to frost`, leverType: 'RISK' },
                bigQuestion: { text: `With ${anchor} surging alongside ${catalyst}, how did ${target} collapse before a single ward bell rang?`, frame: QUESTION_FRAMES.PARADOX },
                headFake: { type: HEAD_FAKE_TYPES.WRONG_CULPRIT, defaultPrediction: `Rival saboteurs from another Noble House cut the ironbark braziers.`, text: `Every gate seal stayed unbroken and zero raiders crossed the ditch; pressure ruptured from inside the ${target} manifold when ${catalyst} condensed inside the Basalt vents.`, partialPayoff: `Eliminates exterior sabotage and isolates failure to internal manifold condensation.` },
                rehook: { connector: REHOOK_CONNECTORS.THEREFORE, text: `Therefore flushing the ${target} vent cleared the frost in 12 minutes—which accidentally drove a +20% pressure spike straight into ${reboundId}.`, patternInterrupt: { visualCue: 'WHITE_VOID_VIGNETTE_PULSE', audioCue: 'IRON_VALVE_HISS_DROP' } }
            },
            {
                cadenceSec: 13, escalationAxis: ESCALATION_AXES.SPECIFICITY, truthLayer: TRUTH_LAYERS.HIDDEN_MECHANIC,
                stakes: { text: `Rebound pressure on ${reboundId} now drains 18% of ${houseName}'s Runic Barrier Fuel every 4 hours, threatening all 300 Guardians at the gate.`, concreteLever: `18% fuel drain per 4h across 300 Guardians`, leverType: 'CONTRAST' },
                bigQuestion: { text: `The Chancery purge valve passed all 14 Shift inspections—except for 1 counter-weight nobody checked under ${anchor}.`, frame: QUESTION_FRAMES.HIDDEN_LEVER, implied: true },
                headFake: { type: HEAD_FAKE_TYPES.FLIPPED_ADVICE, defaultPrediction: `Pumping extra Ironbark dust into the hearth will stabilize the Runic Barrier.`, text: `Standard Chancery doctrine calls for doubling Ironbark dust, yet extra dust super-cooled the Siphon-Vine cold resin and accelerated the ${reboundId} rebound.`, partialPayoff: `Proves Chancery emergency protocol was amplifying the fracture rather than dampening it.` },
                rehook: { connector: REHOOK_CONNECTORS.BUT, text: `But cutting the hearth feed at watch-change drops the perimeter curtain for 90 seconds—leaving ${settlementName} exposed unless 1 hidden lever holds.`, patternInterrupt: { visualCue: 'CAMERA_SNAP_TO_BRAZIER', audioCue: 'HEARTBEAT_SUB_THUMP' } }
            },
            {
                cadenceSec: 8, escalationAxis: ESCALATION_AXES.LAYER_OF_TRUTH, truthLayer: TRUTH_LAYERS.INSIGHT_PAYOFF,
                stakes: { text: `You have 90 seconds of unshielded mist and 2 Slag-weevil fluid flasks left to balance the counter-weight before the 50-ton anchor links buckle.`, concreteLever: `90s unshielded mist / 2 Slag-weevil flasks`, leverType: 'RISK' },
                bigQuestion: { text: `Can 2 flasks of Slag-weevil fluid hold a 50-ton anchor pressure wave without relighting the main hearth?`, frame: QUESTION_FRAMES.PREDICTION },
                headFake: { type: HEAD_FAKE_TYPES.FALSE_COLLAPSE, defaultPrediction: `The 50-ton anchor chain snaps once hearth pressure drops to zero.`, text: `You do not burn the Slag-weevil fluid in the hearth at all—pouring both flasks into the cold Basalt overflow trough reverses the thermal gradient and locks the ${reboundId} valve shut.`, partialPayoff: `Turns a lethal 90-second blackout into a permanent thermal siphon seal.` }
            }
        ]
    });
}


function buildFuelLedgerParadoxCascade(ctx) {
    const { day, shiftCount, houseId, houseName, settlementName, fuelLeft, ticksLeft, seed } = ctx;
    return createCascade({
        archetype: 'FUEL_LEDGER_PARADOX',
        title: `The Doubled Retort Paradox — ${houseName}`,
        formatProfile: 'GAME_SHIFT_ARC',
        day, shiftCount, houseId, houseName, settlementName, seed,
        macroPayoff: {
            text: `Restricting priority Basalt seal redemption to post-midday caravans cleared the dawn bottleneck, restored +${fuelLeft + 4} Runic Barrier Fuel drums, and kept ${settlementName}'s wards burning through Day 14.`,
            mechanicalOutcome: { talliesDelta: 35, storyDensityDelta: 8, fuelDelta: 4, nudge: computeSystemicNudge(3.5, 'storyDensity', 'houseFavor') },
            nextArcHook: `Yet the Chancery clerk who forged the dawn priority stamps vanished toward the 100-mile Mountain Ring.`
        },
        loops: [
            {
                cadenceSec: 20, truthLayer: TRUTH_LAYERS.FACTS,
                stakes: { text: `${houseName} doubled Siphon-Vine cold resin output across 6 retorts in 30 days—yet hit 0 Runic Barrier Fuel drums inside ${settlementName} with ${ticksLeft} ticks until the White Void.`, concreteLever: `2x output across 6 retorts vs 0 drums / ${ticksLeft} ticks`, leverType: 'CONTRAST' },
                bigQuestion: { text: `If ${houseName}'s resin production doubled every fortnight, how did the central Barrier Vault hit zero?`, frame: QUESTION_FRAMES.PARADOX },
                headFake: { type: HEAD_FAKE_TYPES.WRONG_CULPRIT, defaultPrediction: `Highway bandits, spoiled Siphon-Vine harvests, or Crown tax seizures drained the vault.`, text: `Zero wagons were raided, zero crops blighted, and Crown tariffs stayed flat at 12%. What drained the vault was ${houseName}'s own best-selling decree: a 15-tally unlimited dawn fuel seal.`, partialPayoff: `Rules out raids and taxes and pinpoints the 15-tally unlimited dawn seal as the drain.` },
                rehook: { connector: REHOOK_CONNECTORS.THEREFORE, text: `Therefore 400 tributary porters claimed the 15-tally seal overnight—which flooded the dawn gate at ${settlementName}.`, patternInterrupt: { visualCue: 'LEDGER_INK_RED_FLASH', audioCue: 'TALLY_STICK_SNAP' } }
            },
            {
                cadenceSec: 13, escalationAxis: ESCALATION_AXES.SPECIFICITY, truthLayer: TRUTH_LAYERS.HIDDEN_MECHANIC,
                stakes: { text: `400 low-margin porters locked the 6:00 AM weighbridge solid for 5 hours while 18 high-yield Ironbark dust convoys waited outside the 50-ton anchor ring.`, concreteLever: `400 porters / 5h weighbridge clog / 18 stalled convoys`, leverType: 'RISK' },
                bigQuestion: { text: `Guaranteed upfront tallies from 400 subscribers should fortify a Noble House—how did steady revenue empty the fuel vault?`, frame: QUESTION_FRAMES.PARADOX },
                headFake: { type: HEAD_FAKE_TYPES.FLIPPED_ADVICE, defaultPrediction: `The porters resold more Siphon-Vine cold resin than the 15-tally fee covered.`, text: `The House did not lose a drop on resin handouts; they lost the vault at the gatehouse cobbles, where clogged dawn queues turned away 18 Ironbark dust haulers to rival kilns.`, partialPayoff: `Exposes the queue-congestion bottleneck starving Barrier synthesis of Ironbark dust.` },
                rehook: { connector: REHOOK_CONNECTORS.BUT, text: `But revoking the 15-tally seal before sunset would spark a 400-porter riot—so the Steward tried 1 counter-intuitive shift instead.`, patternInterrupt: { visualCue: 'TORCH_SWING_CUT', audioCue: 'BELL_CHIME_SHIFT' } }
            },
            {
                cadenceSec: 9, escalationAxis: ESCALATION_AXES.LAYER_OF_TRUTH, truthLayer: TRUTH_LAYERS.INSIGHT_PAYOFF,
                stakes: { text: `Hold 400 hungry porters peaceful while clearing 18 Ironbark convoys through the weighbridge inside 14 hours before Shift #${shiftCount + 1}.`, concreteLever: `400 porters / 18 convoys / 14h deadline`, leverType: 'RISK' },
                bigQuestion: { text: `How do you clear the dawn bottleneck without raising the 15-tally fee or capping a single resin cup?`, frame: QUESTION_FRAMES.HIDDEN_LEVER },
                headFake: { type: HEAD_FAKE_TYPES.FALSE_COLLAPSE, defaultPrediction: `The Steward bribes the watch or waters down the Siphon-Vine resin.`, text: `He never touched the price or the pour—he moved the bell. Unlimited 15-tally draws only opened after the 11:00 AM watch-chime, keeping afternoon kilns busy while Ironbark haulers rolled straight into the dawn gate.`, partialPayoff: `Solves both riot risk and fuel starvation through schedule separation.` }
            }
        ]
    });
}


function buildAquiferMirageCascade(ctx) {
    const { day, shiftCount, houseId, houseName, settlementName, fuelLeft, entropy, seed } = ctx;
    return createCascade({
        archetype: 'AQUIFER_MIRAGE_COLLAPSE',
        title: `The Dry Siphon of ${settlementName}`,
        formatProfile: 'GAME_SHIFT_ARC',
        day, shiftCount, houseId, houseName, settlementName, seed,
        macroPayoff: {
            text: `Counter-weighting the submerged Laniakea sluice with 3 Basalt tablets stopped the inward aquifer surge and restored 18 hours of barrier margin before the White Void.`,
            mechanicalOutcome: { talliesDelta: 30, storyDensityDelta: 7, fuelDelta: 3, nudge: computeSystemicNudge(3.1, 'storyDensity', 'blindSpotEntropy') },
            nextArcHook: `Yet the gauge marks carved below the cistern match a Hidden-20 settlement seal from beyond the Mountain Ring.`
        },
        loops: [
            {
                cadenceSec: 20, truthLayer: TRUTH_LAYERS.FACTS,
                stakes: { text: `${houseName} rationed ${settlementName} down to ${fuelLeft} liters of Siphon-Vine cold resin with 3 settlement ticks left before ward frost seals the outer gate.`, concreteLever: `${fuelLeft}L resin / 3 settlement ticks to frost`, leverType: 'RISK' },
                bigQuestion: { text: `Why is ${houseName} slashing rations by 65% while its surface cisterns still read full?`, frame: QUESTION_FRAMES.PARADOX },
                headFake: { type: HEAD_FAKE_TYPES.WRONG_CULPRIT, defaultPrediction: `${houseName} is hoarding resin to extort neighboring Blessed-10 Houses during the Shift.`, text: `The Lords are not hoarding a drop—the surface cisterns are only 6 inches deep over a fractured chalk false-floor where the subterranean river pulled inward toward the Forest Attractor.`, partialPayoff: `Clears the hoarding suspicion and reveals an active subterranean hydraulic drain.` },
                rehook: { connector: REHOOK_CONNECTORS.THEREFORE, text: `Therefore sealing the cistern cracks took 20 minutes—which accidentally triggered the White Void shimmer 24 hours early along the eastern curtain wall.`, patternInterrupt: { visualCue: 'FOG_SHEAR_SHIFT', audioCue: 'AQUIFER_GROAN_LOW' } }
            },
            {
                cadenceSec: 12, escalationAxis: ESCALATION_AXES.STAKES, truthLayer: TRUTH_LAYERS.HIDDEN_MECHANIC,
                stakes: { text: `An early White Void shear is eating 12 meters of unchained timber every 15 minutes while 300 Guardians hold the rim at ${entropy}% Blind-Spot Entropy.`, concreteLever: `12m/15min Void shear / 300 Guardians / ${entropy}% entropy`, leverType: 'RISK' },
                bigQuestion: { text: `How could plugging a subterranean water leak pull the White Void 24 hours ahead of the 14-day Shift?`, frame: QUESTION_FRAMES.HIDDEN_LEVER },
                headFake: { type: HEAD_FAKE_TYPES.ZOOM_OUT_SHIFT, defaultPrediction: `The mortar plug damaged an anchor rune buried under the wellhead.`, text: `The cistern was never a storage tank—it was a pressure-bleed siphon venting the inward hydraulic current from the Endless Dunes so the Forest Attractor would not yank local time forward.`, partialPayoff: `Reframes the local water crisis as a live cosmological Laniakea pressure valve.` },
                rehook: { connector: REHOOK_CONNECTORS.BUT, text: `But reopening the floodgate drains ${settlementName}'s last ${fuelLeft} liters unless 3 Basalt tablets throttle the intake before the next bell.`, patternInterrupt: { visualCue: 'SHATTER_CRACK_FLASH', audioCue: 'BASALT_CLACK_RING' } }
            },
            {
                cadenceSec: 8, escalationAxis: ESCALATION_AXES.LAYER_OF_TRUTH, truthLayer: TRUTH_LAYERS.INSIGHT_PAYOFF,
                stakes: { text: `3 Basalt tablets and 120 seconds of breath separate a dry garrison from a full perimeter collapse.`, concreteLever: `3 Basalt tablets / 120s deadline`, leverType: 'CONTRAST' },
                bigQuestion: { text: `With water tearing inward at 40 knots, can 3 hand-carved Basalt tablets hold an entire subterranean river?`, frame: QUESTION_FRAMES.PREDICTION },
                headFake: { type: HEAD_FAKE_TYPES.FALSE_COLLAPSE, defaultPrediction: `The 40-knot torrent shatters the Basalt tablets on contact.`, text: `You do not wedge the Basalt tablets across the torrent—slotting all 3 vertically along the side flutes turns the vortex against itself, dropping intake velocity by 70% while keeping the White Void shear pinned outside the wall.`, partialPayoff: `Uses laminar vortex baffling to save both the resin reserve and the Shift clock.` }
            }
        ]
    });
}


function buildSixThousandYearBoltCascade(ctx) {
    const { day, shiftCount, houseId, houseName, settlementName, ticksLeft, entropy, seed } = ctx;
    return createCascade({
        archetype: 'SIX_THOUSAND_YEAR_BOLT',
        title: `Anchor Link #14 & The Seven-Day Missing Tally`,
        formatProfile: 'GAME_SHIFT_ARC',
        day, shiftCount, houseId, houseName, settlementName, seed,
        macroPayoff: {
            text: `Cross-checking the stock-and-foil Rúnakefli against Link #14 recovered 7 skipped ledger days and locked ${settlementName}'s 50-ton anchor before the Shift wave hit.`,
            mechanicalOutcome: { talliesDelta: 40, storyDensityDelta: 9, fuelDelta: 2, nudge: computeSystemicNudge(3.6, 'storyDensity', 'blindSpotEntropy') },
            nextArcHook: `Yet the 7 missing days match the exact 6,000-year gap erased from the Royal Capital's official census.`
        },
        loops: [
            {
                cadenceSec: 19, truthLayer: TRUTH_LAYERS.FACTS,
                stakes: { text: `Every 50-ton anchor chain at ${settlementName} passed 12 Chancery inspections—until Link #14 slipped 9 centimeters with ${ticksLeft} days left in the Shift.`, concreteLever: `50-ton chain / 12 inspections / 9cm slip on Link #14`, leverType: 'CONTRAST' },
                bigQuestion: { text: `If 12 Royal Inspectors signed the Basalt seal on Link #14, how did a 50-ton anchor lose 9 centimeters overnight?`, frame: QUESTION_FRAMES.HIDDEN_LEVER },
                headFake: { type: HEAD_FAKE_TYPES.FALSE_SUMMIT, defaultPrediction: `Cheap Ironbark-forged links rusted through from mist moisture.`, text: `The forged link is flawless and bears zero rust; the pin shifted because Link #14 recorded 21 days of thermal creep inside a single 14-day calendar cycle.`, partialPayoff: `Proves metallurgy is intact and exposes a 7-day temporal discrepancy on the chain itself.` },
                rehook: { connector: REHOOK_CONNECTORS.THEREFORE, text: `Therefore re-tensioning Link #14 took 8 minutes—yet discovering where the extra 7 days came from cracked ${houseName}'s oldest seal.`, patternInterrupt: { visualCue: 'RUNAKEFLI_SPLIT_OVERLAY', audioCue: 'CHAIN_TENSION_CREAK' } }
            },
            {
                cadenceSec: 11, escalationAxis: ESCALATION_AXES.LAYER_OF_TRUTH, truthLayer: TRUTH_LAYERS.INSIGHT_PAYOFF,
                stakes: { text: `7 unlogged days of White Void wear sit on every chain between ${settlementName} and the Mountain Ring, risking 19 Noble Seats at ${entropy}% Blind-Spot Entropy.`, concreteLever: `7 unlogged days / 19 Noble Seats / ${entropy}% entropy`, leverType: 'RISK' },
                bigQuestion: { text: `Why did the Chancery's own Rúnakefli tallies stop counting every third week for 12,000 years?`, frame: QUESTION_FRAMES.PARADOX },
                headFake: { type: HEAD_FAKE_TYPES.ZOOM_OUT_SHIFT, defaultPrediction: `Corrupt tax scribes forged the calendar to pocket extra weekly tallies.`, text: `No scribe forged the count—civilization's clocks only tick while the Forest exists, leaving every 7-day White Void invisible until Link #14's fatigue exposed the 18,000-year true span.`, partialPayoff: `Connects a single 9cm mechanical slip directly to the 6,000-year chronological blind spot.` }
            }
        ]
    });
}

function buildPaleCapTrapCascade(ctx) {
    const { day, shiftCount, houseId, houseName, settlementName, seed } = ctx;
    return createCascade({
        archetype: 'PALE_CAP_CULTIVATION_TRAP',
        title: `The 5% Mercy Beatdown — Pale Cap Spores`,
        formatProfile: 'GAME_SHIFT_ARC',
        day, shiftCount, houseId, houseName, settlementName, seed,
        macroPayoff: {
            text: `Diverting the wounded vanguard away from the Pale Cap clearing broke the Huntsman's cultivation loop and preserved 4 veteran Seekers for Shift #${shiftCount + 1}.`,
            mechanicalOutcome: { talliesDelta: 34, storyDensityDelta: 8, fuelDelta: 2, nudge: computeSystemicNudge(3.4, 'storyDensity', 'sovereignPressure') },
            nextArcHook: `Yet one Seeker's scarred gauntlet now carries the Huntsman's Mark at 151/200 proficiency.`
        },
        loops: [
            {
                cadenceSec: 20, truthLayer: TRUTH_LAYERS.FACTS,
                stakes: { text: `4 veteran Seekers from ${settlementName} entered a Pale Cap spore hollow worth 95 tallies—and stumbled back at exactly 5% HP with zero fatalities.`, concreteLever: `4 Seekers / 95 tallies / exactly 5% HP`, leverType: 'CONTRAST' },
                bigQuestion: { text: `If an apex predator ambushed 4 armored Seekers in the dark, why did it leave every single one alive at 5% HP?`, frame: QUESTION_FRAMES.PARADOX },
                headFake: { type: HEAD_FAKE_TYPES.FALSE_SUMMIT, defaultPrediction: `The squad's Runic wards repelled the beast at the last heartbeat and saved their lives.`, text: `Their wards shattered on the first blow. The Huntsman stopped swinging at 5% HP on purpose—and marked all 4 survivors with 24 hours of Huntsman's Scorn so no ally would heal them.`, partialPayoff: `Shatters the lucky-escape illusion and identifies the predator's deliberate cultivation mark.` },
                rehook: { connector: REHOOK_CONNECTORS.THEREFORE, text: `Therefore barring the 4 survivors from the infirmary forced their field skills past 150/200 overnight—which is the exact threshold the Pale Sovereign waits for.`, patternInterrupt: { visualCue: 'CRIMSON_MARK_GLINT', audioCue: 'HUNTSMAN_SMOKE_WHOOSH' } }
            },
            {
                cadenceSec: 12, escalationAxis: ESCALATION_AXES.STAKES, truthLayer: TRUTH_LAYERS.INSIGHT_PAYOFF,
                stakes: { text: `In 6 hours the Huntsman returns to harvest any Seeker whose proficiency exceeds 150/200, turning ${settlementName}'s 4 defenders into evolved Feral Wendigo catalysts.`, concreteLever: `6h harvest timer / >150 proficiency / 4 defenders`, leverType: 'RISK' },
                bigQuestion: { text: `How do you deny a Macabre Harvest when killing the marked Seekers loses the garrison and letting them fight feeds the Sovereign?`, frame: QUESTION_FRAMES.HIDDEN_LEVER },
                headFake: { type: HEAD_FAKE_TYPES.FLIPPED_ADVICE, defaultPrediction: `Stack all 4 veteran Seekers on the highest palisade watchtower to overpower the Huntsman.`, text: `Stacking high-significance fighters on the wall only concentrates the Sovereign's harvest beacon—dosing their Pale Cap salves with Slag-weevil fluid masks their Story Density below baseline until the 24-hour Scorn expires.`, partialPayoff: `Uses inverted progression stealth to starve the Pale Sovereign's harvest cycle.` }
            }
        ]
    });
}

export function synthesizeCanonicalCascade(context = {}) {
    const day = Math.max(1, Number(context.day ?? 1));
    const shiftCount = Math.max(0, Number(context.shiftCount ?? 0));
    const houseName = String(context.houseName || 'House Terminus');
    const houseId = String(context.houseId || 'terminus');
    const settlementName = String(context.settlementName || "World's End Gate");
    const fuelLeft = Math.max(1, Number(context.fuel ?? 4));
    const ticksLeft = Math.max(2, 15 - ((day - 1) % 14 + 1));
    const entropy = Math.round(Number(context.blindSpotEntropy ?? 42));
    const seed = (Number(context.seed) || hash32(`${houseId}|${settlementName}|${day}|${shiftCount}|${context.archetype || ''}`)) >>> 0;
    const rng = mulberry32(seed);
    const ctx = { day, shiftCount, houseId, houseName, settlementName, fuelLeft, ticksLeft, entropy, seed, collision: context.collision };

    const archetypes = ['FUEL_LEDGER_PARADOX', 'AQUIFER_MIRAGE_COLLAPSE', 'SIX_THOUSAND_YEAR_BOLT', 'PALE_CAP_CULTIVATION_TRAP'];
    const requested = String(context.archetype || '').toUpperCase();
    const chosen = requested === 'COLLISION_CASCADE'
        ? 'COLLISION_CASCADE'
        : (archetypes.includes(requested) ? requested : archetypes[Math.floor(rng() * archetypes.length)]);

    if (chosen === 'COLLISION_CASCADE') return buildCollisionCascade(ctx);
    if (chosen === 'FUEL_LEDGER_PARADOX') return buildFuelLedgerParadoxCascade(ctx);
    if (chosen === 'AQUIFER_MIRAGE_COLLAPSE') return buildAquiferMirageCascade(ctx);
    if (chosen === 'SIX_THOUSAND_YEAR_BOLT') return buildSixThousandYearBoltCascade(ctx);
    return buildPaleCapTrapCascade(ctx);
}

export function cascadeToFactPacketSpec(cascade) {
    if (!cascade) return null;
    const l1 = cascade.loops?.[0];
    return {
        packetType: 'FACT_DOSSIER',
        title: cascade.title,
        originHouse: cascade.houseName,
        targetHouse: cascade.houseName,
        source: `Cascading Story Loop Engine (${cascade.archetype} / Day ${cascade.day})`,
        owner: cascade.houseName,
        valueFuel: cascade.macroPayoff?.mechanicalOutcome?.fuelDelta ?? 2,
        valueRes: cascade.macroPayoff?.mechanicalOutcome?.storyDensityDelta ?? 6,
        coinValue: cascade.macroPayoff?.mechanicalOutcome?.talliesDelta ?? 30,
        commodity: 'siphon_vine_resin',
        costPaid: `${cascade.loops?.length || 2} Cascading Loop Cycles`,
        riskDesc: l1?.stakes?.text || cascade.macroPayoff?.text || 'Active Shift Narrative Tension'
    };
}

export function formatBeatForDialogueJuice(beat) {
    if (!beat) return '';
    if (beat.quadrant === LOOP_QUADRANTS.STAKES) return `[angry]{amber}${beat.text}{/amber}[pause]`;
    if (beat.quadrant === LOOP_QUADRANTS.BIG_QUESTION) return `[thinking]{cyan}${beat.text}{/cyan}`;
    if (beat.quadrant === LOOP_QUADRANTS.HEAD_FAKE) return `[surprised]{red}{shake}${beat.text}{/shake}{/red}[pause] {green}(Partial Payoff: ${beat.partialPayoff}){/green}`;
    if (beat.quadrant === LOOP_QUADRANTS.REHOOK) return `[surprised]{purple}${beat.text}{/purple}`;
    return `[happy]{gold}${beat.text}{/gold}`;
}

export const NARRATIVE_LAYERS = Object.freeze({
    LAYER_1_SUSTENANCE: Object.freeze({ level: 1, id: 'LAYER_1_SUSTENANCE', label: 'Layer 1: Sustenance & Logistics' }),
    LAYER_2_POLITICAL_TENSION: Object.freeze({ level: 2, id: 'LAYER_2_POLITICAL_TENSION', label: 'Layer 2: Political Tension' }),
    LAYER_3_EXISTENTIAL_THREAT: Object.freeze({ level: 3, id: 'LAYER_3_EXISTENTIAL_THREAT', label: 'Layer 3: Existential Threat' }),
    LAYER_4_COSMOLOGICAL_SHIFT: Object.freeze({ level: 4, id: 'LAYER_4_COSMOLOGICAL_SHIFT', label: 'Layer 4: Cosmological Shift' })
});

export const MYSTERY_THEMATIC_TAGS = Object.freeze({
    RUNIC_PIPELINE: 'RUNIC_PIPELINE',
    AQUIFER_SIPHON: 'AQUIFER_SIPHON',
    CHRONO_BLIND_SPOT: 'CHRONO_BLIND_SPOT',
    SOVEREIGN_CULTIVATION: 'SOVEREIGN_CULTIVATION',
    VOID_FRACTURE: 'VOID_FRACTURE',
    ECOLOGY_FLORA: 'ECOLOGY_FLORA',
    MIGRATION_LOGISTICS: 'MIGRATION_LOGISTICS'
});

const INDUSTRY_THEME_MAP = Object.freeze({
    conduit_rods: MYSTERY_THEMATIC_TAGS.RUNIC_PIPELINE,
    ironbark: MYSTERY_THEMATIC_TAGS.RUNIC_PIPELINE,
    abyssal_oil: MYSTERY_THEMATIC_TAGS.AQUIFER_SIPHON,
    siphon_resin: MYSTERY_THEMATIC_TAGS.AQUIFER_SIPHON,
    pale_caps: MYSTERY_THEMATIC_TAGS.SOVEREIGN_CULTIVATION,
    cardiac_catalysts: MYSTERY_THEMATIC_TAGS.SOVEREIGN_CULTIVATION,
    containment_defense: MYSTERY_THEMATIC_TAGS.CHRONO_BLIND_SPOT,
    basalt_tablets: MYSTERY_THEMATIC_TAGS.CHRONO_BLIND_SPOT
});

const THEME_ARCHETYPE_MAP = Object.freeze({
    RUNIC_PIPELINE: 'FUEL_LEDGER_PARADOX',
    AQUIFER_SIPHON: 'AQUIFER_MIRAGE_COLLAPSE',
    CHRONO_BLIND_SPOT: 'SIX_THOUSAND_YEAR_BOLT',
    SOVEREIGN_CULTIVATION: 'PALE_CAP_CULTIVATION_TRAP',
    VOID_FRACTURE: 'COLLISION_CASCADE',
    ECOLOGY_FLORA: 'PALE_CAP_CULTIVATION_TRAP',
    MIGRATION_LOGISTICS: 'AQUIFER_MIRAGE_COLLAPSE'
});

export function auditMysteryContainer(container) {
    const violations = [];
    if (!container || typeof container !== 'object') {
        return { valid: false, score: 0, violations: ['Mystery container is missing.'] };
    }
    const layer = Number(container.layer);
    if (![1, 2, 3, 4].includes(layer)) {
        violations.push(`Invalid narrative layer "${container.layer}" (must be 1..4).`);
    }
    const branches = Array.isArray(container.branches) ? container.branches : [];
    const minB = Number(container.minBranches ?? 2);
    const maxB = Number(container.maxBranches ?? 5);
    if (branches.length < minB || branches.length > maxB) {
        violations.push(`Branch cardinality out of range (${minB}..${maxB}): found ${branches.length}.`);
    }
    if (!String(container.rootCauseId || '').trim()) {
        violations.push('Causal Coherence violated: container must declare a shared rootCauseId.');
    }
    const clueIds = new Set();
    for (let i = 0; i < branches.length; i++) {
        const br = branches[i];
        const bDom = br.domainTag || br.thematicTag;
        if (!bDom || !Object.values(MYSTERY_THEMATIC_TAGS).includes(bDom)) {
            violations.push(`Branch ${br.branchLabel || i + 1} has invalid domainTag "${bDom}".`);
        }
        if (br.rootCauseId !== container.rootCauseId) {
            violations.push(`Branch ${br.branchLabel || i + 1} broke causal coherence (${br.rootCauseId} !== ${container.rootCauseId}).`);
        }
        if (!String(br.causalMechanism || '').trim()) {
            violations.push(`Branch ${br.branchLabel || i + 1} missing causalMechanism linking symptom to ${container.rootCauseId}.`);
        }
        if (!br.clueFactId) {
            violations.push(`Branch ${br.branchLabel || i + 1} missing irreversible clueFactId.`);
        } else {
            clueIds.add(br.clueFactId);
        }
        const casAudit = br.cascade?.audit || auditCascade(br.cascade);
        if (!casAudit.valid) {
            violations.push(`Branch ${br.branchLabel || i + 1} cascade audit failed: ${casAudit.violations.join('; ')}`);
        }
    }
    if (branches.length > 0 && clueIds.size !== branches.length) {
        violations.push('Each branch must seal a distinct irreversible clueFactId.');
    }
    if (!String(container.crossKeyFactId || '').trim()) {
        violations.push('Mystery container must declare a crossKeyFactId to unlock downstream house decks.');
    }
    return { valid: violations.length === 0, score: Math.max(0, 100 - violations.length * 15), violations };
}

function _buildMysteryBranchCascade(bd, idx, params) {
    const { containerId, archetype, thematicTag, day, shiftCount, houseId, houseName, settlementName, seed, layer, nextLabel } = params;
    const clueFactId = `clue_${containerId}_${bd.branchLabel}`;
    return createCascade({
        id: `${containerId}_br${bd.branchLabel}`,
        archetype, title: `[Branch ${bd.branchLabel}/${thematicTag}] ${bd.focus}`,
        formatProfile: 'GAME_SHIFT_ARC', day: day + idx, shiftCount, houseId, houseName, settlementName, seed: seed + idx * 97,
        macroPayoff: {
            text: `Sealing Branch ${bd.branchLabel} (${thematicTag}) locks ${clueFactId} into the RealityVault and clarifies ${houseName}'s role at ${settlementName}.`,
            mechanicalOutcome: { talliesDelta: 15 + idx * 8, storyDensityDelta: 3 + idx, fuelDelta: idx === 0 ? 1 : 0, nudge: computeSystemicNudge(1.8 + idx * 0.5, 'storyDensity', 'blindSpotEntropy') },
            nextArcHook: nextLabel ? `But ${clueFactId} points straight toward Branch ${nextLabel} before Shift #${shiftCount + 1}.` : `All 3 ${thematicTag} clues converge on ${houseName}'s Layer ${layer} Truth.`
        },
        loops: [
            {
                cadenceSec: bd.cadenceStart, truthLayer: TRUTH_LAYERS.FACTS,
                stakes: { text: `${bd.focus} leaves ${bd.lever} unaccounted for in ${settlementName}'s Rúnakefli before Shift #${shiftCount + 1}.`, concreteLever: bd.lever, leverType: 'RISK' },
                bigQuestion: { text: `Why did ${bd.commodity} telemetry diverge at ${settlementName} while ${houseName}'s official seal read intact?`, frame: QUESTION_FRAMES.PARADOX },
                headFake: { type: idx === 0 ? HEAD_FAKE_TYPES.WRONG_CULPRIT : HEAD_FAKE_TYPES.FALSE_SUMMIT, defaultPrediction: `Routine caravan delay or outer mist interference caused the ${bd.commodity} mismatch.`, text: `No caravan failed on the road; the discrepancy formed inside ${settlementName}'s own ${bd.role.toLowerCase()} loop under ${thematicTag}.`, partialPayoff: `Excludes external bandits and isolates ${clueFactId} inside ${settlementName}.` },
                rehook: { connector: REHOOK_CONNECTORS.THEREFORE, text: `Therefore auditing ${bd.commodity} exposes 1 hidden counter-weight tied to ${thematicTag}.`, patternInterrupt: { visualCue: 'LEDGER_INK_RED_FLASH', audioCue: 'TALLY_STICK_SNAP' } }
            },
            {
                cadenceSec: bd.cadenceEnd, escalationAxis: idx === 2 ? ESCALATION_AXES.LAYER_OF_TRUTH : ESCALATION_AXES.SPECIFICITY, truthLayer: idx === 2 ? TRUTH_LAYERS.INSIGHT_PAYOFF : TRUTH_LAYERS.HIDDEN_MECHANIC,
                stakes: { text: `Only ${bd.cadenceEnd} hours remain to verify ${clueFactId} using 2 Basalt tablets before the ${thematicTag} pressure rebounds.`, concreteLever: `${bd.cadenceEnd}h / 2 Basalt tablets`, leverType: 'CONTRAST' },
                bigQuestion: { text: `How does ${clueFactId} connect ${houseName}'s ${bd.commodity} quota to the wider Layer ${layer} pattern?`, frame: QUESTION_FRAMES.HIDDEN_LEVER },
                headFake: { type: idx === 1 ? HEAD_FAKE_TYPES.FLIPPED_ADVICE : HEAD_FAKE_TYPES.ZOOM_OUT_SHIFT, defaultPrediction: `Adding more ${bd.commodity} restores balance immediately.`, text: `Pumping extra ${bd.commodity} feeds the anomaly—inverting the valve sequence seals ${clueFactId} permanently into the RealityVault.`, partialPayoff: `Seals irreversible clue ${clueFactId} for Layer ${layer} deduction.` }
            }
        ]
    });
}

export function generateMysteryBranches(spec = {}) {
    const day = Math.max(1, Number(spec.day ?? 1));
    const shiftCount = Math.max(0, Number(spec.shiftCount ?? Math.floor((day - 1) / 14)));
    const layer = Math.max(1, Math.min(4, Number(spec.layer ?? 3)));
    const houseId = String(spec.houseId || 'terminus');
    const houseName = String(spec.houseName || 'House Terminus');
    const settlementName = String(spec.settlementName || "World's End Gate");
    const industry = String(spec.industry || 'containment_defense');
    const primaryDomain = (spec.thematicTag && Object.values(MYSTERY_THEMATIC_TAGS).includes(spec.thematicTag))
        ? spec.thematicTag
        : (INDUSTRY_THEME_MAP[industry] || MYSTERY_THEMATIC_TAGS.CHRONO_BLIND_SPOT);
    const seed = (Number(spec.seed) || hash32(`${houseId}|${primaryDomain}|L${layer}|${day}`)) >>> 0;
    const containerId = spec.id || `mys_${hash32(`${houseId}|${primaryDomain}|${layer}|${seed}`)}`;
    const rootCauseId = String(spec.rootCauseId || `cause_${houseId}_${primaryDomain}_L${layer}`);
    const archetype = spec.archetype || THEME_ARCHETYPE_MAP[primaryDomain] || 'FUEL_LEDGER_PARADOX';
    const fuelLeft = Math.max(1, Number(spec.fuel ?? 4));
    const entropy = Math.round(Number(spec.blindSpotEntropy ?? 42));

    const defaultCount = layer === 1 ? 2 : (layer >= 4 ? 4 : 3);
    const branchCount = Math.max(1, Math.min(5, Number(spec.branchCount ?? defaultCount)));
    const crossDomainPool = [
        { domainTag: primaryDomain, role: 'PRIMARY_INFRASTRUCTURE', commodity: 'Siphon-Vine cold resin', lever: `${fuelLeft + 2}L cold resin variance`, focus: `Missing ${houseName} courier tally at ${settlementName}'s outer weighbridge`, mechanism: `Sub-surface pressure drop from ${rootCauseId} destabilized ${houseName}'s primary conduit.` },
        { domainTag: MYSTERY_THEMATIC_TAGS.ECOLOGY_FLORA, role: 'ECOLOGICAL_DECAY', commodity: 'Pale Cap extracts', lever: `3 blighted groves / ${Math.max(2, 14 - (day % 14))}h window`, focus: `Pale Cap spore rings dying radially around ${settlementName}'s lower soil shelf`, mechanism: `Hydrological/thermal bleed from ${rootCauseId} poisoned the root-mycelium layer.` },
        { domainTag: MYSTERY_THEMATIC_TAGS.MIGRATION_LOGISTICS, role: 'MIGRATION_DISRUPTION', commodity: 'Ironbark dust', lever: `${Math.max(15, entropy)}% Blind-Spot Entropy / 50-ton anchor pin`, focus: `Caravan pack-hounds and wild stags abandoning ${settlementName}'s northern ridge`, mechanism: `Low-frequency shear emitted by ${rootCauseId} drove wildlife and convoys off the northern trail.` },
        { domainTag: MYSTERY_THEMATIC_TAGS.AQUIFER_SIPHON, role: 'HYDROLOGICAL_SHIFT', commodity: 'Slag-weevil fluid', lever: `18% inward siphon surge / 2 Basalt tablets`, focus: `Subterranean aquifer reversing flow beneath ${settlementName}'s eastern cistern`, mechanism: `Cavitation sink along ${rootCauseId} pulled surface water inward toward the Forest Attractor.` },
        { domainTag: MYSTERY_THEMATIC_TAGS.CHRONO_BLIND_SPOT, role: 'LEDGER_ANOMALY', commodity: 'Basalt tablets', lever: `7 skipped ledger hours / 19 Noble Seats`, focus: `Rúnakefli notch intervals drifting out of phase with ${houseName}'s bell watch`, mechanism: `Time-slip resonance around ${rootCauseId} desynchronized local shift tallies.` }
    ];

    const customSpecs = Array.isArray(spec.branchSpecs) ? spec.branchSpecs : null;
    const labels = ['A', 'B', 'C', 'D', 'E'];
    const selected = customSpecs ? customSpecs.slice(0, 5) : crossDomainPool.slice(0, branchCount);

    const branches = selected.map((bd, idx) => {
        const label = bd.branchLabel || labels[idx] || String(idx + 1);
        const domainTag = bd.domainTag || primaryDomain;
        const clueFactId = `clue_${containerId}_${label}`;
        const prevClue = idx > 0 ? `clue_${containerId}_${labels[idx - 1]}` : null;
        const cas = _buildMysteryBranchCascade({
            branchLabel: label, role: bd.role || 'SYMPTOM',
            cadenceStart: Math.max(8, 20 - idx * 3), cadenceEnd: Math.max(5, 13 - idx * 2),
            commodity: bd.commodity || 'Siphon-Vine cold resin', lever: bd.lever || `${fuelLeft + 2}L variance`,
            focus: bd.focus || `${domainTag} anomaly near ${settlementName}`
        }, idx, {
            containerId, archetype: THEME_ARCHETYPE_MAP[domainTag] || archetype, thematicTag: domainTag,
            day, shiftCount, houseId, houseName, settlementName, seed, layer,
            nextLabel: idx < selected.length - 1 ? (selected[idx + 1].branchLabel || labels[idx + 1]) : null
        });
        return {
            branchIndex: idx, branchLabel: label, role: bd.role || 'SYMPTOM',
            domainTag, thematicTag: domainTag, rootCauseId,
            causalMechanism: bd.mechanism || `Systemic symptom linked directly to ${rootCauseId}.`,
            clueFactId, requiresClueIds: prevClue ? [prevClue] : [],
            solved: false, solvedAtDay: null, cascade: cas
        };
    });

    const container = {
        id: containerId, layer, thematicTag: primaryDomain, rootCauseId,
        minBranches: Number(spec.minBranches ?? (layer === 1 ? 1 : 2)), maxBranches: Number(spec.maxBranches ?? 5),
        archetype, houseId, houseName, settlementName, day, shiftCount, seed,
        requiredCrossKeyId: spec.requiredCrossKeyId || null,
        crossKeyFactId: spec.crossKeyFactId || `key_${houseId}_${primaryDomain}_L${layer}`,
        branches, sealedClues: [], status: 'ACTIVE', resolutionKind: null,
        missedInterventions: [], realityBreachTriggered: false, partialBreachApplied: false,
        macroPayoffSummary: `${houseName} (${settlementName}) Layer ${layer} causal nexus (${rootCauseId}) across ${branches.length} cross-domain branches.`
    };
    container.audit = auditMysteryContainer(container);
    return container;
}

export function resolveMysteryBranch(container, branchIndex = 0, playerBet = null, day = null) {
    if (!container || !Array.isArray(container.branches)) return { ok: false, reason: 'INVALID_CONTAINER' };
    const br = container.branches[branchIndex];
    if (!br) return { ok: false, reason: 'INVALID_BRANCH_INDEX' };
    if (br.solved) return { ok: true, alreadySolved: true, clueFactId: br.clueFactId, container };
    let guard = 0;
    while (br.cascade.runtime.status !== 'RESOLVED' && guard < 20) { advanceLoopBeat(br.cascade, playerBet); guard++; }
    br.solved = true;
    br.solvedAtDay = Number(day ?? container.day ?? 1);
    if (!container.sealedClues.includes(br.clueFactId)) container.sealedClues.push(br.clueFactId);
    return {
        ok: true, alreadySolved: false, branchLabel: br.branchLabel, clueFactId: br.clueFactId,
        sealedCount: container.sealedClues.length, allBranchesSolved: container.sealedClues.length === container.branches.length,
        nudge: br.cascade.macroPayoff?.mechanicalOutcome?.nudge || computeSystemicNudge(2.0)
    };
}

export function attemptMajorMysteryResolution(container, day = null, simState = {}) {
    if (!container || !Array.isArray(container.branches)) return { ok: false, reason: 'INVALID_CONTAINER' };
    if (container.status === 'RESOLVED') {
        return { ok: true, alreadyResolved: true, resolutionKind: container.resolutionKind, container };
    }
    const total = container.branches.length;
    const solvedCount = container.sealedClues.length;
    const fullDeduction = solvedCount >= total;
    container.status = 'RESOLVED';
    container.resolvedAtDay = Number(day ?? container.day ?? 1);

    if (fullDeduction) {
        container.resolutionKind = 'FULL_DEDUCTION_RESOLVED';
        container.missedInterventions = [];
        container.realityBreachTriggered = false;
        container.partialBreachApplied = false;
        return {
            ok: true, resolutionKind: 'FULL_DEDUCTION_RESOLVED', partialBreach: false, realityBreach: false,
            missedInterventions: [], sealedClues: [...container.sealedClues], mintedCrossKeyId: container.crossKeyFactId,
            nextLayerUnlocked: Math.min(4, container.layer + 1), penalty: null,
            nudge: computeSystemicNudge(3.5, 'storyDensity', 'worldContinuity')
        };
    }

    // Incomplete investigation: world proceeds via its actual systemic pressures, NOT artificial quest-punishment breaches
    const missed = container.branches.filter(b => !b.solved).map(b => ({
        branchLabel: b.branchLabel, domainTag: b.domainTag || b.thematicTag, rootCauseId: b.rootCauseId,
        consequence: `Unmitigated ${b.role.toLowerCase()} pressure from ${b.rootCauseId}`
    }));
    const diss = Number(simState.geologicalDissonance ?? 0);
    const taint = Number(simState.voidTaint ?? 0);
    const ent = Number(simState.blindSpotEntropy ?? 0);
    const breachJustified = diss >= 0.65 || taint >= 0.80 || ent >= 85;

    container.missedInterventions = missed;
    container.realityBreachTriggered = breachJustified;
    container.partialBreachApplied = breachJustified;
    container.resolutionKind = breachJustified ? 'REALITY_BREACH_MANIFESTED' : 'UNMITIGATED_SYSTEMIC_CONSEQUENCE';

    const missing = total - solvedCount;
    return {
        ok: true,
        resolutionKind: container.resolutionKind,
        partialBreach: breachJustified,
        realityBreach: breachJustified,
        missedInterventions: missed,
        sealedClues: [...container.sealedClues],
        mintedCrossKeyId: container.crossKeyFactId,
        nextLayerUnlocked: Math.min(4, container.layer + 1),
        penalty: breachJustified
            ? { reason: 'SIMULATION_CAUSAL_THRESHOLD', geologicalDissonance: diss, voidTaint: taint, blindSpotEntropy: ent }
            : { reason: 'MISSED_INTERVENTION_COST', fuelDrain: missing, scrutinySpike: missing * 8, missingBranches: missing },
        nudge: computeSystemicNudge(2.2 + missing * 0.6, 'barrierFuelUnits', 'crownScrutiny')
    };
}

export function createHouseMysteryDeck(houseSpec = {}) {
    const houseId = String(houseSpec.houseId || 'terminus');
    const houseName = String(houseSpec.houseName || 'House Terminus');
    const settlementName = String(houseSpec.settlementName || "World's End Gate");
    const industry = String(houseSpec.industry || 'containment_defense');
    const baseTheme = INDUSTRY_THEME_MAP[industry] || MYSTERY_THEMATIC_TAGS.CHRONO_BLIND_SPOT;
    const cards = [1, 2, 3, 4].map((layer) => ({
        cardId: `deck_${houseId}_L${layer}`, layer, houseId, houseName, settlementName, industry,
        thematicTag: layer === 4 ? MYSTERY_THEMATIC_TAGS.VOID_FRACTURE : baseTheme,
        requiredCrossKeyId: layer === 1 ? (houseSpec.initialRequiredKeyId || null) : `key_${houseId}_${baseTheme}_L${layer - 1}`,
        drawn: false, resolved: false
    }));
    return { houseId, houseName, settlementName, industry, cards, drawnCount: 0, resolvedCount: 0 };
}

export function drawFromMysteryDeck(deck, context = {}) {
    if (!deck || !Array.isArray(deck.cards)) return { ok: false, reason: 'INVALID_DECK' };
    const unlockedKeys = new Set(context.unlockedKeys || []);
    const nextCard = deck.cards.find(c => !c.drawn && (!c.requiredCrossKeyId || unlockedKeys.has(c.requiredCrossKeyId)));
    if (!nextCard) {
        const lockedCard = deck.cards.find(c => !c.drawn);
        return lockedCard
            ? { ok: false, reason: 'KEY_LOCKED', requiredCrossKeyId: lockedCard.requiredCrossKeyId, card: lockedCard }
            : { ok: false, reason: 'DECK_EMPTY' };
    }
    nextCard.drawn = true;
    deck.drawnCount += 1;
    const container = generateMysteryBranches({
        layer: nextCard.layer, houseId: deck.houseId, houseName: deck.houseName, settlementName: deck.settlementName,
        industry: deck.industry, thematicTag: nextCard.thematicTag, requiredCrossKeyId: nextCard.requiredCrossKeyId,
        day: context.day ?? 1, shiftCount: context.shiftCount ?? 0, fuel: context.fuel ?? 4,
        blindSpotEntropy: context.blindSpotEntropy ?? 42, seed: context.seed
    });
    return { ok: true, card: nextCard, container, remaining: deck.cards.filter(c => !c.drawn).length };
}

export class StoryLoopEngineClass {
    constructor() {
        this.activeCascades = [];
        this.resolvedCascades = [];
    }

    createCascade(spec) {
        return createCascade(spec);
    }

    synthesizeCanonicalCascade(context = {}) {
        const cascade = synthesizeCanonicalCascade(context);
        this.activeCascades.unshift(cascade);
        if (this.activeCascades.length > 16) this.activeCascades.length = 16;
        rootScope.EventBus?.emit('STORY_CASCADE_GENERATED', cascade);
        return cascade;
    }

    getCurrentBeat(cascade) {
        return getCurrentBeat(cascade);
    }

    advanceLoopBeat(cascade, playerBet = null) {
        const res = advanceLoopBeat(cascade, playerBet);
        if (res.resolved && cascade) {
            const idx = this.activeCascades.findIndex(c => c.id === cascade.id);
            if (idx !== -1) this.activeCascades.splice(idx, 1);
            if (!this.resolvedCascades.some(c => c.id === cascade.id)) {
                this.resolvedCascades.unshift(cascade);
                if (this.resolvedCascades.length > 32) this.resolvedCascades.length = 32;
            }
            rootScope.EventBus?.emit('STORY_CASCADE_RESOLVED', cascade);
        } else if (res.ok) {
            rootScope.EventBus?.emit('STORY_CASCADE_BEAT', { cascade, ...res });
        }
        return res;
    }

    auditLoop(loop, index, prevLoop, isLastLoop) {
        return auditLoop(loop, index, prevLoop, isLastLoop);
    }

    auditCascade(cascade) {
        return auditCascade(cascade);
    }

    computeSystemicNudge(magnitude, scalarTarget, vectorTarget) {
        return computeSystemicNudge(magnitude, scalarTarget, vectorTarget);
    }

    cascadeToFactPacketSpec(cascade) {
        return cascadeToFactPacketSpec(cascade);
    }

    formatBeatForDialogueJuice(beat) {
        return formatBeatForDialogueJuice(beat);
    }

    generateMysteryBranches(spec = {}) {
        return generateMysteryBranches(spec);
    }

    resolveMysteryBranch(container, branchIndex = 0, playerBet = null, day = null) {
        return resolveMysteryBranch(container, branchIndex, playerBet, day);
    }

    attemptMajorMysteryResolution(container, day = null, simState = {}) {
        return attemptMajorMysteryResolution(container, day, simState);
    }

    createHouseMysteryDeck(houseSpec = {}) {
        return createHouseMysteryDeck(houseSpec);
    }

    drawFromMysteryDeck(deck, context = {}) {
        return drawFromMysteryDeck(deck, context);
    }

    auditMysteryContainer(container) {
        return auditMysteryContainer(container);
    }
}

const singleton = rootScope.StoryLoopEngine || new StoryLoopEngineClass();
rootScope.StoryLoopEngine = singleton;
export default singleton;


