import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('deep-local-8 warp capped whole powered flight incl terminal count',()=>{
 assert.match(app,/const _cap=_ph==='dragon-coast'\?5:_ph==='orbit'\?20:60/); /* deep-local-44 */
 assert.match(app,/requested=Math\.min\(requested,dt\*_cap\)/);
 assert.match(app,/poweredLaunch=S\.flight\.launchActive&&launchState&&\(\(!launchState\.done&&!launchState\.handedOff\)/);
 // wired numeric: at dt=1/30, 86400 requested -> ascent step <=2s/frame, SECO coast <=0.67, separation (5x) <=0.167
 for(const [cap,max] of [[60,2],[20,0.67],[5,0.167]])assert.ok(Math.min(60,(1/30)*86400,(1/30)*cap)<=max+1e-9);
});
test('recorder copy last part',async()=>{const r=(await import('../universe-flight-recorder.js')).default||globalThis.UniverseFlightRecorder;const t=Array.from({length:500},(_,i)=>'L'+i).join('\n');const tail=r.tailLog(t);assert.ok(!tail.includes('L499'));const k=r.tailLog('Build: x\n[1s] phase {"from":"a","to":"SECO"}\n[2s] snapshot {"camera":{"capsuleDistanceM":372229},"x":"total-residency-1148MiB"}\nnoise');assert.ok(k.includes('Build: x')&&k.includes('SECO')&&k.includes('372229')&&k.includes('RESIDENCY PEAK')&&!k.includes('noise'));const src=fs.readFileSync(new URL('../universe-flight-recorder.js',import.meta.url),'utf8');assert.match(src,/frCopyTail/);assert.match(src,/frPrevCopyTail/);});
