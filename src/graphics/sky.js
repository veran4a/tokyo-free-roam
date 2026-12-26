import * as THREE from 'three';
import {PI,sin,cos,abs,max,min,pow,exp,clamp,lerp,sstep,round} from '../core/math.js';
import {scene,camera,renderer,FOG,UN,LAYER,O} from './gfx.js';
import {G,emit} from '../core/state.js';
import {northOf} from '../world/layout.js';

const C=(r,g,b)=>new THREE.Color(r,g,b);
const KEYS=[
  [-20,C(.006,.011,.040),C(.030,.040,.080),C(.68,.74,1),0,.62],
  [-8,C(.012,.022,.075),C(.080,.075,.150),C(.68,.74,1),0,.66],
  [-3,C(.035,.055,.160),C(.420,.200,.200),C(1,.36,.14),0,.62],
  [1,C(.075,.130,.300),C(.900,.420,.230),C(1,.42,.17),1.2,.62],
  [7,C(.120,.235,.500),C(.920,.660,.440),C(1,.66,.38),4.2,.6],
  [18,C(.110,.265,.600),C(.720,.770,.830),C(1,.86,.68),6.4,.62],
  [60,C(.095,.250,.620),C(.600,.750,.920),C(1,.95,.88),7.6,.66]
];
export const WEATHER={
  after:{label:'Yağmur sonrası',cloud:.34,rain:0,fog:.10,wet:.9,storm:0,wind:.25},
  clear:{label:'Açık',cloud:.10,rain:0,fog:.03,wet:0,storm:0,wind:.2},
  partly:{label:'Parçalı bulutlu',cloud:.45,rain:0,fog:.06,wet:0,storm:0,wind:.35},
  overcast:{label:'Kapalı',cloud:.92,rain:0,fog:.18,wet:0,storm:0,wind:.4},
  light:{label:'Hafif yağmur',cloud:.88,rain:.38,fog:.25,wet:.75,storm:0,wind:.4},
  heavy:{label:'Şiddetli yağmur',cloud:1,rain:.9,fog:.42,wet:1,storm:.15,wind:.65},
  fog:{label:'Sisli',cloud:.7,rain:0,fog:1,wet:.25,storm:0,wind:.12},
  storm:{label:'Fırtına',cloud:1,rain:1,fog:.5,wet:1,storm:1,wind:1}
};
export const TIMES=[['dawn','Şafak',5.3],['morning','Sabah',8],['noon','Öğle',12.5],['afternoon','İkindi',15.6],['sunset','Gün batımı',17.35],['evening','Akşam',18.7],['night','Gece',21.5],['midnight','Gece yarısı',0]];

export const SUN=new THREE.Vector3(),MOON=new THREE.Vector3(-.42,.60,.68).normalize(),LIGHT=new THREE.Vector3();
const U={uTime:UN.uTime,uNoise:UN.uNoise,uSunD:{value:SUN},uM:{value:MOON},uZ:{value:C(0,0,0)},uH:{value:C(0,0,0)},uSC:{value:C(1,1,1)},uCl:{value:.3},uNight:UN.uNight,uFog:{value:FOG},uLine:{value:new THREE.Vector4(1,0,-1,1)},uFlash:{value:0},uSI:{value:1},uDark:{value:0}};
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:U,
vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;gl_Position.z=p.w*.9999995;}',
fragmentShader:`uniform float uTime;uniform sampler2D uNoise;uniform vec3 uSunD;uniform vec3 uM;uniform vec3 uZ;uniform vec3 uH;uniform vec3 uSC;uniform float uCl;uniform float uNight;uniform vec3 uFog;uniform vec4 uLine;uniform float uFlash;uniform float uSI;uniform float uDark;varying vec3 vD;
float h(vec2 p){p=fract(p*vec2(.12334,.45621));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec4 line2(float az,float el,float n,float hh,float s){float x=az*n;float id=floor(x);float f=fract(x);float t=(.25+.75*h(vec2(id,s)))*hh*(h(vec2(id,s+3.))>.12?1.:.3);float m=step(el,t)*step(-.02,el);
vec2 g=vec2(floor(f*9.),floor(el*n*7.));float w=step(.62,h(g+id*3.7+s))*step(.12,fract(f*9.))*step(.25,fract(el*n*7.));vec3 c=mix(vec3(1.,.66,.36),vec3(.6,.8,1.),step(.6,h(vec2(id,s+9.))));float tip=smoothstep(.0035,0.,abs(el-t))*step(.7,h(vec2(id,s+5.)))*step(abs(f-.5),.06);return vec4(uFog*.75+(c*w*.32*step(el,t-.004)+vec3(2.5,.1,.08)*tip)*uNight,max(m,tip*uNight));}
float dens(vec2 p){return texture2D(uNoise,p*.045+uTime*.0004).r*.55+texture2D(uNoise,p*.13-uTime*.0007).g*.30+texture2D(uNoise,p*.41+uTime*.0011).b*.15;}
void main(){vec3 d=normalize(vD);float e=d.y;float ep=max(e,0.);
float mu=dot(d,uSunD);float mm=max(dot(d,uM),0.);
vec3 c=mix(uH,uZ,1.-exp(-ep*4.6));
float sg=max(mu,0.);
c+=uSC*uSI*(pow(sg,6.)*.045+pow(sg,48.)*.10+pow(sg,700.)*1.2)*(1.-uCl*.75);
c+=uSC*uSI*smoothstep(.99986,.99995,mu)*28.*(1.-smoothstep(.5,.95,uCl));
c+=uH*exp(-abs(e)*7.)*.25*(1.+.6*pow(sg,3.));
vec2 sp=vec2(atan(d.x,d.z)*160.,asin(clamp(e,-1.,1.))*160.);vec2 si=floor(sp);float sh=h(si);
vec2 cp=d.xz/(ep+.13);float n=dens(cp);float th=mix(.74,.24,uCl);float cl=smoothstep(th,th+.20,n)*smoothstep(.0,.13,e);
float st=step(.982,sh)*smoothstep(.34,.0,length(fract(sp)-.5))*(.5+.5*sin(uTime*2.+sh*900.));
c+=st*vec3(.8,.88,1.)*.8*smoothstep(.06,.4,e)*(1.-cl)*uNight*(1.-uLine.x*.45);
float md=smoothstep(.99945,.99955,dot(d,uM))*uNight;vec3 mc=vec3(1.,.95,.86)*(1.7+1.4*(texture2D(uNoise,(d.xy-uM.xy)*9.+.3).r-.5));
c=mix(c,mc*1.5,md*(1.-cl*.8));c+=vec3(.42,.46,.7)*(pow(mm,420.)*.55+pow(mm,24.)*.10)*uNight*(1.-uCl*.6);
float n2=dens(cp+normalize(uSunD.xz+1e-4)*.55);float lit=clamp(.55+(n-n2)*3.2,0.,1.);
vec3 cd=mix(uZ*.55+uH*.35,uH*.75+uSC*uSI*.085,lit);cd+=uSC*uSI*pow(sg,14.)*.16*(1.-smoothstep(.0,.35,n-th));
cd=mix(cd,vec3(.115,.085,.175)*(.35+.65*uLine.x)+vec3(.35,.38,.55)*pow(mm,10.)*.4,uNight);cd*=mix(1.,.42,uDark);
c=mix(c,cd,cl*mix(.92,.8,uNight));
c+=vec3(.7,.75,1.)*uFlash*(.25+cl*.9);
float az=atan(d.x,d.z)/6.2831853+.5;
float dir=mix(smoothstep(.1,.8,dot(normalize(d.xz+1e-5),uLine.yz)),1.,uLine.x);
vec4 a=line2(az,e/uLine.w,150.,.12,1.);vec4 b=line2(az+.0031,e/uLine.w,96.,.085,2.);
c=mix(c,mix(uFog,a.rgb,.42),a.a*dir);c=mix(c,mix(uFog,b.rgb,.62),b.a*dir);
c=mix(c,uFog,smoothstep(.02,-.03,e));
gl_FragColor=vec4(c,1.);}`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(10,48,32),skyMat);
sky.frustumCulled=false;sky.renderOrder=5;sky.matrixAutoUpdate=false;sky.layers.enable(LAYER.FAR);
scene.add(sky);

export const sun=new THREE.DirectionalLight(0xffffff,1);
sun.castShadow=true;sun.shadow.bias=-.00022;sun.shadow.normalBias=.035;sun.shadow.radius=2.2;
sun.shadow.camera.layers.set(LAYER.CITY);sun.shadow.camera.layers.enable(LAYER.CAR);sun.shadow.camera.layers.enable(LAYER.GROUND);
sun.shadow.camera.near=1;sun.shadow.camera.far=900;
scene.add(sun,sun.target);
export const hemi=new THREE.HemisphereLight(0x5b66b0,0x3a2430,.75);
scene.add(hemi);
sun.layers.enable(LAYER.GARAGE);hemi.layers.enable(LAYER.GARAGE);
export function setShadow(){
  const s=G.settings,z=s.shadow;
  sun.castShadow=z>0;
  if(z&&sun.shadow.mapSize.x!==z){sun.shadow.mapSize.set(z,z);sun.shadow.map?.dispose();sun.shadow.map=null;}
  const d=s.shadowDist,c=sun.shadow.camera;c.left=c.bottom=-d;c.right=c.top=d;c.updateProjectionMatrix();
}
const vx=new THREE.Vector3(),vy=new THREE.Vector3(),fp=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
export function focusShadow(fx,fy,fz){
  const d=G.settings.shadowDist,t=2*d/max(G.settings.shadow,512);
  vx.crossVectors(UP,LIGHT).normalize();vy.crossVectors(LIGHT,vx);
  fp.set(fx,fy,fz);
  const a=round(fp.dot(vx)/t)*t,b=round(fp.dot(vy)/t)*t,c=fp.dot(LIGHT);
  fp.copy(vx).multiplyScalar(a).addScaledVector(vy,b).addScaledVector(LIGHT,c);
  sun.target.position.copy(fp);sun.position.copy(fp).addScaledVector(LIGHT,420);
  sun.target.updateMatrixWorld();sun.updateMatrixWorld();
}
export function sunDir(h,out){
  const a=(h-6)/12*PI,ca=cos(a),sa=sin(a);
  return out.set(ca*.92,sa*.86-.02,-(.28+.34*max(sa,0))).normalize();
}
const zen=C(0,0,0),hor=C(0,0,0),sc=C(1,1,1),grey=C(0,0,0),cityH=C(.115,.066,.150),tmp=C(0,0,0);
const lum=c=>c.r*.2126+c.g*.7152+c.b*.0722;
export const SK={flash:0,next:8,elev:0,exposure:1,cityness:1};
let autoT=90;
export function pickWeather(k,instant){
  const w=WEATHER[k]||WEATHER.after;G.settings.weather=k;G.wTarget=w;
  if(instant)Object.assign(G.weather,{cloud:w.cloud,rain:w.rain,fog:w.fog,wet:w.wet,storm:w.storm,wind:w.wind});
  emit('weather',k);
}
export function updateSky(dt,X,Z,photo){
  const s=G.settings,w=G.weather,t=G.wTarget||WEATHER.after;
  if(!photo&&s.timeFlow>0)s.hour=(s.hour+dt*s.timeFlow/3600)%24;
  if(!photo&&s.autoWeather){
    autoT-=dt;
    if(autoT<0){autoT=120+Math.random()*140;const l=['clear','partly','partly','overcast','light','heavy','fog','storm','after','clear'];pickWeather(l[Math.random()*l.length|0]);}
  }
  const k=1-exp(-dt/9);
  for(const q of['cloud','fog','storm','wind'])w[q]+=(t[q]-w[q])*k;
  const rt=w.cloud>.6||t.rain<.02?t.rain:0;w.rain+=(rt-w.rain)*k;if(w.rain<.004&&!rt)w.rain=0;
  const wt=max(t.wet,w.rain>.05?min(1,.45+w.rain):0);w.wet+=clamp(wt-w.wet,-dt/70,dt/26*(.3+w.rain));
  sunDir(s.hour,SUN);
  const el=Math.asin(SUN.y)*180/PI;SK.elev=el;
  let a=0;while(a<KEYS.length-2&&el>KEYS[a+1][0])a++;
  const A=KEYS[a],B=KEYS[a+1],q=clamp((el-A[0])/(B[0]-A[0]),0,1);
  zen.copy(A[1]).lerp(B[1],q);hor.copy(A[2]).lerp(B[2],q);sc.copy(A[3]).lerp(B[3],q);
  let si=lerp(A[4],B[4],q);
  const night=sstep(5,-5,el),n=northOf(X,Z),city=sstep(1500,-100,n);
  SK.cityness=city;
  hor.lerp(tmp.copy(cityH).multiplyScalar(1),night*city*.85);
  const cl=sstep(.35,1,w.cloud);
  grey.setScalar(lum(hor)*.62+lum(zen)*.25);grey.b*=1.08;zen.lerp(grey,cl*.86);
  grey.setScalar(lum(hor)*(1-.22*w.storm)*.80);grey.b*=1.05;hor.lerp(grey,cl*.80*(1-night*.55));
  const occ=1-.93*sstep(.42,.95,w.cloud),moon=1.5*sstep(-5,-11,el)*(1-.65*cl);
  LIGHT.copy(moon>0?MOON:SUN);if(LIGHT.y<.075){LIGHT.y=.075;LIGHT.normalize();}
  sun.intensity=moon>0?moon:si*occ;sun.color.copy(moon>0?tmp.setRGB(.68,.74,1):sc);
  if(w.storm>.5){SK.next-=dt;if(SK.next<0){SK.next=5+Math.random()*13;SK.flash=1;emit('thunder',.4+Math.random()*2.6);}}
  SK.flash=max(0,SK.flash-dt*(Math.random()<.25?1:4.5));
  hemi.color.copy(zen).multiplyScalar(1.5).lerp(hor,.45);const m=max(hemi.color.r,hemi.color.g,hemi.color.b,1e-4);hemi.color.multiplyScalar(1/m);
  hemi.groundColor.copy(hor).multiplyScalar(.45/m).lerp(tmp.setRGB(.12,.10,.07),.4);
  hemi.intensity=lerp(1.95,.70,night)*(1+.15*cl)+SK.flash*5;
  U.uZ.value.copy(zen);U.uH.value.copy(hor);U.uSC.value.copy(sc);U.uCl.value=w.cloud;U.uSI.value=si*.35;U.uFlash.value=SK.flash;U.uDark.value=w.storm*.8+w.rain*.25;
  U.uLine.value.set(sstep(700,-200,n),0,-1,clamp(1400/(1400+max(n+400,0)),.12,1));
  FOG.copy(hor).lerp(zen,.18).multiplyScalar(lerp(.92,.86,night));
  scene.fog.density=lerp(lerp(.00020,.00062,city),.0019,night*city)*(1+w.rain*1.7)+w.fog*w.fog*.0052+w.fog*.0004;
  UN.uNight.value=night;UN.uWet.value=w.wet;UN.uRain.value=w.rain;UN.uGlow.value=lerp(.42,1,night);UN.uWind.value=w.wind;
  UN.uSun.value.copy(LIGHT);UN.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity*.3);UN.uSky.value.copy(zen);UN.uHor.value.copy(hor);
  SK.exposure=lerp(1.42,1.08,night)*lerp(1,1.22,cl*(1-night));
  G.sky.night=night;G.sky.elev=el;
  return SK;
}
