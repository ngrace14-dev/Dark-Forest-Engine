// ============================================================================
// Dark Forest Engine - Narrative Buffer, Constitutional Validator & Context Slicer
// Pure JS / Zero Three.js / Zero DOM — Read-Only Simulation Firewall
// File: src/systems/narrative_validator.js
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootScope = typeof window !== 'undefined' ? window : globalThis;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const DEFAULT_ROOT = path.resolve(__dirname, '..', '..');
export const DEFAULT_CONSTITUTION_PATH = path.join(DEFAULT_ROOT, 'guardrails', 'narrative_constitution.json');
export const DEFAULT_STORIES_DIR = path.join(DEFAULT_ROOT, 'stories');

const STORY_ID_RE = /^[a-z0-9_-]{1,64}$/;

export function sanitizeStoryId(storyId) {
    if (typeof storyId !== 'string' || !STORY_ID_RE.test(storyId)) {
        throw new Error(`INVALID_STORY_ID: story_id must match ${STORY_ID_RE.source}, received "${String(storyId)}"`);
    }
    return storyId;
}

export function resolveStoryPaths(storyId, storiesDir = DEFAULT_STORIES_DIR) {
    const cleanId = sanitizeStoryId(storyId);
    const resolvedBase = path.resolve(storiesDir);
    const hotPath = path.resolve(resolvedBase, `story_${cleanId}.json`);
    const ledgerPath = path.resolve(resolvedBase, `story_${cleanId}_ledger.jsonl`);
    const prefix = resolvedBase.endsWith(path.sep) ? resolvedBase : `${resolvedBase}${path.sep}`;
    if (!hotPath.startsWith(prefix) || !ledgerPath.startsWith(prefix)) {
        throw new Error(`PATH_CONTAINMENT_VIOLATION: resolved path escaped stories directory for "${cleanId}"`);
    }
    return { storyId: cleanId, storiesDir: resolvedBase, hotPath, ledgerPath };
}

export function loadConstitution(constitutionPath = DEFAULT_CONSTITUTION_PATH) {
    return JSON.parse(fs.readFileSync(constitutionPath, 'utf8'));
}

export function bandIndex(val, thresholds = []) {
    const n = Number(val);
    if (!Number.isFinite(n) || !Array.isArray(thresholds) || thresholds.length === 0) return 0;
    let idx = 0;
    for (let i = 0; i < thresholds.length; i++) {
        if (n >= thresholds[i]) idx = i;
    }
    return idx;
}

export function extractBandSnapshot(engine) {
    const cm = engine?.CampaignManager;
    const state = cm?.state || {};
    const h = state.house || {};
    const o = state.order || {};
    const ce = engine?.CrisisEngine || {};
    const geo = engine?.GeometerRegistry || {};
    const agents = engine?.AgentRosterManager?.agents;
    let maxVoidTaint = 0;
    if (agents && typeof agents.values === 'function') {
        for (const a of agents.values()) {
            if (a && a.alive && Number(a.voidTaint) > maxVoidTaint) {
                maxVoidTaint = Number(a.voidTaint);
            }
        }
    }
    return {
        barrierFuelUnits: Number(h.barrierFuelUnits ?? 28),
        chainsIntegrity: Number(h.chainsIntegrity ?? 100),
        crownScrutiny: Number(h.crownScrutiny ?? 10),
        blindSpotEntropy: Number(o.blindSpotEntropy ?? 12),
        volatilityIndex: Number(ce.volatilityIndex ?? 0),
        geologicalDissonance: Number(geo.geologicalDissonance ?? 0.05),
        voidTaint: maxVoidTaint
    };
}

export function computeBandTuple(snap, thresholdBands = {}) {
    return {
        barrierFuelUnits: bandIndex(snap.barrierFuelUnits, thresholdBands.barrierFuelUnits),
        chainsIntegrity: bandIndex(snap.chainsIntegrity, thresholdBands.chainsIntegrity),
        crownScrutiny: bandIndex(snap.crownScrutiny, thresholdBands.crownScrutiny),
        blindSpotEntropy: bandIndex(snap.blindSpotEntropy, thresholdBands.blindSpotEntropy),
        volatilityIndex: bandIndex(snap.volatilityIndex, thresholdBands.volatilityIndex),
        geologicalDissonance: bandIndex(snap.geologicalDissonance, thresholdBands.geologicalDissonance),
        voidTaint: bandIndex(snap.voidTaint, thresholdBands.voidTaint)
    };
}


export class NarrativeEventBuffer {
    constructor(options = {}) {
        this.maxBufferSize = Math.max(16, Number(options.maxBufferSize) || 256);
        this.thresholdBands = options.thresholdBands || {};
        this.buffer = [];
        this.passiveCarrierContext = [];
        this.maxPassiveContextSize = Math.max(16, Number(options.maxPassiveContextSize) || 64);
        this.lastBands = null;
        this.totalEventsSeen = 0;
        this.totalSilentTicksSkipped = 0;
        this.totalPassiveCarrierBuffered = 0;
        this.totalBuffered = 0;
        this._seq = 0;
        this._subscriptions = [];
    }

    _pushFrozen(entry) {
        const frozen = Object.freeze({
            ...entry,
            seq: ++this._seq,
            groundedIds: Object.freeze([...(entry.groundedIds || [])]),
            meta: Object.freeze({ ...(entry.meta || {}) })
        });
        if (this.buffer.length >= this.maxBufferSize) {
            let dropIdx = 0;
            let minPrio = Infinity;
            for (let i = 0; i < this.buffer.length; i++) {
                if (this.buffer[i].priority < minPrio) {
                    minPrio = this.buffer[i].priority;
                    dropIdx = i;
                }
            }
            this.buffer.splice(dropIdx, 1);
        }
        this.buffer.push(frozen);
        this.totalBuffered++;
        return frozen;
    }

    ingestDayTick(day, engineSnapshotFn) {
        this.totalEventsSeen++;
        const raw = typeof engineSnapshotFn === 'function' ? engineSnapshotFn() : extractBandSnapshot(engineSnapshotFn);
        const curBands = computeBandTuple(raw, this.thresholdBands);
        if (!this.lastBands) {
            this.lastBands = curBands;
            this.totalSilentTicksSkipped++;
            return null;
        }
        const crossed = [];
        for (const key of Object.keys(curBands)) {
            if (curBands[key] !== this.lastBands[key]) {
                crossed.push({ metric: key, fromBand: this.lastBands[key], toBand: curBands[key], value: raw[key] });
            }
        }
        this.lastBands = curBands;
        if (crossed.length === 0) {
            this.totalSilentTicksSkipped++;
            return null;
        }
        const top = crossed[0];
        return this._pushFrozen({
            eventId: `evt_band_${day}_${this._seq + 1}`,
            eventType: 'PRESSURE_BAND_CROSSED',
            day: Number(day) || 1,
            priority: 2,
            pressureId: `pressure:${top.metric}`,
            groundedIds: crossed.map(c => `pressure:${c.metric}`),
            meta: {
                metric: top.metric,
                fromBand: top.fromBand,
                toBand: curBands[top.metric],
                value: Number(top.value),
                crossedCount: crossed.length
            }
        });
    }

    ingestEvent(eventType, payload, day = 1) {
        this.totalEventsSeen++;
        const type = String(eventType || '').toUpperCase();
        const d = Number(day ?? payload?.day ?? payload?.risenDay ?? payload?.triggeredDay ?? 1);

        if (type === 'CRISIS_TRIGGERED') {
            return this._pushFrozen({
                eventId: `evt_crisis_${d}_${this._seq + 1}`,
                eventType: type,
                day: d,
                priority: 5,
                pressureId: 'pressure:volatilityIndex',
                groundedIds: ['pressure:volatilityIndex', String(payload?.id || 'crisis_unknown'), String(payload?.boundHouseId || 'House Terminus')],
                meta: {
                    crisisId: String(payload?.id || ''),
                    title: String(payload?.title || ''),
                    boundHouseId: String(payload?.boundHouseId || ''),
                    boundSettlement: String(payload?.boundSettlement || '')
                }
            });
        }
        if (type === 'PROCEDURAL_COLLISION_EXECUTED') {
            return this._pushFrozen({
                eventId: `evt_col_${d}_${this._seq + 1}`,
                eventType: type,
                day: d,
                priority: 5,
                pressureId: String(payload?.anchor || 'FORCE_WENDIGO_CONSUMPTION'),
                groundedIds: [
                    String(payload?.id || ''),
                    String(payload?.anchor || ''),
                    String(payload?.catalyst || ''),
                    String(payload?.target || '')
                ].filter(Boolean),
                meta: {
                    collisionId: String(payload?.id || ''),
                    eventName: String(payload?.eventName || ''),
                    anchor: String(payload?.anchor || ''),
                    catalyst: String(payload?.catalyst || ''),
                    target: String(payload?.target || ''),
                    reboundId: String(payload?.rebound?.pressureId || '')
                }
            });
        }
        if (type === 'WAR_BOARD_MUTATED') {
            const delta = Math.abs(Number(payload?.deltaPower || 0));
            if (delta < 3) {
                this.totalSilentTicksSkipped++;
                return null;
            }
            return this._pushFrozen({
                eventId: `evt_wb_${d}_${this._seq + 1}`,
                eventType: type,
                day: d,
                priority: 3,
                pressureId: 'pressure:warBoard',
                groundedIds: [String(payload?.house || 'House Cull')],
                meta: {
                    house: String(payload?.house || ''),
                    power: Number(payload?.power ?? 50),
                    status: String(payload?.status || 'PEACE'),
                    deltaPower: Number(payload?.deltaPower || 0)
                }
            });
        }
        if (type === 'FACT_DISCOVERED' || type === 'FACT_RESOLVED' || type === 'PACKET_CALIBRATED') {
            const factId = String(payload?.id || payload?.packet?.id || `fact_${d}_${this._seq + 1}`);
            return this._pushFrozen({
                eventId: `evt_fact_${d}_${this._seq + 1}`,
                eventType: type,
                day: d,
                priority: 4,
                pressureId: 'pressure:blindSpotEntropy',
                groundedIds: [factId, String(payload?.targetHouse || payload?.owner || 'House Aethel')],
                meta: {
                    factId,
                    title: String(payload?.title || payload?.packet?.payload?.title || ''),
                    verb: String(payload?.verb || ''),
                    owner: String(payload?.owner || ''),
                    targetHouse: String(payload?.targetHouse || '')
                }
            });
        }
        if (type === 'CARRIER_INTEL_ARRIVED') {
            const packetType = String(payload?.packetType || 'TRADE_INTELLIGENCE').toUpperCase();
            const alignment = String(payload?.alignment || 'ORDERLY').toUpperCase();
            const claimState = String(payload?.claimState || 'DISPUTED').toUpperCase();
            const distortionScore = Number(payload?.distortionScore ?? 0);
            const mutationScore = Number(payload?.mutationScore ?? 0);
            const mutationsCount = Array.isArray(payload?.mutations) ? payload.mutations.length : 0;
            const isRoutineCourier = (packetType === 'TRADE_INTELLIGENCE' || packetType === 'GUILD_DISPATCH')
                && alignment !== 'HERESY'
                && mutationsCount === 0
                && claimState !== 'MYTH_MUTATED';
            const isFactOrSecretReveal = packetType === 'FACT_DOSSIER'
                || packetType === 'CORRUPTION_REPORT'
                || packetType === 'RUMOR_TALK'
                || packetType === 'OMEN_HERESY'
                || alignment === 'HERESY'
                || mutationsCount > 0
                || claimState === 'MYTH_MUTATED';

            if (isRoutineCourier || !isFactOrSecretReveal) {
                this.passiveCarrierContext.push(Object.freeze({
                    day: d,
                    packetId: String(payload?.id || ''),
                    packetType,
                    alignment,
                    claimState,
                    originNodeId: Number(payload?.originNodeId ?? 0),
                    currentNodeId: Number(payload?.currentNodeId ?? 0),
                    targetHouse: String(payload?.payload?.targetHouse || ''),
                    distortionScore,
                    mutationScore,
                    title: String(payload?.payload?.title || '')
                }));
                if (this.passiveCarrierContext.length > this.maxPassiveContextSize) {
                    this.passiveCarrierContext.shift();
                }
                this.totalPassiveCarrierBuffered++;
                this.totalSilentTicksSkipped++;
                return null;
            }
            return this._pushFrozen({
                eventId: `evt_pkt_${d}_${this._seq + 1}`,
                eventType: type,
                day: d,
                priority: alignment === 'HERESY' || mutationsCount > 0 ? 4 : 3,
                pressureId: 'pressure:blindSpotEntropy',
                groundedIds: [String(payload?.id || 'pkt'), `node_${Number(payload?.currentNodeId ?? 0)}`],
                meta: {
                    packetId: String(payload?.id || ''),
                    packetType,
                    alignment,
                    originNodeId: Number(payload?.originNodeId ?? 0),
                    currentNodeId: Number(payload?.currentNodeId ?? 0),
                    targetHouse: String(payload?.payload?.targetHouse || ''),
                    claimState,
                    distortionScore,
                    mutationScore,
                    title: String(payload?.payload?.title || '')
                }
            });
        }
        if (type === 'EMISSARY_ARRIVED' || type === 'INQUEST_VERDICT_RENDERED') {
            return this._pushFrozen({
                eventId: `evt_pol_${d}_${this._seq + 1}`,
                eventType: type,
                day: d,
                priority: 4,
                pressureId: 'pressure:crownScrutiny',
                groundedIds: [String(payload?.senderHouse || payload?.suspect?.id || 'House Cull')],
                meta: {
                    senderHouse: String(payload?.senderHouse || ''),
                    archetypeId: String(payload?.archetypeId || ''),
                    suspectId: String(payload?.suspect?.id || ''),
                    suspectName: String(payload?.suspect?.name || ''),
                    verdict: String(payload?.verdict || '')
                }
            });
        }
        if (type === 'FERAL_WENDIGO_CANDIDATE_QUEUED' || type === 'FERAL_WENDIGO_RISEN') {
            return this._pushFrozen({
                eventId: `evt_wen_${d}_${this._seq + 1}`,
                eventType: type,
                day: d,
                priority: 5,
                pressureId: 'FORCE_WENDIGO_CONSUMPTION',
                groundedIds: ['FORCE_WENDIGO_CONSUMPTION', String(payload?.formerAgentId || payload?.id || 'agt_unknown')],
                meta: {
                    agentId: String(payload?.formerAgentId || ''),
                    name: String(payload?.formerName || payload?.name || ''),
                    houseId: String(payload?.houseId || payload?.originHouse || ''),
                    threatPower: Number(payload?.threatPower || 35)
                }
            });
        }
        if (type === 'REVEAL_EPITAPH_COORDINATES') {
            return this._pushFrozen({
                eventId: `evt_epi_${d}_${this._seq + 1}`,
                eventType: type,
                day: d,
                priority: 5,
                pressureId: 'pressure:blindSpotEntropy',
                groundedIds: ['settlement_7_epitaph', 'pressure:blindSpotEntropy'],
                meta: {
                    settlementId: 7,
                    name: 'Epitaph',
                    entropy: Number(payload?.entropy ?? 85)
                }
            });
        }
        if (type === 'GEOMETER_MANIFESTED_HOST_ONLY' || type === 'THE_GEOMETER_KILLED') {
            return this._pushFrozen({
                eventId: `evt_geo_${d}_${this._seq + 1}`,
                eventType: type,
                day: d,
                priority: 5,
                pressureId: 'FORCE_THE_GEOMETER',
                groundedIds: ['FORCE_THE_GEOMETER', 'pressure:geologicalDissonance'],
                meta: {
                    hostOnly: true,
                    dissolutionStage: Number(payload?.dissolutionStage ?? 0),
                    entropyMultiplier: Number(payload?.entropyMultiplier ?? 1.0)
                }
            });
        }
        if (type === 'CATASTROPHIC_HYDROLOGICAL_BREACH' || type === 'REALITY_FRACTURE_PERMUTATION' || type === 'PHASE_SHIFT_BREACH_DETECTED' || type === 'REALITY_EVICTION_EXECUTED' || type === 'VOID_SHATTER_EVENT') {
            return this._pushFrozen({
                eventId: `evt_brk_${d}_${this._seq + 1}`,
                eventType: type,
                day: d,
                priority: 5,
                pressureId: type === 'VOID_SHATTER_EVENT' ? 'pressure:voidTaint' : 'TETHER_TENSION_LIMIT',
                groundedIds: [String(payload?.riverId || payload?.agentId || payload?.fractureId || payload?.objectId || 'TETHER_TENSION_LIMIT')],
                meta: {
                    subjectId: String(payload?.agentId || payload?.riverId || payload?.objectId || ''),
                    sectorKey: String(payload?.sectorKey || ''),
                    upstreamHouse: String(payload?.upstreamHouse || ''),
                    downstreamHouse: String(payload?.downstreamHouse || '')
                }
            });
        }
        this.totalSilentTicksSkipped++;
        return null;
    }

    attachToEventBus(eventBus, engineRef) {
        if (!eventBus || typeof eventBus.on !== 'function') return () => {};
        const watched = [
            'CRISIS_TRIGGERED', 'PROCEDURAL_COLLISION_EXECUTED', 'WAR_BOARD_MUTATED',
            'FACT_DISCOVERED', 'FACT_RESOLVED', 'PACKET_CALIBRATED', 'CARRIER_INTEL_ARRIVED',
            'EMISSARY_ARRIVED', 'INQUEST_VERDICT_RENDERED', 'FERAL_WENDIGO_CANDIDATE_QUEUED',
            'FERAL_WENDIGO_RISEN', 'REVEAL_EPITAPH_COORDINATES', 'CATASTROPHIC_HYDROLOGICAL_BREACH',
            'GEOMETER_MANIFESTED_HOST_ONLY', 'THE_GEOMETER_KILLED', 'REALITY_FRACTURE_PERMUTATION',
            'PHASE_SHIFT_BREACH_DETECTED', 'REALITY_EVICTION_EXECUTED', 'VOID_SHATTER_EVENT'
        ];
        const onDayTick = (payload) => {
            const d = payload?.day ?? rootScope.EngineParams?.worldDay ?? 1;
            this.ingestDayTick(d, engineRef);
        };
        eventBus.on('DAY_TICK', onDayTick);
        this._subscriptions.push(['DAY_TICK', onDayTick]);
        for (const evtName of watched) {
            const handler = (payload) => {
                const d = rootScope.EngineParams?.worldDay ?? 1;
                this.ingestEvent(evtName, payload, d);
            };
            eventBus.on(evtName, handler);
            this._subscriptions.push([evtName, handler]);
        }
        return () => this.detachFromEventBus(eventBus);
    }

    detachFromEventBus(eventBus) {
        if (!eventBus || typeof eventBus.off !== 'function') return;
        for (const [evtName, fn] of this._subscriptions) {
            eventBus.off(evtName, fn);
        }
        this._subscriptions = [];
    }

    drain(maxItems = 8) {
        const count = Math.min(this.buffer.length, Math.max(1, Number(maxItems) || 8));
        if (count === 0) return [];
        const sorted = [...this.buffer].sort((a, b) => (b.priority - a.priority) || (a.seq - b.seq));
        const picked = sorted.slice(0, count);
        const pickedSeqs = new Set(picked.map(x => x.seq));
        this.buffer = this.buffer.filter(x => !pickedSeqs.has(x.seq));
        return picked;
    }

    peekCount() {
        return this.buffer.length;
    }

    getPassiveCarrierContext(limit = 8) {
        return this.passiveCarrierContext.slice(-Math.max(1, Number(limit) || 8));
    }
}

function compileRegexList(patterns = []) {
    return (Array.isArray(patterns) ? patterns : []).map(p => new RegExp(p, 'i'));
}

export function collectValidSimAndOverlayIds(storyState, engineRef = null, bufferedEvents = []) {
    const ids = new Set();
    Object.keys(storyState?.world_facts || {}).forEach(id => ids.add(id));
    Object.keys(storyState?.clocks || {}).forEach(id => ids.add(id));
    Object.keys(storyState?.threads || {}).forEach(id => ids.add(id));
    for (const obs of Object.values(storyState?.epistemic_belief_overlay || {})) {
        Object.keys(obs || {}).forEach(id => ids.add(id));
    }
    for (const s of (storyState?.recent_summaries || [])) {
        if (s?.event_id) ids.add(s.event_id);
    }
    for (const ev of (bufferedEvents || [])) {
        if (ev?.eventId) ids.add(ev.eventId);
        (ev?.groundedIds || []).forEach(gid => ids.add(gid));
    }
    const eng = engineRef || rootScope.CommanderEngine;
    if (eng) {
        Object.keys(eng.PRESSURE_TAG_REGISTRY || {}).forEach(id => ids.add(id));
        Object.keys(eng.ROLE_CATALOG || {}).forEach(id => ids.add(id));
        for (const s of (eng.CANONICAL_BEDROCK_SETTLEMENTS || eng.CampaignManager?.getPhysicalBedrockRegistry?.() || [])) {
            ids.add(`settlement_${s.id}`);
            if (s.name === 'Epitaph' || s.hiddenGapKeeper) ids.add('settlement_7_epitaph');
            if (s.house) ids.add(s.house);
        }
        for (const w of (eng.CampaignManager?.getWarBoard?.() || [])) {
            if (w?.name) ids.add(w.name);
        }
        if (eng.AgentRosterManager?.agents) {
            for (const a of eng.AgentRosterManager.agents.values()) {
                ids.add(a.id);
            }
        }
        if (eng.HydraulicPressureRegistry?.riverNodes) {
            for (const rId of eng.HydraulicPressureRegistry.riverNodes.keys()) {
                ids.add(rId);
            }
        }
    }
    if (rootScope.CivilizationState?.scalars) {
        Object.keys(rootScope.CivilizationState.scalars).forEach(k => ids.add(k));
    }
    for (const k of ['barrierFuelUnits', 'chainsIntegrity', 'crownScrutiny', 'blindSpotEntropy', 'volatilityIndex', 'geologicalDissonance', 'voidTaint', 'warBoard']) {
        ids.add(`pressure:${k}`);
    }
    return ids;
}

export function validateBeatDeterministic(beat, storyState, constitution, options = {}) {
    const failedRuleIds = [];
    const rules = constitution?.deterministic_rules || {};

    if (!beat || typeof beat !== 'object') {
        return { valid: false, failedRuleIds: ['SCHEMA_OBJECT_REQUIRED'] };
    }

    const requiredText = ['thread_id', 'tempo', 'axis', 'expected_path', 'head_fake', 'partial_payoff', 'rehook'];
    for (const field of requiredText) {
        if (typeof beat[field] !== 'string' || !beat[field].trim()) {
            failedRuleIds.push(`SCHEMA_MISSING_${field.toUpperCase()}`);
        }
    }
    if (!Array.isArray(rules.tempo_modes) || !rules.tempo_modes.includes(beat.tempo)) {
        failedRuleIds.push('SCHEMA_INVALID_TEMPO');
    }
    if (Array.isArray(rules.allowed_axes) && !rules.allowed_axes.includes(beat.axis)) {
        failedRuleIds.push('SCHEMA_INVALID_AXIS');
    }

    if (rules.require_grounded_ids !== false) {
        if (!Array.isArray(beat.grounded_in_ids) || beat.grounded_in_ids.length === 0) {
            failedRuleIds.push('GROUNDED_IDS_REQUIRED');
        } else {
            const validIds = options.validIds || collectValidSimAndOverlayIds(storyState, options.engineRef, options.bufferedEvents);
            const missing = beat.grounded_in_ids.filter(id => !validIds.has(id));
            if (missing.length > 0) {
                failedRuleIds.push(`UNGROUNDED_IDS:${missing.join(',')}`);
            }
        }
    }

    const observerId = String(beat.observer_id || rules.epistemic_firewall?.default_observer_id || 'audience_surface');
    const fw = rules.epistemic_firewall || {};
    const hostOnlyIds = new Set(fw.host_only_ids || []);
    const grounded = Array.isArray(beat.grounded_in_ids) ? beat.grounded_in_ids : [];
    const muts = Array.isArray(beat.state_mutations) ? beat.state_mutations : [];

    if (fw.strict_observer_isolation !== false && observerId !== (fw.host_only_observer_id || 'host_only')) {
        const leakedHostOnly = grounded.filter(id => hostOnlyIds.has(id));
        if (leakedHostOnly.length > 0) {
            failedRuleIds.push(`EPISTEMIC_HOST_ONLY_LEAK:${leakedHostOnly.join(',')}`);
        }
        const epitaphId = fw.epitaph_id || 'settlement_7_epitaph';
        const entropyVal = Number(options.blindSpotEntropy ?? storyState?.last_band_snapshot?.blindSpotEntropy ?? 12);
        const observerKnowsEpitaph = Boolean(storyState?.epistemic_belief_overlay?.[observerId]?.[epitaphId]?.visibleToObserver);
        const mentionsEpitaph = grounded.includes(epitaphId) || /\bepitaph\b/i.test(`${beat.head_fake} ${beat.partial_payoff} ${beat.rehook}`);
        const promotingEpitaph = muts.some(m => m.op === 'promote_belief' && (m.factId === epitaphId || m.id === epitaphId) && entropyVal >= (fw.epitaph_reveal_entropy_threshold || 85));
        if (mentionsEpitaph && observerId !== 'epitaph_7' && !observerKnowsEpitaph && !promotingEpitaph && entropyVal < (fw.epitaph_reveal_entropy_threshold || 85)) {
            failedRuleIds.push('EPISTEMIC_EPITAPH_CONCEALED');
        }

        const overlayForObserver = storyState?.epistemic_belief_overlay?.[observerId] || {};
        for (const gid of grounded) {
            const fact = storyState?.world_facts?.[gid];
            if (fact && fact.visibility === 'hidden') {
                const belief = overlayForObserver[gid];
                const isKnown = Boolean(belief && belief.visibleToObserver === true);
                const beingPromoted = muts.some(m => (m.op === 'promote_belief' || m.op === 'reveal_fact') && (m.id === gid || m.factId === gid));
                if (!isKnown && !beingPromoted) {
                    failedRuleIds.push(`EPISTEMIC_HIDDEN_FACT_LEAK:${gid}`);
                }
            }
            if (fact && fact.scopeHouse && observerId.startsWith('house:') && observerId !== `house:${fact.scopeHouse}`) {
                const belief = overlayForObserver[gid];
                const beingPromoted = muts.some(m => m.op === 'promote_belief' && (m.id === gid || m.factId === gid));
                if (!belief?.visibleToObserver && !beingPromoted) {
                    failedRuleIds.push(`EPISTEMIC_CROSS_SETTLEMENT_OMNISCIENCE:${gid}`);
                }
            }
        }
    }

    const allowedOps = new Set(rules.allowed_mutation_ops || []);
    const pendingThreads = new Set();
    const pendingFacts = new Set();
    for (const m of muts) {
        if (!m || typeof m !== 'object' || !allowedOps.has(m.op)) {
            failedRuleIds.push(`INVALID_MUTATION_OP:${m?.op || 'missing'}`);
            continue;
        }
        if (m.op === 'spawn_thread') {
            if (!m.id) failedRuleIds.push('MUTATION_MISSING_ID:spawn_thread');
            else pendingThreads.add(m.id);
        } else if (m.op === 'add_fact') {
            if (!m.id) failedRuleIds.push('MUTATION_MISSING_ID:add_fact');
            else pendingFacts.add(m.id);
        } else if (m.op === 'close_thread' || m.op === 'update_thread' || m.op === 'expire_thread') {
            if (!storyState?.threads?.[m.id] && !pendingThreads.has(m.id)) {
                failedRuleIds.push(`MUTATION_UNKNOWN_THREAD:${m.id}`);
            }
        } else if (m.op === 'update_clock') {
            if (!storyState?.clocks?.[m.id]) {
                failedRuleIds.push(`MUTATION_UNKNOWN_CLOCK:${m.id}`);
            }
        } else if (m.op === 'reveal_fact') {
            if (!storyState?.world_facts?.[m.id] && !pendingFacts.has(m.id)) {
                failedRuleIds.push(`MUTATION_UNKNOWN_FACT:${m.id}`);
            }
        }
    }

    const rehookRegexes = compileRegexList(rules.scoped_banned_rehook_phrases);
    const transitionSample = `${beat.rehook || ''} ${beat.head_fake || ''}`;
    for (const rx of rehookRegexes) {
        if (rx.test(transitionSample)) {
            failedRuleIds.push(`BANNED_REHOOK_PHRASE:${rx.source}`);
        }
    }

    const hypeRegexes = compileRegexList(rules.global_banned_hype_words);
    const allProse = `${beat.expected_path || ''} ${beat.head_fake || ''} ${beat.partial_payoff || ''} ${beat.rehook || ''}`;
    for (const rx of hypeRegexes) {
        if (rx.test(allProse)) {
            failedRuleIds.push(`BANNED_HYPE_WORD:${rx.source}`);
        }
    }

    const activeThread = storyState?.threads?.[beat.thread_id];
    if (rules.novelty_axis_rotation !== false && activeThread && activeThread.last_axis) {
        const cleanExpectedPath = String(beat.expected_path || '').replace(/\s*\[axis:[^\]]*\]$/i, '').trim().toLowerCase();
        const cleanLastPath = String(activeThread.last_expected_path || '').replace(/\s*\[axis:[^\]]*\]$/i, '').trim().toLowerCase();
        const sameAxis = beat.axis === activeThread.last_axis;
        const samePath = cleanExpectedPath === cleanLastPath;
        if (sameAxis && samePath) {
            failedRuleIds.push('NOVELTY_AXIS_REPEAT');
        }
    }

    const beatDay = Number(options.day ?? storyState?.cursor?.day ?? NaN);
    const sigLedger = storyState?.beat_signature_ledger;
    const dedupeCooldownDays = Number(rules.duplicate_beat_cooldown_days ?? 30);
    if (sigLedger && Number.isFinite(beatDay)) {
        const sig = computeBeatSignature(beat);
        const lastSeenDay = sigLedger[sig];
        if (lastSeenDay !== undefined && (beatDay - Number(lastSeenDay)) >= 0 && (beatDay - Number(lastSeenDay)) < dedupeCooldownDays) {
            failedRuleIds.push('DUPLICATE_BEAT_PATTERN');
        }
    }

    return { valid: failedRuleIds.length === 0, failedRuleIds };
}

export function computeBeatSignature(beat) {
    const cleanBasePath = String(beat?.expected_path || '')
        .replace(/\s*\[axis:[^\]]*\]$/i, '')
        .replace(/\bShift\s+\d+\b/gi, 'Shift')
        .replace(/\bevt_\d+\b/gi, 'evt')
        .replace(/\bthr_child_\d+(?:_\d+)?\b/gi, 'thr_child')
        .replace(/_\d+(?:_\d+)?\b/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
    const normIds = Array.from(new Set(
        (Array.isArray(beat?.grounded_in_ids) ? beat.grounded_in_ids : [])
            .map(id => String(id || '')
                .replace(/\bthr_child_\d+(?:_\d+)?\b/gi, 'thr_child')
                .replace(/\bevt_\d+\b/gi, 'evt')
                .replace(/_\d+(?:_\d+)?\b/g, '')
                .trim()
                .toLowerCase())
            .filter(Boolean)
    )).sort();
    return `${cleanBasePath}|${normIds.join(',')}`;
}

export function sliceContextForThread(storyState, threadId, observerId = 'audience_surface') {
    const thread = storyState?.threads?.[threadId] || Object.values(storyState?.threads || {})[0] || null;
    const obsKey = String(observerId || 'audience_surface');
    const isHost = obsKey === 'host_only';
    const overlay = storyState?.epistemic_belief_overlay?.[obsKey] || {};

    const focalClocks = Object.entries(storyState?.clocks || {})
        .slice(0, 3)
        .map(([id, c]) => ({ id, label: c.label, value: c.value, threshold: c.threshold }));

    const focalPressures = [];
    if (thread?.focal_pressure_id && (isHost || !String(thread.focal_pressure_id).includes('GEOLOGICAL_DISSONANCE'))) {
        focalPressures.push({ id: thread.focal_pressure_id, focal: true });
    }
    for (const [k, val] of Object.entries(storyState?.last_band_snapshot || {})) {
        const pid = `pressure:${k}`;
        if (pid === thread?.focal_pressure_id) continue;
        if (!isHost && k === 'geologicalDissonance') continue;
        if (focalPressures.length < 4) focalPressures.push({ id: pid, value: val });
    }

    const adjacentFacts = [];
    const beliefGaps = [];
    for (const [factId, fact] of Object.entries(storyState?.world_facts || {})) {
        if (!isHost && fact.hostOnly) continue;
        if (!isHost && fact.scopeHouse && obsKey.startsWith('house:') && obsKey !== `house:${fact.scopeHouse}`) continue;
        const belief = overlay[factId];
        const known = Boolean(belief?.visibleToObserver);
        if (!known && fact.visibility === 'hidden') {
            beliefGaps.push({
                factId,
                believedSummary: belief?.beliefText || fact.surfaceCover || 'Unobserved discrepancy',
                actualFactId: factId
            });
        }
        if (adjacentFacts.length < 6) {
            adjacentFacts.push({
                id: factId,
                text: (known || isHost) ? fact.text : `[UNVERIFIED GAP: ${belief?.beliefText || fact.surfaceCover || 'ledger anomaly'}]`,
                knownByObserver: known
            });
        }
    }

    const recentHistory = (storyState?.recent_summaries || []).slice(-5);
    return {
        observer_id: obsKey,
        cursor: { ...(storyState?.cursor || {}) },
        tempo: storyState?.tempo_state?.current || 'simmer',
        tier1_focal: {
            thread: thread ? { ...thread } : null,
            clocks: focalClocks,
            focal_pressures: focalPressures
        },
        tier2_adjacent: {
            facts: adjacentFacts,
            belief_gaps: beliefGaps.slice(0, 4)
        },
        tier3_history: recentHistory
    };
}


