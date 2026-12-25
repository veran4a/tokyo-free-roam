import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PI,TAU,sin,cos,hypot,max,min,RNG,lerp} from '../core/math.js';
import {renderer,scene,LAYER,O} from '../graphics/gfx.js';
import {T} from '../graphics/textures.js';
import {M,depthMats,buildImpostorMaterial} from '../graphics/materials.js';
import {world} from './ground.js';

const SIZE=[17,11,10.5,11,2.4,2.4,9,1];
const CELLS=7;
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
class Leaf{
  constructor(){this.P=[];this.N=[];this.U=[];this.C=[];this.I=[];}
  card(p,right,up,w,h,cell,col,n,anchor=0){
    const u=(cell%4)/4,v=cell<4?.5:0,k=this.P.length/3,e=.004;
    for(const [x,y] of[[-.5,0],[.5,0],[.5,1],[-.5,1]]){
      this.P.push(p.x+right.x*x*w+up.x*(y-anchor)*h,p.y+right.y*x*w+up.y*(y-anchor)*h,p.z+right.z*x*w+up.z*(y-anchor)*h);
      this.N.push(n.x,n.y,n.z);this.U.push(u+lerp(e,.25-e,x+.5),v+lerp(e,.5-e,y));this.C.push(col[0],col[1],col[2]);
    }
    this.I.push(k,k+1,k+2,k,k+2,k+3);
  }
  trunk(pts,r0,r1,cell,seg=7){
    const u0=(cell%4)/4+.01,v0=.01,n=pts.length;
    for(let q=0;q<n-1;q++){
      const a=pts[q],b=pts[q+1],ra=lerp(r0,r1,q/(n-1)),rb=lerp(r0,r1,(q+1)/(n-1)),k=this.P.length/3;
      for(let i=0;i<=seg;i++){
        const t=i/seg*TAU,x=sin(t),z=cos(t);
        this.P.push(a.x+x*ra,a.y,a.z+z*ra,b.x+x*rb,b.y,b.z+z*rb);this.N.push(x,0,z,x,0,z);
        this.U.push(u0+i/seg*.23,v0,u0+i/seg*.23,v0+.47);this.C.push(.8,.8,.8,.8,.8,.8);
      }
      for(let i=0;i<seg;i++){const o=k+i*2;this.I.push(o,o+2,o+3,o,o+3,o+1);}
    }
  }
  build(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.N,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.C,3));g.setIndex(this.I);
    return g;
  }
}
const UP=V(0,1,0);
function sugi(){
  const l=new Leaf(),r=RNG(.21);
  l.trunk([V(0,-.3,0),V(.05,7,.04),V(0,15.4,0)],.34,.05,4);
  for(let k=0;k<24;k++){
    const t=k/23,y=lerp(2.8,14.9,t),R=lerp(2.9,.5,t**.9)*r.r(.86,1.08),n=k>19?4:6,o=r()*6;
    for(let q=0;q<n;q++){
      const a=o+q/n*TAU+r.r(-.25,.25),d=V(sin(a),0,cos(a)),up=V(d.x*.85,-.42+t*.75+r.r(-.1,.1),d.z*.85).normalize(),right=V(d.z,r.r(-.35,.35),-d.x).normalize(),s=lerp(.62,1.12,t)*r.r(.82,1.12);
      l.card(V(0,y,0),right,up,R*1.45,R*1.2,0,[s,s,s],V(d.x*.7,.62,d.z*.7).normalize());
    }
  }
  l.card(V(0,14.2,0),V(1,0,0),UP,1.1,2.5,0,[1.1,1.1,1.1],UP);l.card(V(0,14.2,0),V(0,0,1),UP,1.1,2.5,0,[1.1,1.1,1.1],UP);
  return l.build();
}
function crown(l,r,c,R,n,cell,tint,s0,s1){
  for(let k=0;k<n;k++){
    const a=r()*TAU,b=Math.acos(r.r(-.75,1)),d=V(sin(b)*sin(a),cos(b),sin(b)*cos(a)),q=r.r(.55,1),p=V(c.x+d.x*R.x*q,c.y+d.y*R.y*q,c.z+d.z*R.z*q);
    const right=V(r.r(-1,1),r.r(-.3,.3),r.r(-1,1)).normalize(),up=V(r.r(-1,1),r.r(-1,1),r.r(-1,1)).cross(right).normalize(),s=r.r(s0,s1),g=lerp(.5,1.15,(d.y*q+1)/2)*r.r(.88,1.1);
    l.card(p,right,up,s,s,cell,[tint[0]*g,tint[1]*g,tint[2]*g],V(d.x,d.y+.35,d.z).normalize(),.5);
  }
}
function broad(cell=1,tint=[1,1,1],seed=.33){
  const l=new Leaf(),r=RNG(seed);
  l.trunk([V(0,-.3,0),V(.15,2.2,.1),V(.1,4.6,-.1)],.28,.16,4);
  for(let k=0;k<4;k++){const a=k/4*TAU+.4;l.trunk([V(.12,2.6+k*.4,0),V(sin(a)*1.7,5.2,cos(a)*1.7)],.11,.05,4,5);}
  crown(l,r,V(0,6.3,0),V(3.3,2.9,3.3),26,cell,tint,2.6,3.6);
  crown(l,r,V(1.4,5.4,.9),V(1.9,1.5,1.9),7,cell,tint,2,2.8);crown(l,r,V(-1.5,5.7,-1),V(1.9,1.6,1.9),7,cell,tint,2,2.8);
  return l.build();
}
function pine(){
  const l=new Leaf(),r=RNG(.47);
  l.trunk([V(0,-.3,0),V(.5,2.4,.2),V(.2,5,-.3),V(.9,8,.1)],.3,.09,4);
  for(const [x,y,z,R] of[[.9,8.4,.1,1.9],[-1.3,6.7,.4,1.8],[2.2,6.2,-.7,1.8],[.1,5.2,1.8,1.6],[-.6,7.6,-1.4,1.6]]){
    l.trunk([V(.3,y-1.6,0),V(x,y-.2,z)],.09,.04,4,5);
    crown(l,r,V(x,y,z),V(R,R*.42,R),8,2,[1,1,1],1.8,2.6);
  }
  return l.build();
}
function bamboo(){
  const l=new Leaf(),r=RNG(.59);
  for(let k=0;k<6;k++){
    const a=r()*TAU,d=r.r(.2,1.5),x=sin(a)*d,z=cos(a)*d,h=r.r(7.5,10),bx=x+r.r(-1,1),bz=z+r.r(-1,1);
    l.trunk([V(x,-.2,z),V(lerp(x,bx,.3),h*.55,lerp(z,bz,.3)),V(bx,h,bz)],.06,.02,5,5);
    crown(l,r,V(bx,h*.86,bz),V(1.1,1.7,1.1),6,3,[1,1,1],1.6,2.3);
  }
  return l.build();
}
function bush(){const l=new Leaf(),r=RNG(.71);crown(l,r,V(0,.55,0),V(.8,.6,.8),13,6,[1,1,1],.8,1.3);return l.build();}
function rock(){
  const g=new THREE.IcosahedronGeometry(1,3),p=g.attributes.position,r=RNG(.83),C=[];
  const pl=Array.from({length:15},()=>[V(r.r(-1,1),r.r(-.4,1),r.r(-1,1)).normalize(),r.r(.62,.92)]),v=V(0,0,0);
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    for(const [n,d] of pl){const q=v.dot(n);if(q>d)v.addScaledVector(n,(d-q)*.9);}
    p.setXYZ(i,v.x*1.15,v.y*.85+.35,v.z);C.push(.9,.9,.9);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
  g.computeVertexNormals();
  const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)*.5+p.getY(i)*.3,p.getZ(i)*.5+p.getY(i)*.3);
  return g;
}
function tuftGeometry(cell){
  const P=[],N=[],U=[],I=[],u=cell*.5;
  for(let k=0;k<2;k++){const a=k*PI/2+.4,x=cos(a)*.75,z=sin(a)*.75,q=P.length/3;P.push(-x,0,-z,x,0,z,x,1,z,-x,1,-z);N.push(0,1,0,0,1,0,0,1,0,0,1,0);U.push(u+.01,.01,u+.49,.01,u+.49,.98,u+.01,.98);I.push(q,q+1,q+2,q,q+2,q+3);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(new Array(24).fill(1),3));g.setIndex(I);return g;
}

export const TREES=[];
export function makeSakura(seed){
  const r=RNG(seed),W=[],ends=[];
  const tube=(p,q,a,b)=>{const g=new THREE.CylinderGeometry(b,a,p.distanceTo(q),7,2,true),m=new THREE.Matrix4(),d=q.clone().sub(p).normalize(),k=new THREE.Quaternion().setFromUnitVectors(UP,d);m.compose(p.clone().add(q).multiplyScalar(.5),k,V(1,1,1));g.applyMatrix4(m);W.push(g);};
  const go=(p,d,l,a,n)=>{
    const m=p.clone().addScaledVector(d,l*.55),d2=d.clone().add(V(r.r(-.25,.25),r.r(-.05,.2),r.r(-.25,.25))).normalize(),q=m.clone().addScaledVector(d2,l*.5);
    tube(p,m,a,a*.82);tube(m,q,a*.82,a*.62);
    if(n<=1)ends.push(m.clone());
    if(n===0){ends.push(q);return;}
    const c=n===3?4:3,o=r()*6.3;
    for(let k=0;k<c;k++){const t=o+k/c*PI*2+r.r(-.3,.3),s=r.r(.62,1.05),v=V(cos(t)*s,r.r(.35,.75),sin(t)*s).addScaledVector(d2,.45).normalize();go(q,v,l*r.r(.62,.8),a*.56,n-1);}
  };
  go(V(0,-.1,0),V(r.r(-.12,.12),1,r.r(-.12,.12)).normalize(),2.35,.21,3);
  const P=[],N=[],U=[],I=[],cen=V(0,4.4,0),a=V(),b=V(),n=V(),c=V();
  for(const e of ends)for(let k=0;k<7;k++){
    c.set(r.r(-1,1),r.r(-.6,.8),r.r(-1,1)).multiplyScalar(.85).add(e);if(c.y<2.7)c.y=2.7+r()*.6;
    a.set(r.r(-1,1),r.r(-1,1),r.r(-1,1)).normalize();b.set(r.r(-1,1),r.r(-1,1),r.r(-1,1)).cross(a).normalize();
    const s=r.r(.48,.82),q=r.i(4),u=(q%2)*.5,v=(q>>1)*.5,z=P.length/3;
    n.copy(c).sub(cen).normalize();n.y+=.25;n.normalize();
    for(const [x,y] of[[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(c.x+(a.x*x+b.x*y)*s,c.y+(a.y*x+b.y*y)*s,c.z+(a.z*x+b.z*y)*s);N.push(n.x,n.y,n.z);U.push(u+(x+1)*.25,v+(y+1)*.25);}
    I.push(z,z+1,z+2,z,z+2,z+3);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);
  TREES.push({wood:mergeGeometries(W),leaf:g});
}

const CAP=[5200,3600,2200,1600,2600,1400,1200,14000];
const near=[];
let impostor=null,quad=null,atlasRT=null;
const set={dist:210,density:1};
export function floraSettings(dist,density){set.dist=dist;set.density=density;last.x=1e9;}

export function buildFlora(){
  for(let k=0;k<3;k++)makeSakura(.17+k*.29);
  const G=[sugi(),broad(),pine(),bamboo(),bush(),rock(),broad(6,[2.6,1.35,1.75],.91),tuftGeometry(1)];
  G.forEach((g,s)=>{
    const ig=new THREE.InstancedBufferGeometry();
    for(const k of['position','normal','uv','color'])ig.setAttribute(k,g.attributes[k]);
    ig.setIndex(g.index);
    const a=new THREE.InstancedBufferAttribute(new Float32Array(CAP[s]*4),4).setUsage(THREE.DynamicDrawUsage),b=new THREE.InstancedBufferAttribute(new Float32Array(CAP[s]*2),2).setUsage(THREE.DynamicDrawUsage);
    ig.setAttribute('aI',a);ig.setAttribute('aS',b);ig.instanceCount=0;
    const m=new THREE.Mesh(ig,s===5?M.rock:s===7?M.tuft:M.foliage);
    m.frustumCulled=false;m.castShadow=s<7;m.receiveShadow=true;m.customDepthMaterial=s===5?depthMats.rock:depthMats.foliage;m.layers.set(LAYER.DETAIL);m.matrixAutoUpdate=false;
    scene.add(m);near.push({m,ig,a,b});
  });
  bakeImpostors(G);
}
function bakeImpostors(G){
  const w=256,h=256;
  atlasRT=new THREE.WebGLRenderTarget(w*CELLS,h,{colorSpace:THREE.LinearSRGBColorSpace,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,type:THREE.HalfFloatType});
  const s=new THREE.Scene(),cam=new THREE.OrthographicCamera(-.5,.5,1,0,.1,60),col=new THREE.Color();
  renderer.getClearColor(col);const al=renderer.getClearAlpha(),auto=renderer.autoClear;
  renderer.setRenderTarget(atlasRT);renderer.setClearColor(0x202a14,0);renderer.clear();renderer.autoClear=false;
  for(let k=0;k<CELLS;k++){
    const m=new THREE.Mesh(G[k],new THREE.MeshBasicMaterial({map:k===5?T.conc:T.leaves,vertexColors:true,alphaTest:k===5?0:.3,side:THREE.DoubleSide,color:k===5?0x6f6a60:0xffffff}));
    s.add(m);const z=SIZE[k];
    cam.left=-z/2;cam.right=z/2;cam.top=z;cam.bottom=-z*.02;cam.position.set(0,0,30);cam.updateProjectionMatrix();
    atlasRT.viewport.set(k*w,0,w,h);atlasRT.scissor.set(k*w,0,w,h);atlasRT.scissorTest=true;
    renderer.setRenderTarget(atlasRT);renderer.render(s,cam);s.remove(m);m.material.dispose();
  }
  renderer.setRenderTarget(null);renderer.setClearColor(col,al);renderer.autoClear=auto;
  impostor=buildImpostorMaterial(atlasRT.texture,CELLS);
  impostor.near={value:210};
  const prev=impostor.onBeforeCompile;
  impostor.onBeforeCompile=q=>{prev(q);q.uniforms.uNear=impostor.near;q.vertexShader='uniform float uNear;'+q.vertexShader.replace('-d.x*position.x)*aI.w;','-d.x*position.x)*aI.w*step(uNear,distance(w.xz,cameraPosition.xz));');};
  quad=new THREE.PlaneGeometry(1,1);quad.translate(0,.5,0);
}
export function impostorMesh(tile){
  let n=0;const s=set.density;
  for(let k=0;k<CELLS;k++)n+=tile.inst[k].length/5;
  if(!n)return null;
  const A=new Float32Array(n*4),B=new Float32Array(n*2);let o=0,lo=1e9,hi=-1e9;
  for(let k=0;k<CELLS;k++){
    const q=tile.inst[k];
    if(k===4||k===5)if(tile.lod)continue;
    for(let i=0;i<q.length;i+=5){
      if(s<1&&((i/5)*.6180339)%1>s)continue;
      A[o*4]=q[i];A[o*4+1]=q[i+1];A[o*4+2]=q[i+2];A[o*4+3]=q[i+3]*SIZE[k];B[o*2]=q[i+4];B[o*2+1]=k;o++;
      lo=min(lo,q[i+1]);hi=max(hi,q[i+1]);
    }
  }
  if(!o)return null;
  const g=new THREE.InstancedBufferGeometry();
  g.setAttribute('position',quad.attributes.position);g.setAttribute('normal',quad.attributes.normal);g.setAttribute('uv',quad.attributes.uv);g.setIndex(quad.index);
  g.setAttribute('aI',new THREE.InstancedBufferAttribute(A,4));g.setAttribute('aS',new THREE.InstancedBufferAttribute(B,2));g.instanceCount=o;
  g.boundingSphere=new THREE.Sphere(V(0,(lo+hi)/2+8,0),150+(hi-lo)/2);
  const m=new THREE.Mesh(g,impostor);m.layers.set(LAYER.FAR);m.matrixAutoUpdate=false;m.receiveShadow=false;
  return m;
}
export function grassMesh(tile){
  const N=tile.grass?tile.grass.length/4:0;
  if(!N)return null;
  const base=grassMesh.g||(grassMesh.g=tuftGeometry(0)),D=tile.grass,cells=Array.from({length:16},()=>[]),out=[];
  for(let i=0;i<N;i++)cells[min(3,max(0,Math.floor((D[i*4]+96)/48)))+4*min(3,max(0,Math.floor((D[i*4+2]+96)/48)))].push(i);
  cells.forEach((c,k)=>{
    const n=c.length;if(!n)return;
    const g=new THREE.InstancedBufferGeometry(),A=new Float32Array(n*4),B=new Float32Array(n*2);let lo=1e9,hi=-1e9;
    c.forEach((i,q)=>{for(let e=0;e<4;e++)A[q*4+e]=D[i*4+e];B[q*2]=(i*2.39996)%TAU;lo=min(lo,D[i*4+1]);hi=max(hi,D[i*4+1]);});
    for(const q of['position','normal','uv','color'])g.setAttribute(q,base.attributes[q]);
    g.setIndex(base.index);g.setAttribute('aI',new THREE.InstancedBufferAttribute(A,4));g.setAttribute('aS',new THREE.InstancedBufferAttribute(B,2));g.instanceCount=n;
    const cx=(k%4)*48-72,cz=(k>>2)*48-72;
    g.boundingSphere=new THREE.Sphere(V(cx,(lo+hi)/2,cz),36+(hi-lo)/2);
    const m=new THREE.Mesh(g,M.tuft);m.layers.set(LAYER.DETAIL);m.matrixAutoUpdate=false;m.receiveShadow=true;m.userData.grass=[cx,cz];out.push(m);
  });
  tile.grass=null;
  return out;
}
const last={x:1e9,z:1e9,v:-1};
export function updateFlora(x,z,force=false){
  impostor.near.value=set.dist;
  if(!force&&hypot(x-last.x,z-last.z)<7&&last.v===world.version)return;
  last.x=x;last.z=z;last.v=world.version;
  const cnt=near.map(()=>0),R=set.dist+9,R2=R*R,Rr=Math.min(78,R),Rr2=Rr*Rr;
  for(const t of world.tiles.values()){
    if(t.lod)continue;
    const dx=t.oX-x,dz=t.oZ-z;
    if(hypot(dx,dz)>R+140)continue;
    for(let s=0;s<8;s++){
      const q=t.inst[s],n=near[s],A=n.a.array,B=n.b.array,lim=s===7?Rr2:R2,cap=CAP[s];let c=cnt[s];
      const bx=t.oX-O.x,bz=t.oZ-O.z;
      for(let i=0;i<q.length&&c<cap;i+=5){
        const px=q[i]+dx,pz=q[i+2]+dz;
        if(px*px+pz*pz>lim)continue;
        if(set.density<1&&((i/5)*.6180339)%1>set.density)continue;
        A[c*4]=q[i]+bx;A[c*4+1]=q[i+1];A[c*4+2]=q[i+2]+bz;A[c*4+3]=q[i+3];B[c*2]=q[i+4];c++;
      }
      cnt[s]=c;
    }
  }
  near.forEach((n,s)=>{
    n.ig.instanceCount=cnt[s];n.m.visible=cnt[s]>0;
    if(cnt[s]){n.a.clearUpdateRanges();n.b.clearUpdateRanges();n.a.addUpdateRange(0,cnt[s]*4);n.b.addUpdateRange(0,cnt[s]*2);n.a.needsUpdate=n.b.needsUpdate=true;}
  });
}
