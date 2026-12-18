import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

// Owner crash 2026-12-18 deep-local-17:
//   null is not an object (evaluating
//   'document.getElementById('modeBadge').firstChild')
// Simulation detaches Observation chrome (.top contains #modeBadge)
// while shared setMode() still writes the badge. Same class as the
// surfTitle crash. Fix: detached descendants are registered and
// getElementById/querySelector fall back to the off-DOM node, plus
// explicit guards on modeBadge and the global error handler.

const app = readFileSync('app.js', 'utf8');

test('modeBadge and error handler are null-guarded', () => {
  assert.doesNotMatch(app, /getElementById\('modeBadge'\)\.firstChild/);
  assert.match(app, /var _badge=document\.getElementById\('modeBadge'\);if\(_badge&&_badge\.firstChild\)/);
  assert.match(app, /var d=document\.getElementById\('err'\);if\(d\)\{d\.style\.display='block'/);
});

test('detached Observation nodes resolve off-DOM, never null-crash', () => {
  const start = app.indexOf('var _obsDetached=[];');
  const end = app.indexOf('var UniverseEntry=', start);
  assert.ok(start > 0 && end > start, 'detach block found');
  const block = app.slice(start, end);

  class El {
    constructor(id, cls = '') {
      this.id = id; this.children = []; this.parentNode = null;
      this.isConnected = true; this.firstChild = { textContent: '' };
      this.classList = { contains: c => cls.split(' ').includes(c) };
      this._cls = cls;
    }
    querySelectorAll(sel) {
      const out = [];
      const walk = e => { for (const c of e.children) { if (c.id) out.push(c); walk(c); } };
      walk(this); return out;
    }
  }
  const body = new El('', 'body');
  body.replaceChild = (marker, el) => { el.parentNode = null; el.isConnected = false; marker.parentNode = body; };
  const badge = new El('modeBadge', 'badge');
  const top = new El('', 'top'); top.children = [badge];
  badge.parentNode = body; top.parentNode = body;
  const byId = { modeBadge: badge };
  const document = {
    getElementById: id => (byId[id] && byId[id].isConnected ? byId[id] : null),
    querySelector: sel => (sel === '.top' && top.isConnected ? top : null),
    createComment: () => ({ parentNode: null }),
  };
  const fn = new Function('document', block +
    ';return {removeObservationComponents, restoreObservationComponents};');
  const api = fn(document);
  api.removeObservationComponents();
  assert.equal(top.isConnected, false, 'Observation chrome removed from DOM');
  const found = document.getElementById('modeBadge');
  assert.ok(found, 'detached modeBadge still resolves for shared-code writes');
  found.firstChild.textContent = '🚀 FALCON 9 LAUNCH\n'; // the owner crash line
  assert.equal(document.querySelector('#modeBadge'), badge);
  assert.equal(document.querySelector('.badge'), badge);
  assert.equal(document.getElementById('neverExisted'), null);
  api.restoreObservationComponents();
});

test('every P.* / UniversePhysics.* use is a real export', () => {
  globalThis.window = globalThis;
  // universe-physics.js assigns root.UniversePhysics (window||globalThis)
  const src = readFileSync('universe-physics.js', 'utf8');
  new Function(src)();
  const P = globalThis.UniversePhysics;
  assert.ok(P && typeof P.cross === 'function', 'physics exports loaded');
  const missing = [];
  for (const f of readdirSync('.').filter(x => x.endsWith('.js'))) {
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/\b(?:P|UniversePhysics)\.([A-Za-z_$][\w$]*)/g)) {
      if (!(m[1] in P)) missing.push(`${f}: ${m[1]}`);
    }
  }
  assert.deepEqual([...new Set(missing)], [], 'missing physics exports');
});

test('no direct deref of ids absent from both entry shells', () => {
  const shells = ['simulation.html', 'observation.html']
    .map(f => new Set([...readFileSync(f, 'utf8').matchAll(/id="([^"]+)"/g)].map(m => m[1])));
  const created = new Set();
  for (const f of readdirSync('.').filter(x => x.endsWith('.js'))) {
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/\.id\s*=\s*['"]([^'"]+)['"]/g)) created.add(m[1]);
    for (const m of s.matchAll(/id=["']([A-Za-z][\w-]*)["']/g)) created.add(m[1]);
  }
  const bad = [];
  for (const f of readdirSync('.').filter(x => x.endsWith('.js'))) {
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/getElementById\(['"]([^'"]+)['"]\)\.(?!\?)/g)) {
      if (!shells[0].has(m[1]) && !created.has(m[1])) bad.push(`${f}: ${m[1]}`);
    }
  }
  assert.deepEqual([...new Set(bad)], [], 'direct deref of absent id');
});
