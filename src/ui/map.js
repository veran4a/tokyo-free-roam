import {G,emit} from '../core/state.js';
import {screen,back,toast,travel,drive,header} from './ui.js';
import {el,btn,icon,fmtKm,fmtTime} from './dom.js';
import {drawMap,toScreen,toWorld,arrow,pin,flag,COL} from './mapdraw.js';
import {PLACES,AREAS,LABELS,spotFor} from '../core/places.js';
import {gps,setTarget} from '../core/gps.js';
import {locate,edgeName,findRoute} from '../world/roadnet.js';
import {ROADS} from '../world/roads.js';
import {save} from '../core/save.js';
import {initAudio} from '../core/game.js';
import {min,max,clamp,hypot,exp,round} from '../core/math.js';

const F='Bahnschrift,"DIN Alternate","Roboto Condensed","Segoe UI",sans-serif';
let view={x:0,z:0,k:.3,w:0,h:0},goal=null,sel=null,open=false,raf=0,drag=null,hover=null,D=1;
export function buildMap(){
  const cv=el('canvas.world',{tabindex:0,'aria-label':'Dünya haritası'}),c=cv.getContext('2d'),card=el('div.card'),list=el('div.places'),e=el('section.mapv',cv,el('aside',header('Dünya Haritası'),list),card,el('div.zoom',btn('',()=>zoom(1.5),{cls:'b.icon',icon:'plus',aria:'Yakınlaştır'}),btn('',()=>zoom(1/1.5),{cls:'b.icon',icon:'minus',aria:'Uzaklaştır'}),btn('',()=>center(),{cls:'b.icon',icon:'target',aria:'Aracıma dön'})),el('div.legend',[['#ffb23e','Otoyol'],['#5a5064','Cadde'],['#7fd08a','Orman'],['#e6b36a','Dağ'],['#69c6ee','Sahil'],['#d6d98a','Köy'],['#b98d62','Toprak']].map(([q,t])=>el('span',el('i',{style:'background:'+q}),t))));
  const kn=p=>G.discovered.has(p.area);
  const zoom=(f,sx=view.w/2,sy=view.h/2)=>{const g=goal||{...view},[wx,wz]=toWorld({...view},sx,sy),k=clamp(g.k*f,Math.max(.085*D,view.w/17000),3*D),n={k};n.x=wx+(sx-view.w/2)/k;n.z=wz+(sy-view.h/2)/k;goal=n;};
  const center=()=>{const v=G.vehicle.p;goal={x:v.x,z:v.z,k:max(view.k,.3*D)};};
  const size=()=>{D=min(2,devicePixelRatio||1);view.w=cv.width=cv.clientWidth*D;view.h=cv.height=cv.clientHeight*D;};
  const near=(sx,sy)=>{let b=null,bd=(15*D)**2;for(const p of PLACES){const [a,q]=toScreen(view,p.x,p.z),d=(a-sx)**2+(q-sy)**2;if(d<bd){bd=d;b={place:p,x:p.x,z:p.z,y:p.y,name:p.name};}}G.marks.forEach((m,i)=>{const [a,q]=toScreen(view,m.x,m.z),d=(a-sx)**2+(q-9*D-sy)**2;if(d<bd){bd=d;b={mark:i,x:m.x,z:m.z,name:m.name};}});return b;};
  const info=()=>{
    card.classList.toggle('on',!!sel);if(!sel)return;
    const v=G.vehicle,r=findRoute({x:v.p.x,y:v.p.y,z:v.p.z,yaw:v.yaw},sel),isT=G.target&&hypot(G.target.x-sel.x,G.target.z-sel.z)<2,p=sel.place,road=edgeName(locate(sel.x,sel.z,sel.y||0).e);
    const nm=sel.mark!=null?el('input',{type:'text',maxlength:30,'aria-label':'İşaret adı',onchange:()=>{G.marks[sel.mark].name=nm.value.trim()||'İşaret';save();}}):el('h2',sel.name);if(sel.mark!=null)nm.value=sel.name;
    card.replaceChildren(nm,el('p',(p?AREAS[p.area]+' · ':'')+road),el('p',r?`${fmtKm(r.len)} · yaklaşık ${fmtTime(r.time)}`:'Buraya yol bulunamadı'),el('div.acts',
      isT?btn('Rotayı kaldır',()=>{setTarget(null);info();}):btn('Rota çiz',()=>{setTarget(sel);info();save();},{cls:'b.main',icon:'pin'}),
      p?btn(kn(p)?'Buraya git':'Önce keşfet',()=>{if(!kn(p)){toast('Hızlı seyahat için bu bölgeye bir kez sürerek ulaş');return;}initAudio();travel(spotFor(p),p.name).then(()=>drive());},{cls:kn(p)?'b':'b.off'}):null,
      sel.mark!=null?btn('İşareti sil',()=>{G.marks.splice(sel.mark,1);sel=null;info();save();},{icon:'trash'}):p?null:btn('İşaret koy',()=>{if(G.marks.length>=40)return toast('En fazla 40 işaret koyabilirsin');G.marks.push({x:sel.x,z:sel.z,name:'İşaret '+(G.marks.length+1)});sel={mark:G.marks.length-1,...G.marks.at(-1)};info();save();})));
  };
  const pickP=q=>{sel=q;goal={x:q.x,z:q.z,k:max(view.k,.16*D)};info();};
  const fill=()=>{list.replaceChildren(...Object.entries(AREAS).map(([k,n])=>{const P=PLACES.filter(p=>p.area===k),on=G.discovered.has(k);return el('div.area'+(on?'':'.un'),el('h3',n),P.map(p=>btn(p.name,()=>pickP({place:p,x:p.x,z:p.z,y:p.y,name:p.name}),{cls:'link'})));}));};
  const draw=()=>{
    if(!open)return;raf=requestAnimationFrame(draw);
    if(cv.clientWidth*D!==view.w)size();
    if(goal){const q=.2;view.k*=(goal.k/view.k)**q;view.x+=(goal.x-view.x)*q;view.z+=(goal.z-view.z)*q;if(Math.abs(goal.k/view.k-1)<.002&&hypot(goal.x-view.x,goal.z-view.z)*view.k<.4)goal=null;}
    view.x=clamp(view.x,-8000,8000);view.z=clamp(view.z,-12000,6300);
    const v=G.vehicle;drawMap(c,{...view,big:true,dpr:D,route:gps.route,player:v.p});
    c.textAlign='center';c.textBaseline='middle';
    if(view.k<.9*D)for(const [t,x,z] of LABELS){const [a,b]=toScreen(view,x,z);c.font=`600 ${15*D}px ${F}`;c.letterSpacing=3*D+'px';c.lineWidth=4*D;c.strokeStyle='rgba(21,18,26,.75)';c.strokeText(t,a,b);c.fillStyle='#f1ecf2';c.fillText(t,a,b);c.letterSpacing='0px';}
    if(view.k>.22*D&&view.k<2.4*D){c.font=`500 ${12*D}px ${F}`;for(const r of ROADS){if(r.kind==='pad')continue;const i=r.n>>1,[a,b]=toScreen(view,r.X[i],r.Z[i]);if(a<0||b<0||a>view.w||b>view.h)continue;let q=Math.atan2(-r.TZ[i],-r.TX[i]);if(q>Math.PI/2)q-=Math.PI;if(q<-Math.PI/2)q+=Math.PI;c.save();c.translate(a,b);c.rotate(q);c.lineWidth=3.5*D;c.strokeStyle='rgba(21,18,26,.8)';c.strokeText(r.name,0,-11*D);c.fillStyle='#d9d0de';c.fillText(r.name,0,-11*D);c.restore();}}
    for(const p of PLACES){const [a,b]=toScreen(view,p.x,p.z);pin(c,a,b,p.kind,1.15*D,kn(p),sel?.place===p||hover===p);if(hover===p||view.k>.32*D){c.font=`600 ${12.5*D}px ${F}`;c.lineWidth=3.5*D;c.strokeStyle='rgba(21,18,26,.85)';c.strokeText(p.name,a,b+21*D);c.fillStyle='#fff';c.fillText(p.name,a,b+21*D);}}
    for(const m of G.marks){const [a,b]=toScreen(view,m.x,m.z);flag(c,a,b,D,'#ffd08a');}
    if(sel&&!sel.place&&sel.mark==null){const [a,b]=toScreen(view,sel.x,sel.z);c.strokeStyle='#fff';c.lineWidth=2.5*D;c.beginPath();c.arc(a,b,8*D,0,7);c.stroke();}
    if(G.target){const [a,b]=toScreen(view,G.target.x,G.target.z);flag(c,a,b,1.25*D);}
    const [a,b]=toScreen(view,v.p.x,v.p.z);arrow(c,a,b,-v.yaw,12*D,'#fff');
  };
  cv.addEventListener('pointerdown',q=>{cv.setPointerCapture(q.pointerId);drag={x:q.clientX,y:q.clientY,m:0};goal=null;});
  cv.addEventListener('pointermove',q=>{if(!drag){const h=near(q.offsetX*D,q.offsetY*D);hover=h?.place||null;cv.style.cursor=h?'pointer':'';return;}const dx=q.clientX-drag.x,dy=q.clientY-drag.y;drag.m+=Math.abs(dx)+Math.abs(dy);drag.x=q.clientX;drag.y=q.clientY;if(drag.m>4){view.x+=dx*D/view.k;view.z+=dy*D/view.k;}});
  cv.addEventListener('pointerup',q=>{const d=drag;drag=null;if(!d||d.m>4)return;const sx=q.offsetX*D,sy=q.offsetY*D;sel=near(sx,sy);if(!sel){const [x,z]=toWorld(view,sx,sy),l=locate(x,z,0);sel={x:l.x,z:l.z,y:l.y,name:'Seçilen nokta'};}info();});
  cv.addEventListener('pointercancel',()=>{drag=null;});
  cv.addEventListener('wheel',q=>{q.preventDefault();zoom(exp(-q.deltaY*.0016),q.offsetX*D,q.offsetY*D);},{passive:false});
  cv.addEventListener('keydown',q=>{const s=60*D/view.k,m={ArrowUp:[0,s],ArrowDown:[0,-s],ArrowLeft:[s,0],ArrowRight:[-s,0]}[q.key];if(m){q.preventDefault();q.stopPropagation();goal=null;view.x+=m[0];view.z+=m[1];}});
  screen('map',{el:e,enter(){open=true;size();const v=G.vehicle.p;view.x=v.x;view.z=v.z;view.k=.24*D;goal=null;sel=null;info();fill();draw();},leave(){open=false;cancelAnimationFrame(raf);}});
  return{view:()=>view,select:pickP};
}
