// node shoulder_check.mjs [recording.json]   how far the upper arms reach back and how fast they swing
import fs from 'fs';
const D = JSON.parse(fs.readFileSync(process.argv[2] || '/home/claude/anim/clips/all.json')), deg = 180 / Math.PI;
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
console.log('move        back max@f   1-frame swing@f');
for (const [move, fr] of Object.entries(D)) { let back = [0, 0], step = [0, 0]; const prev = {};
  fr.forEach((F, i) => { const up = unit(sub(F.at.neck, F.at.spine)), side = unit(sub(F.at.lUpperArm, F.at.rUpperArm));
    let f = [side[1] * up[2] - side[2] * up[1], side[2] * up[0] - side[0] * up[2], side[0] * up[1] - side[1] * up[0]]; f = unit(f);
    for (const S of ['l', 'r']) { const d = unit(sub(F.at[S + 'ForeArm'], F.at[S + 'UpperArm'])), a = Math.atan2(dot(d, f), -dot(d, up)) * deg;
      if (a < 0 && a > -115 && -a > back[0]) back = [-a, i];
      if (prev[S]) { const s = Math.acos(Math.max(-1, Math.min(1, dot(d, prev[S])))) * deg; if (s > step[0]) step = [s, i]; } prev[S] = d; } });
  console.log(move.padEnd(12), (back[0].toFixed(0) + '@' + back[1]).padStart(9), (step[0].toFixed(0) + '@' + step[1]).padStart(12)); }
