/* root290 Lane D: Heavy programs420/fps/phasing audit pins.
 * Owner-reported 420 (no Heavy log on disk); F9 pad145 is root287
 * SwiftShader. These tests pin the arithmetic and source facts the
 * integrator's Heavy flight must check — not iPhone proof. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-physics.js';
const P = globalThis.UniversePhysics;
const src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const sim = src('simulation-app.js'), heavy = src('universe-heavy.js'),
  model = src('lunx-model.js');

test('root290 Heavy clones mint no programs by themselves', () => {
  assert.match(heavy, /shares\s*\n?\s*\* geometry and material|shared geometry\/material/);
  assert.ok((heavy.match(/new T\.\w*Material/g) || []).length <= 7,
    'Heavy-only builders (cone/struts/pads/droneship) mint <=7 materials');
  assert.match(model, /clones\.get\(rec\.originalMaterial\)/,
    'cutaway ghost clones are per original material, not per core');
  assert.ok(420 - 145 > 5 * 40,
    '+275 needs ~5 whole-lit-set variant axes or deferred-family release, not clones/plumes');
});

test('root290 Heavy-preselected path freezes clone lights (integrator gate)', () => {
  const i = sim.indexOf("if(heavyChosen){try{L.model?.heavy?.setVehicle?.('falcon-heavy');}");
  assert.ok(i >= 0, 'heavyChosen warmup block present');
  const block = sim.slice(i, i + 400);
  assert.match(block, /freezeCensus282/,
    'clone point lights must enter census282 before warmup compiles, ' +
    'as enqueueHeavyWarmup228 does on vehicle-switch; otherwise ' +
    'updateLighting nearest-6 + census sync vary the visible light ' +
    'count and recompile the lit set per count');
});

test('root290 phasing warp ceiling arithmetic', () => {
  assert.match(sim, /const PT_FAST=\{budgetCap:86400,substeps:480/);
  assert.match(sim, /_FAST_DS_PHASES=\['phasing','final','rephase'\]/);
  assert.match(sim, /guidancePhase==='departure'\)\|\|String\(state\.propulsion\?\.guidancePhase\|\|''\)\.indexOf\('return-'\)===0\)&&UniverseSpeed\.get\(\)>=100\)\?32:8/,
    'phasing slicer is 8ms; only departure/return get 32ms');
  /* ds=10s in phasing, 480 substeps => 4800 sim-s/frame hard cap
   * before the slicer; measured desktop step ~0.85ms => ~9 steps
   * per 8ms slice => ~90 sim-s/frame slicer-bound. */
  assert.equal(480 * 10, 4800);
});

test('root290 phasing ellipse + TLI gate numbers', () => {
  const mu = P.bodies.earth[1], Re = P.bodies.earth[0];
  const rp = Re + 200e3, ra = Re + 100000e3, a = (rp + ra) / 2;
  const periodD = 2 * Math.PI * Math.sqrt(a ** 3 / mu) / 86400;
  assert.ok(periodD > 1.5 && periodD < 1.6, `period ${periodD.toFixed(2)}d`);
  const vApo = Math.sqrt(mu * (2 / ra - 1 / a));
  assert.ok(vApo > 620 && vApo < 700, `vApo ${Math.round(vApo)} m/s`);
  const dv35 = 2 * vApo * Math.sin(35 * Math.PI / 360);
  assert.ok(dv35 > 370 && dv35 < 430, `35deg plane dv at apo ${Math.round(dv35)}`);
  const guid = src('universe-guidance.js');
  assert.match(guid, /planeDeg<=35&&nodeArc&&perigeeSide&&Math\.abs\(vr\)<600/);
  assert.match(guid, /rApo>bodies\.earth\[0\]\+\(prop\.lunarOrbitAltKm>0\?1\.15e8:1e8\)\?'phasing':'departure'/);
});
