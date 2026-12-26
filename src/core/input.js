import {G,emit,on} from './state.js';
import {abs,clamp,sign,max} from './math.js';

export const ACTIONS={
  gas:['Gaz','KeyW'],brake:['Fren / geri','KeyS'],left:['Sola','KeyA'],right:['Sağa','KeyD'],hand:['El freni','Space'],nitro:['Nitro','ShiftLeft'],
  gearUp:['Vites artır','KeyE'],gearDown:['Vites düşür','KeyQ'],camera:['Kamera','KeyC'],lookBack:['Geriye bak','KeyB'],reset:['Aracı yola koy','KeyR'],
  map:['Büyük harita','Tab'],horn:['Korna','KeyH'],lights:['Far','KeyL'],high:['Uzun far','KeyK'],indL:['Sol sinyal','KeyZ'],indR:['Sağ sinyal','KeyX'],hazard:['Dörtlü','KeyJ'],
  engine:['Motoru aç / kapat','KeyI'],photo:['Fotoğraf modu','KeyP'],hud:['Göstergeyi gizle','KeyU'],mute:['Sesi kapat','KeyM'],paint:['Rengi değiştir','KeyV'],save:['Hızlı kayıt','F5']
};
const FIXED={ArrowUp:'gas',ArrowDown:'brake',ArrowLeft:'left',ArrowRight:'right',ShiftRight:'nitro'};
const NAMES={Space:'Boşluk',ShiftLeft:'Sol Shift',ShiftRight:'Sağ Shift',ControlLeft:'Sol Ctrl',ControlRight:'Sağ Ctrl',AltLeft:'Alt',Tab:'Tab',Escape:'Esc',Enter:'Enter',Backspace:'Geri',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Comma:',',Period:'.'};
let layout=null;
navigator.keyboard?.getLayoutMap?.().then(m=>{layout=m;}).catch(()=>{});
export const keyName=c=>NAMES[c]||(layout?.get(c)||c.replace(/^Key|^Digit/,'').replace('Numpad','Num ')).toUpperCase();
export const bindingOf=a=>G.settings.keys?.[a]||ACTIONS[a][1];
let byCode={};
export function rebuildKeys(){byCode={...FIXED};for(const a in ACTIONS)byCode[bindingOf(a)]=a;}
rebuildKeys();
export function bind(action,code){
  const k={...(G.settings.keys||{})};
  for(const a in ACTIONS)if(a!==action&&bindingOf(a)===code)k[a]=bindingOf(action);
  k[action]=code;G.settings.keys=k;rebuildKeys();
}
export const down={};
export const mouse={dx:0,dy:0,wheel:0,drag:false,x:0,y:0,idle:9,moved:0};
export const pad={on:false,name:'',steer:0,gas:0,brake:0,lx:0,ly:0,hand:0,nitro:0,horn:0,back:0,prev:[]};
let capture=null;
export const captureKey=f=>{capture=f;};
const typing=()=>{const e=document.activeElement;return e&&(e.tagName==='INPUT'&&!['range','checkbox','color','button'].includes(e.type)||e.tagName==='TEXTAREA'||e.tagName==='SELECT');};
addEventListener('keydown',e=>{
  if(capture){e.preventDefault();e.stopImmediatePropagation();const f=capture;capture=null;f(e.code==='Escape'?null:e.code);return;}
  if(typing())return;
  if(e.code==='Escape'){e.preventDefault();if(!e.repeat&&performance.now()-freed>300)emit('escape');return;}
  if(G.mode==='drive')grab();
  const a=byCode[e.code];
  if(!a||e.ctrlKey||e.metaKey)return;
  if(G.mode==='drive'||G.mode==='photo'||G.mode==='map'&&a==='map')e.preventDefault();
  if(!e.repeat){down[a]=1;emit('action',a);}
},true);
addEventListener('keyup',e=>{const a=byCode[e.code];if(a)down[a]=0;},true);
export const clearInput=()=>{for(const k in down)down[k]=0;mouse.drag=false;};
addEventListener('blur',clearInput);
const cv=document.querySelector('#view');
let freed=-1e4,asked=-1e4;
export const locked=()=>document.pointerLockElement===cv;
export function grab(){
  const t=performance.now();
  if(G.mode!=='drive'||!G.settings.mouseLock||locked()||!cv.requestPointerLock||t-asked<350||!document.hasFocus())return;
  asked=t;
  try{cv.requestPointerLock()?.catch?.(()=>{});}catch{}
}
const release=()=>{if(locked())document.exitPointerLock();};
on('mode',m=>{cv.style.cursor=m==='drive'&&G.settings.mouseLock?'none':'';if(m==='drive'){asked=-1e4;grab();}else release();});
document.addEventListener('pointerlockchange',()=>{
  mouse.drag=false;
  if(locked()){if(G.mode!=='drive')release();return;}
  if(G.mode==='drive'&&document.hasFocus()){freed=performance.now();emit('escape');}
});
cv.addEventListener('pointerdown',e=>{mouse.drag=true;mouse.button=e.button;mouse.x=e.clientX;mouse.y=e.clientY;if(!locked()){grab();try{cv.setPointerCapture(e.pointerId);}catch{}}emit('canvasdown');});
cv.addEventListener('pointerup',()=>{mouse.drag=false;});
cv.addEventListener('pointercancel',()=>{mouse.drag=false;});
cv.addEventListener('pointermove',e=>{if(!mouse.drag)return;const s=G.settings.invertLook?-1:1;const l=locked();mouse.dx+=l?e.movementX:e.clientX-mouse.x;mouse.dy+=(l?e.movementY:e.clientY-mouse.y)*s;mouse.x=e.clientX;mouse.y=e.clientY;mouse.idle=0;});
cv.addEventListener('wheel',e=>{e.preventDefault();mouse.wheel+=sign(e.deltaY);},{passive:false});
cv.addEventListener('contextmenu',e=>e.preventDefault());
const dz=v=>{const d=G.settings.deadzone,a=abs(v);return a<d?0:sign(v)*((a-d)/(1-d))**1.35;};
const PADACT={0:'hand',3:'camera',5:'gearUp',4:'gearDown',8:'map',12:'lights',13:'hazard',14:'indL',15:'indR',11:'lookBack'};
export function pollPad(){
  let p=null;
  for(const q of navigator.getGamepads?.()||[])if(q&&q.connected&&q.mapping==='standard'){p=q;break;}
  if(!p){if(pad.on){pad.on=false;pad.gas=pad.brake=pad.steer=pad.hand=pad.nitro=0;emit('pad',null);}return;}
  if(!pad.on){pad.on=true;pad.name=p.id;pad.prev=[];emit('pad',p.id);}
  const b=k=>p.buttons[k]?.value||0;
  pad.steer=dz(p.axes[0]||0);pad.gas=b(7);pad.brake=b(6);pad.lx=dz(p.axes[2]||0);pad.ly=dz(p.axes[3]||0);pad.hand=b(0)>.5?1:0;pad.nitro=b(2)>.5||b(1)>.5?1:0;pad.back=b(11)>.5?1:0;pad.horn=b(10)>.5?1:0;
  for(let k=0;k<p.buttons.length;k++){
    const on=p.buttons[k].pressed;
    if(on&&!pad.prev[k]){if(k===9)emit('escape');else if(PADACT[k]&&k!==0&&k!==11)emit('action',PADACT[k]);emit('padbutton',k);}
    pad.prev[k]=on;
  }
  pad.raw=p;
}
let rumbleT=0;
export function rumble(weak,strong,ms){
  if(!pad.on||!G.settings.rumble)return;
  const t=performance.now();if(t<rumbleT)return;rumbleT=t+ms*.6;
  pad.raw?.vibrationActuator?.playEffect?.('dual-rumble',{duration:ms,weakMagnitude:clamp(weak,0,1),strongMagnitude:clamp(strong,0,1)}).catch(()=>{});
}
export function driveInput(v){
  const i=v.in;
  i.throttle=max(down.gas?1:0,pad.gas);i.brake=max(down.brake?1:0,pad.brake);
  const k=(down.left?1:0)-(down.right?1:0);
  if(k===0&&abs(pad.steer)>.001){i.steer=-pad.steer;i.analog=true;}else{i.steer=k;i.analog=false;}
  i.hand=down.hand||pad.hand?1:0;i.nitro=down.nitro||pad.nitro?1:0;
}
