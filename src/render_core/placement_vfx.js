// ============================================================================
// Dark Forest Engine - Kenshi-Inspired Procedural Outpost & 5-Step Placement VFX
// File: src/render_core/placement_vfx.js
// ============================================================================

const _PLACE_TEX_CACHE = new Map();
const _PLACE_MAT_CACHE = new Map();

export function getPlacementSharedMaterials(THREE) {
    if (!THREE) return null;
    if (_PLACE_MAT_CACHE.has(THREE)) return _PLACE_MAT_CACHE.get(THREE);

    const mkTex = (type) => {
        if (_PLACE_TEX_CACHE.has(type)) return _PLACE_TEX_CACHE.get(type);
        if (typeof document === 'undefined' || !THREE.CanvasTexture) return null;
        const c = document.createElement('canvas');
        c.width = 128; c.height = 128;
        const ctx = c.getContext?.('2d');
        if (!ctx || typeof ctx.fillRect !== 'function') return null;
        if (type === 'rust') {
            ctx.fillStyle = '#73422b'; ctx.fillRect(0, 0, 128, 128);
            for (let x = 0; x < 128; x += 8) {
                ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x, 0, 3, 128);
                ctx.fillStyle = 'rgba(255,190,130,0.08)'; ctx.fillRect(x + 3, 0, 2, 128);
            }
        } else {
            ctx.fillStyle = '#a68a6a'; ctx.fillRect(0, 0, 128, 128);
            ctx.fillStyle = 'rgba(55,42,30,0.22)';
            for (let y = 16; y < 128; y += 32) ctx.fillRect(0, y, 128, 2);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
        _PLACE_TEX_CACHE.set(type, tex);
        return tex;
    };

    const rustTex = mkTex('rust');
    const adobeTex = mkTex('adobe');
    const mats = {
        adobe: new THREE.MeshStandardMaterial({ map: adobeTex, color: 0xc9b08e, roughness: 0.92, metalness: 0.05 }),
        concrete: new THREE.MeshStandardMaterial({ map: adobeTex, color: 0x8f8375, roughness: 0.88, metalness: 0.1 }),
        rust: new THREE.MeshStandardMaterial({ map: rustTex, color: 0x9e5334, roughness: 0.78, metalness: 0.45 }),
        darkIron: new THREE.MeshStandardMaterial({ color: 0x3b332c, roughness: 0.65, metalness: 0.7 }),
        tarp: new THREE.MeshStandardMaterial({ color: 0xa86b3a, roughness: 0.9, metalness: 0.0 }),
        wood: new THREE.MeshStandardMaterial({ color: 0x5c4129, roughness: 0.9, metalness: 0.05 }),
        glowAmber: new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8c1a, emissiveIntensity: 0.25, roughness: 0.4 }),
        molten: new THREE.MeshStandardMaterial({ color: 0xff5511, emissive: 0xff3b00, emissiveIntensity: 0.35, roughness: 0.3 }),
        ghostValid: new THREE.MeshStandardMaterial({ color: 0x5be37d, emissive: 0x1d7a36, emissiveIntensity: 0.45, transparent: true, opacity: 0.52, roughness: 0.4, depthWrite: false }),
        ghostInvalid: new THREE.MeshStandardMaterial({ color: 0xf25244, emissive: 0x8c1912, emissiveIntensity: 0.5, transparent: true, opacity: 0.52, roughness: 0.4, depthWrite: false })
    };
    const reg = globalThis?.AssetRegistry || null;
    if (reg?.loadRootTextureImage && reg?.sliceAtlasTileTexture && reg?.ROOT_TEXTURE_SHEETS) {
        const bindRoot = (mat, sheetKey, opts) => {
            const fname = reg.ROOT_TEXTURE_SHEETS[sheetKey];
            if (!fname || !mat) return;
            reg.loadRootTextureImage(fname, (r) => {
                if (!r?.ok || !r.image) return;
                const tex = reg.sliceAtlasTileTexture(THREE, r.image, opts);
                if (tex) {
                    mat.map = tex;
                    mat.color.setHex(opts.tint ?? 0xffffff);
                    mat.needsUpdate = true;
                }
            });
        };
        bindRoot(mats.adobe, 'VILLAGE_HOUSE_STRIP', { crop: [0.02, 0.04, 0.96, 0.44], outWidth: 512, outHeight: 256, repeat: 2, srgb: true, tint: 0xe6d6c3 });
        bindRoot(mats.concrete, 'VILLAGE_WALL_4X4', { cols: 4, rows: 4, mosaic: [[0, 0], [1, 0], [2, 0], [3, 0]], tileSize: 512, repeat: 2, srgb: true, tint: 0xcbd5e1 });
        bindRoot(mats.rust, 'VILLAGE_HOUSE_STRIP', { crop: [0.02, 0.50, 0.96, 0.46], outWidth: 512, outHeight: 256, repeat: 2, srgb: true, tint: 0xd9a88f });
        bindRoot(mats.wood, 'WATCHPOST_TIMBER_ATLAS', { cols: 2, rows: 2, col: 0, row: 0, tileSize: 512, repeat: 2, srgb: true, tint: 0xd6bfa6 });
        bindRoot(mats.tarp, 'BOG_BOARDWALK_ATLAS', { cols: 2, rows: 2, col: 0, row: 0, tileSize: 512, repeat: 2, srgb: true, tint: 0xd4b48c });
        bindRoot(mats.darkIron, 'CRYPT_STAIRS_TRIM', { cols: 2, rows: 2, col: 0, row: 0, tileSize: 512, repeat: 2, srgb: true, tint: 0x64748b });
    }
    _PLACE_MAT_CACHE.set(THREE, mats);
    return mats;
}

export function buildKenshiStructureMesh(THREE, type = 'shack', opts = {}) {
    if (!THREE) return null;
    const isGhost = Boolean(opts.isGhost);
    const mats = getPlacementSharedMaterials(THREE);
    const group = new THREE.Group();
    const smokePoints = [];
    const glowMats = [];
    let turbine = null;

    const addPart = (geo, mat, pos, rot = [0, 0, 0], cast = !isGhost) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(pos[0], pos[1], pos[2]);
        m.rotation.set(rot[0], rot[1], rot[2]);
        m.castShadow = cast;
        m.receiveShadow = !isGhost;
        group.add(m);
        return m;
    };

    const localGlow = isGhost ? mats.ghostValid : mats.glowAmber.clone();
    const localMolten = isGhost ? mats.ghostValid : mats.molten.clone();
    if (!isGhost) glowMats.push(localGlow);

    if (type === 'shack') {
        addPart(new THREE.BoxGeometry(3.4, 0.35, 2.8), mats.concrete, [0, 0.175, 0]);
        addPart(new THREE.BoxGeometry(3.1, 1.9, 2.5), mats.adobe, [0, 1.25, 0]);
        addPart(new THREE.BoxGeometry(3.6, 0.18, 3.0), mats.rust, [0, 2.32, 0], [0.14, 0, 0]);
        addPart(new THREE.BoxGeometry(0.85, 1.45, 0.14), mats.darkIron, [0, 1.05, 1.25]);
        addPart(new THREE.BoxGeometry(1.7, 0.06, 0.95), mats.tarp, [0, 1.85, 1.65], [0.28, 0, 0]);
        addPart(new THREE.BoxGeometry(0.65, 0.32, 0.08), localGlow, [0.95, 1.45, 1.25], [0, 0, 0], false);
        addPart(new THREE.CylinderGeometry(0.16, 0.2, 1.5, 8), mats.darkIron, [1.05, 2.75, -0.75]);
        smokePoints.push(new THREE.Vector3(1.05, 3.55, -0.75));
    } else if (type === 'stormhouse') {
        addPart(new THREE.CylinderGeometry(2.85, 3.25, 0.45, 8), mats.concrete, [0, 0.225, 0], [0, Math.PI / 8, 0]);
        addPart(new THREE.CylinderGeometry(2.55, 2.95, 2.45, 8), mats.adobe, [0, 1.65, 0], [0, Math.PI / 8, 0]);
        addPart(new THREE.CylinderGeometry(2.65, 2.65, 0.35, 8), mats.concrete, [0, 2.95, 0], [0, Math.PI / 8, 0]);
        addPart(new THREE.BoxGeometry(2.2, 0.14, 2.2), mats.rust, [0, 3.12, 0]);
        addPart(new THREE.BoxGeometry(1.5, 1.8, 0.9), mats.concrete, [0, 1.15, 2.45]);
        addPart(new THREE.BoxGeometry(0.95, 1.5, 0.16), mats.darkIron, [0, 1.05, 2.88]);
        addPart(new THREE.BoxGeometry(1.2, 0.24, 0.1), localGlow, [0, 2.2, 2.55], [0, 0, 0], false);
        addPart(new THREE.CylinderGeometry(0.18, 0.22, 1.1, 8), mats.darkIron, [1.1, 3.45, -0.8]);
        smokePoints.push(new THREE.Vector3(1.1, 4.05, -0.8));
    } else if (type === 'watchtower') {
        addPart(new THREE.CylinderGeometry(1.9, 2.25, 0.55, 8), mats.concrete, [0, 0.275, 0]);
        addPart(new THREE.CylinderGeometry(1.35, 1.85, 5.2, 8), mats.adobe, [0, 3.1, 0]);
        addPart(new THREE.CylinderGeometry(2.15, 1.55, 0.6, 8), mats.concrete, [0, 5.8, 0]);
        addPart(new THREE.CylinderGeometry(1.35, 1.35, 1.4, 8), mats.rust, [0, 6.8, 0]);
        addPart(new THREE.ConeGeometry(1.65, 0.65, 8), mats.darkIron, [0, 7.82, 0]);
        addPart(new THREE.CylinderGeometry(1.39, 1.39, 0.28, 8), localGlow, [0, 6.95, 0], [0, 0, 0], false);
        addPart(new THREE.SphereGeometry(0.16, 8, 8), localGlow, [0.5, 9.0, -0.3], [0, 0, 0], false);
    } else if (type === 'windmill') {
        addPart(new THREE.CylinderGeometry(1.5, 1.7, 0.4, 6), mats.concrete, [0, 0.2, 0]);
        for (const [lx, lz] of [[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65]]) {
            addPart(new THREE.CylinderGeometry(0.08, 0.13, 6.4, 6), mats.rust, [lx * 0.7, 3.4, lz * 0.7], [lz * 0.09, 0, -lx * 0.09]);
        }
        addPart(new THREE.BoxGeometry(0.9, 0.85, 1.7), mats.rust, [0, 6.75, 0]);
        addPart(new THREE.BoxGeometry(0.28, 0.28, 0.28), localGlow, [0, 0.9, 0.95], [0, 0, 0], false);
        turbine = new THREE.Group();
        turbine.position.set(0, 6.75, 0.98);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.45, 8), mats.darkIron);
        hub.rotation.x = Math.PI / 2;
        turbine.add(hub);
        for (let i = 0; i < 3; i++) {
            const bp = new THREE.Group();
            bp.rotation.z = (i * Math.PI * 2) / 3;
            const bl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.7, 0.07), mats.adobe);
            bl.position.y = 1.45; bl.rotation.y = 0.22; bl.castShadow = !isGhost;
            bp.add(bl); turbine.add(bp);
        }
        group.add(turbine);
    } else if (type === 'post') {
        addPart(new THREE.CylinderGeometry(1.1, 1.35, 1.1, 6), mats.concrete, [0, 0.55, 0]);
        addPart(new THREE.BoxGeometry(1.4, 0.95, 0.14), mats.rust, [0, 1.1, 0.85], [-0.15, 0, 0]);
        addPart(new THREE.CylinderGeometry(0.18, 0.24, 3.6, 6), mats.darkIron, [0, 2.2, 0]);
        addPart(new THREE.BoxGeometry(0.38, 0.28, 0.32), localGlow, [0, 3.9, 0.18], [0.25, 0, 0], false);
    } else {
        addPart(new THREE.BoxGeometry(3.0, 0.4, 2.6), mats.concrete, [0, 0.2, 0]);
        addPart(new THREE.CylinderGeometry(1.05, 1.35, 2.2, 8), mats.darkIron, [0, 1.45, -0.1]);
        addPart(new THREE.CylinderGeometry(0.24, 0.3, 2.5, 8), mats.rust, [-0.55, 3.3, -0.35]);
        addPart(new THREE.CylinderGeometry(0.2, 0.26, 2.0, 8), mats.rust, [0.58, 3.0, -0.35]);
        smokePoints.push(new THREE.Vector3(-0.55, 4.6, -0.35), new THREE.Vector3(0.58, 4.05, -0.35));
        addPart(new THREE.BoxGeometry(0.95, 0.85, 0.35), localMolten, [0, 0.85, 1.1], [0, 0, 0], false);
        if (!isGhost) glowMats.push(localMolten);
    }

    if (isGhost) {
        group.traverse((ch) => {
            if (ch.isMesh) { ch.material = mats.ghostValid; ch.castShadow = false; ch.receiveShadow = false; }
        });
    }
    return { group, smokePoints, turbine, glowMats };
}

export function createGhostPreview(THREE, scene, type = 'shack', radius = 2.35) {
    if (!THREE || !scene) return null;
    const root = new THREE.Group();
    const built = buildKenshiStructureMesh(THREE, type, { isGhost: true });
    root.add(built.group);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x5be37d, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(Math.max(0.2, radius - 0.16), radius, 36), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(Math.max(0.2, radius - 0.16), 36), new THREE.MeshBasicMaterial({ color: 0x5be37d, transparent: true, opacity: 0.16, side: THREE.DoubleSide }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.06;
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 4), ringMat);
    arrow.rotation.x = Math.PI / 2; arrow.position.set(0, 0.18, radius + 0.55);
    root.add(ring, disc, arrow);
    root.visible = false;
    scene.add(root);
    return { root, model: built.group, ring, disc, arrow, type };
}

export function updateGhostPreview(THREE, ghost, opts = {}) {
    if (!ghost) return;
    ghost.root.visible = Boolean(opts.visible);
    if (!ghost.root.visible) return;
    if (opts.pos) ghost.root.position.set(opts.pos.x || 0, opts.pos.y || 0, opts.pos.z || 0);
    if (typeof opts.rotation === 'number') ghost.root.rotation.y = opts.rotation;
    if (typeof opts.elapsed === 'number' && ghost.ring) ghost.ring.rotation.z = opts.elapsed * 0.4;
    const mats = getPlacementSharedMaterials(THREE);
    const valid = opts.valid !== false;
    const targetMat = valid ? mats.ghostValid : mats.ghostInvalid;
    const hex = valid ? 0x5be37d : 0xf25244;
    ghost.model.traverse((ch) => { if (ch.isMesh) ch.material = targetMat; });
    ghost.ring.material.color.setHex(hex);
    ghost.disc.material.color.setHex(hex);
    ghost.arrow.material.color.setHex(hex);
}

export function createPlacementEffectsManager(THREE, scene, opts = {}) {
    if (!THREE || !scene) return null;
    const mats = getPlacementSharedMaterials(THREE);
    const dustParticles = [];
    const smokeParticles = [];
    const neighborLinks = [];
    const scrubBushes = opts.scrubBushes || [];
    const sampleHeight = opts.sampleHeight || (() => 0);

    return {
        dustParticles, smokeParticles, neighborLinks,
        spawnDustRing(center, radius = 2.2) {
            const count = Math.floor(14 + radius * 4);
            const geo = new THREE.DodecahedronGeometry(0.38, 0);
            for (let i = 0; i < count; i++) {
                const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
                const mat = new THREE.MeshStandardMaterial({ color: 0xd9b88c, roughness: 1.0, transparent: true, opacity: 0.78, flatShading: true });
                const puff = new THREE.Mesh(geo, mat);
                const r = radius * (0.72 + Math.random() * 0.25);
                puff.position.set(center.x + Math.cos(ang) * r, (center.y || 0) + 0.25, center.z + Math.sin(ang) * r);
                puff.scale.setScalar(0.55 + Math.random() * 0.5);
                scene.add(puff);
                const spd = 2.6 + Math.random() * 2.4;
                dustParticles.push({ mesh: puff, vel: new THREE.Vector3(Math.cos(ang) * spd, 1.3 + Math.random() * 1.4, Math.sin(ang) * spd), life: 0, maxLife: 0.65 + Math.random() * 0.45, scaleRate: 1.6 + Math.random() * 1.2 });
            }
            for (const b of scrubBushes) {
                const dx = b.x - center.x, dz = b.z - center.z, d = Math.hypot(dx, dz);
                if (d > 0.1 && d < radius + 4.8) {
                    const str = (1 - d / (radius + 4.8)) * 1.45;
                    b.velX += (dz / d) * str * 9.5;
                    b.velZ -= (dx / d) * str * 9.5;
                }
            }
        },
        spawnNeighborLink(fromStruct, toStruct, kind = 'fence', instant = false) {
            const grp = new THREE.Group();
            const pA = fromStruct.position, pB = toStruct.position;
            if (kind === 'cable') {
                const p1 = new THREE.Vector3(pA.x, (pA.y || 0) + (fromStruct.type === 'windmill' ? 4.8 : 2.6), pA.z);
                const p2 = new THREE.Vector3(pB.x, (pB.y || 0) + (toStruct.type === 'windmill' ? 4.8 : 2.6), pB.z);
                const mid = p1.clone().lerp(p2, 0.5); mid.y -= 0.95;
                const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
                const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.045, 5, false), mats.darkIron);
                cable.castShadow = true; cable.userData.threshold = 0.25;
                if (!instant) cable.scale.setScalar(0.01);
                grp.add(cable);
            } else if (kind === 'road') {
                const steps = Math.max(3, Math.floor(Math.hypot(pB.x - pA.x, pB.z - pA.z) / 1.1));
                const sMat = new THREE.MeshStandardMaterial({ color: 0x7d5d3b, roughness: 0.98 });
                for (let i = 0; i <= steps; i++) {
                    const t = i / steps;
                    const px = pA.x + (pB.x - pA.x) * t + Math.sin(t * Math.PI) * 0.35;
                    const pz = pA.z + (pB.z - pA.z) * t;
                    const py = sampleHeight(px, pz) + 0.04;
                    const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.06, 7), sMat);
                    slab.position.set(px, py, pz); slab.receiveShadow = true; slab.userData.threshold = t;
                    if (!instant) slab.scale.setScalar(0.01);
                    grp.add(slab);
                }
            } else {
                const dx = pB.x - pA.x, dz = pB.z - pA.z, totalD = Math.hypot(dx, dz) || 1;
                const nx = dx / totalD, nz = dz / totalD;
                const sD = (fromStruct.def?.radius || 2) + 0.35, eD = totalD - (toStruct.def?.radius || 2) - 0.35;
                if (eD > sD + 0.6) {
                    const span = eD - sD, cnt = Math.max(2, Math.floor(span / 1.8) + 1);
                    for (let i = 0; i < cnt; i++) {
                        const t = i / (cnt - 1), d = sD + span * t;
                        const px = pA.x + nx * d, pz = pA.z + nz * d, py = sampleHeight(px, pz);
                        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.05, 5), mats.darkIron);
                        post.position.set(px, py + 0.5, pz); post.castShadow = true; post.userData.threshold = t * 0.85;
                        if (!instant) post.scale.setScalar(0.01);
                        grp.add(post);
                    }
                }
            }
            scene.add(grp);
            const link = { group: grp, fromId: fromStruct.id, toId: toStruct.id, growProgress: instant ? 1 : 0 };
            neighborLinks.push(link);
            return link;
        },
        spawnSmokePuff(worldPos, isEmber = false) {
            const geo = isEmber ? new THREE.BoxGeometry(0.09, 0.09, 0.09) : new THREE.DodecahedronGeometry(0.24, 0);
            const mat = isEmber
                ? new THREE.MeshBasicMaterial({ color: 0xff942e, transparent: true, opacity: 0.95 })
                : new THREE.MeshStandardMaterial({ color: 0xbdb1a0, roughness: 1, transparent: true, opacity: 0.48, flatShading: true });
            const p = new THREE.Mesh(geo, mat);
            p.position.set(worldPos.x || 0, worldPos.y || 0, worldPos.z || 0);
            scene.add(p);
            smokeParticles.push({
                mesh: p,
                vel: new THREE.Vector3(0.42 + (Math.random() - 0.5) * 0.3, isEmber ? 1.8 + Math.random() : 1.0 + Math.random() * 0.5, (Math.random() - 0.5) * 0.3),
                life: 0, maxLife: isEmber ? 0.95 : 2.1, isEmber
            });
        },
        removeLinksForId(id) {
            for (let i = neighborLinks.length - 1; i >= 0; i--) {
                if (neighborLinks[i].fromId === id || neighborLinks[i].toId === id) {
                    scene.remove(neighborLinks[i].group);
                    neighborLinks.splice(i, 1);
                }
            }
        },
        step(dt, elapsed = 0, structures = []) {
            for (const st of structures) {
                if (st.lifeActive && st.turbine) {
                    st.turbineSpeed = (st.turbineSpeed || 0) + (2.2 - (st.turbineSpeed || 0)) * Math.min(1, dt * 1.4);
                    st.turbine.rotation.z -= st.turbineSpeed * dt;
                }
                if (st.lifeActive && st.smokePoints?.length) {
                    st.smokeTimer = (st.smokeTimer || 0) - dt;
                    if (st.smokeTimer <= 0) {
                        st.smokeTimer = st.def?.hasEmbers ? 0.25 : 0.45;
                        for (const lp of st.smokePoints) {
                            const wp = lp.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), st.rotation || 0).add(st.position);
                            this.spawnSmokePuff(wp, false);
                            if (st.def?.hasEmbers && Math.random() > 0.4) this.spawnSmokePuff(wp, true);
                        }
                    }
                }
            }
            for (let i = dustParticles.length - 1; i >= 0; i--) {
                const p = dustParticles[i]; p.life += dt; const r = p.life / p.maxLife;
                if (r >= 1) { scene.remove(p.mesh); dustParticles.splice(i, 1); continue; }
                p.mesh.position.addScaledVector(p.vel, dt);
                p.vel.multiplyScalar(Math.pow(0.08, dt));
                p.mesh.scale.addScalar(p.scaleRate * dt);
                p.mesh.material.opacity = 0.78 * (1 - r);
            }
            for (const link of neighborLinks) {
                if (link.growProgress < 1) {
                    link.growProgress = Math.min(1, link.growProgress + dt * 1.75);
                    link.group.children.forEach((ch) => {
                        const t = Math.max(0, Math.min(1, (link.growProgress - (ch.userData.threshold || 0)) / 0.25));
                        ch.scale.setScalar(t === 0 ? 0.001 : 1 - Math.pow(1 - t, 3));
                    });
                }
            }
            for (let i = smokeParticles.length - 1; i >= 0; i--) {
                const p = smokeParticles[i]; p.life += dt; const r = p.life / p.maxLife;
                if (r >= 1) { scene.remove(p.mesh); smokeParticles.splice(i, 1); continue; }
                p.mesh.position.addScaledVector(p.vel, dt);
                if (!p.isEmber) { p.mesh.scale.addScalar(dt * 0.65); p.mesh.material.opacity = 0.45 * (1 - r); }
                else p.mesh.material.opacity = 0.95 * (1 - r);
            }
            for (const b of scrubBushes) {
                b.velX += (-b.bendX * 28 - b.velX * 5.5) * dt;
                b.velZ += (-b.bendZ * 28 - b.velZ * 5.5) * dt;
                b.bendX += b.velX * dt; b.bendZ += b.velZ * dt;
                const br = Math.sin(elapsed * 1.6 + b.x * 0.4) * 0.04;
                b.mesh.rotation.x = Math.max(-0.85, Math.min(0.85, b.bendX + br));
                b.mesh.rotation.z = Math.max(-0.85, Math.min(0.85, b.bendZ));
            }
        }
    };
}

export function createWeavePortalMesh(THREE, portal = {}) {
    const isPurple = portal.type === 'PURPLE_POCKET' || portal.color === 'purple';
    const root = new THREE.Group();
    root.userData = { portalId: portal.id, portalType: portal.type || 'BLUE_TAVERN', isPurple };

    const frameMat = new THREE.MeshStandardMaterial({
        color: isPurple ? 0x2e1065 : 0x1e293b,
        roughness: 0.72,
        metalness: 0.35
    });
    const runeHex = isPurple ? 0xc084fc : 0x38bdf8;
    const coreHex = isPurple ? 0x9333ea : 0x0ea5e9;

    const pillarGeo = new THREE.BoxGeometry(0.38, 3.6, 0.42);
    const pL = new THREE.Mesh(pillarGeo, frameMat); pL.position.set(-1.32, 1.8, 0);
    const pR = new THREE.Mesh(pillarGeo, frameMat); pR.position.set(1.32, 1.8, 0);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.42, 0.52), frameMat);
    lintel.position.set(0, 3.65, 0);

    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.18, 0.08, 10, 28),
        new THREE.MeshBasicMaterial({ color: runeHex, transparent: true, opacity: 0.9 })
    );
    ring.position.set(0, 1.85, 0);

    // Bi-directional translucent scrying mirror for Purple, swirling vortex for Blue
    const lensMat = new THREE.MeshBasicMaterial({
        color: coreHex,
        transparent: true,
        opacity: isPurple ? 0.34 : 0.48,
        side: THREE.DoubleSide,
        depthWrite: false
    });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(1.12, 24), lensMat);
    lens.position.set(0, 1.85, 0);

    const innerOrbs = [];
    if (isPurple) {
        // Floating pocket-dimension storage relics visible when scrying through the aperture
        const orbMat = new THREE.MeshBasicMaterial({ color: 0xe9d5ff });
        for (let i = 0; i < 3; i++) {
            const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), orbMat);
            orb.position.set((i - 1) * 0.44, 1.8 + (i % 2) * 0.25, 0.02);
            root.add(orb);
            innerOrbs.push(orb);
        }
    }

    root.add(pL, pR, lintel, ring, lens);
    root.userData.ring = ring;
    root.userData.lens = lens;
    root.userData.innerOrbs = innerOrbs;
    return root;
}

export function updateWeavePortalMesh(group, portal, timeSec = 0) {
    if (!group) return;
    const isPurple = Boolean(group.userData?.isPurple);
    if (group.userData?.ring) {
        group.userData.ring.rotation.z = timeSec * (isPurple ? -0.9 : 1.35);
    }
    if (group.userData?.lens) {
        const s = 1.0 + Math.sin(timeSec * 2.8) * 0.04;
        group.userData.lens.scale.set(s, s, 1);
    }
    const orbs = group.userData?.innerOrbs || [];
    for (let i = 0; i < orbs.length; i++) {
        orbs[i].rotation.y = timeSec * 1.4 + i;
        orbs[i].position.y = 1.85 + Math.sin(timeSec * 2.1 + i * 2.0) * 0.22;
    }
    if (portal) {
        group.visible = Boolean(portal.active);
    }
}

export function createGrimoireTomeMesh(THREE, opts = {}) {
    if (!THREE) return null;
    const root = new THREE.Group();
    root.userData = { isGrimoire: true, openAmt: opts.open ? 1 : 0 };

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.25 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x2e1065, roughness: 0.62, metalness: 0.18 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.85, emissive: 0x78350f, emissiveIntensity: 0.25 });
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xf5e9d0, roughness: 0.88, metalness: 0.02 });
    const runeMat = new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });

    let pedestalGroup = null;
    if (opts.withPedestal) {
        pedestalGroup = new THREE.Group();
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 0.18, 8), stoneMat);
        plinth.position.y = 0.09;
        const column = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.30, 0.78, 8), stoneMat);
        column.position.y = 0.56;
        const lectern = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.54), stoneMat);
        lectern.position.set(0, 0.97, 0);
        lectern.rotation.x = 0.28;
        const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.025, 8, 24), runeMat);
        rimRing.rotation.x = Math.PI / 2;
        rimRing.position.y = 0.19;
        pedestalGroup.add(plinth, column, lectern, rimRing);
        root.add(pedestalGroup);
    }

    const scale = opts.scale ?? 1.0;
    const bookGroup = new THREE.Group();
    bookGroup.position.set(0, opts.withPedestal ? 1.16 : 0, 0);
    bookGroup.rotation.x = opts.withPedestal ? 0.28 : 0;
    bookGroup.scale.setScalar(scale);

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.52), leatherMat);
    spine.position.set(-0.18, 0.025, 0);
    const backCover = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.024, 0.52), leatherMat);
    backCover.position.set(0.01, -0.01, 0);
    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.016, 0.54), brassMat);
    backTrim.position.set(0.01, -0.016, 0);

    for (let i = -2; i <= 2; i++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.098, 0.024), brassMat);
        rib.position.set(-0.18, 0.025, i * 0.105);
        bookGroup.add(rib);
    }

    const pageRight = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.048, 0.48), pageMat);
    pageRight.position.set(0.01, 0.024, 0);
    const runePageLine = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.34), glowMat);
    runePageLine.rotation.x = -Math.PI / 2;
    runePageLine.position.set(0.01, 0.050, 0);

    const frontHinge = new THREE.Group();
    frontHinge.position.set(-0.17, 0.052, 0);
    const frontCover = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.024, 0.52), leatherMat);
    frontCover.position.set(0.18, 0.012, 0);
    const coverSeal = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 8, 20), runeMat);
    coverSeal.rotation.x = -Math.PI / 2;
    coverSeal.position.set(0.19, 0.026, 0);
    const coverGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), runeMat);
    coverGem.position.set(0.19, 0.032, 0);
    const pageLeft = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.034, 0.48), pageMat);
    pageLeft.position.set(0.18, -0.014, 0);
    frontHinge.add(frontCover, coverSeal, coverGem, pageLeft);

    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.016, 8, 28), runeMat);
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.set(0, 0.34, 0);
    const haloInner = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 6), glowMat);
    haloInner.rotation.x = -Math.PI / 2;
    haloInner.position.set(0, 0.34, 0);

    bookGroup.add(spine, backCover, backTrim, pageRight, runePageLine, frontHinge, haloRing, haloInner);
    root.add(bookGroup);

    root.userData.pedestalGroup = pedestalGroup;
    root.userData.bookGroup = bookGroup;
    root.userData.frontHinge = frontHinge;
    root.userData.haloRing = haloRing;
    root.userData.haloInner = haloInner;
    root.userData.runePageLine = runePageLine;
    root.userData.baseBookY = opts.withPedestal ? 1.16 : 0;
    return root;
}

export function updateGrimoireTomeMesh(group, opts = {}, timeSec = 0) {
    if (!group || !group.userData?.bookGroup) return;
    const openTarget = opts.open ? 1 : 0;
    const curOpen = group.userData.openAmt ?? 0;
    const nextOpen = curOpen + (openTarget - curOpen) * Math.min(1, (opts.dt || 0.016) * 7.5);
    group.userData.openAmt = nextOpen;

    const { bookGroup, frontHinge, haloRing, haloInner, runePageLine, baseBookY } = group.userData;
    const hoverAmp = opts.held ? 0.05 : 0.035;
    bookGroup.position.y = (baseBookY ?? 0) + Math.sin(timeSec * 2.4) * hoverAmp + nextOpen * 0.08;
    if (frontHinge) {
        frontHinge.rotation.z = nextOpen * (Math.PI * 0.86);
    }
    if (runePageLine?.material) {
        runePageLine.material.opacity = 0.12 + nextOpen * (0.48 + Math.sin(timeSec * 5.0) * 0.16);
    }
    if (haloRing && haloInner) {
        const showHalo = nextOpen > 0.18 || Boolean(opts.casting);
        haloRing.visible = showHalo;
        haloInner.visible = showHalo;
        if (showHalo) {
            const s = (0.45 + nextOpen * 0.65) * (1 + Math.sin(timeSec * 3.8) * 0.06);
            haloRing.scale.set(s, s, 1);
            haloRing.rotation.z = timeSec * 1.4;
            haloInner.scale.set(s, s, 1);
            haloInner.rotation.z = -timeSec * 1.9;
        }
    }
}

export const PlacementVfx = {
    getPlacementSharedMaterials,
    buildKenshiStructureMesh,
    createGhostPreview,
    updateGhostPreview,
    createPlacementEffectsManager,
    createWeavePortalMesh,
    updateWeavePortalMesh,
    createGrimoireTomeMesh,
    updateGrimoireTomeMesh
};

export default PlacementVfx;


