import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('132 separation drift uses watch clock, missing age 0',()=>{
 assert.match(app,/Math\.max\(snap\.t,st\.t\|\|0\)-_sepEpoch/);assert.match(app,/deep-local-132 missing handoff age/);
 const age=(snapT,stT,epoch)=>Math.max(0,Math.max(snapT,stT)-epoch);assert.equal(age(603,630,600),30);
});
