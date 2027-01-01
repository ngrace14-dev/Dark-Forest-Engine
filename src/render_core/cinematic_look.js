// The look shared by the Studio and the game: film tone mapping, soft shadows, low ground mist, glow around
// bright things, wet stone, soft contact shade and a gloss on metal.
const CinematicLook = {
    MIST: { height: 7.0, amount: 0.30, from: 14, to: 120 },
    GLOW: { threshold: 0.80, strength: 0.60 },

    // Mist that lies low and thickens with distance. Must run before the first frame builds its shaders.
    installMist(THREE, amount = this.MIST.amount) {
        if (this.misted) return;
        this.misted = true;
        const c = THREE.ShaderChunk, m = this.MIST, f = (n) => n.toFixed(3);
        c.fog_pars_vertex = c.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying float vMistY;');
        c.fog_vertex = c.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\n\tvMistY = dot( viewMatrix[ 1 ].xyz, mvPosition.xyz - viewMatrix[ 3 ].xyz );');
        c.fog_pars_fragment = c.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying float vMistY;');
        c.fog_fragment = c.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
            `float lowMist = ${f(amount)} * exp( - max( vMistY, 0.0 ) / ${f(m.height)} ) * smoothstep( ${f(m.from)}, ${f(m.to)}, vFogDepth );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * 2.2 + vec3( 0.035, 0.032, 0.040 ), lowMist );`);
    },

    film(THREE, renderer, exposure) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = exposure;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    },

    // a small painted sky, only used for reflections on metal and wet stone
    sky(THREE, renderer) {
        const room = new THREE.Scene();
        room.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
            side: THREE.BackSide,
            vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `varying vec3 vAt; void main() {
                vec3 d = normalize(vAt);
                vec3 c = mix(vec3(0.10, 0.08, 0.07), vec3(0.20, 0.30, 0.48), smoothstep(-0.2, 0.7, d.y));
                c += vec3(2.6, 1.6, 0.8) * pow(max(dot(d, normalize(vec3(0.7, 0.45, 0.45))), 0.0), 40.0);
                gl_FragColor = vec4(c, 1.0); }`
        })));
        const maker = new THREE.PMREMGenerator(renderer);
        const texture = maker.fromScene(room, 0.02).texture;
        maker.dispose();
        return texture;
    },

    // armour, blades and other metal catch the sky
    gloss(root, sky) {
        root?.traverse((n) => {
            if (!n.isMesh) return;
            [].concat(n.material).forEach((m) => {
                if (!m?.isMeshStandardMaterial || m.envMap || !(m.metalness > 0.25 || m.metalnessMap)) return;
                m.envMap = sky; m.envMapIntensity = 0.75; m.needsUpdate = true;
            });
        });
    },

    // the soft shade where a body meets the ground
    contactShade(THREE, radius = 0.75) {
        const c = document.createElement('canvas'); c.width = c.height = 64;
        const g = c.getContext('2d'), fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        fade.addColorStop(0, 'rgba(0,0,0,0.62)'); fade.addColorStop(0.55, 'rgba(0,0,0,0.32)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = fade; g.fillRect(0, 0, 64, 64);
        const shade = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2),
            new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false }));
        shade.rotation.x = -Math.PI / 2; shade.renderOrder = 1; shade.userData.noShadowCast = true;
        return shade;
    },

    // Glow: the brightest parts of the finished frame are blurred small and added back over it.
    glow(THREE, renderer, threshold = this.GLOW.threshold, strength = this.GLOW.strength) {
        const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
        const stage = new THREE.Scene(); stage.add(sheet);
        const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({
            uniforms, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
            vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', ...extra
        });
        const bright = pass(`uniform sampler2D frame; varying vec2 vUv; void main() {
            vec3 c = texture2D(frame, vUv).rgb;
            float light = max(c.r, max(c.g, c.b));
            gl_FragColor = vec4(c * smoothstep(${threshold.toFixed(2)}, 1.0, light), 1.0); }`, { frame: { value: null } });
        const blur = pass(`uniform sampler2D frame; uniform vec2 step_; varying vec2 vUv; void main() {
            vec3 c = texture2D(frame, vUv).rgb * 0.227;
            c += (texture2D(frame, vUv + step_ * 1.385).rgb + texture2D(frame, vUv - step_ * 1.385).rgb) * 0.316;
            c += (texture2D(frame, vUv + step_ * 3.231).rgb + texture2D(frame, vUv - step_ * 3.231).rgb) * 0.070;
            gl_FragColor = vec4(c, 1.0); }`, { frame: { value: null }, step_: { value: new THREE.Vector2() } });
        const add = pass(`uniform sampler2D near_, wide; varying vec2 vUv; void main() {
            gl_FragColor = vec4((texture2D(near_, vUv).rgb + texture2D(wide, vUv).rgb) * ${strength.toFixed(2)}, 1.0); }`,
            { near_: { value: null }, wide: { value: null } }, { blending: THREE.AdditiveBlending, transparent: true });
        const size = new THREE.Vector2();
        let frame, targets, width = 0, height = 0;
        const draw = (material, target) => { sheet.material = material; renderer.setRenderTarget(target); renderer.render(stage, flat); };
        const soften = (from, temp, into) => {
            blur.uniforms.frame.value = from.texture; blur.uniforms.step_.value.set(1 / temp.width, 0); draw(blur, temp);
            blur.uniforms.frame.value = temp.texture; blur.uniforms.step_.value.set(0, 1 / temp.height); draw(blur, into);
        };
        return () => {
            if (renderer.getRenderTarget()) return;
            renderer.getDrawingBufferSize(size);
            if (size.x !== width || size.y !== height) {
                width = size.x; height = size.y;
                frame?.dispose(); targets?.forEach((t) => t.dispose());
                frame = new THREE.FramebufferTexture(width, height);
                targets = [4, 4, 4, 10, 10].map((d) => new THREE.WebGLRenderTarget(Math.max(1, width / d | 0), Math.max(1, height / d | 0), { depthBuffer: false }));
            }
            const [bit, temp, near, wideTemp, wide] = targets;
            renderer.copyFramebufferToTexture(frame);
            bright.uniforms.frame.value = frame; draw(bright, bit);
            soften(bit, temp, near);
            soften(near, wideTemp, wide);
            add.uniforms.near_.value = near.texture; add.uniforms.wide.value = wide.texture;
            const clears = renderer.autoClear;
            renderer.autoClear = false;
            draw(add, null);
            renderer.autoClear = clears;
        };
    }
};
if (typeof window !== 'undefined') window.CinematicLook = CinematicLook;
