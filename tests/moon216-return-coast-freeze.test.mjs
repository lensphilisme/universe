import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

/* moon216: browser return-coast freeze at T+46d 23:07:28,
 * elapsed frozen, fps alive. Cached fast-phase gravity
 * points are pooled physicalGravityPoints slots; the
 * non-fast return-correction phase rebuilt the same pool
 * and stripped p0/v0/a0, then fast return-coast reused
 * the cache within its 300 s refresh window and threw on
 * x.p0[0] every frame. The travel-step catch swallowed it
 * and requeued, so elapsed never advanced.
 * Fix: validate cache shape before reuse, invalidate the
 * cache on any non-fast rebuild, and make return-correction
 * a fast phase. */
test('moon216 pts cache cannot be reused after pool strip', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const sim = readFileSync(
    new URL('../simulation-app.js', import.meta.url), 'utf8');
  for (const src of [app, sim]) {
    assert.match(src,
      /f\._ptsCache\.pts\.every\(x=>!x\.v\|\|\(x\.p0&&x\.v0&&x\.a0\)\)/);
    assert.match(src, /else f\._ptsCache=null;/);
    assert.match(src,
      /_RETURN_FAST_PHASES=\[[^\]]*'return-correction'/);
  }
  /* Logic: a stripped pooled point must fail validation. */
  const stripped = [{ id: 'earth', v: [1, 0, 0] },
    { id: 'moon', v: [0, 1, 0] }];
  assert.equal(
    stripped.every(x => !x.v || (x.p0 && x.v0 && x.a0)), false);
  const intact = [{ id: 'earth', v: [1, 0, 0],
    p0: [0, 0, 0], v0: [1, 0, 0], a0: [0, 0, 0] }];
  assert.equal(
    intact.every(x => !x.v || (x.p0 && x.v0 && x.a0)), true);
});
