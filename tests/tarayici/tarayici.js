export async function launch({w=1920,h=1080,vsync=false,port=9333,headless=true}={}){
  const dir=Deno.makeTempDirSync({prefix:'tkchrome'});
  const args=[`--remote-debugging-port=${port}`,`--user-data-dir=${dir}`,`--window-size=${w},${h}`,'--no-first-run','--no-default-browser-check','--mute-audio','--autoplay-policy=no-user-gesture-required','--force-device-scale-factor=1','--enable-precise-memory-info','--disable-background-timer-throttling','--disable-renderer-backgrounding','--use-angle=d3d11','--ignore-gpu-blocklist','--force_high_performance_gpu'];
  if(headless)args.push('--headless=new');if(!vsync)args.push('--disable-gpu-vsync','--disable-frame-rate-limit');
  args.push('about:blank');
  const p=new Deno.Command(Deno.env.get('CHROME')||'C:/Program Files/Google/Chrome/Application/chrome.exe',{args,stdout:'null',stderr:'null'}).spawn();
  let t;for(let k=0;k<60;k++){try{t=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(q=>q.type==='page');if(t)break;}catch{}await new Promise(r=>setTimeout(r,250));}
  const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
  let id=0;const pend=new Map(),logs=[];
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const q=pend.get(m.id);pend.delete(m.id);m.error?q[1](new Error(m.error.message)):q[0](m.result);}
    else if(m.method==='Runtime.exceptionThrown')logs.push('EXC '+(m.params.exceptionDetails.url||'')+':'+m.params.exceptionDetails.lineNumber+' '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text));
    else if(m.method==='Runtime.consoleAPICalled')logs.push(m.params.type+' '+m.params.args.map(a=>a.value??a.description).join(' ').slice(0,1500));
    else if(m.method==='Log.entryAdded'&&m.params.entry.level!=='verbose')logs.push('LOG '+m.params.entry.level+' '+m.params.entry.text+' '+(m.params.entry.url||''));};
  const send=(method,params={})=>new Promise((a,b)=>{const i=++id;pend.set(i,[a,b]);ws.send(JSON.stringify({id:i,method,params}));});
  await send('Page.enable');await send('Runtime.enable');await send('Log.enable');await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  return{send,ev,logs,wait,
    goto:u=>send('Page.navigate',{url:u}),
    until:async(x,ms=60000)=>{const t0=Date.now();while(Date.now()-t0<ms){if(logs.some(l=>l.startsWith("EXC")))return false;try{if(await ev(x))return true;}catch{}await wait(200);}return false;},
    shot:async(f,q=80)=>{const r=await send('Page.captureScreenshot',{format:'jpeg',quality:q});Deno.writeFileSync(f,Uint8Array.from(atob(r.data),c=>c.charCodeAt(0)));},
    key:async(type,code,key)=>send('Input.dispatchKeyEvent',{type,code,key:key||code}),
    size:(w,h)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false}),
    close:async()=>{try{await send('Browser.close');}catch{}try{await p.status;}catch{}try{Deno.removeSync(dir,{recursive:true});}catch{}}};
}
export const FT=`(async(sec)=>{const a=[];let l=performance.now();const t0=l;await new Promise(r=>{const f=t=>{const n=performance.now();a.push(n-l);l=n;n-t0<sec*1000?requestAnimationFrame(f):r();};requestAnimationFrame(f);});a.shift();const s=[...a].sort((x,y)=>x-y);return{n:a.length,fps:+(1000*a.length/a.reduce((p,q)=>p+q,0)).toFixed(1),med:+s[s.length>>1].toFixed(2),p99:+s[s.length*.99|0].toFixed(2),max:+s[s.length-1].toFixed(1)};})`;
