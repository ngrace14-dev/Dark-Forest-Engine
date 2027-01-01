// The deep wood does not stay where you left it. A redwood that nobody can see creeps toward the way you
// came, a little at a time, and faster when you are bleeding. Nothing moves in the picture. Only trees shift,
// never so close to one another that a body cannot pass, and never onto roads, villages or the Capital.
const WalkingTrees = {
    SPEED: 0.8,         // metres a second, unseen
    BLOODED: 2.4,       // while a wound is open
    ROAM: 14,           // how far from where it grew
    GAP: 3,             // clear ground always left between two trunks
    trail: [], moved: new Map(), told: false, sendAt: 0, frustumAt: null,

    offsets() { return (GameState.walkers ||= {}); },

    // is any part of this tree, root to crown, in the picture (with room to spare)?
    seen(x, z, r, height) {
        const cam = World3D?.camera;
        if (!cam) return true;
        const p = (this.probe ||= new THREE.Vector3());
        const ground = World3D.sampleGroundHeight?.(x, z) || 0;
        cam.updateMatrixWorld();
        for (const h of [0, height * 0.25, height * 0.5, height * 0.75, height]) {
            for (const [dx, dz] of [[0, 0], [r + 2, 0], [-r - 2, 0], [0, r + 2], [0, -r - 2]]) {
                p.set(x + dx, ground + h, z + dz).project(cam);
                if (p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1) return true;
            }
        }
        return false;
    },

    // nobody in the party may see it go
    watched(x, z, r, height) {
        if (this.seen(x, z, r, height)) return true;
        return typeof Coop !== 'undefined' && Coop.peers?.().some((p) => Math.hypot(p.x - x, p.z - z) < 55);
    },

    room(world, t, x, z) {
        if (Math.hypot(x - GameState.x, z - GameState.z) < t.r + 5) return false;
        if (!OldGrowth.clear(world, x, z)) return false;
        for (const o of OldGrowth.trees) {
            if (o === t) continue;
            const now = Math.hypot(o.x - t.x, o.z - t.z) - o.r - t.r, then = Math.hypot(o.x - x, o.z - z) - o.r - t.r;
            if (then < Math.min(this.GAP, now)) return false;
        }
        const things = (typeof Resources !== 'undefined' ? Resources.nodes : []).concat(typeof ForestDressing !== 'undefined' ? ForestDressing.obstacles() : []);
        return !things.some((n) => Math.hypot(n.x - x, n.z - z) < t.r + (n.r || 1) + 0.5);
    },

    draw(world, t) {
        if (t.slot === undefined) return;
        const m = OldGrowth.kinds[t.kind][`${t.level}Mesh`], d = (this.dummy ||= new THREE.Object3D());
        d.position.set(t.x, (world.sampleGroundHeight?.(t.x, t.z) || 0) - 0.3, t.z);
        const settle = t.settle > 0 ? Math.sin(t.settle * 26) * 0.012 * t.settle : 0;
        d.rotation.set(settle, t.turn, -settle);
        d.scale.setScalar(t.height);
        d.updateMatrix();
        m.setMatrixAt(t.slot, d.matrix);
        m.instanceMatrix.needsUpdate = true;
    },

    remember() {
        const last = this.trail[this.trail.length - 1], gap = last ? Math.hypot(GameState.x - last.x, GameState.z - last.z) : Infinity;
        if (gap > 120) this.trail = [];        // travelled by some other way than walking
        if (gap > 4) this.trail.push({ x: GameState.x, z: GameState.z });
        if (this.trail.length > 60) this.trail.shift();
    },

    step(dt) {
        const world = typeof World3D !== 'undefined' ? World3D : null;
        if (!world || typeof OldGrowth === 'undefined' || !OldGrowth.origin || GameState.dead) return;
        const guest = typeof Coop !== 'undefined' && Coop.guest?.();
        this.remember();
        const blooded = typeof Vitals !== 'undefined' && Vitals.bleeding();
        const pace = (blooded ? this.BLOODED : this.SPEED) * dt;
        const behind = this.trail.filter((c) => Math.hypot(c.x - GameState.x, c.z - GameState.z) > 16);
        const offs = this.offsets();
        for (const t of OldGrowth.trees) {
            if (t.settle > 0) { t.settle = Math.max(0, t.settle - dt); this.draw(world, t); }
            const away = Math.hypot(t.x - GameState.x, t.z - GameState.z);
            if (away > 110) continue;
            // it shudders to rest as it comes back into view
            if (t.crept) {
                t.look = (t.look || 0) - dt;
                if (t.look <= 0) {
                    t.look = 0.2;
                    if (this.seen(t.x, t.z, t.r, t.height)) {
                        t.crept = false; t.settle = 0.9;
                        if (!this.told && away < 45) { this.told = true; BetaUI?.toast?.('The wood is not where you left it.'); }
                    }
                }
            }
            if (guest) continue;
            let goal = null, best = this.ROAM + 16;
            for (const c of behind) {
                const d = Math.hypot(c.x - t.hx, c.z - t.hz);
                if (d < best) { best = d; goal = c; }
            }
            if (!goal) continue;
            const dx = goal.x - t.x, dz = goal.z - t.z, d = Math.hypot(dx, dz);
            if (d < t.r * 0.4 + 0.3) continue;
            const x = t.x + (dx / d) * Math.min(d, pace), z = t.z + (dz / d) * Math.min(d, pace);
            if (Math.hypot(x - t.hx, z - t.hz) > this.ROAM) continue;
            if (this.watched(t.x, t.z, t.r, t.height) || this.watched(x, z, t.r, t.height) || !this.room(world, t, x, z)) continue;
            t.x = x; t.z = z; t.crept = true;
            offs[t.key] = [Math.round((x - t.hx) * 100) / 100, Math.round((z - t.hz) * 100) / 100];
            this.draw(world, t);
        }
        // far behind, the wood goes home; nobody is there to see it
        if ((this.sweep = (this.sweep || 0) + dt) > 5) {
            this.sweep = 0;
            for (const key of Object.keys(offs)) {
                const [i, j] = key.split(',').map(Number);
                if (Math.hypot(i * OldGrowth.CELL - GameState.x, j * OldGrowth.CELL - GameState.z) > 260) delete offs[key];
            }
        }
        if (typeof Coop !== 'undefined' && Coop.hosting?.() && (this.sendAt += dt) >= 1) { this.sendAt = 0; Coop.send('TREES', { offs }); }
    },

    // the host's wood is the party's wood
    take(offs) {
        GameState.walkers = offs || {};
        for (const t of OldGrowth.trees) {
            const [dx, dz] = GameState.walkers[t.key] || [0, 0];
            if (Math.abs(t.hx + dx - t.x) + Math.abs(t.hz + dz - t.z) < 0.02) continue;
            t.x = t.hx + dx; t.z = t.hz + dz; t.crept = true;
            this.draw(World3D, t);
        }
    }
};
