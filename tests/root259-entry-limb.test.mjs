import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const rv=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');
test('root259 plasma is volume fill, not thin bright limb shell',()=>{
  assert.match(rv,/float sigma=\.16\+\.22\*trail;/);
  assert.match(rv,/layer\*tail\*\.30\+fill\*tail\*\.48\*downstream/);
  assert.match(rv,/bow\*\.55\+\.16\*layer/);
  assert.doesNotMatch(rv,/layer\*tail\*\.52/);
});
test('root259 shell emissive fades from base, no edge line',()=>{
  assert.match(rv,/0\.30\*pow\(1\.0-drH,1\.6\)/);
  assert.match(rv,/entry226-root259-/);
});
