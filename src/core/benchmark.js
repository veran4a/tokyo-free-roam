import {G} from './state.js';
import {RT,loadAround,placeCar,pickWeather,post,START,nearestRoad} from './game.js';
import {PLACES,spotFor} from './places.js';
import {ROAD} from '../world/roads.js';
import {findRoute} from '../world/roadnet.js';
import {autopilot} from './autopilot.js';
import {trafficCars} from '../traffic/traffic.js';
import {S,warp,fd} from '../world/layout.js';
import {cam} from './camera.js';
import {matchProfile,PROFILES} from './settings.js';

const roadSpot=(id,f)=>{const r=ROAD[id],i=Math.floor(r.n*f),l=Math.min(r.HW[i]*.5,6);return{x:r.X[i]+r.TZ[i]*l,y:r.Y[i]+.1,z:r.Z[i]-r.TX[i]*l,yaw:Math.atan2(r.TX[i],r.TZ[i])};};
const roadEnd=(id,f)=>{const r=ROAD[id],i=Math.floor(r.n*f);return{x:r.X[i],y:r.Y[i],z:r.Z[i]};};
const city=(i,j,a)=>{const w=warp(i*S+4,j*S+a);return{x:w[0],y:.1,z:w[1],yaw:Math.atan2(fd(j*S+a),1)};};
export const STAGES=[
  ['Yoğun Tokyo',()=>city(2,-1,20),()=>city(2,4,0),'after',21.5,3,21],
  ['Trafikli kavşaklar',()=>city(4,-3,40),()=>city(1,1,0),'clear',12.5,3,15],
  ['Yağmurlu gece',()=>city(1,0,20),()=>city(4,3,0),'heavy',22.5,2,19],
  ['Orman',()=>roadSpot('orman',.30),()=>roadEnd('orman',.8),'partly',9.5,1,23],
  ['Dağ',()=>roadSpot('toge',.18),()=>roadEnd('toge',.40),'clear',15.6,1,18],
  ['Otoyol',()=>roadSpot('kuzey',.12),()=>roadEnd('kuzey',.30),'clear',17.35,2,62],
  ['Sahil',()=>roadSpot('sahil',.22),()=>roadEnd('sahil',.5),'clear',17.6,1,30]
];
export const bench={on:false,abort:false,stage:-1};
export async function runBenchmark(onStage,{seconds=9}={}){
  const s=G.settings,keep={traffic:s.traffic,weather:s.weather,hour:s.hour,fps:s.fps,vsync:s.vsync,autoWeather:s.autoWeather,timeFlow:s.timeFlow,dynamic:s.dynamic},v=G.vehicle,home={x:v.p.x,y:v.p.y-v.t.cgh,z:v.p.z,yaw:v.yaw},wk={...G.weather},cm=cam.mode;
  const all=[],stages=[];let calls=0,tris=0,gpu=0,gn=0,n=0,done=true;
  Object.assign(bench,{on:true,abort:false});Object.assign(s,{fps:0,vsync:false,autoWeather:false,timeFlow:0,dynamic:false});cam.mode=0;
  try{
    for(let q=0;q<STAGES.length;q++){
      if(bench.abort){done=false;break;}
      const [name,a,b,w,h,t,sp]=STAGES[q];bench.stage=q;onStage(q,name,'yükleniyor');
      G.mode='benchload';s.traffic=t;s.hour=h;pickWeather(w,true);RT.envAll=true;
      const p=a();await loadAround(p.x,p.z);placeCar(p);
      const r=findRoute({...p},b());
      G.mode='bench';RT.auto=(dt,vv)=>{const L=autopilot(vv,r,{v:sp,lead:u=>lead(vv,u)});if(L<20)vv.in.throttle=0;};
      await wait(1.6);onStage(q,name,'ölçülüyor');
      const F=[];let last=performance.now(),stop=false;
      RT.onFrame=now=>{F.push(now-last);last=now;calls+=RT.calls;tris+=RT.tris;n++;if(post.gpu.ok&&post.gpu.ms){gpu+=post.gpu.ms;gn++;}};
      await wait(seconds,()=>bench.abort);RT.onFrame=null;
      F.shift();if(F.length>5){all.push(...F);stages.push({name,...sum(F)});}
    }
  }finally{
    RT.onFrame=null;RT.auto=null;G.mode='benchload';Object.assign(s,keep);cam.mode=cm;pickWeather(keep.weather,true);Object.assign(G.weather,wk);RT.envAll=true;
    onStage(-1,'','geri dönülüyor');await loadAround(home.x,home.z);placeCar(home,true);bench.on=false;bench.stage=-1;
  }
  if(all.length<30)return null;
  const mem=performance.memory?.usedJSHeapSize;
  return{done,...sum(all),stages,times:all,calls:calls/n,tris:tris/n,gpu:gn?gpu/gn:null,mem:mem?mem/1048576:null,w:post.view.w,h:post.view.h,pw:post.view.pw,ph:post.view.ph,profile:matchProfile(s),label:PROFILES[matchProfile(s)]?.label||'Özel',date:new Date().toISOString()};
}
function lead(v,sp){
  let g=1e9,vl=0;const m=v.m;for(const c of trafficCars){const dx=c.x-v.p.x,dz=c.z-v.p.z,lz=dx*m[6]+dz*m[8],lx=dx*m[0]+dz*m[2];if(lz>0&&lz<60&&Math.abs(lx)<2.4&&Math.abs(c.y-v.p.y)<3){const d=lz-c.t.L/2-3;if(d<g){g=d;vl=c.v;}}}
  return g>1e8?1e3:Math.max(0,vl+(g-4)*.5);
}
const wait=(sec,stop)=>new Promise(r=>{const t0=performance.now(),f=()=>{if(stop?.()||performance.now()-t0>=sec*1000)r();else setTimeout(f,30);};f();});
export function sum(F){
  const s=[...F].sort((a,b)=>b-a),n=s.length,avg=F.reduce((a,b)=>a+b,0)/n,low=k=>{const m=Math.max(1,Math.round(n*k));let q=0;for(let i=0;i<m;i++)q+=s[i];return 1000/(q/m);};
  return{frames:n,avg:1000/avg,ms:avg,min:1000/s[0],max:1000/s[n-1],low1:low(.01),low01:low(.001)};
}
export function hz(){return new Promise(r=>{const T=[];const f=t=>{T.push(t);if(T.length<40)requestAnimationFrame(f);else{const d=T.slice(1).map((v,i)=>v-T[i]).sort((a,b)=>a-b);r(Math.round(1000/d[d.length>>1]));}};requestAnimationFrame(f);});}
