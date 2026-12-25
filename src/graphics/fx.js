import * as THREE from 'three';
import {T} from './textures.js';
import {scene,UN,LAYER,O} from './gfx.js';
import {G,on} from '../core/state.js';
import {sin,cos,max,min,sqrt,exp,lerp,abs,hypot} from '../core/math.js';

const DYN=THREE.DynamicDrawUsage;
class Puffs{
  constructor(n,tex,add){
    this.n=n;this.k=0;this.live=0;this.d=new Float32Array(n*14);this.p=new Float32Array(n*3);this.a=new Float32Array(n*3);this.c=new Float32Array(n*3);
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(this.p,3).setUsage(DYN));g.setAttribute('aD',new THREE.BufferAttribute(this.a,3).setUsage(DYN));g.setAttribute('aC',new THREE.BufferAttribute(this.c,3).setUsage(DYN));
    this.u={uT:{value:tex},uH:{value:600}};
    this.m=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:add?THREE.AdditiveBlending:THREE.NormalBlending,uniforms:this.u,vertexShader:'attribute vec3 aD;attribute vec3 aC;varying vec3 vC;varying vec2 vA;uniform float uH;void main(){vC=aC;vA=aD.yz;vec4 e=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*e;gl_PointSize=aD.y<=0.?0.:min(aD.x*uH/max(-e.z,.1),1000.);vA.x*=smoothstep(.4,2.2,-e.z);if(aD.y<=0.)gl_Position=vec4(2.,2.,2.,1.);}',fragmentShader:'uniform sampler2D uT;varying vec3 vC;varying vec2 vA;void main(){vec2 q=gl_PointCoord-.5;float c=cos(vA.y),s=sin(vA.y);q=mat2(c,-s,s,c)*q+.5;vec4 t=texture2D(uT,q);gl_FragColor=vec4(vC*(.55+.45*t.r),t.a*vA.x);if(gl_FragColor.a<.002)discard;}'}));
    this.m.frustumCulled=false;this.m.layers.set(LAYER.GROUND);this.m.renderOrder=add?8:7;this.m.visible=false;scene.add(this.m);
  }
  emit(x,y,z,vx,vy,vz,life,s0,s1,al,r,g,b,grav=0,floor=-1e9){
    const k=this.k,o=k*14,d=this.d;d[o]=x;d[o+1]=y;d[o+2]=z;d[o+3]=vx;d[o+4]=vy;d[o+5]=vz;d[o+6]=life;d[o+7]=life;d[o+8]=s0;d[o+9]=s1;d[o+10]=al;d[o+11]=grav;d[o+12]=Math.random()*6.3;d[o+13]=floor;
    this.c[k*3]=r;this.c[k*3+1]=g;this.c[k*3+2]=b;this.k=(k+1)%this.n;this.live=max(this.live,life);this.dirty=true;
  }
  tick(dt){
    if(this.live<=0){this.m.visible=false;return;}
    this.live-=dt;this.m.visible=true;const d=this.d,f=exp(-dt*1.5);
    for(let i=0,o=0;i<this.n;i++,o+=14){
      if(d[o+6]<=0){this.a[i*3+1]=0;continue;}
      d[o+6]-=dt;const t=1-max(d[o+6],0)/d[o+7];d[o+3]*=f;d[o+5]*=f;d[o+4]=d[o+4]*f-d[o+11]*dt;d[o]+=d[o+3]*dt;d[o+1]+=d[o+4]*dt;d[o+2]+=d[o+5]*dt;
      if(d[o+1]<d[o+13]+.03){d[o+1]=d[o+13]+.03;d[o+4]=abs(d[o+4])*.35;}
      d[o+12]+=(i%7-3)*.2*dt;
      this.p[i*3]=d[o];this.p[i*3+1]=d[o+1];this.p[i*3+2]=d[o+2];this.a[i*3]=lerp(d[o+8],d[o+9],sqrt(t));this.a[i*3+1]=d[o+10]*min(1,t*12)*(1-t)*(1-t);this.a[i*3+2]=d[o+12];
    }
    const A=this.m.geometry.attributes;A.position.needsUpdate=A.aD.needsUpdate=true;if(this.dirty){A.aC.needsUpdate=true;this.dirty=false;}
  }
  shift(dx,dz){const d=this.d;for(let o=0;o<d.length;o+=14){d[o]-=dx;d[o+2]-=dz;}}
}
export let smoke,fire;
let skid,petals,rain,flakes;
export function buildFx(){
  smoke=new Puffs(2000,T.puff,false);fire=new Puffs(900,T.dot,true);
  const N=5200,g=new THREE.BufferGeometry(),I=new Uint32Array(N*6);
  for(let k=0;k<N;k++)I.set([k*4,k*4+1,k*4+2,k*4,k*4+2,k*4+3],k*6);
  skid={N,k:0,lo:1e9,hi:-1,p:new THREE.BufferAttribute(new Float32Array(N*12),3).setUsage(DYN),a:new THREE.BufferAttribute(new Float32Array(N*8),2).setUsage(DYN)};
  g.setAttribute('position',skid.p);g.setAttribute('aA',skid.a);g.setIndex(new THREE.BufferAttribute(I,1));
  skid.m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-9,side:THREE.DoubleSide,vertexShader:'attribute vec2 aA;varying vec2 vA;void main(){vA=aA;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vA;void main(){gl_FragColor=vec4(mix(vec3(.004,.004,.006),vec3(.07,.05,.03),step(1.5,vA.y)),vA.x);}'}));
  skid.m.frustumCulled=false;skid.m.layers.set(LAYER.GROUND);skid.m.renderOrder=2;scene.add(skid.m);
  const inst=(P,geo,vs,fs,u,o={})=>{const ig=new THREE.InstancedBufferGeometry();if(geo.index)ig.setIndex(geo.index);ig.setAttribute('position',geo.attributes.position);const R=new Float32Array(P*4);for(let k=0;k<P*4;k++)R[k]=Math.random();ig.setAttribute('aR',new THREE.InstancedBufferAttribute(R,4));ig.instanceCount=P;const m=new THREE.Mesh(ig,new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:u,vertexShader:vs,fragmentShader:fs,...o}));m.frustumCulled=false;m.layers.set(LAYER.GROUND);m.visible=false;scene.add(m);return m;};
  const s=new THREE.Shape();s.moveTo(0,-.5);s.bezierCurveTo(.5,-.3,.45,.3,.08,.5);s.lineTo(0,.38);s.lineTo(-.08,.5);s.bezierCurveTo(-.45,.3,-.5,-.3,0,-.5);
  petals=inst(3600,new THREE.ShapeGeometry(s,5),`attribute vec4 aR;uniform float uTime;uniform vec3 uC;uniform float uD;uniform float uWind;varying float vS;void main(){vec3 B=vec3(60.,16.,60.);vec3 q=aR.xyz*B+vec3(uTime*(.6+uWind*2.)+sin(uTime*.7+aR.w*40.)*1.1,-uTime*(.7+aR.w*.7),uTime*(.3+uWind)+cos(uTime*.8+aR.x*40.)*1.1);vec3 o=uC-B*vec3(.5,.25,.5);q=mod(q-o,B)+o;float f=uTime*(1.4+aR.w*2.6)+aR.x*40.;float c=cos(f),s=sin(f),c2=cos(f*.7+aR.y*9.),s2=sin(f*.7+aR.y*9.);vec3 p=position*(.055+.05*aR.z)*step(aR.w,uD);p=vec3(p.x,p.y*c,p.y*s+.018*sin(position.x*3.));p=vec3(p.x*c2+p.z*s2,p.y,-p.x*s2+p.z*c2);vS=.55+.45*abs(c*c2);gl_Position=projectionMatrix*viewMatrix*vec4(q+p,1.);}`,
  'varying float vS;uniform vec3 uK;void main(){gl_FragColor=vec4(uK*vS,1.);}',{uTime:UN.uTime,uWind:UN.uWind,uC:{value:new THREE.Vector3()},uD:{value:0},uK:{value:new THREE.Color(.5,.25,.34)}});
  const q=new THREE.PlaneGeometry(1,1);
  rain=inst(9000,q,`attribute vec4 aR;uniform float uTime;uniform vec3 uC;uniform vec3 uV;uniform float uD;uniform float uWind;uniform float uCov;varying vec2 vU;varying float vA;void main(){vec3 B=vec3(44.,22.,44.);float sp=15.+aR.w*5.;vec3 vel=vec3(uWind*5.,-sp,uWind*2.5);vec3 q=aR.xyz*B+vel*uTime;vec3 o=uC-B*vec3(.5,.35,.5);q=mod(q-o,B)+o;vec3 rel=vel-uV;vec3 d=normalize(rel);vec3 e=normalize(cross(d,cameraPosition-q));float L=.030*length(rel);float D=distance(q.xz,cameraPosition.xz);float ok=step(aR.w,uD)*step(uCov,D);vec3 p=q+d*position.y*L+e*position.x*(.006+D*.0007);vU=position.xy;vA=ok*smoothstep(.6,2.5,D)*smoothstep(24.,10.,D);gl_Position=ok>.5?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);}`,
  'varying vec2 vU;varying float vA;uniform vec3 uK;void main(){float a=(1.-abs(vU.x)*2.)*(1.-abs(vU.y)*2.);gl_FragColor=vec4(uK,a*vA*.34);}',{uTime:UN.uTime,uWind:UN.uWind,uC:{value:new THREE.Vector3()},uV:{value:new THREE.Vector3()},uD:{value:0},uCov:{value:0},uK:{value:new THREE.Color(.5,.55,.65)}},{transparent:true,depthWrite:false});
  rain.renderOrder=9;
}
const uvw=new THREE.Vector3();
export function addSkid(w,x,y,z,sx,sz,a,mud,nx,ny,nz){
  const L=w.sk;
  if(!L){w.sk={x,y,z,sx,sz,a};return;}
  const dx=x-L.x,dz=z-L.z;if(dx*dx+dz*dz<.05)return;
  if(dx*dx+dz*dz>9){w.sk={x,y,z,sx,sz,a};return;}
  const k=skid.k,p=skid.p.array,q=skid.a.array,o=k*12,m=mud?2:0;
  p[o]=L.x-L.sx;p[o+1]=L.y;p[o+2]=L.z-L.sz;p[o+3]=L.x+L.sx;p[o+4]=L.y;p[o+5]=L.z+L.sz;p[o+6]=x+sx;p[o+7]=y;p[o+8]=z+sz;p[o+9]=x-sx;p[o+10]=y;p[o+11]=z-sz;
  q[k*8]=q[k*8+2]=L.a;q[k*8+4]=q[k*8+6]=a;q[k*8+1]=q[k*8+3]=q[k*8+5]=q[k*8+7]=m;
  skid.lo=min(skid.lo,k);skid.hi=max(skid.hi,k);skid.k=(k+1)%skid.N;
  L.x=x;L.y=y;L.z=z;L.sx=sx;L.sz=sz;L.a=a;
}
export function sparks(x,y,z,vx,vy,vz,n,floor){
  n=n*G.settings.particles|0;
  for(let k=0;k<n;k++)fire.emit(x,y,z,vx*.6+(Math.random()-.5)*7,vy+Math.random()*4.5,vz*.6+(Math.random()-.5)*7,.25+Math.random()*.55,.035,.012,1,5,2.4,.6,13,floor);
}
export function dust(x,y,z,vx,vz,n,s,r,g,b,al=.35){
  n=n*G.settings.particles;for(let k=0;k<n;k++)smoke.emit(x+(Math.random()-.5)*s*.4,y,z+(Math.random()-.5)*s*.4,vx+(Math.random()-.5)*2,.5+Math.random(),vz+(Math.random()-.5)*2,.7+Math.random()*.7,s*.4,s*1.7,al,r,g,b);
}
export function updateFx(dt,cam,h,vel,petalK,covered,light){
  smoke.u.uH.value=fire.u.uH.value=h/(2*Math.tan(cam.fov*Math.PI/360));
  smoke.tick(dt);fire.tick(dt);
  if(skid.hi>=0){for(const [a,n] of[[skid.p,12],[skid.a,8]]){a.clearUpdateRanges();a.addUpdateRange(skid.lo*n,(skid.hi-skid.lo+1)*n);a.needsUpdate=true;}skid.lo=1e9;skid.hi=-1;}
  skid.m.visible=!!G.settings.skid;
  petals.visible=petalK>.01;petals.material.uniforms.uD.value=min(1,petalK*G.settings.particles);petals.material.uniforms.uC.value.copy(cam.position);
  const r=G.weather.rain*G.settings.rain;rain.visible=r>.01;
  if(rain.visible){const u=rain.material.uniforms;u.uD.value=min(1,r);u.uC.value.copy(cam.position);u.uV.value.copy(vel).multiplyScalar(.55);u.uCov.value+=((covered?26:0)-u.uCov.value)*min(1,dt*6);u.uK.value.copy(light).multiplyScalar(1.1).addScalar(.05);}
  petals.material.uniforms.uK.value.setRGB(.5,.25,.34).multiplyScalar(.35+light.g*1.1);
}
on('rebase',(dx,dz)=>{
  if(!smoke)return;
  smoke.shift(dx,dz);fire.shift(dx,dz);
  const p=skid.p.array;for(let k=0;k<p.length;k+=3){p[k]-=dx;p[k+2]-=dz;}skid.p.clearUpdateRanges();skid.p.needsUpdate=true;
  emitReset();
});
let emitReset=()=>{};
export const onSkidReset=f=>{emitReset=f;};
