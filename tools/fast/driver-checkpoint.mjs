/* Modular checkpoint support for browser flight drivers (CDP), no app.js/guidance edits.
   HONEST LIMIT: the live sim exposes physicalTransferReport() (read) but no state setter
   (verified by resumeProbeExpr below), so a browser flight cannot be resumed mid-flight
   today without an app-side restore hook. What this gives drivers now:
   1. FULL checkpoint capture (position/velocity/fuel/elapsed/propulsion report, not the
      trimmed guidance summary) -> a checkpoint file is enough to seed the headless
      guidance resume (guidance-checkpoint.mjs) and to diff two runs exactly.
   2. Milestone ledger: given a checkpoint, which driver milestones are already passed,
      so a re-run driver can warp/skip straight past them instead of re-waiting.
   3. resumeProbeExpr: run in page to re-check whether a setter has appeared.
   Usage in a driver:
     import {STATE_EXPR, writeCheckpoint, passedMilestones} from './tools/fast/driver-checkpoint.mjs';
     const st=(await ev(STATE_EXPR)).value;
     writeCheckpoint(outDir,'coast-100k',st,{shot:file,census});
     console.log('already passed',passedMilestones(st)); */
import fs from 'node:fs'; import path from 'node:path';
export const STATE_EXPR=`(()=>{try{
 const tel=window.UniverseLaunchTelemetry||{};let pt=null,obs=null;
 try{pt=window.UniverseSimulation?.physicalTransferReport?.()||null;}catch(e){}
 try{const o=window.UniverseSimulation?.observerState?.();
  if(o)obs={id:o.id,altKm:Math.round(o.referenceAltitudeM/1000),
   apoKm:o.apoapsisM!=null?Math.round(o.apoapsisM/1000):null,
   periKm:o.periapsisM!=null?Math.round(o.periapsisM/1000):null,relMps:Math.round(o.relativeSpeedMps)};}catch(e){}
 let moonKm=null,earthKm=null;
 try{if(pt?.positionM){const mw=window.UniverseSimulation.worldState('moon');
  moonKm=Math.round(Math.hypot(pt.positionM[0]-mw.positionM[0],pt.positionM[1]-mw.positionM[1],pt.positionM[2]-mw.positionM[2])/1000);
  const ew=window.UniverseSimulation.worldState('earth');
  earthKm=Math.round(Math.hypot(pt.positionM[0]-ew.positionM[0],pt.positionM[1]-ew.positionM[1],pt.positionM[2]-ew.positionM[2])/1000);}}catch(e){}
 return{stamp:window.UniverseBuild?.stamp||null,phase:window.UniverseLaunchPhase||tel.phase||null,
  mission:{clock:tel.clock||null,phase:tel.phase||null,alt:tel.alt||null,vel:tel.vel||null,down:tel.down||null},
  gp:pt?.guidancePhase||null,moonKm,earthKm,obs,transfer:pt,
  ctx:window.__ctx213||null,heapMB:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null,
  cam:{mode:window.UniverseLaunchCam?.mode?.()||null}};
 }catch(e){return{error:String(e)}}})()`;
export const RESUME_PROBE_EXPR=`(()=>{const u=window.UniverseSimulation||{};
 return{keys:Object.keys(u),setters:Object.keys(u).filter(k=>/restore|inject|setState|loadState|resume/i.test(k))};})()`;
export const MILESTONES=['pad','window-choice','liftoff','side-sep','centre-sep','seco',
 'upper-stage-tli','phasing','final','transfer','arrival','lunar-orbit','return-wait',
 'return-tei','return-coast','earth-entry','drogue','main','splash','float'];
const GP_ORDER={parking:6,'upper-stage-tli':6,'upper-stage-tli-wait':6,phasing:7,final:8,transfer:9,
 arrival:10,'lunar-orbit':11,'return-wait':12,'return-tei-armed':13,'return-tei':13,
 'return-coast':14,'earth-entry':15};
export function passedMilestones(st){const gp=st?.gp||st?.transfer?.guidancePhase;
 const upto=GP_ORDER[gp];if(upto==null)return[];
 return MILESTONES.slice(0,upto+1);}
export function writeCheckpoint(dir,name,st,extra={}){fs.mkdirSync(dir,{recursive:true});
 const rec={v:1,name,savedAt:new Date().toISOString(),passed:passedMilestones(st),state:st,...extra};
 const f=path.join(dir,`checkpoint-${name}.json`);fs.writeFileSync(f,JSON.stringify(rec,null,1));
 const mf=path.join(dir,'checkpoints.json');let all=[];try{all=JSON.parse(fs.readFileSync(mf,'utf8'));}catch{}
 all=all.filter(c=>c.name!==name);all.push({name,file:f,gp:st?.gp||null,moonKm:st?.moonKm??null,
  fuelKg:st?.transfer?.fuelKg??null,elapsedS:st?.transfer?.elapsed??null,passed:rec.passed});
 fs.writeFileSync(mf,JSON.stringify(all,null,1));return f;}
if(process.argv[1]?.endsWith('driver-checkpoint.mjs')){
 console.log('milestones',MILESTONES.join(' -> '));
 console.log('example passedMilestones({gp:"transfer"})',passedMilestones({gp:'transfer'}));
 console.log('resume probe (run in page):',RESUME_PROBE_EXPR);}
