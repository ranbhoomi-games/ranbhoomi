(()=>{const G=R.gfx,TAU=6.2832;
let seed=7;const rnd=(a=0,b=1)=>a+(seed=(seed*16807)%2147483647)/2147483647*(b-a);
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
const sprite=(w,h,fn)=>{const[c,g]=canvas(w,h);fn(g);return c};
const hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=(x-i)**2*(3-2*(x-i)),v=(y-j)**2*(3-2*(y-j)),a=hash(i,j),b=hash(i+1,j),c=hash(i,j+1),d=hash(i+1,j+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v};
const stroke=(g,p,w,col)=>{g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.lineWidth=w;g.strokeStyle=col;g.lineCap=g.lineJoin='round';g.stroke()};
const wander=(x,y,a,n,step,jit)=>{const p=[[x,y]];for(let i=0;i<n;i++){a+=rnd(-jit,jit);x+=Math.cos(a)*step;y+=Math.sin(a)*step;p.push([x,y])}return p};
/* organic shore: closed bezier loop, never smaller than k */
function shore(g,z,k){const n=z.lobes.length,p=z.lobes.map((m,i)=>[z.x+Math.cos(i/n*TAU)*z.r*m*k,z.y+Math.sin(i/n*TAU)*z.r*m*k]);g.beginPath();g.moveTo(...p[0]);
for(let i=0;i<n;i++){const a=p[(i+n-1)%n],b=p[i],c=p[(i+1)%n],d=p[(i+2)%n];g.bezierCurveTo(b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6,c[0],c[1])}g.closePath()}
function ground(ponds){const[small,s]=canvas(800,800),im=s.createImageData(800,800);
for(let y=0;y<800;y++)for(let x=0;x<800;x++){const a=noise(x/90,y/90),b=noise(x/22,y/22),c=noise(x/4,y/4),m=a*.6+b*.3+c*.25,grass=Math.max(0,noise(x/60+40,y/60)-.55)*2.2,i=(y*800+x)*4;
im.data[i]=38+m*70-grass*18;im.data[i+1]=28+m*50+grass*26;im.data[i+2]=22+m*36;im.data[i+3]=255}
s.putImageData(im,0,0);
const[c,g]=canvas(2000,2000);g.drawImage(small,0,0,2000,2000);g.scale(.5,.5);
for(let i=0;i<260;i++){const p=wander(rnd(0,4000),rnd(0,4000),rnd(0,TAU),6,rnd(9,20),.8);stroke(g,p,2.5,'#140c0899');stroke(g,p.slice(2,5).map(q=>[q[0]+rnd(-14,14),q[1]+rnd(6,18)]),1.5,'#140c0877')}
for(let i=0;i<9;i++){const p=wander(rnd(0,4000),rnd(0,4000),rnd(0,TAU),50,60,.2);stroke(g,p,70,'#a9885a18');for(const o of[-19,19]){const q=p.map(v=>[v[0]+o*.5,v[1]+o]);stroke(g,q,9,'#c0a06c40');stroke(g,q,3,'#2a1a1070')}}
for(let i=0;i<9;i++){const p=wander(rnd(0,4000),rnd(0,4000),rnd(0,TAU),9,45,.8);stroke(g,p,18,'#180b08');stroke(g,p,8,'#d2480f66');stroke(g,p,3,'#ffb347')}
for(let i=0;i<5000;i++){const x=rnd(0,4000),y=rnd(0,4000),r=rnd(2,6);G.ellipse(g,x+2,y+2,r,r*.7,'#0006');G.ellipse(g,x,y,r,r*.7,i%2?'#8a7464':'#5d4c42')}
for(const z of ponds){g.save();g.shadowColor='#1a0f09';g.shadowBlur=20;shore(g,z,1.3);g.fillStyle='#3b281b';g.fill();g.restore();shore(g,z,1.14);g.fillStyle='#22170f';g.fill();
const q=g.createRadialGradient(z.x,z.y,0,z.x,z.y,z.r*1.2);q.addColorStop(0,'#082a33');q.addColorStop(.7,'#17606a');q.addColorStop(1,'#4f7d6b');shore(g,z,1);g.fillStyle=q;g.fill();g.lineWidth=4;g.strokeStyle='#b8d3b055';g.stroke();
g.save();g.clip();for(let i=0;i<8;i++)G.ellipse(g,z.x+rnd(-z.r,z.r),z.y+rnd(-z.r,z.r),rnd(30,80),rnd(8,18),i%2?'#d9858a18':'#9fd8d022');g.restore();
for(let i=0;i<34;i++){const a=rnd(0,TAU),d=z.r*rnd(1.12,1.4),x=z.x+Math.cos(a)*d,y=z.y+Math.sin(a)*d,r=rnd(6,15);G.ellipse(g,x+3,y+5,r,r*.7,'#0007');G.ellipse(g,x,y,r,r*.75,'#665c52');G.ellipse(g,x-r*.2,y-r*.3,r*.7,r*.4,'#5f7a35')}}
return c}
const makeTree=i=>sprite(260,300,g=>{G.ellipse(g,130,286,55,9,'#0005');
for(const[x,y]of[[62,292],[96,298],[170,297],[205,290]]){g.beginPath();g.moveTo(130,255);g.quadraticCurveTo((x+130)/2,272,x,y);g.lineWidth=9;g.strokeStyle='#3b2619';g.lineCap='round';g.stroke()}
G.poly(g,[[106,286],[119,235],[112,185],[122,130],[140,130],[137,180],[149,230],[156,286]],'#3b2619');
for(let k=0;k<22;k++){const x=rnd(116,144);stroke(g,wander(x,rnd(150,270),1.57,4,7,.5),1.6,k%2?'#1c100a':'#795338')}
const tips=[[62,120],[98,62],[165,55],[205,112],[130,95]];for(const[x,y]of tips){g.beginPath();g.moveTo(130,170);g.quadraticCurveTo(130,y+20,x,y);g.lineWidth=8;g.strokeStyle='#3b2619';g.stroke()}
const pal=[['#1c2a12','#3f5a24','#8a9a3c'],['#3a170c','#7d3418','#c4702c'],['#102a20','#26543a','#679060']][i%3];
pal.forEach((col,l)=>{for(const[x,y]of tips)for(let k=0;k<150-l*40;k++){const a=rnd(0,TAU),d=Math.sqrt(rnd())*(50-l*8);g.beginPath();g.ellipse(x+Math.cos(a)*d-l*7,y+Math.sin(a)*d*.65-l*9,rnd(4,8),rnd(2,4),rnd(0,TAU),0,TAU);g.fillStyle=col;g.fill()}})});
const makeBush=i=>sprite(200,140,g=>{G.ellipse(g,100,122,75,14,'#0006');['#152a15','#2f5427','#6f8f3d'].forEach((col,l)=>{for(let k=0;k<300-l*80;k++){const a=rnd(0,TAU),d=Math.sqrt(rnd()),x=100+Math.cos(a)*d*(78-l*10)-l*5,y=85+Math.sin(a)*d*(42-l*5)-l*9;g.beginPath();g.ellipse(x,y,rnd(5,10),rnd(2,4),rnd(0,TAU),0,TAU);g.fillStyle=col;g.fill()}})});
const makeRock=()=>sprite(170,140,g=>{G.ellipse(g,88,118,78,17,'#0007');const base=Array.from({length:10},(_,k)=>{const a=k/10*TAU;return[85+Math.cos(a)*rnd(56,76),96+Math.sin(a)*rnd(22,32)]});const top=base.map(([x,y])=>[85+(x-85)*rnd(.4,.68),y-rnd(42,66)]);
for(let k=0;k<10;k++){const j=(k+1)%10,a=(k+.5)/10*TAU,l=.72-Math.cos(a)*.4-Math.sin(a)*.12;G.poly(g,[base[k],base[j],top[j],top[k]],G.shade('#6d5c54',l))}
G.poly(g,top,'#93807200');G.poly(g,top,'#8f7b6c');for(let k=0;k<10;k+=2){stroke(g,[top[k],[(top[k][0]+base[k][0])/2+rnd(-8,8),(top[k][1]+base[k][1])/2],base[k]],2,'#1d1412');stroke(g,[top[k],top[(k+1)%10]],2,'#d8bfa0aa')}
for(let k=0;k<150;k++)G.ellipse(g,rnd(48,122),rnd(34,72),1.5,1,k%2?'#2d201b66':'#d0b9a455')});
const WIDE={tree:9,bush:3,rock:2.8};
R.createRanbhoomiWorld=()=>{seed=7;
const img={tree:[0,1,2,3,4].map(makeTree),bush:[0,1,2].map(makeBush),rock:[0,1,2,3].map(makeRock)};
const colliders=[],zones=[],objects=[],tufts=[],ponds=[];
/* 5x5 cells, 780 apart; clusters stay within 170, so lanes are 360+ wide */
const add=(kind,x,y,r)=>{const o={kind,x,y,r,img:img[kind][objects.length%img[kind].length]};objects.push(o);(kind=='bush'?zones:colliders).push(o)};
let n=0;for(let i=0;i<5;i++)for(let j=0;j<5;j++){if(i==2&&j==2)continue;const x=440+i*780+rnd(-40,40),y=440+j*780+rnd(-40,40),k=n++%4;
if(k==1){const z={kind:'kund',x,y,r:rnd(105,130),lobes:Array.from({length:9},()=>rnd(1,1.28))};ponds.push(z);zones.push(z);continue}
const list=k==2?['rock','rock','rock','rock','bush','bush']:k==3?['tree','tree','rock','rock','bush','bush','bush']:['tree','tree','tree','tree','bush','bush','bush'];
list.forEach((kind,m)=>{const a=m/list.length*TAU+rnd(-.3,.3),d=rnd(65,110);add(kind,x+Math.cos(a)*d,y+Math.sin(a)*d,kind=='tree'?22:kind=='rock'?rnd(30,48):rnd(50,62))})}
const floor=ground(ponds),tex=floor.getContext('2d').getImageData(0,0,2000,2000).data;
for(let i=0;i<260;i++){const x=rnd(60,3940),y=rnd(60,3940);if(ponds.some(z=>Math.hypot(x-z.x,y-z.y)<z.r*1.4))continue;for(let k=0;k<4;k++)tufts.push({x:x+rnd(-35,35),y:y+rnd(-25,25),h:rnd(12,26),p:rnd(0,TAU)})}
const tuft=(g,x,y,k,u,t)=>{const sway=Math.sin(t*2+u.p+u.x*.01)*u.h*.25;g.lineWidth=Math.max(1,1.8*k);for(let b=-2;b<=2;b++){g.strokeStyle=b%2?'#8c9a45':'#5d7030';g.beginPath();g.moveTo(x+b*3*k,y);g.quadraticCurveTo(x+b*4*k,y-u.h*k*.6,x+(b*7+sway)*k,y-u.h*k*(1-Math.abs(b)*.15));g.stroke()}};
const embers=Array.from({length:45},()=>[rnd(),rnd(),rnd(10,40)]);
let buf,bg,pix,lastH=null,lean=0,gait=0;
return{colliders,zones,objects,
drawGround(g,t){const c=G.cam;g.fillStyle='#0e0707';g.fillRect(0,0,c.w,c.h);const[x,y]=G.p(0,0);g.drawImage(floor,x,y,4000*c.s,4000*c.s*c.t);
for(const z of ponds){const[x,y]=G.p(z.x,z.y);if(Math.abs(x-c.w/2)>c.w/2+200*c.s||Math.abs(y-c.h/2)>c.h/2+200*c.s)continue;
for(let i=0;i<16;i++){const a=hash(i,z.x)*TAU,d=Math.sqrt(hash(z.y,i))*z.r*.8,w=Math.max(0,Math.sin(t*1.7+i*2.4)),[px,py]=G.p(z.x+Math.cos(a)*d+Math.sin(t+i)*6,z.y+Math.sin(a)*d);stroke(g,[[px-9*c.s*w,py],[px+9*c.s*w,py]],1.4,`rgba(255,238,205,${w*.65})`)}}
for(const u of tufts){const[x,y]=G.p(u.x,u.y);if(x>-30&&x<c.w+30&&y>-30&&y<c.h+30)tuft(g,x,y,c.s,u,t)}},
drawObject(g,o,player){const c=G.cam,[x,y]=G.p(o.x,o.y);if(x<-300||x>c.w+300||y<-150||y>c.h+350)return;
const w=o.r*c.s*WIDE[o.kind],h=w*o.img.height/o.img.width*(.55+.5*c.z);
const see=o.kind=='tree'&&player.y<o.y&&o.y-player.y<230&&Math.abs(player.x-o.x)<110;
g.globalAlpha=see?.35:o.kind=='bush'&&Math.hypot(player.x-o.x,player.y-o.y)<o.r+20?.8:1;
g.drawImage(o.img,x-w/2,y-h*(o.kind=='tree'?.95:.82),w,h);g.globalAlpha=1},
drawEmbers(g,t){const c=G.cam;for(const[a,b,v]of embers)G.ellipse(g,(a*c.w+Math.sin(t+b*9)*20)%c.w,((b*c.h-t*v)%c.h+c.h)%c.h,1.5,1.5,'#ff9b3dbb')},
/* Yoddha Eye: perspective ground, billboards, then the chariot in front */
drawEye(g,p,t,dt,look){const c=G.cam,W=c.w,H=c.h,hz=Math.round(H*.4),F=Math.max(W*.65,H*.6),eye=R.CFG.eyeHeight,cs=Math.cos(p.h),sn=Math.sin(p.h),ex=p.x-cs*10,ey=p.y-sn*10;
const bw=360,bh=Math.min(420,Math.round(bw*(H-hz)/W)),sc=(H-hz)/bh;
if(!buf||buf.height!=bh){[buf,bg]=canvas(bw,bh);pix=bg.createImageData(bw,bh)}
const d=pix.data;for(let j=0;j<bh;j++){const f=eye*F/((j+.5)*sc),fog=Math.min(1,f/2000),step=f*W/bw/F;let wx=ex+cs*f+sn*step*bw/2,wy=ey+sn*f-cs*step*bw/2;
for(let i=0;i<bw;i++,wx-=sn*step,wy+=cs*step){const o=(j*bw+i)*4,q=wx>=0&&wy>=0&&wx<4000&&wy<4000?((wy>>1)*2000+(wx>>1))*4:-1;
d[o]=(q<0?20:tex[q])*(1-fog)+92*fog;d[o+1]=(q<0?10:tex[q+1])*(1-fog)+42*fog;d[o+2]=(q<0?8:tex[q+2])*(1-fog)+34*fog;d[o+3]=255}}
bg.putImageData(pix,0,0);
const sky=g.createLinearGradient(0,0,0,hz);sky.addColorStop(0,'#120a14');sky.addColorStop(1,'#5c2a22');g.fillStyle=sky;g.fillRect(0,0,W,hz+1);
for(const[col,amp,k]of[['#3f1d20',.16,3],['#2a1315',.09,7]]){const pts=[[0,hz]];for(let i=0;i<=60;i++){const a=p.h+Math.atan((i/60*W-W/2)/F);pts.push([i/60*W,hz-hz*amp*(.3+noise(a*k*2+50,k))])}pts.push([W,hz]);G.poly(g,pts,col)}
g.drawImage(buf,0,hz,W,H-hz);
const see=(x,y)=>{const dx=x-ex,dy=y-ey,f=dx*cs+dy*sn,r=dy*cs-dx*sn;return f>35&&f<2200&&Math.abs(r)<f*W/F+200?{f,k:F/f,x:W/2+r*F/f,y:hz+eye*F/f}:null};
const list=[];for(const o of objects){const v=see(o.x,o.y);if(v)list.push({...v,o})}for(const u of tufts){const v=see(u.x,u.y);if(v&&v.f<700)list.push({...v,u})}
for(const z of ponds)for(let i=0;i<10;i++){const a=hash(i,z.x)*TAU,v=see(z.x+Math.cos(a)*z.r*.7*hash(z.y,i),z.y+Math.sin(a)*z.r*.7*hash(z.y,i));if(v)list.push({...v,glint:Math.max(0,Math.sin(t*1.7+i*2.4))})}
for(const v of list.sort((a,b)=>b.f-a.f)){g.globalAlpha=1-Math.min(.85,v.f/2300);
if(v.o){const w=v.o.r*WIDE[v.o.kind]*v.k,h=w*v.o.img.height/v.o.img.width;g.drawImage(v.o.img,v.x-w/2,v.y-h*(v.o.kind=='tree'?.95:.85),w,h)}
else if(v.u)tuft(g,v.x,v.y,v.k,v.u,t);else stroke(g,[[v.x-10*v.k*v.glint,v.y],[v.x+10*v.k*v.glint,v.y]],1.5,'#ffeccd')}
g.globalAlpha=1;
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
R.updateCameraPOV=(rath,mode,dt)=>G.follow(rath.x,rath.y,mode,dt);
})();
