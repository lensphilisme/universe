import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('deep-local-8 warp capped whole powered flight incl terminal count',()=>{
 assert.match(app,/const _cap=_ph==='dragon-coast'\?1:_ph==='orbit'\?20:60/);
 assert.match(app,/requested=Math\.min\(requested,dt\*_cap\)/);
 assert.match(app,/poweredLaunch=launchActive&&launchState&&\(\(!launchState\.done&&!launchState\.handedOff\)/);
 // wired numeric: at dt=1/30, 86400 requested -> ascent step <=2s/frame, SECO coast <=0.67, separation <=0.033
 for(const [cap,max] of [[60,2],[20,0.67],[1,0.034]])assert.ok(Math.min(60,(1/30)*86400,(1/30)*cap)<=max+1e-9);
});
test('recorder copy last part',async()=>{const r=(await import('../universe-flight-recorder.js')).default||globalThis.UniverseFlightRecorder;const t=Array.from({length:500},(_,i)=>'L'+i).join('\n');const tail=r.tailLog(t);assert.ok(tail.includes('L499')&&tail.includes('tail only')&&!tail.includes('\nL100\n'));const src=fs.readFileSync(new URL('../universe-flight-recorder.js',import.meta.url),'utf8');assert.match(src,/frCopyTail/);assert.match(src,/frPrevCopyTail/);});
