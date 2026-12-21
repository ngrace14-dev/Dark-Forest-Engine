import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
    KinematicsBridge,
    WEAPON_IDLE_STANCES,
    STANCE_OPENERS,
    COMBAT_SETS,
    getWeaponCategoryForType,
    getMoveDef,
    slerpDir3,
    blendBladeDirSafe,
    blendRecoverBladeDir
} from '../../src/render_core/index.js';

console.log('='.repeat(80));
console.log('VERIFYING WEAPON POSTURE, 30 STANCES & SO(3) WEIGHTED SWING MODULE');
console.log('='.repeat(80));

// 1. Validate 30 Stances + 30 Openers + Combo Chains
assert.equal(WEAPON_IDLE_STANCES.katana.length, 15, 'Expected 15 Katana stances');
assert.equal(WEAPON_IDLE_STANCES.greatsword.length, 15, 'Expected 15 Greatsword stances');
assert.equal(getWeaponCategoryForType('sword_1h'), 'katana');
assert.equal(getWeaponCategoryForType('sword_2h'), 'greatsword');
assert.equal(getWeaponCategoryForType('unarmed'), null);

for (const cat of ['katana', 'greatsword']) {
    for (const st of WEAPON_IDLE_STANCES[cat]) {
        const op = STANCE_OPENERS[cat][st.id];
        assert.ok(op, `Missing STANCE_OPENERS.${cat}.${st.id}`);
        assert.ok(op.duration >= 0.40, `${cat}.${st.id} opener duration too short`);
        assert.ok(Array.isArray(op.chain) && op.chain.length >= 2, `${cat}.${st.id} missing combo chain`);
        for (const nextKey of op.chain) {
            const mv = getMoveDef(cat, nextKey);
            assert.ok(mv && mv.hand && mv.blade && mv.edge, `Invalid chained move ${cat}.${nextKey}`);
        }
    }
    for (const moveKey of ['slash1', 'slash2', 'slash3', 'diving_slam']) {
        const mv = COMBAT_SETS[cat][moveKey];
        assert.ok(mv && mv.duration > 0.4, `Missing COMBAT_SETS.${cat}.${moveKey}`);
    }
}

// 2. Validate SO(3) Spherical Direction Helpers (arc-safe & NaN-free)
const backL = new THREE.Vector3(0.4, 0.0, -0.9).normalize();
const backR = new THREE.Vector3(-0.4, 0.0, -0.9).normalize();
const safeMid = blendBladeDirSafe(THREE, backL, backR, 0.5, new THREE.Vector3());
assert.ok(Math.abs(safeMid.length() - 1) < 1e-4 && safeMid.y > 0.3, 'blendBladeDirSafe should lift over crown when crossing behind torso');
const recMid = blendRecoverBladeDir(THREE, new THREE.Vector3(0, -0.6, 0.8), new THREE.Vector3(0.3, 0.4, -0.8), 0.5, new THREE.Vector3());
assert.ok(Math.abs(recMid.length() - 1) < 1e-4 && !Number.isNaN(recMid.y), 'blendRecoverBladeDir must return unit vector');
const slMid = slerpDir3(THREE, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), 0.5, new THREE.Vector3());
assert.ok(Math.abs(slMid.length() - 1) < 1e-4, 'slerpDir3 antiparallel fallback must produce unit vector');

// 3. Live Controller Simulation across Katana & Greatsword Stances + Weighted Combos + Sprint
const ctrl = KinematicsBridge.createController(THREE, {
    scene: new THREE.Scene(),
    weaponType: 'sword_2h',
    weaponStanceEnabled: true,
    canonicalMotionMode: false,
    sampleHeight: () => 0
});
assert.equal(ctrl.getWeaponStances().length, 15);
assert.equal(ctrl.getActiveWeaponStance().id, 'shoulder');

// Switch across several Greatsword & Katana stances and verify zero-NaN & tip ground clamp
for (const sid of ['planted', 'low_drag', 'maliketh', 'vom_tag', 'blaidd']) {
    const res = ctrl.setWeaponStance(sid);
    assert.equal(res.id, sid);
    for (let i = 0; i < 20; i++) {
        const tel = ctrl.stepFromInput(1 / 60, { fwdInput: 0, rightInput: 0 });
        assert.ok(Number.isFinite(tel.pelvisY) && Number.isFinite(tel.tipSpeed));
    }
    const tipY = ctrl.state.weaponPhysics.tipWorld.y;
    assert.ok(tipY >= 0.02, `Greatsword stance ${sid} tipWorld.y (${tipY.toFixed(3)}) dipped under floor!`);
}

// Launch stance opener -> buffer follow-up -> step through full swing & verify tipSpeed + hitStop
ctrl.setWeaponStance('vom_tag');
const kind = ctrl.triggerAction();
assert.equal(kind, 'weighted_greatsword');
assert.ok(ctrl.state.combo.duration >= 0.55, 'Greatsword weighted combo duration >= 0.55s');

let maxTipSpeed = 0;
let sawHitStop = false;
let sawTrail = false;
let queuedOk = false;
for (let i = 0; i < 80; i++) {
    const tel = ctrl.stepFromInput(1 / 60, { fwdInput: 0, rightInput: 0 });
    maxTipSpeed = Math.max(maxTipSpeed, tel.tipSpeed || 0);
    if (tel.hitStopDurPending > 0) sawHitStop = true;
    if (ctrl.state.combo.trailActive) sawTrail = true;
    if (!queuedOk && ctrl.state.weaponPhysics.uCur > 0.30) {
        const q = ctrl.triggerAction();
        if (q) queuedOk = true;
    }
}
assert.ok(maxTipSpeed > 4.0, `Expected weighted swing tipSpeed > 4.0 m/s, got ${maxTipSpeed.toFixed(2)}`);
assert.ok(sawHitStop, 'Expected Greatsword weighted swing to emit hitStopDurPending');
assert.ok(sawTrail, 'Expected Greatsword weighted swing to activate ribbon trail');
assert.ok(queuedOk, 'Expected mid-swing combo buffer to queue follow-up strike');

// Test Katana 1H + Diving Slam + Guard + Style Params
ctrl.setWeapon('sword_1h');
assert.equal(ctrl.getWeaponStances().length, 15);
ctrl.setWeaponStance('iaijutsu');
ctrl.setCombatStyleParams({ combatStyle: 0.75, intent: 0.65, idleExperience: 0.50 });
ctrl.setWeaponGuard(true);
ctrl.stepFromInput(1 / 60, {});
assert.equal(ctrl.state.weaponPhysics.guardActive, true);
ctrl.triggerAction('diving_slam');
for (let i = 0; i < 55; i++) {
    ctrl.stepFromInput(1 / 60, {});
    assert.ok(ctrl.state.weaponPhysics.tipWorld.y >= 0.02, 'Diving slam tip clamped cleanly above floor');
}

// 4. Anatomical Arm, Elbow & Hilt Integrity Check across Studio Default (1H+Scabbard) & ALL 30 Stances
{
    const wpPos = (o) => { const v = new THREE.Vector3(); o.getWorldPosition(v); return v; };
    const stCtrl = KinematicsBridge.createController(THREE, { scene: new THREE.Scene(), weaponType: 'sword_1h', offHandType: 'scabbard', weaponStanceEnabled: true });
    for (let f = 0; f < 20; f++) stCtrl.stepFromInput(1 / 60, {});
    const lElDef = wpPos(stCtrl.rig.leftArm.elbow);
    const rElDef = wpPos(stCtrl.rig.rightArm.elbow);
    const rHdDef = wpPos(stCtrl.rig.rightArm.hand);
    assert.ok(lElDef.z >= -0.02, `Studio default left elbow must not bend backwards behind hip (z=${lElDef.z.toFixed(3)})`);
    assert.ok(rElDef.x < -0.10 && rHdDef.x < -0.10, `Studio default right arm must stay naturally on right side (x=${rHdDef.x.toFixed(3)})`);

    for (const [wType, cat] of [['sword_1h', 'katana'], ['sword_2h', 'greatsword']]) {
        stCtrl.setWeapon(wType); stCtrl.setOffHand('none');
        for (const st of WEAPON_IDLE_STANCES[cat]) {
            stCtrl.setWeaponStance(st.id);
            for (let f = 0; f < 24; f++) stCtrl.stepFromInput(1 / 60, {});
            const lSh = wpPos(stCtrl.rig.leftArm.shoulder), lEl = wpPos(stCtrl.rig.leftArm.elbow), lHd = wpPos(stCtrl.rig.leftArm.hand);
            const rEl = wpPos(stCtrl.rig.rightArm.elbow);
            assert.ok(lEl.x >= -0.02, `${cat}.${st.id} left elbow crossed past midline onto right side (${lEl.x.toFixed(3)})`);
            assert.ok(rEl.x <= 0.02, `${cat}.${st.id} right elbow crossed past midline onto left side (${rEl.x.toFixed(3)})`);
            if (st.twoHandW > 0.5) {
                const pom = wType === 'sword_2h' ? stCtrl.rig.pommelGrip2H : stCtrl.rig.pommelGrip1H;
                const pm = wpPos(pom);
                assert.ok(lHd.distanceTo(pm) < 0.03, `${cat}.${st.id} off-hand must grip pommel cleanly`);
                assert.ok(lEl.z >= Math.min(lSh.z, lHd.z) - 0.08, `${cat}.${st.id} left elbow bent backwards (${lEl.z.toFixed(3)})`);
            }
        }
    }
}

// 5. Regression check: Full Sprint locomotion remains clean & untouched
ctrl.setWeaponStance('chudan');
for (let i = 0; i < 60; i++) {
    const tel = ctrl.stepFromInput(1 / 60, { fwdInput: 1, rightInput: 0, cameraYaw: 0, isRunning: true });
    assert.ok(Number.isFinite(tel.speed) && Number.isFinite(tel.pelvisY));
}
assert.ok(ctrl.state.vel.length() > 4.5, 'Sprint velocity preserved with weapon stance module active');

// Regression check: stationary idle across all 30 stances (flat + curb/slope) must settle cleanly with zero repeated tiptoe stepping
for (const sampleH of [() => 0, (x) => (x > 0.12 ? 0.50 : 0)]) {
    const idleCtrl = KinematicsBridge.createController(THREE, { scene: new THREE.Scene(), weaponType: 'sword_1h', weaponStanceEnabled: true, canonicalMotionMode: false, sampleHeight: sampleH });
    for (const [wType, cat] of [['sword_1h', 'katana'], ['sword_2h', 'greatsword']]) {
        idleCtrl.setWeapon(wType);
        for (const st of WEAPON_IDLE_STANCES[cat]) {
            idleCtrl.setWeaponStance(st.id);
            for (let f = 0; f < 18; f++) idleCtrl.stepFromInput(1 / 60, { fwdInput: 1, cameraYaw: 0 });
            let settleAfterSettle = 0;
            for (let f = 0; f < 150; f++) {
                idleCtrl.stepFromInput(1 / 60, { fwdInput: 0, cameraYaw: 0 });
                if (f >= 60 && (idleCtrl.lFoot.settleActive || idleCtrl.rFoot.settleActive)) settleAfterSettle++;
            }
            assert.equal(settleAfterSettle, 0, `${cat}.${st.id} must not loop settle steps while standing still (got ${settleAfterSettle})`);
            if (!st.footPitchL) assert.ok(Math.abs(idleCtrl.lFoot.footPitch) < 0.02, `${cat}.${st.id} L foot must stay flat when stationary`);
            if (!st.footPitchR) assert.ok(Math.abs(idleCtrl.rFoot.footPitch) < 0.02, `${cat}.${st.id} R foot must stay flat when stationary`);
        }
    }
}

// 5. Regression check: Updated Walking, Standing Sprint, Crouch-Run & Arm/Off-hand Postures (Studio & Beta external)
{
    const pCtrl = KinematicsBridge.createController(THREE, { scene: new THREE.Scene(), weaponType: 'unarmed', weaponStanceEnabled: true });
    for (let f = 0; f < 25; f++) pCtrl.stepFromInput(1 / 60, {});
    const idleTel = pCtrl.getTelemetry();
    assert.ok(idleTel.pelvisY >= 0.935 && Math.abs(Number(idleTel.leanDeg)) < 1.5, `Unarmed idle must stand proud & upright (pelvisY=${idleTel.pelvisY.toFixed(3)}, lean=${idleTel.leanDeg})`);

    for (let f = 0; f < 50; f++) pCtrl.stepFromInput(1 / 60, { fwdInput: 1, cameraYaw: 0, isRunning: false });
    const walkTel = pCtrl.getTelemetry();
    assert.ok(walkTel.pelvisY >= 0.895 && walkTel.pelvisY <= 0.955, `Walk pelvis height must stay upright (got ${walkTel.pelvisY.toFixed(3)}m)`);
    assert.ok(Number(walkTel.leanDeg) >= 1.5 && Number(walkTel.leanDeg) <= 5.5, `Walk torso lean must maintain crisp poise (~2.6deg, got ${walkTel.leanDeg}deg)`);

    for (let f = 0; f < 60; f++) pCtrl.stepFromInput(1 / 60, { fwdInput: 1, cameraYaw: 0, isRunning: true });
    const sprintTel = pCtrl.getTelemetry();
    assert.ok(sprintTel.pelvisY >= 0.81 && sprintTel.pelvisY <= 0.91, `Standing sprint must use taller athletic hip height (got ${sprintTel.pelvisY.toFixed(3)}m)`);
    assert.ok(Number(sprintTel.leanDeg) >= 9.0 && Number(sprintTel.leanDeg) <= 16.0, `Standing sprint lean must stay ~12deg (got ${sprintTel.leanDeg}deg)`);

    pCtrl.state.crouchEnabled = true;
    for (let f = 0; f < 60; f++) pCtrl.stepFromInput(1 / 60, { fwdInput: 1, cameraYaw: 0, isRunning: true });
    const crTel = pCtrl.getTelemetry();
    assert.ok(crTel.pelvisY < 0.76, `Crouch-run must engage low-slung bounding drop (got ${crTel.pelvisY.toFixed(3)}m)`);

    pCtrl.state.crouchEnabled = false;
    pCtrl.setWeapon('sword_1h');
    pCtrl.setWeaponStance('bankai');
    for (let f = 0; f < 30; f++) pCtrl.stepFromInput(1 / 60, {});
    const lHandWorld = pCtrl.rig.leftArm.hand.getWorldPosition(new THREE.Vector3());
    const lHandLocal = pCtrl.rig.chest.worldToLocal(lHandWorld.clone());
    assert.ok(lHandLocal.x > 0.18 && lHandWorld.y < 1.05, `1H hanging off-hand arm must relax cleanly beside left torso (got local x=${lHandLocal.x.toFixed(3)}, world y=${lHandWorld.y.toFixed(3)})`);

    // Beta external walk -> sprint parity
    const bCtrl = KinematicsBridge.createController(THREE, { scene: new THREE.Scene(), weaponType: 'sword_2h', weaponStanceEnabled: true });
    bCtrl.setWeaponStance('shoulder');
    for (let f = 1; f <= 35; f++) bCtrl.stepFromExternal(1 / 60, { x: 0, z: 0.038 * f, yaw: 0, isRunning: false });
    const bWalk = bCtrl.getTelemetry();
    assert.ok(bWalk.runBlend < 0.25 && bWalk.pelvisY >= 0.87, `Beta external walk must preserve upright walk posture (runBlend=${bWalk.runBlend.toFixed(2)}, pelvisY=${bWalk.pelvisY.toFixed(3)})`);
}

console.log('✅ All 30 Weapon Stances, 30 Stance Openers, SO(3) Spring & Weighted Swing checks passed!');
