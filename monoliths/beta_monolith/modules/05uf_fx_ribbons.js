// Ribbons that face the camera: lightning (jagged, re-struck every few frames so it snaps and never waves), energy
// trails, the dark tendrils of the void, and wet arcs of blood. A fixed number of them, the oldest taken over.
const FXRibbons = {
    N: 22, list: [], next: 0,

    build(b) {
        const n = this.N;
        for (let i = 0; i < b.ribbons; i++) {
            const geo = new THREE.BufferGeometry();
            const pos = new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3); pos.setUsage(THREE.DynamicDrawUsage);
            const uv = new Float32Array(n * 4), idx = [];
            for (let k = 0; k < n; k++) { uv.set([k / (n - 1), -1, k / (n - 1), 1], k * 4); if (k < n - 1) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); }
            geo.setAttribute('position', pos); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
            const mat = SpellFX.premultiplied({
                uniforms: { core: { value: new THREE.Vector3() }, body: { value: new THREE.Vector3() }, dark: { value: new THREE.Vector3() }, age: { value: 0 }, time: { value: 0 }, style: { value: 0 }, seed: { value: 0 } },
                vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
                fragmentShader: `
                    uniform vec3 core, body, dark; uniform float age, time, style, seed; varying vec2 vUv;
                    ${SpellFX.NOISE}
                    void main(){
                        float x = abs(vUv.y), u = vUv.x, occ = 0.0, m = 1.0; vec3 col;
                        float tip = smoothstep(0.0, 0.06, u) * smoothstep(1.0, 0.82, u);
                        if (style < 0.5) {
                            // lightning: a needle of white in a narrow blue skin, nothing soft
                            col = core * exp(-x * x * 55.0) + body * exp(-x * x * 7.0);
                            col.r += body.b * 0.25 * exp(-pow(vUv.y - 0.45, 2.0) * 30.0);          // a split fringe of colour
                            m = 1.0 - step(0.55, age) * step(fxHash(vec2(floor(u * 14.0), seed)), age);
                        } else {
                            // two layers of noise, the first bending the second
                            vec2 flow = vec2(fxFbm(vec2(u * 3.0 - time * 1.7, vUv.y * 1.3 + seed)), fxFbm(vec2(u * 2.0 - time * 1.1, seed + 4.0)));
                            float n = fxFbm(vec2(u * 7.0 - time * 3.4, vUv.y * 2.0) + flow * 1.6);
                            float shape = smoothstep(1.0, 0.25, x + (n - 0.5) * 0.9) * tip;
                            float th = mix(0.05, 0.85, age);
                            m = shape * smoothstep(th, th + 0.15, n + 0.15);
                            float rim = 1.0 - smoothstep(th + 0.15, th + 0.3, n + 0.15);
                            if (style < 1.5) { col = mix(body, core, smoothstep(0.55, 0.0, x) * n) + body * rim; }
                            else if (style < 2.5) {
                                // void: a black heart inside a thin burning shell
                                float shell = smoothstep(0.35, 0.75, x);
                                col = mix(dark, core, shell * shell) + body * rim;
                                occ = 0.95 * (1.0 - shell);
                            } else {
                                // blood: heavy and wet, lit rather than glowing
                                float nx = fxFbm(vec2(u * 7.0 - time * 3.4 + 0.05, vUv.y * 2.0) + flow * 1.6) - n;
                                vec3 nor = normalize(vec3(-nx * 9.0, -vUv.y, 0.55));
                                col = mix(dark, body, n) + vec3(1.0, 0.55, 0.55) * pow(max(0.0, dot(nor, normalize(vec3(0.3, 0.5, 0.8)))), 60.0);
                                m = step(0.35, m); occ = 0.95;
                            }
                        }
                        m *= smoothstep(0.0, 0.03, u) * (1.0 - smoothstep(0.9, 1.0, age));
                        if (m < 0.01) discard;
                        gl_FragColor = vec4(col * m, occ * m);
                    }`
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 13;
            SpellFX.scene.add(mesh);
            this.list.push({ mesh, pos, live: null });
        }
    },
    // o: { from, to } or { path: k -> [x,y,z] }; width, life, palette, style: 'bolt'|'flow'|'void'|'blood', jag, forks, grow
    spawn(o) {
        if (!SpellFX.ready || !this.list.length) return null;
        const r = this.list[this.next]; this.next = (this.next + 1) % this.list.length;
        const pal = SpellFX.PALETTE[o.palette || 'storm'], u = r.mesh.material.uniforms;
        u.core.value.set(...pal.core); u.body.value.set(...pal.body); u.dark.value.set(...pal.dark);
        u.style.value = { bolt: 0, flow: 1, void: 2, blood: 3 }[o.style || 'bolt'];
        u.seed.value = Math.random() * 40;
        const path = o.path || ((k) => [o.from[0] + (o.to[0] - o.from[0]) * k, o.from[1] + (o.to[1] - o.from[1]) * k, o.from[2] + (o.to[2] - o.from[2]) * k]);
        r.live = { path, width: o.width || 0.2, life: o.life || 0.25, age: -(o.delay || 0), jag: o.jag ?? (u.style.value === 0 ? 0.5 : 0), grow: o.grow || 0, restrike: 0, offsets: null };
        r.mesh.visible = false;
        if (o.forks) for (let i = 0; i < o.forks; i++) {
            const k = 0.2 + Math.random() * 0.65, a = path(k), len = 0.6 + Math.random() * 1.4, ang = Math.random() * Math.PI * 2;
            this.spawn({ from: a, to: [a[0] + Math.cos(ang) * len, a[1] - Math.random() * len, a[2] + Math.sin(ang) * len], width: (o.width || 0.2) * 0.45, life: (o.life || 0.25) * 0.8, delay: o.delay, palette: o.palette, style: o.style, jag: 0.3 });
        }
        return r;
    },
    step(dt) {
        const cam = SpellFX.camera.position, n = this.N;
        for (const r of this.list) {
            const l = r.live;
            if (!l) continue;
            l.age += dt;
            if (l.age < 0) continue;
            const a = l.age / l.life;
            if (a >= 1) { r.live = null; r.mesh.visible = false; continue; }
            r.mesh.visible = true;
            r.mesh.material.uniforms.age.value = a;
            r.mesh.material.uniforms.time.value = SpellFX.time;
            // stepped, not smooth: new kinks every twentieth of a second
            if (l.jag && (l.restrike -= dt) <= 0) {
                l.restrike = 0.05; r.mesh.material.uniforms.seed.value += 1;
                l.offsets = Array.from({ length: n }, (_, i) => { const w = Math.sin(Math.PI * i / (n - 1)) * l.jag; return [(Math.random() - 0.5) * w, (Math.random() - 0.5) * w * 0.7, (Math.random() - 0.5) * w]; });
            }
            const reach = l.grow ? Math.min(1, l.age / l.grow) : 1;
            const pts = [];
            for (let i = 0; i < n; i++) { const p = l.path(i / (n - 1) * reach), o = l.offsets?.[i]; pts.push(o ? [p[0] + o[0], p[1] + o[1], p[2] + o[2]] : p); }
            const width = l.width * SpellFX.thin(pts[n - 1][0], pts[n - 1][2]);
            for (let i = 0; i < n; i++) {
                const p = pts[i], q = pts[Math.min(n - 1, i + 1)], s = pts[Math.max(0, i - 1)];
                const dx = q[0] - s[0], dy = q[1] - s[1], dz = q[2] - s[2], vx = cam.x - p[0], vy = cam.y - p[1], vz = cam.z - p[2];
                let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx;
                const m = width / (Math.hypot(sx, sy, sz) || 1); sx *= m; sy *= m; sz *= m;
                r.pos.array.set([p[0] - sx, p[1] - sy, p[2] - sz, p[0] + sx, p[1] + sy, p[2] + sz], i * 6);
            }
            r.pos.needsUpdate = true;
        }
    },
    count() { return this.list.filter((r) => r.live).length; },
    clear() { for (const r of this.list) { r.live = null; r.mesh.visible = false; } }
};
SpellFX.add(FXRibbons);
