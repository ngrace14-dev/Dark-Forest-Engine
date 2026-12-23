// ============================================================================
// Dark Forest Engine - Sculpted Female Parametric Mannequin (KineWrap + Pass 6)
// File: src/render_core/kinematics/female_mannequin_builder.js
// Pure ES Module (Zero-DOM safe for Node.js headless audits)
// Scope Lock: buildFemaleMannequinChestGeometry() preserves KineWrap chest 100%
// ============================================================================

export const FEMALE_STRUCT_DEFAULTS = Object.freeze({
    headScale: 0.99,
    shoulderWidth: 0.96,
    chestMass: 0.36,
    bustCurve: 1.08,
    waistTaper: 0.72,
    hipWidth: 1.10,
    gluteMass: 1.10,
    abDefinition: 0.58,
    armWidth: 0.78,
    legWidth: 1.05,
    bodyDepth: 0.65,
    muscleTone: 0.36,
    torsoLength: 1.00,
    legLength: 1.00,

    craniumWidth: 0.92,
    jawTaper: 0.46,
    browRidge: 0.12,
    cheekbones: 0.42,
    chinBoss: 0.22,
    noseProj: 0.52,
    smile: 0.12,
    jawDrop: 0.0,
    browTilt: 0.0
});

export const FEMALE_PROPORTION_SLIDER_DEFS = Object.freeze({
    body: Object.freeze([
        { k: 'bustCurve', lbl: 'Breast Size', min: 0.0, max: 4.0, step: 0.02 },
        { k: 'gluteMass', lbl: 'Buttocks Size', min: 0.15, max: 4.0, step: 0.02 },
        { k: 'abDefinition', lbl: 'Ab & Oblique V-Tone', min: 0.0, max: 1.2, step: 0.02 },
        { k: 'hipWidth', lbl: 'Hip / Pelvis Width', min: 0.78, max: 1.25, step: 0.01 },
        { k: 'waistTaper', lbl: 'Waist Width', min: 0.60, max: 1.12, step: 0.01 },
        { k: 'legWidth', lbl: 'Quad & Thigh Sweep', min: 0.72, max: 1.25, step: 0.01 },
        { k: 'shoulderWidth', lbl: 'Shoulder Width', min: 0.76, max: 1.28, step: 0.01 },
        { k: 'chestMass', lbl: 'Upper Pectoral Tie-In', min: 0.0, max: 1.0, step: 0.02 },
        { k: 'armWidth', lbl: 'Arm & Deltoid Tone', min: 0.62, max: 1.22, step: 0.01 },
        { k: 'headScale', lbl: 'Head Scale (1H)', min: 0.82, max: 1.18, step: 0.01 },
        { k: 'bodyDepth', lbl: 'Sagittal Z-Depth', min: 0.44, max: 0.78, step: 0.01 }
    ]),
    face: Object.freeze([
        { k: 'craniumWidth', lbl: 'Cranium Width', min: 0.82, max: 1.14, step: 0.01 },
        { k: 'jawTaper', lbl: 'Jaw Taper', min: 0.45, max: 1.0, step: 0.01 },
        { k: 'browRidge', lbl: 'Brow & Eye Planes', min: 0.0, max: 0.9, step: 0.02 },
        { k: 'cheekbones', lbl: 'Cheekbone Arch', min: 0.0, max: 0.9, step: 0.02 },
        { k: 'noseProj', lbl: 'Nasal Projection', min: 0.0, max: 0.9, step: 0.02 },
        { k: 'chinBoss', lbl: 'Chin Block', min: 0.0, max: 0.9, step: 0.02 },
        { k: 'jawDrop', lbl: 'Jaw Open', min: 0.0, max: 0.6, step: 0.02 }
    ])
});

function _smoothstep(e0, e1, x) {
    const d = e1 - e0;
    if (Math.abs(d) < 1e-8) return x >= e1 ? 1 : 0;
    const t = Math.max(0, Math.min(1, (x - e0) / d));
    return t * t * (3 - 2 * t);
}

function _lerp(a, b, t) { return a + (b - a) * t; }
function _clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function _degToRad(d) { return d * (Math.PI / 180); }

export function getFemaleSegmentLengths(s = FEMALE_STRUCT_DEFAULTS) {
    const st = { ...FEMALE_STRUCT_DEFAULTS, ...(s || {}) };
    const headH = 0.218 * st.headScale;
    const neckH = 0.056 * st.headScale;
    const torsoH = 0.430 * st.torsoLength;
    const pelvisH = 0.198 * st.torsoLength;
    const thighL = 0.435 * st.legLength;
    const calfL = 0.415 * st.legLength;
    const footH = 0.062;
    const upperArmL = 0.292 * (0.45 + 0.55 * st.torsoLength);
    const forearmL = 0.252 * (0.45 + 0.55 * st.torsoLength);
    const totalH = pelvisH * 0.22 + thighL + calfL + footH + pelvisH * 0.49 + torsoH * 0.98 + neckH * 0.98 + (headH - 0.016);
    return { headH, neckH, torsoH, pelvisH, thighL, calfL, footH, upperArmL, forearmL, totalH };
}

export function computeFemaleKinematicsMetrics(s = FEMALE_STRUCT_DEFAULTS) {
    const st = { ...FEMALE_STRUCT_DEFAULTS, ...(s || {}) };
    const L = getFemaleSegmentLengths(st);
    return {
        HEAD_UNIT: L.headH,
        TOTAL_HEIGHT: L.totalH,
        LEG_L1: L.thighL,
        LEG_L2: L.calfL,
        ANKLE_HEIGHT: L.footH,
        ARM_L1: L.upperArmL,
        ARM_L2: L.forearmL,
        HAND_LENGTH: 0.145,
        FOOT_LENGTH: 0.215,
        HIP_HALF_WIDTH: 0.072 * st.hipWidth,
        HIP_SOCKET_OFFSET_Y: -L.pelvisH * 0.22,
        SHOULDER_HALF_WIDTH: 0.164 * st.shoulderWidth,
        SHOULDER_Y_LOCAL: L.torsoH * 0.84,
        SHOULDER_Z_LOCAL: -0.006,
        REST_HIP_HEIGHT: L.pelvisH * 0.22 + L.thighL + L.calfL + L.footH,
        HAND_TORSO_CLEARANCE: 0.228
    };
}


let _carbonTexCache = null;
let _beechTexCache = null;

function _createCarbonTexture(THREE) {
    if (_carbonTexCache) return _carbonTexCache;
    if (!THREE || typeof document === 'undefined' || !THREE.CanvasTexture) return null;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext?.('2d');
    if (ctx?.fillRect) {
        ctx.fillStyle = '#363d52';
        ctx.fillRect(0, 0, 256, 256);
        const step = 8;
        for (let y = 0; y < 256; y += step) {
            for (let x = 0; x < 256; x += step) {
                const even = ((x / step) + (y / step)) % 2 === 0;
                ctx.fillStyle = even ? 'rgba(255, 255, 255, 0.035)' : 'rgba(8, 12, 22, 0.065)';
                ctx.fillRect(x, y, step, step);
            }
        }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 10);
    _carbonTexCache = tex;
    return tex;
}

function _createBeechwoodTexture(THREE) {
    if (_beechTexCache) return _beechTexCache;
    if (!THREE || typeof document === 'undefined' || !THREE.CanvasTexture) return null;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext?.('2d');
    if (ctx?.fillRect) {
        ctx.fillStyle = '#d9b992';
        ctx.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 240; i++) {
            const x = ((i * 73) % 512);
            const w = 1 + ((i * 31) % 45) * 0.1;
            ctx.fillStyle = (i % 3 === 0) ? 'rgba(146, 102, 62, 0.09)' : 'rgba(246, 224, 194, 0.10)';
            ctx.fillRect(x, 0, w, 512);
        }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.5, 1.5);
    _beechTexCache = tex;
    return tex;
}

function _edgeKey(a, b) {
    return a < b ? `${a}_${b}` : `${b}_${a}`;
}

function _computeQuadCageNormals(verts, quads) {
    const norms = verts.map(() => [0, 0, 0]);
    for (let i = 0; i < quads.length; i++) {
        const [a, b, c, d] = quads[i];
        const va = verts[a], vb = verts[b], vc = verts[c], vd = verts[d];
        const ux = vc[0] - va[0], uy = vc[1] - va[1], uz = vc[2] - va[2];
        const vx = vd[0] - vb[0], vy = vd[1] - vb[1], vz = vd[2] - vb[2];
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        norms[a][0] += nx; norms[a][1] += ny; norms[a][2] += nz;
        norms[b][0] += nx; norms[b][1] += ny; norms[b][2] += nz;
        norms[c][0] += nx; norms[c][1] += ny; norms[c][2] += nz;
        norms[d][0] += nx; norms[d][1] += ny; norms[d][2] += nz;
    }
    for (let i = 0; i < norms.length; i++) {
        const len = Math.hypot(norms[i][0], norms[i][1], norms[i][2]) || 1;
        norms[i][0] /= len; norms[i][1] /= len; norms[i][2] /= len;
    }
    return norms;
}

function _extractQuadLoopSegments(verts, quads, featureEdgeSet, offset = 0.0014) {
    const norms = _computeQuadCageNormals(verts, quads);
    const seen = new Set();
    const basePos = [];
    const featPos = [];
    for (let qi = 0; qi < quads.length; qi++) {
        const q = quads[qi];
        for (let k = 0; k < 4; k++) {
            const a = q[k];
            const b = q[(k + 1) & 3];
            const ek = _edgeKey(a, b);
            if (seen.has(ek)) continue;
            seen.add(ek);
            const target = (featureEdgeSet && featureEdgeSet.has(ek)) ? featPos : basePos;
            const va = verts[a], na = norms[a];
            const vb = verts[b], nb = norms[b];
            target.push(
                va[0] + na[0] * offset, va[1] + na[1] * offset, va[2] + na[2] * offset,
                vb[0] + nb[0] * offset, vb[1] + nb[1] * offset, vb[2] + nb[2] * offset
            );
        }
    }
    return {
        quadLoopEdges: new Float32Array(basePos),
        featureLoopEdges: featPos.length ? new Float32Array(featPos) : null
    };
}

function _subdivideCatmullClark(inVerts, inQuads, iterations = 2, inFeatureEdges = null) {
    let verts = inVerts.map(v => [v[0], v[1], v[2]]);
    let quads = inQuads.map(q => [q[0], q[1], q[2], q[3]]);
    let featEdges = inFeatureEdges ? new Set(inFeatureEdges) : new Set();
    let loopSnapshot = null;

    for (let it = 0; it < iterations; it++) {
        const vCount = verts.length, fCount = quads.length;
        const facePts = new Array(fCount);
        const vFaces = Array.from({ length: vCount }, () => []);
        const vEdges = Array.from({ length: vCount }, () => []);
        const edgeMap = new Map(), edgeList = [];

        for (let fi = 0; fi < fCount; fi++) {
            const [a, b, c, d] = quads[fi];
            const va = verts[a], vb = verts[b], vc = verts[c], vd = verts[d];
            facePts[fi] = [(va[0] + vb[0] + vc[0] + vd[0]) * 0.25, (va[1] + vb[1] + vc[1] + vd[1]) * 0.25, (va[2] + vb[2] + vc[2] + vd[2]) * 0.25];
            vFaces[a].push(fi); vFaces[b].push(fi); vFaces[c].push(fi); vFaces[d].push(fi);
            const pairs = [[a, b], [b, c], [c, d], [d, a]];
            for (let p = 0; p < 4; p++) {
                const u = pairs[p][0], w = pairs[p][1], ek = _edgeKey(u, w);
                let e = edgeMap.get(ek);
                if (!e) {
                    const vu = verts[u], vw = verts[w];
                    e = { a: u, b: w, idx: edgeList.length, faces: [], mid: [(vu[0] + vw[0]) * 0.5, (vu[1] + vw[1]) * 0.5, (vu[2] + vw[2]) * 0.5], pt: [0, 0, 0], isFeat: featEdges.has(ek) };
                    edgeMap.set(ek, e); edgeList.push(e); vEdges[u].push(e); vEdges[w].push(e);
                }
                e.faces.push(fi);
            }
        }
        const fOffset = vCount, eOffset = vCount + fCount;
        for (let ei = 0; ei < edgeList.length; ei++) {
            const e = edgeList[ei], va = verts[e.a], vb = verts[e.b];
            if (e.faces.length === 2) {
                const f0 = facePts[e.faces[0]], f1 = facePts[e.faces[1]];
                e.pt = [(va[0] + vb[0] + f0[0] + f1[0]) * 0.25, (va[1] + vb[1] + f0[1] + f1[1]) * 0.25, (va[2] + vb[2] + f0[2] + f1[2]) * 0.25];
            } else { e.pt = [e.mid[0], e.mid[1], e.mid[2]]; }
        }
        const nextVerts = new Array(eOffset + edgeList.length);
        for (let vi = 0; vi < vCount; vi++) {
            const V = verts[vi], incEdges = vEdges[vi], bEdges = [];
            for (let k = 0; k < incEdges.length; k++) if (incEdges[k].faces.length === 1) bEdges.push(incEdges[k]);
            if (bEdges.length > 0) {
                if (bEdges.length === 2) {
                    const n0 = verts[bEdges[0].a === vi ? bEdges[0].b : bEdges[0].a], n1 = verts[bEdges[1].a === vi ? bEdges[1].b : bEdges[1].a];
                    nextVerts[vi] = [(6 * V[0] + n0[0] + n1[0]) * 0.125, (6 * V[1] + n0[1] + n1[1]) * 0.125, (6 * V[2] + n0[2] + n1[2]) * 0.125];
                } else { nextVerts[vi] = [V[0], V[1], V[2]]; }
            } else {
                const adjF = vFaces[vi], n = adjF.length;
                if (n === 0 || incEdges.length === 0) { nextVerts[vi] = [V[0], V[1], V[2]]; }
                else {
                    let fx = 0, fy = 0, fz = 0, rx = 0, ry = 0, rz = 0;
                    for (let k = 0; k < n; k++) { const fp = facePts[adjF[k]]; fx += fp[0]; fy += fp[1]; fz += fp[2]; }
                    fx /= n; fy /= n; fz /= n;
                    const m = incEdges.length;
                    for (let k = 0; k < m; k++) { const em = incEdges[k].mid; rx += em[0]; ry += em[1]; rz += em[2]; }
                    rx /= m; ry /= m; rz /= m;
                    const wV = n - 3;
                    nextVerts[vi] = [(fx + 2 * rx + wV * V[0]) / n, (fy + 2 * ry + wV * V[1]) / n, (fz + 2 * rz + wV * V[2]) / n];
                }
            }
        }
        for (let fi = 0; fi < fCount; fi++) nextVerts[fOffset + fi] = facePts[fi];
        for (let ei = 0; ei < edgeList.length; ei++) nextVerts[eOffset + ei] = edgeList[ei].pt;
        const nextQuads = new Array(fCount * 4), nextFeat = new Set();
        for (let fi = 0; fi < fCount; fi++) {
            const [v0, v1, v2, v3] = quads[fi], fIdx = fOffset + fi;
            const e01 = edgeMap.get(_edgeKey(v0, v1)), e12 = edgeMap.get(_edgeKey(v1, v2)), e23 = edgeMap.get(_edgeKey(v2, v3)), e30 = edgeMap.get(_edgeKey(v3, v0));
            const i01 = eOffset + e01.idx, i12 = eOffset + e12.idx, i23 = eOffset + e23.idx, i30 = eOffset + e30.idx;
            const baseQ = fi * 4;
            nextQuads[baseQ] = [v0, i01, fIdx, i30]; nextQuads[baseQ + 1] = [i01, v1, i12, fIdx];
            nextQuads[baseQ + 2] = [fIdx, i12, v2, i23]; nextQuads[baseQ + 3] = [i30, fIdx, i23, v3];
            if (e01.isFeat) { nextFeat.add(_edgeKey(v0, i01)); nextFeat.add(_edgeKey(i01, v1)); }
            if (e12.isFeat) { nextFeat.add(_edgeKey(v1, i12)); nextFeat.add(_edgeKey(i12, v2)); }
            if (e23.isFeat) { nextFeat.add(_edgeKey(v2, i23)); nextFeat.add(_edgeKey(i23, v3)); }
            if (e30.isFeat) { nextFeat.add(_edgeKey(v3, i30)); nextFeat.add(_edgeKey(i30, v0)); }
        }
        verts = nextVerts; quads = nextQuads; featEdges = nextFeat;
        if (it === 0) loopSnapshot = { verts, quads, featEdges };
    }
    return { verts, quads, featEdges, loopSnapshot: loopSnapshot || { verts, quads, featEdges } };
}

function _buildBufferGeometryFromQuadMesh(THREE, subdivResult) {
    const finalVerts = subdivResult.verts;
    const positions = new Float32Array(finalVerts.length * 3);
    const uvs = new Float32Array(finalVerts.length * 2);
    for (let i = 0; i < finalVerts.length; i++) {
        const v = finalVerts[i];
        positions[i * 3]     = v[0];
        positions[i * 3 + 1] = v[1];
        positions[i * 3 + 2] = v[2];
        const th = Math.atan2(v[0], v[2]);
        uvs[i * 2]     = (th / (Math.PI * 2)) + 0.5;
        uvs[i * 2 + 1] = v[1] * 2.2;
    }
    const indices = new Uint32Array(subdivResult.quads.length * 6);
    for (let qi = 0; qi < subdivResult.quads.length; qi++) {
        const [a, b, c, d] = subdivResult.quads[qi];
        const o = qi * 6;
        indices[o]     = a; indices[o + 1] = b; indices[o + 2] = c;
        indices[o + 3] = a; indices[o + 4] = c; indices[o + 5] = d;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geom.setIndex(new THREE.BufferAttribute(indices, 1));
    geom.computeVertexNormals();
    geom.computeBoundingBox();
    geom.computeBoundingSphere();

    const snap = subdivResult.loopSnapshot;
    const loopData = _extractQuadLoopSegments(snap.verts, snap.quads, snap.featEdges, 0.0018);
    geom.userData.quadLoopEdges = loopData.quadLoopEdges;
    geom.userData.featureLoopEdges = loopData.featureLoopEdges;
    return geom;
}

function _relaxQuadCageVertices(verts, quads, weightMap, passes = 2) {
    if (!weightMap || weightMap.size === 0) return;
    const adj = Array.from({ length: verts.length }, () => new Set());
    for (let qi = 0; qi < quads.length; qi++) {
        const q = quads[qi];
        for (let k = 0; k < 4; k++) {
            const a = q[k];
            const b = q[(k + 1) & 3];
            adj[a].add(b);
            adj[b].add(a);
        }
    }
    for (let p = 0; p < passes; p++) {
        const nextPos = new Map();
        weightMap.forEach((w, vi) => {
            const nbs = adj[vi];
            if (!nbs || nbs.size === 0 || w <= 0) return;
            let sx = 0, sy = 0, sz = 0;
            nbs.forEach(ni => { sx += verts[ni][0]; sy += verts[ni][1]; sz += verts[ni][2]; });
            const inv = 1 / nbs.size;
            const v = verts[vi];
            nextPos.set(vi, [_lerp(v[0], sx * inv, w), _lerp(v[1], sy * inv, w), _lerp(v[2], sz * inv, w)]);
        });
        nextPos.forEach((pt, vi) => { verts[vi] = pt; });
    }
}

function _insertConcentricQuadDome(verts, quads, featureEdges, boundaryIds, evalRingPtFn, evalCapPtFn, ringCount = 5) {
    const rings = [boundaryIds];
    for (let k = 0; k < 12; k++) featureEdges.add(_edgeKey(boundaryIds[k], boundaryIds[(k + 1) % 12]));
    let prevRing = boundaryIds;
    for (let r = 1; r <= ringCount; r++) {
        const currRing = new Array(12);
        for (let k = 0; k < 12; k++) {
            currRing[k] = verts.length;
            verts.push(evalRingPtFn(r, k));
        }
        rings.push(currRing);
        for (let k = 0; k < 12; k++) {
            const kNext = (k + 1) % 12;
            quads.push([prevRing[k], prevRing[kNext], currRing[kNext], currRing[k]]);
            if (r === 2 || r === ringCount) featureEdges.add(_edgeKey(currRing[k], currRing[kNext]));
        }
        prevRing = currRing;
    }
    const grid = [
        [prevRing[0], prevRing[1], prevRing[2], prevRing[3]],
        [prevRing[11], -1, -1, prevRing[4]],
        [prevRing[10], -1, -1, prevRing[5]],
        [prevRing[9], prevRing[8], prevRing[7], prevRing[6]]
    ];
    for (let gy = 1; gy <= 2; gy++) {
        for (let gx = 1; gx <= 2; gx++) {
            grid[gy][gx] = verts.length;
            verts.push(evalCapPtFn(gx, gy));
        }
    }
    for (let gy = 0; gy < 3; gy++) {
        for (let gx = 0; gx < 3; gx++) {
            quads.push([grid[gy][gx], grid[gy][gx + 1], grid[gy + 1][gx + 1], grid[gy + 1][gx]]);
        }
    }
    return rings;
}

function _buildParametricShellGeometry(THREE, uSegs, vSegs, evalFn) {
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let iv = 0; iv <= vSegs; iv++) {
        const v = iv / vSegs;
        for (let iu = 0; iu <= uSegs; iu++) {
            const u = iu / uSegs;
            const theta = (u - 0.5) * Math.PI * 2;
            const p = evalFn(theta, v);
            positions.push(p.x, p.y, p.z);
            uvs.push(u, v);
        }
    }
    const cols = uSegs + 1;
    for (let iv = 0; iv < vSegs; iv++) {
        for (let iu = 0; iu < uSegs; iu++) {
            const a = iv * cols + iu, b = a + 1, c = (iv + 1) * cols + iu, d = c + 1;
            indices.push(a, b, d, a, d, c);
        }
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    // Weld UV-seam normals at iu = 0 and iu = uSegs (theta = -PI / +PI) to eliminate vertical shading crease
    const weldNorm = geom.getAttribute('normal');
    const weldPos = geom.getAttribute('position');
    if (weldNorm && weldPos) {
        for (let iv = 0; iv <= vSegs; iv++) {
            const i0 = iv * cols;
            const i1 = iv * cols + uSegs;
            const nx0 = weldNorm.getX(i0), ny0 = weldNorm.getY(i0), nz0 = weldNorm.getZ(i0);
            const nx1 = weldNorm.getX(i1), ny1 = weldNorm.getY(i1), nz1 = weldNorm.getZ(i1);
            let nx = (Math.abs(weldPos.getX(i0)) < 1e-4) ? 0 : (nx0 + nx1) * 0.5;
            let ny = (ny0 + ny1) * 0.5;
            let nz = (nz0 + nz1) * 0.5;
            const len = Math.hypot(nx, ny, nz) || 1;
            nx /= len; ny /= len; nz /= len;
            weldNorm.setXYZ(i0, nx, ny, nz);
            weldNorm.setXYZ(i1, nx, ny, nz);
        }
        weldNorm.needsUpdate = true;
    }
    geom.computeBoundingBox();
    geom.computeBoundingSphere();

    const normAttr = geom.getAttribute('normal');
    const uStep = Math.max(1, Math.round(uSegs / 16));
    const vStep = Math.max(1, Math.round(vSegs / 14));
    const loopPos = [];
    const pushOff = (idx) => {
        loopPos.push(
            positions[idx * 3] + normAttr.array[idx * 3] * 0.0014,
            positions[idx * 3 + 1] + normAttr.array[idx * 3 + 1] * 0.0014,
            positions[idx * 3 + 2] + normAttr.array[idx * 3 + 2] * 0.0014
        );
    };
    for (let iv = 0; iv <= vSegs; iv += vStep) {
        for (let iu = 0; iu < uSegs; iu++) { pushOff(iv * cols + iu); pushOff(iv * cols + iu + 1); }
    }
    for (let iu = 0; iu <= uSegs; iu += uStep) {
        for (let iv = 0; iv < vSegs; iv++) { pushOff(iv * cols + iu); pushOff((iv + 1) * cols + iu); }
    }
    geom.userData.quadLoopEdges = new Float32Array(loopPos);
    return geom;
}

// PART 1 (SCOPE LOCKED 100%): UPPER TORSO / CHEST — DYNAMIC QUAD-LOOP TEARDROP BREASTS
export function buildFemaleMannequinChestGeometry(THREE, struct = FEMALE_STRUCT_DEFAULTS, poseCtx = {}) {
    const s = { ...FEMALE_STRUCT_DEFAULTS, ...(struct || {}) };
    const L = getFemaleSegmentLengths(s);
    const yBottom = L.torsoH * 0.135;
    const chestH = L.torsoH - yBottom;

    const shRotL = poseCtx.shRotL || { x: 0, z: 0 };
    const shRotR = poseCtx.shRotR || { x: 0, z: 0 };
    const armLiftL = _clamp((Math.max(0, shRotL.z - 0.16) * 0.55) + (Math.max(0, -shRotL.x) * 0.45), 0, 1.0);
    const armLiftR = _clamp((Math.max(0, -shRotR.z - 0.16) * 0.55) + (Math.max(0, -shRotR.x) * 0.45), 0, 1.0);

    const bRaw = _clamp(s.bustCurve, 0, 4.0);
    const bBase = Math.pow(1.15, 0.90);
    const bVol = bRaw <= 1.15 ? Math.pow(bRaw, 0.90) : bBase + 1.08 * Math.tanh((bRaw - 1.15) * 0.52);

    const vBot = _clamp(0.355 - 0.048 * bVol, 0.245, 0.365);
    const vTop = _clamp(0.740 + 0.036 * bVol, 0.735, 0.805);

    const uCols = 24;
    const vVals = [
        0.00, vBot * 0.24, vBot * 0.48, vBot * 0.72, vBot * 0.89, vBot,
        _lerp(vBot, vTop, 1 / 3), _lerp(vBot, vTop, 2 / 3), vTop,
        _lerp(vTop, 1.0, 0.22), _lerp(vTop, 1.0, 0.42), _lerp(vTop, 1.0, 0.58),
        _lerp(vTop, 1.0, 0.72), _lerp(vTop, 1.0, 0.84), _lerp(vTop, 1.0, 0.92), _lerp(vTop, 1.0, 0.965), 1.00
    ];
    const vRows = vVals.length - 1;

    const medDeg = _clamp(4.6 - 0.85 * Math.min(1.4, bVol), 3.3, 4.8);
    const latDeg = _clamp(68.0 + 7.5 * bVol, 68.0, 79.5);
    const halfDeg = [
        0, medDeg, _lerp(medDeg, latDeg, 0.32), _lerp(medDeg, latDeg, 0.66), latDeg,
        _lerp(latDeg, 180, 0.16), _lerp(latDeg, 180, 0.31), _lerp(latDeg, 180, 0.46),
        _lerp(latDeg, 180, 0.61), _lerp(latDeg, 180, 0.75), _lerp(latDeg, 180, 0.87), _lerp(latDeg, 180, 0.945)
    ];
    const thetaVals = new Array(uCols);
    thetaVals[0] = -Math.PI;
    thetaVals[12] = 0;
    for (let d = 1; d <= 11; d++) {
        const rad = _degToRad(halfDeg[d]);
        thetaVals[12 + d] = rad;
        thetaVals[12 - d] = -rad;
    }

    const depthScale = s.bodyDepth / 0.60;
    const waistMatchR = 0.094 * s.waistTaper;
    const underBustR  = (0.128 + 0.005 * Math.max(0, bVol - 0.85)) * (0.48 * s.waistTaper + 0.52 * s.shoulderWidth);
    const shR         = 0.166 * s.shoulderWidth;
    const neckR       = 0.042 * s.headScale;

    function evalRibcageRadiusX(v) {
        if (v < vBot) return _lerp(waistMatchR, underBustR, _smoothstep(0.0, vBot, v));
        if (v < 0.79) return _lerp(underBustR, shR, Math.pow(_smoothstep(vBot, 0.79, v), 0.82));
        if (v < 0.90) return _lerp(shR, shR * 0.78, _smoothstep(0.79, 0.90, v));
        return _lerp(shR * 0.78, neckR, Math.pow(_smoothstep(0.90, 1.0, v), 0.85));
    }

    function evalRibcagePoint(theta, v) {
        const sinT = Math.sin(theta), cosT = Math.cos(theta), absSin = Math.abs(sinT);
        const frontMask = _smoothstep(-0.04, 0.38, cosT);
        const backMask  = _smoothstep(0.06, 0.46, -cosT);
        const fbBlend   = _smoothstep(-0.35, 0.35, cosT);
        const sideLift  = sinT >= 0 ? armLiftL : armLiftR;
        const rx = evalRibcageRadiusX(v);
        const waistMatchZ = 0.0645 * depthScale;
        let rzFront;
        if (v < 0.48) rzFront = _lerp(waistMatchZ, 0.0755 * depthScale, _smoothstep(0.0, 0.48, v));
        else if (v < 0.86) rzFront = _lerp(0.0755 * depthScale, 0.0575 * depthScale, _smoothstep(0.48, 0.86, v));
        else rzFront = _lerp(0.0575 * depthScale, 0.0405 * s.headScale, _smoothstep(0.86, 1.0, v));

        let rzBack;
        if (v < 0.88) {
            const ribTaperB = _smoothstep(0.0, 0.44, v);
            const ribSwellB = Math.exp(-Math.pow((v - 0.58) / 0.30, 2)) * 0.011;
            rzBack = _lerp(waistMatchZ, 0.080 * depthScale, ribTaperB) + ribSwellB * depthScale;
        } else {
            rzBack = _lerp(0.074 * depthScale, 0.041 * s.headScale, _smoothstep(0.88, 1.0, v));
        }
        const rz = _lerp(rzBack, rzFront, fbBlend);
        const spineCurveZ = _smoothstep(0.0, 0.24, v) * (Math.sin((v - 0.20) * Math.PI) * -0.007);
        const clavV = 0.855 + absSin * 0.026;
        const clavBar = frontMask * Math.exp(-Math.pow((v - clavV) / 0.038, 2)) * _smoothstep(0.16, 0.34, absSin) * _smoothstep(0.90, 0.66, absSin) * 0.0016;
        const jugular = frontMask * Math.exp(-Math.pow((v - 0.875) / 0.040, 2)) * Math.exp(-Math.pow(absSin / 0.13, 2)) * 0.0014;
        const cleavageBridge = frontMask * Math.exp(-Math.pow((v - 0.48) / 0.15, 2)) * Math.exp(-Math.pow(absSin / 0.085, 2)) * (0.0036 * Math.max(0, bVol - 0.45));
        const axilla = frontMask * Math.exp(-Math.pow((v - (0.76 + sideLift * 0.025)) / 0.13, 2)) * Math.exp(-Math.pow((absSin - 0.78) / 0.24, 2)) * (0.0038 + 0.0024 * s.chestMass);
        const abMask = frontMask * _smoothstep(vBot * 0.92, 0.03, v);
        const abSemi = abMask * Math.exp(-Math.pow((absSin - 0.36) / 0.13, 2)) * 0.0020 * s.abDefinition;
        const abCenter = abMask * Math.exp(-Math.pow(absSin / 0.11, 2)) * 0.0011 * s.abDefinition;
        const scapPlane = backMask * Math.exp(-Math.pow((v - 0.70) / 0.19, 2)) * Math.exp(-Math.pow((absSin - 0.48) / 0.28, 2)) * 0.0066;
        const spineGroove = backMask * Math.exp(-Math.pow((v - 0.48) / 0.45, 2)) * Math.exp(-Math.pow(absSin / 0.13, 2)) * 0.0070;
        const upperBackRound = -backMask * Math.exp(-Math.pow((v - 0.66) / 0.28, 2)) * 0.0090;
        return [
            sinT * rx, yBottom + v * chestH,
            cosT * rz + spineCurveZ + upperBackRound - scapPlane + spineGroove + clavBar - jugular + cleavageBridge + axilla - abSemi - abCenter
        ];
    }


    const verts = [], quads = [], featureEdges = new Set(), smoothWeights = new Map();
    const vid = (iu, iv) => iv * uCols + ((iu + uCols) % uCols);
    for (let iv = 0; iv <= vRows; iv++) for (let iu = 0; iu < uCols; iu++) verts.push(evalRibcagePoint(thetaVals[iu], vVals[iv]));
    for (let iv = 0; iv < vRows; iv++) {
        featureEdges.add(_edgeKey(vid(12, iv), vid(12, iv + 1)));
        featureEdges.add(_edgeKey(vid(0, iv), vid(0, iv + 1)));
    }
    for (let iv = 0; iv < vRows; iv++) {
        for (let iu = 0; iu < uCols; iu++) {
            if ((iu >= 13 && iu <= 15 && iv >= 5 && iv <= 7) || (iu >= 8 && iu <= 10 && iv >= 5 && iv <= 7)) continue;
            quads.push([vid(iu, iv), vid(iu + 1, iv), vid(iu + 1, iv + 1), vid(iu, iv + 1)]);
        }
    }

    const circleAngles = [];
    for (let k = 0; k < 12; k++) circleAngles.push(-Math.PI * 0.75 + k * (Math.PI / 6));
    const ringCount = 5, ringArcs = [1.0, 0.83, 0.66, 0.50, 0.35, 0.21];

    [-1, 1].forEach(sideSign => {
        const u0 = sideSign > 0 ? 13 : 8, v0 = 5, lift = sideSign > 0 ? armLiftL : armLiftR;
        const bIds = [
            vid(u0, v0), vid(u0 + 1, v0), vid(u0 + 2, v0), vid(u0 + 3, v0),
            vid(u0 + 3, v0 + 1), vid(u0 + 3, v0 + 2), vid(u0 + 3, v0 + 3),
            vid(u0 + 2, v0 + 3), vid(u0 + 1, v0 + 3), vid(u0, v0 + 3),
            vid(u0, v0 + 2), vid(u0, v0 + 1)
        ];
        const vMid = 0.5 * (vBot + vTop), rxRibMid = evalRibcageRadiusX(vMid);
        const xMed = Math.max(0.0068, rxRibMid * Math.sin(_degToRad(medDeg)));
        const xLat = rxRibMid * Math.sin(_degToRad(latDeg)) + 0.006 * Math.max(0, bVol - 0.85);
        const cxAbs = 0.5 * (xMed + xLat), cx = sideSign * cxAbs, radX = 0.5 * (xLat - xMed);
        const yHoleBot = yBottom + (vBot + lift * 0.014) * chestH;
        const yHoleTop = yBottom + Math.min(0.825, vTop + lift * 0.014) * chestH;
        const cy = 0.5 * (yHoleBot + yHoleTop), radY = 0.5 * (yHoleTop - yHoleBot);

        const evalBaseOval = (ang) => {
            const ux = Math.cos(ang), uy = Math.sin(ang);
            const bx = cx + ux * radX, by = cy + uy * radY;
            const vEst = _clamp((by - yBottom) / chestH, 0.14, 0.88);
            const ribR = Math.max(0.085, evalRibcageRadiusX(vEst));
            const thEst = Math.asin(_clamp(bx / ribR, -0.96, 0.96));
            const ribPt = evalRibcagePoint(thEst, vEst);
            const imfTuck = Math.pow(Math.max(0, -uy), 1.85) * 0.0020 * Math.min(1.35, bVol);
            return [bx, by, ribPt[2] - imfTuck];
        };
        for (let k = 0; k < 12; k++) verts[bIds[k]] = evalBaseOval(circleAngles[k]);

        const centerTh = Math.asin(_clamp(cx / Math.max(0.09, rxRibMid), -0.88, 0.88));
        const centerWallZ = evalRibcagePoint(centerTh, vMid)[2];
        const avgBaseR = 0.5 * (radX + radY);
        const maxDomeScale = 0.85 + 0.75 * Math.max(0, bVol - 1.15);
        const projDepth = Math.min(avgBaseR * maxDomeScale, 0.0038 * s.chestMass + 0.045 * bVol);
        const apexCenterX = sideSign * (cxAbs + (0.0055 + 0.0045 * bVol));
        const apexCenterY = cy - radY * (0.20 + 0.075 * Math.min(1.45, bVol)) + lift * 0.007;

        const evalDomeAtAngle = (sArc, ang) => {
            const uy = Math.sin(ang), upperT = 0.5 + 0.5 * uy, basePt = evalBaseOval(ang);
            const rXY = Math.pow(sArc, _lerp(0.78, 0.98, upperT));
            const domeExp = _lerp(0.76, 1.68, Math.pow(upperT, 1.15));
            const hZ = Math.pow(Math.max(0.0, Math.cos(sArc * Math.PI * 0.5)), domeExp);
            let px = _lerp(apexCenterX, basePt[0], rXY);
            px = sideSign > 0 ? Math.max(0.0058, px) : Math.min(-0.0058, px);
            const lowerCupY = -(1.0 - upperT) * Math.sin(sArc * Math.PI) * (0.0035 + 0.0042 * bVol);
            const py = _lerp(apexCenterY, basePt[1], rXY) + lowerCupY;
            const zWall = _lerp(centerWallZ, basePt[2], sArc * sArc);
            return [px, py, zWall + hZ * projDepth];
        };

        const rings = _insertConcentricQuadDome(
            verts, quads, featureEdges, bIds,
            (r, k) => evalDomeAtAngle(ringArcs[r], circleAngles[k]),
            (gx, gy) => evalDomeAtAngle(0.098, Math.atan2(gy === 1 ? -1 : 1, gx === 1 ? -1 : 1)),
            ringCount
        );
        for (let k = 0; k < 12; k++) {
            const upperW = _smoothstep(0.05, 0.85, Math.sin(circleAngles[k]));
            if (upperW > 0.02) { smoothWeights.set(rings[0][k], upperW * 0.32); smoothWeights.set(rings[1][k], upperW * 0.16); }
        }
        for (let du = 0; du <= 3; du++) smoothWeights.set(vid(u0 + du, v0 + 4), 0.24);
    });

    _relaxQuadCageVertices(verts, quads, smoothWeights, 2);
    return _buildBufferGeometryFromQuadMesh(THREE, _subdivideCatmullClark(verts, quads, 2, featureEdges));
}

// PART 3 (PASS 6): REFERENCE-MATCHED DUAL-SPHERE GLUTES & CONTINUOUS PELVIS (96x64)
export function buildFemaleMannequinPelvisGeometry(THREE, struct = FEMALE_STRUCT_DEFAULTS, poseCtx = {}) {
    const s = { ...FEMALE_STRUCT_DEFAULTS, ...(struct || {}) };
    const L = getFemaleSegmentLengths(s);
    const depthScale = s.bodyDepth / 0.60;
    const waistRx = 0.0980 * s.waistTaper;

    const gRaw = _clamp(s.gluteMass, 0.15, 4.0);
    const gBase = Math.pow(1.15, 0.80);
    const gProj = gRaw <= 1.15 ? Math.pow(gRaw, 0.80) : gBase + 1.35 * Math.tanh((gRaw - 1.15) * 0.45);
    const gSpread = Math.pow(Math.min(2.2, gRaw), 0.42);
    const gluteHamScale = Math.max(0, gProj - 0.55);

    const hpX = 0.072 * s.hipWidth;
    const thighRTop = 0.0815 * s.legWidth * (0.94 + 0.06 * (s.hipWidth / 1.10));
    const thighOuterX = hpX + thighRTop;
    const hipCrownR = Math.max(0.132 * s.hipWidth, thighOuterX * 0.955) + 0.004 * Math.max(0, gSpread - 0.80);

    const hipLRotX = poseCtx.hipLRotX || 0;
    const hipRRotX = poseCtx.hipRRotX || 0;
    const trailingL = _clamp(hipLRotX * 1.4, 0, 1);
    const trailingR = _clamp(hipRRotX * 1.4, 0, 1);

    const vGluteEnd = _clamp(0.88 + 0.03 * Math.min(1.4, gProj), 0.85, 0.92);
    const yTop = 0.62 * L.pelvisH;
    const phiCenterBase = _degToRad(26.0 - 0.8 * Math.min(1.4, gProj));
    const wPhiMed = Math.max(0.28, phiCenterBase + _degToRad(11.0));
    const wPhiLat = _degToRad(76.0 + 6.0 * Math.min(1.4, gSpread));

    const uSegs = 96, vSegs = 64;
    const geom = _buildParametricShellGeometry(THREE, uSegs, vSegs, (theta, v) => {
        const sinT = Math.abs(Math.sin(theta)) < 1e-7 ? 0 : Math.sin(theta);
        const cosT = Math.cos(theta);
        const ux = _clamp(Math.abs(sinT), 0, 1);
        const sqrtOneMinusUx2 = Math.sqrt(Math.max(0, 1.0 - ux * ux));
        const frontMask = _smoothstep(0.05, 0.45, cosT);
        const backMask = _smoothstep(0.28, -0.38, cosT);
        const fbBlend = _smoothstep(-0.28, 0.30, cosT);
        const phiBack = Math.PI - Math.abs(theta);
        const trail = sinT >= 0 ? trailingL : trailingR;
        const gluteFirm = 1.0 - trail * 0.06;

        // 1. BOTTOM-UP VERTICAL ANCHOR (smooth glute-to-thigh transition without low overhang)
        const backPerinealArch = Math.exp(-Math.pow(ux / 0.34, 2));
        const backUnderGluteLobe = Math.exp(-Math.pow((ux - 0.54) / 0.42, 2));
        const yBotGlute = (-0.365 - 0.008 * Math.min(1.4, gProj)) * L.pelvisH;
        const yBotSide = -0.340 * L.pelvisH;
        const yBotPerineum = -0.250 * L.pelvisH;
        const yBotBack = _lerp(_lerp(yBotSide, yBotGlute, backUnderGluteLobe), yBotPerineum, backPerinealArch);

        const frontPubicArch = Math.exp(-Math.pow(ux / 0.28, 2));
        const yBotFront = _lerp(-0.360 * L.pelvisH, -0.315 * L.pelvisH, frontPubicArch) + _smoothstep(0.24, 0.78, ux) * 0.012 * (L.pelvisH / 0.198);
        const yBot = _lerp(yBotBack, yBotFront, fbBlend);

        // 2. CONTINUOUS WIDTH PROFILE (flush outer-thigh -> trochanter -> smooth iliac S-curve -> waist)
        const rxBotMedial = 0.024 * s.hipWidth;
        const rxBotSeat = thighOuterX * 0.92;
        const rxBot = _lerp(rxBotMedial, rxBotSeat, _smoothstep(0.16, 0.74, ux));
        const mediusHighLift = _smoothstep(0.22, 0.56, v) * (1.0 - _smoothstep(0.62, 0.96, v)) * _smoothstep(0.15, -0.45, cosT) * (0.0030 * gSpread);
        const vHip = 0.28;
        const rx = (v < vHip
            ? _lerp(rxBot, hipCrownR, _smoothstep(0.0, vHip, v))
            : _lerp(hipCrownR, waistRx, _smoothstep(vHip, 1.0, v))) + mediusHighLift;

        // 3. FRONT PELVIS & INGUINAL CONTOUR
        const botTaperF = _smoothstep(0.0, 0.28, v);
        const topMatchF = _smoothstep(0.54, 1.0, v);
        const iliacFrontPad = _smoothstep(0.04, 0.18, v) * _smoothstep(0.48, 0.22, v) * Math.exp(-Math.pow((ux - 0.48) / 0.26, 2)) * 0.0046;
        const rzFront = _lerp(_lerp(0.048, 0.070, Math.pow(botTaperF, 0.56)), 0.0645, topMatchF) * depthScale + iliacFrontPad;
        const lowerBelly = frontMask * Math.exp(-Math.pow((v - 0.62) / 0.28, 2)) * Math.exp(-Math.pow(ux / 0.38, 2)) * 0.0018;
        const vLineCenter = 0.26 + Math.max(0, v - 0.24) * 0.72;
        const inguinalFurrow = frontMask * _smoothstep(0.18, 0.48, v) * _smoothstep(0.94, 0.60, v) * Math.exp(-Math.pow((ux - vLineCenter) / 0.115, 2)) * (0.0012 + 0.0016 * s.abDefinition);


        // 4. BALANCED DUAL-LOBE GLUTES (no flat bread-loaf plateau, no sharp razor cleft)
        const uV = _clamp(v / vGluteEnd, 0, 1);
        const latTiltT = _smoothstep(_degToRad(36), _degToRad(95), phiBack);

        // Peak sits low enough to avoid a flat tabletop shelf at the waist
        const vPeak = 0.40 + 0.04 * latTiltT;
        const wVTop = Math.max(0.26, (1.0 - vPeak) * 1.35);
        const wVBot = Math.max(0.24, vPeak * 1.25);

        // Distinct cheeks with a gentle medial roll (no aggressive flat bridge)
        const dPhi = phiBack < phiCenterBase
            ? (phiCenterBase - phiBack) / wPhiMed
            : (phiBack - phiCenterBase) / wPhiLat;
        const dV = uV >= vPeak ? (uV - vPeak) / wVTop : (vPeak - uV) / wVBot;
        const rc = Math.hypot(dPhi, dV);

        // Smooth rounded dome (not flat-topped like low-exp polynomial)
        const radialDome = Math.exp(-rc * rc * 1.55);

        const mediusShelf = _smoothstep(0.45, 0.86, uV) * (1.0 - _smoothstep(0.86, 1.0, uV)) *
            _smoothstep(_degToRad(18), _degToRad(62), phiBack) *
            (1.0 - _smoothstep(_degToRad(75), _degToRad(115), phiBack)) * 0.14;

        // Clean, soft U-shaped cleft (no sharp slit, no flattened pancake)
        const cleftW = _degToRad(11.5);
        const cleftV = _smoothstep(0.05, 0.24, uV) * (1.0 - _smoothstep(0.72, 0.96, uV));
        const seamKiss = Math.exp(-Math.pow(phiBack / cleftW, 1.8));
        const cheekMod = 1.0 - cleftV * 0.42 * seamKiss;

        const upperLumbarFade = 1.0 - _smoothstep(0.72, 0.98, v);
        const projAmp = (0.010 + 0.022 * gProj) * gluteFirm;
        const gluteProjZ = backMask * upperLumbarFade * radialDome * (mediusShelf + 1.0) * cheekMod * projAmp;

        // Gentle upward arc on the underside so it doesn't cut straight across horizontally
        const foldLatFade = 1.0 - _smoothstep(_degToRad(46), _degToRad(82), phiBack);
        const gluteCupY = -backMask * Math.sin(_clamp(uV / 0.45, 0, 1) * Math.PI) *
            (1.0 - seamKiss * 0.85) * foldLatFade * (0.0022 + 0.0022 * Math.min(1.45, gProj));

        // Leave X unpinched so the midline doesn't collapse into a wall
        const x = sinT * rx;
        const y = _lerp(yBot, yTop, v) + gluteCupY;

        let z;
        if (cosT >= 0) {
            z = cosT * rzFront + lowerBelly - inguinalFurrow;
        } else {
            const hamLobe = Math.exp(-Math.pow((ux - 0.48) / 0.38, 2));
            const rzBotCore = _lerp(0.048 * depthScale, (0.076 * (0.40 + 0.60 * s.legWidth) + 0.003 * gluteHamScale), hamLobe);
            const rzMidCore = 0.066 * depthScale;
            const rzTopCore = 0.0645 * depthScale;
            const rzCore = v < 0.44
                ? _lerp(rzBotCore, rzMidCore, Math.pow(_smoothstep(0.0, 0.44, v), 0.70))
                : _lerp(rzMidCore, rzTopCore, _smoothstep(0.44, 1.0, v));

            // Softer lumbar blend to remove the flat top ledge
            const lumbarW = Math.pow(_smoothstep(0.50, 1.0, v), 1.65);
            const lumbarArchZ = lumbarW * (Math.exp(-Math.pow(ux / 0.66, 2)) * 0.0112 + Math.exp(-Math.pow(ux / 0.18, 2)) * 0.0020);
            z = -sqrtOneMinusUx2 * rzCore - gluteProjZ + lumbarArchZ;
        }
        return { x, y, z };
    });

    const posAttr = geom.getAttribute('position');
    const normAttr = geom.getAttribute('normal');
    const cols = uSegs + 1;
    const featPts = [];
    const pushFeat = (idx) => {
        featPts.push(
            posAttr.array[idx * 3] + normAttr.array[idx * 3] * 0.0018,
            posAttr.array[idx * 3 + 1] + normAttr.array[idx * 3 + 1] * 0.0018,
            posAttr.array[idx * 3 + 2] + normAttr.array[idx * 3 + 2] * 0.0018
        );
    };
    for (let iv = 0; iv < vSegs; iv++) {
        pushFeat(iv * cols); pushFeat((iv + 1) * cols);
        pushFeat(iv * cols + 48); pushFeat((iv + 1) * cols + 48);
    }
    [4, 24, 50].forEach(iv => {
        for (let iu = 0; iu < uSegs; iu++) { pushFeat(iv * cols + iu); pushFeat(iv * cols + iu + 1); }
    });
    geom.userData.featureLoopEdges = new Float32Array(featPts);
    return geom;
}

// PART 2 (PASS 6): ATHLETIC MIDRIFF — MATCHED 0.0112m LUMBAR S-CURVE & FLUSH CHEST/PELVIS SEAMS
export function buildFemaleMannequinWaistBallGeometry(THREE, struct = FEMALE_STRUCT_DEFAULTS) {
    const s = { ...FEMALE_STRUCT_DEFAULTS, ...(struct || {}) };
    const L = getFemaleSegmentLengths(s);
    const domeH = L.torsoH * 0.34;
    const rxTop = 0.098 * s.waistTaper;
    const rxMid = 0.098 * s.waistTaper;
    const rxBot = 0.098 * s.waistTaper;
    const rzBase = 0.0645 * (s.bodyDepth / 0.60);

    return _buildParametricShellGeometry(THREE, 64, 32, (theta, v) => {
        const sinT = Math.sin(theta), cosT = Math.cos(theta), absSin = Math.abs(sinT);
        const front = _smoothstep(0.05, 0.45, cosT);
        const back = _smoothstep(0.05, 0.45, -cosT);
        const upperTuck = Math.pow(_smoothstep(0.84, 1.0, v), 1.6) * 0.0030;
        const rx = (v < 0.46
            ? _lerp(rxBot, rxMid, _smoothstep(0.0, 0.46, v))
            : _lerp(rxMid, rxTop, _smoothstep(0.46, 0.80, v))) - upperTuck;

        const abTone = s.abDefinition;
        const rectusPanel = front * _smoothstep(0.42, 0.16, absSin) * 0.0016 * abTone;
        const semilunaris = front * Math.exp(-Math.pow((absSin - 0.36) / 0.115, 2)) * 0.0020 * abTone;
        const lineaAlba = front * _smoothstep(0.35, 0.95, v) * Math.exp(-Math.pow(absSin / 0.090, 2)) * 0.0013 * abTone;
        const navel = front * Math.exp(-Math.pow((v - 0.34) / 0.088, 2)) * Math.exp(-Math.pow(absSin / 0.078, 2)) * (0.0014 + 0.0015 * abTone);
        const obliqueFlank = Math.pow(absSin, 2.2) * Math.sin(v * Math.PI) * 0.0022 * _smoothstep(0.46, 0.64, v);

        // Matched lumbar lordosis (0.0112m at v=0.435 matching pelvis top rim, fading to 0 by v=0.66)
        const lumbarBroad = _smoothstep(0.14, 0.435, v) * (1.0 - _smoothstep(0.46, 0.66, v));
        const spinalFurrow = Math.exp(-Math.pow(absSin / 0.18, 2)) * _lerp(0.0020, 0.0016, _smoothstep(0.44, 0.72, v));
        const lumbarLordosis = back * (lumbarBroad * Math.exp(-Math.pow(absSin / 0.66, 2)) * 0.0112 + spinalFurrow);

        return {
            x: sinT * (rx + obliqueFlank),
            y: -L.torsoH * 0.085 + v * domeH,
            z: cosT * (rzBase - upperTuck) + rectusPanel - semilunaris - lineaAlba - navel + lumbarLordosis
        };
    });
}

// PART 4: SLENDER FEMININE CERVICAL NECK WITH TRAPEZIUS COLLAR & SCM CONTOUR
export function buildFemaleMannequinNeckGeometry(THREE, struct = FEMALE_STRUCT_DEFAULTS) {
    const s = { ...FEMALE_STRUCT_DEFAULTS, ...(struct || {}) };
    const L = getFemaleSegmentLengths(s);
    const yBottom = -0.024;
    const neckSpan = L.neckH * 1.48;

    return _buildParametricShellGeometry(THREE, 48, 24, (theta, v) => {
        const sinT = Math.sin(theta), cosT = Math.cos(theta), absSin = Math.abs(sinT);
        const frontMask = _smoothstep(0.05, 0.48, cosT);
        const baseFlare = Math.pow(1.0 - _smoothstep(0.0, 0.38, v), 1.5);
        const rx = (_lerp(0.0385, 0.0355, _smoothstep(0.2, 0.85, v)) + baseFlare * 0.0085) * s.headScale;
        const rz = (_lerp(0.0380, 0.0355, _smoothstep(0.2, 0.85, v)) + baseFlare * 0.0065) * s.headScale;
        const scmV = 0.10 + v * 0.42;
        const scmRidge = frontMask * Math.exp(-Math.pow((absSin - scmV) / 0.14, 2)) * (1.0 - v * 0.35) * 0.0011;
        const throatHollow = frontMask * _smoothstep(0.45, 0.0, v) * Math.exp(-Math.pow(absSin / 0.16, 2)) * 0.0013;
        const forwardLeanZ = v * 0.0065 * s.headScale;
        return { x: sinT * rx, y: yBottom + v * neckSpan, z: cosT * rz + forwardLeanZ + scmRidge - throatHollow };
    });
}

// PART 5: FEMININE HEART / V-LINE OVAL FACE, ALMOND EYES, SLENDER NOSE & CUPID'S-BOW LIPS
export function buildFemaleSculptedHeadGeometry(THREE, struct = FEMALE_STRUCT_DEFAULTS) {
    const s = { ...FEMALE_STRUCT_DEFAULTS, ...(struct || {}) };
    const L = getFemaleSegmentLengths(s);
    const headH = L.headH;
    const rxBase = 0.0725 * s.headScale * s.craniumWidth;
    const rzBase = 0.093 * s.headScale;

    return _buildParametricShellGeometry(THREE, 84, 68, (theta, v) => {
        const sinT = Math.sin(theta), cosT = Math.cos(theta), absSin = Math.abs(sinT);
        const frontMask = _smoothstep(0.10, 0.46, cosT);
        const jawBaseW = 0.50 + 0.18 * s.jawTaper;
        let widthEnv;
        if (v > 0.60) {
            const t = (v - 0.60) / 0.40;
            widthEnv = Math.sqrt(Math.max(0.001, 1.0 - t * t));
        } else if (v > 0.42) {
            widthEnv = _lerp(0.95, 1.0, _smoothstep(0.42, 0.60, v));
        } else if (v > 0.18) {
            widthEnv = _lerp(jawBaseW, 0.95, Math.pow(_smoothstep(0.18, 0.42, v), 0.82));
        } else {
            widthEnv = jawBaseW * Math.pow(Math.max(0.001, v / 0.18), 0.68);
        }
        const vLineFrontTaper = frontMask * _smoothstep(0.40, 0.10, v) * Math.pow(absSin, 1.6) * 0.0048;
        const templeFlat = Math.exp(-Math.pow((v - 0.64) / 0.19, 2)) * Math.pow(absSin, 3.0) * 0.0075;

        let zFrontEnv;
        if (v > 0.73) zFrontEnv = 0.88 * Math.sqrt(Math.max(0.001, 1.0 - Math.pow((v - 0.73) / 0.27, 2)));
        else if (v > 0.11) zFrontEnv = _lerp(0.80, 0.88, Math.pow((v - 0.11) / 0.62, 0.92));
        else zFrontEnv = 0.80 * Math.pow(Math.max(0.001, v / 0.11), 0.56);

        let zBackEnv;
        if (v > 0.58) zBackEnv = 0.96 * Math.sqrt(Math.max(0.001, 1.0 - Math.pow((v - 0.58) / 0.42, 2)));
        else if (v > 0.26) zBackEnv = _lerp(0.46, 0.96, Math.pow(_smoothstep(0.26, 0.58, v), 0.78));
        else zBackEnv = 0.46 * Math.pow(Math.max(0.001, v / 0.26), 0.65);

        const baseZ = cosT * rzBase * (cosT >= 0 ? zFrontEnv : zBackEnv);
        const browV = 0.618 + absSin * (0.018 + s.browTilt * 0.02);
        const browShelf = frontMask * Math.exp(-Math.pow((v - browV) / 0.034, 2)) * Math.exp(-Math.pow((absSin - 0.22) / 0.34, 2)) * (0.0014 + 0.0042 * s.browRidge);
        const nasionIndent = frontMask * Math.exp(-Math.pow((v - 0.580) / 0.024, 2)) * Math.exp(-Math.pow(absSin / 0.12, 2)) * 0.0026;
        const eyeTiltV = 0.546 + (absSin - 0.27) * 0.045;
        const eyeSocket = frontMask * Math.exp(-Math.pow((v - eyeTiltV) / 0.044, 2)) * Math.exp(-Math.pow((absSin - 0.275) / 0.165, 2)) * (0.0038 + 0.0038 * s.browRidge);
        const eyeballMound = frontMask * Math.exp(-Math.pow((v - eyeTiltV) / 0.026, 2)) * Math.exp(-Math.pow((absSin - 0.272) / 0.115, 2)) * 0.0030;
        const upperLidRim = frontMask * Math.exp(-Math.pow((v - (eyeTiltV + 0.015)) / 0.011, 2)) * Math.exp(-Math.pow((absSin - 0.275) / 0.125, 2)) * 0.0016;
        const cheekArch = frontMask * Math.exp(-Math.pow((v - 0.455 + s.smile * 0.018) / 0.095, 2)) * Math.exp(-Math.pow((absSin - 0.42) / 0.26, 2)) * (0.0026 + 0.0052 * s.cheekbones);
        const cheekApple = frontMask * Math.exp(-Math.pow((v - 0.435 + s.smile * 0.015) / 0.092, 2)) * Math.exp(-Math.pow((absSin - 0.25) / 0.20, 2)) * (0.0018 + 0.0020 * s.cheekbones);

        let noseProfile = 0;
        if (v > 0.395 && v < 0.590) {
            const bridgeRamp = v >= 0.436 ? _smoothstep(0.590, 0.436, v) : _smoothstep(0.398, 0.436, v);
            const bridgeW = _lerp(0.068, 0.082, _smoothstep(0.56, 0.43, v));
            const dorsum = bridgeRamp * Math.exp(-Math.pow(absSin / bridgeW, 2)) * (0.0054 + 0.0105 * s.noseProj);
            const tipButton = Math.exp(-Math.pow((v - 0.438) / 0.034, 2)) * Math.exp(-Math.pow(absSin / 0.082, 2)) * (0.0014 + 0.0020 * s.noseProj);
            const alarWing = Math.exp(-Math.pow((v - 0.424) / 0.030, 2)) * Math.exp(-Math.pow((absSin - 0.092) / 0.052, 2)) * (0.0012 + 0.0014 * s.noseProj);
            noseProfile = dorsum + tipButton + alarWing;
        }
        const philtrumIndent = frontMask * Math.exp(-Math.pow((v - 0.372) / 0.032, 2)) * Math.exp(-Math.pow(absSin / 0.068, 2)) * 0.0012;
        const smileCornerLift = Math.pow(_clamp(absSin / 0.18, 0, 1), 2.0) * s.smile * 0.012;
        const cupidsBowArch = Math.exp(-Math.pow((absSin - 0.052) / 0.038, 2)) * 0.004 - Math.exp(-Math.pow(absSin / 0.024, 2)) * 0.003;
        const upperLip = frontMask * Math.exp(-Math.pow((v - (0.330 + cupidsBowArch + smileCornerLift)) / 0.018, 2)) * Math.exp(-Math.pow(absSin / 0.165, 2)) * 0.0058;
        const mouthCrease = frontMask * Math.exp(-Math.pow((v - (0.305 + smileCornerLift)) / 0.009, 2)) * Math.exp(-Math.pow(absSin / 0.175, 2)) * 0.0030;
        const mouthCornerDimple = frontMask * Math.exp(-Math.pow((v - (0.308 + smileCornerLift)) / 0.018, 2)) * Math.exp(-Math.pow((absSin - 0.185) / 0.036, 2)) * 0.0016;
        const lowerLip = frontMask * Math.exp(-Math.pow((v - (0.278 + smileCornerLift * 0.5)) / 0.020, 2)) * Math.exp(-Math.pow(absSin / 0.148, 2)) * 0.0060;
        const mentoFold = frontMask * Math.exp(-Math.pow((v - 0.228) / 0.022, 2)) * Math.exp(-Math.pow(absSin / 0.17, 2)) * 0.0026;
        const chin = frontMask * Math.exp(-Math.pow((v - 0.146) / 0.044, 2)) * Math.exp(-Math.pow(absSin / 0.155, 2)) * (0.0028 + 0.0062 * s.chinBoss);
        const jawShiftY = (v < 0.22) ? -s.jawDrop * 0.018 * (1 - v / 0.22) : 0;
        const rx = Math.max(0.002, rxBase * widthEnv - templeFlat - vLineFrontTaper);

        return {
            x: sinT * rx,
            y: -0.016 + v * headH + jawShiftY,
            z: baseZ + frontMask * (
                browShelf - nasionIndent - eyeSocket + eyeballMound + upperLidRim
                + cheekArch + cheekApple + noseProfile - philtrumIndent
                + upperLip - mouthCrease - mouthCornerDimple + lowerLip - mentoFold + chin
            ) + 0.006
        };
    });
}

export function createFemaleSculptedEar(THREE, sideSign, mat, struct = FEMALE_STRUCT_DEFAULTS) {
    const s = { ...FEMALE_STRUCT_DEFAULTS, ...(struct || {}) };
    const L = getFemaleSegmentLengths(s);
    const g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.017 * s.headScale, 16, 12), mat);
    shell.scale.set(0.28, 1.48, 0.84);
    shell.castShadow = true;
    g.add(shell);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0145 * s.headScale, 0.0035 * s.headScale, 10, 20), mat);
    rim.scale.set(0.74, 1.38, 0.50);
    rim.rotation.y = Math.PI / 2;
    rim.position.x = sideSign * 0.0025 * s.headScale;
    g.add(rim);
    g.position.set(sideSign * 0.066 * s.headScale * s.craniumWidth, -0.016 + L.headH * 0.48, -0.010 * s.headScale);
    g.rotation.y = -sideSign * 0.26;
    g.rotation.z = sideSign * 0.10;
    return g;
}

// PART 7 (PASS 6): SCULPTED LIMB SEGMENTS — TONED HAMSTRING CONTRAST & SEAMLESS OUTER-THIGH ARC
export function buildFemaleLimbGeometry(THREE, kind, length, sideSign, struct = FEMALE_STRUCT_DEFAULTS) {
    const s = { ...FEMALE_STRUCT_DEFAULTS, ...(struct || {}) };
    const isArm = (kind === 'upperArm' || kind === 'forearm');
    const isThigh = (kind === 'thigh');
    const wMul = isArm ? s.armWidth : s.legWidth;
    const padTop = isArm ? (kind === 'upperArm' ? 0.004 : 0.010) : (isThigh ? -0.056 : 0.018);
    const padBot = isArm ? 0.010 : 0.018;
    const effLen = Math.max(0.08, length - padTop - padBot);

    const gRaw = _clamp(s.gluteMass, 0.15, 4.0);
    const gBase = Math.pow(1.15, 0.80);
    const gProj = gRaw <= 1.15 ? Math.pow(gRaw, 0.80) : gBase + 1.35 * Math.tanh((gRaw - 1.15) * 0.45);
    const gSpread = Math.pow(Math.min(2.2, gRaw), 0.42);

    return _buildParametricShellGeometry(THREE, 48, 40, (theta, v) => {
        const sinT = Math.sin(theta), cosT = Math.cos(theta);
        const front = Math.max(0, cosT), back = Math.max(0, -cosT);
        const outerSide = Math.max(0, sideSign * sinT), innerSide = Math.max(0, -sideSign * sinT);
        const endCap = isThigh
            ? (v > 0.74
                ? _lerp(Math.pow(Math.sin(0.74 * Math.PI), 0.12), Math.pow(Math.sin(_clamp(v, 0.90, 0.985) * Math.PI), 0.07), _smoothstep(0.86, 0.985, v))
                : Math.pow(Math.sin(_clamp(v, 0.02, 0.74) * Math.PI), 0.08))
            : Math.pow(Math.sin(_clamp(v, 0.03, 0.97) * Math.PI), 0.055);

        let rx, rz, shiftX = 0, shiftZ = 0;
        if (kind === 'upperArm') {
            const rTop = 0.045 * wMul, rBot = 0.033 * wMul;
            const deltoidCap = outerSide * Math.exp(-Math.pow((v - 0.84) / 0.22, 2)) * 0.0085 * wMul;
            const belly = Math.sin(v * Math.PI) * 0.005 * wMul;
            rx = (_lerp(rBot, rTop, v) + belly + deltoidCap) * endCap;
            rz = (_lerp(rBot, rTop, v) + belly) * 1.06 * endCap;
        } else if (kind === 'forearm') {
            const rTop = 0.036 * wMul, rBot = 0.025 * wMul;
            const swell = Math.exp(-Math.pow((v - 0.68) / 0.28, 2)) * 0.006 * wMul;
            rx = (_lerp(rBot, rTop, v) + swell) * endCap;
            rz = rx * 0.92;
        } else if (kind === 'thigh') {
            const rTop = 0.0815 * wMul * (0.94 + 0.06 * (s.hipWidth / 1.10));
            const rBot = 0.047 * wMul;
            const gluteHamScale = Math.max(0, gProj - 0.55);

            const quadSweep = front * Math.exp(-Math.pow((v - 0.46) / 0.34, 2)) * 0.0145 * wMul;
            const frontHipTuck = front * _smoothstep(0.72, 0.98, v) * (0.0080 * wMul);
            const vmoTeardrop = front * innerSide * Math.exp(-Math.pow((v - 0.22) / 0.20, 2)) * 0.0042 * wMul;

            // Smooth hamstring flowing seamlessly up into the rounded glute without pinching
            const hamBelly = Math.exp(-Math.pow((v - 0.56) / 0.34, 2)) * (0.0105 * wMul + 0.0028 * gluteHamScale);
            const backSocketTuck = _smoothstep(0.84, 0.99, v) * (0.005 * wMul);
            const ham = back * (hamBelly - backSocketTuck);

            const outerHipBlend = _smoothstep(0.64, 0.88, v) * (1.0 - _smoothstep(0.88, 0.99, v));
            const vastusLateralis = outerSide * (
                Math.exp(-Math.pow((v - 0.58) / 0.36, 2)) * 0.0125 * wMul * (s.hipWidth / 1.06)
                + outerHipBlend * (0.0040 * Math.max(0, gSpread - 0.78))
            );
            const innerAdductor = innerSide * Math.exp(-Math.pow((v - 0.64) / 0.34, 2)) * 0.0098 * wMul;
            const topCrown = 1.0 - Math.pow(_smoothstep(0.88, 1.0, v), 1.6) * 0.10;

            rx = (_lerp(rBot, rTop, Math.pow(v, 0.64)) + vastusLateralis + innerAdductor + vmoTeardrop) * endCap * topCrown;
            rz = Math.max(0.025, (_lerp(rBot * 1.02, rTop * 1.01, Math.pow(v, 0.66)) + quadSweep - frontHipTuck + ham) * endCap * topCrown);
            shiftX = sideSign * (outerHipBlend * 0.0032 - (1 - v) * 0.005);
            shiftZ = Math.sin(v * Math.PI) * 0.0045;
        } else {
            const rTop = 0.048 * wMul, rBot = 0.028 * wMul;
            const gastroc = back * Math.exp(-Math.pow((v - 0.68) / 0.32, 2)) * 0.0135 * wMul;
            const sideCalf = Math.exp(-Math.pow((v - 0.66) / 0.32, 2)) * 0.0062 * wMul;
            rx = (_lerp(rBot, rTop, Math.pow(v, 0.75)) + sideCalf) * endCap;
            rz = (_lerp(rBot * 1.05, rTop * 1.04, Math.pow(v, 0.75)) + gastroc) * endCap;
            shiftZ = -Math.sin(v * Math.PI) * 0.006;
        }
        const y = -(padTop + (1 - v) * effLen);
        return { x: sinT * rx + shiftX, y, z: cosT * rz + shiftZ };
    });
}

export function buildFemaleSculptedHandGroup(THREE, sideSign, mat, struct = FEMALE_STRUCT_DEFAULTS) {
    const s = { ...FEMALE_STRUCT_DEFAULTS, ...(struct || {}) };
    const g = new THREE.Group();
    const sc = 0.80 + 0.20 * s.armWidth;

    const palmMesh = new THREE.Mesh(new THREE.SphereGeometry(0.030 * sc, 16, 14), mat);
    palmMesh.scale.set(0.42, 1.38, 0.88);
    palmMesh.position.set(0, -0.044 * sc, 0.004 * sc);
    palmMesh.castShadow = true;
    g.add(palmMesh);

    const mittenMesh = new THREE.Mesh(new THREE.SphereGeometry(0.026 * sc, 16, 14), mat);
    mittenMesh.scale.set(0.32, 1.55, 0.78);
    mittenMesh.position.set(-sideSign * 0.005 * sc, -0.098 * sc, 0.006 * sc);
    mittenMesh.rotation.z = -sideSign * 0.10;
    mittenMesh.castShadow = true;
    g.add(mittenMesh);

    const thumbMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0065 * sc, 0.009 * sc, 0.044 * sc, 12), mat);
    thumbMesh.position.set(-sideSign * 0.005 * sc, -0.054 * sc, 0.028 * sc);
    thumbMesh.rotation.x = 0.46;
    thumbMesh.rotation.z = -sideSign * 0.22;
    thumbMesh.castShadow = true;
    g.add(thumbMesh);

    return { group: g, palmMesh, mittenMesh, thumbMesh };
}

export function buildFemaleSculptedFootGeometry(THREE) {
    return _buildParametricShellGeometry(THREE, 32, 22, (theta, v) => {
        const sinT = Math.sin(theta), cosT = Math.cos(theta);
        const dome = Math.sin(_clamp(v, 0.015, 0.985) * Math.PI);
        const length = 0.215;
        const zPos = -0.056 + v * length;
        const widthProfile = _lerp(0.028, 0.039, Math.sin(v * Math.PI * 0.72));
        const rx = widthProfile * Math.pow(dome, 0.30);
        const archHeight = _lerp(0.056, 0.020, Math.pow(v, 0.78)) * Math.pow(dome, 0.28);
        const yBottom = -0.062;
        const yVal = cosT >= 0 ? yBottom + cosT * archHeight : yBottom + cosT * 0.004;
        return { x: sinT * rx, y: yVal, z: zPos };
    });
}

export function createFemaleBallJoint(THREE, radius, jointMat, slotMat, accentMat, brassMat) {
    const g = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 16), jointMat);
    ball.castShadow = true;
    ball.receiveShadow = true;
    g.add(ball);

    const slotRing = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.015, radius * 1.015, radius * 0.22, 20), slotMat);
    slotRing.rotation.z = Math.PI / 2;
    g.add(slotRing);

    const accentBand = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.012, Math.max(0.0018, radius * 0.045), 8, 24), accentMat);
    accentBand.rotation.y = Math.PI / 2;
    g.add(accentBand);

    const pin = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, radius * 2.02, 10), brassMat);
    pin.rotation.x = Math.PI / 2;
    g.add(pin);
    return g;
}

export function createFemaleSculptMaterials(THREE, baseMats = null) {
    const carbonTex = _createCarbonTexture(THREE);
    const beechTex = _createBeechwoodTexture(THREE);
    const body = new THREE.MeshStandardMaterial({
        map: carbonTex,
        color: 0xaab6cc,
        roughness: 0.56,
        metalness: 0.12
    });
    const joint = new THREE.MeshStandardMaterial({ color: 0x22293a, roughness: 0.48, metalness: 0.16 });
    const slot = new THREE.MeshStandardMaterial({ color: 0x0b101c, roughness: 0.72, metalness: 0.18 });
    const accent = new THREE.MeshBasicMaterial({ color: 0x22e8ff, transparent: true, opacity: 0.84 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.28, metalness: 0.84 });
    return { body, joint, slot, accent, brass, carbonTex, beechTex, baseMats, mode: 'carbonMode' };
}

export function applyFemaleShaderMode(THREE, femMats, mode = 'carbonMode') {
    if (!femMats || !femMats.body) return mode;
    femMats.mode = mode;
    const b = femMats.body;
    const j = femMats.joint;
    femMats.accent.opacity = (mode === 'carbonMode' || mode === 'neonSlate' || mode === 'holoWire') ? 0.84 : 0.0;

    if (mode === 'neonSlate') {
        b.map = null; b.color.setHex(0x3a4358); b.roughness = 0.40; b.metalness = 0.16;
        j.map = null; j.color.setHex(0x262e40);
    } else if (mode === 'woodMannequin') {
        b.map = femMats.beechTex; b.color.setHex(0xebd2b0); b.roughness = 0.52; b.metalness = 0.04;
        j.map = femMats.beechTex; j.color.setHex(0xdcb98f);
    } else if (mode === 'holoWire') {
        b.map = null; b.color.setHex(0x092438); b.roughness = 0.25; b.metalness = 0.45;
        j.map = null; j.color.setHex(0x00f5ff);
    } else if (mode === 'pureClay') {
        b.map = null; b.color.setHex(0xd6d9e0); b.roughness = 0.68; b.metalness = 0.02;
        j.map = null; j.color.setHex(0xb8bec9);
    } else if (mode === 'redWax') {
        b.map = null; b.color.setHex(0x8e3a32); b.roughness = 0.34; b.metalness = 0.08;
        j.map = null; j.color.setHex(0x6b2822);
    } else if (mode === 'palette' && femMats.baseMats?.primary) {
        const pCol = femMats.baseMats.primary.color?.getHex?.() ?? 0x29a3e8;
        b.map = femMats.baseMats.primary.map || null;
        b.color.setHex(pCol); b.roughness = 0.42; b.metalness = 0.12;
        j.map = null; j.color.setHex(femMats.baseMats.dark?.color?.getHex?.() ?? 0x1e293b);
    } else {
        b.map = femMats.carbonTex; b.color.setHex(0xaab6cc); b.roughness = 0.56; b.metalness = 0.12;
        j.map = null; j.color.setHex(0x22293a);
    }
    b.needsUpdate = true;
    j.needsUpdate = true;
    return mode;
}

function _makeFemaleWireOverlay(THREE, geom, visible = false) {
    if (!geom?.userData?.quadLoopEdges) return null;
    const grp = new THREE.Group();
    const baseGeo = new THREE.BufferGeometry();
    baseGeo.setAttribute('position', new THREE.BufferAttribute(geom.userData.quadLoopEdges, 3));
    grp.add(new THREE.LineSegments(
        baseGeo,
        new THREE.LineBasicMaterial({ color: 0x00f5ff, transparent: true, opacity: 0.42, depthWrite: false })
    ));
    if (geom.userData.featureLoopEdges) {
        const featGeo = new THREE.BufferGeometry();
        featGeo.setAttribute('position', new THREE.BufferAttribute(geom.userData.featureLoopEdges, 3));
        grp.add(new THREE.LineSegments(
            featGeo,
            new THREE.LineBasicMaterial({ color: 0xff1ea6, transparent: true, opacity: 0.88, depthWrite: false })
        ));
    }
    grp.visible = Boolean(visible);
    grp.userData.isFemaleWireOverlay = true;
    return grp;
}

export function mountFemaleMannequinToRig(THREE, rig, opts = {}) {
    if (!THREE || !rig) return rig;
    const s = { ...FEMALE_STRUCT_DEFAULTS, ...(opts.femaleStruct || {}) };
    rig.femaleStruct = s;
    rig.isFemaleMannequin = true;
    rig.bodyFrame = 'female';
    rig.kinematicsMetrics = computeFemaleKinematicsMetrics(s);

    const mats = rig.materials;
    const femMats = createFemaleSculptMaterials(THREE, mats);
    applyFemaleShaderMode(THREE, femMats, opts.femaleShaderMode || 'carbonMode');
    rig.femaleMaterials = femMats;
    rig.femaleWireOverlays = [];
    rig._femaleLoopsVisible = Boolean(opts.femaleLoopsVisible);

    const L = getFemaleSegmentLengths(s);
    const km = rig.kinematicsMetrics;

    // 1. Pelvis & 4 Spine Segments (aligned 1:1 with KineWrap spineGroup pivot at L.pelvisH * 0.49)
    rig.root.add(rig.pelvis);
    const pelvisGeo = buildFemaleMannequinPelvisGeometry(THREE, s);
    const pelvisBox = new THREE.Mesh(pelvisGeo, femMats.body);
    pelvisBox.castShadow = true; pelvisBox.receiveShadow = true;
    pelvisBox.userData.skipRemesh = true;
    rig.pelvis.add(pelvisBox);

    rig.tailbone.position.set(0, L.pelvisH * 0.49, 0);
    rig.pelvis.add(rig.tailbone);

    let parentNode = rig.tailbone;
    for (let i = 0; i < 4; i++) {
        const seg = new THREE.Group();
        seg.position.set(0, 0, 0);
        parentNode.add(seg);
        rig.spineSegs.push(seg);
        parentNode = seg;
    }
    rig.spine = rig.spineSegs[0];

    const waistGeo = buildFemaleMannequinWaistBallGeometry(THREE, s);
    const waistBox = new THREE.Mesh(waistGeo, femMats.body);
    waistBox.castShadow = true; waistBox.receiveShadow = true;
    waistBox.userData.skipRemesh = true;
    rig.spineSegs[1].add(waistBox);

    // 2. Chest, Neck & Head (100% locked KineWrap chest/breasts & feminine V-line oval face)
    rig.chest.position.set(0, 0, 0);
    rig.chest.userData.kinematicsMetrics = km;
    if (rig.leftShoulderExo?.root) rig.leftShoulderExo.root.position.set(km.SHOULDER_HALF_WIDTH, km.SHOULDER_Y_LOCAL, km.SHOULDER_Z_LOCAL || 0);
    if (rig.rightShoulderExo?.root) rig.rightShoulderExo.root.position.set(-km.SHOULDER_HALF_WIDTH, km.SHOULDER_Y_LOCAL, km.SHOULDER_Z_LOCAL || 0);
    rig.spineSegs[3].add(rig.chest);
    const chestGeo = buildFemaleMannequinChestGeometry(THREE, s);
    const chestBox = new THREE.Mesh(chestGeo, femMats.body);
    chestBox.castShadow = true; chestBox.receiveShadow = true;
    chestBox.userData.skipRemesh = true;
    rig.chest.add(chestBox);

    rig.neck.position.set(0, L.torsoH * 0.98, 0);
    rig.chest.add(rig.neck);
    rig.neck.add(rig.neckPitchGroup);
    rig.neckPitchGroup.add(rig.neckRollGroup);
    const neckGeo = buildFemaleMannequinNeckGeometry(THREE, s);
    const neckShaft = new THREE.Mesh(neckGeo, femMats.body);
    neckShaft.castShadow = true; neckShaft.receiveShadow = true;
    neckShaft.userData.skipRemesh = true;
    rig.neckRollGroup.add(neckShaft);

    rig.head.position.set(0, L.neckH * 0.98, 0);
    rig.head.rotation.order = 'YXZ';
    rig.neckRollGroup.add(rig.head);
    const headGeo = buildFemaleSculptedHeadGeometry(THREE, s);
    const headBox = new THREE.Mesh(headGeo, femMats.body);
    headBox.castShadow = true; headBox.receiveShadow = true;
    headBox.userData.skipRemesh = true;
    const earL = createFemaleSculptedEar(THREE, 1, femMats.body, s);
    const earR = createFemaleSculptedEar(THREE, -1, femMats.body, s);
    earL.userData.skipRemesh = true; earR.userData.skipRemesh = true;
    rig.head.add(headBox, earL, earR);

    // 3. Articulated Legs (Pass 6 thigh-glute nest, gastroc calves, grounded wedge feet)
    const buildFemLeg = (isLeft) => {
        const sign = isLeft ? 1 : -1;
        const ringHex = isLeft ? 0x22d3ee : 0xf59e0b;
        const hipGroup = new THREE.Group();
        const shinGroup = new THREE.Group();
        const footGroup = new THREE.Group();
        rig.root.add(hipGroup, shinGroup, footGroup);

        const hipJoint = createFemaleBallJoint(THREE, 0.032 * s.legWidth, femMats.joint, femMats.slot, femMats.accent, femMats.brass);
        hipGroup.add(hipJoint);
        const thighGeo = buildFemaleLimbGeometry(THREE, 'thigh', L.thighL, sign, s);
        const thighMesh = new THREE.Mesh(thighGeo, femMats.body);
        thighMesh.castShadow = true; thighMesh.receiveShadow = true; thighMesh.userData.skipRemesh = true;
        hipGroup.add(thighMesh);

        const kneeJoint = createFemaleBallJoint(THREE, 0.036 * s.legWidth, femMats.joint, femMats.slot, femMats.accent, femMats.brass);
        shinGroup.add(kneeJoint);
        const shinGeo = buildFemaleLimbGeometry(THREE, 'calf', L.calfL, sign, s);
        const shinMesh = new THREE.Mesh(shinGeo, femMats.body);
        shinMesh.castShadow = true; shinMesh.receiveShadow = true; shinMesh.userData.skipRemesh = true;
        shinGroup.add(shinMesh);

        const sandalWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.033, 0.13, 10), mats.barbStrap || mats.leather);
        sandalWrap.position.y = -L.calfL * 0.76;
        sandalWrap.visible = false;
        shinGroup.add(sandalWrap);

        const ankleJoint = createFemaleBallJoint(THREE, 0.024 * s.legWidth, femMats.joint, femMats.slot, femMats.accent, femMats.brass);
        const footGeo = buildFemaleSculptedFootGeometry(THREE);
        const bootBody = new THREE.Mesh(footGeo, femMats.body);
        bootBody.castShadow = true; bootBody.receiveShadow = true; bootBody.userData.skipRemesh = true;
        footGroup.add(ankleJoint, bootBody);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.010, 8, 24), new THREE.MeshBasicMaterial({ color: ringHex, transparent: true, opacity: 0.9 }));
        ring.rotation.x = Math.PI * 0.5;
        rig.root.add(ring);
        return {
            hipGroup, shinGroup, footGroup, hipJoint, kneeJoint, ankleJoint,
            thighMesh, shinMesh, bootBody, sandalWrap, ring,
            defaultThighMat: femMats.body, defaultBootMat: femMats.body
        };
    };
    const lLeg = buildFemLeg(true), rLeg = buildFemLeg(false);
    rig.leftLeg = lLeg; rig.rightLeg = rLeg;
    rig.lHip = lLeg.hipGroup; rig.lShin = lLeg.shinGroup; rig.lFoot = lLeg.footGroup;
    rig.rHip = rLeg.hipGroup; rig.rShin = rLeg.shinGroup; rig.rFoot = rLeg.footGroup;


    // 4. Articulated Arms & Sculpted Tapered Hands
    const buildFemArm = (isLeft) => {
        const sign = isLeft ? 1 : -1;
        const shoulder = new THREE.Group();
        shoulder.position.set(sign * km.SHOULDER_HALF_WIDTH, km.SHOULDER_Y_LOCAL, km.SHOULDER_Z_LOCAL);
        rig.chest.add(shoulder);

        const sJoint = createFemaleBallJoint(THREE, 0.040 * s.armWidth, femMats.joint, femMats.slot, femMats.accent, femMats.brass);
        shoulder.add(sJoint);
        const upperGeo = buildFemaleLimbGeometry(THREE, 'upperArm', L.upperArmL, sign, s);
        const upper = new THREE.Mesh(upperGeo, femMats.body);
        upper.castShadow = true; upper.receiveShadow = true; upper.userData.skipRemesh = true;
        shoulder.add(upper);

        const elbow = new THREE.Group();
        elbow.position.y = -L.upperArmL;
        shoulder.add(elbow);
        const eJoint = createFemaleBallJoint(THREE, 0.027 * s.armWidth, femMats.joint, femMats.slot, femMats.accent, femMats.brass);
        const foreGeo = buildFemaleLimbGeometry(THREE, 'forearm', L.forearmL, sign, s);
        const forearm = new THREE.Mesh(foreGeo, femMats.body);
        forearm.castShadow = true; forearm.receiveShadow = true; forearm.userData.skipRemesh = true;

        const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.12, 10), mats.barbStrap || mats.leather);
        bracer.position.y = -L.forearmL * 0.65;
        bracer.visible = false;

        const hand = new THREE.Group();
        hand.position.set(0, -L.forearmL, 0);
        const wristJoint = createFemaleBallJoint(THREE, 0.017 * s.armWidth, femMats.joint, femMats.slot, femMats.accent, femMats.brass);
        const handParts = buildFemaleSculptedHandGroup(THREE, sign, femMats.body, s);
        handParts.palmMesh.userData.skipRemesh = true;
        handParts.mittenMesh.userData.skipRemesh = true;
        handParts.thumbMesh.userData.skipRemesh = true;
        hand.add(wristJoint, handParts.group);
        elbow.add(eJoint, forearm, bracer, hand);

        return {
            shoulder, elbow, wrist: hand, hand, sJoint, upper, eJoint, forearm, bracer, wristJoint,
            palmMesh: handParts.palmMesh, mittenMesh: handParts.mittenMesh, thumbMesh: handParts.thumbMesh,
            handGroup: handParts.group,
            defaultUpperMat: femMats.body, defaultForearmMat: femMats.body
        };
    };
    rig.leftArm = buildFemArm(true);
    rig.rightArm = buildFemArm(false);

    // 5. Compatible Head/Gear Slots (scaled cleanly for female frame, hidden by default)
    const strawHatGroup = new THREE.Group();
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.115, 20), mats.leather);
    hatCone.position.set(0, 0.215, 0);
    const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.010, 8, 24), mats.trim);
    hatRim.rotation.x = Math.PI / 2; hatRim.position.set(0, 0.165, 0);
    strawHatGroup.add(hatCone, hatRim); strawHatGroup.visible = false;
    rig.head.add(strawHatGroup);

    const ashHoodGroup = new THREE.Group();
    const hoodCowl = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.215, 0.205), mats.cloth);
    hoodCowl.position.set(0, 0.098, -0.006);
    ashHoodGroup.add(hoodCowl); ashHoodGroup.visible = false;
    rig.head.add(ashHoodGroup);

    const topknotGroup = new THREE.Group();
    const bunTie = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, 0.018, 8), mats.primary);
    bunTie.position.set(0, 0.205, -0.02);
    const topBun = new THREE.Mesh(new THREE.DodecahedronGeometry(0.038, 0), mats.dark);
    topBun.position.set(0, 0.232, -0.028);
    topknotGroup.add(bunTie, topBun); topknotGroup.visible = false;
    rig.head.add(topknotGroup);

    const dustcoatTails = new THREE.Group();
    [-1, 1].forEach((side) => {
        const coatFlap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.022), mats.cloth);
        coatFlap.position.set(side * 0.11, -0.14, -0.13); coatFlap.rotation.x = 0.14; coatFlap.rotation.z = side * -0.08;
        dustcoatTails.add(coatFlap);
    });
    dustcoatTails.visible = false;
    rig.pelvis.add(dustcoatTails);

    const thiefPackGroup = new THREE.Group();
    const thiefBag = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.27, 0.11), mats.dark);
    thiefBag.position.set(0, 0.26, -0.16);
    thiefPackGroup.add(thiefBag); thiefPackGroup.visible = false;
    rig.chest.add(thiefPackGroup);

    const traderPackGroup = new THREE.Group();
    const woodFrame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.15), mats.leather);
    woodFrame.position.set(0, 0.28, -0.18);
    traderPackGroup.add(woodFrame); traderPackGroup.visible = false;
    rig.chest.add(traderPackGroup);

    const barbarianHarnessGroup = new THREE.Group();
    for (const side of [-1, 1]) {
        const strapF = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.22, 0.012), mats.barbStrap || mats.leather);
        strapF.position.set(0, 0.27, 0.088); strapF.rotation.z = side * 0.62;
        const strapB = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.22, 0.012), mats.barbStrap || mats.leather);
        strapB.position.set(0, 0.27, -0.088); strapB.rotation.z = side * -0.62;
        barbarianHarnessGroup.add(strapF, strapB);
    }
    barbarianHarnessGroup.visible = false;
    rig.chest.add(barbarianHarnessGroup);

    const barbarianLoinclothGroup = new THREE.Group();
    const waistBelt = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.036, 0.145), mats.barbStrap || mats.leather);
    waistBelt.position.set(0, 0.095, 0);
    const frontPelt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.20, 0.015), mats.barbPelt || mats.cloth);
    frontPelt.position.set(0, -0.03, 0.088); frontPelt.rotation.x = -0.14;
    const backPelt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.015), mats.barbPelt || mats.cloth);
    backPelt.position.set(0, -0.04, -0.096); backPelt.rotation.x = 0.14;
    barbarianLoinclothGroup.add(waistBelt, frontPelt, backPelt);
    barbarianLoinclothGroup.visible = false;
    rig.pelvis.add(barbarianLoinclothGroup);

    const barbarianHairGroup = new THREE.Group();
    const browCord = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.018, 0.175), mats.barbStrap || mats.leather);
    browCord.position.set(0, 0.145, 0.002);
    barbarianHairGroup.add(browCord); barbarianHairGroup.visible = false;
    rig.head.add(barbarianHairGroup);

    rig.gearMeshes = {
        strawHatGroup, ashHoodGroup, topknotGroup,
        dustcoatTails, thiefPackGroup, traderPackGroup,
        barbarianHarnessGroup, barbarianLoinclothGroup, barbarianHairGroup,
        tassets: [], legPlates: []
    };

    rig.bodyMeshes = {
        pelvisBox, waistBox, chestBox, neckShaft, headBox, earL, earR,
        lLeg, rLeg, lArm: rig.leftArm, rArm: rig.rightArm
    };

    const syncWireOverlays = () => {
        for (const w of rig.femaleWireOverlays) {
            if (w?.parent) w.parent.remove(w);
        }
        rig.femaleWireOverlays = [];
        const pairs = [
            [rig.pelvis, pelvisBox.geometry],
            [rig.spineSegs[1], waistBox.geometry],
            [rig.chest, chestBox.geometry],
            [rig.neckRollGroup, neckShaft.geometry],
            [rig.head, headBox.geometry],
            [lLeg.hipGroup, lLeg.thighMesh.geometry],
            [rLeg.hipGroup, rLeg.thighMesh.geometry],
            [lLeg.shinGroup, lLeg.shinMesh.geometry],
            [rLeg.shinGroup, rLeg.shinMesh.geometry],
            [lLeg.footGroup, lLeg.bootBody.geometry],
            [rLeg.footGroup, rLeg.bootBody.geometry],
            [rig.leftArm.shoulder, rig.leftArm.upper.geometry],
            [rig.rightArm.shoulder, rig.rightArm.upper.geometry],
            [rig.leftArm.elbow, rig.leftArm.forearm.geometry],
            [rig.rightArm.elbow, rig.rightArm.forearm.geometry]
        ];
        for (const [parent, g] of pairs) {
            const ov = _makeFemaleWireOverlay(THREE, g, rig._femaleLoopsVisible);
            if (ov && parent) {
                parent.add(ov);
                rig.femaleWireOverlays.push(ov);
            }
        }
    };
    syncWireOverlays();

    rig.setFemaleWireLoopsVisible = (vis) => {
        rig._femaleLoopsVisible = Boolean(vis);
        for (const w of rig.femaleWireOverlays) {
            if (w) w.visible = rig._femaleLoopsVisible;
        }
        return rig._femaleLoopsVisible;
    };

    rig.setFemaleShaderMode = (mode = 'carbonMode') => {
        return applyFemaleShaderMode(THREE, femMats, mode);
    };

    rig.rebuildFemaleGeometry = (partialStruct = {}, poseCtx = {}) => {
        Object.assign(rig.femaleStruct, partialStruct || {});
        for (const def of FEMALE_PROPORTION_SLIDER_DEFS.body) {
            if (typeof rig.femaleStruct[def.k] === 'number') {
                rig.femaleStruct[def.k] = _clamp(rig.femaleStruct[def.k], def.min, def.max);
            }
        }
        for (const def of FEMALE_PROPORTION_SLIDER_DEFS.face) {
            if (typeof rig.femaleStruct[def.k] === 'number') {
                rig.femaleStruct[def.k] = _clamp(rig.femaleStruct[def.k], def.min, def.max);
            }
        }
        const st = rig.femaleStruct;
        const Ln = getFemaleSegmentLengths(st);
        const kmn = computeFemaleKinematicsMetrics(st);
        rig.kinematicsMetrics = kmn;

        const swapGeo = (mesh, newGeo) => {
            if (!mesh || !newGeo) return;
            const old = mesh.geometry;
            mesh.geometry = newGeo;
            if (old && old.dispose) old.dispose();
        };

        rig.tailbone.position.set(0, Ln.pelvisH * 0.49, 0);
        rig.neck.position.set(0, Ln.torsoH * 0.98, 0);
        rig.head.position.set(0, Ln.neckH * 0.98, 0);
        rig.leftArm.shoulder.position.set(kmn.SHOULDER_HALF_WIDTH, kmn.SHOULDER_Y_LOCAL, kmn.SHOULDER_Z_LOCAL);
        rig.rightArm.shoulder.position.set(-kmn.SHOULDER_HALF_WIDTH, kmn.SHOULDER_Y_LOCAL, kmn.SHOULDER_Z_LOCAL);
        rig.leftArm.elbow.position.y = -Ln.upperArmL;
        rig.rightArm.elbow.position.y = -Ln.upperArmL;
        rig.leftArm.hand.position.y = -Ln.forearmL;
        rig.rightArm.hand.position.y = -Ln.forearmL;

        swapGeo(pelvisBox, buildFemaleMannequinPelvisGeometry(THREE, st, poseCtx));
        swapGeo(waistBox, buildFemaleMannequinWaistBallGeometry(THREE, st));
        swapGeo(chestBox, buildFemaleMannequinChestGeometry(THREE, st, poseCtx));
        swapGeo(neckShaft, buildFemaleMannequinNeckGeometry(THREE, st));
        swapGeo(headBox, buildFemaleSculptedHeadGeometry(THREE, st));
        earL.position.set(0.066 * st.headScale * st.craniumWidth, -0.016 + Ln.headH * 0.48, -0.010 * st.headScale);
        earR.position.set(-0.066 * st.headScale * st.craniumWidth, -0.016 + Ln.headH * 0.48, -0.010 * st.headScale);

        swapGeo(lLeg.thighMesh, buildFemaleLimbGeometry(THREE, 'thigh', Ln.thighL, 1, st));
        swapGeo(rLeg.thighMesh, buildFemaleLimbGeometry(THREE, 'thigh', Ln.thighL, -1, st));
        swapGeo(lLeg.shinMesh, buildFemaleLimbGeometry(THREE, 'calf', Ln.calfL, 1, st));
        swapGeo(rLeg.shinMesh, buildFemaleLimbGeometry(THREE, 'calf', Ln.calfL, -1, st));
        swapGeo(rig.leftArm.upper, buildFemaleLimbGeometry(THREE, 'upperArm', Ln.upperArmL, 1, st));
        swapGeo(rig.rightArm.upper, buildFemaleLimbGeometry(THREE, 'upperArm', Ln.upperArmL, -1, st));
        swapGeo(rig.leftArm.forearm, buildFemaleLimbGeometry(THREE, 'forearm', Ln.forearmL, 1, st));
        swapGeo(rig.rightArm.forearm, buildFemaleLimbGeometry(THREE, 'forearm', Ln.forearmL, -1, st));
        syncWireOverlays();
        return kmn;
    };

    return rig;
}

