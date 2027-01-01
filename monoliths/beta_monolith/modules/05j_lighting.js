// The look of the light: one strong warm key that casts real shadows, cool dim fill,
// warm pools under every flame and a darkened frame. Kept here so it can be tuned in one place.
const Lighting = {
    KEY: { color: 0xffdcae, intensity: 2.5, offset: [86, 66, 50] },
    FILL: { ambient: 0.30, sky: 0x86a6dc, ground: 0x33241a, hemi: 0.68 },
    EXPOSURE: 1.2,
    // what the light becomes: full night, and the low red of dawn and dusk
    NIGHT: { key: 0x8fa6d6, power: 1.0, ambient: 0.24, hemi: 0.62, sky: 0x4a63a0, ground: 0x15141c, lamp: 15, pools: 0.6 },
    LOW_SUN: { key: 0xff9a55, power: 1.9 },
    REACH: 38,           // metres of real shadow around the player
    world: null, nextSweep: 0, clock: 0,

    // 1 in full day, 0 in full night, and how low the sun is in between
    hour() {
        if (typeof Opening !== 'undefined' && Opening.active) return { day: 1, low: 0, turn: 0 };    // the opening is lit by hand
        const h = (((GameState.clock || 0) % 24) + 24) % 24, ramp = (a, b, v) => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
        const day = ramp(5, 7.5, h) * (1 - ramp(18, 20.5, h));
        return { day, low: Math.min(1, 4 * day * (1 - day) + 0.35 * (1 - ramp(7.5, 9.5, h)) * day + 0.35 * ramp(16, 18, h) * day), turn: day > 0.02 ? (h - 12.75) / 7.75 : 0.35 };
    },
    byTheHour(sun) {
        const { day, low, turn } = this.hour(), N = this.NIGHT, mix = (a, b) => a + (b - a) * day, c = this.tint || (this.tint = [new THREE.Color(), new THREE.Color()]);
        const blend = (to, night, noon) => to.copy(c[0].setHex(night)).lerp(c[1].setHex(noon), day);
        blend(sun.color, N.key, this.KEY.color).lerp(c[0].setHex(this.LOW_SUN.key), low * 0.75);
        sun.intensity = mix(N.power, this.KEY.intensity) * (1 - low * 0.12);
        for (const n of this.fills) {
            if (n.isHemisphereLight) { n.intensity = mix(N.hemi, this.FILL.hemi); blend(n.color, N.sky, this.FILL.sky); blend(n.groundColor, N.ground, this.FILL.ground); }
            else n.intensity = mix(N.ambient, this.FILL.ambient);
        }
        this.hero.intensity = mix(N.lamp, 9);
        this.poolGlow = mix(N.pools, 0.34);
        this.dayNow = day;
        // the sun swings over from east to west; the shadows turn with it
        const a = turn * 0.6, o = this.KEY.offset;
        return [o[0] * Math.cos(a) - o[2] * Math.sin(a), o[1] * (1 - low * 0.22), o[0] * Math.sin(a) + o[2] * Math.cos(a)];
    },

    // after the frame is drawn: glow, unless the machine has been set to low detail
    finish(world) {
        if (this.glow && Graphics.get().glow) this.glow();
    },

    // keeps the contact shade under the player and lets metal and wet stone catch the sky
    dress(world, dt) {
        const at = world.playerMesh?.position;
        if (this.shade && at) this.shade.position.set(at.x, at.y + 0.06, at.z);
        this.glossWait = (this.glossWait || 0) - dt;
        if (!this.sky || this.glossWait > 0) return;
        this.glossWait = 2;
        CinematicLook.gloss(world.scene, this.sky);
        const stones = world.capitalPaveMat;
        if (stones && !stones.envMap) { stones.envMap = this.sky; stones.envMapIntensity = 0.8; stones.needsUpdate = true; }
    },

    install(world) {
        const { scene, renderer, sunLight: sun } = world;
        this.world = world;
        CinematicLook.installMist(THREE);
        CinematicLook.film(THREE, renderer, this.EXPOSURE);
        scene.traverse((n) => { [].concat(n.material || []).forEach((m) => { if (m.fog) m.needsUpdate = true; }); });
        if (!globalThis.DFE_LITE) {
            this.sky = CinematicLook.sky(THREE, renderer);
            this.glow = CinematicLook.glow(THREE, renderer);
        }
        this.shade = CinematicLook.contactShade(THREE, 0.7);
        this.shade.material.opacity = 0.75;
        scene.add(this.shade);
        this.fills = [];
        scene.traverse((n) => {
            if (n.isAmbientLight || n.isHemisphereLight) this.fills.push(n);
            if (n.isAmbientLight) n.intensity = this.FILL.ambient;
            if (n.isHemisphereLight) { n.intensity = this.FILL.hemi; n.color.setHex(this.FILL.sky); n.groundColor.setHex(this.FILL.ground); }
        });
        sun.color.setHex(this.KEY.color); sun.intensity = this.KEY.intensity;
        const s = sun.shadow, r = this.REACH;
        s.mapSize.set(2048, 2048);
        Object.assign(s.camera, { left: -r, right: r, top: r, bottom: -r, near: 20, far: 260 });
        s.camera.updateProjectionMatrix();
        s.bias = -0.0004; s.normalBias = 0.06;
        scene.add(sun.target);

        // the paving has its own shader, so its shadows are laid over it on a clear sheet
        this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.ShadowMaterial({ color: 0x02040a, opacity: 0.44, depthWrite: false }));
        this.sheet.rotation.x = -Math.PI / 2; this.sheet.receiveShadow = true; this.sheet.renderOrder = 1;
        this.sheet.userData.noShadowCast = true;
        scene.add(this.sheet);

        // a little warmth that travels with the player, so they never sink into the dark
        this.hero = new THREE.PointLight(0xffcf9a, 9, 9, 1.6);
        scene.add(this.hero);

        if (typeof document !== 'undefined' && !document.getElementById('df-vignette')) {
            const v = document.createElement('div');
            v.id = 'df-vignette';
            v.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 52%, rgba(0,0,0,0) 38%, rgba(4,6,12,0.34) 74%, rgba(2,3,8,0.68) 100%)';
            const holder = renderer.domElement.parentElement;
            if (holder) { if (getComputedStyle(holder).position === 'static') holder.style.position = 'relative'; holder.appendChild(v); }
        }
    },

    glowTexture() {
        if (this._glow) return this._glow;
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const g = c.getContext('2d'), fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(0.35, 'rgba(255,255,255,0.45)'); fade.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
        return (this._glow = new THREE.CanvasTexture(c));
    },

    // every torch and brazier throws a pool on the ground and a halo at the flame, however far off
    addFlames(parent, flames) {
        const map = this.glowTexture();
        const glow = (color, opacity) => ({ map, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(glow(0xff7a26, 0.34)), flames.length);
        const dummy = new THREE.Object3D();
        flames.forEach((f, i) => {
            dummy.position.set(f.x, 0.12, f.z); dummy.rotation.set(-Math.PI / 2, 0, 0); dummy.scale.set(8.5, 8.5, 1);
            dummy.updateMatrix(); pools.setMatrixAt(i, dummy.matrix);
        });
        pools.renderOrder = 2; pools.userData.noShadowCast = true; pools.name = 'flame_pools';
        parent.add(pools);
        // flames and their halos are flat pictures turned to the camera, all drawn in two passes
        this.halo = this.billboards(parent, flames, 'flame_halos', [1.7, 1.7], 0, `
            uniform sampler2D map;
            void main() {
                gl_FragColor = vec4(vec3(1.0, 0.35, 0.07), texture2D(map, vUv).a * 0.75 * flicker);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`);
        this.halo.uniforms.map = { value: map };
        this.fire = this.billboards(parent, flames, 'flame_fire', [0.62, 1.05], 0.3, `
            float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float noise(vec2 p) {
                vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
            }
            void main() {
                float t = time + vPhase;
                float n = noise(vec2(vUv.x * 4.0, vUv.y * 3.5 - t * 4.0)) * 0.65 + noise(vec2(vUv.x * 9.0, vUv.y * 8.0 - t * 7.0)) * 0.35;
                float x = vUv.x - 0.5 + (n - 0.5) * 0.45 * vUv.y;
                float width = 0.36 * sqrt(max(0.0, 1.0 - vUv.y)) * smoothstep(0.0, 0.22, vUv.y) + 0.001;
                float body = (1.0 - smoothstep(width * 0.35, width, abs(x))) * (1.0 - smoothstep(0.45, 0.95, vUv.y + (0.5 - n) * 0.8));
                float core = body * (1.0 - smoothstep(0.1, 0.55, vUv.y)) * (1.0 - smoothstep(0.0, width * 0.7, abs(x)));
                gl_FragColor = vec4(mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.8, 0.3), core), body * 0.95);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`);
        this.pools = pools;
    },

    // one quad per flame that always faces the camera; lift raises it above the fixing point
    billboards(parent, flames, name, [w, h], lift, fragment) {
        const quad = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
        geo.index = quad.index;
        geo.setAttribute('position', quad.getAttribute('position'));
        geo.setAttribute('uv', quad.getAttribute('uv'));
        geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(flames.flatMap((f) => [f.x, f.y + lift, f.z])), 3));
        geo.setAttribute('iPhase', new THREE.InstancedBufferAttribute(new Float32Array(flames.map((f, i) => (i * 7.31) % 19)), 1));
        geo.instanceCount = flames.length;
        const material = new THREE.ShaderMaterial({
            uniforms: { time: { value: 0 }, flicker: { value: 1 }, size: { value: new THREE.Vector2(w, h) } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: `
                attribute vec3 iPos; attribute float iPhase; uniform vec2 size; varying vec2 vUv; varying float vPhase;
                void main() {
                    vUv = uv; vPhase = iPhase;
                    vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
                    mv.xy += position.xy * size;
                    mv.z += 0.45;   // in front of the torch head, not buried in it
                    gl_Position = projectionMatrix * mv;
                }`,
            fragmentShader: 'uniform float time; uniform float flicker; varying vec2 vUv; varying float vPhase;\n' + fragment
        });
        const mesh = new THREE.Mesh(geo, material);
        mesh.name = name; mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.userData.noShadowCast = true;
        parent.add(mesh);
        return material;
    },

    // models arrive over time, so new ones are given their shadows as they appear
    // scenery: the things that only cast shadows if asked to; buildings and people always do
    SCENERY: /^(street_|dressing_|hill_ferns|old_growth|redwood|highway_|far_detail_|capital_(torches|braziers|market))/,
    scenery(n) { for (; n; n = n.parent) if (this.SCENERY.test(n.name)) return true; return false; },
    sweep() {
        const items = Graphics.get().itemShadows;
        this.world.scene.traverse((n) => {
            if (!n.isMesh || n.userData.noShadowCast || n.userData.isPlanarShadowProxy) return;
            const m = Array.isArray(n.material) ? n.material[0] : n.material;
            if (!m || m.transparent || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return;
            if (!n.geometry.boundingSphere) n.geometry.computeBoundingSphere();
            const flat = n.name === 'capital_paving' || n.geometry.boundingSphere.radius > 200;
            n.castShadow = !flat && (items || !this.scenery(n)); n.receiveShadow = true;
        });
    },

    update(world, dt) {
        this.dress(world, dt);
        if (typeof THREE === 'undefined' || !world.sunLight || !world.renderer) return;
        if (!this.world) this.install(world);
        this.clock += dt;
        const x = GameState.x, z = GameState.z, y = world.sampleGroundHeight ? world.sampleGroundHeight(x, z) : 0;
        const sun = world.sunLight, o = this.byTheHour(sun);
        const low = GameState.fxSettings?.qualityTier === 'low' || world._smBudget?.gradeName === 'low';   // chosen, or stepped down to
        sun.castShadow = !low; world.renderer.shadowMap.enabled = !low;
        sun.position.set(x + o[0], y + o[1], z + o[2]); sun.target.position.set(x, y, z);
        const paved = Math.hypot(x, z) < 180;    // the Capital lies flat; the wilds do not
        this.sheet.visible = paved && !low; this.sheet.position.set(x, 0.1, z);
        this.hero.position.set(x + 0.6, y + 3.0, z + 1.4);
        const flicker = 1 + Math.sin(this.clock * 11) * 0.06 + Math.sin(this.clock * 27) * 0.04;
        if (this.pools) this.pools.material.opacity = this.poolGlow * flicker;
        if (this.halo) this.halo.uniforms.flicker.value = flicker;
        if (this.fire) this.fire.uniforms.time.value = this.clock;
        if (this.clock >= this.nextSweep) { this.nextSweep = this.clock + 2; this.sweep(); }
    }
};
