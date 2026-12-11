// ============================================================================
// Dark Forest Engine - FactPacket Schema & Deterministic Narrative Distortion
// Pure JS / Zero Three.js / Zero DOM — Step 2 of Information Economy
// File: src/systems/narrative_manifest.js
// ============================================================================

import { PACKET_ALIGNMENT } from './graph_engine.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const PACKET_TYPES = Object.freeze({
    TRADE_INTELLIGENCE: Object.freeze({
        id: 'TRADE_INTELLIGENCE',
        alignment: PACKET_ALIGNMENT.ORDERLY,
        carrierBound: true,
        allowPassiveDiffusion: false,
        baseCredibility: 92
    }),
    FACT_DOSSIER: Object.freeze({
        id: 'FACT_DOSSIER',
        alignment: PACKET_ALIGNMENT.ORDERLY,
        carrierBound: true,
        allowPassiveDiffusion: false,
        baseCredibility: 88
    }),
    GUILD_DISPATCH: Object.freeze({
        id: 'GUILD_DISPATCH',
        alignment: PACKET_ALIGNMENT.ORDERLY,
        carrierBound: true,
        allowPassiveDiffusion: false,
        baseCredibility: 90
    }),
    CORRUPTION_REPORT: Object.freeze({
        id: 'CORRUPTION_REPORT',
        alignment: PACKET_ALIGNMENT.ORDERLY,
        carrierBound: true,
        allowPassiveDiffusion: true,
        baseCredibility: 82
    }),
    RUMOR_TALK: Object.freeze({
        id: 'RUMOR_TALK',
        alignment: PACKET_ALIGNMENT.HERESY,
        carrierBound: false,
        allowPassiveDiffusion: true,
        baseCredibility: 48
    }),
    OMEN_HERESY: Object.freeze({
        id: 'OMEN_HERESY',
        alignment: PACKET_ALIGNMENT.HERESY,
        carrierBound: false,
        allowPassiveDiffusion: true,
        baseCredibility: 35
    })
});

export const CLAIM_STATES = Object.freeze({
    VERIFIED: 'VERIFIED',
    DISPUTED: 'DISPUTED',
    CORRUPTED: 'CORRUPTED',
    MYTH_MUTATED: 'MYTH_MUTATED'
});

const HERETICAL_MUTATION_THEMES = Object.freeze([
    { tag: 'SOVEREIGN_HUSK_OMEN', titlePrefix: '[VOID-TOUCHED OMEN]', riskSuffix: 'Whispers claim the Pale Sovereign already breached the tether post.', biasHouse: 'The Pale Sovereign' },
    { tag: 'ANCHOR_SEVERANCE_PANIC', titlePrefix: '[CHAIN-SNAP RUMOR]', riskSuffix: 'Talk spreads that fifty-ton anchor links are liquefying in the dark.', biasHouse: 'House Grim' },
    { tag: 'CHRONO_GAP_LEAK', titlePrefix: '[6000-YEAR SLIP]', riskSuffix: 'Witnesses swear the sun dial jumped seven days behind Terminus.', biasHouse: 'House Terminus' },
    { tag: 'SMUGGLED_STILL_HERESY', titlePrefix: '[ILLICIT STILL WHISPER]', riskSuffix: 'Mutated tales accuse the Crown assessors of burning pure grain for resin.', biasHouse: 'House Shadowfen' }
]);

const RIVAL_HOUSE_BIASES = Object.freeze([
    'House Gallows', 'House Shadowfen', 'House Mire', 'House Crow', 'House Blackwood', 'House Cull', 'House Terminus'
]);

function hashString32(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'df_packet');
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

export function deriveClaimState(distortionScore = 0, mutationScore = 0, alignment = PACKET_ALIGNMENT.ORDERLY) {
    if (alignment === PACKET_ALIGNMENT.HERESY && mutationScore >= 0.45) return CLAIM_STATES.MYTH_MUTATED;
    if (distortionScore >= 0.72) return CLAIM_STATES.MYTH_MUTATED;
    if (distortionScore >= 0.42) return CLAIM_STATES.CORRUPTED;
    if (distortionScore >= 0.14 || mutationScore >= 0.20) return CLAIM_STATES.DISPUTED;
    return CLAIM_STATES.VERIFIED;
}

let _packetSeq = 0;

/**
 * Creates a canonical FactPacket carrying the 5 Manifesto Fact properties
 * (source, owner, value, cost, risk) plus provenance, alignment, and distortion telemetry.
 */
export function createFactPacket(opts = {}) {
    const typeSpec = PACKET_TYPES[String(opts.packetType || 'FACT_DOSSIER').toUpperCase()] || PACKET_TYPES.FACT_DOSSIER;
    const alignment = String(opts.alignment || typeSpec.alignment).toUpperCase();
    const originNodeId = Number(opts.originNodeId ?? 0);
    const currentNodeId = Number(opts.currentNodeId ?? originNodeId);
    const targetNodeId = opts.targetNodeId !== undefined && opts.targetNodeId !== null ? Number(opts.targetNodeId) : null;
    const createdDay = Number(opts.createdDay ?? 1);
    const createdHour = Number(opts.createdHour ?? 6);
    _packetSeq += 1;

    const id = opts.id || `pkt_${typeSpec.id.toLowerCase()}_${createdDay}_${_packetSeq}`;
    const seed = opts.seed !== undefined ? (Number(opts.seed) >>> 0) : hashString32(`${id}|${originNodeId}|${opts.title || ''}|${createdDay}`);
    const payloadInput = opts.payload || {};

    const payload = {
        title: String(opts.title || payloadInput.title || 'Unverified Border Ledger'),
        targetHouse: String(opts.targetHouse || payloadInput.targetHouse || 'House Gallows'),
        source: String(opts.source || payloadInput.source || `Archive Runner Dispatch (Node #${originNodeId})`),
        owner: String(opts.owner || payloadInput.owner || opts.originHouse || 'House Aethel'),
        value: {
            fuel: Number(opts.valueFuel ?? payloadInput.value?.fuel ?? 10),
            res: Number(opts.valueRes ?? payloadInput.value?.res ?? 14),
            coin: Number(opts.coinValue ?? payloadInput.value?.coin ?? 35),
            commodity: String(opts.commodity || payloadInput.value?.commodity || 'ironbark_dust')
        },
        cost: String(opts.costPaid || payloadInput.cost || '6h Courier Escort & Toll Stamp'),
        risk: String(opts.riskDesc || payloadInput.risk || 'Exposes House supply variance along the King\'s Chain.')
    };

    const distortionScore = Number(Math.max(0, Math.min(1, opts.distortionScore ?? 0)).toFixed(3));
    const mutationScore = Number(Math.max(0, Math.min(1, opts.mutationScore ?? 0)).toFixed(3));
    const credibility = Number(Math.max(5, Math.min(100, opts.credibility ?? typeSpec.baseCredibility)).toFixed(1));

    return {
        id,
        packetType: typeSpec.id,
        alignment,
        carrierBound: opts.carrierBound !== undefined ? Boolean(opts.carrierBound) : typeSpec.carrierBound,
        allowPassiveDiffusion: opts.allowPassiveDiffusion !== undefined ? Boolean(opts.allowPassiveDiffusion) : typeSpec.allowPassiveDiffusion,
        originNodeId,
        originHouse: String(opts.originHouse || payload.owner),
        currentNodeId,
        targetNodeId,
        hops: Number(opts.hops ?? 0),
        hopHistory: Array.isArray(opts.hopHistory) ? [...opts.hopHistory] : [],
        createdDay,
        createdHour,
        transitHours: Number(opts.transitHours ?? 0),
        seed,
        distortionScore,
        mutationScore,
        credibility,
        claimState: deriveClaimState(distortionScore, mutationScore, alignment),
        calibrationRequired: Boolean(distortionScore >= 0.25),
        calibrationCost: Number(opts.calibrationCost ?? 0),
        missingFields: Array.isArray(opts.missingFields) ? [...opts.missingFields] : [],
        mutations: Array.isArray(opts.mutations) ? [...opts.mutations] : [],
        payload,
        canonicalSnapshot: JSON.parse(JSON.stringify(payload))
    };
}

/**
 * Deterministically propagates a FactPacket across one SettlementGraph edge evaluation.
 * - ORDERLY packets suffer VoidTaint friction, value drift, field redaction, and calibration cost.
 * - HERESY / OMEN packets amplify & mutate claims toward eldritch/faction bias without deleting fields.
 */
export function propagatePacketAlongEdge(packet, edgeEval = {}, options = {}) {
    if (!packet) return null;
    const next = {
        ...packet,
        payload: {
            ...packet.payload,
            value: { ...(packet.payload?.value || {}) }
        },
        hopHistory: [...(packet.hopHistory || [])],
        missingFields: [...(packet.missingFields || [])],
        mutations: [...(packet.mutations || [])]
    };

    const edgeSeed = hashString32(`${next.seed}|${edgeEval.edgeId || 'edge'}|${next.hops}|${options.stepTag || ''}`);
    const rng = mulberry32(edgeSeed);

    const toNodeId = options.toNodeId !== undefined ? Number(options.toNodeId) : next.currentNodeId;
    const fromNodeId = options.fromNodeId !== undefined ? Number(options.fromNodeId) : next.currentNodeId;
    const edgeTaint = Number(edgeEval.edgeTaint ?? 0.2);
    const edgeDistortion = Number(edgeEval.distortion ?? 0.06);
    const edgeMutation = Number(edgeEval.mutationBias ?? 0.0);
    const hopHours = Number(edgeEval.effectiveTravelHours ?? edgeEval.baseTravelHours ?? 4);

    let distDelta = 0;
    let mutDelta = 0;

    if (next.alignment === PACKET_ALIGNMENT.HERESY) {
        mutDelta = Number((edgeMutation * (0.75 + rng() * 0.5) + 0.05).toFixed(3));
        distDelta = Number((edgeDistortion * 0.45 * (0.8 + rng() * 0.4)).toFixed(3));
        next.mutationScore = Number(Math.min(1, next.mutationScore + mutDelta).toFixed(3));
        next.distortionScore = Number(Math.min(1, next.distortionScore + distDelta).toFixed(3));

        const ampMult = 1.12 + edgeTaint * 0.38;
        next.payload.value.fuel = Math.round((next.payload.value.fuel || 8) * ampMult);
        next.payload.value.res = Math.round((next.payload.value.res || 12) * ampMult);

        if (rng() < Math.min(0.95, 0.35 + edgeMutation) || (next.mutationScore >= 0.35 && next.mutations.length === 0)) {
            const theme = HERETICAL_MUTATION_THEMES[Math.floor(rng() * HERETICAL_MUTATION_THEMES.length)];
            const rivalBias = RIVAL_HOUSE_BIASES[Math.floor(rng() * RIVAL_HOUSE_BIASES.length)];
            if (!next.payload.title.startsWith(theme.titlePrefix)) {
                next.payload.title = `${theme.titlePrefix} ${next.payload.title}`;
            }
            next.payload.targetHouse = edgeTaint >= 0.35 ? theme.biasHouse : rivalBias;
            if (!next.payload.risk.includes(theme.riskSuffix)) {
                next.payload.risk = `${next.payload.risk} ${theme.riskSuffix}`.trim();
            }
            next.mutations.push({
                hop: next.hops + 1,
                tag: theme.tag,
                biasedHouse: next.payload.targetHouse,
                edgeId: edgeEval.edgeId || 'unknown'
            });
        }
        next.credibility = Number(Math.max(10, next.credibility - distDelta * 18 + mutDelta * 6).toFixed(1));
    } else {
        distDelta = Number((edgeDistortion * (0.75 + rng() * 0.5)).toFixed(3));
        next.distortionScore = Number(Math.min(1, next.distortionScore + distDelta).toFixed(3));
        next.credibility = Number(Math.max(5, next.credibility - distDelta * 45).toFixed(1));

        const drift = 1 + (rng() * 2 - 1) * Math.min(0.35, distDelta);
        next.payload.value.fuel = Math.max(1, Math.round((next.payload.value.fuel || 8) * drift));
        next.payload.value.res = Math.max(1, Math.round((next.payload.value.res || 12) * drift));
        next.payload.value.coin = Math.max(4, Math.round((next.payload.value.coin || 20) * drift));

        const redactRoll = rng();
        if (redactRoll < edgeDistortion * 0.85) {
            const fields = ['source', 'owner', 'cost', 'risk'];
            const available = fields.filter(f => !next.missingFields.includes(f));
            if (available.length > 0) {
                const picked = available[Math.floor(rng() * available.length)];
                next.missingFields.push(picked);
                next.payload[picked] = `[REDACTED / CHURN STATIC @ HOP ${next.hops + 1}]`;
            }
        }
    }

    next.hops += 1;
    next.currentNodeId = toNodeId;
    next.transitHours = Number((next.transitHours + hopHours).toFixed(2));
    next.claimState = deriveClaimState(next.distortionScore, next.mutationScore, next.alignment);
    next.calibrationRequired = next.distortionScore >= 0.25 || next.missingFields.length > 0;
    next.calibrationCost = next.calibrationRequired
        ? Math.max(2, Math.round(next.distortionScore * 12 + next.missingFields.length * 4))
        : 0;

    next.hopHistory.push({
        hop: next.hops,
        fromNodeId,
        toNodeId,
        edgeId: edgeEval.edgeId || 'edge',
        terrainType: edgeEval.terrainType || 'ROAD',
        edgeTaint,
        distortionApplied: distDelta,
        mutationApplied: mutDelta,
        day: Number(options.day ?? next.createdDay),
        hour: Number(options.hour ?? next.createdHour)
    });

    return next;
}


/**
 * Propagates a FactPacket across a full GraphEngine shortest path result.
 */
export function propagatePacketAlongPath(packet, pathResult, options = {}) {
    if (!packet || !pathResult?.found) return packet;
    let cur = packet;
    for (const edgeStep of pathResult.edges || []) {
        cur = propagatePacketAlongEdge(cur, edgeStep, {
            fromNodeId: edgeStep.from,
            toNodeId: edgeStep.to,
            day: options.day,
            hour: options.hour,
            stepTag: options.stepTag
        });
    }
    return cur;
}

/**
 * Calibrates a distorted FactPacket against a Rúnakefli split-tally check in TruthRecoveryObservatory.
 */
export function calibrateFactPacket(packet, splitTallyCheck = { verified: true }) {
    if (!packet) return { calibrated: false, reason: 'INVALID_PACKET', packet: null };
    const next = {
        ...packet,
        payload: JSON.parse(JSON.stringify(packet.canonicalSnapshot || packet.payload)),
        missingFields: [],
        calibrationRequired: false,
        calibrationCost: 0
    };

    if (splitTallyCheck?.forgeryDetected || splitTallyCheck?.verified === false) {
        return {
            calibrated: false,
            reason: 'SPLIT_TALLY_FORGERY',
            packet: {
                ...packet,
                claimState: CLAIM_STATES.CORRUPTED,
                credibility: Math.max(5, Number((packet.credibility * 0.4).toFixed(1)))
            }
        };
    }

    next.distortionScore = Number(Math.max(0, packet.distortionScore * 0.15).toFixed(3));
    next.mutationScore = Number(Math.max(0, packet.mutationScore * 0.25).toFixed(3));
    next.credibility = Number(Math.min(99, Math.max(85, packet.credibility + 25)).toFixed(1));
    next.claimState = CLAIM_STATES.VERIFIED;
    return { calibrated: true, reason: 'CALIBRATED_BY_SPLIT_TALLY', packet: next };
}

/**
 * Converts a FactPacket into the 5-property Dossier shape consumed by RealityEditorVault.discoverFact().
 */
export function toRealityVaultFact(packet) {
    if (!packet) return null;
    const p = packet.payload || {};
    return {
        id: `fact_pkt_${packet.id}`,
        packetId: packet.id,
        packetType: packet.packetType,
        alignment: packet.alignment,
        claimState: packet.claimState,
        distortionScore: packet.distortionScore,
        mutationScore: packet.mutationScore,
        calibrationRequired: packet.calibrationRequired,
        calibrationCost: packet.calibrationCost,
        originNodeId: packet.originNodeId,
        currentNodeId: packet.currentNodeId,
        hops: packet.hops,
        title: p.title,
        source: p.source,
        owner: p.owner,
        targetHouse: p.targetHouse,
        valueFuel: p.value?.fuel ?? 10,
        valueRes: p.value?.res ?? 14,
        coinValue: p.value?.coin ?? 30,
        commodity: p.value?.commodity ?? 'ironbark_dust',
        costPaid: p.cost,
        riskDesc: p.risk,
        credibility: packet.credibility
    };
}

export class NarrativeManifestEngine {
    createPacket(opts) {
        return createFactPacket(opts);
    }

    propagateAlongEdge(packet, edgeEval, options) {
        return propagatePacketAlongEdge(packet, edgeEval, options);
    }

    propagateAlongPath(packet, pathResult, options) {
        return propagatePacketAlongPath(packet, pathResult, options);
    }

    calibrate(packet, splitTallyCheck) {
        return calibrateFactPacket(packet, splitTallyCheck);
    }

    toVaultFact(packet) {
        return toRealityVaultFact(packet);
    }
}

const singleton = rootScope.NarrativeManifestEngine || new NarrativeManifestEngine();
rootScope.NarrativeManifestEngine = singleton;
export default singleton;


