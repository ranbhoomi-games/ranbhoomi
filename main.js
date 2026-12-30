import * as THREE from 'three';import{RATHS,THEMES,GEARS,LOKAS}from'./config.js';import{createGraphics}from'./graphicsEngine.js';import{createRathMesh}from'./rathModel.js';import{createRanbhoomiWorld,updateCameraPOV,height}from'./world.js';import{initWeapons}from'./weapons.js';import{initBots}from'./bots.js';import{initChat}from'./chat.js';
const $=s=>document.querySelector(s),gfx=createGraphics($('#game-canvas'));gfx.setLoka(LOKAS[0].glow);
const world=createRanbhoomiWorld(gfx.scene),mods=[initWeapons(),initBots(),initChat()];
let type=RATHS[0],rath,playing=false,pov=1,gear=0,speed=0,stamina=100,touch=null;const keys={};
const show=()=>{const old=rath;rath=createRathMesh(type,THEMES[$('#theme').value]);if(old){rath.position.copy(old.position);gfx.scene.remove(old)}gfx.scene.add(rath)};
THEMES.forEach((t,i)=>$('#theme').add(new Option(t.name,i)));$('#theme').value=Math.random()*THEMES.length|0;$('#theme').onchange=show;
RATHS.forEach((r,i)=>{const b=document.createElement('button');b.textContent=r.name;b.className=i?'':'on';b.onclick=()=>{document.querySelectorAll('.rath-grid button').forEach(x=>x.className='');b.className='on';type=r;show()};$('.rath-grid').append(b)});show();
const cycle=()=>pov=(pov+1)%3;$('#pov-btn').onclick=cycle;
$('#enter-btn').onclick=()=>{playing=true;$('#lobby-overlay').hidden=true;$('#battle-hud').hidden=false;$('#hud-name').textContent=$('#player-name').value||'BABA YAGA';document.activeElement.blur()};
addEventListener('keydown',e=>{if(!playing)return;keys[e.code]=true;if(e.code==='KeyC'&&!e.repeat)cycle();if(e.code==='Digit1')gear=0;if(e.code==='Digit2')gear=1;if(e.code==='Space')e.preventDefault()});
addEventListener('keyup',e=>keys[e.code]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false;touch=null});
const cv=$('#game-canvas');cv.onpointerdown=cv.onpointermove=e=>{if(e.buttons)touch=e.clientX/innerWidth*2-1};cv.onpointerup=cv.onpointercancel=()=>touch=null;
const map=$('#minimap').getContext('2d');
function radar(){const p=rath.position;map.clearRect(0,0,140,140);const dot=(x,z,c,s)=>{map.fillStyle=c;map.fillRect(70-(x-p.x)*.25,70-(z-p.z)*.25,s,s)};
world.colliders.forEach(c=>dot(c.x,c.z,'#887060',3));world.zones.forEach(z=>dot(z.x,z.z,z.type==='heal'?'#3cc':'#5a5',z.type==='heal'?7:2));
map.save();map.translate(70,70);map.rotate(-rath.rotation.y);map.fillStyle='#ffd45a';map.beginPath();map.moveTo(0,7);map.lineTo(-4,-4);map.lineTo(4,-4);map.fill();map.restore()}
const clock=new THREE.Clock();
gfx.renderer.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.05),p=rath.position;
if(playing){const fwd=keys.KeyW||keys.ArrowUp||touch!==null,back=keys.KeyS||keys.ArrowDown,sprint=(keys.Space||keys.ShiftLeft)&&stamina>1&&fwd,g=sprint?2:gear;
stamina=Math.max(0,Math.min(100,stamina+(sprint?-22:12)*dt));speed+=((fwd?GEARS[g].speed*type.speed:back?-8:0)-speed)*Math.min(1,dt*1.8);
let turn=(keys.KeyA||keys.ArrowLeft?1:0)-(keys.KeyD||keys.ArrowRight?1:0);if(touch!==null)turn=-touch;rath.rotation.y+=turn*dt*1.5*Math.max(-1,Math.min(1,speed/12));
p.x+=Math.sin(rath.rotation.y)*speed*dt;p.z+=Math.cos(rath.rotation.y)*speed*dt;
for(const c of world.colliders)for(const off of[0,7]){const x=p.x+Math.sin(rath.rotation.y)*off,z=p.z+Math.cos(rath.rotation.y)*off,dx=x-c.x,dz=z-c.z,d=Math.hypot(dx,dz),m=c.r+2.4;if(d<m&&d>0){p.x+=dx/d*(m-d);p.z+=dz/d*(m-d);speed*=.97}}
const l=Math.hypot(p.x,p.z);if(l>1820){p.x*=1820/l;p.z*=1820/l}
if(Math.abs(speed)>5&&Math.random()<Math.abs(speed)*dt*2)for(const s of[-2,2])world.dust.emit(p.x+Math.cos(rath.rotation.y)*s,p.y+.4,p.z-Math.sin(rath.rotation.y)*s,2);
$('#stamina-fill').style.width=stamina+'%';$('#gear').textContent=GEARS[g].name;radar()}
p.y=height(p.x,p.z);rath.updateAnimation(dt,speed);world.update(dt,p,gfx.renderer);mods.forEach(m=>m.update(dt));
gfx.sun.position.set(p.x+60,p.y+90,p.z+30);gfx.sun.target.position.copy(p);
updateCameraPOV(gfx.camera,rath,pov);gfx.renderer.render(gfx.scene,gfx.camera)});
