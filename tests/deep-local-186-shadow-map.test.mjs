import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('186 stamp + shadow map first render armed',()=>{
 assert.ok(read('universe-build.js').includes('2026-12-23-deep-local-187'));
 for(const f of ['app.js','simulation-app.js','observation-app.js'])
  assert.ok(read(f).includes('worldSun.shadow.needsUpdate=true'),f+' arms first shadow-map render');
 assert.ok(read('simulation.html').includes('2026-12-23-deep-local-187'));
 assert.ok(read('observation.html').includes('2026-12-23-deep-local-187'));
});
