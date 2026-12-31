/* root302: planner verdict semantics, splash anywhere
 * abort/return, capsule NDC frame resync.
 * Faults (root301 Moon warp): planner wall-budget truncation
 * said "does NOT close" for a window that flew closed;
 * Moon-return splash phase stuck Earth entry, contact alt
 * 7 km, night splash pure black, capsuleNDC off-frame while
 * pixels centred. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-spine.js');
await import('../universe-physics.js');
await import('../universe-components.js');
await import('../universe-dragon-return.js');
await import('../universe-guidance.js');
const P = globalThis.UniversePhysics, Re = P.bodies.earth[0];
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('app.js');

test('root302 planner budget truncation is incomplete, not no-close', () => {
  const muE = P.bodies.earth[1], R = Re + 252e3;
  const vc = Math.sqrt(muE / R);
  const s = P.start([R, 0, 0], [0, vc, 0]);
  s.propulsion = { dryKg: 10487, fuelKg: 4245, kitKg: 1683,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 0,
    destinationId: 'moon', spacecraft: 'crew-dragon',
    heatShield: 'lunar', guidancePhase: 'upper-stage-tli-wait',
    lunarOrbitsBeforeReturn: 3,
    upperStage: { attached: true, dryKg: 3900, fuelKg: 25504,
      thrustN: 981000, ispS: 348, usedDvMps: 0, burnedKg: 0 } };
  const input = { state: s,
    earth: { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
      pole: [0, 0, 1], omega: [0, 0, 7.2921159e-5] },
    moon: { id: 'moon', p: [3.6e8, 0, 0], v: [0, 1022, 0] } };
  const cut = P.planMoonMission291(input,
    { horizonDays: 90, maxWallMs: 50 });
  assert.equal(cut.wallBudgetHit, true);
  assert.equal(cut.feasible, false);
  assert.equal(cut.verdict, 'incomplete-budget',
    'budget truncation never proves does-not-close');
  const short = P.planMoonMission291(input, { horizonDays: 0.05 });
  assert.equal(short.wallBudgetHit, false);
  assert.equal(short.verdict, 'does-not-close');
  assert.match(app, /plan INCOMPLETE \(planner wall budget\)/);
  assert.match(app, /planner: incomplete \(budget\)/);
  assert.match(app, /verdict:st\.plan\.verdict\|\|null/);
});

function contactWithClassifier(cls) {
  P.setSplashSurfaceClassifier278(cls ? () => cls : null);
  const s = P.start([Re, 0, 0], [0, 465, 0]);
  s.elapsed = 1234;
  s.air = { id: 'earth', h: 0, speed: 7,
    relative: [-Math.sqrt(40), 3, 0], up: [1, 0, 0],
    wind: [0, 465, 0] };
  const rv = { massKg: 11000, phase: 'main' };
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    radius: Re, referenceRadius: Re };
  assert.equal(P.surfaceContactStep(s, rv, [earth]), true);
  return rv;
}

test('root302 splash anywhere: land never floats, water floats, unknown named', () => {
  const land = contactWithClassifier(
    { kind: 'land', water: false, lat: 39, lon: -98 });
  assert.equal(land.surfaceContact, true);
  assert.equal(land.waterContact, false, 'Kansas contact is not splashdown');
  assert.equal(land.waterUnverified, false);
  assert.equal(land.surfaceClass.kind, 'land');
  assert.ok(Math.abs(land.impactHorizontalMps - 3) < 1e-9);
  assert.ok(land.flotation302.equilibriumDraftM > 0,
    'draft model latched: ' + land.flotation302.equilibriumDraftM);

  const water = contactWithClassifier(
    { kind: 'water', water: true, lat: 0, lon: -150 });
  assert.equal(water.waterContact, true);
  assert.equal(water.waterUnverified, false);

  const unknown = contactWithClassifier(null);
  assert.equal(unknown.waterContact, true,
    'sea-level assumption preserved headless');
  assert.equal(unknown.waterUnverified, true,
    'unknown surface named unverified, never silent');
  P.setSplashSurfaceClassifier278(null);
});

test('root302 app contact: current body clearance, DEM guard, reconcile', () => {
  assert.match(app, /const _cb=R\.BODIES\[f\.to\]\|\|b;/,
    'clearance body is current f.to, not transfer-start Moon');
  assert.match(app, /_dem302=f\.contactDem&&\(!f\.contactDem\.bodyId\|\|f\.contactDem\.bodyId===f\.to\)/,
    'Moon DEM never sampled on Earth');
  assert.match(app, /if\(d&&!d\.bodyId\)d\.bodyId=id;/,
    'DEM carries body identity');
  assert.match(app,
    /state\.returnVehicle\?\.surfaceContact&&end\.height<=5/,
    'guidance contact reconciles app completion');
  assert.match(app, /case 'splashdown':return 'Splashdown/);
  assert.match(app, /case 'surface-contact':return 'Surface contact/);
  assert.match(app, /_f\.state\.air\.id===_f\.to&&Number\.isFinite\(_f\.state\.air\.h\)/,
    'recorder altitude ellipsoid datum, not mean radius');
  assert.match(app, /splash302:\{surfaceClass:rv\.surfaceClass/,
    'recorder splash self-debug fields');
});

test('root302 night splash: superseded by root303 real-moonlight law (root304 pin update)', () => {
  /* Owner correction 2026-12-29: no blanket moonlight floor.
   * Root302 floors (.018/.028/.045 sky, .016/.024/.038 haze,
   * .55*(1-day) emissive) lit every night splash as if a full
   * Moon were overhead; root303 replaced them with
   * level=phase x sin(Moon alt) x night, exactly 0 Moon-down.
   * This pin now asserts the root303 law, not the floors. */
  const earth = read('universe-continuous-earth.js');
  assert.doesNotMatch(earth, /skyFlat285=mix\(vec3\(\.018,\.028,\.045\)/,
    'root302 blanket night sky reflection removed');
  assert.doesNotMatch(earth, /haze257=mix\(vec3\(\.016,\.024,\.038\)/,
    'root302 blanket night haze removed');
  assert.match(earth, /skyNight303=vec3\(\.004,\.006,\.010\)\+vec3\(\.030,\.042,\.065\)\*moonAmt303/,
    'night sky = faint airglow + moonlight only if Moon up');
  assert.match(earth, /float moonAmt303=uMoonIllum303\*max\(moonMu303,0\.\);/,
    'phase x sinAlt, exactly 0 below horizon');
  const rec = read('universe-recovery.js');
  assert.doesNotMatch(rec, /emissiveIntensity=\.55\*\(1-_day302\)/,
    'root302 blanket water emissive removed');
  assert.match(rec,
    /emissiveIntensity=_ml303\.night\*\(\.02\+\.55\*_ml303\.level\)/,
    'local water patch: airglow .02 + moonlight .55 x level, daylight 0');
  assert.match(rec, /daylight01:Number\.isFinite\(s\.daylight01\)/);
});

test('root302 capsule NDC: render resync + snapshot refresh', () => {
  assert.match(app,
    /finally\{worldCamera\.position\.sub\(worldRoot\.position\);\s*\/\*root302[\s\S]*?updateWorldMatrix98\(worldCamera,true,false\);/,
    'shifted-eye render restores absolute matrixWorldInverse');
  assert.match(app,
    /updateMatrixWorld98\(worldCamera,true\);const v=capsuleCentre298\.clone\(\);v\.project\(worldCamera\)/,
    'recorder snapshot refreshes inverse from absolute pose');
});

test('root302 audit follow-ups: mu retarget, phase defence, recorder datum, entry latch, framing split', () => {
  assert.match(app, /_ob302=R\.BODIES\[f\.to\]\|\|b;/,
    'arrival-orbit mu follows retargeted body');
  assert.match(app,
    /surfaceContact&&state\.propulsion\?\.guidancePhase==='earth-entry'/,
    'guidance contact latch owns phase if clearance missed');
  assert.match(app, /chosenDistM:dist,framingDistM:/,
    'chosen vs canopy framing distance split');
  const rec = read('universe-flight-recorder.js');
  assert.match(rec, /splash302: ret\.splash302 \|\| null/,
    'contact latch carries splash/entry self-debug');
  assert.match(rec, /!\(c\.altM !== null && c\.altM <= 100\)/,
    'ellipsoid altM suppresses mean-radius altKm warn');
  assert.match(rec, /entryGammaDeg=/, 'peakG warn carries entry gamma');
  const guid = read('universe-guidance.js');
  assert.match(guid, /rv\.entryGammaDeg302=/, 'entry gamma latched');
  assert.match(guid, /rv\.peakBankDeg302=/, 'bank at peak load latched');
  assert.match(guid, /ageD>scale\*0\.16\?8/,
    'planner stretch deterministic sim-time, not wall clock');
  assert.doesNotMatch(guid,
    /const _stretchFactor=\(\)=>\{[^}]*Date\.now/,
    'stretch factor reads no wall clock');
});
