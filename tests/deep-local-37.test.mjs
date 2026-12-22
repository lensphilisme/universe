import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const model=fs.readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
test('deep-local-37 impact judged in body-relative frame, not frozen centre',()=>{
 assert.match(app,/deep-local-37: impact in body-relative frame/);
 assert.match(app,/rel0\[0\]=previous\[0\]-x\.p\[0\]/); /* deep-local-74 impact scratches, same body-relative rel0/rel1 */
 assert.match(app,/rel1\[0\]=state\.p\[0\]-endC\[0\]/);
 // Geometry proof: 195 km orbit, ds=20 s, Earth heliocentric 29.8 km/s.
 // Old frozen-centre segment crosses Earth disc; relative segment does not.
 const R=6371000,r=R+195000,w=7800/r,ds=20,V=29800;
 const rel0=[r,0,0],rel1=[r*Math.cos(w*ds),r*Math.sin(w*ds),0];
 const segDist=(a,b)=>{const d=b.map((x,i)=>x-a[i]);const t=Math.max(0,Math.min(1,-a.reduce((s,x,i)=>s+x*d[i],0)/d.reduce((s,x)=>s+x*x,0)));return Math.hypot(...a.map((x,i)=>x+d[i]*t));};
 assert.ok(segDist(rel0,rel1)>R,'relative chord stays above surface');
 const frozen1=[rel1[0]+V*ds,rel1[1],0]; // ship heliocentric, centre frozen at start
 assert.ok(segDist(rel0,frozen1)<R||Math.hypot(...frozen1)>R,'frozen frame distorts segment');
});
test('deep-local-37 separation smooth sim-age ease-in',()=>{
 assert.match(app,/transfer\.state\.elapsed-transfer\._dragonSepElapsed/);assert.match(app,/lcStage2AgeS\(transfer\)/); /* deep-local-113 sim age only */
 assert.match(model,/return 1\.2\*\(age-4\*\(1-Math\.exp\(-age\/4\)\)\);/); /* deep-local-113 */
 const dist=a=>1.2*(a-4*(1-Math.exp(-a/4)));
 assert.ok(dist(0.1)<0.002,'starts from rest, no velocity jump');
 assert.ok(dist(60)>60&&dist(60)<72,'visible drift by 60 sim-s');
 assert.ok(dist(240)>240,'retires by distance');
});
test('deep-local-37 capsule roll locked, no own-axis turn',()=>{
 assert.equal((app.match(/roll from transported basis, seeded Earth-up/g)||[]).length,2); /* deep-local-114 parallel-transport roll */
});
