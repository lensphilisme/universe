# PWA manifest + deploy trim (Batch 8, 2026-12-12, HEAD 37bd4a2)

## PWA: manifest only, deliberately no service worker

`manifest.webmanifest` at the repo root: name/short_name, relative
`id`/`start_url`/`scope` (`./`), `display: fullscreen` with
`display_override: [fullscreen, standalone, minimal-ui]`,
theme/background `#02030a` (matches `--bg` in style.css and the
`#appLoading` splash). Icon is the existing
`assets/ds/andromeda-galaxy.jpg`, a real 1280×1280 JPEG already shipped
for the deep-sky catalogue; `sizes` states the true dimensions. There
is no purpose-built square app icon in the repo (searched all
PNG/JPG/WebP/SVG/ICO outside `lib/`); the Andromeda image is the best
existing square image. It is declared `purpose: "any"` only — claiming
`maskable` would let Android crop it to a safe zone it was not composed
for.

No service worker, on purpose. The app shell auto-deploys on every push
to main and the model parts are content-verified immutable chunks that
the asset loader already caches itself (CacheStorage/IndexedDB keyed by
SHA-256). An app-shell SW would add stale-HTML/JS risk against the
auto-deploy for no offline benefit that matters here: the simulation
cannot run meaningfully offline without its ~200 MiB of model/texture
assets, and caching those in a SW is exactly the stale/partial risk to
avoid.

Installability limits, honestly:

- Android/Chrome: manifest + HTTPS + a ≥512px icon satisfies the
  install criteria even without a SW on current Chrome (the old
  "must have a fetch-handling SW" requirement was dropped); expect an
  install prompt / "Install app" menu entry once the manifest link is
  in index.html. No offline mode is implied.
- iOS/Safari: no install prompt ever; "Add to Home Screen" works and
  uses the manifest name/theme. index.html points `apple-touch-icon`
  at the same Andromeda JPEG; Safari historically prefers a 180×180
  PNG, so it may ignore the JPEG and fall back to a page screenshot
  icon — a purpose-built PNG icon is the fix if that matters.
  Fullscreen display is also only partially honoured on iOS.
- Desktop Chrome/Edge: installable as a windowed app.

index.html links the manifest and sets `theme-color` (Batch 8, after
the Batch 7 push was confirmed).

## Deploy trim: what is and is not excluded

`.vercelignore` excludes only `tests`, `tools`, `docs`, `.github`
(~1.7 MiB total). Verified by grep over all `*.js`/`*.html` outside
`lib/`, `tests/`, `tools/`: nothing in production or any QA mode
fetches from those directories (`tools/` appears only in comments).

The large model tiers are **not** excluded, because every one of them
is reachable. Evidence (lunx-assets.js / app.js at 37bd4a2):

| Tier | Size | Reachable via |
|---|---|---|
| `assets/models/falcon-v60` | 333 MiB | Production master. `launchAssetVariant()` defaults to it; partitioned streaming (`lunx-site/booster/upper-v60`) is used only when `v60-streaming-approved.json` validates, otherwise `readParts('falcon-v60')` is the production path. Also the `launchqa=1` default. app.js requires `assetVariant==='falcon-v60'` for cabin capture/inspection. |
| `assets/models/lunx-dragon-v60` | 52 MiB | Production, no QA gate: `prepareCleanDragon()` (Dragon return) and `prepareDragonX()` in app.js load `DRAGON_SOURCE.isolated` after `approvedDragonExtract()`. |
| `assets/models/falcon-v60-mobile` | 103 MiB | Diagnostic only: `?launchqa=1&v60=mobile` (`launchAssetVariant`), plus `vehicleAssetOrder('mobile', true)`. |
| `assets/models/falcon-v60-compressed` | 138 MiB | Diagnostic only: `?launchqa=1&v60=compressed`. |
| `assets/models/falcon-v60-runtime` | 150 MiB | Diagnostic only: `?launchqa=1&v60=runtime`; also `DRAGON_SOURCE.canonical` / `vehicleAssetOrder` default. |

So ~391 MiB (mobile+compressed+runtime) is diagnostic-only and could
leave the deployment **if** the owner accepts that `launchqa` variant
URLs stop working on the deployed site (they would still work in a
local clone). That is a coordinate-first decision, not a provably-safe
trim, so it is not done here. Excluding `falcon-v60` or
`lunx-dragon-v60` would break production paths outright.

Also coordinate-first: `stage1-isolated.html` + `stage1-isolated.js`
(unlinked standalone QA page; possibly a QA URL someone uses).
