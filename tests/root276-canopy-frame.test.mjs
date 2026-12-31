import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-entry-aero.js');
await import('../universe-recovery.js');
const R=globalThis.UniverseRecovery;

/* root276 exact perspective fit, replicated scalar law from
 * app.js, checked against brute-force projection of the same
 * subject sample points at random camera elevations. */
function needScalar({extentR,topM,hemM,collapse,aspect,fovDeg,elevDeg}){
 const frameR=extentR*(1-.82*collapse),tanV=Math.tan(fovDeg*Math.PI/360),
  tanH=tanV*aspect,upU=Math.sin(elevDeg*Math.PI/180),
  sinE=Math.sqrt(Math.max(0,1-upU*upU)),upW=sinE,e2U=sinE,e2W=-upU;
 let need=0;
 const fit=(dy,rad)=>{for(let k=0;k<16;k++){const a=k*Math.PI/8,s=Math.sin(a),
   du=dy*upU+rad*s*e2U;
   need=Math.max(need,du+Math.abs(rad*Math.cos(a))/tanH,
    du+Math.abs(dy*upW+rad*s*e2W)/tanV);}};
 fit(hemM-topM*.42,frameR);fit(topM*.58,0);fit(-topM*.42,0);
 return need*1.04;
}
function brute({extentR,topM,hemM,collapse,aspect,fovDeg,elevDeg,azDeg}){
 /* up=+Y; camera dir u at elevation/azimuth; points hem ring
  * (32 samples), crown, capsule. Required D by projection. */
 const frameR=extentR*(1-.82*collapse),tanV=Math.tan(fovDeg*Math.PI/360),
  tanH=tanV*aspect,e=elevDeg*Math.PI/180,az=azDeg*Math.PI/180;
 const u=[Math.cos(e)*Math.cos(az),Math.sin(e),Math.cos(e)*Math.sin(az)];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);};
 const r=norm(cross(u,[0,1,0])),w=cross(r,u),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 let need=0;const pts=[];
 for(let k=0;k<32;k++){const a=k*Math.PI/16;
  pts.push([Math.cos(a)*frameR,hemM-topM*.42,Math.sin(a)*frameR]);}
 pts.push([0,topM*.58,0],[0,-topM*.42,0]);
 for(const p of pts)need=Math.max(need,dot(p,u)+Math.abs(dot(p,r))/tanH,
  dot(p,u)+Math.abs(dot(p,w))/tanV);
 return need;
}
const main={extentR:39.9,topM:55.3,hemM:46,collapse:0,fovDeg:60};
test('root276 perspective fit covers brute projection, not excessive',()=>{
 for(const aspect of [375/640,1280/720,1])
  for(const elevDeg of [-20,0,25,42.6,53,75])
   for(const azDeg of [0,37,90,161]){
    const s=needScalar({...main,aspect,elevDeg}),
     b=brute({...main,aspect,elevDeg,azDeg});
    assert.ok(s>=b*.99,`aspect ${aspect} elev ${elevDeg} az ${azDeg}: scalar ${s} < brute ${b}`);
    assert.ok(s<=b*1.18+2,`aspect ${aspect} elev ${elevDeg}: scalar ${s} excessive vs brute ${b}`);
   }
});
test('root276 main need beats root275 cropped 62 m landscape',()=>{
 const land=needScalar({...main,aspect:1280/720,elevDeg:53});
 assert.ok(land>72&&land<92,'landscape need '+land);
 const port=needScalar({...main,aspect:375/640,elevDeg:53});
 assert.ok(port>118,'portrait need '+port);
});
test('root276 collapse framing returns toward capsule',()=>{
 const open=needScalar({...main,aspect:375/640,elevDeg:30});
 const down=needScalar({...main,topM:.1,hemM:.09,collapse:1,
  aspect:375/640,elevDeg:30});
 assert.ok(down<24,'splash need '+down+' (chosen view 24 m wins)');
 assert.ok(down<open*.25);
});
test('root276 recovery extent includes sway/wind, extentOf kit path',()=>{
 const calm=R.extentOf({phase:'main',mainFraction:1,
  canopy:{phase:'main',inflation:1,pressureFactor:1},qPa:100,t:10});
 const wind=R.extentOf({phase:'main',mainFraction:1,
  canopy:{phase:'main',inflation:1,pressureFactor:1},qPa:100,t:10,
  weather:{eastMps:20,northMps:20}});
 assert.equal(calm.count,4);
 assert.ok(calm.extentRadiusM>38,'main extent with sway '+calm.extentRadiusM);
 assert.ok(wind.extentRadiusM>calm.extentRadiusM+4,
  'wind extent '+wind.extentRadiusM+' vs calm '+calm.extentRadiusM);
 assert.ok(calm.hemM>30&&calm.topM>calm.hemM);
 const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/root276 exact perspective fit/);
 const lunx=fs.readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
 assert.match(lunx,/extentOf\(snap\)/,'kit returnPose carries recovery');
});
