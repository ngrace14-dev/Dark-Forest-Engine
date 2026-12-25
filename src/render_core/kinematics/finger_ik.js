// Fingers use the same rule as the knees: a hinge that only folds one way, solved back from where the tip has to be.
// The way each finger already hooks in its bind pose says which way it folds.
export const FINGER_LIMITS = { knuckle: [-0.35, 1.45], mid: [0, 1.75], tip: [0, 1.2], swing: 0.6 };

export function buildHand(THREE, wrist) {
    const wp = (n) => n.getWorldPosition(new THREE.Vector3());
    wrist.updateWorldMatrix(true, true);
    const chains = wrist.children.filter((c) => c.isBone).map((c) => {
        const chain = [c];
        for (let n = c.children.find((k) => k.isBone); n && chain.length < 3; n = n.children.find((k) => k.isBone)) chain.push(n);
        return chain;
    }).filter((c) => c.length === 3);
    const fingers = chains.map((bones) => {
        const [a, b, c] = bones.map(wp);
        const s0 = b.clone().sub(a), s1 = c.clone().sub(b);
        return {
            bones, rest: bones.map((n) => n.quaternion.clone()),
            tipLocal: bones[2].worldToLocal(c.clone().addScaledVector(s1, 0.8)),
            hinge: s0.clone().cross(s1), bent: s0.angleTo(s1)
        };
    });
    // a finger modelled nearly straight has no hook of its own to read, so it borrows its neighbours'
    const shared = fingers.reduce((v, f) => v.add(f.hinge.clone().normalize().multiplyScalar(f.bent)), new THREE.Vector3()).normalize();
    for (const f of fingers) {
        const axis = f.bent > 0.15 ? f.hinge.normalize() : shared.clone();
        f.axis = f.bones.map((n) => axis.clone().applyQuaternion(n.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize());
    }
    return { wrist, fingers };
}

// curl 0 = straight, 1 = closed. The last joint follows the middle one, as tendons make it.
export function curlFinger(THREE, f, curl) {
    const u = Math.min(1, Math.max(0, curl)), L = FINGER_LIMITS;
    const angle = [u * L.knuckle[1], u * L.mid[1] - f.bent, u * L.tip[1]];
    f.bones.forEach((n, i) => {
        n.quaternion.setFromAxisAngle(f.axis[i], angle[i]).multiply(f.rest[i]);
    });
    f.bones[0].updateWorldMatrix(true, true);
}

export function fingerPoints(THREE, f) {
    const p = f.bones.map((n) => n.getWorldPosition(new THREE.Vector3()));
    p.push(f.bones[2].localToWorld(f.tipLocal.clone()));
    return p;
}

// Close each finger until it touches something: a hilt, a ledge, a branch. inside(point) says what is solid.
export function gripHand(THREE, hand, inside, steps = 40) {
    return hand.fingers.map((f) => {
        let held = 0;
        for (let k = 0; k <= steps; k++) {
            const u = k / steps;
            curlFinger(THREE, f, u);
            const p = fingerPoints(THREE, f);
            const hit = p.slice(1).some((q, i) => inside(q) || inside(q.clone().add(p[i]).multiplyScalar(0.5)));
            if (hit) break;
            held = u;
        }
        curlFinger(THREE, f, held);
        return held;
    });
}

// Put one fingertip on a point: fold until the length is right, then aim from the knuckle.
export function reachFinger(THREE, f, target) {
    const base = f.bones[0].getWorldPosition(new THREE.Vector3()), want = base.distanceTo(target);
    let lo = 0, hi = 1;
    for (let k = 0; k < 14; k++) {
        const mid = (lo + hi) / 2;
        curlFinger(THREE, f, mid);
        if (fingerPoints(THREE, f)[3].distanceTo(base) > want) lo = mid; else hi = mid;
    }
    curlFinger(THREE, f, lo);
    const from = fingerPoints(THREE, f)[3].sub(base).normalize(), to = target.clone().sub(base).normalize();
    const aim = new THREE.Quaternion().setFromUnitVectors(from, to);
    const angle = 2 * Math.acos(Math.min(1, Math.abs(aim.w)));
    if (angle > FINGER_LIMITS.swing) aim.slerp(new THREE.Quaternion(), 1 - FINGER_LIMITS.swing / angle);
    const n = f.bones[0], parent = n.parent.getWorldQuaternion(new THREE.Quaternion());
    n.quaternion.premultiply(parent.clone().invert().multiply(aim).multiply(parent));
    n.updateWorldMatrix(true, true);
    return fingerPoints(THREE, f)[3].distanceTo(target);
}
