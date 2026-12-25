import {abs,min,max,hypot,floor,sqrt,atan2,exp,clamp,lerp,sstep,sign,round,hash} from '../core/math.js';
import {S,DY,CITY_J,hwX,hwZ,nodePos,fd} from './layout.js';
import {SEA,LAKE,baseHeight,riverPts,countryMask} from './relief.js';

export const STEP=4;
const exitPoint=(i,deck)=>{
  const [x,z]=nodePos(i,CITY_J);
  return deck?[x,z+9,DY]:[x,z+hwZ(CITY_J),0];
};
const E=(i,deck)=>{const p=exitPoint(i,deck);return p;};
const ahead=(i,d,y,deck)=>{const p=exitPoint(i,deck);return[p[0]+fd(CITY_J*S)*d,p[1]+d,y];};

const KIND={
  forest:{hw:4.7,grade:.085,smooth:42,vmax:19,surface:'asphalt',label:'Orman yolu',color:'#7fd08a'},
  mountain:{hw:4.6,grade:.095,smooth:30,vmax:14,surface:'asphalt',label:'Dağ yolu',color:'#e6b36a'},
  coast:{hw:5,grade:.06,smooth:60,vmax:19,surface:'asphalt',label:'Sahil yolu',color:'#69c6ee'},
  highway:{hw:13,grade:.045,smooth:170,vmax:31,surface:'asphalt',label:'Otoyol',color:'#ffb23e'},
  ramp:{hw:4.4,grade:.07,smooth:34,vmax:14,surface:'asphalt',label:'Bağlantı yolu',color:'#ffd08a'},
  village:{hw:3.5,grade:.07,smooth:46,vmax:11,surface:'asphalt',label:'Köy yolu',color:'#d6d98a'},
  dirt:{hw:3.1,grade:.13,smooth:20,vmax:10,surface:'dirt',label:'Toprak yol',color:'#b98d62'},
  pad:{hw:15,grade:.03,smooth:70,vmax:5,surface:'asphalt',label:'Dinlenme alanı',color:'#c9c6d6'}
};

const DEF=[
  {id:'kuzey',name:'Kuzey Çevre Otoyolu',kind:'highway',start:E(4,1),end:E(-4,1),hw0:9,hw1:9,pts:[
    ahead(4,70,9.4,1),[735,1330],[905,1620],[1240,1960],[1530,2420],[1625,2950],[1610,3480],[1560,3950,17],[1640,4420,18],[1640,4900],[1480,5330,13],[1210,5640,17],[820,5880,19],[330,6010,21],[-230,6030,21],[-800,5930,19],[-1290,5620,14],[-1590,5180],[-1740,4640,21],[-1700,4080,23],[-1620,3500,24],[-1630,2880,25],[-1500,2380],[-1210,1920],[-960,1560],[-800,1300],ahead(-4,70,9.4,1)]},
  {id:'orman',name:'Sugi Orman Yolu',kind:'forest',start:E(2),hw0:12,pts:[ahead(2,60,.6),[305,1330],[215,1470],[40,1590],[-105,1720],[-85,1880],[70,2060],[255,2200],[300,2370],[190,2520],[10,2610],[-100,2720]]},
  {id:'toge',name:'Tengu Geçidi',kind:'mountain',from:'orman:end',pre:[10,2610],pts:[[-205,2845],[-120,2960],[60,3010],[170,3080],[90,3160],[-120,3170],[-330,3190],[-450,3270],[-350,3350],[-140,3345],[60,3375],[130,3455],[20,3520],[-190,3520],[-390,3550],[-470,3640],[-360,3720],[-190,3760],[-160,3870],[-280,3960],[-330,4080],[-230,4180],[-60,4240],[0,4340],[-110,4420],[-310,4420],[-480,4470],[-510,4580],[-380,4660],[-160,4680],[-40,4770],[-130,4870],[-330,4900],[-440,4990],[-370,5100],[-240,5190],[-210,5300]],to:'sahil'},
  {id:'sahil',name:'Umikaze Sahil Yolu',kind:'coast',from:'koy:end',pre:[1960,5200],pts:[[1640,5480],[1330,5490],[1010,5490],[680,5410],[330,5400],[-40,5400],[-260,5350],[-560,5190],[-860,5160],[-1150,5180],[-1370,5120]],to:'kuzey'},
  {id:'koy',name:'Tanbo Köy Yolu',kind:'village',start:E(7),hw0:9,pts:[ahead(7,60,.5),[1370,1390],[1660,1620],[1900,1930],[2050,2280],[2230,2560],[2370,2860],[2330,3180],[2190,3480],[2230,3800],[2330,4120],[2230,4460],[2110,4800],[1960,5200],[1810,5400]],
    after:1},
  {id:'golyolu',name:'Göl Yolu',kind:'forest',start:E(-2),hw0:12,pts:[ahead(-2,60,.6),[-400,1290],[-425,1440],[-400,1600],[-330,1740],[-215,1790]],to:'orman'},
  {id:'camur',name:'Kuma Patikası',kind:'dirt',from:'golyolu@-330,1740',pts:[[-420,1850],[-620,1930],[-820,2060],[-900,2270],[-790,2470],[-560,2560],[-380,2650],[-240,2680]],to:'orman:end'},
  {id:'dogupatika',name:'Kitsune Patikası',kind:'dirt',from:'orman@255,2200',pts:[[380,2210],[560,2290],[720,2450],[760,2660],[690,2850],[730,3060],[850,3240],[880,3420]],to:'yayla'},
  {id:'yayla',name:'Yayla Yolu',kind:'mountain',from:'toge@130,3455',pts:[[215,3440],[350,3480],[560,3570],[760,3620],[960,3570],[1150,3510],[1350,3460,48],[1610,3390,40],[1850,3330,30],[2050,3400]],to:'koy'},
  {id:'icdogu',name:'Tanbo Kavşağı',kind:'ramp',from:'kuzey@1610,2800',tangent:1,pts:[[1690,2905],[1780,2940],[1930,2900],[2120,2830]],to:'koy'},
  {id:'icbati',name:'Kuma Kavşağı',kind:'ramp',from:'kuzey@-1500,2380',tangent:1,pts:[[-1380,2330],[-1240,2280],[-1070,2260]],to:'camur'},
  {id:'icsahil',name:'Umikaze Kavşağı',kind:'ramp',from:'kuzey@1640,4900',tangent:1,pts:[[1690,5060],[1735,5190],[1740,5330]],to:'sahil'},
  {id:'liman',name:'Liman Caddesi',kind:'coast',from:'sahil@-560,5190',pts:[[-610,5290],[-650,5350]],to:null},
  {id:'fener',name:'Fener Burnu',kind:'village',from:'sahil@330,5400',pts:[[380,5470],[470,5530],[560,5570],[640,5590]],to:null}
];
const PADS=[
  {id:'p_orman',name:'Sugi Dinlenme Alanı',road:'orman',at:[215,1470],side:1,len:44,hw:13},
  {id:'p_seyir',name:'Tengu Seyir Terası',road:'toge',at:[-200,4420],side:1,len:40,hw:12},
  {id:'p_seyir2',name:'Bulut Terası',road:'yayla',at:[660,3600],side:-1,len:36,hw:10},
  {id:'p_pa',name:'Kuzey Servis Alanı',road:'kuzey',at:[1240,1960],side:-1,len:120,hw:24},
  {id:'p_pabati',name:'Batı Servis Alanı',road:'kuzey',at:[-1630,2920],side:1,len:120,hw:24},
  {id:'p_koy',name:'Tanbo Köy Meydanı',road:'koy',at:[2370,2860],side:-1,len:46,hw:15},
  {id:'p_sahil',name:'Umikaze Plaj Otoparkı',road:'sahil',at:[1010,5490],side:-1,len:70,hw:13}
];

function catmull(P){
  const out=[],n=P.length;
  for(let i=0;i<n-1;i++){
    const a=P[max(i-1,0)],b=P[i],c=P[i+1],d=P[min(i+2,n-1)];
    const t1=max(1,sqrt(hypot(b[0]-a[0],b[1]-a[1]))),t2=max(1,sqrt(hypot(c[0]-b[0],c[1]-b[1]))),t3=max(1,sqrt(hypot(d[0]-c[0],d[1]-c[1])));
    const m=k=>{
      let m1=(b[k]-a[k])/t1-(c[k]-a[k])/(t1+t2)+(c[k]-b[k])/t2,m2=(c[k]-b[k])/t2-(d[k]-b[k])/(t2+t3)+(d[k]-c[k])/t3;
      return[m1*t2,m2*t2];
    };
    const [mx1,mx2]=m(0),[mz1,mz2]=m(1),q=48;
    for(let k=0;k<q;k++){
      const t=k/q,h1=2*t**3-3*t*t+1,h2=t**3-2*t*t+t,h3=-2*t**3+3*t*t,h4=t**3-t*t;
      out.push([h1*b[0]+h2*mx1+h3*c[0]+h4*mx2,h1*b[1]+h2*mz1+h3*c[1]+h4*mz2,i+t]);
    }
  }
  out.push([P[n-1][0],P[n-1][1],n-1]);
  return out;
}
function resample(L,step){
  let tot=0;const D=[0];
  for(let i=1;i<L.length;i++){tot+=hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]);D.push(tot);}
  const n=max(2,round(tot/step)),X=new Float64Array(n+1),Z=new Float64Array(n+1),K=new Float64Array(n+1);
  for(let k=0,j=0;k<=n;k++){
    const s=k/n*tot;
    while(j<L.length-2&&D[j+1]<s)j++;
    const t=clamp((s-D[j])/(D[j+1]-D[j]||1),0,1);
    X[k]=lerp(L[j][0],L[j+1][0],t);Z[k]=lerp(L[j][1],L[j+1][1],t);K[k]=lerp(L[j][2],L[j+1][2],t);
  }
  return{n:n+1,X,Z,K,len:tot,ds:tot/n};
}
function smoothArr(A,w,it){
  const n=A.length;let P=A;
  for(let q=0;q<it;q++){
    const C=new Float64Array(n+1),R=new Float64Array(n);
    for(let i=0;i<n;i++)C[i+1]=C[i]+P[i];
    for(let i=0;i<n;i++){const r=min(w,i,n-1-i);R[i]=(C[i+r+1]-C[i-r])/(2*r+1);}
    P=R;
  }
  return P;
}
const nearestOn=(r,x,z)=>{let b=0,d=1e18;for(let i=0;i<r.n;i++){const q=(r.X[i]-x)**2+(r.Z[i]-z)**2;if(q<d){d=q;b=i;}}return b;};

function finishRoad(r){
  const n=r.n;
  r.box=[Infinity,-Infinity,Infinity,-Infinity];
  for(let i=0;i<n;i++){r.box[0]=min(r.box[0],r.X[i]);r.box[1]=max(r.box[1],r.X[i]);r.box[2]=min(r.box[2],r.Z[i]);r.box[3]=max(r.box[3],r.Z[i]);}
  r.TX=new Float64Array(n);r.TZ=new Float64Array(n);r.CV=new Float64Array(n);
  for(let i=0;i<n;i++){const a=max(0,i-1),b=min(n-1,i+1),dx=r.X[b]-r.X[a],dz=r.Z[b]-r.Z[a],l=hypot(dx,dz)||1;r.TX[i]=dx/l;r.TZ[i]=dz/l;}
  for(let i=0;i<n;i++){const a=max(0,i-2),b=min(n-1,i+2);r.CV[i]=(r.TZ[a]*r.TX[b]-r.TX[a]*r.TZ[b])/((b-a)*r.ds);}
  r.CV=smoothArr(r.CV,4,2);
  r.BK=new Float64Array(n);
  if(r.kind!=='pad')for(let i=0;i<n;i++){const e=min(i,n-1-i)*r.ds;r.BK[i]=clamp(-r.CV[i]*r.vmax*r.vmax/9.81*.3,-.055,.055)*sstep(24,70,e);}
}
function profile(r,pins){
  const n=r.n,ds=r.ds,raw=new Float64Array(n);
  for(let i=0;i<n;i++)raw[i]=max(baseHeight(r.X[i],r.Z[i]),SEA+3.6);
  let y=smoothArr(raw,max(2,round(r.spec.smooth/ds)),3);
  pins.sort((a,b)=>a.i-b.i);
  const applyPins=()=>{
    if(!pins.length)return;
    const reach=r.kind==='highway'?420:260;
    const dev=pins.map(p=>p.y-y[p.i]),out=new Float64Array(n);
    for(let i=0;i<n;i++){
      let k=0;while(k<pins.length&&pins[k].i<=i)k++;
      const a=pins[k-1],b=pins[k];let v=0;
      if(a&&b){const L=(b.i-a.i)*ds,s=(i-a.i)*ds;if(L<reach*2)v=lerp(dev[k-1],dev[k],sstep(0,1,s/max(L,1)));else v=dev[k-1]*sstep(reach,0,s)+dev[k]*sstep(reach,0,L-s);}
      else if(a)v=dev[k-1]*sstep(reach,0,(i-a.i)*ds);
      else if(b)v=dev[k]*sstep(reach,0,(b.i-i)*ds);
      out[i]=y[i]+v;
    }
    y=out;
  };
  const g=r.spec.grade*ds,fixed=new Map(pins.map(p=>[p.i,p.y]));
  for(let it=0;it<14;it++){
    applyPins();
    for(let i=1;i<n;i++)y[i]=fixed.has(i)?fixed.get(i):clamp(y[i],y[i-1]-g,y[i-1]+g);
    for(let i=n-2;i>=0;i--)y[i]=fixed.has(i)?fixed.get(i):clamp(y[i],y[i+1]-g,y[i+1]+g);
    y=smoothArr(y,max(2,round(14/ds)),1);
  }
  for(const p of pins)for(let i=0;i<n;i++){const d=abs(i-p.i)*g*1.08;y[i]=clamp(y[i],p.y-d,p.y+d);}
  r.Y=y;
}

function build(){
  const roads=[],by={};
  const pick=q=>{
    if(!q)return null;
    if(q.endsWith(':end'))return{road:by[q.slice(0,-4)],end:1};
    const [id,at]=q.split('@');return{road:by[id],at:at?at.split(',').map(Number):null};
  };
  const ordered=['kuzey','koy','orman','sahil','golyolu','toge','yayla','camur','dogupatika','icdogu','icbati','icsahil','liman','fener'].map(id=>DEF.find(d=>d.id===id));
  const junctions=[];
  const make=(d,spec)=>{
    const r={id:d.id,name:d.name,kind:d.kind,spec,vmax:spec.vmax,surface:spec.surface,index:roads.length};
    let ctrl=[...d.pts],pinPts=[];const f=pick(d.from);let t=pick(d.to),startJ=null,endJ=null;
    if(d.start)ctrl.unshift(d.start);
    if(d.end)ctrl.push(d.end);
    if(f){
      const i=f.end?f.road.n-1:nearestOn(f.road,...f.at);
      startJ={road:f.road,i};ctrl.unshift([f.road.X[i],f.road.Z[i]]);
      if(d.tangent){const s=sign((ctrl[1][0]-ctrl[0][0])*f.road.TX[i]+(ctrl[1][1]-ctrl[0][1])*f.road.TZ[i])||1;ctrl.splice(1,0,[ctrl[0][0]+f.road.TX[i]*s*34+(ctrl[1][0]-ctrl[0][0])*.10,ctrl[0][1]+f.road.TZ[i]*s*34+(ctrl[1][1]-ctrl[0][1])*.10]);}
    }
    if(t){
      const L=ctrl[ctrl.length-1],i=t.end?t.road.n-1:nearestOn(t.road,...(t.at||L));
      endJ={road:t.road,i};ctrl.push([t.road.X[i],t.road.Z[i]]);
    }
    let line;
    if(d.pre&&startJ){const c=catmull([d.pre,...ctrl]);line=c.filter(p=>p[2]>=1).map(p=>[p[0],p[1],p[2]-1]);}else line=catmull(ctrl);
    Object.assign(r,resample(line,STEP));
    ctrl.forEach((p,k)=>{if(p[2]!==undefined){let i=0;while(i<r.n-1&&r.K[i]<k-.001)i++;pinPts.push({i,y:p[2]});}});
    if(startJ)pinPts.push({i:0,y:startJ.road.Y[startJ.i]});
    if(endJ)pinPts.push({i:r.n-1,y:endJ.road.Y[endJ.i]});
    finishRoad(r);profile(r,pinPts);
    r.HW=new Float64Array(r.n).fill(d.hw||spec.hw);
    for(let i=0;i<r.n;i++){const s=i*r.ds,e=r.len-s;if(d.hw0)r.HW[i]=lerp(d.hw0,r.HW[i],sstep(6,d.kind==='highway'?150:64,s));if(d.hw1)r.HW[i]=lerp(d.hw1,r.HW[i],sstep(6,150,e));}
    r.cut0=0;r.cut1=r.n-1;
    const attach=(J,atStart)=>{
      const o=J.road;let edge=0;
      const last=J.i===o.n-1||J.i===0,merge=last&&!d.tangent&&d.pre;
      for(let q=0;q<r.n;q++){
        const i=atStart?q:r.n-1-q,k=nearestOn(o,r.X[i],r.Z[i]),lat=(r.X[i]-o.X[k])*o.TZ[k]-(r.Z[i]-o.Z[k])*o.TX[k],al=abs((r.X[i]-o.X[k])*o.TX[k]+(r.Z[i]-o.Z[k])*o.TZ[k]);
        const dist=hypot(lat,max(0,al-STEP)),lim=o.HW[k];
        if(dist<lim-.4&&!merge)edge=q;
        const s=dist-lim;
        if(s>(d.tangent?80:46))break;
        if(!merge){
          const yo=o.Y[k]+clamp(lat,-lim-3,lim+3)*o.BK[k];
          r.Y[i]=lerp(yo,r.Y[i],sstep(d.tangent?6:1.5,d.tangent?80:46,s));
          r.BK[i]=lerp(0,r.BK[i],sstep(4,46,s));
          if(!d.tangent)r.HW[i]+=5.5*(1-sstep(-1,13,s))**1.6;
        }
      }
      if(!merge){
        const lim=spec.grade*r.ds*1.04,first=edge+(d.tangent?3:2);
        for(let q=first;q<r.n;q++){const i=atStart?q:r.n-1-q,p=atStart?i-1:i+1;r.Y[i]=clamp(r.Y[i],r.Y[p]-lim,r.Y[p]+lim);}
      }
      if(atStart)r.cut0=merge?0:edge;else r.cut1=merge?r.n-1:r.n-1-edge;
      junctions.push({x:o.X[J.i],y:o.Y[J.i],z:o.Z[J.i],a:{road:o.index,i:J.i},b:{road:r.index,i:atStart?0:r.n-1}});
      r[atStart?'joinStart':'joinEnd']={road:o.index,i:J.i};
    };
    if(startJ)attach(startJ,true);
    if(endJ)attach(endJ,false);
    roads.push(r);by[r.id]=r;return r;
  };
  for(const d of ordered)make(d,KIND[d.kind]);
  const gapHW=1.2;
  for(const p of PADS){
    const o=by[p.road],i=nearestOn(o,...p.at),half=p.len/2,off=o.HW[i]+p.hw-gapHW,pts=[],m=6;
    for(let q=0;q<=m;q++){
      const k=clamp(i+round((q/m-.5)*p.len/o.ds),1,o.n-2);
      pts.push([o.X[k]+p.side*off*o.TZ[k],o.Z[k]-p.side*off*o.TX[k],k]);
    }
    const r={id:p.id,name:p.name,kind:'pad',spec:KIND.pad,vmax:5,surface:'asphalt',index:roads.length,side:p.side,parent:o.index,cut0:0};
    Object.assign(r,resample(catmull(pts.map(q=>[q[0],q[1]])),STEP));
    finishRoad(r);r.HW=new Float64Array(r.n).fill(p.hw);r.cut1=r.n-1;r.Y=new Float64Array(r.n);
    for(let k=0;k<r.n;k++){const q=nearestOn(o,r.X[k],r.Z[k]);r.Y[k]=o.Y[q]+p.side*o.HW[q]*o.BK[q]-.012;r.BK[k]=0;}
    roads.push(r);by[r.id]=r;
  }
  return{roads,by,junctions};
}

export const NET=build();
export const ROADS=NET.roads;
export const ROAD=NET.by;

const HC=64,grid=new Map();
const hkey=(a,b)=>a*8192+b;
for(const r of ROADS)for(let i=0;i<r.n-1;i++){
  const k=hkey(floor(r.X[i]/HC)+2048,floor(r.Z[i]/HC)+2048);
  let c=grid.get(k);if(!c)grid.set(k,c=[]);c.push(r.index,i);
}
const EMPTY=[];
export const cellRoads=(a,b)=>grid.get(hkey(a+2048,b+2048))||EMPTY;

const hitPool=Array.from({length:12},()=>({road:null,i:0,t:0,lat:0,y:0,hw:0,d:0}));
export function roadHits(x,z,reach=0,out=[]){
  out.length=0;
  const a0=floor((x-22-reach)/HC),a1=floor((x+22+reach)/HC),b0=floor((z-22-reach)/HC),b1=floor((z+22+reach)/HC);
  for(let a=a0;a<=a1;a++)for(let b=b0;b<=b1;b++){
    const c=cellRoads(a,b);
    for(let q=0;q<c.length;q+=2){
      const r=ROADS[c[q]],i=c[q+1],dx=x-r.X[i],dz=z-r.Z[i],ex=r.X[i+1]-r.X[i],ez=r.Z[i+1]-r.Z[i],L2=ex*ex+ez*ez;
      if(dx*dx+dz*dz>(r.HW[i]+reach+8)**2)continue;
      let t=(dx*ex+dz*ez)/L2;
      if((t<0&&i>0)||(t>1&&i<r.n-2)){if(t<-.35||t>1.35)continue;}
      else if(t<-.02||t>1.02)continue;
      t=clamp(t,0,1);
      const tx=lerp(r.TX[i],r.TX[i+1],t),tz=lerp(r.TZ[i],r.TZ[i+1],t),px=x-(r.X[i]+ex*t),pz=z-(r.Z[i]+ez*t),lat=px*tz-pz*tx,hw=lerp(r.HW[i],r.HW[i+1],t),d=abs(lat);
      if(d>hw+reach)continue;
      let h=null;
      for(const o of out)if(o.road===r&&abs(o.i-i)<8){h=o;break;}
      if(h){if(d>=h.d)continue;}
      else{if(out.length>=hitPool.length)continue;h=hitPool[out.length];out.push(h);}
      h.road=r;h.i=i;h.t=t;h.lat=lat;h.d=d;h.hw=hw;
      h.y=lerp(r.Y[i],r.Y[i+1],t)+clamp(lat,-hw,hw)*lerp(r.BK[i],r.BK[i+1],t);
    }
  }
  return out;
}

export const RIVER=(()=>{
  const r=resample(catmull(riverPts),STEP),Y=new Float64Array(r.n);
  for(let i=0;i<r.n;i++){const k=min(floor(r.K[i]),riverPts.length-2),t=r.K[i]-k;Y[i]=lerp(riverPts[k][2],riverPts[k+1][2],t);}
  r.Y=smoothArr(Y,8,2);
  const o={kind:'river',n:r.n,X:r.X,Z:r.Z,ds:r.ds,Y:r.Y,CV:null};finishRoad(Object.assign(o,{vmax:0}));
  return o;
})();
export const riverDist=(x,z)=>{
  if(x<-780||x>700||z<1400||z>3260)return null;
  let b=-1,d=60*60;
  for(let i=0;i<RIVER.n;i++){const q=(RIVER.X[i]-x)**2+(RIVER.Z[i]-z)**2;if(q<d){d=q;b=i;}}
  return b<0?null:{i:b,d:sqrt(d),y:RIVER.Y[b]};
};
export const riverHalf=i=>4.2+1.4*sstep(0,300,i);

for(const r of ROADS){
  if(r.kind==='pad')continue;
  for(let i=0;i<r.n;i++){
    const q=riverDist(r.X[i],r.Z[i]);if(!q||q.d>34)continue;
    const need=q.y+2.5;
    if(r.Y[i]<need+.8)r.Y[i]=max(r.Y[i],lerp(need,r.Y[i],sstep(9,34,q.d)));
  }
  r.Y=(()=>{const a=smoothArr(r.Y,3,1);a[0]=r.Y[0];a[r.n-1]=r.Y[r.n-1];return a;})();
}

export const FIELD=[52,40];
export function fieldAt(x,z){
  const a=floor(x/FIELD[0]),b=floor(z/FIELD[1]),cx=(a+.5)*FIELD[0],cz=(b+.5)*FIELD[1];
  if(countryMask(cx,cz)<.82||hash(a,b,404)<.16)return null;
  for(const r of ROADS)if(r.kind==='highway'||r.kind==='village'||r.kind==='ramp'||r.id==='p_koy'||r.kind==='mountain'){
    if(cx<r.box[0]-60||cx>r.box[1]+60||cz<r.box[2]-60||cz>r.box[3]+60)continue;
    for(let i=0;i<r.n;i+=2)if(abs(r.X[i]-cx)<FIELD[0]/2+r.HW[i]+5&&abs(r.Z[i]-cz)<FIELD[1]/2+r.HW[i]+5)return null;
  }
  return{a,b,cx,cz};
}
const fieldCache=new Map();
export function fieldCell(x,z){
  const k=floor(x/FIELD[0])*4096+floor(z/FIELD[1]);
  let f=fieldCache.get(k);
  if(f===undefined){f=fieldAt(x,z);if(f)f.y=baseHeight(f.cx,f.cz);fieldCache.set(k,f);}
  return f;
}
export function naturalHeight(x,z){
  let h=baseHeight(x,z);
  if(x>1500&&x<3300&&z>1200&&z<5000){
    const f=fieldCell(x,z);
    if(f){const e=min(FIELD[0]/2-abs(x-f.cx),FIELD[1]/2-abs(z-f.cz));h=lerp(h,f.y-.25,sstep(.6,3.2,e));}
  }
  const q=riverDist(x,z);
  if(q){const w=riverHalf(q.i),bed=q.y-1.5,bank=q.y+1.1;h=lerp(bed,lerp(bank,h,sstep(w+7,w+44,q.d)),sstep(w-2.2,w+4.2,q.d));}
  return h;
}

for(const r of ROADS){
  const n=r.n;
  r.BR=new Uint8Array(n);r.TN=new Uint8Array(n);r.GL=new Uint8Array(n);r.GR=new Uint8Array(n);
  if(r.kind==='pad')continue;
  const cover=new Float64Array(n);
  for(let i=0;i<n;i++)cover[i]=naturalHeight(r.X[i],r.Z[i])-r.Y[i];
  const run=(test,minLen,grow,arr)=>{
    let a=-1;
    for(let i=0;i<=n;i++){
      const ok=i<n&&test(i);
      if(ok&&a<0)a=i;
      if(!ok&&a>=0){if((i-a)*r.ds>=minLen)for(let k=max(0,a-grow);k<min(n,i+grow);k++)arr[k]=1;a=-1;}
    }
  };
  run(i=>cover[i]>(r.kind==='highway'?14:13),r.kind==='highway'?60:44,0,r.TN);
  run(i=>cover[i]<(r.kind==='highway'?-6.2:-6.8)||(riverDist(r.X[i],r.Z[i])?.d<9),6,1,r.BR);
  for(let i=0;i<n;i++)if(r.TN[i])r.BR[i]=0;
}
for(const r of ROADS){
  const hits=[];
  for(let i=0;i<r.n;i++){
    for(const s of[1,-1]){
      const hw=r.HW[i],x=r.X[i]+s*(hw+.5)*r.TZ[i],z=r.Z[i]-s*(hw+.5)*r.TX[i];
      let open=false;
      for(const h of roadHits(x,z,.4,hits))if(h.road!==r&&abs(h.y-r.Y[i])<1.6)open=true;
      const drop=r.Y[i]-naturalHeight(r.X[i]+s*(hw+7)*r.TZ[i],r.Z[i]-s*(hw+7)*r.TX[i]);
      const want=r.kind==='pad'?(s===r.side?drop>2.2||r.id==='p_seyir'||r.id==='p_seyir2':false):r.kind==='highway'||r.BR[i]||r.TN[i]||(drop>2.4&&r.kind!=='village')||drop>3.4;
      const g=want&&!open&&i>=r.cut0&&i<=r.cut1?1:0;
      if(s>0)r.GL[i]=g;else r.GR[i]=g;
    }
  }
  for(const G of[r.GL,r.GR])for(let q=0;q<2;q++)for(let i=2;i<r.n-2;i++)if(!G[i]&&(G[i-1]||G[i-2])&&(G[i+1]||G[i+2])&&!openAt(r,i,G===r.GL?1:-1))G[i]=1;
}
function openAt(r,i,s){
  const x=r.X[i]+s*(r.HW[i]+.5)*r.TZ[i],z=r.Z[i]-s*(r.HW[i]+.5)*r.TX[i];
  for(const h of roadHits(x,z,.4,[]))if(h.road!==r&&abs(h.y-r.Y[i])<1.6)return true;
  return false;
}

for(const r of ROADS){
  r.MD=new Uint8Array(r.n);
  if(r.kind!=='highway')continue;
  for(let i=0;i<r.n;i++)r.MD[i]=r.HW[i]>12&&!NET.junctions.some(j=>j.a.road===r.index&&abs(j.a.i-i)<20)?1:0;
}
export const PORTALS=[];
for(const r of ROADS)for(let i=1;i<r.n;i++)if(r.TN[i]!==r.TN[i-1]){
  const s=r.TN[i]?1:-1,k=r.TN[i]?i:i-1;
  PORTALS.push({road:r.index,i:k,x:r.X[k],z:r.Z[k],y:r.Y[k],dx:r.TX[k]*s,dz:r.TZ[k]*s,hw:r.HW[k],dir:s});
}
export function carve(x,z,h,margin=0){
  let inf=0,ws=0,hs=0,under=0;
  const a=floor(x/HC),b=floor(z/HC);
  for(let p=a-2;p<=a+2;p++)for(let q=b-2;q<=b+2;q++){
    const c=cellRoads(p,q);
    for(let k=0;k<c.length;k+=2){
      const r=ROADS[c[k]],i=c[k+1];
      if(r.TN[i]&&r.TN[min(i+1,r.n-1)])continue;
      const dx=x-r.X[i],dz=z-r.Z[i],d2=dx*dx+dz*dz;if(d2>19600)continue;
      const lat=dx*r.TZ[i]-dz*r.TX[i],along=dx*r.TX[i]+dz*r.TZ[i];
      if(abs(along)>r.ds*1.6&&i>0&&i<r.n-2)continue;
      const hw=r.HW[i],e=max(0,hypot(lat,abs(along)>r.ds?abs(along)-r.ds:0)-hw-1.6-margin);
      const slope=(r.Y[min(i+1,r.n-1)]-r.Y[max(i-1,0)])/(2*r.ds);
      const y=r.Y[i]+clamp(along,-r.ds,r.ds)*slope+clamp(lat,-hw,hw)*r.BK[i];
      if(r.BR[i]){if(e<=0)under=max(under,0);continue;}
      const fall=min(118,7+abs(h-y)*1.75),w=1/(e*e+.02),f=1-sstep(0,fall,e);
      if(f<=0)continue;
      ws+=w;hs+=w*(y-(e<=0?.32+margin*.05:.32*(1-sstep(0,3,e))));
      if(f>inf)inf=f;
    }
  }
  if(ws>0)h=lerp(h,hs/ws,inf);
  return h;
}
export const groundHeight=(x,z,margin=0)=>carve(x,z,naturalHeight(x,z),margin);
