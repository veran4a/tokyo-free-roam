import {FACTORY_PERF,FACTORY_WHEEL,PERF} from './tuning.js';
import {SHAPES,PAINTS} from '../vehicles/shapes.js';

const O=(label,...options)=>({label,options});
export const PARTS={
  frontBumper:O('Ön tampon','Fabrika','Spor','Yarış'),
  splitter:O('Ön splitter','Yok','İnce','Pist','Destekli pist'),
  rearBumper:O('Arka tampon','Fabrika','Spor','Yarış'),
  diffuser:O('Difüzör','Fabrika','Spor kanatçık','Yarış kanatçık'),
  skirts:O('Yan marşpiyel','Fabrika','Karbon bıçak','Yarış'),
  flares:O('Çamurluk genişletme','Yok','Perçinli','Pürüzsüz'),
  wide:O('Geniş gövde','Kapalı','Açık'),
  hood:O('Kaput','Fabrika','Karbon','Havalandırmalı','Karbon havalandırmalı'),
  spoiler:O('Arka spoiler','Yok','Fabrika','Ördek kuyruğu','Dudak','GT kanat','Kuğu boynu kanat','Retro'),
  exhaust:O('Egzoz çıkışı','Fabrika','Çift yuvarlak','Dörtlü','Tek büyük','Köşeli'),
  mirrors:O('Yan ayna','Fabrika','Karbon','Yarış ince'),
  headlights:O('Far tasarımı','Fabrika','Halka','Çizgi','Füme'),
  taillights:O('Stop tasarımı','Fabrika','Boydan çizgi','Füme','Yuvarlak'),
  roof:O('Tavan','Fabrika','Karbon','Siyah','Hava girişli','Portbagaj'),
  tint:O('Cam filmi','Açık','Hafif','Koyu','Limuzin'),
  plate:O('Plaka çerçevesi','Tokyo','Siyah','Yok')
};
export const FINISH=O('Boya tipi','Metalik','Parlak','Mat','Saten','İnci','Renk değiştiren','Karbon fiber','Krom');
export const VINYLS=O('Çizgi ve kaplama','Yok','Çift yarış şeridi','Tek kaydırılmış şerit','Yan şerit','İki tonlu alt','İki tonlu üst','Geçişli','Geometrik','Kamuflaj','Dalga','Sakura');
export const DECALS=O('Çıkartma','Yok','Yarış numarası','Kanji','Garaj logosu');
export const RIMS=O('Jant tasarımı','Çift kol 7','Beş kol','Ağ','Türbin','Derin çanak','Aero disk','On kol','Klasik sekiz');
export const WHEEL_SETS=[
  ['dia','Jant çapı',[-.03,-.015,0,.015,.03],v=>(v>=0?'+':'−')+Math.abs(Math.round(v*66.7))+' inç'],
  ['width','Lastik genişliği',[-.02,0,.02,.04],v=>(v>=0?'+':'−')+Math.abs(Math.round(v*1000))+' mm'],
  ['profile','Lastik profili',[-1,0,1,2],v=>['Çok ince','Fabrika','Kalın','Çok kalın'][v+1]]
];
const CAR_RIM={kurenai:0,vortessa:3,aether:6,falkenrad:2,raijin:1,ashbourne:6,stallard:4,voltaris:5,granvik:1,tsubame:7,zephyr:1,kobachi:3};
const RIM_COLOR={kurenai:'#6d7078',vortessa:'#2a2b30',aether:'#b9bec6',falkenrad:'#3a3c42',raijin:'#c79a4a',ashbourne:'#c9ccd4',stallard:'#8a8d94',voltaris:'#9aa0aa',granvik:'#33353a',tsubame:'#e8e8ea',zephyr:'#1c1d21',kobachi:'#ececf0'};
const CALIPER={kurenai:'#f2b705',vortessa:'#d9121e',aether:'#16c7d6',falkenrad:'#1b5fd0',raijin:'#d9121e',ashbourne:'#a8121e',stallard:'#d9121e',voltaris:'#35d0ff',granvik:'#c9202a',tsubame:'#3a3c42',zephyr:'#d8ff2a',kobachi:'#d9121e'};

export function factoryBuild(id){
  const s=SHAPES[id],p=PAINTS[s.color];
  return{
    v:1,parts:{frontBumper:0,splitter:0,rearBumper:0,diffuser:0,skirts:0,flares:0,wide:0,hood:0,spoiler:s.wing==='none'?0:1,exhaust:0,mirrors:0,headlights:0,taillights:0,roof:0,tint:1,plate:0},
    paint:{finish:id==='tsubame'||id==='kobachi'?1:0,color:p[1],color2:p[2],vinyl:s.stripe?1:s.twoTone?4:0,vinylColor:s.twoTone?'#17181c':'#f2f2f4',decal:0,number:'7',rim:RIM_COLOR[id],caliper:CALIPER[id],accent:'#b01224'},
    plateText:'TK '+(100+id.length*37)+' · '+(10+id.charCodeAt(0)%80),
    wheelF:{...FACTORY_WHEEL,rim:CAR_RIM[id]},wheelR:{...FACTORY_WHEEL,rim:CAR_RIM[id]},ride:0,perf:{...FACTORY_PERF}
  };
}
const num=(v,a,b,d)=>typeof v==='number'&&Number.isFinite(v)?Math.min(b,Math.max(a,v)):d,hex=(v,d)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:d;
export function sanitizeBuild(id,raw){
  const b=factoryBuild(id);
  if(!raw||typeof raw!=='object')return b;
  for(const k in b.parts)b.parts[k]=Math.round(num(raw.parts?.[k],0,PARTS[k].options.length-1,b.parts[k]));
  const p=raw.paint||{};
  b.paint.finish=Math.round(num(p.finish,0,7,b.paint.finish));b.paint.vinyl=Math.round(num(p.vinyl,0,10,b.paint.vinyl));b.paint.decal=Math.round(num(p.decal,0,3,0));
  for(const k of['color','color2','vinylColor','rim','caliper','accent'])b.paint[k]=hex(p[k],b.paint[k]);
  if(typeof p.number==='string')b.paint.number=p.number.slice(0,3);
  if(typeof raw.plateText==='string')b.plateText=raw.plateText.slice(0,12);
  for(const w of['wheelF','wheelR']){const q=raw[w]||{};b[w]={rim:Math.round(num(q.rim,0,7,b[w].rim)),dia:num(q.dia,-.03,.03,0),width:num(q.width,-.02,.04,0),profile:Math.round(num(q.profile,-1,2,0)),camber:num(q.camber,-.12,.02,0),offset:num(q.offset,-.03,.05,0)};}
  b.ride=num(raw.ride,-.05,.10,0);
  for(const k in b.perf)b.perf[k]=Math.round(num(raw.perf?.[k],0,PERF[k].levels.length-1,0));
  return b;
}
export function physicsBuild(b){
  const p=b.parts;
  return{perf:b.perf,wheelF:b.wheelF,wheelR:b.wheelR,ride:b.ride,wide:(p.wide?1:0)+(p.flares?.4:0),aeroParts:(p.splitter?.5*p.splitter:0)*.6+[0,0,.4,.3,1.6,2.2,.8][p.spoiler]+p.diffuser*.4};
}
export const cloneBuild=b=>JSON.parse(JSON.stringify(b));
