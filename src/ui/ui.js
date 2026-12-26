import {G,on,emit} from '../core/state.js';
import {clearInput,down} from '../core/input.js';
import {el,btn,icon} from './dom.js';
import {RT,loadAround,placeCar,orbit} from '../core/game.js';
import {sfx} from '../audio/audio.js';
import {hypot} from '../core/math.js';

export const root=document.querySelector('#ui');
const screens={},stack=[];
export let current=null;
const MODES={home:'menu',setup:'menu',cars:'menu',stats:'menu',garage:'garage',tune:'garage',map:'map',settings:'menu',bench:'menu',pause:'pause',photo:'photo',confirm:'menu'};
export function screen(name,s){screens[name]=s;s.el.classList.add('screen');s.el.dataset.name=name;s.el.hidden=true;root.append(s.el);}
let base='home';
function apply(name){
  const old=current;
  if(old===name)return;
  if(old){screens[old].leave?.();const e=screens[old].el;e.classList.remove('in');e.inert=true;setTimeout(()=>{if(current!==old)e.hidden=true;},180);}
  current=name;
  document.body.dataset.screen=name||'drive';
  if(!name){RT.garageView=false;G.mode='drive';clearInput();document.activeElement?.blur?.();emit('mode','drive');return;}
  const s=screens[name];RT.garageView=name==='garage'||name==='tune'||name==='cars';
  G.mode=name==='settings'||name==='stats'?base==='pause'?'pause':'menu':MODES[name]||'menu';
  clearInput();s.el.hidden=false;s.el.inert=false;s.enter?.(old);
  void s.el.offsetWidth;s.el.classList.add('in');
  const f=s.el.querySelector('[data-first]')||focusables(s.el)[0];f?.focus({preventScroll:true});
  emit('mode',G.mode);
}
export const go=name=>{if(name==='home'||name==='pause'){stack.length=0;base=name;}else if(current)stack.push(current);apply(name);};
export const back=()=>{const p=stack.pop();sfx.ui(0);if(p)apply(p);else if(base==='pause'){apply(null);}else apply('home');};
export const drive=()=>{stack.length=0;base='pause';apply(null);};
export const setBase=b=>{base=b;};
export const getBase=()=>base;
const focusables=e=>[...e.querySelectorAll('button:not([tabindex="-1"]),[tabindex="0"],input,select,a[href]')].filter(q=>!q.disabled&&q.offsetParent!==null);
function moveFocus(d,ax){
  const s=current&&screens[current];if(!s)return;
  const L=focusables(s.el),a=document.activeElement,i=L.indexOf(a);
  if(ax==='x'){const r=a?.closest?.('.row');if(r&&r.move){r.move(d);return;}}
  if(i<0){L[0]?.focus();return;}
  const R=a.getBoundingClientRect(),cx=R.left+R.width/2,cy=R.top+R.height/2;let b=null,bd=1e9;
  for(const q of L){if(q===a)continue;const r=q.getBoundingClientRect(),dx=r.left+r.width/2-cx,dy=r.top+r.height/2-cy,m=ax==='y'?dy*d:dx*d,o=ax==='y'?Math.abs(dx):Math.abs(dy);if(m<4)continue;const k=m+o*2.2;if(k<bd){bd=k;b=q;}}
  b?.focus();b?.scrollIntoView({block:'nearest',behavior:'smooth'});
}
addEventListener('keydown',e=>{
  if(!current||current==='photo')return;
  const t=e.target;if(t.tagName==='INPUT'&&t.type!=='range')return;
  const k={ArrowUp:[-1,'y'],ArrowDown:[1,'y'],ArrowLeft:[-1,'x'],ArrowRight:[1,'x']}[e.key];
  if(!k||(t.type==='range'&&k[1]==='x')||e.defaultPrevented)return;
  e.preventDefault();moveFocus(...k);
});
on('padbutton',k=>{
  if(!current)return;
  if(k===12)moveFocus(-1,'y');else if(k===13)moveFocus(1,'y');else if(k===14)moveFocus(-1,'x');else if(k===15)moveFocus(1,'x');
  else if(k===0)document.activeElement?.click?.();else if(k===1&&current!=='home')emit('escape');
});
const toasts=el('div.toasts',{role:'status','aria-live':'polite'});root.append(toasts);
export function toast(t,ms=2600){
  const e=el('div.toast',t);toasts.append(e);while(toasts.children.length>3)toasts.firstChild.remove();
  setTimeout(()=>{e.classList.add('out');setTimeout(()=>e.remove(),260);},ms);
}
on('toast',t=>toast(t));
const veil=el('div.veil',el('p')),veilP=veil.firstChild;root.append(veil);
export async function travel(spot,name){
  const v=G.vehicle;
  veilP.textContent=name?name+' hazırlanıyor':'Yol hazırlanıyor';veil.classList.add('on');
  await new Promise(r=>setTimeout(r,240));
  const far=hypot(spot.x-v.p.x,spot.z-v.p.z)>220;
  if(far)await loadAround(spot.x,spot.z,null);
  placeCar(spot,spot.keepY);orbit.auto=true;
  await new Promise(r=>setTimeout(r,far?350:60));
  veil.classList.remove('on');
}
export function ask(text,yes,fn){
  const d=el('dialog.ask',el('p',text),el('div.acts',btn('Vazgeç',()=>d.close(),{cls:'b.ghost'}),btn(yes,()=>{d.close();fn();},{cls:'b.main'})));
  d.addEventListener('close',()=>d.remove());root.append(d);d.showModal();
}
export const header=(title,sub)=>el('header.top',btn('',()=>emit('escape'),{cls:'b.icon',icon:'back',aria:'Geri'}),el('div',el('h1',title),sub?el('p',sub):null));
export {el,btn,icon};
