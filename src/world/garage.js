import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {scene,LAYER} from '../graphics/gfx.js';
import {T,canvasTexture} from '../graphics/textures.js';

export const GY=900,RX=8.6,RZ=7.6,RH=4.5;
let room=null;
const col=(g,c)=>{const n=g.attributes.position.count,a=new Float32Array(n*3),k=new THREE.Color(c);for(let i=0;i<n;i++)a.set([k.r,k.g,k.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g.index?g.toNonIndexed():g;};
function sign(){
  const c=document.createElement('canvas');c.width=1024;c.height=384;const x=c.getContext('2d');
  x.fillStyle='#000';x.fillRect(0,0,1024,384);x.textAlign='center';x.textBaseline='middle';
  x.shadowColor='#ff5f9c';x.shadowBlur=34;x.fillStyle='#ffc4da';x.font='700 190px "Yu Gothic","Meiryo","Hiragino Sans",sans-serif';x.fillText('夜間整備',512,150);
  x.shadowColor='#ffb14a';x.shadowBlur=22;x.fillStyle='#ffe3b8';x.font='600 58px Bahnschrift,"Segoe UI",sans-serif';x.fillText('Gece Atölyesi',512,312);
  return canvasTexture(c);
}
export function buildGarageRoom(){
  if(room)return room;
  room=new THREE.Group();room.position.y=GY;
  const solid=[],metal=[],lamp=[];
  const box=(L,c,w,h,d,x,y,z,ry=0)=>{const g=new THREE.BoxGeometry(w,h,d);g.deleteAttribute('uv');if(ry)g.rotateY(ry);g.translate(x,y,z);L.push(col(g,c));};
  const wall='#4b444f',low='#2b2431',beam='#1d1a21',tool='#8d2f4f',steel='#8e939b';
  for(const s of[1,-1]){box(solid,wall,.2,RH,RZ*2,s*(RX+.1),RH/2,0);box(solid,low,.05,1.15,RZ*2,s*(RX-.02),.575,0);box(solid,'#c77f9b',.06,.05,RZ*2,s*(RX-.02),1.17,0);}
  for(const s of[1,-1]){box(solid,wall,RX*2+.4,RH,.2,0,RH/2,s*(RZ+.1));}
  box(solid,low,RX*2,1.15,.05,0,.575,-RZ+.02);box(solid,'#c77f9b',RX*2,.05,.06,0,1.17,-RZ+.02);
  box(solid,'#26222b',RX*2+.4,.2,RZ*2+.4,0,RH+.1,0);
  for(let k=-2;k<=2;k++)box(metal,beam,RX*2,.24,.16,0,RH-.12,k*2.9);
  for(let k=0;k<34;k++)box(metal,k%2?'#5d6068':'#6b6f78',6.6,.105,.05+(k%2)*.025,0,.06+k*.112,RZ-.05);
  for(const s of[1,-1])box(metal,'#2e2b33',.22,4,.2,s*3.42,2,RZ-.08);
  box(metal,'#2e2b33',7.1,.45,.4,0,4.05,RZ-.2);
  for(let k=0;k<3;k++){const x=-6.6+k*1.55;box(metal,tool,1.46,1.0,.62,x,.60,-RZ+.36);for(let q=0;q<4;q++)box(metal,'#c9ccd2',1.2,.022,.03,x,.26+q*.24,-RZ+.68);box(solid,'#17151a',1.5,.05,.66,x,1.125,-RZ+.36);}
  box(solid,'#6f6675',4.5,1.3,.04,-5.05,2.1,-RZ+.04);
  for(let k=0;k<13;k++){const x=-7+k*.33,h=.28+((k*7)%5)*.09;box(metal,k%4===1?'#c23b5e':steel,.035,h,.03,x,2.45-h/2,-RZ+.08);box(metal,steel,.10,.06,.035,x,2.45,-RZ+.08);}
  for(const y of[.5,1.45,2.4])box(metal,'#3b3841',3.5,.06,.55,5.7,y,-RZ+.4);
  for(const x of[4,5.7,7.4])box(metal,'#3b3841',.06,2.9,.06,x,1.45,-RZ+.16);
  for(let r=0;r<3;r++)for(let k=0;k<4;k++){const g=new THREE.TorusGeometry(.27,.105,12,30);g.deleteAttribute('uv');g.scale(1,1,1.15);g.rotateY(Math.PI/2);g.translate(4.35+k*.88,[.93,1.88,2.83][r],-RZ+.42);solid.push(col(g,'#151417'));const h=new THREE.CylinderGeometry(.19,.19,.13,20);h.deleteAttribute('uv');h.rotateZ(Math.PI/2);h.translate(4.35+k*.88,[.93,1.88,2.83][r],-RZ+.42);metal.push(col(h,k%2?'#a8abb2':'#7b5a34'));}
  for(const s of[1,-1]){box(metal,'#2a2730',.34,3.1,.34,s*(RX-.3),1.55,-2.4);box(metal,'#2a2730',.34,3.1,.34,s*(RX-.3),1.55,2.6);}
  box(solid,'#b8912f',.9,.75,.9,RX-1.1,.375,4.9,.2);box(solid,'#8b6c3a',.7,.55,.7,RX-1.0,1.03,4.9,-.15);
  for(let k=0;k<2;k++){const g=new THREE.CylinderGeometry(.29,.29,.88,26);g.deleteAttribute('uv');g.translate(-RX+.75,.44,4.2+k*.68);metal.push(col(g,k?'#2d5f8c':'#a33a4c'));}
  for(const x of[-3.3,0,3.3]){box(lamp,'#ffffff',.17,.03,10.5,x,RH-.27,0);box(metal,beam,.30,.07,10.7,x,RH-.225,0);}
  const add=(L,m,cast)=>{const o=new THREE.Mesh(mergeGeometries(L),m);o.receiveShadow=true;o.castShadow=!!cast;o.layers.set(LAYER.GARAGE);room.add(o);return o;};
  add(solid,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,envMapIntensity:.8}));
  add(metal,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.45,envMapIntensity:.9}));
  add(lamp,new THREE.MeshBasicMaterial({color:new THREE.Color(5.2,4.9,4.6)}));
  const fg=new THREE.PlaneGeometry(RX*2,RZ*2).rotateX(-Math.PI/2),u=fg.attributes.uv;for(let k=0;k<u.count;k++)u.setXY(k,u.getX(k)*5,u.getY(k)*4.4);
  const floor=new THREE.Mesh(fg,new THREE.MeshStandardMaterial({color:0x7d7681,map:T.conc,normalMap:T.concN,normalScale:new THREE.Vector2(.18,.18),roughness:.30,metalness:.1,envMapIntensity:.95}));floor.receiveShadow=true;floor.layers.set(LAYER.GARAGE);room.add(floor);
  const lines=[];for(const s of[1,-1]){box(lines,'#d9a3b8',.07,.004,6.4,s*1.75,.004,0);}box(lines,'#d9a3b8',3.57,.004,.07,0,.004,-3.2);
  add(lines,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5}));
  const sg=new THREE.Mesh(new THREE.PlaneGeometry(3.5,1.31),new THREE.MeshBasicMaterial({map:sign(),color:new THREE.Color(1.9,1.9,1.9),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));sg.position.set(.75,2.75,-RZ+.03);sg.layers.set(LAYER.GARAGE);room.add(sg);
  room.visible=false;room.updateMatrixWorld(true);scene.add(room);
  return room;
}
