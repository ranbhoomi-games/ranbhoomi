import * as THREE from 'three';import{aoPlane}from'./graphicsEngine.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
export function createRathMesh(type,theme){const root=new THREE.Group(),wheels=[],legs=[];
const std=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.6,...o});
const paint=new THREE.MeshPhysicalMaterial({color:theme.paint,metalness:.3,roughness:.35,clearcoat:.85,clearcoatRoughness:.15}),gold=std(theme.trim,{metalness:.85,roughness:.28}),hide=std(0x5a3a22),dark=std(0x140d0a),skin=std(0x9c6440);
const add=(g,m,x,y,z,p=root)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;p.add(o);return o};
const box=(a,b,c)=>new THREE.BoxGeometry(a,b,c),cyl=(a,b,h)=>new THREE.CylinderGeometry(a,b,h,12),cap=(r,l)=>new THREE.CapsuleGeometry(r,l,6,12),ball=r=>new THREE.SphereGeometry(r,16,12);
add(box(3.2,.3,3.6),paint,0,1.8,0);add(box(3.2,1.3,.2),paint,0,2.5,1.7);for(const s of[-1,1]){add(box(.2,1.1,3.4),paint,s*1.55,2.4,0);add(box(.3,.15,3.5),gold,s*1.55,3,0)}
add(box(.25,.25,5),gold,0,1.6,4);
for(const z of type.wheels===4?[-1.4,1.4]:[0])for(const s of[-1,1]){const w=new THREE.Group();w.position.set(s*2,1.3,z);root.add(w);wheels.push(w);
add(new THREE.TorusGeometry(1.2,.13,10,36),gold,0,0,0,w).rotation.y=Math.PI/2;add(cyl(.28,.28,.5),gold,0,0,0,w).rotation.z=Math.PI/2;
for(let i=0;i<6;i++)add(box(.09,2.3,.11),gold,0,0,0,w).rotation.x=i*Math.PI/6}
if(type.id==='garuda')for(const s of[-1,1])for(let i=0;i<4;i++)add(box(1.6-i*.3,.08,.5),gold,s*(2.4-i*.1),2.7+i*.3,-.6-i*.4).rotation.z=s*.35;
if(type.id==='nandi')for(const s of[-1,1])add(new THREE.ConeGeometry(.25,1.8,10),gold,s*1.1,2.8,2.4).rotation.x=1.2;
if(type.id==='surya')add(new THREE.TorusGeometry(1.5,.12,8,32),gold,0,3.2,-1.9);
const hs=type.horses===2?[-1.2,1.2]:[0];for(const x of hs){const h=new THREE.Group();h.position.set(x,0,6.8);root.add(h);
add(cap(.62,1.5),hide,0,2.3,0,h).rotation.x=Math.PI/2;add(ball(.74),hide,0,2.35,.75,h);add(ball(.68),hide,0,2.4,-.75,h);
add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0,2.5,.9),V(0,3.4,1.5),V(0,3.9,2)]),12,.33,10),hide,0,0,0,h);
add(cap(.27,.7),hide,0,3.75,2.35,h).rotation.x=2.1;for(const s of[-1,1])add(new THREE.ConeGeometry(.09,.35,6),hide,s*.18,4.25,2,h);
for(let i=0;i<9;i++)add(new THREE.ConeGeometry(.12,.8,5),dark,0,4.1-i*.17,1.75-i*.13,h).rotation.x=-2.2;
for(let i=0;i<5;i++)add(new THREE.ConeGeometry(.24-i*.03,.7,6),dark,0,2.6-i*.35,-1.4-i*.2,h).rotation.x=-2.6;
for(const[z,p]of[[.8,0],[-.8,Math.PI]])for(const s of[-1,1]){const hip=new THREE.Group();hip.position.set(s*.42,2.1,z);h.add(hip);add(cap(.19,.7),hide,0,-.5,0,hip);
const knee=new THREE.Group();knee.position.y=-1;hip.add(knee);add(cap(.11,.7),hide,0,-.45,0,knee);add(cyl(.14,.2,.22),dark,0,-.95,0,knee);legs.push({hip,knee,p:p+s*.5})}
const a=aoPlane(2.6,4.5);h.add(a);
for(const s of[-1,1])root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(s*.4,3.6,.7),V(x+s*.3,3.5,6),V(x+s*.2,3.6,9.1)]),new THREE.LineBasicMaterial({color:0x2a150a})))}
add(cyl(.5,.38,1.3),gold,0,3.5,.3);add(ball(.33),skin,0,4.5,.3);add(new THREE.ConeGeometry(.36,.6,12),gold,0,4.95,.3);
for(const s of[-1,1]){add(cap(.16,.8),dark,s*.25,2.45,.3);add(cap(.12,.8),skin,s*.62,3.75,.65).rotation.x=-1}
add(new THREE.TorusGeometry(1,.06,6,24,Math.PI),gold,.75,3.8,1.2).rotation.set(0,Math.PI/2,Math.PI/2);
for(const x of[-1.3,1.3])for(const z of[-1.3,1.1])add(cyl(.06,.06,3.6),gold,x,4.2,z);
add(new THREE.ConeGeometry(2.3,1.1,8),new THREE.MeshStandardMaterial({color:theme.paint,transparent:true,opacity:.38,depthWrite:false,side:THREE.DoubleSide}),0,6.5,-.1);
add(cyl(.07,.07,6),gold,0,5,-1.7);const fg=new THREE.PlaneGeometry(2.4,1.2,16,4);fg.translate(-1.2,0,0);add(fg,std(theme.trim,{side:THREE.DoubleSide}),0,7.5,-1.7).rotation.y=-Math.PI/2;
root.add(aoPlane(6,6));let phase=0,t=0;
root.updateAnimation=(dt,speed)=>{t+=dt;phase+=dt*Math.min(Math.abs(speed)*.45,17)*Math.sign(speed);wheels.forEach(w=>w.rotation.x+=speed*dt/1.3);
const a=Math.min(Math.abs(speed)/20,1);for(const l of legs){l.hip.rotation.x=Math.sin(phase+l.p)*.7*a;l.knee.rotation.x=Math.max(0,Math.cos(phase+l.p))*1.1*a}
const p=fg.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i);p.setZ(i,Math.sin(x*3+t*8)*x*.12)}p.needsUpdate=true};
return root}
