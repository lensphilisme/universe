# Real textures — one real texture per body (fix3 catalogue audit, 2026-12-09)

The 2K set surveyed 2026-12-06 (Solar System Scope, CC BY 4.0, for the
Sun & the 8 planets; NASA LRO LROC colour map, public domain, for the
Moon) is joined here by real spacecraft maps for the dwarf planets and
every moon that has one. Bodies with **no resolved surface data anywhere**
— Haumea, Makemake, Eris, Amalthea, Nereid — have **no texture file** and
render in uniform catalogue colour (see the audit report). No procedural
or painted stand-in is used for any globe; `procedural()` in `app.js`
survives only as the offline/error fallback inside `loadTex()`.

## Dwarf planets

| File | Source | Licence | Processing |
|---|---|---|---|
| `ceres_2k.jpg` | Wikimedia Commons, `PIA20354-Ceres-DwarfPlanet-MercatorMap-HAMO-20160322.jpg` — NASA/JPL Dawn HAMO global map | Public domain (NASA) | Desaturated (the source is colour-enhanced with false green/yellow polar tints; Ceres is essentially monochromatic). Downscaled 3840→2048 px. |
| `pluto_2k.jpg` | Wikimedia Commons, `Pluto-map-sept-16-2015.jpg` — New Horizons global mosaic (NASA/JHUAPL/SwRI) | CC-BY-SA 4.0 | Downscaled 8192→2048 px, then rolled 180° in longitude (fix3 item 12, 2026-12-09; replaced the 3840 px downscale of the same mosaic). The source map is centred on the encounter hemisphere (lon ~180°, the heart at map centre); the roll puts lon 0 at map centre, the Solar System Scope convention every other map here uses, so the heart sits at lon ~180° (the anti-Charon side, invisible from Charon) instead of at the sub-Charon meridian. South of ~30°S is the encounter's unmapped dark side, rendered as smooth tan blur in the source itself. |

## Moons with a real map (base tier; the 11 hires moons stream their hires mosaic on approach)

| File | Source | Licence | Processing |
|---|---|---|---|
| `titan_2k.jpg` | NASA Photojournal PIA22770 (2018), photometrically-corrected Cassini ISS near-IR mosaic | Public domain (NASA) | Downsampled to 2048×1024 and tinted orange (1.000, 0.827, 0.330), sampled from PIA06230. **Disclosed artistic licence:** the mosaic is near-IR grey; Titan in visible light is an opaque orange globe, so the tint is a visible-light approximation, not measured colour. |
| `charon_2k.jpg` | Wikimedia Commons, `Charon map iau1803c.jpg` — New Horizons LORRI+MVIC global mosaic (NASA/JHUAPL/SwRI, 2018) | Public domain (NASA) | Unmapped ~34% filled with the mapped mean grey (118), resized 6000×2048→2048×1024 (fix3 item 12, 2026-12-09; replaced the PDS `nh_charon_mosaic.img` version of the same mosaic). |
| `phobos_2k.png` | Wikimedia Commons, `Phobos_map_by_Askaniy.png` — Phil Stooke / Askaniy spacecraft map | CC-BY-SA 3.0 | PNG kept (no JPEG ringing). 1920×960. |
| `deimos_2k.png` | Wikimedia Commons, `Deimos_map_by_Askaniy.png` — Stooke / Askaniy | CC-BY-SA 3.0 | PNG kept. 1920×960. |
| `miranda_2k.jpg` | Wikimedia Commons, `Miranda_map.jpg` — JPL/USGS Voyager 2 map | Public domain (NASA/USGS) | Unmapped 53.4% filled with matched tone (grey 116). Downscaled 3840→2048 px. Voyager 2 saw the southern hemisphere only. |
| `ariel_2k.jpg` | Wikimedia Commons, JPL/USGS Voyager 2 map | Public domain (NASA/USGS) | Unmapped 61.2% filled with matched tone (grey 130). 1440×720. Voyager 2 saw the southern hemisphere only. |
| `umbriel_2k.jpg` | Wikimedia Commons, `Umbriel_map_JPL_USGS.jpg` — JPL/USGS Voyager 2 map | Public domain (NASA/USGS) | Unmapped 58.8% filled with matched tone (grey 150). 1440×720. Voyager 2 saw the southern hemisphere only. |
| `titania_2k.jpg` | Wikimedia Commons, JPL/USGS Voyager 2 map | Public domain (NASA/USGS) | Unmapped 62.2% filled with matched tone (grey 162). 1440×720. Voyager 2 saw the southern hemisphere only. |
| `oberon_2k.jpg` | Wikimedia Commons, `Oberon_map_JPL_USGS.jpg` — JPL/USGS Voyager 2 map | Public domain (NASA/USGS) | Unmapped 61.2% filled with matched tone (grey 122). 1440×720. Voyager 2 saw the southern hemisphere only. |
| `proteus_2k.jpg` | solarviews.com (NASA/USGS), Phil Stooke Voyager cylindrical map | Public domain (NASA/USGS) | 720×360 — the only published cylindrical map; low-res and interpretive, disclosed as such. |
| `io_2k.jpg`, `europa_2k.jpg`, `ganymede_2k.jpg`, `callisto_2k.jpg`, `mimas_2k.jpg`, `enceladus_2k.jpg`, `tethys_2k.jpg`, `dione_2k.jpg`, `rhea_2k.jpg`, `iapetus_2k.jpg`, `triton_2k.jpg` | 1024×512 downscales of the real hires mosaics already in `assets/tex/hires/` (same sources as the hires files) | As the hires source | Europa unmapped fill 0.2% → grey 170. Triton: the hires mosaic is 79.6% black (lens-shaped mapped region); the downscale fills unmapped with grey 112 and keeps the mapped terrain intact. |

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
