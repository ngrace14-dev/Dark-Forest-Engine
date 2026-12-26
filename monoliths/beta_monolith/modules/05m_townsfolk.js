// The people of the world wear the Meshy townsfolk models instead of the studio mannequin.
const Townsfolk = {
    KINDS: ['laborer', 'townswoman', 'elder', 'merchant', 'smith', 'guard'],
    models: {},
    ready: false,

    async load(world) {
        if (this.ready || !globalThis.DFE_EMBEDDED_ASSETS) return;
        for (const kind of this.KINDS) {
            const packed = DFE_EMBEDDED_ASSETS[`kit_folk_${kind}`];
            if (!packed) continue;
            const buffer = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)).buffer;
            const gltf = await new Promise((ok, no) => new GLTFLoader().parse(buffer, '', ok, no));
            const clip = gltf.animations[0];
            if (clip) this.keepInPlace(clip);
            // a little of their own colour, so dark cloth does not vanish in shade
            gltf.scene.traverse((n) => {
                if (!n.isSkinnedMesh) return;
                n.material.emissive.setHex(0xffffff);
                n.material.emissiveMap = n.material.map;
                n.material.emissiveIntensity = 0.16;
            });
            this.models[kind] = { scene: gltf.scene, clip };
        }
        this.ready = Object.keys(this.models).length > 0;
        if (!this.ready) return;
        // whoever was already standing about as a mannequin is rebuilt
        for (const actor of WorldNodesSystem.actors) {
            const old = world.actorMeshes?.[actor.id];
            if (!old?.userData?.studioRig) continue;
            world.scene.remove(old);
            delete world.actorMeshes[actor.id];
            world.ensureActorMesh(actor, WorldNodesSystem.actors.indexOf(actor));
        }
    },

    // --- finding the way round buildings in the Capital: a one metre grid of what is solid ---
    REACH: 260,
    grid: null,

    buildGrid(solids) {
        const R = this.REACH, N = R * 2, grid = new Uint8Array(N * N), pad = 0.4;
        for (const o of solids) {
            const ex = Math.abs(o.ux) * o.halfW + Math.abs(o.fx) * o.halfD + pad, ez = Math.abs(o.uz) * o.halfW + Math.abs(o.fz) * o.halfD + pad;
            for (let j = Math.max(0, Math.floor(o.cz - ez + R)); j <= Math.min(N - 1, Math.ceil(o.cz + ez + R)); j++) {
                for (let i = Math.max(0, Math.floor(o.cx - ex + R)); i <= Math.min(N - 1, Math.ceil(o.cx + ex + R)); i++) {
                    const x = i + 0.5 - R - o.cx, z = j + 0.5 - R - o.cz;
                    if (Math.abs(x * o.ux + z * o.uz) < o.halfW + pad && Math.abs(x * o.fx + z * o.fz) < o.halfD + pad) grid[j * N + i] = 1;
                }
            }
        }
        this.grid = grid;
        this.sealPockets(0, 0);
    },

    // nearest open cell, searching outward in rings (waypoints inside the castle walls end up at its edge)
    freeCell(x, z) {
        const R = this.REACH, N = R * 2, ci = Math.floor(x + R), cj = Math.floor(z + R);
        let best = -1, near = 1e9;
        for (let r = 0; r < N && r <= near + 1; r++) {
            for (let j = cj - r; j <= cj + r; j++) {
                const step = Math.abs(j - cj) === r ? 1 : Math.max(1, 2 * r);
                for (let i = ci - r; i <= ci + r; i += step) {
                    if (i < 0 || j < 0 || i >= N || j >= N || this.grid[j * N + i]) continue;
                    const d = Math.hypot(i + 0.5 - R - x, j + 0.5 - R - z);
                    if (d < near) { near = d; best = j * N + i; }
                }
            }
        }
        return best;
    },

    // courtyards and gaps nobody could reach from the plaza count as solid
    sealPockets(x, z) {
        const N = this.REACH * 2, start = this.freeCell(x, z);
        if (start < 0) return;
        const seen = new Uint8Array(N * N), queue = [start];
        seen[start] = 1;
        while (queue.length) {
            const c = queue.pop(), i = c % N;
            for (const n of [i > 0 ? c - 1 : -1, i < N - 1 ? c + 1 : -1, c - N, c + N]) {
                if (n >= 0 && n < N * N && !this.grid[n] && !seen[n]) { seen[n] = 1; queue.push(n); }
            }
        }
        for (let c = 0; c < N * N; c++) if (!seen[c]) this.grid[c] = 1;
    },

    clear(ax, az, bx, bz) {
        const R = this.REACH, N = R * 2, steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
        for (let s = 0; s <= steps; s++) {
            const t = steps ? s / steps : 0;
            if (this.grid[Math.floor(az + (bz - az) * t + R) * N + Math.floor(ax + (bx - ax) * t + R)]) return false;
        }
        return true;
    },

    // A* over the grid, then pulled tight so people cut straight across open ground
    findPath(sx, sz, tx, tz) {
        const R = this.REACH, N = R * 2, start = this.freeCell(sx, sz), goal = this.freeCell(tx, tz);
        if (start < 0 || goal < 0) return null;
        const at = (c) => ({ x: (c % N) + 0.5 - R, z: Math.floor(c / N) + 0.5 - R });
        const cost = new Map([[start, 0]]), from = new Map(), heap = [[0, start]], done = new Set();
        const push = (item) => {
            let i = heap.push(item) - 1;
            while (i > 0) { const up = (i - 1) >> 1; if (heap[up][0] <= item[0]) break; heap[i] = heap[up]; i = up; }
            heap[i] = item;
        };
        const pop = () => {
            const top = heap[0], last = heap.pop();
            if (heap.length) {
                let i = 0;
                for (;;) {
                    let k = i * 2 + 1;
                    if (k >= heap.length) break;
                    if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
                    if (heap[k][0] >= last[0]) break;
                    heap[i] = heap[k]; i = k;
                }
                heap[i] = last;
            }
            return top;
        };
        const gi = goal % N, gj = Math.floor(goal / N);
        let found = false;
        while (heap.length && done.size < 200000) {
            const [, cell] = pop();
            if (cell === goal) { found = true; break; }
            if (done.has(cell)) continue;
            done.add(cell);
            const ci = cell % N, cj = Math.floor(cell / N);
            for (let dj = -1; dj <= 1; dj++) {
                for (let di = -1; di <= 1; di++) {
                    const i = ci + di, j = cj + dj;
                    if ((!di && !dj) || i < 0 || j < 0 || i >= N || j >= N || this.grid[j * N + i]) continue;
                    if (di && dj && (this.grid[cj * N + i] || this.grid[j * N + ci])) continue;
                    const next = j * N + i, g = cost.get(cell) + (di && dj ? 1.414 : 1);
                    if (g >= (cost.get(next) ?? 1e9)) continue;
                    cost.set(next, g);
                    from.set(next, cell);
                    push([g + 1.1 * Math.hypot(i - gi, j - gj), next]);
                }
            }
        }
        if (!found) return null;
        const cells = [];
        for (let c = goal; c !== undefined; c = from.get(c)) cells.push(at(c));
        cells.reverse();
        const path = [cells[0]];
        for (let i = 1; i < cells.length - 1; i++) {
            const last = path[path.length - 1];
            if (!this.clear(last.x, last.z, cells[i + 1].x, cells[i + 1].z)) path.push(cells[i]);
        }
        path.push(cells[cells.length - 1]);
        return path;
    },

    // moves one person toward a target; false hands them back to the ordinary pathing
    walk(actor, tx, tz, speed, dt) {
        if (!this.grid || actor.role === 'CARAVAN' || /^(ANIMAL|HOUND|PREDATOR|STALKER)$/.test(actor.role)) return false;
        const edge = this.REACH - 4;
        if (Math.hypot(actor.x, actor.z) > edge || Math.hypot(tx, tz) > edge) return false;
        const R = this.REACH, N = R * 2;
        // anyone who starts the day inside a wall steps out to the nearest street
        if (this.grid[Math.floor(actor.z + R) * N + Math.floor(actor.x + R)] && !actor._route) {
            const c = this.freeCell(actor.x, actor.z);
            if (c >= 0) { actor.x = (c % N) + 0.5 - R; actor.z = Math.floor(c / N) + 0.5 - R; }
        }
        let route = actor._route;
        if (!route || Math.hypot(route.tx - tx, route.tz - tz) > 2.5) {
            route = actor._route = { tx, tz, path: this.findPath(actor.x, actor.z, tx, tz), next: 0 };
        }
        const path = route.path;
        if (!path) { actor.isMoving = false; return true; }
        let left = speed * dt;
        actor.isMoving = false;
        while (route.next < path.length && left > 0) {
            const p = path[route.next], dx = p.x - actor.x, dz = p.z - actor.z, d = Math.hypot(dx, dz);
            if (d <= left) {
                actor.x = p.x; actor.z = p.z; left -= d; route.next++;
            } else {
                actor.x += (dx / d) * left; actor.z += (dz / d) * left; left = 0;
            }
            if (d > 0.01) { actor.heading = Math.atan2(dx, dz); actor.isMoving = true; }
        }
        // standing as near as the walls allow counts as having arrived
        if (route.next >= path.length && !actor.isMoving && Math.hypot(tx - actor.x, tz - actor.z) > 0.8) { this.arrive(actor, tx, tz); }
        return true;
    },

    arrive(actor, tx, tz) {
        if (Array.isArray(actor.waypoints) && actor.waypoints.length) {
            actor.pauseTimer = (actor.pauseTimer || 0) + 0.1;
            if (actor.pauseTimer > 2.2) { actor.pauseTimer = 0; actor.wpIdx = (actor.wpIdx + 1) % actor.waypoints.length; }
        } else if (actor.waypoints?.day) {
            actor.pauseTimer = (actor.pauseTimer || 0) + 0.1;
            if (actor.pauseTimer > 3.2) { actor.pauseTimer = 0; actor.wpIdx = (actor.wpIdx + 1) % actor.waypoints.day.length; }
        }
    },

    // the walk cycle must not carry the body away from where the simulation has it
    keepInPlace(clip) {
        for (const track of clip.tracks) {
            if (!track.name.endsWith('Hips.position')) continue;
            const v = track.values, n = track.times.length, end = track.times[n - 1] || 1;
            const drift = [0, 1, 2].map((c) => v[(n - 1) * 3 + c] - v[c]);
            for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) v[i * 3 + c] -= drift[c] * track.times[i] / end;
        }
    },

    kindFor(actor, frame) {
        const name = actor.name || '';
        if (actor.role === 'GUARD' || actor.role === 'CASTLE_WARDEN') return 'guard';
        if (frame === 'female') return /Forge|Artisan/.test(name) ? 'smith' : 'townswoman';
        if (/Forge|Artisan/.test(name)) return 'smith';
        if (/Hawker|Baker|Acolyte/.test(name)) return 'townswoman';
        if (/Scribe|Chronicler|Keeper|Guildmaster|Archivist/.test(name)) return 'elder';
        if (['MERCHANT', 'TAVERN', 'QUEST_GIVER', 'CARAVAN', 'EMISSARY', 'SPECIALIST'].includes(actor.role)) return 'merchant';
        return 'laborer';
    },

    copy(source) {
        const scene = source.clone(true), bones = {}, skins = [];
        scene.traverse((n) => { if (n.isBone) bones[n.name] = n; });
        source.traverse((n) => { if (n.isSkinnedMesh) skins.push(n); });
        for (const from of skins) {
            const mesh = scene.getObjectByName(from.name);
            mesh.bind(new THREE.Skeleton(from.skeleton.bones.map((b) => bones[b.name]), from.skeleton.boneInverses), from.bindMatrix);
        }
        return { scene, bones, skins: skins.map((s) => scene.getObjectByName(s.name)) };
    },

    // the models are made with arms out; standing still they hang at the sides
    stand(body) {
        const skeleton = body.skins[0].skeleton;
        body.scene.updateMatrixWorld(true);
        skeleton.pose();
        // pose() leaves out whatever sits above the first bone, so the hips are put back under it
        skeleton.bones.forEach((bone, i) => {
            if (bone.parent?.isBone) return;
            bone.parent.updateWorldMatrix(true, false);
            const local = skeleton.boneInverses[i].clone().invert().premultiply(bone.parent.matrixWorld.clone().invert());
            local.decompose(bone.position, bone.quaternion, bone.scale);
        });
        const at = new THREE.Vector3(), to = new THREE.Vector3(), turn = new THREE.Quaternion(), q = new THREE.Quaternion(), p = new THREE.Quaternion();
        for (const side of ['Left', 'Right']) {
            const out = side === 'Left' ? 1 : -1;
            for (const [from, next, aim] of [['Arm', 'ForeArm', [0.17 * out, -1, 0]], ['ForeArm', 'Hand', [0.08 * out, -1, 0.16]]]) {
                const bone = body.bones[side + from], child = body.bones[side + next];
                if (!bone || !child) return;
                body.scene.updateMatrixWorld(true);
                bone.getWorldPosition(at);
                child.getWorldPosition(to).sub(at).normalize();
                turn.setFromUnitVectors(to, at.set(...aim).normalize());
                bone.getWorldQuaternion(q).premultiply(turn);
                bone.parent.getWorldQuaternion(p).invert();
                bone.quaternion.copy(p.multiply(q));
            }
        }
    },

    build(actor, index, category, frame) {
        if (!this.ready) return null;
        const model = this.models[this.kindFor(actor, frame)] || this.models.laborer;
        const body = this.copy(model.scene);
        this.stand(body);
        const hostile = category === 'HOSTILE_BANDIT';
        for (const skin of body.skins) {
            skin.castShadow = skin.receiveShadow = true;
            skin.frustumCulled = false;
            // dye and dirt differ, so two porters are not twins
            skin.material = skin.material.clone();
            skin.material.color.setHex(hostile ? 0x9a5a50 : [0xffffff, 0xe6d8c6, 0xd2d8de, 0xf0e2d0, 0xcfc4b4][index % 5]);
        }
        const root = new THREE.Group();
        root.name = `actor_folk_${actor.id}`;
        root.scale.setScalar(0.97 + ((index * 37) % 9) / 150);
        root.add(body.scene);
        const mixer = new THREE.AnimationMixer(body.scene);
        const walk = model.clip && mixer.clipAction(model.clip);
        let walking = false, clock = index * 1.7, lastX = actor.x, lastZ = actor.z, pace = 1;
        const chest = body.bones.Spine01, head = body.bones.Head;
        const chestRest = chest?.quaternion.clone(), headRest = head?.quaternion.clone();
        const nod = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0);
        root.userData.baseY = 0;
        root.userData.customMixer = {
            update(dt) {
                if (Boolean(actor.isMoving) !== walking && walk) {
                    walking = Boolean(actor.isMoving);
                    if (walking) walk.reset().play();
                    else walk.stop();
                }
                const gone = Math.hypot(actor.x - lastX, actor.z - lastZ);
                lastX = actor.x; lastZ = actor.z;
                if (walking) {
                    // the cycle was made at about 1.4 metres a second
                    if (dt > 0 && gone / dt < 8) pace += (gone / dt / 1.4 - pace) * Math.min(1, dt * 4);
                    mixer.timeScale = Math.max(0.7, Math.min(1.9, pace));
                    mixer.update(dt);
                } else if (chest && head) {
                    // breathing, and now and then a look to one side
                    clock += dt;
                    chest.quaternion.copy(chestRest).multiply(nod.setFromAxisAngle(SIDE, Math.sin(clock * 1.7) * 0.018));
                    const look = Math.max(-1, Math.min(1, Math.sin(clock * 0.31) * 2.2)) * 0.45;
                    head.quaternion.copy(headRest).multiply(nod.setFromAxisAngle(UP, look));
                }
            }
        };
        return root;
    }
};
