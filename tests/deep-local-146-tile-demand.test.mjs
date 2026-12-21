import test from 'node:test';import assert from 'node:assert/strict';
await import('../universe-earth-tiles.js');const T=globalThis.UniverseEarthTiles;
test('146 desktop orbital tile demand coarsened',()=>{assert.equal(T.refinePolicy(false,200000,1080).errorThreshold,8);assert.equal(T.refinePolicy(false,1000,1080).errorThreshold,4);});
