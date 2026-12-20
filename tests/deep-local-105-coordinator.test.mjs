/* deep-local-105 coordinator: app.js handler-less upload call sites.
 * queuePlanetTexture shed leaked private texture + never settled
 * onError (groundAtlasPending latch stuck); clouds shed leaked the
 * globe:earth-clouds shared ref. Both now essential/onCancel
 * exactly-once; idle sprite stays cancellable. Real queue segment. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

function harness() {
  const start = app.indexOf('var pendingTextureUploads=[];');
  const end = app.indexOf('/* Polish32 shared textures');
  assert.ok(start > 0 && end > start);
  const window = { UniverseRuntime: null };
  const issues = [];
  const ctx = vm.createContext({
    console: { warn() {}, log() {} }, window,
    performance: { now: () => 0 },
    loader: { load: (url, ok) => ok(ctx.__tex) },
    reportLoadIssue: (...a) => issues.push(a),
  });
  vm.runInContext(app.slice(start, end), ctx);
  const tex = () => { const t = { image: { width: 100, height: 100 },
    generateMipmaps: false, disposed: 0, dispose() { t.disposed++; } }; return t; };
  return { ctx, window, issues, tex, status: () => window.__textureUploadQueue() };
}
const tick = () => new Promise(r => setImmediate(r));
function fill(h, n, essential) {
  for (let i = 0; i < n; i++)
    h.ctx.queueTextureUpload(h.tex(), () => {},
      essential ? { essential: true, onCancel() {} } : { onCancel() {} });
}

test('105 coordinator: planet texture hard-ceiling shed settles onError, disposes once', async () => {
  const h = harness(); fill(h, 256, true);
  const t = h.tex(); h.ctx.__tex = t;
  let loaded = 0; const errs = [];
  h.ctx.queuePlanetTexture('x.jpg', () => loaded++, e => errs.push(e));
  await tick();
  assert.equal(loaded, 0);
  assert.equal(errs.length, 1, 'onError settled, latch can clear/retry');
  assert.equal(errs[0].code, 'TEXTURE_QUEUE_SHED');
  assert.equal(t.disposed, 1);
  assert.equal(h.status().lastShed.tag, 'planet-texture');
  assert.equal(h.status().lastShed.essential, true);
});

test('105 coordinator: idle sprite cancellable at soft cap; success unchanged', async () => {
  const h = harness(); fill(h, 64, false);
  const t = h.tex(); h.ctx.__tex = t;
  const errs = [];
  h.ctx.queuePlanetTexture('sprite.jpg', () => assert.fail('must shed'),
    e => errs.push(e), 20);
  await tick();
  assert.equal(errs.length, 1);
  assert.equal(errs[0].reason, 'upload-queue-full');
  assert.equal(t.disposed, 1);
  const h2 = harness(); const t2 = h2.tex(); h2.ctx.__tex = t2;
  let got = null;
  h2.ctx.queuePlanetTexture('sky.jpg', x => { got = x; },
    () => assert.fail('no error'));
  await tick(); h2.ctx.pumpTextureUploads();
  assert.equal(got, t2); assert.equal(t2.disposed, 0);
});

test('105 coordinator: assignment throw settles + disposes once, pump counts', async () => {
  const h = harness(); const t = h.tex(); h.ctx.__tex = t;
  const errs = [];
  h.ctx.queuePlanetTexture('x.jpg', () => { throw new Error('assign'); },
    e => errs.push(e));
  await tick(); h.ctx.pumpTextureUploads();
  assert.equal(errs.length, 1); assert.equal(t.disposed, 1);
  assert.equal(h.status().errors, 1);
});

test('105 coordinator: clouds annotated essential/onCancel release, source pins', () => {
  assert.match(app, /essential:true,tag:'globe:earth-clouds',onCancel:function\(\)\{if\(settled\)return;settled=true;if\(cloudMat\.alphaMap!==t\)releaseSharedTexture\(t,'globe:earth-clouds'\)/);
  assert.doesNotMatch(app, /queueTextureUpload\(texture,onLoad\)/);
  assert.match(app, /essential:!\{?\(Number\.isFinite\(priority\)&&priority>=20\)/);
});
