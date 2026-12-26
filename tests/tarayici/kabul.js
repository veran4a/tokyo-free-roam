import{launch}from'./tarayici.js';
import{SENARYO,YARDIM}from'./senaryolar.js';
const args=[...Deno.args],opt=k=>{const i=args.findIndex(a=>a.startsWith('--'+k+'='));return i<0?null:args.splice(i,1)[0].split('=')[1];};
const base=opt('adres')||'http://127.0.0.1:8124/',port=+(opt('port')||9400),dir=opt('goruntu'),names=args.length?args:Object.keys(SENARYO);
let bad=0;
const b=await launch({w:1600,h:900,port});
const openGame=async(q='')=>{const t0=Date.now();await b.goto('about:blank');await b.goto(base+'oyna.html?test=1'+q);if(!await b.until('window.ready===1',45000))throw new Error('oyun açılmadı: '+await b.ev('document.body.innerText.slice(0,300)'));await b.wait(500);await b.ev(YARDIM);return(Date.now()-t0)/1000;};
const press=async(code,ms=60)=>{await b.key('keyDown',code);await b.wait(ms);await b.key('keyUp',code);};
let opened=false;
for(const n of names){
  const s=SENARYO[n];if(!s){console.log('?? bilinmeyen',n);bad++;continue;}
  const t0=Date.now(),lines=[];
  const log=(...a)=>lines.push(a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ')),ok=(c,m)=>{if(!c)throw new Error(m);};
  const at=b.logs.length;
  try{
    if(!opened){const t=await openGame();opened=true;log('açılış '+t.toFixed(1)+' sn');}
    else await b.ev('T.home()');
    await s({b,ev:b.ev,wait:b.wait,press,log,ok,openGame,shot:k=>dir?b.shot(dir+'/'+n+'_'+k+'.jpg',82):null});
    const err=b.logs.slice(at).filter(l=>/^(EXC|error|LOG error)/.test(l)&&!/favicon/.test(l));
    if(err.length)throw new Error('konsol: '+err[0].slice(0,400));
    console.log('GEÇTİ  '+n+' ('+((Date.now()-t0)/1000).toFixed(0)+' sn)  '+lines.join(' | '));
  }catch(e){bad++;console.log('KALDI  '+n+': '+e.message.slice(0,500)+'  '+lines.join(' | '));const r=b.logs.slice(at);if(r.length)console.log('   '+[...new Set(r)].slice(0,4).join('\n   ').slice(0,900));if(dir)await b.shot(dir+'/'+n+'_hata.jpg',80).catch(()=>{});}
}
await b.close();Deno.exit(bad?1:0);
