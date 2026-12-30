(()=>{const G=R.gfx;
R.createRathMesh=(type,theme)=>{
const[,main,trim]=theme,S=type.size;let roll=0,gait=0,time=0,turn=0;
return{
updateAnimation(dt,speed,steer){time+=dt;roll+=speed*dt/(24*S);gait+=Math.abs(speed)*dt/28;turn=steer},
/* f forward, r right, z up. mirror=true draws the water reflection */
draw(g,x,y,h,mirror){
const c=Math.cos(h),s=Math.sin(h),parts=[];
const P=(f,r,z)=>G.p(x+(f*c-r*s)*S,y+(f*s+r*c)*S,(mirror?-z:z)*S);
const add=(f,r,z,fn)=>parts.push([(f*s+r*c)+z*.8,fn]);
const L=(a,b,w,col)=>add((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,()=>G.limb(g,P(...a),P(...b),w*S,col));
const F=(pts,col,line,bias=0)=>{const m=[0,1,2].map(i=>pts.reduce((t,p)=>t+p[i],0)/pts.length);add(m[0],m[1],m[2]+bias,()=>G.poly(g,pts.map(p=>P(...p)),col,line))};
const ball=(p,w,col)=>L(p,[p[0]+.1,p[1],p[2]],w,col);
if(!mirror){g.save();g.filter='blur(5px)';G.poly(g,[[-45,-38,0],[95,-30,0],[95,30,0],[-45,38,0]].map(p=>P(...p)),'#0008');g.restore()}
/* wheels: 12 spokes, metal rim */
const axles=type.wheels>1?[-30,18]:[-8];
for(const af of axles)for(const r of[-31,31]){add(af,r,24,()=>{
const at=(a,k)=>P(af+Math.cos(a)*k,r,24+Math.sin(a)*k),ring=k=>Array.from({length:24},(_,i)=>at(i/24*6.283,k));
const path=(pts,w,col)=>{g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.lineWidth=w*S*G.cam.s;g.strokeStyle=col;g.stroke()};
path(ring(23),6,'#24140c');path(ring(23),2.5,'#b9a27a');path(ring(18),2,trim);
for(let i=0;i<12;i++){const a=roll+i*.5236;path([at(a,3),at(a,20)],2.4,'#9a6a34')}
G.limb(g,at(0,0),at(0,.1),10*S,trim)});}
for(const af of axles)L([af,-31,24],[af,31,24],4,'#4a2e18');
/* carved body */
const low=[[-40,-23,28],[22,-23,28],[36,0,28],[22,23,28],[-40,23,28]],high=low.map(([f,r])=>[f,r,54]);
F(low,'#2b1710');F(low.map(([f,r])=>[f,r,34]),'#5a3519');
low.forEach((a,i)=>{const j=(i+1)%5,b=low[j];if(i==4)return;
F([a,b,high[j],high[i]],G.shade(main,.7+i*.14),trim);
L([a[0],a[1],41],[b[0],b[1],41],2.5,trim);
L(high[i],high[j],4,trim);
ball([(a[0]+b[0])/2,(a[1]+b[1])/2,47],7,trim)});
/* yoddha: armoured warrior with bow */
for(const r of[-6,6])L([-12,r,34],[-12,r,55],8,'#3d2a22');
L([-12,0,55],[-11,0,76],18,main);L([-11,0,66],[-10,0,75],19,'#a9873f');
ball([-10,0,88],13,'#b9784e');ball([-11,0,94],12,trim);L([-11,0,96],[-11,0,104],4,trim);
for(const r of[-11,11]){ball([-11,r,76],10,trim);L([-11,r,75],[4,r*.9,66],6,'#b9784e')}
L([6,-11,44],[14,-11,66],2.5,'#d5a24b');L([14,-11,66],[6,-11,90],2.5,'#d5a24b');L([6,-11,44],[6,-11,90],.7,'#eee3c0');
/* chhatra: posts and see-through silk */
for(const r of[-20,20])L([-34,r,54],[-34,r*.7,112],2.5,trim);
const rim=Array.from({length:8},(_,i)=>[-16+Math.cos(i*.785)*31,Math.sin(i*.785)*31,112]);
rim.forEach((a,i)=>F([a,rim[(i+1)%8],[-16,0,132]],main+(i%2?'70':'99'),trim,8));
ball([-16,0,135],7,trim);
/* dhwaja */
L([-42,0,40],[-42,0,156],2.5,'#8a5a2b');
const w=i=>Math.sin(time*6-i)*i*2.2,flag=[0,1,2,3].map(i=>[-42-i*12,w(i),156-i*2]);
F([...flag,...[...flag].reverse().map((p,i)=>[p[0],p[1],p[2]-22+i*3])],trim,main,10);
/* orn */
for(const r of[-1,1]){
if(type.orn=='wing')F([[-20,r*25,44],[-48,r*62,74+Math.sin(time*3)*5],[-40,r*46,54],[-44,r*40,42],[5,r*25,38]],trim,'#6b4314');
if(type.orn=='horn'){L([28,r*14,48],[46,r*27,58],7,'#d9ceb0');L([46,r*27,58],[48,r*27,77],4,'#f0e7cd')}}
if(type.orn=='sun')add(30,0,60,()=>{const o=P(32,0,54);g.fillStyle=trim;for(let i=0;i<12;i++){const a=i*.524+time*.4;G.poly(g,[[o[0]+Math.cos(a)*16*G.cam.s,o[1]+Math.sin(a)*16*G.cam.s],[o[0]+Math.cos(a+.2)*9*G.cam.s,o[1]+Math.sin(a+.2)*9*G.cam.s],[o[0]+Math.cos(a-.2)*9*G.cam.s,o[1]+Math.sin(a-.2)*9*G.cam.s]],trim)}G.ellipse(g,o[0],o[1],9*G.cam.s,9*G.cam.s,'#ffd76a')});
/* horses, yoke, reins */
const lanes=type.horses>1?[-18,18]:[0];
L([22,0,38],[84,0,44],5,'#76502a');L([84,-27,54],[84,27,54],6,'#8a5a2b');
lanes.forEach((r,n)=>{
const coat=n?'#d8cdb8':'#7a3f1f',dark=n?'#8d8172':'#24120b',bob=Math.abs(Math.sin(gait))*4,n2=turn*7;
[[62,-7,0],[62,7,.9],[98,-7,3.1],[98,7,4]].forEach(([f,o,ph],i)=>{
const a=gait+ph+n,sw=Math.sin(a)*13,lift=Math.max(0,Math.cos(a))*12,hip=[f,r+o,40+bob],knee=[f+sw*.5+(i<2?-6:4),r+o,22+lift*.6],hoof=[f+sw,r+o,3+lift];
L(hip,knee,9,coat);L(knee,hoof,5,coat);ball(hoof,7,'#17100c')});
L([64,r,46+bob],[96,r,46+bob],25,coat);ball([63,r,49+bob],28,coat);ball([95,r,47+bob],25,coat);
L([98,r,50+bob],[112,r+n2,73+bob],16,coat);L([112,r+n2,76+bob],[128,r+n2*1.5,64+bob],11,coat);ball([113,r+n2,75+bob],14,coat);
for(const e of[-4,4]){L([111,r+n2+e,80+bob],[109,r+n2+e,90+bob],3.5,coat);ball([119,r+n2+e*1.3,75+bob],2.5,'#090605')}
for(let i=0;i<5;i++){const a=[99+i*3.2,r+n2*i/5,62+i*5+bob];L(a,[a[0]-13,a[1]+Math.sin(time*9+i)*3,a[2]-3],4,dark)}
L([56,r,54+bob],[42,r+Math.sin(time*7)*5,40],8,dark);L([42,r+Math.sin(time*7)*5,40],[34,r+Math.sin(time*7-1)*8,18],5,dark);
L([80,r-12,47+bob],[80,r+12,47+bob],5,main);L([122,r+n2,67+bob],[84,r,62],1.5,'#3b2012');L([84,r,62],[4,r*.3,66],1.5,'#3b2012')});
parts.sort((a,b)=>a[0]-b[0]).forEach(p=>p[1]());
}}};
})();
