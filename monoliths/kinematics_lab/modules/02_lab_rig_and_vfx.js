// === [MODULE: 02_lab_rig_and_vfx.js] — KinematicsBridge Controller, Bolt, Slash Trail & Sparks ===

const LabRig = {
    ctrl: null,
    boltMesh: null,
    bolt: { active: false, pos: null, vel: null },
    trailMesh: null,
    trailGeo: null,
    trailHistory: [],
    maxSegments: 14,
    sparkMeshes: [],
    sparkVels: [],
    dodgeSwirlMesh: null,
    dodgeSwirlMat: null,
    fxSettings: {
        enabled: true,
        trailsEnabled: true,
        trailIntensity: 1.0,
        sparksEnabled: true,
        sparkIntensity: 1.0,
        hitStopEnabled: true,
        hitStopMs: 55,
        shakeEnabled: true,
        shakeScale: 1.0,
        swirlEnabled: true,
        hitFlashEnabled: true,
        swipeEnabled: true,
        swipePalette: 'gold',
        shockwavesEnabled: true,
        animeImpactEnabled: false,
        lightningOnHit: false,
        classicCinema: false,
        cinemaContrast: 1.58,
        cinemaGrain: 0.35
    },

    init() {
        if (typeof THREE === 'undefined' || !LabScene.scene) return;
        const scene = LabScene.scene;
        this.ctrl = KinematicsBridge.createController(THREE, {
            scene,
            sampleHeight: LabScene.sampleTerrainHeight,
            sampleNormal: LabScene.sampleTerrainNormal,
            resolveMoveXZ: (cx, cz, nx, nz, cy) => LabScene.resolveMoveXZ(cx, cz, nx, nz, cy),
            showShoulderExo: true,
            weaponType: 'sword_1h',
            offHandType: 'scabbard',
            weaponStanceEnabled: true,
            stance: 'athletic',
            paletteId: 'barbarian',
            gearHead: 'none',
            gearChest: 'barbarian',
            gearLegs: 'loincloth',
            gearBoots: 'sandals',
            palette: 'barbarian',
            showGizmos: true,
            enableAutoParkour: true,
            parkourWallZ: LAB_GYM.wallZ,
            parkourLedgeY: 2.5
        });
        this.remeshConfig = {
            enabled: true,
            maxPasses: 2,
            detailThreshold: 0.06,
            displacementScale: 0.022,
            minEdgeLength: 0.022
        };
        this.applyAutoRemesh = () => {
            if (!this.ctrl?.setAutoRemesh) return null;
            const r1 = this.ctrl.setAutoRemesh(this.remeshConfig.enabled, {
                maxPasses: this.remeshConfig.maxPasses,
                detailThreshold: this.remeshConfig.detailThreshold,
                displacementScale: this.remeshConfig.displacementScale,
                minEdgeLength: this.remeshConfig.minEdgeLength,
                maxVertices: 5500
            });
            const r2 = LabScene.remeshDojoAndShowcase?.(this.remeshConfig) || { meshesRemeshed: 0, deltaTris: 0, totalTris: 0 };
            this._lastRemeshSummary = {
                meshesRemeshed: (r1?.meshesRemeshed || 0) + (r2.meshesRemeshed || 0),
                deltaTris: (r1?.deltaTris || 0) + (r2.deltaTris || 0),
                totalTris: (r1?.totalTris || 0) + (r2.totalTris || 0)
            };
            return this._lastRemeshSummary;
        };

        const mats = this.ctrl.rig.materials;
        const bolt = new THREE.Group();
        const bShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.36, 6), mats.wood);
        bShaft.rotation.x = Math.PI / 2;
        const bHead = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 6), mats.steel);
        bHead.rotation.x = Math.PI / 2; bHead.position.z = 0.20;
        bolt.add(bShaft, bHead);
        bolt.visible = false;
        scene.add(bolt);
        this.boltMesh = bolt;
        this.bolt.pos = new THREE.Vector3();
        this.bolt.vel = new THREE.Vector3();

        const trailPositions = new Float32Array((this.maxSegments + 1) * 2 * 3);
        const trailColors = new Float32Array((this.maxSegments + 1) * 2 * 3);
        const trailIndices = [];
        for (let i = 0; i < this.maxSegments; i++) {
            const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
            trailIndices.push(a, b, c, b, d, c);
        }
        this.trailGeo = new THREE.BufferGeometry();
        this.trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
        this.trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
        this.trailGeo.setIndex(trailIndices);
        this.trailGeo.setDrawRange(0, 0);
        this.trailMesh = new THREE.Mesh(this.trailGeo, new THREE.MeshBasicMaterial({
            vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending
        }));
        this.trailMesh.frustumCulled = false;
        scene.add(this.trailMesh);

        const sGeo = new THREE.BoxGeometry(0.03, 0.03, 0.03);
        const sMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
        for (let i = 0; i < 14; i++) {
            const m = new THREE.Mesh(sGeo, sMat);
            m.visible = false;
            scene.add(m);
            this.sparkMeshes.push(m);
            this.sparkVels.push(new THREE.Vector3());
        }

        const swirlGeo = new THREE.RingGeometry(0.32, 0.44, 32, 1, 0, Math.PI * 1.45);
        swirlGeo.rotateX(-Math.PI / 2);
        this.dodgeSwirlMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.0, depthWrite: false });
        this.dodgeSwirlMesh = new THREE.Mesh(swirlGeo, this.dodgeSwirlMat);
        this.dodgeSwirlMesh.visible = false;
        scene.add(this.dodgeSwirlMesh);

        this.hitStopTimer = 0;
        this.shakeIntensity = 0;
        this.dummy = {
            enabled: true, group: new THREE.Group(), pivot: new THREE.Group(), mat: null,
            rotX: 0, rotZ: 0, velX: 0, velZ: 0, flashTimer: 0, hitCount: 0, totalDamage: 0, bannerTimer: 0
        };
        this.dummy.group.position.set(0, 0, -3.6);
        scene.add(this.dummy.group);
        const dBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.16, 16), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }));
        dBase.position.y = 0.08; dBase.castShadow = true; dBase.receiveShadow = true;
        this.dummy.pivot.position.y = 0.16;
        this.dummy.group.add(dBase, this.dummy.pivot);
        this.dummy.mat = new THREE.MeshStandardMaterial({ color: 0xb45309, emissive: 0x000000, roughness: 0.55, metalness: 0.15 });
        const dPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.35, 12), this.dummy.mat); dPost.position.y = 0.675; dPost.castShadow = true;
        const dTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.62, 14), this.dummy.mat); dTorso.position.y = 1.02; dTorso.castShadow = true;
        const dArm = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.12), this.dummy.mat); dArm.position.y = 1.12; dArm.castShadow = true;
        const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), this.dummy.mat); dHead.position.y = 1.52; dHead.castShadow = true;
        this.dummy.pivot.add(dPost, dTorso, dArm, dHead);

        this.companion = { enabled: false, root: null, pos: new THREE.Vector3(-1.35, 0, -0.4), yaw: 0, gaitPhase: 0 };
        if (this.ctrl.quadRig?.root) {
            this.companion.root = this.ctrl.quadRig.root.clone();
            this.companion.root.scale.setScalar(0.84);
            this.companion.root.visible = false;
            scene.add(this.companion.root);
        }
        this.recorder = { active: false, elapsed: 0, frames: [] };
        this.shockwaves = [];
        this.lightningBolts = [];
        if (typeof CombatVfxEngine !== 'undefined') {
            this.swipeRig = CombatVfxEngine.createSwipeRig(THREE, scene, { palette: this.fxSettings.swipePalette || 'gold', heightOffset: 1.05 });
            const animeEl = typeof document !== 'undefined' ? document.getElementById('anime-overlay') : null;
            if (animeEl) {
                if (typeof window !== 'undefined') { animeEl.width = window.innerWidth || 1280; animeEl.height = window.innerHeight || 720; }
                this.animeOverlay = CombatVfxEngine.createAnimeImpactOverlay(THREE, animeEl);
            }
        }
        if (LabScene.planarShadows) {
            const pFloorOrigin = () => {
                const p = this.ctrl.state.pos;
                return { x: p.x, y: LabScene.sampleTerrainHeight(p.x, p.z), z: p.z };
            };
            if (this.ctrl.rig?.root) LabScene.planarShadows.registerActor('lab_player', this.ctrl.rig.root, { getFloorOrigin: pFloorOrigin, maxMeshes: 56 });
            if (this.ctrl.quadRig?.root) LabScene.planarShadows.registerActor('lab_quad', this.ctrl.quadRig.root, { getFloorOrigin: pFloorOrigin, maxMeshes: 40 });
            if (this.dummy?.group) LabScene.planarShadows.registerActor('lab_dummy', this.dummy.group);
            if (this.companion?.root) LabScene.planarShadows.registerActor('lab_companion', this.companion.root);
        }
        if (LabScene.groundEffectSub) {
            this.groundTracker = LabScene.groundEffectSub.registerTracker('lab_player', {
                getPosition: () => this.ctrl?.state?.pos || { x: 0, y: 0, z: 0 },
                onSurfaceEntered: (def) => this.u5ShowCallout?.(`Entered ${def.surfaceTag}`, 'rgba(14,116,144,0.92)'),
                onSurfaceExited: (def) => this.u5ShowCallout?.(`Exited ${def.surfaceTag}`, 'rgba(51,65,85,0.88)')
            });
        }
        if (typeof MobRushVfx !== 'undefined') {
            this.mobRush = MobRushVfx.createMobRushArena3D(THREE, scene, {
                sampleHeight: LabScene.sampleTerrainHeight,
                sampleNormal: LabScene.sampleTerrainNormal,
                planarShadows: LabScene.planarShadows,
                arenaRadius: 15.0,
                maxSimultaneous: 5,
                onMobDamaged: (hit) => {
                    const part = hit.hitLimbId ? ` [${hit.hitLimbId}]` : '';
                    const tag = hit.limbSevered ? ' 💀 SEVERED!' : (hit.launched ? ' 🚀 LAUNCH!' : (hit.hitLimbId === 'HEAD' ? ' 🎯 CRIT!' : (hit.staggered ? ' STAGGER!' : '')));
                    this.u5ShowCallout?.(`${hit.target.name}${part}: -${hit.damage}${tag}`, hit.limbSevered ? 'rgba(153,27,27,0.96)' : (hit.launched ? 'rgba(126,34,206,0.94)' : (hit.staggered ? 'rgba(180,83,9,0.94)' : 'rgba(15,23,42,0.9)')));
                },
                onSteelClash: (clash, st) => {
                    this.ctrl?.triggerParryDeflect?.(10.5, -1);
                    if (this.fxSettings.enabled && this.fxSettings.hitStopEnabled) {
                        this.hitStopTimer = Math.max(this.hitStopTimer || 0, 0.065);
                    }
                    if (this.fxSettings.enabled && this.fxSettings.shakeEnabled) {
                        this.shakeIntensity = Math.max(this.shakeIntensity || 0, 0.20 * (this.fxSettings.shakeScale ?? 1.0));
                    }
                    this.u5ShowCallout?.(`⚡ STEEL CLASH · ${clash.zone}! (#${st?.clashCount || 1})`, 'rgba(180,83,9,0.96)');
                },
                onMobKilled: (mob, st) => {
                    this.u5ShowCallout?.(`⚔️ ${mob.name} SLAIN! (${st.kills} Kills)`, 'rgba(6,78,59,0.94)');
                },
                onPlayerDamaged: (ph) => {
                    if (ph.xpGain > 0 && this.ctrl?.state) {
                        const nextDef = Math.min(200, Number(((this.ctrl.state.meleeDef ?? 45) + ph.xpGain * 0.65).toFixed(2)));
                        this.ctrl.setMeleeDefenseSkill?.(nextDef);
                        if (this.mobRush?.state) this.mobRush.state.playerMeleeDef = nextDef;
                    }
                    if (ph.parried) this.u5ShowCallout?.('🛡️ PARRIED MOB!', 'rgba(14,116,144,0.95)');
                    else if (ph.partial) {
                        this.ctrl?.triggerAutoBlockGuard?.(ph.attackKind || 'slash', 1.15);
                        if (this.fxSettings.enabled && this.fxSettings.hitStopEnabled) this.hitStopTimer = Math.max(this.hitStopTimer || 0, 0.045);
                        const xpTxt = ph.xpGain ? ` +${ph.xpGain.toFixed(1)} DEF XP` : '';
                        this.u5ShowCallout?.(`🛡️ GLANCING BLOCK -${ph.damage} HP${xpTxt}`, 'rgba(180,83,9,0.94)');
                    }
                    else if (ph.autoBlocked) {
                        this.ctrl?.triggerAutoBlockGuard?.(ph.attackKind || 'slash', 1.15);
                        if (this.fxSettings.enabled && this.fxSettings.hitStopEnabled) this.hitStopTimer = Math.max(this.hitStopTimer || 0, 0.055);
                        if (this.fxSettings.enabled && this.fxSettings.shakeEnabled) this.shakeIntensity = Math.max(this.shakeIntensity || 0, 0.14);
                        const xpTxt = ph.xpGain ? ` +${ph.xpGain.toFixed(1)} XP` : '';
                        this.u5ShowCallout?.(`🛡️ [9] BLOCKED ${ph.mob?.name || 'MOB'} (${ph.clashZone || 'FORTE'}${xpTxt})!`, 'rgba(14,116,144,0.96)');
                    }
                    else if (ph.dodged) this.u5ShowCallout?.('💨 DODGED!', 'rgba(6,78,59,0.92)');
                    else {
                        this.shakeIntensity = Math.max(this.shakeIntensity || 0, 0.22);
                        const limbId = ph.hitLimbId || 'CHEST';
                        const lRes = this.ctrl?.damageLimb?.(limbId, ph.damage);
                        const sevTag = lRes?.severed ? ' 💀 SEVERED!' : '';
                        const brkTag = ph.caughtMidSwing ? 'CAUGHT MID-SWING! ' : (ph.guardBroken ? 'GUARD BROKEN! ' : '');
                        this.u5ShowCallout?.(`🩸 ${brkTag}[${limbId}] -${ph.damage} HP${sevTag}`, 'rgba(153,27,27,0.94)');
                    }
                },
                onWaveStarted: (wave, cnt) => {
                    this.u5ShowCallout?.(`🏟️ WAVE ${wave} — ${cnt} KINEMATIC MOBS!`, 'rgba(153,27,27,0.94)');
                }
            });
        }
        // 3D Ballistic Trajectory Preview Line for ranged weapons (crossbow / rifle)
        if (!this.ballisticLine) {
            const bGeo = new THREE.BufferGeometry();
            bGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3));
            this.ballisticLine = new THREE.Line(bGeo, new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 }));
            this.ballisticLine.visible = false;
            this.ballisticLine.frustumCulled = false;
            scene.add(this.ballisticLine);
        }
        if (typeof Viewport3DCore !== 'undefined' && typeof Viewport3DCore.createSmoothFollowCamera === 'function') {
            this.followCam = Viewport3DCore.createSmoothFollowCamera(THREE, {
                scene,
                sampleHeight: LabScene.sampleTerrainHeight,
                mode: 'auto',
                initialYaw: LabScene.camOrbit.yaw,
                initialPitch: LabScene.camOrbit.pitch,
                drawDebug: false
            });
            this.followCam.snapTo(this.ctrl.state.pos, LabScene.camOrbit.yaw, LabScene.camOrbit.pitch);
        }
        this._initTraversalOverlays(scene);
        if (typeof MapleAutumnVfx !== 'undefined' && MapleAutumnVfx.createMapleAutumnSystem) {
            this.mapleSys = MapleAutumnVfx.createMapleAutumnSystem(THREE, scene, { sampleHeight: LabScene.sampleTerrainHeight });
        }
    },

    getActiveBladeSegment() {
        if (!this.ctrl?.rig) return null;
        const st = this.ctrl.state;
        const wType = st.weaponType || 'sword_1h';
        const wCfg = WEAPON_CONFIGS[wType] || WEAPON_CONFIGS.sword_1h;
        const rCfg = typeof MobRushEngine !== 'undefined' ? (MobRushEngine.WEAPON_COMBAT_RANGES[wType] || MobRushEngine.WEAPON_COMBAT_RANGES.sword_1h) : null;
        if (wType === 'unarmed' && this.ctrl.rig.rHand) {
            const p = new THREE.Vector3();
            this.ctrl.rig.rHand.getWorldPosition(p);
            const fwd = new THREE.Vector3(Math.sin(st.yaw), 0, Math.cos(st.yaw));
            return { bladeStart: p.clone().addScaledVector(fwd, -0.05), bladeEnd: p.clone().addScaledVector(fwd, 0.25), bladeQuat: null };
        }
        const activeRoot = wCfg.isTwoHand ? this.ctrl.rig.twoHandWeaponRoot : this.ctrl.rig.oneHandWeaponRoot;
        if (!activeRoot) return null;
        const startZ = rCfg?.bladeStartZ ?? (wCfg.isTwoHand ? 0.15 : 0.11);
        const endZ = rCfg?.bladeLen ?? wCfg.bladeLen ?? 0.98;
        const bladeStart = new THREE.Vector3(0, 0, startZ).applyQuaternion(activeRoot.quaternion).add(activeRoot.position);
        const bladeEnd = new THREE.Vector3(0, 0, endZ).applyQuaternion(activeRoot.quaternion).add(activeRoot.position);
        return { bladeStart, bladeEnd, bladeQuat: activeRoot.quaternion.clone() };
    },

    getLockExtraTargets() {
        const list = [];
        if (this.dummy?.enabled && this.dummy.group?.visible) {
            const dp = this.dummy.group.position;
            list.push({ id: 'lab_dummy', name: 'Training Dummy', x: dp.x, y: dp.y, z: dp.z, radius: 0.55, height: 1.75, hp: 999, maxHp: 999, dead: false });
        }
        if (LabScene.u5GolemRig?.root?.visible) {
            const gp = LabScene.u5GolemRig.root.position;
            list.push({ id: 'lab_golem', name: 'Lava Core Golem', x: gp.x, y: gp.y, z: gp.z, radius: 1.05, height: 2.6, hp: this.u5State?.bossState?.hp ?? 500, maxHp: this.u5State?.bossState?.maxHp ?? 500, dead: false });
        }
        return list;
    },

    toggleOrCycleLockOn() {
        if (!this.mobRush || !this.ctrl) return null;
        let viewFwd = null;
        if (LabScene.camera && typeof LabScene.camera.getWorldDirection === 'function') {
            const d = new THREE.Vector3();
            LabScene.camera.getWorldDirection(d);
            const l = Math.hypot(d.x, d.z);
            if (l > 1e-4) viewFwd = { x: d.x / l, z: d.z / l };
        }
        const t = this.mobRush.cycleLockOn(this.ctrl.state.pos, this.getLockExtraTargets(), viewFwd);
        if (t) this.u5ShowCallout?.(`🎯 LOCKED: ${t.name || t.id}`, 'rgba(180,83,9,0.94)');
        else this.u5ShowCallout?.('🎯 LOCK-ON DISENGAGED', 'rgba(51,65,85,0.9)');
        return t;
    },

    togglePlayerAutoBlock(explicit = null) {
        if (!this.ctrl) return false;
        const on = typeof explicit === 'boolean'
            ? this.ctrl.setAutoBlock?.(explicit)
            : this.ctrl.toggleAutoBlock?.();
        this.u5ShowCallout?.(
            on ? '🛡️ [9] PLAYER AUTO-BLOCK: ON' : '🛡️ [9] PLAYER AUTO-BLOCK: OFF',
            on ? 'rgba(14,116,144,0.96)' : 'rgba(51,65,85,0.92)'
        );
        return Boolean(on);
    },

    triggerSwipeEffect(ev = null) {
        const fx = this.fxSettings;
        if (!this.ctrl || !this.swipeRig || typeof CombatVfxEngine === 'undefined' || !fx.enabled || !fx.swipeEnabled) return;
        const st = this.ctrl.state;
        const p = st.pos;
        const cb = st.combo || {};
        if (!ev && (cb.kind === 'juicy_firearm' || cb.kind === 'juicy_unarmed')) return;
        CombatVfxEngine.triggerSwipe(this.swipeRig, {
            worldPos: { x: p.x, y: LabScene.sampleTerrainHeight(p.x, p.z), z: p.z },
            yaw: st.yaw,
            swingDir: ev?.swingDir ?? cb.swingDir ?? 1,
            swingDur: ev?.swingDur ?? (cb.step === 3 ? 0.34 : 0.25),
            lingerDur: ev?.lingerDur ?? 0.18,
            impactAt: ev?.impactAt ?? 0.42,
            arcRad: ev?.arcRad ?? (cb.step === 3 ? 2.45 : 1.60),
            reach: ev?.reach ?? (cb.step === 3 ? 1.28 : 1.05),
            tilt: ev?.tilt ?? 0.16,
            isCrit: Boolean(ev?.isCrit)
        });
    },

    captureSkeletonFrame(t = 0) {
        const r = this.ctrl?.rig; if (!r) return null;
        const rnd = (arr) => arr.map((v) => Number(v.toFixed(4)));
        return {
            time: Number(t.toFixed(4)),
            rootPos: rnd(r.pelvis.position.toArray()),
            pelvisQuat: rnd(r.pelvis.quaternion.toArray()),
            chestQuat: rnd(r.chest.quaternion.toArray()),
            lHipQuat: rnd(r.lHip.quaternion.toArray()),
            lKneeQuat: rnd(r.lShin.quaternion.toArray()),
            rHipQuat: rnd(r.rHip.quaternion.toArray()),
            rKneeQuat: rnd(r.rShin.quaternion.toArray())
        };
    },

    camPreset: 'orbit',

    updateVfxAndDebug(dt) {
        if (!this.ctrl) return;
        LabScene.stepAtmosphere?.(dt);
        this.stepTraversalOverlays?.(dt);
        const c = this.ctrl.state.combo;
        const wCfg = WEAPON_CONFIGS[this.ctrl.state.weaponType] || WEAPON_CONFIGS.sword_2h;

        if (c.justFiredBolt && c.boltOrigin && c.boltVel) {
            this.bolt.active = true;
            this.bolt.pos.copy(c.boltOrigin);
            this.bolt.vel.copy(c.boltVel);
            this.boltMesh.position.copy(this.bolt.pos);
            this.boltMesh.quaternion.copy(this.ctrl.rig.twoHandWeaponRoot.quaternion);
            this.boltMesh.visible = true;
        }
        if (this.bolt.active) {
            this.bolt.vel.y -= 9.8 * dt;
            this.bolt.pos.addScaledVector(this.bolt.vel, dt);
            this.boltMesh.position.copy(this.bolt.pos);
            const gy = LabScene.sampleTerrainHeight(this.bolt.pos.x, this.bolt.pos.z);
            if (this.bolt.pos.y <= gy || this.bolt.pos.distanceTo(this.ctrl.state.pos) > 36) {
                this.bolt.active = false; this.boltMesh.visible = false;
            }
        }

        const wp = this.ctrl.state.weaponPhysics;
        if (wp?.hitStopDurPending > 0 && this.fxSettings.enabled && this.fxSettings.hitStopEnabled) {
            this.hitStopTimer = Math.max(this.hitStopTimer || 0, wp.hitStopDurPending);
            wp.hitStopDurPending = 0;
        }
        const slashEv = this.ctrl.consumeSlashEvent?.();
        if (slashEv) {
            this.trailHistory = [];
            this.triggerSwipeEffect(slashEv);
        }
        const useSwipeOverlay = Boolean(this.fxSettings.enabled && this.fxSettings.swipeEnabled && this.swipeRig);
        if (c.trailActive && this.fxSettings.enabled && this.fxSettings.trailsEnabled && !useSwipeOverlay) {
            let basePt, tipPt;
            if (wp && wp.tipWorld && wp.baseWorld && typeof getWeaponCategoryForType === 'function' && getWeaponCategoryForType(this.ctrl.state.weaponType)) {
                basePt = wp.baseWorld.clone();
                tipPt = wp.tipWorld.clone();
            } else {
                const activeRoot = wCfg.isTwoHand ? this.ctrl.rig.twoHandWeaponRoot : this.ctrl.rig.oneHandWeaponRoot;
                basePt = new THREE.Vector3(0, 0, 0.08).applyQuaternion(activeRoot.quaternion).add(activeRoot.position);
                tipPt = new THREE.Vector3(0, 0, wCfg.bladeLen).applyQuaternion(activeRoot.quaternion).add(activeRoot.position);
            }
            this.trailHistory.unshift({ base: basePt, tip: tipPt });
            if (this.trailHistory.length > this.maxSegments + 1) this.trailHistory.pop();
        } else if (this.trailHistory.length > 0) {
            this.trailHistory.pop();
        }

        const segs = Math.max(0, this.trailHistory.length - 1);
        this.trailMesh.visible = this.fxSettings.enabled && this.fxSettings.trailsEnabled && !useSwipeOverlay && segs > 0;
        if (this.trailMesh.material) {
            this.trailMesh.material.opacity = Math.min(1.0, 0.72 * (this.fxSettings.trailIntensity ?? 1.0));
        }
        if (segs > 0) {
            const attr = this.trailGeo.attributes.position;
            const colAttr = this.trailGeo.attributes.color;
            const len = Math.max(1, this.trailHistory.length - 1);
            for (let i = 0; i < this.trailHistory.length; i++) {
                const fade = Math.max(0, 1 - i / len);
                attr.setXYZ(i * 2, this.trailHistory[i].base.x, this.trailHistory[i].base.y, this.trailHistory[i].base.z);
                attr.setXYZ(i * 2 + 1, this.trailHistory[i].tip.x, this.trailHistory[i].tip.y, this.trailHistory[i].tip.z);
                if (colAttr) {
                    colAttr.setXYZ(i * 2, 0.95 * fade, 0.55 * fade, 0.12 * fade);
                    colAttr.setXYZ(i * 2 + 1, 1.0 * fade, 0.92 * fade, 0.65 * fade);
                }
            }
            this.trailGeo.setDrawRange(0, segs * 6);
            attr.needsUpdate = true;
            if (colAttr) colAttr.needsUpdate = true;
            this.trailGeo.computeVertexNormals();
        } else {
            this.trailGeo.setDrawRange(0, 0);
        }

        if (c.lastImpactPos) {
            const fx = this.fxSettings;
            if (fx.enabled && fx.hitStopEnabled && (fx.hitStopMs ?? 55) > 0) {
                this.hitStopTimer = (fx.hitStopMs ?? 55) / 1000;
            }
            if (fx.enabled && fx.shakeEnabled && (fx.shakeScale ?? 1.0) > 0) {
                this.shakeIntensity = 0.14 * (fx.shakeScale ?? 1.0);
            }
            const fwd = new THREE.Vector3(Math.sin(this.ctrl.state.yaw), 0, Math.cos(this.ctrl.state.yaw));
            if (this.dummy?.enabled) {
                const dmg = c.hitDamage || 48;
                this.dummy.velX += fwd.z * 7.5;
                this.dummy.velZ -= fwd.x * 7.5;
                this.dummy.flashTimer = (fx.enabled && fx.hitFlashEnabled) ? 0.16 : 0;
                this.dummy.hitCount += 1;
                this.dummy.totalDamage += dmg;
                this.dummy.bannerTimer = 2.2;
                const hb = document.getElementById('hit-banner');
                if (hb) {
                    hb.classList.remove('hidden');
                    const hbt = document.getElementById('hit-banner-title');
                    const hbs = document.getElementById('hit-banner-sub');
                    if (hbt) hbt.textContent = `${this.dummy.hitCount} HIT COMBO!`;
                    if (hbs) hbs.textContent = `Strike: ${dmg} DMG | Total: ${this.dummy.totalDamage}`;
                }
            }
            if (LabScene.barrel && LabScene.barrel.phase === 'idle' && c.lastImpactPos.distanceTo(LabScene.barrel.pos) < 3.4) {
                LabScene.barrel.trigger();
            }
            if (fx.enabled && fx.sparksEnabled) {
                const sMult = Math.max(0.2, fx.sparkIntensity ?? 1.0);
                for (let i = 0; i < this.sparkMeshes.length; i++) {
                    const ang = (i / this.sparkMeshes.length) * Math.PI * 2 + Math.random() * 0.4;
                    const spd = (1.6 + Math.random() * 2.4) * sMult;
                    this.sparkMeshes[i].position.copy(c.lastImpactPos);
                    this.sparkMeshes[i].visible = true;
                    this.sparkVels[i].set(Math.cos(ang) * spd, (1.8 + Math.random() * 2.2) * sMult, Math.sin(ang) * spd);
                }
            }
            if (fx.enabled && typeof CombatVfxEngine !== 'undefined') {
                if (fx.shockwavesEnabled) {
                    const sw = CombatVfxEngine.spawnShockwave(THREE, LabScene.scene, c.lastImpactPos, 1.85, 0xfbbf24);
                    if (sw) this.shockwaves.push(sw);
                }
                if (fx.lightningOnHit) {
                    const sky = new THREE.Vector3(c.lastImpactPos.x + (Math.random() - 0.5) * 0.6, c.lastImpactPos.y + 5.2, c.lastImpactPos.z + (Math.random() - 0.5) * 0.6);
                    const lb = CombatVfxEngine.spawnLightningBolt(THREE, LabScene.scene, LabScene.camera, sky, c.lastImpactPos);
                    if (lb) this.lightningBolts.push(lb);
                }
                if (fx.animeImpactEnabled && this.animeOverlay) {
                    this.animeOverlay.trigger(LabScene.camera, c.lastImpactPos);
                }
                if (this.dummy?.enabled && this.dummy.pivot) {
                    CombatVfxEngine.applyActorHitJuice(this.dummy.pivot, { flash: false, squash: true, flinch: 0.25 });
                }
            }
            this.u5HandleImpact?.(c.lastImpactPos, c.hitDamage || 48);
            if (this.mobRush && this.mobRush.state.active) {
                const seg = this.getActiveBladeSegment();
                const hitSet = this._mobRushSwingHits || (this._mobRushSwingHits = new Set());
                const res = this.mobRush.applyPlayerStrike({
                    pos: this.ctrl.state.pos,
                    heading: this.ctrl.state.yaw,
                    weaponType: this.ctrl.state.weaponType,
                    comboStep: c.step || 1,
                    damage: c.hitDamage || undefined,
                    bladeStart: seg?.bladeStart || null,
                    bladeEnd: seg?.bladeEnd || null,
                    prevBladeStart: this._prevBladeSeg?.bladeStart || null,
                    prevBladeEnd: this._prevBladeSeg?.bladeEnd || null,
                    ignoreTargetIds: hitSet
                });
                res.hits.forEach(h => hitSet.add(h.target.id));
            }
            c.lastImpactPos = null;
        }
        if (this.dummy?.enabled) {
            const dm = this.dummy;
            // on the gym course it stands off to one side, out of the chase camera's way
            if (LabScene.terrainType === 'gym') dm.group.position.set(-4.2, 0, 1.0);
            else dm.group.position.set(0, 0, -3.6);
            dm.velX += (-dm.rotX * 48 - dm.velX * 6.5) * dt;
            dm.velZ += (-dm.rotZ * 48 - dm.velZ * 6.5) * dt;
            dm.rotX += dm.velX * dt; dm.rotZ += dm.velZ * dt;
            dm.pivot.rotation.set(dm.rotX, 0, dm.rotZ);
            if (dm.flashTimer > 0) {
                dm.flashTimer -= dt; dm.mat.emissive.setHex(0xf59e0b); dm.mat.emissiveIntensity = 0.85;
            } else { dm.mat.emissiveIntensity = 0; }
            if (dm.bannerTimer > 0) {
                dm.bannerTimer -= dt;
                if (dm.bannerTimer <= 0) document.getElementById('hit-banner')?.classList.add('hidden');
            }
        }
        if (this.companion?.enabled && this.companion.root) {
            const st = this.ctrl.state;
            const cFwd = new THREE.Vector3(Math.sin(st.yaw), 0, Math.cos(st.yaw));
            const cRight = new THREE.Vector3(Math.cos(st.yaw), 0, -Math.sin(st.yaw));
            const dest = st.pos.clone().addScaledVector(cRight, -1.25).addScaledVector(cFwd, -0.45);
            dest.y = LabScene.sampleTerrainHeight(dest.x, dest.z);
            const dx = dest.x - this.companion.pos.x, dz = dest.z - this.companion.pos.z;
            const distC = Math.hypot(dx, dz);
            if (distC > 0.12) {
                this.companion.pos.lerp(dest, 1 - Math.exp(-4.5 * dt));
                this.companion.yaw = THREE.MathUtils.lerp(this.companion.yaw, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt));
                this.companion.gaitPhase += distC * 7.5 * dt;
            } else {
                this.companion.yaw = THREE.MathUtils.lerp(this.companion.yaw, st.yaw, 1 - Math.exp(-6 * dt));
            }
            const cBob = Math.min(0.08, distC * 0.04) * Math.abs(Math.sin(this.companion.gaitPhase));
            this.companion.root.position.set(this.companion.pos.x, this.companion.pos.y + 0.62 + cBob, this.companion.pos.z);
            this.companion.root.rotation.set(0, this.companion.yaw, 0);
        }
        // what the parkour key sees in the Lab: the ground, the gym blocks or hurdles, and the practice walls
        this.ctrl.state.topAt ||= (x, z) => {
            let top = LabScene.sampleTerrainHeight(x, z);
            const boxes = LabScene.terrainType === 'gym' ? LAB_GYM.blocks : (LabScene.vaultBarriers || []);
            for (const b of [...boxes, ...(LabScene.practiceWalls || [])]) {
                const bx = b.x ?? b.cx, bz = b.z ?? b.cz;
                if (Math.abs(x - bx) <= b.halfW && Math.abs(z - bz) <= b.halfD) top = Math.max(top, b.h ?? 4);
            }
            return top;
        };
        if (LabScene.vaultBarriers && !this.ctrl.state.parkour.active && !this.ctrl.state.vault.active && this.ctrl.state.vel.length() > 1.45) {
            const p = this.ctrl.state.pos;
            for (const b of (LabScene.terrainType === 'gym' ? LAB_GYM.blocks.filter((g) => g.vault) : LabScene.vaultBarriers)) {
                if (Math.abs(p.x - b.x) < b.halfW + 0.24 && Math.abs(p.z - b.z) < b.halfD + (LabScene.terrainType === 'gym' ? 0.75 : 0.34)) {
                    this.ctrl.triggerVault(b); break;
                }
            }
        }
        if (this.recorder?.active) {
            this.recorder.elapsed += dt;
            this.recorder.frames.push(this.captureSkeletonFrame(this.recorder.elapsed));
            if (this.recorder.elapsed >= 3.0) {
                this.recorder.active = false;
                const payload = JSON.stringify({ archetype: this.ctrl.state.archetype, fps: 60, duration: Number(this.recorder.elapsed.toFixed(3)), frames: this.recorder.frames }, null, 2);
                const a = document.createElement('a');
                a.href = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
                a.download = `clip_${this.ctrl.state.archetype}_${Date.now()}.json`;
                a.click();
                const es = document.getElementById('export-status');
                if (es) { es.textContent = `Downloaded ${this.recorder.frames.length}-frame clip!`; es.classList.remove('hidden'); }
            }
        }
        if (c.impactTimer > 0) {
            c.impactTimer -= dt;
            for (let i = 0; i < this.sparkMeshes.length; i++) {
                this.sparkVels[i].y -= 9.8 * dt;
                this.sparkMeshes[i].position.addScaledVector(this.sparkVels[i], dt);
                this.sparkMeshes[i].visible = c.impactTimer > 0;
            }
        }

        const dbg = LabScene.debug;
        dbg.group.visible = LabScene.showVectors;
        if (LabScene.showVectors) {
            const lf = this.ctrl.lFoot, rf = this.ctrl.rFoot, st = this.ctrl.state;
            dbg.lRing.position.set(lf.pos.x, lf.pos.y + 0.015, lf.pos.z);
            dbg.rRing.position.set(rf.pos.x, rf.pos.y + 0.015, rf.pos.z);
            dbg.lRing.material.color.setHex(lf.isPivotLeg ? 0x22d3ee : (lf.isStepping ? 0xf97316 : 0xfacc15));
            dbg.rRing.material.color.setHex(rf.isPivotLeg ? 0x22d3ee : (rf.isStepping ? 0xf97316 : 0xfacc15));
            const gp = LabScene.sampleTerrainHeight(st.pelvisWorldPos.x, st.pelvisWorldPos.z);
            dbg.plumbGeo.setFromPoints([st.pelvisWorldPos.clone(), new THREE.Vector3(st.pelvisWorldPos.x, gp + 0.01, st.pelvisWorldPos.z)]);
            dbg.velArrow.position.set(st.pelvisWorldPos.x, gp + 0.04, st.pelvisWorldPos.z);
            const spd = st.vel.length();
            if (spd > 0.08) {
                dbg.velArrow.setDirection(st.vel.clone().normalize());
                dbg.velArrow.setLength(kClamp(spd * 0.42, 0.25, 1.4), 0.14, 0.09);
            } else {
                dbg.velArrow.setDirection(new THREE.Vector3(Math.sin(st.yaw), 0, Math.cos(st.yaw)));
                dbg.velArrow.setLength(0.28, 0.10, 0.07);
            }
            dbg.lNormArrow.position.copy(lf.pos); dbg.lNormArrow.setDirection(LabScene.sampleTerrainNormal(lf.pos.x, lf.pos.z));
            dbg.rNormArrow.position.copy(rf.pos); dbg.rNormArrow.setDirection(LabScene.sampleTerrainNormal(rf.pos.x, rf.pos.z));
        }

        if (this.dodgeSwirlMesh && this.dodgeSwirlMat) {
            const dg = this.ctrl.state.dodge;
            this.dodgeSwirlMesh.visible = this.fxSettings.enabled && this.fxSettings.swirlEnabled && dg.active && dg.swirlAlpha > 0.02;
            if (this.dodgeSwirlMesh.visible) {
                const pPos = this.ctrl.state.pelvisWorldPos;
                this.dodgeSwirlMesh.position.set(pPos.x, pPos.y + 0.08, pPos.z);
                this.dodgeSwirlMesh.rotation.y = dg.kind === 'back' ? this.ctrl.state.yaw + Math.PI * 0.28 : this.ctrl.state.yaw;
                this.dodgeSwirlMat.opacity = dg.swirlAlpha;
            }
        }

        this.shakeIntensity = Math.max(0, (this.shakeIntensity || 0) - dt * 0.9);
        const orb = LabScene.camOrbit, pPos = this.ctrl.state.pelvisWorldPos;
        if (this.mobRush) {
            const st = this.ctrl.state;
            // Feed live incoming mob blade threat into player KinematicsBridge so [9] Auto-Block positions weapon blade via 2-Bone IK
            if (st.autoBlockEnabled && this.mobRush.state.active) {
                const threat = this.mobRush.getNearestIncomingThreat?.(st.pos) || null;
                this.ctrl.setAutoBlockThreat?.(threat);
            } else {
                this.ctrl.setAutoBlockThreat?.(null);
            }
            const seg = this.getActiveBladeSegment();
            const bmActive = Boolean(st.biomech?.active && st.biomech?.isActiveWindow);
            const swingActive = Boolean(bmActive || (st.combo?.active && (st.combo.trailActive || st.combo.phase === 'swing' || st.combo.phase === 'slash')));
            if (!swingActive) {
                if (this._mobRushSwingHits) this._mobRushSwingHits.clear();
            } else if (this.mobRush.state.active && seg) {
                const hitSet = this._mobRushSwingHits || (this._mobRushSwingHits = new Set());
                const bmAtk = bmActive && typeof BIOMECH_ATTACK_LIBRARY !== 'undefined' ? BIOMECH_ATTACK_LIBRARY[st.biomech.attackKey] : null;
                const res = this.mobRush.applyPlayerStrike({
                    pos: st.pos,
                    heading: st.yaw,
                    weaponType: st.weaponType,
                    comboStep: st.combo?.step || 1,
                    attackKind: bmActive ? st.biomech.kind : 'slash',
                    damage: bmAtk?.damage,
                    bladeStart: seg.bladeStart,
                    bladeEnd: seg.bladeEnd,
                    prevBladeStart: this._prevBladeSeg?.bladeStart || null,
                    prevBladeEnd: this._prevBladeSeg?.bladeEnd || null,
                    ignoreTargetIds: hitSet
                });
                if (res.hits.length) {
                    res.hits.forEach(h => hitSet.add(h.target.id));
                    if (this.fxSettings.enabled && this.fxSettings.hitStopEnabled) {
                        this.hitStopTimer = Math.max(this.hitStopTimer || 0, (this.fxSettings.hitStopMs ?? 55) / 1000);
                    }
                    if (this.fxSettings.enabled && this.fxSettings.shakeEnabled) {
                        this.shakeIntensity = Math.max(this.shakeIntensity || 0, 0.14 * (this.fxSettings.shakeScale ?? 1.0));
                    }
                }
            }
            const limbsDmg = st.damage?.limbs;
            const mrOut = this.mobRush.step(dt, {
                pos: st.pos,
                yaw: st.yaw,
                weaponType: st.weaponType,
                offHandType: st.offHandType,
                comboStep: st.combo?.step || 1,
                attackKind: bmActive ? st.biomech.kind : 'slash',
                bladeStart: seg?.bladeStart || null,
                bladeEnd: seg?.bladeEnd || null,
                bladeQuat: seg?.bladeQuat || null,
                swingActive,
                isSwinging: swingActive,
                meleeDef: st.meleeDef ?? 45,
                lArmHp: limbsDmg?.L_ARM?.hp ?? 100,
                rArmHp: limbsDmg?.R_ARM?.hp ?? 100,
                lArmSevered: Boolean(limbsDmg?.L_ARM?.severed),
                rArmSevered: Boolean(limbsDmg?.R_ARM?.severed),
                blockingActive: Boolean(st.autoBlockGuard?.active || st.guardHold || (st.autoBlockBlend || 0) > 0.25),
                isDodging: Boolean(st.dodge?.active),
                isParrying: Boolean(st.parryTimer > 0 || st.weaponPhysics?.guardActive),
                autoBlock: Boolean(st.autoBlockEnabled),
                bodyParts: this.ctrl.getBodyPartCapsules?.() || null
            }, this.getLockExtraTargets());
            this._prevBladeSeg = seg;
            this._lastLockedTarget = mrOut?.locked || null;
            if (mrOut?.locked) {
                if (!orb.dragging && this.camPreset === 'orbit') {
                    orb.yaw = kLerpAngle(orb.yaw, mrOut.locked.cameraYaw, 1 - Math.exp(-7.5 * dt));
                }
                if (!st.pivot?.active && (st.combo?.active || st.biomech?.active || st.vel.length() < 3.6)) {
                    st.yaw = kLerpAngle(st.yaw, mrOut.locked.facingYaw, 1 - Math.exp(-12.0 * dt));
                }
            }
        }
        if (this.ballisticLine && this.ctrl?.state) {
            const wt = this.ctrl.state.weaponType;
            const isRanged = wt === 'crossbow' || wt === 'rifle';
            this.ballisticLine.visible = isRanged && typeof computeBallisticTrajectory === 'function';
            if (this.ballisticLine.visible) {
                const root = this.ctrl.rig?.twoHandWeaponRoot;
                const bmCfg = this.ctrl.state.biomech?.config || {};
                const mPos = root ? new THREE.Vector3(0, 0, 0.72).applyQuaternion(root.quaternion).add(root.position) : this.ctrl.state.pos.clone().add(new THREE.Vector3(0, 1.35, 0));
                const pitchRad = ((bmCfg.aimPitch ?? 4) * Math.PI) / 180;
                const yaw = this.ctrl.state.yaw || 0;
                const mDir = { x: Math.sin(yaw) * Math.cos(pitchRad), y: Math.sin(pitchRad), z: Math.cos(yaw) * Math.cos(pitchRad) };
                const pts = computeBallisticTrajectory(mPos, mDir, bmCfg.muzzleVel ?? 24, bmCfg.gravity ?? 9.8, 40, 0.035);
                const attr = this.ballisticLine.geometry.attributes.position;
                for (let i = 0; i < pts.length; i++) attr.setXYZ(i, pts[i].x, pts[i].y, pts[i].z);
                attr.needsUpdate = true;
            }
        }
        if (this.camPreset === 'side') orb.yaw = this.ctrl.state.yaw + Math.PI * 0.5;
        else if (this.camPreset === 'rear') orb.yaw = this.ctrl.state.yaw + Math.PI;
        if (this.followCam) {
            const stCam = this.ctrl.state;
            const spdCam = stCam.vel.length();
            const autoModeHint = (stCam.parkour?.active || stCam.vault?.active || stCam.dodge?.active || this._lastLockedTarget?.target || stCam.crouchBlend > 0.5)
                ? 'center'
                : ((stCam.isMounted || stCam.isFlying || stCam.runBlend > 0.55 || spdCam > 4.2) ? 'fast' : 'default');
            // in the gym, keep her in frame while she is off the ground
            const lift = LabScene.terrainType === 'gym' ? Math.max(0, pPos.y - 1.0 - stCam.posY) : 0;
            const fcRes = this.followCam.step(LabScene.camera, dt, {
                targetPos: { x: stCam.pos.x, y: LabScene.sampleTerrainHeight(stCam.pos.x, stCam.pos.z) + Math.max(0, stCam.posY - LabScene.sampleTerrainHeight(stCam.pos.x, stCam.pos.z)) + lift, z: stCam.pos.z },
                velocity: { x: stCam.vel.x, y: stCam.vy || 0, z: stCam.vel.z },
                desiredYaw: orb.yaw,
                desiredPitch: orb.pitch,
                zoomScale: orb.distance / 4.2,
                orbitFromFocus: true,
                immediateRotation: Boolean(orb.dragging),
                shakeIntensity: this.shakeIntensity,
                autoModeHint
            });
            this._lastFollowCam = fcRes;
            if (fcRes?.focusPos) orb.target.set(fcRes.focusPos.x, fcRes.focusPos.y, fcRes.focusPos.z);
        } else {
            orb.target.lerp(new THREE.Vector3(pPos.x, pPos.y + 0.15, pPos.z), 1 - Math.exp(-10 * dt));
            LabScene.camera.position.set(
                orb.target.x + orb.distance * Math.cos(orb.pitch) * Math.sin(orb.yaw) + (Math.random() - 0.5) * this.shakeIntensity,
                orb.target.y + orb.distance * Math.sin(orb.pitch) + (Math.random() - 0.5) * this.shakeIntensity,
                orb.target.z + orb.distance * Math.cos(orb.pitch) * Math.cos(orb.yaw)
            );
            LabScene.camera.lookAt(orb.target);
        }
        LabScene.dirLight.position.set(pPos.x + 8, pPos.y + 14, pPos.z + 9);
        LabScene.dirLight.target.position.copy(pPos);
        if (LabScene.alaskanSky) {
            const ovEl = typeof document !== 'undefined' ? document.getElementById('sky-overlay-canvas') : null;
            LabScene.alaskanSky.render2DOverlay?.(LabScene.camera, ovEl, { hidden: Boolean(typeof LabUI !== 'undefined' && LabUI.uiHidden) });
        }
        if (typeof CombatVfxEngine !== 'undefined') {
            if (this.swipeRig) {
                CombatVfxEngine.updateSwipe(THREE, this.swipeRig, dt, {
                    enabled: this.fxSettings.enabled && this.fxSettings.swipeEnabled,
                    palette: this.fxSettings.swipePalette || 'gold',
                    opacityScale: this.fxSettings.trailIntensity ?? 1.0,
                    reach: 1.05
                });
            }
            if (this.shockwaves?.length) CombatVfxEngine.stepShockwaves(LabScene.scene, this.shockwaves, dt);
            if (this.lightningBolts?.length) CombatVfxEngine.stepLightningBolts(LabScene.scene, this.lightningBolts, dt);
            if (this.dummy?.pivot?.userData?._hitJuice) CombatVfxEngine.stepActorHitJuice(this.dummy.pivot, dt);
        }
        this.stepUpdate5?.(dt);
        this.stepMovementUpdate?.(dt);
        this.stepSpeedSenseUpdate?.(dt);
        this.stepMagicLabEvents?.(dt);
        this.mapleSys?.update?.(dt);
        this.animeOverlay?.step?.(dt);
    },

    stepMagicLabEvents() {
        const st = this.ctrl?.state;
        const ev = st?.magic?.lastEvent;
        if (!ev || !LabScene.scene) return;
        const p = st.pos || { x: 0, z: 0 };
        const yaw = st.yaw || 0;
        const gy = LabScene.sampleTerrainHeight ? LabScene.sampleTerrainHeight(p.x, p.z) : 0;
        const ahead = { x: p.x + Math.sin(yaw) * 1.4, y: gy + 1.05, z: p.z + Math.cos(yaw) * 1.4 };
        if (ev === 'RUNE_LOCK_ACTIVATED') {
            this.u5ShowCallout?.('⚡ RUNE PT LOCKED!', 'rgba(14,116,144,0.94)');
            if (typeof CombatVfxEngine !== 'undefined') {
                const sw = CombatVfxEngine.spawnShockwave(THREE, LabScene.scene, ahead, 1.35, 0x38bdf8);
                if (sw) this.shockwaves.push(sw);
            }
        } else if (ev === 'RESIN_CAVITATION_BURST') {
            this.u5ShowCallout?.('💧 RESIN CAVITATION SNAP!', 'rgba(6,78,59,0.94)');
            this.shakeIntensity = Math.max(this.shakeIntensity || 0, 0.14);
            if (typeof CombatVfxEngine !== 'undefined') {
                const sw = CombatVfxEngine.spawnShockwave(THREE, LabScene.scene, ahead, 1.65, 0x22d3ee);
                if (sw) this.shockwaves.push(sw);
            }
        } else if (ev === 'SCALAR_COLLAPSE_IMPACT') {
            this.u5ShowCallout?.('🌌 SCALAR COLLAPSE (0.25x)!', 'rgba(88,28,135,0.95)');
            this.shakeIntensity = Math.max(this.shakeIntensity || 0, 0.28);
            if (typeof CombatVfxEngine !== 'undefined') {
                const sw = CombatVfxEngine.spawnShockwave(THREE, LabScene.scene, { x: p.x, y: gy + 0.15, z: p.z }, 3.2, 0xc084fc);
                if (sw) this.shockwaves.push(sw);
            }
        } else if (ev === 'VOID_INVERSION_LOCKED') {
            this.u5ShowCallout?.('🕷️ VOID-TOUCH HINGE INVERTED!', 'rgba(153,27,27,0.94)');
        }
        const aaEv = st?.actionAttack?.lastEvent;
        if (aaEv && LabScene.scene) {
            if (aaEv === 'ARCHERY_ARROW_RELEASED' && this.boltMesh && this.bolt?.pos && this.bolt?.vel) {
                const fwd = new THREE.Vector3(Math.sin(yaw), 0.04, Math.cos(yaw)).normalize();
                this.bolt.active = true;
                this.bolt.pos.set(p.x + fwd.x * 0.45, gy + 1.38, p.z + fwd.z * 0.45);
                this.bolt.vel.copy(fwd).multiplyScalar(24.0);
                this.boltMesh.position.copy(this.bolt.pos);
                this.boltMesh.visible = true;
                this.u5ShowCallout?.('🏹 ARROW RELEASED!', 'rgba(6,78,59,0.94)');
            } else if (aaEv === 'SHIELD_BASH_STUN') {
                this.u5ShowCallout?.('🛡️ SHIELD BASH STUN!', 'rgba(180,83,9,0.94)');
                this.shakeIntensity = Math.max(this.shakeIntensity || 0, 0.16);
            } else if (aaEv === 'ACTION_HEAVY_CLEAVE_IMPACT' || aaEv === 'ACTION_SWEEP_IMPACT') {
                this.shakeIntensity = Math.max(this.shakeIntensity || 0, 0.20);
            }
        }
    },

    u5State: {
        heroHp: 100, heroMaxHp: 100, lootCount: 0,
        nodeState: null, nodeMesh: null, nodeRespawn: 0,
        bossState: null, bossBeamTimer: 0, bossBeamAngle: 0, bossMinions: [],
        bossProjectiles: [], bossFirePatches: [],
        exitRising: false, exitTime: 0,
        impactFrames: 0, heartbeatTimer: 0, slowMoTimer: 0,
        deathCoreOrb: null, deathCoreTimer: 0, rewardOrb: null,
        levelUp: null
    },

    u5ShowCallout(text, bg = 'rgba(6,78,59,0.92)') {
        const el = typeof document !== 'undefined' ? document.getElementById('u5-callout') : null;
        const tx = typeof document !== 'undefined' ? document.getElementById('u5-callout-text') : null;
        if (!el || !tx) return;
        tx.textContent = text;
        el.style.background = bg;
        el.classList.remove('hidden');
        clearTimeout(this._u5CalloutT);
        this._u5CalloutT = setTimeout(() => el.classList.add('hidden'), 1200);
    },

    _getSharedAudioCtx() {
        if (typeof window === 'undefined' || window.__dfAudioError) return null;
        try {
            if (!window.__dfSharedAudioCtx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                window.__dfSharedAudioCtx = new AC();
            }
            if (window.__dfSharedAudioCtx.state === 'suspended') window.__dfSharedAudioCtx.resume().catch(() => {});
            return window.__dfSharedAudioCtx;
        } catch (_) {
            window.__dfAudioError = true;
            return null;
        }
    },

    u5PlayTone(kind, param = 1.0) {
        try {
            const ctx = this._getSharedAudioCtx();
            if (!ctx) return;
            const now = ctx.currentTime;
            const o = ctx.createOscillator(), g = ctx.createGain();
            if (kind === 'clink') {
                o.type = 'triangle'; o.frequency.setValueAtTime(360 * param, now); o.frequency.exponentialRampToValueAtTime(120 * param, now + 0.08);
                g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
                o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + 0.095);
            } else if (kind === 'parry') {
                o.type = 'triangle'; o.frequency.setValueAtTime(param > 1 ? 1980 : 1620, now);
                g.gain.setValueAtTime(0.2, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
                o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + 0.45);
            } else if (kind === 'heartbeat') {
                o.type = 'sine'; o.frequency.setValueAtTime(68, now); o.frequency.exponentialRampToValueAtTime(32, now + 0.14);
                g.gain.setValueAtTime(0.26, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
                o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + 0.18);
            } else if (kind === 'xpWhoosh') {
                o.type = 'sine'; o.frequency.setValueAtTime(220, now); o.frequency.exponentialRampToValueAtTime(520, now + 0.55);
                g.gain.setValueAtTime(0.14, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
                o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + 0.62);
            } else if (kind === 'levelUpChime') {
                [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
                    const osc = ctx.createOscillator(), gn = ctx.createGain();
                    const t = now + idx * 0.05;
                    osc.type = 'triangle'; osc.frequency.setValueAtTime(f, t);
                    gn.gain.setValueAtTime(0.15, t); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
                    osc.connect(gn).connect(ctx.destination); osc.start(t); osc.stop(t + 0.78);
                });
            } else if (kind === 'statTick') {
                o.type = 'sine'; o.frequency.setValueAtTime(880, now);
                g.gain.setValueAtTime(0.08, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
                o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + 0.05);
            } else {
                o.type = 'sawtooth'; o.frequency.setValueAtTime(84, now); o.frequency.exponentialRampToValueAtTime(32, now + 0.45);
                g.gain.setValueAtTime(0.28, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
                o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + 0.5);
            }
        } catch (_) {}
    },

    u5SetTarget(kind = 'dummy') {
        if (!LabScene.u5Config) return;
        LabScene.u5Config.target = kind;
        const st = this.u5State;
        if (st.nodeMesh) { LabScene.scene?.remove(st.nodeMesh); st.nodeMesh = null; }
        st.nodeState = null; st.nodeRespawn = 0;
        st.bossMinions.forEach(m => LabScene.scene?.remove(m.mesh));
        st.bossMinions = [];
        st.bossProjectiles.forEach(p => LabScene.scene?.remove(p.mesh));
        st.bossProjectiles = [];
        st.bossFirePatches.forEach(f => LabScene.scene?.remove(f.mesh));
        st.bossFirePatches = [];
        if (st.deathCoreOrb) { LabScene.scene?.remove(st.deathCoreOrb); st.deathCoreOrb = null; }
        if (st.rewardOrb) { LabScene.scene?.remove(st.rewardOrb); st.rewardOrb = null; }
        st.exitRising = false; st.exitTime = 0;
        LabScene.u5ExitStones?.forEach(s => { s.mesh.position.y = s.startY; });
        if (LabScene.u5CoreBeam) LabScene.u5CoreBeam.visible = false;

        if (this.dummy) {
            this.dummy.enabled = (kind === 'dummy');
            this.dummy.group.visible = (kind === 'dummy');
        }
        if (LabScene.u5GolemRig?.root) {
            LabScene.u5GolemRig.root.visible = (kind === 'boss');
            LabScene.u5CoverRocks?.forEach(r => { r.mesh.visible = (kind === 'boss'); if (kind === 'boss') r.mesh.position.y = -1.2; });
        }
        if ((kind === 'ironwood' || kind === 'ruby') && typeof GatheringAndHitboxEngine !== 'undefined' && typeof GatheringAndHitboxVfx !== 'undefined') {
            const cfg = GatheringAndHitboxEngine.NODE_TYPES[kind] || GatheringAndHitboxEngine.NODE_TYPES.ironwood;
            st.nodeState = GatheringAndHitboxEngine.createResourceNodeState(kind, { x: 0, z: -3.6 });
            st.nodeMesh = GatheringAndHitboxVfx.createGatherableNodeMesh(THREE, cfg);
            st.nodeMesh.position.set(0, 0, -3.6);
            LabScene.scene?.add(st.nodeMesh);
            GatheringAndHitboxVfx.syncGatherableNodeVisuals(st.nodeMesh, 1.0, {
                cracks: LabScene.u5Config.cracks, oreGlints: LabScene.u5Config.oreGlints
            });
        }
        if (kind === 'boss' && typeof GatheringAndHitboxEngine !== 'undefined') {
            st.bossState = GatheringAndHitboxEngine.createBossEncounterState({ maxHp: 400 });
            if (LabScene.u5GolemRig?.desperationRing) LabScene.u5GolemRig.desperationRing.visible = false;
        }
        this.u5SyncHud?.();
    },

    u5SyncHud() {
        if (typeof document === 'undefined') return;
        const isBoss = LabScene.u5Config?.target === 'boss';
        const bh = document.getElementById('u5-boss-hud');
        if (bh) bh.classList.toggle('hidden', !isBoss);
        const bs = this.u5State.bossState;
        if (isBoss && bs) {
            const pct = Math.max(0, (bs.hp / bs.maxHp) * 100);
            const fill = document.getElementById('u5-boss-hp-fill');
            if (fill) fill.style.width = `${pct}%`;
            const stag = document.getElementById('u5-boss-stagger-fill');
            if (stag) stag.style.width = `${Math.min(100, ((bs.stagger || 0) / Math.max(1, bs.staggerThreshold || 120)) * 100)}%`;
            const aiPill = document.getElementById('u5-boss-ai-pill');
            if (aiPill) aiPill.textContent = bs.currentMove ? `${bs.aiState} · ${bs.currentMove}` : (bs.aiState || 'IDLE');
            const num = document.getElementById('u5-boss-hp-num');
            if (num) num.textContent = `${Math.ceil(bs.hp)} / ${bs.maxHp}`;
            document.getElementById('u5-boss-immune')?.classList.toggle('hidden', !bs.immune);
            const cp = document.getElementById('u5-boss-cp');
            if (cp) cp.textContent = bs.checkpointReached ? '🚩 Checkpoint Saved (Phase 2)' : '🚩 Checkpoint (50%)';
            document.getElementById('u5-desp-wrap')?.classList.toggle('hidden', !bs.desperationActive);
            this.u5RenderPatternStrip?.();
        }
        const lu = this.u5State.levelUp;
        if (lu) {
            const xb = document.getElementById('u5-xp-badge');
            if (xb) xb.textContent = `LV ${lu.level} · ${Math.floor(lu.displayedXp)}/${lu.xpToNext} XP`;
            const xf = document.getElementById('u5-xp-fill');
            if (xf) xf.style.width = `${Math.min(100, (lu.displayedXp / Math.max(1, lu.xpToNext)) * 100)}%`;
        }
        const lc = document.getElementById('u5-loot-count');
        if (lc) lc.textContent = `Loot: ${this.u5State.lootCount}`;
    },

    u5HandleImpact(impactPos, dmg = 48) {
        const cfg = LabScene.u5Config;
        const st = this.u5State;
        if (!cfg || typeof GatheringAndHitboxEngine === 'undefined') return;
        if (cfg.impactFrame) st.impactFrames = 2;
        if (LabScene.u5Fx && impactPos) LabScene.u5Fx.spawnDecal(impactPos.x, 0, impactPos.z, cfg.target === 'boss' ? 0xf97316 : 0xdc2626);

        if (cfg.parryMode === 'auto-perfect') {
            this.u5TriggerParry('auto-perfect');
            return;
        }

        if ((cfg.target === 'ironwood' || cfg.target === 'ruby') && st.nodeState && !st.nodeState.harvested) {
            const hit = GatheringAndHitboxEngine.applyGatheringStrike(st.nodeState, {
                layers: { ...GatheringAndHitboxEngine.DEFAULT_LAYERS, cracks: cfg.cracks, oreGlints: cfg.oreGlints, mercyFrames: cfg.mercyFrames, impactFrame: cfg.impactFrame }
            });
            if (hit.immune) { this.u5ShowCallout('IMMUNE', 'rgba(30,58,138,0.92)'); return; }
            if (hit.hit) {
                this.u5PlayTone('clink', hit.clinkPitch);
                if (st.nodeMesh?.userData?.nodeParts) {
                    st.nodeMesh.userData.nodeParts.flashTimer = 0.095;
                    st.nodeMesh.userData.nodeParts.recoilTilt = -0.28;
                    st.nodeMesh.userData.nodeParts.squashTimer = 0.14;
                    if (cfg.mercyFrames && !hit.broken) st.nodeMesh.userData.nodeParts.mercyTimer = 0.35;
                    GatheringAndHitboxVfx.syncGatherableNodeVisuals(st.nodeMesh, hit.hpFrac, { cracks: cfg.cracks, oreGlints: cfg.oreGlints });
                }
                if (hit.broken) {
                    st.nodeMesh.visible = false;
                    st.nodeRespawn = 1.6;
                    const nCfg = GatheringAndHitboxEngine.NODE_TYPES[cfg.target] || GatheringAndHitboxEngine.NODE_TYPES.ironwood;
                    LabScene.u5Fx?.spawnShatterChunks(st.nodeMesh.position, nCfg.rockColor, 10);
                    LabScene.u5Fx?.spawnArcingLoot(st.nodeMesh.position, () => this.ctrl.state.pos, nCfg.color, () => {
                        st.lootCount++;
                        this.u5SyncHud();
                        this.u5ShowCallout(`+${nCfg.yieldItem.toUpperCase()}!`, 'rgba(6,78,59,0.92)');
                    });
                }
            }
            return;
        }

        if (cfg.target === 'boss' && st.bossState && !st.bossState.dead) {
            if (st.bossMinions.length > 0) {
                const mn = st.bossMinions.pop();
                LabScene.u5Fx?.spawnShatterChunks(mn.mesh.position, 0xf97316, 6, 0xff4500, 1.5);
                LabScene.scene?.remove(mn.mesh);
                this.u5PlayTone('clink', 1.25);
                this.u5GrantXP?.(30);
                return;
            }
            const res = GatheringAndHitboxEngine.evaluateBossStrike(
                st.bossState,
                this.ctrl?.state?.pos || { x: 0, z: 0 },
                { coreCritDmg: cfg.coreCritDmg ?? 52, armorDmg: 6, staggerGain: 42 },
                { ...GatheringAndHitboxEngine.DEFAULT_LAYERS, impactFrame: cfg.impactFrame }
            );
            if (res.immune) { this.u5ShowCallout('BOSS IMMUNE!', 'rgba(51,65,85,0.92)'); return; }
            if (res.isCoreHit) this.u5GrantXP?.(20);
            if (res.interrupted) {
                this.u5PlayTone('parry', 1.2);
                this.u5ShowCallout(`INTERRUPTED! ${res.damage} DMG!`, 'rgba(180,83,9,0.95)');
            } else if (res.staggered) {
                this.u5PlayTone('parry', 1.2);
                this.u5GrantXP?.(35);
                this.u5ShowCallout('STAGGERED! FREE DAMAGE!', 'rgba(180,83,9,0.95)');
                LabScene.u5Fx?.spawnLightRing(LabScene.u5GolemRig.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xfde047, 4.5, 0.55);
            } else if (res.phaseTransition) {
                this.u5PlayTone('rumble');
                this.u5ShowCallout('PHASE 2 — CHECKPOINT SAVED!', 'rgba(154,52,18,0.94)');
                LabScene.u5Fx?.spawnLightRing(LabScene.u5GolemRig.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xff6b00, 4.8, 0.65);
            } else if (res.desperationTriggered) {
                this.u5PlayTone('rumble');
                this.u5ShowCallout('DESPERATION — HIT CORE!', 'rgba(153,27,27,0.94)');
                if (LabScene.u5GolemRig?.desperationRing) LabScene.u5GolemRig.desperationRing.visible = true;
            } else if (res.dead) {
                this.u5GrantXP?.(110);
                this.u5TriggerBossAction('kill');
            } else if (!res.isCoreHit) {
                this.u5ShowCallout(`ARMOR (${res.damage})`, 'rgba(51,65,85,0.88)');
            }
            this.u5SyncHud();
        }
    },

    u5GrantXP(amount = 0) {
        if (typeof GatheringAndHitboxEngine === 'undefined') return;
        const st = this.u5State;
        if (!st.levelUp) st.levelUp = GatheringAndHitboxEngine.createLevelUpState();
        const res = GatheringAndHitboxEngine.grantXp(st.levelUp, amount, LabScene.u5Config?.levelUpJuice !== false);
        if (res.whoosh) this.u5PlayTone('xpWhoosh');
        if (res.leveledNow) {
            LabScene.u5Config.coreCritDmg = Math.min(100, (LabScene.u5Config.coreCritDmg || 52) + 3);
            this.u5ShowCallout(`LEVEL ${st.levelUp.level}!`, 'rgba(161,98,7,0.95)');
        }
        this.u5SyncHud();
    },

    u5DamageHero(rawDmg = 18) {
        if (this.ctrl?.state?.dodge?.active) {
            this.u5ShowCallout('I-FRAME DODGE!', 'rgba(6,95,70,0.92)');
            return;
        }
        const st = this.u5State;
        const res = (typeof GatheringAndHitboxEngine !== 'undefined')
            ? GatheringAndHitboxEngine.evaluatePlayerMercyDamage(st.heroHp, st.heroMaxHp, rawDmg, LabScene.u5Config?.bossMercy !== false)
            : { finalDmg: rawDmg, nextHp: Math.max(0, st.heroHp - rawDmg), mercyTriggered: false };
        st.heroHp = res.nextHp;
        this.shakeIntensity = Math.max(this.shakeIntensity || 0, 0.28);
        if (res.mercyTriggered) {
            document.getElementById('u5-mercy-badge')?.classList.remove('hidden');
            setTimeout(() => document.getElementById('u5-mercy-badge')?.classList.add('hidden'), 2400);
            this.u5ShowCallout(`MERCY x2! (${st.heroHp} HP)`, 'rgba(146,64,14,0.94)');
        } else {
            this.u5ShowCallout(`-${res.finalDmg} HP (${st.heroHp})`, 'rgba(153,27,27,0.92)');
        }
        if (st.heroHp <= 0) st.heroHp = st.heroMaxHp;
    },

    u5StartBossMove(moveName) {
        if (!moveName) return;
        const st = this.u5State;
        if (LabScene.u5Config?.target !== 'boss') this.u5SetTarget('boss');
        const bs = st.bossState;
        if (!bs || bs.dead) return;
        const cfg = LabScene.u5Config;
        bs.currentMove = moveName;
        bs.aiState = 'WINDUP';
        bs.stateTimer = cfg.windupTime ?? 1.0;
        bs.slamFeintDone = false;
        const pPos = this.ctrl?.state?.pos || { x: 0, z: 0 };
        const bx = bs.pos?.x ?? 0, bz = bs.pos?.z ?? -3.6;
        bs.targetPos = { x: pPos.x, z: pPos.z };
        if (cfg.showTelegraphs && LabScene.u5Fx) {
            const sc = cfg.hitboxScale ?? 0.75;
            if (moveName === 'SLAM') LabScene.u5Fx.spawnTelegraphRing(pPos.x, pPos.z, 2.9 * sc, bs.stateTimer + (bs.phase === 2 ? 0.35 : 0), 0xef4444);
            else if (moveName === 'SWEEP') LabScene.u5Fx.spawnTelegraphRing(bx, bz, 5.2 * sc, bs.stateTimer, 0xf97316);
            else if (moveName === 'THROW') LabScene.u5Fx.spawnTelegraphRing(pPos.x, pPos.z, 1.9 * sc, bs.stateTimer + 0.55, 0xef4444);
            else if (moveName === 'METEOR') {
                for (let i = 0; i < 4; i++) {
                    const mx = (Math.random() - 0.5) * 8, mz = (Math.random() - 0.5) * 7 - 1;
                    LabScene.u5Fx.spawnTelegraphRing(mx, mz, 1.85 * sc, bs.stateTimer + 0.65, 0xf59e0b);
                    const mm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: 0x3f3733, emissive: 0xff5500, emissiveIntensity: 0.8 }));
                    mm.position.set(mx, 12, mz); LabScene.scene?.add(mm);
                    st.bossProjectiles.push({ mesh: mm, start: new THREE.Vector3(mx, 12, mz), target: new THREE.Vector3(mx, 0.3, mz), t: 0, dur: bs.stateTimer + 0.65, rad: 1.85 * sc, dmg: 20, type: 'METEOR' });
                }
            } else if (moveName === 'BEAM') {
                st.bossBeamAngle = Math.atan2(pPos.x - bx, pPos.z - bz) - 0.65;
                this.u5ShowCallout('CORE BEAM — USE COVER ROCKS!', 'rgba(180,83,9,0.94)');
            } else if (moveName === 'MINIONS') {
                LabScene.u5Fx.spawnTelegraphRing(bx - 2.0, bz + 1.8, 1.1, bs.stateTimer, 0xfacc15);
                LabScene.u5Fx.spawnTelegraphRing(bx + 2.0, bz + 1.8, 1.1, bs.stateTimer, 0xfacc15);
            }
        }
        this.u5SyncHud();
    },

    u5TriggerParry(mode = 'auto-perfect') {
        if (typeof GatheringAndHitboxEngine === 'undefined') return;
        const win = GatheringAndHitboxEngine.evaluateParryWindow(0.68, mode);
        const out = GatheringAndHitboxEngine.computeParryOutcome(win.grade);
        this.u5PlayTone('parry', out.isPerfect ? 1.2 : 1.0);
        const pos = this.ctrl?.state?.pos?.clone?.().add(new THREE.Vector3(0, 1.05, -0.8)) || new THREE.Vector3(0, 1.05, -0.8);
        LabScene.u5Fx?.spawnLightRing(pos, out.ringColorHex, out.ringScale, 0.45);
        this.u5ShowCallout(out.callout, out.isPerfect ? 'rgba(6,78,59,0.94)' : 'rgba(146,64,14,0.94)');
        if (out.hitstopSec > 0) this.hitStopTimer = Math.max(this.hitStopTimer || 0, out.hitstopSec);
        if (out.cinematicSlowMoSec > 0) this.u5State.slowMoTimer = out.cinematicSlowMoSec;
    },

    u5TriggerBossAction(action) {
        const st = this.u5State;
        if (LabScene.u5Config?.target !== 'boss') this.u5SetTarget('boss');
        const bs = st.bossState;
        if (!bs) return;
        if (action === 'phase2') {
            bs.hp = Math.min(bs.hp, bs.checkpointHp); bs.phase = 2; bs.checkpointReached = true; bs.immune = true; bs.immuneTimer = 1.85;
            this.u5PlayTone('rumble');
            this.u5ShowCallout('PHASE 2 — CHECKPOINT SAVED!', 'rgba(154,52,18,0.94)');
            LabScene.u5Fx?.spawnLightRing(LabScene.u5GolemRig.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xff6b00, 4.8, 0.65);
        } else if (action === 'beam') {
            st.bossBeamTimer = 1.65;
            this.u5ShowCallout('CORE BEAM — COVER ROCK!', 'rgba(180,83,9,0.94)');
        } else if (action === 'minions') {
            this.u5PlayTone('rumble');
            this.u5ShowCallout('LAVA MINIONS SPAWNED!', 'rgba(180,83,9,0.94)');
            const mMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5, roughness: 0.35 });
            for (let i = 0; i < 3; i++) {
                const m = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), mMat);
                m.position.set(-1.1 + i * 1.1, 0.25, -2.5);
                LabScene.scene?.add(m);
                st.bossMinions.push({ mesh: m, hopT: i * 0.7 });
            }
        } else if (action === 'desperation') {
            bs.hp = Math.min(bs.hp, 48); bs.desperationActive = true; bs.desperationCharge = 0;
            if (LabScene.u5GolemRig?.desperationRing) LabScene.u5GolemRig.desperationRing.visible = true;
            this.u5PlayTone('rumble');
            this.u5ShowCallout('DESPERATION — HIT CORE!', 'rgba(153,27,27,0.94)');
        } else if (action === 'mercy') {
            st.heroHp = 18;
            const res = GatheringAndHitboxEngine.evaluatePlayerMercyDamage(st.heroHp, st.heroMaxHp, 22, true);
            st.heroHp = res.nextHp;
            if (res.mercyTriggered) {
                document.getElementById('u5-mercy-badge')?.classList.remove('hidden');
                setTimeout(() => document.getElementById('u5-mercy-badge')?.classList.add('hidden'), 2400);
                this.u5ShowCallout(`MERCY x2! (${st.heroHp} HP LEFT)`, 'rgba(146,64,14,0.94)');
            }
        } else if (action === 'kill') {
            bs.hp = 0; bs.dead = true; bs.desperationActive = false; bs.immune = false;
            if (LabScene.u5GolemRig?.desperationRing) LabScene.u5GolemRig.desperationRing.visible = false;
            if (LabScene.u5GolemRig?.root) LabScene.u5GolemRig.root.visible = false;
            st.impactFrames = 4; this.hitStopTimer = 0.2; this.shakeIntensity = 0.35;
            const sf = typeof document !== 'undefined' ? document.getElementById('screen-flash') : null;
            if (sf) { sf.style.opacity = '0.9'; setTimeout(() => { sf.style.opacity = '0'; }, 140); }
            const bp = LabScene.u5GolemRig?.root?.position || new THREE.Vector3(0, 0, -3.6);
            LabScene.u5Fx?.spawnShatterChunks(bp, 0x3a322e, 14, 0xff5500, 1.8);
            LabScene.u5Fx?.spawnLightRing(bp.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xfef08a, 5.8, 0.7);
            const cOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xff6b00, emissiveIntensity: 2.8 }));
            cOrb.position.set(bp.x, 1.45, bp.z);
            LabScene.scene?.add(cOrb);
            st.deathCoreOrb = cOrb; st.deathCoreTimer = 1.4;
            st.exitRising = true; st.exitTime = 0;
            this.u5PlayTone('rumble');
            this.u5ShowCallout('BOSS DEFEATED — LAVA CORE & EXIT!', 'rgba(154,52,18,0.96)');
        }
        this.u5SyncHud();
    },

    stepUpdate5(dt) {
        const cfg = LabScene.u5Config;
        const st = this.u5State;
        if (!cfg) return;
        const nowSec = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;

        const wrap = typeof document !== 'undefined' ? document.getElementById('canvas-container') : null;
        if (wrap) {
            if (st.impactFrames > 0) {
                wrap.classList.toggle('impact-frame', st.impactFrames % 2 === 0);
                wrap.classList.toggle('impact-frame-invert', st.impactFrames % 2 === 1);
                st.impactFrames--;
            } else {
                wrap.classList.remove('impact-frame', 'impact-frame-invert');
            }
        }

        if (st.nodeMesh && typeof GatheringAndHitboxVfx !== 'undefined') {
            GatheringAndHitboxVfx.stepGatherableNodeJuice(st.nodeMesh, dt, nowSec);
        }
        if (st.nodeRespawn > 0) {
            st.nodeRespawn -= dt;
            if (st.nodeRespawn <= 0) this.u5SetTarget(cfg.target);
        }

        if (LabScene.u5Hitboxes) {
            const showHb = Boolean(cfg.hitboxes);
            LabScene.u5Hitboxes.hitboxWire.visible = showHb;
            LabScene.u5Hitboxes.hurtboxWire.visible = showHb;
            if (showHb && this.ctrl?.state) {
                const p = this.ctrl.state.pos, y = this.ctrl.state.yaw;
                LabScene.u5Hitboxes.hitboxWire.position.set(p.x + Math.sin(y) * 1.15, p.y + 0.95, p.z + Math.cos(y) * 1.15);
                const tp = (cfg.target === 'boss' ? LabScene.u5GolemRig?.root?.position : (st.nodeMesh ? st.nodeMesh.position : this.dummy?.group?.position)) || new THREE.Vector3(0, 0, -3.6);
                LabScene.u5Hitboxes.hurtboxWire.position.set(tp.x, tp.y + 0.9, tp.z);
            }
        }

        if (cfg.target === 'boss' && st.bossState && LabScene.u5GolemRig?.root?.visible) {
            this.u5StepBossAI(dt, nowSec);
        }

        if (st.bossBeamTimer > 0 && LabScene.u5CoreBeam && LabScene.u5GolemRig) {
            st.bossBeamTimer -= dt;
            st.bossBeamAngle = (st.bossBeamAngle || 0) + dt * 0.72;
            const bOrig = LabScene.u5GolemRig.root.position.clone().add(new THREE.Vector3(0, 1.4, 0));
            const beamRes = (typeof GatheringAndHitboxEngine !== 'undefined' && LabScene.u5CoverRocks)
                ? GatheringAndHitboxEngine.evaluateCoreBeamLine(bOrig, st.bossBeamAngle, LabScene.u5CoverRocks, 15.0)
                : { beamLen: 15.0, dirX: Math.sin(st.bossBeamAngle), dirZ: Math.cos(st.bossBeamAngle) };
            LabScene.u5CoreBeam.visible = true;
            LabScene.u5CoreBeam.scale.set(beamRes.beamLen / 3.2, 1, 1);
            LabScene.u5CoreBeam.position.set(bOrig.x + beamRes.dirX * (beamRes.beamLen * 0.5), bOrig.y, bOrig.z + beamRes.dirZ * (beamRes.beamLen * 0.5));
            LabScene.u5CoreBeam.rotation.set(0, -st.bossBeamAngle + Math.PI * 0.5, 0);
            if (st.bossBeamTimer <= 0) LabScene.u5CoreBeam.visible = false;
        }

        for (let i = st.bossProjectiles.length - 1; i >= 0; i--) {
            const p = st.bossProjectiles[i];
            p.t += dt / Math.max(0.05, p.dur);
            if (p.t >= 1) {
                const pp = this.ctrl?.state?.pos || { x: 0, z: 0 };
                if (Math.hypot(pp.x - p.target.x, pp.z - p.target.z) <= p.rad) this.u5DamageHero(p.dmg);
                LabScene.u5Fx?.spawnShatterChunks(p.target, 0x3f3733, 5, 0xff5500, 1.2);
                LabScene.scene?.remove(p.mesh);
                st.bossProjectiles.splice(i, 1);
            } else {
                p.mesh.position.lerpVectors(p.start, p.target, p.t);
                if (p.type === 'ROCK') p.mesh.position.y += Math.sin(p.t * Math.PI) * 3.2;
                p.mesh.rotation.x += dt * 5;
            }
        }
        for (let i = st.bossFirePatches.length - 1; i >= 0; i--) {
            const f = st.bossFirePatches[i];
            f.life -= dt;
            f.mesh.material.opacity = Math.min(0.55, f.life * 0.3);
            if (f.life <= 0) { LabScene.scene?.remove(f.mesh); st.bossFirePatches.splice(i, 1); }
        }
        for (const mn of st.bossMinions) {
            mn.hopT += dt * 5;
            mn.mesh.position.y = 0.22 + Math.abs(Math.sin(mn.hopT)) * 0.38;
        }
        LabScene.u5CoverRocks?.forEach(r => {
            if (r.mesh.visible && r.mesh.position.y < r.targetY) r.mesh.position.y = Math.min(r.targetY, r.mesh.position.y + dt * 5.5);
        });
        this.u5StepLevelUp(dt);
        this.u5SyncIFrames();

        if (st.deathCoreOrb) {
            st.deathCoreTimer -= dt;
            st.deathCoreOrb.rotation.y += dt * 5;
            st.deathCoreOrb.scale.setScalar(0.2 + Math.max(0, st.deathCoreTimer / 1.4) * 0.9);
            if (st.deathCoreTimer <= 0) {
                LabScene.u5Fx?.spawnLightRing(st.deathCoreOrb.position, 0xfef08a, 4.2, 0.5);
                LabScene.scene?.remove(st.deathCoreOrb);
                st.deathCoreOrb = null;
            }
        }

        if (st.exitRising && LabScene.u5ExitStones) {
            st.exitTime += dt;
            LabScene.u5ExitStones.forEach(s => {
                const k = Math.max(0, Math.min(1, (st.exitTime - s.delay) / 0.85));
                const ease = 1 - Math.pow(1 - k, 3);
                s.mesh.position.y = s.startY + (s.targetY - s.startY) * ease;
            });
        }

        const lowVig = typeof document !== 'undefined' ? document.getElementById('low-health-vignette') : null;
        if (lowVig) {
            const isLow = cfg.lowHealth && st.heroHp > 0 && (st.heroHp / st.heroMaxHp) <= 0.30;
            if (isLow) {
                st.heartbeatTimer -= dt;
                if (st.heartbeatTimer <= 0) { st.heartbeatTimer = 0.95; this.u5PlayTone('heartbeat'); }
                lowVig.style.opacity = (0.45 + Math.pow(Math.max(0, Math.sin(nowSec * 6.5)), 2) * 0.55).toFixed(2);
            } else {
                lowVig.style.opacity = '0';
            }
        }
    },

    u5StepBossAI(dt, nowSec) {
        const cfg = LabScene.u5Config, st = this.u5State, bs = st.bossState, gr = LabScene.u5GolemRig;
        if (!bs || !gr || bs.dead) return;
        gr.torso.position.y = 1.45 + Math.sin(nowSec * 2.4) * 0.1;
        gr.head.position.y = 2.38 + Math.sin(nowSec * 2.4) * 0.12;
        gr.coreOrb.rotation.y += dt * 2.2;
        const pPos = this.ctrl?.state?.pos || { x: 0, z: 0 };
        const bx = gr.root.position.x, bz = gr.root.position.z;
        if (bs.aiState === 'IDLE' || bs.aiState === 'WINDUP') {
            const targ = Math.atan2(pPos.x - bx, pPos.z - bz);
            let diff = targ - bs.facing;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            bs.facing += diff * Math.min(1, dt * 4.5);
            gr.root.rotation.y = bs.facing;
        }
        if (typeof GatheringAndHitboxEngine !== 'undefined') {
            const dRes = GatheringAndHitboxEngine.stepBossDesperation(bs, dt);
            if (bs.desperationActive) {
                const pf = document.getElementById('u5-desp-fill'), pp = document.getElementById('u5-desp-pct');
                if (pf) pf.style.width = `${dRes.charge}%`;
                if (pp) pp.textContent = `${Math.round(dRes.charge)}%`;
                if (gr.desperationRing) gr.desperationRing.scale.setScalar(1 + Math.sin(nowSec * 12) * 0.12);
            } else if (dRes.explosionTriggered) {
                if (gr.desperationRing) gr.desperationRing.visible = false;
                this.u5DamageHero(dRes.rawDamage);
            }
        }
        if (bs.aiState === 'STAGGERED') {
            bs.stateTimer -= dt;
            gr.root.rotation.x = 0.25;
            if (bs.stateTimer <= 0) { gr.root.rotation.x = 0; bs.aiState = 'IDLE'; bs.stateTimer = 0.8; }
        } else if (bs.aiState === 'IDLE') {
            gr.leftArm.rotation.x *= 0.85; gr.rightArm.rotation.x *= 0.85;
            if (cfg.aiActive && cfg.pattern?.length) {
                bs.stateTimer -= dt;
                if (bs.stateTimer <= 0) {
                    const mv = cfg.pattern[bs.patternIndex % cfg.pattern.length];
                    bs.patternIndex = (bs.patternIndex + 1) % cfg.pattern.length;
                    this.u5StartBossMove(mv);
                }
            }
        } else if (bs.aiState === 'WINDUP') {
            bs.stateTimer -= dt;
            if (bs.currentMove === 'SLAM') { gr.leftArm.rotation.x = -2.2; gr.rightArm.rotation.x = -2.2; }
            else if (bs.currentMove === 'SWEEP') { gr.rightArm.rotation.z = -1.5; }
            if (bs.stateTimer <= 0) {
                if (bs.currentMove === 'SLAM' && bs.phase === 2 && !bs.slamFeintDone) {
                    bs.slamFeintDone = true; bs.stateTimer = 0.35;
                } else {
                    bs.aiState = 'ACTIVE'; bs.stateTimer = 0.3;
                    const sc = cfg.hitboxScale ?? 0.75, tp = bs.targetPos || { x: bx, z: bz + 2 };
                    if (bs.currentMove === 'SLAM') {
                        this.u5PlayTone('rumble'); this.shakeIntensity = 0.32;
                        if (Math.hypot(pPos.x - tp.x, pPos.z - tp.z) <= 2.9 * sc) this.u5DamageHero(22);
                        if (bs.phase === 2) {
                            const fm = new THREE.Mesh(new THREE.CircleGeometry(1.5, 18), new THREE.MeshBasicMaterial({ color: 0xff5500, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
                            fm.rotation.x = -Math.PI / 2; fm.position.set(tp.x, 0.05, tp.z); LabScene.scene?.add(fm);
                            st.bossFirePatches.push({ mesh: fm, life: 4.5 });
                        }
                    } else if (bs.currentMove === 'SWEEP') {
                        this.u5PlayTone('rumble');
                        if (Math.hypot(pPos.x - bx, pPos.z - bz) <= 5.2 * sc && (pPos.y || 0) < 0.85) this.u5DamageHero(18);
                    } else if (bs.currentMove === 'THROW') {
                        const cnt = bs.phase === 2 ? 3 : 1;
                        for (let i = 0; i < cnt; i++) {
                            const rm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), new THREE.MeshStandardMaterial({ color: 0x3f3733, emissive: 0xff4500, emissiveIntensity: 0.8 }));
                            rm.position.set(bx, 2.8, bz); LabScene.scene?.add(rm);
                            st.bossProjectiles.push({ mesh: rm, start: new THREE.Vector3(bx, 2.8, bz), target: new THREE.Vector3(tp.x + (i - (cnt - 1) / 2) * 1.6, 0.3, tp.z), t: 0, dur: 0.55, rad: 1.9 * sc, dmg: 18, type: 'ROCK' });
                        }
                    } else if (bs.currentMove === 'BEAM') {
                        st.bossBeamTimer = 1.65;
                    } else if (bs.currentMove === 'MINIONS') {
                        this.u5TriggerBossAction('minions');
                    }
                }
            }
        } else if (bs.aiState === 'ACTIVE') {
            bs.stateTimer -= dt;
            if (bs.stateTimer <= 0) { gr.rightArm.rotation.z = 0; bs.aiState = 'PUNISH'; bs.stateTimer = cfg.punishTime ?? 1.4; }
        } else if (bs.aiState === 'PUNISH') {
            bs.stateTimer -= dt;
            gr.root.rotation.x = 0.16;
            if (bs.stateTimer <= 0) { gr.root.rotation.x = 0; bs.aiState = 'IDLE'; bs.stateTimer = 0.85; }
        }
        this.u5SyncHud();
    },

    u5StepLevelUp(dt) {
        const lu = this.u5State.levelUp;
        if (!lu || !lu.active || typeof GatheringAndHitboxEngine === 'undefined') return;
        const step = GatheringAndHitboxEngine.stepLevelUpState(lu, dt);
        this.u5SyncHud();
        if (step.climaxTriggered) {
            LabScene.u5Config.coreCritDmg = Math.min(100, (LabScene.u5Config.coreCritDmg || 52) + 3);
            const sf = typeof document !== 'undefined' ? document.getElementById('screen-flash') : null;
            if (sf) { sf.style.opacity = '0.78'; setTimeout(() => { sf.style.opacity = '0'; }, 120); }
            const burst = typeof document !== 'undefined' ? document.getElementById('levelup-burst') : null;
            if (burst) { burst.classList.add('burst-active'); setTimeout(() => burst.classList.remove('burst-active'), 850); }
            LabScene.u5Fx?.triggerLevelUpPillarAndRings(this.ctrl?.state?.pos || { x: 0, z: 0 });
            this.u5PlayTone('levelUpChime');
            if (typeof document !== 'undefined') {
                const ov = document.getElementById('levelup-overlay'), tt = document.getElementById('levelup-title');
                if (ov) ov.classList.remove('hidden');
                if (tt) { tt.classList.remove('levelup-slam'); void tt.offsetWidth; tt.classList.add('levelup-slam'); }
                const sa = document.getElementById('lu-str-add'); if (sa) sa.textContent = `+${lu.strTarget - lu.strStart}`;
                const da = document.getElementById('lu-spd-add'); if (da) da.textContent = `+${lu.spdTarget - lu.spdStart}`;
                const ha = document.getElementById('lu-hp-add'); if (ha) ha.textContent = `+${lu.hpTarget - lu.hpStart}`;
            }
        }
        if (step.statTicked && typeof document !== 'undefined') {
            this.u5PlayTone('statTick');
            const sv = document.getElementById('lu-str-val'); if (sv) sv.textContent = String(lu.strCur);
            const dv = document.getElementById('lu-spd-val'); if (dv) dv.textContent = String(lu.spdCur);
            const hv = document.getElementById('lu-hp-val'); if (hv) hv.textContent = String(lu.hpCur);
        }
        if (step.finished && typeof document !== 'undefined') {
            document.getElementById('levelup-overlay')?.classList.add('hidden');
        }
    },

    u5SyncIFrames() {
        if (typeof document === 'undefined') return;
        const bar = document.getElementById('u5-iframe-bar');
        const cells = document.getElementById('u5-iframe-cells');
        const stTxt = document.getElementById('u5-iframe-status');
        if (!bar || !cells || !cells.children) return;
        const show = Boolean(LabScene.u5Config?.hitboxes);
        bar.classList.toggle('hidden', !show);
        if (!show) return;
        const dg = this.ctrl?.state?.dodge;
        const safe = Boolean(dg?.active);
        const lit = safe ? Math.max(1, Math.round((1 - (dg.progress || 0)) * 12)) : 0;
        for (let i = 0; i < cells.children.length; i++) {
            cells.children[i].style.background = i < lit ? '#34d399' : '#1e293b';
        }
        if (stTxt) {
            stTxt.textContent = safe ? 'SAFE (INVINCIBLE)' : 'VULNERABLE';
            stTxt.style.color = safe ? '#6ee7b7' : '#94a3b8';
        }
    },

    mvrJump: null,
    mvrInput: { jumpJustPressed: false, jumpHeld: false, jumpJustReleased: false },

    triggerMovementJump(pressed) {
        if (pressed && !this.mvrInput.jumpHeld) {
            this.mvrInput.jumpJustPressed = true;
            this.ctrl?.triggerStudioJump?.();
        } else if (!pressed && this.mvrInput.jumpHeld) {
            this.mvrInput.jumpJustReleased = true;
        }
        this.mvrInput.jumpHeld = Boolean(pressed);
    },

    stepMovementUpdate(dt) {
        const cfg = LabScene.mvrConfig;
        if (!cfg || !this.ctrl?.rig?.root || typeof JumpPhysicsEngine === 'undefined') return;
        const st = this.ctrl.state;
        const floorY = LabScene.sampleTerrainHeight(st.pos.x, st.pos.z);
        if (!this.mvrJump) this.mvrJump = JumpPhysicsEngine.createJumpState({ y: floorY, grounded: true });
        this.mvrJump.y = st.posY ?? floorY;
        this.mvrJump.vy = st.vy ?? 0;
        this.mvrJump.grounded = st.grounded !== false;
        this.mvrInput.jumpJustPressed = false;
        this.mvrInput.jumpJustReleased = false;
        if (st.justLanded) {
            this.u5PlayTone?.('clink', 0.65);
            if (cfg.landJuiceEnabled) this.shakeIntensity = Math.max(this.shakeIntensity || 0, 0.12 * (cfg.shakeAmount ?? 1.0));
        }
        if (!st.magic?.active) {
            this.ctrl.rig.root.position.y = 0;
            this.ctrl.rig.root.scale.set(1, 1, 1);
        }

        if (LabScene.mvrArcLine) {
            if (!this.mvrJump.grounded && cfg.arc) {
                const ph = st.vy > 1.15 ? 'RISING' : (st.vy > -0.85 ? 'APEX_HANG' : 'FAST_FALL');
                LabScene.mvrArcPoints.push({ x: st.pos.x, y: this.mvrJump.y + 0.25, z: st.pos.z, phase: ph });
                if (LabScene.mvrArcPoints.length > 72) LabScene.mvrArcPoints.shift();
            } else if (this.mvrJump.grounded && st.jumpPhase === 'NONE') {
                LabScene.mvrArcPoints = [];
            }
            const pts = LabScene.mvrArcPoints;
            if (cfg.arc && pts.length > 1) {
                const posAttr = LabScene.mvrArcLine.geometry.attributes.position;
                const colAttr = LabScene.mvrArcLine.geometry.attributes.color;
                for (let i = 0; i < pts.length; i++) {
                    const pt = pts[i];
                    posAttr.setXYZ(i, pt.x, pt.y, pt.z);
                    if (pt.phase === 'APEX_HANG') colAttr.setXYZ(i, 1.0, 0.89, 0.25);
                    else if (pt.phase === 'RISING') colAttr.setXYZ(i, 0.0, 0.96, 0.83);
                    else colAttr.setXYZ(i, 0.97, 0.15, 0.52);
                }
                posAttr.needsUpdate = true; colAttr.needsUpdate = true;
                LabScene.mvrArcLine.geometry.setDrawRange(0, pts.length);
                LabScene.mvrArcLine.visible = true;
            } else {
                LabScene.mvrArcLine.visible = false;
            }
        }

        if (!this.mvrJump.grounded && cfg.trails && Math.random() < 0.28 && LabScene.scene) {
            const gm = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.42 }));
            gm.position.set(st.pos.x, this.mvrJump.y + 0.85, st.pos.z);
            LabScene.scene.add(gm);
            LabScene.mvrGhosts.push({ mesh: gm, life: 0.45 });
        }
        for (let i = (LabScene.mvrGhosts?.length || 0) - 1; i >= 0; i--) {
            const g = LabScene.mvrGhosts[i];
            g.life -= dt;
            g.mesh.material.opacity = Math.max(0, g.life * 0.85);
            if (g.life <= 0) { LabScene.scene?.remove(g.mesh); LabScene.mvrGhosts.splice(i, 1); }
        }

        const lf = this.ctrl.lFoot, rf = this.ctrl.rFoot;
        if (lf && rf) {
            const lNorm = LabScene.sampleTerrainNormal(lf.pos.x, lf.pos.z);
            const rNorm = LabScene.sampleTerrainNormal(rf.pos.x, rf.pos.z);
            const ikOut = JumpPhysicsEngine.computeFourStepFootIK(
                { y: lf.pos.y, nx: lNorm.x, ny: lNorm.y },
                { y: rf.pos.y, nx: rNorm.x, ny: rNorm.y },
                floorY,
                { enabled: cfg.footIkEnabled !== false }
            );
            if (typeof document !== 'undefined') {
                const phEl = document.getElementById('mvr-phase-badge');
                if (phEl) phEl.textContent = st.telPhase || (this.mvrJump.grounded ? 'GROUNDED' : 'AIRBORNE');
                const ikEl = document.getElementById('mvr-ik-readout');
                if (ikEl) ikEl.textContent = `IK (${ikOut.enabled ? 'ON' : 'OFF'}): L ${ikOut.leftSlopeDeg}° · R ${ikOut.rightSlopeDeg}° · Hip Drop ${ikOut.hipDrop.toFixed(2)}m`;
            }
        }
    },

    stepSpeedSenseUpdate(dt) {
        const scfg = LabScene.speedConfig;
        if (!scfg || typeof SpeedSenseEngine === 'undefined' || !this.ctrl?.state) return;
        const st = this.ctrl.state;
        const rawSpd = st.vel ? st.vel.length() : 0;
        const prof = SpeedSenseEngine.computeActorSpeedProfile({
            baseSpeed: 3.4,
            maxSpeed: 10.5,
            actualSpeed: rawSpd * (scfg.buffMult || 1.0),
            isMoving: rawSpd > 0.15
        });
        const ill = SpeedSenseEngine.computeSpeedIllusions(prof.speedNorm, 0, {
            ...scfg,
            fovMaxBoost: scfg.maxBoostFov || 20
        });
        if (LabScene.speedLinesRenderer) {
            LabScene.speedLinesRenderer.step(dt, ill.lineIntensity, Boolean(scfg.lines));
        }
        if (LabScene.camera) {
            const targetFov = (scfg.baseFov || 46) + ill.fovBoost;
            if (Math.abs(LabScene.camera.fov - targetFov) > 0.08) {
                LabScene.camera.fov += (targetFov - LabScene.camera.fov) * Math.min(1, 6 * dt);
                LabScene.camera.updateProjectionMatrix?.();
            }
            if (ill.microShake > 0) this.shakeIntensity = Math.max(this.shakeIntensity || 0, ill.microShake * 0.55);
            if (typeof document !== 'undefined') {
                const fb = document.getElementById('spd-fov-badge');
                if (fb) fb.textContent = `FOV ${Math.round(LabScene.camera.fov)}°`;
            }
        }
        if (LabScene.runeWagonMesh?.visible && LabScene.runeWagonState) {
            const rw = LabScene.runeWagonState;
            rw.x += (rw.speed || 3.2) * dt;
            if (rw.x > 16) rw.x = -16;
            LabScene.runeWagonMesh.position.set(rw.x, LabScene.sampleTerrainHeight(rw.x, rw.z), rw.z);
            const rwd = LabScene.runeWagonMesh.userData?.runeWagon;
            if (rwd?.crystal) rwd.crystal.rotation.y += dt * 1.8;
            rwd?.wheels?.forEach(w => { w.rotation.x += dt * 1.4; });
            if (scfg.props) {
                const evts = SpeedSenseEngine.stepRuneWagonPassDetector(st.pos, prof.speed, [rw], dt, { overtakeRange: 3.4 });
                for (const ev of evts) {
                    this.u5PlayTone?.('xpWhoosh');
                    this.u5ShowCallout?.(ev.callout, 'rgba(14,116,144,0.94)');
                }
            }
        }
    },

    playPlacementThunk(weight = 1.0) {
        try {
            const ctx = this._getSharedAudioCtx();
            if (!ctx) return;
            const now = ctx.currentTime;
            const osc = ctx.createOscillator(), g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(weight > 1.2 ? 98 : 130, now);
            osc.frequency.exponentialRampToValueAtTime(34, now + 0.24);
            g.gain.setValueAtTime(0.32, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
            osc.connect(g).connect(ctx.destination); osc.start(now); osc.stop(now + 0.3);
            const cOsc = ctx.createOscillator(), cg = ctx.createGain();
            cOsc.type = 'sawtooth';
            cOsc.frequency.setValueAtTime(140, now + 0.11); cOsc.frequency.exponentialRampToValueAtTime(86, now + 0.32);
            cg.gain.setValueAtTime(0.001, now + 0.11); cg.gain.linearRampToValueAtTime(0.08, now + 0.15); cg.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
            cOsc.connect(cg).connect(ctx.destination); cOsc.start(now + 0.11); cOsc.stop(now + 0.35);
        } catch (_) {}
    },

    onOutpostImpact(rec) {
        const cfg = LabScene.placementCfg;
        if (!rec || !cfg) return;
        if (cfg.steps.drop) this.shakeIntensity = Math.max(this.shakeIntensity || 0, Math.min(0.4, 0.14 + rec.def.radius * 0.04));
        if (cfg.steps.dust) LabScene.placementMgr?.spawnDustRing(rec.position, rec.def.radius);
        if (cfg.steps.sound) this.playPlacementThunk(rec.def.radius / 2.2);
        if (cfg.steps.neighbors && LabScene.outpostState) {
            rec.lifeActive = true;
            const nearby = LabScene.outpostState.structures
                .filter(s => s.id !== rec.id)
                .map(s => ({ s, d: Math.hypot(s.position.x - rec.position.x, s.position.z - rec.position.z) }))
                .filter(x => x.d < 14.5)
                .sort((a, b) => a.d - b.d)
                .slice(0, 2);
            nearby.forEach(({ s }) => {
                const kind = (rec.type === 'windmill' || s.type === 'windmill' || rec.type === 'watchtower') ? 'cable' : 'fence';
                const lnk = LabScene.placementMgr?.spawnNeighborLink(rec, s, kind, false);
                if (lnk) LabScene.outpostState.links.push({ fromId: rec.id, toId: s.id, kind });
            });
            this.syncPlacementHud?.();
        }
    },

    placeOutpostAhead() {
        if (!LabScene.outpostState || typeof ProceduralPlacementEngine === 'undefined' || typeof PlacementVfx === 'undefined') return null;
        const cfg = LabScene.placementCfg;
        const p = this.ctrl?.state?.pos || { x: 0, z: 0 }, yaw = this.ctrl?.state?.yaw || 0;
        const px = p.x + Math.sin(yaw) * 4.8, pz = p.z + Math.cos(yaw) * 4.8;
        const py = LabScene.sampleTerrainHeight(px, pz);
        const def = ProceduralPlacementEngine.getStructureDef(cfg.selectedType);
        const chk = ProceduralPlacementEngine.validatePlacement({ x: px, z: pz }, def.radius, { placedStructures: LabScene.outpostState.structures });
        if (!chk.valid) {
            this.u5ShowCallout?.(chk.reason, 'rgba(153,27,27,0.94)');
            return null;
        }
        const built = PlacementVfx.buildKenshiStructureMesh(THREE, def.id, { isGhost: false });
        built.group.position.set(px, cfg.steps.drop ? py + 4.2 : py, pz);
        built.group.rotation.y = cfg.rotation;
        if (cfg.steps.drop) built.group.scale.set(0.92, 1.14, 0.92);
        LabScene.scene?.add(built.group);
        const rec = {
            id: `st_${LabScene.outpostState.nextId++}`,
            type: def.id, def, mesh: built.group,
            position: new THREE.Vector3(px, py, pz),
            rotation: cfg.rotation,
            smokePoints: built.smokePoints, turbine: built.turbine, turbineSpeed: 0,
            glowMats: built.glowMats, lifeActive: Boolean(cfg.steps.neighbors),
            smokeTimer: 0.3,
            dropAnim: cfg.steps.drop ? { phase: 'falling', vy: -6.5, springTime: 0, impactFired: false } : null
        };
        LabScene.outpostState.structures.push(rec);
        if (!cfg.steps.drop) this.onOutpostImpact(rec);
        this.syncPlacementHud?.();
        this.u5ShowCallout?.(`BUILT ${def.shortName.toUpperCase()}!`, 'rgba(161,98,7,0.94)');
        return rec;
    },

    undoOutpostStructure() {
        const os = LabScene.outpostState;
        if (!os || !os.structures.length) return false;
        const last = os.structures.pop();
        LabScene.scene?.remove(last.mesh);
        LabScene.placementMgr?.removeLinksForId(last.id);
        os.links = os.links.filter(l => l.fromId !== last.id && l.toId !== last.id);
        this.syncPlacementHud?.();
        return true;
    },

    rebuildPlacementGhost() {
        if (LabScene.placementGhost?.root) LabScene.scene?.remove(LabScene.placementGhost.root);
        if (typeof PlacementVfx !== 'undefined' && typeof ProceduralPlacementEngine !== 'undefined') {
            const def = ProceduralPlacementEngine.getStructureDef(LabScene.placementCfg.selectedType);
            LabScene.placementGhost = PlacementVfx.createGhostPreview(THREE, LabScene.scene, def.id, def.radius);
        }
    },

    syncPlacementHud() {
        if (typeof document === 'undefined' || !LabScene.outpostState || typeof ProceduralPlacementEngine === 'undefined') return;
        const tel = ProceduralPlacementEngine.getOutpostTelemetry(LabScene.outpostState);
        const el = document.getElementById('plc-stats');
        if (el) el.textContent = `Structs: ${tel.count} · ${tel.netPower >= 0 ? '+' : ''}${tel.netPower}W`;
    },

    castEarthSpell() {
        if (!LabScene.earthSys || !this.ctrl?.state) return;
        const p = this.ctrl.state.pos, yaw = this.ctrl.state.yaw;
        const tgt = (this.u5TargetMode === 'dummy' && this.u5Dummy)
            ? { x: this.u5Dummy.position.x, z: this.u5Dummy.position.z }
            : { x: p.x + Math.sin(yaw) * 4.8, z: p.z + Math.cos(yaw) * 4.8 };
        LabScene.earthSys.cast(p, tgt);
    },

    triggerWaterDockDemo() {
        if (!LabScene.waterSys || !this.ctrl?.state) return;
        const tip = LabScene.waterSys.dockTip;
        this.ctrl.state.pos.set(tip.x, tip.y + 0.6, tip.z);
        this.ctrl.state.yaw = Math.PI * 0.5;
        LabScene.waterSys.triggerEntry(tip.x + 1.8, tip.z, 8.2);
        this.u5ShowCallout?.('💧 SPLASH! Dock Dive', 'rgba(14,116,144,0.94)');
    },

    _initTraversalOverlays(scene) {
        const mkTrail = (hex, max = 72) => {
            const geo = new THREE.BufferGeometry();
            const pos = new Float32Array(max * 3);
            geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
            geo.setDrawRange(0, 0);
            const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: 0.9 }));
            line.frustumCulled = false; line.visible = false; scene.add(line);
            return { line, geo, pos, pts: [], max };
        };
        const smMat1 = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.45, depthWrite: false });
        const smMat2 = new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.22, depthWrite: false });
        const mkSmear = (r, m) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m); s.visible = false; scene.add(s); return s; };
        const hipBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.56, 8), new THREE.MeshBasicMaterial({ color: 0x22d3ee, depthTest: false }));
        hipBar.rotation.z = Math.PI / 2; hipBar.visible = false; this.ctrl.rig.pelvis.add(hipBar);
        const shldrBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.68, 8), new THREE.MeshBasicMaterial({ color: 0xfb7185, depthTest: false }));
        shldrBar.rotation.z = Math.PI / 2; shldrBar.position.set(0, 0.22, 0); shldrBar.visible = false; this.ctrl.rig.chest.add(shldrBar);
        const onionGeo = new THREE.BufferGeometry();
        const onionPos = new Float32Array(12 * 6);
        onionGeo.setAttribute('position', new THREE.BufferAttribute(onionPos, 3));
        const onionLines = new THREE.LineSegments(onionGeo, new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5, depthTest: false }));
        onionLines.visible = false; onionLines.frustumCulled = false; scene.add(onionLines);
        this.traversalFx = {
            pelvisTrail: false, footTrails: false, handTrails: false, counterBars: false, onionSkin: false,
            trails: { pelvis: mkTrail(0x22d3ee), footL: mkTrail(0xf59e0b), footR: mkTrail(0xfbbf24), handL: mkTrail(0xd946ef), handR: mkTrail(0xf472b6) },
            hipBar, shldrBar,
            smearGhosts: { lHand: [mkSmear(0.055, smMat1), mkSmear(0.048, smMat2)], rHand: [mkSmear(0.055, smMat1), mkSmear(0.048, smMat2)], lFoot: [mkSmear(0.068, smMat1), mkSmear(0.058, smMat2)], rFoot: [mkSmear(0.068, smMat1), mkSmear(0.058, smMat2)] },
            smearHist: { lHand: [], rHand: [], lFoot: [], rFoot: [] },
            onionLines, onionGeo, onionPos, onionHist: []
        };
    },

    clearTraversalOverlays() {
        const tf = this.traversalFx; if (!tf) return;
        Object.values(tf.trails).forEach(t => { t.pts.length = 0; t.geo.setDrawRange(0, 0); });
        Object.values(tf.smearHist).forEach(h => { h.length = 0; });
        tf.onionHist.length = 0;
    },

    stepTraversalOverlays() {
        const tf = this.traversalFx, st = this.ctrl?.state, r = this.ctrl?.rig;
        if (!tf || !st || !r) return;
        const v0 = new THREE.Vector3();
        const pushT = (t, node) => {
            node.getWorldPosition(v0);
            t.pts.push(v0.clone());
            if (t.pts.length > t.max) t.pts.shift();
            for (let i = 0; i < t.pts.length; i++) { t.pos[i * 3] = t.pts[i].x; t.pos[i * 3 + 1] = t.pts[i].y; t.pos[i * 3 + 2] = t.pts[i].z; }
            t.geo.attributes.position.needsUpdate = true; t.geo.setDrawRange(0, t.pts.length);
        };
        tf.trails.pelvis.line.visible = tf.pelvisTrail;
        tf.trails.footL.line.visible = tf.footTrails;
        tf.trails.footR.line.visible = tf.footTrails;
        tf.trails.handL.line.visible = tf.handTrails;
        tf.trails.handR.line.visible = tf.handTrails;
        if (tf.pelvisTrail) pushT(tf.trails.pelvis, r.pelvis);
        if (tf.footTrails) { pushT(tf.trails.footL, r.lFoot); pushT(tf.trails.footR, r.rFoot); }
        if (tf.handTrails) {
            if (r.leftArm?.hand) pushT(tf.trails.handL, r.leftArm.hand);
            if (r.rightArm?.hand) pushT(tf.trails.handR, r.rightArm.hand);
        }
        tf.hipBar.visible = tf.counterBars;
        tf.shldrBar.visible = tf.counterBars;

        const showSmears = Boolean(st.smearsEnabled && (st.smearIntensity ?? 1) > 0.05 && st.vel.length() > 0.35);
        [
            [r.leftArm?.hand, 'lHand', tf.smearGhosts.lHand],
            [r.rightArm?.hand, 'rHand', tf.smearGhosts.rHand],
            [r.lFoot, 'lFoot', tf.smearGhosts.lFoot],
            [r.rFoot, 'rFoot', tf.smearGhosts.rFoot]
        ].forEach(([node, key, ghosts]) => {
            if (!showSmears || !node) { ghosts.forEach(g => { g.visible = false; }); return; }
            node.getWorldPosition(v0);
            const h = tf.smearHist[key];
            if (!h.length || h[h.length - 1].distanceToSquared(v0) > 0.0006) { h.push(v0.clone()); if (h.length > 6) h.shift(); }
            ghosts.forEach((g, idx) => {
                const snap = h[Math.max(0, h.length - 2 - idx * 2)];
                if (snap && snap.distanceTo(v0) > 0.04) { g.visible = true; g.position.copy(snap); g.scale.setScalar(0.9 + 0.2 * (st.smearIntensity || 1)); }
                else g.visible = false;
            });
        });

        tf.onionLines.visible = tf.onionSkin;
        if (tf.onionSkin && st.vel.length() > 0.15) {
            const pairs = [[r.pelvis, r.chest], [r.chest, r.head], [r.pelvis, r.lHip], [r.lHip, r.lShin], [r.lShin, r.lFoot], [r.pelvis, r.rHip], [r.rHip, r.rShin], [r.rShin, r.rFoot], [r.chest, r.leftArm?.shoulder], [r.leftArm?.shoulder, r.leftArm?.hand], [r.chest, r.rightArm?.shoulder], [r.rightArm?.shoulder, r.rightArm?.hand]];
            const snap = new Float32Array(pairs.length * 6), pA = new THREE.Vector3(), pB = new THREE.Vector3();
            pairs.forEach(([a, b], i) => {
                if (a && b) {
                    a.getWorldPosition(pA); b.getWorldPosition(pB);
                    snap[i * 6] = pA.x; snap[i * 6 + 1] = pA.y; snap[i * 6 + 2] = pA.z;
                    snap[i * 6 + 3] = pB.x; snap[i * 6 + 4] = pB.y; snap[i * 6 + 5] = pB.z;
                }
            });
            tf.onionHist.push(snap); if (tf.onionHist.length > 8) tf.onionHist.shift();
            tf.onionPos.set(tf.onionHist[0]); tf.onionGeo.attributes.position.needsUpdate = true;
        }
    },

    spawnWeavePortalInLab(type = 'PURPLE_POCKET') {
        if (typeof WeaveEngine === 'undefined' || typeof PlacementVfx === 'undefined' || !LabScene.weaveState) return null;
        const p = this.ctrl?.state?.pos || { x: 0, z: 0 };
        const yaw = this.ctrl?.state?.yaw || 0;
        const px = p.x + Math.sin(yaw) * 3.8;
        const pz = p.z + Math.cos(yaw) * 3.8;
        const py = LabScene.sampleTerrainHeight(px, pz);
        const res = WeaveEngine.spawnPlayerPortal(
            LabScene.weaveState, [],
            { tavernUnlocked: LabScene.weaveState.tavernUnlocked, hasAncientTome: LabScene.weaveState.hasAncientTome },
            { x: px, y: py, z: pz },
            { type, yaw: yaw + Math.PI, hasAncientTome: LabScene.weaveState.hasAncientTome }
        );
        if (!res?.ok || !res.portal) {
            this.u5ShowCallout?.(res?.reason || 'Cannot summon portal.', 'rgba(153,27,27,0.94)');
            return res;
        }
        if (PlacementVfx.createWeavePortalMesh && LabScene.scene) {
            const mesh = PlacementVfx.createWeavePortalMesh(THREE, res.portal);
            mesh.position.set(px, py, pz);
            mesh.rotation.y = res.portal.yaw || 0;
            LabScene.scene.add(mesh);
            LabScene.weavePortalMeshes?.set(res.portal.id, mesh);
        }
        if (type === 'PURPLE_POCKET' && LabScene.grimoireState) {
            LabScene.grimoireState.open = true;
            LabScene.grimoireState.castTimer = 2.4;
        }
        this.u5PlayTone?.(type === 'PURPLE_POCKET' ? 'levelUpChime' : 'xpWhoosh');
        this.u5ShowCallout?.(type === 'PURPLE_POCKET' ? '🟣 POCKET DIMENSION OPENED!' : '🌀 WEAVE TAVERN PORTAL!', type === 'PURPLE_POCKET' ? 'rgba(88,28,135,0.94)' : 'rgba(12,74,110,0.94)');
        this.syncWeaveHud?.();
        return res;
    },

    clearWeavePortalsInLab() {
        if (!LabScene.weaveState) return;
        if (LabScene.weavePortalMeshes) {
            for (const mesh of LabScene.weavePortalMeshes.values()) LabScene.scene?.remove(mesh);
            LabScene.weavePortalMeshes.clear();
        }
        LabScene.weaveState.playerPortals = [];
        if (LabScene.grimoireBeamLine) LabScene.grimoireBeamLine.visible = false;
        this.syncWeaveHud?.();
    },

    toggleGrimoireOpen() {
        if (!LabScene.grimoireState) return false;
        LabScene.grimoireState.open = !LabScene.grimoireState.open;
        if (LabScene.grimoireState.open) {
            LabScene.grimoireState.castTimer = 1.6;
            this.u5PlayTone?.('xpWhoosh');
        }
        this.syncWeaveHud?.();
        return LabScene.grimoireState.open;
    },

    toggleGrimoireCarry() {
        if (!LabScene.grimoireState) return false;
        LabScene.grimoireState.heldByPlayer = !LabScene.grimoireState.heldByPlayer;
        this.syncWeaveHud?.();
        return LabScene.grimoireState.heldByPlayer;
    },

    toggleHasAncientTome() {
        if (!LabScene.weaveState) return false;
        LabScene.weaveState.hasAncientTome = !LabScene.weaveState.hasAncientTome;
        this.syncWeaveHud?.();
        return LabScene.weaveState.hasAncientTome;
    },

    depositLabPocketItem() {
        if (typeof WeaveEngine === 'undefined' || !LabScene.weaveState) return null;
        let purp = LabScene.weaveState.playerPortals.find(p => p.active && p.type === 'PURPLE_POCKET');
        if (!purp) {
            const spawned = this.spawnWeavePortalInLab('PURPLE_POCKET');
            purp = spawned?.portal;
        }
        if (!purp) return null;
        const sampleRelics = [
            { id: 'relic_ironbark', name: 'Ironbark Seal-Dust', category: 'MONOPOLY' },
            { id: 'relic_siphon', name: 'Siphon-Vine Cold Resin', category: 'REAGENT' },
            { id: 'relic_palecap', name: 'Pale Cap Extract Vial', category: 'REAGENT' },
            { id: 'relic_basalt', name: 'Basalt Runic Tablet', category: 'LEDGER' }
        ];
        const pick = sampleRelics[LabScene.weaveState.nextId % sampleRelics.length];
        const res = WeaveEngine.depositToPocketStorage(LabScene.weaveState, purp, 'player', { ...pick, qty: 1 });
        if (res?.ok) { this.u5PlayTone?.('statTick'); this.syncWeaveHud?.(); }
        return res;
    },

    withdrawLabPocketItem() {
        if (typeof WeaveEngine === 'undefined' || !LabScene.weaveState) return null;
        const purp = LabScene.weaveState.playerPortals.find(p => p.active && p.type === 'PURPLE_POCKET');
        const first = LabScene.weaveState.pocketStorage[0];
        if (!purp || !first) {
            this.u5ShowCallout?.(!purp ? 'Open a Purple Portal first!' : 'Pocket Storage empty!', 'rgba(153,27,27,0.92)');
            return null;
        }
        const res = WeaveEngine.withdrawFromPocketStorage(LabScene.weaveState, purp, 'party_member', first.id, 1);
        if (res?.ok) { this.u5PlayTone?.('statTick'); this.syncWeaveHud?.(); }
        return res;
    },

    syncWeaveHud() {
        if (typeof document === 'undefined' || !LabScene.weaveState) return;
        const ws = LabScene.weaveState;
        const gs = LabScene.grimoireState || {};
        const badge = document.getElementById('wv-status-badge');
        const totalQty = ws.pocketStorage.reduce((acc, it) => acc + (it.qty || 1), 0);
        if (badge) badge.textContent = `${ws.hasAncientTome ? 'Tome: ON' : 'No Tome'} · ${totalQty} Stored`;
        const listEl = document.getElementById('wv-pocket-list');
        if (listEl) {
            listEl.textContent = ws.pocketStorage.length
                ? ws.pocketStorage.map(i => `${i.name} ×${i.qty}`).join(' · ')
                : '(Pocket dimension empty)';
        }
        const setB = (id, txt, on) => {
            const el = document.getElementById(id);
            if (el) { el.textContent = txt; el.classList?.toggle?.('active', Boolean(on)); }
        };
        setB('wv-btn-open-book', gs.open ? '📖 Grimoire: OPEN [O]' : '📖 Open Grimoire [O]', gs.open);
        setB('wv-btn-carry-book', gs.heldByPlayer ? '🎒 Tome: HOVERING' : '🏛️ Tome: PEDESTAL', gs.heldByPlayer);
        setB('wv-btn-toggle-tome', ws.hasAncientTome ? '📚 Ancient Tome: ON' : '📚 Ancient Tome: OFF', ws.hasAncientTome);
    }
};