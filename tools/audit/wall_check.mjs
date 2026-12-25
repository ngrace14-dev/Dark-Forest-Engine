// node wall_check.mjs [recording.json]   how far each planted wall-run foot travels over the face
import fs from 'fs';
const W = JSON.parse(fs.readFileSync(process.argv[2] || '/home/claude/anim/clips/all.json')).wallrun;
for (const S of ['l', 'r']) { const runs = []; let cur = null;
  for (let i = 30; i < 130; i++) { const p = W[i].at[S + 'Foot']; if (p[0] > 0.61) { if (!cur) cur = { s: i, p }; cur.e = i; cur.q = p; } else if (cur) { runs.push(cur); cur = null; } }
  console.log(S, runs.map((r) => `${r.s}-${r.e} along ${(r.q[2] - r.p[2]).toFixed(2)} height ${(r.q[1] - r.p[1]).toFixed(2)}`).join(' | ')); }
