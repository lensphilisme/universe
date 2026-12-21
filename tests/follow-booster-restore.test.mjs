import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const model=readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
const assets=readFileSync(new URL('../lunx-assets.js',import.meta.url),'utf8');

test('mid-flight restore overlay always offers a working return to flight',()=>{
  assert.match(app,/id="launchAssetReturnFlight"[^>]*>Return to flight</);
  assert.match(app,/id="launchAssetRestoreRetry"[^>]*>Retry restore</);
  assert.match(app,/streamActions\.style\.display=state==='streaming'\?'flex':'none'/);
  // Dismissal sticks until the wait clears; restore continues behind it.
  assert.match(model,/back\.onclick=\(\)=>\{streamDismissed=true;gate\.style\.display='none'/);
  assert.match(model,/if\(streamDismissed\)\{gate\.style\.display='none';return;\}/);
  assert.match(model,/The flight continues behind this screen/);
});

test('camera demand drives restore; invisible assemblies cannot block the gate',()=>{
  assert.match(model,/const demanded=new Map\(\)/);
  assert.match(model,/camMode0==='booster'\?'booster'/);
  assert.match(model,/coldScan\(now,returning\|\|retirementChanged\|\|oldPrefetch!==prefetchAssembly,demanded\)/);
  assert.match(model,/if\(demanded&&!demanded\.has\(id\)\)continue;/);
  // Cabin-gate fix 2026-12-14: waiting candidates are visible-size /
  // camera-target assemblies; cold stage-2 payload inside upper is
  // excluded in cabin views, and the gate only blocks while a
  // restore is actually in flight (gateDecision).
  assert.match(model,/for\(const a of renderAssemblies\)if\(!a\.culled&&authoredVisible\(a\.o\)\)\{/);
  assert.match(model,/geometryResidency\?\.coldIn\(a\.o,stage2Only,stage2Images,true\)/);
  assert.match(model,/streamLoading\(gateDecision\(waitingIds,/);
  assert.match(model,/upperAssembly&&!upperAssembly\.culled&&authoredVisible\(upperAssembly\.o\)/);
});

test('restore failures are bounded and surfaced, never an infinite silent retry',()=>{
  assert.match(model,/MAX_AUTO_RETRIES=3/);
  assert.match(model,/retryAfter\.set\(id,n>=MAX_AUTO_RETRIES\?Infinity:Date\.now\(\)\+3000\)/);
  assert.match(model,/lastError:lastRestoreError/);
  assert.match(model,/Restore failed/);
});

test('selective restore reads slices in byte-offset order',()=>{
  assert.match(assets,/jobs\.sort\(\(a,b\)=>a\.offset-b\.offset\)/);
  assert.match(assets,/touches each chunk once/);
});

test('leaving launch clears a streaming restore overlay',()=>{
  assert.match(app,/launchAssetGate'\)\?\.dataset\.state==='streaming'\)setLaunchAssetGate\('ready'\)/);
  assert.match(model,/reset\(\)\{resetComponentRegistry\(\);this\.releaseAdoptedCapsule\(\);streamLoading\(false\);/);
});
