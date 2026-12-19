// ============================================================================
// Dark Forest Engine - Small Magic 1:1 Procedural Spells, Sigils & Wildflowers
// Replicated from Small Magic (sigil.js, stroke.js, blast.js, hole.js, cleave.js, shrine.js, grass.js)
// File: src/render_core/small_magic_vfx.js
// ============================================================================

export const SMALL_MAGIC_SIGIL_GLSL = `
float sgGlyph(float id, vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  float g = mod(floor(id), 32.0);
  return texture2D(tRunes, (vec2(mod(g, 8.0), 3.0 - floor(g / 8.0)) + uv) / vec2(8.0, 4.0)).r;
}
float sgLine(float d, float w, float px) {
  float ww = max(w, px * 0.75);
  return (1.0 - smoothstep(ww - px * 0.75, ww + px * 0.75, d)) * min(1.0, w / ww);
}
float sigil(vec2 c, float sides, float turn, float written, float px) {
  float r = length(c);
  if (r > 1.0 || written <= 0.0) return 0.0;
  float a = atan(c.y, c.x), seg = 6.2832 / sides, I = 0.0;
  I += sgLine(abs(r - 0.972), 0.02, px) + sgLine(abs(r - 0.9), 0.006, px);
  float ta = (a + turn * 0.3) / 6.2832 * 96.0;
  I += sgLine(abs(fract(ta) - 0.5) / 96.0 * 6.2832 * r, 0.004, px) * step(0.908, r) * step(r, 0.927 + 0.022 * step(mod(floor(ta), 8.0), 0.5));
  float k1 = (a + turn) / 6.2832 * 22.0;
  I += sgGlyph(floor(k1) * 5.0 + 3.0, vec2(fract(k1) * 1.16 - 0.08, (r - 0.757) / 0.13));
  I += sgLine(abs(r - 0.742), 0.006, px);
  I += sgLine(abs(r - 0.705), 0.005, px) * step(0.36, fract((a - turn * 0.6) / 6.2832 * 30.0));
  float a2 = a - turn * 0.7, f = floor(a2 / seg + 0.5), al = a2 - f * seg, am = a2 + seg * 0.5;
  am -= floor(am / seg + 0.5) * seg;
  float dR = length(r * vec2(cos(al), sin(al)) - vec2(0.66, 0.0));
  float clear = smoothstep(0.088, 0.1, dR) * step(r, 0.672);
  I += sgLine(abs(r * cos(am) - 0.66 * cos(seg * 0.5)), 0.006, px) * clear;
  float star = 9.0, rose = 9.0;
  for (int j = -1; j <= 1; j++) {
    float aj = al + float(j) * seg; vec2 p = r * vec2(cos(aj), sin(aj));
    if (sides > 3.5) star = min(star, abs(p.x - 0.66 * cos(seg)) + step(seg, abs(aj)) * 9.0);
    rose = min(rose, abs(length(p - vec2(0.33, 0.0)) - 0.33));
  }
  if (sides < 3.5) star = abs(r * cos(al) - 0.66 * cos(seg * 0.5));
  I += sgLine(star, 0.005, px) * clear * 0.9 + sgLine(rose, 0.004, px) * clear * step(0.37, r) * 0.55;
  vec2 q = r * vec2(cos(al), sin(al)) - vec2(0.66, 0.0);
  I += sgLine(abs(dR - 0.088), 0.006, px) + sgGlyph(f * 7.0 + 11.0, vec2(q.y, q.x) / 0.125 + 0.5) * step(dR, 0.08);
  I += sgLine(abs(r - 0.36), 0.007, px) + sgLine(abs(r - 0.335), 0.004, px) + sgLine(abs(r - 0.225), 0.005, px);
  float k2 = (a - turn * 1.3) / 6.2832 * 12.0;
  I += sgGlyph(floor(k2) * 3.0 + 17.0, vec2(fract(k2) * 1.2 - 0.1, (r - 0.238) / 0.088));
  float a3 = a + turn * 1.1 + seg * 0.5; a3 -= floor(a3 / seg + 0.5) * seg;
  I += sgLine(abs(r * cos(a3) - 0.2 * cos(seg * 0.5)), 0.005, px) * step(r, 0.205);
  I += (1.0 - smoothstep(0.035, 0.05, r)) * 1.5 + sgLine(abs(r - 0.085), 0.004, px);
  float zone = r > 0.89 ? 0.0 : r > 0.69 ? 1.0 : r > 0.345 ? 2.0 : 3.0;
  float pz = clamp(written * 4.6 - zone, 0.0, 1.0);
  float af = fract(a / 6.2832 + 0.27 * zone + 0.5);
  return I * (step(af, pz) + (1.0 - step(1.0, pz)) * step(0.001, pz) * exp(-(af - pz) * (af - pz) * 1600.0) * 2.5);
}
`;

export const SMALL_MAGIC_BLAST_HEIGHTS = Object.freeze([3.5, 7.5, 11.5, 16, 21, 27]);
export const SMALL_MAGIC_BLAST_RADII = Object.freeze([9, 4.8, 7.2, 3.8, 11.5, 3]);
export const SMALL_MAGIC_BLAST_SIDES = Object.freeze([3, 4, 6, 5, 8, 3]);

let _cachedRuneAtlas = null;

export function createRuneAtlasTexture(THREE) {
    if (!THREE) return null;
    if (_cachedRuneAtlas) return _cachedRuneAtlas;
    const runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟᚠᚦᚱᚹᛉᛏᛗᛟ';
    if (typeof document !== 'undefined' && THREE.CanvasTexture) {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 256;
        const ctx = c.getContext?.('2d');
        if (ctx && typeof ctx.fillText === 'function' && typeof ctx.fillRect === 'function') {
            ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, 512, 256);
            ctx.fillStyle = '#ffffff'; ctx.font = 'bold 46px serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            for (let i = 0; i < 32; i++) {
                ctx.fillText(runes[i % runes.length], (i % 8) * 64 + 32, Math.floor(i / 8) * 64 + 34);
            }
            const tex = new THREE.CanvasTexture(c);
            tex.wrapS = THREE.ClampToEdgeWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
            tex.needsUpdate = true; _cachedRuneAtlas = tex; return tex;
        }
    }
    const data = new Uint8Array(64 * 32 * 4);
    for (let i = 0; i < 64 * 32; i++) {
        const lx = (i % 64) % 8, ly = Math.floor(i / 64) % 8;
        const on = (lx === 3 || lx === 4 || (ly === 2 && lx > 2) || (ly === 5 && lx < 5)) ? 255 : 0;
        data[i * 4] = on; data[i * 4 + 1] = on; data[i * 4 + 2] = on; data[i * 4 + 3] = 255;
    }
    const dt = new THREE.DataTexture(data, 64, 32, THREE.RGBAFormat);
    dt.needsUpdate = true; _cachedRuneAtlas = dt; return dt;
}
export function strokeGlare(t) {
    return t < 0.055 ? 1.7 : t < 0.09 ? 0.3 : t < 0.15 ? 1.15 : t < 0.185 ? 0.25 : t < 0.4 ? 0.75 * Math.pow(1 - (t - 0.185) / 0.215, 1.5) : 0;
}

function smSeedRng(seed) {
    let a = (seed * 2654435761) >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function jagPath(out, a, b, levels, amp, coarse, fine, split, flat = 0.8) {
    const n = (1 << levels) + 1, last = (n - 1) * 3;
    out[0] = a.x; out[1] = a.y; out[2] = a.z;
    out[last] = b.x; out[last + 1] = b.y; out[last + 2] = b.z;
    for (let step = n - 1, level = 0, k = amp; step > 1; step >>= 1, level++, k *= 0.66) {
        const half = step >> 1, r = level < split ? coarse : fine;
        for (let i = half; i < n - 1; i += step) {
            const p = (i - half) * 3, q = (i + half) * 3, m = i * 3;
            out[m] = (out[p] + out[q]) * 0.5 + (r() * 2 - 1) * k;
            out[m + 1] = (out[p + 1] + out[q + 1]) * 0.5 + (r() * 2 - 1) * k * flat;
            out[m + 2] = (out[p + 2] + out[q + 2]) * 0.5 + (r() * 2 - 1) * k;
        }
    }
    return n;
}

export function createSmallMagicStrokes(THREE, scene, sampleHeight = null, { segs = 1024 } = {}) {
    if (!THREE || !scene || !THREE.ShaderMaterial) return null;
    const SEGS = segs, V4 = SEGS * 4;
    const at = new Float32Array(V4 * 3), prev = new Float32Array(V4 * 3), next = new Float32Array(V4 * 3);
    const look = new Float32Array(V4 * 4), col = new Float32Array(V4 * 4);
    const index = V4 <= 65535 ? new Uint16Array(SEGS * 6) : new Uint32Array(SEGS * 6);
    for (let s = 0; s < SEGS; s++) index.set([s * 4, s * 4 + 1, s * 4 + 2, s * 4 + 1, s * 4 + 3, s * 4 + 2], s * 6);

    const g = new THREE.BufferGeometry(), attr = {};
    for (const [name, array, size] of [['position', at, 3], ['aPrev', prev, 3], ['aNext', next, 3], ['aLook', look, 4], ['aCol', col, 4]]) {
        attr[name] = new THREE.BufferAttribute(array, size);
        if (THREE.DynamicDrawUsage !== undefined) attr[name].setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, attr[name]);
    }
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.setDrawRange(0, 0);

    const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: `
            attribute vec3 aPrev; attribute vec3 aNext; attribute vec4 aLook; attribute vec4 aCol;
            varying float vSide; varying float vPow; varying vec3 vCol;
            void main() {
                vec3 dir = normalize(aNext - aPrev + vec3(1e-5, 0.0, 0.0));
                vec3 toEye = normalize(cameraPosition - position + vec3(0.0, 1e-4, 0.0));
                vec3 side = normalize(cross(dir, toEye) + vec3(0.0, 1e-4, 0.0));
                float width = max(aLook.y, length(cameraPosition - position) * 0.0045);
                vSide = aLook.x; vPow = aLook.z; vCol = aCol.rgb;
                gl_Position = projectionMatrix * viewMatrix * vec4(position + side * (aLook.x * width), 1.0);
            }`,
        fragmentShader: `
            varying float vSide; varying float vPow; varying vec3 vCol;
            void main() {
                float d = abs(vSide), core = exp(-d * d * 14.0), halo = exp(-d * d * 2.8) * 0.65;
                vec3 c = mix(vCol, vec3(1.0, 0.99, 0.96), clamp(core * 1.15, 0.0, 1.0));
                float a = clamp((core + halo) * vPow, 0.0, 1.0);
                if (a < 0.01) discard;
                gl_FragColor = vec4(c * (1.2 + vPow * 0.8), a);
            }`
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'small_magic_strokes'; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 10;
    scene.add(mesh);

    const all = [], strikeOf = (t) => (t < 0.09 ? 0 : t < 0.185 ? 1 : 2);
    const buildBolt = (s) => {
        s.strands = [];
        const coarse = smSeedRng(s.seed), fine = smSeedRng(s.seed + 97 * (s.struck + 1)), dist = s.a.distanceTo(s.b);
        const main = new Float32Array(((1 << 4) + 1) * 3);
        const n = jagPath(main, s.a, s.b, 4, Math.min(2.4, Math.max(0.28, dist * 0.14)) * s.amp, coarse, fine, 2, 0.75);
        s.strands.push({ pts: main, n, w0: 0.11 * s.wide, w1: 0.06 * s.wide, p0: 1.0, p1: 0.85 });
        for (let f = 0; f < Math.min(6, Math.max(1, Math.round(3 * s.forks))); f++) {
            const idx = 2 + Math.floor(coarse() * (n - 4));
            const st = new THREE.Vector3(main[idx * 3], main[idx * 3 + 1], main[idx * 3 + 2]);
            const end = st.clone().add(new THREE.Vector3((fine() - 0.5) * dist * 0.42, (fine() - 0.65) * dist * 0.3, (fine() - 0.5) * dist * 0.42));
            const fp = new Float32Array(((1 << 3) + 1) * 3);
            s.strands.push({ pts: fp, n: jagPath(fp, st, end, 3, Math.max(0.16, dist * 0.06), fine, fine, 1, 0.8), w0: 0.055 * s.wide, w1: 0.012 * s.wide, p0: 0.78, p1: 0.15 });
        }
    };
    const buildCrawl = (s) => {
        s.strands = [];
        const r = smSeedRng(s.seed + 53 * (s.struck + 1));
        for (let k = 0; k < s.many; k++) {
            const a0 = r() * Math.PI * 2, a1 = a0 + (r() - 0.5) * 2.4;
            const y0 = s.low + r() * (s.high - s.low), y1 = s.low + r() * (s.high - s.low);
            const p0 = new THREE.Vector3(s.body.x + Math.cos(a0) * s.r, (s.body.y || 0) + y0, s.body.z + Math.sin(a0) * s.r);
            const p1 = new THREE.Vector3(s.body.x + Math.cos(a1) * s.r, (s.body.y || 0) + y1, s.body.z + Math.sin(a1) * s.r);
            const fp = new Float32Array(((1 << 3) + 1) * 3);
            s.strands.push({ pts: fp, n: jagPath(fp, p0, p1, 3, s.r * 0.55, r, r, 1, 0.9), w0: 0.032, w1: 0.015, p0: 0.92, p1: 0.4 });
        }
    };
    const buildEarth = (s) => {
        s.strands = [];
        const r = smSeedRng(s.seed + 71 * (s.struck + 1));
        for (let k = 0; k < s.many; k++) {
            const ang = (k / s.many) * Math.PI * 2 + r() * 0.9, rad = s.far * (0.65 + r() * 0.6);
            const ex = s.at.x + Math.cos(ang) * rad, ez = s.at.z + Math.sin(ang) * rad;
            const ey = sampleHeight ? sampleHeight(ex, ez) + 0.08 : (s.at.y || 0) + 0.08;
            const fp = new Float32Array(((1 << 3) + 1) * 3);
            s.strands.push({ pts: fp, n: jagPath(fp, s.at, new THREE.Vector3(ex, ey, ez), 3, rad * 0.16, r, r, 1, 0.18), w0: 0.055 * s.wide, w1: 0.012 * s.wide, p0: 0.95, p1: 0.12 });
        }
    };
    const write = () => {
        let seg = 0;
        for (const s of all) {
            const power = s.kind === 'bolt' ? strokeGlare(Math.min(0.4, s.t * 0.4 / s.lasts)) : Math.max(0, 1 - s.t / s.lasts);
            if (power <= 0) continue;
            for (const st of s.strands) {
                const pts = st.pts, n = st.n;
                for (let i = 0; i < n - 1 && seg < SEGS; i++, seg++) {
                    for (let v = 0; v < 4; v++) {
                        const end = v >> 1, j = i + end, f = j / (n - 1), o = (seg * 4 + v) * 3, q = (seg * 4 + v) * 4;
                        const pj = Math.max(0, j - 1), nj = Math.min(n - 1, j + 1);
                        at[o] = pts[j * 3]; at[o + 1] = pts[j * 3 + 1]; at[o + 2] = pts[j * 3 + 2];
                        prev[o] = pts[pj * 3]; prev[o + 1] = pts[pj * 3 + 1]; prev[o + 2] = pts[pj * 3 + 2];
                        next[o] = pts[nj * 3]; next[o + 1] = pts[nj * 3 + 1]; next[o + 2] = pts[nj * 3 + 2];
                        look[q] = (v & 1) ? 1 : -1; look[q + 1] = st.w0 + (st.w1 - st.w0) * f;
                        look[q + 2] = power * (st.p0 + (st.p1 - st.p0) * f); look[q + 3] = 0;
                        col[q] = s.colour[0]; col[q + 1] = s.colour[1]; col[q + 2] = s.colour[2]; col[q + 3] = end;
                    }
                }
            }
        }
        g.setDrawRange(0, seg * 6);
        for (const k of Object.keys(attr)) {
            if (typeof attr[k].clearUpdateRanges === 'function') { attr[k].clearUpdateRanges(); attr[k].addUpdateRange(0, seg * 4 * attr[k].itemSize); }
            attr[k].needsUpdate = true;
        }
        mesh.visible = seg > 0;
        return seg;
    };
    let count = 0;
    return {
        mesh, glare: strokeGlare,
        get count() { return count; },
        bolt(a, b, colour = [0.45, 0.78, 1.0], opts = {}) {
            const s = { kind: 'bolt', a: a.clone(), b: b.clone(), colour, seed: opts.seed || (1 + Math.floor(Math.random() * 1e6)), t: 0, lasts: opts.lasts ?? 0.4, struck: 0, strands: [], wide: opts.wide ?? 1, amp: opts.amp ?? 1, forks: opts.forks ?? 1 };
            buildBolt(s); all.push(s); count = write(); return s;
        },
        crawl(body, colour = [0.45, 0.82, 1.0], opts = {}) {
            const s = { kind: 'crawl', body, colour, r: opts.r ?? 0.48, low: opts.low ?? 0.2, high: opts.high ?? 1.75, lasts: opts.lasts ?? 0.55, many: opts.many ?? 5, seed: 1 + Math.floor(Math.random() * 1e6), t: 0, struck: 0, every: 0.045, strands: [] };
            buildCrawl(s); all.push(s); count = write(); return s;
        },
        earth(atPos, colour = [0.45, 0.82, 1.0], opts = {}) {
            const s = { kind: 'earth', at: atPos.clone(), colour, far: opts.far ?? 2.4, lasts: opts.lasts ?? 0.35, many: opts.many ?? 6, wide: opts.wide ?? 1, seed: 1 + Math.floor(Math.random() * 1e6), t: 0, struck: 0, every: 0.06, strands: [] };
            buildEarth(s); all.push(s); count = write(); return s;
        },
        update(dt) {
            if (!all.length) { if (count) count = write(); return 0; }
            for (let i = all.length - 1; i >= 0; i--) {
                const s = all[i]; s.t += dt;
                if (s.t >= s.lasts) { all.splice(i, 1); continue; }
                const now = s.kind === 'bolt' ? strikeOf(s.t * 0.4 / s.lasts) : Math.floor(s.t / s.every);
                if (now !== s.struck) { s.struck = now; (s.kind === 'bolt' ? buildBolt : s.kind === 'crawl' ? buildCrawl : buildEarth)(s); }
            }
            count = write();
            return count;
        }
    };
}
/**
 * Exact 1:1 Small Magic grass.js procedural multi-species wildflowers (poppy, cornflower, daisy, buttercup, clover).
 * Zero image textures; crisp procedural petal shapes with fwidth anti-aliasing and distance fade.
 */
export function createProceduralWildflowers(THREE, scene, opts = {}) {
    if (!THREE || !scene || !THREE.InstancedMesh || !THREE.ShaderMaterial) return null;
    const maxCount = opts.count ?? 420;
    const radius = opts.radius ?? 26;
    const sampleHeight = opts.sampleHeight || (() => 0);
    const isBlocked = opts.isBlocked || (() => false);

    const headGeo = new THREE.PlaneGeometry(0.18, 0.18, 1, 1);
    const uniforms = {
        uTime: { value: 0 },
        uFade: { value: new THREE.Vector3(opts.fadeStart ?? 22, opts.fadeEnd ?? 44, 10) }
    };
    const mat = new THREE.ShaderMaterial({
        uniforms,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexShader: `
            attribute vec4 aFlower;
            uniform float uTime;
            uniform vec3 uFade;
            varying vec2 vC;
            varying vec4 vFlower;
            void main() {
                vec4 instW = modelMatrix * (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0));
                float d = distance(instW.xz, cameraPosition.xz);
                float keep = 1.0 - smoothstep(uFade.x, uFade.y, d + (aFlower.y - 0.5) * uFade.z);
                float sway = sin(uTime * 2.4 + aFlower.y * 19.0 + instW.x * 0.7) * 0.06;
                instW.x += sway; instW.z += sway * 0.5;
                vec4 mv = viewMatrix * instW;
                mv.xy += position.xy * (aFlower.z * keep);
                vC = position.xy * 11.11;
                vFlower = aFlower;
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: `
            varying vec2 vC;
            varying vec4 vFlower;
            void main() {
                float r = length(vC);
                float ang = atan(vC.y, vC.x) + vFlower.y * 6.2832;
                float petals = vFlower.x;
                float lobe = 0.72 + 0.28 * cos(ang * petals);
                float edge = r / max(0.25, lobe);
                float aa = fwidth(edge) + 0.02;
                float alpha = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, edge);
                if (alpha < 0.05) discard;
                vec3 col = vec3(0.91, 0.27, 0.18);
                if (vFlower.w > 0.5 && vFlower.w < 1.5) col = vec3(0.25, 0.44, 0.90);
                else if (vFlower.w >= 1.5 && vFlower.w < 2.5) col = vec3(1.00, 0.96, 0.89);
                else if (vFlower.w >= 2.5 && vFlower.w < 3.5) col = vec3(0.97, 0.81, 0.16);
                else if (vFlower.w >= 3.5) col = vec3(0.94, 0.60, 0.78);
                float eyeMask = 1.0 - smoothstep(0.22, 0.34, r);
                vec3 eyeCol = vFlower.w < 0.5 ? vec3(0.05, 0.04, 0.06) : vec3(0.92, 0.54, 0.06);
                gl_FragColor = vec4(mix(col, eyeCol, eyeMask), alpha);
            }
        `
    });

    const mesh = new THREE.InstancedMesh(headGeo, mat, maxCount);
    mesh.name = 'small_magic_wildflowers';
    mesh.frustumCulled = false;
    const flowerAttr = new Float32Array(maxCount * 4);
    const petalCounts = [4, 8, 13, 5, 6];
    const dummy = new THREE.Object3D();
    const r = smSeedRng(opts.seed ?? 4207);
    const aspectCfg = opts.aspectConfig || null;
    let placed = 0;
    for (let i = 0; i < maxCount && placed < maxCount; i++) {
        const a = r() * Math.PI * 2, rad = (opts.minRadius ?? 2.8) + Math.sqrt(r()) * radius;
        const wx = (opts.cx ?? 0) + Math.cos(a) * rad, wz = (opts.cz ?? 0) + Math.sin(a) * rad;
        if (isBlocked(wx, wz)) continue;
        let aspScale = 1.0;
        if (aspectCfg && typeof ProceduralForestSystem !== 'undefined' && typeof ProceduralForestSystem.sampleTerrainNormal === 'function') {
            const norm = ProceduralForestSystem.sampleTerrainNormal(wx, wz, sampleHeight, 0.65);
            const asp = ProceduralForestSystem.computeSlopeAspectFactor(norm, aspectCfg, wx, wz);
            if ((aspectCfg.aspectStrength ?? 1) > 0 && r() > Math.min(1.0, asp.densityMult)) continue;
            aspScale = asp.scaleMult;
        }
        const wy = sampleHeight(wx, wz) + 0.28 + r() * 0.26;
        dummy.position.set(wx, wy, wz);
        dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        mesh.setMatrixAt(placed, dummy.matrix);
        const kind = Math.floor(r() * 5);
        flowerAttr[placed * 4] = petalCounts[kind];
        flowerAttr[placed * 4 + 1] = r();
        flowerAttr[placed * 4 + 2] = (0.75 + r() * 0.65) * aspScale;
        flowerAttr[placed * 4 + 3] = kind;
        placed++;
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    headGeo.setAttribute('aFlower', new THREE.InstancedBufferAttribute(flowerAttr, 4));
    scene.add(mesh);
    const basePlaced = placed;
    return {
        mesh, uniforms,
        applyQuality(q) { if (q) mesh.count = Math.max(16, Math.round(basePlaced * Math.max(0.2, q.grass ?? 1.0))); },
        update(elapsed) { uniforms.uTime.value = elapsed; },
        dispose() { scene.remove(mesh); headGeo.dispose?.(); mat.dispose?.(); }
    };
}
function createSigilMesh(THREE, runeTex, sides, turn, colorVec) {
    const geo = new THREE.PlaneGeometry(2, 2);
    geo.rotateX(-Math.PI * 0.5);
    const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: {
            tRunes: { value: runeTex }, uNow: { value: 0 }, uOn: { value: 0 },
            uSides: { value: sides }, uTurn: { value: turn }, uWhite: { value: 0 }, uWritten: { value: 0 },
            uHue: { value: new THREE.Vector3(colorVec[0], colorVec[1], colorVec[2]) }
        },
        vertexShader: `varying vec2 vC; void main() { vC = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
            varying vec2 vC;
            uniform sampler2D tRunes; uniform float uNow, uOn, uSides, uTurn, uWhite, uWritten; uniform vec3 uHue;
            ${SMALL_MAGIC_SIGIL_GLSL}
            void main() {
                float r = length(vC); if (r > 1.0) discard;
                float I = sigil(vC, uSides, uNow * uTurn, uWritten, max(0.008, length(fwidth(vC))));
                vec3 hue = mix(uHue, vec3(3.4, 3.0, 2.5), uWhite);
                vec3 col = hue * min(I, 1.6) + vec3(1.6, 1.3, 0.9) * max(I - 0.8, 0.0);
                col += hue * (0.16 * exp(-(r - 0.94) * (r - 0.94) * 400.0) + 0.045 * (1.0 - r)) * smoothstep(0.0, 0.3, uWritten);
                float a = clamp(max(I, 0.22) * uOn, 0.0, 1.0);
                if (a < 0.01) discard;
                gl_FragColor = vec4(col * uOn, a);
            }`
    });
    const m = new THREE.Mesh(geo, mat);
    m.visible = false; m.frustumCulled = false; m.renderOrder = 9;
    return m;
}

export function createSmallMagicSpells(THREE, scene, opts = {}) {
    if (!THREE || !scene || !THREE.ShaderMaterial) return null;
    const sampleHeight = opts.sampleHeight || (() => 0);
    const groundSub = opts.groundEffectSub || null;
    const getGrassUniforms = opts.getGrassUniforms || null;
    const onShake = opts.onShake || null;
    const onFlash = opts.onFlash || null;
    const runeTex = createRuneAtlasTexture(THREE);
    const strokes = createSmallMagicStrokes(THREE, scene, sampleHeight, { segs: opts.strokeSegs ?? 1024 });

    // 1. BLAST (6 stacked sky sigils + boiling fireball + shock ring)
    const blastDiscs = SMALL_MAGIC_BLAST_HEIGHTS.map((h, i) => {
        const m = createSigilMesh(THREE, runeTex, SMALL_MAGIC_BLAST_SIDES[i], (i % 2 ? -1 : 1) * (0.4 + 0.1 * i), [2.8, 0.6, 0.1]);
        scene.add(m); return m;
    });
    const blastCoreMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uCool: { value: 0 }, uAlpha: { value: 0 } },
        vertexShader: `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
            varying vec3 vP; uniform float uTime, uCool, uAlpha;
            void main() {
                float crack = sin(vP.x * 7.0 + uTime * 4.0) * cos(vP.y * 6.5 - uTime * 3.5) * sin(vP.z * 7.0);
                float hot = smoothstep(-0.35, 0.55, crack + (1.0 - uCool) * 0.9);
                vec3 fireC = mix(vec3(2.4, 0.52, 0.08), vec3(3.8, 3.2, 2.2), clamp(1.0 - uCool * 1.15, 0.0, 1.0));
                gl_FragColor = vec4(mix(vec3(0.14, 0.08, 0.08), fireC, hot), uAlpha);
            }`
    });
    const blastCore = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 3), blastCoreMat);
    blastCore.visible = false; blastCore.renderOrder = 10; scene.add(blastCore);
    const blastRing = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 1.0, 64).rotateX(-Math.PI * 0.5),
        new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    blastRing.visible = false; blastRing.renderOrder = 9; scene.add(blastRing);
    const blast = { phase: 'idle', age: 0, center: new THREE.Vector3(), scale: 0.45 };
    // 2. SINGULARITY HOLE (exact hole.js differential-rotation accretion disc + rune rings)
    const holeGroup = new THREE.Group();
    holeGroup.visible = false; scene.add(holeGroup);
    const holeCore = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 18), new THREE.MeshBasicMaterial({ color: 0x020206 }));
    const holeDiscMat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide, transparent: true, depthWrite: false,
        uniforms: { uAge: { value: 0 }, uOn: { value: 0 } },
        vertexShader: `varying vec3 vL; varying vec3 vW; void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `
            uniform float uAge, uOn; varying vec3 vL; varying vec3 vW;
            float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float vn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),u.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),u.x),u.y); }
            void main() {
                float r = length(vL.xz), u = (r - 1.35) / 3.05;
                if (u < 0.0 || u > 1.0) discard;
                float a = atan(vL.z, vL.x) + uAge * 3.2 / pow(max(r, 0.5), 1.5);
                vec2 ring = vec2(cos(a), sin(a));
                float n = vn(ring * 2.2 + vec2(r * 2.2)) * 0.55 + vn(ring * 5.2 + vec2(r * 5.0)) * 0.45;
                float toward = 1.0 + 0.35 * dot(normalize(vec3(-vL.z, 0.0, vL.x)), normalize(cameraPosition - vW));
                float t = (1.0 - u) * (0.28 + 1.45 * n) * toward;
                vec3 c = mix(vec3(0.16, 0.05, 0.62), vec3(0.75, 0.22, 1.5), smoothstep(0.2, 0.26, t));
                c = mix(c, vec3(2.8, 1.5, 0.45), smoothstep(0.36, 0.43, t));
                c = mix(c, vec3(4.4, 4.0, 3.4), smoothstep(0.62, 0.72, t));
                float alpha = smoothstep(0.1, 0.17, t) * smoothstep(0.0, 0.04, u) * uOn;
                if (alpha < 0.03) discard;
                gl_FragColor = vec4(c, alpha);
            }`
    });
    const holeDisc = new THREE.Mesh(new THREE.RingGeometry(1.22, 4.4, 96, 1).rotateX(-Math.PI * 0.5), holeDiscMat);
    const holeRuneTop = createSigilMesh(THREE, runeTex, 6, 0.85, [0.95, 0.45, 2.4]);
    const holeRuneBot = createSigilMesh(THREE, runeTex, 8, -0.65, [0.95, 0.45, 2.4]);
    holeRuneTop.position.y = 1.35; holeRuneBot.position.y = -1.35;
    holeGroup.add(holeCore, holeDisc, holeRuneTop, holeRuneBot);
    const holeWave = new THREE.Mesh(
        new THREE.RingGeometry(0.82, 1.0, 64).rotateX(-Math.PI * 0.5),
        new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    holeWave.visible = false; holeWave.renderOrder = 9; scene.add(holeWave);
    const hole = { phase: 'idle', age: 0, center: new THREE.Vector3(), groundY: 0 };

    // 3. CLEAVE (golden-indigo spatial seam ribbon + expanding cut-plane ring)
    const cleaveGroup = new THREE.Group(); cleaveGroup.visible = false; scene.add(cleaveGroup);
    const cleaveSeamMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const cleaveSeam = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.24), cleaveSeamMat);
    const cleaveRingMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const cleaveRing = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.0, 48), cleaveRingMat);
    cleaveGroup.add(cleaveSeam, cleaveRing);
    const cleave = { active: false, age: 0, red: false };

    // 4. CRIMSON SHRINE (exact shrine.js rising swirling crimson dome + slash pool)
    const shrineDomeMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.BackSide,
        uniforms: { uNow: { value: 0 }, uAlpha: { value: 0 }, uFlash: { value: 0 } },
        vertexShader: `varying vec3 vL; void main() { vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
            varying vec3 vL; uniform float uNow, uAlpha, uFlash;
            float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float vn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),u.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),u.x),u.y); }
            void main() {
                vec3 d = normalize(vL);
                float cl = vn(d.xz * 4.5 + vec2(uNow * 0.28, -uNow * 0.16)) * 0.65 + vn(d.xz * 11.0 - vec2(uNow * 0.4)) * 0.35;
                float band = smoothstep(0.02, 0.32, d.y) * (1.0 - smoothstep(0.55, 0.95, d.y));
                vec3 col = mix(vec3(0.08, 0.01, 0.02), vec3(0.72, 0.06, 0.08), cl * band + 0.22) + vec3(1.2, 0.25, 0.15) * uFlash;
                gl_FragColor = vec4(col, uAlpha * (0.55 + 0.35 * (1.0 - d.y)));
            }`
    });
    const shrineDome = new THREE.Mesh(new THREE.SphereGeometry(1.0, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), shrineDomeMat);
    shrineDome.visible = false; shrineDome.renderOrder = 8; scene.add(shrineDome);
    const shrineRing = createSigilMesh(THREE, runeTex, 8, -0.55, [2.4, 0.12, 0.15]);
    scene.add(shrineRing);
    const shrine = { active: false, age: 0, radius: 14, center: new THREE.Vector3(), slashTimer: 0 };
    let elapsed = 0;

    return {
        strokes, blastDiscs, holeGroup, cleaveGroup, shrineDome,
        castStroke(fromPos, toPos, optsIn = {}) {
            if (!strokes) return null;
            const a = new THREE.Vector3(fromPos.x ?? 0, (fromPos.y ?? 0) + 1.4, fromPos.z ?? 0);
            const b = new THREE.Vector3(toPos.x ?? 0, sampleHeight(toPos.x ?? 0, toPos.z ?? 0) + 0.15, toPos.z ?? 0);
            const col = optsIn.colour || [0.45, 0.82, 1.0];
            strokes.bolt(a, b, col, { wide: optsIn.wide ?? 1.25, forks: optsIn.forks ?? 1.4 });
            strokes.earth(b, col, { far: 2.6, many: 6 });
            if (optsIn.crawlBody) strokes.crawl(optsIn.crawlBody, col);
            groundSub?.applyGroundSurfaceStamp?.(b, 1.8, 'Surface.ScorchedAsh');
            onShake?.(0.32);
            return { ok: true, spell: 'stroke' };
        },
        castBlast(targetPos, scale = 0.45) {
            const x = targetPos?.x ?? 0, z = targetPos?.z ?? 0, y = sampleHeight(x, z);
            blast.phase = 'windup'; blast.age = 0; blast.center.set(x, y, z); blast.scale = scale;
            onShake?.(0.18);
            return { ok: true, spell: 'blast' };
        },
        castSingularity(targetPos) {
            const x = targetPos?.x ?? 0, z = targetPos?.z ?? 0, y = sampleHeight(x, z);
            hole.phase = 'open'; hole.age = 0; hole.groundY = y; hole.center.set(x, y + 4.8, z);
            onShake?.(0.22);
            return { ok: true, spell: 'singularity' };
        },
        castCleave(originPos, yaw = 0, red = false) {
            const fx = Math.sin(yaw), fz = Math.cos(yaw);
            const cx = (originPos?.x ?? 0) + fx * 3.8, cz = (originPos?.z ?? 0) + fz * 3.8;
            const cy = sampleHeight(cx, cz) + 1.35;
            cleave.active = true; cleave.age = 0; cleave.red = Boolean(red);
            cleaveGroup.visible = true; cleaveGroup.position.set(cx, cy, cz);
            cleaveGroup.rotation.set(0, yaw, (Math.random() - 0.5) * 0.55);
            cleaveSeamMat.color.setHex(red ? 0xef4444 : 0xfde047);
            cleaveRingMat.color.setHex(red ? 0x991b1b : 0xf59e0b);
            groundSub?.applyGroundSurfaceStamp?.({ x: cx, z: cz }, 2.1, red ? 'Surface.VoidRift' : 'Surface.ScorchedAsh');
            onShake?.(0.38); onFlash?.(red ? 0.45 : 0.72);
            return { ok: true, spell: 'cleave' };
        },
        castShrine(centerPos, radius = 14) {
            const x = centerPos?.x ?? 0, z = centerPos?.z ?? 0, y = sampleHeight(x, z);
            shrine.active = true; shrine.age = 0; shrine.radius = radius; shrine.slashTimer = 0;
            shrine.center.set(x, y, z);
            groundSub?.applyGroundSurfaceStamp?.({ x, z }, Math.min(5.0, radius * 0.35), 'Surface.VoidRift');
            onShake?.(0.35);
            return { ok: true, spell: 'shrine' };
        },
        castFrost(targetPos, radius = 2.6) {
            groundSub?.applyGroundSurfaceStamp?.({ x: targetPos?.x ?? 0, z: targetPos?.z ?? 0 }, radius, 'Surface.FrozenGround');
            return { ok: true, spell: 'frost' };
        },
        update(dt) {
            elapsed += dt;
            strokes?.update(dt);
            const gU = getGrassUniforms?.();

            if (blast.phase === 'windup') {
                blast.age += dt;
                const u = Math.min(1, blast.age / 1.45);
                for (let i = 0; i < blastDiscs.length; i++) {
                    const m = blastDiscs[i], delay = i * 0.12;
                    const lu = Math.max(0, Math.min(1, (u - delay) / Math.max(0.25, 1 - delay)));
                    m.visible = lu > 0.01;
                    m.position.set(blast.center.x, blast.center.y + SMALL_MAGIC_BLAST_HEIGHTS[i] * blast.scale, blast.center.z);
                    const rad = SMALL_MAGIC_BLAST_RADII[i] * blast.scale * (0.45 + 0.55 * lu);
                    m.scale.set(rad, 1, rad);
                    m.material.uniforms.uNow.value = elapsed; m.material.uniforms.uOn.value = lu;
                    m.material.uniforms.uWritten.value = lu; m.material.uniforms.uWhite.value = Math.max(0, (u - 0.8) * 5.0);
                }
                if (u >= 1.0) {
                    blast.phase = 'boom'; blast.age = 0;
                    groundSub?.applyGroundSurfaceStamp?.(blast.center, 4.2, 'Surface.ScorchedAsh');
                    strokes?.bolt(new THREE.Vector3(blast.center.x, blast.center.y + 16, blast.center.z), blast.center, [1.0, 0.55, 0.15], { wide: 2.0 });
                    onShake?.(0.75); onFlash?.(0.9);
                }
            } else if (blast.phase === 'boom') {
                blast.age += dt;
                const t = blast.age;
                blastDiscs.forEach((m) => { m.visible = t < 0.35; m.material.uniforms.uOn.value = Math.max(0, 1 - t / 0.35); });
                blastCore.visible = t < 2.6;
                const r = 1.2 + Math.pow(Math.min(1, t / 0.55), 0.55) * 4.8;
                blastCore.position.set(blast.center.x, blast.center.y + r * 0.55 + t * 1.1, blast.center.z);
                blastCore.scale.setScalar(r);
                blastCoreMat.uniforms.uTime.value = elapsed; blastCoreMat.uniforms.uCool.value = Math.min(1, t / 2.0); blastCoreMat.uniforms.uAlpha.value = Math.max(0, 1 - t / 2.6);
                blastRing.visible = t < 1.5;
                const shockR = 1.0 + t * 16.0;
                blastRing.position.set(blast.center.x, blast.center.y + 0.14, blast.center.z);
                blastRing.scale.set(shockR, 1, shockR); blastRing.material.opacity = Math.max(0, 1 - t / 1.5) * 0.85;
                if (gU?.uExplosionPos && gU?.uShockwaveRadius && gU?.uShockwaveStrength) {
                    gU.uExplosionPos.value.copy(blast.center); gU.uShockwaveRadius.value = shockR; gU.uShockwaveStrength.value = Math.max(0, 1 - t / 1.5) * 1.4;
                }
                if (t >= 2.8) { blast.phase = 'idle'; blastCore.visible = false; blastRing.visible = false; }
            }
            if (hole.phase === 'open') {
                hole.age += dt;
                const u = Math.min(1, hole.age / 0.55), shutting = hole.age > 3.2;
                const k = shutting ? Math.min(1, (hole.age - 3.2) / 0.55) : 0;
                const sc = (0.35 + 0.65 * u) * (1 - k * 0.88);
                holeGroup.visible = true; holeGroup.position.copy(hole.center); holeGroup.scale.setScalar(sc);
                holeDiscMat.uniforms.uAge.value = elapsed; holeDiscMat.uniforms.uOn.value = 1 - k * k;
                [holeRuneTop, holeRuneBot].forEach((rm) => {
                    rm.visible = true; rm.scale.set(3.4, 1, 3.4);
                    rm.material.uniforms.uNow.value = elapsed; rm.material.uniforms.uOn.value = 0.85 * (1 - k); rm.material.uniforms.uWritten.value = u;
                });
                if (gU?.uPushPos) gU.uPushPos.value.set(hole.center.x, hole.center.z, 12.0, -1.25 * u);
                if (k >= 1.0) {
                    hole.phase = 'burst'; hole.age = 0; holeGroup.visible = false;
                    groundSub?.applyGroundSurfaceStamp?.(hole.center, 3.6, 'Surface.VoidRift');
                    onShake?.(0.65); onFlash?.(0.75);
                }
            } else if (hole.phase === 'burst') {
                hole.age += dt;
                const t = hole.age, wr = 2.0 + t * 24.0;
                holeWave.visible = t < 1.1; holeWave.position.set(hole.center.x, hole.groundY + 0.25, hole.center.z);
                holeWave.scale.set(wr, 1, wr); holeWave.material.opacity = Math.max(0, 1 - t / 1.1) ** 2;
                if (t >= 1.15) { hole.phase = 'idle'; holeWave.visible = false; }
            }

            if (cleave.active) {
                cleave.age += dt;
                const t = cleave.age;
                cleaveSeamMat.opacity = t < 0.85 ? (1 - t / 0.85) : 0;
                cleaveRing.scale.setScalar(0.6 + t * 14.0);
                cleaveRingMat.opacity = Math.max(0, 1 - t / 0.65) * 0.9;
                if (t >= 0.9) { cleave.active = false; cleaveGroup.visible = false; }
            }

            if (shrine.active) {
                shrine.age += dt;
                const t = shrine.age, rise = Math.min(1, t / 0.75), fade = t > 4.2 ? Math.max(0, 1 - (t - 4.2) / 1.1) : 1;
                shrineDome.visible = fade > 0.01; shrineDome.position.copy(shrine.center);
                shrineDome.scale.setScalar(shrine.radius * (0.2 + 0.8 * rise));
                shrineDomeMat.uniforms.uNow.value = elapsed; shrineDomeMat.uniforms.uAlpha.value = rise * fade;
                shrineDomeMat.uniforms.uFlash.value = Math.max(0, 1 - t * 2.5);
                shrineRing.visible = fade > 0.01;
                shrineRing.position.set(shrine.center.x, shrine.center.y + 0.08, shrine.center.z);
                shrineRing.scale.set(shrine.radius * rise, 1, shrine.radius * rise);
                shrineRing.material.uniforms.uNow.value = elapsed; shrineRing.material.uniforms.uOn.value = fade * 0.85; shrineRing.material.uniforms.uWritten.value = rise;
                shrine.slashTimer += dt;
                if (t > 0.5 && t < 4.2 && shrine.slashTimer >= 0.16 && strokes) {
                    shrine.slashTimer = 0;
                    const a = Math.random() * Math.PI * 2, rr = Math.random() * shrine.radius * 0.65;
                    const p0 = new THREE.Vector3(shrine.center.x + Math.cos(a) * rr, shrine.center.y + 0.4 + Math.random() * 3.2, shrine.center.z + Math.sin(a) * rr);
                    const p1 = p0.clone().add(new THREE.Vector3((Math.random() - 0.5) * 5.2, (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 5.2));
                    strokes.bolt(p0, p1, Math.random() < 0.65 ? [1.0, 0.14, 0.12] : [1.0, 0.92, 0.92], { wide: 0.75, lasts: 0.22, forks: 0.5, amp: 0.28 });
                }
                if (t >= 5.4) { shrine.active = false; shrineDome.visible = false; shrineRing.visible = false; }
            }
        }
    };
}

export const SmallMagicVfx = {
    SIGIL_GLSL: SMALL_MAGIC_SIGIL_GLSL,
    BLAST_HEIGHTS: SMALL_MAGIC_BLAST_HEIGHTS,
    BLAST_RADII: SMALL_MAGIC_BLAST_RADII,
    BLAST_SIDES: SMALL_MAGIC_BLAST_SIDES,
    createRuneAtlasTexture,
    strokeGlare,
    createSmallMagicStrokes,
    createProceduralWildflowers,
    createSmallMagicSpells
};

export default SmallMagicVfx;
