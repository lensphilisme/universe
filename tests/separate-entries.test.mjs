import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const index = read('index.html');
const sim = read('simulation.html');
const obs = read('observation.html');
const simManifest = JSON.parse(read('simulation/manifest.json'));
const obsManifest = JSON.parse(read('observation/manifest.json'));

test('picker links to separate entry files, no in-page mode switch', () => {
  assert.match(index, /id="entryPickSimulation"[^>]*href="simulation\.html"/);
  assert.match(index, /id="entryPickObservation"[^>]*href="observation\.html"/);
});

test('simulation page never loads observation travel code', () => {
  for (const f of simManifest.excludeScripts) assert.ok(!sim.includes('src="'+f), f) /* comment mention is not a load */;
  assert.match(sim, /__UNIVERSE_ENTRY_LOCK='simulation'/);
  assert.ok(sim.includes('universe-physics.js'), 'physics stays in simulation');
  assert.ok(sim.includes('lunx-launch.js'), 'launch stack stays in simulation');
});

test('observation page never loads launch/physics flight stack', () => {
  for (const f of obsManifest.excludeScripts) assert.ok(!obs.includes('src="'+f), f);
  assert.match(obs, /__UNIVERSE_ENTRY_LOCK='observation'/);
  assert.ok(obs.includes('universe-observation.js'), 'observation travel stays in observation');
});

test('both pages carry the same build stamp as index', () => {
  const stamp = /name="universe-build" content="([^"]+)"/.exec(index)[1];
  assert.ok(sim.includes(stamp) && obs.includes(stamp), stamp);
});
