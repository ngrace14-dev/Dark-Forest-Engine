// ============================================================================
// Dark Forest 64 // Rig Forge - Module 02: Viewport, Dual-Quality Pipeline & 64x64 Atlas
// ============================================================================
const viewportWrap = document.getElementById('viewportWrap');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewportWrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0e18);
scene.fog = new THREE.Fog(0x0b0e18, 9, 26);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
camera.position.set(2.3, 1.8, 3.6);

const orbit = new OrbitControls(camera, renderer.domElement);
orbit.target.set(0, 1.0, 0);
orbit.enableDamping = true;
orbit.dampingFactor = 0.08;
orbit.update();

scene.add(new THREE.HemisphereLight(0x8bb0e8, 0x1a1524, 1.35));
const keyLight = new THREE.DirectionalLight(0xffeed4, 2.3);
keyLight.position.set(4, 7, 4);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(512, 512);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x2cf4e8, 1.25);
rimLight.position.set(-4, 3, -3);
scene.add(rimLight);

// Studio Pedestal & Reference Scale Guides
const studioGrid = new THREE.GridHelper(10, 20, 0x2cf4e8, 0x1d2033);
scene.add(studioGrid);
const groundDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.25, 0.05, 16),
    new THREE.MeshStandardMaterial({ color: 0x141826, roughness: 0.9, flatShading: true })
);
groundDisc.position.y = -0.025;
groundDisc.receiveShadow = true;
scene.add(groundDisc);

const pivotCross = new THREE.AxesHelper(0.45);
pivotCross.position.set(0, 0.005, 0);
scene.add(pivotCross);

const heightBar = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.1, 2.0, 1.1)),
    new THREE.LineBasicMaterial({ color: 0x2cf4e8, transparent: true, opacity: 0.28 })
);
heightBar.position.y = 1.0;
scene.add(heightBar);

// Dual-Quality Post Pipeline (480x270 Bayer Dither vs 4K UHD Supersampled ACES)
const N64_W = 480, N64_H = 270;
const rtLow = new THREE.WebGLRenderTarget(N64_W, N64_H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat });
const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: rtLow.texture }, uTexSize: { value: new THREE.Vector2(N64_W, N64_H) }, uDither: { value: 1.0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
        uniform sampler2D tDiffuse; uniform vec2 uTexSize; uniform float uDither; varying vec2 vUv;
        float bayer4(vec2 p){
            int x = int(mod(p.x, 4.0)); int y = int(mod(p.y, 4.0));
            int i = y * 4 + x;
            if(i==0) return 0.0/16.0; if(i==1) return 8.0/16.0; if(i==2) return 2.0/16.0; if(i==3) return 10.0/16.0;
            if(i==4) return 12.0/16.0; if(i==5) return 4.0/16.0; if(i==6) return 14.0/16.0; if(i==7) return 6.0/16.0;
            if(i==8) return 3.0/16.0; if(i==9) return 11.0/16.0; if(i==10) return 1.0/16.0; if(i==11) return 9.0/16.0;
            if(i==12) return 15.0/16.0; if(i==13) return 7.0/16.0; if(i==14) return 13.0/16.0; return 5.0/16.0;
        }
        void main(){
            vec4 c = texture2D(tDiffuse, vUv);
            if (uDither > 0.5) {
                float d = (bayer4(floor(vUv * uTexSize)) - 0.5) * (1.0 / 26.0);
                c.rgb = clamp(floor((c.rgb + d) * 31.0 + 0.5) / 31.0, 0.0, 1.0);
            }
            gl_FragColor = c;
        }
    `,
    depthTest: false, depthWrite: false
});
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

// 64x64 NearestFilter UV Pixel Atlas
const paintCanvas = document.getElementById('pixelPaintCanvas');
const paintCtx = paintCanvas.getContext('2d');
paintCtx.imageSmoothingEnabled = false;
const atlasTexture = new THREE.CanvasTexture(paintCanvas);
atlasTexture.magFilter = THREE.NearestFilter;
atlasTexture.minFilter = THREE.NearestFilter;
atlasTexture.generateMipmaps = false;
atlasTexture.colorSpace = THREE.SRGBColorSpace;

const hexCss = (num) => '#' + (num & 0xffffff).toString(16).padStart(6, '0');
function regenPixelAtlas() {
    const c = forgeState.colors;
    const fillQ = (x, y, hex) => { paintCtx.fillStyle = hexCss(hex); paintCtx.fillRect(x, y, 32, 32); };
    fillQ(0, 0, c.primary);
    fillQ(32, 0, c.skin);
    fillQ(0, 32, c.secondary);
    fillQ(32, 32, c.secondary);
    paintCtx.fillStyle = hexCss(c.trim);
    paintCtx.fillRect(0, 26, 32, 4);
    paintCtx.fillRect(14, 4, 4, 18);
    paintCtx.fillStyle = hexCss(c.primary);
    paintCtx.fillRect(32, 0, 32, 16);
    paintCtx.fillStyle = hexCss(c.eyes);
    paintCtx.fillRect(40, 18, 5, 3);
    paintCtx.fillRect(51, 18, 5, 3);
    paintCtx.fillStyle = hexCss(c.trim);
    paintCtx.fillRect(0, 56, 64, 4);
    atlasTexture.needsUpdate = true;
}
regenPixelAtlas();
