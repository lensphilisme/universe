# UI/UX audit — nothing hides the view

Full-user walkthrough inventory: 18 modes (Solar, Spacecraft, Moons, Small
bodies, Exoplanets, Stars, Deep Space, Milky Way, Interstellar, Cosmic Web,
Events, Mission Control, Destinations, Surface, Flight, Launch, Deploy,
Settings), 7-rung scale ladder, search, side list, info panel, distance
telemetry, legend, hint, follow/flight HUDs, surface HUD/bar, atmosphere
entry, launch HUD/buttons/lab, Dragon cockpit HUD, bottom time controls,
and the separate Cockpit panel. Checked at phone 390×844 and laptop
1440×900 geometry from the CSS/DOM, plus interaction code paths.

## Fixed in this pass

- Desktop chrome ate ~⅓ of the screen: long brand paragraph, 18 mode pills
  wrapping to multiple rows, 7 long scale buttons, search, always-open
  telemetry (~300px), legend (~290px), two-row controls, expanded cockpit
  (380px × 70vh, z-60) overlapping controls. Now: one-line brand, single
  scrolling rows for sections/scale/controls, time jumps behind the toggle
  at every size, telemetry and legend collapsed to strips until tapped.
- Right column was double-booked (info buried telemetry); left side panel
  buried the legend. Opening info now hides telemetry; opening the side
  panel hides the legend.
- Cockpit: starts collapsed at every size, sits above the control bar,
  capped at 45dvh, hidden during surface/launch. Its time-scale control
  was dead (it wrote `window.speed`, but the app's speed is a closure
  variable) — it now drives the real bottom speed control, and the clock
  readout comes from the real clock element. Abort/autopilot/sound/
  velocity hooks had no app API and only pretended to work; they are
  removed so those buttons render disabled instead of lying.
- Side/info sheets: minimise toggle now visible on desktop too (previously
  the desktop side panel could only close via Esc or switching mode);
  minimised info also hides its action row and footnote; panels are
  height-capped and scrollable at every size.
- Surface HUD collapses on desktop too (Details toggle), and its data
  source line hides while collapsed. Launch HUD note hides until telemetry
  is opened. Launch buttons are one scrolling row on phones instead of
  wrapping over the HUD.
- Atmosphere-entry veil no longer intercepts pointer input; cinema veil
  dimming reduced.
- Mobile touch targets raised to 44px (controls, search clear/results,
  sheet/surface toggles, sight chips, follow/flight buttons, settings
  selects/toggles); inputs are 16px so iOS does not zoom on focus.
- Escape closes the topmost chrome layer first (modes menu, telemetry,
  legend, time jumps) instead of doing everything at once. Space on a
  focused button/link activates it instead of pausing the simulation.
- Mobile section label stays in sync when modes change programmatically
  (search, destinations, voyages). One-character search explains itself.
  Error banner is height-capped and tap-to-dismiss. Focus-visible outline
  added. Safe-area insets applied to cockpit, panels, telemetry, legend.

## System flaws noted, not fixed here

- Info panel Close also stops following (two unrelated actions fused in
  app.js); tap-to-inspect also flies and locks follow; zooming in
  auto-lands. Inspect vs travel should be separated.
- Every mode switch resets camera, closes info, clears follow and
  re-renders the side panel — clicking the already-active mode does this
  too. Sheets forget their expanded state on each new selection. Settings
  changes re-render the whole panel, losing focus/scroll.
- Duplicate speed controls (bottom bar, cockpit presets, flight warp) are
  only partly synced; custom speed is not reflected back into the select.
- Deploy panel text/inventory no longer matches the repo and is not a user
  feature; it belongs out of the main nav.
- Settings contradictions: Cinematic forces the DPR cap regardless of the
  Resolution select; Performance hides stars/nebula while toggles still
  read On; nothing persists across reloads.
- Catalogue entries can show enabled Fly/Follow buttons that do nothing
  (no scene object). Search is substring-only, top 10, no ranking.
- Loading: many synchronous scripts, no loading shell for the app itself
  (the V60 assembly has a real progress bar). Some fetch failures are
  swallowed with no fallback indication. Per-frame label DOM writes and
  layout measurement are a performance cost on phones.
- Cockpit telemetry beyond clock/time-scale/phase still shows dashes:
  attitude, fuel, g-load and cabin need a real app state API.
- Real iPhone Safari remains untested; phone checks are viewport-size
  browser QA, not a physical device.

## Remaining-flaws pass (2026-12-06)

Fixed: info Close no longer stops following; canvas tap and search
inspect fly without locking follow (Follow button/F key only);
settings persist in localStorage (`universe.settings.v1`, validated)
and focus/scroll survive settings re-render; Cinematic/Performance
contradictions resolved (Resolution select authoritative, hidden
toggles render off+disabled); catalogue-only entries disable
Fly/Follow with reason; re-tapping active mode no longer resets
camera/panels; sheets remember minimised state; custom speed syncs
into the select; cockpit gauges fed by `window.UniverseState`
(real Falcon/flight/surface state; cabin, flight fuel/delta-v/roll
and cinematic flight stay dash — no live source, nothing scripted);
cockpit no longer hidden during launch (collapsed strip, expandable).

Still open: side-list/destination travel and double-click still lock
follow (explicit travel); inspecting B while following A — follow
recentres target; zoom auto-lands; Deploy panel stale; search
substring-only; no app loading shell; some fetch failures swallowed;
per-frame label DOM cost. Real iPhone Safari untested — no WebKit
engine or physical device here; checks are Chromium viewport QA plus
dvh/safe-area/viewport-fit/16px-input compatibility in code.

## Compaction pass (2026-12-06)

- Removed the scale-ladder nav row: all 7 buttons were exact duplicates
  of mode pills (same `setMode` targets). Header is now brand + one
  scrolling modes row + search; mode badge (mode + clock duplicate of
  the active pill and bottom clock) hidden.
- Icon-only transport: pause/play, reverse/forward, labels, reset,
  time jumps, follow closer/wider/stop, surface walk/jump/exit, launch
  sound/next/telemetry/exit, cockpit expand/collapse/abort/autopilot/
  sound — full meaning kept in aria-labels/titles, 44px targets kept.
- Running state is a green dot (amber when paused); speed labels
  compact everywhere (`1d/s`, `7d/s`, `30d/s`, `1h/s`, `1m/s`).
- Shortened nav labels (Small bodies, Stars, Mission, Surface, Flight,
  Launch, Deploy), search placeholder, telemetry header (`DISTANCES`),
  legend toggle (ⓘ), hint and elapsed readouts.

### Non-UI system flaws noted this pass

- 8 scripts referenced in index.html are absent from the local sparse
  checkout (road-materials, site-grade, regional-tiles, earth-tiles,
  physical-atmosphere, continuous-earth, dragon-return, cinematic);
  they exist on main/live — local reconciliation incomplete, each 404s
  in local QA only.
- Deploy panel copy is false/stale ("one static HTML page plus one JS
  library" vs ~34 synchronous scripts); no app loading shell.
- Launch telemetry surfaces quadrupled (mini strip, full grid, Dragon
  HUD, Cockpit panel); speed controls duplicated across bottom bar,
  cockpit presets, flight warp and settings with partial sync.
- style.css is three eras of overrides redefining the same selectors;
  dead scalebar CSS remains. Stale 6.28 MB `universe.html` duplicate
  beside `index.html`.
- Still open from before: zoom auto-lands; side-list/double-click lock
  follow; inspecting B while following A recentres; substring search;
  swallowed fetch failures; per-frame label DOM cost; cockpit cabin /
  flight fuel / roll dash (no live source); real iPhone Safari untested.

## UI reduction round 2 + non-UI flaws (2026-12-06)

UI: short date (`26/12/8 22:54`, full UTC in title), speed not repeated
after the date, `1k×`/`10k×`/`1M` notation, elapsed counter hidden,
compact telemetry/legend/follow/launch labels, event dates short.

Fixed: Deploy copy corrected to static multi-file site; app loading
shell; launch telemetry single state object (`UniverseLaunchTelemetry`)
feeding mini/full/Dragon surfaces (mini hides when full opens, Dragon
HUD replaces launch HUD in cockpit cam); single synced speed state
(`UniverseSpeed` + `universe-speed` event, cockpit + bottom + custom;
flight-warp/voyage select-custom pairs sync); dead scalebar CSS removed;
stale 6 MB `universe.html` replaced with redirect stub (snapshot push
cannot delete; old links keep working); zoom never auto-lands (collision
floor kept); side-list/destination/double-click inspect without follow
lock, inspecting B stops following A; search normalized token/prefix/
fuzzy ranking; fetch failures surface via `UniverseLoadIssue` banner
with fallback label; label DOM writes cached (transform + change-only).

Still honest limits: cockpit cabin and flight fuel/roll dash — no live
cabin/propellant/roll source exists, nothing scripted; cockpit now says
so. Real iPhone Safari untested — no WebKit/physical device here;
compatibility only (viewport-fit, dvh, safe-area, 16px inputs, 44px
targets, backdrop-filter fallback).

## Round 3: bubbles + end-to-end flows (2026-12-07)

- Distance, Cockpit and Search are right-side bubbles (🔍 ↔ 🎛) on phone
  and desktop. Click: panel takes its position back beside the rail.
  Click again, open another panel, pick a search result, or press Escape:
  back to bubble. One panel at a time — opening a bubble closes info/side,
  info/side opening bubbles the rest (search-Earth cockpit overlap fixed).
- Nav scroll fixed: `.modes` had `pointer-events:none`, so the deployed
  nav could not be scrolled. Now pointer/touch scroll both axes, active
  mode scrolls into view.
- Parked "Your spacecraft" object removed (label, search entry, pickable,
  idle Earth-orbit visual); Crew Dragon is the crewed craft. The transfer
  visual only appears during an active Flight.
- Flow flaws found by audit + scripted phone/laptop walkthrough and fixed:
  surface exit returned into dead `surface` mode (labels/telemetry off) —
  return mode restored; launch exit double-transitioned — sequenced;
  descent chrome stayed tappable mid-transit — `body.entering` locks it;
  mobile Land hidden in minimised sheet — actions row stays visible;
  Distances bubble dead in non-solar modes (inline display) — bubble owns
  visibility; search keyboard leak — input blurs on select; launch exit
  off-screen in phone scroller — pinned first; stale bubble state across
  surface/launch — cleared on entry; load-issue banner covered phone sheet
  title — moved below nav.
- Still open: no browser-Back handling; tap picking needs near-exact mesh
  hit (no enlarged proxy / nearest-body fallback); moon flight targets a
  snapshot position; pinch vs look-drag pointer tracking; labels can slide
  under the right rail; launch copy mentions walking while walk controls
  are hidden; 1-char search hint race; cockpit cabin/flight-fuel/roll dash
  (no live source); real iPhone Safari untested.

## Realism pass — observable vs simulation

Flaws found landing/travelling:
- Surface sky bodies were decorative sprites, not clickable/travel targets; no distinction between observable overview and simulation travel.
- No land-anywhere Earth: walkable ground hard-wired to LC-39A; global DEM existed unused for landing.
- Moon/Mars DEM sampled only central ~0.6% (680 m window over 120 km span) — effectively flat.
- Other bodies: no DEMs (procedural), Titan/Pluto no globe texture; Earth/Moon/Mars/Mercury globe 8192px, Venus/Jupiter/Saturn 4096px.
- Transit globe had no anisotropy setting.

Built:
- `universe-realism.js`: one body registry, mean separations, true angular diameter, continuous travel plan (no teleport, target grows), gravity floor/jump, landing places, global-DEM sampling/local patch.
- Surface bar: `→ Body · distance` travel chips (same registry bodies as space), `◎` observable instant return, Earth place chips (KSC, Sydney, Uluru, Grand Canyon, Reykjavík, Sahara) + custom lat/lon from bundled global DEM; launch props hidden away from KSC.
- Travel overlay: distance counts down in real km, disc grows by angular size, then descent/landing.
- Moon/Mars DEM sampling scaled ×20 so relief is felt; gravity floor clamp in surface camera; transit anisotropy 16 (8K Earth/Moon/Mars globe, curvature on ascent).

Limits (honest):
- Global DEM is 0.5° (~55 km) Terrarium z2, heights clamped ≥0, no bathymetry/polar; land-anywhere ground is real-shaped coarse relief, not Cesium/flight-sim orthophoto detail. No free high-res satellite tile layer in repo; USGS importer is US-only.
- Travel separations are mean distances, not live ephemeris intercept; duration is time-compressed.
- Sky discs remain sprites at true apparent size; travel starts from chips, not raycast tap on disc.
- Real iPhone Safari untested.

## Gravity / destination / orbit pass

Built:
- One destination registry: 8 planets, 24 moons, 20 other objects
  (Sun, dwarf planets, Ceres, Halley's Comet and modeled spacecraft
  including ISS, Hubble, James Webb, Voyagers and New Horizons).
- `🧭 Where to go` on the surface bar and in orbit view. Destinations are
  grouped Moons / Planets / Other objects, each with current calculated
  distance and source, plus LAND or ORBIT badge. Bodies without ground
  data are orbit/rendezvous destinations; gas giants offer orbit or
  cloud deck.
- Orbit distance is user-chosen in the picker and editable during
  approach and while orbiting. Readouts use circular-orbit physics:
  velocity `sqrt(mu/r)`, period `2πsqrt(r³/mu)`, local gravity `mu/r²`,
  altitude and true angular diameter `2asin(R/d)`. Spacecraft use
  rendezvous offset plus their parent body's orbital dynamics (ISS reads
  Earth-orbit velocity/period); tiny-moon orbits are capped inside the
  Hill sphere.
- Travel distance now comes from current calculated positions where the
  app has them: planet ephemeris, current lunar vector, cached moon
  vectors, SGP4 for ISS/Hubble, modeled spacecraft positions. The HUD
  labels the source; mean moon orbit / modeled position / mean separation
  are named as such. Duration remains time-compressed and says so.
- Approach disc size is calibrated to a 60° field of view from true
  angular diameter; phase shading comes from Sun-target-observer geometry.
- Gravity: every solid surface uses registry gravity for jump, fall and
  stride (generated moons no longer fall back to Earth gravity). Walking
  off a drop makes the traveller airborne and fall under local gravity.
  Surface eye height is clamped at terrain + 1.7 m; overview collision is
  swept segment-vs-sphere (no tunneling through moons) and includes
  spacecraft; physical flight collision includes every modeled body.

Limits:
- Travel/orbit view is a calibrated disc, not a full 3D rendezvous scene;
  spacecraft discs use effective radius, and orbit visual motion is
  time-compressed while readouts keep real period/velocity.
- Moon positions outside the cached ephemeris window use a mean circular
  orbit; cruise spacecraft positions are modeled, not live telemetry.
- Saturn's rings are not a collision solid; surface terrain limits from
  the realism pass still apply. Real iPhone Safari untested.

## Real-time / minimal

- Default 1×. Travel/orbit/launch advance by sim clock; user speeds time.
- LAND: Earth, Moon, Mars (real DEM). Else ORBIT + gravity.
- Minimal HUD text.
