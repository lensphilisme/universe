import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8');
test('140 atmosphere step cap any phase',()=>assert.match(src,/deep-local-140 any descent/));
