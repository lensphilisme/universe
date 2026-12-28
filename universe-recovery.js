/* Live recovery in capsule-local metres. This is a reduced-order visual
 * model, not a fabric solver. Reefed drag, line failure and water contact
 * belong to flight physics. Nothing here can deploy or rescue a vehicle. */
(function(root){
'use strict';
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,Number.isFinite(v)?v:a));
const TAU=Math.PI*2;
function state(s){
 if(!s||s.destroyed||s.failure==='impact-destruction')return null;
 const age=Math.max(0,s.waterMotion?.elapsedS??s.contactAgeS??0);
 const water=!!(s.waterMotion||s.waterContact||s.contact?.waterEntry);
 const contact=water||s.surfaceContact||!!s.contact;
 const collapse=contact?clamp(Math.max(s.canopyCollapse||0,s.canopy?.collapse||0,
  1-Math.exp(-Math.max(0,age-.65)/2.5))):0;
 const main=s.canopy?.phase==='main'||s.phase==='main'||s.chuteStatus==='main'||s.mainFraction>0;
 const drogue=!main&&(s.canopy?.phase==='drogue'||s.phase==='drogue'||s.chuteStatus==='drogue'||s.drogueFraction>0);
 const torn=s.chuteStatus==='failed'||s.canopy?.destroyed||s.failure==='parachute-failure';
 const fraction=main?s.mainFraction:s.drogueFraction;
 // Area, not radius, is proportional to reefed CdA. On contact the
 // solver's collapse already affects CdA. Do not multiply it twice.
 const area=clamp(s.canopy?.inflation??(contact&&collapse>0?1:fraction));
 const pressure=clamp(s.canopy?.pressureFactor??1);
 const count=torn||(!main&&!drogue)||area<=0?0:main?4:2;
 if(!water&&!count)return null;
 const east=s.weather?.eastMps??s.windEastMps??0,north=s.weather?.northMps??s.windNorthMps??0;
 const v=Math.abs(s.waterMotion?.initialVerticalSpeedMps??s.impactVerticalMps??s.contactSpeedMps??s.contact?.speedMps??0);
 const q=Math.max(0,s.qPa??s.q??s.canopy?.qPa??0);
 return {count,age,water,contact,collapse,main,q,v,area,pressure,east,north,
  /* visual229c: main radius = CdA canopy D/2 (27.8/2=13.9, entry226
   * CANOPY_DIAMETER_M), was 18% oversize vs drag area;
   * drogue 6.3/2=3.15. Radius follows reefed area, not a pose. */
  radius:((main?(root.UniverseEntryAero?.CANOPY_DIAMETER_M?.main??27.8):(root.UniverseEntryAero?.CANOPY_DIAMETER_M?.drogue??6.3))/2)*Math.sqrt(area*pressure),time:s.t??0,
  mass:s.massKg||s.entryMassKg||9500,slack:clamp(Math.max(s.canopy?.lineSlack||0,collapse))};
}
const sectors=64,rows=13,lines=16,sections=8;
const nCloth=sectors*rows,nCord=lines*2*sections;
function create(T,body,origin,height){
 const anchor=new T.Group();anchor.name='Flight recovery';anchor.position.copy(origin);
 anchor.visible=false;body.add(anchor);
 const fabric=new T.BufferGeometry(),cords=new T.BufferGeometry(),index=[];
 const pos=new T.BufferAttribute(new Float32Array(nCloth*4*3),3);
 const line=new T.BufferAttribute(new Float32Array(nCord*4*3),3);
 const color=new T.BufferAttribute(new Float32Array(pos.count*3),3);
 const weights=[],vectors=[];
 for(let i=0;i<sectors;i++){
  const a=TAU*i/sectors;
  vectors.push({x:Math.cos(a),z:Math.sin(a),fold:.5-.5*Math.cos(16*a)});
 }
 for(let j=0;j<rows;j++){
  const a=.057+1.56*j/(rows-1);
  weights.push({x:Math.sin(a),y:Math.cos(a)});
 }
 for(let k=0;k<4;k++)for(let j=0;j<rows;j++)for(let i=0;i<sectors;i++){
  const b=k*nCloth+j*sectors+i,c=k*nCloth+j*sectors+(i+1)%sectors;
  if(j>0)index.push(b-sectors,c-sectors,b,b,c-sectors,c);
  const hem=j===0||j===rows-1,red=((i>>3)%2===0)!==(j<3);
  const f=(hem?.63:1)*(i%4===0?.69:1);
  color.setXYZ(b,f*(red?.93:.88),f*(red?.104:.86),f*(red?.022:.79));
 }
 pos.setUsage(T.DynamicDrawUsage);line.setUsage(T.DynamicDrawUsage);
 fabric.setAttribute('position',pos);fabric.setAttribute('color',color);fabric.setIndex(index);
 cords.setAttribute('position',line);
 const cloth=new T.Mesh(fabric,new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide,envMapIntensity:.35})); /* visual229c day-side: env 1 blew white gores / tinted shade navy; sun+fill own it */
 const strings=new T.LineSegments(cords,new T.LineBasicMaterial({color:0xdad4bc,opacity:.67,transparent:true,depthWrite:false}));
 cloth.name='Reefed recovery fabric';strings.name='Suspension lines';
 /* root243-entry: canopy cloth is resident structure, not LOD
  * detail. Untagged it entered the detail governor/cold-release
  * set while hidden through ascent/entry, so deployment could be
  * gated or re-uploaded at drogue/main on constrained devices.
  * Inflation/collapse/visibility stay condition-driven in
  * update(); this only stops the budget system owning the canopy. */
 cloth.userData.v60Finish={kind:'structure',region:'dragon',cosmetic:true,entryResident:true};
 cloth.visible=strings.visible=false; /*fix242 laneH: h11 orbit probe showed Suspension lines vis=true in parking orbit; recovery geometry starts hidden and only update() with a real canopy/water state may show it*/
 const objects=[cloth,strings];
 // Use the same wave field, impact ring and hydrostatic solver as the
 // return worker. The wave patch fades to the existing terrain at its edge.
 const D=root.UniverseDragonReturn;
 let water,particles,crown,waveField,entry,age=-1,elapsed=0;
 const particleCount=1152;
 if(D?.createOceanField&&D.writeOceanSurface){
  // A polar patch keeps thin annular impact waves round at low vertex
  // counts. 1081 samples stay inside the worker surface limit of 1089.
  const grid=new T.BufferGeometry(),xy=[0,0,0],tri=[];
  const segments=40;
  for(let row=1;row<=27;row++){
   const radius=row<=16?row*.6:9.6+Math.pow((row-16)/11,1.65)*49;
   for(let j=0;j<segments;j++){
    const theta=TAU*j/segments;
    xy.push(radius*Math.cos(theta),radius*Math.sin(theta),0);
    const k=(row-1)*segments+1,lo=k+j,hi=k+(j+1)%segments;
    if(row===1)tri.push(0,lo,hi);
    else tri.push(lo-segments,lo,hi,lo-segments,hi,hi-segments);
   }
  }
  grid.setAttribute('position',new T.Float32BufferAttribute(xy,3).setUsage(T.DynamicDrawUsage));
  grid.setAttribute('normal',new T.BufferAttribute(new Float32Array(xy.length),3).setUsage(T.DynamicDrawUsage));
  grid.setIndex(tri);
  const col=new Float32Array(grid.attributes.position.count*4);
  grid.setAttribute('color',new T.BufferAttribute(col,4));
  water=new T.Mesh(grid,new T.MeshStandardMaterial({vertexColors:true,roughness:.24,metalness:.12,transparent:true,depthWrite:false}));
  water.name='Impact waves';water.rotation.x=-Math.PI/2;water.renderOrder=2;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(particleCount*3),3).setUsage(T.DynamicDrawUsage));
  particles=new T.Points(g,new T.PointsMaterial({color:0xe0f4ff,size:.065,opacity:.78,transparent:true,depthWrite:false}));
  particles.name='Impact droplets';particles.renderOrder=5;
  // Broken sheet of water, launched by the same impact as the droplets.
  const cg=new T.BufferGeometry(),idx=[];
  cg.setAttribute('position',new T.BufferAttribute(new Float32Array(128*6*3),3).setUsage(T.DynamicDrawUsage));
  cg.setAttribute('color',new T.BufferAttribute(new Float32Array(128*6*4),4).setUsage(T.DynamicDrawUsage));
  for(let i=0;i<128;i++)for(let j=0;j<5;j++){
   const l=i*6+j,r=((i+1)%128)*6+j;
   idx.push(l,r,l+1,r,r+1,l+1);
  }
  cg.setIndex(idx);
  crown=new T.Mesh(cg,new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,vertexColors:true,depthWrite:false}));
  crown.material.forceSinglePass=true;crown.renderOrder=4;crown.name='Breaking water';
  water.userData.v60Finish={kind:'structure',region:'dragon',cosmetic:true,entryResident:true}; /* root243-entry resident splash surface */
  crown.userData.v60Finish={kind:'structure',region:'dragon',cosmetic:true,entryResident:true}; /* root243-entry resident */
  for(const m of [water,particles,crown])m.frustumCulled=false;
  objects.push(water,particles,crown);
 }
 for(const o of objects){o.frustumCulled=false;anchor.add(o);}
 const disturbance={verticalSpeedMps:0},surface={},out={count:0,water:false,spray:0,slack:0,heave:0,tiltX:0,tiltZ:0,extentRadiusM:0,topM:0,main:false,collapse:0};
 function sea(s,h){
  if(!water)return 0;
  if(!h.water){age=-1;entry=null;water.visible=particles.visible=crown.visible=false;return 0;}
  const a=h.age;
  if(age<0||a<age){
   const heading=Math.atan2(h.north,h.east);
   const ocean={waves:[{amplitudeM:.115+.012*Math.min(16,Math.hypot(h.east,h.north)),periodS:5.8,headingRad:heading},
    {amplitudeM:.067,periodS:3.4,headingRad:heading+1.37,phaseRad:1.36}]};
   waveField=D.createOceanField(ocean);
   entry=s.waterMotion?null:D.createWaterEntry(h.v,h.mass,{durationS:20,ocean});
   elapsed=0;
  }
  age=a;
  if(entry&&elapsed<20){entry.advance(Math.min(20,a)-elapsed);elapsed=Math.min(20,a);}
  const w=s.waterMotion||entry?.report();
  waveField.sampleInto(surface,0,0,a);
  const draft=w?.flotation?.equilibriumDraftM;
  const depth=a>20&&draft!=null&&!s.waterMotion?draft-surface.heightM:w?.finalDepthBelowContactM||0;
  // The return-worker path already applies heave/roll. The continuous
  // surface pin uses this local displacement relative to its contact datum.
  out.heave=s.waterMotion?0:height*.48-depth;
  out.tiltX=s.waterMotion?0:clamp(w?.rotation?.tiltNorthRad||0,-.3,.3);
  out.tiltZ=s.waterMotion?0:clamp(w?.rotation?.tiltEastRad||0,-.3,.3);
  const g=water.geometry.attributes,p=g.position.array,c=g.color;
  disturbance.verticalSpeedMps=h.v;
  D.writeOceanSurface(waveField,p,g.normal.array,0,0,a,disturbance);
  for(let i=0;i<c.count;i++){
   const r=Math.hypot(p[i*3],p[i*3+1]);
   const foam=clamp(.092*h.v)*Math.exp(-.9*Math.abs(r-2-2.5*a)-a*.37)*(.7+.3*Math.sin(i*72.617));
   const ripple=.033*Math.sin(3.55*p[i*3]+1.1*p[i*3+1]+a*2)*Math.cos(2.8*p[i*3+1]-a*2.5);
   p[i*3+2]+=ripple;
   g.normal.array[i*3]+=ripple*2.5;
   c.setXYZW(i,.013+.81*foam,.067+.82*foam,.103+.86*foam,clamp((49-r)/16));
  }
  water.position.y=depth;water.visible=true;
  g.position.needsUpdate=g.normal.needsUpdate=c.needsUpdate=true;
  const spray=root.UniverseEntryAero.splashState({water:true,impactSpeedMps:h.v,massKg:h.mass,contactAgeS:a});
  const v=Math.min(24,Math.sqrt(2*9.81*spray.sprayHeightM)*Math.exp(Math.min(a,6)/5.6));
  const count=Math.min(particleCount,Math.ceil(spray.sprayRate*17));
  const peak=Math.max(0,.7*v*a-4.905*a*a);
  crown.visible=peak>0&&h.v>0;
  if(crown.visible){
   const cp=crown.geometry.attributes.position,cc=crown.geometry.attributes.color;
   for(let i=0;i<128;i++){
    const th=i*TAU/128,fold=.74+.16*Math.sin(7*th+a)+.1*Math.sin(15*th-a*2);
    const jag=.55+.45*Math.sin(i*672.43);
    for(let j=0;j<6;j++){
     const u=j/5,R=1.72+Math.min(9,h.v)*a*.38*fold+u*u*peak*.47;
     const rise=peak*u*fold*(.5+.5*jag),id=i*6+j;
     cp.setXYZ(id,R*Math.cos(th)+h.east*a*a*.063*u,depth+rise-.15*(1-u),R*Math.sin(th)-h.north*a*a*.063*u);
     cc.setXYZW(id,.55+u*.35,.75+u*.21,.85+u*.15,
      clamp(peak*1.6)*(.41+.59*jag)*(1-u*u)*(.52+.39*Math.sin(th*23+u*5+a*4)));
    }
   }
   cp.needsUpdate=cc.needsUpdate=true;
  }
  let n=0;
  const points=particles.geometry.attributes.position;
  if(a<6)for(let i=0;i<count;i++){
   const t=a-.28*((i*31)%101)/101;
   if(t<=0)continue;
   const rise=v*(.28+.72*((i*71)%263)/263);
   const y=rise*t-4.905*t*t;
   if(y<0)continue;
   const angle=i*2.39996323,rad=1.62+(spray.radiusM*(.22+.63*((i*29)%83)/83))*t;
   points.setXYZ(n++,Math.cos(angle)*rad+h.east*t*t*.085,depth+y,Math.sin(angle)*rad-h.north*t*t*.085);
  }
  particles.visible=n>0;particles.geometry.setDrawRange(0,n);
  if(n)points.needsUpdate=true;
  out.spray=n;
  return depth+surface.heightM;
 }
 function update(snapshot){
  const h=state(snapshot);out.count=out.spray=out.heave=out.tiltX=out.tiltZ=out.slack=0;out.water=false;out.extentRadiusM=0;out.topM=0;out.main=false;out.collapse=0;
  anchor.visible=!!h;
  if(!h){age=-1;entry=null;cloth.visible=strings.visible=false;
   if(water)water.visible=particles.visible=crown.visible=false;return out;} /*fix242 laneH no canopy/water state in flight = no lines/cloth/water, regardless of stale flags*/
  out.water=h.water;out.slack=h.slack;out.count=h.count;out.main=h.main;out.collapse=h.collapse;
  const level=sea(snapshot,h);
  cloth.visible=strings.visible=h.count>0;
  if(!h.count)return out;
  const t=h.time,c=h.collapse,open=1-c;
  const drag=h.q/(h.q+(h.main?35:1000));
  const load=Math.sqrt(h.area)*(.76+.24*drag),r=h.radius;
  const lineLength=h.main?42:13;
  const taut=clamp(.28+load*.97),lift=lineLength*taut;
  for(let k=0;k<h.count;k++){
   /* integrate229 drogue pose: fixed 4 slots — drogues fly slots
    * 0/2 and continue as mains there; slots 1/3 mortar in over
    * the first 15% of main reef instead of popping in full-size
    * at a jumped angle (count-based angle moved every canopy). */
   const slot=h.main?k:k*2;
   const mortar=h.main&&slot%2===1?clamp(h.area/.15):1;
   const a=TAU*(slot+.125)/4,ex=Math.cos(a),ez=Math.sin(a);
   // Wind loads act across the canopy, with a phase lag along each gore.
   const cross=clamp((h.east*ez+h.north*ex)/16,-1,1)*open;
   const flutter=Math.sin(t*2.2+k*5.5)+cross*.46*Math.sin(t*3.1+k);
   const radius=r*mortar*(1+.027*flutter*drag)*(1-.54*c);
   const width=radius*1.49+1.3+lift*.36*c;
   const x=ex*width+Math.sin(t*.72+k)*lift*.055*open+clamp(h.east*.3,-4,4);
   const z=ez*width+Math.cos(t*.61+k)*lift*.05*open-clamp(h.north*.3,-4,4);
   const base=Math.max(level+.09,level+(height+lift-level)*open*open);
   for(let j=0;j<rows;j++){
    const w=weights[j];
    for(let i=0;i<sectors;i++){
     const v=vectors[i],id=k*nCloth+j*sectors+i;
     const wrinkle=Math.sin(t*2.6+i*TAU*5/sectors+j*.48+k+cross*(v.x-v.z));
     const crease=Math.sin(i*TAU*7/sectors+1.7*k+.29*j+t*.51);
     const ring=radius*w.x*(.956+.055*v.fold+.013*wrinkle+c*(.105*crease+.05*wrinkle));
     const y=base+radius*(w.y*(.63+.04*v.fold)*open+.012*wrinkle+.095*cross*(v.x*ez-v.z*ex)+.07*open*(v.x*ex+v.z*ez));
     pos.setXYZ(id,x+v.x*ring,Math.max(level+.025,y)+c*(.37+.31*crease+.09*wrinkle),z+v.z*ring*(1-c*.38));
    }
   }
   for(let i=0;i<lines;i++){
    const id=(k+1)*nCloth-sectors+i*(sectors/lines),toX=pos.getX(id),toY=pos.getY(id),toZ=pos.getZ(id);
    const fromX=ex*.85,fromY=height*.68,fromZ=ez*.85;
    for(let j=0;j<sections*2;j++){
     const u=Math.floor((j+1)/2)/sections;
     const sag=(.12+h.slack*lineLength*.34)*4*u*(1-u);
     const y=Math.max(level+.015,fromY+(toY-fromY)*u-sag);
     const curl=Math.sin(u*TAU+i*.17)*sag*.35;
     line.setXYZ((k*lines+i)*sections*2+j,fromX+(toX-fromX)*u+ez*curl,y,fromZ+(toZ-fromZ)*u-ex*curl);
    }
   }
  }
  /* root275 canopy extent for camera framing: the flown cluster
   * is ~72 m across and ~50 m tall under mains (canopy centres
   * width=radius*1.49+1.3 from the axis, plus canopy radius;
   * top = line lift + canopy crown), ~18 m across under
   * drogues, shrinking as collapse spreads the cloth on the
   * water. Report the real extent so the camera frames the
   * subject that exists, not a fixed lift guess. */
  {const _rEff=r*(1-.54*c),_wEff=_rEff*1.49+1.3+lift*.36*c;
   out.extentRadiusM=_wEff+_rEff;
   out.topM=Math.max(level+.09,level+(height+lift-level)*open*open)+
    _rEff*.63*open;}
  fabric.setDrawRange(0,h.count*sectors*(rows-1)*6);cords.setDrawRange(0,h.count*nCord);
  pos.needsUpdate=line.needsUpdate=true;fabric.computeVertexNormals();
  return out;
 }
 return {anchor,objects,update,report:()=>out};
}
const api={state,create};
root.UniverseRecovery=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
