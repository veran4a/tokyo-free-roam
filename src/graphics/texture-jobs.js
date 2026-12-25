import {PI,sin,cos,abs,min,max,floor,round,sqrt,pow,clamp,lerp,sstep,hash,RNG} from '../core/math.js';

const JF='"Yu Gothic UI","Yu Gothic","Meiryo","Hiragino Sans","Noto Sans JP","Noto Sans CJK JP",sans-serif';
const cv=(w,h=w)=>{const c=new OffscreenCanvas(w,h);return[c,c.getContext('2d',{willReadFrequently:true})];};
const mkTex=(c,srgb=false,rep=null,wrap=true)=>({canvas:c,srgb,rep,wrap});
function fbm(size,base,oct,seed,gain=.5){
  const out=new Float32Array(size*size);let amp=1,tot=0,n=base;
  for(let o=0;o<oct;o++){
    const L=new Float32Array(n*n);for(let k=0;k<n*n;k++)L[k]=hash(k,o,seed);
    const I0=new Int32Array(size),I1=new Int32Array(size),W=new Float32Array(size);
    for(let x=0;x<size;x++){const f=x/size*n,i=floor(f),t=f-i;I0[x]=i%n;I1[x]=(i+1)%n;W[x]=t*t*(3-2*t);}
    for(let y=0,k=0;y<size;y++){const a=I0[y]*n,b=I1[y]*n,v=W[y];for(let x=0;x<size;x++,k++){const i=I0[x],j=I1[x],u=W[x];const p=L[a+i]+(L[a+j]-L[a+i])*u,q=L[b+i]+(L[b+j]-L[b+i])*u;out[k]+=(p+(q-p)*v)*amp;}}
    tot+=amp;amp*=gain;n*=2;
  }
  for(let k=0;k<out.length;k++)out[k]/=tot;
  return out;
}
function normalFrom(h,size,str){
  const [c,x]=cv(size),im=x.createImageData(size,size),d=im.data,m=size-1;
  for(let j=0,k=0;j<size;j++){const up=((j-1)&m)*size,dn=((j+1)&m)*size,r=j*size;for(let i=0;i<size;i++,k+=4){
    const dx=(h[r+((i-1)&m)]-h[r+((i+1)&m)])*str,dy=(h[dn+i]-h[up+i])*str,l=1/sqrt(dx*dx+dy*dy+1);
    d[k]=(dx*l*.5+.5)*255;d[k+1]=(dy*l*.5+.5)*255;d[k+2]=(l*.5+.5)*255;d[k+3]=255;}}
  x.putImageData(im,0,0);return c;
}
const lum=(c)=>{const s=c.width,d=c.getContext('2d').getImageData(0,0,s,s).data,o=new Float32Array(s*s);for(let k=0;k<o.length;k++)o[k]=d[k*4]/255;return o;};
const pix=(size,fn)=>{const [c,x]=cv(size),im=x.createImageData(size,size),d=im.data,o=[0,0,0];for(let k=0,n=size*size;k<n;k++){fn(k,o);d[k*4]=o[0];d[k*4+1]=o[1];d[k*4+2]=o[2];d[k*4+3]=255;}x.putImageData(im,0,0);return c;};
const T={};

function texNoise(){
  const a=fbm(1024,4,6,1),b=fbm(1024,8,6,2),d=fbm(1024,16,5,3);
  T.noise=mkTex(pix(1024,(k,o)=>{o[0]=a[k]*255;o[1]=b[k]*255;o[2]=d[k]*255;}));
}
function texAsphalt(){
  const S=2048,big=fbm(S,4,5,11),mid=fbm(S,32,4,12),fine=fbm(S,512,2,13),h=new Float32Array(S*S);
  const [cc,cx]=cv(S);cx.fillStyle='#fff';cx.fillRect(0,0,S,S);
  const r=RNG(.31);cx.lineCap='round';
  for(let n=0;n<16;n++){let x=r()*S,y=r()*S,a=r()*6.3;cx.strokeStyle='rgba(0,0,0,'+r.r(.35,.8)+')';cx.lineWidth=r.r(1.5,4);cx.beginPath();cx.moveTo(x,y);for(let k=0;k<26;k++){a+=r.r(-.55,.55);x+=cos(a)*r.r(8,30);y+=sin(a)*r.r(8,30);cx.lineTo(x,y);}cx.stroke();}
  for(let n=0;n<5;n++){cx.fillStyle='rgba(60,60,60,.35)';cx.fillRect(r()*S*.8,r()*S*.8,r.r(150,420),r.r(150,500));}
  const cr=lum(cc);
  for(let k=0;k<h.length;k++)h[k]=fine[k]*.75+mid[k]*.35+hash(k,7)*.16-(1-cr[k])*.45;
  T.asphN=mkTex(normalFrom(h,S,2.6),false);
  T.asph=mkTex(pix(S,(k,o)=>{const g=(34+big[k]*26+(fine[k]-.5)*46+(hash(k,3)-.5)*16)*(.45+.55*cr[k]);o[0]=g*.98;o[1]=g;o[2]=g*1.06;}),true);
  T.asphR=mkTex(pix(S,(k,o)=>{o[0]=0;o[1]=clamp(.62+big[k]*.35+(fine[k]-.5)*.3,0,1)*255;o[2]=0;}));
}
function texWalk(){
  const S=2048,n=20,s=S/n,[c,x]=cv(S),[h,hx]=cv(S),r=RNG(.77);
  hx.fillStyle='#222';hx.fillRect(0,0,S,S);x.fillStyle='#3a393c';x.fillRect(0,0,S,S);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const v=r.r(88,128)|0,w=(i+j)%2?6:0;x.fillStyle=`rgb(${v+w},${v+w-3},${v+w-6})`;x.fillRect(i*s+2,j*s+2,s-4,s-4);const g=r.r(170,215)|0;hx.fillStyle=`rgb(${g},${g},${g})`;hx.beginPath();hx.roundRect(i*s+3,j*s+3,s-6,s-6,7);hx.fill();}
  const f=fbm(S,8,7,21),im=x.getImageData(0,0,S,S),d=im.data;for(let k=0;k<f.length;k++){const m=.62+f[k]*.72;d[k*4]*=m;d[k*4+1]*=m;d[k*4+2]*=m;}x.putImageData(im,0,0);
  const L=lum(h);for(let k=0;k<L.length;k++)L[k]=L[k]*1.4+f[k]*.6;
  T.walk=mkTex(c,true);T.walkN=mkTex(normalFrom(L,S,2.4));
}
function texConc(){
  const S=2048,a=fbm(S,4,8,31),b=fbm(S,64,4,32),[lc,lx]=cv(S);lx.fillStyle='#fff';lx.fillRect(0,0,S,S);lx.fillStyle='#777';
  for(let i=0;i<4;i++){lx.fillRect(i*512,0,5,S);lx.fillRect(0,i*512,S,5);for(let j=0;j<4;j++)for(const [u,v] of[[90,90],[420,90],[90,420],[420,420]]){lx.beginPath();lx.arc(i*512+u,j*512+v,11,0,7);lx.fill();}}
  const g=lx.createLinearGradient(0,0,0,512);g.addColorStop(0,'rgba(0,0,0,.3)');g.addColorStop(1,'rgba(0,0,0,0)');const r=RNG(.5);
  for(let n=0;n<70;n++){lx.save();lx.translate(r()*S,floor(r()*4)*512);lx.fillStyle=g;lx.fillRect(0,0,r.r(6,50),r.r(100,500));lx.restore();}
  const L=lum(lc);
  T.conc=mkTex(pix(S,(k,o)=>{const v=(150+a[k]*85+(b[k]-.5)*30)*(.55+.45*L[k]);o[0]=v;o[1]=v*.985;o[2]=v*.96;}),true);
  const h=new Float32Array(S*S);for(let k=0;k<h.length;k++)h[k]=L[k]*1.2+b[k]*.7+a[k];
  T.concN=mkTex(normalFrom(h,S,2));
}
function texFacade(kind){
  const S=2048,n=8,s=256,[c,x]=cv(S),[h,hx]=cv(S),[m,mx]=cv(S),[e,ex]=cv(S),r=RNG(.13+kind.length*.17+kind.charCodeAt(0)*.01);
  const all=(col,hh,ro,me)=>{x.fillStyle=col;x.fillRect(0,0,S,S);hx.fillStyle=`rgb(${hh},${hh},${hh})`;hx.fillRect(0,0,S,S);mx.fillStyle=`rgb(0,${ro},${me})`;mx.fillRect(0,0,S,S);};
  ex.fillStyle='#000';ex.fillRect(0,0,S,S);
  const R=(a,b,w,q,col,hh,ro,me)=>{if(col){x.fillStyle=col;x.fillRect(a,b,w,q);}if(hh!=null){hx.fillStyle=`rgb(${hh},${hh},${hh})`;hx.fillRect(a,b,w,q);}if(ro!=null){mx.fillStyle=`rgb(0,${ro},${me||0})`;mx.fillRect(a,b,w,q);}};
  const E=(a,b,w,q,v=255)=>{ex.fillStyle=`rgb(${v},${v},${v})`;ex.fillRect(a,b,w,q);};
  if(kind==='glass'){
    all('#0a121c',120,16,235);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=i*s,b=j*s,v=r.r(0,14)|0;
      R(a,b,s,s,`rgb(${9+v*.5|0},${18+v|0},${30+v*1.3|0})`,120+(r()*8|0),14,230);
      R(a,b+204,s,52,`rgb(${20+v},${27+v},${38+v})`,132,70,200);
      E(a+5,b+8,s-10,194);
      if(r()<.35){const q=r.r(30,120)|0;ex.fillStyle='rgba(70,70,70,.85)';ex.fillRect(a+5,b+8,s-10,q);for(let k=0;k<q;k+=6)R(a+5,b+8+k,s-10,2,'rgba(190,200,210,.12)');}
      R(a,b,5,s,'#7d858e',230,80,240);R(a+s-4,b,4,s,'#59616a',225,80,240);R(a,b,s,7,'#6b737c',220,85,240);R(a,b+200,s,6,'#59616a',215,85,240);
      E(a,b,5,s,0);E(a+s-4,b,4,s,0);}
  }else if(kind==='office'){
    all('#9a968f',200,190,0);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=i*s,b=j*s,v=r.r(-8,8)|0;
      R(a,b,s,s,`rgb(${142+v},${138+v},${132+v})`,205,185,0);R(a,b+s-3,s,3,'#5e5b56',150,200,0);R(a,b+s-60,s,2,'#6f6c66',170,200,0);
      R(a+14,b+40,s-28,150,'#10151c',60,18,200);E(a+18,b+44,s-36,142);
      R(a+14,b+40,s-28,5,'#3c4046',110,90,220);R(a+14,b+186,s-28,6,'#b8b4ac',250,120,40);R(a+126,b+40,5,150,'#4b5057',120,90,220);E(a+126,b+40,5,150,0);
      if(r()<.5){const q=r.r(20,130)|0;ex.fillStyle='rgba(120,120,120,.8)';ex.fillRect(a+18,b+44,s-36,q);}
      R(a,b,6,s,'#7d7a74',235,180,0);}
  }else if(kind==='resi'){
    all('#b7a997',200,170,0);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=i*s,b=j*s;
      for(let q=0;q<16;q++)for(let p=0;p<8;p++){const v=r.r(-14,14)|0;R(a+p*32+(q%2?0:16)-16,b+q*16,31,15,`rgb(${168+v},${146+v},${126+v})`,200+(r()*20|0),150,0);}
      R(a+34,b+56,188,192,'#3b3d40',90,90,150);R(a+42,b+64,84,180,'#12171d',50,20,190);R(a+130,b+64,84,180,'#12171d',58,20,190);
      E(a+42,b+64,84,180);E(a+130,b+64,84,180);
      if(r()<.65){const q=r()<.5?a+42:a+130;ex.fillStyle='rgba(95,95,95,.9)';ex.fillRect(q,b+64,84,180);for(let k=0;k<84;k+=9){ex.fillStyle='rgba(20,20,20,.35)';ex.fillRect(q+k,b+64,3,180);}}
      R(a+226,b+150,26,70,'#d5d2ca',240,140,30);}
  }else{
    all('#6d4a3f',200,150,0);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=i*s,b=j*s,k0=(j+i*3)%5===0;
      for(let q=0;q<21;q++)for(let p=0;p<6;p++){const v=r.r(-13,13)|0;R(a+p*43+(q%2?0:21)-21,b+q*12.2,41.5,11,`rgb(${104+v},${72+v},${62+v})`,205+(r()*24|0),135,0);}
      if(k0){R(a+50,b+80,156,100,'#c8c8c4',235,130,60);hx.fillStyle='#505050';x.fillStyle='#3a3c3e';x.beginPath();x.arc(a+110,b+130,40,0,7);x.fill();hx.beginPath();hx.arc(a+110,b+130,40,0,7);hx.fill();x.strokeStyle='#8c8f90';x.lineWidth=2;for(let q=8;q<40;q+=7){x.beginPath();x.arc(a+110,b+130,q,0,7);x.stroke();}}
      else{R(a+44,b+44,168,150,'#cfccc4',245,120,80);R(a+52,b+52,74,134,'#10141a',45,18,190);R(a+131,b+52,74,134,'#10141a',52,18,190);E(a+52,b+52,74,134);E(a+131,b+52,74,134);
        if(r()<.5){ex.fillStyle='rgba(80,80,80,.85)';ex.fillRect(a+52,b+52,153,r.r(30,134));}
        R(a+40,b+190,176,9,'#b9b5ac',255,150,0);}
      R(a+240,b,7,s,'#8b8780',250,120,90);}
  }
  const f=fbm(S,8,6,41),im=x.getImageData(0,0,S,S),d=im.data;for(let k=0;k<f.length;k++){const q=.72+f[k]*.5;d[k*4]*=q;d[k*4+1]*=q;d[k*4+2]*=q;}x.putImageData(im,0,0);
  T[kind]={map:mkTex(c,true),n:mkTex(normalFrom(lum(h),S,kind==='glass'?1.6:3)),m:mkTex(m),e:mkTex(e)};
}
export const NEON=['#ff2d6f','#ff5b2e','#ffd23e','#38f2ff','#4d8bff','#a45bff','#49ff9a','#ffffff','#ff3ad0'];
const VT=['居酒屋','ラーメン','カラオケ','焼肉','寿司','酒場','薬局','歯科','麻雀','喫茶店','焼鳥','餃子','本屋','美容室','質屋','ホテル','整体院','時計店','中華料理','天ぷら','うなぎ','そば処','ゲーム','漫画喫茶','鉄板焼','おでん','立呑処','写真館','印刷所','不動産','眼鏡店','串カツ','海鮮丼','純喫茶','占い館','銭湯'];
const HT=['新宿横丁','東京食堂','歌舞伎通り','渋谷電気','夜桜酒場','二十四時間営業','大安売り','回転寿司','極上焼肉','深夜食堂','電脳市場','音楽館','遊技場','中古カメラ','立体駐車場','温泉','珈琲館','お好み焼き','薬と化粧品','文具と本','銀座商会','ゲームセンター','うどん','カレーの店','串焼き','旅行案内','楽器店','革靴修理','花屋','牛丼'];
function glowText(x,t,px,py,size,col,blur=22){x.font=`900 ${size}px ${JF}`;x.textAlign='center';x.textBaseline='middle';x.shadowColor=col;x.shadowBlur=blur;x.fillStyle=col;x.fillText(t,px,py);x.shadowBlur=blur*.4;x.fillStyle='#fff';x.globalAlpha=.72;x.fillText(t,px,py);x.globalAlpha=1;x.shadowBlur=0;}
function texSigns(){
  const [c,x]=cv(2048),r=RNG(.42);x.fillStyle='#000';x.fillRect(0,0,2048,2048);
  for(let k=0;k<64;k++){const ox=(k%16)*128,oy=(k>>4)*512,t=VT[k%VT.length],col=r.p(NEON),solid=r()<.45;x.save();x.beginPath();x.rect(ox,oy,128,512);x.clip();
    if(solid){const g=x.createLinearGradient(ox,oy,ox,oy+512);g.addColorStop(0,col);g.addColorStop(1,r.p(['#b3123c','#152a8f','#7a1a8c','#0f6e5a','#c2400c']));x.fillStyle=g;x.fillRect(ox+4,oy+4,120,504);x.strokeStyle='#fff';x.lineWidth=4;x.strokeRect(ox+10,oy+10,108,492);}
    else{x.fillStyle='#090811';x.fillRect(ox+4,oy+4,120,504);x.shadowColor=col;x.shadowBlur=16;x.strokeStyle=col;x.lineWidth=6;x.strokeRect(ox+13,oy+13,102,486);x.shadowBlur=0;}
    const n=t.length,sz=min(92,430/n);for(let q=0;q<n;q++){const ch=t[q],cy=oy+256+(q-(n-1)/2)*(440/max(n,3.2));if(ch==='ー'){x.save();x.translate(ox+64,cy);x.rotate(PI/2);if(solid){x.fillStyle='#fff';x.font=`900 ${sz}px ${JF}`;x.textAlign='center';x.textBaseline='middle';x.fillText(ch,0,0);}else glowText(x,ch,0,0,sz,col);x.restore();}
      else if(solid){x.fillStyle=col==='#ffffff'||col==='#ffd23e'?'#1a0d18':'#fff';x.font=`900 ${sz}px ${JF}`;x.textAlign='center';x.textBaseline='middle';x.fillText(ch,ox+64,cy);}else glowText(x,ch,ox+64,cy,sz,col);}
    x.restore();}
  T.sign=mkTex(c,true,null,false);
  const [d,y]=cv(2048);y.fillStyle='#000';y.fillRect(0,0,2048,2048);
  for(let k=0;k<64;k++){const ox=(k%4)*512,oy=(k>>2)*128,t=HT[k%HT.length],col=r.p(NEON),m=k%3;y.save();y.beginPath();y.rect(ox,oy,512,128);y.clip();
    if(k>=56){const D=[['渋谷','Shibuya','↑ 2 km'],['新宿','Shinjuku','↗ 4 km'],['羽田空港','Haneda','↑ 12 km'],['銀座','Ginza','↗ 3 km'],['箱崎','Hakozaki','↑ 5 km'],['横浜','Yokohama','↑ 28 km'],['池袋','Ikebukuro','↗ 6 km'],['湾岸線','Bayshore','↑ B']][k-56];
      y.fillStyle='#04693f';y.fillRect(ox,oy,512,128);y.strokeStyle='#fff';y.lineWidth=5;y.beginPath();y.roundRect(ox+7,oy+7,498,114,12);y.stroke();y.fillStyle='#fff';y.textAlign='left';y.textBaseline='middle';y.font=`900 56px ${JF}`;y.fillText(D[0],ox+30,oy+48);y.font='600 26px Bahnschrift,Arial';y.fillText(D[1],ox+32,oy+97);y.textAlign='right';y.font='700 40px Bahnschrift,Arial';y.fillText(D[2],ox+482,oy+64);}
    else if(m===0){y.fillStyle='#07060d';y.fillRect(ox,oy,512,128);y.strokeStyle=col;y.shadowColor=col;y.shadowBlur=18;y.lineWidth=5;y.strokeRect(ox+12,oy+12,488,104);y.shadowBlur=0;glowText(y,t,ox+256,oy+66,min(78,430/t.length),col);}
    else{const g=y.createLinearGradient(ox,oy,ox+512,oy);g.addColorStop(0,m===1?col:'#f8f4ea');g.addColorStop(1,m===1?r.p(['#d0104c','#1c37b8','#0c8f6c','#e0600a']):'#ffe9c4');y.fillStyle=g;y.fillRect(ox+3,oy+3,506,122);y.fillStyle=m===1?'#fff':r.p(['#b0102c','#10316e','#1a1a1a','#0a5a3a']);y.font=`900 ${min(80,440/t.length)}px ${JF}`;y.textAlign='center';y.textBaseline='middle';y.fillText(t,ox+256,oy+68);}
    y.restore();}
  T.signh=mkTex(d,true,null,false);
}
function texBill(){
  const W=1024,H=512,[c,x]=cv(4096,2048),r=RNG(.9);
  const TX=['夜を走れ','東京 二〇四〇','桜フェスティバル','一杯入魂','未来の音','星降る街','限界を超えろ','猫と暮らす','電光石火','冷たい一口','富士の水','踊れ東京','宇宙旅行','夏祭り','新世界','おかえり'];
  for(let k=0;k<16;k++){const ox=(k%4)*W,oy=(k>>2)*H;x.save();x.beginPath();x.rect(ox,oy,W,H);x.clip();x.translate(ox,oy);
    const P=[['#2b0a5e','#ff2f7d'],['#021a4a','#17c3ff'],['#ff8fb8','#ffe3ee'],['#a30f1c','#ffb52e'],['#120a2e','#8f45ff'],['#03102b','#2b57ff'],['#111','#ff4316'],['#ffcf4a','#ff7a3d']][k%8];
    const g=x.createLinearGradient(0,0,W*.4,H);g.addColorStop(0,P[0]);g.addColorStop(1,P[1]);x.fillStyle=g;x.fillRect(0,0,W,H);
    const m=k%8;
    if(m===0){x.fillStyle='#ffd35c';x.beginPath();x.arc(740,250,150,0,7);x.fill();for(let q=0;q<9;q++){x.fillStyle=P[1];x.fillRect(560,250+q*18,360,4+q*1.6);}x.fillStyle='#0c0620';for(let q=0;q<16;q++){const w=r.r(40,90),h=r.r(60,220);x.fillRect(q*68,H-h,w,h);}}
    if(m===1){x.fillStyle='#dff6ff';x.beginPath();x.moveTo(420,H);x.lineTo(700,150);x.lineTo(760,150);x.lineTo(1040,H);x.fill();x.fillStyle='#0c3f86';x.beginPath();x.moveTo(420,H);x.lineTo(590,300);x.lineTo(640,340);x.lineTo(690,290);x.lineTo(740,350);x.lineTo(800,290);x.lineTo(870,300);x.lineTo(1040,H);x.fill();}
    if(m===2){for(let q=0;q<46;q++){x.save();x.translate(r.r(430,W),r()*H);x.rotate(r()*6);const s=r.r(18,54);x.fillStyle=r.p(['#ff5d95','#fff','#ff86b3']);for(let p=0;p<5;p++){x.rotate(PI*2/5);x.beginPath();x.ellipse(0,-s*.55,s*.32,s*.55,0,0,7);x.fill();}x.fillStyle='#ffd34d';x.beginPath();x.arc(0,0,s*.16,0,7);x.fill();x.restore();}}
    if(m===3){x.fillStyle='#fff4dc';x.beginPath();x.ellipse(740,250,210,62,0,0,7);x.fill();x.fillStyle='#d9701b';x.beginPath();x.ellipse(740,252,186,48,0,0,7);x.fill();x.fillStyle='#1d1d26';x.beginPath();x.moveTo(530,258);x.quadraticCurveTo(580,460,740,460);x.quadraticCurveTo(900,460,950,258);x.quadraticCurveTo(740,340,530,258);x.fill();x.strokeStyle='#ffe7a3';x.lineWidth=7;for(let q=0;q<9;q++){x.beginPath();x.arc(620+q*30,250,26,PI,0);x.stroke();}x.fillStyle='#fff';x.beginPath();x.arc(690,236,34,0,7);x.fill();x.fillStyle='#ff9d1e';x.beginPath();x.arc(690,236,17,0,7);x.fill();x.strokeStyle='rgba(255,255,255,.5)';x.lineWidth=10;for(let q=0;q<3;q++){x.beginPath();x.moveTo(660+q*80,170);x.bezierCurveTo(620+q*80,120,710+q*80,90,670+q*80,30);x.stroke();}}
    if(m===4){for(let q=0;q<44;q++){const h=60+abs(sin(q*.41)*cos(q*.17))*330;x.fillStyle=`hsl(${190+q*3.4},100%,64%)`;x.fillRect(440+q*13,256-h/2,8,h);}}
    if(m===5){for(let q=0;q<220;q++){x.fillStyle=`rgba(255,255,255,${r()})`;x.beginPath();x.arc(r()*W,r()*H,r.r(.6,3),0,7);x.fill();}x.fillStyle='#ffb36b';x.beginPath();x.arc(770,240,112,0,7);x.fill();x.strokeStyle='#ffe3c0';x.lineWidth=15;x.beginPath();x.ellipse(770,240,204,42,-.35,0,7);x.stroke();}
    if(m===6){x.strokeStyle='#ffcb3b';for(let q=0;q<26;q++){x.lineWidth=r.r(2,9);const y=r()*H;x.beginPath();x.moveTo(r()*500,y);x.lineTo(W,y-60);x.stroke();}x.fillStyle='#fff';x.beginPath();x.moveTo(470,350);x.bezierCurveTo(560,300,600,300,680,250);x.bezierCurveTo(780,205,850,250,960,300);x.lineTo(980,352);x.fill();x.fillStyle='#111';for(const q of[580,890]){x.beginPath();x.arc(q,350,44,0,7);x.fill();}}
    if(m===7){x.fillStyle='#fff';x.beginPath();x.arc(760,290,165,0,7);x.fill();x.beginPath();x.moveTo(610,230);x.lineTo(630,60);x.lineTo(740,150);x.fill();x.beginPath();x.moveTo(910,230);x.lineTo(890,60);x.lineTo(780,150);x.fill();x.fillStyle='#23202b';for(const q of[700,820]){x.beginPath();x.ellipse(q,270,17,27,0,0,7);x.fill();}x.fillStyle='#ff6f91';x.beginPath();x.moveTo(745,325);x.lineTo(775,325);x.lineTo(760,342);x.fill();x.strokeStyle='#23202b';x.lineWidth=5;x.beginPath();x.arc(743,342,17,0,PI);x.stroke();x.beginPath();x.arc(777,342,17,0,PI);x.stroke();}
    const t=TX[k],fs=min(120,470/t.length*1.02),dk=m===2||m===7;x.font=`900 ${fs}px ${JF}`;x.textAlign='left';x.textBaseline='middle';x.shadowColor=dk?'rgba(255,255,255,.6)':'rgba(0,0,0,.6)';x.shadowBlur=20;x.fillStyle=dk?'#5a1038':'#fff';x.fillText(t,42,H*.42);x.shadowBlur=0;x.font='600 34px Bahnschrift,Arial';x.fillText(['Midnight Line','Neo Edo','Hanami 2026','Tonkotsu','Hibiki Audio','Orbit Tours','Redline','Neko Life'][m],46,H*.42+fs*.72+18);
    x.restore();}
  T.bill=mkTex(c,true,null,false);
}
function texShop(){
  const W=1024,H=512,[c,x]=cv(2048),r=RNG(.61);
  const N=['コンビニ 二十四','麺屋 桜','薬局 みどり','居酒屋 月','ゲーム館','カフェ 朝霧','書店 青空','洋服店 絹'];
  const PAL=[['#0c8a4d','#ff8a1c','#eef6ff'],['#a3101d','#ffd47a','#ffcf8f'],['#0fa06a','#fff','#f2fff8'],['#3a1a10','#ffbd59','#ffae58'],['#4b14c8','#29f0ff','#c98cff'],['#4a3526','#fff0d6','#ffd9a0'],['#134a9c','#fff','#fff3da'],['#1b1b20','#fff','#fff0e2']];
  for(let k=0;k<8;k++){const ox=(k%2)*W,oy=(k>>1)*H,[a,b,l]=PAL[k];x.save();x.beginPath();x.rect(ox,oy,W,H);x.clip();x.translate(ox,oy);
    x.fillStyle='#17161b';x.fillRect(0,0,W,H);
    const g=x.createLinearGradient(0,110,0,H);g.addColorStop(0,l);g.addColorStop(1,'#5c5048');x.fillStyle=g;x.fillRect(20,112,W-40,H-130);
    x.fillStyle='rgba(255,255,255,.95)';for(let q=0;q<7;q++)x.fillRect(50+q*140,124,96,9);
    if(k===1||k===3){for(let q=0;q<9;q++){x.fillStyle='rgba(60,25,10,.75)';x.fillRect(40+q*108,330,70,16);x.fillRect(66+q*108,346,14,120);}x.fillStyle='rgba(90,40,16,.8)';x.fillRect(20,290,W-40,26);for(let q=0;q<26;q++){x.fillStyle=r.p(['#d33','#eec','#483','#fa3','#357']);x.fillRect(40+q*36,250,16,40);}}
    else for(let s=0;s<4;s++){x.fillStyle='rgba(40,36,40,.55)';x.fillRect(30,214+s*68,W-60,6);let px=32;while(px<W-44){const bw=r.r(7,15),h=r.r(20,54),n=1+r.i(5),hu=r()*360,sa=k===6||k===7?r.r(8,32):r.r(18,62),li=r.r(24,74);for(let q=0;q<n&&px<W-44;q++){const Y=214+s*68;const g2=x.createLinearGradient(px,0,px+bw,0);g2.addColorStop(0,`hsl(${hu},${sa}%,${li*.62}%)`);g2.addColorStop(.35,`hsl(${hu},${sa}%,${li}%)`);g2.addColorStop(1,`hsl(${hu},${sa}%,${li*.5}%)`);x.fillStyle=g2;x.beginPath();x.roundRect(px,Y-h,bw-1,h,[3,3,0,0]);x.fill();x.fillStyle=`hsla(${hu+180},40%,88%,.75)`;x.fillRect(px+1.5,Y-h*.62,bw-4,h*.26);px+=bw;}px+=r.r(1,7);}
      const sg=x.createLinearGradient(0,150+s*68,0,214+s*68);sg.addColorStop(0,'rgba(20,14,24,.62)');sg.addColorStop(.45,'rgba(20,14,24,.05)');x.fillStyle=sg;x.fillRect(24,150+s*68,W-48,64);x.fillStyle='rgba(255,250,240,.8)';x.fillRect(24,214+s*68,W-48,5);for(let q=0;q<26;q++){x.fillStyle=r.p(['#e33','#fd3','#fff','#fff']);x.fillRect(40+q*37,215+s*68,14,4);}}
    for(let q=0;q<4;q++){const px=r.r(70,900),z=r.r(.92,1.06),b0=H-26;x.save();x.translate(px,b0);x.scale(z*(r()<.5?-1:1),z);x.filter='blur(1.2px)';x.fillStyle=r.p(['#1b1722','#2a2024','#17202c','#30281f']);x.beginPath();x.ellipse(0,-196,12,15.5,0,0,7);x.fill();x.beginPath();x.moveTo(-6,-184);x.lineTo(6,-184);x.bezierCurveTo(10,-172,25,-172,27,-158);x.lineTo(31,-104);x.lineTo(24,-86);x.lineTo(21,-126);x.lineTo(19,-92);x.lineTo(17,0);x.lineTo(4,0);x.lineTo(1,-78);x.lineTo(-5,0);x.lineTo(-18,0);x.lineTo(-19,-92);x.lineTo(-22,-126);x.lineTo(-27,-90);x.lineTo(-32,-104);x.lineTo(-27,-158);x.bezierCurveTo(-25,-172,-10,-172,-6,-184);x.fill();x.restore();}
    x.fillStyle='#24242a';for(let q=0;q<=6;q++)x.fillRect(16+q*164,108,8,H);x.fillRect(0,H-26,W,26);
    x.fillStyle='rgba(255,255,255,.07)';x.beginPath();x.moveTo(100,110);x.lineTo(320,110);x.lineTo(180,H);x.lineTo(-40,H);x.fill();
    x.fillStyle=a;x.fillRect(0,0,W,106);x.fillStyle=b;x.fillRect(0,96,W,12);x.fillStyle=k===1?'#ffe6a8':'#fff';x.font=`900 70px ${JF}`;x.textAlign='center';x.textBaseline='middle';x.fillText(N[k],W/2,52);
    if(k===1||k===3)for(let q=0;q<8;q++){x.fillStyle=a;x.fillRect(330+q*46,108,43,66);x.fillStyle='#fff';x.font=`900 30px ${JF}`;x.fillText('営業中春夏秋冬酒'[q],351+q*46,142);}
    x.restore();}
  T.shop=mkTex(c,true,null,false);
}
function texDecal(){
  const [c,x]=cv(2048);x.clearRect(0,0,2048,2048);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';
  const pa=(ox,oy,f)=>{x.save();x.translate(ox,oy);f();x.restore();};
  pa(512,512,()=>{x.beginPath();x.moveTo(0,-480);x.lineTo(150,-120);x.lineTo(48,-120);x.lineTo(48,480);x.lineTo(-48,480);x.lineTo(-48,-120);x.lineTo(-150,-120);x.fill();});
  pa(1536,512,()=>{x.font=`900 330px ${JF}`;'止まれ'.split('').forEach((t,i)=>x.fillText(t,0,-330+i*330));});
  pa(512,1536,()=>{x.fillStyle='#ffb52e';x.font='700 620px Bahnschrift,Arial';x.scale(.95,1.5);x.fillText('50',0,20);});
  const r=RNG(.2);for(let q=0;q<1700;q++){const a=r()*6.3,d=pow(r(),.6)*500;x.save();x.translate(1536+cos(a)*d,1536+sin(a)*d);x.rotate(r()*6.3);x.fillStyle=r.p(['#ffc4d8','#ffb0cb','#ffe0ea']);x.beginPath();x.ellipse(0,0,7,4.4,0,0,7);x.fill();x.restore();}
  const n=lum(pix(512,(k,o)=>{o[0]=hash(k,5)*255;})),im=x.getImageData(0,0,2048,1024),d=im.data;for(let y=0;y<1024;y++)for(let i=0;i<2048;i++){const v=n[((y>>1)&511)*512+((i>>1)&511)];if(v<.2)d[(y*2048+i)*4+3]*=.25;}x.putImageData(im,0,0);
  T.decal=mkTex(c,true,null,false);
}
function texBlossom(){
  const [c,x]=cv(2048),r=RNG(.8);
  for(let k=0;k<4;k++){const ox=512+(k%2)*1024,oy=512+(k>>1)*1024;
    x.strokeStyle='#3b2620';for(let q=0;q<7;q++){x.lineWidth=r.r(4,11);const a=r()*6.3;x.beginPath();x.moveTo(ox,oy);x.quadraticCurveTo(ox+cos(a+.4)*200,oy+sin(a+.4)*200,ox+cos(a)*400,oy+sin(a)*400);x.stroke();}
    for(let q=0;q<210;q++){const a=r()*6.3,d=pow(r(),.55)*425,s=r.r(24,46);x.save();x.translate(ox+cos(a)*d,oy+sin(a)*d);x.rotate(r()*6.3);x.scale(1,r.r(.55,1));const l=r.r(76,95);
      for(let p=0;p<5;p++){x.rotate(PI*2/5);const g=x.createRadialGradient(0,0,2,0,-s*.6,s);g.addColorStop(0,`hsl(340,72%,${l-13}%)`);g.addColorStop(1,`hsl(344,70%,${min(l+3,97)}%)`);x.fillStyle=g;x.beginPath();x.moveTo(0,0);x.bezierCurveTo(-s*.62,-s*.4,-s*.4,-s*1.05,-s*.08,-s);x.lineTo(0,-s*.88);x.lineTo(s*.08,-s);x.bezierCurveTo(s*.4,-s*1.05,s*.62,-s*.4,0,0);x.fill();}
      x.fillStyle='#d8456f';x.beginPath();x.arc(0,0,s*.13,0,7);x.fill();x.restore();}}
  T.blossom=mkTex(c,true,null,false);
}
function texGrass(){
  const S=2048,[c,x]=cv(S),[h,hx]=cv(S),r=RNG(.36);x.fillStyle='#1c2a12';x.fillRect(0,0,S,S);hx.fillStyle='#202020';hx.fillRect(0,0,S,S);x.lineCap=hx.lineCap='round';
  for(let k=0;k<70000;k++){const a=r()*S,b=r()*S,l=r.r(10,30),t=r()*6.3,ex=a+cos(t)*l,ey=b+sin(t)*l,w=r.r(1.5,3.4),g=(k/70000*150+60)|0;x.strokeStyle=`hsl(${r.r(74,112)},${r.r(28,52)}%,${r.r(13,20)+k/70000*16}%)`;x.lineWidth=w;x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+cos(t+.5)*l*.5,b+sin(t+.5)*l*.5,ex,ey);x.stroke();hx.strokeStyle=`rgb(${g},${g},${g})`;hx.lineWidth=w;hx.beginPath();hx.moveTo(a,b);hx.lineTo(ex,ey);hx.stroke();}
  const f=fbm(S,4,6,71),im=x.getImageData(0,0,S,S),d=im.data;for(let k=0;k<f.length;k++){const m=.45+f[k]*1.15;d[k*4]*=m*1.05;d[k*4+1]*=m;d[k*4+2]*=m*.9;}x.putImageData(im,0,0);
  T.grass=mkTex(c,true);T.grassN=mkTex(normalFrom(lum(h),S,2.2));
}
function texCarbon(){
  const S=2048,n=64,s=S/n,h=new Float32Array(S*S);
  T.carbon=mkTex(pix(S,(k,o)=>{const x=k%S,y=(k/S)|0,i=(x/s)|0,j=(y/s)|0,w=((i+j)&3)<2,u=(x%s)/s,v=(y%s)/s,f=sin((w?v:u)*PI),t=.75+.25*sin((w?u:v)*PI*9);h[k]=f*.7+t*.18;const g=(w?17:30)*(.45+.55*f)*t;o[0]=g;o[1]=g*1.01;o[2]=g*1.05;}),true,[2.2,2.2]);
  T.carbonN=mkTex(normalFrom(h,S,2.2),false,[2.2,2.2]);
}
function texFlake(){
  const S=2048;T.flake=mkTex(pix(S,(k,o)=>{const x=(k%S)>>1,y=((k/S)|0)>>1;o[0]=128+(hash(x,y,1)-.5)*92;o[1]=128+(hash(x,y,2)-.5)*92;o[2]=236;}),false,[1.4,1.4]);
}
function texMisc(){
  {const [c,x]=cv(256);const g=x.createRadialGradient(128,128,4,128,128,126);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.3,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,256,256);T.dot=mkTex(c,false,null,false);}
  {const S=512,a=fbm(S,4,6,55),[c,x]=cv(S),im=x.createImageData(S,S),d=im.data;for(let k=0;k<S*S;k++){const u=(k%S)/S*2-1,v=((k/S)|0)/S*2-1,q=sqrt(u*u+v*v),f=clamp((a[k]-.28)*2.4,0,1)*sstep(1,.25,q+(a[k]-.5)*.7);d[k*4]=d[k*4+1]=d[k*4+2]=clamp(150+a[k]*150,0,255);d[k*4+3]=f*255;}x.putImageData(im,0,0);T.puff=mkTex(c,false,null,false);}
  {const W=2048,H=512,[c,x]=cv(W,H);x.fillStyle='#808080';x.fillRect(0,0,W,H);x.fillStyle='#101010';for(const q of[90,200,312,422])x.fillRect(0,q-12,W,24);for(let i=0;i<64;i++){x.save();x.translate(i*32,0);x.lineWidth=7;x.strokeStyle='#202020';x.beginPath();x.moveTo(0,0);x.lineTo(22,78);x.stroke();x.beginPath();x.moveTo(22,434);x.lineTo(0,512);x.stroke();x.beginPath();x.moveTo(4,216);x.lineTo(24,296);x.stroke();x.restore();}
    const s=2048,[q,y]=cv(s);y.drawImage(c,0,0,s,s);T.tread=mkTex(normalFrom(lum(q),s,2.5));}
  {const [c,x]=cv(1024);x.fillStyle='#8c8c90';x.fillRect(0,0,1024,1024);for(let q=150;q<512;q+=1.5){const v=120+hash(q*10|0,1)*80|0;x.strokeStyle=`rgb(${v},${v},${v+3})`;x.lineWidth=2;x.beginPath();x.arc(512,512,q,0,7);x.stroke();}x.fillStyle='#08080a';for(let i=0;i<48;i++)for(let j=0;j<4;j++){const a=i/48*PI*2+j*.09,d=250+j*68;x.beginPath();x.arc(512+cos(a)*d,512+sin(a)*d,10,0,7);x.fill();}T.disc=mkTex(c,true,null,false);}
  {const [c,x]=cv(1024,256);const g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#4a5cff');g.addColorStop(.28,'#8d4fd8');g.addColorStop(.45,'#d08a4a');g.addColorStop(.7,'#b9a68c');g.addColorStop(1,'#a8a6a4');x.fillStyle=g;x.fillRect(0,0,1024,256);T.titan=mkTex(c,true,null,false);}
}

function texLeaves(){
  const C=512,[c,x]=cv(C*4,C*2),r=RNG(.63);
  x.lineCap='round';
  const box=(k,f)=>{x.save();x.beginPath();x.rect((k%4)*C,(k>>2)*C,C,C);x.clip();x.translate((k%4)*C+C/2,(k>>2)*C+C/2);f();x.restore();};
  box(0,()=>{
    for(let q=0;q<9;q++){
      const a=-PI/2+(q-4)*.34+r.r(-.08,.08),L=r.r(170,235);
      x.strokeStyle='#4a3626';x.lineWidth=5;x.beginPath();x.moveTo(0,190);x.lineTo(cos(a)*L,190+sin(a)*L);x.stroke();
      for(let k=0;k<46;k++){const t=k/46,px=cos(a)*L*t,py=190+sin(a)*L*t,l=(1-t*.75)*58;for(const s of[1,-1]){x.strokeStyle=`hsl(${r.r(98,128)},${r.r(28,46)}%,${r.r(15,31)}%)`;x.lineWidth=r.r(5,9);x.beginPath();x.moveTo(px,py);x.lineTo(px+cos(a+s*.75)*l,py+sin(a+s*.75)*l);x.stroke();}}
    }
  });
  const leaves=(n,hue,sat,li,size,R)=>{for(let q=0;q<n;q++){const a=r()*6.3,d=pow(r(),.6)*R,s=r.r(size*.7,size*1.3);x.save();x.translate(cos(a)*d,sin(a)*d);x.rotate(r()*6.3);x.fillStyle=`hsl(${r.r(hue-14,hue+14)},${r.r(sat-8,sat+8)}%,${r.r(li-9,li+9)}%)`;x.beginPath();x.moveTo(0,-s);x.quadraticCurveTo(s*.62,-s*.2,0,s);x.quadraticCurveTo(-s*.62,-s*.2,0,-s);x.fill();x.restore();}};
  const twigs=(n,R)=>{x.strokeStyle='#3e2e22';for(let q=0;q<n;q++){const a=r()*6.3;x.lineWidth=r.r(3,8);x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(cos(a+.4)*R*.5,sin(a+.4)*R*.5,cos(a)*R,sin(a)*R);x.stroke();}};
  box(1,()=>{twigs(8,190);leaves(520,92,40,27,25,222);});
  box(2,()=>{twigs(6,180);for(let q=0;q<26;q++){const a=r()*6.3,d=r()*165,px=cos(a)*d,py=sin(a)*d;for(let k=0;k<46;k++){const b=r()*6.3,l=r.r(28,66);x.strokeStyle=`hsl(${r.r(110,142)},${r.r(24,40)}%,${r.r(13,28)}%)`;x.lineWidth=r.r(2.4,4.4);x.beginPath();x.moveTo(px,py);x.lineTo(px+cos(b)*l,py+sin(b)*l*.7);x.stroke();}}});
  box(3,()=>{for(let q=0;q<150;q++){const a=r()*6.3,d=pow(r(),.7)*190,l=r.r(50,105),t=PI/2+r.r(-.9,.9);x.save();x.translate(cos(a)*d,sin(a)*d*.8-20);x.rotate(t);x.fillStyle=`hsl(${r.r(74,98)},${r.r(36,54)}%,${r.r(25,42)}%)`;x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(l*.4,-9,l,0);x.quadraticCurveTo(l*.4,9,0,0);x.fill();x.restore();}});
  const bark=(k,h,s,l)=>box(k,()=>{x.fillStyle=`hsl(${h},${s}%,${l}%)`;x.fillRect(-C/2,-C/2,C,C);for(let q=0;q<900;q++){const a=r.r(-C/2,C/2),b=r.r(-C/2,C/2),L=r.r(30,130);x.strokeStyle=`hsla(${h+r.r(-6,6)},${s}%,${l+r.r(-12,10)}%,.6)`;x.lineWidth=r.r(1,5);x.beginPath();x.moveTo(a,b);x.lineTo(a+r.r(-5,5),b+L);x.stroke();}});
  bark(4,20,24,25);
  bark(5,82,36,36);
  box(6,()=>{twigs(7,170);leaves(640,100,36,23,17,215);});
  bark(7,30,8,42);
  T.leaves=mkTex(c,true,null,false);
}
function texTufts(){
  const [c,x]=cv(1024,512),r=RNG(.27);
  const blade=(ox,w,h,b,col)=>{x.fillStyle=col;x.beginPath();x.moveTo(ox-w,512);x.quadraticCurveTo(ox-w*.6+b*.4,512-h*.6,ox+b,512-h);x.quadraticCurveTo(ox+w*.8+b*.4,512-h*.55,ox+w,512);x.fill();};
  x.save();x.beginPath();x.rect(0,0,512,512);x.clip();
  for(let q=0;q<120;q++)blade(r.r(50,462),r.r(4,9),r.r(150,480),r.r(-80,80),`hsl(${r.r(70,104)},${r.r(30,48)}%,${r.r(17,36)}%)`);
  x.restore();x.save();x.beginPath();x.rect(512,0,512,512);x.clip();
  for(let q=0;q<64;q++)blade(768+r.r(-90,90),r.r(4,8),r.r(260,490),r.r(-130,130),`hsl(${r.r(76,102)},${r.r(48,64)}%,${r.r(24,42)}%)`);
  x.restore();
  T.tuft=mkTex(c,true,null,false);
}
function texWater(){
  const S=1024,a=fbm(S,8,6,91,.55),b=fbm(S,16,5,92,.6),h=new Float32Array(S*S);
  for(let k=0;k<h.length;k++)h[k]=(1-abs(a[k]*2-1))*1.2+b[k];
  T.waterN=mkTex(normalFrom(h,S,5));
}

export const JOBS={
  leaves:texLeaves,
  tufts:texTufts,
  water:texWater,
  noise:texNoise,
  asphalt:texAsphalt,
  walk:texWalk,
  conc:texConc,
  decal:texDecal,
  glass:()=>texFacade('glass'),
  office:()=>texFacade('office'),
  resi:()=>texFacade('resi'),
  tile:()=>texFacade('tile'),
  signs:texSigns,
  shop:texShop,
  bill:texBill,
  blossom:texBlossom,
  grass:texGrass,
  carbon:texCarbon,
  flake:texFlake,
  misc:texMisc
};

export function runJob(name){
  for(const k in T)delete T[k];
  JOBS[name]();
  const out=[];
  for(const [k,v] of Object.entries(T)){
    if(v.canvas)out.push({key:k,...v});
    else for(const [q,u] of Object.entries(v))out.push({key:k,sub:q,...u});
  }
  return out;
}
