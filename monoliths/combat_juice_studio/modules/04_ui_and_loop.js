// === [MODULE: 04_ui_and_loop.js] — UI Controls, Classic 1931 B&W Toggle & Main 60fps Loop ===

const panelState = { left: false, right: false };
let allHudHidden = false;
function setPanelOpen(side, isOpen) {
    panelState[side] = isOpen;
    const panel = document.getElementById(side === 'left' ? 'panel-left' : 'panel-right');
    const reopenBtn = document.getElementById(side === 'left' ? 'reopen-left-panel' : 'reopen-right-panel');
    if (isOpen && window.innerWidth < 768) {
        const other = side === 'left' ? 'right' : 'left';
        if (panelState[other]) {
            panelState[other] = false;
            const oP = document.getElementById(other === 'left' ? 'panel-left' : 'panel-right'), oR = document.getElementById(other === 'left' ? 'reopen-left-panel' : 'reopen-right-panel');
            oP?.classList.add('hidden'); oP?.classList.remove('flex');
            if (!allHudHidden) { oR?.classList.remove('hidden'); oR?.classList.add('flex'); }
        }
    }
    const showPanel = isOpen && !allHudHidden, showReopen = !isOpen && !allHudHidden;
    panel?.classList.toggle('hidden', !showPanel); panel?.classList.toggle('flex', showPanel);
    reopenBtn?.classList.toggle('hidden', !showReopen); reopenBtn?.classList.toggle('flex', showReopen);
}
function setAllHudHidden(hidden) {
    allHudHidden = hidden;
    document.getElementById('main-header')?.classList.toggle('hidden', hidden);
    document.getElementById('bottom-action-bar')?.classList.toggle('hidden', hidden);
    const rb = document.getElementById('btn-restore-ui');
    rb?.classList.toggle('hidden', !hidden); rb?.classList.toggle('flex', hidden);
    setPanelOpen('left', panelState.left); setPanelOpen('right', panelState.right);
}
function toggleCinemaMode() {
    state.classicCinema = !state.classicCinema;
    document.getElementById('canvas-container')?.classList.toggle('classic-cinema', state.classicCinema);
    document.getElementById('cinema-overlay')?.classList.toggle('hidden', !state.classicCinema);
    const b = document.getElementById('btn-cinema-mode');
    if (b) { b.classList.toggle('active', state.classicCinema); b.textContent = state.classicCinema ? '🎬 1931 B&W: ON' : '🎬 1931 B&W'; }
}
document.getElementById('btn-cinema-mode')?.addEventListener('click', toggleCinemaMode);
document.getElementById('close-left-panel')?.addEventListener('click', () => setPanelOpen('left', false));
document.getElementById('close-right-panel')?.addEventListener('click', () => setPanelOpen('right', false));
document.getElementById('reopen-left-panel')?.addEventListener('click', () => setPanelOpen('left', true));
document.getElementById('reopen-right-panel')?.addEventListener('click', () => setPanelOpen('right', true));
document.getElementById('btn-hide-ui')?.addEventListener('click', () => setAllHudHidden(true));
document.getElementById('btn-restore-ui')?.addEventListener('click', () => setAllHudHidden(false));

function switchInspectorTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
    ['swipe', 'hit', 'anime', 'gun', 'magic', 'bolt', 'earth'].forEach(id => document.getElementById(`tab-${id}`)?.classList.toggle('hidden', id !== tabId));
}
document.querySelectorAll('.tab-btn').forEach(btn => btn.addEventListener('click', () => switchInspectorTab(btn.dataset.tab)));
document.querySelectorAll('.ability-btn').forEach(btn => btn.addEventListener('click', () => {
    audio.init(); const ab = btn.dataset.ability; selectAbility(ab);
    if (ab === 'sword') switchInspectorTab('swipe');
    else if (ab === 'fireball') switchInspectorTab('magic');
    else if (ab === 'lightning' || ab === 'smite') switchInspectorTab('bolt');
    else if (ab === 'rifle' || ab === 'shotgun') switchInspectorTab('gun');
    else if (ab === 'earth') switchInspectorTab('earth');
}));
function syncSwipeUI() { for (let i = 1; i <= 5; i++) document.getElementById(`chk-swipe-${i}`).checked = state.swipe[`s${i}`]; }
for (let i = 1; i <= 5; i++) document.getElementById(`chk-swipe-${i}`)?.addEventListener('change', e => { state.swipe[`s${i}`] = e.target.checked; if (state.ability !== 'sword') selectAbility('sword'); });
document.querySelectorAll('.swipe-stage-btn').forEach(btn => btn.addEventListener('click', () => {
    audio.init(); const stage = parseInt(btn.dataset.swipeStage, 10);
    for (let i = 1; i <= 5; i++) state.swipe[`s${i}`] = i <= stage;
    syncSwipeUI(); if (state.ability !== 'sword') selectAbility('sword'); triggerAttack();
}));
document.getElementById('slider-swipe-width')?.addEventListener('input', e => { state.swipe.arcWidth = parseFloat(e.target.value); document.getElementById('val-swipe-width').textContent = `${Math.round(state.swipe.arcWidth * 100)}%`; });
document.getElementById('slider-swipe-tile')?.addEventListener('input', e => { state.swipe.tileRepeat = parseFloat(e.target.value); document.getElementById('val-swipe-tile').textContent = `${state.swipe.tileRepeat.toFixed(1)}x`; });
document.getElementById('sel-swipe-palette')?.addEventListener('change', e => { state.swipe.palette = e.target.value; });
document.getElementById('chk-swipe-guides')?.addEventListener('change', e => { state.swipe.showGuides = e.target.checked; });

function bindSlider(id, valId, key, suffix = '') {
    const el = document.getElementById(id), vEl = document.getElementById(valId);
    el?.addEventListener('input', () => { state.params[key] = parseFloat(el.value); if (vEl) vEl.textContent = `${el.value}${suffix}`; });
}
bindSlider('slider-damage', 'val-damage', 'damage', ''); bindSlider('slider-speed', 'val-speed', 'speed', 'x');
bindSlider('slider-reach', 'val-reach', 'reach', 'x'); bindSlider('slider-weight', 'val-weight', 'weight', 'x');

function syncHitJuiceUI() {
    [['chk-hit-flash', 'flash'], ['chk-hit-sound', 'sound'], ['chk-hit-particles', 'particles'], ['chk-hit-knockback', 'knockback'], ['chk-hit-shake', 'shakeFreeze']].forEach(([id, k]) => { const el = document.getElementById(id); if (el) el.checked = state.hit[k]; });
    document.querySelectorAll('.step-pill').forEach(p => p.classList.toggle('active', state.hit[p.dataset.step]));
}
document.querySelectorAll('.step-pill').forEach(p => p.addEventListener('click', () => { state.hit[p.dataset.step] = !state.hit[p.dataset.step]; syncHitJuiceUI(); }));
[['chk-hit-flash', 'flash'], ['chk-hit-sound', 'sound'], ['chk-hit-particles', 'particles'], ['chk-hit-knockback', 'knockback'], ['chk-hit-shake', 'shakeFreeze'], ['chk-hit-pop', 'balloonPop']].forEach(([id, k]) => document.getElementById(id)?.addEventListener('change', e => { state.hit[k] = e.target.checked; syncHitJuiceUI(); }));
function setAllHitSteps(val) { state.hit.flash = state.hit.sound = state.hit.particles = state.hit.knockback = state.hit.shakeFreeze = val; syncHitJuiceUI(); }
document.getElementById('btn-raw')?.addEventListener('click', () => setAllHitSteps(false));
document.getElementById('hit-none')?.addEventListener('click', () => setAllHitSteps(false));
document.getElementById('btn-max-juice')?.addEventListener('click', () => setAllHitSteps(true));
document.getElementById('hit-all')?.addEventListener('click', () => setAllHitSteps(true));
[['chk-anime-1', 'freeze'], ['chk-anime-2', 'silhouette'], ['chk-anime-3', 'invert'], ['chk-anime-4', 'burstLines'], ['chk-anime-5', 'punchIn'], ['chk-anime-secret', 'secret']].forEach(([id, k]) => document.getElementById(id)?.addEventListener('change', e => { state.anime[k] = e.target.checked; }));
document.getElementById('sel-anime-secret')?.addEventListener('change', e => { state.anime.motif = e.target.value; });
function setAllAnime(val) { ['freeze', 'silhouette', 'invert', 'burstLines', 'punchIn'].forEach((k, idx) => { state.anime[k] = val; document.getElementById(`chk-anime-${idx + 1}`).checked = val; }); }
document.getElementById('anime-none')?.addEventListener('click', () => setAllAnime(false));
document.getElementById('anime-all')?.addEventListener('click', () => setAllAnime(true));
document.getElementById('btn-test-anime')?.addEventListener('click', () => { setAllAnime(true); const t = getNearestAliveDummy(); triggerAnimeImpact(t ? t.group.position.clone().add(new THREE.Vector3(0, 0.9, 0)) : new THREE.Vector3(0, 1, 0)); });

const gunKeys = ['shot', 'bullets', 'hit', 'recoil', 'bloodShells', 'sound', 'kill'];
gunKeys.forEach((k, i) => document.getElementById(`chk-gun-${i + 1}`)?.addEventListener('change', e => { state.gun[k] = e.target.checked; }));
function setAllGun(val) { gunKeys.forEach((k, i) => { state.gun[k] = val; document.getElementById(`chk-gun-${i + 1}`).checked = val; }); }
document.getElementById('gun-none')?.addEventListener('click', () => setAllGun(false));
document.getElementById('gun-all')?.addEventListener('click', () => setAllGun(true));
document.getElementById('btn-clean-mess')?.addEventListener('click', clearFloorMess);

const magicKeys = ['charge', 'core', 'trail', 'burst', 'reaction', 'sound', 'aftermath', 'numbers'];
magicKeys.forEach((k, i) => document.getElementById(`chk-mag-${i + 1}`)?.addEventListener('change', e => { state.magic[k] = e.target.checked; }));
function setAllMagic(val) { magicKeys.forEach((k, i) => { state.magic[k] = val; document.getElementById(`chk-mag-${i + 1}`).checked = val; }); }
document.getElementById('magic-none')?.addEventListener('click', () => setAllMagic(false));
document.getElementById('magic-all')?.addEventListener('click', () => setAllMagic(true));

for (let i = 1; i <= 7; i++) document.getElementById(`chk-bolt-${i}`)?.addEventListener('change', e => { state.bolt[`s${i}`] = e.target.checked; });
document.getElementById('chk-bolt-onhit')?.addEventListener('change', e => { state.bolt.onHit = e.target.checked; });
document.getElementById('bolt-one')?.addEventListener('click', () => { for (let i = 1; i <= 7; i++) { state.bolt[`s${i}`] = (i === 1); document.getElementById(`chk-bolt-${i}`).checked = (i === 1); } });
document.getElementById('bolt-all')?.addEventListener('click', () => { for (let i = 1; i <= 7; i++) { state.bolt[`s${i}`] = true; document.getElementById(`chk-bolt-${i}`).checked = true; } });
const earthKeys = ['basic', 'pillar', 'crack', 'soundShake', 'dmgHitstop', 'knockup', 'impact', 'aftermath', 'trail', 'crit'];
const syncEarthUI = () => { earthKeys.forEach((k, i) => { const el = document.getElementById(`chk-earth-${i + 1}`); if (el) el.checked = Boolean(earthMagicSys ? earthMagicSys.steps[k] : state.earth[k]); }); };
earthKeys.forEach((k, i) => document.getElementById(`chk-earth-${i + 1}`)?.addEventListener('change', e => { state.earth[k] = e.target.checked; if (earthMagicSys) earthMagicSys.steps[k] = e.target.checked; }));
const setEarthLv = (lv) => { earthKeys.forEach((k, i) => { state.earth[k] = i < lv; }); earthMagicSys?.setLevel(lv); syncEarthUI(); selectAbility('earth'); switchInspectorTab('earth'); };
document.getElementById('earth-lv1')?.addEventListener('click', () => setEarthLv(1));
document.getElementById('earth-lv9')?.addEventListener('click', () => setEarthLv(9));
document.getElementById('earth-lv10')?.addEventListener('click', () => setEarthLv(10));
document.getElementById('btn-earth-clear')?.addEventListener('click', () => earthMagicSys?.clearRubble());
document.getElementById('btn-earth-cast')?.addEventListener('click', () => { audio.init(); selectAbility('earth'); triggerAttack(); });
document.getElementById('btn-auto-demo')?.addEventListener('click', () => {
    audio.init(); state.autoDemo = !state.autoDemo;
    document.getElementById('auto-label').textContent = state.autoDemo ? 'Auto: ON' : 'Auto: OFF';
    document.getElementById('auto-dot').style.background = state.autoDemo ? '#fbbf24' : '#64748b';
});
document.getElementById('btn-spawn-pack')?.addEventListener('click', () => {
    if (dummies.length >= 6) return;
    const ang = (Math.random() - 0.5) * 1.4, dist = 2.2 + Math.random() * 1.4;
    spawnDummy(Math.min(WALL_X - 0.9, 0.5 + Math.cos(ang) * dist), Math.sin(ang) * 2.4, 100);
});
document.getElementById('btn-reset')?.addEventListener('click', () => {
    clearFloorMess();
    while (dummies.length > 0) { const d = dummies.pop(); scene.remove(d.group); d.bar.wrap.remove(); }
    player.group.position.set(-1.6, 0, 0); player.vel.set(0, 0, 0); spawnDummy(1.9, 0, 100);
});
document.getElementById('btn-trigger-attack')?.addEventListener('click', () => { audio.init(); triggerAttack(); });

const keysDown = {};
window.addEventListener('keydown', e => {
    keysDown[e.code] = true;
    if (e.code === 'Escape') { if (allHudHidden) setAllHudHidden(false); else { setPanelOpen('left', false); setPanelOpen('right', false); } return; }
    if (e.code === 'KeyH') { setAllHudHidden(!allHudHidden); return; }
    if (e.code === 'KeyB') { toggleCinemaMode(); return; }
    if (e.code === 'Space') { e.preventDefault(); audio.init(); triggerAttack(); }
    const numMap = { Digit1: 'sword', Digit2: 'hammer', Digit3: 'spear', Digit4: 'fireball', Digit5: 'lightning', Digit6: 'smite', Digit7: 'nova', Digit8: 'rifle', Digit9: 'shotgun' };
    if (numMap[e.code]) { audio.init(); selectAbility(numMap[e.code]); }
});
window.addEventListener('keyup', e => { keysDown[e.code] = false; });

let pointerDownTime = 0, pointerMoved = false;
renderer.domElement.addEventListener('pointerdown', e => { audio.init(); camOrbit.dragging = true; camOrbit.lastX = e.clientX; camOrbit.lastY = e.clientY; pointerDownTime = performance.now(); pointerMoved = false; });
window.addEventListener('pointermove', e => {
    if (!camOrbit.dragging) return;
    const dx = e.clientX - camOrbit.lastX, dy = e.clientY - camOrbit.lastY;
    if (Math.hypot(dx, dy) > 6) pointerMoved = true;
    camOrbit.theta -= dx * 0.007; camOrbit.phi = Math.max(0.35, Math.min(1.38, camOrbit.phi - dy * 0.006));
    camOrbit.lastX = e.clientX; camOrbit.lastY = e.clientY;
});
window.addEventListener('pointerup', () => { if (camOrbit.dragging && !pointerMoved && performance.now() - pointerDownTime < 240) triggerAttack(); camOrbit.dragging = false; });
renderer.domElement.addEventListener('wheel', e => { camOrbit.radius = Math.max(6.5, Math.min(20, camOrbit.radius + e.deltaY * 0.01)); }, { passive: true });
function handleResize() {
    const w = Math.max(container.clientWidth || window.innerWidth, 1), h = Math.max(container.clientHeight || window.innerHeight, 1);
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h); animeCanvas.width = w; animeCanvas.height = h;
}
window.addEventListener('resize', handleResize);
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(handleResize).observe(container);
let lastTime = performance.now(), autoTimer = 0.4, fpsFrames = 0, fpsClock = 0;
function animate(now) {
    requestAnimationFrame(animate);
    const rawDt = Math.min((now - lastTime) / 1000, 0.05); lastTime = now;
    fpsFrames++; fpsClock += rawDt;
    if (fpsClock >= 0.5) { const fEl = document.getElementById('fps-counter'); if (fEl) fEl.textContent = `${Math.round(fpsFrames / fpsClock)} FPS`; fpsFrames = 0; fpsClock = 0; }
    renderAnimeOverlay(rawDt);
    if (hitstopTimer > 0) { hitstopTimer -= rawDt; renderer.render(scene, camera); return; }
    const dt = rawDt;
    const moveVec = new THREE.Vector3();
    if (keysDown['KeyW'] || keysDown['ArrowUp']) moveVec.z -= 1;
    if (keysDown['KeyS'] || keysDown['ArrowDown']) moveVec.z += 1;
    if (keysDown['KeyA'] || keysDown['ArrowLeft']) moveVec.x -= 1;
    if (keysDown['KeyD'] || keysDown['ArrowRight']) moveVec.x += 1;
    if (moveVec.lengthSq() > 0) { moveVec.normalize(); player.group.position.addScaledVector(moveVec, 5.2 * dt); player.facing = Math.atan2(-moveVec.z, moveVec.x); player.group.rotation.y = player.facing; }
    player.group.position.addScaledVector(player.vel, dt); player.vel.multiplyScalar(Math.exp(-10 * dt));
    player.group.position.x = Math.max(-7, Math.min(WALL_X - 1.1, player.group.position.x)); player.group.position.z = Math.max(-7, Math.min(7, player.group.position.z));
    if (player.cooldown > 0) player.cooldown -= dt;
    if (player.gunKick > 0) { player.gunKick = Math.max(0, player.gunKick - dt * 9); gunGroup.position.x = -player.gunKick * 0.22; gunGroup.rotation.z = player.gunKick * 0.22; }
    if (muzzleFlashMesh.material.opacity > 0) { muzzleFlashMesh.material.opacity = Math.max(0, muzzleFlashMesh.material.opacity - dt * 16); muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 45); }
    if (state.autoDemo && !player.attacking && player.cooldown <= 0) {
        const target = getNearestAliveDummy();
        if (target) {
            const dist = player.group.position.distanceTo(target.group.position), isRanged = ['fireball', 'lightning', 'smite', 'rifle', 'shotgun'].includes(state.ability), idealDist = isRanged ? 4.2 : 2.1 * state.params.reach;
            if (!isRanged && dist > idealDist + 0.25) { const dir = target.group.position.clone().sub(player.group.position).normalize(); player.group.position.addScaledVector(dir, 4.2 * dt); player.facing = Math.atan2(-dir.z, dir.x); player.group.rotation.y = player.facing; }
            else if (isRanged && dist < 2.9) { player.group.position.addScaledVector(player.group.position.clone().sub(target.group.position).normalize(), 3.6 * dt); }
            else { autoTimer -= dt; if (autoTimer <= 0) { triggerAttack(); autoTimer = (state.ability === 'rifle' ? 0.05 : 0.36) / state.params.speed; } }
        }
    }
    if (player.attacking) {
        player.attackTimer += dt; const t = Math.min(player.attackTimer / player.attackDuration, 1), ab = state.ability, reach = state.params.reach;
        weaponPivot.scale.setScalar(reach);
        const jKind = ab === 'sword' ? 'juicy_sword' : (ab === 'hammer' ? 'juicy_hammer' : (ab === 'spear' ? 'juicy_spear' : null));
        const jPose = jKind ? CombatVfxEngine.evaluateJuicyWeaponSwing(jKind, t, swipeAnim.swingDir, 1) : null;
        if (ab === 'sword' && jPose) {
            weaponPivot.rotation.y = jPose.pivotRotY; weaponPivot.rotation.x = jPose.pivotRotX;
            if (!player.hitRegistered && jPose.isImpact) {
                player.hitRegistered = true; const fwd = new THREE.Vector3(Math.cos(player.facing), 0, -Math.sin(player.facing));
                for (const d of dummies) if (!d.dead && d.group.position.distanceTo(player.group.position) <= 2.65 * reach) applyHitToDummy(d, state.params.damage, fwd, 'melee');
            }
        } else if (ab === 'hammer' && jPose) {
            weaponPivot.rotation.z = jPose.rotZ;
            if (!player.hitRegistered && jPose.isImpact) {
                player.hitRegistered = true; const ic = player.group.position.clone().add(new THREE.Vector3(Math.cos(player.facing) * 1.7 * reach, 0, -Math.sin(player.facing) * 1.7 * reach));
                spawnShockwave(ic, 2.7 * reach, 0xf59e0b);
                for (const d of dummies) if (!d.dead && d.group.position.distanceTo(ic) <= 2.4 * reach) applyHitToDummy(d, state.params.damage * 1.35, d.group.position.clone().sub(player.group.position).normalize(), 'melee');
            }
        } else if (ab === 'spear' && jPose) {
            spearGroup.position.x = jPose.spearOffsetX;
            if (!player.hitRegistered && jPose.isImpact) {
                player.hitRegistered = true; const fwd = new THREE.Vector3(Math.cos(player.facing), 0, -Math.sin(player.facing));
                for (const d of dummies) if (!d.dead && d.group.position.distanceTo(player.group.position) <= 3.1 * reach) applyHitToDummy(d, state.params.damage * 1.1, fwd, 'melee');
            }
        } else if (ab === 'fireball') {
            magicHandGroup.visible = (state.magic.charge || state.magic.core) && !player.hitRegistered;
            const swell = Math.min(1, t / 0.65); chargeCoreInner.visible = state.magic.core; chargeCoreOuter.visible = state.magic.core;
            chargeCoreInner.scale.setScalar(0.2 + swell * 1.1); chargeCoreOuter.scale.setScalar(0.2 + swell * 1.25);
            swirlRing1.visible = state.magic.charge; swirlRing2.visible = state.magic.charge; swirlRing1.rotation.z += dt * 14; swirlRing2.rotation.y -= dt * 12;
            swirlRing1.scale.setScalar(1.35 - swell * 0.65); swirlRing2.scale.setScalar(1.35 - swell * 0.65);
            const launchAt = (state.magic.charge || state.magic.core) ? 0.65 : 0.2;
            if (!player.hitRegistered && t >= launchAt) {
                player.hitRegistered = true; magicHandGroup.visible = false;
                const lp = new THREE.Vector3(); magicHandGroup.getWorldPosition(lp);
                const fwd = new THREE.Vector3(Math.cos(player.facing), 0, -Math.sin(player.facing));
                const og = new THREE.Group(); og.position.copy(lp); const r = state.magic.core ? 0.24 * reach : 0.08;
                og.add(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 14), new THREE.MeshBasicMaterial({ color: state.magic.core ? 0xffffff : 0xf97316 })));
                if (state.magic.core) og.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.55, 14, 14), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })));
                if (state.magic.trail) { const tg = new THREE.Mesh(new THREE.ConeGeometry(r * 1.25, 1.35, 10), new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending })); tg.rotation.z = Math.PI / 2; tg.position.x = -0.68; og.add(tg); }
                og.rotation.y = player.facing; scene.add(og); projectiles.push({ group: og, vel: fwd.multiplyScalar(14.5), life: 1.4 });
            }
        } else if (ab === 'lightning' || ab === 'smite') {
            if (!player.hitRegistered && t >= 0.35) {
                player.hitRegistered = true; audio.playZap(); const alive = dummies.filter(d => !d.dead);
                if (ab === 'smite') {
                    const tg = getNearestAliveDummy(), ep = tg ? tg.group.position.clone().add(new THREE.Vector3(0, 0.9, 0)) : player.group.position.clone().add(new THREE.Vector3(2.2, 0.5, 0));
                    spawn7StepLightning(ep.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 6.2, (Math.random() - 0.5) * 0.8)), ep);
                    if (tg) applyHitToDummy(tg, state.params.damage * 1.25, new THREE.Vector3(1, 0, 0), 'bolt');
                } else {
                    let prevPos = player.group.position.clone().add(new THREE.Vector3(0, 1.0, 0));
                    alive.slice(0, 4).forEach((d, idx) => { const np = d.group.position.clone().add(new THREE.Vector3(0, 0.9, 0)); spawn7StepLightning(prevPos, np); applyHitToDummy(d, state.params.damage * Math.pow(0.85, idx), np.clone().sub(prevPos).setY(0).normalize(), 'bolt'); prevPos = np; });
                }
            }
        } else if (ab === 'nova') {
            if (t < 0.6) { for (const d of dummies) if (!d.dead) d.group.position.addScaledVector(player.group.position.clone().sub(d.group.position).setY(0).normalize(), 3.8 * dt); }
            else if (!player.hitRegistered) {
                player.hitRegistered = true; spawnShockwave(player.group.position, 3.8 * reach, 0xa855f7); audio.playMagicBoom();
                for (const d of dummies) if (!d.dead && d.group.position.distanceTo(player.group.position) <= 3.8 * reach) applyHitToDummy(d, state.params.damage * 1.2, d.group.position.clone().sub(player.group.position).setY(0).normalize(), 'magic');
            }
        } else if (ab === 'earth') {
            if (!player.hitRegistered && t >= 0.15) {
                player.hitRegistered = true;
                const tg = getNearestAliveDummy();
                const ep = tg ? tg.group.position.clone() : player.group.position.clone().add(new THREE.Vector3(Math.cos(player.facing) * 4.2, 0, -Math.sin(player.facing) * 4.2));
                earthMagicSys?.cast(player.group.position, ep);
            }
        }
        if (t >= 1) {
            player.attacking = false; spearGroup.position.x = 0;
            if (ab === 'sword') { weaponPivot.rotation.y = swipeAnim.endAng; weaponPivot.rotation.x = 0.14 * swipeAnim.swingDir; } else weaponPivot.rotation.set(0, 0, 0);
            weaponPivot.scale.setScalar(1); magicHandGroup.visible = false;
        }
    }
    updateSwordSwipeVFX(dt);
    earthMagicSys?.step(dt);
    if (typeof planarShadows !== 'undefined' && planarShadows) planarShadows.update(player.group.position);
    if (typeof groundEffectVfx !== 'undefined' && groundEffectVfx) groundEffectVfx.step(dt, camera);
    if (typeof smBudget !== 'undefined' && smBudget) smBudget.frame(dt * 1000);
    if (typeof smallMagic !== 'undefined' && smallMagic) smallMagic.update(dt);
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const pr = projectiles[i]; pr.group.position.addScaledVector(pr.vel, dt); pr.life -= dt;
        if (state.magic.trail && Math.random() < 0.75) spawnParticles(pr.group.position, new THREE.Vector3(0, 0.3, 0), 1, 0xf97316, 0.35, -3);
        let hit = false;
        for (const d of dummies) if (!d.dead && d.group.position.clone().add(new THREE.Vector3(0, 0.9, 0)).distanceTo(pr.group.position) < 0.85 * state.params.reach) { applyHitToDummy(d, state.params.damage, pr.vel.clone().setY(0).normalize(), 'magic'); hit = true; break; }
        if (hit || pr.life <= 0) { scene.remove(pr.group); projectiles.splice(i, 1); }
    }
    for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i]; b.group.position.addScaledVector(b.vel, dt); b.life -= dt; let done = false;
        for (const d of dummies) if (!d.dead && d.group.position.clone().add(new THREE.Vector3(0, 0.9, 0)).distanceTo(b.group.position) < 0.65) { applyHitToDummy(d, b.dmg, b.vel.clone().setY(0).normalize(), 'gun'); if (state.gun.bullets) spawnParticles(b.group.position, b.vel.clone().normalize(), 5, 0xfef08a, 0.65); done = true; break; }
        if (!done && b.group.position.x >= WALL_X && Math.abs(b.group.position.z) <= 1.8) { if (state.gun.bullets) spawnParticles(b.group.position, new THREE.Vector3(-1, 0.4, 0), 6, 0x38bdf8, 0.7); if (state.gun.sound) audio.playWallPing(); done = true; }
        if (done || b.life <= 0) { scene.remove(b.group); bullets.splice(i, 1); }
    }
    for (let i = lightningBolts.length - 1; i >= 0; i--) {
        const lb = lightningBolts[i]; lb.timer += dt; const fIdx = Math.floor(lb.timer / lb.frameDuration);
        if (lb.flashLight) lb.flashLight.intensity = Math.max(0, 3.6 * (1 - lb.timer * 7));
        if (fIdx >= lb.frames.length) { lb.frames.forEach(fg => scene.remove(fg)); if (lb.flashLight) scene.remove(lb.flashLight); lightningBolts.splice(i, 1); }
        else lb.frames.forEach((fg, idx) => { fg.visible = (idx === fIdx); });
    }
    for (const d of dummies) {
        if (d.dead) {
            if (d.ragdollTimer > 0) {
                d.ragdollTimer -= dt; d.group.position.addScaledVector(d.vel, dt); d.vel.y -= 18 * dt;
                if (d.group.position.x >= WALL_X - 0.46) { d.group.position.x = WALL_X - 0.46; if (d.vel.x > 2) { d.vel.x = -d.vel.x * 0.25; screenShake = Math.max(screenShake, 0.25); if (state.gun.sound) audio.playWallPing(); } }
                if (d.group.position.y <= 0) { d.group.position.y = 0; d.vel.y = 0; d.vel.multiplyScalar(0.8); }
                d.group.rotation.z = Math.max(-Math.PI / 2, d.group.rotation.z - dt * 6.5);
                if (d.ragdollTimer <= 0) { d.group.visible = false; d.respawnTimer = 0.7; }
            } else {
                d.respawnTimer -= dt;
                if (d.respawnTimer <= 0) { d.dead = false; d.hp = d.maxHp; d.group.visible = true; d.group.position.copy(d.home); d.group.rotation.set(0, 0, 0); d.group.scale.set(1, 1, 1); d.vel.set(0, 0, 0); d.group.userData.mat.emissive.setHex(0x000000); d.bar.fill.style.width = '100%'; d.bar.drain.style.width = 'calc(100% - 4px)'; d.bar.wrap.style.opacity = '1'; }
            }
        } else {
            d.group.position.addScaledVector(d.vel, dt); d.vel.multiplyScalar(Math.exp(-9 * dt));
            if (d.group.position.y > 0 || d.vel.y > 0) { d.vel.y -= 21 * dt; if (d.group.position.y <= 0) { d.group.position.y = 0; d.vel.y = 0; } }
            d.group.position.x += (d.home.x - d.group.position.x) * Math.min(1, 2.2 * dt); d.group.position.z += (d.home.z - d.group.position.z) * Math.min(1, 2.2 * dt); d.group.position.x = Math.min(WALL_X - 0.55, d.group.position.x);
            if (d.stunTimer > 0) { d.stunTimer -= dt; d.stunStars.visible = true; d.stunStars.rotation.y += dt * 5; } else if (d.stunStars) d.stunStars.visible = false;
            if (d.flashTimer > 0) { d.flashTimer -= dt; if (d.flashTimer <= 0 && !animeImpact.active) d.group.userData.mat.emissive.setHex(0x000000); }
            d.flinchTilt = THREE.MathUtils.lerp(d.flinchTilt, 0, 12 * dt); d.group.rotation.z = -d.flinchTilt;
            if (d.squashTimer > 0) { d.squashTimer -= dt; d.group.scale.set(1.22, 0.78, 1.22); } else d.group.scale.lerp(new THREE.Vector3(1, 1, 1), 14 * dt);
            if (d.burnTimer > 0) { d.burnTimer -= dt; d.burnTick += dt; d.burnShell.material.opacity = Math.min(0.65, d.burnTimer * 0.35) * (0.75 + Math.sin(now * 0.03) * 0.25); d.burnShell.rotation.y += dt * 5; if (d.burnTick >= 0.32) { d.burnTick = 0; spawnParticles(d.group.position.clone().add(new THREE.Vector3(0, 1.1, 0)), new THREE.Vector3(0, 0.5, 0), 2, 0xf97316, 0.4, -4); } }
            else d.burnShell.material.opacity = 0;
        }
        const hp = d.group.position.clone().add(new THREE.Vector3(0, 1.95, 0)); hp.project(camera);
        if (hp.z < 1 && !d.dead && !allHudHidden) { d.bar.wrap.style.left = `${(hp.x * 0.5 + 0.5) * window.innerWidth}px`; d.bar.wrap.style.top = `${(-hp.y * 0.5 + 0.5) * window.innerHeight}px`; d.bar.wrap.style.display = 'block'; }
        else d.bar.wrap.style.display = 'none';
    }
    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i]; pt.life -= dt; pt.vel.y -= pt.gravity * dt; pt.mesh.position.addScaledVector(pt.vel, dt);
        if (pt.mesh.position.y <= 0.04 && pt.gravity > 0) { pt.mesh.position.y = 0.04; pt.vel.y = Math.abs(pt.vel.y) * 0.35; pt.vel.x *= 0.65; pt.vel.z *= 0.65; }
        if (!pt.persistAsShell) pt.mesh.scale.setScalar(Math.max(0.01, pt.life / pt.maxLife));
        if (pt.life <= 0) { if (pt.persistAsShell) { pt.mesh.position.y = 0.035; pt.mesh.rotation.x = Math.PI / 2; scene.remove(pt.mesh); addPersistentMess(pt.mesh); } else scene.remove(pt.mesh); particles.splice(i, 1); }
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i]; sw.life += dt; const p = sw.life / sw.duration;
        if (p >= 1) { scene.remove(sw.mesh); shockwaves.splice(i, 1); } else { const s = 1 + p * sw.maxRadius * 3; sw.mesh.scale.set(s, s, 1); sw.mesh.material.opacity = 0.9 * (1 - p); }
    }
    currentFovOffset = THREE.MathUtils.lerp(currentFovOffset, 0, 10 * dt);
    if (Math.abs(camera.fov - (baseFov + currentFovOffset)) > 0.02) { camera.fov = baseFov + currentFovOffset; camera.updateProjectionMatrix(); }
    camera.position.set(camTarget.x + camOrbit.radius * Math.sin(camOrbit.phi) * Math.sin(camOrbit.theta), camTarget.y + camOrbit.radius * Math.cos(camOrbit.phi), camTarget.z + camOrbit.radius * Math.sin(camOrbit.phi) * Math.cos(camOrbit.theta));
    if (screenShake > 0.002) { camera.position.x += (Math.random() - 0.5) * screenShake; camera.position.y += (Math.random() - 0.5) * screenShake; screenShake *= Math.exp(-16 * dt); } else screenShake = 0;
    camera.lookAt(camTarget); renderer.render(scene, camera);
}

window.addEventListener('DOMContentLoaded', () => {
    handleResize();
    const isDesktop = window.innerWidth >= 1024;
    setPanelOpen('left', isDesktop); setPanelOpen('right', isDesktop);
    spawnDummy(1.9, 0, 100); selectAbility('sword'); updateSwipe2DPreview(0.75);
    requestAnimationFrame(animate);
});