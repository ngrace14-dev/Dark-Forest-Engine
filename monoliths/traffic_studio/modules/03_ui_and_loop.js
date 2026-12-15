// === [MODULE: 03_ui_and_loop.js] — HUD Leader Lines, Inspector Controls, Orbit Camera & 60fps Loop ===

function projectToScreen(vec3) {
    const v = vec3.clone().project(camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, visible: v.z < 1 };
}

function updateHUDOverlays() {
    const svg = document.getElementById('hud-svg'), labels = document.getElementById('hud-labels');
    let svgHTML = '', labelsHTML = '';
    const bannerRect = document.getElementById('hero-banner-box').getBoundingClientRect();
    const bMidX = bannerRect.left + bannerRect.width / 2, bBotY = bannerRect.bottom;

    if ((state.mode === 'spline' || state.mode === 'junction') && simEntities.ego) {
        const wp = new THREE.Vector3(); simEntities.ego.getWorldPosition(wp); wp.y += 1.05;
        const pt = projectToScreen(wp);
        if (pt.visible) {
            const col = state.mode === 'spline' && state.spline.engine === 'rigid' ? '#ff2e4c' : ((state.mode === 'spline' ? state.spline.phase === 'passing' : state.junction.phase === 'turning') ? '#d4ff00' : '#00f0b5');
            svgHTML += `<line x1="${bMidX}" y1="${bBotY}" x2="${pt.x}" y2="${pt.y}" stroke="${col}" stroke-width="1.25" stroke-opacity="0.72" /><circle cx="${pt.x}" cy="${pt.y}" r="3.8" fill="${col}" />`;
            if (state.mode === 'spline' && state.spline.phase === 'passing') {
                const deg = Math.round(state.spline.steerAngle * (180 / Math.PI));
                labelsHTML += `<div style="left:${pt.x + 14}px;top:${pt.y - 12}px;position:absolute;padding:2px 7px;border-radius:5px;background:rgba(0,0,0,0.82);border:1px solid rgba(212,255,0,0.5);color:#d4ff00;font-size:10px;" class="font-mono-tech">STEER ${deg > 0 ? '+' : ''}${deg}°</div>`;
            }
        }
    } else if (state.mode === 'temper' && simEntities.coupe && simEntities.truck) {
        [['coupe', 1.4, `COUPE • ${state.temper.coupeGap}m • IMPATIENT`, '#d4ff00'], ['truck', 2.6, `TRUCK • ${state.temper.truckBrake}m • CAUTIOUS`, '#ff2e4c']].forEach(([k, dy, txt, col]) => {
            if (!simEntities[k].visible) return;
            const p = new THREE.Vector3(); simEntities[k].getWorldPosition(p); p.y += dy;
            const pt = projectToScreen(p);
            if (pt.visible) labelsHTML += `<div style="left:${pt.x}px;top:${pt.y - 10}px;transform:translate(-50%,-100%);position:absolute;padding:2px 7px;border-radius:5px;background:rgba(0,0,0,0.82);border:1px solid ${col};color:${col};font-size:10px;white-space:nowrap;" class="font-mono-tech">${txt}</div>`;
        });
    } else if (state.mode === 'onfoot' && simEntities.peds) {
        simEntities.peds.slice(0, 6).forEach(pd => {
            if (pd.pathState !== 'CROSSWALK_WAIT' && pd.pathState !== 'SCURRY_EVADE') return;
            const p = pd.rig.position.clone(); p.y += 1.9;
            const pt = projectToScreen(p);
            const col = pd.pathState === 'CROSSWALK_WAIT' ? '#ff2e4c' : '#d4ff00';
            if (pt.visible) labelsHTML += `<div style="left:${pt.x}px;top:${pt.y}px;transform:translate(-50%,-100%);position:absolute;padding:2px 6px;border-radius:5px;background:rgba(0,0,0,0.82);border:1px solid ${col};color:${col};font-size:9px;white-space:nowrap;" class="font-mono-tech">${pd.pathState === 'CROSSWALK_WAIT' ? 'CROSSWALK HOLD' : 'SCURRY EVADE'}</div>`;
        });
    }
    svg.innerHTML = svgHTML; labels.innerHTML = labelsHTML;
}

function renderInspectorUI() {
    const container = document.getElementById('inspector-content'), drawerTitle = document.getElementById('drawer-title');
    if (state.mode === 'spline') {
        drawerTitle.textContent = '01 • Speed Scan & Spline'; const s = state.spline;
        container.innerHTML = `<div style="border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:8px;"><div style="font-weight:700;color:#fff;">Half-Lane Obstacle Pass</div><p style="font-size:11px;color:#94a3b8;margin:4px 0 0;">Compare rigid rail stalling against rear speed-scan radar + smooth patent spline steering.</p></div>
            <button id="btn-eng-patent" class="btn" style="text-align:left;padding:9px;${s.engine === 'patent' ? 'background:rgba(0,240,181,0.15);border-color:#00f0b5;color:#fff;' : ''}"><b>PATENT SPLINE + SPEED SCAN</b><br><span style="font-size:10px;opacity:0.8;">Holds red for fast traffic, curves cleanly</span></button>
            <button id="btn-eng-rigid" class="btn" style="text-align:left;padding:9px;${s.engine === 'rigid' ? 'background:rgba(255,46,76,0.18);border-color:#ff2e4c;color:#fff;' : ''}"><b>LEGACY RIGID NODE LINKS</b><br><span style="font-size:10px;opacity:0.8;">Stalls dead or jerks blindly into lane</span></button>
            <div><div style="display:flex;justify-content:space-between;font-size:10px;" class="font-mono-tech"><span>BLOCK INTRUSION</span><span id="val-block">${Math.round(s.blockOffset * 100)}%</span></div><input id="slider-block" type="range" min="0.2" max="0.95" step="0.05" value="${s.blockOffset}"></div>
            <div><div style="display:flex;justify-content:space-between;font-size:10px;" class="font-mono-tech"><span>TRAFFIC SPEED</span><span id="val-trf">${Math.round(s.trafficRate * 65)} km/h</span></div><input id="slider-trf" type="range" min="0.5" max="1.6" step="0.1" value="${s.trafficRate}"></div>
            <div class="grid2"><button id="btn-replay-spline" class="btn" style="background:#00f0b5;color:#05090e;font-weight:800;">↻ Replay</button><button id="btn-loop-spline" class="btn">Loop: ${s.autoLoop ? 'ON' : 'OFF'}</button></div>`;
        document.getElementById('btn-eng-patent').onclick = () => { state.spline.engine = 'patent'; resetSplineSim(); renderInspectorUI(); };
        document.getElementById('btn-eng-rigid').onclick = () => { state.spline.engine = 'rigid'; resetSplineSim(); renderInspectorUI(); };
        document.getElementById('slider-block').oninput = (e) => { state.spline.blockOffset = parseFloat(e.target.value); document.getElementById('val-block').textContent = Math.round(state.spline.blockOffset * 100) + '%'; };
        document.getElementById('slider-trf').oninput = (e) => { state.spline.trafficRate = parseFloat(e.target.value); document.getElementById('val-trf').textContent = Math.round(state.spline.trafficRate * 65) + ' km/h'; };
        document.getElementById('btn-replay-spline').onclick = resetSplineSim;
        document.getElementById('btn-loop-spline').onclick = () => { state.spline.autoLoop = !state.spline.autoLoop; renderInspectorUI(); };
    } else if (state.mode === 'junction') {
        drawerTitle.textContent = '02 • Unprotected Left'; const j = state.junction;
        container.innerHTML = `<div style="border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:8px;"><div style="font-weight:700;color:#fff;">Junction Gap-Timing AI</div><p style="font-size:11px;color:#94a3b8;margin:4px 0 0;">Scans oncoming lane velocities and commits only when a safe gap opens.</p></div>
            <div><div style="display:flex;justify-content:space-between;font-size:10px;" class="font-mono-tech"><span>ONCOMING VELOCITY</span><span id="val-j-spd">${Math.round(j.oncomingSpeed * 52)} km/h</span></div><input id="slider-j-spd" type="range" min="0.5" max="1.6" step="0.1" value="${j.oncomingSpeed}"></div>
            <div><div style="display:flex;justify-content:space-between;font-size:10px;" class="font-mono-tech"><span>GAP WINDOW</span><span id="val-j-gap">${Math.round(j.gapSize * 15)} m</span></div><input id="slider-j-gap" type="range" min="0.7" max="1.6" step="0.1" value="${j.gapSize}"></div>
            <div class="grid2"><button id="btn-replay-j" class="btn" style="background:#00f0b5;color:#05090e;font-weight:800;">↻ Replay</button><button id="btn-loop-j" class="btn">Loop: ${j.autoLoop ? 'ON' : 'OFF'}</button></div>`;
        document.getElementById('slider-j-spd').oninput = (e) => { state.junction.oncomingSpeed = parseFloat(e.target.value); document.getElementById('val-j-spd').textContent = Math.round(state.junction.oncomingSpeed * 52) + ' km/h'; };
        document.getElementById('slider-j-gap').oninput = (e) => { state.junction.gapSize = parseFloat(e.target.value); document.getElementById('val-j-gap').textContent = Math.round(state.junction.gapSize * 15) + ' m'; resetJunctionSim(); };
        document.getElementById('btn-replay-j').onclick = resetJunctionSim;
        document.getElementById('btn-loop-j').onclick = () => { state.junction.autoLoop = !state.junction.autoLoop; renderInspectorUI(); };
    } else if (state.mode === 'temper') {
        drawerTitle.textContent = '03 • Driver Temper'; const t = state.temper;
        container.innerHTML = `<div style="border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:8px;"><div style="font-weight:700;color:#d4ff00;" class="font-mono-tech">PERSONALITY &amp; WEIGHT PROFILES</div></div>
            <div style="padding:8px;border-radius:10px;background:rgba(0,0,0,0.45);border:1px solid rgba(255,255,255,0.1);" class="font-mono-tech"><div style="display:flex;justify-content:space-between;color:#d4ff00;"><span>Coupe</span><span>${t.coupeGap}m</span><b>Impatient</b></div><div style="display:flex;justify-content:space-between;color:#ff2e4c;margin-top:4px;"><span>Truck</span><span>${t.truckBrake}m</span><b>Cautious</b></div></div>
            <div class="grid3">${['both', 'coupe', 'truck'].map(f => `<button data-tf="${f}" class="btn" style="text-transform:capitalize;${t.focus === f ? 'border-color:#d4ff00;color:#d4ff00;' : ''}">${f}</button>`).join('')}</div>
            <div><div style="display:flex;justify-content:space-between;font-size:10px;" class="font-mono-tech"><span>COUPE GAP</span><span>${t.coupeGap} m</span></div><input id="slider-t-coupe" type="range" min="6" max="22" step="1" value="${t.coupeGap}"></div>
            <div><div style="display:flex;justify-content:space-between;font-size:10px;" class="font-mono-tech"><span>TRUCK BRAKE</span><span>${t.truckBrake} m</span></div><input id="slider-t-truck" type="range" min="20" max="50" step="2" value="${t.truckBrake}"></div>`;
        container.querySelectorAll('[data-tf]').forEach(b => b.onclick = () => { state.temper.focus = b.dataset.tf; renderInspectorUI(); });
        document.getElementById('slider-t-coupe').oninput = (e) => { state.temper.coupeGap = parseInt(e.target.value, 10); renderInspectorUI(); };
        document.getElementById('slider-t-truck').oninput = (e) => { state.temper.truckBrake = parseInt(e.target.value, 10); renderInspectorUI(); };
    } else if (state.mode === 'ring') {
        drawerTitle.textContent = '04 • Local Ring LOD';
        container.innerHTML = `<div style="border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:8px;"><div style="font-weight:700;color:#00f0b5;" class="font-mono-tech">LOCAL RING • CPU SAVED</div><p style="font-size:11px;color:#94a3b8;margin:4px 0 0;">Distant blocks run on lightweight macro rails; full physics wakes inside the ring.</p></div>
            <div class="grid3" style="text-align:center;">
                <div style="padding:7px;border-radius:9px;background:rgba(255,255,255,0.05);"><b id="stat-ring-in" style="color:#d4ff00;font-size:14px;">0</b><div style="font-size:9px;color:#94a3b8;">FULL PHYS</div></div>
                <div style="padding:7px;border-radius:9px;background:rgba(255,255,255,0.05);"><b id="stat-ring-out" style="font-size:14px;">0</b><div style="font-size:9px;color:#94a3b8;">MACRO</div></div>
                <div style="padding:7px;border-radius:9px;background:rgba(255,255,255,0.05);"><b id="stat-cpu-saved" style="color:#00f0b5;font-size:14px;">0%</b><div style="font-size:9px;color:#94a3b8;">SAVED</div></div>
            </div>
            <div><div style="display:flex;justify-content:space-between;font-size:10px;" class="font-mono-tech"><span>RING RADIUS</span><span id="val-ring-rad">${state.ring.radius.toFixed(1)} m</span></div><input id="slider-ring-rad" type="range" min="5" max="20" step="0.5" value="${state.ring.radius}"></div>`;
        document.getElementById('slider-ring-rad').oninput = (e) => { state.ring.radius = parseFloat(e.target.value); document.getElementById('val-ring-rad').textContent = state.ring.radius.toFixed(1) + ' m'; };
    } else if (state.mode === 'rushhour') {
        drawerTitle.textContent = '05 • Living Rush Hour'; const r = state.rushhour;
        container.innerHTML = `<div style="border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:8px;"><div style="font-weight:700;color:#d4ff00;" class="font-mono-tech">LIVING RUSH HOUR</div><p style="font-size:11px;color:#94a3b8;margin:4px 0 0;">Autonomous drivers with dynamic spacing across a multi-block city.</p></div>
            <div><div style="display:flex;justify-content:space-between;font-size:10px;" class="font-mono-tech"><span>ACTIVE VEHICLES</span><span id="val-rh-cnt">${r.density} Cars</span></div><input id="slider-rh-cnt" type="range" min="18" max="72" step="6" value="${r.density}"></div>
            <button id="btn-toggle-street" class="btn">${r.realStreet ? 'Switch to X-Ray Blueprint' : 'Put Real Street Back'}</button>`;
        document.getElementById('slider-rh-cnt').oninput = (e) => { state.rushhour.density = parseInt(e.target.value, 10); setMode('rushhour'); };
        document.getElementById('btn-toggle-street').onclick = () => { state.rushhour.realStreet = !state.rushhour.realStreet; if (simEntities.agents) simEntities.agents.forEach(a => setVehicleXRay(a.car, !state.rushhour.realStreet, a.solidColor)); gridHelper.visible = !state.rushhour.realStreet; renderInspectorUI(); };
    } else {
        drawerTitle.textContent = '06 • On-Foot AI'; const f = state.onfoot;
        container.innerHTML = `<div style="border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:8px;"><div style="font-weight:700;color:#38bdf8;" class="font-mono-tech">ON-FOOT PEDESTRIAN AI</div><p style="font-size:11px;color:#94a3b8;margin:4px 0 0;">Runs live <b>SplinePathingEngine.evaluateOnFootNavigation</b>: crosswalk gap wait, social separation &amp; scurry evade.</p></div>
            <div class="grid2" style="text-align:center;">
                <div style="padding:7px;border-radius:9px;background:rgba(255,255,255,0.05);"><b id="stat-ped-wait" style="color:#ff2e4c;font-size:14px;">0</b><div style="font-size:9px;color:#94a3b8;">CROSSWALK WAIT</div></div>
                <div style="padding:7px;border-radius:9px;background:rgba(255,255,255,0.05);"><b id="stat-ped-scurry" style="color:#d4ff00;font-size:14px;">0</b><div style="font-size:9px;color:#94a3b8;">SCURRY EVADE</div></div>
            </div>
            <div><div style="display:flex;justify-content:space-between;font-size:10px;" class="font-mono-tech"><span>PEDESTRIANS</span><span>${f.pedCount}</span></div><input id="slider-ped-cnt" type="range" min="6" max="28" step="2" value="${f.pedCount}"></div>
            <div><div style="display:flex;justify-content:space-between;font-size:10px;" class="font-mono-tech"><span>CARAVAN SPEED</span><span>${f.cartSpeed.toFixed(1)}x</span></div><input id="slider-ped-spd" type="range" min="0.5" max="1.8" step="0.1" value="${f.cartSpeed}"></div>`;
        document.getElementById('slider-ped-cnt').oninput = (e) => { state.onfoot.pedCount = parseInt(e.target.value, 10); setMode('onfoot'); };
        document.getElementById('slider-ped-spd').oninput = (e) => { state.onfoot.cartSpeed = parseFloat(e.target.value); };
    }
}

function initCameraControls() {
    const el = document.getElementById('canvas-container');
    el.addEventListener('mousedown', (e) => { camCtrl.isDragging = true; camCtrl.lastX = e.clientX; camCtrl.lastY = e.clientY; });
    window.addEventListener('mousemove', (e) => { if (!camCtrl.isDragging) return; camCtrl.goalTheta -= (e.clientX - camCtrl.lastX) * 0.007; camCtrl.goalPhi = Math.max(0.22, Math.min(1.48, camCtrl.goalPhi - (e.clientY - camCtrl.lastY) * 0.006)); camCtrl.lastX = e.clientX; camCtrl.lastY = e.clientY; });
    window.addEventListener('mouseup', () => { camCtrl.isDragging = false; });
    el.addEventListener('wheel', (e) => { e.preventDefault(); camCtrl.goalRadius = Math.max(5.0, Math.min(48, camCtrl.goalRadius + e.deltaY * 0.012)); }, { passive: false });
    el.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) { camCtrl.isDragging = true; camCtrl.lastX = e.touches[0].clientX; camCtrl.lastY = e.touches[0].clientY; }
        else if (e.touches.length === 2) { camCtrl.isDragging = false; camCtrl.pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
        if (e.touches.length === 1 && camCtrl.isDragging) { camCtrl.goalTheta -= (e.touches[0].clientX - camCtrl.lastX) * 0.008; camCtrl.goalPhi = Math.max(0.22, Math.min(1.48, camCtrl.goalPhi - (e.touches[0].clientY - camCtrl.lastY) * 0.007)); camCtrl.lastX = e.touches[0].clientX; camCtrl.lastY = e.touches[0].clientY; }
        else if (e.touches.length === 2) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); camCtrl.goalRadius = Math.max(5.0, Math.min(48, camCtrl.goalRadius + (camCtrl.pinchDist - d) * 0.03)); camCtrl.pinchDist = d; }
    }, { passive: true });
    el.addEventListener('touchend', () => { camCtrl.isDragging = false; });
}


function updateCamera(dt) {
    const damp = Math.min(1, dt * 6.5);
    camCtrl.theta += (camCtrl.goalTheta - camCtrl.theta) * damp;
    camCtrl.phi += (camCtrl.goalPhi - camCtrl.phi) * damp;
    camCtrl.radius += (camCtrl.goalRadius - camCtrl.radius) * damp;
    camCtrl.target.lerp(camCtrl.goalTarget, damp);
    const sinPhi = Math.sin(camCtrl.phi);
    camera.position.set(
        camCtrl.target.x + camCtrl.radius * sinPhi * Math.sin(camCtrl.theta),
        camCtrl.target.y + camCtrl.radius * Math.cos(camCtrl.phi),
        camCtrl.target.z + camCtrl.radius * sinPhi * Math.cos(camCtrl.theta)
    );
    camera.lookAt(camCtrl.target);
}

function animate() {
    requestAnimationFrame(animate);
    const rawDt = Math.min(clock.getDelta(), 0.05);
    const dt = state.playing ? rawDt * state.timeScale : 0;
    state.simTime += dt;
    updateCamera(rawDt);
    if (dt > 0) {
        if (state.mode === 'spline') updateSplineMode(dt);
        else if (state.mode === 'junction') updateJunctionMode(dt);
        else if (state.mode === 'temper') updateTemperMode(dt);
        else if (state.mode === 'ring') updateRingMode(dt);
        else if (state.mode === 'rushhour') updateRushHourMode(dt);
        else if (state.mode === 'onfoot') updateOnFootMode(dt);
    }
    renderer.render(scene, camera);
    updateHUDOverlays();
}

function bindGlobalUI() {
    document.querySelectorAll('.mode-btn').forEach(btn => btn.addEventListener('click', () => setMode(btn.dataset.mode)));
    document.getElementById('btn-play-pause').addEventListener('click', () => { state.playing = !state.playing; document.getElementById('play-icon').textContent = state.playing ? '❚❚' : '▶'; });
    document.querySelectorAll('.speed-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            state.timeScale = parseFloat(btn.dataset.speed);
            document.querySelectorAll('.speed-btn').forEach(b => b.classList.toggle('active', b === btn));
        });
    });
    const xrayBtn = document.getElementById('btn-xray-toggle');
    xrayBtn.addEventListener('click', () => { state.xrayMode = !state.xrayMode; xrayBtn.textContent = `X-Ray: ${state.xrayMode ? 'ON' : 'OFF'}`; setMode(state.mode); });
    document.getElementById('btn-reset-cam').addEventListener('click', () => setMode(state.mode));
    const drawerToggle = document.getElementById('drawer-toggle'), inspectorPanel = document.getElementById('inspector-panel'), drawerChevron = document.getElementById('drawer-chevron');
    drawerToggle.addEventListener('click', () => { inspectorPanel.classList.toggle('collapsed'); drawerChevron.textContent = inspectorPanel.classList.contains('collapsed') ? '▲' : '▼'; });
}

function initStudio() {
    if (typeof THREE === 'undefined' || typeof document === 'undefined') return;
    const container = document.getElementById('canvas-container');
    if (!container) return;
    scene = new THREE.Scene(); scene.background = new THREE.Color(PALETTE.bg); scene.fog = new THREE.FogExp2(PALETTE.bg, 0.017);
    camera = new THREE.PerspectiveCamera(42, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 180);
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(renderer.domElement);
    scene.add(new THREE.AmbientLight(0x94b8d0, 0.62));
    const key = new THREE.DirectionalLight(0xe0f2fe, 0.9); key.position.set(12, 24, 14); scene.add(key);
    const rim = new THREE.DirectionalLight(0x00f0b5, 0.45); rim.position.set(-14, 10, -12); scene.add(rim);
    gridHelper = new THREE.GridHelper(80, 64, 0x162d3d, 0x0b1620); scene.add(gridHelper);
    floorPlane = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshStandardMaterial({ color: 0x060b10, roughness: 0.85 }));
    floorPlane.rotation.x = -Math.PI / 2; floorPlane.position.y = -0.01; scene.add(floorPlane);
    initCameraControls(); bindGlobalUI();
    window.addEventListener('resize', () => { camera.aspect = window.innerWidth / Math.max(1, window.innerHeight); camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
    setMode('spline'); animate();
}

if (typeof window !== 'undefined') {
    window.TrafficStudio = { state, setMode, resetSplineSim, resetJunctionSim, initStudio };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initStudio);
    else initStudio();
}


