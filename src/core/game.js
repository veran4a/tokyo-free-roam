import * as THREE from 'three';
import {G,on,emit} from './state.js';
import {PI,sin,cos,abs,min,max,hypot,clamp,lerp,sstep,round,floor,exp,atan2,angDiff} from './math.js';
import {renderer,scene,camera,UN,O,LAYER,rebaseIfNeeded,FOG} from '../graphics/gfx.js';
import {loadTextures,setAniso} from '../graphics/textures.js';
import {buildMaterials,M} from '../graphics/materials.js';
import {updateSky,focusShadow,setShadow,pickWeather,SK,sun,hemi} from '../graphics/sky.js';
import * as post from '../graphics/post.js';
import {buildFx,updateFx,smoke,fire,addSkid,sparks,dust,onSkidReset} from '../graphics/fx.js';
import {startWorkers,stream,progress,requestFar,farReady,buildWater,waterVisibility,reloadNature,stats as wstats} from '../world/stream.js';
import {buildFlora,floraSettings,updateFlora} from '../world/flora.js';
import {world,refreshNear,heightAt,ceilingAt,info,SURF,key} from '../world/ground.js';
import {S,DY,CITY_J,CITY_EDGE,unwarp,warp,isEX,isEZ,hwX,hwZ,northOf,fd,gd,ff,gg,onDeck} from '../world/layout.js';
import {ROADS,roadHits,riverDist,PORTALS} from '../world/roads.js';
import {mountainMask,forestMask,shoreZ} from '../world/relief.js';
import {buildGarageRoom,GY,RX,RZ,RH} from '../world/garage.js';
import {buildBreakables,updateBreakables,hitProps,resetBreakables} from '../world/breakables.js';
import {Vehicle,STEP} from '../physics/vehicle.js';
import {Car,carEnv} from '../vehicles/car.js';
import {CARS,CAR} from '../vehicles/specs.js';
import {buildFor,setBuildFor,profile} from './save.js';
import {updateCamera,resetCam,cam,updateOrbit,orbit,CAMS,nextCam} from './camera.js';
import {driveInput,pollPad,rumble,down,pad,mouse,clearInput} from './input.js';
import {Snd,initAudio,buildEngine,tickAudio,sfx,volumes,muteAll,burst} from '../audio/audio.js';
import {buildTraffic,updateTraffic,collideTraffic,trafficInfo,clearTraffic} from '../traffic/traffic.js';

export const lights={head:false,auto:true,high:false,left:false,right:false,hazard:false,engine:true,blink:0};
export const RT={acc:0,frame:0,fps:0,slow:1,covered:false,tunnel:false,city:1,sea:0,forest:0,region:'',photo:null,hz:0,wiper:0,ready:false,dirty:0,mud:0,scr:0};
const spots=[],V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),v1=V(),v2=V(),v3=V(),velV=V();
let contact=null,aoTex=null;

export async function boot(progressFn){
  const s=G.settings;
  progressFn(.02,'Dokular hazırlanıyor');
  startWorkers();requestFar();
  await loadTextures(s.texture,p=>progressFn(.02+p*.33,'Dokular hazırlanıyor'));
  buildMaterials();buildFlora();floraSettings(s.treeDist,s.trees);
  setShadow();post.buildTargets();post.buildEnv();
  buildFx();buildBreakables();buildWater();buildTraffic();
  for(const k of[1,-1]){const l=new THREE.SpotLight(0xe8efff,0,150,.52,.75,1.25);l.castShadow=false;l.layers.enable(LAYER.GARAGE);scene.add(l,l.target);spots.push({l,k});}
  contact=contactShadow();
  pickWeather(s.weather,true);
  progressFn(.38,'Araç hazırlanıyor');
  selectCar(profile.car);
  RT.booted=true;
}
export async function loadAround(x,z,progressFn,a=.4,b=.97){
  let total=0;const t0=performance.now();RT.loading=true;
  for(;;){
    stream(x,z,0,0,9e6,14);
    const p=progress(x,z);total=max(total,p.left);
    progressFn?.(lerp(a,b,1-p.left/max(total,1)),'Dünya kuruluyor');
    if(p.left===0&&farReady())break;
    if(performance.now()-t0>45000)break;
    await new Promise(r=>setTimeout(r,4));
  }
  RT.loading=false;
  return performance.now()-t0;
}
function contactShadow(){
  const c=document.createElement('canvas');c.width=128;c.height=256;const x=c.getContext('2d'),im=x.createImageData(128,256);
  for(let j=0;j<256;j++)for(let i=0;i<128;i++){const u=abs(i-63.5)/63.5,w=abs(j-127.5)/127.5,q=(1-sstep(.56,1,u))*(1-sstep(.72,1,w));im.data[(j*128+i)*4+3]=q*255;}
  x.putImageData(im,0,0);aoTex=new THREE.CanvasTexture(c);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1,1,4).rotateX(-PI/2),new THREE.MeshBasicMaterial({map:aoTex,color:0,transparent:true,depthWrite:false,opacity:.8,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8}));
  m.layers.set(LAYER.GROUND);m.layers.enable(LAYER.GARAGE);m.renderOrder=3;scene.add(m);return m;
}
export function selectCar(id){
  const b=buildFor(id);profile.car=id;
  const old=G.car,v=G.vehicle;
  const c=new Car(id,b);if(post.env.tex)c.setEnv(post.env.tex);
  if(old){old.group.removeFromParent();RT.oldCar?.dispose();RT.oldCar=old;RT.oldT=6;}
  G.car=c;G.spec=c.spec;G.build=b;scene.add(c.group);
  if(!v){G.vehicle=new Vehicle(c.tune);}
  else{const x=v.p.x-v.m[6]*v.t.cgz,z=v.p.z-v.m[8]*v.t.cgz,yaw=v.yaw,y=v.p.y-v.t.cgh;v.setTune(c.tune);v.nitro=1;v.reset(x,y,z,yaw);}
  RT.scr=RT.dirt=RT.mud=0;clearDamage();buildEngine(c.spec);emit('car',id);
}
export function applyBuild(b){
  setBuildFor(profile.car,b);G.build=b;
  const id=G.car.wheels[0]?.st;
  G.car.setBuild(b);if(post.env.tex)G.car.setEnv(post.env.tex);
  const v=G.vehicle;v.setTune(G.car.tune);
  emit('build',b);
}
export function applyDamage(){
  const U=G.car.U,on=G.settings.damage?1:0;U.uDirt.value=RT.dirt*on;U.uMud.value=RT.mud*on;U.uScr.value=RT.scr*on;
}
export function clearDamage(){
  RT.dirt=RT.mud=RT.scr=0;RT.dents=0;RT.lampBroken=0;
  if(!G.car)return;for(const d of G.car.U.uDent.value)d.set(0,0,0,0);applyDamage();
}
function dent(x,y,z,p){
  if(!G.settings.damage)return;
  const m=G.vehicle.m,q=G.vehicle.p,dx=x-q.x,dy=y-q.y,dz=z-q.z,D=G.car.U.uDent.value;
  const lx=dx*m[0]+dy*m[1]+dz*m[2],ly=clamp(dx*m[3]+dy*m[4]+dz*m[5]+G.vehicle.t.cgh,.3,.85),lz=dx*m[6]+dy*m[7]+dz*m[8]+G.vehicle.t.cgz;
  let b=null;for(const d of D)if(d.w>0&&hypot(d.x-lx,d.y-ly,d.z-lz)<.6)b=d;
  if(b){b.w=min(1,b.w+p*.5);return;}
  b=D.reduce((a,d)=>d.w<a.w?d:a,D[0]);b.set(lx,ly,lz,min(1,p));RT.scr=min(1,RT.scr+p*.25);
  if(lz>1.6&&p>.75&&abs(lx)>.3)RT.lampBroken|=lx>0?1:2;
}
const nh=[];
export function nearestRoad(X,Z,yaw=null){
  if(northOf(X,Z)<0){
    const [x,z]=unwarp(X,Z),i=round(x/S),j=min(CITY_J,round(z/S)),dx=x-i*S,dz=z-j*S,h=yaw??0,sx=sin(h),cz=cos(h);
    let gx,gz,a,b;
    if(abs(dx)<=abs(dz)){const s=cz>=0?1:-1,l=isEX(i)?5.2:4;gx=i*S+s*l;gz=min(z,CITY_J*S+8);if(abs(gz-j*S)<hwZ(j)+6)gz=j*S+(dz>=0&&j<CITY_J?1:-1)*(hwZ(j)+14);a=s*fd(gz);b=s;}
    else{const s=sx>=0?1:-1,l=isEZ(j)?5.2:4;gz=j*S-s*l;gx=x;if(abs(gx-i*S)<hwX(i)+6)gx=i*S+(dx>=0?1:-1)*(hwX(i)+14);a=s;b=s*gd(gx);}
    const w=warp(gx,gz);return{x:w[0],z:w[1],y:.1,yaw:atan2(a,b)};
  }
  let best=null,bd=1e18;
  for(const r of ROADS){if(r.kind==='pad'||r.kind==='ramp')continue;const x0=r.box;if(X<x0[0]-1500||X>x0[1]+1500||Z<x0[2]-1500||Z>x0[3]+1500)continue;for(let i=2;i<r.n-2;i+=2){const d=(r.X[i]-X)**2+(r.Z[i]-Z)**2;if(d<bd){bd=d;best=[r,i];}}}
  const [r,i]=best;let s=1;if(yaw!==null&&sin(yaw)*r.TX[i]+cos(yaw)*r.TZ[i]<0)s=-1;
  const wide=r.HW[i],lat=s*(r.kind==='highway'?6:wide*.48);
  return{x:r.X[i]+r.TZ[i]*lat,z:r.Z[i]-r.TX[i]*lat,y:r.Y[i]+lat*r.BK[i]+.1,yaw:atan2(s*r.TX[i],s*r.TZ[i]),road:r};
}
export function placeCar(p,keepY){
  const v=G.vehicle;
  refreshNear(p.x,p.z);const h=heightAt(p.x,p.z,(p.y??0)+1.2);
  v.reset(p.x,(keepY?max(h,p.y):h)+.04,p.z,p.yaw||0);G.spawned=true;
  resetCam(v.yaw);G.fogBase=h;emit('placed');
}
export function rescue(){
  const v=G.vehicle,p=nearestRoad(v.p.x,v.p.z,v.yaw),d=onDeckNow();
  if(d){p.y=DY+.4;}
  placeCar(p);
}
const onDeckNow=()=>{const v=G.vehicle;if(v.p.y<DY-1.6||northOf(v.p.x,v.p.z)>0)return false;const [a,b]=unwarp(v.p.x,v.p.z);return onDeck(a,b);};
export const START=[
  ['neon','Neon Yokochō',()=>{const w=warp(2*S+4,20);return{x:w[0],z:w[1],y:0,yaw:Math.atan2(fd(20),1)};}],
  ['otoyol','Metropol Otoyolu',()=>{const w=warp(4*S+4.8,-300);return{x:w[0],z:w[1],y:DY+.4,yaw:Math.atan2(fd(-300),1)};}],
  ['orman','Sugi Ormanı',()=>nearestRoad(215,1470,0)],
  ['dag','Tengu Geçidi',()=>nearestRoad(-350,3350,2)],
  ['koy','Tanbo Köyü',()=>nearestRoad(2230,2560,0)],
  ['sahil','Umikaze Sahili',()=>nearestRoad(1010,5490,4.7)],
  ['cevre','Kuzey Çevre Otoyolu',()=>nearestRoad(1240,1960,0)]
];
const DAMP=.12;
let bestWarn=0;
function physicsStep(dt){
  const v=G.vehicle,s=G.settings;
  Object.assign(v.assist,{abs:s.abs,tcs:s.tcs,esp:s.esp,steer:s.steerAssist,drift:s.driftAssist,sens:s.steerSens,manual:s.manual});
  v.wetness=G.weather.wet*(RT.covered?.35:1);v.puddle=G.weather.wet;
  if(RT.auto)RT.auto(dt,v);else driveInput(v);
  if(!lights.engine){v.in.throttle=0;v.in.nitro=0;}
  RT.acc=min(RT.acc+dt,.1);
  let n=0;
  refreshNear(v.p.x,v.p.z);
  while(RT.acc>=STEP){v.save();v.step(STEP);RT.acc-=STEP;if(!(n++%3)){hitProps(v,G.car);collideTraffic(v,G.car);}if(v.broken)break;}
  if(v.broken){v.broken=false;const l=RT.safe;placeCar(l||nearestRoad(0,0,0));emit('toast','Araç güvenli noktaya alındı');}
  if((RT.safeT=(RT.safeT||0)+dt)>2&&v.contacts===4&&abs(v.vf)<70&&v.m[4]>.9&&v.sub===0){RT.safeT=0;RT.safe={x:v.p.x,y:v.p.y-v.t.cgh,z:v.p.z,yaw:v.yaw};}
  if(v.flip>2.4||v.sub>.85&&(RT.sunk=(RT.sunk||0)+dt)>2.2||v.p.y<-30){RT.sunk=0;rescue();emit('toast','Araç yola alındı');}else if(v.sub<.5)RT.sunk=0;
}
function events(){
  const v=G.vehicle;
  for(const e of v.events){
    const x=e.x-O.x,z=e.z-O.z,p=e.power;
    if(e.type==='shift')sfx.shift(p);
    else if(e.type==='pop'){sfx.pop(p);RT.flame=max(RT.flame||0,.10);}
    else if(e.type==='blow')sfx.blow(p);
    else if(e.type==='nitro')sfx.nitro();
    else if(e.type==='land'){const h=p;sfx.land(h);cam.hit=max(cam.hit,h*.7);rumble(h*.5,h,160);if(h>.25)dust(x,v.p.y-v.t.cgh+.1-0,z,v.v.x*.4,v.v.z*.4,10*h,1,.25,.24,.23,.25);}
    else if(e.type==='landed'){G.stats.jumps++;G.stats.longestAir=max(G.stats.longestAir,p);if(p>.7)emit('air',p);}
    else if(e.type==='hit'){const h=min(1,p*1.25);if(h>.04){sfx.hit(h);emit('impact',h);if(h>.45)sfx.glass(h);cam.hit=max(cam.hit,h);sparks(x,e.y,z,v.v.x*.4,2,v.v.z*.4,h*46,v.p.y-v.t.cgh);rumble(h,h,220);if(p>.15)dent(e.x,e.y,e.z,clamp((p-.13)*1.7,.05,1));}}
    else if(e.type==='scrape'||e.type==='grind'){if(Math.random()<.5)sfx.scrape(p);sparks(x,e.y,z,v.v.x*.8,1,v.v.z*.8,2+p*4,v.p.y-v.t.cgh);RT.scr=min(1,RT.scr+.002);}
  }
  v.events.length=0;
}
const neon=(x,z)=>{const t=sstep(-.6,.6,sin(x*.021)*cos(z*.017));return[lerp(1,.16,t),lerp(.26,.5,t),lerp(.52,1,t)];};
const lit=new THREE.Color();
function wheelFx(dt){
  const v=G.vehicle,sp=hypot(v.v.x,v.v.z),P=G.settings.particles,nb=neon(v.p.x,v.p.z),ck=RT.city*G.sky.night,m=v.m,wet=v.wetness;
  lit.copy(hemi.color).multiplyScalar(.22*hemi.intensity).addScaledColor?.(sun.color,.05*sun.intensity);
  lit.r+=sun.color.r*sun.intensity*.055+nb[0]*.07*ck;lit.g+=sun.color.g*sun.intensity*.055+nb[1]*.07*ck;lit.b+=sun.color.b*sun.intensity*.055+nb[2]*.07*ck;
  RT.lit=lit;
  for(const w of v.wheels){
    if(!w.contact){w.sk=null;continue;}
    const x=w.gx-O.x,z=w.gz-O.z,y=w.gy,s=clamp(w.smoke||0,0,1),surf=w.surf,soft=surf===SURF.GRASS||surf===SURF.DIRT||surf===SURF.SAND;
    if(!soft&&s>.12){
      const n=s*(1-wet*.7)*(w.front?.9:2.4)*dt*60*P;
      for(let q=0;q<n;q++)if(Math.random()<n-q)smoke.emit(x+(Math.random()-.5)*.3,y+.12,z+(Math.random()-.5)*.3,v.v.x*.30+(Math.random()-.5)*2.4,.7+Math.random()*1.5,v.v.z*.30+(Math.random()-.5)*2.4,1+Math.random()*1.3,.45,2.8+Math.random()*2.2,.42*min(s,1),lit.r+.03,lit.g+.03,lit.b+.035);
    }
    if(soft&&sp>4&&Math.random()<dt*(18+sp*1.4+s*40)*P*(1-wet*.75)){
      const d=surf===SURF.SAND?[1.3,1.1,.8]:surf===SURF.GRASS?[.55,.62,.32]:[.95,.72,.48];
      smoke.emit(x,y+.1,z,v.v.x*.25+(Math.random()-.5)*2,.6+Math.random()*1.6,v.v.z*.25+(Math.random()-.5)*2,.9+Math.random()*1.1,.4,2.2+sp*.05,.16+.18*min(1,sp/30+s),lit.r*d[0],lit.g*d[1],lit.b*d[2]);
    }
    if(wet>.25&&sp>9&&!RT.covered&&Math.random()<dt*52*P*wet*(w.front?.55:1))smoke.emit(x-m[6]*.3,y+.08,z-m[8]*.3,v.v.x*.52+(Math.random()-.5)*2,1+Math.random()*1.4,v.v.z*.52+(Math.random()-.5)*2,.5,.3,2.1,.13*wet*min(sp/38,1),lit.r*1.2+.02,lit.g*1.2+.025,lit.b*1.2+.03);
    if(wet>.6&&s>.2&&Math.random()<dt*40*P)smoke.emit(x,y+.05,z,v.v.x*.4+(Math.random()-.5)*5,1.5+Math.random()*2.5,v.v.z*.4+(Math.random()-.5)*5,.5,.06,.05,.6,lit.r+.12,lit.g+.13,lit.b+.15,9,y);
    const a=soft?min(.5,sp*.03)*(surf===SURF.GRASS?.7:1):s>.16?min(s,.9)*.62*(1-wet*.55):0;
    if(a>.05){const hw=w.W*.45;addSkid(w,x,y+.018,z,m[0]*hw,m[2]*hw,a,soft);}else w.sk=null;
  }
  if(G.settings.damage){
    const surf=v.surface,soft=surf===SURF.DIRT||surf===SURF.GRASS;
    if(soft&&v.contacts&&sp>3)wet>.4?RT.mud=min(1,RT.mud+dt*sp*.0011):RT.dirt=min(1,RT.dirt+dt*sp*.0009);else RT.dirt=min(.35+RT.dirt*.0,max(RT.dirt,min(.3,RT.dirt+dt*sp*.000012)))||RT.dirt;
    if(G.weather.rain>.3&&!RT.covered){RT.dirt=max(0,RT.dirt-dt*.006*G.weather.rain);RT.mud=max(0,RT.mud-dt*.004*G.weather.rain);}
    applyDamage();
  }
}
function carLights(dt){
  const c=G.car,v=G.vehicle,CM=c.CM,night=G.sky.night;
  const need=night>.35||G.weather.rain>.25||G.weather.fog>.55||RT.tunnel;
  if(lights.auto)lights.head=need;
  lights.blink=(lights.blink+dt*1.45)%1;const bl=lights.blink<.5,L=(lights.left||lights.hazard)&&bl,R=(lights.right||lights.hazard)&&bl;
  if((lights.left||lights.right||lights.hazard)&&bl!==RT.bl){RT.bl=bl;sfx.tick(bl);}
  if(!lights.hazard){if(lights.left&&(RT.indW=max(RT.indW||0,v.steerIn))>.5&&v.steerIn<.06){lights.left=false;RT.indW=0;}if(lights.right&&(RT.indW2=max(RT.indW2||0,-v.steerIn))>.5&&v.steerIn>-.06){lights.right=false;RT.indW2=0;}}
  const h=lights.head?1:0,hi=lights.head&&lights.high?1:0,day=lerp(.55,1,night),br=v.brk>.05&&!v.rev||v.rev&&v.in.throttle>.05||v.hand;
  CM.head.color.setRGB(6.5,7.4,9).multiplyScalar(h?(hi?1.5:.85):lights.engine?.16*day:.02);
  CM.brake.color.setRGB(3,.05,.07).multiplyScalar(br?2.1:h?.75:lights.engine?.14:.03);
  CM.rev.color.setRGB(3,3,3.2).multiplyScalar(v.rev&&lights.engine?.9:.03);
  CM.indL.color.setRGB(4.4,1.5,.12).multiplyScalar(L?1:.05);CM.indR.color.setRGB(4.4,1.5,.12).multiplyScalar(R?1:.05);
  Object.assign(c.glow,{head:h,high:hi,left:L?1:0,right:R?1:0,brake:br?1:0});
  const g=c.group;g.updateMatrixWorld(true);
  for(const {l,k} of spots){
    const ok=h&&!(RT.lampBroken&(k>0?1:2));
    l.intensity=ok?(hi?330:170)*lerp(.35,1,night+(RT.tunnel?.7:0)):0;l.angle=hi?.44:.54;l.distance=hi?210:125;
    if(!ok)continue;
    l.position.set(k*.62,.64,c.box.zF-.05).applyMatrix4(g.matrixWorld);l.target.position.set(k*(hi?.7:1.3),hi?.35:-.45,c.box.zF+22).applyMatrix4(g.matrixWorld);l.updateMatrixWorld();l.target.updateMatrixWorld();
  }
  if(G.mode==='menu'||G.mode==='garage')for(const {l,k} of spots){
    if(RT.indoor){l.intensity=k>0?20:24;l.angle=.56;l.distance=20;l.position.set(k*4.4,3.9,k>0?4.2:-4.6).applyMatrix4(g.matrixWorld);l.target.position.set(0,.4,0).applyMatrix4(g.matrixWorld);l.updateMatrixWorld();l.target.updateMatrixWorld();continue;}
    l.intensity=lerp(14,30,night)*(k>0?.6:1);l.angle=.44;l.distance=26;l.position.set(k*5.4,3.6,c.box.zF+(k>0?.6:-5.2)).applyMatrix4(g.matrixWorld);l.target.position.set(0,.4,0).applyMatrix4(g.matrixWorld);l.updateMatrixWorld();l.target.updateMatrixWorld();
  }
  const heat=max(...v.wheels.map(w=>w.heat||0));CM.disc.emissiveIntensity=clamp(heat,0,1)**2*1.6;
  RT.flame=max(0,(RT.flame||0)-dt);const ev=v.t.electric;
  const fk=ev?0:v.nosOn?.30+Math.random()*.06:max(RT.flame>0?.16:0,v.backfire>0?.13:0)*(.7+Math.random()*.5);
  c.flames.forEach(f=>{f.visible=fk>.02;f.material.uniforms.uK.value=fk;f.material.uniforms.uB.value=v.nosOn?0:1;});
  const w=G.weather.rain>.03&&!RT.covered;
  if(w||RT.wiper%1>.01)RT.wiper+=dt*(.7+G.weather.rain*1.1);else RT.wiper=0;
  const wa=.5-.5*cos((RT.wiper%1)*2*PI);for(const q of c.wipers)q.r.rotation.z=q.dir*wa*1.45;
}
function placement(){
  const v=G.vehicle,[gx,gz]=unwarp(v.p.x,v.p.z),n=northOf(v.p.x,v.p.z);
  const ce=ceilingAt(camera.position.x+O.x,camera.position.z+O.z,camera.position.y),cc=ceilingAt(v.p.x,v.p.z,v.p.y);
  RT.covered=ce<1e3||cc<1e3;let tn=false;
  if(n>0&&v.road){for(const p of PORTALS){}}
  RT.tunnel=n>0&&cc<1e3&&v.road?.kind!=='pad'&&cc-v.p.y>2;
  const e=1-exp(-.05);RT.city+=((n<0?1:sstep(260,0,n))-RT.city)*e;RT.sea+=(sstep(620,60,shoreZ(v.p.x)-v.p.z)-RT.sea)*e;RT.forest+=((n>40?clamp(forestMask(v.p.x,v.p.z)*1.4,0,1):0)-RT.forest)*e;
  let r='Tokyo',k='tokyo';
  const rd=v.road;
  if(n>40){
    const x=v.p.x,z=v.p.z;
    if(rd?.kind==='highway'){r='Kuzey Çevre Otoyolu';k='otoyol';}
    else if(hypot(x+690,z-5400)<270){r='Kurohama Limanı';k='liman';}
    else if(hypot(x-760,z-5430)<430){r='Umikaze Kasabası';k='umikaze';}
    else if(shoreZ(x)-z<420){r='Umikaze Sahili';k='sahil';}
    else if(mountainMask(x,z)>.32){r='Tengu Dağı';k='dag';}
    else if(x>1300){r='Tanbo Kırsalı';k='koy';}
    else{r='Sugi Ormanı';k='orman';}
  }else if(info&&v.p.y>DY-1&&onDeck(gx,gz)){r='Metropol Otoyolu';k='metropol';}
  if(k!==RT.rk){RT.rt=(RT.rt||0)+1;if(RT.rt>12){RT.rk=k;RT.region=r;RT.rt=0;const isNew=!G.discovered.has(k);G.discovered.add(k);emit('region',r,isNew,k);}}else RT.rt=0;
}
let spin=0;
const ROOM={x:RX,z:RZ,h:RH};
function indoor(on){
  if(!!RT.indoor===on)return;
  RT.indoor=on;buildGarageRoom().visible=on;post.setIndoor(on);RT.envAll=2;
}
export function visuals(dt,mode){
  const v=G.vehicle,c=G.car,al=RT.acc/STEP;
  c.sync(v,al,O);
  const g=c.group.position;
  if(c.dashK!==undefined)c.paintDash(v);
  if(RT.indoor){
    c.pose(0,GY,0,0);c.group.updateMatrixWorld(true);contact.position.set(0,GY+.016,(c.box.zF+c.box.zR)/2);contact.scale.set(c.box.W*2.35,1,(c.box.zF-c.box.zR)*1.12);contact.quaternion.identity();contact.material.opacity=.8;contact.visible=true;carLights(dt);return;
  }
  const h=contact,inA=v.contacts<1;
  heightAt(v.p.x,v.p.z,v.p.y+.3);const gy=heightAt(v.p.x,v.p.z,v.p.y+.3),lift=v.p.y-v.t.cgh-gy;
  h.position.set(g.x+v.m[6]*(c.box.zF+c.box.zR)/2,gy+.02,g.z+v.m[8]*(c.box.zF+c.box.zR)/2);h.scale.set(c.box.W*2.35,1,(c.box.zF-c.box.zR)*1.12);
  h.quaternion.copy(c.group.quaternion);h.material.opacity=clamp(.86-lift*.8,0,.86);h.visible=h.material.opacity>.02;
  if(lift<.5){v1.set(0,.012,0);h.position.y=g.y+.02+((c.box.zF+c.box.zR)/2)*v.m[7]*1;}
  carLights(dt);
}
const SQ=[];
export function frame(dt){
  const v=G.vehicle,mode=G.mode,drive=mode==='drive'||mode==='bench',live=drive||mode==='photo'&&RT.photo?.live;
  G.time+=dt;UN.uTime.value=G.time;
  if(drive){
    physicsStep(dt);events();
    const d=hypot(v.v.x,v.v.z)*dt;if(mode==='drive'){if(v.contacts)G.stats.distance+=d;G.stats.topSpeed=max(G.stats.topSpeed,abs(v.vf)*3.6);G.stats.playTime+=dt;}
  }
  const X=v.p.x,Y=v.p.y,Z=v.p.z;
  rebaseIfNeeded(X,Z);
  const photo=mode==='photo';
  indoor(!!RT.garageView&&(mode==='garage'||mode==='menu'));
  updateSky(photo?0:dt,X,Z,photo);
  if(RT.indoor){sun.intensity=0;hemi.intensity=2.7;hemi.color.setRGB(1,.96,.95);hemi.groundColor.setRGB(.42,.36,.38);SK.exposure=1.08;}
  visuals(dt,mode);
  const g=G.car.group.position,cx=RT.indoor?0:g.x+v.m[6]*v.t.cgz,cz=RT.indoor?0:g.z+v.m[8]*v.t.cgz;
  if(RT.camera)RT.camera(dt,g);
  else if(drive||mode==='pause'||mode==='map'){if(drive)updateCamera(dt,G.car,v,cx,g.y,cz);}
  else if(mode!=='photo')updateOrbit(dt,cx,g.y,cz,RT.orbitSide||0,RT.indoor?ROOM:null);
  placementTick(drive);
  if(drive){wheelFx(dt);updateTraffic(dt,v);}
  updateBreakables(drive?dt:0,X,Z);
  velV.set(v.v.x,v.v.y,v.v.z);if(!drive)velV.set(0,0,0);
  updateFx(drive||photo&&false?dt:mode==='photo'?0:dt,camera,post.view.h,velV,RT.indoor?0:petal(X,Z),RT.covered||RT.indoor,RT.lit||lit);
  if(!RT.loading)stream(X,Z,drive?v.v.x:0,drive?v.v.z:0,drive?620000:2e6,drive?(abs(v.vf)>50?2.6:2):6);
  updateFlora(X,Z);waterVisibility(X,Z);
  M.tuft.fade.value=G.settings.envDetail>1?92:G.settings.envDetail?72:54;
  UN.uCam.value.copy(camera.position);
  G.fogBase=(G.fogBase||0)+(clamp(heightAt(X,Z,Y+.5)-2,-3,400)-(G.fogBase||0))*min(1,dt*.6);
  const ti=trafficInfo();
  tickAudio(dt,v,{engine:mode==='photo'||mode==='map'||mode==='pause'?0:lights.engine?(drive?1:.55):0,inside:drive&&(cam.mode===4||cam.mode===5),covered:RT.covered,tunnel:RT.tunnel,city:RT.city,sea:RT.sea,forest:RT.forest,trafficNear:drive?ti.near:0,trafficSpeed:ti.speed,horn:drive&&(down.horn||pad.horn)});
  draw(dt,mode,cx,g.y,cz);
}
let plT=0;
const placementTick=d=>{if(!(plT++%4))placement();};
let pkv=0;
function petal(X,Z){
  if(!(RT.frame%20)){const [gx,gz]=unwarp(X,Z);let q=0;for(const [a,b] of[[floor(gx/S),floor(gz/S)],[floor(gx/S-.5),floor(gz/S-.5)]]){const c=world.city.get(key(a,b));if(c)q=max(q,c.sak);}RT.pk=q?min(.35+q*.16,1):northOf(X,Z)<0?.05:.03;}
  return pkv+=((RT.pk||0)-pkv)*.015;
}
let shT=0;
export function draw(dt,mode,cx,cy,cz){
  RT.frame++;
  if(RT.oldCar&&--RT.oldT<0){RT.oldCar.dispose();RT.oldCar=null;}
  renderer.info.reset();
  post.gpu.poll();if(!(RT.frame%4))post.gpu.begin();
  const s=G.settings;
  post.mirror(G.vehicle.p.x,G.vehicle.p.y,G.vehicle.p.z,RT.city);
  {const all=!!RT.envAll;RT.envAll=RT.envAll===2?1:0;post.envStep(cx,cy+1.1,cz,all);}
  const inside=cam.mode>3&&cam.mode<6&&(mode==='drive'||mode==='bench'||mode==='pause');
  G.car.setCockpit(inside,G.sky.night);if(inside&&!(RT.frame&1))post.rearView(G.car);
  const f=mode==='drive'||mode==='bench'?s.shadowDist*.42:0;
  camera.getWorldDirection(v1);
  if(s.shadow&&!RT.indoor){focusShadow(cx+v1.x*f,cy,cz+v1.z*f);if(s.shadow>2000||!(shT++%2)||RT.shadowNow)renderer.shadowMap.needsUpdate=true;}
  const ph=RT.photo;
  post.render({blur:mode==='drive'||mode==='bench'?cam.blur:0,time:G.time,dofOn:mode==='photo'&&ph?.aperture>0,focus:ph?.focus||6,aperture:(ph?.aperture||0)*.6,atmos:!RT.indoor,drops:(mode==='drive'||mode==='bench')&&cam.mode>1&&cam.mode<6&&!RT.covered?G.weather.rain:0});
  post.gpu.end();
  RT.calls=renderer.info.render.calls;RT.tris=renderer.info.render.triangles;
}
export async function warmup(){
  for(let k=0;k<2;k++)post.envStep(G.car.group.position.x,G.car.group.position.y+1,G.car.group.position.z,true);
  G.car.setEnv(post.env.tex);
  buildGarageRoom();const seen=new Set();for(const k in M){const m=M[k];if(m?.isMaterial&&!m.isShaderMaterial)seen.add(m);}
  await post.precompile(seen);RT.envAll=1;
}
post.env.onReady=t=>{carEnv.tex=t;G.car?.setEnv(t);};
export function applyGraphics(keys){
  const s=G.settings,k=new Set(keys||['scale','shadow','treeDist','aniso','grass']);
  const any=(...q)=>q.some(a=>k.has(a));
  if(any('scale','resolution','aa','ao','bloom','volumetric','mirror','dynamic'))post.buildTargets();
  if(any('shadow','shadowDist'))setShadow();
  if(any('treeDist','trees'))floraSettings(s.treeDist,s.trees);
  if(any('aniso'))setAniso(renderer,s.aniso);
  if(any('grass'))reloadNature();
  volumes();
}
let dyT=0,dyF=0;
export function dynamicRes(dt,ms){
  const s=G.settings;
  if(!s.dynamic){if(post.view.dyn!==1){post.view.dyn=1;post.buildTargets();}return;}
  dyT+=dt;dyF+=(ms-dyF)*.05;
  if(dyT<1.2)return;dyT=0;const goal=1000/(s.dynamicTarget||60),d=post.view.dyn;
  const n=dyF>goal*1.06?max(.55,d-.08):dyF<goal*.82?min(1,d+.05):d;
  if(abs(n-d)>.01){post.view.dyn=n;post.buildTargets();}
}
export {nextCam,volumes,initAudio,muteAll,sfx,cam,orbit,CAMS,post,wstats,pickWeather,SK};
onSkidReset(()=>{if(G.vehicle)for(const w of G.vehicle.wheels)w.sk=null;});
on('rebase',()=>{cam.init=false;});
