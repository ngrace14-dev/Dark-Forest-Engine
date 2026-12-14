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

export const ProceduralForestSystem = {
    version: '1.1.0',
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

    getZoneTerrainHeight(x, z, biome = 'DARK_FOREST', opts = {}) {
        const seed = opts.seed ?? 1042;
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

        if (biome === 'ENDLESS_DUNES') {
            const d1 = (seed % 83) * 0.19;
            const d2 = ((seed * 17) % 79) * 0.14;
            const windCoord = x * 0.042 + z * 0.024 + d1;
            const crossCoord = z * 0.021 - x * 0.015 + d2;
            const primaryPhase = windCoord + Math.sin(crossCoord) * 1.45;
            const sharpCrest = Math.pow(0.5 + 0.5 * Math.sin(primaryPhase), 1.65) * 7.4;
            const secondaryDune = Math.pow(0.5 + 0.5 * Math.sin(primaryPhase * 1.9 + crossCoord * 0.7), 1.5) * 2.8;
            const broadSwell = Math.sin(x * 0.014 - z * 0.012 + d2) * 3.1;
            const radial = Math.hypot(x, z);
            const edgeBlend = Math.min(1, Math.max(0.15, (radial - mountainOuter) / 80));
            return (sharpCrest + secondaryDune + broadSwell - 2.4) * edgeBlend * clearingBlend;
        }

        if (biome === 'MOUNTAIN_RING') {
            const m1 = (seed % 97) * 0.17;
            const m2 = ((seed * 13) % 89) * 0.13;
            const radial = Math.hypot(x, z);
            const ringFrac = Math.max(0, Math.min(1, (radial - forestRadius) / Math.max(1, mountainWidth)));
            const ringEnvelope = 0.28 + 0.72 * Math.sin(ringFrac * Math.PI);
            const inTerminusPass = (z < -(forestRadius - 120) && Math.abs(x) < 150);
            const passAtten = inTerminusPass ? 0.12 : 1.0;

            const ridgeWaveA = Math.abs(Math.sin(x * 0.032 + z * 0.021 + m1)) * 6.8;
            const ridgeWaveB = Math.abs(Math.cos(x * 0.024 - z * 0.036 + m2)) * 5.2;
            const detailNoise = Math.sin(x * 0.085 + m1 * 1.7) * Math.cos(z * 0.078 - m2) * 0.85;
            const rawHeight = ((ridgeWaveA + ridgeWaveB) * 0.68 + detailNoise - 1.4) * ringEnvelope * passAtten;
            return rawHeight * clearingBlend;
        }

        const r1 = (seed % 71) * 0.21;
        const gentleRoll =
            Math.sin(x * 0.18 + r1) * Math.cos(z * 0.16 - r1 * 0.5) * 0.22 +
            Math.sin((x + z) * 0.09 + r1) * 0.16;
        return gentleRoll * clearingBlend;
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
            uWindStrength: { value: opts.windStrength ?? 0.45 }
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
            shader.vertexShader = shader.vertexShader.replace(
                '#include <common>',
                `#include <common>\n attribute float aHeightNorm;\n uniform float uTime;\n uniform float uWindStrength;`
            );
            shader.vertexShader = shader.vertexShader.replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>\n vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);\n float gust = sin(instWorld.x * 0.45 + instWorld.z * 0.35 + uTime * 1.8) * 0.5 + 0.5;\n float flutter = cos(instWorld.x * 1.9 - instWorld.z * 1.4 + uTime * 4.2) * 0.25;\n float bend = pow(aHeightNorm, 1.65) * uWindStrength * (0.14 + gust * 0.24 + flutter * 0.08);\n transformed.x += bend;\n transformed.z += bend * 0.45;`
            );
        };

        const mesh = new THREE.InstancedMesh(grassBladeGeo, grassMat, grassCount);
        mesh.receiveShadow = true;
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

        const populateChunk = (cx = 0, cz = 0, sampleHeightFn = null, isBlockedFn = null, biome = 'DARK_FOREST') => {
            const grassRand = makeForestSeededRandom(99217 + Math.round(cx) * 7 + Math.round(cz) * 13);
            const palette = biome === 'ENDLESS_DUNES' ? desertPalette : (biome === 'MOUNTAIN_RING' ? mountainPalette : forestPalette);
            const targetCount = biome === 'ENDLESS_DUNES' ? Math.floor(grassCount * 0.35) : (biome === 'MOUNTAIN_RING' ? Math.floor(grassCount * 0.55) : grassCount);
            let placed = 0;
            let attempts = 0;
            while (placed < targetCount && attempts < grassCount * 3) {
                attempts++;
                const radius = 2.0 + Math.sqrt(grassRand()) * spreadRadius;
                const theta = grassRand() * Math.PI * 2;
                const lx = Math.cos(theta) * radius;
                const lz = Math.sin(theta) * radius;
                const wx = cx + lx;
                const wz = cz + lz;
                if (isBlockedFn && isBlockedFn(wx, wz)) continue;
                const gy = sampleHeightFn ? sampleHeightFn(wx, wz) : 0;
                dummy.position.set(lx, gy - 0.015, lz);
                dummy.rotation.set((grassRand() - 0.5) * 0.16, grassRand() * Math.PI * 2, (grassRand() - 0.5) * 0.16);
                const hScale = 0.55 + grassRand() * 1.05;
                const wScale = 0.75 + grassRand() * 0.7;
                dummy.scale.set(wScale, hScale, wScale);
                dummy.updateMatrix();
                mesh.setMatrixAt(placed, dummy.matrix);
                const baseCol = palette[Math.floor(grassRand() * palette.length)].clone();
                baseCol.offsetHSL((grassRand() - 0.5) * 0.03, 0, (grassRand() - 0.5) * 0.06);
                mesh.setColorAt(placed, baseCol);
                placed++;
            }
            mesh.count = placed;
            mesh.position.set(cx, 0, cz);
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            mesh.computeBoundingSphere();
            return placed;
        };

        populateChunk(opts.cx || 0, opts.cz || 0, opts.sampleHeightFn || null, opts.isBlockedFn || null);
        return { mesh, uniforms: grassUniforms, populateChunk };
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
            tex.repeat.set(2, 4);
            if (isSRGB && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
            tex.needsUpdate = true;
            return tex;
        };

        const bundle = { map: toTex(albedoCvs, true), bumpMap: toTex(bumpCvs, false) };
        this._textureCache.set(cacheKey, bundle);
        return bundle;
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
            bumpScale: 0.14,
            roughness: 0.94,
            metalness: 0.0
        });
        const needleMat = new THREE.MeshStandardMaterial({
            map: needleTex || null,
            alphaTest: 0.34,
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
        this._materialCache.set('biome_prop_mats', bundle);
        return bundle;
    },

    computeTerrainVertexColor(THREE, biome, py, ny, outColor) {
        if (!this._vColPalette) {
            this._vColPalette = {
                forestFloor: new THREE.Color(0xb6cbb0),
                meadow: new THREE.Color(0x6f8d65),
                alpineMeadow: new THREE.Color(0x3b5438),
                scree: new THREE.Color(0x666d78),
                granite: new THREE.Color(0x8894a6),
                snow: new THREE.Color(0xdce6f2)
            };
        }
        const pal = this._vColPalette;
        const slope = 1.0 - Math.max(0, Math.min(1, ny));
        if (biome === 'ENDLESS_DUNES') {
            outColor.setRGB(1.0, 0.96, 0.90);
            return outColor;
        }
        if (biome === 'MOUNTAIN_RING') {
            const hNorm = Math.max(0, Math.min(1, (py + 2.0) / 10.5));
            outColor.copy(pal.alpineMeadow).lerp(pal.scree, Math.min(1, slope * 2.4 + hNorm * 0.35));
            outColor.lerp(pal.granite, Math.max(0, (hNorm - 0.35) * 1.4));
            if (hNorm > 0.72 && slope < 0.32) {
                outColor.lerp(pal.snow, Math.min(1, (hNorm - 0.72) * 3.2));
            }
            return outColor;
        }
        outColor.copy(pal.forestFloor).lerp(pal.meadow, Math.min(1, slope * 1.6));
        return outColor;
    }
};

export default ProceduralForestSystem;
