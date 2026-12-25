// node neck_check.mjs [recording.json]   head against chest: nod, tilt, turn, snaps
import fs from 'fs';
const THREE = await import('/home/claude/dfe-fix/node_modules/three/build/three.module.js');
const d = fs.readFileSync('/home/claude/anim/hero.glb'), j = JSON.parse(d.subarray(20, 20 + d.readUInt32LE(12)));
const nodes = j.nodes.map((n) => { const o = new THREE.Object3D(); o.name = n.name;
  if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
j.nodes.forEach((n, i) => (n.children || []).forEach((c) => nodes[i].add(nodes[c])));
const root = new THREE.Group(); nodes.forEach((o) => { if (!o.parent) root.add(o); }); root.updateMatrixWorld(true);
const rest = (n) => nodes.find((o) => o.name === n).getWorldQuaternion(new THREE.Quaternion()).invert();
const R = { chest: rest('Spine'), head: rest('Head'), neck: rest('neck') }, deg = 180 / Math.PI;
const D = JSON.parse(fs.readFileSync(process.argv[2] || '/home/claude/anim/clips/all.json'));
const dq = (F, k) => new THREE.Quaternion().fromArray(F.q[k]).multiply(R[k]);
console.log('move        turn@f    nod down/up   tilt@f   neck alone   1-frame   frames past range');
for (const [move, fr] of Object.entries(D)) { let t = [0, 0], down = 0, up = 0, ti = [0, 0], nk = 0, st = 0, over = 0, prev;
  fr.forEach((F, i) => { const rel = dq(F, 'chest').invert().multiply(dq(F, 'head'));
    // swing the face direction first, what is left over is tilt
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(rel), turn = Math.atan2(f.x, f.z) * deg, nod = -Math.asin(THREE.MathUtils.clamp(f.y, -1, 1)) * deg;
    const u = new THREE.Vector3(0, 1, 0).applyQuaternion(rel.clone()).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(nod / deg, turn / deg, 0, 'YXZ')).invert());
    const tilt = Math.atan2(u.x, u.y) * deg;
    if (Math.abs(turn) > t[0]) t = [Math.abs(turn), i]; down = Math.max(down, nod); up = Math.max(up, -nod); if (Math.abs(tilt) > ti[0]) ti = [Math.abs(tilt), i];
    nk = Math.max(nk, dq(F, 'chest').angleTo(dq(F, 'neck')) * deg);
    if (prev) st = Math.max(st, prev.angleTo(rel) * deg); prev = rel;
    if (Math.abs(turn) > 80 || nod > 60 || -nod > 65 || Math.abs(tilt) > 40) over++; });
  console.log(move.padEnd(12), (t[0].toFixed(0) + '@' + t[1]).padStart(8), (down.toFixed(0) + ' / ' + up.toFixed(0)).padStart(12), (ti[0].toFixed(0) + '@' + ti[1]).padStart(9), nk.toFixed(0).padStart(9), st.toFixed(0).padStart(10), String(over).padStart(12)); }
