// ============================================================================
// Dark Forest Engine - Shared 3D Gathering Nodes, Hitboxes, Decals & Boss Rig
// File: src/render_core/gathering_and_hitbox_vfx.js
// ============================================================================

const _ROCK_GEO_CACHE = new Map();

function getSharedRockGeo(THREE, shape = 'crystal') {
    const key = shape === 'ruby' ? 'ruby' : 'standard';
    if (_ROCK_GEO_CACHE.has(key)) return _ROCK_GEO_CACHE.get(key);
    const geo = new THREE.DodecahedronGeometry(shape === 'ruby' ? 0.96 : 1.0, shape === 'ruby' ? 0 : 1);
    if (shape !== 'ruby' && geo.attributes?.position) {
        const pos = geo.attributes.position;
        const v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i);
            const n = Math.sin(v.x * 2.7 + 0.5) * Math.cos(v.y * 2.3) * Math.sin(v.z * 2.9);
            v.multiplyScalar(1 + n * 0.14);
            v.y *= 1.08;
            if (v.y < -0.74) v.y = -0.74;
            pos.setXYZ(i, v.x, v.y, v.z);
        }
        geo.computeVertexNormals?.();
    }
    _ROCK_GEO_CACHE.set(key, geo);
    return geo;
}

export function createGatherableNodeMesh(THREE, opts = {}) {
    if (!THREE) return null;
    const root = new THREE.Group();
    const shape = opts.shape || 'crystal';
    const isRuby = shape === 'ruby';
    const rockMat = new THREE.MeshStandardMaterial({
        color: opts.rockColor ?? 0x6b7280,
        emissive: isRuby ? 0x4c0519 : 0x000000,
        emissiveIntensity: isRuby ? 0.55 : 0,
        roughness: isRuby ? 0.25 : 0.88,
        metalness: isRuby ? 0.32 : 0.08,
        flatShading: true,
        transparent: true,
        opacity: 1
    });
    const body = new THREE.Mesh(getSharedRockGeo(THREE, shape), rockMat);
    body.position.y = 0.86;
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    const crackGroup = new THREE.Group();
    const crackMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const crackDefs = [
        { pos: [-0.5, 0.18, 0.72], rot: [0.1, -0.55, 0.4], len: 0.55, w: 0.045, stage: 1 },
        { pos: [-0.3, -0.08, 0.84], rot: [0.15, -0.35, -0.5], len: 0.52, w: 0.045, stage: 1 },
        { pos: [-0.14, 0.28, 0.85], rot: [-0.2, -0.15, 0.75], len: 0.62, w: 0.055, stage: 2 },
        { pos: [0.18, 0.08, 0.91], rot: [0.05, 0.22, -0.65], len: 0.72, w: 0.068, stage: 3 }
    ];
    for (const c of crackDefs) {
        const cm = new THREE.Mesh(new THREE.BoxGeometry(c.len, c.w, 0.07), crackMat);
        cm.position.set(c.pos[0], c.pos[1], c.pos[2]);
        cm.rotation.set(c.rot[0], c.rot[1], c.rot[2]);
        cm.userData.stage = c.stage;
        cm.visible = false;
        crackGroup.add(cm);
    }
    body.add(crackGroup);

    const veinGroup = new THREE.Group();
    const veinColor = opts.color ?? 0x22d3ee;
    const veinEmissive = opts.emissive ?? veinColor;
    const veinMat = new THREE.MeshStandardMaterial({
        color: veinColor, emissive: veinEmissive, emissiveIntensity: 1.35, roughness: 0.2, metalness: 0.3
    });
    const veinOffsets = [[0.35, 0.42, 0.74], [-0.44, 0.44, 0.66], [0.6, -0.1, 0.6]];
    for (const [vx, vy, vz] of veinOffsets) {
        const vm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.065, 0.09), veinMat);
        vm.position.set(vx, vy, vz);
        vm.rotation.set(0.2, 0.4, 0.5);
        veinGroup.add(vm);
    }
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), veinMat);
    spire.scale.set(0.75, 1.35, 0.75);
    spire.position.set(0.05, 0.96, 0.08);
    veinGroup.add(spire);
    body.add(veinGroup);

    root.scale.setScalar(opts.scale ?? 1.0);
    root.userData.nodeParts = {
        body, rockMat, crackGroup, veinGroup,
        baseEmissiveHex: isRuby ? 0x4c0519 : 0x000000,
        baseEmissiveIntensity: isRuby ? 0.55 : 0,
        flashTimer: 0, recoilTilt: 0, squashTimer: 0, mercyTimer: 0
    };
    return root;
}

export function syncGatherableNodeVisuals(nodeRoot, hpFrac = 1.0, opts = {}) {
    const np = nodeRoot?.userData?.nodeParts;
    if (!np) return;
    const showCracks = opts.cracks !== false;
    const showGlints = opts.oreGlints !== false;
    if (np.veinGroup) np.veinGroup.visible = showGlints;
    if (np.crackGroup) {
        np.crackGroup.visible = showCracks;
        const dmgFrac = 1 - Math.max(0, Math.min(1, hpFrac));
        for (const m of np.crackGroup.children) {
            const s = m.userData?.stage || 1;
            m.visible = showCracks && (
                (s === 1 && dmgFrac > 0.05) ||
                (s === 2 && dmgFrac >= 0.42) ||
                (s === 3 && dmgFrac >= 0.72)
            );
        }
    }
}

export function stepGatherableNodeJuice(nodeRoot, dt, elapsed = 0) {
    const np = nodeRoot?.userData?.nodeParts;
    if (!np) return;
    if (np.flashTimer > 0) {
        np.flashTimer = Math.max(0, np.flashTimer - dt);
        np.rockMat.emissive.setHex(0xffffff);
        np.rockMat.emissiveIntensity = 1.5;
    } else {
        np.rockMat.emissive.setHex(np.baseEmissiveHex);
        np.rockMat.emissiveIntensity = np.baseEmissiveIntensity;
    }
    if (np.mercyTimer > 0) {
        np.mercyTimer = Math.max(0, np.mercyTimer - dt);
        np.rockMat.opacity = Math.floor(elapsed * 24) % 2 === 0 ? 0.35 : 1.0;
    } else if (np.rockMat.opacity !== 1.0) {
        np.rockMat.opacity = 1.0;
    }
    if (Math.abs(np.recoilTilt) > 0.002) {
        np.recoilTilt *= Math.exp(-12 * dt);
        np.body.rotation.z = np.recoilTilt;
    } else if (np.body.rotation.z !== 0) {
        np.recoilTilt = 0;
        np.body.rotation.z = 0;
    }
    if (np.squashTimer > 0) {
        np.squashTimer = Math.max(0, np.squashTimer - dt);
        np.body.scale.set(1.16, 0.84, 1.16);
    } else {
        np.body.scale.set(
            1 + (np.body.scale.x - 1) * Math.exp(-14 * dt),
            1 + (np.body.scale.y - 1) * Math.exp(-14 * dt),
            1 + (np.body.scale.z - 1) * Math.exp(-14 * dt)
        );
    }
}

export function createHitboxDebugPair(THREE, scene) {
    if (!THREE || !scene) return null;
    const hitboxWire = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(1.1, 1.35, 1.1)),
        new THREE.LineBasicMaterial({ color: 0xef4444 })
    );
    const hurtboxWire = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(1.3, 1.75, 1.3)),
        new THREE.LineBasicMaterial({ color: 0x22c55e })
    );
    hitboxWire.visible = false;
    hurtboxWire.visible = false;
    scene.add(hitboxWire, hurtboxWire);
    return { hitboxWire, hurtboxWire };
}

export function createLavaCoreGolemRig(THREE, scene = null) {
    if (!THREE) return null;
    const grp = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3a322e, roughness: 0.9, metalness: 0.15, flatShading: true });
    const lavaMat = new THREE.MeshStandardMaterial({ color: 0xff8c00, emissive: 0xff4500, emissiveIntensity: 1.8, roughness: 0.25 });
    const coreMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xff6b00, emissiveIntensity: 2.5, roughness: 0.1 });

    const torso = new THREE.Group();
    torso.position.y = 1.45;
    grp.add(torso);
    const chestMain = new THREE.Mesh(new THREE.DodecahedronGeometry(0.82, 0), stoneMat);
    chestMain.scale.set(1.15, 1.05, 0.85);
    chestMain.castShadow = true;
    torso.add(chestMain);

    for (const [vx, vy, vz, rz] of [[-0.35, 0.2, 0.55, 0.4], [0.32, -0.15, 0.55, -0.5], [0, 0.42, 0.52, 0.1]]) {
        const vein = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.14), lavaMat);
        vein.position.set(vx, vy, vz);
        vein.rotation.z = rz;
        torso.add(vein);
    }

    const coreOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), coreMat);
    coreOrb.position.set(-0.22, 0.02, 0.46);
    torso.add(coreOrb);

    const head = new THREE.Group();
    head.position.set(-0.08, 2.38, 0.12);
    grp.add(head);
    const headBlock = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.58, 0.68), stoneMat);
    headBlock.castShadow = true;
    head.add(headBlock);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (const ex of [-0.16, 0.16]) {
        const e = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.06), eyeMat);
        e.position.set(ex - 0.18, 0.05, 0.34);
        head.add(e);
    }

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.25, 1.85, 0.95);
    grp.add(leftArm);
    leftArm.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), stoneMat));
    const lFist = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.52), stoneMat);
    lFist.position.set(-0.15, -0.82, 0.12);
    lFist.castShadow = true;
    leftArm.add(lFist);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.25, 1.85, -0.85);
    grp.add(rightArm);
    rightArm.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), stoneMat));
    const rFist = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.52), stoneMat);
    rFist.position.set(-0.15, -0.82, -0.1);
    rFist.castShadow = true;
    rightArm.add(rFist);

    const legBase = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), stoneMat);
    legBase.position.y = 0.52;
    legBase.castShadow = true;
    grp.add(legBase);

    const desperationRing = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 1.45, 32),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    desperationRing.rotation.x = -Math.PI / 2;
    desperationRing.position.y = 0.08;
    desperationRing.visible = false;
    grp.add(desperationRing);

    if (scene) scene.add(grp);
    return { root: grp, torso, head, leftArm, rightArm, coreOrb, desperationRing, stoneMat, lavaMat, coreMat };
}

export function createTransientFxManager(THREE, scene) {
    if (!THREE || !scene) return null;
    const decals = [];
    const lightRings = [];
    const arcingLoots = [];
    const chunks = [];
    const telegraphs = [];
    const levelUpRings = [];
    let levelUpPillar = null;

    return {
        decals, lightRings, arcingLoots, chunks, telegraphs, levelUpRings,
        spawnTelegraphRing(x, z, radius = 2.4, duration = 1.0, colorHex = 0xef4444) {
            const grp = new THREE.Group();
            grp.position.set(x || 0, 0.05, z || 0);
            const outer = new THREE.Mesh(
                new THREE.RingGeometry(Math.max(0.1, radius - 0.12), radius, 32),
                new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
            );
            outer.rotation.x = -Math.PI / 2;
            const inner = new THREE.Mesh(
                new THREE.CircleGeometry(radius, 32),
                new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.25 })
            );
            inner.rotation.x = -Math.PI / 2;
            inner.scale.setScalar(0.05);
            grp.add(outer, inner);
            scene.add(grp);
            const t = { group: grp, inner, life: duration, maxLife: duration };
            telegraphs.push(t);
            return t;
        },
        triggerLevelUpPillarAndRings(pos) {
            if (levelUpPillar) scene.remove(levelUpPillar.mesh);
            const px = pos?.x || 0, pz = pos?.z || 0;
            const pillar = new THREE.Mesh(
                new THREE.CylinderGeometry(0.95, 1.35, 16, 20, 1, true),
                new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
            );
            pillar.position.set(px, 8, pz);
            scene.add(pillar);
            levelUpPillar = { mesh: pillar, life: 1.05, maxLife: 1.05 };
            for (let i = 0; i < 3; i++) {
                const rm = new THREE.Mesh(
                    new THREE.RingGeometry(0.65, 1.05, 36),
                    new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
                );
                rm.rotation.x = -Math.PI / 2;
                rm.position.set(px, 0.08, pz);
                scene.add(rm);
                levelUpRings.push({ mesh: rm, delay: i * 0.14, scale: 0.6, life: 0.95, maxLife: 0.95 });
            }
        },
        spawnDecal(x, y, z, colorHex = 0xdc2626) {
            const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85, depthWrite: false });
            const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.18 + Math.random() * 0.16, 10), mat);
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.set(x, (y ?? 0) + 0.05, z);
            scene.add(mesh);
            decals.push({ mesh, life: 4.5, maxLife: 4.5 });
            if (decals.length > 48) {
                const old = decals.shift();
                scene.remove(old.mesh);
            }
        },
        spawnLightRing(pos, colorHex = 0x6ee7b7, maxScale = 3.6, duration = 0.44) {
            const mat = new THREE.MeshBasicMaterial({
                color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.92,
                blending: THREE.AdditiveBlending, depthWrite: false
            });
            const mesh = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 28), mat);
            mesh.position.set(pos.x || 0, pos.y ?? 1.0, pos.z || 0);
            scene.add(mesh);
            lightRings.push({ mesh, t: 0, dur: duration, maxScale });
        },
        spawnShatterChunks(pos, rockColor = 0x574c3e, count = 10, emissiveHex = 0x000000, emissiveInt = 0) {
            const geo = new THREE.DodecahedronGeometry(0.2, 0);
            const mat = new THREE.MeshStandardMaterial({
                color: rockColor, emissive: emissiveHex, emissiveIntensity: emissiveInt, roughness: 0.88, flatShading: true
            });
            for (let i = 0; i < count; i++) {
                const m = new THREE.Mesh(geo, mat);
                const ang = (i / Math.max(1, count)) * Math.PI * 2;
                m.position.set((pos.x || 0) + Math.cos(ang) * 0.3, (pos.y ?? 0.7) + 0.4, (pos.z || 0) + Math.sin(ang) * 0.3);
                scene.add(m);
                chunks.push({
                    mesh: m, mat,
                    vel: new THREE.Vector3(Math.cos(ang) * 3.1, 2.8 + Math.random() * 2.4, Math.sin(ang) * 3.1),
                    rotVel: new THREE.Vector3(7, 8, 6),
                    life: 1.35, coolRate: emissiveInt > 0 ? 1.1 : 0
                });
            }
        },
        spawnArcingLoot(startPos, getTargetPos, colorHex = 0x22d3ee, onCollect = null) {
            const mat = new THREE.MeshStandardMaterial({
                color: colorHex, emissive: colorHex, emissiveIntensity: 1.45, roughness: 0.15
            });
            const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), mat);
            mesh.scale.set(0.75, 1.3, 0.75);
            const sp = new THREE.Vector3(startPos.x || 0, (startPos.y ?? 0) + 0.85, startPos.z || 0);
            mesh.position.copy(sp);
            scene.add(mesh);
            arcingLoots.push({
                mesh, t: 0, phase: 'rise', startPos: sp.clone(),
                peakPos: sp.clone().add(new THREE.Vector3(0, 1.45, 0)),
                getTargetPos, onCollect
            });
        },
        step(dt, camera, followPos = null) {
            if (levelUpPillar) {
                levelUpPillar.life -= dt;
                const ratio = Math.max(0, levelUpPillar.life / levelUpPillar.maxLife);
                if (followPos) { levelUpPillar.mesh.position.x = followPos.x || 0; levelUpPillar.mesh.position.z = followPos.z || 0; }
                levelUpPillar.mesh.scale.set(0.35 + ratio * 0.9, 1, 0.35 + ratio * 0.9);
                levelUpPillar.mesh.material.opacity = ratio * 0.78;
                if (levelUpPillar.life <= 0) { scene.remove(levelUpPillar.mesh); levelUpPillar = null; }
            }
            for (let i = levelUpRings.length - 1; i >= 0; i--) {
                const rg = levelUpRings[i];
                if (rg.delay > 0) { rg.delay -= dt; continue; }
                rg.life -= dt;
                rg.scale += dt * 10.5;
                rg.mesh.scale.setScalar(rg.scale);
                rg.mesh.material.opacity = Math.max(0, (rg.life / rg.maxLife) * 0.9);
                if (rg.life <= 0) { scene.remove(rg.mesh); levelUpRings.splice(i, 1); }
            }
            for (let i = telegraphs.length - 1; i >= 0; i--) {
                const tg = telegraphs[i];
                tg.life -= dt;
                const fill = 1 - Math.max(0, tg.life / Math.max(0.01, tg.maxLife));
                tg.inner.scale.setScalar(Math.max(0.05, fill));
                if (tg.life <= 0) { scene.remove(tg.group); telegraphs.splice(i, 1); }
            }
            for (let i = decals.length - 1; i >= 0; i--) {
                const dc = decals[i];
                dc.life -= dt;
                if (dc.life <= 0) { scene.remove(dc.mesh); decals.splice(i, 1); continue; }
                dc.mesh.material.opacity = Math.min(0.85, (dc.life / dc.maxLife) * 1.1);
            }
            for (let i = lightRings.length - 1; i >= 0; i--) {
                const r = lightRings[i];
                r.t += dt;
                const k = r.t / r.dur;
                if (k >= 1) { scene.remove(r.mesh); lightRings.splice(i, 1); continue; }
                r.mesh.scale.setScalar(1 + k * r.maxScale);
                r.mesh.material.opacity = (1 - k) * 0.9;
                if (camera) r.mesh.lookAt(camera.position);
            }
            for (let i = chunks.length - 1; i >= 0; i--) {
                const c = chunks[i];
                c.life -= dt;
                if (c.life <= 0) { scene.remove(c.mesh); chunks.splice(i, 1); continue; }
                c.vel.y -= 12 * dt;
                c.mesh.position.addScaledVector(c.vel, dt);
                c.mesh.rotation.x += c.rotVel.x * dt;
                c.mesh.rotation.y += c.rotVel.y * dt;
                if (c.mesh.position.y < 0.16) {
                    c.mesh.position.y = 0.16;
                    c.vel.y *= -0.32; c.vel.x *= 0.7; c.vel.z *= 0.7;
                }
                if (c.coolRate > 0) c.mat.emissiveIntensity = Math.max(0, c.mat.emissiveIntensity - c.coolRate * dt);
            }
            for (let i = arcingLoots.length - 1; i >= 0; i--) {
                const l = arcingLoots[i];
                l.t += dt;
                l.mesh.rotation.y += dt * 6;
                if (l.phase === 'rise') {
                    const k = Math.min(1, l.t / 0.38);
                    l.mesh.position.lerpVectors(l.startPos, l.peakPos, 1 - Math.pow(1 - k, 3));
                    if (k >= 1) { l.phase = 'arc'; l.t = 0; }
                } else {
                    const k = Math.min(1, l.t / 0.42);
                    const dst = typeof l.getTargetPos === 'function' ? l.getTargetPos() : l.startPos;
                    const endVec = new THREE.Vector3(dst.x || 0, (dst.y ?? 0) + 0.95, dst.z || 0);
                    const ctrl = l.peakPos.clone().lerp(endVec, 0.5).add(new THREE.Vector3(0, 1.3, 0));
                    const a = l.peakPos.clone().lerp(ctrl, k);
                    const b = ctrl.lerp(endVec, k);
                    l.mesh.position.lerpVectors(a, b, k);
                    if (k >= 1) {
                        scene.remove(l.mesh);
                        arcingLoots.splice(i, 1);
                        l.onCollect?.();
                    }
                }
            }
        }
    };
}

export function createBossCoverRocks(THREE, scene, origin = { x: 0, z: 0 }) {
    if (!THREE || !scene) return [];
    const offsets = [
        { x: -3.2, z: 1.8 },
        { x: 3.4, z: 1.4 },
        { x: 0.1, z: 3.6 }
    ];
    const rocks = [];
    for (const off of offsets) {
        const px = (origin.x || 0) + off.x;
        const pz = (origin.z || 0) + off.z;
        const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.95, 0),
            new THREE.MeshStandardMaterial({ color: 0x4b423d, roughness: 0.9, flatShading: true })
        );
        rock.scale.set(1.05, 1.3, 1.0);
        rock.position.set(px, -1.6, pz);
        rock.castShadow = true;
        rock.receiveShadow = true;
        scene.add(rock);
        rocks.push({ mesh: rock, pos: new THREE.Vector3(px, 0, pz), targetY: 0.85, radius: 1.1 });
    }
    return rocks;
}

export function createRuneCargoWagonMesh(THREE, opts = {}) {
    if (!THREE) return null;
    const themeHex = opts.color ?? (opts.theme === 'ironbark_amber' ? 0xfbbf24 : (opts.theme === 'pale_cap_violet' ? 0xc084fc : 0x38bdf8));
    const wagon = new THREE.Group();
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x332c3d, roughness: 0.45, metalness: 0.65 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.85 });
    const runeMat = new THREE.MeshStandardMaterial({ color: 0x241a2b, emissive: themeHex, emissiveIntensity: 0.6, roughness: 0.4 });
    const glowMat = new THREE.MeshBasicMaterial({ color: themeHex });

    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 5.2), ironMat);
    bed.position.y = 0.88;
    bed.castShadow = true;
    wagon.add(bed);

    for (const sx of [-1.22, 1.22]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.6, 4.9), woodMat);
        rail.position.set(sx, 1.35, 0);
        wagon.add(rail);
    }

    const rearCrate = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.8, 2.4), runeMat);
    rearCrate.position.set(0, 1.95, 0.9);
    rearCrate.castShadow = true;
    const frontCrate = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.35, 1.65), runeMat);
    frontCrate.position.set(0, 1.72, -1.35);
    frontCrate.castShadow = true;
    wagon.add(rearCrate, frontCrate);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), glowMat);
    crystal.position.set(0, 3.45, 0.7);
    wagon.add(crystal);

    const ringGeo = new THREE.TorusGeometry(0.46, 0.09, 8, 18);
    ringGeo.rotateY(Math.PI / 2);
    const wheels = [];
    for (const [wx, wy, wz] of [[-1.36, 0.52, 1.55], [1.36, 0.52, 1.55], [-1.36, 0.52, -1.55], [1.36, 0.52, -1.55]]) {
        const wg = new THREE.Group();
        wg.add(new THREE.Mesh(ringGeo, ironMat), new THREE.Mesh(ringGeo, glowMat));
        wg.children[1].scale.setScalar(0.65);
        wg.position.set(wx, wy, wz);
        wagon.add(wg);
        wheels.push(wg);
    }
    const engineBar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.2, 0.14), glowMat);
    engineBar.position.set(0, 0.88, 2.62);
    wagon.add(engineBar);

    const scale = opts.scale ?? 0.72;
    wagon.scale.setScalar(scale);
    wagon.userData.runeWagon = { crystal, wheels, themeHex };
    return wagon;
}

export const GatheringAndHitboxVfx = {
    createGatherableNodeMesh,
    syncGatherableNodeVisuals,
    stepGatherableNodeJuice,
    createHitboxDebugPair,
    createLavaCoreGolemRig,
    createBossCoverRocks,
    createRuneCargoWagonMesh,
    createTransientFxManager
};

export default GatheringAndHitboxVfx;


