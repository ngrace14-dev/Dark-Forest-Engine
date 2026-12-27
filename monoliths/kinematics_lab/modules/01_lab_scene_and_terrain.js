// === [MODULE: 01_lab_scene_and_terrain.js] — Three.js Viewport, Terrain & Debug Vectors ===

// Training gym: every block is sized in real metres and labelled, so moves can be judged against it.
// Orange = vault or climb, blue = doorway width, red = something to interact with.
const LAB_GYM = {
    wallZ: 10.0,   // near face of the climb wall
    // x, z = centre; halfW/halfD = half size; h = height; vault = hurdled when run at; climb = has a top you stand on
    blocks: [
        { x: 0, z: 3.4, halfW: 1.2, halfD: 0.40, h: 1.0, vault: true, label: '1 M' },
        { x: 0, z: 6.8, halfW: 1.2, halfD: 0.40, h: 1.0, vault: true, label: '1 M' },
        { x: 0, z: 11.3, halfW: 2.0, halfD: 1.3, h: 2.5, climb: true, label: '2,5 M' },
        { x: -6.0, z: 2.0, halfW: 0.6, halfD: 0.6, h: 0.5, label: '0,5 M' },
        { x: -6.0, z: 4.4, halfW: 0.6, halfD: 0.6, h: 1.0, label: '1 M' },
        { x: -6.0, z: 6.8, halfW: 0.6, halfD: 0.6, h: 1.5, label: '1,5 M' },
        { x: -6.0, z: 9.2, halfW: 0.6, halfD: 0.6, h: 2.0, label: '2 M' }
    ],
    doors: [{ x: 6.0, z: 3.0, width: 0.9 }, { x: 6.0, z: 6.5, width: 1.2 }, { x: 6.0, z: 10.0, width: 1.8 }]
};

const LabScene = {
    viewport: null,
    scene: null,
    camera: null,
    renderer: null,
    dirLight: null,
    terrainType: 'gym',
    terrainGeo: null,
    gridHelper: null,
    showVectors: true,
    camOrbit: { yaw: 0.65, pitch: 0.28, distance: 3.4, dragging: false, lastX: 0, lastY: 0, target: null },
    debug: {},

    sampleTerrainHeight(x, z) {
        if (LabScene.romanHighway?.state?.enabled) {
            return LabScene.romanHighway.sampleHeight(x, z);
        }
        if (LabScene.terrainType === 'gym') {
            // only the climb wall has a top to stand on; the other blocks are solid obstacles
            for (const b of LAB_GYM.blocks) if (b.climb && Math.abs(x - b.x) <= b.halfW && Math.abs(z - b.z) <= b.halfD) return b.h;
            return 0;
        }
        let baseH = 0;
        if (LabScene.terrainType === 'ramp') {
            const rampZ = kClamp((z - 1.5) * 0.22, -1.2, 2.6);
            baseH = Math.max(0, rampZ) + Math.sin(x * 0.25) * 0.14;
        } else if (LabScene.terrainType === 'hills') {
            baseH = Math.sin(x * 0.42) * Math.cos(z * 0.38) * 0.48 + Math.sin((x + z) * 0.75) * 0.16;
        } else if (x >= -7.5 && x <= -3.8 && z >= -2.0 && z <= 4.0) {
            baseH = kClamp((z + 2.0) / 6.0, 0, 1) * 0.75;
        }
        if (x >= 4.2 && x <= 10.2 && z >= -4.5 && z <= 4.5) baseH = Math.max(baseH, 1.05);
        else if (x >= 4.5 && x <= 6.9 && z > 4.5 && z <= 7.3) {
            const st = Math.min(6, Math.max(0, Math.floor((7.3 - z) / 0.40)));
            baseH = Math.max(baseH, (st + 1) * (1.05 / 7));
        } else if (x >= 7.3 && x <= 9.9 && z >= -7.5 && z < -4.5) {
            baseH = Math.max(baseH, kClamp((z + 7.5) / 3.0, 0, 1) * 1.05);
        }
        if (Math.abs(x) <= 2.6 && z >= 4.2 && z <= 6.8) return Math.max(baseH, 2.65);
        return baseH;
    },

    sampleTerrainNormal(x, z) {
        if (LabScene.terrainType === 'gym') return new THREE.Vector3(0, 1, 0);
        if (Math.abs(x) <= 2.55 && z >= 4.25 && z <= 6.75) return new THREE.Vector3(0, 1, 0);
        const eps = 0.08;
        const hC = LabScene.sampleTerrainHeight(x, z);
        const hL = LabScene.sampleTerrainHeight(x - eps, z);
        const hR = LabScene.sampleTerrainHeight(x + eps, z);
        const hD = LabScene.sampleTerrainHeight(x, z - eps);
        const hU = LabScene.sampleTerrainHeight(x, z + eps);
        const dL = Math.abs(hL - hC) > 0.12 ? 0 : (hC - hL);
        const dR = Math.abs(hR - hC) > 0.12 ? 0 : (hR - hC);
        const dD = Math.abs(hD - hC) > 0.12 ? 0 : (hC - hD);
        const dU = Math.abs(hU - hC) > 0.12 ? 0 : (hU - hC);
        const nx = -(dL + dR) / (2 * eps);
        const nz = -(dD + dU) / (2 * eps);
        return new THREE.Vector3(nx, 1, nz).normalize();
    },

    canStandAt(x, z, currentY) {
        const r = (typeof KINEMATICS_CONSTANTS !== 'undefined' ? KINEMATICS_CONSTANTS.CAPSULE_RADIUS : 0.22) * 0.72;
        const maxAllowed = currentY + (typeof KINEMATICS_CONSTANTS !== 'undefined' ? KINEMATICS_CONSTANTS.MAX_STEP_UP : 0.34);
        const pts = [[x, z], [x + r, z], [x - r, z], [x, z + r], [x, z - r]];
        for (let i = 0; i < pts.length; i++) {
            if (LabScene.sampleTerrainHeight(pts[i][0], pts[i][1]) > maxAllowed) return false;
            if (LabScene.terrainType === 'gym' && LabScene.gymSolids.some((b) => b.h > maxAllowed
                && Math.abs(pts[i][0] - b.x) < b.halfW && Math.abs(pts[i][1] - b.z) < b.halfD)) return false;
        }
        return true;
    },

    resolveMoveXZ(curX, curZ, nextX, nextZ, curY) {
        const nx = kClamp(nextX, -24, 24), nz = kClamp(nextZ, -24, 24);
        let outX = curX, outZ = curZ;
        if (LabScene.canStandAt(nx, curZ, curY)) outX = nx;
        if (LabScene.canStandAt(outX, nz, curY)) outZ = nz;
        return { x: outX, z: outZ };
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
        if (this._sceneReady) this.applyGym(this.terrainType === 'gym');
    },

    gymSolids: [],

    // A light grid panel with the height painted on it.
    gymTexture(colour, wm, hm, label) {
        const c = document.createElement('canvas');
        c.width = Math.round(wm * 128); c.height = Math.round(hm * 128);
        const g = c.getContext('2d');
        g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height);
        g.strokeStyle = 'rgba(255,255,255,0.28)';
        for (let v = 0, i = 0; v <= Math.max(c.width, c.height); v += 32, i++) {
            g.lineWidth = i % 4 === 0 ? 3 : 1;
            g.beginPath(); g.moveTo(v, 0); g.lineTo(v, c.height); g.moveTo(0, c.height - v); g.lineTo(c.width, c.height - v); g.stroke();
        }
        if (label) {
            g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.font = `bold ${Math.round(Math.min(c.height * 0.36, c.width * 0.22))}px sans-serif`;
            g.fillText(label, c.width / 2, c.height / 2);
        }
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace || t.colorSpace;
        t.anisotropy = 4;
        return t;
    },

    buildGym() {
        const group = new THREE.Group();
        group.name = 'lab_gym';
        const box = (x, y, z, w, h, d, colour, label) => {
            const mat = (fw, fh, text) => new THREE.MeshStandardMaterial({ map: this.gymTexture(colour, fw, fh, text), roughness: 0.85, metalness: 0 });
            const side = mat(d, h), front = mat(w, h, label);
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, mat(w, d), side, front, front]);
            m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
            group.add(m);
            return m;
        };
        const solids = [];
        for (const b of LAB_GYM.blocks) {
            box(b.x, b.h / 2, b.z, b.halfW * 2, b.h, b.halfD * 2, '#e0915f', b.label);
            if (!b.climb) solids.push(b);
        }
        for (const d of LAB_GYM.doors) {
            for (const s of [-1, 1]) {
                const x = d.x + s * (d.width / 2 + 0.15);
                box(x, 1.2, d.z, 0.3, 2.4, 0.3, '#3f6fd1');
                solids.push({ x, z: d.z, halfW: 0.15, halfD: 0.15, h: 2.4 });
            }
            box(d.x, 2.55, d.z, d.width + 0.6, 0.3, 0.3, '#3f6fd1', `${String(d.width).replace('.', ',')} M`);
        }
        // the running lane, and a red marker where the climb starts
        const flat = (x, z, w, d, colour) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: this.gymTexture(colour, w, d), roughness: 0.9 }));
            m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); m.receiveShadow = true;
            group.add(m);
        };
        flat(0, 4.0, 2.4, 12.0, '#c9c9d4');
        flat(0, LAB_GYM.wallZ - 1.05, 2.4, 0.3, '#cf4763');
        group.add(new THREE.HemisphereLight(0xffffff, 0x8d84b8, 1.25));
        this.gymSolids = solids;
        return group;
    },

    // Swaps the dojo scenery for the gym and back.
    applyGym(on) {
        if (!this.scene || typeof document === 'undefined') return;
        if (on && !this.gymGroup) { this.gymGroup = this.buildGym(); this.scene.add(this.gymGroup); }
        if (this.gymGroup) this.gymGroup.visible = on;
        if (on === Boolean(this._gymSaved)) return;
        if (on) {
            const keep = new Set([this.terrainMesh, this.debug?.group, this.mvrArcLine, this.gymGroup]);
            const hidden = this._dojoScenery.filter((o) => !o.isLight && !keep.has(o) && o.visible);
            const lamps = this._dojoScenery.filter((o) => o.isPointLight && o.visible);
            [...hidden, ...lamps].forEach((o) => { o.visible = false; });
            const floor = this.gymTexture('#a79fd0', 4, 4);
            floor.wrapS = floor.wrapT = THREE.RepeatWrapping; floor.repeat.set(14, 14);
            const mat = this.terrainMesh.material;
            this._gymSaved = {
                hidden: [...hidden, ...lamps], map: mat.map, background: this.scene.background, fog: this.scene.fog?.color.getHex(),
                density: this.scene.fog?.density, sky: this.alaskanSky, grass: this.envConfig?.grassEnabled
            };
            mat.map = floor; mat.metalness = 0; mat.needsUpdate = true;
            this.alaskanSky = null;
            // start behind the runner, looking down the course
            this.camOrbit.yaw = Math.PI; this.camOrbit.pitch = 0.24; this.camOrbit.distance = 4.6;
            // a low chase view that opens up as she picks up speed
            if (this.speedConfig) {
                this._gymSaved.lens = { baseFov: this.speedConfig.baseFov, maxBoostFov: this.speedConfig.maxBoostFov };
                Object.assign(this.speedConfig, { baseFov: 52, maxBoostFov: 32 });
            }
            if (this.envConfig) this.envConfig.grassEnabled = false;
            this.scene.background = new THREE.Color(0x9a90bd);
            if (this.scene.fog) { this.scene.fog.color.setHex(0x9a90bd); this.scene.fog.density = 0.006; }
        } else {
            const was = this._gymSaved;
            was.hidden.forEach((o) => { o.visible = true; });
            this.terrainMesh.material.map = was.map; this.terrainMesh.material.metalness = 0.16; this.terrainMesh.material.needsUpdate = true;
            this.scene.background = was.background;
            if (this.scene.fog) { this.scene.fog.color.setHex(was.fog); this.scene.fog.density = was.density; }
            this.alaskanSky = was.sky;
            if (this.envConfig) this.envConfig.grassEnabled = was.grass;
            if (was.lens) Object.assign(this.speedConfig, was.lens);
            this._gymSaved = null;
        }
    },

    drawFrame() {
        if (!this.renderer) return;
        if (this.shade) {
            const at = (typeof LabRig !== 'undefined' && LabRig.ctrl?.state?.pos) || { x: 0, z: 0 };
            this.shade.position.set(at.x, this.sampleTerrainHeight(at.x, at.z) + 0.02, at.z);
        }
        if (this.sky && (this.glossFrames = (this.glossFrames || 0) - 1) < 0) { this.glossFrames = 120; CinematicLook.gloss(this.scene, this.sky); }
        this.renderer.render(this.scene, this.camera);
        this.glow?.();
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

        CinematicLook.installMist(THREE, 0.08);   // a pale room: only a trace of mist
        this.viewport = Viewport3DCore.create(THREE, container, {
            bgColor: 0x02040a, fogDensity: 0.0085, fov: 46, near: 0.12, far: 2600, shadows: true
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
        // same look as the game: film colour, a low soft sun, glow, contact shade and gloss on metal
        CinematicLook.film(THREE, this.renderer, 0.82);
        dirLight.position.set(11, 9, 8);
        dirLight.shadow.radius = 4;
        this.sky = CinematicLook.sky(THREE, this.renderer);
        this.glow = CinematicLook.glow(THREE, this.renderer, 0.93, 0.35);   // only true highlights in a bright room
        this.shade = CinematicLook.contactShade(THREE, 0.8);
        this.scene.add(this.shade);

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
        this.terrainMesh = terrainMesh;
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
        const dojoWallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.12 });
        const dojoTrimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65, metalness: 0.25 });
        const wallBlock = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.65, 2.6), dojoWallMat);
        wallBlock.position.set(0, 1.325, 5.5); wallBlock.castShadow = true; wallBlock.receiveShadow = true;
        const ledgeTrim = new THREE.Mesh(new THREE.BoxGeometry(5.26, 0.09, 2.66), dojoTrimMat);
        ledgeTrim.position.set(0, 2.62, 5.5); ledgeTrim.castShadow = true; ledgeTrim.receiveShadow = true;
        const ledgeMarker = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.03, 0.14), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        ledgeMarker.position.set(0, 2.67, 4.22);
        wallGroup.add(wallBlock, ledgeTrim, ledgeMarker);
        this.wallGroup = wallGroup;
        this.scene.add(wallGroup);

        const tMat = new THREE.MeshStandardMaterial({ color: 0x737d8c, roughness: 0.78, metalness: 0.12 });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.68, metalness: 0.18 });
        const hurdleMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55, metalness: 0.22 });
        const terrace = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.05, 9.0), tMat);
        terrace.position.set(7.2, 0.525, 0); terrace.castShadow = true; terrace.receiveShadow = true;
        this.terraceMesh = terrace;
        this.scene.add(terrace);
        for (let si = 0; si < 7; si++) {
            const sh = (si + 1) * (1.05 / 7);
            const stM = new THREE.Mesh(new THREE.BoxGeometry(2.4, sh, 0.40), trimMat);
            stM.position.set(5.7, sh * 0.5, 7.3 - (si + 0.5) * 0.40); stM.castShadow = true; stM.receiveShadow = true;
            this.scene.add(stM);
        }
        const rampM = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, Math.hypot(3.0, 1.05)), trimMat);
        rampM.position.set(8.6, 0.445, -6.0); rampM.rotation.x = Math.atan2(1.05, 3.0);
        rampM.castShadow = true; rampM.receiveShadow = true; this.scene.add(rampM);
        this.vaultBarriers = [
            { x: 0.0, z: 3.4, halfW: 1.35, halfD: 0.22, h: 0.58 },
            { x: -3.2, z: -2.4, halfW: 1.35, halfD: 0.22, h: 0.58 }
        ];
        this.hurdleGroups = [];
        this.vaultBarriers.forEach((b) => {
            const hg = new THREE.Group();
            const bm = new THREE.Mesh(new THREE.BoxGeometry(b.halfW * 2, b.h, b.halfD * 2), hurdleMat);
            bm.position.set(b.x, b.h * 0.5, b.z); bm.castShadow = true; bm.receiveShadow = true;
            const cap = new THREE.Mesh(new THREE.BoxGeometry(b.halfW * 2 + 0.08, 0.08, b.halfD * 2 + 0.08), trimMat);
            cap.position.set(b.x, b.h + 0.02, b.z); cap.castShadow = true; cap.receiveShadow = true;
            hg.add(bm, cap);
            this.scene.add(hg);
            this.hurdleGroups.push(hg);
        });

        const toriiGroup = new THREE.Group();
        toriiGroup.position.set(0, 0, -9.5);
        const toriiRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, metalness: 0.12 });
        const toriiDark = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 });
        [-2.4, 2.4].forEach((px) => {
            const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.6, 16), toriiRed);
            pillar.position.set(px, 2.3, 0); pillar.castShadow = true;
            const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.45, 16), toriiDark);
            base.position.set(px, 0.225, 0);
            toriiGroup.add(pillar, base);
        });
        const kasagi = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.28, 0.48), toriiRed);
        kasagi.position.set(0, 4.55, 0); kasagi.castShadow = true;
        const kasagiCap = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.14, 0.56), toriiDark);
        kasagiCap.position.set(0, 4.74, 0);
        const nuki = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 0.26), toriiRed);
        nuki.position.set(0, 3.7, 0);
        toriiGroup.add(kasagi, kasagiCap, nuki);
        this.toriiGroup = toriiGroup;
        this.scene.add(toriiGroup);

        this.lanternLights = [];
        this.lanternGroups = [];
        const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
        const flameMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
        [[-4.2, -6.5], [4.2, -6.5], [-4.2, 6.5], [4.2, 6.5]].forEach(([lx, lz]) => {
            const lg = new THREE.Group();
            lg.position.set(lx, 0, lz);
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.2, 8), stoneMat); post.position.y = 0.6;
            const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), stoneMat); box.position.y = 1.38;
            const core = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), flameMat); core.position.y = 1.38;
            const roof = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.34, 4), stoneMat); roof.position.y = 1.74; roof.rotation.y = Math.PI / 4;
            lg.add(post, box, core, roof);
            const pt = new THREE.PointLight(0xf59e0b, 0.85, 9);
            pt.position.set(lx, 1.55, lz);
            this.scene.add(lg, pt);
            this.lanternLights.push(pt);
            this.lanternGroups.push(lg);
        });

        const emberCount = 55;
        const emberGeo = new THREE.BufferGeometry();
        const emberPos = new Float32Array(emberCount * 3);
        this.emberSpeeds = new Float32Array(emberCount);
        for (let i = 0; i < emberCount; i++) {
            emberPos[i * 3] = ((i * 37) % 18) - 9;
            emberPos[i * 3 + 1] = ((i * 19) % 42) * 0.1 + 0.2;
            emberPos[i * 3 + 2] = ((i * 53) % 18) - 9;
            this.emberSpeeds[i] = 0.25 + ((i * 13) % 10) * 0.045;
        }
        emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
        this.emberGeo = emberGeo;
        this.scene.add(new THREE.Points(emberGeo, new THREE.PointsMaterial({
            color: 0xfbbf24, size: 0.06, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending
        })));

        const flankRampMat = new THREE.MeshStandardMaterial({ color: 0x6b533b, roughness: 0.78 });
        this._dojoTexturedMats = { dojoWallMat, dojoTrimMat, tMat, trimMat, hurdleMat, toriiRed, toriiDark, stoneMat, flankRampMat };
        if (typeof AssetRegistry !== 'undefined' && AssetRegistry.loadBuildingTrimTexture && AssetRegistry.applyTriplanarTextureToMaterial) {
            const bindTri = (mat, key, scale = 0.48, mix = 0.82) => {
                AssetRegistry.loadBuildingTrimTexture(THREE, key, (tex) => {
                    if (tex) AssetRegistry.applyTriplanarTextureToMaterial(THREE, mat, tex, { scale, mix });
                });
            };
            bindTri(dojoWallMat, 'VILLAGE_WALL_4X4', 0.42, 0.84);
            bindTri(dojoTrimMat, 'VIADUCT_ASHLAR_ATLAS', 0.45, 0.80);
            bindTri(tMat, 'CRYPT_STAIRS_TRIM', 0.40, 0.84);
            bindTri(trimMat, 'VIADUCT_ASHLAR_ATLAS', 0.48, 0.82);
            bindTri(hurdleMat, 'PALISADE_STAKE_ATLAS', 0.52, 0.78);
            bindTri(toriiRed, 'WATCHPOST_TIMBER_ATLAS', 0.48, 0.62);
            bindTri(toriiDark, 'CRYPT_STAIRS_TRIM', 0.48, 0.78);
            bindTri(stoneMat, 'MAUSOLEUM_STELE_ATLAS', 0.55, 0.82);
            bindTri(flankRampMat, 'BOG_BOARDWALK_ATLAS', 0.45, 0.84);
        }
        const flankRamp = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.12, 6.08), flankRampMat || new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 }));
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

        this.envConfig = typeof WeatherAndGrassVfx !== 'undefined'
            ? { ...WeatherAndGrassVfx.DEFAULTS, grassEnabled: true }
            : { weatherMode: 'clear', weatherIntensity: 1.0, audioEnabled: false, explosionSize: 1.2, explosionBrightness: 1.5, explosionColor: '#ff7a1a', windStrength: 1.05, windSpeed: 1.15, windDirection: 45, windTurbulence: 1.0, windViz: false, grassLength: 1.05, grassWidth: 0.085, grassBend: 0.45, showTileGrid: false, grassEnabled: true };
        if (typeof WeatherAndGrassVfx !== 'undefined') {
            this.weatherAudio = WeatherAndGrassVfx.createWeatherAudioEngine();
            this.gpuGrass = WeatherAndGrassVfx.createGpuGrassField(THREE, this.scene, {
                gridDim: 5, tileSize: 9.0, bladesHighLOD: 1200, bladesLowLOD: 350, lodDistance: 28,
                sampleHeight: (x, z) => LabScene.sampleTerrainHeight(x, z),
                isBlockedTile: (cx, cz) => (Math.abs(cx) < 10 && Math.abs(cz) < 10)
            });
            this.weatherSystem = WeatherAndGrassVfx.createWeatherSystem(THREE, this.scene, {
                audio: this.weatherAudio,
                sampleHeight: (x, z) => LabScene.sampleTerrainHeight(x, z)
            });
            this.barrel = WeatherAndGrassVfx.createExplodingBarrel(THREE, this.scene, {
                x: -2.8, z: -3.2,
                audio: this.weatherAudio,
                sampleHeight: (x, z) => LabScene.sampleTerrainHeight(x, z)
            });
        }
        if (typeof ProceduralForestSystem !== 'undefined' && typeof ProceduralForestSystem.createRedwoodGroveSystem === 'function') {
            const studioTrees = [];
            for (let i = 0; i < 24; i++) {
                const ang = (i / 24) * Math.PI * 2 + 0.14;
                const rad = 16.5 + (i % 3) * 3.8;
                const tx = Math.cos(ang) * rad, tz = Math.sin(ang) * rad;
                studioTrees.push({
                    x: tx, y: LabScene.sampleTerrainHeight(tx, tz) - 0.1, z: tz,
                    scaleXZ: 0.58 + (i % 3) * 0.12, scaleY: 0.62 + (i % 4) * 0.10,
                    rotY: i * 1.1, phase: i * 0.6, tint: 0.90 + (i % 4) * 0.05
                });
            }
            this.redwoodGrove = ProceduralForestSystem.createRedwoodGroveSystem(THREE, this.scene, {
                gridDim: 2, tileSize: 28, trees: studioTrees, lodDist: 28, cullDist: 95
            });
        }
        this.u5Config = {
            target: 'dummy',
            hitboxes: false,
            impactFrame: false,
            mercyFrames: false,
            lowHealth: true,
            cracks: true,
            oreGlints: true,
            parryMode: 'off',
            bossMercy: true,
            windupTime: 1.0,
            punishTime: 1.4,
            hitboxScale: 0.75,
            coreCritDmg: 52,
            showTelegraphs: true,
            aiActive: true,
            levelUpJuice: true,
            pattern: ['SLAM', 'THROW', 'SWEEP', 'METEOR']
        };
        if (typeof GatheringAndHitboxVfx !== 'undefined') {
            this.u5Fx = GatheringAndHitboxVfx.createTransientFxManager(THREE, this.scene);
            this.u5Hitboxes = GatheringAndHitboxVfx.createHitboxDebugPair(THREE, this.scene);
            this.u5GolemRig = GatheringAndHitboxVfx.createLavaCoreGolemRig(THREE, this.scene);
            if (this.u5GolemRig?.root) {
                this.u5GolemRig.root.position.set(0, 0, -3.6);
                this.u5GolemRig.root.rotation.y = 0;
                this.u5GolemRig.root.visible = false;
            }
            this.u5CoverRocks = GatheringAndHitboxVfx.createBossCoverRocks(THREE, this.scene, { x: 0, z: -3.6 });
            this.u5CoverRocks.forEach(r => { r.mesh.visible = false; });
            this.u5CoverRock = this.u5CoverRocks[0]?.mesh || null;
            const beamGeo = new THREE.CylinderGeometry(0.18, 0.28, 3.2, 14, 1, true);
            beamGeo.rotateZ(Math.PI / 2);
            this.u5CoreBeam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
                color: 0xfbbf24, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
            }));
            this.u5CoreBeam.visible = false;
            this.u5ExitStones = [];
            for (let i = 0; i < 4; i++) {
                const st = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.52 - i * 0.04, 0.32, 0.24, 8),
                    new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x38bdf8, emissiveIntensity: 0.25, roughness: 0.75, flatShading: true })
                );
                st.position.set(2.4 + i * 1.1, -3.2, -3.8 - i * 0.45);
                this.scene.add(st);
                this.u5ExitStones.push({ mesh: st, startY: -3.2, targetY: 0.1 + i * 0.18, delay: i * 0.18 });
            }
            this.scene.add(this.u5CoreBeam);
        }
        this.mvrConfig = (typeof JumpPhysicsEngine !== 'undefined')
            ? { ...JumpPhysicsEngine.PRESETS.juicy, trails: true, arc: true, footIkEnabled: true }
            : { squashEnabled: true, squashAmount: 1.0, variableJump: true, jumpPower: 14.2, jumpCut: 0.45, hangTimeEnabled: true, baseGravity: 37.2, apexGravMult: 0.45, fallGravMult: 1.65, doubleJumpEnabled: true, maxAirJumps: 1, landJuiceEnabled: true, shakeAmount: 1.0, coyoteEnabled: true, coyoteFrames: 7, bufferEnabled: true, bufferFrames: 7, trails: true, arc: true, footIkEnabled: true };
        this.mvrArcPoints = [];
        this.mvrGhosts = [];
        const arcGeo = new THREE.BufferGeometry();
        arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(72 * 3), 3));
        arcGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72 * 3), 3));
        arcGeo.setDrawRange(0, 0);
        this.mvrArcLine = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }));
        this.mvrArcLine.frustumCulled = false;
        this.scene.add(this.mvrArcLine);
        this.speedConfig = { fov: true, lines: true, lag: true, props: true, sound: true, buffMult: 1.0, baseFov: 46, maxBoostFov: 20 };
        if (typeof SpeedSenseEngine !== 'undefined') {
            const slCanvas = typeof document !== 'undefined' ? document.getElementById('speedlines-canvas') : null;
            if (slCanvas && typeof window !== 'undefined') { slCanvas.width = window.innerWidth || 1280; slCanvas.height = window.innerHeight || 720; }
            this.speedLinesRenderer = slCanvas ? SpeedSenseEngine.createSpeedLinesRenderer(slCanvas) : null;
        }
        if (typeof GatheringAndHitboxVfx !== 'undefined' && GatheringAndHitboxVfx.createRuneCargoWagonMesh) {
            this.runeWagonMesh = GatheringAndHitboxVfx.createRuneCargoWagonMesh(THREE, { theme: 'siphon_cyan', scale: 0.65 });
            if (this.runeWagonMesh) {
                this.runeWagonMesh.position.set(-14, 0, -2.5);
                this.runeWagonMesh.rotation.y = Math.PI * 0.5;
                this.runeWagonMesh.visible = false;
                this.scene.add(this.runeWagonMesh);
            }
            this.runeWagonState = typeof SpeedSenseEngine !== 'undefined'
                ? SpeedSenseEngine.createRuneWagonState('lab_wagon_1', { name: 'Siphon-Resin Barge', x: -14, z: -2.5, speed: 3.2 })
                : null;
        }
        this.placementCfg = {
            enabled: false, selectedType: 'shack', rotation: 0,
            steps: { ghost: true, drop: true, dust: true, sound: true, neighbors: true }
        };
        if (typeof ProceduralPlacementEngine !== 'undefined') {
            this.outpostState = ProceduralPlacementEngine.createOutpostState();
        }
        if (typeof PlacementVfx !== 'undefined') {
            this.placementMgr = PlacementVfx.createPlacementEffectsManager(THREE, this.scene, {
                sampleHeight: (x, z) => LabScene.sampleTerrainHeight(x, z)
            });
            this.placementGhost = PlacementVfx.createGhostPreview(THREE, this.scene, 'shack', 2.35);
        }
        if (typeof CampgroundVfx !== 'undefined') {
            this.earthSys = CampgroundVfx.createEarthMagicSystem(THREE, {
                scene: this.scene,
                camera: this.camera,
                sampleHeight: (x, z) => LabScene.sampleTerrainHeight(x, z),
                screenFxLayer: typeof document !== 'undefined' ? document.getElementById('earth-screen-fx') : null,
                onShake: (tr) => { if (typeof LabRig !== 'undefined') LabRig.shakeIntensity = Math.max(LabRig.shakeIntensity || 0, tr * 0.4); },
                onHitStop: (sec) => { if (typeof LabRig !== 'undefined') LabRig.hitStopTimer = Math.max(LabRig.hitStopTimer || 0, sec); },
                onHit: ({ dmg, isCrit, knockup }) => {
                    if (typeof LabRig !== 'undefined' && LabRig.u5DummyHitFlash !== undefined) {
                        LabRig.u5DummyHitFlash = 0.16;
                        if (knockup && LabRig.u5DummyVel) LabRig.u5DummyVel.y = isCrit ? 8.5 : 5.5;
                        LabRig.u5ShowCallout?.(isCrit ? `🪨 ${dmg} CRIT!` : `🪨 ${dmg}`, 'rgba(180,83,9,0.94)');
                    }
                }
            });
            this.campfireSys = CampgroundVfx.createCampfireSystem(THREE, {
                scene: this.scene,
                position: { x: -11.5, y: this.sampleTerrainHeight(-11.5, -6.5), z: -6.5 }
            });
            this.waterSys = CampgroundVfx.createWaterJumpSystem(THREE, {
                scene: this.scene,
                center: { x: 12.5, y: 0.04, z: 7.5 },
                radius: 5.8
            });
        }
        this.weavePortalMeshes = new Map();
        this.grimoireState = { open: false, heldByPlayer: false, pedestalPos: { x: -6.8, z: -5.2 }, castTimer: 0 };
        if (typeof WeaveEngine !== 'undefined') {
            this.weaveState = WeaveEngine.createWeaveState({ tavernUnlocked: true, hasAncientTome: true });
        }
        if (typeof PlacementVfx !== 'undefined' && PlacementVfx.createGrimoireTomeMesh) {
            const gx = this.grimoireState.pedestalPos.x, gz = this.grimoireState.pedestalPos.z;
            const gy = this.sampleTerrainHeight(gx, gz);
            this.grimoireMesh = PlacementVfx.createGrimoireTomeMesh(THREE, { withPedestal: true, open: false, scale: 1.05 });
            if (this.grimoireMesh) {
                this.grimoireMesh.position.set(gx, gy, gz);
                this.grimoireMesh.rotation.y = Math.atan2(-gx, -gz);
                this.scene.add(this.grimoireMesh);
            }
            const beamGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
            this.grimoireBeamLine = new THREE.Line(beamGeo, new THREE.LineBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.72 }));
            this.grimoireBeamLine.visible = false;
            this.scene.add(this.grimoireBeamLine);
            if (this.weaveState && PlacementVfx.createWeavePortalMesh) {
                const px = -9.4, pz = -4.2, py = this.sampleTerrainHeight(px, pz);
                const seedPortal = WeaveEngine.spawnPlayerPortal(
                    this.weaveState, [], { tavernUnlocked: true, hasAncientTome: true },
                    { x: px, y: py, z: pz },
                    { type: 'PURPLE_POCKET', yaw: Math.atan2(-px, -pz), hasAncientTome: true }
                );
                if (seedPortal?.ok && seedPortal.portal) {
                    const pm = PlacementVfx.createWeavePortalMesh(THREE, seedPortal.portal);
                    pm.position.set(px, py, pz);
                    pm.rotation.y = seedPortal.portal.yaw || 0;
                    this.scene.add(pm);
                    this.weavePortalMeshes.set(seedPortal.portal.id, pm);
                }
            }
        }

        // System 1: 2D Illustrated Assets Projected onto 3D Convex Proxy Primitives (Box + Cylinder)
        this.isoProxyProps = [];
        if (typeof IsometricProxyVfx !== 'undefined') {
            const obelisk = IsometricProxyVfx.createIsometricProxyProp(THREE, {
                kind: 'runic_obelisk', shape: 'box', width: 1.35, height: 2.3, depth: 1.35
            });
            if (obelisk) { obelisk.position.set(-4.6, this.sampleTerrainHeight(-4.6, -4.4), -4.4); this.scene.add(obelisk); this.isoProxyProps.push(obelisk); }
            const brazier = IsometricProxyVfx.createIsometricProxyProp(THREE, {
                kind: 'hearth_brazier', shape: 'cylinder', width: 1.25, height: 1.55
            });
            if (brazier) { brazier.position.set(3.4, this.sampleTerrainHeight(3.4, -4.4), -4.4); this.scene.add(brazier); this.isoProxyProps.push(brazier); }
        }

        // System 2: Mesh-Flattened Custom Stylized Planar Shadows (Actors, Studio Objects & Grass Blades)
        this.envConfig.planarShadows = false;   // soft real shadows by default; the flat ones stay a toggle for slow machines
        if (typeof PlanarShadowVfx !== 'undefined') {
            this.planarShadows = PlanarShadowVfx.createPlanarShadowManager(THREE, this.scene, {
                sampleHeight: (x, z) => LabScene.sampleTerrainHeight(x, z),
                sampleNormal: (x, z) => LabScene.sampleTerrainNormal(x, z),
                opacity: 0.42
            });
            this.planarShadows.setLightFromDirectionalLight(this.dirLight);
            this.planarShadows.setEnabled(false);
            if (this.toriiGroup) this.planarShadows.registerStaticObject('torii_gate', this.toriiGroup);
            if (this.wallGroup) this.planarShadows.registerStaticObject('dojo_wall', this.wallGroup);
            if (this.terraceMesh) this.planarShadows.registerStaticObject('terrace', this.terraceMesh);
            if (this.flankRamp) this.planarShadows.registerStaticObject('flank_ramp', this.flankRamp);
            this.hurdleGroups?.forEach((hg, i) => this.planarShadows.registerStaticObject(`hurdle_${i}`, hg));
            this.lanternGroups?.forEach((lg, i) => this.planarShadows.registerStaticObject(`lantern_${i}`, lg));
            this.isoProxyProps.forEach((ip, i) => this.planarShadows.registerStaticObject(`iso_proxy_${i}`, ip));
            if (this.barrel?.group) this.planarShadows.registerStaticObject('barrel', this.barrel.group, { dynamic: true });
            if (this.grimoireMesh) this.planarShadows.registerStaticObject('grimoire', this.grimoireMesh, { dynamic: true });
            if (this.u5GolemRig?.root) this.planarShadows.registerActor('golem_boss', this.u5GolemRig.root);
            if (this.gpuGrass?.setPlanarShadows) this.gpuGrass.setPlanarShadows(true);
        }

        // System 3: Time-Encoded Render Target Ground Effects & Data-Driven Spatial Grid
        this.groundEffectTrailMode = 'off'; // 'off' | 'Surface.FrozenGround' | 'Surface.ScorchedAsh' | 'Surface.SiphonResin' | 'Surface.VoidRift'
        this._groundTrailAccum = 0;
        if (typeof GroundEffectEngine !== 'undefined' && typeof GroundEffectVfx !== 'undefined') {
            this.groundEffectSub = GroundEffectEngine.createGroundEffectSubsystem({
                cellSize: 0.60, gridWidth: 72, gridHeight: 72
            });
            this.groundEffectVfx = GroundEffectVfx.createGroundEffectRenderer(THREE, this.scene, this.groundEffectSub, {
                texSize: 256,
                sampleHeight: (x, z) => LabScene.sampleTerrainHeight(x, z)
            });
        }

        // Small Magic 1:1 Performance (quality.js + cull.js + budget.js), Wildflowers & Procedural Spell Suite
        if (typeof SmallMagicPerf !== 'undefined') {
            this.smQualityMode = 'auto';
            this.smView = SmallMagicPerf.createCullView(THREE);
            if (this.toriiGroup) SmallMagicPerf.freezeStaticObject(this.toriiGroup);
            if (this.wallGroup) SmallMagicPerf.freezeStaticObject(this.wallGroup);
            if (this.terraceMesh) SmallMagicPerf.freezeStaticObject(this.terraceMesh);
            if (this.flankRamp) SmallMagicPerf.freezeStaticObject(this.flankRamp);
            this.smBudget = SmallMagicPerf.createFrameBudget({
                initialGrade: 'high', auto: true,
                onLeafFiner: (f) => this.redwoodGrove?.setLeafFiner?.(f),
                onGradeStepDown: (q) => this.applySmallMagicQuality(q)
            });
        }
        if (typeof SmallMagicVfx !== 'undefined') {
            this.wildflowers = SmallMagicVfx.createProceduralWildflowers(THREE, this.scene, {
                count: 340, minRadius: 8.5, radius: 18,
                sampleHeight: (x, z) => LabScene.sampleTerrainHeight(x, z),
                isBlocked: (x, z) => (Math.abs(x) < 7.5 && Math.abs(z) < 7.5),
                aspectConfig: { hemisphere: 1, aspectStrength: 1.0 }
            });
            this.smallMagic = SmallMagicVfx.createSmallMagicSpells(THREE, this.scene, {
                sampleHeight: (x, z) => LabScene.sampleTerrainHeight(x, z),
                groundEffectSub: this.groundEffectSub,
                getGrassUniforms: () => this.gpuGrass?.uniforms,
                onShake: (s) => { if (typeof LabRig !== 'undefined') LabRig.shakeIntensity = Math.max(LabRig.shakeIntensity || 0, s * 0.42); }
            });
        }
        if (typeof AlaskanSkyVfx !== 'undefined') {
            this.alaskanSky = AlaskanSkyVfx.createAlaskanSkySystem(THREE, this.scene, { enabled: true });
        }
        if (typeof RomanHighwayVfx !== 'undefined') {
            this.romanHighway = RomanHighwayVfx.createRomanHighwayTreadmill(THREE, this.scene, { enabled: false });
        }
        this.textureShowcaseVisible = true;
        this.buildTextureShowcase(true);
        this._dojoScenery = [...this.scene.children];
        this._sceneReady = true;
        this.applyGym(this.terrainType === 'gym');
    },

    buildTextureShowcase(visible = true) {
        this.textureShowcaseVisible = Boolean(visible);
        if (!this.scene || typeof BlueprintLoader === 'undefined') return null;
        if (!this.textureShowcaseGroup) {
            this.textureShowcaseGroup = new THREE.Group();
            this.textureShowcaseGroup.name = 'studio_texture_showcase';
            this.scene.add(this.textureShowcaseGroup);
            try {
                const loader = new BlueprintLoader();
                const slots = [
                    { id: 'sunken_townhouse_facade', x: -12.5, z: -12.5, ry: 0.65, sc: 0.72 },
                    { id: 'spiral_stone_staircase', x: 12.5, z: -12.5, ry: -0.65, sc: 0.75 },
                    { id: 'domed_mausoleum_tomb', x: -14.5, z: 4.5, ry: 1.45, sc: 0.68 },
                    { id: 'aqueduct_pillar_arch', x: 14.5, z: -2.0, ry: -1.55, sc: 0.68 },
                    { id: 'dry_timber_barricade', x: -7.5, z: 11.5, ry: 0.25, sc: 1.05 },
                    { id: 'slime_inspection_walkway', x: 7.5, z: 11.5, ry: -0.35, sc: 0.85 },
                    { id: 'garrison_watchtower', x: -14.0, z: -4.0, ry: 1.25, sc: 0.62 }
                ];
                for (const s of slots) {
                    const m = loader.instantiate(s.id, { lod: 'TACTICAL' });
                    if (m) {
                        m.position.set(s.x, this.sampleTerrainHeight(s.x, s.z), s.z);
                        m.rotation.y = s.ry;
                        m.scale.setScalar(s.sc);
                        this.textureShowcaseGroup.add(m);
                        if (this.planarShadows) this.planarShadows.registerStaticObject(`showcase_${s.id}`, m);
                    }
                }
            } catch (_e) {}
        }
        this.textureShowcaseGroup.visible = this.textureShowcaseVisible;
        return this.textureShowcaseGroup;
    },

    remeshDojoAndShowcase(remeshCfg = {}) {
        if (typeof TextureRemesher === 'undefined') return { meshesRemeshed: 0, deltaTris: 0, totalTris: 0 };
        const enabled = remeshCfg.enabled !== false;
        const params = {
            maxPasses: remeshCfg.maxPasses ?? 1,
            detailThreshold: remeshCfg.detailThreshold ?? 0.08,
            displacementScale: remeshCfg.displacementScale ?? 0.025,
            minEdgeLength: remeshCfg.minEdgeLength ?? 0.14,
            maxVertices: 9000
        };
        let meshesRemeshed = 0, deltaTris = 0, totalTris = 0;
        const targets = [this.wallGroup, this.terraceMesh, this.toriiGroup, this.flankRamp, this.textureShowcaseGroup];
        for (const t of targets) {
            if (!t) continue;
            const r = TextureRemesher.remeshMeshToTexture(t, { enabled, params });
            meshesRemeshed += r.meshesRemeshed;
            deltaTris += r.deltaTris;
            totalTris += r.totalTris;
        }
        return { meshesRemeshed, deltaTris, totalTris };
    },

    setHighwayTreadmillEnabled(flag) {
        if (!this.romanHighway) return false;
        const on = this.romanHighway.setEnabled(flag);
        if (this.terrainMesh) this.terrainMesh.visible = !on;
        if (this.gridHelper) this.gridHelper.visible = !on && this.terrainType === 'flat';
        if (this.dojoRings) this.dojoRings.visible = !on && this.terrainType === 'flat';
        if (this.flankRamp) this.flankRamp.visible = !on && this.terrainType === 'flat';
        if (this.wallGroup) this.wallGroup.visible = !on;
        if (this.terraceMesh) this.terraceMesh.visible = !on;
        return on;
    },

    applySmallMagicQuality(qOrName, isAuto = false) {
        if (typeof SmallMagicPerf === 'undefined') return null;
        const q = typeof qOrName === 'string'
            ? (qOrName === 'auto' ? (this.smBudget?.setGrade('high', true) || SmallMagicPerf.gradeNamed('high')) : (this.smBudget?.setGrade(qOrName, isAuto) || SmallMagicPerf.gradeNamed(qOrName)))
            : qOrName;
        if (!q) return null;
        this.gpuGrass?.applyQuality?.(q);
        this.wildflowers?.applyQuality?.(q);
        this.redwoodGrove?.applyQuality?.(q);
        this.alaskanSky?.applyQuality?.(q);
        if (this.renderer?.setPixelRatio && typeof window !== 'undefined') {
            this.renderer.setPixelRatio(Math.min(q.ratio || 1.5, window.devicePixelRatio || 1) * (q.scale || 1));
        }
        return q;
    },

    setPlanarShadowsEnabled(flag) {
        const on = Boolean(flag);
        this.envConfig.planarShadows = on;
        if (this.planarShadows) {
            this.planarShadows.setEnabled(on);
            this.planarShadows.setBypassShadowMaps(this.renderer, this.dirLight, on);
        }
        if (this.gpuGrass?.setPlanarShadows) this.gpuGrass.setPlanarShadows(on);
        return on;
    },

    stepAtmosphere(dt) {
        const nowSec = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
        if (this.romanHighway?.state?.enabled) {
            const heroSpd = (this.romanHighway.state.syncHeroGait && typeof LabRig !== 'undefined' && LabRig.ctrl?.state?.vel)
                ? LabRig.ctrl.state.vel.length()
                : null;
            this.romanHighway.update(dt, heroSpd);
        }
        if (this.alaskanSky) {
            const skyOut = this.alaskanSky.update(dt, this.camera, this.camOrbit?.target);
            if (skyOut?.horizonColor && this.scene?.fog?.color) {
                this.scene.fog.color.copy(skyOut.horizonColor);
            }
        }
        if (this.lanternLights) {
            this.lanternLights.forEach((pt, idx) => { pt.intensity = 0.8 + Math.sin(nowSec * 6.5 + idx * 1.7) * 0.14; });
        }
        if (this.emberGeo && this.emberSpeeds) {
            const arr = this.emberGeo.attributes.position.array;
            for (let i = 0; i < this.emberSpeeds.length; i++) {
                arr[i * 3 + 1] += this.emberSpeeds[i] * dt;
                arr[i * 3] += Math.sin(nowSec + i) * 0.12 * dt;
                if (arr[i * 3 + 1] > 4.8) arr[i * 3 + 1] = 0.15;
            }
            this.emberGeo.attributes.position.needsUpdate = true;
        }
        const cfg = this.envConfig;
        if (typeof WeatherAndGrassVfx !== 'undefined' && cfg) {
            if (this.gpuGrass) {
                const gStats = this.gpuGrass.update(nowSec, this.camera, {
                    ...cfg, enabled: cfg.grassEnabled !== false,
                    fogColor: this.scene?.fog?.color, fogDensity: this.scene?.fog?.density
                });
                this._lastGrassStats = gStats;
            }
            if (this.weatherSystem) {
                const wOut = WeatherAndGrassVfx.stepWeatherSystem(THREE, this.weatherSystem, dt, nowSec, {
                    ...cfg, grassUniforms: this.gpuGrass?.uniforms,
                    centerX: this.camOrbit.target?.x || 0, centerZ: this.camOrbit.target?.z || 0
                });
                if (this.redwoodGrove) {
                    this.redwoodGrove.update(nowSec, this.camera, {
                        windSpeed: cfg.windSpeed ?? 1.15,
                        gustStrength: 0.65 * (wOut?.windBoost ?? 1.0) * (cfg.windStrength ?? 1.05),
                        frustumAndLod: true
                    });
                }
                const fl = typeof document !== 'undefined' ? document.getElementById('lightning-flash') : null;
                if (fl && wOut) fl.style.opacity = (wOut.lightningFlash * 0.45).toFixed(3);
                const hs = typeof document !== 'undefined' ? document.getElementById('heat-shimmer') : null;
                if (hs) hs.classList.toggle('hidden', !wOut?.heatActive);
            }
            if (this.barrel) {
                const bOut = WeatherAndGrassVfx.stepExplodingBarrel(THREE, this.barrel, dt, {
                    ...cfg, grassUniforms: this.gpuGrass?.uniforms
                });
                if (bOut.shakeKick > 0 && typeof LabRig !== 'undefined') {
                    LabRig.shakeIntensity = Math.max(LabRig.shakeIntensity || 0, bOut.shakeKick * 0.45);
                }
                const wrap = typeof document !== 'undefined' ? document.getElementById('canvas-container') : null;
                if (wrap) wrap.classList.toggle('impact-frame', Boolean(bOut.impactFrame));
            }
        }
        if (this.u5Fx) this.u5Fx.step(dt, this.camera, typeof LabRig !== 'undefined' ? LabRig.ctrl?.state?.pos : null);
        if (this.earthSys) this.earthSys.step(dt);
        if (this.campfireSys) {
            const pPos = typeof LabRig !== 'undefined' ? LabRig.ctrl?.state?.pos : null;
            this.campfireSys.step(dt, nowSec, pPos, this.gpuGrass);
        }
        if (this.waterSys) {
            this.waterSys.step(dt, nowSec);
            const pPos = typeof LabRig !== 'undefined' ? LabRig.ctrl?.state?.pos : null;
            if (pPos) {
                const inW = this.waterSys.isInWater(pPos.x, pPos.z) && pPos.y < 0.35;
                if (inW && !this._wasInPool) this.waterSys.triggerEntry(pPos.x, pPos.z, 7.5);
                if (!inW && this._wasInPool) this.waterSys.triggerBurstOut(pPos.x, pPos.z);
                this._wasInPool = inW;
                const uwEl = typeof document !== 'undefined' ? document.getElementById('underwater-overlay') : null;
                this.waterSys.setUnderwater(inW && pPos.y < -0.1, uwEl);
            }
        }
        if (this.placementMgr && this.outpostState) {
            for (const st of this.outpostState.structures) {
                if (st.dropAnim && typeof ProceduralPlacementEngine !== 'undefined') {
                    const step = ProceduralPlacementEngine.stepDropSpringAnimation(st.dropAnim, st.mesh.position.y, st.position.y, dt);
                    st.mesh.position.y = step.y;
                    st.mesh.scale.set(step.sxz, step.sy, step.sxz);
                    if (step.impactJustFired && typeof LabRig !== 'undefined') LabRig.onOutpostImpact?.(st);
                    if (step.done) { st.mesh.scale.set(1, 1, 1); st.dropAnim = null; }
                }
            }
            this.placementMgr.step(dt, nowSec, this.outpostState.structures);
            if (this.placementGhost && typeof PlacementVfx !== 'undefined' && typeof LabRig !== 'undefined' && LabRig.ctrl?.state) {
                const p = LabRig.ctrl.state.pos, yaw = LabRig.ctrl.state.yaw;
                const gx = p.x + Math.sin(yaw) * 4.8, gz = p.z + Math.cos(yaw) * 4.8;
                const gy = this.sampleTerrainHeight(gx, gz);
                const def = ProceduralPlacementEngine?.getStructureDef(this.placementCfg.selectedType);
                const chk = ProceduralPlacementEngine ? ProceduralPlacementEngine.validatePlacement({ x: gx, z: gz }, def?.radius || 2.2, { placedStructures: this.outpostState.structures }) : { valid: true };
                PlacementVfx.updateGhostPreview(THREE, this.placementGhost, {
                    visible: Boolean(this.placementCfg.enabled && this.placementCfg.steps.ghost),
                    pos: { x: gx, y: gy, z: gz },
                    rotation: this.placementCfg.rotation,
                    elapsed: nowSec,
                    valid: chk.valid
                });
            }
        }
        if (this.grimoireState && this.grimoireMesh && typeof PlacementVfx !== 'undefined') {
            const gs = this.grimoireState;
            if (gs.castTimer > 0) gs.castTimer = Math.max(0, gs.castTimer - dt);
            const pState = typeof LabRig !== 'undefined' ? LabRig.ctrl?.state : null;
            const pedX = gs.pedestalPos.x, pedZ = gs.pedestalPos.z;
            const pedY = this.sampleTerrainHeight(pedX, pedZ);
            if (gs.heldByPlayer && pState) {
                const pYaw = pState.yaw || 0;
                const rX = Math.cos(pYaw), rZ = -Math.sin(pYaw), fX = Math.sin(pYaw), fZ = Math.cos(pYaw);
                const bx = pState.pos.x + rX * 0.72 + fX * 0.42;
                const bz = pState.pos.z + rZ * 0.72 + fZ * 0.42;
                const by = this.sampleTerrainHeight(bx, bz) + 0.25;
                if (this.grimoireMesh.userData.pedestalGroup) this.grimoireMesh.userData.pedestalGroup.visible = false;
                this.grimoireMesh.position.set(bx, by, bz);
                this.grimoireMesh.rotation.y = pYaw + 0.35;
            } else {
                if (this.grimoireMesh.userData.pedestalGroup) this.grimoireMesh.userData.pedestalGroup.visible = true;
                this.grimoireMesh.position.set(pedX, pedY, pedZ);
                this.grimoireMesh.rotation.y = Math.atan2(-pedX, -pedZ);
            }
            const distToBook = pState ? Math.hypot(pState.pos.x - this.grimoireMesh.position.x, pState.pos.z - this.grimoireMesh.position.z) : 99;
            const hasActivePurple = Boolean(this.weaveState?.playerPortals?.some(p => p.active && p.type === 'PURPLE_POCKET'));
            const shouldOpen = Boolean(gs.open || gs.castTimer > 0 || (distToBook < 2.6 && (this.weaveState?.hasAncientTome !== false)) || (gs.heldByPlayer && hasActivePurple));
            PlacementVfx.updateGrimoireTomeMesh?.(this.grimoireMesh, {
                open: shouldOpen,
                held: gs.heldByPlayer,
                casting: gs.castTimer > 0,
                dt
            }, nowSec);

            let nearestPurple = null, bestD = 999;
            if (this.weaveState && this.weavePortalMeshes) {
                for (const p of this.weaveState.playerPortals) {
                    const m = this.weavePortalMeshes.get(p.id);
                    if (m) PlacementVfx.updateWeavePortalMesh?.(m, p, nowSec);
                    if (p.active && p.type === 'PURPLE_POCKET') {
                        const d = Math.hypot(p.x - this.grimoireMesh.position.x, p.z - this.grimoireMesh.position.z);
                        if (d < bestD) { bestD = d; nearestPurple = p; }
                    }
                }
            }
            if (this.grimoireBeamLine) {
                const showBeam = Boolean(nearestPurple && shouldOpen && bestD < 14);
                this.grimoireBeamLine.visible = showBeam;
                if (showBeam) {
                    const bookOrigin = new THREE.Vector3(
                        this.grimoireMesh.position.x,
                        this.grimoireMesh.position.y + (gs.heldByPlayer ? 0.36 : 1.48),
                        this.grimoireMesh.position.z
                    );
                    const portalTarget = new THREE.Vector3(nearestPurple.x, (nearestPurple.y || 0) + 1.85, nearestPurple.z);
                    this.grimoireBeamLine.geometry.setFromPoints([bookOrigin, portalTarget]);
                    this.grimoireBeamLine.material.opacity = 0.42 + Math.sin(nowSec * 6.0) * 0.25;
                }
            }
        }
        if (this.planarShadows) {
            const pPos = typeof LabRig !== 'undefined' ? LabRig.ctrl?.state?.pos : null;
            this.planarShadows.setGrassShadowTileCount(this._lastGrassStats?.planarShadowTiles || 0);
            this.planarShadows.update(pPos);
        }
        if (this.groundEffectVfx && this.groundEffectSub) {
            const pPos = typeof LabRig !== 'undefined' ? LabRig.ctrl?.state?.pos : null;
            if (pPos && this.groundEffectTrailMode && this.groundEffectTrailMode !== 'off') {
                this._groundTrailAccum += dt;
                if (this._groundTrailAccum >= 0.08) {
                    this._groundTrailAccum = 0;
                    this.groundEffectSub.applyGroundSurfaceStamp(pPos, 1.15, this.groundEffectTrailMode);
                }
            }
            this.groundEffectVfx.step(dt, this.camera);
        }
        if (this.smBudget) this.smBudget.frame(dt * 1000);
        if (this.smView && this.camera) this.smView.take(this.camera);
        if (this.gpuGrass?.setPush && typeof LabRig !== 'undefined' && LabRig.ctrl?.state?.pos) {
            const p = LabRig.ctrl.state.pos;
            this.gpuGrass.setPush(p.x, p.z, 1.35, 1.15);
        }
        if (this.wildflowers) this.wildflowers.update(nowSec);
        if (this.smallMagic) this.smallMagic.update(dt);
    }
};
