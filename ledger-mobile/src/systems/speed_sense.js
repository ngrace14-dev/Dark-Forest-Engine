// ============================================================================
// Dark Forest Engine - Sense of Speed & Rune-Powered Cargo Wagon Kernel
// Pure-JS Headless Module (Canvas2D speed lines optional in browser)
// File: src/systems/speed_sense.js
// ============================================================================

export const SPEED_ILLUSION_DEFAULTS = Object.freeze({
    baseSpeed: 9.5,
    maxCultivatedSpeed: 30.0,
    fovBase: 60,
    fovMaxBoost: 24,
    camLagMax: 1.45,
    microShakeBase: 0.01,
    microShakeMax: 0.042,
    lineMinThreshold: 0.12,
    overtakeRange: 8.5,
    fov: true,
    lines: true,
    lag: true,
    props: true,
    sound: true
});

export function computeActorSpeedProfile(opts = {}) {
    const baseSpeed = opts.baseSpeed ?? SPEED_ILLUSION_DEFAULTS.baseSpeed;
    const sprintMult = opts.isSprinting ? 1.75 : 1.0;
    const cultivationMult = opts.cultivationMult ?? 1.0;
    const buffMult = opts.buffMult ?? 1.0;
    const mobilityMult = opts.mobilityMult ?? 1.0;
    const rawSpeed = opts.actualSpeed ?? (baseSpeed * sprintMult * cultivationMult * buffMult * mobilityMult);
    const speed = opts.isMoving === false ? 0 : Math.max(0, rawSpeed);
    const excessRatio = Math.max(0, (speed - baseSpeed) / Math.max(1, baseSpeed));
    const maxSpan = (opts.maxSpeed ?? SPEED_ILLUSION_DEFAULTS.maxCultivatedSpeed) - baseSpeed;
    const speedNorm = speed <= baseSpeed * 1.04 ? 0 : Math.max(0, Math.min(1, (speed - baseSpeed) / Math.max(1, maxSpan)));
    return {
        speed,
        baseSpeed,
        excessRatio: Number(excessRatio.toFixed(3)),
        speedNorm: Number(speedNorm.toFixed(3)),
        overBase: speed > baseSpeed * 1.08
    };
}

export function computeSpeedIllusions(speedNorm = 0, accelDelta = 0, settings = SPEED_ILLUSION_DEFAULTS) {
    const sn = Math.max(0, Math.min(1, speedNorm));
    const fovBoost = settings.fov !== false ? sn * (settings.fovMaxBoost ?? SPEED_ILLUSION_DEFAULTS.fovMaxBoost) : 0;
    const camLagPull = settings.lag !== false ? (Math.max(0, accelDelta * 0.032) + sn * (settings.camLagMax ?? SPEED_ILLUSION_DEFAULTS.camLagMax)) : 0;
    const microShake = settings.lag !== false && sn > 0.08
        ? (SPEED_ILLUSION_DEFAULTS.microShakeBase + sn * SPEED_ILLUSION_DEFAULTS.microShakeMax)
        : 0;
    const lineIntensity = (settings.lines !== false && sn >= (settings.lineMinThreshold ?? 0.12)) ? sn : 0;
    const windGain = (settings.sound !== false && sn > 0.08) ? (0.02 + sn * 0.085) : 0;
    const windFreq = 260 + sn * 680;
    return {
        speedNorm: sn,
        fovBoost: Number(fovBoost.toFixed(2)),
        camLagPull: Number(camLagPull.toFixed(3)),
        microShake: Number(microShake.toFixed(4)),
        lineIntensity: Number(lineIntensity.toFixed(3)),
        windGain: Number(windGain.toFixed(4)),
        windFreq: Math.round(windFreq)
    };
}

export function createRuneWagonState(id, opts = {}) {
    return {
        id: id || `rune_wagon_${Math.round(opts.x || 0)}_${Math.round(opts.z || 0)}`,
        name: opts.name || 'Rune-Powered Cargo Wagon',
        x: opts.x ?? 0,
        z: opts.z ?? 0,
        speed: opts.speed ?? 6.5,
        heading: opts.heading ?? 0,
        theme: opts.theme || 'siphon_cyan',
        passedCooldown: 0
    };
}

export function stepRuneWagonPassDetector(playerPos, playerSpeed, wagons = [], dt = 0.016, opts = {}) {
    const events = [];
    const range = opts.overtakeRange ?? SPEED_ILLUSION_DEFAULTS.overtakeRange;
    const px = playerPos?.x || 0;
    const pz = playerPos?.z || 0;
    for (const w of wagons) {
        if (!w) continue;
        if ((w.passedCooldown || 0) > 0) w.passedCooldown = Math.max(0, w.passedCooldown - dt);
        const dist = Math.hypot((w.x || 0) - px, (w.z || 0) - pz);
        const wSpd = w.speed || 6.5;
        if (dist <= range && playerSpeed > wSpd * 1.35 && (w.passedCooldown || 0) <= 0) {
            w.passedCooldown = opts.cooldownSec ?? 3.5;
            const relSpeed = Number((playerSpeed - wSpd).toFixed(2));
            events.push({
                kind: 'RUNE_WAGON_PASSED',
                wagon: w,
                relSpeed,
                whooshIntensity: Math.min(1.6, 0.8 + relSpeed * 0.04),
                callout: `WHOOSH! PASSED ${String(w.name || 'RUNE WAGON').toUpperCase()}`
            });
        }
    }
    return events;
}

export function createSpeedLinesRenderer(canvasEl) {
    const lines = Array.from({ length: 42 }, (_, i) => ({
        angle: ((i * 137.5) % 360) * Math.PI / 180,
        radius: 0.42 + ((i * 19) % 100) * 0.006,
        speed: 1.2 + ((i * 13) % 10) * 0.16,
        length: 55 + ((i * 29) % 90),
        alpha: 0.16 + ((i * 7) % 10) * 0.035
    }));
    return {
        lines,
        step(dt, intensity = 0, enabled = true) {
            const ctx = canvasEl?.getContext?.('2d');
            if (!ctx || typeof ctx.clearRect !== 'function') return;
            const w = canvasEl.width || 1280;
            const h = canvasEl.height || 720;
            ctx.clearRect(0, 0, w, h);
            if (!enabled || intensity <= 0.02) return;
            const cx = w * 0.5, cy = h * 0.48;
            const maxDim = Math.max(w, h);
            ctx.lineCap = 'round';
            for (const line of lines) {
                line.radius += dt * line.speed * (0.8 + intensity * 1.6);
                if (line.radius > 1.15) line.radius = 0.36 + (line.radius % 0.22);
                const r1 = line.radius * maxDim * 0.55;
                const r2 = r1 + line.length * (0.65 + intensity * 0.9);
                const edgeFade = Math.min(1, Math.max(0, (line.radius - 0.38) * 3.0));
                ctx.strokeStyle = `rgba(255, 255, 255, ${(line.alpha * edgeFade * intensity).toFixed(3)})`;
                ctx.lineWidth = 1.4 + intensity * 1.3;
                ctx.beginPath();
                ctx.moveTo(cx + Math.cos(line.angle) * r1, cy + Math.sin(line.angle) * r1);
                ctx.lineTo(cx + Math.cos(line.angle) * r2, cy + Math.sin(line.angle) * r2);
                ctx.stroke();
            }
        }
    };
}

export const SpeedSenseEngine = {
    DEFAULTS: SPEED_ILLUSION_DEFAULTS,
    computeActorSpeedProfile,
    computeSpeedIllusions,
    createRuneWagonState,
    stepRuneWagonPassDetector,
    createSpeedLinesRenderer
};

export default SpeedSenseEngine;
