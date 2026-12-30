(()=>{const G=R.gfx;
let seed=7;const rnd=(a=0,b=1)=>a+(seed=(seed*16807)%2147483647)/2147483647*(b-a);
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
function ground(){const[c,g]=canvas(2000,2000);g.scale(.5,.5);g.fillStyle='#2b1c19';g.fillRect(0,0,4000,4000);
for(let i=0;i<9000;i++){const x=rnd(0,4000),y=rnd(0,4000),r=rnd(6,55);
G.ellipse(g,x+5,y+8,r,r*.7,'#0005');G.ellipse(g,x,y,r,r*.7,['#38251f','#241716','#432b21','#2f2220'][i%4]+'bb');G.ellipse(g,x-r*.2,y-r*.2,r*.5,r*.25,'#8a604515')}
const walk=(n,len,jit,fn)=>{for(let i=0;i<n;i++){let x=rnd(0,4000),y=rnd(0,4000),a=rnd(0,7);const pts=[[x,y]];for(let k=0;k<len;k++){a+=rnd(-jit,jit);x+=Math.cos(a)*55;y+=Math.sin(a)*55;pts.push([x,y])}fn(pts)}};
const line=(p,w,col)=>{g.beginPath();p.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.lineWidth=w;g.strokeStyle=col;g.lineCap=g.lineJoin='round';g.stroke()};
walk(8,60,.25,p=>{line(p,92,'#150d0c99');line(p,76,'#5b4a40');for(const[x,y]of p)for(let k=0;k<7;k++)G.ellipse(g,x+rnd(-32,32),y+rnd(-32,32),rnd(8,17),rnd(6,12),k%2?'#746157':'#4a3b33')});
walk(45,14,.7,p=>{line(p,26,'#0d0605');line(p,16,'#c2350b55');line(p,8,'#f4651a');line(p,2.5,'#ffd873')});
return c}
function sprite(w,h,fn){const[c,g]=canvas(w,h);fn(g);return c}
const lit=(g,x,y,r,a,b)=>{const q=g.createRadialGradient(x-r*.4,y-r*.4,1,x,y,r);q.addColorStop(0,a);q.addColorStop(1,b);G.ellipse(g,x,y,r,r*.85,q)};
const makeTree=i=>sprite(180,230,g=>{g.lineCap='round';const br=(x,y,a,l,w)=>{const nx=x+Math.cos(a)*l,ny=y+Math.sin(a)*l;g.strokeStyle='#3a241a';g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(nx,ny);g.stroke();if(w>4){br(nx,ny,a-rnd(.3,.8),l*.72,w*.62);br(nx,ny,a+rnd(.3,.8),l*.72,w*.62)}};br(90,222,-1.57,70,18);
const col=[['#7c6a2a','#1f2410'],['#a2451f','#35130c'],['#4f6b38','#101f16']][i%3];for(let k=0;k<34;k++)lit(g,rnd(35,145),rnd(30,115),rnd(14,28),...col)});
const makeBush=i=>sprite(200,150,g=>{for(let k=0;k<70;k++){const x=rnd(30,170),y=rnd(40,125);lit(g,x,y,rnd(12,26),i%2?'#5f8a3f':'#477a55','#10231a')}});
const makeRock=()=>sprite(150,130,g=>{const p=Array.from({length:9},(_,k)=>{const a=k*.698;return[75+Math.cos(a)*rnd(52,70),80+Math.sin(a)*rnd(36,48)]});G.poly(g,p,'#3b302f');const top=[rnd(55,95),rnd(25,48)];for(let k=0;k<9;k++)G.poly(g,[p[k],p[(k+1)%9],top],['#2c2222','#322726','#483b38','#655451','#78645c','#6a5651','#4d3f3c','#3a2e2d','#2f2524'][(k+1)%9]+'e6')});
R.createRanbhoomiWorld=()=>{seed=7;
const floor=ground(),img={tree:[0,1,2,3,4].map(makeTree),bush:[0,1,2].map(makeBush),rock:[0,1,2,3].map(makeRock)};
const colliders=[],zones=[],objects=[],embers=[];
const free=(rad)=>{for(let n=0;n<200;n++){const x=rnd(150,3850),y=rnd(150,3850);if(Math.hypot(x-2000,y-2000)>rad+230&&![...zones,...colliders].some(o=>Math.hypot(x-o.x,y-o.y)<o.r+rad+25))return{x,y}}return null};
const place=(kind,n,r,scale)=>{for(let i=0;i<n;i++){const k=scale(),p=free(r*k);if(!p)continue;const o={...p,r:r*k,k,kind,img:img[kind]&&img[kind][i%img[kind].length]};
if(kind=='kund')zones.push(o);else if(kind=='bush'){zones.push(o);objects.push(o)}else{colliders.push(o);objects.push(o)}}};
place('kund',13,120,()=>rnd(.85,1.25));place('rock',76,38,()=>rnd(.7,1.5));place('tree',65,26,()=>rnd(.8,1.3));place('bush',85,62,()=>rnd(.8,1.2));
for(let i=0;i<70;i++)embers.push([rnd(),rnd(),rnd(10,40)]);
return{colliders,zones,objects,
drawGround(g,t){const c=G.cam;g.fillStyle='#0e0707';g.fillRect(0,0,c.w,c.h);const[x,y]=G.p(0,0);g.drawImage(floor,x,y,4000*c.s,4000*c.s*c.t);
for(const z of zones)if(z.kind=='kund'){const[x,y]=G.p(z.x,z.y),rx=z.r*c.s,ry=rx*c.t;if(x+rx<0||x-rx>c.w||y+ry<0||y-ry>c.h)continue;
G.ellipse(g,x,y,rx*1.14,ry*1.14,'#8b7869');G.ellipse(g,x,y+4*c.s,rx*1.03,ry*1.03,'#251a18');
const q=g.createLinearGradient(x,y-ry,x,y+ry);q.addColorStop(0,'#0b3440');q.addColorStop(.6,'#1f7480');q.addColorStop(1,'#8a5066');G.ellipse(g,x,y,rx,ry,q);
g.strokeStyle='#bff6ef55';g.lineWidth=1.5;for(let i=0;i<3;i++){const k=(t*.25+i/3)%1;g.beginPath();g.ellipse(x,y,rx*k,ry*k,0,0,7);g.stroke()}}},
drawObject(g,o,player){const c=G.cam,[x,y]=G.p(o.x,o.y);if(x<-250||x>c.w+250||y<-150||y>c.h+350)return;
const w=o.r*c.s*(o.kind=='tree'?6:o.kind=='bush'?3:2.7),h=w*o.img.height/o.img.width*(.55+.5*c.z);
G.ellipse(g,x+o.r*.3*c.s,y,o.r*1.35*c.s,o.r*1.1*c.s*c.t,'#0006');
const behind=o.kind=='tree'&&player.y<o.y&&o.y-player.y<230&&Math.abs(player.x-o.x)<110;
g.globalAlpha=behind?.35:o.kind=='bush'&&Math.hypot(player.x-o.x,player.y-o.y)<o.r+20?.8:1;
g.drawImage(o.img,x-w/2,y-h*(o.kind=='tree'?.96:.66),w,h);g.globalAlpha=1},
drawEmbers(g,t){const c=G.cam;for(const[a,b,v]of embers)G.ellipse(g,(a*c.w+Math.sin(t+b*9)*20)%c.w,((b*c.h-t*v)%c.h+c.h)%c.h,1.5,1.5,'#ff9b3dbb')}}};
R.updateCameraPOV=(rath,mode,dt)=>G.follow(rath.x,rath.y,mode,dt);
})();
