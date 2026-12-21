import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import Env from '../universe-env.js';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('141 sky fail closed + one owner',()=>{assert.ok(Env.skyRig({}).limitingMag<0);assert.equal(Env.skyRig({sunElevationDeg:40,altitudeM:70000,kind:'mars'}).daylight,false);assert.match(app,/deep-local-141 one sky owner/);});
