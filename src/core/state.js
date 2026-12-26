import {DEFAULTS} from './settings.js';

export const G={
  settings:{...DEFAULTS},
  mode:'boot',
  time:0,
  car:null,
  vehicle:null,
  spec:null,
  build:null,
  origin:{x:0,z:0},
  weather:{cloud:0,rain:0,fog:0,wet:1,storm:0,wind:.3},
  sky:{night:1,elev:-1},
  stats:{distance:0,topSpeed:0,playTime:0,bestDrift:0,bestDriftTime:0,bestDriftDist:0,jumps:0,longestAir:0,broken:0,driftTotal:0},
  discovered:new Set(['tokyo']),
  marks:[],
  target:null
};

const map=new Map();
export const on=(name,fn)=>{if(!map.has(name))map.set(name,[]);map.get(name).push(fn);};
export const emit=(name,a,b,c)=>{const l=map.get(name);if(l)for(const f of l)f(a,b,c);};
