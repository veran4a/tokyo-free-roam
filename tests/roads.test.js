import {ROADS,ROAD,NET,groundHeight,naturalHeight,roadHits} from '../src/world/roads.js';
import {SEA,shoreZ} from '../src/world/relief.js';
const f=v=>v.toFixed(1);
Deno.test('yol profilleri',()=>{
  let tot=0;
  for(const r of ROADS){
    let g=0,cv=0,jump=0,br=0,tn=0,mn=1e9,mx=-1e9;
    for(let i=0;i<r.n;i++){if(i){g=Math.max(g,Math.abs(r.Y[i]-r.Y[i-1])/r.ds);}if(i>3&&i<r.n-4)cv=Math.max(cv,Math.abs(r.CV[i]));br+=r.BR[i];tn+=r.TN[i];mn=Math.min(mn,r.Y[i]);mx=Math.max(mx,r.Y[i]);}
    tot+=r.len;
    console.log(r.id.padEnd(11),(r.len|0)+'m','eğim',(g*100).toFixed(1)+'%','minR',f(1/cv),'y',f(mn),f(mx),'köprü',br*4|0,'tünel',tn*4|0,'cut',r.cut0,r.n-1-r.cut1);
  }
  console.log('toplam km',(tot/1000).toFixed(1));
});
Deno.test('üst üste geçişlerde yükseklik farkı',()=>{
  const seen=new Set();
  for(const r of ROADS)for(let i=0;i<r.n;i++)for(const h of roadHits(r.X[i],r.Z[i],0,[]))if(h.road!==r&&h.road.kind!=='pad'&&r.kind!=='pad'){
    const dy=Math.abs(h.y-r.Y[i]),k=[r.id,h.road.id].sort().join('/')+(r.X[i]/150|0)+(r.Z[i]/150|0);
    if(!seen.has(k)&&dy>.3){seen.add(k);console.log('geçiş',k,f(r.X[i]),f(r.Z[i]),'dy',f(dy),i,h.i);}
  }
});
Deno.test('arazi hızı',()=>{const t=performance.now();let n=0;for(let x=-200;x<0;x+=4)for(let z=3000;z<3200;z+=4){groundHeight(x,z);n++;}console.log((performance.now()-t).toFixed(1),'ms',n);});
