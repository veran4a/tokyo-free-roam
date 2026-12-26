import {abs,min,max,floor,round,hypot,atan2,clamp,lerp,mod,hash,PI} from '../core/math.js';
import {S,DY,CITY_J,isEX,isEZ,hwX,hwZ,warp,unwarp,fd,gd,northOf,onDeck,kickerAt} from './layout.js';
import {ROADS,NET,ROAD,roadHits} from './roads.js';

const nodes=new Map();
const EXIT={2:['orman',0],7:['koy',0],'-2':['golyolu',0]},DEXIT={4:['kuzey',0],'-4':['kuzey',1]};
const nid=(t,a,b)=>t+a+','+b;

const breaks=ROADS.map(r=>new Set(r.kind==='pad'?[]:[0,r.n-1]));
const joins=new Map();
const link=(a,b)=>{const p=joins.get(a)||joins.set(a,new Set()).get(a);p.add(b);};
for(const j of NET.junctions){
  breaks[j.a.road].add(j.a.i);breaks[j.b.road].add(j.b.i);
  const p=nid('r',j.a.road,j.a.i),q=nid('r',j.b.road,j.b.i);link(p,q);link(q,p);
}
const BR=breaks.map(s=>[...s].sort((a,b)=>a-b));
export const roadBreaks=BR;

const STREETS=['Sakura','Tsubaki','Momiji','Yanagi','Kaede','Ume','Fuji','Ajisai','Hinoki','Matsuba','Suzuran','Asagao','Kikyō','Botan','Ran','Tachibana'];
export const streetName=(ax,k)=>STREETS[mod(k*5+ax*7,16)]+(ax?'-dōri':' Caddesi');
export const edgeName=e=>e.t==='r'?e.road.name:e.t==='d'?'Metropol Otoyolu':e.t==='u'?'Otoyol rampası':streetName(e.ax,e.ax?e.j:e.i);

const nodeMake=id=>{
  const t=id[0],[a,b]=id.slice(1).split(',').map(Number),n={id,t,a,b,x:0,y:0,z:0,out:null};
  if(t==='r'){const r=ROADS[a];n.x=r.X[b];n.y=r.Y[b];n.z=r.Z[b];}
  else{const w=warp(a*S,b*S);n.x=w[0];n.z=w[1];n.y=t==='d'?DY:0;}
  return n;
};
export const node=id=>{
  let n=nodes.get(id);
  if(!n){if(nodes.size>9000)nodes.clear();nodes.set(id,n=nodeMake(id));}
  return n;
};
const STREET_V={17:16.5,12:14,9:11.5};
function cityEdge(t,ax,i,j,dir){
  const a=dir>0?[i,j]:ax?[i+1,j]:[i,j+1],b=dir>0?(ax?[i+1,j]:[i,j+1]):[i,j];
  const hw=t==='d'?9:ax?hwZ(j):hwX(i),h=q=>ax?hwX(q[0]):hwZ(q[1]);
  const ta=t==='u'?'c':t,tb=t==='u'?'d':t,k=t==='s'?kickerAt(i,j,ax):null;
  return{t,ax,i,j,dir,a:nid(ta==='s'?'c':ta,...a),b:nid(tb==='s'?'c':tb,...b),len:S,hw,
    lanes:t==='d'?[2.1,6.3]:t==='u'?[12.87]:hw>15?[5,9.5]:hw>10?[2.1,6]:[2.3],
    v:t==='d'?24:t==='u'?15:STREET_V[hw],h0:t==='d'?0:h(a),h1:t==='d'?0:h(b),kick:k&&k.side===dir?k:null,key:t+ax+i+','+j+','+dir};
}
function roadEdge(r,i0,i1){
  const dir=i1>i0?1:-1,len=abs(i1-i0)*r.ds,lo=min(i0,i1),hi=max(i0,i1);
  let mw=99;for(let k=lo;k<=hi;k+=4)mw=min(mw,r.HW[k]);
  const hwy=r.kind==='highway';
  return{t:'r',road:r,i0,i1,dir,a:nid('r',r.index,i0),b:nid('r',r.index,i1),len,hw:r.spec.hw,
    lanes:hwy?(mw>12.4?[2.75,6.4,10.1]:[2.75,6.4]):[r.kind==='dirt'?1.5:r.kind==='village'?1.75:min(2.4,r.spec.hw*.5)],
    v:r.vmax,h0:0,h1:0,kick:null,key:'r'+r.index+','+i0+','+i1};
}
export function outEdges(n){
  if(n.out)return n.out;
  const o=[],{t,a,b}=n;
  if(t==='r'){
    const r=ROADS[a],B=BR[a],k=B.indexOf(b);
    if(k>0)o.push(roadEdge(r,b,B[k-1]));
    if(k<B.length-1)o.push(roadEdge(r,b,B[k+1]));
    for(const q of joins.get(n.id)||[])o.push(bridge(n.id,q));
    for(const [i,[id,end]] of Object.entries(EXIT)){const r2=ROAD[id];if(r2===r&&b===(end?r.n-1:0))o.push(bridge(n.id,nid('c',+i,CITY_J)));}
    for(const [i,[id,end]] of Object.entries(DEXIT)){const r2=ROAD[id];if(r2===r&&b===(end?r.n-1:0))o.push(bridge(n.id,nid('d',+i,CITY_J)));}
  }else if(t==='c'){
    o.push(cityEdge('s',1,a,b,1),cityEdge('s',1,a-1,b,-1),cityEdge('s',0,a,b-1,-1));
    if(b<CITY_J)o.push(cityEdge('s',0,a,b,1));
    if(isEZ(b)&&b<=CITY_J){if(mod(a,4)===2)o.push(cityEdge('u',1,a,b,1));if(mod(a-1,4)===2)o.push(cityEdge('u',1,a-1,b,-1));}
    if(isEX(a)){if(mod(b,4)===0&&b<CITY_J)o.push(cityEdge('u',0,a,b,1));if(mod(b-1,4)===0)o.push(cityEdge('u',0,a,b-1,-1));}
    if(b===CITY_J&&EXIT[a])o.push(bridge(n.id,nid('r',ROAD[EXIT[a][0]].index,0)));
  }else{
    if(isEZ(b))o.push(cityEdge('d',1,a,b,1),cityEdge('d',1,a-1,b,-1));
    if(isEX(a)){o.push(cityEdge('d',0,a,b-1,-1));if(b<CITY_J)o.push(cityEdge('d',0,a,b,1));}
    if(b===CITY_J&&DEXIT[a]){const r=ROAD.kuzey;o.push(bridge(n.id,nid('r',r.index,DEXIT[a][1]?r.n-1:0)));}
    const down=(ax,i,j,dir)=>{const u=cityEdge('u',ax,i,j,-dir);o.push({...u,a:u.b,b:u.a,rev:1,v:9,dir:u.dir,key:u.key+'r'});};
    if(isEZ(b)){if(mod(a-1,4)===2)down(1,a-1,b,-1);if(mod(a,4)===2)down(1,a,b,1);}
    if(isEX(a)){if(mod(b-1,4)===0)down(0,a,b-1,-1);if(mod(b,4)===0&&b<CITY_J)down(0,a,b,1);}
  }
  return n.out=o;
}
const bridge=(a,b)=>{const p=node(a),q=node(b);return{t:'b',a,b,len:hypot(p.x-q.x,p.z-q.z),v:10,lanes:[2],h0:0,h1:0,kick:null,key:'b'+a+b};};

const rampY=a=>{const t=clamp((a-35)/95,0,1);return DY*t*t*(3-2*t);};
export function edgePoint(e,s,lat,o){
  if(e.t==='b'){
    const p=node(e.a),q=node(e.b),L=e.len||1,t=s/L;
    o.x=lerp(p.x,q.x,t);o.y=lerp(p.y,q.y,t);o.z=lerp(p.z,q.z,t);o.tx=(q.x-p.x)/L;o.tz=(q.z-p.z)/L;return o;
  }
  if(e.t==='r'){
    const r=e.road,f=clamp(e.i0+e.dir*s/r.ds,0,r.n-1.0001),i=floor(f),t=f-i,tx=lerp(r.TX[i],r.TX[i+1],t),tz=lerp(r.TZ[i],r.TZ[i+1],t),l=lat*e.dir;
    o.x=lerp(r.X[i],r.X[i+1],t)+tz*l;o.z=lerp(r.Z[i],r.Z[i+1],t)-tx*l;o.y=lerp(r.Y[i],r.Y[i+1],t)+l*lerp(r.BK[i],r.BK[i+1],t);o.tx=tx*e.dir;o.tz=tz*e.dir;return o;
  }
  const u=e.rev?S-s:s,a=e.dir>0?u:S-u,l=lat*e.dir;
  let gx,gz,tx,tz;
  if(e.ax){gx=e.i*S+a;gz=e.j*S-l;tx=1;tz=gd(gx);}else{gx=e.i*S+l;gz=e.j*S+a;tx=fd(gz);tz=1;}
  const w=warp(gx,gz),n=(e.rev?-e.dir:e.dir)/hypot(tx,tz);
  o.x=w[0];o.z=w[1];o.tx=tx*n;o.tz=tz*n;o.y=e.t==='d'?DY:e.t==='u'?rampY(u):0;
  return o;
}

const HQ=[];
export function locate(X,Z,Y=0,yaw=null){
  if(northOf(X,Z)<0){
    const [gx,gz]=unwarp(X,Z),i=round(gx/S),j=min(CITY_J,round(gz/S)),dx=gx-i*S,dz=gz-j*S,deck=Y>DY-2&&onDeck(gx,gz);
    let alongX=abs(dz)<abs(dx);
    if(deck)alongX=isEZ(j)&&(!isEX(i)||alongX);
    let e;
    if(alongX){const k=floor(gx/S);e=cityEdge(deck?'d':'s',1,k,j,1);return near2(e,gx-k*S,X,Z,yaw);}
    const k=min(CITY_J-1,floor(gz/S));e=cityEdge(deck?'d':'s',0,i,k,1);return near2(e,clamp(gz-k*S,0,S),X,Z,yaw);
  }
  let r=null,i=0,bd=1e18;
  for(const h of roadHits(X,Z,2,HQ)){if(h.road.kind==='pad')continue;const d=abs(h.y-Y)*3+abs(h.lat);if(d<bd){bd=d;r=h.road;i=h.i+h.t;}}
  if(!r)for(const q of ROADS){if(q.kind==='pad')continue;for(let k=0;k<q.n;k+=2){const d=(q.X[k]-X)**2+(q.Z[k]-Z)**2;if(d<bd){bd=d;r=q;i=k;}}}
  const B=BR[r.index];let k=0;while(k<B.length-2&&B[k+1]<=i)k++;
  return near2(roadEdge(r,B[k],B[k+1]),(i-B[k])*r.ds,X,Z,yaw);
}
const TP={x:0,y:0,z:0,tx:0,tz:0};
function near2(e,s,X,Z,yaw){
  edgePoint(e,s,0,TP);
  const along=yaw===null?0:Math.sin(yaw)*TP.tx+Math.cos(yaw)*TP.tz;
  return{e,s,x:TP.x,y:TP.y,z:TP.z,along};
}
const reverse=e=>e.t==='r'?roadEdge(e.road,e.i1,e.i0):cityEdge(e.t,e.ax,e.i,e.j,-e.dir);

export const PEN={turn:1.6,rev:7};
const costOf=e=>e.len/e.v+(e.kick?1.5:0)+(e.rev?5:0)+(e.t==='s'?2.2:0);
export function findRoute(from,to,limit=26000){
  const A=locate(from.x,from.z,from.y||0,from.yaw??null),B=locate(to.x,to.z,to.y||0);
  const Ar=reverse(A.e),Br=reverse(B.e),starts=[[A.e,A.s,A.along<-.2?PEN.rev:0],[Ar,Ar.len-A.s,A.along>.2?PEN.rev:0]],goals=[[B.e,B.s],[Br,Br.len-B.s]];
  const ex=node(B.e.a),ey=node(B.e.b),hx=B.x,hz=B.z,VM=31;
  const H=n=>max(0,hypot(n.x-hx,n.z-hz)-20)/VM;
  const D=new Map(),P=new Map(),heap=[];
  const push=(f,id,g)=>{heap.push([f,id,g]);let i=heap.length-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}};
  const pop=()=>{const r=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let i=0;for(;;){let c=i*2+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[i][0]<=heap[c][0])break;[heap[c],heap[i]]=[heap[i],heap[c]];i=c;}}return r;};
  let best=1e18,end=null;
  for(const [e,s,p] of starts){
    for(const [g,gs] of goals)if(g.key===e.key&&gs>=s){const c=(gs-s)/e.v+p;if(c<best){best=c;end={direct:e,s,gs};}}
    const c=(e.len-s)/e.v+p;if(!(D.get(e.b)<=c)){D.set(e.b,c);P.set(e.b,{e,s});push(c+H(node(e.b)),e.b,c);}
  }
  let it=0;
  while(heap.length&&it++<limit){
    const [f,id,g]=pop();
    if(f>=best)break;
    if(g>D.get(id))continue;
    const n=node(id),pe=P.get(id).e;
    for(const [q,gs] of goals)if(q.a===id&&q.key.slice(1)!==pe.key.slice(1)){const c=g+gs/q.v;if(c<best){best=c;end={q,gs,id};}}
    for(const e of outEdges(n)){
      if(e.b===pe.a&&e.t===pe.t)continue;
      const c=g+costOf(e)+(e.t==='s'&&pe.t==='s'&&e.ax!==pe.ax?PEN.turn:0);
      if(c<(D.get(e.b)??1e18)-1e-9){D.set(e.b,c);P.set(e.b,{e,s:0});push(c+H(node(e.b)),e.b,c);}
    }
  }
  if(!end)return null;
  const segs=[];
  if(end.direct)segs.push([end.direct,end.s,end.gs]);
  else{
    if(end.gs>.5)segs.push([end.q,0,end.gs]);
    let id=end.id,g=0;
    while(id&&g++<4000){const p=P.get(id);segs.push([p.e,p.s,p.e.len]);if(p.s>0||starts.some(q=>q[0]===p.e))break;id=p.e.a;}
    segs.reverse();
  }
  return trace(segs,to,best);
}
function trace(segs,to,time){
  const X=[],Y=[],Z=[],D=[],V=[],LN=[],steps=[],p={x:0,y:0,z:0,tx:0,tz:0};
  let d=0,lastT=null,lastE=null;
  const add=(v,l=0)=>{const n=X.length;if(n){const q=hypot(p.x-X[n-1],p.z-Z[n-1]);if(q<.6)return;d+=q;}X.push(p.x);Y.push(p.y);Z.push(p.z);D.push(d);V.push(v);LN.push(l);};
  for(const [e,s0,s1] of segs){
    if(e.t==='b'){lastE=lastE||e;continue;}
    const n=max(1,Math.ceil((s1-s0)/10)),trim=lastE?min(9,(s1-s0)*.2):0;
    edgePoint(e,s0+min(14,(s1-s0)*.4),0,p);
    if(lastT){
      const cr=lastT[0]*p.tz-lastT[1]*p.tx,dt=lastT[0]*p.tx+lastT[1]*p.tz,ang=atan2(cr,dt)*180/PI;
      const kind=abs(ang)<28?(e.t==='u'&&!e.rev?'ramp':e.t==='u'?'exit':lastE&&lastE.t==='r'&&e.t==='r'&&lastE.road!==e.road?'keep':null):abs(ang)>150?'uturn':(ang<0?'left':'right');
      if(kind)steps.push({d,kind,name:edgeName(e)});
    }
    for(let k=0;k<=n;k++){edgePoint(e,lerp(s0+trim,s1-(e===segs[segs.length-1][0]?0:min(9,(s1-s0)*.2)),k/n),0,p);add(e.v,e.t==='r'&&e.road.kind==='highway'?6.4:e.lanes[0]);}
    lastT=[p.tx,p.tz];lastE=e;
  }
  p.x=to.x;p.y=to.y||0;p.z=to.z;add(8);
  steps.push({d,kind:'goal',name:''});
  const T=new Float64Array(X.length);for(let i=X.length-2;i>=0;i--)T[i]=T[i+1]+(D[i+1]-D[i])/V[i];
  return{X:Float32Array.from(X),Y:Float32Array.from(Y),Z:Float32Array.from(Z),D:Float32Array.from(D),V:Float32Array.from(V),L:Float32Array.from(LN),T,n:X.length,len:d,time,steps,i:0,left:d,eta:T[0],off:0};
}
export function follow(r,x,z){
  let bi=r.i,bd=1e18,bt=0;
  for(let i=max(0,r.i-6);i<min(r.n-1,r.i+30);i++){
    const ax=r.X[i],az=r.Z[i],ex=r.X[i+1]-ax,ez=r.Z[i+1]-az,L=ex*ex+ez*ez||1,t=clamp(((x-ax)*ex+(z-az)*ez)/L,0,1),d=(x-ax-ex*t)**2+(z-az-ez*t)**2;
    if(d<bd){bd=d;bi=i;bt=t;}
  }
  r.i=bi;r.off=Math.sqrt(bd);r.at=lerp(r.D[bi],r.D[bi+1],bt);r.left=r.len-r.at;r.eta=lerp(r.T[bi],r.T[bi+1],bt);
  r.next=null;for(const s of r.steps)if(s.d>r.at+3){r.next=s;break;}
  return r;
}
