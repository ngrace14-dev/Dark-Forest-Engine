// Blade-contact dueling. The fighter's pose drives the sword, and nobody is hurt unless the
// drawn blade actually reaches a body part; a guard only works if the steel is in the way.
// Per frame: duelPose(fighter, dt) -> step both controllers -> duelResolve(a, b).

import { evaluateKenshiBlockAttempt } from './biomech_melee.js';

// hand: right grip from the middle of the shoulders [right, up, forward]; blade: unit-ish direction
const duelKey = (t, hand, blade, yaw = 0, pitch = 0) => ({ t, hand, blade, yaw, pitch });

export const DUEL_READY = duelKey(0, [0.18, -0.30, 0.34], [-0.16, 0.60, 0.78]);

// `to` is when the blade is allowed to cut; `end` is when the fighter is free again
export const DUEL_STRIKES = Object.freeze({
    overhead: { label: 'Overhead cut', windup: 0.55, from: 0.55, to: 0.80, end: 2.05, follow: 0.45, damage: 17, stamina: 16, guard: 'roof', keys: [
        duelKey(0.34, [0.26, 0.24, 0.06], [0.14, 0.92, -0.36], 0.35, -0.04),
        duelKey(0.53, [0.24, 0.32, 0.04], [0.05, 0.72, -0.69], 0.55, -0.12),
        duelKey(0.66, [0.18, 0.12, 0.46], [0.00, 0.70, 0.71], 0.00, 0.10),
        duelKey(0.74, [0.12, -0.10, 0.52], [-0.04, 0.02, 1.00], -0.20, 0.20),
        duelKey(0.94, [-0.10, -0.46, 0.32], [-0.30, -0.82, 0.48], -0.60, 0.34)] },
    right: { label: 'Flat cut', windup: 0.52, from: 0.52, to: 0.78, end: 1.80, follow: 0.3, damage: 15, stamina: 14, guard: 'left', keys: [
        duelKey(0.32, [0.42, 0.10, 0.08], [0.60, 0.78, -0.18], 0.55, -0.02),
        duelKey(0.50, [0.50, 0.12, -0.06], [0.72, 0.20, -0.66], 0.95, -0.06),
        duelKey(0.63, [0.32, -0.02, 0.44], [0.75, 0.18, 0.64], 0.20, 0.06),
        duelKey(0.71, [0.08, -0.12, 0.52], [-0.20, 0.02, 0.98], -0.25, 0.10),
        duelKey(0.90, [-0.30, -0.22, 0.18], [-0.82, -0.14, -0.55], -0.95, 0.16)] },
    left: { label: 'Backhand cut', windup: 0.50, from: 0.50, to: 0.76, end: 1.78, follow: 0.3, damage: 14, stamina: 13, guard: 'right', keys: [
        duelKey(0.30, [-0.10, 0.04, 0.24], [-0.62, 0.76, -0.18], -0.50, 0.00),
        duelKey(0.48, [-0.22, 0.04, 0.12], [-0.70, 0.18, -0.69], -0.95, 0.02),
        duelKey(0.61, [-0.02, -0.06, 0.46], [-0.70, 0.10, 0.70], -0.20, 0.06),
        duelKey(0.69, [0.24, -0.10, 0.52], [0.12, 0.02, 0.99], 0.25, 0.08),
        duelKey(0.88, [0.56, -0.08, 0.12], [0.80, 0.12, -0.59], 0.95, 0.10)] },
    diagonal: { label: 'Diagonal cut', windup: 0.52, from: 0.52, to: 0.79, end: 1.98, follow: 0.42, damage: 16, stamina: 15, guard: 'left', keys: [
        duelKey(0.32, [0.36, 0.18, 0.10], [0.40, 0.90, -0.16], 0.45, -0.04),
        duelKey(0.50, [0.40, 0.30, -0.02], [0.52, 0.40, -0.76], 0.85, -0.12),
        duelKey(0.64, [0.24, 0.02, 0.48], [0.35, 0.50, 0.79], 0.10, 0.08),
        duelKey(0.72, [0.08, -0.16, 0.52], [-0.35, -0.12, 0.93], -0.25, 0.16),
        duelKey(0.92, [-0.28, -0.48, 0.18], [-0.68, -0.70, -0.22], -0.90, 0.32)] },
    rising: { label: 'Rising cut', windup: 0.52, from: 0.52, to: 0.78, end: 1.75, follow: 0.28, damage: 13, stamina: 13, guard: 'low', keys: [
        duelKey(0.32, [-0.08, -0.34, 0.24], [-0.66, -0.66, -0.20], -0.45, 0.12),
        duelKey(0.50, [-0.22, -0.46, 0.10], [-0.58, -0.56, -0.59], -0.85, 0.22),
        duelKey(0.63, [-0.04, -0.34, 0.48], [-0.45, -0.40, 0.86], -0.20, 0.10),
        duelKey(0.71, [0.12, -0.20, 0.52], [0.18, -0.03, 0.98], 0.20, 0.06),
        duelKey(0.90, [0.46, 0.26, 0.14], [0.45, 0.82, -0.35], 0.85, -0.10)] },
    thrust: { label: 'Thrust', windup: 0.55, from: 0.55, to: 0.80, end: 1.78, follow: 0.3, damage: 16, stamina: 12, guard: 'sweep', keys: [
        duelKey(0.45, [0.30, -0.26, 0.04], [-0.10, 0.08, 0.99], 0.55, -0.02),
        duelKey(0.55, [0.30, -0.26, 0.04], [-0.10, 0.08, 0.99], 0.60, -0.02),
        duelKey(0.68, [0.10, -0.08, 0.58], [-0.03, 0.02, 1.00], -0.35, 0.08),
        duelKey(0.84, [0.10, -0.08, 0.58], [-0.03, 0.02, 1.00], -0.35, 0.08)] }
});

export const DUEL_GUARDS = Object.freeze({
    roof: duelKey(0, [0.30, 0.18, 0.36], [-0.95, 0.20, 0.24], 0.0, -0.04),
    left: duelKey(0, [-0.18, -0.24, 0.36], [-0.38, 0.88, 0.25], -0.55, 0.02),
    right: duelKey(0, [0.40, -0.16, 0.36], [0.16, 0.96, 0.22], 0.35, 0.02),
    sweep: duelKey(0, [0.08, -0.44, 0.44], [-0.62, 0.72, 0.30], -0.30, 0.02),
    low: duelKey(0, [0.30, -0.34, 0.38], [0.30, -0.72, 0.62], 0.25, 0.10)
});

// The guard a fighter waits in and returns to. Each one starts certain cuts sooner.
export const DUEL_STANCES = Object.freeze({
    middle: { label: 'Middle guard', pose: DUEL_READY, quick: ['thrust'] },
    high: { label: 'High guard', pose: duelKey(0, [0.24, 0.10, 0.24], [0.00, 0.84, -0.54], 0.15, -0.04), quick: ['overhead'] },
    shoulder: { label: 'Shoulder guard', pose: duelKey(0, [0.34, -0.04, 0.18], [0.14, 0.97, -0.20], 0.40, 0.00), quick: ['diagonal', 'right'] },
    low: { label: 'Low guard', pose: duelKey(0, [0.14, -0.42, 0.32], [-0.14, -0.56, 0.82], 0.00, 0.06), quick: ['rising', 'left'] }
});

// One-handed swords, short to long. A long blade reaches further and hits harder but moves later.
export const DUEL_SWORDS = Object.freeze({
    short: { label: 'Short sword', length: 0.68, pace: 0.86, damage: 0.85 },
    arming: { label: 'Arming sword', length: 1.0, pace: 1.0, damage: 1.0 },
    long: { label: 'Long sword', length: 1.16, pace: 1.14, damage: 1.14 }
});

// draw the blade at its length; hilt and guard stay as they are
export function duelArm(f, key) {
    const sword = DUEL_SWORDS[key] || DUEL_SWORDS.arming;
    f.swordKey = DUEL_SWORDS[key] ? key : 'arming';
    f.sword = sword;
    const mesh = f.ctrl.rig?.oneHandMeshes?.sword_1h;
    for (const part of mesh?.children || []) {
        const home = part.userData.duelHome || (part.userData.duelHome = { z: part.position.z, sy: part.scale.y, sz: part.scale.z });
        if (home.z < 0.15) continue;
        part.position.z = 0.102 + (home.z - 0.102) * sword.length;
        // broad and bright enough to follow from the game camera
        if (!part.userData.duelSteel && part.material?.clone) {
            part.userData.duelSteel = true;
            part.scale.x *= 1.7;
            part.material = part.material.clone();
            part.material.color?.set(0xdfe6ee);
            part.material.emissive?.set(0x59626e);
        }
        // the point is a cone turned to lie along the blade, so its own height is its y
        if (part.geometry?.type === 'ConeGeometry') part.scale.y = home.sy * Math.min(1, sword.length);
        else part.scale.z = home.sz * sword.length;
    }
}

const duelClamp01 = (v) => Math.max(0, Math.min(1, v));
// 0 for someone who has barely held a sword, 1 for a master: it is what the eye reads in a guard
export const duelFinesse = (f) => duelClamp01((f.meleeDef - 10) / 170);
const duelMix = (a, b, u) => a + (b - a) * u;
const duelMix3 = (a, b, u) => [duelMix(a[0], b[0], u), duelMix(a[1], b[1], u), duelMix(a[2], b[2], u)];
const duelUnit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const duelMixPose = (a, b, u) => ({ hand: duelMix3(a.hand, b.hand, u), blade: duelUnit(duelMix3(a.blade, b.blade, u)), yaw: duelMix(a.yaw, b.yaw, u), pitch: duelMix(a.pitch, b.pitch, u) });

export function createDuelist(ctrl, opts = {}) {
    return {
        ctrl, name: opts.name || 'Swordsman', stance: 'middle', swordKey: 'arming', sword: DUEL_SWORDS.arming,
        hp: opts.hp ?? 100, maxHp: opts.hp ?? 100,
        poise: opts.poise ?? 30, nerve: 57, shock: 20, attitude: 'wary', yielded: false,
        x: opts.x ?? 0, z: opts.z ?? 0, yaw: opts.yaw ?? 0, push: 0, feet: null,
        stamina: 100, meleeAtt: opts.meleeAtt ?? 30, meleeDef: opts.meleeDef ?? 30,
        phase: 'ready', t: 0, strike: null, from: DUEL_READY, pose: duelMixPose(DUEL_READY, DUEL_READY, 0),
        guard: null, contactDone: false, recentBlocks: 0, blockDecay: 0, queued: null, prevBlade: null,
        wind: 100, idle: 9, rushed: 0, landed: false, balance: 100, chain: 0, blown: false, answering: false, hammer: 0, knee: false, hold: 0, reactPart: ''
    };
}

export function duelIsBusy(f) { return f.phase === 'strike' || f.phase === 'stagger' || f.phase === 'buckle' || f.phase === 'down' || f.phase === 'yield'; }
const duelFalling = (f) => f.phase === 'buckle' || f.phase === 'down';
// breath is the duel's own: swinging spends it, and only a moment's pause gives it back
const duelWinded = (f) => f.wind < 35;

export function duelStrike(f, key, roll = null, chained = false) {
    const s = DUEL_STRIKES[key];
    if (!s) return false;
    // only a cut that landed flows into the next; a miss or a parry has to be recovered from
    if (f.phase === 'strike') { if (f.landed && f.chain < 1 && f.t > f.strike.to) { f.queued = key; return true; } f.hammer += 1; return false; }
    // hammering the button while you cannot act is what mashing is: the next cut comes out wild
    if (duelIsBusy(f)) { f.hammer += 1; return false; }
    if (f.stamina < s.stamina || f.wind < s.stamina || f.blown) return false;
    // swinging again the instant you are free is easy to read
    f.rushed = f.hammer >= 3 || (!chained && !f.answering && f.idle < 0.6) ? Math.min(3, f.rushed + 1) : 0;   // an answer to a parry is not flailing
    f.answering = false; f.hammer = 0;
    f.chain = chained ? f.chain + 1 : 0;
    f.wind = Math.max(0, f.wind - s.stamina * (1.25 + 0.7 * Math.min(2, f.rushed))); f.idle = 0; f.landed = false;
    if (f.wind < 15) f.blown = true;   // spent entirely: no cutting until the breath is properly back
    f.quick = DUEL_STANCES[f.stance].quick.includes(key) && !duelWinded(f);
    f.stamina -= s.stamina;
    f.phase = 'strike'; f.strike = s; f.strikeKey = key; f.t = 0; f.from = f.pose;
    f.contactDone = false; f.guard = null; f.queued = null; f.defence = null; f.forcedRoll = roll;
    return true;
}

export function duelStagger(f, seconds, kind = 'flung', part = '') {
    if (duelFalling(f)) return;
    f.knee = kind === 'knee'; f.reactPart = kind === 'cut' ? part : '';
    f.shoved = duelReaction(f, kind, part);
    f.phase = 'stagger'; f.t = 0; f.staggerFor = seconds; f.from = f.pose; f.strike = null; f.guard = null; f.queued = null;
}

// What a blow does to the one it reaches. Each result has its own shape so it can be told apart.
function duelReaction(f, kind, part) {
    const p = f.pose, loose = 1 - duelFinesse(f);
    // the guard holds but is driven back into the body, further the less practised the arm
    if (kind === 'jarred') return duelKey(0, [p.hand[0] + 0.06 * loose, p.hand[1] - 0.06 - 0.06 * loose, Math.max(0.16, p.hand[2] - 0.12 - 0.08 * loose)],
        duelUnit([p.blade[0], p.blade[1] - 0.15, p.blade[2] - 0.35 - 0.3 * loose]), p.yaw * 0.6 + 0.18, -0.10 - 0.14 * loose);
    // a clean parry sends the cut back the way it came
    if (kind === 'parried') return duelKey(0, [p.hand[0] + 0.10, p.hand[1] + 0.06, Math.max(0.12, p.hand[2] - 0.22)], duelUnit([p.blade[0] * 1.6, p.blade[1] + 0.35, p.blade[2] - 0.7]), p.yaw * 1.3, -0.14);
    // driven to a knee: the sword point drops and the guard is gone
    if (kind === 'knee') return duelKey(0, [0.34, -0.50, 0.26], [0.30, -0.55, 0.78], 0.30, 0.10);
    // flesh: the body folds over the wound or snaps away from it
    if (kind === 'cut') {
        const head = part === 'head', arm = part.endsWith('arm'), side = part.startsWith('left') ? -1 : 1;
        return duelKey(0, [0.30, part === 'right arm' ? -0.46 : -0.34, 0.20], [0.35, -0.20, 0.90],
            arm ? side * 0.55 : 0.20, head ? -0.34 : part.endsWith('leg') ? 0.34 : arm ? 0.06 : 0.30);
    }
    return duelKey(0, [0.42, -0.30, 0.10], [0.75, 0.35, -0.25], 0.5, -0.22);
}

// The automatic block: the roll decides whether the defender reads the blow and how soon the
// steel gets there. Whether it stops anything is left to the blades.
function duelDefence(def, att, roll) {
    if (duelIsBusy(def)) return { outcome: 'CAUGHT', guard: null, delay: 9 };
    const s = att.strike;
    const r = evaluateKenshiBlockAttempt({
        defenderDef: (def.attitude === 'shaken' ? Math.max(1, def.meleeDef - 8) : def.meleeDef) + Math.min(70, att.rushed * 30) - (def.blown ? 30 : 0), attackerAtt: att.meleeAtt, incomingDamage: s.damage,
        defenderStamina: def.stamina, recentBlockCount: att.rushed ? 0 : def.recentBlocks, weaponType: 'sword_1h',
        offHandType: 'none', ...(roll === null || roll === undefined ? {} : { roll })
    });
    def.recentBlocks += 1; def.blockDecay = 3;
    // a hurried cut has no weight behind it: it cannot beat through a guard, only slip past part of one
    if (att.rushed && r.outcome === 'GUARD_BROKEN') { r.outcome = 'BLOCKED'; r.partial = true; }
    // Reading a blow is not the same as meeting it well. A tired arm, or a heavier blade coming in,
    // turns some good reads into poor ones. (A forced roll, as tests use, is taken as it comes.)
    const slip = duelClamp01(0.18 - def.meleeDef / 1100 + (def.stamina < 35 ? 0.15 : 0) + (att.sword.damage - def.sword.damage) * 0.4) * (att.rushed ? 0.3 : 1);
    const slipped = r.outcome === 'BLOCKED' && (roll === null || roll === undefined) && Math.random() < Math.max(0.05, Math.min(0.45, slip));
    if (r.outcome === 'BLOCKED' && !slipped) return { outcome: 'BLOCKED', guard: s.guard, delay: 0.035 * (1 - duelFinesse(def)), stats: r };
    if (slipped || r.partial) return { outcome: 'PARTIAL', guard: s.guard, delay: s.windup * 0.7, stats: r };
    return { outcome: r.outcome === 'GUARD_BROKEN' ? 'BROKEN' : 'MISSED', guard: null, delay: 9, stats: r };
}

// A curve through the keys rather than straight runs between them: the hand travels in arcs, hangs for
// an instant at the top of the wind-up, and runs out of speed at the end of the follow-through.
function duelCurve(keys, t, read) {
    let i = 1;
    while (i < keys.length - 1 && t > keys[i].t) i++;
    const a = keys[i - 1], b = keys[i], h = b.t - a.t, u = duelClamp01((t - a.t) / h), u2 = u * u, u3 = u2 * u;
    const slope = (j) => {
        if (j <= 1 || j >= keys.length - 1) return read(keys[j]).map(() => 0);
        const p = read(keys[j - 1]), n = read(keys[j + 1]), span = keys[j + 1].t - keys[j - 1].t;
        return p.map((v, k) => (n[k] - v) / span);
    };
    const p0 = read(a), p1 = read(b), m0 = slope(i - 1), m1 = slope(i);
    return p0.map((v, k) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * m0[k] + (3 * u2 - 2 * u3) * p1[k] + (u3 - u2) * h * m1[k]);
}

function duelStrikePose(f) {
    const keys = f.strike.keys, last = keys[keys.length - 1];
    if (f.t <= last.t) {
        const path = [{ ...f.from, t: 0 }, ...keys];
        // the point trails the hand a little and then whips through
        const lag = f.t > f.strike.windup && f.t < f.strike.to + 0.1 ? 0.0 * Math.min(1, (f.t - f.strike.windup) / 0.06) : 0;
        const body = duelCurve(path, f.t, (k) => [k.yaw, k.pitch]);
        return { hand: duelCurve(path, f.t, (k) => k.hand), blade: duelUnit(duelCurve(path, f.t - lag, (k) => k.blade)), yaw: body[0], pitch: body[1] };
    }
    // the cut is not snatched back: it runs on to full reach and is held there, committed
    const over = duelKey(0, [last.hand[0] * 1.12, last.hand[1] - 0.05, Math.max(last.hand[2], 0.34) + 0.05], last.blade, last.yaw * 1.1, last.pitch + 0.10);
    const reach = duelClamp01((f.t - last.t) / 0.18), held = last.t + f.strike.follow;
    const finish = duelMixPose(last, over, Math.sin(reach * Math.PI / 2));
    const back = duelClamp01((f.t - held) / Math.max(0.1, f.strike.end - held));
    return duelMixPose(finish, DUEL_STANCES[f.stance].pose, back * back * back * (back * (back * 6 - 15) + 10));
}

// Advance one fighter's sword and hand it to the controller. `foe` is who they may have to block.
export function duelPose(f, dt, foe = null) {
    // the instant a blow lands, both fighters hang on it
    if (f.hold > 0) { f.hold -= dt; return; }
    f.idle = f.phase === 'strike' ? 0 : f.phase === 'stagger' ? f.idle : f.idle + dt;   // reeling is not resting
    if (f.idle > 0.3) f.wind = Math.min(100, f.wind + (f.blown ? 15 : 28) * dt);
    else if (f.phase === 'strike' && f.t > f.strike.keys[f.strike.keys.length - 1].t) f.wind = Math.min(100, f.wind + 14 * dt);   // a breath taken while the finish is held
    if (f.blown && f.wind >= 65) f.blown = false;
    f.balance = Math.min(100, f.balance + 10 * dt);
    // during a cut the clock runs at the sword's pace, and faster out of a guard that suits it
    f.t += f.phase !== 'strike' ? dt : (dt / (f.sword.pace * (duelWinded(f) ? 1.25 : 1) * (f.rushed ? 1.15 : 1))) * (f.quick && f.t < f.strike.windup ? 1.22 : 1);
    if (f.blockDecay > 0 && (f.blockDecay -= dt) <= 0) f.recentBlocks = 0;
    if (f.phase !== 'strike' && !duelFalling(f) && f.phase !== 'yield') f.stamina = Math.min(100, f.stamina + 14 * dt);

    const incoming = foe && foe.phase === 'strike' && foe.t <= foe.strike.to && !foe.contactDone;
    if (incoming && (!f.defence || f.defence.outcome === 'CAUGHT') && !duelIsBusy(f)) f.defence = { ...duelDefence(f, foe, foe.forcedRoll), strike: foe.strike };
    if (!incoming) f.defence = null;

    let pose = f.pose;
    if (f.phase === 'strike') {
        pose = duelStrikePose(f);
        if (f.t >= f.strike.end || (f.queued && f.t >= f.strike.keys[f.strike.keys.length - 1].t)) {
            const next = f.queued;
            f.phase = 'ready'; f.strike = null; f.t = 0; f.from = pose;
            if (next) { f.pose = pose; duelStrike(f, next, null, true); }
        }
    } else if (f.phase === 'stagger') {
        pose = duelMixPose(f.from, f.shoved, Math.sin(duelClamp01(f.t / 0.12) * Math.PI / 2));
        if (f.t >= f.staggerFor) { f.phase = 'ready'; f.t = 0; f.from = pose; f.knee = false; f.reactPart = ''; }
    } else if (f.phase === 'yield') {
        // point to the ground, hands off the fight
        pose = duelMixPose(f.from, duelKey(0, [0.36, -0.54, 0.14], [0.25, -0.88, 0.40], 0.25, 0.16), duelClamp01(f.t / 0.7));
    } else if (duelFalling(f)) {
        // the legs give first, then the rest of them goes over
        pose = duelMixPose(f.from, duelKey(0, [0.34, -0.52, 0.10], [0.2, -0.75, 0.62], 0, 0.3), duelClamp01(f.t / 0.5));
        if (f.phase === 'buckle' && f.t > 0.45) f.phase = 'down';
    } else {
        const d = f.defence, up = d && d.guard && foe.t >= d.delay;
        const q = duelFinesse(f), loose = 1 - q, stance = DUEL_STANCES[f.stance].pose;
        let want = up ? DUEL_GUARDS[d.guard] : stance;
        // a short blade held across the head has to be held further over to cover it
        if (up && d.guard === 'roof' && f.sword.length < 1) want = { ...want, hand: [want.hand[0] - (1 - f.sword.length) * 0.45, want.hand[1], want.hand[2]] };
        if (up) {
            // the unpractised reach too far, lean away and cannot hold the point still;
            // a master moves no further than needed and leans into the blow
            const shake = Math.sin(f.t * 34) * 0.02 * loose * loose;
            want = {
                hand: [want.hand[0] + (want.hand[0] - stance.hand[0]) * 0.05 * loose + shake, want.hand[1] + (want.hand[1] - stance.hand[1]) * 0.05 * loose, want.hand[2]],
                blade: duelUnit([want.blade[0], want.blade[1] + shake * 3, want.blade[2]]),
                yaw: want.yaw, pitch: want.pitch
            };
        }
        // and one who has not read the blow can only shrink from it, too late
        const flinch = !up && d && !d.guard && d.outcome !== 'CAUGHT' && foe.t >= foe.strike.windup * 0.9;
        if (flinch) want = { hand: [0.24, -0.34, 0.22], blade: duelUnit([0.20, 0.55, 0.80]), yaw: 0.10, pitch: -0.08 - 0.14 * loose };
        // the guard goes up faster, and comes back down sooner, with skill
        const u = 1 - Math.exp(-(up ? 22 + 6 * q : flinch ? 12 : 5 + 7 * q) * dt);
        pose = duelMixPose(f.pose, want, u);
        f.guard = up ? d.guard : null;
        f.phase = up ? 'guard' : 'ready';
    }
    f.pose = pose;
    const body = duelCarriage(f, dt);
    f.ctrl.state.duelPose = f.phase === 'down' ? null : { hand: pose.hand, blade: pose.blade, torsoYaw: pose.yaw * duelCoil(f) * 0.3, torsoPitch: pose.pitch + body.lean * 0.5, drop: body.drop, feet: f.feet, off: duelFreeHand(f) };
}

// The trunk drives a cut: it coils with the wind-up and unwinds through the blow. A guard stays square,
// since a shoulder left turned carries the arm into the other blade's line.
const duelCoil = (f) => f.phase === 'strike' ? 0.75 : 0;

// The free hand swings against the sword, for balance and for the drive of the hips.
function duelFreeHand(f) {
    const rest = [-0.27, -0.46, -0.08];
    if (f.phase !== 'strike') return rest;
    const s = f.strike, k = duelClamp01((f.t - s.windup + 0.08) / 0.2) * duelClamp01((s.end - f.t) / 0.35);
    return duelMix3(rest, [-0.44, -0.20, -0.30], k);
}

// How the legs and trunk carry a sword. A fighter sits into the stance, gathers for a cut and then
// drops their weight through it; the unpractised stand taller and put less of themselves behind it.
function duelCarriage(f, dt) {
    const q = duelFinesse(f), s = f.phase === 'strike' ? f.strike : null;
    let drop = 0.072, lean = 0.077, rate = 9;
    if (s) {
        if (f.t < s.windup - 0.08) { drop -= 0.03; lean -= 0.07; rate = 10; }        // gather, tall and back
        else if (f.t < s.to + 0.06) { drop += 0.05 + 0.05 * q; lean += 0.08 + 0.08 * q; rate = 20; }   // and fall into it
        else if (f.t < s.keys[s.keys.length - 1].t + s.follow) { drop += 0.10 + 0.10 * s.follow; lean += 0.10 + 0.08 * s.follow; rate = 12; }   // sunk into the finish
        else {   // the slow climb back out of it
            const held = s.keys[s.keys.length - 1].t + s.follow, up = duelClamp01((f.t - held) / Math.max(0.1, s.end - held)), left = 1 - up * up * (3 - 2 * up);
            drop += (0.10 + 0.10 * s.follow) * left; lean += (0.10 + 0.08 * s.follow) * left; rate = 12;
        }
    } else if (f.phase === 'guard') { rate = 16; }
    else if (f.phase === 'stagger') {
        if (f.knee) { drop = f.t < f.staggerFor - 0.4 ? 0.38 : 0.12; lean = 0.40; rate = 11; }           // down on a knee, then up
        else if (f.reactPart.endsWith('leg')) { drop += 0.14; lean += 0.10; rate = 18; }
        else if (f.reactPart === 'head') { lean -= 0.26; rate = 20; }
        else { drop += 0.05 + 0.04 * (1 - q); lean += f.reactPart === 'torso' ? 0.16 : -0.04; rate = 18; }
    }
    else if (f.phase === 'buckle') { drop = 0.46; lean = 0.30; rate = 9; }
    else if (f.phase === 'yield' || f.phase === 'down') { drop = 0.04; lean = 0; rate = 5; }
    const u = 1 - Math.exp(-rate * dt);
    f.drop = duelMix(f.drop ?? drop, drop, u); f.lean = duelMix(f.lean ?? lean, lean, u);
    return { drop: f.drop, lean: f.lean };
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
    return [new THREE.Vector3(0, 0, 0.08).applyMatrix4(root.matrixWorld), new THREE.Vector3(0, 0, 0.102 + 0.87 * f.sword.length).applyMatrix4(root.matrixWorld)];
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

const DUEL_REACH = 0.27;

// Sweep the striker's blade from last frame to this one against the other blade, then the body.
function duelSweep(THREE, att, def) {
    const now = duelBlade(THREE, att);
    const was = att.prevBlade || now;
    att.prevBlade = now;
    if (!now || att.phase !== 'strike' || att.hold > 0 || att.contactDone || att.t < att.strike.from || att.t > att.strike.to + 0.03) return null;
    const steel = !duelFalling(def) && def.phase !== 'yield' ? duelBlade(THREE, def) : null;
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
            if (c.dist >= part.radius + 0.012) continue;
            // a guard that read the blow and is all but there still takes it: two moving bodies never line up exactly
            if (steel && def.guard && def.defence?.outcome === 'BLOCKED') {
                const g = duelSegSeg(THREE, base, tip, steel[0], steel[1]);
                if (g.dist < DUEL_REACH) return { type: 'clash', point: g.point };
            }
            return { type: 'hit', point: c.point, part: part.part, scale: part.scale };
        }
    }
    return null;
}

function duelFell(f) {
    f.phase = 'buckle'; f.from = f.pose; f.knee = false; f.hold = 0; f.t = 0; f.strike = null; f.queued = null; f.guard = null; f.yielded = true; f.attitude = 'down';
}

// Call once both controllers have stepped. Returns what the steel did this frame.
export function duelResolve(THREE, a, b) {
    const events = [];
    for (const [att, def] of [[a, b], [b, a]]) {
        const c = duelSweep(THREE, att, def);
        if (!c || duelFalling(def) || def.phase === 'yield') continue;
        att.contactDone = true;
        const s = att.strike, outcome = def.defence?.outcome || null;
        if (c.type === 'clash') {
            const clean = outcome !== 'PARTIAL';
            def.stamina = Math.max(0, def.stamina - (def.defence?.stats?.staminaDrain ?? 10));
            // a poor block stops the worst of it, not all of it
            const leak = clean ? 0 : Math.max(1, Math.round(s.damage * att.sword.damage * 0.35 * (0.85 + att.meleeAtt / 200)));
            events.push({ type: 'block', clean, damage: leak, attacker: att, defender: def, point: c.point, strike: att.strikeKey });
            def.hp = Math.max(0, def.hp - leak);
            def.push = clean ? 0.16 : 0.28;
            att.hold = def.hold = clean ? 0.05 : 0.07;
            def.balance -= att.sword.damage * (clean ? 5 : 16);
            att.shock += clean ? 5 : 2; def.shock += clean ? 1 : 6;
            // the better the parry, the longer the opening it leaves
            // a hasty cut that is met leaves its owner wide open, and the answer comes at once
            duelStagger(att, (clean ? 0.35 + 0.35 * duelFinesse(def) : 0.20) + 0.25 * Math.min(2, att.rushed), clean ? 'parried' : 'flung');
            if (clean) { def.answering = true; if (att.rushed) def.wait = 0; }
            if (def.hp <= 0) duelFell(def);
            else if (!clean) duelStagger(def, 0.55 - 0.25 * duelFinesse(def), 'jarred');
        } else {
            const damage = Math.max(1, Math.round(s.damage * att.sword.damage * c.scale * (0.85 + att.meleeAtt / 200) * (duelWinded(att) ? 0.7 : 1) * (def.knee ? 1.25 : 1) * (def.blown || def.rushed ? 1.4 : 1) * (1 - 0.3 * Math.min(2, att.rushed))));
            def.hp = Math.max(0, def.hp - damage); // sparring: a knockout is the worst it gets
            def.shock += damage * 0.9; att.shock = Math.max(0, att.shock - 8); def.push = 0.14 + damage * 0.012;
            att.landed = true; att.hold = def.hold = damage >= 18 ? 0.12 : 0.07;
            def.balance -= damage * (att.rushed ? 1.5 : 3.4);
            const knee = def.balance <= 0 && def.hp > 0 && !def.knee;
            events.push({ type: 'hit', attacker: att, defender: def, point: c.point, part: c.part, damage, knee, strike: att.strikeKey, read: outcome });
            if (def.hp <= 0) duelFell(def);
            else if (knee) { def.balance = 100; duelStagger(def, 1.5, 'knee'); }
            // a blow already on its way is not stopped by being cut, so both can land
            // nor does a flailing cut stop a composed fighter in their tracks: they take it and answer
            else if (!(att.rushed && !def.rushed) && !(def.phase === 'strike' && def.t > def.strike.windup * 0.6)) duelStagger(def, def.attitude === 'shaken' ? 0.62 : 0.45, 'cut', c.part);
            // someone who has just been hurt comes back soon
            def.wait = Math.min(def.wait ?? 0.7, att.rushed ? 0 : 0.7);
        }
    }
    return events;
}

export function duelReset(f) {
    f.hp = f.maxHp; f.stamina = 100; f.phase = 'ready'; f.t = 0; f.strike = null; f.from = f.pose;
    f.guard = null; f.queued = null; f.defence = null; f.prevBlade = null; f.recentBlocks = 0;
    f.wind = 100; f.blown = false; f.answering = false; f.hammer = 0; f.idle = 9; f.rushed = 0; f.landed = false; f.balance = 100; f.knee = false; f.hold = 0; f.reactPart = '';
    f.nerve = 57; f.shock = 20; f.attitude = 'wary'; f.yielded = false; f.push = 0; f.wait = undefined; f.feet = null;
}

// --- will to live ---------------------------------------------------------------------------
// Design Bible BQ: fear, retreat and recovery are natural, and a fight ends when one side no
// longer believes victory is worth the risk. Both fighters are weighed by the same sum.

export function duelNerve(f, foe, dt) {
    f.shock = Math.max(0, f.shock - (3 + f.poise * 0.06) * dt);
    if (f.yielded) return f.attitude;
    const mine = f.hp / f.maxHp, theirs = foe.hp / foe.maxHp;
    const want = Math.max(0, Math.min(100, 55 + 55 * (mine - theirs) + 40 * (mine - 0.65) + 0.2 * (f.stamina - 60)
        + 0.12 * (f.meleeAtt + f.meleeDef - foe.meleeAtt - foe.meleeDef) + 0.25 * (f.poise - 30) - f.shock));
    f.nerve += (want - f.nerve) * (1 - Math.exp(-(want < f.nerve ? 3 : 0.8) * dt));
    // a margin either side so nobody flickers between moods
    const n = f.nerve, was = f.attitude;
    f.attitude = n >= (was === 'assured' ? 62 : 68) ? 'assured' : n >= (was === 'shaken' ? 44 : 38) ? 'wary' : 'shaken';
    return f.attitude;
}

// beaten: too hurt to go on, or (when the choice is the fighter's own) no longer willing
export function duelBeaten(f, byChoice = true) {
    const share = f.hp / f.maxHp;
    return share <= 0.22 || (byChoice && share <= 0.55 && f.nerve < 20);
}

export function duelYield(f) {
    if (f.yielded) return;
    f.yielded = true; f.attitude = 'yields'; f.phase = 'yield'; f.t = 0; f.from = f.pose;
    f.strike = null; f.queued = null; f.guard = null; f.defence = null;
}

// What the opponent means to do this moment: { advance, circle } in metres per second.
export function duelThink(f, foe, dt, dist, rand = Math.random) {
    const still = { advance: 0, circle: 0 };
    const toward = (want, speed) => Math.abs(dist - want) < 0.07 ? 0 : Math.max(-speed, Math.min(speed, (dist - want) * 2.6));
    if (duelFalling(f)) return still;
    if (f.yielded) return { advance: dist < 2.4 ? -0.8 : 0, circle: 0 };
    if (foe.yielded || duelFalling(foe)) return { advance: dist < 1.9 ? -0.7 : 0, circle: 0 }; // mercy
    f.wait = (f.wait ?? 2.2 + rand()) - dt;
    if ((f.turnAt = (f.turnAt ?? 0) - dt) <= 0) { f.turnAt = 1.6 + rand() * 2.4; f.side = rand() < 0.5 ? -1 : 1; if (f.phase !== 'strike') f.stance = Object.keys(DUEL_STANCES)[Math.floor(rand() * 4) % 4]; }
    const spent = f.stamina < 22 || duelWinded(f);
    const mood = spent ? 'shaken' : f.attitude;
    // a blow that has just missed is an opening, unless there is no stomach for it
    const opening = foe.phase === 'strike' && foe.t > foe.strike.to && !foe.contactDone && dist < 1.7;
    if (opening && mood !== 'shaken') f.wait = Math.min(f.wait, 0.05);
    // someone flailing, or out of breath, is asking to be hit
    if ((foe.blown || foe.rushed > 0) && mood !== 'shaken' && dist < 1.9) f.wait = Math.min(f.wait, 0.1);

    const cornered = dist < 1.3;
    // given ground for long enough and still followed, even a shaken fighter turns and cuts
    const hunted = f.wait < -6;
    const ready = f.wait <= 0 && !duelIsBusy(f) && (mood !== 'shaken' || cornered || hunted);
    // how much further or shorter than an arming sword this one reaches
    const reach = 0.87 * (f.sword.length - 1);
    if (ready && dist < (hunted ? 2.0 : 1.75) + reach) {
        const keys = Object.keys(DUEL_STRIKES);
        if (duelStrike(f, keys[Math.floor(rand() * keys.length) % keys.length])) {
            f.wait = mood === 'assured' ? 0.9 + rand() * 0.8 : mood === 'wary' ? 1.4 + rand() * 1.0 : 2.4 + rand() * 1.2;
        }
    }
    if (f.phase === 'strike') return still;
    if (mood === 'shaken') return { advance: toward(2.3 + reach, 1.0), circle: f.side * 0.35 };
    if (mood === 'wary') return { advance: toward((ready ? 1.4 : 1.8) + reach, ready ? 1.4 : 0.9), circle: f.side * (ready ? 0 : 0.5) };
    return { advance: toward(1.4 + reach, 1.3), circle: f.side * 0.22 };
}

// Ground covered this frame: the chosen movement, the step behind a cut, and ground given to a blow.
export function duelStep(f, foe, dt, intent = { advance: 0, circle: 0 }) {
    const dx = foe.x - f.x, dz = foe.z - f.z, dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist, nz = dz / dist;
    let advance = f.phase === 'stagger' ? 0 : intent.advance, circle = f.phase === 'stagger' ? 0 : intent.circle;
    if (f.phase === 'strike') {
        const s = f.strike;
        advance = f.t > s.windup - 0.14 && f.t < s.windup + 0.18 && dist > 1.22 ? 1.7 : 0;
        circle = 0;
    }
    const give = Math.min(f.push, 1.5 * dt);
    f.push -= give;
    return { x: (nx * advance - nz * circle) * dt - nx * give, z: (nz * advance + nx * circle) * dt - nz * give };
}

// --- footwork -------------------------------------------------------------------------------
// Right foot leads. A planted foot stays put until the body has left it behind, then one foot
// lifts at a time: the leading foot first when advancing, the rear foot first when retiring.

const DUEL_STANCE = [{ right: -0.20, fwd: -0.30, turn: -0.8 }, { right: 0.15, fwd: 0.27, turn: 0.0 }]; // left, right
const DUEL_STEP_TIME = 0.2;

export function duelFeet(f, dt, ground = () => 0) {
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), rx = -fz, rz = fx;
    if (!f.feet) {
        f.feet = DUEL_STANCE.map((st) => {
            const x = f.x + rx * st.right + fx * st.fwd, z = f.z + rz * st.right + fz * st.fwd;
            return { x, y: ground(x, z), z, yaw: f.yaw + st.turn, u: 1, from: { x, z, yaw: f.yaw + st.turn }, to: { x, z, yaw: f.yaw + st.turn }, lift: 0 };
        });
        f.was = { x: f.x, z: f.z };
    }
    const vx = (f.x - f.was.x) / Math.max(dt, 1e-4), vz = (f.z - f.was.z) / Math.max(dt, 1e-4);
    f.was = { x: f.x, z: f.z };
    const s = f.phase === 'strike' ? f.strike : null;
    const lunge = s && f.t > s.windup - 0.1 && f.t < (s.keys[s.keys.length - 1].t + s.follow + s.end) / 2 ? 0.24 + 0.3 * s.follow : 0;   // the leading foot goes in with the blow
    const goal = DUEL_STANCE.map((st, i) => {
        const fwd = st.fwd + (i === 1 ? lunge : 0);
        return { x: f.x + rx * st.right + fx * fwd + vx * 0.14, z: f.z + rz * st.right + fz * fwd + vz * 0.14, yaw: f.yaw + st.turn };
    });
    const turnBy = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
    if (f.feet.every((ft) => ft.u >= 1)) {
        const off = f.feet.map((ft, i) => Math.hypot(goal[i].x - ft.x, goal[i].z - ft.z) + Math.abs(turnBy(ft.yaw, goal[i].yaw)) * 0.2);
        if (Math.max(...off) > 0.17) {
            const going = vx * fx + vz * fz;
            let i = off[0] > off[1] ? 0 : 1;
            if (Math.abs(going) > 0.35 && off[going > 0 ? 1 : 0] > 0.1) i = going > 0 ? 1 : 0;
            const ft = f.feet[i];
            ft.u = 0; ft.from = { x: ft.x, z: ft.z, yaw: ft.yaw };
        }
    }
    f.feet.forEach((ft, i) => {
        if (ft.u >= 1) { ft.lift = 0; ft.y = ground(ft.x, ft.z); return; }
        ft.u = Math.min(1, ft.u + dt / DUEL_STEP_TIME);
        ft.to = goal[i];
        const e = ft.u * ft.u * (3 - 2 * ft.u);
        ft.x = duelMix(ft.from.x, ft.to.x, e); ft.z = duelMix(ft.from.z, ft.to.z, e);
        ft.yaw = ft.from.yaw + turnBy(ft.from.yaw, ft.to.yaw) * e;
        ft.lift = Math.sin(Math.PI * ft.u) * 0.07;
        ft.y = ground(ft.x, ft.z) + ft.lift;
    });
    return f.feet;
}

export default { createDuelist, duelPose, duelStrike, duelStagger, duelResolve, duelReset, duelThink, duelNerve, duelBeaten, duelYield, duelStep, duelFeet, duelBlade, duelBody, DUEL_STRIKES, DUEL_GUARDS, DUEL_STANCES, DUEL_SWORDS, duelArm, duelFinesse };
