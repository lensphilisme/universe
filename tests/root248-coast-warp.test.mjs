import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const m = app.match(/function coastWarpCap248\(st\)\{[\s\S]*?\n\}/);
assert.ok(m, 'coastWarpCap248 present');
const coastWarpCap248 = eval('(' + m[0] + ')');
const st = (phase, t, events, extra = {}) => ({ snap: { phase, t, altitude: 197000, events }, ...extra });

test('mature dragon-coast caps one worker batch slice', () => {
  assert.equal(coastWarpCap248(st('dragon-coast', 1000, [{ type: 'dragonsep', t: 900 }])), 12);
  assert.equal(coastWarpCap248(st('dragon-coast', 1000, [], { dragonSepT: 900 })), 12);
});
test('young separation keeps sep229 bound (null cap)', () => {
  assert.equal(coastWarpCap248(st('dragon-coast', 1000, [{ type: 'dragonsep', t: 970 }])), null);
  assert.equal(coastWarpCap248(st('orbit', 1000, [{ type: 'seco', t: 970 }])), null);
});
test('orbit before Dragon sep caps 2 sim-s/frame', () => {
  assert.equal(coastWarpCap248(st('orbit', 1000, [{ type: 'seco', t: 900 }])), 2);
});
test('no warp slice in ascent, low altitude, or return', () => {
  assert.equal(coastWarpCap248(st('ascent-s2', 1000, [{ type: 'seco', t: 0 }])), null);
  const low = st('dragon-coast', 1000, [{ type: 'dragonsep', t: 0 }]); low.snap.altitude = 120000;
  assert.equal(coastWarpCap248(low), null);
  assert.equal(coastWarpCap248(st('dragon-coast', 1000, [{ type: 'dragonsep', t: 0 }], { returnMission: { done: false } })), null);
});
test('clock, backlog, boundedStep and batch share the slice', () => {
  assert.match(app, /if\(_coastCap248\)requested=Math\.min\(requested,_coastCap248\)/);
  assert.match(app, /_back229>\(_coastCap248\|\|0\.6\)/);
  assert.match(app, /Math\.max\(UniverseRuntime\.quality\(\)\.physicsSteps,\(_coastCap248\|\|0\)\*10\)/);
  assert.match(app, /Math\.min\(coastWarpCap248\(st\)\?120:12/);
});

const m2 = app.match(/function sep229FrameCapS\(i\)\{[\s\S]*?\n\}/);
assert.ok(m2, 'sep229FrameCapS present');
const sep229FrameCapS = eval('(' + m2[0] + ')');
test('parking coast below 200 km is not trunk-capped', () => {
  assert.equal(sep229FrameCapS({ trunkAttached: true, entryCommitted: true, altitudeM: 197000, guidancePhase: '' }), null);
  assert.equal(sep229FrameCapS({ trunkAttached: true, entryCommitted: true, altitudeM: 197000, guidancePhase: null }), null);
});
test('return/entry below 200 km keeps trunk guard', () => {
  assert.equal(sep229FrameCapS({ trunkAttached: true, entryCommitted: true, altitudeM: 197000, guidancePhase: 'return-deorbit' }), 0.5);
  assert.equal(sep229FrameCapS({ trunkAttached: true, entryCommitted: true, altitudeM: 150000, guidancePhase: 'earth-entry' }), 0.5);
  assert.equal(sep229FrameCapS({ trunkAttached: false, entryCommitted: true, altitudeM: 120000, guidancePhase: '' }), 0.5);
});
test('parking coast exempt from young stage2 re-watch caps', () => {
  /* root301: attached upper stage has no separation age either
   * (root248 parking exemption never applied once guidance
   * cleared f.parking; TLI wait was capped 1 sim-s/frame) */
  assert.match(app, /upperStage\.attached\?null:lcStage2AgeS\(f\)/);
  assert.match(app, /stage2AgeS:f\.parking\?null:/);
});
