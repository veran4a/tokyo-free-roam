import {PI,sin,cos,max,round,hypot,floor,clamp} from '../core/math.js';
import {ff,gg} from './layout.js';

const f32=new Float32Array(1),u32=new Uint32Array(f32.buffer);
const toHalf=v=>{
  f32[0]=v;
  const x=u32[0],s=(x>>>16)&0x8000,e=((x>>>23)&255)-112,m=x&0x7fffff;
  if(e<=0)return s;
  if(e>=31)return s|0x7bff;
  return s|(e<<10)|(m>>>13);
};

export const frame=(ox,oz,r)=>({ox,oz,oy:0,c:[1,0,-1,0][r],s:[0,1,0,-1][r],r});
export const frameA=(ox,oz,a,oy=0)=>({ox,oz,oy,c:cos(a),s:sin(a),r:0});

export const GS={F:frame(0,0,0),OX:0,OZ:0,warp:true,uvX:0,uvZ:0};
export const L2G=(a,b)=>[GS.F.ox+GS.F.c*a+GS.F.s*b,GS.F.oz-GS.F.s*a+GS.F.c*b];
export const WHITE=[1,1,1];

export class Geo{
  constructor(road=false){
    this.P=[];this.N=[];this.U=[];this.C=[];this.I=[];this.R=[];
    this.k=0;this.hw=0;this.road=road;
  }
  put(a,y,b,nx,ny,nz,u,v,c){
    const F=GS.F,x=F.ox+F.c*a+F.s*b,z=F.oz-F.s*a+F.c*b;
    if(GS.warp)this.P.push(x+ff(z)-GS.OX,y+F.oy,z+gg(x)-GS.OZ);
    else this.P.push(x-GS.OX,y+F.oy,z-GS.OZ);
    this.N.push(nx,ny,nz);this.U.push(u,v);this.C.push(c[0],c[1],c[2]);
    if(this.road)this.R.push(a,b,this.hw);
    return this.k++;
  }
  raw(x,y,z,nx,ny,nz,u,v,c,ra=0,rb=0){
    this.P.push(x-GS.OX,y,z-GS.OZ);this.N.push(nx,ny,nz);this.U.push(u,v);this.C.push(c[0],c[1],c[2]);
    if(this.road)this.R.push(ra,rb,this.hw);
    return this.k++;
  }
  faceNormal(k){
    const p=this.P,i=k*3;
    const ax=p[i+6]-p[i],ay=p[i+7]-p[i+1],az=p[i+8]-p[i+2],bx=p[i+9]-p[i+3],by=p[i+10]-p[i+4],bz=p[i+11]-p[i+5];
    let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
    const l=hypot(nx,ny,nz);
    if(l<1e-9){nx=0;ny=1;nz=0;}else{nx/=l;ny/=l;nz/=l;}
    for(let q=0;q<4;q++){this.N[i+q*3]=nx;this.N[i+q*3+1]=ny;this.N[i+q*3+2]=nz;}
  }
  quad(a,b,c,d,u,col=WHITE){
    const k=this.k;
    this.put(a[0],a[1],a[2],0,0,0,u[0],u[1],col);this.put(b[0],b[1],b[2],0,0,0,u[2],u[1],col);
    this.put(c[0],c[1],c[2],0,0,0,u[2],u[3],col);this.put(d[0],d[1],d[2],0,0,0,u[0],u[3],col);
    this.faceNormal(k);
    this.I.push(k,k+1,k+2,k,k+2,k+3);
  }
  rawQuad(a,b,c,d,u,col=WHITE,r=null){
    const k=this.k,q=(p,i,s,t)=>this.raw(p[0],p[1],p[2],0,0,0,s,t,col,r?r[i][0]:0,r?r[i][1]:0);
    q(a,0,u[0],u[1]);q(b,1,u[2],u[1]);q(c,2,u[2],u[3]);q(d,3,u[0],u[3]);
    this.faceNormal(k);
    this.I.push(k,k+1,k+2,k,k+2,k+3);
  }
  flat(l0,l1,a0,a1,y0,y1=y0,col=WHITE,uv=12){
    const g=(a,b)=>{const p=L2G(a,b);return[(p[0]-GS.uvX)/uv,(p[1]-GS.uvZ)/uv];};
    const k=this.k,A=g(l0,a0),B=g(l0,a1),C=g(l1,a1),D=g(l1,a0);
    this.quad([l0,y0,a0],[l0,y1,a1],[l1,y1,a1],[l1,y0,a0],[0,0,0,0],col);
    const U=this.U,i=k*2;
    U[i]=A[0];U[i+1]=A[1];U[i+2]=B[0];U[i+3]=B[1];U[i+4]=C[0];U[i+5]=C[1];U[i+6]=D[0];U[i+7]=D[1];
  }
  box(x0,y0,z0,x1,y1,z1,col=WHITE,uv=10,bottom=true){
    const w=(x1-x0)/uv,d=(z1-z0)/uv,h0=y0/uv,h1=y1/uv;
    this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,h0,w,h1],col);
    this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,h0,w,h1],col);
    this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[0,h0,d,h1],col);
    this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[0,h0,d,h1],col);
    this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,0,w,d],col);
    if(bottom)this.quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,0,w,d],col);
  }
  face(nx,nz,cx,cy,cz,w,h,u,col=WHITE){
    const rx=nz*w/2,rz=-nx*w/2;
    this.quad([cx-rx,cy-h/2,cz-rz],[cx+rx,cy-h/2,cz+rz],[cx+rx,cy+h/2,cz+rz],[cx-rx,cy+h/2,cz-rz],u,col);
  }
  beam(p,q,t,col=WHITE,t2=t){
    let dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2];
    const l=hypot(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l;
    let ux=-dz,uz=dx,n=hypot(ux,uz);
    if(n<.05){ux=1;uz=0;n=1;}
    ux/=n;uz/=n;
    const vx=-uz*dy,vy=uz*dx-ux*dz,vz=ux*dy,a=t/2,b=t2/2;
    const c=(o,s,r)=>[o[0]+ux*a*s+vx*b*r,o[1]+vy*b*r,o[2]+uz*a*s+vz*b*r];
    const S4=[[1,1],[-1,1],[-1,-1],[1,-1]];
    for(let k=0;k<4;k++){const m=S4[k],o=S4[(k+1)%4];this.quad(c(p,...m),c(p,...o),c(q,...o),c(q,...m),[0,0,t/10,l/10],col);}
  }
  cyl(x,z,y0,y1,r0,r1,seg,col=WHITE,cap=true,uv=10){
    const k=this.k,c=GS.F.c,s=GS.F.s;
    for(let i=0;i<=seg;i++){
      const a=i/seg*PI*2,sa=sin(a),ca=cos(a),nx=c*sa+s*ca,nz=-s*sa+c*ca;
      this.put(x+sa*r0,y0,z+ca*r0,nx,0,nz,a*r0/uv,y0/uv,col);this.put(x+sa*r1,y1,z+ca*r1,nx,0,nz,a*r0/uv,y1/uv,col);
    }
    for(let i=0;i<seg;i++){const a=k+i*2;this.I.push(a,a+2,a+3,a,a+3,a+1);}
    if(cap){
      const o=this.put(x,y1,z,0,1,0,.5,.5,col);
      for(let i=0;i<=seg;i++){const a=i/seg*PI*2;this.put(x+sin(a)*r1,y1,z+cos(a)*r1,0,1,0,.5+sin(a)*r1/uv,.5+cos(a)*r1/uv,col);}
      for(let i=0;i<seg;i++)this.I.push(o,o+1+i,o+2+i);
    }
  }
  pack(){
    if(!this.k)return null;
    const n=this.k,N=new Int8Array(n*4),C=new Uint16Array(n*4),one=toHalf(1);
    for(let i=0;i<n;i++){
      for(let q=0;q<3;q++){N[i*4+q]=round(clamp(this.N[i*3+q],-1,1)*127);C[i*4+q]=toHalf(max(0,this.C[i*3+q]));}
      C[i*4+3]=one;
    }
    const g={position:new Float32Array(this.P),normal:N,uv:new Float32Array(this.U),color:C,index:n<65536?new Uint16Array(this.I):new Uint32Array(this.I)};
    if(this.road)g.road=new Float32Array(this.R);
    return g;
  }
}

export const cell=(c,r,k)=>{const x=k%c,y=r-1-floor(k/c),e=.0012;return[x/c+e,y/r+e,(x+1)/c-e,(y+1)/r-e];};
export const mul=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
export const buffersOf=out=>{
  const list=[];
  for(const g of Object.values(out.geos))for(const a of Object.values(g))list.push(a.buffer);
  if(out.heights)list.push(out.heights.buffer);
  return list;
};
