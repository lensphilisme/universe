/* deep-local-174 aerosol multiple scattering (headless,
 * narrower than device; never fixed/live/fps). Audit (172):
 * the 171 second-order term re-scattered only through
 * Rayleigh br*den.x; aerosol bm (Venus ~9x br, Titan ~18x,
 * Mars ~100x in red) never re-scattered, so destination
 * shells were single-scatter dominated and twilight/limb
 * fill was missing where dust/haze is the atmosphere.
 * Fix: diffuse field re-scatters through total scattering
 * (br*den.x + bm*den.y), coefficient moved into the sum.
 * JS replica below (overhead sun/view) bounds the change:
 * Earth total +0.09..0.16% (171 calibration preserved),
 * Mars/Venus/Titan/Jupiter +0.4..1.5% overhead, MS share
 * 1.0..1.6% -- larger at limb/terminator where single
 * scatter is extinguished, which is the visual point.
 * Still a labelled second-order approximation, not a LUT. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const MiB=1048576;

/* Replica of the shell integral, overhead geometry. */
function replica(hr,hm,br,bm,be,g,top){
 const N=4000,sR=[0,0,0],sM=[0,0,0],sOld=[0,0,0],sNew=[0,0,0];
 for(let i=0;i<N;i++){const alt=top*(i+.5)/N,ds=top/N;
  const denR=Math.exp(-alt/hr),denM=Math.exp(-alt/hm);
  for(let c=0;c<3;c++){
   const view=br[c]*hr*(denR-Math.exp(-top/hr))+
    be[c]*hm*(denM-Math.exp(-top/hm));
   const sun=br[c]*hr*denR+be[c]*hm*denM;
   const alb=(br[c]+bm[c])/(br[c]+be[c]);
   const eS=Math.exp(-sun),tV=Math.exp(-view),tr=tV*eS;
   const diffuse=alb*(1-eS)*Math.sqrt(eS);
   sR[c]+=tr*denR*ds;sM[c]+=tr*denM*ds;
   sOld[c]+=tV*diffuse*denR*ds;
   sNew[c]+=tV*diffuse*(br[c]*denR+bm[c]*denM)*ds;}}
 const pr=3/(16*Math.PI)*2,
  pm=(1-g*g)/(4*Math.PI*Math.pow(1+g*g-2*g,1.5));
 return [0,1,2].map(c=>{
  const single=8*(sR[c]*br[c]*pr+sM[c]*bm[c]*pm);
  const oldMS=8*sOld[c]*br[c]*0.0795775;
  const newMS=8*sNew[c]*0.0795775;
  return {single,oldMS,newMS,
   totalChange:(single+newMS)/(single+oldMS)-1,
   newShare:newMS/(single+newMS)};});
}
const PROF={
 earth:[8,1.2,[.005802,.013558,.0331],[.003996,.003996,.003996],
  [.00444,.00444,.00444],.76,100],
 mars:[10.8,11,[.00024,.00056,.0012],[.027,.017,.010],
  [.039,.032,.027],.64,110],
 venus:[15.9,18,[.018,.039,.075],[.16,.13,.09],
  [.21,.19,.16],.78,250],
 titan:[40,45,[.001,.002,.004],[.018,.010,.004],
  [.025,.018,.012],.7,600]};

test('174 replica: Earth preserved, destinations gain bounded MS',()=>{
 for(const [name,p] of Object.entries(PROF)){
  const rows=replica(...p);
  for(let c=0;c<3;c++){
   assert.ok(rows[c].newMS>rows[c].oldMS,name+' ch'+c+' MS grows');
   assert.ok(rows[c].newShare<0.07,
    name+' ch'+c+' MS share bounded '+rows[c].newShare);
   assert.ok(rows[c].totalChange>0&&rows[c].totalChange<0.02,
    name+' ch'+c+' overhead total change '+
    (100*rows[c].totalChange).toFixed(2)+'%');}}
 /* Earth overhead change <0.2%: 171 look preserved. */
 for(const row of replica(...PROF.earth))
  assert.ok(row.totalChange<0.002,'Earth preserved');
 /* Mars red: aerosol dominates re-scatter (>50x old MS)
  * yet total overhead change stays ~1% -- no blowout. */
 const mars=replica(...PROF.mars);
 assert.ok(mars[0].newMS/mars[0].oldMS>50,'Mars red aerosol MS');
 assert.ok(mars[0].totalChange<0.015);
 /* No aerosol => identical to 171 (bm=0 identity). */
 const noAer=replica(8,1.2,[.01,.02,.03],[0,0,0],
  [.001,.001,.001],.76,100);
 for(const row of noAer)
  assert.ok(Math.abs(row.newMS-row.oldMS)<1e-12,'bm=0 identity');
});

test('174 shader: coefficient in sum, one family, separation',()=>{
 const flight=r('universe-physical-atmosphere-flight.js');
 assert.match(flight,
  /sumMS171\+=tView171\*albedo171\*\(1\.-eSun171\)\*sqrt\(eSun171\)\*\(br\*den\.x\+bm\*den\.y\)\*ds/);
 assert.match(flight,/ms171\*sumMS171\*0\.0795775/);
 assert.ok(!flight.includes('sumMS171*br*'),
  'old Rayleigh-only re-scatter gone');
 /* Angular MS LOD + ozone untouched. */
 assert.match(flight,/msStrength171/);
 assert.match(flight,/bo171/);
 const Spine=require('../universe-spine.js');
 assert.equal(Spine.PROGRAM_FAMILIES.length,31,'no new family');
 const fam=Spine.PROGRAM_FAMILIES.find(
  x=>x.id==='physical-atmosphere');
 assert.equal(fam.route,'pad-settle');
 assert.match(fam.variants,/aerosol re-scatter 174/);
 /* Atmosphere flight shell is Simulation-only. */
 assert.ok(r('simulation.html').includes(
  'universe-physical-atmosphere-flight.js'));
 assert.ok(!r('observation-app.js').includes('sumMS171'));
});

test('174 stamp, residency, cold entry',async()=>{
 assert.match(r('simulation.html'),/var TOTAL=69,/);
 assert.match(r('observation.html'),/var TOTAL=35,/);
 for(const f of ['universe-build.js','index.html','tools/shell.html',
  'simulation.html','observation.html'])
  assert.ok(r(f).includes('2026-12-22-deep-local-184'),f);
 const A=(await import('../tools/audit-residency.mjs')).audit();
 assert.equal(A.stamp,'2026-12-22-deep-local-184');
 assert.equal(A.coldEntry.total,4776382);
 assert.ok(A.coldEntry.total<4.70*MiB-150000,
  `cold margin ${Math.floor(4.70*MiB)-A.coldEntry.total} B`);
 const byName=Object.fromEntries(A.scenarios.map(s=>[s.name,s]));
 assert.equal(byName['orbit-mobile'].totalBytes,483439656);
 assert.equal(byName['orbit-mobile'].withinTarget,true);
 assert.equal(byName['pad-mobile'].totalBytes,773098930);
});
