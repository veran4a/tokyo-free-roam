import {S,DY,CITY_J,warp,unwarp,fd,isEX} from '../world/layout.js';
import {ROADS,ROAD} from '../world/roads.js';
import {nearestRoad,START} from './game.js';

const mid=id=>{const r=ROAD[id],i=r.n>>1;return[r.X[i],r.Z[i],r.Y[i]];};
const pad=(id,name,kind,area)=>{const [x,z,y]=mid(id);return{id,name,kind,area,x,z,y};};
const start=(id,name,kind,area)=>{const p=START.find(s=>s[0]===id)[2]();return{id,name,kind,area,x:p.x,z:p.z,y:p.y,spot:p};};
const at=(id,name,kind,area,x,z)=>({id,name,kind,area,x,z,y:0});
export const PLACES=[
  start('neon','Neon Yokochō','city','tokyo'),
  start('otoyol','Metropol Otoyolu','road','metropol'),
  (()=>{const w=warp(2.5*S,3.5*S);return at('kule','Tokyo Kulesi','tower','tokyo',w[0],w[1]);})(),
  start('cevre','Kuzey Çevre Otoyolu','road','otoyol'),
  pad('p_pa','Kuzey Servis Alanı','service','otoyol'),
  pad('p_pabati','Batı Servis Alanı','service','otoyol'),
  pad('p_orman','Sugi Dinlenme Alanı','rest','orman'),
  pad('p_seyir','Tengu Seyir Terası','view','dag'),
  pad('p_seyir2','Bulut Terası','view','dag'),
  pad('p_koy','Tanbo Köy Meydanı','rest','koy'),
  pad('p_sahil','Umikaze Plaj Otoparkı','rest','sahil'),
  at('liman','Kurohama Limanı','harbour','liman',-650,5350),
  at('kasaba','Umikaze Kasabası','city','umikaze',760,5430),
  at('fener','Fener Burnu','light','umikaze',640,5590)
];
export const AREAS={tokyo:'Tokyo',metropol:'Metropol Otoyolu',otoyol:'Kuzey Çevre Otoyolu',orman:'Sugi Ormanı',dag:'Tengu Dağı',koy:'Tanbo Kırsalı',sahil:'Umikaze Sahili',liman:'Kurohama Limanı',umikaze:'Umikaze Kasabası'};
export const LABELS=[['TOKYO',360,250],['SUGİ ORMANI',330,1900],['TENGU DAĞI',-330,4020],['TANBO KIRSALI',2560,3150],['UMİKAZE SAHİLİ',1150,5650],['KUROHAMA LİMANI',-690,5480],['KUMA GÖLÜ',-640,1500],['BÜYÜK OKYANUS',400,6350]];
export function spotFor(p){
  if(p.spot)return p.spot;
  if(p.id==='kule'){const w=warp(2*S+4,3*S+60);return{x:w[0],z:w[1],y:.1,yaw:Math.atan2(fd(3*S+60),1)};}
  const r=ROAD[p.id];
  if(r&&r.kind==='pad'){const i=r.n>>1;return{x:r.X[i],z:r.Z[i],y:r.Y[i]+.1,yaw:Math.atan2(r.TX[i],r.TZ[i])};}
  return nearestRoad(p.x,p.z,0);
}
