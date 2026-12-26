import * as T from '../lib/three-r180/build/three.module.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import Cam from '../universe-launch-cam.js';
import '../universe-cabin-hero.js';
import '../universe-realism.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js'), css = read('style.css'), html = read('tools/shell.html');
const near = (a, e, tol, msg) => assert.ok(Math.abs(a - e) <= tol, `${msg || ''} ${a} !~= ${e} (tol ${tol})`);
const hFov = (v, a) => 2 * Math.atan(Math.tan(v * Math.PI / 360) * a) * 180 / Math.PI;

/* ---------- FOV truth ---------- */

test('polish39 FOV table: vertical fov per view, horizontal by aspect (production defaults)', () => {
  // Production vertical fovs: observatory fitFov tiers, surface 74,
  // launch orbit 60, cabin 70 / screens 55 / window 70 (direct
  // window pose 65), destination 60.
  assert.match(app, /function fitFov\(\)\{var a=innerWidth\/innerHeight;return a<0\.7\?80:a<1\.2\?66:55\}/);
  assert.match(app, /var worldCamera=_simF\?_simF\.createCamera\(THREE,74,innerWidth\/innerHeight,0\.3,12000\):new THREE\.PerspectiveCamera\(74,innerWidth\/innerHeight,0\.3,12000\)/); /* deep-local-155 one worldCamera, same 74/0.3/12000 */
  assert.match(app, /if\(!\(S\.flight\.physicalTransfer\|\|S\.flight\.simOrbit\)\)worldCamera\.fov=60;/); /* 157 plain destination default 60, chosen flight fov kept */
  for (const v of ['top', 'bottom', 'chase', 'orbit', 'booster', 'dragon']) assert.equal(Cam.DEFAULTS[v].fov, 60, v);
  assert.equal(Cam.DEFAULTS.cabin.fov, 70);
  assert.equal(Cam.DEFAULTS.screens.fov, 55);
  assert.equal(Cam.DEFAULTS['window-fwd'].fov, 70);
  // Phone portrait 390x844 (owner device class) and desktop 16:9.
  const phone = 390 / 844, desk = 16 / 9;
  near(hFov(74, phone), 38.4, 0.1, 'surface phone hFov');
  near(hFov(60, phone), 29.9, 0.1, 'destination/orbit phone hFov');
  near(hFov(80, phone), 42.4, 0.1, 'observatory phone hFov');
  near(hFov(74, desk), 106.5, 0.1, 'surface desktop hFov');
  near(hFov(60, desk), 91.5, 0.1, 'destination desktop hFov');
  near(hFov(55, desk), 85.6, 0.1, 'observatory desktop hFov');
  // Rectilinear corner stretch sec^2(half-diagonal): disclosed, no
  // fov change made (owner visual verdict).
  const stretch = (v, a) => { const t = Math.hypot(Math.tan(v * Math.PI / 360), Math.tan(v * Math.PI / 360) * a); return 1 + t * t; };
  near(stretch(74, desk), 3.36, 0.02, 'surface desktop corner stretch');
  near(stretch(60, phone), 1.40, 0.02, 'destination phone corner stretch');
});

test('polish39 angular truth: Moon/Sun/Earth-from-Moon at stated fov', () => {
  const R = globalThis.UniverseRealism;
  const moon = R.angularDiameterDeg(1737.4, 384400);
  const sun = R.angularDiameterDeg(695700, 149597870.7);
  const earth = R.angularDiameterDeg(6371, 384400);
  near(moon, 0.518, 0.002, 'Moon from Earth deg');
  near(sun, 0.533, 0.002, 'Sun from Earth deg');
  near(earth, 1.899, 0.002, 'Earth from Moon deg');
  // Fraction of frame height is tan(ang/2)/tan(fov/2) — the surface
  // sky places borrowed globes at SKY_MESH_D with scale
  // D*sin(ang/2)/(geoR*extF), so the rendered disc subtends exactly
  // ang; the destination scene scales radius and range by one unit.
  assert.match(app, /b\.mesh\.scale\.setScalar\(SKY_MESH_D\*Math\.sin\(ang\/2\)\/\(b\.geoR\*b\.extF\)\)/);
  assert.match(app, /one floating-origin metre frame/); assert.match(app, /r\.mesh\.position\.set\(pm\[0\],pm\[1\],pm\[2\]\)/); /* 155 absolute metres: radius/range identity unchanged */
  assert.match(app, /r\.mesh\.scale\.setScalar\(r\.ratio\*1000\)/); /* deep-local-63 Step B metre local, root unit/1000 */
  near(R.apparentPx(moon, 844, 74), 5.1, 0.15, 'Moon px on phone surface view');
  near(R.apparentPx(earth, 844, 74), 18.6, 0.4, 'Earth-from-Moon px on phone');
  near(R.apparentPx(moon, 844, 60), 6.6, 0.2, 'Moon px destination fov');
  // Destination construction identity: rendered radius / distance
  // = R/range exactly, for any range (floating-origin unit cancels).
  for (const rangeKm of [1837.4, 6771, 384400, 149597870.7]) {
    const unit = 100 / rangeKm, renderedR = 1737.4 * unit, dist = rangeKm * unit;
    near(2 * Math.asin(renderedR / dist) * 180 / Math.PI,
      R.angularDiameterDeg(1737.4, rangeKm), 1e-9, 'destination angular identity ' + rangeKm);
  }
});

test('polish39 near/far: destination near is 40% of clearance, 8x depth precision', () => {
  assert.match(app, /\(range-\(b\.equatorialRadiusKm\|\|b\.radiusKm\)\*1\.02\)\*400/); /* 155 metres: km clearance x1000 x0.4 */
  assert.doesNotMatch(app, /1\.02\)\*50\)/);
  // 24-bit depth resolution d^2/(near*2^24) at the target (100 units).
  const res = near_ => 100 * 100 / (near_ * 16777216);
  const unit = 100 / 384400;
  const oldNear = (6771 - 6371 * 1.02) * unit * 0.05;
  const newNear = (6771 - 6371 * 1.02) * unit * 0.4;
  near(res(oldNear) / res(newNear), 8, 1e-9, 'precision gain');
  // Near stays below the nearest possible surface (clearance to the
  // 1.02R atmosphere shell) with 2.5x margin.
  assert.ok(newNear < (6771 - 6371 * 1.02) * unit / 2, 'near below nearest surface');
  // No logarithmic depth by default (disclosed); partition passes
  // separate capsule/terrain depth instead.
  assert.match(app, /logarithmicDepthBuffer:new URLSearchParams\(location\.search\)\.get\('realearth'\)==='1'/);
  assert.match(app, /renderer\.clearDepth\(\);trace\.push\('clear-depth'\)/);
});

/* ---------- Eye-cycle state machine ---------- */

test('polish39 eye cycle: every launch view reachable, order stable, wraps', () => {
  Cam.reset();
  const seen = [];
  for (let i = 0; i < Cam.VIEWS.length; i++) seen.push(Cam.cycle());
  assert.deepEqual(seen, ['top', 'bottom', 'chase', 'orbit', 'booster', 'dragon', 'cutaway', 'dragon', 'cabin', 'screens', 'window-fwd', 'window-side']); /* 162 cutaway inspection returns to prior stop */ assert.equal(Cam.cycle(), 'ground');
  // Destination cycle reaches every preserved stop in launch
  // order (deep-local-114: top/bottom/chase/orbit/booster/dragon
  // distinct, then cabin stops).
  const dest = [];
  let cur = 'observer';
  for (let i = 0; i < Cam.DESTINATION_VIEWS.length; i++) { cur = Cam.destinationEyeNext(cur); dest.push(cur); }
  assert.deepEqual(dest, ['top', 'bottom', 'chase', 'orbit', 'booster', 'dragon', 'cutaway', 'cabin', 'screens', 'window-fwd', 'window-side', 'observer']); /* 162 */
  assert.match(app, /destinationEyeNext\(/);
  Cam.reset();
});

test('polish39 pitch limits: launch orbit +-83.1deg, cabin 68.8deg, destination full 360', () => {
  near(Cam.ORBIT_PITCH_LIMIT * 180 / Math.PI, 83.08, 0.01, 'orbit pitch deg');
  near(Cam.CABIN_PITCH_LIMIT * 180 / Math.PI, 68.75, 0.01, 'cabin pitch deg');
  Cam.reset(); Cam.set('chase');
  Cam.drag(0, 100000); near(Cam.debug().pitch, 1.45, 1e-9, 'orbit pitch high');
  Cam.drag(0, -100000); near(Cam.debug().pitch, -1.45, 1e-9, 'orbit pitch low');
  assert.match(app, /cabin pitch clamp, chase 360/);
  // Ground look pitch range (disclosed asymmetric): -71.6..+77.3.
  assert.match(app, /surfPitchT=surfPitch=Math\.max\(-1\.25,Math\.min\(1\.35,surfPitch-dy\*\.0075\)/);
  Cam.reset();
});

test('polish39 cabin head state survives cycling away and back', () => {
  Cam.reset(); Cam.set('window-fwd');
  Cam.drag(120, -80); Cam.zoomPinch(1.4);
  const before = Cam.debug();
  Cam.cycle(); Cam.cycle(); // window-side -> ground
  for (let i = 0; i < 20 && Cam.mode() !== 'window-fwd'; i++) Cam.cycle(); // back to window-fwd (162 cutaway return-to-prior)
  assert.equal(Cam.mode(), 'window-fwd');
  const after = Cam.debug();
  near(after.yaw, before.yaw, 1e-12, 'yaw preserved');
  near(after.pitch, before.pitch, 1e-12, 'pitch preserved');
  near(after.fov, before.fov, 1e-12, 'fov preserved');
  Cam.reset();
});

test('polish39 handoff mapping: chosen view persists, drag/distance carried', () => {
  // Cabin stops stay cabin stops with head state.
  for (const m of Cam.CABIN_VIEWS) {
    const hv = Cam.handoffView(m, { yaw: 0.4, pitch: -0.3, fov: Cam.DEFAULTS[m].fov * 0.8, dist: 0 });
    assert.equal(hv.kind, 'cabin', m); assert.equal(hv.cabinMode, m);
    assert.equal(hv.cabinView, true); assert.equal(hv.chase, true);
    near(hv.cabinOrbit.yaw, 0.4, 1e-12); near(hv.cabinOrbit.pitch, -0.3, 1e-12);
    near(hv.cabinOrbit.zoom, 0.8, 1e-12, m + ' zoom from fov ratio');
  }
  // External stops stay external chase; zoom matched on angular size.
  const dragon = Cam.handoffView('dragon', { yaw: 0.7, pitch: 0.18, dist: 24, fov: 60 });
  assert.equal(dragon.kind, 'dragon'); assert.equal(dragon.cabinView, false);
  near(dragon.cameraOrbit.zoom, 24 / 24, 1e-9, 'dragon zoom preserves chosen metres (deep-local-44, base 24 m (193))');
  const chase = Cam.handoffView('chase', { yaw: 3.5, pitch: 0.18, dist: 300, fov: 60 });
  near(chase.cameraOrbit.zoom, 300 / 24, 1e-9, 'chase zoom preserves metres');
  assert.ok(Math.abs(Cam.handoffView('chase', { dist: 1000, fov: 60 }).cameraOrbit.zoom-1000/24)<1e-9, 'deep-local-111 chosen distance preserved');
  // deep-local-47: ground stays the observer eye at the ship (chosen
  // view persists; no under-ship chase forced at handoff).
  const ground = Cam.handoffView('ground', {});
  assert.equal(ground.kind, 'observer'); assert.equal(ground.chase, false);
  // App wiring uses the mapping; engage-chase gated on chosen view.
  assert.match(app, /_lc\.handoffStops\(_lc\.mode\(\),_lc\.viewsSnapshot\(\)/); /* deep-local-114 all stops */
  assert.match(app, /S\.flight\.physicalTransfer&&S\.flight\.physicalTransfer\.capsuleChaseWanted&&!S\.flight\.physicalTransfer\.chase/); /* deep-local-65 */
  assert.doesNotMatch(app, /physicalTransfer\.capsuleChaseWanted=true;\s*\n\s*if\(typeof destinationReturnModel/);
});

test('polish39 phase-transition persistence matrix (wiring)', () => {
  // Ignition: no camera reset/set in startLaunch (follow-choice
  // correction is the disclosed exception, event-driven only).
  const start = app.slice(app.indexOf('function startLaunch()'), app.indexOf('function enterLaunchPad()'));
  assert.doesNotMatch(start, /LaunchCam\.reset\(|LaunchCam\.set\('ground'\)/);
  assert.match(app, /function lcEnsureFollowCamera\(st,atSeparation\)/);
  // Separation/SECO: no view set outside follow correction.
  assert.doesNotMatch(read('lunx-launch.js'), /UniverseLaunchCam\.(reset|set)\(/);
  // Destination change / return / deorbit: carried view applied.
  assert.match(app, /const _carriedView=/);
  assert.match(app, /if\(_carriedView&&!opts\.flightState\)/); /* carried unless launch handoff state supplied */
  assert.match(app, /S\.flight\.physicalTransfer\.cabinOrbit=_carriedView\.cabinOrbit/);
  // Return button: no forced chase.
  assert.doesNotMatch(app, /lcTrackS2=true;if\(window\.UniverseLaunchCam\)window\.UniverseLaunchCam\.set\('chase'\)/);
  assert.match(app, /deep-local-44 keep chosen view/); /* Return never forces a view change (owner chosen view stays) */
  // X exit: explicit exit resets to ground for next pad entry
  // (disclosed exception, not a phase change).
  const exit = app.slice(app.indexOf('function exitLaunch()'), app.indexOf('/* Flight in the surface scene'));
  assert.match(exit, /UniverseLaunchCam\.reset\(\)/);
  // Cabin bind reflects carried state, mode switch preserves head.
  assert.match(app, /selector\.value=_f0\?\.cabinMode\|\|'cabin'/);
  assert.doesNotMatch(app, /f\.cabinMode=mode;f\.cameraOrbit=/);
});

test('polish39 destination zoom: one direction rule, no dead travel, no zoom buttons', () => {
  // Observer fov = 60*zoom over exactly 18..90 (pinch out = zoom
  // decreases = fov narrows = zoom in, as every other view).
  near(Cam.observerFov(1), 60, 1e-12);
  near(Cam.observerFov(0.3), 18, 1e-12);
  near(Cam.observerFov(1.5), 90, 1e-12);
  assert.ok(Cam.observerFov(0.8) < Cam.observerFov(1), 'pinch out zooms in');
  assert.deepEqual(Cam.destinationZoomLimits('observer'), [0.3, 1.5]);
  assert.deepEqual(Cam.destinationZoomLimits('cabin'), [0.24, 1.82]);
  assert.deepEqual(Cam.destinationZoomLimits('chase'), [7/24,2000/24]); /* deep-local-114 dragon 7 m preserved */
  // Cabin zoom range reaches both fov clamps at any base 55..70.
  for (const base of [55, 65, 70]) {
    assert.ok(base * 0.24 <= 24, 'cabin min fov reachable ' + base);
    assert.ok(base * 1.82 >= 100, 'cabin max fov reachable ' + base);
  }
  assert.doesNotMatch(app, /60\/Math\.max\(\.35,Math\.min\(4,observerCam\.zoom\)\)/);
  assert.match(app, /UniverseLaunchCam\.observerFov\(_obsState\.zoom\)/);
  // No zoom buttons created anywhere; dead handlers deleted.
  assert.doesNotMatch(app, /createElement\('button'\);button\.type='button';button\.textContent=label/);
  assert.doesNotMatch(app, /lcZoomIn|lcZoomOut/);
  assert.doesNotMatch(html, /id="lcZoom/);
  // Sim observer drag is live (lookOrbit), per-kind states separate.
  assert.match(app, /return f\.lookOrbit\|\|\(f\.lookOrbit=\{yaw:0,pitch:0,zoom:1\}\)/);
  assert.match(app, /return f\.cabinOrbit\|\|\(f\.cabinOrbit=\{yaw:0,pitch:0,zoom:1\}\)/);
  assert.match(app, /craftView\?\.cabinOrbit\?\.zoom/);
});

test('polish39 drag direction: head views drag-down look-down, chase orbit rises', () => {
  assert.match(app, /const _ps=_kind==='chase'\?1:-1/); /* deep-local-114 kind once */
  // Launch cabin: drag down (dy>0) decreases pitch (look down);
  // launch orbit: drag down increases pitch (camera rises).
  Cam.reset(); Cam.set('cabin'); Cam.drag(0, 100);
  assert.ok(Cam.debug().pitch < 0, 'cabin drag down looks down');
  Cam.set('chase'); const p0 = Cam.debug().pitch; Cam.drag(0, 100);
  assert.ok(Cam.debug().pitch > p0, 'orbit drag down raises camera');
  // Yaw: drag right turns head right in cabin (yaw decreases,
  // rotateY negative turns view right) and swings orbit camera.
  Cam.set('cabin'); Cam.drag(100, 0);
  assert.ok(Cam.debug().yaw < 0, 'cabin drag right looks right');
  Cam.reset();
});

test('polish39 arrival framing + observatory controls cannot fight destination drag', () => {
  assert.match(app, /function enterOrbit\(id,orbitKm,phaseDeg\)\{\s*\n(?:.*\n)*?\s*observerCam=\{yaw:0,pitch:0,zoom:1\};/);
  assert.match(app, /if\(worldCameraKind\(\)\)controls\.enabled=false;/); /* 155 rename */
  assert.match(app, /if\(observerTransit\)\{observerTransit=null;clearTravelStep\(\);document\.getElementById\('travelOv'\)&&\(document\.getElementById\('travelOv'\)\.hidden=true\);controls\.enabled=!\(typeof isSimulationEntry==='function'&&isSimulationEntry\(\)\)/); /* split-DOM guard; observatory controls never re-enabled in Simulation */
});

/* ---------- Chase/orbit collision ---------- */

function makeL() {
  const falcon = new T.Group(); falcon.position.set(0, 0, 0);
  const s2 = new T.Group(); s2.position.set(0, 44.5, 0); falcon.add(s2);
  return { falcon, s1: falcon, s2, padPos: new T.Vector3(0, 0, 0) };
}

test('polish39 orbit camera never inside airframe at pitch limit + min distance', () => {
  for (const view of ['booster', 'dragon', 'chase']) {
    Cam.reset(); Cam.set(view);
    Cam.setDist(Cam.DIST_LIMITS[view][0]);
    Cam.drag(0, 100000); // pitch to +83.1deg
    const cam = new T.PerspectiveCamera(60, 390 / 844, 0.3, 12000);
    const st = { trackPos: new T.Vector3(0, 500, 0), t: 60, snap: { altitude: 500 } };
    assert.equal(Cam.apply(T, makeL(), cam, st), true, view);
    const target = new T.Vector3(...Cam.debug().lastTarget);
    const rel = cam.position.clone().sub(target);
    const radial = Math.hypot(rel.x, rel.z); // vehicle axis is +Y here
    assert.ok(radial >= 2.99, `${view} radial ${radial} must clear airframe`);
    Cam.reset();
  }
});

test('polish39 orbit camera never under terrain following a landing booster', () => {
  Cam.reset(); Cam.set('booster');
  Cam.drag(0, -100000); // pitch -83.1deg: camera far below target
  const cam = new T.PerspectiveCamera(60, 390 / 844, 0.3, 12000);
  // Upper-stack snapshot altitude is kilometres up while the booster
  // lands — the old clamp gate (altitude<200) left the camera buried.
  const st = { trackPos: new T.Vector3(0, 5000, 0), t: 400, snap: { altitude: 5000 } };
  assert.equal(Cam.apply(T, makeL(), cam, st), true);
  assert.ok(cam.position.y >= 2, 'camera above ground, got ' + cam.position.y);
  Cam.reset();
  // Destination chase terrain clearance wiring.
  assert.match(app, /Chase terrain clearance \(polish39\)/);
  assert.match(app, /if\(_camAltM<2\)worldCamera\.position\.addScaledVector\(_up,\(2-_camAltM\)\)/); /* 155 metres */
});

/* ---------- Cabin / windows / screens ---------- */

test('polish39 window eye inside pane, looking outward along pane normal', () => {
  const root = new T.Group(), cabin = new T.Group();
  cabin.name = 'Falcon9Crew_DragonCabin_Interior_V4'; root.add(cabin);
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide });
  const add = (name, geo, x, y, z) => { const m = new T.Mesh(geo, mat); m.name = name; m.position.set(x, y, z); cabin.add(m); return m; };
  const seats = new T.Group(); seats.name = 'Four_independent_seat_assemblies'; cabin.add(seats);
  const seat = new T.Mesh(new T.BoxGeometry(.6, .35, .4), mat); seat.position.set(0, -.4, -.8); seats.add(seat);
  for (let i = 1; i <= 3; i++) add('Display_0' + i + '_glass', new T.PlaneGeometry(.44, .3), .48 * (i - 2), .15, .65);
  add('Window_01_glass', new T.PlaneGeometry(.36, .4), -.6, .45, .95);
  const side = add('Window_02_glass', new T.PlaneGeometry(.36, .4), .9, .45, 0); side.rotation.y = Math.PI / 2;
  const H = globalThis.UniverseCabinHero, cam = new T.PerspectiveCamera(60, 390 / 844, .025, 100);
  for (const mode of ['screens', 'window-fwd', 'window-side']) {
    const pose = H.applyDirectCamera(T, root, cam, mode);
    assert.ok(pose, mode);
    const eye = new T.Vector3(...pose.localEye), tgt = new T.Vector3(...pose.localTarget);
    const normal = new T.Vector3(...pose.normal); // inward normal
    // Eye is on the cabin side of the pane, target outside it.
    assert.ok(tgt.clone().sub(eye).normalize().dot(normal) < -0.999, mode + ' looks outward');
    assert.ok(pose.baseFov >= 24 && pose.baseFov <= 100, mode + ' base fov ' + pose.baseFov);
  }
  // Screens are live telemetry, throttled 5 Hz, honest no-model footer.
  const hero = read('universe-cabin-hero.js');
  assert.match(hero, /now-bank\.last<200/);
  assert.match(hero, /LIFE SUPPORT \/ POWER: NO MODEL DATA/);
  assert.match(app, /destinationReturnModel\.updateCockpit\(UniverseCabinHero\.orbitalData/);
});

/* ---------- HUD / drag-through ---------- */

test('polish39 HUD: drag through gaps, counter/eye/bubble live after handoff, action once 2s', () => {
  assert.match(css, /#launchBtns\{pointer-events:none;/);
  assert.match(css, /#launchBtns>\*\{pointer-events:auto\}/);
  assert.match(css, /#launchHud\{pointer-events:none\}/);
  assert.doesNotMatch(css, /body\.mission-orbit #launchHud[^{]*\{display:none/);
  assert.doesNotMatch(css, /#lcCamEye\{display:none/);
  assert.match(app, /lcPhaseTimer=setTimeout\(function\(\)\{e\.textContent=''; e\.hidden=true; lcPhaseTimer=null;\},2000\)/);
  // Walkthrough Done dismisses for the whole flight (existing rule).
  assert.match(read('universe-walkthrough.js'), /Done — and/);
});

test('one continuous space at handoff: clock, state epoch, camera direction, capsule ready', () => {
  // Camera solver: applying destination yaw/pitch rotations to the
  // base offset lands the eye in the launch-frame direction.
  const base = [7.2, 2.8, -3.5];
  for (const dir of [[-40, 10, 25], [5, -30, -12], [0, 50, 1], [-8, 3, -60]]) {
    const o = Cam.orbitFromDirection(dir, base);
    const offset = new T.Vector3(...base), up = new T.Vector3(0, 1, 0);
    offset.applyAxisAngle(up, o.yaw);
    const right = new T.Vector3().crossVectors(offset, up).normalize();
    offset.applyAxisAngle(right, o.pitch);
    const want = new T.Vector3(...dir).normalize(), got = offset.clone().normalize();
    assert.ok(got.angleTo(want) < 1e-6, `eye direction continuous for ${dir}: ${got.angleTo(want)} rad`);
  }
  // Sim clock never pauses for residency staging (deep-local-25, one
  // space); mission step freezes during staging so no T+ jump; state
  // rebuilt at activate epoch; capsule ready before surface releases;
  // camera direction carried, not raw launch yaw/pitch.
  assert.match(app, /S\.clock\.simMs\+=\(poweredLaunch\?launchClockStep\(dt\):dt\*S\.clock\.speed\*S\.clock\.dirSign\)\*1000/);
  assert.match(app, /var launchStep=launchClockStep\(dt\),previousClock=st\.t; \/\* deep-local-154 staging is residency\/UI work only; flight time never freezes/); /* 154 supersedes staging freeze: one clock, no T+ jump */
  assert.match(app, /const liveState=lcSyncFlightState\(st,snap\);/); assert.match(app, /startPhysicalTransfer\(target,\{flightState:liveState,fromLaunch:true/); /* same live state crosses handoff, no rebuilt epoch */
  assert.match(app, /prepareCleanDragon\(\)\.catch/); /* capsule preload in activate stage, same flown capsule adopted */
  assert.match(app, /_lc\.orbitSolveInto\(_hv\.cameraOrbit,_desired\.toArray\(\),_base\.toArray\(\),_upR\.toArray\(\)/); /* deep-local-114 pole-safe handoff solver on the stop object */
});
