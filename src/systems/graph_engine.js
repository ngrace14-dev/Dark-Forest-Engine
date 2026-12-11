// ============================================================================
// Dark Forest Engine - Headless Settlement Graph & Route Topology (GraphEngine)
// Pure JS / Zero Three.js / Zero DOM — Step 1 of Information Economy
// File: src/systems/graph_engine.js
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const TERRAIN_ROUTE_TYPES = Object.freeze({
    ROAD: Object.freeze({
        id: 'ROAD',
        label: 'Cobbled Runic Causeway',
        speedMult: 1.0,
        baseDistortion: 0.06,
        passiveBandwidth: 1.0
    }),
    CANAL_WATER: Object.freeze({
        id: 'CANAL_WATER',
        label: 'Sluice & Dendritic Canal Corridor',
        speedMult: 1.35,
        baseDistortion: 0.04,
        passiveBandwidth: 0.85
    }),
    MOUNTAIN_PASS: Object.freeze({
        id: 'MOUNTAIN_PASS',
        label: 'Mountain Ring & Mirage Pass',
        speedMult: 0.55,
        baseDistortion: 0.16,
        passiveBandwidth: 0.45
    })
});

export const PACKET_ALIGNMENT = Object.freeze({
    ORDERLY: 'ORDERLY',
    HERESY: 'HERESY'
});

export const LAYOUT_SLUG_TO_NODE_ID = Object.freeze({
    capital_aethelgard: 0,
    the_capital: 0,
    oakhaven: 1,
    gallows_hill: 2,
    mires_edge: 3,
    blackwood: 4,
    hollow_creek: 5,
    ashen_hold: 6,
    epitaph: 7,
    crows_perch: 8,
    widows_web: 9,
    thornbury: 10,
    thornvale: 10,
    gloomhaven: 11,
    duskendale: 12,
    grimsby: 13,
    shadowfen: 14,
    iron_retort: 14,
    blighted_watch: 15,
    bleakmire: 16,
    wraiths_end: 17,
    cullfield: 18,
    terminus: 19,
    terminus_gate: 19,
    aegis_rest: 20
});

export const CANONICAL_GRAPH_NODES = Object.freeze([
    { id: 0, slug: 'capital_aethelgard', name: 'The Capital', house: 'House Aethel', industry: 'barrier_fuel', x: 2000, y: 2000, rZone: 'INNER_FOREST', biome: 'CLEARING', baseTaint: 0.05, chainIdx: 0, isCrownSeat: true, hasCanalCorridor: true },
    { id: 1, slug: 'oakhaven', name: 'Oakhaven', house: 'House Oakheart', industry: 'ironwood', x: 2260, y: 2180, rZone: 'INNER_FOREST', biome: 'DENSE_FOREST', baseTaint: 0.12, chainIdx: 1 },
    { id: 2, slug: 'gallows_hill', name: 'Gallows Hill', house: 'House Gallows', industry: 'runic_dust', x: 1710, y: 2290, rZone: 'INNER_FOREST', biome: 'HILLS', baseTaint: 0.18, chainIdx: 2 },
    { id: 3, slug: 'mires_edge', name: "Mire's Edge", house: 'House Mire', industry: 'toxic_fungi', x: 2380, y: 1740, rZone: 'INNER_FOREST', biome: 'RIVER_VALLEY', baseTaint: 0.24, chainIdx: 7, hasCanalCorridor: true },
    { id: 4, slug: 'blackwood', name: 'Blackwood', house: 'House Blackwood', industry: 'weevil_fluid', x: 1620, y: 1690, rZone: 'INNER_FOREST', biome: 'DENSE_FOREST', baseTaint: 0.22, chainIdx: 12 },
    { id: 5, slug: 'hollow_creek', name: 'Hollow Creek', house: 'House Hollow', industry: 'gator_leather', x: 2040, y: 2520, rZone: 'INNER_FOREST', biome: 'RIVER_VALLEY', baseTaint: 0.20, chainIdx: 8, hasCanalCorridor: true },
    { id: 6, slug: 'ashen_hold', name: 'Ashen Hold', house: 'House Ashen', industry: 'basalt_tablets', x: 2560, y: 2040, rZone: 'INNER_FOREST', biome: 'HILLS', baseTaint: 0.26, chainIdx: 14 },
    { id: 7, slug: 'epitaph', name: 'Epitaph', house: 'Hidden Sanctuary of Epitaph', industry: 'fallen_era_household_runes', x: 1120, y: 1180, rZone: 'OUTER_HORIZON', biome: 'OUTER_DUNES', baseTaint: 0.02, chainIdx: -1, hiddenGapKeeper: true, concealedByFallenEraRunes: true },
    { id: 8, slug: 'crows_perch', name: "Crow's Perch", house: 'House Crow', industry: 'intel', x: 1460, y: 2040, rZone: 'INNER_FOREST', biome: 'HILLS', baseTaint: 0.16, chainIdx: 5 },
    { id: 9, slug: 'widows_web', name: "Widow's Web", house: 'House Widow', industry: 'cold_resin', x: 1860, y: 1450, rZone: 'INNER_FOREST', biome: 'DENSE_FOREST', baseTaint: 0.25, chainIdx: 6 },
    { id: 10, slug: 'thornvale', name: 'Thornbury', house: 'House Thorn', industry: 'pacifying_wax', x: 2280, y: 1460, rZone: 'INNER_FOREST', biome: 'CLEARING', baseTaint: 0.15, chainIdx: 3, hasCanalCorridor: true },
    { id: 11, slug: 'gloomhaven', name: 'Gloomhaven', house: 'House Gloom', industry: 'gloom_glass', x: 2940, y: 2480, rZone: 'OUTER_HORIZON', biome: 'HILLS', baseTaint: 0.34, chainIdx: 15 },
    { id: 12, slug: 'duskendale', name: 'Duskendale', house: 'House Dusken', industry: 'kinetic_silk', x: 3120, y: 1820, rZone: 'OUTER_HORIZON', biome: 'RIVER_VALLEY', baseTaint: 0.30, chainIdx: 4, hasCanalCorridor: true },
    { id: 13, slug: 'grimsby', name: 'Grimsby', house: 'House Grim', industry: 'tether_chains', x: 2780, y: 1120, rZone: 'OUTER_HORIZON', biome: 'HILLS', baseTaint: 0.28, chainIdx: 10 },
    { id: 14, slug: 'iron_retort', name: 'Shadowfen', house: 'House Shadowfen', industry: 'pre_fuel_matrix', x: 1980, y: 880, rZone: 'OUTER_HORIZON', biome: 'OUTER_DUNES', baseTaint: 0.38, chainIdx: 16, hasCanalCorridor: true },
    { id: 15, slug: 'blighted_watch', name: 'Blighted Watch', house: 'House Blightwatch', industry: 'conduit_rods', x: 1240, y: 960, rZone: 'OUTER_HORIZON', biome: 'HILLS', baseTaint: 0.45, chainIdx: 17 },
    { id: 16, slug: 'bleakmire', name: 'Bleakmire', house: 'House Bleak', industry: 'pale_caps', x: 860, y: 1680, rZone: 'OUTER_HORIZON', biome: 'DENSE_FOREST', baseTaint: 0.42, chainIdx: 9 },
    { id: 17, slug: 'wraiths_end', name: "Wraith's End", house: 'House Wraith', industry: 'abyssal_oil', x: 920, y: 2540, rZone: 'OUTER_HORIZON', biome: 'RIVER_VALLEY', baseTaint: 0.40, chainIdx: 11, hasCanalCorridor: true },
    { id: 18, slug: 'cullfield', name: 'Cullfield', house: 'House Cull', industry: 'cardiac_catalysts', x: 1380, y: 3120, rZone: 'OUTER_HORIZON', biome: 'MOUNTAIN_RING', baseTaint: 0.36, chainIdx: 13 },
    { id: 19, slug: 'terminus_gate', name: 'Terminus', house: 'House Terminus', industry: 'containment_defense', x: 2260, y: 3180, rZone: 'OUTER_HORIZON', biome: 'MOUNTAIN_RING', baseTaint: 0.32, chainIdx: 19, crossesMountainRing: true },
    { id: 20, slug: 'aegis_rest', name: 'Aegis Rest (Outer Ward)', house: 'Crown Outer Sanctuary', industry: 'spatial_stabilization', x: 2920, y: 2920, rZone: 'OUTER_HORIZON', biome: 'MOUNTAIN_RING', baseTaint: 0.22, chainIdx: 18 }
]);

const KINGS_CHAIN_ORDER = [0, 1, 2, 10, 12, 8, 9, 3, 5, 16, 13, 17, 4, 18, 6, 11, 14, 15, 20, 19];

const RAW_CORRIDOR_SPECS = [
    { id: 'route_oak_cap', from: 1, to: 0, terrainType: 'ROAD', isTradeCorridor: true },
    { id: 'route_retort_cap', from: 14, to: 0, terrainType: 'ROAD', isTradeCorridor: true },
    { id: 'route_retort_mire', from: 14, to: 3, terrainType: 'CANAL_WATER', isTradeCorridor: true },
    { id: 'route_mire_cap', from: 3, to: 0, terrainType: 'CANAL_WATER', isTradeCorridor: true },
    { id: 'route_widow_oak', from: 9, to: 1, terrainType: 'ROAD', isTradeCorridor: true },
    { id: 'route_black_grim', from: 4, to: 13, terrainType: 'ROAD', isTradeCorridor: true },
    { id: 'route_ashen_term', from: 6, to: 19, terrainType: 'MOUNTAIN_PASS', isTradeCorridor: true, crossesMountainRing: true },
    { id: 'route_dusk_hollow', from: 12, to: 5, terrainType: 'CANAL_WATER', isTradeCorridor: true },
    { id: 'canal_cap_hollow', from: 0, to: 5, terrainType: 'CANAL_WATER' },
    { id: 'canal_mire_thorn', from: 3, to: 10, terrainType: 'CANAL_WATER' },
    { id: 'canal_wraith_bleak', from: 17, to: 16, terrainType: 'CANAL_WATER' },
    { id: 'pass_cull_term', from: 18, to: 19, terrainType: 'MOUNTAIN_PASS', crossesMountainRing: true },
    { id: 'pass_aegis_term', from: 20, to: 19, terrainType: 'MOUNTAIN_PASS', crossesMountainRing: true },
    { id: 'hidden_epitaph_blighted', from: 7, to: 15, terrainType: 'MOUNTAIN_PASS', hiddenOnly: true, crossesMountainRing: true },
    { id: 'hidden_epitaph_terminus', from: 7, to: 19, terrainType: 'MOUNTAIN_PASS', hiddenOnly: true, crossesMountainRing: true }
];

const MILES_PER_PX = 0.19947;
const BASE_MARCH_MPH = 2.8;

export class GraphEngine {
    constructor() {
        this.nodes = new Map();
        this.edges = [];
        this.adjacency = new Map();
        this.dynamicNodeTaint = new Map();
        this.severedCorridors = new Set();
        this.epitaphRevealed = false;
        this._buildCanonicalGraph();
    }

    _buildCanonicalGraph() {
        this.nodes.clear();
        this.edges = [];
        this.adjacency.clear();

        for (const n of CANONICAL_GRAPH_NODES) {
            this.nodes.set(n.id, { ...n });
            this.adjacency.set(n.id, []);
            this.dynamicNodeTaint.set(n.id, n.baseTaint);
        }

        const pairKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
        const seenPairs = new Map();

        const addOrMergeEdge = (spec) => {
            const na = this.nodes.get(spec.from);
            const nb = this.nodes.get(spec.to);
            if (!na || !nb || na.id === nb.id) return;

            const key = pairKey(na.id, nb.id);
            if (seenPairs.has(key)) {
                const existing = seenPairs.get(key);
                if (spec.isKingsChain) existing.isKingsChain = true;
                if (spec.isTradeCorridor) existing.isTradeCorridor = true;
                if (spec.terrainType === 'CANAL_WATER') {
                    existing.terrainType = 'CANAL_WATER';
                    this._recomputeEdgeBaseMetrics(existing, na, nb);
                }
                return;
            }

            const edge = {
                id: spec.id,
                from: na.id,
                to: nb.id,
                terrainType: spec.terrainType || 'ROAD',
                isKingsChain: Boolean(spec.isKingsChain),
                isTradeCorridor: Boolean(spec.isTradeCorridor),
                crossesMountainRing: Boolean(spec.crossesMountainRing || na.biome === 'MOUNTAIN_RING' || nb.biome === 'MOUNTAIN_RING'),
                hiddenOnly: Boolean(spec.hiddenOnly)
            };
            this._recomputeEdgeBaseMetrics(edge, na, nb);
            this.edges.push(edge);
            seenPairs.set(key, edge);
            this.adjacency.get(na.id).push(edge);
            this.adjacency.get(nb.id).push(edge);
        };

        for (let i = 0; i < KINGS_CHAIN_ORDER.length - 1; i++) {
            const from = KINGS_CHAIN_ORDER[i];
            const to = KINGS_CHAIN_ORDER[i + 1];
            const na = this.nodes.get(from);
            const nb = this.nodes.get(to);
            const useCanal = Boolean(na?.hasCanalCorridor && nb?.hasCanalCorridor);
            const usePass = Boolean(na?.biome === 'MOUNTAIN_RING' && nb?.biome === 'MOUNTAIN_RING');
            addOrMergeEdge({
                id: `chain_${from}_${to}`,
                from,
                to,
                terrainType: useCanal ? 'CANAL_WATER' : (usePass ? 'MOUNTAIN_PASS' : 'ROAD'),
                isKingsChain: true
            });
        }

        for (const spec of RAW_CORRIDOR_SPECS) {
            addOrMergeEdge(spec);
        }
    }

    _recomputeEdgeBaseMetrics(edge, na, nb) {
        const distPx = Math.hypot(nb.x - na.x, nb.y - na.y);
        const distanceMiles = Number(Math.max(5, distPx * MILES_PER_PX).toFixed(1));
        const terrain = TERRAIN_ROUTE_TYPES[edge.terrainType] || TERRAIN_ROUTE_TYPES.ROAD;
        const effectiveMph = BASE_MARCH_MPH * terrain.speedMult;
        const travelHours = Number(Math.max(1, distanceMiles / effectiveMph).toFixed(2));
        const edgeTaint = Number((((na.baseTaint || 0) + (nb.baseTaint || 0)) * 0.5).toFixed(3));

        edge.distanceMiles = distanceMiles;
        edge.travelHours = travelHours;
        edge.baseLatency = travelHours;
        edge.baseDistortion = terrain.baseDistortion;
        edge.baseTaint = edgeTaint;
        edge.passiveBandwidth = terrain.passiveBandwidth;
    }

    resolveNodeId(idOrSlug) {
        if (typeof idOrSlug === 'number' && this.nodes.has(idOrSlug)) return idOrSlug;
        const str = String(idOrSlug ?? '').trim();
        if (/^\d+$/.test(str)) {
            const num = Number(str);
            if (this.nodes.has(num)) return num;
        }
        const norm = str.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
        if (LAYOUT_SLUG_TO_NODE_ID[norm] !== undefined) return LAYOUT_SLUG_TO_NODE_ID[norm];
        for (const node of this.nodes.values()) {
            const nodeNorm = node.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
            if (node.slug === norm || nodeNorm === norm) return node.id;
        }
        return null;
    }

    getNode(idOrSlug) {
        const id = this.resolveNodeId(idOrSlug);
        return id !== null ? this.nodes.get(id) : null;
    }

    listNodes({ includeHidden = this.epitaphRevealed } = {}) {
        const out = [];
        for (const node of this.nodes.values()) {
            if (!includeHidden && node.hiddenGapKeeper) continue;
            out.push({
                ...node,
                voidTaint: this.getNodeTaint(node.id)
            });
        }
        return out;
    }

    setEpitaphRevealed(revealed = true) {
        this.epitaphRevealed = Boolean(revealed);
    }

    setNodeTaint(idOrSlug, taintScalar) {
        const id = this.resolveNodeId(idOrSlug);
        if (id === null) return false;
        const clamped = Math.max(0, Math.min(1, Number(taintScalar) || 0));
        this.dynamicNodeTaint.set(id, Number(clamped.toFixed(3)));
        return true;
    }

    getNodeTaint(idOrSlug) {
        const id = this.resolveNodeId(idOrSlug);
        if (id === null) return 0;
        return this.dynamicNodeTaint.get(id) ?? this.nodes.get(id)?.baseTaint ?? 0;
    }

    setEdgeSevered(edgeId, severed = true) {
        if (severed) this.severedCorridors.add(edgeId);
        else this.severedCorridors.delete(edgeId);
    }

    getTerrainMultiplier(terrainType) {
        const t = TERRAIN_ROUTE_TYPES[String(terrainType || 'ROAD').toUpperCase()];
        return t ? t.speedMult : 1.0;
    }

    /**
     * Computes effective travel hours, latency, distortion, and mutation bias for an edge,
     * applying asymmetric VoidTaint behavior by packet alignment:
     * - ORDERLY (TradeIntelligence / Chancery / Verified FactPacket): VoidTaint acts as friction & distortion.
     * - HERESY (Omen / Void-Aligned Rumor / Sovereign): VoidTaint acts as speed amplifier & mutator.
     */
    evaluateEdgeCost(edge, options = {}) {
        const alignment = String(options.alignment || PACKET_ALIGNMENT.ORDERLY).toUpperCase();
        const naTaint = this.getNodeTaint(edge.from);
        const nbTaint = this.getNodeTaint(edge.to);
        const edgeTaint = Number(((naTaint + nbTaint) * 0.5).toFixed(3));
        const isSevered = this.severedCorridors.has(edge.id);

        let latencyMult = 1.0;
        let distortion = edge.baseDistortion;
        let mutationBias = 0.0;

        if (alignment === PACKET_ALIGNMENT.HERESY) {
            latencyMult = Math.max(0.45, Number((1.0 - edgeTaint * 0.45).toFixed(3)));
            distortion = Number(Math.min(0.95, edge.baseDistortion + edgeTaint * 0.25).toFixed(3));
            mutationBias = Number(Math.min(1.0, edgeTaint * 0.65).toFixed(3));
        } else {
            latencyMult = Number((1.0 + edgeTaint * 1.4).toFixed(3));
            distortion = Number(Math.min(0.95, edge.baseDistortion + edgeTaint * 0.45).toFixed(3));
            mutationBias = Number((edgeTaint * 0.20).toFixed(3));
        }

        if (isSevered) {
            latencyMult = Number((latencyMult * 1.85).toFixed(3));
            distortion = Number(Math.min(0.98, distortion + 0.25).toFixed(3));
        }

        const effectiveTravelHours = Number((edge.travelHours * latencyMult).toFixed(2));
        return {
            edgeId: edge.id,
            terrainType: edge.terrainType,
            baseTravelHours: edge.travelHours,
            effectiveTravelHours,
            edgeTaint,
            latencyMult,
            distortion,
            mutationBias,
            isSevered
        };
    }

    /**
     * Dijkstra shortest path between two settlement nodes (supports numeric IDs, slugs, or names).
     */
    getShortestPath(startIdOrSlug, endIdOrSlug, options = {}) {
        const startId = this.resolveNodeId(startIdOrSlug);
        const endId = this.resolveNodeId(endIdOrSlug);
        if (startId === null || endId === null) {
            return { found: false, reason: 'INVALID_NODE_ID', path: [], edges: [], totalTravelHours: Infinity, totalMiles: 0 };
        }

        const includeHidden = Boolean(options.includeHidden ?? this.epitaphRevealed);
        const startNode = this.nodes.get(startId);
        const endNode = this.nodes.get(endId);
        if (!includeHidden && (startNode.hiddenGapKeeper || endNode.hiddenGapKeeper)) {
            return { found: false, reason: 'HIDDEN_SANCTUARY_CONCEALED', path: [], edges: [], totalTravelHours: Infinity, totalMiles: 0 };
        }

        if (startId === endId) {
            return {
                found: true,
                startId,
                endId,
                path: [startId],
                edges: [],
                hops: 0,
                totalTravelHours: 0,
                totalMiles: 0,
                cumulativeDistortion: 0
            };
        }

        const dist = new Map();
        const prev = new Map();
        const prevEdge = new Map();
        const visited = new Set();

        for (const id of this.nodes.keys()) dist.set(id, Infinity);
        dist.set(startId, 0);

        while (true) {
            let u = null;
            let bestDist = Infinity;
            for (const [id, d] of dist.entries()) {
                if (!visited.has(id) && d < bestDist) {
                    bestDist = d;
                    u = id;
                }
            }
            if (u === null || u === endId || bestDist === Infinity) break;
            visited.add(u);

            const neighbors = this.adjacency.get(u) || [];
            for (const edge of neighbors) {
                if (edge.hiddenOnly && !includeHidden) continue;
                const v = edge.from === u ? edge.to : edge.from;
                const vNode = this.nodes.get(v);
                if (!includeHidden && vNode?.hiddenGapKeeper) continue;
                if (visited.has(v)) continue;

                const cost = this.evaluateEdgeCost(edge, options);
                const alt = bestDist + cost.effectiveTravelHours;
                if (alt < (dist.get(v) ?? Infinity)) {
                    dist.set(v, alt);
                    prev.set(v, u);
                    prevEdge.set(v, { edge, cost });
                }
            }
        }

        if (!prev.has(endId)) {
            return { found: false, reason: 'UNREACHABLE', path: [], edges: [], totalTravelHours: Infinity, totalMiles: 0 };
        }

        const path = [];
        const edges = [];
        let cur = endId;
        let totalMiles = 0;
        let survivalProduct = 1.0;

        while (cur !== undefined) {
            path.unshift(cur);
            const step = prevEdge.get(cur);
            if (step) {
                edges.unshift({
                    edgeId: step.edge.id,
                    from: prev.get(cur),
                    to: cur,
                    terrainType: step.edge.terrainType,
                    distanceMiles: step.edge.distanceMiles,
                    ...step.cost
                });
                totalMiles += step.edge.distanceMiles;
                survivalProduct *= (1 - step.cost.distortion);
            }
            cur = prev.get(cur);
        }

        return {
            found: true,
            startId,
            endId,
            path,
            edges,
            hops: edges.length,
            totalTravelHours: Number(dist.get(endId).toFixed(2)),
            totalMiles: Number(totalMiles.toFixed(1)),
            cumulativeDistortion: Number((1 - survivalProduct).toFixed(3))
        };
    }

    /**
     * Returns connected neighbors for throttled passive rumor diffusion across the graph.
     */
    getDiffusionNeighbors(idOrSlug, options = {}) {
        const nodeId = this.resolveNodeId(idOrSlug);
        if (nodeId === null) return [];
        const includeHidden = Boolean(options.includeHidden ?? this.epitaphRevealed);
        const node = this.nodes.get(nodeId);
        if (!includeHidden && node?.hiddenGapKeeper) return [];

        const list = [];
        for (const edge of this.adjacency.get(nodeId) || []) {
            if (edge.hiddenOnly && !includeHidden) continue;
            const neighborId = edge.from === nodeId ? edge.to : edge.from;
            const neighborNode = this.nodes.get(neighborId);
            if (!neighborNode || (!includeHidden && neighborNode.hiddenGapKeeper)) continue;

            const cost = this.evaluateEdgeCost(edge, {
                alignment: options.alignment || PACKET_ALIGNMENT.HERESY
            });
            list.push({
                neighborId,
                name: neighborNode.name,
                house: neighborNode.house,
                slug: neighborNode.slug,
                edgeId: edge.id,
                terrainType: edge.terrainType,
                distanceMiles: edge.distanceMiles,
                passiveBandwidth: edge.passiveBandwidth,
                ...cost
            });
        }
        return list;
    }
}

const singleton = rootScope.GraphEngine || new GraphEngine();
rootScope.GraphEngine = singleton;
export default singleton;


