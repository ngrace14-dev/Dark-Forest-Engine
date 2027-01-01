// A faint glowing outline round the player, and a soft fill of the body wherever a roof,
// wall or trunk is in the way. Twins share the body's mesh and skeleton, so they move with it.
const PlayerOutline = {
    edgeMat: null, hiddenMat: null, size: { value: null },

    materials() {
        if (this.edgeMat) return;
        this.size.value = new THREE.Vector2(1280, 720);
        // Filled only where something nearer is already drawn (walls first, then this, then the body).
        this.hiddenMat = new THREE.MeshBasicMaterial({ color: 0x39413f, blending: THREE.AdditiveBlending, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false, toneMapped: false,
            // each point once, or every layer of him adds up to a white blaze over whoever he is fighting
            stencilWrite: true, stencilRef: 9, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
        const edge = new THREE.MeshBasicMaterial({ color: 0xe6dccb, side: THREE.BackSide, transparent: true, opacity: 0.42, depthWrite: false, fog: false, toneMapped: false,
            // only outside the body: without this the back faces of straps and plates speckle all over him
            stencilWrite: true, stencilRef: 7, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
        edge.onBeforeCompile = (shader) => {
            shader.uniforms.uView = this.size;
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nuniform vec2 uView;')
                .replace('#include <project_vertex>', `#include <project_vertex>
                    vec3 out3 = vec3(normal);
                    #ifdef USE_SKINNING
                        out3 = objectNormal;
                    #endif
                    vec2 away = (projectionMatrix * vec4(normalMatrix * out3, 0.0)).xy * uView;
                    gl_Position.xy += normalize(away + 1e-5) * 1.9 / uView * gl_Position.w;   // about 2 pixels wide`);
        };
        this.edgeMat = edge;
    },

    // the same points and skinning with far fewer faces: points in the same small box count as one
    rough(geo, size = 0.035) {
        if (geo.userData.rough) return geo.userData.rough;
        const pos = geo.getAttribute('position'), index = geo.index, count = index ? index.count : pos.count;
        if (count < 3000) return (geo.userData.rough = geo);
        const first = new Map(), stand = new Uint32Array(pos.count), out = [], seen = new Set();
        for (let i = 0; i < pos.count; i++) {
            const k = `${Math.floor(pos.getX(i) / size)},${Math.floor(pos.getY(i) / size)},${Math.floor(pos.getZ(i) / size)}`;
            if (!first.has(k)) first.set(k, i);
            stand[i] = first.get(k);
        }
        for (let i = 0; i < count; i += 3) {
            const [p, q, r] = [0, 1, 2].map((o) => stand[index ? index.getX(i + o) : i + o]);
            if (p === q || q === r || p === r) continue;
            const lo = Math.min(p, q, r), key = lo === p ? `${p},${q},${r}` : lo === q ? `${q},${r},${p}` : `${r},${p},${q}`;
            if (!seen.has(key)) { seen.add(key); out.push(p, q, r); }
        }
        const light = new THREE.BufferGeometry();
        for (const [n, a] of Object.entries(geo.attributes)) light.setAttribute(n, a);
        light.morphAttributes = geo.morphAttributes; light.morphTargetsRelative = geo.morphTargetsRelative; light.setIndex(out);
        return (geo.userData.rough = light);
    },

    twin(body, material, order) {
        let copy;
        if (body.isSkinnedMesh) { copy = new THREE.SkinnedMesh(this.rough(body.geometry), material); copy.bind(body.skeleton, body.bindMatrix); }
        else copy = new THREE.Mesh(this.rough(body.geometry), material);
        copy.renderOrder = order;
        copy.frustumCulled = false;
        copy.raycast = () => {};
        copy.userData.isOutline = true;
        body.add(copy);
        return copy;
    },

    // Models arrive late and armour changes, so look again now and then.
    sync(world) {
        this.frame = (this.frame || 0) + 1;
        const root = world.playerKinematics?.state?.glbTarget?.model;   // the body on screen, as the wardrobe finds it
        if (this.frame % 30 !== 1 || !root) return;
        this.materials();
        world.renderer?.getDrawingBufferSize(this.size.value);
        const bodies = [];
        root.traverse((o) => {
            const m = o.material;
            if (o.isMesh && !o.isInstancedMesh && !o.userData.isOutline && m && !Array.isArray(m) && !m.transparent && m.visible) bodies.push(o);
        });
        for (const body of bodies) {
            if (!body.userData.outline) {
                body.renderOrder = 11;
                Object.assign(body.material, { stencilWrite: true, stencilRef: 7, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
                body.userData.outline = [this.twin(body, this.hiddenMat, 10), this.twin(body, this.edgeMat, 12)];
            }
            for (const t of body.userData.outline) t.visible = GameState.camMode === 'ISO';
        }
    }
};
