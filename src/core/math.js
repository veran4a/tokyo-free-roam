export const {PI,sin,cos,abs,min,max,floor,round,sqrt,atan2,exp,pow,hypot,sign}=Math;
export const TAU=PI*2;
export const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const sstep=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export const mod=(a,n)=>((a%n)+n)%n;
export const angDiff=(a,b)=>{const d=a-b;return atan2(sin(d),cos(d));};
export const damp=(cur,target,rate,dt)=>cur+(target-cur)*(1-exp(-rate*dt));

export const hash=(x,y,s=0)=>{
  let n=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul((s|0)+17,1274126177);
  n=Math.imul(n^(n>>>13),1274126177);
  n^=n>>>16;
  n=Math.imul(n,2246822519);
  return((n^(n>>>13))>>>0)/4294967296;
};

export const RNG=seed=>{
  let a=(seed*4294967296)>>>0||1;
  const f=()=>{
    a=(a+0x6D2B79F5)|0;
    let t=Math.imul(a^(a>>>15),1|a);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return((t^(t>>>14))>>>0)/4294967296;
  };
  f.r=(p,q)=>p+(q-p)*f();
  f.i=n=>floor(f()*n);
  f.p=arr=>arr[floor(f()*arr.length)];
  return f;
};

export const vnoise=(x,y,s)=>{
  const i=floor(x),j=floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);
  return lerp(lerp(hash(i,j,s),hash(i+1,j,s),a),lerp(hash(i,j+1,s),hash(i+1,j+1,s),a),b);
};

export const fbm2=(x,y,s,oct=4,gain=.5)=>{
  let v=0,amp=1,tot=0;
  for(let o=0;o<oct;o++){v+=vnoise(x,y,s+o*7)*amp;tot+=amp;amp*=gain;x=x*2.03+17.1;y=y*2.03-9.7;}
  return v/tot;
};
