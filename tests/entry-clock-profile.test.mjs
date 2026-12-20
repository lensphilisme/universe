import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');

/* Owner phone, takeover-1, entry: "ReferenceError: Can't find
 * variable: body" at app.js:4031, 3D view interrupted. Root cause:
 * syncClockProfile() used bare `body.classList` — no such global
 * (no element with id="body" for named access either) — while the
 * line above correctly used document.body. It fires on the first
 * animate frame after entry, when _clockPhysical (null) first
 * differs from the profile, and on every profile flip after.
 * These tests execute the production function verbatim. */

function extractSyncClockProfile() {
  const start = app.indexOf('function currentClockProfile()');
  assert.ok(start >= 0, 'syncClockProfile present in app.js');
  const end = app.indexOf('\nfunction setSpeed(', start);
  assert.ok(end > start, 'syncClockProfile body bounded');
  return app.slice(start, end);
}

function makeSandbox(chosen) {
  const classes = new Set(['launch-hud-open']);
  const classList = {
    toggle: (c, on) => { on ? classes.add(c) : classes.delete(c); return !!on; },
    remove: (...cs) => cs.forEach(c => classes.delete(c)),
    add: (...cs) => cs.forEach(c => classes.add(c)),
    contains: c => classes.has(c),
  };
  const el = () => ({ disabled: false });
  const sandbox = {
    window: { UniverseEntry: { chosen } },
    document: {
      body: { classList },
      getElementById: () => el(),
      querySelectorAll: () => [],
    },
    clockProfile: 'overview',
    clockSpeeds: { overview: 86400, mission: 1 },
    setSpeed: () => {},
    _clockPhysical: null,
    lcHudBubbleSync: () => { sandbox.hudSyncs++; },
    hudSyncs: 0,
    /* deep-local-65 UniverseState: clock/view/flight globals moved into S */
    S: { clock: { dirSign: 1 }, view: { mode: 'solar', surfaceActive: false },
      flight: { launchActive: false, simOrbit: null, physicalTransfer: null, travelAnim: null } },
    flight: { active: false }, launchState: null,
    syncMotionUI: () => {}, syncClockUI: () => {},
    classes,
  };
  vm.createContext(sandbox);
  vm.runInContext(extractSyncClockProfile(), sandbox);
  return sandbox;
}

test('entry route: first syncClockProfile after choosing Simulation does not throw', () => {
  const s = makeSandbox('simulation');
  s.syncClockProfile(); // _clockPhysical null -> changed: the owner crash
  assert.equal(s.classes.has('sim-clock-context'), true);
  assert.equal(s.classes.has('launch-hud-open'), false,
    'HUD bubble collapsed on Simulation entry, as intended');
  assert.equal(s.hudSyncs, 1);
});

test('entry route: first syncClockProfile after choosing Observation does not throw', () => {
  const s = makeSandbox('observation');
  s.syncClockProfile();
  assert.equal(s.classes.has('sim-clock-context'), false);
  assert.equal(s.hudSyncs, 1);
});

test('profile flips both ways and steady frames stay clean', () => {
  const s = makeSandbox('observation');
  s.syncClockProfile();
  s.syncClockProfile(); // steady: no change, no throw, no re-sync
  assert.equal(s.hudSyncs, 1);
  s.window.UniverseEntry.chosen = 'simulation';
  s.classes.add('launch-hud-open');
  s.syncClockProfile();
  assert.equal(s.classes.has('sim-clock-context'), true);
  assert.equal(s.classes.has('launch-hud-open'), false);
  s.window.UniverseEntry.chosen = 'observation';
  s.syncClockProfile();
  assert.equal(s.classes.has('sim-clock-context'), false);
  assert.equal(s.hudSyncs, 3);
});

test('exact Simulation entry route: click -> choose -> syncClockProfile flip -> pad setup', () => {
  /* Owner screenshot: tapping Simulation landed in the solar/orbit
   * view with the red banner, never the pad. Route in app.js:
   * entryPickSimulation click -> choose('simulation') sets
   * UniverseEntry.chosen, hides the picker, calls syncClockProfile()
   * (profile overview->mission, _clockPhysical null->changed) and
   * only afterwards schedules setMode('launch'). The bare-body throw
   * at the flip aborted choose() before any launch setup ran. */
  assert.match(app, /__entryPendingChoice[\s\S]{0,200}choose\(_pending\)/,
    'locked Simulation page routes pending choice to choose(simulation)');
  const chooseStart = app.indexOf('function choose(kind,qa){') /* deep-local-89 */;
  const choose = app.slice(chooseStart, app.indexOf('UniverseEntry.choose=choose;', chooseStart));
  const order = [
    "UniverseEntry.chosen=kind",
    "syncClockProfile()",
    "setLaunchAssetGate('loading'",
    "setMode('launch')",
  ].map(s => choose.indexOf(s));
  assert.ok(order.every(i => i >= 0), 'every entry-route step present in choose()');
  assert.deepEqual(order, [...order].sort((a, b) => a - b),
    'syncClockProfile flip runs before launch-gate/pad setup — a throw there strands entry in solar view');
  /* And that flip itself, executed verbatim with chosen=simulation
   * from the cold _clockPhysical=null state, completes (test 1) —
   * so choose() now reaches the gate and setMode('launch'). */
  const s = makeSandbox('simulation');
  s.syncClockProfile();
  assert.equal(s.classes.has('sim-clock-context'), true);
});

test('no bare body. reference remains in app.js outside locals/params/comments', () => {
  /* Strip block/line comments, then every remaining `body.` must be
   * document.body, a property access (x.body), or a local/param
   * named body declared in the same file region. The crash line
   * was the only bare global; pin it gone and pin the fix present. */
  const code = app
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
  assert.doesNotMatch(code, /(^|[^A-Za-z0-9_$.])body\.classList/,
    'bare body.classList (the takeover-1 entry crash) must not return');
  assert.match(extractSyncClockProfile(),
    /document\.body\.classList\.remove\('launch-hud-open'\)/,
    'syncClockProfile uses document.body like the line above it');
});
