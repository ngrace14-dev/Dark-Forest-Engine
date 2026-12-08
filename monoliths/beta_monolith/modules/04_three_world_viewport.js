// === [MODULE: 04_three_world_viewport.js] — Offline Three.js Dual Camera (60deg OTS / 25deg Classic Isometric) & 3D World ===

const World3D = {
    scene: null, camera: null, renderer: null,
    playerMesh: null, seekerRing: null, crowMesh: null, orbMesh: null, shackleMesh: null,
    houseNodes: [], worldTreeMesh: null, epitaphMesh: null, aegisMesh: null, beaconMesh: null,
    sunLight: null, shiftGroup: null,

    init() {
        if (typeof THREE === 'undefined' || typeof document === 'undefined') return;
        const wrap = document.getElementById('viewport-wrap');
        if (!wrap) return;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x090b12);
        this.scene.fog = new THREE.FogExp2(0x090b12, 0.0042);

        this.camera = new THREE.PerspectiveCamera(25, window.innerWidth / Math.max(1, window.innerHeight), 0.5, 650);
        this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        wrap.innerHTML = '';
        wrap.appendChild(this.renderer.domElement);

        this.scene.add(new THREE.AmbientLight(0x8899bb, 0.55));
        this.sunLight = new THREE.DirectionalLight(0xffe8c2, 1.15);
        this.sunLight.position.set(80, 140, 90);
        this.scene.add(this.sunLight);

        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(520, 520, 48, 48),
            new THREE.MeshLambertMaterial({ color: 0x111720 })
        );
        ground.rotation.x = -Math.PI * 0.5;
        this.scene.add(ground);

        const grid = new THREE.GridHelper(480, 48, 0x22d3ee, 0x1a2232);
        grid.position.y = 0.05;
        grid.material.opacity = 0.22;
        grid.material.transparent = true;
        this.scene.add(grid);

        NOBLE_HOUSES_19.forEach(h => {
            const g = new THREE.Group();
            const mono = new THREE.Mesh(
                new THREE.CylinderGeometry(1.4, 2.0, h.id === 'aethel' ? 12 : 7, 6),
                new THREE.MeshPhongMaterial({ color: h.col, flatShading: true })
            );
            mono.position.y = h.id === 'aethel' ? 6 : 3.5;
            const dome = new THREE.Mesh(
                new THREE.SphereGeometry(h.id === 'aethel' ? 18 : 11, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
                new THREE.MeshBasicMaterial({ color: h.col, wireframe: true, transparent: true, opacity: 0.22 })
            );
            g.add(mono, dome);
            g.position.set(h.x, 0, h.z);
            this.scene.add(g);
            this.houseNodes.push({ house: h, group: g, mono, dome });
        });

        this.epitaphMesh = this.makeLandmark(SANCTUARIES.epitaph.x, SANCTUARIES.epitaph.z, 0xfbbf24, 9, 'OCT');
        this.aegisMesh = this.makeLandmark(SANCTUARIES.aegis_rest.x, SANCTUARIES.aegis_rest.z, 0x38bdf8, 8, 'CYL');
        this.beaconMesh = this.makeLandmark(SANCTUARIES.beacon_city.x, SANCTUARIES.beacon_city.z, 0xf43f5e, 10, 'ICO');

        const wt = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.2, 24, 7), new THREE.MeshLambertMaterial({ color: 0x3f2e21 }));
        trunk.position.y = 12;
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(12, 0), new THREE.MeshLambertMaterial({ color: 0x166534, flatShading: true }));
        crown.position.y = 26;
        wt.add(trunk, crown);
        wt.position.set(SANCTUARIES.world_tree.x, 0, SANCTUARIES.world_tree.z);
        this.scene.add(wt);
        this.worldTreeMesh = wt;

        this.shiftGroup = new THREE.Group();
        this.scene.add(this.shiftGroup);
        this.rebuildShiftFlora();

        const pGroup = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 0.7), new THREE.MeshPhongMaterial({ color: 0x3b2f63 }));
        body.position.y = 1.4;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), new THREE.MeshPhongMaterial({ color: 0xd6a37a }));
        head.position.y = 2.75;
        this.seekerRing = new THREE.Mesh(
            new THREE.RingGeometry(1.3, 1.65, 24),
            new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide })
        );
        this.seekerRing.rotation.x = -Math.PI * 0.5;
        this.seekerRing.position.y = 0.08;
        pGroup.add(body, head, this.seekerRing);
        this.scene.add(pGroup);
        this.playerMesh = pGroup;

        this.crowMesh = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.0, 4), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
        this.orbMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ color: 0xfbbf24, wireframe: true }));
        this.shackleMesh = new THREE.Mesh(new THREE.TorusKnotGeometry(1.2, 0.25, 32, 6), new THREE.MeshBasicMaterial({ color: 0x94a3b8, wireframe: true }));
        this.shackleMesh.position.set(38, 2.2, 38);
        this.geometerMesh = new THREE.Mesh(new THREE.OctahedronGeometry(2.8, 1), new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true }));
        this.geometerMesh.position.set(GeometerSystem.x, 4.5, GeometerSystem.z);
        this.geometerMesh.visible = false;
        this.scene.add(this.crowMesh, this.orbMesh, this.shackleMesh, this.geometerMesh);

        // Great Lake Sink + 4 Tectonic Watershed Vectors (Orphic Hydrology)
        const lake = new THREE.Mesh(
            new THREE.CircleGeometry(OrphicHydrology.greatLakeSink.radius, 28),
            new THREE.MeshBasicMaterial({ color: 0x0c4a6e, transparent: true, opacity: 0.72 })
        );
        lake.rotation.x = -Math.PI * 0.5;
        lake.position.set(OrphicHydrology.greatLakeSink.x, 0.08, OrphicHydrology.greatLakeSink.z);
        this.scene.add(lake);
        const riverMat = new THREE.LineBasicMaterial({ color: 0x0284c7 });
        OrphicHydrology.tectonicVectors.forEach(tv => {
            const g = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(tv.sx, 0.14, tv.sz),
                new THREE.Vector3(tv.dx, 0.14, tv.dz)
            ]);
            this.scene.add(new THREE.Line(g, riverMat));
        });

        // Physical Living World Nodes: NPCs, Quest Boards, Cages, Seed & Wandering Entropy Shade
        this.actorMeshes = {};
        if (typeof WorldNodesSystem !== 'undefined') {
            WorldNodesSystem.actors.forEach(a => {
                const col = a.role === 'MERCHANT' ? 0xfbbf24 : (a.role === 'GUARD' ? 0xef4444 : (a.role === 'CARAVAN' ? 0x38bdf8 : (a.role === 'EMISSARY' ? 0xf472b6 : (a.role === 'TAVERN' ? 0x34d399 : 0xc084fc))));
                const m = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 2.5, 6), new THREE.MeshPhongMaterial({ color: col, flatShading: true }));
                m.position.set(a.x, 1.25, a.z);
                this.scene.add(m);
                this.actorMeshes[a.id] = m;
            });
            WorldNodesSystem.questBoards.forEach(b => {
                const bm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 0.4), new THREE.MeshPhongMaterial({ color: 0xb45309, flatShading: true }));
                bm.position.set(b.x, 1.4, b.z);
                this.scene.add(bm);
            });
            WorldNodesSystem.cages.forEach(c => {
                const cm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.0, 2.8), new THREE.MeshBasicMaterial({ color: 0x94a3b8, wireframe: true }));
                cm.position.set(c.x, 1.5, c.z);
                this.scene.add(cm);
            });
        }
        this.seedMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
        if (typeof HeraldSeedLifecycle !== 'undefined') this.seedMesh.position.set(HeraldSeedLifecycle.seedNode.x, 1.2, HeraldSeedLifecycle.seedNode.z);
        this.entropyShadeMesh = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0x7e22ce, wireframe: true }));
        this.shiftWaveRing = new THREE.Mesh(
            new THREE.RingGeometry(0.96, 1.0, 48),
            new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
        );
        this.shiftWaveRing.rotation.x = -Math.PI * 0.5;
        this.shiftWaveRing.position.y = 0.25;
        this.shiftWaveRing.visible = false;
        this.scene.add(this.seedMesh, this.entropyShadeMesh, this.shiftWaveRing);

        if (typeof TomographicLayer3Shader !== 'undefined') {
            this.tomoStackMesh = TomographicLayer3Shader.createVolumetricStackMesh(48, 380, 34);
            if (this.tomoStackMesh) {
                this.tomoStackMesh.visible = false;
                this.scene.add(this.tomoStackMesh);
            }
        }
        this.threatMeshes = {};
        if (typeof HostileThreatsSystem !== 'undefined') {
            HostileThreatsSystem.threats.forEach(th => {
                const col = th.kind === 'HUNTSMAN' ? 0xfbbf24 : (th.kind === 'CONTRACT_HUNTER' ? 0xf97316 : 0xdc2626);
                const m = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.8, 5), new THREE.MeshPhongMaterial({ color: col, flatShading: true }));
                m.position.set(th.x, 1.4, th.z);
                m.visible = th.active;
                this.scene.add(m);
                this.threatMeshes[th.id] = m;
            });
        }
        this.floraMeshes = {};
        if (typeof FloraSystem !== 'undefined') {
            FloraSystem.nodes.forEach(fn => {
                const fm = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), new THREE.MeshPhongMaterial({ color: fn.color || 0x4ade80, emissive: fn.color || 0x4ade80, emissiveIntensity: 0.25 }));
                fm.position.set(fn.x, 0.9, fn.z);
                this.scene.add(fm);
                this.floraMeshes[fn.id] = fm;
            });
        }

        window.addEventListener('resize', () => {
            if (!this.camera || !this.renderer) return;
            this.camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    },

    makeLandmark(x, z, hex, h, kind) {
        const geom = kind === 'OCT' ? new THREE.OctahedronGeometry(3.2, 0) : (kind === 'ICO' ? new THREE.IcosahedronGeometry(3.5, 0) : new THREE.CylinderGeometry(2.2, 2.8, h, 8));
        const m = new THREE.Mesh(geom, new THREE.MeshPhongMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.22, flatShading: true }));
        m.position.set(x, h * 0.5 + 1.5, z);
        this.scene.add(m);
        return m;
    },

    rebuildShiftFlora() {
        if (!this.shiftGroup || typeof THREE === 'undefined') return;
        while (this.shiftGroup.children.length) this.shiftGroup.remove(this.shiftGroup.children[0]);
        const seed = GameState.shiftCount * 97 + 13;
        const mat = new THREE.MeshLambertMaterial({ color: 0x1e3a2f, flatShading: true });
        for (let i = 0; i < 64; i++) {
            const a = ((i * 137.5 + seed) % 360) * Math.PI / 180;
            const r = 24 + ((i * 29 + seed) % 155);
            const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 7.5, 5), mat);
            cone.position.set(Math.cos(a) * r, 3.75, Math.sin(a) * r);
            this.shiftGroup.add(cone);
        }
    },

    updateCameraAndScene(t) {
        if (!this.renderer || !this.camera || !this.playerMesh) return;
        this.playerMesh.position.set(GameState.x, 0, GameState.z);
        this.playerMesh.rotation.y = GameState.heading;
        this.seekerRing.visible = GameState.camMode === 'ISO';

        this.crowMesh.visible = GameState.crowAwakened;
        this.crowMesh.position.set(GameState.x + Math.cos(t * 2.2) * 2.6, 4.2 + Math.sin(t * 4) * 0.25, GameState.z + Math.sin(t * 2.2) * 2.6);
        this.orbMesh.visible = GameState.orbMarkActive;
        this.orbMesh.position.set(GameState.x - 1.6, 2.8 + Math.sin(t * 3) * 0.2, GameState.z - 1.2);
        this.shackleMesh.rotation.y = t * 0.8;
        if (this.geometerMesh) {
            const gv = GeometerSystem.getHostVisibleState();
            this.geometerMesh.visible = gv.visible;
            this.geometerMesh.rotation.y = t * 1.1;
        }
        if (this.customBindings) {
            for (const b of Object.values(this.customBindings)) {
                if (b.mixer) b.mixer.update(0.016);
                if (b.creatureUniforms) b.creatureUniforms.uTime.value = t;
            }
        }
        if (this.actorMeshes && typeof WorldNodesSystem !== 'undefined') {
            WorldNodesSystem.actors.forEach(a => {
                const m = this.actorMeshes[a.id];
                if (!m) return;
                if (a.carriedBy === 'player') {
                    m.position.set(GameState.x + 0.8, 2.6, GameState.z);
                    m.rotation.z = Math.PI * 0.5;
                } else if (a.isKO || a.bound) {
                    m.position.set(a.x, 0.55, a.z);
                    m.rotation.z = Math.PI * 0.5;
                } else {
                    m.position.set(a.x, 1.25, a.z);
                    m.rotation.z = 0;
                }
            });
        }
        if (this.entropyShadeMesh && typeof EntropyShadeSystem !== 'undefined') {
            this.entropyShadeMesh.position.set(EntropyShadeSystem.x, 3.0 + Math.sin(t * 3) * 0.4, EntropyShadeSystem.z);
            this.entropyShadeMesh.rotation.y = t * 1.4;
        }
        if (this.seedMesh && typeof HeraldSeedLifecycle !== 'undefined') {
            this.seedMesh.visible = !HeraldSeedLifecycle.seedNode.pickedUp && !HeraldSeedLifecycle.seedNode.planted;
            this.seedMesh.rotation.y = t * 2.0;
        }
        if (this.worldTreeMesh && this.worldTreeMesh.children[1]) {
            this.worldTreeMesh.children[1].material.color.setHex(GameState.heraldOfSeed ? 0x22c55e : 0x166534);
        }
        if (typeof RelativityTimeSystem !== 'undefined') {
            const flash = RelativityTimeSystem.visualShiftFlashTimer > 0;
            const bgHex = flash ? 0xe2e8f0 : (RelativityTimeSystem.inTimeDilation ? 0x1e293b : 0x090b12);
            this.scene.background.setHex(bgHex);
            this.scene.fog.color.setHex(bgHex);
        }
        if (this.shiftWaveRing && typeof ShiftWaveSystem !== 'undefined') {
            this.shiftWaveRing.visible = ShiftWaveSystem.active;
            if (ShiftWaveSystem.active) {
                const r = Math.max(1, ShiftWaveSystem.radius);
                this.shiftWaveRing.scale.set(r, r, 1);
            }
        }
        if (this.tomoStackMesh && typeof TomographicPipeline !== 'undefined') {
            this.tomoStackMesh.visible = TomographicPipeline.enabled;
            if (TomographicPipeline.enabled && this.tomoStackMesh.material?.uniforms) {
                const u = this.tomoStackMesh.material.uniforms;
                u.uTime.value = t;
                u.uClipMin.value = TomographicPipeline.clipMin;
                u.uClipMax.value = TomographicPipeline.clipMax;
                u.uShiftShear.value = ShiftWaveSystem?.active ? 1.0 : (RelativityTimeSystem?.visualShiftFlashTimer > 0 ? 0.65 : 0.05);
                u.uVoidTaint.value = MicroPhysicsAndVoid?.voidTaint || 0;
                u.uEntropyLevel.value = GeometerSystem?.entropyMultiplier || 1.0;
            }
        }
        if (this.threatMeshes && typeof HostileThreatsSystem !== 'undefined') {
            HostileThreatsSystem.threats.forEach(th => {
                const m = this.threatMeshes[th.id];
                if (!m) return;
                m.visible = th.active && !th.isKO;
                m.position.set(th.x, 1.4 + Math.sin(t * 4) * 0.15, th.z);
                m.rotation.y = t * 1.5;
            });
        }
        if (this.floraMeshes && typeof FloraSystem !== 'undefined') {
            FloraSystem.nodes.forEach(fn => {
                const fm = this.floraMeshes[fn.id];
                if (!fm) return;
                fm.visible = !fn.harvested;
                fm.position.set(fn.x, 0.9, fn.z);
                fm.rotation.y = t * 1.1;
            });
        }

        if (GameState.camMode === 'ISO') {
            if (this.camera.fov !== 25) { this.camera.fov = 25; this.camera.updateProjectionMatrix(); }
            this.camera.position.set(GameState.x + 42, 46, GameState.z + 42);
            this.camera.lookAt(GameState.x, 1.2, GameState.z);
        } else {
            if (this.camera.fov !== 60) { this.camera.fov = 60; this.camera.updateProjectionMatrix(); }
            const bx = GameState.x - Math.sin(GameState.heading) * 9.5;
            const bz = GameState.z - Math.cos(GameState.heading) * 9.5;
            this.camera.position.set(bx, 4.6, bz);
            this.camera.lookAt(GameState.x + Math.sin(GameState.heading) * 7, 2.0, GameState.z + Math.cos(GameState.heading) * 7);
        }
        this.renderer.render(this.scene, this.camera);
    },

    customBindings: {},

    async loadSlotFromRegistry(slotId = 'seeker_player') {
        if (typeof AssetRegistry === 'undefined' || typeof GLTFLoader === 'undefined' || !this.scene) {
            return { sourceType: 'PROCEDURAL_FALLBACK' };
        }
        const resolved = await AssetRegistry.resolveAssetSource(slotId);
        if (resolved.sourceType === 'PROCEDURAL_FALLBACK') return resolved;

        const applyGltf = (gltf) => {
            const ov = resolved.override || {};
            const tint = (typeof BLOODLINE_TINTS !== 'undefined' && BLOODLINE_TINTS[ov.bloodline]) || null;
            const bound = RigController.bindMeshyGlb(THREE, gltf, {
                chassis: ov.chassis || resolved.slot.chassis,
                scale: ov.scale || resolved.slot.defaultScale || 1.0,
                rotationYDeg: ov.rotationYDeg || 0,
                bloodlineTint: tint,
                titanStage: ov.titanStage || 1
            });
            if (this.customBindings[slotId]?.root) this.scene.remove(this.customBindings[slotId].root);
            this.customBindings[slotId] = bound;
            if (typeof TomographicLayer2GpuSlicer !== 'undefined') {
                this.customBindings[slotId].tomoSlices = TomographicLayer2GpuSlicer.captureDynamicSlices(bound.root, this.renderer, 16, 64);
            }
            if (slotId === 'seeker_player' && this.playerMesh) {
                while (this.playerMesh.children.length > 1) this.playerMesh.remove(this.playerMesh.children[0]);
                this.playerMesh.add(bound.root);
            } else {
                bound.root.position.set(GameState.x + 8, 0, GameState.z - 8);
                this.scene.add(bound.root);
            }
        };

        if (resolved.override?.buffer) {
            new GLTFLoader().parse(resolved.override.buffer.slice(0), '', applyGltf);
        } else if (resolved.url) {
            new GLTFLoader().load(resolved.url, applyGltf);
        }
        return resolved;
    },

    async hydrateAllRegistrySlots() {
        if (typeof ASSET_MANIFEST === 'undefined') return [];
        const results = [];
        for (const slotId of Object.keys(ASSET_MANIFEST)) {
            results.push(await this.loadSlotFromRegistry(slotId));
        }
        return results;
    }
};
