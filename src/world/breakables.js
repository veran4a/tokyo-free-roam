import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PROPS,PROP} from './prop-types.js';
import {world,heightAt,sample} from './ground.js';
import {scene,O,LAYER} from '../graphics/gfx.js';
import {fx} from '../graphics/materials.js';
import {T} from '../graphics/textures.js';
import {G,on,emit} from '../core/state.js';
import {sparks,dust,smoke} from '../graphics/fx.js';
import {sfx} from '../audio/audio.js';
import {PI,sin,cos,abs,min,max,hypot,floor,round,clamp,lerp,sqrt,exp} from '../core/math.js';

const CAP={rail:900,fence:420,sign:220,cone:260,barrier:160,bin:260,planter:320,barricade:60,delineator:420,crate:320},BREAK={rail:6.5,fence:3,sign:2.2,cone:.2,barrier:1.8,bin:1,planter:2.6,barricade:2,delineator:.2,crate:1};
const col=(g,c)=>{const k=new THREE.Color(c),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([k.r,k.g,k.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g.index?g.toNonIndexed():g;};
const box=(w,h,d,x,y,z,c,ry=0,rx=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);g.translate(x,y,z);return col(g,c);};
const cyl=(a,b,h,x,y,z,c,n=10,rx=0,rz=0)=>{const g=new THREE.CylinderGeometry(a,b,h,n);if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);g.translate(x,y,z);return col(g,c);};
const GEO={
  rail:()=>[...[-1.85,0,1.85].map(z=>cyl(.032,.032,.9,0,.45,z,'#dfe2e6',8)),cyl(.024,.024,4,0,.86,0,'#dfe2e6',8,PI/2),cyl(.02,.02,4,0,.5,0,'#dfe2e6',8,PI/2),cyl(.02,.02,4,0,.24,0,'#dfe2e6',8,PI/2)],
  fence:()=>[...[-1.1,1.1].map(z=>box(.09,1.15,.09,0,.575,z,'#6d5138')),box(.035,.13,2.4,.06,.92,0,'#8a6a4a'),box(.035,.13,2.4,.06,.60,0,'#806044'),box(.035,.13,2.4,.06,.28,0,'#8a6a4a')],
  sign:()=>[cyl(.028,.028,1.8,0,.9,0,'#c9ccd0',8),(()=>{const g=new THREE.CylinderGeometry(.29,.29,.02,28);g.rotateX(PI/2);g.translate(0,1.56,.035);return col(g,'#c8161e');})(),(()=>{const g=new THREE.CylinderGeometry(.235,.235,.022,28);g.rotateX(PI/2);g.translate(0,1.56,.036);return col(g,'#f1f1ee');})(),box(.30,.07,.026,0,1.56,.037,'#123f9c',0,0)],
  cone:()=>[box(.36,.03,.36,0,.015,0,'#d8420e'),cyl(.028,.135,.66,0,.36,0,'#ff4b12',14),cyl(.062,.090,.13,0,.40,0,'#f2f2f0',14),cyl(.042,.058,.07,0,.56,0,'#f2f2f0',14)],
  barrier:()=>{const s=new THREE.Shape();s.moveTo(-.24,0);s.lineTo(.24,0);s.lineTo(.2,.22);s.lineTo(.09,.42);s.lineTo(.07,.9);s.lineTo(-.07,.9);s.lineTo(-.09,.42);s.lineTo(-.2,.22);s.closePath();const m=(z,c)=>{const g=new THREE.ExtrudeGeometry(s,{depth:.73,bevelEnabled:false});g.deleteAttribute('uv');g.translate(0,0,z);const q=col(g,c);q.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(q.attributes.position.count*2),2));return q;};return[m(-.75,'#d9351a'),m(.02,'#efefeb')];},
  bin:()=>[cyl(.27,.23,.84,0,.42,0,'#3d5a52',16),cyl(.29,.29,.07,0,.87,0,'#24332f',16),cyl(.13,.2,.08,0,.94,0,'#24332f',16)],
  planter:()=>[box(.78,.44,.78,0,.22,0,'#7b5b40'),box(.84,.06,.84,0,.44,0,'#8d6a4b'),...[[0,.62,0,.34],[.16,.56,.12,.24],[-.17,.57,-.1,.25],[.05,.58,-.2,.22]].map(([x,y,z,r],i)=>{const g=new THREE.IcosahedronGeometry(r,1);g.translate(x,y,z);return col(g,['#31562a','#3d6a31','#2b4c26','#456f35'][i]);})],
  barricade:()=>[...[-.72,.72].map(z=>box(.05,1.0,.05,0,.5,z,'#8a8d92')),...[-3,-2,-1,0,1,2,3].map(k=>box(.035,.2,.257,.03,.86,k*.257,k%2?'#151515':'#f1c40c')),...[-3,-2,-1,0,1,2,3].map(k=>box(.035,.16,.257,.03,.5,k*.257,k%2?'#f1c40c':'#151515'))],
  delineator:()=>[cyl(.075,.09,.05,0,.025,0,'#262626',12),cyl(.045,.05,.76,0,.42,0,'#ff5a16',12),cyl(.052,.052,.09,0,.62,0,'#f4f4f2',12),cyl(.052,.052,.09,0,.44,0,'#f4f4f2',12)],
  crate:()=>[box(.6,.6,.6,0,.32,0,'#8b6b47'),...[-1,1].flatMap(s=>[box(.64,.07,.05,0,.06,s*.3,'#a07d55'),box(.64,.07,.05,0,.58,s*.3,'#a07d55'),box(.05,.07,.64,s*.3,.06,0,'#a07d55'),box(.05,.07,.64,s*.3,.58,0,'#a07d55'),box(.07,.6,.05,s*.29,.32,.3,'#a07d55'),box(.07,.6,.05,s*.29,.32,-.3,'#a07d55')])]
};
const PIECE={wood:[['#8a6a4a',.035,.13,1.0],['#6d5138',.08,.08,.7]],metal:[['#dfe2e6',.045,.045,1.5]],plastic:[['#d9351a',.05,.12,.3]]};
let mesh={},pieceMesh={},mat;
const ND=150,bodies=[],broken=new Map(),cells=new Map();
const lists=PROPS.map(()=>[]);
let cur={x:1e9,z:1e9,v:-1};
export const stat={broken:0};
export function buildBreakables(){
  mat=fx(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.08,envMapIntensity:.7}),'prop',{'#include <aomap_fragment>':'#include <aomap_fragment>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*(neonAmb(WXZ)*.5+vec3(1.,.7,.42)*.45*cityK())*exp(-max(vWP.y,0.)*.07)*.6;'});
  const mk=(g,n)=>{const m=new THREE.InstancedMesh(g,mat,n);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.count=0;m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.layers.set(LAYER.CITY);scene.add(m);return m;};
  for(const p of PROPS){const gs=GEO[p.id]();for(const g of gs)for(const a of Object.keys(g.attributes))if(!['position','normal','color'].includes(a))g.deleteAttribute(a);mesh[p.id]=mk(mergeGeometries(gs),CAP[p.id]+40);}
  for(const k in PIECE)PIECE[k].forEach(([c,w,h,d],i)=>{const g=box(w,h,d,0,0,0,c);g.deleteAttribute('uv');pieceMesh[k+i]=mk(g,ND);});
}
const pk=(x,z)=>round(x*4)+','+round(z*4);
function collect(X,Z){
  for(const l of lists)l.length=0;
  const R=G.settings.envDetail>1?230:G.settings.envDetail?180:130;
  const add=(P)=>{for(let k=0;k<P.length;k+=5){const x=P[k+1],z=P[k+3],d=hypot(x-X,z-Z);if(d>R)continue;const l=lists[P[k]];if(broken.has(pk(x,z)))continue;l.push({t:P[k],x,y:P[k+2],z,a:P[k+4],d});}};
  for(const c of world.city.values())if(hypot(c.oX-X,c.oZ-Z)<R+190)add(c.props);
  for(const c of world.tiles.values())if(hypot(c.oX-X,c.oZ-Z)<R+150)add(c.props);
  PROPS.forEach((p,i)=>{const l=lists[i],n=CAP[p.id];if(l.length>n){l.sort((a,b)=>a.d-b.d);l.length=n;}});
  cells.clear();
  for(const l of lists)for(const o of l){if(o.d>90)continue;const k=floor(o.x/6)*4096+floor(o.z/6);let c=cells.get(k);if(!c)cells.set(k,c=[]);c.push(o);}
}
const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),P=new THREE.Vector3(),S1=new THREE.Vector3(1,1,1),Y=new THREE.Vector3(0,1,0),E=new THREE.Euler();
function upload(){
  PROPS.forEach((p,i)=>{
    const m=mesh[p.id],l=lists[i];let n=0;
    for(const o of l){if(o.gone)continue;M.compose(P.set(o.x-O.x,o.y,o.z-O.z),Q.setFromAxisAngle(Y,o.a),S1);m.setMatrixAt(n++,M);}
    m.userData.base=n;
  });
}
const put=(b)=>{
  const k=b.mesh;let m=k.length>0&&mesh[k]||pieceMesh[k];
  if(m.userData.f!==frame){m.userData.f=frame;m.count=m.userData.base||0;}
  if(m.count>=m.instanceMatrix.count)return;
  M.compose(P.set(b.x-O.x,b.y,b.z-O.z),b.q,S1);if(b.off){Mo.makeTranslation(0,-b.off,0);M.multiply(Mo);}
  m.setMatrixAt(m.count++,M);
};
const Mo=new THREE.Matrix4();let frame=0,dirty=true;
function spawn(o){if(bodies.length>=ND)bodies.shift();bodies.push(o);}
const rnd=(a,b)=>a+Math.random()*(b-a);
function shatter(o,v,vx,vy,vz,rel){
  const p=PROPS[o.t],pw=clamp(rel/22,.15,1.4),fx0=o.x-O.x,fz0=o.z-O.z;
  o.gone=true;broken.set(pk(o.x,o.z),[o.x,o.z]);G.stats.broken++;dirty=true;
  const base=k=>({x:o.x,y:o.y+p.half[1],z:o.z,q:new THREE.Quaternion().setFromAxisAngle(Y,o.a),vx:vx*k,vy:rel*.12+rnd(.5,2),vz:vz*k,wx:rnd(-6,6)*pw,wy:rnd(-8,8)*pw,wz:rnd(-6,6)*pw,life:26,rest:0,r:.12,off:0,floor:null,ft:0});
  const whole=p.pieces===0||rel<BREAK[p.id]*1.25&&p.kind!=='wood';
  if(whole)spawn({...base(clamp(1.15-p.mass*.012,.5,1.1)),mesh:p.id,off:p.half[1],r:min(p.half[0],p.half[1])*.8});
  else for(let k=0;k<p.pieces;k++){
    const b=base(rnd(.45,1.15)),i=k%PIECE[p.kind].length,s=(k/(p.pieces-1||1)-.5)*2*p.half[2]*.7;
    b.x+=sin(o.a)*s;b.z+=cos(o.a)*s;b.y=o.y+rnd(.2,p.half[1]*2);b.vx+=rnd(-3,3)*pw;b.vz+=rnd(-3,3)*pw;b.vy+=rnd(0,3)*pw;b.wx*=1.6;b.wz*=1.6;b.r=.05;spawn({...b,mesh:p.kind+i});
  }
  sfx[p.kind](clamp(.35+rel*.03,.3,1));
  if(p.kind==='metal')sparks(fx0,o.y+.5,fz0,vx,vy,vz,8+rel*.8,o.y);
  if(p.kind==='wood')for(let k=0;k<10*G.settings.particles;k++)smoke.emit(fx0+rnd(-.4,.4),o.y+rnd(.2,1),fz0+rnd(-.4,.4),vx*.5+rnd(-3,3),rnd(1,4),vz*.5+rnd(-3,3),rnd(.5,1),.05,.03,1,.32,.22,.13,9,o.y);
  if(o.t===PROP.planter)dust(fx0,o.y+.4,fz0,vx*.3,vz*.3,8,.8,.10,.13,.05,.5);
  emit('break',p.id,rel);
}
export function hitProps(v,car){
  const m=v.m,sp=hypot(v.v.x,v.v.z),bx=car.box,hw=bx.W,zf=bx.zF-v.t.cgz,zr=bx.zR-v.t.cgz,yb=v.p.y-v.t.cgh,cx=floor(v.p.x/6),cz=floor(v.p.z/6);
  for(let a=cx-1;a<=cx+1;a++)for(let b=cz-1;b<=cz+1;b++){
    const c=cells.get(a*4096+b);if(!c)continue;
    for(const o of c){
      if(o.gone)continue;
      const p=PROPS[o.t],h=p.half;
      if(o.y+h[1]*2<yb+.10||o.y>yb+1.35)continue;
      const sa=sin(o.a),ca=cos(o.a);let hit=null,best=1e9;
      const n=h[2]>1?5:h[2]>.6?3:1;
      for(let k=0;k<n;k++){
        const s=n>1?(k/(n-1)*2-1)*h[2]:0,dx=o.x+sa*s-v.p.x,dz=o.z+ca*s-v.p.z,lx=dx*m[0]+dz*m[2],lz=dx*m[6]+dz*m[8],r=max(h[0],n>1?.12:h[2]);
        const px=hw+r-abs(lx),pz=lz>0?zf+r-lz:lz-zr+r;
        if(px>0&&pz>0&&min(px,pz)<best){best=min(px,pz);hit={lx,lz,px,pz};}
      }
      if(!hit)continue;
      const front=hit.pz<hit.px,nx=front?m[6]*(hit.lz>0?1:-1):m[0]*(hit.lx>0?1:-1),nz=front?m[8]*(hit.lz>0?1:-1):m[2]*(hit.lx>0?1:-1);
      const rx=hit.lx*m[0]+hit.lz*m[6],rz=hit.lx*m[2]+hit.lz*m[8],vx=v.v.x+v.w.y*rz,vz=v.v.z-v.w.y*rx,rel=vx*nx+vz*nz;
      if(rel>BREAK[p.id]){
        const k=p.mass*(p.id==='rail'?2.6:p.id==='fence'?1.8:1)*rel*.55;
        v.applyImpulse(-nx*k,0,-nz*k,rx*.35,0,rz*.35);
        shatter(o,v,vx,v.v.y,vz,rel);emit('propHit',p.kind,rel);
      }else if(rel>-.5){
        const pen=min(hit.px,hit.pz);v.p.x-=nx*pen*.6;v.p.z-=nz*pen*.6;
        if(rel>0){const k=rel*v.t.mass*.9;v.v.x-=nx*rel;v.v.z-=nz*rel;}
      }
    }
  }
  for(const b of bodies){
    if(b.y>yb+1.2||b.y<yb-.4||b.hitT>0)continue;
    const dx=b.x-v.p.x,dz=b.z-v.p.z,lx=dx*m[0]+dz*m[2],lz=dx*m[6]+dz*m[8];
    if(abs(lx)<hw+b.r&&lz<zf+b.r&&lz>zr-b.r&&sp>1){b.vx=v.v.x*rnd(.9,1.2)+rnd(-1.5,1.5);b.vz=v.v.z*rnd(.9,1.2)+rnd(-1.5,1.5);b.vy=min(sp*.14,4)+rnd(0,1.5);b.wx+=rnd(-6,6);b.wz+=rnd(-6,6);b.rest=0;b.hitT=.5;}
  }
}
const g=new THREE.Quaternion();
export function updateBreakables(dt,X,Z){
  frame++;
  if(hypot(X-cur.x,Z-cur.z)>14||world.version!==cur.v){
    cur.x=X;cur.z=Z;cur.v=world.version;
    for(const [k,p] of broken)if(hypot(p[0]-X,p[1]-Z)>520)broken.delete(k);
    collect(X,Z);dirty=true;
  }
  const re=dirty;if(dirty){upload();dirty=false;}
  for(let i=bodies.length-1;i>=0;i--){
    const b=bodies[i];b.life-=dt;b.hitT=max(0,(b.hitT||0)-dt);
    if(b.life<0&&hypot(b.x-X,b.z-Z)>45||hypot(b.x-X,b.z-Z)>160){bodies.splice(i,1);continue;}
    if(b.rest>.6)continue;
    b.vy-=9.81*dt;const dr=exp(-dt*.25);b.vx*=dr;b.vz*=dr;
    b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
    g.set(b.wx*dt*.5,b.wy*dt*.5,b.wz*dt*.5,0).multiply(b.q);b.q.x+=g.x;b.q.y+=g.y;b.q.z+=g.z;b.q.w+=g.w;b.q.normalize();
    const h=heightAt(b.x,b.z,b.y+1.2)+b.r;
    if(b.y<h){b.y=h;if(b.vy<0)b.vy*=-.34;const f=exp(-dt*7);b.vx*=f;b.vz*=f;b.wx*=f;b.wy*=f;b.wz*=f;if(abs(b.vy)<.5)b.vy=0;}
    b.rest=hypot(b.vx,b.vy,b.vz)<.25&&b.y<=h+.01?b.rest+dt:0;
  }
  const live=bodies.length>0;
  if(re||live||cur.live){
    for(const k in mesh){const m=mesh[k];m.count=m.userData.base||0;m.userData.f=frame;}
    for(const k in pieceMesh){pieceMesh[k].count=0;pieceMesh[k].userData.f=frame;}
    for(const b of bodies)put(b);
    for(const m of[...Object.values(mesh),...Object.values(pieceMesh)]){m.visible=m.count>0;if(re||m.count!==(m.userData.base||0)||m.userData.was){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);m.instanceMatrix.needsUpdate=true;}m.userData.was=m.count!==(m.userData.base||0);}
  }
  cur.live=live;
}
export const resetBreakables=()=>{broken.clear();bodies.length=0;cur.v=-1;};
export const counts=()=>({props:lists.reduce((a,l)=>a+l.length,0),bodies:bodies.length,broken:broken.size});
on('rebase',()=>{dirty=true;});
