import {abs,min,max,floor,round,hypot,sqrt,clamp,lerp,sstep,pow} from '../core/math.js';
import {S,DY,CITY_J,CITY_EDGE,isEX,isEZ,hwX,hwZ,unwarp,fd,gd,onDeck} from './layout.js';
import {roadHits,groundHeight,PORTALS} from './roads.js';
import {SEA,LAKE,shoreZ} from './relief.js';
import {TILE} from './nature-gen.js';

export const SURF={ASPHALT:0,WALK:1,GRASS:2,DIRT:3,SAND:4,WOOD:5,CONCRETE:6,WATER:7};
export const GRIP=[1,.96,.62,.74,.5,.86,.97,.3];
export const ROLL=[.012,.014,.07,.035,.11,.016,.013,.4];

export const world={city:new Map(),tiles:new Map(),version:0};
export const key=(a,b)=>a+','+b;
const near={k:'',v:-1,surf:[],col:[],obb:[],circ:[],slab:[]};
export {near};

export function refreshNear(X,Z){
  const [gx,gz]=unwarp(X,Z),a=floor(gx/S-.5),b=floor(gz/S-.5),c=floor(X/TILE-.5),d=floor(Z/TILE-.5),k=a+'|'+b+'|'+c+'|'+d;
  if(k===near.k&&near.v===world.version)return;
  near.k=k;near.v=world.version;
  for(const q of['surf','col','obb','circ','slab'])near[q].length=0;
  if(gz<CITY_EDGE+S)for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
    const ch=world.city.get(key(i,j));
    if(!ch)continue;
    for(const q of ch.col)near.col.push(q);
    for(const q of ch.surf)near.surf.push(q);
  }
  if(gz>CITY_EDGE-S)for(let i=c;i<=c+1;i++)for(let j=d;j<=d+1;j++){
    const t=world.tiles.get(key(i,j));
    if(!t)continue;
    for(let q=0;q<t.obb.length;q+=8)near.obb.push({x:t.obb[q],z:t.obb[q+1],hx:t.obb[q+2],hz:t.obb[q+3],c:t.obb[q+4],s:t.obb[q+5],y0:t.obb[q+6],y1:t.obb[q+7]});
    for(let q=0;q<t.circ.length;q+=5)near.circ.push({x:t.circ[q],z:t.circ[q+1],r:t.circ[q+2],y0:t.circ[q+3],y1:t.circ[q+4]});
    for(let q=0;q<t.slab.length;q+=7)near.slab.push({x:t.slab[q],z:t.slab[q+1],hx:t.slab[q+2],hz:t.slab[q+3],c:t.slab[q+4],s:t.slab[q+5],h:t.slab[q+6]});
  }
}
export function surfHeight(s,gx,gz){
  const F=s.F,ex=gx-F.ox,ez=gz-F.oz,lz=F.s*ex+F.c*ez;
  if(s.t==='c')return s.h;
  const t=clamp((lz-s.a)/s.len,0,1);
  if(s.t==='k')return s.H*pow(t,1.45);
  if(s.t==='r')return s.H*t*t*(3-2*t);
  return s.h0+s.H*(lz-s.a)/s.len;
}
export function terrainAt(X,Z){
  const a=floor(X/TILE),b=floor(Z/TILE),t=world.tiles.get(key(a,b));
  if(!t||!t.heights)return groundHeight(X,Z);
  const n=48,u=clamp((X-a*TILE)/4,0,n-.0001),v=clamp((Z-b*TILE)/4,0,n-.0001),i=floor(u),j=floor(v),p=u-i,q=v-j,H=t.heights,k=j*(n+1)+i;
  const h00=H[k],h10=H[k+1],h01=H[k+n+1],h11=H[k+n+2];
  return q>p?h00+(h01-h00)*q+(h11-h01)*p:h00+(h10-h00)*p+(h11-h10)*q;
}
const hits=[];
export const info={type:0,road:null,deck:false};
export function heightAt(X,Z,yr){
  const g=unwarp(X,Z),gx=g[0],gz=g[1];
  info.road=null;info.deck=false;
  if(gz<CITY_EDGE){
    const i=round(gx/S),j=round(gz/S),dx=abs(gx-i*S),dz=abs(gz-j*S),kx=dx-hwX(i),kz=dz-hwZ(j),k=min(kx,kz);
    let h=.15*sstep(0,.28,k);
    info.type=k>.1?SURF.WALK:SURF.ASPHALT;
    if(yr>=DY&&onDeck(gx,gz)){h=DY;info.type=SURF.ASPHALT;info.deck=true;}
    for(const s of near.surf){
      if(gx<s.x0||gx>s.x1||gz<s.z0||gz>s.z1)continue;
      const q=surfHeight(s,gx,gz);
      if(q<=yr&&q>h){h=q;info.type=s.t==='k'?SURF.WOOD:s.t==='r'?SURF.ASPHALT:SURF.CONCRETE;info.deck=s.t==='r'||q>DY-1;}
    }
    return h;
  }
  let best=-1e9,under=false,high=false;
  roadHits(X,Z,2.4,hits);
  for(const r of hits){
    const o=r.road,i=r.i;
    if(i<o.cut0||i>=o.cut1){if(r.d<=r.hw)high=high||false;continue;}
    const tn=o.TN[i]&&o.TN[min(i+1,o.n-1)],br=o.BR[i]&&o.BR[min(i+1,o.n-1)];
    if(tn&&r.d<r.hw+1.2&&yr<r.y+9)under=true;
    let y;
    if(r.d<=r.hw)y=r.y;
    else if(!tn&&!br&&r.d<r.hw+1.7)y=r.y-(r.d-r.hw)/1.7*.75;
    else continue;
    if(y<=yr&&y>best){best=y;info.type=r.d>r.hw?SURF.GRASS:o.surface==='dirt'?(br?SURF.WOOD:SURF.DIRT):SURF.ASPHALT;info.road=o;}
  }
  for(const s of near.slab){
    const dx=X-s.x,dz=Z-s.z,u=s.c*dx-s.s*dz,v=s.s*dx+s.c*dz;
    if(abs(u)<=s.hx&&abs(v)<=s.hz&&s.h<=yr&&s.h>best){best=s.h;info.type=SURF.CONCRETE;}
  }
  if(!under&&best>-1e8)for(const p of PORTALS){
    const dx=X-p.x,dz=Z-p.z;
    if(abs(dx)+abs(dz)>30)continue;
    const u=dx*p.dx+dz*p.dz,v=abs(dx*p.dz-dz*p.dx);
    if(u>-3&&u<13&&v<p.hw+4.6&&abs(best-p.y)<3){under=true;break;}
  }
  if(!under){
    const h=terrainAt(X,Z);
    if(h>best&&(h<=yr||best<-1e8)){
      best=h;
      const sh=Z-shoreZ(X);
      info.type=(h<SEA-.1&&sh>-60)||(hypot(X-LAKE.x,Z-LAKE.z)<LAKE.r&&h<LAKE.y-.2)?SURF.WATER:sh>-95&&h<4.4?SURF.SAND:SURF.GRASS;
    }
  }
  if(best<-1e8)best=terrainAt(X,Z);
  return best;
}
export const waterAt=(X,Z)=>Z>5200?SEA:hypot(X-LAKE.x,Z-LAKE.z)<LAKE.r+30?LAKE.y:-1e3;
export function sample(X,Z,yr,o){
  const h=heightAt(X,Z,yr);
  o.h=h;o.type=info.type;o.road=info.road;o.deck=info.deck;
  const e=.22,a=heightAt(X+e,Z,yr),b=heightAt(X-e,Z,yr),c=heightAt(X,Z+e,yr),d=heightAt(X,Z-e,yr);
  const g=(p,q)=>{const u=p-h,v=h-q;return abs(u)>.42?(abs(v)>.42?0:v/e):abs(v)>.42?u/e:(p-q)/(2*e);};
  const gx=g(a,b),gz=g(c,d),l=1/sqrt(gx*gx+gz*gz+1);
  o.nx=-gx*l;o.ny=l;o.nz=-gz*l;
  return o;
}
export function ceilingAt(X,Z,y){
  const g=unwarp(X,Z);
  if(g[1]<CITY_EDGE)return onDeck(g[0],g[1])&&y<DY-.6?DY-1.45:1e9;
  let c=1e9;
  roadHits(X,Z,0,hits);
  for(const r of hits){
    const o=r.road;
    if(o.BR[r.i]&&r.y-1>y)c=min(c,r.y-(o.kind==='highway'?1.9:1.2));
    if(o.TN[r.i]&&y>r.y-1&&y<r.y+9)c=min(c,r.y+(o.kind==='highway'?6:4.6)*sqrt(max(.1,1-(r.lat/(r.hw+1))**2)));
  }
  return c;
}
const ph=[];
export function pushOut(x,z,R,y0,y1,out){
  out.n=0;
  const add=(nx,nz,pen,kind)=>{if(out.n<out.list.length){const q=out.list[out.n++];q.nx=nx;q.nz=nz;q.pen=pen;q.kind=kind;}};
  const g=unwarp(x,z),gx=g[0],gz=g[1];
  if(gz<CITY_EDGE+30){
    const box=(x0,x1,z0,z1,kind)=>{
      if(gx<x0-R||gx>x1+R||gz<z0-R||gz>z1+R)return;
      const nx=clamp(gx,x0,x1),nz=clamp(gz,z0,z1);
      let dx=gx-nx,dz=gz-nz,d=hypot(dx,dz),pen;
      if(d>=R)return;
      if(d<1e-5){
        const a=gx-x0,b=x1-gx,c=gz-z0,e=z1-gz,m=min(a,b,c,e);
        dx=m===a?-1:m===b?1:0;dz=dx?0:m===c?-1:1;pen=m+R;
      }else{dx/=d;dz/=d;pen=R-d;}
      const ux=dx+fd(gz)*dz,uz=dz+gd(gx)*dx,l=hypot(ux,uz);
      add(ux/l,uz/l,pen,kind);
    };
    for(const b of near.col)if(y0+.28<b.y1&&y1>b.y0)box(b.x0,b.x1,b.z0,b.z1,0);
    for(const s of near.surf){
      if((s.t!=='k'&&s.t!=='r')||gx<s.x0-R||gx>s.x1+R||gz<s.z0-R||gz>s.z1+R)continue;
      const h=surfHeight(s,clamp(gx,s.x0,s.x1),clamp(gz,s.z0,s.z1));
      if(h>y0+.7&&y0>-2&&(s.t==='k'||h-y0<8.2))box(s.x0,s.x1,s.z0,s.z1,0);
    }
  }
  if(gz>CITY_EDGE-40){
    for(const b of near.obb){
      if(y0+.28>b.y1||y1<b.y0)continue;
      const dx=x-b.x,dz=z-b.z,u=b.c*dx-b.s*dz,v=b.s*dx+b.c*dz;
      if(abs(u)>b.hx+R||abs(v)>b.hz+R)continue;
      const cu=clamp(u,-b.hx,b.hx),cv=clamp(v,-b.hz,b.hz);
      let eu=u-cu,ev=v-cv,d=hypot(eu,ev),pen;
      if(d>=R)continue;
      if(d<1e-5){const a=b.hx-abs(u),c=b.hz-abs(v);if(a<c){eu=u<0?-1:1;ev=0;pen=a+R;}else{eu=0;ev=v<0?-1:1;pen=c+R;}}
      else{eu/=d;ev/=d;pen=R-d;}
      add(b.c*eu+b.s*ev,-b.s*eu+b.c*ev,pen,0);
    }
    for(const c of near.circ){
      if(y0+.2>c.y1||y1<c.y0)continue;
      const dx=x-c.x,dz=z-c.z,d=hypot(dx,dz)||1e-4,m=R+c.r;
      if(d<m)add(dx/d,dz/d,m-d,1);
    }
    roadHits(x,z,2.6,ph);
    for(const r of ph){
      const o=r.road,i=r.i,k=min(i+1,o.n-1),dy=y0-r.y;
      if(dy<-1.4||dy>1.05)continue;
      const tx=lerp(o.TX[i],o.TX[k],r.t),tz=lerp(o.TZ[i],o.TZ[k],r.t);
      if(o.TN[i]&&o.TN[k]){
        const lim=r.hw+.85-R;
        if(r.d>lim&&r.d<r.hw+1.6){const s=r.lat>0?-1:1;add(s*tz,-s*tx,r.d-lim,0);}
        continue;
      }
      const s=r.lat>0?1:-1;
      if((s>0?o.GL:o.GR)[i]&&(s>0?o.GL:o.GR)[k]){
        if(r.d<r.hw+.2){if(r.d>r.hw-R)add(-s*tz,s*tx,r.d-r.hw+R,2);}
        else if(r.d<r.hw+.36+R)add(s*tz,-s*tx,r.hw+.36+R-r.d,2);
      }
      if(o.MD[i]&&o.MD[k]&&r.d<.32+R)add(s*tz,-s*tx,.32+R-r.d,0);
    }
  }
  return out;
}
export const makeHits=()=>({n:0,list:Array.from({length:12},()=>({nx:0,nz:0,pen:0,kind:0}))});
