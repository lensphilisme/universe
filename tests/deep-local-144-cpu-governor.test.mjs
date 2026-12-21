import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../universe-runtime.js',import.meta.url),'utf8');
test('144 CPU before pixels',()=>{assert.match(src,/step-4/);assert.match(src,/physicsSteps:step>=4\?12:16/);});
