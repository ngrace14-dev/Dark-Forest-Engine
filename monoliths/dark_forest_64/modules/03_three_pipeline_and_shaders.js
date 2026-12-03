// ============================================================================
// 5. THREE.JS SCENE, DUAL 64-BIT & 4K ULTRA-HD PIPELINE + BARRIER DOMES
// ============================================================================
const container = document.getElementById('renderContainer');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(1);
container.appendChild(renderer.domElement);

// Dual Framebuffers: 480x270 N64 Target vs. 4K Ultra-HD Target (via src/render_core/renderer_4k.js!)
const rt64 = new THREE.WebGLRenderTarget(INTERNAL_W, INTERNAL_H, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    format: THREE.RGBAFormat,
    depthBuffer: true
});

const uhdDims = UltraHD4KRenderer.compute4KTargetDimensions(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, 1.5);
const rt4K = new THREE.WebGLRenderTarget(uhdDims.width, uhdDims.height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
    depthBuffer: true
});

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x16192b);
scene.fog = new THREE.FogExp2(0x16192b, 0.0085);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.4, 340);

const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postMat = UltraHD4KRenderer.createPostMaterial(rt64.texture, INTERNAL_W, INTERNAL_H);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    if (state.ultraHD) {
        const dims = UltraHD4KRenderer.compute4KTargetDimensions(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, 1.5);
        rt4K.setSize(dims.width, dims.height);
        postMat.uniforms.uResolution.value.set(dims.width, dims.height);
    }
});

const overworldGroup = new THREE.Group();
const quarryGroup = new THREE.Group();
quarryGroup.visible = false;
scene.add(overworldGroup);
scene.add(quarryGroup);

const hemiLight = new THREE.HemisphereLight(0x8fa8d6, 0x242c22, 0.95);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xffdfaa, 1.25);
sunLight.position.set(60, 95, 45);
scene.add(sunLight);
const playerLantern = new THREE.PointLight(0xffb84d, 1.4, 24, 1.6);
scene.add(playerLantern);

function createBarrierDomeMesh(radius, hexColor) {
    const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uFuel: { value: 1.0 }, uColor: { value: new THREE.Color(hexColor) } },
        vertexShader: `
            varying vec3 vNormal; varying vec3 vViewPos; varying vec3 vLocalPos;
            void main() {
                vLocalPos = position;
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vViewPos = -mv.xyz;
                vNormal = normalize(normalMatrix * normal);
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: `
            uniform float uTime; uniform float uFuel; uniform vec3 uColor;
            varying vec3 vNormal; varying vec3 vViewPos; varying vec3 vLocalPos;
            void main() {
                vec3 N = normalize(vNormal); vec3 V = normalize(vViewPos);
                float fresnel = pow(1.0 - abs(dot(N, V)), 2.2);
                float scan = 0.5 + 0.5 * sin(vLocalPos.y * 2.2 - uTime * 3.0);
                float grid = step(0.92, fract(vLocalPos.x * 0.45 + vLocalPos.z * 0.45));
                vec3 tint = uFuel < 0.35 ? vec3(0.95, 0.18, 0.25) : uColor;
                float flicker = uFuel < 0.35 ? (0.55 + 0.45 * sin(uTime * 18.0)) : 1.0;
                float alpha = (fresnel * 0.36 + scan * 0.06 + grid * 0.09) * clamp(uFuel + 0.15, 0.15, 1.0) * flicker;
                gl_FragColor = vec4(tint, alpha);
            }
        `
    });
    return new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat);
}