// === [MODULE: 03_ui_and_loop.js] — UI Bindings, Physics Lab, GDScript Copy & 60fps Loop ===

function updateCamButtonLabel() {
    const el = document.getElementById('cam-label');
    if (el) el.textContent = isFirstPerson ? '1st Person' : '3rd Person';
}

function updateCamera(dt) {
    if (isFirstPerson) {
        capsuleGroup.visible = false; camera.fov = currentFov; camera.updateProjectionMatrix();
        camera.position.set(player.pos.x, player.pos.y + 0.55, player.pos.z);
        camera.lookAt(player.pos.x * 0.5, player.pos.y + 0.35, player.pos.z - 18);
        currentCamRoll = THREE.MathUtils.lerp(currentCamRoll, player.onWall ? -player.lastWallSide * 0.16 : 0, 8 * dt);
        camera.rotation.z = currentCamRoll;
    } else {
        capsuleGroup.visible = true; camera.fov = THREE.MathUtils.lerp(camera.fov, 56, 8 * dt); camera.updateProjectionMatrix();
        document.getElementById('speed-vignette').style.opacity = '0';
        const target = player.pos.clone(); if (currentMode === '3') target.x *= 0.25;
        const ox = Math.sin(orbitYaw) * Math.cos(orbitPitch) * orbitDist, oy = Math.sin(orbitPitch) * orbitDist + 0.6, oz = Math.cos(orbitYaw) * Math.cos(orbitPitch) * orbitDist;
        camera.position.lerp(new THREE.Vector3(target.x + ox, target.y + oy, target.z + oz), Math.min(1, 10 * dt));
        camera.lookAt(target);
    }
}

let lastTime = 0;
function animate(now) {
    requestAnimationFrame(animate);
    const rawDt = Math.min(0.05, (now - lastTime) / 1000 || 0.016); lastTime = now;
    const dt = isPaused ? 0 : rawDt * params.timeScale;
    if (dt > 0) {
        if (currentMode === '1') updateStep1(dt);
        else if (currentMode === '2') updateStep2(dt);
        else if (currentMode === '3') updateStep3(dt);
        else if (currentMode === '4') updateStep4(dt);
        else if (currentMode === '5') updateStep5(dt);
        else if (currentMode === 'play') updatePlayMode(dt);
    }
    capsuleGroup.position.copy(player.pos); capsuleMesh.rotation.z = player.tilt;
    updateCamera(rawDt); renderer.render(scene, camera);
}


function bindUI() {
    document.querySelectorAll('.step-btn').forEach(btn => btn.addEventListener('click', () => setMode(btn.dataset.mode)));
    const inspector = document.getElementById('inspector-panel');
    document.getElementById('btn-inspector').addEventListener('click', () => inspector.classList.toggle('hidden'));
    document.getElementById('btn-sound').addEventListener('click', (e) => {
        SoundFX.enabled = !SoundFX.enabled; if (SoundFX.enabled) SoundFX.init();
        e.currentTarget.textContent = SoundFX.enabled ? '🔊 SFX' : '🔇 SFX';
    });
    document.getElementById('btn-pause').addEventListener('click', () => {
        isPaused = !isPaused; document.getElementById('pause-label').textContent = isPaused ? 'Resume' : 'Pause';
    });
    document.getElementById('btn-cam-toggle').addEventListener('click', () => { isFirstPerson = !isFirstPerson; updateCamButtonLabel(); });
    document.querySelectorAll('.speed-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            params.timeScale = parseFloat(btn.dataset.speed);
            document.getElementById('val-timescale').textContent = `${params.timeScale}x`;
            document.querySelectorAll('.speed-btn').forEach(b => { b.style.borderColor = b === btn ? '#fbbf24' : 'rgba(148,163,184,0.22)'; b.style.color = b === btn ? '#fcd34d' : '#e2e8f0'; });
        });
    });
    document.getElementById('toggle-vectors').addEventListener('change', (e) => { params.showVectors = e.target.checked; if (!params.showVectors) hideAllVectors(); });
    const bindSlider = (id, key, labelId, suffix = '', decimals = 2) => {
        document.getElementById(id).addEventListener('input', (e) => {
            params[key] = parseFloat(e.target.value);
            document.getElementById(labelId).textContent = params[key].toFixed(decimals) + suffix;
            syncCodeDynamicNumbers();
        });
    };
    bindSlider('slider-ray', 'rayLength', 'val-ray', '', 2);
    bindSlider('slider-grav', 'wallGravityScale', 'val-grav', '', 2);
    bindSlider('slider-jumpout', 'jumpOut', 'val-jumpout', '', 1);
    bindSlider('slider-jumpup', 'jumpUp', 'val-jumpup', '', 1);
    bindSlider('slider-boost', 'forwardBoost', 'val-boost', '', 1);
    bindSlider('slider-coyote', 'coyoteMax', 'val-coyote', 's', 2);
    bindSlider('slider-maxfov', 'maxFov', 'val-maxfov', '°', 0);

    document.getElementById('btn-reset-params').addEventListener('click', () => {
        Object.assign(params, DEFAULTS);
        ['rayLength:slider-ray:val-ray::2', 'wallGravityScale:slider-grav:val-grav::2', 'jumpOut:slider-jumpout:val-jumpout::1', 'jumpUp:slider-jumpup:val-jumpup::1', 'forwardBoost:slider-boost:val-boost::1', 'coyoteMax:slider-coyote:val-coyote:s:2', 'maxFov:slider-maxfov:val-maxfov:°:0'].forEach(spec => {
            const [k, sId, lId, suf, dec] = spec.split(':');
            document.getElementById(sId).value = params[k];
            document.getElementById(lId).textContent = params[k].toFixed(Number(dec)) + suf;
        });
        syncCodeDynamicNumbers();
    });

    document.getElementById('btn-copy-code').addEventListener('click', () => {
        const raw = STEPS_META[currentMode]?.rawCode || ''; if (!raw) return;
        const ta = document.createElement('textarea'); ta.value = raw; ta.style.cssText = 'position:fixed;opacity:0;'; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); const t = document.getElementById('copy-toast'); t.style.opacity = '1'; setTimeout(() => t.style.opacity = '0', 1400); } catch (_) {}
        document.body.removeChild(ta);
    });

    const canvasEl = document.getElementById('canvas-container');
    canvasEl.addEventListener('mousedown', (e) => { isDragging = true; prevPointer = { x: e.clientX, y: e.clientY }; });
    window.addEventListener('mousemove', (e) => { if (!isDragging || isFirstPerson) return; orbitYaw -= (e.clientX - prevPointer.x) * 0.007; orbitPitch = THREE.MathUtils.clamp(orbitPitch + (e.clientY - prevPointer.y) * 0.007, -0.5, 0.85); prevPointer = { x: e.clientX, y: e.clientY }; });
    window.addEventListener('mouseup', () => { isDragging = false; });
    canvasEl.addEventListener('wheel', (e) => { if (!isFirstPerson) orbitDist = THREE.MathUtils.clamp(orbitDist + e.deltaY * 0.008, 4.5, 18); }, { passive: true });
    window.addEventListener('keydown', (e) => {
        if (e.code === 'KeyW' || e.code === 'ArrowUp') input.fwd = true;
        if (e.code === 'KeyS' || e.code === 'ArrowDown') input.back = true;
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = true;
        if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = true;
        if (e.code === 'Space') { if (currentMode === 'play') e.preventDefault(); if (!input.jumpHeld) input.jumpPressed = true; input.jumpHeld = true; }
        if (e.code === 'KeyV' && currentMode === 'play') { isFirstPerson = !isFirstPerson; updateCamButtonLabel(); }
    });
    window.addEventListener('keyup', (e) => {
        if (e.code === 'KeyW' || e.code === 'ArrowUp') input.fwd = false;
        if (e.code === 'KeyS' || e.code === 'ArrowDown') input.back = false;
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = false;
        if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = false;
        if (e.code === 'Space') input.jumpHeld = false;
    });
    [['touch-left', 'left'], ['touch-fwd', 'fwd'], ['touch-right', 'right']].forEach(([id, prop]) => {
        const el = document.getElementById(id);
        el.addEventListener('touchstart', (e) => { e.preventDefault(); input[prop] = true; }, { passive: false });
        el.addEventListener('touchend', (e) => { e.preventDefault(); input[prop] = false; }, { passive: false });
        el.addEventListener('mousedown', () => { input[prop] = true; });
        el.addEventListener('mouseup', () => { input[prop] = false; });
    });
    document.getElementById('touch-jump').addEventListener('mousedown', () => { input.jumpPressed = true; });
    document.getElementById('touch-jump').addEventListener('touchstart', (e) => { e.preventDefault(); input.jumpPressed = true; }, { passive: false });
    document.getElementById('touch-fpv').addEventListener('click', () => { isFirstPerson = !isFirstPerson; updateCamButtonLabel(); });
    window.addEventListener('resize', () => { camera.aspect = window.innerWidth / Math.max(1, window.innerHeight); camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
}

if (typeof window !== 'undefined') {
    window.WallRunStudio = { params, setMode, initScene, bindUI };
    const boot = () => { initScene(); bindUI(); setMode('1'); requestAnimationFrame(animate); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
}

