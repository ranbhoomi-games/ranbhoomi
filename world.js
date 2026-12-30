import * as THREE from 'three';import{noiseTex,aoPlane}from'./graphicsEngine.js';import{POVS}from'./config.js';
export const height=(x,z)=>Math.sin(x*.021)*Math.cos(z*.017)*2.5*Math.min(1,Math.hypot(x,z)/120);
export function createRanbhoomiWorld(scene){const colliders=[],zones=[],kunds=[];
const g=new THREE.PlaneGeometry(4000,4000,400,400);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i)));g.computeVertexNormals();
const ground=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x6b4433,map:noiseTex(90,70,255),bumpMap:noiseTex(120),bumpScale:4,roughnessMap:noiseTex(14,40,255)}));ground.receiveShadow=true;scene.add(ground);
const rock=new THREE.MeshStandardMaterial({color:0x44302b,displacementMap:noiseTex(2),displacementScale:.6,bumpMap:noiseTex(4),bumpScale:5,roughness:.9}),rg=new THREE.SphereGeometry(1,48,32);
let seed=7;const R=()=>(seed=seed*16807%2147483647)/2147483647,spot=()=>{let x,z;do{x=(R()-.5)*3600;z=(R()-.5)*3600}while(Math.hypot(x,z)<60);return[x,z]};
const put=(geo,m,x,y,z,sx,sy=sx,sz=sx)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,height(x,z)+y,z);o.scale.set(sx,sy,sz);scene.add(o);return o};
const shade=(x,z,s)=>{const a=aoPlane(s,s);a.position.set(x,height(x,z)+.2,z);scene.add(a)};
for(let i=0;i<260;i++){const[x,z]=spot(),s=3+R()*9;put(rg,rock,x,s*.3,z,s,s*.7,s);shade(x,z,s*3);colliders.push({x,z,r:s})}
for(let i=0;i<120;i++){const a=i/120*Math.PI*2;put(rg,rock,Math.cos(a)*1950,20,Math.sin(a)*1950,90,100+R()*160,90)}
const bark=new THREE.MeshStandardMaterial({color:0x2b1a12,roughness:1}),leaf=new THREE.MeshStandardMaterial({color:0x2f4023,roughness:.9}),tg=new THREE.CylinderGeometry(.5,1,1,8);
for(let i=0;i<220;i++){const[x,z]=spot();put(tg,bark,x,5,z,1.3,10,1.3);put(rg,leaf,x,12,z,5,4,5);shade(x,z,12);colliders.push({x,z,r:1.6})}
for(let i=0;i<160;i++){const[x,z]=spot();put(rg,leaf,x,1,z,5,2.5,5);zones.push({x,z,r:6,type:'stealth'})}
const target=new THREE.WebGLCubeRenderTarget(256),mirror=new THREE.CubeCamera(1,900,target),water=new THREE.MeshBasicMaterial({color:0x4fa8a4,envMap:target.texture});
const disc=new THREE.CircleGeometry(1,48);disc.rotateX(-Math.PI/2);
for(let i=0;i<14;i++){let[x,z]=spot();if(i===0){x=45;z=70}kunds.push(put(disc,water,x,1.2,z,18));put(new THREE.TorusGeometry(1,.06,8,48).rotateX(Math.PI/2),rock,x,1.2,z,18);zones.push({x,z,r:18,type:'heal'})}
const lava=new THREE.MeshBasicMaterial({color:0xff4a0a}),cracks=[];
for(let i=0;i<300;i++){const[x,z]=spot();put(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),lava,x,.3,z,.6,1,6+R()*14).rotation.y=R()*6;cracks.push({x,z})}
const makeP=(n,color,size,blend)=>{const pos=new Float32Array(n*3).fill(-999),v=Array.from({length:n},()=>({life:0,x:0,y:0,z:0}));const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
const pts=new THREE.Points(geo,new THREE.PointsMaterial({color,size,map:aoPlane(1,1).material.map,alphaMap:null,transparent:true,opacity:.6,depthWrite:false,blending:blend}));pts.material.map=null;pts.frustumCulled=false;scene.add(pts);let k=0;
return{emit(x,y,z,up){const i=k++%n;pos.set([x,y,z],i*3);v[i]={life:1.2,x:(Math.random()-.5)*3,y:up,z:(Math.random()-.5)*3}},step(dt){v.forEach((q,i)=>{if((q.life-=dt)<0){pos[i*3+1]=-999;return}pos[i*3]+=q.x*dt;pos[i*3+1]+=q.y*dt;pos[i*3+2]+=q.z*dt});geo.attributes.position.needsUpdate=true}}};
const dust=makeP(500,0xb08562,.9,THREE.NormalBlending),embers=makeP(400,0xff7a1a,.5,THREE.AdditiveBlending);
let frame=0;return{colliders,zones,dust,
update(dt,pos,renderer){for(const c of cracks)if(Math.abs(c.x-pos.x)<120&&Math.abs(c.z-pos.z)<120&&Math.random()<dt)embers.emit(c.x,height(c.x,c.z)+.5,c.z,4);dust.step(dt);embers.step(dt);
if(frame++%6===0){const near=kunds.reduce((a,b)=>a.position.distanceTo(pos)<b.position.distanceTo(pos)?a:b);if(near.position.distanceTo(pos)<250){kunds.forEach(k=>k.visible=false);mirror.position.copy(near.position).y+=3;mirror.update(renderer,scene);kunds.forEach(k=>k.visible=true)}}}}}
export function updateCameraPOV(camera,rath,mode){const v=POVS[mode],y=rath.rotation.y,fx=Math.sin(y),fz=Math.cos(y),c=rath.position,cx=c.x+fx*3,cz=c.z+fz*3;
camera.position.set(cx-fx*v.back,c.y+v.up,cz-fz*v.back);camera.up.set(mode===2?fx:0,mode===2?0:1,mode===2?fz:0);camera.lookAt(cx+fx*v.ahead,c.y+3,cz+fz*v.ahead)}
