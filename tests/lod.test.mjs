import test from 'node:test';
import assert from 'node:assert/strict';
import '../universe-lod.js';
const L = globalThis.UniverseLOD;

test('band boundaries are exact in units of R', () => {
  assert.equal(L.bandFor(51, 1), 0);
  assert.equal(L.bandFor(50, 1), 1);   // d = 50R -> LOD 1
  assert.equal(L.bandFor(50.0001, 1), 0);
  assert.equal(L.bandFor(11, 1), 1);
  assert.equal(L.bandFor(10, 1), 2);   // d = 10R -> LOD 2
  assert.equal(L.bandFor(2.5, 1), 2);
  assert.equal(L.bandFor(2, 1), 3);    // d = 2R -> LOD 3
  assert.equal(L.bandFor(0.5, 1), 3);
  assert.equal(L.bandFor(100, 2), 1);  // 100 = 50R exactly for R=2 -> band 1
  assert.equal(L.bandFor(101, 2), 0);  // 50.5R -> band 0
  assert.equal(L.bandFor(100, 2.1), 1);
});

test('hero objects always render at max detail', () => {
  assert.equal(L.bandFor(1e9, 1, { hero: true }), 3);
  assert.equal(L.bandFor(1e9, 1, {}), 0);
  assert.ok(L.isHero('falcon-booster'));
  assert.ok(L.isHero('Dragon'));
  assert.ok(L.isHero('FALCON-STAGE2'));
  assert.ok(!L.isHero('voyager1'));
  assert.ok(!L.isHero('earth'));
});

test('texture and DEM tiers per band', () => {
  assert.equal(L.textureTier(0), 'low');
  assert.equal(L.textureTier(1), 'low'); // only 2K/8K maps exist; LOD 1 medium is the DEM mesh
  assert.equal(L.textureTier(2), 'high');
  assert.equal(L.textureTier(3), 'high');
  assert.equal(L.demTier(0), 'none');
  assert.equal(L.demTier(1), 'coarse');
  assert.equal(L.demTier(2), 'streaming');
  assert.equal(L.demTier(3), 'full');
});

test('band thresholds are the published contract values', () => {
  assert.equal(L.BAND_0_MAX_R, 50);
  assert.equal(L.BAND_1_MAX_R, 10);
  assert.equal(L.BAND_2_MAX_R, 2);
});

// ---- controller with mock textures (no THREE, no DOM) ----
function mockTex(url) { return { url, disposed: false, dispose() { this.disposed = true; } }; }
function makeController() {
  const loaded = [];
  const ctl = L.createController({
    loadTexture(url, onLoad) { const t = mockTex(url); loaded.push(t); onLoad(t); },
    fetchJson(url, onOk) { onOk({ earth: { file: 'earth.jpg', width: 8192 }, uranus: { file: 'uranus.jpg', width: 2048 } }); },
    now: () => 0
  });
  return { ctl, loaded };
}
function body(over) {
  return Object.assign({
    id: 'earth', name: 'Earth', kind: 'planet', radius: 1.55,
    material: { map: null, needsUpdate: false },
    position: { x: 20, y: 0, z: 0 },
    lowUrl: 'assets/tex/earth_daymap_2k.jpg'
  }, over || {});
}

test('controller: far body stays low, near body upgrades to high, release on retreat', () => {
  const { ctl, loaded } = makeController();
  const b = body();
  const cam = { x: 0, y: 0, z: 0 };
  ctl.update([b], cam, 0); // d=20, R=1.55 -> 12.9R -> band 1 -> low
  let st = ctl.state();
  assert.equal(st.bodies.earth.band, 1);
  assert.equal(st.bodies.earth.tier, 'low');
  assert.equal(st.hiHeldCount, 0);
  // Approach to 3 units: d/R = 1.9 -> band 3. Hysteresis: needs 600 ms stable.
  b.position = { x: 3, y: 0, z: 0 };
  ctl.update([b], cam, 100);
  assert.equal(ctl.state().bodies.earth.band, 1); // not yet: hysteresis
  ctl.update([b], cam, 800);
  st = ctl.state();
  assert.equal(st.bodies.earth.band, 3);
  assert.equal(st.bodies.earth.tier, 'high');
  assert.equal(st.hiHeldCount, 1);
  assert.ok(b.material.map && b.material.map.url.indexOf('earth.jpg') >= 0);
  const hi = b.material.map;
  // Retreat to 100 units: band 0 after hysteresis; high released.
  b.position = { x: 100, y: 0, z: 0 };
  ctl.update([b], cam, 900);
  assert.equal(ctl.state().bodies.earth.band, 3);
  ctl.update([b], cam, 1600);
  st = ctl.state();
  assert.equal(st.bodies.earth.band, 0);
  assert.equal(st.hiHeldCount, 0);
  assert.ok(hi.disposed, 'high-res texture disposed on release');
  assert.ok(b.material.map && b.material.map.url.indexOf('2k') >= 0, 'low map restored');
  assert.ok(loaded.length >= 2);
});

test('controller: hero body is always band 3', () => {
  const { ctl } = makeController();
  const b = body({ id: 'falcon-booster', radius: 1, position: { x: 100000, y: 0, z: 0 }, hero: true });
  ctl.update([b], { x: 0, y: 0, z: 0 }, 0);
  assert.equal(ctl.state().bodies['falcon-booster'].band, 3);
});

test('controller: no upgrade when the hires map is no better than low', () => {
  const { ctl } = makeController();
  const b = body({ id: 'uranus', radius: 2.35, position: { x: 3, y: 0, z: 0 } });
  ctl.update([b], { x: 0, y: 0, z: 0 }, 0);
  const st = ctl.state();
  assert.equal(st.bodies.uranus.band, 3);
  assert.equal(st.bodies.uranus.tier, 'low'); // hires is 2048 wide = same as low
  assert.equal(st.hiHeldCount, 0);
});

test('controller: distance override (surfaced body) forces band 3', () => {
  const { ctl } = makeController();
  const b = body();
  ctl.update([b], { x: 0, y: 0, z: 0 }, 0, () => b.radius * 1.001);
  assert.equal(ctl.state().bodies.earth.band, 3);
});

/* fix2 (2026-12-08): a failed or discarded hi upgrade must be retried
   while the band still wants high detail — on a surfaced world the band
   is pinned at 3, so without a steady-state retry the globe strands at
   low tier forever (live: band 3, tier low, hiHeld false for 90 s). */
test('controller: failed hi load retries while the band stays constant', () => {
  let attempts = 0;
  const ctl = L.createController({
    loadTexture(url, onLoad, onError) {
      attempts++;
      if (attempts === 1) { onError(new Error('transient blip')); return; }
      onLoad(mockTex(url));
    },
    fetchJson(url, onOk) { onOk({ earth: { file: 'earth.jpg', width: 8192 } }); },
    now: () => 0
  });
  const b = body({ position: { x: 1, y: 0, z: 0 } }); // d/R < 2 -> band 3
  const cam = { x: 0, y: 0, z: 0 };
  ctl.update([b], cam, 0);
  assert.equal(ctl.state().bodies.earth.band, 3);
  assert.equal(ctl.state().bodies.earth.tier, 'low');
  assert.equal(ctl.state().hiHeldCount, 0);
  assert.equal(attempts, 1);
  // Band never changes; before the retry cadence nothing re-attempts.
  ctl.update([b], cam, 1000);
  assert.equal(attempts, 1);
  assert.equal(ctl.state().hiHeldCount, 0);
  // After HI_RETRY_MS the steady-state repair re-attempts and succeeds.
  ctl.update([b], cam, 2500);
  assert.equal(attempts, 2);
  assert.equal(ctl.state().bodies.earth.tier, 'high');
  assert.equal(ctl.state().hiHeldCount, 1);
  assert.equal(ctl.state().bodies.earth.band, 3, 'band never changed during the retry');
});

test('controller: manifest arriving late still upgrades without a band change', () => {
  let deliver = null;
  const ctl = L.createController({
    loadTexture(url, onLoad) { onLoad(mockTex(url)); },
    fetchJson(url, onOk) { deliver = () => onOk({ earth: { file: 'earth.jpg', width: 8192 } }); },
    now: () => 0
  });
  const b = body({ position: { x: 1, y: 0, z: 0 } });
  const cam = { x: 0, y: 0, z: 0 };
  ctl.update([b], cam, 0);
  assert.equal(ctl.state().bodies.earth.band, 3);
  assert.equal(ctl.state().bodies.earth.tier, 'low', 'no manifest yet: no upgrade');
  assert.equal(ctl.state().hiHeldCount, 0);
  deliver();
  ctl.update([b], cam, 2500);
  assert.equal(ctl.state().bodies.earth.tier, 'high');
  assert.equal(ctl.state().hiHeldCount, 1);
});

test('controller: permanently failing hi stops retrying after the cap, resumes on band change', () => {
  let attempts = 0;
  const ctl = L.createController({
    loadTexture(url, onLoad, onError) { attempts++; onError(new Error('gone')); },
    fetchJson(url, onOk) { onOk({ earth: { file: 'earth.jpg', width: 8192 } }); },
    now: () => 0
  });
  const b = body({ position: { x: 1, y: 0, z: 0 } });
  const cam = { x: 0, y: 0, z: 0 };
  let t = 0;
  ctl.update([b], cam, t);
  assert.equal(attempts, 1);
  for (let i = 0; i < 40; i++) { t += 2500; ctl.update([b], cam, t); }
  assert.equal(attempts, L.HI_MAX_FAILURES, 'bounded retries, then it waits');
  assert.equal(ctl.state().hiHeldCount, 0);
  // A band change resets the count: retreat to band 0, then return.
  b.position = { x: 100, y: 0, z: 0 };
  ctl.update([b], cam, t + 100);
  ctl.update([b], cam, t + 800);
  assert.equal(ctl.state().bodies.earth.band, 0);
  b.position = { x: 1, y: 0, z: 0 };
  ctl.update([b], cam, t + 900);
  ctl.update([b], cam, t + 1600);
  assert.equal(ctl.state().bodies.earth.band, 3);
  assert.ok(attempts > L.HI_MAX_FAILURES, 'band change resumes attempts, got ' + attempts);
});

test('controller: no retry when the manifest lists no better map', () => {
  let attempts = 0;
  const ctl = L.createController({
    loadTexture(url, onLoad) { attempts++; onLoad(mockTex(url)); },
    fetchJson(url, onOk) { onOk({ uranus: { file: 'uranus.jpg', width: 2048 } }); },
    now: () => 0
  });
  const b = body({ id: 'uranus', radius: 2.35, position: { x: 3, y: 0, z: 0 } });
  const cam = { x: 0, y: 0, z: 0 };
  ctl.update([b], cam, 0);
  for (let t = 2500; t <= 10000; t += 2500) ctl.update([b], cam, t);
  assert.equal(attempts, 0, 'a 2048px "hires" map is never an upgrade, so no load is attempted');
  assert.equal(ctl.state().bodies.uranus.tier, 'low');
});
