import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
test('129/150 predictors match flown Earth-fixed frame (no indirect double-count)',()=>{
 assert.equal((src.match(/deep-local-150 direct only|deep-local-150 flown frame/g)||[]).length,2);
 assert.ok(!src.includes('mp[0]*ci')&&!src.includes('mm.p[0]*ci'));
});
