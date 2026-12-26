import {G,on,emit} from '../core/state.js';
import {screen,go,back,drive,travel,toast,ask,header,setBase,getBase} from './ui.js';
import {el,btn,icon,stepper,toggle,slider,nf,fmtKm,fmtTime} from './dom.js';
import {CARS,CAR,driveName} from '../vehicles/specs.js';
import {performance as perf} from '../customization/tuning.js';
import {physicsBuild} from '../customization/config.js';
import {profile,save,buildFor} from '../core/save.js';
import {selectCar,START,RT,orbit,pickWeather,initAudio,lights} from '../core/game.js';
import {WEATHER,TIMES} from '../graphics/sky.js';
import {LEVELS,clearTraffic} from '../traffic/traffic.js';
import {PLACES,AREAS} from '../core/places.js';
import {hypot} from '../core/math.js';
import {sfx} from '../audio/audio.js';

const statBar=(l,v,k,t)=>el('div.stat',el('span',l),el('b',t),el('i',{style:`--v:${Math.round(Math.min(1,Math.max(.03,k))*100)}%`}));
export function specRows(id,build=buildFor(id)){
  const s=CAR[id],p=perf(s,physicsBuild(build));
  return{p,rows:[statBar('Azami hız',p.top,(p.top-150)/260,nf(p.top)+' km/sa'),statBar('0–100',p.t100,(9-p.t100)/7,nf(p.t100,1)+' sn'),statBar('Güç',p.power,p.power/1300,nf(p.power)+' bg'),statBar('Ağırlık',p.mass,(2600-p.mass)/1800,nf(p.mass)+' kg'),statBar('Yol tutuş',p.grip,(p.grip-.8)/1,nf(p.grip,2)+' g'),statBar('Fren 100–0',p.brake,(48-p.brake)/24,nf(p.brake)+' m')]};
}
const nextWeather=()=>Object.entries(WEATHER).map(([k,w])=>[k,w.label]);
const nearTime=()=>TIMES.reduce((a,t)=>{const d=Math.abs((G.settings.hour-t[2]+36)%24-12);return d<a[1]?[t[0],d]:a;},['',9])[0];
export const timeStep=()=>stepper('Saat',TIMES.map(t=>[t[0],t[1]]),nearTime,k=>{G.settings.hour=TIMES.find(t=>t[0]===k)[2];RT.envAll=true;});
export const weatherStep=()=>stepper('Hava',nextWeather,()=>G.settings.weather,k=>pickWeather(k,true));
export const FLOW=[[0,'Sabit'],[24,'Yavaş (1 saatte 1 gün)'],[72,'Orta (20 dakikada 1 gün)'],[288,'Hızlı (5 dakikada 1 gün)']];
const AIDS={easy:['Başlangıç',{abs:true,tcs:true,esp:true,steerAssist:1,driftAssist:1,manual:false}],mid:['Dengeli',{abs:true,tcs:true,esp:true,steerAssist:1,driftAssist:.7,manual:false}],pro:['Usta',{abs:true,tcs:true,esp:false,steerAssist:.6,driftAssist:.35,manual:false}],sim:['Desteksiz',{abs:false,tcs:false,esp:false,steerAssist:.25,driftAssist:0,manual:true}]};
export const aidStep=()=>stepper('Sürüş yardımları',Object.entries(AIDS).map(([k,v])=>[k,v[0]]),()=>Object.keys(AIDS).find(k=>Object.entries(AIDS[k][1]).every(([a,b])=>G.settings[a]===b)),k=>Object.assign(G.settings,AIDS[k][1]),{other:'Özel'});

export async function resume(){
  initAudio();const l=profile.last,v=G.vehicle;
  if(l&&hypot(l.x-v.p.x,l.z-v.p.z)>60)await travel({...l,keepY:true},'Kaldığın yer');
  drive();
}
export function buildHome(){
  const name=el('strong'),meta=el('span'),nums=el('dl');
  const items=[['Devam Et','play',resume],['Serbest Sürüş','road',()=>go('setup')],['Araç Seçimi','car',()=>go('cars')],['Garaj','garage',()=>go('garage')],['Modifiye','wrench',()=>go('tune')],['Dünya Haritası','map',()=>go('map')],['Fotoğraf Modu','camera',()=>go('photo')],['Ayarlar','gear',()=>go('settings')],['Performans Testi','bench',()=>go('bench')]];
  const nav=el('nav',{'aria-label':'Ana menü'},items.map(([t,i,f],k)=>{const b=btn(t,f,{cls:'item',icon:i});if(!k)b.dataset.first='';return b;}));
  const e=el('section.home',el('div.left',el('h1','Tokyo',el('br'),'Serbest Sürüş'),nav,btn('İstatistikler ve kayıt',()=>go('stats'),{cls:'link'})),el('div.who',name,meta,nums));
  const sync=()=>{const c=CAR[profile.car],{p}=specRows(profile.car);name.textContent=c.name;meta.textContent=c.kind;nums.replaceChildren(...[['Güç',nf(p.power)+' bg'],['Azami',nf(p.top)+' km/sa'],['0–100',nf(p.t100,1)+' sn'],['Çekiş',driveName(c)]].flatMap(([a,b])=>[el('div',el('dt',a),el('dd',b))]));};
  screen('home',{el:e,enter(){sync();orbit.auto=true;orbit.dist=6.6;orbit.pitch=.10;RT.orbitSide=-.34;}});
  on('car',sync);on('build',sync);
}
export function buildSetup(){
  let start='neon';
  const rows=[stepper('Araç',CARS.map(c=>[c.id,c.name]),()=>profile.car,k=>selectCar(k)),stepper('Başlangıç bölgesi',START.map(s=>[s[0],s[1]]),()=>start,k=>{start=k;}),stepper('Trafik',LEVELS.map(l=>[l.id,l.label]),()=>G.settings.traffic,k=>{G.settings.traffic=k;clearTraffic();}),weatherStep(),toggle('Hava kendiliğinden değişsin',()=>G.settings.autoWeather,v=>{G.settings.autoWeather=v;}),timeStep(),stepper('Zaman akışı',FLOW,()=>G.settings.timeFlow,k=>{G.settings.timeFlow=k;}),aidStep(),toggle('Görsel hasar ve kir',()=>G.settings.damage,v=>{G.settings.damage=v;emit('damage');})];
  const e=el('section.panel.lefty',header('Serbest Sürüş','Yarış yok, süre yok. Nereden istersen başla.'),el('div.scroll',rows),el('footer',(()=>{const b=btn('Sürüşe Başla',async()=>{initAudio();const s=START.find(q=>q[0]===start);G.settings.start=start;await travel(s[2](),s[1]);drive();save();},{cls:'b.main.big',icon:'play'});b.dataset.first='';return b;})()));
  screen('setup',{el:e,enter(){start=START.some(s=>s[0]===G.settings.start)?G.settings.start:'neon';rows.forEach(r=>r.sync());RT.orbitSide=-.34;orbit.auto=true;}});
}
export function buildCars(){
  const list=el('div.cars',{role:'listbox','aria-label':'Araçlar'}),info=el('div.info');
  const bs=CARS.map(c=>{const b=el('button.carb',{type:'button',role:'option',onclick:()=>{if(profile.car!==c.id){sfx.ui(1);selectCar(c.id);sync();}}},el('b',c.name),el('span',c.kind));b.dataset.id=c.id;return b;});list.append(...bs);
  const sync=()=>{bs.forEach(b=>{const s=b.dataset.id===profile.car;b.setAttribute('aria-selected',s);if(s)b.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'});});const c=CAR[profile.car],{rows}=specRows(c.id);info.replaceChildren(el('h2',c.name),el('p',c.tag),el('div.stats',rows),el('p.small',driveName(c)+' · '+(c.electric?'Elektrikli':c.gears.length+' ileri vites')+' · '+nf(c.redline)+' dev/dk'));};
  const e=el('section.pick',header('Araç Seçimi','12 araç, hepsi baştan açık.'),info,list,el('footer',btn('Modifiye et',()=>go('tune'),{icon:'wrench'}),btn('Bu araçla sür',()=>{save();initAudio();getBase()==='pause'?drive():go('setup');},{cls:'b.main',icon:'play'})));
  screen('cars',{el:e,enter(){sync();RT.orbitSide=0;orbit.dist=6.8;orbit.pitch=.13;orbit.auto=true;}});
}
export function buildPause(){
  const items=[['Sürüşe dön','play',()=>drive()],['Dünya Haritası','map',()=>go('map')],['Aracı yola koy','reset',()=>{emit('action','reset');drive();}],['Araç Seçimi','car',()=>go('cars')],['Garaj','garage',()=>go('garage')],['Modifiye','wrench',()=>go('tune')],['Fotoğraf Modu','camera',()=>go('photo')],['Ayarlar','gear',()=>go('settings')],['Ana menü','exit',()=>{save();setBase('home');go('home');}]];
  const quick=[weatherStep(),timeStep(),stepper('Trafik',LEVELS.map(l=>[l.id,l.label]),()=>G.settings.traffic,k=>{G.settings.traffic=k;clearTraffic();})];
  const nav=el('nav',{'aria-label':'Duraklatma menüsü'},items.map(([t,i,f],k)=>{const b=btn(t,f,{cls:'item',icon:i});if(!k)b.dataset.first='';return b;}));
  screen('pause',{el:el('section.home.pause',el('div.left',el('h1','Duraklatıldı'),nav),el('div.quick',quick)),enter(){quick.forEach(q=>q.sync());}});
}
export function buildStats(){
  const dl=el('dl.big'),list=el('div.found'),file=el('input',{type:'file',accept:'.json,application/json',hidden:true});
  const sync=()=>{const s=G.stats;dl.replaceChildren(...[['Toplam mesafe',fmtKm(s.distance)],['Sürüş süresi',fmtTime(s.playTime)],['En yüksek hız',nf(s.topSpeed)+' km/sa'],['En iyi drift',nf(s.bestDrift)+' puan'],['En uzun drift süresi',nf(s.bestDriftTime,1)+' sn'],['En uzun drift mesafesi',fmtKm(s.bestDriftDist)],['Zıplama',nf(s.jumps)],['En uzun havada kalış',nf(s.longestAir,1)+' sn'],['Kırılan nesne',nf(s.broken)]].map(([a,b])=>el('div',el('dt',a),el('dd',b))));list.replaceChildren(...Object.entries(AREAS).map(([k,n])=>el('span'+(G.discovered.has(k)?'.on':''),n)));};
  file.addEventListener('change',async()=>{const f=file.files[0];file.value='';if(!f)return;try{const m=await import('../core/save.js');await m.importText(await f.text());emit('imported');sync();toast('Kayıt içe aktarıldı');}catch(e){toast('Dosya okunamadı: '+(e.message||'geçersiz kayıt'));}});
  const e=el('section.panel.lefty',header('İstatistikler ve kayıt','Oyun kendiliğinden kaydedilir. Kayıt bu tarayıcıda durur.'),el('div.scroll',dl,el('h3','Keşfedilen bölgeler'),list,el('h3','Kayıt dosyası'),el('div.acts',btn('Şimdi kaydet',()=>save(true),{icon:'save'}),btn('Dışa aktar',async()=>{const m=await import('../core/save.js'),d=await import('./dom.js');d.download('tokyo-kayit.json',m.exportText());}),btn('İçe aktar',()=>file.click()),file),el('div.acts',btn('Kaydı sil',()=>ask('Araç tasarımların, istatistiklerin ve ayarların silinecek. Bu geri alınamaz.','Kaydı sil',()=>emit('wipe')),{cls:'b.danger',icon:'trash'}))));
  screen('stats',{el:e,enter:sync});
}
