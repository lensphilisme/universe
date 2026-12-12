# Gzip transport for launch assemblies (plan 3.4, Batch 9b)

See [the current shared gzip layout](perf-device-followup.md) for the shipped
objects and verification protocol. This page describes the earlier
per-part gzip option, which remains supported.
`lunx-assets.js` `transportEntry()`/`readGzipPart()` fetch
`part-XXX.bin.gz` instead of `part-XXX.bin` when a manifest part carries

```json
"transport": {"encoding": "gzip", "path": "part-000.bin.gz", "size": 18879864}
```

inflate it with `DecompressionStream('gzip')`, and verify the inflated bytes
against the part's `size` + `sha256` before use. This batch adds the missing
producer: `tools/make-gzip-transport.mjs`. The `.gz` files themselves are
**not** in this change (binary, ~156 MiB — they must be generated and
committed with real git, see below).

## Measured savings (2026-12-12, HEAD 642a614, `--dry-run`, gzip level 9)

| Assembly | Raw | Gzip wire | Saved |
|---|---:|---:|---:|
| lunx-site-v60 | 23.08 MiB (24,202,780 B) | 18.01 MiB (18,879,864 B) | 22.0% |
| lunx-booster-v60 | 65.77 MiB (68,965,716 B) | 47.25 MiB (49,548,914 B) | 28.2% |
| lunx-upper-v60 | 74.74 MiB (78,370,272 B) | 54.09 MiB (56,722,646 B) | 27.6% |
| launchpad | 46.94 MiB (49,223,152 B) | 36.92 MiB (38,711,094 B) | 21.3% |
| **Total** | **210.53 MiB (220,761,920 B)** | **156.27 MiB (163,862,518 B)** | **54.26 MiB, 25.8%** |

All 7 parts compress below their raw size, so every part gets a transport
entry. This roughly confirms the earlier 155.5 MiB estimate but does not
reproduce it exactly: per-part gzip level 9 at this HEAD measures
156.27 MiB (0.8 MiB / 0.5% above the claim; level 6 and `memLevel: 9` both
measure slightly worse on a sample part). Per-part is the only granularity
the runtime can fetch, so 156.27 MiB is the number to plan on.

That is wire bytes on a cold launch download for a client with
`DecompressionStream` + `crypto.subtle` (all current Chrome/Safari/Firefox).
Verified parts are cached inflated (Cache Storage / IndexedDB, keyed by
SHA-256), so repeat visits pay neither wire nor inflate cost. Inflate of
~156 MiB is streaming per part, overlapped with download.

## How to generate and commit

```sh
node tools/make-gzip-transport.mjs --dry-run   # measure only, writes nothing
node tools/make-gzip-transport.mjs             # write .gz + manifest entries
node tools/make-gzip-transport.mjs --check     # verify .gz + entries, writes nothing
git add assets/models/lunx-site-v60 assets/models/lunx-booster-v60 \
        assets/models/lunx-upper-v60 assets/models/launchpad
git commit -m "Add gzip transport copies of launch assembly parts"
git push   # Vercel auto-deploys; no code change needed
```

Generation takes ~15 s locally. Properties of the generator:

- No dependencies (Node `zlib`/`crypto` only). Defaults to the four launch
  assemblies under `assets/models/`; extra assembly names can be passed
  positionally, `--root <dir>` points elsewhere, `--json` for machine output.
- **Verify-before-write:** every part's bytes are checked against the
  manifest `size`/`sha256`, gzipped (level 9, mtime 0), re-inflated and
  hash-checked again, all before anything in that assembly is written. A
  hash mismatch refuses the whole assembly with nothing written.
- **Idempotent/deterministic:** fixed level + zero mtime + no stored filename
  means re-running produces byte-identical `.gz` files and manifest entries,
  so re-running after a parts update only changes what actually changed.
  `.gz` files are written before the manifest (manifest via tmp+rename), so
  a crash never leaves a manifest pointing at missing files.
- Manifest edits are surgical: only `parts[].transport` is added/replaced;
  all other fields and their order are preserved (JSON re-serialised with
  2-space indent, matching the existing format).
- A part whose gzip is not smaller than raw gets no entry and no `.gz`
  (`transportEntry()` rejects `size >= part.size` anyway). `--check` accepts
  that deliberate absence, and fails on a missing/stale/tampered `.gz`.
- If parts are ever regenerated, re-run the generator and commit the new
  `.gz` + manifests together; `--check` in CI/pre-push would catch drift.

## Fallback behaviour (already in `lunx-assets.js`, unchanged)

Transport is strictly an optimisation; correctness never depends on it:

- No `DecompressionStream`, no `crypto.subtle`, missing/malformed entry, or
  `size >= part.size` → `transportEntry()` returns null → raw part fetched.
- `.gz` fetch fails, compressed size != `transport.size`, inflation errors,
  inflated size/hash mismatch → warning logged, raw part fetched and verified
  as today. A stale or corrupt `.gz` costs one wasted request, never bad data.
- The raw `part-XXX.bin` files must therefore stay in the repo and deploy.

## Cache notes

- `vercel.json` serves `/assets/(.*)` as
  `public, max-age=31536000, immutable`. The `.gz` files are **new
  filenames**, so enabling transport needs no cache busting: no client can
  hold a stale copy of a file that did not exist. Deterministic bytes also
  mean the immutable header stays correct across regenerations of unchanged
  parts.
- One caveat follows from immutable + fixed filenames: if a part's content
  ever changes under the same `part-XXX.bin` name, a returning client may
  hold the old `.gz` for up to a year. The runtime still protects
  correctness — inflated hash is checked against the (fresh) manifest, and
  a mismatch falls back to the raw part — but that client pays the wasted
  `.gz` download. Content-addressed part filenames would remove this class
  of issue entirely; out of scope here.
- Manifests are the switch, so they must stay fresh: the runtime fetches
  `manifest.json` with `cache: 'no-cache'` (revalidate; `reload` on retry),
  so new transport entries are picked up on the next launch despite the
  immutable `/assets` header. A future `vercel.json` exception giving
  `*/manifest.json` an explicit `no-cache` header would make that intent
  visible server-side too; not required for this change and not done here.
- `.gz` must be served as a plain file download (identity
  `Content-Encoding`), **not** with `Content-Encoding: gzip` — the runtime
  inflates the body itself and checks its exact byte size. Vercel serves
  static `.gz` files as-is; do not add a gzip content-encoding header rule
  for `/assets`.

## Repo-size trade-off

Committing the transport copies adds 163,862,518 B (~156 MiB) of binary to
the repo and to every deploy upload, on top of the 210.5 MiB of raw parts
that must remain for fallback. There is no Git LFS in this repo
(no `.gitattributes`), so clone/fetch size grows by the full amount
(compressed objects in `.git` will be close to the file size — gzip data
does not delta-compress further). In exchange, every cold launch download
shrinks by 54.26 MiB (25.8%). If repo size becomes the binding constraint,
the alternatives are Git LFS for `*.bin.gz` (and arguably `*.bin`), or
generating `.gz` at deploy time instead of committing — both are bigger
workflow changes than this batch; the generator supports either, since
`--check` verifies whatever produced the files.
