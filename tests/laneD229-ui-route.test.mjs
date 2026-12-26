import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
globalThis.location = { href: 'https://x.test/index.html', search: '' };
const require = createRequire(import.meta.url);
const { PICKER_PARAMS, pickerHref } = require('../picker.js');
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('LaneD229 picker forwards Simulation load-time opt-outs, never to Observation', () => {
  const q = '?padfull=1&vehiclefull=1&geomcpu=0&padfrill=1&envfull=1';
  const sim = pickerHref('simulation.html', q, 'STAMP');
  for (const k of ['padfull=1', 'vehiclefull=1', 'geomcpu=0', 'padfrill=1', 'envfull=1'])
    assert.ok(sim.includes(k), k + ' forwarded to Simulation');
  const obs = pickerHref('observation.html', q, 'STAMP');
  assert.doesNotMatch(obs, /padfull|vehiclefull|geomcpu|padfrill|envfull/);
});

test('LaneD229 picker parity: every param read in shell code is allowlisted', () => {
  const root = new URL('../', import.meta.url);
  const files = readdirSync(root).filter(f => f.endsWith('.js') &&
    !['simulation-app.js', 'observation-app.js', 'picker.js', 'app.js'].includes(f));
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
});

test('LaneD229 map bubble is reachable in Simulation (no dead entry-simulation gate)', () => {
  const css = read('simulation.css');
  assert.match(css, /body\.launching #trajectoryMapBubble\{display:flex\}/);
  assert.match(css, /#trajectoryMapPanel\[hidden\]\{display:none!important\}/);
  // The old gate class is added by no shell code: prove it.
  const simApp = read('simulation-app.js');
  assert.doesNotMatch(simApp, /classList\.add\([^)]*'entry-simulation'/);
});

test('LaneD229 walkthrough reopened in flight keeps icon row, counter and cue live', () => {
  const css = read('simulation.css');
  assert.match(css, /body\.launching\.wt-open #launchBtns\{display:flex!important\}/);
  assert.match(css, /body\.launching\.wt-open #launchHud \.lmini\{display:flex!important\}/);
  assert.match(css, /body\.launching\.wt-open #lcCueBanner\{display:flex!important\}/);
  assert.match(css, /body\.launching\.wt-open #lcCueBanner\[hidden\]\{display:none!important\}/);
  // Sheet docks above the icon row instead of covering it.
  assert.match(css, /body\.launching\.wt-open #wtSheet[^{]*\{[^}]*bottom:calc\(70px/);
});

test('LaneD229 ui-ux: Escape syncs telemetry aria, hidden modal never inerts background', () => {
  const src = read('universe-ui-ux.js');
  assert.match(src, /telemetry\.classList\.remove\('open'\);[\s\S]{0,300}th\.setAttribute\('aria-expanded', 'false'\)/);
  assert.match(src, /picker && !picker\.hidden/);
  assert.match(src, /gate && !gate\.hidden/);
  assert.match(src, /attributeFilter: \['style', 'hidden'\]/);
  assert.match(src, /Type at least 2[\s\S]{0,400}searchRes\.classList\.remove\('show'\)/);
});
