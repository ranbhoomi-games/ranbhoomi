(()=>{const G=R.gfx,TAU=6.2832;
let seed=1;const rnd=(a=0,b=1)=>a+(seed=(seed*16807)%2147483647)/2147483647*(b-a),pick=a=>a[rnd(0,a.length)|0];
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
const hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)};
/* Perlin gradient noise and octaves */
const grad=(i,j,x,y)=>{const a=hash(i,j)*TAU;return Math.cos(a)*(x-i)+Math.sin(a)*(y-j)};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=t=>t*t*t*(t*(t*6-15)+10),u=f(x-i),v=f(y-j),a=grad(i,j,x,y),b=grad(i+1,j,x,y),c=grad(i,j+1,x,y),d=grad(i+1,j+1,x,y);return .5+(a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v)*.75};
const fbm=(x,y,n)=>{let s=0,a=.5;for(let k=0;k<n;k++){s+=a*noise(x,y);x*=2.03;y*=2.03;a*=.5}return s/(1-a*2)};
const stroke=(g,p,w,col)=>{g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.lineWidth=w;g.strokeStyle=col;g.lineCap=g.lineJoin='round';g.stroke()};
const wander=(x,y,a,n,step,jit)=>{const p=[[x,y]];for(let i=0;i<n;i++){a+=rnd(-jit,jit);x+=Math.cos(a)*step;y+=Math.sin(a)*step;p.push([x,y])}return p};
/* Poisson-disc by dart throwing */
const poisson=(min,tries,lo,hi,ok=()=>true)=>{const out=[];for(let i=0;i<tries;i++){const x=rnd(lo,hi),y=rnd(lo,hi);if(ok(x,y)&&out.every(o=>Math.hypot(o.x-x,o.y-y)>=min))out.push({x,y})}return out};
function shore(g,z,k){const n=z.lobes.length,p=z.lobes.map((m,i)=>[z.x+Math.cos(i/n*TAU)*z.r*m*k,z.y+Math.sin(i/n*TAU)*z.r*m*k]);g.beginPath();g.moveTo(...p[0]);
for(let i=0;i<n;i++){const a=p[(i+n-1)%n],b=p[i],c=p[(i+1)%n],d=p[(i+2)%n];g.bezierCurveTo(b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6,c[0],c[1])}g.closePath()}
function ground(ponds,fissures,damp){const N=1000,[small,s]=canvas(N,N),im=s.createImageData(N,N),hgt=new Float32Array(N*N);
for(let y=0;y<N;y++)for(let x=0;x<N;x++)hgt[y*N+x]=fbm(x/70,y/70,4)*22+noise(x/7,y/7)*2.5+Math.max(0,noise(x/130+9,y/130)-.55)*50;
for(let y=0;y<N;y++)for(let x=0;x<N;x++){const k=y*N+x,i=k*4,e=hgt[k],light=Math.max(.5,Math.min(1.6,1+((e-hgt[k+1<N*N?k+1:k])+(e-hgt[k+N<N*N?k+N:k]))*.22)),grass=Math.min(1,Math.max(0,fbm(x/110+31,y/110,3)-.52)*5),tone=fbm(x/45,y/45+17,3),grain=hash(x,y)*16-8;
let r=62+tone*52,g=42+tone*36,b=30+tone*22;r+=(82-r)*grass;g+=(86-g)*grass;b+=(36-b)*grass;
im.data[i]=(r+grain)*light;im.data[i+1]=(g+grain)*light;im.data[i+2]=(b+grain)*light;im.data[i+3]=255}
s.putImageData(im,0,0);
const[c,g]=canvas(2000,2000);g.drawImage(small,0,0,2000,2000);g.scale(.5,.5);
const carve=(p,w)=>{stroke(g,p.map(q=>[q[0]+w*.5,q[1]+w*.6]),w,'#e0b98a40');stroke(g,p,w,'#120906b0')};
for(let i=0;i<520;i++){const x=rnd(0,4000),y=rnd(0,4000);if(noise(x/500,y/500)<.5)continue;const p=wander(x,y,rnd(0,TAU),6,rnd(8,18),.9);carve(p,rnd(1.5,3));carve(wander(...p[3],rnd(0,TAU),3,10,.8),1.5)}
for(let i=0;i<10;i++){const p=wander(rnd(0,4000),rnd(0,4000),rnd(0,TAU),rnd(25,60)|0,55,.22);for(const o of[-17,17])carve(p.map(q=>[q[0]+o*.5,q[1]+o]),7)}
for(const p of fissures){stroke(g,p,30,'#d2480f22');stroke(g,p,16,'#160906');stroke(g,p,7,'#d2480f99');stroke(g,p,2.5,'#ffc062')}
for(let i=0;i<6500;i++){const x=rnd(0,4000),y=rnd(0,4000),r=rnd(1.5,7);G.ellipse(g,x+r*.6,y+r*.6,r,r*.65,'#0007');G.ellipse(g,x,y,r,r*.7,pick(['#8a7464','#5d4c42','#73604f','#4a3a34']));G.ellipse(g,x-r*.3,y-r*.25,r*.45,r*.28,'#e3c9a066')}
for(const d of damp)G.ellipse(g,d.x,d.y,d.r,d.r*.6,'#140b0a44');
for(const z of ponds){for(let k=1.55;k>1;k-=.07){shore(g,z,k);g.fillStyle='rgba(28,16,9,.17)';g.fill()}
const q=g.createRadialGradient(z.x,z.y,0,z.x,z.y,z.r*1.25);q.addColorStop(0,'#072730');q.addColorStop(.65,'#14565f');q.addColorStop(1,'#5b7c63');shore(g,z,1);g.fillStyle=q;g.fill();g.lineWidth=4;g.strokeStyle='#c4d8b455';g.stroke();
for(let i=0;i<46;i++){const a=rnd(0,TAU),d=z.r*rnd(1.1,1.5),x=z.x+Math.cos(a)*d,y=z.y+Math.sin(a)*d,r=rnd(4,15);G.ellipse(g,x+4,y+6,r,r*.65,'#0007');G.ellipse(g,x,y,r,r*.72,pick(['#665c52','#564a42','#776a59']));G.ellipse(g,x-r*.2,y-r*.3,r*.65,r*.35,pick(['#5f7a35','#8a9a58','#a8988088']))}}
return c}
const leaf=(g,x,y,l,a,col)=>{g.beginPath();g.ellipse(x,y,l,l*.45,a,0,TAU);g.fillStyle=col;g.fill()};
function makeTree(){const[trunk,g]=canvas(260,300),[top,c]=canvas(260,300),lean=rnd(-22,22),w=rnd(16,27),bark=pick(['#3b2619','#4a3322','#33251f']),mx=130+lean;
for(let i=rnd(4,7)|0;i--;){const x=130+rnd(-85,85);g.beginPath();g.moveTo(130,258);g.quadraticCurveTo((x+130)/2,rnd(262,280),x,rnd(284,298));g.lineWidth=rnd(4,10);g.lineCap='round';g.strokeStyle=bark;g.stroke()}
G.poly(g,[[130-w*1.3,286],[130-w*.6,235],[mx-w*.5,130],[mx+w*.4,130],[130+w*.7,232],[130+w*1.4,286]],bark);
for(let k=0;k<30;k++){const y=rnd(140,270),x=130+lean*(270-y)/140+rnd(-w*.6,w*.6);stroke(g,wander(x,y,1.57,4,rnd(4,9),.6),rnd(.8,2.4),k%3?'#160c07':'#8d6a48')}
const tips=Array.from({length:rnd(4,8)|0},()=>[mx+rnd(-80,80),rnd(55,135)]);
for(const[x,y]of tips){g.beginPath();g.moveTo(mx,rnd(140,190));g.quadraticCurveTo(mx+rnd(-20,20),y+rnd(0,30),x,y);g.lineWidth=rnd(4,10);g.strokeStyle=bark;g.stroke()}
const hue=pick([75,88,105,36,20]),sat=rnd(32,52);
[[15,150],[25,100],[38,70]].forEach(([li,n],l)=>{for(const[x,y]of tips)for(let k=0;k<n;k++){const a=rnd(0,TAU),d=Math.sqrt(rnd())*(48-l*7);leaf(c,x+Math.cos(a)*d-l*7,y+Math.sin(a)*d*.66-l*8,rnd(3.5,8),rnd(0,TAU),`hsl(${hue+rnd(-10,10)},${sat}%,${li+rnd(-5,6)}%)`)}});
/* sunlight through outer leaves */
for(const[x,y]of tips)for(let k=0;k<22;k++){const a=rnd(2.8,5.2),d=rnd(28,46);leaf(c,x+Math.cos(a)*d,y+Math.sin(a)*d*.66,rnd(3,6),rnd(0,TAU),`hsla(${hue-18},85%,${rnd(52,68)}%,.6)`)}
return{img:trunk,top}}
function makeBush(){const[cv,g]=canvas(200,140),hue=rnd(65,135),lobes=Array.from({length:rnd(3,7)|0},()=>[100+rnd(-55,55),88+rnd(-24,18),rnd(20,38)]);
[14,25,39].forEach((li,l)=>{for(const[x,y,r]of lobes)for(let k=0;k<85-l*22;k++){const a=rnd(0,TAU),d=Math.sqrt(rnd())*(r-l*5);leaf(g,x+Math.cos(a)*d-l*4,y+Math.sin(a)*d*.75-l*7,rnd(3.5,9),rnd(0,TAU),`hsl(${hue+rnd(-12,12)},${rnd(30,48)}%,${li+rnd(-4,7)}%)`)}});return{img:cv}}
function makeRock(){const[cv,g]=canvas(170,140),n=rnd(7,13)|0,hue=rnd(12,34),sat=rnd(8,22),tall=rnd(28,70),skew=rnd(-18,18);
const base=Array.from({length:n},(_,k)=>{const a=(k+rnd(-.25,.25))/n*TAU;return[85+Math.cos(a)*rnd(48,76),98+Math.sin(a)*rnd(18,32)]}),top=base.map(([x,y])=>[85+skew+(x-85)*rnd(.3,.72),y-tall*rnd(.6,1.15)]),col=l=>`hsl(${hue},${sat}%,${l}%)`;
for(let k=0;k<n;k++){const j=(k+1)%n,a=(k+.5)/n*TAU;G.poly(g,[base[k],base[j],top[j],top[k]],col(28-Math.cos(a)*16-Math.sin(a)*5+rnd(-3,3)))}
G.poly(g,top,col(rnd(40,52)));
for(let k=0;k<n;k++){stroke(g,[top[k],top[(k+1)%n]],1.6,col(68));if(rnd()<.55)stroke(g,[top[k],[(top[k][0]+base[k][0])/2+rnd(-9,9),(top[k][1]+base[k][1])/2+rnd(-6,6)],base[k]],rnd(1,3),col(9))}
for(let k=0;k<220;k++)G.ellipse(g,85+skew+rnd(-35,35),98-tall+rnd(-12,14),rnd(.5,2),1,col(rnd(18,70)));return{img:cv}}
const WIDE={tree:9,bush:3,rock:2.8},MAKE={tree:makeTree,bush:makeBush,rock:makeRock};
R.createRanbhoomiWorld=()=>{seed=1+(Math.random()*1e6|0);
const colliders=[],zones=[],objects=[],ponds=[];
for(const p of poisson(850,500,350,3650,(x,y)=>Math.hypot(x-2000,y-2000)>480).slice(0,9)){const z={...p,kind:'kund',r:rnd(85,135),lobes:Array.from({length:rnd(8,12)|0},()=>rnd(1,1.35))};ponds.push(z);zones.push(z)}
const clear=(x,y,r)=>Math.hypot(x-2000,y-2000)>280&&ponds.every(z=>Math.hypot(x-z.x,y-z.y)>z.r*1.5+r);
/* cluster seeds stay far apart for wide lanes; noise picks ridge, grove or open plain */
const seeds=[...poisson(580,2500,160,3840),...ponds.map(z=>{const a=rnd(0,TAU);return{x:z.x+Math.cos(a)*(z.r+140),y:z.y+Math.sin(a)*(z.r+140),river:true}})];
const placed=[];for(const q of seeds){if(!q.river&&placed.some(o=>Math.hypot(o.x-q.x,o.y-q.y)<520))continue;placed.push(q);
const v=noise(q.x/900+5,q.y/900),ridge=!q.river&&v>.56,count=q.river?rnd(4,7):v<.36?rnd(1,3):rnd(4,9),dir=rnd(0,TAU);
for(let m=0;m<count;m++)for(let tries=0;tries<8;tries++){const a=rnd(0,TAU),d=Math.sqrt(rnd())*135,along=ridge?rnd(-140,140):0,x=q.x+(ridge?Math.cos(dir)*along+rnd(-30,30):Math.cos(a)*d),y=q.y+(ridge?Math.sin(dir)*along+rnd(-30,30):Math.sin(a)*d),u=rnd();
const kind=ridge?(u<.8?'rock':'bush'):q.river?(u<.45?'tree':'bush'):(u<.45?'tree':u<.75?'bush':'rock'),r=kind=='tree'?rnd(17,28):kind=='rock'?rnd(22,52):rnd(38,66);
if(x<80||y<80||x>3920||y>3920||!clear(x,y,r)||objects.some(o=>Math.hypot(o.x-x,o.y-y)<(o.r+r)*.8))continue;
const o={kind,x,y,r,p:rnd(0,TAU),flip:rnd()<.5,...MAKE[kind]()};objects.push(o);(kind=='bush'?zones:colliders).push(o);break}}
const fissures=Array.from({length:11},()=>wander(rnd(200,3800),rnd(200,3800),rnd(0,TAU),10,42,.8));
const damp=ponds.flatMap(z=>Array.from({length:14},()=>{const a=rnd(0,TAU),d=z.r*rnd(1.45,2.3);return{x:z.x+Math.cos(a)*d,y:z.y+Math.sin(a)*d,r:rnd(10,32)}}));
const floor=ground(ponds,fissures,damp),tex=floor.getContext('2d').getImageData(0,0,2000,2000).data;
const tufts=poisson(48,3200,30,3970,(x,y)=>fbm(x/440+31,y/440,3)>.47&&ponds.every(z=>Math.hypot(x-z.x,y-z.y)>z.r*1.25)).map(q=>({...q,h:rnd(9,28),p:rnd(0,TAU),n:rnd(4,9)|0,c:`hsl(${rnd(38,92)},${rnd(30,55)}%,${rnd(24,45)}%)`,dew:rnd()<.2}));
for(const z of ponds)for(let i=0;i<22;i++){const a=rnd(0,TAU),d=z.r*rnd(1.05,1.4);tufts.push({x:z.x+Math.cos(a)*d,y:z.y+Math.sin(a)*d,h:rnd(28,52),p:rnd(0,TAU),n:rnd(3,6)|0,c:`hsl(${rnd(60,100)},35%,${rnd(30,45)}%)`})}
const[caustic,cg]=canvas(128,128),ci=cg.createImageData(128,128),cells=Array.from({length:16},()=>[rnd(0,128),rnd(0,128)]);
for(let y=0;y<128;y++)for(let x=0;x<128;x++){let a=999,b=999;for(const[px,py]of cells){const dx=Math.min(Math.abs(x-px),128-Math.abs(x-px)),dy=Math.min(Math.abs(y-py),128-Math.abs(y-py)),d=Math.hypot(dx,dy);if(d<a){b=a;a=d}else if(d<b)b=d}
const i=(y*128+x)*4;ci.data[i]=170;ci.data[i+1]=255;ci.data[i+2]=225;ci.data[i+3]=Math.max(0,1-(b-a)/6)*150}
cg.putImageData(ci,0,0);
const tuft=(g,x,y,k,u,t)=>{const sway=(Math.sin(t*1.8+u.p+u.x*.008)+Math.sin(t*3.7+u.y*.02)*.4)*u.h*.22;g.lineWidth=Math.max(1,1.7*k);g.strokeStyle=u.c;g.beginPath();
for(let b=0;b<u.n;b++){const o=b-u.n/2;g.moveTo(x+o*2.5*k,y);g.quadraticCurveTo(x+o*3*k,y-u.h*k*.6,x+(o*6+sway)*k,y-u.h*k*(1-Math.abs(o)*.1))}g.stroke();
if(u.dew&&Math.sin(t*2+u.p*7)>.8)G.ellipse(g,x+sway*k*.6,y-u.h*k*.75,1.6,1.6,'#fff6dc')};
const sprite=(g,o,x,y,w,t)=>{const h=w*o.img.height/o.img.width,sway=Math.sin(t*1.3+o.p)+Math.sin(t*2.9+o.p*2)*.35;g.save();g.translate(x,y);if(o.flip)g.scale(-1,1);
if(o.kind=='bush')g.transform(1,0,sway*.025,1,0,0);g.drawImage(o.img,-w/2,-h*(o.kind=='tree'?.95:.83),w,h);
if(o.top){g.rotate(sway*.018);g.drawImage(o.top,-w/2,-h*.95,w,h)}g.restore()};
const parts=[],me={x:2000,y:2000,h:0,v:0};let wet=false,clock=0;
const spawn=(o)=>{if(parts.length<320)parts.push({z:0,vx:0,vy:0,vz:0,age:0,...o})};
const rand=(a,b)=>a+Math.random()*(b-a);
function step(p,dt){Object.assign(me,p);clock+=dt;wet=ponds.some(z=>Math.hypot(p.x-z.x,p.y-z.y)<z.r);
const speed=Math.abs(p.v),cs=Math.cos(p.h),sn=Math.sin(p.h);
if(speed>70&&Math.random()<speed*dt*.14)for(const side of[-31,31]){const x=p.x-cs*14-sn*side,y=p.y-sn*14+cs*side;
if(wet)for(let i=0;i<3;i++)spawn({k:'drop',x,y,z:4,vx:rand(-60,60),vy:rand(-60,60),vz:rand(60,170),life:.7});
else spawn({k:'dust',x,y,z:6,vx:-cs*30+rand(-15,15),vy:-sn*30+rand(-15,15),vz:rand(4,20),life:.5+speed/500,s:5+speed/30})}
if(Math.random()<dt*14){const q=pick2(pick2(fissures));spawn({k:'ember',x:q[0],y:q[1],vx:rand(-12,12),vz:rand(30,80),life:rand(1.5,3.5)})}
if(Math.random()<dt*9)spawn({k:'mote',x:p.x+rand(-600,600),y:p.y+rand(-450,450),z:rand(10,130),vx:rand(5,30),vy:rand(-8,8),life:rand(3,6)});
for(let i=parts.length;i--;){const q=parts[i];q.age+=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;if(q.k=='drop')q.vz-=420*dt;if(q.age>q.life||q.z<-2)parts.splice(i,1)}}
const pick2=a=>a[Math.random()*a.length|0];
const particle=(g,q,x,y,k)=>{const a=Math.min(1,(q.life-q.age)*2,q.age*4);
if(q.k=='dust')G.ellipse(g,x,y,q.s*(1+q.age*2.5)*k,q.s*(.7+q.age*1.5)*k,`rgba(188,150,112,${a*.22})`);
else G.ellipse(g,x,y,(q.k=='drop'?2.6:q.k=='ember'?2.2:1.4)*k,(q.k=='drop'?3.4:q.k=='ember'?2.2:1.4)*k,q.k=='drop'?`rgba(200,240,245,${a*.85})`:q.k=='ember'?`rgba(255,${150+q.z%80|0},50,${a})`:`rgba(255,226,160,${a*.6})`)};
const layer=(g,under)=>{const c=G.cam;for(const q of parts)if((q.k=='dust')==under){const[x,y]=G.p(q.x,q.y,q.z);if(x>-60&&x<c.w+60&&y>-60&&y<c.h+60)particle(g,q,x,y,c.s)}};
let buf,bg,pix,lastH=null,lean=0,gait=0,pattern;
R.updateCameraPOV=(rath,mode,dt)=>{step(rath,dt);G.follow(rath.x,rath.y,mode,dt)};
return{colliders,zones,objects,
drawGround(g,t){const c=G.cam;g.fillStyle='#0e0707';g.fillRect(0,0,c.w,c.h);const[x,y]=G.p(0,0);g.drawImage(floor,x,y,4000*c.s,4000*c.s*c.t);
pattern=pattern||g.createPattern(caustic,'repeat');
for(const z of ponds){const[x,y]=G.p(z.x,z.y),reach=z.r*1.6*c.s;if(x<-reach||x>c.w+reach||y<-reach||y>c.h+reach)continue;
g.save();g.translate(x,y);g.scale(c.s,c.s*c.t);g.translate(-z.x,-z.y);shore(g,z,1);g.clip();g.globalCompositeOperation='lighter';
for(const[vx,vy,al]of[[11,7,.2],[-8,12,.14]]){g.save();g.globalAlpha=al;g.translate(t*vx%128,t*vy%128);g.fillStyle=pattern;g.fillRect(z.x-z.r*1.6-128,z.y-z.r*1.6-128,z.r*3.2+256,z.r*3.2+256);g.restore()}
g.globalCompositeOperation='source-over';
/* inverted reflections of nearby trees */
for(const o of objects)if(o.kind=='tree'&&Math.hypot(o.x-z.x,o.y-z.y)<z.r+220){g.save();g.globalAlpha=.3;g.translate(o.x+Math.sin(t*2+o.p)*3,o.y);g.scale(1,-1/c.t*.7);const w=o.r*9;g.drawImage(o.top,-w/2,-w*1.096,w,w*1.154);g.drawImage(o.img,-w/2,-w*1.096,w,w*1.154);g.restore()}
for(let i=0;i<22;i++){const a=hash(i,z.x)*TAU,d=Math.sqrt(hash(z.y,i))*z.r*.85,w=Math.max(0,Math.sin(t*1.7+i*2.4)),px=z.x+Math.cos(a)*d+Math.sin(t+i)*7,py=z.y+Math.sin(a)*d;stroke(g,[[px-12*w,py],[px,py-2*w],[px+12*w,py]],1.6,`rgba(255,238,205,${w*.7})`)}
g.restore()}
for(const d of damp){const w=Math.sin(t*1.3+d.x);if(w<.3)continue;const[x,y]=G.p(d.x-d.r*.3,d.y-d.r*.15);G.ellipse(g,x,y,d.r*.3*c.s,d.r*.07*c.s,`rgba(255,225,170,${(w-.3)*.45})`)}
for(const u of tufts){const[x,y]=G.p(u.x,u.y);if(x>-40&&x<c.w+40&&y>-10&&y<c.h+60){G.ellipse(g,x,y,u.n*2*c.s,3*c.s,'#0004');tuft(g,x,y,c.s,u,t)}}
/* contact shadows under wheels and hooves */
const cs=Math.cos(me.h),sn=Math.sin(me.h);for(const[f,r]of[[-8,-31],[-8,31],[62,-25],[62,-11],[62,11],[62,25],[98,-20],[98,20]]){const[x,y]=G.p(me.x+f*cs-r*sn,me.y+f*sn+r*cs);G.ao(g,x,y,11*c.s,6*c.s,.55)}
layer(g,true)},
drawObject(g,o,player){const c=G.cam,[x,y]=G.p(o.x,o.y);if(x<-300||x>c.w+300||y<-150||y>c.h+350)return;
G.ao(g,x+o.r*.25*c.s,y,o.r*(o.kind=='tree'?1.9:1.3)*c.s,o.r*(o.kind=='tree'?1.2:1)*c.s*c.t,.6);
const see=o.kind=='tree'&&player.y<o.y&&o.y-player.y<240&&Math.abs(player.x-o.x)<120;
g.globalAlpha=see?.35:o.kind=='bush'&&Math.hypot(player.x-o.x,player.y-o.y)<o.r+20?.78:1;
sprite(g,o,x,y,o.r*c.s*WIDE[o.kind]*(c.z<.3?.8:1),clock);g.globalAlpha=1},
drawEmbers(g,t){layer(g,false);G.atmosphere(g,G.cam.w,G.cam.h,t)},
drawEye(g,p,t,dt,look){const c=G.cam,W=c.w,H=c.h,hz=Math.round(H*.4),F=Math.max(W*.65,H*.6)*(1-Math.min(.14,Math.abs(p.v)/2600)),eye=R.CFG.eyeHeight,cs=Math.cos(p.h),sn=Math.sin(p.h),ex=p.x-cs*10,ey=p.y-sn*10;
const bw=360,bh=Math.min(420,Math.round(bw*(H-hz)/W)),sc=(H-hz)/bh;
if(!buf||buf.height!=bh){[buf,bg]=canvas(bw,bh);pix=bg.createImageData(bw,bh)}
const d=pix.data;for(let j=0;j<bh;j++){const f=eye*F/((j+.5)*sc),fog=Math.min(1,f/2200),step=f*W/bw/F;let wx=ex+cs*f+sn*step*bw/2,wy=ey+sn*f-cs*step*bw/2;
for(let i=0;i<bw;i++,wx-=sn*step,wy+=cs*step){const o=(j*bw+i)*4,q=wx>=0&&wy>=0&&wx<4000&&wy<4000?((wy>>1)*2000+(wx>>1))*4:-1;
d[o]=(q<0?20:tex[q])*(1-fog)+112*fog;d[o+1]=(q<0?10:tex[q+1])*(1-fog)+66*fog;d[o+2]=(q<0?8:tex[q+2])*(1-fog)+52*fog;d[o+3]=255}}
bg.putImageData(pix,0,0);
const sky=g.createLinearGradient(0,0,0,hz);sky.addColorStop(0,'#150d1c');sky.addColorStop(.7,'#6b3328');sky.addColorStop(1,'#c77a48');g.fillStyle=sky;g.fillRect(0,0,W,hz+1);
for(const[col,amp,k]of[['#4d2a2b',.18,3],['#2e181b',.1,7]]){const pts=[[0,hz]];for(let i=0;i<=80;i++){const a=p.h+Math.atan((i/80*W-W/2)/F);pts.push([i/80*W,hz-hz*amp*(.1+fbm(a*k*2+50,k,3))])}pts.push([W,hz]);G.poly(g,pts,col)}
g.drawImage(buf,0,hz,W,H-hz);
const see=(x,y,z=0)=>{const dx=x-ex,dy=y-ey,f=dx*cs+dy*sn,r=dy*cs-dx*sn;return f>35&&f<2200&&Math.abs(r)<f*W/F+200?{f,k:F/f,x:W/2+r*F/f,y:hz+(eye-z)*F/f}:null};
const list=[];for(const o of objects){const v=see(o.x,o.y);if(v)list.push({...v,o})}for(const u of tufts){const v=see(u.x,u.y);if(v&&v.f<750)list.push({...v,u})}
for(const q of parts){const v=see(q.x,q.y,q.z);if(v)list.push({...v,q})}
for(const v of list.sort((a,b)=>b.f-a.f)){g.globalAlpha=1-Math.min(.85,v.f/2300);
if(v.o){G.ao(g,v.x,v.y,v.o.r*1.4*v.k,v.o.r*.4*v.k,.55);sprite(g,v.o,v.x,v.y,v.o.r*WIDE[v.o.kind]*v.k,t)}else if(v.u)tuft(g,v.x,v.y,v.k,v.u,t);else particle(g,v.q,v.x,v.y,Math.min(3,v.k))}
g.globalAlpha=1;
/* speed streaks */
const fast=Math.max(0,Math.abs(p.v)-150)/200;if(fast)for(let i=0;i<22;i++){const a=hash(i,3)*Math.PI,q=(t*(1.5+hash(i,5))+hash(i,9))%1,m=q*q*W*.7+40,l=1+q*.18;stroke(g,[[W/2+Math.cos(a)*m,hz+Math.sin(a)*m*.6],[W/2+Math.cos(a)*m*l,hz+Math.sin(a)*m*.6*l]],1.5,`rgba(235,200,160,${q*fast*.4})`)}
G.atmosphere(g,W,H,t);
/* chariot interior */
const turn=lastH===null?0:Math.atan2(Math.sin(p.h-lastH),Math.cos(p.h-lastH))/Math.max(dt,.001);lastH=p.h;lean+=(turn-lean)*Math.min(1,dt*6);gait+=Math.abs(p.v)*dt/28;
const u=Math.min(W,H*1.3)/100,cx=W/2,bob=Math.sin(gait*2)*Math.min(1,Math.abs(p.v)/150)*u,L=(a,b,w,col)=>{const s=c.s;c.s=1;G.limb(g,a,b,w,col);c.s=s};
const lanes=look.horses>1?[-17,17]:[0],yoke=H-13*u+bob*.4;
lanes.forEach((off,n)=>{const coat=n?'#b9ad98':'#6e341a',mane=n?'#776c60':'#1d0e08',x=cx+off*u,nx=x+lean*5*u,b=bob*(n?-1:1),base=H-10*u+b;
L([x,base],[x,H-27*u+b],15*u,coat);L([x,H-27*u+b],[nx,H-39*u+b],7*u,coat);L([nx,H-39*u+b],[nx+lean*2*u,H-42*u+b],5.5*u,coat);
for(const e of[-1,1])G.poly(g,[[nx+e*u,H-43*u+b],[nx+e*3*u,H-49*u+b],[nx+e*3.4*u,H-42*u+b]],coat);
for(let i=0;i<9;i++){const q=i/9,mx=x+(nx-x)*q,my=H-(25+q*17)*u+b;L([mx,my],[mx-(4+Math.sin(t*9+i))*u,my+4*u],.9*u,mane)}
L([x-7*u,H-22*u+b],[x+7*u,H-22*u+b],2.4*u,look.main);
for(const e of[-1,1])stroke(g,[[nx+e*2.5*u,H-40*u+b],[x+e*7*u,H-24*u+b],[cx+e*8*u,H-3*u]],.45*u,'#2b170c')});
L([cx-30*u,yoke],[cx+30*u,yoke],2.6*u,'#8a5a2b');
const rail=[];for(let i=0;i<=20;i++){const x=i/20*W,q=(i/10-1)**2;rail.push([x,H-8*u-q*9*u+bob*.25])}
G.poly(g,[...rail,[W,H],[0,H]],G.shade(look.main,.7));stroke(g,rail,3*u,G.shade(look.trim,.6));stroke(g,rail,1.2*u,look.trim);
for(let i=2;i<=18;i+=4){const[x,y]=rail[i];G.ellipse(g,x,y+4*u,2*u,2*u,look.trim);G.ellipse(g,x,y+4*u,u,u,G.shade(look.main,1.3))}
for(const e of[-1,1]){const hx=cx+e*8*u;L([cx+e*26*u,H+4*u],[hx,H-3*u],5*u,'#a9683f');G.ellipse(g,hx,H-3*u,3*u,2.6*u,'#b9784e')}}}};
})();
