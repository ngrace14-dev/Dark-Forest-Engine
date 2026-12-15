// ============================================================================
// Dark Forest Engine - Procedural Outpost Placement & Career-End Building Kernel
// Pure-JS, Zero-DOM, Zero-Three.js Headless Module
// File: src/systems/procedural_placement.js
// ============================================================================

export const PLACEMENT_STEPS_DEFAULT = Object.freeze({
    ghost: true,
    drop: true,
    dust: true,
    sound: true,
    neighbors: true
});

export const PLACEMENT_STRUCTURE_DEFS = Object.freeze([
    {
        id: 'shack', name: 'Ironbark Outpost Shack', shortName: 'Small Shack', key: '1',
        radius: 2.35, power: -5, tallyCost: 20, fuelCost: 0,
        hasChimney: true, hasTurbine: false, hasEmbers: false, hasBeacon: false,
        doorOffset: { x: 0, y: 0, z: 1.9 }
    },
    {
        id: 'stormhouse', name: 'Basalt Storm House', shortName: 'Storm House', key: '2',
        radius: 3.3, power: -10, tallyCost: 35, fuelCost: 1,
        hasChimney: true, hasTurbine: false, hasEmbers: false, hasBeacon: false,
        doorOffset: { x: 0, y: 0, z: 2.7 }
    },
    {
        id: 'watchtower', name: 'Runic Watchtower', shortName: 'Watchtower', key: '3',
        radius: 2.4, power: -10, tallyCost: 30, fuelCost: 1,
        hasChimney: false, hasTurbine: false, hasEmbers: false, hasBeacon: true,
        doorOffset: { x: 0, y: 0, z: 1.8 }
    },
    {
        id: 'windmill', name: 'Aether Wind Generator', shortName: 'Wind Gen', key: '4',
        radius: 2.0, power: 35, tallyCost: 25, fuelCost: 0,
        hasChimney: false, hasTurbine: true, hasEmbers: false, hasBeacon: false,
        doorOffset: { x: 0, y: 0, z: 1.4 }
    },
    {
        id: 'post', name: 'OCP Palisade Post', shortName: 'Scrap Post', key: '5',
        radius: 1.55, power: -2, tallyCost: 15, fuelCost: 0,
        hasChimney: false, hasTurbine: false, hasEmbers: false, hasBeacon: false,
        doorOffset: { x: 0, y: 0, z: 1.1 }
    },
    {
        id: 'smelter', name: 'Iron-Retort Smelter', shortName: 'Ore Smelter', key: '6',
        radius: 2.15, power: -15, tallyCost: 30, fuelCost: 1,
        hasChimney: true, hasTurbine: false, hasEmbers: true, hasBeacon: false,
        doorOffset: { x: 0, y: 0, z: 1.7 }
    }
]);

export function getPlacementStructureDef(typeId) {
    return PLACEMENT_STRUCTURE_DEFS.find(d => d.id === typeId) || PLACEMENT_STRUCTURE_DEFS[0];
}

export function evaluateCareerBaseBuildGate(skills = [], state = {}) {
    const jobSkills = (Array.isArray(skills) ? skills : []).filter(s => s && s.group === 'JOB');
    let best = null;
    for (const sk of jobSkills) {
        if (!best || (sk.points || 0) > (best.points || 0)) best = sk;
    }
    const maxPts = best?.points || 0;
    const careerComplete = maxPts >= 150 || (best?.tier >= 6 && maxPts >= 120);
    const unlocked = Boolean(state?.baseBuildingUnlocked) || careerComplete;
    return {
        unlocked,
        careerComplete,
        highestCareer: best ? best.name : 'None',
        highestPoints: maxPts,
        requiredPoints: 150,
        reason: unlocked
            ? (careerComplete ? `UNLOCKED (${best.name} ${Math.floor(maxPts)}/150)` : 'UNLOCKED (SANDBOX)')
            : `LOCKED — Reach True Master (150/200) in any Career Path (Best: ${Math.floor(maxPts)}/150)`
    };
}

export function validatePlacement(pos, radius = 2.0, ctx = {}) {
    const px = pos?.x || 0;
    const pz = pos?.z || 0;
    if (ctx.outpostCenter && ctx.maxOutpostRadius) {
        if (Math.hypot(px - ctx.outpostCenter.x, pz - ctx.outpostCenter.z) > ctx.maxOutpostRadius) {
            return { valid: false, reason: 'OUT OF OUTPOST BOUNDS' };
        }
    }
    if (typeof ctx.isBlockedFn === 'function' && ctx.isBlockedFn(px, pz, radius)) {
        return { valid: false, reason: 'BLOCKING ROAD OR SETTLEMENT' };
    }
    if (Array.isArray(ctx.obstacles)) {
        for (const ob of ctx.obstacles) {
            if (Math.hypot(px - (ob.x || 0), pz - (ob.z || 0)) < radius + (ob.radius || 1.5)) {
                return { valid: false, reason: 'TERRAIN OBSTRUCTED' };
            }
        }
    }
    if (Array.isArray(ctx.placedStructures)) {
        for (const st of ctx.placedStructures) {
            const sr = st.def?.radius ?? st.radius ?? 2.0;
            const sx = st.position?.x ?? st.x ?? 0;
            const sz = st.position?.z ?? st.z ?? 0;
            if (Math.hypot(px - sx, pz - sz) < radius + sr + 0.35) {
                return { valid: false, reason: 'TOO CLOSE TO STRUCTURE' };
            }
        }
    }
    return { valid: true, reason: 'CLEAR TO BUILD' };
}

export function createOutpostState() {
    return {
        structures: [],
        links: [],
        nextId: 1
    };
}

export function getOutpostTelemetry(outpost) {
    const structs = outpost?.structures || [];
    const netPower = structs.reduce((s, x) => s + (x.def?.power ?? x.power ?? 0), 0);
    return {
        count: structs.length,
        netPower,
        links: (outpost?.links || []).length
    };
}

export function stepDropSpringAnimation(dropAnim, posY, groundY, dt = 0.016) {
    if (!dropAnim) return { done: true, impactJustFired: false, y: groundY, sxz: 1, sy: 1 };
    if (dropAnim.phase === 'falling') {
        dropAnim.vy = (dropAnim.vy ?? -6.5) - 42 * dt;
        const nextY = posY + dropAnim.vy * dt;
        if (nextY <= groundY) {
            dropAnim.phase = 'squash';
            dropAnim.springTime = 0;
            const fired = !dropAnim.impactFired;
            dropAnim.impactFired = true;
            return { done: false, impactJustFired: fired, y: groundY, sxz: 1.14, sy: 0.76 };
        }
        return { done: false, impactJustFired: false, y: nextY, sxz: 0.92, sy: 1.14 };
    }
    dropAnim.springTime = (dropAnim.springTime || 0) + dt;
    const t = dropAnim.springTime;
    const osc = Math.cos(24 * t) * Math.exp(-9.5 * t);
    const sy = 1.0 - 0.24 * osc;
    const sxz = 1.0 + 0.14 * osc;
    if (t > 0.55) {
        return { done: true, impactJustFired: false, y: groundY, sxz: 1, sy: 1 };
    }
    return { done: false, impactJustFired: false, y: groundY, sxz, sy };
}

export function exportOutpostJson(outpost) {
    const structs = (outpost?.structures || []).map(s => ({
        id: s.id,
        type: s.type,
        x: Number((s.position?.x ?? s.x ?? 0).toFixed(2)),
        y: Number((s.position?.y ?? s.y ?? 0).toFixed(2)),
        z: Number((s.position?.z ?? s.z ?? 0).toFixed(2)),
        rotation: Number((s.rotation || 0).toFixed(3))
    }));
    return JSON.stringify({
        schema: 'dark-forest-outpost-v1',
        exportedAt: new Date().toISOString(),
        telemetry: getOutpostTelemetry(outpost),
        structures: structs
    }, null, 2);
}

export const ProceduralPlacementEngine = {
    STEPS_DEFAULT: PLACEMENT_STEPS_DEFAULT,
    STRUCTURE_DEFS: PLACEMENT_STRUCTURE_DEFS,
    getStructureDef: getPlacementStructureDef,
    evaluateCareerBaseBuildGate,
    validatePlacement,
    createOutpostState,
    getOutpostTelemetry,
    stepDropSpringAnimation,
    exportOutpostJson
};

export default ProceduralPlacementEngine;
