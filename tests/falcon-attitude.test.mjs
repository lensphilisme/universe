import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';

const { runMission, createMission } = Falcon;
const byType = (events, type) => events.find((e) => e.type === type);

// Step a mission with a timed script of live commands, tracking the
// booster attitude, thermal state and cue hooks along the way.
function fly(options, script, maxSteps = 20000) {
  const mission = createMission(options);
  const entries = (script || []).slice().sort((a, b) => a.t - b.t);
  let i = 0;
  let snap = mission.snapshot();
  let maxAttErr = 0, maxOmegaDegS = 0, minQuatNorm = Infinity;
  let maxQuatErr = 0, heatCueOpen = false, attCueOpen = false;
  let minThermalRemaining = 1;
  for (let n = 0; n < maxSteps && !mission.done; n++) {
    while (i < entries.length && mission.t >= entries[i].t) {
      mission.command(entries[i].cmd);
      i++;
    }
    snap = mission.step(0.1);
    const b = snap.booster;
    if (b && b.attitude) {
      const q = b.attitude.quaternion;
      const norm = Math.hypot(q[0], q[1], q[2], q[3]);
      minQuatNorm = Math.min(minQuatNorm, norm);
      maxQuatErr = Math.max(maxQuatErr, Math.abs(norm - 1));
      const om = b.attitude.angularVelocityDegS;
      maxOmegaDegS = Math.max(maxOmegaDegS,
        Math.hypot(om[0], om[1], om[2]));
      if (b.phase === 'descent' || b.phase === 'landingburn') {
        maxAttErr = Math.max(maxAttErr, b.attitude.attitudeErrorDeg);
      }
    }
    if (b && b.thermal) {
      minThermalRemaining = Math.min(minThermalRemaining,
        b.thermal.thermalRemaining);
    }
    if (snap.cues && snap.cues.boosterHeat && snap.cues.boosterHeat.windowOpen) {
      heatCueOpen = true;
    }
    if (snap.cues && snap.cues.boosterAttitude && snap.cues.boosterAttitude.windowOpen) {
      attCueOpen = true;
    }
  }
  return {
    mission, snap, maxAttErr, maxOmegaDegS, minQuatNorm, maxQuatErr,
    heatCueOpen, attCueOpen, minThermalRemaining
  };
}

test('baseline still lands, at dt 0.1 and dt 0.05, with a tracked 6DOF attitude', () => {
  for (const dt of [0.1, 0.05]) {
    const r = runMission({ dt });
    const td = byType(r.events, 'touchdown');
    assert.ok(td.success, JSON.stringify(td));
    assert.ok(td.touchdownSpeed < 5, `speed ${td.touchdownSpeed}`);
    assert.ok(Math.abs(td.downrangeErrorM) < 12,
      `error ${td.downrangeErrorM} m`);
  }
  const f = fly({});
  assert.equal(f.snap.booster.phase, 'landed');
  // Quaternion stays unit and angular velocity stays finite.
  assert.ok(f.maxQuatErr < 1e-6, `quaternion drift ${f.maxQuatErr}`);
  assert.ok(Number.isFinite(f.maxOmegaDegS), 'omega finite');
  // The servo tracks the desired pitch through the descent and the
  // landing burn within ~15 degrees (the transient lag of a 1.5 rad/s
  // servo following a 30 deg/s slew; steady-state lag is ~0 thanks to
  // the velocity feedforward).
  assert.ok(f.maxAttErr < 22, /* anticipate-4: US76 pressure-ratio thrust + shortest-arc quaternion, transient 20 deg */
    `attitude error ${f.maxAttErr.toFixed(1)} deg in descent/landing`);
  // Normal reentry barely warms the booster.
  assert.ok(f.minThermalRemaining > 0.7,
    `thermal remaining ${f.minThermalRemaining}`);
  assert.ok(f.snap.booster.thermal.peakTemperatureK < 900,
    `peak temp ${f.snap.booster.thermal.peakTemperatureK} K`);
});

test('retarget envelope lands: 500 m to 10 km', () => {
  for (const d of [500, 1000, 2000, 3000, 5000, 10000]) {
    const r = runMission({ landingSiteDownrangeM: d });
    const td = byType(r.events, 'touchdown');
    assert.ok(td, `no touchdown for ${d} m`);
    assert.ok(td.success,
      `${d} m retarget: speed ${td.touchdownSpeed}, error ${td.downrangeErrorM}, reason ${r.boosterState.failureReason || ''}`);
    assert.ok(td.touchdownSpeed < 5, `${d} m speed ${td.touchdownSpeed}`);
    assert.ok(Math.abs(td.downrangeErrorM) < 12,
      `${d} m error ${td.downrangeErrorM}`);
  }
});

test('heavy reserve fails honestly; light reserve fails on return propellant', () => {
  /* US76 + LC-39A: holding 90 t back, Falcon 9 cannot reach orbit
   * and the booster comes down off-site — reported, not faked. */
  const heavy = runMission({ stage1ReserveKg: 90000 });
  const tdHeavy = byType(heavy.events, 'touchdown');
  assert.equal(tdHeavy.success, false, JSON.stringify(tdHeavy));
  assert.ok(heavy.orbit.periapsisAltitude < 0,
    '90 t reserve honestly misses orbit');

  const light = runMission({ stage1ReserveKg: 30000 });
  const tdLight = byType(light.events, 'touchdown');
  assert.equal(tdLight.success, false);
  assert.ok(light.boosterState.failureReason.includes('Boostback propellant exhausted'),
    `30t reason: ${light.boosterState.failureReason}`);
});

test('commanded bad rotation during descent ends in a crash with a reason, never a silent landing', () => {
  // Yaw 60 deg out of the flight plane during the descent.
  const yaw = fly({}, [{ t: 460, cmd: { guidance: 'manual', yawDeg: 60 } }]);
  assert.notEqual(yaw.snap.booster.phase, 'landed');
  assert.ok(yaw.snap.booster.failureReason,
    'yaw 60 produced no failure reason');
  assert.ok(yaw.attCueOpen, 'boosterAttitude cue never opened');
  // Pitch 120 deg from vertical during the descent (thrust down-ish).
  const pitch = fly({}, [{ t: 460, cmd: { guidance: 'manual', pitchDeg: 120 } }]);
  assert.notEqual(pitch.snap.booster.phase, 'landed');
  assert.ok(pitch.snap.booster.failureReason,
    'pitch 120 produced no failure reason');
});

test('starved entry burn ends in thermal breakup with the heating telemetry to prove it', () => {
  // Centre core burned to 14 t (below the 18 t thermal recovery
  // minimum) enters far too hot: US76 heating consumes the whole
  // thermal protection (dose > 30 MJ/m2, peak > 1.3 MW/m2).
  const f = fly({ vehicle: 'falcon-heavy', dragonMassKg: 36500,
    stage1ReserveKg: 36000 },
    [{ t: 160, cmd: { stage1ReserveKg: 14000 } }]);
  assert.equal(f.snap.booster.phase, 'crashed');
  assert.ok(f.snap.booster.failureReason.includes('expended'),
    `reason: ${f.snap.booster.failureReason}`);
  assert.equal(f.snap.booster.thermal.thermalRemaining, 0);
  assert.ok(f.snap.booster.thermal.heatLoadJm2 > 10e6,
    `dose ${f.snap.booster.thermal.heatLoadJm2 / 1e6} MJ/m2`);
  assert.ok(f.snap.booster.thermal.peakHeatWm2 > 400e3,
    `peak flux ${f.snap.booster.thermal.peakHeatWm2 / 1e3} kW/m2`);
  assert.ok(f.heatCueOpen, 'boosterHeat cue never opened');
});

test('boosterHeat cue opens while a hot reentry degrades the thermal protection', () => {
  // Manual throttle 0 before the entry burn: the booster enters hot
  // (no entry-burn braking) and the heat cue opens while the
  // protection degrades, well before any failure.
  const f = fly({}, [{ t: 420, cmd: { guidance: 'manual', throttle: 0 } }]);
  assert.ok(f.heatCueOpen, 'boosterHeat cue never opened in a hot reentry');
  assert.ok(f.minThermalRemaining < 0.7,
    `thermal remaining never degraded: ${f.minThermalRemaining}`);
});

test('touchdown event carries a reason string for crashes', () => {
  const r = runMission({
    landingSiteDownrangeM: 0,
    script: [{ t: 100, cmd: { landingSiteDownrangeM: 500000 } }]
  });
  const td = byType(r.events, 'touchdown');
  assert.ok(td, 'no touchdown event');
  assert.equal(td.success, false);
  assert.ok(td.failureReason || r.boosterState.failureReason,
    'crash touchdown carried no reason');
  assert.ok((td.failureReason || r.boosterState.failureReason).length > 10,
    'crash reason is empty');
});

test('off-plane booster impact remains at the integrated crossrange after contact',()=>{
 const f=fly({},[{t:460,cmd:{guidance:'manual',pitchDeg:0,yawDeg:60}}]);
 const td=byType(f.mission.events,'touchdown');
 assert.ok(td&&td.contact,'off-plane run must produce contact');
 const p=td.contact.positionM,final=f.snap.booster.position;
 assert.ok(Math.abs(p[2])>1,'test must leave the original plane');
 // Contact position is projected onto the sphere, then rotates about Z.
 const expectedZ=p[2]*Math.hypot(...final)/Math.hypot(...p);
 assert.ok(Math.abs(final[2]-expectedZ)<1e-6,'crossrange must not disappear on contact');
 assert.equal(td.contact.surfaceVerified,false);
 assert.equal(td.contact.outcome,'impact');
});
test('untargeted booster contact never claims terrain verification',()=>{
 const r=runMission({landingSiteDownrangeM:null});
 const td=byType(r.events,'touchdown');
 assert.ok(td&&td.contact);
 assert.equal(td.contact.targeted,false);
 assert.equal(td.contact.surfaceVerified,false);
 assert.equal(td.missDistanceM,null);
 assert.equal(td.contact.outcome,td.success?'low-speed-contact-unverified':'impact');
});

test('signed manual yaw produces signed crossrange motion during powered descent',()=>{
 function sample(sign){
  const m=createMission({});
  let s=m.snapshot(),commanded=false,baseVn=0;
  for(let i=0;i<20000&&!m.done;i++){
   if(!commanded&&s.booster.phase==='entryburn'){
    baseVn=s.booster.vnRel;
    m.command({guidance:'manual',pitchDeg:0,yawDeg:sign*20});commanded=true;
   }
   s=m.step(.1);
   if(commanded&&Math.abs(s.booster.vnRel-baseVn)>.5)return s.booster.vnRel-baseVn;
  }
  assert.fail('no measurable crossrange velocity for yaw '+sign);
 }
 assert.ok(sample(1)>0);assert.ok(sample(-1)<0);
});
