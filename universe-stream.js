/*
 * universe-stream.js — async progressive terrain tile streaming (phase 3).
 *
 * Classic script, no dependencies. In the browser it attaches
 * window.UniverseStream; in Node it sets module.exports. No DOM, no
 * three.js: tiles are opaque payloads (DEM grids, satellite texture
 * blobs) addressed by the cube-sphere quadtree coordinates that
 * universe-core.js selectTerrainTiles already produces
 * ({ face, level, x, y }), plus a body and layer name. This module is
 * the transport / cache / scheduling layer between tile selection and
 * the renderer:
 *
 *   - tile cache with a hard byte budget and LRU eviction; pinned
 *     tiles (the current desired set and their ancestors, or manual
 *     pins) are never evicted, and the budget is never exceeded — a
 *     tile that cannot fit without evicting pinned tiles, or that is
 *     larger than the whole budget, is delivered to its caller but
 *     not retained.
 *   - priority queue: nearer and coarser tiles load first, so coarse
 *     coverage arrives before fine detail (progressive refinement).
 *     Default priority = distanceM * 2^level (lower loads sooner);
 *     callers may pass an explicit priority, or a projectedError from
 *     selectTerrainTiles, which maps to 1 / projectedError. Do not
 *     mix priority scales within one queue.
 *   - bounded concurrency, request de-duplication, and cancellation:
 *     cancel() / cancelStale() / setDesired() drop queued work and
 *     abort in-flight loads (the loader receives an AbortSignal; a
 *     loader that ignores it has its late result discarded, and its
 *     concurrency slot is held until it settles).
 *   - LOD pop-in mitigation: setDesired() pins every desired tile's
 *     ancestors, so a parent tile is retained until its children are
 *     ready; renderSet() reports the nearest cached ancestor as a
 *     fallback for tiles still loading, and crossfade factors
 *     (smoothstep over crossfadeMs from each tile's ready time) so
 *     the renderer can blend parent -> children instead of popping.
 *
 * The loader is injected: load(tile, { signal, key }) must return a
 * promise for { data, bytes } (bytes optional if data has byteLength
 * or length; otherwise an estimate is charged against the budget, so
 * loaders should report real bytes). Tests inject a fake loader; the
 * browser default (createFetchLoader) fetches bundled tile files.
 *
 * Honest limits: Cesium / 3D Tiles are not used — Cesium ion terrain
 * and imagery need an access token and a hosted tileset, which is not
 * free-no-key practical here, and no public no-key 3D Tiles endpoint
 * covers these bodies. The repo's bundled terrain assets today are
 * whole-body files (assets/terrain/<body>.json DEM grids,
 * assets/tex/* textures), not a tile pyramid: this streamer works
 * over whatever per-tile files the loader maps to (see
 * bundledTileUrl), but slicing the bundled DEM/textures into a tile
 * pyramid is separate tooling that does not exist yet, so until it
 * does, only tiles the loader can actually produce will load.
 * Byte accounting trusts loader-reported bytes. Crossfade is a factor
 * only; blending is the renderer's job. Failed loads are not retried
 * automatically — calling setDesired() again re-requests them, which
 * is the intended per-frame retry loop.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseStream = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  /* ---------------- named constants ---------------- */
  var DEFAULT_BUDGET_BYTES = 64 * 1024 * 1024; // 64 MiB tile cache
  var DEFAULT_MAX_CONCURRENT = 6;
  var DEFAULT_CROSSFADE_MS = 250;
  var DEFAULT_TILE_BYTES = 256 * 1024; // charged when size is unknown
  var MAX_LEVEL = 30;
  var FACE_COUNT = 6;

  /* ---------------- validation helpers ---------------- */
  function isFiniteNumber(v) { return typeof v === 'number' && isFinite(v); }
  function requireFinite(v, name) {
    if (!isFiniteNumber(v)) throw new TypeError('UniverseStream: ' + name + ' must be a finite number');
    return v;
  }
  function requireName(v, name) {
    if (typeof v !== 'string' || v.length === 0 || v.indexOf('/') !== -1) {
      throw new TypeError('UniverseStream: ' + name + ' must be a non-empty string without "/"');
    }
    return v;
  }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  /* ---------------- tile addressing ---------------- */
  // Tile: { body, layer, face, level, x, y }. body/layer default to
  // 'earth'/'dem'. face is the cube-sphere face 0..5 and x/y are
  // integer coordinates in the level's 2^level grid, matching
  // universe-core.js selectTerrainTiles output.
  function normalizeTile(tile) {
    if (!tile || typeof tile !== 'object') {
      throw new TypeError('UniverseStream: tile must be an object');
    }
    var body = tile.body === undefined ? 'earth' : requireName(tile.body, 'tile.body');
    var layer = tile.layer === undefined ? 'dem' : requireName(tile.layer, 'tile.layer');
    var face = tile.face;
    var level = tile.level;
    var x = tile.x;
    var y = tile.y;
    if (!Number.isInteger(face) || face < 0 || face >= FACE_COUNT) {
      throw new RangeError('UniverseStream: tile.face must be an integer in [0, 6)');
    }
    if (!Number.isInteger(level) || level < 0 || level > MAX_LEVEL) {
      throw new RangeError('UniverseStream: tile.level must be an integer in [0, 30]');
    }
    var n = Math.pow(2, level);
    if (!Number.isInteger(x) || x < 0 || x >= n || !Number.isInteger(y) || y < 0 || y >= n) {
      throw new RangeError('UniverseStream: tile.x/tile.y must be integers in [0, 2^level)');
    }
    return { body: body, layer: layer, face: face, level: level, x: x, y: y };
  }

  function tileKey(tile) {
    var t = normalizeTile(tile);
    return t.body + '/' + t.layer + '/' + t.face + '/' + t.level + '/' + t.x + '/' + t.y;
  }

  function parseTileKey(key) {
    if (typeof key !== 'string') throw new TypeError('UniverseStream: key must be a string');
    var parts = key.split('/');
    if (parts.length !== 6) throw new RangeError('UniverseStream: malformed tile key "' + key + '"');
    return normalizeTile({
      body: parts[0], layer: parts[1],
      face: Number(parts[2]), level: Number(parts[3]),
      x: Number(parts[4]), y: Number(parts[5])
    });
  }

  function parentTile(tile) {
    var t = normalizeTile(tile);
    if (t.level === 0) return null;
    return {
      body: t.body, layer: t.layer, face: t.face,
      level: t.level - 1, x: Math.floor(t.x / 2), y: Math.floor(t.y / 2)
    };
  }

  function childrenTiles(tile) {
    var t = normalizeTile(tile);
    if (t.level >= MAX_LEVEL) return [];
    var out = [];
    for (var dx = 0; dx < 2; dx += 1) {
      for (var dy = 0; dy < 2; dy += 1) {
        out.push({
          body: t.body, layer: t.layer, face: t.face,
          level: t.level + 1, x: t.x * 2 + dx, y: t.y * 2 + dy
        });
      }
    }
    return out;
  }

  // Ancestors nearest-first, excluding the tile itself.
  function ancestorTiles(tile) {
    var out = [];
    var cursor = parentTile(tile);
    while (cursor) {
      out.push(cursor);
      cursor = parentTile(cursor);
    }
    return out;
  }

  function isAncestorTile(maybeAncestor, tile) {
    var a = normalizeTile(maybeAncestor);
    var t = normalizeTile(tile);
    if (a.body !== t.body || a.layer !== t.layer || a.face !== t.face) return false;
    if (a.level >= t.level) return false;
    var shift = t.level - a.level;
    return Math.floor(t.x / Math.pow(2, shift)) === a.x &&
           Math.floor(t.y / Math.pow(2, shift)) === a.y;
  }

  // Bundled-file URL convention for a tile pyramid shipped with the
  // site: <base>/<body>/<layer>/<face>/<level>/<x>/<y>.bin
  function bundledTileUrl(tile, baseUrl) {
    var t = normalizeTile(tile);
    var base = baseUrl === undefined ? 'assets/terrain-tiles' : String(baseUrl);
    if (base.charAt(base.length - 1) === '/') base = base.slice(0, -1);
    return base + '/' + t.body + '/' + t.layer + '/' + t.face + '/' +
      t.level + '/' + t.x + '/' + t.y + '.bin';
  }

  function TileCancelledError(key) {
    var err = new Error('UniverseStream: tile request cancelled: ' + key);
    err.name = 'TileCancelledError';
    err.code = 'ERR_TILE_CANCELLED';
    err.key = key;
    return err;
  }

  // Default browser loader over bundled tile files. fetchFn is
  // injectable for tests; defaults to the global fetch.
  function createFetchLoader(options) {
    var opts = options || {};
    var baseUrl = opts.baseUrl;
    var fetchFn = opts.fetchFn || (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) throw new Error('UniverseStream: no fetch available; inject a loader');
    return function load(tile, context) {
      var url = bundledTileUrl(tile, baseUrl);
      var init = {};
      if (context && context.signal) init.signal = context.signal;
      return fetchFn(url, init).then(function (response) {
        if (!response || !response.ok) {
          throw new Error('UniverseStream: tile fetch failed (' +
            (response ? response.status : 'no response') + '): ' + url);
        }
        return response.arrayBuffer();
      }).then(function (buffer) {
        return { data: buffer, bytes: buffer.byteLength };
      });
    };
  }

  // Priority: lower loads sooner. Explicit priority wins; then
  // projectedError (larger error = more visible = sooner); then
  // distance/level (nearer and coarser sooner, progressive coverage).
  function computePriority(tile, options) {
    var opts = options || {};
    if (opts.priority !== undefined) return requireFinite(opts.priority, 'priority');
    if (opts.projectedError !== undefined) {
      var pe = requireFinite(opts.projectedError, 'projectedError');
      return 1 / Math.max(pe, 1e-12);
    }
    var distanceM = opts.distanceM !== undefined ? requireFinite(opts.distanceM, 'distanceM')
      : (tile && tile.distance !== undefined ? requireFinite(tile.distance, 'tile.distance') : 0);
    var level = normalizeTile(tile).level;
    return Math.max(0, distanceM) * Math.pow(2, level);
  }

  /* ---------------- streamer ---------------- */
  function TileStreamer(options) {
    var opts = options || {};
    if (typeof opts.load !== 'function') {
      throw new TypeError('UniverseStream: options.load (loader function) is required');
    }
    this._load = opts.load;
    this.budgetBytes = opts.budgetBytes === undefined
      ? DEFAULT_BUDGET_BYTES : requireFinite(opts.budgetBytes, 'budgetBytes');
    if (this.budgetBytes <= 0) throw new RangeError('UniverseStream: budgetBytes must be positive');
    this.maxConcurrent = opts.maxConcurrent === undefined
      ? DEFAULT_MAX_CONCURRENT : opts.maxConcurrent;
    if (!Number.isInteger(this.maxConcurrent) || this.maxConcurrent < 1) {
      throw new RangeError('UniverseStream: maxConcurrent must be a positive integer');
    }
    this.crossfadeMs = opts.crossfadeMs === undefined
      ? DEFAULT_CROSSFADE_MS : requireFinite(opts.crossfadeMs, 'crossfadeMs');
    if (this.crossfadeMs < 0) throw new RangeError('UniverseStream: crossfadeMs must not be negative');
    this._estimateBytes = typeof opts.estimateBytes === 'function' ? opts.estimateBytes : null;
    this._now = typeof opts.now === 'function' ? opts.now : function () { return Date.now(); };

    this._cache = new Map();      // key -> { tile, key, data, bytes, readyAt }; order = LRU
    this._bytesUsed = 0;
    this._pending = new Map();    // key -> request entry (queued or loading)
    this._heap = [];              // lazy binary heap of { key, priority, seq, version }
    this._seq = 0;
    this._active = 0;             // loader calls not yet settled
    this._manualPins = new Set();
    this._desiredKeys = new Set();
    this._desiredPins = new Set(); // desired tiles + their ancestors
    this._idleWaiters = [];
    this._stats = {
      hits: 0, misses: 0, loads: 0, failures: 0,
      cancelled: 0, evictions: 0, notCached: 0
    };
  }

  /* ----- priority heap (lazy deletion via version stamps) ----- */
  TileStreamer.prototype._heapPush = function (item) {
    var heap = this._heap;
    heap.push(item);
    var i = heap.length - 1;
    while (i > 0) {
      var parent = Math.floor((i - 1) / 2);
      if (!this._heapLess(heap[i], heap[parent])) break;
      var tmp = heap[i]; heap[i] = heap[parent]; heap[parent] = tmp;
      i = parent;
    }
  };
  TileStreamer.prototype._heapLess = function (a, b) {
    if (a.priority !== b.priority) return a.priority < b.priority;
    return a.seq < b.seq;
  };
  TileStreamer.prototype._heapPop = function () {
    var heap = this._heap;
    if (heap.length === 0) return null;
    var top = heap[0];
    var last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      var i = 0;
      for (;;) {
        var left = i * 2 + 1;
        var right = left + 1;
        var smallest = i;
        if (left < heap.length && this._heapLess(heap[left], heap[smallest])) smallest = left;
        if (right < heap.length && this._heapLess(heap[right], heap[smallest])) smallest = right;
        if (smallest === i) break;
        var tmp = heap[i]; heap[i] = heap[smallest]; heap[smallest] = tmp;
        i = smallest;
      }
    }
    return top;
  };

  /* ----- cache ----- */
  TileStreamer.prototype._isPinned = function (key) {
    return this._manualPins.has(key) || this._desiredPins.has(key);
  };

  TileStreamer.prototype.pin = function (tileOrKey) {
    this._manualPins.add(this._keyOf(tileOrKey));
    return this;
  };
  TileStreamer.prototype.unpin = function (tileOrKey) {
    this._manualPins.delete(this._keyOf(tileOrKey));
    return this;
  };

  TileStreamer.prototype._keyOf = function (tileOrKey) {
    return typeof tileOrKey === 'string' ? tileKey(parseTileKey(tileOrKey)) : tileKey(tileOrKey);
  };

  TileStreamer.prototype.has = function (tileOrKey) {
    return this._cache.has(this._keyOf(tileOrKey));
  };
  TileStreamer.prototype.isPending = function (tileOrKey) {
    return this._pending.has(this._keyOf(tileOrKey));
  };

  // Cached entry or null. Touches LRU order unless { touch: false }.
  TileStreamer.prototype.getCached = function (tileOrKey, options) {
    var key = this._keyOf(tileOrKey);
    var entry = this._cache.get(key);
    if (!entry) return null;
    if (!options || options.touch !== false) {
      this._cache.delete(key);
      this._cache.set(key, entry);
    }
    return {
      tile: entry.tile, key: key, data: entry.data,
      bytes: entry.bytes, readyAt: entry.readyAt
    };
  };

  // Insert honouring the budget: evict least-recently-used unpinned
  // entries until it fits. Returns false (delivered but not retained)
  // when the tile exceeds the whole budget or only pinned tiles could
  // make room. The budget invariant bytesUsed <= budgetBytes holds
  // after every call.
  TileStreamer.prototype._insertCache = function (tile, key, data, bytes) {
    if (bytes > this.budgetBytes) {
      this._stats.notCached += 1;
      return false;
    }
    var existing = this._cache.get(key);
    if (existing) {
      this._bytesUsed -= existing.bytes;
      this._cache.delete(key);
    }
    var self = this;
    while (this._bytesUsed + bytes > this.budgetBytes) {
      var victimKey = null;
      this._cache.forEach(function (entry, candidateKey) {
        if (victimKey === null && !self._isPinned(candidateKey)) victimKey = candidateKey;
      });
      if (victimKey === null) {
        this._stats.notCached += 1;
        return false;
      }
      this._bytesUsed -= this._cache.get(victimKey).bytes;
      this._cache.delete(victimKey);
      this._stats.evictions += 1;
    }
    this._cache.set(key, {
      tile: tile, key: key, data: data, bytes: bytes, readyAt: this._now()
    });
    this._bytesUsed += bytes;
    return true;
  };

  /* ----- requesting ----- */
  // Returns a promise for { tile, key, data, bytes, fromCache, cached }.
  // Rejects with TileCancelledError if cancelled, or the loader's
  // error if the load fails. Duplicate requests share one load.
  TileStreamer.prototype.request = function (tile, options) {
    var t = normalizeTile(tile);
    var key = tileKey(t);
    var cached = this.getCached(key);
    if (cached) {
      this._stats.hits += 1;
      return Promise.resolve({
        tile: t, key: key, data: cached.data, bytes: cached.bytes,
        fromCache: true, cached: true
      });
    }
    var priority = computePriority(tile, options);
    var existing = this._pending.get(key);
    if (existing) {
      if (existing.state === 'queued' && existing.priority !== priority) {
        existing.priority = priority;
        existing.version += 1;
        this._heapPush({
          key: key, priority: priority, seq: existing.seq, version: existing.version
        });
      }
      return existing.promise;
    }
    this._stats.misses += 1;
    var entry = {
      tile: t, key: key, priority: priority, seq: this._seq,
      version: 0, state: 'queued', cancelled: false, controller: null,
      promise: null, resolve: null, reject: null
    };
    this._seq += 1;
    entry.promise = new Promise(function (resolve, reject) {
      entry.resolve = resolve;
      entry.reject = reject;
    });
    // Internal branch so fire-and-forget requests (setDesired) never
    // surface as unhandled rejections; awaiters still see rejection.
    entry.promise.catch(function () {});
    this._pending.set(key, entry);
    this._heapPush({ key: key, priority: priority, seq: entry.seq, version: 0 });
    this._pump();
    return entry.promise;
  };

  TileStreamer.prototype._pump = function () {
    while (this._active < this.maxConcurrent) {
      var item = this._heapPop();
      if (!item) return;
      var entry = this._pending.get(item.key);
      if (!entry || entry.cancelled || entry.state !== 'queued' ||
          entry.version !== item.version) {
        continue; // stale heap entry
      }
      this._start(entry);
    }
  };

  TileStreamer.prototype._start = function (entry) {
    entry.state = 'loading';
    this._active += 1;
    this._stats.loads += 1;
    var controller = null;
    if (typeof AbortController === 'function') {
      controller = new AbortController();
      entry.controller = controller;
    }
    var self = this;
    var result;
    try {
      result = this._load(entry.tile, {
        key: entry.key,
        signal: controller ? controller.signal : undefined
      });
    } catch (err) {
      result = Promise.reject(err);
    }
    Promise.resolve(result).then(function (value) {
      self._settle(entry, null, value);
    }, function (err) {
      self._settle(entry, err, null);
    });
  };

  TileStreamer.prototype._resultBytes = function (tile, value) {
    if (value && isFiniteNumber(value.bytes) && value.bytes >= 0) return value.bytes;
    var data = value && value.data !== undefined ? value.data : value;
    if (data && isFiniteNumber(data.byteLength)) return data.byteLength;
    if (data && isFiniteNumber(data.length)) return data.length;
    if (this._estimateBytes) {
      var estimated = this._estimateBytes(tile, value);
      if (isFiniteNumber(estimated) && estimated >= 0) return estimated;
    }
    return DEFAULT_TILE_BYTES;
  };

  TileStreamer.prototype._settle = function (entry, err, value) {
    this._active -= 1;
    if (this._pending.get(entry.key) === entry) this._pending.delete(entry.key);
    if (entry.cancelled) {
      // Promise already rejected at cancel time; discard the result.
    } else if (err) {
      this._stats.failures += 1;
      entry.reject(err);
    } else {
      var data = value && value.data !== undefined ? value.data : value;
      var bytes = this._resultBytes(entry.tile, value);
      var cached = this._insertCache(entry.tile, entry.key, data, bytes);
      entry.resolve({
        tile: entry.tile, key: entry.key, data: data, bytes: bytes,
        fromCache: false, cached: cached
      });
    }
    this._pump();
    this._checkIdle();
  };

  /* ----- cancellation ----- */
  TileStreamer.prototype._cancelEntry = function (entry) {
    entry.cancelled = true;
    if (this._pending.get(entry.key) === entry) this._pending.delete(entry.key);
    if (entry.controller) {
      try { entry.controller.abort(); } catch (e) { /* abort is best-effort */ }
    }
    this._stats.cancelled += 1;
    entry.reject(TileCancelledError(entry.key));
  };

  // Cancel one queued or in-flight request. Returns true if there was
  // a pending request to cancel. Cached tiles are unaffected.
  TileStreamer.prototype.cancel = function (tileOrKey) {
    var entry = this._pending.get(this._keyOf(tileOrKey));
    if (!entry) return false;
    this._cancelEntry(entry);
    this._checkIdle();
    return true;
  };

  // Cancel every pending request whose key is not in keepKeys
  // (array or Set of keys or tiles). Returns the number cancelled.
  TileStreamer.prototype.cancelStale = function (keep) {
    var keepKeys = new Set();
    var self = this;
    (keep || []).forEach(function (item) { keepKeys.add(self._keyOf(item)); });
    var cancelled = 0;
    Array.from(this._pending.values()).forEach(function (entry) {
      if (!keepKeys.has(entry.key)) {
        self._cancelEntry(entry);
        cancelled += 1;
      }
    });
    this._checkIdle();
    return cancelled;
  };

  /* ----- desired set, retention, render set ----- */
  // Declare the tiles the renderer wants now (e.g. from
  // selectTerrainTiles). Items are tiles or { tile, distanceM,
  // projectedError, priority }. Requests everything missing, cancels
  // stale pending work, and pins desired tiles plus their ancestors
  // so parents survive until children are ready. Safe to call every
  // frame; failed tiles are re-requested on the next call.
  TileStreamer.prototype.setDesired = function (items) {
    var list = items || [];
    var desiredKeys = new Set();
    var pinKeys = new Set();
    var requests = [];
    for (var i = 0; i < list.length; i += 1) {
      var item = list[i];
      var tile = item && item.tile !== undefined ? item.tile : item;
      var t = normalizeTile(tile);
      var key = tileKey(t);
      desiredKeys.add(key);
      pinKeys.add(key);
      ancestorTiles(t).forEach(function (ancestor) { pinKeys.add(tileKey(ancestor)); });
      requests.push({ tile: tile, options: item && item.tile !== undefined ? item : undefined });
    }
    this._desiredKeys = desiredKeys;
    this._desiredPins = pinKeys;
    var cancelled = this.cancelStale(Array.from(desiredKeys));
    var ready = 0;
    var self = this;
    requests.forEach(function (req) {
      if (self.has(req.tile)) ready += 1;
      else self.request(req.tile, req.options);
    });
    return {
      desired: desiredKeys.size,
      ready: ready,
      pending: desiredKeys.size - ready,
      cancelled: cancelled
    };
  };

  // Crossfade factor in [0, 1] for a cached tile: smoothstep from its
  // ready time over crossfadeMs. 0 when not cached, 1 when settled.
  TileStreamer.prototype.crossfadeFactor = function (tileOrKey, nowMs) {
    var entry = this._cache.get(this._keyOf(tileOrKey));
    if (!entry) return 0;
    if (this.crossfadeMs === 0) return 1;
    var now = nowMs === undefined ? this._now() : requireFinite(nowMs, 'nowMs');
    var t = clamp((now - entry.readyAt) / this.crossfadeMs, 0, 1);
    return t * t * (3 - 2 * t);
  };

  // What to draw for the desired tiles right now. Each entry:
  // { key, tile, forKey, state, crossfade, data, bytes } where state
  // is 'ready' (settled), 'fading-in' (child blending in over its
  // parent), 'fading-out' (parent blending out, crossfade = 1 - child
  // factor), 'parent-fallback' (nearest cached ancestor while the
  // tile loads), or 'missing' (nothing cached in the ancestry).
  // Shared parents appear once. Defaults to the setDesired() set.
  TileStreamer.prototype.renderSet = function (desiredTiles, nowMs) {
    var tiles;
    if (desiredTiles === undefined) {
      tiles = Array.from(this._desiredKeys).map(parseTileKey);
    } else {
      tiles = desiredTiles.map(function (item) {
        return normalizeTile(item && item.tile !== undefined ? item.tile : item);
      });
    }
    var now = nowMs === undefined ? this._now() : requireFinite(nowMs, 'nowMs');
    var out = [];
    var emittedShared = new Set(); // parent-fallback / fading-out keys
    var self = this;
    tiles.forEach(function (tile) {
      var key = tileKey(tile);
      var entry = self._cache.get(key);
      if (entry) {
        var factor = self.crossfadeFactor(key, now);
        out.push({
          key: key, tile: tile, forKey: key,
          state: factor >= 1 ? 'ready' : 'fading-in',
          crossfade: factor, data: entry.data, bytes: entry.bytes
        });
        if (factor < 1) {
          var ancestors = ancestorTiles(tile);
          for (var i = 0; i < ancestors.length; i += 1) {
            var ancestorKey = tileKey(ancestors[i]);
            var ancestorEntry = self._cache.get(ancestorKey);
            if (ancestorEntry) {
              if (!emittedShared.has(ancestorKey)) {
                emittedShared.add(ancestorKey);
                out.push({
                  key: ancestorKey, tile: ancestors[i], forKey: key,
                  state: 'fading-out', crossfade: 1 - factor,
                  data: ancestorEntry.data, bytes: ancestorEntry.bytes
                });
              }
              break;
            }
          }
        }
        return;
      }
      var chain = ancestorTiles(tile);
      for (var j = 0; j < chain.length; j += 1) {
        var parentKey = tileKey(chain[j]);
        var parentEntry = self._cache.get(parentKey);
        if (parentEntry) {
          if (!emittedShared.has(parentKey)) {
            emittedShared.add(parentKey);
            out.push({
              key: parentKey, tile: chain[j], forKey: key,
              state: 'parent-fallback', crossfade: 1,
              data: parentEntry.data, bytes: parentEntry.bytes
            });
          }
          return;
        }
      }
      out.push({
        key: key, tile: tile, forKey: key,
        state: 'missing', crossfade: 0, data: null, bytes: 0
      });
    });
    return out;
  };

  /* ----- lifecycle / stats ----- */
  TileStreamer.prototype.whenIdle = function () {
    if (this._pending.size === 0 && this._active === 0) return Promise.resolve();
    var self = this;
    return new Promise(function (resolve) { self._idleWaiters.push(resolve); });
  };
  TileStreamer.prototype._checkIdle = function () {
    if (this._pending.size !== 0 || this._active !== 0) return;
    var waiters = this._idleWaiters;
    this._idleWaiters = [];
    waiters.forEach(function (resolve) { resolve(); });
  };

  // Cancel all pending work and empty the cache. Pins and the desired
  // set are cleared; stats are kept (see resetStats).
  TileStreamer.prototype.clear = function () {
    var self = this;
    var cancelled = 0;
    Array.from(this._pending.values()).forEach(function (entry) {
      self._cancelEntry(entry);
      cancelled += 1;
    });
    var evicted = this._cache.size;
    this._cache.clear();
    this._bytesUsed = 0;
    this._manualPins.clear();
    this._desiredKeys = new Set();
    this._desiredPins = new Set();
    this._checkIdle();
    return { cancelled: cancelled, evicted: evicted };
  };

  TileStreamer.prototype.resetStats = function () {
    this._stats = {
      hits: 0, misses: 0, loads: 0, failures: 0,
      cancelled: 0, evictions: 0, notCached: 0
    };
  };

  TileStreamer.prototype.stats = function () {
    var queued = 0;
    var loading = 0;
    this._pending.forEach(function (entry) {
      if (entry.state === 'queued') queued += 1;
      else loading += 1;
    });
    return {
      hits: this._stats.hits,
      misses: this._stats.misses,
      loads: this._stats.loads,
      failures: this._stats.failures,
      cancelled: this._stats.cancelled,
      evictions: this._stats.evictions,
      notCached: this._stats.notCached,
      bytesUsed: this._bytesUsed,
      budgetBytes: this.budgetBytes,
      cacheEntries: this._cache.size,
      queued: queued,
      loading: loading,
      desired: this._desiredKeys.size
    };
  };

  function createTileStreamer(options) { return new TileStreamer(options); }

  /* ---------------- public API ---------------- */
  return {
    DEFAULT_BUDGET_BYTES: DEFAULT_BUDGET_BYTES,
    DEFAULT_MAX_CONCURRENT: DEFAULT_MAX_CONCURRENT,
    DEFAULT_CROSSFADE_MS: DEFAULT_CROSSFADE_MS,
    DEFAULT_TILE_BYTES: DEFAULT_TILE_BYTES,
    MAX_LEVEL: MAX_LEVEL,

    normalizeTile: normalizeTile,
    tileKey: tileKey,
    parseTileKey: parseTileKey,
    parentTile: parentTile,
    childrenTiles: childrenTiles,
    ancestorTiles: ancestorTiles,
    isAncestorTile: isAncestorTile,
    bundledTileUrl: bundledTileUrl,
    computePriority: computePriority,
    TileCancelledError: TileCancelledError,
    createFetchLoader: createFetchLoader,

    TileStreamer: TileStreamer,
    createTileStreamer: createTileStreamer
  };
});
