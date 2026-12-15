// === [MODULE: 02_wall_mechanics.js] — Steps 1-5 Demos & Playable Wall-Run Sandbox ===

function setMode(mode) {
    currentMode = mode; demoTimer = 0; hideAllVectors();
    document.querySelectorAll('.step-btn').forEach(btn => {
        const active = btn.dataset.mode === mode;
        btn.classList.toggle('active', active && mode !== 'play');
        btn.classList.toggle('play-active', active && mode === 'play');
    });
    const meta = STEPS_META[mode];
    document.getElementById('stage-kicker').textContent = meta.kicker;
    document.getElementById('stage-title').textContent = meta.title;
    const codeCard = document.getElementById('code-card'), playControls = document.getElementById('play-controls-bar'), fovBadge = document.getElementById('stage-fov-badge');
    if (mode === 'play') {
        codeCard.classList.add('hidden'); playControls.classList.remove('hidden'); fovBadge.classList.remove('hidden');
        isFirstPerson = true; updateCamButtonLabel(); initPlayMode();
    } else {
        codeCard.classList.remove('hidden'); playControls.classList.add('hidden');
        document.getElementById('code-content').innerHTML = meta.htmlCode;
        document.getElementById('step-caption').textContent = meta.caption;
        syncCodeDynamicNumbers();
        if (mode === '5') { fovBadge.classList.remove('hidden'); isFirstPerson = true; }
        else { fovBadge.classList.add('hidden'); isFirstPerson = false; }
        updateCamButtonLabel(); initDemoMode(mode);
    }
}

function syncCodeDynamicNumbers() {
    const r = document.getElementById('code-ray'); if (r) r.textContent = params.rayLength.toFixed(2);
    const g = document.getElementById('code-grav'); if (g) g.textContent = params.wallGravityScale.toFixed(2);
    const c = document.getElementById('code-coyote'); if (c) c.textContent = params.coyoteMax.toFixed(2);
    const f = document.getElementById('code-fovdelta'); if (f) f.textContent = Math.round(params.maxFov - params.baseFov);
}

function initDemoMode(mode) {
    startPlatform.visible = false;
    leftWall.visible = (mode !== '4'); coyoteWallLeft.visible = (mode === '4'); rightWall.visible = (mode === '3' || mode === '5');
    if (mode === '1' || mode === '2') { orbitYaw = 0.55; orbitPitch = 0.08; orbitDist = 7.6; }
    else if (mode === '3') { orbitYaw = 0.0; orbitPitch = 0.14; orbitDist = 11.2; }
    else if (mode === '4') { orbitYaw = 0.62; orbitPitch = 0.06; orbitDist = 8.2; }
    player.tilt = 0; player.onWall = false; player.coyoteTimer = 0; currentFov = isFirstPerson ? params.baseFov : 58; currentCamRoll = 0;
    if (mode === '1') { player.pos.set(-1.3, 2.5, 4); player.vel.set(-2.2, 0.8, -8); }
    else if (mode === '2') { player.pos.set(-2.1, 3.0, 5); player.vel.set(-3.2, 0.2, -10); }
    else if (mode === '3') { player.pos.set(-(WALL_HALF_GAP - CAPSULE_RADIUS), 3.0, 0); player.vel.set(0, 0.5, -13); player.lastWallSide = -1; player.wallNormal.set(1, 0, 0); player.onWall = true; }
    else if (mode === '4') { player.pos.set(-(WALL_HALF_GAP - CAPSULE_RADIUS), 3.5, 7.5); player.vel.set(0, 0, -10.5); player.wallNormal.set(1, 0, 0); player.onWall = true; }
    else if (mode === '5') { player.pos.set(-(WALL_HALF_GAP - CAPSULE_RADIUS), 3.2, 0); player.vel.set(0, 0.5, -15); player.lastWallSide = -1; player.wallNormal.set(1, 0, 0); player.onWall = true; }
    resetTrail(player.pos);
}

function initPlayMode() {
    leftWall.visible = true; rightWall.visible = true; coyoteWallLeft.visible = false; startPlatform.visible = true;
    player.pos.set(0, 1.0, 4); player.vel.set(0, 0, -6);
    player.onGround = true; player.onWall = false; player.coyoteTimer = 0; player.tilt = 0;
    currentFov = params.baseFov; currentCamRoll = 0; orbitYaw = 0; orbitPitch = 0.16; orbitDist = 9.5;
    resetTrail(player.pos);
}


function updateStep1(dt) {
    const T = 4.8, prevT = demoTimer; demoTimer = (demoTimer + dt) % T;
    if (demoTimer < prevT) { player.pos.set(-1.3, 2.5, 4); resetTrail(player.pos); }
    const wallX = -(WALL_HALF_GAP - CAPSULE_RADIUS), approach = Math.min(1, demoTimer / 1.55), ease = 1 - Math.pow(1 - approach, 3);
    const x = THREE.MathUtils.lerp(-1.2, wallX, ease), y = 2.4 + Math.sin(approach * Math.PI * 0.7) * 0.9 - Math.max(0, demoTimer - 1.55) * 0.25, z = 5 - demoTimer * 4.2;
    player.pos.set(x, y, z);
    const distToLeft = Math.abs(x - (-WALL_HALF_GAP)), hitLeft = distToLeft <= params.rayLength;
    if (hitLeft && !player.onWall) SoundFX.playHit();
    player.onWall = hitLeft; player.tilt = THREE.MathUtils.lerp(player.tilt, hitLeft ? -0.22 : 0, 8 * dt);
    updateTrail(player.pos, 0.45);
    setVector('ray-left', player.pos, new THREE.Vector3(-1, 0, 0), hitLeft ? distToLeft : params.rayLength, hitLeft ? 0x4ade80 : 0xffffff, hitLeft ? 'HIT!' : 'LEFT', hitLeft ? '#4ade80' : '#ffffff', 1.0, !hitLeft);
    setVector('ray-right', player.pos, new THREE.Vector3(1, 0, 0), params.rayLength, 0xffffff, 'RIGHT', '#ffffff', 0.9, true);
    if (hitLeft) setVector('normal', new THREE.Vector3(-WALL_HALF_GAP + 0.05, player.pos.y, player.pos.z), new THREE.Vector3(1, 0, 0), 1.9, 0x38bdf8, 'NORMAL', '#38bdf8', 1.0, true);
    else hideVector('normal');
}

function updateStep2(dt) {
    const T = 5.4, prevT = demoTimer; demoTimer = (demoTimer + dt) % T;
    if (demoTimer < prevT) resetTrail(player.pos);
    const wallX = -(WALL_HALF_GAP - CAPSULE_RADIUS), x = demoTimer < 0.8 ? THREE.MathUtils.lerp(-2.2, wallX, demoTimer / 0.8) : wallX, z = 6 - demoTimer * 4.4, gT = Math.max(0, demoTimer - 0.8);
    player.pos.set(x, 3.2 - 0.5 * (params.gravity * params.wallGravityScale * 0.28) * gT * gT, z);
    player.tilt = THREE.MathUtils.lerp(player.tilt, demoTimer >= 0.8 ? -0.24 : 0, 8 * dt);
    updateTrail(player.pos, 0.5);
    if (demoTimer >= 0.35 && demoTimer < 2.6) {
        const f = demoTimer < 1.5 ? 1.0 : Math.max(0, 1 - (demoTimer - 1.5) / 0.8);
        setVector('vel-orig', player.pos, new THREE.Vector3(-0.65, 0, -1).normalize(), 2.7, 0xffffff, 'VELOCITY', '#ffffff', Math.max(0.25, f), true);
        setVector('vel-into', player.pos, new THREE.Vector3(-1, 0, 0), 1.5, 0xf43f5e, 'INTO WALL', '#fb7185', f, true);
        setVector('vel-keep', player.pos, new THREE.Vector3(0, 0, -1), 2.5, 0xfacc15, 'KEEP', '#fde047', 1.0, true);
        hideVector('grav');
    } else if (demoTimer >= 2.6) {
        hideVector('vel-orig'); hideVector('vel-into');
        setVector('vel-keep', player.pos, new THREE.Vector3(0, 0, -1), 2.5, 0xfacc15, 'KEEP', '#fde047', 0.95, true);
        setVector('grav', player.pos, new THREE.Vector3(0, -1, 0), 0.8 + params.wallGravityScale * 4.0, 0xc084fc, `GRAVITY × ${params.wallGravityScale.toFixed(2)}`, '#d8b4fe', 1.0, true);
    } else hideAllVectors();
}

function updateStep3(dt) {
    const wallX = WALL_HALF_GAP - CAPSULE_RADIUS; demoTimer += dt;
    if (player.onWall) {
        player.vel.y -= params.gravity * params.wallGravityScale * dt; player.pos.addScaledVector(player.vel, dt);
        player.tilt = THREE.MathUtils.lerp(player.tilt, player.lastWallSide * 0.24, 10 * dt);
        if (demoTimer > 0.35 && demoTimer < 0.95) {
            setVector('j-up', player.pos, new THREE.Vector3(0, 1, 0), 2.2, 0x4ade80, 'UP', '#4ade80', 1.0, true);
            setVector('j-out', player.pos, new THREE.Vector3(-player.lastWallSide, 0, 0), 2.2, 0x38bdf8, 'OUT', '#38bdf8', 1.0, true);
            setVector('j-fwd', player.pos, new THREE.Vector3(0, 0, -1), 1.8, 0xfacc15, 'FORWARD', '#fde047', 1.0, true);
        }
        if (demoTimer >= 0.95) {
            player.vel.set(-player.lastWallSide * params.jumpOut, params.jumpUp * 0.65, -12.5 - params.forwardBoost * 0.35);
            player.onWall = false; demoTimer = 0; SoundFX.playJump();
        }
    } else {
        player.vel.y -= params.gravity * dt; player.pos.addScaledVector(player.vel, dt); player.tilt = THREE.MathUtils.lerp(player.tilt, 0, 8 * dt);
        if (demoTimer > 0.35) { hideVector('j-up'); hideVector('j-out'); hideVector('j-fwd'); }
        if (player.pos.x <= -wallX && player.vel.x < 0) { player.pos.x = -wallX; player.vel.x = 0; player.vel.y = Math.max(player.vel.y * 0.3, 0.5); player.onWall = true; player.lastWallSide = -1; demoTimer = 0; SoundFX.playHit(); }
        else if (player.pos.x >= wallX && player.vel.x > 0) { player.pos.x = wallX; player.vel.x = 0; player.vel.y = Math.max(player.vel.y * 0.3, 0.5); player.onWall = true; player.lastWallSide = 1; demoTimer = 0; SoundFX.playHit(); }
    }
    player.pos.y = THREE.MathUtils.clamp(player.pos.y, 1.2, 7.5);
    if (player.pos.z < -40) { player.pos.z += 40; lastTrailPos.z += 40; trailPositions.forEach(p => p.z += 40); }
    updateTrail(player.pos, 0.5);
}

function updateStep4(dt) {
    const T = 3.8, prevT = demoTimer; demoTimer = (demoTimer + dt) % T;
    if (demoTimer < prevT) {
        player.pos.set(-(WALL_HALF_GAP - CAPSULE_RADIUS), 3.6, 8.0);
        player.vel.set(0, 0, -9.0); player.onWall = true; player.coyoteTimer = params.coyoteMax; player.jumpedInCoyote = false;
        resetTrail(player.pos);
    }
    const wallFound = (player.pos.z > 0.0 && Math.abs(player.pos.x - (-(WALL_HALF_GAP - CAPSULE_RADIUS))) < 0.6);
    if (wallFound) {
        player.coyoteTimer = params.coyoteMax; player.vel.y = -0.35; player.tilt = THREE.MathUtils.lerp(player.tilt, -0.22, 10 * dt);
    } else if (!player.jumpedInCoyote) {
        player.coyoteTimer = Math.max(0, player.coyoteTimer - dt * 0.45);
        player.vel.y -= params.gravity * 0.25 * dt; player.tilt = THREE.MathUtils.lerp(player.tilt, 0, 8 * dt);
        if (player.coyoteTimer <= params.coyoteMax * 0.45 && player.coyoteTimer > 0) {
            player.jumpedInCoyote = true; player.vel.set(params.jumpOut * 0.72, params.jumpUp * 0.72, -9.5); SoundFX.playJump();
        }
    } else {
        player.vel.y -= params.gravity * 0.75 * dt; player.tilt = THREE.MathUtils.lerp(player.tilt, 0.12, 6 * dt);
    }
    player.pos.addScaledVector(player.vel, dt); updateTrail(player.pos, 0.48);

    const hud = document.getElementById('coyote-hud'), lbl = document.getElementById('coyote-label'), fill = document.getElementById('coyote-fill');
    if (!wallFound && demoTimer < 2.9) {
        hud.classList.remove('hidden');
        const proj = player.pos.clone().add(new THREE.Vector3(0, 1.85, 0)).project(camera);
        hud.style.left = `${(proj.x * 0.5 + 0.5) * window.innerWidth}px`; hud.style.top = `${(-proj.y * 0.5 + 0.5) * window.innerHeight}px`;
        fill.style.width = `${Math.max(0, Math.min(100, (player.coyoteTimer / params.coyoteMax) * 100))}%`;
        lbl.textContent = player.jumpedInCoyote ? 'STILL COUNTS!' : 'COYOTE TIME';
        lbl.style.color = player.jumpedInCoyote ? '#34d399' : '#fcd34d';
        fill.style.background = player.jumpedInCoyote ? '#34d399' : '#fbbf24';
    } else hud.classList.add('hidden');
}

function updateStep5(dt) {
    const wallX = WALL_HALF_GAP - CAPSULE_RADIUS; demoTimer += dt;
    const spdCycle = 14 + (Math.sin(demoTimer * 0.55 - Math.PI / 2) * 0.5 + 0.5) * 38;
    if (player.onWall) {
        player.vel.z = -spdCycle; player.vel.y -= params.gravity * params.wallGravityScale * dt; player.pos.addScaledVector(player.vel, dt);
        player.tilt = THREE.MathUtils.lerp(player.tilt, player.lastWallSide * 0.22, 10 * dt);
        stepSoundTimer += dt;
        if (stepSoundTimer > Math.max(0.12, 2.5 / spdCycle)) { stepSoundTimer = 0; SoundFX.playStep(); }
        if (demoTimer % 1.45 < dt * 1.5 && demoTimer > 0.4) {
            player.vel.x = -player.lastWallSide * params.jumpOut * 1.05; player.vel.y = params.jumpUp * 0.55; player.onWall = false; SoundFX.playJump();
        }
    } else {
        player.vel.z = -spdCycle; player.vel.y -= params.gravity * dt; player.pos.addScaledVector(player.vel, dt); player.tilt = THREE.MathUtils.lerp(player.tilt, 0, 8 * dt);
        if (player.pos.x <= -wallX && player.vel.x < 0) { player.pos.x = -wallX; player.vel.x = 0; player.vel.y = 0.4; player.onWall = true; player.lastWallSide = -1; SoundFX.playHit(); }
        else if (player.pos.x >= wallX && player.vel.x > 0) { player.pos.x = wallX; player.vel.x = 0; player.vel.y = 0.4; player.onWall = true; player.lastWallSide = 1; SoundFX.playHit(); }
    }
    player.pos.y = THREE.MathUtils.clamp(player.pos.y, 1.8, 6.2);
    if (player.pos.z < -40) { player.pos.z += 40; lastTrailPos.z += 40; trailPositions.forEach(p => p.z += 40); }
    const spd = Math.hypot(player.vel.x, player.vel.z);
    const fovOut = typeof WallRunEngine !== 'undefined' ? WallRunEngine.computeSpeedFov(spd, currentFov, dt, params.baseFov, params.maxFov) : { fov: currentFov, t: 0 };
    currentFov = fovOut.fov;
    document.getElementById('fov-readout').textContent = Math.round(currentFov);
    document.getElementById('speed-readout').textContent = spd.toFixed(1);
    document.getElementById('speed-vignette').style.opacity = (fovOut.t * 0.85).toFixed(2);
    updateTrail(player.pos, 0.7);
}

function updatePlayMode(dt) {
    const wallX = WALL_HALF_GAP - CAPSULE_RADIUS;
    const accel = player.onGround ? 38 : (player.onWall ? 26 : 18);
    if (input.fwd) player.vel.z -= accel * dt;
    if (input.back) player.vel.z += accel * 0.7 * dt;
    if (input.left) player.vel.x -= accel * 0.85 * dt;
    if (input.right) player.vel.x += accel * 0.85 * dt;
    if (!input.fwd && !input.back) player.vel.z *= Math.pow(0.85, dt);
    player.vel.z = THREE.MathUtils.clamp(player.vel.z, -52, 16);

    const corridorRay = (ox, _oy, oz, dx, _dz, maxD) => {
        if (dx < -0.5 && ox < 0) { const d = Math.abs(ox - (-WALL_HALF_GAP)); if (d <= maxD) return { hit: true, dist: d, nx: 1, nz: 0 }; }
        if (dx > 0.5 && ox > 0) { const d = Math.abs(ox - WALL_HALF_GAP); if (d <= maxD) return { hit: true, dist: d, nx: -1, nz: 0 }; }
        return { hit: false, dist: Infinity, nx: 0, nz: 0 };
    };
    const wr = !player.onGround && typeof WallRunEngine !== 'undefined'
        ? WallRunEngine.detectLateralWall(player.pos, 0, corridorRay, params.rayLength)
        : { wallFound: false, wallNormal: { x: 0, z: 0 }, wallSide: 0 };
    if (wr.wallFound) {
        if (!player.onWall) SoundFX.playHit();
        player.wallNormal.set(wr.wallNormal.x, 0, wr.wallNormal.z);
        player.lastWallNormal.set(wr.wallNormal.x, 0, wr.wallNormal.z);
        player.lastWallSide = wr.wallSide;
    }
    player.onWall = wr.wallFound;
    player.coyoteTimer = typeof WallRunEngine !== 'undefined'
        ? WallRunEngine.stepCoyoteTimer(wr.wallFound, player.coyoteTimer, dt, params.coyoteMax)
        : (wr.wallFound ? params.coyoteMax : Math.max(0, player.coyoteTimer - dt));

    if (wr.wallFound) {
        WallRunEngine?.applyWallRunVelocity(player.vel, wr.wallNormal, dt, params);
        player.tilt = THREE.MathUtils.lerp(player.tilt, player.lastWallSide * 0.24, 10 * dt);
        stepSoundTimer += dt;
        if (stepSoundTimer > 0.16 && Math.abs(player.vel.z) > 6) { stepSoundTimer = 0; SoundFX.playStep(); }
    } else if (!player.onGround) {
        player.vel.y -= params.gravity * dt;
        player.tilt = THREE.MathUtils.lerp(player.tilt, 0, 8 * dt);
    }

    const statusEl = document.getElementById('play-status-text');
    if (input.jumpPressed) {
        if (player.onGround) { player.vel.y = params.jumpUp * 0.95; player.onGround = false; SoundFX.playJump(); }
        else if (player.coyoteTimer > 0) {
            WallRunEngine?.executeWallJump(player.vel, { x: player.lastWallNormal.x, z: player.lastWallNormal.z }, params);
            player.coyoteTimer = 0; player.onWall = false; SoundFX.playJump();
            if (statusEl) statusEl.textContent = wr.wallFound ? 'WALL JUMP! +BOOST' : 'COYOTE WALL JUMP! STILL COUNTS!';
        }
        input.jumpPressed = false;
    }

    player.pos.addScaledVector(player.vel, dt);
    if (player.pos.x < -wallX) { player.pos.x = -wallX; if (player.vel.x < 0) player.vel.x = 0; }
    else if (player.pos.x > wallX) { player.pos.x = wallX; if (player.vel.x > 0) player.vel.x = 0; }
    if (player.pos.z <= 8 && player.pos.z >= -16 && player.pos.y <= 1.0 && player.vel.y <= 0) { player.pos.y = 1.0; player.vel.y = 0; player.onGround = true; }
    else player.onGround = false;

    if (player.pos.y < -12) { initPlayMode(); if (statusEl) statusEl.textContent = 'RESPAWNED — JUMP ONTO A WALL TO GLIDE'; return; }
    if (player.pos.z < -65) { player.pos.z += 40; lastTrailPos.z += 40; trailPositions.forEach(p => p.z += 40); }

    const spd = Math.hypot(player.vel.x, player.vel.z);
    const fovOut = typeof WallRunEngine !== 'undefined' ? WallRunEngine.computeSpeedFov(spd, currentFov, dt, params.baseFov, params.maxFov) : { fov: currentFov, t: 0 };
    currentFov = fovOut.fov;
    document.getElementById('fov-readout').textContent = Math.round(currentFov);
    document.getElementById('speed-readout').textContent = spd.toFixed(1);
    document.getElementById('speed-vignette').style.opacity = (fovOut.t * 0.75).toFixed(2);

    if (statusEl) {
        if (wr.wallFound) statusEl.textContent = `WALL RUNNING (${player.lastWallSide < 0 ? 'LEFT' : 'RIGHT'} WALL) — PRESS SPACE TO JUMP`;
        else if (player.coyoteTimer > 0) statusEl.textContent = `COYOTE TIME ACTIVE (${player.coyoteTimer.toFixed(2)}s)`;
        else if (player.onGround) statusEl.textContent = 'ON PLATFORM — RUN FORWARD & JUMP ONTO A WALL';
    }
    if (!isFirstPerson && params.showVectors) {
        if (wr.wallFound) setVector('play-normal', player.pos, player.wallNormal, 1.8, 0x38bdf8, 'NORMAL', '#38bdf8', 0.9, true);
        else hideVector('play-normal');
    } else hideAllVectors();
    updateTrail(player.pos, 0.55);
}


