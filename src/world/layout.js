import {PI,sin,cos,abs,round,floor,mod,hash,vnoise} from '../core/math.js';

export const S=180,DY=9.2,SW=5;
export const CITY_J=6;
export const CITY_EDGE=CITY_J*S+22;
export const CITY_EXITS={2:'road',7:'road','-2':'road',4:'deck','-4':'deck'};

export const isEX=i=>mod(i,4)===0;
export const isEZ=j=>mod(j,4)===2;
export const hwX=i=>isEX(i)?17:mod(i,2)?9:12;
export const hwZ=j=>isEZ(j)?17:mod(j,2)?9:12;

const K1=2*PI/1500,K2=2*PI/540;
export const ff=z=>46*sin(z*K1+.9)+8*sin(z*K2);
export const gg=x=>42*sin(x*K1*1.1+2.1)+7*sin(x*K2*1.07+1);
export const fd=z=>46*K1*cos(z*K1+.9)+8*K2*cos(z*K2);
export const gd=x=>42*K1*1.1*cos(x*K1*1.1+2.1)+7*K2*1.07*cos(x*K2*1.07+1);
export const unwarp=(X,Z)=>{
  let x=X,z=Z;
  for(let k=0;k<9;k++){const nx=X-ff(z);z=Z-gg(x);x=nx;}
  return[x,z];
};
export const warp=(x,z)=>[x+ff(z),z+gg(x)];
export const nodePos=(i,j)=>warp(i*S,j*S);
export const northOf=(X,Z)=>Z-gg(X-ff(Z))-CITY_EDGE;
export const inCity=(X,Z)=>northOf(X,Z)<0;

export const blockType=(i,j)=>{
  if(mod(i,11)===2&&mod(j,11)===3)return'tt';
  const h=hash(i,j,9);
  if(i>=1&&i<=2&&j>=-1&&j<=1)return'neon';
  if(h<.09)return'park';
  if(h<.13)return'garage';
  const d=vnoise(i*.37,j*.37,3);
  return d>.56?'cbd':d>.33?'neon':'mid';
};

export const kickerAt=(i,j,ax)=>{
  const ex=ax?isEZ(j):isEX(i);
  if(ex||(!ax&&j>=CITY_J))return null;
  const q=hash(i,j,90+ax),force=!ax&&i===2&&j===1;
  if(!(q<.34||force))return null;
  return{mega:q<.1||force,side:hash(i,j,95+ax)<.5||force?1:-1};
};

const CYCLE=36;
export const signalOffset=(i,j)=>floor(hash(i,j,5)*CYCLE);
export const signalState=(t,offset,axis)=>{
  let p=mod(t+offset,CYCLE);
  if(axis)p=mod(p+CYCLE/2,CYCLE);
  return p<14?2:p<16.5?1:0;
};

export const districtName=(i,j)=>{
  if(i>=1&&i<=2&&j>=-1&&j<=1)return'Neon Yokochō';
  const a=['Kita','Minami','Higashi','Nishi','Naka','Shin','Ue','Shimo'],b=['Hanamachi','Akebono','Tsukishiro','Kurobane','Mizuhara','Asagiri','Yoruno','Kogane','Hibari','Sakurai'];
  const p=floor(i/3),q=floor(j/3);
  return a[floor(hash(p,q,501)*a.length)]+'-'+b[floor(hash(p,q,502)*b.length)];
};
export const nearNode=(gx,gz)=>[round(gx/S),round(gz/S)];
export const onDeck=(gx,gz)=>{
  const i=round(gx/S),j=round(gz/S);
  return(isEX(i)&&abs(gx-i*S)<9.05&&gz<CITY_J*S+9)||(isEZ(j)&&j<=CITY_J&&abs(gz-j*S)<9.05);
};
