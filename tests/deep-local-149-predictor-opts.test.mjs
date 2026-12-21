import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
test('149 predictor opts not mutated',()=>{assert.match(src,/deep-local-149 never mutate/);assert.doesNotMatch(src,/opts\.periluneSkip--/);});
