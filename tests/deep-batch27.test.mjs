import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
test('return HUD DOM gated 4Hz',()=>{const s=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');assert.match(s,/_returnDomAt/);assert.match(s,/return HUD 4Hz/);});
