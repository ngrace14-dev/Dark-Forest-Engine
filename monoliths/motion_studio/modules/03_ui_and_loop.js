// === [MODULE: 03_ui_and_loop.js] — HUD Leader Lines, Inspector Renderer, Camera, 1931 B&W & Loop ===

function getTargetCombinations() {
    let total = 1, anyOn = false;
    ['legs', 'torso', 'lArm', 'rArm'].forEach(k => { if (state.blocks.enabled[k]) { total *= state.blocks.counts[k]; anyOn = true; } });
    return anyOn ? total : 1;
}

function updateTopStatusBadge() {
    const dot = document.getElementById('status-dot'), text = document.getElementById('status-text'), badge = document.getElementById('top-status-badge');
    if (state.mode === 'blocks') { dot.style.background = '#d4ff00'; text.style.color = '#d4ff00'; badge.style.borderColor = 'rgba(212,255,0,0.4)'; text.textContent = `MOTION BLOCKS • ${getTargetCombinations().toLocaleString()} COMBOS`; }
    else if (state.mode === 'autoscale') { dot.style.background = '#d4ff00'; text.style.color = '#d4ff00'; badge.style.borderColor = 'rgba(212,255,0,0.4)'; text.textContent = 'ONE SET • EVERY BODY'; }
    else if (state.mode === 'crash') {
        const isR = state.crash.behavior === 'ragdoll', col = isR ? '#ff3b30' : '#d4ff00';
        dot.style.background = col; text.style.color = col; badge.style.borderColor = isR ? 'rgba(255,59,48,0.5)' : 'rgba(212,255,0,0.5)';
        text.textContent = isR ? 'RAGDOLL • SUPPORT LOST' : 'ACTIVE BALANCE • MUSCLE SIM';
    } else { dot.style.background = '#d4ff00'; text.style.color = '#d4ff00'; badge.style.borderColor = 'rgba(212,255,0,0.4)'; text.textContent = `3.85 GB • LIVING CITY (${state.city.crowdCount} RIGS)`; }
}

function projectToScreen(vec3) {
    const v = vec3.clone().project(camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, visible: v.z < 1 };
}

function updateHUDOverlays() {
    const svg = document.getElementById('hud-svg'), labels = document.getElementById('hud-labels');
    let svgHTML = '', labelsHTML = '';
    if (state.mode === 'blocks' && activeRigs[0] && window.innerWidth >= 768) {
        const rig = activeRigs[0], rect = document.getElementById('inspector-panel').getBoundingClientRect();
        [{ key: 'legs', joint: 'lKnee', color: '#00e5c8', yOff: 92 }, { key: 'torso', joint: 'chest', color: '#f8fafc', yOff: 126 }, { key: 'lArm', joint: 'lWrist', color: '#22ff88', yOff: 160 }, { key: 'rArm', joint: 'rWrist', color: '#d4ff00', yOff: 194 }].forEach(it => {
            if (!state.blocks.enabled[it.key]) return;
            const pt = projectToScreen(rig.getJointWorldPos(it.joint)); if (!pt.visible) return;
            svgHTML += `<line x1="${rect.right}" y1="${rect.top + it.yOff}" x2="${pt.x}" y2="${pt.y}" stroke="${it.color}" stroke-width="1" stroke-opacity="0.45" stroke-dasharray="3,3" /><circle cx="${pt.x}" cy="${pt.y}" r="3.5" fill="${it.color}" />`;
        });
    } else if (state.mode === 'autoscale' && activeRigs.length === 3) {
        [{ rig: activeRigs[0], label: `${state.autoscale.tallHeight.toFixed(2)} m`, sub: 'HEAVY', color: '#00e5c8' }, { rig: activeRigs[1], label: '1.78 m', sub: 'MASTER RIG', color: '#d4ff00' }, { rig: activeRigs[2], label: `${state.autoscale.shortHeight.toFixed(2)} m`, sub: 'COMPACT', color: '#22ff88' }].forEach(it => {
            const hp = it.rig.getJointWorldPos('head'); hp.y += 0.28; const pt = projectToScreen(hp); if (!pt.visible) return;
            if (it.sub === 'MASTER RIG') svgHTML += `<line x1="${pt.x}" y1="68" x2="${pt.x}" y2="${pt.y + 18}" stroke="#d4ff00" stroke-width="1.2" stroke-opacity="0.7" />`;
            labelsHTML += `<div style="position:absolute;left:${pt.x}px;top:${pt.y - 16}px;transform:translate(-50%,-100%);padding:3px 7px;border-radius:6px;background:rgba(0,0,0,0.75);border:1px solid rgba(255,255,255,0.18);text-align:center;"><div class="font-mono-tech" style="font-size:11px;font-weight:700;color:#fff;">${it.label}</div><div class="font-mono-tech" style="font-size:9px;color:${it.color};">${it.sub}</div></div>`;
        });
    } else if (state.mode === 'crash' && activeRigs[0]) {
        const rig = activeRigs[0], isR = state.crash.behavior === 'ragdoll', pt = projectToScreen(rig.getJointWorldPos(isR ? 'pelvis' : 'chest'));
        if (pt.visible) {
            const col = isR ? '#ff3b30' : '#d4ff00', tx = Math.min(window.innerWidth - 130, Math.max(130, pt.x - 90)), ty = Math.max(85, pt.y - 125);
            svgHTML += `<line x1="${tx}" y1="${ty + 14}" x2="${pt.x}" y2="${pt.y}" stroke="${col}" stroke-width="1.4" stroke-opacity="0.85" /><circle cx="${pt.x}" cy="${pt.y}" r="4" fill="${col}" />`;
            const lbl = state.crash.phase === 'approach' ? (isR ? 'RAGDOLL ARMED' : 'ACTIVE BALANCE ARMED') : (isR ? 'RAGDOLL • SUPPORT LOST' : 'MUSCLE SIM • BRACING');
            labelsHTML += `<div style="position:absolute;left:${tx}px;top:${ty}px;transform:translate(-50%,-50%);padding:4px 9px;border-radius:8px;background:rgba(0,0,0,0.82);border:1px solid ${col};color:${col};font-size:10px;font-weight:700;white-space:nowrap;" class="font-mono-tech">${lbl}</div>`;
        }
    }
    svg.innerHTML = svgHTML; labels.innerHTML = labelsHTML;
}
function shuffleMotionCombo() {
    ['legs', 'torso', 'lArm', 'rArm'].forEach(k => {
        const list = MOTION_LIBRARY[k], pick = list[Math.floor(Math.random() * list.length)].id;
        state.blocks.selected[k] = pick; state.blocks.enabled[k] = true;
        if (activeRigs[0]) activeRigs[0].motion[k] = pick;
    });
    if (activeRigs[0]) activeRigs[0].setLayerHighlights(state.blocks.enabled);
    renderInspectorUI(); updateTopStatusBadge();
}

function renderInspectorUI() {
    const c = document.getElementById('inspector-content'), dtEl = document.getElementById('drawer-title');
    if (state.mode === 'blocks') {
        dtEl.textContent = 'Layers • Motion Blocks';
        const b = state.blocks;
        const rows = [{ key: 'legs', name: 'Legs', pre: '', col: '#00e5c8' }, { key: 'torso', name: 'Torso', pre: '×', col: '#f8fafc' }, { key: 'lArm', name: 'L-arm', pre: '×', col: '#22ff88' }, { key: 'rArm', name: 'R-arm', pre: '×', col: '#d4ff00' }];
        c.innerHTML = `<div style="display:flex;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:6px;"><b>Layers</b><span class="font-mono-tech" style="font-size:10px;color:#94a3b8;">Click to toggle</span></div>` +
            `<div style="display:flex;flex-direction:column;gap:5px;">${rows.map(r => `<div data-toggle-layer="${r.key}" class="layer-row ${b.enabled[r.key] ? '' : 'inactive'}"><div style="display:flex;align-items:center;gap:8px;"><span class="font-mono-tech" style="width:10px;color:#64748b;">${r.pre}</span><span style="width:8px;height:8px;border-radius:99px;background:${r.col};box-shadow:0 0 8px ${r.col};"></span><b>${r.name}</b></div><span class="font-mono-tech" style="font-weight:700;color:${r.col};">${b.counts[r.key]}</span></div>`).join('')}</div>` +
            `<div style="border-radius:12px;background:#d4ff00;color:#070b0f;padding:10px 14px;"><div style="display:flex;align-items:baseline;gap:6px;"><span class="font-mono-tech" style="font-size:18px;font-weight:800;">=</span><span id="live-combo-num" class="font-mono-tech" style="font-size:24px;font-weight:900;">${Math.round(b.displayedCombos).toLocaleString()}</span></div><div style="font-size:10px;font-weight:800;text-transform:uppercase;opacity:0.8;">live combinations</div></div>` +
            `<div style="display:flex;flex-direction:column;gap:8px;">${rows.map(r => `<div><div style="display:flex;justify-content:space-between;margin-bottom:3px;font-size:10px;"><span class="font-mono-tech" style="color:${r.col};font-weight:700;">${r.name.toUpperCase()} BLOCK</span><span style="color:#94a3b8;">${MOTION_LIBRARY[r.key].find(x => x.id === b.selected[r.key]).label}</span></div><select data-select-layer="${r.key}" style="width:100%;background:rgba(0,0,0,0.55);border:1px solid rgba(255,255,255,0.16);border-radius:8px;padding:6px 8px;color:#fff;font-size:11px;">${MOTION_LIBRARY[r.key].map(o => `<option value="${o.id}" ${b.selected[r.key] === o.id ? 'selected' : ''}>${o.label} — ${o.desc}</option>`).join('')}</select></div>`).join('')}</div>` +
            `<div class="grid2"><button id="btn-shuffle-combo" class="btn">🎲 Shuffle</button><button id="btn-autocycle" class="btn" style="${b.autoCycle ? 'color:#d4ff00;border-color:#d4ff00;' : ''}">${b.autoCycle ? '● Auto-Cycle' : '○ Auto-Cycle'}</button></div>`;
        c.querySelectorAll('[data-toggle-layer]').forEach(el => el.addEventListener('click', () => { state.blocks.enabled[el.dataset.toggleLayer] = !state.blocks.enabled[el.dataset.toggleLayer]; activeRigs[0]?.setLayerHighlights(state.blocks.enabled); renderInspectorUI(); updateTopStatusBadge(); }));
        c.querySelectorAll('[data-select-layer]').forEach(sel => sel.addEventListener('change', e => { const k = sel.dataset.selectLayer; state.blocks.selected[k] = e.target.value; state.blocks.enabled[k] = true; if (activeRigs[0]) { activeRigs[0].motion[k] = e.target.value; activeRigs[0].setLayerHighlights(state.blocks.enabled); } renderInspectorUI(); }));
        document.getElementById('btn-shuffle-combo').addEventListener('click', shuffleMotionCombo);
        document.getElementById('btn-autocycle').addEventListener('click', () => { state.blocks.autoCycle = !state.blocks.autoCycle; renderInspectorUI(); });
    } else if (state.mode === 'autoscale') {
        dtEl.textContent = 'One Set • Auto-Scale';
        const a = state.autoscale;
        c.innerHTML = `<div style="border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:6px;"><div class="font-mono-tech" style="font-weight:700;color:#d4ff00;">ONE SET • EVERY BODY</div><div style="font-size:11px;color:#94a3b8;margin-top:3px;">One procedural animation auto-scales stride, cadence &amp; clearance across body heights &amp; builds.</div></div>` +
            `<div class="grid3">${['walk', 'strut', 'sprint'].map(id => `<button data-as-legs="${id}" class="btn chip-btn ${a.masterLegs === id ? 'active' : ''}" style="text-transform:capitalize;">${id}</button>`).join('')}</div>` +
            `<div style="padding:10px;border-radius:10px;background:rgba(255,255,255,0.05);display:flex;flex-direction:column;gap:6px;"><div style="display:flex;justify-content:space-between;"><b style="color:#00e5c8;">Left (Tall)</b><span id="val-tall-h" class="font-mono-tech">${a.tallHeight.toFixed(2)} m</span></div><input id="slider-tall-h" type="range" min="1.75" max="2.15" step="0.01" value="${a.tallHeight}"><div style="display:flex;justify-content:space-between;"><span style="color:#94a3b8;">Mass</span><span id="val-tall-m" class="font-mono-tech">${Math.round(a.tallMass * 100)}%</span></div><input id="slider-tall-m" type="range" min="0.85" max="1.60" step="0.05" value="${a.tallMass}"></div>` +
            `<div style="padding:10px;border-radius:10px;background:rgba(255,255,255,0.05);display:flex;flex-direction:column;gap:6px;"><div style="display:flex;justify-content:space-between;"><b style="color:#22ff88;">Right (Short)</b><span id="val-short-h" class="font-mono-tech">${a.shortHeight.toFixed(2)} m</span></div><input id="slider-short-h" type="range" min="1.40" max="1.78" step="0.01" value="${a.shortHeight}"><div style="display:flex;justify-content:space-between;"><span style="color:#94a3b8;">Mass</span><span id="val-short-m" class="font-mono-tech">${Math.round(a.shortMass * 100)}%</span></div><input id="slider-short-m" type="range" min="0.70" max="1.30" step="0.05" value="${a.shortMass}"></div>`;
        c.querySelectorAll('[data-as-legs]').forEach(btn => btn.addEventListener('click', () => { state.autoscale.masterLegs = btn.dataset.asLegs; activeRigs.forEach(r => { r.motion.legs = state.autoscale.masterLegs; }); renderInspectorUI(); }));
        document.getElementById('slider-tall-h').addEventListener('input', e => { a.tallHeight = parseFloat(e.target.value); document.getElementById('val-tall-h').textContent = a.tallHeight.toFixed(2) + ' m'; activeRigs[0]?.applyBodyScale(a.tallHeight / 1.78, a.tallMass); });
        document.getElementById('slider-tall-m').addEventListener('input', e => { a.tallMass = parseFloat(e.target.value); document.getElementById('val-tall-m').textContent = Math.round(a.tallMass * 100) + '%'; activeRigs[0]?.applyBodyScale(a.tallHeight / 1.78, a.tallMass); });
        document.getElementById('slider-short-h').addEventListener('input', e => { a.shortHeight = parseFloat(e.target.value); document.getElementById('val-short-h').textContent = a.shortHeight.toFixed(2) + ' m'; activeRigs[2]?.applyBodyScale(a.shortHeight / 1.78, a.shortMass); });
        document.getElementById('slider-short-m').addEventListener('input', e => { a.shortMass = parseFloat(e.target.value); document.getElementById('val-short-m').textContent = Math.round(a.shortMass * 100) + '%'; activeRigs[2]?.applyBodyScale(a.shortHeight / 1.78, a.shortMass); });
    } else if (state.mode === 'crash') {
        dtEl.textContent = 'Crash Physics • Balance';
        const cr = state.crash;
        c.innerHTML = `<div style="border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:6px;"><b>Impact Response Engine</b><div style="font-size:11px;color:#94a3b8;margin-top:3px;">Compare legacy limp ragdoll cutoffs against procedural muscle-simulated hood bracing &amp; balance recovery.</div></div>` +
            `<button id="btn-mode-ragdoll" class="btn" style="text-align:left;padding:9px;${cr.behavior === 'ragdoll' ? 'border-color:#ff3b30;background:rgba(255,59,48,0.18);color:#fff;' : ''}"><div class="font-mono-tech" style="color:#ff3b30;">STANDARD RAGDOLL</div><div style="font-size:10px;opacity:0.8;">Kills animation on impact • Support Lost</div></button>` +
            `<button id="btn-mode-active" class="btn" style="text-align:left;padding:9px;${cr.behavior === 'active' ? 'border-color:#d4ff00;background:rgba(212,255,0,0.15);color:#fff;' : ''}"><div class="font-mono-tech" style="color:#d4ff00;">ACTIVE BALANCE (MUSCLE SIM)</div><div style="font-size:10px;opacity:0.8;">Braces on hood &amp; steps back live</div></button>` +
            `<div><div style="display:flex;justify-content:space-between;margin-bottom:4px;font-size:10px;"><span class="font-mono-tech" style="color:#94a3b8;">VEHICLE SPEED</span><span id="val-crash-spd" class="font-mono-tech">${Math.round(cr.impactSpeed * 28)} km/h</span></div><input id="slider-crash-spd" type="range" min="0.5" max="1.6" step="0.1" value="${cr.impactSpeed}"></div>` +
            `<div class="grid2"><button id="btn-replay-crash" class="btn" style="background:#d4ff00;color:#070b0f;border:0;font-weight:800;">↻ Replay</button><button id="btn-crash-loop" class="btn">${cr.autoLoop ? 'Loop: ON' : 'Loop: OFF'}</button></div>`;
        document.getElementById('btn-mode-ragdoll').addEventListener('click', () => { cr.behavior = 'ragdoll'; triggerCrashSimulation(); renderInspectorUI(); });
        document.getElementById('btn-mode-active').addEventListener('click', () => { cr.behavior = 'active'; triggerCrashSimulation(); renderInspectorUI(); });
        document.getElementById('slider-crash-spd').addEventListener('input', e => { cr.impactSpeed = parseFloat(e.target.value); document.getElementById('val-crash-spd').textContent = Math.round(cr.impactSpeed * 28) + ' km/h'; });
        document.getElementById('btn-replay-crash').addEventListener('click', triggerCrashSimulation);
        document.getElementById('btn-crash-loop').addEventListener('click', () => { cr.autoLoop = !cr.autoLoop; renderInspectorUI(); });
    } else {
        dtEl.textContent = '3.85 GB • Living City';
        c.innerHTML = `<div style="border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:6px;"><span class="font-mono-tech" style="background:#d4ff00;color:#070b0f;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:800;">3.85 GB • LIVING CITY</span><div style="font-size:11px;color:#94a3b8;margin-top:5px;">Every NPC runs an independent live permutation of height scaling + modular motion blocks.</div></div>` +
            `<div><div style="display:flex;justify-content:space-between;margin-bottom:4px;font-size:10px;"><span class="font-mono-tech" style="color:#94a3b8;">ACTIVE NPC RIGS</span><span id="val-crowd-cnt" class="font-mono-tech" style="color:#d4ff00;">${state.city.crowdCount} NPCs</span></div><input id="slider-crowd" type="range" min="6" max="32" step="2" value="${state.city.crowdCount}"></div>` +
            `<div class="grid2"><button id="btn-respawn-crowd" class="btn">🎲 New Crowd</button><button id="btn-toggle-rings" class="btn">Rings: ${state.city.showRings ? 'ON' : 'OFF'}</button></div>`;
        document.getElementById('slider-crowd').addEventListener('input', e => { state.city.crowdCount = parseInt(e.target.value, 10); document.getElementById('val-crowd-cnt').textContent = state.city.crowdCount + ' NPCs'; spawnCityCrowd(state.city.crowdCount); updateTopStatusBadge(); });
        document.getElementById('btn-respawn-crowd').addEventListener('click', () => spawnCityCrowd(state.city.crowdCount));
        document.getElementById('btn-toggle-rings').addEventListener('click', () => { state.city.showRings = !state.city.showRings; activeRigs.forEach(r => { r.balanceGroup.visible = state.city.showRings; }); renderInspectorUI(); });
    }
}
function initCameraControls() {
    const el = document.getElementById('canvas-container');
    el.addEventListener('mousedown', e => { camCtrl.isDragging = true; camCtrl.lastX = e.clientX; camCtrl.lastY = e.clientY; });
    window.addEventListener('mousemove', e => {
        if (!camCtrl.isDragging) return;
        const dx = e.clientX - camCtrl.lastX, dy = e.clientY - camCtrl.lastY;
        camCtrl.lastX = e.clientX; camCtrl.lastY = e.clientY;
        camCtrl.goalTheta -= dx * 0.0075; camCtrl.goalPhi = Math.max(0.28, Math.min(1.52, camCtrl.goalPhi - dy * 0.0065));
    });
    window.addEventListener('mouseup', () => { camCtrl.isDragging = false; });
    el.addEventListener('wheel', e => { e.preventDefault(); camCtrl.goalRadius = Math.max(2.2, Math.min(16, camCtrl.goalRadius + e.deltaY * 0.004)); }, { passive: false });
    el.addEventListener('touchstart', e => {
        if (e.touches.length === 1) { camCtrl.isDragging = true; camCtrl.lastX = e.touches[0].clientX; camCtrl.lastY = e.touches[0].clientY; }
        else if (e.touches.length === 2) { camCtrl.isDragging = false; camCtrl.pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }
    }, { passive: true });
    el.addEventListener('touchmove', e => {
        if (e.touches.length === 1 && camCtrl.isDragging) {
            const dx = e.touches[0].clientX - camCtrl.lastX, dy = e.touches[0].clientY - camCtrl.lastY;
            camCtrl.lastX = e.touches[0].clientX; camCtrl.lastY = e.touches[0].clientY;
            camCtrl.goalTheta -= dx * 0.0085; camCtrl.goalPhi = Math.max(0.28, Math.min(1.52, camCtrl.goalPhi - dy * 0.0075));
        } else if (e.touches.length === 2) {
            const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
            camCtrl.goalRadius = Math.max(2.2, Math.min(16, camCtrl.goalRadius + (camCtrl.pinchDist - dist) * 0.015)); camCtrl.pinchDist = dist;
        }
    }, { passive: true });
    el.addEventListener('touchend', () => { camCtrl.isDragging = false; });
}

function updateCamera(dt) {
    const damp = Math.min(1, dt * 6.5);
    camCtrl.theta += (camCtrl.goalTheta - camCtrl.theta) * damp;
    camCtrl.phi += (camCtrl.goalPhi - camCtrl.phi) * damp;
    camCtrl.radius += (camCtrl.goalRadius - camCtrl.radius) * damp;
    camCtrl.target.lerp(camCtrl.goalTarget, damp);
    const sp = Math.sin(camCtrl.phi);
    camera.position.set(camCtrl.target.x + camCtrl.radius * sp * Math.sin(camCtrl.theta), camCtrl.target.y + camCtrl.radius * Math.cos(camCtrl.phi), camCtrl.target.z + camCtrl.radius * sp * Math.cos(camCtrl.theta));
    camera.lookAt(camCtrl.target);
}
function animate() {
    requestAnimationFrame(animate);
    const rawDt = Math.min(clock.getDelta(), 0.05), dt = state.playing ? rawDt * state.timeScale : 0;
    state.simTime += dt;
    updateCamera(rawDt);
    if (rainSystem) {
        rainSystem.visible = state.rainEnabled;
        if (state.rainEnabled && dt > 0) {
            const pos = rainSystem.geometry.attributes.position.array;
            for (let i = 1; i < pos.length; i += 3) { pos[i] -= dt * 11.5; if (pos[i] < 0) pos[i] = 10; }
            rainSystem.geometry.attributes.position.needsUpdate = true;
        }
    }
    if (state.mode === 'blocks') {
        const diff = getTargetCombinations() - state.blocks.displayedCombos;
        if (Math.abs(diff) > 0.5) { state.blocks.displayedCombos += diff * Math.min(1, rawDt * 8.5); const el = document.getElementById('live-combo-num'); if (el) el.textContent = Math.round(state.blocks.displayedCombos).toLocaleString(); }
        if (state.blocks.autoCycle && state.playing) { state.blocks.autoCycleTimer += dt; if (state.blocks.autoCycleTimer > 2.6) { state.blocks.autoCycleTimer = 0; shuffleMotionCombo(); } }
    }
    if (state.mode === 'crash' && crashCar && activeRigs[0] && dt > 0) {
        const npc = activeRigs[0]; state.crash.timer += dt;
        if (state.crash.phase === 'approach') {
            const spd = 5.4 * state.crash.impactSpeed; crashCar.position.x += spd * dt; crashCar.wheels.forEach(w => { w.rotation.x += spd * dt * 2.5; });
            if (crashCar.position.x >= -1.62) { state.crash.phase = 'impact'; state.crash.timer = 0; npc.crashState = state.crash.behavior === 'ragdoll' ? 'ragdoll' : 'active_brace'; npc.crashTime = 0; }
        } else {
            const bs = Math.max(0, 2.2 - state.crash.timer * 4.5); crashCar.position.x += bs * dt; crashCar.wheels.forEach(w => { w.rotation.x += bs * dt * 2.5; });
            if (state.crash.autoLoop && state.crash.timer > 2.75) triggerCrashSimulation();
        }
    }
    if (state.mode === 'city' && dt > 0) activeRigs.forEach(r => { r.root.position.x += r.walkDir * r.walkSpeed * dt; if (r.root.position.x > 6.5) r.root.position.x = -6.5; if (r.root.position.x < -6.5) r.root.position.x = 6.5; });
    for (const r of activeRigs) r.update(state.simTime, dt);
    renderer.render(scene, camera);
    updateHUDOverlays();
}

function bindGlobalUI() {
    document.querySelectorAll('.mode-btn').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
    document.getElementById('btn-play-pause').addEventListener('click', () => { state.playing = !state.playing; document.getElementById('play-icon').textContent = state.playing ? '❚❚' : '▶'; });
    document.querySelectorAll('.speed-btn').forEach(b => b.addEventListener('click', () => { state.timeScale = parseFloat(b.dataset.speed); document.querySelectorAll('.speed-btn').forEach(x => x.classList.toggle('active', x === b)); }));
    document.getElementById('btn-xray').addEventListener('click', e => { state.xrayEnabled = !state.xrayEnabled; activeRigs.forEach(r => r.setXRay(state.xrayEnabled)); e.currentTarget.textContent = `X-Ray: ${state.xrayEnabled ? 'ON' : 'OFF'}`; });
    document.getElementById('btn-rain').addEventListener('click', e => { state.rainEnabled = !state.rainEnabled; e.currentTarget.textContent = `Rain: ${state.rainEnabled ? 'ON' : 'OFF'}`; });
    const toggleCinema = () => {
        state.classicCinema = !state.classicCinema;
        document.getElementById('canvas-container')?.classList.toggle('classic-cinema', state.classicCinema);
        document.getElementById('cinema-overlay')?.classList.toggle('hidden', !state.classicCinema);
        const cb = document.getElementById('btn-cinema'); if (cb) { cb.classList.toggle('mode-btn', true); cb.classList.toggle('active', state.classicCinema); cb.textContent = state.classicCinema ? '🎬 1931 B&W: ON' : '🎬 1931 B&W'; }
    };
    document.getElementById('btn-cinema').addEventListener('click', toggleCinema);
    window.addEventListener('keydown', e => { if (e.code === 'KeyB') toggleCinema(); });
    document.getElementById('btn-reset-cam').addEventListener('click', () => setMode(state.mode));
    document.getElementById('drawer-toggle').addEventListener('click', () => { const p = document.getElementById('inspector-panel'); p.classList.toggle('collapsed'); document.getElementById('drawer-chevron').textContent = p.classList.contains('collapsed') ? '▲' : '▼'; });
}

function initStudio() {
    const el = document.getElementById('canvas-container');
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x070b0f); scene.fog = new THREE.FogExp2(0x070b0f, 0.048);
    camera = new THREE.PerspectiveCamera(42, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 100);
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(window.innerWidth, window.innerHeight);
    el.appendChild(renderer.domElement);
    scene.add(new THREE.AmbientLight(0x88b0c8, 0.55));
    const keyL = new THREE.DirectionalLight(0xe0f2fe, 0.95); keyL.position.set(4, 8, 5); scene.add(keyL);
    const rimL = new THREE.DirectionalLight(0x00e5c8, 0.6); rimL.position.set(-5, 4, -4); scene.add(rimL);
    const warmL = new THREE.PointLight(0xd4ff00, 0.45, 14); warmL.position.set(0, 3.5, 2.5); scene.add(warmL);
    buildEnvironment(); initCameraControls(); bindGlobalUI();
    window.addEventListener('resize', () => { camera.aspect = window.innerWidth / Math.max(window.innerHeight, 1); camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
    setMode('blocks'); animate();
}
window.addEventListener('DOMContentLoaded', initStudio);
