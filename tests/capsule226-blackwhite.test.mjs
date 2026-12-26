// capsule226: Dragon black/white whole shell (owner: grey + cracked)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../universe-vehicle-detail.js', import.meta.url), 'utf8');
test('authored paint binarised black/white, LunX gold gate kept', () => {
  assert.match(src, /dpBW=mix\(vec3\(0\.028,0\.030,0\.034\),vec3\(0\.94,0\.94,0\.93\),smoothstep\(0.34,0.52,dpLum\)\)/);
  assert.match(src, /dpGold=pow\(dpC,vec3\(0\.55\)\)\*0\.85/);
  assert.match(src, /dragon-paint-226/);
  assert.ok(!/pow\(dpC,vec3\(0\.38\)\)/.test(src), 'no grey-gradient lift');
});
test('no grey wash / cracked stipple on ceramic, glass, recess', () => {
  assert.match(src, /multiplyScalar\(region==='trunk'\?\.90:\.94\)/);
  assert.ok(!/multiplyScalar\(region==='trunk'\?\.56/.test(src));
  assert.match(src, /kind==='ceramic'\?\.03/);
  assert.ok(!/v60Grid/.test(src), 'no blue cell-grid seams');
  assert.match(src, /0x141618/);
});
test('navy ring guards from 225 preserved', () => {
  assert.match(src, /photovoltaic laminate'[^}]*side:T\.FrontSide/);
  assert.match(src, /const radius=low\*\.94;/);
});
