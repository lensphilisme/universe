# Polish40 — UI/touch/accessibility audit (LOCAL ONLY, headless proof)

Base: polish39 `678b1aa`, suite 1542/1542. No push/merge. No quality
cut. No device rendering/fps/survival claim — headless DOM/CSS
analysis at 375×812 (owner iPhone 12 mini class), 390×844, landscape
844×390 and desktop widths; geometry and contrast computed from the
production stylesheet values. The owner's phone retest is the visual
verdict. Owner decisions pending were not decided (Max-Q bucket,
Dragon thruster visuals, V60 proportions, gzip, dead-asset deletion,
entry-shell split, base FOV).

## Inventory

127 static interactive elements in `index.html` (83 buttons, 23
inputs, 19 selects, 2 links), plus JS-created controls: bubble rail
(3×48px), panel hide/show tabs (44/48px), legend toggle, search
options, side items, destination items, surface chips/places,
settings switches/presets, cockpit presets/toggles/sliders (44px in
`universe-cockpit.css`), walkthrough radios/nav/ⓘ, flight-recorder
pill + panel buttons, mission controls in the HUD. Modes/phases
walked: entry, gate, walkthrough steps 1–7 + info card, launch pad,
flight, cue, handoff/destination, surface, Observation (modes, search,
info/side sheets, telemetry, cockpit, time controls), destination
picker, orbit/descent panels, recorder.

Already sound before this pass (verified, kept): walkthrough radio
groups (filled dot + check + solid accent + bold, `aria-checked`,
roving tabindex, arrow keys), selected toggle solid fill + check,
HUD bubble 44px with synced `aria-expanded`/label, bottom-bar and
launch-HUD drag-through gaps, panels collapsing to bubble/tab,
safe-area insets on most docks, entry ring reduced-motion static,
cue lead time 3 s (`LEAD_S`) with visible detail text, viewport meta
without zoom lock, measured chrome heights (`--topH`/`--ctlH`)
feeding panel caps.

## Violations found (quantified) and fixes

### Touch targets
- Desktop floor was 40px; on touch several targets were still
  sub-44: walkthrough close 40×40, info close 36×36, teaching ⓘ
  26×26, launch icon row 40px wide (44 tall), search clear 40
  desktop, settings switch 48×28 desktop, cue/lab/telemetry-header
  40 desktop, recorder inner buttons 38 (global button rule),
  launch-lab range/file inputs unstyled, and lat/lon inputs
  (destination picker + surface places) completely unstyled browser
  defaults (~21px tall, 13px font — sub-target and iOS focus-zoom).
- Fix: 44px floor for every button/select/summary/number/datetime/
  search/text/file/range input at every pointer type (chrome heights
  are live-measured, so panels follow); lat/lon and lab inputs styled
  44px/16px; recorder buttons 44px; ⓘ keeps its 26px glyph with a
  44px hit area (inset −9px, step height unchanged); checkbox glyph
  stays 24px with its label as the 44px target; inline links get a
  44px hit area without growing the line. Launch row geometry:
  8 icons × 44 + 7 × 1px gap = 359px ≤ 367px container at 375px
  wide, so the exit icon is never clipped; below 367px (200% zoom)
  the row wraps to two rows and the sheet docks above both.
- Spacing: gaps are 1–8px but every target is now ≥44px, so pitch
  is ≥44px everywhere (launch row pitch exactly 44px).

### Overlap / z-order / click-blockers
- Cue banner docked top-right under the 44px HUD bubble (z31 vs 32):
  its dismiss button was partially covered at phone and desktop.
  Now docked below the bubble (top 64px + safe-area; desktop also
  stops short of the bubble column).
- Bubble rail (z60) printed over phone info/side sheets (z50/8);
  recorder pill (z320) printed over phone sheets, destination list
  and the launch-HUD text corner; FPS badge overlapped the legend
  toggle. Rail/recorder now yield while a phone sheet or the
  destination picker is open; HUD text pads clear of the recorder
  pill; FPS badge docks above the legend strip.
- Transparent follow/flight HUD boxes, hint, FPS badge, eclipse
  banner and collapsed legend swallowed scene drag. All are
  `pointer-events:none` now, controls inside stay live, open legend
  still scrolls (same rule the launch HUD/bottom bar already had).

### Selected / pressed / disabled, labels, live regions
- 18 section buttons had a solid-fill active state but no pressed
  semantics; quality presets, sound toggle and follow button the
  same; entry pills only gained `aria-pressed` after a pending tap.
  All now carry and sync `aria-pressed` (initial values in markup,
  both mode-sync paths in app.js). Destination selection gained a
  ✓ (not colour alone).
- Every static button now has an accessible name (the cue action
  button was empty until a cue fired); every input/select is
  labelled (`speedCustom`/`datePick` gained `aria-label`, time-jump
  buttons gained spoken labels, Fly names its body). Walkthrough ⓘ
  buttons were all "What does this do?" — now named per control,
  and the four button-hosted ⓘ no longer nest a button inside a
  button (wrapped, same styling).
- Search listbox options had `role=option` with no ids,
  `aria-selected` or `aria-activedescendant`; all wired, options out
  of tab order. Radio arrow keys dead-ended on disabled options and
  disabled state never re-synced from the native select; both fixed.
- Critical cues were visual-only: an sr-only `role=alert` span now
  announces each cue once (not per countdown tick). Flight phase,
  destination selection and atmosphere entry are live regions
  (atmosphere card was `aria-hidden`).

### Keyboard / focus
- Entry picker and launch gate are `aria-modal` but every chrome
  control behind them stayed tabbable; the gate was `role=status`
  containing buttons. Background is now `inert` while either modal
  is visible (flight recorder excepted — its pill sits above both
  by design), and the gate is a labelled modal dialog.
- Escape now closes the walkthrough info card, then the sheet, and
  the recorder panel (chrome layers, search, destination picker and
  panels already had Escape). Focus moves into the info card and
  destination picker and returns to the opener on close; dismissing
  the previous-session recorder banner returns focus to its pill.
  Error/load banners are real buttons (`role=button`, named).
- Focus ring was amber-only (≈1.6:1 over white) and removed on
  entry/gate buttons. Now amber outline + dark halo everywhere,
  restored on entry/gate; inset ring inside scrolling rows kept.

### Contrast (computed, WCAG luminance)
- Panels already pass AA composited over white Earth: muted text
  7.47:1, body text 14.05:1, accent 7.18:1 on the 0.9-alpha panel;
  selected pill 6.48:1; unselected radio 6.96:1; entry footer
  4.53:1 over black.
- Below AA and fixed: legend muted 4.15:1 → panel alpha 0.72→0.85;
  hint 4.41:1 → alpha 0.65→0.80; gate stage names 4.35:1 →
  #7c8da6 (6.13:1); atmosphere inactive layers 0.45 opacity →
  0.65 with lighter text.
- Transparent HUD/cue/follow/flight/transit/cockpit/travel text over
  pure white is 1.1–2.6:1 before its shadow — the owner rule keeps
  the HUD transparent, so the dark text halo was strengthened
  instead of adding a background. This is mitigation, not an AA
  claim over arbitrary bright scene content (see limits).

### Text, zoom, landscape, safe areas
- Entry picker, launch gate, walkthrough sheet and info card used
  `overflow:hidden`/unbounded height: at landscape 844×390 or 200%
  zoom their actions clipped off-screen (opened lab grids grew the
  sheet past the top of the phone). All now scroll internally with
  safe-area padding; the sheet model height (~396px: padding, head,
  title, tallest step grid, summary, nav) stays zero-scroll at
  375×640 and 375×812 for normal steps.
- Sheet/info docks gained safe-area left/right (landscape notch)
  and stopped double-counting the bottom inset; controls width and
  surface/launch HUD left docks account for side insets.
- Longest option text (52 chars, elliptical-capture) and longest
  spacecraft/destination names wrap or use the short radio labels;
  destination/side/search/radio text wraps anywhere instead of
  widening panels. Pinch zoom was and stays enabled.

### Motion
- Every CSS animation is a ≥1 s opacity pulse, slow spin or halo
  rotation — no strobe risk (>3 flashes/s) anywhere. OS
  reduced-motion stopped most pulses but not all transitions, and
  the in-app Settings "Reduce motion" toggle (which promises to
  stop pulsing indicators) stopped none of the CSS. Both paths now
  stop every CSS animation/transition (`body.reduce-motion` synced
  from the toggle and at boot); entry ring canvas was already
  static under reduced motion, fly-to already shortened.

## Tests

New `tests/polish40-ui-a11y.test.mjs` (20 tests): computed contrast
from production colours/alphas, 44px floor + former violations,
launch-row geometry at 375/390 + wrap rule, cue/sheet overlap
geometry from production offsets, click-blocker rules, full static
DOM inventory (names/labels), pressed-state initial values + sync
paths, modal inert, Escape/focus wiring, radio disabled/arrow
behaviour, search listbox semantics, cue announcement, reduced-
motion coverage parsed from every `animation:` declaration in the
stylesheet plus period ≥1 s, internal-scroll overlays, safe-area
formulas, zoom not disabled, longest-name wrapping, focus ring.
Two `ui-ux.test.mjs` expectations updated to the announced-cue
behaviour. Suite: **1562/1562** (`node --test tests/*.test.mjs`,
1542 base + 20 new). Cold-entry shell budget raised deliberately
4.44 → 4.46 MiB (+0.02 MiB, polish36/38/39 precedent) for the
audit fixes; entry-shell split remains an owner decision. (One
intermediate full run flaked `asset-retry` under parallel load —
passes isolated 3/3 and in the final full run; unrelated to UI.)

## Honest limits

- Headless layout ≠ device rendering: no claim about how any of
  this looks, feels or survives on the owner's iPhone 12 mini;
  his retest is the verdict, especially the 44px desktop floor
  (rows scroll/wrap where they grew), the 1px-gap launch row, and
  the ⓘ hit expansion overlapping a neighbouring radio corner strip.
- Transparent HUD text over a bright Earth/white sky cannot meet AA
  by construction without a background the owner has ruled out; the
  stronger halo is the mitigation, not a measured ratio.
- Fonts are px-sized: iOS Dynamic Type does not scale them. The
  supported path is pinch/browser zoom, which now scrolls/wraps
  instead of clipping; 200% zoom layout is computed, not rendered.
- Tab order follows DOM order (rail/tabs/sheet appended last);
  modal inert keeps entry/gate contained, but no roving focus
  management was added to non-modal panels. The 3D canvas itself
  has no text alternative beyond the HUD/panel live regions.
- Checkbox glyph (24px), range thumbs (28px cockpit) and disabled
  opacity (0.45) remain below 44px/AA as visuals; their labels,
  tracks and aria states carry the target and the meaning.
- Walkthrough zero-scroll holds for normal steps at phone sizes;
  opened lab grids and landscape/zoom scroll inside the sheet by
  design rather than clipping.
