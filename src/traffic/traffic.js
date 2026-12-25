import * as THREE from 'three';
import {PI,sin,cos,abs,min,max,floor,round,hypot,sqrt,exp,atan2,clamp,lerp,mod} from '../core/math.js';
import {G,on,emit} from '../core/state.js';
import {scene,camera,LAYER,O} from '../graphics/gfx.js';
import {fx} from '../graphics/materials.js';
import {T} from '../graphics/textures.js';
import {S,DY,signalOffset,signalState,northOf} from '../world/layout.js';
import {node,outEdges,edgePoint,locate} from '../world/roadnet.js';
import {heightAt,pushOut,makeHits} from '../world/ground.js';
import {TYPES,TYPE_IDS,PALETTE,buildBody,buildWheel} from './bodies.js';
import {sparks} from '../graphics/fx.js';
import {sfx} from '../audio/audio.js';

export const LEVELS=[{id:0,label:'Trafik yok',n:0},{id:1,label:'Az trafik',n:24},{id:2,label:'Normal trafik',n:52},{id:3,label:'Yoğun trafik',n:92}];
const MAXN=110,NEAR=95,cars=[],groups={},byKey=new Map(),turning=new Map();
let mat,wheelMesh,glow,pool,active=[],activeAt={x:1e9,z:1e9,t:0},uid=1,tick=0;
const rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
const DYN=THREE.DynamicDrawUsage;

export function buildTraffic(){
  mat=fx(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:0,envMapIntensity:.9}),'traffic',{
    '#include <color_fragment>':'diffuseColor.rgb=mix(vColor,vCol,vK.x);',
    '#include <roughnessmap_fragment>':'float roughnessFactor=vK.x>.5?.26:vK.z>2.5?.32:vK.z>1.5?.07:.78;roughnessFactor*=mix(1.,.7,uWet);',
    '#include <metalnessmap_fragment>':'float metalnessFactor=vK.x>.5?.28:vK.z>2.5?.85:0.;',
    '#include <emissivemap_fragment>':`{float t=vK.y;if(t>.5){vec3 e=t<1.5?vec3(4.6,4.9,5.4)*vL.x:t<2.5?vec3(2.6,.04,.05)*(vL.x*.34+vL.y):t<3.5?vec3(3.6,1.15,.06)*vL.z:t<4.5?vec3(3.6,1.15,.06)*vL.w:vColor*mix(.35,1.6,uNight);totalEmissiveRadiance+=e;}}`,
    '#include <aomap_fragment>':'#include <aomap_fragment>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*(neonAmb(WXZ)*.6+vec3(1.,.7,.42)*.4*cityK())*exp(-max(vWP.y,0.)*.05)*.7;'
  },'varying vec3 vK;varying vec3 vCol;varying vec4 vL;','attribute vec3 aK;attribute vec3 iC;attribute vec4 iL;varying vec3 vK;varying vec3 vCol;varying vec4 vL;','vK=aK;vCol=iC;vL=iL;');
  for(const id of TYPE_IDS)for(const far of[0,1]){
    const g=buildBody(id,far),n=far?MAXN:46;
    g.setAttribute('iC',new THREE.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(DYN));g.setAttribute('iL',new THREE.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(DYN));
    const m=new THREE.InstancedMesh(g,mat,n);m.instanceMatrix.setUsage(DYN);m.count=0;m.visible=false;m.frustumCulled=false;m.castShadow=!far;m.receiveShadow=true;m.layers.set(LAYER.CITY);scene.add(m);groups[id+far]=m;
  }
  const wm=fx(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.3}),'trwheel');
  wheelMesh=new THREE.InstancedMesh(buildWheel(),wm,46*4);wheelMesh.instanceMatrix.setUsage(DYN);wheelMesh.count=0;wheelMesh.frustumCulled=false;wheelMesh.layers.set(LAYER.CITY);scene.add(wheelMesh);
  const quad=(n,geo,vs,fs,order)=>{
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',geo.attributes.position);g.setIndex(geo.index);
    const a=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(DYN),b=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(DYN);g.setAttribute('aP',a);g.setAttribute('aQ',b);g.instanceCount=0;
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uT:{value:T.dot}},vertexShader:vs,fragmentShader:fs,polygonOffset:order<3,polygonOffsetFactor:-3,polygonOffsetUnits:-6}));
    m.frustumCulled=false;m.renderOrder=order;m.layers.set(LAYER.GROUND);scene.add(m);return{m,g,a,b,n:0,max:n};
  };
  glow=quad(MAXN*4,new THREE.PlaneGeometry(1,1),`attribute vec4 aP;attribute vec4 aQ;varying vec2 vU;varying vec3 vC;void main(){vU=position.xy;vec4 p=modelViewMatrix*vec4(aP.xyz,1.);float d=length(p.xyz);vC=aQ.rgb*smoothstep(.0,.35,aQ.w)*smoothstep(3.,14.,d);p.xy+=position.xy*aP.w*(1.+d*.012);p.z+=.25;gl_Position=projectionMatrix*p;}`,'varying vec2 vU;varying vec3 vC;void main(){float d=length(vU)*2.;float a=pow(max(0.,1.-d),2.6)+.10*pow(max(0.,1.-d),1.);gl_FragColor=vec4(vC*a,1.);}',6);
  const pg=new THREE.PlaneGeometry(1,1);pg.rotateX(-PI/2);pg.translate(0,0,.5);
  pool=quad(MAXN,pg,'attribute vec4 aP;attribute vec4 aQ;varying vec2 vU;varying float vA;void main(){vU=vec2(position.x,position.z);vA=aQ.w;vec2 q=vec2(position.x*aQ.x,position.z*aQ.y);float s=sin(aP.w),c=cos(aP.w);vec3 p=aP.xyz+vec3(q.y*s+q.x*c,0.,q.y*c-q.x*s);p.y+=position.z*aQ.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}','varying vec2 vU;varying float vA;void main(){float z=vU.y;float w=mix(.16,.5,smoothstep(0.,.6,z));float a=smoothstep(w,0.,abs(vU.x))*smoothstep(0.,.12,z)*pow(1.-z,1.6);gl_FragColor=vec4(vec3(1.,.93,.80)*a*vA,1.);}',3);
}

const typeFor=e=>{
  const l=[];for(const id of TYPE_IDS){const t=TYPES[id];let w=t.weight;if(e.t==='r'){if(id==='taxi')w*=.15;if(id==='bus')w*=e.road.kind==='highway'||e.road.kind==='coast'?.7:.15;if(id==='truck'||id==='kei')w*=1.6;if(e.road.kind==='dirt'&&(id==='bus'||id==='taxi'||id==='minibus'))w=0;}if(id==='bus'&&(e.t==='s'&&e.hw<11||e.t==='u'))w=0;l.push(w);}
  let q=Math.random()*l.reduce((a,b)=>a+b,0);for(let i=0;i<l.length;i++){q-=l[i];if(q<=0)return TYPE_IDS[i];}return'sedan';
};
const density=e=>e.t==='r'?({highway:1,coast:.55,forest:.4,mountain:.28,village:.35,dirt:.07,ramp:.3}[e.road.kind]??.2):e.t==='d'?1.1:e.t==='u'?.25:e.hw>15?1.3:e.hw>10?1:.55;
const drivable=e=>e.t!=='b'&&!e.kick&&!e.rev;
function nexts(e){
  const o=[];
  const add=(n,from)=>{for(const q of outEdges(n)){if(q.t==='b'){if(q.b===from)continue;add(node(q.b),n.id);continue;}if(!drivable(q)||q.b===e.a&&q.a===e.b&&q.t===e.t)continue;o.push(q);}};
  add(node(e.b),null);return o;
}
const nextCache=new WeakMap();
const nextOf=e=>{let q=nextCache.get(e);if(!q)nextCache.set(e,q=nexts(e));return q;};
const A={x:0,y:0,z:0,tx:0,tz:0},B={x:0,y:0,z:0,tx:0,tz:0},Cc={x:0,y:0,z:0,tx:0,tz:0};
const nodeHW=new Map();
function trims(e,atEnd){
  const id=atEnd?e.b:e.a;
  if(e.t==='s')return(atEnd?e.h1:e.h0)+1.5;
  if(e.t==='u')return atEnd?16:35;
  if(e.t==='d')return 11;
  let w=nodeHW.get(id+e.road.id);
  if(w===undefined){w=0;for(const q of outEdges(node(id))){if(q.t==='r'&&q.road!==e.road)w=max(w,q.road.HW[q.i0]);if(q.t==='b'){const n=node(q.b);if(n.t!=='r')w=max(w,6);else for(const k of outEdges(n))if(k.t==='r'&&k.road!==e.road)w=max(w,k.road.HW[k.i0]);}}nodeHW.set(id+e.road.id,w);}
  return w?min(w+3,e.len*.3):0;
}
const straight=(e,n)=>e.t==='r'&&n.t==='r'&&n.road===e.road&&n.dir===e.dir;
function turnKind(e,n){
  edgePoint(e,e.len-trims(e,true),0,A);edgePoint(n,trims(n,false),0,B);
  const c=A.tz*B.tx-A.tx*B.tz,d=A.tx*B.tx+A.tz*B.tz,a=atan2(c,d);
  return abs(a)<.45?0:a>0?1:-1;
}
function choose(c){
  const o=nextOf(c.e);c.next=null;c.tk=0;
  if(!o.length)return;
  let sum=0;const w=o.map(n=>{const k=turnKind(c.e,n);let q=k===0?3.2:1;if(n.t==='u'||c.e.t==='s'&&n.t==='r')q*=.45;if(n.t==='r'&&n.road.kind==='dirt')q*=.06;if(c.e.t==='r'&&n.t==='r'&&n.road!==c.e.road)q*=.5;if(c.type==='bus'&&(n.t==='u'||n.t==='s'&&n.hw<11||n.t==='r'&&n.road.spec.hw<4.8))q*=.0001;sum+=q;return[q,k,n];});
  let r=Math.random()*sum;for(const [q,k,n] of w){r-=q;if(r<=0){c.next=n;c.tk=k;break;}}
  if(!c.next){c.next=w[0][2];c.tk=w[0][1];}
}
const laneFor=(c,e)=>clamp(c.lane,0,e.lanes.length-1);
function makeTurn(c){
  const e=c.e,n=c.next;
  if(straight(e,n))return null;
  const s0=e.len-trims(e,true),s1=trims(n,false),ln=c.tk>0?n.lanes.length-1:c.tk<0?0:laneFor(c,n);
  edgePoint(e,s0,c.lat,A);edgePoint(n,s1,n.lanes[ln],B);
  const d=hypot(B.x-A.x,B.z-A.z),k=c.tk?d*.95:d,t={n,ln,s1,x0:A.x,y0:A.y,z0:A.z,x1:B.x,y1:B.y,z1:B.z,ax:A.tx*k,az:A.tz*k,bx:B.tx*k,bz:B.tz*k,L:0,node:e.b};
  let px=A.x,pz=A.z;t.tab=[0];t.pts=[];for(let i=1;i<=10;i++){turnAt(t,i/10,Cc);t.L+=hypot(Cc.x-px,Cc.z-pz);px=Cc.x;pz=Cc.z;t.tab.push(t.L);t.pts.push(px,pz);}
  return t;
}
function turnAt(t,u,o){
  const u2=u*u,u3=u2*u,h0=2*u3-3*u2+1,h1=u3-2*u2+u,h2=-2*u3+3*u2,h3=u3-u2,d0=6*u2-6*u,d1=3*u2-4*u+1,d3=3*u2-2*u;
  o.x=h0*t.x0+h1*t.ax+h2*t.x1+h3*t.bx;o.z=h0*t.z0+h1*t.az+h2*t.z1+h3*t.bz;o.y=lerp(t.y0,t.y1,u);
  const dx=d0*(t.x0-t.x1)+d1*t.ax+d3*t.bx,dz=d0*(t.z0-t.z1)+d1*t.az+d3*t.bz,l=hypot(dx,dz)||1;o.tx=dx/l;o.tz=dz/l;return o;
}
function posAt(c,s,o){
  if(c.turn){
    const t=c.turn;if(s>=0&&s<=t.L){let i=1;while(i<10&&t.tab[i]<s)i++;return turnAt(t,(i-1+(s-t.tab[i-1])/((t.tab[i]-t.tab[i-1])||1))/10,o);}
    if(s>t.L)return edgePoint(t.n,t.s1+s-t.L,t.n.lanes[t.ln],o);
    return edgePoint(c.e,c.e.len-trims(c.e,true)+s,c.lat,o);
  }
  if(s<0&&c.prev){const p=c.prev;if(p.turn)return p.turn.L+s-c.s0<0?turnAt(p.turn,0,o):turnAt(p.turn,clamp((p.turn.L+s-c.s0)/p.turn.L,0,1),o);return edgePoint(p.e,p.e.len+s,c.lat,o);}
  return edgePoint(c.e,clamp(s,0,c.e.len),c.lat,o);
}
function newCar(e,s,lane){
  const type=typeFor(e),t=TYPES[type],c={id:uid++,type,t,e,s,lane,lat:e.lanes[lane],v:e.v*rnd(.75,1),vm:rnd(.86,1.12),acc:rnd(1.3,2.3)*(t.mass>3000?.62:1),gap:rnd(1.05,1.7),col:pick(t.colors||PALETTE),turn:null,next:null,tk:0,brake:0,ind:0,x:0,y:0,z:0,yaw:0,pitch:0,spin:0,ox:0,oz:0,oy:0,yv:0,loose:false,vx:0,vz:0,wy:0,rest:0,haz:0,wait:0,age:0,H:t.box?t.box.y1:t.cab.H,horn:0,roll:0,a:0,hits:0,blink:Math.random()};
  if(c.type==='bus')c.vm*=.82;
  choose(c);place(c);return c;
}
function place(c){
  const wb=c.t.wb[0]-c.t.wb[1],mid=(c.t.wb[0]+c.t.wb[1])/2;
  posAt(c,c.s+wb/2,A);posAt(c,c.s-wb/2,B);
  let dx=A.x-B.x,dz=A.z-B.z;const l=hypot(dx,dz);
  if(l<.5){dx=A.tx;dz=A.tz;}
  const yaw=atan2(dx,dz)+c.oy,px=(A.x+B.x)/2+c.ox,pz=(A.z+B.z)/2+c.oz;
  c.yaw=yaw;c.pitch=l>.5?-atan2(A.y-B.y,l):0;c.x=px-sin(yaw)*mid;c.z=pz-cos(yaw)*mid;c.by=(A.y+B.y)/2;c.y=c.by+c.yv;
}
const inView=(x,z,r)=>{const dx=x-O.x-camera.position.x,dz=z-O.z-camera.position.z,m=camera.matrixWorld.elements,d=hypot(dx,dz)||1;return(-m[8]*dx-m[10]*dz)/d>.45&&d<r;};
function refreshActive(X,Y,Z){
  activeAt.x=X;activeAt.z=Z;activeAt.t=0;
  const L=locate(X,Z,Y),seen=new Map(),q=[],R=430;
  const consider=(e)=>{
    if(seen.has(e.key))return;
    let d=1e9,s0=1e9,s1=-1;const n=max(2,Math.ceil(e.len/45));
    for(let i=0;i<=n;i++){edgePoint(e,i/n*e.len,0,Cc);const k=hypot(Cc.x-X,Cc.z-Z);d=min(d,k);if(k<R){s0=min(s0,(i-1)/n*e.len);s1=max(s1,(i+1)/n*e.len);}}
    seen.set(e.key,1);if(d>R)return;
    if(drivable(e))active.push({e,s0:max(0,s0),s1:min(e.len,s1),w:density(e)*max(0,min(e.len,s1)-max(0,s0))});
    q.push(e.b,e.a);
  };
  active.length=0;q.push(L.e.a,L.e.b);const vis=new Set();
  while(q.length&&vis.size<260){const id=q.shift();if(vis.has(id))continue;vis.add(id);for(const e of outEdges(node(id))){if(e.t==='b')q.push(e.b);else consider(e);}}
  let sum=0;for(const a of active)sum+=a.w;active.sum=sum;
}
function trySpawn(X,Y,Z,first){
  let r=Math.random()*active.sum;let a=active[0];for(const q of active){r-=q.w;if(r<=0){a=q;break;}}
  if(!a||a.w<=0)return false;
  const e=a.e,lo=max(a.s0,trims(e,false)+6),hi=min(a.s1,e.len-trims(e,true)-12);if(hi<=lo)return false;
  const s=rnd(lo,hi),lane=Math.random()*e.lanes.length|0;
  edgePoint(e,s,e.lanes[lane],Cc);const d=hypot(Cc.x-X,Cc.z-Z);
  if(d>415||d<(first?32:inView(Cc.x,Cc.z,1e9)?330:120))return false;
  for(const c of cars)if(hypot(c.x-Cc.x,c.z-Cc.z)<(c.e.key===e.key?22:11))return false;
  cars.push(newCar(e,s,lane));return true;
}
const NB=[];
function think(c,dt,P){
  const e=c.e,sp=c.v;let vT=e.v*c.vm*(1-G.weather.rain*.14-G.weather.fog*.1),gap=1e9,vL=0;
  if(e.t==='r'){for(const q of[4,22,45]){const i=clamp(round(e.i0+e.dir*(c.s+q)/e.road.ds),0,e.road.n-1);vT=min(vT,sqrt(2.4/max(1e-4,abs(e.road.CV[i])))+q*.10);}}
  const half=c.t.L/2,end=e.len-trims(e,true),toEnd=c.turn?c.turn.L-c.s:end-c.s;
  if(!c.turn&&c.tk&&toEnd<70)vT=min(vT,(c.t.len>1.2||c.t.L>5?4.6:6.2)+max(0,toEnd)*.16);
  if(c.turn&&c.tk)vT=min(vT,c.t.L>5?4.6:6.2);
  const lead=(d,v,mg=2.2)=>{const g=d-mg;if(g<gap){gap=g;vL=v;}};
  const px=P.x-c.x,pz=P.z-c.z,fs=sin(c.yaw),fc=cos(c.yaw),near=px*px+pz*pz<40000;
  for(const o of cars){
    if(o===c)continue;
    const dx=o.x-c.x,dz=o.z-c.z,d2=dx*dx+dz*dz;if(d2>4900)continue;
    const oh=o.t.L/2;
    if(!c.turn&&!o.turn&&o.e.key===e.key&&!o.loose){const ds=o.s-c.s;if(ds>0&&abs(o.lat-c.lat)<1.9+(o.t.W+c.t.W-1.8)*.5)lead(ds-half-oh,o.v);continue;}
    const lz=dx*fs+dz*fc,lx=dx*fc-dz*fs;if(lz<0||abs(o.y-c.y)>3)continue;
    const dot=sin(o.yaw)*fs+cos(o.yaw)*fc,ow=abs(dot)*o.t.W+sqrt(max(0,1-dot*dot))*oh,ol=abs(dot)*oh+sqrt(max(0,1-dot*dot))*o.t.W;
    const bend=c.turn?.18*lz:0;
    if(abs(lx-(c.tk>0?bend:c.tk<0?-bend:0))<c.t.W+ow+.25&&lz<(c.turn?16:42)&&!(dot<-.6&&!o.loose&&!c.turn))lead(lz-half-ol,max(0,dot*o.v),o.loose?3:2);
    else if(!c.turn&&c.next&&toEnd<40&&o.e.key===c.next.key&&!o.turn){const q=toEnd+(o.s-trims(c.next,false))+(straight(e,c.next)?0:12);if(q>0&&c.tk===0&&abs(o.lat-c.next.lanes[laneFor(c,c.next)])<1.9)lead(q-half-oh,o.v);}
  }
  if(near&&abs(P.y-c.y-.5)<3){
    const lz=px*fs+pz*fc,lx=px*fc-pz*fs,pv=P.vx*fs+P.vz*fc,fut=lx+(P.vx*fc-P.vz*fs)*clamp(lz/max(sp,6),0,1.1);
    if(lz>0&&lz<55&&(abs(lx)<c.t.W+1.35||abs(fut)<c.t.W+1.1&&lz<26)){lead(lz-half-2.3,max(0,pv),2.6);if(gap<5&&sp<1.2&&hypot(P.vx,P.vz)<1){c.horn+=dt;if(c.horn>5&&G.settings.volTraffic>0){c.horn=-rnd(6,14);sfx.honk?.(clamp(1-hypot(px,pz)/60,.1,1),c.t.mass>3000);}}}
  }
  c.stopLine=0;
  if(!c.turn&&c.next&&e.t==='s'){
    const stop=e.len-e.h1-7.4-half-c.s,n=node(e.b),st=signalState(G.time,signalOffset(n.a,n.b),e.ax);
    if(stop>-2.5&&stop<60&&(st===0||st===1&&sp*sp/(2*3.2)<stop)){lead(stop,0,.2);c.stopLine=1;}
    else if(st>0&&stop<9&&!clearNode(c,dt)){lead(max(stop,.4),0,.2);c.stopLine=1;}
  }else if(!c.turn&&c.next&&!straight(e,c.next)&&toEnd<26&&!clearNode(c,dt))lead(toEnd-half-.5,0,.2);
  if(!c.next&&e.len-c.s<30)lead(e.len-c.s-half,0,1);
  const T0=c.gap,a=c.acc,b=2.4,sS=2+max(0,sp*T0+sp*(sp-vL)/(2*sqrt(a*b)));
  let ac=a*(1-(sp/max(vT,.5))**4-(gap<900?(sS/max(gap,.35))**2:0));
  if(sp>vT)ac=max(ac,-2.8-(sp-vT)*.3);
  if(gap<.4)ac=-9;
  c.ac=clamp(ac,-8.5,a);c.gapNow=gap;c.vL=vL;
  c.lcT=(c.lcT||0)-dt;
  if(!c.turn&&e.lanes.length>1&&c.lcT<=0){
    const last=e.lanes.length-1;let want=c.lane;
    if(toEnd<95&&c.tk)want=c.tk>0?last:0;
    else if(toEnd>70&&gap<26&&vL<vT*.72&&sp>3)want=c.lane+(c.lane<last&&Math.random()<.5?1:c.lane>0?-1:1);
    if(want!==c.lane&&toEnd>14){
      const nl=c.lane+Math.sign(want-c.lane);let ok=true;
      for(const o of cars){if(o===c||o.e.key!==e.key||o.turn)continue;if(abs(o.lat-e.lanes[nl])<2){const ds=o.s-c.s,m=half+o.t.L/2;if(ds>-m-4-max(0,o.v-sp)*1.6&&ds<m+3+max(0,sp-o.v)*1.2){ok=false;break;}}}
      if(ok&&near){const lz=px*fs+pz*fc,lx=px*fc-pz*fs;if(abs(lx-(e.lanes[nl]-c.lat))<2.2&&lz>-half-9&&lz<half+7)ok=false;}
      if(ok){c.lane=nl;c.lcT=rnd(2.5,5);c.ind=Math.sign(e.lanes[nl]-c.lat);c.indT=2.4;}else c.lcT=.6;
    }
    if(c.tk&&toEnd<9&&c.lane!==(c.tk>0?last:0)){const o=nextOf(e).find(n=>turnKind(e,n)===0);if(o){c.next=o;c.tk=0;}}
  }
}
function clearNode(c,dt){
  const id=c.e.b;
  if(!c.plan||c.plan.node!==id||c.plan.n!==c.next||abs(c.planLat-c.lat)>.3){c.plan=makeTurn(c);c.planLat=c.lat;}
  const t=c.plan;if(!t)return true;
  const L=turning.get(id);
  const cross=(p,from=0)=>{for(let i=0;i<t.pts.length;i+=2)for(let k=from;k<p.length;k+=2){const dx=t.pts[i]-p[k],dz=t.pts[i+1]-p[k+1];if(dx*dx+dz*dz<6.2)return true;}return false;};
  if(L)for(const o of L){if(o===c)continue;const k=floor(o.s/o.turn.L*10)*2-2;if(cross(o.turn.pts,max(0,k))){c.wait+=dt;return c.wait>14&&(c.wait=0,true);}}
  if(c.e.t==='s'&&c.tk<0){
    for(const o of cars){if(o.turn||o.e.b!==id||o.e===c.e||o.e.t!=='s'||o.e.ax!==c.e.ax||o.tk<0||o.loose)continue;const r=o.e.len-trims(o.e,true)-o.s;if(r<8+o.v*3.2&&o.v>1.2){c.wait+=dt;return c.wait>11&&(c.wait=0,true);}}
  }
  if(c.e.t==='r'){
    for(const o of cars){if(o===c||o.loose||o.turn||o.e.t!=='r'||o.e.road===c.e.road)continue;const dx=o.x-t.x1,dz=o.z-t.z1,d=hypot(dx,dz);if(d<14+o.v*2.4&&(-dx*sin(o.yaw)-dz*cos(o.yaw)>-6)&&c.i0!==0){c.wait+=dt;return c.wait>9&&(c.wait=0,true);}}
  }
  c.wait=0;return true;
}
function move(c,dt){
  c.v=max(0,c.v+(c.ac||0)*dt);if(c.v<.05&&(c.ac||0)<=0)c.v=0;
  c.brake+=(((c.ac||0)<-.75||c.v<.3?1:0)-c.brake)*min(1,dt*9);
  c.s+=c.v*dt;c.spin+=c.v*dt/c.t.tr;c.a+=((c.ac||0)-c.a)*min(1,dt*4);
  if(!c.turn){
    const L=c.e.lanes[c.lane]??c.lat,d=L-c.lat;c.lat+=clamp(d,-1,1)*min(1,dt*2.2)*min(1,.12+c.v*.09)*1.4;
    const end=c.e.len-(c.next&&straight(c.e,c.next)?0:trims(c.e,true));
    if(c.s>=end){
      if(!c.next){c.dead=true;return;}
      if(straight(c.e,c.next)){c.s-=c.e.len;c.prev=null;c.e=c.next;c.lane=laneFor(c,c.e);choose(c);}
      else{c.turn=c.plan&&c.plan.n===c.next&&abs(c.planLat-c.lat)<.3?c.plan:makeTurn(c);c.s-=end;let L=turning.get(c.e.b);if(!L)turning.set(c.e.b,L=[]);L.push(c);c.tnode=c.e.b;}
    }
  }else if(c.s>=c.turn.L){
    const t=c.turn;c.prev=null;c.e=t.n;c.lane=t.ln;c.lat=c.e.lanes[t.ln];c.s=t.s1+c.s-t.L;c.turn=null;c.plan=null;leave(c);choose(c);
  }
  const toEnd=c.e.len-c.s;
  if(c.turn)c.ind=c.tk;else if(c.tk&&toEnd<62)c.ind=c.tk;else if((c.indT=(c.indT||0)-dt)<=0)c.ind=0;
  if(c.ox||c.oz||c.oy||c.yv){const k=min(1,dt*c.v*.16);c.ox-=c.ox*k;c.oz-=c.oz*k;c.oy-=c.oy*k;c.yv-=c.yv*min(1,dt*4);if(abs(c.ox)+abs(c.oz)+abs(c.oy)<.01)c.ox=c.oz=c.oy=0;}
  place(c);
}
const leave=c=>{const L=turning.get(c.tnode);if(L){const i=L.indexOf(c);if(i>=0)L.splice(i,1);if(!L.length)turning.delete(c.tnode);}c.tnode=null;};
const H=makeHits();
function slide(c,dt){
  const sp=hypot(c.vx,c.vz),fs=sin(c.yaw),fc=cos(c.yaw),vf=c.vx*fs+c.vz*fc,vs=c.vx*fc-c.vz*fs;
  const g=9.81*(.78-G.weather.wet*.25),dl=min(abs(vs),g*dt),df=min(abs(vf),g*.42*dt);
  const nf=vf-Math.sign(vf)*df,ns=vs-Math.sign(vs)*dl;c.vx=nf*fs+ns*fc;c.vz=nf*fc-ns*fs;c.wy*=exp(-dt*(1.4+4/(1+sp*.4)));
  c.ox+=c.vx*dt;c.oz+=c.vz*dt;c.oy+=c.wy*dt;c.spin+=vf*dt/c.t.tr;c.v=0;c.brake=1;
  place(c);
  const y=heightAt(c.x,c.z,c.y+1.2);
  c.vy=(c.vy||0)-9.81*dt;c.yv+=c.vy*dt;if(c.by+c.yv<y){c.yv=y-c.by;c.vy=0;}c.y=c.by+c.yv;
  if(sp>.6)for(const k of[-1,0,1]){
    const o=k*(c.t.L/2-c.t.W);pushOut(c.x+fs*o,c.z+fc*o,c.t.W,c.y+.1,c.y+1.2,H);
    for(let i=0;i<H.n;i++){const h=H.list[i];c.ox+=h.nx*h.pen;c.oz+=h.nz*h.pen;const vn=c.vx*h.nx+c.vz*h.nz;if(vn<0){c.vx-=h.nx*vn*1.3;c.vz-=h.nz*vn*1.3;c.wy+=(fc*h.nx-fs*h.nz)*o*vn*.05;}}
  }
  if(sp<.35&&abs(c.wy)<.15){c.rest+=dt;c.vx=c.vz=c.wy=0;if(c.rest>2.2&&hypot(c.ox,c.oz)<3.4&&abs(mod(c.oy+PI,2*PI)-PI)<.55&&abs(c.yv)<.3&&c.hits<14){c.loose=false;c.rest=0;c.oy=mod(c.oy+PI,2*PI)-PI;c.haz=c.hits>5?1:0;c.ac=0;}else if(c.rest>2.2)c.haz=1;}
  else c.rest=0;
}
const Pp={x:0,y:0,z:0,vx:0,vz:0};
let acc=0,phase=0;
export function updateTraffic(dt,v,own=true){
  const target=min(MAXN,LEVELS[clamp(G.settings.traffic|0,0,3)].n*(northOf(v.p.x,v.p.z)<0?1:.6)|0),X=v.p.x,Y=v.p.y,Z=v.p.z;
  Pp.x=X;Pp.y=Y;Pp.z=Z;Pp.vx=v.v.x;Pp.vz=v.v.z;
  if(!target&&!cars.length){if(!hidden)render(v);return;}
  if(hypot(X-activeAt.x,Z-activeAt.z)>45||(activeAt.t+=dt)>6)refreshActive(X,Y,Z);
  if(cars.length<target&&active.length){const first=!own||fresh>0;for(let k=0;k<(first?60:2)&&cars.length<target;k++)trySpawn(X,Y,Z,first);if(fresh>0)fresh--;}
  for(let i=cars.length-1;i>=0;i--){
    const c=cars[i],d=hypot(c.x-X,c.z-Z),vis=inView(c.x,c.z,1e9);
    if(c.dead||d>(vis?450:cars.length>target?90:300)||c.loose&&c.rest>25&&!vis&&d>70){leave(c);cars.splice(i,1);}
  }
  phase=(phase+1)%4;acc+=dt;
  for(let i=0;i<cars.length;i++){const c=cars[i];c.age+=dt;c.blink=(c.blink+dt*1.4)%1;if(c.loose){slide(c,dt);continue;}if((c.id&3)===phase||c.age<.1){think(c,dt*4,Pp);}move(c,dt);}
  for(const c of cars)if(c.loose&&hypot(c.vx,c.vz)>1.2)for(const o of cars){if(o===c)continue;const dx=o.x-c.x,dz=o.z-c.z,r=c.t.L/2+o.t.L/2;if(dx*dx+dz*dz<r*r)carCar(c,o);}
  render(v);
}
const AX=[0,0,0,0,0,0,0,0];
function sat(ax,az,ay,ahx,ahz,bx,bz,by,bhx,bhz,out){
  const as=sin(ay),ac=cos(ay),bs=sin(by),bc=cos(by),dx=bx-ax,dz=bz-az;let best=1e9;
  AX[0]=ac;AX[1]=-as;AX[2]=as;AX[3]=ac;AX[4]=bc;AX[5]=-bs;AX[6]=bs;AX[7]=bc;
  for(let k=0;k<4;k++){
    const nx=AX[k*2],nz=AX[k*2+1],d=dx*nx+dz*nz,ra=abs(ac*nx-as*nz)*ahx+abs(as*nx+ac*nz)*ahz,rb=abs(bc*nx-bs*nz)*bhx+abs(bs*nx+bc*nz)*bhz,p=ra+rb-abs(d);
    if(p<=0)return false;if(p<best){best=p;const s=d>0?1:-1;out.nx=nx*s;out.nz=nz*s;out.pen=p;}
  }
  let n=0,cx=0,cz=0;
  for(const [px,pz,py,hx,hz,qx,qz,qy,gx,gz] of[[ax,az,ay,ahx,ahz,bx,bz,by,bhx,bhz],[bx,bz,by,bhx,bhz,ax,az,ay,ahx,ahz]]){
    const s=sin(py),c=cos(py),s2=sin(qy),c2=cos(qy);
    for(const i of[-1,0,1])for(const j of[-1,-.5,0,.5,1]){const wx=px+c*i*hx+s*j*hz,wz=pz-s*i*hx+c*j*hz,ex=wx-qx,ez=wz-qz;if(abs(c2*ex-s2*ez)<gx&&abs(s2*ex+c2*ez)<gz){cx+=wx;cz+=wz;n++;}}
  }
  out.cx=n?cx/n:(ax+bx)/2;out.cz=n?cz/n:(az+bz)/2;return true;
}
const R={nx:0,nz:0,pen:0,cx:0,cz:0};
const wake=c=>{if(!c.loose){c.loose=true;c.vx=sin(c.yaw)*c.v;c.vz=cos(c.yaw)*c.v;c.wy=0;c.rest=0;c.vy=0;}};
const inert=c=>c.t.mass*(c.t.L**2+4*c.t.W**2)/12*1.15;
export function collideTraffic(v,car){
  if(!cars.length)return;
  const b=car.box,mid=(b.zF+b.zR)/2-v.t.cgz,hl=(b.zF-b.zR)/2,y0=v.p.y-v.t.cgh,m=v.m,ax=v.p.x+m[6]*mid,az=v.p.z+m[8]*mid;
  for(const c of cars){
    const dx=c.x-ax,dz=c.z-az,r=hl+c.t.L/2+.6;
    if(dx*dx+dz*dz>r*r||y0>c.y+c.H*.94||y0+b.H<c.y+.25)continue;
    if(!sat(ax,az,v.yaw,b.W-.03,hl,c.x,c.z,c.yaw,c.t.W,c.t.L/2,R))continue;
    if(y0>c.y+c.H*.62&&m[4]>.6){const top=c.y+c.H,d=top-y0;if(v.v.y<0){v.v.y*=-.12;}v.p.y+=min(d,.06);v.v.x*=.996;v.v.z*=.996;continue;}
    const M1=v.t.mass,M2=c.t.mass,s=M2/(M1+M2),p=min(R.pen,.5);
    v.p.x-=R.nx*p*s;v.p.z-=R.nz*p*s;c.ox+=R.nx*p*(1-s);c.oz+=R.nz*p*(1-s);c.x+=R.nx*p*(1-s);c.z+=R.nz*p*(1-s);
    const rx=R.cx-v.p.x,rz=R.cz-v.p.z,qx=R.cx-c.x,qz=R.cz-c.z,cvx=c.loose?c.vx:sin(c.yaw)*c.v,cvz=c.loose?c.vz:cos(c.yaw)*c.v,cw=c.loose?c.wy:0;
    const ux=v.v.x+v.w.y*rz-(cvx+cw*qz),uz=v.v.z-v.w.y*rx-(cvz-cw*qx),vn=ux*R.nx+uz*R.nz;
    if(vn<=0)continue;
    if(vn<.5&&!c.loose){v.applyImpulse(-R.nx*vn*M1*.6,0,-R.nz*vn*M1*.6,rx*.3,0,rz*.3);c.v=0;continue;}
    wake(c);
    const cr=rz*R.nx-rx*R.nz,cq=qz*R.nx-qx*R.nz,I2=inert(c),j=(1+.12)*vn/(1/M1+1/M2+cr*cr/v.Iy+cq*cq/I2),tx=ux-R.nx*vn,tz=uz-R.nz*vn,tl=hypot(tx,tz),f=min(.28*j,tl*.25/(1/M1+1/M2))/(tl||1);
    v.applyImpulse(-R.nx*j-tx*f,0,-R.nz*j-tz*f,rx,-.1,rz);
    c.vx+=(R.nx*j+tx*f)/M2;c.vz+=(R.nz*j+tz*f)/M2;c.wy+=(qz*(R.nx*j+tx*f)-qx*(R.nz*j+tz*f))/I2;c.vy=min(1.6,vn*.05);
    c.hits+=vn;
    if(vn>1.3&&(c.hitT||0)<G.time){c.hitT=G.time+.18;v.event('hit',clamp(vn/22,0,1),R.cx,v.p.y,R.cz,3);emit('crash',c,vn);}
  }
}
function carCar(a,b){
  if(abs(a.y-b.y)>2||!sat(a.x,a.z,a.yaw,a.t.W,a.t.L/2,b.x,b.z,b.yaw,b.t.W,b.t.L/2,R))return;
  const bx=b.loose?b.vx:sin(b.yaw)*b.v,bz=b.loose?b.vz:cos(b.yaw)*b.v,vn=(a.vx-bx)*R.nx+(a.vz-bz)*R.nz,s=b.t.mass/(a.t.mass+b.t.mass);
  a.ox-=R.nx*R.pen*s*.6;a.oz-=R.nz*R.pen*s*.6;if(vn<=0)return;
  if(vn>1.2)wake(b);if(!b.loose)return;
  const j=1.1*vn/(1/a.t.mass+1/b.t.mass);a.vx-=R.nx*j/a.t.mass;a.vz-=R.nz*j/a.t.mass;b.vx+=R.nx*j/b.t.mass;b.vz+=R.nz*j/b.t.mass;b.hits+=vn;
  const qx=R.cx-b.x,qz=R.cz-b.z;b.wy+=(qz*R.nx-qx*R.nz)*j/inert(b);
  if(vn>3&&hypot(a.x-Pp.x,a.z-Pp.z)<80){sfx.hit(clamp(vn/20,.1,.8));sparks(R.cx-O.x,a.y+.6,R.cz-O.z,a.vx*.3,2,a.vz*.3,vn*2,a.y);}
}
const Mx=new THREE.Matrix4(),Mw=new THREE.Matrix4(),Qt=new THREE.Quaternion(),Eu=new THREE.Euler(0,0,0,'YXZ'),Ps=new THREE.Vector3(),Sc=new THREE.Vector3(1,1,1),Vt=new THREE.Vector3();
let hidden=false,fresh=2;
const put=(q,x,y,z,s,r,g,b,k)=>{if(q.n>=q.max)return;const o=q.n*4,A=q.a.array,Bq=q.b.array;A[o]=x;A[o+1]=y;A[o+2]=z;A[o+3]=s;Bq[o]=r;Bq[o+1]=g;Bq[o+2]=b;Bq[o+3]=k;q.n++;};
const flush=q=>{q.g.instanceCount=q.n;q.m.visible=q.n>0;if(q.n){for(const a of[q.a,q.b]){a.clearUpdateRanges();a.addUpdateRange(0,q.n*4);a.needsUpdate=true;}}};
function render(v){
  for(const k in groups)groups[k].count=0;
  let w=0;glow.n=0;pool.n=0;
  const cx=camera.position.x,cz=camera.position.z,night=G.sky.night,dark=max(night>.35?1:0,G.weather.rain>.3||G.weather.fog>.5?1:0),D=G.settings.carDetail>1?NEAR:G.settings.carDetail?65:38;
  for(const c of cars){
    const x=c.x-O.x,z=c.z-O.z,d=hypot(x-cx,z-cz),tn=c.e.t==='r'&&c.e.road.TN[clamp(round(c.e.i0+c.e.dir*c.s/c.e.road.ds),0,c.e.road.n-1)],hl=dark||tn?1:0,far=d>D?1:0;let m=groups[c.type+far];
    if(m.count>=m.instanceMatrix.count)m=groups[c.type+1];
    const lean=c.turn?clamp(-c.tk*c.v*.006,-.04,.04):0,sq=clamp(c.a*-.006,-.02,.03);
    Eu.set(c.pitch-sq*-1,c.yaw,lean);Qt.setFromEuler(Eu);Mx.compose(Ps.set(x,c.y,z),Qt,Sc);
    const i=m.count++;m.setMatrixAt(i,Mx);m.geometry.attributes.iC.setXYZ(i,c.col[0],c.col[1],c.col[2]);
    const bl=c.blink<.5?1:0,l=c.haz||c.ind>0?bl:0,r=c.haz||c.ind<0?bl:0;m.geometry.attributes.iL.setXYZW(i,hl,c.brake>.5?1:0,l,r);
    if(!far&&w<46*4-4)for(let a=0;a<2;a++)for(const q of[1,-1]){
      const tr=c.t.tr,st=a===0?clamp((c.turn?c.tk*.30:0),-.4,.4):0;c.st=(c.st||0)+(st-(c.st||0))*.06;
      Eu.set(q>0?c.spin:-c.spin,(q>0?0:PI)+(a===0?c.st:0),0,'YXZ');Qt.setFromEuler(Eu);Mw.compose(Ps.set(q*(c.t.W-.09),tr,c.t.wb[a]),Qt,Vt.set(1.35*(tr/.33),tr,tr));Mw.premultiply(Mx);wheelMesh.setMatrixAt(w++,Mw);
    }
    if(hl&&d<420){
      const fs=sin(c.yaw),fc=cos(c.yaw),zf=c.t.L/2,W=c.t.W-.24,hy=c.y+(c.t.head[0]+c.t.head[1])/2,ty=c.y+(c.t.tail[0]+c.t.tail[1])/2,dx=cx-x,dz=cz-z,fr=(dx*fs+dz*fc)/(d||1);
      if(fr>.08){const k=clamp(fr*1.6-.1,0,1);for(const q of[1,-1])put(glow,x+fs*zf+fc*q*W,hy+zf*-sin(c.pitch),z+fc*zf-fs*q*W,1.15,.85*k,.92*k,1.1*k,1);}
      else if(fr<-.05){const k=clamp(-fr*1.6,0,1)*(c.brake>.5?1.15:.36);for(const q of[1,-1])put(glow,x-fs*zf+fc*q*W,ty+zf*sin(c.pitch),z-fc*zf-fs*q*W,c.brake>.5?.95:.7,1.1*k,.03*k,.04*k,1);}
      if(d<170)put(pool,x+fs*zf,c.y+.05,z+fc*zf,c.yaw,7.5,17,-sin(c.pitch)*17,.26*smooth(170,90,d)*(tn?1:max(night,.25)));
    }
  }
  for(const k in groups){const m=groups[k];m.visible=m.count>0;if(m.count){const g=m.geometry.attributes;m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);m.instanceMatrix.needsUpdate=true;g.iC.needsUpdate=g.iL.needsUpdate=true;}}
  wheelMesh.count=w;wheelMesh.visible=w>0;if(w){wheelMesh.instanceMatrix.clearUpdateRanges();wheelMesh.instanceMatrix.addUpdateRange(0,w*16);wheelMesh.instanceMatrix.needsUpdate=true;}
  flush(glow);flush(pool);hidden=!cars.length;
}
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const refreshTrafficView=()=>{if(cars.length||!hidden)render(G.vehicle);};
const inf={near:0,speed:0};
export function trafficInfo(){
  inf.near=0;inf.speed=0;let w=0;
  for(const c of cars){const d=hypot(c.x-Pp.x,c.z-Pp.z);if(d>70)continue;const k=(1-d/70)**2;w+=k;inf.speed+=k*c.v;}
  inf.speed/=w||1;inf.near=min(.5,w*.22);return inf;
}
export function clearTraffic(){for(const c of cars)leave(c);cars.length=0;turning.clear();activeAt.x=1e9;fresh=2;if(mat)render(G.vehicle);}
export const trafficCars=cars;
on('placed',clearTraffic);
