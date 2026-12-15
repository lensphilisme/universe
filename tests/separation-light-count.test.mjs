import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');
const launch = read('lunx-launch.js');

/* Separation tab kill (owner, desktop Chrome, 2026-12-12): the page
   auto-refreshed to the loading screen seconds after stage
   separation. Three bakes the point-light count into every lit
   material's program cache key (numPointLights), so toggling an
   exhaust light's visibility forces a new program variant for the
   whole surface scene. The first frame with BOTH exhaust lights on
   is MVac ignition overlapping the booster boostback burn — a
   compile storm of hundreds of programs in one frame on a GPU that
   the owner's benchmarks already show saturated (frame gate pending,
   thousands of queue skips). The exhaust lights therefore stay
   visible at intensity 0 when their engines are off; intensity
   alone carries thrust, and 0 lights nothing. */

test('exhaust point lights are created at intensity 0 and never hidden', () => {
  assert.match(app, /var exhaust=new THREE\.PointLight\(0xffa24d,0,110,2\),exhaust2=new THREE\.PointLight\(0xffcf8a,0,80,2\)/,
    'both exhaust lights exist at intensity 0');
  assert.doesNotMatch(app, /exhaust\.visible|exhaust2\.visible/,
    'app.js never toggles exhaust light visibility');
});

test('launch update drives exhaust intensity from thrust, never visibility', () => {
  assert.doesNotMatch(launch, /L\.exhaust\.visible|L\.exhaust2\.visible/,
    'Lunx.update never toggles exhaust light visibility');
  assert.match(launch, /L\.exhaust\.intensity=280\*thrust/,
    'booster exhaust intensity follows booster thrust');
  assert.match(launch, /singleExhaust\?100\*thrust2/, 'constrained single light sums upper thrust');
  assert.match(launch, /L\.exhaust2\.intensity=L\.exhaust\.userData\.singleExhaust\?0:100\*thrust2/,
    'upper exhaust intensity follows upper thrust');
});
