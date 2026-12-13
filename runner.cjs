const {connect}=require('./connect.cjs');
const fs=require('node:fs');
const path=require('node:path');
const readline=require('node:readline');
let running=false, browser, pages;
const courseURL=process.env.COURSE_URL;
if(!courseURL)throw new Error('Set COURSE_URL to the course video URL before starting');
const course=new URL(courseURL);
if(!/^https?:$/.test(course.protocol)||!course.pathname.includes('/video/'))throw new Error('COURSE_URL must be a course video page');
const coursePrefix=course.origin+course.pathname.split('/video/')[0]+'/video/';
const log=(event,data={})=>{const line=JSON.stringify({time:new Date().toISOString(),event,...data});console.log(line);fs.appendFileSync(path.join(__dirname,'progress.jsonl'),line+'\n');};
async function inventory(p){return p.locator('.leaf-item').evaluateAll(es=>es.map(e=>({title:e.querySelector('.leaf-item-title')?.textContent.trim(),type:e.querySelector('.leaf-item-tag')?.textContent.trim(),status:e.querySelector('.leaf-item-status')?.innerHTML,classes:e.className})));}
async function status(p){return {url:p.url(),videos:await p.locator('video').evaluateAll(vs=>vs.map(v=>({time:v.currentTime,duration:v.duration,paused:v.paused,ended:v.ended,rate:v.playbackRate,error:v.error?.code}))),tail:(await p.locator('body').innerText()).split('考核截止时间：').pop()?.split('讨论区')[0].slice(0,200)};}
async function inspect(){for(let i=0;i<pages.length;i++)log('inspect',{worker:i,status:await status(pages[i]),inventory:await inventory(pages[i])});}
// Queue and selectors are supplied only after inspecting the live DOM.
async function play(p){
  delete require.cache[require.resolve('./controls.cjs')];
  return require('./controls.cjs').play(p);
}
async function run(queue){
  if(running)throw new Error('Already running');
  running=true;
  const pending=queue.slice();const claimed=new Set();
  await Promise.all(pages.map(async(p,worker)=>{
    let title=null,previous=-1,stalled=0;
    while(running){
      try{
        const s=await status(p);const v=s.videos[0];
        if(v&&v.ended&&s.tail.includes('已完成')){
          if(title)log('completed',{worker,title});
          title=null;
        }
        if(!title){
          title=pending.shift();
          if(!title){log('worker-finished',{worker});break;}
          if(claimed.has(title))throw new Error('Duplicate queue item');
          claimed.add(title);
          await p.locator('.leaf-item').filter({has:p.locator('.leaf-item-title').filter({hasText:title})}).filter({has:p.locator('.leaf-item-tag',{hasText:'视频'})}).first().click();
          await p.waitForFunction(t=>document.querySelector('.leaf-item.is-active .leaf-item-title')?.textContent.trim()===t,title,{timeout:30000});
          await p.locator('video').first().waitFor({state:'attached',timeout:30000});
          previous=-1;stalled=0;log('opened',{worker,title});
        }
        const speed=await play(p);log('speed',{worker,...speed});
        const now=await status(p);log('progress',{worker,title,...now});
        const t=now.videos[0]?.time;
        stalled=t===previous?stalled+1:0;previous=t;
        if(stalled>=6){log('needs-attention',{worker,title,reason:'No progress for 60 seconds'});break;}
      }catch(e){log('worker-error',{worker,title,error:e.message});break;}
      await new Promise(r=>setTimeout(r,10000));
    }
  }));running=false;log('run-ended',{remaining:pending});
}
(async()=>{
 browser=await connect();
 pages=browser.contexts().flatMap(c=>c.pages()).filter(p=>p.url().startsWith(coursePrefix));
 log('connected',{pages:pages.length});if(!pages.length)throw new Error('No matching course video tab found');await inspect();
 if(process.argv.includes('--auto')){
   const inv=await inventory(pages[0]);
   const active=await Promise.all(pages.map(p=>p.locator('.leaf-item.is-active .leaf-item-title').innerText()));
   const queue=[...new Set(active.filter(t=>inv.some(x=>x.title===t&&x.type==='视频'&&!x.status.includes('icon-yuanquangou-mianzhuang'))))];
   queue.push(...inv.filter(x=>x.type==='视频'&&!x.status.includes('icon-yuanquangou-mianzhuang')&&!queue.includes(x.title)).map(x=>x.title));
   // Preserve original page order; sort comparators must not read a mutating array.
   run(queue).catch(e=>log('error',{error:e.message}));
 }
 const rl=readline.createInterface({input:process.stdin});
 for await(const line of rl){try{const cmd=JSON.parse(line);if(cmd.action==='inspect')await inspect();else if(cmd.action==='probe'){for(const p of pages.filter(p=>!p.isClosed()))log('probe',await play(p));}else if(cmd.action==='run')run(cmd.queue).catch(e=>log('error',{error:e.message}));else if(cmd.action==='stop')running=false;else if(cmd.action==='exit'){running=false;break;}}catch(e){log('error',{error:e.message});}}
 await browser.close();
})().catch(e=>{log('fatal',{error:e.message});process.exitCode=1});
