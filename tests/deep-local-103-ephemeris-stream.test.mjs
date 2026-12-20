import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* deep-local-103 tranche: chunked ephemeris body streaming bound.
 * Reproduced before the fix: a 40 MiB chunked body with no
 * content-length (and the same body lying content-length: 100)
 * drained in full through r.json() and landed, because the
 * deep-local-102 cap only checked the declared length and
 * flattenRows' row cap runs after the whole body+text+parsed graph
 * is already in memory; non-ok and declared-oversize bodies were
 * never cancelled and kept downloading beside the sequential
 * loaders. Bodies now stream through getReader() into one
 * capacity-capped buffer, counting decompressed bytes, cancelling
 * past the cap / chunk-count bound / overall deadline. */

const SRC = readFileSync(new URL('../universe-ephemeris.js', import.meta.url), 'utf8');
const enc = new TextEncoder();
const JD0 = 2440587.5;
const rows = [[JD0, 19596, 0, 0, 0, 0.21, 0], [JD0 + 1, 19596, 18144, 0, 0, 0.21, 0]];
const resp = x => ({ ok: true, json: async () => x });
const MiB = 1048576;

/* Streaming response double: json()/arrayBuffer() record-and-throw so
 * a pass proves the reader path; stats track reads/delivered/cancel. */
function streamResp(chunks, { ok = true, length = null } = {}) {
  const stats = { reads: 0, delivered: 0, cancelled: false, bodyCancelled: false,
                  released: false, jsonCalled: false, readerMade: false };
  let i = 0;
  const body = {
    getReader() {
      stats.readerMade = true;
      return {
        read: async () => {
          stats.reads++;
          const value = typeof chunks === 'function' ? chunks(i) : chunks[i];
          i++;
          if (value == null) return { done: true };
          stats.delivered += value.byteLength ?? 0;
          return { done: false, value };
        },
        cancel: async () => { stats.cancelled = true; },
        releaseLock() { stats.released = true; },
      };
    },
    cancel: async () => { stats.bodyCancelled = true; },
  };
  const r = { ok, body,
    headers: { get: name => (name === 'content-length' ? length : null) },
    json: async () => { stats.jsonCalled = true; throw Error('json() must not be used'); },
    arrayBuffer: async () => { stats.jsonCalled = true; throw Error('arrayBuffer() must not be used'); } };
  return { r, stats };
}
const byteChunks = (bytes, size) => {
  const out = [];
  for (let o = 0; o < bytes.byteLength; o += size)
    out.push(new Uint8Array(bytes.buffer, bytes.byteOffset + o, Math.min(size, bytes.byteLength - o)));
  return out;
};

async function load(fetchMock) {
  const w = {};
  new Function('window', 'fetch', SRC)(w, fetchMock);
  const E = w.UniverseEphemeris;
  await E.start();
  return E;
}
/* Legacy charon target streamed; everything else absent. */
const charonFetch = target => async path => {
  if (path.endsWith('ephemeris/manifest.json')) return resp({ charon: { file: 'charon.json' } });
  if (path.endsWith('charon.json')) return target;
  return { ok: false };
};

test('103 stream: valid chunked body lands, split token/UTF-8/BOM reassembled, json() unused', async () => {
  // BOM + a multibyte string field, chopped every 3 bytes so tokens
  // and the é sequence straddle chunk boundaries.
  const payload = enc.encode('﻿' + JSON.stringify({ note: 'éphéméride', rows }));
  const { r, stats } = streamResp(byteChunks(payload, 3));
  const E = await load(charonFetch(r));
  assert.ok(E.get('charon', 0), 'streamed body landed');
  assert.equal(stats.jsonCalled, false);
  assert.equal(stats.cancelled, false, 'complete body not cancelled');
  assert.equal(stats.released, true, 'reader lock released');
  assert.equal(stats.delivered, payload.byteLength);
});

test('103 stream: chunked body past 32 MiB cap is cut and cancelled, sibling body still loads', async () => {
  const chunk = new Uint8Array(MiB).fill(32);
  const big = streamResp(() => chunk); /* endless 1 MiB chunks, no length */
  const E = await load(async path => {
    if (path.endsWith('ephemeris/manifest.json'))
      return resp({ charon: { file: 'charon.json' }, io: { file: 'io.json' } });
    if (path.endsWith('charon.json')) return big.r;
    if (path.endsWith('io.json')) return resp({ rows });
    return { ok: false };
  });
  assert.equal(E.get('charon', 0), null, 'oversize chunked body not landed (was: drained 40 MiB, landed)');
  assert.ok(big.stats.delivered <= 33 * MiB,
    `reader stopped at cap + crossing chunk, delivered ${big.stats.delivered}`);
  assert.equal(big.stats.cancelled, true, 'reader cancelled past cap');
  assert.ok(E.get('io', 0), 'later legacy body still loads');
});

test('103 stream: lying/malformed content-length cannot bypass or break the stream bound', async () => {
  // Lying small length on an over-cap manifest stream.
  const chunk = new Uint8Array(65536).fill(32);
  const lying = streamResp(() => chunk, { length: '100' });
  const E1 = await load(async path => {
    if (path.endsWith('spice/manifest.json')) return lying.r;
    if (path.endsWith('ephemeris/manifest.json')) return resp({ charon: { file: 'charon.json' } });
    if (path.endsWith('charon.json')) return resp({ rows });
    return { ok: false };
  });
  assert.equal(E1.spiceLoaded(), 0, 'manifest past 1 MiB cap rejected despite length: 100');
  assert.ok(lying.stats.delivered <= MiB + 65536, `delivered ${lying.stats.delivered}`);
  assert.equal(lying.stats.cancelled, true);
  assert.ok(E1.get('charon', 0), 'legacy cache unaffected');
  // Malformed lengths are ignored; the stream count governs.
  for (const length of ['abc', '-5', '5, 5', '']) {
    const payload = enc.encode(JSON.stringify({ rows }));
    const { r } = streamResp(byteChunks(payload, 16), { length });
    const E = await load(charonFetch(r));
    assert.ok(E.get('charon', 0), `valid body lands with content-length ${JSON.stringify(length)}`);
  }
});

test('103 stream: declared oversize and non-ok bodies are cancelled unread', async () => {
  const declared = streamResp([enc.encode(JSON.stringify({ rows }))], { length: '999999999' });
  const E1 = await load(charonFetch(declared.r));
  assert.equal(E1.get('charon', 0), null);
  assert.equal(declared.stats.bodyCancelled, true, 'declared-oversize body cancelled (was: left downloading)');
  assert.equal(declared.stats.readerMade, false, 'rejected before reading');
  const err = streamResp(() => new Uint8Array(MiB), { ok: false });
  await load(async path => (path.endsWith('spice/manifest.json') ? err.r : { ok: false }));
  assert.equal(err.stats.bodyCancelled, true, 'non-ok error body cancelled (was: left downloading)');
  assert.equal(err.stats.readerMade, false);
});

test('103 stream: endless zero/tiny chunks terminate at chunk-count bound; 1-byte valid body lands', async () => {
  const zero = streamResp(() => new Uint8Array(0));
  const E1 = await load(charonFetch(zero.r));
  assert.equal(E1.get('charon', 0), null, 'endless zero chunks rejected, start() settled');
  assert.equal(zero.stats.cancelled, true);
  assert.ok(zero.stats.reads <= 65537 + 1, `reads bounded: ${zero.stats.reads}`);
  const payload = enc.encode(JSON.stringify({ rows }));
  const tiny = streamResp(byteChunks(payload, 1));
  const E2 = await load(charonFetch(tiny.r));
  assert.ok(E2.get('charon', 0), 'valid 1-byte-chunk body lands');
});

test('103 stream: single oversize chunk and invalid chunk shapes rejected + cancelled', async () => {
  const huge = streamResp([new Uint8Array(2 * MiB).fill(32)]);
  const E1 = await load(async path =>
    path.endsWith('spice/manifest.json') ? huge.r : { ok: false });
  assert.equal(E1.spiceLoaded(), 0, 'single chunk past manifest cap not landed');
  assert.equal(huge.stats.reads, 1, 'stopped at the crossing chunk');
  assert.equal(huge.stats.cancelled, true);
  for (const bad of ['text-chunk', { byteLength: NaN }, 42]) {
    const s = streamResp([bad]);
    const E = await load(charonFetch(s.r));
    assert.equal(E.get('charon', 0), null, `invalid chunk ${String(bad)} not landed`);
    assert.equal(s.stats.cancelled, true);
  }
});

test('103 stream: manifest cap boundary — exactly 1 MiB lands, 1 MiB+1 rejected', async () => {
  const mk = total => {
    const base = JSON.stringify({ bodies: { 'spice-earth': { file: 'earth.json' } }, pad: '' });
    return enc.encode(JSON.stringify(
      { bodies: { 'spice-earth': { file: 'earth.json' } }, pad: 'x'.repeat(total - base.length) }));
  };
  for (const [total, lands] of [[MiB, true], [MiB + 1, false]]) {
    const s = streamResp(byteChunks(mk(total), 65536));
    const E = await load(async path => {
      if (path.endsWith('spice/manifest.json')) return s.r;
      if (path.endsWith('earth.json')) return resp({ rows });
      return { ok: false };
    });
    assert.equal(E.spiceLoaded(), lands ? 1 : 0, `manifest of ${total} bytes`);
    assert.equal(s.stats.cancelled, !lands);
  }
});

test('103 deadline: overall bound cancels a dripping reader; truncated body never parsed', async () => {
  const timers = new Map(), delays = [];
  let nextId = 1, resolveRead = null, cancelled = false;
  const payload = enc.encode(JSON.stringify({ rows }));
  const drip = { ok: true, headers: { get: () => null },
    body: { getReader: () => ({
      read: () => new Promise(res => { resolveRead = res; }),
      cancel: async () => { cancelled = true; if (resolveRead) resolveRead({ done: true }); },
      releaseLock() {} }),
      cancel: async () => { cancelled = true; } },
    json: async () => { throw Error('json() must not be used'); } };
  const w = {};
  new Function('window', 'fetch', 'setTimeout', 'clearTimeout', SRC)(w, async path => {
    if (path.endsWith('ephemeris/manifest.json')) return resp({ charon: { file: 'charon.json' } });
    if (path.endsWith('charon.json')) return drip;
    if (path.endsWith('voyager-manifest.json'))
      return resp({ voyager2: { file: 'v2.json' } });
    if (path.endsWith('v2.json')) return resp({ center: 10, rows });
    return { ok: false };
  }, (fn, ms) => { delays.push(ms); const id = nextId++; timers.set(id, fn); return id; },
     id => timers.delete(id));
  const E = w.UniverseEphemeris;
  let report = null;
  const done = E.start().then(r => { report = r; });
  // Let loaders reach the dripping read, then deliver one partial
  // chunk (drip continues) and fire the module's deadline timer.
  for (let i = 0; i < 50 && !resolveRead; i++) await new Promise(r => setImmediate(r));
  assert.ok(resolveRead, 'reader is mid-body');
  const first = resolveRead; resolveRead = null;
  first({ done: false, value: payload.subarray(0, 10) });
  for (let i = 0; i < 50 && !resolveRead; i++) await new Promise(r => setImmediate(r));
  assert.ok(resolveRead, 'reader waiting on next drip chunk');
  assert.ok(delays.length > 0 && delays.every(ms => ms === 15000),
    `one overall 15 s deadline per fetch, not per chunk: ${delays}`);
  for (const fn of [...timers.values()]) fn();
  timers.clear();
  await done;
  assert.ok(report && report.settled, 'start() settled on deadline');
  assert.equal(cancelled, true, 'deadline cancelled the active reader');
  assert.equal(E.get('charon', 0), null, 'truncated drip body not parsed/landed');
  assert.ok(E.get('voyager2', 0), 'later cache still loads after deadline');
});

test('103 fallback: no-reader arrayBuffer size-checked before parse; json()-only still lands', async () => {
  const payload = enc.encode(JSON.stringify({ rows }));
  const ab = { ok: true, headers: { get: () => null },
    arrayBuffer: async () => payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength),
    json: async () => { throw Error('json() must not be used'); } };
  const E1 = await load(charonFetch(ab));
  assert.ok(E1.get('charon', 0), 'arrayBuffer fallback lands');
  const bigManifest = { ok: true, headers: { get: () => null },
    arrayBuffer: async () => new Uint8Array(MiB + 1).fill(32).buffer };
  const E2 = await load(async path =>
    path.endsWith('spice/manifest.json') ? bigManifest : { ok: false });
  assert.equal(E2.spiceLoaded(), 0, 'oversize arrayBuffer manifest rejected before parse');
  const E3 = await load(charonFetch(resp({ rows })));
  assert.ok(E3.get('charon', 0), 'json()-only platform/mock still lands');
});

test('103 real data: every real SPICE file streams in 64 KiB chunks and lands (no quality cut)', async () => {
  const dir = new URL('../assets/data/spice/', import.meta.url);
  const manifestBytes = readFileSync(new URL('manifest.json', dir));
  const manifest = JSON.parse(manifestBytes.toString('utf8'));
  const E = await load(async path => {
    const name = path.split('/').pop();
    if (path.includes('spice/')) {
      const bytes = readFileSync(new URL(name, dir));
      return streamResp(byteChunks(bytes, 65536)).r;
    }
    return { ok: false };
  });
  assert.equal(E.spiceLoaded(), Object.keys(manifest.bodies).length,
    'all real SPICE bodies landed via streaming, incl. ~5.4 MiB spice-moon');
  const moon = E.get('spice-moon', Date.UTC(2026, 0, 1));
  assert.ok(moon && moon.every(Number.isFinite), 'spice-moon state finite');
  const earth = E.get('spice-earth', Date.UTC(2026, 0, 1));
  assert.ok(earth && earth.every(Number.isFinite), 'spice-earth state finite');
});

test('103 source: reader path with caps/cancel, json() only as last fallback', () => {
  assert.match(SRC, /BODY_MAX_BYTES=33554432,MANIFEST_MAX_BYTES=1048576,MAX_BODY_CHUNKS=65536/);
  assert.match(SRC, /body\.getReader\(\)/);
  assert.match(SRC, /reader\.cancel\(\)/);
  assert.equal((SRC.match(/await r\.json\(\)/g) || []).length, 1, 'single json() fallback site');
  assert.ok(!SRC.includes('.subarray('), '102: no row subarray views');
});
