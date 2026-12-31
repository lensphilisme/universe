import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const ce=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');
// root245: orbit pixels showed flat white cloud blob, hard polygonal edge:
// alpha saturated above the .86-.98 hires ramp and colour was uniform, so
// real coverage variation was discarded. Fix uses the SAME real cloud map:
// fine 2-texel taps for relief + edge-blended coverage, thickness shading.
test('cloud alpha uses edge-blended coverage, ramp unchanged',()=>{
 assert.match(ce,/edge245=mix\(cov198,fine245,\.35\)/);
 assert.match(ce,/diffuseColor\.a=\.98\*smoothstep\(uCloudRamp202\.x,uCloudRamp202\.y,edge245\)/);
 assert.match(ce,/uCloudRamp202\.value\.set\(tex\.image\?\.width>2048\?\.86:\.16,tex\.image\?\.width>2048\?\.98:\.46\)/);
});
test('cloud thickness and relief shade daylight tops only',()=>{
 assert.match(ce,/thick245=mix\(\.84,1\.05,smoothstep\(uCloudRamp202\.x,uCloudRamp202\.y,cov198\)\)/);
 assert.match(ce,/relief245=clamp\(1\.\+2\.6\*rel245,\.76,1\.14\)/);
 assert.match(ce,/boost198=mix\(1\.,\(1\.\+.*relief245,smoothstep\(-\.05,\.25,muOut242\)\*\(1\.-underFace242\)\)/); /*root286 de-clipped boost, relief preserved*/
});
test('fine taps sample the shared real cloud texture, cache key bumped',()=>{
 assert.match(ce,/fx245=vec2\(\.00049,\.00098\)/);
 assert.match(ce,/texture2D\(uCloudTex170,guv198\+vec2\(fx245\.x,0\.\)\)/);
 assert.match(ce,/earth-photo-root289/);
});
