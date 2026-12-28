// Warnings for blows that are coming, drawn after every effect so none can hide them: a lane for a charge or a leap, a
// ring that fills toward the moment of a strike. Red with a black rim, to read on bright fire and dark ground alike.
const Telegraphs = {
    N: 12, pool: [], live: [], swipes: new WeakMap(),

    build() {
        const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2);
        for (let i = 0; i < this.N; i++) {
            const mat = SpellFX.premultiplied({
                polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
                uniforms: { fill: { value: 0 }, lane: { value: 0 }, time: { value: 0 }, ratio: { value: 1 } },
                vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
                fragmentShader: `
                    uniform float fill, lane, time, ratio; varying vec2 vUv;
                    void main(){
                        float edge, inside, grown;
                        if (lane < 0.5) { float r = length(vUv); if (r > 1.0) discard; edge = 1.0 - r; inside = 1.0; grown = step(r, fill); }
                        else {
                            // a lane, the chevrons running the way it will come
                            float along = vUv.y * 0.5 + 0.5; edge = min(1.0 - abs(vUv.x), min(along, 1.0 - along) * ratio * 2.0); inside = 1.0;
                            grown = step(0.6, fract(along * ratio * 1.2 + abs(vUv.x) * 0.5 - time * 2.4));
                        }
                        float rim = step(edge, 0.09), dark = step(edge, 0.035);
                        vec3 col = vec3(1.0, 0.08, 0.02) * (rim * 1.2 + grown * 0.5 + inside * 0.14) * (1.0 - dark);
                        float occ = max(dark * 0.85, rim * 0.8 + grown * 0.34 + inside * 0.16);
                        gl_FragColor = vec4(col * occ, occ);
                    }`
            });
            const mesh = new THREE.Mesh(geo, mat); mesh.visible = false; mesh.renderOrder = 30;
            SpellFX.scene.add(mesh);
            this.pool.push(mesh);
        }
    },
    ring(x, z, radius, fill) { this.live.push({ x, z, radius, fill }); },
    lane(x, z, heading, length, half, fill = 0) { this.live.push({ x, z, heading, length, half, fill, lane: true }); },
    // is this spot under a warning? effects hold back there
    covers(x, z) {
        return this.live.some((t) => {
            if (!t.lane) return Math.hypot(x - t.x, z - t.z) < t.radius;
            const dx = x - t.x, dz = z - t.z, along = dx * Math.sin(t.heading) + dz * Math.cos(t.heading), across = dx * Math.cos(t.heading) - dz * Math.sin(t.heading);
            return along > 0 && along < t.length && Math.abs(across) < t.half;
        });
    },

    // read what every hunter near you is about to do
    gather(dt) {
        const px = GameState.x, pz = GameState.z, near = (e) => Math.hypot(e.x - px, e.z - pz) < 24;
        const toward = (e) => Math.atan2(px - e.x, pz - e.z), far = (e) => Math.hypot(px - e.x, pz - e.z);
        if (typeof Bears !== 'undefined') for (const b of Bears.foes()) if (near(b)) {
            if (b.state === 'charge') this.lane(b.x, b.z, toward(b), Math.min(14, far(b) + 2), 0.9);
            else if (b.state === 'maul') this.ring(b.x, b.z, 3.4, Math.max(0, 1 - Math.max(0, b.swipe) / (b.cocked ? 0.8 : 2.4)));
        }
        if (typeof Wolves !== 'undefined') for (const w of Wolves.all()) if (!w.isKO && w.lunge && near(w) && far(w) < 8) this.lane(w.x, w.z, toward(w), Math.min(6, far(w) + 1.2), 0.45);
        if (typeof Leafborn !== 'undefined') for (const w of Leafborn.foes()) if (w.act && near(w) && w.act.t <= w.act.hitAt) this.ring(w.x, w.z, w.act.reach, w.act.t / w.act.hitAt);
        if (typeof Snakes !== 'undefined') for (const s of Snakes.list) {
            const k = Snakes.KINDS[s.kind];
            if (!s.isKO && near(s) && (s.state === 'coil' || s.state === 'drop') && far(s) < k.strike * 1.8) this.ring(s.x, s.z, k.strike, Math.min(1, s.t / 0.7));
        }
        if (typeof Hunters !== 'undefined') for (const h of Hunters.minds.values()) if (h.tactics.stage === 'burst' && near(h.t) && !h.t.isKO) this.lane(h.t.x, h.t.z, toward(h.t), Math.min(16, far(h.t) + 2), 1.1);
    },
    step(dt) {
        this.live = [];
        if (!(typeof Opening !== 'undefined' && Opening.active)) this.gather(dt);
        this.pool.forEach((mesh, i) => {
            const t = this.live[i];
            mesh.visible = Boolean(t);
            if (!t) return;
            const u = mesh.material.uniforms;
            u.fill.value = t.fill; u.time.value = SpellFX.time; u.lane.value = t.lane ? 1 : 0;
            if (t.lane) {
                u.ratio.value = t.length / (t.half * 2);
                const cx = t.x + Math.sin(t.heading) * t.length / 2, cz = t.z + Math.cos(t.heading) * t.length / 2;
                mesh.position.set(cx, SpellFX.ground(cx, cz) + 0.09, cz); mesh.rotation.y = t.heading; mesh.scale.set(t.half, 1, t.length / 2);
            } else { mesh.position.set(t.x, SpellFX.ground(t.x, t.z) + 0.1, t.z); mesh.rotation.y = 0; mesh.scale.set(t.radius, 1, t.radius); }
        });
    },
    clear() { this.live = []; for (const m of this.pool) m.visible = false; }
};
SpellFX.add(Telegraphs);
