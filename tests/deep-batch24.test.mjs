import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('cabin telemetry throttles before page build',()=>{const s=read('universe-cabin-hero.js');assert.ok(s.indexOf('now-bank.last<200')<s.indexOf('pg=pages(d)'));assert.match(s,/bankByUpper/);assert.match(read('lunx-model.js'),/_cabinAt/);});
test('atmosphere lookup all qualities, samples preserved',()=>{const s=(read('universe-physical-atmosphere.js')+read('universe-physical-atmosphere-flight.js'));assert.match(s,/fast=!!quality/);assert.match(s,/quality==='low'\?16:quality==='balanced'\?24:32/);});
test('tile longitude gap allocation-free',()=>{assert.doesNotMatch((read('universe-earth-tiles.js')+read('universe-earth-tiles-flight.js')),/\[-2\*PI,0,2\*PI\]\.map/);});
test('daylight sky invisible draws nothing',()=>{const s=read('app.js');assert.match(s,/p\.visible=o>0\.0015/);assert.match(s,/else p\.visible=op>0\.0015/);assert.match(s,/catalogue-sky-169/);}); /*169 bins deleted, per-star shader visibility*/
