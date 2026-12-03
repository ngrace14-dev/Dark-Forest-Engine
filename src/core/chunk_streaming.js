// ============================================================================
// Dark Forest Engine - 5.57-Trillion-Tile BigInt Sparse Chunk Streaming
// File: src/core/chunk_streaming.js
// ============================================================================

import {
    WORLD_CONSTANTS,
    classifyRadialBiomeBig
} from './world_constants.js';

export const FOREST_GRID_SPAN = 2360000n;
export const FOREST_HALF_SPAN = 1180000n;
export const FOREST_TOTAL_TILES = FOREST_GRID_SPAN * FOREST_GRID_SPAN; // 5,569,600,000,000 (~5.57T)
export const CHUNK_SIZE = 100n;
export const CHUNK_WIDTH = 100;
export const CHUNK_CELLS = CHUNK_WIDTH * CHUNK_WIDTH;

export const CHUNK_TILE_BYTE = Object.freeze({
    OPEN_GROUND: 0,
    IRONBARK_CANOPY: 1,
    MIST_BRUSH: 2,
    BASALT_RUIN: 3,
    DESTRUCTIBLE_PROP: 4,
    HIGH_RIDGE: 5,
    ROAD_PATH: 6,
    OCP_COVERT_CACHE: 7,
    MOUNTAIN_FOOTHILL_SCREE: 8,
    MOUNTAIN_PEAK_IMPASSABLE: 9,
    VOID_ABYSS_BOUNDARY: 10
});

export function toBigIntCoord(v, fallback = 0n) {
    if (typeof v === 'bigint') return v;
    if (typeof v === 'number' && Number.isFinite(v)) return BigInt(Math.trunc(v));
    if (typeof v === 'string' && /^-?\d+$/.test(v.trim())) return BigInt(v.trim());
    return fallback;
}

export function worldToChunkCoord(coordBig) {
    const c = toBigIntCoord(coordBig);
    return c >= 0n ? c / CHUNK_SIZE : (c - (CHUNK_SIZE - 1n)) / CHUNK_SIZE;
}

export function worldToChunkOffset(coordBig, chunkCoordBig = null) {
    const c = toBigIntCoord(coordBig);
    const ch = chunkCoordBig !== null ? chunkCoordBig : worldToChunkCoord(c);
    return Number(c - ch * CHUNK_SIZE);
}

export function hashChunkSeed32(worldSeed = 1337, shiftEpoch = 0, chunkX = 0n, chunkY = 0n) {
    const mix = (x) => {
        let k = (Number(x) >>> 0);
        k = Math.imul(k ^ (k >>> 16), 0x85ebca6b) >>> 0;
        k = Math.imul(k ^ (k >>> 13), 0xc2b2ae35) >>> 0;
        return (k ^ (k >>> 16)) >>> 0;
    };
    const cxLo = Number(BigInt.asIntN(32, chunkX));
    const cxHi = Number(BigInt.asIntN(32, chunkX >> 32n));
    const cyLo = Number(BigInt.asIntN(32, chunkY));
    const cyHi = Number(BigInt.asIntN(32, chunkY >> 32n));
    let h = (Number(worldSeed) || 1337) >>> 0;
    h ^= mix((shiftEpoch + 1) * 83492791);
    h = (Math.imul(h, 0x9e3779b9) + mix(cxLo * 73856093 ^ cxHi)) >>> 0;
    h = (Math.imul(h, 0x85ebca6b) + mix(cyLo * 19349663 ^ cyHi)) >>> 0;
    return (h >>> 0) || 1;
}

export class ChunkStreamManager {
    constructor(options = {}) {
        this.worldSeed = Number(options.worldSeed || 1337);
        this.shiftEpoch = Number(options.shiftEpoch || 0);
        this.chunks = new Map();
        this.lastEvictedCount = 0;
        this.anchoredSettlements = Array.isArray(options.anchoredSettlements) ? options.anchoredSettlements : [];
    }

    setContext({ worldSeed, shiftEpoch, anchoredSettlements } = {}) {
        let invalidate = false;
        if (worldSeed !== undefined && Number(worldSeed) !== this.worldSeed) {
            this.worldSeed = Number(worldSeed) || 1337;
            invalidate = true;
        }
        if (shiftEpoch !== undefined && Number(shiftEpoch) !== this.shiftEpoch) {
            this.shiftEpoch = Number(shiftEpoch) || 0;
            invalidate = true;
        }
        if (Array.isArray(anchoredSettlements)) this.anchoredSettlements = anchoredSettlements;
        if (invalidate) this.chunks.clear();
    }

    _chunkKey(cx, cy) { return `${cx.toString()}:${cy.toString()}`; }

    generateChunk(chunkX, chunkY) {
        const cx = toBigIntCoord(chunkX);
        const cy = toBigIntCoord(chunkY);
        const key = this._chunkKey(cx, cy);
        const existing = this.chunks.get(key);
        if (existing && existing.shiftEpoch === this.shiftEpoch && existing.worldSeed === this.worldSeed) return existing;

        const tiles = new Uint8Array(CHUNK_CELLS);
        const cSeed = hashChunkSeed32(this.worldSeed, this.shiftEpoch, cx, cy);
        const freqX = 0.24 + ((cSeed % 17) * 0.014);
        const freqY = 0.24 + (((cSeed >>> 5) % 17) * 0.014);
        const phX = ((cSeed >>> 10) % 360) * 0.0174533;
        const phY = ((cSeed >>> 18) % 360) * 0.0174533;
        const skew = (((cSeed >>> 3) % 7) - 3) * 0.07;

        let rng = cSeed;
        const baseWX = cx * CHUNK_SIZE;
        const baseWY = cy * CHUNK_SIZE;
        const maxChunkAbs = (baseWX < 0n ? -baseWX : baseWX) + (baseWY < 0n ? -baseWY : baseWY) + 200n;
        const nearOrBeyondRing = maxChunkAbs >= WORLD_CONSTANTS.FOREST_INNER_RADIUS_TILES - 200n;
        for (let ly = 0; ly < CHUNK_WIDTH; ly++) {
            const rowOff = ly * CHUNK_WIDTH;
            const wyBig = nearOrBeyondRing ? baseWY + BigInt(ly) : 0n;
            for (let lx = 0; lx < CHUNK_WIDTH; lx++) {
                rng = (Math.imul(rng ^ (rng >>> 15), 0x2c1b3c6d) + Math.imul((lx + 1) * 73856093 ^ (ly + 1) * 19349663, 0x297a2d39)) >>> 0;
                if (nearOrBeyondRing) {
                    const zone = classifyRadialBiomeBig(baseWX + BigInt(lx), wyBig);
                    if (zone === 'VOID_ABYSS_BOUNDARY') {
                        tiles[rowOff + lx] = CHUNK_TILE_BYTE.VOID_ABYSS_BOUNDARY;
                        continue;
                    }
                    if (zone === 'MOUNTAIN_PEAK_IMPASSABLE') {
                        tiles[rowOff + lx] = CHUNK_TILE_BYTE.MOUNTAIN_PEAK_IMPASSABLE;
                        continue;
                    }
                    if (zone === 'MOUNTAIN_FOOTHILLS_SCREE') {
                        tiles[rowOff + lx] = CHUNK_TILE_BYTE.MOUNTAIN_FOOTHILL_SCREE;
                        continue;
                    }
                }
                const microN = (rng % 10000) / 10000;
                const macroN = (Math.sin(lx * freqX + ly * skew + phX) + Math.cos(ly * freqY - lx * skew + phY)) * 0.5;
                let code = CHUNK_TILE_BYTE.OPEN_GROUND;
                if (macroN > 0.58 && microN > 0.72) code = CHUNK_TILE_BYTE.BASALT_RUIN;
                else if (microN > 0.9992) code = CHUNK_TILE_BYTE.OCP_COVERT_CACHE;
                else if (microN > 0.885) code = CHUNK_TILE_BYTE.DESTRUCTIBLE_PROP;
                else if (macroN < -0.35) code = CHUNK_TILE_BYTE.MIST_BRUSH;
                else if (macroN > 0.08) code = CHUNK_TILE_BYTE.IRONBARK_CANOPY;
                else if (microN < 0.08) code = CHUNK_TILE_BYTE.HIGH_RIDGE;
                tiles[rowOff + lx] = code;
            }
        }

        const chunk = { cx, cy, key, tiles, worldSeed: this.worldSeed, shiftEpoch: this.shiftEpoch };
        this.chunks.set(key, chunk);
        return chunk;
    }

    ensureWindow3x3(centerXBig, centerYBig) {
        const centerCx = worldToChunkCoord(centerXBig);
        const centerCy = worldToChunkCoord(centerYBig);
        for (let dy = -1n; dy <= 1n; dy++) {
            for (let dx = -1n; dx <= 1n; dx++) {
                this.generateChunk(centerCx + dx, centerCy + dy);
            }
        }
        let evicted = 0;
        for (const [k, ch] of this.chunks.entries()) {
            const dcx = ch.cx >= centerCx ? ch.cx - centerCx : centerCx - ch.cx;
            const dcy = ch.cy >= centerCy ? ch.cy - centerCy : centerCy - ch.cy;
            if (dcx > 2n || dcy > 2n) {
                this.chunks.delete(k);
                evicted++;
            }
        }
        this.lastEvictedCount = evicted;
        return { centerCx, centerCy, activeChunks: this.chunks.size, evicted };
    }

    resolveAnchoredBedrockOverride(wxNum, wyNum, settlements = this.anchoredSettlements) {
        if (!Array.isArray(settlements) || settlements.length === 0) return null;
        for (let i = 0; i < settlements.length; i++) {
            const s = settlements[i];
            if (!s) continue;
            const sx = Number(s.worldTileX ?? s.x ?? 0);
            const sy = Number(s.worldTileY ?? s.y ?? 0);
            const rOuter = Number(s.rOuter ?? 40);
            const dx = wxNum - sx;
            const dy = wyNum - sy;
            const dist = Math.hypot(dx, dy);

            const onCardHighway = (Math.abs(dy) <= 4 && Math.abs(dx) <= rOuter + 24) || (Math.abs(dx) <= 4 && Math.abs(dy) <= rOuter + 24);
            if (dist <= rOuter || onCardHighway) {
                const isChainMedian = (Math.abs(dy) <= 1 && Math.abs(dx) <= rOuter + 24);
                const isDestroyed = Boolean(s.isDestroyed || (s.barrierFailed && Number(s.casualtyRatio || 0) >= 0.65));
                const isMonolith = Math.abs(dx) <= 1 && Math.abs(dy) <= 1;
                const isWall = !onCardHighway && Math.abs(dist - (rOuter - 2)) <= 1.25;
                return {
                    isAnchoredBedrock: true,
                    settlementId: s.id,
                    settlementName: s.name,
                    isDestroyed,
                    isMonolith,
                    isWall,
                    isRoadTile: onCardHighway && !isMonolith,
                    isIronAnchorChain: isChainMedian,
                    zeroOcpEnforced: true,
                    isEdgeFogShimmer: false
                };
            }
            if (dist <= rOuter + 4) {
                return {
                    isAnchoredBedrock: false,
                    nearSettlementId: s.id,
                    nearSettlementName: s.name,
                    zeroOcpEnforced: true,
                    isEdgeFogShimmer: true
                };
            }
        }
        return null;
    }

    sliceViewport40x40(camXBig, camYBig, viewW = 40, viewH = 40) {
        const bx = toBigIntCoord(camXBig);
        const by = toBigIntCoord(camYBig);
        const centerXBig = bx + BigInt(Math.floor(viewW / 2));
        const centerYBig = by + BigInt(Math.floor(viewH / 2));
        const winMeta = this.ensureWindow3x3(centerXBig, centerYBig);

        const cX0 = worldToChunkCoord(bx);
        const cX1 = worldToChunkCoord(bx + BigInt(viewW - 1));
        const cY0 = worldToChunkCoord(by);
        const cY1 = worldToChunkCoord(by + BigInt(viewH - 1));

        const ch00 = this.generateChunk(cX0, cY0).tiles;
        const ch10 = (cX1 !== cX0) ? this.generateChunk(cX1, cY0).tiles : ch00;
        const ch01 = (cY1 !== cY0) ? this.generateChunk(cX0, cY1).tiles : ch00;
        const ch11 = (cX1 !== cX0 && cY1 !== cY0) ? this.generateChunk(cX1, cY1).tiles : (cX1 !== cX0 ? ch10 : ch01);

        const offX0 = worldToChunkOffset(bx, cX0);
        const offY0 = worldToChunkOffset(by, cY0);
        const camXNum = Number(BigInt.asIntN(53, bx));
        const camYNum = Number(BigInt.asIntN(53, by));

        const rows = new Array(viewH);
        for (let gy = 0; gy < viewH; gy++) {
            const rawY = offY0 + gy;
            const yWrap = rawY >= CHUNK_WIDTH;
            const ly = yWrap ? rawY - CHUNK_WIDTH : rawY;
            const rowOff = ly * CHUNK_WIDTH;
            const rowLeft = yWrap ? ch01 : ch00;
            const rowRight = yWrap ? ch11 : ch10;
            const row = new Uint8Array(viewW);
            for (let gx = 0; gx < viewW; gx++) {
                const rawX = offX0 + gx;
                row[gx] = rawX >= CHUNK_WIDTH
                    ? rowRight[rowOff + (rawX - CHUNK_WIDTH)]
                    : rowLeft[rowOff + rawX];
            }
            rows[gy] = row;
        }

        return {
            camXBig: bx,
            camYBig: by,
            camXNum,
            camYNum,
            viewW,
            viewH,
            centerCx: winMeta.centerCx,
            centerCy: winMeta.centerCy,
            activeChunks: winMeta.activeChunks,
            evictedChunks: winMeta.evicted,
            rows
        };
    }
}

export default ChunkStreamManager;
