import {test} from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
for(const f of ['app.js','simulation-app.js']){
 const s=fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
 test(`root254 ${f} one countdown aim, no T-2 dip`,()=>{
  assert.ok(!s.includes('launchState.t>-2&&launchState.trackPos'),'aim must not swap at T-2');
  assert.ok(!s.includes('L9.padPos.y+16'),'fallback aim must match trackPos +30');
  assert.ok(s.includes('L9.padPos.y+30'));
  assert.ok(!s.includes('surfPitchT=surfPitch=Math.max(-0.2'),'render must not snap pitch, damping owns cadence');
  assert.ok(!s.includes('surfYawT=surfYaw=Math.atan2(surfPos.x-_tx'),'render must not snap yaw');
  assert.ok(s.includes('surfPitch+=(surfPitchT-surfPitch)*k'),'damped pitch follow remains');
 });
}
