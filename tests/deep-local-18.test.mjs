import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

// Owner crash 2026-12-18 deep-local-17:
//   null is not an object (evaluating
//   'document.getElementById('modeBadge').firstChild')
// Observation chrome is absent from the generated Simulation page
// while shared setMode() still writes the badge. Same class as the
// surfTitle crash. Fix: explicit guards on modeBadge and the
// global error handler (deep-local-61 deleted the detached-node
// registry: provably empty in the generated world).

const app = readFileSync('app.js', 'utf8');

test('modeBadge and error handler are null-guarded', () => {
  assert.doesNotMatch(app, /getElementById\('modeBadge'\)\.firstChild/);
  assert.match(app, /var _badge=document\.getElementById\('modeBadge'\);if\(_badge&&_badge\.firstChild\)/);
  assert.match(app, /var d=document\.getElementById\('err'\);if\(d\)\{d\.style\.display='block'/);
});

test('Observation DOM absent at build, no detached machinery (deep-local-61)', () => {
  /* Generated Simulation page contains none of the Observation
   * chrome, so the detached registry was provably empty and the
   * lookup patch returned native null; machinery deleted. Shared
   * writers stay null-guarded (modeBadge test above). */
  const sim = readFileSync('simulation.html', 'utf8');
  for (const id of ['modeBadge','destPicker','telemetry','followHud','flightHud','labels','eclipseBanner'])
    assert.ok(!sim.includes('id="' + id + '"'), id + ' absent from Simulation page');
  assert.ok(!app.includes('_obsDetached'), 'no detached registry');
  assert.ok(!app.includes('removeObservationComponents'), 'no detach machinery');
});

test('every P.* / UniversePhysics.* use is a real export', () => {
  globalThis.window = globalThis;
  // universe-physics.js assigns root.UniversePhysics (window||globalThis)
  const src = readFileSync('universe-physics.js', 'utf8');
  new Function(src)();
  new Function(readFileSync('universe-guidance.js', 'utf8'))(); /* deep-local-77 split */
  const P = globalThis.UniversePhysics;
  assert.ok(P && typeof P.cross === 'function', 'physics exports loaded');
  const missing = [];
  for (const f of readdirSync('.').filter(x => x.endsWith('.js'))) {
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/\b(?:P|UniversePhysics)\.([A-Za-z_$][\w$]*)/g)) {
      if (!(m[1] in P)) missing.push(`${f}: ${m[1]}`);
    }
  }
  assert.deepEqual([...new Set(missing)], [], 'missing physics exports');
});

test('no direct deref of ids absent from the Simulation shell', () => {
  /* Precise harness (deep-local-54): check the served Simulation bundle
     only (not app.js + both generated copies triple-counting), exclude
     guarded forms getElementById('x')&&(...), (getElementById('x')||{}),
     ?. and dynamically created ids. Remaining hits are real: ids in the
     excluded travelOv/infoPanel/controlsBar subtrees that sim-reachable
     code writes unguarded (detached-node fallback cannot register nodes
     that were never in the split Simulation page). */
  const simIds = new Set([...readFileSync('simulation.html', 'utf8')
    .matchAll(/id="([^"]+)"/g)].map(m => m[1]));
  const created = new Set();
  for (const f of readdirSync('.').filter(x => x.endsWith('.js'))) {
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/\.id\s*=\s*['"]([^'"]+)['"]/g)) created.add(m[1]);
    for (const m of s.matchAll(/id=["']([A-Za-z][\w-]*)["']/g)) created.add(m[1]);
  }
  const s = readFileSync('simulation-app.js', 'utf8');
  /* Observation-only / unreachable-in-Simulation sites, by reachability:
     info* (showInfo early-returns in Simulation, deep-local-49),
     datePick/speedCustom (handlers on absent controlsBar controls),
     flHud* (flight/voyage HUD, updateVoyage gated off in Simulation),
     orbitDistLabel/orbitLand/physicalDeorbit/travelTxt (enterOrbit /
     observer transit / physicalDeorbit dummy-handler paths only).
     orbitCtl/physicalViewCtl/travelOv/infoPanel second derefs are
     same-line &&-guarded (excluded below). */
  const obsOnly = new Set(['infoCap', 'infoFact', 'infoName', 'infoSrc',
    'infoType', 'datePick', 'speedCustom', 'flHudBar', 'flHudLand',
    'orbitDistLabel', 'orbitLand', 'physicalDeorbit', 'travelTxt']);
  const bad = [];
  for (const line of s.split('\n')) {
    for (const m of line.matchAll(/getElementById\(['"]([^'"]+)['"]\)(\?\.|\.|&&|\|\|)/g)) {
      if (m[2] !== '.') continue; /* guarded: ?. && || */
      if (line.includes(`getElementById('${m[1]}')&&`)) continue;
      if (obsOnly.has(m[1])) continue;
      if (!simIds.has(m[1]) && !created.has(m[1])) bad.push(m[1]);
    }
  }
  assert.deepEqual([...new Set(bad)].sort(), [], 'direct deref of absent id in Simulation bundle');
});
