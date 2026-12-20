/* deep-local-103 tranche (local only, no stamp bump, headless
 * != fixed): layeredPaths per-node entry allocations.
 * Was: a {o,path} stack entry per child push + a {name,parent}
 * link per walked node (~2 transient objects/node, ~10k on the
 * real ~5k-node scene per report()) + a names array per layered
 * hit + kidsOf's [] for non-array children. Now: parallel pooled
 * stacks (nodes + depths in the census visStack) and a pooled
 * path[depth] name array, joined in place only for layered
 * nodes. Retained pooled-array capacity is bounded
 * (MAX_RETAINED_WALK_SLOTS): a pathological walk drops the
 * arrays instead of keeping ~250k slots for the page's life;
 * the real scene stays under the bound. Visit order, getter
 * order/count, counters, caps and output are bit-identical —
 * proven below against an oracle implementing the old entry/
 * link algorithm, incl. cycle/shared/invalid/corrupt graphs.
 * Only remaining allocations: the returned array, its entry
 * objects and their path strings. No quality/behaviour change. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const SP = require('../universe-surface-passes.js');

const node = (name, mask = 1, kids = [], extra = {}) =>
  ({ name, children: kids, visible: true, layers: { mask }, ...extra });

/* Oracle: the pre-103 algorithm verbatim in shape (entry objects,
 * linked-list path, names array), so equality is against the old
 * semantics, not against the new implementation's own logic. */
function oracleLayered(scene, out) {
  const MAX_WALK_NODES = SP.MAX_WALK_NODES, MAX_LAYERED_PATHS = 10000;
  const paths = [];
  let truncated = 0, sharedSkipped = 0, invalidSkipped = 0;
  const isNode = (o) => !!o && (typeof o === 'object' || typeof o === 'function');
  if (!isNode(scene)) {
    if (out) { out.truncated = 0; out.sharedSkipped = 0; out.invalidSkipped = scene ? 1 : 0; }
    return paths;
  }
  const seen = new Set(), stack = [{ o: scene, path: null }];
  let walked = 0;
  while (stack.length) {
    const item = stack.pop(), o = item.o;
    if (!isNode(o)) { invalidSkipped++; continue; }
    if (seen.has(o)) { sharedSkipped++; continue; }
    if (walked >= MAX_WALK_NODES) { truncated += 1 + stack.length; break; }
    seen.add(o); walked++;
    const m = (o.layers && o.layers.mask) || 0;
    const here = { name: item.path ? (o.name || o.type || '?') : (o.name || o.type || 'scene'), parent: item.path };
    if (m & 6) {
      if (paths.length >= MAX_LAYERED_PATHS) truncated++;
      else {
        const names = [];
        for (let q = here; q; q = q.parent) names.push(q.name);
        paths.push({ path: names.reverse().join(' > '), mask: m,
          visible: o.visible !== false,
          drawable: !!(o.isMesh || o.isLine || o.isPoints || o.isSprite),
          light: !!o.isLight });
      }
    }
    const kids = Array.isArray(o.children) ? o.children : [];
    for (let i = kids.length - 1; i >= 0; i--) stack.push({ o: kids[i], path: here });
  }
  if (out) { out.truncated = truncated; out.sharedSkipped = sharedSkipped; out.invalidSkipped = invalidSkipped; }
  return paths;
}
function assertSame(scene, label) {
  const so = {}, sn = {};
  assert.deepEqual(SP.layeredPaths(scene, sn), oracleLayered(scene, so), label);
  assert.deepEqual(sn, so, label + ' stats');
  return sn;
}

test('103 layered: sane tree, fallbacks, invisible, order bit-identical', () => {
  const scene = node('scene', 1, [
    node('group', 1, [
      node('dome', 4, [], { isMesh: true }),
      node('stars', 4, [node('bin0', 4, [], { isPoints: true })]),
      node('', 2, [], { type: 'DirectionalLight', isLight: true }),
      { children: [], visible: true, layers: { mask: 6 }, isSprite: true }, /* no name/type -> '?' */
      node('hidden', 1, [node('halo', 4, [], { isMesh: true })], { visible: false }),
      node('plain', 1, [node('mesh', 1, [], { isMesh: true })]),
    ]),
    node('globe', 2, [node('globeChild', 2, [], { isMesh: true })]),
  ]);
  const got = SP.layeredPaths(scene, {});
  assert.deepEqual(got.map((p) => p.path), [
    'scene > group > dome',
    'scene > group > stars',
    'scene > group > stars > bin0',
    'scene > group > DirectionalLight',
    'scene > group > ?',
    'scene > group > hidden > halo', /* invisible ancestor still traversed */
    'scene > globe',
    'scene > globe > globeChild',
  ]);
  assertSame(scene, 'sane');
  /* Unnamed root falls back to 'scene'; numeric/object names join-coerce as before. */
  assertSame({ children: [node(42, 2), node({ toString: () => 'obj' }, 4)], layers: { mask: 2 } }, 'root fallback + coercion');
  assert.deepEqual(SP.layeredPaths(null, {}), []);
  const st = {}; assert.deepEqual(SP.layeredPaths(42, st), []);
  assert.equal(st.invalidSkipped, 1);
  /* Non-array children: no kidsOf [] allocation, no throw, exact. */
  assertSame(node('scene', 2, 'junk'), 'string children');
  assertSame(node('scene', 1, [node('a', 2, null), node('b', 4, undefined)]), 'null children');
});

test('103 layered: stale deeper path names never leak into a shallower branch', () => {
  /* Deep layered branch first (path array grows + joins at depth 4),
   * then shallow layered siblings: path must be exactly their own
   * ancestors, and a later deep branch must refill every depth. */
  const scene = node('scene', 1, [
    node('a', 1, [node('a1', 1, [node('a2', 1, [node('deep', 2)])])]),
    node('b', 4),
    node('c', 1, [node('c1', 2, [node('c2', 4)])]),
    node('d', 2),
  ]);
  assert.deepEqual(SP.layeredPaths(scene, {}).map((p) => p.path), [
    'scene > a > a1 > a2 > deep',
    'scene > b',
    'scene > c > c1',
    'scene > c > c1 > c2',
    'scene > d',
  ]);
  assertSame(scene, 'branch refill');
});

test('103 layered: seeded random cyclic/shared/corrupt graphs identical to oracle', () => {
  let s = 987654321;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let trial = 0; trial < 150; trial++) {
    const n = 1 + Math.floor(rnd() * 100), nodes = [];
    for (let i = 0; i < n; i++) {
      const o = { children: [], visible: rnd() > 0.2,
        layers: { mask: [0, 1, 2, 4, 6, 7][Math.floor(rnd() * 6)] },
        isMesh: rnd() > 0.5, isLight: rnd() > 0.8, isSprite: rnd() > 0.9 };
      if (rnd() > 0.2) o.name = 'n' + i; else if (rnd() > 0.5) o.type = 'T' + i;
      if (rnd() > 0.9) o.children = 'junk';
      nodes.push(o);
    }
    for (let i = 0; i < n; i++) {
      if (!Array.isArray(nodes[i].children)) continue;
      const k = Math.floor(rnd() * 5);
      for (let j = 0; j < k; j++) {
        const r = rnd();
        nodes[i].children.push(r < 0.05 ? null : r < 0.1 ? 'junk' : nodes[Math.floor(rnd() * n)]);
      }
    }
    assertSame(nodes[0], 'random trial ' + trial);
  }
});

test('103 layered: deep chain, layered-entry cap and walk cap exact', () => {
  const chain = (n, maskFn) => {
    const root = node('scene', 1); let cur = root;
    for (let i = 1; i < n; i++) { const o = node('n' + i, maskFn(i)); cur.children.push(o); cur = o; }
    return root;
  };
  assertSame(chain(50000, (i) => (i === 25000 || i === 49999) ? 2 : 1), 'deep 50k');
  const capped = assertSame(chain(15000, () => 2), 'all-layered 15k');
  assert.equal(SP.layeredPaths(chain(15000, () => 2), {}).length, 10000, 'entry cap');
  assert.equal(capped.truncated, 4999, 'excess layered counted (root is mask 1)');
  /* Wide tree past MAX_WALK_NODES: truncation counts the un-popped
   * stack exactly as the entry-object version did. */
  const wide = node('scene', 1);
  for (let i = 0; i < SP.MAX_WALK_NODES + 5; i++) {
    wide.children.push(node('c' + i, i % 50000 === 0 ? 4 : 1));
  }
  const wst = assertSame(wide, 'wide over walk cap');
  assert.equal(wst.truncated, 6);
  /* After pathological walks (pooled arrays trimmed), small walks
   * and the sibling census/visited walks stay exact. */
  const small = node('scene', 1, [node('x', 2, [], { isMesh: true })]);
  assert.deepEqual(SP.layeredPaths(small, {}).map((p) => p.path), ['scene > x']);
  assert.equal(SP.census(small).nodes, 2);
  assert.equal(SP.visitedCount(small, {}), 2);
  assertSame(small, 'small after trim');
});

test('103 layered: name read once per node; reentrant + throwing getters safe', () => {
  /* Ancestor name is read once at visit, not once per layered
   * descendant (the deferred-read alternative would re-read). */
  let nameReads = 0;
  const anc = { children: [], visible: true, layers: { mask: 1 } };
  Object.defineProperty(anc, 'name', { get() { nameReads++; return 'anc'; } });
  for (let i = 0; i < 20; i++) anc.children.push(node('leaf' + i, 2));
  const scene = node('scene', 1, [anc]);
  assert.equal(SP.layeredPaths(scene, {}).length, 20);
  assert.equal(nameReads, 1, 'ancestor name read exactly once');

  /* Poison name getter re-entering layeredPaths + census mid-walk:
   * inner walks take the fresh fallback, outer path stays exact. */
  const other = node('other', 1, [node('inner', 4, [], { isMesh: true })]);
  let inner = null, innerCensus = null, fired = false;
  const trap = { children: [node('trapChild', 2)], visible: true, layers: { mask: 2 } };
  Object.defineProperty(trap, 'name', {
    get() {
      if (!fired) { fired = true; inner = SP.layeredPaths(other, {}); innerCensus = SP.census(other); }
      return 'trap';
    },
  });
  const root = node('scene', 1, [trap, node('after', 4)]);
  assert.deepEqual(SP.layeredPaths(root, {}).map((p) => p.path),
    ['scene > trap', 'scene > trap > trapChild', 'scene > after']);
  assert.deepEqual(inner.map((p) => p.path), ['other > inner']);
  assert.equal(innerCensus.nodes, 2);
  assertSame(root, 'exact after reentrancy');

  /* Throwing children getter: propagates, scratch released. */
  const bomb = node('bomb', 2);
  Object.defineProperty(bomb, 'children', { get() { throw new Error('poison'); } });
  assert.throws(() => SP.layeredPaths(node('scene', 1, [bomb]), {}), /poison/);
  assertSame(other, 'exact after throw');
  assert.equal(SP.census(other).nodes, 2, 'busy released after throw');
});

test('103 layered: interleaved census/visited/layered/report repeat-identical', () => {
  const scene = node('scene', 1, []), group = node('group', 1, []);
  group.parent = scene; scene.children.push(group);
  const dome = node('dome', 4, [], { isMesh: true });
  const pad = node('pad', 1, [node('padMesh', 1, [], { isMesh: true })]);
  const sun = node('globeSun', 2, [], { isLight: true });
  group.children.push(dome, pad, sun);
  dome.parent = pad.parent = sun.parent = group;
  const globe = node('globe', 2, [node('globeMesh', 2, [], { isMesh: true })]);
  globe.parent = scene; scene.children.push(globe);
  const ctx = { scene, group, borrowed: [globe], sky: { dome, globeSun: sun } };
  const l1 = SP.layeredPaths(scene, {}), c1 = SP.census(scene), v1 = SP.visitedCount(scene, {});
  assert.deepEqual(SP.layeredPaths(scene, {}), l1, 'layered repeat');
  assert.deepEqual(SP.census(scene), c1, 'census after layered (visStack depth reuse cleared)');
  assert.equal(SP.visitedCount(scene, {}), v1);
  assert.deepEqual(SP.layeredPaths(scene, {}), l1, 'layered after census');
  const r1 = SP.report(ctx), r2 = SP.report(ctx);
  assert.deepEqual(r2, r1, 'report repeat identical');
  assert.deepEqual(r1.layered, l1);
  assert.equal(pad.visible, true, 'prune restored after report');
});

test('103 layered: source shape — no per-node entry/link/names allocations', () => {
  const src = read('universe-surface-passes.js');
  const seg = src.slice(src.indexOf('function layeredPaths'),
    src.indexOf('/* Roots to hide'));
  assert.ok(!seg.includes('stack.push({'), 'no {o,path} stack entries');
  assert.ok(!seg.includes('var here'), 'no {name,parent} path links');
  assert.ok(!/var names|names\.push|names\.reverse/.test(seg), 'no names array per layered hit');
  assert.ok(!seg.includes('kidsOf(o)'), 'no kidsOf [] fallback per node');
  assert.match(seg, /depths\.push\(depth \+ 1\)/, 'parallel depth stack');
  assert.match(seg, /path\[depth\] =/, 'pooled path names by depth');
  assert.match(seg, /path\.join\(' > '\)/, 'in-place join for layered nodes only');
  assert.match(src, /MAX_RETAINED_WALK_SLOTS/, 'retained scratch capacity bounded');
  assert.equal((src.match(/new Set/g) || []).length, 2,
    'deep-local-102 Set pin preserved (scratch init + reentrant fallback)');
});
