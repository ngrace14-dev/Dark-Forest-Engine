// Light, flash and camera. The lights are made once and only ever dimmed, so a cast never rebuilds a shader; when all are
// busy the dimmest is taken. Each kind of light has its own rhythm.
const FXStage = {
    lights: [], shells: [], flashEl: null, flashLeft: 0, flashLife: 1, flashPeak: 0,

    build(b) {
        for (let i = 0; i < b.lights; i++) {
            const l = new THREE.PointLight(0xffffff, 0, 10, 2);
            l.userData.fx = null; SpellFX.scene.add(l); this.lights.push(l);
        }
        const geo = new THREE.SphereGeometry(1, 28, 20);
        for (let i = 0; i < 6; i++) {
            const mat = SpellFX.premultiplied({
                uniforms: { core: { value: new THREE.Vector3() }, body: { value: new THREE.Vector3() }, dark: { value: new THREE.Vector3() }, age: { value: 0 }, time: { value: 0 }, kind: { value: 0 } },
                vertexShader: `
                    uniform float time, kind; varying vec3 vN, vV, vP; varying vec2 vUv;
                    ${SpellFX.NOISE}
                    void main(){
                        vUv = uv; vP = position;
                        float lump = kind < 0.5 ? (fxFbm(uv * vec2(9.0, 6.0) + vec2(0.0, -time * 2.0)) - 0.5) * 0.34 : 0.0;
                        vec4 mv = modelViewMatrix * vec4(position * (1.0 + lump), 1.0);
                        vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv;
                    }`,
                fragmentShader: `
                    uniform vec3 core, body, dark; uniform float age, time, kind; varying vec3 vN, vV, vP; varying vec2 vUv;
                    ${SpellFX.NOISE}
                    void main(){
                        float facing = abs(dot(normalize(vN), normalize(vV))), rim = pow(1.0 - facing, 3.0);
                        vec3 col; float occ = 0.0, m = 1.0;
                        if (kind < 0.5) {
                            // fire: cellular boil, sooting over from the edge as it dies
                            vec2 w = fxWorley(vUv * vec2(10.0, 7.0) + vec2(time * 0.7, -time * 1.9));
                            float n = fxFbm(vUv * vec2(8.0, 6.0) + w.x + vec2(0.0, -time * 1.3));
                            float th = age * 0.95;
                            m = smoothstep(th, th + 0.1, n + facing * 0.15);
                            col = mix(body, core, smoothstep(0.55, 1.0, facing) * (1.0 - age)) * (0.5 + (1.0 - w.x) * 0.8);
                            col = mix(col, dark, smoothstep(0.35, 0.8, age)) + core * 0.6 * (1.0 - smoothstep(th + 0.1, th + 0.18, n + facing * 0.15));
                            occ = smoothstep(0.25, 0.7, age) * 0.9;
                        } else if (kind < 1.5) {
                            // a hole in the world with a burning edge; noise drawn in toward the middle
                            float a = atan(vP.y, vP.x), rr = length(vP.xy);
                            float swirl = fxFbm(vec2(a * 2.5 + rr * 6.0 + time * 3.0, rr * 5.0 + time * 2.0));
                            float shell = smoothstep(0.18, 0.75, rim + (swirl - 0.5) * 0.35);
                            col = mix(dark, mix(body, core, rim), shell) + body * pow(swirl, 4.0) * 0.8;
                            occ = 0.96 * (1.0 - shell * 0.7);
                        } else {
                            // a domain: a faint skin, bright only where it meets the ground and at its outline
                            float contact = smoothstep(0.16, 0.0, vP.y);
                            float n = fxFbm(vUv * vec2(28.0, 9.0) + vec2(time * 0.5, -time * 1.4));
                            float th = smoothstep(0.7, 1.0, age);
                            col = body * (rim * 0.9 + contact * 2.0 + smoothstep(0.62, 0.8, n) * 0.35) + core * contact * n;
                            occ = 0.12 * rim;
                            m = step(th, n + 0.1) * step(-0.02, vP.y);
                        }
                        if (m < 0.01) discard;
                        gl_FragColor = vec4(col * m, occ * m);
                    }`
            });
            const mesh = new THREE.Mesh(geo, mat); mesh.visible = false; mesh.renderOrder = 11; mesh.frustumCulled = false;
            SpellFX.scene.add(mesh);
            this.shells.push({ mesh, live: null });
        }
        if (typeof document !== 'undefined') {
            const d = this.flashEl = document.createElement('div');
            d.id = 'df-fx-flash';
            d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;mix-blend-mode:screen';
            document.body.appendChild(d);
        }
    },

    // mode: 'flicker' fire, 'strobe' lightning, 'pulse' arcane, 'dip' void gather, 'steady' frost
    light(x, y, z, color, power, life, mode = 'pulse', range = 12) {
        if (!SpellFX.ready || !this.lights.length) return null;
        const l = this.lights.find((e) => !e.userData.fx) || this.lights.reduce((a, b) => (a.intensity < b.intensity ? a : b));
        l.userData.fx = { age: 0, life, power, mode, seed: Math.random() * 10 };
        l.color.setHex(color); l.distance = range; l.position.set(x, y, z); l.intensity = power;
        return l;
    },
    brightest() { let best = null; for (const l of this.lights) if (l.userData.fx && (!best || l.intensity > best.intensity)) best = l; return best; },

    // kind: 'fire' | 'void' | 'dome'
    shell(x, y, z, { kind, palette, from = 0.2, to = 2, life = 0.5, follow = null, grow = 0 }) {
        if (!SpellFX.ready) return null;
        const s = this.shells.find((e) => !e.live) || this.shells[0];
        const pal = SpellFX.PALETTE[palette], u = s.mesh.material.uniforms;
        u.core.value.set(...pal.core); u.body.value.set(...pal.body); u.dark.value.set(...pal.dark);
        u.kind.value = { fire: 0, void: 1, dome: 2 }[kind];
        s.live = { age: 0, life, from, to, follow, grow };
        s.mesh.position.set(x, y, z); s.mesh.scale.setScalar(from); s.mesh.visible = true;
        return s;
    },

    // a split-second wash of colour, stronger the nearer it happened
    flash(color, peak, life = 0.09) {
        if (!this.flashEl) return;
        this.flashEl.style.background = `radial-gradient(circle, ${color} 0%, transparent 75%)`;
        this.flashPeak = Math.min(0.42, peak); this.flashLife = this.flashLeft = life;
    },
    // how much of an event at x,z reaches the camera
    near(x, z) { return 1 / (1 + Math.pow(Math.hypot(x - GameState.x, z - GameState.z) / 7, 2)); },
    kick(x, z, strength) {
        if (!World3D || GameState.fxSettings?.shakeEnabled === false) return;
        World3D._shakeIntensity = Math.min(0.45, Math.max(World3D._shakeIntensity || 0, strength * this.near(x, z)));
    },

    step(dt) {
        for (const l of this.lights) {
            const f = l.userData.fx;
            if (!f) continue;
            f.age += dt;
            const a = f.age / f.life;
            if (a >= 1) { l.userData.fx = null; l.intensity = 0; continue; }
            const fall = (1 - a) * (1 - a);
            let k = fall;
            if (f.mode === 'flicker') k = fall * (0.75 + 0.15 * Math.sin(SpellFX.time * 47 + f.seed) + 0.1 * Math.sin(SpellFX.time * 11 + f.seed * 2));
            else if (f.mode === 'strobe') k = Math.floor(f.age * 30) % 2 ? fall * 0.15 : fall > 0.04 ? 1 - a * 0.5 : 0;
            else if (f.mode === 'pulse') k = Math.min(1, a * 9) * fall;
            else if (f.mode === 'dip') k = Math.sin(a * Math.PI) * 0.35;
            else if (f.mode === 'steady') k = Math.min(1, a * 8) * (a > 0.6 ? (1 - a) / 0.4 : 1);
            l.intensity = f.power * k;
        }
        for (const s of this.shells) {
            const l = s.live;
            if (!l) continue;
            l.age += dt;
            const a = l.age / l.life;
            if (a >= 1) { s.live = null; s.mesh.visible = false; continue; }
            const g = l.grow ? Math.min(1, l.age / l.grow) : a;
            s.mesh.scale.setScalar(l.from + (l.to - l.from) * (1 - Math.pow(1 - g, 3)));
            if (l.follow) l.follow(s.mesh.position, a);
            s.mesh.material.uniforms.age.value = a; s.mesh.material.uniforms.time.value = SpellFX.time;
        }
        if (this.flashLeft > 0) {
            this.flashLeft = Math.max(0, this.flashLeft - dt);
            this.flashEl.style.opacity = (this.flashPeak * (this.flashLeft / this.flashLife)).toFixed(3);
        }
    },
    clear() { for (const l of this.lights) { l.userData.fx = null; l.intensity = 0; } for (const s of this.shells) { s.live = null; s.mesh.visible = false; } this.flashLeft = 0; if (this.flashEl) this.flashEl.style.opacity = 0; }
};
SpellFX.add(FXStage);
