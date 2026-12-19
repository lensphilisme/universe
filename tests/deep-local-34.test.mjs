import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('deep-local-34 no observatory view in Simulation',()=>{
 assert.match(app,/deep-local-34: hold last Simulation frame/);
 assert.match(app,/deep-local-34: Observation transit never renders in Simulation/);
 assert.match(app,/deep-local-34: observatory picking never in Simulation/);
 assert.match(app,/deep-local-34: observatory inspect never in Simulation/);
 assert.match(app,/deep-local-34: Simulation-owned geometry/);
 assert.match(app,/r\.baseGeometry\|\|r\.src\.geometry/);
 assert.doesNotMatch(app,/else if\(launchActive\)\{updateLaunch\(dt\);hideAllLabels\(\);hideInfoPanel\(\);renderer\.render\(scene,camera\)\}/);
});
