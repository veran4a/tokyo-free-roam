const P=(label,o)=>({label,...o});
export const PROFILES={
  minimum:P('Minimum',{scale:.7,texture:.25,shadow:0,shadowDist:50,mirror:0,cube:0,view:1.9,nature:560,carDetail:0,envDetail:0,trees:.35,treeDist:70,grass:0,aa:'fxaa',ao:0,bloom:1,motion:0,volumetric:0,fogQ:0,particles:.35,skid:1,rain:.35,aniso:2}),
  low:P('Düşük',{scale:.85,texture:.5,shadow:1024,shadowDist:55,mirror:0,cube:1,view:2.5,nature:760,carDetail:1,envDetail:1,trees:.55,treeDist:105,grass:4000,aa:'fxaa',ao:0,bloom:1,motion:.5,volumetric:0,fogQ:0,particles:.6,skid:1,rain:.6,aniso:4}),
  medium:P('Orta',{scale:1,texture:.5,shadow:2048,shadowDist:70,mirror:.5,cube:1,view:3.2,nature:950,carDetail:1,envDetail:1,trees:.75,treeDist:140,grass:10000,aa:'msaa2',ao:0,bloom:1,motion:1,volumetric:0,fogQ:1,particles:.8,skid:1,rain:.8,aniso:8}),
  high:P('Yüksek',{scale:1,texture:1,shadow:2048,shadowDist:80,mirror:.6,cube:1,view:3.9,nature:1150,carDetail:2,envDetail:2,trees:.9,treeDist:170,grass:18000,aa:'msaa2',ao:1,bloom:1,motion:1,volumetric:1,fogQ:1,particles:1,skid:1,rain:1,aniso:16}),
  ultra:P('Ultra',{scale:1,texture:1,shadow:4096,shadowDist:90,mirror:.8,cube:2,view:4.7,nature:1350,carDetail:2,envDetail:2,trees:1,treeDist:210,grass:28000,aa:'msaa4',ao:2,bloom:1,motion:1,volumetric:1,fogQ:2,particles:1,skid:1,rain:1,aniso:16}),
  extreme:P('Extreme',{scale:1,texture:1,shadow:4096,shadowDist:110,mirror:1,cube:3,view:5.4,nature:1600,carDetail:2,envDetail:3,trees:1,treeDist:270,grass:42000,aa:'msaa4',ao:3,bloom:1,motion:1,volumetric:2,fogQ:2,particles:1.4,skid:1,rain:1.3,aniso:16})
};
export const PROFILE_ORDER=['minimum','low','medium','high','ultra','extreme'];
export const RELOAD_KEYS=['texture'];

export const DEFAULTS={
  profile:'ultra',...strip(PROFILES.ultra),
  fps:0,vsync:true,fov:58,shake:1,dynamic:false,dynamicTarget:60,resolution:'native',
  volMaster:.8,volEngine:1,volAmbient:.8,volTraffic:.8,volFx:1,mute:false,
  steerSens:1,steerAssist:1,driftAssist:.7,abs:true,tcs:true,esp:true,manual:false,rumble:true,deadzone:.12,invertLook:false,mouseLock:true,
  gauge:'both',hud:true,showFps:false,units:'kmh',damage:true,
  traffic:2,weather:'after',autoWeather:false,hour:21.5,timeFlow:0,start:'neon',
  keys:null
};
function strip(o){const q={...o};delete q.label;return q;}
export const profileValues=k=>strip(PROFILES[k]);
export const matchProfile=s=>PROFILE_ORDER.find(k=>Object.entries(profileValues(k)).every(([q,v])=>s[q]===v))||'custom';
export function sanitize(raw){
  const s={...DEFAULTS};
  if(raw&&typeof raw==='object')for(const k in DEFAULTS){
    const v=raw[k];
    if(v===undefined)continue;
    if(DEFAULTS[k]===null||typeof v===typeof DEFAULTS[k])s[k]=v;
  }
  if(!(s.scale>=.4&&s.scale<=1.5))s.scale=1;
  s.profile=matchProfile(s);
  return s;
}
