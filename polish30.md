# Polish30 — terrain/DEM realism audit (local only, no push)

Base: `fix/takeover-polish` @ be42697 (polish29), suite 1434/1434
before this batch. Mandate honoured: no quality cut — same DEMs,
same geometry counts, same programs; relief that was stretched is
now true scale, and two missing globe shells were added. Headless
proof only; no device fps/survival claimed. Owner decisions pending
(Max-Q bucket, Dragon thruster visuals, authored V60 proportions)
untouched.

## Headline finds (fixed)

1. **Global DEM sampler stretched every feature eastward.**
   `UniverseRealism.sampleGlobalDem` scaled longitude by `(width-1)`
   on periodic grids (width × spacing = 360°): features shifted up
   to a full cell (Earth 0.5°, Moon/Mars 0.25° — 27.8/7.6/14.8 km at
   the equator), interpolation never wrapped the antimeridian, and
   sampled seam jumps measured **1,192 m (Moon) / 835 m (Mars) /
   129 m (Earth)** across 0.02° of longitude. Latitude used the
   node formula on the cell-centred Moon/Mars rasters (720 rows ×
   0.25°; centres 89.875..−89.875), shifting features up to 0.125°.
   This sampler feeds free landing, destination relief displacement,
   descent contact height and landing-hazard screening, so terrain
   stood up to a cell away from its texture/coastlines. Fixed:
   periodic longitude, cell-centre offsets where the raster is
   cell-centred (Earth's 720×361 grid is node-registered — verified
   in `tools/import-global-earth.py`), polar samples blend to the
   polar row mean so each pole is single-valued. Seam jumps now
   95/56/3 m (real gradient across 0.02°). `landingHazards` cell
   size now comes from `spacingDegrees`, not `width-1`.
2. **Globe relief was vertically exaggerated 1.18–40×, disclosed
   only in a code comment.** The orbital DEM patch shell scaled each
   crop so its range spanned 2.5% of the body radius: Mercury 34.8×
   (61 km rendered relief across a 120 km patch), Mars 28.7×, Moon
   24.9×, Venus 18.7×, Pluto 20.5×, Titan/Europa capped 40×.
   Surface and destination terrain were already true scale; the
   globe was the outlier and the user was never told. Vertical
   scale is now **exactly 1.0** everywhere (globe, destination,
   close terrain), pinned by test. The patch still mean-centres on
   the globe sphere and feathers to it over the outer 25% of the
   crop half-span — the one place rendered heights differ from the
   DEM, only where the crop ends. Europa and Triton, the last two
   landable bodies with no globe shell, now mount one (15/15).
3. **A 60 m artificial moat ringed every preset site.** The tile
   shell sinks below the 680 m ground mesh to avoid z-fighting, but
   the sink feathered back to zero between 340 m and 2 km — outside
   the ground mesh — depressing surveyed terrain by up to 60 m
   (~39 m at r = 1 km) in a ring the walker sees. The feather now
   completes at the footprint edge; every shell vertex the ground
   mesh does not cover stands at its surveyed height (test: worst
   deviation 0.20 m, chord/tangent recovery only).
4. **Procedural/misplaced items now labelled where the user reads.**
   Curiosity stood on Jezero ground tagged "Gale Crater" and the
   Huygens probe on the (20°, 180°) Titan crop: tags now say
   "at Gale Crater, shown here for scale" / "landed 10.2°S
   167.6°E, shown for scale". Surface source line now states
   "ground colour from surveyed heights, not imagery" where the
   height ramp colours the DEM, and "fine surface grain
   illustrative" where the hash micro-normal is applied. Earth
   free-landing source line now states the bundled grid's ocean
   clamp and polar datum (below).

## Per-body inventory (15 landable; all real DEM files, no procedural/flat substitute)

| body | preset site (sky site = DEM centre, polish6) | crop | heights in crop (m) | source · stated resolution |
|---|---|---|---|---|
| earth | Kennedy Space Center LC-39A (28.6084, -80.6043) | 0.68 km, post 6.8 m | -2..14 (range 16) | Mapzen/AWS Terrarium zoom 15 · native varies |
| moon | Apollo 11 region (0.674, 23.473) | 120 km, post 1200 m | -2292..-550 (1742) | LRO LOLA 16 ppd · ~1.9 km samples |
| mars | Jezero Crater (18.4447, 77.4508) | 120 km, post 1200 m | -3344..-389 (2955) | MGS MOLA/USGS 463 m · resampled |
| mercury | Equatorial (0, 180) | 120 km, post 1200 m | -478..1273 (1752) | MESSENGER MDIS DEM v2 · 665 m |
| venus | Maxwell Montes (65, 3.3) | 120 km, post 1200 m | 3514..11626 (8112) | Magellan GTDR v2 · 4.6 km |
| titan | Equatorial (20, 180) | 120 km, post 1200 m | 162..309 (147) | Cassini topography Corlies+2017 · 11 km |
| enceladus | South polar (-55, 0) | 60 km, post 600 m | -497..1004 (1501) | Cassini DEM Schenk & McKinnon 2024 · 200 m |
| mimas | Herschel (-1.4, -111) | 60 km, post 600 m | 151..4351 (4200) | Cassini SPC radius grid |
| tethys | Odysseus (32, -129) | 120 km, post 1200 m | -3802..1793 (5595) | Cassini SPC radius grid |
| dione | Equatorial (0, 180) | 120 km, post 1200 m | -416..3155 (3572) | Cassini SPC radius grid |
| rhea | Equatorial (0, 180) | 120 km, post 1200 m | -868..6454 (7322) | Cassini SPC radius grid |
| ceres | Occator (19.8, 238.8) | 60 km, post 600 m | 12188..19877 (7689) | Dawn SPC radius grid |
| europa | Pwyll (-25.2, 88.6) | 60 km, post 600 m | -837..10 (847) | Galileo SSI/USGS DTM · 815 m posts |
| triton | Cantaloupe (20, 32) | 60 km, post 600 m | -781..695 (1476) | Schenk+2021 merged DEM · 600 m |
| pluto | Sputnik Planitia (20, 180) | 120 km, post 1200 m | -1852..-401 (1451) | New Horizons stereo DEM · 300 m/px |

Nested surveys: Earth 16 km region (125 m posts) + LC-39A tiles;
Moon 680 m NAC DTM (2 m posts, mean −1,928 m) + 50 cm orthophoto;
Mars 25 cm HiRISE mosaic. Global DEMs (free landing anywhere):
Earth Terrarium 720×361 @0.5°, Moon LOLA LDEM_4 1440×720 @0.25°,
Mars MOLA MEGDR meg004 1440×720 @0.25°. The other 12 bodies are
preset-site crops only — no global DEM on file, never landed on
illustrative ground. Gas giants + 19 others orbit-only.

Datum notes: SPC radius grids (Mimas/Tethys/Dione/Rhea/Ceres) carry
their shape-model reference offset in the heights (Ceres mean
+15.1 km; equatorial moons +2–2.7 km, consistent with triaxial
figure). Surface entry re-centres on the site sample and the globe
shell on the crop mean, so the offset never renders; it is not
quoted anywhere as elevation. Titan's 147 m range / ≤0.1° slopes
are the real 11 km-source smoothness, stated in the source line.

## Registration evidence (production sampler, post-fix)

- Earth: Everest cell 6,026 m (0.5° cell, summit 8,849 m — coarse
  grid, not a summit measurement); Florida interior >0, Atlantic
  at same latitude exactly 0 (coastline on elevation zero);
  Mariana 0 (sea-level surface, no bathymetry); Antarctic plateau
  at −80° sampled >2,000 m, pole itself datum 0 (coverage ends
  85.05°, now disclosed in the source line). Below-sea-level land
  is clamped with the ocean (Dead Sea cell samples positive) —
  disclosed limit, data-side.
- Moon: Apollo 11 −1,921 m (local DEM centre −1,915 m, NAC DTM
  mean −1,928 m); SPA −3,991 m at (−53, 169); high-point region
  10,366 m at (5.4, −158.6); Tycho floor below datum.
- Mars: Olympus Mons 19,779 m at summit coords (grid max 21,134 m);
  Hellas −6,451 m; Gale floor −4,336 m (published ≈−4.4 km);
  Jezero −2,459 m. North pole −1,955 m, south pole +3,831 m
  (polar caps are in the MOLA heights, single-valued after fix).
- Longitude convention: east-positive throughout, consistent with
  polish13 W prime meridian; Herschel 111.8°W = −111, Odysseus
  128.9°W = −129, Pwyll 271.4°W = +88.6°E, Occator 238.8°E,
  Maxwell 3.3°E — all verified against catalogue values; sky site
  = DEM centre pinned for all 15 by test.

## Seams, poles, ocean, ice

- Global seam: periodic wrap (above). Tile shell: shared-vertex
  heights identical across LOD depths (test), skirts hide cracks,
  parent stays visible until all four children ready — same DEM at
  every tier, no pop-in of different terrain. Normals are computed
  per tile, so shading can step at tile edges while positions are
  continuous (disclosed limit).
- Poles: cell-centred grids blend to polar row mean inside half a
  cell; Earth polar rows are datum zero in the data (above).
  Destination relief sphere pinches at poles as any equirectangular
  displacement does; heights there are the polar row values.
- Ocean: sea-level sphere, no bathymetry (Earth global + destination
  clamp `max(0,h)`); globe material uniform roughness 0.85, no
  ocean specular mask — sun glint does not distinguish water
  (disclosed limit; a mask would be a new texture/program decision).
- Ice caps: in albedo and, for Mars, in DEM heights; Earth
  Greenland/Antarctica elevations present inside ±85.05°.

## Surface physics

- Gravity μ/R² per body vs published: Mercury 3.70, Venus 8.87,
  Earth 9.82, Mars 3.73, Moon 1.62, Europa 1.32, Mimas 0.064,
  Enceladus 0.113, Tethys 0.146, Dione 0.232, Rhea 0.264, Titan
  1.35, Ceres 0.284, Triton 0.78, Pluto 0.62 m/s² — all within 6%
  of published (test-pinned; spherical mean-radius convention, no
  latitude/figure term).
- Walk/fly collision samples the same bilinear DEM the ground mesh
  renders: sampled-vs-rendered worst <1 mm over the walk radius
  (test, 4 bodies). Eye = terrain + 1.7 m, airborne fall under body
  gravity, no slope limit (walker climbs any DEM slope; walk radius
  clamped 230 m from site centre). Earth pad/LZ flatSpots + site
  grade modify both mesh and sampled height (engineered site).
- Horizon: tile shell vertices sit on the sphere (curvature drop
  included), so horizon dip emerges geometrically — 0.080° Moon /
  0.042° Earth at 1.7 m eye. Atmosphere worlds fog the horizon at
  105–330 m, airless at 3,000 m, before geometric horizon distance
  on small bodies (presentation limit, unchanged).

## LOD / admission / cost

- Same DEM data at all tiers (roots → depth 6, screen-space error,
  parent-until-children-ready); tile admission unchanged:
  maxResident 96 mobile / 180 desktop per shell, ≤8/16 builds per
  update, band-gated (band 0 hides + prunes), polish23 heavy-load
  routing untouched. Destination relief build remains polish23-
  gated and chunked.
- Delta: +2 globe shells (Europa/Triton): 4 root tiles each
  (~2.2k tris/tile incl. skirt), DEM JSON 81 KB + 68 KB fetched at
  entry-gated globe boot (cache-shared with surface entry), same
  material program class — **+0 programs, +0 textures**. Exaggeration
  removal changes no counts. Sampler fix is arithmetic-only.

## Honest limits

- Local crops are 600–1,200 m posts resampled from coarser sources
  on several bodies (Venus 4.6 km, Titan 11 km): the 680 m walkable
  ground is a smooth patch of that DEM, not metre-scale terrain,
  except Earth/Moon/Mars nested surveys. Source line states it.
- Earth global grid: ocean/below-sea-level clamp, polar datum,
  0.5° cells from zoom-2 Terrarium nearest-pixel resample.
- Globe patch feather + mean-centring (above); crop is the preset
  site only, rest of globe is smooth sphere + texture (destination
  relief is global for Earth/Moon/Mars only).
- Height-ramp ground colour + hash micro-grain on photo-less
  worlds: labelled in source line, still illustrative shading.
- Per-tile normals seam shading; no ocean specular; no slope
  limit; fog horizons. Ceres/SPC datum offsets unquoted but
  present in files.
- Headless only: rendering, device fps/memory and whether the
  phone received the build remain the owner's device verdict.

## Tests

New `tests/polish30-terrain-dem.test.mjs` (9 tests): synthetic-grid
registration peaks (cell-centred + node + antimeridian wrap),
published landmarks via production sampler, seam/pole continuity,
15-body inventory + site=DEM + slope sanity, vertical-scale 1.0
pins, gravity vs published + horizon dip, tile-shell moat/LOD
vertex equality via production `mountTiles`, walk sampled-vs-
rendered, honest-label pins. Full suite: 1443/1443 (1434 + 9 new).
