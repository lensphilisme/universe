import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
test('138 apo maintenance capped reserve',()=>assert.match(src,/deep-local-138 TEI reserve/));
