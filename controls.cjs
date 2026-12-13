async function play(p){
 const video=p.locator('video').first();
 await video.waitFor({state:'attached',timeout:30000});
 await p.waitForFunction(()=>document.querySelector('video')?.readyState>=2,null,{timeout:30000});
 const speed=p.locator('xt-speedbutton').first();
 const value=speed.locator('xt-speedvalue');
 let warning;
 for(let attempt=0;(await value.innerText()).trim()!=='2.00X';attempt++){
   if(attempt>=3)break;
   try{
   const option=speed.locator('li[data-speed="2"]');
   await option.waitFor({state:'attached',timeout:3000});
   // Use the menu's DOM events so other windows and physical pointer movement
   // cannot close it between mouseover, movement, and the click.
   await option.evaluate(e=>{
     const box=e.getBoundingClientRect();const x=box.x+5,y=box.y+5;
     e.dispatchEvent(new MouseEvent('mouseover',{bubbles:true,clientX:x,clientY:y}));
     e.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,clientX:x+5,clientY:y}));
     e.click();
   });
   await p.waitForFunction(()=>document.querySelector('xt-speedvalue')?.textContent.trim()==='2.00X',null,{timeout:3000});
   }catch(e){warning='Speed menu temporarily unavailable; continuing playback and retrying on next poll';}
 }
 if(await video.evaluate(v=>v.paused&&!v.ended))await video.evaluate(v=>v.play());
 return {menu:await value.innerText(),rate:await video.evaluate(v=>v.playbackRate),warning};
}
module.exports={play};
