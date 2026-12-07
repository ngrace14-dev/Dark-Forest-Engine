// === [MODULE: 06_gameplay_loop_and_boot.js] — Input, 14-Day Shift, Sunset Audit, Atrophy Rollover & BetaMonolith Hook ===

const keys = {};

function toggleCamMode() {
    GameState.camMode = GameState.camMode === 'ISO' ? 'OTS' : 'ISO';
    BetaUI.toast(GameState.camMode === 'ISO' ? 'Classic Isometric 25° NE Projection' : 'Over-the-Shoulder 60° Camera');
    BetaUI.syncHud();
}

function toggleFocusMode() {
    GameState.focusActive = !GameState.focusActive;
    if (typeof document !== 'undefined') document.getElementById('viewport-wrap')?.classList.toggle('focus-eagle-eye', GameState.focusActive);
    if (GameState.focusActive) SkillEngine.evolveInField('FOCUS', 1.2);
    BetaUI.toast(GameState.focusActive ? "Seeker's Focus Eagle-Eye Active" : "Seeker's Focus Disengaged");
    BetaUI.syncHud();
}

function triggerCrowShadowBlink() {
    GameState.x = Math.max(-175, Math.min(175, GameState.x + Math.sin(GameState.heading) * 18));
    GameState.z = Math.max(-175, Math.min(175, GameState.z + Math.cos(GameState.heading) * 18));
    SkillEngine.evolveInField('shadow_blink_ambush', 2.0);
    BetaSFX.blink();
    BetaUI.toast('House Crow Spatial-Fold Shadow-Blink [X] executed!');
}

function toggleSensoryVoid() {
    GameState.sensoryVoid = !GameState.sensoryVoid;
    if (typeof document !== 'undefined') document.getElementById('viewport-wrap')?.classList.toggle('sensory-void', GameState.sensoryVoid);
    BetaUI.toast(GameState.sensoryVoid ? 'Lost Illusion Sensory Void [Z]: Story Density masked to 0!' : 'Sensory Void dropped.');
    BetaUI.syncHud();
}

function tearWantedPoster() {
    if (GameState.heat <= 0) { BetaUI.toast('No Chancery Wanted Posters bear your name.'); return; }
    if (GameState.heat >= 400) { BetaUI.toast('400+ Infamy: Watchmen know your face — tearing posters no longer lowers Heat!'); return; }
    GameState.heat = Math.max(0, GameState.heat - 10);
    BetaSFX.coin();
    BetaUI.toast(`Tore Wanted Poster (-10 Heat -> ${GameState.heat}). Leave at least 1 before 19:00 Sunset Audit!`);
    BetaUI.syncHud();
}

function advanceDayAndShift(days = 1) {
    for (let i = 0; i < days; i++) {
        GameState.day++;
        const decayed = SkillEngine.applyDailyAtrophyRollover(GameState.day);
        if (decayed.length) BetaUI.toast(`>185 Differential Atrophy: ${decayed.slice(0, 3).join(', ')}`);
        if (GameState.day > 14 && GameState.clock >= 6.0) {
            triggerDawnShift0600();
        }
    }
    BetaUI.syncHud();
}

function triggerDawnShift0600() {
    GameState.day = 1;
    GameState.shiftCount++;
    CompactedHistoryEngine.erodeAllPackets();
    World3D.rebuildShiftFlora();
    FloraSystem.respawnAll();
    BetaSFX.shift();
    if (GameState.hunger <= 15 && GameState.warmth <= 15 && !GameState.wendigoForm) {
        GameState.wendigoForm = true;
        GameState.wendigoKillsNeeded = 3;
        CompactedHistoryEngine.mintFactPacket('SHIFT', 'Frost-Starvation Wendigo Rebirth', 'Starvation + Freezing at 06:00 Dawn Shift turned a seeker feral.', 'SURFACE_VILLAGES', 'SUPPRESSED_ROOT');
    }
    BetaUI.toast(`06:00 DAWN SHIFT #${GameState.shiftCount} (POEM #11)! Paths rotated & 28 biome flora nodes respawned.`);
}

function bindBetaInputs() {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', (e) => {
        keys[e.code] = true;
        if (e.code === 'Escape' && GameState.activeModal) { BetaUI.closeModal(); return; }
        if (GameState.activeModal) return;
        if (e.code === 'KeyV') toggleCamMode();
        else if (e.code === 'KeyF') toggleFocusMode();
        else if (e.code === 'KeyX') triggerCrowShadowBlink();
        else if (e.code === 'KeyZ') toggleSensoryVoid();
        else if (e.code === 'KeyT') tearWantedPoster();
        else if (e.code === 'KeyC') BetaUI.openModal('FLESH');
        else if (e.code === 'KeyM') BetaUI.openModal('ATLAS');
        else if (e.code === 'KeyB') BetaUI.openModal('OBSERVATORY');
        else if (e.code === 'KeyG') BetaUI.openModal('TACTICAL');
        else if (e.code === 'KeyU') BetaUI.openModal('ASSET_FORGE');
        else if (e.code === 'KeyL') BetaUI.openModal('CODEX', 'POEMS');
        else if (e.code === 'KeyE') {
            const rescued = TileGrid5x5.rescueNearestLost(GameState.x, GameState.z);
            if (rescued) { BetaSFX.coin(); BetaUI.toast(`Rescued ${rescued.name} (+18T)!`); return; }
            const harv = FloraSystem.harvestNearest(GameState.x, GameState.z);
            if (harv) { BetaSFX.coin(); BetaUI.toast(`Harvested ${harv.yieldItem} (+10T)!`); return; }
            BetaUI.openModal('SITE', 'OVERVIEW');
        }
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });

    document.getElementById('btn-cam')?.addEventListener('click', toggleCamMode);
    document.getElementById('btn-focus')?.addEventListener('click', toggleFocusMode);
    document.getElementById('btn-blink')?.addEventListener('click', triggerCrowShadowBlink);
    document.getElementById('btn-void')?.addEventListener('click', toggleSensoryVoid);
    document.getElementById('btn-flesh')?.addEventListener('click', () => BetaUI.openModal('FLESH'));
    document.getElementById('btn-atlas')?.addEventListener('click', () => BetaUI.openModal('ATLAS'));
    document.getElementById('btn-obs')?.addEventListener('click', () => BetaUI.openModal('OBSERVATORY'));
    document.getElementById('btn-tac')?.addEventListener('click', () => BetaUI.openModal('TACTICAL'));
    document.getElementById('btn-forge')?.addEventListener('click', () => BetaUI.openModal('ASSET_FORGE'));
    document.getElementById('btn-codex')?.addEventListener('click', () => BetaUI.openModal('CODEX', 'POEMS'));
    document.getElementById('btn-site')?.addEventListener('click', () => BetaUI.openModal('SITE', 'OVERVIEW'));
    document.getElementById('btn-modal-close')?.addEventListener('click', () => BetaUI.closeModal());
    document.getElementById('btn-audio')?.addEventListener('click', (e) => {
        BetaSFX.enabled = !BetaSFX.enabled;
        e.currentTarget.classList.toggle('active', BetaSFX.enabled);
        e.currentTarget.textContent = BetaSFX.enabled ? '♪ SFX' : '♪ MUTE';
    });
}

function stepSimulation(dt) {
    if (!GameState.activeModal) {
        let ix = 0, iz = 0;
        if (keys['KeyW'] || keys['ArrowUp']) iz -= 1;
        if (keys['KeyS'] || keys['ArrowDown']) iz += 1;
        if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) ix += 1;
        const mag = Math.hypot(ix, iz);
        if (mag > 0) {
            const drift = TileGrid5x5.computeDenaryDrift(GameState.x, GameState.z);
            const spd = (GameState.foundationFireTimer > 0 ? 34 : 22) / Math.max(1, Math.sqrt(drift));
            GameState.heading = Math.atan2(ix, iz);
            GameState.x = Math.max(-175, Math.min(175, GameState.x + (ix / mag) * spd * dt));
            GameState.z = Math.max(-175, Math.min(175, GameState.z + (iz / mag) * spd * dt));
            SkillEngine.evolveInField('SURVIVAL', 0.08 * dt);
            const tile = TileGrid5x5.toTile(GameState.x, GameState.z);
            if (tile.key !== TileGrid5x5.currentTileKey) {
                const res = TileGrid5x5.evaluateTileEntry(tile.tx, tile.tz);
                if (res.spawnedLost) BetaUI.toast(`1% Deep-Wilderness Discovery: ${res.actor.name} spotted on [${tile.key}]!`);
            }
            MicroPhysicsAndVoid.rollMaterialPermutation();
        }
    }

    MicroPhysicsAndVoid.rollPhaseShiftBreach();
    if (GameState.foundationFireTimer > 0) GameState.foundationFireTimer = Math.max(0, GameState.foundationFireTimer - dt);
    const wardRegen = (GameState.crowAwakened ? 1.5 : 1.0) * 8 * dt;
    GameState.ward = Math.min(100, GameState.ward + wardRegen);
    GameState.hunger = Math.max(0, GameState.hunger - 0.12 * dt);
    GameState.warmth = Math.max(0, GameState.warmth - 0.10 * dt);

    // 19:00 Sunset Scribe Audit + Day Clock + 24h Huntsman's Scorn tick
    GameState.clock += dt * 0.35;
    HuntsmanMantleSystem.tickHours(dt * 0.35);
    if (GameState.clock >= 19.0 && GameState.sunsetAuditedDay !== GameState.day) {
        GameState.sunsetAuditedDay = GameState.day;
        if (GameState.heatCheckpoint > 0) {
            if (GameState.heat === 0) {
                GameState.heat = GameState.heatCheckpoint;
                BetaUI.toast(`19:00 SUNSET AUDIT: 0 Posters left -> Full Heat (${GameState.heat}) re-posted!`);
            } else {
                GameState.heatCheckpoint = GameState.heat;
                BetaUI.toast(`19:00 SUNSET AUDIT: Reduced Poster Quota logged (${GameState.heat}).`);
            }
        }
    }
    if (GameState.clock >= 24.0) {
        GameState.clock -= 24.0;
        advanceDayAndShift(1);
    }
    if (GameState.day > 14 && GameState.clock >= 6.0) {
        triggerDawnShift0600();
    }

    // Huntsman & Orb <45% HP check
    if (GameState.hp < GameState.maxHp * 0.45 && !GameState.sensoryVoid && !GameState.orbMarkActive) {
        GameState.orbMarkActive = true;
        CompactedHistoryEngine.mintFactPacket('FORCE', 'Huntsman Spherical Idol Mark', 'Low Vitae drew the Huntsman & Orb.', 'THE_ORB_DUNE', 'THE_BAIT_LURE');
        BetaUI.toast('THE HUNTSMAN & ORB MARKED YOU BELOW 45% VITAE!');
    }
}

const BetaMonolith = {
    id: 'beta_monolith',
    version: '2.6.0-beta',
    status: 'PHASE_2_6_ACTIVE',
    registeredHooks: [],
    registerHook(name, handler) {
        if (name && typeof handler === 'function') this.registeredHooks.push({ name, handler });
    },
    advanceDayAndShift,
    triggerDawnShift0600,
    toggleCamMode,
    toggleFocusMode,
    triggerCrowShadowBlink,
    toggleSensoryVoid,
    init() {
        World3D.init();
        World3D.loadSlotFromRegistry?.('seeker_player');
        bindBetaInputs();
        BetaUI.syncHud();
        let prev = typeof performance !== 'undefined' ? performance.now() : 0;
        const loop = (now) => {
            const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
            prev = now;
            stepSimulation(dt);
            World3D.updateCameraAndScene(now * 0.001);
            BetaUI.syncHud();
            requestAnimationFrame(loop);
        };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(loop);
    }
};

if (typeof window !== 'undefined') {
    window.BetaMonolith = BetaMonolith;
    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => BetaMonolith.init());
        else BetaMonolith.init();
    }
}
