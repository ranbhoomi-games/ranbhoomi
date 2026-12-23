window.RB = window.RB || {};
RB.LOKAS = ['Patal','Rasatal','Mahatal','Talatal','Sutal','Vital','Bhumi']
  .map((name,i)=>({id:i,name:name+' Lok',playable:i===0}));
RB.RATHS = [
 {name:'Laghu',desc:'2-wheel light',axles:[-12],horses:2,len:54,wid:34,speed:1.12,turn:1.2},
 {name:'Chaturanga',desc:'4-wheel heavy',axles:[-28,14],horses:4,len:72,wid:44,speed:.88,turn:.8},
 {name:'Garuda',desc:'Garuda wing',axles:[-14],horses:2,len:60,wid:36,speed:1.05,turn:1.05,deco:'wing'},
 {name:'Nandi',desc:'Nandi horn',axles:[-22,12],horses:2,len:66,wid:42,speed:.95,turn:.9,deco:'horn'},
 {name:'Surya Rath',desc:'Surya Mandal',axles:[-16],horses:3,len:62,wid:40,speed:1,turn:1,deco:'sun'}
];
RB.THEMES = [ // name, body, trim
 ['Surya Gold-Red','#a3231b','#f2bd3f'],['Neelkanth Blue-Silver','#1d3f8f','#cfd8e3'],
 ['Agni Black-Orange','#1b1512','#f27a1a'],['Vayu White-Cyan','#e9eef0','#2bc4d8'],
 ['Vana Emerald-Bronze','#146b45','#b8823b'],['Rajni Purple-Gold','#4b1f73','#e8bd5a'],
 ['Rudra Ash-Crimson','#555055','#c4162f'],['Lakshmi Pink-Gold','#a82e62','#ffd36b'],
 ['Varuna Teal-Pearl','#0e6670','#f1ead8'],['Kesari Saffron-Maroon','#e07b12','#6e1423'],
 ['Chandra Indigo-Moon','#242a5c','#dfe4ff'],['Yama Maroon-Copper','#54111a','#c9773f']
].map(([name,body,trim])=>({name,body,trim}));
RB.POVS = [
 {name:'Warrior',zoom:1.9,tilt:.8},
 {name:'Ranbhoomi',zoom:1.15,tilt:.64},
 {name:'Akash',zoom:.6,tilt:1}
];
RB.GEARS = {1:{name:'Chaal',speed:90},2:{name:'Trot',speed:170},3:{name:'Daud',speed:300}};
RB.SIZE = 4000;
