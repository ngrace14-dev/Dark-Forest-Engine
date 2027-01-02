// === [MODULE: 06_gameplay_loop_and_boot.js] — Input, 14-Day Shift, Sunset Audit, Atrophy Rollover & BetaMonolith Hook ===

const keys = {};

function toggleCamMode() {
    if (GuildHall.inside) return;
    GameState.camMode = GameState.camMode === 'ISO' ? 'OTS' : 'ISO';
    if (GameState.camMode === 'OTS') {
        GameState.camYaw = typeof GameState.heading === 'number' ? GameState.heading : Math.PI;
        GameState.camPitch = 0.08;
        if (typeof World3D !== 'undefined') {
            World3D._otsYaw = GameState.camYaw;
            if (World3D.camera?.userData) World3D.camera.userData._rigYaw = GameState.camYaw;
        }
    }
    BetaUI.toast(GameState.camMode === 'ISO' ? 'Classic Isometric 25° NE Projection' : 'Over-the-Shoulder 60° Camera (Drag mouse to look)');
    BetaUI.syncHud();
}

function toggleFocusMode() {
    GameState.focusActive = !GameState.focusActive;
    if (typeof document !== 'undefined') document.getElementById('viewport-wrap')?.classList.toggle('focus-eagle-eye', GameState.focusActive);
    if (GameState.focusActive) SkillEngine.evolveInField('FOCUS', 1.2);
    BetaUI.toast(GameState.focusActive ? "Seeker's Focus Eagle-Eye Active" : "Seeker's Focus Disengaged");
    BetaUI.syncHud();
}

function canSpendStamina(cost = 0) {
    if (GameState._staminaExhausted) return false;
    return (GameState.ward ?? 0) >= cost;
}

function spendStamina(cost = 0, regenDelay = 0.55) {
    const next = Math.max(0, (GameState.ward ?? 0) - Math.max(0, cost));
    GameState.ward = next;
    GameState._staminaRegenDelay = Math.max(GameState._staminaRegenDelay || 0, regenDelay);
    if (next <= 0) GameState._staminaExhausted = true;
    return next;
}

function getSwingStaminaCost(step = 1) {
    const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
    const wType = pk?.state?.weaponType || 'sword_2h';
    const isHeavy2H = wType === 'sword_2h' || wType === 'axe_2h' || wType === 'warhammer_2h';
    if (wType === 'unarmed') return step === 3 ? 14 : 10;
    if (isHeavy2H) return step === 3 ? 26 : 20;
    return step === 3 ? 20 : 15;
}

function triggerCrowShadowBlink() {
    if (!canSpendStamina(20)) {
        BetaUI.toast('Out of Stamina — cannot Shadow-Blink [X]!');
        return;
    }
    spendStamina(20, 0.65);
    const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
    if (pk?.state?.archetype === 'huntsman' && pk.triggerDash) {
        pk.triggerDash(1.25);
        GameState._dashTimer = 0.45;
        SkillEngine.evolveInField('shadow_blink_ambush', 2.0);
        BetaSFX.blink();
        BetaUI.toast('Huntsman Wraith Sprint Dash [X] engaged!');
        return;
    }
    GameState.x = Math.max(-WORLD_SCALE.WORLD_ROAM_LIMIT, Math.min(WORLD_SCALE.WORLD_ROAM_LIMIT, GameState.x + (Math.sin(GameState.heading) * 12) / TileGrid5x5.roadStretch(GameState.x, GameState.z)));
    GameState.z = Math.max(-WORLD_SCALE.WORLD_ROAM_LIMIT, Math.min(WORLD_SCALE.WORLD_ROAM_LIMIT, GameState.z + (Math.cos(GameState.heading) * 12) / TileGrid5x5.roadStretch(GameState.x, GameState.z)));
    if (typeof World3D !== 'undefined' && World3D.resolveSolidCollisions) {
        const bPos = { x: GameState.x, y: GameState._lastWorldY ?? 0, z: GameState.z };
        World3D.resolveSolidCollisions(bPos, null, 0.45);
        GameState.x = bPos.x; GameState.z = bPos.z;
    }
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

function toggleClassicCinema() {
    GameState.classicCinema = !GameState.classicCinema;
    if (typeof FxSettingsStore !== 'undefined') FxSettingsStore.save();
    BetaUI.toast(GameState.classicCinema ? '1931 Classic Cinema [P]: Dr. Frankenstein Monochrome Active!' : '1931 Classic Cinema disengaged.');
    BetaUI.syncHud();
}

function toggleSettingsModal() {
    if (GameState.activeModal === 'SETTINGS') BetaUI.closeModal();
    else BetaUI.openModal('SETTINGS');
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
        Fuel.daily();
        const decayed = SkillEngine.applyDailyAtrophyRollover(GameState.day);
        if (decayed.length) BetaUI.toast(`>185 Differential Atrophy: ${decayed.slice(0, 3).join(', ')}`);
        if (RelativityTimeSystem.inTimeDilation) {
            const dilationExpired = RelativityTimeSystem.stepDilationDay();
            if (dilationExpired) {
                completeForestShiftAfterDilation();
            } else {
                BetaUI.toast(`Time Dilation (${RelativityTimeSystem.getBiome(GameState.x, GameState.z)}): ${RelativityTimeSystem.dilationDaysRemaining} extra days before Forest returns!`);
            }
            continue;
        }
        if (GameState.day > 14 && GameState.clock >= 6.0) {
            triggerDawnShift0600();
        }
        if (typeof CaravanLogisticsEngine !== 'undefined') {
            const net = CaravanLogisticsEngine.advanceNetworkTick(1.0);
            if (net.packetsDelivered?.length) {
                const pkt = net.packetsDelivered[0];
                const msg = `📜 News: ${String(pkt.payload?.title || pkt.packetType).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())} (${String(pkt.claimState || 'unconfirmed').toLowerCase()} account)`;
                NavigationAgendaSystem?.worldFeed?.unshift(msg);
                BetaUI.toast(msg);
            }
        }
    }
    BetaUI.syncHud();
}

function completeForestShiftAfterDilation() {
    GameState.day = 1;
    GameState.shiftCount++;
    EntropyShadeSystem.resetShift();
    CompactedHistoryEngine.erodeAllPackets();
    World3D.rebuildShiftFlora();
    FloraSystem.respawnAll();
    BetaSFX.shift();
    BetaUI.toast(`FOREST RETURNED (SHIFT #${GameState.shiftCount}): Paths rotated & flora respawned!`);
}

function triggerDawnShift0600() {
    ShiftWaveSystem.triggerWave();
    const rel = RelativityTimeSystem.onShiftTrigger(GameState.x, GameState.z);
    if (rel.dilated) {
        BetaSFX.shift();
        BetaUI.toast(`06:00 SHIFT WITNESSED FROM ${rel.biome}: +7 EXTRA DAYS TIME DILATION! (Entering Forest skips remaining time)`);
        return;
    }
    completeForestShiftAfterDilation();
}

let betaInput = null;
const betaGamepadState = { x: 0, z: 0, sprint: false, prevA: false, prevB: false, prevX: false, prevY: false, prevLB: false };

// Dodge goes where you are steering; with no direction held it is a back step away from what you face.
// A sprinting roll carries further.
function dodgeNow(buffered = false) {
    const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
    if (!pk?.triggerDodge || !canSpendStamina(18)) return false;
    const wish = GameState._wish ?? null;
    const kind = wish === null ? pk.triggerDodge(0, 'back', true) : pk.triggerDodgeRoll(wish, GameState._sprinting ? 4.3 : 3.15);
    if (!kind) { if (!buffered) GameState._dodgeBuffer = 0.3; return false; }
    if (wish !== null) GameState.heading = wish;
    GameState._dodgeBuffer = 0;
    if (typeof Combat !== 'undefined') Combat.dodged();
    spendStamina(18, 0.60);
    BetaSFX.playSwing?.(1.35, true);
    return true;
}
// a hard landing taken on the move rolls out of the fall
function landingRoll() {
    const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
    const wish = GameState._wish ?? null;
    if (wish !== null && pk?.triggerDodgeRoll?.(wish, 2.6)) { GameState.heading = wish; SkillEngine.evolveInField('DODGE', 0.3); }
}

function pollBetaGamepad(dt = 0.016) {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    let pads = [];
    try { pads = navigator.getGamepads() || []; } catch (e) { return; } // blocked in some embedded previews
    let active = null;
    for (let i = 0; i < pads.length; i++) { if (pads[i] && pads[i].connected) { active = pads[i]; break; } }
    if (!active) { if (Touch.on) return; betaGamepadState.x = 0; betaGamepadState.z = 0; betaGamepadState.sprint = false; return; }
    const ax0 = active.axes?.[0] || 0, ax1 = active.axes?.[1] || 0;
    betaGamepadState.x = Math.abs(ax0) > 0.15 ? ax0 : 0;
    betaGamepadState.z = Math.abs(ax1) > 0.15 ? ax1 : 0;
    const ax2 = active.axes?.[2] || 0, ax3 = active.axes?.[3] || 0;
    if (!GameState.activeModal && GameState.camMode === 'OTS') {
        if (Math.abs(ax2) > 0.18) {
            GameState.camYaw = (GameState.camYaw ?? GameState.heading ?? Math.PI) - ax2 * 2.4 * dt;
            while (GameState.camYaw > Math.PI) GameState.camYaw -= Math.PI * 2;
            while (GameState.camYaw < -Math.PI) GameState.camYaw += Math.PI * 2;
        }
        if (Math.abs(ax3) > 0.18) {
            GameState.camPitch = Math.max(-0.30, Math.min(0.58, (GameState.camPitch ?? 0.08) + ax3 * 1.6 * dt));
        }
    }
    const btns = active.buttons || [];
    betaGamepadState.sprint = Boolean(btns[7]?.pressed || btns[10]?.pressed);
    const bA = Boolean(btns[0]?.pressed), bB = Boolean(btns[1]?.pressed), bX = Boolean(btns[2]?.pressed), bY = Boolean(btns[3]?.pressed), bLB = Boolean(btns[4]?.pressed || btns[6]?.pressed);
    if (!GameState.activeModal) {
        if (bA && !betaGamepadState.prevA && canSpendStamina(10)) { GameState.jumpQueued = true; GameState.jumpHeld = true; }
        else if (!bA && betaGamepadState.prevA) { GameState.jumpHeld = false; GameState.jumpReleased = true; }
        if (bB && !betaGamepadState.prevB && canSpendStamina(18)) {
            const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
            if (pk?.triggerDodge) dodgeNow();
        }
        if (bX && !betaGamepadState.prevX) handleBetaStrike();
        if (bY && !betaGamepadState.prevY) handleBetaInteract();
        if (bLB && !betaGamepadState.prevLB && canSpendStamina(12)) {
            const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
            if (pk?.triggerParry && pk.triggerParry()) {
                spendStamina(12, 0.45);
                const nearTh = typeof HostileThreatsSystem !== 'undefined' ? HostileThreatsSystem.findNearestThreat?.(GameState.x, GameState.z, 6.0) : null;
                const nearAct = typeof WorldNodesSystem !== 'undefined' ? WorldNodesSystem.findNearestActor?.(GameState.x, GameState.z, 6.0) : null;
                const att = nearTh?.meleeAtt ?? nearAct?.meleeAtt ?? 25;
                const mDef = (typeof SkillEngine !== 'undefined' ? SkillEngine.getSkill('MELEE_DEF')?.points : 20) ?? 20;
                const pWin = typeof GatheringAndHitboxEngine !== 'undefined' ? GatheringAndHitboxEngine.evaluateParryWindow(0.68, 'interactive', { meleeDef: mDef, attackerAtt: att }) : { grade: 'perfect' };
                if (pWin.hit && typeof SkillEngine !== 'undefined') SkillEngine.evolveInField('MELEE_DEF', pWin.grade === 'perfect' ? 1.8 : 1.0);
                World3D.triggerParryFeedback?.(pWin.hit ? pWin.grade : 'normal');
            }
        }
    }
    betaGamepadState.prevA = bA; betaGamepadState.prevB = bB; betaGamepadState.prevX = bX; betaGamepadState.prevY = bY; betaGamepadState.prevLB = bLB;
}

function ensurePlayerLoadout() {
    if (!GameState.loadout && typeof ItemAndMagicCatalog !== 'undefined') {
        GameState.loadout = ItemAndMagicCatalog.createDefaultLoadoutState();
    }
    return GameState.loadout;
}

function equipPlayerItem(itemId) {
    const ld = ensurePlayerLoadout();
    if (!ld || typeof ItemAndMagicCatalog === 'undefined') return { ok: false };
    const res = ItemAndMagicCatalog.equipItemToLoadout(ld, itemId);
    if (!res.ok) { BetaUI.toast(res.reason); return res; }
    World3D?.syncPlayerEquipmentFromLoadout?.();
    BetaSFX?.coin?.();
    BetaUI.toast(`Equipped ${res.item.icon} ${res.item.name}`);
    BetaUI.syncHud();
    return res;
}

function usePlayerInventoryItem(itemId) {
    const ld = ensurePlayerLoadout();
    if (!ld || typeof ItemAndMagicCatalog === 'undefined') return { ok: false };
    const res = ItemAndMagicCatalog.consumeItemFromLoadout(ld, itemId);
    if (!res.ok) { BetaUI.toast(res.reason); return res; }
    const ef = res.effect || {};
    if (ef.hp) GameState.hp = Math.min(GameState.maxHp, GameState.hp + ef.hp);
    if (ef.ward) GameState.ward = Math.min(GameState.maxWard || 100, GameState.ward + ef.ward);
    if (ef.magicka) ld.magicka = Math.min(ld.maxMagicka || 100, (ld.magicka || 0) + ef.magicka);
    if (ef.hunger) GameState.hunger = Math.min(100, GameState.hunger + ef.hunger);
    if (ef.warmth) GameState.warmth = Math.min(100, GameState.warmth + ef.warmth);
    if (ef.fuelAdd) GameState.fuel = (GameState.fuel || 0) + ef.fuelAdd;
    if (ef.speedBuffSec) GameState.speedBuffTimer = Math.max(GameState.speedBuffTimer || 0, ef.speedBuffSec);
    if (ef.cauterize) Vitals.bandage();
    if (ef.loreXp && typeof SkillEngine !== 'undefined') SkillEngine.evolveInField('LORE', ef.loreXp);
    if (ef.unlockAncientTome) {
        GameState.hasAncientTome = true;
        if (GameState.weaveState) GameState.weaveState.hasAncientTome = true;
    }
    BetaSFX?.coin?.();
    BetaUI.toast(`Used ${res.item.icon} ${res.item.name}`);
    BetaUI.syncHud();
    return res;
}

function castPlayerSpell(spellId = null) {
    if (Vitals.out()) return;
    if (GuildHall.inside) { BetaUI.toast('No runework under the guild\'s roof.'); return { ok: false }; }
    const ld = ensurePlayerLoadout();
    if (!ld || typeof ItemAndMagicCatalog === 'undefined') return { ok: false };
    const targetId = spellId || ld.activeSpellId || 'stroke';
    const check = ItemAndMagicCatalog.canCastSpell(ld, targetId);
    if (typeof Combat !== 'undefined' && Combat.holdSpell(targetId, check)) return { ok: true, buffered: true };
    if (!check.ok) {
        if (check.spell && check.cooldown === undefined && typeof HudJuice !== 'undefined') HudJuice.refused();
        BetaUI.toast(check.reason); return check;
    }
    const sp = check.spell;
    if (sp.id === 'weave_blue' || sp.id === 'weave_purple') {
        const res = typeof World3D !== 'undefined' ? World3D.spawnWeavePortal?.(sp.id === 'weave_blue' ? 'BLUE_TAVERN' : 'PURPLE_POCKET') : null;
        if (!res?.ok) { BetaUI.toast(res?.reason || 'Weave Portal locked.'); return { ok: false, reason: res?.reason }; }
        ItemAndMagicCatalog.consumeSpellCast(ld, sp.id);
        if (typeof FXDirector !== 'undefined') FXDirector.flourish?.(sp.id, { x: GameState.x, z: GameState.z });
        World3D?.playerKinematics?.triggerMagicCast?.(sp.id);
        BetaSFX?.playSpellCast?.(sp.school);
        BetaUI.toast(`${sp.icon} Cast ${sp.name}! Press [E] to interact.`);
        BetaUI.syncHud();
        return { ok: true, spell: sp };
    }
    const spent = ItemAndMagicCatalog.consumeSpellCast(ld, sp.id);
    if (!spent.ok) { BetaUI.toast(spent.reason); return spent; }
    const from = { x: GameState.x, z: GameState.z };
    if (sp.id === 'shadow_blink') {
        World3D?.playerKinematics?.triggerMagicCast?.(sp.id);
        GameState.x = Math.max(-WORLD_SCALE.WORLD_ROAM_LIMIT, Math.min(WORLD_SCALE.WORLD_ROAM_LIMIT, GameState.x + (Math.sin(GameState.heading) * 12) / TileGrid5x5.roadStretch(GameState.x, GameState.z)));
        GameState.z = Math.max(-WORLD_SCALE.WORLD_ROAM_LIMIT, Math.min(WORLD_SCALE.WORLD_ROAM_LIMIT, GameState.z + (Math.cos(GameState.heading) * 12) / TileGrid5x5.roadStretch(GameState.x, GameState.z)));
        if (typeof World3D !== 'undefined' && World3D.resolveSolidCollisions) {
            const bPos = { x: GameState.x, y: GameState._lastWorldY ?? 0, z: GameState.z };
            World3D.resolveSolidCollisions(bPos, null, 0.45);
            GameState.x = bPos.x; GameState.z = bPos.z;
        }
        BetaSFX?.blink?.();
        if (typeof FXDirector !== 'undefined') FXDirector.flourish?.(sp.id, from);
        BetaUI.toast(`${sp.icon} ${sp.name} executed!`);
    } else if (sp.id === 'sensory_void') {
        World3D?.playerKinematics?.triggerMagicCast?.(sp.id, { loop: false });
        toggleSensoryVoid();
        if (typeof FXDirector !== 'undefined') FXDirector.flourish?.(sp.id, from);
    } else if (sp.id === 'illumination') {
        World3D?.playerKinematics?.triggerMagicCast?.(sp.id);
        BetaSFX?.playSpellCast?.(sp.school);
        if (typeof FXDirector !== 'undefined') FXDirector.flourish?.(sp.id, from);
        BetaUI.toast(ld.illuminationActive ? '💡 Runic Illumination Aura: ACTIVE (Dagaz Wisp Lit)' : '💡 Runic Illumination Aura: DISMISSED');
    } else {
        const castRes = World3D?.castMagicSpell?.(sp) || { ok: true, hits: 0 };
        BetaSFX?.playSpellCast?.(sp.school);
        BetaUI.toast(`${sp.icon} Cast ${sp.name}${castRes.hits > 0 ? ` (${castRes.hits} hit${castRes.hits > 1 ? 's' : ''}!)` : ''}`);
    }
    if (sp.skillId && typeof SkillEngine !== 'undefined') SkillEngine.evolveInField(sp.skillId, 1.4);
    BetaUI.syncHud();
    return { ok: true, spell: sp, illuminationActive: ld.illuminationActive };
}

function activateQuickSlot(keyStr) {
    const ld = ensurePlayerLoadout();
    const bind = ld?.quickSlots?.[String(keyStr)];
    if (!bind) { BetaUI.toast(`Quick-Slot [${keyStr}] empty — assign a Spell or Item in [TAB] Menu.`); return { ok: false }; }
    if (bind.kind === 'SPELL') {
        ItemAndMagicCatalog.equipActiveSpell(ld, bind.id);
        return castPlayerSpell(bind.id);
    }
    const it = ItemAndMagicCatalog.getItemById(bind.id);
    if (!it) return { ok: false };
    if (it.slot && it.slot !== 'consumable' && it.slot !== 'relic') return equipPlayerItem(it.id);
    return usePlayerInventoryItem(it.id);
}

function toggleMasterMenu(section = null) {
    if (GameState.activeModal === 'MASTER_MENU' && (!section || GameState.masterSection === section)) {
        BetaUI.closeModal();
    } else {
        BetaUI.openMasterMenu(section || GameState.masterSection || 'INVENTORY');
    }
    BetaUI.syncHud();
}

// whatever a blow took life from is struck in the same way, man or beast
function executeBetaStrikeHit(comboStep = 1) {
    const near = typeof FXDirector !== 'undefined' && typeof Combat !== 'undefined' ? FXDirector.foes(GameState.x, GameState.z, 6).map((f) => ({ f, hp: f.e.hp })) : [];
    const landed = resolveBetaStrike(comboStep);
    if (landed) for (const { f, hp } of near) if (f.e.hp < hp) Combat.impact(f, hp - f.e.hp, comboStep);
    return landed;
}

function resolveBetaStrike(comboStep = 1) {
    if (typeof Stealth !== 'undefined' && Stealth.takedown()) return true;
    if (typeof Leafborn !== 'undefined') {
        const ld1 = ensurePlayerLoadout();
        const hit = typeof ItemAndMagicCatalog !== 'undefined' && ld1 ? ItemAndMagicCatalog.computeWeaponDamage(ld1, GameState.str || 12, SkillEngine.getSkill('MELEE_ATT')?.points || 20) : 38;
        if (Leafborn.strike(GameState.x, GameState.z, GameState.heading, Math.round(hit * Leafborn.power() * (typeof Runecraft !== 'undefined' ? Runecraft.might() : 1) * (comboStep === 3 ? 1.65 : (comboStep === 2 ? 1.25 : 1))))) { BetaSFX.carve(); SkillEngine.evolveInField('MELEE_ATT', 1.5); return true; }
    }
    const mld = ensurePlayerLoadout(), mdmg = typeof ItemAndMagicCatalog !== 'undefined' && mld ? ItemAndMagicCatalog.computeWeaponDamage(mld, GameState.str || 12, SkillEngine.getSkill('MELEE_ATT')?.points || 20) : 38;
    if (Mourners.strike(GameState.x, GameState.z, GameState.heading, Math.round(mdmg * (comboStep === 3 ? 1.65 : (comboStep === 2 ? 1.25 : 1))))) { BetaSFX.carve(); SkillEngine.evolveInField('MELEE_ATT', 1.5); return true; }
    if (typeof Wolves !== 'undefined') {
        const ld0 = ensurePlayerLoadout();
        const wd = typeof ItemAndMagicCatalog !== 'undefined' && ld0 ? ItemAndMagicCatalog.computeWeaponDamage(ld0, GameState.str || 12, SkillEngine.getSkill('MELEE_ATT')?.points || 20) : 38;
        const might = typeof Runecraft !== 'undefined' ? Runecraft.might() : 1;
        const w = Wolves.strike(GameState.x, GameState.z, GameState.heading, Math.round(wd * might * (typeof Leafborn !== 'undefined' ? Leafborn.power() : 1) * (comboStep === 3 ? 1.65 : (comboStep === 2 ? 1.25 : 1))));
        if (w) { BetaSFX.carve(); SkillEngine.evolveInField('MELEE_ATT', 1.5); return true; }
        if (typeof Bears !== 'undefined' && Bears.strike(GameState.x, GameState.z, GameState.heading, Math.round(wd * might * (typeof Leafborn !== 'undefined' ? Leafborn.power() : 1) * (comboStep === 3 ? 1.65 : (comboStep === 2 ? 1.25 : 1))))) { BetaSFX.carve(); SkillEngine.evolveInField('MELEE_ATT', 1.5); return true; }
        const sn = typeof Snakes !== 'undefined' ? Snakes.strike(GameState.x, GameState.z, GameState.heading, wd * might) : null;
        if (sn) { BetaSFX.carve(); SkillEngine.evolveInField('MELEE_ATT', 1); return true; }
    }
    const dmgScale = comboStep === 3 ? 1.65 : (comboStep === 2 ? 1.25 : 1.0);
    const ld = ensurePlayerLoadout();
    const mAtt = (typeof SkillEngine !== 'undefined' ? SkillEngine.getSkill('MELEE_ATT')?.points : 20) || 20;
    const baseWpnDmg = (typeof ItemAndMagicCatalog !== 'undefined' && ld)
        ? ItemAndMagicCatalog.computeWeaponDamage(ld, GameState.str || 12, mAtt)
        : 38;
    const might = typeof Runecraft !== 'undefined' ? Runecraft.might() : 1;
    const threatDmg = Math.round(baseWpnDmg * might * dmgScale);
    const actorDmg = Math.round(baseWpnDmg * might * 0.9 * dmgScale);
    const floraDmg = Math.round(25 * dmgScale);
    const thHit = (typeof HostileThreatsSystem !== 'undefined') ? HostileThreatsSystem.strikeNearestThreat(GameState.x, GameState.z, threatDmg) : null;
    if (typeof CoopSessionManager !== 'undefined') {
        CoopSessionManager.broadcastStrike({ step: comboStep, dmg: threatDmg, threatId: thHit?.threat?.id || null });
    }
    if (thHit) {
        if (thHit.blocked) {
            BetaSFX?.playParryClang?.(false);
            World3D?.triggerImpactVfx?.({ x: thHit.threat.x, y: 1.15, z: thHit.threat.z }, 15);
            BetaUI.toast(`🛡️ ${thHit.threat.name} PARRIED YOUR STRIKE!`);
            return true;
        }
        const effThreatDmg = thHit.damage ?? threatDmg;
        if (typeof World3D !== 'undefined') {
            if (World3D.triggerActorHitJuice) World3D.triggerActorHitJuice(thHit.threat, effThreatDmg, true);
            else if (World3D.triggerImpactVfx) World3D.triggerImpactVfx({ x: thHit.threat.x, y: 1.15, z: thHit.threat.z }, effThreatDmg);
        }
        BetaSFX.carve();
        if (thHit.slain) World3D?.grantPlayerXp?.(45);
        BetaUI.toast(thHit.slain ? `SLAIN ${thHit.threat.name} (+22T, +5 Density, +45 XP)!` : `${thHit.partial ? '🛡️ Glancing Hit on ' : 'Struck '}${thHit.threat.name} (${thHit.threat.hp}/${thHit.threat.maxHp} HP)`);
        return true;
    }
    const hit = WorldNodesSystem.strikeNearestActor(GameState.x, GameState.z, actorDmg);
    if (hit.hit) {
        if (hit.blocked) {
            BetaSFX?.playParryClang?.(false);
            World3D?.triggerImpactVfx?.({ x: hit.actor.x, y: 1.15, z: hit.actor.z }, 12);
            BetaUI.toast(`🛡️ ${hit.actor.name} BLOCKED YOUR STRIKE!`);
            return true;
        }
        const effActorDmg = hit.damage ?? actorDmg;
        if (typeof World3D !== 'undefined') {
            if (World3D.triggerActorHitJuice) World3D.triggerActorHitJuice(hit.actor, effActorDmg, false);
            else if (World3D.triggerImpactVfx) World3D.triggerImpactVfx({ x: hit.actor.x, y: 1.15, z: hit.actor.z }, effActorDmg);
        }
        if (hit.knockedOut) { BetaSFX.carve(); BetaUI.toast(`KNOCKED OUT ${hit.actor.name}! Press [E] to Pick Up & Carry to Cage!`); }
        else { BetaSFX.coin(); BetaUI.toast(`${hit.partial ? '🛡️ Glancing Hit on ' : 'Struck '}${hit.actor.name} (${Math.round(hit.actor.hp)}/${hit.actor.maxHp} HP)`); }
        return true;
    }
    const fHit = (typeof FloraSystem !== 'undefined' && FloraSystem.strikeNearest) ? FloraSystem.strikeNearest(GameState.x, GameState.z, floraDmg, Hitbox.reach() + 0.9) : null;
    if (fHit) {
        if (fHit.immune) { BetaUI.toast('Node Mercy i-Frame active!'); return true; }
        World3D?.triggerResourceHitJuice?.(fHit.node, fHit);
        if (fHit.broken) {
            World3D?.grantPlayerXp?.(25);
            if (ContractHunterSystem.activeContract && !ContractHunterSystem.activeContract.itemCollected) {
                ContractHunterSystem.collectObjective();
                BetaUI.toast(`Shattered ${fHit.node.name} -> +${fHit.node.yieldItem} & CONTRACT SECURED!`);
            } else {
                BetaUI.toast(`Shattered ${fHit.node.name} (+${fHit.node.yieldItem}, +${fHit.loot?.tallies || 10}T)!`);
            }
        } else {
            BetaUI.toast(`Chipped ${fHit.node.name} (Cracks Lv.${fHit.crackStage || 0} · ${fHit.hp}/${fHit.maxHp} HP)`);
        }
        return true;
    }
    return false;
}

function handleBetaStrike() {
    if (Vitals.out()) return false;
    if (Opening.active) return Opening.playerStrike();
    if (GuildHall.inside) { BetaUI.toast('Not in the hall. Your arms are at the door.'); return false; }
    if (typeof DuelRing !== 'undefined' && DuelRing.active) return DuelRing.playerStrike();
    const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
    const combo = pk?.state?.combo;
    const swing = pk?.getSwing?.();
    // a press in the last part of a swing is remembered and thrown as soon as she is free
    if (swing && !combo?.active && swing.duration - swing.time < 0.45) GameState._bufferedStrike = 0.5;
    // nor is one lost in the short breath after a blow, before he can throw the next
    if (!swing && !combo?.active && (GameState._attackLockTimer || 0) > 0) GameState._bufferedStrike = 0.3;
    // a press once the cut has landed carries straight into the next one; the third is the finisher
    const aa = pk?.state?.actionAttack;
    if (aa?.active && !combo?.active && pk.state.weaponType === 'sword_2h' && /heavy_(overhead|horizontal)/.test(aa.moveId) && aa.u >= 0.44) {
        const next = (pk.state.chainCuts || 1) + 1, chainCost = getSwingStaminaCost(next);
        if (!canSpendStamina(chainCost)) { BetaUI.toast('Out of Stamina — cannot chain strike!'); return false; }
        const chained = World3D.triggerPlayerAttack();
        if (!chained) return false;
        spendStamina(chainCost, 0.60);
        const swingNow = pk.getSwing?.();
        GameState._attackLockTimer = (swingNow?.duration || 1) + 0.14 + Vitals.swingDrag(swingNow?.duration || 1); GameState._bufferedStrike = 0;
        GameState._lastComboStep = swingNow?.step || 1; GameState._pendingStrikeHit = { step: next, fired: false };
        return true;
    }
    if ((GameState._attackLockTimer || 0) > 0 || combo?.active) {
        if (combo?.active && combo.step < 3 && !combo.queuedNext) {
            const nextCost = getSwingStaminaCost(combo.step + 1);
            if (!canSpendStamina(nextCost)) {
                BetaUI.toast('Out of Stamina — cannot chain strike!');
                return false;
            }
            const queuedRes = World3D?.triggerPlayerAttack?.();
            if (queuedRes?.queued) {
                spendStamina(nextCost, 0.60);
                return true;
            }
        }
        return false;
    }
    const cost = getSwingStaminaCost(1);
    if (!canSpendStamina(cost)) {
        BetaUI.toast('Out of Stamina — recover before swinging!');
        return false;
    }
    const atk = (typeof World3D !== 'undefined' && World3D.triggerPlayerAttack)
        ? World3D.triggerPlayerAttack()
        : { started: true, step: 1, duration: 0.77 };
    if (!atk) return false;
    spendStamina(cost, 0.60);
    const dur = atk.duration || 0.77;
    GameState._attackLockTimer = dur + 0.14 + Vitals.swingDrag(dur);
    if (pk) {
        GameState._lastComboStep = atk.step || 1;
        GameState._pendingStrikeHit = { step: atk.step || 1, fired: false };
    } else {
        executeBetaStrikeHit(atk.step || 1);
    }
    return true;
}

function handleBetaInteract() {
    if (Opening.active) return Opening.interact();
    if (Vitals.out()) return;
    if (GuildHall.interact()) return;
    if (Feral.eat()) return;
    if (Woods.interact()) return;
    if (typeof Spoils !== 'undefined' && Spoils.recover()) return;
    if (typeof Resources !== 'undefined' && Resources.start()) return;
    const cart = Fuel.cartAt(GameState.x, GameState.z);
    if (cart && Raid.open({ cart })) return;
    if (GameState.buildMode && typeof World3D !== 'undefined' && World3D.placeOutpostStructure) {
        const res = World3D.placeOutpostStructure();
        if (res?.ok) BetaUI.toast(`🏗️ Built ${res.def.name}!`);
        else BetaUI.toast(res?.reason || 'Cannot build here.');
        return;
    }
    const nearNode = WorldNodesSystem.findNearestNode(GameState.x, GameState.z, 7.5);
    const nearPortal = (typeof World3D !== 'undefined' && World3D.findNearestWeavePortal) ? World3D.findNearestWeavePortal(6.5) : null;
    if (WorldNodesSystem.carriedActorId && nearNode?.kind === 'CAGE') {
        const lockRes = WorldNodesSystem.lockCarriedInCage(nearNode.data.id);
        if (lockRes.ok) { BetaSFX.carve(); BetaUI.toast(`Locked ${lockRes.actor.name} inside ${lockRes.cage.name}! Inspect [G] Inquest Chamber!`); }
        return;
    }
    if (nearPortal && typeof WeaveEngine !== 'undefined' && GameState.weaveState) {
        if (nearPortal.type === 'PURPLE_POCKET') {
            BetaSFX.blink();
            BetaUI.openModal('POCKET_SCRY');
            BetaUI.toast('🟣 Scrying Purple Pocket Dimension (Party-Only · Cannot Enter)');
            return;
        }
        const ent = WeaveEngine.enterTavern(GameState.weaveState, nearPortal, { x: GameState.x, z: GameState.z }, { day: GameState.day, clock: GameState.clock });
        if (ent.ok) {
            BetaSFX.blink();
            BetaUI.openModal('WEAVE_TAVERN');
            BetaUI.toast('🌀 Entered The Weave Magic Tavern (Origin Spot & Time Anchored)');
            return;
        }
    }
    if (nearNode?.kind === 'ACTOR') { DialogueRegistry.openForActor(nearNode.data); BetaUI.renderKenshiDialogue(); return; }
    if (nearNode?.kind === 'BOARD') { BetaUI.openModal('QUEST_BOARD'); return; }
    if (nearNode?.kind === 'CAGE') {
        if (nearNode.data.prisoners.length > 0 && typeof DialogueRegistry.openForCage === 'function') {
            DialogueRegistry.openForCage(nearNode.data); BetaUI.renderKenshiDialogue();
        } else BetaUI.openModal('TACTICAL');
        return;
    }
    const seedPick = HeraldSeedLifecycle.pickUpSeed(GameState.x, GameState.z);
    if (seedPick.ok) { BetaSFX.coin(); BetaUI.toast(seedPick.msg); return; }
    if (HeraldSeedLifecycle.carryingSeed && Math.hypot(SANCTUARIES.world_tree.x - GameState.x, SANCTUARIES.world_tree.z - GameState.z) < 16) {
        const plant = HeraldSeedLifecycle.plantAtWorldTree(GameState.x, GameState.z);
        BetaSFX.carve(); BetaUI.toast(plant.msg); return;
    }
    const rescued = TileGrid5x5.rescueNearestLost(GameState.x, GameState.z);
    if (rescued) { BetaSFX.coin(); BetaUI.toast(`Rescued ${rescued.name} (+18T)!`); return; }
    const harv = FloraSystem.harvestNearest(GameState.x, GameState.z);
    if (harv) {
        BetaSFX.coin();
        if (ContractHunterSystem.activeContract && !ContractHunterSystem.activeContract.itemCollected) {
            ContractHunterSystem.collectObjective();
            BetaUI.toast(`Harvested ${harv.yieldItem} (+10T) -> CONTRACT OBJECTIVE SECURED! Vesper is charging!`);
        } else BetaUI.toast(`Harvested ${harv.yieldItem} (+10T)!`);
        return;
    }
    BetaUI.openModal('SITE', 'OVERVIEW');
}

function bindBetaInputs() {
    if (typeof window === 'undefined') return;
    if (betaInput) betaInput.dispose();
    const canvasEl = (typeof World3D !== 'undefined' && typeof World3D.renderer?.domElement?.addEventListener === 'function')
        ? World3D.renderer.domElement
        : null;
    if (typeof createInputManager === 'function') {
        betaInput = createInputManager({
            keysTarget: keys,
            pointerTarget: canvasEl,
            isBlocked: () => Boolean(GameState.activeModal),
            onPointerDown: (e, ptr) => {
                ptr.dragging = true;
                ptr.lastX = e.clientX;
                ptr.lastY = e.clientY;
                GameState._camDragging = true;
            },
            onPointerMove: (e, ptr) => {
                if (!ptr.dragging || GameState.activeModal || GameState.camMode !== 'OTS') return;
                const dx = e.clientX - ptr.lastX;
                const dy = e.clientY - ptr.lastY;
                ptr.lastX = e.clientX;
                ptr.lastY = e.clientY;
                GameState.camYaw = (GameState.camYaw ?? GameState.heading ?? Math.PI) - dx * 0.0065;
                while (GameState.camYaw > Math.PI) GameState.camYaw -= Math.PI * 2;
                while (GameState.camYaw < -Math.PI) GameState.camYaw += Math.PI * 2;
                GameState.camPitch = Math.max(-0.30, Math.min(0.58, (GameState.camPitch ?? 0.08) + dy * 0.005));
            },
            onPointerUp: () => {
                GameState._camDragging = false;
            },
            onWheel: (e) => {
                if (GameState.activeModal) return;
                const step = (e?.deltaY || 0) * 0.0008;
                GameState.camZoom = Math.max(0.34, Math.min(1.80, (GameState.camZoom ?? 0.72) + step));
            }
        })
            .bindAction('Escape', () => {
                if (GameState.activeModal) BetaUI.closeModal();
                else if (DialogueRegistry.activeActorId) DialogueRegistry.close();
            }, { allowWhenBlocked: true })
            .bindAction('KeyV', toggleCamMode)
            .bindAction('KeyF', toggleFocusMode)
            .bindAction('KeyX', triggerCrowShadowBlink)
            .bindAction('KeyZ', toggleSensoryVoid)
            .bindAction('KeyP', toggleClassicCinema)
            .bindAction('KeyN', toggleSettingsModal)
            .bindAction('F8', () => Graphics.toggle())
            .bindAction('KeyT', tearWantedPoster)
            .bindAction('Minus', () => Bench.toggle())
            .bindAction('KeyJ', handleBetaStrike)
            .bindAction('Slash', () => Runecraft.toggle())
            .bindAction('Backslash', () => { if (DFE_DEV) Armory.toggle(); })
            .bindAction('Semicolon', () => Runecraft.cycle())
            .bindAction('Quote', () => Runecraft.cast())
            .bindAction('Backquote', () => {
                GameState._crouched = !GameState._crouched;
                BetaUI.toast(GameState._crouched ? 'Sneaking.' : 'Standing.');
            })
            .bindAction('KeyQ', () => {
                if (!canSpendStamina(18)) {
                    BetaUI.toast('Out of Stamina — cannot Dodge [Q]!');
                    return;
                }
                const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
                if (pk?.state?.archetype === 'huntsman' && pk.triggerDash) {
                    if (pk.triggerDash(1.25)) {
                        spendStamina(18, 0.60);
                        GameState._dashTimer = 0.45;
                        BetaSFX.playSwing?.(1.35, true);
                    }
                } else dodgeNow();
            })
            .bindAction('KeyH', () => {
                if (!canSpendStamina(12)) {
                    BetaUI.toast('Out of Stamina — cannot Parry [H]!');
                    return;
                }
                const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
                if (pk?.triggerParry && pk.triggerParry()) {
                    spendStamina(12, 0.45);
                    const nearTh = typeof HostileThreatsSystem !== 'undefined' ? HostileThreatsSystem.findNearestThreat?.(GameState.x, GameState.z, 6.0) : null;
                    const nearAct = typeof WorldNodesSystem !== 'undefined' ? WorldNodesSystem.findNearestActor?.(GameState.x, GameState.z, 6.0) : null;
                    const att = nearTh?.meleeAtt ?? nearAct?.meleeAtt ?? 25;
                    const mDef = (typeof SkillEngine !== 'undefined' ? SkillEngine.getSkill('MELEE_DEF')?.points : 20) ?? 20;
                    const pWin = typeof GatheringAndHitboxEngine !== 'undefined' ? GatheringAndHitboxEngine.evaluateParryWindow(0.68, 'interactive', { meleeDef: mDef, attackerAtt: att }) : { hit: true, grade: 'perfect' };
                    if (pWin.hit && typeof SkillEngine !== 'undefined') SkillEngine.evolveInField('MELEE_DEF', pWin.grade === 'perfect' ? 1.8 : 1.0);
                    World3D.triggerParryFeedback?.(pWin.hit ? pWin.grade : 'normal');
                }
            })
            .bindAction('Space', () => {
                if (!canSpendStamina(10)) {
                    BetaUI.toast('Out of Stamina — cannot Jump!');
                    return;
                }
                // one key: over or up whatever is in front, otherwise a jump
                const kin = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
                if (kin?.state?.vault?.active || kin?.state?.parkour?.active) return;
                if (kin && GameState.onGround && kin.tryParkour()) { spendStamina(10, 0.50); return; }
                GameState.jumpQueued = true; GameState.jumpHeld = true;
            })
            .bindAction('KeyR', () => {
                if (GameState.buildMode) {
                    GameState.buildRot = (GameState.buildRot || 0) + Math.PI / 4;
                    BetaUI.toast(`↻ Rotated Blueprint (${Math.round(((GameState.buildRot * 180) / Math.PI) % 360)}°)`);
                    return;
                }
                const drop = WorldNodesSystem.dropOrBindCarried(GameState.x, GameState.z, true);
                BetaUI.toast(drop.ok ? `Dropped & Bound ${drop.actor.name} on the ground.` : drop.reason);
            })
            .bindAction('KeyK', () => { if (DFE_DEV) advanceDayAndShift(1); })
            .bindAction('KeyC', () => BetaUI.openMasterMenu('CHARACTER', 'FLESH'))
            .bindAction('Tab', () => toggleMasterMenu(), { allowWhenBlocked: true })
            .bindAction('KeyI', () => toggleMasterMenu('INVENTORY'), { allowWhenBlocked: true })
            .bindAction('KeyY', () => castPlayerSpell())
            .bindAction('Digit3', () => activateQuickSlot('3'))
            .bindAction('Digit4', () => activateQuickSlot('4'))
            .bindAction('Digit5', () => activateQuickSlot('5'))
            .bindAction('Digit6', () => activateQuickSlot('6'))
            .bindAction('Digit7', () => activateQuickSlot('7'))
            .bindAction('Digit8', () => activateQuickSlot('8'))
            .bindAction('KeyM', () => BetaUI.openModal('ATLAS'))
            .bindAction('KeyB', () => BetaUI.openModal('OBSERVATORY'))
            .bindAction('KeyG', () => BetaUI.openModal('TACTICAL'))
            .bindAction('KeyU', () => { if (DFE_DEV) BetaUI.openModal('ASSET_FORGE'); })
            .bindAction('KeyL', () => BetaUI.openModal('CODEX', 'POEMS'))
            .bindAction('KeyE', handleBetaInteract)
            .bindAction('Digit1', () => {
                const res = typeof World3D !== 'undefined' ? World3D.spawnWeavePortal?.('BLUE_TAVERN') : null;
                if (res?.ok) { BetaSFX.blink(); BetaUI.toast('🌀 Spawned Blue Weave Tavern Portal ahead! Press [E] to Enter.'); }
                else BetaUI.toast(res?.reason || 'Locked: Unlock Max Innkeeper Rank (150/200) first.');
            })
            .bindAction('Digit2', () => {
                const res = typeof World3D !== 'undefined' ? World3D.spawnWeavePortal?.('PURPLE_POCKET') : null;
                if (res?.ok) { BetaSFX.blink(); BetaUI.toast('🟣 Spawned Purple Pocket-Storage Portal (Party-Only · Scry [E])!'); }
                else BetaUI.toast(res?.reason || 'Requires Max Innkeeper Rank & Ancient Tome.');
            })
            .bindAction('Digit0', () => AutoDodge.toggle())
            .bindAction('Digit9', () => {
                GameState.playerAutoBlock = !GameState.playerAutoBlock;
                const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
                pk?.setAutoBlock?.(GameState.playerAutoBlock);
                const prof = (typeof SkillEngine !== 'undefined' && SkillEngine.getMeleeDefenseProfile) ? SkillEngine.getMeleeDefenseProfile() : null;
                const pctStr = prof ? ` (${Math.round(prof.effectiveChance * 100)}% · ${prof.tierLabel})` : '';
                BetaUI.toast(GameState.playerAutoBlock ? `Auto-block on${pctStr}` : 'Auto-block off');
            })
            .bindAction('Numpad9', () => {
                GameState.playerAutoBlock = !GameState.playerAutoBlock;
                const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
                pk?.setAutoBlock?.(GameState.playerAutoBlock);
                const prof = (typeof SkillEngine !== 'undefined' && SkillEngine.getMeleeDefenseProfile) ? SkillEngine.getMeleeDefenseProfile() : null;
                const pctStr = prof ? ` (${Math.round(prof.effectiveChance * 100)}% · ${prof.tierLabel})` : '';
                BetaUI.toast(GameState.playerAutoBlock ? `Auto-block on${pctStr}` : 'Auto-block off');
            })
            .bindAction('KeyO', () => {
                if (!DFE_DEV) return;
                if (typeof TomographicPipeline === 'undefined') return;
                TomographicPipeline.enabled = !TomographicPipeline.enabled;
                BetaUI.toast(TomographicPipeline.enabled ? `3-Layer Tomographic Brain-Scan ON (Slice ${Math.round(TomographicPipeline.clipMax * 48)}/48) • [ / ] to scrub` : 'Tomographic Brain-Scan OFF');
            })
            .bindAction('BracketLeft', () => {
                if (!DFE_DEV) return;
                if (typeof TomographicPipeline === 'undefined') return;
                TomographicPipeline.clipMax = Math.max(0.08, Number((TomographicPipeline.clipMax - 0.08).toFixed(2)));
                BetaUI.toast(`Tomographic Clip Plane: ${Math.round(TomographicPipeline.clipMax * 48)}/48`);
            })
            .bindAction('BracketRight', () => {
                if (!DFE_DEV) return;
                if (typeof TomographicPipeline === 'undefined') return;
                TomographicPipeline.clipMax = Math.min(1.0, Number((TomographicPipeline.clipMax + 0.08).toFixed(2)));
                BetaUI.toast(`Tomographic Clip Plane: ${Math.round(TomographicPipeline.clipMax * 48)}/48`);
            })
            .attachWindowListeners();
        window.addEventListener('keyup', (e) => {
            if (e.code === 'Space') { GameState.jumpHeld = false; GameState.jumpReleased = true; }
        });
    }

    if (canvasEl && typeof canvasEl.addEventListener === 'function') {
        canvasEl.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            if (!GameState.activeModal) castPlayerSpell();
        });
    }
    window.addEventListener('keydown', (e) => { if (e.code === 'Tab') e.preventDefault(); });

    document.getElementById('btn-master-menu')?.addEventListener('click', () => toggleMasterMenu());
    document.getElementById('btn-items')?.addEventListener('click', () => toggleMasterMenu('INVENTORY'));
    document.getElementById('btn-magic')?.addEventListener('click', () => toggleMasterMenu('MAGIC'));
    document.getElementById('hud-active-weapon')?.addEventListener('click', () => BetaUI.openMasterMenu('INVENTORY', 'WEAPONS'));
    document.getElementById('hud-active-spell')?.addEventListener('click', () => BetaUI.openMasterMenu('MAGIC', 'ALL'));
    document.getElementById('btn-cam')?.addEventListener('click', toggleCamMode);
    document.getElementById('btn-focus')?.addEventListener('click', toggleFocusMode);
    document.getElementById('btn-blink')?.addEventListener('click', triggerCrowShadowBlink);
    document.getElementById('btn-void')?.addEventListener('click', toggleSensoryVoid);
    document.getElementById('btn-cinema')?.addEventListener('click', toggleClassicCinema);
    document.getElementById('btn-settings')?.addEventListener('click', toggleSettingsModal);
    document.getElementById('btn-gfx')?.addEventListener('click', () => Graphics.toggle());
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
        e.currentTarget.textContent = BetaSFX.enabled ? 'Sound on' : 'Sound off';
    });
}

// Running speeds up and slows down at a steady rate: v = v0 + at, moved by the average of v0 and v.
const RUN_ACCEL = 16, RUN_BRAKE = 22; // m/s2: jog reached in a quarter second, stopped in less
function stepGroundMotion(tvx, tvz, dt) {
    let vx = GameState.vx || 0, vz = GameState.vz || 0;
    // coming out of a dash she keeps no more than a sprint's worth of it
    const target = Math.hypot(tvx, tvz), speed = Math.hypot(vx, vz), cap = Math.max(target, 8);
    if (speed > cap) { vx *= cap / speed; vz *= cap / speed; }
    const dx = tvx - vx, dz = tvz - vz, gap = Math.hypot(dx, dz);
    // slowing or doubling back is quicker than getting going
    const rate = (target < Math.hypot(vx, vz) - 0.01 || vx * tvx + vz * tvz < 0) ? RUN_BRAKE : RUN_ACCEL;
    const k = gap > rate * dt ? (rate * dt) / gap : 1;
    const nx = vx + dx * k, nz = vz + dz * k;
    const stretch = TileGrid5x5.roadStretch(GameState.x, GameState.z), lim = WORLD_SCALE.WORLD_ROAM_LIMIT;
    GameState.x = Math.max(-lim, Math.min(lim, GameState.x + ((vx + nx) * 0.5 * dt) / stretch));
    GameState.z = Math.max(-lim, Math.min(lim, GameState.z + ((vz + nz) * 0.5 * dt) / stretch));
    GameState.vx = nx; GameState.vz = nz;
}

function stepSimulation(dt) {
    if (Raid.held() && !Opening.active) return;   // nothing moves for a prisoner but the days
    Raid.observe(dt);
    // spell effects run on through a hit-stop, slowed almost to a halt, which is what gives a blow its weight
    if (typeof SpellFX !== 'undefined') SpellFX.step(World3D?._hitStopTimer > 0 ? dt * 0.15 : dt);
    if (typeof World3D !== 'undefined' && World3D._hitStopTimer > 0) {
        World3D._hitStopTimer = Math.max(0, World3D._hitStopTimer - dt);
        return;
    }
    if ((GameState._attackLockTimer || 0) > 0) GameState._attackLockTimer = Math.max(0, GameState._attackLockTimer - dt);
    if ((GameState._staminaRegenDelay || 0) > 0) GameState._staminaRegenDelay = Math.max(0, GameState._staminaRegenDelay - dt);
    if ((GameState._recentBlockDecayTimer || 0) > 0) {
        GameState._recentBlockDecayTimer = Math.max(0, GameState._recentBlockDecayTimer - dt);
        if (GameState._recentBlockDecayTimer <= 0) GameState._recentBlockCount = 0;
    }
    if (typeof CoopSessionManager !== 'undefined') CoopSessionManager.step(dt);
    if (typeof Runecraft !== 'undefined') Runecraft.step(dt);
    if (typeof Combat !== 'undefined') Combat.step(dt);
    if (typeof HudJuice !== 'undefined') HudJuice.step();
    if (typeof Wolves !== 'undefined') Wolves.step(dt, GameState.x, GameState.z);
    if (typeof HuntTricks !== 'undefined') HuntTricks.step(dt);
    if (typeof HuntHide !== 'undefined') HuntHide.step(dt);
    if (typeof HuntSound !== 'undefined') HuntSound.step(dt);
    if (typeof HuntCharm !== 'undefined') HuntCharm.step(dt);
    if (typeof HuntDirector !== 'undefined') HuntDirector.step(dt);
    if (typeof HuntControl !== 'undefined') HuntControl.step(dt);
    if (typeof Leafborn !== 'undefined') Leafborn.step(dt, GameState.x, GameState.z);
    if (typeof Bears !== 'undefined') Bears.step(dt);
    if (typeof HuntNeeds !== 'undefined') HuntNeeds.step(GameState.x, GameState.z);
    if (typeof WendigoLore !== 'undefined') WendigoLore.step(dt);
    if (typeof Snakes !== 'undefined') Snakes.step(dt, GameState.x, GameState.z);
    if (typeof Resources !== 'undefined') Resources.step(dt, GameState.x, GameState.z);
    if (typeof Spoils !== 'undefined') Spoils.step(dt);
    if (typeof Village !== 'undefined') Village.step(dt);

    const activeCombo = (typeof World3D !== 'undefined' && World3D.playerKinematics?.state?.combo) ? World3D.playerKinematics.state.combo : null;
    const swing = typeof World3D !== 'undefined' ? World3D.playerKinematics?.getSwing?.() : null;
    if (GameState._bufferedStrike > 0) {
        GameState._bufferedStrike -= dt;
        // (the body may need a few frames more to settle, so a refused press is tried again while it is still fresh)
        if (!swing && !((GameState._attackLockTimer || 0) > 0) && (handleBetaStrike() || !canSpendStamina(getSwingStaminaCost(1)))) GameState._bufferedStrike = 0;
    }
    if (swing) {
        if (activeCombo?.active && GameState._lastComboStep && activeCombo.step !== GameState._lastComboStep) {
            GameState._lastComboStep = activeCombo.step;
            GameState._attackLockTimer = (activeCombo.duration || 0.75) + 0.14 + Vitals.swingDrag(activeCombo.duration || 0.75);
            GameState._pendingStrikeHit = { step: activeCombo.step, fired: false };
            const fx = GameState.fxSettings || null;
            BetaSFX?.playSwing?.(activeCombo.step === 3 ? 0.80 : 1.02, !fx || (fx.enabled && fx.swipeEnabled));
        }
        const due = GameState._pendingStrikeHit;
        if (due && !due.fired) {
            if (!due.traced) { due.traced = true; Hitbox.begin(); }
            // the wind-up cuts nothing; from there on the blow lands the moment the weapon meets a body
            if (swing.time >= swing.duration * 0.22) {
                Hitbox.trace();
                if (Hitbox.touching()) { due.fired = true; Hitbox.during(() => executeBetaStrikeHit(due.step)); }
            }
            // met nobody: what is left (timber, stone) is judged by plain reach, and bodies the edge never met are safe
            if (!due.fired && swing.time >= swing.duration * 0.8) { due.fired = true; Hitbox.during(() => executeBetaStrikeHit(due.step)); }
        }
    } else if (GameState._pendingStrikeHit) {
        if (!GameState._pendingStrikeHit.fired) {
            GameState._pendingStrikeHit.fired = true;
            Hitbox.during(() => executeBetaStrikeHit(GameState._pendingStrikeHit.step));
        }
        GameState._pendingStrikeHit = null;
        GameState._lastComboStep = 0;
    }

    GuildHall.rules(true);
    // vaulting or climbing: the move is in charge until it finishes
    const moveState = typeof World3D !== 'undefined' ? World3D.playerKinematics?.state : null;
    const felled = Vitals.out() || (typeof DuelRing !== 'undefined' && DuelRing.active && (DuelRing.player?.knee || DuelRing.player?.phase === 'buckle' || DuelRing.player?.phase === 'down'));
    if (!felled && !GameState.activeModal && !(moveState?.vault?.active || moveState?.parkour?.active)) {
        pollBetaGamepad(dt);
        const stepSampleY = (wx, wz, wY) => (typeof World3D !== 'undefined' && World3D.sampleSolidSupportHeight)
            ? World3D.sampleSolidSupportHeight(wx, wz, wY)
            : ((typeof World3D !== 'undefined' && World3D.sampleGroundHeight) ? World3D.sampleGroundHeight(wx, wz) : 0);
        const prevX = GameState.x, prevZ = GameState.z;
        const prevFloorY = stepSampleY(prevX, prevZ, GameState._lastWorldY ?? 0);
        const prevWorldY = prevFloorY + (GameState.y || 0);
        let fwdIn = 0, rightIn = 0;
        if (keys['KeyW'] || keys['ArrowUp']) fwdIn += 1;
        if (keys['KeyS'] || keys['ArrowDown']) fwdIn -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) rightIn += 1;
        if (keys['KeyA'] || keys['ArrowLeft']) rightIn -= 1;
        // a stick pushed part way walks; keys and a full push run
        let paceMult = 1;
        if (fwdIn === 0 && rightIn === 0 && (betaGamepadState.x !== 0 || betaGamepadState.z !== 0)) {
            rightIn = betaGamepadState.x;
            fwdIn = -betaGamepadState.z;
            paceMult = Math.max(0.42, Math.min(1, (Math.hypot(rightIn, fwdIn) - 0.2) / 0.65));
        }
        const basis = (typeof World3D !== 'undefined' && World3D.getCameraMoveBasis)
            ? World3D.getCameraMoveBasis()
            : (() => {
                const y = GameState.camMode === 'OTS'
                    ? (typeof GameState.camYaw === 'number' ? GameState.camYaw : GameState.heading)
                    : (-Math.PI * 0.75);
                const fx = Math.sin(y), fz = Math.cos(y);
                return { fwdX: fx, fwdZ: fz, rightX: -fz, rightZ: fx };
            })();
        const ix = basis.fwdX * fwdIn + basis.rightX * rightIn;
        const iz = basis.fwdZ * fwdIn + basis.rightZ * rightIn;
        const mag = Math.hypot(ix, iz);
        GameState._moving = mag > 0;
        GameState._wish = mag > 0 ? Math.atan2(ix, iz) : null;
        // a dodge pressed just before the last one ended still happens
        if (GameState._dodgeBuffer > 0) { GameState._dodgeBuffer -= dt; dodgeNow(true); }
        const wantSprint = Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || betaGamepadState.sprint);
        // moving after the blow has landed cuts the follow-through (not while a next blow is queued)
        if (mag > 0 && swing && swing.impact && swing.time >= swing.duration * 0.55 && !(GameState._bufferedStrike > 0)
            && World3D.playerKinematics.cancelRecovery?.()) GameState._attackLockTimer = 0;
        const isSwinging = Boolean(World3D?.playerKinematics?.getSwing?.()) || (typeof DuelRing !== 'undefined' && DuelRing.active && DuelRing.player?.phase === 'strike');
        const canSprint = mag > 0 && wantSprint && !Spoils.overloaded() && !isSwinging && !GameState._staminaExhausted && (GameState.ward || 0) > 0;
        GameState._sprinting = canSprint;
        if (canSprint) spendStamina(18 * dt, 0.50);
        if (mag > 0) {
            const drift = TileGrid5x5.computeDenaryDrift(GameState.x, GameState.z);
            const mobMult = (typeof World3D !== 'undefined' && World3D.playerKinematics?.getMobility) ? World3D.playerKinematics.getMobility().speedMult : 1.0;
            const sprint = canSprint ? 1.95 : 1.0;
            const swingMoveMult = isSwinging ? 0.28 : 1.0;
            const athPts = (typeof SkillEngine !== 'undefined' ? SkillEngine.getSkill('ATHLETICS')?.points : 0) || 0;
            const cultMult = 1.0 + (Math.min(200, athPts) / 200) * 0.45;
            const buffMult = GameState.foundationFireTimer > 0 ? 1.55 : (GameState.speedBuffTimer > 0 ? 1.6 : (GameState.speedBuffMult || 1.0));
            // jog 3.6 m/s, sprint 6.6 m/s: the paces the characters are animated at
            const spd = (sprint > 1 ? 6.6 : 3.6 * paceMult) * cultMult * buffMult * mobMult * swingMoveMult * Feral.speed() * Spoils.pace() * (typeof Runecraft !== 'undefined' ? Runecraft.haste() : 1) * (GameState._crouched && !canSprint ? 0.55 : 1);
            const targetHeading = Math.atan2(ix, iz);
            let hDiff = targetHeading - GameState.heading;
            while (hDiff > Math.PI) hDiff -= Math.PI * 2;
            while (hDiff < -Math.PI) hDiff += Math.PI * 2;
            GameState.heading += hDiff * (1 - Math.exp(-16.0 * Math.max(0.001, dt)));
            while (GameState.heading > Math.PI) GameState.heading -= Math.PI * 2;
            while (GameState.heading < -Math.PI) GameState.heading += Math.PI * 2;
            // just off a wall he is committed to the leap: no steering back up to speed until he lands
            if (GameState.onGround) GameState._wjLeap = false;
            if (GameState.onGround) {
                stepGroundMotion((ix / mag) * spd, (iz / mag) * spd, dt);
            } else if (!GameState._wjLeap) {
                const top = Math.max(spd, Math.hypot(GameState.vx || 0, GameState.vz || 0));
                GameState.vx = (GameState.vx || 0) + (ix / mag) * 18 * dt;
                GameState.vz = (GameState.vz || 0) + (iz / mag) * 18 * dt;
                const now = Math.hypot(GameState.vx, GameState.vz);
                if (now > top) { GameState.vx *= top / now; GameState.vz *= top / now; }
            }
            SkillEngine.evolveInField('SURVIVAL', 0.08 * dt);
            const tile = TileGrid5x5.toTile(GameState.x, GameState.z);
            if (tile.key !== TileGrid5x5.currentTileKey) {
                const res = TileGrid5x5.evaluateTileEntry(tile.tx, tile.tz);
                if (res.spawnedLost) BetaUI.toast(`1% Deep-Wilderness Discovery: ${res.actor.name} spotted on [${tile.key}]!`);
            }
            MicroPhysicsAndVoid.rollMaterialPermutation();
            WorldNodesSystem.syncCarriedPosition(GameState.x, GameState.z);
            const snap = RelativityTimeSystem.checkForestReentry(GameState.x, GameState.z);
            if (snap && snap.snapped) {
                completeForestShiftAfterDilation();
                BetaUI.toast(`Re-entered Dark Forest -> Skipped remaining ${snap.skippedDays} dilated days!`);
            }
            if (DialogueRegistry.activeActorId) {
                const da = GuildHall.person(DialogueRegistry.activeActorId) ? { x: GameState.x, z: GameState.z } : WorldNodesSystem.getActor(DialogueRegistry.activeActorId) || WorldNodesSystem.cages.find(c => c.id === DialogueRegistry.activeActorId);
                if (!da || Math.hypot(da.x - GameState.x, da.z - GameState.z) > 16) DialogueRegistry.close();
            }
        }
        if (GameState._dashTimer > 0) {
            GameState._dashTimer = Math.max(0, GameState._dashTimer - dt);
            const dashSpd = 22.0;
            GameState.x = Math.max(-WORLD_SCALE.WORLD_ROAM_LIMIT, Math.min(WORLD_SCALE.WORLD_ROAM_LIMIT, GameState.x + (Math.sin(GameState.heading) * dashSpd * dt) / TileGrid5x5.roadStretch(GameState.x, GameState.z)));
            GameState.z = Math.max(-WORLD_SCALE.WORLD_ROAM_LIMIT, Math.min(WORLD_SCALE.WORLD_ROAM_LIMIT, GameState.z + (Math.cos(GameState.heading) * dashSpd * dt) / TileGrid5x5.roadStretch(GameState.x, GameState.z)));
            GameState.vx = Math.sin(GameState.heading) * dashSpd;
            GameState.vz = Math.cos(GameState.heading) * dashSpd;
        }
        if (mag === 0 && GameState.onGround && !(GameState._dashTimer > 0)) stepGroundMotion(0, 0, dt);
        if (typeof Combat !== 'undefined') Combat.lunge(dt);
        if (typeof World3D !== 'undefined' && World3D.resolveSolidCollisions) {
            const gPos = { x: GameState.x, y: prevWorldY, z: GameState.z };
            const gVel = { x: GameState.vx || 0, z: GameState.vz || 0 };
            if (World3D.resolveSolidCollisions(gPos, gVel, 0.42).collided) {
                GameState.x = gPos.x; GameState.z = gPos.z;
                GameState.vx = gVel.x; GameState.vz = gVel.z;
            }
        }
        let curFloorY = stepSampleY(GameState.x, GameState.z, prevWorldY);
        const dFloorInit = curFloorY - prevFloorY;
        if (GameState.onGround) {
            if (dFloorInit > 0.55) {
                // too high to step: keep whichever part of the move runs along the face of it
                const toX = GameState.x, toZ = GameState.z;
                const along = [[toX, prevZ], [prevX, toZ]].find(([ax, az]) => Math.hypot(ax - prevX, az - prevZ) > 0.001 && stepSampleY(ax, az, prevWorldY) - prevFloorY <= 0.55);
                if (along) {
                    [GameState.x, GameState.z] = along;
                    if (along[0] === prevX) GameState.vx = 0; else GameState.vz = 0;
                    curFloorY = stepSampleY(GameState.x, GameState.z, prevWorldY);
                } else {
                    GameState.x = prevX; GameState.z = prevZ;
                    GameState.vx = 0; GameState.vz = 0;
                    curFloorY = prevFloorY;
                }
            } else if (dFloorInit > 0.04) {
                GameState._stepVisualOffset = (GameState._stepVisualOffset || 0) - dFloorInit;
            } else if (dFloorInit < -0.14) {
                GameState.y = Math.max(0, (GameState.y || 0) - dFloorInit);
                GameState.onGround = false;
                GameState.vy = Math.min(GameState.vy || 0, -0.5);
            }
        } else if (curFloorY > prevWorldY + 0.15) {
            GameState.x = prevX; GameState.z = prevZ;
            GameState.vx = 0; GameState.vz = 0;
            curFloorY = prevFloorY;
        } else {
            GameState.y = Math.max(0, prevWorldY - curFloorY);
        }
        if (typeof WallRunEngine !== 'undefined') {
            const rayFn = (typeof World3D !== 'undefined' && World3D.sampleWallRay) ? World3D.sampleWallRay.bind(World3D) : null;
            GameState._wallCool = Math.max(0, (GameState._wallCool || 0) - dt);
            const wrRes = !GameState.onGround && rayFn && !(GameState._wallCool > 0)
                ? WallRunEngine.detectLateralWall({ x: GameState.x, y: curFloorY + (GameState.y || 0), z: GameState.z }, GameState.heading, rayFn)
                : { wallFound: false, wallNormal: { x: 0, z: 0 }, wallSide: 0 };
            if (wrRes.wallFound) {
                if (!GameState.onWall) { BetaSFX.coin?.(); GameState.vy = Math.max(GameState.vy || 0, 2.8); } // up off the step
                // close enough to the face for his boots to be on it
                const near = rayFn(GameState.x, curFloorY + (GameState.y || 0), GameState.z, -wrRes.wallNormal.x, -wrRes.wallNormal.z, 1.4);
                if (near?.hit) {
                    const pull = (near.dist - 0.55) * Math.min(1, dt * 10);
                    GameState.x -= wrRes.wallNormal.x * pull; GameState.z -= wrRes.wallNormal.z * pull;
                }
                GameState.onWall = true; GameState.wallSide = wrRes.wallSide;
                GameState.wallNormal = wrRes.wallNormal; GameState.lastWallNormal = wrRes.wallNormal;
            } else {
                GameState.onWall = false;
            }
            GameState.coyoteTimer = WallRunEngine.stepCoyoteTimer(wrRes.wallFound, GameState.coyoteTimer || 0, dt);

            const velObj = { x: GameState.vx || 0, y: GameState.vy || 0, z: GameState.vz || 0 };
            if (GameState.onWall) {
                WallRunEngine.applyWallRunVelocity(velObj, GameState.wallNormal, dt);
                GameState.wallTilt += (GameState.wallSide * 0.22 - (GameState.wallTilt || 0)) * (1 - Math.exp(-10 * dt));
            } else if (!GameState.onGround) {
                GameState.wallTilt += (0 - (GameState.wallTilt || 0)) * (1 - Math.exp(-8 * dt));
            } else {
                GameState.wallTilt += (0 - (GameState.wallTilt || 0)) * (1 - Math.exp(-12 * dt));
            }

            let wallJumped = false;
            if (GameState.jumpQueued && !GameState.onGround && GameState.coyoteTimer > 0) {
                GameState.jumpQueued = false;
                if (canSpendStamina(10)) {
                    spendStamina(10, 0.50);
                    // kicking off costs speed: under half the run along the wall is kept, then a short push away from it
                    const nw = GameState.lastWallNormal, into = velObj.x * nw.x + velObj.z * nw.z;
                    velObj.x = (velObj.x - nw.x * into) * 0.45; velObj.z = (velObj.z - nw.z * into) * 0.45;
                    WallRunEngine.executeWallJump(velObj, nw, {
                        jumpUp: 2.2, jumpOut: 2.6, forwardBoost: 0,
                        fallbackFwd: { x: Math.sin(GameState.heading), z: Math.cos(GameState.heading) }
                    });
                    GameState.coyoteTimer = 0; GameState.onWall = false;
                    wallJumped = true;
                    GameState._wallCool = 0.45;
                    GameState._wjLeap = true;
                    BetaSFX.playSwing?.(1.4, true);
                }
            }

            if (typeof JumpPhysicsEngine !== 'undefined') {
                if (!GameState._jumpState) GameState._jumpState = JumpPhysicsEngine.createJumpState({ y: GameState.y || 0, grounded: GameState.onGround });
                const js = GameState._jumpState;
                js.y = GameState.y || 0;
                js.vy = velObj.y;
                js.grounded = GameState.onGround;
                const fx = GameState.fxSettings || {};
                // settings saved before real gravity still name the old floaty preset
                if (!fx.jumpRealGravity) { fx.jumpPreset = 'natural'; fx.jumpRealGravity = true; }
                const basePreset = JumpPhysicsEngine.PRESETS[fx.jumpPreset] || JumpPhysicsEngine.PRESETS.natural;
                const jCfg = {
                    ...basePreset,
                    squashEnabled: fx.jumpSquashEnabled !== false && basePreset.squashEnabled,
                    doubleJumpEnabled: fx.jumpDoubleEnabled !== false && basePreset.doubleJumpEnabled,
                    hangTimeEnabled: fx.jumpHangEnabled !== false && basePreset.hangTimeEnabled
                };
                const allowJumpPress = Boolean(GameState.jumpQueued) && canSpendStamina(10);
                const jOut = JumpPhysicsEngine.stepJumpPhysics(js, {
                    jumpJustPressed: allowJumpPress,
                    jumpHeld: Boolean(GameState.jumpHeld),
                    jumpJustReleased: Boolean(GameState.jumpReleased),
                    wallLocked: Boolean(GameState.onWall || wallJumped),
                    floorY: 0
                }, dt, jCfg);
                GameState.jumpQueued = false;
                GameState.jumpReleased = false;
                // the jump physics holds still on a wall, so the arc along it is carried here
                if (GameState.onWall && !wallJumped) js.y = Math.max(0, js.y + velObj.y * dt);
                GameState.y = js.y;
                velObj.y = js.vy;
                GameState.onGround = js.grounded;
                GameState.jumpScaleX = js.scaleX;
                GameState.jumpScaleY = js.scaleY;
                for (const je of jOut.events) {
                    if (je.kind === 'jump') { spendStamina(10, 0.50); BetaSFX.playSwing?.(1.25, true); if (typeof World3D !== 'undefined') World3D.playerKinematics?.triggerJump?.(); }
                    else if (je.kind === 'doubleJump') { spendStamina(10, 0.50); BetaSFX.playDoubleJump?.(); if (typeof World3D !== 'undefined') { World3D.playerKinematics?.triggerJump?.(); World3D.spawnJumpPuffRing?.(); } }
                    else if (je.kind === 'land') { if (typeof Combat !== 'undefined') Combat.landed(je.impact * 1.6); if (je.impact > 0.5) landingRoll(); BetaSFX.playLandImpact?.(je.impact); if (typeof World3D !== 'undefined' && fx.shakeEnabled) World3D._shakeIntensity = Math.max(World3D._shakeIntensity || 0, je.impact * 0.14); }
                }
            } else {
                if (!GameState.onGround && !GameState.onWall) velObj.y -= WallRunEngine.DEFAULTS.gravity * dt;
                if (GameState.jumpQueued) {
                    GameState.jumpQueued = false;
                    if (GameState.onGround && canSpendStamina(10)) { spendStamina(10, 0.50); velObj.y = WallRunEngine.DEFAULTS.jumpUp * 0.92; GameState.onGround = false; BetaSFX.playSwing?.(1.25, true); }
                }
                if (!GameState.onGround) {
                    GameState.y = (GameState.y || 0) + velObj.y * dt;
                    if (GameState.y <= 0) { GameState.y = 0; velObj.y = 0; GameState.onGround = true; GameState.onWall = false; }
                }
            }

            if (!GameState.onGround) {
                const airPrevX = GameState.x, airPrevZ = GameState.z;
                const airPrevWorldY = curFloorY + (GameState.y || 0);
                GameState.x = Math.max(-WORLD_SCALE.WORLD_ROAM_LIMIT, Math.min(WORLD_SCALE.WORLD_ROAM_LIMIT, GameState.x + (velObj.x * dt) / TileGrid5x5.roadStretch(GameState.x, GameState.z)));
                GameState.z = Math.max(-WORLD_SCALE.WORLD_ROAM_LIMIT, Math.min(WORLD_SCALE.WORLD_ROAM_LIMIT, GameState.z + (velObj.z * dt) / TileGrid5x5.roadStretch(GameState.x, GameState.z)));
                if (typeof World3D !== 'undefined' && World3D.resolveSolidCollisions) {
                    const aPos = { x: GameState.x, y: airPrevWorldY, z: GameState.z };
                    if (World3D.resolveSolidCollisions(aPos, velObj, 0.42).collided) {
                        GameState.x = aPos.x; GameState.z = aPos.z;
                    }
                }
                const airFloorY = stepSampleY(GameState.x, GameState.z, airPrevWorldY);
                if (airFloorY > airPrevWorldY + 0.15) {
                    GameState.x = airPrevX; GameState.z = airPrevZ;
                    velObj.x = 0; velObj.z = 0;
                } else {
                    GameState.y = Math.max(0, airPrevWorldY - airFloorY);
                    curFloorY = airFloorY;
                    if (GameState.y <= 0 && velObj.y <= 0) {
                        GameState.y = 0; velObj.y = 0; GameState.onGround = true; GameState.onWall = false;
                    }
                }
            }
            if (GameState.onGround) GameState.onWall = false;
            GameState._lastWorldY = curFloorY + (GameState.y || 0);
            GameState.vx = velObj.x; GameState.vy = velObj.y; GameState.vz = velObj.z;
            const spdNow = Math.hypot(GameState.vx, GameState.vz);
            GameState.speedFov = WallRunEngine.computeSpeedFov(spdNow, GameState.speedFov || 60, dt, 60, 78).fov;
        }
    }

    GuildHall.rules(false);
    GuildHall.label();
    GuildHall.traffic(dt);
    if (GuildHall.inside) GuildHall.step(dt);
    const street = GuildHall.street();
    // during the opening the rest of the world holds still
    if (typeof Opening !== 'undefined' && Opening.active) { Opening.step(dt); return; }

    if (RelativityTimeSystem.visualShiftFlashTimer > 0) RelativityTimeSystem.visualShiftFlashTimer = Math.max(0, RelativityTimeSystem.visualShiftFlashTimer - dt);
    const shadeEvt = EntropyShadeSystem.step(GameState.day, GameState.clock);
    if (shadeEvt && shadeEvt.enteredHouse) {
        if (DFE_DEV) BetaUI.toast(`ENTROPY SHADE entered ${shadeEvt.enteredHouse.seat} (Mutation Wave #${shadeEvt.mutationsTriggered})`);
    }
    const seedBloom = HeraldSeedLifecycle.step(dt);
    if (seedBloom && seedBloom.bloomed) {
        BetaSFX.carve();
        BetaUI.toast('WORLD-TREE BLOOMED! You are now a Herald of the Seed!');
    }
    if (typeof NavigationAgendaSystem !== 'undefined') {
        const agEvts = NavigationAgendaSystem.stepAgendas(dt, street.x, street.z);
        if (typeof Stealth !== 'undefined') Stealth.draw(dt, GameState.x, GameState.z);
        for (const ev of agEvts) {
            if (ev.kind === 'SNITCHED') BetaUI.toast(`SNITCHED! ${ev.actor.name} reported you to ${ev.guard.name} (+35 Heat)`);
            else if (ev.kind === 'PREDATOR_STRIKE' || ev.kind === 'BANDIT_STRIKE') {
                BetaSFX.carve();
                BetaUI.toast(`${ev.actor.name} struck you (-${ev.dmg} Vitae)!`);
            } else if (ev.kind === 'GUARD_STRIKE') {
                BetaSFX.carve();
                const hitL = LIMB_KEYS[Math.floor(Math.random() * LIMB_KEYS.length)];
                const rawDmg = 12;
                const mercy = (typeof GatheringAndHitboxEngine !== 'undefined' && GameState.fxSettings?.bossMercyEnabled)
                    ? GatheringAndHitboxEngine.evaluatePlayerMercyDamage(GameState.hp, GameState.maxHp, rawDmg, true)
                    : { finalDmg: rawDmg, nextHp: Math.max(0, GameState.hp - rawDmg), mercyTriggered: false };
                Vitals.hurt(mercy.finalDmg, false, ev.guard.name);
                const lRes = (typeof World3D !== 'undefined' && World3D.applyPlayerLimbDamage) ? World3D.applyPlayerLimbDamage(hitL, 28) : { severed: false };
                BetaUI.toast(mercy.mercyTriggered ? `MERCY x2! Barely survived ${ev.guard.name} (-${mercy.finalDmg} Vitae)` : (lRes.severed ? `GUARD ${ev.guard.name} SEVERED YOUR ${hitL}!` : `GUARD ${ev.guard.name} STRUCK ${hitL} (-${mercy.finalDmg} Vitae)!`));
            }
        }
        WorldCollisionSystem.evaluateCollisions();
        const waveRes = ShiftWaveSystem.step(dt, GameState.x, GameState.z);
        if (waveRes && waveRes.msg) BetaUI.toast(waveRes.msg);
    }
    if (typeof HostileThreatsSystem !== 'undefined') {
        const thEvts = HostileThreatsSystem.step(dt, street.x, street.z);
        for (const te of thEvts) {
            if (te.kind === 'HUNTSMAN_SCORN') {
                BetaSFX.carve();
                if (typeof World3D !== 'undefined' && te.threat?.id) World3D._huntsmanThreatRigs?.[te.threat.id]?.triggerSlam?.();
                BetaUI.toast('THE HUNTSMAN & ORB STRUCK YOU TO 5% HP! 24h SCORN ACTIVE!');
            }
            else if (te.kind === 'HUNTER_STOLE_CONTRACT') { BetaSFX.carve(); BetaUI.toast(`${te.threat.name} DROPPED YOU & STOLE YOUR CONTRACT!`); }
            else if (te.kind === 'THREAT_STRIKE') {
                BetaSFX.carve();
                const hitL = LIMB_KEYS[Math.floor(Math.random() * LIMB_KEYS.length)];
                const lRes = (typeof World3D !== 'undefined' && World3D.applyPlayerLimbDamage) ? World3D.applyPlayerLimbDamage(hitL, (te.dmg || 14) * 2.2) : { severed: false };
                BetaUI.toast(lRes.severed ? `${te.threat.name} SEVERED YOUR ${hitL}!` : `${te.threat.name} struck ${hitL} (-${te.dmg} Vitae)!`);
            }
        }
    }
    Vitals.step(dt);
    WalkingTrees.step(dt);
    Mourners.step(dt);
    MicroPhysicsAndVoid.rollPhaseShiftBreach();
    if (GameState.foundationFireTimer > 0) GameState.foundationFireTimer = Math.max(0, GameState.foundationFireTimer - dt);
    if (GameState.speedBuffTimer > 0) GameState.speedBuffTimer = Math.max(0, GameState.speedBuffTimer - dt);
    if (typeof SpeedSenseEngine !== 'undefined' && GameState.fxSettings?.speedWagonWhooshEnabled !== false && typeof WorldNodesSystem !== 'undefined') {
        const curSpd = Math.hypot(GameState.vx || 0, GameState.vz || 0);
        if (curSpd > 4.2) {
            const wagons = WorldNodesSystem.actors.filter(a => a.role === 'CARAVAN' && !a.isKO && !a.containedIn);
            const wEvts = SpeedSenseEngine.stepRuneWagonPassDetector({ x: GameState.x, z: GameState.z }, curSpd, wagons, dt);
            for (const we of wEvts) {
                GameState.wagonsPassed = (GameState.wagonsPassed || 0) + 1;
                BetaSFX.playRuneWhoosh?.(we.whooshIntensity, true);
                BetaUI.toast(`${we.callout} (+${we.relSpeed} u/s)`);
            }
        }
    }
    const isStaminaBusy = Boolean(
        GameState._sprinting ||
        activeCombo?.active ||
        (typeof World3D !== 'undefined' && World3D.playerKinematics?.state?.dodge?.active) ||
        (GameState._staminaRegenDelay || 0) > 0
    );
    if (!isStaminaBusy) {
        const wardRegen = (GameState.crowAwakened ? 1.5 : 1.0) * 15 * Vitals.staminaRate() * dt;
        GameState.ward = Math.min(GameState.maxWard || 100, (GameState.ward || 0) + wardRegen);
        if (GameState._staminaExhausted && GameState.ward >= 20) {
            GameState._staminaExhausted = false;
        }
    }
    if (typeof ItemAndMagicCatalog !== 'undefined' && GameState.loadout) {
        ItemAndMagicCatalog.stepMagickaAndCooldowns(GameState.loadout, dt, {
            lorePoints: typeof SkillEngine !== 'undefined' ? (SkillEngine.getSkill('LORE')?.points || 0) : 0,
            wardPoints: typeof SkillEngine !== 'undefined' ? (SkillEngine.getSkill('runic_ward_channeling')?.points || 0) : 0
        });
    }
    GameState.hunger = Math.max(0, GameState.hunger - 0.12 * dt);
    GameState.warmth = Math.max(0, GameState.warmth - 0.10 * dt);
    Feral.hunger();
    Feral.holdAtBarrier();
    Fuel.show();

    // 19:00 Sunset Scribe Audit + Day Clock + 24h Huntsman's Scorn tick
    // a guest keeps the host's hours
    GameState.beat = (GameState.beat || 0) + dt * 0.35;
    if (!Coop.guest()) {
        const hours = dt * 24 / (DAY_MINUTES * 60);
        GameState.clock += hours;
        HuntsmanMantleSystem.tickHours(hours);
        if (GameState.clock >= 19.0 && GameState.sunsetAuditedDay !== GameState.day) {
            GameState.sunsetAuditedDay = GameState.day;
            if (GameState.heatCheckpoint > 0) {
                if (GameState.heat === 0) {
                    GameState.heat = GameState.heatCheckpoint;
                    BetaUI.toast('Sunset. The scribes have put your poster back up.');
                } else {
                    GameState.heatCheckpoint = GameState.heat;
                    BetaUI.toast('Sunset. The scribes count your posters and find fewer.');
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
    }

    // Huntsman & Orb <45% HP check
    if (GameState.hp < GameState.maxHp * 0.45 && !GameState.sensoryVoid && !GameState.orbMarkActive) {
        GameState.orbMarkActive = true;
        CompactedHistoryEngine.mintFactPacket('FORCE', 'Huntsman Spherical Idol Mark', 'Low Vitae drew the Huntsman & Orb.', 'THE_ORB_DUNE', 'THE_BAIT_LURE');
        BetaUI.toast('You are bleeding badly. The Huntsman has marked you.');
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
    toggleClassicCinema,
    toggleSettingsModal,
    toggleMasterMenu,
    castPlayerSpell,
    equipPlayerItem,
    usePlayerInventoryItem,
    activateQuickSlot,
    init() {
        if (typeof FxSettingsStore !== 'undefined') FxSettingsStore.load();
        if (typeof CaravanLogisticsEngine !== 'undefined') {
            CaravanLogisticsEngine.ensureInitialized();
            const oakCar = CaravanLogisticsEngine.caravans.find(c => c.originId === 1 && c.destId === 0);
            if (oakCar) {
                oakCar.directionSign = 1;
                oakCar.progress = 0.85;
                CaravanLogisticsEngine.dispatchCarrierPacket(oakCar.id, {
                    packetType: 'FACT_DOSSIER',
                    title: 'Ironbark Quota & Tether Deficit',
                    source: 'Oakhaven Weighhouse Ledger #12',
                    owner: 'House Oakheart',
                    targetHouse: 'House Oakheart',
                    valueFuel: 12,
                    valueRes: 18,
                    coinValue: 45,
                    commodity: 'ironbark_dust',
                    distortionScore: 0.32,
                    missingFields: ['source'],
                    seed: 40401
                });
            }
            CaravanLogisticsEngine.seedRumorAtSettlement('blighted_watch', {
                packetType: 'OMEN_HERESY',
                title: 'Three-Bell Anchor Flicker Beyond Blightwatch',
                seed: 40402
            });
            CaravanLogisticsEngine.advanceNetworkTick(1.0);
        }
        // The shipped game has no loose model files to look for.
        window.DFE_NO_ASSET_PROBE = true;
        World3D.init();
        World3D.syncPlayerEquipmentFromLoadout?.();
        World3D.hydrateAllRegistrySlots?.();
        bindBetaInputs();
        BetaUI.syncHud();
        if (typeof createGameLoop === 'function') {
            this._loop = createGameLoop({
                onUpdate: (dt) => stepSimulation(dt),
                onRender: (tSec, dt) => World3D.updateCameraAndScene(tSec, dt),
                onHudSync: () => BetaUI.syncHud(),
                hudHz: 12
            }).start();
        } else if (typeof requestAnimationFrame === 'function') {
            let prev = typeof performance !== 'undefined' ? performance.now() : 0;
            const loop = (now) => {
                const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
                prev = now;
                stepSimulation(dt);
                World3D.updateCameraAndScene(now * 0.001, dt);
                BetaUI.syncHud();
                requestAnimationFrame(loop);
            };
            requestAnimationFrame(loop);
        }
        if (typeof SaveSystem !== 'undefined') SaveSystem.boot();
    }
};

if (typeof window !== 'undefined') {
    window.BetaMonolith = BetaMonolith;
    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => BetaMonolith.init());
        else BetaMonolith.init();
    }
}
