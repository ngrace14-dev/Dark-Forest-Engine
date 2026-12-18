// === [MODULE: 03_vfx_and_combat.js] — Dummies, Particles, 7-Step Lightning, Anime Impact & Hit Pipeline ===

const dummies = [], particles = [], shockwaves = [], projectiles = [], bullets = [], lightningBolts = [], persistentMess = [];
function createHealthBarDOM() {
    const wrap = document.createElement('div'); wrap.className = 'hp-bar-wrap';
    const drain = document.createElement('div'); drain.className = 'hp-bar-drain'; drain.style.width = 'calc(100% - 4px)';
    const fill = document.createElement('div'); fill.className = 'hp-bar-fill'; fill.style.width = '100%';
    wrap.append(drain, fill); hudOverlay.appendChild(wrap); return { wrap, fill, drain };
}
function spawnDummy(x = 1.9, z = 0, maxHp = 100) {
    const group = buildPrimitiveCapsule(0x8b5cf6, 0.44, 0.78); group.position.set(x, 0, z);
    const burnShell = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.48, 1.35, 16), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, wireframe: true }));
    burnShell.position.y = 0.85; group.add(burnShell);
    const stunStars = new THREE.Group(); stunStars.position.y = 1.9; stunStars.visible = false;
    const sMat = new THREE.MeshBasicMaterial({ color: 0xfef08a }), sGeo = new THREE.OctahedronGeometry(0.08, 0);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2, m = new THREE.Mesh(sGeo, sMat); m.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42); stunStars.add(m); }
    group.add(stunStars); scene.add(group);
    const d = { group, burnShell, stunStars, hp: maxHp, maxHp, home: new THREE.Vector3(x, 0, z), vel: new THREE.Vector3(), flashTimer: 0, flinchTilt: 0, squashTimer: 0, burnTimer: 0, burnTick: 0, stunTimer: 0, ragdollTimer: 0, respawnTimer: 0, dead: false, bar: createHealthBarDOM() };
    dummies.push(d);
    if (typeof planarShadows !== 'undefined' && planarShadows) {
        planarShadows.registerActor(`cjs_dummy_${dummies.length}`, group, { getFloorOrigin: () => ({ x: group.position.x, y: 0, z: group.position.z }) });
    }
    return d;
}
const earthMagicSys = (typeof CampgroundVfx !== 'undefined') ? CampgroundVfx.createEarthMagicSystem(THREE, {
    scene, camera, screenFxLayer: hudOverlay,
    onShake: (tr) => { screenShake = Math.max(screenShake, tr * 0.45); },
    onHitStop: (sec) => { hitstopTimer = Math.max(hitstopTimer, sec); },
    onHit: ({ dmg, isCrit, hitPos, dir, knockup }) => {
        if (typeof groundEffectSub !== 'undefined' && groundEffectSub && hitPos) {
            groundEffectSub.applyGroundSurfaceStamp(hitPos, isCrit ? 2.4 : 1.5, 'Surface.ScorchedAsh');
        }
        for (const d of dummies) {
            if (!d.dead && Math.hypot(d.group.position.x - hitPos.x, d.group.position.z - hitPos.z) < 2.2 * state.params.reach) {
                d.hp = Math.max(0, d.hp - dmg);
                const pct = (d.hp / d.maxHp) * 100;
                d.bar.fill.style.width = `${pct}%`; setTimeout(() => { d.bar.drain.style.width = `calc(${pct}% - 4px)`; }, 130);
                d.flashTimer = 0.1; d.group.userData.mat.emissive.setHex(0xffffff);
                if (knockup) { d.vel.set(dir.x * (isCrit ? 5.8 : 1.8), isCrit ? 10.2 : 6.6, dir.z * (isCrit ? 5.8 : 1.8)); d.stunTimer = isCrit ? 3.0 : 2.2; }
                if (d.hp <= 0) { d.dead = true; d.group.visible = false; d.respawnTimer = 1.4; d.bar.wrap.style.opacity = '0'; }
            }
        }
    }
}) : null;
function spawnDamagePopup(worldPos, amount, isCrit = false, colorHex = '#fbbf24') {
    const p = worldPos.clone().project(camera); if (p.z > 1) return;
    const el = document.createElement('div'); el.className = 'dmg-popup mono';
    el.style.left = `${(p.x * 0.5 + 0.5) * window.innerWidth + (Math.random() - 0.5) * 20}px`;
    el.style.top = `${(-p.y * 0.5 + 0.5) * window.innerHeight - 16}px`;
    el.style.color = isCrit ? '#fb7185' : colorHex; el.style.fontSize = isCrit ? '22px' : '15px';
    el.textContent = isCrit ? `CRIT! ${Math.round(amount)}` : `${Math.round(amount)}`;
    hudOverlay.appendChild(el); setTimeout(() => el.remove(), 750);
}
function spawnParticles(origin, dir, count = 14, colorHex = 0xfbbf24, speedScale = 1.0, gravity = 16) {
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colorHex })); mesh.position.copy(origin);
        const spread = new THREE.Vector3((Math.random() - 0.5) * 1.4, Math.random() * 0.9 + 0.25, (Math.random() - 0.5) * 1.4);
        const vel = dir.clone().multiplyScalar(3.5 + Math.random() * 4.5).add(spread.multiplyScalar(3.2)).multiplyScalar(speedScale);
        scene.add(mesh); particles.push({ mesh, vel, life: 0.42 + Math.random() * 0.28, maxLife: 0.65, gravity });
    }
}
function spawnShockwave(pos, maxRadius = 2.2, colorHex = 0xf97316) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.34, 32), new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }));
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(pos.x, 0.04, pos.z); scene.add(mesh);
    shockwaves.push({ mesh, life: 0, duration: 0.28, maxRadius });
}
function addPersistentMess(mesh) {
    scene.add(mesh); persistentMess.push(mesh);
    while (persistentMess.length > 160) scene.remove(persistentMess.shift());
    const lbl = document.getElementById('mess-count'); if (lbl) lbl.textContent = `Floor Mess: ${persistentMess.length} items`;
}
function clearFloorMess() {
    while (persistentMess.length > 0) scene.remove(persistentMess.pop());
    const lbl = document.getElementById('mess-count'); if (lbl) lbl.textContent = 'Floor Mess: 0 items';
}
function buildTaperedRibbonMesh(points, radii, colorHex, opacity = 1.0) {
    if (points.length < 2) return null;
    const verts = [], indices = [], camDir = new THREE.Vector3(); camera.getWorldDirection(camDir);
    for (let i = 0; i < points.length; i++) {
        const p = points[i], next = points[Math.min(i + 1, points.length - 1)], prev = points[Math.max(i - 1, 0)];
        const side = new THREE.Vector3().crossVectors(next.clone().sub(prev).normalize(), camDir).normalize().multiplyScalar(radii[i]);
        verts.push(p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z);
        if (i < points.length - 1) { const b = i * 2; indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setIndex(indices);
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
}
function spawn7StepLightning(startPos, endPos) {
    const frames = [], segs = 8, axis = endPos.clone().sub(startPos);
    const perpA = new THREE.Vector3(-axis.z, 0, axis.x).normalize(); if (perpA.lengthSq() < 0.01) perpA.set(1, 0, 0);
    const perpB = new THREE.Vector3().crossVectors(axis, perpA).normalize();
    for (let f = 0; f < 5; f++) {
        const fg = new THREE.Group(), fade = 1 - f / 5, pts = [], bends = [];
        for (let i = 0; i <= segs; i++) {
            const t = i / segs, base = startPos.clone().lerp(endPos, t), amp = Math.sin(t * Math.PI) * (state.bolt.s2 ? 0.68 : 0.24);
            if (i > 0 && i < segs) {
                const sign = (i % 2 === 0 ? 1 : -1) * (state.bolt.s2 ? 1.25 : 0.6);
                base.addScaledVector(perpA, (sign * (0.55 + Math.random() * 0.65)) * amp).addScaledVector(perpB, (Math.random() - 0.5) * amp * 0.7);
                bends.push(1.5);
            } else bends.push(0.45);
            pts.push(base);
        }
        const chunks = f < 3 ? [{ pts, bends }] : pts.slice(0, -1).map((_, i) => i % 2 === 0 ? { pts: [pts[i], pts[i + 1]], bends: [bends[i], bends[i + 1]] } : null).filter(Boolean);
        for (const ch of chunks) {
            const bw = f === 0 ? 0.09 : 0.06 * fade, radii = ch.bends.map(b => state.bolt.s3 ? bw * b : bw * 0.7);
            if (state.bolt.s4) { const m4 = buildTaperedRibbonMesh(ch.pts, radii.map(r => r * 4.4), 0x1d4ed8, 0.2 * fade); if (m4) fg.add(m4); }
            if (state.bolt.s5) { const m5 = buildTaperedRibbonMesh(ch.pts, radii.map(r => r * 2.2), 0x38bdf8, 0.48 * fade); if (m5) fg.add(m5); }
            if (state.bolt.s1) { const m1 = buildTaperedRibbonMesh(ch.pts, radii, 0x60a5fa, 0.85 * fade); if (m1) fg.add(m1); }
            if (state.bolt.s7) { const m7 = buildTaperedRibbonMesh(ch.pts, radii.map(r => r * 0.48), 0xffffff, 0.98 * fade); if (m7) fg.add(m7); }
        }
        if (state.bolt.s6 && f < 4) for (let a = 0; a < 3; a++) {
            const o = pts[1 + Math.floor(Math.random() * (pts.length - 2))].clone(), m = o.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.7)), tip = m.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5));
            const arc = buildTaperedRibbonMesh([o, m, tip], [0.045 * fade, 0.022 * fade, 0.003], 0x7dd3fc, 0.85 * fade); if (arc) fg.add(arc);
        }
        fg.visible = (f === 0); scene.add(fg); frames.push(fg);
    }
    let flashLight = null;
    if (state.bolt.s7) { flashLight = new THREE.PointLight(0x7dd3fc, 3.6, 9); flashLight.position.copy(endPos).add(new THREE.Vector3(0, 0.8, 0)); scene.add(flashLight); }
    lightningBolts.push({ frames, flashLight, timer: 0, frameDuration: 0.05 });
    if (typeof smallMagic !== 'undefined' && smallMagic?.strokes) {
        smallMagic.strokes.earth(endPos, [0.45, 0.82, 1.0], { far: 2.0, many: 5 });
        smallMagic.strokes.crawl(endPos, [0.55, 0.88, 1.0], { r: 0.48, low: 0.1, high: 1.4, lasts: 0.42 });
    }
}
let hitstopTimer = 0, screenShake = 0;
const animeImpact = { active: false, timer: 0, duration: 0.14, screenX: 0.5, screenY: 0.5, spikes: [] };
function triggerAnimeImpact(worldHitPos) {
    if (!(state.anime.freeze || state.anime.silhouette || state.anime.invert || state.anime.burstLines || state.anime.punchIn)) return;
    const proj = worldHitPos.clone().project(camera);
    animeImpact.screenX = (proj.x * 0.5 + 0.5) * animeCanvas.width; animeImpact.screenY = (-proj.y * 0.5 + 0.5) * animeCanvas.height;
    animeImpact.active = true; animeImpact.timer = 0;
    if (state.anime.freeze) hitstopTimer = Math.max(hitstopTimer, 0.14);
    if (state.anime.punchIn) currentFovOffset = -11.5;
    animeImpact.spikes = Array.from({ length: 46 }, (_, i) => ({ ang: (i / 46) * Math.PI * 2 + (Math.random() - 0.5) * 0.09, innerR: 75 + Math.random() * 85, spread: 0.035 + Math.random() * 0.065, isRed: i % 9 === 0 }));
}
function apply3DSilhouetteColors(mode) {
    if (mode === 'normal') {
        scene.background.copy(DEFAULT_BG); floorMesh.visible = true; gridHelper.visible = true; wallGroup.visible = true;
        player.group.userData.mat.color.copy(player.group.userData.baseColor); player.group.userData.mat.emissive.setHex(0x000000);
        weaponSharedMat.color.setHex(0xe2e8f0); weaponSharedMat.emissive.setHex(0x000000);
        for (const d of dummies) if (!d.dead) { d.group.userData.mat.color.copy(d.group.userData.baseColor); d.group.userData.mat.emissive.setHex(d.flashTimer > 0 ? 0xffffff : 0x000000); }
        return;
    }
    const bgHex = mode === 'blackOnWhite' ? 0xffffff : 0x000000, fgHex = mode === 'blackOnWhite' ? 0x000000 : 0xffffff;
    scene.background.setHex(bgHex); floorMesh.visible = false; gridHelper.visible = false; wallGroup.visible = false;
    player.group.userData.mat.color.setHex(fgHex); player.group.userData.mat.emissive.setHex(fgHex);
    weaponSharedMat.color.setHex(fgHex); weaponSharedMat.emissive.setHex(fgHex);
    for (const d of dummies) { d.group.userData.mat.color.setHex(fgHex); d.group.userData.mat.emissive.setHex(fgHex); }
}
function renderAnimeOverlay(dt) {
    animeCtx.clearRect(0, 0, animeCanvas.width, animeCanvas.height);
    if (!animeImpact.active) return;
    animeImpact.timer += dt;
    const progress = animeImpact.timer / animeImpact.duration;
    if (progress >= 1) { animeImpact.active = false; apply3DSilhouetteColors('normal'); return; }
    const secondHalf = progress > 0.48;
    let silMode = 'normal';
    if (state.anime.silhouette && !secondHalf) silMode = 'blackOnWhite';
    else if (state.anime.invert && secondHalf) silMode = 'whiteOnBlack';
    else if (state.anime.silhouette) silMode = 'blackOnWhite';
    else if (state.anime.invert) silMode = 'whiteOnBlack';
    apply3DSilhouetteColors(silMode);
    const cx = animeImpact.screenX, cy = animeImpact.screenY, maxR = Math.hypot(animeCanvas.width, animeCanvas.height);
    if (state.anime.burstLines) {
        const spikeColor = silMode === 'whiteOnBlack' ? '#ffffff' : '#090d16';
        for (const sp of animeImpact.spikes) {
            animeCtx.beginPath(); animeCtx.moveTo(cx + Math.cos(sp.ang) * sp.innerR, cy + Math.sin(sp.ang) * sp.innerR);
            animeCtx.lineTo(cx + Math.cos(sp.ang - sp.spread) * maxR, cy + Math.sin(sp.ang - sp.spread) * maxR);
            animeCtx.lineTo(cx + Math.cos(sp.ang + sp.spread) * maxR, cy + Math.sin(sp.ang + sp.spread) * maxR);
            animeCtx.closePath(); animeCtx.fillStyle = sp.isRed ? '#ef4444' : spikeColor; animeCtx.fill();
        }
    }
    if (state.anime.secret && progress > 0.36 && progress < 0.68) {
        animeCtx.save(); animeCtx.translate(cx, cy);
        const fg = silMode === 'blackOnWhite' ? '#090d16' : '#ffffff'; animeCtx.strokeStyle = fg; animeCtx.fillStyle = fg; animeCtx.lineWidth = 5;
        if (state.anime.motif === 'crest') {
            animeCtx.rotate(-0.45); animeCtx.beginPath(); animeCtx.moveTo(-160, 0); animeCtx.lineTo(0, -24); animeCtx.lineTo(160, 0); animeCtx.lineTo(0, 24); animeCtx.closePath(); animeCtx.fill();
        } else if (state.anime.motif === 'skull') {
            animeCtx.beginPath(); animeCtx.arc(0, -12, 42, 0, Math.PI * 2); animeCtx.fill(); animeCtx.fillRect(-22, 20, 44, 24);
            animeCtx.fillStyle = silMode === 'blackOnWhite' ? '#ffffff' : '#000000'; animeCtx.beginPath(); animeCtx.arc(-15, -12, 10, 0, Math.PI * 2); animeCtx.arc(15, -12, 10, 0, Math.PI * 2); animeCtx.fill();
        } else if (state.anime.motif === 'kanji') {
            animeCtx.font = '900 110px Inter, sans-serif'; animeCtx.textAlign = 'center'; animeCtx.textBaseline = 'middle'; animeCtx.fillText('斬', 0, 0);
        } else if (state.anime.motif === 'eyes') {
            animeCtx.fillStyle = '#ef4444'; animeCtx.beginPath();
            animeCtx.moveTo(-85, -15); animeCtx.quadraticCurveTo(-45, -42, -12, -8); animeCtx.quadraticCurveTo(-45, 4, -85, -15);
            animeCtx.moveTo(85, -15); animeCtx.quadraticCurveTo(45, -42, 12, -8); animeCtx.quadraticCurveTo(45, 4, 85, -15); animeCtx.fill();
        }
        animeCtx.restore();
    }
}
function applyHitToDummy(dummy, baseDmg, hitDir, sourceType = 'melee') {
    if (dummy.dead) return;
    let isCrit = false, dmg = baseDmg;
    if (sourceType === 'magic' && state.magic.numbers && Math.random() < 0.26) { isCrit = true; dmg *= 2.8; }
    dummy.hp = Math.max(0, dummy.hp - dmg);
    const hitPoint = dummy.group.position.clone().add(new THREE.Vector3(0, 0.9, 0)), weight = state.params.weight;
    const pct = (dummy.hp / dummy.maxHp) * 100;
    dummy.bar.fill.style.width = `${pct}%`; setTimeout(() => { dummy.bar.drain.style.width = `calc(${pct}% - 4px)`; }, 130);
    if (sourceType === 'melee') {
        if (state.hit.flash) { dummy.flashTimer = 0.095; dummy.group.userData.mat.emissive.setHex(0xffffff); }
        if (state.hit.sound) audio.playWhack(weight);
        if (state.hit.particles) spawnParticles(hitPoint, hitDir, 15, 0xfbbf24, weight);
        if (state.hit.knockback) { dummy.vel.addScaledVector(hitDir, 7.2 * weight); player.vel.addScaledVector(hitDir, -2.4 * weight); dummy.flinchTilt = 0.35; }
        if (state.hit.shakeFreeze) { screenShake = Math.max(screenShake, 0.24 * weight); hitstopTimer = Math.max(hitstopTimer, 0.055); }
        if (state.bolt.onHit) { spawn7StepLightning(hitPoint.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 5.2, (Math.random() - 0.5) * 0.8)), hitPoint); audio.playZap(); }
        spawnDamagePopup(hitPoint, dmg, false, '#fde047'); triggerAnimeImpact(hitPoint);
    }
    if (sourceType === 'magic') {
        if (state.magic.burst) { spawnParticles(hitPoint, hitDir, 22, 0xf97316, 1.3, 12); spawnShockwave(dummy.group.position, 2.3 * state.params.reach, 0xfbbf24); }
        if (state.magic.reaction) { dummy.flashTimer = 0.11; dummy.group.userData.mat.emissive.setHex(0xffffff); dummy.flinchTilt = 0.48; dummy.vel.addScaledVector(hitDir, 6.2 * weight); }
        if (state.magic.sound) audio.playMagicBoom();
        if (state.magic.aftermath) dummy.burnTimer = 2.6;
        if (state.magic.numbers) spawnDamagePopup(hitPoint, dmg, isCrit, '#fb923c');
        screenShake = Math.max(screenShake, isCrit ? 0.34 : 0.2);
    }
    if (sourceType === 'bolt') {
        if (state.hit.flash) { dummy.flashTimer = 0.1; dummy.group.userData.mat.emissive.setHex(0xffffff); }
        dummy.flinchTilt = 0.32; dummy.vel.addScaledVector(hitDir, 4.2);
        spawnParticles(hitPoint, new THREE.Vector3(0, 1, 0), 12, 0x38bdf8, 0.9); spawnDamagePopup(hitPoint, dmg, false, '#38bdf8');
    }
    if (sourceType === 'gun') {
        if (state.gun.hit) { dummy.flashTimer = 0.075; dummy.group.userData.mat.emissive.setHex(0xffffff); dummy.squashTimer = 0.12; dummy.flinchTilt = 0.26; dummy.vel.addScaledVector(hitDir, 3.8 * weight); }
        if (state.gun.sound) audio.playBodyThud();
        if (state.gun.bloodShells) {
            spawnParticles(hitPoint, hitDir, 7, 0xdc2626, 0.85, 22);
            const splat = new THREE.Mesh(new THREE.CircleGeometry(0.14 + Math.random() * 0.22, 10), new THREE.MeshBasicMaterial({ color: 0x991b1b, side: THREE.DoubleSide }));
            if (dummy.group.position.x > WALL_X - 1.6 && Math.random() < 0.55) { splat.rotation.y = -Math.PI / 2; splat.position.set(WALL_X - 0.02, 0.5 + Math.random() * 1.4, dummy.group.position.z + (Math.random() - 0.5) * 0.9); }
            else { splat.rotation.x = -Math.PI / 2; splat.position.set(Math.min(WALL_X - 0.2, dummy.group.position.x + 0.3 + Math.random() * 1.1), 0.015 + Math.random() * 0.005, dummy.group.position.z + (Math.random() - 0.5) * 0.9); }
            addPersistentMess(splat);
        }
        spawnDamagePopup(hitPoint, dmg, false, '#fca5a5');
    }
    if (dummy.hp <= 0) {
        dummy.dead = true; dummy.burnTimer = 0; dummy.burnShell.material.opacity = 0; dummy.bar.wrap.style.opacity = '0';
        if (sourceType === 'gun' && state.gun.kill) {
            hitstopTimer = Math.max(hitstopTimer, 0.13); screenShake = Math.max(screenShake, 0.38);
            dummy.ragdollTimer = 1.35; dummy.vel.set(15.5, 3.2, hitDir.z * 3.5);
        } else if (sourceType === 'magic' && state.magic.numbers) {
            dummy.group.visible = false; dummy.respawnTimer = 1.6;
            spawnParticles(hitPoint, new THREE.Vector3(0, 1, 0), 26, 0xf97316, 1.1, 8); spawnShockwave(dummy.group.position, 2.2, 0xfbbf24);
            const ashGroup = new THREE.Group(); ashGroup.position.set(dummy.group.position.x, 0.02, dummy.group.position.z);
            for (let a = 0; a < 9; a++) {
                const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 + Math.random() * 0.09, 0), new THREE.MeshBasicMaterial({ color: a < 3 ? 0xf97316 : 0x1e293b }));
                c.position.set((Math.random() - 0.5) * 0.55, 0.04, (Math.random() - 0.5) * 0.55); c.scale.y = 0.45; ashGroup.add(c);
            }
            addPersistentMess(ashGroup);
        } else {
            dummy.group.visible = false; dummy.respawnTimer = 1.35;
            if (state.hit.balloonPop) { audio.playBalloonPop(); spawnParticles(hitPoint, new THREE.Vector3(0, 1, 0), 28, 0xa855f7, 1.25, 16); }
        }
    }
}
function getNearestAliveDummy() {
    let best = null, bestD = Infinity;
    for (const d of dummies) { if (!d.dead) { const dist = player.group.position.distanceTo(d.group.position); if (dist < bestD) { bestD = dist; best = d; } } }
    return best;
}
function fireGunShot(pelletCount = 1) {
    const forward = new THREE.Vector3(Math.cos(player.facing), 0, -Math.sin(player.facing)), right = new THREE.Vector3(-forward.z, 0, forward.x);
    const muzzleWorld = new THREE.Vector3(1.38, 0.05, 0.22); weaponPivot.localToWorld(muzzleWorld);
    if (state.gun.shot) { player.gunKick = 1.0; muzzleFlashMesh.material.opacity = 0.95; muzzleFlashMesh.rotation.x = Math.random() * Math.PI * 2; muzzleLight.intensity = 3.5; }
    if (state.gun.sound) audio.playGunCrack();
    if (state.gun.recoil) { player.vel.addScaledVector(forward, -3.2 * (pelletCount > 1 ? 1.8 : 0.75)); screenShake = Math.max(screenShake, pelletCount > 1 ? 0.28 : 0.12); }
    if (state.gun.bloodShells) {
        const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 }));
        shell.position.copy(muzzleWorld).addScaledVector(forward, -0.45); shell.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); scene.add(shell);
        particles.push({ mesh: shell, vel: right.clone().multiplyScalar(2.4 + Math.random() * 1.4).add(new THREE.Vector3((Math.random() - 0.5), 3.6 + Math.random(), (Math.random() - 0.5))), life: 0.55, maxLife: 0.55, gravity: 16, persistAsShell: true });
    }
    for (let p = 0; p < pelletCount; p++) {
        const spreadDeg = state.gun.bullets ? (pelletCount > 1 ? 14 : 6.5) : 0, spreadRad = ((Math.random() - 0.5) * spreadDeg * Math.PI) / 180;
        const dir = forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spreadRad), spd = state.gun.bullets ? (28 + Math.random() * 9) : 30;
        const bGroup = new THREE.Group(); bGroup.position.copy(muzzleWorld); bGroup.rotation.y = Math.atan2(-dir.z, dir.x);
        bGroup.add(new THREE.Mesh(new THREE.SphereGeometry(state.gun.bullets ? 0.075 : 0.055, 8, 8), new THREE.MeshBasicMaterial({ color: state.gun.bullets ? 0xfef08a : 0xf97316 })));
        if (state.gun.bullets) {
            const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.065, 0.85, 8), new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending }));
            tail.rotation.z = Math.PI / 2; tail.position.x = -0.42; bGroup.add(tail);
        }
        scene.add(bGroup); bullets.push({ group: bGroup, vel: dir.multiplyScalar(spd), dmg: pelletCount > 1 ? state.params.damage * 0.38 : state.params.damage * 0.55, life: 0.65 });
    }
}
function triggerAttack() {
    if (player.attacking || player.cooldown > 0) return;
    const target = getNearestAliveDummy();
    if (target) { player.facing = Math.atan2(-(target.group.position.z - player.group.position.z), target.group.position.x - player.group.position.x); player.group.rotation.y = player.facing; }
    const ab = state.ability, spd = state.params.speed;
    if (ab === 'rifle' || ab === 'shotgun') { fireGunShot(ab === 'shotgun' ? 6 : 1); player.cooldown = (ab === 'shotgun' ? 0.58 : 0.14) / spd; return; }
    player.attacking = true; player.attackTimer = 0; player.hitRegistered = false;
    if (ab === 'sword') {
        player.attackDuration = 0.25 / spd; player.swingDir *= -1;
        swipeAnim.active = true; swipeAnim.timer = 0; swipeAnim.swingDur = player.attackDuration; swipeAnim.lingerDur = 0.17 / spd;
        swipeAnim.swingDir = player.swingDir; swipeAnim.startAng = 1.62 * player.swingDir; swipeAnim.endAng = -1.62 * player.swingDir;
        audio.playSwing(1.08, state.swipe.s4 || state.swipe.s5);
    } else if (ab === 'hammer') { player.attackDuration = 0.52 / spd; audio.playSwing(0.68); }
    else if (ab === 'spear') { player.attackDuration = 0.30 / spd; player.vel.addScaledVector(new THREE.Vector3(Math.cos(player.facing), 0, -Math.sin(player.facing)), 11.5); audio.playSwing(1.3); }
    else if (ab === 'fireball') { player.attackDuration = (state.magic.charge || state.magic.core ? 0.44 : 0.14) / spd; if (state.magic.sound) audio.playMagicWhoosh(); }
    else { player.attackDuration = 0.34 / spd; }
}
function selectAbility(key) {
    state.ability = key;
    document.querySelectorAll('.ability-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.ability === key));
    weaponModels.sword.visible = key === 'sword'; weaponModels.hammer.visible = key === 'hammer'; weaponModels.spear.visible = key === 'spear';
    weaponModels.gun.visible = (key === 'rifle' || key === 'shotgun');
    magicHandGroup.visible = false; swipeAnim.active = false; swipeMesh.visible = false; swipeGuideGroup.visible = false; weaponPivot.rotation.set(0, 0, 0);
    const tag = document.getElementById('active-type-tag');
    if (key === 'sword' || key === 'hammer' || key === 'spear') { tag.textContent = 'MELEE'; }
    else if (key === 'rifle' || key === 'shotgun') { tag.textContent = 'FIREARM'; }
    else { tag.textContent = 'MAGIC'; }
}
