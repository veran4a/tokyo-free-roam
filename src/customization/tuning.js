import {clamp,lerp} from '../core/math.js';

const L=(label,...lv)=>({label,levels:lv});
export const PERF={
  engine:L('Motor',['Fabrika',1,0],['Sokak',1.10,4],['Spor',1.22,8],['Yarış',1.38,14]),
  turbo:L('Turbo',['Fabrika',0,0],['Küçük',.08,6],['Orta',.16,10],['Büyük',.28,16]),
  exhaust:L('Egzoz',['Fabrika',1,0],['Spor',1.03,-5],['Titanyum',1.06,-12]),
  gearbox:L('Şanzıman',['Fabrika',1],['Kısa oran',.72],['Sıralı yarış',.4]),
  brakes:L('Frenler',['Fabrika',1,0],['Delikli disk',1.09,-3],['Karbon seramik',1.2,-14]),
  suspension:L('Süspansiyon',['Fabrika',1,1],['Spor',1.18,1.12],['Coilover',1.38,1.22],['Arazi',.86,1.15]),
  diff:L('Diferansiyel',['Fabrika',0],['Sınırlı kaydırmalı',.2],['Drift kilitli',.5]),
  tyres:L('Lastik hamuru',['Sokak',1,1,.35],['Spor',1.07,.97,.3],['Yarı slick',1.15,.84,.15],['Yağmur',.95,1.16,.4],['Arazi',.90,1.03,.85],['Drift',.90,.92,.3]),
  weight:L('Ağırlık azaltma',['Yok',0],['İç mekân',.04],['Karbon panel',.08],['Yarış kabuğu',.13]),
  aero:L('Aerodinamik',['Fabrika',0,0],['Düşük sürtünme',-.05,-.07],['Yol',.22,.03],['Pist',.55,.09]),
  nitro:L('Nitro',['Küçük',4,.055],['Orta',6,.075],['Büyük',9,.095])
};
export const FACTORY_PERF={engine:0,turbo:0,exhaust:0,gearbox:0,brakes:0,suspension:0,diff:0,tyres:0,weight:0,aero:0,nitro:0};
export const FACTORY_WHEEL={rim:0,dia:0,width:0,profile:0,camber:0,offset:0};

export function torqueCurve(spec,build){
  const p=build?.perf||FACTORY_PERF,e=PERF.engine.levels[p.engine][1]*PERF.exhaust.levels[p.exhaust][1],t=PERF.turbo.levels[p.turbo][1];
  const peakT=spec.power*1000/(spec.peak*Math.PI/30);
  return rpm=>{
    const x=rpm/spec.peak;
    let k;
    if(spec.electric){k=x<.42?1/.42:1/Math.max(x,.42);k=Math.min(k,2.38);if(rpm>spec.redline*.96)k*=clamp((spec.redline-rpm)/(spec.redline*.04),0,1);return peakT*k*e;}
    const low=lerp(.42,1.18,spec.flat),plate=lerp(1.12,1.34,spec.flat);
    k=x<.55?lerp(low,plate,clamp((x-.12)/.43,0,1)**.75):x<1?lerp(plate,1,((x-.55)/.45)**1.5):Math.max(0,1-(x-1)*1.5);
    return peakT*k*(e+t*clamp((x-.35)*2.2,0,1));
  };
}
export function derive(spec,build){
  const p={...FACTORY_PERF,...build?.perf},wf={...FACTORY_WHEEL,...build?.wheelF},wr={...FACTORY_WHEEL,...build?.wheelR},v=(k,i)=>PERF[k].levels[p[k]][i];
  const ride=build?.ride||0,wing=build?.aeroParts||0;
  const mass=spec.mass*(1-v('weight',1))+v('engine',2)+v('turbo',2)+v('exhaust',2)+v('brakes',2);
  const wide=build?.wide||0,q=v('suspension',1),ty=v('tyres',1);
  const R=(r,w)=>r+(w.profile||0)*.006;
  const t={
    spec,mass,cgh:spec.cgh+ride,cgz:spec.cgz,zf:spec.zf,zr:spec.zr,
    tf:spec.tf+wide*.04+wf.offset,tr:spec.tr+wide*.05+wr.offset,rf:R(spec.rf,wf),rr:R(spec.rr,wr),wf:spec.wf+wf.width,wr:spec.wr+wr.width,
    muF:spec.muF*ty*(1+wf.width*1.1)*(1-wf.profile*.006)*(1-Math.abs(wf.camber+.03)*.35),muR:spec.muR*ty*(1+wr.width*1.1)*(1-wr.profile*.006)*(1-Math.abs(wr.camber+.02)*.35),
    wet:v('tyres',2),loose:Math.max(v('tyres',3),spec.offroad||0),
    brake:spec.brake*v('brakes',1),cda:spec.cda*(1+v('aero',2))+wing*.018+wide*.02,
    clf:Math.max(0,spec.clf+v('aero',1)*.7+wing*.05),clr:Math.max(0,spec.clr+v('aero',1)+wing*.14),
    freqF:spec.freqF*Math.sqrt(q),freqR:spec.freqR*Math.sqrt(q),damp:spec.damp*v('suspension',2),
    bump:clamp(spec.travel*.5+ride*.7,.035,.2),droop:clamp(spec.travel*.5+(p.suspension===3?.04:0),.04,.2),clear:spec.clear+ride,ride,
    steer:spec.steer,lsd:clamp(spec.lsd+v('diff',1),0,1.3),shift:spec.shift*v('gearbox',1),front:spec.front,
    gears:spec.gears,final:spec.final*(p.gearbox?1.04:1),redline:spec.redline+(p.engine>1?250:0),idle:spec.idle,boost:clamp(spec.boost+v('turbo',1)*1.4,0,.9),
    nitro:v('nitro',1),nitroRate:v('nitro',2),nitroForce:.42*spec.mass*9.81,torque:torqueCurve(spec,build),electric:!!spec.electric,drift:p.tyres===5||p.diff===2
  };
  let best=0;
  for(let r=1000;r<t.redline;r+=200)best=Math.max(best,t.torque(r)*r*Math.PI/30);
  t.power=best/1000;
  return t;
}
export function performance(spec,build){
  const t=derive(spec,build);
  let v=0,s=0,time=0,t100=0,t200=0,g=0;
  const muD=t.front===0?t.muR*.56:t.front===1?t.muF*.52:Math.min(t.muF,t.muR)*.98;
  let shift=0;
  while(time<120){
    const R=t.front===1?t.rf:t.rr;
    let rpm=v/R*t.gears[g]*t.final*9.549;
    if(rpm>t.redline*.975&&g<t.gears.length-1){g++;shift=t.shift;rpm=v/R*t.gears[g]*t.final*9.549;}
    rpm=Math.max(rpm,t.electric?1:Math.min(t.redline*.55,2600+v*120));
    let F=shift>0?0:t.torque(Math.min(rpm,t.redline))*t.gears[g]*t.final/R*.9;
    if(rpm>t.redline)F=0;
    shift-=.01;
    const df=(t.clf+t.clr)*v*v*.6;
    F=Math.min(F,muD*(t.mass*9.81+df));
    const a=(F-.6125*t.cda*v*v-t.mass*9.81*.013)/t.mass;
    v+=a*.01;s+=v*.01;time+=.01;
    if(!t100&&v>27.78)t100=time;
    if(!t200&&v>55.56)t200=time;
    if(time>20&&a<.006)break;
  }
  const mu=(t.muF+t.muR)/2,vb=27.78,brk=vb*vb/(2*9.81*Math.min(mu*.97,t.brake*1.02));
  const lat=u=>mu*.93*(1+(t.clf+t.clr)*u*u*.6/(t.mass*9.81));
  return{power:t.power*1.341,mass:t.mass,top:v*3.6,t100,t200,brake:brk,grip:lat(25),grip200:lat(55.6),downforce:(t.clf+t.clr)*55.6*55.6*.6/9.81,drive:t.front,tune:t};
}
