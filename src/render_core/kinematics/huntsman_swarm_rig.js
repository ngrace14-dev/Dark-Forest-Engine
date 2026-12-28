// ============================================================================
// Dark Forest Engine - Huntsman / Leafborn 17-Bone Swarm Rig
// Remeshed with Campfire GLSL Flames, Black Smoke Thermal Plumes,
// 7-Step Lightning Cards & Leafborn Morphs (Spin-Ball, Wraith, Flock Slam)
// File: src/render_core/kinematics/huntsman_swarm_rig.js
// ============================================================================

import { kClamp, kSmoothstep } from './solver.js';
import { createMapleLeafGeo, createMapleAutumnSystem } from '../maple_autumn_vfx.js';

export const HUNTSMAN_SWARM_CONSTANTS = Object.freeze({
    BODY_INSTANCES: 2400,
    WAKE_INSTANCES: 360,
    TRAIL_NODES: 36,
    SURFACE_MODES: ['smoke_fire', 'lightning', 'leaves', 'ice'],
    PALETTES: {
        ember:  [0x0b0c10, 0x15171e, 0x1f212a, 0x111216, 0x2c140b, 0x451a08, 0x191a20],
        raven:  [0x07080c, 0x0c0e16, 0x121524, 0x191d30, 0x0a0b10, 0x222842, 0x10111a],
        forest: [0x1b6e24, 0x248f2e, 0x2ea836, 0x43c442, 0x62db4b, 0x84e85a, 0x1e7d29],
        autumn: [0x9a2c12, 0xc2410c, 0xea580c, 0xf59e0b, 0xfacc15, 0xdc2626, 0xb45309],
        mystic: [0x2563eb, 0x6366f1, 0x9333ea, 0xc084fc, 0xec4899, 0x38bdf8, 0xf472b6],
        ice:    [0x0284c7, 0x38bdf8, 0x7dd3fc, 0xbae6fd, 0xc084fc, 0xe0f2fe, 0x0ea5e9]
    },
    LIGHTNING_PALETTES: {
        ember:  [0xffffff, 0xfef08a, 0xfb923c, 0xf97316, 0x7dd3fc, 0xd8b4fe, 0xffedd5],
        forest: [0xffffff, 0xe0f2fe, 0x7dd3fc, 0xbae6fd, 0xd8b4fe, 0xc084fc, 0x93c5fd],
        autumn: [0xffffff, 0xfef08a, 0xfdba74, 0xfb923c, 0xfde047, 0xfca5a5, 0xfffbeb],
        mystic: [0xffffff, 0xf5d0fe, 0xe879f9, 0xc084fc, 0x93c5fd, 0xf9a8d4, 0xddd6fe],
        ice:    [0xffffff, 0xe0f2fe, 0xbae6fd, 0x7dd3fc, 0x38bdf8, 0xd8b4fe, 0xf0f9ff]
    }
});

export function createIceCrystalGeo(THREE) {
    const g = new THREE.BufferGeometry();
    const verts = new Float32Array([
         0.000,  0.125,  0.000,
        -0.046,  0.015,  0.028,
         0.046,  0.015,  0.028,
         0.000,  0.015, -0.048,
         0.000, -0.110,  0.000
    ]);
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 1, 4, 2, 1, 4, 3, 2, 4, 1, 3]);
    g.computeVertexNormals();
    return g;
}

function createProceduralWraithTexSet(THREE) {
    const cols = {
        leaves:     ['#86efac', '#22c55e', '#15803d'],
        smoke_fire: ['#fef08a', '#fb923c', '#dc2626'],
        lightning:  ['#ffffff', '#7dd3fc', '#7c3aed'],
        ice:        ['#f0f9ff', '#7dd3fc', '#0284c7']
    };
    const out = {};
    for (const [k, [c0, c1, c2]] of Object.entries(cols)) {
        const coneStripTex = safeCanvasTex(THREE, 256, 64, (ctx, w, h) => {
            if (typeof ctx.createLinearGradient !== 'function') return;
            const g = ctx.createLinearGradient(0, 0, w, 0);
            g.addColorStop(0.0, c0); g.addColorStop(0.35, c1); g.addColorStop(0.85, c2); g.addColorStop(1.0, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        });
        if (coneStripTex) { coneStripTex.wrapS = THREE.ClampToEdgeWrapping; coneStripTex.wrapT = THREE.RepeatWrapping; }
        const flipbook = [0, 1, 2, 3].map((ph) => safeCanvasTex(THREE, 128, 64, (ctx, w, h) => {
            if (typeof ctx.createLinearGradient !== 'function') return;
            ctx.clearRect?.(0, 0, w, h);
            ctx.strokeStyle = c0; ctx.lineWidth = 3;
            ctx.beginPath?.();
            for (let x = 0; x <= w; x += 6) {
                const u = x / w, env = Math.sin(u * Math.PI) * (1 - u * 0.5);
                const y = h * 0.5 + Math.sin(u * 14 + ph * Math.PI * 0.5) * h * 0.32 * env;
                if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke?.();
        }));
        const burstTex = safeCanvasTex(THREE, 64, 64, (ctx, w, h) => {
            if (typeof ctx.createRadialGradient !== 'function') return;
            const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
            g.addColorStop(0.0, c0); g.addColorStop(0.55, c1); g.addColorStop(1.0, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        });
        out[k] = { coneStripTex, helixTex: coneStripTex, burstTex, flipbook };
    }
    return out;
}

function safeCanvasTex(THREE, w, h, drawFn) {
    if (!THREE?.CanvasTexture || typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
    const c = document.createElement('canvas');
    if (!c) return null;
    c.width = w; c.height = h;
    const ctx = c.getContext?.('2d');
    if (ctx && typeof ctx.fillRect === 'function') drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

export function createBlackSmokeTexture(THREE) {
    return safeCanvasTex(THREE, 128, 128, (ctx, w, h) => {
        ctx.clearRect?.(0, 0, w, h);
        const puffs = [[64, 64, 54, 0.94], [46, 54, 34, 0.78], [82, 56, 32, 0.75], [56, 82, 34, 0.72], [74, 42, 30, 0.70]];
        if (typeof ctx.createRadialGradient === 'function') {
            for (const [px, py, rad, alpha] of puffs) {
                const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
                g.addColorStop(0.0, `rgba(220,224,235,${alpha})`);
                g.addColorStop(0.45, `rgba(170,175,190,${alpha * 0.78})`);
                g.addColorStop(0.78, `rgba(110,115,130,${alpha * 0.28})`);
                g.addColorStop(1.0, 'rgba(60,65,80,0.0)');
                ctx.fillStyle = g;
                ctx.beginPath?.(); ctx.arc?.(px, py, rad, 0, Math.PI * 2); ctx.fill?.();
            }
        } else {
            ctx.fillStyle = 'rgba(200,205,220,0.85)';
            ctx.fillRect(16, 16, w - 32, h - 32);
        }
    });
}

export function createSculpted3DLeafGeo(THREE) {
    const g = new THREE.BufferGeometry();
    const verts = new Float32Array([
        0.000, -0.095,  0.000, -0.052, -0.025, -0.012,  0.000, -0.020,  0.018,  0.052, -0.025, -0.012,
        -0.048,  0.048, -0.018,  0.000,  0.055,  0.014,  0.048,  0.048, -0.018,  0.000,  0.125, -0.024
    ]);
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 5, 4, 2, 3, 6, 2, 6, 5, 4, 5, 7, 5, 6, 7]);
    g.computeVertexNormals();
    return g;
}

export function createSmokeCardGeo(THREE) {
    const g = new THREE.PlaneGeometry(0.24, 0.24, 2, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        pos.setZ(i, 0.032 - (x * x + y * y) * 1.15);
    }
    g.computeVertexNormals();
    return g;
}

export function createBoltCardGeo(THREE) {
    const g = new THREE.PlaneGeometry(0.185, 0.25, 2, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        pos.setZ(i, (0.016 - Math.abs(x) * 0.24) - (y * y) * 0.65);
    }
    g.computeVertexNormals();
    return g;
}

export function createLightningBoltFrames(THREE) {
    const frames = [], seeds = [11.3, 27.9, 43.1, 61.7];
    const sRand = (seed, idx) => { const x = Math.sin(seed * 12.9898 + idx * 78.233) * 43758.5453; return x - Math.floor(x); };
    const drawShapedBolt = (ctx, pts, thinW, bendW, color, blur, alpha) => {
        if (typeof ctx.beginPath !== 'function') return;
        ctx.save?.(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = blur;
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[i], p1 = pts[i + 1], dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len, ny = dx / len, w0 = i === 0 ? thinW * 0.45 : bendW, w1 = i === pts.length - 2 ? thinW * 0.45 : bendW;
            const mx = (p0.x + p1.x) * 0.5, my = (p0.y + p1.y) * 0.5;
            ctx.beginPath();
            ctx.moveTo(p0.x + nx * w0, p0.y + ny * w0); ctx.lineTo(mx + nx * thinW, my + ny * thinW); ctx.lineTo(p1.x + nx * w1, p1.y + ny * w1);
            ctx.lineTo(p1.x - nx * w1, p1.y - ny * w1); ctx.lineTo(mx - nx * thinW, my - ny * thinW); ctx.lineTo(p0.x - nx * w0, p0.y - ny * w0);
            ctx.closePath(); ctx.fill();
        }
        ctx.restore?.();
    };
    const drawTaperedAccent = (ctx, x0, y0, cx, cy, x1, y1, maxW, color, blur) => {
        if (typeof ctx.beginPath !== 'function' || typeof ctx.stroke !== 'function') return;
        ctx.save?.(); ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.shadowColor = color; ctx.shadowBlur = blur;
        const steps = 6;
        for (let s = 0; s < steps; s++) {
            const t0 = s / steps, t1 = (s + 1) / steps;
            const ax = (1 - t0) * (1 - t0) * x0 + 2 * (1 - t0) * t0 * cx + t0 * t0 * x1;
            const ay = (1 - t0) * (1 - t0) * y0 + 2 * (1 - t0) * t0 * cy + t0 * t0 * y1;
            const bx = (1 - t1) * (1 - t1) * x0 + 2 * (1 - t1) * t1 * cx + t1 * t1 * x1;
            const by = (1 - t1) * (1 - t1) * y0 + 2 * (1 - t1) * t1 * cy + t1 * t1 * y1;
            ctx.lineWidth = Math.max(0.7, maxW * (1 - t0 * 0.88));
            ctx.globalAlpha = 0.95 - t0 * 0.45;
            ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        }
        ctx.restore?.();
    };
    for (let f = 0; f < seeds.length; f++) {
        frames.push(safeCanvasTex(THREE, 256, 256, (ctx) => {
            ctx.clearRect?.(0, 0, 256, 256);
            const seed = seeds[f], pts = [], segs = 6;
            for (let i = 0; i <= segs; i++) {
                const t = i / segs, y = 236 - t * 216;
                let x = 128;
                if (i > 0 && i < segs) x = 128 + (i % 2 === 0 ? 1 : -1) * (f % 2 === 0 ? 1 : -1) * (28 + sRand(seed, i * 3) * 44);
                else x = 128 + (sRand(seed, i * 7) - 0.5) * 18;
                pts.push({ x, y });
            }
            drawShapedBolt(ctx, pts, 14, 24, '#7c3aed', 34, 0.46);
            drawShapedBolt(ctx, pts, 11, 19, '#2563eb', 24, 0.52);
            drawShapedBolt(ctx, pts, 5.5, 11.5, '#38bdf8', 14, 0.85);
            drawShapedBolt(ctx, pts, 4.0, 8.5, '#c084fc', 8, 0.72);
            for (let i = 1; i < pts.length - 1; i++) {
                const p = pts[i], dir = p.x >= 128 ? 1 : -1;
                const ox = p.x + dir * (8 + sRand(seed, i * 11) * 10);
                const oy = p.y + (sRand(seed, i * 13) - 0.5) * 14;
                const ex = ox + dir * (18 + sRand(seed, i * 17) * 26);
                const ey = oy - (14 + sRand(seed, i * 19) * 24);
                const mx = (ox + ex) * 0.5 + dir * 10, my = (oy + ey) * 0.5 + 8;
                drawTaperedAccent(ctx, ox, oy, mx, my, ex, ey, 4.2, i % 2 === 0 ? '#7dd3fc' : '#d8b4fe', 8);
                drawTaperedAccent(ctx, ox, oy, mx, my, ex, ey, 1.6, '#ffffff', 2);
            }
            drawShapedBolt(ctx, pts, 1.6, 5.2, '#ffffff', 3, 1.0);
        }));
    }
    return frames;
}

function dampVal(cur, target, lambda, dt) {
    return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
}

function periodicBump(u, center, sharpness) {
    const d = (((u - center) % 1) + 1.5) % 1 - 0.5;
    return Math.exp(-sharpness * sharpness * d * d);
}

const _footSample = { fz: 0, fy: 0, swingWeight: 0, recoveryFold: 0 };
export function evalSmoothFootCycle(u, stride, stanceFrac, baseY, liftH, heelKickH = 0, sprintAmt = 0) {
    const uu = ((u % 1) + 1) % 1;
    const S = stanceFrac;
    const W = 1 - S;
    const vEnd = -(0.88 + sprintAmt * 0.14) * stride / Math.max(0.05, S);
    const frontBias = 0.5 - sprintAmt * 0.06;
    const backBias = 0.5 + sprintAmt * 0.06;
    if (uu < S) {
        const s = uu / Math.max(0.05, S);
        const s2 = s * s, s3 = s2 * s;
        const p0 = frontBias * stride, p1 = -backBias * stride;
        const m = vEnd * S;
        _footSample.fz = (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * m + (-2 * s3 + 3 * s2) * p1 + (s3 - s2) * m;
        _footSample.fy = baseY;
        _footSample.swingWeight = 0;
        _footSample.recoveryFold = 0;
    } else {
        const w = (uu - S) / Math.max(0.05, W);
        const w2 = w * w, w3 = w2 * w;
        const q0 = -backBias * stride, q1 = frontBias * stride;
        const mw = vEnd * W;
        const bell = Math.sin(w * Math.PI);
        const buttKick = (bell * bell) * Math.pow(Math.max(0, 1 - w), 1.15);
        const kneeDrive = Math.pow(Math.max(0, bell), 1.7) * Math.pow(Math.max(0, w), 0.55);
        const lagZ = -Math.sin(w * Math.PI * 2) * (bell * bell) * 0.13 * stride * sprintAmt;
        _footSample.fz = (2 * w3 - 3 * w2 + 1) * q0 + (w3 - 2 * w2 + w) * mw + (-2 * w3 + 3 * w2) * q1 + (w3 - w2) * mw + lagZ;
        _footSample.fy = baseY + (bell * bell) * liftH * (1 - sprintAmt * 0.35) + buttKick * heelKickH * 1.45 + kneeDrive * liftH * sprintAmt * 0.95;
        _footSample.swingWeight = bell;
        _footSample.recoveryFold = buttKick * sprintAmt;
    }
    return _footSample;
}

function solve2BonePlanar(hipY, targetY, targetZ, L1, L2) {
    const dy = targetY - hipY, dz = targetZ;
    const maxR = L1 + L2;
    const minR = Math.abs(L1 - L2) + 0.02;
    let d = Math.max(minR, Math.hypot(dy, dz));
    const kneeMargin = maxR * 0.90;
    if (d > kneeMargin) {
        const span = maxR * 0.092;
        d = kneeMargin + span * (1 - Math.exp(-(d - kneeMargin) / span));
    }
    d = Math.min(d, maxR * 0.996);
    const base = Math.atan2(dz, -dy);
    const a1 = Math.acos(kClamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const a2 = Math.PI - Math.acos(kClamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    return { thighX: -(base + a1), shinX: a2 };
}
function buildWraithDropletShells(THREE, opts = {}) {
    const wraithTexSet = createProceduralWraithTexSet(THREE);
    const ar = opts.assetRegistry || (typeof AssetRegistry !== 'undefined' ? AssetRegistry : (typeof globalThis !== 'undefined' ? globalThis.AssetRegistry : null));
    if (ar && typeof ar.loadWraithElementalTextures === 'function') {
        ar.loadWraithElementalTextures(THREE, (loaded) => {
            if (!loaded) return;
            for (const k of ['leaves', 'smoke_fire', 'lightning', 'ice']) {
                if (!loaded[k]) continue;
                if (loaded[k].coneStripTex) wraithTexSet[k].coneStripTex = loaded[k].coneStripTex;
                if (loaded[k].helixTex) wraithTexSet[k].helixTex = loaded[k].helixTex;
                if (loaded[k].burstTex) wraithTexSet[k].burstTex = loaded[k].burstTex;
                if (loaded[k].flipbook?.length) wraithTexSet[k].flipbook = loaded[k].flipbook;
            }
        });
    }
    const CONE_LEN = 24, CONE_RAD = 18;
    const wraithConeGeo = new THREE.BufferGeometry();
    {
        const vCount = (CONE_LEN + 1) * (CONE_RAD + 1);
        const pos = new Float32Array(vCount * 3), uv = new Float32Array(vCount * 2), idx = [];
        for (let i = 0; i <= CONE_LEN; i++) for (let j = 0; j <= CONE_RAD; j++) {
            const vi = i * (CONE_RAD + 1) + j;
            uv[vi * 2] = i / CONE_LEN; uv[vi * 2 + 1] = j / CONE_RAD;
        }
        for (let i = 0; i < CONE_LEN; i++) for (let j = 0; j < CONE_RAD; j++) {
            const a = i * (CONE_RAD + 1) + j, b = a + 1, c = a + CONE_RAD + 1, d = c + 1;
            idx.push(a, c, b, b, c, d);
        }
        wraithConeGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        wraithConeGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        wraithConeGeo.setIndex(idx);
    }
    const addBlend = THREE.AdditiveBlending || THREE.NormalBlending;
    const wraithConeMat = new THREE.MeshBasicMaterial({ map: wraithTexSet.smoke_fire.coneStripTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: addBlend, side: THREE.DoubleSide });
    const wraithConeMesh = new THREE.Mesh(wraithConeGeo, wraithConeMat);
    wraithConeMesh.frustumCulled = false; wraithConeMesh.visible = false;

    const FLIP_LEN = 20, FLIP_BLADES = 3;
    const wraithFlipGeo = new THREE.BufferGeometry();
    {
        const pos = new Float32Array(FLIP_BLADES * (FLIP_LEN + 1) * 2 * 3), uv = new Float32Array(FLIP_BLADES * (FLIP_LEN + 1) * 2 * 2), idx = [];
        for (let b = 0; b < FLIP_BLADES; b++) {
            const base = b * (FLIP_LEN + 1) * 2;
            for (let i = 0; i <= FLIP_LEN; i++) {
                const u = i / FLIP_LEN, vi = base + i * 2;
                uv[vi * 2] = u; uv[vi * 2 + 1] = 0; uv[(vi + 1) * 2] = u; uv[(vi + 1) * 2 + 1] = 1;
                if (i < FLIP_LEN) idx.push(vi, vi + 2, vi + 1, vi + 1, vi + 2, vi + 3);
            }
        }
        wraithFlipGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        wraithFlipGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        wraithFlipGeo.setIndex(idx);
    }
    const wraithFlipMat = new THREE.MeshBasicMaterial({ map: wraithTexSet.smoke_fire.flipbook[0] || null, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: addBlend, side: THREE.DoubleSide });
    const wraithFlipMesh = new THREE.Mesh(wraithFlipGeo, wraithFlipMat);
    wraithFlipMesh.frustumCulled = false; wraithFlipMesh.visible = false;

    const wraithBurstMat = new THREE.MeshBasicMaterial({ map: wraithTexSet.smoke_fire.burstTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: addBlend, side: THREE.DoubleSide });
    const wraithBurstMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), wraithBurstMat);
    wraithBurstMesh.frustumCulled = false; wraithBurstMesh.visible = false;

    return { wraithTexSet, wraithConeGeo, wraithConeMat, wraithConeMesh, wraithFlipGeo, wraithFlipMat, wraithFlipMesh, wraithBurstMat, wraithBurstMesh, CONE_LEN, CONE_RAD, FLIP_LEN, FLIP_BLADES };
}

export function buildHuntsmanSwarmRig(THREE, opts = {}) {
    if (!THREE) return null;
    const scene = opts.scene || null;
    const BODY_LEAVES = HUNTSMAN_SWARM_CONSTANTS.BODY_INSTANCES;
    const WAKE_LEAVES = HUNTSMAN_SWARM_CONSTANTS.WAKE_INSTANCES;
    const TRAIL_NODES = HUNTSMAN_SWARM_CONSTANTS.TRAIL_NODES;
    const root = new THREE.Group();
    root.name = opts.name || 'huntsman_swarm_rig';

    const bones = {
        pelvis: new THREE.Group(), spine: new THREE.Group(), chest: new THREE.Group(), neck: new THREE.Group(), head: new THREE.Group(),
        lUpperArm: new THREE.Group(), lForearm: new THREE.Group(), lHand: new THREE.Group(),
        rUpperArm: new THREE.Group(), rForearm: new THREE.Group(), rHand: new THREE.Group(),
        lThigh: new THREE.Group(), lShin: new THREE.Group(), lFoot: new THREE.Group(),
        rThigh: new THREE.Group(), rShin: new THREE.Group(), rFoot: new THREE.Group()
    };
    root.add(bones.pelvis);
    bones.pelvis.position.set(0, 0.94, 0);
    bones.spine.position.set(0, 0.14, 0); bones.pelvis.add(bones.spine);
    bones.chest.position.set(0, 0.22, 0); bones.spine.add(bones.chest);
    bones.neck.position.set(0, 0.24, 0); bones.chest.add(bones.neck);
    bones.head.position.set(0, 0.12, 0); bones.neck.add(bones.head);
    bones.lUpperArm.position.set(0.24, 0.18, 0); bones.chest.add(bones.lUpperArm);
    bones.lForearm.position.set(0, -0.28, 0); bones.lUpperArm.add(bones.lForearm);
    bones.lHand.position.set(0, -0.26, 0); bones.lForearm.add(bones.lHand);
    bones.rUpperArm.position.set(-0.24, 0.18, 0); bones.chest.add(bones.rUpperArm);
    bones.rForearm.position.set(0, -0.28, 0); bones.rUpperArm.add(bones.rForearm);
    bones.rHand.position.set(0, -0.26, 0); bones.rForearm.add(bones.rHand);
    bones.lThigh.position.set(0.115, -0.04, 0); bones.pelvis.add(bones.lThigh);
    bones.lShin.position.set(0, -0.42, 0); bones.lThigh.add(bones.lShin);
    bones.lFoot.position.set(0, -0.42, 0); bones.lShin.add(bones.lFoot);
    bones.rThigh.position.set(-0.115, -0.04, 0); bones.pelvis.add(bones.rThigh);
    bones.rShin.position.set(0, -0.42, 0); bones.rThigh.add(bones.rShin);
    bones.rFoot.position.set(0, -0.42, 0); bones.rShin.add(bones.rFoot);

    const coreMat = new THREE.MeshStandardMaterial({ color: 0x1c1410, emissive: 0x7c2d12, emissiveIntensity: 0.45, roughness: 0.85 });
    const boneSpec = [
        { b: bones.pelvis, r: [0.16, 0.13, 0.14], off: [0, 0.02, 0], w: 190 }, { b: bones.spine, r: [0.16, 0.15, 0.14], off: [0, 0.09, 0], w: 190 },
        { b: bones.chest, r: [0.22, 0.17, 0.16], off: [0, 0.10, 0.01], w: 270 }, { b: bones.neck, r: [0.08, 0.08, 0.08], off: [0, 0.05, 0], w: 60 },
        { b: bones.head, r: [0.145, 0.16, 0.15], off: [0, 0.11, 0.01], w: 230 }, { b: bones.lUpperArm, r: [0.085, 0.15, 0.085], off: [0, -0.14, 0], w: 130 },
        { b: bones.lForearm, r: [0.072, 0.14, 0.072], off: [0, -0.13, 0], w: 115 }, { b: bones.lHand, r: [0.06, 0.07, 0.06], off: [0, -0.04, 0], w: 55 },
        { b: bones.rUpperArm, r: [0.085, 0.15, 0.085], off: [0, -0.14, 0], w: 130 }, { b: bones.rForearm, r: [0.072, 0.14, 0.072], off: [0, -0.13, 0], w: 115 },
        { b: bones.rHand, r: [0.06, 0.07, 0.06], off: [0, -0.04, 0], w: 55 }, { b: bones.lThigh, r: [0.115, 0.21, 0.115], off: [0, -0.21, 0], w: 195 },
        { b: bones.lShin, r: [0.09, 0.20, 0.09], off: [0, -0.21, 0], w: 165 }, { b: bones.lFoot, r: [0.08, 0.06, 0.13], off: [0, -0.04, 0.04], w: 70 },
        { b: bones.rThigh, r: [0.115, 0.21, 0.115], off: [0, -0.21, 0], w: 195 }, { b: bones.rShin, r: [0.09, 0.20, 0.09], off: [0, -0.21, 0], w: 165 },
        { b: bones.rFoot, r: [0.08, 0.06, 0.13], off: [0, -0.04, 0.04], w: 70 }
    ];
    const coreMeshes = boneSpec.map((sp) => {
        const cm = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), coreMat);
        cm.position.set(sp.off[0], sp.off[1], sp.off[2]);
        cm.scale.set(sp.r[0] * 0.72, sp.r[1] * 0.78, sp.r[2] * 0.72);
        cm.visible = false; sp.b.add(cm); return cm;
    });

    const flameUniforms = { uTime: { value: 0 }, uIntensity: { value: 1.0 } };
    const flameMat = THREE.ShaderMaterial
        ? new THREE.ShaderMaterial({
            uniforms: flameUniforms,
            vertexShader: `uniform float uTime; uniform float uIntensity; varying vec2 vUv; varying float vHeight; void main(){ vUv=uv; vHeight=uv.y; vec3 p=position; p.x+=sin(uTime*6.5+p.y*3.8+p.x*2.5)*0.12*vHeight+cos(uTime*9.2+p.y*5.2+p.z*3.0)*0.08*vHeight*vHeight; p.z+=cos(uTime*5.8+p.y*4.0)*0.09*vHeight; float tp=mix(1.0,0.18,pow(vHeight,1.35)); p.x*=tp; p.z*=tp; p.y*=(0.92+0.14*sin(uTime*8.0+p.x*4.0))*uIntensity; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
            fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vHeight; void main(){ float cd=abs(vUv.x-0.5)*2.0; float n=sin(vHeight*10.0-uTime*11.0+vUv.x*8.0)*0.5+0.5; float n2=cos(vHeight*16.0-uTime*15.0-vUv.x*12.0)*0.5+0.5; float sh=1.0-smoothstep(0.05,0.95-vHeight*0.55,cd+(n*0.22-0.11)); float tf=1.0-smoothstep(0.55,1.0,vHeight+n2*0.18); float bf=smoothstep(0.0,0.15,vHeight); float a=sh*tf*bf; if(a<0.04) discard; float cf=(1.0-cd)*(1.0-vHeight*0.72); vec3 col=mix(vec3(0.95,0.22,0.02),vec3(1.0,0.62,0.08),smoothstep(0.1,0.55,cf)); col=mix(col,vec3(1.0,0.98,0.88),smoothstep(0.55,0.88,cf)); gl_FragColor=vec4(col,a*0.88); }`,
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
        })
        : new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, opacity: 0.8 });

    const flameCoreGroup = new THREE.Group();
    const fpGeo = new THREE.PlaneGeometry(0.42, 0.72, 6, 10); fpGeo.translate(0, 0.16, 0);
    for (let i = 0; i < 4; i++) { const fm = new THREE.Mesh(fpGeo, flameMat); fm.rotation.y = (i / 4) * Math.PI; flameCoreGroup.add(fm); }
    const skullFlameGroup = new THREE.Group();
    for (let i = 0; i < 3; i++) { const fm = new THREE.Mesh(fpGeo, flameMat); fm.rotation.y = (i / 3) * Math.PI; fm.scale.set(0.48, 0.45, 0.48); skullFlameGroup.add(fm); }
    skullFlameGroup.position.set(0, 0.08, 0);
    bones.chest.add(flameCoreGroup); bones.head.add(skullFlameGroup);
    const emberCoreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: 0xff6b00 }));
    emberCoreMesh.position.set(0, 0.12, 0.02); bones.chest.add(emberCoreMesh);
    const fireLight = (opts.withLight && THREE.PointLight) ? new THREE.PointLight(0xff7b1a, 2.2, 12, 1.5) : null;
    if (fireLight) { fireLight.position.set(0, 0.18, 0.15); bones.chest.add(fireLight); }

    const leafGeo = createSculpted3DLeafGeo(THREE), mapleLeafGeo = createMapleLeafGeo(THREE), smokeGeo = createSmokeCardGeo(THREE), boltGeo = createBoltCardGeo(THREE), iceGeo = createIceCrystalGeo(THREE);
    const mapleVfx = scene ? createMapleAutumnSystem(THREE, scene, opts) : null;
    const smokeTex = createBlackSmokeTexture(THREE), lightningFrames = createLightningBoltFrames(THREE);
    const smokeMat = new THREE.MeshBasicMaterial({ map: smokeTex || null, color: 0xffffff, transparent: true, alphaTest: 0.04, opacity: 0.92, depthWrite: true, side: THREE.DoubleSide });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.02, side: THREE.DoubleSide });
    const iceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x0ea5e9, emissiveIntensity: 0.35, roughness: 0.16, metalness: 0.25, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
    const lightningMat = new THREE.MeshBasicMaterial({ map: lightningFrames[0] || null, color: 0xffffff, transparent: true, alphaTest: 0.06, side: THREE.DoubleSide });
    const shells = buildWraithDropletShells(THREE, opts);

    const bodyMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, BODY_LEAVES);
    bodyMesh.castShadow = true; bodyMesh.receiveShadow = true; bodyMesh.frustumCulled = false;
    const wakeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, WAKE_LEAVES);
    wakeMesh.castShadow = false; wakeMesh.frustumCulled = false;

    const shockMat = new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, opacity: 0, side: THREE.DoubleSide });
    const shockRing1 = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 32), shockMat); shockRing1.rotation.x = -Math.PI / 2; shockRing1.visible = false;
    const shockRing2 = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.42, 32), shockMat); shockRing2.rotation.x = -Math.PI / 2; shockRing2.visible = false;
    if (scene) scene.add(root, bodyMesh, wakeMesh, shells.wraithConeMesh, shells.wraithFlipMesh, shells.wraithBurstMesh, shockRing1, shockRing2);

    return {
        root, bones, coreMeshes, flameCoreGroup, skullFlameGroup, emberCoreMesh, fireLight,
        flameUniforms, leafGeo, mapleLeafGeo, mapleVfx, smokeGeo, boltGeo, iceGeo, smokeMat, leafMat, iceMat, lightningMat, lightningFrames,
        ...shells,
        bodyMesh, wakeMesh, shockRing1, shockRing2, shockMat, boneSpec, BODY_LEAVES, WAKE_LEAVES, TRAIL_NODES
    };
}

// The Leafborn's own body. The same seventeen bones as the swarm, but the leaves lie on it in layers like plumage:
// broad shoulders, narrow waist, a cloak down the back, a hood with a dark face in it.
// per bone, in boneSpec order: radii x y z, offset x y z, leaf size
const LEAF_FORM = [
    [0.14, 0.12, 0.11, 0, 0.02, 0, 0.85], [0.125, 0.15, 0.10, 0, 0.10, 0, 0.85], [0.235, 0.175, 0.15, 0, 0.10, 0, 1.0], [0.07, 0.09, 0.07, 0, 0.05, 0, 0.55], [0.125, 0.155, 0.14, 0, 0.11, 0, 0.6],
    [0.074, 0.18, 0.074, 0, -0.14, 0, 0.62], [0.07, 0.17, 0.07, 0, -0.13, 0, 0.62], [0.045, 0.085, 0.045, 0, -0.05, 0, 0.42],
    [0.074, 0.18, 0.074, 0, -0.14, 0, 0.62], [0.07, 0.17, 0.07, 0, -0.13, 0, 0.62], [0.045, 0.085, 0.045, 0, -0.05, 0, 0.42],
    [0.095, 0.25, 0.098, 0, -0.21, 0, 0.72], [0.07, 0.25, 0.076, 0, -0.21, 0, 0.6], [0.07, 0.05, 0.13, 0, -0.03, 0.04, 0.52],
    [0.095, 0.25, 0.098, 0, -0.21, 0, 0.72], [0.07, 0.25, 0.076, 0, -0.21, 0, 0.6], [0.07, 0.05, 0.13, 0, -0.03, 0.04, 0.52]
];
const CHEST = 2, HEAD = 4;
// autumn colours by part: dark at the feet, burning toward the crown
const LEAF_TONES = {
    legs: [0x4a0d08, 0x6b140c, 0x7f1d1d, 0x8f2410], body: [0x8a1f0e, 0x9a2c12, 0xb8380d, 0xc2410c], arms: [0x9a2c12, 0xc2410c, 0xd9540c, 0xb45309],
    mantle: [0xc2410c, 0xea580c, 0xf07c0c, 0xf59e0b], crown: [0xb8380d, 0xd9540c, 0xea580c, 0xf59e0b], cloak: [0x5c100a, 0x7f1d1d, 0x9a2c12, 0x78350f]
};

// a crow's flight feather: long, narrow, ridged along the quill, notched near the tip
function createFeatherGeo(THREE) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
        0, -0.11, 0,   0, -0.03, 0.01,   0, 0.08, 0.008,   0, 0.2, -0.004,
        -0.028, -0.06, -0.004,   -0.042, 0.04, -0.008,   -0.022, 0.12, -0.006,
        0.028, -0.06, -0.004,   0.042, 0.04, -0.008,   0.022, 0.13, -0.006
    ]), 3));
    g.setIndex([0, 1, 4, 4, 1, 5, 1, 2, 5, 5, 2, 6, 6, 2, 3, 0, 7, 1, 7, 8, 1, 1, 8, 2, 8, 9, 2, 9, 3, 2]);
    g.computeVertexNormals();
    return g;
}

function shapeLeafborn(THREE, boneOf, count, crow = false) {
    const pos = new Float32Array(count * 3), size = new Float32Array(count), tone = new Array(count), quat = [];
    const seen = new Array(17).fill(0), total = new Array(17).fill(0);
    for (let i = 0; i < count; i++) total[boneOf[i]]++;
    const rnd = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    const n = new THREE.Vector3(), tip = new THREE.Vector3(), side = new THREE.Vector3(), face = new THREE.Vector3(), basis = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
        const bi = boneOf[i], f = LEAF_FORM[bi], j = seen[bi]++;
        const t = (j + 0.5) / total[bi], y = 1 - 2 * t, rad = Math.sqrt(Math.max(0, 1 - y * y)), a = j * Math.PI * (3 - Math.sqrt(5)) + bi;
        let ux = Math.cos(a) * rad, uy = y, uz = Math.sin(a) * rad;
        let px = f[3] + ux * f[0], py = f[4] + uy * f[1], pz = f[5] + uz * f[2], sc = f[6] * (0.82 + rnd(i, 1) * 0.36), flare = 0.3;
        let group = bi >= 11 ? 'legs' : (bi >= 5 ? 'arms' : 'body');
        n.set(ux / f[0], uy / f[1], uz / f[2]).normalize();
        if (bi === CHEST && j % 3 === 0) {                  // the cloak: hangs from the shoulders, widening as it falls
            const down = rnd(i, 2), across = rnd(i, 3) * 2 - 1;
            px = across * (crow ? 0.3 + down * 0.42 : 0.22 + down * 0.14); py = 0.23 - down * 0.85 + (crow ? Math.abs(across) * 0.16 : 0); pz = -0.13 - down * 0.14 - (1 - across * across) * 0.05;   // a crow's spread like half-folded wings
            n.set(across * 0.5, 0.1, -1).normalize(); sc = (crow ? 1.0 + down * 0.6 + Math.abs(across) * 0.5 : 0.8 + down * 0.35); flare = 0.18; group = 'cloak';
        } else if (bi === CHEST && uy > 0.25) {             // the mantle across the shoulders
            px *= 1.28; py += 0.015; sc *= 1.12; flare = 0.55; group = 'mantle';
        } else if (bi === HEAD) {
            group = 'crown';
            if (uz > 0.45 && uy < 0.45 && Math.abs(ux) < 0.7) { uz = -uz; pz = f[5] + uz * f[2]; n.z = -n.z; }   // leave the face open
            if (uy > 0.55 && uz < 0.35) { sc *= 1.4; flare = 0.75; py += 0.01; pz -= 0.05; }                       // swept-back crest
        } else if ((bi === 6 || bi === 9) && uy > 0.1) { flare = 0.75; sc *= 1.15; group = 'mantle'; }            // flared cuffs at the elbow
        // lie flat on the body with the point downward, lifted a little
        tip.set(0, -1, 0).addScaledVector(n, n.y).addScaledVector(n, flare);
        if (bi === HEAD) tip.set(0, -0.25, -1).addScaledVector(n, flare);
        if (tip.lengthSq() < 0.02) tip.set(0, 0, -1);
        tip.normalize();
        face.copy(n).addScaledVector(tip, -n.dot(tip)).normalize();
        side.crossVectors(tip, face).normalize();
        basis.makeBasis(side, tip, face);
        quat.push(new THREE.Quaternion().setFromRotationMatrix(basis));
        pos[i * 3] = px; pos[i * 3 + 1] = py; pos[i * 3 + 2] = pz; size[i] = sc; tone[i] = group;
    }
    return { pos, size, tone, quat };
}

// dark bark under the leaves, two ember eyes in the hood and a heart that glows through the chest
function dressLeafborn(THREE, rig, crow = false) {
    if (rig.leafParts) return rig.leafParts;
    const bark = new THREE.MeshStandardMaterial({ color: crow ? 0x06070b : 0x1a0f0a, emissive: crow ? 0x020308 : 0x1c0804, roughness: 0.95 });
    const cores = rig.boneSpec.map((sp, i) => {
        const f = LEAF_FORM[i], m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), bark);
        m.position.set(f[3], f[4], f[5]); m.scale.set(f[0] * 0.8, f[1] * 0.92, f[2] * 0.8); sp.b.add(m); return m;
    });
    const halo = safeCanvasTex(THREE, 64, 64, (ctx) => {
        const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
        g.addColorStop(0, crow ? 'rgba(225,230,255,1)' : 'rgba(255,214,110,1)'); g.addColorStop(0.3, crow ? 'rgba(130,120,255,0.45)' : 'rgba(255,140,20,0.45)'); g.addColorStop(1, crow ? 'rgba(80,60,200,0)' : 'rgba(255,90,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    });
    const glow = (size, opacity) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
        s.scale.setScalar(size); return s;
    };
    const eyeMat = new THREE.MeshBasicMaterial({ color: crow ? 0xe4e8ff : 0xffd873, toneMapped: false });
    const glows = [];
    for (const x of [-0.04, 0.04]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), eyeMat);
        e.position.set(x, 0.115, 0.128); e.scale.set(1.35, 0.7, 0.8); e.add(glow(0.11, 0.9)); rig.bones.head.add(e); glows.push(e);
    }
    const heart = glow(0.34, 0.7); heart.position.set(0, 0.09, 0.19); rig.bones.chest.add(heart); glows.push(heart);
    if (crow) heart.scale.setScalar(0.001);                 // a crow keeps its fire to its eyes
    return (rig.leafParts = { cores, glows, heart });
}

export function createHuntsmanSwarmController(THREE, opts = {}) {
    if (!THREE) return null;
    const rig = opts.rig || buildHuntsmanSwarmRig(THREE, opts);
    const { BODY_LEAVES, WAKE_LEAVES, TRAIL_NODES, boneSpec, bones } = rig;

    const bBoneIdx = new Uint8Array(BODY_LEAVES), bFlockStream = new Uint8Array(BODY_LEAVES);
    const bLocalX = new Float32Array(BODY_LEAVES), bLocalY = new Float32Array(BODY_LEAVES), bLocalZ = new Float32Array(BODY_LEAVES);
    const bRotX = new Float32Array(BODY_LEAVES), bRotY = new Float32Array(BODY_LEAVES), bRotZ = new Float32Array(BODY_LEAVES);
    const bScale = new Float32Array(BODY_LEAVES), bPhase = new Float32Array(BODY_LEAVES);
    const bBallX = new Float32Array(BODY_LEAVES), bBallY = new Float32Array(BODY_LEAVES), bBallZ = new Float32Array(BODY_LEAVES);
    const bWraithU = new Float32Array(BODY_LEAVES), bWraithAng = new Float32Array(BODY_LEAVES);

    let totalW = 0;
    for (let i = 0; i < boneSpec.length; i++) totalW += boneSpec[i].w;
    const golden = Math.PI * (3 - Math.sqrt(5));
    let idx = 0;
    for (let bi = 0; bi < boneSpec.length; bi++) {
        const sp = boneSpec[bi];
        const cnt = bi === boneSpec.length - 1 ? (BODY_LEAVES - idx) : Math.round((sp.w / totalW) * BODY_LEAVES);
        for (let j = 0; j < cnt && idx < BODY_LEAVES; j++, idx++) {
            bBoneIdx[idx] = bi;
            const t = (j + 0.5) / Math.max(1, cnt), yUnit = 1 - 2 * t, rad = Math.sqrt(Math.max(0, 1 - yUnit * yUnit)), ang = golden * j + bi * 1.7;
            const shell = 0.72 + (((idx * 37) % 100) / 100) * 0.42;
            const lx = Math.cos(ang) * rad * sp.r[0] * shell + sp.off[0], ly = yUnit * sp.r[1] * shell + sp.off[1], lz = Math.sin(ang) * rad * sp.r[2] * shell + sp.off[2];
            bLocalX[idx] = lx; bLocalY[idx] = ly; bLocalZ[idx] = lz;
            bRotX[idx] = (((idx * 17) % 100) / 100) * Math.PI * 2;
            bRotY[idx] = Math.atan2(lx, lz) + ((((idx * 23) % 100) / 100) - 0.5) * 1.1;
            bRotZ[idx] = ((((idx * 29) % 100) / 100) - 0.5) * 1.4;
            bScale[idx] = 0.78 + (((idx * 13) % 100) / 100) * 0.62;
            bPhase[idx] = (((idx * 41) % 100) / 100) * Math.PI * 2;
            const bt = (idx + 0.5) / BODY_LEAVES, by = 1 - 2 * bt, br = Math.sqrt(Math.max(0, 1 - by * by)), bang = golden * idx, bRad = 0.36 + (((idx * 19) % 100) / 100) * 0.14;
            bBallX[idx] = Math.cos(bang) * br * bRad; bBallY[idx] = by * bRad; bBallZ[idx] = Math.sin(bang) * br * bRad;
            bFlockStream[idx] = idx % 7; bWraithU[idx] = Math.pow(bt, 0.85); bWraithAng[idx] = bang;
        }
    }

    const crow = opts.plume === 'crow';
    const leaf = shapeLeafborn(THREE, bBoneIdx, BODY_LEAVES, crow);
    const featherGeo = crow ? createFeatherGeo(THREE) : null;
    if (crow) { rig.leafMat.roughness = 0.38; rig.leafMat.metalness = 0.45; rig.leafMat.emissive.setHex(0x090b18); }
    const _boneQuats = Array.from({ length: 17 }, () => new THREE.Quaternion()), _flutter = new THREE.Quaternion(), _xAxis = new THREE.Vector3(1, 0, 0);
    const _bp = new THREE.Vector3(), _bs = new THREE.Vector3();
    const showLeafParts = () => {
        const on = hState.visible && hState.surfaceMode === 'leaves';
        if (on) dressLeafborn(THREE, rig, crow);
        rig.leafParts?.cores.forEach((m) => { m.visible = on; });
        rig.leafParts?.glows.forEach((m) => { m.visible = on; });
    };

    const wPosX = new Float32Array(WAKE_LEAVES), wPosY = new Float32Array(WAKE_LEAVES), wPosZ = new Float32Array(WAKE_LEAVES);
    const wVelX = new Float32Array(WAKE_LEAVES), wVelY = new Float32Array(WAKE_LEAVES), wVelZ = new Float32Array(WAKE_LEAVES);
    const wLife = new Float32Array(WAKE_LEAVES), wMaxLife = new Float32Array(WAKE_LEAVES), wSpin = new Float32Array(WAKE_LEAVES);
    for (let i = 0; i < WAKE_LEAVES; i++) { wLife[i] = Math.random(); wMaxLife[i] = 0.85 + Math.random() * 0.9; wSpin[i] = Math.random() * Math.PI * 2; }
    const trailX = new Float32Array(TRAIL_NODES), trailY = new Float32Array(TRAIL_NODES), trailZ = new Float32Array(TRAIL_NODES);
    for (let i = 0; i < TRAIL_NODES; i++) { trailY[i] = 1.02; trailZ[i] = 0.42 - i * 0.074; }

    const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
    const _vPos = new THREE.Vector3(), _vSc = new THREE.Vector3(), _c = new THREE.Color();
    const _boneWorlds = Array.from({ length: 17 }, () => new THREE.Matrix4());
    const _vortexOut = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sc: 1 };
    const evalConicalVortex = (u, baseAng, radialSeed, vortexSpin) => {
        const uu = kClamp(u, 0, 1);
        const f = uu * (TRAIL_NODES - 1);
        const i0 = Math.floor(f);
        const i1 = Math.min(TRAIL_NODES - 1, i0 + 1);
        const frac = f - i0;
        const px = trailX[i0] + (trailX[i1] - trailX[i0]) * frac;
        const py = trailY[i0] + (trailY[i1] - trailY[i0]) * frac;
        const pz = trailZ[i0] + (trailZ[i1] - trailZ[i0]) * frac;
        const iPrev = Math.max(0, i0 - 1);
        const iNext = Math.min(TRAIL_NODES - 1, i0 + 2);
        let tx = trailX[iPrev] - trailX[iNext];
        let ty = trailY[iPrev] - trailY[iNext];
        let tz = trailZ[iPrev] - trailZ[iNext];
        const tLen = Math.hypot(tx, ty, tz) || 1;
        tx /= tLen; ty /= tLen; tz /= tLen;
        let nx = tz, ny = 0, nz = -tx;
        let nLen = Math.hypot(nx, ny, nz);
        if (nLen < 0.001) { nx = 1; ny = 0; nz = 0; nLen = 1; }
        nx /= nLen; nz /= nLen;
        const bx = ty * nz - tz * ny;
        const by = tz * nx - tx * nz;
        const bz = tx * ny - ty * nx;
        const baseR = uu < 0.13
            ? 0.39 * Math.sin((uu / 0.13) * Math.PI * 0.5)
            : 0.39 * Math.pow(Math.max(0, 1 - (uu - 0.13) / 0.87), 1.32);
        const shell = 0.80 + radialSeed * 0.24 * (1 - uu * 0.55);
        const rCone = baseR * shell;
        const spin = baseAng + uu * 12.5 - vortexSpin;
        const cs = Math.cos(spin), sn = Math.sin(spin);
        _vortexOut.x = px + (nx * cs + bx * sn) * rCone;
        _vortexOut.y = py + (ny * cs + by * sn) * rCone;
        _vortexOut.z = pz + (nz * cs + bz * sn) * rCone;
        const yawT = Math.atan2(tx, tz);
        const pitchT = Math.asin(kClamp(ty, -1, 1));
        _vortexOut.rx = Math.PI * 0.48 - pitchT;
        _vortexOut.ry = yawT;
        _vortexOut.rz = spin;
        _vortexOut.sc = Math.max(0.14, 1.02 - uu * 0.86);
        return _vortexOut;
    };

    const hState = {
        surfaceMode: opts.surfaceMode || 'smoke_fire', palette: opts.palette || 'ember',
        wraithMorph: 0, spinBallFactor: 0, wraithFactor: 0, spinAngle: 0, vortexAngle: 0,
        sprintBlend: 0, wraithOnRun: opts.wraithOnRun !== false,
        testJumpTimer: 0, testWraithTimer: 0, slamTimer: 0, time: 0, phase: 0,
        lastX: 0, lastY: 0, lastZ: 0, lastYaw: 0,
        showCoreSkel: Boolean(opts.showCoreSkel), visible: opts.visible !== false
    };

    const applyPalette = (pal = hState.palette) => {
        hState.palette = pal;
        const mode = hState.surfaceMode;
        if (mode === 'leaves') {
            const useMaple = pal === 'autumn' && rig.mapleLeafGeo;
            rig.bodyMesh.geometry = featherGeo || (useMaple ? rig.mapleLeafGeo : rig.leafGeo);
            rig.wakeMesh.geometry = rig.bodyMesh.geometry;
        }
        const hexes = mode === 'lightning'
            ? (HUNTSMAN_SWARM_CONSTANTS.LIGHTNING_PALETTES[pal] || HUNTSMAN_SWARM_CONSTANTS.LIGHTNING_PALETTES.ember)
            : (HUNTSMAN_SWARM_CONSTANTS.PALETTES[pal] || HUNTSMAN_SWARM_CONSTANTS.PALETTES.ember);
        rig.shockMat.color.setHex(mode === 'lightning' ? 0x7dd3fc : (mode === 'smoke_fire' ? 0xff6b00 : (mode === 'ice' ? 0x7dd3fc : hexes[4])));
        for (let i = 0; i < BODY_LEAVES; i++) {
            const isChestEmber = mode === 'smoke_fire' && (bBoneIdx[i] <= 2) && (i % 9 === 0);
            _c.setHex(isChestEmber ? 0x9a3412 : hexes[(i * 7 + (i % 5)) % hexes.length]);
            if (mode === 'leaves' && pal === 'autumn') _c.setHex(LEAF_TONES[leaf.tone[i]][(i * 7 + (i % 3)) % 4]);
            if (mode === 'leaves' || mode === 'ice') _c.offsetHSL(0, 0, ((i % 11) - 5) * 0.012);
            rig.bodyMesh.setColorAt(i, _c);
        }
        for (let i = 0; i < WAKE_LEAVES; i++) {
            const isEmber = mode === 'smoke_fire' && (i % 3 === 0);
            _c.setHex(isEmber ? (i % 6 === 0 ? 0xffd166 : 0xff6b00) : hexes[(i * 5 + 2) % hexes.length]);
            rig.wakeMesh.setColorAt(i, _c);
        }
        if (rig.bodyMesh.instanceColor) rig.bodyMesh.instanceColor.needsUpdate = true;
        if (rig.wakeMesh.instanceColor) rig.wakeMesh.instanceColor.needsUpdate = true;
    };

    const setSurfaceMode = (mode = 'smoke_fire') => {
        hState.surfaceMode = HUNTSMAN_SWARM_CONSTANTS.SURFACE_MODES.includes(mode) ? mode : 'smoke_fire';
        const isBolt = hState.surfaceMode === 'lightning', isSmoke = hState.surfaceMode === 'smoke_fire', isIce = hState.surfaceMode === 'ice';
        rig.bodyMesh.geometry = isBolt ? rig.boltGeo : (isSmoke ? rig.smokeGeo : (isIce ? rig.iceGeo : rig.leafGeo));
        rig.bodyMesh.material = isBolt ? rig.lightningMat : (isSmoke ? rig.smokeMat : (isIce ? rig.iceMat : rig.leafMat));
        rig.bodyMesh.castShadow = !isBolt;
        rig.wakeMesh.geometry = rig.bodyMesh.geometry;
        rig.wakeMesh.material = rig.bodyMesh.material;
        rig.flameCoreGroup.visible = hState.visible && isSmoke;
        rig.skullFlameGroup.visible = hState.visible && isSmoke;
        rig.emberCoreMesh.visible = hState.visible && isSmoke;
        if (rig.fireLight) rig.fireLight.visible = hState.visible && isSmoke;
        if (isSmoke && hState.palette !== 'ember') hState.palette = 'ember';
        else if (isIce) hState.palette = 'ice';
        else if (hState.surfaceMode === 'leaves' && (hState.palette === 'ember' || hState.palette === 'ice')) hState.palette = 'forest';
        const tp = rig.wraithTexSet?.[hState.surfaceMode] || rig.wraithTexSet?.smoke_fire;
        if (tp) {
            rig.wraithConeMat.map = tp.coneStripTex; rig.wraithConeMat.needsUpdate = true;
            rig.wraithBurstMat.map = tp.burstTex; rig.wraithBurstMat.needsUpdate = true;
            if (tp.flipbook?.[0]) { rig.wraithFlipMat.map = tp.flipbook[0]; rig.wraithFlipMat.needsUpdate = true; }
        }
        applyPalette(hState.palette);
        showLeafParts();
        return hState.surfaceMode;
    };

    const setVisible = (v) => {
        hState.visible = Boolean(v);
        rig.root.visible = hState.visible;
        rig.bodyMesh.visible = hState.visible;
        rig.wakeMesh.visible = hState.visible;
        const showFire = hState.visible && hState.surfaceMode === 'smoke_fire';
        rig.flameCoreGroup.visible = showFire;
        rig.skullFlameGroup.visible = showFire;
        rig.emberCoreMesh.visible = showFire;
        if (rig.fireLight) rig.fireLight.visible = showFire;
        showLeafParts();
        if (!hState.visible) {
            rig.shockRing1.visible = false; rig.shockRing2.visible = false;
            rig.wraithConeMesh.visible = false; rig.wraithFlipMesh.visible = false; rig.wraithBurstMesh.visible = false;
        }
    };

    const setCoreSkeletonVisible = (v) => {
        hState.showCoreSkel = Boolean(v);
        rig.coreMeshes.forEach((m) => { m.visible = hState.showCoreSkel; });
    };

    const update = (dt = 0.016, kState = {}) => {
        if (!hState.visible) return;
        const clampedDt = kClamp(dt, 0.0005, 0.06);
        hState.time += clampedDt;
        const tNow = hState.time;
        const cx = Number(kState.x ?? kState.pos?.x ?? 0);
        const cz = Number(kState.z ?? kState.pos?.z ?? 0);
        const gy = Number(kState.groundY ?? 0);
        const yaw = Number(kState.yaw ?? 0);
        hState.lastX = cx; hState.lastY = gy; hState.lastZ = cz; hState.lastYaw = yaw;
        rig.mapleVfx?.update?.(clampedDt);
        const speed = Number(kState.speed ?? 0);
        const moveRatio = kClamp(speed / 2.2, 0.08, 1.0);
        const strideScale = kState.strideScale ?? 1.0;
        const bounceScale = kState.bounceScale ?? 1.0;
        const swingScale = kState.swingScale ?? 1.0;
        const leanScale = kState.leanScale ?? 1.0;
        const kickScale = kState.kickScale ?? 1.0;
        const curveMode = kState.curveMode || 'spline';

        if (hState.surfaceMode === 'lightning' && rig.lightningFrames.length) {
            const lIdx = Math.floor(tNow * 14) % rig.lightningFrames.length;
            if (rig.lightningFrames[lIdx] && rig.lightningMat.map !== rig.lightningFrames[lIdx]) {
                rig.lightningMat.map = rig.lightningFrames[lIdx];
                rig.lightningMat.needsUpdate = true;
            }
        }
        if (hState.surfaceMode === 'smoke_fire') {
            const firePow = 1.0 + moveRatio * 0.45 + (hState.slamTimer > 0 ? 0.85 : 0);
            rig.flameUniforms.uTime.value = tNow;
            rig.flameUniforms.uIntensity.value = firePow;
            if (rig.fireLight) rig.fireLight.intensity = 2.0 * firePow + Math.sin(tNow * 17) * 0.45;
        }

        const wantSpin = Boolean(kState.spinJump || kState.isJump || hState.testJumpTimer > 0);
        const wantSprint = Boolean(kState.isRunning || kState.sprintMode || (kState.sprintBlend ?? 0) > 0.5);
        const wantWraith = kState.wraithSprint !== undefined
            ? Boolean(kState.wraithSprint || hState.testWraithTimer > 0)
            : Boolean((hState.wraithOnRun && kState.isRunning) || hState.testWraithTimer > 0);
        if (hState.testJumpTimer > 0) hState.testJumpTimer = Math.max(0, hState.testJumpTimer - clampedDt);
        if (hState.testWraithTimer > 0) hState.testWraithTimer = Math.max(0, hState.testWraithTimer - clampedDt);
        let slamProgress = 0;
        if (hState.slamTimer > 0) {
            hState.slamTimer = Math.max(0, hState.slamTimer - clampedDt);
            slamProgress = 1 - hState.slamTimer / 2.05;
        }
        hState.sprintBlend = dampVal(hState.sprintBlend, wantSprint ? 1 : 0, 11, clampedDt);
        hState.spinBallFactor = dampVal(hState.spinBallFactor, wantSpin ? 1 : 0, 13, clampedDt);
        hState.wraithFactor = dampVal(hState.wraithFactor, Math.max(hState.wraithMorph, wantWraith ? 1 : 0), 11, clampedDt);
        hState.spinAngle += clampedDt * (19 * hState.spinBallFactor + 2.0);
        hState.vortexAngle += clampedDt * 11.5;
        const sp = hState.sprintBlend;
        const vortexSpin = hState.vortexAngle;

        // Upgraded 17-Bone C1 Harmonic Locomotion + Sprinter Figure-4 Heel Recovery
        const cycleHz = (0.45 + speed * 0.48) * (1 + sp * 0.18);
        hState.phase = (hState.phase + clampedDt * cycleHz) % 1;
        const uRaw = typeof kState.phaseNorm === 'number' ? kState.phaseNorm : hState.phase;
        const u = curveMode === 'stepped' ? Math.floor(uRaw * 8) / 8 : uRaw;
        const theta = u * Math.PI * 2;
        const curveWave = (r) => (curveMode === 'linear' ? (2 / Math.PI) * Math.asin(Math.sin(r)) : Math.sin(r));
        const extraY = hState.testJumpTimer > 0 ? Math.abs(Math.sin(tNow * 3.2)) * 1.15 : 0;

        rig.root.position.set(cx, gy + extraY, cz);
        rig.root.rotation.set(0, yaw, 0);

        const amp = speed > 0.12 ? moveRatio : 0.08;
        const stride = (0.66 + sp * 0.30) * strideScale * amp;
        const bounce = (0.052 + sp * 0.032) * bounceScale * amp;
        const pelvY = (0.92 - sp * 0.045) + (0.5 - 0.5 * Math.cos(theta * 2)) * bounce;
        const s1 = curveWave(theta);
        const c1 = curveWave(theta + Math.PI * 0.5);

        bones.pelvis.position.set(s1 * (0.042 + sp * 0.012) * swingScale * amp, pelvY, 0);
        bones.pelvis.rotation.set((0.14 + sp * 0.16) * leanScale * amp, c1 * (0.16 + sp * 0.08) * swingScale * amp, s1 * 0.065 * swingScale * amp);
        bones.spine.rotation.set((0.08 + sp * 0.09) * leanScale * amp, -c1 * (0.13 + sp * 0.07) * swingScale * amp, -s1 * 0.03 * swingScale * amp);
        bones.chest.rotation.set((0.06 + sp * 0.08) * leanScale * amp, -c1 * (0.20 + sp * 0.10) * swingScale * amp, -s1 * 0.05 * swingScale * amp);
        bones.neck.rotation.set((-0.08 - sp * 0.12) * leanScale * amp, c1 * 0.09 * amp, 0);
        bones.head.rotation.set((-0.06 - sp * 0.14) * leanScale * amp - Math.cos(theta * 2 - 0.4) * 0.03 * amp, c1 * 0.06 * amp, 0);

        const armAmp = (0.82 + sp * 0.34) * swingScale * amp;
        const armL = -c1 * armAmp;
        const armLagL = -curveWave(theta + Math.PI * 0.5 - 0.45) * (0.32 + sp * 0.12) * swingScale * amp;
        bones.lUpperArm.rotation.set(armL - sp * 0.12, -c1 * sp * 0.18, 0.17 - sp * 0.04);
        bones.lForearm.rotation.set(-(0.82 + sp * 0.28) - (0.22 + Math.max(-0.2, -armLagL) * 0.55), 0, 0);
        bones.lHand.rotation.set(0.18 * armLagL, 0, 0);

        const armR = c1 * armAmp;
        const armLagR = curveWave(theta + Math.PI * 0.5 - 0.45) * (0.32 + sp * 0.12) * swingScale * amp;
        bones.rUpperArm.rotation.set(armR - sp * 0.12, -c1 * sp * 0.18, -0.17 + sp * 0.04);
        bones.rForearm.rotation.set(-(0.82 + sp * 0.28) - (0.22 + Math.max(-0.2, -armLagR) * 0.55), 0, 0);
        bones.rHand.rotation.set(0.18 * armLagR, 0, 0);

        const stanceF = 0.44 - sp * 0.15;
        const liftH = (0.23 + sp * 0.08) * kickScale * amp;
        const heelKick = sp * 0.26 * kickScale * amp;
        const setLeg = (thigh, shin, foot, off) => {
            const fs = evalSmoothFootCycle(u + off, stride, stanceF, 0.08, liftH, heelKick, sp);
            const ik = solve2BonePlanar(pelvY - 0.04, fs.fy, fs.fz, 0.42, 0.42);
            const footPitch = (periodicBump(u + off, stanceF - 0.02, 18) * (0.32 + sp * 0.18) - periodicBump(u + off, 0.02, 18) * 0.24 + fs.recoveryFold * 0.55) * amp;
            thigh.rotation.set(ik.thighX, 0, 0);
            shin.rotation.set(ik.shinX, 0, 0);
            foot.rotation.set(footPitch - (ik.thighX + ik.shinX), 0, 0);
        };
        setLeg(bones.lThigh, bones.lShin, bones.lFoot, 0.0);
        setLeg(bones.rThigh, bones.rShin, bones.rFoot, 0.5);

        if (kState.strike > 0) {             // one arm drawn back and brought through
            const k = kState.strike, lift = k < 0.55 ? k / 0.55 : 1 - (k - 0.55) / 0.45 * 1.6;
            bones.rUpperArm.rotation.set(-2.5 * lift, 0.3 * lift, -0.35);
            bones.rForearm.rotation.set(-0.3 - 1.0 * Math.max(0, lift), 0, 0);
            bones.chest.rotation.y += 0.5 * lift;
        }
        rig.root.scale.setScalar(kState.bulk || 1);
        rig.root.updateMatrixWorld(true);
        for (let i = 0; i < boneSpec.length; i++) _boneWorlds[i].copy(boneSpec[i].b.matrixWorld);

        const leafy = hState.surfaceMode === 'leaves';
        if (leafy) {
            for (let i = 0; i < boneSpec.length; i++) _boneWorlds[i].decompose(_bp, _boneQuats[i], _bs);
            if (rig.leafParts) {
                rig.leafParts.heart.material.opacity = 0.55 + Math.sin(tNow * 3.1) * 0.2;
                // the body goes with the leaves: nothing solid left standing while they are away
                const whole = hState.visible && Math.max(hState.wraithFactor, hState.spinBallFactor) < 0.3 && !(slamProgress > 0.1 && slamProgress < 0.9);
                rig.leafParts.cores.forEach((m) => { m.visible = whole; });
                rig.leafParts.glows.forEach((m) => { m.visible = whole; });
            }
        }
        const spinF = hState.spinBallFactor, wraithF = hState.wraithFactor, isSmoke = hState.surfaceMode === 'smoke_fire';
        const centerY = gy + extraY + 0.98 + wraithF * 0.08;
        const fwdX = Math.sin(yaw), fwdZ = Math.cos(yaw), rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
        const noseLead = 0.42 * wraithF;
        trailX[0] = cx + fwdX * noseLead;
        trailY[0] = centerY;
        trailZ[0] = cz + fwdZ * noseLead;
        const backFlow = speed < 0.2 ? 3.8 : 1.4;
        const segD = 0.074;
        const relax = 1 - Math.exp(-30 * clampedDt);
        for (let i = 1; i < TRAIL_NODES; i++) {
            trailX[i] -= fwdX * backFlow * clampedDt;
            trailZ[i] -= fwdZ * backFlow * clampedDt;
            trailY[i] += (centerY - trailY[i]) * Math.min(1, clampedDt * 1.8);
            let dx = trailX[i] - trailX[i - 1], dy = trailY[i] - trailY[i - 1], dz = trailZ[i] - trailZ[i - 1];
            let dist = Math.hypot(dx, dy, dz);
            if (dist < 0.0001) { dx = -fwdX; dy = 0; dz = -fwdZ; dist = 1; }
            const tx = trailX[i - 1] + (dx / dist) * segD;
            const ty = trailY[i - 1] + (dy / dist) * segD;
            const tz = trailZ[i - 1] + (dz / dist) * segD;
            trailX[i] += (tx - trailX[i]) * relax;
            trailY[i] += (ty - trailY[i]) * relax;
            trailZ[i] += (tz - trailZ[i]) * relax;
        }

        if (slamProgress > 0.22 && slamProgress < 0.85) {
            const p = (slamProgress - 0.22) / 0.63;
            rig.shockRing1.visible = true; rig.shockRing2.visible = true;
            rig.shockRing1.position.set(cx, gy + 0.04, cz); rig.shockRing2.position.set(cx, gy + 0.06, cz);
            rig.shockRing1.scale.setScalar(1 + p * 6.5); rig.shockRing2.scale.setScalar(1 + p * 4.2);
            rig.shockMat.opacity = (1 - p) * 0.82;
        } else { rig.shockRing1.visible = false; rig.shockRing2.visible = false; }

        for (let i = 0; i < BODY_LEAVES; i++) {
            const bi = bBoneIdx[i], m = _boneWorlds[bi].elements;
            const lx = leafy ? leaf.pos[i * 3] : bLocalX[i], ly = leafy ? leaf.pos[i * 3 + 1] : bLocalY[i], lz = leafy ? leaf.pos[i * 3 + 2] : bLocalZ[i];
            const thermalRise = isSmoke ? ((Math.sin(tNow * 4.2 + bPhase[i]) * 0.5 + 0.5) * 0.075) : 0;
            const drift = isSmoke ? Math.sin(tNow * 3.8 + bPhase[i]) * 0.032 : Math.sin(tNow * 5.5 + bPhase[i]) * (leafy ? 0.004 : 0.015);
            let wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12] + drift;
            let wy = m[1] * lx + m[5] * ly + m[9] * lz + m[13] + thermalRise;
            let wz = m[2] * lx + m[6] * ly + m[10] * lz + m[14] + drift;
            let rx = isSmoke ? Math.sin(tNow * 2.2 + bPhase[i]) * 0.25 : (bRotX[i] + Math.sin(tNow * 4.5 + bPhase[i]) * 0.22);
            let ry = isSmoke ? (yaw + Math.sin(tNow * 1.6 + bPhase[i]) * 0.45) : (bRotY[i] + yaw);
            let rz = isSmoke ? Math.cos(tNow * 2.5 + bPhase[i]) * 0.25 : bRotZ[i];
            let sc = bScale[i] * (isSmoke ? (1.05 + Math.sin(tNow * 4.5 + bPhase[i]) * 0.16) : 1.0);
            if (leafy) {
                // a breeze lifts them; more when it runs
                _flutter.setFromAxisAngle(_xAxis, Math.sin(tNow * 4.5 + bPhase[i]) * (0.07 + sp * 0.16));
                _e.setFromQuaternion(_q.copy(_boneQuats[bi]).multiply(leaf.quat[i]).multiply(_flutter));
                rx = _e.x; ry = _e.y; rz = _e.z; sc = leaf.size[i] * (kState.bulk || 1);
            }

            if (wraithF > 0.005) {
                const wu = bWraithU[i] * 0.90;
                const radSeed = ((i * 29) % 100) / 100;
                const vo = evalConicalVortex(wu, bWraithAng[i], radSeed, vortexSpin);
                wx += (vo.x - wx) * wraithF;
                wy += (vo.y - wy) * wraithF;
                wz += (vo.z - wz) * wraithF;
                rx += (vo.rx - rx) * wraithF;
                ry += (vo.ry - ry) * wraithF;
                rz += (vo.rz - rz) * wraithF;
                sc += (bScale[i] * vo.sc - sc) * wraithF;
            }
            if (spinF > 0.005) {
                const sa = hState.spinAngle, ca = Math.cos(sa), ssa = Math.sin(sa);
                const bx = bBallX[i], by = bBallY[i] * ca - bBallZ[i] * ssa, bz = bBallY[i] * ssa + bBallZ[i] * ca;
                wx += (cx + rightX * bx + fwdX * bz - wx) * spinF;
                wy += (centerY + by - wy) * spinF;
                wz += (cz + rightZ * bx + fwdZ * bz - wz) * spinF;
                rx += sa * spinF;
            }
            if (slamProgress > 0) {
                const sIdx = bFlockStream[i], baseAng = (sIdx / 7) * Math.PI * 2 + bPhase[i] * 0.12;
                let fx = wx, fy = wy, fz = wz;
                if (slamProgress < 0.22) {
                    const p = slamProgress / 0.22, lift = Math.sin(p * Math.PI) * 1.35;
                    fx = wx + (cx + bBallX[i] * 0.85 - wx) * p;
                    fy = wy + (gy + 0.55 + lift + bBallY[i] * 0.85 - wy) * p;
                    fz = wz + (cz + bBallZ[i] * 0.85 - wz) * p;
                } else if (slamProgress < 0.72) {
                    const p = (slamProgress - 0.22) / 0.50, swirl = baseAng + p * 3.6, rad = 0.4 + Math.sin(p * Math.PI * 0.85) * 3.2 + (i % 13) * 0.06;
                    fx = cx + Math.cos(swirl) * rad;
                    fy = gy + 0.25 + Math.pow(p, 0.75) * 2.8 + Math.sin(swirl * 2 + bPhase[i]) * 0.45;
                    fz = cz + Math.sin(swirl) * rad;
                    rx += p * 9; ry = swirl;
                } else {
                    const p = (slamProgress - 0.72) / 0.28, ease = p * p * (3 - 2 * p), swirl = baseAng + 3.6 + p * 1.4, rad = (1 - ease) * 3.1;
                    fx = (cx + Math.cos(swirl) * rad) + (wx - (cx + Math.cos(swirl) * rad)) * ease;
                    fy = (gy + 2.9) + (wy - (gy + 2.9)) * ease;
                    fz = (cz + Math.sin(swirl) * rad) + (wz - (cz + Math.sin(swirl) * rad)) * ease;
                }
                wx = fx; wy = fy; wz = fz;
            }
            _vPos.set(wx, wy, wz); _e.set(rx, ry, rz); _q.setFromEuler(_e); _vSc.setScalar(sc);
            _m4.compose(_vPos, _q, _vSc);
            rig.bodyMesh.setMatrixAt(i, _m4);
        }
        rig.bodyMesh.instanceMatrix.needsUpdate = true;

        const tailMode = kClamp(Math.max(spinF, wraithF), 0, 1);
        const tailBlend = tailMode * tailMode * (3 - 2 * tailMode);
        for (let i = 0; i < WAKE_LEAVES; i++) {
            wLife[i] += clampedDt / wMaxLife[i];
            if (wLife[i] >= 1) {
                wLife[i] = 0;
                const src = (i * 19) % boneSpec.length, bm = _boneWorlds[src].elements;
                wPosX[i] = bm[12] + (Math.random() - 0.5) * 0.30;
                wPosY[i] = Math.max(gy + 0.14, bm[13] + (Math.random() - 0.5) * 0.30);
                wPosZ[i] = bm[14] + (Math.random() - 0.5) * 0.30;
                const throwBack = hState.surfaceMode === 'leaves' ? 0.15 + Math.min(1.2, speed * 0.3) : 1.1 + Math.random() * 1.3;
                wVelX[i] = -fwdX * throwBack + (Math.random() - 0.5) * 0.7;
                wVelY[i] = hState.surfaceMode === 'leaves' ? Math.random() * 0.2 : (isSmoke ? 1.45 : 0.28) + Math.random() * (isSmoke ? 1.55 : 0.75);
                wVelZ[i] = -fwdZ * throwBack + (Math.random() - 0.5) * 0.7;
            } else if (isSmoke) {
                wVelY[i] += 0.65 * clampedDt;
                wPosX[i] += wVelX[i] * clampedDt + Math.sin(tNow * 4.5 + wSpin[i]) * clampedDt * 0.45;
                wPosY[i] += wVelY[i] * clampedDt;
                wPosZ[i] += wVelZ[i] * clampedDt + Math.cos(tNow * 3.8 + wSpin[i]) * clampedDt * 0.35;
            } else {
                wVelY[i] -= (leafy ? 0.4 : 1.45) * clampedDt;
                wPosX[i] += wVelX[i] * clampedDt;
                wPosY[i] = Math.max(gy + 0.05, wPosY[i] + wVelY[i] * clampedDt);
                wPosZ[i] += wVelZ[i] * clampedDt;
            }
            let wx = wPosX[i], wy = wPosY[i], wz = wPosZ[i];
            let rx = wSpin[i] + tNow * 4.2, ry = wSpin[i] * 1.7 + tNow * 2.9, rz = tNow * 2.0;
            let sc = Math.max(0.01, Math.sin(wLife[i] * Math.PI) * (isSmoke ? 1.15 : (leafy ? (i % 3 ? 0.001 : 0.55) : 0.90)));
            if (tailBlend > 0.005) {
                const tu = wraithF >= spinF ? (0.22 + (i / (WAKE_LEAVES - 1)) * 0.78) : (0.14 + (i / (WAKE_LEAVES - 1)) * 0.86);
                const vo = evalConicalVortex(tu, i * 2.39996, (i % 17) / 17, vortexSpin);
                wx += (vo.x - wx) * tailBlend;
                wy += (vo.y - wy) * tailBlend;
                wz += (vo.z - wz) * tailBlend;
                rx += (vo.rx - rx) * tailBlend;
                ry += (vo.ry - ry) * tailBlend;
                rz += (vo.rz - rz) * tailBlend;
                sc += (vo.sc - sc) * tailBlend;
            }
            _vPos.set(wx, wy, wz); _e.set(rx, ry, rz); _q.setFromEuler(_e); _vSc.setScalar(Math.max(0.01, sc));
            _m4.compose(_vPos, _q, _vSc);
            rig.wakeMesh.setMatrixAt(i, _m4);
        }
        rig.wakeMesh.instanceMatrix.needsUpdate = true;

        // 4. Deform 3D Conical Helix Shell, 3x Crossed 4-Phase Flipbook Blades & Radial Burst Ring along trail spine
        const showShell = hState.visible && wraithF > 0.02;
        rig.wraithConeMesh.visible = showShell;
        rig.wraithFlipMesh.visible = showShell;
        rig.wraithBurstMesh.visible = showShell;
        if (showShell) {
            const tp = rig.wraithTexSet?.[hState.surfaceMode] || rig.wraithTexSet?.smoke_fire;
            if (tp) {
                if (rig.wraithConeMat.map !== tp.coneStripTex) { rig.wraithConeMat.map = tp.coneStripTex; rig.wraithConeMat.needsUpdate = true; }
                if (rig.wraithBurstMat.map !== tp.burstTex) { rig.wraithBurstMat.map = tp.burstTex; rig.wraithBurstMat.needsUpdate = true; }
                const fIdx = Math.floor(tNow * 12) % Math.max(1, tp.flipbook?.length || 1);
                if (tp.flipbook?.[fIdx] && rig.wraithFlipMat.map !== tp.flipbook[fIdx]) {
                    rig.wraithFlipMat.map = tp.flipbook[fIdx]; rig.wraithFlipMat.needsUpdate = true;
                }
            }
            const veil = leafy ? (crow ? 0 : 0.12) : 1;                       // leaves make their own comet
            rig.wraithConeMat.opacity = wraithF * 0.78 * veil;
            rig.wraithFlipMat.opacity = wraithF * 0.88 * veil;
            rig.wraithBurstMat.opacity = wraithF * 0.68 * veil;

            const sampleSpine = (u, out) => {
                const uu = kClamp(u, 0, 1), f = uu * (TRAIL_NODES - 1);
                const i0 = Math.floor(f), i1 = Math.min(TRAIL_NODES - 1, i0 + 1), fr = f - i0;
                const px = trailX[i0] + (trailX[i1] - trailX[i0]) * fr;
                const py = trailY[i0] + (trailY[i1] - trailY[i0]) * fr;
                const pz = trailZ[i0] + (trailZ[i1] - trailZ[i0]) * fr;
                const ip = Math.max(0, i0 - 1), inx = Math.min(TRAIL_NODES - 1, i0 + 2);
                let tx = trailX[ip] - trailX[inx], ty = trailY[ip] - trailY[inx], tz = trailZ[ip] - trailZ[inx];
                const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
                let nx = tz, nz = -tx, nl = Math.hypot(nx, nz);
                if (nl < 0.001) { nx = 1; nz = 0; nl = 1; }
                nx /= nl; nz /= nl;
                const bx = ty * nz, by = tz * nx - tx * nz, bz = -ty * nx;
                const r = uu < 0.14 ? 0.42 * Math.sin((uu / 0.14) * Math.PI * 0.5) : 0.42 * Math.pow(Math.max(0, 1 - (uu - 0.14) / 0.86), 1.38);
                out.px = px; out.py = py; out.pz = pz; out.nx = nx; out.nz = nz; out.bx = bx; out.by = by; out.bz = bz; out.r = r;
                out.tx = tx; out.ty = ty; out.tz = tz;
            };
            const spOut = { px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0, nx: 1, nz: 0, bx: 0, by: 1, bz: 0, r: 0 };
            const cPos = rig.wraithConeGeo.attributes.position.array;
            const cUv = rig.wraithConeGeo.attributes.uv.array;
            for (let i = 0; i <= rig.CONE_LEN; i++) {
                const u = i / rig.CONE_LEN;
                sampleSpine(u, spOut);
                for (let j = 0; j <= rig.CONE_RAD; j++) {
                    const v = j / rig.CONE_RAD, ang = v * Math.PI * 2 + u * 5.2 - vortexSpin;
                    const cs = Math.cos(ang), sn = Math.sin(ang);
                    const vi = i * (rig.CONE_RAD + 1) + j;
                    cPos[vi * 3] = spOut.px + (spOut.nx * cs + spOut.bx * sn) * spOut.r;
                    cPos[vi * 3 + 1] = spOut.py + (spOut.by * sn) * spOut.r;
                    cPos[vi * 3 + 2] = spOut.pz + (spOut.nz * cs + spOut.bz * sn) * spOut.r;
                    cUv[vi * 2 + 1] = v + u * 1.4 - vortexSpin * 0.16;
                }
            }
            rig.wraithConeGeo.attributes.position.needsUpdate = true;
            rig.wraithConeGeo.attributes.uv.needsUpdate = true;

            const fPos = rig.wraithFlipGeo.attributes.position.array;
            for (let b = 0; b < rig.FLIP_BLADES; b++) {
                const bAng = (b / rig.FLIP_BLADES) * Math.PI + vortexSpin * 0.25;
                const cs = Math.cos(bAng), sn = Math.sin(bAng);
                const base = b * (rig.FLIP_LEN + 1) * 2;
                for (let i = 0; i <= rig.FLIP_LEN; i++) {
                    sampleSpine(i / rig.FLIP_LEN, spOut);
                    const w = Math.max(0.03, spOut.r * 1.24);
                    const ox = (spOut.nx * cs + spOut.bx * sn) * w;
                    const oy = (spOut.by * sn) * w;
                    const oz = (spOut.nz * cs + spOut.bz * sn) * w;
                    const vi = base + i * 2;
                    fPos[vi * 3] = spOut.px - ox; fPos[vi * 3 + 1] = spOut.py - oy; fPos[vi * 3 + 2] = spOut.pz - oz;
                    fPos[(vi + 1) * 3] = spOut.px + ox; fPos[(vi + 1) * 3 + 1] = spOut.py + oy; fPos[(vi + 1) * 3 + 2] = spOut.pz + oz;
                }
            }
            rig.wraithFlipGeo.attributes.position.needsUpdate = true;

            sampleSpine(0.14, spOut);
            rig.wraithBurstMesh.position.set(spOut.px, spOut.py, spOut.pz);
            rig.wraithBurstMesh.lookAt(spOut.px + spOut.tx, spOut.py + spOut.ty, spOut.pz + spOut.tz);
            rig.wraithBurstMesh.rotateZ(-vortexSpin * 0.8);
            rig.wraithBurstMesh.scale.setScalar(0.85 + Math.sin(tNow * 10) * 0.08);
        }
    };

    setSurfaceMode(hState.surfaceMode);
    setVisible(hState.visible);

    return {
        rig, state: hState,
        setVisible, setSurfaceMode, applyPalette, setCoreSkeletonVisible,
        evalConicalVortex,
        setWraithMorph(val) { hState.wraithMorph = kClamp(Number(val) || 0, 0, 1); return hState.wraithMorph; },
        setWraithOnRun(val) { hState.wraithOnRun = Boolean(val); return hState.wraithOnRun; },
        triggerSpinJump(dur = 1.75) { hState.testJumpTimer = dur; return true; },
        triggerWraithSprint(dur = 2.2, preserveSurface = false) {
            hState.testWraithTimer = dur;
            if (!preserveSurface && hState.surfaceMode !== 'smoke_fire') setSurfaceMode('smoke_fire');
            return true;
        },
        triggerSlam(dur = 2.05) {
            hState.slamTimer = dur;
            if (hState.surfaceMode === 'leaves' && hState.palette === 'autumn') {
                rig.mapleVfx?.trigger?.('autumn_tempest', { origin: { x: hState.lastX, y: hState.lastY, z: hState.lastZ }, yaw: hState.lastYaw });
            }
            return true;
        },
        triggerMapleAbility(abilityId = 'maple_beam', aOpts = {}) {
            if (!rig.mapleVfx) return { ok: false, reason: 'No scene attached' };
            return rig.mapleVfx.trigger(abilityId, {
                origin: aOpts.origin || { x: hState.lastX, y: hState.lastY, z: hState.lastZ },
                yaw: aOpts.yaw ?? hState.lastYaw,
                duration: aOpts.duration
            });
        },
        update
    };
}


