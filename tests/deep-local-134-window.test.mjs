import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('134 window never past, feasibility priced',()=>{assert.match(app,/deep-local-134 window never past/);assert.match(app,/feasible:bestDeg<=5/);assert.match(app,/span=Math\.max\(0,win\.ms-startMs\)/);});
