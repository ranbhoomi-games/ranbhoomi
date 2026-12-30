(()=>{const G=R.gfx,C=R.CFG,$=s=>document.querySelector(s),cv=$('#game-canvas'),g=cv.getContext('2d'),map=$('#minimap').getContext('2d');
const keys={},dust=[],game={running:false,name:'',player:{x:2000,y:2000,h:-.4,v:0,hp:100,st:100,hidden:false}};
G.views.push({name:'Yoddha Eye',s:2,t:.55,z:.85});
let theme,type=R.RATHS[0],mode=1,mesh,world,last=0,t=0,pointer=null,daud=false,frameDt=0;
R.RATHS.forEach((r,i)=>{const b=document.createElement('button');b.textContent=r.name;b.setAttribute('aria-pressed',!i);b.onclick=()=>{type=r;document.querySelectorAll('.rath-grid button').forEach(o=>o.setAttribute('aria-pressed',o==b))};$('.rath-grid').append(b)});
const nextPov=()=>{mode=(mode+1)%G.views.length;$('#pov-btn').textContent='Camera: '+G.views[mode].name};
$('#pov-btn').onclick=e=>{nextPov();e.target.blur()};
const typing=e=>e.target.tagName=='INPUT';
addEventListener('keydown',e=>{if(typing(e)||!game.running)return;keys[e.code]=true;if(e.code=='KeyC'&&!e.repeat)nextPov();if(e.code=='Space'||e.code.startsWith('Arrow'))e.preventDefault()});
addEventListener('keyup',e=>keys[e.code]=false);
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;pointer=null;daud=false});
cv.onpointerdown=cv.onpointermove=e=>{if(e.type=='pointerdown'){cv.setPointerCapture(e.pointerId);pointer={}}if(pointer&&mode==3){steer=Math.max(-1,Math.min(1,(pointer.x-G.cam.w/2)/(G.cam.w*.25)));gas=1}else if(pointer){pointer.x=e.clientX;pointer.y=e.clientY}};
cv.onpointerup=cv.onpointercancel=()=>pointer=null;
const d=$('#daud-btn');d.onpointerdown=()=>daud=true;d.onpointerup=d.onpointercancel=d.onpointerleave=()=>daud=false;
addEventListener('resize',()=>G.resize(cv));
$('#enter-btn').onclick=()=>{theme=R.THEMES[Math.random()*R.THEMES.length|0];game.name=$('#name').value.trim()||'BABA YAGA';
$('#who').textContent=game.name+', '+theme[0];mesh=R.createRathMesh(type,theme);world=R.createRanbhoomiWorld();game.world=world;
$('#lobby-overlay').hidden=true;$('#battle-hud').hidden=false;document.activeElement.blur();G.resize(cv);G.cam.s=G.views[1].s;game.running=true;
R.weapons.init(game);R.bots.init(game);R.chat.init(game);requestAnimationFrame(loop)};
function update(dt){const p=game.player;
let gas=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0),steer=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
if(pointer){const dx=pointer.x-G.cam.w/2,dy=(pointer.y-G.cam.h/2)/G.cam.t;if(Math.hypot(dx,dy)>30){const diff=Math.atan2(Math.sin(Math.atan2(dy,dx)-p.h),Math.cos(Math.atan2(dy,dx)-p.h));steer=Math.max(-1,Math.min(1,diff*2));gas=1}}
const sprint=(keys.Space||daud)&&p.st>1&&p.v>30;
p.st=Math.max(0,Math.min(100,p.st+(sprint?-C.staminaUse:C.staminaGain)*dt));
const target=gas>0?(sprint?C.daud:C.chaal)*type.speed:gas<0?-60:0;
p.v+=(target-p.v)*Math.min(1,dt*(gas?1.6:2.4));
/* turning needs motion: no crab-walk */
p.h+=steer*C.turn*Math.max(-1,Math.min(1,p.v/110))*(sprint?.7:1)*dt;
p.x+=Math.cos(p.h)*p.v*dt;p.y+=Math.sin(p.h)*p.v*dt;
/* two hit circles (car and horses); push out along the normal = sliding */
for(const f of[0,85]){const px=p.x+Math.cos(p.h)*f*type.size,py=p.y+Math.sin(p.h)*f*type.size;
for(const o of world.colliders){const dx=px-o.x,dy=py-o.y,dist=Math.hypot(dx,dy),min=o.r+30;if(dist<min&&dist>0){p.x+=dx/dist*(min-dist);p.y+=dy/dist*(min-dist);p.v*=1-dt*2}}}
p.x=Math.max(60,Math.min(3940,p.x));p.y=Math.max(60,Math.min(3940,p.y));
const inside=k=>world.zones.some(z=>z.kind==k&&Math.hypot(p.x-z.x,p.y-z.y)<z.r);
p.hidden=inside('bush');const healing=inside('kund');if(healing)p.hp=Math.min(100,p.hp+C.heal*dt);
mesh.updateAnimation(dt,p.v,steer);
if(sprint)dust.push({x:p.x+Math.cos(p.h)*70+(Math.random()-.5)*40,y:p.y+Math.sin(p.h)*70+(Math.random()-.5)*40,a:1});
for(const q of dust)q.a-=dt*1.4;while(dust.length&&dust[0].a<=0)dust.shift();
R.weapons.update(dt,game);R.bots.update(dt,game);
$('#hp-fill').style.width=p.hp+'%';$('#stamina-fill').style.width=p.st+'%';$('#gear').textContent=sprint?'Gear 2: DAUD':'Gear 1: CHAAL';
$('#status').textContent=p.hidden?'Hidden in bush':healing?'Kund is healing you':''}
function draw(){const p=game.player,c=G.cam;if(mode==3)world.drawEye(g,p,t,frameDt,{main:theme[1],trim:theme[2],horses:type.horses});else{world.drawGround(g,t);
for(const z of world.zones)if(z.kind=='kund'&&Math.hypot(p.x-z.x,p.y-z.y)<z.r+140){g.save();const[x,y]=G.p(z.x,z.y);g.beginPath();g.ellipse(x,y,z.r*c.s,z.r*c.s*c.t,0,0,7);g.clip();g.globalAlpha=.3;mesh.draw(g,p.x,p.y,p.h,true);g.restore()}
for(const q of dust){const[x,y]=G.p(q.x,q.y,8);G.ellipse(g,x,y,(26-q.a*18)*c.s,(18-q.a*12)*c.s,`rgba(176,140,108,${q.a*.4})`)}
/* depth sort; a bush holding the Rath draws over it */
const list=world.objects.map(o=>({y:o.kind=='bush'&&Math.hypot(p.x-o.x,p.y-o.y)<o.r?1e5:o.y,draw:()=>world.drawObject(g,o,p)}));
list.push({y:p.y,draw:()=>mesh.draw(g,p.x,p.y,p.h)},...R.weapons.drawables(g,game),...R.bots.drawables(g,game));
list.sort((a,b)=>a.y-b.y).forEach(o=>o.draw());world.drawEmbers(g,t);}
const v=g.createRadialGradient(c.w/2,c.h/2,c.h*.3,c.w/2,c.h/2,Math.max(c.w,c.h)*.7);v.addColorStop(0,'#0000');v.addColorStop(1,'#1a0300aa');g.fillStyle=v;g.fillRect(0,0,c.w,c.h);
map.fillStyle='#160d0b';map.fillRect(0,0,140,140);const k=70/1100,dot=(x,y,r,col)=>G.ellipse(map,70+(x-p.x)*k,70+(y-p.y)*k,r,r,col);
map.strokeStyle='#e8bd62';map.strokeRect(70-p.x*k,70-p.y*k,4000*k,4000*k);
for(const z of world.zones)dot(z.x,z.y,Math.max(2,z.r*k),z.kind=='kund'?'#37b7c4':'#4d8a45');
for(const o of world.colliders)dot(o.x,o.y,2,'#9a8780');
dot(p.x,p.y,4,'#ffd76a');dot(p.x+Math.cos(p.h)*110,p.y+Math.sin(p.h)*110,2,'#fff')}
function loop(now){const dt=Math.min(.04,(now-last)/1000||0);last=now;t+=dt;frameDt=dt;update(dt);R.updateCameraPOV(game.player,mode,dt);draw();requestAnimationFrame(loop)}
})();
