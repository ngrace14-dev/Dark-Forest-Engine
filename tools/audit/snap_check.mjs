// largest one-frame turn of any bone relative to its parent, per move (what reads as a pop)
import fs from 'fs';
const D=JSON.parse(fs.readFileSync(process.argv[2]||'/home/claude/anim/clips/all.json'));
const P={spine:'hips',chest:'spine',neck:'chest',head:'neck',lShoulder:'chest',lUpperArm:'lShoulder',lForeArm:'lUpperArm',lHand:'lForeArm',rShoulder:'chest',rUpperArm:'rShoulder',rForeArm:'rUpperArm',rHand:'rForeArm',lUpLeg:'hips',lLeg:'lUpLeg',lFoot:'lLeg',rUpLeg:'hips',rLeg:'rUpLeg',rFoot:'rLeg',hips:null};
const inv=q=>[-q[0],-q[1],-q[2],q[3]],mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const ang=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.reduce((s,v,i)=>s+v*b[i],0))))*57.3;
const limit=+(process.argv[3]||30);
for(const [k,fr] of Object.entries(D)){const bad={};let n=0;
for(let i=1;i<fr.length;i++)for(const [b,p] of Object.entries(P)){const loc=F=>p?mul(inv(F.q[p]),F.q[b]):F.q[b];const d=ang(loc(fr[i-1]),loc(fr[i]));if(d>limit){n++;if(!bad[b]||d>bad[b][0])bad[b]=[d,i,fr[i].tag]}}
console.log(k.padEnd(10),n,Object.entries(bad).sort((a,b)=>b[1][0]-a[1][0]).slice(0,6).map(([b,v])=>`${b} ${v[0].toFixed(0)}@${v[1]} ${v[2]}`).join(', '))}
