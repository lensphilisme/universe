import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const app = readFileSync('app.js', 'utf8');
const model = readFileSync('lunx-model.js', 'utf8');

test('Change destination in powered Simulation never opens Observation picker', () => {
  assert.match(app, /retarget\.onclick=\(\)=>\{if\(physicalTransfer\?\.state\.propulsion&&!physicalTransfer\.stop\)openSimDestinationChooser\(viewCtl\);\}/);
  assert.doesNotMatch(app, /retarget\.onclick=[^\n]*openDestinationPicker/);
  // Guard: any stray call during powered flight routes to sim chooser.
  assert.match(app, /function openDestinationPicker\(from\)\{\s*\n if\(typeof physicalTransfer!=='undefined'&&physicalTransfer\?\.state\.propulsion&&!physicalTransfer\.stop\)return openSimDestinationChooser\(\);/);
});

test('sim destination chooser is frozen Earth/Moon/Mars, same physical state', () => {
  const i = app.indexOf('function openSimDestinationChooser');
  const seg = app.slice(i, app.indexOf('function startPhysicalTransfer', i));
  assert.match(seg, /\['earth','Earth orbit \/ return'\],\['moon','Moon orbit'\],\['mars','Mars orbit'\]/);
  assert.match(seg, /startPhysicalTransfer\(id,\{\}\)/);
  assert.doesNotMatch(seg, /Teleport|Fly there|Phobos|destPicker/);
  assert.match(seg, /closeDestinationPicker\(\)/);
});

test('mid-flight restoring assembly never covers the flight', () => {
  const i = model.indexOf('function streamLoading');
  const seg = model.slice(i, i + 1600);
  assert.match(seg, /no restoring gate covering the flight/);
  assert.match(seg, /gate\.style\.display='none';if\(gate\.dataset\?\.state==='streaming'\)gate\.dataset\.state='ready';return;/);
});

import '../universe-physics.js';
test('departure actually burns toward Moon from inclined parking orbit', () => {
  // Owner: ship stayed in Earth orbit, Δv frozen (takeover-4 node-latch
  // deadlock). 28° plane, start 90° from Moon-plane node: guidance must
  // consume fuel / Δv within two days, not coast like Observation.
  const P = globalThis.UniversePhysics;
  const muE = P.bodies.earth[1], muM = P.bodies.moon[1], md = 384400000;
  const rate = Math.sqrt(muE / md ** 3);
  const moonAt = t => { const a = 0.7 + rate * t; return { id: 'moon',
    p: [md * Math.cos(a), md * Math.sin(a), 0],
    v: [-md * rate * Math.sin(a), md * rate * Math.cos(a), 0],
    mu: muM, radius: P.bodies.moon[0] }; };
  const r0 = 6571000, vc = Math.sqrt(muE / r0), inc = 28 * Math.PI / 180;
  const s = P.start([0, r0 * Math.cos(inc), r0 * Math.sin(inc)], [-vc, 0, 0]);
  s.propulsion = { dryKg: 10030, fuelKg: 27500, ispS: 300, thrustN: 1600, usedDeltaVMps: 0 };
  let t = 0;
  while (t < 2 * 86400) {
    const m = moonAt(t);
    P.step(s, 5, { p: m.p, v: m.v },
      [{ id: 'earth', p: [0, 0, 0], v: [0, 0, 0], mu: muE, radius: P.bodies.earth[0] }, m],
      P.G0, 30000);
    t += 5;
  }
  assert.equal(s.propulsion.guidancePhase, 'departure');
  assert.ok(s.propulsion.usedDeltaVMps > 50, `used Δv ${s.propulsion.usedDeltaVMps}`);
  assert.ok(s.propulsion.fuelKg < 27500, 'fuel consumed');
});

test('Observation components removed from DOM in Simulation, not hidden', () => {
  assert.match(app, /function removeObservationComponents\(\)\{[\s\S]*?'destPicker','orbitWhere','orbitObservable','surfWhere'/);
  assert.match(app, /replaceChild\(marker,el\)/);
  assert.match(app, /if\(kind==='simulation'\)\{removeObservationComponents\(\);/);
  assert.match(app, /restoreObservationComponents\(\);/);
});
