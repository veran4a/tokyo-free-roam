export const YARDIM=`(async()=>{
const I=async p=>import(new URL('src/'+p,location.href).href);
const [ap,rn,gps,dr,ground,layout,roads,bench,places,tr,brk,cfg,sv,wt]=await Promise.all(['core/autopilot.js','world/roadnet.js','core/gps.js','core/drift.js','world/ground.js','world/layout.js','world/roads.js','core/benchmark.js','core/places.js','traffic/traffic.js','world/breakables.js','customization/config.js','core/save.js','world/stream.js'].map(I));
const wait=ms=>new Promise(r=>setTimeout(r,ms)),v=()=>G.vehicle;
const T=window.T={ap,rn,gps,dr,ground,layout,roads,bench,places,tr,brk,cfg,sv,wt,wait,
kmh:()=>v().vf*3.6,
home(){game.RT.auto=null;game.RT.onFrame=null;const d=document.querySelector('dialog[open]');if(d)d.close();go('home');G.settings.traffic=0;tr.clearTraffic();G.settings.manual=false;},
deck(z=-700){const w=layout.warp(4*180+4.8,z);return{x:w[0],z:w[1],y:layout.DY+.4,yaw:Math.atan2(layout.fd(z),1)};},
async put(p){G.settings.traffic=0;tr.clearTraffic();await travel(p,'');drive();await wait(250);},
road(id,f){const r=roads.ROAD[id],i=Math.floor(r.n*f);return game.nearestRoad(r.X[i],r.Z[i],Math.atan2(r.TX[i],r.TZ[i]));},
async watch(sec,f){const t0=performance.now();let last=t0;while(performance.now()-t0<sec*1000){await new Promise(r=>requestAnimationFrame(r));const n=performance.now();if(f(n-last,(n-t0)/1000)===false)break;last=n;}},
async route(to,speed,sec,each){const r=rn.findRoute({x:v().p.x,y:v().p.y,z:v().p.z,yaw:v().yaw},to);if(!r)return null;let left=r.len;game.RT.auto=(dt,c)=>{left=ap.autopilot(c,r,{v:speed});};await T.watch(sec,(ms,t)=>{each?.(ms,t,r);if(left<15)return false;});game.RT.auto=null;return{r,left};}
};return 1;})()`;
const click=t=>`[...document.querySelectorAll('.screen.in button')].find(q=>q.textContent.trim()==='${t}').click()`;
export const SENARYO={
  async acilis({ev,ok,log,wait,press}){
    const items=await ev(`[...document.querySelectorAll('.home .item')].slice(0,9).map(q=>q.textContent)`);
    ok(items.join()==='Devam Et,Serbest Sürüş,Araç Seçimi,Garaj,Modifiye,Dünya Haritası,Fotoğraf Modu,Ayarlar,Performans Testi','ana menü '+items);
    const want={'Serbest Sürüş':'setup','Araç Seçimi':'cars',Garaj:'garage',Modifiye:'tune','Dünya Haritası':'map','Fotoğraf Modu':'photo',Ayarlar:'settings','Performans Testi':'bench'};
    for(const k in want){await ev(click(k));await wait(260);ok(await ev('document.body.dataset.screen')===want[k],k+' açılmadı');await press('Escape');await wait(260);ok(await ev('document.body.dataset.screen')==='home',k+' ekranından geri dönülmedi');}
    await ev(click('Devam Et'));await wait(500);ok(await ev('G.mode')==='drive','Devam Et');
    await press('Escape');await wait(250);ok(await ev('document.body.dataset.screen')==='pause','duraklatma');await press('Escape');await wait(250);ok(await ev('G.mode')==='drive','duraklatmadan dönüş');
    log('9 menü öğesi ve geri dönüşleri çalışıyor');
  },
  async surus({b,ev,ok,log,wait,press,shot}){
    await ev('T.put(T.deck(-900))');
    await b.key('keyDown','KeyW');await wait(3000);const a=await ev('T.kmh()');ok(a>90,'3 sn sonunda hız '+a);
    for(let k=0;k<60&&await ev('T.kmh()')<250;k++)await wait(100);
    const v0=await ev('T.kmh()');await shot('hizli');
    await ev(`(()=>{const c=G.vehicle,v=c.speed,g=c.gear,om=c.wheels.map(w=>w.om);game.placeCar(T.deck(-900),true);c.v.x=Math.sin(c.yaw)*v;c.v.z=Math.cos(c.yaw)*v;c.gear=g;c.wheels.forEach((w,i)=>w.om=om[i]);})()`);
    await ev(`window.Y0=G.vehicle.yaw;window.mb=0;window.mk=0;window.carp='';window.tt=0;T.watch(1.6,ms=>{tt+=ms;if(!carp&&G.vehicle.hitCool>0)carp=(tt/1000).toFixed(2)+' sn, o ana kadar yön '+(mk*57.3).toFixed(1)+'°';mb=Math.max(mb,Math.abs(G.vehicle.beta));mk=Math.max(mk,Math.abs(G.vehicle.yaw-Y0));});1`);
    await press('KeyA',90);await wait(1650);
    const t=await ev('[mk*57.3,mb*57.3,T.kmh()]');const carp=await ev('carp');if(carp)log('duvara çarptı: '+carp);log(`250 km/sa kısa dokunuş: yön ${t[0].toFixed(1)}°, kayma ${t[1].toFixed(1)}°`);
    ok(v0>200&&t[2]>200,'yüksek hıza ulaşılmadı '+v0);ok(!carp,'ölçüm sırasında duvara çarptı');ok(t[0]<6&&t[1]<4,'kısa dokunuşta savruldu');
    await b.key('keyUp','KeyW');const s=await ev('[G.vehicle.p.x,G.vehicle.p.z,T.kmh()]');await b.key('keyDown','KeyS');
    for(let k=0;k<120&&await ev('T.kmh()')>3;k++)await wait(60);await b.key('keyUp','KeyS');
    const e=await ev('[G.vehicle.p.x,G.vehicle.p.z]'),d=Math.hypot(e[0]-s[0],e[1]-s[1]);log(`${s[2].toFixed(0)} km/sa'ten duruş ${d.toFixed(0)} m`);ok(d<360,'fren mesafesi '+d);
  },
  async viraj({b,ev,ok,log,wait}){
    await ev('T.put(T.deck(-900))');await b.key('keyDown','KeyW');for(let k=0;k<90&&await ev('T.kmh()')<180;k++)await wait(60);
    const r=await ev(`(async()=>{let mb=0,ml=0;const y=G.vehicle.yaw;const s=G.settings.steerSens;await 0;return[y];})()`);
    await b.key('keyDown','KeyA');await wait(380);await b.key('keyUp','KeyA');await b.key('keyDown','KeyD');await wait(420);await b.key('keyUp','KeyD');await wait(900);
    const q=await ev('[Math.abs(G.vehicle.beta)*57.3,T.kmh(),G.vehicle.m[4]]');await b.key('keyUp','KeyW');log(`180 km/sa şerit değişimi sonrası kayma ${q[0].toFixed(1)}°, hız ${q[1].toFixed(0)}`);ok(q[0]<8&&q[2]>.95,'şerit değiştirirken kontrol kayboldu');
  },
  async drift({b,ev,ok,log,wait,shot}){
    await ev(`game.selectCar('tsubame');T.put(T.road('kuzey',.12))`);await b.key('keyDown','KeyW');for(let k=0;k<90&&await ev('T.kmh()')<95;k++)await wait(50);
    await ev(`window.D={a:0,s:0,sm:0};T.watch(5,()=>{D.a=Math.max(D.a,Math.abs(T.dr.drift.angle));D.s=Math.max(D.s,T.dr.drift.score);for(const w of G.vehicle.wheels)D.sm=Math.max(D.sm,w.smoke||0);});1`);
    await b.key('keyDown','KeyA');await b.key('keyDown','Space');await wait(420);await b.key('keyUp','Space');await wait(900);await shot('kayma');await b.key('keyUp','KeyA');await b.key('keyDown','KeyD');await wait(450);await b.key('keyUp','KeyD');await wait(2200);await b.key('keyUp','KeyW');
    const r=await ev('({...D,rec:G.stats.bestDrift,b:G.vehicle.beta*57.3,up:G.vehicle.m[4]})');log(`en büyük açı ${r.a.toFixed(0)}°, puan ${r.s.toFixed(0)}, sonunda ${r.b.toFixed(0)}°`);
    ok(r.a>16,'drift başlamadı');ok(r.s>100,'puan yok');ok(r.sm>.15,'duman yok');ok(r.up>.9,'devrildi');await ev(`game.selectCar('kurenai')`);
  },
  async nitro({b,ev,ok,log,wait,shot}){
    await ev('T.put(T.deck(-900))');await b.key('keyDown','KeyW');
    const f=await ev(`(async()=>{let on=0,n=0;await T.watch(5,()=>{n++;if(G.car.flames.some(f=>f.visible))on++;});return on/n;})()`);
    await b.key('keyDown','ShiftLeft');await wait(700);await shot('nitro');const c=await ev('[G.vehicle.nitro,G.vehicle.nosOn,G.car.flames[0].material.uniforms.uK.value]');await b.key('keyUp','ShiftLeft');await b.key('keyUp','KeyW');
    const r=await ev(`(async()=>{const o=[];for(const nos of[0,1]){await T.put(T.deck(-900));game.RT.auto=(d,v)=>{v.in.throttle=1;v.in.brake=0;v.in.steer=0;v.in.nitro=0;};await T.watch(9,()=>T.kmh()<140);const a=T.kmh(),t=G.time;game.RT.auto=(d,v)=>{v.in.throttle=1;v.in.nitro=nos;};await T.watch(5,()=>G.time-t<2);o.push(T.kmh()-a);game.RT.auto=null;}return o;})()`);
    log(`normal hızlanmada alevli kare oranı %${(f*100).toFixed(0)}; 140 km/sa'ten 2 saniyede nitrosuz +${r[0].toFixed(0)}, nitroyla +${r[1].toFixed(0)} km/sa`);ok(f<.12,'sürekli alev '+f);ok(r[1]>r[0]*1.15,'nitro itmiyor');ok(c[1]&&c[0]<1,'nitro bitmiyor');ok(c[2]<.5,'alev büyük');
  },
  async ucus({ev,ok,log,shot,wait}){
    await ev('T.put(T.road("kuzey",.12))');
    const r=await ev(`(async()=>{const c=G.vehicle;const f=[c.m[6],c.m[8]];c.v.x=f[0]*38;c.v.z=f[1]*38;c.v.y=8;let air=0,min=9,mL=9,ML=0,vh=null,dv=0,land=0;await T.watch(4,(ms)=>{const s=Math.hypot(c.v.x,c.v.z);if(c.contacts===0){air+=ms;if(vh!==null)dv=Math.max(dv,Math.abs(s-vh));vh=s;}else{vh=null;if(air>300)land=1;}for(const w of c.wheels){mL=Math.min(mL,w.L);ML=Math.max(ML,w.L);}const g=T.ground.heightAt(c.p.x,c.p.z,c.p.y+.3);min=Math.min(min,c.p.y-c.t.cgh-g);});return{air:air/1000,dv,mL,ML,min,land,up:c.m[4],v:Math.hypot(c.v.x,c.v.z)*3.6};})()`);
    log(`havada ${r.air.toFixed(2)} sn, kare başına en büyük yatay hız kaybı ${r.dv.toFixed(2)} m/s, süspansiyon ${r.mL.toFixed(2)}–${r.ML.toFixed(2)}, iniş sonrası ${r.v.toFixed(0)} km/sa`);
    ok(r.air>.8,'uçmadı');ok(r.dv<.5,'havada takıldı');ok(r.mL>=0&&r.ML<1.01,'süspansiyon sınırı aşıldı');ok(r.min>-.25,'yere battı '+r.min);ok(r.up>.9&&r.land,'düzgün inmedi');
  },
  async rampa({ev,ok,log,shot}){
    const r=await ev(`(async()=>{const L=T.layout,S=180;let e=null;const w=L.warp(4*S+16,2*S);G.settings.traffic=0;await T.put({...T.deck(-500),y:.1});G.vehicle.p.y=G.vehicle.t.cgh+.05;const y0=T.ground.heightAt(G.vehicle.p.x,G.vehicle.p.z,1.2);const d=T.deck(260);const q=await T.route({x:d.x,z:d.z,y:L.DY},24,42,()=>{});let hi=G.vehicle.p.y,mis=0;return{y0,hi,left:q?.left,len:q?.r.len,on:G.vehicle.contacts,ramp:q?.r.steps.some(s=>s.kind==='ramp')};})()`);
    log('zeminden üst yola',r);ok(r.ramp,'rota rampayı kullanmadı');ok(r.hi>8.5&&r.left<40,'üst yola çıkılamadı');ok(Math.abs(r.y0)<1,'alt yol yüksekliği');
  },
  async atlama({ev,ok,log,shot}){
    const r=await ev(`(async()=>{const L=T.layout,S=L.S,o={};G.settings.traffic=0;const f=[];for(let i=-14;i<15;i++)for(let j=-14;j<L.CITY_J-1;j++){const k=L.kickerAt(i,j,0);if(k&&!L.isEX(i))f.push([i,j,k]);}
      const c=G.vehicle;for(const [ad,mega,hiz] of[['kucuk',false,25],['buyuk',true,36],['buyukYavas',true,17]]){const q=f.filter(z=>!!z[2].mega===mega).sort((a,b)=>Math.abs(a[0])+Math.abs(a[1])-Math.abs(b[0])-Math.abs(b[1]))[0];if(!q){o[ad]=null;continue;}
        const [i,j,k]=q,sd=k.side<0?-1:1,l=L.hwX(i)>10?6:4.6,a0=mega?72:84,len=mega?25:12,at=a=>{const x=i*S+sd*l,z=sd>0?j*S+a:j*S+S-a,w=L.warp(x,z);return{x:w[0],z:w[1],yaw:Math.atan2(L.fd(z)*sd,sd)};};
        const b=at(a0-22);await T.put({x:b.x,z:b.z,y:.1,yaw:b.yaw});await T.wait(700);const e=at(a0+len*.5);const yaw=Math.atan2(e.x-c.p.x,e.z-c.p.z);game.placeCar({x:b.x,z:b.z,y:.1,yaw},true);await T.wait(300);c.v.x=Math.sin(yaw)*hiz;c.v.z=Math.cos(yaw)*hiz;
        let air=0,run=0,hi=0,min=9,vh=null,dv=0,mL=9,ML=0,step=0,py=c.p.y;await T.watch(7,ms=>{const v=Math.hypot(c.v.x,c.v.z),h=c.p.y-c.t.cgh;hi=Math.max(hi,h);step=Math.max(step,Math.abs(c.p.y-py));py=c.p.y;if(c.contacts===0){run+=ms;air=Math.max(air,run);if(vh!==null)dv=Math.max(dv,Math.abs(v-vh));vh=v;}else{run=0;vh=null;}for(const w of c.wheels){mL=Math.min(mL,w.L);ML=Math.max(ML,w.L);}min=Math.min(min,h-T.ground.heightAt(c.p.x,c.p.z,c.p.y+.3));});
        o[ad]={hava:+(air/1000).toFixed(2),tepe:+hi.toFixed(2),kayip:+dv.toFixed(2),adim:+step.toFixed(2),alt:+min.toFixed(2),sus:[+mL.toFixed(2),+ML.toFixed(2)],son:+(c.p.y-c.t.cgh).toFixed(2),dik:+c.m[4].toFixed(2),hiz:Math.round(Math.hypot(c.v.x,c.v.z)*3.6)};}
      return o;})()`);
    await shot('atlama');log('rampa',r);for(const k of['kucuk','buyuk','buyukYavas']){const q=r[k];ok(q,k+' rampa bulunamadı');ok(q.hava>.25,k+' havalanmadı');ok(q.kayip<.6,k+' havada takıldı');ok(q.adim<1.2&&q.son<1,k+' üst yola sıçradı');ok(q.alt>-.3,k+' yere battı');ok(q.sus[0]>=0&&q.sus[1]<1.01,k+' süspansiyon');ok(q.dik>.85,k+' devrildi');}
  },
  async kopru({ev,ok,log,shot,wait}){
    const r=await ev(`(async()=>{await T.put({...T.deck(-500),y:.1});G.settings.traffic=0;const c=G.vehicle;c.v.y=9;let hi=0,lo=99;await T.watch(2.2,()=>{hi=Math.max(hi,c.p.y);});const a=c.p.y;await T.put(T.deck(-500));await T.watch(1,()=>{lo=Math.min(lo,c.p.y);});return{hi,a,lo};})()`);await shot('ust');
    log(`altta zıplama tepesi ${r.hi.toFixed(2)} m, sonra ${r.a.toFixed(2)} m; üstte en alçak ${r.lo.toFixed(2)} m`);ok(r.hi<8.4&&r.a<1.5,'üst yola ışınlandı');ok(r.lo>9,'üst yoldan düştü');
  },
  async kirma({ev,ok,log,shot,wait}){
    const r=await ev(`(async()=>{const out={};const kinds=['fence','sign','cone','barrier','bin','rail'];const {PROP,PROPS}=await import(new URL('src/world/prop-types.js',location.href).href);
      const at=[T.road('koy',.5),game.START[0][2](),T.road('sahil',.4),T.road('orman',.4)];
      for(const p of at){await T.put(p);const c=G.vehicle,seen=new Set();
        const all=[];for(const s of[T.ground.world.city,T.ground.world.tiles])for(const o of s.values())for(let k=0;k<o.props.length;k+=5)all.push([PROPS[o.props[k]].id,o.props[k+1],o.props[k+2],o.props[k+3],Math.hypot(o.props[k+1]-c.p.x,o.props[k+3]-c.p.z)]);
        for(const id of PROPS.map(q=>q.id)){if(out[id])continue;const q=all.filter(o=>o[0]===id&&o[4]<260).sort((a,b)=>a[4]-b[4])[0];if(!q)continue;
          const n=G.stats.broken,yaw=Math.random()*6;let ok=0,v0=16,dv=0;
          for(let k=0;k<6&&!ok;k++){const y=k*1.05;const sx=q[1]-Math.sin(y)*7,sz=q[3]-Math.cos(y)*7;game.placeCar({x:sx,z:sz,y:q[2]+.3,yaw:y},true);await T.wait(260);c.v.x=Math.sin(y)*v0;c.v.z=Math.cos(y)*v0;await T.watch(.75,()=>{});if(G.stats.broken>n){ok=1;dv=v0-Math.hypot(c.v.x,c.v.z);}}
          out[id]=ok?+dv.toFixed(1):-1;}
      }return out;})()`);
    await shot('kirik');log('tür → 58 km/sa çarpmada hız kaybı (m/s)',r);ok(Object.keys(r).length>=7,'çok az tür bulundu');const f=Object.entries(r).filter(q=>q[1]===-1);ok(!f.length,'kırılmadı: '+f.map(q=>q[0]));
  },
  async gecis({ev,ok,log,shot}){
    const r=await ev(`(async()=>{const L=T.layout;const w=L.warp(1*180+4,5*180);await T.put({x:w[0],z:w[1],y:.1,yaw:0});const g=T.places.PLACES.find(p=>p.area==='orman'),F=[],reg=new Set();let gap=0,off=0,drop=0;const c=G.vehicle;const q=await T.route(g,26,50,(ms)=>{F.push(ms);reg.add(game.RT.region);if(c.p.y-c.t.cgh<T.ground.heightAt(c.p.x,c.p.z,c.p.y+.4)-.4)drop++;});F.sort((a,b)=>b-a);return{reg:[...reg],left:q?.left,len:q?.r.len,max:F[0],p99:F[F.length*.01|0],n:F.length,drop,load:T.wt.stats};})()`);
    await shot('orman');log(`${r.reg.join(' → ')}; ${r.len.toFixed(0)} m rota; kare %99 ${r.p99.toFixed(1)} ms, en uzun ${r.max.toFixed(1)} ms`);ok(r.reg.length>1,'bölge değişmedi');ok(r.left<60||r.left<r.len-900,'ilerlemedi '+r.left);ok(!r.drop,'zemine battı');
  },
  async trafik({ev,ok,log,wait,shot}){
    await ev('T.put(game.START[0][2]())');const a=await ev('T.tr.trafficCars.length');const n=[a];
    for(const k of[1,2,3]){await ev(`G.settings.traffic=${k};T.tr.clearTraffic();T.wait(3500)`);n.push(await ev('T.tr.trafficCars.length'));}
    await shot('yogun');const types=await ev('new Set(T.tr.trafficCars.map(c=>c.type)).size');log('yok/az/normal/yoğun araç sayısı '+n.join('/')+', tür '+types);ok(n[0]===0&&n[1]>8&&n[2]>n[1]&&n[3]>n[2],'yoğunluk');ok(types>=6,'tür çeşidi');
    const h=await ev(`(async()=>{const c=G.vehicle;let t=null,imp=0;const {on}=await import(new URL('src/core/state.js',location.href).href);on('crash',()=>imp++);t=T.tr.trafficCars.slice().sort((a,b)=>Math.hypot(a.x-c.p.x,a.z-c.p.z)-Math.hypot(b.x-c.p.x,b.z-c.p.z))[0];const y=t.yaw??0;c.reset(t.x-Math.sin(y)*9,t.y+.05,t.z-Math.cos(y)*9,y);c.v.x=Math.sin(y)*24;c.v.z=Math.cos(y)*24;await T.watch(1.2,()=>{});return[imp,Math.hypot(c.v.x,c.v.z)];})()`);log('çarpma',h);ok(h[0]>0&&h[1]<20,'trafik aracına çarpılmıyor');
  },
  async araclar({ev,ok,log,wait,shot}){
    const r=await ev(`(async()=>{await T.put(T.deck(-900));const {CARS}=await import(new URL('src/vehicles/specs.js',location.href).href);const o=[];for(const c of CARS){game.selectCar(c.id);game.placeCar(T.deck(-900));await T.wait(350);const t0=G.time;game.RT.auto=(d,v)=>{v.in.throttle=1;v.in.brake=0;v.in.steer=0;};await T.watch(6,()=>G.time-t0<2.6);o.push([c.id,Math.round(T.kmh()),G.car.wheels.length]);game.RT.auto=null;}return o;})()`);
    log(r.map(q=>q[0]+' '+q[1]).join(', '));ok(r.length===12&&r.every(q=>q[1]>34&&q[2]===4),'araç sürülemiyor');await ev(`game.selectCar('kurenai')`);
  },
  async modifiye({ev,ok,log,wait,shot}){
    await ev(`go('tune')`);await wait(700);const a=await ev(`({p:document.querySelector('.tune .stats').innerText,t:G.vehicle.t.mass,c:G.car.U.uCa.value.getHexString(),R:G.car.wheels[0].R})`);
    await ev(`[...document.querySelectorAll('.tune .tab')].find(q=>q.textContent==='Performans').click()`);await wait(200);
    await ev(`for(const g of document.querySelectorAll('.tune .scroll .group')){const c=g.querySelectorAll('.chip');c[c.length-1].click();}`);await wait(400);
    await ev(`[...document.querySelectorAll('.tune .tab')].find(q=>q.textContent==='Boya').click()`);await wait(100);await ev(`const h=document.querySelector('.tune .hex');h.value='#1b5fd0';h.dispatchEvent(new Event('input'));1`);await wait(300);
    for(const t of['Ön','Arka','Yan','Jant ve lastik']){await ev(`[...document.querySelectorAll('.tune .tab')].find(q=>q.textContent==='${t}').click()`);await wait(150);await ev(`for(const g of document.querySelectorAll('.tune .scroll .group:not(.color)')){const c=g.querySelectorAll('.chip');if(c.length)c[c.length-1].click();}`);await wait(700);await shot(t.slice(0,3));}
    const z=await ev(`({p:document.querySelector('.tune .stats').innerText,t:G.vehicle.t.mass,c:G.car.U.uCa.value.getHexString(),b:G.build.parts})`);
    log('kütle '+a.t.toFixed(0)+' → '+z.t.toFixed(0)+' kg, renk '+z.c);ok(a.p!==z.p&&z.t<a.t,'performans parçası fiziğe geçmedi');ok(z.c!==a.c,'renk değişmedi');
    await ev(`document.querySelector('.tune footer .ghost').click()`);await wait(150);await ev(`document.querySelector('dialog .main').click()`);await wait(400);const f=await ev('G.vehicle.t.mass');ok(Math.abs(f-a.t)<.5,'fabrika ayarı');
  },
  async gps({ev,ok,log,wait,shot}){
    const r=await ev(`(async()=>{await T.put(game.START[0][2]());const p=T.places.PLACES.find(q=>q.area==='tokyo'&&Math.hypot(q.x-G.vehicle.p.x,q.z-G.vehicle.p.z)>150);T.gps.setTarget(p);await T.wait(400);const g=T.gps.gps.route;return{n:p.name,len:g?.len,steps:g?.steps.length,ms:T.gps.gps.ms,nav:document.querySelector('.nav').innerText,eta:document.querySelector('.eta').innerText,show:getComputedStyle(document.querySelector('.nav')).display};})()`);
    await shot('rota');log(`${r.n}: ${r.len?.toFixed(0)} m, arama ${r.ms.toFixed(1)} ms, "${r.nav.replace(/\n/g,' ')}", "${r.eta}"`);ok(r.len>0&&r.show==='flex'&&r.eta,'yön paneli yok');
    const q=await ev(`(async()=>{let arr=0;const {on}=await import(new URL('src/core/state.js',location.href).href);on('arrive',()=>arr++);const t={...G.target};await T.route(t,26,60,()=>{if(arr)return false;});await T.wait(600);return[arr,G.target&&T.gps.gps.route?.left];})()`);log('varış',q);ok(q[0]===1,'hedefe varış algılanmadı '+q);
  },
  async hava({ev,ok,log,wait,shot}){
    await ev('T.put(game.START[0][2]())');const o=[];
    for(const [w,h] of[['clear',12.5],['partly',9],['overcast',14],['light',16],['heavy',22.5],['fog',7.5],['storm',21],['after',17.35]]){await ev(`G.settings.hour=${h};game.RT.envAll=true;game.pickWeather('${w}',true)`);await wait(1300);const q=await ev('[G.weather.wet,G.weather.rain,G.vehicle.wetness,G.sky.elev]');o.push(w+':'+q.map(x=>+x.toFixed(2)).join('/'));await shot(w);}
    log(o.join(' '));const g=await ev(`(async()=>{const f=async w=>{game.pickWeather(w,true);game.placeCar(T.deck(-900));const c=G.vehicle;c.v.x=Math.sin(c.yaw)*30;c.v.z=Math.cos(c.yaw)*30;const x=c.p.x,z=c.p.z;game.RT.auto=(d,v)=>{v.in.throttle=0;v.in.brake=Math.abs(v.vf)>1?1:0;v.in.steer=0;};await T.watch(4,()=>Math.abs(c.vf)>.8);game.RT.auto=null;return Math.hypot(c.p.x-x,c.p.z-z);};const a=await f('clear'),b=await f('heavy');return[a,b];})()`);
    log(`108 km/sa fren: kuru ${g[0].toFixed(0)} m, sağanak ${g[1].toFixed(0)} m`);ok(g[1]>g[0]*1.1,'ıslak zemin etkisiz');
    const n=await ev(`(async()=>{game.pickWeather('clear',true);await T.wait(200);game.pickWeather('heavy');const a=G.weather.rain;await T.wait(900);const b=G.weather.rain;await T.wait(2500);return[a,b,G.weather.rain,G.weather.wet];})()`);log('kademeli geçiş',n.map(x=>+x.toFixed(2)));ok(n[1]<.5&&n[2]>=n[1],'hava aniden değişti');
    await ev(`G.settings.timeFlow=288;window.h0=G.settings.hour;T.wait(2000)`);ok(await ev('G.settings.hour>h0+.1'),'zaman akmıyor');await ev(`G.settings.timeFlow=0;G.settings.hour=21.5;game.pickWeather('after',true)`);
  },
  async kameralar({ev,ok,log,wait,press,shot}){
    await ev(`T.put(game.START[0][2]())`);await ev(`T.gps.setTarget(T.places.PLACES[1]);1`);const m=[];for(let k=0;k<7;k++){await wait(900);m.push(await ev('game.CAMS[game.cam.mode]'));await shot(k);await press('KeyC');}
    log(m.join(', '));ok(new Set(m).size===7,'kamera sayısı');await ev('T.gps.setTarget(null);game.cam.mode=0;1');
  },
  async tuslar({ev,ok,log,wait,press}){
    await ev('T.put(game.START[0][2]())');const L=async(k,x,e)=>{await press(k);await wait(120);const r=await ev(x);ok(r===e,k+' → '+x+' = '+r);};
    await ev('game.lights.auto=false;game.lights.head=false;game.lights.high=false;1');await L('KeyL','game.lights.head',true);await L('KeyK','game.lights.high',true);await L('KeyZ','game.lights.left',true);await L('KeyX','game.lights.right&&!game.lights.left',true);await L('KeyJ','game.lights.hazard',true);await L('KeyJ','game.lights.hazard',false);
    await L('KeyI','game.lights.engine',false);await L('KeyI','game.lights.engine',true);await L('KeyU','G.settings.hud',false);await L('KeyU','G.settings.hud',true);await L('KeyM','G.settings.mute',true);await L('KeyM','G.settings.mute',false);const c=await ev('G.build.paint.color');await press('KeyV');await wait(100);ok(await ev('G.build.paint.color')!==c,'V rengi değiştirmedi');
    await L('Tab','document.body.dataset.screen','map');await L('Tab','G.mode','drive');await L('KeyP','G.mode','photo');await L('Escape','G.mode','drive');await press('F5');await wait(300);await press('KeyR');await wait(200);ok(await ev('G.mode')==='drive','R');
    await ev(`G.settings.manual=true;G.vehicle.gear=1;1`);await press('KeyE');await wait(200);ok(await ev('G.vehicle.gear')===2,'manuel vites');await press('KeyQ');await wait(250);ok(await ev('G.vehicle.gear')===1,'manuel vites düşürme');
    await ev(`(async()=>{const i=await import(new URL('src/core/input.js',location.href).href);i.bind('horn','KeyG');})()`);await ev(`(async()=>{window.inp=await import(new URL('src/core/input.js',location.href).href);})()`);await ev('1');const {}={};
    ok(await ev(`inp.bindingOf('horn')`)==='KeyG','tuş atama');await ev(`G.settings.keys=null;inp.rebuildKeys();game.lights.auto=true;1`);log('22 tuş işlevi ve tuş atama çalışıyor');
  },
  async ayarlar({ev,ok,log,wait}){
    await ev('T.put(game.START[0][2]())');
    const r=await ev(`(async()=>{const o={},s=G.settings,g=game.post,{sun}=await import(new URL('src/graphics/sky.js',location.href).href);const set=async(k,v)=>{s[k]=v;game.applyGraphics([k]);await T.wait(160);};const base={...s};
      await set('scale',.5);o.scale=g.view.w/g.view.pw;await set('scale',1);await set('resolution','720');o.res=g.view.h;await set('resolution','native');
      for(const v of[0,1024,4096]){await set('shadow',v);o['shadow'+v]=v?sun.shadow.map?.width:String(sun.castShadow);}
      await set('shadowDist',50);o.sd1=sun.shadow.camera.right;await set('shadowDist',150);o.sd2=sun.shadow.camera.right;
      const tri=async(k,a,b)=>{await set(k,a);await T.wait(900);const p=[game.RT.calls,game.RT.tris];await set(k,b);await T.wait(900);o[k]=[p[1],game.RT.tris,p[0],game.RT.calls];};
      await tri('mirror',0,1);await tri('cube',0,3);await tri('envDetail',0,3);await tri('ao',0,3);await tri('bloom',0,1);await tri('volumetric',0,2);
      Object.assign(s,base);game.applyGraphics(Object.keys(base));return o;})()`);
    log(r);ok(Math.abs(r.scale-.5)<.02&&r.res===720,'ölçek/çözünürlük');ok(r.shadow1024===1024&&r.shadow4096===4096&&r.shadow0==='false','gölge');ok(r.sd2>r.sd1,'gölge mesafesi');for(const k of['mirror','cube','envDetail'])ok(r[k][1]>r[k][0],k+' etkisiz');
    const p=await ev(`(async()=>{const {PROFILE_ORDER,profileValues}=await import(new URL('src/core/settings.js',location.href).href);const o={};for(const k of PROFILE_ORDER){Object.assign(G.settings,profileValues(k));game.applyGraphics(Object.keys(profileValues(k)));await T.wait(1500);o[k]=[game.RT.calls,+(game.RT.tris/1e6).toFixed(2)];}Object.assign(G.settings,profileValues('ultra'));game.applyGraphics(Object.keys(profileValues('ultra')));return o;})()`);log('profil çağrı/üçgen(M)',p);
    const f=await ev(`(async()=>{const {perf}=await import(new URL('src/ui/hud.js',location.href).href);const o=[];for(const [c,v] of[[30,true],[60,false],[90,false]]){G.settings.fps=c;G.settings.vsync=v;await T.wait(1300);o.push(perf.fps);}G.settings.fps=0;G.settings.vsync=true;return o;})()`);log('30/60/90 sınırında ölçülen '+f.map(x=>x.toFixed(1)).join('/'));ok([30,60,90].every((c,i)=>Math.abs(f[i]-c)<c*.06),'FPS sınırı');
  },
  async etkiler({ev,ok,log}){
    const r=await ev(`(async()=>{await T.put(game.START[0][2]());const s=G.settings,gl=document.querySelector('#view').getContext('webgl2'),out={};s.hour=17.2;game.pickWeather('partly',true);await T.wait(900);
      G.mode='pause';const N=()=>{const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,b=new Uint8Array(w*h*4);const c=G.car.group.position;for(let k=0;k<2;k++)game.draw(0,'pause',c.x,c.y,c.z);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);return b;};
      const D=(a,b)=>{let q=0,n=Math.min(a.length,b.length);for(let i=0;i<n;i+=28)q+=Math.abs(a[i]-b[i]);return q/(n/28);};
      const base={...s},c1=N(),c2=N();out.kontrol=+D(c1,c2).toFixed(3);
      for(const [k,a,b] of[['ao',0,3],['bloom',0,1.5],['volumetric',0,2],['fogQ',0,2],['aa','none','msaa4'],['shadow',0,4096],['aniso',1,16],['mirror',0,1],['treeDist',70,270],['scale',.5,1]]){
        if(k==='mirror'){game.pickWeather('after',true);await T.wait(500);}G.mode='pause';
        s[k]=a;game.applyGraphics([k]);await T.wait(260);const x=N();s[k]=b;game.applyGraphics([k]);await T.wait(260);const y=N();out[k]=+D(x,y).toFixed(3);s[k]=base[k];game.applyGraphics([k]);await T.wait(120);}
      drive();return out;})()`);
    log('kare farkı (0–255)',r);for(const k in r)if(k!=='kontrol')ok(r[k]>r.kontrol*1.5+.02,k+' ayarının görüntüye etkisi yok');
  },
  async kayit({ev,ok,log,wait,openGame}){
    const a=await ev(`(async()=>{await T.put(T.road('sahil',.4));game.selectCar('raijin');const b=T.cfg.cloneBuild(T.sv.buildFor('raijin'));b.paint.color='#123abc';b.perf.engine=2;game.applyBuild(b);G.marks.push({x:100,z:200,name:'Deneme'});G.settings.fov=71;G.stats.bestDrift=4321;await T.watch(1,()=>{});await save(true);return{x:G.vehicle.p.x,z:G.vehicle.p.z,d:[...G.discovered]};})()`);
    await openGame();const z=await ev(`({car:G.spec.id,c:G.build.paint.color,e:G.build.perf.engine,m:G.marks.length,fov:G.settings.fov,bd:G.stats.bestDrift,l:T.sv.profile.last,d:[...G.discovered]})`);
    ok(z.car==='raijin'&&z.c==='#123abc'&&z.e===2&&z.m===1&&z.fov===71&&z.bd===4321,'kayıt eksik '+JSON.stringify(z));ok(Math.hypot(z.l.x-a.x,z.l.z-a.z)<5,'konum');
    await ev(click('Devam Et'));for(let k=0;k<100&&await ev('G.mode')!=='drive';k++)await wait(200);await wait(300);const p=await ev('[G.vehicle.p.x,G.vehicle.p.z,G.vehicle.contacts]');ok(Math.hypot(p[0]-a.x,p[1]-a.z)<6,'Devam Et konumu '+p);
    const i=await ev(`(async()=>{const t=T.sv.exportText();G.settings.fov=50;await T.sv.importText(t);const f1=G.settings.fov;let e='';try{await T.sv.importText('{"app":"baska"}');}catch(q){e=q.message;}T.sv.restore({app:'tokyo-acik-yol',settings:{fov:'x',traffic:99},builds:{raijin:{parts:5}},marks:'q',last:{x:null}});return[f1,e,G.settings.fov];})()`);ok(i[0]===71&&i[1],'dışa/içe aktarma');log('yenileme sonrası araç, tasarım, konum, işaret, ayar ve rekor geri geldi; dışa/içe aktarma ve bozuk kayıt denendi');
    await ev(`G.marks.length=0;G.settings.fov=58;game.selectCar('kurenai');1`);
  },
  async foto({ev,ok,log,wait,shot}){
    await ev('T.put(game.START[0][2]())');await ev(`go('photo')`);await wait(500);const a=await ev('[G.vehicle.p.x,G.vehicle.p.z,G.time]');
    await ev(`(async()=>{const r=[...document.querySelectorAll('.photo input[type=range]')],s=(i,v)=>{r[i].value=v;r[i].dispatchEvent(new Event('input'));};s(0,85);s(3,.6);})()`);await wait(600);await shot('dof');
    await ev(`document.querySelector('.photo .main').click()`);for(let k=0;k<60&&!await ev('game.RT.lastShot');k++)await wait(150);const s=await ev('game.RT.lastShot');log(`kaydedilen görüntü ${s?.[0]}×${s?.[1]}, ${(s?.[2]/1e6).toFixed(1)} MB`);ok(s&&s[0]===3840&&s[1]===2160&&s[2]>1e6,'fotoğraf');
    await ev('back()');await wait(300);const z=await ev('[G.vehicle.p.x,G.vehicle.p.z,G.mode,game.post.view.h]');ok(Math.hypot(z[0]-a[0],z[1]-a[1])<.5&&z[2]==='drive'&&z[3]===900,'fotoğraf modundan dönüş '+z);
  },
  async hasar({ev,ok,log,wait,shot}){
    await ev('T.put(game.START[0][2]())');const r=await ev(`(async()=>{const c=G.vehicle;const D=()=>G.car.U.uDent.value.filter(d=>d.w>0).length;const p0=G.vehicle.t.mass;const L=T.layout;const w=L.warp(2*180+60,60);let y=Math.atan2(w[0]-c.p.x,w[1]-c.p.z);game.placeCar({x:c.p.x,z:c.p.z,y:.1,yaw:y});for(let k=0;k<3&&!D();k++){c.v.x=Math.sin(y)*24;c.v.z=Math.cos(y)*24;await T.watch(1.3,()=>{});}const a=D(),s=game.RT.scr;return{a,s};})()`);await shot('ezik');
    log(`ezik ${r.a}, çizik ${r.s.toFixed(2)}`);ok(r.a>0,'hasar oluşmadı');await ev(`go('garage')`);await wait(400);await ev(click('Tamir et'));await wait(100);ok(await ev('G.car.U.uDent.value.every(d=>d.w===0)'),'tamir');await ev(click('Yıka'));
  },
  async fare({b,ev,ok,log,wait,press}){
    await b.send('Page.bringToFront');await b.send('Emulation.setFocusEmulationEnabled',{enabled:true});await wait(200);
    const L='document.pointerLockElement?.id||null',M='document.body.dataset.screen',tik=async(x,y)=>{for(const type of['mousePressed','mouseReleased'])await b.send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});await wait(400);};
    ok(await ev(L)===null,'menüde kilitli');
    const q=await ev(`(()=>{const e=[...document.querySelectorAll('.home button')].find(x=>x.textContent.includes('Devam')||x.textContent.includes('Serbest')).getBoundingClientRect();return[e.x+e.width/2,e.y+e.height/2];})()`);await tik(...q);if(await ev(M)!=='drive'){await ev('drive()');}
    await press('KeyL');await wait(500);const a=await ev(L);ok(a==='view','sürüşte kilitlenmedi '+a);ok(await ev(`getComputedStyle(document.querySelector('#view')).cursor`)==='none','imleç görünüyor');
    await tik(400,300);ok(await ev(M)==='drive'&&await ev(L)==='view','tıklama sürüşü bozdu');
    await press('Tab');await wait(300);ok(await ev(M)==='map'&&await ev(L)===null,'haritada fare serbest değil');await press('Tab');await wait(500);ok(await ev(L)==='view','haritadan dönünce kilitlenmedi');
    await ev('document.exitPointerLock();1');await wait(400);ok(await ev(M)==='pause','kilit bırakılınca menü açılmadı '+await ev(M));ok(await ev(L)===null,'menüde kilitli kaldı');
    await ev('back();1');await wait(300);await press('KeyL');await wait(600);ok(await ev(L)==='view','menüden dönünce kilitlenmedi');
    await press('Escape');await wait(500);ok(await ev(M)==='pause','Esc menüyü açmadı '+await ev(M));
    await ev('G.settings.mouseLock=false;drive();1');await press('KeyL');await wait(400);ok(await ev(L)===null,'ayar kapalıyken kilitlendi');await ev('G.settings.mouseLock=true;1');log('kilit, harita, Esc, geri dönüş ve ayar çalışıyor');
  },
  async oyunkolu({ev,ok,log,wait}){
    await ev(`window.GP={id:'Sanal kol',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};navigator.getGamepads=()=>[GP];window.PB=async(k,ms=90)=>{GP.buttons[k]={pressed:true,value:1};await T.wait(ms);GP.buttons[k]={pressed:false,value:0};await T.wait(ms);};1`);
    await wait(200);await ev(`(async()=>{document.querySelector('.home [data-first]').focus();await PB(13);})()`);const f=await ev('document.activeElement.textContent');ok(f==='Serbest Sürüş','yön tuşu '+f);await ev('PB(0)');await wait(300);ok(await ev('document.body.dataset.screen')==='setup','A tuşu');await ev('PB(1)');await wait(300);ok(await ev('document.body.dataset.screen')==='home','B tuşu');
    await ev('T.put(T.road("kuzey",.12))');const a=await ev(`(async()=>{GP.buttons[7]={pressed:true,value:1};await T.wait(2200);const s=T.kmh(),y=G.vehicle.yaw;GP.axes[0]=.5;await T.wait(700);const d=G.vehicle.yaw-y;GP.axes[0]=0;GP.buttons[7]={pressed:false,value:0};GP.buttons[6]={pressed:true,value:1};await T.wait(900);const e=T.kmh();GP.buttons[6]={pressed:false,value:0};const c=game.cam.mode;await PB(3);const cam=game.cam.mode!==c;game.cam.mode=0;await PB(9);return{s,d,e,cam,scr:document.body.dataset.screen};})()`);
    log(a);ok(a.s>40&&a.d<-.03&&a.e<a.s&&a.cam&&a.scr==='pause','kol ile sürüş');await ev(`GP.connected=false;navigator.getGamepads=()=>[];1`);
  },
  async ses({ev,ok,log}){
    const r=await ev(`(async()=>{const A=await import(new URL('src/audio/audio.js',location.href).href);await T.put(T.road('kuzey',.12));game.initAudio();await T.wait(700);const c=A.Snd.A,an=c.createAnalyser();an.fftSize=8192;A.Snd.out.connect(an);const f=new Float32Array(8192),m=async(n=5)=>{let q=0;for(let k=0;k<n;k++){an.getFloatTimeDomainData(f);let s=0;for(const v of f)s+=v*v;q+=Math.sqrt(s/8192);await T.wait(60);}return q/n;};
      const cen=()=>{const b=new Float32Array(4096);an.getFloatFrequencyData(b);let a=0,w=0;for(let i=1;i<4096;i++){const p=10**(b[i]/10);a+=p*i;w+=p;}return a/w*c.sampleRate/8192;};
      const o={state:c.state};o.rolanti=await m();const s=G.settings,V=(k,v)=>{s[k]=v;game.volumes();};
      game.RT.auto=(d,v)=>{v.in.throttle=1;v.in.brake=0;v.in.steer=0;};await T.wait(1500);o.gaz=await m();game.RT.auto=null;
      V('volEngine',0);V('volAmbient',0);V('volTraffic',0);V('volFx',0);await T.wait(400);o.gruplarKapali=await m();
      V('volFx',1);await T.wait(200);const i=await import(new URL('src/core/input.js',location.href).href);i.down.horn=1;await T.wait(300);o.korna=await m();i.down.horn=0;V('volFx',0);await T.wait(500);
      V('volAmbient',1);game.pickWeather('heavy',true);await T.wait(900);o.yagmur=await m();game.pickWeather('clear',true);await T.wait(900);V('volAmbient',0);V('volEngine',1);
      o.motor={};for(const id of['kurenai','stallard','voltaris','raijin','vortessa']){game.selectCar(id);game.placeCar(T.road('kuzey',.12));game.RT.auto=(d,v)=>{v.in.throttle=1;v.in.brake=0;v.in.steer=0;};await T.wait(1700);o.motor[id]=Math.round(cen());game.RT.auto=null;}
      V('volMaster',0);await T.wait(500);o.genelKapali=await m();V('volMaster',.8);V('volAmbient',.8);V('volTraffic',.8);V('volFx',1);game.selectCar('kurenai');game.pickWeather('after',true);return o;})()`);
    log(r);ok(r.state==='running'&&r.rolanti>.002&&r.gaz>r.rolanti,'motor sesi');ok(r.gruplarKapali<.001&&r.genelKapali<.001,'ses seviyeleri');ok(r.korna>.01&&r.yagmur>.002,'korna/yağmur');ok(new Set(Object.values(r.motor)).size>=4,'motor sesleri aynı');
  },
  async bench({ev,ok,log,wait}){
    const r=await ev(`(async()=>{go('bench');const r=await T.bench.runBenchmark(()=>{},{seconds:3});if(!r)return null;const {times,...q}=r;q.times=times.length;return q;})()`);
    ok(r&&r.done&&r.stages.length===7,'test bitmedi');log(`ort ${r.avg.toFixed(0)}, %1 ${r.low1.toFixed(0)}, %0,1 ${r.low01.toFixed(0)}, en düşük ${r.min.toFixed(0)} FPS; GPU ${r.gpu?.toFixed(2)} ms; ${r.stages.map(s=>s.name+' '+s.avg.toFixed(0)).join(', ')}`);await wait(300);
  },
  async bellek({ev,ok,log,b}){
    const r=await ev(`(async()=>{const c=G.vehicle;await T.put(T.road('kuzey',.05));const h=[],g=[];const {renderer}=await import(new URL('src/graphics/gfx.js',location.href).href);const rec=()=>{h.push(Math.round(performance.memory.usedJSHeapSize/1048576));g.push(renderer.info.memory.geometries,renderer.info.memory.textures);};const e=T.roads.ROAD.kuzey,to={x:e.X[e.n*.9|0],y:e.Y[e.n*.9|0],z:e.Z[e.n*.9|0]};let t=0;const F=[];rec();await T.route(to,75,52,(ms,s)=>{F.push(ms);if(s>t){t+=10;rec();}});rec();F.sort((a,b)=>b-a);return{h,g,d:G.stats.distance,max:F[0],over:F.filter(q=>q>33).length,n:F.length};})()`);
    log(`JS belleği (MB) ${r.h.join(' ')}; geometri/doku ${r.g.join(' ')}; 33 ms üstü kare ${r.over}/${r.n}, en uzun ${r.max.toFixed(0)} ms`);ok(r.h.at(-1)<r.h[0]+500,'bellek büyüyor');ok(r.g.at(-2)<r.g[0]*2+200,'geometri sızıntısı');
  }
};
