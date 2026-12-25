import * as THREE from 'three';
import {floor,hypot,max,min,sstep} from '../core/math.js';
import {scene,LAYER,O,UN} from '../graphics/gfx.js';
import {M} from '../graphics/materials.js';
import {on,emit,G} from '../core/state.js';
import {S,CITY_J,CITY_EDGE,unwarp} from './layout.js';
import {SEA,LAKE} from './relief.js';
import {TILE,tileExists} from './nature-gen.js';
import {world,key} from './ground.js';
import {TREES,impostorMesh,grassMesh} from './flora.js';
import {depthMats} from '../graphics/materials.js';

const GROUND=new Set(['road','line','decal','walk','water','grass','terrain','nroad','nline','ndirt','shoulder','stream','paddy']);
const CAST=new Set(['conc','metal','glass','office','resi','tile','lit','timber','metalD','concD']);
const DETAIL=new Set(['metalD','concD','glowD']);
const BASE={metalD:'metal',concD:'conc',glowD:'glow'};
const ATTR={position:[3,false],normal:[4,true],uv:[2,false],color:[4,false],road:[3,false],splat:[4,true]};

const workers=[],jobs=new Map(),pending=new Map(),ready=[];
let nextId=1,far=null,farHole=null,ocean=null,lake=null;
export const stats={city:0,tiles:0,pending:0,built:0};

export function startWorkers(){
  const n=min(5,max(2,(navigator.hardwareConcurrency||4)-2));
  for(let k=0;k<n;k++){
    const w=new Worker(new URL('./gen-worker.js',import.meta.url),{type:'module'});
    w.load=0;
    w.onmessage=e=>{
      const j=jobs.get(e.data.id);jobs.delete(e.data.id);w.load--;
      if(e.data.error){console.error(e.data.error);pending.delete(j.k);return;}
      if(j.dead){pending.delete(j.k);return;}
      j.o=e.data.o;ready.push(j);
    };
    w.onerror=e=>console.error('Harita işçisi',e.message);
    workers.push(w);
  }
}
function ask(j){
  let w=workers[0];
  for(const q of workers)if(q.load<w.load)w=q;
  if(w.load>=2)return false;
  j.id=nextId++;w.load++;jobs.set(j.id,j);pending.set(j.k,j);
  w.postMessage({id:j.id,type:j.type,a:j.a,b:j.b,lod:j.lod,grass:G.settings.grass});
  return true;
}
function geometry(g,b){
  const q=new THREE.BufferGeometry();
  for(const k in g){
    if(k==='index')q.setIndex(new THREE.BufferAttribute(g.index,1));
    else{
      const [n,norm]=ATTR[k],A=k==='color'?THREE.Float16BufferAttribute:THREE.BufferAttribute;
      const at=k==='color'?new THREE.Float16BufferAttribute(g.color,4):new THREE.BufferAttribute(g[k],n,norm);
      at.onUpload(release);q.setAttribute(k,at);
    }
  }
  q.boundingSphere=new THREE.Sphere(new THREE.Vector3(b[0],b[1],b[2]),b[3]+.5);
  return q;
}
function release(){this.array=this.array.constructor===Uint16Array?EMPTY16:this.array.constructor===Int8Array?EMPTY8:this.array.constructor===Uint8Array?EMPTYU8:EMPTY32;}
const EMPTY16=new Uint16Array(0),EMPTY8=new Int8Array(0),EMPTYU8=new Uint8Array(0),EMPTY32=new Float32Array(0);

function meshFor(k,g,b){
  const m=new THREE.Mesh(geometry(g,b),M[BASE[k]||k]);
  m.layers.set(GROUND.has(k)?LAYER.GROUND:DETAIL.has(k)?LAYER.DETAIL:LAYER.CITY);
  m.receiveShadow=true;m.castShadow=CAST.has(k);
  if(k==='decal')m.renderOrder=2;
  if(k==='line'||k==='nline')m.renderOrder=1;
  if(k==='stream')m.renderOrder=3;
  m.matrixAutoUpdate=false;m.userData.k=k;
  return m;
}
const ob=new THREE.Object3D();
function sakuraMeshes(o,out){
  for(let v=0;v<3;v++){
    const t=o.trees[v],n=t.length/5;
    if(!n)continue;
    for(const [g,m,leaf] of[[TREES[v].wood,M.wood],[TREES[v].leaf,M.leaf,1]]){
      const im=new THREE.InstancedMesh(g,m,n);
      for(let k=0;k<n;k++){ob.position.set(t[k*5],t[k*5+1],t[k*5+2]);ob.rotation.y=t[k*5+4];ob.scale.setScalar(t[k*5+3]);ob.updateMatrix();im.setMatrixAt(k,ob.matrix);}
      im.castShadow=im.receiveShadow=true;if(leaf)im.customDepthMaterial=depthMats.leaf;
      im.computeBoundingSphere();im.matrixAutoUpdate=false;out.push(im);
    }
  }
}
function* install(j){
  const o=j.o,gr=new THREE.Group();
  gr.matrixAutoUpdate=false;
  gr.visible=true;
  for(const k in o.geos){
    const g=o.geos[k],b=g.position.byteLength*2;
    const m=meshFor(k,g,o.bounds[k]);gr.add(m);
    yield b;
  }
  o.geos=null;
  if(j.type==='city'){
    const l=[];sakuraMeshes(o,l);for(const m of l){gr.add(m);yield 20000;}
  }else if(j.type==='tile'){
    const m=impostorMesh(o);if(m){gr.add(m);yield 40000;}
    if(!o.lod){const q=grassMesh(o);if(q)for(const m of q){m.visible=false;gr.add(m);yield 30000;}}
  }
  o.group=gr;place(o);
}
function place(o){
  o.group.position.set(o.oX-O.x,0,o.oZ-O.z);
  o.group.updateMatrix();
  o.group.updateMatrixWorld(true);
}
function drop(o){
  scene.remove(o.group);
  o.group.traverse(m=>{
    if(m.isInstancedMesh)m.dispose();
    else if(m.geometry)m.geometry.dispose();
  });
}
let inst=null,instJob=null;
function finish(j){
  const o=j.o;
  pending.delete(j.k);
  if(j.type==='city'){world.city.set(key(o.i,o.j),o);emit('chunk',o);}
  else if(j.type==='tile'){
    const k=key(o.a,o.b),old=world.tiles.get(k);
    if(old)drop(old);
    world.tiles.set(k,o);emit('tile',o);
  }
  scene.add(o.group);
  world.version++;stats.built++;
}
const list=[];
function wanted(X,Z,vx,vz){
  const out=[],set=G.settings,[gx,gz]=unwarp(X,Z),LR=set.view;
  const px=X+vx*1.6,pz=Z+vz*1.6;
  if(gz<CITY_EDGE+LR*S){
    const [ax,az]=unwarp(px,pz),ci=floor(ax/S),cj=floor(az/S),R=Math.ceil(LR)+1;
    for(let a=-R;a<=R;a++)for(let b=-R;b<=R;b++){
      const j=cj+b;if(j>CITY_J)continue;
      const d=hypot((ci+a+.5)*S-ax,(j+.5)*S-az)/S;
      if(d<LR&&!world.city.has(key(ci+a,j)))out.push({d:d*S*(d<1.6?.6:1),type:'city',a:ci+a,b:j,k:'c'+key(ci+a,j)});
    }
  }
  if(gz>CITY_EDGE-set.nature){
    const ci=floor(px/TILE),cj=floor(pz/TILE),R=Math.ceil(set.nature/TILE)+1;
    for(let a=-R;a<=R;a++)for(let b=-R;b<=R;b++){
      const i=ci+a,j=cj+b,d=hypot((i+.5)*TILE-px,(j+.5)*TILE-pz);
      if(d>set.nature||!tileExists(i,j))continue;
      const lod=d<330?0:1,t=world.tiles.get(key(i,j));
      if(t&&(t.lod<=lod))continue;
      if(t&&t.lod===0)continue;
      out.push({d:d*(lod?1:.5),type:'tile',a:i,b:j,lod,k:'t'+key(i,j)+lod});
    }
  }
  return out.sort((p,q)=>p.d-q.d);
}
export function progress(X,Z){
  const w=wanted(X,Z,0,0);
  return{left:w.length+ready.length+(inst?1:0),near:w.filter(q=>q.d<260).length};
}
let tick=0;
export function stream(X,Z,vx,vz,budget=700000,ms=2.2){
  const t0=performance.now();
  if(!(tick++%6)){
    const [gx,gz]=unwarp(X,Z),LR=G.settings.view+1;
    for(const [k,c] of world.city)if(hypot((c.i+.5)*S-gx,(c.j+.5)*S-gz)/S>LR+.6){drop(c);world.city.delete(k);world.version++;emit('unload',c);}
    const NR=G.settings.nature+TILE*1.6;
    for(const [k,c] of world.tiles){
      const d=hypot(c.oX-X,c.oZ-Z);
      if(d>NR){drop(c);world.tiles.delete(k);world.version++;emit('unload',c);}
      else if(c.lod===0&&d>620&&!pending.has('t'+k+1)&&!c.stale){c.stale=true;list.push({d:d,type:'tile',a:c.a,b:c.b,lod:1,k:'t'+k+1});}
    }
    const w=wanted(X,Z,vx,vz);
    while(list.length)w.push(list.pop());
    for(const j of w){if(pending.has(j.k))continue;if(!ask(j))break;}
    const near=(gz<CITY_EDGE+S*2?1.75:0)*S;
    for(const c of world.city.values()){const v=hypot((c.i+.5)*S-gx,(c.j+.5)*S-gz)<S*(G.settings.envDetail>2?2.6:G.settings.envDetail>1?2:G.settings.envDetail?1.6:1.2);if(c.dv!==v){c.dv=v;for(const m of c.group.children)if(DETAIL.has(m.userData.k))m.visible=v;}}
    for(const c of world.tiles.values()){const d=hypot(c.oX-X,c.oZ-Z),v=d<(G.settings.envDetail>1?420:280),g=!c.lod&&d<260;if(c.dv!==v||g||c.gv){c.dv=v;c.gv=g;const fd=M.tuft.fade.value+38;for(const m of c.group.children){const q=m.userData.grass;if(DETAIL.has(m.userData.k))m.visible=v;if(q)m.visible=g&&hypot(c.oX+q[0]-X,c.oZ+q[1]-Z)<fd;}}}
    if(farHole)farHole.value=max(0,G.settings.nature-TILE*1.4);
    stats.city=world.city.size;stats.tiles=world.tiles.size;stats.pending=pending.size;
  }
  let bytes=0;
  while(bytes<budget&&performance.now()-t0<ms){
    if(!inst){
      if(!ready.length)break;
      ready.sort((a,b)=>a.d-b.d);instJob=ready.shift();
      if(instJob.type==='far'){installFar(instJob.o);continue;}
      inst=install(instJob);
    }
    const s=inst.next();
    if(s.done){inst=null;finish(instJob);}
    else bytes+=s.value;
  }
}
export function requestFar(){const j={type:'far',k:'far',d:-1,a:0,b:0};pending.set('far',j);ask(j);}
function installFar(o){
  pending.delete('far');
  far=meshFor('terrain',o.geos.terrain,[200,100,4250,7000]);
  far.material=M.terrainFar;far.receiveShadow=false;far.layers.set(LAYER.FAR);far.frustumCulled=false;farHole=M.terrainFar.uniforms2.uHole;
  far.position.set(-O.x,0,-O.z);far.updateMatrix();far.updateMatrixWorld(true);scene.add(far);
}
export const farReady=()=>!!far;
export function buildWater(){
  const xs=[],zs=[];
  for(let x=-14000;x<-3600;x+=800)xs.push(x);for(let x=-3600;x<3600;x+=45)xs.push(x);for(let x=3600;x<=14000;x+=800)xs.push(x);
  for(let z=5180;z<6300;z+=28)zs.push(z);for(let z=6300,s=60;z<16000;z+=s,s*=1.3)zs.push(z);
  const P=[],N=[],I=[],w=xs.length;
  for(const z of zs)for(const x of xs){P.push(x,SEA,z);N.push(0,1,0);}
  for(let b=0;b<zs.length-1;b++)for(let a=0;a<w-1;a++){const i=b*w+a;I.push(i,i+w,i+w+1,i,i+w+1,i+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(P.length/3*2),2));g.setIndex(I);
  ocean=new THREE.Mesh(g,M.ocean);ocean.layers.set(LAYER.GROUND);ocean.receiveShadow=true;ocean.frustumCulled=false;ocean.matrixAutoUpdate=false;scene.add(ocean);
  const c=new THREE.CircleGeometry(LAKE.r+22,64);c.rotateX(-Math.PI/2);
  lake=new THREE.Mesh(c,M.lake);lake.layers.set(LAYER.GROUND);lake.receiveShadow=true;lake.matrixAutoUpdate=false;scene.add(lake);
  moveWater();
}
function moveWater(){
  ocean.position.set(-O.x,0,-O.z);lake.position.set(LAKE.x-O.x,LAKE.y,LAKE.z-O.z);
  for(const m of[ocean,lake]){m.updateMatrix();m.updateMatrixWorld(true);}
}
export function waterVisibility(X,Z){
  ocean.visible=Z>5180-2600;
  lake.visible=hypot(X-LAKE.x,Z-LAKE.z)<1500;
}
export function reloadNature(){
  for(const [k,c] of world.tiles){drop(c);world.tiles.delete(k);emit('unload',c);}
  world.version++;
}
on('rebase',()=>{
  for(const c of world.city.values())place(c);
  for(const c of world.tiles.values())place(c);
  if(inst&&instJob.o.group)place(instJob.o);
  if(far){far.position.set(-O.x,0,-O.z);far.updateMatrix();far.updateMatrixWorld(true);}
  if(ocean)moveWater();
  world.version++;
});
