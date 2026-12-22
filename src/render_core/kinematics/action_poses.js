// ============================================================================
// Dark Forest Engine - Action, Traversal, Carry, Roll & Combat Keyframe Kernel
// Derived from Canonical Reference Sheets:
//  1. Meshy_AI_Anime Weapon Locomotion Postures Strip.png
//  2. Meshy_AI_Combat Melee and Archery Keyframes Strip.png
//  3. Meshy_AI_Light Melee Spear and Shield Keyframes.png
//  4. Meshy_AI_Locomotion and Stealth Traversal.png
//  5. Meshy_AI_Parkour and Heavy Object Interaction.png
//  6. Meshy_AI_Souls Like Dodge Roll Jump Keyframes.png
// Pure JS / Zero DOM / Zero Three.js — Headless & Multi-Century Safe
// File: src/render_core/kinematics/action_poses.js
// ============================================================================

function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function lerpNum(a, b, t) {
    return a + (b - a) * t;
}

function smooth01(t) {
    const x = clamp01(t);
    return x * x * (3 - 2 * x);
}

function lerp3(a, b, t) {
    return [lerpNum(a[0], b[0], t), lerpNum(a[1], b[1], t), lerpNum(a[2], b[2], t)];
}

function sample3Keys(keys, u) {
    if (!keys || !keys.length) return [0, 0, 0];
    if (u <= keys[0][0]) return keys[0][1].slice();
    const last = keys[keys.length - 1];
    if (u >= last[0]) return last[1].slice();
    for (let i = 0; i < keys.length - 1; i++) {
        const [u0, v0] = keys[i];
        const [u1, v1] = keys[i + 1];
        if (u >= u0 && u <= u1) {
            return lerp3(v0, v1, smooth01((u - u0) / Math.max(1e-5, u1 - u0)));
        }
    }
    return last[1].slice();
}

export const ACTION_ATTACK_CATALOG = Object.freeze({
    heavy_overhead_cleave: {
        id: 'heavy_overhead_cleave', label: 'Heavy Overhead Cleave',
        weaponType: 'sword_2h', duration: 1.00, impactAt: 0.40, damage: 76,
        sheetRef: 'Meshy_AI_Combat Melee and Archery Keyframes Strip.png'
    },
    heavy_horizontal_sweep: {
        id: 'heavy_horizontal_sweep', label: 'Heavy Horizontal Sweep',
        weaponType: 'sword_2h', duration: 1.00, impactAt: 0.40, damage: 70,
        sheetRef: 'Meshy_AI_Combat Melee and Archery Keyframes Strip.png'
    },
    recurve_bow_archery: {
        id: 'recurve_bow_archery', label: 'Recurve Bow Draw & Release',
        weaponType: 'unarmed', duration: 0.85, impactAt: 0.51, damage: 64, bowVisible: true,
        sheetRef: 'Meshy_AI_Combat Melee and Archery Keyframes Strip.png'
    },
    dual_daggers_cross: {
        id: 'dual_daggers_cross', label: 'Dual Daggers Cross-Slash',
        weaponType: 'dagger_1h', offHandType: 'dagger', duration: 0.45, impactAt: 0.33, damage: 46,
        sheetRef: 'Meshy_AI_Light Melee Spear and Shield Keyframes.png'
    },
    spear_piston_thrust: {
        id: 'spear_piston_thrust', label: 'Spear Piston Thrust',
        weaponType: 'spear', duration: 0.55, impactAt: 0.35, damage: 58,
        sheetRef: 'Meshy_AI_Light Melee Spear and Shield Keyframes.png'
    },
    shield_bash_riposte: {
        id: 'shield_bash_riposte', label: 'Shield Bash + Riposte',
        weaponType: 'sword_1h', offHandType: 'shield', duration: 0.80, impactAt: 0.25, damage: 54,
        sheetRef: 'Meshy_AI_Light Melee Spear and Shield Keyframes.png'
    }
});

export const ANIME_LOCOMOTION_POSTURES = Object.freeze({
    kirito_1h: {
        id: 'kirito_1h', label: 'Kirito Aincrad 1H', walkLeanRad: 0.14, runLeanRad: 0.50,
        walkHandR: [0.23, -0.34, 0.04], runHandR: [0.24, -0.18, -0.30],
        walkHandL: [-0.23, -0.36, 0.06], runHandL: [-0.22, -0.22, -0.24],
        walkBlade: [-0.18, -0.45, -0.86], runBlade: [-0.14, -0.12, -0.98]
    },
    dual_wings_dagger: {
        id: 'dual_wings_dagger', label: 'Black Swordsman Dual Wings', walkLeanRad: 0.16, runLeanRad: 0.52,
        walkHandR: [0.25, -0.30, -0.02], runHandR: [0.30, -0.16, -0.32],
        walkHandL: [-0.25, -0.30, -0.02], runHandL: [-0.30, -0.16, -0.32],
        walkBlade: [0.24, -0.52, -0.82], runBlade: [0.22, -0.14, -0.96]
    },
    heavy_2h_drag: {
        id: 'heavy_2h_drag', label: '2H Shoulder / Low Drag', walkLeanRad: 0.14, runLeanRad: 0.44,
        walkHandR: [0.20, 0.04, 0.14], runHandR: [0.24, -0.20, -0.18],
        walkHandL: [-0.22, -0.32, 0.10], runHandL: [-0.24, -0.14, 0.22],
        walkBlade: [-0.36, 0.52, -0.77], runBlade: [-0.24, -0.20, -0.95]
    },
    spear_tuck: {
        id: 'spear_tuck', label: 'Spear Low-Tuck Sprint', walkLeanRad: 0.15, runLeanRad: 0.50,
        walkHandR: [0.20, -0.18, 0.22], runHandR: [0.22, -0.14, 0.10],
        walkHandL: [-0.20, -0.14, 0.26], runHandL: [-0.20, -0.12, 0.26],
        walkBlade: [0.02, -0.34, 0.94], runBlade: [0.02, -0.06, 0.99]
    },
    shield_wedge: {
        id: 'shield_wedge', label: 'Shield Wedge + Trail Blade', walkLeanRad: 0.15, runLeanRad: 0.48,
        walkHandR: [0.24, -0.30, 0.00], runHandR: [0.26, -0.20, -0.26],
        walkHandL: [-0.18, -0.08, 0.30], runHandL: [-0.16, -0.04, 0.34],
        walkBlade: [-0.14, -0.40, -0.90], runBlade: [-0.16, -0.14, -0.97]
    }
});

export function evalAnimeLocomotionPosture(weaponType = 'sword_1h', offHandType = 'none', runBlend = 0, speed = 0, phase = 0) {
    let key = 'kirito_1h';
    if (offHandType === 'shield') key = 'shield_wedge';
    else if (offHandType === 'dagger' || weaponType === 'dagger_1h') key = 'dual_wings_dagger';
    else if (weaponType === 'spear') key = 'spear_tuck';
    else if (weaponType === 'sword_2h' || weaponType === 'axe_2h' || weaponType === 'warhammer_2h') key = 'heavy_2h_drag';
    const p = ANIME_LOCOMOTION_POSTURES[key];
    const rb = clamp01(runBlend);
    const mv = clamp01(speed / 2.2);
    const osc = Math.sin(phase) * 0.055 * mv;
    const walkHL = p.walkHandL || [-0.23, -0.36, 0.06];
    const handR = lerp3([p.walkHandR[0], p.walkHandR[1] + osc * 0.3, p.walkHandR[2] - osc], [p.runHandR[0], p.runHandR[1] + osc * 0.5, p.runHandR[2] - osc], rb);
    const handL = lerp3([walkHL[0], walkHL[1] - osc * 0.3, walkHL[2] + osc], [p.runHandL[0], p.runHandL[1] - osc * 0.5, p.runHandL[2] + osc], rb);
    return {
        postureId: p.id,
        leanRad: lerpNum(p.walkLeanRad * mv, p.runLeanRad, rb),
        handR,
        handL,
        poleR: [0.68, -0.42, -0.58],
        poleL: [-0.68, -0.42, -0.58],
        bladeDir: lerp3(p.walkBlade, p.runBlade, rb),
        comDeltaY: lerpNum(0.02, 0.015, rb)
    };
}

export function evalActionAttackPose(moveId, tNorm) {
    const def = ACTION_ATTACK_CATALOG[moveId] || ACTION_ATTACK_CATALOG.heavy_overhead_cleave;
    const t = clamp01(tNorm);
    const out = {
        moveId: def.id, t, phaseLabel: def.label,
        handR: [0.16, -0.08, 0.34], handL: [-0.16, -0.08, 0.32],
        poleR: [0.68, -0.45, -0.25], poleL: [-0.68, -0.45, -0.25],
        bladeDir: [0, 0.25, 0.96], twoHandW: 1.0,
        bowVisible: Boolean(def.bowVisible), bowDrawFrac: 0,
        shieldFwdPush: 0, offHandSlash: 0,
        torsoPitch: 0.06, torsoYaw: 0, torsoRoll: 0, pelvisDrop: 0.04,
        isImpact: false, isHitStop: false, eventTag: null
    };

    if (def.id === 'heavy_overhead_cleave') {
        out.handR = sample3Keys([[0.00, [0.12, 0.36, -0.04]], [0.25, [0.06, 0.44, 0.04]], [0.40, [0.06, -0.18, 0.48]], [0.65, [0.08, -0.28, 0.42]], [1.00, [0.08, -0.08, 0.34]]], t);
        out.bladeDir = sample3Keys([[0.00, [-0.1, 0.65, -0.75]], [0.25, [0, 0.92, 0.38]], [0.40, [0, -0.22, 0.97]], [0.65, [0, -0.52, 0.85]], [1.00, [-0.08, 0.34, 0.94]]], t);
        out.torsoYaw = lerpNum(-0.32, 0.22, smooth01((t - 0.15) / 0.35));
        out.torsoPitch = lerpNum(-0.14, 0.34, smooth01((t - 0.22) / 0.26));
        out.pelvisDrop = t < 0.25 ? 0.10 : (t < 0.65 ? 0.14 : 0.04);
        out.isHitStop = t >= 0.38 && t <= 0.43;
        out.isImpact = t >= 0.40;
        if (t >= 0.40) out.eventTag = 'ACTION_HEAVY_CLEAVE_IMPACT';
        out.phaseLabel = t < 0.25 ? 'K1: COIL' : (t < 0.40 ? 'K2: RELEASE' : (t < 0.65 ? 'K3-4: IMPACT/OVERSHOOT' : 'K5: SETTLE'));
    } else if (def.id === 'heavy_horizontal_sweep') {
        out.handR = sample3Keys([[0.00, [0.34, 0.02, -0.06]], [0.25, [0.38, 0.06, 0.12]], [0.40, [-0.06, 0.04, 0.48]], [0.65, [-0.32, -0.04, 0.22]], [1.00, [0.08, -0.08, 0.34]]], t);
        out.bladeDir = sample3Keys([[0.00, [0.85, 0.15, -0.50]], [0.25, [0.94, 0.05, 0.34]], [0.40, [-0.15, 0.02, 0.98]], [0.65, [-0.88, -0.08, 0.46]], [1.00, [-0.12, 0.34, 0.93]]], t);
        out.torsoYaw = lerpNum(-0.48, 0.56, smooth01((t - 0.20) / 0.35));
        out.torsoPitch = 0.14;
        out.pelvisDrop = 0.08;
        out.isHitStop = t >= 0.38 && t <= 0.43;
        out.isImpact = t >= 0.40;
        if (t >= 0.40) out.eventTag = 'ACTION_SWEEP_IMPACT';
        out.phaseLabel = t < 0.25 ? 'K1: LATERAL COIL' : (t < 0.40 ? 'K2: UNWIND' : (t < 0.65 ? 'K3-4: SWEEP HIT' : 'K5: RECOVER'));
    } else if (def.id === 'recurve_bow_archery') {
        const draw = t < 0.50 ? smooth01(t / 0.50) : (t < 0.52 ? 1.0 - smooth01((t - 0.50) / 0.02) : 0);
        const recoil = t >= 0.51 ? Math.exp(-(t - 0.51) * 9.5) * Math.sin((t - 0.51) * 18.0) : 0;
        out.twoHandW = 0.0;
        out.bowVisible = true;
        out.bowDrawFrac = draw;
        out.handL = [-0.04 + recoil * 0.04, 0.05 + recoil * 0.05, 0.52 - recoil * 0.05];
        out.handR = [
            lerpNum(0.06, 0.14, draw) + (t >= 0.51 ? 0.16 * Math.exp(-(t - 0.51) * 5.0) : 0),
            lerpNum(0.02, 0.07, draw) + (t >= 0.51 ? 0.04 * Math.exp(-(t - 0.51) * 5.0) : 0),
            lerpNum(0.46, 0.16, draw) - (t >= 0.51 ? 0.18 * Math.exp(-(t - 0.51) * 6.0) : 0)
        ];
        out.poleL = [-0.72, -0.18, 0.15];
        out.poleR = [0.78, 0.18, -0.45];
        out.torsoYaw = lerpNum(-0.18, -0.48, draw);
        out.torsoPitch = 0.04 - recoil * 0.08;
        out.isImpact = t >= 0.51;
        if (t >= 0.51) out.eventTag = 'ARCHERY_ARROW_RELEASED';
        out.phaseLabel = t < 0.48 ? `BOW: DRAW (${Math.round(draw * 100)}%)` : (t < 0.53 ? 'BOW: ZERO-DRIFT SNAP!' : 'BOW: RECOIL');
    } else if (def.id === 'dual_daggers_cross') {
        out.twoHandW = 0.0;
        out.handR = sample3Keys([[0.00, [0.24, -0.16, 0.16]], [0.33, [0.06, -0.02, 0.54]], [0.66, [0.26, -0.10, 0.12]], [1.00, [0.22, -0.14, 0.24]]], t);
        out.handL = sample3Keys([[0.00, [-0.24, -0.16, 0.16]], [0.33, [-0.30, -0.10, 0.06]], [0.66, [0.04, 0.06, 0.52]], [1.00, [-0.22, -0.14, 0.24]]], t);
        out.bladeDir = sample3Keys([[0.00, [0.1, -0.2, 0.96]], [0.33, [0, 0, 1]], [0.66, [-0.4, 0.1, 0.9]], [1.00, [0, 0.15, 0.98]]], t);
        out.torsoYaw = t < 0.5 ? lerpNum(-0.28, 0.34, t * 2) : lerpNum(0.34, -0.36, (t - 0.5) * 2);
        out.torsoPitch = 0.22;
        out.pelvisDrop = 0.14;
        out.offHandSlash = t >= 0.45 && t <= 0.78 ? 1 : 0;
        out.isImpact = t >= 0.33;
        if (t >= 0.33) out.eventTag = 'DUAL_DAGGER_CROSS_HIT';
        out.phaseLabel = t < 0.33 ? 'DAGGER: COIL/STAB' : (t < 0.68 ? 'DAGGER: CROSS-SLASH' : 'DAGGER: RESET');
    } else if (def.id === 'spear_piston_thrust') {
        out.twoHandW = 0.90;
        out.handR = sample3Keys([[0.00, [0.18, -0.06, 0.02]], [0.36, [0.18, -0.06, -0.06]], [0.64, [0.06, -0.02, 0.52]], [1.00, [0.14, -0.08, 0.24]]], t);
        out.handL = [out.handR[0] - 0.16, out.handR[1] + 0.02, out.handR[2] + 0.24];
        out.bladeDir = [0.0, 0.02, 0.999];
        out.torsoYaw = lerpNum(-0.34, 0.24, smooth01((t - 0.32) / 0.32));
        out.torsoPitch = lerpNum(0.08, 0.24, smooth01((t - 0.32) / 0.32));
        out.pelvisDrop = 0.09;
        out.isHitStop = t >= 0.60 && t <= 0.66;
        out.isImpact = t >= 0.62;
        if (t >= 0.62) out.eventTag = 'SPEAR_PISTON_IMPACT';
        out.phaseLabel = t < 0.36 ? 'SPEAR: RETRACT' : (t < 0.66 ? 'SPEAR: PISTON THRUST' : 'SPEAR: RECOVER');
    } else if (def.id === 'shield_bash_riposte') {
        out.twoHandW = 0.0;
        out.handL = sample3Keys([[0.00, [-0.12, 0.02, 0.32]], [0.19, [-0.14, 0.04, 0.34]], [0.44, [-0.04, 0.06, 0.54]], [0.69, [-0.26, -0.04, 0.22]], [1.00, [-0.16, 0.02, 0.34]]], t);
        out.handR = sample3Keys([[0.00, [0.22, -0.14, 0.12]], [0.44, [0.28, -0.08, -0.04]], [0.69, [0.02, 0.08, 0.52]], [1.00, [0.20, -0.12, 0.22]]], t);
        out.bladeDir = sample3Keys([[0.00, [0.2, 0.2, 0.95]], [0.44, [0.3, -0.1, 0.94]], [0.69, [-0.35, 0.15, 0.92]], [1.00, [0.1, 0.3, 0.94]]], t);
        out.shieldFwdPush = t >= 0.19 && t <= 0.48 ? 1.0 : 0.0;
        out.torsoYaw = t < 0.44 ? -0.22 : lerpNum(-0.22, 0.34, smooth01((t - 0.44) / 0.25));
        out.torsoPitch = 0.14;
        out.pelvisDrop = 0.08;
        out.isImpact = t >= 0.32;
        if (t >= 0.32 && t < 0.55) out.eventTag = 'SHIELD_BASH_STUN';
        else if (t >= 0.65) out.eventTag = 'SHIELD_RIPOSTE_HIT';
        out.phaseLabel = t < 0.19 ? 'SHIELD: BRACE' : (t < 0.44 ? 'SHIELD: BASH STUN' : (t < 0.72 ? 'SHIELD: RIPOSTE' : 'SHIELD: PHALANX'));
    }
    return out;
}

export function evalProneCrawlCycle(phase = 0, moveWeight = 0) {
    const mw = clamp01(moveWeight);
    const s = Math.sin(phase) * mw;
    const c = Math.cos(phase) * mw;
    return {
        pelvisY: 0.25 + Math.abs(c) * 0.01,
        pelvisPitch: 1.24,
        pelvisRoll: s * 0.14,
        pelvisYawOffset: -s * 0.12,
        headLoSPitch: -0.78, // Raise head for Line-of-Sight (Sheet 4 Sec 3)
        // Contralateral: L-Elbow Pull + R-Knee Drive <-> R-Elbow Pull + L-Knee Drive
        lArmFwd: 0.34 + s * 0.22,
        rArmFwd: 0.34 - s * 0.22,
        lArmUp: 0.06 + Math.max(0, c) * 0.06,
        rArmUp: 0.06 + Math.max(0, -c) * 0.06,
        lKneeDrive: 0.16 - s * 0.24,
        rKneeDrive: 0.16 + s * 0.24,
        lFootLift: Math.max(0, -c) * 0.09,
        rFootLift: Math.max(0, c) * 0.09
    };
}

export function evalWallRunCycle(phase = 0, wallSide = 1, bankRad = 0.436) {
    const side = wallSide >= 0 ? 1 : -1;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    return {
        rollBankRad: -side * Math.abs(bankRad), // ~25 deg bank away from wall
        torsoPitch: 0.24,
        innerArmWallBrace: [side * 0.24, 0.12 + c * 0.08, 0.18 + s * 0.12],
        outerArmSwing: [-side * 0.28, -0.14 - c * 0.12, 0.12 - s * 0.22],
        lFootStrideZ: s * 0.42,
        rFootStrideZ: -s * 0.42,
        lFootLiftY: Math.max(0, c) * 0.22,
        rFootLiftY: Math.max(0, -c) * 0.22,
        footBankRoll: side * 0.55
    };
}

export const CARRY_MODES = Object.freeze({
    NONE: 'none',
    OBJECT_FRONT: 'object_front',
    BODY_SHOULDER: 'body_shoulder'
});

export function evalCarryLocomotion(mode = 'none', phase = 0, moveWeight = 0, pickupU = 1.0) {
    const pU = clamp01(pickupU);
    const mv = clamp01(moveWeight);
    const s = Math.sin(phase) * mv;
    const bounce = Math.abs(Math.cos(phase)) * 0.03 * mv; // Damped bounce (deltaY ~ 0.06m vs 0.18m free)
    const inPickup = pU < 0.99;
    const squatW = inPickup ? Math.sin(Math.PI * smooth01(pU)) : 0;

    if (mode === CARRY_MODES.BODY_SHOULDER) {
        return {
            mode,
            active: true,
            speedMult: 0.62,
            strideMult: 0.68,
            pelvisDrop: 0.06 + squatW * 0.34,
            torsoPitch: 0.18 + squatW * 0.38,
            torsoRoll: -0.10, // Counter-balance weight on right shoulder
            comRearShift: -0.05,
            pelvisBounce: bounce,
            handR: lerp3([0.22, 0.16, 0.08], [0.16, -0.44, 0.28], squatW), // Hooked over shoulder holding torso/legs
            handL: lerp3([-0.14, 0.02, 0.24], [-0.16, -0.44, 0.28], squatW),
            poleR: [0.76, 0.05, -0.25],
            poleL: [-0.62, -0.45, -0.22],
            armOsc: s * 0.02
        };
    }
    if (mode === CARRY_MODES.OBJECT_FRONT) {
        return {
            mode,
            active: true,
            speedMult: 0.66,
            strideMult: 0.72,
            pelvisDrop: 0.05 + squatW * 0.38,
            torsoPitch: 0.10 + squatW * 0.26, // Deadlift flat-back squat (0-15 deg)
            torsoRoll: s * 0.04,
            comRearShift: -0.04,
            pelvisBounce: bounce,
            handR: lerp3([0.16, -0.08, 0.32], [0.16, -0.46, 0.30], squatW),
            handL: lerp3([-0.16, -0.08, 0.32], [-0.16, -0.46, 0.30], squatW),
            poleR: [0.68, -0.42, -0.24],
            poleL: [-0.68, -0.42, -0.24],
            armOsc: s * 0.015
        };
    }
    return { mode: CARRY_MODES.NONE, active: false, speedMult: 1.0, strideMult: 1.0, pelvisDrop: 0, torsoPitch: 0, torsoRoll: 0, comRearShift: 0, pelvisBounce: 0 };
}

export function evalDodgeRollKeyframes(timeSec = 0, duration = 0.95) {
    const dur = Math.max(0.45, Number(duration) || 0.95);
    const t = clamp01(timeSec / dur);
    const iFramesActive = timeSec >= 0.10 && timeSec <= 0.32; // 12f invulnerability window (0.10-0.32s)
    const vulnerableRecovery = timeSec > 0.70;
    let phase = 'anticipation', hipDrop = 0, rollSpinAngle = 0, torsoPitch = 0.2, fwdFrac = 0, tuckBlend = 0;

    if (t < 0.11) {
        const u = smooth01(t / 0.11);
        phase = 'anticipation';
        hipDrop = -0.34 * u;
        torsoPitch = 0.55 * u;
        fwdFrac = 0.06 * u;
        tuckBlend = 0.45 * u;
    } else if (t < 0.32) {
        const u = (t - 0.11) / 0.21;
        phase = 'roll_apex';
        hipDrop = lerpNum(-0.34, -0.42, smooth01(u));
        rollSpinAngle = u * Math.PI * 0.85;
        torsoPitch = 1.25; // C-shape spine tuck (65-75 deg)
        fwdFrac = lerpNum(0.06, 0.38, u);
        tuckBlend = 1.0;
    } else if (t < 0.53) {
        const u = (t - 0.32) / 0.21;
        phase = 'shoulder_roll';
        hipDrop = lerpNum(-0.42, -0.44, Math.sin(Math.PI * u));
        rollSpinAngle = lerpNum(Math.PI * 0.85, Math.PI * 1.85, u);
        torsoPitch = 1.20;
        fwdFrac = lerpNum(0.38, 0.78, u);
        tuckBlend = 1.0;
    } else if (t < 0.74) {
        const u = smooth01((t - 0.53) / 0.21);
        phase = 'uncoil_plant';
        hipDrop = lerpNum(-0.42, -0.18, u);
        rollSpinAngle = lerpNum(Math.PI * 1.85, Math.PI * 2.0, u);
        torsoPitch = lerpNum(1.10, 0.34, u);
        fwdFrac = lerpNum(0.78, 0.96, u);
        tuckBlend = 1.0 - u;
    } else {
        const u = smooth01((t - 0.74) / 0.26);
        phase = 'recovery_lag';
        hipDrop = lerpNum(-0.18, -0.05, u);
        rollSpinAngle = Math.PI * 2.0;
        torsoPitch = lerpNum(0.34, 0.08, u);
        fwdFrac = lerpNum(0.96, 1.00, u);
        tuckBlend = 0;
    }
    return { t, phase, iFramesActive, vulnerableRecovery, hipDrop, rollSpinAngle, torsoPitch, fwdFrac, tuckBlend };
}

export const ActionPosesEngine = {
    ACTION_ATTACK_CATALOG,
    ANIME_LOCOMOTION_POSTURES,
    CARRY_MODES,
    evalAnimeLocomotionPosture,
    evalActionAttackPose,
    evalProneCrawlCycle,
    evalWallRunCycle,
    evalCarryLocomotion,
    evalDodgeRollKeyframes
};

export default ActionPosesEngine;


