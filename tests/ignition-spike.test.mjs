import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

/* Owner iPhone liftoff kill 2026-12-13: tab died at liftoff+1 s.
   Ranked spike sources fixed here: shader warmup unsupported without
   KHR_parallel_shader_compile (iOS WebKit), fluid Volume allocated in
   the first ignition frame, exhaust-light visibility toggle in reset,
   GPU release/restore churn through terminal count. */
test('shader warmup falls back to synchronous compile without parallel-compile extension',()=>{
 const src=read('universe-runtime-flight.js'); /* deep-local-82 sim augment */
 assert.ok(src.includes('metrics.parallel'),'parallel capability recorded');
 assert.ok(src.includes('renderer.compile(o,camera,scene)'),'sync compile fallback, one material per pump');
 assert.ok(!src.includes("getExtension?.('KHR_parallel_shader_compile')){metrics.unsupported=true"),'no longer unsupported on iOS');
});
test('warmup covers smoke, deluge and Heavy flames, pumped during pad idle',()=>{
 const app=read('app.js');
 assert.ok(app.includes('L.smokeCloud,L.smokeCloudLZ,L.deluge'),'smoke/deluge materials warmed');
 assert.ok(app.includes('Object.values(L.heavyFlames||{})'),'Heavy flames warmed');
 assert.ok(app.includes('renderedFrames%2===0'),'warmup pumped every 2 idle frames');
});
test('fluid domain pre-warms in terminal count, exhaust lights never visibility-toggle',()=>{
 const src=read('lunx-launch.js');
 assert.ok(src.includes('st.t>=-15'),'countdown pre-warm window');
 assert.ok(src.includes('fxPrewarmed'),'pre-warm recorded');
 assert.ok(!src.includes('light.visible=false'),'reset must not toggle exhaust lights');
 assert.ok(src.includes('light.visible=true'),'exhaust lights stay in program key from first frame');
});
test('GPU release/restore churn freezes T-10 through liftoff+10 s',()=>{
 const src=read('lunx-model.js');
 assert.ok(src.includes('missionT>=-10&&missionT<=10'),'terminal-count freeze window');
 assert.ok(src.includes('missionT=st&&Number.isFinite(st.t)?st.t:null'),'mission clock tracked');
});
test('model reset at ignition does not restore all GPU-released detail',()=>{
 const src=read('lunx-model.js');
 const reset=src.slice(src.indexOf('reset(){resetComponentRegistry();this.releaseAdoptedCapsule();streamLoading(false)'));
 assert.ok(reset.slice(0,700).includes('No coldManager.update([]) here'),'no mass restore in reset');
});
test('flight-systems gate phase names stages and yields',()=>{
 const src=read('lunx-model.js');
 for(const label of ['vehicle detail','animations','releasing legacy scene'])
  assert.ok(src.includes("await stage('Preparing flight systems · "+label+"')"),label);
});
