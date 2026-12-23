(()=>{
const oval=(c,x,y,rx,ry,f,a=0)=>{c.fillStyle=f;c.beginPath();c.ellipse(x,y,rx,ry,a,0,7);c.fill();};
const line=(c,p,col,w)=>{c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();};
const poly=(c,p,f,s)=>{c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=f;c.fill();if(s){c.strokeStyle=s;c.lineWidth=2.5;c.stroke();}};

function horse(c,x,y,phase,amp,trim){
  oval(c,x+3,y+7,27,9,'#0006');
  [[-14,-6,0],[-14,6,1.6],[13,-6,3.1],[13,6,4.7]].forEach(([lx,ly,o])=>{
    const s=Math.sin(phase+o)*12*amp, knee=[x+lx+s*.4,y+ly*1.9], hoof=[x+lx+s,y+ly*2.3];
    line(c,[[x+lx,y+ly],knee,hoof],'#4a2c1c',4.5); oval(c,...hoof,3,2.5,'#120a06');
  });
  line(c,[[x-19,y],[x-33,y+Math.sin(phase)*5*amp],[x-42,y+Math.sin(phase+1)*8*amp]],'#1c100a',6);
  const g=c.createLinearGradient(x,y-10,x,y+10);
  g.addColorStop(0,'#a8744a');g.addColorStop(1,'#56331f');
  oval(c,x,y,22,10,g); oval(c,x-12,y,11,10.5,g);
  poly(c,[[x+14,y-7],[x+31,y-4],[x+31,y+4],[x+14,y+7]],'#8a5a39');
  oval(c,x+35,y,10,5.5,'#8a5a39'); oval(c,x+43,y,4,3.5,'#5a3724');
  poly(c,[[x+29,y-4],[x+27,y-10],[x+34,y-5]],'#56331f');
  poly(c,[[x+29,y+4],[x+27,y+10],[x+34,y+5]],'#56331f');
  line(c,[[x+10,y],[x+22,y-2],[x+31,y]],'#1c100a',4);
  line(c,[[x+17,y-7],[x+17,y+7]],trim,3);
}
function wheel(c,x,y,spin,trim){
  oval(c,x,y,17,7,'#1a0f09'); oval(c,x,y,14,5,'#6b4320');
  for(let i=0;i<8;i++){const a=spin+i*Math.PI/4;line(c,[[x,y],[x+Math.cos(a)*14,y+Math.sin(a)*5]],trim,1.6);}
  oval(c,x,y,4,3,trim);
}
RB.drawRath=(c,p,t)=>{
  const R=RB.RATHS[p.rath], T=RB.THEMES[p.theme], L=R.len/2, W=R.wid/2, amp=Math.min(1,p.speed/120);
  c.save(); c.translate(p.x,p.y); c.rotate(p.angle);
  oval(c,0,8,L+12,W+10,'#0007');
  for(let i=0;i<R.horses;i++){
    const y=(i-(R.horses-1)/2)*24;
    line(c,[[L-4,0],[L+40,y]],'#5b3a1c',3);
    horse(c,L+40,y,p.gait+i*.7,amp,T.trim);
  }
  R.axles.forEach(x=>{line(c,[[x,-W-8],[x,W+8]],'#3a2414',5);wheel(c,x,-W-8,p.spin,T.trim);wheel(c,x,W+8,p.spin,T.trim);});
  if(R.deco==='wing')[-1,1].forEach(s=>{for(let i=0;i<4;i++)poly(c,[[10-i*9,s*W],[-18-i*11,s*(W+30-i*3)],[-8-i*9,s*W]],T.trim);});
  if(R.deco==='sun'){for(let i=0;i<12;i++){const a=i*Math.PI/6;line(c,[[-L,0],[-L+Math.cos(a)*30,Math.sin(a)*30]],T.trim,3);}oval(c,-L,0,18,18,'#ffcf4d');}
  poly(c,[[-L,-W],[L-10,-W],[L+8,0],[L-10,W],[-L,W]],T.body,T.trim);
  poly(c,[[-L+6,-W+6],[L-14,-W+6],[L-4,0],[L-14,W-6],[-L+6,W-6]],'#3b2313',T.trim);
  for(let x=-L+10;x<L-12;x+=12){oval(c,x,-W+3,2,2,T.trim);oval(c,x,W-3,2,2,T.trim);}
  if(R.deco==='horn')[-1,1].forEach(s=>line(c,[[L-6,s*10],[L+14,s*22],[L+24,s*12]],'#eee0bd',6));
  // Yoddha
  oval(c,2,0,9,14,T.body); oval(c,2,-12,6,6,T.trim); oval(c,2,12,6,6,T.trim);
  line(c,[[8,10],[20,8],[L+4,4]],'#c98e63',4);
  c.strokeStyle='#d9a441';c.lineWidth=3;c.beginPath();c.arc(8,-10,15,-1.2,1.2);c.stroke();
  oval(c,4,0,7,7,'#c98e63'); oval(c,3,0,6,6,T.trim); oval(c,3,0,2,2,'#c4162f');
  // Chhatra
  c.globalAlpha=.42; oval(c,-9,0,26,26,T.body); c.globalAlpha=.9;
  for(let i=0;i<8;i++){const a=i*Math.PI/4;line(c,[[-9,0],[-9+Math.cos(a)*26,Math.sin(a)*26]],T.trim,1);}
  oval(c,-9,0,3,3,T.trim); c.globalAlpha=1; c.restore();
  // Dhwaja stays upright on screen and streams behind the Rath
  const bx=p.x-Math.cos(p.angle)*L, by=p.y-Math.sin(p.angle)*L, d=Math.cos(p.angle)<0?1:-1, w=Math.sin(t*9)*5;
  line(c,[[bx,by],[bx,by-70]],'#d9a441',3);
  poly(c,[[bx,by-70],[bx+d*22,by-68+w],[bx+d*46,by-58-w],[bx+d*22,by-52+w],[bx,by-50]],T.body,T.trim);
  c.fillStyle=T.trim;c.font='bold 11px Georgia';c.textAlign='center';c.fillText(p.level,bx+d*14,by-56);
  c.fillStyle='#fff';c.fillText(p.name,p.x,p.y-82);
};
})();
