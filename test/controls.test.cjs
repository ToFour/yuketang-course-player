const {test}=require('node:test');
const assert=require('node:assert/strict');
const {play}=require('../controls.cjs');

// Model a menu that ignores clicks unless mouse movement preceded them.
function fixture({accept=true}={}){
 let menu='1.00X',rate=1,paused=true,moved=false,clicked=0;
 const option={waitFor:async()=>{},evaluate:async fn=>{
   const previous=global.MouseEvent;global.MouseEvent=class{constructor(type,options){this.type=type;Object.assign(this,options)}};
   let x=0;
   try{fn({getBoundingClientRect:()=>({x:10,y:10}),dispatchEvent:e=>{if(e.type==='mouseover')x=e.clientX;if(e.type==='mousemove')moved=e.clientX!==x;},click:()=>{clicked++;if(moved&&accept){menu='2.00X';rate=2;}}});}finally{global.MouseEvent=previous;}
 }};
 const video={waitFor:async()=>{},evaluate:async fn=>fn({paused,ended:false,play:async()=>{paused=false},get playbackRate(){return rate}})};
 const value={innerText:async()=>menu};
 const speed={locator:s=>s==='xt-speedvalue'?value:option};
 const p={locator:s=>({first:()=>s==='video'?video:speed}),waitForFunction:async fn=>{if(fn.toString().includes('readyState'))return;if(menu!=='2.00X')throw new Error('Menu unchanged');}};
 return {p,state:()=>({menu,rate,paused,clicked})};
}
test('menu guard accepts movement + click; playback resumes',async()=>{
 const f=fixture();const result=await play(f.p);
 assert.equal(result.menu,'2.00X');assert.equal(result.rate,2);assert.equal(f.state().paused,false);
 assert.equal(f.state().clicked,1);
});
test('a menu failure preserves playback after bounded retries',async()=>{
 const f=fixture({accept:false});const result=await play(f.p);
 assert.equal(result.menu,'1.00X');assert.equal(result.rate,1);assert.equal(f.state().paused,false);
 assert.equal(f.state().clicked,3);assert.match(result.warning,/retrying/);
});
test('repeated polling does not toggle an accepted speed',async()=>{
 const f=fixture();await play(f.p);await play(f.p);
 assert.equal(f.state().clicked,1);assert.equal(f.state().rate,2);
});
