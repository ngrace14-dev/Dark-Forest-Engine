// === [MODULE: 03_lab_ui_and_loop.js] — InputManager, UI Controls, HudDiffCache & GameLoop ===

const LabUI = {
    input: null,
    loop: null,
    hudCache: (typeof createHudDiffCache === 'function') ? createHudDiffCache() : null,
    keys: {},

    setActiveGroup(selector, attr, val) {
        document.querySelectorAll(selector).forEach((b) => b.classList.toggle('active', b.getAttribute(attr) === val));
    },

    syncActionLabels() {
        const st = LabRig.ctrl?.state;
        if (!st) return;
        const arch = st.archetype;
        const isUnarmed = st.weaponType === 'unarmed';
        if (!st.glbTarget?.active && (arch === 'huntsman' || arch === 'wolf' || arch === 'horse' || arch === 'winged_griffin' || arch === 'winged_valkyrie')) {
            const archMap = { huntsman: 'Flock Slam Explosion', wolf: 'Wolf Lunge Bite', horse: 'Rear & Hoof Stomp', winged_griffin: 'Griffin Dive Gust', winged_valkyrie: 'Valkyrie Wing Gust' };
            this.hudCache?.setText('btn-combo', `${archMap[arch]} (Space)`);
            this.hudCache?.setText('pad-combo', archMap[arch]);
        } else if (st.combo?.active && (st.combo.kind === 'juicy_batto' || st.combo.kind === 'juicy_sword' || st.combo.kind === 'juicy_unarmed')) {
            const cb = st.combo;
            const cLbl = cb.step === 1
                ? (cb.queuedNext ? 'Queued: 2/3 Rising Cut!' : 'Chain 2/3 Cross-Cut (Space)')
                : (cb.step === 2 ? (cb.queuedNext ? 'Queued: 3/3 Whirlwind!' : 'Chain 3/3 Whirlwind (Space)') : 'Whirlwind Finisher! (3/3)');
            this.hudCache?.setText('btn-combo', cLbl);
            this.hudCache?.setText('pad-combo', cLbl);
        } else {
            const isBatto = st.weaponType === 'sword_1h' && st.offHandType === 'scabbard' && st.oneHandCarryStyle === 'low_carry';
            const isSpear = st.weaponType === 'spear';
            const isRanged = st.weaponType === 'crossbow' || st.weaponType === 'rifle';
            const isHammer = st.weaponType === 'axe_2h' || st.weaponType === 'axe_1h' || st.weaponType === 'warhammer_2h' || st.weaponType === 'mace_1h';
            const label = isUnarmed ? 'Unarmed Strike' : (isBatto ? 'Battō Draw' : (isSpear ? 'Spear Lunge' : (isRanged ? 'Fire / Load' : (isHammer ? 'Heavy Slam' : 'Sword Slash'))));
            this.hudCache?.setText('btn-combo', `${label} (J)`);
            this.hudCache?.setText('pad-combo', label);
        }
        const wCfg = WEAPON_CONFIGS[st.weaponType] || WEAPON_CONFIGS.sword_2h;
        const off = document.getElementById('offhand-section');
        if (off) { off.style.opacity = (wCfg.isTwoHand || isUnarmed) ? '0.5' : '1'; off.style.pointerEvents = (wCfg.isTwoHand || isUnarmed) ? 'none' : 'auto'; }
        const scabBtn = document.querySelector?.('.offhand-btn[data-offhand="scabbard"]');
        if (scabBtn) {
            const allowScab = st.weaponType === 'sword_1h';
            scabBtn.style.opacity = allowScab ? '1' : '0.4';
            scabBtn.style.pointerEvents = allowScab ? 'auto' : 'none';
        }
        this.setActiveGroup('.offhand-btn', 'data-offhand', st.offHandType);
        this.setActiveGroup('.carry-btn', 'data-carry', wCfg.isTwoHand ? st.twoHandCarryStyle : st.oneHandCarryStyle);
        const enc = LabRig.ctrl?.getEncumbrance?.();
        if (enc) this.hudCache?.setText('encumbrance-val', `Load: ${enc.totalKg.toFixed(1)} kg (${enc.speedPct}%)`);
        this.syncWeaponStanceUI?.();
    },

    syncWeaponStanceUI() {
        const ctrl = LabRig.ctrl;
        if (!ctrl) return;
        const stances = ctrl.getWeaponStances?.() || [];
        const activeSt = ctrl.getActiveWeaponStance?.();
        const sec = document.getElementById('weapon-stance-section');
        if (sec) sec.classList.toggle('hidden', stances.length === 0);
        const sel = document.getElementById('weapon-stance-select');
        if (sel && stances.length > 0) {
            const key = `${ctrl.state.weaponType}:${stances.length}`;
            if (sel._stanceKey !== key) {
                sel._stanceKey = key;
                sel.innerHTML = '';
                stances.forEach((s, i) => {
                    const o = document.createElement('option');
                    o.value = s.id;
                    o.textContent = `${i + 1}. ${s.label}`;
                    sel.appendChild?.(o);
                });
            }
            if (activeSt) sel.value = activeSt.id;
        }
        const gOn = Boolean(ctrl.state.weaponPhysics?.guardActive);
        const bg1 = document.getElementById('btn-guard-stance');
        const bg2 = document.getElementById('btn-drawer-guard');
        if (bg1) bg1.classList.toggle('active', gOn);
        if (bg2) { bg2.classList.toggle('active', gOn); bg2.textContent = gOn ? 'Guard: ON' : 'Guard: OFF'; }
    },

    syncHud() {
        const tel = LabRig.ctrl?.getTelemetry();
        if (!tel || !this.hudCache) return;
        this.hudCache.setText('hud-gait', tel.gaitLabel);
        this.hudCache.setText('hud-speed', `${tel.speed.toFixed(2)} m/s · ${tel.pelvisPct}%`);
        this.hudCache.setText('hud-phase', tel.telPhase || tel.phaseLabel || 'Stance');
        this.hudCache.setText('hud-action', tel.actionLabel || 'unarmed');
        this.hudCache.setText('hud-lean', `${tel.leanDeg}° · ${tel.hipLead >= 0 ? '+' : ''}${tel.hipLead.toFixed(2)}m`);
        this.hudCache.setText('hud-contact', `L: ${tel.lFootLabel} · R: ${tel.rFootLabel}`);
        this.hudCache.setText('tel-slip', `${(tel.lSlipMm || 0).toFixed(1)} / ${(tel.rSlipMm || 0).toFixed(1)} mm`);
        this.hudCache.setText('tel-gear', `${Math.round((tel.gearAngle || 0) * (180 / Math.PI))}° · ${(tel.neckPitchDeg || 0).toFixed(0)}°/${(tel.neckRollDeg || 0).toFixed(0)}°`);
        this.hudCache.setText('tel-tip-fov', `${(tel.tipSpeed || 0).toFixed(1)} m/s · ${tel.fovAlignLabel || 'STRAT'}`);
        this.hudCache.setText('tel-weapon-stance', tel.weaponStanceLabel || '—');
    },

    syncCrouchRunButtons() {
        const st = LabRig.ctrl?.state;
        if (!st || !this.hudCache) return;
        this.hudCache.setClassToggle('btn-crouch', 'amber', st.crouchEnabled);
        this.hudCache.setClassToggle('pad-crouch', 'amber', st.crouchEnabled);
        this.hudCache.setClassToggle('btn-run', 'emerald', st.forceRun);
        this.hudCache.setClassToggle('pad-run', 'emerald', st.forceRun);
        this.hudCache.setText('pad-run', st.forceRun ? 'Run: ON' : 'Run: OFF');
        this.hudCache.setClassToggle('btn-injured', 'amber', st.injuredGait);
        this.hudCache.setClassToggle('pad-injured', 'amber', st.injuredGait);
        this.hudCache.setText('btn-injured', st.injuredGait ? 'Injured: ON (I)' : 'Injured: OFF (I)');
        this.hudCache.setText('pad-injured', st.injuredGait ? 'Injured: ON' : 'Injured: OFF');
        this.hudCache.setClassToggle('btn-fly', 'emerald', st.isFlying);
        this.hudCache.setText('btn-fly', st.isFlying ? 'Flying: ON (G)' : 'Fly (G)');
        this.setActiveGroup('.gait-btn', 'data-gait', st.injuredGait ? 'injured' : 'healthy');
    },

    syncDrawerVisibility() {
        const drawer = document.getElementById('control-drawer');
        const chip = document.getElementById('btn-expand-drawer');
        const btn = document.getElementById('btn-toggle-panel');
        if (!drawer || !chip || !btn) return;
        if (this.uiHidden) { drawer.classList.add('hidden'); chip.classList.add('hidden'); return; }
        const wide = (typeof window !== 'undefined' ? window.innerWidth : 1280) >= 640;
        drawer.classList.toggle('hidden', !this.drawerExpanded);
        chip.classList.toggle('hidden', this.drawerExpanded || !wide);
        btn.textContent = this.drawerExpanded ? 'Settings ▴' : 'Settings ▾';
    },

    setAllMenusHidden(hidden) {
        this.uiHidden = Boolean(hidden);
        document.getElementById('hud-left-panel')?.classList.toggle('hidden', this.uiHidden);
        document.getElementById('hud-hidden-bar')?.classList.toggle('hidden', !this.uiHidden);
        this.syncDrawerVisibility();
    },

    init() {
        if (typeof document === 'undefined') return;
        const ctrl = LabRig.ctrl, orb = LabScene.camOrbit, canvasEl = LabScene.renderer?.domElement;

        this.input = createInputManager({
            keysTarget: this.keys,
            pointerTarget: canvasEl,
            onPointerDown: (e, ptr) => { ptr.dragging = true; ptr.lastX = e.clientX; ptr.lastY = e.clientY; },
            onPointerMove: (e, ptr) => {
                if (!ptr.dragging) return;
                orb.yaw -= (e.clientX - ptr.lastX) * 0.007;
                orb.pitch = kClamp(orb.pitch + (e.clientY - ptr.lastY) * 0.006, -0.48, 1.25);
                ptr.lastX = e.clientX; ptr.lastY = e.clientY;
            },
            onWheel: (e) => { orb.distance = kClamp(orb.distance + e.deltaY * 0.002, 1.7, 7.5); }
        })
            .bindAction('Space', () => { LabRig.triggerMovementJump?.(true); })
            .bindAction('KeyJ', () => { LabRig.trailHistory = []; ctrl?.triggerAction(); this.syncCrouchRunButtons(); })
            .bindAction('KeyK', () => { LabRig.trailHistory = []; ctrl?.triggerAction('diving_slam'); this.syncCrouchRunButtons(); })
            .bindAction('KeyN', () => { ctrl?.cycleWeaponStance?.(1); this.syncWeaponStanceUI?.(); })
            .bindAction('KeyU', () => { ctrl?.setWeaponGuard?.(!ctrl.state.weaponPhysics?.guardActive); this.syncWeaponStanceUI?.(); })
            .bindAction('KeyE', () => { ctrl?.triggerDodge(-1, 'auto', this.input.anyDown(['KeyS', 'ArrowDown'])); this.syncCrouchRunButtons(); })
            .bindAction('KeyQ', () => { ctrl?.triggerDodge(1, 'auto', this.input.anyDown(['KeyS', 'ArrowDown'])); this.syncCrouchRunButtons(); })
            .bindAction('KeyR', () => { ctrl?.triggerDodge(0, 'back', true); this.syncCrouchRunButtons(); })
            .bindAction('KeyX', () => { ctrl?.triggerPickup?.(); this.syncCrouchRunButtons(); })
            .bindAction('KeyF', () => { ctrl?.triggerParkour(false); this.syncCrouchRunButtons(); })
            .bindAction('KeyG', () => { if (ctrl) { ctrl.setFlightMode(!ctrl.state.isFlying); this.syncCrouchRunButtons(); } })
            .bindAction('KeyP', () => { ctrl?.triggerParry(); LabRig.u5TriggerParry?.(LabScene.u5Config?.parryMode === 'off' ? 'auto-perfect' : LabScene.u5Config.parryMode); this.syncCrouchRunButtons(); })
            .bindAction('KeyC', () => { if (ctrl) { ctrl.state.crouchEnabled = !ctrl.state.crouchEnabled; this.syncCrouchRunButtons(); } })
            .bindAction('KeyI', () => { if (ctrl) { ctrl.setInjuredGait(!ctrl.state.injuredGait); this.syncCrouchRunButtons(); } })
            .bindAction('KeyB', () => this.toggleClassicCinema?.())
            .bindAction('KeyV', () => { LabRig.triggerMovementJump?.(true); })
            .bindAction('KeyT', () => { LabRig.castEarthSpell?.(); })
            .bindAction('KeyO', () => { LabRig.toggleGrimoireOpen?.(); })
            .bindAction('Digit1', () => { LabRig.spawnWeavePortalInLab?.('BLUE_TAVERN'); })
            .bindAction('Digit2', () => { LabRig.spawnWeavePortalInLab?.('PURPLE_POCKET'); })
            .bindAction('Digit9', () => { LabRig.togglePlayerAutoBlock?.(); this.syncMobRushUI?.(); })
            .bindAction('Numpad9', () => { LabRig.togglePlayerAutoBlock?.(); this.syncMobRushUI?.(); })
            .bindAction('Digit0', () => { LabRig.toggleOrCycleLockOn?.(); this.syncMobRushUI?.(); })
            .bindAction('Numpad0', () => { LabRig.toggleOrCycleLockOn?.(); this.syncMobRushUI?.(); })
            .bindAction('KeyH', () => this.setAllMenusHidden(!this.uiHidden))
            .attachWindowListeners();
        if (typeof window !== 'undefined') {
            window.addEventListener('keyup', (e) => {
                if (e.code === 'KeyV' || e.code === 'Space') LabRig.triggerMovementJump?.(false);
            });
        }

        this.uiHidden = false;
        this.drawerExpanded = (typeof window !== 'undefined' ? window.innerWidth : 1280) >= 640;
        this.mobilePadsVisible = true;
        this.syncDrawerVisibility();
        if (typeof window !== 'undefined') window.addEventListener('resize', () => this.syncDrawerVisibility());

        if (canvasEl) {
            canvasEl.addEventListener('touchstart', (e) => { if (e.touches.length === 1) { orb.dragging = true; orb.lastX = e.touches[0].clientX; orb.lastY = e.touches[0].clientY; } }, { passive: true });
            canvasEl.addEventListener('touchmove', (e) => {
                if (!orb.dragging || e.touches.length !== 1) return;
                orb.yaw -= (e.touches[0].clientX - orb.lastX) * 0.008;
                orb.pitch = kClamp(orb.pitch + (e.touches[0].clientY - orb.lastY) * 0.007, -0.48, 1.25);
                orb.lastX = e.touches[0].clientX; orb.lastY = e.touches[0].clientY;
            }, { passive: true });
            canvasEl.addEventListener('touchend', () => { orb.dragging = false; });
        }

        document.getElementById('btn-toggle-panel')?.addEventListener('click', () => { this.drawerExpanded = !this.drawerExpanded; this.syncDrawerVisibility(); });
        document.getElementById('btn-close-drawer')?.addEventListener('click', () => { this.drawerExpanded = false; this.syncDrawerVisibility(); });
        document.getElementById('btn-expand-drawer')?.addEventListener('click', () => { this.drawerExpanded = true; this.syncDrawerVisibility(); });
        document.getElementById('btn-hide-all-ui')?.addEventListener('click', () => this.setAllMenusHidden(true));
        document.getElementById('btn-show-all-ui')?.addEventListener('click', () => this.setAllMenusHidden(false));
        document.getElementById('btn-toggle-touch-pads')?.addEventListener('click', (e) => {
            this.mobilePadsVisible = !this.mobilePadsVisible;
            document.getElementById('mobile-dpad')?.classList.toggle('hidden', !this.mobilePadsVisible);
            document.getElementById('mobile-actions')?.classList.toggle('hidden', !this.mobilePadsVisible);
            e.currentTarget.textContent = this.mobilePadsVisible ? 'Pads: ON' : 'Pads: OFF';
        });

        document.getElementById('btn-combo')?.addEventListener('click', () => { LabRig.trailHistory = []; ctrl?.triggerAction(); this.syncCrouchRunButtons(); });
        document.getElementById('btn-slam')?.addEventListener('click', () => { LabRig.trailHistory = []; ctrl?.triggerAction('diving_slam'); this.syncCrouchRunButtons(); });
        document.getElementById('btn-stance-cycle')?.addEventListener('click', () => { ctrl?.cycleWeaponStance?.(1); this.syncWeaponStanceUI?.(); });
        document.getElementById('btn-drawer-cycle-stance')?.addEventListener('click', () => { ctrl?.cycleWeaponStance?.(1); this.syncWeaponStanceUI?.(); });
        document.getElementById('weapon-stance-select')?.addEventListener('change', (e) => { ctrl?.setWeaponStance?.(e.target.value); this.syncWeaponStanceUI?.(); });
        const toggleGuard = () => { if (ctrl) { ctrl.setWeaponGuard?.(!ctrl.state.weaponPhysics?.guardActive); this.syncWeaponStanceUI?.(); } };
        document.getElementById('btn-guard-stance')?.addEventListener('click', toggleGuard);
        document.getElementById('btn-drawer-guard')?.addEventListener('click', toggleGuard);
        const bindCombatSl = (id, valId, key) => {
            document.getElementById(id)?.addEventListener('input', (e) => {
                const v = parseFloat(e.target.value);
                ctrl?.setCombatStyleParams?.({ [key]: v });
                this.hudCache?.setText(valId, v.toFixed(2));
            });
        };
        bindCombatSl('sl-combat-style', 'val-combat-style', 'combatStyle');
        bindCombatSl('sl-combat-intent', 'val-combat-intent', 'intent');
        bindCombatSl('sl-idle-exp', 'val-idle-exp', 'idleExperience');
        bindCombatSl('sl-glide-stab', 'val-glide-stab', 'combatGlideStab');
        document.getElementById('pad-combo')?.addEventListener('click', () => { LabRig.trailHistory = []; ctrl?.triggerAction(); this.syncCrouchRunButtons(); });
        document.getElementById('btn-dodge')?.addEventListener('click', () => { ctrl?.triggerDodge(0, 'auto', this.input.anyDown(['KeyS', 'ArrowDown'])); this.syncCrouchRunButtons(); });
        document.getElementById('pad-dodge')?.addEventListener('click', () => { ctrl?.triggerDodge(0, 'auto', this.input.anyDown(['KeyS', 'ArrowDown'])); this.syncCrouchRunButtons(); });
        document.getElementById('btn-backstep')?.addEventListener('click', () => { ctrl?.triggerDodge(0, 'back', true); this.syncCrouchRunButtons(); });
        document.getElementById('pad-backstep')?.addEventListener('click', () => { ctrl?.triggerDodge(0, 'back', true); this.syncCrouchRunButtons(); });
        document.getElementById('btn-grab')?.addEventListener('click', () => { ctrl?.triggerPickup?.(); this.syncCrouchRunButtons(); });
        document.getElementById('btn-parkour')?.addEventListener('click', () => { ctrl?.triggerParkour(false); this.syncCrouchRunButtons(); });
        document.getElementById('btn-parry')?.addEventListener('click', () => { ctrl?.triggerParry(); LabRig.u5TriggerParry?.(LabScene.u5Config?.parryMode === 'off' ? 'auto-perfect' : LabScene.u5Config.parryMode); this.syncCrouchRunButtons(); });
        document.getElementById('btn-dummy')?.addEventListener('click', (e) => {
            if (!LabRig.dummy) return;
            LabRig.dummy.enabled = !LabRig.dummy.enabled;
            LabRig.dummy.group.visible = LabRig.dummy.enabled;
            e.currentTarget.textContent = `Dummy: ${LabRig.dummy.enabled ? 'ON' : 'OFF'}`;
        });
        document.getElementById('btn-companion')?.addEventListener('click', (e) => {
            if (!LabRig.companion) return;
            LabRig.companion.enabled = !LabRig.companion.enabled;
            if (LabRig.companion.root) {
                LabRig.companion.root.visible = LabRig.companion.enabled;
                if (ctrl) LabRig.companion.pos.copy(ctrl.state.pos).add(new THREE.Vector3(-1.3, 0, -0.4));
            }
            e.currentTarget.textContent = `Companion: ${LabRig.companion.enabled ? 'ON' : 'OFF'}`;
        });
        document.getElementById('btn-mount')?.addEventListener('click', (e) => {
            if (!ctrl) return;
            ctrl.setMounted(!ctrl.state.isMounted);
            e.currentTarget.textContent = `Mount Steed: ${ctrl.state.isMounted ? 'ON' : 'OFF'}`;
            e.currentTarget.classList.toggle('emerald', ctrl.state.isMounted);
            this.syncActionLabels();
        });
        document.getElementById('btn-fly')?.addEventListener('click', () => { if (ctrl) { ctrl.setFlightMode(!ctrl.state.isFlying); this.syncCrouchRunButtons(); } });
        this._initFxControls();
        this._initEnvAndWeatherControls();
        this._initUpdate5Controls();
        this._initHuntsmanSwarmControls?.();
        this._initFemaleSculptControls?.();
        this._initWeavePortalControls?.();
        this._initLocomotionStudioControls?.();
        document.getElementById('archetype-select')?.addEventListener('change', (e) => {
            if (!ctrl) return;
            const arch = e.target.value;
            ctrl.setArchetype(arch);
            document.getElementById('huntsman-panel')?.classList.toggle('hidden', arch !== 'huntsman');
            if (arch === 'barbarian') {
                ctrl.setPalette('barbarian');
                ctrl.setGearSlots({ head: 'none', chest: 'barbarian', pack: 'none', legs: 'loincloth', boots: 'sandals' });
                ctrl.setWeapon('sword_1h'); ctrl.setOffHand('scabbard');
                LabRig.applyAutoRemesh?.();
            } else if (arch === 'hunter') {
                ctrl.setGearSlots({ head: 'hood', chest: 'dustcoat', pack: 'thief', legs: 'cargo' });
                ctrl.setWeapon('crossbow');
            } else if (arch === 'villager') {
                ctrl.setGearSlots({ head: 'strawhat', chest: 'gi', pack: 'trader', legs: 'cargo' });
                ctrl.setWeapon('unarmed');
            } else if (arch === 'samurai' || arch === 'winged_valkyrie') {
                ctrl.setGearSlots({ head: 'kabuto', chest: 'plate', pack: 'none', legs: 'hakama' });
                ctrl.setWeapon('sword_1h'); ctrl.setOffHand('scabbard');
            }
            this.syncActionLabels();
            this.syncCrouchRunButtons();
        });
        document.getElementById('pad-parkour')?.addEventListener('click', () => { ctrl?.triggerParkour(false); this.syncCrouchRunButtons(); });
        document.getElementById('btn-crouch')?.addEventListener('click', () => { if (ctrl) { ctrl.state.crouchEnabled = !ctrl.state.crouchEnabled; this.syncCrouchRunButtons(); } });
        document.getElementById('pad-crouch')?.addEventListener('click', () => { if (ctrl) { ctrl.state.crouchEnabled = !ctrl.state.crouchEnabled; this.syncCrouchRunButtons(); } });
        document.getElementById('btn-run')?.addEventListener('click', () => { if (ctrl) { ctrl.state.forceRun = !ctrl.state.forceRun; this.syncCrouchRunButtons(); } });
        document.getElementById('pad-run')?.addEventListener('click', () => { if (ctrl) { ctrl.state.forceRun = !ctrl.state.forceRun; this.syncCrouchRunButtons(); } });
        document.getElementById('btn-injured')?.addEventListener('click', () => { if (ctrl) { ctrl.setInjuredGait(!ctrl.state.injuredGait); this.syncCrouchRunButtons(); } });
        document.getElementById('pad-injured')?.addEventListener('click', () => { if (ctrl) { ctrl.setInjuredGait(!ctrl.state.injuredGait); this.syncCrouchRunButtons(); } });
        document.querySelectorAll('.gait-btn').forEach((b) => b.addEventListener('click', () => {
            if (ctrl) { ctrl.setInjuredGait(b.getAttribute('data-gait') === 'injured'); this.syncCrouchRunButtons(); }
        }));
        document.getElementById('btn-reset-cam')?.addEventListener('click', () => {
            orb.yaw = 0.65; orb.pitch = 0.28; orb.distance = 3.4;
        });
        document.getElementById('btn-vectors')?.addEventListener('click', (e) => {
            LabScene.showVectors = !LabScene.showVectors;
            e.currentTarget.textContent = LabScene.showVectors ? 'Vectors: ON' : 'Vectors: OFF';
            e.currentTarget.classList.toggle('emerald', LabScene.showVectors);
        });
        document.querySelectorAll('.terrain-btn').forEach((b) => b.addEventListener('click', () => {
            LabScene.terrainType = b.getAttribute('data-terrain');
            this.setActiveGroup('.terrain-btn', 'data-terrain', LabScene.terrainType);
            LabScene.rebuildTerrainGeometry();
            if (ctrl) {
                ctrl.lFoot.plantedPos.y = LabScene.sampleTerrainHeight(ctrl.lFoot.plantedPos.x, ctrl.lFoot.plantedPos.z);
                ctrl.rFoot.plantedPos.y = LabScene.sampleTerrainHeight(ctrl.rFoot.plantedPos.x, ctrl.rFoot.plantedPos.z);
            }
        }));
        document.querySelectorAll('.stance-btn').forEach((b) => b.addEventListener('click', () => { if (ctrl) { ctrl.state.stance = b.getAttribute('data-stance'); this.setActiveGroup('.stance-btn', 'data-stance', ctrl.state.stance); } }));
        document.querySelectorAll('.crouch-mode-btn').forEach((b) => b.addEventListener('click', () => { if (ctrl) { ctrl.state.crouchSprintMode = b.getAttribute('data-cmode'); this.setActiveGroup('.crouch-mode-btn', 'data-cmode', ctrl.state.crouchSprintMode); } }));
        document.querySelectorAll('.weapon-btn').forEach((b) => b.addEventListener('click', () => { if (ctrl) { ctrl.setWeapon(b.getAttribute('data-weapon')); this.setActiveGroup('.weapon-btn', 'data-weapon', ctrl.state.weaponType); this.syncActionLabels(); } }));
        document.querySelectorAll('.carry-btn').forEach((b) => b.addEventListener('click', () => { if (ctrl) { ctrl.setCarryStyle(b.getAttribute('data-carry')); this.syncActionLabels(); } }));
        document.querySelectorAll('.offhand-btn').forEach((b) => b.addEventListener('click', () => { if (ctrl) { ctrl.setOffHand(b.getAttribute('data-offhand')); this.setActiveGroup('.offhand-btn', 'data-offhand', ctrl.state.offHandType); } }));

        document.getElementById('slider-speed')?.addEventListener('input', (e) => { if (ctrl) { ctrl.state.targetSpeed = parseFloat(e.target.value); this.hudCache?.setText('val-speed', `${ctrl.state.targetSpeed.toFixed(2)} m/s`); } });
        document.getElementById('slider-stride')?.addEventListener('input', (e) => { if (ctrl) { ctrl.state.strideScale = parseFloat(e.target.value); this.hudCache?.setText('val-stride', `${ctrl.state.strideScale.toFixed(2)}x`); } });
        document.getElementById('slider-lean')?.addEventListener('input', (e) => { if (ctrl) { ctrl.state.leanScale = parseFloat(e.target.value); this.hudCache?.setText('val-lean', `${ctrl.state.leanScale.toFixed(2)}x`); } });
        document.getElementById('slider-slerp')?.addEventListener('input', (e) => { if (ctrl) { ctrl.state.slerpRate = parseFloat(e.target.value); this.hudCache?.setText('val-slerp', ctrl.state.slerpRate.toFixed(1)); } });
        document.getElementById('slider-timescale')?.addEventListener('input', (e) => { if (ctrl) { ctrl.state.timeScale = parseFloat(e.target.value); this.hudCache?.setText('val-timescale', `${ctrl.state.timeScale.toFixed(2)}x`); } });

        const bindWeapSl = (id, valId, target, key, suffix = '') => {
            document.getElementById(id)?.addEventListener('input', (e) => {
                if (!ctrl) return;
                const v = parseFloat(e.target.value);
                if (target === 'w') ctrl.setWeaponOffsets({ [key]: v });
                else ctrl.setOffhandOffsets({ [key]: v });
                this.hudCache?.setText(valId, `${v.toFixed(2)}${suffix}`);
            });
        };
        bindWeapSl('slider-wx', 'val-wx', 'w', 'x', 'm');
        bindWeapSl('slider-wy', 'val-wy', 'w', 'y', 'm');
        bindWeapSl('slider-wz', 'val-wz', 'w', 'z', 'm');
        bindWeapSl('slider-wp', 'val-wp', 'w', 'pitch', '');
        bindWeapSl('slider-wyaw', 'val-wyaw', 'w', 'yaw', '');
        bindWeapSl('slider-wr', 'val-wr', 'w', 'roll', '');
        bindWeapSl('slider-ox', 'val-ox', 'o', 'x', 'm');
        bindWeapSl('slider-oy', 'val-oy', 'o', 'y', 'm');
        bindWeapSl('slider-oz', 'val-oz', 'o', 'z', 'm');
        bindWeapSl('slider-op', 'val-op', 'o', 'pitch', '');
        document.getElementById('btn-reset-weap-off')?.addEventListener('click', () => {
            if (!ctrl) return;
            ctrl.setWeaponOffsets({ x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 });
            ctrl.setOffhandOffsets({ x: 0, y: 0, z: 0, pitch: 0 });
            [['slider-wx', 'val-wx', '0.00m'], ['slider-wy', 'val-wy', '0.00m'], ['slider-wz', 'val-wz', '0.00m'],
             ['slider-wp', 'val-wp', '0.00'], ['slider-wyaw', 'val-wyaw', '0.00'], ['slider-wr', 'val-wr', '0.00'],
             ['slider-ox', 'val-ox', '0.00m'], ['slider-oy', 'val-oy', '0.00m'], ['slider-oz', 'val-oz', '0.00m'], ['slider-op', 'val-op', '0.00']
            ].forEach(([sid, vid, txt]) => {
                const el = document.getElementById(sid); if (el) el.value = 0;
                this.hudCache?.setText(vid, txt);
            });
        });

        const bindGlbSl = (id, valId, key) => {
            document.getElementById(id)?.addEventListener('input', (e) => {
                if (!ctrl) return;
                const v = parseFloat(e.target.value);
                ctrl.setGlbOffsets({ [key]: v });
                this.hudCache?.setText(valId, v.toFixed(2));
            });
        };
        bindGlbSl('sl-gr-drop', 'val-gr-drop', 'rArmDrop'); bindGlbSl('sl-gr-pitch', 'val-gr-pitch', 'rArmPitch');
        bindGlbSl('sl-gr-yaw', 'val-gr-yaw', 'rArmYaw'); bindGlbSl('sl-gr-elb', 'val-gr-elb', 'rElbow');
        bindGlbSl('sl-gl-drop', 'val-gl-drop', 'lArmDrop'); bindGlbSl('sl-gl-pitch', 'val-gl-pitch', 'lArmPitch');
        bindGlbSl('sl-gl-yaw', 'val-gl-yaw', 'lArmYaw'); bindGlbSl('sl-gl-elb', 'val-gl-elb', 'lElbow');
        bindGlbSl('sl-gleg-p', 'val-gleg-p', 'legPitch'); bindGlbSl('sl-gleg-r', 'val-gleg-r', 'legRoll');
        bindGlbSl('sl-gknee', 'val-gknee', 'knee');
        document.getElementById('glb-invert')?.addEventListener('change', (e) => ctrl?.setGlbOffsets({ invertPitch: e.target.checked }));
        document.getElementById('glb-reset-off')?.addEventListener('click', () => {
            ctrl?.setGlbOffsets({ rArmDrop: 0, rArmPitch: 0, rArmYaw: 0, rElbow: 0, lArmDrop: 0, lArmPitch: 0, lArmYaw: 0, lElbow: 0, legPitch: 0, legRoll: 0, knee: 0, invertPitch: false });
            ['sl-gr-drop', 'sl-gr-pitch', 'sl-gr-yaw', 'sl-gr-elb', 'sl-gl-drop', 'sl-gl-pitch', 'sl-gl-yaw', 'sl-gl-elb', 'sl-gleg-p', 'sl-gleg-r', 'sl-gknee'].forEach((sid) => {
                const el = document.getElementById(sid); if (el) el.value = 0;
            });
            ['val-gr-drop', 'val-gr-pitch', 'val-gr-yaw', 'val-gr-elb', 'val-gl-drop', 'val-gl-pitch', 'val-gl-yaw', 'val-gl-elb', 'val-gleg-p', 'val-gleg-r', 'val-gknee'].forEach((vid) => this.hudCache?.setText(vid, '0.00'));
            const inv = document.getElementById('glb-invert'); if (inv) inv.checked = false;
        });
        document.getElementById('glb-map-toggle')?.addEventListener('click', (e) => {
            const hidden = document.getElementById('glb-bone-mapper')?.classList.toggle('hidden');
            e.currentTarget.textContent = hidden ? 'Edit Bone Nodes ▾' : 'Edit Bone Nodes ▴';
        });
        const rebuildBoneMapper = () => {
            const box = document.getElementById('glb-bone-mapper');
            const gs = ctrl?.state?.glbTarget;
            if (!box || !gs?.allBoneList?.length) return;
            box.innerHTML = '';
            const slots = [['hips', 'Hips'], ['spine', 'Spine'], ['chest', 'Chest'], ['head', 'Head'], ['tail', 'Tail'], ['rUpperArm', 'R Upper / Front-R'], ['rForeArm', 'R Fore / Front-R Low'], ['rHand', 'R Hand / Paw'], ['lUpperArm', 'L Upper / Front-L'], ['lForeArm', 'L Fore / Front-L Low'], ['lHand', 'L Hand / Paw'], ['rUpLeg', 'R Thigh / Hind-R'], ['rLeg', 'R Calf / Hind-R Low'], ['rFoot', 'R Foot / Paw'], ['lUpLeg', 'L Thigh / Hind-L'], ['lLeg', 'L Calf / Hind-L Low'], ['lFoot', 'L Foot / Paw'], ['lWingRoot', 'L Wing Root'], ['lWingMid', 'L Wing Mid'], ['rWingRoot', 'R Wing Root'], ['rWingMid', 'R Wing Mid']];
            slots.forEach(([sk, lbl]) => {
                const row = document.createElement('div');
                row.style.cssText = 'display:flex;justify-content:space-between;gap:4px;margin-bottom:3px;';
                const s1 = document.createElement('span'); s1.textContent = lbl; s1.style.cssText = 'color:#cbd5e1;width:72px;';
                const sel = document.createElement('select'); sel.style.cssText = 'flex:1;background:#0f172a;color:#7dd3fc;border:1px solid #334155;border-radius:4px;font-size:10px;';
                const optNone = document.createElement('option'); optNone.value = '-1'; optNone.textContent = '-- None --'; sel.appendChild(optNone);
                gs.allBoneList.forEach((b, idx) => {
                    const o = document.createElement('option'); o.value = String(idx); o.textContent = b.name || `Bone_${idx}`;
                    if (gs.bones?.[sk] === b) o.selected = true;
                    sel.appendChild(o);
                });
                sel.addEventListener('change', () => {
                    if (gs.bones?.[sk] && gs.bindPose?.[sk]) gs.bones[sk].quaternion.copy(gs.bindPose[sk].quat);
                    const idx = parseInt(sel.value, 10);
                    if (!gs.bones) gs.bones = {};
                    gs.bones[sk] = idx >= 0 ? gs.allBoneList[idx] : null;
                    if (gs.bindPose) Object.entries(gs.bindPose).forEach(([k, bp]) => { if (gs.bones[k]) gs.bones[k].quaternion.copy(bp.quat); });
                    const fn = DarkForestRenderCore?.buildBindDataFromMapped;
                    const rebuilt = fn ? fn(THREE, gs.model, gs.bones, gs.allBoneList.length) : null;
                    if (rebuilt) { gs.bindPose = rebuilt.bindPose; gs.bindAxes = rebuilt.bindAxes; }
                });
                row.append(s1, sel); box.appendChild(row);
            });
        };
        const slotSel = document.getElementById('push-slot-select');
        const tintSel = document.getElementById('push-bloodline-select');
        const manifest = DarkForestRenderCore?.ASSET_MANIFEST || {};
        const frameManifest = DarkForestRenderCore?.ACTOR_CATEGORY_FRAME_MANIFEST || {};
        const envManifest = DarkForestRenderCore?.AAA_ENV_MANIFEST || {};
        const bloodlines = DarkForestRenderCore?.BLOODLINE_TINTS || {};
        if (slotSel && slotSel.options && !slotSel.options.length) {
            const ordered = ['seeker_player', ...Object.keys(manifest).filter((k) => k !== 'seeker_player')];
            const ogChar = document.createElement('optgroup'); ogChar.label = 'Characters, Dragons & Siege';
            ordered.forEach((k) => {
                const s = manifest[k]; if (!s) return;
                const o = document.createElement('option'); o.value = s.id; o.textContent = `${s.label} (${s.chassis})`;
                ogChar.appendChild(o);
            });
            slotSel.appendChild(ogChar);
            const frameKeys = Object.keys(frameManifest);
            if (frameKeys.length) {
                const ogFrames = document.createElement('optgroup'); ogFrames.label = 'Actor Category & Preset Frames (Sorted)';
                frameKeys.forEach((k) => {
                    const s = frameManifest[k];
                    const o = document.createElement('option'); o.value = s.id; o.textContent = `${s.label} (${s.chassis})`;
                    ogFrames.appendChild(o);
                });
                slotSel.appendChild(ogFrames);
            }
            const envKeys = Object.keys(envManifest);
            if (envKeys.length) {
                const ogEnv = document.createElement('optgroup'); ogEnv.label = 'AAA Environment & V1 Props';
                envKeys.forEach((k) => {
                    const s = envManifest[k];
                    const o = document.createElement('option'); o.value = s.id; o.textContent = `[${s.id}] ${s.label}`;
                    ogEnv.appendChild(o);
                });
                slotSel.appendChild(ogEnv);
            }
        }
        if (tintSel && tintSel.options && !tintSel.options.length) {
            Object.values(bloodlines).forEach((b) => {
                const o = document.createElement('option'); o.value = b.id; o.textContent = b.name;
                tintSel.appendChild(o);
            });
        }
        let pushRotDeg = 0;
        document.getElementById('push-glb-rot')?.addEventListener('click', (e) => {
            pushRotDeg = (pushRotDeg + 90) % 360;
            e.currentTarget.textContent = `↻${pushRotDeg}°`;
        });
        document.getElementById('btn-push-to-engine')?.addEventListener('click', async () => {
            const reg = DarkForestRenderCore?.AssetRegistry;
            if (!reg || !this._lastGlbBuffer || !ctrl) {
                this.hudCache?.setText('push-status', 'Upload a .GLB first!');
                return;
            }
            const targetSlot = slotSel?.value || 'seeker_player';
            const cal = ctrl.exportCalibration();
            const scaleVal = parseFloat(document.getElementById('push-glb-scale')?.value || '1.0') || 1.0;
            const titanOn = Boolean(document.getElementById('push-titan-chk')?.checked);
            await reg.saveGlbOverride(targetSlot, this._lastGlbBuffer.slice(0), {
                fileName: this._lastGlbName || `${targetSlot}.glb`,
                scale: scaleVal,
                rotationYDeg: pushRotDeg,
                bloodline: tintSel?.value || 'PALE_ASH',
                titanStage: titanOn ? 7 : 1,
                boneMapping: cal.boneMapping,
                glbOffsets: cal.glbOffsets,
                weaponOffset: cal.weaponOffset,
                offhandOffset: cal.offhandOffset,
                isQuadruped: cal.isQuadruped,
                hasWings: cal.hasWings,
                archetype: cal.archetype
            });
            this.hudCache?.setText('push-status', `Pushed → ${targetSlot}!`);
        });
        document.getElementById('btn-clear-engine-slot')?.addEventListener('click', async () => {
            const reg = DarkForestRenderCore?.AssetRegistry;
            const targetSlot = slotSel?.value || 'seeker_player';
            if (reg) await reg.deleteGlbOverride(targetSlot);
            this.hudCache?.setText('push-status', `Cleared ${targetSlot}`);
        });

        document.getElementById('glb-file-input')?.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file || !ctrl || typeof GLTFLoader === 'undefined') return;
            this._lastGlbName = file.name;
            this._lastGlbBuffer = await file.arrayBuffer();
            const url = URL.createObjectURL(file);
            this.hudCache?.setText('glb-status', 'Loading...');
            new GLTFLoader().load(url, (gltf) => {
                URL.revokeObjectURL(url);
                const map = ctrl.attachGlbModel(gltf);
                const gs = ctrl.state.glbTarget;
                const kindTag = gs.isQuadruped ? 'Quadruped' : (gs.hasWings ? 'Winged' : 'Biped');
                const tag = map ? `${kindTag} IK (${Object.keys(map.bindPose).length}/${map.totalBones})` : (gs.hasEmbeddedAnim ? 'Clip' : 'Static');
                this.hudCache?.setText('glb-status', `${file.name} (${tag})`);
                document.getElementById('glb-clear-btn')?.classList.remove('hidden');
                document.getElementById('glb-cal-panel')?.classList.remove('hidden');
                if (gs.allBoneList.length) {
                    rebuildBoneMapper();
                } else {
                    const bm = document.getElementById('glb-bone-mapper');
                    if (bm) bm.innerHTML = '<div style="color:#94a3b8;padding:4px;">Static / Rigless .GLB — Scale, Rotate &amp; Push ready.</div>';
                }
            }, undefined, () => { URL.revokeObjectURL(url); this.hudCache?.setText('glb-status', 'Load failed'); });
            e.target.value = '';
        });
        document.getElementById('glb-clear-btn')?.addEventListener('click', () => {
            ctrl?.clearGlbModel();
            this.hudCache?.setText('glb-status', 'Procedural Rig');
            document.getElementById('glb-clear-btn')?.classList.add('hidden');
            document.getElementById('glb-cal-panel')?.classList.add('hidden');
        });
        const syncGear = () => {
            if (!ctrl) return;
            const enc = ctrl.setGearSlots({
                head: document.getElementById('slot-head')?.value,
                chest: document.getElementById('slot-chest')?.value,
                pack: document.getElementById('slot-pack')?.value,
                legs: document.getElementById('slot-legs')?.value
            });
            if (enc) this.hudCache?.setText('encumbrance-val', `Load: ${enc.totalKg.toFixed(1)} kg (${enc.speedPct}%)`);
        };
        ['slot-head', 'slot-chest', 'slot-pack', 'slot-legs'].forEach((id) => document.getElementById(id)?.addEventListener('change', syncGear));
        document.getElementById('palette-select')?.addEventListener('change', (e) => ctrl?.setPalette(e.target.value));
        document.getElementById('camera-select')?.addEventListener('change', (e) => {
            const p = e.target.value;
            LabRig.camPreset = p;
            if (p === 'side') { orb.yaw = (ctrl?.state.yaw || 0) + Math.PI * 0.5; orb.pitch = 0.16; }
            else if (p === 'front') { orb.yaw = (ctrl?.state.yaw || 0) + 0.42; orb.pitch = 0.24; }
            else if (p === 'rear') { orb.yaw = (ctrl?.state.yaw || 0) + Math.PI; orb.pitch = 0.22; }
        });
        const syncFCam = () => {
            const fc = LabRig.followCam;
            if (!fc) return;
            this.setActiveGroup('.fcam-mode-btn', 'data-fcmode', fc.getCameraMode());
            const dBtn = document.getElementById('fcam-btn-debug');
            if (dBtn) {
                const on = fc.getDrawDebug();
                dBtn.textContent = on ? 'Debug Dots: ON' : 'Debug Dots: OFF';
                dBtn.classList?.toggle?.('active', on);
            }
        };
        document.querySelectorAll('.fcam-mode-btn').forEach(b => b.addEventListener('click', () => {
            LabRig.followCam?.setCameraMode(b.getAttribute('data-fcmode') || 'auto');
            syncFCam();
        }));
        document.getElementById('fcam-btn-debug')?.addEventListener('click', () => {
            if (LabRig.followCam) LabRig.followCam.setDrawDebug(!LabRig.followCam.getDrawDebug());
            syncFCam();
        });
        syncFCam();
        document.querySelectorAll('.limb-btn').forEach((b) => b.addEventListener('click', () => {
            if (!ctrl) return;
            const id = b.getAttribute('data-limb');
            const slot = ctrl.state.damage?.limbs?.[id];
            if (!slot) return;
            if (!slot.severed) {
                ctrl.severLimb(id);
                b.textContent = `Prosthetic ${id.replace('_', '-')}`;
                b.classList.remove('rose'); b.classList.add('cyan');
            } else {
                ctrl.attachProsthetic(id, 'IRON_RUNIC');
                b.textContent = `Sever ${id.replace('_', '-')}`;
                b.classList.remove('cyan'); b.classList.add('rose');
            }
        }));
        document.getElementById('btn-prosthetic-all')?.addEventListener('click', () => {
            if (!ctrl) return;
            ['L_ARM', 'R_ARM', 'L_LEG', 'R_LEG'].forEach((id) => {
                if (ctrl.state.damage.limbs[id].severed) ctrl.attachProsthetic(id, 'IRON_RUNIC');
            });
            document.querySelectorAll('.limb-btn').forEach((b) => {
                const id = b.getAttribute('data-limb');
                b.textContent = `Sever ${id.replace('_', '-')}`;
                b.classList.remove('cyan'); b.classList.add('rose');
            });
        });
        document.getElementById('btn-restore-limbs')?.addEventListener('click', () => {
            if (!ctrl) return;
            ['L_ARM', 'R_ARM', 'L_LEG', 'R_LEG'].forEach((id) => ctrl.attachProsthetic(id, 'RESTORE_FLESH'));
            document.querySelectorAll('.limb-btn').forEach((b) => {
                const id = b.getAttribute('data-limb');
                b.textContent = `Sever ${id.replace('_', '-')}`;
                b.classList.remove('cyan'); b.classList.add('rose');
            });
        });
        const PRESET_KEY = 'locomotion_studio_presets_v1';
        const pSel = document.getElementById('preset-list-select');
        const pStat = document.getElementById('export-status');
        const refreshPresets = () => {
            if (!pSel || typeof localStorage === 'undefined') return;
            const saved = JSON.parse(localStorage.getItem(PRESET_KEY) || '{}');
            pSel.innerHTML = '<option value="">-- Saved Presets --</option>';
            Object.keys(saved).forEach((n) => {
                const o = document.createElement('option'); o.value = n; o.textContent = n; pSel.appendChild(o);
            });
        };
        refreshPresets();
        document.getElementById('btn-save-preset')?.addEventListener('click', () => {
            if (!ctrl || typeof localStorage === 'undefined') return;
            const name = document.getElementById('preset-name-input')?.value?.trim() || `Preset_${Date.now().toString().slice(-4)}`;
            const saved = JSON.parse(localStorage.getItem(PRESET_KEY) || '{}');
            saved[name] = {
                ...ctrl.exportCalibration(),
                head: ctrl.state.gearHead, chest: ctrl.state.gearChest, pack: ctrl.state.gearPack, legs: ctrl.state.gearLegs,
                weaponType: ctrl.state.weaponType, offHandType: ctrl.state.offHandType, paletteId: ctrl.state.paletteId
            };
            localStorage.setItem(PRESET_KEY, JSON.stringify(saved));
            refreshPresets();
            if (pSel) pSel.value = name;
            if (pStat) { pStat.textContent = `Saved preset "${name}".`; pStat.classList.remove('hidden'); }
        });
        document.getElementById('btn-load-preset')?.addEventListener('click', () => {
            if (!ctrl || !pSel?.value || typeof localStorage === 'undefined') return;
            const saved = JSON.parse(localStorage.getItem(PRESET_KEY) || '{}');
            const p = saved[pSel.value]; if (!p) return;
            if (p.archetype) ctrl.setArchetype(p.archetype);
            if (p.paletteId) ctrl.setPalette(p.paletteId);
            if (p.weaponType) ctrl.setWeapon(p.weaponType);
            if (p.offHandType) ctrl.setOffHand(p.offHandType);
            ctrl.setGearSlots({ head: p.head, chest: p.chest, pack: p.pack, legs: p.legs });
            if (p.glbOffsets) ctrl.setGlbOffsets(p.glbOffsets);
            if (p.weaponOffset) ctrl.setWeaponOffsets(p.weaponOffset);
            if (p.offhandOffset) ctrl.setOffhandOffsets(p.offhandOffset);
            if (p.boneMapping && ctrl.state.glbTarget?.active) ctrl.applyGlbBoneMapping(p.boneMapping);
            this.syncActionLabels();
            if (pStat) { pStat.textContent = `Loaded "${pSel.value}".`; pStat.classList.remove('hidden'); }
        });
        document.getElementById('btn-del-preset')?.addEventListener('click', () => {
            if (!pSel?.value || typeof localStorage === 'undefined') return;
            const saved = JSON.parse(localStorage.getItem(PRESET_KEY) || '{}');
            delete saved[pSel.value];
            localStorage.setItem(PRESET_KEY, JSON.stringify(saved));
            refreshPresets();
        });
        document.getElementById('btn-export-pose')?.addEventListener('click', () => {
            const frame = LabRig.captureSkeletonFrame?.(0);
            if (!frame) return;
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([JSON.stringify({ archetype: ctrl.state.archetype, frame }, null, 2)], { type: 'application/json' }));
            a.download = `pose_${ctrl.state.archetype}.json`;
            a.click();
            if (pStat) { pStat.textContent = 'Exported pose JSON.'; pStat.classList.remove('hidden'); }
        });
        document.getElementById('btn-record-clip')?.addEventListener('click', () => {
            if (!LabRig.recorder || LabRig.recorder.active) return;
            LabRig.recorder.active = true; LabRig.recorder.elapsed = 0; LabRig.recorder.frames = [];
            if (pStat) { pStat.textContent = 'Recording 3.0s clip...'; pStat.classList.remove('hidden'); }
        });
        this.syncActionLabels();
    },

    _initFxControls() {
        const fx = LabRig.fxSettings;
        if (!fx) return;
        const FX_KEY = 'kinematics_studio_fx_v1';
        const defaults = { ...fx };
        try {
            if (typeof localStorage !== 'undefined') {
                const raw = localStorage.getItem(FX_KEY);
                if (raw) Object.assign(fx, defaults, JSON.parse(raw));
            }
        } catch (_) {}

        const applyAndSave = () => {
            try { if (typeof localStorage !== 'undefined') localStorage.setItem(FX_KEY, JSON.stringify(fx)); } catch (_) {}
            const wrap = document.getElementById('canvas-container');
            const ov = document.getElementById('cinema-overlay');
            if (wrap) {
                wrap.classList?.toggle?.('classic-cinema', Boolean(fx.classicCinema));
                wrap.style?.setProperty?.('--cinema-contrast', String(fx.cinemaContrast ?? 1.58));
            }
            if (ov) {
                ov.classList?.toggle?.('hidden', !fx.classicCinema);
                ov.style?.setProperty?.('--cinema-grain', String(fx.cinemaGrain ?? 0.35));
                ov.style?.setProperty?.('--cinema-vignette', String(0.55 + (fx.cinemaGrain ?? 0.35) * 0.45));
            }
            const syncBtn = (id, label, on) => {
                const el = document.getElementById(id);
                if (!el) return;
                el.textContent = label;
                el.classList.toggle('active', Boolean(on));
            };
            syncBtn('btn-cinema', fx.classicCinema ? '1931 B&W: ON (B)' : '1931 B&W (B)', fx.classicCinema);
            syncBtn('fx-toggle-cinema', `1931 B&W: ${fx.classicCinema ? 'ON' : 'OFF'} (B)`, fx.classicCinema);
            syncBtn('fx-toggle-master', `Master FX: ${fx.enabled ? 'ON' : 'OFF'}`, fx.enabled);
            syncBtn('fx-toggle-trails', `Trails: ${fx.trailsEnabled ? 'ON' : 'OFF'}`, fx.trailsEnabled);
            syncBtn('fx-toggle-sparks', `Sparks: ${fx.sparksEnabled ? 'ON' : 'OFF'}`, fx.sparksEnabled);
            syncBtn('fx-toggle-hitstop', `Hit-Stop: ${fx.hitStopEnabled ? 'ON' : 'OFF'}`, fx.hitStopEnabled);
            syncBtn('fx-toggle-shake', `Cam Shake: ${fx.shakeEnabled ? 'ON' : 'OFF'}`, fx.shakeEnabled);
            syncBtn('fx-toggle-swirl', `Dodge Swirl: ${fx.swirlEnabled ? 'ON' : 'OFF'}`, fx.swirlEnabled);
            syncBtn('fx-toggle-flash', `Hit Flash: ${fx.hitFlashEnabled ? 'ON' : 'OFF'}`, fx.hitFlashEnabled);
            syncBtn('fx-toggle-swipe', `Slash×Mask: ${fx.swipeEnabled ? 'ON' : 'OFF'}`, fx.swipeEnabled);
            syncBtn('fx-toggle-shock', `Shockwave: ${fx.shockwavesEnabled ? 'ON' : 'OFF'}`, fx.shockwavesEnabled);
            syncBtn('fx-toggle-anime', `Anime Hit: ${fx.animeImpactEnabled ? 'ON' : 'OFF'}`, fx.animeImpactEnabled);
            syncBtn('fx-toggle-bolt', `7-Step Bolt: ${fx.lightningOnHit ? 'ON' : 'OFF'}`, fx.lightningOnHit);
            const palEl = document.getElementById('fx-swipe-pal');
            if (palEl) palEl.value = fx.swipePalette || 'gold';
        };

        this.toggleClassicCinema = () => { fx.classicCinema = !fx.classicCinema; applyAndSave(); };
        document.getElementById('btn-cinema')?.addEventListener('click', () => this.toggleClassicCinema());
        document.getElementById('fx-toggle-cinema')?.addEventListener('click', () => this.toggleClassicCinema());

        [
            ['fx-toggle-master', 'enabled'],
            ['fx-toggle-trails', 'trailsEnabled'],
            ['fx-toggle-sparks', 'sparksEnabled'],
            ['fx-toggle-hitstop', 'hitStopEnabled'],
            ['fx-toggle-shake', 'shakeEnabled'],
            ['fx-toggle-swirl', 'swirlEnabled'],
            ['fx-toggle-flash', 'hitFlashEnabled'],
            ['fx-toggle-swipe', 'swipeEnabled'],
            ['fx-toggle-shock', 'shockwavesEnabled'],
            ['fx-toggle-anime', 'animeImpactEnabled'],
            ['fx-toggle-bolt', 'lightningOnHit']
        ].forEach(([id, key]) => {
            document.getElementById(id)?.addEventListener('click', () => { fx[key] = !fx[key]; applyAndSave(); });
        });
        document.getElementById('fx-swipe-pal')?.addEventListener('change', (e) => { fx.swipePalette = e.target.value; applyAndSave(); });

        const sliderDefs = [
            ['sl-fx-contrast', 'val-fx-contrast', 'cinemaContrast', v => `${v.toFixed(2)}x`],
            ['sl-fx-grain', 'val-fx-grain', 'cinemaGrain', v => `${Math.round(v * 100)}%`],
            ['sl-fx-trail', 'val-fx-trail', 'trailIntensity', v => `${Math.round(v * 100)}%`],
            ['sl-fx-spark', 'val-fx-spark', 'sparkIntensity', v => `${Math.round(v * 100)}%`],
            ['sl-fx-hitstop', 'val-fx-hitstop', 'hitStopMs', v => `${Math.round(v)} ms`],
            ['sl-fx-shake', 'val-fx-shake', 'shakeScale', v => `${v.toFixed(2)}x`]
        ];
        const syncSliders = () => {
            sliderDefs.forEach(([sid, vid, key, fmt]) => {
                const sl = document.getElementById(sid);
                if (sl) sl.value = String(fx[key]);
                this.hudCache?.setText(vid, fmt(fx[key]));
            });
        };
        sliderDefs.forEach(([sid, vid, key, fmt]) => {
            document.getElementById(sid)?.addEventListener('input', (e) => {
                fx[key] = parseFloat(e.target.value);
                this.hudCache?.setText(vid, fmt(fx[key]));
                applyAndSave();
            });
        });
        syncSliders();

        document.getElementById('btn-reset-fx')?.addEventListener('click', () => {
            Object.assign(fx, defaults);
            syncSliders();
            applyAndSave();
        });
        applyAndSave();
    },

    _initEnvAndWeatherControls() {
        const cfg = LabScene.envConfig;
        if (!cfg) return;
        const syncEnv = () => {
            this.setActiveGroup('.env-weather-btn', 'data-wmode', cfg.weatherMode);
            const gBtn = document.getElementById('env-toggle-grass');
            if (gBtn) { gBtn.textContent = `Grass: ${cfg.grassEnabled ? 'ON' : 'OFF'}`; gBtn.classList.toggle('active', cfg.grassEnabled); }
            const wvBtn = document.getElementById('env-toggle-windviz');
            if (wvBtn) wvBtn.classList.toggle('active', Boolean(cfg.windViz));
            const aBtn = document.getElementById('env-toggle-audio');
            if (aBtn) aBtn.classList.toggle('active', Boolean(cfg.audioEnabled));
        };
        document.querySelectorAll('.env-weather-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                cfg.weatherMode = btn.getAttribute('data-wmode') || 'clear';
                if (cfg.audioEnabled) LabScene.weatherAudio?.init?.();
                syncEnv();
            });
        });
        document.getElementById('env-toggle-grass')?.addEventListener('click', () => { cfg.grassEnabled = !cfg.grassEnabled; syncEnv(); });
        document.getElementById('env-toggle-windviz')?.addEventListener('click', () => { cfg.windViz = !cfg.windViz; syncEnv(); });
        document.getElementById('env-toggle-audio')?.addEventListener('click', () => {
            cfg.audioEnabled = !cfg.audioEnabled;
            if (cfg.audioEnabled) LabScene.weatherAudio?.init?.();
            syncEnv();
        });
        const det = () => LabScene.barrel?.trigger?.();
        document.getElementById('btn-detonate-barrel')?.addEventListener('click', det);
        document.getElementById('env-btn-blowup')?.addEventListener('click', det);
        document.getElementById('env-col-flame')?.addEventListener('input', (e) => { cfg.explosionColor = e.target.value; });
        [
            ['sl-env-wint', 'val-env-wint', 'weatherIntensity', v => v.toFixed(2)],
            ['sl-env-glen', 'val-env-glen', 'grassLength', v => `${v.toFixed(2)} m`],
            ['sl-env-wstr', 'val-env-wstr', 'windStrength', v => v.toFixed(2)],
            ['sl-env-esize', 'val-env-esize', 'explosionSize', v => `${v.toFixed(2)}x`]
        ].forEach(([sid, vid, key, fmt]) => {
            document.getElementById(sid)?.addEventListener('input', (e) => {
                cfg[key] = parseFloat(e.target.value);
                this.hudCache?.setText(vid, fmt(cfg[key]));
            });
        });
        syncEnv();
    },

    _initUpdate5Controls() {
        const cfg = LabScene.u5Config;
        if (!cfg) return;
        const syncU5 = () => {
            this.setActiveGroup('.u5-target-btn', 'data-u5target', cfg.target);
            const setBtn = (id, label, on) => {
                const el = document.getElementById(id);
                if (!el) return;
                el.textContent = label;
                el.classList.toggle('active', Boolean(on));
            };
            setBtn('u5-toggle-hitboxes', `Hitboxes: ${cfg.hitboxes ? 'ON' : 'OFF'}`, cfg.hitboxes);
            setBtn('u5-toggle-impact2f', `2F Impact: ${cfg.impactFrame ? 'ON' : 'OFF'}`, cfg.impactFrame);
            setBtn('u5-toggle-mercy', `Mercy i-Frames: ${cfg.mercyFrames ? 'ON' : 'OFF'}`, cfg.mercyFrames);
            setBtn('u5-toggle-lowhp', `Low-HP Vignette: ${cfg.lowHealth ? 'ON' : 'OFF'}`, cfg.lowHealth);
            setBtn('u5-toggle-cracks', `Ore Cracks: ${cfg.cracks ? 'ON' : 'OFF'}`, cfg.cracks);
            setBtn('u5-toggle-glints', `Ore Glints: ${cfg.oreGlints ? 'ON' : 'OFF'}`, cfg.oreGlints);
            setBtn('u5-toggle-parry', `Parry Mode: ${cfg.parryMode.toUpperCase()}`, cfg.parryMode !== 'off');
        };
        document.querySelectorAll('.u5-target-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                LabRig.u5SetTarget?.(btn.getAttribute('data-u5target') || 'dummy');
                syncU5();
            });
        });
        [
            ['u5-toggle-hitboxes', 'hitboxes'],
            ['u5-toggle-impact2f', 'impactFrame'],
            ['u5-toggle-mercy', 'mercyFrames'],
            ['u5-toggle-lowhp', 'lowHealth'],
            ['u5-toggle-cracks', 'cracks'],
            ['u5-toggle-glints', 'oreGlints']
        ].forEach(([id, key]) => {
            document.getElementById(id)?.addEventListener('click', () => {
                cfg[key] = !cfg[key];
                if (LabRig.u5State?.nodeMesh && typeof GatheringAndHitboxVfx !== 'undefined') {
                    const ns = LabRig.u5State.nodeState;
                    GatheringAndHitboxVfx.syncGatherableNodeVisuals(LabRig.u5State.nodeMesh, ns ? ns.hp / ns.maxHp : 1, {
                        cracks: cfg.cracks, oreGlints: cfg.oreGlints
                    });
                }
                syncU5();
            });
        });
        document.getElementById('u5-toggle-parry')?.addEventListener('click', () => {
            cfg.parryMode = cfg.parryMode === 'off' ? 'auto-perfect' : 'off';
            syncU5();
        });
        document.getElementById('u5-btn-reset-target')?.addEventListener('click', () => {
            LabRig.u5State.heroHp = 100;
            LabRig.u5SetTarget?.(cfg.target);
            syncU5();
        });
        [
            ['u5-boss-p2', 'phase2'],
            ['u5-boss-beam', 'beam'],
            ['u5-boss-minions', 'minions'],
            ['u5-boss-desp', 'desperation'],
            ['u5-boss-mercy', 'mercy'],
            ['u5-boss-kill', 'kill']
        ].forEach(([id, act]) => {
            document.getElementById(id)?.addEventListener('click', () => {
                LabRig.u5TriggerBossAction?.(act);
                syncU5();
            });
        });
        this._initBossStudioControls(syncU5);
        this._initMovementStudioControls();
        this._initSpeedSenseControls();
        this._initPlacementStudioControls();
        this._initDialogueStudioControls();
        this._initCampgroundControls();
        this._initTraversalUpgradeControls();
        syncU5();
    },

    _initBossStudioControls(syncU5) {
        const cfg = LabScene.u5Config;
        if (!cfg) return;
        const cellsEl = document.getElementById('u5-iframe-cells');
        if (cellsEl && cellsEl.children && !cellsEl.children.length) {
            for (let i = 0; i < 12; i++) {
                const c = document.createElement('div');
                if (c.style) c.style.cssText = 'height:6px;border-radius:3px;background:#1e293b;';
                cellsEl.appendChild?.(c);
            }
        }
        const renderStrip = () => {
            const strip = document.getElementById('u5-pattern-strip');
            if (!strip) return;
            strip.innerHTML = '';
            const bs = LabRig.u5State?.bossState;
            const activeIdx = bs ? ((bs.patternIndex - 1 + cfg.pattern.length) % Math.max(1, cfg.pattern.length)) : -1;
            cfg.pattern.forEach((m, idx) => {
                const sp = document.createElement('span');
                const isCur = bs && bs.aiState !== 'IDLE' && idx === activeIdx;
                if (sp.style) {
                    sp.style.cssText = isCur
                        ? 'padding:1px 6px;border-radius:4px;background:#f97316;color:#020617;font-size:9px;font-weight:800;'
                        : 'padding:1px 6px;border-radius:4px;background:#1e293b;color:#cbd5e1;font-size:9px;font-weight:700;border:1px solid #334155;';
                }
                sp.textContent = m;
                strip.appendChild?.(sp);
            });
        };
        LabRig.u5RenderPatternStrip = renderStrip;
        const syncBossUI = () => {
            const setB = (id, txt, on) => {
                const e = document.getElementById(id);
                if (e) { e.textContent = txt; e.classList?.toggle?.('active', Boolean(on)); }
            };
            setB('u5-toggle-telegraphs', `Telegraphs: ${cfg.showTelegraphs ? 'ON' : 'OFF'}`, cfg.showTelegraphs);
            setB('u5-toggle-bossai', `Boss AI: ${cfg.aiActive ? 'ON' : 'OFF'}`, cfg.aiActive);
            setB('u5-toggle-lujuice', `Level-Up Juice: ${cfg.levelUpJuice ? 'ON' : 'OFF'}`, cfg.levelUpJuice);
            renderStrip();
        };
        const applyPreset = (key) => {
            const p = typeof GatheringAndHitboxEngine !== 'undefined' ? GatheringAndHitboxEngine.BOSS_FAIRNESS_PRESETS[key] : null;
            if (!p) return;
            cfg.windupTime = p.windupTime; cfg.punishTime = p.punishTime; cfg.hitboxScale = p.hitboxScale; cfg.showTelegraphs = p.showTelegraphs;
            const sw = document.getElementById('u5-sl-windup'); if (sw) sw.value = String(p.windupTime);
            const sp = document.getElementById('u5-sl-punish'); if (sp) sp.value = String(p.punishTime);
            const sh = document.getElementById('u5-sl-hitbox'); if (sh) sh.value = String(p.hitboxScale);
            this.hudCache?.setText('u5-val-windup', `${p.windupTime.toFixed(2)}s`);
            this.hudCache?.setText('u5-val-punish', `${p.punishTime.toFixed(2)}s`);
            this.hudCache?.setText('u5-val-hitbox', `${Math.round(p.hitboxScale * 100)}%`);
            LabRig.u5ShowCallout?.(`PRESET: ${p.label.toUpperCase()}`, 'rgba(154,52,18,0.92)');
            syncBossUI();
        };
        document.getElementById('u5-preset-fair')?.addEventListener('click', () => applyPreset('fair'));
        document.getElementById('u5-preset-rude')?.addEventListener('click', () => applyPreset('rude'));
        document.getElementById('u5-preset-chaos')?.addEventListener('click', () => applyPreset('chaos'));
        document.querySelectorAll('.u5-add-move').forEach(b => b.addEventListener('click', () => {
            if (cfg.pattern.length < 8) { cfg.pattern.push(b.getAttribute('data-move')); syncBossUI(); }
        }));
        document.getElementById('u5-clear-pattern')?.addEventListener('click', () => { cfg.pattern = []; syncBossUI(); });
        document.querySelectorAll('.u5-trig-move').forEach(b => b.addEventListener('click', () => {
            LabRig.u5StartBossMove?.(b.getAttribute('data-tmove'));
            syncU5(); syncBossUI();
        }));
        document.getElementById('u5-sl-windup')?.addEventListener('input', (e) => { cfg.windupTime = parseFloat(e.target.value); this.hudCache?.setText('u5-val-windup', `${cfg.windupTime.toFixed(2)}s`); });
        document.getElementById('u5-sl-punish')?.addEventListener('input', (e) => { cfg.punishTime = parseFloat(e.target.value); this.hudCache?.setText('u5-val-punish', `${cfg.punishTime.toFixed(2)}s`); });
        document.getElementById('u5-sl-hitbox')?.addEventListener('input', (e) => { cfg.hitboxScale = parseFloat(e.target.value); this.hudCache?.setText('u5-val-hitbox', `${Math.round(cfg.hitboxScale * 100)}%`); });
        document.getElementById('u5-sl-crit')?.addEventListener('input', (e) => { cfg.coreCritDmg = parseInt(e.target.value, 10); this.hudCache?.setText('u5-val-crit', String(cfg.coreCritDmg)); });
        document.getElementById('u5-toggle-telegraphs')?.addEventListener('click', () => { cfg.showTelegraphs = !cfg.showTelegraphs; syncBossUI(); });
        document.getElementById('u5-toggle-bossai')?.addEventListener('click', () => { cfg.aiActive = !cfg.aiActive; syncBossUI(); });
        document.getElementById('u5-toggle-lujuice')?.addEventListener('click', () => { cfg.levelUpJuice = !cfg.levelUpJuice; syncBossUI(); });
        document.getElementById('u5-btn-test-levelup')?.addEventListener('click', () => {
            const lu = LabRig.u5State?.levelUp;
            const need = lu ? Math.max(25, lu.xpToNext - lu.xp + 10) : 110;
            LabRig.u5GrantXP?.(need);
        });
        syncBossUI();
    },

    _initMovementStudioControls() {
        const cfg = LabScene.mvrConfig;
        if (!cfg) return;
        const jBtn = document.getElementById('btn-jump-feel');
        if (jBtn) {
            jBtn.addEventListener('pointerdown', () => LabRig.triggerMovementJump?.(true));
            jBtn.addEventListener('pointerup', () => LabRig.triggerMovementJump?.(false));
            jBtn.addEventListener('pointerleave', () => LabRig.triggerMovementJump?.(false));
        }
        const syncMvr = () => {
            const setB = (id, lbl, on) => {
                const e = document.getElementById(id);
                if (e) { e.textContent = lbl; e.classList?.toggle?.('active', Boolean(on)); }
            };
            setB('mvr-toggle-squash', `Squash: ${cfg.squashEnabled ? 'ON' : 'OFF'}`, cfg.squashEnabled);
            setB('mvr-toggle-variable', `Var Jump: ${cfg.variableJump ? 'ON' : 'OFF'}`, cfg.variableJump);
            setB('mvr-toggle-hang', `Hang Time: ${cfg.hangTimeEnabled ? 'ON' : 'OFF'}`, cfg.hangTimeEnabled);
            setB('mvr-toggle-double', `Double Jump: ${cfg.doubleJumpEnabled ? 'ON' : 'OFF'}`, cfg.doubleJumpEnabled);
            setB('mvr-toggle-coyote', `Coyote ${cfg.coyoteFrames || 0}f: ${cfg.coyoteEnabled ? 'ON' : 'OFF'}`, cfg.coyoteEnabled);
            setB('mvr-toggle-buffer', `Buffer ${cfg.bufferFrames || 0}f: ${cfg.bufferEnabled ? 'ON' : 'OFF'}`, cfg.bufferEnabled);
            setB('mvr-toggle-trails', `Ghost Trail: ${cfg.trails ? 'ON' : 'OFF'}`, cfg.trails);
            setB('mvr-toggle-arc', `Arc Guide: ${cfg.arc ? 'ON' : 'OFF'}`, cfg.arc);
            setB('mvr-toggle-ik', `Foot IK: ${cfg.footIkEnabled !== false ? 'ON' : 'OFF'}`, cfg.footIkEnabled !== false);
            const sj = document.getElementById('mvr-sl-jpow'); if (sj) sj.value = String(cfg.jumpPower);
            const sc = document.getElementById('mvr-sl-jcut'); if (sc) sc.value = String(cfg.jumpCut);
            const sa = document.getElementById('mvr-sl-apex'); if (sa) sa.value = String(cfg.apexGravMult);
            const sf = document.getElementById('mvr-sl-fall'); if (sf) sf.value = String(cfg.fallGravMult);
            this.hudCache?.setText('mvr-val-jpow', Number(cfg.jumpPower).toFixed(1));
            this.hudCache?.setText('mvr-val-jcut', `${Number(cfg.jumpCut).toFixed(2)}x`);
            this.hudCache?.setText('mvr-val-apex', `${Number(cfg.apexGravMult).toFixed(2)}x`);
            this.hudCache?.setText('mvr-val-fall', `${Number(cfg.fallGravMult).toFixed(2)}x`);
        };
        document.querySelectorAll('.mvr-jpreset-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.getAttribute('data-jpreset');
                const p = typeof JumpPhysicsEngine !== 'undefined' ? JumpPhysicsEngine.PRESETS[key] : null;
                if (!p) return;
                Object.assign(cfg, p);
                this.setActiveGroup('.mvr-jpreset-btn', 'data-jpreset', key);
                LabRig.u5ShowCallout?.(`JUMP PRESET: ${key.toUpperCase()}`, 'rgba(13,148,136,0.92)');
                syncMvr();
            });
        });
        [
            ['mvr-toggle-squash', 'squashEnabled'],
            ['mvr-toggle-variable', 'variableJump'],
            ['mvr-toggle-hang', 'hangTimeEnabled'],
            ['mvr-toggle-double', 'doubleJumpEnabled'],
            ['mvr-toggle-coyote', 'coyoteEnabled'],
            ['mvr-toggle-buffer', 'bufferEnabled'],
            ['mvr-toggle-trails', 'trails'],
            ['mvr-toggle-arc', 'arc'],
            ['mvr-toggle-ik', 'footIkEnabled']
        ].forEach(([id, key]) => {
            document.getElementById(id)?.addEventListener('click', () => {
                cfg[key] = !cfg[key];
                syncMvr();
            });
        });
        document.getElementById('mvr-sl-jpow')?.addEventListener('input', (e) => { cfg.jumpPower = parseFloat(e.target.value); syncMvr(); });
        document.getElementById('mvr-sl-jcut')?.addEventListener('input', (e) => { cfg.jumpCut = parseFloat(e.target.value); syncMvr(); });
        document.getElementById('mvr-sl-apex')?.addEventListener('input', (e) => { cfg.apexGravMult = parseFloat(e.target.value); syncMvr(); });
        document.getElementById('mvr-sl-fall')?.addEventListener('input', (e) => { cfg.fallGravMult = parseFloat(e.target.value); syncMvr(); });
        document.getElementById('mvr-btn-export')?.addEventListener('click', () => {
            const payload = JSON.stringify(cfg, null, 2);
            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) navigator.clipboard.writeText(payload).catch(() => {});
            LabRig.u5ShowCallout?.('📋 MOVEMENT JSON EXPORTED!', 'rgba(13,148,136,0.94)');
        });
        syncMvr();
    },

    _initSpeedSenseControls() {
        const scfg = LabScene.speedConfig;
        if (!scfg) return;
        const syncSpd = () => {
            const setB = (id, txt, on) => {
                const e = document.getElementById(id);
                if (e) { e.textContent = txt; e.classList?.toggle?.('active', Boolean(on)); }
            };
            setB('spd-toggle-fov', `1. Widen FOV: ${scfg.fov ? 'ON' : 'OFF'}`, scfg.fov);
            setB('spd-toggle-lines', `2. Speed Lines: ${scfg.lines ? 'ON' : 'OFF'}`, scfg.lines);
            setB('spd-toggle-lag', `3. Cam Lag: ${scfg.lag ? 'ON' : 'OFF'}`, scfg.lag);
            setB('spd-toggle-props', `4. Wagon Pass: ${scfg.props ? 'ON' : 'OFF'}`, scfg.props);
            setB('spd-toggle-sound', `5. Wind Audio: ${scfg.sound ? 'ON' : 'OFF'}`, scfg.sound);
            this.hudCache?.setText('spd-val-buff', `${Number(scfg.buffMult || 1).toFixed(2)}x`);
        };
        document.getElementById('spd-before')?.addEventListener('click', () => {
            scfg.fov = scfg.lines = scfg.lag = scfg.props = scfg.sound = false;
            syncSpd();
        });
        document.getElementById('spd-after')?.addEventListener('click', () => {
            scfg.fov = scfg.lines = scfg.lag = scfg.props = scfg.sound = true;
            syncSpd();
        });
        [
            ['spd-toggle-fov', 'fov'],
            ['spd-toggle-lines', 'lines'],
            ['spd-toggle-lag', 'lag'],
            ['spd-toggle-props', 'props'],
            ['spd-toggle-sound', 'sound']
        ].forEach(([id, key]) => {
            document.getElementById(id)?.addEventListener('click', () => { scfg[key] = !scfg[key]; syncSpd(); });
        });
        document.getElementById('spd-sl-buff')?.addEventListener('input', (e) => {
            scfg.buffMult = parseFloat(e.target.value);
            if (LabRig.ctrl?.state) LabRig.ctrl.state.targetSpeed = 1.53 * scfg.buffMult;
            syncSpd();
        });
        document.getElementById('spd-spawn-wagon')?.addEventListener('click', () => {
            if (LabScene.runeWagonMesh) {
                LabScene.runeWagonMesh.visible = !LabScene.runeWagonMesh.visible;
                if (LabScene.runeWagonState) LabScene.runeWagonState.x = -12;
                LabRig.u5ShowCallout?.(LabScene.runeWagonMesh.visible ? '🚚 RUNE WAGON ACTIVE!' : 'RUNE WAGON HIDDEN', 'rgba(14,116,144,0.92)');
            }
        });
        syncSpd();
    },

    _initPlacementStudioControls() {
        const pcfg = LabScene.placementCfg;
        if (!pcfg) return;
        const syncPlc = () => {
            const setB = (id, txt, on) => {
                const e = document.getElementById(id);
                if (e) { e.textContent = txt; e.classList?.toggle?.('active', Boolean(on)); }
            };
            setB('plc-toggle-build', `Build Mode: ${pcfg.enabled ? 'ON' : 'OFF'}`, pcfg.enabled);
            const cnt = Object.values(pcfg.steps).filter(Boolean).length;
            const cBtn = document.getElementById('plc-toggle-compare');
            if (cBtn) cBtn.textContent = cnt === 5 ? 'Juice: FULL (5/5)' : (cnt === 0 ? 'Juice: RAW (0/5)' : `Juice: ${cnt}/5`);
            setB('plc-step-ghost', `1. Ghost: ${pcfg.steps.ghost ? 'ON' : 'OFF'}`, pcfg.steps.ghost);
            setB('plc-step-drop', `2. Drop: ${pcfg.steps.drop ? 'ON' : 'OFF'}`, pcfg.steps.drop);
            setB('plc-step-dust', `3. Dust: ${pcfg.steps.dust ? 'ON' : 'OFF'}`, pcfg.steps.dust);
            setB('plc-step-sound', `4. Sound: ${pcfg.steps.sound ? 'ON' : 'OFF'}`, pcfg.steps.sound);
            setB('plc-step-neighbors', `5. Neighbors (Paths/Cables): ${pcfg.steps.neighbors ? 'ON' : 'OFF'}`, pcfg.steps.neighbors);
            this.setActiveGroup('.plc-type-btn', 'data-ptype', pcfg.selectedType);
            LabRig.syncPlacementHud?.();
        };
        document.getElementById('plc-toggle-build')?.addEventListener('click', () => { pcfg.enabled = !pcfg.enabled; syncPlc(); });
        document.getElementById('plc-toggle-compare')?.addEventListener('click', () => {
            const next = !Object.values(pcfg.steps).some(Boolean);
            Object.keys(pcfg.steps).forEach(k => { pcfg.steps[k] = next; });
            syncPlc();
        });
        [
            ['plc-step-ghost', 'ghost'],
            ['plc-step-drop', 'drop'],
            ['plc-step-dust', 'dust'],
            ['plc-step-sound', 'sound'],
            ['plc-step-neighbors', 'neighbors']
        ].forEach(([id, key]) => {
            document.getElementById(id)?.addEventListener('click', () => { pcfg.steps[key] = !pcfg.steps[key]; syncPlc(); });
        });
        document.querySelectorAll('.plc-type-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                pcfg.selectedType = btn.getAttribute('data-ptype') || 'shack';
                pcfg.enabled = true;
                LabRig.rebuildPlacementGhost?.();
                syncPlc();
            });
        });
        document.getElementById('plc-btn-place')?.addEventListener('click', () => { LabRig.placeOutpostAhead?.(); });
        document.getElementById('plc-btn-rot')?.addEventListener('click', () => { pcfg.rotation += Math.PI / 4; });
        document.getElementById('plc-btn-undo')?.addEventListener('click', () => { LabRig.undoOutpostStructure?.(); });
        document.getElementById('plc-btn-export')?.addEventListener('click', () => {
            if (typeof ProceduralPlacementEngine !== 'undefined' && LabScene.outpostState) {
                const json = ProceduralPlacementEngine.exportOutpostJson(LabScene.outpostState);
                if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) navigator.clipboard.writeText(json).catch(() => {});
                LabRig.u5ShowCallout?.('📋 OUTPOST JSON EXPORTED!', 'rgba(161,98,7,0.94)');
            }
        });
        syncPlc();
    },

    _initDialogueStudioControls() {
        if (typeof DialogueJuiceEngine === 'undefined') return;
        const presets = [
            { name: 'Shopkeeper', role: 'MERCHANT', line: '[happy]Welcome back, {wave}seeker!{/wave}\n[thinking]...Hold on.[pause]\n[angry]Who ate my {shake}{red}RUNE CAKE?!{/red}{/shake}' },
            { name: 'Huntsman', role: 'GUARD', line: '[neutral]Stay on the chained road.[pause]\n[angry]The {shake}{red}PALE SOVEREIGN{/red}{/shake} watches the mist.' },
            { name: 'Archivist', role: 'SPECIALIST', line: '[thinking]Scanning 12,000 AF ledgers...[pause]\n[surprised]Wait—{gold}{wave}6,000 years{/wave}{/gold} are missing!' }
        ];
        let pIdx = 0;
        const steps = { typewriter: true, pauses: true, sound: true, effects: true, speaker: true };
        let session = 0;
        const playLabLine = async () => {
            const box = document.getElementById('dlg-preview-box');
            const badge = document.getElementById('dlg-mood-badge');
            if (!box) return;
            const p = presets[pIdx];
            const mySess = ++session;
            const tokens = DialogueJuiceEngine.parseDialogueScript(p.line, 220);
            box.innerHTML = '';
            const map = new Map();
            tokens.forEach((t, idx) => {
                if (t.type === 'newline') { box.appendChild(document.createElement('br')); return; }
                if (t.type !== 'char') return;
                const sp = document.createElement('span');
                sp.textContent = t.char;
                if (sp.style) {
                    sp.style.opacity = steps.typewriter ? '0' : '1';
                    if (steps.effects && t.color && DialogueJuiceEngine.TEXT_COLORS[t.color]) sp.style.color = DialogueJuiceEngine.TEXT_COLORS[t.color];
                }
                box.appendChild(sp); map.set(idx, sp);
            });
            const prof = DialogueJuiceEngine.getVoiceProfile(p.role);
            let mood = 'neutral';
            for (let i = 0; i < tokens.length; i++) {
                if (mySess !== session) return;
                const t = tokens[i];
                if (t.type === 'emotion') { mood = steps.speaker ? t.value : 'neutral'; if (badge) badge.textContent = mood; continue; }
                if (t.type === 'pause') { if (steps.typewriter && steps.pauses) await new Promise(r => setTimeout(r, t.duration)); continue; }
                if (t.type !== 'char') continue;
                const sp = map.get(i); if (sp?.style) sp.style.opacity = '1';
                if (steps.typewriter && steps.sound && t.char !== ' ' && !/[.,!?;:]/.test(t.char)) {
                    const bp = DialogueJuiceEngine.computeVoiceBlipParams(mood, t.char.charCodeAt(0), prof, Math.random());
                    LabRig.u5PlayTone?.('statTick');
                    if (bp.freq > 350 && LabRig.shakeIntensity !== undefined) LabRig.shakeIntensity = Math.max(LabRig.shakeIntensity, 0.01);
                }
                const d = DialogueJuiceEngine.computeCharDelay(t.char, tokens[i + 1]?.char, steps, 28, 220);
                if (d > 0) await new Promise(r => setTimeout(r, d));
            }
        };
        const syncDlg = () => {
            const setB = (id, txt, on) => { const e = document.getElementById(id); if (e) { e.textContent = txt; e.classList?.toggle?.('active', Boolean(on)); } };
            const pBtn = document.getElementById('dlg-preset-btn'); if (pBtn) pBtn.textContent = `Preset: ${presets[pIdx].name}`;
            setB('dlg-step-tw', `1. Type: ${steps.typewriter ? 'ON' : 'OFF'}`, steps.typewriter);
            setB('dlg-step-pz', `2. Pause: ${steps.pauses ? 'ON' : 'OFF'}`, steps.pauses);
            setB('dlg-step-sn', `3. Sound: ${steps.sound ? 'ON' : 'OFF'}`, steps.sound);
            setB('dlg-step-fx', `4. FX: ${steps.effects ? 'ON' : 'OFF'}`, steps.effects);
            setB('dlg-step-sp', `5. Speaker Mood: ${steps.speaker ? 'ON' : 'OFF'}`, steps.speaker);
        };
        document.getElementById('dlg-play-btn')?.addEventListener('click', playLabLine);
        document.getElementById('dlg-preset-btn')?.addEventListener('click', () => { pIdx = (pIdx + 1) % presets.length; syncDlg(); playLabLine(); });
        [['dlg-step-tw', 'typewriter'], ['dlg-step-pz', 'pauses'], ['dlg-step-sn', 'sound'], ['dlg-step-fx', 'effects'], ['dlg-step-sp', 'speaker']].forEach(([id, k]) => {
            document.getElementById(id)?.addEventListener('click', () => { steps[k] = !steps[k]; syncDlg(); playLabLine(); });
        });
        syncDlg();
        if (typeof document.getElementById('dlg-preview-box')?.getBoundingClientRect === 'function') playLabLine();
    },

    _initCampgroundControls() {
        const es = LabScene.earthSys, fs = LabScene.campfireSys, ws = LabScene.waterSys;
        const syncCg = () => {
            const setB = (sel, attr, map) => {
                document.querySelectorAll(sel).forEach(b => {
                    const k = b.getAttribute(attr);
                    const on = Boolean(map?.[k]);
                    b.classList?.toggle?.('active', on);
                    const base = b.textContent.split(':')[0];
                    b.textContent = `${base}: ${on ? 'ON' : 'OFF'}`;
                });
            };
            if (es) setB('.cg-estep', 'data-es', es.steps);
            if (fs) {
                setB('.cg-fstep', 'data-fs', fs.steps);
                const ft = document.getElementById('cg-fire-toggle');
                if (ft) { ft.textContent = fs.fireState.lit ? 'Fire: LIT' : 'Fire: OUT'; ft.classList?.toggle?.('active', fs.fireState.lit); }
            }
            if (ws) setB('.cg-wstep', 'data-ws', ws.steps);
        };
        document.getElementById('cg-cast-earth')?.addEventListener('click', () => LabRig.castEarthSpell?.());
        document.getElementById('cg-earth-lv1')?.addEventListener('click', () => { es?.setLevel(1); syncCg(); LabRig.castEarthSpell?.(); });
        document.getElementById('cg-earth-lv9')?.addEventListener('click', () => { es?.setLevel(9); syncCg(); LabRig.castEarthSpell?.(); });
        document.getElementById('cg-earth-lv10')?.addEventListener('click', () => { es?.setLevel(10); syncCg(); LabRig.castEarthSpell?.(); });
        document.getElementById('cg-earth-clear')?.addEventListener('click', () => es?.clearRubble());
        document.getElementById('cg-toss-log')?.addEventListener('click', () => fs?.tossLog(LabRig.ctrl?.state?.pos));
        document.getElementById('cg-fire-toggle')?.addEventListener('click', () => { fs?.toggleLit(); syncCg(); });
        document.getElementById('cg-fire-cone')?.addEventListener('click', () => { fs?.setLevel(0); syncCg(); });
        document.getElementById('cg-fire-all')?.addEventListener('click', () => { fs?.setLevel(5); syncCg(); });
        document.getElementById('cg-water-jump')?.addEventListener('click', () => LabRig.triggerWaterDockDemo?.());
        document.getElementById('cg-water-raw')?.addEventListener('click', () => { ws?.setLevel(0); syncCg(); });
        document.getElementById('cg-water-all')?.addEventListener('click', () => { ws?.setLevel(5); syncCg(); });
        document.querySelectorAll('.cg-estep').forEach(b => b.addEventListener('click', () => { const k = b.getAttribute('data-es'); if (es && k) { es.steps[k] = !es.steps[k]; syncCg(); } }));
        document.querySelectorAll('.cg-fstep').forEach(b => b.addEventListener('click', () => { const k = b.getAttribute('data-fs'); if (fs && k) { fs.steps[k] = !fs.steps[k]; syncCg(); } }));
        document.querySelectorAll('.cg-wstep').forEach(b => b.addEventListener('click', () => { const k = b.getAttribute('data-ws'); if (ws && k) { ws.steps[k] = !ws.steps[k]; syncCg(); } }));
        syncCg();
    },

    _initTraversalUpgradeControls() {
        const ctrl = LabRig.ctrl, tf = LabRig.traversalFx;
        if (!ctrl) return;
        const syncTrav = () => {
            const st = ctrl.state;
            this.setActiveGroup('.trav-curve-btn', 'data-curve', st.curveMode || 'spline');
            this.setActiveGroup('.trav-preset-btn', 'data-tpreset', st.traversalPreset || 'heroSprint');
            const setS = (id, vId, val) => { const s = document.getElementById(id), v = document.getElementById(vId); if (s) s.value = val; if (v) v.textContent = Number(val).toFixed(2); };
            setS('trav-sl-bounce', 'trav-val-bounce', st.bounceScale ?? 1.0);
            setS('trav-sl-swing', 'trav-val-swing', st.swingScale ?? 1.0);
            setS('trav-sl-kick', 'trav-val-kick', st.kickScale ?? 1.0);
            setS('trav-sl-smear', 'trav-val-smear', st.smearIntensity ?? 1.0);
            const setB = (id, lbl, on) => { const e = document.getElementById(id); if (e) { e.textContent = `${lbl}: ${on ? 'ON' : 'OFF'}`; e.classList?.toggle?.('active', Boolean(on)); } };
            setB('trav-ov-smears', 'Smears', st.smearsEnabled);
            if (tf) {
                setB('trav-ov-pelvis', 'Pelvis ∞', tf.pelvisTrail);
                setB('trav-ov-foot', 'Foot Arcs', tf.footTrails);
                setB('trav-ov-hand', 'Hand Arcs', tf.handTrails);
                setB('trav-ov-bars', 'Counter Bars', tf.counterBars);
                setB('trav-ov-onion', '3D Onion', tf.onionSkin);
            }
        };
        document.querySelectorAll('.trav-curve-btn').forEach(b => b.addEventListener('click', () => { ctrl.setTraversalConfig({ curveMode: b.getAttribute('data-curve') }); syncTrav(); }));
        document.querySelectorAll('.trav-preset-btn').forEach(b => b.addEventListener('click', () => { ctrl.setTraversalPreset(b.getAttribute('data-tpreset')); LabRig.clearTraversalOverlays?.(); syncTrav(); }));
        document.getElementById('trav-sl-bounce')?.addEventListener('input', e => { ctrl.setTraversalConfig({ bounceScale: parseFloat(e.target.value) }); syncTrav(); });
        document.getElementById('trav-sl-swing')?.addEventListener('input', e => { ctrl.setTraversalConfig({ swingScale: parseFloat(e.target.value) }); syncTrav(); });
        document.getElementById('trav-sl-kick')?.addEventListener('input', e => { ctrl.setTraversalConfig({ kickScale: parseFloat(e.target.value) }); syncTrav(); });
        document.getElementById('trav-sl-smear')?.addEventListener('input', e => { ctrl.setTraversalConfig({ smearIntensity: parseFloat(e.target.value) }); syncTrav(); });
        document.getElementById('trav-ov-smears')?.addEventListener('click', () => { ctrl.setTraversalConfig({ smearsEnabled: !ctrl.state.smearsEnabled }); syncTrav(); });
        [['trav-ov-pelvis', 'pelvisTrail'], ['trav-ov-foot', 'footTrails'], ['trav-ov-hand', 'handTrails'], ['trav-ov-bars', 'counterBars'], ['trav-ov-onion', 'onionSkin']].forEach(([id, k]) => {
            document.getElementById(id)?.addEventListener('click', () => { if (tf) { tf[k] = !tf[k]; LabRig.clearTraversalOverlays?.(); syncTrav(); } });
        });
        syncTrav();
    },

    _initHuntsmanSwarmControls() {
        const ctrl = LabRig.ctrl;
        if (!ctrl) return;
        const syncHm = () => {
            const hs = ctrl.huntsmanRig?.state;
            if (!hs) return;
            this.setActiveGroup('.hm-surf-btn', 'data-hsurf', hs.surfaceMode);
            this.setActiveGroup('.hm-pal-btn', 'data-hpal', hs.palette);
            const cb = document.getElementById('hm-core-btn');
            if (cb) { cb.textContent = hs.showCoreSkel ? 'Core: ON' : 'Core: OFF'; cb.classList?.toggle?.('active', hs.showCoreSkel); }
            const sb = document.getElementById('hm-btn-sprint');
            if (sb) {
                const wr = hs.wraithOnRun !== false;
                sb.textContent = wr ? '🏃 Run: Wraith' : '🏃 Run: Biped';
                sb.classList?.toggle?.('active', wr);
                sb.classList?.toggle?.('emerald', !wr);
            }
            this.hudCache?.setText('hm-val-morph', `${Math.round((hs.wraithMorph || 0) * 100)}%`);
        };
        document.querySelectorAll('.hm-surf-btn').forEach(b => b.addEventListener('click', () => {
            ctrl.setHuntsmanSurfaceMode?.(b.getAttribute('data-hsurf'));
            syncHm();
        }));
        document.querySelectorAll('.hm-pal-btn').forEach(b => b.addEventListener('click', () => {
            ctrl.setHuntsmanPalette?.(b.getAttribute('data-hpal'));
            syncHm();
        }));
        document.getElementById('hm-core-btn')?.addEventListener('click', () => {
            const cur = Boolean(ctrl.huntsmanRig?.state?.showCoreSkel);
            ctrl.setHuntsmanCoreSkel?.(!cur);
            syncHm();
        });
        document.getElementById('hm-btn-spin')?.addEventListener('click', () => ctrl.triggerHuntsmanSpinJump?.());
        document.getElementById('hm-btn-wraith')?.addEventListener('click', () => ctrl.triggerHuntsmanWraithSprint?.(2.4, true));
        document.getElementById('hm-btn-slam')?.addEventListener('click', () => ctrl.triggerHuntsmanSlam?.());
        document.getElementById('hm-btn-sprint')?.addEventListener('click', () => {
            const cur = ctrl.huntsmanRig?.state?.wraithOnRun !== false;
            ctrl.setHuntsmanWraithOnRun?.(!cur);
            syncHm();
        });
        document.getElementById('hm-sl-morph')?.addEventListener('input', e => {
            ctrl.setHuntsmanWraithMorph?.(parseFloat(e.target.value));
            syncHm();
        });
        document.getElementById('hm-btn-maple-mode')?.addEventListener('click', () => {
            const archSel = document.getElementById('archetype-select');
            if (archSel) archSel.value = 'huntsman';
            ctrl.setArchetype?.('huntsman');
            ctrl.setHuntsmanSurfaceMode?.('leaves');
            ctrl.setHuntsmanPalette?.('autumn');
            syncHm();
            LabRig.u5ShowCallout?.('🍁 MAPLE AUTUMN LEAFBORN ACTIVE!', 'rgba(180,83,9,0.95)');
        });
        document.querySelectorAll('.hm-maple-btn').forEach(b => b.addEventListener('click', () => {
            const abId = b.getAttribute('data-maple') || 'maple_beam';
            const st = ctrl.state;
            const origin = { x: st.pos.x, y: LabScene.sampleTerrainHeight(st.pos.x, st.pos.z), z: st.pos.z };
            if (st.archetype === 'huntsman' && ctrl.triggerHuntsmanMapleAbility) {
                ctrl.triggerHuntsmanMapleAbility(abId, { origin, yaw: st.yaw });
            } else {
                LabRig.mapleSys?.trigger?.(abId, { origin, yaw: st.yaw });
            }
            LabRig.u5ShowCallout?.(`🍁 ${abId.replace('_', ' ').toUpperCase()}!`, 'rgba(180,83,9,0.95)');
        }));
        syncHm();
    },

    _initFemaleSculptControls() {
        const ctrl = LabRig.ctrl;
        if (!ctrl || typeof FEMALE_PROPORTION_SLIDER_DEFS === 'undefined') return;
        const panel = document.getElementById('female-sculpt-panel');
        const btnStd = document.getElementById('frame-btn-standard');
        const btnFem = document.getElementById('frame-btn-female');
        const shaderSel = document.getElementById('fem-shader-select');
        const loopsBtn = document.getElementById('fem-btn-loops');
        const faceToggle = document.getElementById('fem-face-toggle');
        const faceHost = document.getElementById('female-face-sliders');
        const bodyHost = document.getElementById('female-body-sliders');
        const inputs = [];

        const mountGroup = (host, list) => {
            if (!host || !list) return;
            host.innerHTML = '';
            list.forEach((def) => {
                const row = document.createElement('div');
                const val = (ctrl.getFemaleStruct?.() || FEMALE_STRUCT_DEFAULTS)[def.k] ?? FEMALE_STRUCT_DEFAULTS[def.k];
                const hdr = document.createElement('div'); hdr.className = 'row';
                const lbl = document.createElement('span'); lbl.textContent = def.lbl;
                const valEl = document.createElement('span');
                if (valEl.style) valEl.style.cssText = 'color:#f9a8d4;font-family:monospace;';
                valEl.textContent = `${Math.round(val * 100)}%`;
                hdr.appendChild?.(lbl); hdr.appendChild?.(valEl);
                const rng = document.createElement('input');
                rng.type = 'range'; rng.min = String(def.min); rng.max = String(def.max); rng.step = String(def.step); rng.value = String(val); rng.className = 'slider';
                rng.addEventListener?.('input', () => {
                    const nv = parseFloat(rng.value);
                    ctrl.setFemaleStruct?.({ [def.k]: nv });
                    valEl.textContent = `${Math.round(nv * 100)}%`;
                });
                row.appendChild?.(hdr); row.appendChild?.(rng);
                host.appendChild?.(row);
                inputs.push({ def, rng, valEl });
            });
        };

        const syncFrameUI = () => {
            const isFem = ctrl.getBodyFrame?.() === 'female';
            btnStd?.classList?.toggle?.('active', !isFem);
            btnFem?.classList?.toggle?.('active', isFem);
            panel?.classList?.toggle?.('hidden', !isFem);
            if (isFem && inputs.length === 0) {
                mountGroup(bodyHost, FEMALE_PROPORTION_SLIDER_DEFS.body);
                mountGroup(faceHost, FEMALE_PROPORTION_SLIDER_DEFS.face);
            }
            const cur = ctrl.getFemaleStruct?.() || FEMALE_STRUCT_DEFAULTS;
            inputs.forEach(({ def, rng, valEl }) => {
                const v = cur[def.k] ?? FEMALE_STRUCT_DEFAULTS[def.k];
                if (rng) rng.value = String(v);
                if (valEl) valEl.textContent = `${Math.round(v * 100)}%`;
            });
            if (loopsBtn) {
                const on = Boolean(ctrl.rig?._femaleLoopsVisible);
                loopsBtn.textContent = on ? 'Loops: ON' : 'Loops: OFF';
                loopsBtn.classList?.toggle?.('active', on);
            }
            if (shaderSel && ctrl.rig?.femaleMaterials?.mode) {
                shaderSel.value = ctrl.rig.femaleMaterials.mode;
            }
        };

        btnStd?.addEventListener('click', () => {
            ctrl.setBodyFrame?.('standard');
            syncFrameUI();
            this.syncActionLabels?.();
            LabRig.u5ShowCallout?.('👤 STANDARD (8H) FRAME ACTIVE', 'rgba(14,116,144,0.94)');
        });
        btnFem?.addEventListener('click', () => {
            const mode = shaderSel?.value || 'carbonMode';
            ctrl.setBodyFrame?.('female', { femaleShaderMode: mode });
            syncFrameUI();
            this.syncActionLabels?.();
            LabRig.u5ShowCallout?.('♀ FEMALE SCULPTED FRAME ACTIVE (PASS 6)', 'rgba(157,23,77,0.94)');
        });
        shaderSel?.addEventListener('change', (e) => {
            ctrl.setFemaleShaderMode?.(e.target.value);
        });
        loopsBtn?.addEventListener('click', () => {
            const next = !Boolean(ctrl.rig?._femaleLoopsVisible);
            ctrl.setFemaleWireLoopsVisible?.(next);
            syncFrameUI();
        });
        faceToggle?.addEventListener('click', () => {
            const hidden = faceHost?.classList?.toggle?.('hidden');
            faceToggle.textContent = hidden ? 'Face Symmetry Landmarks (7) ▾' : 'Face Symmetry Landmarks (7) ▴';
        });
        document.getElementById('fem-btn-reset')?.addEventListener('click', () => {
            ctrl.setFemaleStruct?.({ ...FEMALE_STRUCT_DEFAULTS });
            syncFrameUI();
            LabRig.u5ShowCallout?.('↺ Female Proportions Reset to 95-pt Baseline!', 'rgba(157,23,77,0.92)');
        });
        document.getElementById('fem-btn-copy')?.addEventListener('click', () => {
            const cur = ctrl.getFemaleStruct?.();
            if (cur && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                navigator.clipboard.writeText(JSON.stringify(cur, null, 2)).catch(() => {});
            }
            LabRig.u5ShowCallout?.('📋 Copied Female Proportions JSON!', 'rgba(14,116,144,0.92)');
        });
        syncFrameUI();
    },

    _initWeavePortalControls() {
        document.getElementById('wv-btn-blue')?.addEventListener('click', () => LabRig.spawnWeavePortalInLab?.('BLUE_TAVERN'));
        document.getElementById('wv-btn-purple')?.addEventListener('click', () => LabRig.spawnWeavePortalInLab?.('PURPLE_POCKET'));
        document.getElementById('wv-btn-open-book')?.addEventListener('click', () => LabRig.toggleGrimoireOpen?.());
        document.getElementById('wv-btn-carry-book')?.addEventListener('click', () => LabRig.toggleGrimoireCarry?.());
        document.getElementById('wv-btn-toggle-tome')?.addEventListener('click', () => LabRig.toggleHasAncientTome?.());
        document.getElementById('wv-btn-clear')?.addEventListener('click', () => LabRig.clearWeavePortalsInLab?.());
        document.getElementById('wv-btn-deposit')?.addEventListener('click', () => LabRig.depositLabPocketItem?.());
        document.getElementById('wv-btn-withdraw')?.addEventListener('click', () => LabRig.withdrawLabPocketItem?.());
        LabRig.syncWeaveHud?.();
        this._initStylizedRenderingControls();
    },

    _initStylizedRenderingControls() {
        const trailOrder = ['off', 'Surface.FrozenGround', 'Surface.ScorchedAsh', 'Surface.SiphonResin', 'Surface.VoidRift'];
        const syncPs = () => {
            const on = LabScene.envConfig?.planarShadows !== false;
            const pb = document.getElementById('ps-btn-planar');
            if (pb) { pb.textContent = on ? 'Planar Shadows: ON' : 'Planar Shadows: OFF'; pb.classList?.toggle?.('active', on); }
            const dbg = Boolean(LabScene.groundEffectVfx?.isDebugGridEnabled?.());
            const db = document.getElementById('ps-btn-debug-grid');
            if (db) { db.textContent = dbg ? 'Debug Grid: ON' : 'Debug Grid: OFF'; db.classList?.toggle?.('active', dbg); }
            const tb = document.getElementById('ps-btn-trail-mode');
            const tm = LabScene.groundEffectTrailMode || 'off';
            if (tb) { tb.textContent = `Trail: ${tm === 'off' ? 'OFF' : tm.replace('Surface.', '')}`; tb.classList?.toggle?.('active', tm !== 'off'); }
            const badge = document.getElementById('ps-tel-badge');
            if (badge && LabScene.planarShadows) {
                const tel = LabScene.planarShadows.getTelemetry();
                badge.textContent = tel.enabled ? `Planar: ${tel.actorProxies}A/${tel.objectProxies}O · 0 SM` : 'Legacy ShadowMap';
            }
        };
        document.getElementById('ps-btn-planar')?.addEventListener('click', () => {
            LabScene.setPlanarShadowsEnabled?.(!(LabScene.envConfig?.planarShadows !== false));
            syncPs();
        });
        document.getElementById('ps-btn-debug-grid')?.addEventListener('click', () => {
            LabScene.groundEffectVfx?.setDebugGrid?.(!LabScene.groundEffectVfx?.isDebugGridEnabled?.());
            syncPs();
        });
        document.getElementById('ps-btn-stamp-frost')?.addEventListener('click', () => {
            const p = LabRig.ctrl?.state?.pos || { x: 0, z: 0 };
            LabScene.groundEffectSub?.applyGroundSurfaceStamp(p, 2.2, 'Surface.FrozenGround');
            syncPs();
        });
        document.getElementById('ps-btn-stamp-fire')?.addEventListener('click', () => {
            const p = LabRig.ctrl?.state?.pos || { x: 0, z: 0 };
            LabScene.groundEffectSub?.applyGroundSurfaceStamp(p, 2.2, 'Surface.ScorchedAsh');
            syncPs();
        });
        document.getElementById('ps-btn-trail-mode')?.addEventListener('click', () => {
            const idx = trailOrder.indexOf(LabScene.groundEffectTrailMode || 'off');
            LabScene.groundEffectTrailMode = trailOrder[(idx + 1) % trailOrder.length];
            syncPs();
        });
        document.getElementById('ps-btn-clear-ground')?.addEventListener('click', () => {
            LabScene.groundEffectVfx?.clear?.();
            syncPs();
        });
        const qOrder = ['auto', 'high', 'medium', 'low'];
        const syncSm = () => {
            const mode = LabScene.smQualityMode || 'auto';
            const grade = LabScene.smBudget?.gradeName || (mode === 'auto' ? 'high' : mode);
            const qb = document.getElementById('sm-btn-qual');
            if (qb) qb.textContent = `Qual: ${mode.toUpperCase()}`;
            const sb = document.getElementById('sm-qual-badge');
            if (sb) sb.textContent = `${mode.toUpperCase()} · ${grade.toUpperCase()} (${Math.round((LabScene.smBudget?.pressure || 0) * 100)}% P)`;
        };
        document.getElementById('sm-btn-qual')?.addEventListener('click', () => {
            const idx = qOrder.indexOf(LabScene.smQualityMode || 'auto');
            LabScene.smQualityMode = qOrder[(idx + 1) % qOrder.length];
            LabScene.applySmallMagicQuality?.(LabScene.smQualityMode);
            syncSm();
        });
        const aheadPos = (dist = 5.2) => {
            const p = LabRig.ctrl?.state?.pos || { x: 0, y: 0, z: 0 }, yaw = LabRig.ctrl?.state?.yaw || 0;
            return { x: p.x + Math.sin(yaw) * dist, y: p.y || 0, z: p.z + Math.cos(yaw) * dist };
        };
        document.getElementById('sm-btn-stroke')?.addEventListener('click', () => LabScene.smallMagic?.castStroke(LabRig.ctrl?.state?.pos || { x: 0, y: 0, z: 0 }, aheadPos(5.2), { crawlBody: LabRig.dummy?.group?.position }));
        document.getElementById('sm-btn-blast')?.addEventListener('click', () => LabScene.smallMagic?.castBlast(aheadPos(6.5), 0.45));
        document.getElementById('sm-btn-hole')?.addEventListener('click', () => LabScene.smallMagic?.castSingularity(aheadPos(6.5)));
        document.getElementById('sm-btn-cleave')?.addEventListener('click', () => LabScene.smallMagic?.castCleave(LabRig.ctrl?.state?.pos || { x: 0, y: 0, z: 0 }, LabRig.ctrl?.state?.yaw || 0, false));
        document.getElementById('sm-btn-shrine')?.addEventListener('click', () => LabScene.smallMagic?.castShrine(LabRig.ctrl?.state?.pos || { x: 0, y: 0, z: 0 }, 13));
        syncPs();
        syncSm();
        this._initMobRushAddonControls();
        this._initAlaskanSkyControls();
    },

    _initAlaskanSkyControls() {
        const sky = LabScene.alaskanSky;
        if (!sky || typeof document === 'undefined') return;
        const st = sky.state;
        const syncSkyUi = () => {
            const tb = document.getElementById('sky-btn-toggle');
            if (tb) { tb.textContent = st.enabled ? 'Sky: ON' : 'Sky: OFF'; tb.classList?.toggle?.('active', st.enabled); tb.classList?.toggle?.('emerald', st.enabled); }
            const pb = document.getElementById('sky-btn-play');
            if (pb) { pb.textContent = st.isPlaying ? '⏸ Pause Sky' : '▶ Time-Lapse'; pb.classList?.toggle?.('active', st.isPlaying); }
            const badge = document.getElementById('sky-kp-badge');
            const hh = Math.floor(((st.localHour % 24) + 24) % 24);
            const mm = Math.floor(((((st.localHour % 24) + 24) % 24) - hh) * 60);
            const tStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
            if (badge) badge.textContent = `Kp ${st.kpIndex.toFixed(1)} · ${tStr}`;
            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            setTxt('sky-val-time', tStr);
            setTxt('sky-val-kp', st.kpIndex.toFixed(1));
            setTxt('sky-val-bright', `${st.auroraBrightness.toFixed(2)}x`);
            setTxt('sky-val-mw', `${st.milkyWayIntensity.toFixed(2)}x`);
            setTxt('sky-val-flare', `${st.starFlareIntensity.toFixed(2)}x`);
            const setBtn = (id, lbl, on) => { const el = document.getElementById(id); if (el) { el.textContent = lbl; el.classList?.toggle?.('active', Boolean(on)); } };
            setBtn('sky-btn-con', `Constellations: ${st.showConstellations ? 'ON' : 'OFF'}`, st.showConstellations);
            setBtn('sky-btn-lbl', `Star Labels: ${st.showStarLabels ? 'ON' : 'OFF'}`, st.showStarLabels);
            setBtn('sky-btn-grid', `RA/Dec Grid: ${st.showGrid ? 'ON' : 'OFF'}`, st.showGrid);
            setBtn('sky-btn-comp', `Compass: ${st.showCompass ? 'ON' : 'OFF'}`, st.showCompass);
        };
        const drawPrev = (src) => {
            const pv = document.getElementById('sky-atlas-preview');
            const pctx = pv?.getContext?.('2d');
            if (pctx && src && typeof pctx.drawImage === 'function') {
                pctx.fillStyle = '#000'; pctx.fillRect(0, 0, pv.width, pv.height);
                pctx.drawImage(src, 0, 0, pv.width, pv.height);
            }
        };
        drawPrev(sky.getAtlasPreviewCanvas?.());
        document.getElementById('sky-btn-toggle')?.addEventListener('click', () => { sky.setEnabled(!st.enabled); syncSkyUi(); });
        document.getElementById('sky-btn-play')?.addEventListener('click', () => { st.isPlaying = !st.isPlaying; syncSkyUi(); });
        document.getElementById('sky-btn-view')?.addEventListener('click', () => {
            LabRig.camPreset = 'orbit';
            LabScene.camOrbit.yaw = Math.PI;
            LabScene.camOrbit.pitch = -0.34;
            LabScene.camOrbit.distance = 3.8;
            LabRig.u5ShowCallout?.('🌌 ALASKAN AURORA SKY VIEW', 'rgba(6,78,59,0.92)');
        });
        document.getElementById('sky-loc-select')?.addEventListener('change', (e) => {
            const loc = typeof ALASKAN_LOCATIONS !== 'undefined' ? ALASKAN_LOCATIONS[e.target.value] : null;
            if (loc) { st.locationName = loc.name; st.lat = loc.lat; st.lon = loc.lon; syncSkyUi(); }
        });
        document.getElementById('sky-pal-select')?.addEventListener('change', (e) => { st.auroraPalette = e.target.value; syncSkyUi(); });
        document.querySelectorAll('.sky-season-btn').forEach(b => b.addEventListener('click', () => {
            st.dayOfYear = parseInt(b.getAttribute('data-doy') || '355', 10);
            document.querySelectorAll('.sky-season-btn').forEach(x => x.classList?.toggle?.('active', x === b));
            syncSkyUi();
        }));
        const bindSkySl = (id, key) => document.getElementById(id)?.addEventListener('input', (e) => { st[key] = parseFloat(e.target.value); syncSkyUi(); });
        bindSkySl('sky-sl-time', 'localHour');
        bindSkySl('sky-sl-kp', 'kpIndex');
        bindSkySl('sky-sl-bright', 'auroraBrightness');
        bindSkySl('sky-sl-mw', 'milkyWayIntensity');
        bindSkySl('sky-sl-flare', 'starFlareIntensity');
        document.getElementById('sky-btn-con')?.addEventListener('click', () => { st.showConstellations = !st.showConstellations; syncSkyUi(); });
        document.getElementById('sky-btn-lbl')?.addEventListener('click', () => { st.showStarLabels = !st.showStarLabels; syncSkyUi(); });
        document.getElementById('sky-btn-grid')?.addEventListener('click', () => { st.showGrid = !st.showGrid; syncSkyUi(); });
        document.getElementById('sky-btn-comp')?.addEventListener('click', () => { st.showCompass = !st.showCompass; syncSkyUi(); });
        document.getElementById('sky-flare-mode')?.addEventListener('change', (e) => { st.starFlareMode = parseInt(e.target.value, 10) || 0; });
        document.getElementById('sky-nebula-mode')?.addEventListener('change', (e) => { sky.setNebulaMode?.(e.target.value); });
        document.getElementById('sky-sheet-input')?.addEventListener('change', (e) => {
            const f = e.target.files?.[0];
            if (f) sky.loadCustomStarSheet(f, (r) => { if (r?.ok) { drawPrev(r.image); LabRig.u5ShowCallout?.(`✨ 4×4 Sheet: ${r.name}`, 'rgba(6,78,59,0.92)'); } });
        });
        document.getElementById('sky-btn-copy')?.addEventListener('click', () => {
            const json = JSON.stringify(sky.exportJson(), null, 2);
            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) navigator.clipboard.writeText(json).catch(() => {});
            LabRig.u5ShowCallout?.('📋 Copied Skybox JSON!', 'rgba(6,78,59,0.92)');
        });
        syncSkyUi();
        this._initRomanHighwayControls();
    },

    _initRomanHighwayControls() {
        const hw = LabScene.romanHighway;
        if (!hw || typeof document === 'undefined') return;
        const st = hw.state;
        const syncHwUi = () => {
            const tb = document.getElementById('hw-btn-toggle');
            if (tb) { tb.textContent = st.enabled ? 'Treadmill: ON' : 'Treadmill: OFF'; tb.classList?.toggle?.('active', st.enabled); tb.classList?.toggle?.('amber', st.enabled); }
            const sb = document.getElementById('hw-btn-sync');
            if (sb) { sb.textContent = st.syncHeroGait ? 'Sync Gait: ON' : 'Sync Gait: OFF'; sb.classList?.toggle?.('active', st.syncHeroGait); }
            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            const pavedW = (st.cartsCount * st.laneWidth).toFixed(1);
            setTxt('hw-badge', `${pavedW}m · ${Math.floor(st.distanceMeters)}m`);
            setTxt('hw-val-speed', `${st.speed.toFixed(1)} m/s`);
            setTxt('hw-val-lane', `${st.laneWidth.toFixed(2)}m (${pavedW}m)`);
            setTxt('hw-val-camber', `${st.camberHeight.toFixed(2)}m`);
            setTxt('hw-val-peel', `${st.cutawayPercent}%`);
            const setBtn = (id, lbl, on) => { const el = document.getElementById(id); if (el) { el.textContent = lbl; el.classList?.toggle?.('active', Boolean(on)); } };
            setBtn('hw-btn-lanes', `Guides: ${st.showLanes ? 'ON' : 'OFF'}`, st.showLanes);
            setBtn('hw-btn-curbs', `Curbs: ${st.showCurbs ? 'ON' : 'OFF'}`, st.showCurbs);
            setBtn('hw-btn-steps', `Steps: ${st.showStepping ? 'ON' : 'OFF'}`, st.showStepping);
            setBtn('hw-btn-miles', `Miles: ${st.showMilestones ? 'ON' : 'OFF'}`, st.showMilestones);
            setBtn('hw-btn-median', `Spina: ${st.showMedian ? 'ON' : 'OFF'}`, st.showMedian);
        };
        document.getElementById('hw-btn-toggle')?.addEventListener('click', () => {
            const on = LabScene.setHighwayTreadmillEnabled(!st.enabled);
            if (on && LabRig.ctrl?.state?.pos) LabRig.ctrl.state.pos.set(0, hw.sampleHeight(0, 0), 0);
            syncHwUi();
            LabRig.u5ShowCallout?.(on ? '🏛️ 8-CART HIGHWAY TREADMILL ON' : '🏟️ DOJO ARENA RESTORED', 'rgba(146,64,14,0.92)');
        });
        document.getElementById('hw-btn-sync')?.addEventListener('click', () => { st.syncHeroGait = !st.syncHeroGait; syncHwUi(); });
        document.getElementById('hw-btn-xray')?.addEventListener('click', () => {
            st.cutawayPercent = st.cutawayPercent > 0 ? 0 : 48;
            const sl = document.getElementById('hw-sl-peel'); if (sl) sl.value = String(st.cutawayPercent);
            hw.syncVisibilityAndCutaway(); syncHwUi();
        });
        document.getElementById('hw-stone-select')?.addEventListener('change', (e) => { st.stoneType = e.target.value; hw.refreshSurface(); syncHwUi(); });
        document.getElementById('hw-strip-select')?.addEventListener('change', (e) => {
            st.stripMode = e.target.value === 'auto' ? 'auto' : parseInt(e.target.value, 10);
            hw.syncVisibilityAndCutaway(); syncHwUi();
        });
        document.getElementById('hw-sl-speed')?.addEventListener('input', (e) => { st.speed = parseFloat(e.target.value); syncHwUi(); });
        document.getElementById('hw-sl-lane')?.addEventListener('input', (e) => { st.laneWidth = parseFloat(e.target.value); hw.rebuild(); syncHwUi(); });
        document.getElementById('hw-sl-camber')?.addEventListener('input', (e) => { st.camberHeight = parseFloat(e.target.value); hw.rebuild(); syncHwUi(); });
        document.getElementById('hw-sl-peel')?.addEventListener('input', (e) => { st.cutawayPercent = parseInt(e.target.value, 10); hw.syncVisibilityAndCutaway(); syncHwUi(); });
        document.getElementById('hw-btn-lanes')?.addEventListener('click', () => { st.showLanes = !st.showLanes; hw.syncVisibilityAndCutaway(); syncHwUi(); });
        document.getElementById('hw-btn-curbs')?.addEventListener('click', () => { st.showCurbs = !st.showCurbs; hw.syncVisibilityAndCutaway(); syncHwUi(); });
        document.getElementById('hw-btn-steps')?.addEventListener('click', () => { st.showStepping = !st.showStepping; hw.syncVisibilityAndCutaway(); syncHwUi(); });
        document.getElementById('hw-btn-miles')?.addEventListener('click', () => { st.showMilestones = !st.showMilestones; hw.syncVisibilityAndCutaway(); syncHwUi(); });
        document.getElementById('hw-btn-median')?.addEventListener('click', () => { st.showMedian = !st.showMedian; hw.syncVisibilityAndCutaway(); syncHwUi(); });
        document.getElementById('hw-strip-input')?.addEventListener('change', (e) => {
            const f = e.target.files?.[0];
            if (f) hw.loadCustomStripFile(f, (r) => { if (r?.ok) LabRig.u5ShowCallout?.(`🏛️ Strip Loaded: ${r.name}`, 'rgba(14,116,144,0.92)'); syncHwUi(); });
        });
        this._syncRomanHighwayUI = syncHwUi;
        syncHwUi();
        this._initShoulderRcmControls();
    },

    _initShoulderRcmControls() {
        const ctrl = LabRig.ctrl;
        if (!ctrl || typeof document === 'undefined') return;
        const syncExoUi = () => {
            const st = ctrl.getShoulderExoState?.();
            if (!st) return;
            const eb = document.getElementById('sh-btn-exo');
            if (eb) { eb.textContent = st.visible ? 'Exo: ON' : 'Exo: OFF'; eb.classList?.toggle?.('active', st.visible); }
            const mb = document.getElementById('sh-btn-mode');
            if (mb) {
                const isSc = st.mode !== 'topring';
                mb.textContent = isSc ? 'Orange Scissor RCM' : 'Blue Top-Ring (A/B)';
                mb.classList?.toggle?.('amber', isSc);
                mb.classList?.toggle?.('rose', !isSc);
            }
            const rv = document.getElementById('sh-val-rhythm');
            if (rv) rv.textContent = `${st.rhythmScale.toFixed(2)}x`;
        };
        document.getElementById('sh-btn-exo')?.addEventListener('click', () => {
            const st = ctrl.getShoulderExoState?.();
            ctrl.setShoulderExoVisible?.(!st?.visible);
            syncExoUi();
        });
        document.getElementById('sh-btn-mode')?.addEventListener('click', () => {
            const st = ctrl.getShoulderExoState?.();
            const next = st?.mode === 'topring' ? 'scissor' : 'topring';
            ctrl.setShoulderExoMode?.(next);
            syncExoUi();
            LabRig.u5ShowCallout?.(next === 'scissor' ? '🦾 ORANGE SCISSOR RCM' : '🔵 BLUE TOP-RING GIMBAL (A/B)', 'rgba(154,52,18,0.92)');
        });
        document.getElementById('sh-sl-rhythm')?.addEventListener('input', (e) => {
            ctrl.setScapulaRhythm?.(parseFloat(e.target.value));
            syncExoUi();
        });
        this._syncShoulderExoUI = syncExoUi;
        syncExoUi();
        this._initTextureAndRemeshControls();
    },

    _initTextureAndRemeshControls() {
        const cfg = LabRig.remeshConfig;
        if (!cfg || typeof document === 'undefined') return;
        const syncTexUi = () => {
            const rb = document.getElementById('tex-btn-remesh');
            if (rb) { rb.textContent = cfg.enabled ? 'Auto-Remesh: ON' : 'Auto-Remesh: OFF'; rb.classList?.toggle?.('active', cfg.enabled); }
            const sb = document.getElementById('tex-btn-showcase');
            if (sb) { const sv = LabScene.textureShowcaseVisible !== false; sb.textContent = sv ? 'Structures: ON' : 'Structures: OFF'; sb.classList?.toggle?.('active', sv); }
            const pb = document.getElementById('tex-btn-passes');
            if (pb) pb.textContent = `Passes: ${cfg.maxPasses}`;
            this.hudCache?.setText('tex-val-detail', cfg.detailThreshold.toFixed(2));
            this.hudCache?.setText('tex-val-disp', `${cfg.displacementScale.toFixed(3)}m`);
            const sum = LabRig._lastRemeshSummary;
            const stEl = document.getElementById('tex-remesh-stats');
            if (stEl && sum) stEl.textContent = `Remesh: ${sum.meshesRemeshed} meshes · ${sum.deltaTris >= 0 ? '+' : ''}${sum.deltaTris} tris (${sum.totalTris} total)`;
            if (typeof AssetRegistry !== 'undefined' && AssetRegistry.getRootTextureStatus) {
                const ts = AssetRegistry.getRootTextureStatus();
                const lb = document.getElementById('tex-load-badge');
                if (lb) {
                    lb.textContent = ts.isFileProtocol ? 'file:// (Use HTTP)' : `${ts.loaded}/${ts.total} Loaded`;
                    if (lb.style) lb.style.color = ts.isFileProtocol ? '#fbbf24' : (ts.loaded > 0 ? '#34d399' : '#94a3b8');
                }
            }
        };
        document.getElementById('tex-btn-remesh')?.addEventListener('click', () => {
            cfg.enabled = !cfg.enabled;
            LabRig.applyAutoRemesh?.();
            syncTexUi();
        });
        document.getElementById('tex-btn-showcase')?.addEventListener('click', () => {
            LabScene.buildTextureShowcase?.(!(LabScene.textureShowcaseVisible !== false));
            syncTexUi();
        });
        document.getElementById('tex-btn-passes')?.addEventListener('click', () => {
            cfg.maxPasses = cfg.maxPasses >= 2 ? 1 : 2;
            LabRig.applyAutoRemesh?.();
            syncTexUi();
        });
        document.getElementById('tex-btn-rebake')?.addEventListener('click', () => {
            LabRig.applyAutoRemesh?.();
            syncTexUi();
            LabRig.u5ShowCallout?.('🎨 RE-BAKED TEXTURE REMESH!', 'rgba(14,116,144,0.94)');
        });
        document.getElementById('tex-sl-detail')?.addEventListener('input', (e) => {
            cfg.detailThreshold = parseFloat(e.target.value);
            LabRig.applyAutoRemesh?.();
            syncTexUi();
        });
        document.getElementById('tex-sl-disp')?.addEventListener('input', (e) => {
            cfg.displacementScale = parseFloat(e.target.value);
            LabRig.applyAutoRemesh?.();
            syncTexUi();
        });
        this._syncTextureRemeshUI = syncTexUi;
        LabRig.applyAutoRemesh?.();
        syncTexUi();
        this._initMagicKinematicsControls();
    },

    _initMagicKinematicsControls() {
        const ctrl = LabRig.ctrl;
        if (!ctrl || typeof document === 'undefined') return;
        this._magicLoopOverride = null;
        const syncMagicUi = () => {
            const ms = ctrl.getMagicState?.();
            if (!ms) return;
            document.querySelectorAll('.mg-cast-btn').forEach((b) => {
                b.classList?.toggle?.('active', ms.active && b.getAttribute('data-mgmove') === ms.moveId);
            });
            const lb = document.getElementById('mg-btn-loop');
            if (lb) {
                lb.textContent = this._magicLoopOverride === null ? '🔁 Loop: AUTO' : (this._magicLoopOverride ? '🔁 Loop: ON' : '🔁 Loop: OFF');
                lb.classList?.toggle?.('active', Boolean(this._magicLoopOverride));
            }
            const pb = document.getElementById('mg-phase-badge');
            if (pb) {
                pb.textContent = ms.active
                    ? `${ms.phaseLabel} · ${ms.scalarScale.toFixed(2)}x${ms.voidInversion > 0.01 ? ` · inv ${Math.round(ms.voidInversion * 100)}%` : ''}`
                    : 'IDLE · 1.00x';
            }
        };
        document.querySelectorAll('.mg-cast-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const mv = btn.getAttribute('data-mgmove');
                if (!mv) return;
                const opts = this._magicLoopOverride === null ? {} : { loop: this._magicLoopOverride };
                ctrl.triggerMagicCast?.(mv, opts);
                syncMagicUi();
            });
        });
        document.getElementById('mg-btn-loop')?.addEventListener('click', () => {
            this._magicLoopOverride = this._magicLoopOverride === null ? true : (this._magicLoopOverride ? false : null);
            if (ctrl.state?.magic?.active && this._magicLoopOverride !== null) {
                ctrl.setMagicLoop?.(null, this._magicLoopOverride);
            }
            syncMagicUi();
        });
        document.getElementById('mg-btn-stop')?.addEventListener('click', () => {
            ctrl.stopMagicCast?.();
            syncMagicUi();
        });
        this._syncMagicKinematicsUI = syncMagicUi;
        syncMagicUi();
        this._initActionTraversalControls();
    },

    _initActionTraversalControls() {
        const ctrl = LabRig.ctrl;
        if (!ctrl || typeof document === 'undefined') return;
        const syncActUi = () => {
            const ac = ctrl.getActionState?.();
            if (!ac) return;
            const mb = document.getElementById('act-btn-master');
            if (mb) {
                const on = ac.canonicalMotionMode !== false;
                mb.textContent = on ? '👑 Master + Rebooted Relics: ON' : '👑 Legacy Relic Mode: ON';
                mb.classList?.toggle?.('active', on);
                mb.classList?.toggle?.('emerald', on);
            }
            const cb = document.getElementById('act-btn-crawl');
            if (cb) { cb.textContent = ac.crawling ? '🐍 Crawl: ON' : '🐍 Crawl: OFF'; cb.classList?.toggle?.('active', ac.crawling); }
            const ab = document.getElementById('act-btn-anime');
            if (ab) { ab.textContent = ac.locomotionPostureStyle === 'anime' ? '⚡ Anime: ON' : '⚡ Anime: OFF'; ab.classList?.toggle?.('active', ac.locomotionPostureStyle === 'anime'); }
            const crBtn = document.getElementById('act-btn-crate');
            if (crBtn) crBtn.classList?.toggle?.('active', ac.carryMode === 'object_front');
            const bdBtn = document.getElementById('act-btn-body');
            if (bdBtn) bdBtn.classList?.toggle?.('active', ac.carryMode === 'body_shoulder');
            document.querySelectorAll('.act-atk-btn').forEach((b) => {
                b.classList?.toggle?.('active', ac.actionAttack.active && b.getAttribute('data-aamove') === ac.actionAttack.moveId);
            });
            const sb = document.getElementById('act-status-badge');
            if (sb) {
                const modeTag = ac.crawling ? 'PRONE CRAWL' : (ac.carryActive ? ac.carryMode.toUpperCase() : (ac.actionAttack.active ? ac.actionAttack.phase : 'FREE'));
                const mPrefix = ac.canonicalMotionMode !== false ? 'MASTER' : 'LEGACY';
                sb.textContent = `${mPrefix} · ${ac.locomotionPostureStyle.toUpperCase()} · ${modeTag}`;
            }
        };
        document.getElementById('act-btn-master')?.addEventListener('click', () => {
            const next = !(ctrl.isCanonicalMotionMode?.() ?? true);
            ctrl.setCanonicalMotionMode?.(next);
            MotionRegistry?.setCanonicalMotionMode?.(next);
            syncActUi();
            LabRig.u5ShowCallout?.(next ? '👑 MASTER + REBOOTED RELICS ON' : '⚠️ LEGACY RELIC MODE ON', next ? 'rgba(6,78,59,0.95)' : 'rgba(180,83,9,0.95)');
        });
        document.getElementById('act-btn-roll')?.addEventListener('click', () => {
            ctrl.triggerDodgeRoll?.();
            syncActUi();
        });
        document.getElementById('act-btn-crawl')?.addEventListener('click', () => {
            ctrl.setCrawling?.(!ctrl.state?.crawling);
            syncActUi();
        });
        document.getElementById('act-btn-anime')?.addEventListener('click', () => {
            const next = ctrl.state?.locomotionPostureStyle === 'anime' ? 'classic' : 'anime';
            ctrl.setLocomotionPostureStyle?.(next);
            syncActUi();
            LabRig.u5ShowCallout?.(next === 'anime' ? '⚡ ANIME WEAPON GAIT ON' : 'CLASSIC GAIT RESTORED', 'rgba(88,28,135,0.92)');
        });
        document.getElementById('act-btn-crate')?.addEventListener('click', () => {
            ctrl.setCarryMode?.('object_front');
            syncActUi();
        });
        document.getElementById('act-btn-body')?.addEventListener('click', () => {
            ctrl.setCarryMode?.('body_shoulder');
            syncActUi();
        });
        document.getElementById('act-btn-drop')?.addEventListener('click', () => {
            ctrl.setCarryMode?.('none');
            syncActUi();
        });
        document.querySelectorAll('.act-atk-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const mv = btn.getAttribute('data-aamove');
                if (!mv) return;
                ctrl.triggerActionAttack?.(mv);
                this.setActiveGroup('.weapon-btn', 'data-weapon', ctrl.state.weaponType);
                this.syncActionLabels?.();
                syncActUi();
            });
        });
        this._syncActionTraversalUI = syncActUi;
        syncActUi();
    },

    syncMobRushUI() {
        const mr = LabRig.mobRush;
        if (!mr) return;
        const st = mr.state;
        const alive = st.mobs.filter(m => !m.dead).length;
        const wb = document.getElementById('mr-wave-badge');
        if (wb) wb.textContent = `${st.active ? 'LIVE' : 'IDLE'} · W${st.wave} · ${alive} Alive · ${st.kills} Kills`;
        const hpPct = Math.max(0, Math.min(100, (st.playerHp / Math.max(1, st.playerMaxHp)) * 100));
        const hpF = document.getElementById('mr-hp-fill');
        if (hpF?.style) hpF.style.width = `${hpPct.toFixed(0)}%`;
        const hpV = document.getElementById('mr-hp-val');
        if (hpV) hpV.textContent = `${Math.round(st.playerHp)}/${st.playerMaxHp}`;
        const limbs = LabRig.ctrl?.state?.damage?.limbs;
        if (limbs && typeof document !== 'undefined') {
            const abbr = { HEAD: 'HD', CHEST: 'CH', STOMACH: 'ST', L_ARM: 'LA', R_ARM: 'RA', L_LEG: 'LL', R_LEG: 'RL' };
            document.querySelectorAll('#mr-limb-strip [data-mrlimb]').forEach((el) => {
                const lid = el.getAttribute('data-mrlimb');
                const sl = limbs[lid];
                if (!sl) return;
                const pct = sl.hp / Math.max(1, sl.maxHp);
                el.textContent = sl.severed ? `${abbr[lid]} SEV` : `${abbr[lid]} ${Math.round(sl.hp)}`;
                if (el.style) {
                    el.style.background = sl.severed || pct <= 0.25 ? 'rgba(239,68,68,0.34)' : (pct <= 0.65 ? 'rgba(245,158,11,0.28)' : 'rgba(16,185,129,0.22)');
                    el.style.color = sl.severed || pct <= 0.25 ? '#fca5a5' : (pct <= 0.65 ? '#fde68a' : '#6ee7b7');
                }
            });
        }
        const lk = LabRig._lastLockedTarget;
        const lb = document.getElementById('mr-lock-badge');
        if (lb) {
            lb.textContent = lk?.target
                ? `🎯 [0] LOCK: ${lk.target.name || lk.target.id} · ${Math.round(lk.target.hp)}/${lk.target.maxHp} HP · ${lk.dist.toFixed(1)}m`
                : '🎯 [0] LOCK: NONE';
        }
        const wType = LabRig.ctrl?.state?.weaponType || 'sword_1h';
        const rCfg = typeof MobRushEngine !== 'undefined' ? MobRushEngine.getWeaponCombatRange(wType, LabRig.ctrl?.state?.combo?.step || 1) : null;
        const rb = document.getElementById('mr-range-badge');
        if (rb && rCfg) rb.textContent = `${rCfg.label} · W ${(rCfg.halfWidth * 2).toFixed(1)}m · ${rCfg.damage} DMG`;
        const hBtn = document.getElementById('mr-btn-hitbox');
        if (hBtn) { const on = mr.getShowHitboxes(); hBtn.textContent = on ? '📦 Hitbox: ON' : '📦 Hitbox: OFF'; hBtn.classList?.toggle?.('active', on); }
        const cBtn = document.getElementById('mr-btn-cap');
        if (cBtn) cBtn.textContent = `Cap: ${st.maxSimultaneous}`;
        const mBtn = document.getElementById('mr-btn-mix');
        if (mBtn) mBtn.textContent = `Mix: ${st.mixMode}`;
        const abOn = Boolean(LabRig.ctrl?.getAutoBlock?.());
        const abMrBtn = document.getElementById('mr-btn-autoblock');
        if (abMrBtn) { abMrBtn.textContent = `🛡️ Auto-Block [9]: ${abOn ? 'ON' : 'OFF'}`; abMrBtn.classList?.toggle?.('active', abOn); }
        const abBmBtn = document.getElementById('bm-btn-player-autoblock');
        if (abBmBtn) { abBmBtn.textContent = `🛡️ Player Auto-Block [9]: ${abOn ? 'ON' : 'OFF'}`; abBmBtn.classList?.toggle?.('active', abOn); }
        const bmSt = LabRig.ctrl?.getBiomechState?.();
        const bmTel = document.getElementById('bm-telemetry-readout');
        if (bmTel && bmSt) {
            const pDeg = Math.round(((bmSt.parryOffset || 0) * 180) / Math.PI);
            bmTel.textContent = `Tip: ${(bmSt.tipSpeed || 0).toFixed(1)} m/s · Lead: ${bmSt.tipLeadScore ?? 100}% · Parry: ${pDeg}° · Clashes: ${st.clashCount || 0}`;
        }
        const mdVal = document.getElementById('bm-val-meleedef');
        const mdSl = document.getElementById('bm-sl-meleedef');
        const curDef = LabRig.ctrl?.getMeleeDefenseSkill?.() ?? 45;
        if (mdSl && document.activeElement !== mdSl) mdSl.value = Math.round(curDef);
        if (mdVal && typeof computeKenshiBlockStats === 'function') {
            const bs = computeKenshiBlockStats(curDef, {
                weaponType: LabRig.ctrl?.state?.weaponType || 'sword_1h',
                offHandType: LabRig.ctrl?.state?.offHandType || 'none',
                recentBlockCount: st.playerRecentBlocks || 0
            });
            mdVal.textContent = `${Math.round(curDef)} · ${bs.tierLabel} · ${Math.round(bs.effectiveChance * 100)}% (${bs.consistency.toFixed(2)}c)`;
        }
        const fcTel = document.getElementById('fcam-telemetry');
        const fcRes = LabRig._lastFollowCam;
        if (fcTel && fcRes) {
            fcTel.textContent = `Mode: ${String(fcRes.mode || 'default').toUpperCase()} · Arm: ${fcRes.activeArmLength.toFixed(2)}m · Lead: ${fcRes.lookAheadMag.toFixed(2)}m`;
        }
    },

    _initBiomechMeleeControls() {
        const ctrl = LabRig.ctrl;
        if (!ctrl || typeof BIOMECH_ATTACK_LIBRARY === 'undefined') return;
        const sel = document.getElementById('bm-move-select');
        const guardModes = ['auto', 'static', 'off'];
        if (sel && (!sel.options || !sel.options.length) && typeof sel.appendChild === 'function' && typeof BIOMECH_WEAPON_CLASSES !== 'undefined') {
            Object.entries(BIOMECH_WEAPON_CLASSES).forEach(([clsKey, cls]) => {
                const grp = document.createElement('optgroup');
                grp.label = cls.label;
                cls.attacks.forEach((ak) => {
                    const a = BIOMECH_ATTACK_LIBRARY[ak];
                    if (!a) return;
                    const opt = document.createElement('option');
                    opt.value = ak;
                    opt.textContent = `${a.name} [${a.tag}]`;
                    grp.appendChild?.(opt);
                });
                sel.appendChild?.(grp);
            });
            sel.value = ctrl.state.biomech?.attackKey || 'vh01_vertical_advance';
        }
        const syncBm = () => {
            const bs = ctrl.getBiomechState?.();
            if (!bs) return;
            this.setActiveGroup('.bm-weight-btn', 'data-bmweight', bs.config.weightProfile);
            const fb = document.getElementById('bm-frame-badge');
            if (fb && bs.frameData) fb.textContent = bs.frameData.label;
            const gBtn = document.getElementById('bm-btn-guard');
            const gMode = LabRig.mobRush?.getBlockMode?.() || bs.config.blockMode || 'auto';
            if (gBtn) { gBtn.textContent = `Mob Guard: ${gMode.toUpperCase()}`; gBtn.classList?.toggle?.('active', gMode !== 'off'); }
            const setS = (sid, vid, val) => {
                const s = document.getElementById(sid), v = document.getElementById(vid);
                if (s) s.value = val;
                if (v) v.textContent = Number(val).toFixed(2);
            };
            setS('bm-sl-heavy', 'bm-val-heavy', bs.config.heavyWeight);
            setS('bm-sl-xfac', 'bm-val-xfac', bs.config.xFactorScale);
            setS('bm-sl-tiplead', 'bm-val-tiplead', bs.config.tipLead);
            setS('bm-sl-inertia', 'bm-val-inertia', bs.config.inertiaScale);
        };
        document.querySelectorAll('.bm-weight-btn').forEach(b => b.addEventListener('click', () => {
            ctrl.setWeightProfile?.(b.getAttribute('data-bmweight') || 'heavy');
            syncBm();
        }));
        const playSel = () => {
            const key = sel?.value || 'vh01_vertical_advance';
            const res = ctrl.triggerBiomechAttack?.(key);
            if (res?.atk) {
                this.setActiveGroup('.weapon-btn', 'data-weapon', ctrl.state.weaponType);
                LabRig.u5ShowCallout?.(`⚔️ ${res.atk.name} (${res.frameData.label})`, 'rgba(180,83,9,0.94)');
            }
            syncBm();
        };
        sel?.addEventListener('change', playSel);
        document.getElementById('bm-btn-play')?.addEventListener('click', playSel);
        document.getElementById('bm-btn-guard')?.addEventListener('click', () => {
            const cur = LabRig.mobRush?.getBlockMode?.() || ctrl.state.biomech?.config?.blockMode || 'auto';
            const next = guardModes[(guardModes.indexOf(cur) + 1) % guardModes.length];
            LabRig.mobRush?.setBlockMode?.(next);
            ctrl.setBiomechConfig?.({ blockMode: next });
            syncBm();
        });
        document.getElementById('bm-btn-clash')?.addEventListener('click', () => {
            ctrl.triggerParryDeflect?.(10.5, -1);
            const seg = LabRig.getActiveBladeSegment?.();
            if (seg && LabRig.mobRush) {
                LabRig.mobRush.triggerClashMarker?.({
                    x: 0.5 * (seg.bladeStart.x + seg.bladeEnd.x),
                    y: 0.5 * (seg.bladeStart.y + seg.bladeEnd.y),
                    z: 0.5 * (seg.bladeStart.z + seg.bladeEnd.z)
                });
            }
            LabRig.u5ShowCallout?.('⚡ STEEL CLASH RECOIL TEST!', 'rgba(180,83,9,0.95)');
        });
        document.getElementById('bm-btn-recoil')?.addEventListener('click', () => {
            ctrl.triggerRangedRecoil?.(1.85);
            LabRig.u5ShowCallout?.('🎯 RANGED RECOIL PULSE!', 'rgba(14,116,144,0.94)');
        });
        document.getElementById('bm-sl-meleedef')?.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            ctrl.setMeleeDefenseSkill?.(val);
            if (LabRig.mobRush?.state) LabRig.mobRush.state.playerMeleeDef = val;
            this.syncMobRushUI();
        });
        [
            ['bm-sl-heavy', 'heavyWeight'],
            ['bm-sl-xfac', 'xFactorScale'],
            ['bm-sl-tiplead', 'tipLead'],
            ['bm-sl-inertia', 'inertiaScale']
        ].forEach(([sid, key]) => {
            document.getElementById(sid)?.addEventListener('input', (e) => {
                ctrl.setBiomechConfig?.({ [key]: parseFloat(e.target.value) });
                syncBm();
            });
        });
        syncBm();
    },

    _initMobRushAddonControls() {
        const panel = document.getElementById('mob-rush-addon');
        const toggleBtn = document.getElementById('btn-mob-rush-menu');
        toggleBtn?.addEventListener('click', () => {
            panel?.classList?.toggle('hidden');
            toggleBtn.classList?.toggle('active', !panel?.classList?.contains('hidden'));
            this.syncMobRushUI();
        });
        document.getElementById('mr-btn-start')?.addEventListener('click', () => {
            panel?.classList?.remove('hidden');
            LabRig.mobRush?.start(1);
            this.syncMobRushUI();
        });
        document.getElementById('mr-btn-next')?.addEventListener('click', () => {
            LabRig.mobRush?.nextWave();
            this.syncMobRushUI();
        });
        document.getElementById('mr-btn-stop')?.addEventListener('click', () => {
            LabRig.mobRush?.stop();
            this.syncMobRushUI();
        });
        document.getElementById('mr-btn-heal')?.addEventListener('click', () => {
            LabRig.mobRush?.healPlayer();
            LabRig.ctrl?.healAllLimbs?.();
            this.syncMobRushUI();
        });
        document.getElementById('mr-btn-lock')?.addEventListener('click', () => {
            LabRig.toggleOrCycleLockOn?.();
            this.syncMobRushUI();
        });
        const onToggleAB = () => {
            LabRig.togglePlayerAutoBlock?.();
            this.syncMobRushUI();
        };
        document.getElementById('mr-btn-autoblock')?.addEventListener('click', onToggleAB);
        document.getElementById('bm-btn-player-autoblock')?.addEventListener('click', onToggleAB);
        document.getElementById('mr-btn-hitbox')?.addEventListener('click', () => {
            if (LabRig.mobRush) {
                const next = !LabRig.mobRush.getShowHitboxes();
                LabRig.mobRush.setShowHitboxes(next);
                LabRig.ctrl?.setBodyHitboxesVisible?.(next);
            }
            this.syncMobRushUI();
        });
        const caps = [3, 5, 8];
        document.getElementById('mr-btn-cap')?.addEventListener('click', () => {
            const st = LabRig.mobRush?.state; if (!st) return;
            st.maxSimultaneous = caps[(caps.indexOf(st.maxSimultaneous) + 1) % caps.length];
            this.syncMobRushUI();
        });
        const mixes = ['mixed', 'ronin', 'heavy'];
        document.getElementById('mr-btn-mix')?.addEventListener('click', () => {
            const st = LabRig.mobRush?.state; if (!st) return;
            st.mixMode = mixes[(mixes.indexOf(st.mixMode) + 1) % mixes.length];
            this.syncMobRushUI();
        });
        this.syncMobRushUI();
        this._initBiomechMeleeControls();
    },

    _initLocomotionStudioControls() {
        const ctrl = LabRig.ctrl;
        this.joyState = { x: 0, y: 0, mag: 0, pointerId: null };
        this.gpState = { x: 0, y: 0, sprint: false, prevA: false, prevB: false, prevX: false, prevY: false, prevLB: false };
        this.demoState = { autoDemo: false, activeSlide: 0, simTime: 0 };

        const joyBase = document.getElementById('joy-base');
        const joyKnob = document.getElementById('joy-knob');
        if (joyBase && joyKnob) {
            const updJoy = (cx, cy) => {
                const r = joyBase.getBoundingClientRect();
                const maxR = Math.max(24, r.width * 0.40);
                let dx = cx - (r.left + r.width * 0.5), dy = cy - (r.top + r.height * 0.5);
                const d = Math.hypot(dx, dy);
                if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
                joyKnob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
                this.joyState.x = dx / maxR; this.joyState.y = -dy / maxR; this.joyState.mag = Math.min(1, d / maxR);
                joyBase.classList?.toggle('sprinting', this.joyState.mag > 0.84 || Boolean(ctrl?.state?.forceRun));
            };
            const endJoy = (e) => {
                if (e.pointerId !== this.joyState.pointerId) return;
                this.joyState.pointerId = null; this.joyState.x = 0; this.joyState.y = 0; this.joyState.mag = 0;
                joyKnob.style.transform = 'translate3d(0px, 0px, 0)';
                joyBase.classList?.remove('sprinting');
            };
            joyBase.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.joyState.pointerId = e.pointerId; joyBase.setPointerCapture?.(e.pointerId); updJoy(e.clientX, e.clientY); });
            joyBase.addEventListener('pointermove', (e) => { if (e.pointerId === this.joyState.pointerId) updJoy(e.clientX, e.clientY); });
            joyBase.addEventListener('pointerup', endJoy);
            joyBase.addEventListener('pointercancel', endJoy);
        }

        const jumpBtn = document.getElementById('pad-jump');
        if (jumpBtn) {
            jumpBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); LabRig.triggerMovementJump?.(true); });
            jumpBtn.addEventListener('pointerup', () => LabRig.triggerMovementJump?.(false));
            jumpBtn.addEventListener('pointercancel', () => LabRig.triggerMovementJump?.(false));
        }
        document.getElementById('btn-jump-feel')?.addEventListener('click', () => { LabRig.triggerMovementJump?.(true); setTimeout(() => LabRig.triggerMovementJump?.(false), 60); });

        const scaleModes = [1.0, 0.35, 0.15];
        const cycleScale = () => {
            if (!ctrl) return;
            const cur = ctrl.state.timeScale ?? 1.0;
            const idx = scaleModes.findIndex(v => Math.abs(v - cur) < 0.05);
            const next = scaleModes[(idx + 1) % scaleModes.length];
            ctrl.state.timeScale = next;
            const txt = `${next === 1 ? '1.0' : next.toFixed(2)}x`;
            const b1 = document.getElementById('btn-timescale'), b2 = document.getElementById('pad-timescale');
            if (b1) { b1.textContent = txt; b1.classList?.toggle('active', next < 1.0); }
            if (b2) { b2.textContent = txt; b2.classList?.toggle('active', next < 1.0); }
        };
        document.getElementById('btn-timescale')?.addEventListener('click', cycleScale);
        document.getElementById('pad-timescale')?.addEventListener('click', cycleScale);
        document.getElementById('btn-gizmos')?.addEventListener('click', (e) => {
            const on = ctrl?.setGizmosVisible?.(!ctrl.state.gizmosOn);
            e.currentTarget.textContent = on ? 'Gizmos: ON' : 'Gizmos: OFF';
            e.currentTarget.classList?.toggle('active', Boolean(on));
        });
        document.getElementById('btn-loomis-ruler')?.addEventListener('click', (e) => {
            const on = ctrl?.setLoomisRulerVisible?.(!ctrl.state.loomisRulerOn);
            e.currentTarget.textContent = on ? '📏 8-Head: ON' : '📏 8-Head: OFF';
            e.currentTarget.classList?.toggle('active', Boolean(on));
            e.currentTarget.classList?.toggle('amber', Boolean(on));
        });

        const syncSlides = () => {
            document.querySelectorAll('.slide-btn').forEach(b => b.classList?.toggle('active', Number(b.getAttribute('data-slide')) === this.demoState.activeSlide));
            const ab = document.getElementById('btn-auto-demo');
            if (ab) { ab.textContent = this.demoState.autoDemo ? '⏸ Auto: ON' : '▶ Auto: OFF'; ab.classList?.toggle('active', this.demoState.autoDemo); }
            document.getElementById('btn-all-slides')?.classList?.toggle('active', this.demoState.autoDemo && this.demoState.activeSlide === 0);
        };
        document.querySelectorAll('.slide-btn').forEach(b => b.addEventListener('click', () => {
            const n = Number(b.getAttribute('data-slide'));
            this.demoState.activeSlide = (this.demoState.activeSlide === n) ? 0 : n;
            if (this.demoState.activeSlide > 0) this.demoState.autoDemo = false;
            syncSlides();
        }));
        document.getElementById('btn-all-slides')?.addEventListener('click', () => { this.demoState.activeSlide = 0; this.demoState.autoDemo = true; syncSlides(); });
        document.getElementById('btn-auto-demo')?.addEventListener('click', () => { this.demoState.autoDemo = !this.demoState.autoDemo; if (this.demoState.autoDemo) this.demoState.activeSlide = 0; syncSlides(); });

        const sDefs = [
            { key: 'neckStab', label: 'Neck Gimbal Stabilization', min: 0, max: 1.5, step: 0.05, fmt: v => `${v.toFixed(2)}x` },
            { key: 'headYawDeg', label: 'Head Look Yaw (±98°)', min: -98, max: 98, step: 1, fmt: v => `${v > 0 ? '+' : ''}${Math.round(v)}°` },
            { key: 'spineCupSway', label: 'Spine Cup Sway & Flex', min: 0, max: 1.8, step: 0.05, fmt: v => `${v.toFixed(2)}x` },
            { key: 'femurTwistMult', label: 'Femur Axial Gear Twist', min: 0, max: 2.0, step: 0.05, fmt: v => `${v.toFixed(2)}x` },
            { key: 'forwardLeadBias', label: 'Forward Lead Bias', min: 0.6, max: 1.4, step: 0.02, fmt: v => `${v.toFixed(2)}x` },
            { key: 'kneeDriveLift', label: 'Knee Drive Lift', min: 0.5, max: 1.5, step: 0.02, fmt: v => `${v.toFixed(2)}x` },
            { key: 'figure8Amp', label: 'Figure-8 Sway / Vault', min: 0, max: 1.6, step: 0.05, fmt: v => `${v.toFixed(2)}x` },
            { key: 'turnBankGrip', label: 'Turn Bank & Grip', min: 0, max: 1.6, step: 0.05, fmt: v => `${v.toFixed(2)}x` }
        ];
        const box = document.getElementById('solver-sliders'), refs = [];
        if (box && ctrl?.state?.solverParams) {
            box.innerHTML = '';
            sDefs.forEach((def) => {
                const row = document.createElement('div'), val = ctrl.state.solverParams[def.key] ?? 1.0;
                const hdr = document.createElement('div'); hdr.className = 'row';
                const lblEl = document.createElement('span'); lblEl.textContent = def.label;
                const vEl = document.createElement('span');
                if (vEl.style) vEl.style.cssText = 'color:#38bdf8;font-family:monospace;';
                vEl.textContent = def.fmt(val);
                hdr.appendChild?.(lblEl); hdr.appendChild?.(vEl);
                const rng = document.createElement('input');
                rng.type = 'range'; rng.min = String(def.min); rng.max = String(def.max); rng.step = String(def.step); rng.value = String(val); rng.className = 'slider';
                rng.addEventListener?.('input', () => { const nv = parseFloat(rng.value); ctrl.setSolverParams?.({ [def.key]: nv }); vEl.textContent = def.fmt(nv); });
                row.appendChild?.(hdr); row.appendChild?.(rng);
                box.appendChild?.(row); refs.push({ def, rng, vEl });
            });
        }
        document.getElementById('btn-reset-cfg')?.addEventListener('click', () => {
            const p = ctrl?.resetSolverParams?.(); if (!p) return;
            refs.forEach(({ def, rng, vEl }) => { if (rng) rng.value = p[def.key]; if (vEl) vEl.textContent = def.fmt(p[def.key]); });
            LabRig.u5ShowCallout?.('Solver Lab reset!', 'rgba(14,116,144,0.92)');
        });
        document.getElementById('btn-copy-cfg')?.addEventListener('click', () => {
            if (!ctrl?.state?.solverParams) return;
            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) navigator.clipboard.writeText(JSON.stringify(ctrl.state.solverParams, null, 2)).catch(() => {});
            LabRig.u5ShowCallout?.('Solver JSON copied!', 'rgba(14,116,144,0.92)');
        });
    },

    pollGamepad(dt) {
        const gp = this.gpState;
        if (!gp || typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
        let pads = [];
        try { pads = navigator.getGamepads() || []; } catch (e) { return; } // blocked in some embedded previews
        let active = null;
        for (let i = 0; i < pads.length; i++) { if (pads[i] && pads[i].connected) { active = pads[i]; break; } }
        if (!active) { gp.x = 0; gp.y = 0; gp.sprint = false; return; }
        const ax0 = active.axes?.[0] || 0, ax1 = active.axes?.[1] || 0;
        gp.x = Math.abs(ax0) > 0.15 ? ax0 : 0; gp.y = Math.abs(ax1) > 0.15 ? -ax1 : 0;
        const ax2 = active.axes?.[2] || 0, ax3 = active.axes?.[3] || 0;
        if (Math.abs(ax2) > 0.18) LabScene.camOrbit.yaw -= ax2 * 2.2 * dt;
        if (Math.abs(ax3) > 0.18) LabScene.camOrbit.pitch = kClamp(LabScene.camOrbit.pitch + ax3 * 1.6 * dt, 0.06, 1.25);
        const btns = active.buttons || [];
        const bA = Boolean(btns[0]?.pressed), bB = Boolean(btns[1]?.pressed), bX = Boolean(btns[2]?.pressed), bY = Boolean(btns[3]?.pressed), bLB = Boolean(btns[4]?.pressed);
        gp.sprint = Boolean(btns[7]?.pressed || btns[10]?.pressed);
        if (bA && !gp.prevA) LabRig.triggerMovementJump?.(true); else if (!bA && gp.prevA) LabRig.triggerMovementJump?.(false);
        if (bB && !gp.prevB) LabRig.ctrl?.triggerDodge?.(0, 'auto', false);
        if (bX && !gp.prevX) { LabRig.trailHistory = []; LabRig.ctrl?.triggerAction?.(); }
        if (bY && !gp.prevY && LabRig.ctrl) { LabRig.ctrl.state.crouchEnabled = !LabRig.ctrl.state.crouchEnabled; this.syncCrouchRunButtons(); }
        if (bLB && !gp.prevLB) { LabRig.ctrl?.triggerParry?.(); LabRig.u5TriggerParry?.('auto-perfect'); }
        gp.prevA = bA; gp.prevB = bB; gp.prevX = bX; gp.prevY = bY; gp.prevLB = bLB;
    },

    boot() {
        LabScene.init();
        LabRig.init();
        this.init();
        this.loop = createGameLoop({
            onUpdate: (dt) => {
                if (!LabRig.ctrl) return;
                if (LabRig.hitStopTimer > 0) {
                    LabRig.hitStopTimer -= dt;
                    LabRig.updateVfxAndDebug(dt);
                    return;
                }
                this.pollGamepad?.(dt);
                let fwd = (this.input.anyDown(['KeyW', 'ArrowUp']) ? 1 : 0) - (this.input.anyDown(['KeyS', 'ArrowDown']) ? 1 : 0);
                let right = (this.input.anyDown(['KeyD', 'ArrowRight']) ? 1 : 0) - (this.input.anyDown(['KeyA', 'ArrowLeft']) ? 1 : 0);
                const kbMag = Math.hypot(fwd, right);
                if (kbMag > 1) { fwd /= kbMag; right /= kbMag; }
                const joy = this.joyState || { x: 0, y: 0, mag: 0 };
                const gp = this.gpState || { x: 0, y: 0, sprint: false };
                let analogMag = kbMag > 0.05 ? 1.0 : null;
                if (kbMag <= 0.05 && joy.mag > 0.05) { fwd = joy.y; right = joy.x; analogMag = joy.mag; }
                else if (kbMag <= 0.05 && Math.hypot(gp.x, gp.y) > 0.05) { fwd = gp.y; right = gp.x; analogMag = Math.min(1, Math.hypot(gp.x, gp.y)); }

                let run = this.input.anyDown(['ShiftLeft', 'ShiftRight']) || Boolean(gp.sprint) || (analogMag !== null && analogMag > 0.84 && kbMag <= 0.05);
                if (this.demoState && (this.demoState.autoDemo || this.demoState.activeSlide > 0)) {
                    this.demoState.simTime += dt;
                    const t = this.demoState.simTime;
                    const sl = this.demoState.activeSlide > 0 ? this.demoState.activeSlide : (Math.floor(t / 6.5) % 5) + 1;
                    if (sl === 1) { fwd = Math.sin(t * 0.45) * 0.48; right = Math.cos(t * 0.45) * 0.48; analogMag = 0.48; run = false; }
                    else if (sl === 2) { fwd = Math.sin(t * 0.95); right = Math.cos(t * 0.95); analogMag = 1.0; run = true; }
                    else if (sl === 3) { const tx = Math.cos(t * 1.15), tz = Math.sin(t * 2.3) * 0.75, m = Math.hypot(tx, tz) || 1; fwd = (tz / m) * 0.98; right = (tx / m) * 0.98; analogMag = 0.98; run = true; }
                    else if (sl === 4) { const u = (t % 8.0) / 8.0, gx = 5.7, gz = u < 0.5 ? 6.8 : 0.2, dx = gx - LabRig.ctrl.state.pos.x, dz = gz - LabRig.ctrl.state.pos.z, d = Math.hypot(dx, dz) || 1; fwd = (dz / d) * 0.65; right = (dx / d) * 0.65; analogMag = 0.65; run = false; }
                    else { fwd = 0; right = 0; analogMag = 0; run = false; if ((t % 2.15) < dt * 1.5) LabRig.ctrl.triggerStudioJump?.(); }
                }
                const ap = document.getElementById('analog-pill');
                if (ap) {
                    const spdNow = LabRig.ctrl.state.vel.length();
                    ap.textContent = (analogMag || 0) < 0.05 && spdNow < 0.25 ? 'ANALOG · IDLE' : (run || LabRig.ctrl.state.runBlend > 0.45 ? `ANALOG · SPRINT ${Math.round((analogMag || 1) * 100)}%` : `ANALOG · WALK ${Math.round((analogMag || 1) * 100)}%`);
                }
                // two practice walls off to the side: run along the long one, spring off the short one
                if (!LabScene.practiceWalls && LabScene.scene) {
                    LabScene.practiceWalls = [{ cx: -9, cz: 8, halfW: 0.4, halfD: 9 }, { cx: 9, cz: 8, halfW: 3, halfD: 0.4 }]
                        .map((w) => ({ ...w, ux: 1, uz: 0, fx: 0, fz: 1, topY: 4.5 }));
                    const stone = new THREE.MeshStandardMaterial({ color: 0x5b6472, roughness: 0.9 });
                    for (const w of LabScene.practiceWalls) {
                        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.halfW * 2, w.topY, w.halfD * 2), stone);
                        mesh.position.set(w.cx, w.topY / 2, w.cz); mesh.castShadow = true; mesh.receiveShadow = true;
                        LabScene.scene.add(mesh);
                    }
                }
                if (LabScene.practiceWalls && LabRig.ctrl.state.parkourWalls !== LabScene.practiceWalls) LabRig.ctrl.setParkourWalls?.(LabScene.practiceWalls);
                LabRig.ctrl.stepFromInput(dt, { fwdInput: fwd, rightInput: right, cameraYaw: LabScene.camOrbit.yaw, isRunning: run, analogMag });
                if (LabScene.romanHighway?.state?.enabled && LabScene.romanHighway?.state?.syncHeroGait && LabRig.ctrl?.state?.pos) {
                    LabRig.ctrl.state.pos.z *= Math.exp(-6.0 * dt);
                }
                LabRig.updateVfxAndDebug(dt);
            },
            onRender: () => { LabScene.renderer?.render(LabScene.scene, LabScene.camera); },
            onHudSync: () => {
                this.syncHud(); this.syncMobRushUI?.(); this._syncMagicKinematicsUI?.(); this._syncActionTraversalUI?.();
                if (typeof AssetRegistry !== 'undefined' && AssetRegistry.getRootTextureStatus) {
                    const ts = AssetRegistry.getRootTextureStatus();
                    const lb = document.getElementById('tex-load-badge');
                    if (lb) {
                        lb.textContent = ts.isFileProtocol ? 'file:// (Use HTTP)' : `${ts.loaded}/${ts.total} Loaded`;
                        if (lb.style) lb.style.color = ts.isFileProtocol ? '#fbbf24' : (ts.loaded > 0 ? '#34d399' : '#94a3b8');
                    }
                    if (ts.loaded > (this._lastLoadedTexCount || 0)) {
                        this._lastLoadedTexCount = ts.loaded;
                        LabRig.applyAutoRemesh?.();
                        this._syncTextureRemeshUI?.();
                    }
                }
                const hw = LabScene.romanHighway;
                if (hw?.state?.enabled) {
                    const b = document.getElementById('hw-badge');
                    if (b) b.textContent = `${(hw.state.cartsCount * hw.state.laneWidth).toFixed(1)}m · ${Math.floor(hw.state.distanceMeters)}m`;
                }
                const exoSt = LabRig.ctrl?.getShoulderExoState?.();
                if (exoSt) {
                    const minClav = Math.min(exoSt.resL?.clavicleMM ?? 99, exoSt.resR?.clavicleMM ?? 99);
                    const crashed = Boolean(exoSt.resL?.crashed || exoSt.resR?.crashed);
                    const badge = document.getElementById('sh-exo-badge');
                    if (badge) {
                        badge.textContent = crashed ? `CRASH · ${Math.round(minClav)}mm` : `OK · ${Math.round(minClav)}mm`;
                        if (badge.style) badge.style.color = crashed ? '#fda4af' : '#34d399';
                    }
                    const arc = document.getElementById('sh-arc-readout');
                    if (arc) arc.textContent = `L/R Arc: ${Math.round(exoSt.resL?.arcDeg || 0)}° / ${Math.round(exoSt.resR?.arcDeg || 0)}°`;
                    document.getElementById('sh-crash-pill')?.classList?.toggle?.('hidden', !crashed);
                }
            },
            hudHz: 15
        }).start();
    }
};

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => LabUI.boot());
    else LabUI.boot();
}