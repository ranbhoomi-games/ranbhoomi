(()=>{
const $=id=>document.getElementById(id), cv=$('game-canvas'), c=cv.getContext('2d');
const mini=$('minimap').getContext('2d'), W=RB.world, S=RB.SIZE, keys={};
const p={x:S/2,y:S/2,angle:-Math.PI/2,speed:0,gait:0,spin:0,hp:75,stamina:100,level:1,rath:0,theme:0,gear:2,name:''};
let pov=1, running=false, pointer=null, sprintTouch=false, last=0, w=0, h=0, trackT=0, tired=false;
function choose(box,items,key,label){
  items.forEach((it,i)=>{const b=document.createElement('button');label(b,it);b.title=it.name;
    b.onclick=()=>{p[key]=i;[...box.children].forEach(x=>x.classList.toggle('selected',x===b));};box.append(b);});
  box.firstChild.classList.add('selected');
}
choose($('rath-grid'),RB.RATHS,'rath',(b,r)=>b.innerHTML=`<b>${r.name}</b><br><small>${r.desc}</small>`);
choose($('theme-grid'),RB.THEMES,'theme',(b,t)=>{b.style.background=`linear-gradient(135deg,${t.body} 55%,${t.trim} 55%)`;b.setAttribute('aria-label',t.name);});
const say=m=>{const d=document.createElement('div');d.textContent=m;$('chat-log').append(d);$('chat-log').scrollTop=1e6;};
function cycle(){pov=(pov+1)%3;$('pov-btn').textContent=`View: ${RB.POVS[pov].name} (C)`;}
pov=0;cycle();
$('pov-btn').onclick=e=>{cycle();e.target.blur();};
$('enter-btn').onclick=e=>{
  p.name=$('player-name').value.trim()||'BABA YAGA';$('hud-name').textContent=p.name;
  $('lobby-overlay').hidden=true;$('battle-hud').hidden=false;running=true;e.target.blur();
  say('W/S drive, A/D turn, 1/2 gear, Space sprint. Hold and drag to steer.');
};
RB.weapons.init();RB.bots.init();
addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT')return;
  keys[e.code]=true;
  if(e.code==='Space')e.preventDefault();
  if(e.code==='KeyC')cycle();
  if(e.code==='Digit1')p.gear=1;
  if(e.code==='Digit2')p.gear=2;
  if(e.code==='KeyQ')RB.weapons.select((RB.weapons.active+1)%3);
});
addEventListener('keyup',e=>keys[e.code]=false);
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;pointer=null;sprintTouch=false;});
$('chat-input').addEventListener('keydown',e=>{
  if(e.key!=='Enter'||!e.target.value.trim())return;
  const v=e.target.value;say(v.startsWith('/')?RB.weapons.command(v):`${p.name}: ${v}`);e.target.value='';e.target.blur();
});
const point=e=>pointer={id:e.pointerId,x:e.clientX,y:e.clientY};
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);point(e);};
cv.onpointermove=e=>{if(pointer&&pointer.id===e.pointerId)point(e);};
cv.onpointerup=cv.onpointercancel=()=>pointer=null;
const sb=$('sprint-btn');sb.onpointerdown=()=>sprintTouch=true;sb.onpointerup=sb.onpointercancel=sb.onpointerleave=()=>sprintTouch=false;
function resize(){const d=Math.min(devicePixelRatio||1,1.5);w=innerWidth;h=innerHeight;cv.width=w*d;cv.height=h*d;c.setTransform(d,0,0,d,0,0);}
addEventListener('resize',resize);resize();

function update(dt){
  const R=RB.RATHS[p.rath];
  let throttle=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0);
  let steer=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
  if(pointer){
    const want=Math.atan2((pointer.y-h/2)/RB.POVS[pov].tilt,pointer.x-w/2);
    const diff=Math.atan2(Math.sin(want-p.angle),Math.cos(want-p.angle));
    steer=Math.max(-1,Math.min(1,diff*2));throttle=1;
  }
  const wants=keys.Space||sprintTouch;
  if(p.stamina<=0)tired=true;else if(p.stamina>25)tired=false;
  const sprint=wants&&!tired;
  const gear=sprint?3:p.gear;
  p.stamina=Math.max(0,Math.min(100,p.stamina+(sprint?-28:14)*dt));
  const target=(sprint?RB.GEARS[3].speed:throttle>0?RB.GEARS[p.gear].speed:throttle<0?-55:0)*R.speed;
  p.speed+=(target-p.speed)*Math.min(1,dt*(Math.abs(target)>Math.abs(p.speed)?1.8:3));
  // Turn only while rolling, wider arc at speed; motion always follows the heading
  const roll=Math.max(-1,Math.min(1,p.speed/70)), arc=1.9/(1+Math.abs(p.speed)/260);
  p.angle+=steer*arc*R.turn*roll*dt;
  p.x+=Math.cos(p.angle)*p.speed*dt;p.y+=Math.sin(p.angle)*p.speed*dt;
  const rad=R.wid*.7;
  for(const o of W.colliders){ // push out along the normal, so the Rath slides past
    for(const off of [0,55]){ // chariot body and horses
      const dx=p.x+Math.cos(p.angle)*off-o.x, dy=p.y+Math.sin(p.angle)*off-o.y, d=Math.hypot(dx,dy), min=o.r+rad;
      if(d<min&&d>0){p.x+=dx/d*(min-d);p.y+=dy/d*(min-d);p.speed*=1-dt*2;}
    }
  }
  p.x=Math.max(60,Math.min(S-60,p.x));p.y=Math.max(60,Math.min(S-60,p.y));
  p.gait+=Math.abs(p.speed)*dt*.07;p.spin+=p.speed*dt/15;
  const zone=W.zones.find(o=>Math.hypot(p.x-o.x,p.y-o.y)<o.r);
  p.stealth=zone?.type==='bush';
  if(zone?.type==='kund')p.hp=Math.min(100,p.hp+10*dt);
  trackT-=dt;
  if(trackT<0&&Math.abs(p.speed)>20){
    trackT=.04;const nx=-Math.sin(p.angle)*(R.wid/2+8), ny=Math.cos(p.angle)*(R.wid/2+8);
    W.tracks.push({x:p.x+nx,y:p.y+ny,life:4},{x:p.x-nx,y:p.y-ny,life:4});
    if(p.speed>130)W.dust.push({x:p.x+Math.cos(p.angle)*45+(Math.random()-.5)*40,y:p.y+Math.sin(p.angle)*45+(Math.random()-.5)*40,life:1});
  }
  [W.tracks,W.dust].forEach(a=>{a.forEach(k=>k.life-=dt);while(a.length&&a[0].life<=0)a.shift();});
  RB.weapons.update(dt);RB.bots.update(dt,p);
  $('hp-fill').style.width=p.hp+'%';$('stamina-fill').style.width=p.stamina+'%';
  $('gear').textContent=`Gear ${gear}: ${RB.GEARS[gear].name}`;
  $('zone').textContent=p.stealth?'| Hidden':zone?'| Healing':'';
}
function radar(){
  const k=70/900;mini.fillStyle='#140b07';mini.fillRect(0,0,140,140);
  mini.strokeStyle='#8a5a28';[23,46].forEach(r=>{mini.beginPath();mini.arc(70,70,r,0,7);mini.stroke();});
  const col={kund:'#35b6d8',tree:'#3f7a45',bush:'#6a9a4a',rock:'#8a776b'};
  const blip=(o,f,r)=>{mini.fillStyle=f;mini.beginPath();mini.arc(70+(o.x-p.x)*k,70+(o.y-p.y)*k,r,0,7);mini.fill();};
  W.props.forEach(o=>blip(o,col[o.type],Math.max(1.5,o.r*k)));
  RB.bots.list.forEach(b=>blip(b,'#f33',3));
  mini.save();mini.translate(70,70);mini.rotate(p.angle);mini.fillStyle='#ffd36b';
  mini.beginPath();mini.moveTo(8,0);mini.lineTo(-5,5);mini.lineTo(-5,-5);mini.fill();mini.restore();
}
function loop(now){
  const dt=Math.min(.05,(now-last)/1000||0);last=now;
  if(running)update(dt);
  W.draw(c,w,h,p,pov,now/1000);
  if(running)radar();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
})();
