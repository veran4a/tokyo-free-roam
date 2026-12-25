import {PI,sin,cos,abs,min,max,floor,round,pow,hypot,sign,clamp,lerp,mod,hash,RNG,atan2} from '../core/math.js';
import {S,DY,SW,CITY_J,CITY_EDGE,CITY_EXITS,isEX,isEZ,hwX,hwZ,ff,gg,fd,gd,blockType,kickerAt,signalOffset} from './layout.js';
import {GS,Geo,frame,L2G,WHITE,cell,mul} from './geo.js';
import {PROP} from './prop-types.js';

const srgb=v=>v<=.04045?v/12.92:pow((v+.055)/1.055,2.4);
const NC=['#ff2d6f','#ff5b2e','#ffd23e','#38f2ff','#4d8bff','#a45bff','#49ff9a','#ffffff','#ff3ad0'].map(h=>[1,3,5].map(k=>srgb(parseInt(h.slice(k,k+2),16)/255)));
export const CITY_GEOS=['road','line','decal','walk','conc','metal','glass','office','resi','tile','shop','sign','signh','bill','screen','glow','beacon','lit','water','grass','sig','metalD','concD','glowD'];
const ROAD_GEOS=['road','line','decal','walk','water','grass'];
let CH=null,B=null,BD=null,B0=null;
const withDetail=fn=>{const k=B;B=BD;fn();B=k;};
function prop(type,l,a,rot=0,y=.15){
  const p=L2G(l,a),dx=GS.F.s,dz=GS.F.c,wx=dx+fd(p[1])*dz,wz=dz+gd(p[0])*dx;
  CH.props.push(PROP[type],p[0]+ff(p[1]),y,p[1]+gg(p[0]),atan2(wx,wz)+rot);
}
function streetProps(i,j,ax,hw,A0,A1,ex,sak,r){
  const h=(q,k)=>hash(i*13+q,j*29+k,700+ax);
  for(const s of[1,-1]){
    for(let q=0;q<3;q++)if(h(q,s+3)<.6)prop('bin',s*(hw+3.6),lerp(A0+12,A1-12,h(q,s+9)),h(q,1)*6);
    if(h(5,s)<.5){const a=lerp(A0+16,A1-24,h(6,s));for(let q=0;q<4;q++)prop('planter',s*(hw+3.9),a+q*2.4);}
    if(h(8,s)<.7)prop('sign',s*(hw+(sak?2.2:.8)),lerp(A0+12,A1-12,h(9,s)),s>0?PI:0);
    if(h(11,s)<.3){const a=lerp(A0+20,A1-20,h(12,s));for(let q=0;q<3;q++)prop('crate',s*(hw+4.1),a+q*.8,h(q,13));}
  }
  if(!ex&&h(20,0)<.2&&!kickerAt(i,j,ax)){
    const s=h(21,0)<.5?1:-1,a=lerp(A0+30,A1-46,h(22,0)),l=s*(hw-1.3);
    for(let q=0;q<5;q++)prop('barrier',l,a+q*1.9,0,0);
    for(let q=0;q<4;q++){prop('cone',l+s*(-1.1+q*.36),a-3-q*1.5,0,0);prop('cone',l+s*(-1.1+q*.36),a+12+q*1.5,0,0);}
    prop('barricade',l-s*.2,a-1.6,PI/2,0);
  }
}
function solid(l0,l1,a0,a1,y0,y1){
  if(!GS.warp){
    const m=L2G((l0+l1)/2,(a0+a1)/2);
    CH.obb.push(m[0],m[1],abs(l1-l0)/2,abs(a1-a0)/2,GS.F.c,GS.F.s,y0+GS.F.oy,y1+GS.F.oy);
    return;
  }
  const p=L2G(l0,a0),q=L2G(l1,a1);
  CH.col.push({x0:min(p[0],q[0]),x1:max(p[0],q[0]),z0:min(p[1],q[1]),z1:max(p[1],q[1]),y0,y1});
}
function surf(l0,l1,a0,a1,spec){const p=L2G(l0,a0),q=L2G(l1,a1);CH.surf.push({x0:min(p[0],q[0]),x1:max(p[0],q[0]),z0:min(p[1],q[1]),z1:max(p[1],q[1]),F:{ox:GS.F.ox,oz:GS.F.oz,c:GS.F.c,s:GS.F.s},...spec});}
function instance(list,a,b,y,sc,rot){const p=L2G(a,b);list.push(p[0]+ff(p[1])-GS.OX,y,p[1]+gg(p[0])-GS.OZ,sc,rot);}

const POLE=[.16,.17,.19],DARK=[.07,.07,.085],WARM=[7,4.6,2.4],COOL=[3.4,4.4,5.4];
function lamp(...q){withDetail(()=>lampBody(...q));}
function lampBody(l,a,dir,y0=.15,h=8.6,arm=2.2){
  B.metal.cyl(l,a,y0,y0+.9,.17,.13,10,POLE,false);B.metal.cyl(l,a,y0+.9,y0+h,.1,.065,8,POLE,false);
  B.metal.beam([l,y0+h-.3,a],[l-dir*arm*.55,y0+h+.12,a],.08,POLE);B.metal.beam([l-dir*arm*.55,y0+h+.12,a],[l-dir*arm,y0+h+.16,a],.08,POLE);
  const x=l-dir*(arm+.35);B.metal.box(x-.48,y0+h+.08,a-.16,x+.48,y0+h+.22,a+.16,POLE);B0.glow.box(x-.42,y0+h+.035,a-.12,x+.42,y0+h+.079,a+.12,WARM);
  if(y0<1)solid(l-.12,l+.12,a-.12,a+.12,0,8);
}
function vending(...q){withDetail(()=>vendingBody(...q));}
function vendingBody(l,a,n,r){
  const c=r.p([[.75,.05,.06],[.06,.16,.6],[.85,.85,.85],[.04,.42,.3]]);
  const w=.5,d=.36;B.metal.box(l-(n[0]?d:w),.15,a-(n[1]?d:w),l+(n[0]?d:w),2,a+(n[1]?d:w),c);
  const o=.372;B.glow.face(n[0],n[1],l+n[0]*o,1.42,a+n[1]*o,.84,.86,[0,0,1,1],[1.5,1.6,1.75]);
  for(let j=0;j<3;j++)for(let i=0;i<7;i++){const t=(i-3)*.112;B.glow.face(n[0],n[1],l+n[0]*(o+.01)+n[1]*t,1.12+j*.27,a+n[1]*(o+.01)-n[0]*t,.066,.19,[0,0,1,1],mul(r.p(NC),.75));}
  B.glow.face(n[0],n[1],l+n[0]*o,.86,a+n[1]*o,.84,.05,[0,0,1,1],[.4,1.6,2.6]);
  solid(l-.45,l+.45,a-.45,a+.45,0,2);
}
function crosswalk(a0,hw,y=.014){for(let l=-hw+.6;l<hw-.5;l+=1)B.line.flat(l,l+.5,a0,a0+4.2,y,y,[.86,.86,.84]);}
function streetSeg(i,j,ax,r){
  const hw=ax?hwZ(j):hwX(i),h0=ax?hwX(i):hwZ(j),h1=ax?hwX(i+1):hwZ(j+1),ex=ax?isEZ(j):isEX(i);
  GS.F=frame(i*S,j*S,ax);B.road.hw=B.walk.hw=B.line.hw=B.decal.hw=hw;
  const A0=h0,A1=S-h1,st=(A1-A0)/14;
  for(let k=0;k<14;k++)B.road.flat(-hw,hw,A0+k*st,A0+(k+1)*st,0);
  const w0=ax?A0+SW:A0,w1=ax?A1-SW:A1,ws=(w1-w0)/14;
  for(const s of[1,-1]){for(let k=0;k<14;k++){const a=w0+k*ws,b=a+ws,l0=s>0?hw:-hw-SW,l1=l0+SW;B.walk.flat(l0,l1,a,b,.15,.15,WHITE,6);
      B.line.flat(s>0?hw+1.9:-hw-2.2,s>0?hw+2.2:-hw-1.9,a,b,.162,.162,[.62,.42,.06]);}
    const cs=(A1-A0)/14;for(let k=0;k<14;k++){const a=A0+k*cs,b=a+cs,l=s*hw,m=s*(hw+.18);
      if(s>0){B.conc.quad([l,0,b],[l,0,a],[l,.155,a],[l,.155,b],[0,0,1,.02],[.8,.8,.8]);B.conc.quad([l,.156,b],[l,.156,a],[m,.156,a],[m,.156,b],[0,0,1,.02],[.85,.85,.85]);}
      else{B.conc.quad([l,0,a],[l,0,b],[l,.155,b],[l,.155,a],[0,0,1,.02],[.8,.8,.8]);B.conc.quad([m,.156,b],[m,.156,a],[l,.156,a],[l,.156,b],[0,0,1,.02],[.85,.85,.85]);}}
    if(!ax)for(const e of[[A0,-1],[A1,1]]){const l0=s>0?hw:-hw-SW,l1=l0+SW;if(e[1]<0)B.conc.quad([l1,0,e[0]],[l0,0,e[0]],[l0,.155,e[0]],[l1,.155,e[0]],[0,0,.5,.02]);else B.conc.quad([l0,0,e[0]],[l1,0,e[0]],[l1,.155,e[0]],[l0,.155,e[0]],[0,0,.5,.02]);}
  }
  const W1=[.88,.88,.86],Y1=[.95,.58,.08],l0=A0+7,l1=A1-7;
  const solidL=(l,w,c)=>{const n=12,q=(l1-l0)/n;for(let k=0;k<n;k++)B.line.flat(l-w/2,l+w/2,l0+k*q,l0+(k+1)*q,.012,.012,c);};
  const dash=l=>{for(let a=l0+2;a<l1-5;a+=10)B.line.flat(l-.075,l+.075,a,a+5,.012,.012,W1);};
  solidL(hw-.35,.16,W1);solidL(-hw+.35,.16,W1);
  if(ex){solidL(2.7,.18,Y1);solidL(-2.7,.18,Y1);for(const s of[1,-1]){dash(s*7.2);dash(s*11.9);}}
  else{solidL(.14,.13,Y1);solidL(-.14,.13,Y1);if(hw>10){dash(4.1);dash(-4.1);dash(8);dash(-8);}else{dash(4.5);dash(-4.5);}}
  crosswalk(A0+1,hw);crosswalk(A1-5.2,hw);
  B.line.flat(-hw+.5,ex?-2.8:-.3,A0+6.1,A0+6.55,.012,.012,W1);B.line.flat(ex?2.8:.3,hw-.5,A1-6.55,A1-6.1,.012,.012,W1);
  const lanes=ex?[5,9.5,14.2]:hw>10?[2.1,6,9.8]:[2.3,6.6];
  for(const l of lanes)for(const s of[1,-1]){const a=s>0?A1-15:A0+15,k=hash(i*7+l*10,j,s+ax*3)<.24&&!ex&&hw<10?1:0,u=cell(2,2,k);
    if(s>0)B.decal.quad([l+1.1,.018,a-2.6],[l-1.1,.018,a-2.6],[l-1.1,.018,a+2.6],[l+1.1,.018,a+2.6],u);else B.decal.quad([-l-1.1,.018,a+2.6],[-l+1.1,.018,a+2.6],[-l+1.1,.018,a-2.6],[-l-1.1,.018,a-2.6],u);}
  {const u=cell(2,2,2),l=lanes[0];B.decal.quad([l+1,.018,62],[l-1,.018,62],[l-1,.018,66.5],[l+1,.018,66.5],u);B.decal.quad([-l-1,.018,118],[-l+1,.018,118],[-l+1,.018,113.5],[-l-1,.018,113.5],u);}
  for(let k=0;k<6;k++){const a=15+30*k;if(a<A0+3||a>A1-3)continue;for(const s of[1,-1])lamp(s*(hw+.8),a,s);}
  const sak=!ex&&hw>10&&(hash(ax?j:i,ax,77)<.62||(!ax&&i===2));
  if(sak){for(let a=10;a<S;a+=10){if(a<A0+4||a>A1-4)continue;for(const s of[1,-1]){const l=s*(hw+1.05);instance(CH.trees[r.i(3)],l,a,.12,r.r(.9,1.25),r()*6.3);solid(l-.2,l+.2,a-.2,a+.2,0,6);B.walk.flat(l-.6,l+.6,a-.6,a+.6,.158,.158,[.22,.15,.1],6);}}
    CH.sak+=1;const u=cell(2,2,3);for(let a=A0+10;a<A1-10;a+=14)for(const s of[1,-1]){const q=r.r(2,3.6),l=s*(hw-2.6)+r.r(-1,1),b=a+r.r(-4,4);B.decal.quad([l+q,.02,b-q*1.6],[l-q,.02,b-q*1.6],[l-q,.02,b+q*1.6],[l+q,.02,b+q*1.6],u);}}
  else if(!ex){for(const s of[1,-1])for(let a=A0+9;a+4<A1-10;a+=4)if(hash(i*31+a,j*17+s,ax+610)<.9)prop('rail',s*(hw+.32),a+2,0);}
  if(hw===9)withDetail(()=>{const l=hw+1.7;for(let a=30;a<S-20;a+=30){B.conc.cyl(l,a,.15,11.2,.19,.13,10,[.62,.62,.6],true);B.metal.box(l-.95,10.1,a-.06,l+.95,10.22,a+.06,POLE);B.metal.box(l-.8,9.1,a-.06,l+.8,9.22,a+.06,POLE);if(hash(i,j,a)<.55)B.metal.cyl(l+.5,a,7.6,8.7,.3,.3,12,[.45,.46,.47],true);solid(l-.2,l+.2,a-.2,a+.2,0,11);
      const nx=a+30<S-20?a+30:S+30;for(const [o,y] of[[-.85,10.3],[0,10.3],[.85,10.3],[-.6,9.3],[.6,9.3]]){let p=null;for(let k=0;k<=7;k++){const t=k/7,q=[l+o,y-(nx-a>40?1.5:.7)*4*t*(1-t),lerp(a,nx,t)];if(p)B.metal.beam(p,q,.035,[.02,.02,.025]);p=q;}}}});
  streetProps(i,j,ax,hw,A0,A1,ex,sak,r);
  for(const s of[1,-1])for(let k=0;k<3;k++)if(hash(i*3+k,j*3+s,40+ax)<.55){const a=r.r(A0+14,A1-14);vending(s*(hw+SW-.5),a,[-s,0],r);if(r()<.5)vending(s*(hw+SW-.5),a+1.15,[-s,0],r);}
  {const kk=kickerAt(i,j,ax);if(kk){const mega=kk.mega,s=kk.side;const keep=GS.F;if(s<0)GS.F=frame(...L2G(0,S),(GS.F.r+2)%4);kicker(hw>10?6:4.6,mega?72:84,mega?8:5.4,mega?25:12,mega?4.3:1.75);GS.F=keep;}}
}
function kicker(l,a,w,len,H){
  const h=t=>H*pow(clamp(t,0,1),1.45),n=18,x0=l-w/2,x1=l+w/2;
  B.metal.hw=0;
  for(let k=0;k<n;k++){const t0=k/n,t1=(k+1)/n,a0=a+t0*len,a1=a+t1*len;
    B.metal.quad([x0,h(t0),a0],[x0,h(t1),a1],[x1,h(t1),a1],[x1,h(t0),a0],[0,0,1,1],k%2?[.13,.13,.15]:[.17,.17,.2]);
    for(const s of[0,1]){const q=s?x1:x0;if(s)B.metal.quad([q,0,a1],[q,0,a0],[q,h(t0),a0],[q,h(t1),a1],[0,0,1,1],[.9,.28,.02]);else B.metal.quad([q,0,a0],[q,0,a1],[q,h(t1),a1],[q,h(t0),a0],[0,0,1,1],[.9,.28,.02]);
      B.glow.beam([q,h(t0)+.05,a0],[q,h(t1)+.05,a1],.09,[5,1.1,.2]);solid(q-.08,q+.08,a0,a1,0,h((t0+t1)/2)*.72);}}
  for(let q=0;q<4;q++){const t=.2+q*.19,y=k=>h(k)+.03,c=(x,k)=>[x,y(k),a+k*len],d=.05,e=1.1/len*1.8;
    for(const s of[-1,1])B.glow.quad(c(l,t+e),c(l+s*w*.32,t),c(l+s*w*.32,t+d),c(l,t+e+d),[0,0,1,1],[4,2.4,.25]),B.glow.quad(c(l,t+e+d),c(l+s*w*.32,t+d),c(l+s*w*.32,t),c(l,t+e),[0,0,1,1],[4,2.4,.25]);}
  B.metal.quad([x0,0,a+len],[x1,0,a+len],[x1,H,a+len],[x0,H,a+len],[0,0,1,1],[.9,.28,.02]);
  for(let q=0;q<5;q++)B.glow.face(0,1,l+(q-2)*w*.19,H*.5,a+len+.02,.07,H*.62,[0,0,1,1],[2.2,.5,.06]);
  solid(x0,x1,a+len-.15,a+len,0,H*.55);
  surf(x0,x1,a,a+len,{t:'k',a,len,H});
}
function crossing(i,j){
  const wx=hwX(i),wz=hwZ(j);GS.F=frame(i*S,j*S,0);B.road.hw=wx;B.line.hw=wx;
  for(let p=0;p<4;p++)for(let q=0;q<4;q++)B.road.flat(-wx+p*wx/2,-wx+(p+1)*wx/2,-wz+q*wz/2,-wz+(q+1)*wz/2,0);
  if(wx===12&&wz===12)for(const s of[1,-1]){const d=[SQ,SQ*s],n=[-SQ*s,SQ];for(let k=-13;k<13;k++){const c=[n[0]*(k+.5),n[1]*(k+.5)],P=(u,v)=>[c[0]+d[0]*0+n[0]*u+d[0]*v,.013,c[1]+n[1]*u+d[1]*v];const a=P(-.25,-2),b=P(-.25,2),e=P(.25,2),f=P(.25,-2);if(s>0)B.line.quad(a,f,e,b,[0,0,1,1],[.86,.86,.84]);else B.line.quad(a,b,e,f,[0,0,1,1],[.86,.86,.84]);B.line.quad(a,s>0?b:f,e,s>0?f:b,[0,0,1,1],[.86,.86,.84]);}}
  const so=signalOffset(i,j)/36;
  for(const sx of[1,-1])for(const sz of[1,-1]){const x=sx*(wx+.7),z=sz*(wz+.7);
    B.metal.cyl(x,z,.15,6.4,.11,.08,8,[.5,.5,.48],false);solid(x-.12,x+.12,z-.12,z+.12,0,6);
    const L=wx>15?6:4.4,tx=x-sx*L;B.metal.beam([x,6,z],[tx,6.15,z],.09,[.5,.5,.48]);
    const g=sx*sz>0;const col=(q,ax)=>[q,ax,so];
    if(g){const n=-sz;B.metal.box(tx-.72,5.78,z-.1,tx+.72,6.26,z+.1,DARK);for(let q=0;q<3;q++)B.sig.face(0,n,tx+(q-1)*.44*n,6.02,z+n*.115,.3,.3,[0,0,1,1],col(q,0));}
    else{const tz=z-sz*L;B.metal.beam([x,5.6,z],[x,5.75,tz],.09,[.5,.5,.48]);const n=-sx;B.metal.box(x-.1,5.4,tz-.72,x+.1,5.88,tz+.72,DARK);for(let q=0;q<3;q++)B.sig.face(n,0,x+n*.115,5.64,tz-(q-1)*.44*n,.3,.3,[0,0,1,1],col(q,1));}}
}
const SQ=Math.SQRT1_2;
function barrier(l,a0,a1,y0,y1,side){
  const c=[.92,.92,.95],w=.34,x0=min(l,l+side*w),x1=max(l,l+side*w),h=.95;
  B.conc.quad([x0,y0-.02,a0],[x0,y1-.02,a1],[x0,y1+h,a1],[x0,y0+h,a0],[a0/10,0,a1/10,.1],c);
  B.conc.quad([x1,y1-.02,a1],[x1,y0-.02,a0],[x1,y0+h,a0],[x1,y1+h,a1],[a1/10,0,a0/10,.1],c);
  B.conc.quad([x0,y0+h,a0],[x0,y1+h,a1],[x1,y1+h,a1],[x1,y0+h,a0],[0,0,.05,1],c);
  BD.metal.beam([l+side*w*.5,y0+h+.28,a0],[l+side*w*.5,y1+h+.28,a1],.1,[.5,.52,.55]);BD.metal.beam([l+side*w*.5,y0+h,a0+.05],[l+side*w*.5,y0+h+.28,a0+.05],.08,[.5,.52,.55]);
  B.glow.beam([l-side*.012,y0+.62,a0],[l-side*.012,y1+.62,a1],.035,side>0?[.5,2.6,4.2]:[3.8,.5,1.6]);
}
function deck(i,j,ax,r){
  GS.F=frame(i*S,j*S,ax);B.road.hw=B.line.hw=B.decal.hw=9.6;
  const cx0=ax?isEX(i):isEZ(j),cx1=ax?isEX(i+1):isEZ(j+1),rampSeg=ax?mod(i,4)===2:mod(j,4)===0;
  const a0=ax&&cx0?9:0,a1=ax&&cx1?S-9:S,n=round((a1-a0)/9),st=(a1-a0)/n;
  for(let k=0;k<n;k++){const p=a0+k*st,q=p+st;B.road.flat(-9,9,p,q,DY);
    B.conc.quad([-9.34,DY-1.5,p],[9.34,DY-1.5,p],[9.34,DY-1.5,q],[-9.34,DY-1.5,q],[0,p/10,1.8,q/10],[.8,.8,.82]);
    for(const s of[1,-1]){const l=s*9.34;if(s>0)B.conc.quad([l,DY-1.5,q],[l,DY-1.5,p],[l,DY,p],[l,DY,q],[q/10,0,p/10,.16]);else B.conc.quad([l,DY-1.5,p],[l,DY-1.5,q],[l,DY,q],[l,DY,p],[p/10,0,q/10,.16]);}
    for(const l of[-6.4,-2.2,2.2,6.4])B.metal.box(l-.22,DY-2.5,p,l+.22,DY-1.5,q,[.2,.26,.3]);}
  for(let k=0;k<36;k++){const p=k*5,q=p+5,m=p+2.5;
    if((cx0&&m<9)||(cx1&&m>S-9))continue;
    for(const s of[1,-1]){if(rampSeg&&((s>0&&m>130&&m<163)||(s<0&&m<S-130&&m>S-163)))continue;
      const pp=cx0&&p<9?9:p,qq=cx1&&q>S-9?S-9:q;barrier(s*9,pp,qq,DY,DY,s);solid(min(s*9,s*9.34),max(s*9,s*9.34),pp,qq,DY-1.4,DY+1.25);}}
  const W1=[.88,.88,.86],Y1=[.95,.58,.08];
  const lx0=cx0?10:0,lx1=cx1?S-10:S;
  for(let a=lx0;a<lx1-.1;a+=10){const b=min(a+10,lx1);for(const l of[-.16,.16])B.line.flat(l-.07,l+.07,a,b,DY+.012,DY+.012,Y1);for(const s of[1,-1]){if(!(rampSeg&&((s>0&&a>=130&&a<160)||(s<0&&a<50&&a>=20))))B.line.flat(s*8.3-.08,s*8.3+.08,a,b,DY+.012,DY+.012,W1);if(a+5<lx1)B.line.flat(s*4.2-.075,s*4.2+.075,a,a+5,DY+.012,DY+.012,W1);}}
  for(const s of[1,-1])for(const l of[2.1,6.3]){const a=s>0?70:110;if(s>0)B.decal.quad([l+1,DY+.018,a-2.6],[l-1,DY+.018,a-2.6],[l-1,DY+.018,a+2.6],[l+1,DY+.018,a+2.6],cell(2,2,0));else B.decal.quad([-l-1,DY+.018,a+2.6],[-l+1,DY+.018,a+2.6],[-l+1,DY+.018,a-2.6],[-l-1,DY+.018,a-2.6],cell(2,2,0));}
  const hh=ax?hwX(i):hwZ(j),h1=ax?hwX(i+1):hwZ(j+1);
  for(let k=0;k<6;k++){const a=15+30*k;if(a<hh+2.5||a>S-h1-2.5)continue;
    B.conc.box(-1.25,0,a-1.1,1.25,DY-3.9,a+1.1,[.86,.86,.88],10,false);B.conc.box(-1.4,0,a-1.25,1.4,.7,a+1.25,[.7,.7,.72],10,false);
    B.conc.quad([-1.25,DY-3.9,a+1.1],[1.25,DY-3.9,a+1.1],[8,DY-2.5,a+1.1],[-8,DY-2.5,a+1.1],[0,0,1,.2]);B.conc.quad([1.25,DY-3.9,a-1.1],[-1.25,DY-3.9,a-1.1],[-8,DY-2.5,a-1.1],[8,DY-2.5,a-1.1],[0,0,1,.2]);
    B.conc.quad([1.25,DY-3.9,a+1.1],[1.25,DY-3.9,a-1.1],[8,DY-2.5,a-1.1],[8,DY-2.5,a+1.1],[0,0,.3,.5]);B.conc.quad([-1.25,DY-3.9,a-1.1],[-1.25,DY-3.9,a+1.1],[-8,DY-2.5,a+1.1],[-8,DY-2.5,a-1.1],[0,0,.3,.5]);
    solid(-1.4,1.4,a-1.25,a+1.25,0,DY-2.5);
    for(const s of[-1,1]){B.glow.face(0,s,0,1.6,a+s*1.12,2.1,.16,[0,0,1,1],[4,2.2,.1]);B.glow.face(0,s,0,2,a+s*1.12,2.1,.16,[0,0,1,1],[4,2.2,.1]);}
    for(const s of[1,-1]){B.glow.box(s*4.3-.09,DY-1.62,a+7,s*4.3+.09,DY-1.52,a+13,COOL);
      const own=rampSeg&&((s>0&&a>=130)||(s<0&&a<=S-130));if(!own){lamp(s*9.5,a,s,DY-.3,8,2);}}}
  const gA=95;if(hash(i,j,60+ax)<.7){for(const s of[1,-1])B.metal.cyl(s*9.65,gA,DY-1.4,DY+7.4,.17,.15,10,[.45,.47,.5],true);for(const y of[6.1,7.2])B.metal.beam([-9.65,DY+y,gA],[9.65,DY+y,gA],.16,[.45,.47,.5]);for(let k=-6;k<6;k++)B.metal.beam([k*1.6,DY+6.1,gA],[(k+1)*1.6,DY+7.2,gA],.08,[.45,.47,.5]);
    const m=floor(hash(i,j,61)*8);for(const [q,l,n] of[[0,2.3,-1],[1,6.6,-1],[2,-2.3,1],[3,-6.6,1]]){B.metal.box(l-2.1,DY+5.2,gA+n*.22-.05,l+2.1,DY+7.5,gA+n*.22+.05,DARK);B.signh.face(0,n,l,DY+6.35,gA+n*.29,4.1,1.35,cell(4,16,56+(m+q)%8),[1.15,1.15,1.15]);B.glow.beam([l-1.9,DY+5.5,gA+n*.5],[l+1.9,DY+5.5,gA+n*.5],.06,[3,3.2,3.4]);}}
  if(rampSeg){GS.F=frame(i*S,j*S,ax);onramp(r);const o=L2G(0,S);GS.F=frame(o[0],o[1],ax+2);onramp(r);}
}
function onramp(r){
  const A=35,Bq=130,E=165,L0=9.34,L1=16.4;const h=a=>{const t=clamp((a-A)/(Bq-A),0,1);return DY*t*t*(3-2*t);};
  B.road.hw=B.line.hw=17;
  for(let a=A;a<E;a+=2.5){const b=a+2.5,p=h(a)+.012,q=h(b)+.012;B.road.flat(a>=Bq?9:L0,L1,a,b,min(p,DY),min(q,DY));}
  for(let a=A;a<E;a+=5){const b=a+5,p=h(a),q=h(b),m=(p+q)/2;
    barrier(L1,a,b,p,q,1);solid(L1,L1+.34,a,b,0,m+1.1);
    B.conc.quad([L1+.34,0,b],[L1+.34,0,a],[L1+.34,p,a],[L1+.34,q,b],[b/10,0,a/10,p/10],[.85,.85,.88]);
    if(b<=Bq){B.conc.quad([L0-.3,0,a],[L0-.3,0,b],[L0-.3,q+.9,b],[L0-.3,p+.9,a],[a/10,0,b/10,p/10],[.85,.85,.88]);B.conc.quad([L0,q,b],[L0,p,a],[L0,p+.9,a],[L0,q+.9,b],[b/10,0,a/10,.1],[.85,.85,.88]);B.conc.quad([L0-.3,p+.9,a],[L0-.3,q+.9,b],[L0,q+.9,b],[L0,p+.9,a],[0,0,1,1]);solid(L0-.3,L0,a,b,0,min(m+.9,DY+.9));}
    B.line.flat(L1-.5,L1-.36,a,b,p+.026,q+.026,[.88,.88,.86]);if(b<=Bq)B.line.flat(L0+.4,L0+.54,a,b,p+.026,q+.026,[.88,.88,.86]);
    if(a%10===5&&b<=Bq)for(const s of[-1,1]){const c=(L0+L1)/2,y=x=>h(x)+.03;B.line.quad([c,y(a+1.5),a+1.5],[c+s*2,y(a),a],[c+s*2,y(a+.9),a+.9],[c,y(a+2.4),a+2.4],[0,0,1,1],[.5,.75,.95]);B.line.quad([c,y(a+2.4),a+2.4],[c+s*2,y(a+.9),a+.9],[c+s*2,y(a),a],[c,y(a+1.5),a+1.5],[0,0,1,1],[.5,.75,.95]);}}
  B.conc.quad([9.34,0,E+.3],[L1+.34,0,E+.3],[L1+.34,DY+1.05,E+.3],[9.34,DY+1.05,E+.3],[0,0,.7,1]);B.conc.quad([L1+.34,DY-.1,E],[9,DY-.1,E],[9,DY+1.05,E],[L1+.34,DY+1.05,E],[0,0,.7,.1]);B.conc.quad([9,DY+1.05,E+.3],[L1+.34,DY+1.05,E+.3],[L1+.34,DY+1.05,E],[9,DY+1.05,E],[0,0,.7,.1]);
  solid(9,L1+.34,E,E+.4,0,DY+1.05);
  for(let q=0;q<6;q++)B.glow.face(0,-1,9.8+q*1.25,DY+.55,E-.03,.7,.5,[0,0,1,1],q%2?[4,2.4,.1]:[.05,.05,.05]);
  solid(L0-.5,L0+.1,A-.6,A,0,1);B.glow.box(L0-.35,0,A-.5,L0+.05,1,A-.1,[4,1.6,.1]);
  for(const a of[45,60,75])B.glow.box(L1+.1,h(a)+1.3,a-.12,L1+.22,h(a)+1.5,a+.12,[4,1.2,.1]);
  const hs=hash(CH.i,CH.j,200+GS.F.r);B.metal.cyl(L1+1.05,A-5,.15,6.8,.12,.1,8,[.45,.47,.5],true);B.metal.beam([L1+1.05,6.3,A-5],[L1-4.8,6.3,A-5],.14,[.45,.47,.5]);
  B.metal.box(L1-5,4.8,A-5.05,L1-.4,6.9,A-4.95,DARK);B.signh.face(0,-1,L1-2.7,5.85,A-5.1,4.3,1.4,cell(4,16,56+floor(hs*8)),[1.3,1.3,1.3]);
  surf(L0-.1,L1+.3,A,Bq,{t:'r',a:A,len:Bq-A,H:DY});surf(8.9,L1+.3,Bq,E,{t:'c',h:DY});
}

const BSTY={glass:1,office:1,resi:1,tile:1};
function wall(b,pts,y0,y1,r,tint=WHITE,top=1,fh=3.6,cw=3.2){
  const n=pts.length,vf=max(1,round((y1-y0)/fh))/8,ov=r.i(40)/8,ou=r.i(64)/8;let per=0;const cx=pts.reduce((s,p)=>s+p[0],0)/n,cz=pts.reduce((s,p)=>s+p[1],0)/n,many=n>8;
  let tot=0;if(many){for(let k=0;k<n;k++){const p=pts[k],q=pts[(k+1)%n];tot+=hypot(q[0]-p[0],q[1]-p[1]);}}
  const sc=many?round(tot/cw)/tot/8:0,G=B[b],up=p=>[cx+(p[0]-cx)*top,y1,cz+(p[1]-cz)*top];
  for(let k=0;k<n;k++){const p=pts[k],q=pts[(k+1)%n],l=hypot(q[0]-p[0],q[1]-p[1]);const du=many?l*sc:max(1,round(l/cw))/8;
    G.quad([p[0],y0,p[1]],[q[0],y0,q[1]],up(q),up(p),[ou+per,ov,ou+per+du,ov+vf],tint);per+=du;}
  const C=B.conc,o=C.put(cx,y1,cz,0,1,0,cx/10,cz/10,[.5,.5,.52]);for(let k=0;k<n;k++){const u=up(pts[k]);C.put(u[0],y1,u[2],0,1,0,u[0]/10,u[2]/10,[.5,.5,.52]);}
  for(let k=0;k<n;k++)C.I.push(o,o+1+k,o+1+(k+1)%n);
}
const rect=(x0,x1,z0,z1,c=0)=>c?[[x0+c,z1],[x1-c,z1],[x1,z1-c],[x1,z0+c],[x1-c,z0],[x0+c,z0],[x0,z0+c],[x0,z1-c]]:[[x0,z1],[x1,z1],[x1,z0],[x0,z0]];
const superE=(cx,cz,a,b,e,n=40)=>Array.from({length:n},(_,k)=>{const t=-k/n*PI*2+PI*.75,c=cos(t),s=sin(t);return[cx+a*sign(c)*pow(abs(c),e),cz+b*sign(s)*pow(abs(s),e)];});
function roof(...q){withDetail(()=>roofBody(...q));}
function roofBody(x0,x1,z0,z1,y,r,big){
  const C=B.conc,m=B.metal,w=x1-x0,d=z1-z0,c=[.72,.72,.74];
  for(const [a,b,e,f] of[[x0,x1,z1-.25,z1],[x0,x1,z0,z0+.25],[x0,x0+.25,z0+.25,z1-.25],[x1-.25,x1,z0+.25,z1-.25]])C.box(a,y,e,b,y+1.05,f,c,10,false);
  const sx=lerp(x0+3,x1-3,r()),sz=z0+d*.32;C.box(sx-2,y,sz-1.7,sx+2,y+3,sz+1.7,[.65,.64,.62],10,false);m.box(sx-.45,y,sz+1.7,sx+.45,y+2.1,sz+1.76,[.3,.32,.35]);B.glow.box(sx-.25,y+2.35,sz+1.71,sx+.25,y+2.45,sz+1.82,[3,2.4,1.5]);
  const n=big?14:4+r.i(5);for(let k=0;k<n;k++){const ax=lerp(x0+1.6,x1-2.4,r()),az=lerp(z0+1.6,z1-2.4,r());if(abs(ax-sx)<3.2&&abs(az-sz)<3)continue;const q=r.r(.7,1.2);m.box(ax-q,y+.2,az-.55,ax+q,y+1.5,az+.55,[.62,.63,.62]);m.cyl(ax,az,y+1.5,y+1.62,.42,.42,14,[.1,.1,.11]);for(const o of[-q+.1,q-.18])m.box(ax+o,y,az-.4,ax+o+.08,y+.2,az+.4,DARK);}
  if(r()<.6){const tx=lerp(x0+2.6,x1-2.6,r()),tz=z0+d*.72;for(const a of[-1,1])for(const b of[-1,1])m.beam([tx+a*.9,y,tz+b*.9],[tx+a*.9,y+2.2,tz+b*.9],.12,[.4,.42,.44]);m.cyl(tx,tz,y+2.2,y+4.4,1.35,1.35,20,[.72,.75,.78]);m.cyl(tx,tz,y+4.4,y+4.8,1.35,.3,20,[.72,.75,.78]);}
  if(r()<.55){const ax=x0+w*.2,az=z0+d*.2,h=r.r(4,8);m.beam([ax,y,az],[ax,y+h,az],.09,[.6,.6,.62]);for(let k=0;k<5;k++)m.beam([ax-.8+k*.08,y+h-.4-k*.35,az],[ax+.8-k*.08,y+h-.4-k*.35,az],.04,[.6,.6,.62]);B.beacon.box(ax-.12,y+h,az-.12,ax+.12,y+h+.25,az+.12,[6,.15,.1]);}
  for(let k=0;k<3;k++){const ax=lerp(x0+1,x1-1,r());m.beam([ax,y+.25,z0+.6],[ax,y+.25,z1-.6],.13,[.45,.46,.48]);}
}
function dress(r,x0,x1,zf,h,nl){
  const w=x1-x0,n=max(1,round(w/11)),sw=w/n,cx=(x0+x1)/2;
  for(let k=0;k<n;k++){const b=r.r(.85,1.2);B.shop.face(0,1,x0+sw*(k+.5),2.32,zf+.07,sw-.35,4.3,cell(2,4,r.i(8)),[b,b,b]);BD.metal.box(x0+sw*k-.02,.15,zf,x0+sw*k+.16,4.6,zf+.16,DARK);}
  BD.metal.box(x0+.05,4.5,zf,x1-.05,4.72,zf+1.15,[.12,.12,.14]);const nc=r.p(NC);B.glow.box(x0+.1,4.56,zf+1.15,x1-.1,4.64,zf+1.19,mul(nc,3.2));
  for(let q=x0+1.2;q<x1-.6;q+=2.4)BD.glow.box(q-.12,4.47,zf+.5,q+.12,4.5,zf+.74,[5,4,2.6]);
  if(h<9)return;
  if(r()<.4+nl*.5){const sW=min(w*.86,r.r(5.5,9)),sH=sW/4;BD.metal.box(cx-sW/2-.08,4.95,zf,cx+sW/2+.08,5.1+sH+.05,zf+.3,DARK);B.signh.face(0,1,cx,5.02+sH/2+.03,zf+.315,sW,sH,cell(4,16,r.i(56)),mul(WHITE,r.r(1.3,2.2)));}
  for(const s of[0,1])if(r()<nl*.95){const sw2=r.r(1.15,1.9),sh=sw2*4,x=s?x1-.45:x0+.45;let y=7.6+r()*2;const stack=1+r.i(3);
    for(let q=0;q<stack&&y+sh<h-.5;q++){const z0=zf+.35,z1=z0+sw2,u=cell(16,4,r.i(64)),b=mul(WHITE,r.r(1.35,2.3));BD.metal.box(x-.14,y-.06,z0-.06,x+.14,y+sh+.06,z1+.06,DARK);
      B.sign.face(1,0,x+.15,y+sh/2,(z0+z1)/2,sw2,sh,u,b);B.sign.face(-1,0,x-.15,y+sh/2,(z0+z1)/2,sw2,sh,u,b);BD.metal.box(x-.05,y+sh*.2,zf,x+.05,y+sh*.2+.1,z0,POLE);BD.metal.box(x-.05,y+sh*.8,zf,x+.05,y+sh*.8+.1,z0,POLE);y+=sh+.35;}}
  if(h>16&&r()<nl*.75){const kind=r();if(kind<.5&&w>10){const W=min(w*.82,15),H=W/2,y=min(h-H-1,r.r(9,14));if(y>8){BD.metal.box(cx-W/2-.25,y-.25,zf,cx+W/2+.25,y+H+.25,zf+.45,DARK);const sd=r(),br=r.r(1.2,1.7);B.screen.face(0,1,cx,y+H/2,zf+.47,W,H,[0,0,1,1],[sd,br,0]);}}
    else for(let q=0;q<3;q++){const sw2=min(2.1,w*.17),sh=sw2*4,x=cx+(q-1)*sw2*1.25,y=9+r()*2;if(y+sh>h-1)break;BD.metal.box(x-sw2/2-.05,y-.05,zf,x+sw2/2+.05,y+sh+.05,zf+.2,DARK);B.sign.face(0,1,x,y+sh/2,zf+.215,sw2,sh,cell(16,4,r.i(64)),mul(WHITE,r.r(1.2,2)));}}
  if(r()<nl*.55){const c=mul(r.p(NC),r.r(1.6,3));for(const x of[x0+.05,x1-.05])B.glow.box(x-.05,5.2,zf+.02,x+.05,h-.3,zf+.1,c);B.glow.box(x0,h-.35,zf+.02,x1,h-.25,zf+.1,c);}
}
function midrise(r,x0,x1,z0,z1,h,nl){
  const st=r.p(nl>.5?['tile','office','tile','resi','glass','office']:['resi','resi','tile','office']),t=r.r(.75,1.2),tint=[t*r.r(.9,1.1),t,t*r.r(.9,1.1)];
  B.conc.box(x0,.1,z0,x1,4.9,z1,[.62,.61,.6],10,false);
  h=4.9+max(1,round((h-4.9)/3.6))*3.6;
  let hb=h;const step=h>26&&r()<.45;if(step)hb=4.9+max(1,round((h-4.9)*.68/3.6))*3.6;
  wall(st,rect(x0,x1,z0,z1),4.9,hb,r,tint);
  if(step){wall(st,rect(x0+1.2,x1-1.2,z0+1,z1-4),hb,h,r,tint);B.conc.box(x0,hb,z1-.2,x1,hb+1,z1,[.7,.7,.72],10,false);roof(x0+1.2,x1-1.2,z0+1,z1-4,h,r);}else roof(x0,x1,z0,z1,h,r);
  if(st==='resi')withDetail(()=>{for(let y=4.9;y<hb-1;y+=3.6){B.conc.box(x0+.3,y-.14,z1,x1-.3,y+.04,z1+1.25,[.86,.84,.8]);B.metal.box(x0+.3,y+.98,z1+1.18,x1-.3,y+1.06,z1+1.25,[.5,.5,.5]);B.conc.box(x0+.3,y+.12,z1+1.2,x1-.3,y+.9,z1+1.23,[.55,.6,.64]);for(let q=x0+.3;q<x1;q+=6.4)B.conc.box(q-.05,y,z1,q+.05,y+3.4,z1+1.2,[.8,.78,.75]);}});
  else if(st==='office'||st==='glass'){for(let q=x0;q<=x1+.01;q+=(x1-x0)/max(1,round((x1-x0)/3.2)))BD.metal.box(q-.07,4.9,z1,q+.07,hb,z1+(st==='glass'?.3:.22),[.42,.44,.47]);}
  dress(r,x0,x1,z1,hb,nl);solid(x0,x1,z0,z1,0,h);
  if(nl>.4&&r()<.4&&x1-x0>10){const w=(x1-x0)*.86,H=w/2,y=h+1.8,cx=(x0+x1)/2,z=z1-1.2-(step?4:0);B.metal.box(cx-w/2-.2,y-.2,z-.35,cx+w/2+.2,y+H+.2,z,DARK);for(let q=0;q<5;q++){const x=cx+(q-2)*w*.23;B.metal.beam([x,h,z-.2],[x,y+H,z-.2],.16,POLE);B.metal.beam([x,h,z-2.8],[x,y+H*.75,z-.3],.12,POLE);}
    if(r()<.45)B.screen.face(0,1,cx,y+H/2,z+.02,w,H,[0,0,1,1],[r(),r.r(1.2,1.7),0]);else{const b=r.r(1,1.5);B.bill.face(0,1,cx,y+H/2,z+.02,w,H,cell(4,4,r.i(16)),[b,b,b]);}for(let q=0;q<4;q++)B.glow.box(cx+(q-1.5)*w*.24-.2,y-.5,z+.9,cx+(q-1.5)*w*.24+.2,y-.4,z+1.1,[4,4,3.6]);}
  return hb;
}
function tower(r,x0,x1,z0,z1,h){
  const cx=(x0+x1)/2,cz=(z0+z1)/2,ph=4.9+3.6*(2+r.i(3));
  B.conc.box(x0,.1,z0,x1,4.9,z1,[.7,.7,.72],10,false);wall('glass',rect(x0,x1,z0,z1),4.9,ph,r,[1.3,1.3,1.35]);
  const G0=GS.F;for(let k=0;k<4;k++){const hx=(x1-x0)/2,hz=(z1-z0)/2;GS.F=G0;const o=L2G(cx,cz);GS.F=frame(o[0],o[1],(G0.r+k)%4);const w=k%2?hz:hx,d=k%2?hx:hz;dress(r,-w+.3,w-.3,d,ph,.3);}GS.F=G0;
  const m=r.r(3.5,6.5);let a=(x1-x0)/2-m,b=(z1-z0)/2-m;const sh=r.i(5),st=r()<.72?'glass':'office',t=r.r(.8,1.5),tint=[t*r.r(.8,1.05),t*r.r(.92,1.05),t*r.r(1,1.25)];
  const plan=(a,b)=>sh===0?rect(cx-a,cx+a,cz-b,cz+b):sh===1?rect(cx-a,cx+a,cz-b,cz+b,min(a,b)*.3):sh===2?superE(cx,cz,a,b,.5):sh===3?superE(cx,cz,a,b,1):rect(cx-a,cx+a,cz-b,cz+b,min(a,b)*.12);
  h=ph+round((h-ph)/3.6)*3.6;const tiers=sh===3?1:1+r.i(3);let y=ph,nc=r.p(NC),cr=mul(nc,r.r(1.4,2.8));
  for(let k=0;k<tiers;k++){const y1=k===tiers-1?h:ph+round((h-ph)*(k+1)/tiers*r.r(.85,1.05)/3.6)*3.6;const tp=k===tiers-1&&r()<.35?r.r(.72,.92):1;const pl=plan(a,b);wall(st,pl,y,y1,r,tint,tp);
    if(sh===0&&tp===1){const nx=round(2*a/3.2),nz=round(2*b/3.2),fc=[.5,.53,.57];for(let q=0;q<=nx;q++){const x=cx-a+q*2*a/nx;BD.metal.box(x-.09,y,cz+b,x+.09,y1,cz+b+.42,fc,10,false);BD.metal.box(x-.09,y,cz-b-.42,x+.09,y1,cz-b,fc,10,false);}for(let q=0;q<=nz;q++){const z=cz-b+q*2*b/nz;BD.metal.box(cx+a,y,z-.09,cx+a+.42,y1,z+.09,fc,10,false);BD.metal.box(cx-a-.42,y,z-.09,cx-a,y1,z+.09,fc,10,false);}}
    else for(let yy=y+18;yy<y1-3;yy+=18*max(1,round((y1-y)/90))){const s=lerp(1,tp,(yy-y)/(y1-y));for(let q=0;q<pl.length;q++){const p=pl[q],n=pl[(q+1)%pl.length],o=p=>[cx+(p[0]-cx)*s*1.008,yy,cz+(p[1]-cz)*s*1.008];B.metal.beam(o(p),o(n),.5,[.4,.42,.46],.7);}}
    const e=1.012*tp;for(let q=0;q<pl.length;q++){const p=pl[q],n=pl[(q+1)%pl.length];B.glow.beam([cx+(p[0]-cx)*e,y1+.1,cz+(p[1]-cz)*e],[cx+(n[0]-cx)*e,y1+.1,cz+(n[1]-cz)*e],.35,cr);}
    y=y1;if(k<tiers-1){a*=r.r(.72,.88);b*=r.r(.72,.88);}else{a*=tp;b*=tp;}}
  const ra=a*.62,rb=b*.62;roof(cx-ra,cx+ra,cz-rb,cz+rb,h,r,true);
  if(r()<.5){const H=r.r(14,34);for(let q=0;q<4;q++){const t=(o,w)=>[cx+[1,1,-1,-1][q]*w,o,cz+[1,-1,-1,1][q]*w];B.metal.beam(t(h,1.3),t(h+H*.6,.35),.16,[.7,.7,.72]);}for(let k=0;k<8;k++){const y=h+H*.6*k/8,w=lerp(1.3,.35,k/8);for(let q=0;q<4;q++){const p=[[1,1],[1,-1],[-1,-1],[-1,1]],A=p[q],C=p[(q+1)%4];B.metal.beam([cx+A[0]*w,y,cz+A[1]*w],[cx+C[0]*w*.93,y+H*.075,cz+C[1]*w*.93],.09,[.7,.7,.72]);}}B.metal.beam([cx,h+H*.55,cz],[cx,h+H,cz],.22,[.8,.8,.82]);B.beacon.box(cx-.4,h+H,cz-.4,cx+.4,h+H+.8,cz+.4,[9,.2,.12]);}
  else{B.conc.cyl(cx,cz,h+3.4,h+3.9,min(ra,rb)*.85,min(ra,rb)*.85,40,[.45,.47,.5]);const R0=min(ra,rb)*.6;for(let k=0;k<36;k++){const a=k/36*PI*2,b=(k+1)/36*PI*2;B.glow.quad([cx+sin(a)*R0,h+3.93,cz+cos(a)*R0],[cx+sin(b)*R0,h+3.93,cz+cos(b)*R0],[cx+sin(b)*R0*.9,h+3.93,cz+cos(b)*R0*.9],[cx+sin(a)*R0*.9,h+3.93,cz+cos(a)*R0*.9],[0,0,1,1],[1.6,1.3,.3]);}}
  for(const sx of[1,-1])for(const sz of[1,-1])B.beacon.box(cx+sx*a*.98-.3,h+1,cz+sz*b*.98-.3,cx+sx*a*.98+.3,h+1.6,cz+sz*b*.98+.3,[8,.18,.1]);
  if(r()<.55){const W=min((x1-x0)*.7,24),H=W/2;const y=ph+4;if(y+H<h){const o=L2G(cx,cz),k=r.i(4);GS.F=frame(o[0],o[1],(G0.r+k)%4);const d=(k%2?(x1-x0):(z1-z0))/2-m+1.2;B.metal.box(-W/2-.3,y-.3,d-1.6,W/2+.3,y+H+.3,d,DARK);B.screen.face(0,1,0,y+H/2,d+.03,W,H,[0,0,1,1],[r(),1.45,0]);GS.F=G0;}}
  solid(x0,x1,z0,z1,0,h);
}
function tokyoTower(cx,cz){
  const prof=[[0,42],[14,34],[30,26],[48,19.5],[68,14.5],[90,11],[114,8.4],[140,6.3],[165,4.8],[185,3.7],[205,2.9]],w=y=>{for(let k=0;k<prof.length-1;k++)if(y<=prof[k+1][0])return lerp(prof[k][1],prof[k+1][1],(y-prof[k][0])/(prof[k+1][0]-prof[k][0]));return 2.9;};
  const L=B.lit,O=[1.7,.25,.025],W=[1.05,.82,.58];let y=0;const lv=[0];while(y<205){y+=max(3.6,w(y)*.46);lv.push(min(y,205));}
  for(let k=0;k<lv.length-1;k++){const y0=lv[k],y1=lv[k+1],a=w(y0),b=w(y1),c=(y0>62&&y0<90)||(y0>126&&y0<150)||(y0>178&&y0<192)?W:O,t=lerp(1.5,.45,y0/205),C=[[1,1],[1,-1],[-1,-1],[-1,1]];
    for(let q=0;q<4;q++){const A=C[q],D=C[(q+1)%4],p0=[cx+A[0]*a,y0,cz+A[1]*a],p1=[cx+A[0]*b,y1,cz+A[1]*b],q0=[cx+D[0]*a,y0,cz+D[1]*a],q1=[cx+D[0]*b,y1,cz+D[1]*b];
      L.beam(p0,p1,t,c);if(y0<20){const m=.72,n0=[lerp(p0[0],q0[0],.24),y0,lerp(p0[2],q0[2],.24)],n1=[lerp(p1[0],q1[0],.27),y1,lerp(p1[2],q1[2],.27)],o0=[lerp(q0[0],p0[0],.24),y0,lerp(q0[2],p0[2],.24)],o1=[lerp(q1[0],p1[0],.27),y1,lerp(q1[2],p1[2],.27)];L.beam(n0,n1,t*m,c);L.beam(o0,o1,t*m,c);L.beam(p0,n1,t*.45,c);L.beam(n0,p1,t*.45,c);L.beam(q0,o1,t*.45,c);L.beam(o0,q1,t*.45,c);}
      else{const m0=[(p0[0]+q0[0])/2,y0,(p0[2]+q0[2])/2],m1=[(p1[0]+q1[0])/2,y1,(p1[2]+q1[2])/2];if(a>7){L.beam(p0,m1,t*.4,c);L.beam(q0,m1,t*.4,c);L.beam(m0,p1,t*.4,c);L.beam(m0,q1,t*.4,c);L.beam(m0,m1,t*.3,c);}else{L.beam(p0,q1,t*.45,c);L.beam(q0,p1,t*.45,c);}}
      L.beam(p1,q1,t*.55,c);}}
  B.conc.box(cx-12.5,98,cz-12.5,cx+12.5,107,cz+12.5,[.9,.9,.92]);for(const y of[99.6,103.4])for(const [n,m] of[[0,1],[0,-1],[1,0],[-1,0]])for(let q=0;q<12;q++){const t=(q-5.5)*2;B.glow.face(n,m,cx+n*12.55+m*t,y+1.2,cz+m*12.55-n*t,1.7,2,[0,0,1,1],[2.6,1.9,1.1]);}
  B.conc.cyl(cx,cz,178,184,6,6.4,28,[.9,.9,.92]);for(let q=0;q<28;q++){const a=q/28*PI*2;B.glow.box(cx+sin(a)*6.4-.3,180,cz+cos(a)*6.4-.3,cx+sin(a)*6.4+.3,182.3,cz+cos(a)*6.4+.3,[2.6,1.9,1.1]);}
  L.beam([cx,205,cz],[cx,232,cz],2,W);L.beam([cx,232,cz],[cx,252,cz],1.1,O);L.beam([cx,252,cz],[cx,266,cz],.5,W);B.beacon.box(cx-.7,266,cz-.7,cx+.7,267.5,cz+.7,[12,.3,.2]);
  B.conc.box(cx-22,.1,cz-18,cx+22,13,cz+18,[.8,.78,.74]);wall('office',rect(cx-21,cx+21,cz-17,cz+17),13,20.2,RNG(.3));solid(cx-22,cx+22,cz-18,cz+18,0,20);
  for(const a of[1,-1])for(const b of[1,-1]){B.conc.box(cx+a*42-4,.1,cz+b*42-4,cx+a*42+4,2.4,cz+b*42+4,[.8,.8,.8]);solid(cx+a*42-4,cx+a*42+4,cz+b*42-4,cz+b*42+4,0,6);B.glow.box(cx+a*34-.6,.2,cz+b*34-.6,cx+a*34+.6,.7,cz+b*34+.6,[8,4,1.4]);}
}
function torii(x,z,s){const R=[1.25,.1,.05],K=[.03,.03,.035],L=B.lit;for(const q of[1,-1]){L.cyl(x+q*3*s,z,.1,6.3*s,.34*s,.29*s,18,R,false);B.conc.cyl(x+q*3*s,z,.1,.7*s,.5*s,.46*s,18,[.3,.3,.3]);solid(x+q*3*s-.4,x+q*3*s+.4,z-.4,z+.4,0,6*s);}
  L.box(x-4*s,4.7*s,z-.22*s,x+4*s,5.2*s,z+.22*s,R);L.box(x-.3*s,5.2*s,z-.2*s,x+.3*s,6.2*s,z+.2*s,R);
  const n=12;for(let k=0;k<n;k++){const a=(k/n*2-1),b=((k+1)/n*2-1),Y=t=>6.2*s+abs(t)**2.4*.6*s;L.beam([x+a*4.9*s,Y(a)+.2*s,z],[x+b*4.9*s,Y(b)+.2*s,z],.6*s,R,.42*s);L.beam([x+a*5.1*s,Y(a)+.55*s,z],[x+b*5.1*s,Y(b)+.55*s,z],.78*s,K,.3*s);}}
function lantern(x,z){const c=[.72,.72,.7];B.conc.box(x-.42,.1,z-.42,x+.42,.36,z+.42,c);B.conc.cyl(x,z,.36,1.35,.17,.14,10,c);B.conc.box(x-.36,1.35,z-.36,x+.36,1.5,z+.36,c);B.glow.box(x-.21,1.5,z-.21,x+.21,1.92,z+.21,[4.4,2.2,.7]);for(const a of[1,-1])for(const b of[1,-1])B.conc.box(x+a*.25-.05,1.5,z+b*.25-.05,x+a*.25+.05,1.92,z+b*.25+.05,c);
  const w=.58,p=[[x-w,1.92,z+w],[x+w,1.92,z+w],[x+w,1.92,z-w],[x-w,1.92,z-w]];for(let q=0;q<4;q++){const A=p[q],D=p[(q+1)%4];B.conc.quad(A,D,[x,2.35,z],[x,2.35,z],[0,0,.1,.1],c);}solid(x-.35,x+.35,z-.35,z+.35,0,2);}
function park(r,hx,hz){
  B.walk.hw=0;const n=8,G=[1.25,1.3,1.1],Pq=[.95,.85,.68];
  for(let p=0;p<n;p++)for(let q=0;q<n;q++)B.grass.flat(-hx+p*2*hx/n,-hx+(p+1)*2*hx/n,-hz+q*2*hz/n,-hz+(q+1)*2*hz/n,.14,.14,G,3);
  for(let q=0;q<n;q++){B.walk.flat(-4,4,-hz+q*2*hz/n,-hz+(q+1)*2*hz/n,.155,.155,Pq,6);B.walk.flat(-hx+q*2*hx/n,-hx+(q+1)*2*hx/n,-4,4,.157,.157,Pq,6);}
  const px=hx*.5,pz=-hz*.5,R=min(hx,hz)*.34;for(let k=0;k<40;k++){const a=k/40*PI*2,b=(k+1)/40*PI*2,w=t=>R*(1+.14*sin(t*3+1));B.water.quad([px,.17,pz],[px+sin(a)*w(a),.17,pz+cos(a)*w(a)],[px+sin(b)*w(b),.17,pz+cos(b)*w(b)],[px,.17,pz],[0,0,1,1]);const m=(a+b)/2,q=.5+hash(k,CH.i)*.5;B.conc.cyl(px+sin(m)*w(m),pz+cos(m)*w(m),.05,.2+q*.55,.75+q*.3,.42*q+.2,9,[.5,.5,.48]);}
  solid(px-R*.8,px+R*.8,pz-R*.8,pz+R*.8,0,1);
  for(let q=0;q<5;q++)torii(0,hz-5-q*7,1-.06*q);
  for(let a=-hz+8;a<hz-4;a+=9)for(const s of[1,-1])if(abs(a)>6)lantern(s*5,a);for(let a=-hx+8;a<hx-4;a+=9)for(const s of[1,-1])if(abs(a)>6)lantern(a,s*5);
  for(let k=0;k<46;k++){const x=r.r(-hx+3,hx-3),z=r.r(-hz+3,hz-3);if(abs(x)<7||abs(z)<7||hypot(x-px,z-pz)<R*1.2+2)continue;instance(CH.trees[r.i(3)],x,z,.1,r.r(1,1.55),r()*6.3);solid(x-.25,x+.25,z-.25,z+.25,0,6);}
  const u=cell(2,2,3);B.decal.hw=0;for(let k=0;k<44;k++){const x=r.r(-hx+5,hx-5),z=r.r(-hz+5,hz-5),q=r.r(2.5,5);if(hypot(x-px,z-pz)<R*1.2+q)continue;B.decal.quad([x-q,.17,z-q],[x-q,.17,z+q],[x+q,.17,z+q],[x+q,.17,z-q],u);}
  CH.sak+=4;
  const bx=-hx*.5,bz=-hz*.5,cR=[.28,.14,.08];B.conc.box(bx-9,.1,bz-7,bx+9,1,bz+7,[.6,.6,.58]);for(const a of[-7,-2.4,2.4,7])for(const b of[-5,5])B.lit.cyl(bx+a,bz+b,1,5,.22,.22,10,[.5,.05,.03],false);B.conc.box(bx-6.6,1,bz-4.6,bx+6.6,5,bz+4.6,[.95,.9,.8]);for(let q=0;q<5;q++)B.glow.face(0,1,bx+(q-2)*2.4,2.8,bz+4.65,1.9,2.6,[0,0,1,1],[1.9,1.15,.5]);
  for(const [y,w,d,t] of[[5,11,9,3.4],[8.6,7,5.6,3]]){const N=10;for(let k=0;k<N;k++){const f=v=>pow(1-v,1.6),a=k/N,b=(k+1)/N,W=v=>lerp(1.4,w,f(v)),D=v=>lerp(.3,d,f(v)),Y=v=>y+v*t;const p=[[bx-W(a),Y(a),bz+D(a)],[bx+W(a),Y(a),bz+D(a)],[bx+W(a),Y(a),bz-D(a)],[bx-W(a),Y(a),bz-D(a)]],o=[[bx-W(b),Y(b),bz+D(b)],[bx+W(b),Y(b),bz+D(b)],[bx+W(b),Y(b),bz-D(b)],[bx-W(b),Y(b),bz-D(b)]];for(let q=0;q<4;q++)B.metal.quad(p[q],p[(q+1)%4],o[(q+1)%4],o[q],[0,0,1,1],k%2?[.07,.09,.1]:[.1,.13,.14]);if(k===0)B.conc.quad(p[3],p[2],p[1],p[0],[0,0,2,2],cR);}B.conc.box(bx-w*.55,y+t*.6,bz-d*.45,bx+w*.55,y+t+.6,bz+d*.45,cR);}
  B.metal.box(bx-1.5,11.6,bz-.3,bx+1.5,12.1,bz+.3,[.7,.5,.1]);solid(bx-9,bx+9,bz-7,bz+7,0,12);
}

function carPark(r,HX,HZ){
  const W=min(HX-6,30),D=min(HZ-6,32),H=3.5,L=4,c=[.78,.78,.8],y0=.15,lane=7,rz=D-9;
  for(let k=1;k<=L;k++){
    const y=y0+k*H,s=k%2?-1:1,lx0=s>0?W-lane:-W,lx1=s>0?W:-W+lane,parts=[[s>0?-W:-W+lane,s>0?W-lane:W,-D,D],[lx0,lx1,-D,-rz],[lx0,lx1,rz,D]];
    for(const [x0,x1,z0,z1] of parts){
      B.conc.box(x0,y-.32,z0,x1,y,z1,c);
      surf(x0,x1,z0,z1,{t:'c',h:y});
    }
    const n=12,up=k%2?1:-1;
    for(let q=0;q<n;q++){
      const t0=q/n,t1=(q+1)/n,a0=up>0?lerp(-rz,rz,t0):lerp(rz,-rz,t1),a1=up>0?lerp(-rz,rz,t1):lerp(rz,-rz,t0),h0=y-H+H*(up>0?t0:1-t1+0),h1=up>0?y-H+H*t1:y-H+H*t0;
      const yA=up>0?h0:y-H+H*t1,yB=up>0?h1:y-H+H*t0;
      B.conc.quad([lx0,yA,a0],[lx0,yB,a1],[lx1,yB,a1],[lx1,yA,a0],[0,0,.7,.6],[.6,.6,.63]);
      B.conc.quad([lx1,yA-.3,a0],[lx1,yB-.3,a1],[lx0,yB-.3,a1],[lx0,yA-.3,a0],[0,0,.7,.6],[.6,.6,.63]);
    }
    surf(lx0,lx1,-rz,rz,{t:'l',a:up>0?-rz:rz,len:up*2*rz,h0:y-H,H});
    const ex=s>0?lx0:lx1;
    B.conc.box(ex-.12,y,-rz,ex+.12,y+.9,rz,c,10,false);solid(ex-.12,ex+.12,-rz,rz,y-.3,y+.9);
    for(const e of[-1,1]){
      B.conc.box(-W,y,e*D-.12,W,y+1,e*D+.12,c,10,false);solid(-W,W,e*D-.12,e*D+.12,y-.3,y+1);
      B.conc.box(e*W-.12,y,-D,e*W+.12,y+1,D,c,10,false);solid(e*W-.12,e*W+.12,-D,D,y-.3,y+1);
    }
    for(let q=-2;q<=2;q++){B.glow.box(q*9-1.2,y-.4,-6.1,q*9+1.2,y-.34,-5.9,[3,3.4,3.6]);B.glow.box(q*9-1.2,y-.4,9.9,q*9+1.2,y-.34,10.1,[3,3.4,3.6]);}
    for(let q=-6;q<=6;q++)B.line.flat(q*2.7-.05,q*2.7+.05,-2.5,2.5,y+.012,y+.012,[.85,.85,.83]);
  }
  for(let q=-2;q<=2;q++)for(const z of[-D+3,-D/3,D/3,D-3]){const x=q*(W-lane-1)/2;B.conc.box(x-.3,y0,z-.3,x+.3,y0+L*H,z+.3,[.7,.7,.72],10,false);solid(x-.3,x+.3,z-.3,z+.3,0,L*H);}
  for(const e of[-1,1]){B.signh.face(0,e,0,y0+H*1.5,e*(D+.16),8,2,cell(4,16,14),[1.8,1.8,1.8]);B.glow.box(-W,y0+H-.2,e*(D+.13)-.03,W,y0+H-.1,e*(D+.13)+.03,[.4,2.2,3.6]);}
}
function cityBorder(i,j){
  const wx=hwX(i),wz=hwZ(j),exit=CITY_EXITS[i],z0=wz,z1=wz+SW;
  GS.F=frame(i*S,j*S,0);B.walk.hw=0;
  const seg=(x0,x1)=>{
    B.walk.flat(x0,x1,z0,z1,.15,.15,WHITE,6);
    B.conc.quad([x1,0,z0],[x0,0,z0],[x0,.155,z0],[x1,.155,z0],[0,0,.5,.02]);
  };
  if(exit==='road'){seg(-wx-SW,-wx);seg(wx,wx+SW);}else seg(-wx-SW,wx+SW);
  const n=14;
  for(let k=0;k<n;k++){
    const x0=-wx-SW+k*S/n,x1=x0+S/n;
    if(exit==='road'&&x1>-wx&&x0<wx)continue;
    B.conc.quad([x1,-2.5,z1],[x0,-2.5,z1],[x0,.16,z1],[x1,.16,z1],[0,0,1,.3],[.8,.8,.82]);
    B.conc.quad([x0,-2.5,z1],[x1,-2.5,z1],[x1,.16,z1],[x0,.16,z1],[0,0,1,.3],[.8,.8,.82]);
  }
  if(isEX(i)&&exit!=='deck'){GS.F=frame(i*S,j*S,1);barrier(-9,-9,9,DY,DY,-1);solid(-9.34,-9,-9.3,9.3,DY-1.4,DY+1.25);}
}
export function* buildCityChunk(i,j){
  const oX=i*S+ff(j*S),oZ=j*S+gg(i*S);
  const ch={i,j,oX,oZ,col:[],surf:[],trees:[[],[],[]],props:[],sak:0,border:j===CITY_J},r=RNG(hash(i,j,1));
  const b={};for(const k of CITY_GEOS)b[k]=new Geo(ROAD_GEOS.includes(k));
  const bd={...b,metal:b.metalD,conc:b.concD,glow:b.glowD};
  const on=()=>{CH=ch;GS.OX=oX;GS.OZ=oZ;GS.warp=true;GS.uvX=i*S;GS.uvZ=j*S;B=B0=b;BD=bd;};
  const edge=j===CITY_J;
  on();crossing(i,j);if(!edge)streetSeg(i,j,0,r);yield;on();streetSeg(i,j,1,r);yield;
  if(isEX(i)&&!edge){on();deck(i,j,0,r);yield;}
  if(isEZ(j)){on();deck(i,j,1,r);yield;}
  if(edge){on();cityBorder(i,j);}
  else yield* fillBlock(i,j,r,ch,on);
  const geos={};
  for(const k of CITY_GEOS){const g=b[k].pack();if(g)geos[k]=g;}
  ch.geos=geos;
  return ch;
}
function* fillBlock(i,j,r,ch,on){
  on();
  const X0=i*S+hwX(i)+SW,X1=(i+1)*S-hwX(i+1)-SW,Z0=j*S+hwZ(j)+SW,Z1=(j+1)*S-hwZ(j+1)-SW,CX=(X0+X1)/2,CZ=(Z0+Z1)/2,HX=(X1-X0)/2,HZ=(Z1-Z0)/2,ty=blockType(i,j);
  const home=k=>{on();GS.F=frame(CX,CZ,k||0);};
  home();
  if(ty==='park')park(r,HX,HZ);
  else{B.walk.hw=0;const n=9;for(let p=0;p<n;p++)for(let q=0;q<n;q++)B.walk.flat(-HX+p*2*HX/n,-HX+(p+1)*2*HX/n,-HZ+q*2*HZ/n,-HZ+(q+1)*2*HZ/n,.15,.15,[.8,.8,.82],6);}
  if(ty==='garage'){
    carPark(r,HX,HZ);
    for(let k=0;k<18;k++){const a=k/18*PI*2,x=clamp(sin(a)*HX*1.5,-HX+3,HX-3),z=clamp(cos(a)*HZ*1.5,-HZ+3,HZ-3);instance(ch.trees[r.i(3)],x,z,.1,r.r(.9,1.2),r()*6);solid(x-.2,x+.2,z-.2,z+.2,0,6);}
  }
  if(ty==='tt'){
    tokyoTower(0,0);
    for(let k=0;k<26;k++){const a=k/26*PI*2,x=sin(a)*(HX-6),z=cos(a)*(HZ-6);instance(ch.trees[r.i(3)],x,z,.1,r.r(1,1.4),r()*6);solid(x-.2,x+.2,z-.2,z+.2,0,6);}
    ch.sak+=2;
  }
  if(ty==='cbd'){
    const g=9;
    for(const sx of[-1,1])for(const sz of[-1,1]){
      home();
      const x0=sx>0?g:-HX+4,x1=sx>0?HX-4:-g,z0=sz>0?g:-HZ+4,z1=sz>0?HZ-4:-g;
      tower(r,x0,x1,z0,z1,lerp(70,250,pow(r(),1.35)));yield;
    }
    home();
    for(let q=-3;q<=3;q++)for(const s of[1,-1])if(q){lantern(s*6,q*14);if(q%2){instance(ch.trees[r.i(3)],s*2.4,q*14+7,.1,r.r(.8,1),r()*6);solid(s*2.4-.2,s*2.4+.2,q*14+6.8,q*14+7.2,0,5);}}
    for(let q=0;q<6;q++)prop('planter',r.r(-3,3),r.r(-HZ+8,HZ-8));
  }
  if(ty==='neon'||ty==='mid'){
    const nl=ty==='neon'?r.r(.7,1):r.r(.2,.45),dep=r.r(24,29),alley=7;
    for(let k=0;k<4;k++){
      const w=k%2?HZ:HX,d=k%2?HX:HZ,end=w-dep,gap=hash(i*5+k,j,811)<.62?lerp(-w*.25,w*.2,hash(i,j*5+k,812)):null;
      let x=-w;
      while(x<end-6){
        home(k);
        let stop=end;
        if(gap!==null&&x<gap){if(gap-x<7){x=gap+alley;continue;}stop=gap;}
        let bw=r.r(11,ty==='neon'?22:26);
        if(stop-x-bw<9)bw=stop-x;
        const h=ty==='neon'?lerp(16,64,pow(r(),1.5)):lerp(10,38,pow(r(),1.4)),sb=r()<.2?r.r(.5,2.5):0,zb=d-dep+r()*5,hb=midrise(r,x+.25,x+bw-.25,zb,d-sb,h,nl);
        if(x===-w){GS.F=frame(CX,CZ,(k+3)%4);dress(r,zb,d-sb,w-.25,hb,nl);}
        x+=bw;
        if(gap!==null&&abs(x-gap)<.01){
          const y=5.4,za=d-6;
          B.metal.beam([gap+.1,y,za],[gap+alley-.1,y,za],.09,POLE);
          for(let q=0;q<4;q++)B.glow.box(gap+1+q*1.6,y-.75,za-.22,gap+1.5+q*1.6,y-.1,za+.22,[3.2,.7,.25]);
          prop('bin',gap+.9,d-dep*.6);prop('crate',gap+alley-.9,d-dep*.75);
          x+=alley;
        }
        yield;
      }
    }
    home();
    const ix=HX-dep-6.5,iz=HZ-dep-6.5;
    if(ix>12&&iz>12){
      const h=ty==='neon'?r.r(60,150):r.r(30,70);
      if(ix>30){tower(r,-ix,-3.4,-iz,iz,h);yield;home();tower(r,3.4,ix,-iz,iz,h*r.r(.5,.95));}else tower(r,-ix,ix,-iz,iz,h);
    }
  }
  yield;
}

export function useContext(ch,b,bd,fn){
  const k=[CH,B,BD,B0];
  CH=ch;B=B0=b;BD=bd;fn();
  [CH,B,BD,B0]=k;
}
export {midrise,dress,lamp,vending,torii,lantern,solid,withDetail,NC,POLE,DARK};
