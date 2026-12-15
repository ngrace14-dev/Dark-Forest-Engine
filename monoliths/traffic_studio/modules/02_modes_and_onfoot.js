// === [MODULE: 02_modes_and_onfoot.js] — Modes 01-05 (Vehicle Spline) + Mode 06 (On-Foot AI) ===

function clearCurrentMode() {
    if (modeGroup) { scene.remove(modeGroup); modeGroup = null; }
    simEntities = {};
    document.getElementById('hud-svg').innerHTML = '';
    document.getElementById('hud-labels').innerHTML = '';
}

function setMode(modeName) {
    state.mode = modeName;
    clearCurrentMode();
    modeGroup = new THREE.Group();
    scene.add(modeGroup);
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === modeName));
    gridHelper.visible = true;
    floorPlane.material.color.setHex(0x060b10);

    if (modeName === 'spline') setupSplineMode();
    else if (modeName === 'junction') setupJunctionMode();
    else if (modeName === 'temper') setupTemperMode();
    else if (modeName === 'ring') setupRingMode();
    else if (modeName === 'rushhour') setupRushHourMode();
    else if (modeName === 'onfoot') setupOnFootMode();
    renderInspectorUI();
}

function setHeroBanner(leftText, rightText, accentHex) {
    const box = document.getElementById('hero-banner-box'), left = document.getElementById('hero-banner-left'), right = document.getElementById('hero-banner-right');
    left.textContent = leftText; right.textContent = rightText; left.style.color = accentHex;
    box.style.borderLeftColor = accentHex; box.style.boxShadow = `0 0 24px ${accentHex}28`;
}

function buildPassSplineCurve() {
    const shift = 1.55 + state.spline.blockOffset * 1.15;
    return new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.85, 0, -4.2), new THREE.Vector3(1.85 - shift * 0.55, 0, -1.6),
        new THREE.Vector3(1.85 - shift, 0, 2.2), new THREE.Vector3(1.85 - shift * 0.55, 0, 6.2),
        new THREE.Vector3(1.85, 0, 9.6), new THREE.Vector3(1.85, 0, 15.0)
    ]);
}

function resetSplineSim() {
    state.spline.phase = 'approach'; state.spline.phaseTimer = 0; state.spline.passProgress = 0; state.spline.scanBlocked = true; state.spline.steerAngle = 0;
    if (simEntities.ego) { simEntities.ego.position.set(1.85, 0, -9.5); simEntities.ego.rotation.y = 0; simEntities.ego.userData.frontWheels.forEach(w => w.rotation.y = 0); }
    if (simEntities.fastCars) simEntities.fastCars.forEach((c, i) => c.position.set(-1.85, 0, -22 - i * 10.5));
    if (simEntities.ribbon) simEntities.ribbon.visible = false;
    if (simEntities.radarCone) { simEntities.radarCone.visible = state.spline.engine === 'patent'; simEntities.radarCone.setColor(PALETTE.danger); }
    if (simEntities.rigidGroup) simEntities.rigidGroup.visible = state.spline.engine === 'rigid';
}

function setupSplineMode() {
    modeGroup.add(createRoadMarkings(70, 3.8, false));
    const blocker = createXRayVehicle({ type: 'pickup', wireColor: 0x94a3b8 });
    blocker.position.set(2.95 - state.spline.blockOffset * 1.4, 0, 2.2); blocker.rotation.y = -0.22; modeGroup.add(blocker);
    const ego = createXRayVehicle({ type: 'sedan', wireColor: 0xe2e8f0 });
    ego.position.set(1.85, 0, -9.5); modeGroup.add(ego);
    const radarCone = createRadarCone(10.5, Math.PI * 0.42, PALETTE.danger);
    radarCone.position.set(-0.8, 0.03, -0.8); radarCone.rotation.y = Math.PI * 0.66; ego.add(radarCone);
    const fastCars = [];
    for (let i = 0; i < 3; i++) {
        const c = createXRayVehicle({ type: i === 1 ? 'coupe' : 'sedan', wireColor: 0x64748b });
        c.position.set(-1.85, 0, -24 - i * 11.5); modeGroup.add(c); fastCars.push(c);
    }
    const rigidGroup = new THREE.Group(), nodeMat = new THREE.MeshBasicMaterial({ color: PALETTE.danger }), nodePts = [];
    for (let z = -14; z <= 14; z += 4) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), nodeMat); dot.position.set(1.85, 0.08, z); rigidGroup.add(dot);
        nodePts.push(new THREE.Vector3(1.85, 0.08, z));
    }
    rigidGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(nodePts), new THREE.LineBasicMaterial({ color: PALETTE.danger, transparent: true, opacity: 0.75 })));
    rigidGroup.visible = state.spline.engine === 'rigid'; modeGroup.add(rigidGroup);
    const splineCurve = buildPassSplineCurve();
    const ribbon = createSplineRibbon(splineCurve, 0.92, PALETTE.lime); ribbon.visible = false; modeGroup.add(ribbon);
    simEntities = { blocker, ego, radarCone, fastCars, rigidGroup, splineCurve, ribbon };
    resetSplineSim();
    camCtrl.goalTarget.set(0.6, 0.8, 0.5); camCtrl.goalTheta = 0.62; camCtrl.goalPhi = 1.02; camCtrl.goalRadius = 13.8;
}

function updateSplineMode(dt) {
    const { ego, blocker, radarCone, fastCars } = simEntities;
    if (!ego) return;
    blocker.position.x = 2.95 - state.spline.blockOffset * 1.4;
    const trafficSpeed = 12.5 * state.spline.trafficRate;
    let threatDetected = false;
    fastCars.forEach(c => {
        c.position.z += trafficSpeed * dt;
        c.userData.allWheels.forEach(w => w.rotation.x += trafficSpeed * dt * 2.4);
        if (c.position.z > ego.position.z - 15 && c.position.z < ego.position.z + 4.5) threatDetected = true;
    });
    if (state.spline.engine === 'rigid') {
        setHeroBanner('GTA 5', 'RIGID NODE LINKS', '#ff2e4c'); radarCone.visible = false; simEntities.ribbon.visible = false;
        if (state.spline.phase === 'approach') {
            ego.position.z += 5.5 * dt; ego.userData.allWheels.forEach(w => w.rotation.x += 5.5 * dt * 2.4);
            if (ego.position.z >= -3.8) { state.spline.phase = 'scanning'; state.spline.phaseTimer = 0; }
        } else if (state.spline.phase === 'scanning') {
            state.spline.phaseTimer += dt;
            if (state.spline.phaseTimer > 1.4 && state.spline.phaseTimer < 2.2) { ego.position.x -= 4.2 * dt; ego.position.z += 2.8 * dt; ego.rotation.y = -0.62; }
            else if (state.spline.phaseTimer >= 3.2 && state.spline.autoLoop) resetSplineSim();
        }
        return;
    }
    radarCone.visible = state.spline.phase === 'scanning' || state.spline.phase === 'approach';
    if (state.spline.phase === 'approach') {
        setHeroBanner('SPEED SCAN', 'APPROACHING OBSTACLE', '#00f0b5');
        ego.position.z += 6.2 * dt; ego.userData.allWheels.forEach(w => w.rotation.x += 6.2 * dt * 2.4);
        radarCone.setColor(threatDetected ? PALETTE.danger : PALETTE.cyan);
        if (ego.position.z >= -4.2) { ego.position.z = -4.2; state.spline.phase = 'scanning'; state.spline.phaseTimer = 0; }
    } else if (state.spline.phase === 'scanning') {
        state.spline.scanBlocked = threatDetected; radarCone.setColor(threatDetected ? PALETTE.danger : PALETTE.cyan);
        if (threatDetected) { setHeroBanner('SPEED SCAN', 'HOLDING RED • TRAFFIC APPROACHING', '#ff2e4c'); state.spline.phaseTimer = 0; }
        else {
            setHeroBanner('SPEED SCAN', 'CLEARING GREEN • GAP VERIFIED', '#00f0b5'); state.spline.phaseTimer += dt;
            if (state.spline.phaseTimer > 0.55) {
                modeGroup.remove(simEntities.ribbon); simEntities.splineCurve = buildPassSplineCurve();
                simEntities.ribbon = createSplineRibbon(simEntities.splineCurve, 0.92, PALETTE.lime); modeGroup.add(simEntities.ribbon);
                state.spline.phase = 'passing'; state.spline.passProgress = 0;
            }
        }
    } else if (state.spline.phase === 'passing') {
        setHeroBanner('PATENT SPLINE', 'HALF-LANE PASS', '#d4ff00'); radarCone.visible = false; simEntities.ribbon.visible = true;
        state.spline.passProgress += dt * 0.34; const u = Math.min(1, state.spline.passProgress);
        const pos = simEntities.splineCurve.getPoint(u), tan = simEntities.splineCurve.getTangent(u), nextTan = simEntities.splineCurve.getTangent(Math.min(1, u + 0.04));
        ego.position.set(pos.x, 0, pos.z); const h = Math.atan2(tan.x, tan.z), nh = Math.atan2(nextTan.x, nextTan.z);
        ego.rotation.y = h; state.spline.steerAngle = Math.max(-0.55, Math.min(0.55, (nh - h) * 4.5));
        ego.userData.frontWheels.forEach(w => w.rotation.y = state.spline.steerAngle); ego.userData.allWheels.forEach(w => w.rotation.x += 7.5 * dt * 2.4);
        if (u >= 1) { state.spline.phase = 'complete'; state.spline.phaseTimer = 0; }
    } else if (state.spline.phase === 'complete') {
        state.spline.phaseTimer += dt; if (state.spline.autoLoop && state.spline.phaseTimer > 1.0) resetSplineSim();
    }
}

function resetJunctionSim() {
    state.junction.phase = 'waiting'; state.junction.turnProgress = 0; state.junction.waitTimer = 0;
    if (simEntities.ego) { simEntities.ego.position.set(1.85, 0, -5.2); simEntities.ego.rotation.y = 0; simEntities.ego.userData.frontWheels.forEach(w => w.rotation.y = 0); }
    if (simEntities.oncoming) { const g = state.junction.gapSize * 15, zs = [5.5, 13.5, 13.5 + g, 22.5 + g]; simEntities.oncoming.forEach((c, i) => c.position.set(-1.85, 0, zs[i])); }
    if (simEntities.ribbon) simEntities.ribbon.visible = false;
    if (simEntities.radarCone) { simEntities.radarCone.visible = true; simEntities.radarCone.setColor(PALETTE.danger); }
}

function setupJunctionMode() {
    modeGroup.add(createRoadMarkings(70, 3.8, true));
    const ego = createXRayVehicle({ type: 'sedan', wireColor: 0xe2e8f0 }); ego.position.set(1.85, 0, -5.2); modeGroup.add(ego);
    const radarCone = createRadarCone(13.5, Math.PI * 0.38, PALETTE.danger); radarCone.position.set(0, 0.03, 1.8); radarCone.rotation.y = -Math.PI / 2; ego.add(radarCone);
    const turnCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(1.85, 0, -5.2), new THREE.Vector3(1.75, 0, -1.2), new THREE.Vector3(0.4, 0, 1.2), new THREE.Vector3(-2.6, 0, 1.85), new THREE.Vector3(-9.5, 0, 1.85), new THREE.Vector3(-16.0, 0, 1.85)]);
    const ribbon = createSplineRibbon(turnCurve, 0.92, PALETTE.lime); ribbon.visible = false; modeGroup.add(ribbon);
    const oncoming = [6, 14, 29, 38].map((zPos, i) => { const c = createXRayVehicle({ type: i % 2 === 0 ? 'sedan' : 'coupe', wireColor: 0x64748b }); c.position.set(-1.85, 0, zPos); c.rotation.y = Math.PI; modeGroup.add(c); return c; });
    simEntities = { ego, radarCone, turnCurve, ribbon, oncoming }; resetJunctionSim();
    camCtrl.goalTarget.set(-1.2, 0.7, 0.5); camCtrl.goalTheta = 0.75; camCtrl.goalPhi = 0.95; camCtrl.goalRadius = 15.5;
}

function updateJunctionMode(dt) {
    const { ego, radarCone, turnCurve, ribbon, oncoming } = simEntities; if (!ego) return;
    const speed = 9.5 * state.junction.oncomingSpeed; let oncomingThreat = false;
    oncoming.forEach(c => {
        c.position.z -= speed * dt; c.userData.allWheels.forEach(w => w.rotation.x += speed * dt * 2.4);
        if (c.position.z < -26) c.position.z = 28;
        if (c.position.z > -2.5 && c.position.z < 13.5) oncomingThreat = true;
    });
    if (state.junction.phase === 'waiting') {
        state.junction.scanBlocked = oncomingThreat; radarCone.setColor(oncomingThreat ? PALETTE.danger : PALETTE.cyan);
        if (oncomingThreat) { setHeroBanner('JUNCTION', 'UNPROTECTED LEFT • HOLDING', '#ff2e4c'); state.junction.waitTimer = 0; }
        else {
            setHeroBanner('JUNCTION', 'CLEAN GAP DETECTED • EXECUTING', '#00f0b5'); state.junction.waitTimer += dt;
            if (state.junction.waitTimer > 0.28) { state.junction.phase = 'turning'; ribbon.visible = true; }
        }
    } else if (state.junction.phase === 'turning') {
        setHeroBanner('JUNCTION', 'UNPROTECTED LEFT • CLEAR', '#d4ff00'); radarCone.visible = false;
        state.junction.turnProgress += dt * 0.42; const u = Math.min(1, state.junction.turnProgress);
        const pos = turnCurve.getPoint(u), tan = turnCurve.getTangent(u), nextTan = turnCurve.getTangent(Math.min(1, u + 0.04));
        ego.position.set(pos.x, 0, pos.z); const h = Math.atan2(tan.x, tan.z), nh = Math.atan2(nextTan.x, nextTan.z);
        ego.rotation.y = h; ego.userData.frontWheels.forEach(w => w.rotation.y = Math.max(-0.55, Math.min(0.55, (nh - h) * 4.0)));
        ego.userData.allWheels.forEach(w => w.rotation.x += 8.0 * dt * 2.4);
        if (u >= 1) { state.junction.phase = 'done'; state.junction.waitTimer = 0; }
    } else if (state.junction.phase === 'done') {
        state.junction.waitTimer += dt; if (state.junction.autoLoop && state.junction.waitTimer > 1.2) resetJunctionSim();
    }
}

function setupTemperMode() {
    modeGroup.add(createRoadMarkings(80, 5.4, false));
    const coupe = createXRayVehicle({ type: 'coupe', wireColor: PALETTE.lime }); coupe.position.set(-2.4, 0, -14); modeGroup.add(coupe);
    const coupeZone = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 5.0), new THREE.MeshBasicMaterial({ color: PALETTE.lime, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
    coupeZone.rotation.x = -Math.PI / 2; coupeZone.position.set(0, 0.03, 4.5); coupe.add(coupeZone);
    const truck = createXRayVehicle({ type: 'truck', wireColor: 0x94a3b8 }); truck.position.set(2.4, 0, -16); modeGroup.add(truck);
    const truckZone = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 12.0), new THREE.MeshBasicMaterial({ color: PALETTE.danger, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
    truckZone.rotation.x = -Math.PI / 2; truckZone.position.set(0, 0.03, 10.2); truck.add(truckZone);
    const crossCar = createXRayVehicle({ type: 'sedan', wireColor: 0x64748b }); crossCar.position.set(-14, 0, 10); crossCar.rotation.y = Math.PI / 2; modeGroup.add(crossCar);
    const stopLine = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 0.25), new THREE.MeshBasicMaterial({ color: PALETTE.danger, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    stopLine.rotation.x = -Math.PI / 2; stopLine.position.set(0, 0.02, 7.5); modeGroup.add(stopLine);
    simEntities = { coupe, coupeZone, truck, truckZone, crossCar }; state.temper.cycleTimer = 0;
    setHeroBanner('DRIVER TEMPER', 'IMPATIENT vs CAUTIOUS', '#d4ff00');
    camCtrl.goalTarget.set(0, 1.1, -2.5); camCtrl.goalTheta = 1.18; camCtrl.goalPhi = 1.16; camCtrl.goalRadius = 17.5;
}

function updateTemperMode(dt) {
    const { coupe, coupeZone, truck, truckZone, crossCar } = simEntities; if (!coupe || !truck) return;
    state.temper.cycleTimer += dt; const t = state.temper.cycleTimer % 6.8;
    crossCar.position.x = -16 + t * 5.2; crossCar.userData.allWheels.forEach(w => w.rotation.x += 5.2 * dt * 2.4);
    const cs = state.temper.coupeGap / 12, ts = state.temper.truckBrake / 38;
    coupeZone.scale.y = cs; coupeZone.position.z = 2.0 + 2.5 * cs;
    truckZone.scale.y = ts; truckZone.position.z = 4.2 + 6.0 * ts;
    coupe.visible = state.temper.focus !== 'truck'; truck.visible = state.temper.focus !== 'coupe';
    if (t < 0.2) coupe.position.z = -15;
    else {
        coupe.position.z += 10.5 * dt; coupe.userData.allWheels.forEach(w => w.rotation.x += 10.5 * dt * 2.8);
        if (coupe.position.z > 2 && coupe.position.z < 12) {
            const sw = Math.sin(((coupe.position.z - 2) / 10) * Math.PI);
            coupe.position.x = -2.4 - sw * 1.1; coupe.rotation.y = -Math.cos(((coupe.position.z - 2) / 10) * Math.PI) * 0.22;
        } else { coupe.position.x = -2.4; coupe.rotation.y = 0; }
    }
    const stopZ = 7.5 - 4.5 - (state.temper.truckBrake * 0.24);
    if (t < 0.2) truck.position.z = -20;
    else if (t < 4.5) { const v = Math.max(0, Math.min(7.2, (stopZ - truck.position.z) * 1.15)); truck.position.z += v * dt; truck.userData.allWheels.forEach(w => w.rotation.x += v * dt * 2.0); }
    else { truck.position.z += 4.2 * dt; truck.userData.allWheels.forEach(w => w.rotation.x += 4.2 * dt * 2.0); }
}

function spawnGridVehicles(count, withTrails = true, realColors = false) {
    const agents = [], roads = [-12, 0, 12], cols = [0xe2e8f0, 0xfacc15, 0xef4444, 0x38bdf8, 0xd4ff00, 0x94a3b8, 0xf97316];
    const types = ['sedan', 'sedan', 'coupe', 'pickup', 'truck'];
    for (let i = 0; i < count; i++) {
        const axis = i % 2 === 0 ? 'z' : 'x', rc = roads[Math.floor(Math.random() * roads.length)], dir = Math.random() > 0.5 ? 1 : -1;
        const vType = types[Math.floor(Math.random() * types.length)], sCol = cols[Math.floor(Math.random() * cols.length)];
        const car = createXRayVehicle({ type: vType, xray: !realColors, solidColor: sCol }), along = (Math.random() - 0.5) * 48;
        if (axis === 'z') { car.position.set(rc + dir * 1.45, 0, along); car.rotation.y = dir > 0 ? 0 : Math.PI; }
        else { car.position.set(along, 0, rc - dir * 1.45); car.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
        let trail = null;
        if (withTrails) {
            trail = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 3.6), new THREE.MeshBasicMaterial({ color: PALETTE.cyan, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
            trail.rotation.x = -Math.PI / 2; trail.position.set(0, 0.03, -car.userData.length * 0.5 - 1.9); car.add(trail);
        }
        modeGroup.add(car);
        agents.push({ car, trail, axis, dir, speed: (vType === 'truck' ? 4.8 : (vType === 'coupe' ? 8.2 : 6.4)) + Math.random() * 1.2, solidColor: sCol });
    }
    return agents;
}

function setupRingMode() {
    const rg = new THREE.Group();
    [-12, 0, 12].forEach(o => {
        const h = createRoadMarkings(56, 3.2, false); h.position.x = o; rg.add(h);
        const v = createRoadMarkings(56, 3.2, false); v.rotation.y = Math.PI / 2; v.position.z = o; rg.add(v);
    });
    modeGroup.add(rg);
    const ringGroup = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.RingGeometry(0.985, 1.0, 96), new THREE.MeshBasicMaterial({ color: PALETTE.lime, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    outer.rotation.x = -Math.PI / 2; outer.position.y = 0.06; ringGroup.add(outer);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(0.985, 64), new THREE.MeshBasicMaterial({ color: PALETTE.lime, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }));
    fill.rotation.x = -Math.PI / 2; fill.position.y = 0.04; ringGroup.add(fill);
    ringGroup.scale.set(state.ring.radius, 1, state.ring.radius); modeGroup.add(ringGroup);
    simEntities = { ringGroup, agents: spawnGridVehicles(state.ring.vehicleCount, true) };
    setHeroBanner('LOCAL RING', 'CPU SAVED • DYNAMIC LOD', '#00f0b5');
    camCtrl.goalTarget.set(0, 0, 0); camCtrl.goalTheta = 0.25; camCtrl.goalPhi = 0.58; camCtrl.goalRadius = 29.0;
}

function updateRingMode(dt) {
    const { ringGroup, agents } = simEntities; if (!agents) return;
    ringGroup.scale.set(state.ring.radius, 1, state.ring.radius); ringGroup.rotation.y += dt * 0.08;
    let inside = 0, outside = 0;
    agents.forEach(a => {
        const move = a.speed * dt * a.dir;
        if (a.axis === 'z') { a.car.position.z += move; if (a.car.position.z > 27) a.car.position.z = -27; if (a.car.position.z < -27) a.car.position.z = 27; }
        else { a.car.position.x += move; if (a.car.position.x > 27) a.car.position.x = -27; if (a.car.position.x < -27) a.car.position.x = 27; }
        const isIn = Math.hypot(a.car.position.x, a.car.position.z) <= state.ring.radius;
        if (isIn) {
            inside++; a.car.userData.allWheels.forEach(w => w.rotation.x += a.speed * dt * 2.4);
            a.car.userData.wireMeshes.forEach(l => { l.material.color.setHex(PALETTE.cyan); l.material.opacity = 0.72; });
            if (a.trail) { a.trail.visible = true; a.trail.material.color.setHex(PALETTE.lime); a.trail.material.opacity = 0.52; }
        } else {
            outside++; a.car.userData.wireMeshes.forEach(l => { l.material.color.setHex(0x475569); l.material.opacity = 0.25; });
            if (a.trail) a.trail.visible = false;
        }
    });
    const inEl = document.getElementById('stat-ring-in'), outEl = document.getElementById('stat-ring-out'), cpuEl = document.getElementById('stat-cpu-saved');
    if (inEl) inEl.textContent = inside; if (outEl) outEl.textContent = outside;
    if (cpuEl) cpuEl.textContent = Math.round((outside / Math.max(1, agents.length)) * 82) + '%';
}


function setupRushHourMode() {
    gridHelper.visible = !state.rushhour.realStreet;
    const cityEnv = new THREE.Group(), roadMat = new THREE.MeshStandardMaterial({ color: 0x0f151d, roughness: 0.72, metalness: 0.12 }), curbMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }), bldgMat = new THREE.MeshStandardMaterial({ color: 0x101822, roughness: 0.65, metalness: 0.25 }), winMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.18 }), stripeMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.65 });
    const roads = [-12, 0, 12];
    roads.forEach(o => {
        const rZ = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 64), roadMat); rZ.rotation.x = -Math.PI / 2; rZ.position.set(o, 0.01, 0); cityEnv.add(rZ);
        const rX = new THREE.Mesh(new THREE.PlaneGeometry(64, 6.4), roadMat); rX.rotation.x = -Math.PI / 2; rX.position.set(0, 0.012, o); cityEnv.add(rX);
        const mZ = createRoadMarkings(64, 3.2, false); mZ.position.x = o; cityEnv.add(mZ);
        const mX = createRoadMarkings(64, 3.2, false); mX.rotation.y = Math.PI / 2; mX.position.z = o; cityEnv.add(mX);
    });
    roads.forEach(ix => roads.forEach(iz => { for (let s = -2; s <= 2; s++) { const c1 = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 1.4), stripeMat); c1.rotation.x = -Math.PI / 2; c1.position.set(ix + s * 0.95, 0.02, iz + 3.8); cityEnv.add(c1); const c2 = c1.clone(); c2.position.set(ix + s * 0.95, 0.02, iz - 3.8); cityEnv.add(c2); } }));
    [-18, -6, 6, 18].forEach(bx => [-18, -6, 6, 18].forEach(bz => {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 5.2), curbMat); pad.position.set(bx, 0.11, bz); cityEnv.add(pad);
        const h = 3.5 + ((Math.abs(bx * 7 + bz * 13) % 11) * 1.15);
        const tw = new THREE.Mesh(new THREE.BoxGeometry(4.2, h, 4.2), bldgMat); tw.position.set(bx, h / 2 + 0.2, bz); cityEnv.add(tw);
        const rm = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(4.22, h, 4.22)), winMat); rm.position.copy(tw.position); cityEnv.add(rm);
    }));
    modeGroup.add(cityEnv);
    const agents = spawnGridVehicles(state.rushhour.density, false, state.rushhour.realStreet);
    agents.forEach(a => {
        const st = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.8), new THREE.MeshBasicMaterial({ color: 0xff2e4c, transparent: true, opacity: 0.24, side: THREE.DoubleSide }));
        st.rotation.x = -Math.PI / 2; st.position.set(0, 0.05, -a.car.userData.length * 0.5 - 1.4); a.car.add(st);
    });
    simEntities = { cityEnv, agents }; setHeroBanner('LIVING RUSH HOUR', 'ZERO RIGID RAILS', '#d4ff00');
    camCtrl.goalTarget.set(0, 1.0, 0); camCtrl.goalTheta = 0.72; camCtrl.goalPhi = 0.74; camCtrl.goalRadius = 31.0;
}

function updateRushHourMode(dt) {
    const { agents } = simEntities; if (!agents) return;
    agents.forEach(a => {
        let slow = 1.0;
        for (let j = 0; j < agents.length; j++) {
            const o = agents[j]; if (o === a) continue;
            const dx = o.car.position.x - a.car.position.x, dz = o.car.position.z - a.car.position.z;
            if (dx * dx + dz * dz < 42) {
                const fwd = a.axis === 'z' ? dz * a.dir : dx * a.dir, lat = a.axis === 'z' ? Math.abs(dx) : Math.abs(dz);
                if (fwd > 0.5 && fwd < 6.8 && lat < 2.2) slow = Math.min(slow, Math.max(0.05, (fwd - 3.6) / 3.2));
            }
        }
        const v = a.speed * slow, move = v * dt * a.dir;
        if (a.axis === 'z') { a.car.position.z += move; if (a.car.position.z > 30) a.car.position.z = -30; if (a.car.position.z < -30) a.car.position.z = 30; }
        else { a.car.position.x += move; if (a.car.position.x > 30) a.car.position.x = -30; if (a.car.position.x < -30) a.car.position.x = 30; }
        a.car.userData.allWheels.forEach(w => w.rotation.x += v * dt * 2.4);
    });
}


function setupOnFootMode() {
    modeGroup.add(createRoadMarkings(56, 3.4, false));
    const swMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    [-5.2, 5.2].forEach(sx => { const sw = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 56), swMat); sw.position.set(sx, 0.07, 0); modeGroup.add(sw); });
    const cwMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.65 });
    for (let s = -2; s <= 2; s++) { const st = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 1.8), cwMat); st.rotation.x = -Math.PI / 2; st.position.set(s * 1.25, 0.02, 0); modeGroup.add(st); }
    const carts = [-1, 1].map((dir, i) => {
        const car = createXRayVehicle({ type: i === 0 ? 'truck' : 'pickup', wireColor: 0xf59e0b });
        car.position.set(dir * 1.7, 0, dir > 0 ? -18 : 18); car.rotation.y = dir > 0 ? 0 : Math.PI; modeGroup.add(car);
        return { id: `cart_${i}`, role: 'CARAVAN', locomotionMode: 'VEHICLE_CART', car, x: car.position.x, z: car.position.z, dir, speed: 8.5, heading: car.rotation.y, isMoving: true };
    });
    const peds = [];
    for (let i = 0; i < state.onfoot.pedCount; i++) {
        const side = i % 2 === 0 ? -1 : 1, xStart = side * (4.6 + (i % 3) * 0.7), zStart = ((i / state.onfoot.pedCount) - 0.5) * 18;
        const rig = createPedestrianRig(i % 3 === 0 ? 0xd4ff00 : 0x38bdf8); rig.position.set(xStart, 0.14, zStart); modeGroup.add(rig);
        peds.push({ id: `ped_${i}`, role: 'CITIZEN', locomotionMode: 'ON_FOOT', rig, x: xStart, z: zStart, tx: -xStart, tz: (i % 4 === 0 ? 0 : zStart), heading: Math.atan2(-xStart * 2, 0), speed: 2.1 + (i % 3) * 0.25, isMoving: true, pathState: 'ON_FOOT_CRUISE', phase: i * 0.7 });
    }
    simEntities = { carts, peds }; setHeroBanner('ON-FOOT AI', 'CROSSWALK WAIT • SCURRY • SEPARATION', '#38bdf8');
    camCtrl.goalTarget.set(0, 0.8, 0); camCtrl.goalTheta = 0.55; camCtrl.goalPhi = 0.82; camCtrl.goalRadius = 16.5;
}

function updateOnFootMode(dt) {
    const { carts, peds } = simEntities; if (!carts || !peds) return;
    carts.forEach(c => {
        c.speed = 8.5 * state.onfoot.cartSpeed; c.z += c.speed * c.dir * dt;
        if (c.z > 24) c.z = -24; if (c.z < -24) c.z = 24;
        c.car.position.set(c.x, 0, c.z); c.car.userData.allWheels.forEach(w => w.rotation.x += c.speed * dt * 2.4);
    });
    const allNav = [...carts, ...peds]; let waiting = 0, scurrying = 0;
    peds.forEach(pd => {
        if (Math.hypot(pd.tx - pd.x, pd.tz - pd.z) < 0.9) pd.tx = -pd.tx;
        const desH = Math.atan2(pd.tx - pd.x, pd.tz - pd.z);
        const nav = typeof SplinePathingEngine !== 'undefined'
            ? SplinePathingEngine.evaluateOnFootNavigation(pd, allNav, null, desH, pd.speed)
            : { pathState: 'ON_FOOT_CRUISE', shouldPause: false, speed: pd.speed, heading: desH };
        pd.pathState = nav.pathState;
        if (nav.shouldPause) { pd.isMoving = false; waiting++; }
        else {
            if (nav.scurryActive) scurrying++;
            pd.isMoving = true; pd.heading = nav.heading;
            pd.x += Math.sin(nav.heading) * nav.speed * dt; pd.z += Math.cos(nav.heading) * nav.speed * dt;
        }
        const onSidewalk = Math.abs(pd.x) > 3.5 ? 0.14 : 0.0;
        pd.rig.position.set(pd.x, onSidewalk, pd.z); pd.rig.rotation.y = pd.heading;
        const sw = pd.isMoving ? Math.sin(state.simTime * (nav.scurryActive ? 14 : 8) + pd.phase) * 0.45 : 0;
        pd.rig.userData.thigh_L.rotation.x = sw; pd.rig.userData.thigh_R.rotation.x = -sw;
        pd.rig.userData.upperArm_L.rotation.x = -sw * 0.7; pd.rig.userData.upperArm_R.rotation.x = sw * 0.7;
        pd.rig.userData.mat.color.setHex(pd.pathState === 'CROSSWALK_WAIT' ? PALETTE.danger : (pd.pathState === 'SCURRY_EVADE' ? PALETTE.lime : 0x38bdf8));
    });
    const wEl = document.getElementById('stat-ped-wait'), sEl = document.getElementById('stat-ped-scurry');
    if (wEl) wEl.textContent = waiting; if (sEl) sEl.textContent = scurrying;
}


