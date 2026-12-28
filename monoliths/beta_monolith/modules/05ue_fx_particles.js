// Every small piece of a spell is one instance in one of two clouds: the dark one (smoke, blood) is drawn first and the
// bright one over it, so a white-hot heart keeps its dark frame. Fixed size; when full, the oldest is taken over.
const FXParticles = {
    KIND: { ember: 0, smoke: 1, shard: 2, drop: 3, mist: 4, mote: 5, flame: 6 },
    clouds: {},

    cloud(n, order) {
        const geo = new THREE.InstancedBufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
        geo.setIndex([0, 1, 2, 0, 2, 3]);
        const attr = (name, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
        const c = { n, next: 0, live: new Array(n).fill(null), geo, pos: attr('iPos', 3), vel: attr('iVel', 3), data: attr('iData', 4), col: attr('iColor', 4), body: attr('iBody', 4) };
        geo.instanceCount = n;
        const mat = SpellFX.premultiplied({
            vertexShader: `
                attribute vec3 iPos, iVel; attribute vec4 iData, iColor, iBody;
                varying vec2 vUv; varying vec4 vColor, vBody, vData; varying float vAbove;
                void main(){
                    float size = iData.x, kind = iData.z;
                    vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
                    vec3 v = (modelViewMatrix * vec4(iVel, 0.0)).xyz;
                    vec2 p = position.xy;
                    // sparks and drops are drawn out along the way they fly
                    if ((kind < 0.5 || (kind > 2.5 && kind < 3.5)) && length(v.xy) > 0.4) {
                        vec2 a = normalize(v.xy), b = vec2(-a.y, a.x);
                        p = a * position.x * (1.0 + min(3.5, length(v.xy) * 0.28)) + b * position.y * 0.6;
                    }
                    mv.xy += p * size;
                    vUv = position.xy; vColor = iColor; vBody = iBody; vData = iData;
                    // no depth texture, so fade by height above the ground it was born over
                    vAbove = (iPos.y + position.y * size - iBody.w) / max(0.05, size);
                    gl_Position = projectionMatrix * mv;
                    if (iData.x <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                }`,
            fragmentShader: `
                varying vec2 vUv; varying vec4 vColor, vBody, vData; varying float vAbove;
                ${SpellFX.NOISE}
                void main(){
                    float age = vData.y, kind = vData.z, seed = vData.w, r = length(vUv);
                    vec3 col = vColor.rgb; float occ = vColor.a, m = 0.0;
                    float erode = smoothstep(0.35, 1.0, age);
                    if (kind < 0.5) { m = smoothstep(1.0, 0.0, r); col = mix(vColor.rgb, vBody.rgb, smoothstep(0.0, 0.7, r + age * 0.5)); m *= 1.0 - erode; occ = 0.0; }
                    else if (kind < 1.5 || (kind > 3.5 && kind < 4.5)) {
                        float n = fxFbm(vUv * 2.2 + seed * 17.0 + vec2(0.0, -age * 1.4));
                        float shape = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.8);
                        float th = mix(0.12, 0.78, age);
                        m = shape * smoothstep(th, th + 0.18, n + 0.18);
                        col = vColor.rgb * (0.7 + n * 0.6);
                        if (kind > 3.5) m *= 0.45;
                    }
                    else if (kind < 2.5) {
                        float a = seed * 6.28 + age * 5.0; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * vUv;
                        float d = abs(q.x) * 2.4 + abs(q.y);
                        m = step(d, 1.0) * (1.0 - smoothstep(0.75, 1.0, age));
                        col = mix(vBody.rgb, vColor.rgb, smoothstep(0.55, 0.98, d) + pow(max(0.0, sin(a * 3.0)), 12.0));
                    }
                    else if (kind < 3.5) {
                        float n = fxFbm(vUv * 3.0 + seed * 11.0);
                        m = step(r + (n - 0.5) * 0.5, 0.8) * (1.0 - step(0.9, age + n * 0.3));
                        // wet: a tight highlight from the drop's own round face
                        vec3 nor = normalize(vec3(vUv, sqrt(max(0.0, 1.0 - r * r))));
                        col = vColor.rgb * (0.45 + 0.55 * nor.z) + vec3(0.9, 0.7, 0.7) * pow(max(0.0, dot(nor, normalize(vec3(-0.4, 0.7, 0.6)))), 40.0);
                    }
                    else if (kind < 5.5) { m = smoothstep(1.0, 0.1, r) * (1.0 - erode); occ = 0.0; }
                    else {
                        vec2 q = vUv * vec2(1.25, 1.0); q.y -= 0.15;
                        float n = fxFbm(q * 2.4 + vec2(seed * 9.0, -age * 3.2));
                        float shape = smoothstep(1.0, 0.2, length(q) + (n - 0.5) * 1.1 + max(0.0, q.y) * 0.25);
                        float th = age * 0.85;
                        m = shape * smoothstep(th, th + 0.12, n + 0.1);
                        // white heart, then amber and red, then soot
                        float heat = (1.0 - age * 1.25) * (1.0 - r * 0.55);
                        col = heat > 0.55 ? mix(vBody.rgb, vColor.rgb, smoothstep(0.55, 0.95, heat)) : mix(vec3(0.07, 0.035, 0.025), vBody.rgb, smoothstep(0.08, 0.55, heat));
                        // the edge where it is breaking up burns brightest
                        col += vBody.rgb * 1.6 * (1.0 - smoothstep(th + 0.12, th + 0.24, n + 0.1)) * step(0.2, age);
                        occ = smoothstep(0.3, 0.75, age) * 0.85;
                    }
                    m *= smoothstep(-0.2, 0.7, vAbove);
                    if (m < 0.01) discard;
                    gl_FragColor = vec4(col * m, occ * m);
                }`
        });
        c.mesh = new THREE.Mesh(geo, mat);
        c.mesh.frustumCulled = false; c.mesh.renderOrder = order;
        SpellFX.scene.add(c.mesh);
        return c;
    },
    build(b) { this.clouds = { dark: this.cloud(b.dark, 12), hot: this.cloud(b.hot, 14) }; },

    // o: { pos, vel, life, size, grow, color, body, occ, kind, gravity, drag, turb, bounce, orbit, delay }
    spawn(o) {
        if (!SpellFX.ready) return null;
        const kind = this.KIND[o.kind || 'ember'], c = this.clouds[kind === 1 || kind === 3 || kind === 4 ? 'dark' : 'hot'];
        const i = c.next; c.next = (c.next + 1) % c.n;
        const [x, y, z] = o.pos;
        const p = c.live[i] = { x, y, z, vx: o.vel?.[0] || 0, vy: o.vel?.[1] || 0, vz: o.vel?.[2] || 0, age: -(o.delay || 0), life: o.life || 0.6, size: o.size || 0.1,
            grow: o.grow ?? 1, gravity: o.gravity || 0, drag: o.drag || 0, turb: o.turb || 0, bounce: o.bounce || 0, orbit: o.orbit || null, floor: SpellFX.ground(x, z), kind, seed: Math.random() };
        const k = SpellFX.thin(x, z);
        const col = o.color || [1, 1, 1], body = o.body || col;
        c.col.array.set([col[0] * k, col[1] * k, col[2] * k, (o.occ ?? 0) * k], i * 4);
        c.body.array.set([body[0] * k, body[1] * k, body[2] * k, p.floor], i * 4);
        c.col.needsUpdate = true; c.body.needsUpdate = true;
        return p;
    },
    step(dt) {
        const t = SpellFX.time;
        for (const c of Object.values(this.clouds)) {
            let any = false;
            for (let i = 0; i < c.n; i++) {
                const p = c.live[i];
                if (!p) continue;
                any = true;
                p.age += dt;
                if (p.age < 0) { c.data.array[i * 4] = 0; continue; }
                const a = p.age / p.life;
                if (a >= 1) { c.live[i] = null; c.data.array[i * 4] = 0; continue; }
                if (p.orbit) {
                    // drawn round and in towards a centre
                    const o = p.orbit, dx = p.x - o.x, dz = p.z - o.z, r = Math.hypot(dx, dz) || 0.001, ang = Math.atan2(dz, dx) + o.spin * dt, nr = Math.max(0, r - o.pull * dt);
                    p.vx = (o.x + Math.cos(ang) * nr - p.x) / dt; p.vz = (o.z + Math.sin(ang) * nr - p.z) / dt; p.vy = (o.y - p.y) * 3;
                } else {
                    const keep = Math.exp(-p.drag * dt);
                    p.vx *= keep; p.vy *= keep; p.vz *= keep;
                    p.vy -= p.gravity * dt;
                    if (p.turb) {
                        // a swirl with no sources or sinks in it
                        p.vx += p.turb * Math.sin(p.z * 2.3 + t * 3.1 + p.seed * 6) * dt;
                        p.vy += p.turb * 0.6 * Math.sin(p.x * 2.9 + t * 2.3) * dt;
                        p.vz += p.turb * Math.cos(p.x * 2.1 - t * 2.7 + p.seed * 6) * dt;
                    }
                }
                p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
                if (p.bounce && p.y < p.floor + 0.03 && p.vy < 0) { p.y = p.floor + 0.03; p.vy *= -p.bounce; p.vx *= 0.6; p.vz *= 0.6; }
                c.pos.array[i * 3] = p.x; c.pos.array[i * 3 + 1] = p.y; c.pos.array[i * 3 + 2] = p.z;
                c.vel.array[i * 3] = p.vx; c.vel.array[i * 3 + 1] = p.vy; c.vel.array[i * 3 + 2] = p.vz;
                const ease = 1 - (1 - a) * (1 - a) * (1 - a);                       // bursts out fast, settles slowly
                c.data.array.set([p.size * (1 + (p.grow - 1) * ease), a, p.kind, p.seed], i * 4);
            }
            c.mesh.visible = any;
            if (any) { c.pos.needsUpdate = true; c.vel.needsUpdate = true; c.data.needsUpdate = true; }
        }
    },
    count() { return Object.values(this.clouds).reduce((n, c) => n + c.live.filter(Boolean).length, 0); },
    clear() { for (const c of Object.values(this.clouds)) { c.live.fill(null); c.data.array.fill(0); c.data.needsUpdate = true; } },

    // n pieces thrown out from a point, leaning along `normal` if given
    burst(n, x, y, z, o) {
        const scale = SpellFX.level === 'low' ? 0.45 : 1;
        const speed = o.speed || 4, up = o.up ?? 0.6, lean = o.lean || [0, 0, 0];
        for (let i = 0; i < Math.ceil(n * scale); i++) {
            const a = Math.random() * Math.PI * 2, e = (Math.random() * 2 - 1) * (o.spread ?? 1) + up, s = speed * (0.35 + Math.random() * 0.65);
            const r = o.radius ? Math.sqrt(Math.random()) * o.radius : 0, ra = Math.random() * Math.PI * 2;
            this.spawn(Object.assign({}, o, {
                pos: [x + Math.cos(ra) * r, y + (o.lift || 0) * Math.random(), z + Math.sin(ra) * r],
                vel: [Math.cos(a) * s + lean[0], e * s * 0.8 + lean[1], Math.sin(a) * s + lean[2]],
                life: (o.life || 0.6) * (0.6 + Math.random() * 0.7), size: (o.size || 0.1) * (0.6 + Math.random() * 0.8)
            }));
        }
    }
};
SpellFX.add(FXParticles);
