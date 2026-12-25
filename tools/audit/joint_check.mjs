// node joint_check.mjs [recording.json]   one-frame snaps and wrist limits, per joint and per move
import fs from 'fs';
const THREE = await import('/home/claude/dfe-fix/node_modules/three/build/three.module.js');
const d = fs.readFileSync('/home/claude/anim/hero.glb'), j = JSON.parse(d.subarray(20, 20 + d.readUInt32LE(12)));
const nodes = j.nodes.map((n) => { const o = new THREE.Object3D(); o.name = n.name;
  if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
j.nodes.forEach((n, i) => (n.children || []).forEach((c) => nodes[i].add(nodes[c])));
const root = new THREE.Group(); nodes.forEach((o) => { if (!o.parent) root.add(o); }); root.updateMatrixWorld(true);
const by = (n) => nodes.find((o) => o.name === n), q = (o) => o.getWorldQuaternion(new THREE.Quaternion()), deg = 180 / Math.PI;
const D = JSON.parse(fs.readFileSync(process.argv[2] || '/home/claude/anim/clips/all.json'));
for (const [S, N] of [['l', 'Left'], ['r', 'Right']]) {
  const rest = q(by(N + 'ForeArm')).invert().multiply(q(by(N + 'Hand'))), axis = by(N + 'Hand').position.clone().normalize();
  let snapH = [0, ''], snapF = [0, ''], bend = [0, ''], twist = [0, ''], snaps = {};
  for (const [move, fr] of Object.entries(D)) { let ph, pf;
    fr.forEach((F, i) => { const Q = (k) => new THREE.Quaternion().fromArray(F.q[S + k]);
      const h = Q('ForeArm').invert().multiply(Q('Hand')), f = Q('UpperArm').invert().multiply(Q('ForeArm'));
      // wrist away from straight, split into bend (swing) and twist about the forearm
      const dq = h.clone().multiply(rest.clone().invert()); const p = dq.x * axis.x + dq.y * axis.y + dq.z * axis.z;
      const tw = new THREE.Quaternion(axis.x * p, axis.y * p, axis.z * p, dq.w).normalize(), sw = dq.clone().multiply(tw.clone().invert());
      const b = 2 * Math.acos(Math.min(1, Math.abs(sw.w))) * deg, t = 2 * Math.acos(Math.min(1, Math.abs(tw.w))) * deg;
      if (b > bend[0]) bend = [b, move + ':' + i]; if (t > twist[0]) twist = [t, move + ':' + i];
      if (ph) { const a = h.angleTo(ph) * deg, c = f.angleTo(pf) * deg; if (a > snapH[0]) snapH = [a, move + ':' + i]; if (c > snapF[0]) snapF = [c, move + ':' + i];
        if (Math.max(a, c) > 30 && !['attack', 'punch'].includes(move)) snaps[move] = (snaps[move] || 0) + 1; }
      ph = h; pf = f; }); }
  const s = (x) => x[0].toFixed(0).padStart(4) + ' ' + x[1];
  console.log(S, '| wrist jump', s(snapH), '| forearm jump', s(snapF), '| bend max', s(bend), '| twist max', s(twist), '| frames over 30', JSON.stringify(snaps));
}
