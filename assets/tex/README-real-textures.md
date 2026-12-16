# Real textures — one real texture per body (fix3 catalogue audit, 2026-12-09)

The 2K set surveyed 2026-12-06 (Solar System Scope, CC BY 4.0, for the
Sun & the 8 planets; NASA LRO LROC colour map, public domain, for the
Moon) is joined here by real spacecraft maps for the dwarf planets and
every moon that has one. Bodies with **no resolved surface data anywhere**
— Haumea, Makemake, Eris, Amalthea, Nereid — have **no texture file** and
render in uniform catalogue colour (see the audit report). No procedural
or painted stand-in is used for any globe; `procedural()` in `app.js`
survives only as the offline/error fallback inside `loadTex()`.

Polish7 (2026-12-16): `earth_daymap_2k.jpg` and `moon_lroc_2k.jpg` are
now 2048×1024 downscales of their own hires source files
(`hires/earth.jpg`, NASA SVS Blue Marble #2915; `hires/moon.jpg`, NASA
LRO LROC CGI Moon Kit SVS 4720), Lanczos, JPEG quality 92 (the highest quality that keeps the upfront Sun/Earth/Moon set inside its existing first-load byte guard). Before this
the Earth base was a different (Solar System Scope) map from the hires
Blue Marble (correlation 0.73, mean colour far apart) and the Moon base
was a different LROC grade from its hires (mean 191 vs 153), so hires
promotion visibly changed the globe. Same dimensions and filenames;
only the source is unified.

Registered ground atlas: `registered-atlas.json` in this directory is
the registration authority for the 11 landable bodies with no local
photograph. Their preset ground and DEM tile shell sample the globe
atlas at the DEM site's true east-positive longitude, anchored to a
named feature measured in each file — except Venus, whose globe is the
cloud deck: Venus ground samples `venus_surface_2k.jpg` (Solar System
Scope, CC BY 4.0, Magellan-based surface map, Maxwell Montes radar-
bright at map centre), never the atmosphere map.

## Dwarf planets

| File | Source | Licence | Processing |
|---|---|---|---|
| `ceres_2k.jpg` | Wikimedia Commons, `PIA20354-Ceres-DwarfPlanet-MercatorMap-HAMO-20160322.jpg` — NASA/JPL Dawn HAMO global map | Public domain (NASA) | Desaturated (the source is colour-enhanced with false green/yellow polar tints; Ceres is essentially monochromatic). Downscaled 3840→2048 px. Polish7 (2026-12-16): rolled 180° in longitude, JPEG quality 95 — the published map is in a 0..360° east frame (Occator's faculae, the brightest pixels on the map, sat at image u=0.673), so on a centre-0 globe Occator rendered at lon 62°E instead of 238.8°E; after the roll the faculae sit at u=0.173 (lon −117.8°, crater centre −121.2°), the −180..180 frame every other atlas here uses. |
| `pluto_2k.jpg` | Wikimedia Commons, `Pluto-map-sept-16-2015.jpg` — New Horizons global mosaic (NASA/JHUAPL/SwRI) | CC-BY-SA 4.0 | Downscaled 8192→2048 px, then rolled 180° in longitude (fix3 item 12, 2026-12-09; replaced the 3840 px downscale of the same mosaic). The source map is centred on the encounter hemisphere (lon ~180°, the heart at map centre); the roll puts lon 0 at map centre, the Solar System Scope convention every other map here uses, so the heart sits at lon ~180° (the anti-Charon side, invisible from Charon) instead of at the sub-Charon meridian. South of ~30°S is the encounter's unmapped dark side, rendered as smooth tan blur in the source itself. |

## Moons with a real map (base tier; the 11 hires moons stream their hires mosaic on approach)

| File | Source | Licence | Processing |
|---|---|---|---|
| `titan_2k.jpg` | NASA Photojournal PIA22770 (2018), photometrically-corrected Cassini ISS near-IR mosaic | Public domain (NASA) | Downsampled to 2048×1024 and tinted orange (1.000, 0.827, 0.330), sampled from PIA06230. **Disclosed artistic licence:** the mosaic is near-IR grey; Titan in visible light is an opaque orange globe, so the tint is a visible-light approximation, not measured colour. Polish9 (2026-12-16): rolled 180° in longitude, JPEG quality 95 — the published mosaic is anti-Saturn-centred (360°→0°W left-to-right, centre 180°W), so on a centre-0 globe Xanadu rendered at lon ~84°E instead of 100°W; measured anchors before the roll: Xanadu bright centroid u=0.732 (96°W), Kraken Mare dark minimum u=0.137 (311°W), Ontario Lacus u=0.493 (182°W). After the roll Xanadu sits at u≈0.232, Kraken u=0.636 (49°E), Ontario u=0.993 — the −180..180 frame every other atlas here uses, and the ground now samples this registered atlas at the DEM site. |
| `charon_2k.jpg` | Wikimedia Commons, `Charon map iau1803c.jpg` — New Horizons LORRI+MVIC global mosaic (NASA/JHUAPL/SwRI, 2018) | Public domain (NASA) | Unmapped ~34% filled with the mapped mean grey (118), resized 6000×2048→2048×1024 (fix3 item 12, 2026-12-09; replaced the PDS `nh_charon_mosaic.img` version of the same mosaic). |
| `phobos_2k.png` | Wikimedia Commons, `Phobos_map_by_Askaniy.png` — Phil Stooke / Askaniy spacecraft map | CC-BY-SA 3.0 | PNG kept (no JPEG ringing). 1920×960. |
| `deimos_2k.png` | Wikimedia Commons, `Deimos_map_by_Askaniy.png` — Stooke / Askaniy | CC-BY-SA 3.0 | PNG kept. 1920×960. |
| `miranda_2k.jpg` | Wikimedia Commons, `Miranda_map.jpg` — JPL/USGS Voyager 2 map | Public domain (NASA/USGS) | Unmapped 53.4% filled with matched tone (grey 116). Downscaled 3840→2048 px. Voyager 2 saw the southern hemisphere only. |
| `ariel_2k.jpg` | Wikimedia Commons, JPL/USGS Voyager 2 map | Public domain (NASA/USGS) | Unmapped 61.2% filled with matched tone (grey 130). 1440×720. Voyager 2 saw the southern hemisphere only. |
| `umbriel_2k.jpg` | Wikimedia Commons, `Umbriel_map_JPL_USGS.jpg` — JPL/USGS Voyager 2 map | Public domain (NASA/USGS) | Unmapped 58.8% filled with matched tone (grey 150). 1440×720. Voyager 2 saw the southern hemisphere only. |
| `titania_2k.jpg` | Wikimedia Commons, JPL/USGS Voyager 2 map | Public domain (NASA/USGS) | Unmapped 62.2% filled with matched tone (grey 162). 1440×720. Voyager 2 saw the southern hemisphere only. |
| `oberon_2k.jpg` | Wikimedia Commons, `Oberon_map_JPL_USGS.jpg` — JPL/USGS Voyager 2 map | Public domain (NASA/USGS) | Unmapped 61.2% filled with matched tone (grey 122). 1440×720. Voyager 2 saw the southern hemisphere only. |
| `proteus_2k.jpg` | solarviews.com (NASA/USGS), Phil Stooke Voyager cylindrical map | Public domain (NASA/USGS) | 720×360 — the only published cylindrical map; low-res and interpretive, disclosed as such. |
| `io_2k.jpg`, `europa_2k.jpg`, `ganymede_2k.jpg`, `callisto_2k.jpg`, `mimas_2k.jpg`, `enceladus_2k.jpg`, `tethys_2k.jpg`, `dione_2k.jpg`, `rhea_2k.jpg`, `iapetus_2k.jpg`, `triton_2k.jpg` | 1024×512 downscales of the real hires mosaics already in `assets/tex/hires/` (same sources as the hires files) | As the hires source | Europa unmapped fill 0.2% → grey 170. Triton: the source mosaic is 79.6% black (lens-shaped mapped region); the downscale fills unmapped with grey 112 and keeps the mapped terrain intact. Polish6 (2026-12-16): the hires file itself now carries the same grey-112 unmapped fill (pixels with max channel < 8), so promotion to hires no longer swaps the filled base map for a mostly-black globe; mapped terrain is untouched apart from JPEG re-encode at quality 95. |

## No real texture exists anywhere (checked 2026-12-09)

- **Haumea, Makemake, Eris** — never visited; no resolved imaging of the
  surface exists (atjhc/stars docs; orix-cosmos docs). The only
  alternatives are "fictional" maps (Solar System Scope's own wording)
  and were **not** used.
- **Amalthea** — "No complete map of Amalthea is available" (TerraForge).
  Stooke shaded-relief/topographic maps exist but are topography shading,
  not a surface map.
- **Nereid** — never resolved by a spacecraft (orix-cosmos doc).

## Fetch log

`~/workspace/universe-drive-measure/fix3-catalogue-textures-log.json`
(run by `~/workspace/universe-drive/fix3-catalogue-textures.py`).
The first run hit Wikimedia's automated-request rate limit (429) on six
files; the retry with a descriptive user-agent and 12 s between jobs
succeeded for all six.
