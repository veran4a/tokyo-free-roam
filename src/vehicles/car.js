import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PI,TAU,sin,cos,abs,min,max,pow,sqrt,floor,round,clamp,lerp,sstep} from '../core/math.js';
import {fx} from '../graphics/materials.js';
import {T,canvasTexture} from '../graphics/textures.js';
import {UN,LAYER} from '../graphics/gfx.js';
import {SHAPES} from './shapes.js';
import {CAR} from './specs.js';
import {Vv,bodyLoft,bodyGeometry,probeGeometry,cabin,patch,cutGLSL} from './loft.js';
import {G as G0} from '../core/state.js';
import {rearTex} from './mirror-tex.js';
import {paintUniforms,paintMaterial,dentVertex,applyPaint} from './paint.js';
import {buildWheel} from './wheel.js';
import {derive} from '../customization/tuning.js';
import {physicsBuild} from '../customization/config.js';

export const carEnv={tex:null};
const VO=['varying vec3 vO;','vO=position;'];
const shp=pts=>{const s=new THREE.Shape();pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));s.closePath();return s;};
const spl=pts=>{const s=new THREE.Shape();s.moveTo(...pts[0]);s.splineThru(pts.slice(1).map(p=>new THREE.Vector2(...p)));s.closePath();return s;};
const ex=(s,d,o={})=>new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:3,curveSegments:20,...o});
const TINT=[.12,.30,.62,.86];
const UIF='Bahnschrift,"DIN Alternate","Roboto Condensed",sans-serif';

export function plateTexture(text,style){
  const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');
  x.fillStyle=style===1?'#0c0d10':'#f3f3ee';x.beginPath();x.roundRect(6,6,500,244,22);x.fill();x.strokeStyle=style===1?'#d8d8dc':'#1c5b3a';x.lineWidth=7;x.beginPath();x.roundRect(16,16,480,224,16);x.stroke();
  x.fillStyle=style===1?'#f1f1f4':'#17573a';x.textAlign='center';x.textBaseline='middle';
  const [a,b]=text.includes('·')?text.split('·'):['品川 330',text];
  x.font='700 56px "Yu Gothic",'+UIF;x.fillText(a.trim(),256,66);x.font='700 118px '+UIF;x.fillText((b||'').trim()||text,256,164,450);
  return canvasTexture(c);
}

export class Car{
  constructor(id,build){
    this.id=id;this.spec=CAR[id];this.sh=SHAPES[id];this.U=paintUniforms();
    this.group=new THREE.Group();this.body=new THREE.Group();this.group.add(this.body);
    this.wheels=[];this.mats=[];this.geos=[];this.tex=[];this.flames=[];this.exh=[];
    this.steerPos=0;this.dashK=0;this.glow={head:1,high:0,brake:0,rev:0,left:0,right:0};
    this.setBuild(build,true);
  }
  setBuild(build,force){
    const old=this.build,sig=b=>JSON.stringify([b.parts,b.wheelF,b.wheelR,b.plateText]);
    const re=force||!old||sig(old)!==sig(build);
    this.build=JSON.parse(JSON.stringify(build));
    this.tune=derive(this.spec,physicsBuild(build));
    if(re)this.rebuild();
    this.colors();
  }
  colors(){
    const p=this.build.paint,CM=this.CM;
    applyPaint(this.U,p,this.sh,this.build.parts);
    CM.rim.color.set(p.rim);CM.rim.metalness=.35+.6*(1-luma(CM.rim.color));CM.caliper.color.set(p.caliper);CM.accent.color.set(p.accent);
  }
  material(m){this.mats.push(m);if(carEnv.tex&&m.isMeshStandardMaterial)m.envMap=carEnv.tex;return m;}
  clear(){
    for(const g of this.geos)g.dispose();
    for(const m of this.mats)m.dispose();
    for(const t of this.tex)t.dispose();
    this.body.clear();for(const w of this.wheels)this.group.remove(w.st);
    this.geos=[];this.mats=[];this.tex=[];this.sideMir=[];this.wheels=[];this.flames=[];this.exh=[];
  }
  dispose(){this.clear();this.group.removeFromParent();this.U.uDecT.value?.isCanvasTexture&&this.U.uDecT.value.dispose();}
  rebuild(){
    this.clear();
    const {sh,spec,U,build,body}=this,parts=build.parts,tune=this.tune,self=this;
    const cab=sh.cab,H=cab.H,Ph=o=>this.material(new THREE.MeshPhysicalMaterial(o)),St=o=>this.material(new THREE.MeshStandardMaterial(o));
    const add=(g,m,p=body,sh1=true)=>{const o=new THREE.Mesh(g,m);o.castShadow=sh1;o.receiveShadow=true;p.add(o);self.geos.push(g);return o;};
    const wide=(parts.wide?1:0)+(parts.flares===2?.45:0);
    const half=bodyLoft(sh,wide,spec.zf,spec.zr,300,undefined,spec.rf,spec.rr),[bg,ig]=bodyGeometry(half);
    const mid=half[150],yTop=mid[mid.length-1][1];
    let hi=0;for(const q of mid)hi=max(hi,q[0]);
    const zF=half[0][0][2],zR=half[300][0][2];
    U.uSpan.value.set(zF,zR,.15,H);U.uBlack.value=sh.black;
    const dz=(sh.doors[0][0][0]+sh.doors[0].at(-1)[0])/2;U.uDecR.value.set(dz*.6,sh.black+.30,.42,.42);
    const cut=cutGLSL(sh,spec,{hood:parts.hood,front:parts.frontBumper,rear:parts.rearBumper,gapF:0,gapR:0}),ck=this.id+[parts.hood>1?1:0,parts.frontBumper>0?1:0,parts.rearBumper>0?1:0].join('');
    const CM=this.CM={};
    CM.paint=this.material(paintMaterial(U,{key:ck,cut,low:true,hoodX:(sh.hood?.[0]?.[0]||.56).toFixed(3)}));
    CM.paint2=this.material(paintMaterial(U,{key:'plain'}));
    CM.mir=Ph({color:0x55585f,roughness:.05,metalness:1,envMapIntensity:.9});
    CM.carbon=Ph({map:T.carbon,normalMap:T.carbonN,normalScale:new THREE.Vector2(.5,.5),metalness:.35,roughness:.42,clearcoat:1,clearcoatRoughness:.04,envMapIntensity:1.15,side:THREE.DoubleSide});
    CM.gloss=Ph({color:0x050507,metalness:.2,roughness:.18,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:1.2,side:THREE.DoubleSide});
    CM.dark=St({color:0x0b0b0d,roughness:.78,metalness:.15,envMapIntensity:.5,side:THREE.DoubleSide});
    CM.chrome=St({color:0xd4d6dc,roughness:.12,metalness:1,envMapIntensity:1.4});
    CM.rim=Ph({color:0x3a3c42,roughness:.26,metalness:1,clearcoat:.8,clearcoatRoughness:.08,envMapIntensity:1.5});
    CM.lip=St({color:0xb9bcc4,roughness:.18,metalness:1,envMapIntensity:1.5});
    CM.titan=St({map:T.titan,roughness:.22,metalness:1,envMapIntensity:1.6,side:THREE.DoubleSide});
    const op=TINT[parts.tint];
    CM.glass=dentVertex(Ph({color:0x05070a,roughness:.02,metalness:0,transparent:true,opacity:op,envMapIntensity:1.7,clearcoat:1,clearcoatRoughness:0,side:THREE.FrontSide,depthWrite:false,specularIntensity:1}),U,'glass');
    CM.wind=dentVertex(Ph({color:0x07090c,roughness:.02,metalness:0,transparent:true,opacity:min(op,.24),envMapIntensity:1.5,clearcoat:1,clearcoatRoughness:0,side:THREE.FrontSide,depthWrite:false}),U,'glass');
    CM.leather=cabinLit(St({color:0x26242b,roughness:.72,envMapIntensity:.6,side:THREE.DoubleSide}));
    CM.trim=cabinLit(St({color:0x3a3a42,roughness:.38,metalness:.35,envMapIntensity:.8}));
    CM.accent=cabinLit(St({color:0xb01224,roughness:.62,envMapIntensity:.6}));
    CM.rubber=St({color:0x131315,roughness:.84,normalMap:T.tread,normalScale:new THREE.Vector2(.8,.8),envMapIntensity:.45});
    CM.caliper=Ph({color:0xf2b705,roughness:.35,metalness:.2,clearcoat:1,envMapIntensity:1});
    CM.disc=St({map:T.disc,roughness:.32,metalness:1,envMapIntensity:1.3,emissive:0xff3a08,emissiveIntensity:0});
    const Bm=(r,g,b)=>this.material(new THREE.MeshBasicMaterial({color:new THREE.Color(r,g,b)}));
    CM.head=Bm(6.5,7.4,9);CM.high=Bm(.2,.2,.25);CM.brake=Bm(3,.05,.07);CM.rev=Bm(.1,.1,.1);CM.indL=Bm(.15,.06,.01);CM.indR=Bm(.15,.06,.01);
    add(bg,CM.paint);
    const inn=fx(Ph({color:0x0c0c0f,roughness:.6,metalness:.4,envMapIntensity:.5,side:THREE.DoubleSide}),'inner-'+ck,{'#include <clipping_planes_fragment>':'if(cutBase(vO)<.012)discard;',
      '#include <color_fragment>':`if(vO.z>1.4||vO.z<-1.7||(abs(vO.x)>.6&&vO.z<-.1)){vec2 q=(abs(vO.z)<1.?vO.zy:vO.xy);${sh.bars?'float hx=smoothstep(.2,.35,abs(fract(q.y*14.)-.5));diffuseColor.rgb*=mix(9.,.2,hx);':`q*=62.;q.x*=1.1547;q.y+=mod(floor(q.x),2.)*.5;q=abs(fract(q)-.5);float hx=abs(max(q.x*1.5+q.y,q.y*2.)-1.);diffuseColor.rgb*=mix(${sh.mesh?'9.':'3.2'},.12,smoothstep(.10,.22,hx));`}}`},cut,...VO);
    add(ig,inn,body,false);
    const smoke=parts.headlights===3?.72:.16,ts=parts.taillights===2?.86:.45;
    add(bg,fx(Ph({color:parts.headlights===3?0x050506:0x0a0c10,roughness:.01,transparent:true,opacity:smoke,clearcoat:1,clearcoatRoughness:0,envMapIntensity:2.2,depthWrite:false}),'lens-'+ck,{'#include <clipping_planes_fragment>':'if(cutHead(vO)>.0)discard;'},cut,...VO),body,false).renderOrder=3;
    add(bg,fx(Ph({color:parts.taillights===2?0x0a0205:0x3a0206,roughness:.05,transparent:true,opacity:ts,clearcoat:1,envMapIntensity:1.4,depthWrite:false}),'tlens-'+ck,{'#include <clipping_planes_fragment>':'if(cutTail(vO)>.0)discard;'},cut,...VO),body,false).renderOrder=3;

    const pg=probeGeometry(half),probe=new THREE.Mesh(pg,new THREE.MeshBasicMaterial({side:THREE.DoubleSide})),rc=new THREE.Raycaster();
    const cast=(o,d)=>{rc.set(o,d);const h=rc.intersectObject(probe)[0];if(!h)return null;const n=h.face.normal.clone();if(n.dot(d)>0)n.negate();return{p:h.point,n};};
    const top=(x,z)=>cast(Vv(x,3,z),Vv(0,-1,0)),back=(x,y)=>cast(Vv(x,y,-4),Vv(0,0,1)),front=(x,y)=>cast(Vv(x,y,4),Vv(0,0,-1)),side=(z,y,s=1)=>cast(Vv(3*s,y,z),Vv(-s,0,0));
    const tube=(pts,r,m,seg=60,p=body,cl=false)=>add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,cl),seg,r,8,cl),m,p,false);
    this.lamps(add,tube,{front,back,top,parts,CM});
    this.cabinShell(add,tube,{parts,CM});
    this.aero(add,tube,{front,back,top,side,parts,CM,half,wide});
    this.cockpit(add,tube,CM);
    const G=[[1,tune.tf,spec.zf,tune.rf,tune.wf,build.wheelF],[-1,tune.tf,spec.zf,tune.rf,tune.wf,build.wheelF],[1,tune.tr,spec.zr,tune.rr,tune.wr,build.wheelR],[-1,tune.tr,spec.zr,tune.rr,tune.wr,build.wheelR]];
    G.forEach(([s,x,z,R,W,b],k)=>{
      const w=buildWheel({R,W,rim:b.rim,dia:b.dia,profile:b.profile},CM,add,build.perf.brakes?1.25:1),st=new THREE.Group(),cam=new THREE.Group();
      w.g.rotation.y=s>0?PI/2:-PI/2;cam.rotation.z=-s*b.camber;cam.add(w.g);st.add(cam);st.position.set(s*x,R,z);this.group.add(st);
      this.wheels.push({st,spin:w.spin,x:s*x,z,R,s,f:k<2});
    });
    const probeM=probe.material;probeM.dispose();pg.dispose();
    this.box={zF,zR,W:hi,H};
    this.group.traverse(o=>{o.layers.set(LAYER.CAR);});
    this.compact();
    this.group.updateMatrixWorld(true);
  }
  compact(){
    const by=new Map(),keep=new Set(this.mover||[]);
    const scan=(root)=>{
      by.clear();
      root.updateMatrixWorld(true);
      const inv=root.matrixWorld.clone().invert(),walk=o=>{
        for(const c of[...o.children]){
          if(keep.has(c)||c.userData.keep)continue;
          if(c.isMesh&&!c.renderOrder&&!Array.isArray(c.material)&&!c.isInstancedMesh&&c.visible){
            const k=c.material.uuid+(c.castShadow?1:0);if(!by.has(k))by.set(k,[]);by.get(k).push(c);
          }
          walk(c);
        }
      };
      walk(root);
      for(const l of by.values()){
        if(l.length<2)continue;
        const gs=l.map(m=>{let g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);g.applyMatrix4(m.matrixWorld.clone().premultiply(inv));if(m.matrixWorld.determinant()<0){const p=g.attributes;for(const a of Object.values(p)){const z=a.itemSize,r=a.array;for(let i=0;i<a.count;i+=3)for(let q=0;q<z;q++){const t=r[(i+1)*z+q];r[(i+1)*z+q]=r[(i+2)*z+q];r[(i+2)*z+q]=t;}}}return g;});
        const g=mergeGeometries(gs);gs.forEach(q=>q.dispose());
        if(!g)continue;
        const m=new THREE.Mesh(g,l[0].material);m.castShadow=l[0].castShadow;m.receiveShadow=true;m.layers.set(LAYER.CAR);root.add(m);this.geos.push(g);
        for(const o of l)o.removeFromParent();
      }
    };
    scan(this.body);
    for(const w of this.wheels)scan(w.spin);
  }
  lamps(add,tube,{front,back,top,parts,CM}){
    const {sh,body}=this,hd=parts.headlights;
    const lamp=(p,n,s,r=.0205,rx=.18)=>{
      const g=new THREE.Group();g.position.copy(p).addScaledVector(n,-.034);g.rotation.y=s*rx;body.add(g);
      const k=r/.0205,bz=new THREE.LatheGeometry([[.021,-.02],[.023,0],[.028,.008],[.030,.004],[.030,-.03]].map(q=>new THREE.Vector2(q[0]*k,q[1]*k)),28);bz.rotateX(PI/2);add(bz,CM.chrome,g,false);
      const l=new THREE.SphereGeometry(r,20,14);l.scale(1,1,.6);add(l,CM.head,g,false);
    };
    for(const s of[1,-1]){
      const line=pts=>{if(pts.length>2)tube(pts,.0065,CM.head,50);};
      if(sh.drl&&hd!==2)line(sh.drl.map(q=>top(q[0]*s,q[1])).filter(Boolean).map(h=>h.p.addScaledVector(h.n,-.012)));
      if(sh.lamps)for(const [x,z] of sh.lamps){const h=top(x*s,z);if(h)lamp(h.p,h.n,s,hd===1?.024:.0205);}
      if(sh.drl2&&hd!==2)for(const L of sh.drl2)line(dens(L).map(q=>front(q[0]*s,q[1])).filter(Boolean).map(h=>h.p.addScaledVector(h.n,-.012)));
      if(sh.lamps2)for(const [x,y] of sh.lamps2){const h=front(x*s,y);if(h)lamp(h.p,h.n,s,sh.rings?.034:.024,.1);}
      const ring=(x,y,r,m)=>{const h=front(x*s,y);if(!h)return;const g=add(new THREE.TorusGeometry(r,.0055,8,44),m,body,false);g.position.copy(h.p).addScaledVector(h.n,-.014);g.lookAt(g.position.clone().add(Vv(h.n.x*.5,h.n.y*.3,h.n.z)));};
      if(sh.rings)for(const [x,y,r] of sh.rings)ring(x,y,r,CM.head);
      if(hd===1){for(const [x,y] of sh.lamps2||[])ring(x,y,.040,CM.head);for(const [x,z] of sh.lamps||[]){const h=top(x*s,z);if(h){const g=add(new THREE.TorusGeometry(.034,.0045,8,36),CM.head,body,false);g.position.copy(h.p).addScaledVector(h.n,-.016);g.lookAt(g.position.clone().add(Vv(s*.15,h.n.y*.5,1)));}}}
      if(hd===2){
        for(const [i,q] of (sh.lamps||[]).entries()){const h=top(q[0]*s,q[1]);if(h){const b=add(new THREE.BoxGeometry(.012,.004,.13),CM.head,body,false);b.position.copy(h.p).addScaledVector(h.n,-.012);b.rotation.y=s*.7;}}
        for(const q of sh.lamps2||[])for(const d of[-.022,0,.022]){const h=front((q[0]+d*1.6)*s,q[1]);if(h){const b=add(new THREE.BoxGeometry(.008,.055,.01),CM.head,body,false);b.position.copy(h.p).addScaledVector(h.n,-.012);b.rotation.z=-s*.35;}}
      }
      const ip=sh.drl?top(sh.drl.at(-1)[0]*s,sh.drl.at(-1)[1]-.05):front((sh.lamps2.at(-1)[0]+.07)*s,sh.lamps2.at(-1)[1]-.01);
      if(ip){const b=add(new THREE.SphereGeometry(.014,14,10),s>0?CM.indL:CM.indR,body,false);b.position.copy(ip.p).addScaledVector(ip.n,-.006);b.scale.set(1.6,.8,1.2);}
      const T1=sh.tailY,yL=(sh.tailLine?.[0])??(T1?T1[0][1]:sh.tails[0].b?.[1]??.75),tt=parts.taillights;
      if(T1&&tt!==3){const p=T1.map(q=>back(q[0]*s,q[1])).filter(Boolean).map(h=>h.p.add(Vv(0,0,.012)));if(p.length>2)tube(p,.008,CM.brake,60);}
      if(sh.tailRings&&tt!==3)for(const [x,y,r,sq] of sh.tailRings){const h=back(x*s,y);if(!h)continue;for(const k of[1,.55]){const g=add(new THREE.TorusGeometry(r*k,.007,8,44),CM.brake,body,false);g.position.copy(h.p).add(Vv(0,0,.012));if(sq)g.scale.y=sq;}}
      if(sh.tailBars&&tt!==3)for(const [x,y] of sh.tailBars){const h=back(x*s,y);if(!h)continue;for(const d of[-.018,.018]){const g=add(new THREE.BoxGeometry(.014,.10*(sh.tails[0].b[3]/.07),.012),CM.brake,body,false);g.position.copy(h.p).add(Vv(d,0,.012));}}
      const tx=sh.tails[0].b?min(.80,sh.tails[0].b[0]+sh.tails[0].b[2]*.5):.72;
      if(tt===3)for(const d of[-.085,.085]){const h=back((tx+d*.9)*s,yL);if(h){const g=add(new THREE.TorusGeometry(.036,.011,10,32),CM.brake,body,false);g.position.copy(h.p).add(Vv(0,0,-.004));}}
      const hi=back((sh.tailLine?.[1]||.84)*.96*s,yL-(sh.tailLine?.045:.03)*1);if(hi){const b=add(new THREE.BoxGeometry(.075,.014,.012),s>0?CM.indL:CM.indR,body,false);b.position.copy(hi.p).add(Vv(-s*.03,0,-.003));b.rotation.y=-s*.35;}
    }
    if(sh.tailLine||parts.taillights===1){
      const [y,w]=sh.tailLine||[sh.tailY?sh.tailY[0][1]:sh.tails[0].b[1],.80],a=[],b=[];
      for(let k=-24;k<=24;k++){const h=back(k/24*w,y);if(h){const o=sh.tailLine?.010:-.004;a.push(h.p.clone().add(Vv(0,.006,o)));b.push(h.p.clone().add(Vv(0,-.010,o)));}}
      if(a.length>4){tube(a,.0062,CM.brake,160);tube(b,.0035,CM.brake,160);}
    }
    const rh=back(0,sh.black+.06);add(new THREE.BoxGeometry(.16,.016,.02),CM.rev,body,false).position.set(0,sh.black+.06,(rh?rh.p.z:-2.3)-.006);
    if(sh.frame){const [cx,cy,hx,hy,r]=sh.frame.b,p=[];for(let k=0;k<64;k++){const a=k/64*TAU,c=cos(a),q=sin(a),e=.28,x=cx+hx*Math.sign(c)*pow(abs(c),e),y=cy+hy*Math.sign(q)*pow(abs(q),e),h=front(x,y);if(h)p.push(h.p.add(Vv(0,0,.004)));}if(p.length>20)tube(p,.010,this.sh.chrome?CM.chrome:CM.gloss,160,body,true);}
  }
  cabinShell(add,tube,{parts,CM}){
    const {sh,body,U}=this,c=sh.cab,canP=cabin(c);this.canP=canP;
    const P=(s0,s1,a0,a1,ns,na,m,off=0,ro=0,shd=m!==CM.glass&&m!==CM.wind)=>{const o=add(patch(canP,s0,s1,a0,a1,ns,na,off),m,body,shd);if(ro)o.renderOrder=ro;return o;};
    const both=f=>{f((a,b)=>[a,b],1);f((a,b)=>[2-b,2-a],-1);},roofM=parts.roof===2?CM.gloss:CM.paint2;
    if(c.type==='super'){
      const eng=!c.teardrop;
      P(0,.385,0,2,40,80,CM.wind,0,2);
      both(A=>{
        P(.385,.415,...A(0,.70),4,34,CM.gloss,.002);P(.415,.70,...A(.05,.62),30,28,CM.glass,0,2);P(.415,.70,...A(0,.05),30,4,CM.gloss,.002);
        P(.70,1,...A(0,.62),40,34,CM.paint2,.001);P(.545,.56,...A(.05,.62),3,28,CM.gloss,.003);
      });
      P(.385,.70,.62,1.38,40,50,roofM,.002);P(.70,.735,.62,1.38,6,40,CM.gloss,.002);
      if(eng){
        P(.735,.93,.66,1.34,30,40,CM.glass,-.012,2);P(.735,.93,.62,.665,30,6,CM.paint2,.002);P(.735,.93,1.335,1.38,30,6,CM.paint2,.002);P(.93,1,.62,1.38,12,40,CM.paint2,.002);
        for(let k=0;k<7;k++){const s=.752+k*.026;P(s,s+.013,.67,1.33,4,40,CM.carbon,.012);}
        const zc=canP(.83,1),e=add(new THREE.BoxGeometry(.62,.16,.9),CM.dark);e.position.set(0,zc.y-.30,zc.z+.02);
        for(const s of[1,-1]){const q=add(new THREE.CapsuleGeometry(.06,.7,8,16),CM.accent);q.rotation.x=PI/2;q.position.set(s*.17,zc.y-.21,zc.z+.06);for(let k=0;k<4;k++)tube([Vv(s*.12,zc.y-.21,zc.z+.30-k*.15),Vv(s*.22,zc.y-.17,zc.z+.30-k*.15),Vv(s*.29,zc.y-.26,zc.z+.30-k*.15)],.017,CM.chrome,14);}
      }else{
        P(.735,1,.62,1.38,40,40,CM.paint2,.002);
        const f=[];for(let k=0;k<=14;k++){const s=lerp(.60,.99,k/14),p=canP(s,1);f.push([p.z,p.y-.02,p.y+.012+.13*sstep(0,.8,k/14)]);}
        const pts=[...f.map(q=>[q[0],q[2]]),...[...f].reverse().map(q=>[q[0],q[1]])],g=ex(shp(pts),.012);g.rotateY(-PI/2);g.translate(.006,0,0);add(g,parts.roof===1?CM.carbon:CM.gloss);
      }
      if(parts.roof===3||this.id==='kurenai'||sh.scoopRoof)this.roofScoop(add,canP,CM);
    }else{
      const [s0,s1]=c.side,ws=.10,rw=c.type==='suv'?.90:.86,aR=c.type==='suv'?.16:.30,top=.50;
      P(0,.335,ws,2-ws,30,60,CM.wind,-.003,2);
      P(0,.36,0,ws+.012,30,5,CM.paint2,.002);P(0,.36,2-ws-.012,2,30,5,CM.paint2,.002);
      P(.325,.36,ws,2-ws,4,50,CM.gloss,.001);
      P(.36,.70,top,2-top,34,44,c.glassRoof&&!parts.roof?CM.gloss:roofM,.002);
      const rs=c.type==='suv'?.985:.97;
      both(A=>{
        P(.36,s1,...A(top-.055,top+.004),40,5,CM.paint2,.003);
        P(s0+.06,s1,...A(.03,top-.05),50,24,CM.glass,-.002,2);
        P(s0+.05,s1+.02,...A(-0,.035),50,4,this.sh.chrome?CM.chrome:CM.gloss,.004);
        for(const b of c.b)P(b-.018,b+.018,...A(.02,top-.04),4,20,CM.gloss,.002);
        P(s0+.02,s0+.07,...A(.02,top),5,20,CM.paint2,.002);
        P(s1-.004,.995,...A(0,aR+.05),26,12,CM.paint2,.002);P(s1-.004,.735,...A(aR,top+.01),8,16,CM.paint2,.002);
      });
      P(.70,.735,top,2-top,5,40,roofM,.002);
      P(.732,rs,aR+.04,2-aR-.04,30,54,CM.glass,-.002,2);
      both(A=>P(.732,.998,...A(aR,aR+.05),26,5,CM.paint2,.003));
      P(rs-.006,1,aR,2-aR,4,40,CM.gloss,.002);
      if(parts.roof===3)this.roofScoop(add,canP,CM);
    }
    if(parts.roof===4||(sh.rack&&parts.roof===0)){
      for(const s of[1,-1]){const L=[];for(let k=0;k<=8;k++){const p=canP(lerp(.40,.78,k/8),s>0?.70:1.30);L.push(p.add(Vv(s*.02,.045,0)));}tube(L,.013,CM.chrome,40);for(const k of[1,7]){const b=add(new THREE.BoxGeometry(.03,.05,.05),CM.gloss);b.position.copy(L[k]).add(Vv(0,-.024,0));}}
      if(parts.roof===4){const a=canP(.44,1),b=canP(.66,1);for(let k=0;k<5;k++){const z=lerp(a.z,b.z,k/4),m=add(new THREE.BoxGeometry(1.0,.022,.035),CM.gloss);m.position.set(0,max(a.y,b.y)+.055,z);}for(const s of[1,-1]){const m=add(new THREE.BoxGeometry(.03,.05,abs(a.z-b.z)+.1),CM.gloss);m.position.set(s*.5,max(a.y,b.y)+.07,(a.z+b.z)/2);}}
    }
    this.wipers=[];
    for(const [a,l] of[[.62,.46],[1.16,.52]]){
      const p=canP(.045,a),e=.01,du=canP(.06,a).sub(canP(.03,a)).normalize(),dv=canP(.045,a+e).sub(canP(.045,a-e)).normalize(),n=du.clone().cross(dv);if(n.y<0)n.negate();n.normalize();
      const g=new THREE.Group(),r=new THREE.Group(),m=new THREE.Matrix4(),x=dv.clone().addScaledVector(n,-dv.dot(n)).normalize(),y=n.clone().cross(x).normalize();if(y.y<0){y.negate();x.negate();}
      m.makeBasis(x,y,n);g.quaternion.setFromRotationMatrix(m);g.position.copy(p).addScaledVector(n,.018);body.add(g);g.add(r);g.userData.keep=true;
      const dir=x.x<0?1:-1;
      const arm=add(new THREE.BoxGeometry(l,.012,.008),CM.dark,r,false);arm.position.x=l/2*dir;const bl=add(new THREE.BoxGeometry(l*.94,.020,.012),CM.gloss,r,false);bl.position.set(l*.62*dir,.012,-.004);
      this.wipers.push({r,dir});
    }
  }
  roofScoop(add,canP,CM){
    const a=canP(.42,1),b=canP(.72,1),h=this.sh.cab.H,z=a.z,L=abs(a.z-b.z);
    const sc=spl([[b.z-.10,b.y-.02],[lerp(b.z,z,.15),b.y+.035],[lerp(b.z,z,.45),h+.060],[lerp(b.z,z,.75),h+.065],[z-.04,h+.045],[z,h-.005]]),g=ex(sc,.17,{bevelThickness:.03,bevelSize:.02,bevelSegments:6});g.rotateY(-PI/2);g.translate(.085,0,0);
    const m=add(g,CM.carbon);m.position.y=-.012;const o=add(new THREE.SphereGeometry(.075,24,14),CM.dark);o.scale.set(1.15,.36,.25);o.position.set(0,h+.018,z+.004);
  }
  aero(add,tube,{front,back,top,side,parts,CM,half,wide}){
    const {sh,spec,body,exh,flames}=this,zF=half[0][0][2],zR=half[300][0][2],low=sh.black,W0=(()=>{let m=0;for(const r of half)for(const p of r)m=max(m,p[0]);return m;})();
    const yb=(sh.raw||sh.rows)[floor((sh.raw||sh.rows).length/2)][1];
    const nose=(x,y=yb+.10)=>{const h=front(x,y);return h?h.p.z:zF-.4*x*x-.05;},tail=(x,y=yb+.16)=>{const h=back(x,y);return h?h.p.z:zR+.1*x*x+.04;};
    const sp=parts.splitter,ext1=[.012,.055,.105,.125][sp]+(this.id==='kurenai'||sh.wing==='race'?.04:0);
    const lip=(w,o,y,t,m,wave=0)=>{const s=new THREE.Shape();s.moveTo(-w,spec.zf+spec.rf+.10);for(let k=0;k<=40;k++){const x=-w+k/40*2*w;s.lineTo(x,nose(clamp(x,-W0*.86,W0*.86))+o-.16*sstep(.78,1,abs(x)/w)+wave*cos(x*22));}s.lineTo(w,spec.zf+spec.rf+.10);s.closePath();const g=ex(s,t,{bevelSize:.006,bevelThickness:.005});g.rotateX(PI/2);g.translate(0,y,0);add(g,m);};
    lip(W0*.95,ext1,yb+.004,.014,sp||sh.mid?CM.carbon:CM.gloss,this.id==='kurenai'?.012:0);
    if(sp>=2||sh.mid)lip(W0*.80,ext1*.35,yb+.05,.012,CM.gloss);
    if(sp===3)for(const s of[1,-1]){const x=s*.42,z=nose(x)+ext1*.7;tube([Vv(x,yb,z),Vv(x,low+.17,nose(x,low+.17)-.01)],.006,CM.chrome,8);}
    const fb=parts.frontBumper;
    for(const s of[1,-1]){
      const nl=fb===2?2:sh.wing==='race'||this.id==='kurenai'?2:fb===1?1:0;
      for(let q=0;q<nl;q++){
        const y=yb+[.215,.32][q],zc=nose(W0*.84,y)-.10,h=side(zc,y,s);if(!h)continue;
        const g=ex(spl([[0,0],[.11,.02],[.14,-.13+q*.03],[.10,-.24+q*.05],[0,-.22+q*.05]]),.006,{bevelSize:.003,bevelThickness:.003});g.rotateX(PI/2);g.rotateX(-.22);
        const m=add(g,CM.carbon);m.position.copy(h.p).add(Vv(-s*.012,0,.02));if(s<0)m.scale.x=-1;
      }
      if(fb>=1){const y=yb+.19;for(let q=0;q<2;q++){const h=front(s*W0*(.70+q*.06),y+q*.04);if(h){const b=add(new THREE.BoxGeometry(.19,.007,.06),CM.carbon);b.position.copy(h.p).add(Vv(0,0,-.03));b.rotation.y=s*.4;}}}
      const z0=spec.zf-spec.rf-.07,z1=spec.zr+spec.rr+.07,L=z0-z1,kx=parts.skirts;
      const w=[.0,.05,.075][kx]+(this.id==='kurenai'||sh.wing==='race'?.045:0),ys=yb+.004,sx=(z)=>{const h=side(z,low+.02,s);return h?abs(h.p.x):W0*.95;};
      if(kx||sh.mid){const S1=new THREE.Shape(),P=[];for(let k=0;k<=12;k++){const z=lerp(z0,z1,k/12);P.push([sx(z)+w*sstep(0,.16,k/12)*(1+.4*k/12)-.015,z]);}S1.moveTo(P[0][0]-.22,z0);P.forEach(p=>S1.lineTo(p[0],p[1]));S1.lineTo(P[12][0]-.22,z1);S1.closePath();const g=ex(S1,.016,{bevelSize:.006,bevelThickness:.005});g.rotateX(PI/2);const m=add(g,CM.carbon);m.position.y=ys+.006;if(s<0)m.scale.x=-1;}
      if(kx===2||this.id==='kurenai'){const x=sx(z1+.15)+w-.02,g=ex(spl([[z1+.38,yb],[z1+.03,yb],[z1,yb+.15],[z1+.09,yb+.15],[z1+.23,yb+.05]]),.010);g.rotateY(-PI/2);g.translate(s*x+.005,0,0);add(g,CM.carbon);}
      const mt=parts.mirrors,[mx,my,mz]=sh.mirror,bx=mx-.23;
      if(mt!==2){
        tube([Vv(s*bx,my-.135,mz+.05),Vv(s*(mx-.13),my-.075,mz+.04),Vv(s*(mx-.045),my-.02,mz)],.012,CM.carbon,16);
        const mr=new THREE.SphereGeometry(.1,32,20),q=mr.attributes.position;for(let k=0;k<q.count;k++){const z=q.getZ(k);q.setXYZ(k,q.getX(k)*(1.05+.12*(sh.mid?0:1)),q.getY(k)*(sh.mid?.62:.70),z<-.03?-.03:z*1.25);}mr.translate(s*mx,my,mz);mr.computeVertexNormals();
        add(mr,mt===1?CM.carbon:CM.paint2);
      }else{tube([Vv(s*bx,my-.12,mz+.05),Vv(s*mx,my+.005,mz)],.008,CM.carbon,12);const b=add(new THREE.BoxGeometry(.15,.075,.05),CM.carbon);b.position.set(s*mx,my,mz);}
      const mg=add(new THREE.CircleGeometry(.088,28),CM.mir,body,false);mg.scale.set(1.02,sh.mid?.58:.64,1);mg.rotation.y=PI;mg.position.set(s*mx,my,mz-.0315);mg.userData.keep=true;cropUv(mg.geometry,s>0?.68:0,.32,.12,.76);this.sideMir.push(mg);if(mt===2){mg.scale.set(.78,.36,1);mg.position.z=mz-.027;}
      for(const [cz,cy,R0,R1] of[[spec.zf,spec.rf,spec.rf+.056,spec.rf],[spec.zr,spec.rr,spec.rr+.057,spec.rr]]){
        const pts=[],n=48,e=sh.wing==='race'?-.2:-.32;for(let k=0;k<=n;k++){const a=e+k/n*(PI-2*e),z=cz+cos(a)*R0,y=cy+sin(a)*R0,h=side(z,y,s);if(h&&abs(h.p.x)>.6)pts.push(h.p.clone().add(Vv(-s*.004,0,0)));}
        if(pts.length>5)tube(pts,parts.flares===1?.024:.010,parts.flares===1?CM.dark:CM.gloss,110);
        if(parts.flares===1)for(let k=2;k<pts.length-1;k+=5){const b=add(new THREE.SphereGeometry(.0085,8,6),CM.chrome,body,false);b.position.copy(pts[k]).add(Vv(s*.022,(pts[k].y-cy)*.05,(pts[k].z-cz)*.05));}
        const Rl=R0+.008,wl=new THREE.CylinderGeometry(Rl,Rl,.30,40,1,true,-.12,PI+.24);wl.rotateZ(PI/2);const o=add(wl,CM.dark,body,false);const xo=cz>0?this.tune.tf:this.tune.tr;o.position.set(s*(W0-.24),cy,cz);const d=add(new THREE.CircleGeometry(Rl,32,-.12,PI+.24),CM.dark,body,false);d.rotation.y=PI/2;d.position.set(s*(W0-.38),cy,cz);
      }
    }
    if(parts.hood>=2){const z=sh.cab.z0||1.16;for(const s of[1,-1])for(let q=0;q<4;q++){const h=top(s*.33,z+.56-q*.065);if(h){const b=add(new THREE.BoxGeometry(.24,.005,.048),CM.carbon);b.position.copy(h.p).add(Vv(0,-.016,0));b.rotation.x=.5;}}}
    if(this.id==='kurenai')for(const s of[1,-1])for(let q=0;q<3;q++){const h=top(s*(.30-q*.004),1.48-q*.085);if(h){const l=add(new THREE.BoxGeometry(.24,.006,.052),CM.carbon);l.position.copy(h.p).add(Vv(0,-.022,0));l.rotation.set(.55,0,s*-.05);}}
    const f=add(new THREE.BoxGeometry(W0*1.5,.02,zF-zR-1.0),CM.dark);f.position.set(0,yb-.004,(zF+zR)/2);
    const mw=add(new THREE.BoxGeometry(W0*1.15,.02,.95),CM.dark);mw.position.set(0,yb-.002,zF-.62);
    const df=parts.diffuser+(sh.mid?1:0)+(parts.rearBumper===2?1:0),dy=yb+.24+.02*df,zt=tail(0,dy-.02);
    {const g=new THREE.PlaneGeometry(W0*1.36,.70,20,14);g.rotateX(-PI/2);const q=g.attributes.position;for(let k=0;k<q.count;k++){const t=(.35-q.getZ(k))/.70;q.setY(k,yb+(dy-yb)*pow(clamp(t,0,1),1.5));}g.computeVertexNormals();const m=add(g,df?CM.carbon:CM.dark);m.position.z=zt+.35+(df>1?-.05:.02);}
    if(df){const n=[0,2,3,4,4][df],step=W0*1.24/(2*n);for(let q=-n;q<=n;q++){const z=zt+(df>1?-.055:.015),g=ex(shp([[z+.62,yb-.004],[z+.10,yb+.015],[z,yb+.09],[z-.008,dy-.01],[z+.08,dy],[z+.34,yb+.09],[z+.58,yb+.012]]),.008,{bevelSize:.003,bevelThickness:.003});g.rotateY(-PI/2);g.translate(q*step+.004,0,0);add(g,CM.carbon);}}
    if(parts.plate<2){const pt=plateTexture(this.build.plateText,parts.plate);this.tex.push(pt);const h=back(0,sh.plate),pl=add(new THREE.PlaneGeometry(.33,.165),this.material(new THREE.MeshStandardMaterial({map:pt,roughness:.5,emissive:0xffffff,emissiveMap:pt,emissiveIntensity:.14})),body,false);pl.rotation.y=PI;let z=h?h.p.z:zR;for(const y of[-.08,.08])for(const x of[-.16,.16]){const q=back(x,sh.plate+y);if(q)z=min(z,q.p.z);}pl.position.set(0,sh.plate,z-.008);const bk=add(new THREE.BoxGeometry(.34,.172,.01),CM.dark,body,false);bk.position.set(0,sh.plate,z-.001);}
    const base=sh.exh,E=[];
    const pt=(x,y)=>E.push([x,y]);
    if(base.length||parts.exhaust){
      const [bx,by]=base[0]||[.5,.28],one=sh.single;
      if(parts.exhaust===0)base.forEach(([x,y])=>{pt(-x,y);if(!one&&x>.02)pt(x,y);});
      else if(parts.exhaust===1||parts.exhaust===4){pt(-max(bx,.12),by);pt(max(bx,.12),by);}
      else if(parts.exhaust===2){for(const s of[1,-1])if(bx<.35){pt(s*.09,by);pt(s*.27,by);}else{pt(s*bx,by);pt(s*(bx-.13),by);}}
      else pt(bx<.3?0:-bx,by);
    }
    const flameG=new THREE.CylinderGeometry(.004,.040,1,20,16,true);flameG.translate(0,.5,0);flameG.rotateX(-PI/2);
    E.forEach(([x,y],i)=>{
      const zm=back(x,sh.plate||.5)?.p.z??zR;let h=back(x,y);for(let k=0;k<20&&(!h||h.p.z>zm+.16);k++){y+=.02;h=back(x,y);}y+=.03;
      const z=(h?h.p.z:zt),big=parts.exhaust===3?1.55:parts.exhaust===4?1.05:E.length>3?.82:1,sq=parts.exhaust===4||sh.oval;
      const prof=[[.044,-.02],[.050,0],[.054,.10],[.056,.150],[.060,.155],[.060,.147],[.052,.10],[.050,0]].map(q=>new THREE.Vector2(q[0]*big,q[1])),g=new THREE.LatheGeometry(prof,parts.exhaust===4?4:40);if(parts.exhaust===4)g.rotateY(PI/4);g.rotateX(-PI/2);if(sq)g.scale(1.45,.82,1);
      const m=add(g,sh.wing==='race'||sh.mid||parts.exhaust||this.build.perf.exhaust===2?CM.titan:CM.chrome);m.position.set(x,y,z+.10);
      const c=add(new THREE.CircleGeometry(.048*big,24),CM.dark,body,false);c.rotation.y=PI;if(sq)c.scale.set(1.45,.82,1);c.position.set(x,y,z+.03);
      exh.push(Vv(x,y,z-.06));
      const fm=this.material(new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{uTime:UN.uTime,uNoise:UN.uNoise,uK:{value:0},uB:{value:0}},
        vertexShader:'varying vec2 vU;uniform float uTime;uniform float uK;void main(){vU=uv;vec3 p=position;float t=uv.y;p.xy*=1.+.4*sin(t*3.1);p.xy+=vec2(sin(uTime*61.+t*9.),cos(uTime*53.+t*11.))*.007*t;p.z*=uK;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
        fragmentShader:'varying vec2 vU;uniform float uTime;uniform sampler2D uNoise;uniform float uK;uniform float uB;void main(){float n=texture2D(uNoise,vec2(vU.x*.5,vU.y*.35-uTime*1.9)).r;float a=pow(max(1.-vU.y,0.),1.6)*smoothstep(.30,.66,n+.32*(1.-vU.y));vec3 c=mix(mix(vec3(.25,.42,1.9),vec3(.7,.2,1.5),vU.y),vec3(1.9,.75,.16),uB);gl_FragColor=vec4((c+vec3(.9)*pow(max(1.-vU.y,0.),8.))*a*min(uK*3.,1.),1.);}'}));
      const fl=new THREE.Mesh(flameG,fm);fl.position.set(x,y,z-.055);fl.frustumCulled=false;fl.visible=false;fl.renderOrder=9;fl.userData.keep=true;body.add(fl);flames.push(fl);
    });
    this.geos.push(flameG);
    this.wing(add,tube,{top,back,parts,CM,W0,zR});
  }
  wing(add,tube,{top,back,parts,CM,W0,zR}){
    const {sh,body}=this,fac=sh.wing;let k=parts.spoiler,tp=['none',fac,'duck','lip','gt','swan','retro'][k];
    if(tp==='none')return;
    const air=(c,t,cam)=>{const u=[],l=[];for(let q=0;q<=22;q++){const x=(1-cos(q/22*PI))/2,y=5*t*(.2969*sqrt(x)-.126*x-.3516*x*x+.2843*x**3-.1036*x**4),m=-cam*4*x*(1-x);u.push([-x*c,(m+y)*c]);l.push([-x*c,(m-y)*c]);}return shp([...u,...l.reverse().slice(1,-1)]);};
    const foil=(c,t,cam,span,y,z,rot,bow,m=CM.carbon)=>{const g=new THREE.ExtrudeGeometry(air(c,t,cam),{depth:span,steps:36,bevelEnabled:false,curveSegments:6});g.translate(0,0,-span/2);g.rotateY(-PI/2);const p=g.attributes.position;for(let q=0;q<p.count;q++){const x=p.getX(q)/(span/2),a=p.getZ(q),yy=p.getY(q),r=rot*(1-.45*x*x);p.setXYZ(q,p.getX(q),y+yy*cos(r)-a*sin(r)-bow*x*x,z+a*cos(r)+yy*sin(r));}g.computeVertexNormals();return add(g,m);};
    const deck=z=>{const h=top(0,z);return h?h.p.y:.85;},zd=zR+.16,yd=deck(zd),yr=(x,z)=>{const h=top(x,z);return h?h.p.y:yd;};
    const strip=(h,b,m,w=.88)=>{
      const P=[],I=[],n=40;for(let q=0;q<=n;q++){const x=lerp(-W0*w,W0*w,q/n),e=1-sstep(.75,1,abs(x)/(W0*w))*.85,z=zR+.09+.12*x*x+.02,y0=yr(clamp(x,-W0*.8,W0*.8),z+.12),y1=yr(clamp(x,-W0*.8,W0*.8),z+.01);P.push(x,y0+.002,z+.17,x,y1+h*.6*e+.004,z+.03,x,y1+h*e+.004,z-b,x,y1+h*e-.012,z-b-.004,x,y1-.03,z+.015);}
      for(let q=0;q<n;q++)for(let v=0;v<4;v++){const a=q*5+v,b1=a+1,c=a+5,d=c+1;I.push(a,b1,d,a,d,c);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(P.flatMap((v,i)=>i%3===0?[v,P[i+2]]:[]),2));g.setIndex(I);g.computeVertexNormals();const o=add(g,m);if(m===CM.paint2)o.position.y=.001;return o;
    };
    const stand=(x,y1,z1,y0,z0,m=CM.gloss)=>{const g=ex(spl([[z0+.13,y0],[z0-.08,y0],[z1-.05,y1-.06],[z1-.10,y1],[z1+.02,y1],[z0+.06,y0+.07]]),.013);g.rotateY(-PI/2);g.translate(x+.0065,0,0);add(g,m);};
    let by=yd+.02,bz=zR+.02;
    if(tp==='duck'){strip(.075,.015,CM.paint2);by=yd-.05;}
    if(tp==='lip')strip(.028,.02,CM.carbon,.84);
    if(tp==='active'){foil(.30,.10,.05,W0*1.62,yd+.09,zR+.36,.10,.02);for(const s of[1,-1])stand(s*.42,yd+.085,zR+.28,yr(s*.42,zR+.32)-.01,zR+.30);by=yd+.10;bz=zR+.05;}
    if(tp==='roof'){const p=this.canP(.735,1),g=foil(.30,.09,.03,W0*1.42,p.y+.008,p.z+.09,-.06,.05,CM.paint2);by=p.y-.012;bz=p.z-.20;}
    if(tp==='retro'){strip(.05,.10,CM.dark,.86);strip(.03,.14,CM.dark,.80);}
    if(tp==='jdm'){const y=yd+.21,z=zR+.26;foil(.24,.13,.04,W0*1.68,y,z,.06,0,CM.paint2);for(const s of[1,-1]){const g=ex(shp([[z+.03,yr(s*W0*.76,z-.02)-.02],[z-.22,yr(s*W0*.76,z-.16)-.03],[z-.24,y+.01],[z-.02,y+.02]]),.05,{bevelSize:.012,bevelThickness:.012});g.rotateY(-PI/2);g.translate(s*W0*.78+.025,0,0);add(g,CM.paint2);}by=y-.01;bz=z-.235;}
    if(tp==='gt'||tp==='swan'||tp==='race'){
      const y=tp==='race'?1.02:max(yd+.36,min(1.24,yd+.40)),z=zR+(tp==='race'?.18:.42),span=W0*(tp==='race'?1.90:1.68),ch=tp==='race'?.36:.31;
      foil(ch,.11,.055,span,y,z,.13,.03);foil(ch*.55,.10,.075,span,y+.095,z-ch*.66,.42,.03);
      for(const s of[1,-1]){
        const e=ex(shp([[z+.07,y-.07],[z+.05,y],[z-.06,y+.08],[z-.20,y+.17],[z-ch-.10,y+.19],[z-ch-.11,y+.095],[z-ch-.07,y],[z-ch-.06,y-.085],[z-ch,y-.115]]),.006);e.rotateY(-PI/2);e.translate(s*span/2+.003,0,0);add(e,CM.carbon);
        const x=s*(tp==='race'?.30:.40),y0=yr(x,z+.05)-.015;
        if(tp==='swan'||tp==='race'){const g=ex(spl([[z+.26,yr(x,z+.24)-.02],[z+.08,yr(x,z+.08)-.02],[z+.05,y-.05],[z-.02,y+.045],[z-.13,y+.045],[z-.15,y+.075],[z-.0,y+.10],[z+.12,y+.03],[z+.17,y-.10]]),.014);g.rotateY(-PI/2);g.translate(x+.007,0,0);add(g,CM.gloss);}
        else stand(x,y+.005,z-.02,y0,z+.22);
      }
      if(sh.strut&&tp==='race'){}
      by=y+.142;bz=z-ch-.055;
    }
    const bl=add(new THREE.BoxGeometry(.34,.012,.012),CM.brake,body,false);bl.position.set(0,by,bz);
  }
  cockpit(add,tube,CM){
    const {sh,body}=this,cab=new THREE.Group(),k=sh.scale||1;body.add(cab);
    const st=CABIN[this.id];CM.leather.color.set(st.l);CM.trim.color.set(st.t);CM.trim.metalness=st.m;CM.trim.roughness=st.m?.38:.26;this.dashType=st.d;
    const [sz,sy]=sh.seat,c=sh.cab,ww=((c.w||.77)/.77)*(sh.mid?1:1.0);
    cab.position.set(0,sy,sz+.18-.18*0);cab.scale.set(min(1.1,ww)*(k<1?.97:1),1,1);
    const box=(w,h,d,x,y,z,m,r=.02,p=cab)=>{const s=new THREE.Shape(),a=w/2-r,b=h/2-r;s.absarc(a,b,r,0,PI/2);s.absarc(-a,b,r,PI/2,PI);s.absarc(-a,-b,r,PI,PI*1.5);s.absarc(a,-b,r,PI*1.5,TAU);const g=new THREE.ExtrudeGeometry(s,{depth:max(.001,d-2*r*.6),bevelEnabled:true,bevelThickness:r*.6,bevelSize:r*.5,bevelSegments:3,curveSegments:6});g.translate(0,0,-(d-2*r*.6)/2);const o=add(g,m,p,false);o.position.set(x,y,z);return o;};
    const Z=.18-.18,fl=.17-sy;
    box(1.36,.03,1.9,0,fl,-.1,CM.leather);
    for(const s of[1,-1]){box(.05,.50-sy*.5,1.7,s*.68,.45,-.05,CM.leather);box(.03,.09,.55,s*.65,.58,.02,CM.accent);const led=box(.02,.012,1.2,s*.65,.66,-.05,this.material(new THREE.MeshBasicMaterial({color:new THREE.Color(.05,.42,.6)})),.004);}
    const bz=sh.rear?-1.62:-.84;box(1.3,.58,.05,0,.50,bz,CM.leather);
    if(!sh.rear)box(1.2,.2,.05,0,.80,-.80,CM.leather);
    const db=box(1.34,.17,.44,0,.67,.62,CM.leather,.05);db.rotation.x=-.12;box(1.28,.018,.03,0,.655,.395,CM.trim,.006);
    box(.26,.30,1.15,0,.34,-.13,CM.leather,.04);box(.20,.02,.55,0,.50,-.08,CM.trim,.008);
    if(st.s){const h=st.s===2?.13:.06;add(new THREE.SphereGeometry(.026,16,12),st.s===2?CM.leather:CM.chrome,cab,false).position.set(0,.52+h,-.02);add(new THREE.CylinderGeometry(.007,.010,h,10),CM.chrome,cab,false).position.set(0,.51+h/2,-.02);}else box(.07,.03,.09,0,.525,-.02,CM.trim,.01);
    if(st.b){const l=add(new THREE.CylinderGeometry(.011,.013,.30,12),CM.accent,cab,false);l.position.set(-.10,.64,.10);l.rotation.x=-.25;}
    if(st.v)for(const q of[-1,0,1]){const g=add(new THREE.TorusGeometry(.034,.006,10,28),CM.chrome,cab,false);g.position.set(q*.082,.612,.392);add(new THREE.CircleGeometry(.030,24).rotateY(PI),CM.dark,cab,false).position.set(q*.082,.612,.394);}
    const seat=(x,z,b)=>{
      const g=new THREE.Group();g.position.set(x,0,z);cab.add(g);
      const pr=spl([[.30,.24],[.34,.33],[.22,.375],[-.02,.33],[-.12,.36],[-.20,.55],[-.28,.80],[-.305,.93],[-.35,.975],[-.41,.95],[-.40,.80],[-.33,.50],[-.26,.26],[0,.22]]),s=ex(pr,.30,{bevelThickness:.035,bevelSize:.03,bevelSegments:5});s.rotateY(-PI/2);s.translate(.15,0,0);add(s,CM.leather,g,false);
      for(const q of[1,-1]){const e=ex(spl([[.28,.25],[.30,.40],[.10,.44],[-.06,.46],[-.12,.60],[-.18,.78],[-.27,.82],[-.34,.72],[-.30,.45],[-.24,.25]]),.045,{bevelThickness:.025,bevelSize:.022,bevelSegments:4});e.rotateY(-PI/2);e.translate(q*.205+.022,0,0);add(e,CM.leather,g,false);}
      const sx=ex(spl([[.33,.35],[.22,.395],[0,.352],[-.105,.38],[-.185,.56],[-.265,.80],[-.28,.80],[-.20,.55],[-.12,.36],[0,.335],[.22,.375]]),.10,{bevelThickness:.004,bevelSize:.03,bevelSegments:3});sx.rotateY(-PI/2);sx.translate(.05,0,.012);add(sx,CM.accent,g,false);
    };
    for(const s of[1,-1]){seat(s*.36,-.36);if(sh.rear)seat(s*.34,-1.14);}
    const steer=this.steerW=new THREE.Group(),sg=new THREE.Group();sg.position.set(-.36,.655,.24);sg.rotation.x=-.32;sg.add(steer);cab.add(sg);sg.userData.keep=true;
    if(st.w==='flat'){const tr=new THREE.TorusGeometry(.158,.0155,14,60,PI*1.62);tr.rotateZ(-PI*.31);add(tr,CM.leather,steer,false);const fb=add(new THREE.CylinderGeometry(.015,.015,.175,12),CM.leather,steer,false);fb.rotation.z=PI/2;fb.position.y=-.131;}
    else if(st.w==='yoke'){for(const a of[-.42,PI-.42]){const t=new THREE.TorusGeometry(.152,.018,14,26,.84);t.rotateZ(a);add(t,CM.leather,steer,false);}for(const q of[1,-1]){const b=add(new THREE.CylinderGeometry(.013,.013,.28,12),CM.trim,steer,false);b.rotation.z=PI/2;b.position.y=q*.062;}}
    else{add(new THREE.TorusGeometry(st.w==='dish'?.168:.163,.0135,14,64),CM.leather,steer,false);}
    const hub=add(new THREE.CylinderGeometry(.045,.05,.035,28),CM.trim,steer,false);hub.rotation.x=PI/2;
    for(const a of st.w==='yoke'?[0,PI]:st.w==='dish'||st.w==='classic'?[PI*.5,PI*(.5+2/3),PI*(.5+4/3)]:[0,PI,PI*1.5]){const q=ex(shp([[.03,-.017],[.152,-.012],[.152,.012],[.03,.017]]),.008);q.rotateZ(a);add(q,CM.trim,steer,false);}
    const dc=document.createElement('canvas');dc.width=1024;dc.height=384;this.dashX=dc.getContext('2d');this.dashT=canvasTexture(dc);this.tex.push(this.dashT);
    const dp=add(new THREE.PlaneGeometry(.30,.112),this.material(new THREE.MeshBasicMaterial({map:this.dashT,color:new THREE.Color(.9,.9,.9)})),cab,false);dp.position.set(-.36,.8145,.4);dp.rotation.set(.22,PI,0);box(.33,.135,.02,-.36,.81,.42,CM.trim,.01).rotation.x=.22;
    const mc=document.createElement('canvas');mc.width=mc.height=256;this.naviX=mc.getContext('2d');this.naviT=canvasTexture(mc);this.tex.push(this.naviT);
    const nw=[.15,.20,.25][st.n],nh=[.115,.17,.27][st.n],ny=[.725,.735,.72][st.n],cs=add(new THREE.PlaneGeometry(nw,nh),this.material(new THREE.MeshBasicMaterial({map:this.naviT,color:new THREE.Color(1.9,1.9,1.9)})),cab,false);{const u=cs.geometry.attributes.uv,k=nw/nh;for(let q=0;q<u.count;q++){if(k>1)u.setY(q,.5+(u.getY(q)-.5)/k);else u.setX(q,.5+(u.getX(q)-.5)*k);}}cs.position.set(0,ny+.0055,.37);cs.rotation.set(.35,PI,0);box(nw+.02,nh+.02,.015,0,ny,.385,CM.trim,.008).rotation.x=.35;
    const mp=this.canP(.30,1);this.mirM=this.material(new THREE.MeshBasicMaterial({color:0xd9dce0,map:rearTex.value}));
    const rm=new THREE.Mesh(new THREE.PlaneGeometry(.23,.062),this.mirM);this.geos.push(rm.geometry);cropUv(rm.geometry,.25,.5,.285,.43);rm.position.set(0,mp.y-.085,mp.z-.02);rm.rotation.set(.0,PI,0);rm.lookAt(rm.position.clone().add(Vv(-.30,-.06,-.62)));body.add(rm);rm.userData.keep=true;const rb=add(new THREE.BoxGeometry(.245,.074,.02),CM.dark,body,false);rb.position.copy(rm.position).add(Vv(.006,.001,.013));rb.quaternion.copy(rm.quaternion);
    if(!sh.rear)for(const s of[1,-1])tube([Vv(s*.58,.2,-.86),Vv(s*.58,.78-sy,-.84),Vv(s*.44,1.0-sy,-.78),Vv(0,1.03-sy,-.76)],.02,CM.gloss,36,cab);
    this.eye=Vv(-.36*cab.scale.x,sh.cab.H-.185-(sh.seatUp?.06:0),sz-.12);
    this.hoodCam=Vv(0,(sh.cab.y0||.71)+.22,(sh.cab.z0||1.16)-.02);this.bumperCam=Vv(0,sh.black+.28,(sh.raw||sh.rows)[0][0]+.12);
  }
  paintDash(v){
    if(++this.dashK%3)return;
    const x=this.dashX,r=v.rpm/v.t.redline,ev=v.t.electric;
    x.fillStyle='#04050a';x.fillRect(0,0,1024,384);
    if(this.dashType===1){this.dials(x,v,r,ev);this.dashT.needsUpdate=true;return;}
    for(let q=0;q<40;q++){x.fillStyle=q/40<r?(q>36?'#ff2b4a':q>30?'#ffc23a':'#dfe8f5'):'#141a26';x.fillRect(30+q*24.2,24,18,58);}
    x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font='700 200px '+UIF;x.fillText(v.rev&&v.vf<.8?'R':ev?'D':v.gear,512,192);x.font='700 124px '+UIF;x.fillText(round(abs(v.vf)*3.6),208,180);x.fillText(round(v.rpm/100)/10,816,180);
    x.font='400 38px '+UIF;x.fillStyle='#9aa5b8';x.fillText('km/sa',208,268);x.fillText(ev?'devir':'x1000 d/d',816,268);
    x.fillStyle='#1a2030';x.fillRect(330,306,364,12);x.fillStyle='#6c8cff';x.fillRect(330,306,364*v.nitro,12);
    x.font='400 30px '+UIF;x.fillStyle='#7d8799';x.fillText((G0.stats.distance/1000).toFixed(1).replace('.',',')+' km',512,350);
    if(this.glow.left>.5){x.fillStyle='#3dff7a';tri(x,60,330,-1);}if(this.glow.right>.5){x.fillStyle='#3dff7a';tri(x,964,330,1);}
    if(this.glow.high){x.fillStyle='#4d8bff';x.font='700 34px '+UIF;x.fillText('UZUN',512,112);}
    this.dashT.needsUpdate=true;
  }
  dials(x,v,r,ev){
    const A=PI*.78,B=PI*2.22,kmh=abs(v.vf)*3.6,mx=clamp(Math.ceil(v.t.redline/9.549/(v.t.gears.at(-1)*v.t.final)*v.t.rr*3.6/60)*60,240,420),red=v.t.redline,top=Math.ceil(red/1000);
    const dial=(cx,val,n,lab,unit,redAt,txt)=>{
      const g=x.createRadialGradient(cx,190,20,cx,190,176);g.addColorStop(0,'#171a22');g.addColorStop(1,'#07080c');x.fillStyle=g;x.beginPath();x.arc(cx,190,176,0,7);x.fill();x.lineWidth=5;x.strokeStyle='#9aa0ab';x.stroke();
      x.textAlign='center';x.textBaseline='middle';x.font='600 30px '+UIF;
      for(let q=0;q<=n*2;q++){const t=q/(n*2),a=lerp(A,B,t),c=cos(a),s=sin(a),M=q%2===0,w=t>=redAt;x.strokeStyle=w?'#ff4a3d':'#e9edf4';x.lineWidth=M?5:2;x.beginPath();x.moveTo(cx+c*164,190+s*164);x.lineTo(cx+c*(M?140:150),190+s*(M?140:150));x.stroke();if(M){x.fillStyle=w?'#ff7a6e':'#e9edf4';x.fillText(lab(q/2),cx+c*114,190+s*114);}}
      x.fillStyle='#fff';x.font='600 58px '+UIF;x.fillText(txt,cx,286);x.font='400 26px '+UIF;x.fillStyle='#9aa5b8';x.fillText(unit,cx,332);
      const a=lerp(A,B,clamp(val,0,1));x.strokeStyle='#ff5a3c';x.lineWidth=8;x.lineCap='round';x.beginPath();x.moveTo(cx-cos(a)*24,190-sin(a)*24);x.lineTo(cx+cos(a)*146,190+sin(a)*146);x.stroke();x.lineCap='butt';x.fillStyle='#20232b';x.beginPath();x.arc(cx,190,18,0,7);x.fill();
    };
    dial(232,v.rpm/(top*1000),top,q=>q,'x1000 d/d',red*.93/(top*1000),v.rev&&v.vf<.8?'R':ev?'D':String(v.gear));dial(792,kmh/mx,mx/60,q=>q*60,'km/sa',2,String(round(kmh)));
    x.textAlign='center';x.fillStyle='#7d8799';x.font='400 26px '+UIF;x.fillText((G0.stats.distance/1000).toFixed(1).replace('.',',')+' km',512,340);x.fillStyle='#1a2030';x.fillRect(470,40,84,10);x.fillStyle='#8fd3ff';x.fillRect(470,40,84*v.nitro,10);
    if(this.glow.left>.5){x.fillStyle='#3dff7a';tri(x,470,96,-1);}if(this.glow.right>.5){x.fillStyle='#3dff7a';tri(x,554,96,1);}if(this.glow.high){x.fillStyle='#4d8bff';x.font='700 28px '+UIF;x.fillText('UZUN',512,150);}
  }
  setCockpit(on,night){
    cabK.value=on?1.05-night*.2:.0;
    if(this.inside!==on){this.inside=on;for(const m of this.sideMir)m.material=on?this.mirM:this.CM.mir;}
  }
  setEnv(tex){for(const m of this.mats)if('envMap' in m&&m.isMeshStandardMaterial){m.envMap=tex;m.needsUpdate=true;}}
  sync(v,al,O,ride=this.build.ride){
    const p=v.p,q=v.q,a=v.pp,b=v.pq,g=this.group,t=v.t;
    g.quaternion.set(b.x,b.y,b.z,b.w).slerp(Q.set(q.x,q.y,q.z,q.w),al);
    W.set(0,-t.cgh,-t.cgz).applyQuaternion(g.quaternion);
    g.position.set(lerp(a.x,p.x,al)-O.x+W.x,lerp(a.y,p.y,al)+W.y,lerp(a.z,p.z,al)-O.z+W.z);
    this.body.position.y=ride;
    for(let k=0;k<4;k++){
      const w=this.wheels[k],s=v.wheels[k],L=lerp(s.pL,s.L,al);
      w.st.position.y=w.R+t.bump-L;w.st.rotation.y=w.f?v.st:0;w.spin.rotation.z=lerp(s.pAng,s.ang,al)*w.s;
    }
    this.steerPos=lerp(this.steerPos,v.st,.35);this.steerW.rotation.z=-this.steerPos*(v.t.spec.steer?3.6:3.4);
  }
  pose(x,y,z,yaw,tune=this.tune){
    this.group.position.set(x,y,z);this.group.quaternion.setFromAxisAngle(UPV,yaw);this.body.position.y=this.build.ride;
    for(const w of this.wheels){w.st.position.y=w.R;w.st.rotation.y=0;}
  }
}
const UPV=Vv(0,1,0),Q=new THREE.Quaternion(),W=Vv(0,0,0);
const cabK={value:0};
const CABIN={
  kurenai:{w:'flat',d:0,l:0x26242b,t:0x3a3a42,m:.35,s:0,n:1},vortessa:{w:'flat',d:1,l:0x7a4a26,t:0x2c2c32,m:.4,s:0,n:0,v:1},aether:{w:'yoke',d:0,l:0x8d929c,t:0x4a4f5a,m:.6,s:0,n:2},
  falkenrad:{w:'flat',d:0,l:0x2a2522,t:0x6a4526,m:0,s:1,n:2},raijin:{w:'classic',d:1,l:0x232529,t:0x3c3f47,m:.3,s:2,n:0,v:1},ashbourne:{w:'classic',d:1,l:0xb39a78,t:0x5e3015,m:0,s:1,n:1,v:1},
  stallard:{w:'classic',d:1,l:0x1f1d1f,t:0x74777e,m:.8,s:2,n:0,v:1},voltaris:{w:'yoke',d:0,l:0xaeb3ba,t:0x70757e,m:.5,s:0,n:2},granvik:{w:'flat',d:0,l:0x5a3a28,t:0x35363c,m:.4,s:1,n:2},
  tsubame:{w:'dish',d:1,l:0x24262c,t:0x2c2e34,m:.2,s:2,n:0,b:1,v:1},zephyr:{w:'yoke',d:0,l:0x1b1b1f,t:0x24252a,m:.3,s:0,n:0,b:1},kobachi:{w:'classic',d:1,l:0x2c2f38,t:0x4a4d57,m:.2,s:2,n:1,v:1}
};
const cabinLit=m=>{m.onBeforeCompile=s=>{s.uniforms.uCabin=cabK;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uCabin;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{vec3 cn=(vec4(normal,0.)*viewMatrix).xyz;totalEmissiveRadiance+=diffuseColor.rgb*uCabin*(.30+.70*clamp(cn.y*.75+.35,0.,1.));}');};m.customProgramCacheKey=()=>'cabin';return m;};
const cropUv=(g,u0,w,v0,h)=>{const a=g.attributes.uv;for(let k=0;k<a.count;k++)a.setXY(k,u0+(1-a.getX(k))*w,v0+a.getY(k)*h);};
const luma=c=>c.r*.21+c.g*.72+c.b*.07;
const tri=(x,a,b,d)=>{x.beginPath();x.moveTo(a+d*34,b);x.lineTo(a-d*18,b-30);x.lineTo(a-d*18,b+30);x.fill();};
const dens=L=>{const o=[];for(let i=0;i<L.length-1;i++)for(let k=0;k<5;k++)o.push([lerp(L[i][0],L[i+1][0],k/5),lerp(L[i][1],L[i+1][1],k/5)]);o.push(L.at(-1));return o;};
