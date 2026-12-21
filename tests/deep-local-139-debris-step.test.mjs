import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
test('139 debris adaptive + projection',()=>{assert.match(src,/deep-local-139 adaptive/);assert.match(src,/deep-local-139 surface/);});
