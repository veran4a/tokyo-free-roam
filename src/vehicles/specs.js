const car=(id,name,kind,o)=>({id,name,kind,...o});

export const CARS=[
  car('kurenai','Kurenai RS','Hiper otomobil',{
    tag:'V8 çift turbo, dört çeker',maker:'Kurenai',mass:1400,cgh:.43,cgz:.02,zf:1.35,zr:-1.33,tf:.838,tr:.842,rf:.34,rr:.355,wf:.262,wr:.328,
    power:760,peak:7200,flat:.62,redline:9000,idle:950,gears:[3.45,2.36,1.75,1.36,1.10,.92,.78],final:3.6,front:.34,boost:.32,
    muF:1.42,muR:1.48,brake:1.36,cda:.72,clf:.34,clr:.52,freqF:2.5,freqR:2.6,damp:.62,travel:.15,clear:.115,steer:.60,lsd:.6,shift:.09,
    engine:{type:'v8',cyl:8,turbo:1,rough:.5,bright:.7,deep:.5},exhaust:'center',price:0}),
  car('vortessa','Vortessa V12','V12 süper otomobil',{
    tag:'Atmosferik V12, arkadan itiş',maker:'Vortessa',mass:1520,cgh:.44,cgz:-.10,zf:1.38,zr:-1.32,tf:.85,tr:.84,rf:.345,rr:.36,wf:.265,wr:.345,
    power:590,peak:8500,flat:.45,redline:9300,idle:1000,gears:[3.15,2.19,1.63,1.29,1.03,.84,.69],final:3.95,front:0,boost:0,
    muF:1.34,muR:1.42,brake:1.28,cda:.68,clf:.16,clr:.26,freqF:2.2,freqR:2.3,damp:.58,travel:.16,clear:.12,steer:.58,lsd:.55,shift:.12,
    engine:{type:'v12',cyl:12,turbo:0,rough:.2,bright:1,deep:.25},exhaust:'wide'}),
  car('aether','Aether H1','Hibrit hiper otomobil',{
    tag:'V6 turbo + elektrik, dört çeker',maker:'Aether',mass:1480,cgh:.40,cgz:-.04,zf:1.36,zr:-1.36,tf:.845,tr:.85,rf:.345,rr:.36,wf:.27,wr:.34,
    power:880,peak:7600,flat:.86,redline:9000,idle:900,gears:[3.3,2.35,1.78,1.40,1.14,.95,.80,.67],final:3.5,front:.36,boost:.2,
    muF:1.46,muR:1.52,brake:1.42,cda:.64,clf:.42,clr:.62,freqF:2.6,freqR:2.7,damp:.66,travel:.14,clear:.105,steer:.58,lsd:.7,shift:.06,
    engine:{type:'v6',cyl:6,turbo:.8,rough:.35,bright:.85,deep:.3,electric:.5},exhaust:'high'}),
  car('falkenrad','Falkenrad S6','Performans sedanı',{
    tag:'Sıralı 6 turbo, dört çeker',maker:'Falkenrad',mass:1780,cgh:.52,cgz:.04,zf:1.46,zr:-1.44,tf:.80,tr:.80,rf:.345,rr:.345,wf:.245,wr:.275,
    power:400,peak:6100,flat:.92,redline:7200,idle:720,gears:[4.71,3.14,2.1,1.67,1.29,1,.84,.67],final:3.15,front:.36,boost:.4,
    muF:1.18,muR:1.20,brake:1.16,cda:.66,clf:.04,clr:.07,freqF:1.75,freqR:1.8,damp:.5,travel:.19,clear:.135,steer:.62,lsd:.45,shift:.1,
    engine:{type:'i6',cyl:6,turbo:.7,rough:.25,bright:.45,deep:.55},exhaust:'quad'}),
  car('raijin','Raijin R4','JDM spor',{
    tag:'Sıralı 6 çift turbo, dört çeker',maker:'Raijin',mass:1560,cgh:.49,cgz:.06,zf:1.38,zr:-1.30,tf:.80,tr:.80,rf:.335,rr:.335,wf:.265,wr:.265,
    power:420,peak:6900,flat:.72,redline:8200,idle:900,gears:[3.83,2.36,1.69,1.31,1,.79],final:3.65,front:.38,boost:.5,
    muF:1.24,muR:1.26,brake:1.18,cda:.68,clf:.10,clr:.18,freqF:2.0,freqR:2.05,damp:.55,travel:.17,clear:.125,steer:.63,lsd:.55,shift:.16,
    engine:{type:'i6',cyl:6,turbo:1,rough:.4,bright:.65,deep:.4},exhaust:'single'}),
  car('ashbourne','Ashbourne Continental','Lüks GT',{
    tag:'V8 çift turbo, arkadan itiş',maker:'Ashbourne',mass:1890,cgh:.50,cgz:.05,zf:1.48,zr:-1.42,tf:.82,tr:.82,rf:.355,rr:.355,wf:.265,wr:.305,
    power:480,peak:6000,flat:.95,redline:7000,idle:650,gears:[4.7,3.13,2.1,1.67,1.29,1,.84,.67],final:2.95,front:0,boost:.35,
    muF:1.18,muR:1.24,brake:1.18,cda:.66,clf:.05,clr:.09,freqF:1.6,freqR:1.65,damp:.52,travel:.18,clear:.13,steer:.60,lsd:.45,shift:.13,
    engine:{type:'v8',cyl:8,turbo:.4,rough:.35,bright:.3,deep:.85},exhaust:'oval'}),
  car('stallard','Stallard 427','Amerikan kas otomobili',{
    tag:'Kompresörlü V8, arkadan itiş',maker:'Stallard',mass:1810,cgh:.53,cgz:.12,zf:1.44,zr:-1.36,tf:.81,tr:.81,rf:.35,rr:.36,wf:.255,wr:.305,
    power:530,peak:6000,flat:.97,redline:6800,idle:700,gears:[2.97,2.07,1.43,1,.84,.63],final:3.55,front:0,boost:.12,
    muF:1.12,muR:1.18,brake:1.06,cda:.80,clf:.03,clr:.08,freqF:1.6,freqR:1.55,damp:.42,travel:.19,clear:.14,steer:.64,lsd:.5,shift:.2,
    engine:{type:'v8x',cyl:8,turbo:0,rough:.95,bright:.35,deep:1,whine:.7},exhaust:'dual'}),
  car('voltaris','Voltaris E','Elektrikli performans',{
    tag:'Çift motor, tek vites, dört çeker',maker:'Voltaris',mass:2060,cgh:.40,cgz:0,zf:1.47,zr:-1.45,tf:.82,tr:.82,rf:.355,rr:.355,wf:.255,wr:.285,
    power:640,peak:9500,flat:1,redline:18000,idle:0,gears:[1],final:9.1,front:.42,boost:0,electric:true,
    muF:1.22,muR:1.25,brake:1.2,cda:.52,clf:.03,clr:.06,freqF:1.75,freqR:1.8,damp:.55,travel:.17,clear:.13,steer:.62,lsd:.5,shift:0,
    engine:{type:'ev',cyl:1,turbo:0,rough:0,bright:.8,deep:.2,electric:1},exhaust:'none'}),
  car('granvik','Granvik X8','Performans SUV',{
    tag:'V8 turbo, dört çeker, yüksek süspansiyon',maker:'Granvik',mass:2240,cgh:.68,cgz:.05,zf:1.50,zr:-1.47,tf:.86,tr:.86,rf:.395,rr:.395,wf:.285,wr:.305,
    power:470,peak:6000,flat:.95,redline:6900,idle:650,gears:[4.8,3.2,2.14,1.72,1.31,1,.82,.64],final:3.3,front:.42,boost:.35,
    muF:1.10,muR:1.12,brake:1.12,cda:.98,clf:.01,clr:.03,freqF:1.5,freqR:1.55,damp:.52,travel:.26,clear:.22,steer:.62,lsd:.55,shift:.12,offroad:.75,
    engine:{type:'v8',cyl:8,turbo:.5,rough:.45,bright:.25,deep:.9},exhaust:'quad'}),
  car('tsubame','Tsubame D16','Hafif drift otomobili',{
    tag:'Atmosferik sıralı 4, arkadan itiş',maker:'Tsubame',mass:1010,cgh:.47,cgz:.05,zf:1.22,zr:-1.20,tf:.73,tr:.73,rf:.30,rr:.30,wf:.195,wr:.205,
    power:172,peak:7300,flat:.7,redline:8200,idle:950,gears:[3.59,2.02,1.38,1,.82],final:4.6,front:0,boost:0,
    muF:1.12,muR:1.03,brake:1.05,cda:.62,clf:.02,clr:.04,freqF:2.0,freqR:1.9,damp:.5,travel:.17,clear:.13,steer:.80,lsd:.85,shift:.17,
    engine:{type:'i4',cyl:4,turbo:0,rough:.55,bright:.9,deep:.15},exhaust:'single'}),
  car('zephyr','Zephyr TR-1','Pist hiper otomobili',{
    tag:'V10 atmosferik, karbon monokok, arkadan itiş',maker:'Zephyr',mass:1060,cgh:.36,cgz:-.12,zf:1.42,zr:-1.32,tf:.84,tr:.83,rf:.335,rr:.36,wf:.285,wr:.36,
    power:620,peak:9000,flat:.5,redline:10200,idle:1200,gears:[2.95,2.12,1.63,1.32,1.10,.95],final:4.1,front:0,boost:0,
    muF:1.58,muR:1.66,brake:1.55,cda:.98,clf:1.05,clr:1.55,freqF:3.4,freqR:3.6,damp:.7,travel:.105,clear:.085,steer:.54,lsd:.7,shift:.05,
    engine:{type:'v10',cyl:10,turbo:0,rough:.3,bright:1,deep:.2},exhaust:'high'}),
  car('kobachi','Kobachi R','Sıcak hatchback',{
    tag:'1.6 turbo, önden çekiş',maker:'Kobachi',mass:1190,cgh:.52,cgz:.18,zf:1.27,zr:-1.27,tf:.765,tr:.76,rf:.315,rr:.315,wf:.225,wr:.215,
    power:200,peak:6200,flat:.93,redline:7200,idle:850,gears:[3.63,2.12,1.53,1.13,.91,.74],final:3.95,front:1,boost:.4,
    muF:1.16,muR:1.12,brake:1.08,cda:.67,clf:.02,clr:.05,freqF:1.9,freqR:2.0,damp:.52,travel:.17,clear:.135,steer:.66,lsd:.5,shift:.15,
    engine:{type:'i4',cyl:4,turbo:.9,rough:.5,bright:.55,deep:.35},exhaust:'center'})
];
export const CAR=Object.fromEntries(CARS.map(c=>[c.id,c]));
export const driveName=s=>s.front===0?'Arkadan itiş':s.front===1?'Önden çekiş':'Dört çeker';
