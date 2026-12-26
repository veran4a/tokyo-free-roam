import {sfx} from '../audio/audio.js';
const I={
  play:'<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',road:'<path d="M8.5 3 4 21M15.5 3 20 21M12 4v3M12 10.5v3M12 17v3"/>',car:'<path d="M4 16v-3.2l2-4.6A2 2 0 0 1 7.8 7h8.4A2 2 0 0 1 18 8.2l2 4.6V16M4 13h16M4 16h16v2.5h-3V16M7 16v2.5H4V16"/>',
  garage:'<path d="M3 20V9l9-5 9 5v11M7 20v-8h10v8M7 15h10"/>',wrench:'<path d="M14.5 6.5a4 4 0 0 1 5-1.2l-2.7 2.7 1.7 1.9 2.7-2.6a4 4 0 0 1-5.4 5L8.6 19.6a2 2 0 0 1-3-2.8l7.4-7a4 4 0 0 1 1.5-3.3z"/>',map:'<path d="M9 4 3.5 6.5V20L9 17.5l6 2.5 5.5-2.5V4L15 6.5zM9 4v13.5M15 6.5V20"/>',
  camera:'<path d="M4 8h3.2L9 5.5h6L16.8 8H20v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>',gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',bench:'<path d="M4 17a8 8 0 1 1 16 0"/><path d="m12 16 4-5.5"/><path d="M4 20h16"/>',
  back:'<path d="M14.5 5 7.5 12l7 7"/>',left:'<path d="m14 6-6 6 6 6"/>',right:'<path d="m10 6 6 6-6 6"/>',star:'<path d="m12 4 2.4 5.1 5.6.7-4.1 3.9 1 5.6L12 16.600l-4.900 2.700 1-5.600L4 9.800l5.600-.700z"/>',chart:'<path d="M5 20V11M12 20V4M19 20v-6"/>',
  reset:'<path d="M5 12a7 7 0 1 0 2.200-5.100L5 9M5 4.500V9h4.500"/>',save:'<path d="M5 4h11l3 3v13H5zM8.500 4v5h6V4M8 20v-6h8v6"/>',exit:'<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>',drop:'<path d="M12 3.500s6 6.700 6 10.700a6 6 0 0 1-12 0c0-4 6-10.700 6-10.700z"/>',check:'<path d="m5 12.500 4.500 4.500L19 7.500"/>',trash:'<path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',target:'<circle cx="12" cy="12" r="7"/><path d="M12 2.500v5M12 16.500v5M2.500 12h5M16.500 12h5"/>',pin:'<path d="M12 21s6.500-6.200 6.500-11A6.500 6.500 0 0 0 5.500 10c0 4.800 6.500 11 6.500 11z"/><circle cx="12" cy="10" r="2.300"/>',
  body:'<path d="M3 15.500 5 11l5-1 3-3h5l3 5v3.500"/><circle cx="7.500" cy="16.500" r="2"/><circle cx="17" cy="16.500" r="2"/>',wheel:'<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="2"/><path d="M12 10V3.500M13.900 11.400l6.200-2M13.200 13.600l3.800 5.300M10.800 13.600 7 18.900M10.100 11.400l-6.200-2"/>',bolt:'<path d="M13 3 5.500 13.500H12L11 21l7.500-10.500H12z"/>',key:'<rect x="3" y="7" width="18" height="11" rx="2"/><path d="M7 11h.01M11 11h.01M15 11h.01M8 14.500h8"/>',sound:'<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',screen:'<rect x="3" y="5" width="18" height="12" rx="1.500"/><path d="M9 20.500h6"/>',hud:'<circle cx="8" cy="13" r="5"/><path d="m8 13 2.500-2.500M16 9h5M16 13h5M16 17h3"/>'
};
export const icon=n=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]||''}</svg>`;
export function el(spec,props,...kids){
  const [t,...c]=spec.split('.'),e=document.createElement(t||'div');if(c.length)e.className=c.join(' ');
  if(props&&(typeof props==='string'||props instanceof Node||Array.isArray(props))){kids.unshift(props);props=null;}
  for(const k in props||{}){const v=props[k];if(k==='html')e.innerHTML=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(v===true)e.setAttribute(k,'');else if(v!==false&&v!=null)e.setAttribute(k,v);}
  for(const k of kids.flat())if(k!=null&&k!==false)e.append(k);
  return e;
}
export const btn=(label,fn,o={})=>el('button.'+(o.cls||'b'),{type:'button',title:o.title,'aria-label':o.aria,onclick:()=>{sfx.ui(1);fn();}},o.icon?el('span.i',{html:icon(o.icon)}):null,label?el('span',label):null);
export function stepper(label,opts,get,set,o={}){
  const val=el('span.val'),move=d=>{const L=typeof opts==='function'?opts():opts;let i=L.findIndex(q=>q[0]===get());i=(i+d+L.length)%L.length;sfx.ui(d>0);set(L[i][0]);r.sync();};
  const r=el('div.row.step',{tabindex:0,role:'group','aria-label':label,onkeydown:e=>{if(e.key==='ArrowLeft'){e.preventDefault();e.stopPropagation();move(-1);}if(e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();move(1);}}},el('span.lab',label),el('span.ctl',el('button.ar',{type:'button',tabindex:-1,'aria-label':'Önceki',html:icon('left'),onclick:()=>move(-1)}),val,el('button.ar',{type:'button',tabindex:-1,'aria-label':'Sonraki',html:icon('right'),onclick:()=>move(1)})));
  r.move=move;
  r.sync=()=>{const L=typeof opts==='function'?opts():opts,q=L.find(q=>q[0]===get());val.textContent=q?q[1]:o.other||'Özel';};
  if(o.note)r.append(el('small',o.note));
  r.sync();return r;
}
export function slider(label,a,b,st,get,set,fmt=v=>v,o={}){
  const val=el('output.val'),inp=el('input',{type:'range',min:a,max:b,step:st,'aria-label':label,oninput:()=>{set(+inp.value);draw();},onchange:()=>o.done?.()});
  const draw=()=>{val.textContent=fmt(get());inp.style.setProperty('--p',(get()-a)/(b-a)*100+'%');};
  const r=el('div.row.slide',el('span.lab',label),el('span.ctl',inp,val));r.sync=()=>{inp.value=get();draw();};r.move=d=>{inp.value=+inp.value+d*(o.jump||st);inp.dispatchEvent(new Event('input'));inp.dispatchEvent(new Event('change'));};r.focusEl=inp;
  if(o.note)r.append(el('small',o.note));
  r.sync();return r;
}
export function toggle(label,get,set,o={}){
  const b=el('button.sw',{type:'button',role:'switch','aria-label':label,onclick:()=>{sfx.ui(!get());set(!get());r.sync();}},el('i'));
  const r=el('div.row.tog',el('span.lab',label),el('span.ctl',b));r.sync=()=>b.setAttribute('aria-checked',get()?'true':'false');r.focusEl=b;r.move=()=>b.click();
  if(o.note)r.append(el('small',o.note));
  r.sync();return r;
}
export function chips(label,opts,get,set){
  const g=el('div.chips'),r=el('div.group',el('h3',label),g);
  const bs=opts.map((q,i)=>el('button.chip',{type:'button',onclick:()=>{sfx.ui(1);set(i);r.sync();}},q));g.append(...bs);
  r.sync=()=>bs.forEach((b,i)=>b.setAttribute('aria-pressed',get()===i?'true':'false'));r.sync();return r;
}
export const hsv=(h,s,v)=>{const f=n=>{const k=(n+h*6)%6;return v-v*s*Math.max(0,Math.min(k,4-k,1));};return[f(5),f(3),f(1)];};
export const toHex=c=>'#'+c.map(v=>Math.round(Math.min(1,Math.max(0,v))*255).toString(16).padStart(2,'0')).join('');
export const fromHex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const toHsv=([r,g,b])=>{const M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m;let h=0;if(d)h=M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4;return[h/6,M?d/M:0,M];};
export function colorPicker(label,get,set,swatches=[]){
  let H=0,S=1,V=1,lock=false;
  const cv=el('canvas',{width:220,height:120}),dot=el('i.dot'),sv=el('div.sv',{tabindex:0,role:'slider','aria-label':label+' doygunluk ve parlaklık','aria-valuetext':''},cv,dot),hue=el('input.hue',{type:'range',min:0,max:1,step:.002,'aria-label':label+' ton'}),hex=el('input.hex',{type:'text',maxlength:7,spellcheck:'false','aria-label':label+' HEX kodu'}),rgb=['K','Y','M'].map((n,i)=>el('input',{type:'number',min:0,max:255,'aria-label':label+' '+['kırmızı','yeşil','mavi'][i]}));
  const x=cv.getContext('2d');
  const paint=()=>{
    x.fillStyle=toHex(hsv(H,1,1));x.fillRect(0,0,220,120);let g=x.createLinearGradient(0,0,220,0);g.addColorStop(0,'#fff');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,220,120);g=x.createLinearGradient(0,0,0,120);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'#000');x.fillStyle=g;x.fillRect(0,0,220,120);
    dot.style.left=S*100+'%';dot.style.top=(1-V)*100+'%';dot.style.background=toHex(hsv(H,S,V));hue.value=H;const c=toHex(hsv(H,S,V));if(document.activeElement!==hex)hex.value=c;fromHex(c).forEach((v,i)=>{if(document.activeElement!==rgb[i])rgb[i].value=Math.round(v*255);});
  };
  const out=()=>{lock=true;set(toHex(hsv(H,S,V)));lock=false;paint();};
  const drag=e=>{const b=sv.getBoundingClientRect();S=Math.min(1,Math.max(0,(e.clientX-b.left)/b.width));V=1-Math.min(1,Math.max(0,(e.clientY-b.top)/b.height));out();};
  sv.addEventListener('pointerdown',e=>{sv.setPointerCapture(e.pointerId);drag(e);});sv.addEventListener('pointermove',e=>{if(sv.hasPointerCapture(e.pointerId))drag(e);});
  sv.addEventListener('keydown',e=>{const d={ArrowLeft:[-.03,0],ArrowRight:[.03,0],ArrowUp:[0,.03],ArrowDown:[0,-.03]}[e.key];if(!d)return;e.preventDefault();e.stopPropagation();S=Math.min(1,Math.max(0,S+d[0]));V=Math.min(1,Math.max(0,V+d[1]));out();});
  hue.addEventListener('input',()=>{H=+hue.value;if(S<.05)S=.8;if(V<.1)V=.8;out();});
  hex.addEventListener('input',()=>{const v=hex.value.startsWith('#')?hex.value:'#'+hex.value;if(/^#[0-9a-f]{6}$/i.test(v)){[H,S,V]=toHsv(fromHex(v));out();}});hex.addEventListener('blur',paint);
  rgb.forEach((q,i)=>q.addEventListener('input',()=>{const c=rgb.map(k=>Math.min(255,Math.max(0,+k.value||0))/255);[H,S,V]=toHsv(c);out();}));
  const sw=el('div.swatches',swatches.map(([n,c])=>el('button',{type:'button',title:n,'aria-label':n,style:'background:'+c,onclick:()=>{sfx.ui(1);[H,S,V]=toHsv(fromHex(c));out();}})));
  const r=el('div.group.color',el('h3',label),sv,hue,el('div.codes',hex,...rgb),swatches.length?sw:null);
  r.sync=()=>{if(lock)return;const n=toHsv(fromHex(get()));if(n[1]>.001&&n[2]>.001)H=n[0];S=n[1];V=n[2];paint();};r.sync();return r;
}
export const fmtKm=m=>m>=1e4?(m/1000).toFixed(0)+' km':m>=1000?(m/1000).toFixed(1).replace('.',',')+' km':Math.round(m/10)*10+' m';
export const fmtTime=s=>{s=Math.max(0,Math.round(s));const h=s/3600|0,m=(s%3600)/60|0;return h?h+' sa '+m+' dk':m?m+' dk':s+' sn';};
export const nf=(v,d=0)=>v.toLocaleString('tr-TR',{minimumFractionDigits:d,maximumFractionDigits:d});
export function download(name,data,type='application/json'){const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type})),a=el('a',{href:u,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);}
