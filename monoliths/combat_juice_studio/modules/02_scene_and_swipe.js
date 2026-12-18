// === [MODULE: 02_scene_and_swipe.js] — Three.js Arena, Capsules, Weapons & 5-Step Slash x Mask ===

const container = document.getElementById('canvas-container');
const animeCanvas = document.getElementById('anime-overlay');
const animeCtx = animeCanvas.getContext('2d');
const hudOverlay = document.getElementById('hud-overlay');

const scene = new THREE.Scene();
const DEFAULT_BG = new THREE.Color(0x0b0f19);
scene.background = DEFAULT_BG.clone();
scene.fog = new THREE.FogExp2(0x0b0f19, 0.032);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 120);
const camOrbit = { theta: 0.58, phi: 0.88, radius: 11.8, dragging: false, lastX: 0, lastY: 0 };
const camTarget = new THREE.Vector3(0.4, 0.9, 0);
let baseFov = 44, currentFovOffset = 0;

const renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.05);
dirLight.position.set(6, 12, 8); dirLight.castShadow = true; dirLight.shadow.mapSize.set(1024, 1024);
scene.add(dirLight);

const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9, metalness: 0.1 }));
floorMesh.rotation.x = -Math.PI / 2; floorMesh.receiveShadow = true; scene.add(floorMesh);
const gridHelper = new THREE.GridHelper(28, 28, 0x334155, 0x1e293b); gridHelper.position.y = 0.01; scene.add(gridHelper);

const WALL_X = 4.35;
const wallGroup = new THREE.Group();
const wallLine = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.12, 2.7, 3.6)), new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 }));
wallLine.position.set(WALL_X, 1.35, 0);
const subGrid = new THREE.GridHelper(3.2, 6, 0x38bdf8, 0x1e3a5f); subGrid.rotation.z = Math.PI / 2; subGrid.position.set(WALL_X, 1.35, 0);
wallGroup.add(wallLine, subGrid); scene.add(wallGroup);

function buildPrimitiveCapsule(hexColor, radius = 0.44, cylHeight = 0.78) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: hexColor, roughness: 0.34, metalness: 0.08, emissive: 0x000000 });
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, cylHeight, 24), mat); cyl.position.y = radius + cylHeight / 2; cyl.castShadow = true; cyl.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), mat); top.position.y = radius + cylHeight; top.castShadow = true;
    const bot = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), mat); bot.position.y = radius; bot.castShadow = true;
    group.add(cyl, top, bot);
    group.userData.mat = mat; group.userData.baseColor = new THREE.Color(hexColor);
    return group;
}

const player = { group: buildPrimitiveCapsule(0xf97316, 0.44, 0.78), vel: new THREE.Vector3(), facing: 0, attacking: false, attackTimer: 0, attackDuration: 0.32, swingDir: 1, hitRegistered: false, cooldown: 0, gunKick: 0 };
player.group.position.set(-1.6, 0, 0); scene.add(player.group);
const planarShadows = (typeof PlanarShadowVfx !== 'undefined') ? PlanarShadowVfx.createPlanarShadowManager(THREE, scene, { sampleHeight: () => 0, opacity: 0.44 }) : null;
if (planarShadows) {
    planarShadows.setLightFromDirectionalLight(dirLight);
    planarShadows.setBypassShadowMaps(renderer, dirLight, true);
    planarShadows.registerActor('cjs_player', player.group, { getFloorOrigin: () => ({ x: player.group.position.x, y: 0, z: player.group.position.z }) });
}
const groundEffectSub = (typeof GroundEffectEngine !== 'undefined') ? GroundEffectEngine.createGroundEffectSubsystem({ cellSize: 0.6, gridWidth: 64, gridHeight: 64 }) : null;
const groundEffectVfx = (groundEffectSub && typeof GroundEffectVfx !== 'undefined') ? GroundEffectVfx.createGroundEffectRenderer(THREE, scene, groundEffectSub, { texSize: 256, sampleHeight: () => 0 }) : null;
if (groundEffectSub) groundEffectSub.registerTracker('cjs_player', { getPosition: () => player.group.position });
const smBudget = (typeof SmallMagicPerf !== 'undefined') ? SmallMagicPerf.createFrameBudget({ initialGrade: 'high', auto: true }) : null;
const smallMagic = (typeof SmallMagicVfx !== 'undefined') ? SmallMagicVfx.createSmallMagicSpells(THREE, scene, {
    sampleHeight: () => 0,
    groundEffectSub,
    onShake: (s) => { if (typeof screenShake === 'number') screenShake = Math.max(screenShake, s * 0.45); }
}) : null;
const weaponPivot = new THREE.Group(); weaponPivot.position.set(0, 0.9, 0); player.group.add(weaponPivot);
const weaponSharedMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.7 });
const swordGroup = new THREE.Group();
const sHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 12), new THREE.MeshStandardMaterial({ color: 0x475569 })); sHilt.rotation.z = Math.PI / 2; sHilt.position.set(0.62, 0, 0);
const sGuard = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.36), new THREE.MeshStandardMaterial({ color: 0xf59e0b })); sGuard.position.set(0.76, 0, 0);
const sBlade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.17), weaponSharedMat); sBlade.position.set(1.36, 0, 0);
swordGroup.add(sHilt, sGuard, sBlade);
const hammerGroup = new THREE.Group();
const hShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 12), new THREE.MeshStandardMaterial({ color: 0x78350f })); hShaft.rotation.z = Math.PI / 2; hShaft.position.set(0.95, 0, 0);
const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.48, 0.78), weaponSharedMat); hHead.position.set(1.62, 0, 0);
hammerGroup.add(hShaft, hHead); hammerGroup.visible = false;
const spearGroup = new THREE.Group();
const spShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 12), new THREE.MeshStandardMaterial({ color: 0x92400e })); spShaft.rotation.z = Math.PI / 2; spShaft.position.set(1.1, 0, 0);
const spHead = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.48, 8), weaponSharedMat); spHead.rotation.z = -Math.PI / 2; spHead.position.set(2.18, 0, 0);
spearGroup.add(spShaft, spHead); spearGroup.visible = false;
const gunGroup = new THREE.Group();
const gBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.16), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 })); gBody.position.set(0.68, 0, 0.22);
const gBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.55, 12), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.2 })); gBarrel.rotation.z = Math.PI / 2; gBarrel.position.set(1.08, 0.03, 0.22);
const muzzleFlashMesh = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.52, 7), new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending }));
muzzleFlashMesh.rotation.z = -Math.PI / 2; muzzleFlashMesh.position.set(1.48, 0.03, 0.22);
const muzzleLight = new THREE.PointLight(0xfbbf24, 0, 6); muzzleLight.position.set(1.45, 0.1, 0.22);
gunGroup.add(gBody, gBarrel, muzzleFlashMesh, muzzleLight); gunGroup.visible = false;
const magicHandGroup = new THREE.Group(); magicHandGroup.position.set(0.78, 0.08, 0);
const chargeCoreInner = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
const chargeCoreOuter = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending }));
const swirlRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 28, Math.PI * 1.25), new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }));
const swirlRing2 = swirlRing1.clone(); swirlRing2.rotation.x = Math.PI / 2;
magicHandGroup.add(chargeCoreInner, chargeCoreOuter, swirlRing1, swirlRing2); magicHandGroup.visible = false;
const weaponModels = { sword: swordGroup, hammer: hammerGroup, spear: spearGroup, gun: gunGroup };
weaponPivot.add(swordGroup, hammerGroup, spearGroup, gunGroup, magicHandGroup);
const SWIPE_PALETTES = {
    gold:    { core: new THREE.Color(0xffffff), mid: new THREE.Color(0xfbbf24), edge: new THREE.Color(0xea580c) },
    cyan:    { core: new THREE.Color(0xffffff), mid: new THREE.Color(0x38bdf8), edge: new THREE.Color(0x1d4ed8) },
    crimson: { core: new THREE.Color(0xffe4e6), mid: new THREE.Color(0xf43f5e), edge: new THREE.Color(0x881337) },
    violet:  { core: new THREE.Color(0xf5f3ff), mid: new THREE.Color(0xc084fc), edge: new THREE.Color(0x581c87) },
    white:   { core: new THREE.Color(0xffffff), mid: new THREE.Color(0xe2e8f0), edge: new THREE.Color(0x64748b) }
};

function createUVCheckerTexture() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const ctx = c.getContext('2d');
    for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { ctx.fillStyle = (x + y) % 2 === 0 ? '#e2e8f0' : '#475569'; ctx.fillRect(x * 16, y * 16, 16, 16); }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; return tex;
}

const slashSourceCanvas = document.createElement('canvas'); slashSourceCanvas.width = 256; slashSourceCanvas.height = 128;
function buildSeamlessSlashTexture() {
    const ctx = slashSourceCanvas.getContext('2d'), w = 256, h = 128;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    const rimGrad = ctx.createLinearGradient(0, 2, 0, 26);
    rimGrad.addColorStop(0.0, 'rgba(255,255,255,0.2)'); rimGrad.addColorStop(0.35, 'rgba(255,255,255,1.0)'); rimGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = rimGrad; ctx.fillRect(0, 2, w, 24);
    const streaks = [
        { x: 18, y: 22, len: 145, th: 5.5, a: 0.95 }, { x: 120, y: 28, len: 160, th: 4.5, a: 0.88 },
        { x: 60, y: 38, len: 130, th: 4.0, a: 0.82 }, { x: 190, y: 44, len: 150, th: 5.0, a: 0.90 },
        { x: 15, y: 54, len: 115, th: 3.5, a: 0.72 }, { x: 140, y: 60, len: 135, th: 4.2, a: 0.78 },
        { x: 80, y: 72, len: 125, th: 3.2, a: 0.65 }, { x: 205, y: 78, len: 110, th: 3.8, a: 0.68 },
        { x: 35, y: 90, len: 120, th: 2.8, a: 0.52 }, { x: 155, y: 98, len: 105, th: 2.5, a: 0.45 }
    ];
    for (const s of streaks) for (const off of [-w, 0, w]) {
        const sx = s.x + off; ctx.beginPath(); ctx.moveTo(sx, s.y);
        ctx.quadraticCurveTo(sx + s.len * 0.45, s.y - s.th, sx + s.len, s.y);
        ctx.quadraticCurveTo(sx + s.len * 0.45, s.y + s.th, sx, s.y);
        ctx.closePath(); ctx.fillStyle = `rgba(255,255,255,${s.a})`; ctx.fill();
    }
    const tex = new THREE.CanvasTexture(slashSourceCanvas); tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; return tex;
}

const uvCheckerTex = createUVCheckerTexture(), slashStreakTex = buildSeamlessSlashTexture();
function updateSwipe2DPreview(panVal = 0.75) {
    const sC = document.getElementById('preview-slash-tex'), mC = document.getElementById('preview-pan-mask');
    if (sC) { const sCtx = sC.getContext('2d'); sCtx.fillStyle = '#090d16'; sCtx.fillRect(0, 0, sC.width, sC.height); sCtx.drawImage(slashSourceCanvas, 0, 0, sC.width, sC.height); }
    if (mC) {
        const mCtx = mC.getContext('2d'), w = mC.width, h = mC.height;
        mCtx.fillStyle = '#05070c'; mCtx.fillRect(0, 0, w, h);
        const headX = Math.min(1.35, Math.max(0.1, panVal)) * w, tailX = headX - w * 0.75;
        const grad = mCtx.createLinearGradient(tailX, 0, headX, 0);
        grad.addColorStop(0.0, 'rgba(0,0,0,0)'); grad.addColorStop(0.65, 'rgba(255,255,255,0.65)'); grad.addColorStop(0.95, 'rgba(255,255,255,1.0)'); grad.addColorStop(1.0, 'rgba(0,0,0,0)');
        mCtx.fillStyle = grad; mCtx.fillRect(0, 0, w, h);
    }
}
const swipeRoot = new THREE.Group(); swipeRoot.position.set(0, 0.9, 0); player.group.add(swipeRoot);
const SWIPE_ARC_SEGS = 36, SWIPE_RAD_SEGS = 6, swipeVertCount = (SWIPE_ARC_SEGS + 1) * (SWIPE_RAD_SEGS + 1);
const swipePosArr = new Float32Array(swipeVertCount * 3), swipeUvArr = new Float32Array(swipeVertCount * 2), swipeIndices = [];
for (let i = 0; i <= SWIPE_ARC_SEGS; i++) for (let j = 0; j <= SWIPE_RAD_SEGS; j++) { const idx = (i * (SWIPE_RAD_SEGS + 1) + j) * 2; swipeUvArr[idx] = i / SWIPE_ARC_SEGS; swipeUvArr[idx + 1] = j / SWIPE_RAD_SEGS; }
for (let i = 0; i < SWIPE_ARC_SEGS; i++) for (let j = 0; j < SWIPE_RAD_SEGS; j++) { const a = i * (SWIPE_RAD_SEGS + 1) + j, b = (i + 1) * (SWIPE_RAD_SEGS + 1) + j, c = a + 1, d = b + 1; swipeIndices.push(a, b, c, c, b, d); }
const swipeGeo = new THREE.BufferGeometry(); swipeGeo.setAttribute('position', new THREE.BufferAttribute(swipePosArr, 3)); swipeGeo.setAttribute('uv', new THREE.BufferAttribute(swipeUvArr, 2)); swipeGeo.setIndex(swipeIndices);
const swipeUniforms = {
    uSlashTex: { value: slashStreakTex }, uCheckerTex: { value: uvCheckerTex }, uStep4Fade: { value: 1.0 }, uStep5Slash: { value: 1.0 },
    uTileRepeat: { value: 2.2 }, uPan: { value: 0.8 }, uLingerFade: { value: 1.0 },
    uColorCore: { value: SWIPE_PALETTES.gold.core.clone() }, uColorMid: { value: SWIPE_PALETTES.gold.mid.clone() }, uColorEdge: { value: SWIPE_PALETTES.gold.edge.clone() }
};
const swipeShaderMat = new THREE.ShaderMaterial({
    uniforms: swipeUniforms,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
        uniform sampler2D uSlashTex; uniform sampler2D uCheckerTex; uniform float uStep4Fade; uniform float uStep5Slash; uniform float uTileRepeat; uniform float uPan; uniform float uLingerFade;
        uniform vec3 uColorCore; uniform vec3 uColorMid; uniform vec3 uColorEdge; varying vec2 vUv;
        void main(){
            if(uStep4Fade<0.5 && uStep5Slash<0.5){ vec4 chk=texture2D(uCheckerTex, vec2(vUv.x*3.0, vUv.y*1.5)); gl_FragColor=vec4(chk.rgb, 0.94*uLingerFade); return; }
            float tailMask=uStep4Fade>0.5 ? smoothstep(0.0,0.78,vUv.x)*(0.22+0.78*smoothstep(0.0,0.2,vUv.y)) : 1.0;
            if(uStep5Slash<0.5){ float rim=0.84+0.16*smoothstep(0.7,1.0,vUv.y); gl_FragColor=vec4(vec3(rim), tailMask*uLingerFade*0.92); return; }
            vec2 tiledUv=vec2(vUv.x*uTileRepeat - uPan*0.85, vUv.y);
            float slashTex=texture2D(uSlashTex, tiledUv).r; float outerRim=smoothstep(0.78,0.98,vUv.y); float innerSoft=smoothstep(0.0,0.16,vUv.y);
            float streaks=max(slashTex, outerRim*0.96)*innerSoft;
            float maskWindow=smoothstep(uPan-0.92,uPan-0.06,vUv.x)*(1.0-smoothstep(0.97,1.005,vUv.x));
            float energy=streaks*maskWindow*tailMask;
            vec3 col=mix(uColorEdge, uColorMid, smoothstep(0.10,0.52,energy)); col=mix(col, uColorCore, smoothstep(0.48,0.86,energy+outerRim*0.24));
            float alpha=clamp(energy*1.5,0.0,1.0)*uLingerFade; if(alpha<0.01) discard; gl_FragColor=vec4(col, alpha);
        }`,
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
});
const swipeMesh = new THREE.Mesh(swipeGeo, swipeShaderMat); swipeMesh.frustumCulled = false; swipeMesh.visible = false; swipeRoot.add(swipeMesh);
const swipeGuideGroup = new THREE.Group(); swipeRoot.add(swipeGuideGroup);
const tipLineGeo = new THREE.BufferGeometry(); tipLineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SWIPE_ARC_SEGS + 1) * 3), 3));
const tipLineMat = new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95 });
const swipeTipLine = new THREE.Line(tipLineGeo, tipLineMat); swipeGuideGroup.add(swipeTipLine);
const arcLineGeo = new THREE.BufferGeometry(); arcLineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(((SWIPE_ARC_SEGS + 1) + 2) * 3), 3));
const arcLineMat = new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 });
const swipeInnerArcLine = new THREE.Line(arcLineGeo, arcLineMat); swipeGuideGroup.add(swipeInnerArcLine);
const dotGeo = new THREE.SphereGeometry(0.052, 10, 10), dotMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
const tipGuideDots = Array.from({ length: 8 }, () => { const d = new THREE.Mesh(dotGeo, dotMat); swipeGuideGroup.add(d); return d; });
const innerGuideDots = Array.from({ length: 6 }, () => { const d = new THREE.Mesh(dotGeo, dotMat); swipeGuideGroup.add(d); return d; });
swipeGuideGroup.visible = false;

const swipeAnim = { active: false, timer: 0, swingDur: 0.24, lingerDur: 0.16, startAng: 1.62, endAng: -1.62, currAng: 0, swingDir: 1 };
function computeSwipeRadii(u, reach) {
    const rOuter = (1.96 + 0.08 * Math.sin(u * Math.PI)) * reach;
    if (!state.swipe.s2) return { rInner: Math.max(0.2, rOuter - 0.09 * reach), rOuter };
    const crescent = 0.22 + 0.78 * Math.pow(Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5), 0.55);
    return { rInner: Math.max(0.36 * reach, rOuter - (1.48 * state.swipe.arcWidth) * crescent * reach), rOuter };
}
function updateSwordSwipeVFX(dt) {
    if (!swipeAnim.active || state.ability !== 'sword') { swipeMesh.visible = false; swipeGuideGroup.visible = false; return; }
    swipeAnim.timer += dt;
    if (swipeAnim.timer >= swipeAnim.swingDur + swipeAnim.lingerDur) { swipeAnim.active = false; swipeMesh.visible = false; swipeGuideGroup.visible = false; updateSwipe2DPreview(0.75); return; }
    const anyStep = state.swipe.s1 || state.swipe.s2 || state.swipe.s3 || state.swipe.s4 || state.swipe.s5;
    if (!anyStep) { swipeMesh.visible = false; swipeGuideGroup.visible = false; return; }
    const inSwing = swipeAnim.timer <= swipeAnim.swingDur;
    const tSwing = inSwing ? (swipeAnim.timer / swipeAnim.swingDur) : 1.0;
    const tLinger = inSwing ? 0.0 : ((swipeAnim.timer - swipeAnim.swingDur) / swipeAnim.lingerDur);
    const ease = 1 - Math.pow(1 - tSwing, 3.2), currAng = swipeAnim.startAng + (swipeAnim.endAng - swipeAnim.startAng) * ease;
    swipeAnim.currAng = currAng;
    const reach = state.params.reach; swipeRoot.rotation.x = 0.14 * swipeAnim.swingDir;
    const tipArr = tipLineGeo.attributes.position.array, arcArr = arcLineGeo.attributes.position.array;
    let vPtr = 0;
    for (let i = 0; i <= SWIPE_ARC_SEGS; i++) {
        const u = i / SWIPE_ARC_SEGS, ang = swipeAnim.startAng + (currAng - swipeAnim.startAng) * u, cosA = Math.cos(ang), sinA = Math.sin(ang);
        const { rInner, rOuter } = computeSwipeRadii(u, reach);
        const ox = rOuter * cosA, oz = -rOuter * sinA, ix = rInner * cosA, iz = -rInner * sinA;
        tipArr[i * 3] = ox; tipArr[i * 3 + 1] = 0.01; tipArr[i * 3 + 2] = oz;
        arcArr[(i + 1) * 3] = ix; arcArr[(i + 1) * 3 + 1] = 0.01; arcArr[(i + 1) * 3 + 2] = iz;
        if (i === 0) { arcArr[0] = ox; arcArr[1] = 0.01; arcArr[2] = oz; }
        if (i === SWIPE_ARC_SEGS) { const li = (SWIPE_ARC_SEGS + 2) * 3; arcArr[li] = ox; arcArr[li + 1] = 0.01; arcArr[li + 2] = oz; }
        for (let j = 0; j <= SWIPE_RAD_SEGS; j++) { const r = rInner + (rOuter - rInner) * (j / SWIPE_RAD_SEGS); swipePosArr[vPtr++] = r * cosA; swipePosArr[vPtr++] = 0; swipePosArr[vPtr++] = -r * sinA; }
    }
    swipeGeo.attributes.position.needsUpdate = true; tipLineGeo.attributes.position.needsUpdate = true; arcLineGeo.attributes.position.needsUpdate = true;
    for (let d = 0; d < tipGuideDots.length; d++) { const idx = Math.round((d / (tipGuideDots.length - 1)) * SWIPE_ARC_SEGS) * 3; tipGuideDots[d].position.set(tipArr[idx], 0.015, tipArr[idx + 2]); }
    for (let d = 0; d < innerGuideDots.length; d++) { const idx = (1 + Math.round((d / (innerGuideDots.length - 1)) * SWIPE_ARC_SEGS)) * 3; innerGuideDots[d].position.set(arcArr[idx], 0.015, arcArr[idx + 2]); }
    const targetBlend = state.swipe.s5 ? THREE.AdditiveBlending : THREE.NormalBlending;
    if (swipeShaderMat.blending !== targetBlend) { swipeShaderMat.blending = targetBlend; swipeShaderMat.needsUpdate = true; }
    const panProgress = inSwing ? (0.28 + 0.72 * ease) : (1.0 + tLinger * 0.92), lingerAlpha = inSwing ? 1.0 : (1.0 - tLinger);
    const pal = SWIPE_PALETTES[state.swipe.palette] || SWIPE_PALETTES.gold;
    swipeUniforms.uStep4Fade.value = state.swipe.s4 ? 1.0 : 0.0; swipeUniforms.uStep5Slash.value = state.swipe.s5 ? 1.0 : 0.0;
    swipeUniforms.uTileRepeat.value = state.swipe.tileRepeat; swipeUniforms.uPan.value = panProgress;
    swipeUniforms.uLingerFade.value = state.swipe.s5 ? Math.max(0.0, 1.0 - tLinger * 0.65) : lingerAlpha;
    swipeUniforms.uColorCore.value.copy(pal.core); swipeUniforms.uColorMid.value.copy(pal.mid); swipeUniforms.uColorEdge.value.copy(pal.edge);
    swipeMesh.visible = state.swipe.s1 && state.swipe.s3;
    const showGuidesNow = (!state.swipe.s3 && (state.swipe.s1 || state.swipe.s2)) || state.swipe.showGuides;
    swipeGuideGroup.visible = showGuidesNow;
    if (showGuidesNow) {
        swipeTipLine.visible = state.swipe.s1; tipGuideDots.forEach(dot => { dot.visible = state.swipe.s1; });
        swipeInnerArcLine.visible = state.swipe.s2; innerGuideDots.forEach(dot => { dot.visible = state.swipe.s2; });
        tipLineMat.opacity = 0.95 * lingerAlpha; arcLineMat.opacity = 0.85 * lingerAlpha;
    }
    updateSwipe2DPreview(panProgress);
}
