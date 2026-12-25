import {buildCityChunk} from './city-gen.js';
import {buildNatureTile,buildFar} from './nature-gen.js';
import {buffersOf} from './geo.js';

const drain=g=>{let s;do{s=g.next();}while(!s.done);return s.value;};
const sphere=p=>{
  let a=Infinity,b=Infinity,c=Infinity,d=-Infinity,e=-Infinity,f=-Infinity;
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2];
    if(x<a)a=x;if(x>d)d=x;if(y<b)b=y;if(y>e)e=y;if(z<c)c=z;if(z>f)f=z;
  }
  const x=(a+d)/2,y=(b+e)/2,z=(c+f)/2;
  let r=0;
  for(let i=0;i<p.length;i+=3){const q=(p[i]-x)**2+(p[i+1]-y)**2+(p[i+2]-z)**2;if(q>r)r=q;}
  return[x,y,z,Math.sqrt(r)];
};
self.onmessage=e=>{
  const m=e.data;
  try{
    const o=m.type==='city'?drain(buildCityChunk(m.a,m.b)):m.type==='tile'?drain(buildNatureTile(m.a,m.b,m.lod,{grass:m.grass})):buildFar();
    const extra=[];
    o.bounds={};
    for(const [k,g] of Object.entries(o.geos))o.bounds[k]=sphere(g.position);
    if(o.inst)for(const f of o.inst)extra.push(f.buffer);
    if(o.grass)extra.push(o.grass.buffer);
    self.postMessage({id:m.id,o},[...buffersOf(o),...extra]);
  }catch(err){
    self.postMessage({id:m.id,error:String(err&&err.stack||err)});
  }
};
