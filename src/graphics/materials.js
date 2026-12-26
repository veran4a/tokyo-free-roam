import * as THREE from 'three';
import {UN} from './gfx.js';
import {T} from './textures.js';

export const GL_C=`
uniform float uTime;uniform sampler2D uNoise;uniform float uNight;uniform float uWet;uniform float uRain;uniform float uGlow;uniform float uWind;uniform vec2 uWO;varying vec3 vWP;varying vec3 vWN;
#define WXZ (vWP.xz+uWO)
float h21(vec2 p){p=fract(p*vec2(.12334,.45621));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float cityK(){return uNight*smoothstep(1330.,1090.,vWP.z+uWO.y);}
vec3 neonAmb(vec2 p){float a=sin(p.x*.021)*cos(p.y*.017);float b=sin(p.x*.013+2.)*sin(p.y*.019+1.);return mix(vec3(1.,.26,.52),vec3(.16,.5,1.),smoothstep(-.6,.6,a))*(.65+.35*b)*cityK();}
`;
const GL_ST=(k,h=.07)=>`#include <aomap_fragment>
reflectedLight.indirectDiffuse+=diffuseColor.rgb*(neonAmb(WXZ)*.75+vec3(1.,.7,.42)*.5*cityK())*exp(-max(vWP.y,0.)*${h.toFixed(3)})*${k.toFixed(3)};`;

export function fx(mat,key,f={},pars='',vh='',vb=''){
  mat.customProgramCacheKey=()=>key;
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,UN);
    s.vertexShader='varying vec3 vWP;varying vec3 vWN;uniform float uTime;uniform float uWind;\n'+vh+'\n'+s.vertexShader.replace('#include <project_vertex>',vb+`
{vec4 q=vec4(transformed,1.);
#ifdef USE_INSTANCING
q=instanceMatrix*q;
#endif
vWP=(modelMatrix*q).xyz;vWN=${mat.isMeshBasicMaterial?'vec3(0.,1.,0.)':'normalize(mat3(modelMatrix)*objectNormal)'};}
#include <project_vertex>`);
    let fs=GL_C+pars+'\n'+s.fragmentShader;
    for(const [k,v] of Object.entries(f))fs=fs.replace(k,()=>v);
    s.fragmentShader=fs;
  };
  return mat;
}
const GL_WET=`
uniform sampler2D uRefl;uniform mat4 uReflM;uniform float uPlane;uniform float uReflOn;varying vec3 vRd;
float lampL(vec3 r){float s=0.;float al=mod(r.y,30.);for(int i=0;i<2;i++){float dl=r.x-(i==0?1.:-1.)*(r.z-1.4);for(int k=-1;k<=1;k++){float da=al-15.-30.*float(k);float q=dl*dl+da*da+62.;s+=488./(q*sqrt(q));}}return s;}
float lampH(vec3 r){if(r.z<11.9)return 0.;float s=0.;float al=mod(r.y,36.);for(int i=0;i<2;i++){float dl=r.x-(i==0?2.4:-2.4);for(int k=-1;k<=1;k++){float da=al-16.-36.*float(k);float q=dl*dl+da*da+80.;s+=488./(q*sqrt(q));}}return s;}
vec2 ripple(vec2 p){vec2 o=vec2(0.);for(int k=0;k<2;k++){vec2 g=p*(k==0?3.1:4.7)+float(k)*7.3;vec2 id=floor(g);vec2 f=fract(g)-.5;float h=h21(id+float(k)*3.1);float t=fract(uTime*1.35+h*7.);vec2 c=(vec2(h21(id+1.7),h21(id+9.2))-.5)*.5;vec2 d=f-c;float l=length(d);float w=sin((l-t*.5)*46.)*smoothstep(.06,.0,abs(l-t*.5))*(1.-t);o+=d/(l+.001)*w;}return o;}
vec3 reflTap(vec2 uv,float pud){vec3 c=vec3(0.);float w=0.;float sp=mix(.085,.004,pud);float lod=mix(3.,.5,pud);for(int i=0;i<11;i++){float t=(float(i)-4.)/6.;float ww=exp(-t*t*1.6);c+=min(textureLod(uRefl,uv+vec2(0.,t*sp),lod).rgb,vec3(9.))*ww;w+=ww;}return c/w;}
`;
const pudOf=(a,b,k='')=>`smoothstep(mix(.86,${a},uWet),mix(.95,${b},uWet),PN)*smoothstep(.02,.2,uWet)${k}`;
export const wetFx=(mat,key,{pud=pudOf('.50','.585'),dark=.5,rough=.6,lamp=1,refl=1,pre='',high=0}={})=>fx(mat,key,{
  '#include <roughnessmap_fragment>':`#include <roughnessmap_fragment>
${pre}
float PN=texture2D(uNoise,WXZ*.013).r*.62+texture2D(uNoise,WXZ.yx*.057).g*.38;
float PUD=${pud};
diffuseColor.rgb*=mix(1.,${dark.toFixed(2)},(.45*uWet+.55*PUD));
roughnessFactor=mix(roughnessFactor*mix(1.,${rough.toFixed(2)},uWet),.03,PUD);`,
  '#include <normal_fragment_maps>':`#include <normal_fragment_maps>
normal=normalize(mix(normal,nonPerturbedNormal,PUD*.94));
if(uRain>.01&&vWN.y>.8){float rd=smoothstep(46.,12.,length(vViewPosition));if(rd>0.){vec2 rp=ripple(WXZ)*uRain*rd*(.25+.75*PUD)*.55;normal=normalize(normal+(viewMatrix*vec4(rp.x,0.,rp.y,0.)).xyz);}}`,
  '#include <aomap_fragment>':`#include <aomap_fragment>
reflectedLight.indirectDiffuse+=diffuseColor.rgb*(neonAmb(WXZ)*.32${lamp?`+vec3(1.,.70,.40)*lampL(vRd)*${(1.5*lamp).toFixed(2)}*uNight`:''}${high?'+vec3(1.,.9,.74)*lampH(vRd)*1.5*uNight':''})*.75;`,
  '#include <opaque_fragment>':refl?`if(uReflOn>.5){
float pm=(1.-smoothstep(.12,.4,abs(vWP.y-uPlane)))*smoothstep(.95,.995,normalize(vWN).y);
vec3 V=normalize(cameraPosition-vWP);float nv=clamp(V.y,0.,1.);
float fr=.03+.97*pow(max(1.-nv,0.),4.2);
if(pm>.001){vec4 rc=uReflM*vec4(vWP,1.);vec2 uv=rc.xy/rc.w+(normal-nonPerturbedNormal).xy*mix(.16,.04,PUD);
float rk=fr*mix(.62*uWet,1.,PUD)*pm;
outgoingLight=mix(outgoingLight,outgoingLight*(1.-fr*.6)+reflTap(uv,PUD)*rk*${refl.toFixed(2)},pm);}
}
#include <opaque_fragment>`:'#include <opaque_fragment>'
},GL_WET,'attribute vec3 road;varying vec3 vRd;','vRd=road;');

const GL_FAC=`
vec3 facadeE(vec2 uvm,float mask,float lr,float warm){
vec2 cu=uvm*8.;vec2 id=floor(cu);vec2 f=fract(cu);float fw=max(fwidth(cu.x),fwidth(cu.y));
float ratio=clamp(lr*mix(.35,1.65,h21(vec2(id.y*3.1,floor(id.x/24.)+5.))),0.,.95);
float lit=step(h21(id+.37),ratio);
vec3 wc=mix(vec3(1.,.66,.34),vec3(.66,.84,1.),step(warm,h21(id+7.1)));
wc*=mix(.45,1.25,h21(id+3.3));
vec3 N=normalize(vWN);vec3 TT=normalize(cross(vec3(0.,1.,0.),N));vec3 V=normalize(vWP-cameraPosition);
vec3 d=vec3(dot(V,TT),V.y,max(-dot(V,N),.03));d.xy+=1e-4;
vec2 t=(step(0.,d.xy)-f)/d.xy;float tz=.95/d.z;float tm=min(min(t.x,t.y),tz);vec3 hp=vec3(f,0.)+d*tm;float sh;
if(tm==tz){vec2 g=floor(hp.xy*vec2(5.,6.));sh=.62+.4*step(.5,h21(g+id*1.7))*step(hp.y,.62)-.35*step(hp.y,.3)*step(.45,h21(g.xx+id));}
else if(tm==t.y)sh=d.y>0.?1.1+1.6*step(.35,fract(hp.z*2.6))*step(.3,fract(hp.x*2.)):.28;
else sh=.5+.25*step(.5,fract(hp.z*3.));
sh*=mix(1.15,.62,clamp(hp.z,0.,1.));
sh=mix(sh,.78,smoothstep(.22,.6,fw));
float L=mix(lit,ratio,smoothstep(.45,1.3,fw));
return wc*L*mask*sh*mix(.07,1.,uNight);}
`;
const GL_TERRAIN=`
uniform sampler2D tGrass;uniform sampler2D tGrassN;uniform sampler2D tRock;uniform sampler2D tRockN;varying vec4 vSp;uniform float uHole;uniform vec3 uCam;
`;
export const GL_INST=`attribute vec4 aI;attribute vec2 aS;
`;
const instBegin=(sway)=>`vec3 transformed;{float c=cos(aS.x),s=sin(aS.x);vec3 p=position*aI.w;p.xz=mat2(c,-s,s,c)*p.xz;
${sway?`float k=smoothstep(.5,8.,position.y)*${sway.toFixed(2)};p.x+=sin(uTime*1.3+aI.x*.3+position.y*.6+position.z)*(.04+uWind*.16)*k;p.z+=cos(uTime*1.05+aI.z*.3+position.x*.8)*(.03+uWind*.12)*k;`:''}
transformed=p+aI.xyz;}`;
const instNormal=`vec3 objectNormal;{float c=cos(aS.x),s=sin(aS.x);objectNormal=normal;objectNormal.xz=mat2(c,-s,s,c)*objectNormal.xz;}`;

export const M={};
export const depthMats={};

export function buildMaterials(){
  UN.uNoise.value=T.noise;
  const V2=(a,b)=>new THREE.Vector2(a,b);
  const St=o=>new THREE.MeshStandardMaterial({vertexColors:true,...o});
  M.road=wetFx(St({map:T.asph,normalMap:T.asphN,roughnessMap:T.asphR,normalScale:V2(1.1,1.1),envMapIntensity:.35}),'road');
  M.nroad=wetFx(St({map:T.asph,normalMap:T.asphN,roughnessMap:T.asphR,normalScale:V2(1.1,1.1),envMapIntensity:.6}),'nroad',{lamp:0,refl:0,high:1,dark:.55});
  M.ndirt=wetFx(St({map:T.conc,normalMap:T.concN,roughness:.96,normalScale:V2(1.6,1.6),envMapIntensity:.3}),'ndirt',{lamp:0,refl:0,dark:.45,rough:.8,pre:'{float q=texture2D(uNoise,WXZ*.07).g;float tr=smoothstep(.55,.2,abs(abs(vRd.x)-1.15));diffuseColor.rgb*=mix(.7,1.12,q)*mix(1.,.72,tr);float mid=smoothstep(.5,.15,abs(vRd.x))*smoothstep(.45,.6,q);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.12,.035),mid*.7);}'});
  M.shoulder=wetFx(St({map:T.asph,normalMap:T.asphN,roughness:.95,envMapIntensity:.3}),'shoulder',{lamp:0,refl:0,pre:'diffuseColor.rgb*=2.;'});
  const linePre='{float q=texture2D(uNoise,WXZ*.9).b*.6+texture2D(uNoise,WXZ*.21).r*.4;if(q<.37)discard;diffuseColor.rgb*=.75+.4*q;}';
  const lineO={roughness:.62,envMapIntensity:.3,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4};
  M.line=wetFx(St(lineO),'line',{pre:linePre,dark:.75});
  M.nline=wetFx(St(lineO),'nline',{pre:linePre,dark:.75,lamp:0,refl:0,high:1});
  M.decal=wetFx(St({map:T.decal,transparent:true,depthWrite:false,roughness:.6,envMapIntensity:.3,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6}),'decal',{dark:.8});
  M.walk=wetFx(St({map:T.walk,normalMap:T.walkN,roughness:.72,envMapIntensity:.35}),'walk',{pud:pudOf('.60','.70','*.8'),dark:.62,rough:.75,lamp:1.05,refl:.6});
  M.grass=wetFx(St({map:T.grass,normalMap:T.grassN,roughness:.95,envMapIntensity:.25}),'grass',{pud:pudOf('.70','.78','*.6'),dark:.7,rough:.95,lamp:1.2,refl:.12});
  M.water=wetFx(St({color:0x0a1a20,roughness:.05,envMapIntensity:.6}),'water',{pud:'1.',dark:1,lamp:0,refl:1.15});
  M.conc=fx(St({map:T.conc,normalMap:T.concN,roughness:.82,envMapIntensity:.5}),'conc',{'#include <aomap_fragment>':GL_ST(.5)});
  M.metal=fx(St({roughness:.38,metalness:.7,envMapIntensity:.9}),'metal',{'#include <aomap_fragment>':GL_ST(.5)});
  M.timber=fx(St({map:T.conc,normalMap:T.concN,roughness:.88,envMapIntensity:.35}),'timber',{'#include <aomap_fragment>':GL_ST(.4),'#include <color_fragment>':'#include <color_fragment>\ndiffuseColor.rgb*=1.5;'});
  M.lit=fx(St({roughness:.5,envMapIntensity:.5}),'lit',{'#include <emissivemap_fragment>':'totalEmissiveRadiance=vColor.rgb*(.42+.4*abs(dot(normal,normalize(vec3(.4,.2,.9)))))*mix(.12,1.,uNight);'});
  const fac=(k,lr,warm,e,o)=>{const t=T[k];M[k]=fx(St({map:t.map,normalMap:t.n,roughnessMap:t.m,metalnessMap:t.m,roughness:1,metalness:1,emissiveMap:t.e,emissive:0xffffff,...o}),'fac'+k,{
    '#include <emissivemap_fragment>':`totalEmissiveRadiance=facadeE(vMapUv,texture2D(emissiveMap,vEmissiveMapUv).r,${lr.toFixed(3)},${warm.toFixed(3)})*${e.toFixed(3)};`,
    '#include <aomap_fragment>':GL_ST(.62,.055)},GL_FAC);};
  fac('glass',.4,.42,1.5,{envMapIntensity:1.35});fac('office',.42,.3,1.35,{envMapIntensity:.8});fac('resi',.46,.86,1.15,{envMapIntensity:.7});fac('tile',.55,.7,1.25,{envMapIntensity:.7});
  M.shop=fx(St({map:T.shop,emissiveMap:T.shop,emissive:0xffffff,emissiveIntensity:1.25,roughness:.22,envMapIntensity:.7}),'shop',{'#include <emissivemap_fragment>':'#include <emissivemap_fragment>\ntotalEmissiveRadiance*=mix(.3,1.,uNight);'});
  const Ba=(o,key)=>fx(new THREE.MeshBasicMaterial({vertexColors:true,...o}),key,{'#include <color_fragment>':'#include <color_fragment>\ndiffuseColor.rgb*=uGlow;'});
  M.sign=Ba({map:T.sign},'sign');M.signh=Ba({map:T.signh},'sign');M.bill=Ba({map:T.bill},'sign');M.glow=Ba({},'glow');M.beacon=Ba({},'glow');
  M.sig=fx(new THREE.MeshBasicMaterial({vertexColors:true}),'sig',{'#include <color_fragment>':`{float p=mod(uTime+floor(vColor.b*36.+.5),36.);if(vColor.g>.5)p=mod(p+18.,36.);float st=p<14.?0.:p<16.5?1.:2.;float on=1.-step(.5,abs(st-floor(vColor.r+.5)));vec3 c=vColor.r<.5?vec3(.05,2.6,1.3):vColor.r<1.5?vec3(2.6,1.5,.05):vec3(3.4,.12,.1);diffuseColor.rgb=mix(vec3(.02),c,on);}`});
  M.screen=fx(new THREE.MeshBasicMaterial({map:T.bill,vertexColors:true}),'screen',{'#include <map_fragment>':`
{float sd=floor(vColor.r*64.);float ph=uTime*.17+sd*.37;float a=floor(ph);float fr=fract(ph);vec2 q=vMapUv;
float w=step(q.x+.06*sin(q.y*22.),smoothstep(0.,.1,fr)*1.12);float id=mod((a-1.+w)*5.+sd,16.);
vec2 z=(q-.5)*(1.-.05*sin(uTime*.6+sd))+.5;vec3 c=texture2D(map,(vec2(mod(id,4.),floor(id/4.))+clamp(z,.004,.996))/4.).rgb;
vec2 pc=q*vec2(320.,160.);float fw=fwidth(pc.x);float px=smoothstep(.0,.35,.5-max(abs(fract(pc.x)-.5),abs(fract(pc.y)-.5)));
c*=mix(mix(.35,1.35,px),1.,smoothstep(.25,.8,fw));c*=1.+.25*smoothstep(.02,0.,abs(fract(q.y-uTime*.11)-.5));
diffuseColor.rgb=c*vColor.g*mix(.7,1.,uGlow);}`,'#include <color_fragment>':''});
  M.wood=fx(new THREE.MeshStandardMaterial({color:0x4a332b,roughness:.95,map:T.conc,normalMap:T.concN}),'wood',{'#include <aomap_fragment>':GL_ST(.6)});
  M.leaf=fx(new THREE.MeshStandardMaterial({map:T.blossom,alphaTest:.42,side:THREE.DoubleSide,roughness:.8,envMapIntensity:.5}),'leaf',{
    '#include <emissivemap_fragment>':'totalEmissiveRadiance=diffuseColor.rgb*(vec3(1.,.72,.62)*.34*exp(-max(vWP.y-3.,0.)*.12)+vec3(.05,.03,.07))*cityK();','#include <normal_fragment_begin>':'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'},'','',
    `{vec3 ip=vec3(0.);
#ifdef USE_INSTANCING
ip=instanceMatrix[3].xyz;
#endif
float k=smoothstep(1.5,7.,position.y);transformed.x+=sin(uTime*1.3+ip.x+position.y*.7+position.z)*(.04+uWind*.1)*k;transformed.z+=cos(uTime*1.1+ip.z+position.x*.8)*(.04+uWind*.1)*k;}`);

  const tex={tGrass:{value:T.grass},tGrassN:{value:T.grassN},tRock:{value:T.conc},tRockN:{value:T.concN}};
  const terr=(key,far)=>{
    const m=fx(new THREE.MeshStandardMaterial({roughness:.95,envMapIntensity:.4}),key,{
      '#include <map_fragment>':`${far?'{vec2 q=abs(vWP.xz-uCam.xz);if(max(q.x,q.y)<uHole)discard;}':''}
{vec2 p=WXZ;float n1=texture2D(uNoise,p*.0061).r,n2=texture2D(uNoise,p*.031).g,n3=texture2D(uNoise,p*.0017).b;
vec3 g=texture2D(tGrass,p*.29).rgb*.55+texture2D(tGrass,p*.061).rgb*.75;g*=mix(vec3(1.05,1.,.72),vec3(.8,1.02,.72),n1)*mix(.75,1.30,n3)*1.32;g=mix(vec3(dot(g,vec3(.3,.6,.1))),g,.70);
vec3 lt=mix(vec3(.105,.075,.04),vec3(.055,.07,.03),n2)*mix(.7,1.4,texture2D(tRock,p*.21).r);
vec3 V=abs(vWN);vec3 rk=(texture2D(tRock,vWP.xy*.071).rgb*V.z+texture2D(tRock,vWP.zy*.071).rgb*V.x+texture2D(tRock,p*.071).rgb*V.y)/(V.x+V.y+V.z);rk*=vec3(.42,.40,.37)*mix(.55,1.25,n2);
vec3 sd=vec3(.56,.47,.33)*mix(.8,1.1,texture2D(tRock,p*.5).r);
vec3 mu=vec3(.13,.1,.07);
vec3 c=mix(g,lt,vSp.a*smoothstep(.2,.62,n2*.6+vSp.a*.5));c=mix(c,mu,vSp.g*.8);c=mix(c,sd,vSp.b);float rr=smoothstep(.3,.62,vSp.r+(n2-.5)*.4);c=mix(c,rk,rr);
diffuseColor.rgb=c*mix(1.,.62,uWet);}`,
      '#include <roughnessmap_fragment>':'float roughnessFactor=mix(.96,.62,uWet*(.4+.6*vSp.g));',
      '#include <normal_fragment_maps>':far?'':`{vec2 p=WXZ;vec3 a=texture2D(tGrassN,p*.29).xyz*2.-1.;vec3 b=texture2D(tRockN,p*.11).xyz*2.-1.;vec2 q=mix(a.xy*.8,b.xy*1.5,vSp.r)*smoothstep(120.,20.,length(vViewPosition));normal=normalize(normal+(viewMatrix*vec4(q.x,0.,-q.y,0.)).xyz);}`
    },GL_TERRAIN,'attribute vec4 splat;varying vec4 vSp;','vSp=splat;');
    const prev=m.onBeforeCompile;
    m.uniforms2={uHole:{value:0}};
    m.onBeforeCompile=s=>{prev(s);Object.assign(s.uniforms,tex,m.uniforms2);};
    return m;
  };
  M.terrain=terr('terrain',false);M.terrainFar=terr('terrainFar',true);

  const wave=`vec2 wn(vec2 p,float t,sampler2D s){vec2 a=texture2D(s,p*.045+vec2(t*.013,t*.009)).xy*2.-1.;vec2 b=texture2D(s,p.yx*.017+vec2(-t*.006,t*.011)).xy*2.-1.;vec2 c=texture2D(s,p*.19+vec2(t*.03,-t*.026)).xy*2.-1.;return a*.5+b*.7+c*.28;}`;
  const waterMat=(key,{shore=false,flow='0.',amp=.5,col='vec3(.012,.05,.062)',refl=0,opacity=1})=>{
    const m=fx(new THREE.MeshStandardMaterial({color:0xffffff,roughness:.06,metalness:0,envMapIntensity:1.5,transparent:opacity<1||shore,opacity,depthWrite:!(opacity<1)}),key,{
      '#include <map_fragment>':`vec2 WQ=WXZ+vec2(${flow});float WD=length(vViewPosition);vec2 WNr=wn(WQ,uTime,tWaterN);diffuseColor.rgb=${col};
${shore?`float sh=vSh;float t=uTime*.32;float ed=smoothstep(-34.,-4.,sh+sin(t+WXZ.x*.02)*6.);float fo=smoothstep(.62,.9,texture2D(uNoise,WXZ*.05+vec2(uTime*.01,-uTime*.018)).r*.6+texture2D(uNoise,WXZ*.23).g*.5+(1.-smoothstep(0.,1.,abs(fract(sh*.022+t*.35+texture2D(uNoise,WXZ*.01).r*.7)-.5)*7.))*.42*smoothstep(130.,0.,sh)+(1.-smoothstep(-14.,14.,sh))*.55);
diffuseColor.rgb=mix(vec3(.03,.15,.15),diffuseColor.rgb,smoothstep(-10.,120.,sh));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8),fo*smoothstep(200.,30.,sh));`:'float fo=0.;'}`,
      '#include <roughnessmap_fragment>':'float roughnessFactor=mix(.045,.32,smoothstep(40.,900.,WD));roughnessFactor=mix(roughnessFactor,.9,fo);',
      '#include <normal_fragment_maps>':`{vec2 q=WNr*${amp.toFixed(2)}*(.6+uWind)*mix(1.,.35,smoothstep(60.,1200.,WD));normal=normalize((viewMatrix*vec4(normalize(vec3(-q.x,1.,q.y)),0.)).xyz);}`,
      '#include <opaque_fragment>':refl?`if(uReflOn>.5&&abs(vWP.y-uPlane)<.2){vec4 rc=uReflM*vec4(vWP,1.);vec2 uv=rc.xy/rc.w+WNr*vec2(.03,.05);vec3 V=normalize(cameraPosition-vWP);float fr=.02+.98*pow(1.-clamp(V.y,0.,1.),5.);outgoingLight=mix(outgoingLight,min(textureLod(uRefl,uv,1.5).rgb,vec3(9.)),fr*.72*(1.-fo));}
#include <opaque_fragment>`:'#include <opaque_fragment>'
    },'uniform sampler2D tWaterN;uniform sampler2D uRefl;uniform mat4 uReflM;uniform float uPlane;uniform float uReflOn;'+(shore?'varying float vSh;':'')+wave,shore?'uniform vec2 uWO;varying float vSh;':'',shore?'{vec2 w=(modelMatrix*vec4(transformed,1.)).xz+uWO;float dx=(w.x+650.)/420.;vSh=w.y-(5720.+120.*sin(w.x*.0021+1.)+58.*sin(w.x*.0057+.4)-260.*exp(-dx*dx));transformed.y+=sin(uTime*.55+w.x*.03+w.y*.05)*.12*(.4+uWind);}':'');
    const prev=m.onBeforeCompile;
    m.onBeforeCompile=s=>{prev(s);s.uniforms.tWaterN={value:T.waterN};};
    return m;
  };
  M.ocean=waterMat('ocean',{shore:true,amp:.62,refl:1});
  M.lake=waterMat('lake',{amp:.22,refl:1,col:'vec3(.012,.045,.045)'});
  M.stream=waterMat('stream',{flow:'-uTime*.35,uTime*.9',amp:.6,col:'vec3(.02,.06,.055)',opacity:.88});
  M.paddy=waterMat('paddy',{amp:.1,col:'vec3(.045,.05,.03)'});

  const foliage=(key,map,sway,o={})=>fx(new THREE.MeshStandardMaterial({map,vertexColors:true,alphaTest:.4,side:THREE.DoubleSide,roughness:.82,envMapIntensity:.45,...o}),key,{
    '#include <aomap_fragment>':'#include <aomap_fragment>\nreflectedLight.directDiffuse*=1.15;{float bl=pow(clamp(dot(normalize(vWP-cameraPosition),uSun),0.,1.),3.);reflectedLight.indirectDiffuse+=diffuseColor.rgb*uSunC*bl*.22;}',
    '#include <normal_fragment_begin>':'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'},'uniform vec3 uSun;uniform vec3 uSunC;');
  const inst=(m,sway)=>{
    const prev=m.onBeforeCompile;
    m.onBeforeCompile=s=>{prev(s);s.vertexShader=GL_INST+s.vertexShader.replace('#include <begin_vertex>',instBegin(sway)).replace('#include <beginnormal_vertex>',instNormal).replace('uniform float uTime;','uniform float uTime;');};
    return m;
  };
  M.foliage=inst(foliage('foliage',T.leaves,1),1);
  M.rock=inst(fx(new THREE.MeshStandardMaterial({map:T.conc,normalMap:T.concN,color:0x8a857c,roughness:.94,envMapIntensity:.35,vertexColors:true}),'rock',{'#include <color_fragment>':'#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb*.62,vec3(.06,.085,.03),smoothstep(.55,.95,normalize(vWN).y)*smoothstep(.4,.65,texture2D(uNoise,WXZ*.07).r));'}),0);
  M.tuft=inst(foliage('tuft',T.tuft,0,{alphaTest:.35}),0);
  const tuftPatch=M.tuft.onBeforeCompile;
  M.tuft.onBeforeCompile=s=>{tuftPatch(s);s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>','diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.74);\n#include <alphatest_fragment>');s.vertexShader=s.vertexShader.replace('transformed=p+aI.xyz;}','p*=smoothstep(uFade,uFade*.72,distance((modelMatrix*vec4(aI.xyz,1.)).xz,cameraPosition.xz));p.xz+=vec2(sin(uTime*1.8+aI.x*.6),cos(uTime*1.5+aI.z*.6))*(.05+uWind*.22)*position.y*aI.w;transformed=p+aI.xyz;}').replace('attribute vec4 aI;','uniform float uFade;attribute vec4 aI;');s.uniforms.uFade=M.tuft.fade;};
  M.tuft.fade={value:70};
  const depth=(key,map,sway)=>{const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map,alphaTest:.4,side:THREE.DoubleSide});m.customProgramCacheKey=()=>'d'+key;m.onBeforeCompile=s=>{s.uniforms.uTime=UN.uTime;s.uniforms.uWind=UN.uWind;s.vertexShader='uniform float uTime;uniform float uWind;'+GL_INST+s.vertexShader.replace('#include <begin_vertex>',instBegin(sway));};return m;};
  depthMats.foliage=depth('fol',T.leaves,1);depthMats.rock=depth('rock',null,0);
  depthMats.leaf=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:T.blossom,alphaTest:.42,side:THREE.DoubleSide});
}
export function buildImpostorMaterial(atlas,cells){
  const m=fx(new THREE.MeshStandardMaterial({map:atlas,alphaTest:.35,roughness:.9,envMapIntensity:.4}),'impostor',{
    '#include <aomap_fragment>':'#include <aomap_fragment>\nreflectedLight.directDiffuse*=1.1;'});
  const prev=m.onBeforeCompile;
  m.onBeforeCompile=s=>{prev(s);s.vertexShader=GL_INST+s.vertexShader
    .replace('#include <uv_vertex>',`#include <uv_vertex>\nvMapUv=vec2((aS.y+clamp(uv.x,.01,.99))/${cells.toFixed(1)},uv.y);`)
    .replace('#include <beginnormal_vertex>','vec3 objectNormal;{vec3 w=(modelMatrix*vec4(aI.xyz,1.)).xyz;vec2 d=normalize(cameraPosition.xz-w.xz+1e-4);objectNormal=normalize(vec3(d.x*.6+d.y*(uv.x-.5)*1.5,.75,d.y*.6-d.x*(uv.x-.5)*1.5));}')
    .replace('#include <begin_vertex>','vec3 transformed;{vec3 w=(modelMatrix*vec4(aI.xyz,1.)).xyz;vec2 d=normalize(cameraPosition.xz-w.xz+1e-4);transformed=aI.xyz+vec3(d.y*position.x,position.y,-d.x*position.x)*aI.w;}');};
  return m;
}
