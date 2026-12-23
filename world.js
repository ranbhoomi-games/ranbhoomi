(()=>{
const S=RB.SIZE; let seed=7;
const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const dot=(c,x,y,r,f,ry=r)=>{c.fillStyle=f;c.beginPath();c.ellipse(x,y,r,ry,0,0,7);c.fill();};
const W=RB.world={props:[],colliders:[],zones:[],tracks:[],dust:[]};
function add(type,n,min,max){
  for(let i=0;i<n;i++){
    let x,y,r,k=0;
    do{r=min+rnd()*(max-min);x=100+rnd()*(S-200);y=100+rnd()*(S-200);k++;}
    while(k<60&&(Math.hypot(x-S/2,y-S/2)<260||W.props.some(o=>Math.hypot(o.x-x,o.y-y)<o.r+r+30)));
    const o={type,x,y,r,dead:rnd()<.45};
    W.props.push(o);
    if(type==='tree')W.colliders.push({x,y,r:r*.35});
    else if(type==='rock')W.colliders.push(o);
    else W.zones.push(o);
  }
}
add('kund',14,70,110);add('tree',66,45,75);add('rock',76,18,44);add('bush',90,30,50);
const tile=document.createElement('canvas');tile.width=tile.height=512;
const g=tile.getContext('2d');g.fillStyle='#2a1a16';g.fillRect(0,0,512,512);
for(let i=0;i<2600;i++)dot(g,rnd()*512,rnd()*512,1+rnd()*5,['#3a251d','#1d110f','#46302422'][i%3]);
for(let i=0;i<9;i++){
  let x=60+rnd()*390,y=60+rnd()*390;g.beginPath();g.moveTo(x,y);
  for(let j=0;j<6;j++)g.lineTo(x+=rnd()*28-12,y+=rnd()*28-12);
  g.strokeStyle='#ff5a1f55';g.lineWidth=5;g.stroke();g.strokeStyle='#ffb04a';g.lineWidth=1;g.stroke();
}
let ground;
function prop(c,o,p,t){
  const {x,y,r}=o;
  if(o.type==='rock'){
    dot(c,x+6,y+8,r,'#0007');dot(c,x,y,r,'#4a3d39');dot(c,x-r*.2,y-r*.3,r*.65,'#6b5a52');dot(c,x-r*.3,y-r*.4,r*.25,'#8a776b');
  }else if(o.type==='bush'){
    c.globalAlpha=Math.hypot(p.x-x,p.y-y)<r?.55:1;
    for(let i=0;i<7;i++)dot(c,x+Math.cos(i*.9)*r*.55,y+Math.sin(i*.9)*r*.5-8,r*.5,i%2?'#24452a':'#35603a');
    c.globalAlpha=1;
  }else{
    const near=p.y<y&&Math.hypot(p.x-x,p.y-(y-r))<r+80;
    dot(c,x+14,y+10,r*.8,'#0006',r*.35);
    c.strokeStyle='#4b3022';c.lineCap='round';c.lineWidth=r*.3;c.beginPath();c.moveTo(x,y);c.lineTo(x,y-r*1.1);c.stroke();
    c.lineWidth=r*.09;
    for(let i=-2;i<3;i++){c.beginPath();c.moveTo(x,y-r*.8);c.quadraticCurveTo(x+i*r*.2,y-r*1.3,x+i*r*.45,y-r*(1.7-Math.abs(i)*.2));c.stroke();}
    if(!o.dead){
      c.globalAlpha=near?.35:.93;
      for(let i=0;i<6;i++)dot(c,x+Math.cos(i*1.05)*r*.55,y-r*1.4+Math.sin(i*1.05)*r*.35,r*.55,i%2?'#1f3b25':'#2f5233');
      c.strokeStyle='#6b4a32';c.lineWidth=2;
      for(let i=-2;i<3;i+=1){c.beginPath();c.moveTo(x+i*r*.32,y-r*1.2);c.lineTo(x+i*r*.36,y-r*.4);c.stroke();}
      c.globalAlpha=1;
    }
  }
}
W.draw=(c,w,h,p,pov,t)=>{
  const {zoom,tilt}=RB.POVS[pov], z=zoom*Math.min(1,Math.max(.65,w/900));
  c.fillStyle='#080403';c.fillRect(0,0,w,h);
  c.save();c.translate(w/2,h/2);c.scale(z,z*tilt);c.translate(-p.x,-p.y); // Rath is always dead centre
  ground=ground||c.createPattern(tile,'repeat');
  c.fillStyle=ground;c.fillRect(0,0,S,S);
  c.strokeStyle='#b0602a';c.lineWidth=24;c.strokeRect(0,0,S,S);
  const vx=w/2/z+160, vy=h/2/(z*tilt)+200, seen=o=>Math.abs(o.x-p.x)<vx&&Math.abs(o.y-p.y)<vy;
  W.zones.filter(o=>o.type==='kund'&&seen(o)).forEach(o=>{
    dot(c,o.x,o.y,o.r+10,'#8c7560');dot(c,o.x,o.y,o.r,'#135a73');
    c.strokeStyle='#8fe6f566';c.lineWidth=2;
    for(let i=0;i<3;i++){c.beginPath();c.arc(o.x,o.y,(t*18+i*o.r/3)%o.r,0,7);c.stroke();}
  });
  W.tracks.forEach(k=>dot(c,k.x,k.y,3,`rgba(0,0,0,${k.life/10})`));
  const list=W.props.filter(o=>o.type!=='kund'&&seen(o)).concat(RB.bots.list,p).sort((a,b)=>a.y-b.y);
  for(const o of list){
    if(o===p)RB.drawRath(c,p,t);else if(o.type)prop(c,o,p,t);else RB.bots.draw(c,o,t);
  }
  W.dust.forEach(d=>dot(c,d.x,d.y,14-d.life*8,`rgba(190,150,110,${d.life*.4})`));
  c.restore();
};
})();
