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
        const trailIndices = [];
        for (let i = 0; i < this.maxSegments; i++) {
            const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
            trailIndices.push(a, b, c, b, d, c);
        }
        this.trailGeo = new THREE.BufferGeometry();
        this.trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
        this.trailGeo.setIndex(trailIndices);
        this.trailGeo.setDrawRange(0, 0);
        this.trailMesh = new THREE.Mesh(this.trailGeo, new THREE.MeshBasicMaterial({
            color: 0x67e8f9, side: THREE.DoubleSide, transparent: true, opacity: 0.65, depthWrite: false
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

        if (c.trailActive) {
            const activeRoot = wCfg.isTwoHand ? this.ctrl.rig.twoHandWeaponRoot : this.ctrl.rig.oneHandWeaponRoot;
            const basePt = new THREE.Vector3(0, 0, 0.08).applyQuaternion(activeRoot.quaternion).add(activeRoot.position);
            const tipPt = new THREE.Vector3(0, 0, wCfg.bladeLen).applyQuaternion(activeRoot.quaternion).add(activeRoot.position);
            this.trailHistory.unshift({ base: basePt, tip: tipPt });
            if (this.trailHistory.length > this.maxSegments + 1) this.trailHistory.pop();
        } else if (this.trailHistory.length > 0) {
            this.trailHistory.pop();
        }

        const segs = Math.max(0, this.trailHistory.length - 1);
        this.trailMesh.visible = segs > 0;
        if (segs > 0) {
            const attr = this.trailGeo.attributes.position;
            for (let i = 0; i < this.trailHistory.length; i++) {
                attr.setXYZ(i * 2, this.trailHistory[i].base.x, this.trailHistory[i].base.y, this.trailHistory[i].base.z);
                attr.setXYZ(i * 2 + 1, this.trailHistory[i].tip.x, this.trailHistory[i].tip.y, this.trailHistory[i].tip.z);
            }
            this.trailGeo.setDrawRange(0, segs * 6);
            attr.needsUpdate = true;
            this.trailGeo.computeVertexNormals();
        } else {
            this.trailGeo.setDrawRange(0, 0);
        }

        if (c.lastImpactPos) {
            for (let i = 0; i < this.sparkMeshes.length; i++) {
                const ang = (i / this.sparkMeshes.length) * Math.PI * 2 + Math.random() * 0.4;
                const spd = 1.6 + Math.random() * 2.4;
                this.sparkMeshes[i].position.copy(c.lastImpactPos);
                this.sparkMeshes[i].visible = true;
                this.sparkVels[i].set(Math.cos(ang) * spd, 1.8 + Math.random() * 2.2, Math.sin(ang) * spd);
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
            this.dodgeSwirlMesh.visible = dg.active && dg.swirlAlpha > 0.02;
            if (this.dodgeSwirlMesh.visible) {
                const pPos = this.ctrl.state.pelvisWorldPos;
                this.dodgeSwirlMesh.position.set(pPos.x, pPos.y + 0.08, pPos.z);
                this.dodgeSwirlMesh.rotation.y = dg.kind === 'back' ? this.ctrl.state.yaw + Math.PI * 0.28 : this.ctrl.state.yaw;
                this.dodgeSwirlMat.opacity = dg.swirlAlpha;
            }
        }

        const orb = LabScene.camOrbit, pPos = this.ctrl.state.pelvisWorldPos;
        if (this.camPreset === 'side') orb.yaw = this.ctrl.state.yaw + Math.PI * 0.5;
        else if (this.camPreset === 'rear') orb.yaw = this.ctrl.state.yaw + Math.PI;
        orb.target.lerp(new THREE.Vector3(pPos.x, pPos.y + 0.15, pPos.z), 1 - Math.exp(-10 * dt));
        LabScene.camera.position.set(
            orb.target.x + orb.distance * Math.cos(orb.pitch) * Math.sin(orb.yaw),
            orb.target.y + orb.distance * Math.sin(orb.pitch),
            orb.target.z + orb.distance * Math.cos(orb.pitch) * Math.cos(orb.yaw)
        );
        LabScene.camera.lookAt(orb.target);
        LabScene.dirLight.position.set(pPos.x + 8, pPos.y + 14, pPos.z + 9);
        LabScene.dirLight.target.position.copy(pPos);
    }
};