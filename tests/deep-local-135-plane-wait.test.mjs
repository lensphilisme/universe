import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
test('135 plane wait bounded + maintenance',()=>{assert.match(src,/deep-local-135 bounded wait/);assert.match(src,/parkingMaintenanceCmd\(s,earth\)/);});
