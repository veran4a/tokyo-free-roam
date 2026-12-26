import {S,DY,CITY_J,CITY_EDGE,isEX,isEZ,hwX,hwZ,warp,unwarp,gg,ff,blockType} from '../world/layout.js';
import {ROADS,RIVER} from '../world/roads.js';
import {shoreZ,LAKE,baseHeight,forestMask,mountainMask,countryMask} from '../world/relief.js';
import {PI,min,max,floor,round,clamp,lerp,hypot} from '../core/math.js';

export const COL={bg:'#15121a',block:'#221d29',park:'#1f3029',street:'#3b3444',main:'#5a5064',deck:'#e9a94b',water:'#16303d',route:'#f3a6c4',player:'#ffffff'};
const roadPath=[],tun=[],br=[];
for(const r of ROADS){
  const p=new Path2D();
  if(r.kind!=='pad'){p.moveTo(r.X[0],r.Z[0]);for(let i=2;i<r.n;i+=2)p.lineTo(r.X[i],r.Z[i]);p.lineTo(r.X[r.n-1],r.Z[r.n-1]);}
  else{for(let i=0;i<r.n;i++)i?p.lineTo(r.X[i],r.Z[i]):p.moveTo(r.X[i],r.Z[i]);}
  roadPath[r.index]=p;
  const seg=(A,out)=>{const q=new Path2D();let on=false,any=false;for(let i=0;i<r.n;i++){if(A[i]){on?q.lineTo(r.X[i],r.Z[i]):q.moveTo(r.X[i],r.Z[i]);on=true;any=true;}else on=false;}if(any)out.push([r,q]);};
  if(r.kind!=='pad'){seg(r.TN,tun);seg(r.BR,br);}
}
const sea=new Path2D();sea.moveTo(-20000,16000);for(let x=-20000;x<=20000;x+=60)sea.lineTo(x,shoreZ(x));sea.lineTo(20000,16000);sea.closePath();
const river=new Path2D();{const P=RIVER.X?RIVER:null;if(P)for(let i=0;i<P.n;i+=2)i?river.lineTo(P.X[i],P.Z[i]):river.moveTo(P.X[i],P.Z[i]);}
const ORDER=[...ROADS].sort((a,b)=>(a.kind==='highway')-(b.kind==='highway')||(b.kind==='dirt')-(a.kind==='dirt'));
let relief=null;
const RX0=-3300,RX1=4100,RZ0=880,RZ1=6300,RS=20;
export function buildRelief(){
  const w=(RX1-RX0)/RS,h=(RZ1-RZ0)/RS,c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d'),im=x.createImageData(w,h);let j=0,prev=null;
  const step=()=>{
    const t0=performance.now();
    while(j<h&&performance.now()-t0<5){
      const row=new Float32Array(w);
      for(let i=0;i<w;i++){
        const X=RX0+(i+.5)*RS,Z=RZ0+(j+.5)*RS,y=baseHeight(X,Z);row[i]=y;
        const f=forestMask(X,Z),k=countryMask(X,Z),sh=clamp(((i?row[i-1]:y)-y)*.03+(prev?(prev[i]-y)*.045:0),-.5,.5),hh=clamp(y/260,0,1);
        let r=lerp(33,24,f),g=lerp(40,42,f),b=lerp(38,36,f);r=lerp(r,44,k*.7);g=lerp(g,50,k*.7);b=lerp(b,38,k*.7);r=lerp(r,78,hh*.8);g=lerp(g,74,hh*.8);b=lerp(b,82,hh*.8);
        const e=1+sh*1.3,o=(j*w+i)*4;im.data[o]=r*e;im.data[o+1]=g*e;im.data[o+2]=b*e;im.data[o+3]=255*clamp((Z-(CITY_EDGE+gg(X-ff(Z))))/60+.5,0,1)*clamp(min(i,w-1-i)/22,0,1);
      }
      prev=row;j++;
    }
    if(j<h)setTimeout(step,12);else{x.putImageData(im,0,0);relief=c;}
  };
  step();
}
const city={key:'',blocks:null,parks:null,small:null,main:null,deck:null};
function cityPaths(i0,i1,j0,j1){
  const k=[i0,i1,j0,j1].join();if(k===city.key)return city;city.key=k;
  const B=city.blocks=new Path2D(),P=city.parks=new Path2D(),Sm=city.small=new Path2D(),Mn=city.main=new Path2D(),D=city.deck=new Path2D(),n=(i1-i0)*(j1-j0)>900?1:3;
  const line=(p,x0,z0,x1,z1,q)=>{for(let t=0;t<=q;t++){const w=warp(lerp(x0,x1,t/q),lerp(z0,z1,t/q));t?p.lineTo(w[0],w[1]):p.moveTo(w[0],w[1]);}};
  const jT=min(j1,CITY_J);
  if(n>1)for(let i=i0;i<i1;i++)for(let j=j0;j<jT;j++){
    const a=i*S+hwX(i)+5,b=(i+1)*S-hwX(i+1)-5,c=j*S+hwZ(j)+5,d=(j+1)*S-hwZ(j+1)-5,t=blockType(i,j)==='park'?P:B;
    [[a,c],[(a+b)/2,c],[b,c],[b,(c+d)/2],[b,d],[(a+b)/2,d],[a,d],[a,(c+d)/2]].forEach(([x,z],q)=>{const w=warp(x,z);q?t.lineTo(w[0],w[1]):t.moveTo(w[0],w[1]);});t.closePath();
  }
  for(let i=i0;i<=i1;i++){const q=(jT-j0)*n;line(isEX(i)?Mn:Sm,i*S,j0*S,i*S,jT*S,q);if(isEX(i))line(D,i*S,j0*S,i*S,jT*S+9,q);}
  for(let j=j0;j<=jT;j++){const q=(i1-i0)*n;line(isEZ(j)?Mn:Sm,i0*S,j*S,i1*S,j*S,q);if(isEZ(j))line(D,i0*S,j*S,i1*S,j*S,q);}
  return city;
}
export function drawMap(c,o){
  const {x,z,k,w,h,rot=0,dpr=1}=o,co=Math.cos(rot),si=Math.sin(rot),R=hypot(w,h)/2/k,px=1/k;
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.fillStyle=COL.bg;c.fillRect(0,0,w,h);
  const cx=o.cx??w/2,cy=o.cy??h/2;
  c.setTransform(-k*co,-k*si,k*si,-k*co,cx,cy);
  c.translate(-x,-z);
  c.lineCap='round';c.lineJoin='round';
  const reach=max(hypot(cx,cy),hypot(w-cx,cy),hypot(cx,h-cy),hypot(w-cx,h-cy))/k;
  if(z+reach>CITY_EDGE-100){
    c.fillStyle='#1f2b27';c.fillRect(-20000,RZ0+230,40000,13000);
    if(relief){c.imageSmoothingEnabled=true;c.drawImage(relief,RX0,RZ0,RX1-RX0,RZ1-RZ0);}
    c.fillStyle=COL.water;c.fill(sea);c.beginPath();c.arc(LAKE.x,LAKE.z,LAKE.r,0,7);c.fill();
    c.strokeStyle=COL.water;c.lineWidth=max(11,1.5*px);c.stroke(river);
  }
  const [gx,gz]=unwarp(x,z);
  if(gz-reach<CITY_EDGE+80){
    const lim=o.big?min(60,Math.ceil(reach/S)+1):Math.ceil(reach/S)+1,ci=round(gx/S),cj=round(gz/S),st=o.big?4:1,i0=floor((ci-lim)/st)*st,i1=Math.ceil((ci+lim)/st)*st,j0=floor((min(cj,CITY_J)-lim)/st)*st,j1=Math.ceil((cj+lim)/st)*st;
    if(j0<CITY_J){
      const p=cityPaths(i0,i1,j0,j1),far=k<.09*dpr;
      if((i1-i0)*(j1-j0)<=900){c.fillStyle=COL.block;c.fill(p.blocks);c.fillStyle=COL.park;c.fill(p.parks);}
      c.strokeStyle=COL.street;c.lineWidth=max(17,(far?.5:1.4)*px*dpr);c.globalAlpha=far?.55:1;c.stroke(p.small);c.globalAlpha=1;
      c.strokeStyle=COL.main;c.lineWidth=max(30,(far?.9:2.4)*px*dpr);c.stroke(p.main);
      c.strokeStyle='#1b1720';c.lineWidth=max(17,2.6*px*dpr);c.globalAlpha=.6;c.stroke(p.deck);c.globalAlpha=1;
      c.strokeStyle=COL.deck;c.lineWidth=max(11,1.5*px*dpr);c.stroke(p.deck);
    }
  }
  if(z+reach>CITY_EDGE-200){
    const wd=r=>max(r.spec.hw*1.9,({highway:3,coast:2.2,forest:2.1,mountain:2.1,village:1.7,dirt:1.3,ramp:1.6,pad:2}[r.kind])*px*dpr);
    c.strokeStyle='#120f16';for(const r of ORDER){if(r.kind==='dirt')continue;c.lineWidth=wd(r)+1.6*px*dpr;c.stroke(roadPath[r.index]);}
    for(const r of ORDER){c.strokeStyle=r.spec.color;c.lineWidth=wd(r);if(r.kind==='dirt')c.setLineDash([9*px*dpr,4*px*dpr]);c.stroke(roadPath[r.index]);c.setLineDash([]);}
    c.lineCap='butt';
    for(const [r,p] of tun){c.strokeStyle='#15121a';c.lineWidth=wd(r)*.62;c.setLineDash([5*px*dpr,4*px*dpr]);c.stroke(p);c.setLineDash([]);}
    c.strokeStyle='#ffffff';c.globalAlpha=.55;for(const [r,p] of br){c.lineWidth=.9*px*dpr;c.stroke(p);}c.globalAlpha=1;c.lineCap='round';
  }
  const rt=o.route;
  if(rt){
    const p=new Path2D(),i0=rt.i;let lx=x,lz=z;
    if(o.player){p.moveTo(o.player.x,o.player.z);}else p.moveTo(rt.X[i0],rt.Z[i0]);
    const st=k<.12*dpr?3:1;
    for(let i=i0+1;i<rt.n;i+=st)p.lineTo(rt.X[i],rt.Z[i]);p.lineTo(rt.X[rt.n-1],rt.Z[rt.n-1]);
    c.strokeStyle='#15121a';c.lineWidth=max(9,7*px*dpr);c.stroke(p);c.strokeStyle=COL.route;c.lineWidth=max(6,4.4*px*dpr);c.stroke(p);
  }
  c.setTransform(1,0,0,1,0,0);
}
export const toScreen=(o,X,Z)=>{const {x,z,k,rot=0}=o,co=Math.cos(rot),si=Math.sin(rot),a=X-x,b=Z-z;return[(o.cx??o.w/2)+k*(-co*a+si*b),(o.cy??o.h/2)+k*(-si*a-co*b)];};
export const toWorld=(o,sx,sy)=>{const u=(sx-(o.cx??o.w/2))/o.k,v=(sy-(o.cy??o.h/2))/o.k;return[o.x-u,o.z-v];};
export function arrow(c,x,y,a,s,col='#fff'){
  c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(0,-s);c.lineTo(s*.72,s*.8);c.lineTo(0,s*.42);c.lineTo(-s*.72,s*.8);c.closePath();
  c.lineWidth=s*.34;c.strokeStyle='#15121a';c.lineJoin='round';c.stroke();c.fillStyle=col;c.fill();c.restore();
}
const G2={
  city:c=>{c.fillRect(-4,-1,3,6);c.fillRect(-.5,-5,4.5,10);},tower:c=>{c.beginPath();c.moveTo(0,-6);c.lineTo(4,5);c.lineTo(1.6,5);c.lineTo(0,1.5);c.lineTo(-1.6,5);c.lineTo(-4,5);c.fill();},
  road:c=>{c.beginPath();c.moveTo(-2,-5);c.lineTo(2,-5);c.lineTo(4.6,5);c.lineTo(-4.6,5);c.fill();},service:c=>{c.fillRect(-4,-5,5.5,10);c.fillRect(2.6,-2,1.6,6);},
  rest:c=>{c.font='700 10px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText('P',0,.6);},view:c=>{c.beginPath();c.moveTo(-5.5,4.5);c.lineTo(-1,-4.5);c.lineTo(1.4,0);c.lineTo(2.6,-1.8);c.lineTo(5.5,4.5);c.fill();},
  harbour:c=>{c.beginPath();c.arc(0,1,4,0,PI);c.lineWidth=1.7;c.stroke();c.fillRect(-.9,-5,1.8,10);},light:c=>{c.beginPath();c.moveTo(-1.6,-3);c.lineTo(1.6,-3);c.lineTo(2.8,5);c.lineTo(-2.8,5);c.fill();c.fillRect(-2.4,-5.6,4.8,1.8);}
};
export function pin(c,x,y,kind,s,known,hover){
  c.save();c.translate(x,y);c.scale(s,s);
  c.beginPath();c.arc(0,0,hover?10.5:9,0,7);c.fillStyle=known?'#f1ecf2':'#5b5263';c.fill();c.lineWidth=2;c.strokeStyle='#15121a';c.stroke();
  c.fillStyle=c.strokeStyle='#1d1823';G2[kind]?.(c);c.restore();
}
export function flag(c,x,y,s,col=COL.route){
  c.save();c.translate(x,y);c.scale(s,s);c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-3,-6,-8,-9,-8,-15);c.arc(0,-15,8,PI,0);c.bezierCurveTo(8,-9,3,-6,0,0);c.fillStyle=col;c.fill();c.lineWidth=1.6;c.strokeStyle='#15121a';c.stroke();c.beginPath();c.arc(0,-15,3,0,7);c.fillStyle='#15121a';c.fill();c.restore();
}
