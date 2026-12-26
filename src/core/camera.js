import * as THREE from 'three';
import {camera,O} from '../graphics/gfx.js';
import {G} from './state.js';
import {mouse,pad,down} from './input.js';
import {PI,sin,cos,abs,min,max,clamp,lerp,damp,angDiff,hypot,exp,atan2} from './math.js';
import {heightAt,pushOut,makeHits,ceilingAt} from '../world/ground.js';

export const CAMS=['Yakın takip','Uzak takip','Kaput','Tampon','Kokpit','Sürücü gözü','Sinematik'];
export const cam={mode:0,yaw:0,ox:0,oy:0,fov:58,dist:0,h:0,shake:0,hit:0,init:false,anchor:null,cineT:0,near:.35,blur:0,lat:0,zoom:1};
const P=new THREE.Vector3(),L=new THREE.Vector3(),A=new THREE.Vector3(),B=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0),q=new THREE.Quaternion(),roll=new THREE.Quaternion(),ZA=new THREE.Vector3(0,0,1),hits=makeHits();
export const nextCam=d=>{cam.mode=(cam.mode+(d||1)+CAMS.length)%CAMS.length;cam.init=false;cam.anchor=null;return CAMS[cam.mode];};
export function resetCam(yaw){cam.yaw=yaw;cam.ox=cam.oy=0;cam.init=false;cam.anchor=null;}
const clip=(x,y,z,dx,dy,dz,len)=>{
  let best=len;
  for(let k=1;k<=7;k++){
    const t=len*k/7;pushOut(x+dx*t,z+dz*t,.34,y+dy*t-.15,y+dy*t+.25,hits);
    let solid=false;for(let i=0;i<hits.n;i++)if(hits.list[i].pen>.02)solid=true;
    if(solid){best=max(1.6,len*(k-1)/7);break;}
  }
  return best;
};
export function updateCamera(dt,car,v,x,y,z){
  const s=G.settings,sp=abs(v.vf),yaw=v.yaw,g=car.group,m=cam.mode;
  mouse.idle+=dt;
  cam.ox-=mouse.dx*.0055;cam.oy=clamp(cam.oy+mouse.dy*.0042,-.32,1.25);mouse.dx=mouse.dy=0;
  if(mouse.wheel){cam.zoom=clamp(cam.zoom*(1+mouse.wheel*.08),.65,2.4);mouse.wheel=0;}
  let ox=cam.ox-pad.lx*2.6,oy=cam.oy+pad.ly*.6;
  if(!mouse.drag&&mouse.idle>1.6&&sp>2){const k=1-exp(-dt*2.6);cam.ox=angDiff(cam.ox,0)*(1-k);if(abs(cam.ox)>PI)cam.ox=0;cam.oy+=(0-cam.oy)*k;}
  if(down.lookBack||pad.back)ox+=PI;
  const moving=hypot(v.v.x,v.v.z),dir=moving>4?atan2(v.v.x,v.v.z):yaw,slip=clamp(angDiff(dir,yaw),-1,1);
  const want=v.vf<-3&&moving>4?yaw:yaw+slip*.42;
  if(!cam.init)cam.yaw=want;
  cam.yaw+=angDiff(want,cam.yaw)*(1-exp(-dt*(5.2+sp*.05)));
  cam.hit=max(0,cam.hit-dt*3);
  const n=G.time,sh=s.shake*(cam.hit*.16+clamp((sp-45)/60,0,1)*.012+(v.nosOn?.008:0)+(v.slide||0)*.004),jx=(sin(n*61)+sin(n*37.3))*sh*.5,jy=(sin(n*53+1)+sin(n*41.7))*sh*.5;
  const base=s.fov;let tf=base,near=.35;
  cam.lat+=(clamp(v.al*.010,-.10,.10)-cam.lat)*(1-exp(-dt*4));
  camera.up.copy(UP);
  if(m<2||m===6&&!cam.anchor&&false){
    const D=(m?7.9:5.5)*cam.zoom*(1+car.box.H*.02),hh=(m?1.95:1.32)+(car.box.H-1.14)*.7,a=cam.yaw+ox,ca=cos(oy);
    const lift=hh+sin(max(oy,-.18))*D*.9,dist=D*(.62+.38*ca)+clamp(sp*.009,0,.9)+(v.nosOn?.35:0);
    A.set(x,y+.78+(car.box.H-1.14)*.6,z);
    let dx=-sin(a),dz=-cos(a),dl=hypot(dist,lift-.6);const ux=dx*dist/dl,uy=(lift-.6)/dl,uz=dz*dist/dl;
    let len=clip(x+O.x,A.y,z+O.z,ux,uy,uz,dl);
    const ce=ceilingAt(x+O.x,z+O.z,y+.8);
    cam.len=cam.init?(len<cam.len?len:lerp(cam.len,len,1-exp(-dt*3))):len;
    P.copy(A).addScaledVector(B.set(ux,uy,uz),cam.len);
    if(P.y>ce-.35)P.y=max(ce-.35,y+.6);
    const gr=heightAt(P.x+O.x,P.z+O.z,P.y+.6)+.32;if(P.y<gr)P.y=gr;
    if(!cam.init){cam.py=P.y;}
    cam.py+=(P.y-cam.py)*(1-exp(-dt*(abs(P.y-cam.py)>1.2?16:9)));P.y=cam.py;
    camera.position.copy(P);camera.position.x+=jx;camera.position.y+=jy;
    L.set(x+sin(cam.yaw)*(2.2-1.9*min(1,abs(ox))),A.y+.12+sin(-oy)*.6,z+cos(cam.yaw)*(2.2-1.9*min(1,abs(ox))));
    camera.lookAt(L);
    roll.setFromAxisAngle(ZA,cam.lat*.55);camera.quaternion.multiply(roll);
    tf=base+clamp(sp*.21,0,19)+(v.nosOn?6:0);
  }else if(m===6){
    if(!cam.anchor||hypot(cam.anchor.x-x-O.x,cam.anchor.z-z-O.z)>(cam.anchor.r||70)){
      const sd=Math.random()<.5?1:-1,ah=clamp(sp*1.5,12,58),lat=5+Math.random()*7,ax=x+O.x+sin(dir)*ah+cos(dir)*sd*lat,az=z+O.z+cos(dir)*ah-sin(dir)*sd*lat;
      const h=.5+Math.random()*(Math.random()<.4?7:1.6),ay=heightAt(ax,az,y+3)+h;
      pushOut(ax,az,1.2,ay-.4,ay+.6,hits);let px=ax,pz=az;for(let i=0;i<hits.n;i++){px+=hits.list[i].nx*hits.list[i].pen;pz+=hits.list[i].nz*hits.list[i].pen;}
      cam.anchor={x:px,y:ay,z:pz,r:ah+26};
    }
    camera.position.set(cam.anchor.x-O.x+jx,cam.anchor.y+jy,cam.anchor.z-O.z);
    L.set(x,y+.7,z);camera.lookAt(L);const d=camera.position.distanceTo(L);tf=clamp(2*Math.atan(3.4/d)*180/PI*1.25,9,62);near=.3;
  }else{
    g.updateMatrixWorld(true);
    const e=m===2?car.hoodCam:m===3?car.bumperCam:car.eye;
    P.copy(e);if(m===4){P.z-=.10;P.y+=.02;}if(m===5){P.z+=.16;P.y-=.0;}
    if(m>3){P.x+=-clamp(v.al*.0022,-.03,.03);P.z-=clamp(v.ax*.0022,-.04,.04);P.y+=jy*.3;}else P.x+=jx*.4;
    P.applyMatrix4(car.body.matrixWorld);camera.position.copy(P);
    q.setFromAxisAngle(UP,PI+ox+(m>3?clamp(v.st*.32,-.22,.22):0));camera.quaternion.copy(g.quaternion).multiply(q);
    q.setFromAxisAngle(B.set(1,0,0),-oy*.9-(m===4?.10:m===5?.045:m===2?.05:.0));camera.quaternion.multiply(q);
    near=m>3?.05:.09;tf=(m>3?base+8:base+6)+clamp(sp*.15,0,14)+(v.nosOn?4:0);
  }
  cam.init=true;
  cam.fov=cam.fov+(tf-cam.fov)*(m===6?1:1-exp(-dt*4));
  camera.fov=cam.fov;camera.near=near;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  cam.blur=m===6?0:clamp((sp-18)/70,0,1)*.035+(v.nosOn?.022:0);
}
export const orbit={yaw:.75,pitch:.16,dist:6.2,ty:.62,tx:0,auto:true,vy:0,off:0};
export function updateOrbit(dt,x,y,z,side=0,room=null){
  if(mouse.drag||mouse.dx||mouse.dy){orbit.yaw-=mouse.dx*.006;orbit.pitch=clamp(orbit.pitch+mouse.dy*.004,-.05,1.3);orbit.auto=false;}
  mouse.dx=mouse.dy=0;
  if(mouse.wheel){orbit.dist=clamp(orbit.dist*(1+mouse.wheel*.09),2.6,13);mouse.wheel=0;}
  if(orbit.auto)orbit.yaw+=dt*.10;
  orbit.off+=(side-orbit.off)*(1-exp(-dt*5));
  cam.near=.12;
  const d=orbit.dist,cp=cos(orbit.pitch);
  let ex=sin(orbit.yaw)*d*cp,ey=orbit.ty+sin(orbit.pitch)*d,ez=cos(orbit.yaw)*d*cp;
  if(room){const k=min(1,(room.x-.35)/max(abs(ex),.01),(room.z-.35)/max(abs(ez),.01),(room.h-.55-orbit.ty)/max(ey-orbit.ty,.01));ex*=k;ez*=k;ey=orbit.ty+(ey-orbit.ty)*k;}
  camera.up.copy(UP);camera.position.set(x+ex,max(y+.18,y+ey),z+ez);
  L.set(x,y+orbit.ty,z);camera.lookAt(L);
  camera.fov=36;camera.near=.12;camera.aspect=camera.aspect;camera.updateProjectionMatrix();
  if(abs(orbit.off)>.001){const e=camera.projectionMatrix.elements;e[8]+=orbit.off;camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();}
  camera.updateMatrixWorld();
  cam.fov=36;cam.blur=0;
}
