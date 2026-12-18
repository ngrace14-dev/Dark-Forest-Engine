// ============================================================================
// Dark Forest Engine - System 3 (GPU Visual Backend): Time-Encoded Ground RT & Debug Grid
// File: src/render_core/ground_effect_vfx.js
// ============================================================================

export const GROUND_RT_DEFAULTS = Object.freeze({
    texSize: 256,
    featherTime: 0.22,
    yOffset: 0.022,
    maxDebugCells: 1400
});

export function evaluateTexelMask(appearStart, expireTime, currentTime, featherTime = GROUND_RT_DEFAULTS.featherTime) {
    if (currentTime >= expireTime) return 0.0;
    const fadeIn = Math.max(0, Math.min(1, (currentTime - appearStart) / Math.max(featherTime, 0.02)));
    const fadeOut = Math.max(0, Math.min(1, (expireTime - currentTime) / Math.max(featherTime, 0.05)));
    return fadeIn * fadeOut;
}

function geSmoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
}

const GLSL_GROUND_EFFECT_FRAG = `
uniform sampler2D uEffectTex;
uniform vec2 uTexSize;
uniform float uCurrentTime;
uniform float uFeatherTime;
uniform vec2 uArenaMin;
uniform vec2 uArenaSize;
varying vec2 vWorldXZ;

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float valueNoise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
    );
}

float EvaluateTexelMask(vec4 texel, float currentTime, float featherTime) {
    if (currentTime >= texel.g) return 0.0;
    float fadeIn  = clamp((currentTime - texel.r) / max(featherTime, 0.02), 0.0, 1.0);
    float fadeOut = clamp((texel.g - currentTime) / max(featherTime, 0.05), 0.0, 1.0);
    return fadeIn * fadeOut;
}

vec4 fetchTexel(vec2 coord) {
    vec2 clamped = clamp(coord, vec2(0.0), uTexSize - vec2(1.0));
    return texture2D(uEffectTex, (clamped + 0.5) / uTexSize);
}

vec2 SampleGroundEffectSmooth(vec2 worldUV, float currentTime, float featherTime, float noiseSample) {
    vec2 pixelPos = worldUV * uTexSize - 0.5;
    vec2 baseCoord = floor(pixelPos);
    vec2 fracUV = fract(pixelPos);

    vec4 d00 = fetchTexel(baseCoord + vec2(0.0, 0.0));
    vec4 d10 = fetchTexel(baseCoord + vec2(1.0, 0.0));
    vec4 d01 = fetchTexel(baseCoord + vec2(0.0, 1.0));
    vec4 d11 = fetchTexel(baseCoord + vec2(1.0, 1.0));

    float m00 = EvaluateTexelMask(d00, currentTime, featherTime);
    float m10 = EvaluateTexelMask(d10, currentTime, featherTime);
    float m01 = EvaluateTexelMask(d01, currentTime, featherTime);
    float m11 = EvaluateTexelMask(d11, currentTime, featherTime);

    float smoothCoverage = mix(mix(m00, m10, fracUV.x), mix(m01, m11, fracUV.x), fracUV.y);

    float w00 = m00 * (1.0 - fracUV.x) * (1.0 - fracUV.y);
    float w10 = m10 * fracUV.x         * (1.0 - fracUV.y);
    float w01 = m01 * (1.0 - fracUV.x) * fracUV.y;
    float w11 = m11 * fracUV.x         * fracUV.y;

    float bestW = w00;
    float chosenID = d00.b;
    if (w10 > bestW) { bestW = w10; chosenID = d10.b; }
    if (w01 > bestW) { bestW = w01; chosenID = d01.b; }
    if (w11 > bestW) { bestW = w11; chosenID = d11.b; }

    float stylizedMask = smoothstep(0.25, 0.55, smoothCoverage + (noiseSample - 0.5) * 0.26);
    return vec2(stylizedMask * step(0.01, smoothCoverage), chosenID);
}

void main() {
    vec2 worldUV = (vWorldXZ - uArenaMin) / uArenaSize;
    if (worldUV.x < 0.0 || worldUV.x > 1.0 || worldUV.y < 0.0 || worldUV.y > 1.0) discard;

    float n1 = valueNoise2D(vWorldXZ * 1.45);
    float n2 = valueNoise2D(vWorldXZ * 4.2 + vec2(uCurrentTime * 0.12, -uCurrentTime * 0.08));
    float noiseSample = n1 * 0.65 + n2 * 0.35;

    vec2 res = SampleGroundEffectSmooth(worldUV, uCurrentTime, uFeatherTime, noiseSample);
    float mask = res.x;
    float surfId = res.y;
    if (mask <= 0.01 || surfId < 0.5) discard;

    vec3 coreCol = vec3(0.22, 0.74, 0.97);
    vec3 rimCol  = vec3(0.88, 0.95, 1.00);
    if (surfId > 1.5 && surfId < 2.5) {
        coreCol = vec3(0.95, 0.42, 0.08);
        rimCol  = vec3(1.00, 0.90, 0.45);
    } else if (surfId > 2.5 && surfId < 3.5) {
        coreCol = vec3(0.06, 0.65, 0.46);
        rimCol  = vec3(0.45, 0.96, 0.75);
    } else if (surfId > 3.5) {
        coreCol = vec3(0.62, 0.25, 0.92);
        rimCol  = vec3(0.96, 0.82, 1.00);
    }

    float rimBand = smoothstep(0.05, 0.45, mask) * (1.0 - smoothstep(0.45, 0.92, mask));
    vec3 finalCol = mix(coreCol, rimCol, clamp(rimBand * 1.35 + n2 * 0.28, 0.0, 1.0));
    gl_FragColor = vec4(finalCol, mask * 0.82);
}
`;

export function createGroundEffectRenderer(THREE, scene, subsystem, opts = {}) {
    if (!THREE || !scene || !subsystem) return null;

    const texSize = opts.texSize ?? GROUND_RT_DEFAULTS.texSize;
    const data = new Float32Array(texSize * texSize * 4);
    for (let i = 0; i < texSize * texSize; i++) {
        data[i * 4] = -100.0;
        data[i * 4 + 1] = -100.0;
        data[i * 4 + 2] = 0.0;
        data[i * 4 + 3] = ((i * 73) % 100) * 0.01;
    }

    const effectTex = new THREE.DataTexture(data, texSize, texSize, THREE.RGBAFormat, THREE.FloatType);
    effectTex.minFilter = THREE.NearestFilter;
    effectTex.magFilter = THREE.NearestFilter;
    effectTex.generateMipmaps = false;
    effectTex.wrapS = THREE.ClampToEdgeWrapping;
    effectTex.wrapT = THREE.ClampToEdgeWrapping;
    effectTex.needsUpdate = true;

    const uniforms = {
        uEffectTex: { value: effectTex },
        uTexSize: { value: new THREE.Vector2(texSize, texSize) },
        uCurrentTime: { value: 0.0 },
        uFeatherTime: { value: opts.featherTime ?? GROUND_RT_DEFAULTS.featherTime },
        uArenaMin: { value: new THREE.Vector2(subsystem.arenaMinX, subsystem.arenaMinZ) },
        uArenaSize: { value: new THREE.Vector2(subsystem.arenaWorldWidth, subsystem.arenaWorldHeight) }
    };

    const groundMat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `varying vec2 vWorldXZ; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorldXZ = wp.xz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: GLSL_GROUND_EFFECT_FRAG,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
    });

    const segs = opts.meshSegments ?? 48;
    const planeGeo = new THREE.PlaneGeometry(subsystem.arenaWorldWidth, subsystem.arenaWorldHeight, segs, segs);
    planeGeo.rotateX(-Math.PI * 0.5);
    const sampleHeight = opts.sampleHeight || (() => 0);
    const yOffset = opts.yOffset ?? GROUND_RT_DEFAULTS.yOffset;
    const centerX = subsystem.arenaMinX + subsystem.arenaWorldWidth * 0.5;
    const centerZ = subsystem.arenaMinZ + subsystem.arenaWorldHeight * 0.5;

    function conformPlaneToTerrain(originX = centerX, originZ = centerZ) {
        const pos = planeGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            pos.setY(i, sampleHeight(originX + pos.getX(i), originZ + pos.getZ(i)) + yOffset);
        }
        pos.needsUpdate = true;
    }
    conformPlaneToTerrain(centerX, centerZ);

    const groundMesh = new THREE.Mesh(planeGeo, groundMat);
    groundMesh.name = 'ground_effect_rt_overlay';
    groundMesh.position.set(centerX, 0, centerZ);
    groundMesh.renderOrder = 3;
    groundMesh.frustumCulled = false;
    scene.add(groundMesh);

    const maxDebugCells = opts.maxDebugCells ?? GROUND_RT_DEFAULTS.maxDebugCells;
    const debugLinePos = new Float32Array(maxDebugCells * 8 * 3);
    const debugGeo = new THREE.BufferGeometry();
    debugGeo.setAttribute('position', new THREE.BufferAttribute(debugLinePos, 3));
    debugGeo.setDrawRange(0, 0);
    const debugMat = new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.92 });
    const debugLines = new THREE.LineSegments(debugGeo, debugMat);
    debugLines.name = 'ground_effect_debug_grid';
    debugLines.frustumCulled = false;
    debugLines.visible = false;
    debugLines.renderOrder = 5;
    scene.add(debugLines);

    let debugGridEnabled = false;
    let debugLabelEl = null;
    const tmpProj = new THREE.Vector3();

    function rasterizeStampToFloatTexture(s) {
        const minTx = Math.max(0, Math.floor((s.centerU - s.radiusU) * texSize));
        const maxTx = Math.min(texSize - 1, Math.ceil((s.centerU + s.radiusU) * texSize));
        const minTy = Math.max(0, Math.floor((s.centerV - s.radiusV) * texSize));
        const maxTy = Math.min(texSize - 1, Math.ceil((s.centerV + s.radiusV) * texSize));
        const invTex = 1.0 / texSize;
        const rU = Math.max(s.radiusU, 1e-5), rV = Math.max(s.radiusV, 1e-5);

        for (let ty = minTy; ty <= maxTy; ty++) {
            const dy = (((ty + 0.5) * invTex) - s.centerV) / rV;
            const dySq = dy * dy;
            for (let tx = minTx; tx <= maxTx; tx++) {
                const dx = (((tx + 0.5) * invTex) - s.centerU) / rU;
                const normDist = Math.sqrt(dx * dx + dySq);
                if (normDist > 1.0) continue;

                const radialMask = geSmoothstep(1.0, 0.30, normDist);
                const candidateAppear = s.currentTime + (1.0 - radialMask) * s.appearDuration;
                const candidateExpire = s.currentTime + s.totalDuration - (1.0 - radialMask) * s.shrinkDuration;

                const ptr = (ty * texSize + tx) * 4;
                const curExpire = data[ptr + 1];
                const curSurfId = data[ptr + 2];
                const bCurrentlyActive = s.currentTime < curExpire;
                const bSameSurface = Math.abs(curSurfId - s.surfaceTypeID) < 0.5;

                if (!bCurrentlyActive) {
                    data[ptr] = candidateAppear; data[ptr + 1] = candidateExpire; data[ptr + 2] = s.surfaceTypeID;
                } else if (bSameSurface) {
                    if (candidateExpire > curExpire) data[ptr + 1] = candidateExpire;
                } else {
                    data[ptr] = candidateAppear; data[ptr + 1] = candidateExpire; data[ptr + 2] = s.surfaceTypeID;
                }
            }
        }
        effectTex.needsUpdate = true;
    }
    function ensureDebugLabelContainer() {
        if (debugLabelEl || typeof document === 'undefined') return debugLabelEl;
        const el = document.createElement('div');
        el.id = 'ground-effect-debug-labels';
        el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:60;overflow:hidden;font-family:monospace;font-size:11px;font-weight:700;';
        document.body?.appendChild?.(el);
        debugLabelEl = el;
        return el;
    }

    const api = {
        subsystem, effectTex, data, texSize, groundMesh, groundMat, debugLines,
        setDebugGrid(flag) {
            debugGridEnabled = Boolean(flag);
            debugLines.visible = debugGridEnabled;
            if (!debugGridEnabled && debugLabelEl) debugLabelEl.innerHTML = '';
            return debugGridEnabled;
        },
        isDebugGridEnabled() { return debugGridEnabled; },
        recenterArena(newCenterX, newCenterZ) {
            subsystem.arenaMinX = newCenterX - subsystem.arenaWorldWidth * 0.5;
            subsystem.arenaMinZ = newCenterZ - subsystem.arenaWorldHeight * 0.5;
            subsystem.arenaMaxX = subsystem.arenaMinX + subsystem.arenaWorldWidth;
            subsystem.arenaMaxZ = subsystem.arenaMinZ + subsystem.arenaWorldHeight;
            subsystem.resetRoom(subsystem.roomStartTime + subsystem.relativeTime);
            for (let i = 0; i < texSize * texSize; i++) { data[i * 4] = -100.0; data[i * 4 + 1] = -100.0; data[i * 4 + 2] = 0.0; }
            effectTex.needsUpdate = true;
            uniforms.uArenaMin.value.set(subsystem.arenaMinX, subsystem.arenaMinZ);
            groundMesh.position.set(newCenterX, 0, newCenterZ);
            conformPlaneToTerrain(newCenterX, newCenterZ);
        },
        clear() {
            subsystem.resetRoom(subsystem.roomStartTime + subsystem.relativeTime);
            for (let i = 0; i < texSize * texSize; i++) { data[i * 4] = -100.0; data[i * 4 + 1] = -100.0; data[i * 4 + 2] = 0.0; }
            effectTex.needsUpdate = true;
            debugGeo.setDrawRange(0, 0);
        },
        step(dt, camera = null) {
            subsystem.step(dt);
            const stamps = subsystem.consumePendingGpuStamps();
            for (let i = 0; i < stamps.length; i++) rasterizeStampToFloatTexture(stamps[i]);
            uniforms.uCurrentTime.value = subsystem.relativeTime;

            if (debugGridEnabled) {
                const cells = subsystem.getActiveDebugCells(subsystem.relativeTime);
                const count = Math.min(cells.length, maxDebugCells);
                const half = subsystem.cellSize * 0.48;
                let ptr = 0;
                for (let i = 0; i < count; i++) {
                    const c = cells[i], y = sampleHeight(c.x, c.z) + yOffset + 0.025;
                    const x0 = c.x - half, x1 = c.x + half, z0 = c.z - half, z1 = c.z + half;
                    debugLinePos[ptr++] = x0; debugLinePos[ptr++] = y; debugLinePos[ptr++] = z0;
                    debugLinePos[ptr++] = x1; debugLinePos[ptr++] = y; debugLinePos[ptr++] = z0;
                    debugLinePos[ptr++] = x1; debugLinePos[ptr++] = y; debugLinePos[ptr++] = z0;
                    debugLinePos[ptr++] = x1; debugLinePos[ptr++] = y; debugLinePos[ptr++] = z1;
                    debugLinePos[ptr++] = x1; debugLinePos[ptr++] = y; debugLinePos[ptr++] = z1;
                    debugLinePos[ptr++] = x0; debugLinePos[ptr++] = y; debugLinePos[ptr++] = z1;
                    debugLinePos[ptr++] = x0; debugLinePos[ptr++] = y; debugLinePos[ptr++] = z1;
                    debugLinePos[ptr++] = x0; debugLinePos[ptr++] = y; debugLinePos[ptr++] = z0;
                }
                debugGeo.attributes.position.needsUpdate = true;
                debugGeo.setDrawRange(0, count * 8);

                if (camera && typeof window !== 'undefined' && typeof document !== 'undefined') {
                    const box = ensureDebugLabelContainer();
                    if (box) {
                        const html = [];
                        for (const tr of subsystem.trackers.values()) {
                            tmpProj.set(tr.lastWorldPos.x, tr.lastWorldPos.y + 2.15, tr.lastWorldPos.z);
                            tmpProj.project(camera);
                            if (tmpProj.z > 1.0) continue;
                            const sx = (tmpProj.x * 0.5 + 0.5) * window.innerWidth;
                            const sy = (-tmpProj.y * 0.5 + 0.5) * window.innerHeight;
                            const lbl = `${tr.activeSurfaceTag} : P${tr.cachedCellID >= 0 ? tr.cachedCellID : 'OUT'}`;
                            const col = tr.activeDefIndex ? '#22d3ee' : '#94a3b8';
                            html.push(`<div style="position:absolute;left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px;transform:translate(-50%,-100%);padding:2px 6px;border-radius:4px;background:rgba(2,6,23,0.82);border:1px solid ${col};color:${col};white-space:nowrap;">${lbl}</div>`);
                        }
                        box.innerHTML = html.join('');
                    }
                }
            }
        },
        dispose() {
            scene.remove(groundMesh); scene.remove(debugLines);
            planeGeo.dispose?.(); groundMat.dispose?.(); effectTex.dispose?.(); debugGeo.dispose?.(); debugMat.dispose?.();
            if (debugLabelEl && debugLabelEl.parentNode) debugLabelEl.parentNode.removeChild(debugLabelEl);
        }
    };

    if (typeof window !== 'undefined') {
        window.r = window.r || {};
        window.r.GroundEffect = window.r.GroundEffect || {};
        Object.defineProperty(window.r.GroundEffect, 'DebugGrid', {
            configurable: true,
            get: () => (api.isDebugGridEnabled() ? 1 : 0),
            set: (v) => api.setDebugGrid(Boolean(v))
        });
    }
    return api;
}

export const GroundEffectVfx = {
    DEFAULTS: GROUND_RT_DEFAULTS,
    evaluateTexelMask,
    createGroundEffectRenderer
};

export default GroundEffectVfx;
