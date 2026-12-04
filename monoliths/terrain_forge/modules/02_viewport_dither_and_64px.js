// ============================================================================
// Dark Forest 64 // Terrain Forge - Module 02: Viewport, Bayer Dither & 64px Canvas
// ============================================================================
const vpWrap = document.getElementById('viewportWrap');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
vpWrap.appendChild(renderer.domElement);

const INTERNAL_W = 480, INTERNAL_H = 270;
const rt64 = new THREE.WebGLRenderTarget(INTERNAL_W, INTERNAL_H, {
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat, depthBuffer: true
});

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0e1322);
scene.fog = new THREE.FogExp2(0x0e1322, 0.014);

const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.2, 400);
camera.position.set(22, 19, 26);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.0, 0);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.maxDistance = 190; controls.minDistance = 3;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };

const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: rt64.texture }, uResolution: { value: new THREE.Vector2(INTERNAL_W, INTERNAL_H) } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
        uniform sampler2D tDiffuse; uniform vec2 uResolution; varying vec2 vUv;
        float bayer4x4(vec2 p) {
            int x = int(mod(p.x, 4.0)); int y = int(mod(p.y, 4.0)); int idx = y * 4 + x;
            if (idx == 0) return 0.0/16.0;  if (idx == 1) return 8.0/16.0;  if (idx == 2) return 2.0/16.0;  if (idx == 3) return 10.0/16.0;
            if (idx == 4) return 12.0/16.0; if (idx == 5) return 4.0/16.0;  if (idx == 6) return 14.0/16.0; if (idx == 7) return 6.0/16.0;
            if (idx == 8) return 3.0/16.0;  if (idx == 9) return 11.0/16.0; if (idx == 10) return 1.0/16.0; if (idx == 11) return 9.0/16.0;
            if (idx == 12) return 15.0/16.0;if (idx == 13) return 7.0/16.0; if (idx == 14) return 13.0/16.0;return 5.0/16.0;
        }
        void main() {
            vec2 pix = floor(vUv * uResolution); vec2 uv = (pix + 0.5) / uResolution;
            vec3 col = pow(max(texture2D(tDiffuse, uv).rgb, vec3(0.0)), vec3(1.0 / 2.05));
            col = clamp(col + (bayer4x4(pix) - 0.5) * (1.0 / 28.0), 0.0, 1.0);
            col = floor(col * vec3(31.0, 63.0, 31.0) + 0.5) / vec3(31.0, 63.0, 31.0);
            gl_FragColor = vec4(col, 1.0);
        }
    `
});
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));
scene.add(new THREE.HemisphereLight(0xaad0ff, 0x241e33, 1.05));
const sunLight = new THREE.DirectionalLight(0xffe6b8, 1.55); sunLight.position.set(28, 45, 24); scene.add(sunLight);
const gloomRimLight = new THREE.DirectionalLight(0x2cf4e8, 0.45); gloomRimLight.position.set(-28, 18, -22); scene.add(gloomRimLight);

const mapRoot = new THREE.Group(); mapRoot.name = 'oakheart_dark_forest_v1'; scene.add(mapRoot);
const propsGroup = new THREE.Group(); propsGroup.name = 'props_group'; mapRoot.add(propsGroup);
const spawnsGroup = new THREE.Group(); spawnsGroup.name = 'spawns_group'; mapRoot.add(spawnsGroup);
let terrainMesh = null, waterMesh = null, externalMapRoot = null, capitalOverlayGroup = null;

const editorGuidesGroup = new THREE.Group(); scene.add(editorGuidesGroup);
let worldGridHelper = null;

function createSeekerScaleReference() {
    const g = new THREE.Group(); g.name = '__seeker_2u_scale_ref__';
    const cloakMat = new THREE.MeshStandardMaterial({ color: 0x31264a, flatShading: true, roughness: 0.9 });
    const cyanMat = new THREE.MeshBasicMaterial({ color: 0x2cf4e8 }), amberMat = new THREE.MeshBasicMaterial({ color: 0xffbe3c });
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.84, 0.22), cloakMat); legs.position.y = 0.42;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.20, 0.68, 6), cloakMat); torso.position.y = 1.18;
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.48, 6), cloakMat); hood.position.y = 1.76;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.06), cyanMat); eyes.position.set(0, 1.66, 0.14);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.0, 0.04), cyanMat); post.position.set(-0.48, 1.0, 0);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.04, 0.04), amberMat); topBar.position.set(-0.48, 2.0, 0);
    g.add(legs, torso, hood, eyes, post, topBar);
    return g;
}
const seekerScaleRef = createSeekerScaleReference();
editorGuidesGroup.add(seekerScaleRef);

function rebuildWorldGridHelper() {
    if (worldGridHelper) editorGuidesGroup.remove(worldGridHelper);
    worldGridHelper = new THREE.GridHelper(forgeState.worldSize, Math.min(32, forgeState.gridRes), 0x2cf4e8, 0x23273e);
    worldGridHelper.position.y = 0.01;
    editorGuidesGroup.add(worldGridHelper);
}

const brushCursorGroup = new THREE.Group(); brushCursorGroup.visible = false; scene.add(brushCursorGroup);
const BRUSH_RING_SEGMENTS = 40;
const brushRingGeo = new THREE.BufferGeometry();
brushRingGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((BRUSH_RING_SEGMENTS + 1) * 3), 3));
const brushRingLine = new THREE.Line(brushRingGeo, new THREE.LineBasicMaterial({ color: 0x2cf4e8, depthTest: false }));
brushRingLine.renderOrder = 998; brushCursorGroup.add(brushRingLine);
const brushCenterSpike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.75, 4), new THREE.MeshBasicMaterial({ color: 0xffbe3c, depthTest: false }));
brushCenterSpike.rotation.x = Math.PI; brushCenterSpike.renderOrder = 999; brushCursorGroup.add(brushCenterSpike);
const rampLineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
const rampPreviewLine = new THREE.Line(rampLineGeo, new THREE.LineBasicMaterial({ color: 0xffbe3c, depthTest: false }));
rampPreviewLine.renderOrder = 999; rampPreviewLine.visible = false; scene.add(rampPreviewLine);

function syncViewportSize() {
    const rect = vpWrap.getBoundingClientRect();
    const w = Math.max(200, rect.width), h = Math.max(160, rect.height);
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', syncViewportSize);

const paintCanvas = document.getElementById('pixelPaintCanvas');
const paintCtx = paintCanvas.getContext('2d', { willReadFrequently: true });
const pixelTexture = new THREE.CanvasTexture(paintCanvas);
pixelTexture.magFilter = THREE.NearestFilter; pixelTexture.minFilter = THREE.NearestFilter;
pixelTexture.generateMipmaps = false; pixelTexture.colorSpace = THREE.SRGBColorSpace; pixelTexture.flipY = false;
const imgPreviewCanvas = document.getElementById('imgPreview64');
const imgPreviewCtx = imgPreviewCanvas.getContext('2d', { willReadFrequently: true });

function bakeTerrainVertexColorsTo64Canvas() {
    if (!forgeState.vertColors) return;
    const n = forgeState.gridRes + 1, imgData = paintCtx.createImageData(64, 64), d = imgData.data;
    for (let py = 0; py < 64; py++) {
        const gz = Math.min(n - 1, Math.round((py / 63) * (n - 1)));
        for (let px = 0; px < 64; px++) {
            const gx = Math.min(n - 1, Math.round((px / 63) * (n - 1)));
            const vIdx = (gz * n + gx) * 3, o = (py * 64 + px) * 4;
            d[o] = Math.round(Math.min(1, forgeState.vertColors[vIdx]) * 255);
            d[o + 1] = Math.round(Math.min(1, forgeState.vertColors[vIdx + 1]) * 255);
            d[o + 2] = Math.round(Math.min(1, forgeState.vertColors[vIdx + 2]) * 255);
            d[o + 3] = 255;
        }
    }
    paintCtx.putImageData(imgData, 0, 0);
    pixelTexture.needsUpdate = true;
}

let isPainting2D = false;
function paintOn2DCanvas(e) {
    const rect = paintCanvas.getBoundingClientRect();
    const px = Math.floor(((e.clientX - rect.left) / rect.width) * 64), py = Math.floor(((e.clientY - rect.top) / rect.height) * 64);
    const sz = parseInt(document.getElementById('selTexBrushSize').value, 10) || 2, half = Math.floor(sz / 2);
    paintCtx.fillStyle = forgeState.paintHex; paintCtx.fillRect(px - half, py - half, sz, sz); pixelTexture.needsUpdate = true;
}
paintCanvas.addEventListener('mousedown', (e) => { isPainting2D = true; paintOn2DCanvas(e); });
window.addEventListener('mouseup', () => { isPainting2D = false; });
paintCanvas.addEventListener('mousemove', (e) => { if (isPainting2D) paintOn2DCanvas(e); });