import {G,emit} from '../core/state.js';
import {screen,toast,header,ask} from './ui.js';
import {el,btn,stepper,slider,toggle,nf} from './dom.js';
import {PROFILES,PROFILE_ORDER,profileValues,matchProfile,DEFAULTS} from '../core/settings.js';
import {ACTIONS,keyName,bindingOf,bind,captureKey,rebuildKeys,pad} from '../core/input.js';
import {applyGraphics,post,RT} from '../core/game.js';
import {volumes} from '../audio/audio.js';
import {gpuName,MAX_ANISO} from '../graphics/gfx.js';
import {save} from '../core/save.js';
import {weatherStep,timeStep,FLOW,aidStep} from './menu.js';

const s=()=>G.settings;
let rows=[],timer=0,loaded=null;
const pending=new Set();
const gfx=(k,v)=>{s()[k]=v;s().profile=matchProfile(s());pending.add(k);clearTimeout(timer);timer=setTimeout(flush,140);rows.forEach(r=>r.sync?.());};
const flush=()=>{clearTimeout(timer);if(!pending.size)return;const k=[...pending];pending.clear();applyGraphics(k);};
const pick=(label,key,opts,note)=>stepper(label,opts,()=>s()[key],v=>gfx(key,v),{note});
const plain=(label,key,opts,note)=>stepper(label,opts,()=>s()[key],v=>{s()[key]=v;},{note});
const tog=(label,key,note,f)=>toggle(label,()=>!!s()[key],v=>{s()[key]=v;f?.();},{note});
const pct=v=>'%'+Math.round(v*100);
const H=t=>el('h3',t);
const TABS={
  Grafik:()=>[
    H('Genel'),
    stepper('Kalite profili',PROFILE_ORDER.map(k=>[k,PROFILES[k].label]),()=>s().profile,k=>{Object.assign(s(),profileValues(k));s().profile=k;for(const q in profileValues(k))pending.add(q);flush();rows.forEach(r=>r.sync?.());},{other:'Özel',note:'Tek tek değiştirdiğin her ayar profili Özel yapar.'}),
    toggle('Tam ekran',()=>!!document.fullscreenElement,v=>{v?document.documentElement.requestFullscreen?.().catch(()=>toast('Tarayıcı tam ekrana izin vermedi')):document.exitFullscreen?.();}),
    pick('Çözünürlük','resolution',[['native','Ekranın kendi çözünürlüğü'],['2160','2160p'],['1440','1440p'],['1080','1080p'],['900','900p'],['720','720p']],'Ekranından büyük bir değer seçilirse ekranın kendi çözünürlüğü kullanılır.'),
    slider('Çizim ölçeği',50,150,5,()=>Math.round(s().scale*100),v=>gfx('scale',v/100),v=>'%'+v+'  '+post.view.w+'×'+post.view.h),
    toggle('Dinamik çözünürlük',()=>s().dynamic,v=>{s().dynamic=v;},{note:'Açıkken kare hızı düşerse çizim ölçeği kendiliğinden azalır. O anki ölçek kare hızı göstergesinde yazar.'}),
    plain('Dinamik çözünürlük hedefi','dynamicTarget',[60,75,90,120,144,165,180,240].map(v=>[v,v+' FPS'])),
    plain('Kare hızı sınırı','fps',[[0,'Sınırsız'],...[30,60,90,120,144,165,180,240].map(v=>[v,v+' FPS'])]),
    tog('Dikey eşitleme','vsync','Kapalıyken oyun ekran hızını beklemeden kare üretir. Ekrana yansıtma zamanını yine tarayıcı belirler.'),
    H('Ayrıntı'),
    pick('Doku kalitesi','texture',[[.25,'Düşük'],[.5,'Orta'],[1,'Yüksek']],'Oyunu yeniden açınca uygulanır.'),
    pick('Doku netliği (anizotropi)','aniso',[1,2,4,8,16].filter(v=>v<=MAX_ANISO).map(v=>[v,v+'x'])),
    pick('Görüş mesafesi (şehir)','view',[[1.9,'Çok yakın'],[2.5,'Yakın'],[3.2,'Orta'],[3.9,'Uzak'],[4.7,'Çok uzak'],[5.4,'En uzak']]),
    pick('Görüş mesafesi (doğa)','nature',[[560,'560 m'],[760,'760 m'],[950,'950 m'],[1150,'1150 m'],[1350,'1350 m'],[1600,'1600 m']]),
    pick('Araç ayrıntısı','carDetail',[[0,'Düşük'],[1,'Orta'],[2,'Yüksek']],'Trafik araçlarının ayrıntılı çizildiği mesafeyi belirler.'),
    pick('Çevre ayrıntısı','envDetail',[[0,'Düşük'],[1,'Orta'],[2,'Yüksek'],[3,'En yüksek']]),
    pick('Ağaç yoğunluğu','trees',[[.35,'Seyrek'],[.55,'Az'],[.75,'Orta'],[.9,'Sık'],[1,'Tam']]),
    pick('Ayrıntılı ağaç mesafesi','treeDist',[70,105,140,170,210,270].map(v=>[v,v+' m'])),
    pick('Ot yoğunluğu','grass',[[0,'Kapalı'],[4000,'Seyrek'],[10000,'Orta'],[18000,'Sık'],[28000,'Çok sık'],[42000,'En sık']]),
    H('Işık ve efekt'),
    pick('Gölge kalitesi','shadow',[[0,'Kapalı'],[1024,'Düşük'],[2048,'Orta'],[4096,'Yüksek']]),
    pick('Gölge mesafesi','shadowDist',[50,55,70,80,90,110,150].map(v=>[v,v+' m'])),
    pick('Islak zemin yansıması','mirror',[[0,'Kapalı'],[.5,'Düşük'],[.6,'Orta'],[.8,'Yüksek'],[1,'Tam çözünürlük']]),
    pick('Araç yansıması güncellemesi','cube',[[0,'Kapalı'],[1,'Seyrek'],[2,'Sık'],[3,'Her kare']]),
    pick('Ortam gölgelemesi (AO)','ao',[[0,'Kapalı'],[1,'Düşük'],[2,'Orta'],[3,'Yüksek']]),
    pick('Kenar yumuşatma','aa',[['none','Kapalı'],['fxaa','FXAA'],['msaa2','MSAA 2x'],['msaa4','MSAA 4x'],['msaa8','MSAA 8x']]),
    pick('Parlama (bloom)','bloom',[[0,'Kapalı'],[.5,'Az'],[1,'Normal'],[1.5,'Fazla']]),
    pick('Hareket bulanıklığı','motion',[[0,'Kapalı'],[.5,'Az'],[1,'Normal'],[1.6,'Fazla']]),
    pick('Hacimsel ışık','volumetric',[[0,'Kapalı'],[1,'Açık'],[2,'Yüksek']]),
    pick('Sis kalitesi','fogQ',[[0,'Basit'],[1,'Yükseklik sisi'],[2,'Dalgalı yükseklik sisi']]),
    pick('Parçacık yoğunluğu','particles',[[.35,'Az'],[.6,'Orta'],[.8,'Normal'],[1,'Yüksek'],[1.4,'En yüksek']]),
    pick('Yağmur yoğunluğu','rain',[[.35,'Az'],[.6,'Orta'],[.8,'Normal'],[1,'Yüksek'],[1.3,'En yüksek']]),
    toggle('Lastik izleri',()=>!!s().skid,v=>gfx('skid',v?1:0)),
    H('Hava ve zaman'),weatherStep(),toggle('Hava kendiliğinden değişsin',()=>s().autoWeather,v=>{s().autoWeather=v;}),timeStep(),plain('Zaman akışı','timeFlow',FLOW),
    el('p.small','Ekran kartı: '+(gpuName||'tarayıcı bildirmiyor'))
  ],
  Sürüş:()=>[
    aidStep(),tog('ABS','abs','Frende tekerin kilitlenmesini önler.'),tog('Çekiş kontrolü (TCS)','tcs'),tog('Denge kontrolü (ESP)','esp'),
    slider('Direksiyon yardımı',0,1,.05,()=>s().steerAssist,v=>{s().steerAssist=v;},pct,{note:'Yüksek hızda direksiyon açısını lastiğin taşıyabileceği kadar tutar.'}),
    slider('Drift yardımı',0,1,.05,()=>s().driftAssist,v=>{s().driftAssist=v;},pct),slider('Direksiyon hassasiyeti',.5,1.6,.05,()=>s().steerSens,v=>{s().steerSens=v;},pct,{note:'Düşük değer daha yumuşak, yüksek değer daha sert döndürür.'}),
    tog('Sürüşte fareyi kilitle','mouseLock','İmleç gizlenir, yanlışlıkla başka yere tıklanmaz. Esc serbest bırakır.'),
    toggle('Manuel vites',()=>s().manual,v=>{s().manual=v;}),tog('Görsel hasar ve kir','damage','Sürüşü etkilemez.',()=>emit('damage')),
    H('Kamera'),slider('Görüş açısı',45,85,1,()=>s().fov,v=>{s().fov=v;},v=>v+'°'),slider('Kamera sarsıntısı',0,1.5,.1,()=>s().shake,v=>{s().shake=v;},pct),tog('Dikey bakışı ters çevir','invertLook')
  ],
  Kontroller:()=>[
    el('p.small','Değiştirmek istediğin tuşa tıkla, sonra yeni tuşa bas. Esc iptal eder. Yön tuşları her zaman çalışır.'),
    el('div.keys',Object.keys(ACTIONS).map(a=>{const q=el('button.keyb',{type:'button',onclick:()=>{q.textContent='Bir tuşa bas';q.classList.add('wait');captureKey(c=>{q.classList.remove('wait');if(c)bind(a,c);rows.forEach(r=>r.sync?.());save();});}}),r=el('div.row',el('span.lab',ACTIONS[a][0]),el('span.ctl',q));r.sync=()=>{q.textContent=keyName(bindingOf(a));};r.sync();return r;})),
    btn('Varsayılan tuşlara dön',()=>{s().keys=null;rebuildKeys();rows.forEach(r=>r.sync?.());},{icon:'reset'}),
    H('Oyun kolu'),el('p.small',pad.on?'Bağlı: '+pad.name:'Bağlı oyun kolu yok. Kolu takıp bir tuşuna bas.'),
    tog('Titreşim','rumble'),slider('Ölü bölge',.02,.35,.01,()=>s().deadzone,v=>{s().deadzone=v;},pct),
    el('dl.padmap',[['Sağ / sol tetik','Gaz / fren'],['Sol çubuk','Direksiyon'],['Sağ çubuk','Etrafa bak'],['A','El freni'],['X veya B','Nitro'],['Y','Kamera'],['RB / LB','Vites artır / düşür'],['Sağ çubuğa bas','Geriye bak'],['Sol çubuğa bas','Korna'],['Yön ↑ / ↓','Far / dörtlü'],['Yön ← / →','Sinyaller'],['Görünüm','Harita'],['Menü','Duraklat']].map(([a,q])=>el('div',el('dt',a),el('dd',q))))
  ],
  Ses:()=>[['volMaster','Genel'],['volEngine','Motor'],['volAmbient','Çevre'],['volTraffic','Trafik'],['volFx','Efektler']].map(([k,l])=>slider(l,0,1,.05,()=>s()[k],v=>{s()[k]=v;volumes();},pct)).concat(tog('Sesi kapat','mute','',volumes)),
  Gösterge:()=>[tog('Göstergeyi göster','hud'),plain('Hız göstergesi','gauge',[['both','Analog ve dijital'],['digital','Yalnız dijital'],['analog','Yalnız analog']]),plain('Hız birimi','units',[['kmh','km/sa'],['mph','mil/sa']]),tog('Kare hızını göster','showFps')]
};
export function buildSettings(){
  const body=el('div.scroll'),tabs=el('div.tabs',{role:'tablist'});let cur='Grafik';
  const collect=n=>{const o=[];const w=q=>{if(q.sync)o.push(q);for(const c of q.children||[])w(c);};w(n);return o;};
  const open=k=>{cur=k;body.replaceChildren(...TABS[k]());rows=collect(body);body.scrollTop=0;for(const q of tabs.children)q.setAttribute('aria-selected',q.textContent===k);};
  tabs.append(...Object.keys(TABS).map(k=>{const q=btn(k,()=>open(k),{cls:'tab'});q.setAttribute('role','tab');return q;}));
  screen('settings',{el:el('section.panel.lefty.wide',header('Ayarlar'),tabs,body),enter(){loaded??=s().texture;open(cur);RT.orbitSide=-.38;},leave(){flush();save();if(s().texture!==loaded)toast('Doku kalitesi oyunu yeniden açınca uygulanacak',4200);}});
  document.addEventListener('fullscreenchange',()=>rows.forEach(r=>r.sync?.()));
}
