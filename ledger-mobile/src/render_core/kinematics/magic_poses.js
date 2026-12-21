// ============================================================================
// Dark Forest Engine - Procedural Magic Casting & Grand Ritual Kinematics
// Derived from Canonical Reference Sheets:
//  1. Meshy_AI_Magic Casting Keyframes Strip.png (rune_tracing_linear, rune_lock_snap, tally_stick_grip)
//  2. Meshy_AI_Cold Resin Synthesis Keyframes.png (resin_pull_vortex, viscous_tension_snapping)
//  3. Meshy_AI_Slag Weevil Fluid Manipulation Sheet.png (fluid_flow_spine, cauterization_tremor)
//  4. Meshy_AI_Elder Futhark Grand Rituals Sheet.png (scalar_flux_dilation, void_touch_inversion)
// Pure JS / Zero DOM / Zero Three.js — Headless & Multi-Century Safe
// File: src/render_core/kinematics/magic_poses.js
// ============================================================================

function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function lerpNum(a, b, t) {
    return a + (b - a) * t;
}

function smoothstep01(t) {
    const x = clamp01(t);
    return x * x * (3 - 2 * x);
}

function lerpVec3(a, b, t) {
    return [lerpNum(a[0], b[0], t), lerpNum(a[1], b[1], t), lerpNum(a[2], b[2], t)];
}

function sampleVec3Keyframes(keys, u) {
    if (!keys || !keys.length) return [0, 0, 0];
    if (u <= keys[0][0]) return keys[0][1].slice();
    const last = keys[keys.length - 1];
    if (u >= last[0]) return last[1].slice();
    for (let i = 0; i < keys.length - 1; i++) {
        const [u0, v0] = keys[i];
        const [u1, v1] = keys[i + 1];
        if (u >= u0 && u <= u1) {
            const span = Math.max(1e-5, u1 - u0);
            const t = smoothstep01((u - u0) / span);
            return lerpVec3(v0, v1, t);
        }
    }
    return last[1].slice();
}

export const MAGIC_SCHOOL_CATEGORIES = Object.freeze({
    RUNIC: 'RUNIC',
    SIPHON_RESIN: 'SIPHON_RESIN',
    SLAG_FLUID: 'SLAG_FLUID',
    GRAND_RITUAL: 'GRAND_RITUAL'
});

export const MAGIC_POSE_CATALOG = Object.freeze({
    rune_tracing_linear: {
        id: 'rune_tracing_linear',
        label: 'Rune Tracing (Linear)',
        school: MAGIC_SCHOOL_CATEGORIES.RUNIC,
        duration: 1.45,
        loopDefault: false,
        hideWeapons: true,
        sheetRef: 'Meshy_AI_Magic Casting Keyframes Strip.png'
    },
    rune_lock_snap: {
        id: 'rune_lock_snap',
        label: 'Rune Lock Snap (PT Shift)',
        school: MAGIC_SCHOOL_CATEGORIES.RUNIC,
        duration: 1.15,
        loopDefault: false,
        hideWeapons: true,
        sheetRef: 'Meshy_AI_Magic Casting Keyframes Strip.png'
    },
    tally_stick_grip: {
        id: 'tally_stick_grip',
        label: 'Tally Stick Cast Grip',
        school: MAGIC_SCHOOL_CATEGORIES.RUNIC,
        duration: 1.10,
        loopDefault: false,
        hideWeapons: true,
        tallyStickVisible: true,
        sheetRef: 'Meshy_AI_Magic Casting Keyframes Strip.png'
    },
    resin_pull_vortex: {
        id: 'resin_pull_vortex',
        label: 'Resin Pull Vortex (Log Spiral)',
        school: MAGIC_SCHOOL_CATEGORIES.SIPHON_RESIN,
        duration: 1.65,
        loopDefault: false,
        hideWeapons: true,
        sheetRef: 'Meshy_AI_Cold Resin Synthesis Keyframes.png'
    },
    viscous_tension_snapping: {
        id: 'viscous_tension_snapping',
        label: 'Viscous Tension Snap',
        school: MAGIC_SCHOOL_CATEGORIES.SIPHON_RESIN,
        duration: 1.35,
        loopDefault: false,
        hideWeapons: true,
        sheetRef: 'Meshy_AI_Cold Resin Synthesis Keyframes.png'
    },
    fluid_flow_spine: {
        id: 'fluid_flow_spine',
        label: 'Fluid Flow Spine (Serpentine)',
        school: MAGIC_SCHOOL_CATEGORIES.SLAG_FLUID,
        duration: 2.40,
        loopDefault: true,
        hideWeapons: true,
        sheetRef: 'Meshy_AI_Slag Weevil Fluid Manipulation Sheet.png'
    },
    cauterization_tremor: {
        id: 'cauterization_tremor',
        label: 'Cauterization Tremor (28Hz)',
        school: MAGIC_SCHOOL_CATEGORIES.SLAG_FLUID,
        duration: 1.80,
        loopDefault: true,
        hideWeapons: true,
        canisterVisible: true,
        sheetRef: 'Meshy_AI_Slag Weevil Fluid Manipulation Sheet.png'
    },
    scalar_flux_dilation: {
        id: 'scalar_flux_dilation',
        label: 'Scalar Flux Dilation (4x -> 0.25x)',
        school: MAGIC_SCHOOL_CATEGORIES.GRAND_RITUAL,
        duration: 1.85,
        loopDefault: false,
        hideWeapons: true,
        sheetRef: 'Meshy_AI_Elder Futhark Grand Rituals Sheet.png'
    },
    void_touch_inversion: {
        id: 'void_touch_inversion',
        label: 'Void-Touch Joint Inversion',
        school: MAGIC_SCHOOL_CATEGORIES.GRAND_RITUAL,
        duration: 2.10,
        loopDefault: false,
        hideWeapons: true,
        sheetRef: 'Meshy_AI_Elder Futhark Grand Rituals Sheet.png'
    }
});

export const MAGIC_SPELL_ANIM_MAP = Object.freeze({
    stroke:       'rune_lock_snap',
    sky_bolt:     'rune_lock_snap',
    cleave:       'rune_lock_snap',
    illumination: 'tally_stick_grip',
    weave_blue:   'tally_stick_grip',
    weave_purple: 'rune_tracing_linear',
    frost:        'viscous_tension_snapping',
    earth:        'cauterization_tremor',
    blast:        'scalar_flux_dilation',
    singularity:  'void_touch_inversion',
    shrine:       'scalar_flux_dilation',
    shadow_blink: 'void_touch_inversion',
    sensory_void: 'fluid_flow_spine'
});

export function getMagicAnimForSpell(spellId) {
    return MAGIC_SPELL_ANIM_MAP[String(spellId || '')] || 'rune_lock_snap';
}

export const RUNE_TRACE_KEYFRAMES = Object.freeze([
    [0.00, [ 0.08,  0.24, 0.44]], // 1: Start / Apex
    [0.25, [ 0.24, -0.02, 0.45]], // 2: Trace 1 (Right vertex)
    [0.50, [ 0.06, -0.02, 0.46]], // 3: Trace 2 (Cross center)
    [0.75, [-0.10, -0.02, 0.45]], // 4: Trace 3 (Left vertex)
    [1.00, [ 0.08, -0.18, 0.46]]  // 5: Trace End (Base stem)
]);

export const RUNE_LOCK_KEYFRAMES = Object.freeze([
    [0.00, [ 0.06,  0.14, 0.40]], // 1: Prepare
    [0.20, [ 0.20, -0.02, 0.44]], // 2: Final Trace
    [0.40, [ 0.14,  0.04, 0.45]], // 3: Accelerate
    [0.55, [ 0.12,  0.02, 0.50]], // 4: Snap / PT Shift (arm snaps rigid forward)
    [1.00, [ 0.12,  0.02, 0.52]]  // 5: Locked
]);

export const TALLY_GRIP_KEYFRAMES = Object.freeze([
    [0.00, [ 0.20, -0.16, 0.30]], // 1: Open / Reach
    [0.25, [ 0.17, -0.08, 0.35]], // 2: Contact
    [0.50, [ 0.15, -0.02, 0.38]], // 3: Grip
    [0.75, [ 0.14,  0.02, 0.39]], // 4: Tighten
    [1.00, [ 0.14,  0.03, 0.40]]  // 5: Cast Grip (Static)
]);

export function evalLogSpiralTarget(tNorm, opts = {}) {
    const t = clamp01(tNorm);
    const b = Number(opts.spiralRate ?? 0.32);
    const k = Number(opts.easingK ?? 2.9);
    const gamma = Number(opts.easingGamma ?? 1.8);
    const r0 = Number(opts.startRadius ?? 0.38);
    const thetaMax = Number(opts.thetaMax ?? Math.PI * 3.8);

    const theta = thetaMax * t;
    const rDecay = Math.exp(-b * theta);
    const rEase = Math.exp(-k * Math.pow(t, gamma));
    const rNorm = clamp01(0.55 * rDecay + 0.45 * rEase);
    const radius = r0 * rNorm;

    const cx = 0.03;
    const cy = -0.08;
    const cz = 0.36;
    const x = cx + Math.cos(theta) * radius;
    const y = cy + Math.sin(theta) * radius * 0.78 - (1 - t) * 0.10;
    const z = cz + Math.sin(theta * 0.5) * 0.07 + t * 0.04;
    return { rNorm, radius, theta, x, y, z };
}

export function evalViscousTensionCurve(tNorm, opts = {}) {
    const t = clamp01(tNorm);
    const peakT = Number(opts.peakT ?? 0.56);
    const snapT = Number(opts.snapT ?? 0.60);
    const settleVal = Number(opts.settleVal ?? 0.90);
    const zeta = Number(opts.damping ?? 0.70);

    let tension = 0;
    let snapped = false;
    let recoilOffset = 0;

    if (t < peakT) {
        const u = t / Math.max(1e-4, peakT);
        tension = Math.pow(smoothstep01(u), 1.35);
    } else if (t < snapT) {
        const u = (t - peakT) / Math.max(1e-4, snapT - peakT);
        tension = 1.0 - smoothstep01(u);
        snapped = u >= 0.35;
        recoilOffset = -0.14 * smoothstep01(u);
    } else {
        snapped = true;
        const u = (t - snapT) / Math.max(1e-4, 1.0 - snapT);
        const env = Math.exp(-zeta * 5.2 * u);
        tension = settleVal * (1.0 - env * Math.cos(u * Math.PI * 3.0));
        recoilOffset = -0.16 * env * Math.cos(u * Math.PI * 2.5);
    }

    return {
        tension: Number(clamp01(tension).toFixed(4)),
        snapped,
        cavitationTriggered: t >= 0.58,
        recoilOffset
    };
}

export const SPINE_WAVE_PHASE_OFFSETS = Object.freeze({
    pelvis: 0.00,
    lumbar: 0.15,
    thoracic: 0.30,
    cervical: 0.45
});

export function evalSerpentineSpineWave(tNorm, opts = {}) {
    const t = clamp01(tNorm);
    const ampRad = Number(opts.ampRad ?? 0.52);
    const waveAt = (phi) => Math.sin(2 * Math.PI * (t - phi));
    return {
        pelvisRoll: waveAt(SPINE_WAVE_PHASE_OFFSETS.pelvis) * ampRad * 0.45,
        lumbarRoll: waveAt(SPINE_WAVE_PHASE_OFFSETS.lumbar) * ampRad * 0.85,
        thoracicRoll: waveAt(SPINE_WAVE_PHASE_OFFSETS.thoracic) * ampRad * 1.00,
        cervicalRoll: waveAt(SPINE_WAVE_PHASE_OFFSETS.cervical) * ampRad * 0.92,
        lumbarPitch: Math.cos(2 * Math.PI * (t - SPINE_WAVE_PHASE_OFFSETS.lumbar)) * ampRad * 0.32,
        thoracicPitch: Math.cos(2 * Math.PI * (t - SPINE_WAVE_PHASE_OFFSETS.thoracic)) * ampRad * 0.36
    };
}

export function evalScalarFluxScale(tNorm) {
    const t = clamp01(tNorm);
    if (t < 0.80) {
        const s = Math.sin((Math.PI * t) / 0.80);
        return 1.0 + 3.0 * s * s;
    }
    if (t <= 0.83) return 0.25;
    const u = (t - 0.83) / 0.17;
    return lerpNum(0.25, 1.00, smoothstep01(u));
}

export function evalVoidInversionWeight(tNorm) {
    const t = clamp01(tNorm);
    return t <= 0.75 ? clamp01(t / 0.75) : 1.0;
}

export function evalMagicPoseState(moveId, tNorm, clockSec = 0, opts = {}) {
    const def = MAGIC_POSE_CATALOG[moveId] || MAGIC_POSE_CATALOG.rune_tracing_linear;
    const t = clamp01(tNorm);
    const clk = Number(clockSec || 0);

    const out = {
        moveId: def.id,
        school: def.school,
        t,
        phaseLabel: def.label,
        hideWeapons: Boolean(def.hideWeapons),
        tallyStickVisible: Boolean(def.tallyStickVisible),
        canisterVisible: Boolean(def.canisterVisible),
        handR: [0.18, -0.18, 0.34],
        handL: [-0.22, -0.24, 0.20],
        poleR: [0.62, -0.58, -0.25],
        poleL: [-0.62, -0.58, -0.25],
        torsoPitch: 0.02,
        torsoYaw: 0.0,
        torsoRoll: 0.0,
        pelvisDrop: 0.0,
        pelvisHover: 0.0,
        spineWave: null,
        tremorActive: false,
        tremorIntensity: 0.0,
        scalarScale: 1.0,
        voidInversion: 0.0,
        tallyGripWeight: 0.0,
        eventTag: null
    };

    if (def.id === 'rune_tracing_linear') {
        const pt = sampleVec3Keyframes(RUNE_TRACE_KEYFRAMES, t);
        const vibAmp = 0.0055 * (1.0 - 0.35 * t);
        out.handR = [pt[0] + Math.sin(clk * 126.0) * vibAmp, pt[1] + Math.cos(clk * 144.0) * vibAmp, pt[2]];
        out.handL = [-0.24, -0.34, 0.08];
        out.poleR = [0.62, -0.58, -0.25];
        out.phaseLabel = t < 0.25 ? 'RUNE: START' : (t < 0.75 ? 'RUNE: TRACING' : 'RUNE: COMPLETE');
    } else if (def.id === 'rune_lock_snap') {
        const pt = sampleVec3Keyframes(RUNE_LOCK_KEYFRAMES, t);
        const snapBlend = smoothstep01((t - 0.50) / 0.07);
        const vib = t < 0.52 ? Math.sin(clk * 132.0) * 0.004 : 0;
        out.handR = [pt[0] + vib, pt[1], pt[2]];
        out.handL = [-0.24, -0.22 - 0.08 * snapBlend, 0.16];
        out.poleR = lerpVec3([0.62, -0.58, -0.25], [0.88, -0.06, -0.36], snapBlend);
        out.torsoYaw = lerpNum(-0.08, 0.14, snapBlend);
        out.torsoPitch = 0.06 * snapBlend;
        if (t >= 0.55) out.eventTag = 'RUNE_LOCK_ACTIVATED';
        out.phaseLabel = t < 0.40 ? 'RUNE: FINAL TRACE' : (t < 0.55 ? 'RUNE: ACCELERATE' : 'RUNE: PT LOCKED!');
    } else if (def.id === 'tally_stick_grip') {
        const pt = sampleVec3Keyframes(TALLY_GRIP_KEYFRAMES, t);
        out.handR = pt;
        out.handL = [-0.22, -0.30, 0.12];
        out.poleR = [0.58, -0.52, -0.22];
        out.tallyGripWeight = smoothstep01(t / 0.75);
        out.tallyStickVisible = true;
        out.torsoPitch = 0.04 * out.tallyGripWeight;
        out.phaseLabel = t < 0.25 ? 'TALLY: REACH' : (t < 0.75 ? 'TALLY: GRIP TIGHTEN' : 'TALLY: STATIC CAST');
    } else if (def.id === 'resin_pull_vortex') {
        const sp = evalLogSpiralTarget(t, opts);
        const coilW = Math.sin(Math.PI * t);
        out.handR = [sp.x, sp.y, sp.z];
        out.handL = [-sp.x * 0.85, sp.y - 0.04, sp.z - 0.04];
        out.poleR = [0.68, -0.45 + 0.20 * coilW, -0.20];
        out.poleL = [-0.68, -0.45 + 0.20 * coilW, -0.20];
        out.torsoYaw = Math.sin(sp.theta * 0.5) * 0.24 * (1 - t * 0.6);
        out.torsoPitch = 0.08 + 0.10 * coilW;
        out.pelvisDrop = 0.05 * coilW;
        if (t >= 0.72) out.eventTag = 'RESIN_VORTEX_COMPRESSED';
        out.phaseLabel = t < 0.18 ? 'RESIN: ENGAGE' : (t < 0.72 ? 'RESIN: LOG SPIRAL' : 'RESIN: VORTEX HOLD');
    } else if (def.id === 'viscous_tension_snapping') {
        const vt = evalViscousTensionCurve(t, opts);
        const pull = vt.tension;
        out.handR = [
            0.14 + 0.12 * pull + vt.recoilOffset * 0.4,
            -0.24 + 0.30 * pull - vt.recoilOffset * 0.5,
            0.46 - 0.26 * pull - vt.recoilOffset * 0.6
        ];
        out.handL = [
            -0.14 - 0.10 * pull - vt.recoilOffset * 0.4,
            -0.26 + 0.26 * pull - vt.recoilOffset * 0.4,
            0.44 - 0.24 * pull - vt.recoilOffset * 0.5
        ];
        out.poleR = [0.74, -0.30 + 0.22 * pull, -0.35];
        out.poleL = [-0.74, -0.30 + 0.22 * pull, -0.35];
        out.torsoPitch = 0.18 - 0.36 * pull - vt.recoilOffset * 0.85;
        out.pelvisDrop = 0.07 * pull;
        if (vt.cavitationTriggered) out.eventTag = 'RESIN_CAVITATION_BURST';
        out.phaseLabel = t < 0.56 ? `RESIN: STRAIN (${Math.round(pull * 100)}%)` : (t < 0.66 ? 'RESIN: SNAP / CAVITATION!' : 'RESIN: DAMPED SETTLE');
    } else if (def.id === 'fluid_flow_spine') {
        out.spineWave = evalSerpentineSpineWave(t, opts);
        const armCycle = 2 * Math.PI * t;
        out.handR = [0.22 + Math.sin(armCycle) * 0.14, 0.14 + Math.cos(armCycle) * 0.18, 0.32 + Math.sin(armCycle * 0.5) * 0.08];
        out.handL = [-0.22 - Math.cos(armCycle) * 0.12, -0.06 + Math.sin(armCycle) * 0.18, 0.28];
        out.poleR = [0.72, -0.18 + Math.sin(armCycle) * 0.20, -0.22];
        out.poleL = [-0.72, -0.28 + Math.cos(armCycle) * 0.20, -0.22];
        out.torsoYaw = Math.sin(armCycle) * 0.22;
        out.phaseLabel = 'SLAG: SERPENTINE FLOW';
    } else if (def.id === 'cauterization_tremor') {
        out.tremorActive = true;
        out.tremorIntensity = Number(opts.tremorIntensity ?? 1.0);
        out.canisterVisible = true;
        const jx = Math.sin(clk * 28.0 * Math.PI * 2) * 0.006 * out.tremorIntensity;
        const jy = Math.cos(clk * 31.0 * Math.PI * 2) * 0.005 * out.tremorIntensity;
        out.handR = [0.13 + jx, -0.05 + jy, 0.36];
        out.handL = [-0.13 - jx, -0.05 - jy, 0.36];
        out.poleR = [0.76, -0.40, -0.30];
        out.poleL = [-0.76, -0.40, -0.30];
        out.torsoPitch = 0.12;
        out.pelvisDrop = 0.04;
        out.phaseLabel = 'SLAG: 28Hz TREMOR';
    } else if (def.id === 'scalar_flux_dilation') {
        const s = evalScalarFluxScale(t);
        out.scalarScale = s;
        if (t < 0.80) {
            const expU = Math.sin((Math.PI * t) / 0.80);
            out.handR = [0.28 + 0.24 * expU, -0.08 + 0.30 * expU, 0.14 - 0.10 * expU];
            out.handL = [-0.28 - 0.24 * expU, -0.08 + 0.30 * expU, 0.14 - 0.10 * expU];
            out.poleR = [0.65, -0.25 + 0.35 * expU, -0.45];
            out.poleL = [-0.65, -0.25 + 0.35 * expU, -0.45];
            out.torsoPitch = -0.22 * expU;
            out.pelvisHover = 0.12 * expU;
            out.phaseLabel = `RITUAL: DILATE ${s.toFixed(2)}x`;
        } else {
            const colU = smoothstep01((t - 0.80) / 0.20);
            out.handR = [0.10, -0.22, 0.24];
            out.handL = [-0.10, -0.22, 0.24];
            out.poleR = [0.52, -0.68, -0.15];
            out.poleL = [-0.52, -0.68, -0.15];
            out.torsoPitch = lerpNum(0.45, 0.32, colU);
            out.pelvisDrop = lerpNum(0.28, 0.20, colU);
            out.eventTag = 'SCALAR_COLLAPSE_IMPACT';
            out.phaseLabel = t <= 0.84 ? 'RITUAL: 0.25x SNAP!' : 'RITUAL: FETAL IMPACT';
        }
    } else if (def.id === 'void_touch_inversion') {
        const inv = evalVoidInversionWeight(t);
        out.voidInversion = inv;
        out.pelvisHover = 0.16 * inv;
        out.handR = [0.24 + 0.12 * inv, -0.12 + 0.22 * inv, 0.20 + 0.08 * inv];
        out.handL = [-0.24 - 0.12 * inv, -0.12 + 0.22 * inv, 0.20 + 0.08 * inv];
        out.poleR = [0.64, -0.52, -0.28];
        out.poleL = [-0.64, -0.52, -0.28];
        out.torsoPitch = -0.14 * inv;
        if (inv >= 0.99) out.eventTag = 'VOID_INVERSION_LOCKED';
        out.phaseLabel = `VOID: INVERT ${Math.round(inv * 100)}%`;
    }

    return out;
}

export const MagicPosesEngine = {
    SCHOOLS: MAGIC_SCHOOL_CATEGORIES,
    CATALOG: MAGIC_POSE_CATALOG,
    SPELL_MAP: MAGIC_SPELL_ANIM_MAP,
    RUNE_TRACE_KEYFRAMES,
    RUNE_LOCK_KEYFRAMES,
    TALLY_GRIP_KEYFRAMES,
    SPINE_WAVE_PHASE_OFFSETS,
    getMagicAnimForSpell,
    evalLogSpiralTarget,
    evalViscousTensionCurve,
    evalSerpentineSpineWave,
    evalScalarFluxScale,
    evalVoidInversionWeight,
    evalMagicPoseState
};

export default MagicPosesEngine;

