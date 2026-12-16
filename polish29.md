# Polish29 — vehicle / plume realism audit (local only, no push)

Base: `fix/takeover-polish` @ 5c84674 (polish28), suite 1427/1427 before.
Mandate honoured: no quality cut, polish23–28 untouched in intent
(three test pins updated for corrected behaviour, noted below),
Max-Q bucket question not decided, headless proof only — no device
fps or survival claimed. Dragon thruster visuals explicitly
untouched pending the owner (no pods/plume added; Dragon 3D still
has no thruster geometry or burn flame). LUNX livery, photo overlay
OFF, nine straight Merlin plumes + one straight MVac plume, Heavy
27 straight plumes / three independent landings: all unchanged.

Authored V60 geometry was measured headless from the shipped GLB
(`assets/models/falcon-v60-runtime`, node world transforms ×
accessor bounds, metres, vehicle axis x=14.0, bell-exit plane
y=4.01). No runtime rescale exists: authored metres are scene
metres (`follow()` preserves authored offsets).

## Audit — inventory, quantified

### 1. Dimensions: authored V60 vs published

| Item | Published | Authored / production | Error |
|---|---|---|---|
| Diameter | 3.7 m (3.66 core) | skin 3.68 m booster/S2, interstage 3.67 m; physics 3.7 m | ✓ ≤0.5% |
| S1 length incl. interstage | 42.6 m | bell exit→interstage top 48.56 m; skin 47.34 m (y 5.19–52.53) | **+5.96 m (+14%)** |
| Interstage | ~4.9 m | exterior 4.20 m (47.63–51.83), structure to 52.57 | −0.7 m exterior |
| S2 length | 13.8 m | exterior 10.88 m (51.80–62.68); tanks 53.0–63.18 | −2.9 m exterior (MVac bell inside interstage) |
| Dragon + trunk | 8.1 m, Ø3.7 m | exterior 7.71 m (62.51–70.22), width 4.97 m across trunk fins | −0.39 m; fin span plausible |
| Stack height | ~65 m Dragon config (70 m is fairing config) | 66.35 m bell→capsule top | +~1.4 m; proportions skewed (booster long, upper short) |
| S2 anchor | S1 top 42.6 m above base | `s2.position.y=44.5` | +1.9 m vs published; matches authored tall booster |
| Merlin layout | octaweb 8+1, ring radius ~1.2 m, exit Ø0.92 m | 8+1 ✓, ring radius 0.95 m, bell subtree width 0.61 m | ring −21%, bells −34% dia |
| MVac nozzle | exit Ø2.7 m | engine compartment width 2.42–2.48 m | bell undersized ~−10%+ |
| Grid fins | 4, ~1.2×0.9 m titanium | 4 ✓ hinges 1.06×1.66 m at y 46.72–48.38 (stowed pose) | taller than real; station follows tall booster |
| Landing legs | 4, ~8.5 m | 4 ✓ stowed y 6.28–15.14 (8.86 m) | ✓ ~4% |
| Raceways | external raceway strip | no raceway-named geometry found | absent (skin texture may carry it; unverified headless) |
| Trunk fins/solar | 4 fins, solar tiles on trunk | fin span 4.97 m ✓; solar tiles added by vehicle-detail | ✓ present |
| Heavy width/spacing | 12.2 m across, cores Ø3.66 m | DIMS 12.2 m, spacing 4.27 m, gap 0.61 m; authored skin Ø3.68 → total 12.22 m | ✓ |
| Crossfeed | none on flown FH | none modelled | ✓ correct |
| Physics booster length | 42.6 m | was 41 m (inertia/TVC lever/aero moment) | −3.8% → **fixed** |

The booster-length error is the largest geometry gap. Fixing it in
code would mean Y-squashing the booster root ×0.878, which
compresses the LUNX lettering and bells, opens a ~1.2 m gap under
the upper stack, and misaligns tower/strongback/crew arm authored
to the tall stack — a visual regression the owner would judge, not
verifiable headless. Not done silently; it needs an asset-side
rebuild or an explicit owner decision. Everything else above is
either correct or disclosed.

### 2. Masses / thrust / Isp: physics vs published

| Item | Published | Physics | Verdict |
|---|---|---|---|
| Merlin SL / vac thrust | 845 / 914 kN per engine (7.61 / 8.23 MN total) | same | ✓ exact |
| Merlin Isp SL / vac | 282 / 311 s | same, interpolated in ambient pressure ratio | ✓ endpoints; mdot drifts 305.6→299.7 kg/s (−1.9%) because published endpoints are mutually inconsistent at constant mdot — disclosed, not changed (proven flight settings depend on these numbers) |
| Thrust vs altitude | F = F_vac − p_a·A_e | linear in p_a/p_0; implied A_e=0.681 m², exit Ø0.93 m | ✓ physically exact form, matches real 0.92 m exit |
| MVac | 981 kN, Isp 348 s | same | ✓ |
| S1 dry / prop | ~25.6 t / ~395.7 t (estimates) | same | ✓ published estimates, labelled |
| S2 dry / prop | ~3.9 t / ~92.7 t (estimates) | same | ✓ |
| Gross liftoff | 549,054 kg quoted | component sum 530,389 kg | −3.4%, disclosed in code, not ballasted |
| Heavy gross | 1,420,788 kg quoted | component sum 1,372,989 kg | −3.4%, same disclosed shortfall |
| Dragon launch mass | 12,519 kg capsule+trunk | 12,519 kg | ✓ |
| Dragon dry / Draco | ~9.5 t dry; Draco 400 N, Isp ~300 s (16 thrusters, axial model uses 4) | 9,500 kg; 4×400 N, Isp 300 s | ✓ labelled axial model |
| Min throttle | Merlin ~40% | 40% floor in landing/centre logic | ✓ |

No physics number disagrees with the 3D except booster length
(fixed) and the authored-geometry items in §1. Drag reference area
uses Ø3.7 m ✓; Heavy attached area 3× single core ✓.

### 3. Plume behaviour

Before: per-engine straight raymarched plumes (owner rule ✓), but
width/diamonds/colour were altitude exponentials with no pressure
physics: expansion `1+1.15(1−exp(−h/30km))`, Mach diamonds at fixed
4.7 m spacing at **every** altitude including MVac in vacuum and
the entry burn, MVac width = Merlin width × arbitrary 1.7, nozzle
anchors/ignition ring at 1.35 m radius (authored bells at 0.95 m —
plumes started 0.4 m outboard of the visual nozzles whenever
validated markers were absent), colour fixed orange at all
altitudes. Effective rendered half-angle was 0.63° sea level →
1.21° vacuum, implicit and undisclosed.

Real behaviour (γ=1.22, p_c 9.7 MPa): Merlin ε≈16, exit Mach 3.68,
p_e≈61.7 kPa → overexpanded at sea level (p_e/p_a 0.61, boundary
pinches −6° Prandtl-Meyer, shock diamonds at measured 4.7 m),
perfectly expanded ~4 km, underexpanded above (+13° at 12 km,
+26° at 20 km, tens of degrees in vacuum). MVac ε≈165, exit Mach
5.46, p_e≈3.1 kPa, exit Ø2.7 m: smooth free expansion in vacuum,
no shock cells. Kerolox plume is sooty orange in air (afterburning
+ carbon), paler and more transparent in vacuum.

Owner-rule reconciliation, honestly: the real vacuum plume
boundary turns tens of degrees; the rendered plume is bounded to a
**1.5° half-angle** (straight-plume rule), roughly 1/20 of the real
vacuum expansion. The bound is now explicit in code
(`OWNER_BOUND_HALF_ANGLE_DEG`), the true Prandtl-Meyer angle is
computed and exported (`pmAngleDeg`), and width growth follows
log₁₀(p_e/p_a) calibrated to the previously owner-approved sizes
(2.2 m sea level → ~5.0 m vacuum per Merlin; MVac ~7.1 m at 70 km
where the bound binds, vs 7.6 m before). Sizes barely move;
the derivation is now pressure physics, not altitude curves.

Events: ignition ramp 0.8 throttle/s in physics (liftoff at
thrust>weight ~0.9 s; real staggered ignition T−3 s — simplified,
disclosed), plume fill ~0.35 s, shutdown via live throttle (2/s
rate limit ≈0.5 s tailoff, plausible). Stage sep MECO+3 s, SES
+4 s after sep (real ≈ +3 s / +4 s ✓), Dragon sep SECO+120 s
(real ~+180 s; solver tracks no S2 after sep, nose-cone clip
timer-anchored — disclosed in lunx-model header, kept). Side-core
sep is propellant-reserve-driven (~T+150 s, real T+149 s ✓), three
independent landings ✓. Entry/boostback 3 engines, landing 1 ✓
(real Heavy centre sometimes lands on 3 — model always 1,
disclosed). Fairing: none (Dragon config ✓). Leg deployment was
altitude-ramped 3000→1500 m — **fixed** to predicted
time-to-touchdown (start 12 s out, full 6 s out, from live
descent rate; altitude ramp only as no-velocity fallback).

### 4. Motion / effects inventory

Gravity turn: pitch programme vs air-relative speed (5° at
150 m/s … 80° at 3.2 km/s), tower-clear enforced — qualitative
match to real profile, not a flown trajectory table. Max-Q
vapour cone: absent (no fake). Venting: absent. RCS puffs on
Dragon/booster: absent (booster RCS torque is physics-only; no
sprites — fake-removal rule honoured). Sonic boom: not modelled
(no audio timing claim). Deluge/base-spread: state-driven ✓.
Grid fins deploy as a discrete phase state (no fin-angle state in
solver — disclosed). Gimbal clip follows live TVC deflection ✓
(6° limit = real Merlin gimbal limit).

## Fixes

1. **Pressure-ratio plume model** (`universe-flame.js`, pure +
   exported): ISA ambient pressure, nozzle exit data (Merlin
   Ø0.92 m/p_e 61.7 kPa/ε16; MVac Ø2.7 m/p_e 3.1 kPa/ε165),
   Prandtl-Meyer angle, regime, shock-cell spacing
   (4.7 m anchor × √(p_e/p_a) × exit-dia ratio, bounded) and
   strength (fades at perfect expansion and in vacuum — MVac and
   entry/boostback plumes no longer carry sea-level diamonds),
   width from log₁₀(p_e/p_a) capped by the disclosed 1.5° owner
   bound, colour paling with vacuum factor. Shader gains three
   uniforms (`uShockStrength/uShockSpacingM/uVacuum`) on the
   existing volume program — **+0 programs, +0 loads, +0 textures,
   geometry/residency unchanged**. MVac 1.7× width hack retired;
   `app.js` passes `stage:'s2'` for the upper-stage profile.
2. **Nozzle anchors + ignition ring** 1.35 m → authored 0.95 m
   ring; validated markers now also re-seat the ring nodes.
3. **Physics booster length** 41 → 42.6 m (inertia, TVC lever,
   aero moment); published dimensions recorded on
   `VEHICLE.dimensions`; `merlinAt` exported for audit tests.
4. **Leg deployment** from predicted time-to-touchdown.

Test pins updated with reasons: flame-nozzles ring radius,
flame-volume shock-spacing shader match, falcon-flame diamond
spacing (grows to 12 km, none at 40 km). New
`tests/polish29-vehicle-plume.test.mjs` (7 tests) executes
production constants/builders vs published values and plume
angle/spacing/strength vs pressure cases; v60 legs test gains
time-to-touchdown cases.

## Cost / honest limits

- Residency/programs: +0/+0. Three uniforms on an existing
  program; no new geometry, textures or loads. Per-frame cost:
  one `plumeExpansionState` per profile (few transcendentals),
  same cadence as before.
- Authored booster is +14% too long and bells −34% diameter;
  asset-side fix or owner decision needed (see §1). Plume anchors
  align to the authored bells (0.95 m), not the real 1.2 m ring.
- Rendered plume half-angle ≤1.5° vs real tens of degrees in
  vacuum — owner straight-plume bound, disclosed above.
- Plume length remains reference-brief empirical (58 m full
  thrust sea level); luminous length in vacuum is not derived
  from first principles. Diamond spacing correlation is anchored
  at one measured point (4.7 m sea level).
- mdot −1.9% drift SL→vacuum from published Isp endpoints kept
  (proven settings); Dragon sep/nose-cone timers kept (no S2
  state); ignition stagger, vapour cone, venting, RCS puffs,
  sonic boom absent — none faked.
- Dragon thruster visuals untouched pending owner. Headless
  proof only; no device fps/survival claimed.
