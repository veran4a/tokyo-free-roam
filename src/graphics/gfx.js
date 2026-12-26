import * as THREE from 'three';
import {G,emit} from '../core/state.js';
import {round,hypot} from '../core/math.js';

export const canvas=document.querySelector('#view');
export const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false,depth:false});
renderer.toneMapping=THREE.NoToneMapping;
renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;
renderer.info.autoReset=false;
export const MAX_ANISO=renderer.capabilities.getMaxAnisotropy();
export const gpuName=(()=>{const g=renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'';})();

export const scene=new THREE.Scene();
export const FOG=new THREE.Color(.082,.058,.135);
scene.fog=new THREE.FogExp2(FOG,.00185);
export const camera=new THREE.PerspectiveCamera(58,1,.12,9000);
export const LAYER={CITY:0,GROUND:1,CAR:2,DETAIL:3,FAR:4,GARAGE:5};
camera.layers.enableAll();camera.layers.disable(5);

export const UN={
  uTime:{value:0},uNoise:{value:null},uRefl:{value:null},uReflM:{value:new THREE.Matrix4()},uPlane:{value:0},uReflOn:{value:1},
  uNight:{value:1},uWet:{value:1},uRain:{value:0},uGlow:{value:1},uWO:{value:new THREE.Vector2()},uSun:{value:new THREE.Vector3(0,1,0)},uSunC:{value:new THREE.Color(1,1,1)},
  uSky:{value:new THREE.Color(.1,.1,.2)},uHor:{value:new THREE.Color(.1,.1,.2)},uWind:{value:.3},uCam:{value:new THREE.Vector3()}
};

export const O=G.origin;
export function rebaseIfNeeded(x,z){
  if(hypot(x-O.x,z-O.z)<2600)return;
  const nx=round(x/256)*256,nz=round(z/256)*256,dx=nx-O.x,dz=nz-O.z;
  O.x=nx;O.z=nz;UN.uWO.value.set(nx,nz);
  emit('rebase',dx,dz);
}
