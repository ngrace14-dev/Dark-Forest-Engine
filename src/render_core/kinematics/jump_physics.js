// ============================================================================
// Dark Forest Engine - 7-Secret Jump Feel & 4-Step Foot IK Kernel
// File: src/render_core/kinematics/jump_physics.js
// Headless-capable (Zero DOM / Zero Three.js dependencies)
// ============================================================================

export const JUMP_PRESETS = Object.freeze({
    balloon: {
        id: 'balloon', label: 'Balloon (Before)',
        squashEnabled: false, squashAmount: 0.0,
        variableJump: false, jumpPower: 13.0, jumpCut: 1.0,
        hangTimeEnabled: false, baseGravity: 25.2, apexGravMult: 1.0, fallGravMult: 1.0,
        doubleJumpEnabled: false, maxAirJumps: 0,
        landJuiceEnabled: false, shakeAmount: 0.0,
        coyoteEnabled: false, coyoteFrames: 0,
        bufferEnabled: false, bufferFrames: 0
    },
    natural: {
        id: 'natural', label: 'Natural (real gravity)',
        squashEnabled: false, squashAmount: 0.0,
        variableJump: true, jumpPower: 3.13, jumpCut: 0.7,
        hangTimeEnabled: false, baseGravity: 9.81, apexGravMult: 1.0, fallGravMult: 1.0,
        doubleJumpEnabled: false, maxAirJumps: 0,
        landJuiceEnabled: true, shakeAmount: 0.3,
        coyoteEnabled: true, coyoteFrames: 6,
        bufferEnabled: true, bufferFrames: 6
    },
    juicy: {
        id: 'juicy', label: 'Juicy Pro (After)',
        squashEnabled: true, squashAmount: 1.0,
        variableJump: true, jumpPower: 14.2, jumpCut: 0.45,
        hangTimeEnabled: true, baseGravity: 37.2, apexGravMult: 0.45, fallGravMult: 1.65,
        doubleJumpEnabled: true, maxAirJumps: 1,
        landJuiceEnabled: true, shakeAmount: 1.0,
        coyoteEnabled: true, coyoteFrames: 7,
        bufferEnabled: true, bufferFrames: 7
    },
    mario: {
        id: 'mario', label: 'Snappy Classic',
        squashEnabled: true, squashAmount: 0.65,
        variableJump: true, jumpPower: 15.0, jumpCut: 0.40,
        hangTimeEnabled: true, baseGravity: 43.2, apexGravMult: 0.65, fallGravMult: 1.75,
        doubleJumpEnabled: false, maxAirJumps: 0,
        landJuiceEnabled: true, shakeAmount: 0.5,
        coyoteEnabled: true, coyoteFrames: 5,
        bufferEnabled: true, bufferFrames: 6
    },
    celeste: {
        id: 'celeste', label: 'Precision Air',
        squashEnabled: true, squashAmount: 1.25,
        variableJump: true, jumpPower: 14.8, jumpCut: 0.35,
        hangTimeEnabled: true, baseGravity: 45.0, apexGravMult: 0.38, fallGravMult: 1.95,
        doubleJumpEnabled: true, maxAirJumps: 1,
        landJuiceEnabled: true, shakeAmount: 1.3,
        coyoteEnabled: true, coyoteFrames: 8,
        bufferEnabled: true, bufferFrames: 8
    }
});

export function createJumpState(opts = {}) {
    return {
        y: opts.y ?? 0,
        vy: opts.vy ?? 0,
        grounded: opts.grounded ?? true,
        coyoteTimer: 0,
        bufferTimer: 0,
        airJumpsLeft: opts.airJumpsLeft ?? 1,
        holdTime: 0,
        isHoldingJump: false,
        scaleX: 1,
        scaleY: 1,
        inApex: false,
        shakeTime: 0
    };
}

export function stepJumpPhysics(state, input = {}, dt = 0.016, cfg = JUMP_PRESETS.juicy) {
    if (!state) return { events: [] };
    const safeDt = Math.max(0.001, Math.min(0.05, dt));
    const events = [];
    const coyoteMax = cfg.coyoteEnabled ? (cfg.coyoteFrames ?? 7) / 60 : 0;
    const bufferMax = cfg.bufferEnabled ? (cfg.bufferFrames ?? 7) / 60 : 0;

    if (state.grounded) {
        state.coyoteTimer = coyoteMax;
        state.airJumpsLeft = cfg.doubleJumpEnabled ? (cfg.maxAirJumps ?? 1) : 0;
    } else {
        state.coyoteTimer = Math.max(0, state.coyoteTimer - safeDt);
    }

    if (input.jumpJustPressed) state.bufferTimer = bufferMax;
    else state.bufferTimer = Math.max(0, state.bufferTimer - safeDt);

    const doLaunch = (isAir, isCoyote, isBuffered) => {
        const power = isAir ? (cfg.jumpPower ?? 14.2) * 0.92 : (cfg.jumpPower ?? 14.2);
        state.vy = power;
        state.grounded = false;
        state.coyoteTimer = 0;
        state.bufferTimer = 0;
        state.holdTime = 0;
        state.isHoldingJump = true;
        if (cfg.squashEnabled) {
            const s = cfg.squashAmount ?? 1.0;
            state.scaleX = 1 - 0.24 * s;
            state.scaleY = 1 + 0.30 * s;
        }
        if (isAir) {
            state.airJumpsLeft = Math.max(0, state.airJumpsLeft - 1);
            events.push({ kind: 'doubleJump' });
        } else {
            events.push({ kind: 'jump', isCoyote, isBuffered });
            if (isCoyote) events.push({ kind: 'coyoteSave' });
            else if (isBuffered) events.push({ kind: 'bufferedJump' });
        }
    };

    const wantJump = Boolean(input.jumpJustPressed) || (cfg.bufferEnabled && state.bufferTimer > 0);
    if (wantJump && !input.wallLocked) {
        if (state.grounded) doLaunch(false, false, !input.jumpJustPressed);
        else if (cfg.coyoteEnabled && state.coyoteTimer > 0) doLaunch(false, true, false);
        else if (input.jumpJustPressed && cfg.doubleJumpEnabled && state.airJumpsLeft > 0) doLaunch(true, false, false);
    }

    if (input.jumpJustReleased && state.vy > 0 && cfg.variableJump) {
        state.vy *= (cfg.jumpCut ?? 0.45);
        state.isHoldingJump = false;
        events.push({ kind: 'shortHopCut' });
    }
    if (input.jumpHeld && state.vy > 0) state.holdTime = Math.min(0.30, state.holdTime + safeDt);
    else if (!input.jumpHeld) state.isHoldingJump = false;

    let grav = cfg.baseGravity ?? 37.2;
    state.inApex = false;
    if (cfg.hangTimeEnabled && !state.grounded) {
        if (Math.abs(state.vy) < 2.8) { grav *= (cfg.apexGravMult ?? 0.45); state.inApex = true; }
        else if (state.vy < 0) grav *= (cfg.fallGravMult ?? 1.65);
    }

    if (!state.grounded && !input.wallLocked) {
        state.vy = Math.max(-28, state.vy - grav * safeDt);
        const prevVy = state.vy;
        state.y += state.vy * safeDt;
        const floorY = input.floorY ?? 0;
        if (state.y <= floorY) {
            state.y = floorY; state.vy = 0; state.grounded = true;
            const impact = Math.min(1, Math.abs(prevVy) / 18);
            if (impact > 0.14) {
                if (cfg.squashEnabled) {
                    const s = (cfg.squashAmount ?? 1.0) * (0.5 + impact * 0.7);
                    state.scaleX = 1 + 0.32 * s;
                    state.scaleY = 1 - 0.28 * s;
                }
                if (cfg.landJuiceEnabled) state.shakeTime = Math.max(state.shakeTime, 0.14 * impact * (cfg.shakeAmount ?? 1.0));
                events.push({ kind: 'land', impact, dustCount: Math.round(7 + impact * 10) });
            }
        }
    }

    const springAlpha = Math.min(1, 13.5 * safeDt);
    state.scaleX += (1 - state.scaleX) * springAlpha;
    state.scaleY += (1 - state.scaleY) * springAlpha;
    state.shakeTime = Math.max(0, state.shakeTime - safeDt);
    return { events, phase: state.grounded ? 'GROUNDED' : (state.inApex ? 'APEX_HANG' : (state.vy > 0 ? 'RISING' : 'FAST_FALL')) };
}

export function computeFourStepFootIK(leftHit, rightHit, rootY = 0, opts = {}) {
    const enabled = opts.enabled !== false;
    const ankleHeight = opts.ankleHeight ?? 0.10;
    const tiltWeight = opts.tiltWeight ?? 1.0;
    const hipWeight = opts.hipWeight ?? 1.0;
    const lDelta = (leftHit?.y ?? rootY) - rootY;
    const rDelta = (rightHit?.y ?? rootY) - rootY;
    const minDrop = Math.min(lDelta, rDelta, 0);
    const hipOffset = enabled ? Math.max(-0.38, minDrop) * hipWeight : 0;
    const lSlopeRad = enabled ? Math.atan2(leftHit?.nx ?? 0, leftHit?.ny ?? 1) * tiltWeight : 0;
    const rSlopeRad = enabled ? Math.atan2(rightHit?.nx ?? 0, rightHit?.ny ?? 1) * tiltWeight : 0;
    return {
        enabled,
        leftTargetY: (enabled ? (leftHit?.y ?? rootY) : rootY) + ankleHeight,
        rightTargetY: (enabled ? (rightHit?.y ?? rootY) : rootY) + ankleHeight,
        leftSlopeDeg: Math.round((lSlopeRad * 180) / Math.PI),
        rightSlopeDeg: Math.round((rSlopeRad * 180) / Math.PI),
        hipDrop: Number(Math.abs(hipOffset).toFixed(3)),
        hipOffset
    };
}

export const JumpPhysicsEngine = {
    PRESETS: JUMP_PRESETS,
    createJumpState,
    stepJumpPhysics,
    computeFourStepFootIK
};

export default JumpPhysicsEngine;
