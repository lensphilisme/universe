// Conditions for offline CFD preparation only. Do not use this output as
// computed flow, measured capsule data, or a replacement flight force table.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),D=require('../universe-dragon-return.js');
const out=process.argv[2]||'dragon-cfd-conditions';
const R=D.R+200000,initial={position:[R,0,0],velocity:[0,Math.sqrt(D.MU/R),0]};
const bounds=[85,80,75,70,65,60,55,50,45,40,35,30];
const levels=[[0,288.15],[11,216.65],[20,216.65],[32,228.65],[47,270.65],[51,270.65],[71,214.65],[84.852,186.946]];
function temperature(h){
 const z=6356766*h/(6356766+h)/1000;
 for(let i=1;i<levels.length;i++)if(z<=levels[i][0]){
  const [a,x]=levels[i-1],[b,y]=levels[i];return x+(y-x)*(z-a)/(b-a);
 }
 return null;
}
function condition(s,label){
 const h=s.altitude,rho=D.density(h)*s.densityScale,T=temperature(h);
 // Upstream ambient gas is assumed calorically perfect for case input
 // selection only. Behind the shock, NEMO computes nonequilibrium states.
 const p=T===null?null:rho*287.05287*T,mu=T===null?null:1.458e-6*T**1.5/(T+110.4);
 const lambda=p===null?null:mu/p*Math.sqrt(Math.PI*287.05287*T/2);
 return {label,timeS:s.t,altitudeM:h,speedMps:s.speedRel,densityKgM3:rho,temperatureK:T,pressurePa:p,mach:T===null?null:s.speedRel/Math.sqrt(1.4*287.05287*T),
  knudsenBasedOn1p8m:lambda===null?null:lambda/1.8,continuumScreen:lambda!==null&&lambda/1.8<=.01,
  bankDeg:s.bank,flightPathAngleDeg:s.flightPathAngleDeg,trajectoryHeatProxyWm2:s.heatWm2,trajectoryHeatLoadProxyJm2:s.heatLoadJm2,wallTemperatureProxyK:s.temperatureK};
}
const profiles={};
for(const profile of ['shallow','nominal','steep']){
 const m=D.create(initial,{profile});
 let previous=m.snapshot(),peak=previous,cases=[];
 const pending=new Set(bounds);
 for(let i=0;i<36000&&!m.done;i++){
  const s=m.step(.5);
  if(s.heatWm2>peak.heatWm2)peak=s;
  for(const km of pending)if(previous.altitude>km*1000&&s.altitude<=km*1000){cases.push(condition(s,km+'km descending'));pending.delete(km);}
  previous=s;
 }
 cases.push(condition(peak,'maximum trajectory heating proxy'));
 assert.ok(cases.every(s=>s.speedMps>=0&&s.densityKgM3>0));
 profiles[profile]={cases,terminalPhase:previous.phase,terminalFailure:previous.failure,completed:previous.done};
}
const result={schemaVersion:1,source:'UniverseDragonReturn educational trajectory',sourceSHA256:createHash('sha256').update(readFileSync(new URL('../universe-dragon-return.js',import.meta.url))).digest('hex'),
 initial,units:'SI',ambientCompositionMassFractions:{N2:.77,O2:.23},assumptions:'US Standard Atmosphere geopotential temperature approximation below 86 km; density from current simulator; no trajectory calibration, local rarefaction or ionization analysis',
 approvedForFlightForces:false,validatedCFD:false,profiles};
mkdirSync(out,{recursive:true});writeFileSync(out+'/conditions.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
