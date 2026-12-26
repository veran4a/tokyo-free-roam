import * as THREE from 'three';
import {JOBS} from './texture-jobs.js';
import {G} from '../core/state.js';

export const T={};

export function makeTexture(image,{srgb=false,rep=null,wrap=true}={}){
  const t=new THREE.Texture(image);
  t.flipY=false;
  t.premultiplyAlpha=false;
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  if(wrap)t.wrapS=t.wrapT=THREE.RepeatWrapping;
  if(rep)t.repeat.set(rep[0],rep[1]);
  t.anisotropy=G.settings.aniso;
  t.needsUpdate=true;
  return t;
}
export function canvasTexture(canvas,srgb=true){
  const t=new THREE.CanvasTexture(canvas);
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=G.settings.aniso;
  return t;
}
export function loadTextures(scale,onProgress){
  const names=Object.keys(JOBS),n=Math.min(6,Math.max(2,(navigator.hardwareConcurrency||4)-1)),order=['bill','office','resi','tile','glass','shop','asphalt','walk','conc','carbon','grass','signs','blossom','flake','decal','misc'];
  names.sort((a,b)=>(order.indexOf(a)+1||99)-(order.indexOf(b)+1||99));
  let next=0,done=0;
  return new Promise((resolve,reject)=>{
    const workers=[];
    const finish=()=>{for(const w of workers)w.terminate();resolve(T);};
    const feed=w=>{if(next<names.length)w.postMessage({id:next,name:names[next++],scale});};
    for(let k=0;k<n;k++){
      const w=new Worker(new URL('./texture-worker.js',import.meta.url),{type:'module'});
      workers.push(w);
      w.onerror=e=>reject(new Error('Doku işçisi: '+(e.message||'yüklenemedi')));
      w.onmessage=e=>{
        if(e.data.error)return reject(new Error(e.data.error));
        for(const o of e.data.out){
          const t=makeTexture(o.bmp,o);
          t.onUpdate=()=>{o.bmp.close?.();t.onUpdate=null;};
          if(o.sub)(T[o.key]||={})[o.sub]=t;else T[o.key]=t;
        }
        onProgress?.(++done/names.length);
        if(done===names.length)finish();else feed(w);
      };
      feed(w);
    }
  });
}
export function setAniso(renderer,v){
  const gl=renderer.getContext(),x=gl.getExtension('EXT_texture_filter_anisotropic');
  eachTexture(t=>{t.anisotropy=v;const h=renderer.properties.get(t).__webglTexture;if(h&&x){renderer.state.bindTexture(gl.TEXTURE_2D,h);gl.texParameterf(gl.TEXTURE_2D,x.TEXTURE_MAX_ANISOTROPY_EXT,v);}});
}
export function eachTexture(fn){
  for(const v of Object.values(T))if(v.isTexture)fn(v);else for(const u of Object.values(v))fn(u);
}
