import fs from 'fs';
const D=JSON.parse(fs.readFileSync(process.argv[2]||'/home/claude/anim/clips/all.json'));
const sub=(a,b)=>a.map((v,i)=>v-b[i]),n=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)},dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),ang=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(n(a),n(b)))))*57.3;
export const arm=(F,S)=>{const s=F.at[S+'UpperArm'],e=F.at[S+'ForeArm'],h=F.at[S+'Hand'];return{bend:ang(sub(e,s),sub(h,e)),hand:h[1]-F.at.hips?.[1],drop:ang(sub(h,s),[0,-1,0]),elbow:ang(sub(e,s),[0,-1,0])}};
for(const [k,fr] of Object.entries(D)){const line=[];const N=fr.length;const step=Math.max(1,Math.floor(N/14));
for(let i=0;i<N;i+=step){const F=fr[i];const l=arm(F,'l'),r=arm(F,'r');line.push(`${i}:${(F.tag||'').slice(0,5)} ${l.bend.toFixed(0)}/${r.bend.toFixed(0)} d${l.drop.toFixed(0)}/${r.drop.toFixed(0)}`)}
console.log(k,N,'|',line.join(' ; '))}
