// ============================================================================
// Dark Forest Engine - 3-Layer Hybrid Tomographic Volumetric Pipeline
// File: src/render_core/tomographic_pipeline.js
// ============================================================================

export const TomographicLayer1Atlas = {
    bakeArchetypeSlices(archetypeId, sliceCount = 32, gridSize = 16) {
        const slices = [];
        let nonEmptyVoxels = 0;
        for (let z = 0; z < sliceCount; z++) {
            const nz = (z + 0.5) / sliceCount; // 0 (bedrock) .. 1 (canopy/crown)
            const mask = new Uint8Array(gridSize * gridSize);
            let activeCells = 0;
            for (let y = 0; y < gridSize; y++) {
                const ny = ((y + 0.5) / gridSize) * 2 - 1;
                for (let x = 0; x < gridSize; x++) {
                    const nx = ((x + 0.5) / gridSize) * 2 - 1;
                    const r = Math.hypot(nx, ny);
                    let filled = false;
                    if (archetypeId === 'obsidian_citadel' || archetypeId === 'anchor_monolith') {
                        const taper = 0.85 - nz * 0.45;
                        filled = Math.abs(nx) <= taper && Math.abs(ny) <= taper;
                    } else if (archetypeId === 'world_tree') {
                        filled = nz < 0.55 ? r <= (0.28 - nz * 0.14) : r <= (0.85 * Math.sin((nz - 0.55) * Math.PI * 2.1));
                    } else if (archetypeId === 'inquest_chamber') {
                        const wall = Math.max(Math.abs(nx), Math.abs(ny)) > 0.62 && Math.max(Math.abs(nx), Math.abs(ny)) <= 0.88;
                        const core = r < 0.25 && nz < 0.6;
                        filled = wall || core || nz < 0.12;
                    } else {
                        // Dragon / Creature / Seeker silhouette volume
                        const bodyR = 0.52 * Math.sin(Math.max(0.05, nz) * Math.PI);
                        filled = r <= bodyR || (nz > 0.45 && nz < 0.72 && Math.abs(nx) < 0.88 && Math.abs(ny) < 0.22);
                    }
                    if (filled) {
                        mask[y * gridSize + x] = 1;
                        activeCells++;
                        nonEmptyVoxels++;
                    }
                }
            }
            slices.push({ sliceIndex: z, depthRatio: Number(nz.toFixed(4)), activeCells });
        }
        return { archetypeId, sliceCount, gridSize, nonEmptyVoxels, slices };
    }
};

export const TomographicLayer2GpuSlicer = {
    captureDynamicSlices(object3D, renderer, sliceCount = 16, res = 64) {
        // Pure-JS headless fallback if no WebGLRenderer / THREE present
        if (typeof THREE === 'undefined' || !renderer || !object3D) {
            return {
                mode: 'HEADLESS_PROXY',
                sliceCount,
                resolution: res,
                slices: Array.from({ length: sliceCount }, (_, i) => ({
                    index: i,
                    t: Number(((i + 0.5) / sliceCount).toFixed(3))
                }))
            };
        }
        const box = new THREE.Box3().setFromObject(object3D);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxSpan = Math.max(size.x, size.z, 1);
        const minY = box.min.y;
        const heightY = Math.max(size.y, 0.5);
        const slabH = heightY / sliceCount;

        const ortho = new THREE.OrthographicCamera(-maxSpan * 0.6, maxSpan * 0.6, maxSpan * 0.6, -maxSpan * 0.6, 0.01, slabH);
        ortho.up.set(0, 0, -1);
        const sliceScene = new THREE.Scene();
        const clone = object3D.clone();
        sliceScene.add(clone);
        sliceScene.add(new THREE.AmbientLight(0xffffff, 1.4));

        const rt = new THREE.WebGLRenderTarget(res, res, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
        const prevTarget = renderer.getRenderTarget();
        const slices = [];
        for (let i = 0; i < sliceCount; i++) {
            const topY = minY + (i + 1) * slabH;
            ortho.position.set(center.x, topY, center.z);
            ortho.lookAt(center.x, minY, center.z);
            ortho.near = 0.001;
            ortho.far = slabH * 1.05;
            ortho.updateProjectionMatrix();
            renderer.setRenderTarget(rt);
            renderer.clear();
            renderer.render(sliceScene, ortho);
            slices.push({ index: i, yMin: Number((topY - slabH).toFixed(3)), yMax: Number(topY.toFixed(3)) });
        }
        renderer.setRenderTarget(prevTarget);
        rt.dispose();
        return { mode: 'GPU_RENDER_TARGET', sliceCount, resolution: res, slices };
    }
};

export const TomographicLayer3Shader = {
    createMaterial(sliceCount = 48) {
        if (typeof THREE === 'undefined') return null;
        return new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            uniforms: {
                uTime: { value: 0.0 },
                uClipMin: { value: 0.0 },
                uClipMax: { value: 1.0 },
                uShiftShear: { value: 0.0 },
                uVoidTaint: { value: 0.0 },
                uEntropyLevel: { value: 1.0 },
                uSliceCount: { value: sliceCount }
            },
            vertexShader: `
                attribute float aSliceNorm;
                varying float vSliceNorm;
                varying vec2 vUv;
                uniform float uTime;
                uniform float uShiftShear;
                void main() {
                    vSliceNorm = aSliceNorm;
                    vUv = uv;
                    vec4 worldPos = instanceMatrix * vec4(position, 1.0);
                    worldPos.x += sin(aSliceNorm * 18.0 + uTime * 4.5) * uShiftShear * 6.5;
                    gl_Position = projectionMatrix * viewMatrix * worldPos;
                }
            `,
            fragmentShader: `
                varying float vSliceNorm;
                varying vec2 vUv;
                uniform float uTime;
                uniform float uClipMin;
                uniform float uClipMax;
                uniform float uShiftShear;
                uniform float uVoidTaint;
                uniform float uEntropyLevel;
                void main() {
                    if (vSliceNorm < uClipMin || vSliceNorm > uClipMax) discard;
                    vec2 p = (vUv - 0.5) * 2.0;
                    float r = length(p);
                    float ang = atan(p.y, p.x);
                    // Laniakea dendritic subterranean rivers flowing inward toward Attractor r=0
                    float dendrite = abs(sin(ang * 7.0 + r * 9.0 - uTime * 0.45) * cos(r * 12.0 + sin(ang * 3.0)));
                    float riverMask = smoothstep(0.55, 0.88, dendrite) * smoothstep(0.08, 0.92, r);
                    // Bedrock chain rings + 100-mile Mountain Event Horizon slice band
                    float horizonRing = smoothstep(0.035, 0.0, abs(r - 0.72));
                    float attractorCore = smoothstep(0.16, 0.0, r) * (1.0 - vSliceNorm * 0.6);
                    float bedrockMask = step(vSliceNorm, 0.25) * riverMask;
                    vec3 col = vec3(0.04, 0.25, 0.48) * riverMask
                             + vec3(0.14, 0.82, 0.94) * (horizonRing + bedrockMask * 0.9)
                             + vec3(0.98, 0.72, 0.22) * attractorCore
                             + vec3(0.68, 0.22, 0.94) * uVoidTaint * smoothstep(0.4, 0.95, sin(r * 22.0 + uTime * 3.0));
                    float alpha = clamp((riverMask * 0.22 + horizonRing * 0.55 + attractorCore * 0.65) * (0.35 + uShiftShear * 0.5), 0.0, 0.75);
                    if (alpha < 0.03) discard;
                    gl_FragColor = vec4(col, alpha);
                }
            `
        });
    },

    createVolumetricStackMesh(sliceCount = 48, span = 380, maxHeight = 36) {
        if (typeof THREE === 'undefined') return null;
        const geo = new THREE.PlaneGeometry(span, span, 1, 1);
        geo.rotateX(-Math.PI * 0.5);
        const norms = new Float32Array(sliceCount);
        const mat = this.createMaterial(sliceCount);
        const mesh = new THREE.InstancedMesh(geo, mat, sliceCount);
        const dummy = new THREE.Object3D();
        for (let i = 0; i < sliceCount; i++) {
            const norm = (i + 0.5) / sliceCount;
            norms[i] = norm;
            dummy.position.set(0, 0.2 + norm * maxHeight, 0);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
        }
        geo.setAttribute('aSliceNorm', new THREE.InstancedBufferAttribute(norms, 1));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.frustumCulled = false;
        return mesh;
    }
};

export const TomographicPipeline = {
    version: '3.3.0',
    enabled: false,
    clipMin: 0.0,
    clipMax: 1.0,
    buildRenderStateManifest(sim = {}) {
        return {
            protocol: 'TOMOGRAPHIC-3-LAYER-1.0',
            sliceIndex: Math.round((this.clipMax || 1) * 48),
            clipMin: this.clipMin,
            clipMax: this.clipMax,
            shiftShear: Number(sim.shiftShear || 0),
            voidTaint: Number(sim.voidTaint || 0),
            entropyLevel: Number(sim.entropyLevel || 1),
            settlementCount: Number(sim.settlementCount || 20),
            activeCollisionTags: Array.isArray(sim.activeCollisionTags) ? sim.activeCollisionTags : []
        };
    }
};

export default TomographicPipeline;
