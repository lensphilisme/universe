# Polish7 — registered atlas ground for 11 bodies, Earth/Moon base=hires source (local only, no push)

Base: `fix/takeover-polish` @ 852d702 (polish6), suite 1279/1279 before this batch.
Mandate honoured: no quality cut — same tiers, same dimensions, same DEM
geometry. Ground colour on 11 worlds changes from invented speckle to the
real atlas; Earth/Moon base maps change source to match their hires tier.

## The dead path (polish6 honest limit, now fixed)

`syncRegisteredSurfaceAtlas` gated on the hires manifest carrying
`registeredMeasured` + an exact registration string. No entry ever did,
so the path never fired: preset ground on the 11 landable bodies with no
local photograph (Mercury, Venus, Europa, Mimas, Enceladus, Tethys,
Dione, Rhea, Ceres, Triton, Pluto) stayed height-ramp vertex colour with
per-vertex hash speckle (`recolorGround`, `0.86+0.28*hash`), while the
surrounding DEM tile shell already sampled the real globe atlas — the
340 m seam showed invented speckle against real imagery, and the centre
680 m the user stands on was the fake part.

Registration metadata now lives in `assets/tex/registered-atlas.json`,
not the hires manifest, for two honest reasons: Venus' hires entry is
its cloud deck (sampling it as ground would paint clouds underfoot),
and Ceres/Pluto have no hires tier at all. Each entry carries source,
coverage disclosure, file grid (`nativeGridM` = circumference / widest
tier width), and a named-feature anchor measured in the actual file
(`anchor.imageU` must equal the east-positive centre-0 column of the
feature's true longitude; a mirrored or 0..360 map misses by ~0.5 in u).

| body | ground atlas (widest tier) | grid | anchor feature (true lonE → image u) | DEM site |
|---|---|---|---|---|
| mercury | SSS map 8192px | 1871 m | Caloris bright plains 162 → 0.950 | (0, 180) |
| venus | SSS **surface** map 2048px (globe stays cloud deck) | 18563 m | Maxwell Montes radar-bright 3.3 → 0.509 | (65, 3.3) |
| europa | Voyager mosaic 1440px | 6810 m | Pwyll bright rays 88.6 → 0.746 | (−25.2, 88.6) |
| mimas | Voyager mosaic 1440px | 865 m | Herschel crater −111.8 → 0.189 | (−1.4, −111) |
| enceladus | Voyager mosaic 1440px | 1100 m | south-polar terrain 0 → 0.500 | (−55, 0) |
| tethys | Voyager mosaic 1440px | 2318 m | Odysseus crater −128.9 → 0.142 | (32, −129) |
| dione | Voyager mosaic 1440px | 2450 m | wispy trailing centre 90 → 0.750 | (0, 180) |
| rhea | Voyager mosaic 1440px | 3333 m | anti-Saturn site at seam 180 → 1.000 | (0, 180) |
| ceres | Dawn HAMO map 2048px | 1441 m | Occator faculae 238.8 → 0.173 | (19.8, 238.8) |
| triton | Voyager mosaic 1440px | 5901 m | cantaloupe site in mapped lens 32 → 0.589 | (20, 32) |
| pluto | New Horizons mosaic 2048px | 3646 m | Sputnik bright lobe 180 → 0.951 | (20, 180) |

Base tiers are the same source as hires for the 9 tiered bodies
(measured base-vs-hires-downscale correlation 0.984–0.9996), so ground
colour is identical whichever tier is live; promotion re-syncs through
the same path and the ground follows the wider map. The central ground
shares the globe texture object (polish4 dedupe kept, no extra GPU
copy); Venus' surface map is one owned texture shared between central
ground and tile shell, disposed with its surface group. Surface entry
now triggers the body's base map, so a deferred atlas starts loading on
teleport instead of waiting for the observatory LOD poller. A
custom-landing restore reapplies the atlas even when the texture object
is unchanged (the preset snapshot may predate it), without disposing
the live shared texture.

Honest resolution limit, stated in the metadata: the atlas grid is
0.9–18.6 km/px, so the central 680 m is sub-pixel on every one of these
worlds. The ground now shows the real measured colour of that place
(bilinear across the site texel, DEM shading and the disclosed
illustrative micro-normal on top) instead of invented speckle at a
scale no source resolves. The tile shell (60–120 km span) is where the
atlas detail actually reads, and centre and shell now agree at the seam
because both sample the same texture with the same `surfaceGeo` UVs.

## Longitude defects found while anchoring (fixed)

Registering against named features exposed three wrong DEM longitude
labels and one wrong-frame atlas — the same defect class polish6 fixed
for skies, one level deeper:

1. **Mimas/Tethys west-positive labels used as east angles.** Herschel
   is at 111.8°W, Odysseus at 128.9°W; DEM json and `SURF_SITE` carried
   +111/+129, so sky and atlas sampling stood on the opposite side of
   each moon from the crater underfoot (the atlas itself is correctly
   east-centre: Herschel sits at image u=0.189, Odysseus u=0.142).
   Labels corrected to −111/−129 in DEM json and `SURF_SITE` together;
   heights untouched. Europa (Pwyll 88.6°E) and Ceres (Occator 238.8°E)
   labels were already east-positive.
2. **Venus Maxwell Montes at lon 180.** Maxwell is at 65.2°N, 3.3°E;
   the DEM heights (mean 7.4 km, max 11.6 km) are the Ishtar highlands,
   while 65°N/180°E is polar plain. Label corrected to 3.3 in DEM json
   and `SURF_SITE`; the surface atlas confirms it independently
   (radar-bright Maxwell at map centre, u≈0.509).
3. **Ceres atlas in a 0..360° east frame.** Occator's faculae — the
   brightest pixels on the map — sat at u=0.673, so the centre-0 globe
   rendered Occator at 62°E instead of 238.8°E. The file is rolled
   180° in longitude (JPEG q95, same 2048px), faculae now at u=0.173
   (lon −117.8°, crater centre −121.2°), matching the Pluto roll
   precedent. Globe, ground and tile shell all inherit the correction.

## Earth/Moon base = hires same source downscale

Polish6 honest limit: Earth base was a Solar System Scope daymap while
hires is NASA Blue Marble (corr 0.734, mean RGB 84/101/130 vs 50/50/65);
Moon base was a different LROC grade from hires (corr 0.954, mean 191
vs 153). Promotion changed the globe's look, and the shared ground
atlas followed whichever tier was live. Both base files are now
2048×1024 Lanczos downscales of their own hires source
(`hires/earth.jpg` Blue Marble #2915, `hires/moon.jpg` LROC CGI Moon
Kit), JPEG quality 92 — the highest quality that keeps the upfront
Sun/Earth/Moon set inside its existing first-load byte guard
(`base-texture-deferral` test; q95 broke it and the guard was kept,
not weakened). Same filenames/dimensions. Measured after: Earth corr
0.9991 vs hires downscale, Moon 0.9969. File bytes grow
(Earth 273→403 KB, Moon 458→576 KB, Ceres roll re-encode
1085→1375 KB); decoded size and tiers are unchanged. The entry-gate
Earth, continuous-Earth atlas and every other consumer of these
filenames inherit the unified source.

## Tests

- New `tests/polish7-registered-atlas.test.mjs` (7 tests): metadata
  covers exactly the 11 (landable minus Earth/Moon/Mars local photo,
  minus Titan reference-only); every entry measured/anchored/on-disk
  with grid maths checked against body radius; corrected DEM/site
  longitudes and site-UV-on-anchor for the 8 feature sites; sync path
  pins (metadata fetch, speckle off, Venus ground-only, restore
  reapply, entry trigger, tile-shell atlas, owned-texture disposal);
  a runtime vm test of the actual sync function (Europa shares the
  globe texture, site UV at Pwyll, restore reapplies without disposing,
  Venus loads `venus_surface_2k.jpg` and never samples the cloud
  globe); Earth/Moon/Ceres asset sha + dimension pins.
- Full suite: `node --test tests/*.test.mjs` = **1286/1286 pass**
  (1279 base + 7 new).

## Honest limits

- Headless only: no device visual verdict claimed. Ground/tile seam
  agreement and the corrected skies (Saturn geometry from Herschel/
  Odysseus, Maxwell Montes Sun path) are proven by coordinates, anchors
  and the runtime sync test, not by a phone screenshot.
- Atlas colour at the site is one measured texel's colour, not local
  detail: no source on file resolves the central 680 m on these 11
  worlds. Rhea's anti-Saturn site sits at its map's unmapped-fill
  boundary and Triton's far hemisphere is disclosed grey fill; both
  colour the ground exactly as the globe shows them — honest absence,
  not terrain. The illustrative micro-normal remains, labelled as such.
- Titan is still not registered: its DISR crop is reference-only and
  its globe mosaic's longitude frame was not verified against a named
  feature in this batch, so its ground keeps the height ramp rather
  than risk wrong-place imagery. The Enceladus Cassini 2024 atlas
  workflow, when it lands, must update the enceladus metadata entry in
  the same change (noted in the metadata file).
- Venus site longitude is the Maxwell Montes feature centre (3.3°E);
  the DEM crop's exact centre within the massif is not recoverable from
  the shipped grid alone, but 3.3°E is ~177° closer than the old label
  and matches the surface atlas anchor.
