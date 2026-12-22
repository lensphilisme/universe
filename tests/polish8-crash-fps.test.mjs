import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const A = require('../universe-anticipate.js');
const R = require('../universe-runtime.js');
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');

/* Polish8: destination activation, tile admission, program
 * residency audit with honest census. Top finds: shaderProgramKey
 * deduped distinct programs away (custom finish kinds, map slots,
 * define values, same-length shaders); prebuilt activation still
 * copied every non-target body + the never-prebuilt Sun in frame
 * 1; the duplicate capsule was parsed at pad idle but compiled
 * first in destination lighting on the handoff frame; census
 * roots missed destination+capsule; ledger set-diff undercounted
 * duplicate cacheKeys; shed/prune left dead build-queue entries
 * (and decoded imagery) counted as committed residency. */

test('honest program key: distinct programs never dedupe away', () => {
  const o = { isMesh: true, geometry: { attributes: { position: {}, uv: {} } } };
  const base = { type: 'MeshStandardMaterial', side: 0, map: {} };
  const k = (m, obj = o) => R.shaderProgramKey(obj, m);
  assert.equal(k({ ...base }), k({ ...base }), 'identical state, identical key');
  assert.notEqual(k({ ...base, customProgramCacheKey: () => 'v60-finish-6-tank' }),
    k({ ...base, customProgramCacheKey: () => 'v60-finish-6-ceramic' }),
    'finish kinds are distinct programs');
  assert.notEqual(k({ ...base, customProgramCacheKey: () => 'x-dragon-return-1-shield' }),
    k({ ...base, customProgramCacheKey: () => 'x-dragon-return-1-shell' }));
  for (const slot of ['roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'envMap', 'transmissionMap'])
    assert.notEqual(k({ ...base, [slot]: {} }), k(base), slot + ' changes the program');
  assert.notEqual(k({ ...base, defines: { FOO: '1' } }), k({ ...base, defines: { FOO: '2' } }),
    'define values, not just names');
  const shader = (v) => ({ type: 'ShaderMaterial', isShaderMaterial: true, side: 0,
    vertexShader: v, fragmentShader: 'void main(){}' });
  assert.notEqual(k(shader('void main(){gl_Position=a;}')), k(shader('void main(){gl_Position=b;}')),
    'same-length shaders are distinct programs');
  assert.notEqual(k(base, { ...o, isInstancedMesh: true }), k(base), 'instancing variant');
  assert.notEqual(k(base, { ...o, receiveShadow: true }), k(base), 'shadow-receive variant');
  /* Warmup therefore queues BOTH finish kinds instead of
   * compiling the second at separation/first use. */
  const compiled = [];
  const renderer = { compile(obj) { compiled.push(obj.material.customProgramCacheKey()); },
    getContext: () => ({ getExtension: () => null }) };
  const obj = (kind) => ({ isMesh: true, children: [],
    material: { ...base, customProgramCacheKey: () => 'v60-finish-6-' + kind },
    geometry: o.geometry, clone() { return { ...this }; } });
  const w = R.createShaderWarmup(renderer, {}, {}, [obj('tank'), obj('ceramic'), obj('tank')], () => true);
  assert.equal(w.report().queued, 2, 'two kinds queued, duplicate deduped');
  assert.equal(w.report().droppedCandidates, 0);
  while (w.report().queued) w.pump();
  assert.deepEqual(compiled.sort(), ['v60-finish-6-ceramic', 'v60-finish-6-tank']);
});

test('program ledger: duplicate cacheKeys counted with multiplicity', () => {
  const ledger = A.createProgramLedger();
  assert.equal(ledger.sample('gate', ['a', 'a', 'b']).total, 3,
    'total equals renderer.info.programs.length, not unique keys');
  const jump = ledger.sample('warmup', ['a', 'a', 'a', 'b', 'b']);
  assert.equal(jump.added, 2, 'duplicate adds do not net to zero');
  assert.equal(jump.total, 5);
  const rel = ledger.sample('pad-effect-release', ['a', 'b']);
  assert.equal(rel.removed, 3);
  assert.equal(ledger.report().total, 2);
  assert.match(app, /programSample\('snapshot-unattributed'\)/,
    'catch-all snapshot sample labelled honestly');
});

test('destination activation: prebuilt still spreads new bodies, Sun prebuilt', () => {
  const pb = A.destinationActivationBudget({ mobile: true, prebuilt: true });
  assert.equal(pb.newBodiesPerFrame, 1, 'non-target copies 1/frame even prebuilt');
  assert.equal(pb.detailFrame, 1); assert.equal(pb.atmosphereFrame, 1);
  const ub = A.destinationActivationBudget({ mobile: true, prebuilt: false });
  assert.equal(ub.newBodiesPerFrame, 1); assert.equal(ub.detailFrame, 2); assert.equal(ub.atmosphereFrame, 3);
  assert.equal(A.destinationActivationBudget({ mobile: false, prebuilt: false }).newBodiesPerFrame, Infinity,
    'desktop proven route unchanged');
  assert.deepEqual(A.destinationPrebuildIds('moon', [], ['earth', 'sun', 'moon']),
    ['earth', 'sun', 'moon'], 'Sun (drawn every destination frame) prebuilt at pad idle');
  assert.match(app, /destStageFrames>=\(destBudget\.detailFrame\|\|1\)/,
    'detail/cloud/stars gated by budget frame');
  assert.match(app, /programsDeltaSincePrevFrame/,
    'activation recorder carries honest per-frame program delta');
});

test('vehicle compiles in destination lighting staged; capsule flown (158)', () => {
  /* Polish10: generalised to compileVehicleForDestination(kind,…);
   * capsule wrapper keeps pad-idle/mobile gates. Same invariants. */
  const fn = app.slice(app.indexOf('function compileVehicleForDestination'),
    app.indexOf('function ensureCapsuleChase'));
  assert.match(fn, /heavyWindow\.acquire\(kind\+'-compile'\)/, 'heavy-window sequenced');
  assert.match(fn, /ensureWorldScene\(\)/, '157 compile under the one claimed environment');
  assert.match(fn, /renderer\.compile\(_n,worldCamera,worldScene\)/, '157 one scene/camera compile');
  assert.ok(!/castShadow\s*=/.test(fn), 'compile under constant shadow state (157)');
  assert.match(fn, /shaderProgramKey/, 'deduped by honest program key');
  assert.match(fn, /objects\.slice\(i,i\+2\)/, '2 objects per staged frame');
  assert.doesNotMatch(app, /compileCapsuleForDestination|adoptCapsule/, '158 flown capsule, no destination compile/adoption');
  assert.match(app, /programSample\(kind\+'-compile'\)/, 'attributed in ledger');
});

test('honest census: destination+capsule roots, uniforms, scope stated', () => {
  const fn = app.slice(app.indexOf('function flightRecorderCensus'),
    app.indexOf('if(window.UniverseFlightRecorder){'));
  assert.match(fn, /_wk==='destination'\|\|_wk==='earth'\|\|_wk==='rig'\)flightRoots\.push/); /* deep-local-157 kind census */
  assert.match(fn, /destinationReturnModel\.group\)flightRoots\.push/);
  assert.match(fn, /m\.uniforms/, 'atmosphere lookup + shader uniform textures counted');
  assert.match(fn, /censusScope:'vehicle\+pad\+destination\+capsule\+observatory\+surface/); /* polish9 widened scope */
  assert.match(fn, /visited\.has\(o\)/, 'shared subtrees counted once');
  assert.match(fn, /materials\.has\(m\)/, 'material slot scan deduped');
  assert.match(fn, /referencedMaterials:materials\.size/);
});

test('tile admission: dead build-queue purged, shed budget bounds cancellations', () => {
  const src = (read('universe-earth-tiles.js')+read('universe-earth-tiles-flight.js'));
  assert.match(src, /buildQueue\.findIndex\(j=>j\.n===n\)/,
    'disposeOne purges the dead build-queue entry');
  assert.match(src, /releaseTileImage\(buildQueue\[qi\]\.image\)/,
    'decoded imagery released at dispose, not at drain');
  assert.match(src, /stats\.requestsQueued=started/,
    'requestsQueued counts loads actually started');
  assert.match(src, /budget bounds cancellations too/);
  /* Admission policy unchanged and still committed-ceiling bound. */
  assert.equal(A.tileAdmissionDecision({ resident: 60, loading: 1, buildQueued: 1,
    cap: 112, residentTarget: 63, evictionPending: 0, admissionCap: 12 }).admit, 1);
  assert.equal(A.tileAdmissionDecision({ resident: 50, loading: 0, buildQueued: 0,
    cap: 112, residentTarget: 63, evictionPending: 500, admissionCap: 12 }).reason,
    'eviction-drain-first');
});
