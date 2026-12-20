import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import * as T from '../lib/three-r180/build/three.module.js';
import R from '../universe-runtime.js';

// Batch 11: the single authored transmission material ('V25
// dielectric water', factor .72) makes three.js resubmit the entire
// opaque list into its transmission target every frame. The governor
// now owns whether that pass exists at all.

test('governor transmission matrix across preset and device',()=>{
 const desktop=R.createGovernor({mobile:false},null);
 assert.equal(desktop.get().step,0);
 assert.equal(desktop.get().transmission,true,'desktop auto step 0 keeps authored transmission');
 assert.equal(desktop.get().transmissionScale,.5,'auto renders the transmission target at half resolution');
 assert.equal(desktop.setPreset('balanced').transmission,true,'balanced step 1 keeps transmission');
 assert.equal(desktop.get().transmissionScale,.5);
 assert.equal(desktop.setPreset('cinematic').transmission,true);
 assert.equal(desktop.get().transmissionScale,1,'explicit cinematic keeps the full-resolution target');
 assert.equal(desktop.setPreset('performance').transmission,false,'performance gates the pass off');
 const phone=R.createGovernor({mobile:true},null);
 assert.equal(phone.get().transmission,false,'mobile auto never pays the transmission pass');
 assert.equal(phone.setPreset('balanced').transmission,false,'mobile balanced is still capped');
 assert.equal(phone.setPreset('cinematic').transmission,false,'mobile cinematic cannot re-enable the transmission pass');
 assert.equal(phone.get().transmissionScale,1);
 assert.equal(phone.setPreset('performance').transmission,false);
 // Weak desktop starts at step 2 (degraded): gated off until recovery.
 const weak=R.createGovernor({mobile:false,weak:true},null);
 assert.equal(weak.get().step,2);
 assert.equal(weak.get().transmission,false,'degraded auto step 2 gates transmission off');
 // Stored deep level decays one step per session; seed one above.
 const stored=level=>R.createGovernor({mobile:false},{getItem:()=>String(level)},'simulation'); /* deep-local-90 per-world key */
 assert.equal(stored(3).get().transmission,false,'auto step 2 off');
 assert.equal(stored(2).get().transmission,true,'auto step 1 on');
});

function loadGate(){
 const sandbox={window:{},console};
 vm.createContext(sandbox);
 vm.runInContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),sandbox);
 return sandbox.window.LunxModel.applyTransmissionGate;
}

test('gate zeroes transmission with the shipped alpha fallback and restores authored values',()=>{
 const gate=loadGate();
 const root=new T.Group();
 // Authored exactly like the V25 dielectric water in the site GLB.
 const water=new T.MeshPhysicalMaterial({name:'V25 dielectric water',transmission:.72,roughness:1,ior:1.333,thickness:.08});
 const opaque=new T.MeshStandardMaterial({name:'concrete'});
 const glass=new T.MeshPhysicalMaterial({name:'authored glass',transmission:.82,transparent:true,opacity:.72,depthWrite:false});
 root.add(new T.Mesh(new T.BoxGeometry(),water));
 root.add(new T.Mesh(new T.BoxGeometry(),water)); // shared material counted once
 root.add(new T.Mesh(new T.BoxGeometry(),opaque));
 root.add(new T.Mesh(new T.BoxGeometry(),[opaque,glass])); // material arrays handled
 const version=water.version;
 const off=gate(root,false);
 assert.deepEqual({...off},{materials:2,changed:2,allowed:false});
 assert.equal(water.transmission,0);
 assert.equal(water.transparent,true);
 assert.equal(water.opacity,.55,'same alpha fallback mobile already shipped');
 assert.equal(water.depthWrite,false);
 assert.ok(water.version>version,'flip marks the material for program update');
 assert.equal(glass.transmission,0);
 assert.equal(glass.opacity,.72,'authored-transparent material keeps its own opacity');
 assert.equal(opaque.transmission,undefined,'opaque materials untouched');
 assert.deepEqual({...gate(root,false)},{materials:2,changed:0,allowed:false},'re-applying the same state is a no-op');
 const on=gate(root,true);
 assert.deepEqual({...on},{materials:2,changed:2,allowed:true});
 assert.equal(water.transmission,.72,'authored transmission restored, not approximated');
 assert.equal(water.transparent,false);
 assert.equal(water.opacity,1);
 assert.equal(water.depthWrite,true);
 assert.equal(glass.transmission,.82);
 assert.equal(glass.opacity,.72);
 // A root with no transmission materials (the pad GLB today).
 const pad=new T.Group();pad.add(new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial({name:'glass'})));
 assert.deepEqual({...gate(pad,false)},{materials:0,changed:0,allowed:false});
 assert.deepEqual({...gate(null,false)},{materials:0,changed:0,allowed:false});
});

test('cinematic reconcile flips on governor change only and owns the target scale',()=>{
 let quality={transmission:true,transmissionScale:.5,shadows:true,shadowSize:2048,name:'high'};
 const sandbox={window:{UniverseRuntime:{effects:()=>quality}},console};
 vm.createContext(sandbox);
 for(const file of ['lunx-model.js','universe-cinematic.js'])
  vm.runInContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),sandbox);
 const water=new T.MeshPhysicalMaterial({name:'V25 dielectric water',transmission:.72,roughness:1});
 const lunxRoot=new T.Group();lunxRoot.add(new T.Mesh(new T.BoxGeometry(),water));
 const L={liveSiteLighting:{},lunxRoot,importedPad:new T.Group()};
 const renderer={transmissionResolutionScale:1};
 const reconcile=sandbox.window.UniverseCinematic.reconcileTransmission;
 reconcile(renderer,L);
 assert.equal(water.transmission,.72,'entry keeps authored transmission at step<=1');
 assert.equal(renderer.transmissionResolutionScale,.5,'half-resolution transmission target outside cinematic');
 assert.deepEqual({...L.transmissionGate},{materials:1,changed:0,allowed:true,scale:.5});
 const settled=L.transmissionGate;
 reconcile(renderer,L);
 assert.equal(L.transmissionGate,settled,'no state change, no re-traverse');
 quality={transmission:false,transmissionScale:.5,shadows:false,shadowSize:1024,name:'low'};
 reconcile(renderer,L);
 assert.equal(water.transmission,0,'degraded step removes the transmission pass');
 assert.equal(water.opacity,.55);
 assert.equal(renderer.transmissionResolutionScale,1,'scale reset while gated off');
 assert.deepEqual({...L.transmissionGate},{materials:1,changed:1,allowed:false,scale:1});
 quality={transmission:true,transmissionScale:1,shadows:true,shadowSize:2048,name:'high'};
 reconcile(renderer,L);
 assert.equal(water.transmission,.72,'recovery restores authored transmission');
 assert.equal(renderer.transmissionResolutionScale,1,'cinematic full-resolution target');
 // Exact-QA: effects() null leaves load-time state untouched.
 quality=null;water.transmission=.72;
 reconcile(renderer,L);
 assert.equal(water.transmission,.72);
 // WebGPU-style renderer without the scale control must not throw.
 quality={transmission:false,transmissionScale:.5};
 reconcile({},L);
 assert.equal(water.transmission,0,'material gate applies without the WebGL scale control');
});

test('savedDraws scope labels and load-time gating are wired',()=>{
 const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
 const model=read('lunx-model.js'),assets=read('lunx-assets.js'),cinematic=read('universe-cinematic.js');
 assert.ok(model.includes("batchStats.savedDrawsScope='per-opaque-pass'"),'model batchStats labelled per-opaque-pass');
 assert.ok(assets.includes("savedDrawsScope:'per-opaque-pass'"),'padBatchStats labelled per-opaque-pass');
 assert.ok(model.includes('applyTransmissionGate(root,mobile?false:'),'load-time gate replaces the mobile-only water zeroing');
 assert.ok(!model.includes('/water/i.test(m.name)'),'no name-filtered partial gating: any survivor keeps the pass');
 assert.ok(assets.includes('applyTransmissionGate?.(root,'),'pad root gated generically at load');
 assert.ok(cinematic.includes('reconcileTransmission(renderer,L);'),'live entry and per-frame reconcile wired');
});
