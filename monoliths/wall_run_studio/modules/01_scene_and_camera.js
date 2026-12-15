// === [MODULE: 01_scene_and_camera.js] — State, SoundFX, Corridor Scene, Capsule & 3D Vectors ===

const DEFAULTS = {
    rayLength: 1.4, gravity: 24.0, wallGravityScale: 0.12,
    jumpOut: 11.5, jumpUp: 10.5, forwardBoost: 4.0, coyoteMax: 0.15,
    baseFov: 90, maxFov: 120, timeScale: 1.0, showVectors: true
};
const params = { ...DEFAULTS };

const STEPS_META = {
    '1': { kicker: 'STEP 1', title: 'FIND THE WALL', caption: 'While in the air, cast a short ray to your left and right. If one hits, save its surface normal — the direction pointing out of the wall.', rawCode: `for side in [right, -right]:\n    var hit = ray(pos, pos + side * 1.4)\n    if hit: normal = hit.normal`, htmlCode: `<span class="tok-kw">for</span> side <span class="tok-kw">in</span> [right, <span class="tok-op">-</span>right]:\n    <span class="tok-kw">var</span> hit <span class="tok-op">=</span> <span class="tok-fn">ray</span>(pos, pos <span class="tok-op">+</span> side <span class="tok-op">*</span> <span class="tok-num" id="code-ray">1.4</span>)\n    <span class="tok-kw">if</span> hit: normal <span class="tok-op">=</span> hit.<span class="tok-prop">normal</span>` },
    '2': { kicker: 'STEP 2', title: 'RUN ON IT', caption: 'Remove the part of your velocity pushing into the wall and keep the rest. Then cut gravity way down so you glide smoothly instead of falling.', rawCode: `velocity -= normal * velocity.dot(normal)\nvelocity.y -= GRAVITY * 0.12 * delta`, htmlCode: `velocity <span class="tok-op">-=</span> normal <span class="tok-op">*</span> velocity.<span class="tok-fn">dot</span>(normal)\nvelocity.<span class="tok-prop">y</span> <span class="tok-op">-=</span> GRAVITY <span class="tok-op">*</span> <span class="tok-num" id="code-grav">0.12</span> <span class="tok-op">*</span> delta` },
    '3': { kicker: 'STEP 3', title: 'WALL JUMP', caption: 'Press jump to launch UP, OUT along the normal, and slightly FORWARD so you preserve momentum. Put two walls side by side to bounce forever.', rawCode: `var along = velocity.slide(normal)\nvelocity = along + along.normalized() * BOOST\nvelocity += normal * JUMP_OUT\nvelocity.y = JUMP_UP`, htmlCode: `<span class="tok-kw">var</span> along <span class="tok-op">=</span> velocity.<span class="tok-fn">slide</span>(normal)\nvelocity <span class="tok-op">=</span> along <span class="tok-op">+</span> along.<span class="tok-fn">normalized</span>() <span class="tok-op">*</span> <span class="tok-num">BOOST</span>\nvelocity <span class="tok-op">+=</span> normal <span class="tok-op">*</span> <span class="tok-num">JUMP_OUT</span>\nvelocity.<span class="tok-prop">y</span> <span class="tok-op">=</span> <span class="tok-num">JUMP_UP</span>` },
    '4': { kicker: 'STEP 4', title: 'COYOTE TIME', caption: 'Leave the edge of a wall and press jump a split second later — it still counts! Nobody consciously notices, but the controls feel dramatically better.', rawCode: `if wall_found: coyote = 0.15\nelse: coyote -= delta\nif jump_pressed and coyote > 0:\n    wall_jump()`, htmlCode: `<span class="tok-kw">if</span> wall_found: coyote <span class="tok-op">=</span> <span class="tok-num" id="code-coyote">0.15</span>\n<span class="tok-kw">else</span>: coyote <span class="tok-op">-=</span> delta\n<span class="tok-kw">if</span> jump_pressed <span class="tok-kw">and</span> coyote <span class="tok-op">&gt;</span> <span class="tok-num">0</span>:\n    <span class="tok-fn">wall_jump</span>()` },
    '5': { kicker: 'FINAL TOUCH', title: 'SPEED FOV', caption: 'The faster you move, the wider the camera FOV gets. Identical physics, yet suddenly it feels blazingly fast.', rawCode: `var t = inverse_lerp(14, 50, speed)\nfov = lerp(fov, 90 + 30 * t, 6 * delta)`, htmlCode: `<span class="tok-kw">var</span> t <span class="tok-op">=</span> <span class="tok-fn">inverse_lerp</span>(<span class="tok-num">14</span>, <span class="tok-num">50</span>, speed)\nfov <span class="tok-op">=</span> <span class="tok-fn">lerp</span>(fov, <span class="tok-num">90</span> <span class="tok-op">+</span> <span class="tok-num" id="code-fovdelta">30</span> <span class="tok-op">*</span> t, <span class="tok-num">6</span> <span class="tok-op">*</span> delta)` },
    'play': { kicker: 'INTERACTIVE SANDBOX', title: 'PLAY & TEST', caption: 'Run along the corridor, jump onto walls, chain wall-jumps, and test Coyote Time & Speed FOV live.', rawCode: '', htmlCode: '' }
};

const SoundFX = {
    ctx: null, enabled: false,
    init() {
        if (!this.ctx && typeof window !== 'undefined') {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    },
    tone(f0, f1, dur, type, vol) {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;
        const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(f0, now); o.frequency.exponentialRampToValueAtTime(f1, now + dur);
        g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        o.connect(g).connect(this.ctx.destination); o.start(now); o.stop(now + dur + 0.01);
    },
    playHit() { this.tone(520, 880, 0.08, 'triangle', 0.08); },
    playJump() { this.tone(190, 480, 0.14, 'sine', 0.14); },
    playStep() { this.tone(140 + Math.random() * 35, 65, 0.04, 'sine', 0.04); }
};


let scene, camera, renderer, capsuleGroup, capsuleMesh, leftWall, rightWall, coyoteWallLeft, startPlatform;
const trailSpheres = [], TRAIL_COUNT = 26, arrowPool = {}, labelPool = {};
let trailPositions = [], lastTrailPos = new THREE.Vector3();
const WALL_HALF_GAP = 4.0, CAPSULE_RADIUS = 0.46, CAPSULE_HEIGHT = 2.0;

let currentMode = '1', isPaused = false, isFirstPerson = false, demoTimer = 0;
let currentFov = 60, currentCamRoll = 0, stepSoundTimer = 0;
let orbitYaw = 0.0, orbitPitch = 0.14, orbitDist = 9.5, isDragging = false, prevPointer = { x: 0, y: 0 };

const player = {
    pos: new THREE.Vector3(0, 3, 0), vel: new THREE.Vector3(0, 0, -14),
    wallNormal: new THREE.Vector3(0, 0, 0), lastWallNormal: new THREE.Vector3(1, 0, 0),
    onWall: false, onGround: false, coyoteTimer: 0, tilt: 0, lastWallSide: 0, jumpedInCoyote: false
};
const input = { fwd: false, back: false, left: false, right: false, jumpPressed: false, jumpHeld: false };

function createGridTexture(baseColor, lineColor, subLineColor) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseColor; ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(255,255,255,0.018)'; ctx.fillRect(0, 0, 256, 256); ctx.fillRect(256, 256, 256, 256);
    ctx.strokeStyle = subLineColor; ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke(); }
    ctx.strokeStyle = lineColor; ctx.lineWidth = 4;
    for (let i = 0; i <= 512; i += 256) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke(); }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
    return tex;
}

function createCapsuleMesh() {
    const group = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.22, roughness: 0.35, metalness: 0.08 });
    const cylLen = CAPSULE_HEIGHT - CAPSULE_RADIUS * 2;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(CAPSULE_RADIUS, CAPSULE_RADIUS, cylLen, 24), mat);
    const topCap = new THREE.Mesh(new THREE.SphereGeometry(CAPSULE_RADIUS, 24, 16), mat); topCap.position.y = cylLen / 2;
    const botCap = new THREE.Mesh(new THREE.SphereGeometry(CAPSULE_RADIUS, 24, 16), mat); botCap.position.y = -cylLen / 2;
    group.add(cyl, topCap, botCap);
    return group;
}

function setLabel(id, worldPos, text, color = '#ffffff', opacity = 1.0) {
    const layer = document.getElementById('labels-layer'); if (!layer) return;
    let el = labelPool[id];
    if (!el) { el = document.createElement('div'); el.className = 'vec-label'; layer.appendChild(el); labelPool[id] = el; }
    const p = worldPos.clone().project(camera);
    if (p.z > 1) { el.style.opacity = '0'; return; }
    el.textContent = text; el.style.color = color;
    el.style.left = `${(p.x * 0.5 + 0.5) * window.innerWidth}px`;
    el.style.top = `${(-p.y * 0.5 + 0.5) * window.innerHeight}px`;
    el.style.opacity = String(opacity);
}
function hideLabel(id) { if (labelPool[id]) labelPool[id].style.opacity = '0'; }
function hideVector(id) { if (arrowPool[id]) arrowPool[id].group.visible = false; hideLabel(id); }
function hideAllVectors() {
    for (const id in arrowPool) arrowPool[id].group.visible = false;

function setVector(id, origin, dir, length, hexColor, labelText = '', labelColor = '#ffffff', opacity = 1.0, showHead = true) {
    if (!params.showVectors || length < 0.05 || opacity <= 0.02) { hideVector(id); return; }
    let arrow = arrowPool[id];
    if (!arrow) {
        const group = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: hexColor, transparent: true, opacity: 1.0, depthTest: false });
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1, 12), mat); shaft.position.y = 0.5;
        const head = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 14), mat); head.position.y = 1.0;
        group.add(shaft, head); group.renderOrder = 999; scene.add(group);
        arrow = { group, shaft, head, mat }; arrowPool[id] = arrow;
    }
    arrow.group.visible = true; arrow.mat.color.setHex(hexColor); arrow.mat.opacity = opacity;
    const normDir = dir.clone().normalize();
    arrow.group.position.copy(origin); arrow.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normDir);
    const headLen = showHead ? Math.min(0.42, length * 0.4) : 0, shaftLen = Math.max(0.01, length - headLen);
    arrow.shaft.scale.set(1, shaftLen, 1); arrow.shaft.position.y = shaftLen / 2;
    arrow.head.visible = showHead; arrow.head.position.y = shaftLen + headLen * 0.5;
    if (labelText) setLabel(id, origin.clone().addScaledVector(normDir, length + 0.35), labelText, labelColor, opacity);
    else hideLabel(id);
}

function initScene() {
    const container = document.getElementById('canvas-container');
    if (!container || typeof THREE === 'undefined') return;
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x090d16); scene.fog = new THREE.FogExp2(0x090d16, 0.017);
    camera = new THREE.PerspectiveCamera(60, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 220);
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xcbd5e1, 0x0f172a, 0.95));
    const dl = new THREE.DirectionalLight(0xffffff, 0.75); dl.position.set(12, 24, 15); scene.add(dl);
    const rl = new THREE.DirectionalLight(0x38bdf8, 0.35); rl.position.set(-10, -5, -10); scene.add(rl);

    const wallTex = createGridTexture('#323f59', '#1d263b', '#263148'); wallTex.repeat.set(36, 6);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.78, metalness: 0.05 });
    const wallGeo = new THREE.BoxGeometry(1.2, 26, 200);
    leftWall = new THREE.Mesh(wallGeo, wallMat); leftWall.position.set(-(WALL_HALF_GAP + 0.6), 4, -60); scene.add(leftWall);
    rightWall = new THREE.Mesh(wallGeo, wallMat); rightWall.position.set(WALL_HALF_GAP + 0.6, 4, -60); scene.add(rightWall);

    const swTex = createGridTexture('#323f59', '#1d263b', '#263148'); swTex.repeat.set(10, 6);
    coyoteWallLeft = new THREE.Mesh(new THREE.BoxGeometry(1.2, 26, 45), new THREE.MeshStandardMaterial({ map: swTex, roughness: 0.78, metalness: 0.05 }));
    coyoteWallLeft.position.set(-(WALL_HALF_GAP + 0.6), 4, 22.5); coyoteWallLeft.visible = false; scene.add(coyoteWallLeft);

    const flTex = createGridTexture('#1e293b', '#0f172a', '#162032'); flTex.repeat.set(2, 6);
    startPlatform = new THREE.Mesh(new THREE.BoxGeometry(WALL_HALF_GAP * 2, 0.6, 24), new THREE.MeshStandardMaterial({ map: flTex, roughness: 0.85 }));
    startPlatform.position.set(0, -0.3, -4); startPlatform.visible = false; scene.add(startPlatform);

    capsuleGroup = new THREE.Group(); capsuleMesh = createCapsuleMesh(); capsuleGroup.add(capsuleMesh); scene.add(capsuleGroup);
    const dotGeo = new THREE.SphereGeometry(0.14, 12, 12);
    for (let i = 0; i < TRAIL_COUNT; i++) {
        const t = i / (TRAIL_COUNT - 1);
        const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: (1 - t) * 0.92 }));
        dot.scale.setScalar(1.0 - t * 0.65); dot.visible = false; scene.add(dot); trailSpheres.push(dot);
    }
}

function resetTrail(pos) { trailPositions = []; lastTrailPos.copy(pos); trailSpheres.forEach(s => s.visible = false); }
function updateTrail(pos, minSpacing = 0.55) {
    if (pos.distanceTo(lastTrailPos) >= minSpacing) { trailPositions.unshift(pos.clone()); if (trailPositions.length > TRAIL_COUNT) trailPositions.pop(); lastTrailPos.copy(pos); }
    for (let i = 0; i < TRAIL_COUNT; i++) {
        if (i < trailPositions.length) { trailSpheres[i].position.copy(trailPositions[i]); trailSpheres[i].visible = !isFirstPerson; }
        else trailSpheres[i].visible = false;
    }
}

    for (const id in labelPool) labelPool[id].style.opacity = '0';
    document.getElementById('coyote-hud')?.classList.add('hidden');
}
