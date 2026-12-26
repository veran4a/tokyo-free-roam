import {G,emit,on} from './state.js';
import {findRoute,follow} from '../world/roadnet.js';
import {hypot} from './math.js';

export const gps={route:null,wait:0,ms:0,ver:0,lost:0};
export function setTarget(t){
  G.target=t?{x:t.x,z:t.z,y:t.y||0,name:t.name||'İşaretlenen nokta'}:null;
  gps.route=null;gps.ver++;
  if(t)compute();
  emit('target',G.target);
}
export function compute(){
  const v=G.vehicle,t=G.target;if(!t||!v)return;
  const t0=performance.now();
  gps.route=findRoute({x:v.p.x,y:v.p.y,z:v.p.z,yaw:v.yaw},t);gps.ms=performance.now()-t0;gps.ver++;gps.wait=1.2;gps.lost=0;
  if(gps.route)follow(gps.route,v.p.x,v.p.z);
}
export function updateGps(dt){
  const t=G.target,v=G.vehicle;if(!t)return;
  gps.wait-=dt;
  const r=gps.route;
  if(!r){if(gps.wait<=0){compute();gps.wait=3;}return;}
  follow(r,v.p.x,v.p.z);
  gps.lost=r.off>38?gps.lost+dt:0;
  if(gps.lost>.9&&gps.wait<=0)compute();
  if(hypot(v.p.x-t.x,v.p.z-t.z)<32||r.left<12&&r.off<20){const n=t.name;setTarget(null);emit('arrive',n);}
}
on('placed',()=>{if(G.target){gps.route=null;gps.wait=.2;}});
