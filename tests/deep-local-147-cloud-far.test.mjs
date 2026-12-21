import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8'),ce=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');
test('147 far cloud inherits advection',()=>{assert.match(ce,/__UniverseCloudAng=ang/);assert.match(app,/rec\.clouds\.rotation\.y=id==='earth'/);});
