// Blade-contact dueling. The fighter's pose drives the sword, and nobody is hurt unless the
// drawn blade actually reaches a body part; a guard only works if the steel is in the way.
// Per frame: duelPose(fighter, dt) -> step both controllers -> duelResolve(a, b).

import { evaluateKenshiBlockAttempt } from './biomech_melee.js';

// hand: right grip from the middle of the shoulders [right, up, forward]; blade: unit-ish direction
const duelKey = (t, hand, blade, yaw = 0, pitch = 0) => ({ t, hand, blade, yaw, pitch });

export const DUEL_READY = duelKey(0, [0.18, -0.30, 0.34], [-0.16, 0.60, 0.78]);

// `to` is when the blade is allowed to cut; `end` is when the fighter is free again
export const DUEL_STRIKES = Object.freeze({
    overhead: { label: 'Overhead cut', windup: 0.55, from: 0.55, to: 0.80, end: 1.35, damage: 17, stamina: 16, guard: 'roof', keys: [
        duelKey(0.45, [0.26, 0.24, 0.04], [0.10, 0.55, -0.83], 0.45, -0.08),
        duelKey(0.55, [0.26, 0.26, 0.10], [0.08, 0.90, -0.45], 0.45, -0.08),
        duelKey(0.66, [0.18, 0.12, 0.46], [0.00, 0.70, 0.71], 0.00, 0.10),
        duelKey(0.74, [0.12, -0.10, 0.52], [-0.04, 0.02, 1.00], -0.20, 0.20),
        duelKey(0.86, [0.04, -0.36, 0.40], [-0.12, -0.62, 0.78], -0.35, 0.26)] },
    right: { label: 'Right cut', windup: 0.52, from: 0.52, to: 0.78, end: 1.30, damage: 15, stamina: 14, guard: 'left', keys: [
        duelKey(0.42, [0.44, 0.08, 0.00], [0.70, 0.45, -0.55], 0.75, 0.00),
        duelKey(0.52, [0.46, 0.08, 0.10], [0.95, 0.30, -0.10], 0.70, 0.00),
        duelKey(0.63, [0.32, -0.02, 0.44], [0.75, 0.18, 0.64], 0.20, 0.06),
        duelKey(0.71, [0.08, -0.12, 0.52], [-0.20, 0.02, 0.98], -0.25, 0.10),
        duelKey(0.83, [-0.16, -0.28, 0.34], [-0.90, -0.30, 0.30], -0.65, 0.12)] },
    left: { label: 'Backhand cut', windup: 0.50, from: 0.50, to: 0.76, end: 1.28, damage: 14, stamina: 13, guard: 'right', keys: [
        duelKey(0.40, [-0.12, -0.02, 0.18], [-0.75, 0.30, -0.58], -0.70, 0.02),
        duelKey(0.50, [-0.14, -0.02, 0.26], [-0.96, 0.22, -0.14], -0.70, 0.02),
        duelKey(0.61, [-0.02, -0.06, 0.46], [-0.70, 0.10, 0.70], -0.20, 0.06),
        duelKey(0.69, [0.24, -0.10, 0.52], [0.12, 0.02, 0.99], 0.25, 0.08),
        duelKey(0.81, [0.48, -0.16, 0.30], [0.95, -0.05, 0.30], 0.65, 0.08)] },
    thrust: { label: 'Thrust', windup: 0.55, from: 0.55, to: 0.80, end: 1.30, damage: 16, stamina: 12, guard: 'sweep', keys: [
        duelKey(0.45, [0.30, -0.26, 0.04], [-0.10, 0.08, 0.99], 0.55, -0.02),
        duelKey(0.55, [0.30, -0.26, 0.04], [-0.10, 0.08, 0.99], 0.60, -0.02),
        duelKey(0.68, [0.10, -0.08, 0.58], [-0.03, 0.02, 1.00], -0.35, 0.22),
        duelKey(0.84, [0.10, -0.08, 0.58], [-0.03, 0.02, 1.00], -0.35, 0.22)] }
});

export const DUEL_GUARDS = Object.freeze({
    roof: duelKey(0, [0.30, 0.18, 0.36], [-0.95, 0.20, 0.24], 0.0, -0.04),
    left: duelKey(0, [-0.14, -0.24, 0.31], [-0.38, 0.88, 0.25], -0.35, 0.02),
    right: duelKey(0, [0.40, -0.16, 0.36], [0.16, 0.96, 0.22], 0.35, 0.02),
    sweep: duelKey(0, [0.06, -0.20, 0.40], [-0.62, 0.72, 0.30], -0.30, 0.02)
});

const duelClamp01 = (v) => Math.max(0, Math.min(1, v));
const duelMix = (a, b, u) => a + (b - a) * u;
const duelMix3 = (a, b, u) => [duelMix(a[0], b[0], u), duelMix(a[1], b[1], u), duelMix(a[2], b[2], u)];
const duelUnit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const duelMixPose = (a, b, u) => ({ hand: duelMix3(a.hand, b.hand, u), blade: duelUnit(duelMix3(a.blade, b.blade, u)), yaw: duelMix(a.yaw, b.yaw, u), pitch: duelMix(a.pitch, b.pitch, u) });

export function createDuelist(ctrl, opts = {}) {
    return {
        ctrl, name: opts.name || 'Swordsman',
        hp: opts.hp ?? 100, maxHp: opts.hp ?? 100,
        stamina: 100, meleeAtt: opts.meleeAtt ?? 30, meleeDef: opts.meleeDef ?? 30,
        phase: 'ready', t: 0, strike: null, from: DUEL_READY, pose: duelMixPose(DUEL_READY, DUEL_READY, 0),
        guard: null, contactDone: false, recentBlocks: 0, blockDecay: 0, queued: null, prevBlade: null
    };
}

export function duelIsBusy(f) { return f.phase === 'strike' || f.phase === 'stagger' || f.phase === 'down'; }

export function duelStrike(f, key, roll = null) {
    const s = DUEL_STRIKES[key];
    if (!s) return false;
    if (f.phase === 'strike') { if (f.t > f.strike.to) { f.queued = key; return true; } return false; }
    if (duelIsBusy(f) || f.stamina < s.stamina) return false;
    f.stamina -= s.stamina;
    f.phase = 'strike'; f.strike = s; f.strikeKey = key; f.t = 0; f.from = f.pose;
    f.contactDone = false; f.guard = null; f.queued = null; f.defence = null; f.forcedRoll = roll;
    return true;
}

export function duelStagger(f, seconds) {
    if (f.phase === 'down') return;
    f.phase = 'stagger'; f.t = 0; f.staggerFor = seconds; f.from = f.pose; f.strike = null; f.guard = null; f.queued = null;
}

// The automatic block: the roll decides whether the defender reads the blow and how soon the
// steel gets there. Whether it stops anything is left to the blades.
function duelDefence(def, att, roll) {
    if (duelIsBusy(def)) return { outcome: 'CAUGHT', guard: null, delay: 9 };
    const s = att.strike;
    const r = evaluateKenshiBlockAttempt({
        defenderDef: def.meleeDef, attackerAtt: att.meleeAtt, incomingDamage: s.damage,
        defenderStamina: def.stamina, recentBlockCount: def.recentBlocks, weaponType: 'sword_1h',
        offHandType: 'none', ...(roll === null || roll === undefined ? {} : { roll })
    });
    def.recentBlocks += 1; def.blockDecay = 3;
    if (r.outcome === 'BLOCKED') return { outcome: 'BLOCKED', guard: s.guard, delay: 0.10, stats: r };
    if (r.outcome === 'PARTIAL' || r.partial) return { outcome: 'PARTIAL', guard: s.guard, delay: s.windup * 0.7, stats: r };
    return { outcome: r.outcome === 'GUARD_BROKEN' ? 'BROKEN' : 'MISSED', guard: null, delay: 9, stats: r };
}

function duelStrikePose(f) {
    const keys = f.strike.keys;
    if (f.t <= keys[0].t) return duelMixPose(f.from, keys[0], Math.sin(duelClamp01(f.t / keys[0].t) * Math.PI / 2));
    for (let i = 1; i < keys.length; i++) {
        if (f.t <= keys[i].t) return duelMixPose(keys[i - 1], keys[i], duelClamp01((f.t - keys[i - 1].t) / (keys[i].t - keys[i - 1].t)));
    }
    const last = keys[keys.length - 1];
    return duelMixPose(last, DUEL_READY, duelClamp01((f.t - last.t - 0.08) / Math.max(0.1, f.strike.end - last.t - 0.08)));
}

// Advance one fighter's sword and hand it to the controller. `foe` is who they may have to block.
export function duelPose(f, dt, foe = null) {
    f.t += dt;
    if (f.blockDecay > 0 && (f.blockDecay -= dt) <= 0) f.recentBlocks = 0;
    if (f.phase !== 'strike' && f.phase !== 'down') f.stamina = Math.min(100, f.stamina + 14 * dt);

    const incoming = foe && foe.phase === 'strike' && foe.t <= foe.strike.to && !foe.contactDone;
    if (incoming && !f.defence && !duelIsBusy(f)) f.defence = { ...duelDefence(f, foe, foe.forcedRoll), strike: foe.strike };
    if (!incoming) f.defence = null;

    let pose = f.pose;
    if (f.phase === 'strike') {
        pose = duelStrikePose(f);
        if (f.t >= f.strike.end || (f.queued && f.t >= f.strike.keys[f.strike.keys.length - 1].t)) {
            const next = f.queued;
            f.phase = 'ready'; f.strike = null; f.t = 0; f.from = pose;
            if (next) { f.pose = pose; duelStrike(f, next); }
        }
    } else if (f.phase === 'stagger') {
        const knocked = duelKey(0, [0.42, -0.30, 0.10], [0.75, 0.35, -0.25], 0.5, -0.22);
        pose = duelMixPose(f.from, knocked, Math.sin(duelClamp01(f.t / 0.14) * Math.PI / 2));
        if (f.t >= f.staggerFor) { f.phase = 'ready'; f.t = 0; f.from = pose; }
    } else if (f.phase === 'down') {
        pose = duelMixPose(f.from, duelKey(0, [0.34, -0.52, 0.10], [0.2, -0.75, 0.62], 0, 0.3), duelClamp01(f.t / 0.5));
    } else {
        const d = f.defence, up = d && d.guard && foe.t >= d.delay;
        const want = up ? DUEL_GUARDS[d.guard] : DUEL_READY;
        const u = 1 - Math.exp(-(up ? 17 : 8) * dt);
        pose = duelMixPose(f.pose, want, u);
        f.guard = up ? d.guard : null;
        f.phase = up ? 'guard' : 'ready';
    }
    f.pose = pose;
    f.ctrl.state.duelPose = { hand: pose.hand, blade: pose.blade, torsoYaw: pose.yaw, torsoPitch: pose.pitch };
}

// --- contact -------------------------------------------------------------------------------

// closest distance between segments p1-q1 and p2-q2, and where along the first it falls
function duelSegSeg(THREE, p1, q1, p2, q2) {
    const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2);
    const a = d1.lengthSq(), e = d2.lengthSq(), f = d2.dot(r);
    let s = 0, t = 0;
    if (a <= 1e-9) t = e > 1e-9 ? duelClamp01(f / e) : 0;
    else {
        const c = d1.dot(r);
        if (e <= 1e-9) s = duelClamp01(-c / a);
        else {
            const b = d1.dot(d2), den = a * e - b * b;
            s = den > 1e-9 ? duelClamp01((b * f - c * e) / den) : 0;
            t = (b * s + f) / e;
            if (t < 0) { t = 0; s = duelClamp01(-c / a); } else if (t > 1) { t = 1; s = duelClamp01((b - c) / a); }
        }
    }
    const x = p1.clone().addScaledVector(d1, s), y = p2.clone().addScaledVector(d2, t);
    return { dist: x.distanceTo(y), point: x };
}

// the visible blade, guard to tip, in the world
export function duelBlade(THREE, f) {
    const root = f.ctrl.rig.oneHandWeaponRoot;
    if (!root?.visible) return null;
    root.updateMatrixWorld(true);
    return [new THREE.Vector3(0, 0, 0.08).applyMatrix4(root.matrixWorld), new THREE.Vector3(0, 0, 0.97).applyMatrix4(root.matrixWorld)];
}

// body capsules from the character's own skeleton: [part, bone, bone, radius, damage scale]
const DUEL_BODY = [
    ['head', 'neck', 'head', 0.11, 1.5, 0.12],
    ['torso', 'hips', 'neck', 0.15, 1.0, 0],
    ['left arm', 'lUpperArm', 'lForeArm', 0.055, 0.7, 0], ['left arm', 'lForeArm', 'lHand', 0.045, 0.6, 0],
    ['right arm', 'rUpperArm', 'rForeArm', 0.055, 0.7, 0], ['right arm', 'rForeArm', 'rHand', 0.045, 0.6, 0],
    ['left leg', 'lUpLeg', 'lLeg', 0.085, 0.75, 0], ['left leg', 'lLeg', 'lFoot', 0.06, 0.65, 0],
    ['right leg', 'rUpLeg', 'rLeg', 0.085, 0.75, 0], ['right leg', 'rLeg', 'rFoot', 0.06, 0.65, 0]
];

export function duelBody(THREE, f) {
    const bones = f.ctrl.state.glbTarget?.active ? f.ctrl.state.glbTarget.bones : null;
    if (!bones) return [];
    const at = (n) => bones[n]?.getWorldPosition ? bones[n].getWorldPosition(new THREE.Vector3()) : null;
    const out = [];
    for (const [part, a, b, radius, scale, past] of DUEL_BODY) {
        const p = at(a), q = at(b);
        if (!p || !q) continue;
        if (past) q.addScaledVector(q.clone().sub(p).normalize(), past);
        out.push({ part, p, q, radius, scale });
    }
    return out;
}

// Sweep the striker's blade from last frame to this one against the other blade, then the body.
function duelSweep(THREE, att, def) {
    const now = duelBlade(THREE, att);
    const was = att.prevBlade || now;
    att.prevBlade = now;
    if (!now || att.phase !== 'strike' || att.contactDone || att.t < att.strike.from || att.t > att.strike.to + 0.03) return null;
    const steel = def.phase !== 'down' ? duelBlade(THREE, def) : null;
    const body = duelBody(THREE, def);
    const STEPS = 8;
    for (let i = 1; i <= STEPS; i++) {
        const u = i / STEPS;
        const base = was[0].clone().lerp(now[0], u), tip = was[1].clone().lerp(now[1], u);
        if (steel) {
            const c = duelSegSeg(THREE, base, tip, steel[0], steel[1]);
            if (c.dist < 0.05) return { type: 'clash', point: c.point };
        }
        for (const part of body) {
            const c = duelSegSeg(THREE, base, tip, part.p, part.q);
            if (c.dist < part.radius + 0.012) return { type: 'hit', point: c.point, part: part.part, scale: part.scale };
        }
    }
    return null;
}

// Call once both controllers have stepped. Returns what the steel did this frame.
export function duelResolve(THREE, a, b) {
    const events = [];
    for (const [att, def] of [[a, b], [b, a]]) {
        const c = duelSweep(THREE, att, def);
        if (!c || def.phase === 'down') continue;
        att.contactDone = true;
        const s = att.strike, outcome = def.defence?.outcome || null;
        if (c.type === 'clash') {
            const clean = outcome !== 'PARTIAL';
            def.stamina = Math.max(0, def.stamina - (def.defence?.stats?.staminaDrain ?? 10));
            events.push({ type: 'block', clean, attacker: att, defender: def, point: c.point, strike: att.strikeKey });
            duelStagger(att, clean ? 0.50 : 0.22);
            if (!clean) duelStagger(def, 0.35);
        } else {
            const damage = Math.max(1, Math.round(s.damage * c.scale * (0.85 + att.meleeAtt / 200)));
            def.hp = Math.max(0, def.hp - damage);
            events.push({ type: 'hit', attacker: att, defender: def, point: c.point, part: c.part, damage, strike: att.strikeKey, read: outcome });
            if (def.hp <= 0) { def.phase = 'down'; def.t = 0; def.from = def.pose; def.strike = null; }
            // a blow already on its way is not stopped by being cut, so both can land
            else if (!(def.phase === 'strike' && def.t > def.strike.windup * 0.6)) duelStagger(def, 0.45);
            // someone who has just been hurt comes back soon
            def.wait = Math.min(def.wait ?? 0.7, 0.7);
        }
    }
    return events;
}

export function duelReset(f) {
    f.hp = f.maxHp; f.stamina = 100; f.phase = 'ready'; f.t = 0; f.strike = null; f.from = f.pose;
    f.guard = null; f.queued = null; f.defence = null; f.prevBlade = null; f.recentBlocks = 0;
}

// a plain opponent: keeps sword's length, waits, then commits to one blow
export function duelThink(f, foe, dt, dist, rand = Math.random) {
    if (f.phase === 'down' || foe.phase === 'down') return 0;
    f.wait = (f.wait ?? 1.4) - dt;
    if (f.wait <= 0 && !duelIsBusy(f) && dist < 1.75) {
        const keys = Object.keys(DUEL_STRIKES);
        if (duelStrike(f, keys[Math.floor(rand() * keys.length) % keys.length])) f.wait = 1.9 + rand() * 1.6;
    }
    const want = f.phase === 'strike' ? 1.25 : 1.38;
    return Math.abs(dist - want) < 0.08 ? 0 : Math.max(-1, Math.min(1, (dist - want) * 3));
}

export default { createDuelist, duelPose, duelStrike, duelStagger, duelResolve, duelReset, duelThink, duelBlade, duelBody, DUEL_STRIKES, DUEL_GUARDS };
