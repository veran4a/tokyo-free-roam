import {PI,sin,cos,abs,min,max,floor,round,pow,sqrt,hypot,sign,atan2,clamp,lerp,sstep,mod,hash,RNG,fbm2,vnoise} from '../core/math.js';
import {GS,Geo,frameA,L2G,WHITE,cell,mul} from './geo.js';
import {PROP} from './prop-types.js';
import {northOf} from './layout.js';
import {SEA,LAKE,shoreZ,mountainMask,countryMask,forestMask} from './relief.js';
import {ROADS,ROAD,RIVER,PORTALS,riverHalf,riverDist,groundHeight,roadHits,fieldCell,FIELD} from './roads.js';
import {useContext,midrise,torii,lantern,lamp,vending,DARK} from './city-gen.js';

export const TILE=192;
export const NATURE_GEOS=['terrain','nroad','nline','ndirt','shoulder','conc','metal','timber','glow','beacon','lit','sign','signh','shop','screen','bill','stream','paddy','office','resi','tile','glass','sig','metalD','concD','glowD'];
const ROAD_GEOS=['nroad','nline','ndirt','stream','paddy'];
export const SPECIES=['sugi','broad','pine','bamboo','bush','rock','sakura','rice'];

export const VILLAGES=[
  {name:'Tanbo Köyü',x:2350,z:2830,r:210},
  {name:'Hinokaze',x:2290,z:4080,r:170},
  {name:'Kawabata',x:1840,z:1840,r:130}
];
export const TOWN={name:'Umikaze',x:760,z:5430,r:430};
export const PORT={name:'Kurohama Limanı',x:-690,z:5400};
export const LIGHTHOUSE={x:700,z:5618};

let T=null,B=null;
const steel=[.45,.47,.5],rail=[.72,.74,.76],concrete=[.8,.8,.8];

const at=(r,i,lat,dy=0)=>[r.X[i]+lat*r.TZ[i],r.Y[i]+clamp(lat,-r.HW[i],r.HW[i])*r.BK[i]+dy,r.Z[i]-lat*r.TX[i]];
const yawAt=(r,i)=>atan2(r.TX[i],r.TZ[i]);
const inside=(x,z)=>x>=T.x0&&x<T.x0+TILE&&z>=T.z0&&z<T.z0+TILE;
const prop=(type,x,y,z,yaw)=>T.props.push(PROP[type],x,y,z,yaw);
const circle=(x,z,r,y0,y1)=>T.circ.push(x,z,r,y0,y1);
const solid=(l0,l1,a0,a1,y0,y1)=>{
  const m=L2G((l0+l1)/2,(a0+a1)/2),F=GS.F;
  T.obb.push(m[0],m[1],abs(l1-l0)/2,abs(a1-a0)/2,F.c,F.s,y0+F.oy,y1+F.oy);
};
const slab=(x,z,hx,hz,yaw,h)=>T.slab.push(x,z,hx,hz,cos(yaw),sin(yaw),h);

function strip(G,r,i,l0,l1,y0,y1,col,uv=9,dbl=false){
  const j=i+1,s0=i*r.ds,s1=j*r.ds,a=at(r,i,l0,y0),b=at(r,j,l0,y0),c=at(r,j,l1,y1),d=at(r,i,l1,y1);
  const k=G.k,put=(p,l,s)=>G.raw(p[0],p[1],p[2],0,0,0,l/uv,s/uv,col,l,s);
  put(a,l0,s0);put(b,l0,s1);put(c,l1,s1);put(d,l1,s0);
  G.faceNormal(k);G.I.push(k,k+1,k+2,k,k+2,k+3);
  if(dbl){const q=G.k;put(d,l1,s0);put(c,l1,s1);put(b,l0,s1);put(a,l0,s0);G.faceNormal(q);G.I.push(q,q+1,q+2,q,q+2,q+3);}
}
function lineAt(r,i,f,w,col,t0=0,t1=1,y=.018){
  const G=B.nline,j=i+1,p=(k,l)=>at(r,k,l,y),mixp=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
  const l0=f(i),l1=f(j),a0=p(i,l0-w/2),a1=p(j,l1-w/2),b0=p(i,l0+w/2),b1=p(j,l1+w/2);
  G.rawQuad(mixp(a0,a1,t0),mixp(a0,a1,t1),mixp(b0,b1,t1),mixp(b0,b1,t0),[0,0,1,1],col);
}
const covered=(r,i,lat)=>{
  const p=at(r,i,lat);
  for(const h of roadHits(p[0],p[2],0,HB))if(h.road!==r&&abs(h.y-p[1])<1.2&&h.d<h.hw-.2)return true;
  return false;
};
const HA=[],HB=[];

function roadSegment(r,i,lod){
  const hw=r.HW[i],dirt=r.kind==='dirt',G=dirt?B.ndirt:B.nroad;
  G.hw=hw;
  const lift=r.kind==='pad'?-.01:0;
  if(i>=r.cut0&&i<r.cut1){
    const n=lod?2:r.kind==='highway'?6:4,j=i+1;
    for(let q=0;q<n;q++){
      const a=-1+2*q/n,b=-1+2*(q+1)/n,h0=r.HW[i],h1=r.HW[j],s0=i*r.ds,s1=j*r.ds,k=G.k;
      const pt=(ii,l,s)=>{const p=at(r,ii,l,lift);G.raw(p[0],p[1],p[2],0,0,0,p[0]/9,p[2]/9,dirt?[.62,.47,.33]:WHITE,l,s);};
      pt(i,a*h0,s0);pt(j,a*h1,s1);pt(j,b*h1,s1);pt(i,b*h0,s0);
      G.faceNormal(k);G.I.push(k,k+1,k+2,k,k+2,k+3);
    }
    if(!r.BR[i]&&!r.TN[i])for(const s of[1,-1]){
      const c=dirt?[.4,.33,.22]:[.42,.4,.36],w=dirt?1.4:1.7;
      if(s>0)strip(B.shoulder,r,i,hw-.02,hw+w,lift-.005,-.75,c);else strip(B.shoulder,r,i,-hw-w,-hw+.02,-.75,lift-.005,c);
    }
  }
  if(!dirt&&r.kind!=='pad'&&i>=r.cut0&&i<r.cut1)markings(r,i);
  if(r.BR[i]&&r.BR[min(i+1,r.n-1)])bridgeSegment(r,i,lod);
  if(r.TN[i]&&r.TN[min(i+1,r.n-1)])tunnelSegment(r,i);
  if(!r.TN[i])barriers(r,i,lod);
  if(!lod)furniture(r,i);
}
function markings(r,i){
  const W=[.88,.88,.86],Y=[.95,.58,.08],j=i+1,hi=r.kind==='highway';
  const edge=s=>k=>s*(r.HW[k]-(hi?1:.4));
  for(const s of[1,-1])if(!covered(r,i,s*(r.HW[i]-.3))&&!covered(r,i,s*(r.HW[i]+.6)))lineAt(r,i,edge(s),.16,W);
  if(hi){
    if(!r.MD[i])for(const s of[1,-1])lineAt(r,i,()=>s*.28,.15,Y);
    else for(const s of[1,-1])lineAt(r,i,()=>s*.95,.15,W);
    if(i%4<2)for(const s of[1,-1]){
      const wide=r.HW[i]>11.6;
      lineAt(r,i,()=>s*(wide?4.55:4.2),.15,W);
      if(wide)lineAt(r,i,()=>s*8.2,.15,W);
    }
    return;
  }
  if(r.kind==='village')return;
  let open=false;
  if(covered(r,i,0))return;
  const tight=abs(r.CV[i])>.008;
  if(tight)for(const s of[1,-1])lineAt(r,i,()=>s*.13,.11,Y);
  else if(i%3===0)lineAt(r,i,()=>0,.14,W);
}
function bridgeSegment(r,i,lod){
  const wood=r.kind==='dirt'||(r.id==='golyolu'),C=wood?B.timber:B.conc,j=i+1,hw=r.HW[i]+.34,th=wood?.5:r.kind==='highway'?1.9:1.2,c=wood?[.42,.28,.17]:concrete;
  strip(C,r,i,-hw,hw,-th,-th,c);
  const k=C.k,p=(q,l,y)=>{const o=at(r,q,l,y);C.raw(o[0],o[1],o[2],0,0,0,l/9,q*r.ds/9,c);};
  C.k=k;C.I.length-=6;C.I.push(k-4,k-2,k-3,k-4,k-1,k-2);for(let q=0;q<4;q++)for(let z=0;z<3;z++)C.N[(k-4+q)*3+z]*=-1;
  for(const s of[1,-1]){
    const a=at(r,i,s*hw,-th),b=at(r,j,s*hw,-th),e=at(r,j,s*hw,.02),f=at(r,i,s*hw,.02);
    if(s>0)C.rawQuad(b,a,f,e,[0,0,.4,.1],c);else C.rawQuad(a,b,e,f,[0,0,.4,.1],c);
    const g=at(r,i,s*(hw-.5),0),h=at(r,j,s*(hw-.5),0);
    if(s>0)C.rawQuad(f,g,h,e,[0,0,.1,.4],c);else C.rawQuad(e,h,g,f,[0,0,.1,.4],c);
  }
  const every=wood?3:r.kind==='highway'?11:7;
  if(i%every===0){
    const o=at(r,i,0,-th),gy=max(groundHeight(o[0],o[2]),-20)-1.5;
    if(o[1]-gy>2){
      GS.F=frameA(o[0],o[2],yawAt(r,i),0);
      let blocked=false;
      for(const h of roadHits(o[0],o[2],2.5,HB))if(h.road!==r&&h.y<o[1]-3)blocked=true;
      if(!blocked){
        const w=r.kind==='highway'?2.2:.9;
        for(const s of r.kind==='highway'?[-1,1]:[0]){
          const x=s*hw*.55;
          if(wood)for(const q of[-1,1])C.box(q*hw*.7-.16,gy,-.16,q*hw*.7+.16,o[1]+.05,.16,c);
          else{B.conc.box(x-w,gy,-1.1,x+w,o[1]-1,1.1,[.74,.74,.76],10,false);if(o[1]<9+gy+20)solid(x-w,x+w,-1.1,1.1,gy,o[1]-1);}
        }
        if(!wood)B.conc.box(-hw*.86,o[1]-1.1,-1.3,hw*.86,o[1]+.02,1.3,[.74,.74,.76]);
      }
    }
  }
  if(r.kind==='highway'&&r.Z[i]>shoreZ(r.X[i])+40&&i%64===0&&i>200)pylon(r,i);
}
function pylon(r,i){
  const o=at(r,i,0,0),hw=r.HW[i]+1.6,H=62,L=B.metal,c=[.72,.74,.78];
  GS.F=frameA(o[0],o[2],yawAt(r,i),0);
  for(const s of[1,-1]){
    L.beam([s*hw,-22,0],[s*hw,o[1]+16,0],2.4,c,2.4);L.beam([s*hw,o[1]+16,0],[s*3.4,o[1]+H,0],2.2,c,2.2);
    solid(s*hw-1.2,s*hw+1.2,-1.2,1.2,-20,o[1]+20);
    B.beacon.box(s*3.4-.4,o[1]+H+1,-.4,s*3.4+.4,o[1]+H+1.8,.4,[8,.2,.1]);
  }
  L.beam([-hw,o[1]+15,0],[hw,o[1]+15,0],1.6,c,2);L.beam([-3.4,o[1]+H-2,0],[3.4,o[1]+H-2,0],1.6,c,2);
  for(const s of[1,-1])for(const d of[1,-1])for(let q=1;q<=9;q++){
    const k=clamp(i+d*q*3,0,r.n-1),e=at(r,k,s*(r.HW[k]+.2),.8),top=[s*(3.4+(hw-3.4)*(q-1)*.03),o[1]+H-3-(9-q)*3.4,0];
    const F=GS.F,dx=e[0]-F.ox,dz=e[2]-F.oz,la=F.c*dx-F.s*dz,lb=F.s*dx+F.c*dz;
    L.beam(top,[la,e[1],lb],.16,[.85,.86,.9]);
  }
  for(let q=0;q<10;q++)for(const s of[1,-1])B.glow.box(s*(hw+1.25)-.05,o[1]+2+q*1.4,-.3,s*(hw+1.25)+.05,o[1]+2.7+q*1.4,.3,[.5,2.2,3.4]);
}
function tunnelSegment(r,i){
  const j=i+1,hw=r.HW[i]+.9,H=r.kind==='highway'?7.6:5.8,n=14,C=B.conc,prof=[[hw,0],[hw,H*.42]];
  for(let q=1;q<n;q++){const a=q/n*PI;prof.push([hw*cos(a),H*.42+H*.58*sin(a)]);}
  prof.push([-hw,H*.42],[-hw,0]);
  for(let q=0;q<prof.length-1;q++){
    const [l0,y0]=prof[q],[l1,y1]=prof[q+1],a=at(r,i,l0,y0),b=at(r,j,l0,y0),c=at(r,j,l1,y1),d=at(r,i,l1,y1),t=q<1||q>prof.length-3?[.92,.9,.84]:[.5,.5,.5];
    C.rawQuad(a,b,c,d,[q*.1,i*.4,q*.1+.1,i*.4+.4],t);
  }
  for(const s of[1,-1]){
    const a=at(r,i,s*(hw-.05),1.02),b=at(r,j,s*(hw-.05),1.02),c=at(r,j,s*(hw-.05),1.16),d=at(r,i,s*(hw-.05),1.16);
    if(s>0)B.glow.rawQuad(a,b,c,d,[0,0,1,1],[2.6,1.5,.15]);else B.glow.rawQuad(b,a,d,c,[0,0,1,1],[2.6,1.5,.15]);
    if(i%2===0){
      const l=s*hw*.52,y=H*.42+H*.58*sqrt(max(0,1-.27))-.25,p=[at(r,i,l-.35,y),at(r,j,l-.35,y),at(r,j,l+.35,y),at(r,i,l+.35,y)];
      B.glow.rawQuad(p[3],p[2],p[1],p[0],[0,0,1,1],[7,4.4,2]);
    }
  }
}
function portal(p){
  const hw=p.hw+.9,H=p.hw>10?7.6:5.8,top=p.hw>10?21:18,W=hw+13,C=B.conc,c=[.78,.77,.74],D=13;
  GS.F=frameA(p.x,p.z,atan2(p.dx,p.dz),p.y);
  const n=14;let prev=[hw,H*.42];
  for(let q=1;q<=n;q++){
    const a=q/n*PI,cur=[hw*cos(a),H*.42+H*.58*sin(a)];
    C.quad([cur[0],cur[1],0],[prev[0],prev[1],0],[prev[0],top,0],[cur[0],top,0],[cur[0]/9,cur[1]/9,prev[0]/9,top/9],c);
    prev=cur;
  }
  for(const s of[1,-1]){
    const x0=s>0?hw:-W,x1=s>0?W:-hw;
    C.quad([x1,-3,0],[x0,-3,0],[x0,top,0],[x1,top,0],[0,0,1.4,2],c);
    const o=s*W;
    if(s>0)C.quad([o,-3,D],[o,-3,0],[o,top,0],[o,top,D],[0,0,1.3,2],c);else C.quad([o,-3,0],[o,-3,D],[o,top,D],[o,top,0],[0,0,1.3,2],c);
    solid(min(s*hw+s*.2,s*W),max(s*hw+s*.2,s*W),0,D,-3,top);
  }
  C.quad([-W,top,0],[W,top,0],[W,top,D+4],[-W,top,D+4],[0,0,3,1.4],c);C.quad([W,top,0],[-W,top,0],[-W,top,D+4],[W,top,D+4],[0,0,3,1.4],c);
  C.box(-W,top-.1,-.5,W,top+.9,.3,[.7,.69,.66]);
  B.signh.face(0,-1,0,H+2.4,-.12,8.4,2.1,cell(4,16,57),[1.4,1.4,1.4]);
  B.metal.box(-4.4,H+1.2,-.1,4.4,H+3.6,0,DARK);
  for(const s of[1,-1])B.glow.box(s*(hw+.5)-.12,0,-.3,s*(hw+.5)+.12,H*.8,-.02,[4,2.3,.3]);
}
function barriers(r,i,lod){
  const hi=r.kind==='highway',bridge=r.BR[i];
  for(const [G,s] of[[r.GL,1],[r.GR,-1]]){
    if(!G[i]||!G[min(i+1,r.n-1)])continue;
    const l=s*(r.HW[i]+.05),w=s*.3;
    if((hi||bridge)&&!(bridge&&r.kind==='dirt')&&r.id!=='golyolu'){
      const j=i+1,C=B.conc,h=.95,p=(k,x,y)=>at(r,k,s*(r.HW[k]+x),y),a=p(i,.05,-.1),b=p(j,.05,-.1),c=p(j,.05,h),d=p(i,.05,h),e=p(i,.36,h),f=p(j,.36,h),g=p(i,.36,-.4),q=p(j,.36,-.4),col=[.92,.92,.95];
      const face=(m,n,o,t,u)=>s>0?C.rawQuad(m,n,o,t,u,col):C.rawQuad(n,m,t,o,u,col);
      face(a,b,c,d,[0,0,.4,.1]);face(d,c,f,e,[0,0,.4,.04]);face(q,g,e,f,[0,0,.4,.14]);
      const m=p(i,.03,.62),n=p(j,.03,.62),o=p(j,.03,.66),t=p(i,.03,.66),gc=s>0?[.5,2.6,4.2]:[3.8,.5,1.6];
      if(hi)s>0?B.glow.rawQuad(m,n,o,t,[0,0,1,1],gc):B.glow.rawQuad(n,m,t,o,[0,0,1,1],gc);
    }else if(bridge){
      GS.F=frameA(0,0,0);const a=at(r,i,l,.9),b=at(r,i+1,s*(r.HW[i+1]+.05),.9),c=at(r,i,l,-.2);
      B.timber.beam([a[0],a[1],a[2]],[b[0],b[1],b[2]],.14,[.5,.32,.18]);B.timber.beam([a[0],a[1]-.42,a[2]],[b[0],b[1]-.42,b[2]],.1,[.5,.32,.18]);B.timber.beam([c[0],c[1],c[2]],[a[0],a[1]+.12,a[2]],.18,[.45,.28,.16]);
    }else{
      const M=lod?B.metal:B.metal,j=i+1,p=(k,x,y)=>at(r,k,s*(r.HW[k]+x),y);
      const row=[[.10,.42],[.03,.50],[.10,.58],[.03,.67],[.10,.76]];
      for(let q=0;q<4;q++){
        const A=p(i,row[q][0],row[q][1]),C=p(j,row[q][0],row[q][1]),D=p(j,row[q+1][0],row[q+1][1]),E=p(i,row[q+1][0],row[q+1][1]);
        M.rawQuad(A,C,D,E,[0,0,1,1],rail);M.rawQuad(C,A,E,D,[0,0,1,1],rail);
      }
      if(!lod){
        GS.F=frameA(0,0,0);const o=p(i,.18,-.4),t=p(i,.18,.72);
        B.metal.beam(o,t,.11,[.6,.62,.64]);
        if(i%3===0){const e=p(i,.0,.60);GS.F=frameA(e[0],e[2],yawAt(r,i),e[1]);B.glowD.box(-.03,-.05,-.02,.03,.05,.02,s>0?[2.6,1.4,.1]:[1.8,1.8,1.9]);}
      }
    }
  }
  if(r.MD[i]&&r.MD[min(i+1,r.n-1)]){
    const C=B.conc,j=i+1,c=[.86,.86,.88];
    for(const s of[1,-1]){
      const a=at(r,i,s*.32,-.02),b=at(r,j,s*.32,-.02),e=at(r,j,s*.12,.85),f=at(r,i,s*.12,.85);
      if(s>0)C.rawQuad(b,a,f,e,[0,0,.4,.09],c);else C.rawQuad(a,b,e,f,[0,0,.4,.09],c);
    }
    strip(C,r,i,-.12,.12,.85,.85,c);
  }
}
function furniture(r,i){
  const hi=r.kind==='highway',yaw=yawAt(r,i),h=hash(r.index*977+i,3,55);
  if(hi&&i%9===4&&!r.TN[i]&&r.MD[i]){
    const o=at(r,i,0,.8);GS.F=frameA(o[0],o[2],yaw,o[1]);
    B.metal.cyl(0,0,0,9,.13,.09,8,steel,false);
    for(const s of[1,-1]){B.metal.beam([0,8.8,0],[s*2.6,9.3,0],.09,steel);B.metal.box(s*2.4-.5,9.24,-.16,s*2.4+.5,9.36,.16,steel);B.glow.box(s*2.4-.44,9.18,-.12,s*2.4+.44,9.23,.12,[4.6,4.4,3.8]);}
  }
  if(hi&&i%95===40&&!r.TN[i]&&r.HW[i]>12)gantry(r,i);
  if(hi||r.TN[i])return;
  if((r.kind==='coast'||r.id==='orman')&&i%11===5&&!r.BR[i]&&!covered(r,i,r.HW[i]+1.2)){
    const o=at(r,i,r.HW[i]+.9,-.1);GS.F=frameA(o[0],o[2],yaw,o[1]);
    useContext(T,B,{...B,metal:B.metalD,conc:B.concD,glow:B.glowD},()=>lamp(0,0,1,0,7.2,2));
  }
  if(r.kind==='mountain'&&abs(r.CV[i])>.012&&i%4===0){
    const s=r.CV[i]>0?-1:1,o=at(r,i,s*(r.HW[i]+.95),0),ry=yaw+(r.CV[i]>0?PI*.5:-PI*.5);
    if(!covered(r,i,s*(r.HW[i]+.95))){
      GS.F=frameA(o[0],o[2],yaw,groundHeight(o[0],o[2])-.2);
      const y=1.9;B.metal.box(-.04,0,-.04,.04,2.3,.04,steel);
      for(const d of[1,-1]){B.metal.box(-.45,y-.4,d*.05-.02,.45,y+.4,d*.05+.02,[.03,.03,.03]);
        const f=s*(d>0?1:1);for(let q=0;q<2;q++){const x=(q-.5)*.36;B.glowD.quad([x-.12*f,y-.3,d*.075],[x+.02*f,y-.3,d*.075],[x+.14*f,y,d*.075],[x,y,d*.075],[0,0,1,1],[2.4,1.6,.1]);B.glowD.quad([x+.02*f,y-.3,d*.075],[x-.12*f,y-.3,d*.075],[x,y,d*.075],[x+.14*f,y,d*.075],[0,0,1,1],[2.4,1.6,.1]);
          B.glowD.quad([x,y,d*.075],[x+.14*f,y,d*.075],[x+.02*f,y+.3,d*.075],[x-.12*f,y+.3,d*.075],[0,0,1,1],[2.4,1.6,.1]);B.glowD.quad([x+.14*f,y,d*.075],[x,y,d*.075],[x-.12*f,y+.3,d*.075],[x+.02*f,y+.3,d*.075],[0,0,1,1],[2.4,1.6,.1]);}}
      circle(o[0],o[2],.12,o[1]-1,o[1]+2.4);
    }
  }
  for(const [G,s] of[[r.GL,1],[r.GR,-1]]){
    if(G[i]||r.BR[i]||r.kind==='pad'||covered(r,i,s*(r.HW[i]+1.6)))continue;
    const p=(lat)=>{const o=at(r,i,s*(r.HW[i]+lat));return[o[0],groundHeight(o[0],o[2]),o[2]];};
    const free=(q)=>!riverDist(q[0],q[2])||riverDist(q[0],q[2]).d>riverHalf(0)+4;
    if((r.kind==='forest'||r.kind==='mountain'||r.kind==='coast')&&i%9===2){const q=p(.75);if(free(q))prop('delineator',q[0],q[1],q[2],yaw);}
    if((r.kind==='dirt'||r.kind==='village'||r.kind==='forest')&&hash(floor(i/14)+r.index*71,s,88)<(r.kind==='forest'?.22:.42)&&abs(r.CV[i])<.02){
      const q=p(r.kind==='forest'?3.2:1.6);
      if(free(q))for(const d of[-.25,.25]){const c=r.ds*d*1.02,x=q[0]+r.TX[i]*c*1.2,z=q[2]+r.TZ[i]*c*1.2;prop('fence',x,groundHeight(x,z),z,yaw);}
    }
    if(h<.012+(r.kind==='village'?.01:0)){const q=p(1);prop('sign',q[0],q[1],q[2],yaw+(s>0?PI/2+PI/2:0));}
  }
  if(r.kind==='dirt'&&h>.985){const o=at(r,i,(h-.9925)*300);prop('barricade',o[0],o[1],o[2],yaw+PI/2);}
  if((r.kind==='village')&&i%8===3){
    const o=at(r,i,-(r.HW[i]+1.5)),n=min(i+8,r.n-1),e=at(r,n,-(r.HW[n]+1.5)),g=groundHeight(o[0],o[2]),g2=groundHeight(e[0],e[2]);
    if(!covered(r,i,-(r.HW[i]+1.5))){
      GS.F=frameA(o[0],o[2],yaw,g);B.conc.cyl(0,0,-.5,8.6,.17,.12,8,[.62,.62,.6],true);B.metal.box(-.8,7.7,-.05,.8,7.82,.05,steel);circle(o[0],o[2],.2,g-1,g+8);
      if(n>i+4){GS.F=frameA(0,0,0);for(const w of[-.7,0,.7]){let pv=null;const L=[r.TZ[i],-r.TX[i]];for(let q=0;q<=5;q++){const t=q/5,c=[lerp(o[0],e[0],t)+L[0]*w,lerp(g,g2,t)+7.9-2.6*t*(1-t),lerp(o[2],e[2],t)+L[1]*w];if(pv)B.metalD.beam(pv,c,.035,[.02,.02,.025]);pv=c;}}}
    }
  }
}
function gantry(r,i){
  const o=at(r,i,0,0),hw=r.HW[i]+.8;GS.F=frameA(o[0],o[2],yawAt(r,i),o[1]);
  for(const s of[1,-1]){B.metal.cyl(s*hw,0,-.6,7.6,.2,.17,10,steel,true);solid(s*hw-.25,s*hw+.25,-.25,.25,0,7);}
  for(const y of[6.4,7.4])B.metal.beam([-hw,y,0],[hw,y,0],.18,steel);
  for(let k=-6;k<6;k++)B.metal.beam([k*hw/6,6.4,0],[(k+1)*hw/6,7.4,0],.09,steel);
  const m=floor(hash(r.index,i,61)*8);
  for(const [q,l,n] of[[0,3.4,-1],[1,8.6,-1],[2,-3.4,1],[3,-8.6,1]]){B.metal.box(l-2.4,5.5,n*.22-.05,l+2.4,8,n*.22+.05,DARK);B.signh.face(0,n,l,6.75,n*.29,4.7,1.55,cell(4,16,56+(m+q)%8),[1.15,1.15,1.15]);}
}

function curvedRoof(cx,cz,y,w,d,h,col,N=8,ridge=.42){
  const f=v=>pow(1-v,1.55),W=v=>lerp(w*ridge,w,f(v)),D=v=>lerp(.18,d,f(v)),Y=v=>y+v*h,M=B.metal;
  for(let k=0;k<N;k++){
    const a=k/N,b=(k+1)/N,p=[[cx-W(a),Y(a),cz+D(a)],[cx+W(a),Y(a),cz+D(a)],[cx+W(a),Y(a),cz-D(a)],[cx-W(a),Y(a),cz-D(a)]],o=[[cx-W(b),Y(b),cz+D(b)],[cx+W(b),Y(b),cz+D(b)],[cx+W(b),Y(b),cz-D(b)],[cx-W(b),Y(b),cz-D(b)]];
    for(let q=0;q<4;q++)M.quad(p[q],p[(q+1)%4],o[(q+1)%4],o[q],[0,0,1,1],mul(col,k%2?.8:1.1));
    if(!k)B.timber.quad(p[3],p[2],p[1],p[0],[0,0,1,1],[.3,.2,.13]);
  }
  M.beam([cx-w*ridge-.2,y+h+.1,cz],[cx+w*ridge+.2,y+h+.1,cz],.34,mul(col,1.2),.42);
}
function house(x,z,yaw,r,kind){
  const w=r.r(4.2,6.4),d=r.r(3.4,4.6),floors=kind==='town'&&r()<.6?2:1,H=2.9*floors;
  let lo=1e9,hi=-1e9;
  for(const a of[-1,1])for(const b of[-1,1]){const px=x+cos(yaw)*a*w+sin(yaw)*b*d,pz=z-sin(yaw)*a*w+cos(yaw)*b*d,g=groundHeight(px,pz);lo=min(lo,g);hi=max(hi,g);for(const h of roadHits(px,pz,1.5,HB))return false;}
  if(hi-lo>2.6||lo<SEA+2)return false;
  for(const h of roadHits(x,z,max(w,d)+1,HB))return false;
  GS.F=frameA(x,z,yaw,hi+.05);
  const wall=r.p([[.86,.82,.74],[.78,.72,.62],[.92,.9,.86],[.62,.5,.38]]),wood=[.26,.16,.1],tile=r.p([[.09,.11,.13],[.12,.13,.15],[.16,.1,.08],[.07,.1,.14]]);
  B.conc.box(-w-.3,lo-hi-.8,-d-.3,w+.3,.35,d+.3,[.55,.54,.52],10,false);
  B.conc.box(-w,.35,-d,w,.35+H,d,wall,10,false);
  for(const a of[-1,1])for(const b of[-1,1])B.timber.box(a*w-.12,.35,b*d-.12,a*w+.12,.35+H,b*d+.12,wood,10,false);
  for(let f=0;f<floors;f++)for(const b of[-1,1]){
    const y=.35+f*2.9;
    B.timber.box(-w,y+2.45,b*d-(b<0?.1:0),w,y+2.62,b*d+(b>0?.1:0),wood);
    const n=max(2,round(w*2/1.9));
    for(let q=0;q<n;q++){
      const cx=-w+(q+.5)*2*w/n,lit=hash(round(x)+q*7,round(z)+f*3+b,9)<.45;
      if(q===0&&b<0&&!f)continue;
      B.glow.face(0,b,cx,y+1.35,b*(d+.03),2*w/n-.34,1.9,[0,0,1,1],lit?[1.5,.92,.42]:[.06,.065,.075]);
      B.timber.face(0,b,cx,y+1.35,b*(d+.045),.05,1.9,[0,0,1,1],wood);B.timber.face(0,b,cx,y+1.35,b*(d+.045),2*w/n-.34,.05,[0,0,1,1],wood);
    }
  }
  if(floors>1)curvedRoof(0,0,.35+2.75,w+.9,d+.9,.7,tile,2,.98);
  curvedRoof(0,0,.35+H-.05,w+1.1,d+1.2,r.r(2,2.8),tile);
  B.timber.box(-w+.4,.12,d,w-.4,.35,d+1.1,[.42,.28,.17]);
  solid(-w,w,-d,d,-1,H+2);
  if(r()<.5)prop('planter',x+cos(yaw)*(w-.7)+sin(yaw)*(d+1.9),hi,z-sin(yaw)*(w-.7)+cos(yaw)*(d+1.9),yaw);
  if(r()<.35)prop('crate',x+cos(yaw)*(-w+.8)+sin(yaw)*(d+1.8),hi,z-sin(yaw)*(-w+.8)+cos(yaw)*(d+1.8),yaw);
  if(r()<.4){const px=x+cos(yaw)*(w+1.4),pz=z-sin(yaw)*(w+1.4),g=groundHeight(px,pz);T.inst[6].push(px,g-.1,pz,r.r(.7,.95),r()*6);circle(px,pz,.2,g,g+4);}
  return true;
}
function roadsideHouses(){
  for(const V of VILLAGES){
    if(V.x+V.r<T.x0||V.x-V.r>T.x0+TILE||V.z+V.r<T.z0||V.z-V.r>T.z0+TILE)continue;
    const r=ROAD.koy;
    for(let i=2;i<r.n-2;i+=5)for(const s of[1,-1]){
      if(hypot(r.X[i]-V.x,r.Z[i]-V.z)>V.r)continue;
      const g=RNG(hash(i,s,321)),off=r.HW[i]+g.r(8.4,12),p=at(r,i,s*off);
      if(inside(p[0],p[2])&&g()<.86)house(p[0],p[2],yawAt(r,i)-s*PI/2,g,'village');
      const q=at(r,i,s*(off+17));
      if(inside(q[0],q[2])&&g()<.5)house(q[0],q[2],yawAt(r,i)-s*PI/2+g.r(-.3,.3),g,'village');
    }
  }
}
function town(){
  if(TOWN.x+TOWN.r<T.x0||TOWN.x-TOWN.r>T.x0+TILE||TOWN.z+200<T.z0||TOWN.z-200>T.z0+TILE)return;
  const r=ROAD.sahil,bd={...B,metal:B.metalD,conc:B.concD,glow:B.glowD};
  for(let i=4;i<r.n-4;i+=5){
    if(abs(r.X[i]-TOWN.x)>TOWN.r)continue;
    for(const s of[1,-1]){
      const g=RNG(hash(i,s,654)),p=at(r,i,s*(r.HW[i]+3)),south=p[2]<r.Z[i];
      const deep=at(r,i,s*(r.HW[i]+3+13));
      if(!inside(deep[0],deep[2]))continue;
      if(!south&&hash(i,s,77)<.45)continue;
      const w=9.2,yaw=yawAt(r,i)-s*PI/2;let ok=true,lo=1e9,hi=-1e9;
      for(const a of[-w,w])for(const b of[-13,-.4]){const x=p[0]+cos(yaw)*a+sin(yaw)*b,z=p[2]-sin(yaw)*a+cos(yaw)*b;for(const h of roadHits(x,z,1,HB))ok=false;const q=groundHeight(x,z);lo=min(lo,q);hi=max(hi,q);}
      if(!ok||hi-lo>3||lo<SEA+2)continue;
      if(g()<.55){
        GS.F=frameA(p[0],p[2],yaw,hi-.05);
        B.conc.box(-w,lo-hi-1,-13,w,.12,.6,[.6,.6,.58],10,false);{const m=L2G(0,-6.2);slab(m[0],m[1],w,6.8,yaw,GS.F.oy+.12);}
        useContext(T,B,bd,()=>midrise(g,-w+.4,w-.4,-12,0,g.r(8,13),g.r(.35,.75)));
      }else{const q=at(r,i,s*(r.HW[i]+10));house(q[0],q[2],yaw,g,'town');}
    }
  }
}
function port(){
  if(!inside(PORT.x,PORT.z))return;
  const X=-665,Z=5440,hx=95,hz=88,h=3.1,C=B.conc,bd={...B,metal:B.metalD,conc:B.concD,glow:B.glowD},r=RNG(.41);
  GS.F=frameA(X,Z,0,0);
  C.box(-hx,-18,-hz,hx,h,hz,[.72,.72,.72],10,false);slab(X,Z,hx,hz,0,h);
  const barrierE=(x0,x1,z0,z1)=>{B.metal.box(x0,h,z0,x1,h+.5,z1,[.9,.62,.05]);solid(x0,x1,z0,z1,h-1,h+.55);};
  barrierE(-hx,hx,hz-.5,hz);barrierE(-hx,-hx+.5,-20,hz);barrierE(hx-.5,hx,-20,hz);
  for(let q=0;q<26;q++){
    const cx=-hx+16+(q%6)*13,cz=-6+floor(q/6)*17,n=1+r.i(4);
    if(r()<.2)continue;
    for(let k=0;k<n;k++){const c=r.p([[.55,.08,.05],[.05,.2,.5],[.75,.4,.04],[.08,.35,.2],[.6,.6,.58],[.35,.05,.2]]);B.metal.box(cx-1.25,h+k*2.6,cz-6,cx+1.25,h+k*2.6+2.55,cz+6,c);for(let v=-10;v<=10;v++)for(const s of[1,-1])B.metalD.box(cx+s*1.25-.03,h+k*2.6+.15,cz+v*.55-.09,cx+s*1.25+.03,h+k*2.6+2.4,cz+v*.55+.09,mul(c,.7));}
    solid(cx-1.3,cx+1.3,cz-6.1,cz+6.1,h,h+n*2.6);
  }
  for(const cx of[-38,38]){
    const c=[.75,.16,.05],M=B.metal;
    for(const a of[-9,9])for(const b of[-7,7]){M.beam([cx+a,h,hz-16+b],[cx+a,h+30,hz-16+b],1.1,c);solid(cx+a-.7,cx+a+.7,hz-16+b-.7,hz-16+b+.7,h,h+30);}
    for(const b of[-7,7]){M.beam([cx-9,h+30,hz-16+b],[cx+9,h+30,hz-16+b],1,c);M.beam([cx-9,h+15,hz-16+b],[cx+9,h+15,hz-16+b],.7,c);}
    for(const a of[-3,3])M.beam([cx+a,h+31,hz-34],[cx+a,h+31,hz+38],1,c,1.6);
    for(let q=0;q<9;q++)M.beam([cx-3,h+31,hz-34+q*9],[cx+3,h+31,hz-34+q*9],.4,c);
    M.beam([cx,h+31,hz-7],[cx,h+44,hz-12],.9,c);M.beam([cx,h+44,hz-12],[cx,h+31.6,hz+36],.25,c);M.beam([cx,h+44,hz-12],[cx,h+31.6,hz-33],.25,c);
    M.box(cx-2,h+26,hz+8,cx+2,h+29,hz+12,[.8,.8,.82]);B.glow.box(cx-1.6,h+27,hz+7.9,cx+1.6,h+28.4,hz+8,[2.4,2,1.2]);
    for(const b of[-30,0,34])B.glow.box(cx-1,h+30.2,hz-1+b*1,cx+1,h+30.35,hz+b,[7,6.2,4.4]);
    B.beacon.box(cx-.4,h+44.4,hz-12.4,cx+.4,h+45.2,hz-11.6,[9,.2,.1]);
  }
  useContext(T,B,bd,()=>{for(const [x,z,s] of[[-60,-60,1],[60,-60,-1],[-90,20,-1],[90,20,1],[0,-30,1]])lamp(x,z,s,h,9,2.4);for(let q=0;q<3;q++)vending(-50+q*1.2,-70,[0,1],r);});
  for(let q=0;q<8;q++)prop('cone',X-20+q*5,h,Z+4,0);
  for(let q=0;q<5;q++)prop('barrier',X+30+q*2,h,Z-40,PI/2);
  ship(X+10,Z+hz+17,PI/2,64,9,[.12,.2,.38]);boat(X+hx+10,Z-6,.1,r);boat(X+hx+11,Z+22,-.1,r);boat(X-hx-9,Z+14,3.2,r);
}
function ship(x,z,yaw,L,W,c){
  GS.F=frameA(x,z,yaw,SEA);
  const M=B.metal,n=14,w=t=>W*pow(max(0,1-pow(max(0,t),3.4)),.8)*(t<-.9?.92:1),sec=t=>[t*L/2,w(t)];
  for(let q=0;q<n;q++){
    const a=sec(-1+2*q/n),b=sec(-1+2*(q+1)/n);
    for(const s of[1,-1]){const p=[[s*a[1],7,a[0]],[s*b[1],7,b[0]],[s*b[1]*.78,-2,b[0]],[s*a[1]*.78,-2,a[0]]];s>0?M.quad(p[3],p[2],p[1],p[0],[0,0,1,1],c):M.quad(p[2],p[3],p[0],p[1],[0,0,1,1],c);s>0?M.quad(p[0],p[1],p[2],p[3],[0,0,1,1],c):0;}
    M.quad([-a[1],7,a[0]],[-b[1],7,b[0]],[b[1],7,b[0]],[a[1],7,a[0]],[0,0,1,1],[.35,.12,.08]);
  }
  M.quad([W*.92,7,-L/2],[-W*.92,7,-L/2],[-W*.72,-2,-L/2],[W*.72,-2,-L/2],[0,0,1,1],c);M.quad([-W*.92,7,-L/2],[W*.92,7,-L/2],[W*.72,-2,-L/2],[-W*.72,-2,-L/2],[0,0,1,1],c);
  B.conc.box(-W*.7,7,-L/2+3,W*.7,17,-L/2+13,[.95,.95,.96]);for(let q=0;q<3;q++)for(let k=-3;k<=3;k++)B.glow.box(k*1.4-.4,8.6+q*2.8,-L/2+13,k*1.4+.4,9.6+q*2.8,-L/2+13.05,[1.9,1.5,.8]);
  M.cyl(0,-L/2+6,17,21,1.4,1.2,16,[.7,.12,.06]);
  const r=RNG(.7);for(let q=0;q<4;q++)for(let k=0;k<5;k++){const h=1+r.i(3);for(let v=0;v<h;v++)M.box(-W*.7+k*2.6,7+v*2.6,-L/2+17+q*11,-W*.7+k*2.6+2.4,9.5+v*2.6,-L/2+26.5+q*11,r.p([[.55,.08,.05],[.05,.2,.5],[.7,.4,.04],[.08,.35,.2]]));}
}
function boat(x,z,yaw,r){
  GS.F=frameA(x,z,yaw,SEA-.2);const M=B.metal,c=r.p([[.9,.9,.92],[.1,.25,.5],[.6,.1,.08]]);
  const P=[[1.5,1.5,-5],[1.6,1.5,0],[1.2,1.8,3.6],[.05,2.2,5.6]];
  for(let q=0;q<3;q++){const a=P[q],b=P[q+1];for(const s of[1,-1]){const v=[[s*a[0]*.6,-.6,a[2]],[s*b[0]*.6,-.6,b[2]],[s*b[0],b[1],b[2]],[s*a[0],a[1],a[2]]];M.quad(v[0],v[1],v[2],v[3],[0,0,1,1],c);M.quad(v[3],v[2],v[1],v[0],[0,0,1,1],c);}M.quad([-a[0],a[1]-.3,a[2]],[-b[0],b[1]-.3,b[2]],[b[0],b[1]-.3,b[2]],[a[0],a[1]-.3,a[2]],[0,0,1,1],[.4,.27,.16]);}
  M.box(-1.5,-.6,-5.05,1.5,1.5,-4.95,c);B.conc.box(-1,1.2,-2.6,1,3.4,.4,[.93,.93,.95]);B.glow.box(-.8,2.3,.41,.8,3.1,.44,[1.4,1.1,.6]);B.glow.box(-.1,4.2,-1.2,.1,4.4,-1,[5,4,2]);M.beam([0,3.4,-1.1],[0,4.3,-1.1],.06,steel);
}
function lighthouse(){
  const {x,z}=LIGHTHOUSE;if(!inside(x,z))return;
  const g=groundHeight(x,z);GS.F=frameA(x,z,0,g);
  B.conc.cyl(0,0,-3,.6,7,6.6,32,[.66,.66,.64]);
  for(let q=0;q<6;q++)B.conc.cyl(0,0,.6+q*3.6,.6+(q+1)*3.6,3.4-q*.23,3.17-q*.23,32,q%2?[.85,.1,.07]:[1,1,1],false);
  B.metal.cyl(0,0,22.2,22.8,3,3,32,[.3,.3,.32]);for(let q=0;q<16;q++){const a=q/16*PI*2;B.metal.box(sin(a)*2.9-.03,22.8,cos(a)*2.9-.03,sin(a)*2.9+.03,23.8,cos(a)*2.9+.03,[.9,.9,.9]);}
  B.glow.cyl(0,0,22.8,25,1.2,1.2,20,[9,8,5.4]);for(let q=0;q<8;q++){const a=q/8*PI*2;B.metal.box(sin(a)*1.7-.05,22.8,cos(a)*1.7-.05,sin(a)*1.7+.05,25.2,cos(a)*1.7+.05,[.2,.2,.22]);}
  B.metal.cyl(0,0,25.2,27.4,2.1,.1,24,[.7,.1,.06]);circle(x,z,3.6,g-3,g+25);
}
function specials(){
  const S1=ROAD.orman,p=at(S1,34,0);
  if(inside(p[0],p[2])){GS.F=frameA(p[0],p[2],yawAt(S1,34),p[1]);useContext(T,B,B,()=>{GS.F=frameA(p[0],p[2],yawAt(S1,34),p[1]);torii(0,0,2.1);});}
  if(inside(LAKE.x+62,LAKE.z+20)){GS.F=frameA(LAKE.x+62,LAKE.z+20,PI/2,LAKE.y-2.6);useContext(T,B,B,()=>torii(0,0,1.7));}
  const D=ROAD.camur;
  for(let q=0;q<9;q++){const i=150+q*3,o=at(D,min(i,D.n-3),0);if(inside(o[0],o[2])){GS.F=frameA(o[0],o[2],yawAt(D,min(i,D.n-3)),o[1]);useContext(T,B,B,()=>torii(0,0,1.25));}}
  for(const id of['p_orman','p_pa','p_pabati','p_seyir','p_seyir2','p_koy','p_sahil'])rest(ROAD[id]);
  if(inside(PORT.x,PORT.z-120)){for(let q=0;q<2;q++)boat(-900+q*24,5500+q*9,.4+q,RNG(.3+q*.2));}
}
function rest(r){
  const m=r.n>>1,o=at(r,m,0);if(!inside(o[0],o[2]))return;
  const yaw=yawAt(r,m),s=r.side,g=RNG(hash(r.index,1,2)),big=r.id==='p_pa'||r.id==='p_pabati',bd={...B,metal:B.metalD,conc:B.concD,glow:B.glowD},Y=[.9,.9,.88],hw=r.HW[m],L=r.len/2;
  GS.F=frameA(o[0],o[2],yaw,o[1]);
  for(let a=-L+5;a<L-4;a+=2.8){const l=s*(hw-3.2);B.nline.quad([l-2.4,.016,a],[l-2.4,.016,a+.1],[l+2.4,.016,a+.1],[l+2.4,.016,a],[0,0,1,1],Y);}
  if(big){
    const x0=s>0?hw+1.5:-hw-15.5,q=at(r,m,s*(hw+8)),hy=groundHeight(q[0],q[2]);
    GS.F=frameA(o[0]+cos(yaw)*s*(hw+1),o[2]-sin(yaw)*s*(hw+1),yaw-s*PI/2,o[1]-.05);
    B.conc.box(-30,-6,-19,30,.12,1,[.6,.6,.58],10,false);{const m=L2G(0,-9);slab(m[0],m[1],30,10,GS.F.s>=-1?atan2(GS.F.s,GS.F.c):0,GS.F.oy+.12);}
    useContext(T,B,bd,()=>{midrise(g,-26,-4,-16,-2,8.4,.7);midrise(g,2,24,-15,-2,8.4,.6);for(let k=0;k<4;k++)vending(-3+k*1.3,-1.5,[0,1],g);});
    GS.F=frameA(o[0],o[2],yaw,o[1]);
    const px=-s*4;
    B.metal.box(px-6,5,-34,px+6,5.7,-14,[.9,.9,.92]);B.glow.box(px-6.05,5.15,-34.05,px+6.05,5.5,-13.95,[.3,1.6,3.2]);
    for(const a of[-4,4])for(const b of[-30,-18]){B.metal.box(px+a-.2,0,b-.2,px+a+.2,5,b+.2,steel);solid(px+a-.25,px+a+.25,b-.25,b+.25,0,5);}
    for(const b of[-28,-20]){B.metal.box(px-.4,0,b-.6,px+.4,1.9,b+.6,[.85,.12,.1]);solid(px-.45,px+.45,b-.65,b+.65,0,2);B.glow.box(px-.42,1.2,b-.4,px+.42,1.6,b+.4,[.8,1.6,2]);}
    for(let k=-2;k<=2;k++)B.glow.box(px+k*2-.5,4.96,-26,px+k*2+.5,5,-22,[5,5.2,5.4]);
    useContext(T,B,bd,()=>{for(const a of[-40,0,40])lamp(-s*(hw-14),a,s,0,9,2.4);});
  }else{
    const k=s*(hw+1.6);
    if(r.id==='p_koy'){const q=at(r,m,s*(hw+9));house(q[0],q[2],yaw-s*PI/2,g,'town');}
    useContext(T,B,bd,()=>{
      GS.F=frameA(o[0],o[2],yaw,o[1]);
      for(let q=0;q<2;q++)vending(-0+s*(hw-.8),-L*.5+q*1.25,[-s,0],g);
      lamp(s*(hw-.5),L*.4,s,0,7,2);
    });
    GS.F=frameA(o[0],o[2],yaw,o[1]);
    for(const a of[-4,2]){const l=s*(hw-1.4);B.timber.box(l-.25,.42,a-.9,l+.25,.5,a+.9,[.5,.33,.2]);for(const b of[-.7,.7])B.timber.box(l-.2,0,a+b-.06,l+.2,.42,a+b+.06,[.35,.22,.13]);}
    if(r.id.startsWith('p_seyir'))for(const a of[-10,10]){const l=s*(hw-.9);B.metal.cyl(l,a,0,1.15,.05,.05,8,steel);B.metal.box(l-.12,1.15,a-.2,l+.12,1.4,a+.2,[.2,.3,.45]);}
  }
}

function terrain(lod){
  const N=lod?16:48,st=TILE/N,W=N+3,H=new Float32Array(W*W),m=lod?5:0;
  let hi=-1e9;
  for(let b=0;b<W;b++)for(let a=0;a<W;a++){const h=groundHeight(T.x0+(a-1)*st,T.z0+(b-1)*st,m);H[b*W+a]=h;if(h>hi)hi=h;}
  T.maxH=hi;
  const n=(N+1)*(N+1),sk=4*(N+1),P=new Float32Array((n+sk)*3),Nm=new Int8Array((n+sk)*4),Sp=new Uint8Array((n+sk)*4),Lp=new Uint8Array((n+sk)*4);
  const ox=GS.OX,oz=GS.OZ;
  let k=0;
  const put=(a,b,drop)=>{
    const x=T.x0+a*st,z=T.z0+b*st,i=(b+1)*W+a+1,h=H[i],dx=(H[i+1]-H[i-1])/(2*st),dz=(H[i+W]-H[i-W])/(2*st),l=1/sqrt(dx*dx+dz*dz+1);
    P[k*3]=x-ox;P[k*3+1]=h-drop;P[k*3+2]=z-oz;
    Nm[k*4]=-dx*l*127;Nm[k*4+1]=l*127;Nm[k*4+2]=-dz*l*127;
    const slope=sqrt(dx*dx+dz*dz),mm=mountainMask(x,z),sh=z-shoreZ(x),f=forestMask(x,z),nz=vnoise(x/23,z/23,61);
    const rock=clamp(sstep(.55,.95,slope+nz*.18)+mm*sstep(300,420,h+nz*70)*.8,0,1);
    const sand=sstep(-120,-46,sh+nz*30)*sstep(5.4,2.6,h)*(1-rock);
    const lake=sstep(LAKE.r+22,LAKE.r+4,hypot(x-LAKE.x,z-LAKE.z)),q=riverDist(x,z),wet=max(lake,q?sstep(riverHalf(q.i)+6,riverHalf(q.i)+1,q.d):0);
    const litter=clamp(f*(.55+nz*.5)*(1-rock),0,1);
    Sp[k*4]=rock*255;Sp[k*4+1]=max(wet,sstep(.62,.8,nz)*.35)*(1-rock)*255;Sp[k*4+2]=sand*255;Sp[k*4+3]=litter*255;
    k++;
  };
  for(let b=0;b<=N;b++)for(let a=0;a<=N;a++)put(a,b,0);
  const I=[],id=(a,b)=>b*(N+1)+a,ps=PORTALS.filter(p=>abs(p.x-T.x0-TILE/2)<TILE&&abs(p.z-T.z0-TILE/2)<TILE);
  const drop=(i,j,l)=>{
    if(!ps.length)return false;
    const x=(P[i*3]+P[j*3]+P[l*3])/3+ox,z=(P[i*3+2]+P[j*3+2]+P[l*3+2])/3+oz,y=min(P[i*3+1],P[j*3+1],P[l*3+1]);
    for(const p of ps){const dx=x-p.x,dz=z-p.z,u=dx*p.dx+dz*p.dz,v=abs(dx*p.dz-dz*p.dx);if(u>-st*.6&&u<13&&v<p.hw+3+st*.4&&y<p.y+9)return true;}
    return false;
  };
  const tri=(a,b,c)=>{if(!drop(a,b,c))I.push(a,b,c);};
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){tri(id(a,b),id(a,b+1),id(a+1,b+1));tri(id(a,b),id(a+1,b+1),id(a+1,b));}
  const skirt=(f,flip)=>{const s=k;for(let q=0;q<=N;q++){const [a,b]=f(q);put(a,b,lod?16:5);}for(let q=0;q<N;q++){const [a,b]=f(q),[c,d]=f(q+1),i=id(a,b),j=id(c,d);flip?I.push(i,j,s+q,j,s+q+1,s+q):I.push(i,s+q,j,j,s+q,s+q+1);}};
  skirt(q=>[q,0],true);skirt(q=>[q,N],false);skirt(q=>[0,q],false);skirt(q=>[N,q],true);
  T.geos.terrain={position:P,normal:Nm,splat:Sp,index:new Uint16Array(I)};
  if(!lod){const o=new Float32Array(n);for(let b=0;b<=N;b++)for(let a=0;a<=N;a++)o[b*(N+1)+a]=H[(b+1)*W+a+1];T.heights=o;}
}
function rivers(){
  const G=B.stream,r=RIVER;
  for(let i=0;i<r.n-1;i++){
    if(!inside(r.X[i],r.Z[i]))continue;
    const w=riverHalf(i)+3.2,j=i+1,p=(k,l)=>[r.X[k]+l*r.TZ[k],r.Y[k],r.Z[k]-l*r.TX[k]],k=G.k;
    const put=(q,l,s)=>G.raw(q[0],q[1],q[2],0,1,0,l/6,s/6,WHITE,l,s);
    put(p(i,-w),-w,i*r.ds);put(p(j,-w),-w,j*r.ds);put(p(j,w),w,j*r.ds);put(p(i,w),w,i*r.ds);
    G.I.push(k,k+1,k+2,k,k+2,k+3);
  }
}
function paddies(r,lod){
  if(T.x0>3300||T.x0+TILE<1500||T.z0>5000||T.z0+TILE<1200)return;
  for(let a=floor(T.x0/FIELD[0]);a*FIELD[0]<T.x0+TILE;a++)for(let b=floor(T.z0/FIELD[1]);b*FIELD[1]<T.z0+TILE;b++){
    const cx=(a+.5)*FIELD[0],cz=(b+.5)*FIELD[1];if(!inside(cx,cz))continue;
    const f=fieldCell(cx,cz);if(!f)continue;
    const hx=FIELD[0]/2-2.1,hz=FIELD[1]/2-2.1,kind=hash(a,b,31),y=f.y-.12;
    if(kind<.72)B.paddy.rawQuad([cx-hx,y,cz-hz],[cx-hx,y,cz+hz],[cx+hx,y,cz+hz],[cx+hx,y,cz-hz],[0,0,1,1]);
    if(!lod){
      const dry=kind>=.72;
      for(let u=-hx+1;u<hx-.6;u+=dry?1.7:1.15)for(let v=-hz+1;v<hz-.6;v+=dry?1.2:1.05){if(r()<.06)continue;T.inst[7].push(cx+u+r.r(-.12,.12),f.y-.3,cz+v+r.r(-.12,.12),r.r(.8,1.2)*(dry?1.5:1),r()*6.3);}
    }
  }
}
function flora(r){
  const st=7.2,n=floor(TILE/st);
  for(let a=0;a<n;a++)for(let b=0;b<n;b++){
    const x=T.x0+(a+r())*st,z=T.z0+(b+r())*st,pick=r(),sc=r(),rot=r()*6.3,dens=r();
    const g=northOf(x,z);if(g<14)continue;
    const sh=z-shoreZ(x);if(sh>-26)continue;
    if(x>1500&&x<3300&&fieldCell(x,z))continue;
    let d=forestMask(x,z)*.82+.12;
    const m=mountainMask(x,z),c=countryMask(x,z);
    d*=1-c*.6;d*=sstep(8,110,g);
    if(hypot(x-LAKE.x,z-LAKE.z)<LAKE.r+9)continue;
    if(abs(x-TOWN.x)<TOWN.r&&abs(z-TOWN.z)<120)d*=.18;
    let near=false;for(const V of VILLAGES)if(hypot(x-V.x,z-V.z)<V.r+20)near=true;
    if(near)d*=.22;
    if(x>-790&&x<-540&&z>5330)continue;
    if(dens>d)continue;
    if(roadHits(x,z,4.2,HA).some(h=>!(h.road.TN[h.i]&&true)))continue;
    const q=riverDist(x,z);if(q&&q.d<riverHalf(q.i)+3.4)continue;
    const h=groundHeight(x,z),e=1.6,sl=hypot(groundHeight(x+e,z)-h,groundHeight(x,z+e)-h)/e;
    if(sl>1.05)continue;
    const coast=sstep(-420,-60,sh),grove=vnoise(x/90,z/90,44);
    let s=0,k=1;
    if(grove>.78&&h<90&&c<.4){s=3;k=lerp(.85,1.2,sc);}
    else if(coast>.5||h>205){s=pick<.8?2:1;k=lerp(.7,1.15,sc)*(h>205?.8:1);}
    else if(pick<.52+m*.2){s=0;k=lerp(.75,1.35,sc);}
    else if(pick<.9){s=1;k=lerp(.7,1.25,sc);}
    else if(pick<.93&&h<60){s=6;k=lerp(.9,1.3,sc);}
    else{s=4;k=lerp(.7,1.5,sc);}
    if(sl>.7&&pick>.5){s=5;k=lerp(.6,2.2,sc);}
    T.inst[s].push(x,h-(s===5?.35*k:.15),z,k,rot);
    if(s===5){if(k>.8)circle(x,z,k*.95,h-1,h+k*1.1);}
    else if(s!==4)circle(x,z,(s===3?.16:.3)*k,h-1,h+7);
  }
  for(let q=0;q<46;q++){
    const i=r.i(RIVER.n-1);if(!inside(RIVER.X[i],RIVER.Z[i]))continue;
    const l=(r()<.5?-1:1)*(riverHalf(i)+r.r(-1.6,1.6)),x=RIVER.X[i]+l*RIVER.TZ[i],z=RIVER.Z[i]-l*RIVER.TX[i];
    if(roadHits(x,z,1.5,HA).length)continue;
    T.inst[5].push(x,groundHeight(x,z)-.3,z,r.r(.4,1.3),r()*6);
  }
}
function grass(r,count){
  const o=[];
  for(let q=0;q<count;q++){
    const x=T.x0+r()*TILE,z=T.z0+r()*TILE,s=r();
    if(northOf(x,z)<6||z-shoreZ(x)>-34)continue;
    if(x>1500&&x<3300&&fieldCell(x,z))continue;
    let ok=true;for(const h of roadHits(x,z,.5,HA))ok=false;
    if(!ok)continue;
    const u=(x-T.x0)/4,w=(z-T.z0)/4,i=min(47,floor(u)),j=min(47,floor(w)),p=u-i,e=w-j,H=T.heights,k=j*49+i,h00=H[k],h11=H[k+50],h=e>p?h00+(H[k+49]-h00)*e+(h11-H[k+49])*p:h00+(H[k+1]-h00)*p+(h11-H[k+1])*e;if(h<SEA+3||(riverDist(x,z)?.d<6))continue;
    o.push(x-GS.OX,h-.03,z-GS.OZ,(.20+s*.30)*(vnoise(x/14,z/14,8)*1.1+.45));
  }
  T.grass=new Float32Array(o);
}

export const tileExists=(a,b)=>{
  const z0=b*TILE,x0=a*TILE;
  if(northOf(x0+TILE/2,z0+TILE)<-60)return false;
  return z0<shoreZ(x0+TILE/2)+260||(z0<6300&&x0>-1500&&x0<1500);
};
export function* buildNatureTile(a,b,lod,opt={}){
  const x0=a*TILE,z0=b*TILE,oX=x0+TILE/2,oZ=z0+TILE/2;
  const t={a,b,lod,x0,z0,oX,oZ,geos:{},obb:[],circ:[],slab:[],props:[],inst:SPECIES.map(()=>[]),border:false};
  const g={};for(const k of NATURE_GEOS)g[k]=new Geo(ROAD_GEOS.includes(k));
  const on=()=>{T=t;B=g;GS.warp=false;GS.OX=oX;GS.OZ=oZ;GS.uvX=oX;GS.uvZ=oZ;};
  const r=RNG(hash(a,b,900));
  on();terrain(lod);yield;
  on();
  for(const o of ROADS){
    if(o.box[0]>x0+TILE||o.box[1]<x0||o.box[2]>z0+TILE||o.box[3]<z0)continue;
    for(let i=0;i<o.n-1;i++)if(o.X[i]>=x0&&o.X[i]<x0+TILE&&o.Z[i]>=z0&&o.Z[i]<z0+TILE)roadSegment(o,i,lod);
  }
  for(const p of PORTALS)if(inside(p.x,p.z))portal(p);
  yield;
  on();rivers();paddies(r,lod);roadsideHouses();yield;
  on();town();yield;
  on();port();lighthouse();specials();yield;
  on();flora(RNG(hash(a,b,901)));yield;
  on();if(!lod&&opt.grass)grass(RNG(hash(a,b,902)),opt.grass);
  for(const k of NATURE_GEOS){const q=g[k].pack();if(q)t.geos[k]=q;}
  t.inst=t.inst.map(q=>{const f=new Float32Array(q);for(let i=0;i<f.length;i+=5){f[i]=q[i]-oX;f[i+2]=q[i+2]-oZ;}return f;});
  return t;
}
export const FAR={x0:-5400,z0:900,w:11200,h:6700,st:50};
export function buildFar(){
  const nx=FAR.w/FAR.st,nz=FAR.h/FAR.st,n=(nx+1)*(nz+1),P=new Float32Array(n*3),N=new Int8Array(n*4),S=new Uint8Array(n*4),H=new Float32Array(n),I=new Uint32Array(nx*nz*6);
  for(let b=0,k=0;b<=nz;b++)for(let a=0;a<=nx;a++,k++)H[k]=groundHeight(FAR.x0+a*FAR.st,FAR.z0+b*FAR.st);
  for(let b=0,k=0;b<=nz;b++)for(let a=0;a<=nx;a++,k++){
    const x=FAR.x0+a*FAR.st,z=FAR.z0+b*FAR.st,h=H[k],l=H[a?k-1:k],r=H[a<nx?k+1:k],u=H[b?k-nx-1:k],d=H[b<nz?k+nx+1:k],dx=(r-l)/(2*FAR.st),dz=(d-u)/(2*FAR.st),q=1/sqrt(dx*dx+dz*dz+1);
    P[k*3]=x;P[k*3+1]=h-7;P[k*3+2]=z;N[k*4]=-dx*q*127;N[k*4+1]=q*127;N[k*4+2]=-dz*q*127;
    const sh=z-shoreZ(x),slope=hypot(dx,dz);
    S[k*4]=clamp(sstep(.55,.95,slope)+mountainMask(x,z)*sstep(300,420,h)*.8,0,1)*255;S[k*4+2]=sstep(-120,-46,sh)*sstep(5.4,2.6,h)*255;S[k*4+3]=clamp(forestMask(x,z)*1.25,0,1)*255;
  }
  let q=0;for(let b=0;b<nz;b++)for(let a=0;a<nx;a++){const i=b*(nx+1)+a;I[q++]=i;I[q++]=i+nx+1;I[q++]=i+nx+2;I[q++]=i;I[q++]=i+nx+2;I[q++]=i+1;}
  return{geos:{terrain:{position:P,normal:N,splat:S,index:I}}};
}
