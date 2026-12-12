/* A separate local-radius flight view (kilometres). Physical gravity/drag and visual time compression are labeled separately. */
(function(){'use strict';
let tr=null;
function start(T,cfg,tex,cloudTex,direction,pace,done){
 const P=window.UniversePhysics,b=P.bodies[cfg.id];if(!b)return false;
 if(tr)return false;
 const R=b[0]/1000,scene=new T.Scene(),camera=new T.PerspectiveCamera(72,innerWidth/innerHeight,.005,Math.max(50000,R*8));scene.background=new T.Color(0x02040b);scene.add(new T.AmbientLight(0xffffff,.35));const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(5,3,2);scene.add(light);
 const material=new T.MeshStandardMaterial({color:0xffffff,roughness:1});const globe=new T.Mesh(new T.SphereGeometry(R,128,96),material);scene.add(globe);
 const load=new T.TextureLoader();if(tex)load.load(tex,t=>{if(!tr||tr.scene!==scene){t.dispose();return;}t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,window.UniverseRuntime?.quality?.().anisotropy||8);const assign=()=>{material.map=t;material.needsUpdate=true;};if(window.UniverseQueueTextureUpload)window.UniverseQueueTextureUpload(t,assign);else assign();});
 fetch('assets/tex/hires/manifest.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(m=>{const tier=m[cfg.id]&&(window.UniverseRuntime?UniverseRuntime.selectTextureTier(m[cfg.id]):m[cfg.id]);if(tier&&!tier.exceedsHardware&&tr&&tr.scene===scene)load.load('assets/tex/hires/'+tier.file,t=>{if(!tr||tr.scene!==scene){t.dispose();return;}t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,window.UniverseRuntime?.quality?.().anisotropy||8);const assign=()=>{const old=material.map;material.map=t;material.needsUpdate=true;if(old)old.dispose();};if(window.UniverseQueueTextureUpload)window.UniverseQueueTextureUpload(t,assign);else assign();})}).catch(()=>{window.UniverseLoadIssue&&UniverseLoadIssue('Hi-res transit texture','standard texture in use')});
 const isAir=b[2]>0,cloud=isAir&&cfg.id==='earth'?new T.Mesh(new T.SphereGeometry(R+9,128,64),new T.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.65,depthWrite:false})):null;
 if(cloud){scene.add(cloud);load.load(cloudTex,t=>{if(!tr||tr.scene!==scene){t.dispose();return;}cloud.material.alphaMap=t;cloud.material.needsUpdate=true;});}
 const sky=new T.Color(cfg.sky),black=new T.Color(0x01030a);let points=new Float32Array(1500*3);for(let i=0;i<1500;i++){const z=2*((Math.sin(i*12.9898)*43758.5453)%1+1)%2-1,a=i*2.39996,r=R*4;points.set([r*Math.sqrt(Math.max(0,1-z*z))*Math.cos(a),r*z,r*Math.sqrt(Math.max(0,1-z*z))*Math.sin(a)],i*3);}const geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(points,3));const stars=new T.Points(geom,new T.PointsMaterial({color:0xffffff,size:Math.max(.8,R*.00025),transparent:true,opacity:1,depthWrite:false}));scene.add(stars);
 const entry=direction==='down',top=cfg.id==='earth'?400:Math.max(100,Math.min(400,b[3]/1000*12)),orbital=Math.sqrt(b[1]/(b[0]+top*1000));const s={h:top*1000,v:orbital,angle:.17,elapsed:0,metrics:P.atmosphere(cfg.id,top*1000,orbital)};
 // Controlled visual descent below 12 km is not a ballistic landing. Advance the drag model with independent displayed time.
 const overlay=document.getElementById('transitHud');overlay.hidden=false;
 tr={T,cfg,scene,camera,globe,stars,cloud,R,b,sky,black,entry,top,pace:Math.max(.25,pace,window.reducedMotion?3.6:0),s,t:0,done,overlay};
 return true;
}
function frame(renderer,dt){
 if(!tr)return false;const v=tr,P=window.UniversePhysics;v.t+=dt*v.pace;const length=9,k=Math.min(1,v.t/length),e=k*k*(3-2*k);
 let h=v.entry?v.top*(1-e):v.top*e;h=Math.max(.002,h);
 if(v.entry&&v.s.h>12000&&v.s.v>20){let budget=dt*v.pace*45;while(budget>0){let step=Math.min(.2,budget);P.entry(v.cfg.id,v.s,step);budget-=step;}}
 const m=v.entry?v.s.metrics:P.atmosphere(v.cfg.id,h*1000,Math.min(7600,Math.max(0,h*20)));
 const fade=v.b[2]>0?Math.exp(-h/Math.max(1,v.b[3]/1000*2)):0;
 v.scene.background.copy(v.black).lerp(v.sky,Math.min(1,fade));v.stars.material.opacity=1-Math.min(1,fade);
 if(v.cloud){v.cloud.visible=h>9.1;v.cloud.rotation.y+=dt*.001;}
 const angle=.12+(v.entry?e:1-e)*.035;
 const radial=new v.T.Vector3(Math.sin(angle),.28,Math.cos(angle)).normalize();v.camera.position.copy(radial).multiplyScalar(v.R+h);v.camera.up.copy(radial);
 const tang=new v.T.Vector3(1,0,0).cross(radial).normalize();v.camera.lookAt(v.camera.position.clone().addScaledVector(tang,1).addScaledVector(radial,-(.12+.45*Math.min(1,h/50))));
 v.camera.aspect=innerWidth/innerHeight;v.camera.updateProjectionMatrix();
 const read=document.getElementById('transitMetrics');const readTxt=v.cfg.name+'\n'+h.toFixed(h<10?2:1)+' km altitude\nlocal gravity '+(P.gravity(v.cfg.id,h*1000)/P.G0).toFixed(2)+' g';if(read._txt!==readTxt){read._txt=readTxt;read.textContent=readTxt;}
 /* No burning-fire reentry effect (2026-12-10): the old full-screen
    orange fire glow overlay painted over the entry is deleted — the
    descent shows the real sky fading in and the altitude readout,
    nothing else. */
 const physEl=document.getElementById('transitPhysics');const physTxt=v.entry?'Entry dynamics: '+(v.s.v/1000).toFixed(2)+' km/s · '+m.load.toFixed(2)+' g drag · '+(m.heat/1000).toFixed(0)+' kW/m² estimated heating':'Powered ascent · altitude and curvature to scale';if(physEl._txt!==physTxt){physEl._txt=physTxt;physEl.textContent=physTxt;}
 renderer.render(v.scene,v.camera);
 if(k>=1){tr=null;v.overlay.hidden=true;v.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();if(o.material.alphaMap)o.material.alphaMap.dispose();o.material.dispose();}});v.done();}
 return true;
}
window.UniverseTransit={start,frame,active:()=>!!tr};
})();