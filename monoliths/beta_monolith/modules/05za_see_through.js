// Anything standing between the camera and the player thins out, so the player is never lost behind a wall or roof.
const SeeThrough = {
    hero: { value: null },
    feet: { value: 0 },
    wait: 0,
    PEOPLE: /^(actor_|Character_|poi_actor|studio_|huntsman|Companion)/i,

    patch(material) {
        if (material.userData.seeThrough !== undefined) return;
        material.userData.seeThrough = false;
        if (!(material.isMeshStandardMaterial || material.isMeshLambertMaterial || material.isMeshPhongMaterial || material.isMeshBasicMaterial)) return;
        const before = material.onBeforeCompile, key = material.customProgramCacheKey();
        if (key === 'old_growth_cutaway') return;   // the trees already open up
        material.userData.seeThrough = true;
        material.onBeforeCompile = (shader, renderer) => {
            before.call(material, shader, renderer);
            shader.uniforms.uSeeHero = this.hero;
            shader.uniforms.uSeeFeet = this.feet;
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vSeeAt;')
                .replace('#include <project_vertex>', `#include <project_vertex>
                    {
                        vec4 seeAt = vec4(transformed, 1.0);
                        #ifdef USE_INSTANCING
                        seeAt = instanceMatrix * seeAt;
                        #endif
                        vSeeAt = (modelMatrix * seeAt).xyz;
                    }`);
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vSeeAt;\nuniform vec3 uSeeHero;\nuniform float uSeeFeet;')
                .replace('#include <color_fragment>', `#include <color_fragment>
                    diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 1.8, vSeeAt.y - uSeeFeet));`)
                .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
                    {
                        vec3 toHero = uSeeHero - cameraPosition;
                        float along = dot(vSeeAt - cameraPosition, toHero) / dot(toHero, toHero);
                        if (along > 0.0 && along < 0.975 && vSeeAt.y > uSeeFeet + 0.35) {
                            float off = length(vSeeAt - cameraPosition - toHero * along);
                            float thin = 0.82 * (1.0 - smoothstep(1.7, 3.0, off));
                            float speck = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
                            if (thin > speck) discard;
                        }
                    }`);
        };
        material.customProgramCacheKey = () => key + '|see_through';
        material.needsUpdate = true;
    },

    // new scenery arrives as the world loads, so the scene is looked over again now and then
    scan(world) {
        const visit = (node) => {
            // whatever can bite must never thin out: you have to see it coming
            if (node === world.playerMesh || node === world.seekerRing || node.userData.creature || node.userData.held || this.PEOPLE.test(node.name)) return;
            if (node.isMesh && !node.isSkinnedMesh && node.geometry) {
                if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
                const box = node.geometry.boundingBox;
                // floors and roads are left alone
                if (box && box.max.y - box.min.y > 0.8) [].concat(node.material).forEach((m) => m && this.patch(m));
            }
            node.children.forEach(visit);
        };
        visit(world.scene);
    },

    sync(world) {
        if (!world.scene || !world.playerMesh) return;
        if (!this.hero.value) this.hero.value = new THREE.Vector3();
        const at = world.playerMesh.position, flat = GameState.camMode !== 'ISO';
        this.feet.value = flat ? 1e6 : at.y;   // only the raised camera needs it
        this.hero.value.set(at.x, at.y + 1.0, at.z);
        if (this.wait-- > 0) return;
        this.wait = 90;
        this.scan(world);
    }
};
