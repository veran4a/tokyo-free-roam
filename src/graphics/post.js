import * as THREE from 'three';
import {rearTex} from '../vehicles/mirror-tex.js';
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';
import {renderer,scene,camera,UN,LAYER,O} from './gfx.js';
import {SUN,LIGHT,SK} from './sky.js';
import {G} from '../core/state.js';
import {DY} from '../world/layout.js';
import {SEA,LAKE} from '../world/relief.js';
import {max,min,abs,sign,floor,hypot,exp,clamp,lerp} from '../core/math.js';

const V2=(a=0,b=0)=>new THREE.Vector2(a,b),HF=THREE.HalfFloatType;
const VS='varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
const qs=new THREE.Scene(),qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1),qm=new THREE.Mesh(new THREE.BufferGeometry());
qm.geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));qm.geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,0,2],2));qm.frustumCulled=false;qs.add(qm);
const mat=(u,f,d={})=>new THREE.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:f,depthTest:false,depthWrite:false,defines:d});
const pass=(m,rt,clear)=>{qm.material=m;renderer.setRenderTarget(rt);renderer.render(qs,qc);};

const GLD=`uniform sampler2D tDepth;uniform mat4 uPI;uniform vec2 uNF;
float vz(vec2 u){float d=texture2D(tDepth,u).r;return uNF.x*uNF.y/((uNF.y-uNF.x)*d-uNF.y);}
vec3 vpos(vec2 u,float z){vec4 p=uPI*vec4(u*2.-1.,0.,1.);vec3 r=p.xyz/p.w;return r*(z/r.z);}`;
const D={tDepth:{value:null},uPI:{value:new THREE.Matrix4()},uNF:{value:V2(.1,100)}};

const aoM=mat({...D,uRes:{value:V2(1,1)},uP:{value:V2(1,1)},uF:{value:0}},`varying vec2 vU;uniform vec2 uRes;uniform vec2 uP;uniform float uF;${GLD}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){float z=vz(vU);if(z<-90.){gl_FragColor=vec4(1.,-z,0.,1.);return;}
vec3 p=vpos(vU,z);vec2 t=1./uRes;
float zl=vz(vU-vec2(t.x,0.)),zr=vz(vU+vec2(t.x,0.)),zd=vz(vU-vec2(0.,t.y)),zu=vz(vU+vec2(0.,t.y));
vec3 dx=abs(zl-z)<abs(zr-z)?p-vpos(vU-vec2(t.x,0.),zl):vpos(vU+vec2(t.x,0.),zr)-p;
vec3 dy=abs(zd-z)<abs(zu-z)?p-vpos(vU-vec2(0.,t.y),zd):vpos(vU+vec2(0.,t.y),zu)-p;
vec3 n=normalize(cross(dx,dy));float R=mix(.75,2.2,smoothstep(4.,40.,-z));float a=ign(gl_FragCoord.xy)*6.2831853;float o=0.;
for(int i=0;i<N;i++){float f=(float(i)+.5+.5*ign(gl_FragCoord.yx+7.))/float(N);float r=f*f*R+.03;float b=a+float(i)*2.399963;
vec2 u=vU+vec2(cos(b),sin(b))*r*uP/-z;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;
vec3 q=vpos(u,vz(u))-p;float l=length(q);float c=max(dot(q/l,n)-.12-.0006*-z,0.);o+=c*smoothstep(R*1.6,R*.25,l);}
o=clamp(1.-o/float(N)*2.6,0.,1.);gl_FragColor=vec4(mix(o,1.,smoothstep(55.,90.,-z)),-z,0.,1.);}`,{N:12});
const blurM=mat({t:{value:null},uD:{value:V2()}},`varying vec2 vU;uniform sampler2D t;uniform vec2 uD;void main(){vec2 c=texture2D(t,vU).rg;float s=c.r,w=1.;for(int i=1;i<=3;i++){for(int k=-1;k<=1;k+=2){vec2 q=texture2D(t,vU+uD*float(i*k)).rg;float g=exp(-float(i*i)*.16)*exp(-abs(q.g-c.g)*5./max(c.g*.12,.25));s+=q.r*g;w+=g;}}gl_FragColor=vec4(s/w,c.g,0.,1.);}`);

const atmM=mat({...D,tS:{value:null},uCW:{value:new THREE.Matrix4()},uCam:{value:new THREE.Vector3()},uSun:UN.uSun,uSC:UN.uSunC,uFC:{value:new THREE.Color()},uK:{value:new THREE.Vector4()},uTime:UN.uTime,uNoise:UN.uNoise,uWO:UN.uWO,tA:{value:null},uAO:{value:0},tG:{value:null},uG:{value:0},uSh:{value:0},uSM:{value:new THREE.Matrix4()},tSh:{value:null}},
`varying vec2 vU;uniform sampler2D tS;uniform mat4 uCW;uniform vec3 uCam;uniform vec3 uSun;uniform vec3 uSC;uniform vec3 uFC;uniform vec4 uK;uniform float uTime;uniform sampler2D uNoise;uniform vec2 uWO;uniform sampler2D tA;uniform float uAO;uniform sampler2D tG;uniform float uG;${GLD}
void main(){vec4 s=texture2D(tS,vU);vec3 c=min(max(s.rgb,vec3(0.)),vec3(60.));
if(!(c.r+c.g+c.b<200.))c=vec3(0.);
float z=vz(vU);
if(uAO>.5){float a=texture2D(tA,vU).r;float l=dot(c,vec3(.3,.6,.1));c*=mix(a,1.,smoothstep(.55,2.2,l));}
if(uK.x>0.){vec3 v=vpos(vU,z);vec3 w=(uCW*vec4(v,0.)).xyz;float L=min(length(w),2400.);vec3 r=normalize(w);
float h0=max(uCam.y-uK.z,0.),b=uK.y;float ry=abs(r.y)<1e-4?1e-4:r.y;float f=uK.x*exp(-h0*b)*(1.-exp(-L*ry*b))/(ry*b);
if(uK.w>.5&&L>6.){vec2 q=uCam.xz+uWO+r.xz*min(L,90.)*.55;float n=texture2D(uNoise,q*.006+uTime*.0035).r*.65+texture2D(uNoise,q*.019-uTime*.005).g*.35;f*=.45+1.1*n;}
f=1.-exp(-max(f,0.));float mu=max(dot(r,uSun),0.);vec3 fc=uFC+uSC*(pow(mu,8.)*.10+pow(mu,2.)*.03);c=mix(c,fc,clamp(f,0.,.97));}
if(uG>0.)c+=texture2D(tG,vU).rgb*uG;
gl_FragColor=vec4(c,1.);}`);
const godM=mat({...D,uS:{value:V2()},uC:{value:new THREE.Color()},uA:{value:1},tS:{value:null}},`varying vec2 vU;uniform vec2 uS;uniform vec3 uC;uniform float uA;uniform sampler2D tS;${GLD}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec2 d=(uS-vU)/float(N);vec2 u=vU+d*ign(gl_FragCoord.xy);float s=0.,w=1.;for(int i=0;i<N;i++){float q=step(.99999,texture2D(tDepth,u).r);s+=q*w;w*=.955;u+=d;}
vec2 e=(vU-uS)*vec2(uA,1.);gl_FragColor=vec4(uC*s/float(N)*exp(-dot(e,e)*1.6),1.);}`,{N:40});

const downM=mat({t:{value:null},uT:{value:V2()},uTh:{value:0}},`varying vec2 vU;uniform sampler2D t;uniform vec2 uT;uniform float uTh;
vec3 s(vec2 o){vec3 c=texture2D(t,vU+o*uT).rgb;if(uTh>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-uTh,0.)/max(l,1e-4);c/=1.+dot(c,vec3(.3))*.12;}return c;}
void main(){vec3 a=s(vec2(-1.,1.))+s(vec2(1.,1.))+s(vec2(-1.,-1.))+s(vec2(1.,-1.));vec3 b=s(vec2(-2.,2.))+s(vec2(2.,2.))+s(vec2(-2.,-2.))+s(vec2(2.,-2.));vec3 c=s(vec2(0.,2.))+s(vec2(0.,-2.))+s(vec2(2.,0.))+s(vec2(-2.,0.));gl_FragColor=vec4(a*.125+b*.03125+c*.0625+s(vec2(0.))*.125,1.);}`);
const upM=mat({t:{value:null},t2:{value:null},uT:{value:V2()},uW:{value:.6}},`varying vec2 vU;uniform sampler2D t;uniform sampler2D t2;uniform vec2 uT;uniform float uW;
void main(){vec3 c=texture2D(t,vU).rgb*4.;c+=(texture2D(t,vU+vec2(uT.x,0.)).rgb+texture2D(t,vU-vec2(uT.x,0.)).rgb+texture2D(t,vU+vec2(0.,uT.y)).rgb+texture2D(t,vU-vec2(0.,uT.y)).rgb)*2.;c+=texture2D(t,vU+uT).rgb+texture2D(t,vU-uT).rgb+texture2D(t,vU+vec2(uT.x,-uT.y)).rgb+texture2D(t,vU+vec2(-uT.x,uT.y)).rgb;gl_FragColor=vec4(texture2D(t2,vU).rgb+c/16.*uW,1.);}`);

const dofM=mat({...D,tS:{value:null},uF:{value:V2(6,0)},uRes:{value:V2()}},`varying vec2 vU;uniform sampler2D tS;uniform vec2 uF;uniform vec2 uRes;${GLD}
float coc(float z){return clamp(abs(1./uF.x-1./-z)*uF.x*uF.y,0.,1.);}
void main(){float z=vz(vU),c0=coc(z);vec3 s=texture2D(tS,vU).rgb;float w=1.;float R=.022*uRes.y;
for(int i=1;i<72;i++){float r=sqrt(float(i)/72.);float a=float(i)*2.399963;vec2 u=vU+vec2(cos(a),sin(a))*r*R/uRes;float zz=vz(u);float c=coc(zz);if(zz<z-.4)c=min(c,c0*1.4);float g=smoothstep(r-.12,r+.02,c);s+=min(texture2D(tS,u).rgb,vec3(14.))*g;w+=g;}
gl_FragColor=vec4(s/w,1.);}`);

const grade={contrast:1,saturation:1,temperature:0,exposure:0,vignette:1};
export const photoGrade=grade;
const finM=mat({t:{value:null},tB:{value:null},uB:{value:0},uTm:{value:0},uA:{value:1},uE:{value:1},uBl:{value:.05},uG:{value:new THREE.Vector4(1,1,0,1)},uDr:{value:0},uDz:{value:0},tD:{value:null},uNoise:UN.uNoise},
`varying vec2 vU;uniform sampler2D t;uniform sampler2D tB;uniform float uB;uniform float uTm;uniform float uA;uniform float uE;uniform float uBl;uniform vec4 uG;uniform float uDr;uniform float uDz;uniform sampler2D tD;uniform sampler2D uNoise;
float n(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 aces(vec3 v){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);v=A*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);return clamp(B*v,0.,1.);}
vec2 drops(vec2 p,float s,float k){vec2 q=p*vec2(uA,1.)*s;vec2 id=floor(q);vec2 f=fract(q)-.5;float h=n(id+k);float life=fract(uTm/7.*(1.+floor(h*3.))+h*7.);if(h>uDr*.62)return vec2(0.);vec2 c=(vec2(n(id+k+3.1),n(id+k+7.7))-.5)*.55;c.y-=life*life*.16;vec2 e=f-c;e.y*=.82;float r=.09+.15*fract(h*31.);float m=smoothstep(r,r*.55,length(e))*smoothstep(0.,.08,life)*smoothstep(1.,.72,life);return e*m*(1.1/s)*3.2;}
void main(){vec2 uv=vU;if(uDr>.01&&texture2D(tD,vU).r>uDz)uv-=drops(vU,13.,0.)+drops(vU+.37,24.,19.)*.8;vec2 d=uv-vec2(.5,.52);float r=length(d*vec2(uA,1.));float j=n(uv*917.+uTm);vec3 c=vec3(0.);
if(uB>.001){float k=uB*smoothstep(.16,.95,r);for(int i=0;i<14;i++){float q=(float(i)+j)/14.;c+=texture2D(t,uv-d*k*q).rgb;}c/=14.;}else c=texture2D(t,uv).rgb;
c+=texture2D(tB,uv).rgb*uBl;
c*=uE;c*=mix(vec3(1.),vec3(1.10,1.,.86),max(uG.z,0.));c*=mix(vec3(1.),vec3(.86,.98,1.14),max(-uG.z,0.));
c=aces(c*.92);c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.06*uG.y);c=mix(c,c*c*(3.-2.*c),.16);c=(c-.5)*uG.x+.5;
c*=1.-.26*uG.w*smoothstep(.45,1.2,r);c+=(j-.5)*.008;gl_FragColor=vec4(c,1.);}`);
const fxaaM=new THREE.ShaderMaterial({uniforms:THREE.UniformsUtils.clone(FXAAShader.uniforms),vertexShader:VS.replaceAll('vU','vUv'),fragmentShader:FXAAShader.fragmentShader,depthTest:false,depthWrite:false});
const copyM=mat({t:{value:null}},'varying vec2 vU;uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,vU).rgb,1.);}');

let rt=null,A=null,AO=null,AO2=null,god=null,mips=[],mir=null,dof=null,ldr=null,W=0,H=0,PW=0,PH=0;
export const view={w:0,h:0,pw:0,ph:0,scale:1,dyn:1};
const mk=(w,h,o={})=>new THREE.WebGLRenderTarget(max(1,w|0),max(1,h|0),{type:HF,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o});
const kill=()=>{for(const r of[rt,A,AO,AO2,god,mir,dof,ldr,...mips])if(r){r.depthTexture?.dispose();r.dispose();}rt=A=AO=AO2=god=mir=dof=ldr=null;mips=[];};
let force=null;
export function forceSize(f){force=f;buildTargets();}
export function buildTargets(){
  kill();
  const s=G.settings,pr=min(devicePixelRatio||1,2);
  let w=innerWidth*pr,h=innerHeight*pr;
  if(s.resolution!=='native'){const q=+s.resolution;if(q&&q<h){w=w*q/h;h=q;}}
  if(force){w=force[0];h=force[1];}
  PW=w|0;PH=h|0;renderer.setPixelRatio(1);renderer.setSize(PW,PH,false);
  W=max(320,PW*s.scale*view.dyn)|0;H=max(180,PH*s.scale*view.dyn)|0;
  const samples=s.aa==='msaa4'?4:s.aa==='msaa2'?2:s.aa==='msaa8'?8:0;
  const dt=new THREE.DepthTexture(W,H,THREE.UnsignedIntType);
  rt=mk(W,H,{samples,depthBuffer:true,depthTexture:dt});
  A=mk(W,H);
  if(s.ao){const k=s.ao>1?.5:.5;AO=mk(W*k,H*k,{minFilter:THREE.LinearFilter});AO2=mk(W*k,H*k);aoM.defines.N=[0,8,12,20][s.ao];aoM.needsUpdate=true;}
  if(s.volumetric){god=mk(W/4,H/4);godM.defines.N=s.volumetric>1?64:36;godM.needsUpdate=true;}
  if(s.bloom){let a=W>>1,b=H>>1;for(let k=0;k<7&&b>6;k++){mips.push(mk(a,b));a>>=1;b>>=1;}}
  if(s.mirror)mir=new THREE.WebGLRenderTarget(max(64,W*s.mirror|0),max(64,H*s.mirror|0),{type:HF,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter});
  if(s.aa==='fxaa'||W!==PW)ldr=mk(W,H,{type:THREE.UnsignedByteType});
  camera.aspect=PW/PH;camera.updateProjectionMatrix();
  Object.assign(view,{w:W,h:H,pw:PW,ph:PH,scale:W/PW});
}
export function needDof(on){if(on&&!dof)dof=mk(W,H);if(!on&&dof){dof.dispose();dof=null;}}

const mc=new THREE.PerspectiveCamera(),mN=new THREE.Vector3(0,1,0),mP=new THREE.Plane(),mCP=new THREE.Vector4(),mQ=new THREE.Vector4(),mR=new THREE.Matrix4(),mW=new THREE.Vector3(),mC=new THREE.Vector3(),mV=new THREE.Vector3(),mT=new THREE.Vector3(),mL=new THREE.Vector3();
mc.layers.set(LAYER.CITY);mc.layers.enable(LAYER.CAR);mc.layers.enable(LAYER.FAR);
let indoor=false;
export function setIndoor(on){
  if(indoor===on)return;indoor=on;
  camera.layers.enableAll();camera.layers.disable(LAYER.GARAGE);if(on){camera.layers.set(LAYER.GARAGE);camera.layers.enable(LAYER.CAR);}
  for(const c of cubeCam.children){c.layers.set(on?LAYER.GARAGE:LAYER.CITY);if(!on){c.layers.enable(LAYER.GROUND);c.layers.enable(LAYER.FAR);}}
}
export function mirror(X,Y,Z,cityness){
  let h=0,on=!!mir;
  if(indoor){UN.uReflOn.value=0;return false;}
  if(cityness<.02){
    const lake=hypot(X-LAKE.x,Z-LAKE.z)<LAKE.r+260;
    h=lake?LAKE.y:SEA;on=on&&(lake||Z>4300);
  }else{h=Y>DY-1.6?DY:0;on=on&&(UN.uWet.value>.03||Y<DY-1.6&&G.nearWater);}
  if(camera.position.y<h+.02)on=false;
  UN.uReflOn.value=on?1:0;UN.uPlane.value=h;
  if(!on)return false;
  mW.set(camera.position.x,h,camera.position.z);mC.copy(camera.position);mR.extractRotation(camera.matrixWorld);
  mV.subVectors(mW,mC).reflect(mN).negate().add(mW);mL.set(0,0,-1).applyMatrix4(mR).add(mC);mT.subVectors(mW,mL).reflect(mN).negate().add(mW);
  mc.position.copy(mV);mc.up.set(0,1,0).applyMatrix4(mR).reflect(mN);mc.lookAt(mT);mc.near=camera.near;mc.far=camera.far;mc.updateMatrixWorld();mc.projectionMatrix.copy(camera.projectionMatrix);
  UN.uReflM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
  mP.setFromNormalAndCoplanarPoint(mN,mW).applyMatrix4(mc.matrixWorldInverse);mCP.set(mP.normal.x,mP.normal.y,mP.normal.z,mP.constant);
  const e=mc.projectionMatrix.elements;mQ.set((sign(mCP.x)+e[8])/e[0],(sign(mCP.y)+e[9])/e[5],-1,(1+e[10])/e[14]);mCP.multiplyScalar(2/mCP.dot(mQ));e[2]=mCP.x;e[6]=mCP.y;e[10]=mCP.z+1-.002;e[14]=mCP.w;mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
  UN.uRefl.value=null;renderer.setRenderTarget(mir);renderer.clear();renderer.render(scene,mc);UN.uRefl.value=mir.texture;
  return true;
}
let cubeRT=null,cubeCam=null,pm=null,envA=null,face=0,frame=0;
let rearRT=null;
const rc=new THREE.PerspectiveCamera(22,3.2,.3,1400);rc.layers.set(LAYER.CITY);rc.layers.enable(LAYER.GROUND);rc.layers.enable(LAYER.FAR);
export async function precompile(mats){
  const g=new THREE.BufferGeometry();for(const [k,n] of[['position',3],['normal',3],['color',4],['uv',2]])g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(3*n),n));
  const tmp=new THREE.Group();for(const m of mats){const o=new THREE.Mesh(g,m);o.receiveShadow=true;tmp.add(o);}scene.add(tmp);
  const old=[];scene.traverse(o=>{if(o.isMesh||o.isPoints||o.isLine){old.push([o,o.visible,o.frustumCulled,o.layers.mask]);o.visible=true;o.frustumCulled=false;}else if(!o.visible&&!o.isLight){old.push([o,false,o.frustumCulled,o.layers.mask]);o.visible=true;}});
  const mask=camera.layers.mask;camera.layers.enableAll();renderer.setRenderTarget(rt);
  try{await Promise.race([renderer.compileAsync(scene,camera),new Promise(r=>setTimeout(r,9000))]);}catch(e){console.warn(e);}
  renderer.setRenderTarget(rt);renderer.shadowMap.needsUpdate=true;renderer.clear();renderer.render(scene,camera);renderer.setRenderTarget(null);
  camera.layers.mask=mask;for(const [o,v,f] of old){o.visible=v;o.frustumCulled=f;}
  scene.remove(tmp);g.dispose();
}
export function rearView(car){
  if(!rearRT){rearRT=new THREE.WebGLRenderTarget(1024,320,{type:THREE.HalfFloatType,samples:2});rearTex.value=rearRT.texture;}
  if(car.mirM.map!==rearRT.texture){car.mirM.map=rearRT.texture;car.mirM.needsUpdate=true;}
  rc.position.set(0,car.box.H*.86,car.box.zR+.2).applyMatrix4(car.group.matrixWorld);rc.up.set(0,1,0);rc.lookAt(mW.set(0,car.box.H*.80,car.box.zR-9).applyMatrix4(car.group.matrixWorld));rc.updateMatrixWorld();
  const r=UN.uReflOn.value;UN.uReflOn.value=0;renderer.setRenderTarget(rearRT);renderer.clear();renderer.render(scene,rc);UN.uReflOn.value=r;renderer.setRenderTarget(null);
}
export const env={tex:null,onReady:null};
export function buildEnv(){
  cubeRT=new THREE.WebGLCubeRenderTarget(256,{type:HF});cubeCam=new THREE.CubeCamera(.4,1600,cubeRT);cubeCam.coordinateSystem=renderer.coordinateSystem;cubeCam.updateCoordinateSystem();
  for(const c of cubeCam.children){c.layers.set(LAYER.CITY);c.layers.enable(LAYER.GROUND);c.layers.enable(LAYER.FAR);}
  pm=new THREE.PMREMGenerator(renderer);
}
export function envStep(x,y,z,all){
  const q=G.settings.cube;frame++;
  let n=all?6:q>=3?2:q===2?1:q===1?(frame%2?1:0):(frame%20?0:1);
  for(;n>0;n--){
    if(face===0){cubeCam.position.set(x,y,z);cubeCam.updateMatrixWorld(true);}
    const r=UN.uReflOn.value;UN.uReflOn.value=0;
    renderer.setRenderTarget(cubeRT,face);renderer.clear();renderer.render(scene,cubeCam.children[face]);UN.uReflOn.value=r;
    if(++face===6){face=0;renderer.setRenderTarget(null);envA=pm.fromCubemap(cubeRT.texture,envA);env.tex=envA.texture;scene.environment=envA.texture;scene.environmentIntensity=.8;env.onReady?.(envA.texture);env.onReady=null;}
  }
  renderer.setRenderTarget(null);
}
const sp=new THREE.Vector3(),T2=V2();
export function render({blur=0,dofOn=0,focus=6,aperture=0,time=0,target=null,atmos=true,drops=0}={}){
  const s=G.settings;
  renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,camera);
  D.tDepth.value=rt.depthTexture;D.uPI.value.copy(camera.projectionMatrixInverse);D.uNF.value.set(camera.near,camera.far);
  if(AO){
    aoM.uniforms.uRes.value.set(AO.width,AO.height);const f=1/Math.tan(camera.fov*Math.PI/360)*.5;aoM.uniforms.uP.value.set(f/camera.aspect,f);
    pass(aoM,AO);blurM.uniforms.t.value=AO.texture;blurM.uniforms.uD.value.set(1/AO.width,0);pass(blurM,AO2);blurM.uniforms.t.value=AO2.texture;blurM.uniforms.uD.value.set(0,1/AO.height);pass(blurM,AO);
  }
  let g=0;
  if(god&&SK.elev>-1){
    sp.copy(camera.position).addScaledVector(SUN,1000).project(camera);
    const vis=sp.z<1?1:0,ed=max(abs(sp.x),abs(sp.y));
    g=vis*clamp(1.9-ed,0,1)*(1-G.weather.cloud*.8)*min(1,(SK.elev+1)/5);
    if(g>.01){godM.uniforms.uS.value.set(sp.x*.5+.5,sp.y*.5+.5);godM.uniforms.uC.value.copy(UN.uSunC.value).multiplyScalar(.42*(SK.elev<16?1.5:.8));godM.uniforms.uA.value=camera.aspect;pass(godM,god);}
  }
  const a=atmM.uniforms;a.tS.value=rt.texture;a.uAO.value=AO?1:0;a.tA.value=AO?.texture||null;a.uG.value=g;a.tG.value=god?.texture||null;
  a.uCW.value.copy(camera.matrixWorld);a.uCam.value.copy(camera.position);a.uFC.value.copy(scene.fog.color);
  const w=G.weather,fq=s.fogQ&&atmos,night=UN.uNight.value;
  a.uK.value.set(fq?.0009+w.fog*.0055+(1-w.cloud)*(SK.elev>-4&&SK.elev<14?.0016:0)+w.rain*.0012:0,.045,G.fogBase||0,s.fogQ>1?1:0);
  pass(atmM,A);
  let src=A;
  if(dofOn&&dof){dofM.uniforms.tS.value=A.texture;dofM.uniforms.uF.value.set(focus,aperture);dofM.uniforms.uRes.value.set(W,H);pass(dofM,dof);src=dof;}
  const f=finM.uniforms;
  if(mips.length){
    downM.uniforms.t.value=src.texture;downM.uniforms.uT.value.set(1/W,1/H);downM.uniforms.uTh.value=.95;pass(downM,mips[0]);downM.uniforms.uTh.value=0;
    for(let k=1;k<mips.length;k++){downM.uniforms.t.value=mips[k-1].texture;downM.uniforms.uT.value.set(1/mips[k-1].width,1/mips[k-1].height);pass(downM,mips[k]);}
    if(!mips.up)mips.up=mips.slice(0,-1).map(m=>mk(m.width,m.height)),mips.push(...mips.up),mips.n=mips.up.length+1;
    const n=mips.n;let last=mips[n-1];
    for(let k=n-2;k>=0;k--){upM.uniforms.t.value=last.texture;upM.uniforms.t2.value=mips[k].texture;upM.uniforms.uT.value.set(1/last.width,1/last.height);upM.uniforms.uW.value=.82;pass(upM,mips.up[k]);last=mips.up[k];}
    f.tB.value=last.texture;f.uBl.value=.20*s.bloom*(1-.45*(1-night));
  }else{f.tB.value=null;f.uBl.value=0;}
  f.t.value=src.texture;f.uB.value=blur*s.motion;f.uTm.value=time%7;f.uDr.value=drops;f.tD.value=rt.depthTexture;f.uDz.value=camera.near<.06?1-camera.near/1.05:0;f.uA.value=camera.aspect;f.uE.value=SK.exposure*2**grade.exposure;f.uG.value.set(grade.contrast,grade.saturation,grade.temperature,grade.vignette);
  if(ldr){
    pass(finM,ldr);
    if(s.aa==='fxaa'){fxaaM.uniforms.tDiffuse.value=ldr.texture;fxaaM.uniforms.resolution.value.set(1/W,1/H);pass(fxaaM,target);}
    else{copyM.uniforms.t.value=ldr.texture;pass(copyM,target);}
  }else pass(finM,target);
  renderer.setRenderTarget(null);
}
const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
export const gpu={ok:!!ext,ms:0,q:[],cur:null,
  begin(){if(!ext||this.cur||this.q.length>6)return;this.cur=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,this.cur);},
  end(){if(!this.cur)return;gl.endQuery(ext.TIME_ELAPSED_EXT);this.q.push(this.cur);this.cur=null;},
  poll(){while(this.q.length&&gl.getQueryParameter(this.q[0],gl.QUERY_RESULT_AVAILABLE)){const q=this.q.shift();if(!gl.getParameter(ext.GPU_DISJOINT_EXT))this.ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q);}}
};
export const targetSize=()=>[W,H,PW,PH];
