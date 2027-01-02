// A blow lands only where the weapon actually goes: each body is a capsule round its frame, and the blade is
// followed through the swing. Nothing is struck from further off than the steel can reach.
const Hitbox = {
    // half the length nose to tail (0 for someone upright) and how thick the body is, in metres
    BODY: { actor: [0, 0.38], man: [0, 0.4], wendigo: [0, 0.65], wolf: [0.55, 0.32], bear: [0.85, 0.6], leaf: [0.15, 0.6], snake: [0.5, 0.3], mourner: [0, 0.48] },
    FIST: 0.75, SKIN: 0.08,
    samples: [], live: false, cache: new WeakMap(),

    held() {
        const rig = World3D?.playerKinematics?.rig;
        return rig ? [rig.twoHandWeaponRoot, rig.oneHandWeaponRoot].find((r) => r?.visible && r.children.length) || null : null;
    },
    // how far the drawn weapon runs from the grip, taken from the model itself
    length(root) {
        const kind = World3D.playerKinematics.state.weaponType, had = this.cache.get(root);
        if (had && had.kind === kind && had.n === root.children.length) return had.len;
        root.updateWorldMatrix(true, true);
        const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), m = new THREE.Matrix4(), v = new THREE.Vector3();
        let len = 0;
        root.traverseVisible((o) => {
            if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position) return;
            if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
            const b = o.geometry.boundingBox;
            m.multiplyMatrices(inv, o.matrixWorld);
            for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(m); len = Math.max(len, v.z * root.scale.z); }
        });
        len = Math.max(0.3, Math.min(2.0, len || 1));
        this.cache.set(root, { kind, n: root.children.length, len });
        return len;
    },
    // the longest a blow can be from where you stand to the edge of a body
    reach() { const root = this.held(); return root ? 0.5 + this.length(root) : this.FIST; },

    begin() { this.samples.length = 0; },
    // where the weapon is this frame, grip to point
    trace() {
        const root = this.held();
        if (!root) return;
        const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion).normalize(), len = this.length(root);
        for (let i = 2; i <= 8; i++) {
            const s = len * i / 8, x = root.position.x + dir.x * s, z = root.position.z + dir.z * s;
            // a wild pose cannot carry a hit further than the arm and blade together
            if (Math.hypot(x - GameState.x, z - GameState.z) <= 0.7 + len) this.samples.push([x, z]);
        }
    },

    // from a point to the skin of a body
    gap(e, kind, x, z) {
        const [half, r] = this.BODY[kind] || this.BODY.actor, h = e.heading || 0, fx = Math.sin(h) * half, fz = Math.cos(h) * half;
        let px = e.x, pz = e.z;
        if (half) {
            const ax = e.x - fx, az = e.z - fz, t = Math.max(0, Math.min(1, ((x - ax) * fx * 2 + (z - az) * fz * 2) / (4 * half * half)));
            px = ax + fx * 2 * t; pz = az + fz * 2 * t;
        }
        return Math.hypot(x - px, z - pz) - r;
    },
    facing(e, heading) { return Math.cos(Math.atan2(e.x - GameState.x, e.z - GameState.z) - heading); },
    // does this blow reach this body
    can(e, kind, heading = GameState.heading) {
        const near = this.gap(e, kind, GameState.x, GameState.z);
        // chest to chest, there is no missing what is in front of you
        if (near <= (this.held() ? 0.8 : 0.55) && this.facing(e, heading) > 0.2) return true;
        if (this.live && this.held()) return this.facing(e, heading) > -0.2 && this.samples.some(([x, z]) => this.gap(e, kind, x, z) <= this.SKIN);
        return near <= this.reach() && this.facing(e, heading) > 0.5;
    },

    foes() {
        const out = [], add = (list, kind) => { for (const e of list) if (e && !e.isKO && Math.hypot(e.x - GameState.x, e.z - GameState.z) < 5) out.push([e, kind]); };
        add(HostileThreatsSystem.threats.filter((t) => t.active && t.hp > 0 && t.kind !== 'WENDIGO'), 'man');
        add(HostileThreatsSystem.threats.filter((t) => t.active && t.hp > 0 && t.kind === 'WENDIGO'), 'wendigo');
        add(WorldNodesSystem.actors.filter((a) => !a.containedIn && a.carriedBy !== 'player' && a.role !== 'ESCORT'), 'actor');
        if (typeof Wolves !== 'undefined') add(Wolves.all(), 'wolf');
        if (typeof Bears !== 'undefined') add(Bears.foes(), 'bear');
        if (typeof Leafborn !== 'undefined') add(Leafborn.foes(), 'leaf');
        if (typeof Snakes !== 'undefined') add(Snakes.list, 'snake');
        if (typeof Mourners !== 'undefined') add(Mourners.list, 'mourner');
        return out;
    },
    // something is under the edge right now
    touching() { this.live = true; const hit = this.foes().some(([e, kind]) => this.can(e, kind)); this.live = false; return hit; },
    // resolve a blow against what the swing has passed through
    during(fn) { this.live = true; try { return fn(); } finally { this.live = false; } }
};
