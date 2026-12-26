// The look of the light: one strong warm key that casts real shadows, cool dim fill,
// warm pools under every flame and a darkened frame. Kept here so it can be tuned in one place.
const Lighting = {
    KEY: { color: 0xffdcae, intensity: 2.5, offset: [70, 95, 46] },
    FILL: { ambient: 0.30, sky: 0x86a6dc, ground: 0x33241a, hemi: 0.68 },
    EXPOSURE: 1.2,
    REACH: 38,           // metres of real shadow around the player
    world: null, flames: [], nextSweep: 0, clock: 0,

    install(world) {
        const { scene, renderer, sunLight: sun } = world;
        this.world = world;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = this.EXPOSURE;
        scene.traverse((n) => {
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
        const halo = new THREE.SpriteMaterial(glow(0xffa04a, 0.75));
        this.flames = flames.map((f) => {
            const s = new THREE.Sprite(halo);
            s.position.set(f.x, f.y, f.z); s.scale.setScalar(1.7);
            parent.add(s);
            return s;
        });
        this.pools = pools;
    },

    // models arrive over time, so new ones are given their shadows as they appear
    sweep() {
        this.world.scene.traverse((n) => {
            if (!n.isMesh || n.userData.noShadowCast || n.userData.isPlanarShadowProxy) return;
            const m = Array.isArray(n.material) ? n.material[0] : n.material;
            if (!m || m.transparent || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return;
            if (!n.geometry.boundingSphere) n.geometry.computeBoundingSphere();
            const flat = n.name === 'capital_paving' || n.geometry.boundingSphere.radius > 200;
            n.castShadow = !flat; n.receiveShadow = true;
        });
    },

    update(world, dt) {
        if (typeof THREE === 'undefined' || !world.sunLight || !world.renderer) return;
        if (!this.world) this.install(world);
        this.clock += dt;
        const x = GameState.x, z = GameState.z, y = world.sampleGroundHeight ? world.sampleGroundHeight(x, z) : 0;
        const sun = world.sunLight, o = this.KEY.offset;
        const low = GameState.fxSettings?.qualityTier === 'low' || world._smBudget?.gradeName === 'low';   // chosen, or stepped down to
        sun.castShadow = !low; world.renderer.shadowMap.enabled = !low;
        sun.position.set(x + o[0], y + o[1], z + o[2]); sun.target.position.set(x, y, z);
        const paved = Math.hypot(x, z) < 180;    // the Capital lies flat; the wilds do not
        this.sheet.visible = paved && !low; this.sheet.position.set(x, 0.1, z);
        this.hero.position.set(x + 0.6, y + 3.0, z + 1.4);
        const flicker = 1 + Math.sin(this.clock * 11) * 0.06 + Math.sin(this.clock * 27) * 0.04;
        if (this.pools) this.pools.material.opacity = 0.34 * flicker;
        if (this.flames[0]) this.flames[0].material.opacity = 0.75 * flicker;
        if (this.clock >= this.nextSweep) { this.nextSweep = this.clock + 2; this.sweep(); }
    }
};
