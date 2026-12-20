import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* deep-local-104 tranche: streaming ephemeris row parser.
 * Reproduced before the fix (all inside the deep-local-103 byte
 * caps, heap measured in Node): an 11.4 MiB body with 4M empty
 * objects in a pad field landed after building a ~233 MiB
 * JSON.parse graph; 1.5M tiny rows (30.4 MiB) built ~130 MiB
 * before flattenRows' row cap rejected them; one row with 8M
 * fields (15.3 MiB) landed with a ~61 MiB graph; a 0.86 MiB
 * manifest of empty objects built ~18 MiB and landed. Rows now
 * stream into the flat Float64Array under row/field/token/node/
 * depth/key caps, manifests build under node/depth/string caps,
 * and retained rows across all caches are aggregate-capped.
 * Caps fail closed (reader cancelled at the crossing chunk,
 * calculated fallback), never truncated/substituted ephemeris. */

const SRC = readFileSync(new URL('../universe-ephemeris.js', import.meta.url), 'utf8');
const enc = new TextEncoder();
const JD0 = 2440587.5;
const ROWS = [[JD0, 19596, 0, 0, 0, 0.21, 0], [JD0 + 1, 19596, 18144, 0, 0, 0.21, 0]];
const resp = x => ({ ok: true, json: async () => x });
const MiB = 1048576;

function streamResp(bytes, chunkSize = 65536) {
  const stats = { delivered: 0, cancelled: false, reads: 0 };
  let i = 0;
  const r = { ok: true, headers: { get: () => null },
    body: { getReader: () => ({
      read: async () => {
        stats.reads++;
        if (i >= bytes.byteLength) return { done: true };
        const v = new Uint8Array(bytes.buffer, bytes.byteOffset + i,
          Math.min(chunkSize, bytes.byteLength - i));
        i += v.byteLength; stats.delivered += v.byteLength;
        return { done: false, value: v };
      },
      cancel: async () => { stats.cancelled = true; },
      releaseLock() {} }),
      cancel: async () => { stats.cancelled = true; } },
    json: async () => { throw Error('json() must not be used'); },
    arrayBuffer: async () => { throw Error('arrayBuffer() must not be used'); } };
  return { r, stats };
}
async function load(fetchMock, extra = {}) {
  const w = {};
  const issues = [];
  w.UniverseLoadIssue = (label, fallback) => issues.push([label, fallback]);
  new Function('window', 'fetch', 'Date', SRC)(w, fetchMock, extra.Date || Date);
  const E = w.UniverseEphemeris;
  await E.start();
  return { E, issues };
}
/* Legacy charon streamed from bytes; io sibling via json(). */
const charonBytes = (bytes, chunkSize) => {
  const s = streamResp(bytes, chunkSize);
  const fetchMock = async path => {
    if (path.endsWith('ephemeris/manifest.json'))
      return resp({ charon: { file: 'charon.json' }, io: { file: 'io.json' } });
    if (path.endsWith('charon.json')) return s.r;
    if (path.endsWith('io.json')) return resp({ rows: ROWS });
    return { ok: false };
  };
  return { fetchMock, stats: s.stats };
};
const tinyRowsPayload = n => {
  const parts = ['{"rows":['];
  for (let i = 0; i < n; i++) parts.push(`[${i},0,0,0,0,0,0],`);
  parts.push(`[${n},0,0,0,0,0,0]]}`);
  return enc.encode(parts.join(''));
}; /* n+1 rows, epochs 0..n */

test('104 amplification: pad object graph cut at node cap, sibling loads', async () => {
  const payload = enc.encode('{"rows":' + JSON.stringify(ROWS) +
    ',"pad":[' + '{},'.repeat(4000000) + '{}]}');
  const { fetchMock, stats } = charonBytes(payload);
  const { E, issues } = await load(fetchMock);
  assert.equal(E.get('charon', 0), null, 'pad-graph body not landed (was: ~233 MiB graph, landed)');
  assert.equal(stats.cancelled, true, 'reader cancelled at cap');
  assert.ok(stats.delivered < MiB, `stopped early, delivered ${stats.delivered} of ${payload.byteLength}`);
  assert.ok(E.get('io', 0), 'sibling legacy body still loads');
  assert.ok(issues.some(([l]) => l === 'Ephemeris cache'), 'honest load issue reported');
});

test('104 amplification: tiny rows past row cap cut early; exactly cap lands', async () => {
  const over = tinyRowsPayload(200000); /* cap crossed mid-body */
  const a = charonBytes(over);
  const { E: E1 } = await load(a.fetchMock);
  assert.equal(E1.loaded(), 1, 'only sibling io landed (was: full graph built, then rejected)');
  assert.equal(a.stats.cancelled, true);
  assert.ok(a.stats.delivered < over.byteLength, 'reader stopped before draining body');
  const exact = tinyRowsPayload(131071); /* 131,072 rows = MAX_ROWS */
  const b = charonBytes(exact);
  const { E: E2 } = await load(b.fetchMock);
  assert.equal(E2.loaded(), 2, 'exactly MAX_ROWS rows lands');
  assert.equal(b.stats.cancelled, false);
  assert.equal(E2.residentBytes(), (131072 + 2) * 7 * 8, 'flat retained exactly');
});

test('104 amplification: field/token/string/key/depth caps fail closed', async () => {
  const cases = [
    ['8M-field row', '{"rows":[[' + JD0 + ',' + '0,'.repeat(8000000) +
      '0],[' + (JD0 + 1) + ',0,0,0,0,0,0]]}'],
    ['17-field row', JSON.stringify({ rows: [[JD0, ...Array(16).fill(0)],
      [JD0 + 1, 0, 0, 0, 0, 0, 0]] })],
    ['giant number token', '{"rows":[[' + JD0 + ',' + '1'.repeat(8000000) +
      ',0,0,0,0,0],[' + (JD0 + 1) + ',0,0,0,0,0,0]]}'],
    ['65-char number token', '{"rows":[[' + JD0 + ',1.' + '0'.repeat(62) +
      '1,0,0,0,0,0],[' + (JD0 + 1) + ',0,0,0,0,0,0]]}'],
    ['4097-char metadata string', JSON.stringify(
      { note: 'x'.repeat(4097), rows: ROWS })],
    ['65 top-level keys', JSON.stringify(Object.fromEntries(
      [...Array(64)].map((_, i) => ['k' + i, 0]).concat([['rows', ROWS]])))],
    ['depth-17 skipped nesting', '{"pad":' + '['.repeat(16) + '0' +
      ']'.repeat(16) + ',"rows":' + JSON.stringify(ROWS) + '}'],
    ['non-monotonic epochs', JSON.stringify({ rows: [ROWS[1], ROWS[0]] })],
    ['short row', JSON.stringify({ rows: [[JD0, 1, 2], ROWS[1]] })],
    ['non-finite field', '{"rows":[[' + JD0 +
      ',1e999,0,0,0,0,0],[' + (JD0 + 1) + ',0,0,0,0,0,0]]}'],
    ['string field', JSON.stringify({ rows: [[JD0, 'x', 0, 0, 0, 0, 0], ROWS[1]] })],
  ];
  for (const [name, text] of cases) {
    const { fetchMock, stats } = charonBytes(enc.encode(text));
    const { E } = await load(fetchMock);
    assert.equal(E.get('charon', 0), null, name + ' not landed');
    assert.equal(stats.cancelled, true, name + ' reader cancelled');
    assert.ok(E.get('io', 0), name + ': sibling still loads');
  }
  /* At-cap counterparts land: 16 fields, 64-char token, 4096-char
   * string, depth-16 nesting. */
  const okCases = [
    ['16-field row', JSON.stringify({ rows: [[JD0, 19596, 0, 0, 0, 0.21, 0,
      ...Array(9).fill(0)], ROWS[1]] })],
    ['64-char number token', '{"rows":[[' + JD0 + ',19596.' + '0'.repeat(57) +
      '1,0,0,0,0.21,0],[' + (JD0 + 1) + ',19596,18144,0,0,0.21,0]]}'],
    ['4096-char metadata string', JSON.stringify(
      { note: 'x'.repeat(4096), rows: ROWS })],
    ['depth-16 skipped nesting', '{"pad":' + '['.repeat(15) + '0' +
      ']'.repeat(15) + ',"rows":' + JSON.stringify(ROWS) + '}'],
  ];
  for (const [name, text] of okCases) {
    const { fetchMock } = charonBytes(enc.encode(text));
    const { E } = await load(fetchMock);
    assert.ok(E.get('charon', 0), name + ' lands');
  }
});

test('104 manifest: node cap exact boundary, object graph rejected', async () => {
  const mk = padCount => enc.encode(JSON.stringify(
    { bodies: { 'spice-earth': { file: 'earth.json' } },
      pad: Array(padCount).fill(0) }));
  /* Nodes: root, bodies key+obj, spice-earth key+obj, file key+str,
   * pad key+arr = 9, plus one per pad number. Cap 8192. */
  for (const [padCount, lands] of [[8183, true], [8184, false]]) {
    const s = streamResp(mk(padCount));
    const { E } = await load(async path => {
      if (path.endsWith('spice/manifest.json')) return s.r;
      if (path.endsWith('earth.json')) return resp({ rows: ROWS });
      return { ok: false };
    });
    assert.equal(E.spiceLoaded(), lands ? 1 : 0, `manifest nodes ${9 + padCount}`);
    assert.equal(s.stats.cancelled, !lands);
  }
  const graph = enc.encode('{"bodies":{"spice-earth":{"file":"earth.json"}},' +
    '"pad":[' + '{},'.repeat(300000) + '{}]}');
  const s = streamResp(graph);
  const { E } = await load(async path => {
    if (path.endsWith('spice/manifest.json')) return s.r;
    if (path.endsWith('earth.json')) return resp({ rows: ROWS });
    if (path.endsWith('ephemeris/manifest.json'))
      return resp({ charon: { file: 'charon.json' } });
    if (path.endsWith('charon.json')) return resp({ rows: ROWS });
    return { ok: false };
  });
  assert.equal(E.spiceLoaded(), 0, 'empty-object manifest graph rejected (was: landed)');
  assert.ok(s.stats.delivered < graph.byteLength / 2,
    `manifest reader stopped early: ${s.stats.delivered} of ${graph.byteLength}`);
  assert.ok(E.get('charon', 0), 'legacy unaffected');
});

test('104 syntax: invalid JSON rejected, split tokens/escapes exact', async () => {
  const bad = [
    '{"rows":[[1,0,0,0,0,0,0],]}',           /* trailing comma */
    '{"rows":[[01,0,0,0,0,0,0],[2,0,0,0,0,0,0]]}', /* leading zero */
    '{"rows":[[+1,0,0,0,0,0,0],[2,0,0,0,0,0,0]]}',
    '{"rows":[[.5,0,0,0,0,0,0],[2,0,0,0,0,0,0]]}',
    '{"rows":[[1e,0,0,0,0,0,0],[2,0,0,0,0,0,0]]}',
    '{"note":"unterminated,"rows":[]}',
    '{"note":"bad\\xescape","rows":[]}',
    '{"note":"ctrl\u0001char","rows":[]}',
    '{"rows":' + JSON.stringify(ROWS) + '} trailing',
    '{"rows":' + JSON.stringify(ROWS),        /* truncated */
    '', '   ', 'null', '[1,2,3]', '{"rows":null}',
  ];
  for (const text of bad) {
    const { fetchMock } = charonBytes(enc.encode(text));
    const { E } = await load(fetchMock);
    assert.equal(E.get('charon', 0), null, JSON.stringify(text.slice(0, 40)));
  }
  /* 1-byte chunks: escapes, surrogate pair, exponent, BOM, centre
   * after rows, duplicate rows (last wins). */
  const text = '﻿{"note":"é\\uD83D\\uDE00\\n\\"q\\"","rows":[[1,9,9,9,9,9,9]],' +
    '"rows":[[' + JD0 + ',1.9596e4,0,0,0,2.1E-1,0],[' + (JD0 + 1) +
    ',19596,18144,0,0,0.21,0]],"center":10}';
  const { fetchMock } = charonBytes(enc.encode(text), 1);
  const { E } = await load(fetchMock);
  assert.deepEqual(E.get('charon', 0), E.get('io', 0),
    'duplicate rows last-wins, exponent tokens exact, 1-byte chunks');
});

test('104 aggregate: retained-row budget, SPICE rollback frees legacy', async () => {
  const big = tinyRowsPayload(131071); /* MAX_ROWS each; budget = 3 bodies */
  const names = ['a', 'b', 'c', 'd'];
  const legacyManifest = Object.fromEntries(
    names.map(n => [n, { file: n + '.json' }]));
  const { E, issues } = await load(async path => {
    if (path.endsWith('ephemeris/manifest.json')) return resp(legacyManifest);
    if (/\/[abcd]\.json$/.test(path)) return streamResp(big).r;
    return { ok: false };
  });
  assert.equal(E.loaded(), 3, 'fourth MAX_ROWS body exceeds aggregate budget, skipped');
  assert.equal(E.residentBytes(), 3 * 131072 * 7 * 8);
  assert.ok(issues.some(([l]) => l === 'Ephemeris cache'), 'budget skip reported');
  /* SPICE atomic failure must roll its claim back or legacy starves. */
  const spiceManifest = { bodies: Object.fromEntries(
    names.map(n => ['spice-' + n, { file: n + '.json' }])) };
  const { E: E2 } = await load(async path => {
    if (path.endsWith('spice/manifest.json')) return resp(spiceManifest);
    if (path.endsWith('ephemeris/manifest.json'))
      return resp({ charon: { file: 'charon.json' } });
    if (path.endsWith('charon.json')) return resp({ rows: ROWS });
    if (/\/[abcd]\.json$/.test(path)) return streamResp(big).r;
    return { ok: false };
  });
  assert.equal(E2.spiceLoaded(), 0, 'over-budget SPICE set stays atomic-or-absent');
  assert.ok(E2.get('charon', 0), 'claim rolled back: legacy still lands');
});

test('104 fallbacks: arrayBuffer parsed bounded, json() retention capped', async () => {
  const pad = enc.encode('{"rows":' + JSON.stringify(ROWS) +
    ',"pad":[' + '{},'.repeat(100000) + '{}]}');
  const ab = { ok: true, headers: { get: () => null },
    arrayBuffer: async () => pad.buffer.slice(
      pad.byteOffset, pad.byteOffset + pad.byteLength),
    json: async () => { throw Error('json() must not be used'); } };
  const { E: E1 } = await load(async path => {
    if (path.endsWith('ephemeris/manifest.json'))
      return resp({ charon: { file: 'charon.json' } });
    if (path.endsWith('charon.json')) return ab;
    return { ok: false };
  });
  assert.equal(E1.get('charon', 0), null, 'arrayBuffer pad graph rejected by parser');
  /* json() graph already exists, but retention is capped. */
  const { E: E2 } = await load(async path => {
    if (path.endsWith('spice/manifest.json'))
      return resp({ bodies: { 'spice-earth': { file: 'earth.json' } },
        pad: Array(9000).fill(0) });
    if (path.endsWith('earth.json')) return resp({ rows: ROWS });
    if (path.endsWith('ephemeris/manifest.json'))
      return resp({ charon: { file: 'charon.json' },
        wide: { file: 'wide.json' } });
    if (path.endsWith('charon.json')) return resp({ rows: ROWS });
    if (path.endsWith('wide.json'))
      return resp({ rows: [[JD0, ...Array(16).fill(0)], ROWS[1]] });
    return { ok: false };
  });
  assert.equal(E2.spiceLoaded(), 0, 'over-node-cap json() manifest rejected whole');
  assert.ok(E2.get('charon', 0), 'legacy body lands');
  assert.equal(E2.get('wide', 0), null, '17-field json() row not retained');
  assert.equal(E2.flattenRows(Array(131073).fill(ROWS[0])), null,
    'flattenRows row cap is MAX_ROWS');
  assert.ok(E2.flattenRows([[JD0, ...Array(15).fill(0)], ROWS[1]]),
    'flattenRows 16-field row ok');
});

test('104 deadline: parser scan aborts past overall deadline mid-chunk', async () => {
  let calls = 0;
  const base = 1700000000000;
  class FakeDate extends Date {
    static now() { return ++calls <= 5 ? base : base + 60000; }
  }
  const payload = enc.encode(' '.repeat(300000) +
    JSON.stringify({ rows: ROWS }));
  const s = streamResp(payload, payload.byteLength); /* one huge chunk */
  const { E } = await load(async path => {
    if (path.endsWith('ephemeris/manifest.json'))
      return resp({ charon: { file: 'charon.json' } });
    if (path.endsWith('charon.json')) return s.r;
    if (path.endsWith('voyager-manifest.json'))
      return resp({ voyager2: { file: 'v2.json' } });
    if (path.endsWith('v2.json')) return resp({ center: 10, rows: ROWS });
    return { ok: false };
  }, { Date: FakeDate });
  assert.equal(E.get('charon', 0), null, 'whitespace scan aborted at deadline');
  assert.equal(s.stats.cancelled, true, 'reader cancelled on parse deadline');
  assert.ok(E.get('voyager2', 0), 'later cache still loads');
});

test('104 real data: streamed parse bit-identical to JSON.parse path', async () => {
  const read = p => readFileSync(new URL('../' + p, import.meta.url));
  const spiceManifest = JSON.parse(read('assets/data/spice/manifest.json'));
  const legacyManifest = JSON.parse(read('assets/data/ephemeris/manifest.json'));
  const route = path => path.includes('spice/')
    ? 'assets/data/spice/' + path.split('/').pop()
    : 'assets/data/ephemeris/' + path.split('/').pop();
  const streamed = await load(async path => {
    try { return streamResp(read(route(path)), 99991).r; }
    catch { return { ok: false }; }
  });
  const viaJson = await load(async path => {
    try {
      const text = read(route(path)).toString('utf8');
      return { ok: true, json: async () => JSON.parse(text) };
    } catch { return { ok: false }; }
  });
  const A = streamed.E, B = viaJson.E;
  assert.equal(A.spiceLoaded(), 10, 'all 10 real SPICE bodies stream in');
  assert.equal(A.loaded(), 23, 'all 23 legacy moons stream in');
  assert.equal(A.voyagerLoaded(), 2);
  assert.deepEqual(A.report(), B.report(), 'reports identical');
  /* 131,470 SPICE + 99,383 legacy + 362 Voyager rows. */
  assert.equal(A.residentBytes(), 231215 * 7 * 8, 'resident flat bytes golden');
  assert.equal(A.residentBytes(), B.residentBytes());
  const keys = [...Object.keys(spiceManifest.bodies),
    ...Object.keys(legacyManifest), 'voyager1', 'voyager2'];
  const epochs = [Date.UTC(2026, 11, 16, 12), Date.UTC(2026, 11, 23, 12),
    Date.UTC(2026, 11, 9, 12), Date.UTC(2026, 11, 16, 13)];
  for (const key of keys) {
    for (const ms of epochs) {
      const a = A.getState(key, ms), b = B.getState(key, ms);
      assert.equal(a == null, b == null, `${key} @${ms} presence`);
      if (!a) continue;
      [...a.p, ...a.v].forEach((v, i) =>
        assert.ok(Object.is(v, [...b.p, ...b.v][i]),
          `${key} @${ms} [${i}] ${v} !== ${[...b.p, ...b.v][i]}`));
    }
  }
  for (const key of ['spice-pluto', 'spice-saturn', 'spice-jupiter']) {
    const a = A.centerOffset(key, epochs[0]), b = B.centerOffset(key, epochs[0]);
    assert.ok(a && b, key + ' centre offset present');
    a.forEach((v, i) => assert.ok(Object.is(v, b[i]), `${key} offset [${i}]`));
  }
});

test('104 source: incremental parser, caps, no whole-document JSON.parse', () => {
  assert.ok(!SRC.includes('JSON.parse('), 'no JSON.parse call remains');
  assert.match(SRC, /createEphemerisParser/);
  assert.match(SRC, /MAX_ROWS=131072,MAX_ROW_FIELDS=16,MAX_RETAINED_ROWS=393216/);
  assert.match(SRC, /MAX_NUMBER_TOKEN=64,MAX_BODY_STRING=4096,MAX_BODY_KEYS=64/);
  assert.match(SRC, /MAX_SKIP_NODES=4096,MAX_MANIFEST_NODES=8192,MAX_JSON_DEPTH=16/);
  assert.match(SRC, /decoder\.decode\(chunk,\{stream:true\}\)/);
  assert.ok(!SRC.includes('.subarray('), 'no row subarray views');
});
