import * as THREE from 'three';
import {PI,sin,cos,abs,min,max,pow,exp,floor,clamp,lerp,sstep} from '../core/math.js';

export const Vv=(x,y,z)=>new THREE.Vector3(x,y,z);
export const spline=(X,Y)=>{
  const n=X.length,d=[],m=[];
  for(let i=0;i<n-1;i++)d.push((Y[i+1]-Y[i])/(X[i+1]-X[i]));
  m[0]=d[0];m[n-1]=d[n-2];
  for(let i=1;i<n-1;i++){if(d[i-1]*d[i]<=0)m[i]=0;else{const a=X[i]-X[i-1],b=X[i+1]-X[i];m[i]=3*(a+b)/((2*b+a)/d[i-1]+(b+2*a)/d[i]);}}
  return x=>{let i=0;while(i<n-2&&x>X[i+1])i++;const h=X[i+1]-X[i],t=clamp((x-X[i])/h,0,1),t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*Y[i]+(t3-2*t2+t)*h*m[i]+(-2*t3+3*t2)*Y[i+1]+(t3-t2)*h*m[i+1];};
};
const SEG=[3,3,9,13,16,13,8,8];
function skin(half,cap=true){
  const NU=half.length-1,H=half[0].length-1,RN=2*H,P=[],U=[],I=[];
  for(let u=0;u<=NU;u++)for(let k=0;k<RN;k++){const m=k>H,q=half[u][m?RN-k:k],x=m?-q[0]:q[0];P.push(x,q[1],q[2]);U.push(q[2],x*.7+q[1]);}
  for(let u=0;u<NU;u++)for(let k=0;k<RN;k++){const a=u*RN+k,b=u*RN+(k+1)%RN,c=a+RN,d=b+RN;I.push(a,d,c,a,b,d);}
  if(cap)for(const u of[0,NU]){const o=P.length/3,r=half[u];P.push(0,(r[0][1]+r[H][1])/2,r[0][2]);U.push(0,0);for(let k=0;k<RN;k++){const a=u*RN+k,b=u*RN+(k+1)%RN;u?I.push(o,a,b):I.push(o,b,a);}}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
  const n=g.attributes.normal,q=floor(NU/2)*RN+H;
  if(n.getY(q)<0){for(let k=0;k<I.length;k+=3){const t=I[k];I[k]=I[k+1];I[k+1]=t;}g.setIndex(I);g.computeVertexNormals();}
  g.userData={RN,NU};
  return g;
}
export function bodyLoft(sh,wide=0,fz=1.35,rz=-1.33,NU=300,seg=SEG,rf=.34,rr=.35){
  const BT=sh.raw||sh.rows,nT=BT.length,idx=BT.map((_,i)=>i),sp=BT[0].map((_,c)=>spline(idx,BT.map(r=>r[c]))),H=seg.reduce((a,b)=>a+b,0),half=[];
  for(let u=0;u<=NU;u++){
    const t=u/NU*(nT-1);let [z,yb,xb,xs,ys,xw,yw,xh,yh,xi,yi,yc]=sp.map(f=>f(t));
    for(const [az,r] of[[fz,rf],[rz,rr]]){const g=exp(-(((z-az)/.40)**2)),T=2*r+.055;if(yh<T+.075)yh=lerp(yh,T+.075,g);if(yw<T-.03)yw=lerp(yw,T-.03,g*.92);}
    const p=[[-xb*.55,yb],[0,yb],[xb*.55,yb],[xb,yb+.004],[xs,ys],[xw,yw],[xh,yh],[xi,yi],[xi*.5,yi*.35+yc*.65],[0,yc],[-xi*.5,yi*.35+yc*.65]],row=[];
    for(let s=0;s<seg.length;s++)for(let k=0;k<seg[s];k++){
      const q=k/seg[s],a=p[s],b=p[s+1],c=p[s+2],d=p[s+3],f=i=>.5*(2*b[i]+(c[i]-a[i])*q+(2*a[i]-5*b[i]+4*c[i]-d[i])*q*q+(3*b[i]-a[i]-3*c[i]+d[i])*q*q*q);
      row.push([max(0,f(0)),f(1),z]);
    }
    row.push([0,yc,z]);half.push(row);
  }
  const it=round9(NU);
  for(let q=0;q<it;q++)for(let v=0;v<=H;v++)for(let c=0;c<3;c++){let pr=half[0][v][c];for(let u=1;u<NU;u++){const cu=half[u][v][c];half[u][v][c]=(pr+2*cu+half[u+1][v][c])*.25;pr=cu;}}
  const [pf,pr]=sh.plan;
  const Wm=x=>x,zF=BT[0][0],zR=BT[nT-1][0];
  for(const row of half)for(const p of row){
    const [x,y,z]=p;
    if(sh.scallop){
      if(x>.55){const g=sstep(.72,.05,z)*sstep(-1.02,-.72,z);p[0]-=.062*exp(-(((y-.47)/.14)**2))*g;p[0]-=.02*exp(-(((y-.62)/.035)**2))*sstep(1.0,.4,z)*sstep(-1.2,-.7,z);}
      if(y>.5&&z>.9&&z<2.1)p[1]-=.022*exp(-(((x-.30)/.10)**2))*sstep(2.1,1.7,z)*sstep(.9,1.2,z);
      if(y>.6&&z<-1.2)p[1]+=.02*exp(-((x/.05)**2))*sstep(-1.2,-1.5,z);
    }else{
      const W=sh.waist||.72;
      if(x>.5){const mid=(fz+rz)/2,g=sstep((fz-mid)*.72,(fz-mid)*.35,abs(z-mid)),yb=lerp(BT[floor(nT/2)][1],BT[floor(nT/2)][8],.38);p[0]-=.022*exp(-(((y-yb)/.09)**2))*g;}
      if(sh.scoop&&y>.7&&z>.9&&z<1.9)p[1]+=.05*sstep(.34,.28,x)*sstep(.9,1.15,z)*sstep(1.9,1.72,z);
      if(!sh.mid&&y>.6&&z>.95&&z<zF-.2)p[1]-=.013*exp(-(((x-.46)/.05)**2))*sstep(zF-.2,zF-.6,z)*sstep(.95,1.2,z);
    }
    for(const [az,yc,w] of[[fz,.36,1],[rz,.37,1.1]]){
      const d=Math.hypot(z-az,(y-yc)*.9);
      if(x>.55){const lip=exp(-(((d-.40)/.055)**2))*.012;p[0]+=lip;if(wide)p[0]+=wide*.052*w*sstep(.86,.34,d)*sstep(.55,.8,x);}
    }
    const f=sstep(zF-1.25,zF,z),b=sstep(zR+.75,zR,z);
    p[2]=z-f*pf*x*x+b*pr*x*x;
  }
  return half;
}
const round9=NU=>max(2,Math.round(9*(NU/300)**2));
export function bodyGeometry(half){
  const g=skin(half),nT=18,{RN,NU}=g.userData,inner=g.clone(),ip=inner.attributes.position,n=g.attributes.normal;
  for(let k=0;k<ip.count;k++){
    const u=min(floor(k/RN),NU),t=min(u,NU-u)/NU*(nT-1),o=.062*clamp(t/2.2,0,1);
    ip.setXYZ(k,ip.getX(k)-n.getX(k)*o,ip.getY(k)-n.getY(k)*o,ip.getZ(k)-n.getZ(k)*o+(u>NU/2?1:-1)*.06*(1-clamp(t/2.2,0,1)));
  }
  return[g,inner];
}
export function probeGeometry(half,su=4,sv=2){
  const o=[];
  for(let u=0;u<half.length;u+=su){const r=half[u],q=[];for(let v=0;v<r.length;v+=sv)q.push(r[v]);if((r.length-1)%sv)q.push(r[r.length-1]);o.push(q);}
  if((half.length-1)%su){const r=half[half.length-1],q=[];for(let v=0;v<r.length;v+=sv)q.push(r[v]);if((r.length-1)%sv)q.push(r[r.length-1]);o.push(q);}
  return skin(o);
}
export function cabin(c){
  let f;
  if(c.spl){
    const S=[0,.12,.25,.38,.5,.62,.75,.88,1],s=c.spl;
    f={zc:spline(S,s.zc),yc:spline(S,s.yc),xb:spline(S,s.xb),zb:spline(S,s.zb),yb:spline(S,s.yb)};
  }else{
    const {z0,zr0,zr1,z1,H,H1,y0,y1,w0,w,w1}=c,S=[0,.18,.36,.53,.70,.85,1],sup=c.type==='super';
    f={
      zc:spline(S,[z0,lerp(z0,zr0,.52),zr0,lerp(zr0,zr1,.5),zr1,lerp(zr1,z1,.5),z1]),
      yc:spline(S,[y0,lerp(y0,H,.60),H-.022,H,H1,lerp(H1,y1,sup?.40:c.type==='suv'?.36:.42),y1+.01]),
      xb:spline(S,[w0,lerp(w0,w,.72),w,w,lerp(w,w1,.12),lerp(w,w1,.5),w1]),
      zb:spline(S,[z0-.20,lerp(z0-.20,zr0,.40),lerp(z0,zr0,.80),lerp(zr0,zr1,.42),lerp(zr1,z1,.10),lerp(zr1,z1,.55),z1+.05]),
      yb:spline(S,[y0-.03,lerp(y0,y1,.18)-.025,lerp(y0,y1,.36)-.02,lerp(y0,y1,.53)-.02,lerp(y0,y1,.7)-.02,lerp(y0,y1,.85)-.02,y1-.02])
    };
  }
  const canP=(s,a)=>{
    const m=a>1,t=(m?2-a:a)*PI/2,co=max(cos(t),0),n=sin(t),k=c.p,x=f.xb(s)*pow(co,k),yb=f.yb(s),y=yb+(f.yc(s)-yb)*pow(n,c.q),z=lerp(f.zb(s),f.zc(s),pow(n,1.25));
    return Vv(m?-x:x,y,z);
  };
  return canP;
}
export function patch(canP,s0,s1,a0,a1,ns,na,off=0){
  const P=[],N=[],U=[],I=[],f=typeof s0==='function'?s0:()=>s0,g=typeof s1==='function'?s1:()=>s1;
  for(let i=0;i<=na;i++){
    const a=lerp(a0,a1,i/na);
    for(let j=0;j<=ns;j++){
      const s=lerp(f(a),g(a),j/ns),p=canP(s,a),e=.004,du=canP(min(s+e,1),a).sub(canP(max(s-e,0),a)),dv=canP(s,min(a+e,2)).sub(canP(s,max(a-e,0))),n=du.cross(dv);
      if(n.lengthSq()<1e-14)n.set(0,1,0);n.normalize();
      if(n.dot(Vv(p.x,p.y-.55,p.z*.12))<0)n.negate();
      p.addScaledVector(n,off);P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);U.push(p.z,p.x);
    }
  }
  for(let i=0;i<na;i++)for(let j=0;j<ns;j++){const a=i*(ns+1)+j,b=a+1,c=a+ns+1,d=c+1;I.push(a,b,d,a,d,c);}
  const G=new THREE.BufferGeometry();
  G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
  const k=floor(I.length/6)*3,q=i=>Vv(P[I[k+i]*3],P[I[k+i]*3+1],P[I[k+i]*3+2]),fn=q(1).sub(q(0)).cross(q(2).sub(q(0)));
  if(fn.dot(Vv(N[I[k]*3],N[I[k]*3+1],N[I[k]*3+2]))<0)for(let t=0;t<I.length;t+=3){const h=I[t];I[t]=I[t+1];I[t+1]=h;}
  G.setIndex(I);
  return G;
}

const n3=v=>{const s=(+v).toFixed(4);return s;},v2=p=>`vec2(${n3(p[0])},${n3(p[1])})`;
const SW={xz:'vec2(ax,p.z)',xy:'vec2(ax,p.y)',zy:'p.zy'};
const shape=o=>o.b?`sB(${SW[o.p||'xy']},${v2(o.b)},vec2(${n3(o.b[2])},${n3(o.b[3])}),${n3(o.b[4])})`:`q4(${SW[o.p||'xy']},${orient(o.q).map(v2).join(',')})`;
function orient(q){let a=0;for(let i=0;i<4;i++){const [x,y]=q[i],[u,v]=q[(i+1)%4];a+=x*v-u*y;}return a>0?q:[...q].reverse();}
const cond=(o,def)=>o.c||def;
export function cutGLSL(sh,spec,opt){
  const c=sh.cab.cut,af=spec.rf+.054+(opt.gapF||0),ar=spec.rr+.055+(opt.gapR||0);
  const group=(list,def)=>list.map(o=>`if(${cond(o,def)})d=min(d,${shape(o)});`).join('\n');
  const line=L=>L.slice(1).map((p,i)=>`d=min(d,sg(q,${v2(L[i])},${v2(p)}));`).join('');
  const vents=[...(sh.vents||[])];
  if(opt.hood>=2){const z=sh.cab.z0||1.16;vents.push({p:'xz',q:[[.20,z+.62],[.22,z+.40],[.46,z+.34],[.42,z+.58]],c:`p.y>.42&&p.z>${n3(z+.2)}`});}
  if(opt.front>=1)vents.push({p:'xy',q:[[.56,sh.rows?.23:.2],[.88,.25],[.90,.36],[.62,.33]],c:'p.z>1.5&&p.y<.5'});
  if(opt.rear>=1)vents.push({p:'xy',q:[[.66,.36],[.90,.34],[.90,.50],[.70,.47]],c:'p.z<-1.5&&p.y<.62'});
  return`
varying vec3 vO;
float sB(vec2 p,vec2 c,vec2 h,float r){vec2 q=abs(p-c)-h+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
float sg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
float hp(vec2 p,vec2 a,vec2 b){vec2 e=normalize(b-a);return dot(p-a,vec2(e.y,-e.x));}
float q4(vec2 p,vec2 a,vec2 b,vec2 c,vec2 d){return max(max(hp(p,a,b),hp(p,b,c)),max(hp(p,c,d),hp(p,d,a)));}
float cutBase(vec3 p){float ax=abs(p.x);float d=1.;if(ax>.52&&(ax>.70||p.y<.5))d=min(length(p.zy-vec2(${n3(spec.zf)},${n3(spec.rf)}))-${n3(af)},length(p.zy-vec2(${n3(spec.zr)},${n3(spec.rr)}))-${n3(ar)});if(p.y>.62*${n3((sh.cab.y0||.7)/.7)})d=min(d,sB(p.xz,vec2(0.,${n3(c[0])}),vec2(${n3(c[1])},${n3(c[2])}),${n3(c[3])}));return d;}
float cutHead(vec3 p){float ax=abs(p.x);float d=1.;${group(sh.heads,'p.z>1.2')}return d;}
float cutTail(vec3 p){float ax=abs(p.x);float d=1.;${group(sh.tails.map(o=>({...o,c:o.c||'p.z<-1.7'})),'')}return d;}
float cutVent(vec3 p){float ax=abs(p.x);float d=1.;${group(vents,'p.z>1.6')}return d;}
float seams(vec3 p){float ax=abs(p.x);float d=1.;
if(ax>.52&&p.y<${n3((sh.cab.y1||.83)+.0)}){vec2 q=p.zy;${(sh.doors||[]).map(line).join('')}${(sh.lines||[]).map(line).join('')}${(sh.handle||[]).map(h=>`{float w=sB(q,${v2(h)},vec2(.075,.011),.01);d=min(d,w<0.?0.:w);}`).join('')}}
if(p.y>.4&&p.z>.7){vec2 q=vec2(ax,p.z);${sh.hood?line(sh.hood):''}}
if(p.y>.55&&p.z<-.9){vec2 q=vec2(ax,p.z);${sh.deck?.length?line(sh.deck):''}}
return d;}
`;
}
