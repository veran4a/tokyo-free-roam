import {buildCityChunk} from '../src/world/city-gen.js';
import {CITY_J} from '../src/world/layout.js';

const run=(i,j)=>{const g=buildCityChunk(i,j);let s;do{s=g.next();}while(!s.done);return s.value;};

Deno.test('şehir parçaları deterministik ve geçerli',()=>{
  let ms=0,n=0;
  for(let i=-5;i<=5;i++)for(let j=CITY_J-6;j<=CITY_J;j++){
    const t=performance.now(),a=run(i,j);ms+=performance.now()-t;n++;
    for(const [k,g] of Object.entries(a.geos)){
      for(const v of g.position)if(!Number.isFinite(v))throw new Error('NaN '+k);
      if(Math.max(...g.index.slice(0,5000))>=g.position.length/3)throw new Error('index '+k);
    }
  }
  const a=run(2,1),b=run(2,1);
  if(JSON.stringify(a.col)!==JSON.stringify(b.col)||a.geos.road.position.some((v,k)=>v!==b.geos.road.position[k]))throw new Error('deterministik değil');
  console.log('ortalama',(ms/n).toFixed(1),'ms/parça');
});
