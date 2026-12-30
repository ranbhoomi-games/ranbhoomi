/* Local chat shell. Step 2: R.chat.commands.hand=(args,game)=>'reply' */
R.chat={commands:{},init(game){const box=document.createElement('div');box.id='chat';
box.innerHTML='<div></div><input hidden aria-label="Chat" maxlength="80">';document.getElementById('hud-extra').append(box);
const[log,inp]=box.children;
addEventListener('keydown',e=>{if(e.key!='Enter'||!game.running)return;
if(inp.hidden){inp.hidden=false;inp.focus();return}
const v=inp.value.trim();if(v){const[cmd,...args]=v.split(' '),fn=this.commands[cmd.slice(1)],line=document.createElement('div');
line.textContent=v[0]=='/'?(fn?fn(args,game):'No command '+cmd+' yet'):game.name+': '+v;log.append(line);while(log.children.length>5)log.firstChild.remove()}
inp.value='';inp.hidden=true;inp.blur()})}};
