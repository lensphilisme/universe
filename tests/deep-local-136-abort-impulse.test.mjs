import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../universe-falcon.js',import.meta.url),'utf8');
test('136 abort separation impulse',()=>{assert.match(src,/deep-local-136 momentum separation/);assert.match(src,/separationVelocities\(main\.vel,_ax,capsuleMassKg,_um,0\.5\)/);});
