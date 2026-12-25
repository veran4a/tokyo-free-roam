import {sin,cos,abs,max,min,sqrt,exp,hypot,sstep,lerp,clamp,fbm2,vnoise} from '../core/math.js';
import {northOf} from './layout.js';

export const SEA=-3;
export const LAKE={x:-640,z:1500,r:128,y:3.2};
export const shoreZ=x=>5720+120*sin(x*.0021+1)+58*sin(x*.0057+.4)-260*exp(-(((x+650)/420)**2));
export const mountainMask=(x,z)=>sstep(1,.18,hypot((x+250)/1500,(z-3950)/1130));
export const countryMask=(x,z)=>sstep(1.15,.62,hypot((x-2350)/760,(z-3050)/1750));
export const forestMask=(x,z)=>{
  const g=northOf(x,z);
  return sstep(90,260,g)*sstep(5450,5000,z)*(1-countryMask(x,z)*.92)*sstep(-.1,.25,fbm2(x/310,z/310,77,3)-.28);
};
export const riverPts=[[560,3120,46],[470,2900,33],[430,2660,25],[470,2420,19],[400,2180,14.5],[200,2010,11.5],[-60,1985,9.8],[-270,1930,8.6],[-430,1770,6.6],[-545,1630,3.9],[-600,1560,3.2]];

const ridge=(x,z)=>{
  let v=0,a=1,t=0,f=1/760;
  for(let o=0;o<4;o++){const n=1-abs(vnoise(x*f+o*13.7,z*f-o*7.1,31+o)*2-1);v+=n*n*a;t+=a;a*=.48;f*=2.07;}
  return v/t;
};

export function baseHeight(x,z){
  const g=northOf(x,z);
  if(g<-30)return-.6;
  const near=sstep(8,430,g),m=mountainMask(x,z),c=countryMask(x,z),sh=z-shoreZ(x);
  const roll=fbm2(x/420,z/420,5,4)*2-.72,small=fbm2(x/70,z/70,9,3)-.5;
  let h=1+near*(9+roll*30+small*3.4);
  h=lerp(h,near*(10.5+fbm2(x/500,z/500,15,2)*5),c);
  if(m>0){
    const up=230*m*sstep(2650,3950,z)*sstep(5450,4100,z)+ridge(x,z)*225*m*m;
    h+=up;
    const line=z<3950?lerp(26,242,clamp((z-2760)/1190,0,1)):lerp(242,16,clamp((z-3950)/1290,0,1));
    const corridor=line+ridge(x,z)*26-10+small*9;
    h=lerp(h,corridor,sstep(760,330,abs(x+170))*sstep(2560,2860,z)*sstep(5420,5120,z));
    const east=lerp(150,30,clamp((x-250)/1300,0,1))+small*14+roll*8;
    h=lerp(h,east,sstep(430,190,abs(z-3530))*sstep(180,480,x)*.86);
  }
  h+=74*exp(-(((x-1610)/330)**2)-(((z-4270)/250)**2))+66*exp(-(((x+1720)/330)**2)-(((z-4330)/270)**2))+58*exp(-(((x+1640)/300)**2)-(((z-3180)/200)**2));
  h=lerp(h,3.4+small*1.6,sstep(-620,-110,sh)*(1-.35*m));
  h=lerp(h,-16,sstep(-42,190,sh));
  const dl=hypot(x-LAKE.x,z-LAKE.z);
  if(dl<LAKE.r+110)h=lerp(LAKE.y-5.5*sstep(LAKE.r+6,LAKE.r*.5,dl)-.2,h,sstep(LAKE.r+2,LAKE.r+110,dl));
  return h;
}
