import {G,on} from '../core/state.js';
import {PI,sin,cos,abs,min,max,pow,clamp,lerp,sstep,exp} from '../core/math.js';

const S={on:false,A:null};
export const Snd=S;
let A,out,rev,nb,E=null,n={};
const gain=(v,to)=>{const g=A.createGain();g.gain.value=v;g.connect(to);return g;};
const filt=(ty,f,q,to)=>{const l=A.createBiquadFilter();l.type=ty;l.frequency.value=f;l.Q.value=q;l.connect(to);return l;};
const osc=(ty,to,v,f=100)=>{const o=A.createOscillator();if(typeof ty==='string')o.type=ty;else o.setPeriodicWave(ty);o.frequency.value=f;const g=gain(v,to);o.connect(g);o.start();o.g=g;return o;};
const noise=(to,rate=1)=>{const s=A.createBufferSource();s.buffer=nb;s.loop=true;s.playbackRate.value=rate;s.connect(to);s.start(0,Math.random()*2);return s;};
const set=(p,v,k=.04)=>p.setTargetAtTime(v,A.currentTime,k);
export function initAudio(){
  if(S.on){if(A.state==='suspended')A.resume();return;}
  try{A=S.A=new(window.AudioContext||window.webkitAudioContext)();}catch{return;}
  S.on=true;
  const cp=A.createDynamicsCompressor();cp.threshold.value=-14;cp.ratio.value=5;cp.connect(A.destination);
  out=S.out=n.master=gain(0,cp);
  const len=A.sampleRate*3;nb=A.createBuffer(1,len,A.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
  const ir=A.createBuffer(2,A.sampleRate*1.9,A.sampleRate);for(let c=0;c<2;c++){const q=ir.getChannelData(c);for(let i=0;i<q.length;i++)q[i]=(Math.random()*2-1)*pow(1-i/q.length,3);}
  rev=A.createConvolver();rev.buffer=ir;n.rev=gain(.14,out);rev.connect(n.rev);
  n.eng=gain(1,out);n.eng.connect(rev);n.fx=gain(1,out);n.fx.connect(rev);n.amb=gain(1,out);n.trf=gain(1,out);n.trf.connect(rev);
  n.scG=gain(0,n.fx);n.scF=filt('bandpass',1150,5,n.scG);n.sc2=filt('bandpass',2300,7,n.scG);noise(n.scF);noise(n.sc2);
  n.gvG=gain(0,n.fx);n.gvF=filt('lowpass',900,.6,n.gvG);noise(n.gvF,.7);
  n.wnG=gain(0,n.fx);n.wnF=filt('lowpass',500,.4,n.wnG);noise(n.wnF);
  n.wtG=gain(0,n.fx);noise(filt('bandpass',3000,.5,n.wtG));
  n.nsG=gain(0,n.eng);noise(filt('bandpass',4200,.7,n.nsG));
  n.rnG=gain(0,n.amb);noise(filt('highpass',1600,.3,n.rnG));n.rnR=gain(0,n.amb);noise(filt('lowpass',420,.5,n.rnR));
  n.ctG=gain(0,n.amb);noise(filt('lowpass',210,.4,n.ctG),.6);const c2=filt('bandpass',620,.4,gain(.12,n.ctG));noise(c2,.5);
  n.ntG=gain(0,n.amb);n.ntF=filt('bandpass',900,.35,n.ntG);noise(n.ntF,.5);
  n.seG=gain(0,n.amb);noise(filt('lowpass',560,.3,n.seG),.55);
  n.crG=gain(0,n.amb);const cr=osc('sine',n.crG,.5,4300),cr2=osc('sine',n.crG,.4,3900),lf=A.createOscillator(),lg=A.createGain();lf.type='square';lf.frequency.value=17;lg.gain.value=.5;lf.connect(lg);lg.connect(cr.g.gain);lf.start();
  n.trG=gain(0,n.trf);n.trF=filt('lowpass',420,.6,n.trG);n.trO=osc('sawtooth',n.trF,.4,70);noise(n.trF,.6);
  n.hrG=gain(0,n.fx);const hf=filt('bandpass',900,.7,n.hrG);osc('sawtooth',hf,.5,415);osc('sawtooth',hf,.5,523);
  buildEngine(G.spec);volumes();
}
export function volumes(){
  if(!S.on)return;const s=G.settings;
  set(n.master.gain,s.mute?0:s.volMaster,.05);n.eng.gain.value=s.volEngine;n.fx.gain.value=s.volFx;n.amb.gain.value=s.volAmbient;n.trf.gain.value=s.volTraffic;
}
const curve=k=>{const c=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/511.5-1;c[i]=Math.tanh(x*k+.25*x*x);}return c;};
export function buildEngine(spec){
  if(!S.on||!spec)return;
  if(E){const o=E;set(o.g.gain,0,.03);setTimeout(()=>{for(const q of o.src)try{q.stop();}catch{}o.g.disconnect();},300);}
  const e=spec.engine,ev=e.type==='ev'||e.cyl===0,g=gain(0,n.eng),lp=filt('lowpass',800,1.2,g),src=[];
  E={g,lp,ev,e,src,spec};
  const pk=E.pk=filt('peaking',420,1.1,lp);pk.gain.value=5+e.deep*5;
  const sh=A.createWaveShaper();sh.curve=curve(1.7+e.rough*2.2);sh.oversample='2x';sh.connect(pk);const mx=gain(.6,sh);
  if(ev){
    E.o=[osc('sine',lp,.5),osc('triangle',lp,.3),osc('sine',lp,.22),osc('sine',lp,.12)];src.push(...E.o);
  }else{
    const N=e.cyl,H=min(96,N*9),re=new Float32Array(H+1),im=new Float32Array(H+1);
    for(let k=1;k<=H;k++){
      const m=k/N,near=abs(m-Math.round(m))<1e-6,half=abs(m*2-Math.round(m*2))<1e-6;
      let a=near?1/pow(m,.62+(1-e.bright)*.65):half?(.20+.42*e.rough)/pow(m+.4,1):(e.rough*.20)/(1+m*1.6);
      if(e.type==='v8'||e.type==='muscle'||e.type==='v8x')a+=(k%N===N/2?.34*e.deep:0);
      if(k<N*.6)a*=.5+e.deep*.9;
      const p=k*2.399;re[k]=a*cos(p);im[k]=a*sin(p);
    }
    const w=A.createPeriodicWave(re,im);
    E.o=[osc(w,mx,.55),osc(w,mx,.30)];E.o[1].detune.value=7+e.rough*9;src.push(...E.o);
    E.sub=osc('triangle',mx,.25+e.deep*.35);src.push(E.sub);
    E.inG=gain(.1,mx);E.inF=filt('bandpass',900,.8,E.inG);src.push(noise(E.inF));
    const lf=A.createOscillator(),lg=E.lg=gain(6,E.o[0].detune);lf.frequency.value=11;lf.connect(lg);lf.start();src.push(lf);
  }
  E.tbG=gain(0,g);E.tb=osc('sine',E.tbG,1,3000);src.push(E.tb);
}
export function burst(ty,f0,f1,q,v,dur,at=.004,bus='fx',pan=0){
  if(!S.on||v<.002)return null;
  const t=A.currentTime,s=A.createBufferSource();s.buffer=nb;const g=gain(0,n[bus]),l=filt(ty,f0,q,g);
  l.frequency.setValueAtTime(f0,t);l.frequency.exponentialRampToValueAtTime(max(f1,20),t+dur);s.connect(l);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+at);g.gain.exponentialRampToValueAtTime(.0008,t+dur);s.start(t,Math.random()*2);s.stop(t+dur+.05);s.onended=()=>g.disconnect();
  return g;
}
export function thump(f0,f1,v,dur,bus='fx',ty='sine'){
  if(!S.on||v<.002)return;
  const t=A.currentTime,o=A.createOscillator(),g=gain(0,n[bus]);o.type=ty;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);o.connect(g);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.start(t);o.stop(t+dur+.05);o.onended=()=>g.disconnect();
}
const ring=(f,v,dur)=>{for(const [m,a] of[[1,1],[2.76,.55],[5.4,.3]])thump(f*m,f*m*.985,v*a,dur/(m*.6+.4),'fx','triangle');};
export const sfx={
  shift(up){if(!E||E.ev)return;const k=E.spec.engine.rough*.4+.5;burst('lowpass',up?2400:1400,180,1,(up?.5:.22)*k,up?.15:.1,.004,'eng');thump(up?140:105,45,(up?.42:.2)*k,.13,'eng');},
  pop(p){if(!E||E.ev)return;const c=2+(Math.random()*3|0);for(let i=0;i<c;i++)setTimeout(()=>{burst('lowpass',2300-i*300,160,1,(.45-i*.07)*p,.12,.003,'eng');thump(130,50,.3*p,.1,'eng');},i*65+Math.random()*25);},
  blow(b){if(!S.on||!E||!E.e.turbo)return;const g=burst('bandpass',4600,1100,3.2,.40*b,.5,.01,'eng');if(!g)return;const t=A.currentTime,o=A.createOscillator(),k=A.createGain();o.type='square';o.frequency.setValueAtTime(34,t);o.frequency.linearRampToValueAtTime(17,t+.5);k.gain.value=.12*b;o.connect(k);k.connect(g.gain);o.start(t);o.stop(t+.5);},
  hit(h){burst('lowpass',1700+h*2500,120,.8,.4+h*.8,.28+h*.3);thump(120,32,.4+h*.6,.32);burst('bandpass',3400,1900,9,.3*h,.5);if(h>.5)burst('highpass',5200,3000,1,.3*h,.7);},
  scrape(p){burst('bandpass',2400+Math.random()*1200,1500,3,.12+.2*p,.12);},
  land(h){thump(85,30,.3+h*.7,.28);burst('lowpass',620,90,1,.2+h*.5,.2);},
  nitro(){burst('highpass',2500,6500,.8,.3,.5,.03,'eng');thump(75,38,.35,.4,'eng');},
  wood(p){for(let i=0;i<4;i++)setTimeout(()=>{burst('bandpass',900+Math.random()*1500,300,1.6,(.5-i*.08)*p,.09);},i*28+Math.random()*20);thump(190,70,.4*p,.1);},
  metal(p){ring(420+Math.random()*320,.13*p,.5);burst('bandpass',3000,1700,4,.3*p,.22);thump(150,60,.3*p,.12);},
  plastic(p){thump(230+Math.random()*80,95,.4*p,.09);burst('lowpass',1500,260,1.2,.35*p,.10);},
  glass(p){for(let i=0;i<7;i++)setTimeout(()=>thump(3200+Math.random()*4200,2800,.05*p,.12,'fx','triangle'),Math.random()*180);burst('highpass',4800,3500,1,.3*p,.25);},
  thunder(d){setTimeout(()=>{burst('lowpass',420,50,.6,.9,3.2,.08,'amb');thump(60,26,.6,1.6,'amb');},d*1000);},
  tick(hi){thump(hi?1300:950,900,.05,.025,'fx','square');},
  honk(k,big){if(!S.on)return;const t=A.currentTime;for(const f of big?[196,247]:[392,494]){const o=A.createOscillator(),g=A.createGain(),l=A.createBiquadFilter();o.type='sawtooth';o.frequency.value=f*(.97+Math.random()*.06);l.type='lowpass';l.frequency.value=1800;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.07*k,t+.02);g.gain.setValueAtTime(.07*k,t+.42);g.gain.linearRampToValueAtTime(0,t+.5);o.connect(l).connect(g).connect(n.trf);o.start(t);o.stop(t+.55);}},
  ui(up){thump(up?620:430,up?780:400,.05,.07,'fx','sine');},
  shutter(){burst('highpass',3000,5200,1,.22,.05);setTimeout(()=>burst('highpass',2400,4200,1,.18,.06),85);},
  wash(){burst('highpass',2600,1200,.5,.3,1.1,.2);},
  start(){if(!E||E.ev){thump(330,660,.12,.4,'eng');return;}for(let i=0;i<5;i++)setTimeout(()=>{burst('bandpass',340,250,3,.35,.1,.01,'eng');},i*95);setTimeout(()=>{burst('lowpass',900,150,1,.5,.4,.02,'eng');},480);}
};
let bird=3;
export function tickAudio(dt,v,o){
  if(!S.on||!E)return;
  const q=v,sp=abs(v.vf),x=v.rpm/v.t.redline,th=v.thr,e=E.e,drive=o.engine;
  const f=v.rpm/120;
  if(E.ev){
    const k=sp*3.6;[14,29,43,7].forEach((m,i)=>set(E.o[i].frequency,60+k*m*.55*(1+.02*sin(G.time*3+i)),.03));
    set(E.lp.frequency,500+x*5200);set(E.g.gain,drive*(.03+.13*th*min(1,.3+x)+.03*min(1,sp/20)),.05);set(E.tbG.gain,.0);
  }else{
    for(const o of E.o)set(o.frequency,f,.014);set(E.sub.frequency,f*e.cyl/4,.014);
    set(E.lp.frequency,220+x*(1500+2300*e.bright)+th*(900+2400*e.bright)*x+(v.nosOn?600:0));set(E.pk.frequency,(260+x*800)*(1.25-.45*e.deep));
    set(E.g.gain,drive*(.055+.085*x+.125*th)*(v.shiftT>0?.4:1)*(o.inside?.72:1),.02);
    set(E.inF.frequency,500+x*2800);set(E.inG.gain,.03+.24*th*x*(.5+e.rough));set(E.lg.gain,14*(1-x)*(.4+e.rough)+2);
    set(E.tb.frequency,2600+v.boost*6800*(.6+.4*x),.09);set(E.tbG.gain,e.turbo?v.boost*v.boost*.055*drive:0,.06);
  }
  const sl=v.air>.05?0:clamp(v.slide||0,0,1),ty=v.surface,soft=ty===2||ty===3||ty===4||ty===5,wet=G.weather.wet;
  set(n.scG.gain,soft?0:sl*.55*(1-.45*wet),.05);set(n.scF.frequency,800+sl*420+sp*5+sin(G.time*31)*60,.04);set(n.sc2.frequency,1850+sl*700+sin(G.time*23)*140,.04);
  const c=v.contacts>0;
  set(n.gvG.gain,c?(soft?min(sp*.013,.34)+sl*.2:min(sp*.0016,.08)):0,.06);set(n.gvF.frequency,(ty===5?420:ty===3||ty===4?1300:700)+sp*12,.1);
  set(n.wnG.gain,min(sp*sp*.000042,.34)*(o.inside?.5:1),.1);set(n.wnF.frequency,240+sp*14,.1);
  set(n.wtG.gain,c?wet*min(sp*.004,.16):0,.1);set(n.nsG.gain,v.nosOn?.13:0,.05);
  const r=G.weather.rain;set(n.rnG.gain,r*(o.covered?.02:.10),.3);set(n.rnR.gain,r*(o.covered?.05:.16),.3);
  set(n.rev.gain,o.tunnel?.85:o.covered?.36:.05+.11*o.city,.25);
  const night=G.sky.night;
  set(n.ctG.gain,o.city*(.10+.04*(1-night))*(o.tunnel?0:1),.5);set(n.ntG.gain,(1-o.city)*(.012+.05*G.weather.wind+o.forest*.03)*(o.tunnel?0:1)*(1+.4*sin(G.time*.5)),.6);
  set(n.seG.gain,o.sea*(.10+.07*sin(G.time*.62)),.5);set(n.crG.gain,(1-o.city)*night*o.forest*(r>.05?0:1)*.010,.8);
  set(n.trG.gain,o.trafficNear,.12);set(n.trO.frequency,48+o.trafficSpeed*2.4,.15);set(n.trF.frequency,240+o.trafficSpeed*22,.15);
  set(n.hrG.gain,o.horn?.22:0,.012);
  bird-=dt;if(bird<0){bird=1.5+Math.random()*5;if(o.forest>.4&&night<.4&&r<.05&&sp<32){const b=2300+Math.random()*1900,c=2+Math.random()*4|0;for(let i=0;i<c;i++)setTimeout(()=>thump(b*(1+Math.random()*.15),b*1.28,.018,.09,'amb'),i*125);}}
}
export const muteAll=m=>{if(S.on)set(n.master.gain,m||G.settings.mute?0:G.settings.volMaster,.06);};
on('thunder',d=>sfx.thunder(d));
