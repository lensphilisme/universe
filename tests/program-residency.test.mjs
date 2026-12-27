import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const A = require('../universe-anticipate.js');
const R = require('../universe-runtime.js');
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');

/* Owner log 2026-12-16 anticipate-6 replay: destination prebuild
 * earth only (Moon flown), building 48->147 s overlapping capsule
 * preload 48->83 s, programs 89->94 at ready then 132->172 on the
 * pad before launch, pad fps 9-19, handoff steps 1-3 survived,
 * died after engage-chase (218.27 s) before departure-ui. */

test('ledger attributes the anticipate-6 jumps by source, releases negative', () => {
  const ledger = A.createProgramLedger();
  const keys = (n) => Array.from({ length: n }, (_, i) => 'p' + i);
  assert.equal(ledger.sample('gate', keys(23)).total, 23);
  assert.equal(ledger.sample('warmup', keys(89)).added, 66);
  assert.equal(ledger.sample('destination-compile', keys(94)).added, 5);
  assert.equal(ledger.sample('view-restore', keys(132)).added, 38);
  const jump = ledger.sample('view-restore', keys(172));
  assert.equal(jump.added, 40);
  const rep = ledger.report();
  assert.equal(rep.programsBySource.warmup, 66);
  assert.equal(rep.programsBySource['destination-compile'], 5);
  assert.equal(rep.programsBySource['view-restore'], 78);
  assert.equal(rep.lastJump.source, 'view-restore');
  /* Separation/handoff material release drops the count and is
   * attributed, not silently absorbed. */
  const rel = ledger.sample('pad-effect-release', keys(140));
  assert.equal(rel.removed, 32);
  assert.equal(ledger.report().releasedBySource['pad-effect-release'], 32);
  assert.equal(ledger.report().total, 140);
  assert.match(app, /programsBySource:/, 'snapshot carries attribution');
  assert.match(app, /programSample\('warmup'\)/, 'warmup compiles attributed');
  assert.match(app, /programSample\('destination-compile'\)/);
  assert.match(app, /programSample\('handoff:'\+step\.name\)/);
});

test('heavy window: destination building and capsule preload never overlap', () => {
  const w = A.createHeavyWindow();
  assert.equal(w.acquire('destination-building'), true);
  assert.equal(w.busyWith('capsule-preload'), true, 'capsule blocked during building (48->83 s overlap)');
  assert.equal(w.acquire('capsule-preload'), false);
  assert.equal(w.acquire('destination-building'), true, 'same job staged sub-steps re-enter');
  w.release('destination-building');
  assert.equal(w.holder(), 'destination-building', 'depth held until ready');
  w.release('destination-building');
  assert.equal(w.holder(), null);
  assert.equal(w.acquire('capsule-preload'), true, 'capsule runs after building ready');
  assert.equal(w.busyWith('destination-building'), true);
  w.release('capsule-preload');
  /* Aborted building cannot deadlock the window forever. */
  let now = 0;
  const w2 = A.createHeavyWindow({ now: () => now, ttlMs: 1000 });
  w2.acquire('destination-building'); now = 1001;
  assert.equal(w2.holder(), null, 'stale holder expires');
  assert.equal(w2.acquire('capsule-preload'), true);
  assert.doesNotMatch(app, /defer-'\+heavyWindow\.holder\(\)\+'-building/); /* takeover-9 */
  assert.match(app, /defer-'\+\(\(heavyWindow&&heavyWindow\.holder\(\)\)\|\|'capsule-preload'\)\+'-building/, 'destination defers behind any heavy holder, named');
  assert.match(app, /releaseHeavyWindow\('destination-building'\)/, 'residency sampled before release');
  assert.match(app, /releaseHeavyWindow\('capsule-preload'\)/, 'capsule release samples first');
});

test('destination prebuild ids: only chosen flight, Moon change prebuilds Moon', () => {
  const valid = ['earth', 'sun', 'moon', 'mars', 'venus'];
  assert.deepEqual(A.destinationPrebuildIds('earth', [], valid), ['earth', 'sun']); /* polish8: Sun drawn every destination frame */
  assert.deepEqual(A.destinationPrebuildIds('moon', [], valid), ['earth', 'sun', 'moon']);
  /* Anticipate-6 signature: earth prebuilt at pad-ready, Moon
   * chosen later — exactly Moon remains, not earth again. */
  assert.deepEqual(A.destinationPrebuildIds('moon', ['earth', 'sun'], valid), ['moon']);
  assert.deepEqual(A.destinationPrebuildIds('moon', ['earth', 'sun', 'moon'], valid), []);
  assert.deepEqual(A.destinationPrebuildIds('manual', [], valid), [], 'manual: no destination compile');
  assert.deepEqual(A.destinationPrebuildIds('mars', ['earth', 'sun'], valid), ['mars']);
  assert.match(app, /destinationPrebuildIds\(dest,\[\.\.\.destinationPrebuilt\]/);
  const onchange = app.slice(app.indexOf("lcBind('lcMissionDestination'"));
  const handler = onchange.slice(0, onchange.indexOf("lcBind('lcTargetAlt'"));
  /* 153: pad destination choice records intent only (no pad compile
   * storm); destination build starts on SECO coast instead. */
  assert.match(handler, /153 pad destination choice records intent only/);
  assert.match(app, /if\(ev\.type==='seco'\)\{if\(typeof prebuildDestinationAtPadIdle==='function'\)prebuildDestinationAtPadIdle\(\);/,
    'SECO coast starts destination prebuild');
});

test('warmup needed-only: speculative back-side variants skipped, baseline count evidence', () => {
  const compiled = [];
  const renderer = { compile(o) { compiled.push(o.material.side); },
    getContext: () => ({ getExtension: () => null }) };
  const mat = (i, flip) => ({ type: 'ShaderMaterial', isShaderMaterial: true, side: 0,
    transparent: true, vertexShader: 'v'.repeat(10 + i), fragmentShader: 'f'.repeat(20 + i),
    userData: flip ? { sideFlip: true } : {},
    clone() { return { ...this, clone: this.clone }; } });
  const obj = (m) => ({ isMesh: true, material: m, geometry: { attributes: { position: {}, uv: {} } },
    children: [], clone() { return { ...this, material: this.material }; } });
  /* Log-shaped set: warmup queued 23 before. Model: 9 plain
   * distinct + 7 distinct shader materials of which only the
   * flame plume + fluid volume actually flip side. Before:
   * 9 + 7 front + 7 speculative back = 23. After: 9 + 7 + 2. */
  const plain = Array.from({ length: 9 }, (_, i) => obj({
    type: 'MeshStandardMaterial', side: 0, alphaTest: i / 10, map: i % 2 ? {} : null,
    normalMap: i % 3 ? {} : null, roughnessMap: i % 4 ? {} : null }));
  const shaders = Array.from({ length: 7 }, (_, i) => obj(mat(i, i < 2)));
  const w = R.createShaderWarmup(renderer, {}, {}, [...plain, ...shaders], () => true);
  const rep = w.report();
  /* fps219: alphaTest VALUE is a uniform (Three keys only
   * alphaTest>0), so the 9 plain materials are 6 distinct
   * programs, not 9: 6 + 7 front + 2 needed back = 15. */
  assert.equal(rep.queued, 15, 'needed-only + honest key warmup 23 -> 15 queued variants');
  assert.equal(rep.backSideVariants, 2, 'only flame + fluid back sides');
  assert.equal(rep.speculativeSkipped, 5, '5 speculative variants never compiled');
  while (w.report().queued) w.pump();
  assert.equal(compiled.filter((s) => s === 2).length, 2);
  assert.match(read('universe-flame.js'), /material\.userData\.sideFlip=true/);
  assert.match(read('lunx-launch.js'), /this\.mat\.userData\.sideFlip=true/);
  assert.match(app, /heavyChosen\?Object\.values\(L\.heavyFlames\|\|\{\}\):\[\]/,
    'Heavy flames warm only when Heavy chosen');
});

test('destination compile: needed objects only, deduped keys, relief progress, bounded wait', () => {
  const fn = app.slice(app.indexOf('function prebuildDestinationAtPadIdle'),
    app.indexOf('var destinationActivation='));
  assert.doesNotMatch(fn, /destinationScene\.traverse/, 'never compiles every copied body');
  assert.match(fn, /destinationMeshes\.get\(id\)/);
  assert.match(fn, /shaderProgramKey/, 'program-key dedupe before compile');
  assert.match(fn, /compiledKeys\.has\(key\)/);
  assert.match(fn, /phase:'relief',reliefPending:pending,waitedMs:waitedMs/,
    'progress recorder while relief finishes');
  assert.match(fn, /waitedMs>30000/, 'compile chunks not delayed ~100 s');
  assert.match(fn, /buildMs:Math\.round/, 'ready report carries build duration');
});

test('departure-ui staged sub-steps: hud, panel, controls separate frames', () => {
  const plan = A.handoffPlan({ mobile: true });
  assert.deepEqual(plan.steps.slice(2), /*240: plan is now activate-transfer, engage-chase, then UI sub-steps*/
    ['departure-ui-hud', 'departure-ui-panel', 'departure-ui-controls']);
  const fn = app.slice(app.indexOf('function lcContinueDragon(st)'), /*240: skip @world stub comment naming it first*/
    app.indexOf('async function lcLoadWeatherPack'));
  const order = plan.steps.map((n) => fn.indexOf("name:'" + n + "'"));
  assert.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])),
    'engage-chase -> hud -> panel -> controls ordered: ' + order);
  assert.match(app, /programSample\('handoff:'\+step\.name\)/, 'watchdog/ledger sample between sub-steps');
});

test('pad-only materials release budgeted at separation, staged recompile on return', () => {
  const window = {};
  vm.runInContext(read('lunx-model.js'), vm.createContext({ window, console, setTimeout }));
  const { createColdResourceManager } = window.LunxModel;
  const node = (geometry, material, children = []) => ({
    geometry, material, children, isMesh: !!geometry,
    traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); },
  });
  const mats = Array.from({ length: 6 }, () => ({
    isMaterial: true, disposals: 0, dispose() { this.disposals++; } }));
  const shared = { isMaterial: true, disposals: 0, dispose() { this.disposals++; } };
  const coldNodes = [...mats.map((m) => node(null, m)), node(null, shared)];
  const liveNode = node(null, shared);
  const scope = { children: [...coldNodes, liveNode] }; /* deep-local-98 */
  const mgr = createColdResourceManager(scope,
    { geometries: new Set(), textures: new Set(), materials: new Set([...mats, shared]) },
    { disposeBudget: 2, restoreCap: 2 });
  /* Pad phase: material dispose OFF (corrective storm guard). */
  let r = mgr.update(coldNodes);
  assert.equal(r.materials, 0);
  assert.equal(mats.every((m) => m.disposals === 0), true);
  /* Separation/handoff: ON, budgeted, shared protected. */
  mgr.setDisposeMaterials(true);
  r = mgr.update(coldNodes);
  assert.equal(r.materials, 2, 'first pump bounded at disposeBudget');
  while (mgr.report().disposeQueued) mgr.pumpDispose();
  assert.equal(mats.every((m) => m.disposals === 1), true, 'exclusive pad materials released');
  assert.equal(shared.disposals, 0, 'shared material never disposed');
  /* Return: OFF + capped restore recompiles staged. */
  mgr.setDisposeMaterials(false);
  r = mgr.update([]);
  assert.ok(r.materialsRestored <= 2, 'restore capped per window, no recompile storm');
  const lunx = read('lunx-model.js');
  /* 158: phase-named releaseFar/LaunchResidency replaced by
   * distance-only residency, which enables budgeted material
   * dispose; reset() gained component/capsule resets first. */
  assert.match(lunx, /distanceResidency\(distanceM\)\{[\s\S]*?coldManager\.setDisposeMaterials\?\.\(true\)/);
  assert.match(lunx, /reset\(\)\{resetComponentRegistry\(\);resetFlownCapsule\(\);streamLoading\(false\);coldManager\.setDisposeMaterials\?\.\(false\)/);
  assert.match(app, /queueDisposeBatch\(\[\.\.\.mats\]\)/, 'evicted surface materials dispose budgeted over frames (240: padEffectMaterialsQueued renamed into disposeSurfGroup)');
  assert.match(app, /effectWarmup\.enqueue\(L\.effectWarmupObjects,\{force:true\}\)/,
    'return-to-pad warmup re-enqueue recompiles staged');
});
