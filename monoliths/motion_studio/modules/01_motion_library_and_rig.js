// === [MODULE: 01_motion_library_and_rig.js] — Motion Block Library, Studio State & ProceduralHumanoid ===

const COLORS = { legs: 0x00e5c8, torso: 0xf8fafc, lArm: 0x22ff88, rArm: 0xd4ff00, danger: 0xff3b30, dimBone: 0x334155, bodyMesh: 0x5c7c8e };

const MOTION_LIBRARY = {
    legs: [
        { id: 'walk', label: 'Casual Walk', desc: 'Balanced natural stride' },
        { id: 'strut', label: 'Confident Strut', desc: 'Wide hip sway & crisp plant' },
        { id: 'sprint', label: 'Fast Jog', desc: 'High knee lift & forward drive' },
        { id: 'sneak', label: 'Low Sneak', desc: 'Bent knees, crouched center' },
        { id: 'stagger', label: 'Stagger Step', desc: 'Asymmetric uneven recovery' },
        { id: 'idle', label: 'Idle Weight Shift', desc: 'Subtle stance balance' }
    ],
    torso: [
        { id: 'neutral', label: 'Balanced Core', desc: 'Natural counter-rotation' },
        { id: 'look', label: 'Scan Crowd', desc: 'Active head & chest lookaround' },
        { id: 'lean', label: 'Forward Drive', desc: 'Leaning into momentum' },
        { id: 'swagger', label: 'Loose Swagger', desc: 'Rhythmic shoulder roll' },
        { id: 'alert', label: 'Startled Check', desc: 'Quick defensive glance' }
    ],
    lArm: [
        { id: 'swing', label: 'Natural Swing', desc: 'Counter-phase arm swing' },
        { id: 'briefcase', label: 'Carry Case', desc: 'Stabilized weighted grip' },
        { id: 'pocket', label: 'Hand in Pocket', desc: 'Relaxed tucked elbow' },
        { id: 'shield', label: 'Shield Rain', desc: 'Raised brow guard' },
        { id: 'gesture', label: 'Talk Gesture', desc: 'Expressive mid-height motion' }
    ],
    rArm: [
        { id: 'swing', label: 'Natural Swing', desc: 'Counter-phase arm swing' },
        { id: 'phone', label: 'Phone Call', desc: 'Hand held to ear' },
        { id: 'wave', label: 'Hail / Wave', desc: 'High energetic wave' },
        { id: 'watch', label: 'Check Watch', desc: 'Raised forearm glance' },
        { id: 'coffee', label: 'Hold Cup', desc: 'Level gyro-stabilized hand' }
    ]
};

const state = {
    mode: 'blocks', playing: true, timeScale: 1.0, simTime: 0, xrayEnabled: true, rainEnabled: true, classicCinema: false,
    blocks: { enabled: { legs: true, torso: true, lArm: true, rArm: true }, counts: { legs: 40, torso: 30, lArm: 25, rArm: 20 }, selected: { legs: 'walk', torso: 'look', lArm: 'swing', rArm: 'phone' }, displayedCombos: 600000, autoCycle: false, autoCycleTimer: 0 },
    autoscale: { tallHeight: 1.95, tallMass: 1.32, shortHeight: 1.60, shortMass: 0.85, masterLegs: 'walk', masterRArm: 'wave', masterLArm: 'swing' },
    crash: { behavior: 'active', phase: 'approach', timer: 0, impactSpeed: 1.0, autoLoop: true },
    city: { crowdCount: 18, showRings: true }
};

let scene, camera, renderer, rainSystem, groundGrid, streetGroup, crashCar = null;
let activeRigs = [], cityCars = [], clock = new THREE.Clock();
const camCtrl = { target: new THREE.Vector3(0, 1.05, 0), goalTarget: new THREE.Vector3(0, 1.05, 0), theta: 0.32, goalTheta: 0.32, phi: 1.38, goalPhi: 1.38, radius: 4.1, goalRadius: 4.1, isDragging: false, lastX: 0, lastY: 0, pinchDist: 0 };
class ProceduralHumanoid {
    constructor(options = {}) {
        this.heightScale = options.heightScale || 1.0; this.massScale = options.massScale || 1.0; this.phaseOffset = options.phaseOffset || 0;
        this.motion = { legs: options.legs || 'walk', torso: options.torso || 'neutral', lArm: options.lArm || 'swing', rArm: options.rArm || 'swing' };
        this.layerActive = { legs: true, torso: true, lArm: true, rArm: true };
        this.crashState = 'normal'; this.crashTime = 0;
        this.root = new THREE.Group(); this.bodyMeshes = [];
        this.boneVisuals = { legs: [], torso: [], lArm: [], rArm: [] };
        this.jointVisuals = { legs: [], torso: [], lArm: [], rArm: [] };
        this._buildRig(); this._buildBalanceRings(); this.applyBodyScale(this.heightScale, this.massScale);
    }
    _makeLimbSegment(length, radiusTop, radiusBot, layerKey, directionY = -1) {
        const group = new THREE.Group(), color = COLORS[layerKey];
        const bodyMat = new THREE.MeshPhongMaterial({ color: COLORS.bodyMesh, emissive: 0x10202b, specular: 0x88ccee, shininess: 35, transparent: true, opacity: state.xrayEnabled ? 0.38 : 0.88, depthWrite: !state.xrayEnabled });
        const bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBot, length, 14), bodyMat); bodyMesh.position.y = (length / 2) * directionY; group.add(bodyMesh); this.bodyMeshes.push(bodyMesh);
        const capMesh = new THREE.Mesh(new THREE.SphereGeometry(radiusTop * 1.02, 12, 10), bodyMat); group.add(capMesh); this.bodyMeshes.push(capMesh);
        const boneMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, length, 8), new THREE.MeshBasicMaterial({ color })); boneMesh.position.y = (length / 2) * directionY; group.add(boneMesh); this.boneVisuals[layerKey].push(boneMesh);
        const jointMesh = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), new THREE.MeshBasicMaterial({ color })); group.add(jointMesh); this.jointVisuals[layerKey].push(jointMesh);
        return group;
    }
    _buildRig() {
        const bodyMat = new THREE.MeshPhongMaterial({ color: COLORS.bodyMesh, emissive: 0x10202b, specular: 0x88ccee, shininess: 35, transparent: true, opacity: state.xrayEnabled ? 0.38 : 0.88, depthWrite: !state.xrayEnabled });
        this.pelvis = new THREE.Group(); this.pelvis.position.y = 0.94; this.root.add(this.pelvis);
        const pM = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.13, 0.16, 16), bodyMat); pM.scale.set(1.1, 1, 0.78); this.pelvis.add(pM); this.bodyMeshes.push(pM);
        const pJ = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), new THREE.MeshBasicMaterial({ color: COLORS.torso })); this.pelvis.add(pJ); this.jointVisuals.torso.push(pJ);
        const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.22, 8), new THREE.MeshBasicMaterial({ color: COLORS.legs })); hBar.rotation.z = Math.PI / 2; hBar.position.y = -0.02; this.pelvis.add(hBar); this.boneVisuals.legs.push(hBar);
        this.spine = new THREE.Group(); this.spine.position.y = 0.06; this.pelvis.add(this.spine);
        const wS = this._makeLimbSegment(0.22, 0.135, 0.125, 'torso', 1); wS.children[0].scale.set(1.08, 1, 0.76); this.spine.add(wS);
        this.chest = new THREE.Group(); this.chest.position.y = 0.22; this.spine.add(this.chest);
        const cS = this._makeLimbSegment(0.25, 0.165, 0.138, 'torso', 1); cS.children[0].scale.set(1.18, 1, 0.75); this.chest.add(cS);
        const clav = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.38, 8), new THREE.MeshBasicMaterial({ color: COLORS.torso })); clav.rotation.z = Math.PI / 2; clav.position.y = 0.21; this.chest.add(clav); this.boneVisuals.torso.push(clav);
        this.neck = new THREE.Group(); this.neck.position.y = 0.25; this.chest.add(this.neck); this.neck.add(this._makeLimbSegment(0.1, 0.055, 0.062, 'torso', 1));
        this.head = new THREE.Group(); this.head.position.y = 0.1; this.neck.add(this.head);
        const hM = new THREE.Mesh(new THREE.SphereGeometry(0.112, 16, 14), bodyMat); hM.scale.set(0.88, 1.12, 0.96); hM.position.y = 0.1; this.head.add(hM); this.bodyMeshes.push(hM);
        const hN = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), new THREE.MeshBasicMaterial({ color: COLORS.torso })); hN.position.y = 0.1; this.head.add(hN); this.jointVisuals.torso.push(hN);
        this.lHip = new THREE.Group(); this.lHip.position.set(-0.11, -0.02, 0); this.pelvis.add(this.lHip); this.lHip.add(this._makeLimbSegment(0.44, 0.082, 0.062, 'legs', -1));
        this.lKnee = new THREE.Group(); this.lKnee.position.y = -0.44; this.lHip.add(this.lKnee); this.lKnee.add(this._makeLimbSegment(0.43, 0.058, 0.042, 'legs', -1));
        this.lAnkle = new THREE.Group(); this.lAnkle.position.y = -0.43; this.lKnee.add(this.lAnkle);
        const lFM = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.21), bodyMat); lFM.position.set(0, -0.025, 0.055); this.lAnkle.add(lFM); this.bodyMeshes.push(lFM);
        const lAN = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshBasicMaterial({ color: COLORS.legs })); this.lAnkle.add(lAN); this.jointVisuals.legs.push(lAN);

        this.rHip = new THREE.Group(); this.rHip.position.set(0.11, -0.02, 0); this.pelvis.add(this.rHip); this.rHip.add(this._makeLimbSegment(0.44, 0.082, 0.062, 'legs', -1));
        this.rKnee = new THREE.Group(); this.rKnee.position.y = -0.44; this.rHip.add(this.rKnee); this.rKnee.add(this._makeLimbSegment(0.43, 0.058, 0.042, 'legs', -1));
        this.rAnkle = new THREE.Group(); this.rAnkle.position.y = -0.43; this.rKnee.add(this.rAnkle);
        const rFM = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.21), bodyMat); rFM.position.set(0, -0.025, 0.055); this.rAnkle.add(rFM); this.bodyMeshes.push(rFM);
        const rAN = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshBasicMaterial({ color: COLORS.legs })); this.rAnkle.add(rAN); this.jointVisuals.legs.push(rAN);

        this.lShoulder = new THREE.Group(); this.lShoulder.position.set(-0.21, 0.21, 0); this.chest.add(this.lShoulder); this.lShoulder.add(this._makeLimbSegment(0.30, 0.058, 0.046, 'lArm', -1));
        this.lElbow = new THREE.Group(); this.lElbow.position.y = -0.30; this.lShoulder.add(this.lElbow); this.lElbow.add(this._makeLimbSegment(0.28, 0.044, 0.034, 'lArm', -1));
        this.lWrist = new THREE.Group(); this.lWrist.position.y = -0.28; this.lElbow.add(this.lWrist);
        const lHN = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshBasicMaterial({ color: COLORS.lArm })); this.lWrist.add(lHN); this.jointVisuals.lArm.push(lHN);
        this.briefcaseProp = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 0.36), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 })); this.briefcaseProp.position.set(-0.02, -0.15, 0); this.briefcaseProp.visible = false; this.lWrist.add(this.briefcaseProp);

        this.rShoulder = new THREE.Group(); this.rShoulder.position.set(0.21, 0.21, 0); this.chest.add(this.rShoulder); this.rShoulder.add(this._makeLimbSegment(0.30, 0.058, 0.046, 'rArm', -1));
        this.rElbow = new THREE.Group(); this.rElbow.position.y = -0.30; this.rShoulder.add(this.rElbow); this.rElbow.add(this._makeLimbSegment(0.28, 0.044, 0.034, 'rArm', -1));
        this.rWrist = new THREE.Group(); this.rWrist.position.y = -0.28; this.rElbow.add(this.rWrist);
        const rHN = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshBasicMaterial({ color: COLORS.rArm })); this.rWrist.add(rHN); this.jointVisuals.rArm.push(rHN);
        this.phoneProp = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.13, 0.068), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); this.phoneProp.position.set(-0.02, -0.02, 0.03); this.phoneProp.visible = false; this.rWrist.add(this.phoneProp);
        this.cupProp = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 0.11, 10), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 })); this.cupProp.position.set(0, -0.03, 0.04); this.cupProp.visible = false; this.rWrist.add(this.cupProp);
    }
    _buildBalanceRings() {
        this.balanceGroup = new THREE.Group(); this.balanceGroup.position.y = 0.012;
        this.ringInner = new THREE.Mesh(new THREE.RingGeometry(0.21, 0.235, 32), new THREE.MeshBasicMaterial({ color: COLORS.legs, transparent: true, opacity: 0.65, side: THREE.DoubleSide }));
        this.ringInner.rotation.x = -Math.PI / 2;
        this.ringOuter = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.34, 32), new THREE.MeshBasicMaterial({ color: COLORS.legs, transparent: true, opacity: 0.28, side: THREE.DoubleSide }));
        this.ringOuter.rotation.x = -Math.PI / 2;
        this.balanceGroup.add(this.ringInner, this.ringOuter); this.root.add(this.balanceGroup);
    }
    setRingColor(hexColor, opacityScale = 1.0) {
        this.ringInner.material.color.setHex(hexColor); this.ringOuter.material.color.setHex(hexColor);
        this.ringInner.material.opacity = 0.65 * opacityScale; this.ringOuter.material.opacity = 0.28 * opacityScale;
    }
    applyBodyScale(heightScale, massScale) {
        this.heightScale = heightScale; this.massScale = massScale;
        this.root.scale.set(heightScale * (0.78 + 0.22 * massScale), heightScale, heightScale * (0.82 + 0.18 * massScale));
    }
    setXRay(enabled) { for (const m of this.bodyMeshes) { m.material.opacity = enabled ? 0.38 : 0.88; m.material.depthWrite = !enabled; } }
    setLayerHighlights(enabledMap) {
        this.layerActive = { ...enabledMap };
        ['legs', 'torso', 'lArm', 'rArm'].forEach(k => {
            const col = enabledMap[k] ? COLORS[k] : COLORS.dimBone;
            this.boneVisuals[k].forEach(b => b.material.color.setHex(col));
            this.jointVisuals[k].forEach(j => j.material.color.setHex(col));
        });
    }
    getJointWorldPos(jointName) {
        const v = new THREE.Vector3();
        const map = { head: this.head, chest: this.chest, pelvis: this.pelvis, lKnee: this.lKnee, rWrist: this.rWrist, lWrist: this.lWrist };
        (map[jointName] || this.pelvis).getWorldPosition(v); return v;
    }
    update(time, dt) {
        if (this.crashState === 'ragdoll') { this._updateRagdoll(dt); return; }
        if (this.crashState === 'active_brace') { this._updateActiveBrace(dt); return; }
        const cad = (1.0 / Math.pow(this.heightScale, 0.55)) * (1.0 / Math.pow(this.massScale, 0.22));
        const t = (time * cad) + this.phaseOffset, lerpAmt = Math.min(1, dt * 10);
        const lerpRot = (obj, x, y, z) => { obj.rotation.x += (x - obj.rotation.x) * lerpAmt; obj.rotation.y += (y - obj.rotation.y) * lerpAmt; obj.rotation.z += (z - obj.rotation.z) * lerpAmt; };
        let pelvisY = 0.94, pelvisRoll = 0, pelvisPitch = 0, pelvisYaw = 0, lHipX = 0, lKneeX = 0, rHipX = 0, rKneeX = 0, lHipZ = 0.03, rHipZ = -0.03, cycleFreq = 4.6;
        const strideAmp = 1.0 / Math.pow(this.massScale, 0.12);
        if (this.layerActive.legs) {
            const lm = this.motion.legs;
            if (lm === 'walk') { const s = Math.sin(t * cycleFreq), c = Math.cos(t * cycleFreq); lHipX = s * 0.44 * strideAmp; rHipX = -s * 0.44 * strideAmp; lKneeX = Math.max(0, -c) * 0.68 + 0.08; rKneeX = Math.max(0, c) * 0.68 + 0.08; pelvisY = 0.94 + Math.abs(c) * 0.038; pelvisYaw = -s * 0.09; pelvisRoll = s * 0.04; }
            else if (lm === 'strut') { cycleFreq = 4.2; const s = Math.sin(t * cycleFreq), c = Math.cos(t * cycleFreq); lHipX = s * 0.52 * strideAmp; rHipX = -s * 0.52 * strideAmp; lKneeX = Math.max(0, -c) * 0.78 + 0.04; rKneeX = Math.max(0, c) * 0.78 + 0.04; pelvisY = 0.94 + Math.abs(c) * 0.048; pelvisYaw = -s * 0.18; pelvisRoll = s * 0.11; }
            else if (lm === 'sprint') { cycleFreq = 7.4; const s = Math.sin(t * cycleFreq), c = Math.cos(t * cycleFreq); lHipX = s * 0.78 * strideAmp - 0.12; rHipX = -s * 0.78 * strideAmp - 0.12; lKneeX = Math.max(0, -c) * 1.25 + 0.18; rKneeX = Math.max(0, c) * 1.25 + 0.18; pelvisY = 0.90 + Math.abs(c) * 0.075; pelvisPitch = 0.12; pelvisYaw = -s * 0.15; }
            else if (lm === 'sneak') { cycleFreq = 3.2; const s = Math.sin(t * cycleFreq), c = Math.cos(t * cycleFreq); lHipX = -0.38 + s * 0.32; rHipX = -0.38 - s * 0.32; lKneeX = 0.68 + Math.max(0, -c) * 0.42; rKneeX = 0.68 + Math.max(0, c) * 0.42; pelvisY = 0.78 + Math.abs(c) * 0.025; pelvisPitch = 0.22; }
            else if (lm === 'stagger') { cycleFreq = 3.5; const s = Math.sin(t * cycleFreq), w = Math.sin(t * 1.9); lHipX = s * 0.48 + w * 0.14; rHipX = -s * 0.35 - w * 0.1; lKneeX = Math.max(0, -Math.cos(t * cycleFreq)) * 0.85 + 0.15; rKneeX = Math.max(0, Math.cos(t * cycleFreq)) * 0.55 + 0.12; lHipZ = 0.12 + w * 0.08; rHipZ = -0.12 + w * 0.08; pelvisY = 0.89 + Math.sin(t * cycleFreq * 2) * 0.04; pelvisRoll = w * 0.16; }
            else { const b = Math.sin(t * 1.6); lHipX = -0.05; rHipX = 0.06; lKneeX = 0.08; rKneeX = 0.06; lHipZ = 0.07; rHipZ = -0.07; pelvisY = 0.93 + b * 0.012; pelvisRoll = b * 0.045; }
        }
        this.pelvis.position.y += (pelvisY - this.pelvis.position.y) * lerpAmt; this.pelvis.position.x += (0 - this.pelvis.position.x) * lerpAmt; this.pelvis.position.z += (0 - this.pelvis.position.z) * lerpAmt;
        lerpRot(this.pelvis, pelvisPitch, pelvisYaw, pelvisRoll);
        lerpRot(this.lHip, lHipX, 0, lHipZ); lerpRot(this.lKnee, lKneeX, 0, 0); lerpRot(this.lAnkle, 0, 0, 0);
        lerpRot(this.rHip, rHipX, 0, rHipZ); lerpRot(this.rKnee, rKneeX, 0, 0); lerpRot(this.rAnkle, 0, 0, 0);
        let spineX = 0, spineY = 0, spineZ = 0, chestX = 0, chestY = 0, chestZ = 0, headX = 0, headY = 0, headZ = 0;
        const s = Math.sin(t * cycleFreq);
        if (this.layerActive.torso) {
            const tm = this.motion.torso;
            if (tm === 'neutral') { spineY = s * 0.08; chestX = 0.04 + Math.sin(t * 2.2) * 0.02; headY = -s * 0.06; }
            else if (tm === 'look') { spineY = Math.sin(t * 1.1) * 0.16; chestY = Math.sin(t * 1.1) * 0.14; headY = Math.sin(t * 1.1) * 0.42; headX = Math.sin(t * 2.2) * 0.08; }
            else if (tm === 'lean') { spineX = 0.16; chestX = 0.12; headX = -0.18; spineY = s * 0.12; }
            else if (tm === 'swagger') { spineZ = s * 0.09; chestZ = -s * 0.07; chestY = s * 0.18; headZ = s * 0.08; }
            else if (tm === 'alert') { const snap = Math.tanh(Math.sin(t * 1.8) * 3.0); chestY = snap * 0.22; headY = snap * 0.52; chestX = -0.06; }
        }
        lerpRot(this.spine, spineX, spineY, spineZ); lerpRot(this.chest, chestX, chestY, chestZ); lerpRot(this.head, headX, headY, headZ);

        const armClear = 0.07 + (this.massScale - 1.0) * 0.14;
        let lShX = 0, lShZ = -armClear, lElX = -0.18, lElZ = 0; this.briefcaseProp.visible = false;
        if (this.layerActive.lArm) {
            const la = this.motion.lArm;
            if (la === 'swing') { lShX = -s * 0.48; lElX = -0.22 - Math.max(0, -s) * 0.35; }
            else if (la === 'briefcase') { lShX = -s * 0.12; lShZ = -armClear - 0.1; lElX = -0.12; this.briefcaseProp.visible = true; }
            else if (la === 'pocket') { lShX = 0.14; lShZ = -armClear - 0.14; lElX = -0.58; lElZ = 0.32; }
            else if (la === 'shield') { lShX = -2.15 + Math.sin(t * 2.0) * 0.06; lShZ = -0.35; lElX = -1.15; lElZ = 0.55; }
            else if (la === 'gesture') { lShX = -0.65 + Math.sin(t * 3.4) * 0.22; lShZ = -0.22 - Math.cos(t * 2.6) * 0.14; lElX = -1.05 + Math.sin(t * 4.2) * 0.26; }
        }
        lerpRot(this.lShoulder, lShX, 0, lShZ); lerpRot(this.lElbow, lElX, 0, lElZ);

        let rShX = 0, rShZ = armClear, rElX = -0.18, rElZ = 0; this.phoneProp.visible = false; this.cupProp.visible = false;
        if (this.layerActive.rArm) {
            const ra = this.motion.rArm;
            if (ra === 'swing') { rShX = s * 0.48; rElX = -0.22 - Math.max(0, s) * 0.35; }
            else if (ra === 'phone') { rShX = -1.18 + Math.sin(t * 1.8) * 0.04; rShZ = 0.38; rElX = -1.75; rElZ = -0.35; this.phoneProp.visible = true; }
            else if (ra === 'wave') { rShX = -2.65; rShZ = 0.48 + Math.sin(t * 8.5) * 0.26; rElX = -0.32; rElZ = Math.sin(t * 8.5) * 0.32; }
            else if (ra === 'watch') { rShX = -0.82; rShZ = 0.16; rElX = -1.35; rElZ = -0.58; }
            else if (ra === 'coffee') { rShX = -0.52 + s * 0.05; rShZ = armClear + 0.06; rElX = -1.08 - s * 0.05; this.cupProp.visible = true; }
        }
        lerpRot(this.rShoulder, rShX, 0, rShZ); lerpRot(this.rElbow, rElX, 0, rElZ);
        const pulse = 1.0 + Math.sin(time * 3.0 + this.phaseOffset) * 0.04; this.ringOuter.scale.set(pulse, pulse, 1);
    }
    _updateRagdoll(dt) {
        this.crashTime += dt;
        const p = Math.min(1, this.crashTime / 0.65), easeOut = 1 - Math.pow(1 - p, 3);
        const bounce = p > 0.72 ? Math.sin((p - 0.72) * 28) * 0.03 * (1 - p) : 0;
        this.pelvis.position.set(easeOut * 0.32, 0.94 * (1 - easeOut) + 0.16 + Math.abs(bounce), -easeOut * 1.25);
        this.pelvis.rotation.set(-easeOut * 1.48, easeOut * 0.55, easeOut * 0.42);
        this.spine.rotation.set(-0.22 * easeOut, 0.18 * easeOut, -0.25 * easeOut);
        this.chest.rotation.set(-0.18 * easeOut, -0.2 * easeOut, 0.15 * easeOut);
        this.head.rotation.set(0.35 * easeOut, 0.3 * easeOut, -0.4 * easeOut);
        this.lHip.rotation.set(0.25 * easeOut, 0, 0.35 * easeOut); this.lKnee.rotation.set(0.45 * easeOut, 0, 0);
        this.rHip.rotation.set(-0.3 * easeOut, 0, -0.45 * easeOut); this.rKnee.rotation.set(0.85 * easeOut, 0, 0);
        this.lShoulder.rotation.set(-0.85 * easeOut, 0, -0.95 * easeOut); this.lElbow.rotation.set(-0.4 * easeOut, 0, 0);
        this.rShoulder.rotation.set(-1.35 * easeOut, 0, 0.75 * easeOut); this.rElbow.rotation.set(-0.65 * easeOut, 0, 0);
        this.setRingColor(COLORS.danger, Math.max(0.15, 1 - easeOut * 0.8));
    }
    _updateActiveBrace(dt) {
        this.crashTime += dt;
        const t = this.crashTime, easeBrace = 1 - Math.pow(1 - Math.min(1, t / 0.35), 3), easeRec = 1 - Math.pow(1 - Math.max(0, Math.min(1, (t - 0.55) / 0.85)), 3);
        const pushZ = -0.58 * easeBrace - 0.25 * easeRec, crouchY = 0.94 - 0.16 * easeBrace * (1 - easeRec * 0.75);
        this.pelvis.position.set(0.06 * easeBrace * (1 - easeRec), crouchY, pushZ);
        this.pelvis.rotation.set(0.28 * easeBrace * (1 - easeRec * 0.85), -0.42 * easeBrace * (1 - easeRec * 0.5), 0.08 * easeBrace * (1 - easeRec));
        this.spine.rotation.set(0.18 * easeBrace * (1 - easeRec * 0.8), 0.28 * easeBrace * (1 - easeRec * 0.5), 0);
        this.chest.rotation.set(0.14 * easeBrace * (1 - easeRec * 0.8), 0.22 * easeBrace * (1 - easeRec * 0.5), 0);
        this.head.rotation.set(-0.22 * easeBrace * (1 - easeRec * 0.7), 0.35 * easeBrace * (1 - easeRec * 0.4), 0);
        const stepKick = Math.sin(Math.min(Math.PI, t * 4.5));
        this.lHip.rotation.set(-0.48 * easeBrace + 0.25 * easeRec, 0, 0.14 * easeBrace); this.lKnee.rotation.set(0.72 * easeBrace - 0.45 * easeRec + stepKick * 0.25, 0, 0);
        this.rHip.rotation.set(0.32 * easeBrace - 0.22 * easeRec, 0, -0.18 * easeBrace); this.rKnee.rotation.set(0.45 * easeBrace - 0.25 * easeRec, 0, 0);
        this.rShoulder.rotation.set(-1.35 * easeBrace * (1 - easeRec * 0.72), 0.15 * easeBrace, 0.22 * easeBrace); this.rElbow.rotation.set(-0.28 * easeBrace, 0, 0);
        this.lShoulder.rotation.set(-0.45 * easeBrace * (1 - easeRec * 0.6), 0, -0.68 * easeBrace * (1 - easeRec * 0.7)); this.lElbow.rotation.set(-0.72 * easeBrace * (1 - easeRec * 0.5), 0, 0);
        this.balanceGroup.position.set(this.pelvis.position.x, 0.012, this.pelvis.position.z);
        const rs = 1.0 + 0.35 * easeBrace * (1 - easeRec * 0.6); this.balanceGroup.scale.set(rs, 1, rs);
        this.setRingColor(COLORS.lime, 0.95);
    }
    resetPose() {
        this.crashState = 'normal'; this.crashTime = 0;
        this.pelvis.position.set(0, 0.94, 0); this.pelvis.rotation.set(0, 0, 0);
        this.balanceGroup.position.set(0, 0.012, 0); this.balanceGroup.scale.set(1, 1, 1);
        this.setRingColor(COLORS.legs, 1.0);
    }
}
