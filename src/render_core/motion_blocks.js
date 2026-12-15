// ============================================================================
// Dark Forest Engine - Shared Modular Motion Blocks & Auto-Scale Engine
// File: src/render_core/motion_blocks.js
// Headless-safe 4-Layer Combinatorial Motion Blocks (Legs x Torso x L-Arm x R-Arm),
// Auto-Scale Cadence Retargeting & Active Balance / Ragdoll Impact Recovery
// ============================================================================

export const MOTION_BLOCK_LIBRARY = Object.freeze({
    legs: [
        { id: 'walk',    label: 'Casual Walk',       desc: 'Balanced natural stride' },
        { id: 'strut',   label: 'Confident Strut',   desc: 'Wide hip sway & crisp plant' },
        { id: 'sprint',  label: 'Fast Jog',          desc: 'High knee lift & forward drive' },
        { id: 'sneak',   label: 'Low Sneak',         desc: 'Bent knees, crouched center' },
        { id: 'stagger', label: 'Stagger Step',      desc: 'Asymmetric uneven recovery' },
        { id: 'idle',    label: 'Idle Weight Shift', desc: 'Subtle stance balance' }
    ],
    torso: [
        { id: 'neutral', label: 'Balanced Core',  desc: 'Natural counter-rotation' },
        { id: 'look',    label: 'Scan Crowd',     desc: 'Active head & chest lookaround' },
        { id: 'lean',    label: 'Forward Drive',  desc: 'Leaning into momentum' },
        { id: 'swagger', label: 'Loose Swagger',  desc: 'Rhythmic shoulder roll' },
        { id: 'alert',   label: 'Startled Check', desc: 'Quick defensive glance' }
    ],
    lArm: [
        { id: 'swing',     label: 'Natural Swing',  desc: 'Counter-phase arm swing' },
        { id: 'briefcase', label: 'Carry Load',     desc: 'Stabilized weighted grip' },
        { id: 'pocket',    label: 'Tucked Hand',    desc: 'Relaxed tucked elbow' },
        { id: 'shield',    label: 'Shield Rain',    desc: 'Raised brow guard' },
        { id: 'gesture',   label: 'Talk Gesture',   desc: 'Expressive mid-height motion' }
    ],
    rArm: [
        { id: 'swing',  label: 'Natural Swing', desc: 'Counter-phase arm swing' },
        { id: 'phone',  label: 'Held to Ear',   desc: 'Hand held to ear / horn' },
        { id: 'wave',   label: 'Hail / Wave',   desc: 'High energetic wave' },
        { id: 'watch',  label: 'Check Ledger',  desc: 'Raised forearm glance' },
        { id: 'coffee', label: 'Hold Lantern',  desc: 'Level gyro-stabilized hand' }
    ]
});

export const ROLE_MOTION_PRESETS = Object.freeze({
    GUARD:           { legs: 'strut',   torso: 'alert',   lArm: 'swing',     rArm: 'swing',  heightScale: 1.06, massScale: 1.15 },
    CARAVAN:         { legs: 'walk',    torso: 'lean',    lArm: 'briefcase', rArm: 'coffee', heightScale: 1.02, massScale: 1.10 },
    PORTER:          { legs: 'walk',    torso: 'lean',    lArm: 'briefcase', rArm: 'swing',  heightScale: 0.98, massScale: 1.18 },
    MERCHANT:        { legs: 'idle',    torso: 'look',    lArm: 'gesture',   rArm: 'watch',  heightScale: 0.97, massScale: 1.08 },
    TAVERN:          { legs: 'idle',    torso: 'swagger', lArm: 'gesture',   rArm: 'coffee', heightScale: 0.96, massScale: 1.12 },
    EMISSARY:        { legs: 'strut',   torso: 'look',    lArm: 'pocket',    rArm: 'watch',  heightScale: 1.03, massScale: 0.92 },
    SPECIALIST:      { legs: 'sneak',   torso: 'alert',   lArm: 'shield',    rArm: 'swing',  heightScale: 0.95, massScale: 0.90 },
    CITIZEN:         { legs: 'walk',    torso: 'neutral', lArm: 'swing',     rArm: 'swing',  heightScale: 1.00, massScale: 1.00 },
    WENDIGO:         { legs: 'stagger', torso: 'lean',    lArm: 'shield',    rArm: 'wave',   heightScale: 1.18, massScale: 1.22 },
    CONTRACT_HUNTER: { legs: 'sprint',  torso: 'alert',   lArm: 'swing',     rArm: 'swing',  heightScale: 1.04, massScale: 0.96 },
    HUNTSMAN:        { legs: 'strut',   torso: 'alert',   lArm: 'shield',    rArm: 'swing',  heightScale: 1.16, massScale: 1.25 }
});

function lerpAngle(cur, target, a) {
    return cur + (target - cur) * a;
}

export const MotionBlocksEngine = {
    version: '1.0.0',

    computeCadenceFactor(heightScale = 1.0, massScale = 1.0) {
        const h = Math.max(0.65, Math.min(1.5, heightScale || 1.0));
        const m = Math.max(0.65, Math.min(1.7, massScale || 1.0));
        return (1.0 / Math.pow(h, 0.55)) * (1.0 / Math.pow(m, 0.22));
    },

    getPresetForRole(role = 'CITIZEN', seed = 0) {
        const base = ROLE_MOTION_PRESETS[role] || ROLE_MOTION_PRESETS.CITIZEN;
        const jitterH = (((seed * 37) % 11) - 5) * 0.014;
        const jitterM = (((seed * 53) % 11) - 5) * 0.016;
        return {
            legs: base.legs,
            torso: base.torso,
            lArm: base.lArm,
            rArm: base.rArm,
            heightScale: Number((base.heightScale + jitterH).toFixed(3)),
            massScale: Number((base.massScale + jitterM).toFixed(3)),
            phaseOffset: (seed * 1.37) % (Math.PI * 2)
        };
    },
    evaluatePose(time, opts = {}) {
        const hScale = opts.heightScale ?? 1.0, mScale = opts.massScale ?? 1.0;
        const legs = opts.isMoving !== false ? (opts.legs || 'walk') : 'idle';
        const torso = opts.torso || 'neutral', lArm = opts.lArm || 'swing', rArm = opts.rArm || 'swing';
        const t = (time * this.computeCadenceFactor(hScale, mScale)) + (opts.phaseOffset || 0);
        const strideAmp = 1.0 / Math.pow(Math.max(0.65, mScale), 0.12);
        let cycleFreq = 4.6, lHipX = 0, rHipX = 0, lKneeX = 0, rKneeX = 0, lAnkleX = 0, rAnkleX = 0, pelvisBob = 0, pelvisYaw = 0, pelvisRoll = 0, pelvisPitch = 0, pelvisLat = 0;

        if (legs === 'walk') {
            const s = Math.sin(t * cycleFreq), c = Math.cos(t * cycleFreq);
            lHipX = s * 0.44 * strideAmp; rHipX = -s * 0.44 * strideAmp;
            lKneeX = Math.max(0, -c) * 0.62 + 0.06; rKneeX = Math.max(0, c) * 0.62 + 0.06;
            lAnkleX = c * 0.28; rAnkleX = -c * 0.28;
            pelvisBob = -Math.pow(s, 2) * 0.032 + 0.018; pelvisYaw = -s * 0.09; pelvisRoll = s * 0.045; pelvisLat = s * 0.022;
        } else if (legs === 'strut') {
            cycleFreq = 4.2; const s = Math.sin(t * cycleFreq), c = Math.cos(t * cycleFreq);
            lHipX = s * 0.52 * strideAmp; rHipX = -s * 0.52 * strideAmp;
            lKneeX = Math.max(0, -c) * 0.72 + 0.04; rKneeX = Math.max(0, c) * 0.72 + 0.04;
            lAnkleX = c * 0.34; rAnkleX = -c * 0.34;
            pelvisBob = -Math.pow(s, 2) * 0.042 + 0.024; pelvisYaw = -s * 0.18; pelvisRoll = s * 0.10; pelvisLat = s * 0.032;
        } else if (legs === 'sprint') {
            cycleFreq = 7.2; const s = Math.sin(t * cycleFreq), c = Math.cos(t * cycleFreq);
            lHipX = s * 0.74 * strideAmp - 0.10; rHipX = -s * 0.74 * strideAmp - 0.10;
            lKneeX = Math.max(0, -c) * 1.15 + 0.15; rKneeX = Math.max(0, c) * 1.15 + 0.15;
            lAnkleX = c * 0.42; rAnkleX = -c * 0.42;
            pelvisBob = Math.abs(c) * 0.07 - 0.04; pelvisPitch = 0.12; pelvisYaw = -s * 0.15; pelvisRoll = s * 0.05; pelvisLat = s * 0.018;
        } else if (legs === 'sneak') {
            cycleFreq = 3.2; const s = Math.sin(t * cycleFreq), c = Math.cos(t * cycleFreq);
            lHipX = -0.35 + s * 0.30; rHipX = -0.35 - s * 0.30;
            lKneeX = 0.62 + Math.max(0, -c) * 0.38; rKneeX = 0.62 + Math.max(0, c) * 0.38;
            pelvisBob = -0.14 + Math.abs(c) * 0.025; pelvisPitch = 0.20;
        } else if (legs === 'stagger') {
            cycleFreq = 3.5; const s = Math.sin(t * cycleFreq), w = Math.sin(t * 1.9);
            lHipX = s * 0.46 + w * 0.14; rHipX = -s * 0.34 - w * 0.10;
            lKneeX = Math.max(0, -Math.cos(t * cycleFreq)) * 0.78 + 0.12; rKneeX = Math.max(0, Math.cos(t * cycleFreq)) * 0.52 + 0.10;
            pelvisBob = Math.sin(t * cycleFreq * 2) * 0.035 - 0.04; pelvisRoll = w * 0.15; pelvisLat = w * 0.03;
        } else {
            const b = Math.sin(t * 1.6);
            lHipX = -0.04; rHipX = 0.05; lKneeX = 0.06; rKneeX = 0.05; pelvisBob = b * 0.012; pelvisRoll = b * 0.04;
        }

        const s = Math.sin(t * cycleFreq);
        let spineX = 0, spineY = 0, spineZ = 0, headX = 0, headY = 0, headZ = 0;
        if (torso === 'neutral') { spineY = s * 0.08; spineX = 0.04; spineZ = -pelvisRoll * 0.55; headY = -s * 0.06; headZ = -pelvisRoll * 0.25; }
        else if (torso === 'look') { spineY = Math.sin(t * 1.1) * 0.16; headY = Math.sin(t * 1.1) * 0.42; headX = Math.sin(t * 2.2) * 0.08; }
        else if (torso === 'lean') { spineX = 0.22; headX = -0.16; spineY = s * 0.12; spineZ = -pelvisRoll * 0.45; }
        else if (torso === 'swagger') { spineZ = s * 0.09; spineY = s * 0.16; headZ = s * 0.08; }
        else if (torso === 'alert') { const snap = Math.tanh(Math.sin(t * 1.8) * 3.0); spineY = snap * 0.20; headY = snap * 0.48; spineX = -0.05; }

        const armClear = 0.07 + (mScale - 1.0) * 0.14;
        let lShX = -s * 0.46, lShZ = -armClear, lElX = -0.22 - Math.max(0, -s) * 0.30;
        if (lArm === 'briefcase') { lShX = -s * 0.12; lShZ = -armClear - 0.10; lElX = -0.12; }
        else if (lArm === 'pocket') { lShX = 0.14; lShZ = -armClear - 0.12; lElX = -0.58; }
        else if (lArm === 'shield') { lShX = -1.95 + Math.sin(t * 2.0) * 0.06; lShZ = -0.32; lElX = -1.10; }
        else if (lArm === 'gesture') { lShX = -0.62 + Math.sin(t * 3.4) * 0.20; lShZ = -0.20; lElX = -0.95 + Math.sin(t * 4.2) * 0.24; }

        let rShX = s * 0.46, rShZ = armClear, rElX = -0.22 - Math.max(0, s) * 0.30;
        if (rArm === 'phone') { rShX = -1.16 + Math.sin(t * 1.8) * 0.04; rShZ = 0.36; rElX = -1.65; }
        else if (rArm === 'wave') { rShX = -2.45; rShZ = 0.45 + Math.sin(t * 8.5) * 0.24; rElX = -0.32; }
        else if (rArm === 'watch') { rShX = -0.80; rShZ = 0.16; rElX = -1.30; }
        else if (rArm === 'coffee') { rShX = -0.52 + s * 0.05; rShZ = armClear + 0.06; rElX = -1.05 - s * 0.05; }
        return { lHipX, rHipX, lKneeX, rKneeX, lAnkleX, rAnkleX, pelvisBob, pelvisPitch, pelvisYaw, pelvisRoll, pelvisLat, spineX, spineY, spineZ, headX, headY, headZ, lShX, lShZ, lElX, rShX, rShZ, rElX };
    },
    applyToBones(bones, time, opts = {}, dt = 0.016) {
        if (!bones) return null;
        const p = this.evaluatePose(time, opts);
        const a = Math.min(1, Math.max(0.15, dt * 10));
        const setR = (node, rx, ry, rz) => {
            if (!node?.rotation) return;
            if (rx !== null && rx !== undefined) node.rotation.x = lerpAngle(node.rotation.x, rx, a);
            if (ry !== null && ry !== undefined) node.rotation.y = lerpAngle(node.rotation.y, ry, a);
            if (rz !== null && rz !== undefined) node.rotation.z = lerpAngle(node.rotation.z, rz, a);
        };
        setR(bones.thigh_L || bones.upperLeg_L || bones.left_leg, p.lHipX, 0, 0.03);
        setR(bones.thigh_R || bones.upperLeg_R || bones.right_leg, p.rHipX, 0, -0.03);
        setR(bones.shin_L || bones.lowerLeg_L, p.lKneeX, 0, 0);
        setR(bones.shin_R || bones.lowerLeg_R, p.rKneeX, 0, 0);
        setR(bones.foot_L || bones.ankle_L, p.lAnkleX, 0, 0);
        setR(bones.foot_R || bones.ankle_R, p.rAnkleX, 0, 0);
        setR(bones.torso || bones.spine || bones.chest, p.spineX + p.pelvisPitch * 0.5, p.spineY + p.pelvisYaw * 0.5, p.spineZ + p.pelvisRoll * 0.5);
        setR(bones.head, p.headX, p.headY, p.headZ);
        setR(bones.upperArm_L || bones.left_arm, p.lShX, 0, p.lShZ);
        setR(bones.upperArm_R || bones.right_arm, p.rShX, 0, p.rShZ);
        setR(bones.forearm_L || bones.lowerArm_L, p.lElX, 0, 0);
        setR(bones.forearm_R || bones.lowerArm_R, p.rElX, 0, 0);
        return p;
    },

    applyAutoScale(group, baseScalar = 0.40, heightScale = 1.0, massScale = 1.0) {
        if (!group?.scale) return;
        const sx = baseScalar * heightScale * (0.80 + 0.20 * massScale);
        const sy = baseScalar * heightScale;
        const sz = baseScalar * heightScale * (0.84 + 0.16 * massScale);
        group.scale.set(sx, sy, sz);
    }
};

export default MotionBlocksEngine;
