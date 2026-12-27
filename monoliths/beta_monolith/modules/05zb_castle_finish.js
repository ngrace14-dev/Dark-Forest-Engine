// The castle model is heavily reduced, which smears its shading and blurs its walls. This gives it hard edges,
// a dry stone surface, and courses of blocks drawn at real size so it holds up close to.
const CastleFinish = {
    done: false,

    finish(material) {
        material.flatShading = true;
        material.normalMap = null; material.roughnessMap = null; material.metalnessMap = null;
        material.metalness = 0; material.roughness = 0.93;
        const before = material.onBeforeCompile, key = material.customProgramCacheKey();
        material.onBeforeCompile = (shader, renderer) => {
            before.call(material, shader, renderer);
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vStone;')
                .replace('#include <project_vertex>', '#include <project_vertex>\nvStone = (modelMatrix * vec4(transformed, 1.0)).xyz;');
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', `#include <common>
                    varying vec3 vStone;
                    float stoneHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
                    float stoneNoise(vec2 p) {
                        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                        return mix(mix(stoneHash(i), stoneHash(i + vec2(1, 0)), f.x), mix(stoneHash(i + vec2(0, 1)), stoneHash(i + vec2(1, 1)), f.x), f.y);
                    }`)
                .replace('#include <map_fragment>', `#include <map_fragment>
                    {
                        vec3 face = normalize(cross(dFdx(vStone), dFdy(vStone)));
                        float side = step(abs(face.z), abs(face.x));
                        vec2 at = abs(face.y) > 0.75 ? vStone.xz : vec2(mix(vStone.x, vStone.z, side), vStone.y);
                        float sloped = step(0.3, abs(face.y)) * (1.0 - step(0.75, abs(face.y)));
                        float rock = sloped * (1.0 - step(24.0, vStone.y));
                        vec2 size = mix(vec2(1.5, 0.75), vec2(0.7, 0.45), sloped);   // wall blocks; small tiles on the roofs
                        vec2 grid = at / size;
                        grid.x += 0.5 * mod(floor(grid.y), 2.0);
                        vec2 cell = fract(grid), edge = min(cell, 1.0 - cell) * size;
                        float soft = max(fwidth(at.x) + fwidth(at.y), 0.001);
                        float joint = 1.0 - smoothstep(0.03, 0.03 + soft, min(edge.x, edge.y));
                        float near = 1.0 - smoothstep(0.25, 0.8, soft);              // far off the lines would only shimmer
                        float tone = 0.83 + 0.34 * stoneHash(floor(grid));
                        float blocks = mix(1.0, tone * (1.0 - 0.36 * joint), near * (1.0 - rock));
                        float grain = 0.86 + 0.28 * stoneNoise(at * 5.0);
                        float broad = 0.82 + 0.36 * stoneNoise(at * 0.23);
                        float streak = 1.0 - 0.22 * stoneNoise(vec2(at.x * 1.7, at.y * 0.12)) * (1.0 - abs(face.y));
                        diffuseColor.rgb *= blocks * mix(1.0, grain, near) * broad * streak * 1.18;
                    }`);
        };
        material.customProgramCacheKey = () => key + '|castle_stone';
        material.needsUpdate = true;
    },

    sync(world) {
        if (this.done) return;
        const root = world.capitalSlotContainers?.cap_castle_citadel;
        root?.traverse((n) => {
            if (!n.isMesh || !n.material?.map || !n.material.isMeshStandardMaterial) return;   // waits for the real model
            this.finish(n.material);
            this.done = true;
        });
    }
};
