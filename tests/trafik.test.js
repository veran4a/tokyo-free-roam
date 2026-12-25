import {TYPE_IDS,TYPES,buildBody,buildWheel} from '../src/traffic/bodies.js';
const ok=(c,m)=>{if(!c)throw new Error(m);};
Deno.test('trafik gövdeleri sağlam',()=>{
  const all=[['teker',buildWheel(),null]];for(const id of TYPE_IDS)for(const f of[0,1])all.push([id+f,buildBody(id,f),TYPES[id]]);
  for(const [n,g,t] of all){
    const P=g.attributes.position,N=g.attributes.normal;let mx=0,mz=0;
    for(let i=0;i<P.count;i++){const l=Math.hypot(N.getX(i),N.getY(i),N.getZ(i));ok(Math.abs(l-1)<.02,n+' normal '+l+' @'+i);ok(Number.isFinite(P.getX(i)+P.getY(i)+P.getZ(i)),n+' konum');mx=Math.max(mx,Math.abs(P.getX(i)));mz=Math.max(mz,Math.abs(P.getZ(i)));}
    if(t)ok(mz<t.L/2+.2&&mx<t.W+.3,n+' boyut '+mx+' '+mz);
    console.log(n,g.index.count/3);
  }
});
