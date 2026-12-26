import {PI,sin,cos,abs,min,max,hypot,sqrt,sign,atan2,clamp,lerp,sstep,exp} from '../core/math.js';
import {sample,heightAt,ceilingAt,pushOut,makeHits,GRIP,ROLL,SURF,waterAt} from '../world/ground.js';

export const STEP=1/240,GV=9.81;
const smp={h:0,nx:0,ny:1,nz:0,type:0,road:null,deck:false},hitsOut=makeHits();
const V3=()=>({x:0,y:0,z:0});

export class Vehicle{
  constructor(tune){
    this.p=V3();this.v=V3();this.w=V3();this.q={x:0,y:0,z:0,w:1};
    this.pp=V3();this.pq={x:0,y:0,z:0,w:1};
    this.m=new Float64Array(9);
    this.wheels=[0,1,2,3].map(k=>({k,front:k<2,side:k%2?-1:1,x:0,z:0,R:.34,W:.26,L:0,pL:0,vL:0,N:0,om:0,ang:0,pAng:0,contact:false,wasContact:true,slip:0,kappa:0,alpha:0,gx:0,gy:0,gz:0,nx:0,ny:1,nz:0,surf:0,Fx:0,Fy:0,steer:0,heat:0,lock:false}));
    this.in={throttle:0,brake:0,steer:0,hand:0,nitro:0,gearUp:0,gearDown:0,analog:false};
    this.events=[];
    this.assist={abs:true,tcs:true,esp:true,steer:1,drift:.7,sens:1,manual:false};
    this.wetness=0;this.puddle=0;
    this.setTune(tune);this.reset(0,0,0,0);
  }
  setTune(t){
    const old=this.t;this.t=t;
    const M=t.mass,L=t.zf-t.zr;
    this.a=t.zf-t.cgz;this.b=t.cgz-t.zr;this.L=L;
    const ws=this.wheels,wF=M*GV*this.b/L/2,wR=M*GV*this.a/L/2;
    this.kF=wF/GV*(2*PI*t.freqF)**2;this.kR=wR/GV*(2*PI*t.freqR)**2;
    this.cF=2*t.damp*sqrt(this.kF*wF/GV);this.cR=2*t.damp*sqrt(this.kR*wR/GV);
    this.arbF=this.kF*(.55+(this.b/L-.5));this.arbR=this.kR*.42;
    for(const w of ws){
      const f=w.front;
      w.x=w.side*(f?t.tf:t.tr);w.z=(f?t.zf:t.zr)-t.cgz;w.R=f?t.rf:t.rr;w.W=f?t.wf:t.wr;
      w.K=f?this.kF:this.kR;w.C=f?this.cF:this.cR;w.arb=f?this.arbF:this.arbR;
      w.stat=(f?wF:wR)/w.K;w.I=1.1+w.R*w.W*7;
      w.Lm=t.bump+t.droop;w.ry=w.R-t.cgh+t.bump;
      w.pre=(f?wF:wR)-w.K*t.droop;
    }
    this.Ix=M*(L*L*.21+.12);this.Iy=M*(L*L*.235+.16);this.Iz=M*.30;
    this.half=(t.zf-t.zr)/2;
    this.top=t.spec.shape?.cab?.H||1.15;
    if(old===undefined){this.nitro=1;}
    this.muLoad=.09;
  }
  reset(x,y,z,yaw){
    const t=this.t;
    this.q.x=0;this.q.y=sin(yaw/2);this.q.z=0;this.q.w=cos(yaw/2);
    this.p.x=x+sin(yaw)*t.cgz;this.p.y=y+t.cgh+.02;this.p.z=z+cos(yaw)*t.cgz;
    for(const o of[this.v,this.w])o.x=o.y=o.z=0;
    for(const w of this.wheels){w.L=w.pL=t.bump;w.om=0;w.contact=true;w.wasContact=true;w.heat=0;w.Fx=w.Fy=0;w.N=t.mass*GV/4;}
    Object.assign(this,{gear:1,rpm:t.idle,shiftT:0,boost:0,steerIn:0,steerT:0,st:0,rev:false,air:0,airMax:0,beta:0,speed:0,vf:0,vl:0,ax:0,al:0,drift:0,driftDir:0,limiter:0,nosOn:false,thr:0,brk:0,hand:0,flip:0,stuck:0,contacts:4,engineOn:true,wet:0,surface:0,slide:0,grav:0,road:null,hitCool:0,absOn:0,tcsOn:0,espOn:0,cut:0,backfire:0,lastThr:0,sub:0,tunnel:false,gripNow:1,axle:0,broken:false});
    this.mat();this.save();
  }
  save(){Object.assign(this.pp,this.p);Object.assign(this.pq,this.q);for(const w of this.wheels){w.pL=w.L;w.pAng=w.ang;}}
  shiftOrigin(){}
  mat(){
    const {x,y,z,w}=this.q,m=this.m;
    m[0]=1-2*(y*y+z*z);m[1]=2*(x*y+w*z);m[2]=2*(x*z-w*y);
    m[3]=2*(x*y-w*z);m[4]=1-2*(x*x+z*z);m[5]=2*(y*z+w*x);
    m[6]=2*(x*z+w*y);m[7]=2*(y*z-w*x);m[8]=1-2*(x*x+y*y);
  }
  get yaw(){return atan2(this.m[6],this.m[8]);}
  get groundX(){return this.p.x-this.m[3]*this.t.cgh-this.m[6]*this.t.cgz;}
  event(type,power,x=this.p.x,y=this.p.y,z=this.p.z,k=0){if(this.events.length<24)this.events.push({type,power,x,y,z,k});}
  applyImpulse(jx,jy,jz,rx,ry,rz){
    const M=this.t.mass,m=this.m;
    this.v.x+=jx/M;this.v.y+=jy/M;this.v.z+=jz/M;
    this.torque(ry*jz-rz*jy,rz*jx-rx*jz,rx*jy-ry*jx,1);
  }
  torque(tx,ty,tz,dt){
    const m=this.m,a=(m[0]*tx+m[1]*ty+m[2]*tz)/this.Ix*dt,b=(m[3]*tx+m[4]*ty+m[5]*tz)/this.Iy*dt,c=(m[6]*tx+m[7]*ty+m[8]*tz)/this.Iz*dt;
    this.w.x+=m[0]*a+m[3]*b+m[6]*c;this.w.y+=m[1]*a+m[4]*b+m[7]*c;this.w.z+=m[2]*a+m[5]*b+m[8]*c;
  }
  controls(dt){
    const t=this.t,i=this.in,A=this.assist,vf=this.vf,sp=abs(vf);
    let thr=i.throttle,brk=i.brake;
    if(!A.manual||t.gears.length===1){
      const wantR=vf<1.4&&brk>.05&&thr<.05;
      if(wantR)this.rev=true;else if(thr>.05&&vf>-1.2)this.rev=false;
      if(this.rev){const q=brk;brk=vf<-.8?thr:0;thr=vf>1.4?0:q;if(vf<-.8&&i.throttle>.05)thr=0;}
    }
    this.thr+=(thr-this.thr)*min(1,dt*(thr>this.thr?11:16));
    this.brk+=(brk-this.brk)*min(1,dt*15);
    this.hand=i.hand;
    const tgt=clamp(i.steer,-1,1),cur=this.steerIn,slow=1/(1+sp*.011*A.steer),fast=sstep(44,84,sp);
    if(i.analog)this.steerIn+=(tgt-cur)*min(1,dt*lerp(16,9,clamp(sp/60,0,1)));
    else{
      const back=abs(tgt)<.01||sign(tgt)!==sign(cur)&&abs(cur)>.02,rate=back?4.6+sp*.03:(2.75*slow+.32+1.0*fast)*A.sens*(this.hand||this.drift>.2?1.6:1);
      this.steerIn+=clamp(tgt-cur,-rate*dt,rate*dt);
    }
    this.steerT=abs(this.steerIn)>.85?min(1.6,this.steerT+dt):max(0,this.steerT-dt*4);
    const s=this.steerIn,shaped=s*lerp(abs(s),1,i.analog?.55:.45);
    const mu=(t.muF+t.muR)/2*this.gripNow,v2=max(vf*vf,1),df=(t.clf+t.clr)*v2*.6/t.mass;
    const need=Math.atan(this.L*mu*(GV+df)*.98/v2)+.085*lerp(1,.62,clamp(sp/85,0,1))*lerp(1.35,1,A.steer);
    const calm=i.analog||this.hand||this.drift>.1?1:lerp(1,lerp(lerp(.70,.92,fast),lerp(.96,1,fast),sstep(.35,1.5,this.steerT)),A.steer*sstep(5,12,sp));
    const lim=min(t.steer,need*lerp(1,A.sens,.55)*calm);
    let st=shaped*lim*(this.hand&&sp>4?1.25:1);
    const beta=this.beta,db=abs(beta)>.05?beta-sign(beta)*.05:0;
    if(vf>5&&this.contacts>1){
      const h=this.drift>.1?lerp(.65,.92,A.drift):.62*A.steer;
      st+=clamp(db*h,-.62,.62);
    }
    st=clamp(st,-t.steer,t.steer);
    const rate=(5.5-3.1*clamp(sp/70,0,1)+(abs(db)>.06?3:0))*dt;
    this.st+=clamp(st-this.st,-rate,rate);
  }
  engine(dt){
    const t=this.t,ws=this.wheels,i=this.in,n=t.gears.length,f=t.front;
    const omF=(ws[0].om+ws[1].om)/2,omR=(ws[2].om+ws[3].om)/2,om=f===0?omR:f===1?omF:omF*f+omR*(1-f);
    const ratio=(this.rev?-t.gears[0]*(n===1?1:1.05):t.gears[this.gear-1])*t.final,wr=max(0,om*ratio)*9.549,gnd=max(0,this.vf*ratio/(f===1?t.rf:t.rr))*9.549;
    if(this.shiftT>0)this.shiftT-=dt;
    else if(n>1&&!this.rev){
      let up=false,down=false;
      const on=this.contacts>1;
      if(this.assist.manual){up=i.gearUp;down=i.gearDown;if(down&&gnd*t.gears[max(0,this.gear-2)]/t.gears[this.gear-1]>t.redline*1.03)down=false;}
      else{
        const eco=this.thr>.72?.975:lerp(.52,.9,this.thr);
        up=gnd>t.redline*eco&&wr>t.redline*eco*.97&&on&&this.gear<n;
        const lo=this.gear>1?gnd*t.gears[this.gear-2]/t.gears[this.gear-1]:0;
        down=this.gear>1&&lo<t.redline*(this.thr>.72?.76:this.brk>.3?.62:.40);
      }
      i.gearUp=i.gearDown=0;
      if(up&&this.gear<n){this.gear++;this.shiftT=t.shift;this.event('shift',1);if(this.thr>.85&&this.rpm>t.redline*.88&&!t.electric)this.backfire=max(this.backfire,.09);}
      else if(down&&this.gear>1){this.gear--;this.shiftT=t.shift*.7;this.event('shift',0);}
    }else{i.gearUp=i.gearDown=0;}
    const loadRpm=max(wr,t.electric?0:t.idle+this.thr*max(0,1-abs(this.vf)/11)*t.redline*.42);
    const tgt=this.contacts||!this.thr?clamp(loadRpm,t.idle,t.redline*1.02):min(t.redline*1.01,max(loadRpm,t.idle+this.thr*t.redline*.85));
    this.rpm+=(tgt-this.rpm)*min(1,dt*(this.shiftT>0?16:t.electric?40:20));
    if(this.rpm>t.redline*1.005)this.cut=.045;
    this.cut=max(0,this.cut-dt);
    if(this.lastThr>.7&&this.thr<.35&&this.rpm>t.redline*.62&&!t.electric){
      this.backfire=max(this.backfire,.12);if(this.boost>.4)this.event('blow',this.boost);this.event('pop',this.rpm/t.redline);this.lastThr=0;
    }
    this.lastThr=max(this.thr,this.lastThr-dt*2.2);
    this.backfire=max(0,this.backfire-dt);
    this.boost+=((t.boost>0?this.thr*sstep(.28,.62,this.rpm/t.redline):0)-this.boost)*min(1,dt*(2.8-t.boost*1.6));
    const can=i.nitro&&this.nitro>.002&&!this.rev&&this.vf>1.5;
    if(can&&!this.nosOn)this.event('nitro',1);
    this.nosOn=!!can;
    this.nitro=clamp(this.nitro+(can?-dt/t.nitro:dt*t.nitroRate*(this.drift>.3?2.2:1)),0,1);
    let T=0;
    if(this.shiftT<=0&&this.cut<=0)T=t.torque(min(this.rpm,t.redline))*this.thr*lerp(1-t.boost*.42,1,t.boost>0?this.boost:1);
    const brakeT=t.electric?t.torque(3000)*.12:t.torque(t.peak||4000)*.13*(this.rpm/t.redline);
    if(this.thr<.05&&this.rpm>t.idle*1.15&&abs(this.vf)>1)T-=brakeT;
    let ax=T*ratio*.9;
    if(this.rev)ax*=clamp((14+this.vf)/3,0,1);
    if(can)ax+=t.nitroForce*(f===1?t.rf:t.rr);
    this.axle=ax;
  }
  step(dt){
    const t=this.t,p=this.p,v=this.v,w=this.w,m=this.m,ws=this.wheels,M=t.mass;
    this.mat();
    const fx=m[6],fy=m[7],fz=m[8],ux=m[3],uy=m[4],uz=m[5],lx=m[0],ly=m[1],lz=m[2];
    const ofx=v.x*fx+v.y*fy+v.z*fz,ofl=v.x*lx+v.y*ly+v.z*lz;
    this.vf=ofx;this.vl=ofl;this.speed=hypot(v.x,v.z);
    this.beta=this.speed>3?atan2(ofl,max(abs(ofx),1.5))*(ofx<0?0:1):0;
    this.controls(dt);this.engine(dt);
    let Fx=0,Fy=-M*GV,Fz=0,Tx=0,Ty=0,Tz=0,cont=0,grip=0;
    for(const k of ws){
      const ax=lx*k.x+ux*k.ry+fx*k.z,ay=ly*k.x+uy*k.ry+fy*k.z,az=lz*k.x+uz*k.ry+fz*k.z;
      const tx=p.x+ax,ty=p.y+ay,tz=p.z+az,re=k.R+(k.contact?k.L:k.Lm*.5);
      sample(tx-ux*re,tz-uz*re,ty+.12,smp);
      const dn=ux*smp.nx+uy*smp.ny+uz*smp.nz;
      const dist=(ux*re*smp.nx+(ty-smp.h)*smp.ny+uz*re*smp.nz)/max(dn,.25);
      let L=dist-k.R;
      k.surf=smp.type;k.nx=smp.nx;k.ny=smp.ny;k.nz=smp.nz;k.gy=smp.h;k.road=smp.road;k.deck=smp.deck;
      const hit=L<k.Lm&&dn>.25;
      k.hardL=L;
      if(hit){
        k.vL=clamp((L-k.L)/dt,-9,9);
        const pre=k.contact;k.L=max(L,0);k.contact=true;cont++;
        const comp=k.Lm-k.L,fd=k.vL<0?k.C*.82:k.C*1.12;
        let N=k.pre+k.K*comp-fd*clamp(k.vL,-5,5);
        if(comp>k.Lm-.028)N+=(comp-k.Lm+.028)*k.K*5;
        if(L<0)N+=min(-L,.12)*k.K*9-k.vL*k.C*.9;
        k.N=clamp(N*dn,0,M*GV*3.2);
        if(!pre&&k.vL<-1.2)this.event('land',clamp(-k.vL/6,0,1),tx,smp.h,tz,k.k);
      }else{
        k.contact=false;k.N=0;
        const rate=2.6*dt;k.vL=k.L<k.Lm?2.6:0;k.L=min(k.Lm,k.L+rate);
      }
      k.rx=ax-ux*(k.L+k.R);k.rcy=ay-uy*(k.L+k.R);k.rz=az-uz*(k.L+k.R);
      grip+=GRIP[k.surf];
    }
    this.contacts=cont;this.gripNow=lerp(this.gripNow||1,(grip/4)*lerp(1,.80*t.wet,this.wetness),min(1,dt*8));
    for(let a=0;a<4;a+=2){
      const l=ws[a],r=ws[a+1];
      if(l.contact||r.contact){const d=(r.L-l.L)*l.arb*.5;if(l.contact)l.N=max(0,l.N+d);if(r.contact)r.N=max(0,r.N-d);}
    }
    const v2=ofx*ofx*.6125,df=t.clf*v2,dr=t.clr*v2,A=this.assist;
    const drifting=this.driftLogic(dt,cont);
    const inAir=cont===0;
    if(!inAir){Fx-=ux*(df+dr);Fy-=uy*(df+dr);Fz-=uz*(df+dr);const q=(dr*this.b-df*this.a);Tx-=lx*q*1;Ty-=ly*q*1;Tz-=lz*q*1;}
    const front=t.front,brakeCap=t.brake*M*GV,bf=clamp(this.a/this.L*.15+.55,.5,.7);
    this.absOn=max(0,this.absOn-dt*6);this.tcsOn=max(0,this.tcsOn-dt*6);
    let slide=0;
    for(const k of ws){
      const f=k.front,o=ws[k.k^1];
      const cs=f?cos(this.st):1,sn=f?sin(this.st):0;k.steer=f?this.st:0;
      let hx=fx*cs+lx*sn,hy=fy*cs+ly*sn,hz=fz*cs+lz*sn;
      const hn=hx*k.nx+hy*k.ny+hz*k.nz;hx-=k.nx*hn;hy-=k.ny*hn;hz-=k.nz*hn;
      const hl=1/(hypot(hx,hy,hz)||1);hx*=hl;hy*=hl;hz*=hl;
      const sx=k.ny*hz-k.nz*hy,sy=k.nz*hx-k.nx*hz,sz=k.nx*hy-k.ny*hx;
      const cx=v.x+w.y*k.rz-w.z*k.rcy,cy=v.y+w.z*k.rx-w.x*k.rz,cz=v.z+w.x*k.rcy-w.y*k.rx;
      const vx=cx*hx+cy*hy+cz*hz,vy=cx*sx+cy*sy+cz*sz;
      let T=0;
      const share=f?front:1-front;
      if(share>0){
        T=this.axle*share*.5;
        const bias=clamp((o.om-k.om)*(55+t.lsd*260),-1,1)*min(abs(T)*t.lsd*.45+30*t.lsd,2600);T+=bias;
      }
      const loose=k.surf===SURF.ASPHALT||k.surf===SURF.WALK||k.surf===SURF.CONCRETE||k.surf===SURF.WOOD?0:1;
      const wetK=loose?1:lerp(1,.80*t.wet,this.wetness)*(1-this.puddle*.12*sstep(18,45,abs(vx)));
      let mu=(f?t.muF:t.muR)*lerp(GRIP[k.surf],1,loose?t.loose*.55:0)*wetK;
      const Nr=M*GV/4;mu*=1-this.muLoad*clamp(k.N/Nr-1,-.6,1.8);
      if(!f&&drifting>0)mu*=lerp(1,this.hand?.62:.80,drifting);
      const kp=loose?.16:.095,ap=(loose?.22:.135)*(f?1:.94),ref=max(abs(vx),3.2);
      let bt=0;
      if(this.brk>.01)bt=this.brk*brakeCap*(f?bf:1-bf)*.5*k.R;
      if(this.hand&&!f)bt+=M*GV*.62*k.R;
      if(A.tcs&&T*sign(vx||1)>0&&share>0&&!this.hand&&!(drifting>.25)){
        const over=(k.om*k.R-vx)*sign(T)/ref;if(over>kp*.95){T*=clamp(1-(over-kp*.95)*7,.12,1);this.tcsOn=1;}
      }
      if(A.abs&&this.brk>.01&&!(this.hand&&!f)&&abs(vx)>2.5){
        const lk=(vx-k.om*k.R)*sign(vx)/ref;if(lk>kp*.92){bt*=clamp(1-(lk-kp*.92)*13,.08,1);this.absOn=1;}
      }
      const sa=vy/ref,al0=sa/ap;
      const Cx=mu*k.N*1.5/kp;
      let om=k.om;
      const kap0=(om*k.R-vx)/ref;
      const rho0=hypot(kap0/kp,al0),mfac=k.N>0?curve(rho0)/max(rho0,1e-4):0;
      const Fx0=mu*k.N*mfac*kap0/kp,stiff=k.N>0?mu*k.N*max(mfac,.12)/kp*k.R/ref:0;
      let net=T-Fx0*k.R-k.N*ROLL[k.surf]*k.R*clamp(om*3,-1,1);
      om+=net*dt/(k.I+dt*k.R*stiff);
      if(bt>0){const db=bt*dt/(k.I+dt*k.R*stiff);om=abs(om)<=db?0:om-sign(om)*db;}
      if(!k.contact)om*=1-dt*.12;
      if(!f&&share>0&&!this.rev&&this.contacts)om=min(om,t.redline*1.03/9.549/(t.gears[this.gear-1]*t.final)+2);
      om=clamp(om,-120,420);
      k.om=om;k.ang+=om*dt;k.lock=abs(om)<.3&&abs(vx)>2;
      const kap=(om*k.R-vx)/ref,X=kap/kp,Y=al0,rho=hypot(X,Y);
      k.kappa=kap;k.alpha=atan2(vy,max(abs(vx),1));
      let fX=0,fY=0;
      if(k.N>0&&rho>1e-6){const F=mu*k.N*curve(rho)/rho;fX=F*X;fY=-F*Y;}
      const vs=hypot(vx,vy);
      if(vs<3&&k.N>0){const c=k.N*.55*min(1,vs/.4+.0);fY=lerp(-clamp(vy*M*7,-mu*k.N,mu*k.N),fY,sstep(.8,3,vs));}
      k.Fx=fX;k.Fy=fY;k.slip=k.contact?max(0,rho-1.02):0;
      const sl=k.contact?clamp((rho-1.15)*.55,0,1)*sstep(2,7,vs+abs(om*k.R-vx)):0;k.smoke=loose?0:sl;k.scrub=k.contact&&loose?clamp(vs*.035+abs(kap)*.8,0,1):0;slide=max(slide,sl);
      k.heat=clamp(k.heat+(bt>50&&abs(om)>6?dt*.34*min(1,abs(vx)/45)*this.brk:-dt*.16),0,1);
      const nx=k.nx*k.N+hx*fX+sx*fY,ny=k.ny*k.N+hy*fX+sy*fY,nz=k.nz*k.N+hz*fX+sz*fY;
      const rc=f?.34:.30,ex=k.rx+ux*t.cgh*rc,ey=k.rcy+uy*t.cgh*rc,ez=k.rz+uz*t.cgh*rc;
      const tx=hx*fX+sx*fY,ty=hy*fX+sy*fY,tz=hz*fX+sz*fY;
      Fx+=nx;Fy+=ny;Fz+=nz;
      Tx+=k.rcy*k.nz*k.N-k.rz*k.ny*k.N+ey*tz-ez*ty;Ty+=k.rz*k.nx*k.N-k.rx*k.nz*k.N+ez*tx-ex*tz;Tz+=k.rx*k.ny*k.N-k.rcy*k.nx*k.N+ex*ty-ey*tx;
    }
    this.slide=slide;
    const sp3=hypot(v.x,v.y,v.z),drag=.6125*t.cda*sp3;
    Fx-=drag*v.x;Fy-=drag*v.y*.4;Fz-=drag*v.z;
    const yr=w.x*ux+w.y*uy+w.z*uz;
    let My=0;
    if(cont>=2){
      const sp=abs(ofx),ref=clamp(ofx*this.st/(this.L*(1+sp*sp*.0011)),-(t.muF*this.gripNow*GV*1.05)/max(sp,4),(t.muF*this.gripNow*GV*1.05)/max(sp,4));
      if(drifting>.05&&ofx>4){
        const q=clamp(this.in.steer*this.driftDir,-1,1),want=this.driftDir*(q>0?lerp(.24*this.thr,.56,q):lerp(.24*this.thr,-.30,-q))*(this.hand?1.1:1)*lerp(.8,1.05,this.thr)*clamp(1.15-sp/120,.45,1);
        const err=this.beta+want,ay=(this.al||0)/max(sp,7),target=clamp(ay+err*4.2,-2.5,2.5);
        My+=clamp((target-yr)*7,-13,13)*this.Iy*drifting*A.drift;
      }else if(A.esp&&ofx>6&&!this.hand){
        const over=(yr-ref)*sign(ref||yr),b=abs(this.beta);
        if(b>.09||abs(yr-ref)>.32){const k=clamp((b-.07)*6,0,1);My+=clamp((ref-yr)*4.4,-6,6)*this.Iy*max(k,.35);this.espOn=1;}
        else this.espOn=max(0,this.espOn-dt*5);
      }else this.espOn=max(0,this.espOn-dt*5);
      if(this.hand&&sp>6&&drifting<.6)My+=this.steerIn*2.4*this.Iy*(1-drifting);
      if(abs(this.beta)>.95&&sp>5)My+=(this.beta>0?1:-1)*(abs(this.beta)-.95)*10*this.Iy*A.drift;
      My-=yr*this.Iy*(.18+.35*sstep(30,90,sp));
    }else if(inAir){
      const pv=w.x*lx+w.y*ly+w.z*lz,rv=w.x*fx+w.y*fy+w.z*fz,want=clamp(-Math.asin(clamp(v.y/max(sp3,8),-1,1))*.55,-.5,.5),pit=-Math.asin(clamp(fy,-1,1));
      const ap=((want-pit)*3.2-pv*2.3)*this.Ix,ar=(-Math.asin(clamp(ly,-1,1))*3.4-rv*2.4)*this.Iz;
      Tx+=lx*ap+fx*ar;Ty+=ly*ap+fy*ar;Tz+=lz*ap+fz*ar;My-=yr*this.Iy*.25;
    }
    Tx+=ux*My;Ty+=uy*My;Tz+=uz*My;
    if(!inAir){
      const pv=w.x*lx+w.y*ly+w.z*lz,rv=w.x*fx+w.y*fy+w.z*fz;
      Tx-=(lx*pv*this.Ix+fx*rv*this.Iz)*.9;Ty-=(ly*pv*this.Ix+fy*rv*this.Iz)*.9;Tz-=(lz*pv*this.Ix+fz*rv*this.Iz)*.9;
    }
    v.x+=Fx/M*dt;v.y+=Fy/M*dt;v.z+=Fz/M*dt;
    this.torque(Tx,Ty,Tz,dt);
    const afx=(Fx*fx+Fy*fy+Fz*fz)/M+GV*fy,afl=(Fx*lx+Fy*ly+Fz*lz)/M+GV*ly;
    this.ax+=(afx-this.ax)*min(1,dt*12);this.al+=(afl-this.al)*min(1,dt*12);
    if(cont>=3&&this.speed<1.4&&this.thr<.04){
      const k=min(1,dt*(this.brk>.1||this.hand||this.speed<.35?16:1.4)),vn=v.x*lx+v.y*ly+v.z*lz;
      v.x-=(v.x)*k;v.z-=(v.z)*k;w.y-=w.y*min(1,dt*10);
    }
    const wl=hypot(w.x,w.y,w.z);if(wl>7){const k=7/wl;w.x*=k;w.y*=k;w.z*=k;}
    p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt;
    const q=this.q,h=dt*.5,qx=q.x,qy=q.y,qz=q.z,qw=q.w;
    q.x+=h*(w.x*qw+w.y*qz-w.z*qy);q.y+=h*(w.y*qw+w.z*qx-w.x*qz);q.z+=h*(w.z*qw+w.x*qy-w.y*qx);q.w-=h*(w.x*qx+w.y*qy+w.z*qz);
    const ql=1/hypot(q.x,q.y,q.z,q.w);q.x*=ql;q.y*=ql;q.z*=ql;q.w*=ql;
    if(inAir){this.air+=dt;}
    else{if(this.air>.25)this.event('landed',this.air);this.air=0;}
    this.hitCool=max(0,this.hitCool-dt);
    this.mat();
    this.bodyContacts(dt);
    this.walls(dt);
    this.surface=ws[2].surf;this.road=ws[0].road||ws[2].road;
    if(m[4]<.35)this.flip+=dt;else this.flip=max(0,this.flip-dt*2);
    const wl2=waterAt(p.x,p.z);this.sub=clamp((wl2-(p.y-t.cgh))/.9,0,1);
    if(this.sub>0){const k=exp(-dt*this.sub*2.6);v.x*=k;v.z*=k;}
    if(!Number.isFinite(p.x+p.y+p.z+v.x+v.y+v.z+w.x+w.y+w.z+q.x))this.broken=true;
  }
  driftLogic(dt,cont){
    const A=this.assist,sp=abs(this.vf),b=abs(this.beta),s=this.in.steer;
    if(cont<2){this.drift=max(0,this.drift-dt*.8);return this.drift;}
    let want=0;
    if(this.vf>6){
      if(this.hand&&(abs(s)>.2||abs(this.steerIn)>.18)){if(this.drift<.15)this.driftDir=sign(abs(s)>.2?s:this.steerIn);want=1;}
      else if(this.drift>.02&&b>.10&&(this.thr>.22||abs(s)>.3)&&this.brk<.5)want=clamp((b-.06)*7,0,1)*clamp(.35+this.thr,0,1)*(abs(s)<.15&&this.thr<.6?0:1);
      else if(this.t.front<.5&&this.thr>.8&&b>.15&&abs(s)>.25&&this.t.drift){this.driftDir=-sign(this.beta);want=.9;}
    }
    if(this.drift>.1&&b>.12&&sign(-this.beta)!==this.driftDir)this.driftDir=-sign(this.beta);
    this.drift+=(want-this.drift)*min(1,dt*(want>this.drift?10:2.8));
    return this.drift<.01?0:this.drift;
  }
  bodyContacts(dt){
    const t=this.t,m=this.m,p=this.p,v=this.v,w=this.w,cg=t.cgh,z0=t.zf+.78-t.cgz,z1=t.zr-.78-t.cgz,c=t.clear;
    const top=(t.spec.roof||1.15)-cg;
    for(let k=0;k<12;k++){
      const low=k<8,sd=k%2?-1:1;
      const X=sd*(low?.72:.55),Y=low?(k<4?c+.05:c)-cg:top,Z=k<2?z0:k<4?z1:k<6?t.zf*.45-t.cgz:k<8?t.zr*.45-t.cgz:k<10?.35:-.75;
      const rx=m[0]*X+m[3]*Y+m[6]*Z,ry=m[1]*X+m[4]*Y+m[7]*Z,rz=m[2]*X+m[5]*Y+m[8]*Z,wx=p.x+rx,wy=p.y+ry,wz=p.z+rz;
      if(!low){
        const ce=ceilingAt(wx,wz,wy-.5);
        if(wy>ce){const vn=v.y+w.z*rx-w.x*rz,d=wy-ce;p.y-=min(d,.05);if(vn>0)this.applyImpulse(0,-vn*t.mass*.6,0,rx,ry,rz);}
      }
      if(wy>p.y+.9&&m[4]>.5)continue;
      const g=heightAt(wx,wz,wy+(low?.55:1)),d=g-wy;
      if(d<=0)continue;
      const vx=v.x+w.y*rz-w.z*ry,vy=v.y+w.z*rx-w.x*rz,vz=v.z+w.x*ry-w.y*rx;
      if(d>.6)continue;
      p.y+=min(d*.35,.03);
      if(vy<.4){
        const j=min((-vy+min(d*7,1.2))*t.mass*.26,t.mass*2.2),sp=hypot(vx,vz),fr=min(j*.28,sp*t.mass*.02);
        this.applyImpulse(sp>.1?-vx/sp*fr:0,j,sp>.1?-vz/sp*fr:0,rx,ry,rz);
        if(vy<-.7||sp>9)this.event('scrape',clamp(-vy/7+sp/120,0,1),wx,g,wz);
      }
    }
  }
  walls(dt){
    const t=this.t,m=this.m,p=this.p,v=this.v,w=this.w,base=p.y-t.cgh;
    const ln=(t.zf-t.zr)/2+.02,mid=(t.zf+t.zr)/2-t.cgz,R=.95+(t.tr-.84)*.8;
    for(let k=0;k<3;k++){
      const o=mid+(1-k)*ln,ox=m[6]*o,oz=m[8]*o,oy=m[7]*o;
      const H=pushOut(p.x+ox,p.z+oz,R,base+oy,base+oy+1.1,hitsOut);
      for(let q=0;q<H.n;q++){
        const h=H.list[q],pen=min(h.pen,.4);
        p.x+=h.nx*pen;p.z+=h.nz*pen;
        const rx=ox-h.nx*R*.85,rz=oz-h.nz*R*.85,vx=v.x+w.y*rz,vz=v.z-w.y*rx,vn=vx*h.nx+vz*h.nz;
        if(vn>=0)continue;
        const c=rx*h.nz-rz*h.nx,K=1/t.mass+c*c/this.Iy,rest=vn<-4?.22:.05,j=-(1+rest)*vn/K,tx=-h.nz,tz=h.nx,vt=vx*tx+vz*tz,jt=clamp(-vt/K*.35,-j*.22,j*.22);
        v.x+=(h.nx*j+tx*jt)/t.mass;v.z+=(h.nz*j+tz*jt)/t.mass;
        w.y+=clamp((rz*(h.nx*j+tx*jt)-rx*(h.nz*j+tz*jt))/this.Iy,-2.4,2.4);
        const s=-vn;
        if(s>1.5&&this.hitCool<=0){this.hitCool=.16;this.event('hit',clamp(s/22,0,1),p.x+rx,p.y-.05,p.z+rz,h.kind);}
        else if(abs(vt)>8)this.event('grind',clamp(abs(vt)/50,0,1),p.x+rx,p.y-.05,p.z+rz,h.kind);
      }
    }
  }
}
export const curve=r=>r<1?r*(1.5-.5*r*r):1-.23*(1-exp(-(r-1)*.75));
