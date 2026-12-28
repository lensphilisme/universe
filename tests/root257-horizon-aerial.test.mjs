import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const E=require('../universe-continuous-earth.js');
const ce=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');
const ter=fs.readFileSync(new URL('../universe-terrain.js',import.meta.url),'utf8');
// root257 dark horizon slab: far Earth surface had no aerial
// perspective (tiles fog:false, atmosphere pass discards ground
// rays), so horizon terrain stayed dark atlas navy/green against
// pale sky. Fix: ground-ray transmittance + horizon path radiance
// in the surface shader, density from camera/fragment altitude.
test('aerial transmittance: horizon hazed, pad clear, orbit untouched',()=>{
 // 1.2 km camera, horizon ground ~124 km: mostly haze
 assert.ok(E.aerialPerspective257(124000,1200,0)<0.15);
 // regional ring edge 8 km: light haze only, seam softened
 const ring=E.aerialPerspective257(8000,1200,0);
 assert.ok(ring>0.8&&ring<0.92,ring);
 // pad terrain 500 m: essentially clear
 assert.ok(E.aerialPerspective257(500,50,0)>0.98);
 // orbit camera 197 km, limb ~1600 km: no change to the disc
 assert.ok(E.aerialPerspective257(1600000,197000,0)>0.999);
 // higher camera over same ground path: clearer
 assert.ok(E.aerialPerspective257(100000,10000,0)>
           E.aerialPerspective257(100000,100,0));
 // invalid input never darkens
 assert.equal(E.aerialPerspective257(NaN,0,0),1);
 assert.equal(E.aerialPerspective257(0,0,0),1);
});
test('shader applies transmittance+haze to surface reflected light',()=>{
 assert.match(ce,/trans257=exp\(-2e-5\*length\(cameraPosition-vW168\)\*max\(mean257,0\.\)/);
 assert.match(ce,/1\.-smoothstep\(25000\.,60000\.,camAlt257\)/);
 assert.match(ce,/camAlt257=max\(length\(cameraPosition-uCentre168\)-6371000\.,0\.\)/);
 assert.match(ce,/reflectedLight\.indirectDiffuse=reflectedLight\.indirectDiffuse\*trans257\+haze257\*\(1\.-trans257\)/);
 assert.match(ce,/earth-photo-root257/);
});
test('regional ring shares the Earth surface shader both build orders',()=>{
 assert.match(ter,/UniverseContinuousEarth\?\.patchEarthMaterial\?\.\(m\.material,0\)/);
 assert.match(ce,/earthBackdrop/);
 assert.match(ce,/patchEarthMaterial\(back\[k\]\.material,0,photoU\)/);
});
