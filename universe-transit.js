/* A separate local-radius flight view (kilometres). Physical gravity/drag and visual time compression are labeled separately. */
(function(){'use strict';
let tr=null;
function start(T,cfg,tex,cloudTex,direction,pace,done){
 const P=window.UniversePhysics,b=P.bodies[cfg.id];if(!b)return false;
 if(tr)return false;
 const R=b[0]/1000,scene=new T.Scene(),camera=new T.PerspectiveCamera(72,innerWidth/innerHeight,.005,Math.max(50000,R*8));scene.background=new T.Color(0x02040b);scene.add(new T.AmbientLight(0xffffff,.35));const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(5,3,2);scene.add(light);
 const material=new T.MeshStandardMaterial({color:0xffffff,roughness:1});const _seg=window.UniverseRuntime?.constrained?96:128;const globe=new T.Mesh(new T.SphereGeometry(R,_seg,_seg*3/4),material); /* batch180 */scene.add(globe);
 const load=new T.TextureLoader();
 /* Polish23: transit globe/hires/cloud decodes through the
  * bounded queue (was three direct parallel TextureLoader loads
  * on Observation teleport/fly entry). */
 const queued=(url,prio)=>window.UniverseRuntime?UniverseRuntime.queueTexture(()=>new Promise((ok,bad)=>load.load(url,ok,undefined,bad)),prio):new Promise((ok,bad)=>load.load(url,ok,undefined,bad));
 /* batch70: base/hires/cloud through the shared registry — same URL
  * already resident for globe/destination was decoded+uploaded a
  * second time (~64 MiB duplicate peak on phone). Release refs on
  * replace/exit, never dispose a texture another owner holds. */
 const queuedShared=(url,prio)=>window.UniverseRuntime?.sharedTextures?UniverseRuntime.sharedTextures.acquire(url,'transit',()=>queued(url,prio)):queued(url,prio);
 const releaseTex=t=>{if(!t)return;if(window.UniverseRuntime?.sharedTextures)UniverseRuntime.sharedTextures.release(t,'transit');else t.dispose();};
 if(tex)queuedShared(tex,window.UniverseRuntime?.BASE_TEX_PRIORITY.approach??1).then(t=>{if(!tr||tr.scene!==scene){releaseTex(t);return;}t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,window.UniverseRuntime?.quality?.().anisotropy||8);const assign=()=>{material.map=t;material.needsUpdate=true;};if(window.UniverseQueueTextureUpload)window.UniverseQueueTextureUpload(t,assign);else assign();}).catch(()=>{});
 fetch('assets/tex/hires/manifest.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(m=>{const tier=m[cfg.id]&&(window.UniverseRuntime?UniverseRuntime.selectTextureTier(m[cfg.id]):m[cfg.id]);if(tier&&!tier.exceedsHardware&&tr&&tr.scene===scene)queuedShared('assets/tex/hires/'+tier.file,window.UniverseRuntime?.BASE_TEX_PRIORITY.hires??30).then(t=>{if(!tr||tr.scene!==scene){releaseTex(t);return;}t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,window.UniverseRuntime?.quality?.().anisotropy||8);const assign=()=>{const old=material.map;material.map=t;material.needsUpdate=true;if(old)releaseTex(old);};if(window.UniverseQueueTextureUpload)window.UniverseQueueTextureUpload(t,assign);else assign();}).catch(()=>{window.UniverseLoadIssue&&UniverseLoadIssue('Hi-res transit texture','standard texture in use')})}).catch(()=>{window.UniverseLoadIssue&&UniverseLoadIssue('Hi-res transit texture','standard texture in use')});
 const isAir=b[2]>0,cloud=isAir&&cfg.id==='earth'?new T.Mesh(new T.SphereGeometry(R+6.5,128,64) /* batch178 one cloud altitude */,new T.MeshLambertMaterial({color:0xf7f8fa,emissive:0x1a2028,transparent:true,opacity:.90,depthWrite:false}) /* batch179 lit clouds */):null;
 if(cloud){scene.add(cloud);queuedShared(cloudTex,window.UniverseRuntime?.BASE_TEX_PRIORITY.approach??1).then(t=>{if(!tr||tr.scene!==scene){releaseTex(t);return;}cloud.material.alphaMap=t;cloud.material.needsUpdate=true;}).catch(()=>{});}
 const sky=new T.Color(cfg.sky),black=new T.Color(0x01030a);
 /* Polish28 fake removal: 1,500 hash-random points stood in for the
    sky here — invented stars at invented positions, against the
    standing rule (real HYG catalogue or dark). Deleted; the transit
    background fades black-to-sky with altitude and nothing else. */
 const stars=null;
 const entry=direction==='down',top=cfg.id==='earth'?400:Math.max(100,Math.min(400,b[3]/1000*12)),orbital=Math.sqrt(b[1]/(b[0]+top*1000));const s={h:top*1000,v:orbital,angle:.17,elapsed:0,metrics:P.atmosphere(cfg.id,top*1000,orbital)};
 // Controlled visual descent below 12 km is not a ballistic landing. Advance the drag model with independent displayed time.
 const overlay=document.getElementById('transitHud');if(overlay)overlay.hidden=false;
 tr={T,cfg,scene,camera,globe,stars,cloud,R,b,sky,black,entry,top,releaseTex,pace:Math.max(.25,pace,window.reducedMotion?3.6:0),s,t:0,done,overlay};
 return true;
}
function frame(renderer,dt){
 if(!tr)return false;const v=tr,P=window.UniversePhysics;v.t+=dt*v.pace;const length=9,k=Math.min(1,v.t/length),e=k*k*(3-2*k);
 let h=v.entry?v.top*(1-e):v.top*e;h=Math.max(.002,h);
 if(v.entry&&v.s.h>12000&&v.s.v>20){let budget=dt*v.pace*45;while(budget>0){let step=Math.min(.2,budget);P.entry(v.cfg.id,v.s,step);budget-=step;}}
 const m=v.entry?v.s.metrics:P.atmosphere(v.cfg.id,h*1000,Math.min(7600,Math.max(0,h*20)));
 const fade=v.b[2]>0?Math.exp(-h/Math.max(1,v.b[3]/1000*2)):0;
 v.scene.background.copy(v.black).lerp(v.sky,Math.min(1,fade));
 if(v.cloud){v.cloud.visible=h>6.6;v.cloud.rotation.y+=dt*.001;}
 const angle=.12+(v.entry?e:1-e)*.035;
 const radial=new v.T.Vector3(Math.sin(angle),.28,Math.cos(angle)).normalize();v.camera.position.copy(radial).multiplyScalar(v.R+h);v.camera.up.copy(radial);
 const tang=new v.T.Vector3(1,0,0).cross(radial).normalize();v.camera.lookAt(v.camera.position.clone().addScaledVector(tang,1).addScaledVector(radial,-(.12+.45*Math.min(1,h/50))));
 v.camera.aspect=innerWidth/innerHeight;v.camera.updateProjectionMatrix();
 const read=document.getElementById('transitMetrics');const gLocal=P.gravity(v.cfg.id,h*1000);const readTxt=v.cfg.name+'\n'+h.toFixed(h<10?2:1)+' km altitude\nlocal gravity '+gLocal.toPrecision(3)+' m/s² ('+(gLocal/P.G0).toPrecision(3)+' g)';if(read&&read._txt!==readTxt){read._txt=readTxt;read.textContent=readTxt;}
 /* No burning-fire reentry effect (2026-12-10): the old full-screen
    orange fire glow overlay painted over the entry is deleted — the
    descent shows the real sky fading in and the altitude readout,
    nothing else. */
 const physEl=document.getElementById('transitPhysics');const physTxt=v.entry?(v.s.h>12000?'Entry dynamics: '+(v.s.v/1000).toFixed(2)+' km/s · '+m.load.toFixed(2)+' g drag · '+(m.heat/1000).toFixed(0)+' kW/m² estimated heating':'Controlled descent below 12 km — visual approach, not ballistic entry dynamics'):'Powered ascent · altitude and curvature to scale';if(physEl&&physEl._txt!==physTxt){physEl._txt=physTxt;physEl.textContent=physTxt;}
 renderer.render(v.scene,v.camera);
 if(k>=1){tr=null;if(v.overlay)v.overlay.hidden=true;v.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)(v.releaseTex||(t=>t.dispose()))(o.material.map);if(o.material.alphaMap)(v.releaseTex||(t=>t.dispose()))(o.material.alphaMap); /* batch70 shared release */o.material.dispose();}});v.done();}
 return true;
}
window.UniverseTransit={start,frame,active:()=>!!tr};
})();