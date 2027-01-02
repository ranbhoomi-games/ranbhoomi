import { THREE } from './config.js';
import { createShadows } from './world.js';

const C=(n,p,t,c,m,d=0)=>[n,p,t,c,m,d];
const W=0xe6ded0,B=0x17120f,H=0x7a3417,G=0xc9923e,D=0x8d8d90;
export const THEMES=[
 C('Surya',0x8a1418,0xd99a2b,W,0xf4efe4),C('Neelkanth',0x0e2a78,0xc9ced6,B,0x09090b),C('Agni',0x160c0a,0xe8701a,H,0x241008),C('Vayu',0xdedbd0,0x35c4d4,D,0xeeeeee,1),
 C('Vana',0x0b5136,0xb87333,G,0xf3e5c0),C('Indra',0x28308c,0xe8c35a,W,0xd8d8e0),C('Yama',0x2a1030,0x8d99a6,B,0x222228),C('Kubera',0x135d45,0xf0bd3c,H,0x3a1808),
 C('Varuna',0x0b6675,0xd5dce0,D,0x44464c,1),C('Kali',0x24060c,0xb51f2e,B,0x0a0506),C('Lakshmi',0x9c1458,0xf2c14e,G,0xfff0d0),C('Brahma',0xa8451c,0xf1dfae,W,0xe9d9b8),
 C('Chandra',0x303a5c,0xe5e9f2,D,0xffffff,1),C('Hanuman',0xc4560c,0xd8a030,H,0x4a1a06),C('Rudra',0x3a3f46,0xa8432a,B,0x3a0c08),C('Saraswati',0xe9e6da,0xcda645,G,0xffffff),
 C('Bhumi',0x5a3a18,0x8f9a4a,H,0x140a05),C('Soma',0x5b4a96,0xbfc6da,W,0xcfc8ee),C('Ashwini',0x8c6a10,0x7a1c14,G,0x5a2c0c),C('Akash',0x123d8f,0xe0a526,D,0x1c1c20,1)];
const PAINT=0x8a1418,TRIM=0xd99a2b,WOOD=0x5a3418,COAT=0x111101,MANE=0x111102,DARK=0x1b1310,SKIN=0xb87a52,IRON=0x8b8f96,LEATHER=0x3a1d0e;
const FINISH={[PAINT]:[.35,.1,.92,.12,1],[TRIM]:[.2,.88,.75,.14,2],[WOOD]:[.75,0,0,0,3],[COAT]:[.62,0,0,0,4],[MANE]:[.7,0,0,0,5],[IRON]:[.2,.88,.75,.14,0]};
export function merge(parts,tile=16){
 const a={position:[],normal:[],color:[],pbr:[],tag:[],uv:[]},c=new THREE.Color();
 for(const [geo,color] of parts){
  const g=geo.index?geo.toNonIndexed():geo,f=FINISH[color]||[.8,0,0,0,0];c.set(color);
  const P=g.attributes.position.array;a.position.push(...P);
  for(let i=0;i<P.length;i+=9){
   const e=[P[i+3]-P[i],P[i+4]-P[i+1],P[i+5]-P[i+2]],f2=[P[i+6]-P[i],P[i+7]-P[i+1],P[i+8]-P[i+2]];
   const n=[0,1,2].map(k=>Math.abs(e[(k+1)%3]*f2[(k+2)%3]-e[(k+2)%3]*f2[(k+1)%3]));
   const [u,v]=n[0]>=n[1]&&n[0]>=n[2]?[2,1]:n[1]>=n[2]?[0,2]:[0,1];
   for(let j=i;j<i+9;j+=3)a.uv.push(P[j+u]/tile+.5,P[j+v]/tile+.5);
  }a.normal.push(...g.attributes.normal.array);
  for(let i=0;i<g.attributes.position.count;i++){a.color.push(c.r,c.g,c.b);a.pbr.push(...f.slice(0,4));a.tag.push(f[4]);}
 }
 const out=new THREE.BufferGeometry();
 for(const [k,n] of [['position',3],['normal',3],['color',3],['pbr',4],['tag',1],['uv',2]])out.setAttribute(k,new THREE.Float32BufferAttribute(a[k],n));
 return out;
}
const col=()=>({value:new THREE.Color()});
const U={uPaint:col(),uTrim:col(),uCoat:col(),uMane:col(),uDapple:{value:0}};
const paint=s=>{
 Object.assign(s.uniforms,U);
 s.vertexShader='attribute vec4 pbr;attribute float tag;varying vec4 vPbr;varying float vTag;varying vec3 vL;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPbr=pbr;vTag=tag;vL=position;');
 s.fragmentShader='uniform vec3 uPaint,uTrim,uCoat,uMane;uniform float uDapple;varying vec4 vPbr;varying float vTag;varying vec3 vL;\n'+s.fragmentShader
 .replace('#include <color_fragment>',`#include <color_fragment>
if(vTag>4.5)diffuseColor.rgb=uMane;
else if(vTag>3.5)diffuseColor.rgb=uCoat*(1.-uDapple*.4*smoothstep(.1,.5,sin(vL.x*1.9)*sin(vL.y*1.7)*sin(vL.z*1.6)));
else if(vTag>2.5)diffuseColor.rgb*=.82+.18*sin(vL.x*2.5+vL.y*1.7);
else if(vTag>1.5)diffuseColor.rgb=uTrim;
else if(vTag>.5)diffuseColor.rgb=uPaint;`)
 .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n#ifdef USE_BUMPMAP\nnormal=perturbNormalArb(-vViewPosition,normal,dHdxy_fwd(),faceDirection);\n#endif')
 .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat=vPbr.z;material.clearcoatRoughness=max(vPbr.w,.0525);')
 .replace('#include <roughnessmap_fragment>','float roughnessFactor=vPbr.x;').replace('#include <metalnessmap_fragment>','float metalnessFactor=vPbr.y;');
};
// Relief textures: a 512px height field gives both the bump map and the normal map.
const S=512,TAU=Math.PI*2,fr=v=>v-Math.floor(v),clamp=v=>Math.max(0,Math.min(1,v));
function relief(height){
 const h=new Float32Array(S*S);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++)h[y*S+x]=clamp(height(x/S,y/S));
 const at=(x,y)=>h[((y+S)%S)*S+(x+S)%S];
 return [false,true].map(isNormal=>{
  const cv=new OffscreenCanvas(S,S),ctx=cv.getContext('2d'),img=ctx.createImageData(S,S);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){
   let c=[h[y*S+x]*255,0,0];c[1]=c[2]=c[0];
   if(isNormal){const nx=(at(x-1,y)-at(x+1,y))*3,ny=(at(x,y+1)-at(x,y-1))*3,l=Math.hypot(nx,ny,1);c=[nx,ny,1].map(v=>(v/l*.5+.5)*255);}
   img.data.set([...c,255],(y*S+x)*4);
  }
  ctx.putImageData(img,0,0);
  const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;
 });
}
const groove=(d,w)=>clamp(1-Math.abs(d)/w);
const dome=(x,y,r)=>Math.sqrt(Math.max(0,1-(x*x+y*y)/(r*r)));
// Lotus mandala, chakra spokes, filigree border and wood grain.
function carving(u,v){
 const x=u-.5,y=v-.5,r=Math.hypot(x,y),a=Math.atan2(y,x),edge=Math.max(Math.abs(x),Math.abs(y));
 let h=.25+.06*Math.sin(v*TAU*38+3*Math.sin(u*TAU*3));
 if(r<.25*(.65+.35*Math.abs(Math.cos(a*4))))h=.65+.25*Math.abs(Math.sin(a*8))*(r/.25);
 if(r<.17*(.6+.4*Math.abs(Math.sin(a*4))))h=.5+r*1.5;
 h=Math.max(h,dome(x,y,.06),groove(r-.29,.018),groove(r-.39,.022));
 if(r>.29&&r<.39)h=Math.max(h,groove(Math.sin(a*8),.28)*.8);
 if(edge>.41)h=Math.max(.3,groove(edge-.425,.012),groove(edge-.49,.012),groove(edge-.458-.018*Math.sin((Math.abs(x)>Math.abs(y)?v:u)*TAU*12),.012));
 return h;
}
const muscle=(u,v)=>.45+.22*Math.sin(TAU*(u+.18*Math.sin(TAU*v)))*Math.sin(TAU*(v+.12*Math.sin(TAU*u)))
 +.14*Math.sin(TAU*(2*u+v)+2*Math.sin(TAU*v))+.035*Math.sin(TAU*(70*v+6*u)+4*Math.sin(TAU*9*u));
const plates=(u,v)=>Math.max(.2+.5*Math.pow(fr(v*4),.5),dome(fr(u*8)-.5,fr(v*4)-.18,.16));
const scales=(u,v)=>{let h=.1;for(let k=1;k>=-1;k--){const row=Math.floor(v*10)+k,x=fr(u*10+(row&1)*.5)-.5,y=v*10-row-.5,d=Math.hypot(x,y);if(d<.62)return .35+.5*dome(x,y,.7)+.15*groove(d-.5,.08);}return h;};
const horn=(u,v)=>.3+.5*Math.max(groove(fr((u+v)*8)-.5,.18),groove(fr((u-v)*8)-.5,.18))+.2*groove(fr(v*4)-.5,.08);
const surface=(height,tile,normal,bumpScale,physical)=>{
 let maps={};
 if(height){const [bumpMap,normalMap]=relief(height);maps={bumpMap,bumpScale,normalMap,normalScale:new THREE.Vector2(normal,normal)};}
 const m=new THREE.MeshPhysicalMaterial({vertexColors:true,side:THREE.DoubleSide,clearcoat:.92,clearcoatRoughness:.12,ior:1.54,...maps,...physical});
 m.onBeforeCompile=paint;m.userData.tile=tile;return m;
};
export const mat=surface(null,16);
const KIND={'':mat,carve:surface(carving,14,1.4,.65),muscle:surface(muscle,26,1,.35),plate:surface(plates,7,1.2,.5),
 scale:surface(scales,6,1.2,.5),grip:surface(horn,4,1.2,.5)};
const silk=new THREE.MeshStandardMaterial({transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide});
export function nextTheme(i=Math.floor(Math.random()*THEMES.length)){
 const [name,p,t,c,m,d]=THEMES[i];
 U.uPaint.value.set(p);U.uTrim.value.set(t);U.uCoat.value.set(c);U.uMane.value.set(m);U.uDapple.value=d;silk.color.set(p);
 nextTheme.i=i;return name;
}
const box=(w,h,d,x,y,z,c)=>[new THREE.BoxGeometry(w,h,d).translate(x,y,z),c];
const ball=(r,x,y,z,c,sx=1,sy=1,sz=1)=>[new THREE.SphereGeometry(r,12,9).scale(sx,sy,sz).translate(x,y,z),c];
const cyl=(a,b,h,x,y,z,c,rx=0,rz=0)=>[new THREE.CylinderGeometry(a,b,h,12).rotateX(rx).rotateZ(rz).translate(x,y,z),c];
const tube=(pts,r,c)=>[new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),16,r,8),c];
// Smooth sculpted form: elliptical rings [y,z,rx,ry] swept along a spine in the y-z plane.
function loft(nodes,c,x=0,seg=14){
 const pos=[],idx=[],n=(nodes.length-1)*4;
 const at=(k,t)=>{const i=Math.min(nodes.length-2,Math.floor(t)),f=t-i,p=j=>nodes[Math.max(0,Math.min(nodes.length-1,j))][k];
  const a=p(i-1),b=p(i),d=p(i+1),e=p(i+2);return b+.5*f*(d-a+f*(2*a-5*b+4*d-e+f*(3*(b-d)+e-a)));};
 for(let r=0;r<=n;r++){
  const t=r/4,dy=at(0,Math.min(t+.05,nodes.length-1))-at(0,Math.max(t-.05,0)),dz=at(1,Math.min(t+.05,nodes.length-1))-at(1,Math.max(t-.05,0)),l=Math.hypot(dy,dz)||1;
  for(let j=0;j<=seg;j++){const q=j/seg*Math.PI*2,h=Math.sin(q)*Math.max(.05,at(3,t));
   pos.push(x+Math.cos(q)*Math.max(.05,at(2,t)),at(0,t)+h*dz/l,at(1,t)-h*dy/l);}
 }
 for(let r=0;r<n;r++)for(let j=0;j<seg;j++){const a=r*(seg+1)+j,b=a+seg+1;idx.push(a,a+1,b,a+1,b+1,b);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return [g,c];
}
function mesh(parts,parent,x=0,y=0,z=0,kinds=''){
 const by={};
 for(const p of parts){const k=p[2]??(typeof kinds==='string'?kinds:kinds[p[1]]??'');(by[k]??=[]).push(p);}
 for(const k in by){const m=new THREE.Mesh(merge(by[k],KIND[k].userData.tile),KIND[k]);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);}
}
const node=(parent,x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;};

const HIDE={[COAT]:'muscle',[TRIM]:'plate',[LEATHER]:'plate'};
function horse(parent,x){
 const g=node(parent,x,0,0);
 const p=[loft([[23,46,.3,.3],[23,48,4.5,5],[22,53,5,6],[21,60,4.6,5.4],[22,66,5.5,7],[23,70,4,5.4],[23,72,.3,.3]],COAT),
  loft([[23,67,3.5,5],[30,72,2.6,4],[36,75,2,3],[39,77,1.8,2.2]],COAT),
  loft([[39.5,75,.3,.3],[39,77,2.4,2.8],[36,81,1.6,2],[33,84,1.1,1.3],[32.4,85,.2,.2]],COAT),
  ball(1.2,0,33,84,DARK,1,1,.9),
  loft([[41,78,.2,.2],[41,79,1.6,.5],[37.8,82,.9,.4],[34.5,84.5,.3,.3]],TRIM),ball(.7,0,41.5,79.5,PAINT),
  loft([[26,66,.3,.5],[34,70.5,.7,2.6],[40,73.5,.8,2.4],[42,77,.2,.4]],MANE),
  [new THREE.TorusGeometry(5.4,.6,6,24).scale(1,1.25,1).translate(0,23,68),LEATHER]];
 for(const s of [-1,1])p.push([new THREE.ConeGeometry(.8,3.5,8).translate(s*1.5,42.5,76.5),COAT],ball(.5,s*2.1,38.5,79,DARK));
 p.push([new THREE.TorusGeometry(5.3,.7,8,28).scale(1,1.18,1).translate(0,21.3,58),LEATHER]);
 mesh(p,g,0,0,0,HIDE);
 const tail=node(g,0,26,47);
 mesh([loft([[0,1,.8,.8],[-1,-4,2.2,2.2],[-8,-9,2.4,2],[-17,-11,.2,.2]],MANE)],tail);
 const legs=[[-3,51,0,-1],[3,51,.7,-1],[-3,67,2.6,1],[3,67,3.3,1]].map(([lx,z,phase,bend])=>{
  const hip=node(g,lx,19,z);
  mesh([loft([[2,0,1.6,2.6],[-3,0,1.7,2.4],[-9,0,.9,1]],COAT),ball(1.25,0,-9,0,COAT)],hip,0,0,0,HIDE);
  const knee=node(hip,0,-9,0);
  mesh([cyl(.85,.75,8,0,-4,0,COAT),ball(1,0,-7.6,0,MANE),cyl(1.1,1.6,2.2,0,-9,.3,DARK)],knee,0,0,0,HIDE);
  return {hip,knee,phase,bend};
 });
 return {g,tail,legs};
}

function wheel(parent,x,z){
 const p=[[new THREE.TorusGeometry(11.5,1.5,8,32).rotateY(Math.PI/2),WOOD],[new THREE.TorusGeometry(12.6,.5,6,32).rotateY(Math.PI/2),TRIM],cyl(2.8,2.8,5,0,0,0,TRIM,0,Math.PI/2)];
 for(let k=0;k<6;k++)p.push([new THREE.CylinderGeometry(.6,.6,22,8).rotateX(k*Math.PI/6),k%2?WOOD:TRIM]);
 const g=node(parent,x,13,z);mesh(p,g,0,0,0,'carve');return g;
}

function structure(type){
 const heavy=type===1,p=[box(28,3,heavy?52:30,0,14,heavy?-11:0,WOOD),box(30,11,2,0,21,14,PAINT),box(31,1.4,2.6,0,27,14,TRIM),tube([[0,14,14],[0,18,38],[0,27,66]],1,WOOD)];
 for(const s of [-1,1]){
  p.push(box(2,8,26,s*14,20,0,PAINT),tube([[s*14,26,-13],[s*14,28,0],[s*14,27,14]],1,TRIM));
  for(let z=-9;z<12;z+=6)p.push(ball(1.6,s*15.2,20,z,TRIM,.4,1,1));
  
  if(type===1)for(let z=-28;z<10;z+=12)p.push(ball(6,s*15,22,z,IRON,.25,1,1),ball(1.8,s*16.5,22,z,TRIM));
  if(type===2)for(let i=0;i<5;i++)p.push(tube([[s*15,22+i*2,8-i*3],[s*(24+i),30+i*4,-6-i*4],[s*(27+i*2),34+i*6,-22-i*3]],1.6-i*.15,TRIM));
  if(type===3)p.push(tube([[s*5,23,16],[s*14,25,23],[s*17,33,26]],1.7,TRIM),[new THREE.ConeGeometry(1.7,7,8).rotateZ(-s*.15).translate(s*17.5,36,26),TRIM]);
 }
 if(type===0)p.push(tube([[-14,18,12],[-8,22,22],[0,30,25],[8,22,22],[14,18,12]],1.8,TRIM));
 if(type===3)p.push(ball(5,0,21,15.5,TRIM,1,1,.4));
 if(type===4){const h=p.halo=[];h.push([new THREE.TorusGeometry(15,1.6,8,32,Math.PI).translate(0,34,-15),TRIM],ball(4,0,34,-15,TRIM,1,1,.3));
  for(let i=0;i<=8;i++){const a=i*Math.PI/8;h.push([new THREE.ConeGeometry(1.2,8,6).rotateZ(a-Math.PI/2).translate(Math.cos(a)*20,34+Math.sin(a)*20,-15),TRIM]);}}
 return p;
}

export function createRath(){
 const group=new THREE.Group();group.rotation.order='YXZ';
 const deco=node(group,0,0,0),wheels=[-18,18].map(x=>wheel(group,x,0)),rear=[-18,18].map(x=>wheel(group,x,-26));wheels.push(...rear);
 const horses=[horse(group,-9),horse(group,9)];
 mesh([cyl(.9,.9,34,0,29,67,WOOD,0,Math.PI/2),box(1,1,40,0,14,-1,WOOD),
  ...[-1,1].flatMap(s=>[loft([[15,-2,1.3,1.5],[20,-1.5,1.4,1.6],[25,-2,1.8,2]],PAINT,s*2),box(2.6,1.6,4,s*2,16,-1,LEATHER)])],group,0,0,0,'carve');
 const canopy=new THREE.Mesh(new THREE.ConeGeometry(21,9,4,1,true).rotateY(Math.PI/4),silk);canopy.position.set(0,61,0);group.add(canopy);
 const flagGeo=new THREE.PlaneGeometry(20,10,10,2).rotateY(Math.PI/2).translate(0,58,-24),base=flagGeo.attributes.position.array.slice();
 const flag=new THREE.Mesh(flagGeo,silk.clone());flag.material.opacity=1;flag.material.color=silk.color;group.add(flag);
 // Yoddha: fixed legs, turning torso.
 const torso=node(group,0,25,-2);
 mesh([loft([[0,0,3,2.2],[4,0,3,2.3],[9,0,5,3],[11.5,0,3,2],[12,0,.2,.2]],IRON),cyl(3.3,3.5,1.6,0,.5,0,TRIM),ball(2,0,8,2.5,TRIM,1,1,.35),
  ball(2.4,-5.5,10,0,TRIM),ball(2.4,5.5,10,0,TRIM),ball(2.6,0,14.5,0,SKIN),
  [new THREE.ConeGeometry(3.1,5,14).translate(0,18.5,0),IRON],cyl(3.2,3.2,1,0,16.2,0,TRIM),ball(.8,0,21.5,0,PAINT),
  tube([[5,10,0],[6,5,2],[4,6,7]],1.2,SKIN),tube([[-5,10,0],[-8,6,1],[-8,6,6]],1.2,SKIN),ball(1.3,4,6,7,LEATHER),ball(1.3,-8,6,6,LEATHER),
  [...tube([[-8,-4,5],[-8,0,9],[-8,6,7.5],[-8,12,9],[-8,16,5]],.55,TRIM),'grip'],cyl(.08,.08,20,-8,6,5,0xeeeeee),cyl(1.6,1.2,13,2,7,-3.5,LEATHER,0,.5)],torso,0,0,0,{[IRON]:'scale',[TRIM]:'scale'});
 const reins=[-9,9].map(x=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,1,5),new THREE.MeshStandardMaterial({color:LEATHER}));group.add(m);return [m,new THREE.Vector3(x,34,82)];});
 const hand=new THREE.Vector3(),d=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);let phase=0;
 // Rear and overhead parts that would sit in front of a first-person camera.
 const over=node(group,0,0,0);let halo=null;
 mesh([cyl(.5,.5,48,-11,39,-14,WOOD),...[-1,1].flatMap(s=>[box(31,1.8,1.2,0,56.5,s*14.9,TRIM),box(1.2,1.8,31,s*14.9,56.5,0,TRIM),
  ...[-12,12].map(z=>cyl(.6,.6,42,s*13,36,z,TRIM))])],over,0,0,0,'carve');
 for(const o of [over,canopy,flag])o.userData.firstPersonHide=true;
 return {group,wheels,
  setFirstPerson(on){for(const o of [over,canopy,flag,halo])if(o)o.visible=!on;},
  bowPoint(){group.updateMatrixWorld();return group.localToWorld(new THREE.Vector3(-8,6,9).applyEuler(torso.rotation).add(torso.position));},
  setType(type){
   deco.traverse(o=>o.geometry?.dispose());deco.clear();
   const parts=structure(type);mesh(parts,deco,0,0,0,'carve');halo=null;
   if(parts.halo){halo=node(deco,0,0,0);halo.userData.firstPersonHide=true;mesh(parts.halo,halo,0,0,0,'carve');}
   rear.forEach(w=>w.visible=type===1);
  },
  animate(speed,dt,t,aim){
   wheels.forEach(w=>w.rotation.x+=speed*dt/13);
   const pace=Math.min(1,Math.abs(speed)/200);phase+=dt*Math.sign(speed)*Math.min(13,Math.abs(speed)*.07);
   horses.forEach((h,i)=>{
    h.g.position.y=Math.abs(Math.sin(phase+i*.5))*1.8*pace;
    h.tail.rotation.set(pace*.7+Math.sin(t*3+i)*.1,Math.sin(t*2+i*2)*.25,0);
    for(const l of h.legs){const q=phase+l.phase+i*.5;l.hip.rotation.x=-Math.sin(q)*.65*pace;l.knee.rotation.x=l.bend*Math.max(0,Math.cos(q))*1.2*pace;}
   });
   torso.rotation.y+=Math.atan2(Math.sin(aim-torso.rotation.y),Math.cos(aim-torso.rotation.y))*Math.min(1,dt*10);
   hand.set(4,6,7).applyEuler(torso.rotation).add(torso.position);
   for(const [m,end] of reins){d.subVectors(end,hand);m.scale.y=d.length();m.position.copy(hand).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(up,d.normalize());}
   const a=flagGeo.attributes.position;
   for(let i=0;i<a.count;i++){const k=(-14-base[i*3+2])/20;a.array[i*3]=base[i*3]-11+Math.sin(k*8-t*9)*2.5*k;}
   a.needsUpdate=true;
  }};
}
const SPOTS=[[0,2,52,60],[0,0,32,36],[-18,0,10,26],[18,0,10,26],[-9,60,16,36],[9,60,16,36]];
export function createRathShadows(scene){
 const shadows=createShadows(scene,SPOTS.length);
 return (x,z,yaw)=>{const s=Math.sin(yaw),c=Math.cos(yaw);SPOTS.forEach(([a,b,w,l],i)=>shadows.set(i,x+a*c+b*s,z-a*s+b*c,w,l,yaw));};
}
nextTheme();
