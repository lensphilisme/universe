// Fast layout regression. The separate browser-flight-route test exercises WebGL.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
let browser;
(async()=>{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 const page=await browser.newPage({hasTouch:true,isMobile:true});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.setContent(fs.readFileSync('simulation.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]+>/gi,''));
 await page.addStyleTag({path:'style.css'});
 for(const id of ['draco','physics','vehicles','heavy','walkthrough'])await page.addScriptTag({path:'universe-'+id+'.js'});
 await page.evaluate(()=>{document.body.className='entry-simulation sim-clock-context launching';UniverseWalkthrough.open(0)});
 for(const [width,height] of [[320,568],[375,640],[640,375],[568,320],[844,390],[1280,720]]){
  await page.setViewportSize({width,height});
  const counts=await page.evaluate(()=>{
   const w=UniverseWalkthrough,issues=[];let cards=0;
   const inspect=(id,i)=>{
    const el=document.getElementById(id),r=el.getBoundingClientRect();
    if(r.top<-.1||r.left<-.1||r.bottom>innerHeight+.1||r.right>innerWidth+.1||
      el.scrollHeight>el.clientHeight+1||el.scrollWidth>el.clientWidth+1)
     issues.push([id,i,el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth]);
   };
   for(let i=0;i<w.steps;i++){
    w.show(i);inspect('wtSheet',i);
    const step=document.querySelector('#wtBody .wt-step:not([hidden])');
    if(!step||!step.offsetHeight)issues.push(['empty step',i]);
    for(const btn of step.querySelectorAll('.wt-i')){
     if(!btn.offsetWidth)continue;
     btn.click();inspect('wtInfo',i);
     const desc=document.getElementById('wtInfoScience').innerText;
     if(!desc||/NaN|undefined/.test(desc))issues.push(['bad teaching card',i,desc.slice(0,50)]);
     document.getElementById('wtInfoClose').click();cards++;
    }
   }
   return {issues,cards};
  });
  console.log(width,height,JSON.stringify(counts));errors.push(...counts.issues);
  assert.ok(counts.cards>=30);
 }
 assert.deepEqual(errors,[]);
})().catch(e=>{console.error(e.stack);process.exitCode=1}).finally(()=>browser?.close());
