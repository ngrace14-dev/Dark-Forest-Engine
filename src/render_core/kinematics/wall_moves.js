// Wall running and wall bouncing for the playable controller, paid for with stamina. Movement only.
// Obstacles are boxes {cx, cz, halfW, halfD, ux, uz, fx, fz, topY} or trunks {x, z, r, topY}.
import { raycastObbWall, resolveCircleObbPushOut, applyWallRunVelocity } from './wall_run.js';

export const WALL_MOVES = Object.freeze({
    standOff: 0.55, reach: 0.9, bounceReach: 1.25, runMinSpeed: 3.2, runMaxTime: 1.8,
    runCostPerSec: 18, runStartMin: 15, bounceCost: 25, leapCost: 15, regenPerSec: 22, bodyRadius: 0.35
});

function rayHit(ox, oz, dx, dz, len, ob) {
    if (ob.r === undefined) return raycastObbWall(ox, oz, dx, dz, len, ob);
    const lx = ob.x - ox, lz = ob.z - oz, along = lx * dx + lz * dz, off2 = lx * lx + lz * lz - along * along;
    if (along < 0 || off2 > ob.r * ob.r) return null;
    const dist = along - Math.sqrt(ob.r * ob.r - off2);
    if (dist < 0 || dist > len) return null;
    return { hit: true, dist, nx: (ox + dx * dist - ob.x) / ob.r, nz: (oz + dz * dist - ob.z) / ob.r };
}

function probe(state, dx, dz, len) {
    let best = null;
    for (const ob of state.parkourWalls) {
        if (state.posY >= (ob.topY ?? 5) - 0.6) continue;
        const hit = rayHit(state.pos.x, state.pos.z, dx, dz, len, ob);
        if (hit && (!best || hit.dist < best.dist)) best = hit;
    }
    return best;
}

function pushOut(state) {
    for (const ob of state.parkourWalls) {
        if (state.posY >= (ob.topY ?? 5) - 0.15) continue;
        const box = ob.r === undefined ? ob : { cx: ob.x, cz: ob.z, halfW: 0, halfD: 0 };
        const hit = resolveCircleObbPushOut(state.pos.x, state.pos.z, WALL_MOVES.bodyRadius + (ob.r || 0), box);
        if (hit) { state.pos.x = hit.x; state.pos.z = hit.z; }
    }
}

// Jump pressed: push off a wall being run along, or plant a foot on a wall ahead and spring back.
export function tryWallJump(state) {
    if (!state.parkourWalls?.length) return false;
    const speed = Math.hypot(state.vel.x, state.vel.z), move = state.wallMove;
    if (move?.kind === 'wallrun') {
        if (state.stamina < WALL_MOVES.leapCost) return false;
        state.stamina -= WALL_MOVES.leapCost;
        const x = move.tx * 0.7 + move.nx * 0.75, z = move.tz * 0.7 + move.nz * 0.75, len = Math.hypot(x, z);
        launch(state, x / len, z / len, Math.max(5.5, speed), 4.0);
        return true;
    }
    if (move || state.stamina < WALL_MOVES.bounceCost) return false;
    if (state.grounded && (speed < WALL_MOVES.runMinSpeed || state.jumpPhase !== 'NONE')) return false;
    const dx = speed > 0.5 ? state.vel.x / speed : Math.sin(state.yaw), dz = speed > 0.5 ? state.vel.z / speed : Math.cos(state.yaw);
    const hit = probe(state, dx, dz, WALL_MOVES.bounceReach);
    if (!hit || -(dx * hit.nx + dz * hit.nz) < 0.55) return false;
    state.stamina -= WALL_MOVES.bounceCost;
    const gap = hit.dist - WALL_MOVES.standOff;
    state.wallMove = {
        kind: 'wallplant', time: 0, duration: 0.17, nx: hit.nx, nz: hit.nz, dx, dz, speed,
        from: { x: state.pos.x, y: state.posY, z: state.pos.z }, to: { x: state.pos.x + dx * gap, z: state.pos.z + dz * gap }
    };
    state.grounded = false; state.jumpPhase = 'AIR'; state.vy = 0; state.jumpWasStationary = false;
    return true;
}

function launch(state, dx, dz, speed, up) {
    state.wallMove = null;
    state.wallOut = { vx: dx * speed, vz: dz * speed, yaw: Math.atan2(dx, dz), time: 0.32 };
    state.vel.x = state.wallOut.vx; state.vel.z = state.wallOut.vz; state.vy = up;
    state.yaw = state.wallOut.yaw; state.yawVel = 0;
    state.grounded = false; state.jumpPhase = 'AIR'; state.wallCooldown = 0.35; state.wallFace = state.wallOut.yaw;
}

// Runs after ordinary movement each frame and overrides it while a wall move is under way.
export function stepWallMoves(state, dt, wishX, wishZ, groundY) {
    const last = state.wallPrev || { x: state.pos.x, z: state.pos.z };
    state.wallCooldown = Math.max(0, (state.wallCooldown || 0) - dt);
    if (state.grounded && !state.wallMove) state.stamina = Math.min(100, state.stamina + WALL_MOVES.regenPerSec * dt);
    if (!state.parkourWalls?.length) { state.wallMove = null; return; }
    let move = state.wallMove;
    const wish = Math.hypot(wishX, wishZ);

    if (!move && !state.wallOut && !state.grounded && state.jumpPhase === 'AIR' && state.wallCooldown <= 0
        && wish > 0.3 && state.stamina >= WALL_MOVES.runStartMin && state.posY - groundY > 0.15) {
        const speed = Math.hypot(state.vel.x, state.vel.z);
        if (speed > WALL_MOVES.runMinSpeed) {
            const fx = state.vel.x / speed, fz = state.vel.z / speed;
            for (const side of [1, -1]) {
                // side +1 is the runner's left
                const hit = probe(state, fz * side, -fx * side, WALL_MOVES.reach);
                if (!hit) continue;
                const along = fx * -hit.nz + fz * hit.nx >= 0 ? 1 : -1, tx = -hit.nz * along, tz = hit.nx * along;
                if (tx * fx + tz * fz < 0.7) continue;
                move = state.wallMove = { kind: 'wallrun', time: 0, side, nx: hit.nx, nz: hit.nz, tx, tz, speed: Math.max(speed, 5) };
                state.vy = Math.max(2.6, Math.min(state.vy, 3.4));
                break;
            }
        }
    }

    if (move?.kind === 'wallrun') {
        move.time += dt;
        state.stamina = Math.max(0, state.stamina - WALL_MOVES.runCostPerSec * dt);
        const hit = probe(state, -move.nx, -move.nz, WALL_MOVES.reach + 0.3);
        if (!hit || move.time > WALL_MOVES.runMaxTime || state.stamina <= 0 || wish < 0.2 || (state.posY <= groundY && move.time > 0.2)) {
            state.wallMove = null; state.wallCooldown = 0.5;
        } else {
            const settle = (WALL_MOVES.standOff - hit.dist) * Math.min(1, dt * 12);
            state.pos.x = last.x + move.tx * move.speed * dt + move.nx * settle;
            state.pos.z = last.z + move.tz * move.speed * dt + move.nz * settle;
            const vel = { x: move.tx * move.speed, y: state.vy, z: move.tz * move.speed };
            applyWallRunVelocity(vel, { x: move.nx, z: move.nz }, dt, { wallGravityScale: 0.24 });
            // an even arc: up off the step, level through the middle, back down to where it began
            state.vel.x = vel.x; state.vel.z = vel.z; state.vy = 2.4 * (1 - 2 * move.time / WALL_MOVES.runMaxTime);
            state.posY = Math.max(groundY, state.posY + state.vy * dt);
            state.yaw = Math.atan2(move.tx, move.tz); state.yawVel = 0;
        }
    } else if (move?.kind === 'wallplant') {
        move.time += dt;
        const u = Math.min(1, move.time / move.duration), e = 1 - (1 - u) * (1 - u);
        state.pos.x = move.from.x + (move.to.x - move.from.x) * e;
        state.pos.z = move.from.z + (move.to.z - move.from.z) * e;
        state.posY = Math.max(groundY, move.from.y) + 0.45 * e;
        state.vel.x = 0; state.vel.z = 0; state.vy = 0; state.yawVel = 0;
        state.yaw = Math.atan2(-move.nx, -move.nz);
        if (u >= 1) {
            // reflect off the face, lean it outward, and let the held direction steer the exit
            const dot = move.dx * move.nx + move.dz * move.nz;
            let x = (move.dx - 2 * dot * move.nx) * 0.6 + move.nx * 0.8, z = (move.dz - 2 * dot * move.nz) * 0.6 + move.nz * 0.8;
            if (wish > 0.3 && (wishX * move.nx + wishZ * move.nz) / wish > -0.2) { x += wishX / wish * 0.9; z += wishZ / wish * 0.9; }
            const len = Math.hypot(x, z) || 1;
            launch(state, x / len, z / len, Math.max(5.5, move.speed * 0.85), 5.8);
        }
    } else {
        if (state.wallOut) {
            // hold the kick-off line briefly, or a held direction would drag the body back into the wall
            state.wallOut.time -= dt;
            state.vel.x = state.wallOut.vx; state.vel.z = state.wallOut.vz; state.yaw = state.wallOut.yaw; state.yawVel = 0;
            state.pos.x = last.x + state.vel.x * dt; state.pos.z = last.z + state.vel.z * dt;
            if (state.wallOut.time <= 0 || state.grounded) state.wallOut = null;
        }
        // stay facing the way he sprang until the feet are down
        if (state.grounded) state.wallFace = null;
        else if (state.wallFace != null) { state.yaw = state.wallFace; state.yawVel = 0; }
        pushOut(state);
    }
    state.wallPrev = { x: state.pos.x, z: state.pos.z };
}
