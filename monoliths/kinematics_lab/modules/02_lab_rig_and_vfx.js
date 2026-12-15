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
            weaponType: 'sword_1h',
            offHandType: 'scabbard',
            stance: 'athletic',
            paletteId: 'vermilion',
            palette: 'vermilion',
            enableAutoParkour: true
        });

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
    },

    triggerSwipeEffect() {
        const fx = this.fxSettings;
        if (!this.ctrl || !this.swipeRig || typeof CombatVfxEngine === 'undefined' || !fx.enabled || !fx.swipeEnabled) return;
        const p = this.ctrl.state.pos;
        CombatVfxEngine.triggerSwipe(this.swipeRig, {
            worldPos: { x: p.x, y: LabScene.sampleTerrainHeight(p.x, p.z), z: p.z },
            yaw: this.ctrl.state.yaw,
            reach: 1.05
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

        if (c.trailActive && this.fxSettings.enabled && this.fxSettings.trailsEnabled) {
            const activeRoot = wCfg.isTwoHand ? this.ctrl.rig.twoHandWeaponRoot : this.ctrl.rig.oneHandWeaponRoot;
            const basePt = new THREE.Vector3(0, 0, 0.08).applyQuaternion(activeRoot.quaternion).add(activeRoot.position);
            const tipPt = new THREE.Vector3(0, 0, wCfg.bladeLen).applyQuaternion(activeRoot.quaternion).add(activeRoot.position);
            this.trailHistory.unshift({ base: basePt, tip: tipPt });
            if (this.trailHistory.length > this.maxSegments + 1) this.trailHistory.pop();
        } else if (this.trailHistory.length > 0) {
            this.trailHistory.pop();
        }

        const segs = Math.max(0, this.trailHistory.length - 1);
        this.trailMesh.visible = this.fxSettings.enabled && this.fxSettings.trailsEnabled && segs > 0;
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
            c.lastImpactPos = null;
        }
        if (this.dummy?.enabled) {
            const dm = this.dummy;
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
        if (LabScene.vaultBarriers && !this.ctrl.state.vault.active && this.ctrl.state.vel.length() > 1.45) {
            const p = this.ctrl.state.pos;
            for (const b of LabScene.vaultBarriers) {
                if (Math.abs(p.x - b.x) < b.halfW + 0.24 && Math.abs(p.z - b.z) < b.halfD + 0.34) {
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
        if (this.camPreset === 'side') orb.yaw = this.ctrl.state.yaw + Math.PI * 0.5;
        else if (this.camPreset === 'rear') orb.yaw = this.ctrl.state.yaw + Math.PI;
        orb.target.lerp(new THREE.Vector3(pPos.x, pPos.y + 0.15, pPos.z), 1 - Math.exp(-10 * dt));
        LabScene.camera.position.set(
            orb.target.x + orb.distance * Math.cos(orb.pitch) * Math.sin(orb.yaw) + (Math.random() - 0.5) * this.shakeIntensity,
            orb.target.y + orb.distance * Math.sin(orb.pitch) + (Math.random() - 0.5) * this.shakeIntensity,
            orb.target.z + orb.distance * Math.cos(orb.pitch) * Math.cos(orb.yaw)
        );
        LabScene.camera.lookAt(orb.target);
        LabScene.dirLight.position.set(pPos.x + 8, pPos.y + 14, pPos.z + 9);
        LabScene.dirLight.target.position.copy(pPos);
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
        this.animeOverlay?.step?.(dt);
    },

    u5State: {
        heroHp: 100, heroMaxHp: 100, lootCount: 0,
        nodeState: null, nodeMesh: null, nodeRespawn: 0,
        bossState: null, bossBeamTimer: 0, bossMinions: [],
        exitRising: false, exitTime: 0,
        impactFrames: 0, heartbeatTimer: 0, slowMoTimer: 0,
        deathCoreOrb: null, deathCoreTimer: 0, rewardOrb: null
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

    u5PlayTone(kind, param = 1.0) {
        try {
            const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
            if (!AC) return;
            if (!this._u5Actx) this._u5Actx = new AC();
            const ctx = this._u5Actx;
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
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
            if (LabScene.u5CoverRock) LabScene.u5CoverRock.visible = (kind === 'boss');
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
            const num = document.getElementById('u5-boss-hp-num');
            if (num) num.textContent = `${Math.ceil(bs.hp)} / ${bs.maxHp}`;
            document.getElementById('u5-boss-immune')?.classList.toggle('hidden', !bs.immune);
            const cp = document.getElementById('u5-boss-cp');
            if (cp) cp.textContent = bs.checkpointReached ? '🚩 Checkpoint Saved (Phase 2)' : '🚩 Checkpoint (50%)';
            document.getElementById('u5-desp-wrap')?.classList.toggle('hidden', !bs.desperationActive);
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
                return;
            }
            const res = GatheringAndHitboxEngine.applyBossDamage(st.bossState, dmg, {
                ...GatheringAndHitboxEngine.DEFAULT_LAYERS, impactFrame: cfg.impactFrame
            });
            if (res.immune) { this.u5ShowCallout('BOSS IMMUNE!', 'rgba(51,65,85,0.92)'); return; }
            if (res.phaseTransition) {
                this.u5PlayTone('rumble');
                this.u5ShowCallout('PHASE 2 — CHECKPOINT SAVED!', 'rgba(154,52,18,0.94)');
                LabScene.u5Fx?.spawnLightRing(LabScene.u5GolemRig.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xff6b00, 4.8, 0.65);
            } else if (res.desperationTriggered) {
                this.u5PlayTone('rumble');
                this.u5ShowCallout('DESPERATION — HIT CORE!', 'rgba(153,27,27,0.94)');
                if (LabScene.u5GolemRig?.desperationRing) LabScene.u5GolemRig.desperationRing.visible = true;
            } else if (res.dead) {
                this.u5TriggerBossAction('kill');
            }
            this.u5SyncHud();
        }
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
            const gr = LabScene.u5GolemRig;
            gr.torso.position.y = 1.45 + Math.sin(nowSec * 2.4) * 0.1;
            gr.head.position.y = 2.38 + Math.sin(nowSec * 2.4) * 0.12;
            gr.coreOrb.rotation.y += dt * 2.2;
            if (typeof GatheringAndHitboxEngine !== 'undefined') {
                const dRes = GatheringAndHitboxEngine.stepBossDesperation(st.bossState, dt);
                if (st.bossState.desperationActive) {
                    const pf = document.getElementById('u5-desp-fill');
                    const pp = document.getElementById('u5-desp-pct');
                    if (pf) pf.style.width = `${dRes.charge}%`;
                    if (pp) pp.textContent = `${Math.round(dRes.charge)}%`;
                    if (gr.desperationRing) gr.desperationRing.scale.setScalar(1 + Math.sin(nowSec * 12) * 0.12);
                } else if (dRes.explosionTriggered) {
                    if (gr.desperationRing) gr.desperationRing.visible = false;
                    const mRes = GatheringAndHitboxEngine.evaluatePlayerMercyDamage(st.heroHp, st.heroMaxHp, dRes.rawDamage, cfg.bossMercy);
                    st.heroHp = mRes.nextHp;
                    this.u5ShowCallout(mRes.mercyTriggered ? 'MERCY x2 SURVIVED!' : 'CORE BLAST!', 'rgba(153,27,27,0.94)');
                }
                this.u5SyncHud();
            }
        }

        if (st.bossBeamTimer > 0 && LabScene.u5CoreBeam && LabScene.u5GolemRig && LabScene.u5CoverRock) {
            st.bossBeamTimer -= dt;
            LabScene.u5CoreBeam.visible = true;
            const bOrig = LabScene.u5GolemRig.root.position.clone().add(new THREE.Vector3(0, 1.4, 0));
            const rPos = LabScene.u5CoverRock.position.clone();
            LabScene.u5CoreBeam.position.copy(bOrig.clone().lerp(rPos, 0.5));
            LabScene.u5CoreBeam.lookAt(rPos);
            LabScene.u5CoreBeam.rotateY(Math.PI / 2);
            if (st.bossBeamTimer <= 0) LabScene.u5CoreBeam.visible = false;
        }

        for (const mn of st.bossMinions) {
            mn.hopT += dt * 5;
            mn.mesh.position.y = 0.22 + Math.abs(Math.sin(mn.hopT)) * 0.38;
        }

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
    }
};