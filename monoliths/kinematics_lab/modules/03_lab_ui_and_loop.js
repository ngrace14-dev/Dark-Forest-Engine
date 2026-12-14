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
        const isX = st.weaponType === 'crossbow', isA = st.weaponType === 'axe_2h' || st.weaponType === 'axe_1h';
        this.hudCache?.setText('btn-combo', isX ? 'Fire & Reload (Space)' : (isA ? '3-Axe Cleave (Space)' : '3-Swing Combo (Space)'));
        this.hudCache?.setText('pad-combo', isX ? 'Fire/Load' : (isA ? 'Axe Combo' : 'Combo'));
        const wCfg = WEAPON_CONFIGS[st.weaponType] || WEAPON_CONFIGS.sword_2h;
        const off = document.getElementById('offhand-section');
        if (off) { off.style.opacity = wCfg.isTwoHand ? '0.5' : '1'; off.style.pointerEvents = wCfg.isTwoHand ? 'none' : 'auto'; }
        this.setActiveGroup('.carry-btn', 'data-carry', wCfg.isTwoHand ? st.twoHandCarryStyle : st.oneHandCarryStyle);
    },

    syncHud() {
        const tel = LabRig.ctrl?.getTelemetry();
        if (!tel || !this.hudCache) return;
        this.hudCache.setText('hud-gait', tel.gaitLabel);
        this.hudCache.setText('hud-speed', `${tel.speed.toFixed(2)} m/s · ${tel.pelvisPct}%`);
        this.hudCache.setText('hud-lean', `${tel.leanDeg}° · ${tel.hipLead >= 0 ? '+' : ''}${tel.hipLead.toFixed(2)}m`);
        this.hudCache.setText('hud-contact', `L: ${tel.lFootLabel} · R: ${tel.rFootLabel}`);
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
                orb.pitch = kClamp(orb.pitch + (e.clientY - ptr.lastY) * 0.006, 0.06, 1.25);
                ptr.lastX = e.clientX; ptr.lastY = e.clientY;
            },
            onWheel: (e) => { orb.distance = kClamp(orb.distance + e.deltaY * 0.002, 1.7, 7.5); }
        })
            .bindAction('Space', () => { LabRig.trailHistory = []; ctrl?.triggerAction(); this.hudCache?.setClassToggle('btn-crouch', 'amber', false); })
            .bindAction('KeyC', () => {
                if (!ctrl) return;
                ctrl.state.crouchEnabled = !ctrl.state.crouchEnabled;
                this.hudCache?.setClassToggle('btn-crouch', 'amber', ctrl.state.crouchEnabled);
            })
            .attachWindowListeners();

        if (canvasEl) {
            canvasEl.addEventListener('touchstart', (e) => { if (e.touches.length === 1) { orb.dragging = true; orb.lastX = e.touches[0].clientX; orb.lastY = e.touches[0].clientY; } }, { passive: true });
            canvasEl.addEventListener('touchmove', (e) => {
                if (!orb.dragging || e.touches.length !== 1) return;
                orb.yaw -= (e.touches[0].clientX - orb.lastX) * 0.008;
                orb.pitch = kClamp(orb.pitch + (e.touches[0].clientY - orb.lastY) * 0.007, 0.06, 1.25);
                orb.lastX = e.touches[0].clientX; orb.lastY = e.touches[0].clientY;
            }, { passive: true });
            canvasEl.addEventListener('touchend', () => { orb.dragging = false; });
        }

        document.getElementById('btn-toggle-panel')?.addEventListener('click', () => document.getElementById('control-drawer')?.classList.toggle('hidden'));
        document.getElementById('btn-combo')?.addEventListener('click', () => { LabRig.trailHistory = []; ctrl?.triggerAction(); });
        document.getElementById('pad-combo')?.addEventListener('click', () => { LabRig.trailHistory = []; ctrl?.triggerAction(); });
        document.getElementById('btn-crouch')?.addEventListener('click', () => { if (ctrl) { ctrl.state.crouchEnabled = !ctrl.state.crouchEnabled; this.hudCache?.setClassToggle('btn-crouch', 'amber', ctrl.state.crouchEnabled); } });
        document.getElementById('pad-crouch')?.addEventListener('click', () => { if (ctrl) { ctrl.state.crouchEnabled = !ctrl.state.crouchEnabled; this.hudCache?.setClassToggle('btn-crouch', 'amber', ctrl.state.crouchEnabled); } });
        document.getElementById('btn-run')?.addEventListener('click', () => { if (ctrl) { ctrl.state.forceRun = !ctrl.state.forceRun; this.hudCache?.setClassToggle('btn-run', 'emerald', ctrl.state.forceRun); } });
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
        this.syncActionLabels();
    },

    boot() {
        LabScene.init();
        LabRig.init();
        this.init();
        this.loop = createGameLoop({
            onUpdate: (dt) => {
                if (!LabRig.ctrl) return;
                const fwd = (this.input.anyDown(['KeyW', 'ArrowUp']) ? 1 : 0) - (this.input.anyDown(['KeyS', 'ArrowDown']) ? 1 : 0);
                const turn = (this.input.anyDown(['KeyA', 'ArrowLeft']) ? 1 : 0) - (this.input.anyDown(['KeyD', 'ArrowRight']) ? 1 : 0);
                const run = this.input.anyDown(['ShiftLeft', 'ShiftRight']);
                LabRig.ctrl.stepFromInput(dt, { fwdInput: fwd, turnInput: turn, isRunning: run });
                LabRig.updateVfxAndDebug(dt);
            },
            onRender: () => { LabScene.renderer?.render(LabScene.scene, LabScene.camera); },
            onHudSync: () => this.syncHud(),
            hudHz: 15
        }).start();
    }
};

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => LabUI.boot());
    else LabUI.boot();
}