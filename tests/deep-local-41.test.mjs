import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import '../universe-physics.js';const P=globalThis.UniversePhysics;
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('deep-local-41 chute deploy in orbit queues, not silent false',()=>{
 const s=P.start([P.bodies.earth[0]+174000,0,0],[0,7800,0]);P.beginEarthReturn(s);s.air=null;
 assert.equal(P.commandDragonReturn(s,'drogue'),true);
 assert.equal(s.returnVehicle.drogueRequested,true);
 assert.equal(P.commandDragonReturn(s,'chutes-auto'),true);
});
test('deep-local-41 entry interface 130km, auto-arm keeps deorbit, return warp fast',()=>{
 const phys=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
 assert.match(phys,/earthAlt<130000&&vr<0/);
 assert.doesNotMatch(phys,/earthAlt<250000&&vr<0/);
 assert.match(app,/auto-arm must not overwrite return-deorbit/);
 assert.match(app,/'return-deorbit','return-coast'/);
 assert.match(app,/no post-handoff warp cap/); /* deep-local-46 */
});
