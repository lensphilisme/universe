import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const r=f=>fs.readFileSync(f,'utf8');
test('stamp 78 + generated bundles fresh',()=>{for(const f of['universe-build.js','index.html','simulation.html','observation.html','tools/shell.html'])assert.ok(r(f).includes('2026-12-23-deep-local-186'),f);
 for(const f of['app.js','simulation-app.js','observation-app.js']){assert.ok(r(f).includes('isDataOnlyCraft'),f);assert.ok(!/\.dataOnly/.test(r(f)),f+' dead dataOnly read');}});
test('worker/lazy versioning single path',()=>{const files=fs.readdirSync('.').filter(f=>f.endsWith('.js')&&!['simulation-app.js','observation-app.js'].includes(f));
 for(const f of files){const s=r(f);if(s.includes('new Worker'))assert.ok(s.includes('versionedUrl'),f);assert.ok(!/'2026-12-19-deep-local-41'/.test(s),f);}
 assert.match(r('universe-build.js'),/function versionedUrl/);assert.match(r('vercel.json'),/mjs/);});
test('surfBasis null guard + altaz normalize + pitch wrap',()=>{const s=r('app.js');
 assert.match(s,/if\(!Number\.isFinite\(ms\)\|\|\(id!=='earth'&&!SURF_SPIN\[id\]\)\)return null/);
 assert.match(s,/eqVec=\[eqVec\[0\]\/_el/);assert.match(s,/c\.pitch=_kind==='cabin'/); /* deep-local-114 kind resolved once */});
test('eye sync + observer reset + cinematic generation',()=>{const s=r('app.js'),c=r('universe-cinematic.js');
 assert.match(s,/function syncDestinationEyeStop/);assert.ok((s.match(/syncDestinationEyeStop\(/g)||[]).length>=8);
 assert.match(s,/startObserverTransit[\s\S]{0,200}observerCam=\{yaw:0/);
 assert.match(c,/cinematicReady=hdrOk&&detailOk/);assert.ok(!/releaseLiveEnvironment/.test(c),'env release deleted (157)');assert.match(c,/t\.channel=normalMap\.channel/);});
test('dead helpers deleted',()=>{assert.ok(!r('app.js').includes('magnitudeFlux'));assert.ok(!r('universe-guidance.js').includes('moonRateOf'));assert.ok(!/function airState\(/.test(r('universe-falcon.js')));});
test('observer parallel transport: seed identical, pole-safe continuity',async()=>{
 const Cam=(await import('../universe-launch-cam.js')).default||globalThis.UniverseLaunchCam;
 const up=[0,1,0],chord=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 /* Seed sightline bit-identical to deep-local-62 spherical look,
    screen-up unit and perpendicular, incl. both poles. */
 for(const [b,u,y,p] of [[[0,-1,0],up,.7,.3],[[1,0,0],up,-.5,.2],[[.2,-.9,.39],up,2,-.4],[[0,1,0],up,-1.2,.5],[[.3,.4,.5],[0,0,1],1,-2]]){
  const out=[0,0,0],ou=[0,0,0];
  assert.equal(Cam.observerTransportLookInto({},b,u,y,p,out,ou,'k'),out);
  assert.equal(chord(out,Cam.observerLookDir(b,u,y,p)),0);
  assert.ok(Math.abs(Math.hypot(...ou)-1)<1e-12&&Math.abs(ou.reduce((a,v,i)=>a+v*out[i],0))<1e-12);
 }
 /* Base sweeping through either pole at fixed yaw/pitch: old
    formula jumped 0.59 chord in one 0.001 rad step (e flip +
    asin cusp); transported look and screen-up move ~step size,
    and angle(look,base) is preserved exactly. */
 for(const sgn of [1,-1]){
  const s={};let prev=null,prevUp=null,maxJump=0,ang0=null;
  for(let eps=-0.5;eps<=0.5001;eps+=0.001){
   const b=[Math.sin(eps),sgn*Math.cos(eps),0],out=[0,0,0],ou=[0,0,0];
   Cam.observerTransportLookInto(s,b,up,0.7,0.3,out,ou,'k');
   const ang=Math.acos(Math.max(-1,Math.min(1,out.reduce((a,v,i)=>a+v*b[i],0))));
   if(ang0===null)ang0=ang;assert.ok(Math.abs(ang-ang0)<1e-9,'angle preserved '+sgn);
   if(prev)maxJump=Math.max(maxJump,chord(out,prev),chord(ou,prevUp));
   prev=out;prevUp=ou;
  }
  assert.ok(maxJump<0.002,'pole '+sgn+' max jump '+maxJump);
 }
 /* Pitch through the zenith pole is continuous, and at the pole
    yaw rotates screen-up (roll) instead of being dropped. */
 {const s={};let prev=null,prevUp=null,maxJump=0;
  for(let p=0;p<=Math.PI;p+=0.001){const out=[0,0,0],ou=[0,0,0];
   Cam.observerTransportLookInto(s,[1,0,0],up,0.9,p,out,ou,'k');
   if(prev)maxJump=Math.max(maxJump,chord(out,prev),chord(ou,prevUp));prev=out;prevUp=ou;}
  assert.ok(maxJump<0.002,'pitch pole jump '+maxJump);
  const o1=[0,0,0],u1=[0,0,0],o2=[0,0,0],u2=[0,0,0];
  Cam.observerTransportLookInto(s,[1,0,0],up,0,Math.PI/2,o1,u1,'k');
  Cam.observerTransportLookInto(s,[1,0,0],up,1,Math.PI/2,o2,u2,'k');
  assert.ok(chord(o1,o2)<1e-12&&chord(u1,u2)>0.9,'yaw is roll at pole');}
 /* Artificial up flip after seeding cannot snap the sightline. */
 {const s={},a=[0,0,0],b=[0,0,0];
  Cam.observerTransportLookInto(s,[0,0.99,0.141],up,0.5,0.2,a,null,'k');
  Cam.observerTransportLookInto(s,[0,0.99,0.141],[0,0,1],0.5,0.2,b,null,'k');
  assert.equal(chord(a,b),0);}
 /* Inverse solver round-trips in the transported frame after the
    base has moved; key change reseeds to the spherical look. */
 {const s={};Cam.observerTransportLookInto(s,[1,0,0],up,0,0,[0,0,0],null,'k');
  const base=[0,0.01,1],want=[0.2,0.9,0.39],wn=want.map(x=>x/Math.hypot(...want));
  const sol=Cam.transportLookFromDirection(s,want,base,up,'k'),out=[0,0,0];
  Cam.observerTransportLookInto(s,base,up,sol.yaw,sol.pitch,out,null,'k');
  assert.ok(chord(out,wn)<1e-12,'inverse round-trip');
  Cam.observerTransportLookInto(s,base,up,0.5,0.2,out,null,'other');
  assert.equal(chord(out,Cam.observerLookDir(base,up,0.5,0.2)),0,'key reseed');}
 /* Antipodal base jump and degenerate inputs stay finite. */
 {const s={},out=[0,0,0],ou=[0,0,0];
  Cam.observerTransportLookInto(s,[1,0,0],up,.5,.2,out,ou,'k');
  Cam.observerTransportLookInto(s,[-1,0,0],up,.5,.2,out,ou,'k');
  assert.ok(out.every(Number.isFinite)&&ou.every(Number.isFinite));
  Cam.observerTransportLookInto(s,[0,0,0],[0,0,0],NaN,Infinity,out,ou,'k2');
  assert.ok(out.every(Number.isFinite)&&ou.every(Number.isFinite));}
 /* Wiring: transport every destination frame (centred included),
    transported screen-up, handoff solver seeds the flown object. */
 const app=r('app.js');
 assert.ok(app.includes("observerTransportLookInto(_obsState,_destBaseArr,_destUpArr,_obsState.yaw,_obsState.pitch,_destLookArr,_destCamUpArr,view.id+':'+(view.horizonDirection?'h':'c'))"));
 assert.match(app,/worldCamera\.up\.set\(_destCamUpArr\[0\]/);
 assert.match(app,/transportLookFromDirection\(_hv\.lookOrbit,_desired\.toArray\(\),_base\.toArray\(\),_up0,'earth:c'\)/);
 assert.ok(!app.includes('if(_obsState&&(_obsState.yaw||_obsState.pitch'),'transport not gated on drag');
});
