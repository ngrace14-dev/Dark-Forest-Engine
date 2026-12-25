// node foot_check.mjs [recording.json]   ankle angles and snaps, and whether planted soles sit on the floor
import fs from 'fs';
const THREE = await import('/home/claude/dfe-fix/node_modules/three/build/three.module.js');
const d = fs.readFileSync('/home/claude/anim/hero.glb'), j = JSON.parse(d.subarray(20, 20 + d.readUInt32LE(12)));
const nodes = j.nodes.map((n) => { const o = new THREE.Object3D(); o.name = n.name;
  if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
j.nodes.forEach((n, i) => (n.children || []).forEach((c) => nodes[i].add(nodes[c])));
const root = new THREE.Group(); nodes.forEach((o) => { if (!o.parent) root.add(o); }); root.updateMatrixWorld(true);
const by = (n) => nodes.find((o) => o.name === n), q = (o) => o.getWorldQuaternion(new THREE.Quaternion()), p = (o) => o.getWorldPosition(new THREE.Vector3()), deg = 180 / Math.PI;
const D = JSON.parse(fs.readFileSync(process.argv[2] || '/home/claude/anim/clips/all.json'));
const worst = {}, per = {};
for (const [S, N] of [['l', 'Left'], ['r', 'Right']]) {
  const shin = q(by(N + 'Leg')), foot = q(by(N + 'Foot')), rest = shin.clone().invert().multiply(foot);
  const toeLocal = by(N + 'ToeBase').position.clone(), toeRest = p(by(N + 'ToeBase')).y, ankleRest = p(by(N + 'Foot')).y;
  const upLocal = new THREE.Vector3(0, 1, 0).applyQuaternion(foot.clone().invert());
  const scale = by(N + 'Foot').getWorldScale(new THREE.Vector3()).x;
  for (const [move, fr] of Object.entries(D)) { let prev;
    const m = per[move] || (per[move] = { down: 0, up: 0, side: 0, step: 0, planted: 0, tilted: 0, sunk: 0 });
    fr.forEach((F, i) => { const Q = (k) => new THREE.Quaternion().fromArray(F.q[S + k]);
      const local = Q('Leg').invert().multiply(Q('Foot'));
      // the turn away from standing, read in model axes: x = toes down, y = toes out, z = sole roll
      const dq = shin.clone().multiply(local.clone().multiply(rest.clone().invert())).multiply(shin.clone().invert());
      if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
      const a = 2 * Math.acos(Math.min(1, dq.w)), k = a < 1e-6 ? 0 : a / Math.sin(a / 2) * deg;
      m.down = Math.max(m.down, dq.x * k); m.up = Math.max(m.up, -dq.x * k); m.side = Math.max(m.side, Math.abs(dq.y * k), Math.abs(dq.z * k));
      if (prev) m.step = Math.max(m.step, local.angleTo(prev) * deg); prev = local;
      const ankle = new THREE.Vector3().fromArray(F.at[S + 'Foot']), toe = toeLocal.clone().multiplyScalar(scale).applyQuaternion(Q('Foot')).add(ankle);
      // planted = a foot bone at floor level (flat stages only)
      if (['gym', 'wallrun', 'bounce'].includes(move)) return;
      if (Math.min(ankle.y - ankleRest, toe.y - toeRest) < 0.025 && !['roll', 'jump'].includes(F.tag) && F.tag !== 'AIR') {
        m.planted++; const tilt = upLocal.clone().applyQuaternion(Q('Foot')).angleTo(new THREE.Vector3(0, 1, 0)) * deg;
        if (tilt > 12 && ankle.y - ankleRest < 0.025) m.tilted++;
        if (Math.min(toe.y - toeRest, ankle.y - ankleRest) < -0.025) m.sunk++; } }); }
}
console.log('move        toes-down toes-up sideways 1-frame | planted  tilted  sunk');
for (const [k, m] of Object.entries(per)) console.log(k.padEnd(12), ...['down', 'up', 'side', 'step'].map((x) => m[x].toFixed(0).padStart(7)), '|', String(m.planted).padStart(6), String(m.tilted).padStart(7), String(m.sunk).padStart(5));
