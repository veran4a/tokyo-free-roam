import {G,emit} from './state.js';
import {sanitize,DEFAULTS} from './settings.js';
import {CAR,CARS} from '../vehicles/specs.js';
import {factoryBuild,sanitizeBuild,cloneBuild} from '../customization/config.js';

const DB='tokyo-acik-yol',STORE='kayit',KEY='ana',LS='tokyo-acik-yol-yedek';
export const VERSION=1;
export const profile={car:'kurenai',builds:{},favs:[],last:null};
let db=null;
const open=()=>new Promise((a,b)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>a(r.result);r.onerror=()=>b(r.error);r.onblocked=()=>b(new Error('blocked'));});
const tx=(mode,f)=>new Promise((a,b)=>{const t=db.transaction(STORE,mode),r=f(t.objectStore(STORE));t.oncomplete=()=>a(r.result);t.onerror=t.onabort=()=>b(t.error);});
export function snapshot(){
  const v=G.vehicle,ok=v&&!v.broken&&G.spawned;
  if(ok)profile.last={x:v.p.x,y:v.p.y-v.t.cgh,z:v.p.z,yaw:v.yaw};
  return{app:'tokyo-acik-yol',version:VERSION,time:Date.now(),settings:{...G.settings},stats:{...G.stats},discovered:[...G.discovered],marks:G.marks.map(m=>({...m})),target:G.target?{x:G.target.x,z:G.target.z,name:G.target.name}:null,car:profile.car,builds:profile.builds,favs:profile.favs,last:profile.last};
}
const fin=v=>typeof v==='number'&&Number.isFinite(v);
export function restore(d){
  if(!d||typeof d!=='object')return false;
  G.settings=Object.assign(G.settings,sanitize(d.settings));
  for(const k in G.stats)if(fin(d.stats?.[k])&&d.stats[k]>=0)G.stats[k]=d.stats[k];
  if(Array.isArray(d.discovered))for(const k of d.discovered)if(typeof k==='string')G.discovered.add(k);
  if(Array.isArray(d.marks))G.marks=d.marks.filter(m=>m&&fin(m.x)&&fin(m.z)).slice(0,40).map(m=>({x:m.x,z:m.z,name:String(m.name||'İşaret').slice(0,30)}));
  G.target=d.target&&fin(d.target.x)&&fin(d.target.z)?{x:d.target.x,z:d.target.z,name:String(d.target.name||'Hedef').slice(0,40)}:null;
  profile.car=CAR[d.car]?d.car:'kurenai';
  profile.builds={};for(const c of CARS)if(d.builds?.[c.id])profile.builds[c.id]=sanitizeBuild(c.id,d.builds[c.id]);
  profile.favs=Array.isArray(d.favs)?d.favs.filter(f=>f&&CAR[f.car]).slice(0,60).map(f=>({car:f.car,name:String(f.name||'Tasarım').slice(0,30),build:sanitizeBuild(f.car,f.build)})):[];
  const l=d.last;profile.last=l&&fin(l.x)&&fin(l.y)&&fin(l.z)&&fin(l.yaw)?{x:l.x,y:l.y,z:l.z,yaw:l.yaw}:null;
  return true;
}
export async function load(){
  let d=null;
  try{db=await open();d=await tx('readonly',s=>s.get(KEY));}catch(e){console.warn('IndexedDB kullanılamadı, yedek kayıt deneniyor');}
  if(!d)try{d=JSON.parse(localStorage.getItem(LS)||'null');}catch{}
  return restore(d);
}
let busy=false;
export async function save(manual){
  if(busy)return false;
  busy=true;let ok=false;const d=snapshot();
  try{if(db){await tx('readwrite',s=>s.put(d,KEY));ok=true;}}catch(e){}
  if(!ok)try{localStorage.setItem(LS,JSON.stringify(d));ok=true;}catch{}
  busy=false;emit('saved',ok,manual);
  return ok;
}
export async function wipe(){try{localStorage.removeItem(LS);}catch{}if(db)await tx('readwrite',s=>s.delete(KEY)).catch(()=>{});}
export function saveSync(){try{localStorage.setItem(LS,JSON.stringify(snapshot()));}catch{}if(db)try{db.transaction(STORE,'readwrite').objectStore(STORE).put(snapshot(),KEY);}catch{}}
export const exportText=()=>JSON.stringify(snapshot(),null,1);
export function importText(t){const d=JSON.parse(t);if(d?.app!=='tokyo-acik-yol')throw new Error('Bu dosya bu oyunun kaydı değil.');restore(d);return save(true);}
export const buildFor=id=>profile.builds[id]||(profile.builds[id]=factoryBuild(id));
export const setBuildFor=(id,b)=>{profile.builds[id]=cloneBuild(b);};
