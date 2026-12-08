import assert from 'node:assert/strict';
import '../universe-scale.js';
const S=globalThis.UniverseScale;
assert.equal(S.projectKm([S.AU_KM,0,0])[0],20);
const moon=S.overviewRadius(384400,2.65),webb=S.overviewRadius(1500000,2.65);
assert.ok(moon>2.65&&moon<3.5&&webb>moon&&webb<4);
const earthPeri=20*(1-.01671123),venusApo=20*.72333566*(1+.00677672);
assert.ok(earthPeri-S.overviewRadius(410000,2.65)>venusApo);
assert.ok(earthPeri-webb>venusApo);
for(const inclination of [0,.18,.42,1.1])for(let i=0;i<360;i++){
 const p=S.circularOffset(384400,i*Math.PI/180,inclination);
 assert.ok(Math.abs(Math.hypot(...p)-384400)<1e-7);
}
assert.throws(()=>S.overviewRadius(-1,2.65));
assert.ok(Math.abs(S.markerOffset(384400,1.55)-moon)<1e-9);
assert.ok(Math.abs(S.markerOffset(5e6,1.55)-5e6*S.physicalScale)<1e-9);
console.log('Physical AU scale, lunar radial ordering, orbital radius invariants, compact Webb placement and marker transition verified');
