// Worn armour: every piece is a separate skinned mesh that rides the body's own skeleton.
const Wardrobe = {
    PACK: 'armor_player',
    SLOTS: ['shoulder', 'chest', 'arms', 'waist', 'legs', 'boots'],
    body: null,
    worn: [],
    loading: null,

    // the pack is read once; its meshes are moved onto whichever body the player has now
    fetch() {
        if (!this.loading) {
            this.loading = AssetRegistry.resolveAssetSource(this.PACK).then((found) => new Promise((done) => {
                if (found.override?.buffer) new GLTFLoader().parse(found.override.buffer.slice(0), '', done, () => done(null));
                else if (found.url) new GLTFLoader().load(found.url, done, undefined, () => done(null));
                else done(null);
            }));
        }
        return this.loading;
    },

    async sync(world) {
        const model = world?.playerKinematics?.state?.glbTarget?.model;
        if (!model) return;
        if (model !== this.body) {
            this.body = model;
            this.worn = [];
            const pack = await this.fetch();
            // the body may have been swapped again while the file was read
            if (!pack?.scene || this.body !== model) return;
            this.dress(model, pack);
        }
        this.show();
    },

    dress(model, pack) {
        const bones = {};
        let skin = null;
        model.traverse((n) => { if (n.isBone) bones[n.name] = n; else if (n.isSkinnedMesh && !skin) skin = n; });
        if (!skin) return;
        this.bodySkin = skin;
        this.metre = 0;
        const pieces = [];
        pack.scene.traverse((n) => { if (n.isSkinnedMesh && n.name.startsWith('armor_')) pieces.push(n); });
        for (const source of pieces) {
            const mapped = source.skeleton.bones.map((b) => bones[b.name]);
            if (mapped.some((b) => !b)) continue;
            const mesh = new THREE.SkinnedMesh(source.geometry, source.material);
            mesh.name = source.name;
            mesh.position.copy(source.position);
            mesh.quaternion.copy(source.quaternion);
            mesh.scale.copy(source.scale);
            const inverses = source.skeleton.boneInverses.map((m) => m.clone());
            if (mesh.name.startsWith('armor_shoulder')) this.hang(mapped, inverses, bones);
            mesh.bind(new THREE.Skeleton(mapped, inverses), source.bindMatrix);
            mesh.frustumCulled = false;
            mesh.castShadow = mesh.receiveShadow = true;
            skin.parent.add(mesh);
            this.worn.push(mesh);
        }
    },

    // the shoulder plate rides a helper joint: it swings with most of the upper arm's lift but none of its twist,
    // so it stays on the shoulder without spinning round it
    hang(mapped, inverses, bones) {
        for (const side of ['Left', 'Right']) {
            const collar = bones[`${side}Shoulder`], arm = bones[`${side}Arm`], fore = bones[`${side}ForeArm`];
            const c = mapped.indexOf(collar);
            if (c < 0 || !arm || !fore) continue;
            // where the arm rests on the collar bone, from the bind pose
            const skin = this.bodySkin.skeleton, ci = skin.bones.indexOf(collar), ai = skin.bones.indexOf(arm);
            if (ci < 0 || ai < 0) continue;
            const rest = skin.boneInverses[ci].clone().multiply(skin.boneInverses[ai].clone().invert());
            const at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3();
            rest.decompose(at, turn, size);
            const joint = new THREE.Object3D();
            joint.position.copy(at);
            collar.add(joint);
            const back = turn.clone().invert(), delta = new THREE.Quaternion(), twist = new THREE.Quaternion(), axis = new THREE.Vector3(), none = new THREE.Quaternion();
            joint.updateMatrixWorld = function (force) {
                delta.copy(arm.quaternion).multiply(back);
                axis.copy(fore.position).normalize().applyQuaternion(turn);
                const d = delta.x * axis.x + delta.y * axis.y + delta.z * axis.z;
                twist.set(axis.x * d, axis.y * d, axis.z * d, delta.w).normalize();
                delta.multiply(twist.invert());
                // most of the lift, but never so far that the plate folds into the neck or chest
                const lift = 2 * Math.acos(Math.min(1, Math.abs(delta.w)));
                this.quaternion.copy(none).slerp(delta, lift > 0 ? Math.min(0.6 * lift, 0.8) / lift : 0);
                THREE.Object3D.prototype.updateMatrixWorld.call(this, force);
            };
            mapped[c] = joint;
            inverses[c] = new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z).multiply(inverses[c]);
        }
    },

    // Skin and cloth that sit under a plate are not drawn at all, so they cannot push through it. A point is covered
    // when the plate lies just outward of it in the rest pose; a ring is kept at every edge so no holes show.
    COVERS: {
        armor_under: /^(Hips|Spine02|Spine01|(Left|Right)(Up)?Leg)$/,
        armor_chest: /^(Hips|Spine|neck)/, armor_waist: /^(Hips|Spine02|(Left|Right)UpLeg)$/,
        armor_arms_Left: /^LeftForeArm$/, armor_arms_Right: /^RightForeArm$/,
        armor_legs_Left: /^Left(Up)?Leg$/, armor_legs_Right: /^Right(Up)?Leg$/,
        armor_feet_Left: /^Left(Foot|ToeBase|Leg)$/, armor_feet_Right: /^Right(Foot|ToeBase|Leg)$/
    },

    // a mesh's rest-pose points in the hip joint's own space, which the body and every piece share
    restPoints(mesh) {
        const sk = mesh.skeleton, hip = sk.bones.findIndex((b) => b.name === 'Hips');
        const m = sk.boneInverses[hip].clone().multiply(mesh.bindMatrix);
        const pos = mesh.geometry.attributes.position, out = new Float32Array(pos.count * 3), v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) v.fromBufferAttribute(pos, i).applyMatrix4(m).toArray(out, i * 3);
        return { out, m };
    },

    cover(target, piece) {
        const rule = this.COVERS[piece.name.replace(/_\d+$/, '')];
        if (!rule) return null;
        const geo = target.geometry, T = this.restPoints(target), P = this.restPoints(piece);
        // one metre in this space, taken from the body's own height
        if (!this.metre) {
            const B = this.restPoints(this.bodySkin).out, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
            for (let i = 0; i < B.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], B[i]); hi[k] = Math.max(hi[k], B[i]); }
            this.metre = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 1.8;
        }
        const u = this.metre, cell = 0.04 * u, grid = new Map(), key = (x, y, z) => ((x + 512) * 1048576) + ((y + 512) * 1024) + (z + 512);
        const idx = piece.geometry.userData.trim?.full || piece.geometry.index?.array, tris = (idx ? idx.length : P.out.length / 3) / 3;
        const corner = (t, c) => (idx ? idx[t * 3 + c] : t * 3 + c) * 3;
        for (let t = 0; t < tris; t++) {
            const a = corner(t, 0), b = corner(t, 1), c = corner(t, 2), lo = [], hi = [];
            for (let k = 0; k < 3; k++) {
                lo[k] = Math.floor(Math.min(P.out[a + k], P.out[b + k], P.out[c + k]) / cell);
                hi[k] = Math.floor(Math.max(P.out[a + k], P.out[b + k], P.out[c + k]) / cell);
            }
            for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
                const id = key(x, y, z);
                (grid.get(id) || grid.set(id, []).get(id)).push(t);
            }
        }
        const nor = geo.attributes.normal, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, count = geo.attributes.position.count;
        const hit = new Uint8Array(count), n = new THREE.Vector3(), turn = new THREE.Matrix3().setFromMatrix4(T.m);
        const ray = new THREE.Ray(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), at = new THREE.Vector3();
        const back = 0.035 * u, reach = 0.1 * u;
        for (let i = 0; i < count; i++) {
            let best = 0, bone = 0;
            for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > best) { best = w; bone = si.getComponent(i, k); } }
            if (!rule.test(target.skeleton.bones[bone]?.name || '')) continue;
            n.fromBufferAttribute(nor, i).applyMatrix3(turn).normalize();
            ray.direction.copy(n);
            ray.origin.fromArray(T.out, i * 3).addScaledVector(n, -back);
            let last = null;
            for (let s = 0; s <= back + reach && !hit[i]; s += cell * 0.5) {
                const id = key(Math.floor((ray.origin.x + n.x * s) / cell), Math.floor((ray.origin.y + n.y * s) / cell), Math.floor((ray.origin.z + n.z * s) / cell));
                if (id === last) continue;
                last = id;
                for (const t of grid.get(id) || []) {
                    A.fromArray(P.out, corner(t, 0)); B.fromArray(P.out, corner(t, 1)); C.fromArray(P.out, corner(t, 2));
                    if (ray.intersectTriangle(A, B, C, false, at) && at.distanceTo(ray.origin) <= back + reach) { hit[i] = 1; break; }
                }
            }
        }
        return hit;
    },

    trim(target) {
        const geo = target?.geometry;
        if (!geo?.index || !geo.attributes.normal) return;
        const data = geo.userData.trim || (geo.userData.trim = { full: geo.index.array.slice(), by: {} });
        const hidden = new Uint8Array(geo.attributes.position.count);
        for (const piece of this.worn) {
            if (!piece.visible || piece === target) continue;
            if (!(piece.name in data.by)) data.by[piece.name] = this.cover(target, piece);
            const hit = data.by[piece.name];
            if (hit) for (let i = 0; i < hit.length; i++) hidden[i] |= hit[i];
        }
        // pull the edge of every hidden patch in by one ring (seam twins count as one point)
        const full = data.full, pos = geo.attributes.position, same = new Map();
        const weld = new Int32Array(pos.count);
        for (let i = 0; i < pos.count; i++) {
            const id = `${pos.getX(i)},${pos.getY(i)},${pos.getZ(i)}`;
            if (!same.has(id)) same.set(id, i);
            weld[i] = same.get(id);
        }
        const open = new Uint8Array(pos.count);
        for (let t = 0; t < full.length; t += 3) {
            if (hidden[full[t]] && hidden[full[t + 1]] && hidden[full[t + 2]]) continue;
            open[weld[full[t]]] = open[weld[full[t + 1]]] = open[weld[full[t + 2]]] = 1;
        }
        const kept = [];
        for (let t = 0; t < full.length; t += 3) {
            const a = full[t], b = full[t + 1], c = full[t + 2];
            const gone = hidden[a] && hidden[b] && hidden[c] && !open[weld[a]] && !open[weld[b]] && !open[weld[c]];
            if (!gone) kept.push(a, b, c);
        }
        geo.setIndex(kept);
    },

    show() {
        const equipped = GameState.loadout?.equipped || ItemAndMagicCatalog.createDefaultLoadoutState().equipped;
        const on = this.SLOTS.map((slot) => equipped[slot] && ItemAndMagicCatalog.getItemById(equipped[slot])?.wear).filter(Boolean);
        // the trousers underneath are never taken off
        for (const mesh of this.worn) mesh.visible = mesh.name.startsWith('armor_under') || on.some((w) => mesh.name.startsWith(w));
        const now = `${this.bodySkin?.geometry.uuid}|${this.worn.filter((m) => m.visible).map((m) => m.name).join()}`;
        if (now !== this.trimmed) {
            this.trimmed = now;
            this.trim(this.bodySkin);
            this.trim(this.worn.find((m) => m.name.startsWith('armor_under')));
        }
    },

    upgrade(saved, loadout) {
        if (!loadout?.equipped || !saved?.equipped || 'shoulder' in saved.equipped) return;
        const fresh = ItemAndMagicCatalog.createDefaultLoadoutState().equipped;
        for (const slot of this.SLOTS) {
            loadout.equipped[slot] = fresh[slot];
            loadout.items[fresh[slot]] = Math.max(1, loadout.items[fresh[slot]] || 0);
        }
    }
};
