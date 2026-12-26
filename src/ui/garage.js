import {G,on,emit} from '../core/state.js';
import {screen,go,toast,ask,header,back} from './ui.js';
import {el,btn,icon,stepper,slider,chips,colorPicker,nf} from './dom.js';
import {PARTS,FINISH,VINYLS,DECALS,RIMS,WHEEL_SETS,factoryBuild,cloneBuild} from '../customization/config.js';
import {PERF} from '../customization/tuning.js';
import {PAINTS} from '../vehicles/shapes.js';
import {CAR} from '../vehicles/specs.js';
import {profile,save,buildFor} from '../core/save.js';
import {applyBuild,clearDamage,RT,orbit,lights,initAudio} from '../core/game.js';
import {specRows} from './menu.js';
import {sfx} from '../audio/audio.js';

let b=null,queued=0;
const pushBuild=()=>{if(queued)return;queued=requestAnimationFrame(()=>{queued=0;applyBuild(b);refreshPerf();});};
const SW=PAINTS.map(p=>[p[0],p[1]]),SMALL=[['Siyah','#121214'],['Beyaz','#f2f2f4'],['Gümüş','#b9bec6'],['Grafit','#3a3c42'],['Bronz','#8a5a2c'],['Altın','#c79a4a'],['Kırmızı','#d9121e'],['Sarı','#f2b705'],['Mavi','#1b5fd0'],['Turkuaz','#16c7d6'],['Yeşil','#35a04a'],['Mor','#7a35c8']];
let refreshPerf=()=>{};
const part=k=>chips(PARTS[k].label,PARTS[k].options,()=>b.parts[k],i=>{b.parts[k]=i;pushBuild();});
const color=(k,l,sw=SMALL)=>colorPicker(l,()=>b.paint[k],v=>{b.paint[k]=v;pushBuild();},sw);
const VIEW={body:[.75,.13,6.2],front:[.55,.08,5.4],rear:[3.6,.12,5.4],wheel:[1.35,.04,4.6],top:[.6,.62,6.4]};
const look=k=>{const v=VIEW[k];orbit.auto=false;const from=[orbit.yaw,orbit.pitch,orbit.dist],t0=performance.now(),d=((v[0]-from[0]+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;const f=()=>{const t=Math.min(1,(performance.now()-t0)/600),q=t*t*(3-2*t);orbit.yaw=from[0]+d*q;orbit.pitch=from[1]+(v[1]-from[1])*q;orbit.dist=from[2]+(v[2]-from[2])*q;if(t<1&&G.mode==='garage')requestAnimationFrame(f);};f();};
const TABS={
  boya:['Boya','drop','body',()=>[chips(FINISH.label,FINISH.options,()=>b.paint.finish,i=>{b.paint.finish=i;pushBuild();}),color('color','Gövde rengi',SW),color('color2','İkinci renk (inci, renk değiştiren, iki ton)',SW),chips(VINYLS.label,VINYLS.options,()=>b.paint.vinyl,i=>{b.paint.vinyl=i;pushBuild();}),color('vinylColor','Şerit ve kaplama rengi'),chips(DECALS.label,DECALS.options,()=>b.paint.decal,i=>{b.paint.decal=i;pushBuild();}),text('Yarış numarası',2,()=>b.paint.number,v=>{b.paint.number=v.replace(/\D/g,'')||'7';if(!b.paint.decal)b.paint.decal=1;pushBuild();}),color('accent','İç döşeme rengi')]],
  on:['Ön','body','front',()=>['frontBumper','splitter','hood','headlights','mirrors'].map(part)],
  arka:['Arka','body','rear',()=>[...['rearBumper','diffuser','spoiler','exhaust','taillights','plate'].map(part),text('Plaka yazısı',12,()=>b.plateText,v=>{b.plateText=v;pushBuild();})]],
  yan:['Yan','body','body',()=>['skirts','flares','wide','roof','tint'].map(part)],
  jant:['Jant ve lastik','wheel','wheel',()=>{
    const out=[];
    for(const [w,l] of[['wheelF','Ön'],['wheelR','Arka']]){
      out.push(chips(l+' '+RIMS.label.toLowerCase(),RIMS.options,()=>b[w].rim,i=>{b[w].rim=i;pushBuild();}));
      out.push(el('div.pair',WHEEL_SETS.map(([k,n,o,f])=>stepper(l+' '+n.toLowerCase(),o.map(v=>[v,f(v)]),()=>o.reduce((a,v)=>Math.abs(v-b[w][k])<Math.abs(a-b[w][k])?v:a,o[0]),v=>{b[w][k]=v;pushBuild();})),slider(l+' kamber açısı',-7,1,.5,()=>Math.round(b[w].camber*57.3*2)/2,v=>{b[w].camber=v/57.3;pushBuild();},v=>nf(v,1)+'°'),slider(l+' ofset',-30,50,5,()=>Math.round(b[w].offset*1000),v=>{b[w].offset=v/1000;pushBuild();},v=>(v>0?'+':'')+v+' mm')));
    }
    out.push(btn('Ön ayarları arkaya kopyala',()=>{b.wheelR={...b.wheelF};pushBuild();sync();},{icon:'check'}),slider('Sürüş yüksekliği',-50,100,5,()=>Math.round(b.ride*1000),v=>{b.ride=v/1000;pushBuild();},v=>(v>0?'+':'')+v+' mm'),color('rim','Jant rengi'),color('caliper','Fren kaliperi rengi'));
    return out;
  }],
  performans:['Performans','bolt','body',()=>Object.entries(PERF).map(([k,p])=>chips(p.label,p.levels.map(l=>l[0]),()=>b.perf[k],i=>{b.perf[k]=i;pushBuild();}))]
};
function text(label,max,get,set){
  const i=el('input',{type:'text',maxlength:max,'aria-label':label,onchange:()=>{set(i.value.trim());r.sync();}}),r=el('div.row',el('span.lab',label),el('span.ctl',i));r.sync=()=>{i.value=get();};return r;
}
let sync=()=>{};
export function buildTune(){
  const body=el('div.scroll'),tabs=el('div.tabs',{role:'tablist'}),stats=el('div.stats'),title=header('Modifiye','');let cur='boya',ctl=[];
  const base={};
  const open=k=>{cur=k;const t=TABS[k];ctl=t[3]();body.replaceChildren(...ctl);body.scrollTop=0;for(const q of tabs.children)q.setAttribute('aria-selected',q.dataset.k===k);look(t[2]);};
  tabs.append(...Object.entries(TABS).map(([k,t])=>{const q=btn(t[0],()=>open(k),{cls:'tab'});q.dataset.k=k;q.setAttribute('role','tab');return q;}));
  sync=()=>{const all=n=>{n.sync?.();for(const c of n.children||[])all(c);};all(body);};
  refreshPerf=()=>{
    const {p,rows}=specRows(profile.car,b);stats.replaceChildren(...rows);
    if(base.p)[['top',1],['t100',-1],['power',1],['mass',-1],['grip',1],['brake',-1]].forEach(([k,s],i)=>{const d=(p[k]-base.p[k])*s,r=Math.abs(p[k]/base.p[k]-1);if(r>.004)stats.children[i].classList.add(d>0?'up':'down');});
  };
  const e=el('section.panel.righty.tune',title,tabs,body,el('footer',stats,el('div.acts',btn('Fabrika ayarı',()=>ask(CAR[profile.car].name+' fabrika haline dönecek. Favori tasarımların kalır.','Fabrikaya dön',()=>{b=factoryBuild(profile.car);applyBuild(b);sync();refreshPerf();toast('Araç fabrika haline döndü');}),{cls:'b.ghost'}),btn('Favorilere ekle',()=>{addFav();},{icon:'star'}),btn('Tamam',()=>{save();emit('escape');},{cls:'b.main',icon:'check'}))));
  screen('tune',{el:e,enter(){b=cloneBuild(buildFor(profile.car));base.p=specRows(profile.car,factoryBuild(profile.car)).p;title.querySelector('h1').textContent=CAR[profile.car].name;title.querySelector('p')?.remove();RT.orbitSide=.30;open(cur);refreshPerf();},leave(){if(queued){cancelAnimationFrame(queued);queued=0;applyBuild(b);}save();}});
}
function addFav(){
  const n=profile.favs.filter(f=>f.car===profile.car).length+1;
  profile.favs.push({car:profile.car,name:CAR[profile.car].name+' '+n,build:cloneBuild(b||buildFor(profile.car))});save();toast('Tasarım favorilere eklendi');
}
export function buildGarage(){
  const info=el('div.stats'),favs=el('div.favs'),cond=el('p.small'),title=header('Garaj','Fareyle sürükleyerek aracın etrafında dön, tekerlekle yaklaş.');
  const list=()=>{
    const L=profile.favs.map((f,i)=>[f,i]).filter(([f])=>f.car===profile.car);
    favs.replaceChildren(...(L.length?L.map(([f,i])=>{const n=el('input',{type:'text',maxlength:30,'aria-label':'Tasarım adı',onchange:()=>{f.name=n.value.trim()||'Tasarım';n.value=f.name;save();}});n.value=f.name;return el('div.fav',el('i',{style:`background:linear-gradient(135deg,${f.build.paint.color} 55%,${f.build.paint.rim} 55%)`}),n,btn('Uygula',()=>{b=cloneBuild(f.build);applyBuild(b);refresh();save();}),btn('',()=>{profile.favs.splice(i,1);list();save();},{cls:'b.icon',icon:'trash',aria:'Tasarımı sil'}));}):[el('p.small','Bu araç için kayıtlı tasarım yok. Aracı düzenleyip buradan saklayabilirsin.')]));
  };
  const refresh=()=>{info.replaceChildren(...specRows(profile.car).rows);title.querySelector('h1').textContent=CAR[profile.car].name;const d=RT.scr>.02||RT.dents,k=RT.dirt+RT.mud>.12;cond.textContent=d&&k?'Araç hasarlı ve kirli.':d?'Araç hasarlı.':k?'Araç kirli.':'Araç temiz ve sağlam.';list();};
  const eng=btn('Motor',()=>{initAudio();lights.engine=!lights.engine;if(lights.engine)sfx.start();toast(lights.engine?'Motor çalıştı':'Motor kapandı');});
  const e=el('section.panel.righty',title,el('div.scroll',info,cond,el('div.acts',btn('Tamir et',()=>{const {dirt,mud}=RT;clearDamage();RT.dirt=dirt;RT.mud=mud;sfx.metal(.5);refresh();toast('Araç tamir edildi');},{icon:'wrench'}),btn('Yıka',()=>{RT.dirt=RT.mud=0;emit('damage');sfx.wash();refresh();toast('Araç yıkandı');},{icon:'drop'}),eng,btn('Farlar',()=>{lights.auto=false;lights.head=!lights.head;})),el('h3','Favori tasarımlar'),favs,el('div.acts',btn('Bu tasarımı sakla',()=>{b=cloneBuild(buildFor(profile.car));addFav();list();},{icon:'star'}))),el('footer',el('div.acts',btn('Araç değiştir',()=>go('cars'),{icon:'car'}),(()=>{const q=btn('Modifiye et',()=>go('tune'),{cls:'b.main',icon:'wrench'});q.dataset.first='';return q;})())));
  screen('garage',{el:e,enter(){RT.orbitSide=.30;orbit.auto=true;orbit.dist=6.2;orbit.pitch=.13;refresh();},leave(){lights.auto=true;if(!lights.engine)lights.engine=true;}});
  on('damage',()=>{});
}
