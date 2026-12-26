import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
globalThis.location = { href: 'https://x.test/index.html', search: '' };
const require = createRequire(import.meta.url);
const { PICKER_PARAMS, pickerHref } = require('../picker.js');
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('117 stamp', () => {
  assert.ok(read('universe-build.js').includes('2026-12-26-deep-local-229')); /* integrate229 stamp */
});

test('117 picker forwards only target-world allowlisted params', () => {
  const q = '?launchqa=1&farqa=1&surfaceqa=1&utm_source=x&build=evil&resume=simulation&renderer=webgpu#frag';
  const sim = pickerHref('simulation.html', q, 'STAMP');
  const obs = pickerHref('observation.html', q, 'STAMP');
  assert.match(sim, /^simulation\.html\?/);
  assert.match(sim, /launchqa=1/); assert.match(sim, /surfaceqa=1/);
  assert.doesNotMatch(sim, /farqa|utm|evil|frag/);
  assert.match(sim, /resume=simulation/); assert.match(sim, /build=STAMP/);
  assert.match(sim, /renderer=webgpu/);
  assert.match(obs, /farqa=1/); assert.match(obs, /surfaceqa=1/);
  assert.doesNotMatch(obs, /launchqa|resume|utm|evil|frag/);
  assert.match(obs, /build=STAMP/);
  // No params at all: clean href (+build only when stamped).
  assert.equal(pickerHref('simulation.html', '', null), 'simulation.html');
  assert.equal(pickerHref('observation.html', '?unknown=1', null), 'observation.html');
  // resume naming observation is never honoured anywhere.
  assert.doesNotMatch(pickerHref('simulation.html', '?resume=observation', null), /resume/);
});

test('117 parity: allowlist covers every param the code reads, nothing unread', () => {
  const root = new URL('../', import.meta.url);
  const files = readdirSync(root).filter(f => f.endsWith('.js') &&
    !['simulation-app.js', 'observation-app.js', 'picker.js'].includes(f));
  const readParams = new Set();
  for (const f of files) {
    const src = readFileSync(new URL(f, root), 'utf8');
    for (const m of src.matchAll(/(?:URLSearchParams\(location\.search\)|params|flags|launchParams|q|tier)\.(?:get|has)\('([a-z0-9]+)'\)/g))
      readParams.add(m[1]);
  }
  const allowed = new Set([...PICKER_PARAMS.common, ...PICKER_PARAMS.simulation,
    ...PICKER_PARAMS.observation, 'resume', 'build']);
  for (const k of readParams)
    assert.ok(allowed.has(k), `param ${k} read in code but not picker-allowlisted`);
  for (const k of allowed)
    assert.ok(readParams.has(k) || k === 'build', `allowlisted ${k} is read nowhere`);
});

test('117 app QA entry is per-world parity with picker', () => {
  const app = read('app.js');
  assert.match(app, /_lock==='simulation'\s*\n?\s*\?\['launchqa','surfaceqa','destinationqa','altitudeqa'\]\s*\n?\s*:\['surfaceqa','farqa'\]/);
  // Every QA-entry param is picker-forwardable to that world.
  for (const k of ['launchqa', 'surfaceqa', 'destinationqa', 'altitudeqa'])
    assert.ok(PICKER_PARAMS.simulation.includes(k), k);
  for (const k of ['surfaceqa', 'farqa'])
    assert.ok(PICKER_PARAMS.observation.includes(k), k);
  assert.ok(!PICKER_PARAMS.simulation.includes('farqa'));
  assert.ok(!PICKER_PARAMS.observation.includes('launchqa'));
});
