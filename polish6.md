# Polish6 — realism/textures: every-body audit, site=DEM, painted rings deleted, Triton fill (local only, no push)

Base: `fix/takeover-polish` @ 4a93dbc (polish5), suite 1270/1270 before this batch.
Mandate honoured: no quality cut — same maps, same or higher tiers, same
DEM geometry. Only wrong-place skies, a painted texture, and a black
unmapped hemisphere removed.

## Audit — every body (38 natural bodies: Sun + 8 planets + 24 moons + 5 dwarfs)

One real texture per body, globe = surface sky: verified in code for
every body. Surface skies borrow the observatory globe mesh itself
(`skyRealObj`/`skyBorrowObj` in app.js — same object, same material,
same texture object; polish4 deleted the painted discs, `discTex` is
the Sun forward-scatter halo only). Destination view copies the same
mesh sharing geometry/material (`destinationObject`), with a hires
detail clone on close approach. 33 bodies have a real map in `TEX`;
Haumea, Makemake, Eris, Amalthea, Nereid have no resolved surface data
anywhere and render in uniform catalogue colour — no painted stand-in.
Terrain: 15 bodies landable on a real DEM (`REAL_TERRAIN`, all gated by
`canLandOn`); gas giants and the other 19 are orbit-only, no landing
option offered. DEM load failure refuses surface entry (no flat or
procedural substitute); synthetic scatter is hidden once the DEM lands.

| body | base map | hires | DEM site (span) | sky parent |
|---|---|---|---|---|
| sun | sun_2k.jpg 2048px | — | orbit only | sun |
| mercury | mercury_2k.jpg 2048px | 8192px | Equatorial terrain (0,180) span 120km | sun |
| venus | venus_atmosphere_2k.jpg 2048px | 4096px | Maxwell Montes (65,180) span 120km | sun |
| earth | earth_daymap_2k.jpg 2048px | 8192px | Kennedy Space Center LC-39A span 680m | sun+moons |
| mars | mars_2k.jpg 2048px | 8192px | Jezero Crater overview (18.4447,77.4508) span 120km | sun+moons |
| jupiter | jupiter_2k.jpg 2048px | 4096px | orbit only | sun |
| saturn | saturn_2k.jpg 2048px | 4096px | orbit only | sun |
| uranus | uranus_2k.jpg 2048px | 2048px | orbit only | sun |
| neptune | neptune_2k.jpg 2048px | 2048px | orbit only | sun |
| moon | moon_lroc_2k.jpg 2048px | 8192px | Apollo 11 region, Mare Tranquillitatis (0.674,23.473) span 120km | earth |
| phobos | phobos_2k.png 1920px | — | orbit only | mars |
| deimos | deimos_2k.png 1920px | — | orbit only | mars |
| io | io_2k.jpg 1024px | 1440px | orbit only | jupiter |
| europa | europa_2k.jpg 1024px | 1440px | Pwyll crater (-25.2,88.6) span 60km | jupiter |
| ganymede | ganymede_2k.jpg 1024px | 1440px | orbit only | jupiter |
| callisto | callisto_2k.jpg 1024px | 1440px | orbit only | jupiter |
| amalthea | — uniform colour (no resolved data) | — | orbit only | jupiter |
| mimas | mimas_2k.jpg 1024px | 1440px | Herschel crater (-1.4,111) span 60km | saturn |
| enceladus | enceladus_2k.jpg 1024px | 1440px | South polar terrain (-55,0) span 60km | saturn |
| tethys | tethys_2k.jpg 1024px | 1440px | Odysseus crater (32,129) span 120km | saturn |
| dione | dione_2k.jpg 1024px | 1440px | Equatorial terrain (0,180) span 120km | saturn |
| rhea | rhea_2k.jpg 1024px | 1440px | Equatorial terrain (0,180) span 120km | saturn |
| titan | titan_2k.jpg 2048px | — | Equatorial terrain (20,180) span 120km | saturn |
| iapetus | iapetus_2k.jpg 1024px | 1440px | orbit only | saturn |
| miranda | miranda_2k.jpg 2048px | — | orbit only | uranus |
| ariel | ariel_2k.jpg 1440px | — | orbit only | uranus |
| umbriel | umbriel_2k.jpg 1440px | — | orbit only | uranus |
| titania | titania_2k.jpg 1440px | — | orbit only | uranus |
| oberon | oberon_2k.jpg 1440px | — | orbit only | uranus |
| proteus | proteus_2k.jpg 720px | — | orbit only | neptune |
| triton | triton_2k.jpg 1024px | 1440px | Cantaloupe terrain, encounter hemisphere (20.0,32.0) span 60km | neptune |
| nereid | — uniform colour (no resolved data) | — | orbit only | neptune |
| charon | charon_2k.jpg 2048px | — | orbit only | pluto |
| ceres | ceres_2k.jpg 2048px | — | Occator crater (19.8,238.8) span 60km | sun |
| pluto | pluto_2k.jpg 2048px | — | Sputnik Planitia (20.0,180.0) span 120km | sun+moons |
| haumea | — uniform colour (no resolved data) | — | orbit only | sun |
| makemake | — uniform colour (no resolved data) | — | orbit only | sun |
| eris | — uniform colour (no resolved data) | — | orbit only | sun |

Global DEMs (free landing anywhere): Earth, Moon, Mars only; the other
12 landable bodies are preset-site crops (60–120 km) as tabled.
Earth also has regional/site-HD imagery + tiles; Moon a 2 m NAC DTM +
50 cm orthophoto nested survey; Mars a 25 cm HiRISE site mosaic.
Local albedo photo: Earth/Moon/Mars registered; Titan DISR is
reference-only (not georeferenced to its DEM); the other 11 landable
bodies colour the DEM by height ramp (see honest limits).

### Angular sizes — verified true where they must be
- Surface sky: parent/moons `2*asin(radius/dist)` at SKY_MESH_D with
  topocentric correction; Saturn sized by ring outer 140,000 km with
  extF 2.404 (= 140000/58232, consistent with ring geometry 2.404 R).
  Earth from Moon 1.90°, Jupiter from Europa 11.96°, Saturn disc
  28.33° / rings 72.08° from Enceladus, Neptune from Triton 7.96°,
  Charon from Pluto 3.55° — all pinned by test against
  `UniverseRealism.angularDiameterDeg`.
- Simulation true scale: planets/moons scale to `radiusKm*LOCAL_K`;
  destination ratio `radiusKm/skyMeshGeoR`; oblate geometry
  (equatorial/polar axes for 10 bodies) rides through every view.
- Observatory radii/distances are the compressed overview by design;
  exoplanet/deep-space/cosmic markers are illustrative observatory
  objects, not simulation bodies.
- Gap found: the Sun disc alone used `2*atan(R/dist)` while every
  other body used asin. Negligible at 0.53° but wrong in form, and
  the one disc seen from every surface. Fixed.

### Top gaps found (fixed in this batch)
1. **Sky site ≠ DEM site on 10 of 15 landable bodies.** The ground
   stood on one place, the Sun/parent/stars were computed for another:
   Mercury DEM (0,180) vs sky (0,0); Venus DEM Maxwell Montes (65,180)
   vs sky (0,0); Titan DEM equatorial (20,180) vs sky Huygens
   (-10.2,167.6); Enceladus DEM (-55,0) vs sky (-75,0); Mimas
   Herschel (-1.4,111), Tethys Odysseus (32,129), Dione/Rhea (0,180)
   had no site at all (equator/prime fallback — Saturn overhead from
   anti-Saturn ground); Ceres off by 0.1°; Mars DEM/HiRISE site
   (18.4447,77.4508) vs sky (18.38,77.58), ~15 km. Only Earth, Moon
   (3 m rounding), Europa, Triton, Pluto matched. This is the same
   defect class Europa/Triton were moved for in fix3 — the site must
   follow the data. Now `SURF_SITE` = DEM crop centre for all 15,
   pinned by test reading every `assets/terrain/<id>.json`. Titan at
   lon 180 is still anti-Saturn, so Saturn still never rises there,
   exactly as at Huygens; copy updated to say so honestly. Mars
   preset free-landing spot aligned to the same coordinates.
2. **Painted ring texture.** Saturn's ring started wearing a
   random-streak canvas (replaced by the real SSS strip on load, left
   painted on failure) and Uranus wore that canvas permanently — the
   last procedural body texture. Deleted: Saturn starts as a uniform
   annulus until the real strip lands; Uranus keeps a uniform dark
   annulus (no real strip on file — the ring equivalent of uniform
   catalogue colour). Uranus radii corrected to the real main rings
   1.481–2.001 R (37,850–51,149 km; was 1.4–1.9 R).
3. **Rings tilted out of the equator.** Ring child of the globe mesh
   (pole +Y) carried `rotation.z = tilt*0.4` and Saturn an extra
   x-offset: Uranus' rings sat 39° out of its equatorial plane in
   observatory, destination and surface sky alike. Now exactly
   equatorial (`rotation.x = PI/2`); axial tilt comes from the mesh.
4. **Triton hires was a mostly-black globe.** The source mosaic is
   79.6% black unmapped data; the 1024px base map fills it grey 112,
   but the 1440px hires file did not — approaching Triton swapped the
   filled map for a black hemisphere (also via destinationTexture and
   destination detail, which load the hires file directly). The hires
   file now carries the same grey-112 fill (max-channel < 8;
   measured black fraction 79.60% → 0.015% JPEG ringing; mapped
   terrain untouched apart from quality-95 re-encode). Iapetus'
   19% near-black is the real Cassini Regio dark hemisphere, present
   identically in base and hires — left alone.

### Audited, not changed (honest limits / next batches)
- **Hires tier is not always the same map as base.** Earth base is
  SSS daymap, hires is NASA Blue Marble (mean colour differs
  strongly, corr 0.74); Moon base/hires are both LROC but different
  grade (mean 191 vs 153). Promotion therefore changes the globe's
  look, and the shared ground atlas follows whichever tier is live.
  Unifying means regenerating base maps as downscales of hires —
  a bigger asset decision, not done silently here. Uranus/Neptune
  "hires" is the identical 2048px image as base (corr 1.0);
  promotion paths guard on width so it is not re-uploaded as an
  upgrade, but `destinationTexture`/transit still fetch it as a
  second copy. Venus hires is the atmosphere map (corr 0.9999 with
  base), correct — `venus_surface_2k.jpg` and `moon_sss_2k.jpg` on
  disk are unused dead assets.
- **Ground colour without local imagery** (11 landable bodies):
  height-ramp vertex colours with per-vertex hash speckle, plus an
  illustrative micro-normal (`applyMicroDetail`, labelled as such).
  The registered-atlas ground path (`syncRegisteredSurfaceAtlas`)
  never fires: no manifest entry carries `registeredMeasured` +
  registration, so the globe atlas is never sampled on preset ground.
  Registering SSS/Voyager maps honestly (longitude convention per
  source) is the real fix; inventing registration would be worse.
- **Illustrative objects on real ground:** Curiosity rover stands on
  the Jezero DEM tagged Gale Crater; Huygens probe model stands on
  Titan's equatorial DEM; Apollo/Venera-style landers likewise.
  Objects, not terrain — but geographically misplaced. Earth cloud
  puff sprites and Enceladus plume sprites are invented positions
  for real phenomena. Site tag sprites ride in the surface scene.
- **Shape gaps:** Haumea is a sphere (real body is a 2:1 ellipsoid);
  Deimos/Amalthea/Proteus/Nereid are spheres (only Phobos has a
  measured shape mesh); irregular-body angular size uses mean radius.
- **Fake-fallback remnants outside bodies:** observatory nebula glow
  sprites at invented positions, painted `galaxyTex` sprites for
  deep-space/cosmic markers, Sun glow sprite, atmosphere fresnel
  shells (thin limb in sim, hidden in observatory), and
  `universe-transit.js` — dead entry (nothing calls `start`) but
  still loaded, carrying a procedural 1500-point starfield and its
  own duplicate globe texture load. Deleting transit whole is a
  mode-separation decision for the owner, not smuggled into polish.
- **Sibling moons in surface skies** are capped at 2 and require a
  cached ephemeris vector; outside the 180-day ephemeris window they
  vanish instead of using the calculated mean-orbit fallback that
  `moonOffsetKm` already provides for the parent. Gas-giant deck
  SURF configs exist but are unreachable (no DEM, entry refused) —
  dead config, honestly orbit-only in product.

## Fixes in this batch
1. `SURF_SITE` aligned to DEM crop centres (Mercury, Venus, Titan,
   Enceladus, Ceres, Mars corrected; Mimas, Tethys, Dione, Rhea
   added); Titan copy follows the surveyed site; Mars preset spot
   aligned. Freeze + justification recorded in source.
2. Painted ring canvas deleted; uniform annulus + real Saturn strip;
   Uranus true ring radii; rings exactly equatorial.
3. Triton hires unmapped fill (grey 112), README-real-textures updated.
4. Sun disc angular size asin.

## Tests
- New `tests/polish6-realism.test.mjs` (9 tests): site=DEM for all 15
  landable bodies read from the DEM files themselves, anti-/sub-Saturn
  longitudes, no painted ring + equatorial/true radii + extF
  consistency, Triton filled-asset sha pin, Sun asin, true angular
  diameters, hires manifest integrity + destination coverage,
  globe=sky borrow pins.
- Updated pins: `tests/realism.test.mjs`, `tests/sim-view.test.mjs`
  (Uranus ring factors, Titan surveyed-site copy) — same invariants,
  new true values.
- Full suite: `node --test tests/*.test.mjs` = **1279/1279 pass**
  (1270 base + 9 new).

## Honest limits
- Headless only: no device visual verdict claimed. Ring equatorial
  alignment and the corrected skies (Saturn below horizon from
  Dione/Rhea/Titan, Maxwell Montes Sun path on Venus, Herschel/Odysseus
  parent geometry) are proven by coordinates and source pins, not by
  a phone screenshot; the owner's retest is the judge.
- Triton fill is a flat grey over unmapped data — honest absence, not
  terrain; the mapped lens keeps its real detail at 1440px.
- Site=DEM alignment changes where the Sun/parent sit on 10 worlds;
  anyone who memorised the old (wrong-place) skies will see them move.
