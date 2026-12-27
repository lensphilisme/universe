import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const app=fs.readFileSync('app.js','utf8');
test('window panel no out-of-scope flying',()=>{assert.match(app,/deep-local-31: pad window preview/);const seg=app.slice(app.indexOf('function lcShowWindowChoice'),app.indexOf('function lcShowWindowChoice')+4000);assert.doesNotMatch(seg,/\bflying\b/); /* deep-local-120: epochMs is the handoff state epoch, legitimately in scope */});
test('window panel clears Log bubble',()=>{assert.match(app,/lcWindowChoice[\s\S]{0,600}bottom:calc\(88px/); /* laneC240 compact panel still clears Log/icon row */});
test('stamp 31',()=>{assert.match(fs.readFileSync('universe-build.js','utf8'),/deep-local-91/);});
