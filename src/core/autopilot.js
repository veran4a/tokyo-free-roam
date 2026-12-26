import {abs,min,max,clamp,hypot,atan2,sqrt,angDiff,lerp} from './math.js';
import {follow} from '../world/roadnet.js';

const P={x:0,z:0};
function at(r,d,o){
  let i=r.i;while(i<r.n-2&&r.D[i+1]<d)i++;
  const t=clamp((d-r.D[i])/((r.D[i+1]-r.D[i])||1),0,1),dx=r.X[i+1]-r.X[i],dz=r.Z[i+1]-r.Z[i],l=hypot(dx,dz)||1,L=lerp(r.L[i],r.L[i+1],t);
  o.x=r.X[i]+dx*t+dz/l*L;o.z=r.Z[i]+dz*t-dx/l*L;o.a=atan2(dx,dz);return o;
}
const A={},B={};
export function autopilot(v,r,o={}){
  const i=v.in,sp=max(0,v.vf);follow(r,v.p.x,v.p.z);
  at(r,r.at+6+sp*.62,P);
  const e=angDiff(atan2(P.x-v.p.x,P.z-v.p.z),v.yaw);
  let vt=o.v||22;
  for(const q of[6,14,24,38,56,80,110]){if(q>12+sp*3.4)break;at(r,r.at+q,A);at(r,r.at+q+14,B);const c=abs(angDiff(B.a,A.a))/14;vt=min(vt,sqrt((o.g||5.2)/max(c,1e-4)+q*(o.b||7)));}
  if(o.lead)vt=min(vt,o.lead(sp));
  i.steer=clamp(e*2.6,-1,1);i.analog=true;i.hand=0;i.nitro=0;
  const d=vt-sp;i.throttle=d>0?clamp(d*.35+.12,0,1):0;i.brake=d<-1?clamp(-d*.22,0,1):0;
  return r.left;
}
