// ============================================================================
// Dark Forest Engine - AAA Environment Master Shaders & Landscape Layer System
// File: src/render_core/env_master_shaders.js
// ============================================================================

export const ENV_TECH_STANDARDS = Object.freeze({
    spec: 'AAA_60FPS_4TIER_LOD',
    texelDensityPxPerCm: Object.freeze({ heroReach: 10.24, midground: 5.12, vista: 2.56 }),
    albedoCalibrationSRGB: Object.freeze({ minFloor: 35, maxCeiling: 220 }),
    materialPacking: 'ORM (R=AO, G=Roughness, B=Metallic, A=Height)',
    vertexPaintChannels: Object.freeze({
        R: 'Damp Crevice Moss / Lichen Crawl',
        G: 'Wet Mud / Bog Filth Splash & Waterline Darkening',
        B: 'Ash / Char / Frost Accumulation (World-Space Up-Vector)',
        A: 'Structural Damage / Plaster Peel / Exposed Mortar'
    })
});

export const LANDSCAPE_LAYER_DEFS = Object.freeze([
    { id: 'TRN_MAT_01', name: 'Blighted Forest Loam', priority: 'P0', resolution: 4096, hex: 0x2f2a24, accentHex: 0x24291e, roughness: 0.90, metallic: 0.02, puddleSupport: false },
    { id: 'TRN_MAT_02', name: 'Saturated Peat & Bog Mud', priority: 'P0', resolution: 4096, hex: 0x24221b, accentHex: 0x1a1e16, roughness: 0.24, metallic: 0.06, puddleSupport: true },
    { id: 'TRN_MAT_03', name: 'Sunken Root & Mulch Mat', priority: 'P0', resolution: 4096, hex: 0x3b2d22, accentHex: 0x2b2017, roughness: 0.86, metallic: 0.02, puddleSupport: false },
    { id: 'TRN_MAT_04', name: 'Rotted Leaf Litter & Pine Duff', priority: 'P1', resolution: 2048, hex: 0x3d2f23, accentHex: 0x4f3825, roughness: 0.82, metallic: 0.01, puddleSupport: false },
    { id: 'TRN_MAT_05', name: 'Crushed Slate & Scree Gravel', priority: 'P0', resolution: 4096, hex: 0x3f4348, accentHex: 0x525860, roughness: 0.85, metallic: 0.08, puddleSupport: false },
    { id: 'TRN_MAT_06', name: 'Exposed Wet Basalt Bedrock', priority: 'P1', resolution: 4096, hex: 0x272b30, accentHex: 0x1c2026, roughness: 0.34, metallic: 0.14, puddleSupport: true },
    { id: 'TRN_MAT_07', name: 'Scorched Ash & Cinder Crust', priority: 'P1', resolution: 2048, hex: 0x4b4d50, accentHex: 0x73767a, roughness: 0.92, metallic: 0.04, puddleSupport: false },
    { id: 'TRN_MAT_08', name: 'Clotted Clay & Cart-Rut Slurry', priority: 'P1', resolution: 2048, hex: 0x362f26, accentHex: 0x27211a, roughness: 0.38, metallic: 0.05, puddleSupport: true }
]);

function _clampSRGBByte(v) {
    return Math.max(ENV_TECH_STANDARDS.albedoCalibrationSRGB.minFloor, Math.min(ENV_TECH_STANDARDS.albedoCalibrationSRGB.maxCeiling, Math.round(v)));
}

function _hash2D(x, y, seed = 17) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const EnvMasterShaders = {
    version: '1.0.0',
    standards: ENV_TECH_STANDARDS,
    landscapeLayers: LANDSCAPE_LAYER_DEFS,
    _textureCache: new Map(),
    _materialCache: new Map(),
    _sharedUniforms: {
        uTime: { value: 0 },
        uPlayerPos: { value: { x: 0, y: 0, z: 0 } },
        uWindStrength: { value: 1.0 },
        uBendRadius: { value: 1.35 },
        uShiftFactor: { value: 0.0 }
    },

    clearCache() {
        this._textureCache.clear();
        this._materialCache.clear();
    },

    updateFrameUniforms(THREE, { time = 0, playerPos = null, windStrength = 1.0, shiftFactor = 0.0 } = {}) {
        this._sharedUniforms.uTime.value = time;
        this._sharedUniforms.uWindStrength.value = windStrength;
        this._sharedUniforms.uShiftFactor.value = shiftFactor;
        if (playerPos) {
            if (typeof this._sharedUniforms.uPlayerPos.value.set === 'function') {
                this._sharedUniforms.uPlayerPos.value.set(playerPos.x || 0, playerPos.y || 0, playerPos.z || 0);
            } else if (THREE?.Vector3) {
                this._sharedUniforms.uPlayerPos.value = new THREE.Vector3(playerPos.x || 0, playerPos.y || 0, playerPos.z || 0);
            } else {
                this._sharedUniforms.uPlayerPos.value = { x: playerPos.x || 0, y: playerPos.y || 0, z: playerPos.z || 0 };
            }
        }
    },

    getLayerDef(layerId) {
        return LANDSCAPE_LAYER_DEFS.find((l) => l.id === layerId) || LANDSCAPE_LAYER_DEFS[0];
    },

    createPackedOrmTextures(THREE, layerId = 'TRN_MAT_01', size = 256) {
        if (!THREE || typeof document === 'undefined') return null;
        const key = `orm_${layerId}_${size}`;
        if (this._textureCache.has(key)) return this._textureCache.get(key);
        const def = this.getLayerDef(layerId);
        const seed = layerId.split('').reduce((acc, c) => acc + c.charCodeAt(0) * 31, 0);

        const bcCanvas = document.createElement('canvas');
        const ormCanvas = document.createElement('canvas');
        bcCanvas.width = bcCanvas.height = size;
        ormCanvas.width = ormCanvas.height = size;
        const bCtx = bcCanvas.getContext('2d');
        const oCtx = ormCanvas.getContext('2d');
        const bImg = bCtx.createImageData(size, size);
        const oImg = oCtx.createImageData(size, size);

        const r0 = (def.hex >> 16) & 255, g0 = (def.hex >> 8) & 255, b0 = def.hex & 255;
        const r1 = (def.accentHex >> 16) & 255, g1 = (def.accentHex >> 8) & 255, b1 = def.accentHex & 255;

        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const i = (y * size + x) * 4;
                const n1 = _hash2D(x >> 2, y >> 2, seed);
                const n2 = _hash2D(x, y, seed + 97);
                const hVal = Math.max(0, Math.min(1, n1 * 0.68 + n2 * 0.32));
                bImg.data[i]     = _clampSRGBByte(r0 + (r1 - r0) * n1 + (n2 - 0.5) * 18);
                bImg.data[i + 1] = _clampSRGBByte(g0 + (g1 - g0) * n1 + (n2 - 0.5) * 18);
                bImg.data[i + 2] = _clampSRGBByte(b0 + (b1 - b0) * n1 + (n2 - 0.5) * 18);
                bImg.data[i + 3] = 255;

                const ao = Math.round(165 + hVal * 90);
                const puddle = def.puddleSupport && hVal < 0.32 ? 0.14 : def.roughness;
                const rough = Math.round(Math.max(0.08, Math.min(0.98, puddle + (n2 - 0.5) * 0.14)) * 255);
                oImg.data[i] = ao;
                oImg.data[i + 1] = rough;
                oImg.data[i + 2] = Math.round(def.metallic * 255);
                oImg.data[i + 3] = Math.round(hVal * 255);
            }
        }
        bCtx.putImageData(bImg, 0, 0);
        oCtx.putImageData(oImg, 0, 0);

        const map = new THREE.CanvasTexture(bcCanvas);
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        if (THREE.SRGBColorSpace) map.colorSpace = THREE.SRGBColorSpace;
        const ormMap = new THREE.CanvasTexture(ormCanvas);
        ormMap.wrapS = ormMap.wrapT = THREE.RepeatWrapping;
        const bundle = { layerId, map, ormMap, roughness: def.roughness, metallic: def.metallic };
        this._textureCache.set(key, bundle);
        return bundle;
    },
    createBlackwaterBogMaterial(THREE, opts = {}) {
        if (!THREE) return null;
        const cacheKey = opts.cacheKey || 'TRN_WAT_01_blackwater';
        if (this._materialCache.has(cacheKey)) return this._materialCache.get(cacheKey);
        const mat = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            uniforms: {
                uTime: this._sharedUniforms.uTime,
                uPlayerPos: this._sharedUniforms.uPlayerPos,
                uShoreRadius: { value: opts.shoreRadius ?? 120.0 },
                uFogColor: { value: new THREE.Color(opts.fogHex ?? 0x0f141a) },
                uFogDensity: { value: opts.fogDensity ?? 0.0045 },
                uDeepColor: { value: new THREE.Color(0x0c0e0b) },
                uScumColor: { value: new THREE.Color(0x28321c) }
            },
            vertexShader: `
                uniform float uTime;
                varying vec3 vWorldPos;
                varying vec2 vLocalXZ;
                void main() {
                    vLocalXZ = position.xz;
                    vec4 wp = modelMatrix * vec4(position, 1.0);
                    wp.y += sin(wp.x * 0.45 + uTime * 1.1) * cos(wp.z * 0.40 + uTime * 0.85) * 0.035;
                    vWorldPos = wp.xyz;
                    gl_Position = projectionMatrix * viewMatrix * wp;
                }
            `,
            fragmentShader: `
                uniform float uTime;
                uniform vec3 uPlayerPos;
                uniform float uShoreRadius;
                uniform vec3 uFogColor;
                uniform float uFogDensity;
                uniform vec3 uDeepColor;
                uniform vec3 uScumColor;
                varying vec3 vWorldPos;
                varying vec2 vLocalXZ;
                void main() {
                    float r = length(vLocalXZ);
                    float shoreFade = smoothstep(uShoreRadius, uShoreRadius * 0.72, r);
                    float ripple = sin(vLocalXZ.x * 1.6 + uTime * 0.9) * cos(vLocalXZ.y * 1.4 - uTime * 0.7) * 0.5 + 0.5;
                    float oilBand = sin(vLocalXZ.x * 0.38 - vLocalXZ.y * 0.44 + uTime * 0.28 + ripple * 2.2);
                    vec3 iridescence = vec3(
                        0.5 + 0.5 * sin(oilBand * 3.1),
                        0.5 + 0.5 * sin(oilBand * 3.1 + 2.1),
                        0.5 + 0.5 * sin(oilBand * 3.1 + 4.2)
                    ) * 0.14;
                    float wake = smoothstep(5.5, 0.4, distance(vWorldPos.xz, uPlayerPos.xz)) * 0.16;
                    vec3 col = mix(uScumColor, uDeepColor, clamp(shoreFade * 0.85 + 0.15, 0.0, 1.0));
                    col += iridescence * (0.45 + 0.55 * ripple) + vec3(0.08, 0.11, 0.12) * wake;
                    float d = length(cameraPosition - vWorldPos);
                    float fogF = 1.0 - exp(-uFogDensity * uFogDensity * d * d);
                    col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));
                    gl_FragColor = vec4(col, clamp(0.82 * shoreFade + 0.12, 0.18, 0.94));
                }
            `
        });
        this._materialCache.set(cacheKey, mat);
        return mat;
    },
    createGrimdarkVertexPaintMaterial(THREE, opts = {}) {
        if (!THREE) return null;
        const layerId = opts.layerId || 'TRN_MAT_06';
        const cacheKey = opts.cacheKey || `vp_${layerId}_${opts.baseHex ?? 0x3b4046}`;
        if (this._materialCache.has(cacheKey)) return this._materialCache.get(cacheKey);
        const tex = this.createPackedOrmTextures(THREE, layerId, 256);
        const mat = new THREE.MeshStandardMaterial({
            color: opts.baseHex ?? 0xffffff,
            map: tex?.map || null,
            aoMap: tex?.ormMap || null,
            roughnessMap: tex?.ormMap || null,
            metalnessMap: tex?.ormMap || null,
            roughness: opts.roughness ?? (tex?.roughness ?? 0.82),
            metalness: opts.metalness ?? (tex?.metallic ?? 0.08),
            vertexColors: opts.vertexColors !== false
        });
        mat.userData.vertexPaintSpec = ENV_TECH_STANDARDS.vertexPaintChannels;
        const sharedU = this._sharedUniforms;
        mat.onBeforeCompile = (shader) => {
            shader.uniforms.uShiftFactor = sharedU.uShiftFactor;
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vEnvWorldPos;\nvarying vec3 vEnvWorldNormal;')
                .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEnvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvEnvWorldNormal = normalize(mat3(modelMatrix) * objectNormal);');
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', '#include <common>\nuniform float uShiftFactor;\nvarying vec3 vEnvWorldPos;\nvarying vec3 vEnvWorldNormal;')
                .replace('#include <color_fragment>', `#include <color_fragment>
                    float vpMoss = clamp(diffuseColor.r * 0.85, 0.0, 1.0) * smoothstep(0.0, 0.7, vEnvWorldNormal.y + 0.25);
                    float vpMud = clamp(diffuseColor.g * 0.90, 0.0, 1.0) * smoothstep(1.8, -0.2, vEnvWorldPos.y);
                    float vpAsh = clamp(diffuseColor.b + uShiftFactor * 0.45, 0.0, 1.0) * smoothstep(0.35, 0.9, vEnvWorldNormal.y);
                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.22, 0.12), vpMoss * 0.65);
                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.07, 0.05), vpMud * 0.72);
                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.58, 0.60, 0.63), vpAsh * 0.55);
                `)
                .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
                    float wetMask = smoothstep(1.5, -0.2, vEnvWorldPos.y);
                    roughnessFactor = mix(roughnessFactor, 0.18, wetMask * 0.65);
                `);
        };
        this._materialCache.set(cacheKey, mat);
        return mat;
    },

    injectHierarchicalWindAndBend(material, opts = {}) {
        if (!material) return null;
        const sharedU = this._sharedUniforms;
        const swayAmp = opts.swayAmp ?? 0.16;
        const branchAmp = opts.branchAmp ?? 0.06;
        const bendStr = opts.bendStrength ?? 0.75;
        material.userData.hierarchicalWind = true;
        const prevCompile = material.onBeforeCompile;
        material.onBeforeCompile = (shader, renderer) => {
            if (prevCompile) prevCompile(shader, renderer);
            shader.uniforms.uEnvTime = sharedU.uTime;
            shader.uniforms.uEnvWind = sharedU.uWindStrength;
            shader.uniforms.uEnvPlayerPos = sharedU.uPlayerPos;
            shader.uniforms.uEnvBendRadius = sharedU.uBendRadius;
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', `#include <common>\nuniform float uEnvTime;\nuniform float uEnvWind;\nuniform vec3 uEnvPlayerPos;\nuniform float uEnvBendRadius;`)
                .replace('#include <begin_vertex>', `#include <begin_vertex>
                    float hNorm = clamp(position.y / ${Number(opts.maxHeight ?? 8.0).toFixed(2)}, 0.0, 1.0);
                    float trunkSway = sin(uEnvTime * 1.15 + position.x * 0.35) * (${Number(swayAmp).toFixed(3)} * uEnvWind) * hNorm * hNorm;
                    float twigFlutter = sin(uEnvTime * 5.2 + position.x * 3.1 + position.z * 2.7) * (${Number(branchAmp).toFixed(3)} * uEnvWind) * hNorm;
                    transformed.x += trunkSway + twigFlutter;
                    transformed.z += cos(uEnvTime * 0.95 + position.z * 0.35) * (${Number(swayAmp * 0.6).toFixed(3)} * uEnvWind) * hNorm * hNorm;
                    vec4 wpBend = modelMatrix * vec4(transformed, 1.0);
                    vec2 toP = wpBend.xz - uEnvPlayerPos.xz;
                    float distP = length(toP);
                    float push = smoothstep(uEnvBendRadius, 0.15, distP) * ${Number(bendStr).toFixed(2)} * hNorm;
                    vec2 pushDir = distP > 0.01 ? (toP / distP) : vec2(1.0, 0.0);
                    transformed.xz += pushDir * push;
                    transformed.y -= push * 0.22;
                `);
        };
        return material;
    }
};

export default EnvMasterShaders;
