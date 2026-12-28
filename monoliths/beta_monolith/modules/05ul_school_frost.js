// Frost: hard faceted ice that catches the light, cold mist that sinks and spreads, diamond dust, rime on the floor, and
// a brittle break at the end. Lit surfaces rather than glow.
const FXSolids = {
    sets: {},
    build() {
        const spike = new THREE.ConeGeometry(0.22, 1, 5, 1); spike.translate(0, 0.5, 0);
        const rock = new THREE.DodecahedronGeometry(0.5, 0); rock.scale(0.6, 1, 0.6); rock.translate(0, 0.3, 0);
        const bone = new THREE.ConeGeometry(0.05, 0.42, 4, 1);
        const make = (name, geo, mat, n) => {
            const mesh = new THREE.InstancedMesh(geo, mat, n);
            mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.visible = false;
            SpellFX.scene.add(mesh);
            this.sets[name] = { mesh, n, next: 0, live: new Array(n).fill(null) };
        };
        make('ice', spike, new THREE.MeshPhongMaterial({ color: 0x9fd8ee, emissive: 0x0a3344, specular: 0xffffff, shininess: 140, flatShading: true, transparent: true, opacity: 0.88 }), 48);
        make('rock', rock, new THREE.MeshPhongMaterial({ color: 0x2c2724, emissive: 0x160600, specular: 0x333333, flatShading: true }), 48);
        make('bone', bone, new THREE.MeshPhongMaterial({ color: 0xcfc4a8, specular: 0x555044, flatShading: true }), 32);
        this.dummy = new THREE.Object3D();
    },
    // o: { x, z, height, width, life, delay, tilt, yaw, vel, shatter }
    spawn(name, o) {
        const s = this.sets[name];
        if (!s) return;
        const i = s.next; s.next = (s.next + 1) % s.n;
        s.live[i] = Object.assign({ age: -(o.delay || 0), y: SpellFX.ground(o.x, o.z), rx: 0, rz: 0, width: 1, height: 1 }, o);
    },
    step(dt) {
        for (const s of Object.values(this.sets)) {
            let any = false;
            for (let i = 0; i < s.n; i++) {
                const p = s.live[i];
                let w = 0, h = 0;
                if (p) {
                    p.age += dt;
                    const a = p.age / p.life;
                    if (a >= 1) { s.live[i] = null; p.shatter?.(p); }
                    else if (p.age >= 0) {
                        any = true;
                        if (p.vel) {
                            p.vel[1] -= 14 * dt; p.x += p.vel[0] * dt; p.y += p.vel[1] * dt; p.z += p.vel[2] * dt;
                            const g = SpellFX.ground(p.x, p.z) + 0.05;
                            if (p.y < g) { p.y = g; p.vel = Math.abs(p.vel[1]) > 1.5 ? [p.vel[0] * 0.5, -p.vel[1] * 0.35, p.vel[2] * 0.5] : null; }
                            else { p.rx += dt * 9; p.rz += dt * 7; }
                            w = h = p.width * (a > 0.8 ? (1 - a) / 0.2 : 1);
                        } else {
                            // bursts up past its height and settles; sinks away at the end
                            const up = Math.min(1, p.age / 0.11), over = 1 + Math.sin(up * Math.PI) * 0.25;
                            h = p.height * up * over * (a > 0.88 && !p.shatter ? (1 - a) / 0.12 : 1); w = p.width;
                        }
                    }
                }
                const d = this.dummy;
                if (w > 0 && h > 0) { d.position.set(p.x, p.y, p.z); d.rotation.set(p.rx, p.yaw || 0, p.rz); d.scale.set(w, h, w); }
                else { d.position.set(0, -999, 0); d.scale.set(0, 0, 0); }
                d.updateMatrix(); s.mesh.setMatrixAt(i, d.matrix);
            }
            s.mesh.visible = any;
            s.mesh.instanceMatrix.needsUpdate = true;
        }
    },
    clear() { for (const s of Object.values(this.sets)) { s.live.fill(null); s.mesh.visible = false; } }
};
SpellFX.add(FXSolids);
FXDirector.school('frost', {
    palette: 'frost', gather: 0.14, gatherLight: 'steady', flash: 'rgba(170,235,255,1)',
    gatherFx(ctx) { ctx.sigil(ctx.target.x, ctx.target.z, ctx.spell.radius * 0.8, 0.4); },
    release(ctx) {
        const pal = SpellFX.PALETTE.frost, t = ctx.target, g = SpellFX.ground(t.x, t.z), R = Math.min(4.2, ctx.spell.radius);
        FXGround.spawn({ kind: 'frost', x: t.x, z: t.z, radius: R, life: 7, palette: 'frost' });
        FXGround.spawn({ kind: 'ring', x: t.x, z: t.z, radius: R * 1.1, life: 0.4, palette: 'frost' });
        FXStage.light(t.x, g + 1.5, t.z, pal.light, 36, 2.6, 'steady', 12);
        FXStage.flash('rgba(180,240,255,1)', 0.24 * FXStage.near(t.x, t.z), 0.08);
        FXStage.kick(t.x, t.z, 0.22);
        const rings = [[1, 0, 1.5], [6, R * 0.32, 1.1], [10, R * 0.6, 0.85], [12, R * 0.85, 0.5]];
        rings.forEach(([n, r, h], k) => {
            for (let i = 0; i < n; i++) {
                const a = i / n * Math.PI * 2 + k + Math.random() * 0.4, rr = r * (0.85 + Math.random() * 0.3);
                const x = t.x + Math.cos(a) * rr, z = t.z + Math.sin(a) * rr, lean = r ? 0.42 : 0;
                FXSolids.spawn('ice', { x, z, height: h * (0.7 + Math.random() * 0.6), width: 0.6 + h * 0.5, yaw: Math.random() * 3, rx: Math.sin(a) * lean, rz: -Math.cos(a) * lean, delay: k * 0.06, life: 2.4 + Math.random() * 0.4,
                    shatter: (p) => FXParticles.burst(4, p.x, p.y + p.height * 0.4, p.z, { kind: 'shard', color: pal.core, body: pal.body, occ: 0.8, speed: 3.5, gravity: 11, bounce: 0.3, size: 0.09, life: 0.7 }) });
            }
        });
        FXParticles.burst(26, t.x, g + 0.25, t.z, { kind: 'mist', color: [0.55, 0.72, 0.82], occ: 0.55, speed: 3.2, up: 0, spread: 0.05, drag: 2.4, gravity: 0.25, size: 0.55, grow: 2.6, life: 2.2, radius: R * 0.3 });
        FXParticles.burst(40, t.x, g + 0.9, t.z, { kind: 'shard', color: pal.core, body: pal.body, speed: 4.5, drag: 3.5, up: 0.5, gravity: 0.6, size: 0.05, life: 1.6, turb: 1.5 });
        ctx.after(0.1, () => ctx.hit(t.x, t.z, ctx.spell.radius, { knock: 0.25, weight: 0.4, palette: 'frost', chill: 4 }));
    }
});
