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
