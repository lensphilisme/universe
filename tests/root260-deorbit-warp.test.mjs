import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const aero=fs.readFileSync(new URL('../universe-entry-aero.js',import.meta.url),'utf8');
test('deorbit warp not capped whole leg',()=>{
 assert.match(app,/altitudeM<145000&&o\.altitudeM>=125000/);
 assert.doesNotMatch(app,/trunkAttached&&Number\.isFinite\(o\.altitudeM\)&&o\.altitudeM<200000/);
 assert.match(app,/state\.air\.h<160000\)\?300:7200/);
 assert.match(app,/UniverseSpeed\.get\(\)>=10\?5:\.25/);
});
test('entry transition cap approach band only',()=>{
 assert.match(aero,/altitudeM<145000&&i\.altitudeM>=125000/);
});
