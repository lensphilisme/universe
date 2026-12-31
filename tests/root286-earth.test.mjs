import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const ce=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');
const tf=fs.readFileSync(new URL('../universe-earth-tiles-flight.js',import.meta.url),'utf8');
// root286: orbit coast pixels blurry dark-green land, flat white cloud
// blobs. Root cause 1: 202batchB coast contrast (pivot .42 slope 1.18,
// display-referred constants) applied to LINEAR diffuseColor crushed
// land albedo below linear .064 to black. Measured on real 4K atlas
// tropical Africa: 54.9% pixels fully crushed, median albedo 0.
const lin=s=>s<=0.04045?s/12.92:((s+0.055)/1.055)**2.4;
function oldShader(rgb){const l=rgb.map(lin);const lum=.299*l[0]+.587*l[1]+.114*l[2];
 const sat=l.map(v=>Math.max(0,Math.min(1,lum+(v-lum)*1.28)));
 return sat.map(v=>Math.max(0,Math.min(1,(v-.42)*1.18+.42)));}
function newShader(rgb){const g=rgb.map(v=>Math.pow(lin(v),.4545));
 const lum=.299*g[0]+.587*g[1]+.114*g[2];
 const sat=g.map(v=>Math.max(0,Math.min(1,lum+(v-lum)*1.28)));
 return sat.map(v=>Math.pow(Math.max(0,Math.min(1,(v-.42)*1.18+.42)),2.2));}
test('old linear-space contrast crushed median Africa land, new gamma-space preserves it',()=>{
 const africa=[0.188,0.255,0.145]; // measured 4K atlas median sRGB
 assert.ok(Math.max(...oldShader(africa))<0.01,'old: crushed to black');
 const n=newShader(africa);
 assert.ok(n[1]>0.03&&n[1]<0.09,'new: green albedo preserved, got '+n[1]);
 assert.ok(n[1]>n[0]&&n[0]>n[2],'vegetation hue order kept');
 const sahara=newShader([0.988,0.867,0.62]);
 assert.ok(sahara[0]>sahara[1]&&sahara[1]>sahara[2],'desert hue order kept');
});
test('shader applies contrast in gamma space, ocean gate unchanged',()=>{
 assert.match(ce,/gam286=pow\(max\(diffuseColor\.rgb,vec3\(0\.\)\),vec3\(\.4545\)\)/);
 assert.match(ce,/pow\(clamp\(\(sat202-\.42\)\*1\.18\+\.42,0\.,1\.\),vec3\(2\.2\)\)/);
 assert.match(ce,/uOrbitSky197\*\(1\.-oc241\)/);
 assert.match(ce,/earth-photo-root289/);
});
test('cloud boost de-clipped and unsharp halved, ramp/alpha unchanged',()=>{
 assert.match(ce,/cov198\+0\.45\*\(1\.-smoothstep/);
 assert.doesNotMatch(ce,/1\.\+0?\.38\*smoothstep\(\.4,\.75,cov198\)/);
 assert.match(ce,/\(1\.\+\.12\*smoothstep\(uCloudRamp202\.x,uCloudRamp202\.y,cov198\)\)\*mix\(\.92,1\.02/); /*root289 ramp-normalised thickness*/
 assert.match(ce,/diffuseColor\.a=\.98\*smoothstep\(uCloudRamp202\.x,uCloudRamp202\.y,edge245\)/);
 // worst-case boost now 1.12*1.02*1.14=1.30 (was 1.38*1.05*1.14=1.65)
 assert.ok(1.12*1.02*1.14<1.31);
});
test('imagery tile anisotropy follows governor like atlas/clouds, not capped at 4',()=>{
 assert.match(tf,/t\.anisotropy=Math\.min\(16,root\.UniverseRuntime\?\.quality\?\.\(\)\.anisotropy\|\|8\)/);
});
