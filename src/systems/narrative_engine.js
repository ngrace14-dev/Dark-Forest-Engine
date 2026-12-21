// ============================================================================
// Dark Forest Engine - Emergent Narrative Filter & Epistemic Side-Car Engine
// Pure JS / Zero Three.js / Zero DOM — Read-Only Simulation Firewall
// File: src/systems/narrative_engine.js
// ============================================================================

import fsp from 'node:fs/promises';
import path from 'node:path';
import StoryLoopEngine, {
    computeSystemicNudge,
    generateMysteryBranches,
    resolveMysteryBranch,
    attemptMajorMysteryResolution
} from './story_loop_engine.js';
import {
    DEFAULT_CONSTITUTION_PATH,
    DEFAULT_STORIES_DIR,
    sanitizeStoryId,
    resolveStoryPaths,
    loadConstitution,
    extractBandSnapshot,
    computeBandTuple,
    NarrativeEventBuffer,
    collectValidSimAndOverlayIds,
    validateBeatDeterministic,
    sliceContextForThread, computeBeatSignature } from './narrative_validator.js';

export {
    sanitizeStoryId,
    resolveStoryPaths,
    loadConstitution,
    extractBandSnapshot,
    computeBandTuple,
    NarrativeEventBuffer,
    collectValidSimAndOverlayIds,
    validateBeatDeterministic,
    sliceContextForThread
};

const rootScope = typeof window !== 'undefined' ? window : globalThis;

function hash32(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'df_narrative');
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function clamp01(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(1, Number(n.toFixed(4))));
}

export class NarrativeEngine {
    constructor(options = {}) {
        this.constitutionPath = options.constitutionPath || DEFAULT_CONSTITUTION_PATH;
        this.constitution = options.constitution || loadConstitution(this.constitutionPath);
        this.storiesDir = path.resolve(options.storiesDir || DEFAULT_STORIES_DIR);
        this.engineRef = options.engineRef || rootScope.CommanderEngine || null;
        this.narratorFn = typeof options.narratorFn === 'function' ? options.narratorFn : null;
        this.rubricFn = typeof options.rubricFn === 'function' ? options.rubricFn : null;
        this._locks = new Map();
        this._tmpSeq = 0;

        const rules = this.constitution.deterministic_rules || {};
        this.eventBuffer = new NarrativeEventBuffer({
            maxBufferSize: rules.max_buffer_size || 256,
            thresholdBands: rules.threshold_bands || {}
        });
    }

    async withStoryLock(storyId, fn) {
        const cleanId = sanitizeStoryId(storyId);
        const prev = this._locks.get(cleanId) || Promise.resolve();
        let release;
        const next = new Promise(resolve => { release = resolve; });
        const chained = prev.then(() => next);
        this._locks.set(cleanId, chained);
        await prev;
        try {
            return await fn(cleanId);
        } finally {
            release();
            if (this._locks.get(cleanId) === chained) {
                this._locks.delete(cleanId);
            }
        }
    }

    async _atomicWriteHot(hotPath, stateObj) {
        await fsp.mkdir(path.dirname(hotPath), { recursive: true });
        const tmpPath = `${hotPath}.${process.pid}.${++this._tmpSeq}.tmp`;
        await fsp.writeFile(tmpPath, JSON.stringify(stateObj, null, 2), 'utf8');
        await fsp.rename(tmpPath, hotPath);
    }

    async _appendColdLedger(ledgerPath, recordObj) {
        await fsp.mkdir(path.dirname(ledgerPath), { recursive: true });
        await fsp.appendFile(ledgerPath, `${JSON.stringify(recordObj)}\n`, 'utf8');
    }

    async _readHotState(storyId) {
        const { hotPath } = resolveStoryPaths(storyId, this.storiesDir);
        const raw = await fsp.readFile(hotPath, 'utf8');
        return JSON.parse(raw);
    }

    attachToEventBus(eventBus) {
        return this.eventBuffer.attachToEventBus(eventBus, this.engineRef);
    }

    async initStory(spec = {}) {
        const storyId = sanitizeStoryId(spec.story_id || 'dark_forest_arc');
        return this.withStoryLock(storyId, async () => {
            const { hotPath, ledgerPath } = resolveStoryPaths(storyId, this.storiesDir);
            const bandSnap = spec.initial_band_snapshot || extractBandSnapshot(this.engineRef);
            const day = Number(spec.day ?? rootScope.EngineParams?.worldDay ?? 1);
            const shift = Math.floor((Math.max(1, day) - 1) / 14);
            const observerId = String(spec.observer_id || 'audience_surface');

            const initialFacts = {
                fact_chain_dependency: {
                    id: 'fact_chain_dependency',
                    text: 'Every chained settlement depends on weekly Runic Barrier Fuel deliveries from House Aethel.',
                    visibility: 'public',
                    hostOnly: false
                },
                settlement_7_epitaph: {
                    id: 'settlement_7_epitaph',
                    text: 'Settlement #7 (Epitaph) operates fuel-independently inside the Mountain Event Horizon (r=185km).',
                    visibility: 'hidden',
                    hostOnly: false,
                    surfaceCover: 'Aegis Rest (Outer Ward) registry discrepancy (1/21st ledger variance)'
                },
                ...(spec.world_facts || {})
            };

            const initialOverlay = {
                [observerId]: {
                    fact_chain_dependency: {
                        factId: 'fact_chain_dependency',
                        visibleToObserver: true,
                        beliefText: initialFacts.fact_chain_dependency.text,
                        discoveredAtDay: day,
                        sourceEvent: 'INIT'
                    },
                    ...(spec.initial_beliefs || {})
                }
            };

            const state = {
                schema_version: 1,
                story_id: storyId,
                status: 'active',
                narrate: Boolean(spec.narrate ?? false),
                seed: Number(spec.seed ?? hash32(storyId)) >>> 0,
                step_count: 0,
                cursor: {
                    day,
                    shift,
                    objectiveYear: 18000 + Math.floor(day / 365),
                    perceivedYear: 12000 + Math.floor(day / 365)
                },
                world_facts: initialFacts,
                epistemic_belief_overlay: initialOverlay,
                clocks: {
                    clk_shift_cycle: { label: '14-Day Shift Reconfiguration', value: 14 - (day % 14), threshold: 0, delta_per_step: -1 },
                    clk_fuel_runway: { label: 'Barrier Fuel Runway', value: bandSnap.barrierFuelUnits, threshold: 12, delta_per_step: 0 },
                    ...(spec.clocks || {})
                },
                threads: spec.threads || {
                    thr_primary_watch: {
                        id: 'thr_primary_watch',
                        parent_id: null,
                        status: 'open',
                        urgency: 0.55,
                        focal_pressure_id: 'pressure:barrierFuelUnits',
                        observer_id: observerId,
                        stakes: 'Runic barrier reserves govern whether the 50-ton bedrock chains hold through the next Shift.',
                        big_question: 'Which pressure fractures first before the 14-day Shift arrives?',
                        expected_path: 'Routine Crown quota fulfillment.',
                        last_axis: null,
                        last_expected_path: null,
                        age_steps: 0,
                        createdDay: day,
                        lastActivityDay: day
                    }
                },
                pressure_cooldowns: {},
                beat_signature_ledger: {},
                tempo_state: { current: 'simmer', hold_steps: 0, last_heat: 0.55 },
                mystery_state: {
                    current_layer: 1,
                    tension: 0.25,
                    last_major_day: day,
                    sealed_clues: [],
                    unlocked_keys: [],
                    partial_breaches: 0,
                    layer_3_resolved: 0,
                    active_container_summary: null
                },
                last_band_snapshot: bandSnap,
                recent_summaries: [],
                last_checkpoint: { step: 0, step_status: 'initialized' }
            };

            await fsp.mkdir(path.dirname(ledgerPath), { recursive: true });
            await fsp.writeFile(ledgerPath, `${JSON.stringify({
                record_type: 'INIT',
                schema_version: 1,
                story_id: storyId,
                day,
                shift,
                narrate: state.narrate,
                cursor: state.cursor
            })}\n`, 'utf8');
            await this._atomicWriteHot(hotPath, state);
            return structuredClone(state);
        });
    }
    _applyEpistemicPromotions(candidateState, events, day) {
        const fw = this.constitution.deterministic_rules?.epistemic_firewall || {};
        const overlay = candidateState.epistemic_belief_overlay;
        const reveals = [];

        const ensureObserver = (obsId) => {
            if (!overlay[obsId]) overlay[obsId] = {};
            return overlay[obsId];
        };

        for (const ev of events) {
            if (ev.eventType === 'REVEAL_EPITAPH_COORDINATES') {
                const entropy = Number(ev.meta?.entropy ?? candidateState.last_band_snapshot?.blindSpotEntropy ?? 0);
                if (entropy >= (fw.epitaph_reveal_entropy_threshold || 85)) {
                    const surf = ensureObserver('audience_surface');
                    surf.settlement_7_epitaph = {
                        factId: 'settlement_7_epitaph',
                        visibleToObserver: true,
                        beliefText: candidateState.world_facts.settlement_7_epitaph?.text || 'Settlement #7 (Epitaph) exposed at r=185km.',
                        discoveredAtDay: day,
                        sourceEvent: ev.eventId
                    };
                    reveals.push({ observerId: 'audience_surface', factId: 'settlement_7_epitaph', eventId: ev.eventId });
                }
            } else if (ev.eventType === 'CARRIER_INTEL_ARRIVED') {
                const targetObs = `node_${ev.meta.currentNodeId}`;
                const obsMap = ensureObserver(targetObs);
                const fid = ev.meta.packetId || ev.eventId;
                if (!candidateState.world_facts[fid]) {
                    candidateState.world_facts[fid] = {
                        id: fid,
                        text: ev.meta.title || 'Arrived courier dispatch',
                        visibility: 'scoped',
                        scopeHouse: ev.meta.targetHouse || null,
                        hostOnly: false
                    };
                }
                obsMap[fid] = {
                    factId: fid,
                    visibleToObserver: true,
                    beliefText: `${ev.meta.title} [${ev.meta.claimState}]`,
                    distortionScore: Number(ev.meta.distortionScore || 0),
                    discoveredAtDay: day,
                    sourceEvent: ev.eventId
                };
                reveals.push({ observerId: targetObs, factId: fid, eventId: ev.eventId });
            } else if (ev.eventType === 'FACT_DISCOVERED' || ev.eventType === 'PACKET_CALIBRATED') {
                const fid = ev.meta.factId || ev.eventId;
                const obsId = ev.meta.owner ? `house:${ev.meta.owner}` : 'audience_surface';
                if (!candidateState.world_facts[fid]) {
                    candidateState.world_facts[fid] = {
                        id: fid,
                        text: ev.meta.title || 'Verified dossier finding',
                        visibility: 'scoped',
                        scopeHouse: ev.meta.targetHouse || null,
                        hostOnly: false
                    };
                }
                ensureObserver(obsId)[fid] = {
                    factId: fid,
                    visibleToObserver: true,
                    beliefText: candidateState.world_facts[fid].text,
                    discoveredAtDay: day,
                    sourceEvent: ev.eventId
                };
                reveals.push({ observerId: obsId, factId: fid, eventId: ev.eventId });
            } else if (ev.eventType === 'FACT_RESOLVED') {
                const fid = ev.meta.factId || ev.eventId;
                const verb = String(ev.meta.verb || '').toUpperCase();
                if (verb === 'PUBLISH') {
                    ensureObserver('audience_surface')[fid] = {
                        factId: fid,
                        visibleToObserver: true,
                        beliefText: candidateState.world_facts[fid]?.text || ev.meta.title || 'Published dossier',
                        discoveredAtDay: day,
                        sourceEvent: ev.eventId
                    };
                    reveals.push({ observerId: 'audience_surface', factId: fid, eventId: ev.eventId });
                } else if (verb === 'LEAK' && ev.meta.targetHouse) {
                    const obsId = `house:${ev.meta.targetHouse}`;
                    ensureObserver(obsId)[fid] = {
                        factId: fid,
                        visibleToObserver: true,
                        beliefText: candidateState.world_facts[fid]?.text || ev.meta.title || 'Leaked dossier',
                        discoveredAtDay: day,
                        sourceEvent: ev.eventId
                    };
                    reveals.push({ observerId: obsId, factId: fid, eventId: ev.eventId });
                }
            }
        }
        return reveals;
    }

    _selectTempoWithHysteresis(candidateState, activeThread, hasBeliefCollision, openCount) {
        const bands = this.constitution.deterministic_rules?.tempo_hysteresis_bands || {};
        const prevTempo = candidateState.tempo_state?.current || 'simmer';
        const holdSteps = Number(candidateState.tempo_state?.hold_steps || 0);
        const minHold = Number(bands.min_hold_steps ?? 2);
        const urgency = Number(activeThread?.urgency ?? 0.5);

        let proposed = prevTempo;
        if (hasBeliefCollision && bands.pivot_requires_belief_gap !== false) {
            proposed = 'pivot';
        } else if (openCount >= (bands.cascade_min_linked_threads ?? 2) && urgency >= 0.60) {
            proposed = 'cascade';
        } else if (urgency >= (bands.spike_enter_urgency ?? 0.72)) {
            proposed = 'spike';
        } else if (urgency <= (bands.aftermath_enter_urgency ?? 0.18)) {
            proposed = 'aftermath';
        } else if (urgency <= (bands.simmer_max_urgency ?? 0.48)) {
            proposed = 'simmer';
        } else if (prevTempo === 'spike' && urgency < (bands.spike_exit_urgency ?? 0.58)) {
            proposed = 'simmer';
        } else if (prevTempo === 'aftermath' && urgency > (bands.aftermath_exit_urgency ?? 0.25)) {
            proposed = 'simmer';
        }

        const isCriticalOverride = (proposed === 'spike' && urgency >= 0.85) || (proposed === 'pivot' && hasBeliefCollision);
        if (proposed !== prevTempo && holdSteps < minHold && !isCriticalOverride) {
            return { tempo: prevTempo, hold_steps: holdSteps + 1 };
        }
        return {
            tempo: proposed,
            hold_steps: proposed === prevTempo ? holdSteps + 1 : 1
        };
    }

    _deriveExpectedPath(primaryEvent, targetThread, groundedIds, shift) {
        const subject = groundedIds[0] || targetThread.focal_pressure_id || 'perimeter';
        if (!primaryEvent) {
            return `Watch holds ${subject} within nominal band through Shift ${shift + 1}.`;
        }
        const m = primaryEvent.meta || {};
        switch (primaryEvent.eventType) {
            case 'PRESSURE_BAND_CROSSED':
                return `Ward crews stabilize ${m.metric || subject} after band shift (${m.fromBand ?? '?'}->${m.toBand ?? '?'}) before Shift ${shift + 1}.`;
            case 'PROCEDURAL_COLLISION_EXECUTED':
                return `Garrison contains ${m.eventName || m.anchor || subject} collision before secondary rebound escalates.`;
            case 'CRISIS_TRIGGERED':
                return `Command resolves ${m.title || subject} in ${m.boundSettlement || m.boundHouseId || 'active ward'} within Shift ${shift + 1}.`;
            case 'WAR_BOARD_MUTATED':
                return `Chancery holds ${m.house || subject} posture (${m.status || 'SHIFT'}, power ${m.power ?? '?'}) without wider escalation.`;
            case 'CARRIER_INTEL_ARRIVED':
                return `Archive verifies ${m.packetType || 'dispatch'} (${m.title || subject}) at ${m.targetHouse || 'receiving ward'} before rumor spreads.`;
            case 'FACT_DISCOVERED':
            case 'FACT_RESOLVED':
            case 'PACKET_CALIBRATED':
                return `Directorate contains dossier ${m.factId || subject} (${m.verb || primaryEvent.eventType}) without public leak.`;
            case 'EMISSARY_ARRIVED':
            case 'INQUEST_VERDICT_RENDERED':
                return `Chancery settles ${m.senderHouse || m.suspectName || subject} petition before Shift ${shift + 1}.`;
            case 'FERAL_WENDIGO_CANDIDATE_QUEUED':
            case 'FERAL_WENDIGO_RISEN':
                return `Wardens isolate ${m.name || subject} breach outside settlement perimeter.`;
            case 'REVEAL_EPITAPH_COORDINATES':
                return `Illusion wards keep Settlement #7 anomaly at r=185km concealed below entropy threshold.`;
            default:
                return `Watch stabilizes ${primaryEvent.eventType} impact on ${subject} before Shift ${shift + 1}.`;
        }
    }

    _buildStructuralBeat(candidateState, events, options = {}) {
        const rules = this.constitution.deterministic_rules || {};
        const day = Number(options.day ?? candidateState.cursor.day ?? 1);
        const cooldownTicks = Number(rules.pressure_cooldown_ticks ?? 14);
        const observerId = String(options.observer_id || 'audience_surface');
        const openThreads = Object.values(candidateState.threads).filter(t => t.status === 'open');

        let targetThread = options.thread_id && candidateState.threads[options.thread_id];
        if (!targetThread) {
            const lastBeat = candidateState.recent_summaries?.[candidateState.recent_summaries.length - 1];
            const incomingPressure = events[0]?.pressureId || null;
            const scored = openThreads.map(t => {
                const lastUsedDay = candidateState.pressure_cooldowns[t.focal_pressure_id] ?? -9999;
                const onCooldown = (day - lastUsedDay) < cooldownTicks;
                const repeatPenalty = lastBeat && t.id === lastBeat.thread_id ? 0.30 : 0;
                const matchBoost = incomingPressure && t.focal_pressure_id === incomingPressure ? 0.25 : 0;
                const freshChildBoost = (t.age_steps || 0) === 0 && t.parent_id ? 0.15 : 0;
                const score = Number(t.urgency || 0.5) + matchBoost + freshChildBoost - (onCooldown ? 0.35 : 0) - repeatPenalty;
                return { thread: t, score };
            }).sort((a, b) => b.score - a.score);
            targetThread = scored[0]?.thread || openThreads[0];
        }
        if (!targetThread) {
            targetThread = {
                id: `thr_auto_${day}`,
                parent_id: null,
                status: 'open',
                urgency: 0.45,
                focal_pressure_id: 'pressure:barrierFuelUnits',
                observer_id: observerId,
                stakes: 'Perimeter wards require calibration before the next Shift.',
                big_question: 'Can the settlement hold without triggering a chain fracture?',
                expected_path: 'Standard perimeter watch.',
                last_axis: null,
                last_expected_path: null,
                age_steps: 0,
                createdDay: day,
                lastActivityDay: day
            };
            candidateState.threads[targetThread.id] = targetThread;
        }

        const primaryEvent = events[0] || null;
        const allowedAxes = rules.allowed_axes || ['stakes_severity', 'specificity', 'layer_of_truth', 'belief_gap', 'causal_rebound'];
        const prevAxisIdx = targetThread.last_axis ? allowedAxes.indexOf(targetThread.last_axis) : -1;
        const nextAxis = allowedAxes[(prevAxisIdx + 1) % allowedAxes.length];

        const fw = rules.epistemic_firewall || {};
        const hostOnlySet = new Set(fw.host_only_ids || []);
        const validIds = collectValidSimAndOverlayIds(candidateState, this.engineRef, events);
        const rawGrounded = [];
        if (primaryEvent) {
            for (const gid of (primaryEvent.groundedIds || [])) {
                if (observerId !== 'host_only' && hostOnlySet.has(gid)) continue;
                if (gid === (fw.epitaph_id || 'settlement_7_epitaph') && observerId !== 'host_only') {
                    const entropy = Number(candidateState.last_band_snapshot?.blindSpotEntropy ?? 0);
                    const known = Boolean(candidateState.epistemic_belief_overlay?.[observerId]?.[gid]?.visibleToObserver);
                    if (!known && entropy < (fw.epitaph_reveal_entropy_threshold || 85)) continue;
                }
                if (validIds.has(gid)) rawGrounded.push(gid);
            }
        }
        if (rawGrounded.length === 0) {
            const fallbackId = targetThread.focal_pressure_id && validIds.has(targetThread.focal_pressure_id) && !hostOnlySet.has(targetThread.focal_pressure_id)
                ? targetThread.focal_pressure_id
                : 'fact_chain_dependency';
            rawGrounded.push(fallbackId);
        }
        const groundedIds = Array.from(new Set(rawGrounded));

        const hasBeliefCollision = events.some(e => e.eventType === 'FACT_DISCOVERED' || e.eventType === 'FACT_RESOLVED' || e.eventType === 'REVEAL_EPITAPH_COORDINATES' || e.eventType === 'CARRIER_INTEL_ARRIVED');
        const tempoPick = this._selectTempoWithHysteresis(candidateState, targetThread, hasBeliefCollision, openThreads.length);
        const tempo = tempoPick.tempo;

        const mutations = [];
        const newFactId = `fact_beat_${day}_${candidateState.step_count + 1}`;
        const childThreadId = `thr_child_${day}_${candidateState.step_count + 1}`;
        const shouldSpawnChild = Boolean(primaryEvent && primaryEvent.priority >= 4 && openThreads.length <= (rules.max_open_threads || 6));

        mutations.push({
            op: 'add_fact',
            id: newFactId,
            text: primaryEvent
                ? `Day ${day} [${primaryEvent.eventType}] shifted ${primaryEvent.pressureId} (${groundedIds.join(', ')}).`
                : `Day ${day} watch confirmed pressure state on ${groundedIds[0]}.`,
            visibility: 'public'
        });

        const nextUrgency = clamp01(
            primaryEvent?.priority >= 5 ? Math.min(0.95, Number(targetThread.urgency || 0.5) + 0.18)
                : Math.max(0.15, Number(targetThread.urgency || 0.5) + (primaryEvent ? 0.06 : -0.08))
        );
        mutations.push({
            op: 'update_thread',
            id: targetThread.id,
            urgency: nextUrgency,
            age_steps: (targetThread.age_steps || 0) + 1,
            last_axis: nextAxis
        });

        if (shouldSpawnChild) {
            mutations.push({
                op: 'spawn_thread',
                id: childThreadId,
                parent_id: targetThread.id,
                urgency: Math.max(0.62, clamp01(nextUrgency - 0.05)),
                focal_pressure_id: primaryEvent.pressureId || targetThread.focal_pressure_id,
                observer_id: observerId,
                stakes: `Aftershock from ${primaryEvent.eventType} alters ${groundedIds[0]} pressure.`,
                big_question: `How does ${groundedIds[0]} absorb the secondary shock before the Shift?`,
                expected_path: `Containment crews stabilize ${groundedIds[0]}.`
            });
        }

        const expectedPath = this._deriveExpectedPath(primaryEvent, targetThread, groundedIds, candidateState.cursor.shift);
        const headFake = primaryEvent
            ? `Surface assumption held on ${expectedPath}, but ${primaryEvent.eventType} altered ${groundedIds[0]} directly.`
            : `Expected routine drift on ${groundedIds[0]}, but structural pressure settled without rupture.`;
        const partialPayoff = `Confirmed active state for ${groundedIds[0]} at Day ${day} (Shift ${candidateState.cursor.shift}).`;
        const rehook = shouldSpawnChild
            ? `Therefore, secondary thread ${childThreadId} opens on ${primaryEvent.pressureId} before the Shift closes.`
            : `But ${groundedIds[0]} remains coupled to the 14-day Shift cycle.`;

        return {
            thread_id: targetThread.id,
            observer_id: observerId,
            tempo,
            tempo_hold_steps: tempoPick.hold_steps,
            axis: nextAxis,
            expected_path: expectedPath,
            head_fake: headFake,
            partial_payoff: partialPayoff,
            rehook,
            grounded_in_ids: groundedIds,
            state_mutations: mutations
        };
    }

    _applyStateMutations(candidateState, beat, day) {
        const before = {
            cursor: { ...candidateState.cursor },
            open_threads: Object.values(candidateState.threads).filter(t => t.status === 'open').length,
            fact_count: Object.keys(candidateState.world_facts).length
        };
        const prunedThreads = [];

        for (const m of (beat.state_mutations || [])) {
            if (m.op === 'add_fact') {
                candidateState.world_facts[m.id] = {
                    id: m.id,
                    text: String(m.text || ''),
                    visibility: m.visibility || 'public',
                    scopeHouse: m.scopeHouse || null,
                    hostOnly: Boolean(m.hostOnly)
                };
                if ((m.visibility || 'public') === 'public') {
                    candidateState.epistemic_belief_overlay[beat.observer_id] ??= {};
                    candidateState.epistemic_belief_overlay[beat.observer_id][m.id] = {
                        factId: m.id,
                        visibleToObserver: true,
                        beliefText: String(m.text || ''),
                        discoveredAtDay: day,
                        sourceEvent: `beat_${candidateState.step_count + 1}`
                    };
                }
            } else if (m.op === 'reveal_fact' || m.op === 'promote_belief') {
                const fid = m.factId || m.id;
                const obs = m.observerId || beat.observer_id;
                if (candidateState.world_facts[fid]) {
                    if (m.op === 'reveal_fact') candidateState.world_facts[fid].visibility = 'public';
                    candidateState.epistemic_belief_overlay[obs] ??= {};
                    candidateState.epistemic_belief_overlay[obs][fid] = {
                        factId: fid,
                        visibleToObserver: true,
                        beliefText: candidateState.world_facts[fid].text,
                        discoveredAtDay: day,
                        sourceEvent: m.sourceEvent || `beat_${candidateState.step_count + 1}`
                    };
                }
            } else if (m.op === 'update_clock') {
                const clk = candidateState.clocks[m.id];
                if (clk) {
                    clk.value = m.value !== undefined ? Number(m.value) : Number(clk.value) + Number(m.delta ?? clk.delta_per_step ?? 0);
                }
            } else if (m.op === 'spawn_thread') {
                candidateState.threads[m.id] = {
                    id: m.id,
                    parent_id: m.parent_id ?? beat.thread_id,
                    status: 'open',
                    urgency: clamp01(m.urgency ?? 0.6),
                    focal_pressure_id: m.focal_pressure_id || 'pressure:barrierFuelUnits',
                    observer_id: m.observer_id || beat.observer_id,
                    stakes: String(m.stakes || ''),
                    big_question: String(m.big_question || ''),
                    expected_path: String(m.expected_path || ''),
                    last_axis: null,
                    last_expected_path: null,
                    age_steps: 0,
                    createdDay: day,
                    lastActivityDay: day
                };
            } else if (m.op === 'update_thread') {
                const thr = candidateState.threads[m.id];
                if (thr) {
                    if (m.urgency !== undefined) thr.urgency = clamp01(m.urgency);
                    if (m.age_steps !== undefined) thr.age_steps = Number(m.age_steps);
                    if (m.status) thr.status = m.status;
                }
            } else if (m.op === 'close_thread' || m.op === 'expire_thread') {
                const thr = candidateState.threads[m.id];
                if (thr) thr.status = m.op === 'expire_thread' ? 'expired' : 'closed';
            }
        }

        const focalThr = candidateState.threads[beat.thread_id];
        if (focalThr) {
            focalThr.last_axis = beat.axis;
            focalThr.last_expected_path = beat.expected_path;
            focalThr.age_steps = (focalThr.age_steps || 0) + 1;
            focalThr.lastActivityDay = day;
            if (focalThr.focal_pressure_id) {
                candidateState.pressure_cooldowns[focalThr.focal_pressure_id] = day;
            }
        }
        if (!candidateState.beat_signature_ledger || typeof candidateState.beat_signature_ledger !== 'object') {
            candidateState.beat_signature_ledger = {};
        }
        const beatSig = computeBeatSignature(beat);
        candidateState.beat_signature_ledger[beatSig] = day;
        const sigEntries = Object.entries(candidateState.beat_signature_ledger);
        if (sigEntries.length > 500) {
            sigEntries.sort((a, b) => Number(a[1]) - Number(b[1]));
            const toDrop = sigEntries.length - 500;
            for (let i = 0; i < toDrop; i++) delete candidateState.beat_signature_ledger[sigEntries[i][0]];
        }

        const prunedThreadEvents = [];
        const idleExpireDays = Number(this.constitution.deterministic_rules?.thread_idle_expire_days ?? 730);
        for (const t of Object.values(candidateState.threads)) {
            if (t.status !== 'open' || t.id === beat.thread_id || t.id === 'thr_primary_watch') continue;
            const lastDay = Number(t.lastActivityDay ?? t.createdDay ?? day);
            const idleDays = day - lastDay;
            if (idleDays >= idleExpireDays) {
                t.status = 'expired';
                t.expired_reason = 'IDLE_2Y_EXPIRED';
                t.expiredDay = day;
                prunedThreads.push(t.id);
                prunedThreadEvents.push({ id: t.id, reason: 'IDLE_2Y_EXPIRED', day, idleDays });
            }
        }

        const maxOpen = Number(this.constitution.deterministic_rules?.max_open_threads || 6);
        const openOthers = Object.values(candidateState.threads)
            .filter(t => t.status === 'open' && t.id !== beat.thread_id)
            .sort((a, b) => ((a.age_steps === 0 ? 1 : 0) - (b.age_steps === 0 ? 1 : 0)) || (a.urgency - b.urgency) || (b.age_steps - a.age_steps));
        const totalOpen = openOthers.length + (focalThr?.status === 'open' ? 1 : 0);
        if (totalOpen > maxOpen) {
            const excess = totalOpen - maxOpen;
            for (let i = 0; i < excess && i < openOthers.length; i++) {
                openOthers[i].status = 'expired';
                openOthers[i].expired_reason = 'SOFT_THREAD_CAP_PRUNED';
                openOthers[i].expiredDay = day;
                prunedThreads.push(openOthers[i].id);
                prunedThreadEvents.push({ id: openOthers[i].id, reason: 'SOFT_THREAD_CAP_PRUNED', day, idleDays: day - Number(openOthers[i].lastActivityDay ?? openOthers[i].createdDay ?? day) });
            }
        }

        const allThreadIds = Object.keys(candidateState.threads);
        if (allThreadIds.length > maxOpen * 2) {
            const closedIds = allThreadIds.filter(id => candidateState.threads[id].status !== 'open');
            for (let i = 0; i < closedIds.length && Object.keys(candidateState.threads).length > maxOpen * 2; i++) {
                delete candidateState.threads[closedIds[i]];
            }
        }

        // Bound hot world_facts & epistemic_belief_overlay (cold ledger retains full history forever)
        const pinnedFacts = new Set(['fact_chain_dependency', 'settlement_7_epitaph']);
        const factKeys = Object.keys(candidateState.world_facts || {});
        const maxHotFacts = 24;
        if (factKeys.length > maxHotFacts) {
            const evictable = factKeys.filter(k => !pinnedFacts.has(k));
            const toDrop = factKeys.length - maxHotFacts;
            for (let i = 0; i < toDrop && i < evictable.length; i++) {
                delete candidateState.world_facts[evictable[i]];
            }
        }
        const maxBeliefsPerObs = 16;
        const overlayEntries = Object.entries(candidateState.epistemic_belief_overlay || {});
        if (overlayEntries.length > 10) {
            const pinnedObs = new Set(['audience_surface', 'host_only', 'epitaph_7']);
            const evictableObs = overlayEntries.filter(([k]) => !pinnedObs.has(k) && !k.startsWith('house:'));
            const obsToDrop = overlayEntries.length - 10;
            for (let i = 0; i < obsToDrop && i < evictableObs.length; i++) {
                delete candidateState.epistemic_belief_overlay[evictableObs[i][0]];
            }
        }
        for (const [, obsMap] of Object.entries(candidateState.epistemic_belief_overlay || {})) {
            const bKeys = Object.keys(obsMap || {});
            if (bKeys.length > maxBeliefsPerObs) {
                const evictable = bKeys.filter(k => !pinnedFacts.has(k));
                const toDrop = bKeys.length - maxBeliefsPerObs;
                for (let i = 0; i < toDrop && i < evictable.length; i++) {
                    delete obsMap[evictable[i]];
                }
            }
        }

        candidateState.tempo_state = {
            current: beat.tempo,
            hold_steps: beat.tempo_hold_steps ?? ((candidateState.tempo_state?.hold_steps || 0) + 1),
            last_heat: focalThr?.urgency ?? 0.5
        };

        const after = {
            cursor: { ...candidateState.cursor },
            open_threads: Object.values(candidateState.threads).filter(t => t.status === 'open').length,
            fact_count: Object.keys(candidateState.world_facts).length
        };
        return { before, after, prunedThreads, prunedThreadEvents };
    }

    async _commitValidatedBeat(hotPath, ledgerPath, candidate, chosenBeat, meta) {
        const { day, shift, narrate, epistemicReveals, deltaInfo } = meta;
        const rules = this.constitution.deterministic_rules || {};
        const eventId = `evt_${String(candidate.step_count).padStart(6, '0')}`;
        const summaryLimit = Number(rules.max_recent_summaries || 8);
        candidate.recent_summaries.push({
            event_id: eventId,
            step: candidate.step_count,
            day,
            shift,
            thread_id: chosenBeat.thread_id,
            tempo: chosenBeat.tempo,
            axis: chosenBeat.axis,
            head_fake: chosenBeat.head_fake,
            grounded_in_ids: [...chosenBeat.grounded_in_ids]
        });
        if (candidate.recent_summaries.length > summaryLimit) {
            candidate.recent_summaries = candidate.recent_summaries.slice(-summaryLimit);
        }
        candidate.last_checkpoint = {
            event_id: eventId,
            step: candidate.step_count,
            step_status: 'validated',
            beat: chosenBeat
        };

        const checkpoint1Record = {
            record_type: 'BEAT_CHECKPOINT_1',
            event_id: eventId,
            step: candidate.step_count,
            day,
            shift,
            step_status: 'validated',
            narrate,
            observer_id: chosenBeat.observer_id,
            thread_id: chosenBeat.thread_id,
            tempo: chosenBeat.tempo,
            axis: chosenBeat.axis,
            grounded_in_ids: chosenBeat.grounded_in_ids,
            epistemic_reveals: epistemicReveals,
            state_mutations: chosenBeat.state_mutations,
            before_after_deltas: { before: deltaInfo.before, after: deltaInfo.after },
            pruned_threads: deltaInfo.prunedThreads,
            pruned_thread_events: deltaInfo.prunedThreadEvents || [],
            beat: {
                expected_path: chosenBeat.expected_path,
                head_fake: chosenBeat.head_fake,
                partial_payoff: chosenBeat.partial_payoff,
                rehook: chosenBeat.rehook
            }
        };
        await this._atomicWriteHot(hotPath, candidate);
        await this._appendColdLedger(ledgerPath, checkpoint1Record);
        for (const pt of (deltaInfo.prunedThreadEvents || [])) {
            await this._appendColdLedger(ledgerPath, {
                record_type: 'THREAD_EXPIRED',
                event_id: `${eventId}_exp_${pt.id}`,
                day: pt.day,
                thread_id: pt.id,
                reason: pt.reason,
                idle_days: pt.idleDays
            });
        }

        let prose = null;
        let narrationError = null;
        if (narrate && this.narratorFn) {
            try {
                const contextSlice = sliceContextForThread(candidate, chosenBeat.thread_id, chosenBeat.observer_id);
                const rawProse = await this.narratorFn({ beat: chosenBeat, slice: contextSlice });
                if (this.rubricFn) {
                    const rubricOk = await this.rubricFn(rawProse, chosenBeat, this.constitution.llm_rubric);
                    if (!rubricOk) throw new Error('LLM_RUBRIC_REJECTED');
                }
                prose = rawProse;
            } catch (err) {
                narrationError = String(err?.message || err);
            }
        }

        const finalStatus = narrationError ? 'validated_narration_failed' : 'committed';
        candidate.last_checkpoint = {
            event_id: eventId,
            step: candidate.step_count,
            step_status: finalStatus,
            narration_error: narrationError,
            beat: finalStatus === 'committed' ? undefined : chosenBeat
        };
        await this._atomicWriteHot(hotPath, candidate);
        await this._appendColdLedger(ledgerPath, {
            record_type: 'BEAT_CHECKPOINT_2',
            event_id: eventId,
            step: candidate.step_count,
            day,
            step_status: finalStatus,
            narrate,
            prose,
            narration_error: narrationError
        });

        return {
            ok: true,
            status: 200,
            event_id: eventId,
            step: candidate.step_count,
            step_status: finalStatus,
            narrationError,
            prose,
            record: checkpoint1Record,
            prunedThreads: deltaInfo.prunedThreads,
            state: structuredClone(candidate)
        };
    }

    async stepStory(storyId, options = {}) {
        return this.withStoryLock(storyId, async (cleanId) => {
            const { hotPath, ledgerPath } = resolveStoryPaths(cleanId, this.storiesDir);
            const liveState = await this._readHotState(cleanId);
            if (liveState.status !== 'active') {
                return { ok: false, status: 409, reason: `STORY_NOT_ACTIVE:${liveState.status}` };
            }

            const rules = this.constitution.deterministic_rules || {};
            const maxRetries = Number(rules.max_retries ?? 3);
            const narrate = options.narrate !== undefined ? Boolean(options.narrate) : Boolean(liveState.narrate);
            const day = Number(options.day ?? rootScope.EngineParams?.worldDay ?? (liveState.cursor.day + 1));
            const shift = Math.floor((Math.max(1, day) - 1) / 14);
            const bandSnap = options.bandSnapshot || extractBandSnapshot(this.engineRef);

            const drainedEvents = Array.isArray(options.events)
                ? options.events
                : this.eventBuffer.drain(options.maxDrain || 8);

            const prevBands = computeBandTuple(liveState.last_band_snapshot || bandSnap, rules.threshold_bands || {});
            const curBands = computeBandTuple(bandSnap, rules.threshold_bands || {});
            const directCrossed = Object.keys(curBands).some(k => curBands[k] !== prevBands[k]);

            if (!options.forceStep && !options.proposedBeat && !options.proposeFn && drainedEvents.length === 0 && !directCrossed) {
                return { ok: true, skipped: true, reason: 'NO_SIGNIFICANT_CHANGE', day };
            }

            const candidate = structuredClone(liveState);
            candidate.step_count += 1;
            candidate.cursor = {
                day,
                shift,
                objectiveYear: 18000 + Math.floor(day / 365),
                perceivedYear: 12000 + Math.floor(day / 365)
            };
            candidate.last_band_snapshot = { ...bandSnap };
            const epistemicReveals = this._applyEpistemicPromotions(candidate, drainedEvents, day);
            const validIds = collectValidSimAndOverlayIds(candidate, this.engineRef, drainedEvents);

            let chosenBeat = null;
            let lastFailedRuleIds = [];
            const attempts = options.proposedBeat ? 1 : maxRetries;

            for (let attempt = 1; attempt <= attempts; attempt++) {
                const proposal = options.proposedBeat
                    ? structuredClone(options.proposedBeat)
                    : (typeof options.proposeFn === 'function'
                        ? await options.proposeFn({
                            attempt, candidate, events: drainedEvents, lastFailedRuleIds,
                            slice: sliceContextForThread(candidate, options.thread_id, options.observer_id)
                        })
                        : this._buildStructuralBeat(candidate, drainedEvents, { ...options, day }));

                const valRes = validateBeatDeterministic(proposal, candidate, this.constitution, {
                    validIds,
                    engineRef: this.engineRef,
                    bufferedEvents: drainedEvents,
                    blindSpotEntropy: bandSnap.blindSpotEntropy
                });

                if (valRes.valid) {
                    chosenBeat = proposal;
                    break;
                }
                lastFailedRuleIds = valRes.failedRuleIds;
            }

            if (!chosenBeat) {
                return { ok: false, status: 422, failedRuleIds: lastFailedRuleIds, retriesExhausted: attempts };
            }

            const deltaInfo = this._applyStateMutations(candidate, chosenBeat, day);
            if (candidate.mystery_state) {
                candidate.mystery_state.last_major_day = day;
                const dT = drainedEvents.some(e => e.priority >= 5) ? 0.14 : (drainedEvents.length ? 0.06 : -0.04);
                candidate.mystery_state.tension = clamp01((candidate.mystery_state.tension ?? 0.25) + dT);
                candidate.mystery_state.current_layer = this.evaluateLayerEscalation(candidate, bandSnap);
            }
            return this._commitValidatedBeat(hotPath, ledgerPath, candidate, chosenBeat, {
                day,
                shift,
                narrate,
                epistemicReveals,
                deltaInfo
            });
        });
    }

    async retryNarration(storyId) {
        return this.withStoryLock(storyId, async (cleanId) => {
            const { hotPath, ledgerPath } = resolveStoryPaths(cleanId, this.storiesDir);
            const state = await this._readHotState(cleanId);
            const cp = state.last_checkpoint || {};
            if (cp.step_status === 'committed') {
                return { ok: true, idempotent: true, step_status: 'committed', event_id: cp.event_id };
            }
            if (!cp.beat) {
                return { ok: false, status: 400, reason: 'NO_PENDING_VALIDATED_BEAT' };
            }
            let prose = null;
            let narrationError = null;
            if (this.narratorFn) {
                try {
                    const contextSlice = sliceContextForThread(state, cp.beat.thread_id, cp.beat.observer_id);
                    prose = await this.narratorFn({ beat: cp.beat, slice: contextSlice });
                } catch (err) {
                    narrationError = String(err?.message || err);
                }
            }
            const nextStatus = narrationError ? 'validated_narration_failed' : 'committed';
            state.last_checkpoint = {
                event_id: cp.event_id,
                step: cp.step,
                step_status: nextStatus,
                narration_error: narrationError,
                beat: nextStatus === 'committed' ? undefined : cp.beat
            };
            await this._atomicWriteHot(hotPath, state);
            await this._appendColdLedger(ledgerPath, {
                record_type: 'BEAT_CHECKPOINT_2_RETRY',
                event_id: cp.event_id,
                step: cp.step,
                day: state.cursor.day,
                step_status: nextStatus,
                prose,
                narration_error: narrationError
            });
            return { ok: !narrationError, step_status: nextStatus, event_id: cp.event_id, prose, narrationError };
        });
    }

    async bridgeStoryLoopCascade(storyId, cascade, options = {}) {
        if (!cascade || !Array.isArray(cascade.loops) || cascade.loops.length === 0) {
            return { ok: false, status: 400, reason: 'INVALID_STORY_LOOP_CASCADE' };
        }
        const loop = cascade.loops[cascade.runtime?.activeLoopIndex || 0] || cascade.loops[0];
        const day = Number(options.day ?? cascade.day ?? 1);
        const targetThreadId = options.thread_id || 'thr_primary_watch';
        const grounded = Array.isArray(options.grounded_in_ids) && options.grounded_in_ids.length > 0
            ? options.grounded_in_ids
            : ['fact_chain_dependency', 'pressure:barrierFuelUnits'];

        const proposedBeat = {
            thread_id: targetThreadId,
            observer_id: options.observer_id || 'audience_surface',
            tempo: 'pivot',
            axis: options.axis || 'layer_of_truth',
            expected_path: String(loop.headFake?.defaultPrediction || 'Expected standard shift survival.'),
            head_fake: String(loop.headFake?.text || 'Reversal grounded in live telemetry.'),
            partial_payoff: String(loop.headFake?.partialPayoff || 'Narrowed the active bottleneck.'),
            rehook: String(loop.rehook?.text || `Therefore, ${cascade.archetype} shifts pressure onto the next Shift.`),
            grounded_in_ids: grounded,
            state_mutations: options.state_mutations || [
                {
                    op: 'add_fact',
                    id: `fact_cascade_${day}_${loop.index}`,
                    text: `[${cascade.archetype}] ${loop.headFake?.text || ''}`,
                    visibility: 'public'
                }
            ]
        };

        return this.stepStory(storyId, {
            day,
            narrate: options.narrate ?? false,
            forceStep: true,
            proposedBeat
        });
    }

    evaluateLayerEscalation(state, bandSnap = null) {
        const ms = state?.mystery_state || {};
        const snap = bandSnap || state?.last_band_snapshot || {};
        const rules = this.constitution.deterministic_rules?.mystery_progression_guardrails || {};
        const gates = rules.layer_escalation_gates || {};
        const cur = Math.max(1, Math.min(4, Number(ms.current_layer || 1)));
        const solvedCount = Array.isArray(ms.sealed_clues) ? ms.sealed_clues.length : 0;
        const l3Resolved = Number(ms.layer_3_resolved || 0);
        const tension = Number(ms.tension ?? 0.25);
        const entropy = Number(snap.blindSpotEntropy ?? 0);
        const diss = Number(snap.geologicalDissonance ?? 0);
        let next = cur;
        if (cur === 1 && (tension >= 0.45 || solvedCount >= 1 || Number(snap.crownScrutiny ?? 0) >= 35 || Number(snap.barrierFuelUnits ?? 99) <= 20)) next = 2;
        if (next === 2 && (solvedCount >= (gates.min_branches_solved_for_layer_3 ?? 2) || diss >= 0.50 || entropy >= 65 || tension >= 0.72)) next = 3;
        if (next === 3 && (l3Resolved >= (gates.min_layer_3_resolved_for_layer_4 ?? 1) || entropy >= 85 || diss >= 0.65)) next = 4;
        return next;
    }

    async checkAntiStallCatalyst(storyId, day, context = {}) {
        const rules = this.constitution.deterministic_rules?.mystery_progression_guardrails || {};
        const stallDays = Number(rules.anti_stall_days ?? 42);
        const live = await this.withStoryLock(storyId, async (cleanId) => this._readHotState(cleanId));
        const lastDay = Number(live.mystery_state?.last_major_day ?? live.cursor?.day ?? 1);
        if ((Number(day) - lastDay) < stallDays) {
            return { ok: true, stalled: false, idleDays: Number(day) - lastDay };
        }
        const cascade = StoryLoopEngine.synthesizeCanonicalCascade({
            day: Number(day), shiftCount: Math.floor((Math.max(1, Number(day)) - 1) / 14),
            houseId: context.houseId || 'terminus', houseName: context.houseName || 'House Terminus',
            settlementName: context.settlementName || "World's End Gate",
            blindSpotEntropy: live.last_band_snapshot?.blindSpotEntropy ?? 48
        });
        const res = await this.bridgeStoryLoopCascade(storyId, cascade, { day: Number(day) });
        return { ok: res.ok, stalled: true, catalystInjected: true, cascadeId: cascade.id, stepResult: res };
    }

    async openMysteryContainer(storyId, spec = {}) {
        return this.withStoryLock(storyId, async (cleanId) => {
            const { hotPath, ledgerPath } = resolveStoryPaths(cleanId, this.storiesDir);
            const state = await this._readHotState(cleanId);
            const ms = state.mystery_state ??= { current_layer: 1, tension: 0.25, last_major_day: state.cursor.day, sealed_clues: [], unlocked_keys: [], partial_breaches: 0, layer_3_resolved: 0 };
            if (spec.requiredCrossKeyId && !ms.unlocked_keys.includes(spec.requiredCrossKeyId)) {
                return { ok: false, status: 409, reason: `CROSS_KEY_LOCKED:${spec.requiredCrossKeyId}` };
            }
            const layer = Number(spec.layer ?? ms.current_layer ?? 2);
            const container = generateMysteryBranches({ ...spec, layer, day: Number(spec.day ?? state.cursor.day ?? 1) });
            ms.active_container_summary = {
                id: container.id, layer: container.layer, thematicTag: container.thematicTag,
                rootCauseId: container.rootCauseId,
                domainTags: container.branches.map(b => b.domainTag || b.thematicTag),
                houseId: container.houseId, crossKeyFactId: container.crossKeyFactId,
                branchClues: container.branches.map(b => b.clueFactId), solvedClues: []
            };
            ms.last_major_day = container.day;
            await this._atomicWriteHot(hotPath, state);
            await this._appendColdLedger(ledgerPath, { record_type: 'MYSTERY_CONTAINER_OPENED', day: container.day, container_id: container.id, layer: container.layer, rootCauseId: container.rootCauseId, domainTags: ms.active_container_summary.domainTags, branchClues: ms.active_container_summary.branchClues });
            return { ok: true, status: 200, container };
        });
    }

    async advanceMysteryBranch(storyId, container, branchIndex = 0, playerBet = null) {
        return this.withStoryLock(storyId, async (cleanId) => {
            const { hotPath, ledgerPath } = resolveStoryPaths(cleanId, this.storiesDir);
            const state = await this._readHotState(cleanId);
            const day = Number(state.cursor?.day ?? 1);
            const brRes = resolveMysteryBranch(container, branchIndex, playerBet, day);
            if (!brRes.ok) return brRes;
            const ms = state.mystery_state ??= { current_layer: 1, tension: 0.25, last_major_day: day, sealed_clues: [], unlocked_keys: [], partial_breaches: 0, layer_3_resolved: 0 };
            if (!ms.sealed_clues.includes(brRes.clueFactId)) ms.sealed_clues.push(brRes.clueFactId);
            if (ms.sealed_clues.length > 32) ms.sealed_clues = ms.sealed_clues.slice(-32);
            if (ms.active_container_summary && !ms.active_container_summary.solvedClues.includes(brRes.clueFactId)) {
                ms.active_container_summary.solvedClues.push(brRes.clueFactId);
            }
            state.world_facts[brRes.clueFactId] = {
                id: brRes.clueFactId, text: `Irreversible clue sealed: ${brRes.clueFactId} (${container.thematicTag})`,
                visibility: 'public', hostOnly: false
            };
            state.epistemic_belief_overlay.audience_surface ??= {};
            state.epistemic_belief_overlay.audience_surface[brRes.clueFactId] = {
                factId: brRes.clueFactId, visibleToObserver: true, beliefText: state.world_facts[brRes.clueFactId].text, discoveredAtDay: day, sourceEvent: container.id
            };
            ms.current_layer = this.evaluateLayerEscalation(state);
            ms.last_major_day = day;
            await this._atomicWriteHot(hotPath, state);
            await this._appendColdLedger(ledgerPath, { record_type: 'MYSTERY_BRANCH_SEALED', day, container_id: container.id, branchLabel: brRes.branchLabel, clueFactId: brRes.clueFactId, current_layer: ms.current_layer });
            return { ok: true, ...brRes, current_layer: ms.current_layer };
        });
    }

    async resolveMysteryContainer(storyId, container, options = {}) {
        return this.withStoryLock(storyId, async (cleanId) => {
            const { hotPath, ledgerPath } = resolveStoryPaths(cleanId, this.storiesDir);
            const state = await this._readHotState(cleanId);
            const day = Number(state.cursor?.day ?? 1);
            const simSnap = { ...(state.last_band_snapshot || {}), ...(options.simState || {}) };
            const res = attemptMajorMysteryResolution(container, day, simSnap);
            if (!res.ok) return res;
            const ms = state.mystery_state ??= { current_layer: 1, tension: 0.25, last_major_day: day, sealed_clues: [], unlocked_keys: [], partial_breaches: 0, layer_3_resolved: 0 };
            if (!ms.unlocked_keys.includes(res.mintedCrossKeyId)) ms.unlocked_keys.push(res.mintedCrossKeyId);
            if (ms.unlocked_keys.length > 32) ms.unlocked_keys = ms.unlocked_keys.slice(-32);
            if (res.realityBreach) {
                ms.partial_breaches = Number(ms.partial_breaches || 0) + 1;
                ms.tension = clamp01((ms.tension ?? 0.3) + 0.22);
            } else if (res.missedInterventions?.length > 0) {
                ms.tension = clamp01((ms.tension ?? 0.3) + 0.10);
            } else if (container.layer >= 3) {
                ms.layer_3_resolved = Number(ms.layer_3_resolved || 0) + 1;
            }
            ms.current_layer = Math.max(this.evaluateLayerEscalation(state, simSnap), res.nextLayerUnlocked || 1);
            ms.active_container_summary = null;
            ms.last_major_day = day;
            state.world_facts[res.mintedCrossKeyId] = {
                id: res.mintedCrossKeyId, text: `Cross-House Key (${res.resolutionKind}): ${container.macroPayoffSummary}`,
                visibility: 'public', hostOnly: false
            };
            await this._atomicWriteHot(hotPath, state);
            await this._appendColdLedger(ledgerPath, { record_type: 'MYSTERY_CONTAINER_RESOLVED', day, container_id: container.id, resolutionKind: res.resolutionKind, realityBreach: res.realityBreach, missedInterventions: res.missedInterventions, mintedCrossKeyId: res.mintedCrossKeyId, penalty: res.penalty, current_layer: ms.current_layer });
            return { ok: true, ...res, current_layer: ms.current_layer, unlocked_keys: [...ms.unlocked_keys] };
        });
    }

    async resolveStory(storyId, options = {}) {
        return this.withStoryLock(storyId, async (cleanId) => {
            const { hotPath, ledgerPath } = resolveStoryPaths(cleanId, this.storiesDir);
            const state = await this._readHotState(cleanId);
            if (state.status !== 'active') {
                return { ok: false, status: 409, reason: `CANNOT_RESOLVE_STATUS:${state.status}` };
            }
            if (options.thread_id) {
                const thr = state.threads[options.thread_id];
                if (!thr) return { ok: false, status: 404, reason: `UNKNOWN_THREAD:${options.thread_id}` };
                thr.status = 'closed';
                thr.closed_reason = String(options.reason || 'MANUAL_RESOLVE');
            } else {
                state.status = 'converged';
                state.converged_reason = String(options.reason || 'MANUAL_OR_EQUILIBRIUM_CLOSURE');
            }
            await this._atomicWriteHot(hotPath, state);
            await this._appendColdLedger(ledgerPath, {
                record_type: 'RESOLVE',
                story_id: cleanId,
                thread_id: options.thread_id || null,
                status: state.status,
                reason: String(options.reason || 'CONVERGED'),
                day: state.cursor.day
            });
            return { ok: true, status: 200, state: structuredClone(state) };
        });
    }

    async forkStory(sourceStoryId, newStoryId) {
        const srcId = sanitizeStoryId(sourceStoryId);
        const dstId = sanitizeStoryId(newStoryId);
        if (srcId === dstId) throw new Error('FORK_SAME_STORY_ID');
        return this.withStoryLock(srcId, async () => {
            return this.withStoryLock(dstId, async () => {
                const srcState = await this._readHotState(srcId);
                const { hotPath, ledgerPath } = resolveStoryPaths(dstId, this.storiesDir);
                const forked = structuredClone(srcState);
                forked.story_id = dstId;
                forked.forked_from = srcId;
                await this._atomicWriteHot(hotPath, forked);
                await this._appendColdLedger(ledgerPath, {
                    record_type: 'FORK_INIT',
                    story_id: dstId,
                    forked_from: srcId,
                    day: forked.cursor.day,
                    step_count: forked.step_count
                });
                return { ok: true, status: 200, state: forked };
            });
        });
    }

    computeSystemicNudgeSummary(magnitude = 1.0) {
        return computeSystemicNudge(magnitude, 'storyDensity', 'blindSpotEntropy');
    }
}

const singleton = rootScope.NarrativeEngine || new NarrativeEngine();
rootScope.NarrativeEngine = singleton;
export default singleton;


