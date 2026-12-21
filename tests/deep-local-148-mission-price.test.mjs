import test from 'node:test';import assert from 'node:assert/strict';
await import('../universe-physics.js');await import('../universe-vehicles.js');const V=globalThis.UniverseVehicles;
test('148 moon mission dv includes capture TEI corrections',()=>{const p=V.plan(24938,12519,'moon','lunar','crew-dragon');assert.ok(p.requiredMissionDvMps>p.requiredDvMps+500);assert.equal(p.captureIncluded,true);});
