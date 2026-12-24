import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('deep-local-52 Stage D simulation own bodies/scenes, no catalogue registry',()=>{
 const app=read('app.js'),sim=read('simulation.html'),world=read('universe-simulation-world.js');
 for(const f of ['universe-ui-ux.js','universe-integration.js'])assert.ok(!sim.includes(f),f);
 for(const id of ['labels','controlsBar'])assert.ok(!sim.includes(`id="${id}"`),id);
 assert.ok(app.includes('Simulation registers no catalogue pickables/labels'));
 assert.ok(app.includes('catalogue bodies Simulation own'));
 assert.ok(app.includes('var worldScene=_simF?_simF.createScene')); /* deep-local-157 one world scene */
 assert.ok(app.includes('the one world scene'));
 assert.ok(app.includes('no orbit lines Simulation'));
 assert.ok(app.includes('no catalogue boot positioning Simulation'));
 assert.ok(world.includes('createBody')&&world.includes('createSun'));
 assert.ok(!/register|pickables|labelItems|orbitPoints|solarGroup|OrbitControls\(/.test(world));
 const stamp = read('universe-build.js').match(/var STAMP = '([0-9]{4}-[0-9]{2}-[0-9]{2}-deep-local-[0-9]+)'/)[1];
 assert.ok(sim.includes('universe-build.js?v='+stamp));
 assert.ok(sim.includes('deep-local-98'));
});
test('deep-local-52 Moon capture dry: preset mass, adjust closure, drain gates',()=>{
 const app=read('app.js'),phys=read('universe-physics.js')+read('universe-guidance.js'),sim=read('simulation.html');
 assert.ok(app.includes("set('lcDragonFuel','24938')"));
 assert.ok(sim.includes('value="24938"'));
 assert.ok(phys.includes('only fly adjust that actually closes intercept'));
 assert.ok(phys.includes('_forcedAlignChecked'));
 assert.ok(phys.includes('apo align futility floor'));
 assert.ok(phys.includes('phase-adjust only inside final plane gate'));
});
test('deep-local-52 Stage E picker-only index, shell worlds, split app/style',()=>{
 const idx=read('index.html'),shell=read('tools/shell.html'),app=read('app.js'),css=read('style.css'),pcss=read('picker.css'),pjs=read('picker.js');
 assert.ok(idx.includes('picker.css')&&idx.includes('picker.js'));
 for(const f of ['app.js','style.css','universe-physics.js','lunx-launch.js','universe-observation.js','three.min.js'])assert.ok(!idx.includes(f),f);
 assert.ok(!shell.includes('entryPicker')&&shell.includes('app.js')&&shell.includes('style.css')); /* shell template; worlds generated own app/style deep-local-53 */
 assert.ok(!app.includes('entryPicker')&&!app.includes('entryPick'));
 assert.ok(!css.includes('#entryPicker')&&!css.includes('.entry-choice'));
 assert.ok(pcss.includes('#entryPicker{position:fixed')&&pjs.includes('entryHeroCanvas'));
 assert.ok(read('tools/build-entries.mjs').includes("shell.html"));
 for(const f of ['simulation.html','observation.html'])assert.ok(!read(f).includes('picker.'),f);
});
test('deep-local-52 body wrapper identity (156: Earth has no wrapper)',async()=>{
 const {createRequire}=await import('node:module');const W=createRequire(import.meta.url)('../universe-simulation-world.js');
 assert.equal(W.getEarthWrapper,undefined);
 const a=W.getBodyWrapper('moon'),b=W.getBodyWrapper('moon');assert.equal(a,b);
 const surf={userData:{}},dest={mesh:{userData:{}}};
 a.bind('surface',surf);a.bind('destination',dest);
 assert.equal(surf.userData.bodyWrapper,a);assert.equal(dest.mesh.userData.bodyWrapper,a);
 const app=read('app.js');assert.ok(app.includes('simulation-one-earth-group'));
 assert.ok(!app.includes('adoptedEarth'));
});
test('Stage E TEI/inclined guidance gates',()=>{
 const phys=read('universe-physics.js')+read('universe-guidance.js'),app=read('app.js');
 assert.ok(phys.includes('node plane rotation'));
 assert.ok(phys.includes('pred.dist<3e7'));
 assert.ok(phys.includes('bestDist<pred.dist*0.8'));
 assert.ok(phys.includes('lunarOrbitAltKm>0?1.15e8:1e8'));
 assert.ok(phys.includes('best.dv<avail-60'));
 assert.ok(app.includes('Moon ROUND TRIP'));
 assert.ok(app.includes('The return depends on the orbit and remaining fuel'));
});
