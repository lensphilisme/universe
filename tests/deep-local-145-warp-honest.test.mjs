import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('145 applied warp uses raw frame dt',()=>{assert.match(app,/appliedWarp=_rawDt>0\?used\/_rawDt/);});
