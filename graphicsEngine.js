(()=>{const G=R.gfx={};
G.views=[{name:'Warrior',s:2,t:.55,z:.85},{name:'Ranbhoomi',s:1.1,t:.65,z:.75},{name:'Akash',s:.6,t:1,z:.12}];
G.cam={x:0,y:0,s:1.1,t:.65,z:.75,w:0,h:0};
G.resize=c=>{const d=Math.min(devicePixelRatio||1,2),cam=G.cam;cam.w=innerWidth;cam.h=innerHeight;c.width=cam.w*d;c.height=cam.h*d;c.getContext('2d').setTransform(d,0,0,d,0,0)};
G.follow=(x,y,mode,dt)=>{const c=G.cam,v=G.views[mode],k=1-Math.exp(-7*dt),fit=Math.min(1,Math.max(.65,c.w/800));c.x=x;c.y=y;c.s+=(v.s*fit-c.s)*k;c.t+=(v.t-c.t)*k;c.z+=(v.z-c.z)*k};
G.p=(x,y,z=0)=>{const c=G.cam;return[c.w/2+(x-c.x)*c.s,c.h/2+((y-c.y)*c.t-z*c.z)*c.s]};
G.shade=(hex,f)=>'#'+[1,3,5].map(i=>Math.round(Math.max(0,Math.min(255,parseInt(hex.substr(i,2),16)*f))).toString(16).padStart(2,'0')).join('');
G.poly=(g,pts,fill,line)=>{g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.fillStyle=fill;g.fill();if(line){g.strokeStyle=line;g.lineWidth=1.5*G.cam.s;g.stroke()}};
/* shaded rounded stroke: dark body, lit core */
G.limb=(g,a,b,w,col)=>{g.lineCap='round';for(const[m,f,o]of[[1,.62,0],[.72,1,.1],[.25,1.35,.22]]){g.strokeStyle=G.shade(col,f);g.lineWidth=w*m*G.cam.s;g.beginPath();g.moveTo(a[0],a[1]-w*o*G.cam.s);g.lineTo(b[0],b[1]-w*o*G.cam.s);g.stroke()}};
G.ellipse=(g,x,y,rx,ry,fill)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fillStyle=fill;g.fill()};
})();
(()=>{const G=R.gfx;
/* layered contact shadow */
G.ao=(g,x,y,rx,ry,a=.5)=>{for(const k of[1.5,1.05,.65])G.ellipse(g,x,y,rx*k,ry*k,`rgba(10,4,2,${a*.42})`)};
let rays;
G.atmosphere=(g,w,h,t)=>{if(!rays){rays=document.createElement('canvas');rays.width=rays.height=512;const r=rays.getContext('2d');r.filter='blur(9px)';r.rotate(-.6);
for(let i=0;i<9;i++){const q=r.createLinearGradient(0,0,0,600);q.addColorStop(0,'rgba(255,196,110,.5)');q.addColorStop(1,'rgba(255,150,70,0)');r.fillStyle=q;r.fillRect(-330+i*83+(i%3)*19,0,14+(i*13)%30,760)}}
g.save();g.globalCompositeOperation='lighter';g.globalAlpha=.13+Math.sin(t*.4)*.035;g.drawImage(rays,Math.sin(t*.13)*30-60,-30,w+120,h+60);
g.globalCompositeOperation='soft-light';g.globalAlpha=.4;const c=g.createLinearGradient(0,0,w,h);c.addColorStop(0,'#ffb64a');c.addColorStop(1,'#1b2f55');g.fillStyle=c;g.fillRect(0,0,w,h);
g.globalCompositeOperation='source-over';g.globalAlpha=1;const m=g.createLinearGradient(0,0,0,h*.35);m.addColorStop(0,'rgba(150,100,88,.38)');m.addColorStop(1,'rgba(150,100,88,0)');g.fillStyle=m;g.fillRect(0,0,w,h*.35);g.restore()};
})();
