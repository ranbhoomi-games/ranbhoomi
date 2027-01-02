// Menu, pointer driving and touch buttons.
const $=id=>document.getElementById(id);
export function createUI({canvas,keys,onPause,onQuit,onView}){
 const ptr={held:false,sprint:false,x:0,y:0,sens:1};let last=0;
 const move=e=>{ptr.x=e.clientX/innerWidth*2-1;ptr.y=1-e.clientY/innerHeight*2;};
 canvas.style.touchAction='none';
 addEventListener('pointermove',e=>{if(e.target===canvas)move(e);});
 canvas.addEventListener('pointerdown',e=>{if(e.button)return;move(e);canvas.setPointerCapture(e.pointerId);const t=performance.now();ptr.sprint=t-last<320;last=t;ptr.held=true;});
 const release=()=>{ptr.held=ptr.sprint=false;for(const k in keys)keys[k]=false;};
 for(const n of ['pointerup','pointercancel'])canvas.addEventListener(n,()=>ptr.held=ptr.sprint=false);
 addEventListener('blur',release);
 for(const b of document.querySelectorAll('[data-k]')){
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[b.dataset.k]=true;};
  b.onpointerup=b.onpointercancel=()=>keys[b.dataset.k]=false;
 }
 const open=on=>{$('menu').hidden=!on;$('help').hidden=$('settings').hidden=true;release();onPause(on);};
 $('burger').onclick=()=>{open($('menu').hidden);$('burger').blur();};
 $('resume').onclick=()=>open(false);
 $('quit').onclick=()=>{open(false);onQuit();};
 for(const id of ['help','settings'])$(id+'Btn').onclick=()=>{const show=$(id).hidden;$('help').hidden=$('settings').hidden=true;$(id).hidden=!show;};
 $('pov').onclick=()=>$('pov').textContent=onView()+' (C)';
 $('sens').oninput=e=>ptr.sens=+e.target.value;
 addEventListener('keydown',e=>{if(e.code==='Escape'&&$('lobby').hidden)open($('menu').hidden);});
 return ptr;
}
