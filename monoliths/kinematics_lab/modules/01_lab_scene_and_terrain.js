// === [MODULE: 01_lab_scene_and_terrain.js] — Three.js Viewport, Terrain & Debug Vectors ===

const LabScene = {
    viewport: null,
    scene: null,
    camera: null,
    renderer: null,
    dirLight: null,
    terrainType: 'flat',
    terrainGeo: null,
    gridHelper: null,
    showVectors: true,
    camOrbit: { yaw: 0.65, pitch: 0.28, distance: 3.4, dragging: false, lastX: 0, lastY: 0, target: null },
    debug: {},

    sampleTerrainHeight(x, z) {
        let baseH = 0;
        if (LabScene.terrainType === 'ramp') {
            const rampZ = kClamp((z - 1.5) * 0.22, -1.2, 2.6);
            baseH = Math.max(0, rampZ) + Math.sin(x * 0.25) * 0.14;
        } else if (LabScene.terrainType === 'hills') {
            baseH = Math.sin(x * 0.42) * Math.cos(z * 0.38) * 0.48 + Math.sin((x + z) * 0.75) * 0.16;
        } else if (x >= -7.5 && x <= -3.8 && z >= -2.0 && z <= 4.0) {
            baseH = kClamp((z + 2.0) / 6.0, 0, 1) * 0.75;
        }
        if (Math.abs(x) <= 2.6 && z >= 4.2 && z <= 6.8) return Math.max(baseH, 2.65);
        return baseH;
    },

    sampleTerrainNormal(x, z) {
        if (Math.abs(x) <= 2.55 && z >= 4.25 && z <= 6.75) return new THREE.Vector3(0, 1, 0);
        const eps = 0.08;
        const hL = LabScene.sampleTerrainHeight(x - eps, z);
        const hR = LabScene.sampleTerrainHeight(x + eps, z);
        const hD = LabScene.sampleTerrainHeight(x, z - eps);
        const hU = LabScene.sampleTerrainHeight(x, z + eps);
        return new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
    },

    rebuildTerrainGeometry() {
        if (!this.terrainGeo) return;
        const posAttr = this.terrainGeo.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
            const x = posAttr.getX(i), z = posAttr.getZ(i);
            let h = 0;
            if (this.terrainType === 'ramp') h = Math.max(0, kClamp((z - 1.5) * 0.22, -1.2, 2.6)) + Math.sin(x * 0.25) * 0.14;
            else if (this.terrainType === 'hills') h = Math.sin(x * 0.42) * Math.cos(z * 0.38) * 0.48 + Math.sin((x + z) * 0.75) * 0.16;
            posAttr.setY(i, h);
        }
        posAttr.needsUpdate = true;
        this.terrainGeo.computeVertexNormals();
        if (this.gridHelper) this.gridHelper.visible = this.terrainType === 'flat';
        if (this.flankRamp) this.flankRamp.visible = this.terrainType === 'flat';
        if (this.dojoRings) this.dojoRings.visible = this.terrainType === 'flat';
    },

    createArenaTileTexture() {
        if (typeof document === 'undefined' || !THREE.CanvasTexture) return null;
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const ctx = c.getContext?.('2d');
        if (!ctx || typeof ctx.strokeRect !== 'function') return null;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 1600; i++) {
            const x = ((i * 73) % 512), y = ((i * 137) % 512);
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.045)';
            ctx.fillRect(x, y, 2, 2);
        }
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 2;
        ctx.strokeRect(2, 2, 252, 252); ctx.strokeRect(258, 2, 252, 252);
        ctx.strokeRect(2, 258, 252, 252); ctx.strokeRect(258, 258, 252, 252);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(20, 20);
        return tex;
    },

    init() {
        if (typeof THREE === 'undefined' || typeof document === 'undefined') return;
        const container = document.getElementById('canvas-container');
        if (!container) return;

        this.viewport = Viewport3DCore.create(THREE, container, {
            bgColor: 0x0f172a, fogDensity: 0.022, fov: 46, near: 0.1, far: 120, shadows: true
        });
        this.scene = this.viewport.scene;
        this.camera = this.viewport.camera;
        this.renderer = this.viewport.renderer;
        this.camOrbit.target = new THREE.Vector3(0, 0.95, 0);

        this.scene.add(new THREE.HemisphereLight(0xcbd5e1, 0x1e293b, 0.85));
        const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
        dirLight.position.set(8, 14, 9);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.set(2048, 2048);
        dirLight.shadow.camera.near = 1; dirLight.shadow.camera.far = 45;
        const dCam = 14;
        dirLight.shadow.camera.left = -dCam; dirLight.shadow.camera.right = dCam;
        dirLight.shadow.camera.top = dCam; dirLight.shadow.camera.bottom = -dCam;
        dirLight.shadow.bias = -0.0005;
        this.scene.add(dirLight, dirLight.target);
        this.dirLight = dirLight;

        const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
        rimLight.position.set(-7, 6, -8);
        this.scene.add(rimLight);

        this.terrainGeo = new THREE.PlaneGeometry(56, 56, 120, 120);
        this.terrainGeo.rotateX(-Math.PI / 2);
        const arenaMap = this.createArenaTileTexture();
        const terrainMesh = new THREE.Mesh(this.terrainGeo, new THREE.MeshStandardMaterial({
            color: arenaMap ? 0xffffff : 0x1e293b,
            map: arenaMap || null,
            roughness: 0.78,
            metalness: 0.16
        }));
        terrainMesh.receiveShadow = true;
        this.scene.add(terrainMesh);

        this.gridHelper = new THREE.GridHelper(56, 56, 0x334155, 0x1e293b);
        this.gridHelper.position.y = 0.005;
        this.scene.add(this.gridHelper);

        const dojoRings = new THREE.Group();
        const ringOuter = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.44, 64), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, side: THREE.DoubleSide }));
        ringOuter.rotation.x = -Math.PI / 2; ringOuter.position.y = 0.006;
        const ringInner = new THREE.Mesh(new THREE.RingGeometry(0.92, 0.96, 48), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide }));
        ringInner.rotation.x = -Math.PI / 2; ringInner.position.y = 0.006;
        dojoRings.add(ringOuter, ringInner);
        this.dojoRings = dojoRings;
        this.scene.add(dojoRings);
        this.rebuildTerrainGeometry();

        const wallGroup = new THREE.Group();
        const wallBlock = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.65, 2.6), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.12 }));
        wallBlock.position.set(0, 1.325, 5.5); wallBlock.castShadow = true; wallBlock.receiveShadow = true;
        const ledgeTrim = new THREE.Mesh(new THREE.BoxGeometry(5.26, 0.09, 2.66), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.25 }));
        ledgeTrim.position.set(0, 2.62, 5.5); ledgeTrim.castShadow = true; ledgeTrim.receiveShadow = true;
        const ledgeMarker = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.03, 0.14), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        ledgeMarker.position.set(0, 2.67, 4.22);
        wallGroup.add(wallBlock, ledgeTrim, ledgeMarker);
        this.scene.add(wallGroup);

        const flankRamp = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.12, 6.08), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 }));
        flankRamp.position.set(-5.65, 0.315, 1.0);
        flankRamp.rotation.x = -Math.atan2(0.75, 6.0);
        flankRamp.receiveShadow = true; flankRamp.castShadow = true;
        this.flankRamp = flankRamp;
        this.scene.add(flankRamp);

        const dbg = new THREE.Group();
        this.scene.add(dbg);
        const ringGeo = new THREE.RingGeometry(0.085, 0.115, 24);
        ringGeo.rotateX(-Math.PI / 2);
        const lRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
        const rRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
        const plumbGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, -1, 0)]);
        const plumbLine = new THREE.Line(plumbGeo, new THREE.LineBasicMaterial({ color: 0x34d399 }));
        const velArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0.05, 0), 0.6, 0x38bdf8, 0.14, 0.09);
        const lNormArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 0.35, 0x4ade80, 0.09, 0.06);
        const rNormArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 0.35, 0x4ade80, 0.09, 0.06);
        dbg.add(lRing, rRing, plumbLine, velArrow, lNormArrow, rNormArrow);
        this.debug = { group: dbg, lRing, rRing, plumbGeo, velArrow, lNormArrow, rNormArrow };
    }
};
