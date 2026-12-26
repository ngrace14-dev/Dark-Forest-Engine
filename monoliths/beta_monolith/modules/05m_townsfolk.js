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
            if (hostile) {
                skin.material = skin.material.clone();
                skin.material.color.setHex(0x9a5a50);
            }
        }
        const root = new THREE.Group();
        root.name = `actor_folk_${actor.id}`;
        root.scale.setScalar(0.97 + ((index * 37) % 9) / 150);
        root.add(body.scene);
        const mixer = new THREE.AnimationMixer(body.scene);
        const walk = model.clip && mixer.clipAction(model.clip);
        let walking = false;
        root.userData.baseY = 0;
        root.userData.customMixer = {
            update(dt) {
                if (Boolean(actor.isMoving) !== walking && walk) {
                    walking = Boolean(actor.isMoving);
                    if (walking) walk.reset().play();
                    else walk.stop();
                }
                if (walking) mixer.update(dt);
            }
        };
        return root;
    }
};
