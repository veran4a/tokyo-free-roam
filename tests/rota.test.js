import {findRoute,follow,locate,edgePoint,outEdges,node} from '../src/world/roadnet.js';
import {ROADS,roadHits} from '../src/world/roads.js';
import {northOf,warp,unwarp,S,hwX,hwZ,DY} from '../src/world/layout.js';
const ok=(c,m)=>{if(!c)throw new Error(m);};
const at=(id,f)=>{const r=ROADS.find(q=>q.id===id),i=Math.floor(r.n*f);return{x:r.X[i],y:r.Y[i],z:r.Z[i]};};
const w=(i,j,l=0,a=40)=>{const p=warp(i*S+l,j*S+a);return{x:p[0],y:0,z:p[1]};};
const onRoad=(x,z,y)=>{
  if(northOf(x,z)<12){const [gx,gz]=unwarp(x,z);const i=Math.round(gx/S),j=Math.round(gz/S);return Math.abs(gx-i*S)<hwX(i)+1||Math.abs(gz-j*S)<hwZ(j)+1;}
  return roadHits(x,z,1.5,[]).some(h=>Math.abs(h.y-y)<2.5);
};
const PL={sehir:w(1,-3),uzak:w(-9,-8),orman:at('orman',.5),dag:at('toge',.5),sahil:at('sahil',.5),koy:at('koy',.6),otoyol:at('kuzey',.5),fener:at('fener',.9),camur:at('camur',.4),yayla:at('yayla',.4)};
Deno.test('her yerden her yere rota var ve yolun üstünde',()=>{
  const K=Object.keys(PL);let worst=0;
  for(const a of K)for(const b of K){
    if(a===b)continue;
    const t=performance.now(),r=findRoute({...PL[a],yaw:0},PL[b]),ms=performance.now()-t;worst=Math.max(worst,ms);
    ok(r,`${a}→${b} rota yok`);
    const kus=Math.hypot(PL[a].x-PL[b].x,PL[a].z-PL[b].z);
    ok(r.len>=kus*.99&&r.len<kus*4.5+900,`${a}→${b} uzunluk ${r.len|0} kuş uçuşu ${kus|0}`);
    let off=0;
    for(let i=1;i<r.n-1;i++){
      ok(Math.hypot(r.X[i]-r.X[i-1],r.Z[i]-r.Z[i-1])<75,`${a}→${b} kopuk ${i} ${Math.hypot(r.X[i]-r.X[i-1],r.Z[i]-r.Z[i-1])|0}`);
      if(!onRoad(r.X[i],r.Z[i],r.Y[i]))off++;
    }
    ok(off/r.n<.02,`${a}→${b} yol dışı ${off}/${r.n}`);
  }
  console.log('en yavaş arama',worst.toFixed(1),'ms');
});
Deno.test('takip kalan mesafeyi azaltır',()=>{
  const r=findRoute({...PL.sehir,yaw:0},PL.dag);let last=1e9;
  for(let i=0;i<r.n-1;i+=2){follow(r,r.X[i]+1.5,r.Z[i]);ok(r.left<=last+3,'geri gitti '+i);last=r.left;}
  ok(last<60,'sona varmadı '+last);
});
Deno.test('dönüş yönleri doğru',()=>{
  const r=findRoute({...w(1,-3,0,40),yaw:0},w(3,-1,-60,0));
  const s=r.steps.find(q=>q.kind==='left'||q.kind==='right');
  ok(s&&s.kind==='left','+x sol olmalı: '+JSON.stringify(r.steps));
});
Deno.test('şeritler solda ve kenarlar sürekli',()=>{
  const p={},q={};
  for(const id of['c1,0','d4,2','r0,508','c2,6','d2,2']){
    for(const e of outEdges(node(id))){
      edgePoint(e,0,0,p);const a=node(e.a),b=node(e.b);ok(Math.hypot(p.x-a.x,p.z-a.z)<1,e.key+' baş');
      edgePoint(e,e.len,0,p);ok(Math.hypot(p.x-b.x,p.z-b.z)<1,e.key+' son');
      if(e.t==='b')continue;
      edgePoint(e,e.len/2,0,p);edgePoint(e,e.len/2,3,q);
      const cr=p.tx*(q.z-p.z)-p.tz*(q.x-p.x);if(!e.rev)ok(cr<0,e.key+' sol değil '+cr);
    }
  }
});
