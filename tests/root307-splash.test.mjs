/* root307 splash subject visibility: disclosed return fill is
 * real moonlight only (level = illum x sin(Moon alt) x night,
 * exactly 0 Moon below horizon/new Moon/daylight — no blanket
 * night floor), its writer positions it in its actual parent
 * frame (census rig after freeze), and census entries survive
 * a re-freeze under a new launch object so rig lights keep
 * following their owners instead of staying at the pad. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-return-visual.js');
await import('../universe-runtime.js');
await import('../universe-runtime-flight.js');
const RV = globalThis.UniverseReturnVisual;
const RT = globalThis.UniverseRuntime;
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('root307 fill: moonlight law, exactly 0 Moon-down/new/day', () => {
  assert.equal(typeof RV.moonFill307, 'function');
  const contact = { phase: 'sea-level-contact', surfaceContact: true };
  // Moon below horizon, full phase: exactly 0 (owner law).
  assert.equal(RV.moonFill307({ ...contact, daylight01: 0,
    moonDotUp: -0.5, moonIllum: 1 }).fill, 0);
  // New Moon up: exactly 0.
  assert.equal(RV.moonFill307({ ...contact, daylight01: 0,
    moonDotUp: 0.9, moonIllum: 0 }).fill, 0);
  // Daylight: exactly 0 even with Moon up.
  assert.equal(RV.moonFill307({ ...contact, daylight01: 1,
    moonDotUp: 0.9, moonIllum: 1 }).fill, 0);
  // Real root306/307 splash: level .387 -> contact fill scaled.
  const real = RV.moonFill307({ ...contact, daylight01: 0,
    moonDotUp: Math.sin(45.14 * Math.PI / 180), moonIllum: 0.546 });
  assert.ok(Math.abs(real.level - 0.387) < 0.002, 'level ' + real.level);
  assert.ok(real.fill > 8 && real.fill < 26, 'fill ' + real.fill);
  // QA full-up level .85 reaches the disclosed 26 cd contact cap.
  const full = RV.moonFill307({ ...contact, daylight01: 0,
    moonDotUp: 0.85, moonIllum: 1 });
  assert.ok(Math.abs(full.fill - 26) < 1e-9, 'full ' + full.fill);
  // Chute phases keep the 60 cd disclosed cap at full Moon.
  const chute = RV.moonFill307({ phase: 'main', daylight01: 0,
    moonDotUp: 1, moonIllum: 1 });
  assert.ok(chute.fill > 26 && chute.fill <= 60, 'chute ' + chute.fill);
  // No Moon fields anywhere: no invented fill.
  assert.equal(RV.moonFill307({ ...contact, daylight01: 0 }).fill, 0);
});

test('root307 fill writer: parent-frame position, live census name', () => {
  const rv = read('universe-return-visual.js');
  assert.match(rv, /worldToLocal98\(light\.parent/,
    'fill position converted into actual parent (rig) frame');
  const app = read('app.js');
  assert.match(app,
    /livePositionNames:\['exhaustLight282','exhaustLight2_282','V60_return_plasma_light'\]/,
    'plasma/fill light keeps its live position writer after census freeze');
  assert.doesNotMatch(app, /if\(f\)lcApplyWaterCutout/,
    'escape route cuts Earth surface at splash datum too');
  assert.match(app, /lcApplyWaterCutout\(L,w,center,east,north,up\);/);
  assert.match(app, /_framedDist307<1500/,
    'water near check uses framed subject distance, not pad walker camera');
});

test('root307 census: re-freeze returns entries for frozen lights', () => {
  const rig = { name: 'rig', children: [], visible: true,
    position: { x: 0, y: 0, z: 0 },
    add(o) { o.parent = this; this.children.push(o); },
    updateWorldMatrix() {},
    matrixWorld: { elements: [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1] } };
  const owner = { name: 'owner', children: [], visible: true, parent: null,
    updateWorldMatrix() {},
    matrixWorld: { elements: [1,0,0,0, 0,1,0,0, 0,0,1,0, 100,200,300,1] } };
  const light = { name: 'cabin307', isPointLight: true, visible: true,
    intensity: 3, userData: {}, children: [], parent: owner,
    matrixAutoUpdate: false, updateMatrix() { this.matrixUpdated = true; },
    position: { x: 1, y: 2, z: 3,
      set(x, y, z) { this.x = x; this.y = y; this.z = z; } } };
  owner.children.push(light);
  const first = RT.freezeLightCensus282([owner], rig, {});
  assert.equal(first.kept, 1);
  assert.equal(first.entries.length, 1);
  assert.equal(light.parent, rig, 'kept light moved to rig');
  assert.equal(light.matrixAutoUpdate, true,
    'kept rig light matrix unfrozen (position writes reach matrixWorld)');
  // A new launch object re-freezes the same tree: entries must
  // come back or sync has nothing to follow (lights stay pad).
  const second = RT.freezeLightCensus282([owner], rig, {});
  assert.equal(second.entries.length, 1,
    're-freeze returns the existing entry');
  owner.matrixWorld.elements[12] = 400;
  RT.syncLightCensus282(second.entries, rig);
  assert.equal(light.position.x, 401, 'sync follows owner after re-freeze');
  assert.equal(light.position.y, 202);
  assert.equal(light.position.z, 303);
});
