import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');
const html = read('index.html');
const css = read('style.css');
const pickerCss = read('picker.css');
const shell = read('tools/shell.html');
const flame = read('universe-flame.js');
const terrain = read('universe-terrain.js');

/* Major update (2026-12-10): entry picker, no auto-land ever, no glowy
   atmosphere in observation, no fake terrain/fallbacks, no 3D satellites. */

/* --- Entry picker --- */

test('entry picker: asked on entry, both choices present, visible by default', () => {
  assert.match(html, /id="entryPicker"/, 'picker overlay exists');
  assert.match(html, /id="entryPickObservation"/, 'Observation choice exists');
  assert.match(html, /id="entryPickSimulation"/, 'Simulation choice exists');
  // Visible by default: no hidden attribute and no storage read — the
  // picker is asked on EVERY entry, remembered nowhere.
  const pickerTag = html.match(/<div id="entryPicker"[^>]*>/)[0];
  assert.doesNotMatch(pickerTag, /hidden/, 'picker is not hidden in the markup');
  assert.doesNotMatch(app, /localStorage.*[Ee]ntry|sessionStorage.*[Ee]ntry/, 'choice is not remembered');
  assert.match(pickerCss, /#entryPicker\{position:fixed/, 'picker covers the screen');
});

test('entry picker: Simulation starts at Earth next to the Falcon, Observation stays put', () => {
  assert.match(app, /UniverseEntry\.choose=choose/, 'choice handler is exposed for drives');
  // Combined entry (2026-12-10): the simulation branch defers setMode('launch')
  // behind the launch-progress panel paint (double rAF), so the call is not
  // on the same line as lcAutoLaunch=false — but the branch still sets
  // lcAutoLaunch=false and calls setMode('launch'), with no auto-ignition.
  assert.match(app, /if\(kind==='simulation'\)\{[\s\S]*?lcAutoLaunch=false;[\s\S]*?setMode\('launch'\)/, 'Simulation chooses launch mode with no auto-ignition');
  assert.match(app, /function enterLaunchPad\(\)/, 'launch mode enters the pad');
  assert.match(app, /lcPending=true/, 'launch mode goes through the pad entry');
  // Observation: the choose() body only hides the picker and (for
  // simulation) changes mode — nothing else happens on 'observation'.
  const chooseBody = app.match(/function choose\(kind,qa\)\{([\s\S]*?)\n \}/)[1]; /* deep-local-89 choose(kind,qa) */;
  assert.doesNotMatch(chooseBody, /setMode\('solar'\)|setMode\("solar"\)/, 'Observation does not re-enter a mode');
  assert.doesNotMatch(chooseBody, /entryPicker/, 'picker is index-only');
});

test('one-space mode switch: follow/camera/info survive solar-family section changes only', () => {
  // Continuity capture happens before the mode assignment, from the
  // live selection/follow/info state.
  assert.match(app, /var _prevMode=S\.view\.mode,_prevSolar=inSolarMode\(\),_sel=selected,_fol=following,_infoOpen=infoPanel\?\.classList\.contains\('show'\)/); /* split DOM: infoPanel absent in Simulation */
  // Follow is preserved only inside the solar family and never into
  // or out of Launch/Flight, which take the camera over.
  assert.match(app, /_keepFollow=!!\(_fol&&_dom==='solar'&&_prevSolar&&inSolar&&m!=='launch'&&m!=='flight'&&_prevMode!=='launch'&&_prevMode!=='flight'\)/);
  assert.match(app, /if\(_keepFollow\)\{following=_fol;syncFollowHud\(\)\}else resetView\(\)/);
  // The info card reopens only if it was open and the selection
  // belongs to the new section (or is catalogue-only), never into
  // the simulation.
  assert.match(app, /_keepInfo=!!\(_infoOpen&&_sel&&m!=='launch'/);
  assert.match(app, /if\(_keepInfo\)showInfo\(_sel\)/);
});

test('simulation start: the Falcon stands on the ground at LC-39A', () => {
  assert.match(app, /function beginLaunchAtPad\(\)/, 'pad start exists');
  assert.match(app, /beginLaunchAtPad\(\)/, 'pad start is called from the launch entry');
  assert.match(app, /lcAutoLaunch=false/, 'auto-launch is off unless the user pressed IGNITION');
});

/* --- No auto-land, ever --- */

test('zoom-in never auto-dives or auto-lands', () => {
  assert.doesNotMatch(app, /function checkAtmosphereDive/, 'dive function is gone');
  assert.doesNotMatch(app, /checkAtmosphereDive\(\)/, 'dive is never called');
  assert.doesNotMatch(app, /unfollowedMinDistance/, 'lowered dive floor is gone');
  assert.doesNotMatch(app, /diveLockUntil|lastDiveExit/, 'dive lock is gone');
  assert.match(app, /else controls\.minDistance=2\.5;/, 'plain zoom floor is restored');
  // The explicit path is untouched: Land button / Surface list, gated
  // by real terrain.
  assert.match(app, /function enterAtmosphere\(name,opts\)/, 'explicit landing entry still exists');
  assert.match(app, /\(document\.getElementById\('landBtn'\)\|\|\{\}\)\.onclick=function\(\)\{if\(!selected\)return;if\(isObservation\(\)&&observationLand/, 'Land button still lands (Observation: exact-position descent)');
  assert.match(app, /function canLandOn/, 'real-terrain gate still exists');
});

/* --- Atmosphere glow: gone in observation, kept thin in simulation --- */

test('no atmosphere glow in observation mode', () => {
  assert.match(app, /ch\.visible=sim;/, 'shells are hidden unless the simulation is active');
  assert.match(app, /ch\.scale\.setScalar\(1\.04\/1\.28\)/, 'simulation keeps only the thin limb');
  assert.doesNotMatch(app, /addAtmoShell\(m,rVis/, 'exoplanet gas-giant rim is deleted');
  // The shells still exist as meshes (the sim needs them) — they are
  // hidden in the observatory, not deleted.
  assert.match(app, /function addAtmoShell\(parentMesh,r,hex,alpha\)/, 'shell builder still exists for the sim');
  assert.match(app, /if\(atmoHex&&el\.atmo&&el\.atmo\.indexOf\('None'\)!==0\)addAtmoShell/, 'planets still get shells for the sim');
});

test('burning-fire reentry atmosphere effect on observation is gone', () => {
  assert.doesNotMatch(html, /transitHeat/, 'no heat overlay element');
  assert.doesNotMatch(css, /transitHeat/, 'no heat overlay CSS');
  assert.doesNotMatch(app, /transitHeat/, 'no heat overlay reference in app');
  assert.equal(existsSync(new URL('../universe-transit.js', import.meta.url)), false,
    'deep-local-98: transit module deleted, no heat driver anywhere');
  assert.doesNotMatch(app, /transitMetrics|UniverseTransit/, 'no transit readout/driver in app');
  assert.match(app, /function showAtmoEntry\(cfg,done\)\{\/\* Atmosphere-entry animation removed everywhere \(owner\): land\/teleport directly, no transit scene\. \*\/done\(\);\}/,
    'entry is a direct teleport, no animation');
  assert.match(app, /function startObserverTransit\(from,to,opts\)/, 'live Observation fly preserved');
  assert.match(app, /function observationTeleport\(to,opts\)/, 'live Observation teleport preserved');
});

/* --- No fake terrain / textures / fallbacks --- */

test('no fake terrain or painted textures anywhere', () => {
  assert.doesNotMatch(app, /function procedural\(/, 'procedural texture painter is deleted');
  assert.doesNotMatch(app, /moonTex\(/, 'moon painter is deleted');
  assert.doesNotMatch(app, /function fbm\(/, 'procedural height function is deleted');
  assert.doesNotMatch(app, /fbm\(/, 'no fbm call remains');
  assert.doesNotMatch(terrain, /heightFn/, 'no height function in the terrain module');
  assert.match(terrain, /async function apply\(T,cfg,group\)\{/, 'apply takes no height function');
  assert.match(terrain, /if\(cfg\.kind==='deck'\)return false;/, 'deck worlds return false');
  assert.match(terrain, /return true;/, 'apply returns true on a real DEM');
  assert.doesNotMatch(app, /function starPoints/, 'procedural starfield is deleted');
  assert.doesNotMatch(app, /var milkyBand|milkyBand\.visible|milkyBand\.rotation/, 'procedural Milky Way band is deleted (its diag field stays as null)');
  // Earth clouds: no painted fallback.
  assert.doesNotMatch(app, /cloudMat\.alphaMap=canvasTex/, 'painted cloud fallback is deleted');
  assert.match(app, /Real Earth clouds unavailable — clouds hidden/, 'cloud failure hides the layer honestly');
});

test('surface entry is refused without a real DEM', () => {
  assert.match(app, /Promise\.resolve\(\)\.then\(function\(\)\{return UniverseTerrain\.load\(cfg\.id\)\}\)\.then\(function\(dem\)\{/ /* deep-local-69 sync-throw safe */, 'entry preloads the DEM');
  assert.match(app, /surface unavailable — real terrain failed to load/, 'DEM failure is reported honestly');
  assert.match(app, /function beginAtmosphereEntry\(cfg,opts\)/, 'entry proceeds only after the DEM lands');
  assert.match(app, /_tgrp\.userData\.terrainPending=true;Promise\.resolve\(\)\.then\(function\(\)\{return UniverseTerrain\.apply\(THREE,cfg,_tgrp\)\}\)\.then\(function\(ok\)\{_tgrp\.userData\.terrainPending=false;/, 'apply result is checked and terrain-pending guards surfCache eviction');
  assert.match(app, /if\(ok===false\)\{_fail\(\);return;\}/, 'a failed apply leaves the surface');
});

/* --- No fake fallbacks in the flame --- */

test('no fake plume substitutes: GLB fail hides the plume, video is the only texture', () => {
  assert.match(flame, /glbFailed\s*=\s*true/, 'GLB failure is recorded');
  assert.match(flame, /plume\.visible\s*=\s*false/, 'a failed GLB hides the plume');
  assert.match(flame, /returned as data only; it is never\n \* applied as the plume surface/, 'the GLB texture is extracted as data only, never applied');
  assert.doesNotMatch(flame, /setPlumeVideoTexture\(plume, geos\.texture/, 'no GLB-texture surface call');
  assert.match(flame, /shader surface only \(no substitute texture\)/, 'video failure falls back to the shader alone');
  assert.match(flame, /no plume shown \(no substitute geometry\)/, 'GLB failure is logged honestly');
  assert.doesNotMatch(app, /new THREE\.Sprite\(new THREE\.SpriteMaterial\(\{map:dotTex,color:0xffb347/, 'no sprite plume fallback in app');
  assert.match(app, /UniverseFlame unavailable — no plume shown \(no substitute\)/, 'missing flame module hides the plume honestly');
});

/* --- No satellites / ISS as 3D objects; position data stays --- */

test('no satellite or ISS 3D objects are built', () => {
  // The data list is intact (16 entries) — only the 3D build is gone.
  assert.match(app, /var CRAFT=\[/, 'CRAFT data list still exists');
  assert.match(app, /id:'iss',name:'International Space Station'/, 'ISS position data still exists');
  assert.match(app, /function craftData\(id\)/, 'data lookup exists');
  assert.match(app, /if\(cr\.kind!=='mars'\|\|isSimulationEntry\(\)\)return;/, 'only rovers get a model');
  assert.doesNotMatch(app, /function craftOrbitR/, 'orbiter radius helper is deleted');
  assert.doesNotMatch(app, /flyBtn2\('iss'/, 'ISS rendezvous button is gone');
  assert.doesNotMatch(app, /iss:\{label:'the ISS'/, 'ISS flight target is gone');
  assert.doesNotMatch(app, /craftRecs\.iss/, 'no ISS 3D record is read');
  assert.doesNotMatch(app, /craftRecs\.voyager/, 'no Voyager 3D record is read');
  // Rovers kept: ground props on Mars, not satellites.
  assert.match(app, /id==='perseverance'\|\|id==='curiosity'/, 'rover models still built');
  assert.match(app, /perseverance:'Model: the rover itself/, 'rover model notes kept');
  assert.doesNotMatch(app, /iss:'Model:/, 'ISS model note is gone');
});

test('spacecraft position data is kept for a future new 3D satellite', () => {
  assert.ok(existsSync(new URL('../assets/data/stations.tle', import.meta.url)), 'bundled real TLE seed still exists');
  assert.match(app, /function parseTLEs/, 'TLE parsing stays');
  assert.match(app, /function loadTLEs/, 'TLE loading stays');
  assert.match(app, /function sgpOffset/, 'SGP4 propagation stays');
  assert.match(app, /CATALOG\[cr\.name\.toLowerCase\(\)\]=craftDataUd\(cr\)/, 'data-only craft get a catalogue panel');
  assert.match(app, /Spacecraft — position data/, 'Explorer is data-only');
  // Telemetry still reads the ISS from SGP4 data, not a 3D object.
  assert.match(app, /setTel\('telISS',SGP\.issAlt/, 'ISS telemetry still computed from SGP4');
});

/* --- What stays intact --- */

test('kept intact: HUD bubble, real terrain, real textures, LUNX livery', () => {
  assert.match(app, /function craftData/, 'craft data lookup (used by telemetry and Mission Control)');
  assert.match(app, /REAL_TERRAIN/, 'real-terrain set still exists');
  assert.match(app, /function surfHeight/, 'DEM walking height still exists');
  assert.match(app, /LUNX|lunx/i, 'LUNX livery references still present');
  assert.ok(existsSync(new URL('../assets/terrain/mars.json', import.meta.url)), 'real Mars DEM still exists');
  assert.ok(existsSync(new URL('../assets/terrain/earth.json', import.meta.url)), 'real Earth DEM still exists');
});

test('iOS startup guard: picker gates rendering and heavy observatory imagery', () => {
  assert.match(app, /if\(!window\.UniverseEntry\?\.chosen\)\{ \/\* Stage E no picker render guard \*\//, 'no render before locked world chosen');
  assert.match(app, /queuePlanetTexture\('assets\/tex\/sky\/nasa-milkyway-2020\.jpg'/, 'NASA sky waits for entry');
  assert.match(app, /capStartupTexture\(t,2048\)/, 'phone sky uses a same-image 2048 tier');
  assert.match(app, /queuePlanetTexture\(dm\.img/, 'deep-sky photos wait for entry');
  assert.match(app, /capStartupTexture\(t,1024\)/, 'phone deep-sky photos are capped');
  assert.match(app, /acquireSharedTexture\(TEX_CLOUDS,'globe:earth-clouds'\)/, 'clouds use the gated queue (polish32: shared acquire decodes through it)');
  assert.match(app, /defer193\('night',function\(\)\{acquireSharedTexture\(TEX_NIGHT/, 'night map deferred in Simulation + shared gated acquire (193/168)');
  assert.match(app, /queuePlanetTexture\(TEX_RING/, 'ring map uses the gated queue');
  assert.doesNotMatch(app, /\nglobeDemBoot\(\);\n/, 'globe DEMs do not boot before entry');
  assert.match(app, /function maybeStartGlobeDem\(\)/, 'globe DEM boot is entry-gated');
  assert.doesNotMatch(pickerCss, /#entryPicker\{[^}]*backdrop-filter/, 'picker does not blur a live canvas');
});

test('camera-movement hitch guard: texture uploads are byte-budgeted per frame', () => {
  assert.match(app, /var pendingTextureUploads=\[\]/, 'decoded textures queue for assignment');
  assert.match(app, /function pumpTextureUploads\(\)/, 'upload pump exists');
  assert.match(app, /constrained\)\?16:32\)\*1048576/, 'per-frame upload budget is bounded');
  assert.match(app, /pumpTextureUploads\(\);\n displayGovernor/, 'pump runs once per frame in animate');
  assert.match(app, /__fadeMats/, 'layer fade materials are cached, not traversed per frame');
});

/* --- Mode separation (owner 2026-12-14) --- */

test('mode separation: entry choice is a chrome boundary both ways', () => {
  assert.match(app, /document\.body\.classList\.add\('entry-'\+kind\)/, 'entry body class set on choose');
  assert.match(css, /body\.entry-simulation \.top,body\.entry-simulation \.topstack/, 'Simulation hides observatory chrome');
  assert.match(css, /body\.entry-simulation \.controls\{display:none!important\}/, 'Simulation clock only via HUD bubble');
  assert.match(css, /body\.entry-simulation \.controls \.row\.jumps\{display:none!important\}/, 'no date jumps in Simulation');
  assert.match(css, /body\.entry-observation #launchHud/, 'Observation hides launch HUD');
  assert.match(css, /body\.entry-observation #physicalViewCtl\{display:none!important\}/, 'Observation hides physical panel');
  // setMode guards
  assert.match(app, /if\(_entry==='simulation'&&m!=='launch'\)return;/, 'Simulation refuses observatory sections');
  assert.match(app, /if\(_entry==='observation'&&\(m==='launch'\|\|m==='flight'\)\)return;/, 'Observation refuses launch/flight');
  // Panel cleanup on section switch
  assert.match(app, /_entry==='observation'&&\(S\.flight\.simOrbit\|\|S\.flight\.physicalTransfer\|\|observerTransit\)/, 'orbit/voyage panel cleaned on switch');
  // Launch exit in Simulation returns to pad, never solar
  assert.match(app, /lcBind\('lcExit','onclick',function\(\)\{exitLaunch\(\); if\(isSimulationEntry\(\)\)/, 'lcExit branches on entry');
  assert.doesNotMatch(app, /lcExit'\)\.onclick=function\(\)\{exitLaunch\(\); if\(surfaceActive\)exitSurface\(\); setMode\('solar'\)/, 'old lcExit-to-solar is gone');
});

test('mode separation: Observation teleports or flies, no fuel, no preview descent', () => {
  assert.match(shell, /id="destTeleportMode"/, 'Teleport choice in picker');
  assert.match(shell, /id="destFlyMode"/, 'Fly choice in picker');
  assert.match(app, /destState\.travel==='teleport'\)observationTeleport/, 'picker routes teleport');
  assert.match(app, /else startObserverTransit\(destState\.from,destState\.to,_o\)/, 'picker routes fly to predictive voyage');
  assert.match(app, /function observationTeleport\(to,opts\)/, 'teleport entry exists');
  assert.match(app, /function observationTeleportSurface\(id,site\)/, 'teleport-to-surface exists');
  assert.doesNotMatch(app, /previewFlight/, 'preview flight state deleted');
  assert.doesNotMatch(app, /startPreviewDescent|startPreviewAscent/, 'preview descent/ascent deleted');
  // Transit arrival land teleports onto real terrain
  assert.match(app, /observationTeleportSurface\(to,site\);return;/, 'voyage arrival land teleports');
  // Observation orbit creates no descent/propulsion fields
  assert.match(app, /const _obsOrbit=isObservation\(\);/, 'orbit branches on entry');
  assert.match(app, /Observation orbit is a view state/, 'observation orbit creates no sim fields');
});

test('mode separation: Simulation purity and per-entry clock', () => {
  // No cinematic fallback in Simulation entry
  assert.match(app, /if\(isSimulationEntry\(\)\)\{\s*\/\* Simulation purity/, 'destGo purity branch');
  assert.match(app, /No powered maneuver available from the current state/, 'honest no-fuel panel');
  // Physical transfer cannot be created in Observation
  assert.match(app, /function startPhysicalTransfer\(to,opts=\{\}\)\{[\s\S]{0,200}if\(isObservation\(\)\)return false;/, 'transfer gated to Simulation');
  // Per-entry clock rates
  assert.match(app, /if\(e==='observation'\)return 'overview';if\(e==='simulation'\)return 'mission';/, 'clock profile by entry');
  assert.match(app, /clockSpeeds\[clockProfile\]=v;/, 'manual rate belongs to its entry only');
  assert.doesNotMatch(app, /clockSpeeds\.overview=v;clockSpeeds\.mission=v;/, 'manual rate no longer sets both profiles');
});

test('capsule separation continues in Simulation: parking/departure, never observatory', () => {
  const cont = app.match(/function lcContinueDragon\(st\)\{([\s\S]*?)\n\}/)[1];
  // SECO continuity: handoff must never call exitLaunch (that killed
  // the mission at orbit insertion, owner log 2026-12-14 18:53Z).
  assert.doesNotMatch(cont, /exitLaunch\(\)/, 'handoff never exits the launch');
  assert.match(cont, /st\.handedOff=true/, 'handoff marked on launch state');
  assert.match(cont, /mission-orbit/, 'orbit chrome class set, launching retained');
  assert.match(cont, /parking:target==='earth'/, 'parking orbit retained when departure unaffordable');
  assert.match(cont, /departureWarning='Requested '/, 'shortfall warning recorded for the panel');
  assert.doesNotMatch(cont, /setMode\('solar'\)/, 'never hands to observatory');
  assert.match(cont, /physicalViewCtl'\)&&\(document\.getElementById\('physicalViewCtl'\)\.hidden=true\)|physicalViewCtl'\)\.hidden=true/, 'observatory panel removed from Simulation after separation (owner 2026-12-15)');
  // Auto-continue on mission done (dragon-coast) is wired
  assert.match(app, /lcSeparationHandoffReady\(st,snap\)/, 'auto handoff after capsule separation via single predicate (deep-local-89)');
});

test('simulation chrome purity: observatory panel removed from Simulation entirely', () => {
  // Owner 2026-12-15 revised: panel is not part of Simulation, remove
  // it there (Observation only) — never, HUD bubble open or closed.
  assert.match(css, /body\.entry-simulation #physicalViewCtl,body\.entry-simulation #travelTxt,body\.entry-simulation #orbitCtl,body\.entry-simulation #travelCancel,body\.entry-simulation #physicalShow,body\.entry-simulation #orbitShow,body\.entry-simulation #physicalCameraZoom\{display:none!important\}/, 'panel/status/orbit/cancel/tabs/zoom never in Simulation');
  assert.doesNotMatch(css, /entry-simulation\.launch-hud-open #physicalViewCtl/, 'bubble does not resurrect panel');
  assert.doesNotMatch(app, /physicalViewCtl'\)\.hidden=false/, 'no code path unhides panel');
  // Mission controls survive in HUD, not panel: Change destination
  // (Moon round-trip return) + Declare maneuver fuel (kept in-orbit
  // declaration) append to #lcMissionCtl inside #launchHud.
  assert.match(app, /getElementById\('lcMissionCtl'\)/, 'controls target HUD container');
  assert.match(app, /retarget\.setAttribute\('aria-label','Change destination'\)/, 'retarget icon retained in icon row');
  assert.doesNotMatch(app, /retarget\.textContent='Change destination'/, 'no bottom text pill');
  assert.match(app, /title\.textContent='Declare maneuver fuel \(kg\)'/, 'fuel declaration retained in HUD');
  assert.ok(shell.indexOf('id="lcMissionCtl"')>shell.indexOf('id="launchHud"')&&shell.indexOf('id="lcMissionCtl"')<shell.indexOf('id="launchMsg"'),'mission controls inside launch HUD');
  assert.match(css, /body\.wt-open #launchHud/, 'walkthrough sheet yields HUD while open');
});
