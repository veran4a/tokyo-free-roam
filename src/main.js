import {G,on,emit} from './core/state.js';
import {load,save,saveSync,profile,wipe,buildFor} from './core/save.js';
import * as game from './core/game.js';
import {pollPad,down,rebuildKeys,keyName,bindingOf} from './core/input.js';
import {updateGps} from './core/gps.js';
import {updateDrift,crashDrift} from './core/drift.js';
import {northOf} from './world/layout.js';
import {cloneBuild} from './customization/config.js';
import {PAINTS} from './vehicles/shapes.js';
import {clearTraffic} from './traffic/traffic.js';
import {renderer} from './graphics/gfx.js';
import {buildRelief} from './ui/mapdraw.js';
import {go,back,drive,toast,current,travel} from './ui/ui.js';
import {buildHome,buildSetup,buildCars,buildPause,buildStats} from './ui/menu.js';
import {buildTune,buildGarage} from './ui/garage.js';
import {buildSettings} from './ui/settings-ui.js';
import {buildMap} from './ui/map.js';
import {buildPhoto} from './ui/photo.js';
import {buildBench} from './ui/bench.js';
import {updateHud,perf,showHint} from './ui/hud.js';

const {RT,lights,sfx}=game,$=s=>document.querySelector(s);
const bar=$('#loadBar'),text=$('#loadText'),num=$('#loadNum');
const report=(p,t)=>{bar.style.width=p*100+'%';text.textContent=t;num.textContent='%'+Math.round(p*100);};
const params=new URLSearchParams(location.search);
let wiped=false;

const ACT={
  camera(){toast(game.CAMS&&game.nextCam(),1200);},
  lights(){lights.auto=false;lights.head=!lights.head;if(!lights.head)lights.high=false;sfx.ui(1);},
  high(){lights.high=!lights.high;if(lights.high&&!lights.head){lights.auto=false;lights.head=true;}sfx.ui(1);},
  indL(){lights.hazard=false;lights.right=false;lights.left=!lights.left;},
  indR(){lights.hazard=false;lights.left=false;lights.right=!lights.right;},
  hazard(){lights.left=lights.right=false;lights.hazard=!lights.hazard;},
  engine(){lights.engine=!lights.engine;if(lights.engine)sfx.start();toast(lights.engine?'Motor çalıştı':'Motor kapandı',1400);},
  reset(){game.rescue();},
  gearUp(){if(G.settings.manual)G.vehicle.in.gearUp=1;else toast('Vitesi elle değiştirmek için ayarlardan manuel vitesi aç',1800);},
  gearDown(){if(G.settings.manual)G.vehicle.in.gearDown=1;else toast('Vitesi elle değiştirmek için ayarlardan manuel vitesi aç',1800);},
  map(){go('map');},photo(){go('photo');},
  hud(){G.settings.hud=!G.settings.hud;if(!G.settings.hud)toast('Gösterge gizlendi. Geri getirmek için '+keyName(bindingOf('hud'))+'.');},
  mute(){G.settings.mute=!G.settings.mute;game.volumes();toast(G.settings.mute?'Ses kapalı':'Ses açık',1200);},
  paint(){const b=cloneBuild(buildFor(profile.car)),i=(PAINTS.findIndex(p=>p[1]===b.paint.color)+1)%PAINTS.length;b.paint.color=PAINTS[i][1];b.paint.color2=PAINTS[i][2]||b.paint.color2;game.applyBuild(b);toast(PAINTS[i][0],1200);},
  save(){save(true);}
};
on('action',a=>{
  if(a==='map'&&current==='map'){back();return;}
  if(a==='photo'&&current==='photo'){back();return;}
  if(a==='reset'&&current==='pause'){ACT.reset();return;}
  if(G.mode==='drive'&&!current)ACT[a]?.();
});
on('escape',()=>{
  const d=$('dialog[open]');if(d){d.close();return;}
  if(!current)go('pause');else if(current!=='home')back();
});
on('saved',(ok,manual)=>{if(!ok)toast('Kayıt yapılamadı. Tarayıcı depolamaya izin vermiyor.',4000);else if(manual)toast('Kaydedildi',1400);});
on('impact',h=>{if(h>.32)crashDrift();});
on('arrive',n=>toast('Hedefe ulaştın: '+n,3600));
on('imported',()=>{rebuildKeys();game.selectCar(profile.car);game.applyGraphics();game.pickWeather(G.settings.weather,true);clearTraffic();});
on('wipe',async()=>{wiped=true;await wipe();location.reload();});
on('damage',()=>game.applyDamage());
for(const e of['pointerdown','keydown'])addEventListener(e,()=>game.initAudio(),{once:true});
const persist=()=>{if(!wiped&&RT.ready)saveSync();};
addEventListener('pagehide',persist);
document.addEventListener('visibilitychange',()=>{if(document.hidden){persist();if(G.mode==='drive'&&!params.has('test'))go('pause');game.muteAll(true);}else game.muteAll(false);});
let rs=0;addEventListener('resize',()=>{clearTimeout(rs);rs=setTimeout(()=>game.post.buildTargets(),120);});
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();persist();$('#load').classList.remove('off');window.fail('Ekran kartı bağlantısı koptu. İlerlemen kaydedildi, sayfayı yenile.');});

const gl=renderer.getContext(),ch=new MessageChannel(),fences=[];
let last=0,due=0,auto=0,acc=0,n=0,queued='';
const post=()=>{ch.port2.postMessage(0);};
function schedule(){
  if(queued)return;
  if(G.settings.vsync||document.hidden){queued='r';requestAnimationFrame(tick);return;}
  queued='m';const left=due-performance.now();
  if(G.settings.fps&&left>6)setTimeout(post,left-5);else post();
}
ch.port1.onmessage=()=>tick(performance.now());
function tick(){
  queued='';const t=performance.now(),cap=G.settings.fps,S=G.settings;
  if(cap){
    if(t<due-(S.vsync?1.5:.05)){schedule();return;}
    due=Math.max(due+1000/cap,t-1000/cap*.5);
  }
  if(!S.vsync){
    while(fences.length&&gl.getSyncParameter(fences[0],gl.SYNC_STATUS)===gl.SIGNALED)gl.deleteSync(fences.shift());
    if(fences.length>2){schedule();return;}
  }
  const ms=t-last;last=t;
  run(Math.min(.05,Math.max(.0004,ms/1000)),ms);
  if(!S.vsync){fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0));gl.flush();}
  RT.onFrame?.(t);
  acc+=ms;n++;if(acc>250){perf.ms=acc/n;perf.fps=1000/perf.ms;acc=n=0;}
  schedule();
}
function run(dt,ms){
  pollPad();
  game.frame(dt);
  if(G.mode==='drive'){
    updateGps(dt);updateDrift(dt);game.dynamicRes(dt,ms);
    if((auto+=dt)>25){auto=0;save();}
  }
  updateHud(dt);
}

async function start(){
  await load();rebuildKeys();
  if(params.has('test')&&params.has('profil')){const m=await import('./core/settings.js');Object.assign(G.settings,m.profileValues(params.get('profil')),{profile:params.get('profil')});}
  await game.boot(report);
  buildHome();buildSetup();buildCars();buildPause();buildStats();buildTune();buildGarage();buildSettings();buildMap();buildPhoto();buildBench();
  const l=profile.last,st=l&&northOf(l.x,l.z)<-20?{...l,keepY:true}:(game.START.find(s=>s[0]===params.get('bolge'))||game.START[0])[2]();
  await game.loadAround(st.x,st.z,report);
  game.placeCar(st,st.keepY);
  report(.98,'Gölgelendiriciler derleniyor');await new Promise(r=>setTimeout(r,30));
  await game.warmup();
  go('home');last=performance.now();schedule();
  RT.ready=true;report(1,'Hazır');
  setTimeout(()=>$('#load').classList.add('off'),120);setTimeout(()=>{$('#load').hidden=true;},800);
  buildRelief();
  let first=G.stats.playTime<30;
  on('mode',m=>{if(m==='drive'&&first){first=false;const k=a=>`<kbd>${keyName(bindingOf(a))}</kbd>`;showHint(`${k('gas')} ${k('left')} ${k('brake')} ${k('right')} sür &nbsp; ${k('hand')} el freni &nbsp; ${k('nitro')} nitro &nbsp; ${k('camera')} kamera &nbsp; ${k('map')} harita &nbsp; <kbd>Esc</kbd> menü`);}});
  if(params.has('test'))Object.assign(window,{G,game,go,back,drive,travel,toast,emit,save,ready:1});
}
start().catch(e=>{console.error(e);window.fail('Oyun başlatılamadı: '+(e?.message||e));});
