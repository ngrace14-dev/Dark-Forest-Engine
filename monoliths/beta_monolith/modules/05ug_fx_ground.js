// What a spell draws on the floor: the warning sigil while it gathers, the shock ring, and what is left behind. All of it
// is made in the shader. Scorch cracks cool before the ash fades; frost goes from the edge inward; blood stays wet and
// catches the light of later spells.
const FXGround = {
    KIND: { sigil: 0, ring: 1, scorch: 2, frost: 3, blood: 4, rune: 5, stain: 6 },
    list: [],

    build(b) {
        const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2);
        for (let i = 0; i < b.marks; i++) {
            const mat = SpellFX.premultiplied({
                polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
                uniforms: { core: { value: new THREE.Vector3() }, body: { value: new THREE.Vector3() }, dark: { value: new THREE.Vector3() }, age: { value: 0 }, time: { value: 0 }, kind: { value: 0 }, seed: { value: 0 },
                    lightA: { value: new THREE.Vector4() }, tintA: { value: new THREE.Vector3() } },
                vertexShader: 'varying vec2 vUv; varying vec3 vWorld; void main(){ vUv = uv * 2.0 - 1.0; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
                fragmentShader: `
                    uniform vec3 core, body, dark, tintA; uniform vec4 lightA; uniform float age, time, kind, seed; varying vec2 vUv; varying vec3 vWorld;
                    ${SpellFX.NOISE}
                    float band(float r, float at, float w){ return smoothstep(w, 0.0, abs(r - at)); }
                    void main(){
                        float r = length(vUv), a = atan(vUv.y, vUv.x), m = 0.0, occ = 0.0; vec3 col = vec3(0.0);
                        if (r > 1.0) discard;
                        float n = fxFbm(vUv * 3.0 + seed);
                        if (kind < 0.5) {
                            // two rings of marks turning against each other
                            float s1 = a + time * 1.6, s2 = a - time * 2.3;
                            float glyph1 = step(0.55, fxHash(vec2(floor(s1 * 3.82), floor(r * 14.0)))) * band(r, 0.82, 0.09);
                            float glyph2 = step(0.5, fxHash(vec2(floor(s2 * 2.55), floor(r * 18.0) + 3.0))) * band(r, 0.55, 0.07);
                            float lines = band(r, 0.95, 0.018) + band(r, 0.70, 0.012) + band(r, 0.42, 0.012) + band(abs(sin(s2 * 3.0)), 0.0, 0.05) * step(r, 0.42) * step(0.2, r);
                            m = clamp(glyph1 + glyph2 + lines, 0.0, 1.0) * smoothstep(0.0, 0.4, age) * (1.0 - smoothstep(0.85, 1.0, age));
                            col = min(mix(body, core, lines * 0.35), vec3(1.7)) * 0.62; m *= 0.8;
                        } else if (kind < 1.5) {
                            float at = 1.0 - pow(1.0 - age, 3.0);
                            m = band(r + (n - 0.5) * 0.06, at * 0.95, 0.07 * (1.0 - age) + 0.015) * (1.0 - age) * 0.8;
                            col = mix(body, min(core, vec3(2.2)) * 0.6, (1.0 - age) * (1.0 - age));
                        } else if (kind < 2.5) {
                            // bent out of true, so the cracks run jagged, and thinning away from the middle
                            vec2 bend = vec2(fxFbm(vUv * 6.0 + seed), fxFbm(vUv * 6.0 + seed + 5.3)) - 0.5;
                            vec2 w = fxWorley(vUv * 2.6 + seed + bend * 1.3);
                            float blot = smoothstep(1.0, 0.45, r + (n - 0.5) * 0.7);
                            float crack = smoothstep(0.02 + 0.11 * max(0.0, 1.0 - r), 0.0, w.y) * blot * step(0.3, fxFbm(vUv * 4.0 + seed + 2.0));
                            float heat = max(0.0, 1.0 - age * 3.2);
                            col = mix(vec3(0.012, 0.009, 0.008), min(body, vec3(1.3)), crack * heat) + min(core, vec3(1.6)) * crack * heat * heat * 0.45;
                            m = blot * (1.0 - smoothstep(0.65, 1.0, age + n * 0.25 - 0.1));
                            occ = 0.82;
                        } else if (kind < 3.5) {
                            float creep = smoothstep(0.0, 0.18, age) * 1.05;
                            float left = 1.0 - smoothstep(0.55, 1.0, age);                    // goes from the rim inward
                            float edge = min(creep, left + 0.05);
                            float blot = smoothstep(edge, edge - 0.3, r + (n - 0.5) * 0.7);
                            // rime, not water: pale, patchy and grainy, needled outward, with the ground showing through
                            float patches = smoothstep(0.34, 0.72, fxFbm(vUv * 7.0 + seed + 1.7));
                            float grain = fxHash(floor(vUv * 110.0) + seed);
                            float needle = smoothstep(0.62, 0.95, fxNoise(vec2(a * 34.0, r * 3.0 + seed))) * smoothstep(0.25, 0.85, r);
                            float glint = step(0.99, fxHash(floor(vUv * 60.0) + floor(time * 6.0))) * patches;
                            col = mix(vec3(0.36, 0.45, 0.54), vec3(0.74, 0.82, 0.88), clamp(patches * 0.7 + grain * 0.4 + needle * 0.5, 0.0, 1.0)) + core * glint * 0.25;
                            m = blot * clamp(0.12 + patches * 0.55 + needle * 0.45 + (grain - 0.5) * 0.3 + glint, 0.0, 0.85); occ = 0.9;
                        } else if (kind < 4.5) {
                            float blot = step(r + (n - 0.5) * 0.9, 0.78 * min(1.0, age * 14.0));
                            float e = 0.03;
                            vec3 nor = normalize(vec3((n - fxFbm(vUv * 3.0 + seed + vec2(e, 0.0))) * 5.0, 1.0, (n - fxFbm(vUv * 3.0 + seed + vec2(0.0, e))) * 5.0));
                            vec3 view = normalize(cameraPosition - vWorld);
                            // the sky's glint, and the nearest spell light on the wet surface
                            float sky = pow(max(0.0, dot(nor, normalize(view + vec3(-0.3, 0.8, 0.2)))), 90.0);
                            vec3 toL = lightA.xyz - vWorld; float dl = length(toL);
                            float spec = pow(max(0.0, dot(nor, normalize(view + toL / max(dl, 0.01)))), 45.0) * lightA.w / (1.0 + dl * dl * 0.12);
                            col = mix(dark, body * 0.55, n) + vec3(0.55, 0.4, 0.4) * sky + tintA * spec * 1.6 + tintA * lightA.w * 0.012 / (1.0 + dl * dl * 0.1);
                            m = blot * (1.0 - step(0.9 + n * 0.1, age)); occ = 0.92;
                        } else if (kind < 5.5) {
                            float glyph = step(0.5, fxHash(vec2(floor((a + seed) * 4.45), floor(r * 9.0)))) * band(r, 0.72, 0.11);
                            float lines = band(r, 0.88, 0.02) + band(r, 0.56, 0.016);
                            float th = smoothstep(0.3, 1.0, age);
                            m = clamp(glyph + lines, 0.0, 1.0) * step(th, n + 0.12);
                            col = mix(dark * 2.0, body, max(0.0, 1.0 - age * 1.8)) + core * band(n + 0.12, th, 0.06) * 0.6;
                            occ = 0.6;
                        } else {
                            float swirl = fxFbm(vec2(a * 2.0 + r * 5.0 - time * 0.6, r * 4.0 + seed));
                            float th = smoothstep(0.4, 1.0, age);
                            m = smoothstep(1.0, 0.3, r + (swirl - 0.5) * 0.7) * step(th, swirl + 0.1);
                            col = mix(dark, body * 0.45, band(swirl + 0.1, th + 0.08, 0.1)); occ = 0.75;
                        }
                        if (m < 0.01) discard;
                        gl_FragColor = vec4(col * m, occ * m);
                    }`
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.visible = false; mesh.renderOrder = 3;
            SpellFX.scene.add(mesh);
            this.list.push({ mesh, live: null });
        }
    },
    // o: { kind, x, z, radius, life, palette }
    spawn(o) {
        if (!SpellFX.ready) return null;
        // a free one, else the one nearest its end
        const m = this.list.find((e) => !e.live) || this.list.reduce((a, b) => (a.live.age / a.live.life > b.live.age / b.live.life ? a : b));
        const pal = SpellFX.PALETTE[o.palette || 'fire'], u = m.mesh.material.uniforms;
        u.core.value.set(...pal.core); u.body.value.set(...pal.body); u.dark.value.set(...pal.dark);
        u.kind.value = this.KIND[o.kind]; u.seed.value = Math.random() * 60;
        m.live = { age: 0, life: o.life || 2, kind: o.kind };
        const order = { sigil: 5, ring: 6 }[o.kind] || 2 + (o.kind === 'blood' ? 1 : 0);
        m.mesh.renderOrder = order;
        m.mesh.position.set(o.x, SpellFX.ground(o.x, o.z) + 0.035 + order * 0.004, o.z);
        m.mesh.scale.setScalar(o.radius || 2);
        m.mesh.visible = true;
        return m;
    },
    drop(m) { if (m) { m.live = null; m.mesh.visible = false; } },
    step(dt) {
        const lit = typeof FXStage !== 'undefined' ? FXStage.brightest() : null;
        for (const m of this.list) {
            const l = m.live;
            if (!l) continue;
            l.age += dt;
            const a = l.age / l.life;
            if (a >= 1) { this.drop(m); continue; }
            const u = m.mesh.material.uniforms;
            u.age.value = a; u.time.value = SpellFX.time;
            if (l.kind === 'blood') {
                if (lit) { u.lightA.value.set(lit.position.x, lit.position.y, lit.position.z, lit.intensity / 14); u.tintA.value.set(lit.color.r, lit.color.g, lit.color.b); }
                else u.lightA.value.w = 0;
            }
        }
    },
    count() { return this.list.filter((m) => m.live).length; },
    clear() { for (const m of this.list) this.drop(m); }
};
SpellFX.add(FXGround);
