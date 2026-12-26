import test from 'node:test';
import assert from 'node:assert/strict';
import R from '../universe-runtime.js';
test('adaptive quality uses hysteresis and keeps full quality available',()=>{const c=R.controller(false);for(let i=1;i<=4;i++)c.sample(15,i*1000);assert.equal(c.get().name,'balanced');for(let i=5;i<=8;i++)c.sample(15,i*1000);assert.equal(c.get().name,'low');for(let i=9;i<=17;i++)c.sample(55,i*1000);assert.equal(c.get().name,'balanced');assert.equal(c.sample(10,18000,false).name,'high');});
test('warp cap never changes integration step or permits unbounded catch-up',()=>{assert.equal(R.boundedStep(60,24),2.4000000000000004);assert.equal(R.boundedStep(.016,24),.016);assert.equal(R.boundedStep(-1,24),0);});
test('persistent cache scope is restricted to public terrain',()=>{assert.equal(R.eligible('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/2/1/1.png'),true);assert.equal(R.eligible('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/2/1/1.jpg'),true);assert.equal(R.eligible('https://example.com/private'),false);});

test('GPU frame gate never waits synchronously and releases a pending fence on navigation',()=>{let status=1,deletes=0,flushes=0;const gl={SYNC_GPU_COMMANDS_COMPLETE:3,TIMEOUT_EXPIRED:1,fenceSync:()=>({}),clientWaitSync:(f,flags,timeout)=>{assert.equal(timeout,0);return status;},deleteSync:()=>deletes++,flush:()=>flushes++};const gate=R.createGPUFrameGate(1);assert.equal(gate.ready(gl),true);gate.submitted(gl);assert.equal(flushes,1);assert.equal(gate.ready(gl),false);assert.equal(gate.report().skipped,1);status=2;assert.equal(gate.ready(gl),true);assert.equal(deletes,1);gate.submitted(gl);gate.reset();assert.equal(deletes,2);assert.equal(gate.report().pending,false);assert.equal(gate.ready({}),true);});

test('GPU frame gate pipelines two frames so CPU submit overlaps GPU execution',()=>{let deletes=0;const fences=[];const gl={SYNC_GPU_COMMANDS_COMPLETE:3,TIMEOUT_EXPIRED:1,fenceSync:()=>{const f={signalled:false};fences.push(f);return f;},clientWaitSync:(f,flags,timeout)=>{assert.equal(timeout,0);return f.signalled?2:1;},deleteSync:()=>deletes++,flush:()=>{}};const gate=R.createGPUFrameGate();assert.equal(gate.ready(gl),true);gate.submitted(gl);assert.equal(gate.report().pending,true);/* second frame may submit while the first still executes */assert.equal(gate.ready(gl),true);gate.submitted(gl);/* third must wait: queue depth is bounded at two */assert.equal(gate.ready(gl),false);assert.equal(gate.report().skipped,1);/* head signals (in-order queue): one slot frees, tail still pending */fences[0].signalled=true;assert.equal(gate.ready(gl),true);assert.equal(deletes,1);assert.equal(gate.report().pending,true);gate.submitted(gl);assert.equal(gate.ready(gl),false);/* context change drops every fence and never blocks */assert.equal(gate.ready({}),true);assert.equal(gate.report().pending,false);assert.equal(deletes,3);});

test('terrain persistence exposes a bounded pending write budget',()=>{const c=R.report().cache;assert.equal(c.pendingCacheWrites,0);assert.ok(c.maxPendingCacheWrites>=1&&c.maxPendingCacheWrites<=4);});

test('predictive paging requires a recent approach toward visible size',()=>{assert.ok(R.prefetchScore({pixels:.2,at:1000},.5,1500)>1.25);assert.equal(R.prefetchScore({pixels:.5,at:1000},.2,1500),0);assert.equal(R.prefetchScore({pixels:.2,at:1000},.5,5000),0);assert.equal(R.prefetchScore({pixels:.02,at:1000},.1,1500),0);assert.equal(R.prefetchScore({pixels:.4,at:1000},.5,1500),0);});

test('shader warmup overlaps up to 4 parallel compiles, never runs while flying',async()=>{let calls=0,allowed=false;const finishes=[];const renderer={getContext:()=>({getExtension:()=>({})}),compile(){},compileAsync(){calls++;return new Promise(r=>finishes.push(r));}};const objects=Array.from({length:20},(_,i)=>({material:{type:'M'+i},geometry:{},children:[]}));const w=R.createShaderWarmup(renderer,{}, {},objects,()=>allowed);assert.equal(w.report().queued,20);w.pump();assert.equal(calls,0,'no compile while flying');allowed=true;w.pump();w.pump();await Promise.resolve();assert.equal(calls,4,'perf229 parallelLimit 4');finishes.forEach(f=>f());await new Promise(r=>setTimeout(r,0));assert.equal(w.report().compiled,4);assert.equal(w.report().queued,16);});

test('adaptive render resolution lowers only after sustained slow frames and recovers gradually',()=>{const g=R.createResolutionGovernor();assert.equal(g.get(),1);for(let i=0;i<=3;i++)g.sample(15,i*1000);assert.equal(g.get(),.85);for(let i=4;i<=10;i++)g.sample(15,i*1000);assert.equal(g.get(),.65);for(let i=11;i<=20;i++)g.sample(55,i*1000);assert.equal(g.get(),.75);assert.equal(g.sample(10,21000,false),1);});

test('shadow cadence reuses stationary maps and immediately refreshes on motion or lighting changes',()=>{const g=R.createShadowCadence();assert.equal(g.sample(0),true);assert.equal(g.sample(16),false);assert.equal(g.sample(249),false);assert.equal(g.sample(250),true);assert.equal(g.sample(251,{moving:true,tier:'low'}),true);assert.equal(g.sample(300,{moving:true,tier:'low'}),false);assert.equal(g.sample(301,{moving:true,tier:'low',invalidate:true}),true);assert.equal(g.sample(302,{auto:false}),true);assert.equal(g.sample(303,{auto:false}),true);assert.equal(g.report().reuses,3);});

test('atmosphere lookup retains reference optical depth within numerical tolerance',async()=>{const {default:A}=await import('../universe-physical-atmosphere.js');const p=A.profiles.earth,R=6371,table=A.opticalDepthTable(R,p);for(const h of [0,1,5,12,30,60,99])for(const f of [.01,.1,.4,.8,1]){const horizon=-Math.sqrt(Math.max(0,1-(R/(R+h))**2)),mu=horizon+(1-horizon)*f,ref=A.lightOpticalDepth(R,p,h,mu),got=A.sampleOpticalDepth(table,R,p,h,mu);for(let i=0;i<2;i++)assert.ok(Math.abs(got[i]-ref[i])<=.06*Math.max(1,ref[i]),[h,mu,i,ref[i],got[i]].join(' '));}assert.equal(A.sampleOpticalDepth(table,R,p,1,-1)[0],1e6);});

test('severe foreground stalls trigger immediate bounded quality reductions',()=>{const c=R.controller(false),g=R.createResolutionGovernor();assert.equal(c.sample(2,1000).name,'balanced');assert.equal(g.sample(2,1000),.85);assert.equal(c.sample(2,9000).name,'low');assert.equal(g.sample(2,9000),.75);assert.equal(g.sample(2,17000),.65);assert.equal(g.sample(2,25000),.65);assert.equal(c.sample(2,26000,false).name,'high');assert.equal(g.sample(2,26000,false),1);});

test('grass paging retains full quality nearby and drops only distant blade instances',async()=>{const vm=await import('node:vm'),{readFileSync}=await import('node:fs');const window={};vm.runInNewContext(readFileSync(new URL('../universe-road-materials.js',import.meta.url),'utf8'),{window});const f=window.UniverseRoadMaterials.grassFraction;assert.equal(f(.1,'high'),1);assert.equal(f(.1,'low'),0);assert.equal(f(1,'balanced'),.125);assert.equal(f(2,'low'),.25);assert.equal(f(4,'low'),.5);assert.equal(f(8,'low'),1);});

test('static pad transform optimization preserves live root and world-matrix propagation',async()=>{const vm=await import('node:vm'),{readFileSync}=await import('node:fs');const window={};vm.runInNewContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),{window});const fn=window.LunxModel.freezeStaticPad;let commits=0;const node=()=>({matrixAutoUpdate:true,matrixWorldAutoUpdate:true,children:[],updateMatrix(){commits++}});const root=node(),child=node(),bone={...node(),isBone:true};root.children=[child,bone]; /* deep-local-98 bounded walk reads children */assert.equal(fn(root),1);assert.equal(commits,1);assert.equal(root.matrixAutoUpdate,true);assert.equal(child.matrixAutoUpdate,false);assert.equal(child.matrixWorldAutoUpdate,true);assert.equal(bone.matrixAutoUpdate,true);});

test('rigid V60 freeze keeps clip targets, physics anchors and return effects live',async()=>{const vm=await import('node:vm'),{readFileSync}=await import('node:fs');const window={};vm.runInNewContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),{window});const fn=window.LunxModel.freezeRigid;
 const node=(name,extra={})=>({name,matrixAutoUpdate:true,matrixWorldAutoUpdate:true,children:[],commits:0,updateMatrix(){this.commits++},traverse(f){f(this);this.children.forEach(c=>c.traverse(f))},...extra});
 const root=node('root'),anchor=node('booster'),clipNode=node('fin'),rigid=node('tank'),bone=node('bone',{isBone:true}),already=node('batch',{matrixAutoUpdate:false});
 const fx=node('V60_return_effects'),fxChild=node('plasma');fx.children=[fxChild];
 anchor.children=[clipNode,rigid,bone,already,fx];root.children=[anchor];
 const T={PropertyBinding:{parseTrackName:n=>({nodeName:n.split('.')[0]}),findNode:(r,name)=>{let hit=null;r.traverse(o=>{if(o.name===name)hit=o});return hit}}};
 const stats=fn(T,root,[{tracks:[{name:'fin.quaternion'}]}],[anchor]);
 assert.deepEqual({...stats},{frozen:1,clipTargets:1,protected:2,protectedAncestors:0,skipped:4}); /*193*/
 assert.equal(rigid.matrixAutoUpdate,false);assert.equal(rigid.commits,1);
 assert.equal(rigid.matrixWorldAutoUpdate,true); /* ancestor motion still propagates */
 for(const live of [root,anchor,clipNode,bone,fx,fxChild])assert.equal(live.matrixAutoUpdate,true,live.name);
 /* fail-open: an unresolvable clip leaves the whole tree live */
 const root2=node('root'),child=node('tank');root2.children=[child];
 const bad={PropertyBinding:{parseTrackName(){throw Error('bad track')},findNode(){return null}}};
 assert.equal(fn(bad,root2,[{tracks:[{name:'x.y'}]}]).frozen,0);
 assert.equal(child.matrixAutoUpdate,true);
});

test('scenery LOD is error bounded and restores nearby and cinematic detail',async()=>{const {default:S}=await import('../universe-scenery-lod.js');assert.equal(S.useReduced(.3,80,150,'low'),true);assert.equal(S.useReduced(.5,80,150,'low'),false);assert.equal(S.useReduced(.5,80,150,'low',true),true);assert.equal(S.useReduced(.1,80,40,'low'),false);assert.equal(S.useReduced(.1,80,150,'high'),false);assert.equal(S.useReduced(.1,200,150,'balanced'),false);});

test('vendored MIT Meshoptimizer simplifies indices without editing source vertices',async()=>{const {readFileSync}=await import('node:fs');const source=readFileSync(new URL('../lib/meshoptimizer/meshopt_simplifier.module.js',import.meta.url));const {MeshoptSimplifier:S}=await import('data:text/javascript;base64,'+source.toString('base64'));assert.equal(S.supported,true);await S.ready;const n=41,p=new Float32Array(n*n*3),indices=[];for(let y=0;y<n;y++)for(let x=0;x<n;x++){let i=(y*n+x)*3;p[i]=x;p[i+1]=y;}for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){const a=y*n+x;indices.push(a,a+1,a+n,a+1,a+n+1,a+n);}const original=new Uint16Array(indices),snapshot=p.slice();const [reduced,error]=S.simplifyWithAttributes(original,p,3,new Float32Array(0),0,[],null,Math.floor(original.length*.35/3)*3,.008,['LockBorder']);assert.ok(reduced.length<original.length*.8&&reduced.length>0);assert.equal(reduced.length%3,0);assert.ok(reduced.every(i=>i<n*n));assert.ok(error<=.0081);assert.deepEqual(p,snapshot);assert.deepEqual([...original],indices);});

test('live vehicle batching follows original transforms and restores authored visibility',async()=>{
 const vm=await import('node:vm'),{readFileSync}=await import('node:fs');const window={LunxModel:{batchEligible:o=>!!o.isMesh}};vm.runInNewContext(readFileSync(new URL('../universe-vehicle-batch.js',import.meta.url),'utf8'),{window});
 class Matrix{constructor(){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];}identity(){return this;}copy(o){this.elements=o.elements.slice();return this;}multiply(o){this.elements[12]+=o.elements[12];return this;}invert(){this.elements[12]*=-1;return this;}determinant(){return 1;}}
 const layers=()=>({mask:1,test(other){return !!(this.mask&other.mask);}});
 const geometry={uuid:'g',attributes:{position:{array:new Float32Array(9)}}},material={uuid:'m'};
 const scene={visible:true,matrixWorld:new Matrix(),updateWorldMatrix(){},add(o){o.parent=this;}};
 const booster={name:'V26_Booster_visual_ROOT',visible:true,parent:scene,children:[]}; /* deep-local-98 */
 const items=Array.from({length:4},(_,i)=>{const matrixWorld=new Matrix();matrixWorld.elements[12]=i;return {name:'part',isMesh:true,geometry,material,visible:true,parent:booster,children:[],matrixWorld,layers:layers()};});booster.children=items;
 const model={children:[booster],updateWorldMatrix(){}}; /* deep-local-98 find98 reads children */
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
 assert.equal(phone.setPreset('balanced').fireSteps,8,'mobile effect steps capped (phone budget)');
 const c=R.createGovernor({mobile:false},null);
 for(let t=0;t<250;t+=50)c.frame(50,t,'launch');
 assert.equal(c.get().step,0);
 for(let t=250;t<850;t+=50)c.frame(50,t,'launch');
 assert.equal(c.get().step,2,'batch78 urgent two steps desktop too');
 for(let t=850;t<11500;t+=16)c.frame(16,t,'launch');
 assert.equal(c.get().step,1);
 for(let t=11500;t<13500;t+=16)c.frame(16,t,'launch');
 assert.equal(c.get().step,1,'recovery one step per sustained window');
 c.reset(14000);
 c.frame(2000,16000,'launch');
 assert.equal(c.report().emaFps,null);
});

test('governor ladder outputs across preset and device matrix',()=>{
 const pick=q=>({step:q.step,name:q.name,gridCap:q.gridCap,pressureIterations:q.pressureIterations,shadows:q.shadows,shadowSize:q.shadowSize,anisotropy:q.anisotropy});
 const desktop=R.createGovernor({mobile:false},null);
 assert.deepEqual(pick(desktop.get()),{step:0,name:'high',gridCap:48,pressureIterations:16,shadows:true,shadowSize:2048,anisotropy:16},'desktop auto step 0 keeps full shadow map');
 assert.deepEqual(pick(desktop.setPreset('balanced')),{step:1,name:'balanced',gridCap:48,pressureIterations:12,shadows:true,shadowSize:2048,anisotropy:8});
 assert.deepEqual(pick(desktop.setPreset('cinematic')),{step:0,name:'high',gridCap:48,pressureIterations:16,shadows:true,shadowSize:2048,anisotropy:16});
 assert.deepEqual(pick(desktop.setPreset('performance')),{step:9,name:'low',gridCap:16,pressureIterations:8,shadows:false,shadowSize:1024,anisotropy:4},'performance turns shadows off');
 const phone=R.createGovernor({mobile:true},null);
 assert.deepEqual(pick(phone.get()),{step:1,name:'balanced',gridCap:16,pressureIterations:12,shadows:false,shadowSize:2048,anisotropy:8},'mobile auto caps grid');
 assert.equal(phone.setPreset('balanced').gridCap,16,'mobile balanced still caps grid at 16');
 assert.deepEqual(pick(phone.setPreset('cinematic')),{step:0,name:'high',gridCap:48,pressureIterations:16,shadows:false,shadowSize:2048,anisotropy:8},'mobile cinematic keeps phone anisotropy cap');
 assert.equal(phone.setPreset('performance').gridCap,16);
 // Stored levels decay one step per session (Batch 9a), so seed one
 // above the ladder step under test.
 const stored=level=>R.createGovernor({mobile:false},{getItem:()=>String(level)},'simulation'); /* deep-local-90 per-world key */
 assert.deepEqual(pick(stored(3).get()),{step:2,name:'low',gridCap:16,pressureIterations:8,shadows:true,shadowSize:2048,anisotropy:4});
 assert.equal(stored(5).get().shadowSize,1024,'deep auto step halves the shadow map');
 assert.equal(stored(8).get().shadows,true);
 assert.equal(stored(9).get().shadows,false,'auto step 8 turns shadows off');
 assert.equal(R.createGovernor({mobile:false,weak:true},null).get().step,2,'weak desktop starts at step 2');
});

test('fluid grid cap respects manual picks and shrinks immediately but grows only pre-launch',async()=>{
 const vm=await import('node:vm'),{readFileSync}=await import('node:fs');const window={};
 vm.runInNewContext(readFileSync(new URL('../lunx-launch.js',import.meta.url),'utf8'),{window});
 const grid=window.Lunx.effectiveGrid;
 assert.equal(grid(24,48,undefined,false),24,'default pick under cap');
 assert.equal(grid(48,16,undefined,false),16,'manual 48 capped on mobile');
 assert.equal(grid(48,48,undefined,false),48,'cinematic uncapped');
 assert.equal(grid(24,16,24,false),16,'shrink applies mid-flight');
 assert.equal(grid(48,48,16,false),16,'grow held mid-flight');
 assert.equal(grid(48,48,16,true),48,'grow applies pre-launch');
 assert.equal(grid(32,48,24,false),24,'manual increase also waits for pre-launch');
 assert.equal(grid(16,48,24,true),16,'manual decrease applies pre-launch');
 assert.equal(grid(undefined,undefined,undefined,false),24,'fallbacks keep today defaults');
});

test('fluid worker clamps governor pressure iterations',async()=>{
 const vm=await import('node:vm'),{readFileSync}=await import('node:fs');
 const seen=[];const self={postMessage(){}};
 const sandbox={self,console,importScripts(){sandbox.UniverseFluid={createFluidSolver:()=>({density:new Float32Array(64),reset(){},step(dt,opts){seen.push(opts.jacobiIterations);}})};}};
 vm.createContext(sandbox);
 vm.runInContext(readFileSync(new URL('../universe-fluid-worker.js',import.meta.url),'utf8'),sandbox);
 self.onmessage({data:{type:'init',options:{nx:4,ny:4,nz:4},epoch:0}});
 for(const value of [8,12,99,1,0,undefined,'x'])self.onmessage({data:{type:'step',id:1,epoch:0,dt:.05,sources:[],jacobiIterations:value}});
 assert.deepEqual(seen,[8,12,24,1,16,16,16]);
});

test('live shadow caster classifier keeps contact shadows and prunes invisible casters',async()=>{
 const vm=await import('node:vm'),{readFileSync}=await import('node:fs');const window={};
 vm.runInNewContext(readFileSync(new URL('../universe-cinematic.js',import.meta.url),'utf8'),{window});
 const cast=window.UniverseCinematic.shadowCaster;
 const mesh=(name,extra={})=>({isMesh:true,name,material:{transparent:false},userData:{},geometry:{boundingSphere:{radius:2}},scale:{x:1,y:1,z:1},parent:null,...extra});
 const under=(parent,child)=>{child.parent=parent;return child;};
 assert.equal(cast(mesh('Booster body')),true,'vehicle body casts');
 assert.equal(cast(mesh('Launch tower')),true,'tower casts');
 assert.equal(cast(under(mesh('DragonCabin_Interior'),mesh('Seat'))),false,'cabin interior pruned');
 assert.equal(cast(under(mesh('Four_independent_seat_assemblies'),mesh('Cushion'))),false);
 assert.equal(cast(under(mesh('Flight_display_console'),mesh('Screen'))),false);
 assert.equal(cast(mesh('Merlin turbopump',{userData:{v60Finish:{kind:'engine'}}})),false,'Merlin internals pruned');
 assert.equal(cast(mesh('pCube bell',{userData:{v60Finish:{kind:'engine',bellExterior:true}}})),true,'bell exterior never pruned');
 assert.equal(cast(mesh('Vacuum bell',{userData:{v60Finish:{kind:'bell'}}})),true);
 assert.equal(cast(mesh('Merlin nozzle',{userData:{v60Finish:{kind:'engine'}}})),true,'nozzle name wins over engine kind');
 assert.equal(cast(mesh('env_grass_cards')),false,'grass cards pruned');
 assert.equal(cast(mesh('Individual leaf canopy clusters',{isInstancedMesh:true})),false,'leaf canopy pruned');
 assert.equal(cast(mesh('Pad apron')),false,'flat ground receive-only');
 assert.equal(cast(mesh('Measured terrain')),false);
 assert.equal(cast(mesh('Glass',{material:{transparent:true}})),false,'transparent pruned');
 assert.equal(cast(mesh('Mixed',{material:[{transparent:true},{transparent:false}]})),true,'one opaque material still casts');
 assert.equal(cast(mesh('Mixed glass',{material:[{transparent:true},{transparent:true}]})),false);
 assert.equal(cast(mesh('Grass tile',{userData:{noSiteShadow:true}})),false,'noSiteShadow respected');
 assert.equal(cast(under(mesh('Site',{userData:{noSiteShadow:true}}),mesh('Prop'))),false,'ancestor noSiteShadow respected');
 const small=radius=>mesh('Bolt',{geometry:{boundingSphere:{radius}}});
 assert.equal(cast(small(.1),2048),false,'sub-texel detail pruned at 2048');
 assert.equal(cast(small(.2),2048),true);
 assert.equal(cast(small(.2),1024),false,'same detail is sub-texel at 1024');
 assert.equal(cast(mesh('Fence posts',{isInstancedMesh:true,geometry:{boundingSphere:{radius:.05}}})),true,'instanced meshes are not subpixel-pruned');
 assert.equal(cast(mesh('Unknown',{geometry:null})),false,'unknown geometry fails closed');
 assert.equal(cast(mesh('Scaled',{geometry:{boundingSphere:{radius:.1}},scale:{x:3,y:3,z:3}}),2048),true,'world scale counts toward radius');
});

test('live shadows reconcile governor state per frame without toggling the renderer',async()=>{
 const vm=await import('node:vm'),{readFileSync}=await import('node:fs');
 let quality={shadows:true,shadowSize:2048,name:'balanced'};
 const window={UniverseRuntime:{effects:()=>quality}};
 vm.runInNewContext(readFileSync(new URL('../universe-cinematic.js',import.meta.url),'utf8'),{window});
 let disposed=0;
 const shadow={mapSize:{x:2048,y:2048,set(x,y){this.x=x;this.y=y;}},map:{dispose(){disposed++;}},normalBias:.035,needsUpdate:false,autoUpdate:true};
 const sun={castShadow:true,position:{x:0,y:10,z:0},target:{position:{x:0,y:0,z:0}},shadow};
 const bolt={isMesh:true,name:'Bolt',children:[],material:{transparent:false},userData:{},geometry:{boundingSphere:{radius:.2}},scale:{x:1,y:1,z:1},castShadow:true,receiveShadow:false};
 const root={children:[bolt]}; /* deep-local-98 bounded walk reads children */
 const L={liveSiteLighting:{sun,shadowCadence:{sample:()=>true},casters:new Map([[bolt,{cast:true,receive:false}]]),casterRoots:[root],group:null,applied:{shadows:true,size:2048}}};
 const renderer={shadowMap:{enabled:true}};
 const update=window.UniverseCinematic.updateLiveShadows;
 update(renderer,L,0,true,true);
 assert.equal(sun.castShadow,true);assert.equal(bolt.castShadow,true,'bolt casts at 2048');
 quality={shadows:false,shadowSize:1024,name:'low'};
 update(renderer,L,16,true,true);
 assert.equal(sun.castShadow,true,'deep-local-157 cast state constant');assert.equal(shadow.intensity,0,'performance preset turns shadow intensity off');
 assert.equal(shadow.mapSize.x,1024);assert.equal(disposed,1,'old map disposed on resize');
 assert.equal(shadow.map,null);assert.equal(shadow.normalBias,.07,'normalBias scales with texel');
 assert.equal(bolt.castShadow,false,'casters reclassified at the smaller map');
 assert.equal(renderer.shadowMap.enabled,true,'renderer shadowMap never toggled');
 quality={shadows:true,shadowSize:2048,name:'balanced'};
 update(renderer,L,32,true,true);
 assert.equal(sun.castShadow,true);assert.equal(shadow.intensity,1,'balanced preset turns shadows back on without re-entering live');
 assert.equal(shadow.mapSize.x,2048);assert.equal(bolt.castShadow,true);
});

test('governor ladder outputs are wired at their consumption sites',async()=>{
 const {readFileSync}=await import('node:fs');
 const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
 const fluid=read('lunx-launch.js'),app=read('app.js'),cinematic=read('universe-cinematic.js');
 assert.ok(fluid.includes("effects()?.gridCap"),'grid cap read from governor');
 assert.ok(fluid.includes('pressureIterations=quality?.pressureIterations'),'pressure iterations read from governor');
 assert.ok(fluid.includes("flatLighting.value=quality?.name==='low'?1:0"),'second fetch dropped only on low tier');
 assert.ok(fluid.includes('jacobiIterations:this.pressureIterations??16'),'worker and CPU paths receive governor iterations');
 assert.ok(app.includes("SETTINGS.quality==='balanced',!!(launchState"),'balanced preset uses the shadow cadence');
 assert.ok(app.includes('t.anisotropy=governorAnisotropy(1)'),'globes get governor anisotropy');
 assert.ok(app.includes('tex.anisotropy=governorAnisotropy(16)'),'cloud and hires maps capped');
 assert.ok(cinematic.includes("effects()?.anisotropy??16"),'pad maps capped, QA fallback full');
 assert.ok(cinematic.includes('sun.shadow.intensity=st.applied.shadows?1:0'),'live entry applies governor shadows via intensity (157)');
 assert.ok(!cinematic.includes('quality()'),'consumers use effects(), preserving exact-QA');
});

// ---- Batch 9a: governor refinements ----
const feedRaf=(g,intervals,start=0)=>{let t=start;if(start===0)g.raf(t);for(const dt of intervals){t+=dt;g.raf(t);}return t;};
const driveFrames=(g,ms,from,to,step=ms)=>{for(let t=from;t<=to;t+=step)g.frame(ms,t,'scene');};

test('refresh detection: reliable >=90Hz raises the step-up target, capped at 90fps',()=>{
 for(const [hz,target] of [[60,60],[75,60],[89,60],[90,82.8],[95,87.4],[100,90],[120,90],[144,90],[240,90]]){
  const g=R.createGovernor({mobile:false},null);
  feedRaf(g,Array(60).fill(1000/hz));
  const r=g.report();
  assert.equal(r.refreshHz,hz,hz+'Hz measured');
  assert.equal(r.refreshReliable,hz>=90,hz+'Hz reliable flag');
  assert.ok(Math.abs(r.fastTargetFps-target)<1e-9,hz+'Hz target '+r.fastTargetFps+' != '+target);
 }
 // A couple of jittered/duplicated short callbacks on a 60Hz panel
 // raise the reported max (old behaviour) but must not latch.
 const anomaly=R.createGovernor({mobile:false},null);
 const intervals=Array(50).fill(1000/60);intervals[10]=1000/120;intervals[20]=1000/120;
 feedRaf(anomaly,intervals);
 assert.equal(anomaly.report().refreshReliable,false,'isolated short intervals do not latch');
 assert.equal(anomaly.report().fastTargetFps,60);
 // Too few intervals seen yet, however short.
 const few=R.createGovernor({mobile:false},null);
 feedRaf(few,Array(12).fill(1000/120));
 assert.equal(few.report().refreshReliable,false,'12 intervals is not a reliable sample');
 // Short intervals that age out of the 90-interval window do not latch;
 // a fresh cluster inside the window does.
 const aged=R.createGovernor({mobile:false},null);
 let t=feedRaf(aged,[...Array(11).fill(1000/120),...Array(100).fill(1000/60)]);
 assert.equal(aged.report().refreshReliable,false,'aged-out short intervals do not latch');
 t=feedRaf(aged,Array(12).fill(1000/120),t);
 assert.equal(aged.report().refreshReliable,true,'fresh short cluster latches');
 assert.equal(aged.report().refreshHz,120);
 // A 120Hz panel under load mixes 8.3ms and 16.7ms intervals
 // (~65fps here); that still proves the refresh rate.
 const loaded=R.createGovernor({mobile:false},null);
 const mixed=[];for(let i=0;i<30;i++)mixed.push(1000/120,...Array(5).fill(1000/60));
 feedRaf(loaded,mixed);
 assert.equal(loaded.report().refreshReliable,true,'mixed intervals under load latch');
 assert.equal(loaded.report().fastTargetFps,90);
 // Latched refresh survives reset() (visibility/scene changes).
 loaded.reset(1000000);
 assert.equal(loaded.report().refreshReliable,true,'reset keeps latched refresh');
 assert.equal(loaded.report().fastTargetFps,90);
});

test('refresh target gates step-up only; 60Hz recovery and step-down are unchanged',()=>{
 // 60Hz: 16ms frames (62.5fps) recover a step exactly as before.
 const sixty=R.createGovernor({mobile:false,weak:true},null);
 feedRaf(sixty,Array(60).fill(1000/60));
 assert.equal(sixty.get().step,2);
 driveFrames(sixty,16,0,11000);
 assert.equal(sixty.get().step,1,'60Hz steps up at 62.5fps as before');
 // 120Hz: the same 62.5fps is not proven headroom, so no step-up;
 // 100fps (above the 90fps cap) recovers one step.
 const fast120=R.createGovernor({mobile:false,weak:true},null);
 feedRaf(fast120,Array(60).fill(1000/120));
 driveFrames(fast120,16,0,11000);
 assert.equal(fast120.get().step,2,'120Hz does not step up at 62.5fps');
 driveFrames(fast120,10,11010,23010,10);
 assert.equal(fast120.get().step,1,'120Hz steps up once above the 90fps target');
 // 90Hz: target is 82.8fps, so 76.9fps (13ms) holds and
 // 83.3fps (12ms) recovers.
 const ninety=R.createGovernor({mobile:false,weak:true},null);
 feedRaf(ninety,Array(60).fill(1000/90));
 driveFrames(ninety,13,0,11000,13);
 assert.equal(ninety.get().step,2,'90Hz does not step up at 76.9fps');
 driveFrames(ninety,12,11012,23012,12);
 assert.equal(ninety.get().step,1,'90Hz steps up above 82.8fps');
 // Step-down thresholds identical on a high-refresh panel:
 // batch51: EMA 20ms steps down (60fps mandate), 25ms too, 50ms urgent.
 const hold=R.createGovernor({mobile:false,weak:true},null);
 feedRaf(hold,Array(60).fill(1000/120));
 driveFrames(hold,20,0,6000,20);
 assert.equal(hold.get().step,4,'batch78 faster step-down cooldown reaches deeper step');
 const struggling=R.createGovernor({mobile:false,weak:true},null);
 feedRaf(struggling,Array(60).fill(1000/120));
 driveFrames(struggling,25,0,6000,25);
 assert.equal(struggling.get().step,4,'EMA 25ms steps down on 120Hz too');
 const urgent=R.createGovernor({mobile:false,weak:true},null);
 feedRaf(urgent,Array(60).fill(1000/120));
 driveFrames(urgent,50,0,3000,50);
 assert.equal(urgent.get().step,6,'batch78 EMA 50ms urgent sheds fast, no slideshow');
});

test('stored level decays one step per session, floored at initial',()=>{
 const stepFor=(profile,value)=>R.createGovernor(profile,{getItem:()=>value},'simulation').get().step; /* deep-local-90 */
 for(const [value,step] of [[null,0],['0',0],['1',0],['2',1],['5',4],['9',8],['x',0],['10',0]])
  assert.equal(stepFor({mobile:false},value),step,'desktop stored '+value);
 for(const [value,step] of [[null,2],['1',2],['2',2],['3',2],['4',3],['9',8]])
  assert.equal(stepFor({mobile:false,weak:true},value),step,'weak desktop stored '+value);
 for(const [value,step] of [[null,1],['1',1],['2',1],['4',3],['9',8]])
  assert.equal(stepFor({mobile:true},value),step,'mobile stored '+value);
 for(const [value,step] of [[null,2],['3',2],['4',3]])
  assert.equal(stepFor({mobile:true,weak:true},value),step,'weak mobile stored '+value);
});

test('stored decay persists after the settled point and chains across sessions',()=>{
 const makeStorage=value=>{const m=new Map([['universe-quality-v1-desktop.simulation',value]]); /* deep-local-90 per-world */
  return {map:m,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
 const storage=makeStorage('5');
 // Boot constructs the governor twice (module load + configure());
 // both must see the same decayed start, with no write yet.
 const first=R.createGovernor({mobile:false},storage,'simulation');
 const second=R.createGovernor({mobile:false},storage,'simulation');
 assert.equal(first.get().step,4);assert.equal(second.get().step,4);
 assert.equal(storage.map.get('universe-quality-v1-desktop.simulation'),'5','no immediate write-back');
 // Neutral 17ms frames: neither struggling nor fast, level holds.
 driveFrames(second,17,0,14000,100);
 assert.equal(storage.map.get('universe-quality-v1-desktop.simulation'),'5','not persisted before 15s settled');
 driveFrames(second,17,14100,16000,100);
 assert.equal(second.get().step,4);
 assert.equal(storage.map.get('universe-quality-v1-desktop.simulation'),'4','decayed level persisted at 15s');
 // Next session decays again from the persisted value.
 const third=R.createGovernor({mobile:false},storage,'simulation');
 assert.equal(third.get().step,3,'next session decays another step');
 driveFrames(third,17,0,16000,100);
 assert.equal(storage.map.get('universe-quality-v1-desktop.simulation'),'3');
 assert.equal(R.createGovernor({mobile:false},storage,'simulation').get().step,2);
 // A short session that never reaches persistence repeats the same
 // decayed start next time instead of compounding or snapping back.
 const short=makeStorage('5');
 const shortGov=R.createGovernor({mobile:false},short,'simulation');
 assert.equal(shortGov.get().step,4);
 driveFrames(shortGov,18,0,5000,100);
 assert.equal(short.map.get('universe-quality-v1-desktop.simulation'),'5');
 assert.equal(R.createGovernor({mobile:false},short,'simulation').get().step,4,'short session repeats decayed start');
});

test('thermal latch still blocks step-up for the whole session',()=>{
 const g=R.createGovernor({mobile:false},null);
 let t=0;g.frame(10,0,'scene');
 // Four successive 30s windows, each >2.5% slower, >15% overall.
 while(t<125000){const ms=[10,10.5,11,11.6][Math.min(3,Math.floor(t/30000))];t+=ms;g.frame(ms,t,'scene');}
 assert.equal(g.report().thermalHold,true,'thermal latch engaged');
 assert.equal(g.get().step,1,'thermal latch stepped quality down');
 const end=t+15000;
 while(t<end){t+=8;g.frame(8,t,'scene');}
 assert.equal(g.get().step,1,'fast frames do not recover while thermally latched');
 assert.equal(g.report().thermalHold,true);
});

test('device profile: low memory alone is weak, not mobile; phones/tablets unchanged',()=>{
 const profile=(nav,screen,dpr=1,tex=16384)=>R.deviceProfile({navigator:nav,screen,devicePixelRatio:dpr},tex);
 const desktop={userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',platform:'Win32',maxTouchPoints:0,hardwareConcurrency:16};
 const cases=[
  ['desktop 8GB',{...desktop,deviceMemory:8},{width:1920,height:1080},1,16384,false,false],
  ['desktop 4GB',{...desktop,deviceMemory:4},{width:1920,height:1080},1,16384,false,true],
  ['desktop 2GB',{...desktop,deviceMemory:2},{width:1920,height:1080},1,16384,false,true],
  ['desktop memory unknown',{...desktop},{width:1920,height:1080},1,16384,false,false],
  ['touch desktop 4GB, large screen',{...desktop,deviceMemory:4,maxTouchPoints:10},{width:2560,height:1440},1,16384,false,true],
  ['small screen, no touch, 8GB',{...desktop,deviceMemory:8},{width:1280,height:720},1,16384,false,false],
  ['small screen, no touch, 4GB',{...desktop,deviceMemory:4},{width:1280,height:720},1,16384,false,true],
  ['small touch screen, 8GB',{...desktop,deviceMemory:8,maxTouchPoints:10,hardwareConcurrency:8},{width:1280,height:720},1,16384,true,false],
  ['desktop small texture limit',{...desktop,deviceMemory:8},{width:1920,height:1080},1,4096,false,true],
  ['desktop few cores',{...desktop,deviceMemory:8,hardwareConcurrency:4},{width:1920,height:1080},1,16384,false,true],
  ['iPhone',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',platform:'iPhone',maxTouchPoints:5,hardwareConcurrency:6},{width:390,height:844},3,16384,true,true],
  ['Android phone 4GB',{userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8)',platform:'Linux armv8l',maxTouchPoints:5,deviceMemory:4,hardwareConcurrency:8},{width:412,height:915},2.625,16384,true,false],
  ['Android phone 4GB, many pixels',{userAgent:'Mozilla/5.0 (Linux; Android 14)',platform:'Linux armv8l',maxTouchPoints:5,deviceMemory:4,hardwareConcurrency:8},{width:500,height:1000},3,16384,true,true],
  ['Android phone 2GB',{userAgent:'Mozilla/5.0 (Linux; Android 13)',platform:'Linux armv8l',maxTouchPoints:5,deviceMemory:2,hardwareConcurrency:8},{width:412,height:915},2.625,16384,true,true],
  ['iPad (MacIntel + touch)',{userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',platform:'MacIntel',maxTouchPoints:5,hardwareConcurrency:8},{width:1024,height:1366},2,16384,true,true],
  ['Android tablet 4GB',{userAgent:'Mozilla/5.0 (Linux; Android 14; SM-X710)',platform:'Linux armv8l',maxTouchPoints:5,deviceMemory:4,hardwareConcurrency:8},{width:800,height:1280},2,16384,true,true],
 ];
 for(const [label,nav,screen,dpr,tex,mobile,weak] of cases){
  const p=profile(nav,screen,dpr,tex);
  assert.equal(p.mobile,mobile,label+' mobile');
  assert.equal(p.weak,weak,label+' weak');
 }
});

test('low-RAM desktop governor: weak start, desktop caps, can recover to step 0',()=>{
 const profile=(nav,screen,dpr=1)=>R.deviceProfile({navigator:nav,screen,devicePixelRatio:dpr},16384);
 const lowRam=profile({userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',platform:'Win32',maxTouchPoints:0,deviceMemory:4,hardwareConcurrency:16},{width:1920,height:1080});
 const gov=R.createGovernor(lowRam,null),q=gov.get();
 assert.equal(q.step,2,'weak start');
 assert.equal(q.pixelCap,2,'no mobile DPR cap');
 assert.equal(q.launchCap,2);
 assert.equal(q.smokeStride,1,'no mobile smoke stride');
 assert.equal(q.gridCap,16,'grid still capped at the weak step');
 assert.equal(q.textureLimit,8192,'no mobile texture cap');
 assert.equal(q.shadows,true,'shadows available');
 assert.equal(q.anisotropy,4);
 driveFrames(gov,16,0,23000,16);
 assert.equal(gov.get().step,0,'desktop best is step 0, not the mobile floor of 1');
 const phone=profile({userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8)',platform:'Linux armv8l',maxTouchPoints:5,deviceMemory:4,hardwareConcurrency:8},{width:412,height:915},2.625);
 const phoneGov=R.createGovernor(phone,null),pq=phoneGov.get();
 assert.equal(pq.step,1,'phone start unchanged');
 assert.equal(pq.pixelCap,1.5);assert.equal(pq.launchCap,1);
 assert.equal(pq.smokeStride,2);assert.equal(pq.gridCap,16);
 assert.equal(pq.textureLimit,4096);assert.equal(pq.shadows,false);
 driveFrames(phoneGov,16,0,11000,16);
 assert.equal(phoneGov.get().step,1,'phone floor unchanged');
});
test('observatory and Dragon copies freeze static locals, live writers excluded',async()=>{const{readFileSync}=await import('node:fs');const app=readFileSync(new URL('../app.js',import.meta.url),'utf8'),lunx=readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
 /* observatory: layer trees frozen, orbiting exoplanet meshes and the
  * pulsing sunGlow / spinning clouds / atmo shells never in the freeze set */
 assert.match(app,/freezeObsTree\(exoGroup,new Set\(exoRecs\.map/);
 assert.match(app,/freezeObsTree\(starsGroup,null,freezeStats\)/);assert.match(app,/freezeObsTree\(cosmicGroup,null,freezeStats\)/); /* deep-local-97 bounded walk + stats */
 assert.doesNotMatch(app,/freezeObsNode\(sunGlow\)|freezeObsNode\(rec\.clouds\)|freezeObsTree\(solarGroup\)/);
 /* Dragon copies: model subtree frozen with clip targets kept live;
  * the Dragon X module sibling (pose-written) is never frozen */
 assert.match(lunx,/const frozenTransforms=freezeRigid\(T,model,\[clip\],\[upper\]\)/); /*193 Dragon parent exempt*/
 assert.match(lunx,/const frozenTransforms=freezeRigid\(T,model,clips,\[upper\]\)/); /*193*/
 assert.doesNotMatch(lunx,/freezeRigid\(T,group|freezeStaticPad\(module/);});
