/* Picker-only entry script (deep-local-52 Stage E): hero ring + choice state. No app/world code. */
/* Hero ring (owner 2026-12-14, reference design language): one enormous
   animated plasma ring dominates the viewport; everything else is cut.
   Canvas 2D only — no WebGL, no image downloads. DPR capped, mobile
   frame-throttled, pauses when hidden or once a mode is chosen, and
   reduced-motion draws a single static ring. */
(function(){
 var cv=document.getElementById('entryHeroCanvas');if(!cv||!cv.getContext)return;
 var ctx=cv.getContext('2d'),picker=document.getElementById('entryPicker');
 var reduced=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 var W=0,H=0,cx=0,cy=0,R=0,stars=[],raf=0,last=0,t0=performance.now(),px=0,py=0,tx=0,ty=0;
 function size(){
  var dpr=Math.min(window.devicePixelRatio||1,innerWidth<700?1.5:2);
  W=innerWidth;H=innerHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
  cv.style.width=W+'px';cv.style.height=H+'px';ctx.setTransform(dpr,0,0,dpr,0,0);
  cx=W/2;cy=H*0.5;R=Math.min(H*0.47,Math.max(W,H)*0.44);
  stars=[];var n=Math.round(Math.min(190,W*H/9000));
  for(var i=0;i<n;i++)stars.push({x:Math.random()*W,y:Math.random()*H,r:Math.random()*1.3+0.3,p:Math.random()*6.28,c:Math.random()<0.18?'#93c5fd':(Math.random()<0.1?'#fca5a5':'#e2e8f0')});
 }
 /* deep-local-93: a NaN progress fraction made every ring
    coordinate NaN (ring vanished); clamp to a real 0..1. */
 function entryFrac(){var f=Number(window.__entryFrac);return Number.isFinite(f)?Math.max(0,Math.min(1,f)):0;}
 function gradient(){
  if(!ctx.createConicGradient)return '#38bdf8';
  var g=ctx.createConicGradient(-Math.PI/2,cx+px,cy+py-entryFrac()*H*0.055);
  g.addColorStop(0,'#ff5a3c');g.addColorStop(0.14,'#ff2e63');g.addColorStop(0.3,'#a855f7');
  g.addColorStop(0.46,'#6366f1');g.addColorStop(0.58,'#0ea5e9');g.addColorStop(0.68,'#22d3ee');
  g.addColorStop(0.8,'#2563eb');g.addColorStop(0.92,'#c084fc');g.addColorStop(1,'#ff5a3c');
  return g;
 }
 function draw(now){
  var t=(now-t0)/1000;
  /* Polish36: ring rises with REAL measured shell progress
     (watchdog load-event fraction; 0 until resources land). */
  var rise=entryFrac()*H*0.055;
  ctx.fillStyle='#010208';ctx.fillRect(0,0,W,H);
  for(var i=0;i<stars.length;i++){var s=stars[i];
   ctx.globalAlpha=reduced?0.75:0.35+0.55*Math.abs(Math.sin(t*0.7+s.p));
   ctx.fillStyle=s.c;ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,6.2832);ctx.fill();}
  ctx.globalAlpha=1;
  var grad=gradient(),strands=W<700?64:96,seg=170;
  ctx.lineCap='round';
  for(var pass=0;pass<3;pass++){
   ctx.strokeStyle=grad;
   ctx.lineWidth=pass===0?R*0.055:(pass===1?1.6:0.8);
   ctx.globalAlpha=pass===0?0.05:(pass===1?0.5:0.85);
   ctx.globalCompositeOperation=pass===0?'source-over':'lighter';
   var count=pass===0?10:strands;
   for(var k=0;k<count;k++){
    var off=(k/(count-1)-0.5)*R*0.085,ph=k*1.618,fr=3+(k%5);
    ctx.beginPath();
    for(var j=0;j<=seg;j++){
     var a=j/seg*6.28318;
     var wob=Math.sin(a*fr+ph+t*0.55)*R*0.016+Math.sin(a*7-ph*2-t*0.9)*R*0.009+Math.sin(a*13+ph+t*1.4)*R*0.004;
     var r=R+off+wob,x=cx+px+Math.cos(a)*r,y=cy+py-rise+Math.sin(a)*r;
     if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.stroke();
   }
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  /* soft inner vignette so centred type stays readable over filaments */
  var v=ctx.createRadialGradient(cx+px,cy+py-rise,R*0.1,cx+px,cy+py-rise,R*0.92);
  v.addColorStop(0,'rgba(1,2,8,0.55)');v.addColorStop(0.72,'rgba(1,2,8,0.28)');v.addColorStop(1,'rgba(1,2,8,0)');
  ctx.fillStyle=v;ctx.beginPath();ctx.arc(cx+px,cy+py-rise,R*0.92,0,6.2832);ctx.fill();
 }
 function frame(now){
  raf=requestAnimationFrame(frame);
  if(document.hidden||!picker||picker.style.display==='none'||!document.body.contains(picker)){cancelAnimationFrame(raf);raf=0;return;}
  var minGap=W<700?33:16; /* ~30fps phone, ~60fps desktop */
  if(now-last<minGap)return;last=now;px+=(tx-px)*0.06;py+=(ty-py)*0.06;draw(now);
 }
 size();draw(performance.now());
 if(!reduced)raf=requestAnimationFrame(frame);
 addEventListener('resize',function(){size();draw(performance.now());});
 if(!reduced){ /* subtle scroll/drag/pointer parallax, lerped in frame */
  addEventListener('pointermove',function(e){if(!innerWidth||!innerHeight)return;tx=(e.clientX/innerWidth-0.5)*22;ty=(e.clientY/innerHeight-0.5)*16;},{passive:true}); /* deep-local-93: zero viewport banked NaN parallax forever (lerp never recovers) */
  addEventListener('wheel',function(e){if(Number.isFinite(e.deltaY))ty=Math.max(-18,Math.min(18,ty+e.deltaY*0.02));},{passive:true}); /* deep-local-93: NaN delta poisoned parallax */
  addEventListener('touchmove',function(e){var t=e.touches&&e.touches[0];if(t&&innerWidth&&innerHeight){tx=(t.clientX/innerWidth-0.5)*22;ty=(t.clientY/innerHeight-0.5)*16;}},{passive:true});
 }
 document.addEventListener('visibilitychange',function(){
  if(!document.hidden&&!reduced&&!raf&&document.body.contains(picker)&&picker.style.display!=='none')raf=requestAnimationFrame(frame);});
})();
(function(){document.querySelectorAll('.entry-choice').forEach(function(a){try{var u=new URL(a.getAttribute('href'),location.href);u.search=location.search;/* deep-local-89 tranche A: never forward a resume param naming the OTHER world (index.html?resume=simulation + Observation tap used to land on observation.html?resume=simulation; the lock refused it, but the URL must not even ask). QA params forward as-is: the locked page pins choose(lock) regardless. */var _target=u.pathname.split('/').pop().replace('.html','');if(u.searchParams.get('resume')&&u.searchParams.get('resume')!==_target)u.searchParams.delete('resume');if(window.UniverseBuild?.stamp)u.searchParams.set('build',UniverseBuild.stamp);u.hash=location.hash;a.href=u.pathname.split('/').pop()+u.search+u.hash;}catch(e){} a.addEventListener('click',function(){document.querySelectorAll('.entry-choice').forEach(function(x){x.setAttribute('aria-pressed',x===a?'true':'false')});});});})();
