import {G,emit,on} from '../core/state.js';
import {screen,toast,header} from './ui.js';
import {el,btn,slider,stepper,toggle,nf,download} from './dom.js';
import {RT,lights,post,pickWeather,draw,cam} from '../core/game.js';
import {camera,O} from '../graphics/gfx.js';
import {heightAt} from '../world/ground.js';
import {WEATHER,TIMES} from '../graphics/sky.js';
import {mouse,down,pad} from '../core/input.js';
import {sfx} from '../audio/audio.js';
import {clamp,sin,cos,hypot,max,min,exp} from '../core/math.js';

const ph={x:0,y:0,z:0,yaw:0,pitch:0,roll:0,focal:35,focus:6,aperture:0,auto:true};
let keep=null,ui=true;
const fovOf=mm=>2*Math.atan(12/mm)*180/Math.PI;
const flags={};
function step(dt){
  const sp=(flags.ShiftLeft?14:4.2)*dt,f=(flags.KeyW?1:0)-(flags.KeyS?1:0)-pad.ly*0+(pad.gas-pad.brake),r=(flags.KeyD?1:0)-(flags.KeyA?1:0),u=(flags.KeyE?1:0)-(flags.KeyQ?1:0);
  ph.yaw-=mouse.dx*.0032*(35/ph.focal)**.7;ph.pitch=clamp(ph.pitch-mouse.dy*.0032*(35/ph.focal)**.7,-1.45,1.45);mouse.dx=mouse.dy=0;
  ph.yaw-=pad.lx*dt*1.6;ph.pitch=clamp(ph.pitch-pad.ly*dt*1.2,-1.45,1.45);
  if(mouse.wheel){ph.focal=clamp(ph.focal*(1-mouse.wheel*.07),12,200);mouse.wheel=0;rows.forEach(q=>q.sync?.());}
  const cy=cos(ph.yaw),sy=sin(ph.yaw),cp=cos(ph.pitch),st=(r+(-pad.steer||0)*-1);
  ph.x+=(sy*cp*f-cy*st)*sp;ph.z+=(cy*cp*f+sy*st)*sp;ph.y+=(sin(ph.pitch)*f+u)*sp;
  const v=G.vehicle.p,dx=ph.x-v.x,dz=ph.z-v.z,d=hypot(dx,dz);if(d>90){ph.x=v.x+dx/d*90;ph.z=v.z+dz/d*90;}
  ph.y=clamp(ph.y,heightAt(ph.x,ph.z,ph.y+.5)+.12,v.y+70);
  camera.up.set(0,1,0);camera.position.set(ph.x-O.x,ph.y,ph.z-O.z);camera.lookAt(camera.position.x+sy*cp,ph.y+sin(ph.pitch),camera.position.z+cy*cp);camera.rotateZ(ph.roll*Math.PI/180);
  camera.fov=fovOf(ph.focal);camera.near=.08;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  if(ph.auto)ph.focus=max(.5,hypot(ph.x-v.x,ph.y-v.y,ph.z-v.z)-1);
  RT.photo.focus=ph.focus;RT.photo.aperture=ph.aperture;
}
let rows=[];
export function buildPhoto(){
  const g=post.photoGrade,S=G.settings;let res='2160';
  const pc=v=>(v>0?'+':'')+Math.round(v*100);
  rows=[
    slider('Odak uzunluğu',12,200,1,()=>Math.round(ph.focal),v=>{ph.focal=v;},v=>v+' mm'),slider('Yatıklık',-30,30,1,()=>ph.roll,v=>{ph.roll=v;},v=>v+'°'),slider('Kamera yüksekliği',.2,30,.1,()=>clamp(ph.y-G.vehicle.p.y+.5,.2,30),v=>{ph.y=G.vehicle.p.y-.5+v;},v=>nf(v,1)+' m'),
    slider('Alan derinliği',0,1,.02,()=>ph.aperture,v=>{ph.aperture=v;post.needDof(v>0);},v=>v?'%'+Math.round(v*100):'Kapalı'),toggle('Araca odaklan',()=>ph.auto,v=>{ph.auto=v;}),slider('Odak mesafesi',.5,120,.5,()=>ph.focus,v=>{ph.focus=v;ph.auto=false;rows.forEach(q=>q.sync());},v=>nf(v,1)+' m'),
    slider('Pozlama',-2,2,.05,()=>g.exposure,v=>{g.exposure=v;},v=>(v>0?'+':'')+nf(v,2)),slider('Kontrast',.7,1.4,.01,()=>g.contrast,v=>{g.contrast=v;},v=>pc(v-1)),slider('Doygunluk',0,1.8,.02,()=>g.saturation,v=>{g.saturation=v;},v=>pc(v-1)),slider('Renk sıcaklığı',-1,1,.02,()=>g.temperature,v=>{g.temperature=v;},v=>pc(v)),slider('Köşe karartması',0,2,.05,()=>g.vignette,v=>{g.vignette=v;},v=>'%'+Math.round(v*100)),
    slider('Günün saati',0,23.9,.1,()=>S.hour,v=>{S.hour=v;RT.envAll=true;},v=>`${String(v|0).padStart(2,'0')}:${String(v%1*60|0).padStart(2,'0')}`),stepper('Hava',Object.entries(WEATHER).map(([k,w])=>[k,w.label]),()=>S.weather,k=>{pickWeather(k,true);RT.envAll=true;}),
    toggle('Farlar',()=>lights.head,v=>{lights.auto=false;lights.head=v;}),toggle('Uzun far',()=>lights.high,v=>{lights.high=v;if(v){lights.auto=false;lights.head=true;}}),
    stepper('Kayıt boyutu',[['screen','Ekran boyutu'],['1440','2560 × 1440'],['2160','3840 × 2160'],['2880','5120 × 2880']],()=>res,k=>{res=k;})
  ];
  const shot=async()=>{
    sfx.shutter();const h=+res,a=innerWidth/innerHeight;
    try{
      if(h){post.forceSize([Math.round(h*16/9),h]);camera.updateProjectionMatrix();if(ph.aperture>0)post.needDof(true);}
      draw(0,'photo',G.car.group.position.x,G.car.group.position.y,G.car.group.position.z);draw(0,'photo',G.car.group.position.x,G.car.group.position.y,G.car.group.position.z);
      const cv=document.querySelector('#view'),w=cv.width,hh=cv.height,b=await new Promise(r=>cv.toBlob(r,'image/png'));
      if(!b)throw 0;download('tokyo-'+new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')+'.png',b,'image/png');RT.lastShot=[w,hh,b.size];toast(`Fotoğraf kaydedildi, ${w} × ${hh}`);
    }catch{toast('Fotoğraf kaydedilemedi, daha küçük bir boyut dene');}
    if(h)post.forceSize(null);if(ph.aperture>0)post.needDof(true);
  };
  const hide=()=>{ui=!ui;e.classList.toggle('bare',!ui);if(!ui)toast('Panel gizlendi. Geri getirmek için H, çekmek için Enter.',3200);};
  const e=el('section.panel.righty.photo',header('Fotoğraf Modu','Sürükle: bak, WASD: gez, Q E: alçal yüksel, tekerlek: yakınlaş'),el('div.scroll',rows),el('footer',el('div.acts',btn('Sıfırla',()=>{Object.assign(g,{contrast:1,saturation:1,temperature:0,exposure:0,vignette:1});ph.roll=0;ph.focal=35;ph.aperture=0;post.needDof(false);rows.forEach(r=>r.sync());},{cls:'b.ghost'}),btn('Paneli gizle',hide),(()=>{const b=btn('Çek',shot,{cls:'b.main',icon:'camera'});b.dataset.first='';return b;})())));
  const key=q=>{if(G.mode!=='photo')return;const t=document.activeElement;if(t?.tagName==='INPUT'&&t.type==='text')return;flags[q.code]=q.type==='keydown';if(q.type==='keydown'&&!q.repeat){if(q.code==='KeyH')hide();if(q.code==='Enter'&&!ui){q.preventDefault();shot();}}};
  addEventListener('keydown',key);addEventListener('keyup',key);
  screen('photo',{el:e,enter(){
    const p=camera.position,q=new camera.position.constructor();camera.getWorldDirection(q);
    keep={hour:S.hour,weather:S.weather,w:{...G.weather},t:G.wTarget,auto:lights.auto,head:lights.head,high:lights.high,fov:camera.fov};
    Object.assign(ph,{x:p.x+O.x,y:p.y,z:p.z+O.z,yaw:Math.atan2(q.x,q.z),pitch:Math.asin(clamp(q.y,-1,1)),roll:0,focal:clamp(12/Math.tan(camera.fov*Math.PI/360),12,200),aperture:0,auto:true});
    RT.photo={focus:6,aperture:0};RT.orbitSide=0;RT.camera=step;ui=true;e.classList.remove('bare');for(const k in flags)flags[k]=false;rows.forEach(r=>r.sync());
  },leave(){
    RT.camera=null;RT.photo=null;post.needDof(false);Object.assign(g,{contrast:1,saturation:1,temperature:0,exposure:0,vignette:1});
    S.hour=keep.hour;S.weather=keep.weather;G.wTarget=keep.t;Object.assign(G.weather,keep.w);lights.auto=keep.auto;lights.head=keep.head;lights.high=keep.high;cam.init=false;RT.envAll=true;
  }});
}
export {ph as photoState};
