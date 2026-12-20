import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('all three classic scripts parse',()=>{for(const p of ['app.js','lunx-launch.js','lunx-model.js','lunx-assets.js','renderer-bootstrap.js'])assert.doesNotThrow(()=>new Function(read(p)),p);});
test('launch lab DOM and asset loader wiring',()=>{const html=read('tools/shell.html'),app=read('app.js'),fx=read('lunx-launch.js');for(const id of ['lcGrid','lcDomain','lcWind','lcVapor','lcCamEye','lcAsset','lcGpu','lcCockpit','lcCockpitAlt','lcCockpitVel','lcCockpitDvRem','lcCockpitDvBudget'])assert.ok(html.includes('id="'+id+'"'),id);assert.ok(html.indexOf('src="universe-launch-cam.js?')<html.indexOf('src="lunx-launch.js?'));assert.ok(html.indexOf('src="lunx-launch.js?')<html.indexOf('src="renderer-bootstrap.js?'));assert.ok(app.includes('Lunx.update(THREE,L'));assert.ok(fx.includes('dispatchWorkgroups'));});
test('no false live spacecraft telemetry claim',()=>assert.doesNotMatch(read('tools/shell.html'),/live spacecraft feed/));
