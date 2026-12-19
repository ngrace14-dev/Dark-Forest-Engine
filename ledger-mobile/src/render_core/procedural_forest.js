// ============================================================================
// Dark Forest Engine - Procedural Forest Floor, Wind Grass & Redwood Canopy
// File: src/render_core/procedural_forest.js
// ============================================================================

export function makeForestSeededRandom(seedInit) {
    let seed = (Number(seedInit) || 1337) % 2147483647;
    if (seed <= 0) seed += 2147483646;
    return () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };
}

export function hash2(ix, iz, seed) {
    let h = Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise2D(x, z, seed) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed);
    const c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x, z, seed, octaves = 4) {
    let sum = 0, amp = 0.5, freq = 1, norm = 0;
    for (let i = 0; i < octaves; i++) {
        sum += valueNoise2D(x * freq, z * freq, seed + i * 101) * amp;
        norm += amp; amp *= 0.5; freq *= 2.02;
    }
    return norm > 0 ? sum / norm : 0.5;
}

export function ridgedNoise2D(x, z, seed, octaves = 4) {
    let sum = 0, amp = 0.5, freq = 1, weight = 1;
    for (let i = 0; i < octaves; i++) {
        let n = 1.0 - Math.abs(valueNoise2D(x * freq, z * freq, seed + i * 211) * 2.0 - 1.0);
        n = n * n * weight;
        weight = Math.max(0, Math.min(1, n * 1.8));
        sum += n * amp; freq *= 2.1; amp *= 0.5;
    }
    return Math.max(0, Math.min(1, sum));
}

export const SLOPE_ASPECT_DEFAULTS = Object.freeze({
    hemisphere: 1,                 // +1 = Northern (poleward = North -Z), -1 = Southern (poleward = South +Z)
    worldNorth: Object.freeze({ x: 0, y: 0, z: -1 }),
    sunDirection: null,            // Optional noon sun direction; derives poleward = -normalize(horiz(sunDirection))
    aspectStrength: 1.0,           // 0.0 disables slope-aspect bias
    minSlopeSin: 0.02,             // Ignore micro-jitter slopes below ~1.1 deg
    maxCliffSlopeSin: 0.88,        // Steep cliff cutoff (~61 deg): cliffs stay bare
    northDensityMultiplier: 1.35,  // Moist poleward slope density multiplier
    southDensityMultiplier: 0.35,  // Dry sun-exposed slope density multiplier
    northScaleMultiplier: 1.20,    // Taller/mature foliage scale on moist slopes
    southScaleMultiplier: 0.72,    // Stunted/compact foliage scale on dry slopes
    aspectNoiseBlend: 0.22,        // Low-frequency organic transition breakup
    steepDryBareCutoff: -0.58,     // Drop density smoothly to 0 on steep dry equatorward slopes
    debugAspectColors: false       // Debug blue/green (moist +) vs red/yellow (dry -) tinting
});

export function sampleTerrainNormal(x, z, sampleHeightFn, eps = 0.6) {
    if (typeof sampleHeightFn !== 'function') return { x: 0, y: 1, z: 0 };
    const hL = sampleHeightFn(x - eps, z);
    const hR = sampleHeightFn(x + eps, z);
    const hD = sampleHeightFn(x, z - eps);
    const hU = sampleHeightFn(x, z + eps);
    const nx = -(hR - hL) / (2 * eps);
    const nz = -(hU - hD) / (2 * eps);
    const len = Math.hypot(nx, 1, nz) || 1;
    return { x: nx / len, y: 1 / len, z: nz / len };
}

export function computeSlopeAspectFactor(normal, cfg = {}, wx = 0, wz = 0) {
    const d = SLOPE_ASPECT_DEFAULTS;
    const strength = cfg?.aspectStrength ?? d.aspectStrength;
    const hemi = cfg?.hemisphere === -1 ? -1 : 1;
    const nDens = cfg?.northDensityMultiplier ?? d.northDensityMultiplier;
    const sDens = cfg?.southDensityMultiplier ?? d.southDensityMultiplier;
    const nScale = cfg?.northScaleMultiplier ?? d.northScaleMultiplier;
    const sScale = cfg?.southScaleMultiplier ?? d.southScaleMultiplier;
    const minSlope = cfg?.minSlopeSin ?? d.minSlopeSin;
    const maxCliff = cfg?.maxCliffSlopeSin ?? d.maxCliffSlopeSin;
    const noiseBlend = cfg?.aspectNoiseBlend ?? d.aspectNoiseBlend;
    const steepDryCut = cfg?.steepDryBareCutoff ?? d.steepDryBareCutoff;

    const nx0 = normal?.x ?? 0, ny0 = normal?.y ?? 1, nz0 = normal?.z ?? 0;
    const nLen = Math.hypot(nx0, ny0, nz0) || 1;
    const nx = nx0 / nLen, ny = ny0 / nLen, nz = nz0 / nLen;
    const horizLen = Math.hypot(nx, nz); // sin(slopeAngle)
    const cliffMask = horizLen >= maxCliff ? 0 : (horizLen > maxCliff - 0.14 ? 1 - (horizLen - (maxCliff - 0.14)) / 0.14 : 1);

    let px = (cfg?.worldNorth?.x ?? 0) * hemi;
    let pz = (cfg?.worldNorth?.z ?? -1) * hemi;
    if (cfg?.sunDirection && Math.hypot(cfg.sunDirection.x || 0, cfg.sunDirection.z || 0) > 1e-4) {
        const sl = Math.hypot(cfg.sunDirection.x || 0, cfg.sunDirection.z || 0);
        px = -(cfg.sunDirection.x || 0) / sl;
        pz = -(cfg.sunDirection.z || 0) / sl;
    } else {
        const pl = Math.hypot(px, pz) || 1;
        px /= pl; pz /= pl;
    }

    const slopeFade = horizLen <= minSlope ? 0 : Math.min(1, (horizLen - minSlope) / 0.08);
    const rawAspect = (nx * px + nz * pz) * slopeFade;
    const nSample = noiseBlend > 0 ? (fbm2D(wx * 0.022, wz * 0.022, 7319, 3) - 0.5) * 2.0 * horizLen * slopeFade * noiseBlend : 0;
    const aspectFactor = strength <= 0 ? 0 : Math.max(-1, Math.min(1, (rawAspect + nSample) * strength));
    const moistureNorm = (aspectFactor + 1.0) * 0.5;

    let steepDryFade = 1.0;
    if (strength > 0 && aspectFactor < steepDryCut && horizLen > 0.25) {
        steepDryFade = Math.max(0, 1.0 - ((steepDryCut - aspectFactor) / Math.max(0.1, 1 + steepDryCut)) * 1.45);
    }

    const densityMult = (strength <= 0 ? 1.0 : (sDens + (nDens - sDens) * moistureNorm) * steepDryFade) * cliffMask;
    const scaleMult = strength <= 0 ? 1.0 : (sScale + (nScale - sScale) * moistureNorm);
    const speciesWeights = {
        lushTree: Math.max(0.05, Math.min(1.0, 0.45 + aspectFactor * 0.55)),
        fern: Math.max(0.02, Math.min(1.0, 0.35 + aspectFactor * 0.65)),
        scrub: Math.max(0.08, Math.min(1.0, 0.55 - aspectFactor * 0.45)),
        dryGrass: Math.max(0.05, Math.min(1.0, 0.50 - aspectFactor * 0.50))
    };
    // Lush cool-emerald tint on poleward slopes (+) vs warm dry ochre on equatorward slopes (-)
    const foliageRGB = aspectFactor >= 0
        ? [0.92 - aspectFactor * 0.14, 1.0 + aspectFactor * 0.12, 0.96 - aspectFactor * 0.06]
        : [1.0 + (-aspectFactor) * 0.14, 1.0 - (-aspectFactor) * 0.04, 0.92 - (-aspectFactor) * 0.24];
    const debugRGB = aspectFactor >= 0
        ? [0.16 * (1 - aspectFactor), 0.55 + 0.35 * aspectFactor, 0.45 + 0.55 * aspectFactor]
        : [0.58 + 0.42 * (-aspectFactor), 0.48 - 0.32 * (-aspectFactor), 0.14];

    return {
        aspectFactor, rawAspect, moistureNorm, cliffMask, slopeSin: horizLen,
        densityMult, scaleMult, speciesWeights, foliageRGB, debugRGB
    };
}

export const ProceduralForestSystem = {
    version: '1.3.0',
    SLOPE_ASPECT_DEFAULTS,
    sampleTerrainNormal,
    computeSlopeAspectFactor,
    _textureCache: new Map(),
    _materialCache: new Map(),
    _geometryCache: new Map(),

    clearCache() {
        this._textureCache.clear();
        this._materialCache.clear();
        this._geometryCache.clear();
    },

    getFloorHeight(x, z, clearings = null) {
        const gentleRoll =
            Math.sin(x * 0.18) * Math.cos(z * 0.16) * 0.22 +
            Math.sin((x + z) * 0.09) * 0.16;
        let minClearingDist = Math.hypot(x, z);
        if (Array.isArray(clearings)) {
            for (let i = 0; i < clearings.length; i++) {
                const c = clearings[i];
                const d = Math.hypot(x - c.x, z - c.z);
                if (d < minClearingDist) minClearingDist = d;
            }
        }
        const clearingBlend = Math.min(1, Math.max(0, (minClearingDist - 1.6) / 4.5));
        return gentleRoll * clearingBlend;
    },

    getMountainRingFactor(x, z, forestRadius = 7200000, mountainWidth = 1800000) {
        const r = Math.hypot(x, z);
        if (r <= forestRadius) return 0;
        const t = Math.max(0, Math.min(1, (r - forestRadius) / Math.max(1, mountainWidth)));
        return Math.sin(t * Math.PI);
    },

    getLakeDepthFactor(wx, wz, greatLakeSink = null) {
        if (!greatLakeSink || !greatLakeSink.radius) return 0;
        const dist = Math.hypot(wx - greatLakeSink.x, wz - greatLakeSink.z);
        if (dist >= greatLakeSink.radius) return 0;
        const norm = 1.0 - dist / greatLakeSink.radius;
        return Math.pow(norm, 0.72);
    },

    sampleElevation(wx, wz, biome = 'DARK_FOREST', opts = {}) {
        const seed = opts.seed ?? 1042;
        const forestRadius = opts.forestRadius ?? 7200000;
        const mountainWidth = opts.mountainWidth ?? 1800000;
        const freq = opts.noiseFreq ?? 0.014;
        const sx = wx * freq, sz = wz * freq;

        const warpX = (fbm2D(sx + 11.3, sz - 7.1, seed + 19, 3) - 0.5) * 1.35;
        const warpZ = (fbm2D(sx - 5.4, sz + 13.8, seed + 47, 3) - 0.5) * 1.35;

        let elev = 0.5;
        if (biome === 'ENDLESS_DUNES') {
            const angle = 0.42;
            const rotX = wx * 0.018, rotZ = wz * 0.018;
            const u = rotX * Math.cos(angle) - rotZ * Math.sin(angle);
            const v = rotX * Math.sin(angle) + rotZ * Math.cos(angle);
            const duneWave = 0.5 + 0.5 * Math.sin(u * 2.4 + fbm2D(u * 0.7, v * 0.7, seed + 7, 3) * 4.2);
            const crossDune = fbm2D(u * 1.3 + warpX, v * 0.65 + warpZ, seed + 31, 4);
            const microRipple = 0.5 + 0.5 * Math.sin((u * 19 + v * 11) + crossDune * 3.0);
            elev = duneWave * 0.52 + crossDune * 0.40 + microRipple * 0.08;
        } else if (biome === 'MOUNTAIN_RING') {
            const ridges = ridgedNoise2D(sx * 1.25 + warpX * 0.6, sz * 1.25 + warpZ * 0.6, seed + 83, 4);
            const baseFbm = fbm2D(sx * 0.90, sz * 0.90, seed + 131, 4);
            const ringArch = this.getMountainRingFactor(wx, wz, forestRadius, mountainWidth);
            elev = ridges * 0.68 + baseFbm * 0.32;
            if (ringArch > 0) {
                const ringRidge = ridgedNoise2D(wx * 0.024 + 4.1, wz * 0.024 - 2.7, seed + 307, 4);
                elev = Math.min(1.0, elev * (1.0 - ringArch * 0.45) + ringArch * (0.48 + ringRidge * 0.52));
            }
        } else {
            const gentle = fbm2D(sx + warpX * 0.45, sz + warpZ * 0.45, seed + 53, 4);
            const subtleRidge = ridgedNoise2D(sx * 0.9, sz * 0.9, seed + 97, 3) * 0.24;
            elev = gentle * 0.78 + subtleRidge;
        }

        if (biome !== 'ENDLESS_DUNES' && opts.greatLakeSink) {
            const lakeDepth = this.getLakeDepthFactor(wx, wz, opts.greatLakeSink);
            if (lakeDepth > 0) elev = Math.max(0.02, elev * (1.0 - lakeDepth * 0.82) - lakeDepth * 0.14);
        }
        return Math.max(0, Math.min(1, elev));
    },

    getZoneTerrainHeight(x, z, biome = 'DARK_FOREST', opts = {}) {
        const clearings = opts.clearings || null;
        const forestRadius = opts.forestRadius ?? 7200000;
        const mountainWidth = opts.mountainWidth ?? 1800000;
        const mountainOuter = forestRadius + mountainWidth;

        let minClearingDist = Math.hypot(x, z);
        if (Array.isArray(clearings)) {
            for (let i = 0; i < clearings.length; i++) {
                const c = clearings[i];
                const d = Math.hypot(x - c.x, z - c.z);
                if (d < minClearingDist) minClearingDist = d;
            }
        }
        const clearingBlend = Math.min(1, Math.max(0, (minClearingDist - 1.6) / 6.0));
        if (clearingBlend <= 0.001) return 0;

        const elev = this.sampleElevation(x, z, biome, opts);

        if (biome === 'ENDLESS_DUNES') {
            const radial = Math.hypot(x, z);
            const edgeBlend = Math.min(1, Math.max(0.18, (radial - mountainOuter) / 80));
            return (elev - 0.44) * 14.5 * edgeBlend * clearingBlend;
        }

        if (biome === 'MOUNTAIN_RING') {
            const ringArch = this.getMountainRingFactor(x, z, forestRadius, mountainWidth);
            const ringEnvelope = 0.35 + 0.65 * ringArch;
            const inTerminusPass = (z < -(forestRadius - 120) && Math.abs(x) < 150);
            const passAtten = inTerminusPass ? 0.10 : 1.0;
            return (elev - 0.38) * 20.0 * ringEnvelope * passAtten * clearingBlend;
        }

        const microRoll = Math.sin(x * 0.18) * Math.cos(z * 0.16) * 0.16;
        const lakeDepth = opts.greatLakeSink ? this.getLakeDepthFactor(x, z, opts.greatLakeSink) : 0;
        const lakeBasin = lakeDepth > 0 ? -lakeDepth * 1.9 : 0;
        return ((elev - 0.46) * 3.2 + microRoll + lakeBasin) * clearingBlend;
    },

    createForestFloorTextures(THREE, opts = {}) {
        const size = opts.size || 512;
        const repeat = opts.repeat || 9;
        const cacheKey = opts.cacheKey || `forest_floor_${size}_${repeat}`;
        if (this._textureCache.has(cacheKey)) return this._textureCache.get(cacheKey);
        if (typeof document === 'undefined' || !THREE) return null;

        const mk = () => {
            const c = document.createElement('canvas');
            c.width = size; c.height = size;
            return c;
        };
        const albedoCvs = mk(), bumpCvs = mk(), roughCvs = mk();
        const aCtx = albedoCvs.getContext?.('2d');
        const bCtx = bumpCvs.getContext?.('2d');
        const rCtx = roughCvs.getContext?.('2d');
        const rand = makeForestSeededRandom(40921);

        if (aCtx?.fillRect && bCtx?.fillRect && rCtx?.fillRect) {
            aCtx.fillStyle = '#1b1511'; aCtx.fillRect(0, 0, size, size);
            bCtx.fillStyle = 'rgb(95,95,95)'; bCtx.fillRect(0, 0, size, size);
            rCtx.fillStyle = 'rgb(215,215,215)'; rCtx.fillRect(0, 0, size, size);

            if (typeof aCtx.arc === 'function') {
                for (let i = 0; i < 65; i++) {
                    const cx = rand() * size, cy = rand() * size, rad = 14 + rand() * 34;
                    const grad = aCtx.createRadialGradient?.(cx, cy, rad * 0.1, cx, cy, rad);
                    if (grad) {
                        grad.addColorStop(0, 'rgba(36, 56, 26, 0.72)');
                        grad.addColorStop(0.65, 'rgba(26, 40, 20, 0.42)');
                        grad.addColorStop(1, 'rgba(26, 40, 20, 0)');
                        aCtx.fillStyle = grad;
                    } else aCtx.fillStyle = 'rgba(36, 56, 26, 0.52)';
                    aCtx.beginPath(); aCtx.arc(cx, cy, rad, 0, Math.PI * 2); aCtx.fill();

                    const bGrad = bCtx.createRadialGradient?.(cx, cy, 2, cx, cy, rad);
                    if (bGrad) {
                        bGrad.addColorStop(0, 'rgba(195,195,195,0.45)');
                        bGrad.addColorStop(1, 'rgba(110,110,110,0)');
                        bCtx.fillStyle = bGrad;
                    } else bCtx.fillStyle = 'rgba(165,165,165,0.35)';
                    bCtx.beginPath(); bCtx.arc(cx, cy, rad, 0, Math.PI * 2); bCtx.fill();

                    rCtx.fillStyle = 'rgba(145,145,145,0.32)';
                    rCtx.beginPath(); rCtx.arc(cx, cy, rad * 0.8, 0, Math.PI * 2); rCtx.fill();
                }
            }

            if (typeof aCtx.moveTo === 'function' && typeof bCtx.moveTo === 'function') {
                for (let i = 0; i < 1600; i++) {
                    const x = rand() * size, y = rand() * size, ang = rand() * Math.PI * 2;
                    const len = 5 + rand() * 11, isTwig = rand() > 0.9;
                    aCtx.strokeStyle = isTwig ? 'rgba(58, 36, 24, 0.85)'
                        : (rand() > 0.35 ? 'rgba(84, 38, 22, 0.68)' : 'rgba(54, 44, 24, 0.62)');
                    aCtx.lineWidth = isTwig ? 2.2 : 1.15;
                    aCtx.beginPath(); aCtx.moveTo(x, y); aCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); aCtx.stroke();

                    bCtx.strokeStyle = isTwig ? 'rgba(215,215,215,0.6)' : 'rgba(155,155,155,0.35)';
                    bCtx.lineWidth = isTwig ? 2.0 : 1.0;
                    bCtx.beginPath(); bCtx.moveTo(x, y); bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); bCtx.stroke();
                }
            }
        }

        const toTex = (cvs, isSRGB) => {
            if (!THREE.CanvasTexture) return null;
            const tex = new THREE.CanvasTexture(cvs);
            tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(repeat, repeat);
            if (isSRGB && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
            tex.needsUpdate = true;
            return tex;
        };

        const bundle = {
            map: toTex(albedoCvs, true),
            bumpMap: toTex(bumpCvs, false),
            roughnessMap: toTex(roughCvs, false)
        };
        const reg = (typeof AssetRegistry !== 'undefined' ? AssetRegistry : globalThis?.AssetRegistry) || null;
        if (reg?.loadRootTextureImage && reg?.sliceAtlasTileTexture && reg?.ROOT_TEXTURE_SHEETS) {
            reg.loadRootTextureImage(reg.ROOT_TEXTURE_SHEETS.FOREST_REDWOOD_4X4, (r) => {
                if (!r?.ok || !r.image) return;
                const tex = reg.sliceAtlasTileTexture(THREE, r.image, {
                    cols: 4, rows: 4,
                    mosaic: [[0, 0], [1, 0], [2, 0], [3, 0]],
                    tileSize: 512, repeat, srgb: true
                });
                if (tex) {
                    bundle.map = tex;
                    for (const mat of this._materialCache.values()) {
                        if (mat?.userData?._forestFloorBundleKey === cacheKey) {
                            mat.map = tex;
                            mat.needsUpdate = true;
                        }
                    }
                }
            });
        }
        this._textureCache.set(cacheKey, bundle);
        return bundle;
    },

    createForestFloorMaterial(THREE, opts = {}) {
        if (!THREE) return null;
        const cacheKey = opts.cacheKey || `forest_floor_mat_${opts.repeat || 9}`;
        if (!opts.noCache && this._materialCache.has(cacheKey)) return this._materialCache.get(cacheKey);
        const tex = this.createForestFloorTextures(THREE, opts);
        const mat = new THREE.MeshStandardMaterial({
            color: opts.color ?? 0xffffff,
            map: tex?.map || null,
            bumpMap: tex?.bumpMap || null,
            bumpScale: opts.bumpScale ?? 0.08,
            roughnessMap: tex?.roughnessMap || null,
            roughness: 0.86,
            metalness: 0.02
        });
        mat.userData._forestFloorBundleKey = opts.cacheKey || `forest_floor_${opts.size || 512}_${opts.repeat || 9}`;
        if (!opts.noCache) this._materialCache.set(cacheKey, mat);
        return mat;
    },

    createWindGrassField(THREE, opts = {}) {
        if (!THREE || !THREE.InstancedMesh) return null;
        const grassCount = opts.count || 2600;
        const spreadRadius = opts.radius || 55;
        const grassBladeGeo = new THREE.PlaneGeometry(0.055, 0.48, 1, 3);
        grassBladeGeo.translate(0, 0.24, 0);
        const gbPos = grassBladeGeo.getAttribute('position');
        const gbHeights = new Float32Array(gbPos.count);
        for (let i = 0; i < gbPos.count; i++) {
            const y = gbPos.getY(i);
            const hNorm = Math.max(0, y / 0.48);
            gbHeights[i] = hNorm;
            const taper = 1.0 - hNorm * 0.78;
            gbPos.setX(i, gbPos.getX(i) * taper);
            gbPos.setZ(i, Math.pow(hNorm, 1.6) * 0.08);
        }
        grassBladeGeo.setAttribute('aHeightNorm', new THREE.BufferAttribute(gbHeights, 1));
        grassBladeGeo.computeVertexNormals();

        const grassUniforms = {
            uTime: { value: 0 },
            uWindStrength: { value: opts.windStrength ?? 0.45 },
            uFade: { value: new THREE.Vector3(opts.fadeStart ?? 38.0, opts.fadeEnd ?? 68.0, opts.fadeSpread ?? 14.0) },
            uGrassWide: { value: opts.grassWide ?? 1.0 }
        };
        const grassMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.78,
            metalness: 0.02,
            side: THREE.DoubleSide
        });
        grassMat.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = grassUniforms.uTime;
            shader.uniforms.uWindStrength = grassUniforms.uWindStrength;
            shader.uniforms.uFade = grassUniforms.uFade;
            shader.uniforms.uGrassWide = grassUniforms.uGrassWide;
            shader.vertexShader = shader.vertexShader.replace(
                '#include <common>',
                `#include <common>\n attribute float aHeightNorm;\n uniform float uTime;\n uniform float uWindStrength;\n uniform vec3 uFade;\n uniform float uGrassWide;`
            );
            shader.vertexShader = shader.vertexShader.replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>\n vec4 instWorld = modelMatrix * (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0));\n float gRand = fract(sin(dot(instWorld.xz, vec2(12.9898, 78.233))) * 43758.5453);\n float gKeep = 1.0 - smoothstep(uFade.x, uFade.y, distance(instWorld.xz, cameraPosition.xz) + (gRand - 0.5) * uFade.z);\n transformed.x *= uGrassWide * step(0.01, gKeep);\n transformed.y *= gKeep;\n float gust = sin(instWorld.x * 0.45 + instWorld.z * 0.35 + uTime * 1.8) * 0.5 + 0.5;\n float flutter = cos(instWorld.x * 1.9 - instWorld.z * 1.4 + uTime * 4.2) * 0.25;\n float bend = pow(aHeightNorm, 1.65) * uWindStrength * (0.14 + gust * 0.24 + flutter * 0.08) * gKeep;\n transformed.x += bend;\n transformed.z += bend * 0.45;`
            );
        };

        const mesh = new THREE.InstancedMesh(grassBladeGeo, grassMat, grassCount);
        mesh.castShadow = false;
        mesh.receiveShadow = true;

        // Zero-shadow-map GPU-instanced planar grass shadow pass (shares instanceMatrix & wind sway)
        let shadowMesh = null;
        if (THREE.ShaderMaterial) {
            const shadowBladeGeo = new THREE.PlaneGeometry(0.06, 0.48, 1, 1);
            shadowBladeGeo.translate(0, 0.24, 0);
            const sbPos = shadowBladeGeo.getAttribute('position');
            const sbHeights = new Float32Array(sbPos.count);
            for (let i = 0; i < sbPos.count; i++) {
                const hNorm = Math.max(0, sbPos.getY(i) / 0.48);
                sbHeights[i] = hNorm;
                sbPos.setX(i, sbPos.getX(i) * (1.0 - hNorm * 0.78));
            }
            shadowBladeGeo.setAttribute('aHeightNorm', new THREE.BufferAttribute(sbHeights, 1));
            const planarGrassShadowMat = new THREE.ShaderMaterial({
                uniforms: {
                    uTime: grassUniforms.uTime,
                    uWindStrength: grassUniforms.uWindStrength,
                    uFade: grassUniforms.uFade,
                    uGrassWide: grassUniforms.uGrassWide,
                    uLightDir: { value: new THREE.Vector3(-0.46, -0.78, -0.42).normalize() },
                    uShadowColor: { value: new THREE.Color(0x050811) },
                    uShadowOpacity: { value: 0.34 },
                    uZBias: { value: 0.018 }
                },
                vertexShader: `
                    attribute float aHeightNorm;
                    uniform float uTime, uWindStrength, uGrassWide, uZBias;
                    uniform vec3 uLightDir, uFade;
                    void main() {
                        vec3 transformed = position;
                        vec4 instRoot = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
                        vec4 worldRoot = modelMatrix * instRoot;
                        float gRand = fract(sin(dot(worldRoot.xz, vec2(12.9898, 78.233))) * 43758.5453);
                        float gKeep = 1.0 - smoothstep(uFade.x, uFade.y, distance(worldRoot.xz, cameraPosition.xz) + (gRand - 0.5) * uFade.z);
                        if (gKeep <= 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
                        transformed.x *= uGrassWide;
                        transformed.y *= gKeep;
                        float gust = sin(worldRoot.x * 0.45 + worldRoot.z * 0.35 + uTime * 1.8) * 0.5 + 0.5;
                        float flutter = cos(worldRoot.x * 1.9 - worldRoot.z * 1.4 + uTime * 4.2) * 0.25;
                        float bend = pow(aHeightNorm, 1.65) * uWindStrength * (0.14 + gust * 0.24 + flutter * 0.08) * gKeep;
                        transformed.x += bend;
                        transformed.z += bend * 0.45;
                        vec4 worldPos = modelMatrix * (instanceMatrix * vec4(transformed, 1.0));
                        vec3 N = vec3(0.0, 1.0, 0.0);
                        vec3 L = normalize(uLightDir);
                        float signedDist = worldPos.y - worldRoot.y;
                        float denom = min(dot(L, N), -0.15);
                        vec3 planarOffset = (signedDist >= 0.0) ? L * (-signedDist / denom) : N * (-signedDist);
                        worldPos.xyz += planarOffset + N * uZBias;
                        gl_Position = projectionMatrix * viewMatrix * worldPos;
                    }
                `,
                fragmentShader: `uniform vec3 uShadowColor; uniform float uShadowOpacity; void main() { gl_FragColor = vec4(uShadowColor, uShadowOpacity); }`,
                transparent: true,
                depthWrite: false,
                depthTest: true,
                side: THREE.DoubleSide,
                polygonOffset: true,
                polygonOffsetFactor: -1,
                polygonOffsetUnits: -2,
                stencilWrite: true,
                stencilRef: 1,
                stencilFunc: THREE.NotEqualStencilFunc ?? 517,
                stencilWriteMask: 0xff,
                stencilFuncMask: 0xff,
                stencilFail: THREE.KeepStencilOp ?? 7680,
                stencilZFail: THREE.KeepStencilOp ?? 7680,
                stencilZPass: THREE.ReplaceStencilOp ?? 7681
            });
            planarGrassShadowMat.userData.isPlanarShadowMaterial = true;
            shadowMesh = new THREE.InstancedMesh(shadowBladeGeo, planarGrassShadowMat, grassCount);
            shadowMesh.instanceMatrix = mesh.instanceMatrix;
            shadowMesh.castShadow = false;
            shadowMesh.receiveShadow = false;
            shadowMesh.frustumCulled = false;
            shadowMesh.renderOrder = 2;
            shadowMesh.userData.isPlanarShadowProxy = true;
        }
        const dummy = new THREE.Object3D();
        const forestPalette = [
            new THREE.Color(0x283c20),
            new THREE.Color(0x354d27),
            new THREE.Color(0x1f2f1a),
            new THREE.Color(0x4f4324)
        ];
        const mountainPalette = [
            new THREE.Color(0x3e523a),
            new THREE.Color(0x55614a),
            new THREE.Color(0x6b6a52),
            new THREE.Color(0x4a5748)
        ];
        const desertPalette = [
            new THREE.Color(0x9e8247),
            new THREE.Color(0xb89956),
            new THREE.Color(0x7d6c3b),
            new THREE.Color(0xc9ad6b)
        ];

        let currentAspectCfg = { ...SLOPE_ASPECT_DEFAULTS, ...(opts.aspectConfig || {}) };
        const populateChunk = (cx = 0, cz = 0, sampleHeightFn = null, isBlockedFn = null, biome = 'DARK_FOREST', aspectOverride = null) => {
            if (aspectOverride) currentAspectCfg = { ...currentAspectCfg, ...aspectOverride };
            const grassRand = makeForestSeededRandom(99217 + Math.round(cx) * 7 + Math.round(cz) * 13);
            const palette = biome === 'ENDLESS_DUNES' ? desertPalette : (biome === 'MOUNTAIN_RING' ? mountainPalette : forestPalette);
            const targetCount = biome === 'ENDLESS_DUNES' ? Math.floor(grassCount * 0.35) : (biome === 'MOUNTAIN_RING' ? Math.floor(grassCount * 0.55) : grassCount);
            let placed = 0;
            const maxCandidates = targetCount;
            const placeBlade = (lx, lz, gy, asp, hScaleBase, wScaleBase) => {
                if (placed >= grassCount) return;
                dummy.position.set(lx, gy - 0.015, lz);
                dummy.rotation.set((grassRand() - 0.5) * 0.16, grassRand() * Math.PI * 2, (grassRand() - 0.5) * 0.16);
                const hScale = hScaleBase * asp.scaleMult;
                const wScale = wScaleBase * (0.85 + 0.30 * asp.moistureNorm);
                dummy.scale.set(wScale, hScale, wScale);
                dummy.updateMatrix();
                mesh.setMatrixAt(placed, dummy.matrix);
                const baseCol = palette[Math.floor(grassRand() * palette.length)].clone();
                if (currentAspectCfg.debugAspectColors) {
                    baseCol.setRGB(asp.debugRGB[0], asp.debugRGB[1], asp.debugRGB[2]);
                } else {
                    const hueShift = asp.aspectFactor * 0.025;
                    const satShift = asp.aspectFactor * 0.16;
                    const litShift = -asp.aspectFactor * 0.04;
                    baseCol.offsetHSL((grassRand() - 0.5) * 0.03 + hueShift, satShift, (grassRand() - 0.5) * 0.06 + litShift);
                }
                mesh.setColorAt(placed, baseCol);
                placed++;
            };
            for (let attempt = 0; attempt < maxCandidates && placed < grassCount; attempt++) {
                const radius = 2.0 + Math.sqrt(grassRand()) * spreadRadius;
                const theta = grassRand() * Math.PI * 2;
                const lx = Math.cos(theta) * radius;
                const lz = Math.sin(theta) * radius;
                const wx = cx + lx;
                const wz = cz + lz;
                if (isBlockedFn && isBlockedFn(wx, wz)) continue;
                const gy = sampleHeightFn ? sampleHeightFn(wx, wz) : 0;
                const norm = sampleHeightFn ? sampleTerrainNormal(wx, wz, sampleHeightFn, 0.65) : { x: 0, y: 1, z: 0 };
                const asp = computeSlopeAspectFactor(norm, currentAspectCfg, wx, wz);
                if (currentAspectCfg.aspectStrength > 0 && grassRand() > Math.min(1.0, asp.densityMult)) continue;
                placeBlade(lx, lz, gy, asp, 0.55 + grassRand() * 1.05, 0.75 + grassRand() * 0.7);
                if (currentAspectCfg.aspectStrength > 0 && asp.densityMult > 1.0 && grassRand() < (asp.densityMult - 1.0)) {
                    const ox = lx + (grassRand() - 0.5) * 0.38, oz = lz + (grassRand() - 0.5) * 0.38;
                    placeBlade(ox, oz, sampleHeightFn ? sampleHeightFn(cx + ox, cz + oz) : gy, asp, 0.50 + grassRand() * 0.95, 0.75 + grassRand() * 0.6);
                }
            }
            mesh.count = placed;
            mesh.position.set(cx, 0, cz);
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            mesh.computeBoundingSphere();
            if (shadowMesh) {
                shadowMesh.count = placed;
                shadowMesh.position.set(cx, 0, cz);
                shadowMesh.instanceMatrix.needsUpdate = true;
            }
            return placed;
        };

        let qualityShare = 1.0, lastPlaced = 0;
        const applyQuality = (q) => {
            if (!q) return;
            qualityShare = Math.max(0.2, Math.min(1.0, q.grass ?? 1.0));
            if (grassUniforms.uGrassWide) grassUniforms.uGrassWide.value = q.grassWide ?? 1.0;
            const c = Math.max(32, Math.round((lastPlaced || grassCount) * qualityShare));
            mesh.count = Math.min(lastPlaced || grassCount, c);
            if (shadowMesh) shadowMesh.count = mesh.count;
        };

        lastPlaced = populateChunk(opts.cx || 0, opts.cz || 0, opts.sampleHeightFn || null, opts.isBlockedFn || null);
        const origPopulate = populateChunk;
        const wrappedPopulate = (...args) => {
            lastPlaced = origPopulate(...args);
            const c = Math.max(32, Math.round(lastPlaced * qualityShare));
            mesh.count = Math.min(lastPlaced, c);
            if (shadowMesh) shadowMesh.count = mesh.count;
            return mesh.count;
        };
        return { mesh, shadowMesh, uniforms: grassUniforms, populateChunk: wrappedPopulate, applyQuality };
    },

    createRedwoodBarkTextures(THREE, opts = {}) {
        const w = opts.width || 256;
        const h = opts.height || 512;
        const cacheKey = opts.cacheKey || `redwood_bark_${w}_${h}`;
        if (this._textureCache.has(cacheKey)) return this._textureCache.get(cacheKey);
        if (typeof document === 'undefined' || !THREE) return null;

        const mk = () => {
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            return c;
        };
        const albedoCvs = mk(), bumpCvs = mk();
        const aCtx = albedoCvs.getContext?.('2d');
        const bCtx = bumpCvs.getContext?.('2d');
        const rand = makeForestSeededRandom(88421);

        if (aCtx?.fillRect && bCtx?.fillRect) {
            aCtx.fillStyle = '#361f16'; aCtx.fillRect(0, 0, w, h);
            bCtx.fillStyle = 'rgb(75,75,75)'; bCtx.fillRect(0, 0, w, h);

            if (typeof aCtx.moveTo === 'function' && typeof bCtx.moveTo === 'function') {
                for (let f = 0; f < 38; f++) {
                    const bx = (f / 38) * w + (rand() - 0.5) * 5;
                    const rw = 3 + rand() * 5;
                    aCtx.strokeStyle = rand() > 0.4 ? '#4d2b1d' : '#2a160f';
                    aCtx.lineWidth = rw;
                    aCtx.beginPath(); aCtx.moveTo(bx, 0);
                    for (let y = 0; y <= h; y += 24) aCtx.lineTo(bx + Math.sin(y * 0.03 + f) * 2.5, y);
                    aCtx.stroke();

                    bCtx.strokeStyle = rand() > 0.3 ? 'rgb(200,200,200)' : 'rgb(145,145,145)';
                    bCtx.lineWidth = rw * 0.72;
                    bCtx.beginPath(); bCtx.moveTo(bx, 0);
                    for (let y = 0; y <= h; y += 24) bCtx.lineTo(bx + Math.sin(y * 0.03 + f) * 2.5, y);
                    bCtx.stroke();
                }
            }
        }

        const toTex = (cvs, isSRGB) => {
            if (!THREE.CanvasTexture) return null;
            const tex = new THREE.CanvasTexture(cvs);
            tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(1, 1);
            if (isSRGB && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
            tex.needsUpdate = true;
            return tex;
        };

        const bundle = { map: toTex(albedoCvs, true), bumpMap: toTex(bumpCvs, false), _isPhotoBark: false };
        const reg = (typeof AssetRegistry !== 'undefined' ? AssetRegistry : globalThis?.AssetRegistry) || null;
        if (reg?.loadRootTextureImage && reg?.ROOT_TEXTURE_SHEETS?.REDWOOD_BARK_TEX) {
            reg.loadRootTextureImage(reg.ROOT_TEXTURE_SHEETS.REDWOOD_BARK_TEX, (r) => {
                if (!r?.ok || !r.image) return;
                const built = this.buildWrappedRedwoodBarkTextures(THREE, r.image);
                if (built?.map) {
                    bundle.map = built.map;
                    if (built.bumpMap) bundle.bumpMap = built.bumpMap;
                    bundle._isPhotoBark = true;
                    const cachedMats = this._materialCache.get('redwood_mats');
                    if (cachedMats?.barkMat) {
                        cachedMats.barkMat.map = built.map;
                        if (built.bumpMap) {
                            cachedMats.barkMat.bumpMap = built.bumpMap;
                            cachedMats.barkMat.bumpScale = 0.22;
                        }
                        cachedMats.barkMat.needsUpdate = true;
                    }
                }
            });
        }
        this._textureCache.set(cacheKey, bundle);
        return bundle;
    },

    buildWrappedRedwoodBarkTextures(THREE, img) {
        if (!THREE || !img || typeof document === 'undefined' || !THREE.CanvasTexture) return null;
        const iw = img.naturalWidth || img.width || 1024;
        const ih = img.naturalHeight || img.height || 1024;
        const aCvs = document.createElement('canvas');
        aCvs.width = iw; aCvs.height = ih;
        const aCtx = aCvs.getContext?.('2d');
        if (!aCtx || typeof aCtx.drawImage !== 'function') return null;
        aCtx.drawImage(img, 0, 0, iw, ih);

        const map = new THREE.CanvasTexture(aCvs);
        map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(1, 1);
        map.minFilter = THREE.LinearMipmapLinearFilter;
        map.magFilter = THREE.LinearFilter;
        map.anisotropy = 8;
        if (THREE.SRGBColorSpace) map.colorSpace = THREE.SRGBColorSpace;
        map.needsUpdate = true;

        let bumpMap = null;
        try {
            const bw = Math.min(512, iw), bh = Math.min(512, ih);
            const bCvs = document.createElement('canvas');
            bCvs.width = bw; bCvs.height = bh;
            const bCtx = bCvs.getContext?.('2d');
            if (bCtx && typeof bCtx.drawImage === 'function' && typeof bCtx.getImageData === 'function') {
                bCtx.drawImage(img, 0, 0, bw, bh);
                const imgData = bCtx.getImageData(0, 0, bw, bh);
                const d = imgData.data;
                for (let i = 0; i < d.length; i += 4) {
                    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
                    const ridge = Math.max(0, Math.min(255, Math.round((lum - 105) * 1.9 + 128)));
                    d[i] = d[i + 1] = d[i + 2] = ridge;
                    d[i + 3] = 255;
                }
                bCtx.putImageData(imgData, 0, 0);
                bumpMap = new THREE.CanvasTexture(bCvs);
                bumpMap.wrapS = THREE.RepeatWrapping; bumpMap.wrapT = THREE.RepeatWrapping;
                bumpMap.repeat.set(1, 1);
                bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
                bumpMap.magFilter = THREE.LinearFilter;
                bumpMap.needsUpdate = true;
            }
        } catch (_e) { /* CORS/headless safe */ }
        return { map, bumpMap };
    },

    createFlutedTrunkGeometry(THREE, radiusBottom = 0.72, radiusTop = 0.34, height = 16, flutes = 7, seedVal = 1) {
        if (!THREE || !THREE.CylinderGeometry) return null;
        const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 18, 12, false);
        geo.translate(0, height * 0.5, 0);
        const pos = geo.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
            const t = Math.max(0, Math.min(1, y / height));
            const r = Math.hypot(x, z);
            if (r > 0.001) {
                const ang = Math.atan2(z, x);
                const rootFlare = Math.pow(1 - t, 3.0) * 0.42;
                const fluteWave = (Math.sin(ang * flutes + seedVal) * 0.09 + Math.cos(ang * (flutes * 2) - t * 2.0) * 0.04) * (1 - t * 0.5);
                const scale = 1 + rootFlare + fluteWave;
                pos.setX(i, x * scale);
                pos.setZ(i, z * scale);
            }
        }
        const uv = geo.getAttribute('uv');
        if (uv) {
            for (let i = 0; i < uv.count; i++) {
                uv.setXY(i, uv.getX(i) * 2.0, uv.getY(i) * 5.0);
            }
            uv.needsUpdate = true;
        }
        geo.computeVertexNormals();
        return geo;
    },

    createRedwoodNeedlesTexture(THREE, opts = {}) {
        const size = opts.size || 512;
        const cacheKey = opts.cacheKey || `redwood_needles_${size}`;
        if (this._textureCache.has(cacheKey)) return this._textureCache.get(cacheKey);
        if (typeof document === 'undefined' || !THREE) return null;

        const cvs = document.createElement('canvas');
        cvs.width = size; cvs.height = size;
        const ctx = cvs.getContext?.('2d');
        const rand = makeForestSeededRandom(55109);

        if (ctx?.clearRect) {
            ctx.clearRect(0, 0, size, size);
            if (typeof ctx.moveTo === 'function' && typeof ctx.quadraticCurveTo === 'function') {
                const drawNeedle = (x, y, ang, len, wid, col) => {
                    ctx.save();
                    ctx.translate(x, y); ctx.rotate(ang);
                    ctx.fillStyle = col;
                    ctx.beginPath();
                    ctx.moveTo(0, -wid * 0.5); ctx.lineTo(len, 0); ctx.lineTo(0, wid * 0.5);
                    ctx.closePath(); ctx.fill();
                    ctx.restore();
                };

                for (let b = 0; b < 7; b++) {
                    const startX = size * 0.5 + (b - 3) * 14;
                    const startY = size * 0.94;
                    const endX = size * (0.14 + (b / 6) * 0.72) + (rand() - 0.5) * 32;
                    const endY = size * (0.1 + Math.abs(b - 3) * 0.09);
                    const ctrlX = (startX + endX) * 0.5 + (b - 3) * 16;
                    const ctrlY = (startY + endY) * 0.45;

                    ctx.strokeStyle = '#38271b'; ctx.lineWidth = 4;
                    ctx.beginPath(); ctx.moveTo(startX, startY); ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY); ctx.stroke();

                    const steps = 26;
                    for (let s = 2; s <= steps; s++) {
                        const t = s / steps;
                        const px = (1 - t) * (1 - t) * startX + 2 * (1 - t) * t * ctrlX + t * t * endX;
                        const py = (1 - t) * (1 - t) * startY + 2 * (1 - t) * t * ctrlY + t * t * endY;
                        const dx = 2 * (1 - t) * (ctrlX - startX) + 2 * t * (endX - ctrlX);
                        const dy = 2 * (1 - t) * (ctrlY - startY) + 2 * t * (endY - ctrlY);
                        const tangent = Math.atan2(dy, dx);
                        const nLen = (24 + rand() * 14) * (1 - t * 0.35);
                        const greenCol = rand() > 0.35 ? '#1c3a1f' : (rand() > 0.5 ? '#264d29' : '#142b17');
                        drawNeedle(px, py, tangent + 0.78 + (rand() - 0.5) * 0.25, nLen, 4.2, greenCol);
                        drawNeedle(px, py, tangent - 0.78 + (rand() - 0.5) * 0.25, nLen, 4.2, greenCol);
                    }
                }
            }
        }

        if (!THREE.CanvasTexture) return null;
        const tex = new THREE.CanvasTexture(cvs);
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        this._textureCache.set(cacheKey, tex);
        const reg = (typeof AssetRegistry !== 'undefined' ? AssetRegistry : globalThis?.AssetRegistry) || null;
        if (reg?.loadRootTextureImage && reg?.ROOT_TEXTURE_SHEETS?.REDWOOD_BRANCH_ATLAS) {
            reg.loadRootTextureImage(reg.ROOT_TEXTURE_SHEETS.REDWOOD_BRANCH_ATLAS, (r) => {
                if (!r?.ok || !r.image) return;
                const atlasTex = this.buildRedwoodCanopyTextureFromAtlas(THREE, r.image, Math.max(512, size));
                if (atlasTex) {
                    this._textureCache.set(cacheKey, atlasTex);
                    const cachedMats = this._materialCache.get('redwood_mats');
                    if (cachedMats?.needleMat) {
                        cachedMats.needleMat.map = atlasTex;
                        cachedMats.needleMat.alphaTest = 0.30;
                        cachedMats.needleMat.needsUpdate = true;
                    }
                }
            });
        }
        return tex;
    },

    buildRedwoodCanopyTextureFromAtlas(THREE, img, size = 1024) {
        if (!THREE || !img || typeof document === 'undefined' || !THREE.CanvasTexture) return null;
        const iw = img.naturalWidth || img.width || 1024;
        const ih = img.naturalHeight || img.height || 1024;
        const sx = iw / 1024, sy = ih / 1024;
        const cvs = document.createElement('canvas');
        cvs.width = size; cvs.height = size;
        const ctx = cvs.getContext?.('2d');
        if (!ctx || typeof ctx.drawImage !== 'function') return null;
        ctx.clearRect(0, 0, size, size);

        // Verified sprite cells from Meshy_AI_RedwoodBranchAtlas.png (1024x1024 RGBA)
        const cells = [
            [9, 5, 332, 336],     // 0: top-left lush bough
            [342, 5, 325, 336],   // 1: top-mid bough
            [668, 5, 345, 336],   // 2: top-right lush bough
            [11, 342, 330, 297],  // 3: mid-left bough
            [342, 342, 325, 293], // 4: mid-center spray
            [668, 342, 348, 297], // 5: mid-right bough
            [15, 640, 326, 251],  // 6: lower-left spray
            [342, 642, 325, 249], // 7: lower-mid spray
            [668, 640, 350, 251]  // 8: lower-right spray
        ];
        // Subtle woody stem tying the fanned sprays cleanly to the trunk axis
        if (typeof ctx.moveTo === 'function') {
            ctx.strokeStyle = '#362417';
            ctx.lineWidth = Math.max(4, size * 0.012);
            ctx.beginPath();
            ctx.moveTo(size * 0.5, size * 0.96);
            ctx.lineTo(size * 0.5, size * 0.22);
            ctx.stroke();
        }
        // Fan 9 overlapping branch sprites into a wide, dense redwood bough silhouette
        const placements = [
            { idx: 0, dx: 0.25, dy: 0.72, w: 0.52, h: 0.48, rot: -0.68, flipX: true },
            { idx: 2, dx: 0.75, dy: 0.72, w: 0.52, h: 0.48, rot: 0.68,  flipX: false },
            { idx: 3, dx: 0.24, dy: 0.48, w: 0.54, h: 0.46, rot: -0.45, flipX: true },
            { idx: 5, dx: 0.76, dy: 0.48, w: 0.54, h: 0.46, rot: 0.45,  flipX: false },
            { idx: 6, dx: 0.31, dy: 0.28, w: 0.46, h: 0.40, rot: -0.28, flipX: false },
            { idx: 8, dx: 0.69, dy: 0.28, w: 0.46, h: 0.40, rot: 0.28,  flipX: true },
            { idx: 1, dx: 0.50, dy: 0.62, w: 0.50, h: 0.48, rot: 0.02,  flipX: false },
            { idx: 4, dx: 0.50, dy: 0.39, w: 0.46, h: 0.42, rot: -0.04, flipX: false },
            { idx: 7, dx: 0.50, dy: 0.20, w: 0.40, h: 0.36, rot: 0.0,   flipX: false }
        ];
        for (const p of placements) {
            const [cx, cy, cw, ch] = cells[p.idx];
            ctx.save();
            ctx.translate(p.dx * size, p.dy * size);
            ctx.rotate(p.rot);
            if (p.flipX) ctx.scale(-1, 1);
            const dw = p.w * size, dh = p.h * size;
            ctx.drawImage(img, cx * sx, cy * sy, cw * sx, ch * sy, -dw * 0.5, -dh * 0.5, dw, dh);
            ctx.restore();
        }
        const tex = new THREE.CanvasTexture(cvs);
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = 8;
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        tex._isBranchAtlas = true;
        tex.needsUpdate = true;
        return tex;
    },

    createRedwoodSprayGeometry(THREE, width = 3.2, height = 3.6) {
        if (!THREE || !THREE.PlaneGeometry) return null;
        const geo = new THREE.PlaneGeometry(width, height, 3, 5);
        geo.translate(0, height * 0.5, 0);
        const pos = geo.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), y = pos.getY(i);
            const t = Math.max(0, Math.min(1, y / height));
            const droopZ = Math.pow(t, 1.55) * 1.15;
            const cupY = -Math.pow(t, 1.9) * 0.55 - Math.abs(x / (width * 0.5)) * 0.18;
            pos.setY(i, y + cupY);
            pos.setZ(i, pos.getZ(i) + droopZ);
        }
        geo.computeVertexNormals();
        return geo;
    },

    createRedwoodCanopyGeometry(THREE, trunkHeight = 16) {
        if (!THREE || !THREE.BufferGeometry) return null;
        const cacheKey = `redwood_canopy_geo_${trunkHeight}`;
        if (this._geometryCache.has(cacheKey)) return this._geometryCache.get(cacheKey);
        const tiers = [
            { y: trunkHeight * 0.54, count: 5, w: 3.4, h: 3.8, tilt: 1.05 },
            { y: trunkHeight * 0.74, count: 4, w: 2.9, h: 3.2, tilt: 0.92 },
            { y: trunkHeight * 0.90, count: 3, w: 2.2, h: 2.6, tilt: 0.72 }
        ];
        const parts = [];
        tiers.forEach((tier, tIdx) => {
            for (let b = 0; b < tier.count; b++) {
                const g = this.createRedwoodSprayGeometry(THREE, tier.w, tier.h);
                if (!g) continue;
                const yaw = (b / tier.count) * Math.PI * 2 + tIdx * 0.65;
                g.rotateX(tier.tilt);
                g.rotateY(yaw);
                g.translate(0, tier.y, 0);
                parts.push(g);
            }
        });
        if (!parts.length) return null;
        const merged = new THREE.BufferGeometry();
        let totalVerts = 0, totalIndices = 0;
        for (const p of parts) {
            totalVerts += p.attributes.position.count;
            totalIndices += p.index ? p.index.count : p.attributes.position.count;
        }
        const posArr = new Float32Array(totalVerts * 3);
        const normArr = new Float32Array(totalVerts * 3);
        const uvArr = new Float32Array(totalVerts * 2);
        const idxArr = new Uint32Array(totalIndices);
        let vOff = 0, iOff = 0;
        for (const p of parts) {
            const pPos = p.attributes.position, pNorm = p.attributes.normal, pUv = p.attributes.uv;
            posArr.set(pPos.array, vOff * 3);
            if (pNorm) normArr.set(pNorm.array, vOff * 3);
            if (pUv) uvArr.set(pUv.array, vOff * 2);
            if (p.index) {
                for (let k = 0; k < p.index.count; k++) idxArr[iOff++] = p.index.getX(k) + vOff;
            } else {
                for (let k = 0; k < pPos.count; k++) idxArr[iOff++] = vOff + k;
            }
            vOff += pPos.count;
            p.dispose();
        }
        merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
        merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
        merged.setIndex(new THREE.BufferAttribute(idxArr, 1));
        merged.computeBoundingSphere();
        this._geometryCache.set(cacheKey, merged);
        return merged;
    },

    createRedwoodMaterials(THREE) {
        if (!THREE) return null;
        if (this._materialCache.has('redwood_mats')) return this._materialCache.get('redwood_mats');
        const barkTex = this.createRedwoodBarkTextures(THREE);
        const needleTex = this.createRedwoodNeedlesTexture(THREE);
        const barkMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: barkTex?.map || null,
            bumpMap: barkTex?.bumpMap || null,
            bumpScale: barkTex?._isPhotoBark ? 0.22 : 0.14,
            roughness: 0.94,
            metalness: 0.0
        });
        const needleMat = new THREE.MeshStandardMaterial({
            map: needleTex || null,
            alphaTest: needleTex?._isBranchAtlas ? 0.30 : 0.34,
            side: THREE.DoubleSide,
            roughness: 0.72,
            metalness: 0.02
        });
        const bundle = { barkMat, needleMat };
        this._materialCache.set('redwood_mats', bundle);
        return bundle;
    },

    createDesertSandTextures(THREE, opts = {}) {
        const size = opts.size || 512;
        const repeat = opts.repeat || 12;
        const cacheKey = opts.cacheKey || `desert_sand_${size}_${repeat}`;
        if (this._textureCache.has(cacheKey)) return this._textureCache.get(cacheKey);
        if (typeof document === 'undefined' || !THREE) return null;

        const mk = () => {
            const c = document.createElement('canvas');
            c.width = size; c.height = size;
            return c;
        };
        const albedoCvs = mk(), bumpCvs = mk(), roughCvs = mk();
        const aCtx = albedoCvs.getContext?.('2d');
        const bCtx = bumpCvs.getContext?.('2d');
        const rCtx = roughCvs.getContext?.('2d');
        const rand = makeForestSeededRandom(55109);

        if (aCtx?.fillRect && bCtx?.fillRect && rCtx?.fillRect) {
            aCtx.fillStyle = '#d49a56'; aCtx.fillRect(0, 0, size, size);
            bCtx.fillStyle = 'rgb(115,115,115)'; bCtx.fillRect(0, 0, size, size);
            rCtx.fillStyle = 'rgb(220,220,220)'; rCtx.fillRect(0, 0, size, size);

            if (typeof aCtx.moveTo === 'function' && typeof bCtx.moveTo === 'function') {
                const rippleCount = 68;
                for (let i = 0; i < rippleCount; i++) {
                    const baseY = (i / rippleCount) * size;
                    const phase = rand() * Math.PI * 2;
                    const amp = 2.5 + rand() * 3.5;
                    aCtx.beginPath(); bCtx.beginPath(); rCtx.beginPath();
                    for (let x = 0; x <= size; x += 8) {
                        const waveY = baseY + Math.sin((x / size) * Math.PI * 6 + phase) * amp;
                        if (x === 0) {
                            aCtx.moveTo(x, waveY); bCtx.moveTo(x, waveY); rCtx.moveTo(x, waveY);
                        } else {
                            aCtx.lineTo(x, waveY); bCtx.lineTo(x, waveY); rCtx.lineTo(x, waveY);
                        }
                    }
                    const warmCrest = rand() > 0.45;
                    aCtx.strokeStyle = warmCrest ? 'rgba(245, 204, 144, 0.34)' : 'rgba(168, 109, 54, 0.28)';
                    aCtx.lineWidth = 2.2 + rand() * 1.8; aCtx.stroke();
                    bCtx.strokeStyle = warmCrest ? 'rgba(195, 195, 195, 0.48)' : 'rgba(72, 72, 72, 0.42)';
                    bCtx.lineWidth = 2.4; bCtx.stroke();
                    rCtx.strokeStyle = warmCrest ? 'rgba(188, 188, 188, 0.3)' : 'rgba(240, 240, 240, 0.3)';
                    rCtx.lineWidth = 2.2; rCtx.stroke();
                }
            }
            for (let g = 0; g < 2200; g++) {
                aCtx.fillStyle = rand() > 0.38 ? 'rgba(255, 224, 172, 0.14)' : 'rgba(128, 76, 36, 0.14)';
                aCtx.fillRect(rand() * size, rand() * size, 2, 2);
            }
        }

        const toTex = (cvs, isSRGB) => {
            if (!THREE.CanvasTexture) return null;
            const tex = new THREE.CanvasTexture(cvs);
            tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(repeat, repeat);
            if (isSRGB && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
            tex.needsUpdate = true;
            return tex;
        };

        const bundle = {
            map: toTex(albedoCvs, true),
            bumpMap: toTex(bumpCvs, false),
            roughnessMap: toTex(roughCvs, false)
        };
        this._textureCache.set(cacheKey, bundle);
        return bundle;
    },

    createBiomeTerrainMaterials(THREE, opts = {}) {
        if (!THREE) return null;
        const repeat = opts.repeat || 9;
        const cacheKey = opts.cacheKey || `biome_terrain_mats_${repeat}`;
        if (this._materialCache.has(cacheKey)) return this._materialCache.get(cacheKey);
        const fTex = this.createForestFloorTextures(THREE, { repeat, cacheKey: `forest_floor_vcol_${repeat}` });
        const dTex = this.createDesertSandTextures(THREE, { repeat: Math.round(repeat * 1.4), cacheKey: `desert_sand_vcol_${repeat}` });
        const forestMat = new THREE.MeshStandardMaterial({
            map: fTex?.map || null,
            bumpMap: fTex?.bumpMap || null,
            bumpScale: 0.08,
            roughnessMap: fTex?.roughnessMap || null,
            roughness: 0.86,
            metalness: 0.02,
            vertexColors: true
        });
        forestMat.userData._forestFloorBundleKey = `forest_floor_vcol_${repeat}`;
        const mountainMat = new THREE.MeshStandardMaterial({
            map: fTex?.map || null,
            bumpMap: fTex?.bumpMap || null,
            bumpScale: 0.06,
            roughnessMap: fTex?.roughnessMap || null,
            roughness: 0.90,
            metalness: 0.02,
            vertexColors: true
        });
        const desertMat = new THREE.MeshStandardMaterial({
            map: dTex?.map || null,
            bumpMap: dTex?.bumpMap || null,
            bumpScale: 0.065,
            roughnessMap: dTex?.roughnessMap || null,
            roughness: 0.90,
            metalness: 0.02,
            vertexColors: true
        });
        const reg = (typeof AssetRegistry !== 'undefined' ? AssetRegistry : globalThis?.AssetRegistry) || null;
        if (reg?.loadRootTextureImage && reg?.sliceAtlasTileTexture && reg?.ROOT_TEXTURE_SHEETS) {
            reg.loadRootTextureImage(reg.ROOT_TEXTURE_SHEETS.TERRAIN_OZARK_4X4, (r) => {
                if (!r?.ok || !r.image) return;
                const mTex = reg.sliceAtlasTileTexture(THREE, r.image, {
                    cols: 4, rows: 4, mosaic: [[0, 0], [2, 1], [0, 2], [0, 3]], tileSize: 512, repeat, srgb: true
                });
                const sTex = reg.sliceAtlasTileTexture(THREE, r.image, {
                    cols: 4, rows: 4, mosaic: [[1, 0], [1, 1], [2, 2], [1, 3]], tileSize: 512, repeat: Math.round(repeat * 1.4), srgb: true
                });
                if (mTex) { mountainMat.map = mTex; mountainMat.needsUpdate = true; }
                if (sTex) { desertMat.map = sTex; desertMat.needsUpdate = true; }
            });
        }
        const bundle = { forestMat, mountainMat, desertMat };
        this._materialCache.set(cacheKey, bundle);
        return bundle;
    },

    createBiomePropMaterials(THREE) {
        if (!THREE) return null;
        if (this._materialCache.has('biome_prop_mats')) return this._materialCache.get('biome_prop_mats');
        const alpineCragMat = new THREE.MeshStandardMaterial({ color: 0x5c6878, roughness: 0.88, metalness: 0.05, flatShading: true });
        const desertRockMat = new THREE.MeshStandardMaterial({ color: 0x9c6338, roughness: 0.90, metalness: 0.03, flatShading: true });
        const desertSandMat = new THREE.MeshStandardMaterial({ color: 0xd99f5b, roughness: 0.92, metalness: 0.02 });
        const bundle = { alpineCragMat, desertRockMat, desertSandMat };
        const reg = (typeof AssetRegistry !== 'undefined' ? AssetRegistry : globalThis?.AssetRegistry) || null;
        if (reg?.loadRootTextureImage && reg?.sliceAtlasTileTexture && reg?.ROOT_TEXTURE_SHEETS) {
            reg.loadRootTextureImage(reg.ROOT_TEXTURE_SHEETS.TERRAIN_OZARK_4X4, (r) => {
                if (!r?.ok || !r.image) return;
                const cragTex = reg.sliceAtlasTileTexture(THREE, r.image, { cols: 4, rows: 4, col: 2, row: 1, tileSize: 256, repeat: 2, srgb: true });
                const rockTex = reg.sliceAtlasTileTexture(THREE, r.image, { cols: 4, rows: 4, col: 1, row: 1, tileSize: 256, repeat: 2, srgb: true });
                if (cragTex) { alpineCragMat.map = cragTex; alpineCragMat.needsUpdate = true; }
                if (rockTex) { desertRockMat.map = rockTex; desertRockMat.needsUpdate = true; }
            });
        }
        this._materialCache.set('biome_prop_mats', bundle);
        return bundle;
    },

    computeTerrainVertexColor(THREE, biome, py, ny, outColor, opts = {}) {
        if (!this._vColPalette) {
            this._vColPalette = {
                forestFloor: new THREE.Color(0xb6cbb0),
                meadow: new THREE.Color(0x6f8d65),
                shoreSilt: new THREE.Color(0x4a5e5a),
                alpineMeadow: new THREE.Color(0x3b5438),
                scree: new THREE.Color(0x666d78),
                granite: new THREE.Color(0x8894a6),
                snow: new THREE.Color(0xe2ebf5)
            };
        }
        const pal = this._vColPalette;
        const slope = 1.0 - Math.max(0, Math.min(1, ny));
        const snowlineFactor = opts.snowlineFactor ?? 0.55;
        if (biome === 'ENDLESS_DUNES') {
            const crest = Math.max(0, Math.min(1, (py + 2.8) / 10.5));
            outColor.setRGB(0.82 + crest * 0.18, 0.76 + crest * 0.20, 0.68 + crest * 0.22);
            return outColor;
        }
        if (biome === 'MOUNTAIN_RING') {
            const snowLine = 0.86 - snowlineFactor * 0.34;
            const e = Math.max(0, Math.min(1, py / 13.5 + 0.38));
            if (e >= snowLine && slope < 0.42) {
                const t = Math.min(1, (e - snowLine) / Math.max(0.06, 1 - snowLine));
                outColor.copy(pal.granite).lerp(pal.snow, t);
                return outColor;
            }
            if (e >= 0.44) {
                const t = (e - 0.44) / Math.max(0.05, snowLine - 0.44);
                outColor.copy(pal.alpineMeadow).lerp(pal.scree, Math.min(1, slope * 2.2 + t * 0.45));
                outColor.lerp(pal.granite, Math.max(0, t * 0.85));
                return outColor;
            }
            outColor.copy(pal.alpineMeadow).lerp(pal.scree, Math.min(1, slope * 2.0));
            return outColor;
        }
        outColor.copy(pal.forestFloor).lerp(pal.meadow, Math.min(1, slope * 1.6));
        if (py < -0.35) {
            outColor.lerp(pal.shoreSilt, Math.min(1, (-py - 0.35) * 0.85));
        }
        if (opts.normal && opts.aspectConfig) {
            const asp = computeSlopeAspectFactor(opts.normal, opts.aspectConfig, opts.wx || 0, opts.wz || 0);
            if (opts.aspectConfig.debugAspectColors) {
                outColor.setRGB(asp.debugRGB[0], asp.debugRGB[1], asp.debugRGB[2]);
            } else if ((opts.aspectConfig.aspectStrength ?? 1) > 0) {
                if (asp.aspectFactor > 0) {
                    outColor.lerp(pal.alpineMeadow, Math.min(0.45, asp.aspectFactor * 0.42));
                } else {
                    outColor.lerp(pal.scree, Math.min(0.38, -asp.aspectFactor * 0.34));
                }
            }
        }
        return outColor;
    },

    createButtressTrunkGeometry(THREE, opts = {}) {
        if (!THREE?.BufferGeometry) return null;
        const radialSegments = opts.radialSegments ?? 9;
        const lobes = opts.lobes ?? 7;
        const flare = opts.flare ?? 1.35;
        const curveAmt = opts.curveAmt ?? 0.75;
        const height = opts.height ?? 18.0;
        const baseEmbed = 0.65;
        const heightSegs = 14;
        const radSegs = Math.max(12, radialSegments * 3);
        const positions = [], uvs = [], indices = [];

        for (let iy = 0; iy <= heightSegs; iy++) {
            const v = iy / heightSegs;
            const y = -baseEmbed + v * (height + baseEmbed);
            const normH = Math.max(0, y) / height;
            const baseRadius = 0.78 * (1 - Math.pow(normH, 0.72)) + 0.14 * Math.pow(normH, 0.72);
            const flareZone = Math.exp(-Math.max(0, y + 0.75) / ((1.35 + curveAmt * 1.45) * 0.35));
            const collarBoost = flareZone * 0.38 * flare;
            for (let ix = 0; ix <= radSegs; ix++) {
                const u = ix / radSegs, theta = u * Math.PI * 2;
                const lobeWave = Math.cos(theta * lobes + normH * 0.8 * curveAmt);
                const secondary = Math.cos(theta * (lobes * 2) - 0.5);
                const r = Math.max(0.08, baseRadius + collarBoost + Math.max(-0.25, lobeWave) * 0.32 * flare * flareZone + secondary * 0.05 * flareZone);
                positions.push(Math.cos(theta) * r, y, Math.sin(theta) * r);
                uvs.push(u * 2, v * 5);
            }
        }
        const stride = radSegs + 1;
        for (let iy = 0; iy < heightSegs; iy++) {
            for (let ix = 0; ix < radSegs; ix++) {
                const a = iy * stride + ix, b = a + 1, c = (iy + 1) * stride + ix, d = c + 1;
                indices.push(a, d, b, a, c, d);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    },

    createFlaredRootsGeometry(THREE, opts = {}) {
        if (!THREE?.BufferGeometry || !THREE?.Vector3) return null;
        const lobes = opts.lobes ?? 7;
        const flare = opts.flare ?? 1.35;
        const curveAmt = opts.curveAmt ?? 0.75;
        const detailScale = opts.detailScale ?? 1.0;
        const positions = [], uvs = [], indices = [];
        let vertexOffset = 0;
        const lengthSegs = Math.max(5, Math.round(9 * detailScale));
        const profileSegs = Math.max(5, Math.round(7 * detailScale));
        const maxReach = 2.25 * flare;
        const startClimbY = (1.65 + curveAmt * 1.95) * 0.22 - 0.45;
        const buriedTipY = -0.95;

        for (let l = 0; l < lobes; l++) {
            const baseAng = (l / lobes) * Math.PI * 2 + (l % 2 === 0 ? 0.08 : -0.07);
            const reach = maxReach * (0.82 + ((l * 37) % 10) * 0.036);
            const spine = [], widths = [], heights = [];
            for (let s = 0; s <= lengthSegs; s++) {
                const t = s / lengthSegs;
                const rad = 0.45 + (reach - 0.45) * Math.pow(t, 0.88);
                const sinu = Math.sin(t * Math.PI * 1.65 + l * 1.3) * 0.24 * curveAmt * Math.sin(t * Math.PI);
                const ang = baseAng + sinu;
                const archY = (startClimbY * (1 - t * 0.45)) * (1 - Math.pow(t, 1.25)) + buriedTipY * Math.pow(t, 1.25) + Math.sin(t * Math.PI) * 0.14 * curveAmt;
                spine.push(new THREE.Vector3(Math.cos(ang) * rad, archY, Math.sin(ang) * rad));
                const taper = Math.pow(1 - t, 1.18);
                widths.push(Math.max(0.05, 0.36 * flare * taper + 0.03));
                heights.push(Math.max(0.06, 0.52 * flare * Math.pow(1 - t, 1.35) + 0.05));
            }
            for (let s = 0; s <= lengthSegs; s++) {
                const p = spine[s], prev = spine[Math.max(0, s - 1)], next = spine[Math.min(lengthSegs, s + 1)];
                const tan = new THREE.Vector3().subVectors(next, prev).normalize();
                const side = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0));
                if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
                side.normalize();
                const norm = new THREE.Vector3().crossVectors(side, tan).normalize();
                const rw = widths[s], rh = heights[s], vCoord = s / lengthSegs;
                for (let pi = 0; pi <= profileSegs; pi++) {
                    const uCoord = pi / profileSegs, phi = uCoord * Math.PI * 2, cP = Math.cos(phi), sP = Math.sin(phi);
                    const crest = sP > 0 ? 1.0 + 0.25 * sP : 0.85;
                    positions.push(p.x + side.x * cP * rw + norm.x * sP * rh * crest, p.y + side.y * cP * rw + norm.y * sP * rh * crest, p.z + side.z * cP * rw + norm.z * sP * rh * crest);
                    uvs.push(uCoord, vCoord * 2.2);
                }
            }
            const ringStride = profileSegs + 1;
            for (let s = 0; s < lengthSegs; s++) {
                for (let pi = 0; pi < profileSegs; pi++) {
                    const a = vertexOffset + s * ringStride + pi, b = a + 1, c = a + ringStride, d = c + 1;
                    indices.push(a, d, b, a, c, d);
                }
            }
            vertexOffset += (lengthSegs + 1) * ringStride;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    },

    createFoliageStripGeometry(THREE, opts = {}) {
        if (!THREE?.BufferGeometry) return null;
        const mode = opts.mode || 'sliced';
        const stripCount = opts.stripCount ?? 6;
        const segsPerStrip = opts.segsPerStrip ?? 3;
        const crownBaseY = opts.crownBaseY ?? 5.6;
        const crownTopY = opts.crownTopY ?? 19.2;
        const totalCrownH = crownTopY - crownBaseY;
        const positions = [], normals = [], uvs = [], indices = [];
        let vertexOffset = 0;

        const pushQuadPlane = (cx, cy, cz, width, height, rotY, tiltX, u0, u1, v0, v1, segX) => {
            const cols = Math.max(1, segX), rows = 2;
            const cosY = Math.cos(rotY), sinY = Math.sin(rotY), cosX = Math.cos(tiltX), sinX = Math.sin(tiltX);
            for (let iy = 0; iy <= rows; iy++) {
                const ty = iy / rows, py = (ty - 0.5) * height, droop = -Math.abs(ty - 0.5) * 0.25;
                for (let ix = 0; ix <= cols; ix++) {
                    const tx = ix / cols, px = (tx - 0.5) * width;
                    const y1 = py * cosX - droop * sinX, z1 = py * sinX + droop * cosX;
                    positions.push(cx + px * cosY + z1 * sinY, cy + y1, cz - px * sinY + z1 * cosY);
                    normals.push(0, 0.35, 0.94);
                    uvs.push(u0 + tx * (u1 - u0), v0 + ty * (v1 - v0));
                }
            }
            const stride = cols + 1;
            for (let iy = 0; iy < rows; iy++) {
                for (let ix = 0; ix < cols; ix++) {
                    const a = vertexOffset + iy * stride + ix, b = a + 1, c = a + stride, d = c + 1;
                    indices.push(a, b, d, a, d, c);
                }
            }
            vertexOffset += (rows + 1) * stride;
        };

        if (mode === 'fullcard') {
            pushQuadPlane(0, 11.2, 0, 8.8, 18.8, 0, 0, 0, 1, 0, 1, segsPerStrip);
            pushQuadPlane(0, 11.2, 0, 8.8, 18.8, Math.PI * 0.5, 0, 0, 1, 0, 1, segsPerStrip);
        } else {
            const stripH = totalCrownH / stripCount;
            for (let s = 0; s < stripCount; s++) {
                const t = s / Math.max(1, stripCount - 1);
                const width = 8.4 * Math.sin((1 - t * 0.78) * Math.PI * 0.72) + 1.9;
                const yPos = crownBaseY + (s + 0.5) * stripH;
                const vMin = 0.08 + t * 0.12, vMax = 0.92 - (1 - t) * 0.08;
                pushQuadPlane(0, yPos, 0, width, stripH * 1.18, s * 0.45, 0.08, 0.05, 0.95, vMin, vMax, segsPerStrip);
                pushQuadPlane(0, yPos, 0, width * 0.92, stripH * 1.18, s * 0.45 + Math.PI * 0.5, -0.06, 0.05, 0.95, vMin, vMax, segsPerStrip);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    },

    createRedwoodGroveSystem(THREE, scene, opts = {}) {
        if (!THREE || !scene || !THREE.InstancedMesh) return null;
        const gridDim = opts.gridDim ?? 4;
        const tileSize = opts.tileSize ?? 32.0;
        const worldSize = gridDim * tileSize;
        const half = worldSize * 0.5;
        const treeList = opts.trees || [];
        const lobes = opts.buttressLobes ?? 7;
        const flare = opts.rootFlare ?? 1.35;
        const curveAmt = opts.rootCurve ?? 0.75;
        const stripCount = opts.stripCount ?? 6;
        const cardMode = opts.cardMode || 'sliced';
        const lodDist = opts.lodDist ?? 68;
        const cullDist = opts.cullDist ?? 280;

        const rMats = this.createRedwoodMaterials(THREE);
        const barkMat = rMats?.barkMat || new THREE.MeshStandardMaterial({ color: 0x5c2415, roughness: 0.9 });
        const needleMat = rMats?.needleMat || new THREE.MeshStandardMaterial({ color: 0x2f5a2c, side: THREE.DoubleSide, roughness: 0.75 });
        const trunkGeoHigh = this.createButtressTrunkGeometry(THREE, { radialSegments: 9, lobes, flare, curveAmt, height: opts.height ?? 18 });
        const trunkGeoLow = this.createButtressTrunkGeometry(THREE, { radialSegments: 5, lobes: Math.max(4, Math.floor(lobes * 0.7)), flare, curveAmt, height: opts.height ?? 18 });
        const rootsGeoHigh = this.createFlaredRootsGeometry(THREE, { lobes, flare, curveAmt, detailScale: 1.0 });
        const rootsGeoLow = this.createFlaredRootsGeometry(THREE, { lobes: Math.max(4, Math.floor(lobes * 0.75)), flare, curveAmt, detailScale: 0.55 });
        const foliageGeoHigh = this.createFoliageStripGeometry(THREE, { mode: cardMode, stripCount, segsPerStrip: 3, crownBaseY: 5.6, crownTopY: 19.2 });
        const foliageGeoLow = this.createFoliageStripGeometry(THREE, { mode: cardMode, stripCount: Math.max(2, Math.floor(stripCount * 0.5)), segsPerStrip: 1, crownBaseY: 5.6, crownTopY: 19.2 });

        const group = new THREE.Group();
        group.name = 'redwood_grove_tiled_system';
        scene.add(group);

        const tiles = [];
        const offsetX = opts.originX ?? 0, offsetZ = opts.originZ ?? 0;
        for (let tz = 0; tz < gridDim; tz++) {
            for (let tx = 0; tx < gridDim; tx++) {
                const cx = offsetX - half + (tx + 0.5) * tileSize, cz = offsetZ - half + (tz + 0.5) * tileSize;
                tiles.push({ cx, cz, center: new THREE.Vector3(cx, 9, cz), radius: Math.hypot(tileSize * 0.5, tileSize * 0.5) + 18, trees: [], trunkHigh: null, rootsHigh: null, foliageHigh: null, trunkLow: null, rootsLow: null, foliageLow: null });
            }
        }
        for (let i = 0; i < treeList.length; i++) {
            const tr = treeList[i];
            const tx = Math.min(gridDim - 1, Math.max(0, Math.floor((tr.x - offsetX + half) / tileSize)));
            const tz = Math.min(gridDim - 1, Math.max(0, Math.floor((tr.z - offsetZ + half) / tileSize)));
            tiles[tz * gridDim + tx].trees.push(tr);
        }

        const cTemp = new THREE.Color();
        for (const tile of tiles) {
            const cnt = tile.trees.length;
            if (!cnt) continue;
            tile.trunkHigh = new THREE.InstancedMesh(trunkGeoHigh, barkMat, cnt);
            tile.rootsHigh = new THREE.InstancedMesh(rootsGeoHigh, barkMat, cnt);
            tile.foliageHigh = new THREE.InstancedMesh(foliageGeoHigh, needleMat, cnt);
            tile.trunkLow = new THREE.InstancedMesh(trunkGeoLow, barkMat, cnt);
            tile.rootsLow = new THREE.InstancedMesh(rootsGeoLow, barkMat, cnt);
            tile.foliageLow = new THREE.InstancedMesh(foliageGeoLow, needleMat, cnt);
            [tile.trunkHigh, tile.rootsHigh, tile.foliageHigh].forEach(m => { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; });
            [tile.trunkLow, tile.rootsLow, tile.foliageLow].forEach(m => { m.frustumCulled = false; });
            for (let i = 0; i < cnt; i++) {
                const tr = tile.trees[i];
                if (Array.isArray(tr.colorRGB)) {
                    cTemp.setRGB(tr.colorRGB[0], tr.colorRGB[1], tr.colorRGB[2]);
                } else {
                    const tint = tr.tint ?? 1.0;
                    cTemp.setRGB(tint, tint * 1.02, tint * 0.96);
                }
                tile.foliageHigh.setColorAt(i, cTemp); tile.foliageLow.setColorAt(i, cTemp);
            }
            if (tile.foliageHigh.instanceColor) tile.foliageHigh.instanceColor.needsUpdate = true;
            if (tile.foliageLow.instanceColor) tile.foliageLow.instanceColor.needsUpdate = true;
            group.add(tile.trunkHigh, tile.rootsHigh, tile.foliageHigh, tile.trunkLow, tile.rootsLow, tile.foliageLow);
        }
        const dummyM = new THREE.Matrix4(), dPos = new THREE.Vector3(), dQuat = new THREE.Quaternion(), dScale = new THREE.Vector3(), dEuler = new THREE.Euler();
        const frustum = THREE.Frustum ? new THREE.Frustum() : null, projM = new THREE.Matrix4(), sph = new THREE.Sphere();
        let leafFinerScale = 1.0, qualityLeafDensity = 1.0, qualityLeafSize = 1.0, usePlanarBypass = false;

        return {
            group, tiles,
            setLeafFiner(f) { leafFinerScale = Math.max(0.45, Math.min(1.2, Number(f) || 1.0)); },
            applyQuality(q) {
                if (!q) return;
                qualityLeafDensity = Math.max(0.25, Math.min(1.0, q.leaves ?? 1.0));
                qualityLeafSize = Math.max(0.85, Math.min(1.8, q.leafSize ?? 1.0));
            },
            setShadowCasting(cast) {
                usePlanarBypass = !cast;
                for (const tile of tiles) {
                    if (tile.trunkHigh) tile.trunkHigh.castShadow = Boolean(cast);
                    if (tile.rootsHigh) tile.rootsHigh.castShadow = Boolean(cast);
                    if (tile.foliageHigh) tile.foliageHigh.castShadow = Boolean(cast);
                }
            },
            dispose() {
                scene.remove(group);
                [trunkGeoHigh, trunkGeoLow, rootsGeoHigh, rootsGeoLow, foliageGeoHigh, foliageGeoLow].forEach(g => g?.dispose?.());
                tiles.forEach(t => [t.trunkHigh, t.rootsHigh, t.foliageHigh, t.trunkLow, t.rootsLow, t.foliageLow].forEach(m => m?.dispose?.()));
            },
            update(elapsedTime, camera, cfg = {}) {
                const windSpd = cfg.windSpeed ?? 1.2, gustStr = cfg.gustStrength ?? 0.65, useCull = cfg.frustumAndLod !== false;
                const effLodDist = lodDist * leafFinerScale;
                const waveSpd = elapsedTime * (1.8 + windSpd * 2.2);
                if (frustum && camera?.projectionMatrix && camera?.matrixWorldInverse) {
                    camera.updateMatrixWorld?.(); projM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(projM);
                }
                const camX = camera?.position?.x ?? 0, camZ = camera?.position?.z ?? 0;
                let active = 0, culled = 0, hiCount = 0, loCount = 0;
                for (const tile of tiles) {
                    const cnt = tile.trees.length;
                    if (!cnt) continue;
                    sph.center.copy(tile.center); sph.radius = tile.radius;
                    if (useCull && frustum && !frustum.intersectsSphere(sph)) {
                        culled += cnt;
                        tile.trunkHigh.count = tile.rootsHigh.count = tile.foliageHigh.count = 0;
                        tile.trunkLow.count = tile.rootsLow.count = tile.foliageLow.count = 0;
                        continue;
                    }
                    let iH = 0, iL = 0;
                    for (let i = 0; i < cnt; i++) {
                        const tr = tile.trees[i], d2 = (tr.x - camX) ** 2 + (tr.z - camZ) ** 2;
                        if (useCull && d2 > cullDist * cullDist) { culled++; continue; }
                        const isLow = useCull && d2 > effLodDist * effLodDist;
                        const gust = Math.sin(tr.x * 0.045 + tr.z * 0.065 - waveSpd) * 0.65 + Math.cos(tr.z * 0.11 - waveSpd * 0.7 + (tr.phase || 0)) * 0.35;
                        const bob = Math.sin(elapsedTime * 2.4 * Math.max(0.2, windSpd) + (tr.phase || 0)) * 0.14;
                        const bend = (gust * gustStr * 0.055 + bob * gustStr * 0.035) * Math.min(2.2, 0.35 + windSpd * 0.75);
                        dPos.set(tr.x, tr.y, tr.z); dScale.set(tr.scaleXZ ?? tr.s ?? 1, tr.scaleY ?? tr.s ?? 1, tr.scaleXZ ?? tr.s ?? 1);
                        dEuler.set(bend * 0.18, tr.rotY ?? 0, bend * 0.22); dQuat.setFromEuler(dEuler); dummyM.compose(dPos, dQuat, dScale);
                        if (isLow) { tile.trunkLow.setMatrixAt(iL, dummyM); tile.rootsLow.setMatrixAt(iL, dummyM); iL++; }
                        else { tile.trunkHigh.setMatrixAt(iH, dummyM); tile.rootsHigh.setMatrixAt(iH, dummyM); iH++; }
                        dScale.set((tr.scaleXZ ?? tr.s ?? 1) * qualityLeafSize, (tr.scaleY ?? tr.s ?? 1) * (0.85 + 0.15 * qualityLeafSize), (tr.scaleXZ ?? tr.s ?? 1) * qualityLeafSize);
                        dEuler.set(bend * 0.72, tr.rotY ?? 0, bend * 0.85); dQuat.setFromEuler(dEuler); dummyM.compose(dPos, dQuat, dScale);
                        if (isLow) { tile.foliageLow.setMatrixAt(iL - 1, dummyM); loCount++; }
                        else { tile.foliageHigh.setMatrixAt(iH - 1, dummyM); hiCount++; }
                        active++;
                    }
                    tile.trunkHigh.count = tile.rootsHigh.count = tile.foliageHigh.count = iH;
                    tile.trunkLow.count = tile.rootsLow.count = tile.foliageLow.count = iL;
                    if (iH > 0) { tile.trunkHigh.instanceMatrix.needsUpdate = true; tile.rootsHigh.instanceMatrix.needsUpdate = true; tile.foliageHigh.instanceMatrix.needsUpdate = true; }
                    if (iL > 0) { tile.trunkLow.instanceMatrix.needsUpdate = true; tile.rootsLow.instanceMatrix.needsUpdate = true; tile.foliageLow.instanceMatrix.needsUpdate = true; }
                }
                return { active, culled, hiCount, loCount, leafFinerScale, qualityLeafDensity, usePlanarBypass };
            }
        };
    }
};

export default ProceduralForestSystem;
