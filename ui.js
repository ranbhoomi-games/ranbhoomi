// Menu, pointer driving and touch buttons.
const $=id=>document.getElementById(id);
export function createUI({canvas,keys,onPause,onQuit,onView,onAuto}){
 const ptr={x:0,y:0,sens:1,auto:false,shot:false};let last=0;
 const move=e=>{ptr.x=e.clientX/innerWidth*2-1;ptr.y=1-e.clientY/innerHeight*2;};
 canvas.style.touchAction='none';
 addEventListener('pointermove',e=>{if(e.target===canvas)move(e);});
 // Single click shoots once; a second click within 320 ms toggles auto-fire.
 canvas.addEventListener('pointerdown',e=>{
  if(e.button)return;move(e);
  const t=performance.now();
  if(t-last<320){ptr.auto=!ptr.auto;last=0;onAuto(ptr.auto);}else{last=t;ptr.shot=true;}
 });
 const release=()=>{ptr.shot=false;for(const k in keys)keys[k]=false;};
 addEventListener('blur',release);
 for(const b of document.querySelectorAll('[data-k]')){
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[b.dataset.k]=true;};
  b.onpointerup=b.onpointercancel=()=>keys[b.dataset.k]=false;
 }
 const open=on=>{$('menu').hidden=!on;$('help').hidden=$('settings').hidden=true;release();onPause(on);};
 $('burger').onclick=()=>{open($('menu').hidden);$('burger').blur();};
 $('resume').onclick=()=>open(false);
 $('quit').onclick=()=>{open(false);ptr.auto=false;onQuit();};
 for(const id of ['help','settings'])$(id+'Btn').onclick=()=>{const show=$(id).hidden;$('help').hidden=$('settings').hidden=true;$(id).hidden=!show;};
 $('pov').onclick=()=>$('pov').textContent=onView()+' (C)';
 $('sens').oninput=e=>ptr.sens=+e.target.value;
 addEventListener('keydown',e=>{if(e.code==='Escape'&&$('lobby').hidden)open($('menu').hidden);});
 return ptr;
}
