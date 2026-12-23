// Step 2: spawn Rakshas here. main.js and world.js already call update() and draw().
RB.bots={
  list:[], // {x, y, hp}
  honorCode:['Do not strike a warrior healing at a Kund','Do not strike the unarmed'],
  init(){},
  update(dt,player){},
  draw(ctx,bot,t){ctx.fillStyle='#b3261e';ctx.beginPath();ctx.arc(bot.x,bot.y,20,0,7);ctx.fill();}
};
