// The castle model is heavily reduced, which smears its shading and blurs its walls. This gives it hard edges,
// a dry stone surface, and
// wall, roof and rock sheets (made in Meshy) laid at real size so it holds up close to.
const CastleFinish = {
    done: false,

    finish(material) {
        material.flatShading = true;
        material.normalMap = null; material.roughnessMap = null; material.metalnessMap = null;
        material.metalness = 0; material.roughness = 0.93;
        const before = material.onBeforeCompile, key = material.customProgramCacheKey();
        const sheets = {};
        for (const name of ['wall', 'roof', 'rock']) {
            const t = new THREE.TextureLoader().load(window.DFE_EMBEDDED_TEXTURES[`castle_${name}`]);
            t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
            sheets[name] = { value: t };
        }
        material.onBeforeCompile = (shader, renderer) => {
            before.call(material, shader, renderer);
            Object.assign(shader.uniforms, { uWall: sheets.wall, uRoof: sheets.roof, uRock: sheets.rock });
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vStone;')
                .replace('#include <project_vertex>', '#include <project_vertex>\nvStone = (modelMatrix * vec4(transformed, 1.0)).xyz; vStone.y -= 23.9;');
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', `#include <common>
                    varying vec3 vStone;
                    uniform sampler2D uWall, uRoof, uRock;
                    float stoneWet = 0.0;
                    // one sheet laid from three sides, at the size given in metres
                    vec3 laid(sampler2D sheet, vec3 face, float metres) {
                        vec3 w = pow(abs(face), vec3(6.0)); w /= w.x + w.y + w.z;
                        return texture2D(sheet, vStone.zy / metres).rgb * w.x + texture2D(sheet, vStone.xz / metres).rgb * w.y
                             + texture2D(sheet, vStone.xy / metres).rgb * w.z;
                    }`)
                .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, stoneWet);')
                .replace('#include <map_fragment>', `#include <map_fragment>
                    {
                        vec3 face = normalize(cross(dFdx(vStone), dFdy(vStone)));
                        float low = 1.0 - smoothstep(20.0, 27.0, vStone.y);
                        float sloped = smoothstep(mix(0.16, 0.30, low), mix(0.30, 0.42, low), abs(face.y)) * (1.0 - smoothstep(0.90, 0.96, abs(face.y)));
                        vec3 stone = laid(uWall, face, 10.0) * vec3(1.22, 1.16, 1.06);             // pale warm blocks
                        stone = mix(stone, laid(uRoof, face, 6.0) * vec3(0.80, 0.98, 1.35), sloped * (1.0 - low));  // blue slate up high
                        stone = mix(stone, laid(uRock, face, 12.0) * vec3(0.74, 0.77, 0.70), sloped * low);         // dark crag below
                        float broad = dot(diffuseColor.rgb, vec3(0.33));                           // the model's own shading, faintly
                        vec3 dressed = stone * (1.6 + 1.6 * smoothstep(0.02, 0.35, broad));
                        float moat = step(0.97, abs(face.y)) * step(0.8, vStone.y) * step(vStone.y, 2.6);
                        float ripple = sin(vStone.x * 0.9 + 2.0 * sin(vStone.z * 0.35)) * sin(vStone.z * 1.1 + 2.0 * sin(vStone.x * 0.27));
                        diffuseColor.rgb = mix(dressed, vec3(0.010, 0.040, 0.045) * (1.0 + 0.16 * ripple), moat);
                        stoneWet = moat;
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
