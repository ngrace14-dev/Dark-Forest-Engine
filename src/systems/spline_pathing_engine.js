// ============================================================================
// Dark Forest Engine - Autonomous Spline Pathing, Speed-Scan Radar & On-Foot AI
// File: src/systems/spline_pathing_engine.js
// Headless-capable (Zero DOM / Zero Three.js dependencies)
// ============================================================================

export const TEMPER_PROFILES = Object.freeze({
    IMPATIENT_COURIER: {
        id: 'IMPATIENT_COURIER',
        label: 'Impatient Courier',
        locomotionMode: 'VEHICLE_CART',
        gapThresholdM: 12,
        brakeDistanceM: 14,
        scanRange: 13.5,
        scanHalfFov: 0.62,
        passAggression: 1.30,
        scurryMult: 1.35,
        sidewalkBias: 0.0
    },
    CAUTIOUS_HAULER: {
        id: 'CAUTIOUS_HAULER',
        label: 'Cautious Hauler',
        locomotionMode: 'VEHICLE_CART',
        gapThresholdM: 28,
        brakeDistanceM: 38,
        scanRange: 22.0,
        scanHalfFov: 0.56,
        passAggression: 0.72,
        scurryMult: 0.90,
        sidewalkBias: 0.0
    },
    DISCIPLINED_WATCH: {
        id: 'DISCIPLINED_WATCH',
        label: 'Disciplined Watch',
        locomotionMode: 'ON_FOOT',
        gapThresholdM: 9,
        brakeDistanceM: 7,
        scanRange: 8.5,
        scanHalfFov: 0.78,
        passAggression: 1.10,
        scurryMult: 1.18,
        sidewalkBias: 0.35
    },
    CAUTIOUS_PEDESTRIAN: {
        id: 'CAUTIOUS_PEDESTRIAN',
        label: 'Cautious Pedestrian',
        locomotionMode: 'ON_FOOT',
        gapThresholdM: 14,
        brakeDistanceM: 10,
        scanRange: 9.5,
        scanHalfFov: 0.88,
        passAggression: 0.85,
        scurryMult: 1.45,
        sidewalkBias: 0.85
    }
});

export function normalizeAngleRad(a) {
    let x = a;
    while (x > Math.PI) x -= Math.PI * 2;
    while (x < -Math.PI) x += Math.PI * 2;
    return x;
}

function catmullRomScalar(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (
        (2 * p1) +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3
    );
}

export function createCatmullRomSampler(points = []) {
    const pts = points.map(p => ({ x: Number(p.x || 0), z: Number(p.z || 0) }));
    if (pts.length === 0) return { getPoint: () => ({ x: 0, z: 0 }), getTangent: () => ({ x: 0, z: 1 }), length: 0 };
    if (pts.length === 1) return { getPoint: () => ({ ...pts[0] }), getTangent: () => ({ x: 0, z: 1 }), length: 0 };

    const segCount = pts.length - 1;
    let approxLen = 0;
    for (let i = 0; i < segCount; i++) {
        approxLen += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
    }

    const getPoint = (uRaw) => {
        const u = Math.max(0, Math.min(1, uRaw));
        if (u === 1) return { ...pts[pts.length - 1] };
        const scaled = u * segCount;
        const seg = Math.min(segCount - 1, Math.floor(scaled));
        const localT = scaled - seg;
        const p0 = pts[Math.max(0, seg - 1)];
        const p1 = pts[seg];
        const p2 = pts[Math.min(pts.length - 1, seg + 1)];
        const p3 = pts[Math.min(pts.length - 1, seg + 2)];
        return {
            x: catmullRomScalar(p0.x, p1.x, p2.x, p3.x, localT),
            z: catmullRomScalar(p0.z, p1.z, p2.z, p3.z, localT)
        };
    };

    const getTangent = (uRaw) => {
        const eps = 0.005;
        const a = getPoint(Math.max(0, Math.min(1, uRaw - eps)));
        const b = getPoint(Math.max(0, Math.min(1, uRaw + eps)));
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        return { x: dx / len, z: dz / len };
    };

    return { points: pts, length: approxLen, getPoint, getTangent };
}

export function buildBypassSpline(startPos, heading, obstaclePos, lateralShift = 2.6, passSpan = 6.5) {
    const fwdX = Math.sin(heading), fwdZ = Math.cos(heading);
    const rightX = Math.cos(heading), rightZ = -Math.sin(heading);
    const relObsX = obstaclePos.x - startPos.x, relObsZ = obstaclePos.z - startPos.z;
    const along = Math.max(2.0, relObsX * fwdX + relObsZ * fwdZ);
    const sideDot = relObsX * rightX + relObsZ * rightZ;
    const dirSign = sideDot >= 0 ? -1 : 1;
    const shift = Math.abs(lateralShift) * dirSign;

    const pt = (fDist, sDist) => ({
        x: startPos.x + fwdX * fDist + rightX * sDist,
        z: startPos.z + fwdZ * fDist + rightZ * sDist
    });

    const curve = createCatmullRomSampler([
        pt(0, 0),
        pt(along * 0.45, shift * 0.55),
        pt(along, shift),
        pt(along + passSpan * 0.55, shift * 0.55),
        pt(along + passSpan, 0),
        pt(along + passSpan + 2.5, 0)
    ]);

    return { curve, dirSign, lateralShift: shift, duration: Math.max(0.8, curve.length / 4.2) };
}

export function scanRadarCone(scanner, candidates = [], opts = {}) {
    const heading = Number(scanner.heading || 0) + Number(opts.headingOffset || 0);
    const range = Number(opts.range ?? 12.0);
    const halfFov = Number(opts.halfFov ?? (Math.PI * 0.25));
    const minClosingSpeed = Number(opts.minClosingSpeed ?? -999);
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);

    let blocked = false, threat = null, minDistance = Infinity, minTTC = Infinity;

    for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        if (!c || c.id === scanner.id || c.isKO || c.containedIn) continue;
        const dx = c.x - scanner.x, dz = c.z - scanner.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.001 || dist > range) continue;

        const dirX = dx / dist, dirZ = dz / dist;
        const dot = Math.max(-1, Math.min(1, dirX * fwdX + dirZ * fwdZ));
        if (Math.acos(dot) > halfFov) continue;

        const cSpd = c.isMoving ? Number(c.speed || 0) : 0;
        const cHead = Number(c.heading || 0);
        const cvx = Math.sin(cHead) * cSpd, cvz = Math.cos(cHead) * cSpd;
        const svx = Math.sin(scanner.heading || 0) * Number(scanner.speed || 0);
        const svz = Math.cos(scanner.heading || 0) * Number(scanner.speed || 0);
        const closing = ((svx - cvx) * dirX + (svz - cvz) * dirZ);
        if (closing < minClosingSpeed) continue;

        const ttc = closing > 0.1 ? dist / closing : Infinity;
        blocked = true;
        if (dist < minDistance) { minDistance = dist; threat = c; }
        if (ttc < minTTC) minTTC = ttc;
    }

    return { blocked, status: blocked ? 'RED' : 'GREEN', threat, minDistance, minTTC };
}

export function resolveTemperProfile(actor) {
    if (!actor) return TEMPER_PROFILES.CAUTIOUS_PEDESTRIAN;
    if (actor.temperProfile && TEMPER_PROFILES[actor.temperProfile]) return TEMPER_PROFILES[actor.temperProfile];
    const role = String(actor.role || '').toUpperCase();
    if (role === 'CARAVAN') return TEMPER_PROFILES.CAUTIOUS_HAULER;
    if (role === 'EMISSARY') return TEMPER_PROFILES.IMPATIENT_COURIER;
    if (role === 'GUARD') return TEMPER_PROFILES.DISCIPLINED_WATCH;
    return TEMPER_PROFILES.CAUTIOUS_PEDESTRIAN;
}

export function evaluateJunctionGap(agent, oncomingTraffic = [], opts = {}) {
    const profile = opts.profile || resolveTemperProfile(agent);
    const requiredGap = Number(opts.gapThresholdM ?? profile.gapThresholdM ?? 14);
    const scan = scanRadarCone(agent, oncomingTraffic, {
        headingOffset: opts.headingOffset ?? 0,
        range: Math.max(requiredGap, opts.range ?? 20),
        halfFov: opts.halfFov ?? 0.58
    });
    const safeToTurn = !scan.blocked || scan.minDistance >= requiredGap;
    return { safeToTurn, status: safeToTurn ? 'GREEN' : 'RED', nearestConflictDist: scan.minDistance, requiredGap, threat: scan.threat };
}


export function evaluateOnFootNavigation(actor, nearbyActors = [], player = null, desiredHeading = 0, baseSpeed = 1.85, opts = {}) {
    const profile = resolveTemperProfile(actor);
    const checkList = player
        ? [...nearbyActors, { id: '__player__', x: player.x, z: player.z, heading: player.heading || 0, speed: player.speed || 0, isMoving: Boolean(player.isMoving), locomotionMode: 'ON_FOOT' }]
        : nearbyActors;

    const fastThreats = checkList.filter(o => o && o.id !== actor.id && !o.isKO && !o.containedIn && ((o.role === 'CARAVAN' || o.locomotionMode === 'VEHICLE_CART') || (o.speed || 0) >= 6.0));
    const fwdX = Math.sin(desiredHeading), fwdZ = Math.cos(desiredHeading);
    const rightX = Math.cos(desiredHeading), rightZ = -Math.sin(desiredHeading);

    let crosswalkHold = false, scurryDir = 0, scurryUrgency = 0;

    for (let i = 0; i < fastThreats.length; i++) {
        const v = fastThreats[i];
        const dx = v.x - actor.x, dz = v.z - actor.z;
        const dist = Math.hypot(dx, dz);
        if (dist > profile.scanRange) continue;

        const aheadDot = (dx * fwdX + dz * fwdZ) / Math.max(0.001, dist);
        const vFwdX = Math.sin(v.heading || 0), vFwdZ = Math.cos(v.heading || 0);
        const toActorX = actor.x - v.x, toActorZ = actor.z - v.z;
        const vApproach = (toActorX * vFwdX + toActorZ * vFwdZ) / Math.max(0.001, dist);

        if (vApproach > 0.35 && dist < Math.max(6.5, profile.gapThresholdM * 0.65)) {
            const sideProj = toActorX * (-vFwdZ) + toActorZ * vFwdX;
            if (Math.abs(sideProj) >= 2.2 && Math.abs(sideProj) <= 4.5 && aheadDot > 0.2) {
                crosswalkHold = true;
            } else if (Math.abs(sideProj) < 2.2) {
                scurryDir = sideProj >= 0 ? 1 : -1;
                scurryUrgency = Math.max(scurryUrgency, 1.0 - dist / profile.scanRange);
            }
        }
    }

    let sepX = 0, sepZ = 0;
    const personalSpace = Number(opts.personalSpace ?? 1.65);
    for (let i = 0; i < nearbyActors.length; i++) {
        const other = nearbyActors[i];
        if (!other || other.id === actor.id || other.isKO || other.containedIn) continue;
        const dx = actor.x - other.x, dz = actor.z - other.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.001 && dist < personalSpace) {
            const push = (personalSpace - dist) / personalSpace;
            sepX += (dx / dist) * push;
            sepZ += (dz / dist) * push;
        }
    }

    if (crosswalkHold) {
        return { pathState: 'CROSSWALK_WAIT', shouldPause: true, speed: 0, heading: desiredHeading, steerAngle: 0, scurryActive: false };
    }

    let vx = fwdX * baseSpeed + sepX * 1.45, vz = fwdZ * baseSpeed + sepZ * 1.45;
    let pathState = (Math.hypot(sepX, sepZ) > 0.15) ? 'SOCIAL_SEPARATE' : 'ON_FOOT_CRUISE';
    let scurryActive = false;

    if (scurryDir !== 0) {
        scurryActive = true;
        pathState = 'SCURRY_EVADE';
        const evadePush = baseSpeed * profile.scurryMult * (0.75 + scurryUrgency);
        vx += rightX * scurryDir * evadePush;
        vz += rightZ * scurryDir * evadePush;
    }

    const finalHeading = Math.atan2(vx, vz);
    const steerAngle = Math.max(-0.65, Math.min(0.65, normalizeAngleRad(finalHeading - desiredHeading)));
    const finalSpeed = Math.min(baseSpeed * profile.scurryMult, Math.hypot(vx, vz));
    return { pathState, shouldPause: false, speed: finalSpeed, heading: finalHeading, steerAngle, scurryActive };
}

export const SplinePathingEngine = {
    TEMPER_PROFILES,
    DEFAULT_LOCAL_RING_RADIUS: 115,

    resolveTemperProfile,
    createCatmullRomSampler,
    buildBypassSpline,
    scanRadarCone,
    evaluateJunctionGap,
    evaluateOnFootNavigation,

    partitionLocalRingLOD(actors = [], playerX = 0, playerZ = 0, ringRadius = 115) {
        let fullPhys = 0, macroRail = 0;
        const r2 = ringRadius * ringRadius;
        for (let i = 0; i < actors.length; i++) {
            const a = actors[i];
            if (!a || a.isKO || a.containedIn) continue;
            const dx = a.x - playerX, dz = a.z - playerZ;
            if (dx * dx + dz * dz <= r2) fullPhys++;
            else macroRail++;
        }
        const total = Math.max(1, fullPhys + macroRail);
        return { fullPhys, macroRail, cpuSavedPct: Math.round((macroRail / total) * 82) };
    },

    stepAgent(actor, tx, tz, baseSpeed, dt, context = {}) {
        const dx = tx - actor.x, dz = tz - actor.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 0.75) {
            actor.isMoving = false; actor.steerAngle = 0; actor.pathState = 'AT_TARGET';
            return { moved: false, lodMode: actor.lodMode || 'MACRO_RAIL', pathState: 'AT_TARGET' };
        }

        const profile = resolveTemperProfile(actor);
        actor.temperProfile = profile.id;
        actor.locomotionMode = actor.locomotionMode || profile.locomotionMode;

        const playerX = Number(context.playerX ?? 0);
        const playerZ = Number(context.playerZ ?? 0);
        const ringRadius = Number(context.localRingRadius ?? this.DEFAULT_LOCAL_RING_RADIUS);
        const distToPlayer = Math.hypot(actor.x - playerX, actor.z - playerZ);
        const inLocalRing = context.forceFullPhysics ? true : (distToPlayer <= ringRadius);
        const desiredHeading = Math.atan2(dx, dz);

        if (!inLocalRing) {
            const step = Math.min(dist, baseSpeed * dt);
            actor.x += (dx / dist) * step; actor.z += (dz / dist) * step;
            actor.heading = desiredHeading; actor.steerAngle = 0; actor.isMoving = true;
            actor.lodMode = 'MACRO_RAIL'; actor.pathState = 'MACRO_RAIL';
            return { moved: true, lodMode: 'MACRO_RAIL', pathState: 'MACRO_RAIL' };
        }

        actor.lodMode = 'FULL_PHYS';
        const neighbors = context.neighbors || [];

        if (actor._bypassSpline && actor._bypassSpline.progress < 1) {
            actor._bypassSpline.progress = Math.min(1, actor._bypassSpline.progress + dt / Math.max(0.25, actor._bypassSpline.duration));
            const u = actor._bypassSpline.progress;
            const pt = actor._bypassSpline.curve.getPoint(u);
            const tan = actor._bypassSpline.curve.getTangent(u);
            const nextTan = actor._bypassSpline.curve.getTangent(Math.min(1, u + 0.05));
            const h0 = Math.atan2(tan.x, tan.z), h1 = Math.atan2(nextTan.x, nextTan.z);
            actor.x = pt.x; actor.z = pt.z; actor.heading = h0;
            actor.steerAngle = Math.max(-0.55, Math.min(0.55, normalizeAngleRad(h1 - h0) * 4.2));
            actor.isMoving = true; actor.pathState = 'BYPASS_SPLINE';
            if (u >= 1) actor._bypassSpline = null;
            return { moved: true, lodMode: 'FULL_PHYS', pathState: 'BYPASS_SPLINE', steerAngle: actor.steerAngle };
        }

        if (actor.locomotionMode === 'VEHICLE_CART') {
            const fwdScan = scanRadarCone(
                { id: actor.id, x: actor.x, z: actor.z, heading: desiredHeading, speed: baseSpeed },
                neighbors,
                { range: Math.min(profile.brakeDistanceM, 14), halfFov: 0.36 }
            );

            if (fwdScan.blocked && fwdScan.threat) {
                const rightX = Math.cos(desiredHeading), rightZ = -Math.sin(desiredHeading);
                const sideDot = (fwdScan.threat.x - actor.x) * rightX + (fwdScan.threat.z - actor.z) * rightZ;
                const passSideSign = sideDot >= 0 ? -1 : 1;
                const passScan = scanRadarCone(
                    { id: actor.id, x: actor.x, z: actor.z, heading: desiredHeading, speed: baseSpeed },
                    neighbors,
                    { headingOffset: passSideSign * Math.PI * 0.76, range: profile.scanRange, halfFov: Math.max(0.68, profile.scanHalfFov) }
                );
                if (passScan.blocked && passScan.minDistance < profile.gapThresholdM) {
                    actor.isMoving = false; actor.steerAngle = 0; actor.heading = desiredHeading;
                    actor.pathState = 'SCAN_HOLD';
                    return { moved: false, lodMode: 'FULL_PHYS', pathState: 'SCAN_HOLD', scan: passScan };
                }

                actor._bypassSpline = buildBypassSpline({ x: actor.x, z: actor.z }, desiredHeading, fwdScan.threat, 2.6 * profile.passAggression, 6.8);
                actor._bypassSpline.progress = Math.min(1, dt / Math.max(0.25, actor._bypassSpline.duration));
                const pt = actor._bypassSpline.curve.getPoint(actor._bypassSpline.progress);
                const tan = actor._bypassSpline.curve.getTangent(actor._bypassSpline.progress);
                actor.x = pt.x; actor.z = pt.z; actor.heading = Math.atan2(tan.x, tan.z);
                actor.isMoving = true; actor.pathState = 'BYPASS_SPLINE';
                return { moved: true, lodMode: 'FULL_PHYS', pathState: 'BYPASS_SPLINE' };
            }

            const step = Math.min(dist, baseSpeed * dt);
            const hDiff = normalizeAngleRad(desiredHeading - (actor.heading ?? desiredHeading));
            actor.steerAngle = Math.max(-0.52, Math.min(0.52, hDiff));
            actor.heading = normalizeAngleRad((actor.heading ?? desiredHeading) + hDiff * Math.min(1, dt * 8));
            actor.x += (dx / dist) * step; actor.z += (dz / dist) * step;
            actor.isMoving = true; actor.pathState = 'SPLINE_CRUISE';
            return { moved: true, lodMode: 'FULL_PHYS', pathState: 'SPLINE_CRUISE' };
        }

        const foot = evaluateOnFootNavigation(actor, neighbors, context.playerState || null, desiredHeading, baseSpeed, context);
        if (foot.shouldPause) {
            actor.isMoving = false; actor.steerAngle = 0; actor.heading = desiredHeading;
            actor.pathState = foot.pathState;
            return { moved: false, lodMode: 'FULL_PHYS', pathState: foot.pathState };
        }

        const step = Math.min(dist, foot.speed * dt);
        actor.x += Math.sin(foot.heading) * step;
        actor.z += Math.cos(foot.heading) * step;
        actor.heading = foot.heading; actor.steerAngle = foot.steerAngle;
        actor.isMoving = true; actor.pathState = foot.pathState;
        return { moved: true, lodMode: 'FULL_PHYS', pathState: foot.pathState, steerAngle: foot.steerAngle };
    }
};

const rootScope = typeof window !== 'undefined' ? window : globalThis;
rootScope.SplinePathingEngine = SplinePathingEngine;

export default SplinePathingEngine;


