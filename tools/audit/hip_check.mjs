// node hip_check.mjs [recording.json]   one-frame snaps of the hips and hip joints, pelvis jerks
import fs from 'fs';
const THREE = await import('/home/claude/dfe-fix/node_modules/three/build/three.module.js');
const D = JSON.parse(fs.readFileSync(process.argv[2] || '/home/claude/anim/clips/all.json')), deg = 180 / Math.PI;
const dirs = {};
console.log('move        hips turn@f   thigh L@f   thigh R@f   spine-base@f   pelvis jerk cm@f   frames >30°');
for (const [move, fr] of Object.entries(D)) {
  const m = { h: [0, 0], l: [0, 0], r: [0, 0], s: [0, 0], j: [0, 0] }; let over = 0, prev, vel;
  fr.forEach((F, i) => {
    const Q = (k) => new THREE.Quaternion().fromArray(F.q[k]), h = Q('hips');
    const cur = { h, l: h.clone().invert().multiply(Q('lUpLeg')), r: h.clone().invert().multiply(Q('rUpLeg')), s: h.clone().invert().multiply(Q('spine')) };
    const at = new THREE.Vector3().fromArray(F.at.hips);
    if (prev) { let bad = false; for (const k of 'hlrs') { const a = cur[k].angleTo(prev[k]) * deg; if (a > m[k][0]) m[k] = [a, i]; if (a > 30) bad = true; } if (bad) over++;
      const v = at.clone().sub(prev.at); if (vel) { const j = v.distanceTo(vel) * 100; if (j > m.j[0]) m.j = [j, i]; } vel = v; }
    prev = { ...cur, at };
  });
  const s = ([a, i]) => (a.toFixed(0) + '@' + i).padStart(10);
  console.log(move.padEnd(12), s(m.h), s(m.l), s(m.r), s(m.s), '  ', s(m.j), String(over).padStart(8));
}

console.log('\nswing vs roll of the thigh in one frame (deg, against the hips)');
for (const [move, fr] of Object.entries(D)) { let prev; const m = { sw: [0, 0], ro: [0, 0] };
  fr.forEach((F, i) => { const hi = new THREE.Quaternion().fromArray(F.q.hips).invert(); const cur = {};
    for (const S of ['l', 'r']) { const d = new THREE.Vector3().fromArray(F.at[S + 'Leg']).sub(new THREE.Vector3().fromArray(F.at[S + 'UpLeg'])).normalize().applyQuaternion(hi);
      cur[S] = { d, q: hi.clone().multiply(new THREE.Quaternion().fromArray(F.q[S + 'UpLeg'])) };
      if (prev) { const sw = prev[S].d.angleTo(d), all = prev[S].q.angleTo(cur[S].q), ro = 2 * Math.acos(Math.min(1, Math.cos(all / 2) / Math.cos(sw / 2)));
        if (sw * deg > m.sw[0]) m.sw = [sw * deg, i, S]; if (ro * deg > m.ro[0]) m.ro = [ro * deg, i, S]; } }
    prev = cur; });
  console.log(move.padEnd(12), 'swing', m.sw[0].toFixed(0).padStart(3), m.sw[2] + '@' + m.sw[1], '  roll', m.ro[0].toFixed(0).padStart(3), m.ro[2] + '@' + m.ro[1]);
}
