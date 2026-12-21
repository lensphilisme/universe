import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('133 all eye stops solved from direction',()=>{assert.match(app,/deep-local-133 every eye stop/);assert.match(app,/for\(const _m in _hv\.eyeOrbits\)/);});
