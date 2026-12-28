import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const tiles=fs.readFileSync(new URL('../universe-earth-tiles-flight.js',import.meta.url),'utf8');
const earth=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');
// root247: warp-100 coast probe resident stuck at anticipate ceiling
// (63/63, loading 0, requestsShed thousands, flat stale ocean):
// shed only TO ceiling => admission headroom 0 forever, and the
// destination gate blocked even that shed while tiles were drawn.
test('turnover reserve sheds below ceiling so nearest tiles load',()=>{
 assert.match(tiles,/reserve247=mobile&&requests\.size\?Math\.max\(1,Math\.min\(4,/);
 assert.match(tiles,/shedResident\(Math\.max\(0,ceiling247-reserve247\),24\+reserve247,true\)/);
 assert.match(tiles,/stats\.turnoverReserve=reserve247/);
});
test('destination gate blocks external shed, not internal turnover',()=>{
 assert.match(tiles,/function shedResident\(target,budget,turnover\)/);
 assert.match(tiles,/if\(drawnInDestination&&!turnover\)return \{[^}]*gated:'earth-destination'\}/);
});
test('warp requests and builds nearest ground first',()=>{
 assert.match(tiles,/wb\.warp>10\s*\n\s*\?\(a,b\)=>a\._reqGround-b\._reqGround\|\|b\._reqReady-a\._reqReady/);
 assert.match(tiles,/wb0\.warp>10&&buildQueue\.length>1\)buildQueue\.sort\(\(a,b\)=>groundDistance\(a\.n,lastLat,lastLon\)-groundDistance\(b\.n,lastLat,lastLon\)\)/);
});
test('cloud deck visible when hires assigns before 2K',()=>{
 assert.match(earth,/clouds\.material\.alphaMap=tex;clouds\.material\.needsUpdate=true;clouds\.visible=true; \/\*root247/);
 assert.match(earth,/clouds\.visible=true; \/\*root247 deck already assigned/);
});
