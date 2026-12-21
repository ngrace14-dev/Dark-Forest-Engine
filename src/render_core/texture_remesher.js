// ============================================================================
// Dark Forest Engine - Crack-Free Texture-Driven Mesh & Skinned Rig Remesher
// File: src/render_core/texture_remesher.js
// Pure JS + Three.js port of SkinnedRemesh (red-green subdivision, bone-safe
// skin-weight blending, barycentric alpha pruning, welded height displacement).
// ============================================================================

import * as THREE from 'three';

export const RemeshWrapMode = Object.freeze({
    ClampToEdge: 0,
    Repeat: 1,
    MirroredRepeat: 2,
    ClampToBorder: 3
});

function _safeNormalize3(x, y, z, fx = 0, fy = 1, fz = 0) {
    const len2 = x * x + y * y + z * z;
    if (len2 > 1e-12 && Number.isFinite(len2)) {
        const inv = 1 / Math.sqrt(len2);
        return [x * inv, y * inv, z * inv];
    }
    return [fx, fy, fz];
}

function _preWrap(c, mode) {
    if (mode === RemeshWrapMode.Repeat) return c - Math.floor(c);
    if (mode === RemeshWrapMode.MirroredRepeat) return c - 2.0 * Math.floor(c * 0.5);
    if (mode === RemeshWrapMode.ClampToBorder) return c;
    return Math.max(0.0, Math.min(1.0, c));
}

function _wrapIdx(i, n, mode) {
    if (mode === RemeshWrapMode.Repeat) {
        const r = i % n;
        return r < 0 ? r + n : r;
    }
    if (mode === RemeshWrapMode.MirroredRepeat) {
        const period = 2 * n;
        let r = i % period;
        if (r < 0) r += period;
        return r >= n ? (period - 1 - r) : r;
    }
    if (mode === RemeshWrapMode.ClampToBorder) {
        return (i < 0 || i >= n) ? -1 : i;
    }
    return Math.max(0, Math.min(n - 1, i));
}

/**
 * CPU-readable RGBA texture buffer with bilinear sampling and wrap modes.
 */
export class CpuTextureBuffer {
    constructor(width = 0, height = 0, rgba = null) {
        this.width = width | 0;
        this.height = height | 0;
        this.rgba = rgba || new Uint8ClampedArray(0);
    }

    static fromData(rgba, width, height) {
        if (!rgba || width <= 0 || height <= 0) return new CpuTextureBuffer(0, 0, new Uint8ClampedArray(0));
        const arr = rgba instanceof Uint8ClampedArray ? rgba : new Uint8ClampedArray(rgba);
        return new CpuTextureBuffer(width, height, arr);
    }

    static fromImage(img, opts = {}) {
        if (!img) return null;
        if (img.__dfCpuTex && !opts.forceRebuild) return img.__dfCpuTex;
        if (img.data && img.width && img.height) {
            return CpuTextureBuffer.fromData(img.data, img.width, img.height);
        }
        if (typeof document === 'undefined') return null;
        const w = Math.min(opts.maxSize || 512, img.naturalWidth || img.width || 0);
        const h = Math.min(opts.maxSize || 512, img.naturalHeight || img.height || 0);
        if (w <= 0 || h <= 0) return null;
        try {
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            const ctx = c.getContext?.('2d');
            if (!ctx || typeof ctx.drawImage !== 'function' || typeof ctx.getImageData !== 'function') return null;
            ctx.drawImage(img, 0, 0, w, h);
            const imgData = ctx.getImageData(0, 0, w, h);
            const out = new CpuTextureBuffer(w, h, imgData.data);
            try { img.__dfCpuTex = out; } catch (_) {}
            return out;
        } catch (_e) {
            return null;
        }
    }

    static fromThreeTexture(tex, opts = {}) {
        if (!tex) return null;
        if (tex.__dfCpuTex && !opts.forceRebuild) return tex.__dfCpuTex;
        const img = tex.image;
        if (!img) return null;
        let out = null;
        if (img.data && img.width && img.height) {
            out = CpuTextureBuffer.fromData(img.data, img.width, img.height);
        } else if (typeof img.getContext === 'function') {
            try {
                const ctx = img.getContext('2d');
                if (ctx && typeof ctx.getImageData === 'function') {
                    const data = ctx.getImageData(0, 0, img.width, img.height).data;
                    out = CpuTextureBuffer.fromData(data, img.width, img.height);
                }
            } catch (_e) {}
        }
        if (!out) out = CpuTextureBuffer.fromImage(img, opts);
        if (out) {
            try { tex.__dfCpuTex = out; } catch (_) {}
        }
        return out;
    }

    sampleBilinear(uIn, vIn, wrapS = RemeshWrapMode.Repeat, wrapT = RemeshWrapMode.Repeat, border = [0, 0, 0, 1]) {
        const w = this.width, h = this.height, rgba = this.rgba;
        if (w <= 0 || h <= 0 || !rgba.length || !Number.isFinite(uIn) || !Number.isFinite(vIn)) {
            return border;
        }
        if ((wrapS === RemeshWrapMode.ClampToBorder && (uIn < -1.0 || uIn > 2.0)) ||
            (wrapT === RemeshWrapMode.ClampToBorder && (vIn < -1.0 || vIn > 2.0))) {
            return border;
        }
        const u = _preWrap(uIn, wrapS);
        const v = _preWrap(vIn, wrapT);
        const px = u * w - 0.5;
        const py = v * h - 0.5;
        const x0 = Math.floor(px);
        const y0 = Math.floor(py);
        const fx = px - x0;
        const fy = py - y0;

        const fetch = (ix, iy) => {
            const tx = _wrapIdx(ix, w, wrapS);
            const ty = _wrapIdx(iy, h, wrapT);
            if (tx < 0 || ty < 0) return border;
            const off = (ty * w + tx) * 4;
            const inv = 1 / 255;
            return [rgba[off] * inv, rgba[off + 1] * inv, rgba[off + 2] * inv, rgba[off + 3] * inv];
        };

        const c00 = fetch(x0, y0);
        const c10 = fetch(x0 + 1, y0);
        const c01 = fetch(x0, y0 + 1);
        const c11 = fetch(x0 + 1, y0 + 1);

        const out = [0, 0, 0, 0];
        for (let k = 0; k < 4; k++) {
            const top = c00[k] + (c10[k] - c00[k]) * fx;
            const bot = c01[k] + (c11[k] - c01[k]) * fx;
            out[k] = top + (bot - top) * fy;
        }
        return out;
    }
}

/**
 * Bone-ID-safe 8->4 skin influence blending matching SkinnedRemesh::blendSkinInfluences.
 */
export function blendSkinInfluences(jA, wA, jB, wB) {
    const pool = [];
    const add = (joint, weight) => {
        if (!(weight > 0)) return;
        for (let i = 0; i < pool.length; i++) {
            if (pool[i].joint === joint) {
                pool[i].weight += weight;
                return;
            }
        }
        pool.push({ joint, weight });
    };
    for (let k = 0; k < 4; k++) {
        add(jA[k] | 0, 0.5 * (wA[k] || 0));
        add(jB[k] | 0, 0.5 * (wB[k] || 0));
    }
    pool.sort((a, b) => b.weight - a.weight);
    const outJ = [0, 0, 0, 0];
    const outW = [0, 0, 0, 0];
    let sum = 0;
    const keep = Math.min(4, pool.length);
    for (let i = 0; i < keep; i++) {
        outJ[i] = pool[i].joint;
        outW[i] = pool[i].weight;
        sum += pool[i].weight;
    }
    if (sum > 1e-6) {
        const inv = 1 / sum;
        outW[0] *= inv; outW[1] *= inv; outW[2] *= inv; outW[3] *= inv;
    } else {
        outJ[0] = jA[0] | 0;
        outW[0] = 1.0;
    }
    return { joints: outJ, weights: outW };
}

function _makePosKey(x, y, z, eps) {
    const inv = 1.0 / Math.max(eps, 1e-7);
    return `${Math.round(x * inv)},${Math.round(y * inv)},${Math.round(z * inv)}`;
}

function _makePosEdgeKey(ax, ay, az, bx, by, bz, eps) {
    const inv = 1.0 / Math.max(eps, 1e-7);
    const axk = Math.round(ax * inv), ayk = Math.round(ay * inv), azk = Math.round(az * inv);
    const bxk = Math.round(bx * inv), byk = Math.round(by * inv), bzk = Math.round(bz * inv);
    const flip = (bxk < axk) || (bxk === axk && (byk < ayk || (byk === ayk && bzk < azk)));
    if (flip) return `${bxk},${byk},${bzk}|${axk},${ayk},${azk}`;
    return `${axk},${ayk},${azk}|${bxk},${byk},${bzk}`;
}

const BARY_SAMPLES = [
    [1, 0, 0], [0, 1, 0], [0, 0, 1],
    [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5],
    [1 / 3, 1 / 3, 1 / 3],
    [2 / 3, 1 / 6, 1 / 6],
    [1 / 6, 2 / 3, 1 / 6],
    [1 / 6, 1 / 6, 2 / 3]
];

export const REMESH_DEFAULTS = Object.freeze({
    maxPasses: 2,
    minEdgeLength: 0.018,
    detailThreshold: 0.065,
    maxVertices: 24000,
    useAlphaTransitions: true,
    pruneTransparent: false,
    alphaCutoff: 0.5,
    displacementScale: 0.022,
    heightMidLevel: 0.5,
    recomputeNormals: true,
    wrapS: RemeshWrapMode.Repeat,
    wrapT: RemeshWrapMode.Repeat,
    uvScale: [1.0, 1.0],
    uvOffset: [0.0, 0.0],
    triplanarScale: 0.85,
    weldEpsilon: 1e-4
});

function _extractVertexSoup(srcGeom, params) {
    const posAttr = srcGeom.getAttribute('position');
    if (!posAttr || posAttr.count === 0) return null;
    const normAttr = srcGeom.getAttribute('normal');
    const uvAttr = srcGeom.getAttribute('uv');
    const colAttr = srcGeom.getAttribute('color');
    const skinIdxAttr = srcGeom.getAttribute('skinIndex');
    const skinWtAttr = srcGeom.getAttribute('skinWeight');
    const idxAttr = srcGeom.getIndex();

    const triScale = params.triplanarScale ?? 0.42;
    const hasSkin = Boolean(skinIdxAttr && skinWtAttr);
    const hasColor = Boolean(colAttr);
    const rawIndices = idxAttr ? Array.from(idxAttr.array) : Array.from({ length: posAttr.count }, (_, i) => i);

    const verts = [];
    const remap = new Map();
    const indices = [];

    for (let k = 0; k < rawIndices.length; k++) {
        const vi = rawIndices[k];
        const px = posAttr.getX(vi), py = posAttr.getY(vi), pz = posAttr.getZ(vi);
        const nx = normAttr ? normAttr.getX(vi) : 0;
        const ny = normAttr ? normAttr.getY(vi) : 1;
        const nz = normAttr ? normAttr.getZ(vi) : 0;
        const [snx, sny, snz] = _safeNormalize3(nx, ny, nz);

        let u, v;
        if (uvAttr) {
            u = uvAttr.getX(vi);
            v = uvAttr.getY(vi);
        } else {
            const ax = Math.abs(snx), ay = Math.abs(sny), az = Math.abs(snz);
            if (ay > ax && ay > az) { u = px * triScale; v = pz * triScale; }
            else if (ax > az) { u = pz * triScale; v = py * triScale; }
            else { u = px * triScale; v = py * triScale; }
        }

        const cr = hasColor ? colAttr.getX(vi) : 1;
        const cg = hasColor ? colAttr.getY(vi) : 1;
        const cb = hasColor ? colAttr.getZ(vi) : 1;
        const joints = hasSkin ? [skinIdxAttr.getX(vi), skinIdxAttr.getY(vi), skinIdxAttr.getZ(vi), skinIdxAttr.getW(vi)] : [0, 0, 0, 0];
        const weights = hasSkin ? [skinWtAttr.getX(vi), skinWtAttr.getY(vi), skinWtAttr.getZ(vi), skinWtAttr.getW(vi)] : [1, 0, 0, 0];

        const wKey = `${_makePosKey(px, py, pz, params.weldEpsilon)}|${Math.round(u * 1000)},${Math.round(v * 1000)}|${hasColor ? Math.round(cr * 64) : 64},${hasColor ? Math.round(cg * 64) : 64}`;
        let mapped = remap.get(wKey);
        if (mapped === undefined) {
            mapped = verts.length;
            remap.set(wKey, mapped);
            verts.push({ px, py, pz, nx: snx, ny: sny, nz: snz, u, v, cr, cg, cb, joints, weights });
        }
        indices.push(mapped);
    }
    return { verts, indices, hasSkin, hasColor };
}

/**
 * Crack-free texture-driven adaptive subdivision, alpha-cutout pruning,
 * and seam-safe bind-pose displacement with welded normal recomputation.
 */
export function remeshGeometryToTexture(srcGeom, albedoTex = null, heightTex = null, userParams = {}) {
    if (!srcGeom || !srcGeom.getAttribute?.('position')) return null;
    const params = { ...REMESH_DEFAULTS, ...userParams };
    const soup = _extractVertexSoup(srcGeom, params);
    if (!soup || !soup.indices.length) return { geometry: srcGeom.clone(), stats: { beforeVerts: 0, afterVerts: 0, beforeTris: 0, afterTris: 0, passesRun: 0 } };

    const beforeVerts = soup.verts.length;
    const beforeTris = Math.floor(soup.indices.length / 3);
    let verts = soup.verts;
    let idx = soup.indices;
    let passesRun = 0;

    const detailTex = heightTex || albedoTex;
    const uvSx = params.uvScale[0] ?? 1.0, uvSy = params.uvScale[1] ?? 1.0;
    const uvOx = params.uvOffset[0] ?? 0.0, uvOy = params.uvOffset[1] ?? 0.0;

    if (detailTex && detailTex.width > 0 && detailTex.height > 0) {
        const sampleScalar = (u, v) => {
            const c = detailTex.sampleBilinear(u * uvSx + uvOx, v * uvSy + uvOy, params.wrapS, params.wrapT);
            if (heightTex) return c[0];
            return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        };

        const minEdge2 = params.minEdgeLength * params.minEdgeLength;

        for (let pass = 0; pass < params.maxPasses; pass++) {
            if (verts.length >= params.maxVertices) break;

            const edgesToSplit = new Set();
            let estNewVerts = 0;

            const evalEdge = (ia, ib) => {
                if (verts.length + estNewVerts >= params.maxVertices) return;
                const va = verts[ia], vb = verts[ib];
                const dx = vb.px - va.px, dy = vb.py - va.py, dz = vb.pz - va.pz;
                if (dx * dx + dy * dy + dz * dz < minEdge2) return;

                const peKey = _makePosEdgeKey(va.px, va.py, va.pz, vb.px, vb.py, vb.pz, params.weldEpsilon);
                if (edgesToSplit.has(peKey)) return;

                let minVal = 1e9, maxVal = -1e9;
                let hasOpaque = false, hasTrans = false;

                for (let s = 0; s <= 4; s++) {
                    const t = s * 0.25;
                    const u = va.u + (vb.u - va.u) * t;
                    const v = va.v + (vb.v - va.v) * t;
                    const val = sampleScalar(u, v);
                    if (val < minVal) minVal = val;
                    if (val > maxVal) maxVal = val;

                    if (albedoTex && params.useAlphaTransitions) {
                        const alpha = albedoTex.sampleBilinear(u * uvSx + uvOx, v * uvSy + uvOy, params.wrapS, params.wrapT)[3];
                        if (alpha >= params.alphaCutoff) hasOpaque = true;
                        else hasTrans = true;
                    }
                }

                if ((maxVal - minVal) > params.detailThreshold || (hasOpaque && hasTrans)) {
                    edgesToSplit.add(peKey);
                    estNewVerts += 2;
                }
            };

            for (let i = 0; i + 2 < idx.length; i += 3) {
                evalEdge(idx[i], idx[i + 1]);
                evalEdge(idx[i + 1], idx[i + 2]);
                evalEdge(idx[i + 2], idx[i]);
            }

            if (edgesToSplit.size === 0) break;
            passesRun++;

            const midCache = new Map();
            const getMid = (ia, ib) => {
                const lo = ia < ib ? ia : ib;
                const hi = ia < ib ? ib : ia;
                const key = `${lo}_${hi}`;
                const hit = midCache.get(key);
                if (hit !== undefined) return hit;

                const va = verts[ia], vb = verts[ib];
                const [nx, ny, nz] = _safeNormalize3(va.nx + vb.nx, va.ny + vb.ny, va.nz + vb.nz);
                const blended = soup.hasSkin
                    ? blendSkinInfluences(va.joints, va.weights, vb.joints, vb.weights)
                    : { joints: [0, 0, 0, 0], weights: [1, 0, 0, 0] };

                const newIdx = verts.length;
                verts.push({
                    px: 0.5 * (va.px + vb.px), py: 0.5 * (va.py + vb.py), pz: 0.5 * (va.pz + vb.pz),
                    nx, ny, nz,
                    u: 0.5 * (va.u + vb.u), v: 0.5 * (va.v + vb.v),
                    cr: 0.5 * (va.cr + vb.cr), cg: 0.5 * (va.cg + vb.cg), cb: 0.5 * (va.cb + vb.cb),
                    joints: blended.joints, weights: blended.weights
                });
                midCache.set(key, newIdx);
                return newIdx;
            };

            const nextIdx = [];
            for (let i = 0; i + 2 < idx.length; i += 3) {
                const i0 = idx[i], i1 = idx[i + 1], i2 = idx[i + 2];
                const v0 = verts[i0], v1 = verts[i1], v2 = verts[i2];
                const s01 = edgesToSplit.has(_makePosEdgeKey(v0.px, v0.py, v0.pz, v1.px, v1.py, v1.pz, params.weldEpsilon));
                const s12 = edgesToSplit.has(_makePosEdgeKey(v1.px, v1.py, v1.pz, v2.px, v2.py, v2.pz, params.weldEpsilon));
                const s20 = edgesToSplit.has(_makePosEdgeKey(v2.px, v2.py, v2.pz, v0.px, v0.py, v0.pz, params.weldEpsilon));
                const splitCount = (s01 ? 1 : 0) + (s12 ? 1 : 0) + (s20 ? 1 : 0);

                if (splitCount === 0) {
                    nextIdx.push(i0, i1, i2);
                } else if (splitCount === 1) {
                    let a = i0, b = i1, c = i2;
                    if (s12) { a = i1; b = i2; c = i0; }
                    else if (s20) { a = i2; b = i0; c = i1; }
                    const mAB = getMid(a, b);
                    nextIdx.push(a, mAB, c, mAB, b, c);
                } else if (splitCount === 2) {
                    let a = i0, b = i1, c = i2;
                    if (!s20) { a = i1; b = i2; c = i0; }
                    else if (!s01) { a = i2; b = i0; c = i1; }
                    const mAB = getMid(a, b);
                    const mCA = getMid(c, a);
                    nextIdx.push(a, mAB, mCA);
                    const vc = verts[c], vb = verts[b], vmAB = verts[mAB], vmCA = verts[mCA];
                    const d1 = (vc.px - vmAB.px) ** 2 + (vc.py - vmAB.py) ** 2 + (vc.pz - vmAB.pz) ** 2;
                    const d2 = (vb.px - vmCA.px) ** 2 + (vb.py - vmCA.py) ** 2 + (vb.pz - vmCA.pz) ** 2;
                    if (d1 <= d2) nextIdx.push(mAB, b, c, mAB, c, mCA);
                    else nextIdx.push(mAB, b, mCA, b, c, mCA);
                } else {
                    const m01 = getMid(i0, i1);
                    const m12 = getMid(i1, i2);
                    const m20 = getMid(i2, i0);
                    nextIdx.push(i0, m01, m20, m01, i1, m12, m20, m12, i2, m01, m12, m20);
                }
            }
            idx = nextIdx;
        }

        if (albedoTex && params.pruneTransparent) {
            const keptIdx = [];
            for (let i = 0; i + 2 < idx.length; i += 3) {
                const v0 = verts[idx[i]], v1 = verts[idx[i + 1]], v2 = verts[idx[i + 2]];
                let visible = false;
                for (let b = 0; b < BARY_SAMPLES.length; b++) {
                    const bary = BARY_SAMPLES[b];
                    const bu = v0.u * bary[0] + v1.u * bary[1] + v2.u * bary[2];
                    const bv = v0.v * bary[0] + v1.v * bary[1] + v2.v * bary[2];
                    const alpha = albedoTex.sampleBilinear(bu * uvSx + uvOx, bv * uvSy + uvOy, params.wrapS, params.wrapT)[3];
                    if (alpha >= params.alphaCutoff) { visible = true; break; }
                }
                if (visible) keptIdx.push(idx[i], idx[i + 1], idx[i + 2]);
            }
            idx = keptIdx;
            const compMap = new Int32Array(verts.length).fill(-1);
            const compact = [];
            for (let i = 0; i < idx.length; i++) {
                const oldIdx = idx[i];
                if (compMap[oldIdx] === -1) {
                    compMap[oldIdx] = compact.length;
                    compact.push(verts[oldIdx]);
                }
                idx[i] = compMap[oldIdx];
            }
            verts = compact;
        }

        const dispSource = heightTex || albedoTex;
        if (idx.length > 0 && dispSource && params.displacementScale !== 0) {
            const weldMap = new Map();
            const seen = new Uint8Array(verts.length);
            for (let k = 0; k < idx.length; k++) {
                const vi = idx[k];
                if (seen[vi]) continue;
                seen[vi] = 1;
                const vt = verts[vi];
                const key = _makePosKey(vt.px, vt.py, vt.pz, params.weldEpsilon);
                const c = dispSource.sampleBilinear(vt.u * uvSx + uvOx, vt.v * uvSy + uvOy, params.wrapS, params.wrapT);
                const h = heightTex ? c[0] : (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]);
                let acc = weldMap.get(key);
                if (!acc) { acc = { nx: 0, ny: 0, nz: 0, dispSum: 0, count: 0 }; weldMap.set(key, acc); }
                acc.nx += vt.nx; acc.ny += vt.ny; acc.nz += vt.nz;
                acc.dispSum += (h - params.heightMidLevel) * params.displacementScale;
                acc.count += 1;
            }

            const vKeys = new Array(verts.length);
            seen.fill(0);
            for (let k = 0; k < idx.length; k++) {
                const vi = idx[k];
                if (seen[vi]) continue;
                seen[vi] = 1;
                const vt = verts[vi];
                const key = _makePosKey(vt.px, vt.py, vt.pz, params.weldEpsilon);
                vKeys[vi] = key;
                const acc = weldMap.get(key);
                const [nx, ny, nz] = _safeNormalize3(acc.nx, acc.ny, acc.nz, vt.nx, vt.ny, vt.nz);
                const avgDisp = acc.dispSum / Math.max(1, acc.count);
                vt.px += nx * avgDisp;
                vt.py += ny * avgDisp;
                vt.pz += nz * avgDisp;
            }

            if (params.recomputeNormals) {
                const newNormals = new Map();
                const addNorm = (key, fnx, fny, fnz) => {
                    let n = newNormals.get(key);
                    if (!n) { n = [0, 0, 0]; newNormals.set(key, n); }
                    n[0] += fnx; n[1] += fny; n[2] += fnz;
                };
                for (let i = 0; i + 2 < idx.length; i += 3) {
                    const i0 = idx[i], i1 = idx[i + 1], i2 = idx[i + 2];
                    const a = verts[i0], b = verts[i1], c = verts[i2];
                    const e1x = b.px - a.px, e1y = b.py - a.py, e1z = b.pz - a.pz;
                    const e2x = c.px - a.px, e2y = c.py - a.py, e2z = c.pz - a.pz;
                    const fnx = e1y * e2z - e1z * e2y;
                    const fny = e1z * e2x - e1x * e2z;
                    const fnz = e1x * e2y - e1y * e2x;
                    addNorm(vKeys[i0], fnx, fny, fnz);
                    addNorm(vKeys[i1], fnx, fny, fnz);
                    addNorm(vKeys[i2], fnx, fny, fnz);
                }
                seen.fill(0);
                for (let k = 0; k < idx.length; k++) {
                    const vi = idx[k];
                    if (seen[vi]) continue;
                    seen[vi] = 1;
                    const accN = newNormals.get(vKeys[vi]);
                    if (accN) {
                        const [nx, ny, nz] = _safeNormalize3(accN[0], accN[1], accN[2], verts[vi].nx, verts[vi].ny, verts[vi].nz);
                        verts[vi].nx = nx; verts[vi].ny = ny; verts[vi].nz = nz;
                    }
                }
            }
        }
    }

    const outGeo = new THREE.BufferGeometry();
    const nV = verts.length;
    const posArr = new Float32Array(nV * 3);
    const normArr = new Float32Array(nV * 3);
    const uvArr = new Float32Array(nV * 2);
    const colArr = soup.hasColor ? new Float32Array(nV * 3) : null;
    const skinIdxArr = soup.hasSkin ? new Uint16Array(nV * 4) : null;
    const skinWtArr = soup.hasSkin ? new Float32Array(nV * 4) : null;

    for (let i = 0; i < nV; i++) {
        const vt = verts[i];
        posArr[i * 3] = vt.px; posArr[i * 3 + 1] = vt.py; posArr[i * 3 + 2] = vt.pz;
        normArr[i * 3] = vt.nx; normArr[i * 3 + 1] = vt.ny; normArr[i * 3 + 2] = vt.nz;
        uvArr[i * 2] = vt.u; uvArr[i * 2 + 1] = vt.v;
        if (colArr) { colArr[i * 3] = vt.cr; colArr[i * 3 + 1] = vt.cg; colArr[i * 3 + 2] = vt.cb; }
        if (skinIdxArr && skinWtArr) {
            for (let k = 0; k < 4; k++) {
                skinIdxArr[i * 4 + k] = vt.joints[k] | 0;
                skinWtArr[i * 4 + k] = vt.weights[k] || 0;
            }
        }
    }

    outGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    outGeo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    outGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    if (colArr) outGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    if (skinIdxArr && skinWtArr) {
        outGeo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIdxArr, 4));
        outGeo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWtArr, 4));
    }
    if (srcGeom.groups && srcGeom.groups.length > 0 && idx.length === soup.indices.length) {
        srcGeom.groups.forEach((g) => outGeo.addGroup(g.start, g.count, g.materialIndex));
    }
    outGeo.setIndex(idx.length > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    outGeo.computeBoundingBox();
    outGeo.computeBoundingSphere();

    return {
        geometry: outGeo,
        stats: { beforeVerts, afterVerts: nV, beforeTris, afterTris: Math.floor(idx.length / 3), passesRun }
    };
}

const _remeshGeoCache = new Map();

function _extractFirstMap(material) {
    if (!material) return null;
    if (Array.isArray(material)) {
        for (const m of material) {
            if (m?.map) return m.map;
            if (m?.userData?._triUniforms?.uTriMap?.value) return m.userData._triUniforms.uTriMap.value;
        }
        return null;
    }
    return material.map || material.userData?._triUniforms?.uTriMap?.value || null;
}

export function remeshMeshToTexture(target, opts = {}) {
    if (!target) return { meshesRemeshed: 0, deltaTris: 0, totalTris: 0 };
    const enabled = opts.enabled !== false;
    const params = { ...REMESH_DEFAULTS, ...(opts.params || {}) };
    let meshesRemeshed = 0, deltaTris = 0, totalTris = 0;

    const visit = (obj) => {
        if (!obj || !obj.isMesh || !obj.geometry) return;
        if (obj.userData?.skipRemesh) return;
        const orig = obj.userData._origGeometry || obj.geometry;
        if (!obj.userData._origGeometry) obj.userData._origGeometry = orig;

        if (!enabled) {
            if (obj.geometry !== orig) obj.geometry = orig;
            totalTris += orig.index ? Math.floor(orig.index.count / 3) : Math.floor((orig.getAttribute('position')?.count || 0) / 3);
            return;
        }

        const tex = opts.albedoTexture || _extractFirstMap(obj.material);
        const cpuAlbedo = opts.albedoCpu || CpuTextureBuffer.fromThreeTexture(tex) || null;
        const cpuHeight = opts.heightCpu || CpuTextureBuffer.fromThreeTexture(opts.heightTexture || obj.material?.bumpMap) || null;
        if (!cpuAlbedo && !cpuHeight) {
            totalTris += orig.index ? Math.floor(orig.index.count / 3) : Math.floor((orig.getAttribute('position')?.count || 0) / 3);
            return;
        }

        const cacheKey = `${orig.uuid}|${tex?.uuid || 'h'}|${params.maxPasses}|${params.detailThreshold.toFixed(3)}|${params.displacementScale.toFixed(4)}|${params.minEdgeLength.toFixed(3)}|${params.pruneTransparent ? 1 : 0}`;
        let built = _remeshGeoCache.get(cacheKey);
        if (!built) {
            built = remeshGeometryToTexture(orig, cpuAlbedo, cpuHeight, params);
            if (_remeshGeoCache.size > 160) _remeshGeoCache.clear();
            _remeshGeoCache.set(cacheKey, built);
        }
        if (built?.geometry) {
            obj.geometry = built.geometry;
            meshesRemeshed++;
            deltaTris += (built.stats.afterTris - built.stats.beforeTris);
            totalTris += built.stats.afterTris;
        }
    };

    if (typeof target.traverse === 'function') target.traverse(visit);
    else visit(target);

    return { meshesRemeshed, deltaTris, totalTris };
}

export const TextureRemesher = {
    RemeshWrapMode,
    REMESH_DEFAULTS,
    CpuTextureBuffer,
    blendSkinInfluences,
    remeshGeometryToTexture,
    remeshMeshToTexture,
    clearCache() { _remeshGeoCache.clear(); }
};

export default TextureRemesher;

