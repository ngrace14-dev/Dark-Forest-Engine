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

export default UltraHD4KRenderer;
