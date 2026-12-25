// node knee_check.mjs [recording.json]   how far knees fold, whether they fold the right way, snaps, ankles under the floor
import fs from 'fs';
const THREE = await import('/home/claude/dfe-fix/node_modules/three/build/three.module.js');
const d = fs.readFileSync('/home/claude/anim/hero.glb'), j = JSON.parse(d.subarray(20, 20 + d.readUInt32LE(12)));
const nodes = j.nodes.map((n) => { const o = new THREE.Object3D(); o.name = n.name;
  if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
j.nodes.forEach((n, i) => (n.children || []).forEach((c) => nodes[i].add(nodes[c])));
const root = new THREE.Group(); nodes.forEach((o) => { if (!o.parent) root.add(o); }); root.updateMatrixWorld(true);
const by = (n) => nodes.find((o) => o.name === n), q = (o) => o.getWorldQuaternion(new THREE.Quaternion()), p = (o) => o.getWorldPosition(new THREE.Vector3()), deg = 180 / Math.PI;
const D = JSON.parse(fs.readFileSync(process.argv[2] || '/home/claude/anim/clips/all.json'));
const per = {};
for (const [S, N] of [['l', 'Left'], ['r', 'Right']]) {
  const up = by(N + 'UpLeg'), along = p(by(N + 'Leg')).sub(p(up)).normalize(), back = new THREE.Vector3(0, 0, -1);
  const hinge = back.addScaledVector(along, -back.dot(along)).normalize().applyQuaternion(q(up).invert());
  const ankleRest = p(by(N + 'Foot')).y;
  for (const [move, fr] of Object.entries(D)) { let prev;
    const m = per[move] || (per[move] = { flex: 0, bent: 0, wrong: 0, worst: 0, step: 0, under: 0 });
    fr.forEach((F) => { const V = (k) => new THREE.Vector3().fromArray(F.at[S + k]), Q = (k) => new THREE.Quaternion().fromArray(F.q[S + k]);
      const a = V('Leg').sub(V('UpLeg')).normalize(), b = V('Foot').sub(V('Leg')).normalize(), flex = a.angleTo(b) * deg;
      m.flex = Math.max(m.flex, flex);
      const local = Q('UpLeg').invert().multiply(Q('Leg')); if (prev) m.step = Math.max(m.step, local.angleTo(prev) * deg); prev = local;
      if (F.at[S + 'Foot'][1] - ankleRest < -0.025 && !['AIR', 'vault', 'climb'].includes(F.tag) && !['wallrun', 'bounce', 'gym'].includes(move)) m.under++;
      if (flex < 20) return;
      const want = hinge.clone().applyQuaternion(Q('UpLeg')); want.addScaledVector(a, -want.dot(a)); b.addScaledVector(a, -b.dot(a));
      const off = want.angleTo(b) * deg; m.bent++; if (off > 45) m.wrong++; m.worst = Math.max(m.worst, off); }); }
}
console.log('move        max fold  bent  >45° off  worst off  1-frame  ankle under floor');
for (const [k, m] of Object.entries(per)) console.log(k.padEnd(12), m.flex.toFixed(0).padStart(7), String(m.bent).padStart(6), (m.bent ? (100 * m.wrong / m.bent).toFixed(0) + '%' : '-').padStart(8), m.worst.toFixed(0).padStart(9), m.step.toFixed(0).padStart(8), String(m.under).padStart(8));
