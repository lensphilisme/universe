import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('deep-local-9 P.cross exported (travel-step freeze) + clock labelled UTC',()=>{
 const phys=read('universe-physics.js')+read('universe-guidance.js'),app=read('app.js');
 assert.match(phys,/const _api=\{[^}]*\bcross,/);
 // every P.<name> used in app.js is exported — no repeat of the freeze class
 const used=new Set([...app.matchAll(/\bP\.(\w+)/g)].map(m=>m[1]));
 const exp=new Set([...phys.match(/const _api=\{([\s\S]*?)_registerGuidance/)[1].replace(/\s/g,'').split(','),...phys.match(/exports:\{([^}]+)\}/)[1].replace(/\s/g,'').split(',')]);
 assert.deepEqual([...used].filter(x=>!exp.has(x)),[]);
 assert.match(app,/function fmtClock\(\)\{[^}]*' UTC'\}/);
 assert.match(app,/Cape local/);
 assert.match(read('universe-build.js'),/2026-12-19-deep-local-107/);
});
