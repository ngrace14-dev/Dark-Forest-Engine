// the paving painted for the King's Chain is the seamless one; the older strip setting means the same road
function kingsChainStone(choice) { return !choice || choice === 'runic_strip' ? 'runic_seamless' : choice; }

// === [MODULE: 04_three_world_viewport.js] — Offline Three.js Dual Camera (60deg OTS / 25deg Classic Isometric) & 3D World ===

const World3D = {
    scene: null, camera: null, renderer: null,
    playerMesh: null, seekerRing: null, crowMesh: null, orbMesh: null, shackleMesh: null,
    houseNodes: [], jobBoardMeshes: [], villageGroundMeshes: [], poiMarkers: [],
    worldTreeMesh: null, epitaphMesh: null, aegisMesh: null, beaconMesh: null,
    sunLight: null, shiftGroup: null,

    buildJobBoardMesh(board) {
        const grp = new THREE.Group();
        grp.name = `job_board_${board?.id || 'village'}`;

        const timberMat = new THREE.MeshLambertMaterial({ color: 0x6b4b34 });
        const slateMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
        const backingMat = new THREE.MeshLambertMaterial({ color: 0x855c3e });
        if (typeof AssetRegistry !== 'undefined' && AssetRegistry.loadBuildingTrimTexture && AssetRegistry.applyTriplanarTextureToMaterial) {
            AssetRegistry.loadBuildingTrimTexture(THREE, 'WATCHPOST_TIMBER_ATLAS', (tex) => {
                if (tex) {
                    AssetRegistry.applyTriplanarTextureToMaterial(THREE, timberMat, tex, { scale: 0.65, mix: 0.85 });
                    AssetRegistry.applyTriplanarTextureToMaterial(THREE, backingMat, tex, { scale: 0.65, mix: 0.80 });
                }
            });
            AssetRegistry.loadBuildingTrimTexture(THREE, 'VILLAGE_WALL_4X4', (tex) => {
                if (tex) AssetRegistry.applyTriplanarTextureToMaterial(THREE, slateMat, tex, { scale: 0.55, mix: 0.84 });
            });
        }
        const paperMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
        const sealMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
        const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 0.42), slateMat);
        sill.position.y = 0.07;
        grp.add(sill);

        [-0.72, 0.72].forEach(px => {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.25, 0.16), timberMat);
            post.position.set(px, 1.15, 0);
            grp.add(post);
        });

        const backing = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.08, 0.12), backingMat);
        backing.position.set(0, 1.42, 0);
        grp.add(backing);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.20, 0.62), slateMat);
        roof.position.set(0, 2.30, 0);
        grp.add(roof);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.12, 0.40), timberMat);
        cap.position.set(0, 2.43, 0);
        grp.add(cap);

        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.18), lanternMat);
        lantern.position.set(0, 2.08, 0.24);
        grp.add(lantern);

        const notes = [
            [-0.38, 1.60, 0.08], [0.05, 1.56, -0.06], [0.40, 1.58, 0.05], [-0.12, 1.18, -0.05]
        ];
        notes.forEach(([nx, ny, rot]) => {
            [0.075, -0.075].forEach(fz => {
                const page = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.36, 0.02), paperMat);
                page.position.set(nx, ny, fz);
                page.rotation.z = rot;
                grp.add(page);
                const seal = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.03), sealMat);
                seal.position.set(nx, ny + 0.11, fz + (fz > 0 ? 0.01 : -0.01));
                grp.add(seal);
            });
        });

        const ring = new THREE.Mesh(
            new THREE.RingGeometry(1.12, 1.30, 24),
            new THREE.MeshBasicMaterial({ color: 0xc9a45c, side: THREE.DoubleSide, transparent: true, opacity: 0.3 })
        );
        ring.rotation.x = -Math.PI * 0.5;
        ring.position.y = 0.04;
        grp.add(ring);
        return grp;
    },

    createFloatingExclamationMarker(opts = {}) {
        const color = opts.color ?? 0xc9a45c;
        const scale = (opts.scale ?? 1.0) * 0.6;
        const grp = new THREE.Group();
        grp.name = opts.name || 'poi_exclamation';

        const coreMat = new THREE.MeshBasicMaterial({ color });
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.07, 0.68, 6), coreMat);
        stem.position.y = 0.46;
        const dot = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), coreMat);
        dot.position.y = -0.06;

        const haloMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.32 });
        const halo = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 16), haloMat);
        halo.rotation.x = Math.PI * 0.5;
        halo.position.y = -0.22;

        const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.07 });
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.22, 1.6, 6), beamMat);
        beam.position.y = -0.75;

        grp.add(stem, dot, halo, beam);
        grp.scale.setScalar(scale);
        grp.userData = {
            coreMat, haloMat, beamMat,
            baseScale: scale,
            baseColor: color
        };
        return grp;
    },

    registerPoiMarker(opts) {
        const marker = this.createFloatingExclamationMarker(opts);
        marker.position.set(opts.x || 0, opts.baseY ?? 3.2, opts.z || 0);
        this.scene.add(marker);
        const entry = {
            mesh: marker,
            kind: opts.kind || 'GENERIC',
            ref: opts.ref || null,
            x: opts.x || 0,
            z: opts.z || 0,
            baseY: opts.baseY ?? 3.2,
            maxDist: opts.maxDist ?? 135,
            phase: opts.phase ?? (this.poiMarkers.length * 0.7)
        };
        this.poiMarkers.push(entry);
        return entry;
    },

    init() {
        if (typeof THREE === 'undefined' || typeof document === 'undefined') return;
        const wrap = document.getElementById('viewport-wrap');
        if (!wrap) return;

        if (typeof Viewport3DCore !== 'undefined') {
            this._viewport = Viewport3DCore.create(THREE, wrap, {
                bgColor: 0x090b12,
                fogDensity: 0.0014,
                fov: 25,
                near: 0.5,
                far: 2600,
                shadows: true
            });
            this.scene = this._viewport.scene;
            this.camera = this._viewport.camera;
            this.renderer = this._viewport.renderer;
            this._shadowFactory = this._viewport.shadows;
            this._attachContactShadow = (parent, scale = 1.0, roleRimColor = null) => this._shadowFactory.attach(parent, scale, roleRimColor);
        } else {
            this.scene = new THREE.Scene();
            this.scene.background = new THREE.Color(0x090b12);
            this.scene.fog = new THREE.FogExp2(0x090b12, 0.0014);
            this.camera = new THREE.PerspectiveCamera(25, window.innerWidth / Math.max(1, window.innerHeight), 0.5, 2600);
            this.renderer = new THREE.WebGLRenderer({ antialias: Graphics.get().edges, stencil: true, powerPreference: 'high-performance' });
            this.renderer.setSize(window.innerWidth, window.innerHeight);
            // turning a phone, or resizing a window, reshapes the picture
            const fit = () => {
                this.renderer.setSize(window.innerWidth, window.innerHeight);
                this.camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
                this.camera.updateProjectionMatrix();
            };
            // an iPhone reports its new shape a moment after it is turned, so measure again once it settles
            const refit = () => { fit(); for (const ms of [120, 450]) setTimeout(fit, ms); };
            window.addEventListener('resize', refit);
            window.addEventListener('orientationchange', refit);
            window.visualViewport?.addEventListener('resize', refit);
            this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            wrap.innerHTML = '';
            wrap.appendChild(this.renderer.domElement);
            this._attachContactShadow = () => {};
        }

        this.scene.add(new THREE.AmbientLight(0x8fa4c8, 0.52));
        this.scene.add(new THREE.HemisphereLight(0x9fb8de, 0x26211c, 0.68));
        this.sunLight = new THREE.DirectionalLight(0xffe8c2, 1.25);
        this.sunLight.position.set(180, 320, 210);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.width = 1024;
        this.sunLight.shadow.mapSize.height = 1024;
        this.scene.add(this.sunLight);
        this.procLoader = (typeof BlueprintLoader !== 'undefined') ? new BlueprintLoader() : null;

        // Sliding ground plane, basin grid, and biome horizon so WebGL float32 stays crisp across 36,000,000u
        const dunesMat = new THREE.MeshLambertMaterial({ color: 0x7c6844 });
        if (typeof AssetRegistry !== 'undefined' && AssetRegistry.loadRootTextureImage && AssetRegistry.sliceAtlasTileTexture && AssetRegistry.ROOT_TEXTURE_SHEETS) {
            AssetRegistry.loadRootTextureImage(AssetRegistry.ROOT_TEXTURE_SHEETS.TERRAIN_OZARK_4X4, (r) => {
                if (!r?.ok || !r.image) return;
                const dTex = AssetRegistry.sliceAtlasTileTexture(THREE, r.image, { cols: 4, rows: 4, col: 3, row: 3, tileSize: 256, repeat: 180, srgb: true });
                if (dTex) { dunesMat.map = dTex; dunesMat.color.setHex(0xb89b6a); dunesMat.needsUpdate = true; }
            });
        }
        const dunesPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(8000, 8000, 16, 16),
            dunesMat
        );
        dunesPlane.rotation.x = -Math.PI * 0.5;
        dunesPlane.position.y = -0.15;
        this.scene.add(dunesPlane);
        this.dunesPlane = dunesPlane;

        const forestMatFar = (typeof ProceduralForestSystem !== 'undefined')
            ? ProceduralForestSystem.createForestFloorMaterial(THREE, { repeat: 300, cacheKey: 'forest_floor_far_300' })
            : new THREE.MeshLambertMaterial({ color: 0x111720 });
        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(6000, 6000, 12, 12),
            forestMatFar
        );
        ground.rotation.x = -Math.PI * 0.5;
        ground.position.y = -0.02;
        ground.receiveShadow = true;
        this.scene.add(ground);
        this.groundPlane = ground;

        const layoutSlugMap = {
            aethel: 'capital_aethelgard',
            terminus: 'terminus_gate',
            thorn: 'thornvale',
            shadowfen: 'iron_retort',
            mire: 'mires_edge'
        };
        const layoutCfgs = (typeof EMBEDDED_SETTLEMENT_LAYOUTS !== 'undefined') ? (EMBEDDED_SETTLEMENT_LAYOUTS.settlements || {}) : {};

        this.isPointInSettlementPlaza = (wx, wz) => {
            if (typeof CHAINED_SETTLEMENTS_20 === 'undefined') return false;
            for (let i = 0; i < CHAINED_SETTLEMENTS_20.length; i++) {
                const s = CHAINED_SETTLEMENTS_20[i];
                const cfg = layoutCfgs[layoutSlugMap[s.id]];
                const dx = Math.abs(wx - s.x);
                const dz = Math.abs(wz - s.z);
                if (cfg) {
                    const R = cfg.perimeterRadius || 120;
                    if (cfg.mode === 'GRID') {
                        const halfSide = R * 1.32 * Math.SQRT1_2 + 2.0;
                        if (dx < halfSide && dz < halfSide) return true;
                    } else if (Math.hypot(dx, dz) < R + 2.0) {
                        return true;
                    }
                } else if (Math.hypot(dx, dz) < 54.0) {
                    return true;
                }
            }
            return false;
        };

        // groundOnly is for drawing the floor, which must stay under the road rather than copy its surface
        this.sampleGroundHeight = (wx, wz, groundOnly = false) => {
            const hwY = this._kingsChainHighway ? this._kingsChainHighway.sampleRoadSurfaceHeight(wx, wz) : 0;
            const risen = !groundOnly && typeof CapitalRise !== 'undefined' ? CapitalRise.height(wx, wz) : null;
            if (risen !== null) return risen;
            if (hwY > 0 && !groundOnly) return hwY;
            if (this.isPointInSettlementPlaza(wx, wz)) return 0;
            if (typeof ProceduralForestSystem === 'undefined') return 0;
            const biome = typeof RelativityTimeSystem !== 'undefined' ? RelativityTimeSystem.getBiome(wx, wz) : 'DARK_FOREST';
            const fRad = typeof WORLD_SCALE !== 'undefined' ? WORLD_SCALE.FOREST_RADIUS : 643600;
            const mWid = typeof WORLD_SCALE !== 'undefined' ? WORLD_SCALE.MOUNTAIN_WIDTH : 160900;
            // the King's Chain has a levelled bed: flat under the deck and verges, easing back into the hills
            let bed = 1;
            const chain = this._kingsChainHighway;
            if (chain) {
                const near = chain.findNearestSegment(wx, wz);
                if (near && near.along > near.seg.startPlazaR - 4) {
                    const t = Math.max(0, Math.min(1, (near.dist - chain.bedHalfWidth) / 10));
                    bed = t * t * (3 - 2 * t);
                    if (bed === 0) return 0;
                }
            }
            return bed * ProceduralForestSystem.getZoneTerrainHeight(wx, wz, biome, {
                seed: 1042 + (typeof GameState !== 'undefined' ? (GameState.shiftCount || 0) * 17 : 0),
                clearings: typeof CHAINED_SETTLEMENTS_20 !== 'undefined' ? CHAINED_SETTLEMENTS_20 : null,
                forestRadius: fRad,
                mountainWidth: mWid,
                greatLakeSink: typeof OrphicHydrology !== 'undefined' ? OrphicHydrology.greatLakeSink : null
            });
        };

        this.sampleSolidSupportHeight = (wx, wz, worldY = 0) => {
            const base = this.sampleGroundHeight ? this.sampleGroundHeight(wx, wz) : 0;
            if (typeof WallRunEngine !== 'undefined' && WallRunEngine.sampleSolidBuildingTopHeight) {
                const top = WallRunEngine.sampleSolidBuildingTopHeight(wx, wz, worldY, this.houseNodes || [], this.getExtraSolidObstacles?.() || []);
                if (top > base) return top;
            }
            return base;
        };

        if (typeof ProceduralForestSystem !== 'undefined') {
            this._biomeTerrainMats = ProceduralForestSystem.createBiomeTerrainMaterials(THREE, { repeat: 9 });
            const painted = typeof ForestFloor !== 'undefined' ? ForestFloor.material() : null;
            if (painted) {
                this._biomeTerrainMats = { ...this._biomeTerrainMats, forestMat: painted };
                this.groundPlane.material = painted;
            }
            const detailGeo = new THREE.PlaneGeometry(180, 180, 96, 96);
            detailGeo.rotateX(-Math.PI * 0.5);
            const detailCount = detailGeo.getAttribute('position').count;
            detailGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(detailCount * 3), 3));
            const detailFloor = new THREE.Mesh(detailGeo, this._biomeTerrainMats.forestMat);
            detailFloor.receiveShadow = true;
            detailFloor.position.y = 0.002;
            this.scene.add(detailFloor);
            this.forestDetailFloor = detailFloor;
            this._lastDetailSnap = null;
            this._tmpTerrainCol = new THREE.Color();
            this.getAspectConfig = () => {
                const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : {};
                return {
                    hemisphere: fx.aspectSouthHemi ? -1 : 1,
                    aspectStrength: fx.aspectStrength ?? 1.0,
                    debugAspectColors: Boolean(fx.aspectDebug)
                };
            };
            this.updateForestDetailFloor = (sx, sz, biomeNow = 'DARK_FOREST') => {
                if (!this.forestDetailFloor) return;
                if (this._biomeTerrainMats) {
                    this.forestDetailFloor.material = biomeNow === 'ENDLESS_DUNES'
                        ? this._biomeTerrainMats.desertMat
                        : (biomeNow === 'MOUNTAIN_RING' ? this._biomeTerrainMats.mountainMat : this._biomeTerrainMats.forestMat);
                }
                this.forestDetailFloor.position.set(sx, 0.002, sz);
                const pos = this.forestDetailFloor.geometry.getAttribute('position');
                for (let i = 0; i < pos.count; i++) {
                    const lx = pos.getX(i), lz = pos.getZ(i);
                    const wx = sx + lx, wz = sz + lz;
                    const edgeDist = Math.max(Math.abs(lx), Math.abs(lz));
                    const edgeFade = Math.max(0, Math.min(1, (88 - edgeDist) / 14));
                    pos.setY(i, this.sampleGroundHeight(wx, wz, true) * edgeFade);
                }
                pos.needsUpdate = true;
                this.forestDetailFloor.geometry.computeVertexNormals();
                const norm = this.forestDetailFloor.geometry.getAttribute('normal');
                const col = this.forestDetailFloor.geometry.getAttribute('color');
                const aspCfg = this.getAspectConfig();
                if (norm && col) {
                    for (let i = 0; i < pos.count; i++) {
                        ProceduralForestSystem.computeTerrainVertexColor(THREE, biomeNow, pos.getY(i), norm.getY(i), this._tmpTerrainCol, {
                            wx: sx + pos.getX(i), wz: sz + pos.getZ(i),
                            normal: { x: norm.getX(i), y: norm.getY(i), z: norm.getZ(i) },
                            aspectConfig: aspCfg
                        });
                        col.setXYZ(i, this._tmpTerrainCol.r, this._tmpTerrainCol.g, this._tmpTerrainCol.b);
                    }
                    col.needsUpdate = true;
                }
            };
            this.updateForestDetailFloor(0, 0, 'DARK_FOREST');

            const isBlockedGrass = (wx, wz) => {
                if (this.isPointInSettlementPlaza(wx, wz)) return true;
                const chain = this._kingsChainHighway;
                const near = chain?.findNearestSegment(wx, wz);
                if (near && near.dist < chain.bedHalfWidth && near.along > near.seg.startPlazaR) return true;
                if (typeof TileGrid5x5 !== 'undefined' && TileGrid5x5.isPointOnAnchoredRoad(wx, wz)) return true;
                return false;
            };
            this._isBlockedGrass = isBlockedGrass;   // the grass itself is Meadow's (05ze_meadow.js)
        }
        if (typeof WeatherAndGrassVfx !== 'undefined') {
            this._weatherAudio = WeatherAndGrassVfx.createWeatherAudioEngine();
            this._weatherSystem = WeatherAndGrassVfx.createWeatherSystem(THREE, this.scene, {
                audio: this._weatherAudio,
                sampleHeight: (wx, wz) => (this.sampleGroundHeight ? this.sampleGroundHeight(wx, wz) : 0)
            });
            this._tacticalBarrel = WeatherAndGrassVfx.createExplodingBarrel(THREE, this.scene, {
                x: 3.5, z: 36,
                audio: this._weatherAudio,
                sampleHeight: (wx, wz) => (this.sampleGroundHeight ? this.sampleGroundHeight(wx, wz) : 0)
            });
        }
        if (typeof ProceduralPlacementEngine !== 'undefined') {
            this._outpostState = ProceduralPlacementEngine.createOutpostState();
        }
        if (typeof CampgroundVfx !== 'undefined') {
            const cfx = -6.5, cfz = 22.0;
            this._campfireSys = CampgroundVfx.createCampfireSystem(THREE, {
                scene: this.scene,
                position: { x: cfx, y: this.sampleGroundHeight ? this.sampleGroundHeight(cfx, cfz) : 0, z: cfz }
            });
        }
        if (typeof PlacementVfx !== 'undefined') {
            this._placementMgr = PlacementVfx.createPlacementEffectsManager(THREE, this.scene, {
                sampleHeight: (wx, wz) => (this.sampleGroundHeight ? this.sampleGroundHeight(wx, wz) : 0)
            });
            this._placementGhost = PlacementVfx.createGhostPreview(THREE, this.scene, GameState.buildType || 'shack', 2.35);
        }

        const grid = new THREE.GridHelper(1600, 80, 0x22d3ee, 0x1a2232);
        grid.position.y = 0.012;
        grid.material.opacity = 0.14;
        grid.material.transparent = true;
        grid.visible = false;   // a measuring grid, not for players
        this.scene.add(grid);
        this.gridHelper = grid;

        // 100-Mile Mountain Ring sentinel peaks & North Gate Pass at Terminus
        const mtnGeom = new THREE.ConeGeometry(42, 110, 5);
        const mtnMat = new THREE.MeshLambertMaterial({ color: 0x5c6473, flatShading: true });
        if (typeof AssetRegistry !== 'undefined' && AssetRegistry.loadRootTextureImage && AssetRegistry.sliceAtlasTileTexture && AssetRegistry.applyTriplanarTextureToMaterial && AssetRegistry.ROOT_TEXTURE_SHEETS) {
            AssetRegistry.loadRootTextureImage(AssetRegistry.ROOT_TEXTURE_SHEETS.TERRAIN_OZARK_4X4, (r) => {
                if (!r?.ok || !r.image) return;
                const mTex = AssetRegistry.sliceAtlasTileTexture(THREE, r.image, { cols: 4, rows: 4, mosaic: [[0, 2], [1, 2], [2, 2], [3, 2]], tileSize: 512, repeat: 1, srgb: true });
                if (mTex) AssetRegistry.applyTriplanarTextureToMaterial(THREE, mtnMat, mTex, { scale: 0.045, mix: 0.85 });
            });
        }
        const mtnInst = new THREE.InstancedMesh(mtnGeom, mtnMat, 240);
        const mtnDummy = new THREE.Object3D();
        let mIdx = 0;
        for (let i = 0; i < 240; i++) {
            const ang = (i / 240) * Math.PI * 2 + ((i % 3) * 0.015);
            const band = (i % 5) / 4;
            const rad = WORLD_SCALE.FOREST_RADIUS + 45 + band * (WORLD_SCALE.MOUNTAIN_WIDTH - 90);
            const mx = Math.cos(ang) * rad;
            const mz = Math.sin(ang) * rad;
            const inTerminusPass = (mz < -(WORLD_SCALE.FOREST_RADIUS - 60) && Math.abs(mx) < 120);
            const hScale = inTerminusPass ? 0.01 : (0.75 + ((i * 37) % 100) / 80);
            mtnDummy.position.set(mx, 55 * hScale - 2, mz);
            mtnDummy.scale.set(1.0 + (i % 3) * 0.35, hScale, 1.0 + ((i + 1) % 3) * 0.35);
            mtnDummy.rotation.y = i * 1.1;
            mtnDummy.updateMatrix();
            mtnInst.setMatrixAt(mIdx++, mtnDummy.matrix);
        }
        mtnInst.instanceMatrix.needsUpdate = true;
        this.scene.add(mtnInst);

        // Single Non-Branching King's Chain Road (Tiled Wet Cobblestone Carriageway + Flanking Flagstone Sidewalks)
        this.highwayCobbleMat = (typeof ProceduralSurfaceManager !== 'undefined')
            ? ProceduralSurfaceManager.createWetCobbleMaterial(THREE, {
                useLocalXZ: false, tileScale: 1.0, bumpStrength: 1.35, cacheKey: 'highway_cobble_v1'
            })
            : new THREE.MeshLambertMaterial({ color: 0x3b352d });
        this.sidewalkMat = (typeof ProceduralSurfaceManager !== 'undefined')
            ? ProceduralSurfaceManager.createSidewalkMaterial(THREE, {
                useLocalXZ: true, localTileScale: 0.25, bumpStrength: 1.05, cacheKey: 'ashlar_sidewalk_wall_world_v1'
            })
            : new THREE.MeshLambertMaterial({ color: 0x5c6472 });
        this.capitalCobbleMat = (typeof ProceduralSurfaceManager !== 'undefined')
            ? ProceduralSurfaceManager.createWetCobbleMaterial(THREE, {
                useLocalXZ: true,
                localTileScale: 0.24,
                bumpStrength: 1.35,
                cacheKey: 'capital_cobble_ground_v1',
                atlasSheet: 'VILLAGE_WALL_4X4',
                atlasMosaic: [[0, 0], [1, 0], [2, 0], [3, 0]]
            })
            : new THREE.MeshLambertMaterial({ color: 0x3a404a });
        this.capitalSidewalkMat = (typeof ProceduralSurfaceManager !== 'undefined')
            ? ProceduralSurfaceManager.createSidewalkMaterial(THREE, {
                useLocalXZ: true,
                localTileScale: 0.25,
                bumpStrength: 1.05,
                cacheKey: 'capital_ashlar_sidewalk_v1',
                atlasSheet: 'VIADUCT_ASHLAR_ATLAS',
                atlasCols: 2,
                atlasRows: 2,
                atlasMosaic: [[0, 0], [1, 0], [0, 1], [1, 1]]
            })
            : new THREE.MeshLambertMaterial({ color: 0x6b7280 });
        this.highwaySidewalkMat = (typeof ProceduralSurfaceManager !== 'undefined')
            ? ProceduralSurfaceManager.createSidewalkMaterial(THREE, {
                useLocalXZ: false, tileScale: 1.0, bumpStrength: 1.05, cacheKey: 'highway_sidewalk_v1'
            })
            : new THREE.MeshLambertMaterial({ color: 0x5c6472 });

        const scalePlaneUvs = (geo, uMul, vMul) => {
            const uv = geo.getAttribute('uv');
            if (!uv) return geo;
            for (let k = 0; k < uv.count; k++) {
                uv.setXY(k, uv.getX(k) * uMul, uv.getY(k) * vMul);
            }
            uv.needsUpdate = true;
            return geo;
        };

        const chainWithRadii = CHAINED_SETTLEMENTS_20.map((s) => {
            const slug = layoutSlugMap[s.id];
            const cfg = slug ? layoutCfgs[slug] : null;
            return {
                ...s,
                perimeterRadius: cfg?.perimeterRadius || 52,
                plazaRadius: cfg?.plazaRadius || 15
            };
        });
        const chainPoints = chainWithRadii.map(s => new THREE.Vector3(s.x, 0.14, s.z));
        if (typeof RomanHighwayVfx !== 'undefined') {
            this._kingsChainHighway = RomanHighwayVfx.createBetaKingsChainHighway(THREE, this.scene, chainWithRadii, {
                // the Capital has its own streets, so the King's Chain begins at its wall
                // begins just under the edge of the city paving, which is square while the road leaves at a slant
                getSettlementPlazaRadius: (s) => (s.perimeterRadius > 200 ? s.perimeterRadius - 16 : s.plazaRadius),
                rampLength: 12.0,
                stoneType: kingsChainStone(typeof GameState !== 'undefined' && GameState.fxSettings?.highwayStoneType)
            });
            this._lastDetailSnap = null;    // reshape the ground now the road bed is known
            this._lastGrassBiome = null;
        } else {
            for (let i = 0; i < chainPoints.length - 1; i++) {
                const a = chainPoints[i], b = chainPoints[i + 1];
                const dist = a.distanceTo(b);
                const roadGrp = new THREE.Group();
                roadGrp.position.set((a.x + b.x) * 0.5, 0, (a.z + b.z) * 0.5);
                roadGrp.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);

                const mainGeo = scalePlaneUvs(new THREE.PlaneGeometry(19.2, dist), 4.0, Math.max(1, dist * 0.25));
                mainGeo.rotateX(-Math.PI * 0.5);
                const roadSeg = new THREE.Mesh(mainGeo, this.highwayCobbleMat);
                roadSeg.position.y = 0.012;
                roadSeg.receiveShadow = true;

                const swGeoL = scalePlaneUvs(new THREE.PlaneGeometry(2.2, dist), 0.55, Math.max(1, dist * 0.25));
                swGeoL.rotateX(-Math.PI * 0.5);
                const swGeoR = scalePlaneUvs(new THREE.PlaneGeometry(2.2, dist), 0.55, Math.max(1, dist * 0.25));
                swGeoR.rotateX(-Math.PI * 0.5);
                const swL = new THREE.Mesh(swGeoL, this.highwaySidewalkMat);
                swL.position.set(-11.0, 0.032, 0);
                swL.receiveShadow = true;
                const swR = new THREE.Mesh(swGeoR, this.highwaySidewalkMat);
                swR.position.set(11.0, 0.032, 0);
                swR.receiveShadow = true;

                roadGrp.add(roadSeg, swL, swR);
                this.scene.add(roadGrp);
            }
        }
        const chainLineGeom = new THREE.BufferGeometry().setFromPoints(chainPoints.map(p => new THREE.Vector3(p.x, 0.35, p.z)));
        const chainLine = new THREE.Line(chainLineGeom, new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.72 }));
        chainLine.visible = false;   // a route overlay used while building the map
        this.scene.add(chainLine);

        // Populate all 20 Public Surface Settlements with 50-100x InstancedMesh Layouts & ARCH_PALETTE Blueprints
        const protoClusterIds = ['timber_apothecary', 'sunken_townhouse_facade', 'blacksmith_forge_smelter', 'plague_infirmary'];
        const protoCache = {};
        const getProto = (id, lod = 'TACTICAL') => {
            if (!this.procLoader) return null;
            const k = `${id}_${lod}`;
            if (!protoCache[k]) protoCache[k] = this.procLoader.instantiate(id, { lod });
            return protoCache[k].clone(true);
        };

        this.villageGroundMeshes = [];
        const sharedLayoutProtoCache = new Map();
        this.villageCobbleMat = (typeof ProceduralSurfaceManager !== 'undefined')
            ? ProceduralSurfaceManager.createWetCobbleMaterial(THREE, {
                useLocalXZ: true,
                localTileScale: 0.24,
                bumpStrength: 1.35,
                cacheKey: 'wet_cobble_wall_world_v1'
            })
            : null;
        CHAINED_SETTLEMENTS_20.forEach((h, sIdx) => {
            const g = new THREE.Group();
            const isCap = h.id === 'aethel';
            const slug = layoutSlugMap[h.id];
            const cfg = (slug && layoutCfgs[slug]) ? layoutCfgs[slug] : {
                id: h.id,
                name: h.name,
                mode: 'CYRODIIL',
                seed: 6100 + sIdx * 17,
                perimeterRadius: 52,
                plazaRadius: 15,
                river: { enabled: false },
                plazaAssets: ['ruined_basilica_spire', 'timber_apothecary', 'plague_infirmary'],
                civicAssets: ['timber_apothecary', 'bakery', 'weaver', 'alchemist', 'blacksmith_forge_smelter'],
                rowhouseAssets: ['sunken_townhouse_facade', 'timber_apothecary', 'plague_infirmary']
            };
            let mono = null;

            const R = cfg.perimeterRadius || 52;
            const modeUpper = (cfg.mode || 'CYRODIIL').toUpperCase();
            let cobbleGeo = null;
            if (modeUpper === 'GRID') {
                const sideLen = R * 1.32 * Math.SQRT2;
                cobbleGeo = new THREE.PlaneGeometry(sideLen, sideLen, 1, 1);
                cobbleGeo.rotateX(-Math.PI * 0.5);
            } else {
                const sides = (modeUpper === 'CYRODIIL' && R >= 140) ? 12 : 8;
                cobbleGeo = new THREE.CircleGeometry(R, sides);
                cobbleGeo.rotateX(-Math.PI * 0.5);
                cobbleGeo.rotateY(Math.PI / sides);
            }
            const cobbleDisc = new THREE.Mesh(
                cobbleGeo,
                (isCap ? this.capitalCobbleMat : this.villageCobbleMat) || new THREE.MeshLambertMaterial({ color: 0x1e2530 })
            );
            cobbleDisc.position.y = 0.018;
            cobbleDisc.receiveShadow = true;
            g.add(cobbleDisc);
            this.villageGroundMeshes.push(cobbleDisc);

            let wallBoxes = [];
            let solidBoxes = [];
            const capitalPlacements = (isCap && typeof computeCapitalSlotPlacements === 'function')
                ? computeCapitalSlotPlacements(cfg)
                : [];
            // the city gate stands where the runic highway actually leaves, at the far end of the market
            for (const c of capitalPlacements) if (c.isGate) {
                const d = Math.hypot(Market.GATE.x, Market.GATE.z), fx = -Market.GATE.x / d, fz = -Market.GATE.z / d;
                Object.assign(c, { x: Market.GATE.x, z: Market.GATE.z, fx, fz, rotY: Math.atan2(fx, fz) });
            }
            const externalHighways = [];
            if (sIdx > 0) {
                const prevH = CHAINED_SETTLEMENTS_20[sIdx - 1];
                externalHighways.push({ dirX: prevH.x - h.x, dirZ: prevH.z - h.z, rStart: Math.max(8, (cfg.plazaRadius || 15) * 0.65), rEnd: R + 48, width: 26.5 });
            }
            if (sIdx < CHAINED_SETTLEMENTS_20.length - 1) {
                const nextH = CHAINED_SETTLEMENTS_20[sIdx + 1];
                externalHighways.push({ dirX: nextH.x - h.x, dirZ: nextH.z - h.z, rStart: Math.max(8, (cfg.plazaRadius || 15) * 0.65), rEnd: R + 48, width: 26.5 });
            }
            if (isCap && typeof CapitalRise !== 'undefined') {
                CapitalRise.avoid = capitalPlacements.filter((c) => c.slotId !== 'cap_castle_citadel' && c.z < 0).map((c) => ({ x: c.x, z: c.z, r: Math.max(c.width, c.depth) * 0.55 }));
                CapitalRise.field = null;
            }
            if (this.procLoader && typeof VillageLayoutEngine !== 'undefined') {
                const layout = VillageLayoutEngine.generate({ ...cfg, externalHighways, reservedSlots: isCap
                    // keep a clear walk from the square to the castle bridge
                    ? [...capitalPlacements, { slotId: 'castle_approach', x: 0, z: -51, fx: 0, fz: 1, width: 14, depth: 46 },
                        // and an open forecourt before the guild hall
                        { slotId: 'guild_forecourt', x: -23.4, z: -13.5, fx: 0.866, fz: 0.5, width: 16, depth: 28 }]
                    : capitalPlacements });
                wallBoxes = (layout.spatialIndex?.boxes || []).filter(b => b.tag === 'perimeter_wall' || b.tag === 'parcel' || b.tag === 'industry_anchor' || b.tag === 'capital_slot');
                solidBoxes = layout.solidColliders || VillageLayoutEngine.extractSolidColliders?.(layout) || [];
                if (isCap) { CapitalRise.carve(layout); solidBoxes = layout.solidColliders.concat(CapitalRise.colliders(), Market.colliders()); }
                // the chitin growths read as red slabs stood in the street: the capital's blight keeps to the walls
                if (isCap) layout.corruptionOverlays = layout.corruptionOverlays.filter((o) => o.assetId !== 'chitinous_door_overgrowth');
                const instCity = VillageLayoutEngine.instantiateScene(layout, this.procLoader, {
                    lod: isCap ? 'TACTICAL' : 'LOW',
                    protoCache: sharedLayoutProtoCache,
                    sidewalkMaterial: isCap ? (this.capitalSidewalkMat || this.sidewalkMat) : this.sidewalkMat
                });
                g.add(instCity);
                if (isCap) { this.capitalLayout = layout; this.capitalCity = g; }
                if (isCap && capitalPlacements.length > 0 && typeof createCapitalSlotContainer === 'function' && typeof CAPITAL_BUILDING_MANIFEST !== 'undefined') {
                    this.capitalSlotContainers = this.capitalSlotContainers || {};
                    for (const cp of capitalPlacements) {
                        const slotDef = CAPITAL_BUILDING_MANIFEST[cp.slotId];
                        if (!slotDef) continue;
                        const slotRoot = createCapitalSlotContainer(THREE, slotDef, cp);
                        g.add(slotRoot);
                        this.capitalSlotContainers[cp.slotId] = slotRoot;
                    }
                    if (typeof extractCapitalSlotSolidColliders === 'function') {
                        solidBoxes = solidBoxes.concat(extractCapitalSlotSolidColliders(capitalPlacements.filter((c) => c.slotId !== 'cap_castle_citadel')));   // the castle is CapitalRise's
                    }
                }
                if (isCap) { CapitalRise.build(this, instCity); Market.build(this, instCity); }
                mono = getProto('runic_waypoint_obelisk', 'HERO');
                if (mono) {
                    mono.scale.setScalar(isCap ? 1.85 : 1.35);
                    g.add(mono);
                }
            } else if (this.procLoader) {
                mono = getProto('runic_waypoint_obelisk', 'HERO');
                if (mono) {
                    mono.scale.setScalar(1.35);
                    g.add(mono);
                }
                const ringOffsets = [[-12, -10, 0], [12, -10, Math.PI * 0.5], [-12, 10, -Math.PI * 0.5], [12, 10, Math.PI]];
                ringOffsets.forEach(([bx, bz, bry], idx) => {
                    const bId = protoClusterIds[(sIdx + idx) % protoClusterIds.length];
                    const bMesh = getProto(bId, 'TACTICAL');
                    if (bMesh) {
                        bMesh.position.set(bx, 0, bz);
                        bMesh.rotation.y = bry;
                        g.add(bMesh);
                    }
                });
                const brazier = getProto('iron_brazier', 'TACTICAL');
                if (brazier) { brazier.position.set(4.5, 0, 4.5); g.add(brazier); }
            }

            if (!mono) {
                mono = new THREE.Mesh(
                    new THREE.CylinderGeometry(1.6, 2.4, isCap ? 14 : 8, 6),
                    new THREE.MeshPhongMaterial({ color: h.col, flatShading: true })
                );
                mono.position.y = isCap ? 7 : 4;
                g.add(mono);
            }

            const barrierRadius = (typeof ActorCategorySystem !== 'undefined')
                ? ActorCategorySystem.getSettlementBarrierRadius(h, layoutCfgs)
                : (R + 18);
            const dome = new THREE.Mesh(
                new THREE.SphereGeometry(barrierRadius, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
                new THREE.MeshBasicMaterial({ color: h.col, wireframe: true, transparent: true, opacity: 0.14 })
            );
            g.add(dome);
            const barrierRing = new THREE.Mesh(
                new THREE.RingGeometry(Math.max(1, barrierRadius - 0.55), barrierRadius + 0.55, 48),
                new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.42 })
            );
            barrierRing.rotation.x = -Math.PI * 0.5;
            barrierRing.position.y = 0.06;
            g.add(barrierRing);
            g.position.set(h.x, 0, h.z);
            this.scene.add(g);
            this.houseNodes.push({ house: h, group: g, mono, dome, barrierRing, perimeterRadius: R, barrierRadius, wallBoxes, solidBoxes });
        });

        this.epitaphMesh = this.makeLandmark(SANCTUARIES.epitaph.x, SANCTUARIES.epitaph.z, 0xe2541c, 9, 'OCT');
        this.epitaphMesh.visible = Boolean(GameState.epitaphFound); // hidden village: no marker until the player finds it
        this.aegisMesh = this.makeLandmark(SANCTUARIES.aegis_rest.x, SANCTUARIES.aegis_rest.z, 0x38bdf8, 8, 'CYL');
        this.beaconMesh = this.makeLandmark(SANCTUARIES.beacon_city.x, SANCTUARIES.beacon_city.z, 0xf43f5e, 10, 'ICO');

        const wt = new THREE.Group();
        const wtTrunkMat = new THREE.MeshLambertMaterial({ color: 0x5a3e2b });
        const wtCrownMat = new THREE.MeshLambertMaterial({ color: 0x26733b, flatShading: true });
        if (typeof AssetRegistry !== 'undefined' && AssetRegistry.loadRootTextureImage && AssetRegistry.ROOT_TEXTURE_SHEETS) {
            AssetRegistry.loadRootTextureImage(AssetRegistry.ROOT_TEXTURE_SHEETS.REDWOOD_BARK_TEX, (r) => {
                if (!r?.ok || !r.image) return;
                const bTex = AssetRegistry.sliceAtlasTileTexture?.(THREE, r.image, { crop: [0, 0, 1, 1], outWidth: 512, outHeight: 512, repeatX: 3, repeatY: 6, srgb: true });
                if (bTex) { wtTrunkMat.map = bTex; wtTrunkMat.color.setHex(0xd6bfa6); wtTrunkMat.needsUpdate = true; }
            });
            AssetRegistry.loadRootTextureImage(AssetRegistry.ROOT_TEXTURE_SHEETS.FOREST_REDWOOD_4X4, (r) => {
                if (!r?.ok || !r.image) return;
                const cTex = AssetRegistry.sliceAtlasTileTexture?.(THREE, r.image, { cols: 4, rows: 4, col: 0, row: 1, tileSize: 256, repeat: 2, srgb: true });
                if (cTex && AssetRegistry.applyTriplanarTextureToMaterial) {
                    AssetRegistry.applyTriplanarTextureToMaterial(THREE, wtCrownMat, cTex, { scale: 0.25, mix: 0.78 });
                }
            });
        }
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.2, 24, 10), wtTrunkMat);
        trunk.position.y = 12;
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(12, 1), wtCrownMat);
        crown.position.y = 26;
        wt.add(trunk, crown);
        wt.position.set(SANCTUARIES.world_tree.x, 0, SANCTUARIES.world_tree.z);
        this.scene.add(wt);
        this.worldTreeMesh = wt;
        // the drawn shapes stand in only until the great redwood is unpacked
        OldGrowth.mesh(OldGrowth.IDS[0]).then((tree) => {
            if (!tree) return;
            OldGrowth.hero.value ||= new THREE.Vector3();
            // weathered and dimmer than the forest's own, so it belongs to the lamplit streets
            const bark = tree.material.clone();
            bark.color.multiply(new THREE.Color(0x8c7f78));
            bark.onBeforeCompile = tree.material.onBeforeCompile; bark.customProgramCacheKey = tree.material.customProgramCacheKey;
            const great = new THREE.InstancedMesh(tree.geometry, bark, 1);
            great.setMatrixAt(0, new THREE.Matrix4().makeScale(46, 52, 46).setPosition(0, -0.6, 0));
            great.frustumCulled = false; great.castShadow = great.receiveShadow = true;
            // the trunk and boughs thin away where they would hide the player
            great.onBeforeRender = () => OldGrowth.hero.value.set(GameState.x, (this.sampleGroundHeight?.(GameState.x, GameState.z) || 0) + 1.2, GameState.z);
            wt.remove(trunk, crown);
            wt.add(great);
        });

        this.shiftGroup = new THREE.Group();
        this.scene.add(this.shiftGroup);
        this.rebuildShiftFlora();

        this.buildParkourYard();

        const pGroup = new THREE.Group();
        if (typeof KinematicsBridge !== 'undefined') {
            const fxInit = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : {};
            this.playerKinematics = KinematicsBridge.createController(THREE, {
                scene: this.scene,
                x: GameState.x,
                z: GameState.z,
                yaw: GameState.heading,
                weaponType: 'sword_2h',
                weaponStanceEnabled: true,
                stance: 'athletic',
                paletteId: 'barbarian',
                gearChest: 'barbarian',
                gearLegs: 'loincloth',
                palette: 'barbarian',
                bodyFrame: fxInit.playerBodyFrame === 'female' ? 'female' : 'standard',
                femaleStruct: fxInit.femaleStruct || undefined,
                femaleShaderMode: fxInit.femaleShaderMode || 'carbonMode',
                femaleLoopsVisible: Boolean(fxInit.femaleLoopsVisible),
                showGizmos: false,
                sampleHeight: (wx, wz) => ((this.sampleSolidSupportHeight ? this.sampleSolidSupportHeight(wx, wz, GameState?._lastWorldY ?? 0) : (this.sampleGroundHeight ? this.sampleGroundHeight(wx, wz) : 0)) + (typeof GameState !== 'undefined' ? ((GameState.y || 0) + (GameState._stepVisualOffset || 0)) : 0))
            });
            // what the parkour key sees: every solid top, whatever height the player is at
            this.playerKinematics.state.topAt = (wx, wz) => this.sampleSolidSupportHeight(wx, wz, 1e4);
            if (typeof GameState !== 'undefined' && GameState.fxSettings?.traversalPreset && this.playerKinematics?.setTraversalPreset) {
                this.playerKinematics.setTraversalPreset(GameState.fxSettings.traversalPreset);
            }
            this.playerRig = this.playerKinematics.rig.root;
            this.initCombatFxHooks();
        } else if (this.procLoader) {
            const knight = this.procLoader.instantiate('paladin_knight', { lod: 'HERO' });
            knight.scale.setScalar(0.42);
            pGroup.add(knight);
            this.playerRig = knight;
        } else {
            const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 0.30), new THREE.MeshPhongMaterial({ color: 0x3b2f63 }));
            body.position.y = 0.65;
            const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), new THREE.MeshPhongMaterial({ color: 0xd6a37a }));
            head.position.y = 1.25;
            pGroup.add(body, head);
        }
        // Player marker: a bright band edged in near-black so it reads on pale stone and dark earth,
        // a soft glow around it, and a faint copy that still shows behind trunks and walls.
        const band = (inner, outer, color, opacity, order, through = false, blending = THREE.NormalBlending) => {
            const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 48), new THREE.MeshBasicMaterial({
                color, opacity, blending, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: !through, fog: false, toneMapped: false
            }));
            ring.renderOrder = order;
            return ring;
        };
        this.seekerRing = new THREE.Group();
        this.seekerRing.add(
            band(0.54, 0.76, 0x04080a, 0.22, 20),
            band(0.58, 0.72, 0xd8e2de, 0.45, 21),
            band(0.72, 1.05, 0xd6ecec, 0.05, 22, false, THREE.AdditiveBlending),
            band(0.58, 0.72, 0xd8e2de, 0.12, 23, true)
        );
        this.seekerRing.rotation.x = -Math.PI * 0.5;
        this.seekerRing.position.y = 0.09;
        pGroup.add(this.seekerRing);
        // a softer pool under the hero than under the rest: his legs and footwork have to read against it
        const pool = this._attachContactShadow(pGroup, 0.95, null);
        if (pool) { pool.material = pool.material.clone(); pool.material.opacity = 0.2; }
        this.scene.add(pGroup);
        this.playerMesh = pGroup;

        this.crowMesh = this.makeCrow();
        this.orbMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ color: 0xfbbf24, wireframe: true }));
        this.shackleMesh = new THREE.Mesh(new THREE.TorusKnotGeometry(1.2, 0.25, 32, 6), new THREE.MeshBasicMaterial({ color: 0x94a3b8, wireframe: true }));
        this.shackleMesh.position.set(38, 2.2, 38);
        this.shackleMesh.visible = false;   // a working marker, not part of the town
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

        // Physical Living World Nodes: Studio-Rig Humanoids, Quadruped Wildlife/Predators, Quest Boards & Cages
        this.actorMeshes = {};
        this.buildDefaultActorMesh = (a, aIdx = 0) => {
            if (a.role === 'CARAVAN' && typeof GatheringAndHitboxVfx !== 'undefined' && GatheringAndHitboxVfx.createRuneCargoWagonMesh) {
                const m = GatheringAndHitboxVfx.createRuneCargoWagonMesh(THREE, {
                    theme: a.houseId === 'terminus' ? 'ironbark_amber' : 'siphon_cyan',
                    scale: 0.78
                });
                m.userData.baseY = 0;
                m.userData.archetype = 'VEHICLE';
                m.position.set(a.x, 0, a.z);
                this._attachContactShadow(m, 2.8, 0x38bdf8);
                return m;
            }
            const cls = (typeof ActorCategorySystem !== 'undefined') ? ActorCategorySystem.classifyActor(a) : null;
            const preset = cls?.preset || null;

            if (preset?.modelKind === 'QUADRUPED_RIG' && typeof buildQuadrupedRig === 'function') {
                const qc = preset.quadConfig || {};
                const qRig = buildQuadrupedRig(THREE, null, { species: qc.species || 'wolf', name: `actor_quad_${a.id}` });
                if (qRig?.root) {
                    if (qc.coatHex && qRig.materials) {
                        const coatTarget = qc.species === 'horse' ? qRig.materials.horseCoat : qRig.materials.wolfFur;
                        coatTarget?.color?.setHex?.(qc.coatHex);
                    }
                    if (qc.eyeHex && qRig.materials?.wolfEyes) qRig.materials.wolfEyes.color.setHex(qc.eyeHex);
                    const sc = qc.scale || 0.85;
                    qRig.root.visible = true;
                    qRig.root.scale.setScalar(sc);
                    qRig.root.userData.quadRig = qRig;
                    qRig.root.userData.baseY = (qc.species === 'horse' ? 0.82 : 0.56) * sc;
                    qRig.root.userData.phaseOffset = aIdx * 0.9;
                    qRig.root.position.set(a.x, qRig.root.userData.baseY, a.z);
                    const rim = cls?.categoryId === 'HOSTILE_PREDATOR' ? 0xef4444 : 0x4ade80;
                    this._attachContactShadow(qRig.root, 1.35 * sc, rim);
                    return qRig.root;
                }
            }
            const folk = typeof Townsfolk !== 'undefined' && Townsfolk.build(a, aIdx, cls?.categoryId, cls?.bodyFrame || a.bodyFrame);
            if (folk) {
                folk.position.set(a.x, 0, a.z);
                const rim = cls?.categoryId === 'HOSTILE_BANDIT' ? 0xdc2626
                    : (cls?.categoryId === 'MERCHANT_QUEST_CAREER' ? 0xfbbf24 : (cls?.categoryId === 'MAIN_KEY_ACTOR' ? 0x38bdf8 : null));
                this._attachContactShadow(folk, 1.05, rim);
                return folk;
            }
            if (typeof buildStudioCharacterRig === 'function') {
                const sc = preset?.studioConfig || { paletteId: 'studio', gearHead: 'none', gearChest: 'gi', gearPack: 'none', gearLegs: 'cargo', weaponType: 'unarmed' };
                const npcFrame = cls?.bodyFrame === 'female' || a.bodyFrame === 'female' ? 'female' : 'standard';
                const rig = buildStudioCharacterRig(THREE, { withArsenal: false, showGizmos: false, bodyFrame: npcFrame, femaleShaderMode: 'palette', name: `actor_studio_${a.id}` });
                if (rig?.root) {
                    if (typeof applyArmorPalette === 'function') applyArmorPalette(rig, sc.paletteId || 'studio');
                    if (typeof applyKenshiGearSlots === 'function') applyKenshiGearSlots(rig, sc);
                    if (sc.weaponType && sc.weaponType !== 'unarmed' && rig.rightArm?.hand) {
                        const isAxe = sc.weaponType.includes('axe') || sc.weaponType === 'sword_2h';
                        const isSpear = sc.weaponType === 'spear';
                        const bladeLen = isSpear ? 1.35 : (isAxe ? 0.92 : 0.68);
                        const wGeo = new THREE.BoxGeometry(isAxe ? 0.09 : 0.045, isAxe ? 0.14 : 0.055, bladeLen);
                        const wMat = new THREE.MeshStandardMaterial({ color: cls?.categoryId === 'HOSTILE_BANDIT' ? 0x991b1b : 0xcbd5e1, roughness: 0.25, metalness: 0.72 });
                        const wMesh = new THREE.Mesh(wGeo, wMat);
                        wMesh.position.set(0, -0.02, bladeLen * 0.42);
                        rig.rightArm.hand.add(wMesh);
                        rig.userData = rig.userData || {};
                        rig.userData.handWeaponMesh = wMesh;
                    }
                    const rigScale = cls?.categoryId === 'MAIN_KEY_ACTOR' ? 1.0 : 0.93;
                    rig.root.scale.setScalar(rigScale);
                    rig.root.userData.studioRig = rig;
                    rig.root.userData.baseY = 0;
                    rig.root.userData.phaseOffset = aIdx * 0.85;
                    rig.root.userData.archetype = cls?.categoryId || 'VILLAGER';
                    rig.root.position.set(a.x, 0, a.z);
                    const rimCol = cls?.categoryId === 'HOSTILE_BANDIT' ? 0xdc2626
                        : (cls?.categoryId === 'MERCHANT_QUEST_CAREER' ? 0xfbbf24
                            : (cls?.categoryId === 'MAIN_KEY_ACTOR' ? 0x38bdf8 : (a.role === 'GUARD' ? 0x64748b : null)));
                    this._attachContactShadow(rig.root, 1.05, rimCol);
                    return rig.root;
                }
            }
            const col = a.role === 'MERCHANT' ? 0xfbbf24 : (a.role === 'GUARD' ? 0xef4444 : (a.role === 'BANDIT' || a.role === 'RAIDER' ? 0xdc2626 : 0xc084fc));
            const fallback = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.30, 1.35, 6), new THREE.MeshPhongMaterial({ color: col, flatShading: true }));
            fallback.userData.baseY = 0.68;
            fallback.position.set(a.x, 0.68, a.z);
            return fallback;
        };

        if (typeof WorldNodesSystem !== 'undefined') {
            this.poiMarkers = [];
            this.jobBoardMeshes = [];
            this.ensureActorMesh = (a, aIdx = 0) => {
                if (!a) return null;
                if (this.actorMeshes[a.id]) return this.actorMeshes[a.id];
                const cls = (typeof ActorCategorySystem !== 'undefined') ? ActorCategorySystem.classifyActor(a) : null;
                const ovMap = this._actorFrameOverrides || {};
                const ovHit = (cls && ovMap[cls.modelSlotId]) || (cls && ovMap[cls.categorySlotId]) || null;
                let m = null;
                if (ovHit && ovHit.gltf?.scene) {
                    m = this._instantiateActorFrameOverride(a, aIdx, ovHit.slotId, ovHit.gltf, ovHit.resolved);
                } else {
                    m = this.buildDefaultActorMesh(a, aIdx);
                }
                this.scene.add(m);
                this.actorMeshes[a.id] = m;
                return m;
            };
            WorldNodesSystem.actors.forEach((a, aIdx) => {
                const nearStart = Math.hypot(a.x - GameState.x, a.z - GameState.z) <= 360;
                if (nearStart) {
                    this.ensureActorMesh(a, aIdx);
                }
                if (a.role === 'TAVERN' || a.role === 'SPECIALIST' || a.role === 'QUEST_GIVER' || a.role === 'CAREER_PATH') {
                    this.registerPoiMarker({
                        name: `poi_actor_${a.id}`,
                        kind: 'ACTOR_KEY',
                        ref: a,
                        x: a.x, z: a.z, baseY: 2.75,
                        color: a.role === 'QUEST_GIVER' ? 0xfbbf24 : (a.role === 'CAREER_PATH' ? 0x34d399 : 0x38bdf8),
                        scale: 0.78, maxDist: 95
                    });
                }
            });
            WorldNodesSystem.questBoards.forEach(b => {
                const bm = this.buildJobBoardMesh(b);
                bm.position.set(b.x, 0, b.z);
                this._attachContactShadow(bm, 1.45, 0xfbbf24);
                this.scene.add(bm);
                this.jobBoardMeshes.push(bm);
                this.registerPoiMarker({
                    name: `poi_board_${b.id}`,
                    kind: 'BOARD',
                    ref: b,
                    x: b.x, z: b.z, baseY: 3.35,
                    color: 0xfbbf24, scale: 1.05, maxDist: 160
                });
            });
            const cageProto = this.procLoader ? this.procLoader.instantiate('iron_cell_door_frame', { lod: 'TACTICAL' }) : null;
            WorldNodesSystem.cages.forEach(c => {
                const cm = cageProto
                    ? cageProto.clone(true)
                    : new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.0, 2.8), new THREE.MeshBasicMaterial({ color: 0x94a3b8, wireframe: true }));
                cm.position.set(c.x, cageProto ? 0 : 1.5, c.z);
                if (cageProto) this._attachContactShadow(cm, 1.8, null);
                this.scene.add(cm);
                this.registerPoiMarker({
                    name: `poi_cage_${c.id}`,
                    kind: 'CAGE',
                    ref: c,
                    x: c.x, z: c.z, baseY: 3.55,
                    color: 0xf97316, scale: 0.88, maxDist: 110
                });
            });
        }
        this.seedMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
        if (typeof HeraldSeedLifecycle !== 'undefined') {
            this.seedMesh.position.set(HeraldSeedLifecycle.seedNode.x, 1.2, HeraldSeedLifecycle.seedNode.z);
            this.registerPoiMarker({
                name: 'poi_luminous_seed',
                kind: 'SEED',
                ref: HeraldSeedLifecycle.seedNode,
                x: HeraldSeedLifecycle.seedNode.x, z: HeraldSeedLifecycle.seedNode.z, baseY: 2.55,
                color: 0x4ade80, scale: 1.0, maxDist: 140
            });
        }
        if (this.procLoader) {
            this.entropyShadeMesh = this.procLoader.instantiate('entropy_shade_unit', { lod: 'HERO' });
            this.entropyShadeMesh.scale.setScalar(0.56);
            this._attachContactShadow(this.entropyShadeMesh, 2.4, 0x0d9488);
        } else {
            this.entropyShadeMesh = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0x7e22ce, wireframe: true }));
        }
        this.shiftWaveRing = new THREE.Mesh(
            new THREE.RingGeometry(0.96, 1.0, 48),
            new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
        );
        this.shiftWaveRing.rotation.x = -Math.PI * 0.5;
        this.shiftWaveRing.position.y = 0.25;
        this.shiftWaveRing.visible = false;
        this.scene.add(this.seedMesh, this.entropyShadeMesh, this.shiftWaveRing);

        if (typeof TomographicLayer3Shader !== 'undefined') {
            this.tomoStackMesh = TomographicLayer3Shader.createVolumetricStackMesh(48, 4200, 120);
            if (this.tomoStackMesh) {
                this.tomoStackMesh.visible = false;
                this.scene.add(this.tomoStackMesh);
            }
        }
        this.threatMeshes = {};
        this._huntsmanThreatRigs = {};
        if (typeof HostileThreatsSystem !== 'undefined') {
            const wendigoProto = this.procLoader ? this.procLoader.instantiate('hostile_wendigo', { lod: 'TACTICAL' }) : null;
            HostileThreatsSystem.threats.forEach((th, thIdx) => {
                let m = null;
                if (th.kind === 'HUNTSMAN' && typeof createHuntsmanSwarmController === 'function') {
                    const hm = createHuntsmanSwarmController(THREE, { scene: this.scene, surfaceMode: 'smoke_fire', palette: 'ember', visible: false });
                    this._huntsmanThreatRigs[th.id] = hm;
                    m = hm.rig.root;
                } else if (wendigoProto) {
                    m = wendigoProto.clone(true);
                    const bones = {};
                    m.traverse((ch) => { if (ch.userData?.isBone && ch.name) bones[ch.name] = ch; });
                    m.userData.bones = bones;
                    const tPreset = typeof MotionBlocksEngine !== 'undefined' ? MotionBlocksEngine.getPresetForRole(th.kind, thIdx + 20) : null;
                    if (tPreset) {
                        m.userData.motionBlocks = tPreset;
                        MotionBlocksEngine.applyAutoScale(m, th.kind === 'HUNTSMAN' ? 0.48 : 0.42, tPreset.heightScale, tPreset.massScale);
                    } else {
                        m.scale.setScalar(th.kind === 'HUNTSMAN' ? 0.50 : 0.44);
                    }
                    m.position.set(th.x, 0, th.z);
                    this._attachContactShadow(m, 2.3, 0x991b1b);
                } else {
                    const col = th.kind === 'HUNTSMAN' ? 0xfbbf24 : (th.kind === 'CONTRACT_HUNTER' ? 0xf97316 : 0xdc2626);
                    m = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.45, 5), new THREE.MeshPhongMaterial({ color: col, flatShading: true }));
                    m.position.set(th.x, 0.72, th.z);
                }
                m.visible = th.active;
                this.scene.add(m);
                m.userData.creature = true; this.threatMeshes[th.id] = m;
            });
        }
        this.floraMeshes = {};
        if (typeof OrphicHydrology !== 'undefined' && OrphicHydrology.greatLakeSink && typeof EnvMasterShaders !== 'undefined') {
            const sink = OrphicHydrology.greatLakeSink;
            const bogMat = EnvMasterShaders.createBlackwaterBogMaterial(THREE, { shoreRadius: sink.radius || 120 });
            if (bogMat) {
                const lakeMesh = new THREE.Mesh(new THREE.CircleGeometry(sink.radius || 120, 48), bogMat);
                lakeMesh.rotation.x = -Math.PI * 0.5;
                lakeMesh.position.set(sink.x || 0, -0.35, sink.z || 0);
                this.scene.add(lakeMesh);
                this.blackwaterLakeMesh = lakeMesh;
            }
        }
        if (typeof FloraSystem !== 'undefined') {
            FloraSystem.nodes.forEach(fn => {
                const fm = (typeof GatheringAndHitboxVfx !== 'undefined' && GatheringAndHitboxVfx.createGatherableNodeMesh)
                    ? GatheringAndHitboxVfx.createGatherableNodeMesh(THREE, {
                        color: fn.color || 0x4ade80,
                        emissive: fn.color || 0x4ade80,
                        rockColor: fn.rockColor || 0x574c3e,
                        shape: fn.shape || 'crystal',
                        scale: 0.78
                    })
                    : new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), new THREE.MeshPhongMaterial({ color: fn.color || 0x4ade80, emissive: fn.color || 0x4ade80, emissiveIntensity: 0.25 }));
                const gy = this.sampleGroundHeight ? this.sampleGroundHeight(fn.x, fn.z) : 0;
                fm.position.set(fn.x, gy, fn.z);
                this.scene.add(fm);
                this.floraMeshes[fn.id] = fm;
                this.registerPoiMarker({
                    name: `poi_flora_${fn.id}`,
                    kind: 'FLORA',
                    ref: fn,
                    x: fn.x, z: fn.z, baseY: gy + 2.25,
                    color: fn.color || 0x34d399, scale: 0.68, maxDist: 70
                });
            });
        }
        [SANCTUARIES.epitaph, SANCTUARIES.aegis_rest, SANCTUARIES.beacon_city].forEach(sanc => {
            if (!sanc) return;
            this.registerPoiMarker({
                name: `poi_sanctuary_${sanc.id}`,
                kind: 'SANCTUARY',
                ref: sanc,
                x: sanc.x, z: sanc.z, baseY: 12.2,
                color: sanc.id === 'epitaph' ? 0xff8a24 : 0xfde68a, scale: 1.35, maxDist: 160
            });
        });

        // Resize listener handled cleanly by Viewport3DCore
        // System 1: 2D Illustrated Isometric Proxy Waystone near Capital Plaza entrance
        if (typeof IsometricProxyVfx !== 'undefined') {
            this._isoProxyWaystone = IsometricProxyVfx.createIsometricProxyProp(THREE, {
                kind: 'runic_obelisk', shape: 'box', width: 1.5, height: 2.5, depth: 1.5, name: 'capital_iso_proxy_waystone'
            });
            if (this._isoProxyWaystone) {
                const wx = 6.8, wz = 12.4;
                this._isoProxyWaystone.position.set(wx, this.sampleGroundHeight ? this.sampleGroundHeight(wx, wz) : 0, wz);
                this.scene.add(this._isoProxyWaystone);
            }
        }

        // System 2: Mesh-Flattened Custom Stylized Planar Shadows (Demo Actors, Props & Grass Blades)
        if (typeof PlanarShadowVfx !== 'undefined') {
            const fx = typeof GameState !== 'undefined' ? (GameState.fxSettings || {}) : {};
            const usePlanar = fx.planarShadowsEnabled !== false;
            this._planarShadows = PlanarShadowVfx.createPlanarShadowManager(THREE, this.scene, {
                sampleHeight: (wx, wz) => (this.sampleGroundHeight ? this.sampleGroundHeight(wx, wz) : 0),
                opacity: 0.42,
                enabled: usePlanar
            });
            this._planarShadows.setLightFromDirectionalLight(this.sunLight);
            this._planarShadows.setBypassShadowMaps(this.renderer, this.sunLight, usePlanar);
            const playerSource = this.playerKinematics?.rig?.root || this.playerMesh;
            if (playerSource) {
                this._planarShadows.registerActor('beta_player', playerSource, {
                    maxMeshes: 56,
                    getFloorOrigin: () => ({
                        x: GameState.x,
                        y: this.sampleGroundHeight ? this.sampleGroundHeight(GameState.x, GameState.z) : 0,
                        z: GameState.z
                    })
                });
            }
            if (this._isoProxyWaystone) this._planarShadows.registerStaticObject('beta_iso_waystone', this._isoProxyWaystone);
            if (this._tacticalBarrel?.group) this._planarShadows.registerStaticObject('beta_barrel', this._tacticalBarrel.group, { dynamic: true });
            if (this._campfireSys?.group) this._planarShadows.registerStaticObject('beta_campfire', this._campfireSys.group);
            if (this.jobBoardMeshes) {
                this.jobBoardMeshes.forEach((bm, i) => this._planarShadows.registerStaticObject(`beta_board_${i}`, bm, { maxDist: 95 }));
            }
            if (this.actorMeshes) {
                let regCount = 0;
                for (const [aid, am] of Object.entries(this.actorMeshes)) {
                    if (regCount >= 36) break;
                    this._planarShadows.registerActor(`beta_actor_${aid}`, am, { maxDist: 65, maxMeshes: 18 });
                    regCount++;
                }
            }
            if (this.threatMeshes) {
                for (const [tid, tm] of Object.entries(this.threatMeshes)) {
                    this._planarShadows.registerActor(`beta_threat_${tid}`, tm, { maxDist: 75, maxMeshes: 18 });
                }
            }
            if (this.grassField?.shadowMesh) {
                this.grassField.shadowMesh.visible = usePlanar;
                this._planarShadows.setGrassShadowTileCount(1);
            }
        }

        // System 3: Time-Encoded Render Target Ground Effects & Data-Driven Spatial Grid
        if (typeof GroundEffectEngine !== 'undefined' && typeof GroundEffectVfx !== 'undefined') {
            this._groundEffectSub = GroundEffectEngine.createGroundEffectSubsystem({
                cellSize: 0.60, gridWidth: 80, gridHeight: 80,
                arenaMinX: GameState.x - 24, arenaMinZ: GameState.z - 24
            });
            this._groundEffectVfx = GroundEffectVfx.createGroundEffectRenderer(THREE, this.scene, this._groundEffectSub, {
                texSize: 256,
                sampleHeight: (wx, wz) => (this.sampleGroundHeight ? this.sampleGroundHeight(wx, wz) : 0)
            });
            this._groundArenaCenter = { x: GameState.x, z: GameState.z };
            this._groundTrailAccum = 0;
            this._groundEffectSub.registerTracker('beta_player', {
                getPosition: () => ({ x: GameState.x, y: (this.sampleGroundHeight?.(GameState.x, GameState.z) || 0) + (GameState.y || 0), z: GameState.z }),
                onSurfaceEntered: (def) => { if (typeof BetaUI !== 'undefined') BetaUI.toast?.(`Ground Effect: ${def.label} (${def.surfaceTag})`); }
            });
        }

        // Small Magic 1:1 Performance (quality.js + cull.js + budget.js), Procedural Wildflowers & Spell Suite
        if (typeof SmallMagicPerf !== 'undefined') {
            this._smView = SmallMagicPerf.createCullView(THREE);
            if (this._isoProxyWaystone) SmallMagicPerf.freezeStaticObject(this._isoProxyWaystone);
            if (this.jobBoardMeshes) this.jobBoardMeshes.forEach(bm => SmallMagicPerf.freezeStaticObject(bm));
            if (this.geometerMesh) SmallMagicPerf.onlyShownObject(this.geometerMesh);
            const wantedQ = GameState.fxSettings?.qualityTier || 'auto';
            const initQ = SmallMagicPerf.qualityOf(null, wantedQ);
            this._smBudget = SmallMagicPerf.createFrameBudget({
                initialGrade: initQ.name,
                auto: initQ.auto,
                onLeafFiner: (f) => this._redwoodGrove?.setLeafFiner?.(f),
                onGradeStepDown: (q) => this.applyQualityTier(q.name, true)
            });
        }
        if (typeof SmallMagicVfx !== 'undefined') {
            this._wildflowers = SmallMagicVfx.createProceduralWildflowers(THREE, this.scene, {
                count: 420, minRadius: 12, radius: 54, cx: 0, cz: 0,
                sampleHeight: (wx, wz) => (this.sampleGroundHeight ? this.sampleGroundHeight(wx, wz) : 0),
                isBlocked: (wx, wz) => this.isPointInSettlementPlaza(wx, wz) || (typeof TileGrid5x5 !== 'undefined' && TileGrid5x5.isPointOnAnchoredRoad(wx, wz)),
                aspectConfig: this.getAspectConfig ? this.getAspectConfig() : null
            });
            this._smallMagic = SmallMagicVfx.createSmallMagicSpells(THREE, this.scene, {
                sampleHeight: (wx, wz) => (this.sampleGroundHeight ? this.sampleGroundHeight(wx, wz) : 0),
                groundEffectSub: this._groundEffectSub,
                onShake: (s) => { this._shakeIntensity = Math.max(this._shakeIntensity || 0, s * 0.45); }
            });
        }
        if (typeof CampgroundVfx !== 'undefined' && CampgroundVfx.createEarthMagicSystem) {
            this._earthMagicSys = CampgroundVfx.createEarthMagicSystem(THREE, {
                scene: this.scene,
                camera: this.camera,
                sampleHeight: (wx, wz) => (this.sampleGroundHeight ? this.sampleGroundHeight(wx, wz) : 0),
                isMuted: () => typeof BetaSFX !== 'undefined' && !BetaSFX.enabled
            });
        }
        if (typeof MapleAutumnVfx !== 'undefined' && MapleAutumnVfx.createMapleAutumnSystem) {
            this._mapleAutumnVfx = MapleAutumnVfx.createMapleAutumnSystem(THREE, this.scene, {
                sampleHeight: (wx, wz) => (this.sampleGroundHeight ? this.sampleGroundHeight(wx, wz) : 0)
            });
        }
        if (typeof THREE !== 'undefined' && this.scene) {
            this._playerIllumLight = new THREE.PointLight(0xfde68a, 0, 24, 1.4);
            this._playerIllumLight.position.set(GameState.x, 2.4, GameState.z);
            this.scene.add(this._playerIllumLight);
            const orbGeo = new THREE.OctahedronGeometry(0.14, 0);
            const orbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 });
            this._playerIllumOrb = new THREE.Mesh(orbGeo, orbMat);
            this._playerIllumOrb.visible = false;
            this.scene.add(this._playerIllumOrb);
        }

        if (typeof AlaskanSkyVfx !== 'undefined') {
            const fxSky = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : {};
            this._alaskanSky = AlaskanSkyVfx.createAlaskanSkySystem(THREE, this.scene, {
                enabled: fxSky.skyEnabled !== false,
                lat: fxSky.skyLat ?? 64.8378,
                lon: fxSky.skyLon ?? -147.7164,
                dayOfYear: fxSky.skyDoy ?? 355,
                localHour: fxSky.skyHour ?? 23.5,
                kpIndex: fxSky.skyKp ?? 5.5,
                auroraPalette: fxSky.skyAuroraPalette || 'classic',
                auroraBrightness: fxSky.skyAuroraBright ?? 1.15,
                milkyWayIntensity: fxSky.skyMilkyWay ?? 1.0,
                starExposure: fxSky.skyStarExposure ?? 1.25,
                moonScale: fxSky.skyMoonScale ?? 2.2,
                starFlareIntensity: fxSky.skyFlareIntensity ?? 1.15,
                starFlareMode: fxSky.skyFlareMode ?? 0,
                showConstellations: fxSky.skyConstellations !== false,
                showStarLabels: fxSky.skyStarLabels !== false,
                showGrid: Boolean(fxSky.skyGrid),
                showCompass: Boolean(fxSky.skyCompass),
                nebulaMode: fxSky.skyNebulaMode || 'equi'
            });
        }
        if (typeof AssetRegistry !== 'undefined') {
            this.hydrateAllRegistrySlots?.().catch(() => {});
        }
    },

    applyQualityTier(mode = 'auto', isAutoStep = false) {
        if (typeof SmallMagicPerf === 'undefined') return null;
        if (!isAutoStep && typeof GameState !== 'undefined' && GameState.fxSettings) GameState.fxSettings.qualityTier = mode;
        const q = mode === 'auto'
            ? (this._smBudget?.setGrade('high', true) || SmallMagicPerf.gradeNamed('high'))
            : (this._smBudget?.setGrade(mode, isAutoStep) || SmallMagicPerf.gradeNamed(mode));
        if (!q) return null;
        this.grassField?.applyQuality?.(q);
        this._wildflowers?.applyQuality?.(q);
        this._redwoodGrove?.applyQuality?.(q);
        this._alaskanSky?.applyQuality?.(q);
        if (this.renderer?.setPixelRatio && typeof window !== 'undefined') {
            this.renderer.setPixelRatio(Math.min(q.ratio || 1.5, window.devicePixelRatio || 1) * (q.scale || 1));
        }
        return q;
    },

    setPlayerBodyFrame(frame = 'standard') {
        const nextFrame = frame === 'female' ? 'female' : 'standard';
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : null;
        if (fx) fx.playerBodyFrame = nextFrame;
        if (this.playerKinematics?.setBodyFrame) {
            this.playerKinematics.setBodyFrame(nextFrame, {
                femaleStruct: fx?.femaleStruct || undefined,
                femaleShaderMode: fx?.femaleShaderMode || 'carbonMode',
                femaleLoopsVisible: Boolean(fx?.femaleLoopsVisible)
            });
            this.syncPlayerEquipmentFromLoadout?.();
        }
        if (typeof FxSettingsStore !== 'undefined') FxSettingsStore.save?.();
        return nextFrame;
    },

    setPlayerFemaleStruct(partial = {}) {
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : null;
        const updated = this.playerKinematics?.setFemaleStruct?.(partial);
        if (fx && updated) {
            fx.femaleStruct = { ...updated };
            if (typeof FxSettingsStore !== 'undefined') FxSettingsStore.save?.();
        }
        return updated;
    },

    setPlayerFemaleShaderMode(mode = 'carbonMode') {
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : null;
        if (fx) fx.femaleShaderMode = mode;
        const res = this.playerKinematics?.setFemaleShaderMode?.(mode);
        if (typeof FxSettingsStore !== 'undefined') FxSettingsStore.save?.();
        return res;
    },

    setPlayerFemaleLoops(vis) {
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : null;
        const next = Boolean(vis);
        if (fx) fx.femaleLoopsVisible = next;
        const res = this.playerKinematics?.setFemaleWireLoopsVisible?.(next);
        if (typeof FxSettingsStore !== 'undefined') FxSettingsStore.save?.();
        return res;
    },

    syncPlayerEquipmentFromLoadout() {
        const pk = this.playerKinematics;
        const ld = (typeof GameState !== 'undefined') ? GameState.loadout : null;
        if (!pk || !ld || typeof ItemAndMagicCatalog === 'undefined') return false;
        const eq = ld.equipped || {};
        const wpn = eq.weapon ? ItemAndMagicCatalog.getItemById(eq.weapon) : null;
        const off = eq.offhand ? ItemAndMagicCatalog.getItemById(eq.offhand) : null;
        const head = eq.head ? ItemAndMagicCatalog.getItemById(eq.head) : null;
        const chest = eq.chest ? ItemAndMagicCatalog.getItemById(eq.chest) : null;
        const pack = eq.pack ? ItemAndMagicCatalog.getItemById(eq.pack) : null;
        const legs = eq.legs ? ItemAndMagicCatalog.getItemById(eq.legs) : null;
        const boots = eq.boots ? ItemAndMagicCatalog.getItemById(eq.boots) : null;
        const pal = eq.palette ? ItemAndMagicCatalog.getItemById(eq.palette) : null;
        if (wpn?.rigValue && pk.state?.weaponType !== wpn.rigValue) pk.setWeapon?.(wpn.rigValue);
        const wantOff = off?.rigValue || 'none';
        if (pk.state?.offHandType !== wantOff) pk.setOffHand?.(wantOff);
        if (typeof Wardrobe !== 'undefined' && !GameState.armorSet) Wardrobe.sync(this);
        if (typeof Armory !== 'undefined') {
            Armory.mount(this);
            if (GameState.armorSet && Armory.wearing !== GameState.armorSet) { Armory.wearing = GameState.armorSet; Armory.wear(GameState.armorSet, this); }
        }
        pk.setGearSlots?.({
            head: head?.rigValue || 'none',
            chest: chest?.rigValue || 'gi',
            pack: pack?.rigValue || 'none',
            legs: legs?.rigValue || 'cargo',
            boots: boots?.rigValue || 'sandals'
        });
        if (pal?.rigValue && pk.state?.paletteId !== pal.rigValue) pk.setPalette?.(pal.rigValue);
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : {};
        pk.setAutoRemesh?.(fx.autoRemeshTextures !== false, {
            displacementScale: fx.remeshDisplacement ?? 0.022,
            maxPasses: 2,
            detailThreshold: 0.06,
            maxVertices: 4500
        });
        return true;
    },

    applyBetaAutoRemesh(enabled = null) {
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : {};
        const on = typeof enabled === 'boolean' ? enabled : (fx.autoRemeshTextures !== false);
        const disp = fx.remeshDisplacement ?? 0.022;
        this.playerKinematics?.setAutoRemesh?.(on, { displacementScale: disp, maxPasses: 2, detailThreshold: 0.06, maxVertices: 4500 });
        if (typeof TextureRemesher !== 'undefined') {
            const worldTargets = [this.epitaphMesh, this.aegisMesh, this.beaconMesh, ...(this.jobBoardMeshes || []).slice(0, 6)];
            for (const wt of worldTargets) {
                if (!wt) continue;
                TextureRemesher.remeshMeshToTexture(wt, {
                    enabled: on,
                    params: { maxPasses: 1, detailThreshold: 0.08, displacementScale: disp * 1.15, minEdgeLength: 0.14, maxVertices: 6000 }
                });
            }
        }
        return on;
    },

    castSmallMagicSpell(kind = 'stroke') {
        if (!this._smallMagic) return null;
        const yaw = GameState.heading || 0;
        const origin = { x: GameState.x, y: (this.sampleGroundHeight?.(GameState.x, GameState.z) || 0) + (GameState.y || 0), z: GameState.z };
        const ahead = { x: GameState.x + Math.sin(yaw) * 7.5, y: origin.y, z: GameState.z + Math.cos(yaw) * 7.5 };
        if (kind === 'blast') return this._smallMagic.castBlast(ahead, 0.55);
        if (kind === 'singularity') return this._smallMagic.castSingularity(ahead);
        if (kind === 'cleave') return this._smallMagic.castCleave(origin, yaw, false);
        if (kind === 'shrine') return this._smallMagic.castShrine(origin, 16);
        if (kind === 'frost') return this._smallMagic.castFrost(ahead, 3.0);
        return this._smallMagic.castStroke(origin, ahead);
    },

    castMagicSpell(spellDef) {
        if (!spellDef) return { ok: false, hits: 0 };
        const yaw = GameState.heading || 0;
        const gy = this.sampleGroundHeight ? this.sampleGroundHeight(GameState.x, GameState.z) : 0;
        const origin = { x: GameState.x, y: gy + (GameState.y || 0), z: GameState.z };
        const castRange = spellDef.range || 8.0;
        let targetPt = { x: GameState.x + Math.sin(yaw) * Math.min(8.5, castRange * 0.78), y: gy, z: GameState.z + Math.cos(yaw) * Math.min(8.5, castRange * 0.78) };
        let lockedTarget = null;
        if (castRange > 0 && typeof HostileThreatsSystem !== 'undefined') {
            const nearTh = HostileThreatsSystem.findNearestThreat?.(GameState.x, GameState.z, castRange);
            if (nearTh) { lockedTarget = nearTh; targetPt = { x: nearTh.x, y: this.sampleGroundHeight?.(nearTh.x, nearTh.z) || gy, z: nearTh.z }; }
        }
        if (!lockedTarget && castRange > 0 && typeof WorldNodesSystem !== 'undefined') {
            const nearHostile = WorldNodesSystem.actors?.find(a => !a.isKO && !a.containedIn && (a.role === 'BANDIT' || a.role === 'RAIDER' || a.role === 'PREDATOR' || a.role === 'STALKER') && Math.hypot(a.x - GameState.x, a.z - GameState.z) <= castRange);
            if (nearHostile) { lockedTarget = nearHostile; targetPt = { x: nearHostile.x, y: this.sampleGroundHeight?.(nearHostile.x, nearHostile.z) || gy, z: nearHostile.z }; }
        }
        const kind = spellDef.vfxKind || spellDef.id;
        this.playerKinematics?.triggerMagicCast?.(spellDef.id);
        // the effects engine times the spell and strikes when it lands; what follows is only for when it cannot start
        if (typeof FXDirector !== 'undefined' && FXDirector.has(kind)) {
            FXDirector.begin(spellDef, { origin, target: spellDef.range > 0 ? targetPt : origin, yaw });
            return { ok: true, hits: 0, pending: true, targetPt };
        }
        if (kind === 'stroke') this._smallMagic?.castStroke(origin, targetPt, lockedTarget ? { crawlBody: targetPt } : {});
        else if (kind === 'blast') { this._smallMagic?.castBlast(targetPt, 0.58); this._mapleAutumnVfx?.trigger?.('maple_beam', { origin, yaw }); }
        else if (kind === 'singularity') this._smallMagic?.castSingularity(targetPt);
        else if (kind === 'cleave') { this._smallMagic?.castCleave(origin, yaw, false); this._mapleAutumnVfx?.trigger?.('autumn_cleaver', { origin, yaw }); }
        else if (kind === 'shrine') { this._smallMagic?.castShrine(origin, spellDef.radius || 14); this._mapleAutumnVfx?.trigger?.('autumn_tempest', { origin, yaw }); }
        else if (kind === 'frost') this._smallMagic?.castFrost(targetPt, Math.min(4.2, spellDef.radius || 3.2));
        else if (kind === 'earth') { this._earthMagicSys?.cast(origin, targetPt); this._mapleAutumnVfx?.trigger?.('maple_thornfall', { origin, yaw }); }
        else if (kind === 'sky_bolt' && typeof CombatVfxEngine !== 'undefined') {
            const sky = { x: targetPt.x + (Math.random() - 0.5) * 0.6, y: targetPt.y + 8.5, z: targetPt.z + (Math.random() - 0.5) * 0.6 };
            const lb = CombatVfxEngine.spawnLightningBolt(THREE, this.scene, this.camera, sky, { x: targetPt.x, y: targetPt.y + 0.6, z: targetPt.z });
            if (lb) this._lightningBolts.push(lb);
            this._groundEffectSub?.applyGroundSurfaceStamp?.(targetPt, 2.0, 'Surface.ScorchedAsh');
            this._shakeIntensity = Math.max(this._shakeIntensity || 0, 0.24);
        }
        let hits = 0;
        const dmg = spellDef.damage || 0;
        const rad = spellDef.radius || 4.5;
        const epic = spellDef.range > 0 ? targetPt : origin;
        if (dmg > 0) {
            if (typeof HostileThreatsSystem !== 'undefined' && Array.isArray(HostileThreatsSystem.threats)) {
                for (const th of HostileThreatsSystem.threats) {
                    if (!th || th.hp <= 0) continue;
                    if (Math.hypot(th.x - epic.x, th.z - epic.z) <= rad) {
                        const hurt = Feral.damage(dmg, th.actorCategory === 'MONSTER');
                        th.hp = Math.max(0, th.hp - hurt);
                        hits++;
                        this.triggerActorHitJuice?.(th, hurt, true);
                        if (th.hp <= 0) { Feral.feed(); GameState.tallies += 22; GameState.storyDensity += 5; this.grantPlayerXp?.(45); }
                    }
                }
            }
            if (typeof WorldNodesSystem !== 'undefined' && Array.isArray(WorldNodesSystem.actors)) {
                for (const a of WorldNodesSystem.actors) {
                    if (!a || a.isKO || a.containedIn) continue;
                    if (a.role !== 'BANDIT' && a.role !== 'RAIDER' && a.role !== 'PREDATOR' && a.role !== 'STALKER') continue;
                    if (Math.hypot(a.x - epic.x, a.z - epic.z) <= rad) {
                        const hurt = Feral.damage(dmg, false);
                        a.hp = Math.max(0, a.hp - hurt);
                        hits++;
                        this.triggerActorHitJuice?.(a, hurt, false);
                        if (a.hp <= 0) { a.isKO = true; Feral.feed(); Chronicle.note('felled', { name: a.name }); this.grantPlayerXp?.(30); }
                    }
                }
            }
            if (typeof FloraSystem !== 'undefined' && FloraSystem.strikeNearest) {
                const fHit = FloraSystem.strikeNearest(epic.x, epic.z, Math.round(dmg * 0.7), rad);
                if (fHit && !fHit.immune) { this.triggerResourceHitJuice?.(fHit.node, fHit); hits++; }
            }
            if (this._tacticalBarrel && this._tacticalBarrel.phase === 'idle' && Math.hypot(this._tacticalBarrel.pos.x - epic.x, this._tacticalBarrel.pos.z - epic.z) <= rad) {
                this._tacticalBarrel.trigger();
                hits++;
            }
        }
        return { ok: true, hits, targetPt: epic };
    },

    setPlanarShadowsEnabled(flag) {
        const on = Boolean(flag);
        if (typeof GameState !== 'undefined' && GameState.fxSettings) GameState.fxSettings.planarShadowsEnabled = on;
        if (this._planarShadows) {
            this._planarShadows.setEnabled(on);
            this._planarShadows.setBypassShadowMaps(this.renderer, this.sunLight, on);
        }
        if (this.grassField?.shadowMesh) this.grassField.shadowMesh.visible = on;
        return on;
    },

    stampGroundSurface(tag = 'Surface.FrozenGround', radius = 2.2) {
        if (!this._groundEffectSub) return null;
        return this._groundEffectSub.applyGroundSurfaceStamp({ x: GameState.x, z: GameState.z }, radius, tag);
    },

    makeLandmark(x, z, hex, h, kind) {
        const geom = kind === 'OCT' ? new THREE.OctahedronGeometry(3.2, 1) : (kind === 'ICO' ? new THREE.IcosahedronGeometry(3.5, 1) : new THREE.CylinderGeometry(2.2, 2.8, h, 10));
        const mat = new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.22, roughness: 0.65, metalness: 0.18, flatShading: true });
        if (typeof AssetRegistry !== 'undefined' && AssetRegistry.loadBuildingTrimTexture && AssetRegistry.applyTriplanarTextureToMaterial) {
            const sKey = kind === 'OCT' ? 'MAUSOLEUM_STELE_ATLAS' : (kind === 'ICO' ? 'CRYPT_STAIRS_TRIM' : 'VIADUCT_ASHLAR_ATLAS');
            AssetRegistry.loadBuildingTrimTexture(THREE, sKey, (tex) => {
                if (tex) AssetRegistry.applyTriplanarTextureToMaterial(THREE, mat, tex, { scale: 0.28, mix: 0.80 });
            });
        }
        const m = new THREE.Mesh(geom, mat);
        m.position.set(x, h * 0.5 + 1.5, z);
        this.scene.add(m);
        return m;
    },

    rebuildShiftFlora() {
        if (!this.shiftGroup || typeof THREE === 'undefined') return;
        this._redwoodGrove?.dispose?.();
        this._redwoodGrove = null;
        while (this.shiftGroup.children.length) this.shiftGroup.remove(this.shiftGroup.children[0]);
        const seed = GameState.shiftCount * 97 + 13;
        const maxTrees = 900;
        const cx = Math.round(GameState.x / 400) * 400;
        const cz = Math.round(GameState.z / 400) * 400;
        const biomeNow = typeof RelativityTimeSystem !== 'undefined' ? RelativityTimeSystem.getBiome(GameState.x, GameState.z) : 'DARK_FOREST';
        this._lastFloraBiome = biomeNow;
        const dummy = new THREE.Object3D();

        if (biomeNow === 'ENDLESS_DUNES' && typeof ProceduralForestSystem !== 'undefined') {
            const pMats = ProceduralForestSystem.createBiomePropMaterials(THREE);
            const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
            rockGeo.scale(1.45, 0.65, 1.15);
            const rockInst = new THREE.InstancedMesh(rockGeo, pMats.desertRockMat, 180);
            const humpGeo = new THREE.SphereGeometry(0.85, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.5);
            humpGeo.scale(1.4, 0.45, 1.1);
            const humpInst = new THREE.InstancedMesh(humpGeo, pMats.desertSandMat, 260);
            let rPlaced = 0, hPlaced = 0;
            for (let i = 0; i < 440; i++) {
                const a = ((i * 137.508 + seed) % 360) * Math.PI / 180;
                const r = 18 + Math.sqrt((i + 1) / 440) * 800;
                const tx = cx + Math.cos(a) * r, tz = cz + Math.sin(a) * r;
                if (this.isPointInSettlementPlaza && this.isPointInSettlementPlaza(tx, tz)) continue;
                const ty = this.sampleGroundHeight ? this.sampleGroundHeight(tx, tz) : 0;
                const s = 0.7 + ((i * 23) % 10) * 0.14;
                dummy.position.set(tx - cx, ty - 0.04, tz - cz);
                dummy.scale.set(s, s * 0.85, s);
                dummy.rotation.set(((i % 5) - 2) * 0.08, i * 0.9, ((i % 3) - 1) * 0.08);
                dummy.updateMatrix();
                if (i % 5 < 2 && rPlaced < 180) rockInst.setMatrixAt(rPlaced++, dummy.matrix);
                else if (hPlaced < 260) humpInst.setMatrixAt(hPlaced++, dummy.matrix);
            }
            rockInst.count = rPlaced; rockInst.position.set(cx, 0, cz); rockInst.instanceMatrix.needsUpdate = true; rockInst.computeBoundingSphere();
            humpInst.count = hPlaced; humpInst.position.set(cx, 0, cz); humpInst.instanceMatrix.needsUpdate = true; humpInst.computeBoundingSphere();
            this.shiftGroup.add(rockInst, humpInst);
            this._floraChunkOrigin = { x: cx, z: cz };
            return;
        }

        if (biomeNow === 'MOUNTAIN_RING' && typeof ProceduralForestSystem !== 'undefined') {
            const pMats = ProceduralForestSystem.createBiomePropMaterials(THREE);
            const cragGeo = new THREE.ConeGeometry(2.6, 5.4, 7, 2);
            cragGeo.translate(0, 1.8, 0);
            const cragInst = new THREE.InstancedMesh(cragGeo, pMats.alpineCragMat, 220);
            const bldGeo = new THREE.DodecahedronGeometry(0.45, 0);
            bldGeo.scale(1.35, 0.6, 1.15);
            const bldInst = new THREE.InstancedMesh(bldGeo, pMats.alpineCragMat, 340);
            const aspCfg = this.getAspectConfig ? this.getAspectConfig() : null;
            let cPlaced = 0, bPlaced = 0;
            for (let i = 0; i < 650; i++) {
                const a = ((i * 137.508 + seed) % 360) * Math.PI / 180;
                const r = 24 + Math.sqrt((i + 1) / 650) * 950;
                const tx = cx + Math.cos(a) * r, tz = cz + Math.sin(a) * r;
                if (this.isPointInSettlementPlaza && this.isPointInSettlementPlaza(tx, tz)) continue;
                if (typeof TileGrid5x5 !== 'undefined' && TileGrid5x5.isPointOnAnchoredRoad(tx, tz)) continue;
                const ty = this.sampleGroundHeight ? this.sampleGroundHeight(tx, tz) : 0;
                const norm = this.sampleGroundHeight ? ProceduralForestSystem.sampleTerrainNormal(tx, tz, this.sampleGroundHeight, 1.5) : { x: 0, y: 1, z: 0 };
                const asp = ProceduralForestSystem.computeSlopeAspectFactor(norm, aspCfg, tx, tz);
                const s = (0.75 + ((i * 17) % 10) * 0.14) * asp.scaleMult;
                dummy.position.set(tx - cx, ty - 0.1, tz - cz);
                dummy.scale.set(s, s * (0.8 + (i % 4) * 0.18), s);
                dummy.rotation.set(((i % 5) - 2) * 0.06, i * 0.85, ((i % 3) - 1) * 0.06);
                dummy.updateMatrix();
                // Dry sunny slopes expose more crags/boulders; poleward slopes soften scree
                if (i % 3 === 0 && cPlaced < 220) cragInst.setMatrixAt(cPlaced++, dummy.matrix);
                else if (bPlaced < 340) bldInst.setMatrixAt(bPlaced++, dummy.matrix);
            }
            cragInst.count = cPlaced; cragInst.position.set(cx, 0, cz); cragInst.instanceMatrix.needsUpdate = true; cragInst.computeBoundingSphere();
            bldInst.count = bPlaced; bldInst.position.set(cx, 0, cz); bldInst.instanceMatrix.needsUpdate = true; bldInst.computeBoundingSphere();
            this.shiftGroup.add(cragInst, bldInst);
            this._floraChunkOrigin = { x: cx, z: cz };
            return;
        }

        if (typeof ProceduralForestSystem !== 'undefined' && typeof ProceduralForestSystem.createRedwoodGroveSystem === 'function') {
            const trees = [];
            const aspCfg = this.getAspectConfig ? this.getAspectConfig() : null;
            const tRand = typeof makeForestSeededRandom === 'function' ? makeForestSeededRandom(seed + 409) : (() => 0.5);
            for (let i = 0; i < 2400 && trees.length < maxTrees; i++) {
                const a = ((i * 137.508 + seed) % 360) * Math.PI / 180;
                const r = 34 + Math.sqrt((i + 1) / 2400) * 1400;
                const tx = cx + Math.cos(a) * r;
                const tz = cz + Math.sin(a) * r;
                if (Math.hypot(tx, tz) > WORLD_SCALE.FOREST_RADIUS) continue;
                if (this.isPointInSettlementPlaza && this.isPointInSettlementPlaza(tx, tz)) continue;
                if (typeof TileGrid5x5 !== 'undefined' && TileGrid5x5.isPointOnAnchoredRoad(tx, tz)) continue;
                const norm = this.sampleGroundHeight ? ProceduralForestSystem.sampleTerrainNormal(tx, tz, this.sampleGroundHeight, 1.5) : { x: 0, y: 1, z: 0 };
                const asp = ProceduralForestSystem.computeSlopeAspectFactor(norm, aspCfg, tx, tz);
                if (aspCfg && (aspCfg.aspectStrength ?? 1) > 0 && tRand() > Math.min(1.0, asp.densityMult * asp.speciesWeights.lushTree * 1.15)) continue;
                const ty = this.sampleGroundHeight ? this.sampleGroundHeight(tx, tz) - 0.12 : 0;
                const s = (0.72 + ((i * 19) % 10) * 0.08) * asp.scaleMult;
                const baseT = 0.86 + ((i * 13) % 10) * 0.028;
                const cRGB = aspCfg?.debugAspectColors
                    ? asp.debugRGB
                    : [baseT * asp.foliageRGB[0], baseT * asp.foliageRGB[1], baseT * asp.foliageRGB[2]];
                trees.push({
                    x: tx, y: ty, z: tz,
                    scaleXZ: s, scaleY: s * (0.9 + (i % 5) * 0.08) * (0.92 + 0.18 * asp.moistureNorm),
                    rotY: i * 0.7, phase: (i * 0.37) % (Math.PI * 2),
                    tint: baseT,
                    colorRGB: cRGB
                });
            }
            const fx = GameState.fxSettings || {};
            this._redwoodGrove = ProceduralForestSystem.createRedwoodGroveSystem(THREE, this.shiftGroup, {
                originX: cx, originZ: cz, gridDim: 6, tileSize: 520, trees,
                buttressLobes: fx.buttressLobes ?? 7,
                rootFlare: fx.rootFlare ?? 1.35,
                stripCount: fx.stripCount ?? 6,
                cardMode: 'sliced',
                lodDist: 95,
                cullDist: 980
            });
            this._floraChunkOrigin = { x: cx, z: cz };
            return;
        }
        let trunkGeo = null, trunkMat = null, canopyGeo = null, canopyMat = null;
        if (typeof ProceduralForestSystem !== 'undefined') {
            const mats = ProceduralForestSystem.createRedwoodMaterials(THREE);
            trunkGeo = ProceduralForestSystem.createFlutedTrunkGeometry(THREE, 0.72, 0.34, 16, 7, seed);
            canopyGeo = ProceduralForestSystem.createRedwoodCanopyGeometry(THREE, 16);
            trunkMat = mats?.barkMat || null;
            canopyMat = mats?.needleMat || null;
            if (canopyMat && typeof EnvMasterShaders !== 'undefined' && !canopyMat.userData?.hierarchicalWind) {
                EnvMasterShaders.injectHierarchicalWindAndBend(canopyMat, { maxHeight: 16.0, swayAmp: 0.14, branchAmp: 0.05, bendStrength: 0.45 });
            }
        }
        if (!trunkGeo && this.procLoader) {
            const oak = this.procLoader.instantiate('gnarled_dead_oak', { lod: 'LOW' });
            const oakMesh = oak.children.find(ch => ch.isMesh);
            if (oakMesh) {
                trunkGeo = oakMesh.geometry;
                trunkMat = oakMesh.material;
            }
        }
        if (!trunkGeo) {
            trunkGeo = new THREE.ConeGeometry(2.6, 10.5, 5);
            trunkGeo.translate(0, 5.25, 0);
            trunkMat = new THREE.MeshLambertMaterial({ color: 0x163024, flatShading: true });
        }

        const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
        trunkInst.castShadow = true;
        trunkInst.receiveShadow = true;
        const canopyInst = (canopyGeo && canopyMat) ? new THREE.InstancedMesh(canopyGeo, canopyMat, maxTrees) : null;
        if (canopyInst) {
            canopyInst.castShadow = true;
            canopyInst.receiveShadow = true;
        }

        let placed = 0;
        for (let i = 0; i < 1800 && placed < maxTrees; i++) {
            const a = ((i * 137.508 + seed) % 360) * Math.PI / 180;
            const r = 34 + Math.sqrt((i + 1) / 1800) * 1400;
            const tx = cx + Math.cos(a) * r;
            const tz = cz + Math.sin(a) * r;
            if (Math.hypot(tx, tz) > WORLD_SCALE.FOREST_RADIUS) continue;
            if (this.isPointInSettlementPlaza && this.isPointInSettlementPlaza(tx, tz)) continue;
            if (typeof TileGrid5x5 !== 'undefined' && TileGrid5x5.isPointOnAnchoredRoad(tx, tz)) continue;
            const ty = this.sampleGroundHeight ? this.sampleGroundHeight(tx, tz) - 0.12 : 0;
            const s = 0.72 + ((i * 19) % 10) * 0.08;
            dummy.position.set(tx - cx, ty, tz - cz);
            dummy.scale.set(s, s, s);
            dummy.rotation.y = i * 0.7;
            dummy.updateMatrix();
            trunkInst.setMatrixAt(placed, dummy.matrix);
            if (canopyInst) canopyInst.setMatrixAt(placed, dummy.matrix);
            placed++;
        }
        trunkInst.count = placed;
        trunkInst.position.set(cx, 0, cz);
        trunkInst.instanceMatrix.needsUpdate = true;
        trunkInst.computeBoundingSphere();
        this.shiftGroup.add(trunkInst);
        if (canopyInst) {
            canopyInst.count = placed;
            canopyInst.position.set(cx, 0, cz);
            canopyInst.instanceMatrix.needsUpdate = true;
            canopyInst.computeBoundingSphere();
            this.shiftGroup.add(canopyInst);
        }
        this._floraChunkOrigin = { x: cx, z: cz };
    },

    detonateBarrel() {
        if (this._tacticalBarrel) {
            this._tacticalBarrel.trigger();
            return true;
        }
        return false;
    },

    triggerPlayerAttack(forceMove = null) {
        let comboStep = 1;
        let swingDur = 0.62;
        if (this.playerKinematics) {
            const kind = this.playerKinematics.triggerAction(forceMove);
            if (!kind) return null;
            const cb = this.playerKinematics.state?.combo;
            comboStep = cb?.step || 1;
            swingDur = cb?.duration || 0.62;
            // If step was queued rather than started immediately, let advanceComboAndRoot transition it
            if (cb?.queuedNext && cb.time > 0.01) {
                return { started: false, queued: true, kind, step: comboStep, duration: swingDur };
            }
        }
        if (this._tacticalBarrel && this._tacticalBarrel.phase === 'idle') {
            if (Math.hypot(GameState.x - this._tacticalBarrel.pos.x, GameState.z - this._tacticalBarrel.pos.z) < 3.6) {
                this._tacticalBarrel.trigger();
            }
        }
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : null;
        if (typeof BetaSFX !== 'undefined' && BetaSFX.playSwing) {
            BetaSFX.playSwing(comboStep === 3 ? 0.80 : (comboStep === 2 ? 1.02 : 0.92), !fx || (fx.enabled && fx.swipeEnabled));
        }
        return { started: true, queued: false, kind: this.playerKinematics?.state?.combo?.kind || 'juicy_sword', step: comboStep, duration: swingDur };
    },

    // The streak behind a swing is where the outer part of the drawn blade has just been, so it starts, turns and
    // follows through exactly as the point does. Fast frames are filled in along the arc, not cut across it.
    traceBlade(cutting) {
        const kin = this.playerKinematics, rig = kin.rig, history = this._fxTrailHistory || (this._fxTrailHistory = []);
        const root = [rig.twoHandWeaponRoot, rig.oneHandWeaponRoot].find((r) => r?.visible);
        const last = this._bladeWas;
        if (!root) { this._bladeWas = null; history.length = 0; return; }
        const length = /spear/.test(kin.state.weaponType) ? 1.2 : /dagger/.test(kin.state.weaponType) ? 0.55 : 1.0;
        const now = { at: root.position.clone(), dir: new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion).normalize() };
        this._bladeWas = now;
        // a hit-stop or a held pose adds nothing; the streak just drains away
        const moved = last ? now.at.clone().addScaledVector(now.dir, length).distanceTo(last.at.clone().addScaledVector(last.dir, length)) : 0;
        if (!cutting || !last || moved < 0.05 || moved > 3) { history.splice(Math.max(0, history.length - 3)); return; }
        const turn = new THREE.Quaternion().setFromUnitVectors(last.dir, now.dir);
        for (let k = 1; k <= 3; k++) {
            const dir = last.dir.clone().applyQuaternion(new THREE.Quaternion().slerp(turn, k / 3)), at = last.at.clone().lerp(now.at, k / 3);
            history.unshift({ base: at.clone().addScaledVector(dir, length * 0.68), tip: at.addScaledVector(dir, length) });
        }
        history.length = Math.min(history.length, this._fxMaxSegs + 1);
    },

    initCombatFxHooks() {
        if (!this.scene || typeof THREE === 'undefined' || this._combatFxReady) return;
        this._combatFxReady = true;
        this._fxTrailHistory = [];
        this._fxMaxSegs = 30;
        const posArr = new Float32Array((this._fxMaxSegs + 1) * 2 * 3);
        const colArr = new Float32Array((this._fxMaxSegs + 1) * 2 * 3);
        const idxArr = [];
        for (let i = 0; i < this._fxMaxSegs; i++) {
            const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
            idxArr.push(a, b, c, b, d, c);
        }
        this._fxTrailGeo = new THREE.BufferGeometry();
        this._fxTrailGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        this._fxTrailGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
        this._fxTrailGeo.setIndex(idxArr);
        this._fxTrailGeo.setDrawRange(0, 0);
        this._fxTrailMat = new THREE.MeshBasicMaterial({
            vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending
        });
        this._fxTrailMesh = new THREE.Mesh(this._fxTrailGeo, this._fxTrailMat);
        this._fxTrailMesh.frustumCulled = false;
        this.scene.add(this._fxTrailMesh);

        this._fxSparks = [];
        this._fxSparkTimer = 0;
        this._hitStopTimer = 0;
        this._shakeIntensity = 0;
        const sGeo = new THREE.BoxGeometry(0.012, 0.012, 0.15); // a thin streak, laid along its flight
        this._fxSparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
        for (let i = 0; i < 14; i++) {
            const m = new THREE.Mesh(sGeo, this._fxSparkMat);
            m.visible = false;
            this.scene.add(m);
            this._fxSparks.push({ mesh: m, vel: new THREE.Vector3() });
        }

        this._shockwaves = [];
        this._lightningBolts = [];
        const swirlGeo = new THREE.RingGeometry(0.38, 0.56, 32, 1, 0, Math.PI * 1.45);
        swirlGeo.rotateX(-Math.PI / 2);
        this._dodgeSwirlMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending });
        this._dodgeSwirlMesh = new THREE.Mesh(swirlGeo, this._dodgeSwirlMat);
        this._dodgeSwirlMesh.visible = false;
        this.scene.add(this._dodgeSwirlMesh);
        if (typeof CombatVfxEngine !== 'undefined') {
            this._swipeRig = CombatVfxEngine.createSwipeRig(THREE, this.scene, {
                palette: GameState?.fxSettings?.swipePalette || 'gold',
                tileRepeat: GameState?.fxSettings?.swipeTileRepeat ?? 2.2
            });
            const animeEl = typeof document !== 'undefined' ? document.getElementById('anime-overlay') : null;
            if (animeEl) {
                if (typeof window !== 'undefined') { animeEl.width = window.innerWidth || 1280; animeEl.height = window.innerHeight || 720; }
                this._animeOverlay = CombatVfxEngine.createAnimeImpactOverlay(THREE, animeEl);
            }
        }
        if (typeof GatheringAndHitboxVfx !== 'undefined') {
            this._transientFx = GatheringAndHitboxVfx.createTransientFxManager(THREE, this.scene);
            this._hitboxPair = GatheringAndHitboxVfx.createHitboxDebugPair(THREE, this.scene);
        }
        if (typeof SpeedSenseEngine !== 'undefined' && typeof document !== 'undefined') {
            const slCanvas = document.getElementById('speedlines-canvas');
            if (slCanvas && typeof window !== 'undefined') { slCanvas.width = window.innerWidth || 1280; slCanvas.height = window.innerHeight || 720; }
            this._speedLinesRenderer = slCanvas ? SpeedSenseEngine.createSpeedLinesRenderer(slCanvas) : null;
        }
        this._impactFrames = 0;
        this._heartbeatTimer = 0;
    },

    spawnDamagePopup(worldPos, dmg, isCrit = false) {
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : null;
        if (!fx?.enabled || !fx?.damagePopupsEnabled || !this.camera || typeof document === 'undefined') return;
        const container = document.getElementById('hud-combat-popups');
        if (!container) return;
        const v = new THREE.Vector3(worldPos.x || 0, (worldPos.y ?? 1.2) + 0.5, worldPos.z || 0);
        if (typeof v.project === 'function') v.project(this.camera);
        if (v.z > 1) return;
        const x = (v.x * 0.5 + 0.5) * (window.innerWidth || 1280);
        const y = (-v.y * 0.5 + 0.5) * (window.innerHeight || 720);
        const el = document.createElement('div');
        el.className = 'beta-dmg-popup';
        el.style.left = `${x + (Math.random() - 0.5) * 18}px`;
        el.style.top = `${y - 12}px`;
        el.style.color = isCrit ? '#fb7185' : '#fde047';
        el.style.fontSize = isCrit ? '20px' : '14px';
        el.textContent = isCrit ? `CRIT ${Math.round(dmg)}` : `${Math.round(dmg)}`;
        if (typeof HudJuice !== 'undefined') HudJuice.number(el, dmg, isCrit);
        container.appendChild(el);
        setTimeout(() => el.remove?.(), 720);
    },

    triggerActorHitJuice(entity, dmg = 34, isThreat = false) {
        if (!entity) return;
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : null;
        const hitPos = { x: entity.x, y: 1.15, z: entity.z };
        this.triggerImpactVfx(hitPos, dmg);
        if (typeof BetaSFX !== 'undefined' && BetaSFX.playWhack) BetaSFX.playWhack(dmg >= 50 ? 1.25 : 1.0);
        if (!fx || !fx.enabled) return;
        const mesh = isThreat ? this.threatMeshes?.[entity.id] : this.actorMeshes?.[entity.id];
        if (mesh && typeof CombatVfxEngine !== 'undefined') {
            CombatVfxEngine.applyActorHitJuice(mesh, {
                flash: false,       // Combat.impact lights the wound; a whole body gone white is a cartoon
                squash: false,      // Reactions reels the body itself
                flinch: 0
            });
        }
        if (fx.shockwavesEnabled && typeof CombatVfxEngine !== 'undefined') {
            const sw = CombatVfxEngine.spawnShockwave(THREE, this.scene, { x: entity.x, y: 0.06, z: entity.z }, 1.9 * (fx.effectScale ?? 1.0), 0xfbbf24);
            if (sw) this._shockwaves.push(sw);
        }
        if (fx.lightningOnHit && typeof CombatVfxEngine !== 'undefined') {
            const sky = { x: entity.x + (Math.random() - 0.5) * 0.7, y: 6.2, z: entity.z + (Math.random() - 0.5) * 0.7 };
            const lb = CombatVfxEngine.spawnLightningBolt(THREE, this.scene, this.camera, sky, hitPos);
            if (lb) this._lightningBolts.push(lb);
            BetaSFX?.blink?.();
        }
        if (fx.animeImpactEnabled && this._animeOverlay) {
            this._animeOverlay.trigger(this.camera, hitPos);
        }
        if (fx.impactFrameEnabled) this._impactFrames = 2;
        if (fx.splatterDecalsEnabled && this._transientFx) {
            const gy = this.sampleGroundHeight ? this.sampleGroundHeight(entity.x, entity.z) : 0;
            this._transientFx.spawnDecal(entity.x, gy, entity.z, isThreat ? 0x3a0708 : 0x4a0a0a);
        }
        this.spawnDamagePopup(hitPos, dmg, dmg >= 50);
    },

    triggerResourceHitJuice(node, res) {
        if (!node || !res) return;
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : {};
        const gy = this.sampleGroundHeight ? this.sampleGroundHeight(node.x, node.z) : 0;
        const hitPos = { x: node.x, y: gy + 1.0, z: node.z };
        this.triggerImpactVfx(hitPos, res.damage || 25);
        if (fx.impactFrameEnabled) this._impactFrames = res.broken ? 3 : 2;
        if (typeof BetaSFX !== 'undefined' && BetaSFX.playClink) BetaSFX.playClink(1 - (res.hpFrac ?? 1));
        const fm = this.floraMeshes?.[node.id];
        if (fm?.userData?.nodeParts && typeof GatheringAndHitboxVfx !== 'undefined') {
            fm.userData.nodeParts.flashTimer = 0.095;
            fm.userData.nodeParts.recoilTilt = -0.28;
            fm.userData.nodeParts.squashTimer = 0.14;
            if (fx.mercyFramesEnabled && !res.broken) fm.userData.nodeParts.mercyTimer = 0.35;
            GatheringAndHitboxVfx.syncGatherableNodeVisuals(fm, res.hpFrac ?? 1, {
                cracks: fx.oreCracksEnabled !== false,
                oreGlints: fx.oreGlintsEnabled !== false
            });
        }
        if (res.broken && this._transientFx) {
            this._transientFx.spawnShatterChunks(hitPos, node.rockColor || 0x574c3e, 10);
            this._transientFx.spawnArcingLoot(
                { x: node.x, y: gy, z: node.z },
                () => ({ x: GameState.x, y: this.sampleGroundHeight ? this.sampleGroundHeight(GameState.x, GameState.z) : 0, z: GameState.z }),
                node.color || 0x22d3ee,
                () => { BetaSFX?.coin?.(); }
            );
        }
        this.spawnDamagePopup(hitPos, res.damage || 25, Boolean(res.broken));
    },

    triggerParryFeedback(grade = 'perfect') {
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : {};
        const isPerfect = grade === 'perfect';
        const gy = this.sampleGroundHeight ? this.sampleGroundHeight(GameState.x, GameState.z) : 0;
        const clashPos = {
            x: GameState.x + Math.sin(GameState.heading) * 1.1,
            y: gy + 1.05,
            z: GameState.z + Math.cos(GameState.heading) * 1.1
        };
        if (typeof BetaSFX !== 'undefined' && BetaSFX.playParryClang) BetaSFX.playParryClang(isPerfect);
        if (fx.hitStopEnabled) this._hitStopTimer = Math.max(this._hitStopTimer || 0, isPerfect ? 0.14 : 0.08);
        this.triggerImpactVfx(clashPos, isPerfect ? 55 : 30);
        this._transientFx?.spawnLightRing(clashPos, isPerfect ? 0x6ee7b7 : 0xfef08a, isPerfect ? 4.2 : 2.6, 0.45);
        this.spawnDamagePopup(clashPos, isPerfect ? 100 : 50, isPerfect);
    },

    spawnJumpPuffRing() {
        const gy = this.sampleGroundHeight ? this.sampleGroundHeight(GameState.x, GameState.z) : 0;
        this._transientFx?.spawnLightRing?.({ x: GameState.x, y: gy + (GameState.y || 0) + 0.1, z: GameState.z }, 0x00f5d4, 2.2, 0.35);
    },

    triggerLevelUpJuice() {
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : {};
        if (fx.levelUpJuiceEnabled === false) return;
        if (typeof BetaSFX !== 'undefined' && BetaSFX.playLevelUpChime) BetaSFX.playLevelUpChime();
        const gy = this.sampleGroundHeight ? this.sampleGroundHeight(GameState.x, GameState.z) : 0;
        this._transientFx?.triggerLevelUpPillarAndRings?.({ x: GameState.x, y: gy, z: GameState.z });
        if (typeof document !== 'undefined') {
            const burst = document.getElementById('levelup-burst');
            if (burst) { burst.classList.add('burst-active'); setTimeout(() => burst.classList.remove('burst-active'), 850); }
        }
        this._shakeIntensity = Math.max(this._shakeIntensity || 0, 0.22);
    },

    grantPlayerXp(amount = 0) {
        if (typeof GatheringAndHitboxEngine === 'undefined' || !GameState || amount <= 0) return null;
        if (!this._luState) {
            this._luState = GatheringAndHitboxEngine.createLevelUpState({
                level: GameState.level || 1, xp: GameState.xp || 0, xpToNext: GameState.xpToNext || 100,
                str: GameState.str || 12, spd: GameState.spdStat || 6, maxHp: GameState.maxHp || 100, hp: GameState.hp || 100
            });
        }
        const res = GatheringAndHitboxEngine.grantXp(this._luState, amount, GameState.fxSettings?.levelUpJuiceEnabled !== false);
        GameState.xp = this._luState.xp;
        if (res.leveledNow) {
            GameState.level = this._luState.level; GameState.xpToNext = this._luState.xpToNext;
            GameState.str = this._luState.str; GameState.spdStat = this._luState.spd;
            GameState.maxHp = this._luState.maxHp; GameState.hp = Math.min(GameState.maxHp, GameState.hp + 30);
            BetaUI?.toast?.(`LEVEL ${GameState.level}! (+3 STR, +1 SPD, +15 Max Vitae)`);
        }
        return res;
    },

    triggerImpactVfx(impactPos, dmg = 45) {
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : null;
        if (!fx || !fx.enabled) return;
        const gScale = Math.max(0.2, fx.effectScale ?? 1.0);
        if (fx.hitStopEnabled && (fx.hitStopMs ?? 55) > 0) {
            const ms = Math.min(65, 25 + Math.max(0, dmg - 20) * 0.55) * ((fx.hitStopMs || 55) / 55);
            this._hitStopTimer = Math.max(this._hitStopTimer || 0, ms / 1000);
        }
        if (fx.shakeEnabled && (fx.shakeScale ?? 1.0) > 0) {
            this._shakeIntensity = Math.min(0.45, (0.11 + Math.min(0.14, dmg * 0.0012)) * (fx.shakeScale ?? 1.0) * gScale);
        }
        if (fx.sparksEnabled && this._fxSparks?.length && impactPos) {
            const spdScale = Math.max(0.25, (fx.sparkIntensity ?? 1.0) * gScale);
            this._fxSparkTimer = 0.42;
            for (let i = 0; i < this._fxSparks.length; i++) {
                const sp = this._fxSparks[i];
                const ang = (i / this._fxSparks.length) * Math.PI * 2 + Math.random() * 0.45;
                const spd = (1.8 + Math.random() * 2.8) * spdScale;
                sp.mesh.position.set(impactPos.x || 0, impactPos.y ?? 1.0, impactPos.z || 0);
                sp.mesh.scale.setScalar(gScale);
                sp.mesh.visible = true;
                sp.vel.set(Math.cos(ang) * spd, (2.2 + Math.random() * 2.4) * spdScale, Math.sin(ang) * spd);
                sp.mesh.lookAt(sp.mesh.position.x + sp.vel.x, sp.mesh.position.y + sp.vel.y, sp.mesh.position.z + sp.vel.z);
            }
        }
    },

    muzzleFlash() {
        const gun = this.playerKinematics?.rig?.twoHandWeaponRoot;
        if (!gun || !this.scene) return;
        if (!this._muzzle) {
            this._muzzle = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
            this._muzzle.scale.set(1, 1, 2.2);
            this.scene.add(this._muzzle);
        }
        gun.updateWorldMatrix(true, false);
        gun.getWorldPosition(this._muzzle.position);
        gun.getWorldQuaternion(this._muzzle.quaternion);
        this._muzzle.position.add(new THREE.Vector3(0, 0.022, 0.82).applyQuaternion(this._muzzle.quaternion));
        this._muzzle.userData.left = 0.06;
        this._muzzle.visible = true;
        this._shakeIntensity = Math.max(this._shakeIntensity || 0, 0.07);
    },

    stepCombatFx(dt) {
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : null;
        const active = Boolean(fx && fx.enabled);
        const c = this.playerKinematics?.state?.combo;

        // a shot flashes at the muzzle; the spray of melee sparks belongs to blades
        if (c?.lastImpactPos && c.kind === 'juicy_firearm') {
            this.muzzleFlash();
            c.lastImpactPos = null;
        }
        if (this._muzzle?.visible) { this._muzzle.userData.left -= dt; if (this._muzzle.userData.left <= 0) this._muzzle.visible = false; }
        // sparks mean steel met something: a swing through empty air gets none (real hits raise their own),
        // only a hammer coming down on the ground, or a foe standing where the blow lands
        if (c?.lastImpactPos) {
            const at = c.lastImpactPos, met = c.kind === 'juicy_hammer' || (typeof FXDirector !== 'undefined' && FXDirector.foes(at.x, at.z, 1.6).length > 0);
            if (met) this.triggerImpactVfx(at, c.hitDamage || 48);
            c.lastImpactPos = null;
        }

        const wp = this.playerKinematics?.state?.weaponPhysics;
        if (wp?.hitStopDurPending > 0 && active && fx.hitStopEnabled) {
            this._hitStopTimer = Math.max(this._hitStopTimer || 0, wp.hitStopDurPending);
            wp.hitStopDurPending = 0;
        }
        const slashEv = this.playerKinematics?.consumeSlashEvent?.();
        // a held weapon draws its own streak from the blade itself; the ready-made arc is for everything else
        const heldBlade = this.playerKinematics?.rig && /sword|axe|dagger|mace|hammer|spear/.test(this.playerKinematics.state.weaponType || '');
        if (slashEv && !heldBlade && !(typeof Leafborn !== 'undefined' && Leafborn.left > 0) && this._swipeRig && typeof CombatVfxEngine !== 'undefined' && (!fx || (fx.enabled && fx.swipeEnabled !== false))) {
            const gy = this.sampleGroundHeight ? this.sampleGroundHeight(GameState.x, GameState.z) : 0;
            this._fxTrailHistory = [];
            CombatVfxEngine.triggerSwipe(this._swipeRig, {
                worldPos: { x: GameState.x, y: gy, z: GameState.z },
                yaw: GameState.heading,
                swingDir: slashEv.swingDir ?? 1,
                reach: (slashEv.reach ?? 1.15) * (fx?.effectScale ?? 1.0),
                arcRad: slashEv.arcRad ?? 1.60,
                swingDur: slashEv.swingDur ?? 0.26,
                lingerDur: slashEv.lingerDur ?? 0.20,
                impactAt: slashEv.impactAt ?? 0.42,
                tilt: slashEv.tilt ?? 0.16,
                isCrit: Boolean(slashEv.isCrit),
                // the arc is the blade's path; sparks and the flash of a hit need something in reach to hit
                contact: typeof FXDirector === 'undefined' || FXDirector.foes(GameState.x, GameState.z, 2.8).length > 0
            });
        }
        const crowBlade = typeof Leafborn !== 'undefined' && Leafborn.left > 0;      // the feather sword draws its own cut
        const useSwipeOverlay = Boolean(!crowBlade && !heldBlade && active && fx.swipeEnabled !== false && this._swipeRig);
        if (this._fxTrailMesh && this._fxTrailGeo) {
            const cut = this.playerKinematics?.state?.actionAttack, cutting = c?.trailActive || (cut?.active && cut.u > 0.28 && cut.u < 0.68);
            if (heldBlade) this.traceBlade(active && fx.trailsEnabled && !crowBlade && cutting);
            else if (active && fx.trailsEnabled && !useSwipeOverlay && c?.trailActive && this.playerKinematics?.rig) {
                if (wp && wp.baseWorld && wp.tipWorld && typeof getWeaponCategoryForType === 'function' && getWeaponCategoryForType(this.playerKinematics.state.weaponType)) {
                    this._fxTrailHistory.unshift({ base: wp.baseWorld.clone(), tip: wp.tipWorld.clone() });
                    if (this._fxTrailHistory.length > 13) this._fxTrailHistory.pop();
                } else {
                    const wCfg = (typeof WEAPON_CONFIGS !== 'undefined' ? WEAPON_CONFIGS[this.playerKinematics.state.weaponType] : null) || { isTwoHand: true, bladeLen: 1.15 };
                    const activeRoot = wCfg.isTwoHand ? this.playerKinematics.rig.twoHandWeaponRoot : this.playerKinematics.rig.oneHandWeaponRoot;
                    if (activeRoot) {
                        const basePt = new THREE.Vector3(0, 0, 0.08).applyQuaternion(activeRoot.quaternion).add(activeRoot.position);
                        const tipPt = new THREE.Vector3(0, 0, wCfg.bladeLen || 1.15).applyQuaternion(activeRoot.quaternion).add(activeRoot.position);
                        this._fxTrailHistory.unshift({ base: basePt, tip: tipPt });
                        if (this._fxTrailHistory.length > 13) this._fxTrailHistory.pop();
                    }
                }
            } else if (this._fxTrailHistory?.length > 0) {
                this._fxTrailHistory.pop();
            }
            const segs = Math.max(0, (this._fxTrailHistory?.length || 0) - 1);
            this._fxTrailMesh.visible = !crowBlade && active && fx.trailsEnabled && !useSwipeOverlay && segs > 0;
            if (this._fxTrailMesh.visible) {
                const tInt = Math.min(2.0, (fx.trailIntensity ?? 1.0) * (fx.effectScale ?? 1.0));
                this._fxTrailMat.opacity = Math.min(1.0, (heldBlade ? 0.42 : 0.72) * tInt);
                const attr = this._fxTrailGeo.attributes.position;
                const colAttr = this._fxTrailGeo.attributes.color;
                const len = Math.max(1, this._fxTrailHistory.length - 1);
                for (let i = 0; i < this._fxTrailHistory.length; i++) {
                    const fade = Math.max(0, 1 - i / len);
                    attr.setXYZ(i * 2, this._fxTrailHistory[i].base.x, this._fxTrailHistory[i].base.y, this._fxTrailHistory[i].base.z);
                    attr.setXYZ(i * 2 + 1, this._fxTrailHistory[i].tip.x, this._fxTrailHistory[i].tip.y, this._fxTrailHistory[i].tip.z);
                    colAttr.setXYZ(i * 2, 0.95 * fade, 0.52 * fade, 0.14 * fade);
                    colAttr.setXYZ(i * 2 + 1, 1.0 * fade, 0.92 * fade, 0.65 * fade);
                }
                this._fxTrailGeo.setDrawRange(0, segs * 6);
                attr.needsUpdate = true;
                colAttr.needsUpdate = true;
            } else {
                this._fxTrailGeo.setDrawRange(0, 0);
            }
        }

        if (this._fxSparkTimer > 0 && this._fxSparks) {
            this._fxSparkTimer = Math.max(0, this._fxSparkTimer - dt);
            const showSparks = active && fx.sparksEnabled && this._fxSparkTimer > 0;
            for (let i = 0; i < this._fxSparks.length; i++) {
                const sp = this._fxSparks[i];
                sp.vel.y -= 9.8 * dt;
                sp.mesh.position.addScaledVector(sp.vel, dt);
                sp.mesh.visible = showSparks;
            }
        } else if (this._fxSparks && !active) {
            for (const sp of this._fxSparks) sp.mesh.visible = false;
        }

        if (this._shakeIntensity > 0) {
            this._shakeIntensity = Math.max(0, this._shakeIntensity - dt * 0.95);
        }
        if (this._dodgeSwirlMesh && this._dodgeSwirlMat && this.playerKinematics?.state?.dodge) {
            const dg = this.playerKinematics.state.dodge;
            this._dodgeSwirlMesh.visible = active && fx.swirlEnabled !== false && dg.active && dg.swirlAlpha > 0.02;
            if (this._dodgeSwirlMesh.visible) {
                const pPos = this.playerKinematics.state.pelvisWorldPos || { x: GameState.x, y: 0.85, z: GameState.z };
                this._dodgeSwirlMesh.position.set(pPos.x, pPos.y + 0.08, pPos.z);
                this._dodgeSwirlMesh.rotation.y = dg.kind === 'back' ? this.playerKinematics.state.yaw + Math.PI * 0.28 : this.playerKinematics.state.yaw;
                this._dodgeSwirlMat.opacity = dg.swirlAlpha;
            }
        }
        if (typeof CombatVfxEngine !== 'undefined') {
            if (this._swipeRig) {
                CombatVfxEngine.updateSwipe(THREE, this._swipeRig, dt, {
                    enabled: active && fx.swipeEnabled !== false,
                    palette: fx?.swipePalette || 'gold',
                    arcWidth: fx?.swipeArcWidth ?? 0.78,
                    tileRepeat: fx?.swipeTileRepeat ?? 2.2,
                    opacityScale: fx?.trailIntensity ?? 1.0,
                    reach: 1.15 * (fx?.effectScale ?? 1.0)
                });
            }
            if (this._shockwaves?.length) CombatVfxEngine.stepShockwaves(this.scene, this._shockwaves, dt);
            if (this._lightningBolts?.length) CombatVfxEngine.stepLightningBolts(this.scene, this._lightningBolts, dt);
            if (this.actorMeshes) {
                for (const m of Object.values(this.actorMeshes)) {
                    if (m?.visible && m.userData?._hitJuice) CombatVfxEngine.stepActorHitJuice(m, dt);
                }
            }
            if (this.threatMeshes) {
                for (const m of Object.values(this.threatMeshes)) {
                    if (m?.visible && m.userData?._hitJuice) CombatVfxEngine.stepActorHitJuice(m, dt);
                }
            }
        }
        this._animeOverlay?.step?.(dt);
        this._mapleAutumnVfx?.update?.(dt);
        this._transientFx?.step?.(dt, this.camera, typeof GameState !== 'undefined' ? { x: GameState.x, z: GameState.z } : null);
        if (this._luState?.active && typeof GatheringAndHitboxEngine !== 'undefined') {
            const lStep = GatheringAndHitboxEngine.stepLevelUpState(this._luState, dt);
            if (lStep.climaxTriggered) {
                GameState.level = this._luState.level; GameState.xp = this._luState.xp; GameState.xpToNext = this._luState.xpToNext;
                GameState.str = this._luState.str; GameState.spdStat = this._luState.spd;
                GameState.maxHp = this._luState.maxHp; GameState.hp = Math.min(GameState.maxHp, GameState.hp + 30);
                this.triggerLevelUpJuice();
                BetaUI?.toast?.(`⭐ LEVEL UP! LV ${GameState.level} (+3 STR, +1 SPD, +15 Max Vitae)`);
            }
        }
        if (typeof document !== 'undefined') {
            const wrap = document.getElementById('viewport-wrap');
            if (wrap) {
                if (this._impactFrames > 0) {
                    wrap.classList.toggle('impact-frame', this._impactFrames % 2 === 0);
                    wrap.classList.toggle('impact-frame-invert', this._impactFrames % 2 === 1);
                    this._impactFrames--;
                } else {
                    wrap.classList.remove('impact-frame', 'impact-frame-invert');
                }
            }
            const lowVig = document.getElementById('low-health-vignette');
            if (lowVig && typeof GameState !== 'undefined') {
                const isLow = Boolean(fx?.lowHealthVignetteEnabled) && GameState.hp > 0 && (GameState.hp / Math.max(1, GameState.maxHp)) <= 0.30;
                if (isLow) {
                    this._heartbeatTimer = (this._heartbeatTimer || 0) - dt;
                    if (this._heartbeatTimer <= 0) {
                        this._heartbeatTimer = 0.95;
                        BetaSFX?.playHeartbeat?.();
                    }
                    const nowSec = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
                    lowVig.style.opacity = (0.45 + Math.pow(Math.max(0, Math.sin(nowSec * 6.5)), 2) * 0.55).toFixed(2);
                } else {
                    lowVig.style.opacity = '0';
                }
            }
        }
        if (this._hitboxPair && typeof GameState !== 'undefined') {
            const showHb = Boolean(fx?.enabled && fx?.hitboxesEnabled);
            this._hitboxPair.hitboxWire.visible = showHb;
            this._hitboxPair.hurtboxWire.visible = showHb;
            if (showHb) {
                const gy = this.sampleGroundHeight ? this.sampleGroundHeight(GameState.x, GameState.z) : 0;
                this._hitboxPair.hitboxWire.position.set(
                    GameState.x + Math.sin(GameState.heading) * 1.45,
                    gy + (GameState.y || 0) + 0.95,
                    GameState.z + Math.cos(GameState.heading) * 1.45
                );
                const nearF = typeof FloraSystem !== 'undefined' ? FloraSystem.findNearest?.(GameState.x, GameState.z, 12) : null;
                const nearA = typeof WorldNodesSystem !== 'undefined' ? WorldNodesSystem.findNearestActor?.(GameState.x, GameState.z, 12) : null;
                const tgt = nearA || nearF;
                if (tgt) {
                    const tgy = this.sampleGroundHeight ? this.sampleGroundHeight(tgt.x, tgt.z) : 0;
                    this._hitboxPair.hurtboxWire.position.set(tgt.x, tgy + 0.9, tgt.z);
                } else {
                    this._hitboxPair.hurtboxWire.visible = false;
                }
            }
        }
    },

    applyPlayerLimbDamage(limbId, dmgAmount) {
        if (!limbId || !GameState.limbs) return { severed: false };
        const prev = GameState.limbs[limbId] ?? 100;
        const next = Math.max(-100, prev - Math.abs(dmgAmount));
        GameState.limbs[limbId] = next;
        let res = { severed: false, limbId };
        if (this.playerKinematics && typeof this.playerKinematics.damageLimb === 'function') {
            res = this.playerKinematics.damageLimb(limbId, Math.abs(dmgAmount));
            const mob = this.playerKinematics.getMobility();
            GameState.bleedingLimbs = Math.round(mob.bleedingTotal);
        } else if (prev > -100 && next <= -100) {
            res.severed = true;
        }
        return res;
    },

    sampleWallRay(wx, wy, wz, dx, dz, maxDist = 1.4) {
        if (typeof WallRunEngine !== 'undefined') {
            return WallRunEngine.raycastSettlementWalls(wx, wy, wz, dx, dz, maxDist, this.houseNodes);
        }
        return { hit: false, dist: Infinity, nx: 0, nz: 0 };
    },

    // Stone blocks by the start square to run at: two low walls to vault, two ledges to climb.
    buildParkourYard() {
        const stone = new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 0.95 });
        this.parkourYard = [[7, 10, 1.2, 0.2, 0.9], [7, 6, 1.2, 0.2, 1.1], [11.5, 10, 1.6, 1.4, 1.8], [11.5, 4.5, 1.6, 1.4, 2.5]].map(([x, z, halfW, halfD, h]) => {
            const ground = this.sampleGroundHeight ? this.sampleGroundHeight(x, z) : 0;
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, h + 0.4, halfD * 2), stone);
            mesh.position.set(x, ground + h / 2 - 0.2, z);
            mesh.castShadow = true; mesh.receiveShadow = true;
            this.scene.add(mesh);
            (this.parkourMeshes = this.parkourMeshes || []).push(mesh);
            // the samplers pad boxes by 0.25, so these are drawn in by the same amount
            return { cx: x, cz: z, ux: 1, uz: 0, fx: 0, fz: 1, halfW: halfW - 0.2, halfD: Math.max(0, halfD - 0.2), topY: ground + h, tag: 'parkour_yard' };
        });
    },

    getExtraSolidObstacles() {
        const obs = [...(this.parkourYard || [])];
        if (this._outpostState?.structures?.length) {
            for (const st of this._outpostState.structures) {
                if (!st?.position) continue;
                obs.push({ kind: 'circle', x: st.position.x, z: st.position.z, r: Math.max(0.9, (st.def?.radius || 2.0) * 0.85), topY: 5.5, tag: 'outpost' });
            }
        }
        if (typeof WorldNodesSystem !== 'undefined') {
            for (const c of (WorldNodesSystem.cages || [])) {
                obs.push({ cx: c.x, cz: c.z, ux: 1, uz: 0, fx: 0, fz: 1, halfW: 1.25, halfD: 1.25, topY: 3.0, tag: 'cage' });
            }
            for (const b of (WorldNodesSystem.questBoards || [])) {
                obs.push({ cx: b.x, cz: b.z, ux: 1, uz: 0, fx: 0, fz: 1, halfW: 0.90, halfD: 0.35, topY: 2.5, tag: 'job_board' });
            }
        }
        if (typeof SANCTUARIES !== 'undefined') {
            if (SANCTUARIES.world_tree) obs.push({ kind: 'circle', x: SANCTUARIES.world_tree.x, z: SANCTUARIES.world_tree.z, r: 6, topY: 40.0, tag: 'world_tree' });
            if (SANCTUARIES.epitaph && GameState.epitaphFound) obs.push({ kind: 'circle', x: SANCTUARIES.epitaph.x, z: SANCTUARIES.epitaph.z, r: 2.6, topY: 9.0, tag: 'sanctuary' });
            if (SANCTUARIES.aegis_rest) obs.push({ kind: 'circle', x: SANCTUARIES.aegis_rest.x, z: SANCTUARIES.aegis_rest.z, r: 2.6, topY: 9.0, tag: 'sanctuary' });
            if (SANCTUARIES.beacon_city) obs.push({ kind: 'circle', x: SANCTUARIES.beacon_city.x, z: SANCTUARIES.beacon_city.z, r: 2.6, topY: 10.0, tag: 'sanctuary' });
        }
        if (typeof OldGrowth !== 'undefined') obs.push(...OldGrowth.obstacles());
        if (typeof Opening !== 'undefined') obs.push(...Opening.obstacles());
        return obs;
    },

    resolveSolidCollisions(pos, vel = null, radius = 0.42) {
        if (typeof WallRunEngine === 'undefined' || !WallRunEngine.resolveSolidBuildingCollisions) {
            return { collided: false, x: pos?.x ?? 0, z: pos?.z ?? 0 };
        }
        return WallRunEngine.resolveSolidBuildingCollisions(pos, vel, {
            radius,
            houseNodes: this.houseNodes || [],
            extraObstacles: this.getExtraSolidObstacles()
        });
    },

    getCameraMoveBasis() {
        const mode = (typeof GameState !== 'undefined' && GameState.camMode === 'OTS') ? 'OTS' : 'ISO';
        const yaw = mode === 'ISO'
            ? (-Math.PI * 0.75)
            : (typeof GameState?.camYaw === 'number' ? GameState.camYaw : (GameState?.heading || 0));
        const fwdX = Math.sin(yaw), fwdZ = Math.cos(yaw);
        return { mode, yaw, fwdX, fwdZ, rightX: -fwdZ, rightZ: fwdX };
    },

    updateCameraAndScene(t, dt = 0.016) {
        if (!this.renderer || !this.camera || !this.playerMesh) return;
        GuildHall.rules(true);
        const stepVis = (typeof GameState !== 'undefined' && typeof GameState._stepVisualOffset === 'number') ? GameState._stepVisualOffset : 0;
        const rawGroundY = this.sampleSolidSupportHeight
            ? this.sampleSolidSupportHeight(GameState.x, GameState.z, (GameState._lastWorldY ?? 0))
            : (this.sampleGroundHeight ? this.sampleGroundHeight(GameState.x, GameState.z) : 0);
        const groundY = rawGroundY + stepVis;
        if (typeof GameState !== 'undefined') {
            GameState._lastWorldY = rawGroundY + (GameState.y || 0);
            if (Math.abs(stepVis) > 1e-4) {
                GameState._stepVisualOffset *= Math.exp(-16.0 * Math.max(0.001, dt));
                if (Math.abs(GameState._stepVisualOffset) < 1e-3) GameState._stepVisualOffset = 0;
            }
        }
        this.playerMesh.position.set(GameState.x, groundY + (GameState.y || 0), GameState.z);
        this.playerMesh.rotation.y = GameState.heading;
        this.playerMesh.rotation.z = GameState.wallTilt || 0;
        if (this.playerRig?.scale && !this.playerKinematics) {
            this.playerRig.scale.set(GameState.jumpScaleX || 1, GameState.jumpScaleY || 1, GameState.jumpScaleX || 1);
        }
        this.seekerRing.visible = GameState.camMode === 'ISO';
        if (typeof PlayerOutline !== 'undefined') PlayerOutline.sync(this);
        if (typeof SeeThrough !== 'undefined') SeeThrough.sync(this);
        if (typeof CastleFinish !== 'undefined') CastleFinish.sync(this);
        if (typeof Opening !== 'undefined') Opening.keepArm();
        if (typeof Companion !== 'undefined') Companion.ensure();
        if (this.playerKinematics && (!this.customBindings?.seeker_player || this.customBindings.seeker_player.retargeted)) {
            if (typeof SkillEngine !== 'undefined') {
                this.playerKinematics.setMeleeDefenseSkill?.(SkillEngine.getSkill('MELEE_DEF')?.points ?? 20);
            }
            const fxSh = GameState.fxSettings || {};
            this.playerKinematics.setShoulderExoVisible?.(Boolean(fxSh.shoulderExoVisible));
            this.playerKinematics.setShoulderExoMode?.(fxSh.shoulderExoMode || 'scissor');
            this.playerKinematics.setScapulaRhythm?.(fxSh.scapulaRhythm ?? 1.0);
            const autoBlkOn = Boolean(GameState.playerAutoBlock);
            this.playerKinematics.setAutoBlock?.(autoBlkOn);
            if (autoBlkOn) {
                let bestThreat = null, bestD = 4.2;
                if (typeof HostileThreatsSystem !== 'undefined') {
                    for (const th of HostileThreatsSystem.threats) {
                        if (!th.active || th.isKO) continue;
                        const d = Math.hypot(th.x - GameState.x, th.z - GameState.z);
                        if (d < bestD) { bestD = d; bestThreat = { active: true, attackerPos: { x: th.x, y: groundY, z: th.z }, attackKind: th.kind === 'WENDIGO' ? 'vertical_slash' : 'slash' }; }
                    }
                }
                if (typeof WorldNodesSystem !== 'undefined') {
                    for (const a of WorldNodesSystem.actors) {
                        if (a.isKO || a.containedIn || a.carriedBy === 'player') continue;
                        const isHostile = a.actorCategory === 'HOSTILE_BANDIT' || a.actorCategory === 'HOSTILE_PREDATOR' || (a.role === 'GUARD' && (GameState.heat >= 100 || a.agenda === 'PURSUE_CRIMINAL'));
                        if (!isHostile) continue;
                        const d = Math.hypot(a.x - GameState.x, a.z - GameState.z);
                        if (d < bestD) { bestD = d; bestThreat = { active: true, attackerPos: { x: a.x, y: groundY, z: a.z }, attackKind: 'slash' }; }
                    }
                }
                this.playerKinematics.setAutoBlockThreat?.(bestThreat);
            } else {
                this.playerKinematics.setAutoBlockThreat?.(null);
            }
            const wasDodging = Boolean(this.playerKinematics.state?.dodge?.active);
            const ks = this.playerKinematics.state;
            const wasClearing = Boolean(ks?.vault?.active || ks?.parkour?.active);
            if (!wasClearing) this._entrySpeed = Math.min(6.6, Math.hypot(GameState.vx || 0, GameState.vz || 0));
            const isCarryingBody = typeof WorldNodesSystem !== 'undefined' && Boolean(WorldNodesSystem.carriedActorId);
            const isCarryingObj = typeof HeraldSeedLifecycle !== 'undefined' && Boolean(HeraldSeedLifecycle.carryingSeed);
            if (typeof DuelRing !== 'undefined') DuelRing.pre(dt);
            this.playerKinematics.stepFromExternal(dt, {
                x: GameState.x,
                z: GameState.z,
                yaw: GameState.heading,
                isRunning: Boolean(GameState._sprinting || GameState.onWall || (GameState._dashTimer || 0) > 0),
                isCrouched: Boolean(GameState._crouched),
                isJump: !GameState.onGround,
                vy: GameState.vy || 0,
                isWallRunning: Boolean(GameState.onWall),
                wallSide: GameState.wallSide || 1,
                wallTilt: GameState.wallTilt || 0,
                carryMode: isCarryingBody ? 'body_shoulder' : (isCarryingObj ? 'object_front' : 'none'),
                isCrawling: Boolean(GameState._crawling),
                isDown: (typeof Vitals !== 'undefined' && Vitals.out()) || (typeof DuelRing !== 'undefined' && DuelRing.active && DuelRing.player?.phase === 'down')
            });
            if (typeof DuelRing !== 'undefined') DuelRing.post(dt);
            if (typeof Combat !== 'undefined') Combat.pose();
            // a vault or climb carries the player; the game follows it, through the obstacle
            if (wasClearing) {
                const done = !(ks.vault.active || ks.parkour.active);
                GameState.x = ks.pos.x; GameState.z = ks.pos.z; GameState.heading = ks.yaw;
                GameState.y = 0; GameState.vy = 0; GameState.onGround = true; GameState.onWall = false;
                GameState._lastWorldY = ks.posY;
                const kept = done ? Math.max(Math.hypot(ks.vel.x, ks.vel.z), GameState._moving ? (this._entrySpeed || 0) * 0.85 : 0) : 0;
                GameState.vx = Math.sin(ks.yaw) * kept; GameState.vz = Math.cos(ks.yaw) * kept;
                this.playerMesh.position.set(GameState.x, ks.posY, GameState.z);
            }
            if (wasDodging && this.playerKinematics.state?.pos) {
                const lim = typeof WORLD_SCALE !== 'undefined' ? WORLD_SCALE.WORLD_ROAM_LIMIT : 2000;
                const dPos = {
                    x: Math.max(-lim, Math.min(lim, this.playerKinematics.state.pos.x)),
                    y: rawGroundY + (GameState.y || 0),
                    z: Math.max(-lim, Math.min(lim, this.playerKinematics.state.pos.z))
                };
                this.resolveSolidCollisions?.(dPos, null, 0.42);
                GameState.x = dPos.x;
                GameState.z = dPos.z;
                this.playerKinematics.state.pos.x = dPos.x;
                this.playerKinematics.state.pos.z = dPos.z;
                this.playerMesh.position.set(GameState.x, (this.sampleGroundHeight ? this.sampleGroundHeight(GameState.x, GameState.z) : 0) + (GameState.y || 0), GameState.z);
            }
            if (GameState.wallTilt && this.playerKinematics.rig?.pelvis) {
                this.playerKinematics.rig.pelvis.rotateZ(GameState.wallTilt);
            }
        } else if (this.playerRig?.userData?.bones) {
            if (typeof animateWithClipOrChassis === 'function') {
                const pMode = GameState._moving ? (GameState._sprinting ? 'SPRINT' : 'WALK') : 'IDLE';
                animateWithClipOrChassis(this.playerRig.userData.bones, null, pMode, t, 'HUMANOID');
            } else {
                const b = this.playerRig.userData.bones;
                const swing = GameState._moving ? Math.sin(t * 10) * 0.55 : Math.sin(t * 1.5) * 0.04;
                const legL = b.thigh_L || b.upperLeg_L, legR = b.thigh_R || b.upperLeg_R;
                if (legL) legL.rotation.x = swing;
                if (legR) legR.rotation.x = -swing;
            }
        }
        GuildHall.rules(false);
        if (GuildHall.inside) { GuildHall.frame(this, t, dt); return; }
        if (typeof updateLeadOutlinesVisibility === 'function' && this.camera) {
            const cPos = this.camera.position;
            const prevCam = this._lastOutlineCam;
            if (!prevCam || Math.hypot(cPos.x - prevCam.x, cPos.z - prevCam.z) > 2.5 || (t - (this._lastOutlineT || 0)) > 0.16) {
                updateLeadOutlinesVisibility(this.scene, cPos, 25.0);
                this._lastOutlineCam = { x: cPos.x, z: cPos.z };
                this._lastOutlineT = t;
            }
        }

        const snapX = Math.round(GameState.x / 20) * 20;
        const snapZ = Math.round(GameState.z / 20) * 20;
        const biomeNow = typeof RelativityTimeSystem !== 'undefined' ? RelativityTimeSystem.getBiome(GameState.x, GameState.z) : 'DARK_FOREST';
        const aspCfgNow = this.getAspectConfig ? this.getAspectConfig() : null;
        const aspectKey = aspCfgNow ? `${aspCfgNow.debugAspectColors}_${aspCfgNow.hemisphere}_${aspCfgNow.aspectStrength}` : '';
        const aspectDirty = aspectKey !== (this._lastAspectKey ?? aspectKey);
        this._lastAspectKey = aspectKey;
        if (this.dunesPlane) this.dunesPlane.position.set(snapX, biomeNow === 'ENDLESS_DUNES' ? -3.4 : -0.15, snapZ);
        if (this.groundPlane) {
            this.groundPlane.position.set(snapX, biomeNow === 'DARK_FOREST' ? -0.02 : -2.6, snapZ);
            this.groundPlane.material.color.setHex(biomeNow === 'ENDLESS_DUNES' ? 0xd4b57b : (biomeNow === 'MOUNTAIN_RING' ? 0x8c97ab : 0xffffff));
        }
        if (this.forestDetailFloor && this.updateForestDetailFloor) {
            // it sits higher than the floors of the manor and its lawns, so it is put away there
            this.forestDetailFloor.visible = !(typeof Opening !== 'undefined' && Opening.indoors());
            if (aspectDirty || !this._lastDetailSnap || this._lastDetailSnap.x !== snapX || this._lastDetailSnap.z !== snapZ || this._lastDetailSnap.biome !== biomeNow) {
                this.updateForestDetailFloor(snapX, snapZ, biomeNow);
                this._lastDetailSnap = { x: snapX, z: snapZ, biome: biomeNow };
            }
        }
        if (this.grassField?.uniforms) {
            this.grassField.uniforms.uTime.value = t;
            this.grassField.mesh.visible = true;
            if (this._grassOrigin && (aspectDirty || this._lastGrassBiome !== biomeNow || Math.hypot(GameState.x - this._grassOrigin.x, GameState.z - this._grassOrigin.z) > 28)) {
                const gx = Math.round(GameState.x / 20) * 20;
                const gz = Math.round(GameState.z / 20) * 20;
                this.grassField.populateChunk(gx, gz, (wx, wz) => this.sampleGroundHeight(wx, wz), this._isBlockedGrass, biomeNow, aspCfgNow);
                this._grassOrigin = { x: gx, z: gz };
                this._lastGrassBiome = biomeNow;
            }
        }
        if (this.gridHelper) this.gridHelper.position.set(snapX, 0.012, snapZ);
        if (this._floraChunkOrigin && (aspectDirty || this._lastFloraBiome !== biomeNow || Math.hypot(GameState.x - this._floraChunkOrigin.x, GameState.z - this._floraChunkOrigin.z) > 650)) {
            this.rebuildShiftFlora();
        }

        const oldGrowth = typeof OldGrowth !== 'undefined' && OldGrowth.update(this, biomeNow);
        if (this._redwoodGrove?.group) this._redwoodGrove.group.visible = !oldGrowth;

        this.crowMesh.visible = GameState.crowAwakened && !(typeof Opening !== 'undefined' && Opening.active); // it has not found you yet
        this.crowMesh.position.set(GameState.x + Math.cos(t * 2.2) * 2.6, 4.2 + Math.sin(t * 4) * 0.25, GameState.z + Math.sin(t * 2.2) * 2.6);
        this.crowMesh.rotation.y = -t * 2.2;   // nose along its circle
        const beat = Math.sin(t * 11) * 0.55;
        this.crowMesh.userData.wings?.forEach((wing, i) => { wing.rotation.z = (i ? -1 : 1) * beat; });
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
            WorldNodesSystem.actors.forEach((a, idx) => {
                const dP = Math.hypot(a.x - GameState.x, a.z - GameState.z);
                if (!this.actorMeshes[a.id] && dP <= 320 && this.ensureActorMesh) {
                    this.ensureActorMesh(a, idx);
                }
                const m = this.actorMeshes[a.id];
                if (!m) return;
                if (a.carriedBy === 'player') {
                    m.visible = true;
                    const h = GameState.heading || 0;
                    const rx = Math.cos(h), rz = -Math.sin(h);
                    const pGy = this.sampleGroundHeight ? this.sampleGroundHeight(GameState.x, GameState.z) : 0;
                    m.position.set(GameState.x - rx * 0.24, pGy + 1.18, GameState.z - rz * 0.24);
                    m.rotation.set(0, h, Math.PI * 0.5);
                } else if (a.containedIn || dP > 260) {
                    m.visible = false;
                } else if (a.isKO || a.bound) {
                    m.visible = true;
                    m.position.set(a.x, 0.25, a.z);
                    m.rotation.z = Math.PI * 0.5;
                } else {
                    m.visible = true;
                    const gy = this.sampleGroundHeight ? this.sampleGroundHeight(a.x, a.z) : 0;
                    m.position.set(a.x, gy + (m.userData?.baseY ?? 0), a.z);
                    m.rotation.z = 0;
                    if (typeof a.heading === 'number') m.rotation.y = a.heading;
                    const rw = m.userData?.runeWagon;
                    if (rw) {
                        if (rw.crystal) { rw.crystal.rotation.y += dt * 1.8; rw.crystal.position.y = 3.45 + Math.sin(t * 3 + idx) * 0.14; }
                        if (a.isMoving && rw.wheels) rw.wheels.forEach(w => { w.rotation.x += dt * 2.2; });
                    }
                    if (m.userData?.studioRig && dP < 85 && typeof animateStudioNpcRig === 'function') {
                        animateStudioNpcRig(m.userData.studioRig, {
                            isMoving: Boolean(a.isMoving),
                            isRunning: a.agenda === 'PURSUE_CRIMINAL' || a.agenda === 'EVACUATE_SHIFT' || a.actorCategory === 'HOSTILE_BANDIT',
                            phaseOffset: m.userData.phaseOffset || idx * 0.75
                        }, t);
                    } else if (m.userData?.quadRig && dP < 85) {
                        const qr = m.userData.quadRig;
                        const spd = a.isMoving ? (a.actorCategory === 'HOSTILE_PREDATOR' ? 10.5 : 7.0) : 1.8;
                        const amp = a.isMoving ? 0.45 : 0.03;
                        const w = t * spd + (m.userData.phaseOffset || idx);
                        if (qr.frontLeft?.root) qr.frontLeft.root.rotation.x = Math.sin(w) * amp;
                        if (qr.frontRight?.root) qr.frontRight.root.rotation.x = -Math.sin(w) * amp;
                        if (qr.backLeft?.root) qr.backLeft.root.rotation.x = -Math.sin(w) * amp;
                        if (qr.backRight?.root) qr.backRight.root.rotation.x = Math.sin(w) * amp;
                        if (qr.tailRoot) qr.tailRoot.rotation.y = Math.sin(t * 3.0 + idx) * 0.22;
                        if (qr.head) qr.head.rotation.y = Math.sin(t * 1.2 + idx) * 0.12;
                    } else if (m.userData?.customMixer) {
                        m.userData.customMixer.update(dt);
                    }
                    const nb = m.userData?.bones;
                    if (nb && dP < 85) {
                        if (typeof MotionBlocksEngine !== 'undefined' && m.userData?.motionBlocks) {
                            const pose = MotionBlocksEngine.applyToBones(nb, t, { ...m.userData.motionBlocks, isMoving: Boolean(a.isMoving) }, dt);
                            if (pose && a.isMoving) m.position.y = gy + (m.userData?.baseY ?? 0) + Math.max(0, pose.pelvisBob * 0.65);
                        } else {
                            const sw = a.isMoving ? Math.sin(t * 7.5 + idx) * 0.34 : 0;
                            if (nb.thigh_L?.rotation) nb.thigh_L.rotation.x = sw;
                            if (nb.thigh_R?.rotation) nb.thigh_R.rotation.x = -sw;
                            if (nb.upperArm_L?.rotation) nb.upperArm_L.rotation.x = -sw * 0.7;
                            if (nb.upperArm_R?.rotation) nb.upperArm_R.rotation.x = sw * 0.7;
                        }
                    }
                }
            });
        }
        if (this.entropyShadeMesh && typeof EntropyShadeSystem !== 'undefined') {
            // Subtle eerie hover + jitter drift instead of heroic breathing
            const jx = Math.sin(t * 8.3) * 0.12;
            const jz = Math.cos(t * 7.1) * 0.12;
            this.entropyShadeMesh.position.set(EntropyShadeSystem.x + jx, 0.35 + Math.sin(t * 4.2) * 0.22, EntropyShadeSystem.z + jz);
            this.entropyShadeMesh.rotation.y = Math.sin(t * 1.7) * 0.45 + t * 0.6;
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
        if (typeof EnvMasterShaders !== 'undefined') {
            EnvMasterShaders.updateFrameUniforms(THREE, {
                time: t,
                playerPos: { x: GameState.x, y: 0, z: GameState.z },
                shiftFactor: (typeof RelativityTimeSystem !== 'undefined' && RelativityTimeSystem.visualShiftFlashTimer > 0) ? 1.0 : 0.0
            });
        }
        if (typeof ProceduralSurfaceManager !== 'undefined') {
            const uSyncOpts = {
                camera: this.camera,
                sunLight: this.sunLight,
                lanternPos: { x: GameState.x, y: 2.2, z: GameState.z },
                fogColor: this.scene?.fog?.color,
                fogDensity: this.scene?.fog?.density
            };
            if (this.villageCobbleMat) ProceduralSurfaceManager.syncVillageGroundUniforms(this.villageCobbleMat, uSyncOpts);
            if (this.capitalCobbleMat) ProceduralSurfaceManager.syncVillageGroundUniforms(this.capitalCobbleMat, uSyncOpts);
            if (this.sidewalkMat) ProceduralSurfaceManager.syncVillageGroundUniforms(this.sidewalkMat, uSyncOpts);
            if (this.capitalSidewalkMat) ProceduralSurfaceManager.syncVillageGroundUniforms(this.capitalSidewalkMat, uSyncOpts);
            if (this.highwayCobbleMat) ProceduralSurfaceManager.syncVillageGroundUniforms(this.highwayCobbleMat, uSyncOpts);
            if (this.highwaySidewalkMat) ProceduralSurfaceManager.syncVillageGroundUniforms(this.highwaySidewalkMat, uSyncOpts);
        }
        if (this._kingsChainHighway) {
            this._kingsChainHighway.update(GameState.x, GameState.z, {
                stoneType: kingsChainStone(GameState.fxSettings?.highwayStoneType)
            });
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
            HostileThreatsSystem.threats.forEach((th, idx) => {
                const hm = this._huntsmanThreatRigs?.[th.id];
                if (hm) {
                    const vis = Boolean(th.active && !th.isKO);
                    hm.setVisible(vis);
                    if (!vis) return;
                    const gy = this.sampleGroundHeight ? this.sampleGroundHeight(th.x, th.z) : 0;
                    const distP = Math.hypot(GameState.x - th.x, GameState.z - th.z);
                    hm.update(dt, {
                        x: th.x, z: th.z, groundY: gy,
                        yaw: Math.atan2(GameState.x - th.x, GameState.z - th.z),
                        speed: th.speed || 3.3,
                        isRunning: distP > 8 && distP < 60,
                        curveMode: this.playerKinematics?.state?.curveMode || 'spline'
                    });
                    return;
                }
                const m = this.threatMeshes[th.id];
                if (!m) return;
                // a vampire's prey stays where it fell until it has been fed on
                const body = GameState.vampire && th.hp <= 0 && !th.eaten;
                m.visible = body || (th.active && !th.isKO);
                if (body) { m.position.set(th.x, 0.25, th.z); m.rotation.x = -Math.PI * 0.5; return; }
                m.rotation.x = 0;
                if (!m.visible) return;
                const jitter = Math.sin(t * 9.5 + idx) * 0.06;
                m.position.set(th.x + jitter, 0.14 + Math.sin(t * 5 + idx) * 0.08, th.z);
                m.rotation.y = Math.atan2(GameState.x - th.x, GameState.z - th.z);
                const tb = m.userData?.bones;
                if (tb && Math.abs(th.x - GameState.x) < 70 && Math.abs(th.z - GameState.z) < 70) {
                    if (typeof MotionBlocksEngine !== 'undefined' && m.userData?.motionBlocks) {
                        MotionBlocksEngine.applyToBones(tb, t, { ...m.userData.motionBlocks, isMoving: true }, dt);
                    } else {
                        const sw = Math.sin(t * 8 + idx) * 0.35;
                        if (tb.thigh_L?.rotation) tb.thigh_L.rotation.x = sw;
                        if (tb.thigh_R?.rotation) tb.thigh_R.rotation.x = -sw;
                    }
                }
            });
        }
        if (typeof Reactions !== 'undefined') Reactions.apply(this, dt);
        if (this.floraMeshes && typeof FloraSystem !== 'undefined') {
            const fx = GameState.fxSettings || {};
            FloraSystem.nodes.forEach(fn => {
                const fm = this.floraMeshes[fn.id];
                if (!fm) return;
                fm.visible = !fn.harvested;
                if (fm.visible && Math.abs(fn.x - GameState.x) < 90 && Math.abs(fn.z - GameState.z) < 90) {
                    const gy = this.sampleGroundHeight ? this.sampleGroundHeight(fn.x, fn.z) : 0;
                    fm.position.set(fn.x, gy, fn.z);
                    if (fm.userData?.nodeParts && typeof GatheringAndHitboxVfx !== 'undefined') {
                        GatheringAndHitboxVfx.stepGatherableNodeJuice(fm, dt, t);
                        if (fn.mercyTimer > 0) fn.mercyTimer = Math.max(0, fn.mercyTimer - dt);
                        GatheringAndHitboxVfx.syncGatherableNodeVisuals(fm, (fn.hp ?? 100) / Math.max(1, fn.maxHp || 100), {
                            cracks: fx.oreCracksEnabled !== false,
                            oreGlints: fx.oreGlintsEnabled !== false
                        });
                    } else {
                        fm.position.y = gy + 0.9;
                        fm.rotation.y = t * 1.1;
                    }
                }
            });
        }
        if (this.poiMarkers && this.poiMarkers.length) {
            const focusBoost = GameState.focusActive ? 1.32 : 1.0;
            const rangeMult = GameState.focusActive ? 1.65 : 1.0;
            for (let i = 0; i < this.poiMarkers.length; i++) {
                const pm = this.poiMarkers[i];
                let wx = pm.x, wz = pm.z, wy = pm.baseY, vis = true;
                if (typeof Opening !== 'undefined' && Opening.active) {
                    vis = false;
                } else if (pm.kind === 'SANCTUARY' && pm.ref?.id === 'epitaph') {
                    vis = Boolean(GameState.epitaphFound);
                    if (this.epitaphMesh) this.epitaphMesh.visible = vis;
                } else if (pm.kind === 'FLORA' && pm.ref) {
                    vis = !pm.ref.harvested;
                } else if (pm.kind === 'SEED' && typeof HeraldSeedLifecycle !== 'undefined') {
                    if (HeraldSeedLifecycle.carryingSeed) {
                        wx = SANCTUARIES.world_tree.x;
                        wz = SANCTUARIES.world_tree.z;
                        wy = 16.5;
                    } else if (HeraldSeedLifecycle.seedNode.pickedUp || HeraldSeedLifecycle.seedNode.planted) {
                        vis = false;
                    }
                } else if (pm.kind === 'CAGE' && pm.ref) {
                    const hasPrisoner = pm.ref.prisoners && pm.ref.prisoners.length > 0;
                    pm.mesh.userData?.coreMat?.color?.setHex?.(hasPrisoner ? 0xf97316 : 0x94a3b8);
                } else if (pm.kind === 'ACTOR_KEY' && pm.ref) {
                    wx = pm.ref.x; wz = pm.ref.z;
                    vis = !pm.ref.containedIn && pm.ref.carriedBy !== 'player';
                }
                const maxD = pm.maxDist * rangeMult;
                if (vis && (Math.abs(wx - GameState.x) > maxD || Math.abs(wz - GameState.z) > maxD)) {
                    vis = false;
                }
                pm.mesh.visible = vis;
                if (!vis) continue;
                const bob = Math.sin(t * 3.4 + pm.phase) * 0.18;
                pm.mesh.position.set(wx, wy + bob, wz);
                pm.mesh.rotation.y = t * 1.8 + pm.phase;
                const sc = (pm.mesh.userData?.baseScale || 1.0) * focusBoost;
                pm.mesh.scale.setScalar(sc);
                if (pm.mesh.userData?.haloMat) {
                    pm.mesh.userData.haloMat.opacity = GameState.focusActive ? 0.62 : (0.24 + 0.12 * Math.sin(t * 4 + pm.phase));
                }
            }
        }

        this.stepCombatFx?.(dt);
        this.syncRemoteCoopPlayers?.(t, dt);
        if (typeof WeatherAndGrassVfx !== 'undefined') {
            const fx = GameState.fxSettings || {};
            const wOut = this._weatherSystem
                ? WeatherAndGrassVfx.stepWeatherSystem(THREE, this._weatherSystem, dt, t, {
                    weatherMode: fx.weatherMode || 'clear',
                    weatherIntensity: fx.weatherIntensity ?? 1.0,
                    audioEnabled: Boolean(fx.weatherAudio),
                    windStrength: fx.windStrength ?? 1.05,
                    centerX: GameState.x,
                    centerZ: GameState.z
                })
                : null;
            if (wOut && this.grassField?.uniforms?.uWindStrength) {
                this.grassField.uniforms.uWindStrength.value = 0.45 * wOut.windBoost;
            }
            if (this._redwoodGrove?.group?.visible) {
                this._redwoodGrove.update(t, this.camera, {
                    windSpeed: 1.2,
                    gustStrength: (fx.gustStrength ?? 0.65) * (wOut?.windBoost ?? 1.0),
                    frustumAndLod: true
                });
            }
            if (this._tacticalBarrel) {
                const bOut = WeatherAndGrassVfx.stepExplodingBarrel(THREE, this._tacticalBarrel, dt, {
                    explosionSize: fx.explosionSize ?? 1.2,
                    explosionBrightness: fx.explosionBrightness ?? 1.5,
                    explosionColor: fx.explosionColor || '#ff7a1a',
                    windStrength: fx.windStrength ?? 1.05
                });
                if (bOut.shakeKick > 0) this._shakeIntensity = Math.max(this._shakeIntensity || 0, bOut.shakeKick * 0.45);
            }
        }

        if (typeof SpeedSenseEngine !== 'undefined' && typeof GameState !== 'undefined') {
            const fx = GameState.fxSettings || {};
            const spdNow = Math.hypot(GameState.vx || 0, GameState.vz || 0);
            const prof = SpeedSenseEngine.computeActorSpeedProfile({
                baseSpeed: 3.6, maxSpeed: 10.5, actualSpeed: spdNow, isMoving: Boolean(GameState._moving)
            });
            const ill = SpeedSenseEngine.computeSpeedIllusions(prof.speedNorm, 0, {
                fov: fx.speedFovEnabled !== false,
                lines: fx.speedLinesEnabled !== false,
                lag: fx.speedCamLagEnabled !== false,
                props: fx.speedWagonWhooshEnabled !== false,
                sound: fx.speedWindAudioEnabled !== false,
                fovMaxBoost: 24
            });
            this._speedLinesRenderer?.step?.(dt, ill.lineIntensity, Boolean(fx.enabled && fx.speedLinesEnabled !== false));
            if (ill.microShake > 0 && fx.shakeEnabled) this._shakeIntensity = Math.max(this._shakeIntensity || 0, ill.microShake);
            if (GameState.camMode === 'OTS' && fx.speedFovEnabled !== false) {
                GameState.speedFov = Math.max(GameState.speedFov || 60, 60 + ill.fovBoost);
            }
        }
        if (this._campfireSys) {
            this._campfireSys.step(dt, this._animTime || 0, { x: GameState.x, z: GameState.z }, this.grassField);
            if (typeof WeatherAndGrassVfx !== 'undefined' && this.grassField && this._campfireSys.fireState.lit && this._campfireSys.steps.light) {
                WeatherAndGrassVfx.applyCampfireLightToGrass(THREE, this.grassField, this._campfireSys.pos, this._campfireSys.fireState.fuel + this._campfireSys.fireState.surge, this._animTime || 0);
            }
        }
        if (this._placementMgr && this._outpostState && typeof ProceduralPlacementEngine !== 'undefined') {
            const fx = GameState.fxSettings || {};
            for (const st of this._outpostState.structures) {
                if (st.dropAnim) {
                    const step = ProceduralPlacementEngine.stepDropSpringAnimation(st.dropAnim, st.mesh.position.y, st.position.y, dt);
                    st.mesh.position.y = step.y;
                    st.mesh.scale.set(step.sxz, step.sy, step.sxz);
                    if (step.impactJustFired) this.onOutpostImpact?.(st);
                    if (step.done) { st.mesh.scale.set(1, 1, 1); st.dropAnim = null; }
                }
            }
            this._placementMgr.step(dt, this._animTime || 0, this._outpostState.structures);
            if (this._placementGhost && typeof PlacementVfx !== 'undefined') {
                const gx = GameState.x + Math.sin(GameState.heading || 0) * 6.5;
                const gz = GameState.z + Math.cos(GameState.heading || 0) * 6.5;
                const gy = this.sampleGroundHeight ? this.sampleGroundHeight(gx, gz) : 0;
                const def = ProceduralPlacementEngine.getStructureDef(GameState.buildType || 'shack');
                const chk = ProceduralPlacementEngine.validatePlacement({ x: gx, z: gz }, def.radius, {
                    placedStructures: this._outpostState.structures,
                    isBlockedFn: (wx, wz) => this.isPointInSettlementPlaza(wx, wz) || (typeof TileGrid5x5 !== 'undefined' && TileGrid5x5.isPointOnAnchoredRoad(wx, wz))
                });
                PlacementVfx.updateGhostPreview(THREE, this._placementGhost, {
                    visible: Boolean(GameState.buildMode && fx.placeGhost !== false),
                    pos: { x: gx, y: gy, z: gz },
                    rotation: GameState.buildRot || 0,
                    elapsed: this._animTime || 0,
                    valid: chk.valid
                });
            }
        }
        this.stepWeavePortals?.(t);
        if (this._planarShadows) {
            const pOn = GameState.fxSettings?.planarShadowsEnabled !== false;
            if (this._planarShadows.isEnabled() !== pOn) this.setPlanarShadowsEnabled(pOn);
            if (this.grassField?.shadowMesh) this.grassField.shadowMesh.visible = Boolean(pOn && this.grassField.mesh?.visible);
            this._planarShadows.update({ x: GameState.x, z: GameState.z });
        }
        if (this._groundEffectVfx && this._groundEffectSub) {
            if (this._groundArenaCenter && Math.hypot(GameState.x - this._groundArenaCenter.x, GameState.z - this._groundArenaCenter.z) > 18) {
                this._groundEffectVfx.recenterArena(GameState.x, GameState.z);
                this._groundArenaCenter.x = GameState.x;
                this._groundArenaCenter.z = GameState.z;
            }
            const tMode = GameState.fxSettings?.groundTrailMode || 'off';
            if (tMode !== 'off') {
                this._groundTrailAccum = (this._groundTrailAccum || 0) + dt;
                if (this._groundTrailAccum >= 0.09) {
                    this._groundTrailAccum = 0;
                    this._groundEffectSub.applyGroundSurfaceStamp({ x: GameState.x, z: GameState.z }, 1.25, tMode);
                }
            }
            const wantDbg = Boolean(GameState.fxSettings?.groundDebugGrid);
            if (this._groundEffectVfx.isDebugGridEnabled() !== wantDbg) this._groundEffectVfx.setDebugGrid(wantDbg);
            this._groundEffectVfx.step(dt, this.camera);
        }
        if (this._smBudget) this._smBudget.frame(dt * 1000);
        if (this._smView && this.camera) this._smView.take(this.camera);
        if (this._wildflowers) this._wildflowers.update(t);
        if (this._smallMagic) this._smallMagic.update(dt);
        if (this._earthMagicSys) this._earthMagicSys.step(dt);
        if (this._playerIllumLight) {
            const ld = GameState.loadout;
            const spellLightOn = Boolean(ld?.illuminationActive);
            const torchOn = ld?.equipped?.offhand === 'off_slag_torch';
            const lit = spellLightOn || torchOn;
            const targetI = spellLightOn ? (2.6 + Math.sin(t * 5.2) * 0.25) : (torchOn ? (1.8 + Math.sin(t * 9.0) * 0.22) : 0);
            this._playerIllumLight.intensity += (targetI - this._playerIllumLight.intensity) * Math.min(1, dt * 8);
            this._playerIllumLight.color.setHex(spellLightOn ? 0xfef08a : 0xffa94d);
            const wx = GameState.x + Math.sin((GameState.heading || 0) + 0.65) * 0.55;
            const wz = GameState.z + Math.cos((GameState.heading || 0) + 0.65) * 0.55;
            const wy = groundY + (GameState.y || 0) + 2.15 + Math.sin(t * 3.1) * 0.14;
            this._playerIllumLight.position.set(wx, wy, wz);
            if (this._playerIllumOrb) {
                this._playerIllumOrb.visible = spellLightOn;
                this._playerIllumOrb.position.set(wx, wy, wz);
                this._playerIllumOrb.rotation.y = t * 2.2;
                this._playerIllumOrb.rotation.x = t * 1.4;
            }
            if (lit && this._playerIllumLight.intensity < 0.05) this._playerIllumLight.intensity = targetI;
        }
        if (typeof CameraRig3D !== 'undefined') {
            const isIso = GameState.camMode === 'ISO';
            const otsYaw = typeof GameState.camYaw === 'number' ? GameState.camYaw : GameState.heading;
            if (isIso) {
                if (this._smoothFollowCam?.debugGroup) this._smoothFollowCam.debugGroup.visible = false;
                this._prevBetaCamMode = 'ISO';
                // the opening can draw the eye away from the player for a moment
                const eye = typeof Opening !== 'undefined' && Opening.active ? Opening.camera(dt) : null, k = eye ? eye.k : 0;
                CameraRig3D.applyFollowCamera(this.camera, {
                    mode: 'ISO',
                    targetX: GameState.x + (eye ? (eye.x - GameState.x) * k : 0),
                    targetY: groundY + (GameState.y || 0) * 0.65,
                    targetZ: GameState.z + (eye ? (eye.z - GameState.z) * k : 0),
                    heading: GameState.heading,
                    zoom: (GameState.camZoom || 1.0) * (1 - 0.3 * k),
                    pitchOffset: 0,
                    shoulderOffset: 0,
                    dt,
                    lerpRate: 10.0,
                    yawLerpRate: 0,
                    lookLerpRate: 14.0
                });
            } else {
                if (!this._smoothFollowCam && typeof Viewport3DCore !== 'undefined' && typeof Viewport3DCore.createSmoothFollowCamera === 'function') {
                    this._smoothFollowCam = Viewport3DCore.createSmoothFollowCamera(THREE, {
                        scene: this.scene,
                        sampleHeight: (x, z) => this.sampleGroundHeight(x, z),
                        mode: GameState.fxSettings?.followCamMode || 'auto',
                        drawDebug: Boolean(GameState.fxSettings?.followCamDebug),
                        initialYaw: otsYaw,
                        initialPitch: 0.24 + (GameState.camPitch || 0)
                    });
                }
                if (this._smoothFollowCam) {
                    const fxCam = GameState.fxSettings || {};
                    this._smoothFollowCam.setCameraMode(fxCam.followCamMode || 'auto');
                    this._smoothFollowCam.setDrawDebug(Boolean(fxCam.followCamDebug));
                    const pkSt = this.playerKinematics?.state;
                    const pSpd = Math.hypot(GameState.vx || 0, GameState.vz || 0);
                    const autoModeHint = (GameState.wallRunning || pkSt?.dodge?.active || pkSt?.parkour?.active || pkSt?.vault?.active)
                        ? 'center'
                        : ((GameState.speedBuffTimer > 0 || pkSt?.isMounted || pSpd > 6.5) ? 'fast' : 'default');
                    const snapNow = this._prevBetaCamMode !== 'OTS';
                    this._prevBetaCamMode = 'OTS';
                    this._lastFollowCam = this._smoothFollowCam.step(this.camera, dt, {
                        targetPos: { x: GameState.x, y: groundY + (GameState.y || 0) * 0.65, z: GameState.z },
                        velocity: { x: GameState.vx || 0, y: GameState.vy || 0, z: GameState.vz || 0 },
                        desiredYaw: otsYaw,
                        desiredPitch: 0.24 + (GameState.camPitch || 0),
                        zoomScale: GameState.camZoom || 1.0,
                        shoulderOffset: 0.36,
                        orbitFromFocus: false,
                        fov: typeof GameState.speedFov === 'number' ? GameState.speedFov : 60,
                        autoModeHint,
                        snapImmediately: snapNow
                    });
                } else {
                    CameraRig3D.applyFollowCamera(this.camera, {
                        mode: 'OTS',
                        targetX: GameState.x,
                        targetY: groundY + (GameState.y || 0) * 0.65,
                        targetZ: GameState.z,
                        heading: otsYaw,
                        zoom: GameState.camZoom || 1.0,
                        pitchOffset: GameState.camPitch || 0,
                        shoulderOffset: 0.36,
                        dt, lerpRate: 12.0, yawLerpRate: 18.0, lookLerpRate: 16.0
                    });
                }
            }
        } else if (GameState.camMode === 'ISO') {
            const lens = Touch.fov(25);
            if (this.camera.fov !== lens) { this.camera.fov = lens; this.camera.updateProjectionMatrix(); }
            const z = GameState.camZoom || 1.0;
            this.camera.position.set(GameState.x + 22 * z, groundY + 24 * z, GameState.z + 22 * z);
            this.camera.lookAt(GameState.x, groundY + 0.7, GameState.z);
        } else {
            if (this.camera.fov !== 60) { this.camera.fov = 60; this.camera.updateProjectionMatrix(); }
            const otsYaw = typeof GameState.camYaw === 'number' ? GameState.camYaw : GameState.heading;
            if (typeof this._otsYaw !== 'number') this._otsYaw = otsYaw;
            let diff = otsYaw - this._otsYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            this._otsYaw += diff * (1 - Math.exp(-18.0 * Math.max(0.001, dt)));
            const bx = GameState.x - Math.sin(this._otsYaw) * 4.2 - Math.cos(this._otsYaw) * 0.36;
            const bz = GameState.z - Math.cos(this._otsYaw) * 4.2 + Math.sin(this._otsYaw) * 0.36;
            this.camera.position.lerp(new THREE.Vector3(bx, groundY + 2.1, bz), 1 - Math.exp(-12.0 * Math.max(0.001, dt)));
            this.camera.lookAt(GameState.x + Math.sin(this._otsYaw) * 3.5, groundY + 1.0, GameState.z + Math.cos(this._otsYaw) * 3.5);
        }
        if (this._shakeIntensity > 0.002 && GameState.fxSettings?.enabled && GameState.fxSettings?.shakeEnabled) {
            this.camera.position.x += (Math.random() - 0.5) * this._shakeIntensity;
            this.camera.position.y += (Math.random() - 0.5) * this._shakeIntensity;
        }
        if (this._alaskanSky) {
            const fxSky = GameState.fxSettings || {};
            const sk = this._alaskanSky.state;
            this._alaskanSky.setEnabled(fxSky.skyEnabled !== false);
            if (sk.enabled) {
                const shiftStorm = Boolean((typeof ShiftWaveSystem !== 'undefined' && ShiftWaveSystem.active) || (typeof RelativityTimeSystem !== 'undefined' && RelativityTimeSystem.inTimeDilation));
                sk.lat = fxSky.skyLat ?? 64.8378;
                sk.lon = fxSky.skyLon ?? -147.7164;
                sk.dayOfYear = fxSky.skySyncClock ? (354 + (GameState.day || 1)) : (fxSky.skyDoy ?? 355);
                sk.localHour = fxSky.skySyncClock ? ((GameState.clock + 15.5) % 24) : (fxSky.skyHour ?? 23.5);
                sk.kpIndex = shiftStorm ? Math.max(fxSky.skyKp ?? 5.5, 8.2) : (fxSky.skyKp ?? 5.5);
                sk.auroraPalette = shiftStorm ? 'substorm' : (fxSky.skyAuroraPalette || 'classic');
                sk.auroraBrightness = fxSky.skyAuroraBright ?? 1.15;
                sk.milkyWayIntensity = fxSky.skyMilkyWay ?? 1.0;
                sk.starExposure = fxSky.skyStarExposure ?? 1.25;
                sk.moonScale = fxSky.skyMoonScale ?? 2.2;
                sk.starFlareIntensity = fxSky.skyFlareIntensity ?? 1.15;
                sk.starFlareMode = fxSky.skyFlareMode ?? 0;
                sk.showConstellations = fxSky.skyConstellations !== false;
                sk.showStarLabels = fxSky.skyStarLabels !== false;
                sk.showGrid = Boolean(fxSky.skyGrid);
                sk.showCompass = Boolean(fxSky.skyCompass);
                if (this._lastNebulaMode !== (fxSky.skyNebulaMode || 'equi')) {
                    this._lastNebulaMode = fxSky.skyNebulaMode || 'equi';
                    this._alaskanSky.setNebulaMode?.(this._lastNebulaMode);
                }
                if (typeof AssetRegistry !== 'undefined' && AssetRegistry.getRootTextureStatus) {
                    const loadedNow = AssetRegistry.getRootTextureStatus().loaded || 0;
                    if (loadedNow > (this._lastBetaTexLoadedCount || 0)) {
                        this._lastBetaTexLoadedCount = loadedNow;
                        this.applyBetaAutoRemesh?.();
                    }
                }
                const skyOut = this._alaskanSky.update(dt, this.camera, { x: this.camera.position.x, y: 0, z: this.camera.position.z });
                const flash = typeof RelativityTimeSystem !== 'undefined' && RelativityTimeSystem.visualShiftFlashTimer > 0;
                if (skyOut?.horizonColor && !flash && this.scene?.fog?.color) {
                    this.scene.fog.color.copy(skyOut.horizonColor);
                }
            }
            const ovCanvas = typeof document !== 'undefined' ? document.getElementById('sky-overlay-canvas') : null;
            this._alaskanSky.render2DOverlay?.(this.camera, ovCanvas, {
                hidden: Boolean(!sk.enabled || GameState.activeModal || GameState.camMode === 'ISO')
            });
        }
        if (typeof Lighting !== 'undefined') Lighting.update(this, dt);
        Graphics.sync(this);
        Meadow.sync(this, t);
        Market.sync();
        if (!Graphics.due()) return;
        if (typeof Runecraft !== 'undefined') Runecraft.pose();
        this.renderer.render(this.scene, this.camera);
        if (typeof Lighting !== 'undefined') Lighting.finish(this);
    },

    stepWeavePortals(t = 0) {
        if (typeof WeaveEngine === 'undefined' || typeof GameState === 'undefined' || !GameState.weaveState) return;
        const settlements = typeof CHAINED_SETTLEMENTS_20 !== 'undefined' ? CHAINED_SETTLEMENTS_20 : [];
        WeaveEngine.stepRandomDoors(GameState.weaveState, typeof SKILL_MATRIX_56 !== 'undefined' ? SKILL_MATRIX_56 : [], GameState, settlements, t);
        if (!this.scene || typeof PlacementVfx === 'undefined' || !PlacementVfx.createWeavePortalMesh) return;
        if (!this._weavePortalMeshes) this._weavePortalMeshes = new Map();
        const activeIds = new Set();
        const allPortals = [...GameState.weaveState.playerPortals, ...GameState.weaveState.randomDoors];
        for (const p of allPortals) {
            if (!p || !p.active) continue;
            if (!WeaveEngine.isPortalVisibleToViewer(p, { kind: 'player' })) continue;
            const dist = Math.hypot((p.x || 0) - GameState.x, (p.z || 0) - GameState.z);
            if (!p.isPlayerSpawned && dist > 140) continue;
            activeIds.add(p.id);
            let mesh = this._weavePortalMeshes.get(p.id);
            if (!mesh) {
                mesh = PlacementVfx.createWeavePortalMesh(THREE, p);
                this.scene.add(mesh);
                this._weavePortalMeshes.set(p.id, mesh);
            }
            const gy = this.sampleGroundHeight ? this.sampleGroundHeight(p.x, p.z) : 0;
            mesh.position.set(p.x, gy, p.z);
            if (typeof p.yaw === 'number') mesh.rotation.y = p.yaw;
            PlacementVfx.updateWeavePortalMesh(mesh, p, t);
        }
        for (const [id, mesh] of this._weavePortalMeshes.entries()) {
            if (!activeIds.has(id)) {
                mesh.visible = false;
            }
        }
    },

    spawnWeavePortal(type = 'BLUE_TAVERN') {
        if (typeof WeaveEngine === 'undefined' || typeof GameState === 'undefined' || !GameState.weaveState) {
            return { ok: false, reason: 'WeaveEngine unavailable.' };
        }
        const px = GameState.x + Math.sin(GameState.heading || 0) * 4.2;
        const pz = GameState.z + Math.cos(GameState.heading || 0) * 4.2;
        const py = this.sampleGroundHeight ? this.sampleGroundHeight(px, pz) : 0;
        const res = WeaveEngine.spawnPlayerPortal(
            GameState.weaveState,
            typeof SKILL_MATRIX_56 !== 'undefined' ? SKILL_MATRIX_56 : [],
            GameState,
            { x: px, y: py, z: pz },
            { type, yaw: GameState.heading || 0, hasAncientTome: Boolean(GameState.hasAncientTome || GameState.weaveState.hasAncientTome) }
        );
        if (res.ok) this.stepWeavePortals(this._animTime || 0);
        return res;
    },

    findNearestWeavePortal(maxDist = 6.5) {
        if (typeof WeaveEngine === 'undefined' || !GameState?.weaveState) return null;
        const pool = [...GameState.weaveState.playerPortals, ...GameState.weaveState.randomDoors];
        let best = null, bestD = maxDist;
        for (const p of pool) {
            if (!p || !p.active) continue;
            if (!WeaveEngine.isPortalVisibleToViewer(p, { kind: 'player' })) continue;
            const d = Math.hypot((p.x || 0) - GameState.x, (p.z || 0) - GameState.z);
            if (d < bestD) { bestD = d; best = p; }
        }
        return best;
    },

    onOutpostImpact(rec) {
        const fx = (typeof GameState !== 'undefined' && GameState.fxSettings) ? GameState.fxSettings : {};
        if (!rec) return;
        if (fx.placeDrop !== false && fx.shakeEnabled !== false) this._shakeIntensity = Math.max(this._shakeIntensity || 0, Math.min(0.45, 0.16 + rec.def.radius * 0.04));
        if (fx.placeDust !== false) this._placementMgr?.spawnDustRing(rec.position, rec.def.radius);
        if (fx.placeSound !== false && typeof BetaSFX !== 'undefined') BetaSFX.playPlacementThunk?.(rec.def.radius / 2.2);
        if (fx.placeNeighbors !== false && this._outpostState) {
            rec.lifeActive = true;
            const nearby = this._outpostState.structures
                .filter(s => s.id !== rec.id)
                .map(s => ({ s, d: Math.hypot(s.position.x - rec.position.x, s.position.z - rec.position.z) }))
                .filter(x => x.d < 15.0)
                .sort((a, b) => a.d - b.d)
                .slice(0, 2);
            nearby.forEach(({ s }) => {
                const kind = (rec.type === 'windmill' || s.type === 'windmill' || rec.type === 'watchtower') ? 'cable' : 'fence';
                const lnk = this._placementMgr?.spawnNeighborLink(rec, s, kind, false);
                if (lnk) this._outpostState.links.push({ fromId: rec.id, toId: s.id, kind });
            });
        }
    },

    placeOutpostStructure() {
        if (typeof ProceduralPlacementEngine === 'undefined' || typeof PlacementVfx === 'undefined' || !this._outpostState) return { ok: false, reason: 'Placement kernel unavailable' };
        const gate = typeof SkillEngine !== 'undefined' ? SkillEngine.checkBaseBuildingUnlock() : { unlocked: Boolean(GameState.baseBuildingUnlocked), reason: 'LOCKED' };
        if (!gate.unlocked) return { ok: false, reason: gate.reason };
        const fx = GameState.fxSettings || {};
        const px = GameState.x + Math.sin(GameState.heading || 0) * 6.5;
        const pz = GameState.z + Math.cos(GameState.heading || 0) * 6.5;
        const py = this.sampleGroundHeight ? this.sampleGroundHeight(px, pz) : 0;
        const def = ProceduralPlacementEngine.getStructureDef(GameState.buildType || 'shack');
        const chk = ProceduralPlacementEngine.validatePlacement({ x: px, z: pz }, def.radius, {
            placedStructures: this._outpostState.structures,
            isBlockedFn: (wx, wz) => this.isPointInSettlementPlaza(wx, wz) || (typeof TileGrid5x5 !== 'undefined' && TileGrid5x5.isPointOnAnchoredRoad(wx, wz))
        });
        if (!chk.valid) return { ok: false, reason: chk.reason };
        const built = PlacementVfx.buildKenshiStructureMesh(THREE, def.id, { isGhost: false });
        const useDrop = fx.placeDrop !== false;
        built.group.position.set(px, useDrop ? py + 4.2 : py, pz);
        built.group.rotation.y = GameState.buildRot || 0;
        if (useDrop) built.group.scale.set(0.92, 1.14, 0.92);
        this.scene.add(built.group);
        const rec = {
            id: `b_${this._outpostState.nextId++}`,
            type: def.id, def, mesh: built.group,
            position: new THREE.Vector3(px, py, pz),
            rotation: GameState.buildRot || 0,
            smokePoints: built.smokePoints, turbine: built.turbine, turbineSpeed: 0,
            glowMats: built.glowMats, lifeActive: fx.placeNeighbors !== false,
            smokeTimer: 0.3,
            dropAnim: useDrop ? { phase: 'falling', vy: -6.5, springTime: 0, impactFired: false } : null
        };
        this._outpostState.structures.push(rec);
        if (!useDrop) this.onOutpostImpact(rec);
        return { ok: true, rec, def };
    },

    undoOutpostStructure() {
        if (!this._outpostState || !this._outpostState.structures.length) return false;
        const last = this._outpostState.structures.pop();
        this.scene?.remove(last.mesh);
        this._placementMgr?.removeLinksForId(last.id);
        this._outpostState.links = this._outpostState.links.filter(l => l.fromId !== last.id && l.toId !== last.id);
        return true;
    },

    rebuildPlacementGhost() {
        if (this._placementGhost?.root) this.scene?.remove(this._placementGhost.root);
        if (typeof PlacementVfx !== 'undefined' && typeof ProceduralPlacementEngine !== 'undefined') {
            const def = ProceduralPlacementEngine.getStructureDef(GameState.buildType || 'shack');
            this._placementGhost = PlacementVfx.createGhostPreview(THREE, this.scene, def.id, def.radius);
        }
    },

    customBindings: {},

    remoteCoopMeshes: {},

    syncRemoteCoopPlayers(t, dt = 0.016) {
        if (!this.scene || typeof THREE === 'undefined' || typeof CoopSessionManager === 'undefined') return;
        const peers = CoopSessionManager.getPeers();
        const activeIds = new Set(peers.map(p => p.peerId));
        for (const pid of Object.keys(this.remoteCoopMeshes)) {
            if (!activeIds.has(pid)) this.removeRemoteCoopPlayer(pid);
        }
        peers.forEach((p, idx) => {
            let entry = this.remoteCoopMeshes[p.peerId];
            if (!entry) {
                const grp = new THREE.Group();
                grp.name = `coop_partner_${p.peerId}`;
                let rig = null;
                if (this.procLoader) {
                    rig = this.procLoader.instantiate('paladin_knight', { lod: 'TACTICAL' });
                    rig.scale.setScalar(0.42);
                    const bones = {};
                    rig.traverse((ch) => { if (ch.userData?.isBone && ch.name) bones[ch.name] = ch; });
                    rig.userData.bones = bones;
                    grp.add(rig);
                } else {
                    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.4, 8), new THREE.MeshPhongMaterial({ color: 0x22d3ee, flatShading: true }));
                    body.position.y = 0.72;
                    grp.add(body);
                }
                const ring = new THREE.Mesh(
                    new THREE.RingGeometry(0.52, 0.68, 24),
                    new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
                );
                ring.rotation.x = -Math.PI * 0.5;
                ring.position.y = 0.09;
                grp.add(ring);
                this._attachContactShadow?.(grp, 1.15, 0x22d3ee);
                this.scene.add(grp);
                const swipeRig = typeof CombatVfxEngine !== 'undefined' ? CombatVfxEngine.createSwipeRig(THREE, this.scene, { palette: 'cyan' }) : null;
                entry = { group: grp, rig, swipeRig, preset: typeof MotionBlocksEngine !== 'undefined' ? MotionBlocksEngine.getPresetForRole('GUARD', idx + 5) : null };
                this.remoteCoopMeshes[p.peerId] = entry;
            }
            const rx = p.renderX ?? p.x ?? 0;
            const rz = p.renderZ ?? p.z ?? 0;
            const gy = this.sampleGroundHeight ? this.sampleGroundHeight(rx, rz) : 0;
            // a partner through the guild's door is in the room under the street, not standing in the road
            const home = p.hall && GuildHall.scene ? GuildHall.scene : this.scene;
            if (entry.group.parent !== home) home.add(entry.group);
            entry.group.position.set(rx, p.hall ? GuildHall.FLOOR : gy, rz);
            entry.group.rotation.y = p.heading || 0;
            if (entry.rig?.userData?.bones && typeof MotionBlocksEngine !== 'undefined' && entry.preset) {
                MotionBlocksEngine.applyToBones(entry.rig.userData.bones, t, {
                    ...entry.preset,
                    legs: p.isSprinting ? 'sprint' : (p.isMoving ? 'walk' : 'idle'),
                    isMoving: Boolean(p.isMoving)
                }, dt);
            }
            if (entry.swipeRig && typeof CombatVfxEngine !== 'undefined') {
                CombatVfxEngine.updateSwipe(THREE, entry.swipeRig, dt, { enabled: true, palette: 'cyan', reach: 1.1 });
            }
        });
    },

    triggerRemoteCoopAction(peerId, kind, payload = {}) {
        const entry = this.remoteCoopMeshes[peerId];
        if (!entry) return;
        if (kind === 'STRIKE' && entry.swipeRig && typeof CombatVfxEngine !== 'undefined') {
            const pos = entry.group.position;
            CombatVfxEngine.triggerSwipe(entry.swipeRig, {
                worldPos: { x: pos.x, y: pos.y, z: pos.z },
                yaw: payload.heading ?? entry.group.rotation.y,
                reach: 1.15
            });
            this.triggerImpactVfx?.({ x: pos.x + Math.sin(entry.group.rotation.y) * 1.4, y: pos.y + 1.1, z: pos.z + Math.cos(entry.group.rotation.y) * 1.4 }, payload.dmg || 32);
        }
    },

    removeRemoteCoopPlayer(peerId) {
        const entry = this.remoteCoopMeshes[peerId];
        if (!entry) return;
        if (this.scene) {
            entry.group.removeFromParent();
            if (entry.swipeRig?.root) this.scene.remove(entry.swipeRig.root);
        }
        delete this.remoteCoopMeshes[peerId];
    },

    clearRemoteCoopPlayers() {
        Object.keys(this.remoteCoopMeshes).forEach(pid => this.removeRemoteCoopPlayer(pid));
    },

    _instantiateActorFrameOverride(a, idx, slotId, gltf, resolved) {
        const cls = (typeof ActorCategorySystem !== 'undefined') ? ActorCategorySystem.classifyActor(a) : {};
        const ov = resolved.override || {};
        const tint = (typeof BLOODLINE_TINTS !== 'undefined' && BLOODLINE_TINTS[ov.bloodline]) || null;
        const corr = ov.modelModeCorrector || {};
        const rotDeg = Number(corr.orientationDeg ?? ov.rotationYDeg ?? 0);
        const scaleVal = Number(corr.scaleFactor ?? ov.scale ?? resolved.slot?.defaultScale ?? 1.0);
        const heightOffset = Number(corr.heightOffset || 0);
        const clonedGltf = { scene: gltf.scene.clone(true), animations: gltf.animations || [] };
        const bound = RigController.bindMeshyGlb(THREE, clonedGltf, {
            chassis: ov.chassis || resolved.slot?.chassis || 'HUMANOID',
            scale: scaleVal,
            rotationYDeg: rotDeg,
            bloodlineTint: tint,
            titanStage: ov.titanStage || 1
        });
        bound.root.userData.baseY = heightOffset;
        bound.root.userData.frameSlotId = slotId;
        bound.root.userData.phaseOffset = idx * 0.7;
        if (bound.mixer) bound.root.userData.customMixer = bound.mixer;
        bound.root.position.set(a.x, heightOffset, a.z);
        this._attachContactShadow(bound.root, 1.05, cls.categoryId === 'HOSTILE_BANDIT' ? 0xdc2626 : 0x38bdf8);
        return bound.root;
    },

    restoreDefaultActorFrame(slotId) {
        if (this._actorFrameOverrides) delete this._actorFrameOverrides[slotId];
        if (!this.scene || typeof WorldNodesSystem === 'undefined' || typeof ActorCategorySystem === 'undefined' || !this.buildDefaultActorMesh) return 0;
        let restored = 0;
        WorldNodesSystem.actors.forEach((a, idx) => {
            const cls = ActorCategorySystem.classifyActor(a);
            if (cls.modelSlotId !== slotId && cls.categorySlotId !== slotId) return;
            const old = this.actorMeshes[a.id];
            if (!old) return;
            this.scene.remove(old);
            const m = this.buildDefaultActorMesh(a, idx);
            this.scene.add(m);
            this.actorMeshes[a.id] = m;
            restored++;
        });
        return restored;
    },

    async applyActorFrameOverrideToActors(slotId, gltf, resolved) {
        if (!this.scene || !gltf?.scene || typeof WorldNodesSystem === 'undefined' || typeof ActorCategorySystem === 'undefined') return 0;
        this._actorFrameOverrides = this._actorFrameOverrides || {};
        this._actorFrameOverrides[slotId] = { slotId, gltf, resolved };
        let swapped = 0;

        WorldNodesSystem.actors.forEach((a, idx) => {
            const cls = ActorCategorySystem.classifyActor(a);
            const matches = (cls.modelSlotId === slotId) || (cls.categorySlotId === slotId);
            if (!matches) return;
            if (cls.modelSlotId !== slotId && this.actorMeshes[a.id]?.userData?.frameSlotId === cls.modelSlotId) return;

            const oldMesh = this.actorMeshes[a.id];
            if (!oldMesh && Math.hypot(a.x - GameState.x, a.z - GameState.z) > 360) return;
            if (oldMesh) this.scene.remove(oldMesh);
            const root = this._instantiateActorFrameOverride(a, idx, slotId, gltf, resolved);
            this.scene.add(root);
            this.actorMeshes[a.id] = root;
            swapped++;
        });
        return swapped;
    },

    async loadSlotFromRegistry(slotId = 'seeker_player') {
        if (typeof AssetRegistry === 'undefined' || typeof GLTFLoader === 'undefined' || !this.scene) {
            return { sourceType: 'PROCEDURAL_FALLBACK' };
        }
        const resolved = await AssetRegistry.resolveAssetSource(slotId);
        if (resolved.sourceType === 'PROCEDURAL_FALLBACK') return resolved;

        const isActorFrame = slotId.startsWith('actor_cat_') || slotId.startsWith('actor_preset_');
        const isCapitalBuilding = typeof CAPITAL_BUILDING_MANIFEST !== 'undefined' && Boolean(CAPITAL_BUILDING_MANIFEST[slotId]);
        const applyGltf = (gltf) => {
            if (isActorFrame) {
                this.applyActorFrameOverrideToActors(slotId, gltf, resolved);
                return;
            }
            const ov = resolved.override || {};
            const tint = (typeof BLOODLINE_TINTS !== 'undefined' && BLOODLINE_TINTS[ov.bloodline]) || null;
            if (isCapitalBuilding) {
                const slotRoot = this.capitalSlotContainers?.[slotId];
                if (slotRoot && typeof pasteGlbIntoCapitalSlot === 'function') {
                    const pasted = pasteGlbIntoCapitalSlot(THREE, slotRoot, gltf, {
                        scale: ov.scale || resolved.slot?.defaultScale || 1.0,
                        rotationYDeg: ov.rotationYDeg || 0,
                        sourceType: resolved.sourceType
                    });
                    if (pasted) {
                        this.customBindings[slotId] = { root: pasted, slotRoot, isCapitalBuilding: true, sourceType: resolved.sourceType };
                    }
                }
                return;
            }
            if (slotId === 'seeker_player' && this.playerKinematics?.attachGlbModel && gltf?.scene) {
                if (this.customBindings[slotId]?.root) this.scene.remove(this.customBindings[slotId].root);
                const map = this.playerKinematics.attachGlbModel(gltf, ov);
                this.customBindings[slotId] = { root: this.playerKinematics.state.glbTarget?.root || gltf.scene, map, retargeted: true };
                if (typeof DuelRing !== 'undefined') DuelRing.attach(this, resolved);
                if (typeof Wardrobe !== 'undefined') Wardrobe.sync(this);
                return;
            }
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
                if (this.playerKinematics?.rig) {
                    const kr = this.playerKinematics.rig;
                    kr.root.visible = false;
                    kr.twoHandWeaponRoot.visible = false;
                    kr.oneHandWeaponRoot.visible = false;
                    kr.offHandRoot.visible = false;
                }
                while (this.playerMesh.children.length > 2) this.playerMesh.remove(this.playerMesh.children[0]);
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

    // One baked mesh from a packed kit model, resized so it can stand in for a placeholder piece.
    async loadKitMesh(id, size) {
        const packed = globalThis.DFE_EMBEDDED_ASSETS?.[id];
        if (!packed) return null;
        const buffer = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)).buffer;
        const gltf = await new Promise((ok, no) => new GLTFLoader().parse(buffer, '', ok, no));
        gltf.scene.updateMatrixWorld(true);
        let mesh = null;
        gltf.scene.traverse((n) => { if (n.isMesh && !mesh) mesh = n; });
        if (!mesh) return null;
        const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
        geo.computeBoundingBox();
        let box = geo.boundingBox;
        if (size.longSideX && box.max.z - box.min.z > box.max.x - box.min.x) {
            geo.rotateY(Math.PI / 2);
            geo.computeBoundingBox();
            box = geo.boundingBox;
        }
        geo.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
        const w = box.max.x - box.min.x, h = box.max.y - box.min.y, d = box.max.z - box.min.z;
        const k = size.width ? size.width / w : size.height / h;
        geo.scale(k, size.flat ? size.flat / h : k, size.depth ? size.depth / d : k);
        geo.computeBoundingSphere();
        return { geometry: geo, material: mesh.material };
    },

    // the Crow: a small black bird with beating wings
    makeCrow() {
        const feathers = new THREE.MeshLambertMaterial({ color: 0x16161d, side: THREE.DoubleSide });
        const crow = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), feathers);
        body.scale.set(0.8, 0.75, 1.7);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), feathers);
        head.position.set(0, 0.07, 0.27);
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 5), new THREE.MeshLambertMaterial({ color: 0x3a3a42 }));
        beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.06, 0.4);
        const flat = (points) => {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
            g.computeVertexNormals();
            return new THREE.Mesh(g, feathers);
        };
        const wing = (side) => flat([[0, 0, 0.12], [side * 0.72, 0, -0.08], [side * 0.34, 0, -0.08], [0, 0, 0.12], [side * 0.34, 0, -0.08], [0, 0, -0.16]]);
        const tail = flat([[0, 0.01, -0.2], [0.11, 0.01, -0.46], [-0.11, 0.01, -0.46]]);
        crow.userData.wings = [wing(1), wing(-1)];
        crow.add(body, head, beak, tail, ...crow.userData.wings);
        return crow;
    },

    // Cobbles drawn in code, so the ground looks right without any texture sheets: worn setts laid in courses,
    // each one domed and lit from the same side, bedded in packed grit.
    drawCobbles(size = 1024) {
        let seed = 7;
        const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const sheet = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
        const colour = sheet(), height = sheet(), c = colour.getContext('2d'), h = height.getContext('2d');
        c.fillStyle = '#4a433a'; c.fillRect(0, 0, size, size);
        h.fillStyle = '#202020'; h.fillRect(0, 0, size, size);
        const path = (ctx, pts) => {
            ctx.beginPath();
            pts.forEach((p, i) => {
                const q = pts[(i + 1) % pts.length], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
                if (!i) { const l = pts[pts.length - 1]; ctx.moveTo((l[0] + p[0]) / 2, (l[1] + p[1]) / 2); }
                ctx.quadraticCurveTo(p[0], p[1], mx, my);
            });
            ctx.closePath();
        };
        const rows = 20, rh = size / rows, tones = [[128, 120, 108], [112, 108, 100], [138, 127, 110], [104, 102, 98], [122, 110, 96]];
        for (let r = 0; r < rows; r++) {
            const widths = [];
            for (let w = 0; w < size;) { const next = rh * (1.05 + rand() * 0.75); widths.push(next); w += next; }
            const squeeze = size / widths.reduce((t, w) => t + w, 0);
            let x = rand() * rh * 2;
            for (const raw of widths) {
                const w = raw * squeeze, y = r * rh, gap = 3.5 + rand() * 2.5;
                const j = () => (rand() - 0.5) * rh * 0.14;
                const x0 = x + gap / 2, x1 = x + w - gap / 2, y0 = y + gap / 2, y1 = y + rh - gap / 2;
                const pts = [[x0 + j(), y0 + j()], [(x0 + x1) / 2, y0 + j() * 0.6], [x1 + j(), y0 + j()], [x1 + j() * 0.6, (y0 + y1) / 2],
                    [x1 + j(), y1 + j()], [(x0 + x1) / 2, y1 + j() * 0.6], [x0 + j(), y1 + j()], [x0 + j() * 0.6, (y0 + y1) / 2]];
                const tone = tones[Math.floor(rand() * tones.length)], shade = 0.9 + rand() * 0.2;
                const rgb = (k) => `rgb(${tone.map((v) => Math.round(Math.min(255, v * shade * k))).join(',')})`;
                for (const dx of [-size, 0, size]) {   // drawn again across the seam so the tile repeats
                    if (x1 + dx < -rh || x0 + dx > size + rh) continue;
                    const moved = pts.map((p) => [p[0] + dx, p[1]]);
                    const cx = (x0 + x1) / 2 + dx, cy = (y0 + y1) / 2;
                    const fill = c.createLinearGradient(cx - w * 0.3, cy - rh * 0.5, cx + w * 0.3, cy + rh * 0.5);
                    fill.addColorStop(0, rgb(1.14)); fill.addColorStop(0.45, rgb(1.0)); fill.addColorStop(1, rgb(0.76));
                    c.fillStyle = fill; path(c, moved); c.fill();
                    c.lineWidth = 2; c.strokeStyle = 'rgba(30,26,22,0.45)'; c.stroke();
                    const dome = h.createRadialGradient(cx, cy, rh * 0.15, cx, cy, Math.max(w, rh) * 0.62);
                    dome.addColorStop(0, '#e8e8e8'); dome.addColorStop(0.7, '#b8b8b8'); dome.addColorStop(1, '#606060');
                    h.fillStyle = dome; path(h, moved); h.fill();
                }
                x += w;
            }
        }
        // grain on the stones, grit in the joints, and a few broad damp and mossy patches
        const img = c.getImageData(0, 0, size, size), d = img.data;
        const patches = Array.from({ length: 16 }, () => ({ x: rand() * size, y: rand() * size, r: 60 + rand() * 150, moss: rand() < 0.35 }));
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const i = (y * size + x) * 4, n = (rand() - 0.5) * 22;
                d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.9;
            }
        }
        c.putImageData(img, 0, 0);
        for (const p of patches) {
            for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
                const g = c.createRadialGradient(p.x + dx, p.y + dy, 0, p.x + dx, p.y + dy, p.r);
                g.addColorStop(0, p.moss ? 'rgba(74,88,48,0.20)' : 'rgba(28,24,20,0.22)');
                g.addColorStop(1, 'rgba(0,0,0,0)');
                c.fillStyle = g; c.fillRect(p.x + dx - p.r, p.y + dy - p.r, p.r * 2, p.r * 2);
            }
        }
        const rough = sheet(), r = rough.getContext('2d');
        r.fillStyle = '#e6e6e6'; r.fillRect(0, 0, size, size);
        for (let k = 0; k < 8; k++) {
            const px = rand() * size, py = rand() * size, pr = 40 + rand() * 110;
            for (let blob = 0; blob < 7; blob++) {
                const bx = px + (rand() - 0.5) * pr * 1.4, by = py + (rand() - 0.5) * pr, br = pr * (0.25 + rand() * 0.4);
                for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
                    for (const [ctx, inner] of [[r, 'rgba(96,96,96,0.55)'], [c, 'rgba(20,30,48,0.07)']]) {
                        const g = ctx.createRadialGradient(bx + dx, by + dy, br * 0.4, bx + dx, by + dy, br);
                        g.addColorStop(0, inner); g.addColorStop(1, 'rgba(0,0,0,0)');
                        ctx.fillStyle = g; ctx.fillRect(bx + dx - br, by + dy - br, br * 2, br * 2);
                    }
                }
            }
        }
        return { colour, height, rough };
    },

    paveCapitalGround() {
        const art = this.drawCobbles(globalThis.DFE_LITE ? 512 : 1024);
        const tiled = (canvas) => {
            const t = new THREE.CanvasTexture(canvas);
            t.wrapS = t.wrapT = THREE.RepeatWrapping;
            t.anisotropy = 8;
            return t;
        };
        const map = tiled(art.colour);
        map.colorSpace = THREE.SRGBColorSpace;
        const material = new THREE.MeshStandardMaterial({ map, bumpMap: tiled(art.height), bumpScale: 2.2, roughnessMap: tiled(art.rough), roughness: 1.0, color: 0xcdced4 });
        this.capitalPaveMat = material;
        // the King's Chain verges and kerbs are laid with the same stone as the city streets
        const kerb = this._kingsChainHighway?.mats?.curb;
        if (kerb) {
            kerb.map = map.clone();
            kerb.map.repeat.set(0.2, 0.25);
            kerb.bumpMap = kerb.map;
            kerb.color.setHex(0xd8d0c4);
            kerb.needsUpdate = true;
        }
        this.capitalCity.updateMatrixWorld(true);
        let paved = 0;
        this.scene.traverse((n) => {
            if (!n.isMesh || n.material !== this.capitalCobbleMat) return;
            n.geometry = n.geometry.clone();
            const pos = n.geometry.getAttribute('position');
            const uv = new Float32Array(pos.count * 2);
            const p = new THREE.Vector3();
            for (let i = 0; i < pos.count; i++) {
                p.fromBufferAttribute(pos, i).applyMatrix4(n.matrixWorld);
                uv.set([p.x / 6, p.z / 6], i * 2);
            }
            n.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
            n.material = material;
            paved++;
        });
        return paved;
    },

    async dressCapital() {
        const city = this.capitalCity, layout = this.capitalLayout;
        if (!city || !layout || this.capitalDressed || !globalThis.DFE_EMBEDDED_ASSETS) return;
        this.capitalDressed = true;

        const swap = async (assetIds, kit, size) => {
            const piece = await this.loadKitMesh(kit, size);
            if (!piece) return;
            for (const assetId of assetIds) {
                const parts = [];
                city.traverse((n) => { if (n.isInstancedMesh && n.name.startsWith(`Instanced_${assetId}_`)) parts.push(n); });
                parts.forEach((inst, i) => {
                    if (i > 0) { inst.visible = false; return; }
                    inst.geometry = piece.geometry;
                    inst.material = piece.material;
                    inst.computeBoundingBox();
                    inst.computeBoundingSphere();
                });
            }
        };
        // Wall pieces are as wide as the gap between neighbours, so the ring closes.
        const walls = layout.buildings.filter((b) => b.assetId === 'spiked_curtain_wall');
        const gaps = walls.slice(1).map((w, i) => Math.hypot(w.x - walls[i].x, w.z - walls[i].z)).sort((a, b) => a - b);
        const span = gaps[Math.floor(gaps.length / 2)] || 6;
        await swap(['spiked_curtain_wall'], 'kit_wall', { width: span + 0.15, longSideX: true });
        // Towers are wide enough to meet the first wall piece on each side.
        const towers = layout.buildings.filter((b) => /bastion|watchtower/.test(b.assetId));
        const reachOf = towers.map((t) => Math.min(...walls.map((w) => Math.hypot(w.x - t.x, w.z - t.z))));
        const towerWidth = Math.min(10, Math.max(5.8, 2 * (Math.max(...reachOf) - span / 2) + 0.6));
        await swap(['battlement_corner_bastion', 'garrison_watchtower'], 'kit_tower', { width: towerWidth });
        this.paveCapitalGround();

        if (typeof Townsfolk !== 'undefined') await Townsfolk.load(this);
        if (typeof StreetDressing !== 'undefined') await StreetDressing.dress(this, city, layout);

        await swap(['barbican_gatehouse'], 'cap_defensive_gatehouse', { width: 22.8, longSideX: true }); // man doors 2 m tall

        const dummy = new THREE.Object3D();
        const scatter = (piece, spots, name) => {
            if (!piece || !spots.length) return;
            const inst = new THREE.InstancedMesh(piece.geometry, piece.material, spots.length);
            inst.name = name;
            inst.receiveShadow = true;
            spots.forEach((p, i) => {
                dummy.position.set(p.x, p.y || 0, p.z);
                dummy.rotation.set(0, p.rotY || 0, 0);
                dummy.updateMatrix();
                inst.setMatrixAt(i, dummy.matrix);
            });
            inst.computeBoundingBox();
            inst.computeBoundingSphere();
            city.add(inst);
            return inst;
        };

        // Torches follow the two avenues.
        const torches = [];
        const reach = 180;
        for (const road of layout.roads.filter((r) => r.type === 'AVENUE')) {
            for (let i = 1; i < road.points.length; i++) {
                const a = road.points[i - 1], b = road.points[i];
                const len = Math.hypot(b.x - a.x, b.z - a.z);
                const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
                for (let t = 0; t < len; t += 4) {
                    const x = a.x + ux * t, z = a.z + uz * t;
                    if (Math.hypot(x, z) > reach) continue;
                    if (z < -74 && Math.abs(x) < 106) continue; // nothing is paved or lit inside the castle
                    if (Math.round(t / 4) % 4 === 0 && Math.hypot(x, z) > 20) {
                        const off = road.width / 2 + 0.6;
                        for (const q of [{ x: x - uz * off, z: z + ux * off }, { x: x + uz * off, z: z - ux * off }]) if (Market.distance(q.x, q.z) > Market.WIDTH / 2 + 0.5) torches.push(q);
                    }
                }
            }
        }
        const posts = scatter(await this.loadKitMesh('kit_torch', { height: 3.6 }), torches, 'capital_torches');
        if (typeof DistanceDetail !== 'undefined') {
            const ring = [];
            city.traverse((n) => { if (n.isInstancedMesh && n.visible && n.name.startsWith('Instanced_spiked_curtain_wall_')) ring.push(n); });
            const farWall = await this.loadKitMesh('kit_wall_far', { width: span + 0.15, longSideX: true });
            ring.forEach((n) => DistanceDetail.add(n, farWall, 65));
            DistanceDetail.add(posts, await this.loadKitMesh('kit_torch_far', { height: 3.6 }), 50);
        }
        const braziers = [[7, 20], [-7, 20], [7, -20], [-7, -20]].map(([x, z]) => ({ x, z }));
        scatter(await this.loadKitMesh('kit_brazier', { height: 1.5 }), braziers, 'capital_braziers');

        // A handful of real lights move to whichever flames are nearest the player.
        const flames = torches.map((p) => ({ x: p.x, y: 3.5, z: p.z })).concat(braziers.map((p) => ({ x: p.x, y: 1.7, z: p.z })));
        const lights = Array.from({ length: 6 }, () => {
            const light = new THREE.PointLight(0xff8a35, 46, 17, 1.6);
            city.add(light);
            return light;
        });
        const follow = () => {
            const px = GameState.x, pz = GameState.z;
            flames.slice().sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz))
                .slice(0, lights.length).forEach((f, i) => lights[i].position.set(f.x, f.y, f.z));
        };
        follow();
        setInterval(follow, 500);
        if (typeof Lighting !== 'undefined') Lighting.addFlames(city, flames);
    },

    async hydrateAllRegistrySlots() {
        if (typeof ASSET_MANIFEST === 'undefined') return [];
        const results = [];
        // What ships in the file loads first: the player, then the Capital.
        const packed = Object.keys(globalThis.DFE_EMBEDDED_ASSETS || {}).filter((id) => id !== 'seeker_player' && !id.startsWith('kit_') && !id.startsWith('env_') && !id.startsWith('armor_') && !/^(set_|wpn_|myth_|evil_|mon_dire)/.test(id));
        if (typeof OldGrowth !== 'undefined') OldGrowth.load(this.scene).catch((e) => console.warn('Old growth skipped', e));
        this.dressCapital().catch((e) => console.warn('Capital set dressing skipped', e)).then(() => Graphics.ready(this));
        for (const slotId of ['seeker_player', ...packed]) {
            results.push(await this.loadSlotFromRegistry(slotId));
        }
        for (const slotId of Object.keys(ASSET_MANIFEST).filter((id) => id !== 'seeker_player')) {
            results.push(await this.loadSlotFromRegistry(slotId));
        }
        if (typeof ACTOR_CATEGORY_FRAME_MANIFEST !== 'undefined') {
            for (const slotId of Object.keys(ACTOR_CATEGORY_FRAME_MANIFEST)) {
                results.push(await this.loadSlotFromRegistry(slotId));
            }
        }
        if (typeof CAPITAL_BUILDING_MANIFEST !== 'undefined') {
            for (const slotId of Object.keys(CAPITAL_BUILDING_MANIFEST)) {
                const ov = await AssetRegistry.loadGlbOverride(slotId);
                if (ov && ov.buffer) {
                    results.push(await this.loadSlotFromRegistry(slotId));
                }
            }
        }
        return results;
    },

    revertCapitalSlot(slotId) {
        const slotRoot = this.capitalSlotContainers?.[slotId];
        if (slotRoot && typeof revertCapitalSlotToPlaceholder === 'function') {
            revertCapitalSlotToPlaceholder(slotRoot);
        }
        if (this.customBindings?.[slotId]?.isCapitalBuilding) {
            delete this.customBindings[slotId];
        }
        return true;
    },

    async hydrateCapitalBuildingSlots() {
        if (typeof CAPITAL_BUILDING_MANIFEST === 'undefined') return [];
        const out = [];
        for (const slotId of Object.keys(CAPITAL_BUILDING_MANIFEST)) {
            out.push(await this.loadSlotFromRegistry(slotId));
        }
        return out;
    }
};
