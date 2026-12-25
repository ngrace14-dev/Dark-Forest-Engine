// node spine_check.mjs [recording.json]   chest against hips: bend, side lean, twist, snaps
import fs from 'fs';
const THREE = await import('/home/claude/dfe-fix/node_modules/three/build/three.module.js');
const d = fs.readFileSync('/home/claude/anim/hero.glb'), j = JSON.parse(d.subarray(20, 20 + d.readUInt32LE(12)));
const nodes = j.nodes.map((n) => { const o = new THREE.Object3D(); o.name = n.name;
  if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
j.nodes.forEach((n, i) => (n.children || []).forEach((c) => nodes[i].add(nodes[c])));
const root = new THREE.Group(); nodes.forEach((o) => { if (!o.parent) root.add(o); }); root.updateMatrixWorld(true);
const rest = (n) => nodes.find((o) => o.name === n).getWorldQuaternion(new THREE.Quaternion()).invert();
const R = { hips: rest('Hips'), spine: rest('Spine02'), chest: rest('Spine') }, deg = 180 / Math.PI;
export const delta = (F, k) => new THREE.Quaternion().fromArray(F.q[k]).multiply(R[k]);
export function parts(F, from, to) { const rel = delta(F, from).invert().multiply(delta(F, to));
  const u = new THREE.Vector3(0, 1, 0).applyQuaternion(rel), f = new THREE.Vector3(0, 0, 1).applyQuaternion(rel);
  return { bend: Math.atan2(u.z, u.y) * deg, side: Math.atan2(u.x, u.y) * deg, twist: Math.atan2(f.x, f.z) * deg, rel }; }
export const heading = (F, k) => { const f = new THREE.Vector3(0, 0, 1).applyQuaternion(delta(F, k)); return Math.atan2(f.x, f.z) * deg; };
if (process.argv[1].endsWith('spine_check.mjs')) {
  const D = JSON.parse(fs.readFileSync(process.argv[2] || '/home/claude/anim/clips/all.json'));
  console.log('move        bend min/max   side   twist   1-frame');
  for (const [move, fr] of Object.entries(D)) { let lo = 0, hi = 0, s = 0, t = 0, st = 0, prev;
    for (const F of fr) { const p = parts(F, 'hips', 'chest'); lo = Math.min(lo, p.bend); hi = Math.max(hi, p.bend); s = Math.max(s, Math.abs(p.side)); t = Math.max(t, Math.abs(p.twist));
      if (prev) st = Math.max(st, prev.angleTo(p.rel) * deg); prev = p.rel; }
    console.log(move.padEnd(12), (lo.toFixed(0) + ' / ' + hi.toFixed(0)).padStart(10), s.toFixed(0).padStart(7), t.toFixed(0).padStart(7), st.toFixed(0).padStart(8)); }
}
