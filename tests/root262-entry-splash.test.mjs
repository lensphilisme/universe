import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const guidance=fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
test('root262 app ds aligns with solver entry step law',()=>{
 assert.match(guidance,/if\(phase==='earth-entry'\)return 0\.5;/);
 assert.match(app,/flow&&flow\.rho>1e-8\?\.5:Infinity/);
 assert.doesNotMatch(app,/flow&&flow\.rho>1e-8\?\.05:Infinity/);
});
test('root262 slicer bounds substeps, not fixed 120 cap',()=>{
 assert.match(app,/n\+\+<\(fast\?PT_FAST\.substeps:slicer\?2400:120\)/);
});
