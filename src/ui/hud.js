import {G,on} from '../core/state.js';
import {el,root,current} from './ui.js';
import {icon,nf,fmtKm,fmtTime} from './dom.js';
import {lights,cam,RT} from '../core/game.js';
import {gps} from '../core/gps.js';
import {drift} from '../core/drift.js';
import {PLACES} from '../core/places.js';
import {drawMap,toScreen,arrow,pin,flag,COL} from './mapdraw.js';
import {post} from '../core/game.js';
import {PI,min,max,abs,round,clamp,lerp,hypot,sin,cos} from '../core/math.js';

const F='Bahnschrift,"DIN Alternate","Roboto Condensed","Segoe UI",sans-serif';
const gc=el('canvas.gauge'),mc=el('canvas.mini'),x=gc.getContext('2d'),m=mc.getContext('2d');
const nav=el('div.nav'),navI=el('canvas',{width:64,height:64}),navD=el('b'),navT=el('span'),eta=el('div.eta');nav.append(navI,el('div',navD,navT));
const dr=el('div.drift'),drP=el('b'),drC=el('i'),drS=el('span');dr.append(drP,drC,drS);
const reg=el('div.region'),regN=el('strong'),regS=el('span');reg.append(regN,regS);
const fps=el('div.fps'),air=el('div.air'),hint=el('div.hint');
const hud=el('div.hud',{'aria-hidden':'true'},mc,nav,eta,gc,dr,reg,air,hint);root.prepend(fps);root.prepend(hud);
let D=1,GS=300,MS=220,mz=1,t=0,ft=0;
const size=()=>{D=min(2,devicePixelRatio||1);GS=gc.clientWidth||300;MS=mc.clientWidth||220;gc.width=GS*D;gc.height=GS*.86*D|0;mc.width=mc.height=MS*D;};
addEventListener('resize',size);
let rT=0;
on('region',(n,isNew)=>{regN.textContent=n;regS.textContent=isNew?'Yeni bölge keşfedildi':'';reg.classList.add('on');clearTimeout(rT);rT=setTimeout(()=>reg.classList.remove('on'),3600);});
let aT=0;on('air',s=>{air.textContent=nf(s,1)+' sn havada';air.classList.add('on');clearTimeout(aT);aT=setTimeout(()=>air.classList.remove('on'),1700);});
export function showHint(tx,ms=9000){hint.innerHTML=tx;hint.classList.add('on');setTimeout(()=>hint.classList.remove('on'),ms);}
const lamp=(X,Y,on,col,tx)=>{x.fillStyle=on?col:'rgba(241,236,242,.16)';x.font='600 11px '+F;x.textAlign='center';x.fillText(tx,X,Y);};
const tri=(X,Y,d,on)=>{x.fillStyle=on?'#6ee28a':'rgba(241,236,242,.16)';x.beginPath();x.moveTo(X+d*9,Y);x.lineTo(X-d*4,Y-7);x.lineTo(X-d*4,Y+7);x.fill();};
let ang=0;
function gauge(v){
  const s=G.settings,k=GS/300*D,mph=s.units==='mph',sp=abs(v.vf)*3.6*(mph?.6214:1),r=v.rpm,red=v.t.redline,mx=Math.ceil(red/1000)*1000,mode=s.gauge,ev=v.t.electric;
  x.setTransform(k,0,0,k,0,0);x.clearRect(0,0,300,260);
  const cx=168,cy=136,R=112,A0=PI*.80,A1=PI*2.06,at=q=>lerp(A0,A1,clamp(q/mx,0,1));
  ang+=(r-ang)*.45;
  if(mode!=='digital'){
    const g=x.createRadialGradient(cx,cy,30,cx,cy,R+14);g.addColorStop(0,'rgba(15,12,19,.62)');g.addColorStop(.8,'rgba(15,12,19,.40)');g.addColorStop(1,'rgba(15,12,19,0)');x.fillStyle=g;x.beginPath();x.arc(cx,cy,R+14,0,7);x.fill();
    x.lineCap='butt';x.lineWidth=3;x.strokeStyle='rgba(241,236,242,.28)';x.beginPath();x.arc(cx,cy,R,A0,at(red*.93));x.stroke();x.strokeStyle='#ff5a4e';x.beginPath();x.arc(cx,cy,R,at(red*.93),A1);x.stroke();
    x.lineWidth=7;x.strokeStyle=r>red*.93?'#ff5a4e':'#f3a6c4';x.beginPath();x.arc(cx,cy,R-8,A0,at(ang));x.stroke();
    x.font='600 13px '+F;x.textAlign='center';x.textBaseline='middle';
    const st=mx>13000?2000:1000;
    for(let q=0;q<=mx;q+=st/2){const a=at(q),c=cos(a),n=sin(a),M=q%st===0;x.strokeStyle=q>=red*.93?'#ff5a4e':M?'rgba(241,236,242,.9)':'rgba(241,236,242,.4)';x.lineWidth=M?2:1;x.beginPath();x.moveTo(cx+c*(R-(M?15:13)),cy+n*(R-(M?15:13)));x.lineTo(cx+c*(R-1),cy+n*(R-1));x.stroke();if(M){x.fillStyle=q>=red*.93?'#ff8a80':'#d9d0de';x.fillText(q/1000,cx+c*(R-27),cy+n*(R-27));}}
    if(mode==='analog'){const a=at(ang);x.strokeStyle='#fff';x.lineWidth=3;x.lineCap='round';x.beginPath();x.moveTo(cx-cos(a)*14,cy-sin(a)*14);x.lineTo(cx+cos(a)*(R-20),cy+sin(a)*(R-20));x.stroke();x.fillStyle='#fff';x.beginPath();x.arc(cx,cy,6,0,7);x.fill();}
  }else{
    x.fillStyle='rgba(15,12,19,.55)';x.beginPath();x.roundRect(56,196,232,7,3.5);x.fill();x.fillStyle=r>red*.93?'#ff5a4e':'#f3a6c4';x.beginPath();x.roundRect(56,196,232*clamp(ang/mx,.02,1),7,3.5);x.fill();
  }
  x.textBaseline='alphabetic';x.shadowColor='rgba(0,0,0,.7)';x.shadowBlur=8;x.fillStyle='#fff';
  const gearT=v.rev&&v.vf<.8?'R':ev?'D':v.shiftT>0?'·':String(v.gear);
  if(mode==='analog'){x.font='600 34px '+F;x.textAlign='center';x.fillText(round(sp),cx,cy+58);x.font='500 12px '+F;x.fillStyle='#cfc5d5';x.fillText(mph?'mil/sa':'km/sa',cx,cy+74);x.font='600 24px '+F;x.fillStyle='#f3a6c4';x.fillText(gearT,cx+70,cy+72);}
  else if(mode==='both'){x.textAlign='center';x.font='600 66px '+F;x.fillText(round(sp),cx,cy+26);x.font='500 13px '+F;x.fillStyle='#cfc5d5';x.fillText(mph?'mil/sa':'km/sa',cx,cy+43);x.font='600 34px '+F;x.fillStyle=r>red*.93?'#ff5a4e':'#f3a6c4';x.fillText(gearT,cx,cy-36);}
  else{const Y=180,X=250;x.textAlign='right';x.font='600 '+(mode==='digital'?86:68)+'px '+F;x.fillText(round(sp),X,Y);x.textAlign='left';x.font='500 13px '+F;x.fillStyle='#cfc5d5';x.fillText(mph?'mil/sa':'km/sa',X+4,Y);x.font='600 30px '+F;x.fillStyle=r>red*.93?'#ff5a4e':'#f3a6c4';x.fillText(gearT,X+6,Y-22);}
  x.shadowBlur=0;
  const nx=mode==='digital'?56:cx-54,nw=mode==='digital'?232:108,ny=mode==='digital'?210:cy+54;
  if(mode!=='analog'){x.fillStyle='rgba(241,236,242,.18)';x.beginPath();x.roundRect(nx,ny,nw,5,2.5);x.fill();if(v.nitro>.01){x.fillStyle=v.nosOn?'#ffffff':'#8fd3ff';x.beginPath();x.roundRect(nx,ny,max(5,nw*v.nitro),5,2.5);x.fill();}}
  else{x.lineWidth=5;x.strokeStyle='rgba(241,236,242,.18)';x.beginPath();x.arc(cx,cy,R+8,PI*.62,PI*.38,true);x.stroke();x.strokeStyle='#8fd3ff';x.beginPath();x.arc(cx,cy,R+8,PI*.62,PI*(.62-.24*v.nitro),true);x.stroke();}
  if(v.boost>.05&&mode==='both'){x.fillStyle='#cfc5d5';x.font='500 11px '+F;x.textAlign='center';x.fillText('Turbo '+nf(v.boost*1.4,1)+' bar',cx,cy+75);}
  const L=246,b=lights.blink<.5;x.textBaseline='middle';
  tri(56,L,-1,(lights.left||lights.hazard)&&b);tri(288,L,1,(lights.right||lights.hazard)&&b);
  lamp(88,L,lights.head,'#8fe0a8','FAR');lamp(122,L,lights.head&&lights.high,'#7fb2ff','UZUN');lamp(156,L,v.hand,'#ff7a6e','EL F.');lamp(188,L,v.absOn>0,'#ffc46b','ABS');lamp(218,L,v.tcsOn>0,'#ffc46b','TCS');lamp(248,L,v.espOn>0,'#ffc46b','ESP');
  if(!lights.engine){x.fillStyle='#ff7a6e';x.font='600 13px '+F;x.textAlign='center';x.fillText('Motor kapalı',cx,cy-72);}
}
export function turnIcon(c,kind,S=64){
  c.clearRect(0,0,S,S);c.save();c.scale(S/64,S/64);c.strokeStyle=c.fillStyle='#f1ecf2';c.lineWidth=7;c.lineCap='round';c.lineJoin='round';
  const f=kind==='right'||kind==='keep'||kind==='exit'?-1:1;if(f<0){c.translate(64,0);c.scale(-1,1);}
  c.beginPath();
  if(kind==='left'||kind==='right'){c.moveTo(42,54);c.lineTo(42,32);c.quadraticCurveTo(42,22,32,22);c.lineTo(20,22);c.stroke();c.beginPath();c.moveTo(24,9);c.lineTo(9,22);c.lineTo(24,35);c.fill();}
  else if(kind==='uturn'){c.moveTo(46,54);c.lineTo(46,26);c.arc(33,26,13,0,PI,true);c.lineTo(20,40);c.stroke();c.beginPath();c.moveTo(8,36);c.lineTo(20,52);c.lineTo(32,36);c.fill();}
  else if(kind==='goal'){c.beginPath();c.arc(32,26,12,0,7);c.stroke();c.beginPath();c.moveTo(32,40);c.lineTo(32,56);c.stroke();}
  else if(kind==='ramp'||kind==='keep'||kind==='exit'){c.moveTo(38,55);c.lineTo(38,40);c.lineTo(24,22);c.stroke();c.beginPath();c.moveTo(15,28);c.lineTo(17,9);c.lineTo(33,18);c.fill();}
  else{c.moveTo(32,55);c.lineTo(32,24);c.stroke();c.beginPath();c.moveTo(19,26);c.lineTo(32,8);c.lineTo(45,26);c.fill();}
  c.restore();
}
const TX={left:'Sola dön',right:'Sağa dön',uturn:'Geri dön',ramp:'Rampaya çık',exit:'Rampadan in',keep:'Yola katıl',goal:'Hedef'};
let lastK='',view={};
const clipC=(w,h)=>{m.beginPath();m.arc(w/2,h/2,w/2-2*D,0,7);};
function mini(v){
  const w=mc.width,sp=abs(v.vf),tz=clamp(1.45-sp*.0125,.62,1.45);mz+=(tz-mz)*.06;
  const o=view={x:v.p.x,z:v.p.z,k:mz*.62*D,w,h:w,cx:w/2,cy:w*.62,rot:v.yaw,dpr:D,route:gps.route,player:v.p};
  m.save();m.setTransform(1,0,0,1,0,0);m.clearRect(0,0,w,w);clipC(w,w);m.clip();
  drawMap(m,o);
  const edge=(X,Z,draw,keep)=>{let [a,b]=toScreen(o,X,Z);const dx=a-w/2,dy=b-w/2,d=hypot(dx,dy),R=w/2-14*D;if(d>R){if(!keep)return;a=w/2+dx/d*R;b=w/2+dy/d*R;}draw(a,b);};
  for(const p of PLACES)if(hypot(p.x-v.p.x,p.z-v.p.z)<900)edge(p.x,p.z,(a,b)=>pin(m,a,b,p.kind,.86*D,true));
  for(const q of G.marks)edge(q.x,q.z,(a,b)=>flag(m,a,b,.62*D,'#ffd08a'));
  if(G.target)edge(G.target.x,G.target.z,(a,b)=>flag(m,a,b,.8*D),true);
  arrow(m,o.cx,o.cy,0,9.5*D);
  const na=v.yaw,nr=w/2-13*D,nx=w/2+sin(na)*nr,ny=w/2-cos(na)*nr;m.fillStyle='#15121a';m.beginPath();m.arc(nx,ny,8*D,0,7);m.fill();m.fillStyle='#f3a6c4';m.font=`700 ${11*D}px ${F}`;m.textAlign='center';m.textBaseline='middle';m.fillText('K',nx,ny+.5*D);
  m.restore();m.setTransform(1,0,0,1,0,0);m.lineWidth=2*D;m.strokeStyle='rgba(241,236,242,.42)';clipC(w,w);m.stroke();
}
let nk='';
function navi(){
  const r=gps.route,n=r?.next;hud.classList.toggle('route',!!r);
  if(!r)return;
  const d=n?n.d-r.at:0,k=n?.kind||'goal';
  if(k!==nk){nk=k;turnIcon(navI.getContext('2d'),d>450&&k!=='goal'?'on':k);}
  navD.textContent=fmtKm(max(0,d));navT.textContent=n?.kind==='goal'?(G.target?.name||'Hedef'):TX[k]+(n?.name?', '+n.name:'');
  eta.textContent=fmtKm(r.left)+' · '+fmtTime(r.eta);
}
function drifts(){
  const d=drift,on=d.on&&d.score>40||d.show>0;dr.classList.toggle('on',on);if(!on)return;
  if(d.on){drP.textContent=nf(round(d.score));drC.textContent=d.combo>1?'×'+nf(d.combo,d.combo%1?2:0):'';drS.textContent=`${round(abs(d.angle))}° · ${nf(d.time,1)} sn · ${round(d.dist)} m`;dr.classList.remove('lost','rec');}
  else{const l=d.last;drP.textContent=l.lost?'Çarptın':nf(l.pts);drC.textContent='';drS.textContent=l.lost?'Puan gitti':l.best?'Yeni rekor':`${nf(l.time,1)} sn · ${round(l.dist)} m`;dr.classList.toggle('lost',l.lost);dr.classList.toggle('rec',l.best);}
}
export const perf={fps:0,ms:0,low:0};
let naviK=0;
export function updateHud(dt){
  const s=G.settings,drv=G.mode==='drive'||G.mode==='bench',show=G.mode==='drive'&&s.hud&&!current;
  if(hud.dataset.on!==String(show)){hud.dataset.on=show;if(show)size();}
  const f=s.showFps||G.mode==='bench';fps.hidden=!f;
  if(f&&(ft-=dt)<0){ft=.25;fps.textContent=round(perf.fps)+' FPS · '+nf(perf.ms,1)+' ms'+(post.gpu.ok&&post.gpu.ms?' · GPU '+nf(post.gpu.ms,1)+' ms':'')+(post.view.dyn<1?' · dinamik ölçek %'+round(post.view.scale*100):'');}
  const c=G.car,v=G.vehicle;
  if(drv&&(cam.mode===4||cam.mode===5)&&c?.naviX&&!(++naviK%4)){drawMap(c.naviX,{x:v.p.x,z:v.p.z,k:.95,w:256,h:256,cx:128,cy:165,rot:v.yaw,dpr:1.3,route:gps.route,player:v.p});arrow(c.naviX,128,165,0,13);c.naviT.needsUpdate=true;}
  if(!show)return;
  t+=dt;gauge(v);drifts();
  if(t>1/45){t=0;mini(v);navi();}
}
export {size as hudSize};
