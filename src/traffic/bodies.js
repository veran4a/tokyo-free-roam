import * as THREE from 'three';
import {PI,sin,cos,abs,min,max,clamp,lerp,hypot} from '../core/math.js';
import {spline} from '../vehicles/loft.js';

const K={BODY:[1,0,1],PLASTIC:[0,0,0],GLASS:[0,0,2],HEAD:[0,1,2],TAIL:[0,2,2],LEFT:[0,3,2],RIGHT:[0,4,2],SIGN:[0,5,0],CHROME:[0,0,3],MATTE:[0,0,0]};
const BLACK=[.018,.018,.02],GL=[.012,.015,.018],W3=[1,1,1];
export const TYPES={
  sedan:{L:4.62,W:.90,r:.34,yb:.24,top:[[2.31,.70],[2.0,.80],[1.1,.93],[.2,.96],[-1.2,.98],[-1.75,1.0],[-2.31,.94]],cab:{z:[1.05,.28,-.92,-1.72],y:.95,H:1.45,wb:.80,wt:.62,pillars:[.30,.36,.74,.80]},tr:.33,wb:[1.36,-1.36],mass:1420,head:[.62,.74,.40],tail:[.74,.88,.34],weight:3,len:1},
  hatch:{L:3.92,W:.86,r:.34,yb:.23,top:[[1.96,.72],[1.7,.84],[.95,.96],[.2,.98],[-1.2,1.0],[-1.96,1.0]],cab:{z:[.92,.18,-1.42,-1.90],y:.97,H:1.50,wb:.77,wt:.62,pillars:[.34,.40,.80,.88]},tr:.31,wb:[1.24,-1.22],mass:1080,head:[.64,.80,.42],tail:[.80,1.02,.26],weight:3},
  suv:{L:4.66,W:.94,r:.30,yb:.32,top:[[2.33,.86],[2.08,1.0],[1.2,1.10],[.3,1.12],[-1.5,1.14],[-2.33,1.12]],cab:{z:[1.12,.42,-1.86,-2.22],y:1.10,H:1.72,wb:.84,wt:.70,pillars:[.34,.39,.70,.76],rails:1},tr:.38,wb:[1.38,-1.38],mass:1880,head:[.76,.90,.44],tail:[.84,1.10,.28],weight:2},
  taxi:{L:4.42,W:.85,r:.30,yb:.23,top:[[2.21,.78],[1.98,.90],[1.25,1.0],[.4,1.03],[-1.5,1.04],[-2.21,1.03]],cab:{z:[1.28,.58,-1.72,-2.06],y:1.02,H:1.73,wb:.78,wt:.68,pillars:[.30,.35,.68,.74]},tr:.32,wb:[1.36,-1.38],mass:1420,head:[.70,.86,.40],tail:[.76,1.02,.22],sign:1,colors:[[.012,.016,.05],[.012,.016,.05],[.62,.40,.02],[.02,.10,.05]],weight:3},
  kei:{L:3.39,W:.74,r:.20,yb:.22,top:[[1.695,.84],[1.55,.95],[1.18,1.02],[.5,1.04],[-1.2,1.05],[-1.695,1.05]],cab:{z:[1.26,.86,-1.44,-1.64],y:1.04,H:1.80,wb:.69,wt:.63,pillars:[.36,.41,.72,.78]},tr:.28,wb:[1.20,-1.24],mass:860,head:[.70,.86,.34],tail:[.70,1.00,.16],weight:3},
  minibus:{L:5.36,W:.95,r:.24,yb:.28,top:[[2.68,.88],[2.55,1.0],[2.2,1.12],[1.2,1.14],[-2.4,1.15],[-2.68,1.15]],cab:{z:[2.36,1.72,-2.46,-2.64],y:1.12,H:2.24,wb:.90,wt:.79,pillars:[.24,.28,.50,.54,.76,.80]},tr:.34,wb:[1.68,-1.62],mass:2300,head:[.72,.90,.36],tail:[.80,1.20,.18],weight:1.4,colors:[[.54,.54,.53],[.54,.54,.53],[.42,.44,.46],[.03,.03,.035]]},
  bus:{L:10.6,W:1.24,r:.22,yb:.32,top:[[5.3,1.12],[5.1,1.16],[0,1.18],[-5.3,1.18]],cab:{z:[5.22,5.02,-5.14,-5.26],y:1.16,H:3.06,wb:1.225,wt:1.17,pillars:[.03,.05,.10,.12,.27,.285,.43,.445,.59,.605,.75,.765,.90,.92],roofT:.80},tr:.48,wb:[2.75,-2.55],mass:9800,head:[.62,.80,.44],tail:[.86,1.10,.22],stripe:1,dest:1,colors:[[.52,.52,.49],[.05,.22,.14],[.55,.12,.05],[.05,.13,.34]],weight:.8},
  truck:{L:6.1,W:.98,r:.18,yb:.42,cabOnly:[3.05,1.28],top:[[3.05,1.10],[2.95,1.14],[1.28,1.15]],cab:{z:[2.98,2.66,1.36,1.30],y:1.13,H:2.18,wb:.94,wt:.84,pillars:[.30,.36,.86,.92]},box:{z0:1.12,z1:-3.05,w:1.03,y0:.86,y1:2.95},tr:.38,wb:[2.15,-1.75],mass:3900,head:[.62,.80,.36],tail:[.62,.74,.24],weight:1.4,colors:[[.54,.54,.54],[.54,.54,.54],[.05,.16,.40],[.40,.40,.41]]}
};
export const TYPE_IDS=Object.keys(TYPES);
export const PALETTE=[[.52,.52,.51],[.52,.52,.51],[.36,.37,.39],[.018,.019,.022],[.018,.019,.022],[.09,.095,.10],[.30,.012,.016],[.014,.045,.17],[.10,.13,.12],[.33,.28,.22],[.05,.12,.09],[.02,.07,.10]];

class Mesh{
  constructor(yc=.6){this.yc=yc;this.P=[];this.C=[];this.K=[];this.I=[];this.N=[];}
  v(x,y,z,c,k,n){this.P.push(x,y,z);this.C.push(c[0],c[1],c[2]);this.K.push(k[0],k[1],k[2]);this.N.push(n?n[0]:0,n?n[1]:0,n?n[2]:0);return this.P.length/3-1;}
  quad(a,b,c,d){this.I.push(a,b,c,a,c,d);}
  grid(rows,colorOf){
    const R=rows.length,N=rows[0].length,nr=[];
    for(let i=0;i<R;i++){nr.push([]);for(let j=0;j<N;j++){
      const a=rows[max(0,i-1)][j],b=rows[min(R-1,i+1)][j],c=rows[i][max(0,j-1)],d=rows[i][min(N-1,j+1)];
      const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[d[0]-c[0],d[1]-c[1],d[2]-c[2]];
      const n=[w[1]*u[2]-w[2]*u[1],w[2]*u[0]-w[0]*u[2],w[0]*u[1]-w[1]*u[0]],l=hypot(...n);const p=rows[i][j];if(l<1e-7){nr[i].push(null);continue;}const sg=(n[0]*p[0]+n[1]*(p[1]-this.yc)+n[2]*p[2]*.4)<0?-1/l:1/l;nr[i].push([n[0]*sg,n[1]*sg,n[2]*sg]);
    }}
    for(let i=0;i<R;i++)for(let j=0;j<N;j++)if(!nr[i][j]){const q=[[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,-1]].map(([a,b])=>nr[i+a]?.[j+b]).find(Boolean);nr[i][j]=q||[0,1,0];}
    for(let i=0;i<R-1;i++)for(let j=0;j<N-1;j++){
      const q=colorOf(i,j);if(!q)continue;
      const [c,k]=q,o=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]].map(([a,b])=>this.v(...rows[a][b],c,k,nr[a][b]));
      const A=rows[i][j],B=rows[i][j+1],D=rows[i+1][j+1],E=rows[i+1][j],e=[D[0]-A[0],D[1]-A[1],D[2]-A[2]],f=[E[0]-B[0],E[1]-B[1],E[2]-B[2]],q0=nr[i][j],q1=nr[i+1][j+1],g=(e[1]*f[2]-e[2]*f[1])*(q0[0]+q1[0])+(e[2]*f[0]-e[0]*f[2])*(q0[1]+q1[1])+(e[0]*f[1]-e[1]*f[0])*(q0[2]+q1[2]);
      g>0?this.quad(...o):this.quad(o[3],o[2],o[1],o[0]);
    }
  }
  box(x0,x1,y0,y1,z0,z1,c,k){
    const F=[[[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0]],[[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0]],[[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0]],[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0]],[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1]],[[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1]]];
    for(const f of F){const o=[0,1,2,3].map(i=>this.v(...f[i],c,k,f[4]));this.quad(...o);}
  }
  disc(x,y,z,r,s,c,k,n=20,inner=0,dx=0){
    const o=[];for(let i=0;i<=n;i++){const a=i/n*2*PI;o.push([y+cos(a)*r,z+sin(a)*r,y+cos(a)*inner,z+sin(a)*inner]);}
    for(let i=0;i<n;i++){const p=o[i],q=o[i+1],a=this.v(x,p[0],p[1],c,k,[s,0,0]),b=this.v(x,q[0],q[1],c,k,[s,0,0]),d=this.v(x+dx,q[2],q[3],c,k,[s,0,0]),e=this.v(x+dx,p[2],p[3],c,k,[s,0,0]);s>0?this.quad(a,b,d,e):this.quad(e,d,b,a);}
  }
  geo(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.C,3));g.setAttribute('aK',new THREE.Float32BufferAttribute(this.K,3));g.setIndex(this.I);
    return g;
  }
}
function perimeter(z0,z1,W,r,seg){
  const P=[],d=.10*W,zf=x=>z0-d*(x/W)**2,zb=x=>z1+d*.5*(x/W)**2;
  for(let i=0;i<=seg;i++){const x=(W-r)*i/seg;P.push([x,zf(x)]);}
  for(let i=1;i<=seg+1;i++){const a=i/(seg+1)*PI/2;P.push([W-r+r*sin(a),zf(W-r)-r*(1-cos(a))]);}
  const za=P[P.length-1][1],ze=zb(W-r)+r,n=seg*5;
  for(let i=1;i<n;i++)P.push([W,lerp(za,ze,i/n)]);
  for(let i=0;i<=seg+1;i++){const a=i/(seg+1)*PI/2;P.push([W-r+r*cos(a),zb(W-r)+r*(1-sin(a))]);}
  for(let i=1;i<=seg;i++){const x=(W-r)*(1-i/seg);P.push([x,zb(x)]);}
  return[...P,...P.slice(1,-1).reverse().map(([x,z])=>[-x,z]),P[0]];
}
const INSET=[[0,.10],[.06,.03],[.16,0],[.55,-.006],[.82,.012],[.95,.05],[1,.085]];
const inset=t=>{for(let i=1;i<INSET.length;i++)if(t<=INSET[i][0]){const a=INSET[i-1],b=INSET[i];return lerp(a[1],b[1],(t-a[0])/(b[0]-a[0]));}return INSET[INSET.length-1][1];};
export function buildBody(id,far){
  const s=TYPES[id],m=new Mesh(id==='bus'?1.4:.62),z0=s.cabOnly?s.cabOnly[0]:s.L/2,z1=s.cabOnly?s.cabOnly[1]:-s.L/2,seg=far?2:4,Z=s.top.map(q=>q[0]).reverse(),Y=s.top.map(q=>q[1]).reverse(),top=spline(Z,Y),ring=perimeter(z0,z1,s.W,s.r,seg),cx=0,cz=(z0+z1)/2;
  const T=far?[0,.14,.55,.9,1]:[0,.06,.13,.17,.4,.7,.88,.96,1];
  const at=(p,t,off=0)=>{const q=inset(t)-off,l=p[0],zz=p[1],nx=abs(l)>s.W-s.r?Math.sign(l)*clamp((abs(l)-(s.W-s.r))/s.r,0,1):0,fz=zz>z0-s.r-.12*s.W?clamp((zz-(z0-s.r-.12*s.W))/s.r,0,1):zz<z1+s.r+.06*s.W?-clamp(((z1+s.r+.06*s.W)-zz)/s.r,0,1):0,h=hypot(nx,fz)||1;return[l-nx/h*q,lerp(s.yb,top(clamp(zz,Z[0],Z[Z.length-1])),t),zz-fz/h*q];};
  m.grid(T.map(t=>ring.map(p=>at(p,t))),i=>T[i+1]<=.171?[BLACK,K.PLASTIC]:[W3,K.BODY]);
  const half=(ring.length-1)/2,capR=[1,.66,.33,0];
  const side=i=>ring[i],deck=capR.map(f=>[]);
  for(let i=0;i<=half;i++){const a=at(ring[i],1),b=at(ring[(ring.length-1-i)],1);for(let q=0;q<7;q++){const f=q/6;(deck[q]||(deck[q]=[])).push([lerp(a[0],b[0],f),lerp(a[1],b[1],f)+.035*(1-(f*2-1)**2)*s.W,lerp(a[2],b[2],f)]);}}
  m.grid(deck,()=>[W3,K.BODY]);
  const len=[0];for(let i=1;i<ring.length;i++)len.push(len[i-1]+hypot(ring[i][0]-ring[i-1][0],ring[i][1]-ring[i-1][1]));
  const LT=len[len.length-1],ps=l=>{l=((l%LT)+LT)%LT;let i=1;while(i<len.length-1&&len[i]<l)i++;const f=(l-len[i-1])/(len[i]-len[i-1]);return[lerp(ring[i-1][0],ring[i][0],f),lerp(ring[i-1][1],ring[i][1],f)];};
  const patch=(l0,l1,y0,y1,c,k,off=.012,n=6)=>{
    const g=[];for(const yy of[y0,(y0+y1)/2,y1]){const r=[];for(let i=0;i<=n;i++){const p=ps(lerp(l0,l1,i/n)),h=top(clamp(p[1],Z[0],Z[Z.length-1]));r.push(at(p,clamp((yy-s.yb)/(h-s.yb),0,1),off));}g.push(r);}
    m.grid(g,()=>[c,k]);
  };
  const N=far?3:6,rear=LT/2,fw=s.W-.02;
  const [hy0,hy1,hw]=s.head,[ty0,ty1,tw]=s.tail;
  patch(-fw*.62,fw*.62,s.yb+.05,s.yb+(hy0-s.yb)*.62,BLACK,K.PLASTIC,.008,N);
  if(!far)patch(-(fw-hw)*.94,(fw-hw)*.94,hy0+.01,hy1-.02,BLACK,K.PLASTIC,.008,N);
  for(const q of[1,-1]){
    const a=fw-hw,b=fw+.16;
    q>0?patch(a,b,hy0,hy1,[.75,.78,.82],K.HEAD,.014,N):patch(-b,-a,hy0,hy1,[.75,.78,.82],K.HEAD,.014,N);
    if(!far){q>0?patch(b,b+.09,hy0+.02,hy1-.02,[.55,.24,.03],K.LEFT,.014,2):patch(-b-.09,-b,hy0+.02,hy1-.02,[.55,.24,.03],K.RIGHT,.014,2);}
    const r0=rear-fw-.08,r1=rear-fw+tw,mid=(ty0+ty1)/2,hh=ty1-ty0;
    if(!s.box){
      const y1=ty0+hh*.66;
      q>0?patch(r0,r1,ty0+hh*.3,ty1,[.42,.012,.014],K.TAIL,.014,N):patch(-r1+LT,-r0+LT,ty0+hh*.3,ty1,[.42,.012,.014],K.TAIL,.014,N);
      q>0?patch(r0,r1,ty0,ty0+hh*.26,[.55,.24,.03],K.LEFT,.014,N):patch(-r1+LT,-r0+LT,ty0,ty0+hh*.26,[.55,.24,.03],K.RIGHT,.014,N);
    }
  }
  if(!far){patch(-.17,.17,s.yb+.10,s.yb+.265,[.66,.67,.65],K.MATTE,.024,2);if(!s.box)patch(rear-.17,rear+.17,s.yb+.22,s.yb+.385,[.66,.67,.65],K.MATTE,.024,2);}
  cabin(m,s,far);
  if(s.box){
    const b=s.box;m.box(-b.w,b.w,b.y0,b.y1,b.z1,b.z0,[.72,.72,.71],K.MATTE);m.box(-b.w*.8,b.w*.8,.58,b.y0,b.z1+.06,z1+.1,BLACK,K.PLASTIC);
    if(!far)for(const q of[1,-1]){m.box(q*b.w-.012,q*b.w+.012,b.y0,b.y0+.09,b.z1,b.z0,[.12,.13,.14],K.MATTE);m.box(q*b.w-.012,q*b.w+.012,1.55,1.95,b.z1+.5,b.z0-.5,q>0?[.05,.22,.5]:[.05,.22,.5],K.MATTE);}
    for(const q of[1,-1]){const x=q*(b.w-.22);m.box(x-.13,x+.13,.60,.74,b.z1-.02,b.z1+.08,[.42,.012,.014],K.TAIL);m.box(x+q*.15-.05,x+q*.15+.05,.60,.74,b.z1-.02,b.z1+.08,[.55,.24,.03],q>0?K.LEFT:K.RIGHT);}
    m.box(-.17,.17,.60,.76,b.z1-.015,b.z1+.02,[.66,.67,.65],K.MATTE);
  }
  if(s.sign){m.box(-.20,.20,s.cab.H+.02,s.cab.H+.15,.16,.32,[1.0,.72,.30],K.SIGN);m.box(-.23,.23,s.cab.H-.01,s.cab.H+.03,.13,.35,BLACK,K.PLASTIC);}
  if(s.dest){m.box(-.72,.72,2.66,2.92,5.12,5.235,[1.2,.56,.10],K.SIGN);m.box(.0,1.0,2.60,2.84,-5.27,-5.2,[1.2,.56,.10],K.SIGN);}
  if(!far)for(const q of[1,-1]){const bz=s.cab.z[0]-.32,x=q*(s.W+.02);m.box(min(x,x+q*.17),max(x,x+q*.17),s.cab.y+.05,s.cab.y+(s.dest?.55:.19),bz-.05,bz+.05,s.dest?BLACK:W3,s.dest?K.PLASTIC:K.BODY);}
  for(const z of s.wb)for(const q of[1,-1]){
    m.disc(q*(s.W+.004),s.tr+.01,z,s.tr+.055,q,BLACK,K.PLASTIC,far?10:22);
    if(far){m.disc(q*(s.W+.012),s.tr,z,s.tr,q,[.02,.02,.02],K.MATTE,10,s.tr*.64);m.disc(q*(s.W+.016),s.tr,z,s.tr*.64,q,[.34,.35,.37],K.CHROME,10);}
  }
  return m.geo();
}
function cabin(m,s,far){
  const c=s.cab,[a0,a1,b1,b0]=c.z,rows=far?[0,.84,1]:[0,.06,.45,.84,.93,1],pl=c.pillars,NF=far?2:6,rt=c.roofT||.86;
  const fr=[0,...pl,1],pts=(t)=>{
    const e=t**1.04,zf=lerp(a0,a1,e),zr=lerp(b0,b1,e),w=lerp(c.wb,c.wt,e),y=lerp(c.y-.05,c.H,e)-(t>=1?0:0),bow=.10*(1-t*.3),r=[];
    for(let i=0;i<=NF;i++){const x=lerp(0,w*.94,i/NF);r.push([x,y,zf-bow*(x/w)**2*1.6]);}
    for(const f of fr)r.push([w,y,lerp(zf-bow*1.9,zr+bow*.9,f)]);
    for(let i=0;i<=NF;i++){const x=lerp(w*.94,0,i/NF);r.push([x,y,zr+bow*.6*(x/w)**2]);}
    return[...r,...r.slice(1,-1).reverse().map(([x,yy,z])=>[-x,yy,z]),r[0]];
  };
  const G=rows.map(pts),half=(G[0].length-1)/2,nS=fr.length-1;
  const isPillar=j=>{let q=j<half?j:2*half-1-j;if(q<NF)return q===NF-1&&!far?0:0;q-=NF;if(q===0)return 1;if(q<=nS){const k=q-1;return k===0||k===nS-1?0:k%2===1;}if(q===nS+1)return 1;return 0;};
  const L=rows.length;
  m.grid(G,(i,j)=>{const t=(rows[i]+rows[i+1])/2;if(t>rt||isPillar(j))return[W3,K.BODY];if(t<.05)return[BLACK,K.PLASTIC];return[GL,K.GLASS];});
  const top=G[L-1],cap=[];
  for(let q=0;q<=6;q++){const f=q/6,r=[];for(let i=0;i<=half;i++){const a=top[i],b=top[top.length-1-i];r.push([lerp(a[0],b[0],f),a[1]+.045*(1-(f*2-1)**2),a[2]]);}cap.push(r);}
  m.grid(cap,()=>[W3,K.BODY]);
  if(c.rails&&!far)for(const q of[1,-1])m.box(q*c.wt-.02,q*c.wt+.02,c.H+.02,c.H+.055,b1+.25,a1-.25,[.02,.02,.022],K.PLASTIC);
}
export function buildWheel(){
  const m=new Mesh(0),n=22,w=.11,R=1,prof=[[-w,.80],[-w,.95],[-w*.7,1],[w*.7,1],[w,.95],[w,.70],[w*.86,.68]];
  const rows=prof.map(([x,r])=>Array.from({length:n+1},(_,i)=>{const a=i/n*2*PI;return[x,cos(a)*r,sin(a)*r];}));
  m.grid(rows.reverse(),()=>[[.018,.018,.019],K.MATTE]);
  m.disc(w*.55,0,0,.69,1,[.012,.012,.013],K.MATTE,n);
  for(let k=0;k<5;k++){const a=k/5*2*PI,c=cos(a),s=sin(a),q=(r,o,x)=>[x,c*r-s*o,s*r+c*o],o=[q(.10,-.13,w*.92),q(.68,-.09,w*.80),q(.68,.09,w*.80),q(.10,.13,w*.92)].map(p=>m.v(...p,[.42,.43,.45],K.CHROME,[1,0,0]));m.quad(...o);}
  m.disc(w*.94,0,0,.17,1,[.42,.43,.45],K.CHROME,12);
  m.disc(w*.82,0,0,.70,1,[.42,.43,.45],K.CHROME,n,.63);
  return m.geo();
}
