import * as THREE from 'three';
import {fx} from '../graphics/materials.js';
import {T,canvasTexture} from '../graphics/textures.js';
import {UN} from '../graphics/gfx.js';

const V=()=>new THREE.Vector3();
export function paintUniforms(){
  return{
    uCa:{value:new THREE.Color(1,0,0)},uCb:{value:new THREE.Color(1,1,1)},uCv:{value:new THREE.Color(1,1,1)},uFin:{value:0},uVin:{value:0},uDec:{value:0},uDecT:{value:null},uDecR:{value:new THREE.Vector4(.1,.55,.36,.36)},
    uSpan:{value:new THREE.Vector4(2.3,-2.3,.2,1.1)},uDirt:{value:0},uMud:{value:0},uScr:{value:0},uDent:{value:Array.from({length:8},()=>new THREE.Vector4(0,0,0,0))},uHoodC:{value:0},uRoofC:{value:0},uCarb:{value:null},uBlack:{value:.22}
  };
}
const GL_PAINT=`
uniform vec3 uCa;uniform vec3 uCb;uniform vec3 uCv;uniform float uFin;uniform float uVin;uniform float uDec;uniform sampler2D uDecT;uniform vec4 uDecR;uniform vec4 uSpan;uniform float uDirt;uniform float uMud;uniform float uScr;uniform float uHoodC;uniform float uRoofC;uniform sampler2D uCarb;uniform float uBlack;uniform vec4 uDent[8];
float isF(float a){return step(abs(uFin-a),.25);}
float stp(float a,float b){return smoothstep(b+.0016,b-.0016,a);}
vec4 vinyl(vec3 p){float ax=abs(p.x);float t=clamp((p.y-uSpan.z)/(uSpan.w-uSpan.z),0.,1.);float u=clamp((p.z-uSpan.y)/(uSpan.x-uSpan.y),0.,1.);float m=0.;vec3 c=uCv;
if(uVin<.5)m=0.;
else if(uVin<1.5)m=stp(abs(ax-.17),.105)*step(.42,p.y);
else if(uVin<2.5){m=stp(abs(p.x-.30),.15)*step(.42,p.y);m=max(m,stp(abs(p.x-.10),.018)*step(.42,p.y));}
else if(uVin<3.5){float y=mix(.30,.40,u);m=stp(abs(p.y-y),.045)*step(.55,ax);m=max(m,stp(abs(p.y-y-.075),.009)*step(.55,ax));}
else if(uVin<4.5)m=stp(p.y,mix(.52,.46,u));
else if(uVin<5.5)m=smoothstep(-.0016,.0016,p.y-mix(.80,.70,u));
else if(uVin<6.5){m=smoothstep(.95,.05,u+(texture2D(uNoise,p.zy*.9).b-.5)*.10);c=uCb;}
else if(uVin<7.5){vec2 q=vec2(p.z*1.9+ax*.7,p.y*2.6);float a=floor(q.x+q.y),b=floor(q.x-q.y);float h=h21(vec2(a,b));m=step(.55,h)*step(u,.62+.3*h);c=mix(uCv,uCb,step(.8,h));}
else if(uVin<8.5){float n=texture2D(uNoise,vec2(p.z*.34+p.x*.12,p.y*.42+p.x*.31)).r;m=1.;c=n<.42?uCa*.35:n<.52?uCv*.55:n<.6?uCb*.8:uCa;}
else if(uVin<9.5){float w=.46+.09*sin(p.z*3.1)+.05*sin(p.z*7.3+1.);m=stp(p.y,w)*step(p.z,1.7);m*=1.-stp(abs(p.y-w+.035),.008);}
else{vec2 q=vec2(p.z,p.y*step(.5,ax)+(1.-step(.5,ax))*p.x)*2.6;vec2 id=floor(q);vec2 f=fract(q)-.5;f+=(vec2(h21(id),h21(id+4.))-.5)*.5;float a=atan(f.y,f.x)+h21(id+2.)*6.;float r=.17+.07*abs(cos(a*2.5));m=step(.45,h21(id+9.))*stp(length(f),r)*step(u,.75);c=mix(uCv,uCb,smoothstep(.0,.2,length(f)));}
return vec4(c,m);}
`;
const TOP=(cut,low)=>`${cut?`float sm=seams(vO);float ln=min(smoothstep(.0018,.0042,sm),smoothstep(.002,.007,cb));`:'float ln=1.;'}
vec3 PC=uCa;vec4 vn=vinyl(vO);
float vdf=abs(dot(normalize(vNormal),normalize(vViewPosition)));
PC=mix(PC,mix(uCb,uCa,smoothstep(.25,.95,vdf)),isF(4.)*.65);
if(uFin>4.5&&uFin<5.5){float h=vdf*1.4+vO.z*.10;PC=mix(uCa,uCb,.5+.5*sin(h*5.2));}
PC=mix(PC,vn.rgb,vn.a);
if(uDec>.5&&abs(vO.x)>.6){vec2 q=(vO.zy-uDecR.xy)/uDecR.zw;q.x*=-sign(vO.x);if(abs(q.x)<.5&&abs(q.y)<.5){vec4 t=texture2D(uDecT,q+.5);PC=mix(PC,t.rgb,t.a);}}
float CF=isF(6.);
${cut?`CF=max(CF,uHoodC*step(.55,vO.y)*step(1.,vO.z)*(1.-step(HOODX,abs(vO.x))));`:'CF=max(CF,uRoofC);'}
if(CF>.5)PC=texture2D(uCarb,vec2(vO.z,vO.x*.8+vO.y)*2.2).rgb*mix(vec3(1.),uCa*2.2+.25,.0);
diffuseColor.rgb=PC*mix(.02,1.,ln);
${low?'float fr=smoothstep(.0015,-.0015,vO.y-uBlack);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.008,.008,.010)*ln,fr);':'float fr=0.;'}
float ns=texture2D(uNoise,vec2(vO.z*.8+vO.x*.3,vO.y*1.1)).r;float ns2=texture2D(uNoise,vec2(vO.z*4.,vO.y*3.+vO.x*2.)).g;
float DR=clamp(uDirt*(smoothstep(.95,.15,vO.y)*1.1+.25)*smoothstep(.25,.7,ns+uDirt*.35),0.,1.);float MD=clamp(uMud*smoothstep(.75,.12,vO.y)*smoothstep(.45,.62,ns2*.6+ns*.4+uMud*.18),0.,1.);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.17,.13),DR*.72);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.055,.03),MD);
float SC=0.;for(int i=0;i<8;i++){vec4 d=uDent[i];if(d.w>0.){float q=length(vO-d.xyz);SC=max(SC,d.w*smoothstep(.55,.05,q));}}
float sl=smoothstep(.62,.70,texture2D(uNoise,vec2(vO.z*.35,vO.y*9.+vO.x*7.)).b+SC*.12)*smoothstep(.02,.3,SC);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42),sl*.7);
float RO=max(max(DR,MD),sl);if(!gl_FrontFacing){diffuseColor.rgb=vec3(.018);RO=1.;}
`;
const FIN=`float MR=uFin<.5?.34:uFin<1.5?.42:uFin<2.5?.62:uFin<3.5?.40:uFin<4.5?.34:uFin<5.5?.26:uFin<6.5?.40:.05;roughnessFactor=mix(MR,.85,max(RO,fr*.6));`;
const MET=`float metalnessFactor=uFin<.5?.55:uFin<1.5?.0:uFin<2.5?.12:uFin<3.5?.55:uFin<4.5?.35:uFin<5.5?.75:uFin<6.5?.3:1.;metalnessFactor=mix(metalnessFactor,.0,max(RO,vn.a*.5));`;
const DENTV=`for(int i=0;i<8;i++){vec4 d=uDent[i];if(d.w>0.){float q=distance(transformed,d.xyz);transformed+=normalize(vec3(-d.x*1.2,(.5-d.y)*.4,-d.z*.6))*d.w*.075*smoothstep(.62,.0,q);}}`;
const CC=`#include <lights_physical_fragment>
float ccK=uFin>1.5&&uFin<2.5?0.:uFin>2.5&&uFin<3.5?.25:1.;material.clearcoat*=ln*ccK*(1.-RO);
if(uRain>.01){vec2 g=vec2(vO.z,vO.x+vO.y)*58.;vec2 id=floor(g);vec2 f=fract(g)-.5;float h=h21(id);f+=(vec2(h,h21(id+3.))-.5)*.5;float r=length(f);float on=step(1.-uRain*.55,h21(id+7.))*smoothstep(8.,2.,length(vViewPosition));vec3 dn=vec3(f,0.)*smoothstep(.24,.12,r)*on*2.6;material.roughness=mix(material.roughness,.02,smoothstep(.22,.16,r)*on);
#ifdef USE_CLEARCOAT
clearcoatNormal=normalize(clearcoatNormal+dn);
#endif
}`;
export function paintMaterial(U,{key,cut='',low=false,hoodX='.62',offset=''}){
  const m=new THREE.MeshPhysicalMaterial({color:0xffffff,metalness:.5,roughness:.34,clearcoat:1,clearcoatRoughness:.025,normalMap:T.flake,normalScale:new THREE.Vector2(.13,.13),envMapIntensity:1.25,side:THREE.DoubleSide});
  const f={
    '#include <color_fragment>':TOP(!!cut,low).replace('HOODX',hoodX),
    '#include <roughnessmap_fragment>':'float roughnessFactor=roughness;'+FIN,
    '#include <metalnessmap_fragment>':MET,
    '#include <lights_physical_fragment>':CC
  };
  if(cut)f['#include <clipping_planes_fragment>']='float cb=min(cutBase(vO),min(cutHead(vO),min(cutTail(vO),cutVent(vO))));if(cb<0.)discard;';
  fx(m,'paint-'+key,f,(cut||'varying vec3 vO;')+GL_PAINT,'varying vec3 vO;uniform vec4 uDent[8];',`vO=position${offset};`+DENTV);
  const prev=m.onBeforeCompile;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);prev(s);};
  return m;
}
export const dentVertex=(m,U,key)=>{
  const prev=m.onBeforeCompile,pk=m.customProgramCacheKey;
  m.customProgramCacheKey=()=>'dent'+key;
  m.onBeforeCompile=s=>{prev?.(s);s.uniforms.uDent=U.uDent;s.vertexShader='uniform vec4 uDent[8];\n'+s.vertexShader.replace('#include <project_vertex>',DENTV+'\n#include <project_vertex>');};
  return m;
};
export function decalCanvas(kind,number,accent){
  const c=document.createElement('canvas');c.width=c.height=512;
  const x=c.getContext('2d');x.textAlign='center';x.textBaseline='middle';
  if(kind===1){x.fillStyle='#f4f4f4';x.beginPath();x.arc(256,256,236,0,7);x.fill();x.fillStyle='#101014';x.font='700 '+(number.length>2?230:320)+'px Bahnschrift,Arial';x.fillText(number,256,276);}
  if(kind===2){x.fillStyle=accent;x.fillRect(46,46,420,420);x.fillStyle='#fff';x.font='700 190px "Yu Gothic","MS Gothic",serif';x.fillText('東',256,160);x.fillText('京',256,356);}
  if(kind===3){x.strokeStyle='#fff';x.lineWidth=22;x.beginPath();x.arc(256,230,150,PI0*.85,PI0*2.15);x.stroke();x.lineWidth=16;x.beginPath();x.moveTo(256,230);x.lineTo(350,130);x.stroke();x.fillStyle='#fff';x.font='700 92px Bahnschrift,Arial';x.fillText('TOKYO',256,380);x.font='600 44px Bahnschrift,Arial';x.fillText('GARAJ',256,450);}
  return c;
}
const PI0=Math.PI;
export function applyPaint(U,b,sh,parts){
  U.uCa.value.set(b.color);U.uCb.value.set(b.color2);U.uCv.value.set(b.vinylColor);U.uFin.value=b.finish;U.uVin.value=b.vinyl;U.uDec.value=b.decal;
  U.uCarb.value=T.carbon;U.uHoodC.value=parts.hood===1||parts.hood===3?1:0;U.uRoofC.value=parts.roof===1?1:0;
  const k=b.decal+'|'+b.number+'|'+b.accent;
  if(b.decal&&U.k!==k){U.uDecT.value?.dispose();U.uDecT.value=canvasTexture(decalCanvas(b.decal,b.number||'7',b.accent));U.k=k;}
  if(!U.uDecT.value)U.uDecT.value=T.carbon;
}
