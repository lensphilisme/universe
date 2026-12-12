import test from 'node:test';
import assert from 'node:assert/strict';
import R from '../universe-runtime.js';
test('adaptive quality uses hysteresis and keeps full quality available',()=>{const c=R.controller(false);for(let i=1;i<=4;i++)c.sample(15,i*1000);assert.equal(c.get().name,'balanced');for(let i=5;i<=8;i++)c.sample(15,i*1000);assert.equal(c.get().name,'low');for(let i=9;i<=17;i++)c.sample(55,i*1000);assert.equal(c.get().name,'balanced');assert.equal(c.sample(10,18000,false).name,'high');});
test('warp cap never changes integration step or permits unbounded catch-up',()=>{assert.equal(R.boundedStep(60,24),2.4000000000000004);assert.equal(R.boundedStep(.016,24),.016);assert.equal(R.boundedStep(-1,24),0);});
test('persistent cache scope is restricted to public terrain',()=>{assert.equal(R.eligible('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/2/1/1.png'),true);assert.equal(R.eligible('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/2/1/1.jpg'),true);assert.equal(R.eligible('https://example.com/private'),false);});

test('GPU frame gate never waits synchronously and releases a pending fence on navigation',()=>{let status=1,deletes=0,flushes=0;const gl={SYNC_GPU_COMMANDS_COMPLETE:3,TIMEOUT_EXPIRED:1,fenceSync:()=>({}),clientWaitSync:(f,flags,timeout)=>{assert.equal(timeout,0);return status;},deleteSync:()=>deletes++,flush:()=>flushes++};const gate=R.createGPUFrameGate();assert.equal(gate.ready(gl),true);gate.submitted(gl);assert.equal(flushes,1);assert.equal(gate.ready(gl),false);assert.equal(gate.report().skipped,1);status=2;assert.equal(gate.ready(gl),true);assert.equal(deletes,1);gate.submitted(gl);gate.reset();assert.equal(deletes,2);assert.equal(gate.report().pending,false);assert.equal(gate.ready({}),true);});

test('terrain persistence exposes a bounded pending write budget',()=>{const c=R.report().cache;assert.equal(c.pendingCacheWrites,0);assert.ok(c.maxPendingCacheWrites>=1&&c.maxPendingCacheWrites<=4);});

test('predictive paging requires a recent approach toward visible size',()=>{assert.ok(R.prefetchScore({pixels:.2,at:1000},.5,1500)>1.25);assert.equal(R.prefetchScore({pixels:.5,at:1000},.2,1500),0);assert.equal(R.prefetchScore({pixels:.2,at:1000},.5,5000),0);assert.equal(R.prefetchScore({pixels:.02,at:1000},.1,1500),0);assert.equal(R.prefetchScore({pixels:.4,at:1000},.5,1500),0);});

test('shader warmup limits work and never overlaps compilation or runs while flying',async()=>{let calls=0,finish,allowed=false;const renderer={getContext:()=>({getExtension:()=>({})}),compileAsync(){calls++;return new Promise(r=>finish=r);}};const objects=Array.from({length:20},()=>({material:{},geometry:{},children:[]}));const w=R.createShaderWarmup(renderer,{}, {},objects,()=>allowed);assert.equal(w.report().queued,12);w.pump();assert.equal(calls,0);allowed=true;w.pump();w.pump();await Promise.resolve();assert.equal(calls,1);finish();await new Promise(r=>setTimeout(r,0));assert.equal(w.report().compiled,1);assert.equal(w.report().queued,11);});

test('adaptive render resolution lowers only after sustained slow frames and recovers gradually',()=>{const g=R.createResolutionGovernor();assert.equal(g.get(),1);for(let i=0;i<=3;i++)g.sample(15,i*1000);assert.equal(g.get(),.85);for(let i=4;i<=10;i++)g.sample(15,i*1000);assert.equal(g.get(),.65);for(let i=11;i<=20;i++)g.sample(55,i*1000);assert.equal(g.get(),.75);assert.equal(g.sample(10,21000,false),1);});

test('shadow cadence reuses stationary maps and immediately refreshes on motion or lighting changes',()=>{const g=R.createShadowCadence();assert.equal(g.sample(0),true);assert.equal(g.sample(16),false);assert.equal(g.sample(249),false);assert.equal(g.sample(250),true);assert.equal(g.sample(251,{moving:true,tier:'low'}),true);assert.equal(g.sample(300,{moving:true,tier:'low'}),false);assert.equal(g.sample(301,{moving:true,tier:'low',invalidate:true}),true);assert.equal(g.sample(302,{auto:false}),true);assert.equal(g.sample(303,{auto:false}),true);assert.equal(g.report().reuses,3);});

test('atmosphere lookup retains reference optical depth within numerical tolerance',async()=>{const {default:A}=await import('../universe-physical-atmosphere.js');const p=A.profiles.earth,R=6371,table=A.opticalDepthTable(R,p);for(const h of [0,1,5,12,30,60,99])for(const f of [.01,.1,.4,.8,1]){const horizon=-Math.sqrt(Math.max(0,1-(R/(R+h))**2)),mu=horizon+(1-horizon)*f,ref=A.lightOpticalDepth(R,p,h,mu),got=A.sampleOpticalDepth(table,R,p,h,mu);for(let i=0;i<2;i++)assert.ok(Math.abs(got[i]-ref[i])<=.06*Math.max(1,ref[i]),[h,mu,i,ref[i],got[i]].join(' '));}assert.equal(A.sampleOpticalDepth(table,R,p,1,-1)[0],1e6);});

test('severe foreground stalls trigger immediate bounded quality reductions',()=>{const c=R.controller(false),g=R.createResolutionGovernor();assert.equal(c.sample(2,1000).name,'balanced');assert.equal(g.sample(2,1000),.85);assert.equal(c.sample(2,9000).name,'low');assert.equal(g.sample(2,9000),.75);assert.equal(g.sample(2,17000),.65);assert.equal(g.sample(2,25000),.65);assert.equal(c.sample(2,26000,false).name,'high');assert.equal(g.sample(2,26000,false),1);});

test('grass paging retains full quality nearby and drops only distant blade instances',async()=>{const vm=await import('node:vm'),{readFileSync}=await import('node:fs');const window={};vm.runInNewContext(readFileSync(new URL('../universe-road-materials.js',import.meta.url),'utf8'),{window});const f=window.UniverseRoadMaterials.grassFraction;assert.equal(f(.1,'high'),1);assert.equal(f(.1,'low'),0);assert.equal(f(1,'balanced'),.125);assert.equal(f(2,'low'),.25);assert.equal(f(4,'low'),.5);assert.equal(f(8,'low'),1);});

test('static pad transform optimization preserves live root and world-matrix propagation',async()=>{const vm=await import('node:vm'),{readFileSync}=await import('node:fs');const window={};vm.runInNewContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),{window});const fn=window.LunxModel.freezeStaticPad;let commits=0;const node=()=>({matrixAutoUpdate:true,matrixWorldAutoUpdate:true,updateMatrix(){commits++}});const root=node(),child=node(),bone={...node(),isBone:true};root.traverse=f=>[root,child,bone].forEach(f);assert.equal(fn(root),1);assert.equal(commits,1);assert.equal(root.matrixAutoUpdate,true);assert.equal(child.matrixAutoUpdate,false);assert.equal(child.matrixWorldAutoUpdate,true);assert.equal(bone.matrixAutoUpdate,true);});

test('scenery LOD is error bounded and restores nearby and cinematic detail',async()=>{const {default:S}=await import('../universe-scenery-lod.js');assert.equal(S.useReduced(.3,80,150,'low'),true);assert.equal(S.useReduced(.5,80,150,'low'),false);assert.equal(S.useReduced(.5,80,150,'low',true),true);assert.equal(S.useReduced(.1,80,40,'low'),false);assert.equal(S.useReduced(.1,80,150,'high'),false);assert.equal(S.useReduced(.1,200,150,'balanced'),false);});

test('vendored MIT Meshoptimizer simplifies indices without editing source vertices',async()=>{const {readFileSync}=await import('node:fs');const source=readFileSync(new URL('../lib/meshoptimizer/meshopt_simplifier.module.js',import.meta.url));const {MeshoptSimplifier:S}=await import('data:text/javascript;base64,'+source.toString('base64'));assert.equal(S.supported,true);await S.ready;const n=41,p=new Float32Array(n*n*3),indices=[];for(let y=0;y<n;y++)for(let x=0;x<n;x++){let i=(y*n+x)*3;p[i]=x;p[i+1]=y;}for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){const a=y*n+x;indices.push(a,a+1,a+n,a+1,a+n+1,a+n);}const original=new Uint16Array(indices),snapshot=p.slice();const [reduced,error]=S.simplifyWithAttributes(original,p,3,new Float32Array(0),0,[],null,Math.floor(original.length*.35/3)*3,.008,['LockBorder']);assert.ok(reduced.length<original.length*.8&&reduced.length>0);assert.equal(reduced.length%3,0);assert.ok(reduced.every(i=>i<n*n));assert.ok(error<=.0081);assert.deepEqual(p,snapshot);assert.deepEqual([...original],indices);});

test('live vehicle batching follows original transforms and restores authored visibility',async()=>{
 const vm=await import('node:vm'),{readFileSync}=await import('node:fs');const window={LunxModel:{batchEligible:o=>!!o.isMesh}};vm.runInNewContext(readFileSync(new URL('../universe-vehicle-batch.js',import.meta.url),'utf8'),{window});
 class Matrix{constructor(){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];}identity(){return this;}copy(o){this.elements=o.elements.slice();return this;}multiply(o){this.elements[12]+=o.elements[12];return this;}invert(){this.elements[12]*=-1;return this;}determinant(){return 1;}}
 const layers=()=>({mask:1,test(other){return !!(this.mask&other.mask);}});
 const geometry={uuid:'g',attributes:{position:{array:new Float32Array(9)}}},material={uuid:'m'};
 const scene={visible:true,matrixWorld:new Matrix(),updateWorldMatrix(){},add(o){o.parent=this;}};
 const booster={name:'V26_Booster_visual_ROOT',visible:true,parent:scene,traverse(fn){fn(this);items.forEach(fn);}};
 const items=Array.from({length:4},(_,i)=>{const matrixWorld=new Matrix();matrixWorld.elements[12]=i;return {name:'part',isMesh:true,geometry,material,visible:true,parent:booster,matrixWorld,layers:layers()};});
 const model={getObjectByName:n=>n===booster.name?booster:null,updateWorldMatrix(){}};
 let proxy;class InstancedMesh{constructor(g,m,n){Object.assign(this,{geometry:g,material:m,count:n,layers:layers(),matrix:new Matrix(),instanceMatrix:{},matrices:[]});proxy=this;}setMatrixAt(i,m){this.matrices[i]=m.elements.slice();}updateWorldMatrix(){}removeFromParent(){this.parent=null;}dispose(){this.disposed=true;}}
 const api=window.UniverseVehicleBatch.create({Matrix4:Matrix,InstancedMesh},scene,model),cam={layers:layers(),updateMatrixWorld(){}};
 items[3].visible=false;items[1].matrixWorld.elements[12]=42;api.prepare(cam,true);assert.equal(api.report().savedDraws,2);assert.equal(proxy.count,3);assert.equal(proxy.matrices[1][12],42);assert.equal(items[0].visible,false);api.restore();assert.equal(items[0].visible,true);assert.equal(items[3].visible,false);assert.equal(proxy.parent,null);api.dispose();assert.equal(proxy.disposed,true);
});

test('pose interpolation is bounded between solver samples and skips discontinuities',()=>{
 const m=R.createPoseSmoother(),a=[0,2,-1],b=[1,4,1];
 assert.deepEqual(m.sample(a,0,0),a);
 const halfway=m.sample(b,.2,.1);
 assert.deepEqual(halfway,[.5,3,0]);
 assert.deepEqual(m.sample(b,.2,.1),b);
 assert.deepEqual(m.sample([8,9,10],3,.01),[8,9,10]);
 assert.deepEqual(m.sample([3,2,1],3.2,.01,20),[3,2,1]);
 assert.deepEqual(b,[1,4,1]);
});


test('one display governor respects explicit presets, loading gaps and sustained recovery',()=>{
 const phone=R.createGovernor({mobile:true},null);
 assert.equal(phone.get().name,'balanced');
 assert.equal(phone.get().pixelCap,1.5);
 assert.equal(phone.get().launchCap,1);
 assert.equal(phone.setPreset('performance').name,'low');
 assert.equal(phone.get().gridCap,16);
 assert.equal(phone.setPreset('cinematic').fireSteps,28);
 assert.equal(phone.setPreset('balanced').fireSteps,18);
 const c=R.createGovernor({mobile:false},null);
 for(let t=0;t<1000;t+=50)c.frame(50,t,'launch');
 assert.equal(c.get().step,0);
 for(let t=1000;t<1600;t+=50)c.frame(50,t,'launch');
 assert.equal(c.get().step,1);
 for(let t=1600;t<11500;t+=16)c.frame(16,t,'launch');
 assert.equal(c.get().step,1);
 for(let t=11500;t<13500;t+=16)c.frame(16,t,'launch');
 assert.equal(c.get().step,0);
 c.reset(14000);
 c.frame(2000,16000,'launch');
 assert.equal(c.report().emaFps,null);
});
