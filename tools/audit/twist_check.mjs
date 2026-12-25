// how far each upper arm is rolled about its own length from the way it was bound (past ~90 deg the shoulder skin wrings)
import fs from 'fs';
const file=process.argv[2]||'/home/claude/anim/clips/all.json', model=process.argv[3]||'/home/claude/anim/hero.glb';
const D=JSON.parse(fs.readFileSync(file));const b=fs.readFileSync(model);const j=JSON.parse(b.slice(20,20+b.readUInt32LE(12)));
const inv=q=>[-q[0],-q[1],-q[2],q[3]],mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const node=n=>j.nodes.find(x=>x.name===n);
const arm=S=>{const u=node(S+'Arm'),f=node(S+'ForeArm');const t=f.translation,l=Math.hypot(...t);return{bind:u.rotation||[0,0,0,1],axis:t.map(v=>v/l)}};
const A={l:arm('Left'),r:arm('Right')};
export function twist(F,S){const d=mul(inv(A[S].bind),mul(inv(F.q[S+'Shoulder']),F.q[S+'UpperArm']));let a=2*Math.atan2(d[0]*A[S].axis[0]+d[1]*A[S].axis[1]+d[2]*A[S].axis[2],d[3])*57.3;while(a>180)a-=360;while(a<-180)a+=360;return a}
for(const [k,fr] of Object.entries(D)){const o=[];for(const S of ['l','r']){let m=0,at=0,n=0,sum=[];for(let i=0;i<fr.length;i++){const t=twist(fr[i],S);if(Math.abs(t)>Math.abs(m)){m=t;at=i}if(Math.abs(t)>100)n++}o.push(`${S} ${m.toFixed(0)}@${at} over100:${n}`)}console.log(k.padEnd(10),o.join('   '))}
