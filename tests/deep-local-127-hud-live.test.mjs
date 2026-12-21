import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const css=fs.readFileSync(new URL('../style.css',import.meta.url),'utf8'),app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('127 collapsed HUD mini counter live, secondary not SECO frozen',()=>{
 assert.match(css,/not\(\.launch-hud-open\) #launchHud\{display:block!important/);
 assert.match(css,/not\(\.launch-hud-open\) #launchHud>\*:not\(\.lmini\)\{display:none!important\}/);
 assert.match(app,/deep-local-127 no SECO-frozen/);assert.match(app,/launchTelemetry\.fuel1='—'/);
});
