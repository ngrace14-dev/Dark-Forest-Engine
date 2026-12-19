// ============================================================================
// Dark Forest Engine - 1:1 Alaskan Night Sky Studio & Volumetric Aurora VFX
// File: src/render_core/alaskan_sky_vfx.js
// ============================================================================

import {
    SKY_DEG2RAD, SKY_RAD2DEG, SKY_MONTHS,
    ALASKAN_LOCATIONS, AURORA_PALETTES_HEX,
    STAR_CATALOG, CONSTELLATION_LINES, CONSTELLATION_NAMES,
    dayOfYearToDate, eqToCelestialVec, bvToRGB, mulberry32,
    getSeasonLabel, formatHours, createAlaskanSkyState, updateEphemeris, buildSkyExportJson
} from '../systems/astronomy_engine.js';

export const ALASKAN_SKY_LOD = Object.freeze({
    skyDomeRadius: 1200,
    skyDomeSegsW: 64,
    skyDomeSegsH: 48,
    starRadius: 860,
    fieldStarCount: 4500,
    moonDist: 540,
    moonRadius: 11.5,
    moonSegsW: 48,
    moonSegsH: 36,
    auroraCurtainCount: 6,
    auroraSegsX: 110,
    auroraSegsY: 20,
    starAtlasSize: 1024
});

export function generateProceduralStarAtlas(THREE, opts = {}) {
    if (!THREE || typeof document === 'undefined') return null;
    const size = opts.size || ALASKAN_SKY_LOD.starAtlasSize;
    const cell = size / 4;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext?.('2d');
    if (!ctx || typeof ctx.createRadialGradient !== 'function' || typeof ctx.save !== 'function' || typeof ctx.clip !== 'function' || typeof ctx.translate !== 'function') return null;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);

    const drawCore = (cx, cy, r, rgb) => {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0.0, 'rgba(255,255,255,1)');
        g.addColorStop(0.14, 'rgba(255,255,255,0.96)');
        g.addColorStop(0.32, `rgba(${rgb},0.78)`);
        g.addColorStop(0.62, `rgba(${rgb},0.22)`);
        g.addColorStop(1.0, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
    };

    const drawSpikes = (cx, cy, count, len, width, rgb, offsetRad = 0, prismatic = false) => {
        for (let i = 0; i < count; i++) {
            const ang = offsetRad + (i / count) * Math.PI * 2;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(ang);
            const g = ctx.createLinearGradient(0, 0, len, 0);
            if (prismatic) {
                g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
                g.addColorStop(0.22, 'rgba(130,225,255,0.92)');
                g.addColorStop(0.44, 'rgba(155,255,140,0.82)');
                g.addColorStop(0.64, 'rgba(255,220,75,0.72)');
                g.addColorStop(0.84, 'rgba(255,65,145,0.48)');
                g.addColorStop(1.0, 'rgba(0,0,0,0)');
            } else {
                g.addColorStop(0.0, 'rgba(255,255,255,0.98)');
                g.addColorStop(0.22, `rgba(${rgb},0.78)`);
                g.addColorStop(0.65, `rgba(${rgb},0.24)`);
                g.addColorStop(1.0, 'rgba(0,0,0,0)');
            }
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(0, -width);
            ctx.lineTo(len, 0);
            ctx.lineTo(0, width);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
    };

    const drawStarburst = (cx, cy, rays, maxLen, rgb, seed, rainbow = false, widthMul = 1.0) => {
        const rand = mulberry32(seed);
        for (let i = 0; i < rays; i++) {
            const ang = (i / rays) * Math.PI * 2 + (rand() - 0.5) * 0.06;
            const len = maxLen * (0.42 + rand() * 0.58);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(ang);
            const hue = (i * 37 + seed * 19) % 360;
            const g = ctx.createLinearGradient(0, 0, len, 0);
            g.addColorStop(0.0, 'rgba(255,255,255,0.78)');
            g.addColorStop(0.32, rainbow ? `hsla(${hue},98%,64%,0.48)` : `rgba(${rgb},0.44)`);
            g.addColorStop(1.0, 'rgba(0,0,0,0)');
            ctx.strokeStyle = g;
            ctx.lineWidth = (0.7 + rand() * 0.95) * widthMul;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(len, 0);
            ctx.stroke();
            ctx.restore();
        }
    };

    const drawHaloRing = (cx, cy, r, thickness, rgb, chromatic = false) => {
        if (chromatic) {
            const bands = [
                { dr: -thickness * 1.1, col: 'rgba(95,120,255,0.34)' },
                { dr: -thickness * 0.5, col: 'rgba(65,220,255,0.36)' },
                { dr: 0, col: 'rgba(130,255,155,0.32)' },
                { dr: thickness * 0.55, col: 'rgba(255,215,75,0.34)' },
                { dr: thickness * 1.1, col: 'rgba(255,75,115,0.32)' }
            ];
            bands.forEach(b => {
                ctx.strokeStyle = b.col;
                ctx.lineWidth = thickness * 0.85;
                ctx.beginPath();
                ctx.arc(cx, cy, Math.max(4, r + b.dr), 0, Math.PI * 2);
                ctx.stroke();
            });
        } else {
            ctx.strokeStyle = `rgba(${rgb},0.42)`;
            ctx.lineWidth = thickness;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();
        }
    };

    const drawLensGhosts = (cx, cy, angle, rgb, hex = false) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        [-72, -46, -24, 28, 52, 78].forEach((offset, idx) => {
            const rad = (idx % 3 === 0) ? 14 : (idx % 2 === 0 ? 10 : 7);
            ctx.fillStyle = `rgba(${rgb},${idx % 2 === 0 ? 0.24 : 0.15})`;
            ctx.beginPath();
            if (hex) {
                for (let s = 0; s < 6; s++) {
                    const a = (s / 6) * Math.PI * 2;
                    const px = offset + Math.cos(a) * rad, py = Math.sin(a) * rad;
                    if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.closePath();
            } else {
                ctx.arc(offset, 0, rad * 0.72, 0, Math.PI * 2);
            }
            ctx.fill();
        });
        ctx.restore();
    };

    const rowColors = ['235,244,255', '85,180,255', '255,172,58', '245,235,255'];
    for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
            const cx = col * cell + cell * 0.5;
            const cy = row * cell + cell * 0.5;
            const rgb = rowColors[row];
            ctx.save();
            ctx.beginPath();
            ctx.rect(col * cell + 2, row * cell + 2, cell - 4, cell - 4);
            ctx.clip();
            ctx.globalCompositeOperation = 'lighter';
            if (row === 0) {
                if (col === 0) { drawHaloRing(cx, cy, 56, 2.0, '210,225,255', false); drawSpikes(cx, cy, 4, 114, 3.6, rgb, 0); drawSpikes(cx, cy, 4, 68, 1.8, rgb, Math.PI / 4); drawCore(cx, cy, 46, rgb); }
                else if (col === 1) { drawStarburst(cx, cy, 42, 112, rgb, 101, false, 0.9); drawSpikes(cx, cy, 4, 116, 3.2, rgb, 0); drawCore(cx, cy, 42, rgb); }
                else if (col === 2) { drawHaloRing(cx, cy, 66, 2.8, rgb, true); drawSpikes(cx, cy, 4, 112, 3.2, rgb, 0); drawSpikes(cx, cy, 4, 82, 1.9, rgb, Math.PI / 4); drawCore(cx, cy, 42, rgb); }
                else { drawStarburst(cx, cy, 34, 104, rgb, 104, true, 1.0); drawSpikes(cx, cy, 4, 114, 3.6, rgb, 0, true); drawSpikes(cx, cy, 4, 84, 2.4, rgb, Math.PI / 4, true); drawCore(cx, cy, 42, rgb); }
            } else if (row === 1) {
                if (col === 0) { drawHaloRing(cx, cy, 58, 2.8, '55,175,255', false); drawSpikes(cx, cy, 4, 114, 3.8, rgb, 0); drawCore(cx, cy, 48, rgb); }
                else if (col === 1) { drawStarburst(cx, cy, 26, 108, rgb, 202, false, 1.0); drawSpikes(cx, cy, 4, 114, 3.2, rgb, 0); drawSpikes(cx, cy, 4, 86, 2.2, rgb, Math.PI / 4); drawCore(cx, cy, 44, rgb); }
                else if (col === 2) { drawHaloRing(cx, cy, 74, 3.2, rgb, true); drawLensGhosts(cx, cy, -Math.PI / 5, '95,220,255', false); drawSpikes(cx, cy, 2, 116, 3.2, '105,225,255', -Math.PI / 5); drawSpikes(cx, cy, 4, 112, 3.4, rgb, 0); drawCore(cx, cy, 46, '110,225,255'); }
                else { drawStarburst(cx, cy, 46, 86, rgb, 204, true, 1.05); drawHaloRing(cx, cy, 54, 4.2, rgb, true); drawSpikes(cx, cy, 4, 112, 3.2, rgb, 0); drawCore(cx, cy, 40, rgb); }
            } else if (row === 2) {
                if (col === 0) { drawStarburst(cx, cy, 18, 78, rgb, 301, false, 0.9); drawSpikes(cx, cy, 4, 114, 4.4, rgb, 0); drawSpikes(cx, cy, 4, 84, 2.8, rgb, Math.PI / 4); drawCore(cx, cy, 52, rgb); }
                else if (col === 1) { drawStarburst(cx, cy, 68, 90, rgb, 302, false, 0.95); drawHaloRing(cx, cy, 80, 3.4, rgb, true); drawCore(cx, cy, 50, rgb); }
                else if (col === 2) { drawHaloRing(cx, cy, 68, 2.8, rgb, true); drawLensGhosts(cx, cy, 0, rgb, true); drawSpikes(cx, cy, 4, 114, 4.0, rgb, 0); drawSpikes(cx, cy, 4, 84, 2.2, rgb, Math.PI / 4); drawCore(cx, cy, 48, rgb); }
                else { drawHaloRing(cx, cy, 40, 2.4, rgb, false); drawHaloRing(cx, cy, 74, 2.8, rgb, true); drawSpikes(cx, cy, 4, 112, 3.6, rgb, 0); drawCore(cx, cy, 46, rgb); }
            } else {
                if (col === 0) { drawSpikes(cx, cy, 4, 116, 4.0, '255,255,255', 0, false); drawSpikes(cx, cy, 4, 98, 4.2, '255,255,255', Math.PI / 4, true); drawCore(cx, cy, 46, '220,235,255'); }
                else if (col === 1) { drawHaloRing(cx, cy, 42, 2.6, '255,220,185', true); drawHaloRing(cx, cy, 64, 2.8, '255,220,185', true); drawHaloRing(cx, cy, 84, 3.0, '255,220,185', true); drawSpikes(cx, cy, 4, 112, 3.2, '255,235,215', 0); drawCore(cx, cy, 44, '255,230,200'); }
                else if (col === 2) { drawStarburst(cx, cy, 46, 108, '195,120,255', 403, true, 1.35); drawSpikes(cx, cy, 4, 114, 4.0, '185,140,255', 0); drawCore(cx, cy, 54, '205,155,255'); }
                else { drawStarburst(cx, cy, 38, 92, '255,180,55', 404, false, 1.0); drawHaloRing(cx, cy, 76, 4.2, '255,175,65', true); drawSpikes(cx, cy, 4, 114, 4.0, '255,185,70', 0); drawSpikes(cx, cy, 4, 86, 2.2, '255,185,70', Math.PI / 4); drawCore(cx, cy, 48, '255,190,75'); }
            }
            ctx.restore();
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.flipY = false;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    tex.userData = { previewCanvas: canvas };
    return tex;
}
export function createAlaskanSkySystem(THREE, scene, opts = {}) {
    if (!THREE || !scene) return null;
    const state = createAlaskanSkyState(opts);
    const skyRoot = new THREE.Group();
    skyRoot.name = 'alaskan_night_sky_root';
    skyRoot.visible = Boolean(state.enabled);
    scene.add(skyRoot);

    const latitudeTiltGroup = new THREE.Group();
    const celestialGroup = new THREE.Group();
    latitudeTiltGroup.add(celestialGroup);
    skyRoot.add(latitudeTiltGroup);

    const paletteColors = {};
    for (const [k, def] of Object.entries(AURORA_PALETTES_HEX)) {
        paletteColors[k] = {
            bottom: new THREE.Color(def.bottom),
            mid: new THREE.Color(def.mid),
            top: new THREE.Color(def.top),
            fringe: new THREE.Color(def.fringe)
        };
    }

    const skyOrigin = new THREE.Vector3(0, 0, 0);
    let elapsedAuroraTime = 0;
    const dprVal = (typeof window !== 'undefined' && window.devicePixelRatio) ? Math.min(window.devicePixelRatio, 2) : 1;

    const defaultNebulaTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    defaultNebulaTex.needsUpdate = true;

    const skyGeo = new THREE.SphereGeometry(ALASKAN_SKY_LOD.skyDomeRadius, ALASKAN_SKY_LOD.skyDomeSegsW, ALASKAN_SKY_LOD.skyDomeSegsH);
    const skyDomeMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
            uSunDir: { value: new THREE.Vector3(0, -1, 0) },
            uMoonDir: { value: new THREE.Vector3(0.4, 0.5, 0.7) },
            uMoonIllum: { value: 0.74 },
            uHaze: { value: state.haze },
            uMilkyWay: { value: state.milkyWayIntensity },
            uKp: { value: state.kpIndex },
            uAuroraColor: { value: new THREE.Color(0x28ff8c) },
            uCelestialMatrixInv: { value: new THREE.Matrix3() },
            uTime: { value: 0 },
            uNebulaTex: { value: defaultNebulaTex },
            uNebulaMix: { value: 0.0 },
            uNebulaTile: { value: 1.0 }
        },
        vertexShader: 'varying vec3 vWorldDir;\nvoid main() { vWorldDir = normalize(position); vec4 wp = modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * wp; }',
        fragmentShader: [
            'uniform vec3 uSunDir; uniform vec3 uMoonDir; uniform float uMoonIllum; uniform float uHaze;',
            'uniform float uMilkyWay; uniform float uKp; uniform vec3 uAuroraColor; uniform mat3 uCelestialMatrixInv; uniform float uTime;',
            'uniform sampler2D uNebulaTex; uniform float uNebulaMix; uniform float uNebulaTile;',
            'varying vec3 vWorldDir;',
            'float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
            'float noise3(vec3 x) { vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hash3(i+vec3(0,0,0)),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z); }',
            'float fbm3(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise3(p); p = p * 2.08 + vec3(3.1,-2.4,1.7); a *= 0.5; } return v; }',
            'void main() {',
            '  vec3 dir = normalize(vWorldDir); float elev = max(dir.y, 0.0); float sunY = uSunDir.y;',
            '  float dayF = smoothstep(-0.08, 0.22, sunY); float twF = smoothstep(-0.34, -0.02, sunY);',
            '  vec3 nightZenith = vec3(0.008, 0.016, 0.042); vec3 nightHorizon = vec3(0.028, 0.056, 0.105) + vec3(0.04, 0.05, 0.07) * uHaze;',
            '  vec3 twZenith = vec3(0.035, 0.085, 0.22); vec3 twHorizon = vec3(0.24, 0.28, 0.42);',
            '  vec3 dayZenith = vec3(0.09, 0.26, 0.56); vec3 dayHorizon = vec3(0.42, 0.60, 0.78);',
            '  vec3 zenithCol = mix(mix(nightZenith, twZenith, twF), dayZenith, dayF);',
            '  vec3 horizonCol = mix(mix(nightHorizon, twHorizon, twF), dayHorizon, dayF);',
            '  float grad = pow(1.0 - elev, 2.8); vec3 col = mix(zenithCol, horizonCol, grad);',
            '  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);',
            '  float belt = exp(-elev * 7.5) * pow(sunDot, 2.5) * twF * (1.0 - dayF * 0.55);',
            '  col += vec3(0.88, 0.36, 0.16) * belt * 0.85;',
            '  float sunDisc = smoothstep(0.9992, 0.9997, sunDot) * smoothstep(-0.03, 0.02, sunY);',
            '  float sunHalo = pow(sunDot, 28.0) * smoothstep(-0.14, 0.12, sunY) * 0.55;',
            '  col += vec3(1.0, 0.92, 0.78) * (sunDisc * 2.5 + sunHalo);',
            '  float moonAbove = smoothstep(-0.05, 0.15, uMoonDir.y); float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);',
            '  float moonScatter = (pow(moonDot, 6.0) * 0.18 + grad * 0.12) * uMoonIllum * moonAbove * (1.0 - dayF);',
            '  col += vec3(0.32, 0.48, 0.75) * moonScatter * (0.7 + uHaze * 1.1);',
            '  float northBias = smoothstep(0.35, -0.65, dir.z) * smoothstep(0.85, 0.04, elev);',
            '  float kpGlow = smoothstep(1.0, 8.0, uKp) * (1.0 - dayF) * (1.0 - twF * 0.65);',
            '  col += uAuroraColor * northBias * kpGlow * 0.12;',
            '  float mwVis = uMilkyWay * (1.0 - dayF) * (1.0 - twF * 0.78) * smoothstep(0.0, 0.22, elev);',
            '  mwVis *= (1.0 - uHaze * 0.65) * (1.0 - uMoonIllum * moonAbove * 0.35);',
            '  vec3 eqDir = normalize(uCelestialMatrixInv * dir);',
            '  if (uNebulaMix > 0.005 && mwVis > 0.005) {',
            '    vec2 eqUv = vec2(atan(eqDir.z, eqDir.x) / 6.2831853 + 0.5, asin(clamp(eqDir.y, -1.0, 1.0)) / 3.1415926 + 0.5);',
            '    vec3 nebCol = texture2D(uNebulaTex, eqUv * uNebulaTile).rgb;',
            '    col += nebCol * uNebulaMix * mwVis * 0.52;',
            '  }',
            '  if (mwVis > 0.005) {',
            '    vec3 NGP = normalize(vec3(-0.1981, 0.4560, -0.8677)); vec3 GC = normalize(vec3(-0.8735, -0.4838, -0.0549));',
            '    float galLat = dot(eqDir, NGP); float galCore = max(dot(eqDir, GC), 0.0);',
            '    float band = exp(-galLat * galLat * 26.0); float clouds = fbm3(eqDir * 4.5);',
            '    float rift = smoothstep(0.40, 0.66, fbm3(eqDir * 9.5 + vec3(2.3,-1.1,4.7)));',
            '    float dustLane = exp(-galLat * galLat * 140.0) * rift * 0.72;',
            '    vec3 mwBase = mix(vec3(0.24, 0.34, 0.56), vec3(0.74, 0.64, 0.56), pow(galCore, 1.8));',
            '    float mwDensity = max(0.0, band * (0.45 + 0.85 * clouds) - dustLane);',
            '    col += mwBase * mwDensity * mwVis * (0.28 + 0.35 * galCore);',
            '  }',
            '  col = mix(vec3(0.006, 0.01, 0.02), col, smoothstep(-0.08, 0.02, dir.y));',
            '  gl_FragColor = vec4(col, 1.0);',
            '}'
        ].join('\n')
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyDomeMat);
    skyMesh.renderOrder = -20;
    skyMesh.frustumCulled = false;
    skyRoot.add(skyMesh);
    // 2. 1:1 Bright Stars + 4,500 Galactic Field Stars + 4x4 Optical Flares + Constellations
    const starRadius = ALASKAN_SKY_LOD.starRadius;
    const totalFieldStars = ALASKAN_SKY_LOD.fieldStarCount;
    const totalStars = STAR_CATALOG.length + totalFieldStars;
    const positions = new Float32Array(totalStars * 3);
    const colors = new Float32Array(totalStars * 3);
    const sizes = new Float32Array(totalStars);
    const phases = new Float32Array(totalStars);
    const flarePos = [], flareCol = [], flareSize = [], flarePhase = [], flareTile = [], flareHero = [];
    const catalogStarMeta = [], constellationLabelMeta = [], nameToVec = {}, constStarBuckets = {};

    const pushFlareStar = (v, r, g, b, mag, bv, idx, isPolaris = false) => {
        flarePos.push(v.x, v.y, v.z);
        flareCol.push(r, g, b);
        const magNorm = Math.max(0.0, Math.min(1.0, (3.7 - mag) / 4.8));
        flareSize.push(22.0 + Math.pow(magNorm, 1.45) * 96.0 + (isPolaris ? 22.0 : 0.0));
        flarePhase.push(idx * 2.31);
        let row = 0, col = idx % 4, hero = 0.0;
        if (mag < 0.85 || isPolaris) {
            row = 3; hero = 1.0;
            if (isPolaris) col = 1;
            else if (bv < -0.02) col = 2;
            else if (bv < 0.35) col = 0;
            else if (bv < 0.75) col = 1;
            else col = 3;
        } else if (bv < 0.05) { row = 1; col = mag < 1.9 ? (idx % 4) : (idx % 2); }
        else if (bv >= 0.75) { row = 2; col = mag < 2.2 ? (idx % 4) : ((idx % 2) * 3); }
        else { row = 0; col = mag < 2.1 ? (idx % 4) : (idx % 2); }
        flareTile.push(col, row);
        flareHero.push(hero);
    };

    STAR_CATALOG.forEach((s, i) => {
        const [name, raH, decD, mag, bv, con] = s;
        const p = eqToCelestialVec(raH * 15 * SKY_DEG2RAD, decD * SKY_DEG2RAD, starRadius);
        const v = new THREE.Vector3(p.x, p.y, p.z);
        positions[i * 3] = v.x; positions[i * 3 + 1] = v.y; positions[i * 3 + 2] = v.z;
        const [r, g, b] = bvToRGB(bv);
        colors[i * 3] = r; colors[i * 3 + 1] = g; colors[i * 3 + 2] = b;
        sizes[i] = Math.max(2.6, (5.2 - mag) * 2.15);
        phases[i] = i * 1.73;
        if (mag < 3.55 || name === 'Polaris') pushFlareStar(v, r, g, b, mag, bv, i, name === 'Polaris');
        nameToVec[name] = v;
        catalogStarMeta.push({ name, localPos: v.clone(), mag, con });
        if (!constStarBuckets[con]) constStarBuckets[con] = [];
        constStarBuckets[con].push(v);
    });

    Object.keys(constStarBuckets).forEach(con => {
        if (!CONSTELLATION_NAMES[con]) return;
        const avg = new THREE.Vector3();
        constStarBuckets[con].forEach(p => avg.add(p));
        avg.normalize().multiplyScalar(starRadius);
        constellationLabelMeta.push({ code: con, label: CONSTELLATION_NAMES[con], localPos: avg });
    });

    const rand = mulberry32(20261221);
    const NGP = new THREE.Vector3(-0.1981, 0.4560, -0.8677).normalize();
    const GC  = new THREE.Vector3(-0.8735, -0.4838, -0.0549).normalize();
    const G_Y = new THREE.Vector3().crossVectors(NGP, GC).normalize();

    for (let j = 0; j < totalFieldStars; j++) {
        const idx = STAR_CATALOG.length + j;
        let dir;
        if (j < totalFieldStars * 0.45) {
            const l = rand() * Math.PI * 2;
            const u1 = Math.max(0.0001, rand()), u2 = rand();
            const b = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * 0.16;
            const cb = Math.cos(b);
            dir = new THREE.Vector3().addScaledVector(GC, cb * Math.cos(l)).addScaledVector(G_Y, cb * Math.sin(l)).addScaledVector(NGP, Math.sin(b)).normalize();
        } else {
            const u = rand() * 2 - 1, theta = rand() * Math.PI * 2, r = Math.sqrt(1 - u * u);
            dir = new THREE.Vector3(r * Math.cos(theta), u, r * Math.sin(theta));
        }
        positions[idx * 3] = dir.x * starRadius; positions[idx * 3 + 1] = dir.y * starRadius; positions[idx * 3 + 2] = dir.z * starRadius;
        const bv = -0.25 + Math.pow(rand(), 1.35) * 1.9;
        const [r, g, b] = bvToRGB(bv);
        const dim = 0.45 + 0.55 * Math.pow(rand(), 2.2);
        colors[idx * 3] = r * dim; colors[idx * 3 + 1] = g * dim; colors[idx * 3 + 2] = b * dim;
        sizes[idx] = 1.1 + Math.pow(rand(), 3.8) * 4.2;
        phases[idx] = rand() * 100.0;
        if (sizes[idx] > 4.25) {
            pushFlareStar(new THREE.Vector3(dir.x * starRadius, dir.y * starRadius, dir.z * starRadius), r, g, b, 3.4 - (sizes[idx] - 4.25) * 1.4, bv, idx, false);
        }
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const starMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {
            uTime: { value: 0 }, uExposure: { value: state.starExposure },
            uVisibility: { value: 1.0 }, uPixelRatio: { value: dprVal },
            uSkyOrigin: { value: skyOrigin }
        },
        vertexShader: [
            'attribute vec3 aColor; attribute float aSize; attribute float aPhase;',
            'uniform float uTime; uniform float uExposure; uniform float uVisibility; uniform float uPixelRatio; uniform vec3 uSkyOrigin;',
            'varying vec3 vColor; varying float vAlpha;',
            'void main() {',
            '  vec4 worldPos = modelMatrix * vec4(position, 1.0);',
            '  vec3 worldDir = normalize(worldPos.xyz - uSkyOrigin);',
            '  float horizonFade = smoothstep(-0.01, 0.14, worldDir.y);',
            '  float scintAmp = mix(0.28, 0.08, smoothstep(0.05, 0.5, worldDir.y));',
            '  float twinkle = 1.0 - scintAmp * (0.5 + 0.5 * sin(uTime * 3.1 + aPhase));',
            '  vColor = mix(aColor * vec3(1.15, 0.85, 0.65), aColor, smoothstep(0.0, 0.18, worldDir.y));',
            '  vAlpha = horizonFade * twinkle * uVisibility * uExposure;',
            '  gl_PointSize = aSize * uPixelRatio * (0.8 + 0.25 * uExposure);',
            '  gl_Position = projectionMatrix * viewMatrix * worldPos;',
            '}'
        ].join('\n'),
        fragmentShader: [
            'varying vec3 vColor; varying float vAlpha;',
            'void main() {',
            '  if (vAlpha <= 0.01) discard;',
            '  float d = length(gl_PointCoord - vec2(0.5)) * 2.0;',
            '  if (d > 1.0) discard;',
            '  float core = exp(-d * d * 7.5); float halo = exp(-d * 3.2) * 0.42;',
            '  float intensity = core + halo;',
            '  gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.55) * intensity, clamp(intensity * vAlpha, 0.0, 1.0));',
            '}'
        ].join('\n')
    });
    const starsPoints = new THREE.Points(starGeo, starMat);
    starsPoints.renderOrder = -15;
    starsPoints.frustumCulled = false;
    celestialGroup.add(starsPoints);

    const defaultStarFlareTexture = generateProceduralStarAtlas(THREE);
    let starFlareTexture = defaultStarFlareTexture;
    const flareGeo = new THREE.BufferGeometry();
    flareGeo.setAttribute('position', new THREE.Float32BufferAttribute(flarePos, 3));
    flareGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(flareCol, 3));
    flareGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(flareSize, 1));
    flareGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(flarePhase, 1));
    flareGeo.setAttribute('aTile', new THREE.Float32BufferAttribute(flareTile, 2));
    flareGeo.setAttribute('aHero', new THREE.Float32BufferAttribute(flareHero, 1));

    const starFlareMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {
            uStarAtlas: { value: starFlareTexture }, uTime: { value: 0 },
            uIntensity: { value: state.starFlareIntensity }, uScale: { value: state.starFlareScale },
            uExposure: { value: state.starExposure }, uVisibility: { value: 1.0 },
            uMode: { value: state.starFlareMode }, uPixelRatio: { value: dprVal },
            uSkyOrigin: { value: skyOrigin }
        },
        vertexShader: [
            'attribute vec3 aColor; attribute float aSize; attribute float aPhase; attribute vec2 aTile; attribute float aHero;',
            'uniform float uTime; uniform float uScale; uniform float uExposure; uniform float uVisibility; uniform float uPixelRatio; uniform vec3 uSkyOrigin;',
            'varying vec3 vColor; varying float vAlpha; varying vec2 vTile; varying float vHero; varying float vTwinkle;',
            'void main() {',
            '  vec4 worldPos = modelMatrix * vec4(position, 1.0);',
            '  vec3 worldDir = normalize(worldPos.xyz - uSkyOrigin);',
            '  float horizonFade = smoothstep(0.0, 0.16, worldDir.y);',
            '  float scintAmp = mix(0.32, 0.11, smoothstep(0.06, 0.55, worldDir.y));',
            '  float tw = 1.0 - scintAmp * (0.5 + 0.5 * sin(uTime * 3.6 + aPhase));',
            '  vColor = mix(aColor * vec3(1.18, 0.82, 0.62), aColor, smoothstep(0.0, 0.22, worldDir.y));',
            '  vAlpha = horizonFade * uVisibility * (0.65 + 0.35 * uExposure);',
            '  vTile = aTile; vHero = aHero; vTwinkle = tw;',
            '  gl_PointSize = aSize * uScale * (0.94 + 0.06 * tw) * uPixelRatio * (0.85 + 0.18 * uExposure);',
            '  gl_Position = projectionMatrix * viewMatrix * worldPos;',
            '}'
        ].join('\n'),
        fragmentShader: [
            'uniform sampler2D uStarAtlas; uniform float uIntensity; uniform float uMode;',
            'varying vec3 vColor; varying float vAlpha; varying vec2 vTile; varying float vHero; varying float vTwinkle;',
            'void main() {',
            '  if (vAlpha <= 0.01 || uIntensity <= 0.005) discard;',
            '  vec2 tile = vTile;',
            '  if (uMode > 0.5 && uMode < 1.5) tile = vec2(0.0, min(vTile.y, 2.0));',
            '  else if (uMode >= 1.5 && uMode < 2.5) tile.x = (vHero > 0.5) ? 3.0 : 2.0;',
            '  else if (uMode >= 2.5) tile.y = 3.0;',
            '  vec2 cellUv = mix(vec2(0.025), vec2(0.975), gl_PointCoord);',
            '  vec2 atlasUv = (tile + cellUv) * 0.25;',
            '  vec3 texCol = max(texture2D(uStarAtlas, atlasUv).rgb - vec3(0.028), vec3(0.0)) * 1.04;',
            '  float dist = length(gl_PointCoord - vec2(0.5)) * 2.0;',
            '  float edgeMask = smoothstep(1.0, 0.72, dist);',
            '  vec3 col = mix(texCol, texCol * vColor * 1.15, 0.26) * edgeMask * vTwinkle * uIntensity;',
            '  float lum = max(col.r, max(col.g, col.b));',
            '  if (lum * vAlpha <= 0.003) discard;',
            '  gl_FragColor = vec4(col * vAlpha, clamp(lum * vAlpha, 0.0, 1.0));',
            '}'
        ].join('\n')
    });
    const starFlarePoints = new THREE.Points(flareGeo, starFlareMat);
    starFlarePoints.visible = Boolean(starFlareTexture);
    starFlarePoints.renderOrder = -14;
    starFlarePoints.frustumCulled = false;
    celestialGroup.add(starFlarePoints);

    const linePositions = [];
    CONSTELLATION_LINES.forEach(([a, b]) => {
        const va = nameToVec[a], vb = nameToVec[b];
        if (va && vb) linePositions.push(va.x, va.y, va.z, vb.x, vb.y, vb.z);
    });
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    const constellationLinesMesh = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({
        color: 0x5eead4, transparent: true, opacity: 0.22, depthWrite: false, fog: false
    }));
    constellationLinesMesh.renderOrder = -16;
    constellationLinesMesh.frustumCulled = false;
    celestialGroup.add(constellationLinesMesh);

    const gridPts = [];
    const gridR = 840;
    for (let dec = -60; dec <= 75; dec += 15) {
        const decR = dec * SKY_DEG2RAD;
        for (let i = 0; i < 96; i++) {
            const p1 = eqToCelestialVec((i / 96) * Math.PI * 2, decR, gridR);
            const p2 = eqToCelestialVec(((i + 1) / 96) * Math.PI * 2, decR, gridR);
            gridPts.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        }
    }
    for (let raH = 0; raH < 24; raH += 2) {
        const raR = raH * 15 * SKY_DEG2RAD;
        for (let dec = -75; dec < 85; dec += 5) {
            const p1 = eqToCelestialVec(raR, dec * SKY_DEG2RAD, gridR);
            const p2 = eqToCelestialVec(raR, (dec + 5) * SKY_DEG2RAD, gridR);
            gridPts.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        }
    }
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3));
    const celestialGridMesh = new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.14, depthWrite: false, fog: false
    }));
    celestialGridMesh.visible = state.showGrid;
    celestialGridMesh.renderOrder = -17;
    celestialGridMesh.frustumCulled = false;
    celestialGroup.add(celestialGridMesh);

    // 3. Physically Lit Procedural Moon (48x36 exact LOD) + Atmospheric Halo
    const moonGeo = new THREE.SphereGeometry(ALASKAN_SKY_LOD.moonRadius, ALASKAN_SKY_LOD.moonSegsW, ALASKAN_SKY_LOD.moonSegsH);
    const moonMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: {
            uSunDirLocal: { value: new THREE.Vector3(1, 0, 0) },
            uHorizonFade: { value: 1.0 },
            uDayMix: { value: 0.0 }
        },
        vertexShader: 'varying vec3 vNormal; varying vec3 vObjPos;\nvoid main() { vNormal = normalize(normal); vObjPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: [
            'uniform vec3 uSunDirLocal; uniform float uHorizonFade; uniform float uDayMix;',
            'varying vec3 vNormal; varying vec3 vObjPos;',
            'float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
            'float noise(vec3 x) { vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }',
            'float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.12 + vec3(4.2,-1.7,3.1); a *= 0.5; } return v; }',
            'void main() {',
            '  vec3 N = normalize(vNormal); vec3 L = normalize(uSunDirLocal);',
            '  float maria = fbm(vObjPos * 2.6 + vec3(1.1,0.4,-0.7));',
            '  float craters = fbm(vObjPos * 12.0); float micro = noise(vObjPos * 34.0);',
            '  vec3 albedo = mix(vec3(0.84,0.83,0.79), vec3(0.42,0.44,0.47), smoothstep(0.46,0.64,maria)) * (0.82 + 0.25 * craters + 0.10 * micro);',
            '  vec3 bumpN = normalize(N + vec3(craters - 0.5, micro - 0.5, maria - 0.5) * 0.14);',
            '  float ndl = dot(bumpN, L);',
            '  float lit = smoothstep(-0.04, 0.09, ndl) * pow(max(ndl, 0.0), 0.58);',
            '  float earthshine = 0.042 * (1.0 - uDayMix * 0.85);',
            '  vec3 moonTint = mix(vec3(1.0,0.72,0.46), vec3(1.0,0.98,0.94), uHorizonFade);',
            '  vec3 col = albedo * moonTint * (lit * 1.35 + earthshine);',
            '  float alpha = smoothstep(-0.05, 0.04, uHorizonFade) * max(lit * 1.2 + 0.85 * (1.0 - uDayMix), 0.0);',
            '  gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));',
            '}'
        ].join('\n')
    });
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.renderOrder = -12;
    moonMesh.frustumCulled = false;
    skyRoot.add(moonMesh);

    const moonHaloMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uIntensity: { value: 0.5 }, uColor: { value: new THREE.Color(0x9ec5ff) } },
        vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform float uIntensity; uniform vec3 uColor; varying vec2 vUv;\nvoid main() { float d = length(vUv - 0.5) * 2.0; float glow = (exp(-d * 3.6) * 0.55 + exp(-d * 1.7) * 0.14) * smoothstep(1.0, 0.3, d); gl_FragColor = vec4(uColor * glow * uIntensity, glow * uIntensity); }'
    });
    const moonHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(115, 115), moonHaloMat);
    moonHaloMesh.renderOrder = -13;
    moonHaloMesh.frustumCulled = false;
    skyRoot.add(moonHaloMesh);

    // 4. 6 Volumetric-Style Aurora Curtains (110x20 exact LOD)
    const auroraMats = [];
    const curtainConfigs = [
        { zOffset: -360, yBase: 92,  height: 155, width: 780, curve: 140, seed: 1.1,  kpMin: 0.3, amp: 1.00 },
        { zOffset: -275, yBase: 112, height: 165, width: 760, curve: 170, seed: 2.7,  kpMin: 1.5, amp: 0.95 },
        { zOffset: -180, yBase: 135, height: 175, width: 720, curve: 195, seed: 4.3,  kpMin: 2.8, amp: 0.90 },
        { zOffset: -80,  yBase: 160, height: 180, width: 680, curve: 210, seed: 6.1,  kpMin: 4.2, amp: 0.85 },
        { zOffset: 25,   yBase: 175, height: 175, width: 650, curve: 185, seed: 8.4,  kpMin: 5.8, amp: 0.80 },
        { zOffset: 130,  yBase: 155, height: 160, width: 640, curve: 150, seed: 10.2, kpMin: 7.2, amp: 0.72 }
    ];
    const initPal = paletteColors[state.auroraPalette] || paletteColors.classic;
    curtainConfigs.forEach((cfg) => {
        const geo = new THREE.PlaneGeometry(cfg.width, cfg.height, ALASKAN_SKY_LOD.auroraSegsX, ALASKAN_SKY_LOD.auroraSegsY);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), y = pos.getY(i);
            const nx = x / (cfg.width * 0.5), ny = (y + cfg.height * 0.5) / cfg.height;
            const arcZ = cfg.zOffset + nx * nx * cfg.curve;
            pos.setXYZ(i, x, cfg.yBase + ny * cfg.height, arcZ + ny * 38.0);
        }
        geo.computeVertexNormals();
        const mat = new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
            uniforms: {
                uTime: { value: 0 }, uSeed: { value: cfg.seed }, uKp: { value: state.kpIndex },
                uKpMin: { value: cfg.kpMin }, uBrightness: { value: state.auroraBrightness * cfg.amp },
                uAmp: { value: cfg.amp }, uHeightScale: { value: state.auroraHeightScale }, uDayMask: { value: 1.0 },
                uColBottom: { value: initPal.bottom.clone() }, uColMid: { value: initPal.mid.clone() },
                uColTop: { value: initPal.top.clone() }, uColFringe: { value: initPal.fringe.clone() }
            },
            vertexShader: [
                'uniform float uTime; uniform float uSeed; uniform float uHeightScale;',
                'varying vec2 vUv; varying float vWave;',
                'void main() {',
                '  vUv = uv; vec3 p = position;',
                '  float t = uTime * 0.32 + uSeed;',
                '  float fold1 = sin(uv.x * 7.5 + t) * 34.0;',
                '  float fold2 = cos(uv.x * 16.0 - t * 1.4 + uSeed) * 16.0;',
                '  float fold3 = sin(uv.x * 31.0 + t * 2.1) * 6.5;',
                '  p.z += fold1 + fold2 + fold3;',
                '  p.x += cos(uv.x * 6.0 + t * 0.8) * 18.0;',
                '  p.y = mix(p.y, p.y * uHeightScale, uv.y);',
                '  vWave = fold1 + fold2;',
                '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
                '}'
            ].join('\n'),
            fragmentShader: [
                'uniform float uTime; uniform float uSeed; uniform float uKp; uniform float uKpMin; uniform float uBrightness; uniform float uDayMask;',
                'uniform vec3 uColBottom; uniform vec3 uColMid; uniform vec3 uColTop; uniform vec3 uColFringe;',
                'varying vec2 vUv; varying float vWave;',
                'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }',
                'float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }',
                'void main() {',
                '  float kpVis = smoothstep(uKpMin - 0.8, uKpMin + 2.2, uKp);',
                '  if (kpVis <= 0.005 || uDayMask <= 0.005) discard;',
                '  float x = vUv.x, y = vUv.y, t = uTime * 0.45 + uSeed * 3.1;',
                '  float ray1 = noise(vec2(x * 26.0 + t * 0.55, y * 1.4 - t * 0.15));',
                '  float ray2 = noise(vec2(x * 64.0 - t * 0.9, y * 2.2 + t * 0.1));',
                '  float ray3 = noise(vec2(x * 130.0 + t * 1.4, y * 1.0));',
                '  float rays = pow(ray1 * 0.5 + ray2 * 0.35 + ray3 * 0.25, 1.65) * 1.9;',
                '  float pulse = 0.55 + 0.45 * sin(x * 12.0 - t * 1.3 + ray1 * 3.0);',
                '  float bottomEdge = smoothstep(0.0, 0.11 + 0.04 * ray2, y);',
                '  float topFade = pow(1.0 - y, 1.85);',
                '  float horizFade = smoothstep(0.0, 0.16, x) * smoothstep(1.0, 0.84, x);',
                '  vec3 col = mix(uColBottom, uColMid, smoothstep(0.08, 0.42, y));',
                '  col = mix(col, uColTop, smoothstep(0.38, 0.88, y));',
                '  float fringeStrength = smoothstep(3.8, 7.5, uKp) * smoothstep(0.18, 0.02, y) * bottomEdge * ray2;',
                '  col = mix(col, uColFringe, clamp(fringeStrength * 0.85, 0.0, 0.85));',
                '  float alpha = bottomEdge * topFade * horizFade * rays * pulse * kpVis * uBrightness * uDayMask * 0.52;',
                '  gl_FragColor = vec4(col * alpha * 1.35, clamp(alpha, 0.0, 0.92));',
                '}'
            ].join('\n')
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = -11;
        mesh.frustumCulled = false;
        skyRoot.add(mesh);
        auroraMats.push(mat);
    });

    const _invMat4 = new THREE.Matrix4();
    const _invMat3 = new THREE.Matrix3();
    const _tmpSunLocal = new THREE.Vector3();
    const _tmpCamPos = new THREE.Vector3();
    const _tmpMoonWorld = new THREE.Vector3();
    let customAtlasObjectUrl = null;
    let lastHorizonHex = '#081426';
    let lastZenithHex = '#02040a';
    let lastAuroraHex = '#28ff8c';
    let lastStarVis = 1.0;

    function update(dt = 0.016, camera = null, centerPos = null) {
        skyRoot.visible = Boolean(state.enabled);
        if (!state.enabled) return null;

        if (state.isPlaying) {
            if (state.speedMode === 'seasonal') {
                state.dayOfYear += dt * 16;
                if (state.dayOfYear > 365) state.dayOfYear -= 365;
            } else {
                state.localHour += ((state.speedMode || 900) / 3600) * dt;
                if (state.localHour >= 24) {
                    state.localHour -= 24;
                    state.dayOfYear += 1;
                    if (state.dayOfYear > 365) state.dayOfYear = 1;
                }
            }
        }

        const cx = centerPos?.x ?? camera?.position?.x ?? 0;
        const cy = centerPos?.y ?? 0;
        const cz = centerPos?.z ?? camera?.position?.z ?? 0;
        skyRoot.position.set(cx, cy, cz);
        skyOrigin.set(cx, cy, cz);

        const ep = updateEphemeris(state);
        latitudeTiltGroup.rotation.x = state.lat * SKY_DEG2RAD - Math.PI * 0.5;
        celestialGroup.rotation.y = -ep.lstRad;
        skyRoot.updateMatrixWorld(true);

        _invMat4.copy(celestialGroup.matrixWorld).invert();
        _invMat3.setFromMatrix4(_invMat4);

        const sunSin = ep.sunDir.y;
        const dayFactor = THREE.MathUtils.smoothstep(sunSin, -0.10, 0.18);
        const civilTw = THREE.MathUtils.smoothstep(sunSin, -0.25, 0.02);
        const starVis = Math.max(0.0, (1.0 - dayFactor) * (1.0 - civilTw * 0.72) * (1.0 - ep.moonPhaseFrac * Math.max(0, ep.moonDir.y) * 0.28));
        const auroraDayMask = (1.0 - dayFactor) * (1.0 - civilTw * 0.65);
        lastStarVis = starVis;

        const pal = paletteColors[state.auroraPalette] || paletteColors.classic;

        skyDomeMat.uniforms.uSunDir.value.set(ep.sunDir.x, ep.sunDir.y, ep.sunDir.z);
        skyDomeMat.uniforms.uMoonDir.value.set(ep.moonDir.x, ep.moonDir.y, ep.moonDir.z);
        skyDomeMat.uniforms.uMoonIllum.value = ep.moonPhaseFrac;
        skyDomeMat.uniforms.uHaze.value = state.haze;
        skyDomeMat.uniforms.uMilkyWay.value = state.milkyWayIntensity;
        skyDomeMat.uniforms.uKp.value = state.kpIndex;
        skyDomeMat.uniforms.uAuroraColor.value.copy(pal.bottom);
        skyDomeMat.uniforms.uCelestialMatrixInv.value.copy(_invMat3);
        skyDomeMat.uniforms.uTime.value = elapsedAuroraTime;

        starMat.uniforms.uTime.value = elapsedAuroraTime;
        starMat.uniforms.uExposure.value = state.starExposure;
        starMat.uniforms.uVisibility.value = starVis;
        starFlareMat.uniforms.uTime.value = elapsedAuroraTime;
        starFlareMat.uniforms.uIntensity.value = state.starFlareIntensity;
        starFlareMat.uniforms.uScale.value = state.starFlareScale;
        starFlareMat.uniforms.uExposure.value = state.starExposure;
        starFlareMat.uniforms.uVisibility.value = starVis;
        starFlareMat.uniforms.uMode.value = state.starFlareMode;

        constellationLinesMesh.visible = Boolean(state.showConstellations && starVis > 0.08);
        celestialGridMesh.visible = Boolean(state.showGrid);

        moonMesh.position.set(ep.moonWorldPos.x, ep.moonWorldPos.y, ep.moonWorldPos.z);
        moonMesh.scale.setScalar(state.moonScale);
        if (camera?.position) {
            _tmpCamPos.copy(camera.position);
            moonMesh.lookAt(_tmpCamPos);
        }
        const phaseAngle = ep.moonCycle * Math.PI * 2;
        _tmpSunLocal.set(-Math.sin(phaseAngle), 0.14 * Math.sin(phaseAngle), -Math.cos(phaseAngle)).normalize();
        moonMat.uniforms.uSunDirLocal.value.copy(_tmpSunLocal);
        moonMat.uniforms.uHorizonFade.value = THREE.MathUtils.smoothstep(ep.moonDir.y, -0.04, 0.22);
        moonMat.uniforms.uDayMix.value = dayFactor;

        _tmpMoonWorld.set(ep.moonWorldPos.x, ep.moonWorldPos.y, ep.moonWorldPos.z).multiplyScalar(0.99);
        moonHaloMesh.position.copy(_tmpMoonWorld);
        moonHaloMesh.scale.setScalar(state.moonScale * 0.92);
        if (camera?.position) moonHaloMesh.lookAt(_tmpCamPos);
        const moonAbove = THREE.MathUtils.smoothstep(ep.moonDir.y, -0.02, 0.14);
        moonHaloMat.uniforms.uIntensity.value = ep.moonPhaseFrac * moonAbove * (0.42 + state.haze * 0.55) * (1.0 - dayFactor * 0.85);

        elapsedAuroraTime += dt * (state.auroraSpeed ?? 1.0);
        for (let i = 0; i < auroraMats.length; i++) {
            const m = auroraMats[i];
            m.uniforms.uTime.value = elapsedAuroraTime;
            m.uniforms.uKp.value = state.kpIndex;
            m.uniforms.uBrightness.value = state.auroraBrightness * (m.uniforms.uAmp?.value ?? 1.0);
            m.uniforms.uHeightScale.value = state.auroraHeightScale;
            m.uniforms.uDayMask.value = auroraDayMask;
            m.uniforms.uColBottom.value.copy(pal.bottom);
            m.uniforms.uColMid.value.copy(pal.mid);
            m.uniforms.uColTop.value.copy(pal.top);
            m.uniforms.uColFringe.value.copy(pal.fringe);
        }

        const zCol = new THREE.Color(0x02040a).lerp(new THREE.Color(0x08173d), civilTw).lerp(new THREE.Color(0x1c4794), dayFactor);
        const hCol = new THREE.Color(0x081426).lerp(new THREE.Color(0x475c85), civilTw * 0.7).lerp(new THREE.Color(0x739ec7), dayFactor);
        lastZenithHex = '#' + zCol.getHexString();
        lastHorizonHex = '#' + hCol.getHexString();
        lastAuroraHex = '#' + pal.bottom.getHexString();
        return { ephem: ep, starVis, dayFactor, horizonColor: hCol, zenithColor: zCol, auroraColor: pal.bottom };
    }

    const _projV = new THREE.Vector3();
    const _worldV = new THREE.Vector3();

    function render2DOverlay(camera, overlayCanvas, optsOv = {}) {
        if (!overlayCanvas) return;
        const ctx = overlayCanvas.getContext?.('2d');
        if (!ctx || typeof ctx.clearRect !== 'function') return;
        const w = overlayCanvas.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280) || 1280;
        const h = overlayCanvas.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 720) || 720;
        const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? Math.min(window.devicePixelRatio, 2) : 1;
        const tw = Math.max(1, Math.floor(w * dpr)), th = Math.max(1, Math.floor(h * dpr));
        if (overlayCanvas.width !== tw || overlayCanvas.height !== th) {
            overlayCanvas.width = tw;
            overlayCanvas.height = th;
        }
        ctx.setTransform?.(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        if (!state.enabled || optsOv.hidden || !camera) return;

        const project = (worldPos) => {
            _projV.copy(worldPos).project(camera);
            if (_projV.z > 1.0 || _projV.z < -1.0) return null;
            const sx = (_projV.x * 0.5 + 0.5) * w;
            const sy = (-_projV.y * 0.5 + 0.5) * h;
            if (sx < -60 || sx > w + 60 || sy < -30 || sy > h + 30) return null;
            return { x: sx, y: sy };
        };

        if (state.showStarLabels && lastStarVis > 0.12) {
            ctx.font = '500 11px Inter, system-ui, sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            for (let i = 0; i < catalogStarMeta.length; i++) {
                const st = catalogStarMeta[i];
                if (st.mag > 2.12 && st.name !== 'Polaris' && st.name !== 'Alcyone (Pleiades)') continue;
                _worldV.copy(st.localPos).applyMatrix4(celestialGroup.matrixWorld);
                if (_worldV.y - skyOrigin.y < 18) continue;
                const p = project(_worldV);
                if (!p) continue;
                const alpha = Math.min(0.85, lastStarVis * 0.9);
                ctx.fillStyle = st.name === 'Polaris' ? `rgba(110, 231, 183, ${alpha})` : `rgba(226, 232, 240, ${alpha * 0.82})`;
                ctx.fillText(st.name, p.x + 8, p.y - 2);
                if (st.name === 'Polaris') {
                    ctx.strokeStyle = `rgba(52, 211, 153, ${alpha * 0.55})`;
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
                    ctx.stroke();
                }
            }
        }

        if (state.showConstellations && lastStarVis > 0.12) {
            ctx.font = '600 10px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = `rgba(94, 234, 212, ${Math.min(0.65, lastStarVis * 0.72)})`;
            for (let i = 0; i < constellationLabelMeta.length; i++) {
                const c = constellationLabelMeta[i];
                _worldV.copy(c.localPos).applyMatrix4(celestialGroup.matrixWorld);
                if (_worldV.y - skyOrigin.y < 35) continue;
                const p = project(_worldV);
                if (!p) continue;
                ctx.fillText(c.label.toUpperCase(), p.x, p.y);
            }
        }

        if (state.showCompass) {
            const dirs = [
                { label: 'N', az: 0, major: true }, { label: 'NE', az: 45, major: false },
                { label: 'E', az: 90, major: true }, { label: 'SE', az: 135, major: false },
                { label: 'S', az: 180, major: true }, { label: 'SW', az: 225, major: false },
                { label: 'W', az: 270, major: true }, { label: 'NW', az: 315, major: false }
            ];
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let i = 0; i < dirs.length; i++) {
                const d = dirs[i];
                const rad = d.az * SKY_DEG2RAD;
                _worldV.set(skyOrigin.x + Math.sin(rad) * 300, skyOrigin.y + 12, skyOrigin.z - Math.cos(rad) * 300);
                const p = project(_worldV);
                if (!p) continue;
                ctx.font = d.major ? '700 12px "JetBrains Mono", monospace' : '500 10px "JetBrains Mono", monospace';
                if (d.major) {
                    ctx.fillStyle = 'rgba(7, 12, 24, 0.65)';
                    ctx.beginPath();
                    if (typeof ctx.roundRect === 'function') ctx.roundRect(p.x - 13, p.y - 10, 26, 20, 6);
                    else ctx.rect(p.x - 13, p.y - 10, 26, 20);
                    ctx.fill();
                    ctx.strokeStyle = d.label === 'N' ? 'rgba(52, 211, 153, 0.5)' : 'rgba(148, 163, 184, 0.28)';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.fillStyle = d.label === 'N' ? '#6ee7b7' : '#e2e8f0';
                } else {
                    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
                }
                ctx.fillText(d.label, p.x, p.y + 0.5);
            }
        }
    }

    function loadAtlasFromUrl(url, label = 'Custom 4×4', onDone = null) {
        if (!url || typeof Image === 'undefined') return false;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            const tex = new THREE.Texture(img);
            tex.flipY = false;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = true;
            tex.needsUpdate = true;
            if (starFlareTexture && starFlareTexture !== defaultStarFlareTexture) starFlareTexture.dispose?.();
            starFlareTexture = tex;
            starFlareMat.uniforms.uStarAtlas.value = tex;
            starFlarePoints.visible = true;
            state.starAtlasSource = label || 'Custom 4×4';
            onDone?.({ ok: true, image: img, name: state.starAtlasSource });
        };
        img.onerror = () => onDone?.({ ok: false });
        img.src = url;
        return true;
    }

    function loadCustomStarSheet(file, onDone = null) {
        if (!file || typeof URL === 'undefined' || typeof Image === 'undefined') return false;
        if (customAtlasObjectUrl) URL.revokeObjectURL(customAtlasObjectUrl);
        customAtlasObjectUrl = URL.createObjectURL(file);
        return loadAtlasFromUrl(customAtlasObjectUrl, file.name || 'Custom 4×4', onDone);
    }

    if (opts.atlasUrl) loadAtlasFromUrl(opts.atlasUrl, opts.atlasLabel || 'Custom 4×4');

    const reg = (typeof AssetRegistry !== 'undefined' ? AssetRegistry : globalThis?.AssetRegistry) || null;
    const nebulaTexCache = new Map();
    let nebulaMode = opts.nebulaMode || 'equi';
    let nebulaMixTarget = opts.nebulaMix ?? 0.42;

    const applyNebulaImage = (mode, img) => {
        if (!img) return;
        let tex = nebulaTexCache.get(mode);
        if (!tex) {
            tex = new THREE.Texture(img);
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = mode === 'cloud' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
            tex.needsUpdate = true;
            nebulaTexCache.set(mode, tex);
        }
        if (nebulaMode === mode) {
            skyDomeMat.uniforms.uNebulaTex.value = tex;
            skyDomeMat.uniforms.uNebulaTile.value = mode === 'cloud' ? 3.0 : 1.0;
            skyDomeMat.uniforms.uNebulaMix.value = nebulaMixTarget;
        }
    };

    function setNebulaMode(mode = 'equi') {
        nebulaMode = mode || 'off';
        if (nebulaMode === 'off') {
            skyDomeMat.uniforms.uNebulaMix.value = 0.0;
            return 'off';
        }
        if (!reg?.loadRootTextureImage || !reg?.ROOT_TEXTURE_SHEETS) return nebulaMode;
        const sheetMap = {
            equi: reg.ROOT_TEXTURE_SHEETS.SKY_NEBULA_EQUI,
            distant: reg.ROOT_TEXTURE_SHEETS.SKY_NEBULA_DIST,
            cloud: reg.ROOT_TEXTURE_SHEETS.SKY_NEBULA_CLOUD
        };
        const fname = sheetMap[nebulaMode] || sheetMap.equi;
        reg.loadRootTextureImage(fname, (r) => {
            if (r?.ok && r.image) applyNebulaImage(nebulaMode, r.image);
        });
        return nebulaMode;
    }

    if (reg?.loadRootTextureImage && reg?.ROOT_TEXTURE_SHEETS) {
        reg.loadRootTextureImage(reg.ROOT_TEXTURE_SHEETS.STAR_FLARES_4X4, (r) => {
            if (!r?.ok || !r.image) return;
            const tex = new THREE.Texture(r.image);
            tex.flipY = false;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = true;
            tex.needsUpdate = true;
            if (starFlareTexture && starFlareTexture !== defaultStarFlareTexture) starFlareTexture.dispose?.();
            starFlareTexture = tex;
            starFlareMat.uniforms.uStarAtlas.value = tex;
            starFlarePoints.visible = true;
            state.starAtlasSource = reg.ROOT_TEXTURE_SHEETS.STAR_FLARES_4X4;
        });
        setNebulaMode(nebulaMode);
    }

    function resetStarSheet() {
        if (starFlareTexture && starFlareTexture !== defaultStarFlareTexture) starFlareTexture.dispose?.();
        starFlareTexture = defaultStarFlareTexture;
        starFlareMat.uniforms.uStarAtlas.value = starFlareTexture;
        starFlarePoints.visible = Boolean(starFlareTexture);
        state.starAtlasSource = 'Built-in 4×4';
        return defaultStarFlareTexture?.userData?.previewCanvas || null;
    }

    return {
        state, skyRoot, skyMesh, celestialGroup, starsPoints, starFlarePoints,
        moonMesh, moonHaloMesh, constellationLinesMesh, celestialGridMesh, auroraMats,
        update, render2DOverlay, loadAtlasFromUrl, loadCustomStarSheet, resetStarSheet,
        setNebulaMode,
        setNebulaMix(v) { nebulaMixTarget = Math.max(0, Math.min(1, Number(v) || 0)); if (nebulaMode !== 'off') skyDomeMat.uniforms.uNebulaMix.value = nebulaMixTarget; },
        setEnabled(flag) { state.enabled = Boolean(flag); skyRoot.visible = state.enabled; return state.enabled; },
        getAtlasPreviewCanvas() { return starFlareTexture?.image || defaultStarFlareTexture?.userData?.previewCanvas || null; },
        getTelemetryColors() { return { zenithHex: lastZenithHex, horizonHex: lastHorizonHex, auroraHex: lastAuroraHex }; },
        exportJson() { return buildSkyExportJson(state, lastZenithHex, lastHorizonHex, lastAuroraHex); },
        resize() {
            const pr = (typeof window !== 'undefined' && window.devicePixelRatio) ? Math.min(window.devicePixelRatio, 2) : 1;
            starMat.uniforms.uPixelRatio.value = pr;
            starFlareMat.uniforms.uPixelRatio.value = pr;
        },
        applyQuality(q) {
            const name = q?.name || q?.id || 'high';
            const mult = name === 'low' ? 0.85 : 1.0;
            auroraMats.forEach((m, i) => { m.visible = name !== 'low' || i < 4; });
            return { lodPreserved: true, mult };
        }
    };
}

export const AlaskanSkyVfx = {
    LOD: ALASKAN_SKY_LOD,
    generateProceduralStarAtlas,
    createAlaskanSkySystem
};

export default AlaskanSkyVfx;




