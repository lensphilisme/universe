import * as T from '../lib/three-r180/build/three.module.js';
import assert from 'node:assert/strict';
import '../universe-cabin-hero.js';
const {reflow,measureLayout}=globalThis.UniverseCabinHero;
const stage=new T.Group(),cabin=new T.Group();stage.position.set(16,65,-34);stage.add(cabin);
const material=new T.MeshStandardMaterial();
function group(name){const g=new T.Group();g.name=name;cabin.add(g);return g;}
function box(parent,name,w,h,d,x,y,z){const m=new T.Mesh(new T.BoxGeometry(w,h,d),material);m.name=name;m.position.set(x,y,z);parent.add(m);return m;}
const liner=group('Segmented_curved_cabin_liner');const wall=new T.Mesh(new T.CylinderGeometry(1.55,1.55,2.4,96,1,true),material);wall.position.y=.2;liner.add(wall);
const deck=group('Cabin_deck');box(deck,'deck',2.72,.06,2.68,0,-1.23,0);
for(let i=0;i<4;i++){const seat=group('Seat_0'+(i+1));box(seat,'cushion',.56,.82,.86,i%2?.58:-.58,-.87,i<2?-.48:.73);}
const consoleNode=group('Flight_display_console');box(consoleNode,'V37_sculpted_control_fascia',2.30,.48,.62,0,.10,.95);
stage.updateMatrixWorld(true);
const r=reflow(T,cabin);console.log(JSON.stringify(r));assert.ok(!r.error,r.error);
assert.ok(r.clearances[0]>=.135&&r.clearances[1]>=.215);assert.ok(r.aisle.every(x=>x>=.295));assert.ok(r.consoleWallGap>=.05);assert.ok(r.rayWallGap>=.045);assert.ok(r.consoleWidth<r.before.consoleWidth);assert.ok(r.seatDeckOffsets.every(x=>Math.abs(x-.008)<.0001));assert.ok(r.seatWallGaps.every(x=>Number.isFinite(x)&&x>=.02));
stage.position.set(-330,12,700);stage.rotation.y=.67;stage.updateMatrixWorld(true);
const a=measureLayout(T,cabin);assert.ok(Math.abs(a.consoleWallGap-r.consoleWallGap)<.0001);assert.ok(Math.abs(a.clearances[1]-r.clearances[1])<.0001);assert.ok(Math.abs(a.consoleWidth-r.consoleWidth)<.0001);
console.log('Cabin fitting invariant under translated and rotated vehicle.');
