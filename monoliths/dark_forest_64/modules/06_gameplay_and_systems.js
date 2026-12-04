// ============================================================================
// 11. PLAYER SEEKER 3D RIG, COMPANIONS & INPUT BINDINGS
// ============================================================================
const player = {
    x: 0, y: 0, z: 16, heading: Math.PI, speed: 0,
    inVehicle: null, swingTimer: 0, boltCd: 0, dodgeTimer: 0, invuln: 0,
    rig: null, wendigoRig: null, auraMesh: null
};

function initPlayerMeshes() {
    player.rig = buildArticulatedRig({ cloakCol: 0x332652, bodyCol: 0x1a1b28, eyeCol: 0x2cf4e8, bladeCol: 0xdbe4f0 });
    player.wendigoRig = buildArticulatedRig({ cloakCol: 0xe2ecf5, bodyCol: 0xbac8d6, eyeCol: 0xe02844, antlers: true, scale: 1.25 });
    player.wendigoRig.visible = false;

    player.auraMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.55, 1),
        new THREE.MeshBasicMaterial({ color: 0xffae2b, wireframe: true, transparent: true, opacity: 0.0 })
    );
    player.auraMesh.position.y = 1.5;
    player.rig.add(player.auraMesh);
    scene.add(player.rig);
    scene.add(player.wendigoRig);

    const crowG = new THREE.Group();
    const cBody = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.75, 4), new THREE.MeshBasicMaterial({ color: 0x0b0b12 }));
    cBody.rotation.x = Math.PI * 0.5;
    const cWingL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.05, 0.28), new THREE.MeshBasicMaterial({ color: 0x1a1829 }));
    cWingL.position.x = -0.32;
    const cWingR = cWingL.clone(); cWingR.position.x = 0.32;
    crowG.add(cBody, cWingL, cWingR); crowG.visible = false; crowG.userData = { cWingL, cWingR };
    scene.add(crowG); world.crowMesh = crowG;

    const orb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.36, 0),
        new THREE.MeshPhongMaterial({ color: 0xffbe3c, emissive: 0xb45309, flatShading: true })
    );
    orb.visible = false; scene.add(orb); world.orbMesh = orb;
}

const keys = {}, tapped = {};
let pointerDragging = false, lastMouseX = 0;

window.addEventListener('keydown', (e) => {
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!keys[e.code]) tapped[e.code] = true;
    keys[e.code] = true;
    if (state.started) sfx.init();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

renderer.domElement.addEventListener('mousedown', (e) => {
    if (!state.started || isOverlayBlocking()) return;
    sfx.init();
    if (e.button === 0) tapped['AttackPrimary'] = true;
    else if (e.button === 2) tapped['AttackRanged'] = true;
    else if (e.button === 1) { pointerDragging = true; lastMouseX = e.clientX; }
});
window.addEventListener('mouseup', () => { pointerDragging = false; });
window.addEventListener('mousemove', (e) => {
    if (pointerDragging || (state.camMode === 1 && keys['ShiftLeft'] === false && e.buttons === 4)) {
        state.camYawOffset -= (e.clientX - lastMouseX) * 0.006;
        lastMouseX = e.clientX;
    }
});
window.addEventListener('wheel', (e) => {
    state.camZoom = Math.max(0.65, Math.min(1.45, state.camZoom + e.deltaY * 0.0006));
}, { passive: true });

document.querySelectorAll('[data-hold]').forEach(btn => {
    const code = btn.getAttribute('data-hold');
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); sfx.init(); keys[code] = true; }, { passive: false });
    btn.addEventListener('touchend', () => { keys[code] = false; });
});
document.querySelectorAll('[data-tap]').forEach(btn => {
    const code = btn.getAttribute('data-tap');
    btn.addEventListener('touchstart', (e) => {
        e.preventDefault(); sfx.init();
        if (code === 'KeyJ') tapped['AttackPrimary'] = true;
        else if (code === 'KeyK') tapped['AttackRanged'] = true;
        else tapped[code] = true;
    }, { passive: false });
});

document.getElementById('btnStartGame').addEventListener('click', () => {
    sfx.init(); state.started = true;
    document.getElementById('titleOverlay').classList.add('hidden');
    document.getElementById('hudRoot').classList.remove('hidden');
    showToast('WELCOME TO AETHELGARD 64 — PRESS [U] TO TOGGLE 4K ULTRA-HD!', '#2cf4e8');
});

// Apply Mnemonic Calibration Imprint when launched from Royal Archive
(function applyMnemonicCalibrationProfile() {
    try {
        const params = new URLSearchParams(window.location.search || '');
        const stored = localStorage.getItem('df_mnemonic_calibration_v1');
        const parsed = stored ? JSON.parse(stored) : null;
        const birthright = params.get('birthright') || (parsed && parsed.birthright) || '';
        const uhdParam = params.get('uhd');
        const wantUhd = uhdParam !== null ? (uhdParam === '1') : Boolean(parsed && parsed.ultraHD);
        if (birthright === 'FUEL_BORN') state.fuelCrates += 1;
        else if (birthright === 'CHAMPION_KIN') { state.attrs.MELEE_ATT += 8; state.maxHp += 10; state.hp = state.maxHp; }
        else if (birthright === 'ECHO_OF_THE_SEAL') { state.attrs.FOCUS += 8; state.attrs.STEALTH += 8; }
        else if (birthright === 'HOUSE_REMNANT') { state.tallies += 15; state.storyDensity += 12; }
        if (wantUhd && !state.ultraHD) toggleQualityMode();
        if (params.get('autoStart') === '1') {
            state.started = true;
            document.getElementById('titleOverlay').classList.add('hidden');
            document.getElementById('hudRoot').classList.remove('hidden');
            showToast(`MNEMONIC LINK LOCKED (${birthright ? birthright.replace(/_/g, ' ') : 'SEEKER'}) — WELCOME BACK TO AETHELGARD`, '#38f8a8');
        }
    } catch (_e) {}
})();
document.getElementById('btnCamMode').addEventListener('click', toggleCameraMode);
document.getElementById('btnQualityMode').addEventListener('click', toggleQualityMode);
document.getElementById('btnTitleQuality').addEventListener('click', toggleQualityMode);
document.getElementById('btnFocusMode').addEventListener('click', toggleFocusMode);
document.getElementById('btnOutfit').addEventListener('click', triggerOutfitConcession);
document.getElementById('btnLogbook').addEventListener('click', () => toggleLogModal());
document.getElementById('btnCloseLog').addEventListener('click', () => toggleLogModal(false));
document.getElementById('btnCloseDialog').addEventListener('click', closeDialog);
document.getElementById('btnAudio').addEventListener('click', (e) => {
    sfx.init(); sfx.enabled = !sfx.enabled;
    e.currentTarget.classList.toggle('active', sfx.enabled);
    e.currentTarget.textContent = sfx.enabled ? '♪ SFX' : '♪ MUTE';
});
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active'); state.activeTab = btn.getAttribute('data-tab');
        renderLogModalBody();
    });
});
function isOverlayBlocking() {
    return !document.getElementById('logModal').classList.contains('hidden') ||
           !document.getElementById('dialogBox').classList.contains('hidden');
}
function toggleQualityMode() {
    state.ultraHD = !state.ultraHD;
    const dims = UltraHD4KRenderer.applyQualityPreset({
        ultraHD: state.ultraHD, renderer, rt64, rt4K, postMat, scene, sunLight, textures: TEX, canvasEl: renderer.domElement
    });
    const label = state.ultraHD ? '🎨 GFX: 4K UHD [U]' : '🎨 GFX: 64-BIT [U]';
    document.getElementById('btnQualityMode').textContent = label;
    document.getElementById('btnQualityMode').classList.toggle('active', state.ultraHD);
    document.getElementById('btnTitleQuality').textContent = label;
    document.getElementById('btnTitleQuality').classList.toggle('active', state.ultraHD);
    document.getElementById('titleModeBanner').textContent = state.ultraHD
        ? `4K ULTRA-HD PIPELINE // ${dims?.width || 3840}x${dims?.height || 2160} HDR BLOOM + SOFT SHADOWS`
        : '64-BIT POLYGONAL ENGINE // 480x270 RGB565 DITHER (PRESS [U] FOR 4K UHD)';
    sfx.focus(state.ultraHD);
    showToast(state.ultraHD
        ? `4K ULTRA-HD RENDERER ENGAGED (${dims?.width}x${dims?.height} ACES Filmic + Shadows + HDR Bloom)`
        : '64-BIT N64 RENDERER ENGAGED (480x270 Bayer Dither + RGB565)', state.ultraHD ? '#38f8a8' : '#2cf4e8');
}

function toggleCameraMode() {
    state.camMode = state.camMode === 0 ? 1 : 0;
    const btn = document.getElementById('btnCamMode');
    btn.textContent = state.camMode === 0 ? '🎥 CAM: FFVII [V]' : '🎥 CAM: OoT CHASE [V]';
    btn.classList.toggle('active', state.camMode === 1);
    showToast(state.camMode === 0 ? 'FFVII 3/4 Tactical Field Camera' : 'Ocarina of Time Over-the-Shoulder Chase Camera', '#ffbe3c');
}

function toggleFocusMode() {
    state.focusActive = !state.focusActive;
    sfx.focus(state.focusActive);
    document.getElementById('btnFocusMode').classList.toggle('active', state.focusActive);
    if (state.focusActive) {
        evolveAttribute('FOCUS', 0.8);
        showToast("SEEKER'S FOCUS ACTIVE: Golden Plumes & Lost Illusion Runes Revealed!", '#ffbe3c');
    }
}

function evolveAttribute(key, gain) {
    state.attrUsedToday[key] = true;
    const cur = state.attrs[key] || 30;
    if (cur < 200) state.attrs[key] = Math.min(200, +(cur + gain).toFixed(2));
}

function addHeat(amount, reason) {
    state.heat = Math.min(600, state.heat + amount);
    state.heatCheckpoint = Math.max(state.heatCheckpoint, state.heat);
    state.peacefulTimer = 0;
    syncNoticeBoards();
    showToast(`+${amount} HEAT (${reason}) — Chancery Wanted Posters Updated!`, '#fb7185');
    if (state.mode === 'OVERWORLD') {
        const ang = Math.random() * Math.PI * 2, sx = player.x + Math.cos(ang) * 26, sz = player.z + Math.sin(ang) * 26;
        if (state.heat >= 550) spawnEnemy('BOUNTY', sx, sz);
        else if (state.heat >= 250) spawnEnemy('GUARD', sx, sz);
        else if (state.heat >= 100 && world.enemies.filter(e => e.type === 'GUARD').length < 4) spawnEnemy('GUARD', sx, sz);
    }
}

function syncNoticeBoards() {
    const posterCount = Math.ceil(state.heat / 10);
    world.noticeBoards.forEach(nb => {
        const meshes = nb.group.userData.posters;
        for (let i = 0; i < meshes.length; i++) meshes[i].visible = i < Math.min(6, posterCount);
    });
}

function triggerOutfitConcession() {
    if (state.outfitUsed) { showToast('1x Campaign Outfit Concession already expended!', '#fb7185'); return; }
    if (state.heat <= 0) { showToast('You have 0 Heat — save your 1x Cloak Swap for a major heist!', '#ffbe3c'); return; }
    const seen = world.enemies.some(e => (e.type === 'GUARD' || e.type === 'BOUNTY') && Math.hypot(e.x - player.x, e.z - player.z) < 16);
    if (seen) { showToast('Cannot swap cloak in direct sight of pursuing Enforcers! Break distance first!', '#fb7185'); return; }
    state.outfitUsed = true; state.heat = 0; state.heatCheckpoint = 0;
    player.rig.userData.parts.cloakMat.color.setHex(0x7c1d36);
    document.getElementById('btnOutfit').textContent = '🧥 USED';
    syncNoticeBoards(); sfx.carve();
    showToast('OUTFIT CONCESSION USED: Duskendale Silk Cloak donned — All Heat Cleared!', '#38f8a8');
}

function runSunsetScribeAudit() {
    if (state.heatCheckpoint <= 0) return;
    if (state.heat === 0 && state.heatCheckpoint > 0) {
        state.heat = state.heatCheckpoint; syncNoticeBoards();
        showToast(`SUNSET SCRIBE AUDIT: 0 Posters left = Vandalism! Full Heat (${state.heat}) Re-Posted!`, '#fb7185');
    } else if (state.heat > 0 && state.heat < state.heatCheckpoint) {
        state.heatCheckpoint = state.heat;
        showToast(`SUNSET SCRIBE AUDIT: Reduced Poster Quota Logged (${state.heat} Heat Checkpoint)!`, '#38f8a8');
    }
}
function remandToPrisonQuarry() {
    if (player.inVehicle) { player.inVehicle.speed = 0; player.inVehicle = null; }
    state.mode = 'QUARRY';
    state.quarryHours = Math.max(6, Math.round(state.heat / 40) * 2);
    overworldGroup.visible = false; quarryGroup.visible = true;
    player.x = 0; player.y = 0; player.z = 14; state.hp = state.maxHp;
    world.quarryRocks.forEach(r => { r.hp = r.maxHp; r.mesh.visible = true; });
    document.getElementById('quarryHudBox').classList.remove('hidden');
    showToast(`BUSTED! Remanded to House Terminus Subterranean Quarry (${state.quarryHours}h Sentence)!`, '#fb7185');
}

function exitPrisonQuarry(pardoned) {
    state.mode = 'OVERWORLD'; quarryGroup.visible = false; overworldGroup.visible = true;
    document.getElementById('quarryHudBox').classList.add('hidden');
    player.x = 0; player.z = -172; player.y = getTerrainHeight(0, -172);
    if (pardoned) {
        state.heat = 0; state.heatCheckpoint = 0; syncNoticeBoards();
        showToast("SIDEREAL SENTENCE SERVED: Warrant Cleared at World's End Gate!", '#38f8a8');
    } else {
        evolveAttribute('STEALTH', 4.0); evolveAttribute('LORE', 3.0);
        showToast("JAILBREAK! Picked the Quarry Chain-Gate — Escaped with Contraband as a Fugitive!", '#ffbe3c');
    }
}

function triggerPrimaryAttack() {
    if (state.mode === 'QUARRY') {
        player.swingTimer = 0.28; sfx.pickaxe();
        for (const r of world.quarryRocks) {
            if (r.hp > 0 && Math.hypot(r.x - player.x, r.z - player.z) < 4.0) {
                r.hp--; spawnBurst3D(r.x, 1.3, r.z, 0x9ca3af, 6);
                if (r.hp <= 0) {
                    r.mesh.visible = false; state.quarryHours = Math.max(0, state.quarryHours - 2);
                    evolveAttribute('TOUGHNESS', 2.5);
                    showToast(`Basalt Pile Hewn! +2.5 TOUGHNESS & -2.0h Sentence (${state.quarryHours}h left)`, '#38f8a8');
                    if (state.quarryHours <= 0) exitPrisonQuarry(true);
                }
                return;
            }
        }
        return;
    }

    if (player.inVehicle) {
        const v = player.inVehicle;
        if (v.spec.turret && v.turretCd <= 0) {
            v.turretCd = 0.16; sfx.bolt();
            const bx = v.x + Math.sin(v.heading) * 2.8, bz = v.z + Math.cos(v.heading) * 2.8;
            fireBolt3D(bx, v.y + 1.8, bz, Math.sin(v.heading) * 58, Math.cos(v.heading) * 58, 28, true);
        } else { v.speed = Math.min(v.spec.maxSpeed * 1.25, v.speed + 6); sfx.slash(); }
        return;
    }

    if (player.swingTimer > 0) return;
    player.swingTimer = 0.28; sfx.slash();
    const surgeMult = state.foundationFireTimer > 0 ? 3.0 : (state.wendigoForm ? 2.2 : 1.0);
    const dmg = (18 + state.attrs.MELEE_ATT * 0.35 + state.bodyRunes.L_ARM * 6) * surgeMult;
    const sx = player.x + Math.sin(player.heading) * 2.1, sz = player.z + Math.cos(player.heading) * 2.1;

    const arc = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 2.3, 10, 1, -1.2, 2.4),
        new THREE.MeshBasicMaterial({ color: state.foundationFireTimer > 0 ? 0xffbe3c : 0x2cf4e8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    arc.rotation.x = -Math.PI * 0.5; arc.rotation.z = -player.heading;
    arc.position.set(sx, player.y + 1.3, sz); overworldGroup.add(arc);
    world.particles.push({ mesh: arc, vx: 0, vy: 0.5, vz: 0, life: 0.16 });

    for (let i = world.enemies.length - 1; i >= 0; i--) {
        const e = world.enemies[i];
        if (Math.hypot(e.x - sx, e.z - sz) < 3.4) {
            evolveAttribute('MELEE_ATT', 0.9);
            if (e.superviseOnly) { e.superviseOnly = false; addHeat(45, 'Assaulted Supervising Bailiff'); }
            damageEnemy(i, dmg);
        }
    }
}

function triggerRangedBolt() {
    if (state.mode !== 'OVERWORLD' || player.inVehicle || player.boltCd > 0) return;
    player.boltCd = state.foundationFireTimer > 0 ? 0.14 : 0.32;
    sfx.bolt(); evolveAttribute('RANGED', 0.6);
    const spd = 48 + state.bodyRunes.R_ARM * 3;
    const dmg = (15 + state.attrs.RANGED * 0.3) * (state.foundationFireTimer > 0 ? 3.0 : 1.0);
    fireBolt3D(player.x + Math.sin(player.heading) * 1.2, player.y + 1.6, player.z + Math.cos(player.heading) * 1.2, Math.sin(player.heading) * spd, Math.cos(player.heading) * spd, dmg, true);
}

function fireBolt3D(x, y, z, vx, vz, dmg, friendly) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.1), new THREE.MeshBasicMaterial({ color: friendly ? 0x2cf4e8 : 0xff3b5c }));
    m.position.set(x, y, z); m.rotation.y = Math.atan2(vx, vz); overworldGroup.add(m);
    world.projectiles.push({ mesh: m, x, y, z, vx, vz, dmg, friendly, life: 1.5 });
}
function damageEnemy(idx, dmg) {
    const e = world.enemies[idx];
    if (!e) return;
    e.hp -= dmg;
    spawnBurst3D(e.x, e.y + 1.5, e.z, e.type === 'WENDIGO' ? 0x2cf4e8 : 0xe02844, 5);
    if (e.hp <= 0) {
        overworldGroup.remove(e.mesh); world.enemies.splice(idx, 1);
        state.tallies += e.type === 'OUTLAW' ? 55 : 12; state.storyDensity += 2; sfx.coin();
        if (e.type === 'OUTLAW') showToast('UNIVERSAL ACTOR PARITY: Claimed Tier-5 Rogue Outlaw Guild Bounty (+55 Tallies)!', '#ffbe3c');
        else if (e.type === 'HUNTER') { state.dossiers++; showToast('Repelled Shadow Contract Hunter! Looted +1 Fact Dossier & +12 Tallies!', '#c084fc'); }
        else if (e.type === 'GUARD' || e.type === 'BAILIFF') addHeat(35, 'Slain House Watchman');

        if (state.wendigoForm) {
            state.wendigoKillsNeeded--; state.hp = Math.min(state.maxHp, state.hp + 30);
            if (state.wendigoKillsNeeded <= 0) {
                state.wendigoForm = false; player.wendigoRig.visible = false; player.rig.visible = true;
                showToast('STARVATION SATED: Reconstituted Mortal Seeker Flesh!', '#38f8a8');
            } else showToast(`FERAL WENDIGO FEEDING: ${state.wendigoKillsNeeded} more prey needed to restore flesh!`, '#fb7185');
        }
        const secKey = `${Math.floor(e.x / 45)},${Math.floor(e.z / 45)}`;
        state.sectorKills[secKey] = (state.sectorKills[secKey] || 0) + 1;
        if (state.sectorKills[secKey] === 5) triggerFractalCascade(e.x, e.z);
    }
}

function detonateTanker3D(v) {
    sfx.boom(); state.voidFlash = 0.45;
    spawnBurst3D(v.x, v.y + 2, v.z, 0x2cf4e8, 28);
    for (let i = world.enemies.length - 1; i >= 0; i--) {
        if (Math.hypot(world.enemies[i].x - v.x, world.enemies[i].z - v.z) < 22) damageEnemy(i, 240);
    }
    showToast('SHADOWFEN GLOOM-GLASS TANKER DETONATED IN A RUNIC SHOCKWAVE!', '#2cf4e8');
    v.hp = v.maxHp; v.speed = 0; v.x = -118; v.z = 114; v.y = getTerrainHeight(-118, 114);
}

function triggerFractalCascade(epicenterX, epicenterZ) {
    sfx.voidHorn(); state.voidFlash = 0.7;
    const mat = new THREE.MeshPhongMaterial({ color: 0xd946ef, emissive: 0x6b21a8, flatShading: true, transparent: true, opacity: 0.88 });
    for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2, dist = 6 + (i % 3) * 4;
        const fx = epicenterX + Math.cos(ang) * dist, fz = epicenterZ + Math.sin(ang) * dist, fy = getTerrainHeight(fx, fz);
        const shard = new THREE.Mesh(new THREE.ConeGeometry(1.3, 8.5, 4), mat);
        shard.position.set(fx, fy + 3.8, fz); shard.rotation.z = (Math.random() - 0.5) * 0.55;
        overworldGroup.add(shard); world.fractals.push(shard);
    }
    const ry = getTerrainHeight(epicenterX, epicenterZ);
    const clue = new THREE.Mesh(new THREE.OctahedronGeometry(1.0, 0), new THREE.MeshBasicMaterial({ color: 0xf0abfc }));
    clue.position.set(epicenterX, ry + 1.2, epicenterZ); overworldGroup.add(clue);
    world.reagents.push({ x: epicenterX, y: ry, z: epicenterZ, label: 'Cascade Fault Forensics Dossier', isCascadeClue: true, mesh: clue, plume: addFocusPlume(epicenterX, ry, epicenterZ, 0xffbe3c), active: true });
    showToast('FRACTAL CASCADE ERUPTED! Concentrated slaughter ruptured local 4D space!', '#e879f9');
}

function spawnBurst3D(x, y, z, hexCol, count = 8) {
    const mat = new THREE.MeshBasicMaterial({ color: hexCol });
    for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), mat);
        m.position.set(x, y, z); overworldGroup.add(m);
        world.particles.push({ mesh: m, vx: (Math.random() - 0.5) * 14, vy: 3 + Math.random() * 9, vz: (Math.random() - 0.5) * 14, life: 0.45 });
    }
}
function handleContextUse() {
    if (state.mode === 'QUARRY') {
        if (Math.hypot(player.x - world.quarryCot.x, player.z - world.quarryCot.z) < 4.2) {
            openDialog('PRISONER STRAW COT // TERMINUS QUARRY', `Remaining Sidereal Sentence: ${state.quarryHours} Hours. Serving your sentence clears all Chancery Wanted Posters and returns you to World's End Gate.`, [
                { label: 'SERVE SENTENCE (CLEAR HEAT)', fn: () => { closeDialog(); exitPrisonQuarry(true); } },
                { label: 'KEEP ESCAPE WINDOW OPEN', fn: closeDialog }
            ]);
            return;
        }
        if (Math.hypot(player.x - world.quarryExitGate.x, player.z - world.quarryExitGate.z) < 4.8) {
            const skillScore = state.attrs.STEALTH + state.attrs.LORE;
            openDialog('LOCKED SUBTERRANEAN CHAIN-GATE', `Pick the 50-ton Grimsby gate lock using STEALTH (${Math.round(state.attrs.STEALTH)}) + LORE (${Math.round(state.attrs.LORE)}) = ${Math.round(skillScore)} (Recommended: 60+).`, [
                { label: 'PICK LOCK & ESCAPE', fn: () => { closeDialog(); if (skillScore >= 55 || Math.random() < 0.75) exitPrisonQuarry(false); else { state.quarryHours += 2; showToast('Lockpick snapped! Wardens added +2h to sentence!', '#fb7185'); } } }
            ]);
            return;
        }
        return;
    }

    if (player.inVehicle) {
        const v = player.inVehicle; player.inVehicle = null;
        player.x = v.x - Math.cos(v.heading) * 2.8; player.z = v.z + Math.sin(v.heading) * 2.8;
        player.y = getTerrainHeight(player.x, player.z);
        player.rig.visible = !state.wendigoForm; player.wendigoRig.visible = state.wendigoForm;
        sfx.updateEngine(false, 0); showToast(`Exited ${v.spec.name}`, '#eae6dc');
        return;
    }

    for (const v of world.vehicles) {
        if (Math.hypot(v.x - player.x, v.z - player.z) < 4.6) {
            player.inVehicle = v; player.rig.visible = false; player.wendigoRig.visible = false;
            const wasAI = v.aiDriver; v.aiDriver = false;
            if (v.cratesLeft > 0) {
                state.fuelCrates += v.cratesLeft; const looted = v.cratesLeft; v.cratesLeft = 0;
                addHeat(65, `Hijacked ${v.spec.name} (+${looted} Fuel Crates!)`);
            } else if (wasAI || v.kind === 'CHARIOT') addHeat(40, `Grand Theft ${v.spec.name}`);
            else showToast(`Mounted ${v.spec.name} — [WASD] Drive, [SPACE] Drift!`, '#2cf4e8');
            return;
        }
    }

    for (const c of world.fuelCrates) {
        if (!c.collected && Math.hypot(c.x - player.x, c.z - player.z) < 3.6) {
            c.collected = true; c.mesh.visible = false; c.plume.mesh.visible = false;
            state.fuelCrates++; sfx.coin();
            addHeat(45, 'Stole Crown Barrier Fuel Crate');
            return;
        }
    }

    for (const r of world.reagents) {
        if (r.active && Math.hypot(r.x - player.x, r.z - player.z) < 3.6) {
            r.active = false; r.mesh.visible = false; r.plume.mesh.visible = false;
            sfx.coin(); evolveAttribute('SURVIVAL', 1.5);
            if (r.isCascadeClue) {
                state.dossiers++; state.truths.cascadeForensics = true;
                showToast('Minted 5-Property Fact Dossier: Concentrated Slaughter Triggers Fractal Cascades!', '#e879f9');
            } else { state.tallies += 14; showToast(`Harvested ${r.label} (+14 Tallies, +SURVIVAL)!`, '#38f8a8'); }
            return;
        }
    }

    if (state.activeContract && !state.activeContract.collected && Math.hypot(state.activeContract.x - player.x, state.activeContract.z - player.z) < 4.5) {
        state.activeContract.collected = true;
        if (state.activeContract.mesh) overworldGroup.remove(state.activeContract.mesh);
        sfx.carve();
        const ang = Math.random() * Math.PI * 2;
        spawnEnemy('HUNTER', player.x + Math.cos(ang) * 15, player.z + Math.sin(ang) * 15);
        showToast('CONTRACT ITEM SECURED! AMBUSH: A Shadow Contract Hunter tracked you from the Board!', '#c084fc');
        return;
    }

    if (world.epitaphAltar && Math.hypot(world.epitaphAltar.x - player.x, world.epitaphAltar.z - player.z) < 4.8) {
        state.epitaphRevealed = true; state.truths.sixThousandGap = true; state.truths.founderBetrayal = true;
        const epActor = state.actorsDossier.find(a => a.id === 'epitaph');
        if (epActor) { epActor.status = 'ALIVE'; epActor.loc = 'Settlement #21: Epitaph [175,-175]'; }
        openDialog('SETTLEMENT #21: EPITAPH // THE 18,000-YEAR LEDGER', 'You stand inside the 21st physical anchor masked by Fallen-Era Lost Illusion Runes. Two truths are carved in bedrock: (1) Every 14-day Forest blink skips 7 objective days in the White Void—6,000 years are missing from Crown memory. (2) The 19 Noble Founders stabbed Korvan in the back mid-ritual.', [
            { label: 'MINT 2 LEGENDARY FACT DOSSIERS (+25 STORY DENSITY)', fn: () => { state.dossiers += 2; state.storyDensity += 25; evolveAttribute('LORE', 12); sfx.carve(); closeDialog(); showToast('UNCOVERED THE PRIMAL MYSTERY! +2 Fact Dossiers, +12 LORE, Crow Awakened!', '#ffbe3c'); } }
        ]);
        return;
    }
    if (world.weavePortal && Math.hypot(world.weavePortal.x - player.x, world.weavePortal.z - player.z) < 4.8) {
        state.visitedWeave = true;
        const actions = [{
            label: 'REST & MEND VITAE (10 TALLIES)',
            fn: () => { if (state.tallies >= 10) { state.tallies -= 10; state.hp = state.maxHp; sfx.coin(); showToast('Rested in The Weave zero-time pocket tavern (Full HP)!', '#38f8a8'); } closeDialog(); }
        }];
        if (state.activeContract && state.activeContract.collected) {
            actions.unshift({ label: `TURN IN 5X CONTRACT (+${state.activeContract.rewardTallies} TALLIES)`, fn: () => completeActiveContract() });
        }
        openDialog('THE WEAVE // ZERO-TIME POCKET TAVERN', 'Tavern Keep: "Time stands still inside The Weave, Seeker. Check the Careers Boards for 5x Merchant Contracts, fence stolen Crown Barrier Fuel to Master Corvus Crow at The Rookery [135,95], and leave at least ONE Wanted Poster standing before Sunset so the House Scribe lowers your permanent warrant!"', actions);
        return;
    }

    for (const cb of world.careerBoards) {
        if (Math.hypot(cb.x - player.x, cb.z - player.z) < 4.5) {
            const actions = [];
            if (state.activeContract && state.activeContract.collected) {
                actions.push({ label: `REDEEM COMPLETED CONTRACT (+${state.activeContract.rewardTallies}T)`, fn: () => completeActiveContract() });
            }
            actions.push(
                { label: '5X REAGENT CONTRACT (+55 TALLIES, +8 STAT)', fn: () => { assignFieldContract(false); closeDialog(); } },
                { label: 'BLATANT BAD DEAL LOYALTY TEST (+5T, +25 HOUSE FAVOR)', fn: () => { assignFieldContract(true); closeDialog(); } }
            );
            openDialog(`${cb.settlement.name} // CAREERS & GUILD BOARD`, 'Merchant Liaison Contracts grant 5x Proficiency. Beware: Shadow Rivals loiter near boards and ambush once you secure the target item!', actions);
            return;
        }
    }

    for (const npc of world.npcs) {
        if (Math.hypot(npc.x - player.x, npc.z - player.z) < 4.5) { openLoreNPCDialog(npc); return; }
    }
}

function openLoreNPCDialog(npc) {
    if (npc.id === 'corvus') {
        openDialog('MASTER CORVUS CROW // WHISPER GUILD FENCE', '"Sleepless nights, Seeker? Bring me hijacked Crown Barrier Fuel Crates or 5-Property Fact Dossiers, and House Crow will turn contraband into clean Rúnakefli Tallies."', [
            { label: `FENCE 1 FUEL CRATE (+45 TALLIES) [Held:${state.fuelCrates}]`, fn: () => { if (state.fuelCrates > 0) { state.fuelCrates--; state.tallies += 45; sfx.coin(); showToast('Fenced Barrier Fuel Crate to Corvus Crow (+45 Tallies)!', '#c084fc'); openLoreNPCDialog(npc); } } },
            { label: `SELL 1 FACT DOSSIER (+65 TALLIES) [Held:${state.dossiers}]`, fn: () => { if (state.dossiers > 0) { state.dossiers--; state.tallies += 65; sfx.coin(); showToast('Sold 5-Property Fact Dossier to Whisper Guild (+65 Tallies)!', '#2cf4e8'); openLoreNPCDialog(npc); } } },
            { label: 'TRAIN STEALTH (+10 up to 150 Cap) [25T]', fn: () => trainWithMaster('STEALTH', 25, npc) }
        ]);
    } else if (npc.id === 'nedaf') {
        openDialog('DIRECTOR JESS NEDAF // OBSIDIAN CITADEL PROTOCOL', '"No, this Citadel is not a castle—it is a Forward Operating Base. Submit anomalous dossiers under Form 12-B and keep my Compliance Bolt-Caster calibrated while I locate the Door."', [
            { label: 'CALIBRATE BOLT-CASTER (+10 RANGED, 25T)', fn: () => trainWithMaster('RANGED', 25, npc) },
            { label: 'STUDY OCP ARCHIVES (+10 LORE, 25T)', fn: () => trainWithMaster('LORE', 25, npc) }
        ]);
    } else if (npc.id === 'vane') {
        openDialog("HIGH MARSHAL VANE // 300 GUARDIANS OF TERMINUS", `"Beyond World's End Gate the white peaks climb on forever. No patrol has ever found another side, and the frost takes everyone who refuses to turn back. Remember the Terminus proverb: Every hurried ascension buries a future elder."`, [
            { label: 'DRILL TOUGHNESS (+10 up to 150 Cap) [25T]', fn: () => trainWithMaster('TOUGHNESS', 25, npc) },
            { label: 'DRILL MELEE_DEF (+10 up to 150 Cap) [25T]', fn: () => trainWithMaster('MELEE_DEF', 25, npc) }
        ]);
    } else {
        const statKey = npc.id === 'oakheart' ? 'MELEE_ATT' : (npc.id === 'cull' ? 'SURVIVAL' : 'FOCUS');
        openDialog(npc.name, `"Institutional True Masters can only instruct a seeker up to 150 / 200 (${statKey}). The final 50 points of Dangerous Understanding must be forged in live field crucibles."`, [
            { label: `TRAIN ${statKey} (+10 up to 150 Cap) [25T]`, fn: () => trainWithMaster(statKey, 25, npc) }
        ]);
    }
}
function trainWithMaster(statKey, cost, npc) {
    if (state.attrs[statKey] >= 150) { showToast(`TRUE MASTER CEILING (150/200) REACHED! Points 151-200 require live combat crucibles!`, '#ffbe3c'); return; }
    if (state.tallies < cost) { showToast(`Need ${cost} Rúnakefli Tallies for True Master instruction!`, '#fb7185'); return; }
    state.tallies -= cost; state.attrs[statKey] = Math.min(150, state.attrs[statKey] + 10); state.attrUsedToday[statKey] = true;
    sfx.carve(); showToast(`Trained ${statKey} to ${Math.round(state.attrs[statKey])} / 150 True Master Cap!`, '#38f8a8');
    openLoreNPCDialog(npc);
}

function assignFieldContract(isBadDeal) {
    if (state.activeContract && state.activeContract.mesh) overworldGroup.remove(state.activeContract.mesh);
    const angle = Math.random() * Math.PI * 2, dist = 65 + Math.random() * 85;
    const tx = Math.max(-210, Math.min(210, Math.cos(angle) * dist)), tz = Math.max(-170, Math.min(190, Math.sin(angle) * dist)), ty = getTerrainHeight(tx, tz);
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), new THREE.MeshPhongMaterial({ color: 0xffbe3c, emissive: 0xb45309, flatShading: true }));
    mesh.position.set(tx, ty + 1.3, tz); overworldGroup.add(mesh); addFocusPlume(tx, ty, tz, 0xffbe3c);
    state.activeContract = { title: isBadDeal ? 'Blatant Bad Deal: Suicidal Churn Audit' : '5x Merchant Reagent Extraction', x: tx, z: tz, collected: false, isBadDeal, rewardTallies: isBadDeal ? 8 : 55, mesh };
    showToast(`CONTRACT LOGGED: Head to [${Math.round(tx)}, ${Math.round(tz)}] on Radar!`, '#ffbe3c');
}

function completeActiveContract() {
    const ac = state.activeContract; if (!ac) return;
    state.tallies += ac.rewardTallies; if (ac.isBadDeal) state.favor += 25; state.storyDensity += 5;
    evolveAttribute('LORE', 5.0); evolveAttribute('SURVIVAL', 5.0); state.activeContract = null;
    sfx.carve(); closeDialog();
    showToast(ac.isBadDeal ? 'LOYALTY TEST PASSED: +25 Noble House Favor & 5x Proficiency!' : '5X MERCHANT CONTRACT REDEEMED: +55 Tallies & +5.0 Skill!', '#38f8a8');
}

function handleAnchorInfuseOrSiphon(infuse) {
    for (const a of world.anchors) {
        if (Math.hypot(a.x - player.x, a.z - player.z) < 6.5) {
            if (infuse) {
                if (state.fuelCrates <= 0) { showToast('No Barrier Fuel Crates carried! Hijack a Fuel Convoy or raid a Depot!', '#fb7185'); return; }
                state.fuelCrates--; a.settlement.fuelLevel = Math.min(1.4, a.settlement.fuelLevel + 0.35); a.dome.scale.setScalar(a.settlement.fuelLevel);
                state.heat = Math.max(0, state.heat - 35); state.tallies += 35; state.favor += 10; syncNoticeBoards(); sfx.carve();
                showToast(`Infused Barrier Fuel into ${a.settlement.name} Anchor! (-35 Heat, +35 Tallies, Dome Expanded!)`, '#2cf4e8');
            } else {
                if (a.settlement.fuelLevel <= 0.2) { showToast(`${a.settlement.name}'s Anchor-Stone is already starved!`, '#fb7185'); return; }
                a.settlement.fuelLevel = Math.max(0.15, a.settlement.fuelLevel - 0.35); a.dome.scale.setScalar(a.settlement.fuelLevel);
                state.fuelCrates++; sfx.coin(); addHeat(50, `Siphoned Anchor Fuel from ${a.settlement.name} (Dome Weakened!)`);
            }
            return;
        }
    }
}

function handlePosterRip() {
    for (const nb of world.noticeBoards) {
        if (Math.hypot(nb.x - player.x, nb.z - player.z) < 5.2) {
            if (state.heat <= 0) { showToast('Noticeboard is clear — no Wanted Posters bear your face.', '#9ca3af'); return; }
            if (state.heat >= 400) { showToast('400+ INFAMY THRESHOLD! Every watchman knows your face — ripping posters no longer lowers Heat!', '#fb7185'); return; }
            state.heat = Math.max(0, state.heat - 10); syncNoticeBoards(); sfx.rip();
            const rem = Math.ceil(state.heat / 10);
            showToast(`Ripped Wanted Poster (-10 Heat → ${state.heat}) // ${rem === 1 ? 'LEAVE 1 POSTER FOR SUNSET SCRIBE AUDIT TO RATCHET QUOTA DOWN!' : `${rem} Posters left on board`}`, '#38f8a8');
            return;
        }
    }
    handleAnchorInfuseOrSiphon(true);
}

let toastTimeout = null;
function showToast(msg, color = '#2cf4e8') {
    const banner = document.getElementById('toastBanner'), txt = document.getElementById('toastText');
    if (!banner || !txt) return;
    txt.textContent = msg; txt.style.color = color; banner.classList.remove('hidden');
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => banner.classList.add('hidden'), 4200);
}

function openDialog(speaker, text, actions = []) {
    const box = document.getElementById('dialogBox');
    document.getElementById('dialogSpeaker').textContent = speaker;
    document.getElementById('dialogText').textContent = text;
    const actWrap = document.getElementById('dialogActions'); actWrap.innerHTML = '';
    actions.forEach(a => { const btn = document.createElement('button'); btn.className = 'hud-btn'; btn.textContent = a.label; btn.addEventListener('click', a.fn); actWrap.appendChild(btn); });
    box.classList.remove('hidden');
}
function closeDialog() { document.getElementById('dialogBox').classList.add('hidden'); }
function toggleLogModal(force) {
    const modal = document.getElementById('logModal'), willOpen = typeof force === 'boolean' ? force : modal.classList.contains('hidden');
    if (willOpen) { renderLogModalBody(); modal.classList.remove('hidden'); } else modal.classList.add('hidden');
}
function carveBodyRune(site) {
    const curTier = state.bodyRunes[site.id] || 0;
    if (curTier >= 8) { showToast(`${site.name} already holds all 8 Ascension Tiers!`, '#ffbe3c'); return; }
    const cost = 20 + curTier * 15;
    if (state.tallies < cost) { showToast(`Need ${cost} Rúnakefli Tallies to inscribe Tier ${curTier + 1} on ${site.name}!`, '#fb7185'); return; }
    state.tallies -= cost; state.bodyRunes[site.id] = curTier + 1; state.storyDensity += 8;
    if (site.id === 'NECK') { state.maxHp += 8; state.hp = Math.min(state.maxHp, state.hp + 8); }
    evolveAttribute(site.stat, 6);
    const totalRunes = Object.values(state.bodyRunes).reduce((a, b) => a + b, 0);
    const minTierAll = Math.min(...Object.values(state.bodyRunes));
    if (totalRunes % 3 === 0 || minTierAll > 0) {
        state.foundationFireTimer = 120;
        showToast(`FOUNDATION FIRE IGNITED (120s +200% SURGE)! "The body celebrates before it pays."`, '#ffbe3c');
    } else showToast(`Carved ${site.rune} [Tier ${curTier + 1}/8] into ${site.name} (+8 Story Density)!`, '#2cf4e8');
    sfx.carve(); renderLogModalBody();
}

function renderLogModalBody() {
    const body = document.getElementById('logModalBody'); body.innerHTML = '';
    if (state.activeTab === 'QUESTS') {
        const objSec = document.createElement('div');
        objSec.className = 'bg-black/40 border border-zinc-700 rounded p-3 space-y-2';
        const contractLine = state.activeContract
            ? `<span class="text-amber-300 font-bold">${state.activeContract.title}:</span> ${state.activeContract.collected ? 'Objective secured! Return to any Careers Board or The Weave Tavern to redeem.' : `Recover target at [${Math.round(state.activeContract.x)}, ${Math.round(state.activeContract.z)}]. Beware stalking Contract Hunters!`}`
            : 'No active merchant contract. Inspect any green-trimmed Village Careers Board for 5x Proficiency work.';
        objSec.innerHTML = `
            <div class="pixel-font text-[9px] text-amber-300">ACTIVE SEEKER LEDGER & EPISTEMIC DISCOVERIES</div>
            <div class="text-zinc-200">${contractLine}</div>
            <div class="grid grid-cols-1 gap-2 pt-1 text-sm">
                <div class="p-2 rounded border ${state.truths.sixThousandGap ? 'border-cyan-400 text-cyan-200 bg-cyan-950/30' : 'border-zinc-800 text-zinc-500'}">${state.truths.sixThousandGap ? '✓ UNCOVERED:' : '🔒 LOCKED:'} The 6,000-Year White Void Gap</div>
                <div class="p-2 rounded border ${state.truths.founderBetrayal ? 'border-amber-400 text-amber-200 bg-amber-950/30' : 'border-zinc-800 text-zinc-500'}">${state.truths.founderBetrayal ? '✓ UNCOVERED:' : '🔒 LOCKED:'} Betrayal of Korvan by the 19 Founders</div>
                <div class="p-2 rounded border ${state.truths.cascadeForensics ? 'border-purple-400 text-purple-200 bg-purple-950/30' : 'border-zinc-800 text-zinc-500'}">${state.truths.cascadeForensics ? '✓ UNCOVERED:' : '🔒 LOCKED:'} Mass-Slaughter Fractal Cascade Trigger</div>
            </div>`;
        body.appendChild(objSec);

        const actorWrap = document.createElement('div'); actorWrap.className = 'space-y-1.5';
        actorWrap.innerHTML = `<div class="pixel-font text-[9px] text-cyan-300 pt-1">KNOWN CHARACTERS DOSSIER (LIVE ACTOR TRACKER)</div>`;
        state.actorsDossier.forEach(a => {
            const badgeCol = a.status === 'ALIVE' ? 'bg-emerald-950 text-emerald-300 border-emerald-500/50' : (a.status === 'LOST' ? 'bg-amber-950 text-amber-300 border-amber-500/50' : 'bg-red-950 text-red-300 border-red-500/50');
            const row = document.createElement('div'); row.className = 'flex flex-wrap items-center justify-between gap-2 bg-black/35 border border-zinc-800 px-3 py-2 rounded';
            row.innerHTML = `<div><span class="font-bold text-zinc-100">${a.name}</span><span class="text-zinc-400 text-sm"> — ${a.role}</span><div class="text-xs text-zinc-400">Seat: ${a.loc} • Master: <span class="text-cyan-300">${a.trainer}</span></div></div><span class="pixel-font text-[8px] px-2 py-1 rounded border ${badgeCol}">${a.status}</span>`;
            actorWrap.appendChild(row);
        });
        body.appendChild(actorWrap);
    }
    else if (state.activeTab === 'STATS') {
        const note = document.createElement('div'); note.className = 'text-sm text-zinc-300 bg-black/40 border border-zinc-700 p-2.5 rounded';
        note.innerHTML = `Institutional True Masters cap instruction at <b class="text-amber-300">150 / 200</b>. Points <b class="text-cyan-300">151–200</b> require live field crucibles. Skills above the <b class="text-rose-300">185 Legendary Atrophy Floor</b> decay when idle across a Day rollover, never dropping below 185.`;
        body.appendChild(note);
        const grid = document.createElement('div'); grid.className = 'grid grid-cols-2 gap-2';
        CORE_ATTR_DEFS.forEach(def => {
            const val = state.attrs[def.key] || 30, pct = Math.min(100, (val / 200) * 100);
            const card = document.createElement('div'); card.className = 'bg-black/40 border border-zinc-800 p-2.5 rounded space-y-1';
            card.innerHTML = `<div class="flex justify-between text-sm"><span class="font-bold text-amber-200">${def.key}</span><span class="text-cyan-300 font-bold">${val.toFixed(1)} / 200</span></div><div class="w-full h-2 bg-zinc-900 rounded overflow-hidden border border-zinc-700"><div class="h-full attr-fill" style="width:${pct}%"></div></div><div class="text-xs text-zinc-400">Seat: ${def.seat}</div>`;
            grid.appendChild(card);
        });
        body.appendChild(grid);
    } else {
        const total = Object.values(state.bodyRunes).reduce((a, b) => a + b, 0);
        const topInfo = document.createElement('div'); topInfo.className = 'bg-black/40 border border-zinc-700 p-3 rounded flex flex-wrap items-center justify-between gap-2';
        topInfo.innerHTML = `<div><div class="pixel-font text-[9px] text-amber-300">FLESH AS THE LEDGER: ${total} / 48 INSCRIPTIONS</div><div class="text-sm text-zinc-300">Carving Elder Futhark staves ignites 120s <b>Foundation Fire (+200%)</b>, raising <b>Story Density (${state.storyDensity})</b>!</div></div><div class="pixel-font text-[9px] text-amber-200">᛭ TALLIES: ${state.tallies}</div>`;
        body.appendChild(topInfo);
        const siteGrid = document.createElement('div'); siteGrid.className = 'grid grid-cols-2 gap-2.5';
        BODY_SITES.forEach(site => {
            const tier = state.bodyRunes[site.id] || 0, cost = 20 + tier * 15;
            const card = document.createElement('div'); card.className = 'bg-black/45 border border-zinc-800 p-3 rounded flex items-center justify-between gap-2';
            const info = document.createElement('div'); info.innerHTML = `<div class="font-bold text-cyan-200">${site.name} — <span class="text-amber-300">${site.rune}</span></div><div class="text-xs text-zinc-400">Tier ${tier} / 8 • ${site.bonus}</div>`;
            const btn = document.createElement('button'); btn.className = 'hud-btn shrink-0'; btn.textContent = tier >= 8 ? 'MAX TIER VIII' : `CARVE (${cost}T)`; btn.disabled = tier >= 8;
            btn.addEventListener('click', () => carveBodyRune(site)); card.append(info, btn); siteGrid.appendChild(card);
        });
        body.appendChild(siteGrid);
    }
}
function damagePlayer(rawDmg, attackerType) {
    if (player.invuln > 0) return;
    if (player.inVehicle) {
        const v = player.inVehicle; v.hp -= rawDmg; state.dmgFlash = 0.35;
        if (v.hp <= 0) {
            const wasVolatile = v.spec.volatile; player.inVehicle = null;
            player.x = v.x + 3.2; player.z = v.z + 3.2; player.y = getTerrainHeight(player.x, player.z);
            player.rig.visible = !state.wendigoForm; player.wendigoRig.visible = state.wendigoForm;
            sfx.updateEngine(false, 0);
            if (wasVolatile) detonateTanker3D(v);
            else { sfx.boom(); v.hp = v.maxHp; v.speed = 0; showToast(`${v.spec.name} wrecked! Ejected onto road!`, '#fb7185'); }
        }
        return;
    }

    const armorRed = Math.min(0.55, (state.attrs.TOUGHNESS * 0.002) + state.bodyRunes.CHEST * 0.03);
    const dmg = Math.max(2, rawDmg * (1 - armorRed));
    state.hp -= dmg; state.dmgFlash = 0.6; player.invuln = 0.35;
    evolveAttribute('TOUGHNESS', 0.45);

    if (state.hp > 0 && state.hp < state.maxHp * 0.42 && (state.day - state.lastHuntsmanDay >= 3) && !state.wendigoForm) {
        state.lastHuntsmanDay = state.day;
        for (let i = world.enemies.length - 1; i >= 0; i--) {
            if (Math.hypot(world.enemies[i].x - player.x, world.enemies[i].z - player.z) < 18) {
                spawnBurst3D(world.enemies[i].x, world.enemies[i].y + 1.5, world.enemies[i].z, 0xffbe3c, 8);
                overworldGroup.remove(world.enemies[i].mesh); world.enemies.splice(i, 1);
            }
        }
        state.hp = Math.max(5, Math.round(state.maxHp * 0.08));
        state.scornTimer = 45; state.orbActive = true; sfx.voidHorn();
        showToast("THE HUNTSMAN'S TWISTED RESCUE: Threats slain, beaten to 8% HP, Orb & Huntsman's Scorn applied!", '#ffbe3c');
        return;
    }

    if (state.hp <= 0) {
        if ((attackerType === 'GUARD' || attackerType === 'BAILIFF' || attackerType === 'BOUNTY') && state.heat >= 80) remandToPrisonQuarry();
        else if (!state.wendigoForm) {
            state.wendigoForm = true; state.wendigoKillsNeeded = 3; state.hp = Math.round(state.maxHp * 0.75);
            player.rig.visible = false; player.wendigoRig.visible = true; sfx.voidHorn();
            showToast('SPATIAL COLLAPSE REBIRTH: Risen as a Lesser Feral Wendigo! Devour 3 prey to restore mortal flesh!', '#e02844');
        } else {
            state.wendigoForm = false; player.wendigoRig.visible = false; player.rig.visible = true;
            player.x = 0; player.z = 14; player.y = getTerrainHeight(0, 14); state.hp = state.maxHp;
            showToast('Re-tethered at Obsidian Citadel Anchor-Stone!', '#2cf4e8');
        }
    }
}

function applyLegendaryAtrophyAndRollover() {
    Object.keys(state.attrs).forEach(k => {
        if (state.attrs[k] > 185 && !state.attrUsedToday[k]) state.attrs[k] = Math.max(185, +(state.attrs[k] - 1.25).toFixed(2));
    });
    state.attrUsedToday = {};
}

function triggerFortnightlyShift() {
    sfx.voidHorn(); state.voidFlash = 1.0;
    world.anchors.forEach(a => {
        if (!a.settlement.hidden) { a.settlement.fuelLevel = Math.max(0.2, +(a.settlement.fuelLevel - 0.22).toFixed(2)); a.dome.scale.setScalar(a.settlement.fuelLevel); }
    });
    respawnWildNodes();
    world.enemies.forEach(e => {
        if (e.type === 'WENDIGO' || e.type === 'OUTLAW') { e.x = (Math.random() - 0.5) * 320; e.z = (Math.random() - 0.5) * 300; e.y = getTerrainHeight(e.x, e.z); }
    });
    world.fuelCrates.forEach(c => { c.collected = false; c.mesh.visible = true; c.plume.mesh.visible = true; });
    showToast('DAY 14 WHITE VOID SHIFT COMPLETE: 7 Objective Days Skipped! Unanchored Forest Reconfigured!', '#ffffff');
}