import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PI,TAU,sin,cos,min,max,pow,hypot,lerp} from '../core/math.js';

const V2=p=>new THREE.Vector2(p[0],p[1]);
const ext=(s,d,o={})=>new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelThickness:.006,bevelSize:.0045,bevelSegments:3,curveSegments:10,...o});
const poly=p=>{const s=new THREE.Shape();p.forEach((q,i)=>i?s.lineTo(q[0],q[1]):s.moveTo(q[0],q[1]));s.closePath();return s;};
function warpZ(g,L,a,b,c,e=1.4){const p=g.attributes.position;for(let i=0;i<p.count;i++){const r=min(hypot(p.getX(i),p.getY(i))/L,1.02);p.setZ(i,p.getZ(i)*(a-b*r)-c*pow(max(0,1-r),e));}g.computeVertexNormals();return g;}
function spokes(style,L){
  const G=[],rep=(n,f)=>{for(let k=0;k<n;k++){const g=f(k);for(const q of[].concat(g)){q.rotateZ(k/n*TAU);G.push(q);}}};
  if(style===0)rep(7,()=>[1,-1].map(q=>{const s=new THREE.Shape();s.moveTo(.028,q*.004);s.bezierCurveTo(L*.35,q*.010,L*.55,q*.030,L,q*.066);s.lineTo(L,q*.092);s.bezierCurveTo(L*.6,q*.058,L*.4,q*.036,.028,q*.030);s.closePath();return warpZ(ext(s,.016,{curveSegments:16}),L,1.15,.35,.058);}));
  if(style===1)rep(5,()=>{const s=new THREE.Shape();s.moveTo(.03,-.040);s.bezierCurveTo(L*.4,-.032,L*.7,-.030,L,-.052);s.lineTo(L,.052);s.bezierCurveTo(L*.7,.030,L*.4,.032,.03,.040);s.closePath();const h=new THREE.Path();h.moveTo(L*.52,-.006);h.lineTo(L*.93,-.018);h.lineTo(L*.93,.018);h.lineTo(L*.52,.006);h.closePath();s.holes.push(h);return warpZ(ext(s,.026),L,1.2,.35,.05);});
  if(style===2)rep(10,()=>[1,-1].map(q=>warpZ(ext(poly([[.04,q*-.002],[L*.55,q*.050],[L,q*.004],[L,q*.020],[L*.55,q*.066],[.04,q*.013]]),.012),L,1.1,.2,.034,1.2)));
  if(style===3)rep(15,()=>{const s=new THREE.Shape();s.moveTo(.035,-.008);s.quadraticCurveTo(L*.6,-.022,L,.050);s.lineTo(L,.070);s.quadraticCurveTo(L*.6,.006,.035,.010);s.closePath();return warpZ(ext(s,.018,{bevelThickness:.004,bevelSize:.003}),L,1.1,.3,.045);});
  if(style===4)rep(5,()=>warpZ(ext(poly([[.03,-.034],[L*.74,-.022],[L*.74,.022],[.03,.034]]),.020),L,1,.1,.085,1));
  if(style===5){
    const s=new THREE.Shape();s.absarc(0,0,L,0,TAU);
    for(let k=0;k<5;k++){const a=k/5*TAU,h=new THREE.Path();const p=(r,b)=>[cos(a+b)*r,sin(a+b)*r];h.moveTo(...p(L*.62,-.12));h.lineTo(...p(L*.90,-.20));h.lineTo(...p(L*.90,.04));h.lineTo(...p(L*.62,.02));h.closePath();s.holes.push(h);}
    G.push(warpZ(ext(s,.012,{curveSegments:48}),L,1,.1,-.016,1.6));
  }
  if(style===6)rep(10,()=>warpZ(ext(poly([[.03,-.013],[L,-.020],[L,.020],[.03,.013]]),.022),L,1.1,.3,.05));
  if(style===7)rep(8,()=>warpZ(ext(poly([[.05,-.030],[L*.72,-.020],[L*.72,.020],[.05,.030]]),.016),L,1,.1,.055,1));
  const g=mergeGeometries(G.map(q=>{const n=q.index?q.toNonIndexed():q;return n;}));
  return g;
}
export function buildWheel({R,W,rim,dia,profile},CM,add,caliperS=1){
  const g=new THREE.Group(),spin=new THREE.Group();g.add(spin);
  const w=W/2,ri=R*.755+dia-(profile||0)*.006,rough=[];
  const pts=[[ri-.012,-w*.80],[ri+.004,-w*.90],[ri+.03,-w],[R-.045,-w*1.03],[R-.016,-w*.97],[R-.004,-w*.84],[R,-w*.6],[R,0],[R,w*.6],[R-.004,w*.84],[R-.016,w*.97],[R-.045,w*1.03],[ri+.03,w],[ri+.004,w*.90],[ri-.012,w*.80]];
  if(R-ri<.085){pts[3]=[lerp(ri,R,.55),-w*1.02];pts[11]=[lerp(ri,R,.55),w*1.02];pts[2]=[ri+.016,-w];pts[12]=[ri+.016,w];}
  const cur=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(p[0],p[1],0)),false,'centripetal').getPoints(64).map(p=>V2([p.x,p.y])),tg=new THREE.LatheGeometry(cur,96);
  tg.rotateX(PI/2);add(tg,CM.rubber,spin);
  const deep=rim===4||rim===7?.55:0,L=ri-.008;
  const bl=new THREE.LatheGeometry([[ri-.004,-w*.84],[ri-.012,-w*.7],[ri-.03,-w*.4],[ri-.034,w*.2],[ri-(deep?.075:.02),w*(deep?.30:.62)],[ri-(deep?.012:.006),w*.80],[ri+.004,w*.90],[ri+.008,w*.93],[ri+.002,w*.95],[ri-.008,w*.90],[ri-.016,w*.76]].map(V2),96);
  bl.rotateX(PI/2);add(bl,CM.lip,spin);
  const sm=add(spokes(rim,L),CM.rim,spin);sm.position.z=w*(deep?.36:.72);
  const hz=w*(deep?.36:.72)-(rim===5?-.004:rim===2?.012:rim===4||rim===7?.06:.032);
  const hb=new THREE.LatheGeometry([[0,.012],[.022,.012],[.026,.004],[.03,-.004],[.058,-.012],[.062,-.03],[.062,-.075]].map(V2),40);hb.rotateX(PI/2);add(hb,CM.rim,spin).position.z=hz;
  const nt=new THREE.CylinderGeometry(.02,.024,.026,6);nt.rotateX(PI/2);add(nt,CM.accent,spin).position.z=hz+.014;
  const bolts=[];for(let k=0;k<5;k++){const a=k/5*TAU,b=new THREE.CylinderGeometry(.006,.006,.012,8);b.rotateX(PI/2);b.translate(cos(a)*.044,sin(a)*.044,hz-.004);bolts.push(b);}
  add(mergeGeometries(bolts),CM.chrome,spin,false);
  const dr=min(R*.56,ri-.035);
  const dg=new THREE.LatheGeometry([[dr*.5,-.016],[dr,-.016],[dr,.016],[dr*.5,.016]].map(V2),72);dg.rotateX(PI/2);add(dg,CM.lip,spin,false);
  for(const s of[1,-1]){const f=add(new THREE.RingGeometry(dr*.46,dr,72,1),CM.disc,spin,false);f.position.z=s*.0165;if(s<0)f.rotation.y=PI;}
  const hat=new THREE.CylinderGeometry(dr*.5,dr*.5,.05,36);hat.rotateX(PI/2);add(hat,CM.dark,spin,false);
  const back=new THREE.CircleGeometry(ri-.03,40);const bk=add(back,CM.dark,g,false);bk.position.z=-w*.55;
  const cs=new THREE.Shape(),sp=.62*caliperS;cs.absarc(0,0,dr+.022,-sp,sp,false);cs.absarc(0,0,dr*.60,sp*.88,-sp*.88,true);cs.closePath();
  const cg=ext(cs,.062,{bevelThickness:.012,bevelSize:.009,bevelSegments:5,curveSegments:24});cg.translate(0,0,-.031);cg.rotateZ(PI*.86);
  const cal=add(cg,CM.caliper,g);
  return{g,spin,cal};
}
