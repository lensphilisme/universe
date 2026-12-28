// root243-entry: entry-owned meshes are resident structure, never
// LOD detail. Root242 declared the flown exterior silhouette resident
// (scene-LOD isVehicleExterior242 via v60Finish kind), but the entry
// family created its meshes untagged: detached trunk clones (fresh
// Mesh, source finish dropped), plasma volume, interface rims,
// fragment wakes/meshes and recovery canopy cloth all classified as
// disposable detail — subpixel gating, reveal governor and, on
// constrained devices, cold GPU release after 8 s hidden through
// ascent/orbit. Entry fire / trunk separation / canopy deployment
// could therefore be gated, delayed or re-uploaded at the event on
// device while desktop showed them. Visibility/glow/inflation stay
// condition-driven in return-visual set() / recovery update(); the
// tags only remove the budget system from owning existence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const rv = read('universe-return-visual.js');
const rec = read('universe-recovery.js');
const lod = read('universe-scene-lod.js');

test('scene-LOD resident predicate keys on v60Finish exterior kind', () => {
  assert.match(lod, /EXTERIOR_KIND242 = \{[^}]*structure:1/);
  assert.match(lod, /function isVehicleExterior242\(o\) \{[\s\S]{0,200}EXTERIOR_KIND242\[fin\.kind\]/);
  assert.match(lod, /if \(isVehicleExterior242\(o\)\) return;/);
});

test('detached trunk clones inherit source finish identity', () => {
  assert.match(rv, /clone\.userData\.v60Finish=a\.o\.userData\?\.v60Finish\|\|\{kind:'structure',region:'trunk'/);
});

test('plasma, rims and wakes are resident entry structure', () => {
  assert.match(rv, /plasma\.userData\.v60Finish=\{kind:'structure'[^}]*entryResident:true\}/);
  assert.match(rv, /interfaceRim\.userData\.v60Finish=\{kind:'structure'/);
  assert.match(rv, /detachedRim\.userData\.v60Finish=\{kind:'structure'/);
  assert.match(rv, /wakes\.userData\.v60Finish=\{kind:'structure'/);
});

test('breakup fragments inherit source finish identity', () => {
  assert.match(rv, /mesh\.userData\.v60Finish=s\.o\.userData\?\.v60Finish\|\|\{kind:'structure'/);
});

test('recovery canopy cloth and splash surfaces are resident', () => {
  assert.match(rec, /cloth\.userData\.v60Finish=\{kind:'structure'[^}]*entryResident:true\}/);
  assert.match(rec, /water\.userData\.v60Finish=\{kind:'structure'/);
  assert.match(rec, /crown\.userData\.v60Finish=\{kind:'structure'/);
});

test('resident tags do not drive visibility: condition owners unchanged', () => {
  // Plasma visibility still from Sutton-Graves glow in set().
  assert.match(rv, /plasma\.visible=active&&!broken&&u\.glow\.value>\.01/);
  assert.match(rv, /u\.glow\.value=!active\?0:_glowTarget/);
  // Canopy visibility/collapse still from recovery state in update().
  assert.match(rec, /cloth\.visible=strings\.visible=h\.count>0/);
  assert.match(rec, /const collapse=contact\?/);
});

test('transition budget binds in approach band so jettison is painted', async () => {
  await import('../universe-entry-aero.js');
  const EA = globalThis.UniverseEntryAero;
  // e2 fault: cap only below 130 km let one skip/starved frame
  // straddle jettison; trunk was 1,656 m away at first painted frame.
  assert.equal(EA.transitionFrameBudgetS({entryCommitted:true, altitudeM:140000}), 2);
  assert.equal(EA.transitionFrameBudgetS({entryCommitted:true, altitudeM:129000}), 2);
  assert.equal(EA.transitionFrameBudgetS({entryCommitted:true, altitudeM:200000}), null);
  assert.equal(EA.transitionFrameBudgetS({entryCommitted:false, altitudeM:90000}), null);
});

test('trunk separation starts adjacent, not v*dt away (armEntry order)', async () => {
  await import('../universe-spine.js');
  await import('../universe-physics.js');
  await import('../universe-components.js');
  await import('../universe-guidance.js');
  const P = globalThis.UniversePhysics, Re = P.bodies.earth[0];
  const earth = {id:'earth', p:[0,0,0], v:[0,0,0], mu:P.bodies.earth[1],
    radius:Re, pole:[0,0,1], omega:[0,0,7.2921159e-5]};
  const moon = {id:'moon', p:[3.84e8,0,0], v:[0,1022,0],
    mu:P.bodies.moon[1], radius:P.bodies.moon[0]};
  const gamma = -1.6*Math.PI/180, sp = 7390;
  const s = P.start([Re+132000,0,0],
    [sp*Math.sin(gamma), sp*Math.cos(gamma), 0]);
  s.propulsion = {dryKg:10487, fuelKg:2372, ispS:300, thrustN:1600,
    usedDeltaVMps:0, destinationId:'earth', spacecraft:'crew-dragon',
    shieldId:'leo', heatShield:'leo', guidancePhase:'return-coast',
    returnToEarth:true};
  P.beginEarthReturn(s, 1, 'leo');
  let first = null;
  for (let t = 0; t < 60 && !first; t += 0.25) {
    P.controlled(s, 0.25, [earth, moon]);
    const sep = s.componentAssemblies?.separated?.find(b => b.kind === 'trunk');
    if (sep) first = {dist: P.norm(P.sub(sep.positionM, s.p)), ageS: sep.ageS};
  }
  assert.ok(first, 'trunk jettisoned');
  // Before fix: 1848 m at ageS 0 (seeded after advanceAux slot).
  assert.ok(first.dist < 5, `separation starts adjacent, dist=${first.dist}`);
  assert.ok(first.ageS > 0, 'separated body advanced in seed step');
});
