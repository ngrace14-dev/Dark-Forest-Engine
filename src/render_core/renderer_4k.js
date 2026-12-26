// ============================================================================
// Dark Forest Engine - Isolated Living Renderer: 64-Bit & 4K Ultra-HD Pipeline
// File: src/render_core/renderer_4k.js
// ============================================================================

export const UltraHD4KRenderer = {
    version: '1.0.0',

    createPostMaterial(texture, internalW = 480, internalH = 270) {
        if (typeof THREE === 'undefined') return null;
        return new THREE.ShaderMaterial({
            uniforms: {
                tDiffuse:     { value: texture },
                uResolution:  { value: new THREE.Vector2(internalW, internalH) },
                uFocus:       { value: 0.0 },
                uVoidFlash:   { value: 0.0 },
                uDamageFlash: { value: 0.0 },
                uCreep:       { value: 0.0 },
                uUltraHD:     { value: 0.0 },
                uTime:        { value: 0.0 }
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = vec4(position.xy, 0.0, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D tDiffuse;
                uniform vec2 uResolution;
                uniform float uFocus;
                uniform float uVoidFlash;
                uniform float uDamageFlash;
                uniform float uCreep;
                uniform float uUltraHD;
                uniform float uTime;
                varying vec2 vUv;

                float bayer4x4(vec2 p) {
                    int x = int(mod(p.x, 4.0));
                    int y = int(mod(p.y, 4.0));
                    int idx = y * 4 + x;
                    if (idx == 0) return 0.0/16.0;  if (idx == 1) return 8.0/16.0;  if (idx == 2) return 2.0/16.0;  if (idx == 3) return 10.0/16.0;
                    if (idx == 4) return 12.0/16.0; if (idx == 5) return 4.0/16.0;  if (idx == 6) return 14.0/16.0; if (idx == 7) return 6.0/16.0;
                    if (idx == 8) return 3.0/16.0;  if (idx == 9) return 11.0/16.0; if (idx == 10) return 1.0/16.0; if (idx == 11) return 9.0/16.0;
                    if (idx == 12) return 15.0/16.0;if (idx == 13) return 7.0/16.0; if (idx == 14) return 13.0/16.0;return 5.0/16.0;
                }

                void main() {
                    vec2 uv = vUv;
                    if (uCreep > 0.01) {
                        uv.x += sin(uv.y * 28.0 + uTime * 9.0) * 0.004 * uCreep;
                    }

                    vec3 col;
                    if (uUltraHD > 0.5) {
                        vec2 texel = 1.0 / max(uResolution, vec2(1.0));
                        vec3 c0 = texture2D(tDiffuse, uv).rgb;
                        vec3 b1 = texture2D(tDiffuse, uv + vec2(texel.x * 2.5, 0.0)).rgb;
                        vec3 b2 = texture2D(tDiffuse, uv - vec2(texel.x * 2.5, 0.0)).rgb;
                        vec3 b3 = texture2D(tDiffuse, uv + vec2(0.0, texel.y * 2.5)).rgb;
                        vec3 b4 = texture2D(tDiffuse, uv - vec2(0.0, texel.y * 2.5)).rgb;
                        vec3 b5 = texture2D(tDiffuse, uv + texel * 5.0).rgb;
                        vec3 b6 = texture2D(tDiffuse, uv - texel * 5.0).rgb;
                        vec3 blur = (b1 + b2 + b3 + b4) * 0.25;
                        vec3 wideBlur = (b1 + b2 + b3 + b4 + b5 + b6) / 6.0;
                        vec3 bloomMask = max(wideBlur - vec3(0.55), vec3(0.0));
                        col = c0 + (c0 - blur) * 0.24 + bloomMask * 0.85;
                        col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.15));
                    } else {
                        vec2 pix = floor(uv * uResolution);
                        vec2 snappedUv = (pix + 0.5) / uResolution;
                        col = texture2D(tDiffuse, snappedUv).rgb;
                        col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.12));
                        float d = (bayer4x4(pix) - 0.5) * (1.0 / 30.0);
                        col = clamp(col + d, 0.0, 1.0);
                        col = floor(col * vec3(31.0, 63.0, 31.0) + 0.5) / vec3(31.0, 63.0, 31.0);
                    }

                    if (uFocus > 0.01) {
                        float luma = dot(col, vec3(0.299, 0.587, 0.114));
                        float isGold = smoothstep(0.16, 0.45, col.r - col.b) * smoothstep(0.25, 0.6, col.g);
                        float isCyan = smoothstep(0.16, 0.45, col.b - col.r) * smoothstep(0.3, 0.65, col.g);
                        float keepColor = clamp(isGold + isCyan, 0.0, 1.0);
                        vec3 focusTint = vec3(luma * 0.78, luma * 0.84, luma * 1.06);
                        col = mix(col, mix(focusTint, col * 1.25, keepColor), uFocus * 0.85);
                    }

                    float dist = distance(vUv, vec2(0.5));
                    col *= smoothstep(0.95, 0.26, dist * (0.86 + uFocus * 0.18));
                    col = mix(col, vec3(0.95, 0.12, 0.18), uDamageFlash * 0.55);
                    col = mix(col, vec3(0.96, 0.99, 1.0), uVoidFlash * 0.88);
                    gl_FragColor = vec4(col, 1.0);
                }
            `
        });
    },
    compute4KTargetDimensions(winW, winH, dpr = 1, supersample = 1.5) {
        const w = Math.min(3840, Math.max(1280, Math.round(winW * Math.max(1, dpr) * supersample)));
        const h = Math.min(2160, Math.max(720, Math.round(winH * Math.max(1, dpr) * supersample)));
        return { width: w, height: h };
    },

    applyQualityPreset({
        ultraHD = false,
        renderer,
        rt64,
        rt4K,
        postMat,
        scene,
        sunLight,
        textures = {},
        canvasEl = null
    } = {}) {
        if (!renderer || typeof THREE === 'undefined') return null;
        const maxAniso = renderer.capabilities?.getMaxAnisotropy?.() || 4;

        if (ultraHD) {
            const dims = this.compute4KTargetDimensions(
                typeof window !== 'undefined' ? window.innerWidth : 1920,
                typeof window !== 'undefined' ? window.innerHeight : 1080,
                typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1.5,
                1.5
            );
            if (rt4K) rt4K.setSize(dims.width, dims.height);
            renderer.setPixelRatio(typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1);
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 1.15;

            if (sunLight) {
                sunLight.castShadow = true;
                sunLight.shadow.mapSize.width = 2048;
                sunLight.shadow.mapSize.height = 2048;
                sunLight.shadow.camera.near = 10;
                sunLight.shadow.camera.far = 260;
                const d = 110;
                sunLight.shadow.camera.left = -d;
                sunLight.shadow.camera.right = d;
                sunLight.shadow.camera.top = d;
                sunLight.shadow.camera.bottom = -d;
                sunLight.shadow.bias = -0.0008;
            }
            if (postMat && rt4K) {
                postMat.uniforms.tDiffuse.value = rt4K.texture;
                postMat.uniforms.uResolution.value.set(dims.width, dims.height);
                postMat.uniforms.uUltraHD.value = 1.0;
            }
            Object.values(textures).forEach(t => {
                if (!t) return;
                t.magFilter = THREE.LinearFilter;
                t.minFilter = THREE.LinearMipmapLinearFilter;
                t.anisotropy = maxAniso;
                t.needsUpdate = true;
            });
            if (scene) {
                scene.traverse(obj => {
                    if (obj.isMesh) {
                        if (obj.geometry?.type === 'PlaneGeometry' && obj.geometry.parameters?.width > 200) {
                            obj.receiveShadow = true;
                        } else if (!obj.material?.transparent) {
                            obj.castShadow = true;
                            obj.receiveShadow = true;
                        }
                    }
                });
            }
            if (canvasEl) canvasEl.style.imageRendering = 'auto';
            return dims;
        } else {
            renderer.setPixelRatio(1);
            renderer.shadowMap.enabled = false;
            renderer.toneMapping = THREE.NoToneMapping;
            if (sunLight) sunLight.castShadow = false;
            if (postMat && rt64) {
                postMat.uniforms.tDiffuse.value = rt64.texture;
                postMat.uniforms.uResolution.value.set(rt64.width, rt64.height);
                postMat.uniforms.uUltraHD.value = 0.0;
            }
            Object.values(textures).forEach(t => {
                if (!t) return;
                t.magFilter = THREE.NearestFilter;
                t.minFilter = THREE.NearestFilter;
                t.anisotropy = 1;
                t.needsUpdate = true;
            });
            if (canvasEl) canvasEl.style.imageRendering = 'pixelated';
            return { width: rt64?.width || 480, height: rt64?.height || 270 };
        }
    }
};

export const ProceduralSurfaceManager = {
    version: '1.0.0',
    _textureCache: new Map(),
    _materialCache: new Map(),

    clearCache() {
        this._textureCache.clear();
        this._materialCache.clear();
    },

    createCobblestoneTextures(THREE, opts = {}) {
        const size = opts.size || 512;
        const initSeed = opts.seed ?? 1337;
        const cacheKey = opts.cacheKey || `cobble_${size}_${initSeed}`;
        if (this._textureCache.has(cacheKey)) return this._textureCache.get(cacheKey);
        if (typeof document === 'undefined' || !THREE) return null;

        const mkCanvas = () => {
            const c = document.createElement('canvas');
            c.width = size; c.height = size;
            return c;
        };
        const albedoCanvas = mkCanvas();
        const heightCanvas = mkCanvas();
        const roughCanvas = mkCanvas();
        const aCtx = albedoCanvas.getContext?.('2d');
        const hCtx = heightCanvas.getContext?.('2d');
        const rCtx = roughCanvas.getContext?.('2d');

        if (aCtx?.fillRect && hCtx?.fillRect && rCtx?.fillRect) {
            aCtx.fillStyle = '#14171e'; aCtx.fillRect(0, 0, size, size);
            hCtx.fillStyle = 'rgb(25,25,25)'; hCtx.fillRect(0, 0, size, size);
            rCtx.fillStyle = 'rgb(235,235,235)'; rCtx.fillRect(0, 0, size, size);

            let seed = initSeed;
            const rand = () => {
                seed = (seed * 16807) % 2147483647;
                return (seed - 1) / 2147483646;
            };
            const rows = 12, rowH = size / rows, gap = 3;

            for (let r = 0; r < rows; r++) {
                const y = r * rowH;
                let x = (r % 2 === 0) ? -18 : -42;
                while (x < size + 20) {
                    const stoneW = 48 + rand() * 34;
                    const sx = x + gap * 0.5, sy = y + gap * 0.5;
                    const sw = stoneW - gap, sh = rowH - gap;

                    const baseV = 42 + Math.floor(rand() * 24);
                    const warmShift = Math.floor((rand() - 0.5) * 8);
                    aCtx.fillStyle = `rgb(${baseV + warmShift}, ${baseV + 2}, ${baseV + 10})`;
                    aCtx.fillRect(sx, sy, sw, sh);

                    if (typeof hCtx.createLinearGradient === 'function') {
                        const grad = hCtx.createLinearGradient(sx, sy, sx + sw, sy + sh);
                        grad.addColorStop(0.0, 'rgb(155,155,155)');
                        grad.addColorStop(0.5, 'rgb(235,235,235)');
                        grad.addColorStop(1.0, 'rgb(145,145,145)');
                        hCtx.fillStyle = grad;
                    } else {
                        hCtx.fillStyle = 'rgb(200,200,200)';
                    }
                    hCtx.fillRect(sx, sy, sw, sh);

                    const wet = rand() > 0.45 ? (75 + Math.floor(rand() * 85)) : (175 + Math.floor(rand() * 65));
                    rCtx.fillStyle = `rgb(${wet},${wet},${wet})`;
                    rCtx.fillRect(sx, sy, sw, sh);

                    for (let i = 0; i < 45; i++) {
                        const px = sx + rand() * sw, py = sy + rand() * sh;
                        const speck = rand() > 0.5 ? 255 : 0;
                        aCtx.fillStyle = `rgba(${speck},${speck},${speck},0.06)`;
                        aCtx.fillRect(px, py, 2, 2);
                    }
                    x += stoneW;
                }
            }
        }

        const wrapTex = (canvas, srgb = false) => {
            if (!THREE.CanvasTexture) return null;
            const tex = new THREE.CanvasTexture(canvas);
            tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
            tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
            if (srgb && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
            tex.needsUpdate = true;
            return tex;
        };

        const bundle = {
            albedo: wrapTex(albedoCanvas, true),
            height: wrapTex(heightCanvas, false),
            roughness: wrapTex(roughCanvas, false)
        };
        this._textureCache.set(cacheKey, bundle);
        return bundle;
    },

    createSidewalkTextures(THREE, opts = {}) {
        const size = opts.size || 512;
        const cacheKey = opts.cacheKey || `sidewalk_ashlar_${size}`;
        if (this._textureCache.has(cacheKey)) return this._textureCache.get(cacheKey);
        if (typeof document === 'undefined' || !THREE) return null;

        const mkCanvas = () => {
            const c = document.createElement('canvas');
            c.width = size; c.height = size;
            return c;
        };
        const albedoCanvas = mkCanvas(), heightCanvas = mkCanvas(), roughCanvas = mkCanvas();
        const aCtx = albedoCanvas.getContext?.('2d');
        const hCtx = heightCanvas.getContext?.('2d');
        const rCtx = roughCanvas.getContext?.('2d');

        if (aCtx?.fillRect && hCtx?.fillRect && rCtx?.fillRect) {
            aCtx.fillStyle = '#242933'; aCtx.fillRect(0, 0, size, size);
            hCtx.fillStyle = 'rgb(28,28,28)'; hCtx.fillRect(0, 0, size, size);
            rCtx.fillStyle = 'rgb(115,115,115)'; rCtx.fillRect(0, 0, size, size);

            let seed = 884121;
            const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

            const rows = 4;
            const rowH = size / rows;
            const gap = 5;
            for (let r = 0; r < rows; r++) {
                const y = r * rowH;
                let x = (r % 2 === 0) ? 0 : -size * 0.25;
                while (x < size + 4) {
                    const slabW = 128;
                    const sx = x + gap * 0.5, sy = y + gap * 0.5;
                    const sw = slabW - gap, sh = rowH - gap;

                    const base = 78 + Math.floor(rand() * 20);
                    const warm = Math.floor((rand() - 0.4) * 10);
                    aCtx.fillStyle = `rgb(${base + warm + 6}, ${base + warm + 4}, ${base})`;
                    aCtx.fillRect(sx, sy, sw, sh);

                    // Crisp cut-stone border bevel
                    if (typeof aCtx.strokeRect === 'function') {
                        aCtx.strokeStyle = 'rgba(205,212,224,0.16)';
                        aCtx.lineWidth = 2;
                        aCtx.strokeRect(sx + 2, sy + 2, sw - 4, sh - 4);
                    }

                    hCtx.fillStyle = 'rgb(212,212,212)';
                    hCtx.fillRect(sx, sy, sw, sh);
                    if (typeof hCtx.strokeRect === 'function') {
                        hCtx.strokeStyle = 'rgb(145,145,145)';
                        hCtx.lineWidth = 3;
                        hCtx.strokeRect(sx + 1.5, sy + 1.5, sw - 3, sh - 3);
                    }

                    const dry = 165 + Math.floor(rand() * 55);
                    rCtx.fillStyle = `rgb(${dry},${dry},${dry})`;
                    rCtx.fillRect(sx, sy, sw, sh);

                    for (let i = 0; i < 40; i++) {
                        const px = sx + rand() * sw, py = sy + rand() * sh;
                        aCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
                        aCtx.fillRect(px, py, 2, 2);
                    }
                    x += slabW;
                }
            }
        }

        const wrapTex = (canvas, srgb = false) => {
            if (!THREE.CanvasTexture) return null;
            const tex = new THREE.CanvasTexture(canvas);
            tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
            tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
            if (srgb && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
            tex.needsUpdate = true;
            return tex;
        };

        const bundle = {
            albedo: wrapTex(albedoCanvas, true),
            height: wrapTex(heightCanvas, false),
            roughness: wrapTex(roughCanvas, false)
        };
        this._textureCache.set(cacheKey, bundle);
        return bundle;
    },

    createWetCobbleMaterial(THREE, opts = {}) {
        if (!THREE || !THREE.ShaderMaterial) return null;
        const cacheKey = opts.cacheKey || 'wet_cobble_village';
        if (!opts.noCache && this._materialCache.has(cacheKey)) return this._materialCache.get(cacheKey);
        const maps = opts.maps || this.createCobblestoneTextures(THREE, opts);
        const mat = new THREE.ShaderMaterial({
            glslVersion: THREE.GLSL3,
            uniforms: {
                uAlbedoMap:        { value: maps?.albedo || null },
                uHeightMap:        { value: maps?.height || null },
                uRoughnessMap:     { value: maps?.roughness || null },
                uShadowMap:        { value: null },
                uHasShadow:        { value: 0.0 },
                uLightSpaceMatrix: { value: new THREE.Matrix4() },
                uCameraPos:        { value: new THREE.Vector3(0, 24, 22) },
                uMoonDir:          { value: new THREE.Vector3(0.45, 0.80, 0.40).normalize() },
                uMoonColor:        { value: new THREE.Color(0x9cb8e8) },
                uMoonIntensity:    { value: opts.moonIntensity ?? 1.15 },
                uLanternPos:       { value: new THREE.Vector3(0, 2.2, 0) },
                uLanternColor:     { value: new THREE.Color(0xfbbf24) },
                uLanternIntensity: { value: opts.lanternIntensity ?? 2.4 },
                uTileScale:        { value: opts.tileScale ?? 9.5 },
                uUseLocalXZ:       { value: opts.useLocalXZ ? 1.0 : 0.0 },
                uLocalTileScale:   { value: opts.localTileScale ?? 0.25 },
                uBumpStrength:     { value: opts.bumpStrength ?? 1.35 },
                uFogColor:         { value: new THREE.Color(0x090b12) },
                uFogDensity:       { value: opts.fogDensity ?? 0.0014 }
            },
            vertexShader: `
                uniform mat4 uLightSpaceMatrix;
                out vec3 vWorldPos;
                out vec2 vLocalXZ;
                out vec3 vNormal;
                out vec2 vUv;
                out vec4 vShadowCoord;
                void main() {
                    vec4 worldPos = modelMatrix * vec4(position, 1.0);
                    vWorldPos = worldPos.xyz;
                    vLocalXZ = position.xz;
                    vNormal = normalize(mat3(modelMatrix) * normal);
                    vUv = uv;
                    vShadowCoord = uLightSpaceMatrix * worldPos;
                    gl_Position = projectionMatrix * viewMatrix * worldPos;
                }
            `,
            fragmentShader: `                precision highp float;
                in vec3 vWorldPos;
                in vec2 vLocalXZ;
                in vec3 vNormal;
                in vec2 vUv;
                in vec4 vShadowCoord;
                out vec4 fragColor;
                uniform sampler2D uAlbedoMap;
                uniform sampler2D uHeightMap;
                uniform sampler2D uRoughnessMap;
                uniform sampler2D uShadowMap;
                uniform float uHasShadow;
                uniform vec3 uCameraPos;
                uniform vec3 uMoonDir;
                uniform vec3 uMoonColor;
                uniform float uMoonIntensity;
                uniform vec3 uLanternPos;
                uniform vec3 uLanternColor;
                uniform float uLanternIntensity;
                uniform float uTileScale;
                uniform float uUseLocalXZ;
                uniform float uLocalTileScale;
                uniform float uBumpStrength;
                uniform vec3 uFogColor;
                uniform float uFogDensity;

                vec3 perturbNormalFromHeight(vec3 N, vec3 worldPos, vec2 uv, float strength) {
                    float hC = texture(uHeightMap, uv).r;
                    float hX = texture(uHeightMap, uv + vec2(dFdx(uv.x), 0.0)).r;
                    float hY = texture(uHeightMap, uv + vec2(0.0, dFdy(uv.y))).r;
                    vec3 dPdx = dFdx(worldPos);
                    vec3 dPdy = dFdy(worldPos);
                    vec3 r1 = cross(dPdy, N);
                    vec3 r2 = cross(N, dPdx);
                    float det = dot(dPdx, r1);
                    vec3 surfGrad = sign(det) * ((hX - hC) * r1 + (hY - hC) * r2);
                    return normalize(N - strength * surfGrad / max(abs(det), 1e-5));
                }

                float sampleShadow(vec3 N, vec3 L) {
                    if (uHasShadow < 0.5) return 1.0;
                    vec3 proj = vShadowCoord.xyz / max(vShadowCoord.w, 1e-5);
                    vec2 shadowUv = proj.xy * 0.5 + 0.5;
                    float currentDepth = proj.z * 0.5 + 0.5;
                    if (shadowUv.x < 0.0 || shadowUv.x > 1.0 || shadowUv.y < 0.0 || shadowUv.y > 1.0 || currentDepth > 1.0) return 1.0;
                    float bias = max(0.0025 * (1.0 - dot(N, L)), 0.0008);
                    vec2 texelSize = 1.0 / vec2(textureSize(uShadowMap, 0));
                    float shadow = 0.0;
                    for (int x = -1; x <= 1; x++) {
                        for (int y = -1; y <= 1; y++) {
                            float pcfDepth = texture(uShadowMap, shadowUv + vec2(x, y) * texelSize).r;
                            shadow += (currentDepth - bias > pcfDepth) ? 0.25 : 1.0;
                        }
                    }
                    return shadow / 9.0;
                }

                void main() {
                    vec2 tiledUv = (uUseLocalXZ > 0.5) ? (vLocalXZ * uLocalTileScale) : (vUv * uTileScale);
                    vec3 albedo = texture(uAlbedoMap, tiledUv).rgb;
                    float rough = clamp(texture(uRoughnessMap, tiledUv).r, 0.06, 1.0);
                    vec3 N = perturbNormalFromHeight(normalize(vNormal), vWorldPos, tiledUv, uBumpStrength);
                    vec3 V = normalize(uCameraPos - vWorldPos);
                    float hemiFactor = N.y * 0.5 + 0.5;
                    vec3 ambient = mix(vec3(0.04, 0.045, 0.06), vec3(0.10, 0.13, 0.21), hemiFactor) * albedo;
                    vec3 Lmoon = normalize(uMoonDir);
                    vec3 Hmoon = normalize(Lmoon + V);
                    float NdotL = max(dot(N, Lmoon), 0.0);
                    float shininess = mix(180.0, 14.0, rough);
                    float specMoon = pow(max(dot(N, Hmoon), 0.0), shininess) * (1.0 - rough * 0.75);
                    float vis = sampleShadow(N, Lmoon);
                    vec3 moonContrib = uMoonColor * uMoonIntensity * vis * (albedo * NdotL + vec3(0.65, 0.78, 1.0) * specMoon);
                    vec3 toLight = uLanternPos - vWorldPos;
                    float dist = length(toLight);
                    vec3 Llan = toLight / max(dist, 1e-4);
                    vec3 Hlan = normalize(Llan + V);
                    float atten = 1.0 / (1.0 + 0.14 * dist + 0.045 * dist * dist);
                    float NdotLan = max(dot(N, Llan), 0.0);
                    float specLan = pow(max(dot(N, Hlan), 0.0), shininess * 0.85) * (1.0 - rough * 0.7);
                    vec3 lanternContrib = uLanternColor * uLanternIntensity * atten * (albedo * NdotLan + uLanternColor * specLan * 0.6);
                    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.5);
                    vec3 rimContrib = vec3(0.14, 0.20, 0.32) * rim * (1.0 - rough * 0.5);
                    vec3 color = ambient + moonContrib + lanternContrib + rimContrib;
                    float camDist = length(uCameraPos - vWorldPos);
                    float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
                    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));
                    fragColor = vec4(color, 1.0);
                }`
        });
        if (!opts.noCache) this._materialCache.set(cacheKey, mat);
        const reg = (typeof AssetRegistry !== 'undefined' ? AssetRegistry : globalThis?.AssetRegistry) || null;
        if (reg?.loadRootTextureImage && reg?.sliceAtlasTileTexture && reg?.ROOT_TEXTURE_SHEETS) {
            if (opts.atlasSheet && reg.ROOT_TEXTURE_SHEETS[opts.atlasSheet]) {
                const cols = opts.atlasCols || (opts.atlasSheet === 'VIADUCT_ASHLAR_ATLAS' ? 2 : 4);
                const rows = opts.atlasRows || (opts.atlasSheet === 'VIADUCT_ASHLAR_ATLAS' ? 2 : 4);
                const mosaic = opts.atlasMosaic || [[0, 0], [1, 0], [0, 1], [1, 1]];
                reg.loadRootTextureImage(reg.ROOT_TEXTURE_SHEETS[opts.atlasSheet], (r) => {
                    if (!r?.ok || !r.image) return;
                    const tex = reg.sliceAtlasTileTexture(THREE, r.image, {
                        cols, rows, mosaic, tileSize: 512, repeat: 1, srgb: true
                    });
                    if (tex && mat.uniforms?.uAlbedoMap) { mat.uniforms.uAlbedoMap.value = tex; mat.needsUpdate = true; }
                });
            } else if (cacheKey.includes('sidewalk')) {
                reg.loadRootTextureImage(reg.ROOT_TEXTURE_SHEETS.VILLAGE_WALL_4X4, (r) => {
                    if (!r?.ok || !r.image) return;
                    const tex = reg.sliceAtlasTileTexture(THREE, r.image, {
                        cols: 4, rows: 4, mosaic: [[0, 3], [1, 3], [2, 3], [3, 3]], tileSize: 512, repeat: 1, srgb: true
                    });
                    if (tex && mat.uniforms?.uAlbedoMap) { mat.uniforms.uAlbedoMap.value = tex; mat.needsUpdate = true; }
                });
            } else if (cacheKey.includes('cobble')) {
                reg.loadRootTextureImage(reg.ROOT_TEXTURE_SHEETS.FOREST_REDWOOD_4X4, (r) => {
                    if (!r?.ok || !r.image) return;
                    const tex = reg.sliceAtlasTileTexture(THREE, r.image, {
                        cols: 4, rows: 4, mosaic: [[0, 3], [1, 3], [2, 3], [3, 3]], tileSize: 512, repeat: 1, srgb: true
                    });
                    if (tex && mat.uniforms?.uAlbedoMap) { mat.uniforms.uAlbedoMap.value = tex; mat.needsUpdate = true; }
                });
            }
        }
        return mat;
    },

    createSidewalkMaterial(THREE, opts = {}) {
        if (!THREE || !THREE.ShaderMaterial) return null;
        const cacheKey = opts.cacheKey || 'ashlar_sidewalk_mat';
        if (!opts.noCache && this._materialCache.has(cacheKey)) return this._materialCache.get(cacheKey);
        const maps = this.createSidewalkTextures(THREE, opts);
        return this.createWetCobbleMaterial(THREE, {
            ...opts,
            maps,
            bumpStrength: opts.bumpStrength ?? 1.05,
            cacheKey
        });
    },

    syncVillageGroundUniforms(mat, { camera, sunLight, lanternPos, fogColor, fogDensity } = {}) {
        const u = mat?.uniforms;
        if (!u) return;
        if (camera?.position) u.uCameraPos.value.copy(camera.position);
        if (sunLight?.position) u.uMoonDir.value.copy(sunLight.position).normalize();
        if (lanternPos) u.uLanternPos.value.set(lanternPos.x, lanternPos.y ?? 2.2, lanternPos.z);
        if (fogColor) u.uFogColor.value.copy(fogColor);
        if (typeof fogDensity === 'number') u.uFogDensity.value = fogDensity;
        if (false) {   // ground shadows are laid over the paving by the lighting module
            u.uShadowMap.value = sunLight.shadow.map.texture;
            u.uLightSpaceMatrix.value.copy(sunLight.shadow.matrix);
            u.uHasShadow.value = 1.0;
        } else {
            u.uHasShadow.value = 0.0;
        }
    }
};

export default UltraHD4KRenderer;
