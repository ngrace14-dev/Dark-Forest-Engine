// How a struck enemy takes it. The blow tips the body the way it was travelling and the body springs back; a heavy one
// staggers, so it loses its footing for a moment; a killing one drops it, and how it falls depends on how it was hit.
// The poses of men, wolves and bears are laid on top of whatever they were doing, so every kind keeps its own movement.
const Reactions = {
    BODY: 7,                   // seconds a slain hunter or wendigo lies there before it is gone
    POISE: 2.4,                // after one stagger, how long before it can be staggered again
    live: new Map(),

    // way: the direction the blow drives, blade: the direction it was cutting, both level; down: it came from above
    hit(f, hurt, { nx, nz, bx = 0, bz = 0, heft = 0.4, down = false }) {
        const e = f.e, mass = (typeof FXDirector !== 'undefined' && FXDirector.MASS[f.kind]) || 1;
        if (f.kind === 'leaf' || f.kind === 'snake' || e.kind === 'HUNTSMAN') return;     // smoke, leaves and coils take a blow their own way
        const cut = Math.hypot(bx, bz), k = cut > 1 ? 0.8 / cut : 0;
        let x = nx + bx * k, z = nz + bz * k; const l = Math.hypot(x, z) || 1; x /= l; z /= l;
        const force = Math.max(0.12, Math.min(1.15, (0.35 + 0.65 * heft) * (0.7 + 0.6 * hurt / Math.max(1, e.maxHp || 80)) / Math.pow(mass, 0.6)));
        const r = this.live.get(e) || { f, x: 0, z: 0, vx: 0, vz: 0, dip: 0, vd: 0, wait: 0, bones: new Map() };
        this.live.set(e, r);
        r.f = f; r.vx += x * force * 5.2; r.vz += z * force * 5.2; r.vd += force * (down ? 2.6 : 1);
        if (e.isKO || e.hp <= 0) { this.fell(e, r, { x, z, force, down }); return; }
        if (force > 0.72 && r.wait <= 0) {
            r.wait = this.POISE; e.stun = 0.35 + 0.35 * force;
            if (e.atkCooldown !== undefined) e.atkCooldown = Math.max(e.atkCooldown, e.stun + 0.25);
        }
    },

    fell(e, r, { x, z, force, down }) {
        if (r.fall) return;
        // thrown off its feet, driven straight down, or legs giving way
        const how = down ? 'down' : force > 0.72 ? 'thrown' : 'crumple';
        r.fall = { t: 0, x, z, how, time: { thrown: 0.42, down: 0.5, crumple: 0.85 }[how], yaw: null, spin: how === 'thrown' ? 0.7 * (Math.random() < 0.5 ? -1 : 1) : 0, age: 0 };
        e.stun = 0;
        const h = e.heading || 0;                                  // beasts go over onto one flank
        e.flank = x * Math.cos(h) - z * Math.sin(h) > 0 ? -1 : 1;
        e.dropRate = 1 / r.fall.time; e.buckle = how === 'crumple' ? 1 : 0;
    },

    // how far a beast is rocked, in its own terms: toward its left, and toward its nose
    rock(e) {
        const r = this.live.get(e);
        if (!r) return null;
        const h = e.heading || 0, s = Math.sin(h), c = Math.cos(h);
        return { left: r.x * c - r.z * s, nose: r.x * s + r.z * c, dip: r.dip };
    },

    // the ring and shade on the ground belong to someone standing
    marks(mesh, on) { for (const c of mesh.children) if (c.isMesh && /^(Ring|Plane)Geometry$/.test(c.geometry?.type)) c.visible = on; },

    limbs(mesh) {
        if (mesh.userData.limbs) return mesh.userData.limbs;
        const out = {}, names = { head: /^(head)$/i, neck: /^neck/i, spine: /^(spine0?1?|torso|chest)$/i, la: /^(left_?arm|upperarm_l)$/i, ra: /^(right_?arm|upperarm_r)$/i,
            ll: /^(left_?upleg|thigh_l)$/i, rl: /^(right_?upleg|thigh_r)$/i, lk: /^left_?leg$/i, rk: /^right_?leg$/i };
        mesh.traverse((n) => { const own = (n.name || '').replace(/^mixamorig:?/i, ''); for (const k in names) if (!out[k] && names[k].test(own)) out[k] = n; });
        return (mesh.userData.limbs = out);
    },

    // turn a bone about a world axis, on top of the pose it has this frame (a pose that was not refreshed is not added to twice)
    bend(r, bone, axis, angle) {
        if (!bone) return;
        const was = r.bones.get(bone);
        const base = was && bone.quaternion.equals(was.out) ? was.base : bone.quaternion.clone();
        const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
        const turn = new THREE.Quaternion().setFromAxisAngle(axis, angle);
        bone.quaternion.copy(parent.clone().invert().multiply(turn).multiply(parent).multiply(base)).normalize();
        r.bones.set(bone, { base, out: bone.quaternion.clone() });
        bone.updateWorldMatrix(false, true);
    },
    restore(r) { for (const [bone, b] of r.bones) if (bone.quaternion.equals(b.out)) bone.quaternion.copy(b.base); r.bones.clear(); },

    // once a frame, after everyone has been posed
    apply(world, dt) {
        const held = world._hitStopTimer > 0 ? dt * 0.12 : Math.min(dt, 0.05);
        for (const [e, r] of this.live) {
            const { kind } = r.f, beast = kind === 'wolf' || kind === 'bear';
            if (r.fall && !e.isKO && e.hp > 0) {                                              // on its feet again
                const up = kind === 'threat' ? world.threatMeshes?.[e.id] : world.actorMeshes?.[e.id];
                this.restore(r); if (!beast && up) { up.rotation.x = up.rotation.z = 0; this.marks(up, true); }
                this.live.delete(e); continue;
            }
            r.wait -= held;
            for (let left = held; left > 0; left -= 0.012) {
                const s = Math.min(left, 0.012);
                r.vx += (-95 * r.x - 11 * r.vx) * s; r.vz += (-95 * r.z - 11 * r.vz) * s; r.vd += (-120 * r.dip - 15 * r.vd) * s;
                r.x += r.vx * s; r.z += r.vz * s; r.dip += r.vd * s;
            }
            const still = Math.hypot(r.x, r.z) + Math.abs(r.dip) < 0.004 && Math.hypot(r.vx, r.vz) < 0.03;
            if (beast) { if (still && r.wait <= 0) this.live.delete(e); continue; }
            const mesh = kind === 'threat' ? world.threatMeshes?.[e.id] : world.actorMeshes?.[e.id];
            if (!mesh || e.carriedBy || e.containedIn) { this.restore(r); this.live.delete(e); continue; }
            if (!r.fall && still && r.wait <= 0) { this.restore(r); mesh.rotation.x = mesh.rotation.z = 0; this.live.delete(e); continue; }
            if (r.fall) this.falling(world, e, r, mesh, held);
            else this.reel(r, mesh);
        }
    },

    // still standing: the trunk goes with the blow, the head is left behind and whips after, the arms fly out, the knees give
    reel(r, mesh) {
        const lean = Math.hypot(r.x, r.z), yaw = mesh.rotation.y;
        mesh.quaternion.setFromEuler(new THREE.Euler(0, yaw, 0));
        if (lean < 0.002) return;
        const axis = new THREE.Vector3(r.z / lean, 0, -r.x / lean), L = this.limbs(mesh);           // up x way
        mesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, lean * 0.55));
        mesh.updateWorldMatrix(true, true);
        const across = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), ahead = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        this.bend(r, L.spine, axis, lean * 0.75);
        this.bend(r, L.head || L.neck, axis, -lean * 0.9);
        this.bend(r, L.la, ahead, lean * 1.1); this.bend(r, L.ra, ahead, -lean * 1.1);
        const give = Math.max(0, r.dip);
        if (L.lk && L.rk) {
            for (const S of ['l', 'r']) { this.bend(r, L[S + 'l'], across, -give * 1.6); this.bend(r, L[S + 'k'], across, give * 3); }
            mesh.position.y -= give * 0.16;
        }
    },

    falling(world, e, r, mesh, dt) {
        const F = r.fall;
        F.t += dt / F.time; F.age += dt;
        if (F.yaw === null) { F.yaw = r.f.kind === 'actor' ? e.heading ?? mesh.rotation.y : mesh.rotation.y; this.marks(mesh, false); }
        const threat = r.f.kind === 'threat', prey = GameState.vampire && !e.eaten;
        if (threat && F.age > this.BODY && !prey) { this.restore(r); mesh.visible = false; mesh.rotation.x = mesh.rotation.z = 0; this.marks(mesh, true); this.live.delete(e); return; }
        const t = Math.min(1, F.t), ease = THREE.MathUtils.smoothstep;
        // the knees go first when the legs give way; a body that is thrown never gets the chance
        const buckle = F.how === 'thrown' ? 0.25 * ease(t, 0, 0.4) : ease(t, 0, F.how === 'down' ? 0.35 : 0.5);
        const start = F.how === 'crumple' ? 0.35 : F.how === 'down' ? 0.2 : 0, k = Math.max(0, (t - start) / (1 - start));
        let over = k * k * (F.how === 'thrown' ? 1 : 0.6 + 0.4 * k);
        if (F.t > 1) { const u = (F.t - 1) * F.time / 0.26; if (u < 1) over -= 0.05 * Math.sin(Math.PI * u); }            // one small bounce
        const floor = world.sampleGroundHeight?.(e.x, e.z) || 0, sink = threat && !prey ? Math.max(0, F.age - this.BODY + 1.2) * 0.4 : 0;
        const axis = new THREE.Vector3(F.z, 0, -F.x), yaw = F.yaw + F.spin * ease(t, 0, 1);
        mesh.visible = true;
        mesh.quaternion.setFromEuler(new THREE.Euler(0, yaw, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(axis, over * Math.PI / 2));
        mesh.position.set(e.x, floor + (mesh.userData.baseY || 0) * (1 - over) + 0.16 * over - sink, e.z);
        mesh.updateWorldMatrix(true, true);
        const L = this.limbs(mesh), across = new THREE.Vector3(1, 0, 0).applyQuaternion(mesh.quaternion), ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(mesh.quaternion);
        const bent = buckle * (1 - 0.65 * ease(k, 0.5, 1));
        if (L.lk && L.rk) {
            this.bend(r, L.ll, across, -0.9 * bent); this.bend(r, L.rl, across, -0.6 * bent);
            this.bend(r, L.lk, across, 1.7 * bent); this.bend(r, L.rk, across, 1.35 * bent);
            mesh.position.y -= 0.24 * buckle * (1 - over);
        }
        const loose = ease(t, 0, 0.6);
        this.bend(r, L.spine, across, 0.22 * loose); this.bend(r, L.head || L.neck, across, 0.35 * loose * (1 - over) - 0.15 * over);
        this.bend(r, L.la, ahead, 0.7 * loose); this.bend(r, L.ra, ahead, -0.45 * loose);
    }
};
if (typeof window !== 'undefined') window.Reactions = Reactions;
