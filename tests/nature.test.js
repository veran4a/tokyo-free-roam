import {buildNatureTile,buildFar,tileExists,TILE} from '../src/world/nature-gen.js';
const run=(a,b,l)=>{const g=buildNatureTile(a,b,l,{grass:4000});let s;do{s=g.next();}while(!s.done);return s.value;};
Deno.test('doğa karoları',()=>{
  const T=[[],[]],tris=[];let inst=0,n=0,worst=0,wk='';
  for(let a=-10;a<=13;a++)for(let b=5;b<=31;b++){
    if(!tileExists(a,b))continue;
    for(const l of[0,1]){
      if(!l&&(a+b)%3)continue;
      const t=performance.now(),o=run(a,b,l),d=performance.now()-t;T[l].push(d);if(d>worst){worst=d;wk=a+','+b+','+l;}
      for(const [k,g] of Object.entries(o.geos)){
        for(const v of g.position)if(!Number.isFinite(v))throw new Error('NaN '+k+' '+a+','+b);
        const m=g.position.length/3;for(const i of g.index)if(i>=m)throw new Error('index '+k);
      }
      if(!l){n++;inst+=o.inst.reduce((p,q)=>p+q.length/5,0);tris.push(Object.values(o.geos).reduce((p,g)=>p+g.index.length/3,0));}
    }
  }
  const avg=q=>q.reduce((x,y)=>x+y,0)/q.length;
  console.log('LOD0',avg(T[0]).toFixed(1),'ms','LOD1',avg(T[1]).toFixed(1),'ms','en kötü',worst.toFixed(0),wk,'bitki/karo',inst/n|0,'üçgen/karo',avg(tris)|0,Math.max(...tris));
  const t=performance.now();buildFar();console.log('uzak arazi',(performance.now()-t).toFixed(0),'ms');
});
