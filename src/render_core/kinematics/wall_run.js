// ============================================================================
// Dark Forest Engine - 5-Step Wall-Run Mechanics & Coyote Time Kernel
// File: src/render_core/kinematics/wall_run.js
// Headless-capable (Zero DOM / Zero Three.js dependencies)
// ============================================================================

export const WALL_RUN_DEFAULTS = Object.freeze({
    rayLength: 1.4,
    gravity: 24.0,
    wallGravityScale: 0.12,
    jumpOut: 11.5,
    jumpUp: 10.5,
    forwardBoost: 4.0,
    coyoteMax: 0.15,
    baseFov: 60,
    maxFov: 80,
    studioBaseFov: 90,
    studioMaxFov: 120
});

export function wrClamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
}

export function wrLerp(a, b, t) {
    return a + (b - a) * t;
}

/**
 * Step 1: Cast short lateral rays (left & right) while airborne; return surface normal on hit.
 */
export function detectLateralWall(pos, heading, sampleWallRay, rayLength = WALL_RUN_DEFAULTS.rayLength) {
    if (typeof sampleWallRay !== 'function') {
        return { wallFound: false, wallNormal: { x: 0, z: 0 }, wallSide: 0, hitDist: Infinity };
    }
    // Right and Left perpendiculars on XZ plane relative to heading
    const rightX = Math.cos(heading);
    const rightZ = -Math.sin(heading);

    const sides = [
        { side: -1, dx: -rightX, dz: -rightZ },
        { side: 1, dx: rightX, dz: rightZ }
    ];

    let bestHit = null;
    for (let i = 0; i < sides.length; i++) {
        const s = sides[i];
        const res = sampleWallRay(pos.x, pos.y ?? 0, pos.z, s.dx, s.dz, rayLength);
        if (res && res.hit && res.dist <= rayLength) {
            if (!bestHit || res.dist < bestHit.hitDist) {
                bestHit = {
                    wallFound: true,
                    wallNormal: { x: res.nx, z: res.nz },
                    wallSide: s.side,
                    hitDist: res.dist
                };
            }
        }
    }
    return bestHit || { wallFound: false, wallNormal: { x: 0, z: 0 }, wallSide: 0, hitDist: Infinity };
}

/**
 * Step 2: Remove velocity pushing into the wall and cut gravity by wallGravityScale.
 */
export function applyWallRunVelocity(vel, wallNormal, dt, opts = {}) {
    const grav = opts.gravity ?? WALL_RUN_DEFAULTS.gravity;
    const scale = opts.wallGravityScale ?? WALL_RUN_DEFAULTS.wallGravityScale;
    const intoDot = vel.x * wallNormal.x + vel.z * wallNormal.z;
    if (intoDot < 0) {
        vel.x -= wallNormal.x * intoDot;
        vel.z -= wallNormal.z * intoDot;
    }
    vel.y -= grav * scale * dt;
    if (vel.y < -2.5) {
        const a = Math.min(1, 8 * dt);
        vel.y = wrLerp(vel.y, -1.2, a);
    }
    return vel;
}

/**
 * Step 3: Launch UP, OUT along surface normal, and FORWARD along the wall tangent.
 */
export function executeWallJump(vel, wallNormal, opts = {}) {
    const jumpOut = opts.jumpOut ?? WALL_RUN_DEFAULTS.jumpOut;
    const jumpUp = opts.jumpUp ?? WALL_RUN_DEFAULTS.jumpUp;
    const forwardBoost = opts.forwardBoost ?? WALL_RUN_DEFAULTS.forwardBoost;
    const fallbackFwd = opts.fallbackFwd || { x: 0, z: -1 };

    const dot = vel.x * wallNormal.x + vel.z * wallNormal.z;
    let alongX = vel.x - wallNormal.x * dot;
    let alongZ = vel.z - wallNormal.z * dot;
    const alongLenSq = alongX * alongX + alongZ * alongZ;
    if (alongLenSq > 0.1) {
        const inv = 1 / Math.sqrt(alongLenSq);
        alongX += alongX * inv * forwardBoost;
        alongZ += alongZ * inv * forwardBoost;
    } else {
        alongX = fallbackFwd.x * 12;
        alongZ = fallbackFwd.z * 12;
    }
    vel.x = alongX + wallNormal.x * jumpOut;
    vel.z = alongZ + wallNormal.z * jumpOut;
    vel.y = jumpUp;
    return vel;
}

/**
 * Step 4: Refresh coyote timer on wall contact; count down after leaving edge.
 */
export function stepCoyoteTimer(wallFound, prevTimer, dt, coyoteMax = WALL_RUN_DEFAULTS.coyoteMax) {
    return wallFound ? coyoteMax : Math.max(0, prevTimer - dt);
}

/**
 * Step 5: Compute speed-driven FOV expansion across [14 .. 50] m/s.
 */
export function computeSpeedFov(speed, currentFov, dt, baseFov = WALL_RUN_DEFAULTS.baseFov, maxFov = WALL_RUN_DEFAULTS.maxFov) {
    const t = wrClamp((speed - 14) / (50 - 14), 0, 1);
    const targetFov = baseFov + (maxFov - baseFov) * t;
    const nextFov = wrLerp(currentFov, targetFov, Math.min(1, 6 * dt));
    return { fov: nextFov, t, targetFov };
}

/**
 * Exact 2D OBB slab raycast in XZ space against VillageLayoutEngine OBB2D boxes.
 */
export function raycastObbWall(ox, oz, dx, dz, maxDist, obb) {
    if (!obb) return null;
    const ux = obb.ux ?? 1, uz = obb.uz ?? 0;
    const fx = obb.fx ?? 0, fz = obb.fz ?? 1;
    const relX = ox - obb.cx, relZ = oz - obb.cz;

    // Transform ray origin & direction into OBB local frame
    const pU = relX * ux + relZ * uz;
    const pF = relX * fx + relZ * fz;
    const dU = dx * ux + dz * uz;
    const dF = dx * fx + dz * fz;

    let tMin = 0;
    let tMax = maxDist;
    let hitNormalLocal = null;

    const testSlab = (p, d, half, axisU) => {
        if (Math.abs(d) < 1e-6) {
            return Math.abs(p) <= half;
        }
        let t1 = (-half - p) / d;
        let t2 = (half - p) / d;
        let sign = -1;
        if (t1 > t2) {
            const tmp = t1; t1 = t2; t2 = tmp;
            sign = 1;
        }
        if (t1 > tMin) {
            tMin = t1;
            hitNormalLocal = axisU ? { u: sign, f: 0 } : { u: 0, f: sign };
        }
        if (t2 < tMax) tMax = t2;
        return tMin <= tMax;
    };

    if (!testSlab(pU, dU, obb.halfW, true)) return null;
    if (!testSlab(pF, dF, obb.halfD, false)) return null;
    if (!hitNormalLocal || tMin < 0 || tMin > maxDist) return null;

    const nx = hitNormalLocal.u * ux + hitNormalLocal.f * fx;
    const nz = hitNormalLocal.u * uz + hitNormalLocal.f * fz;
    const nLen = Math.hypot(nx, nz) || 1;
    return { hit: true, dist: tMin, nx: nx / nLen, nz: nz / nLen, tag: obb.tag };
}

/**
 * Raycasts lateral wall-run probe against the nearest settlement's curtain walls & building OBBs.
 */
export function raycastSettlementWalls(ox, oy, oz, dx, dz, maxDist, houseNodes = []) {
    if (oy > 8.0 || !Array.isArray(houseNodes) || !houseNodes.length) {
        return { hit: false, dist: Infinity, nx: 0, nz: 0 };
    }
    let best = null;
    for (let i = 0; i < houseNodes.length; i++) {
        const hn = houseNodes[i];
        if (!hn?.house) continue;
        const hx = hn.house.x, hz = hn.house.z;
        const R = hn.perimeterRadius || 52;
        if (Math.hypot(ox - hx, oz - hz) > R + 12) continue;

        const lx = ox - hx, lz = oz - hz;
        const wallBoxes = hn.wallBoxes || [];
        for (let j = 0; j < wallBoxes.length; j++) {
            const b = wallBoxes[j];
            if (Math.hypot(lx - b.cx, lz - b.cz) > Math.max(b.halfW, b.halfD) + maxDist + 1.5) continue;
            const hit = raycastObbWall(lx, lz, dx, dz, maxDist, b);
            if (hit && (!best || hit.dist < best.dist)) best = hit;
        }
        break;
    }
    return best || { hit: false, dist: Infinity, nx: 0, nz: 0 };
}

export const WallRunEngine = {
    DEFAULTS: WALL_RUN_DEFAULTS,
    detectLateralWall,
    applyWallRunVelocity,
    executeWallJump,
    stepCoyoteTimer,
    computeSpeedFov,
    raycastObbWall,
    raycastSettlementWalls
};

export default WallRunEngine;

