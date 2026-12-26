import {Vehicle,STEP} from '../src/physics/vehicle.js';
import {CARS} from '../src/vehicles/specs.js';
import {derive,performance as perf} from '../src/customization/tuning.js';
import {near,world,key} from '../src/world/ground.js';
import {nodePos,fd,S,warp} from '../src/world/layout.js';
import {ROAD,roadHits} from '../src/world/roads.js';
const assert=(c,m)=>{if(!c)throw new Error(m);};
const f=(v,n=1)=>v.toFixed(n);
const run=(c,s,fn)=>{for(let i=0;i<s/STEP;i++){c.save();c.step(STEP);if(c.broken)throw new Error(c.t.spec.id+' NaN');fn?.(i*STEP,c);}};
near.surf=[];near.col=[];
const FLAT={x:0,z:0};
{const r=ROAD.kuzey;let b=0,m=1e9;for(let i=60;i<r.n-160;i++){let k=0;for(let q=0;q<120;q++)k=Math.max(k,Math.abs(r.CV[i+q])+Math.abs(r.Y[i+q+1]-r.Y[i+q])/4*.4);if(r.TN[i]||r.BR[i])k+=1;if(k<m){m=k;b=i;}}FLAT.i=b;}
const put=(c,yawOff=0,v=0,lat=5)=>{const r=ROAD.kuzey,i=FLAT.i;c.reset(r.X[i]+lat*r.TZ[i],r.Y[i],r.Z[i]-lat*r.TX[i],Math.atan2(r.TX[i],r.TZ[i])+yawOff);const yw=c.yaw;c.v.x=Math.sin(yw)*v;c.v.z=Math.cos(yw)*v;for(const w of c.wheels)w.om=v/w.R;let g=1;while(g<c.t.gears.length&&v/c.t.rr*c.t.gears[g-1]*c.t.final*9.55>c.t.redline*.95)g++;c.gear=g;return yw;};
Deno.test('durağan araç yerinde ve düz durur',()=>{
  for(const s of CARS){const c=new Vehicle(derive(s));put(c);run(c,2);const y=c.p.y-c.t.cgh,g=c.wheels.reduce((a,w)=>a+w.gy,0)/4;
    assert(c.wheels.every(w=>w.contact),s.id+' temas yok');assert(Math.abs(y-g)<.03,s.id+' yükseklik '+f(y-g,3));assert(c.speed<.05,s.id+' kayıyor '+f(c.speed,2));}
});
Deno.test('hızlanma, son hız ve fren',()=>{
  for(const s of CARS){
    const c=new Vehicle(derive(s));put(c);run(c,.5);c.in.throttle=1;let t100=0,vmax=0;
    run(c,14,(t)=>{if(!t100&&c.vf>27.78)t100=t;vmax=Math.max(vmax,c.vf);const r=ROAD.kuzey;steerTo(c,r);});
    const P=perf(s),yaw0=put(c,0,27.78);c.in.throttle=0;c.in.brake=1;const x0=c.p.x,z0=c.p.z;let d=0,st=0;run(c,5,()=>{if(c.speed<.6)st=1;if(!st)d=Math.hypot(c.p.x-x0,c.p.z-z0);});c.in.brake=0;
    console.log(s.id.padEnd(10),'0-100',f(t100,2),'(tahmin',f(P.t100,2)+')','14sn',f(vmax*3.6,0),'son hız',f(P.top,0),'fren100',f(d,1),'m','hp',f(P.power,0));
    assert(t100>1.5&&t100<9,s.id+' 0-100 '+t100);assert(d>20&&d<60,s.id+' fren '+d);
  }
});
function steerTo(c,r){let b=0,m=1e18;for(let i=Math.max(0,(c.ri||FLAT.i)-20);i<Math.min(r.n,(c.ri||FLAT.i)+60);i++){const q=(r.X[i]-c.p.x)**2+(r.Z[i]-c.p.z)**2;if(q<m){m=q;b=i;}}c.ri=b;const k=Math.min(r.n-1,b+4+Math.floor(c.speed*.12)),tx=r.X[k]+5*r.TZ[k]-c.p.x,tz=r.Z[k]-5*r.TX[k]-c.p.z;let a=Math.atan2(tx,tz)-c.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));c.in.analog=true;c.in.steer=Math.max(-1,Math.min(1,a*4));}
Deno.test('yüksek hızda kısa direksiyon dokunuşu aracı savurmaz',()=>{
  for(const s of CARS)for(const kmh of[150,250]){
    const c=new Vehicle(derive(s)),y0=put(c,0,kmh/3.6,0);c.in.throttle=.4;run(c,.3);c.in.steer=1;run(c,.12);c.in.steer=0;let bm=0;run(c,1.5,()=>bm=Math.max(bm,Math.abs(c.beta)));
    const dy=Math.abs(Math.atan2(Math.sin(c.yaw-y0),Math.cos(c.yaw-y0)))*57.3;
    if(kmh===250)console.log(s.id.padEnd(10),kmh,'yön',f(dy,2)+'°','kayma',f(bm*57.3,2)+'°');
    assert(dy<9,s.id+' '+kmh+' yön '+f(dy));assert(bm<.12,s.id+' '+kmh+' kayma '+f(bm,3));
  }
});
Deno.test('yüksek hızda tam direksiyon kontrol edilebilir',()=>{
  for(const s of CARS){
    const c=new Vehicle(derive(s));put(c,0,50,0);c.in.throttle=.5;c.in.steer=1;let bm=0,g=0,out=0;run(c,2.0,()=>{const q=roadHits(c.p.x,c.p.z,0,[]).find(h=>h.road.id==='kuzey');if(!q||q.d>9.5)out=1;if(out)return;bm=Math.max(bm,Math.abs(c.beta));g=Math.max(g,Math.abs(c.al)/9.81);});
    console.log(s.id.padEnd(10),'180 km/sa tam direksiyon: yanal',f(g,2)+'g','kayma',f(bm*57.3)+'°');
    assert(bm<.45,s.id+' spin '+f(bm,2));
  }
});
Deno.test('el freniyle drift başlar, sürer ve toparlanır',()=>{
  for(const s of CARS){
    const c=new Vehicle(derive(s));put(c,-.12,24,0);c.in.throttle=1;c.in.steer=1;c.in.hand=1;run(c,.55);c.in.hand=0;let on=0,mx=0;run(c,1.6,()=>{if(Math.abs(c.beta)>.17)on+=STEP;mx=Math.max(mx,Math.abs(c.beta));});
    c.in.steer=0;c.in.throttle=.3;let end=0;run(c,1.6);end=Math.abs(c.beta);
    console.log(s.id.padEnd(10),'drift süresi',f(on,2),'azami açı',f(mx*57.3)+'°','toparlanma',f(end*57.3)+'°');
    assert(mx<1.5,s.id+' spin');assert(end<.2,s.id+' toparlanmadı '+f(end,2));
  }
});
Deno.test('rampadan atlayışta tekerlekler gövde sınırında kalır, iniş takılmaz',()=>{
  const [x0,z0]=[0,0];
  for(const s of CARS){
    const c=new Vehicle(derive(s)),i=1,gx=i*S+3,gz=90,[X,Z]=warp(gx,gz);
    near.surf=[{x0:gx-8,x1:gx+8,z0:gz+30,z1:gz+50,F:{ox:gx,oz:gz,c:1,s:0},t:'k',a:30,len:20,H:3}];
    const yaw=Math.atan2(fd(gz),1);c.reset(X,0,Z,yaw);c.v.x=Math.sin(yaw)*30;c.v.z=Math.cos(yaw)*30;for(const w of c.wheels)w.om=30/w.R;c.gear=3;
    let air=0,maxL=0,minL=9,dv=0,pv=30,hi=0,min=1e9,drop=0;
    run(c,3.4,()=>{if(c.contacts===0){air+=STEP;dv=Math.max(dv,Math.abs(c.speed-pv));for(const w of c.wheels){maxL=Math.max(maxL,w.L/w.Lm);}}pv=c.speed;hi=Math.max(hi,c.p.y);for(const w of c.wheels)minL=Math.min(minL,w.L);min=Math.min(min,c.p.y-c.t.cgh);});
    console.log(s.id.padEnd(10),'havada',f(air,2)+'s','tepe',f(hi-c.t.cgh,2)+'m','ani hız kaybı',f(dv,3),'inişte en alçak',f(min,3),'son hız',f(c.speed*3.6,0));
    assert(air>.5,s.id+' uçmadı '+air);assert(dv<.3,s.id+' havada takıldı');assert(minL>=0&&maxL<=1.0001,s.id+' süspansiyon sınırı');assert(min>-c.t.clear-.012,s.id+' zemine girdi '+min);assert(c.m[4]>.9,s.id+' devrildi');
  }
  near.surf=[];
});
Deno.test('üst yolun altından geçiş ve altında zıplama',()=>{
  const c=new Vehicle(derive(CARS[0])),[X,Z]=warp(0,60);const yaw=Math.atan2(fd(60),1);
  c.reset(X,0,Z,yaw);c.v.x=Math.sin(yaw)*30;c.v.z=Math.cos(yaw)*30;c.v.y=8;let hi=0;run(c,2.5,()=>hi=Math.max(hi,c.p.y));
  console.log('alttan zıplama tepe',f(hi,2));assert(hi<8.2,'üst yola ışınlandı '+hi);assert(c.p.y<1.5,'yere inmedi');
  c.reset(X,9.2,Z,yaw);c.v.x=Math.sin(yaw)*30;c.v.z=Math.cos(yaw)*30;run(c,1);assert(Math.abs(c.p.y-c.t.cgh-9.2)<.1,'üst yolda duramadı '+c.p.y);
});
Deno.test('kare hızından bağımsızlık',()=>{
  const go=fps=>{const c=new Vehicle(derive(CARS[4]));put(c,0,20,0);c.in.throttle=1;c.in.steer=.4;let acc=0;for(let k=0;k<fps*2;k++){acc+=1/fps;while(acc>=STEP-1e-9){c.step(STEP);acc-=STEP;}}return c.p;};
  const a=go(30),b=go(240);const d=Math.hypot(a.x-b.x,a.z-b.z);console.log('30/240 FPS konum farkı',f(d,3)+'m');assert(d<.25,'fark '+d);
});
const duz=(s,kmh,islak=0)=>{
  near.col=[];near.surf=[{x0:-1e6,x1:1e6,z0:-1e6,z1:1e6,F:{ox:0,oz:0,c:1,s:0},t:'r',a:-1e7,len:1,H:2}];
  const c=new Vehicle(derive(s)),v=kmh/3.6;c.wetness=islak;c.reset(0,2,-9000,.3);c.v.x=Math.sin(.3)*v;c.v.z=Math.cos(.3)*v;for(const w of c.wheels)w.om=v/w.R;
  let g=1;while(g<c.t.gears.length&&v/c.wheels[2].R*c.t.gears[g-1]*c.t.final*9.55>c.t.redline*.7)g++;c.gear=g;c.in.throttle=.3;run(c,.3);assert(c.contacts===4,s.id+' zeminde değil');return c;
};
Deno.test('klavye direksiyonu yumuşak başlar, basılı tutunca kademeli açılır',()=>{
  for(const s of CARS)for(const k of[70,160]){
    const a=duz(s,k),y=a.yaw;a.in.steer=1;run(a,.3);a.in.steer=0;run(a,.8);const dokunus=Math.abs(a.yaw-y)*57.3;
    const b=duz(s,k),z=b.yaw;b.in.steer=1;run(b,1.5);const basili=Math.abs(b.yaw-z)*57.3;
    if(k===70)console.log(s.id.padEnd(10),'0,3 sn dokunuş',f(dokunus)+'°','1,5 sn basılı',f(basili)+'°');
    assert(dokunus>1&&dokunus<6,s.id+' '+k+' dokunuş '+f(dokunus));assert(basili>12,s.id+' '+k+' dönmüyor '+f(basili));assert(Math.abs(b.beta)<.26,s.id+' '+k+' kayıyor');
  }
  near.surf=[];
});
Deno.test('en yüksek hızlarda direksiyon cevap verir ama savurmaz',()=>{
  for(const s of CARS){const top=perf(s).top;for(const k of[top*.8,top*.97]){
    const a=duz(s,k),y=a.yaw;a.in.throttle=1;a.in.steer=1;run(a,.3);a.in.steer=0;run(a,.8);const d=Math.abs(a.yaw-y)*57.3;
    const b=duz(s,k),z=b.yaw;b.in.throttle=1;b.in.steer=1;let m=0;run(b,1.5,()=>m=Math.max(m,Math.abs(b.beta)*57.3));const h=Math.abs(b.yaw-z)*57.3;b.in.steer=0;run(b,1.5);
    console.log(s.id.padEnd(10),f(k,0)+' km/sa','0,3 sn',f(d)+'°','1,5 sn',f(h)+'°','kayma',f(m)+'°');
    assert(d>1.8&&d<7,s.id+' dokunuş '+f(d));assert(h>10,s.id+' dönmüyor '+f(h));assert(m<14,s.id+' kayıyor '+f(m));assert(Math.abs(b.beta)<.05,s.id+' toparlanmadı');
  }}
  near.surf=[];
});
Deno.test('drift kolay başlar, açısı sınırlı kalır, ters kırınca yön değiştirir, çabuk toparlanır',()=>{
  for(const s of CARS)for(const islak of[0,.9]){
    const c=duz(s,80,islak);c.in.throttle=1;c.in.steer=1;run(c,.2);c.in.hand=1;let mx=0,t0=0;const w=(t)=>{const b=Math.abs(c.beta)*57.3;mx=Math.max(mx,b);if(!t0&&b>12)t0=1;};
    run(c,.3,w);c.in.hand=0;run(c,1.5,w);const a=c.beta*57.3;c.in.steer=-1;run(c,1.2,w);const b=c.beta*57.3;c.in.steer=0;c.in.throttle=.3;run(c,1.2);const son=Math.abs(c.beta)*57.3;
    console.log(s.id.padEnd(10),islak?'ıslak':'kuru ','drift',f(a)+'°','ters',f(b)+'°','en büyük',f(mx)+'°','toparlanma sonrası',f(son)+'°');
    assert(Math.abs(a)>18&&Math.abs(a)<50,s.id+' açı '+f(a));assert(a*b<0&&Math.abs(b)>12,s.id+' yön değiştirmedi '+f(b));assert(mx<60,s.id+' savruldu '+f(mx));assert(son<8,s.id+' toparlanmadı '+f(son));
  }
  near.surf=[];
});
