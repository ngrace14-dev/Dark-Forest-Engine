// The redwood floor: needle litter, moss, fern and bare soil from the painted sheet, mixed in
// irregular patches by world position so no tile grid shows, near the player or far off.
const ForestFloor = {
    mat: null,

    material() {
        const art = window.DFE_EMBEDDED_TEXTURES;
        if (this.mat || !art?.forest_floor_litter) return this.mat;
        const loader = new THREE.TextureLoader(), uniforms = {};
        for (const [name, key] of [['tLitter', 'litter'], ['tMoss', 'moss'], ['tFern', 'fern'], ['tSoil', 'soil']]) {
            const map = loader.load(art[`forest_floor_${key}`]);
            map.wrapS = map.wrapT = THREE.RepeatWrapping;
            map.colorSpace = THREE.SRGBColorSpace;
            map.anisotropy = 8;
            uniforms[name] = { value: map };
        }
        const mat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
        mat.customProgramCacheKey = () => 'forest_floor_patches';
        mat.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, uniforms);
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vFloorWorld;')
                .replace('#include <project_vertex>', '#include <project_vertex>\nvFloorWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', `#include <common>
                    varying vec3 vFloorWorld;
                    uniform sampler2D tLitter; uniform sampler2D tMoss; uniform sampler2D tFern; uniform sampler2D tSoil;
                    float floorHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
                    float floorNoise(vec2 p) {
                        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                        return mix(mix(floorHash(i), floorHash(i + vec2(1.0, 0.0)), f.x), mix(floorHash(i + vec2(0.0, 1.0)), floorHash(i + vec2(1.0, 1.0)), f.x), f.y);
                    }
                    float floorPatch(vec2 p) { return floorNoise(p) * 0.65 + floorNoise(p * 2.7) * 0.35; }`)
                .replace('#include <map_fragment>', `
                    vec2 p = vFloorWorld.xz;
                    vec2 near = p / 3.4, turned = mat2(0.8, -0.6, 0.6, 0.8) * p / 4.3;
                    vec3 ground = mix(texture2D(tLitter, near).rgb, texture2D(tLitter, turned).rgb, smoothstep(0.4, 0.6, floorPatch(p / 2.6)));
                    ground = mix(ground, texture2D(tSoil, near).rgb, smoothstep(0.52, 0.64, floorPatch(p / 11.0)));
                    ground = mix(ground, texture2D(tMoss, turned).rgb, smoothstep(0.42, 0.56, floorPatch(p / 7.0 + 31.0)));
                    ground = mix(ground, texture2D(tFern, p / 4.7).rgb, smoothstep(0.66, 0.76, floorPatch(p / 5.0 + 77.0)));
                    ground = mix(ground, vec3(dot(ground, vec3(0.3, 0.55, 0.15))), 0.22);    // damp and muted under the canopy
                    diffuseColor.rgb *= ground * (0.85 + 0.6 * floorNoise(p / 37.0));`);
        };
        this.mat = mat;
        return mat;
    }
};
