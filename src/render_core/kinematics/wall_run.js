// ============================================================================
// Dark Forest Engine - 5-Step Wall-Run Mechanics & Coyote Time Kernel
// File: src/render_core/kinematics/wall_run.js
// Headless-capable (Zero DOM / Zero Three.js dependencies)
// ============================================================================

export const WALL_RUN_DEFAULTS = Object.freeze({
    rayLength: 1.4,
    gravity: 28.0,
    wallGravityScale: 0.12,
    jumpOut: 12.5,
    jumpUp: 11.5,
    forwardBoost: 4.5,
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

export function resolveCircleObbPushOut(px, pz, radius, obb) {
    if (!obb) return null;
    const ux = obb.ux ?? 1, uz = obb.uz ?? 0;
    const fx = obb.fx ?? 0, fz = obb.fz ?? 1;
    const dx = px - obb.cx, dz = pz - obb.cz;
    const u = dx * ux + dz * uz;
    const f = dx * fx + dz * fz;
    const hw = obb.halfW ?? 1.0, hd = obb.halfD ?? 1.0;

    const cu = Math.max(-hw, Math.min(hw, u));
    const cf = Math.max(-hd, Math.min(hd, f));
    const du = u - cu;
    const df = f - cf;
    const d2 = du * du + df * df;
    if (d2 >= radius * radius) return null;

    let nu = 0, nf = 0, pen = 0;
    if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        pen = radius - d;
        nu = du / d;
        nf = df / d;
    } else {
        const penU = hw - Math.abs(u);
        const penF = hd - Math.abs(f);
        if (penU < penF) {
            nu = u >= 0 ? 1 : -1;
            pen = penU + radius;
        } else {
            nf = f >= 0 ? 1 : -1;
            pen = penF + radius;
        }
    }
    const nx = nu * ux + nf * fx;
    const nz = nu * uz + nf * fz;
    const nLen = Math.hypot(nx, nz) || 1;
    const unx = nx / nLen, unz = nz / nLen;
    return { x: px + unx * pen, z: pz + unz * pen, nx: unx, nz: unz, pen, tag: obb.tag || 'solid' };
}

export function resolveSolidBuildingCollisions(pos, vel = null, opts = {}) {
    if (!pos) return { collided: false, x: 0, z: 0 };
    let x = pos.x ?? 0;
    const y = pos.y ?? 0;
    let z = pos.z ?? 0;
    const radius = opts.radius ?? 0.42;
    const houseNodes = opts.houseNodes || [];
    const extraObstacles = opts.extraObstacles || [];
    let collided = false;
    let lastNormal = null;

    const clipVel = (nx, nz) => {
        if (!vel) return;
        const dot = (vel.x || 0) * nx + (vel.z || 0) * nz;
        if (dot < 0) {
            vel.x -= nx * dot;
            vel.z -= nz * dot;
        }
    };

    for (let pass = 0; pass < 3; pass++) {
        let movedThisPass = false;
        for (let i = 0; i < houseNodes.length; i++) {
            const hn = houseNodes[i];
            if (!hn?.house) continue;
            const hx = hn.house.x, hz = hn.house.z;
            const R = hn.perimeterRadius || 52;
            if (Math.hypot(x - hx, z - hz) > R + 14) continue;
            const boxes = hn.solidBoxes || hn.wallBoxes || [];
            let lx = x - hx, lz = z - hz;
            for (let j = 0; j < boxes.length; j++) {
                const b = boxes[j];
                if (y >= (b.topY ?? 6.5) - 0.15) continue;
                const maxR = Math.hypot(b.halfW ?? 2, b.halfD ?? 2) + radius + 1.5;   // out to the corners
                if (Math.hypot(lx - b.cx, lz - b.cz) > maxR) continue;
                const hit = resolveCircleObbPushOut(lx, lz, radius, b);
                if (hit) {
                    lx = hit.x; lz = hit.z;
                    x = hx + lx; z = hz + lz;
                    collided = true;
                    movedThisPass = true;
                    lastNormal = { x: hit.nx, z: hit.nz };
                    clipVel(hit.nx, hit.nz);
                }
            }
        }
        for (let k = 0; k < extraObstacles.length; k++) {
            const ob = extraObstacles[k];
            if (!ob || y >= (ob.topY ?? 5.5) - 0.15) continue;
            if (ob.kind === 'circle' || typeof ob.r === 'number' || typeof ob.radius === 'number') {
                const ox = ob.x ?? ob.cx ?? 0, oz = ob.z ?? ob.cz ?? 0;
                const orad = ob.r ?? ob.radius ?? 1.2;
                const dx = x - ox, dz = z - oz;
                const d = Math.hypot(dx, dz);
                const minDist = orad + radius;
                if (d < minDist) {
                    const nx = d > 1e-5 ? dx / d : 1;
                    const nz = d > 1e-5 ? dz / d : 0;
                    x = ox + nx * minDist;
                    z = oz + nz * minDist;
                    collided = true;
                    movedThisPass = true;
                    lastNormal = { x: nx, z: nz };
                    clipVel(nx, nz);
                }
            } else {
                const maxR = Math.hypot(ob.halfW ?? 2, ob.halfD ?? 2) + radius + 1.5;
                if (Math.hypot(x - ob.cx, z - ob.cz) > maxR) continue;
                const hit = resolveCircleObbPushOut(x, z, radius, ob);
                if (hit) {
                    x = hit.x; z = hit.z;
                    collided = true;
                    movedThisPass = true;
                    lastNormal = { x: hit.nx, z: hit.nz };
                    clipVel(hit.nx, hit.nz);
                }
            }
        }
        if (!movedThisPass) break;
    }

    pos.x = x;
    pos.z = z;
    return { collided, x, z, normal: lastNormal };
}

export function sampleSolidBuildingTopHeight(x, z, worldY = 0, houseNodes = [], extraObstacles = []) {
    let bestTop = 0;
    for (let i = 0; i < houseNodes.length; i++) {
        const hn = houseNodes[i];
        if (!hn?.house) continue;
        const hx = hn.house.x, hz = hn.house.z;
        const R = hn.perimeterRadius || 52;
        if (Math.hypot(x - hx, z - hz) > R + 14) continue;
        const boxes = hn.solidBoxes || hn.wallBoxes || [];
        const lx = x - hx, lz = z - hz;
        for (let j = 0; j < boxes.length; j++) {
            const b = boxes[j];
            const topY = b.topY ?? 6.5;
            if (worldY < topY - 0.45 || topY <= bestTop) continue;
            const ux = b.ux ?? 1, uz = b.uz ?? 0, fx = b.fx ?? 0, fz = b.fz ?? 1;
            const dx = lx - b.cx, dz = lz - b.cz;
            const u = Math.abs(dx * ux + dz * uz);
            const f = Math.abs(dx * fx + dz * fz);
            if (u <= (b.halfW ?? 1) + 0.25 && f <= (b.halfD ?? 1) + 0.25) {
                bestTop = topY;
            }
        }
    }
    for (let k = 0; k < extraObstacles.length; k++) {
        const ob = extraObstacles[k];
        if (!ob) continue;
        const topY = ob.topY ?? 5.5;
        if (worldY < topY - 0.45 || topY <= bestTop) continue;
        if (ob.kind === 'circle' || typeof ob.r === 'number' || typeof ob.radius === 'number') {
            if (Math.hypot(x - (ob.x ?? 0), z - (ob.z ?? 0)) <= (ob.r ?? ob.radius ?? 1.2) + 0.25) bestTop = topY;
        } else {
            const ux = ob.ux ?? 1, uz = ob.uz ?? 0, fx = ob.fx ?? 0, fz = ob.fz ?? 1;
            const dx = x - ob.cx, dz = z - ob.cz;
            if (Math.abs(dx * ux + dz * uz) <= (ob.halfW ?? 1) + 0.25 && Math.abs(dx * fx + dz * fz) <= (ob.halfD ?? 1) + 0.25) bestTop = topY;
        }
    }
    return bestTop;
}

export const WallRunEngine = {
    DEFAULTS: WALL_RUN_DEFAULTS,
    detectLateralWall,
    applyWallRunVelocity,
    executeWallJump,
    stepCoyoteTimer,
    computeSpeedFov,
    raycastObbWall,
    raycastSettlementWalls,
    resolveCircleObbPushOut,
    resolveSolidBuildingCollisions,
    sampleSolidBuildingTopHeight
};

export default WallRunEngine;

