// === [MODULE: 02_env_and_modes.js] — Stylized Car, Environment & 4 Studio Modes ===

function createStylizedCar(primaryColor = 0xcbe842, accentColor = 0x111827) {
    const car = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: primaryColor, roughness: 0.32, metalness: 0.25 });
    const darkMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.6, metalness: 0.2 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.85 });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 }), tlMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.56, 4.3), bodyMat); lower.position.y = 0.54;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.91, 0.14, 3.6), darkMat); stripe.position.set(0, 0.44, 0);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 1.55), darkMat); hood.position.set(0, 0.83, 1.28);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.52, 2.05), glassMat); cabin.position.set(0, 1.04, -0.22);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 1.55), bodyMat); roof.position.set(0, 1.31, -0.28);
    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), hlMat); hlL.position.set(-0.62, 0.62, 2.15);
    const hlR = hlL.clone(); hlR.position.x = 0.62;
    const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.08), tlMat); tlL.position.set(-0.6, 0.64, -2.15);
    const tlR = tlL.clone(); tlR.position.x = 0.6;
    car.add(lower, stripe, hood, cabin, roof, hlL, hlR, tlL, tlR);
    const wGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 18); wGeo.rotateZ(Math.PI / 2);
    const rGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10); rGeo.rotateZ(Math.PI / 2);
    const rMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.2 });
    car.wheels = [[-0.92, 0.36, 1.32], [0.92, 0.36, 1.32], [-0.92, 0.36, -1.32], [0.92, 0.36, -1.32]].map(([x, y, z]) => {
        const wg = new THREE.Group(); wg.position.set(x, y, z); wg.add(new THREE.Mesh(wGeo, darkMat), new THREE.Mesh(rGeo, rMat)); car.add(wg); return wg;
    });
    return car;
}

function buildEnvironment() {
    groundGrid = new THREE.GridHelper(24, 36, 0x1e3a4c, 0x0f1c26); groundGrid.position.y = 0.002; scene.add(groundGrid);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(45, 45), new THREE.MeshStandardMaterial({ color: 0x090f15, roughness: 0.72, metalness: 0.2 }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    streetGroup = new THREE.Group(); streetGroup.visible = false;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 32), new THREE.MeshStandardMaterial({ color: 0x111820, roughness: 0.65, metalness: 0.15 }));
    road.rotation.x = -Math.PI / 2; road.position.y = 0.006; streetGroup.add(road);
    const sMat = new THREE.MeshBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.72 });
    for (let i = -4; i <= 4; i++) { const st = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 3.2), sMat); st.rotation.x = -Math.PI / 2; st.position.set(i * 1.25, 0.011, 0); streetGroup.add(st); }
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const lC = new THREE.Mesh(new THREE.BoxGeometry(6, 0.16, 32), curbMat); lC.position.set(-9.5, 0.08, 0);
    const rC = new THREE.Mesh(new THREE.BoxGeometry(6, 0.16, 32), curbMat); rC.position.set(9.5, 0.08, 0);
    streetGroup.add(lC, rC);
    const bMat = new THREE.MeshStandardMaterial({ color: 0x0c131a, roughness: 0.9 });
    [[-11.5, 4, -8, 5, 8, 6], [-11.5, 6, 4, 5, 12, 7], [11.5, 5, -6, 5, 10, 6], [11.5, 3.5, 6, 5, 7, 6]].forEach(([x, y, z, w, h, d]) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat); b.position.set(x, y, z); streetGroup.add(b);
    });
    scene.add(streetGroup);
    const rGeo = new THREE.BufferGeometry(), rPos = new Float32Array(450 * 3);
    for (let i = 0; i < 450; i++) { rPos[i * 3] = (Math.random() - 0.5) * 18; rPos[i * 3 + 1] = Math.random() * 10; rPos[i * 3 + 2] = (Math.random() - 0.5) * 18; }
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    rainSystem = new THREE.Points(rGeo, new THREE.PointsMaterial({ color: 0x64748b, size: 0.045, transparent: true, opacity: 0.45 }));
    scene.add(rainSystem);
}
function clearModeEntities() {
    activeRigs.forEach(r => scene.remove(r.root)); activeRigs = [];
    if (crashCar) { scene.remove(crashCar); crashCar = null; }
    cityCars.forEach(c => scene.remove(c)); cityCars = [];
    document.getElementById('hud-svg').innerHTML = ''; document.getElementById('hud-labels').innerHTML = '';
}
function setMode(modeName) {
    state.mode = modeName; clearModeEntities();
    document.querySelectorAll('.mode-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.mode === modeName));
    if (modeName === 'blocks') setupBlocksMode();
    else if (modeName === 'autoscale') setupAutoScaleMode();
    else if (modeName === 'crash') setupCrashMode();
    else if (modeName === 'city') setupCityMode();
    renderInspectorUI(); updateTopStatusBadge();
}
function setupBlocksMode() {
    groundGrid.visible = true; streetGroup.visible = false;
    const rig = new ProceduralHumanoid({ heightScale: 1.0, massScale: 1.0, legs: state.blocks.selected.legs, torso: state.blocks.selected.torso, lArm: state.blocks.selected.lArm, rArm: state.blocks.selected.rArm });
    rig.setLayerHighlights(state.blocks.enabled);
    rig.root.position.set(window.innerWidth >= 768 ? 0.42 : 0, 0, 0);
    scene.add(rig.root); activeRigs.push(rig);
    camCtrl.goalTarget.set(window.innerWidth >= 768 ? 0.1 : 0, 1.02, 0);
    camCtrl.goalTheta = 0.28; camCtrl.goalPhi = 1.42; camCtrl.goalRadius = 3.85;
}
function setupAutoScaleMode() {
    groundGrid.visible = true; streetGroup.visible = false;
    const tall = new ProceduralHumanoid({ heightScale: state.autoscale.tallHeight / 1.78, massScale: state.autoscale.tallMass, legs: state.autoscale.masterLegs, torso: 'neutral', lArm: state.autoscale.masterLArm, rArm: state.autoscale.masterRArm });
    tall.root.position.set(-1.35, 0, 0); tall.setRingColor(COLORS.legs, 0.85); tall.tag = 'tall';
    const master = new ProceduralHumanoid({ heightScale: 1.0, massScale: 1.0, legs: state.autoscale.masterLegs, torso: 'neutral', lArm: state.autoscale.masterLArm, rArm: state.autoscale.masterRArm });
    master.root.position.set(0.0, 0, 0.12); master.setRingColor(COLORS.lime, 0.95); master.tag = 'master';
    const sh = new ProceduralHumanoid({ heightScale: state.autoscale.shortHeight / 1.78, massScale: state.autoscale.shortMass, legs: state.autoscale.masterLegs, torso: 'neutral', lArm: state.autoscale.masterLArm, rArm: state.autoscale.masterRArm });
    sh.root.position.set(1.3, 0, 0); sh.setRingColor(COLORS.lArm, 0.85); sh.tag = 'short';
    scene.add(tall.root, master.root, sh.root); activeRigs.push(tall, master, sh);
    camCtrl.goalTarget.set(0, 1.02, 0); camCtrl.goalTheta = 0.08; camCtrl.goalPhi = 1.44; camCtrl.goalRadius = 5.1;
}
function setupCrashMode() {
    groundGrid.visible = false; streetGroup.visible = true;
    const npc = new ProceduralHumanoid({ heightScale: 1.0, massScale: 1.0, legs: 'idle', torso: 'alert', lArm: 'swing', rArm: 'swing' });
    npc.root.position.set(0.85, 0, 0); npc.root.rotation.y = -Math.PI / 2; scene.add(npc.root); activeRigs.push(npc);
    crashCar = createStylizedCar(0xcbe842, 0x111827); crashCar.rotation.y = Math.PI / 2; crashCar.position.set(-5.2, 0, 0); scene.add(crashCar);
    triggerCrashSimulation();
    camCtrl.goalTarget.set(0.15, 0.95, 0); camCtrl.goalTheta = 0.42; camCtrl.goalPhi = 1.24; camCtrl.goalRadius = 5.8;
}
function triggerCrashSimulation() {
    state.crash.phase = 'approach'; state.crash.timer = 0;
    if (crashCar) crashCar.position.set(-5.4, 0, 0);
    if (activeRigs[0]) { activeRigs[0].resetPose(); activeRigs[0].root.position.set(0.85, 0, 0); }
    updateTopStatusBadge();
}
function setupCityMode() {
    groundGrid.visible = false; streetGroup.visible = true;
    const limeCar = createStylizedCar(0xcbe842, 0x111827); limeCar.rotation.y = Math.PI / 2; limeCar.position.set(-4.1, 0, 2.3);
    const darkCar = createStylizedCar(0x334155, 0x0f172a); darkCar.rotation.y = -Math.PI / 2; darkCar.position.set(4.5, 0, -4.4);
    scene.add(limeCar, darkCar); cityCars.push(limeCar, darkCar);
    spawnCityCrowd(state.city.crowdCount);
    camCtrl.goalTarget.set(0, 0.85, 0); camCtrl.goalTheta = 0.55; camCtrl.goalPhi = 0.92; camCtrl.goalRadius = 9.8;
}
function spawnCityCrowd(count) {
    activeRigs.forEach(r => scene.remove(r.root)); activeRigs = [];
    const legOpts = ['walk', 'strut', 'sprint', 'walk', 'walk'], torsoOpts = ['neutral', 'look', 'lean', 'swagger'], lArmOpts = ['swing', 'briefcase', 'pocket', 'gesture'], rArmOpts = ['swing', 'phone', 'watch', 'coffee', 'wave'];
    for (let i = 0; i < count; i++) {
        const hScale = 0.88 + Math.random() * 0.24, mScale = 0.85 + Math.random() * 0.35, dir = Math.random() > 0.5 ? 1 : -1;
        const rig = new ProceduralHumanoid({ heightScale: hScale, massScale: mScale, phaseOffset: Math.random() * 12, legs: legOpts[Math.floor(Math.random() * legOpts.length)], torso: torsoOpts[Math.floor(Math.random() * torsoOpts.length)], lArm: lArmOpts[Math.floor(Math.random() * lArmOpts.length)], rArm: rArmOpts[Math.floor(Math.random() * rArmOpts.length)] });
        rig.root.position.set((Math.random() - 0.5) * 10.5, 0, (Math.random() - 0.5) * 5.2);
        rig.root.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        rig.walkDir = dir; rig.walkSpeed = (rig.motion.legs === 'sprint' ? 2.1 : 1.05 + Math.random() * 0.45) * hScale;
        rig.balanceGroup.visible = state.city.showRings; scene.add(rig.root); activeRigs.push(rig);
    }
}
