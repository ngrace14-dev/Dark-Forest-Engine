// Looks ahead of a runner and says what is there, so one key can pick the move.
// topAt(x, z) is the height of whatever is solid under that point (ground or obstacle), in world units.

export const TRAVERSAL = Object.freeze({
    stepUp: 0.55,      // lower than this is simply walked over
    vaultMax: 1.3,     // hand on top and over
    vaultDepth: 1.5,   // deeper than this is climbed onto instead
    climbMax: 2.7,     // as high as a wall run reaches
    ray: 0.05
});

function faceAt(topAt, x, z, fx, fz, baseY, reach) {
    for (let d = 0.05; d <= reach; d += TRAVERSAL.ray) {
        if (topAt(x + fx * d, z + fz * d) - baseY > TRAVERSAL.stepUp) return d;
    }
    return null;
}

export function probeObstacle(topAt, x, z, yaw, baseY, reach = 1.6) {
    let fx = Math.sin(yaw), fz = Math.cos(yaw);
    const first = faceAt(topAt, x, z, fx, fz, baseY, reach);
    if (first === null) return null;

    // two side rays give the angle of the face, so the move goes square at it
    const lx = Math.cos(yaw), lz = -Math.sin(yaw);
    const dl = faceAt(topAt, x + lx * 0.2, z + lz * 0.2, fx, fz, baseY, reach + 0.4);
    const dr = faceAt(topAt, x - lx * 0.2, z - lz * 0.2, fx, fz, baseY, reach + 0.4);
    let inYaw = yaw;
    if (dl !== null && dr !== null) {
        const slope = (dl - dr) / 0.4;
        if (Math.abs(slope) < 1.2) inYaw = yaw - Math.atan(slope);
    }
    fx = Math.sin(inYaw); fz = Math.cos(inYaw);
    const dist = faceAt(topAt, x, z, fx, fz, baseY, reach + 0.4);
    if (dist === null) return null;

    let height = 0;
    for (let d = dist; d <= dist + 0.4; d += TRAVERSAL.ray) height = Math.max(height, topAt(x + fx * d, z + fz * d) - baseY);
    let depth = 0;
    while (depth < 3 && topAt(x + fx * (dist + depth), z + fz * (dist + depth)) - baseY > height - 0.3) depth += TRAVERSAL.ray;

    const move = height <= TRAVERSAL.vaultMax && depth <= TRAVERSAL.vaultDepth ? 'vault'
        : (height <= TRAVERSAL.climbMax ? 'climb' : 'tall');
    return { move, dist, height, depth, yaw: inYaw, topY: baseY + height, faceX: x + fx * dist, faceZ: z + fz * dist };
}
