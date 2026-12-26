import {G,emit} from '../core/state.js';
import {screen,header,toast} from './ui.js';
import {el,btn,nf,download} from './dom.js';
import {STAGES,runBenchmark,bench,hz} from '../core/benchmark.js';
import {PROFILES,PROFILE_ORDER,profileValues,matchProfile} from '../core/settings.js';
import {applyGraphics,RT,orbit,post} from '../core/game.js';
import {gpuName} from '../graphics/gfx.js';
import {save} from '../core/save.js';

let last=null;
export const lastResult=()=>last;
export function buildBench(){
  const body=el('div.scroll'),foot=el('footer'),live=el('div.live'),e=el('section.panel.lefty.wide.bench',header('Performans Testi','Yedi sahnede gerçek kare sürelerini ölçer. Yaklaşık 90 saniye sürer.'),body,foot);
  const intro=()=>{body.replaceChildren(el('ol.stages',STAGES.map(s=>el('li',s[0]))),el('p.small','Test seçili grafik ayarlarıyla ('+(PROFILES[matchProfile(G.settings)]?.label||'Özel')+') çalışır. Doğru sonuç için kare hızı sınırı, dikey eşitleme ve dinamik çözünürlük test boyunca kapatılır, sonra eski haline döner. Yükleme süreleri ölçüme katılmaz.'));const b=btn('Testi başlat',run,{cls:'b.main.big',icon:'bench'});foot.replaceChildren(el('div.acts',b));b.focus();};
  const run=async()=>{
    e.classList.add('run');body.replaceChildren(live);foot.replaceChildren(el('div.acts',btn('Testi durdur',()=>{bench.abort=true;},{cls:'b.ghost'})));
    let r=null;try{r=await runBenchmark((q,n,t)=>{live.replaceChildren(el('b',q<0?'Sonuçlar hazırlanıyor':`${q+1} / ${STAGES.length}  ${n}`),el('span',q<0?'':t));});}catch(err){console.error(err);toast('Test tamamlanamadı');}
    e.classList.remove('run');G.mode='menu';RT.orbitSide=-.38;orbit.auto=true;
    if(!r){intro();return;}last=r;show(r,await hz());
  };
  const show=(r,H)=>{
    const cv=el('canvas',{width:1040,height:260,role:'img','aria-label':`Kare süresi grafiği, ortalama ${nf(r.ms,1)} milisaniye`}),x=cv.getContext('2d'),T=r.times,cap=Math.max(20,Math.min(50,[...T].sort((a,b)=>b-a)[Math.floor(T.length*.002)]*1.2)),Y=v=>232-Math.min(v,cap)/cap*212;
    x.font='20px Bahnschrift,"Segoe UI",sans-serif';x.fillStyle='#b4a9bb';x.strokeStyle='#3a3242';
    for(const g of[1000/144,1000/60,1000/30]){if(g>cap)continue;x.beginPath();x.moveTo(110,Y(g));x.lineTo(1040,Y(g));x.stroke();x.fillText(nf(g,1)+' ms',4,Y(g)+7);}
    const N=930;x.strokeStyle='#f3a6c4';x.lineWidth=2;x.beginPath();for(let i=0;i<N;i++){const a=Math.floor(i/N*T.length),b=Math.max(a+1,Math.floor((i+1)/N*T.length));let m=0;for(let k=a;k<b;k++)m=Math.max(m,T[k]);i?x.lineTo(110+i,Y(m)):x.moveTo(110+i,Y(m));}x.stroke();
    const row=(a,b)=>el('div',el('dt',a),el('dd',b)),i=PROFILE_ORDER.indexOf(r.profile);
    let tip,to=null;
    if(!r.done)tip='Test yarıda durduruldu, bu yüzden öneri verilmiyor.';
    else if(i<0)tip='Özel ayar kullanıyorsun. Profil önerisi için hazır bir profille tekrar çalıştır.';
    else if(r.low1>=H*1.15&&i<5){to=PROFILE_ORDER[i+1];tip=`En yavaş anlarda bile ekranının ${H} Hz hızının üstündesin. ${PROFILES[to].label} profilini deneyebilirsin.`;}
    else if(r.avg<Math.min(H,60)*.95&&i>0){to=PROFILE_ORDER[i-1];tip=`Ortalama hız düşük kaldı. ${PROFILES[to].label} profili daha akıcı olur.`;}
    else tip=`${r.label} profili bu bilgisayara uygun görünüyor.`;
    body.replaceChildren(el('dl.big',row('Ortalama',nf(r.avg)+' FPS'),row('%1 en düşük',nf(r.low1)+' FPS'),row('%0,1 en düşük',nf(r.low01)+' FPS'),row('En düşük (tek kare)',nf(r.min)+' FPS'),row('En yüksek (tek kare)',nf(r.max)+' FPS'),row('Ortalama kare süresi',nf(r.ms,2)+' ms'),row('GPU süresi',r.gpu?nf(r.gpu,2)+' ms':'Ölçülemiyor'),row('JS belleği',r.mem?nf(r.mem)+' MB':'Ölçülemiyor'),row('Çizim çağrısı (ort.)',nf(r.calls)),row('Çizilen üçgen (ort.)',nf(r.tris/1e6,2)+' milyon')),
      el('h3','Kare süresi'),cv,el('h3','Sahneler'),el('table',el('tr',['Sahne','Ortalama','%1 en düşük','En düşük'].map(t=>el('th',t))),r.stages.map(s=>el('tr',el('td',s.name),el('td',nf(s.avg)),el('td',nf(s.low1)),el('td',nf(s.min))))),el('p.tip',tip),el('p.small',`${r.label} profili, ${r.w} × ${r.h} çizim, ${gpuName||'ekran kartı bilinmiyor'}. Ekran kartı belleğinin kullanımı tarayıcıda ölçülemez.`));
    foot.replaceChildren(el('div.acts',to?btn(PROFILES[to].label+' profiline geç',()=>{Object.assign(G.settings,profileValues(to));G.settings.profile=to;applyGraphics(Object.keys(profileValues(to)));save();toast(PROFILES[to].label+' profili uygulandı');},{icon:'check'}):null,btn('Sonucu indir',()=>{const {times,...q}=r;download('performans-testi.json',JSON.stringify({...q,gpuAdi:gpuName,ekranHz:H},null,1));}),btn('Yeniden test et',intro,{cls:'b.main'})));
  };
  screen('bench',{el:e,enter(){RT.orbitSide=-.38;last?null:0;intro();},leave(){bench.abort=true;}});
}
