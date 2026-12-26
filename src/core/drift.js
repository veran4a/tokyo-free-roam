import {G,emit,on} from './state.js';
import {abs,min,max,hypot,atan2,sign,PI} from './math.js';

export const drift={on:false,score:0,combo:1,time:0,dist:0,angle:0,grace:0,dir:0,next:0,links:0,bank:0,show:0,last:null};
const end=(lost)=>{
  const d=drift;if(!d.on)return;
  d.on=false;
  const pts=lost?0:Math.round(d.score*d.combo);
  d.last={pts,time:d.time,dist:d.dist,combo:d.combo,lost,best:false};
  if(pts>150){
    const s=G.stats;if(pts>s.bestDrift){s.bestDrift=pts;d.last.best=true;}
    s.bestDriftTime=max(s.bestDriftTime,d.time);s.bestDriftDist=max(s.bestDriftDist,d.dist);s.driftTotal=(s.driftTotal||0)+pts;
  }
  d.show=pts>150||lost&&d.score>150?2.6:0;if(d.show)emit('drift',d.last);
};
export function updateDrift(dt){
  const v=G.vehicle,d=drift,m=v.m,sp=hypot(v.v.x,v.v.z),f=v.v.x*m[6]+v.v.z*m[8],l=v.v.x*m[0]+v.v.z*m[2],a=sp>4?atan2(l,f)*180/PI:0;
  d.show=max(0,d.show-dt);
  let rear=0;for(const w of v.wheels)if(!w.front&&w.contact)rear++;
  const ok=rear>0&&f>3&&sp>7.5&&abs(a)>(d.on?8:12)&&abs(a)<115;
  d.angle=a;
  if(ok){
    if(!d.on){d.on=true;d.score=0;d.combo=1;d.time=0;d.dist=0;d.dir=sign(a);d.next=2.5;d.links=0;}
    if(sign(a)!==d.dir){d.dir=sign(a);d.links++;d.combo=min(8,d.combo+.5);emit('combo',d.combo);}
    d.grace=1.25;d.time+=dt;d.dist+=sp*dt;
    d.score+=min(abs(a),65)*sp*dt*.34;
    if(d.time>d.next){d.next+=2.5;d.combo=min(8,d.combo+.25);}
  }else if(d.on){d.grace-=dt;if(d.grace<=0||sp<4)end(false);}
}
export const crashDrift=()=>end(true);
on('placed',()=>{drift.on=false;drift.show=0;});
