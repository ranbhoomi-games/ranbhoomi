(()=>{
const names={Shastra:['Talwar','Gada','Bhala','Parashu','Dhanush','Trishul','Chakra','Khadga'],
 Astra:['Agneyastra','Varunastra','Vayavyastra','Nagastra','Brahmastra','Pashupatastra'],Kavach:['Loha Kavach','Surya Kavach']};
const total={Shastra:16,Astra:16,Kavach:8}, list=[];
for(const type in total)for(let i=0;i<total[type];i++)
  list.push({id:list.length+1,type,name:names[type][i]||`${type} ${i+1}`,damage:0,cooldown:0});
const W=RB.weapons={list,group:[list[0],list[16],list[32]],active:0,
  init(){this.render();},
  render(){
    const el=document.getElementById('astra-card');el.innerHTML='';
    this.group.forEach((a,i)=>{const b=document.createElement('button');b.textContent=`${i+1}. ${a.name}`;
      b.className=i===this.active?'selected':'';b.onclick=()=>{this.select(i);b.blur();};el.append(b);});
  },
  select(i){this.active=i;this.render();},
  command(text){
    const [cmd,...args]=text.trim().split(/\s+/);
    if(cmd==='/hand')return `In hand: ${this.group[this.active].name}`;
    if(cmd==='/group'){
      if(args.length===3){
        const picks=args.map(n=>list[+n-1]);
        if(!picks.every(Boolean))return 'Use three numbers from 1 to 40.';
        this.group=picks;this.render();
      }
      return 'Group: '+this.group.map(a=>a.name).join(', ');
    }
    return 'Commands: /hand, /group, /group 1 17 33';
  },
  update(dt){} // Step 2: cooldowns, projectiles, damage
};
})();
