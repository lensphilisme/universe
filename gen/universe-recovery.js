


(function(root){
'use strict';
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,Number.isFinite(v)?v:a));
const TAU=Math.PI*2;













function lineLight304(o){
 const m=moonlight303(o);
 return m.day+m.night*(.06+.50*m.level);}





function clothLight305(o){
 const m=moonlight303(o);
 return m.day+m.night*(.04+.50*m.level);}
function moonlight303(o){
 o=o||{};
 const day=Number.isFinite(o.daylight01)?clamp(o.daylight01):
  Number.isFinite(o.sunDotUp)?clamp((o.sunDotUp+.12)/.35):1;
 const night=1-day;
 const sinAlt=Number.isFinite(o.moonDotUp)?o.moonDotUp:null;
 const illum=Number.isFinite(o.moonIllum)?clamp(o.moonIllum):null;
 const level=(sinAlt!=null&&illum!=null&&sinAlt>0&&illum>0)?
  illum*Math.min(1,sinAlt)*night:0;
 return {day,night,sinAlt,illum,level,
  moonAltDeg:sinAlt==null?null:Math.asin(clamp(sinAlt,-1,1))*180/Math.PI,
  sunAltDeg:Number.isFinite(o.sunDotUp)?
   Math.asin(clamp(o.sunDotUp,-1,1))*180/Math.PI:null};}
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


 const area=clamp(s.canopy?.inflation??(contact&&collapse>0?1:fraction));
 const pressure=clamp(s.canopy?.pressureFactor??1);
 const count=torn||(!main&&!drogue)||area<=0?0:main?4:2;
 if(!water&&!count)return null;
 const east=s.weather?.eastMps??s.windEastMps??0,north=s.weather?.northMps??s.windNorthMps??0;
 const v=Math.abs(s.waterMotion?.initialVerticalSpeedMps??s.impactVerticalMps??s.contactSpeedMps??s.contact?.speedMps??0);
 const q=Math.max(0,s.qPa??s.q??s.canopy?.qPa??0);
 return {count,age,water,contact,collapse,main,q,v,area,pressure,east,north,daylight01:Number.isFinite(s.daylight01)?s.daylight01:null,sunDotUp:Number.isFinite(s.sunDotUp)?s.sunDotUp:null,




  moonDotUp:Number.isFinite(s.moonDotUp)?s.moonDotUp:
   Number.isFinite(root.__splashLight303?.moonDotUp)?root.__splashLight303.moonDotUp:null,
  moonIllum:Number.isFinite(s.moonIllum)?s.moonIllum:
   Number.isFinite(root.__splashLight303?.moonIllum)?root.__splashLight303.moonIllum:null,



  radius:((main?(root.UniverseEntryAero?.CANOPY_DIAMETER_M?.main??27.8):(root.UniverseEntryAero?.CANOPY_DIAMETER_M?.drogue??6.3))/2)*Math.sqrt(area*pressure),time:s.t??0,
  mass:s.massKg||s.entryMassKg||9500,slack:clamp(Math.max(s.canopy?.lineSlack||0,collapse)),





  floating:!!(water&&s.floating!==false&&contact),
  draftM:[s.waterMotion?.flotation?.equilibriumDraftM,
   s.flotation302?.equilibriumDraftM,
   s.contact?.waterEntry?.flotation?.equilibriumDraftM]
   .find(Number.isFinite)??null,
  spread:water?1+.16*(1-Math.exp(-Math.max(0,age-3)/28)):1};
}

















function geometry(h,height,level=0){












 const c=h.collapse,open=1-c,drag=h.q/(h.q+(h.main?35:1000)),
  load=Math.sqrt(h.area)*(.76+.24*drag),lineLength=h.main?42:13,
  lift=lineLength*clamp(.28+load*.97),
  crossMax=Math.min(1,Math.hypot(h.east,h.north)/16)*open,
  flutterR=h.radius*(1+.027*(1+.46*crossMax)*drag),
  clothRadiusM=flutterR*(1-.70*c)*(1+((h.spread||1)-1)*c),
  ringFactor=1.024+.155*c+.22*c,s=c*c*(3-2*c),
  centreWidthM=(1-s)*(flutterR*1.49+1.3)+s*(1.85+clothRadiusM*.72),
  offsetM=Math.hypot(lift*.055*open+Math.abs(clamp(h.east*.3,-4,4))*(1-.75*c),
   lift*.05*open+Math.abs(clamp(h.north*.3,-4,4))*(1-.75*c)),
  clothExtentRadiusM=centreWidthM*(1+.08*c)+clothRadiusM*ringFactor+offsetM,
  crownLiftM=clothRadiusM*(.012+
   Math.sqrt((.07*open)**2+(.095*crossMax)**2)),
  hemM=Math.max(level+.09,level+(height+lift-level)*open*open),
  topM=hemM+clothRadiusM*.67*open+crownLiftM+
   c*(h.water?.42:.72),
  extentRadiusM=clothExtentRadiusM;
 return{count:h.count,main:h.main,collapse:c,hemM,topM,extentRadiusM,
  clothExtentRadiusM,centreWidthM,clothRadiusM,offsetM,crownLiftM,lift};
}





















function frameNeedM(report,opts={}){
 if(!report||!report.count)return 0;
 const fovDeg=opts.fovDeg>0?opts.fovDeg:60,
  aspect=opts.aspect>0?opts.aspect:1,
  upU=clamp(opts.upDotU||0,-1,1),e2U=Math.sqrt(Math.max(0,1-upU*upU)),
  targetFrac=opts.targetFrac??.42,margin=opts.margin??1.04,
  capsuleR=opts.capsuleRadiusM??1.85,
  topM=report.topM>0?report.topM:(report.count===4?50:16),
  hemM=report.hemM>0?report.hemM:topM*.8,
  targetY=topM*targetFrac,tanV=Math.tan(fovDeg*Math.PI/360),
  tanH=tanV*aspect,c=clamp(report.collapse||0),open=1-c;
 let need=0;
 const fit=(dy,R)=>{need=Math.max(need,
  dy*upU+Math.hypot(R*e2U,R/tanH),
  dy*upU+R*e2U+Math.abs(dy*e2U-R*upU)/tanV,
  dy*upU-R*e2U+Math.abs(dy*e2U+R*upU)/tanV);};
 fit(-targetY,capsuleR);
 fit(Math.min(4,topM)-targetY,capsuleR);
 if(report.clothRadiusM>0&&report.clothExtentRadiusM>0){
  const scale=report.extentRadiusM/report.clothExtentRadiusM,
   rF=report.clothRadiusM,ringFactor=1.024+.155*c,
   base=(report.centreWidthM||0)+(report.offsetM||0),
   crown=report.crownLiftM||0;
  for(let j=0;j<13;j++){
   const a=.057+1.56*j/12;
   fit(hemM+rF*Math.cos(a)*.67*open+crown+c*.77-targetY,
    scale*(base+rF*Math.sin(a)*ringFactor));
  }
  fit(hemM-rF*(.031*open+.012)-targetY,scale*report.clothExtentRadiusM);
  fit(topM-targetY,scale*(base+rF*.057*ringFactor));
 }else{
  const R=report.extentRadiusM>0?report.extentRadiusM:
   (report.count===4?36:9);
  fit(hemM-targetY,R);fit((hemM+topM)/2-targetY,R*.92);
  fit(topM-targetY,R*.55);
 }
 return Math.max(0,need)*margin;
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
 const cloth=new T.Mesh(fabric,new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide,envMapIntensity:.35}));
 const strings=new T.LineSegments(cords,new T.LineBasicMaterial({color:0xdad4bc,opacity:.67,transparent:true,depthWrite:false}));
 const lineBase304=strings.material.color?.clone?strings.material.color.clone():null;
 cloth.name='Reefed recovery fabric';strings.name='Suspension lines';






 cloth.userData.v60Finish={kind:'structure',region:'dragon',cosmetic:true,entryResident:true};
 cloth.visible=strings.visible=false;
 const objects=[cloth,strings];


 const D=root.UniverseDragonReturn;
 let water,particles,crown,waveField,entry,age=-1,elapsed=0;
 const particleCount=1152;
 if(D?.createOceanField&&D.writeOceanSurface){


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
  water=new T.Mesh(grid,new T.MeshStandardMaterial({vertexColors:true,roughness:.24,metalness:.12,transparent:true,depthWrite:false,emissive:new T.Color(0x0a1626),emissiveIntensity:0}));
  water.name='Impact waves';water.rotation.x=-Math.PI/2;water.renderOrder=2;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(particleCount*3),3).setUsage(T.DynamicDrawUsage));
  particles=new T.Points(g,new T.PointsMaterial({color:0xe0f4ff,size:.065,opacity:.78,transparent:true,depthWrite:false}));
  particles.name='Impact droplets';particles.renderOrder=5;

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
  water.userData.v60Finish={kind:'structure',region:'dragon',cosmetic:true,entryResident:true};
  crown.userData.v60Finish={kind:'structure',region:'dragon',cosmetic:true,entryResident:true};
  for(const m of [water,particles,crown])m.frustumCulled=false;
  objects.push(water,particles,crown);
 }
 for(const o of objects){o.frustumCulled=false;anchor.add(o);}
 const disturbance={verticalSpeedMps:0},surface={},out={count:0,water:false,spray:0,slack:0,heave:0,tiltX:0,tiltZ:0,extentRadiusM:0,clothExtentRadiusM:0,centreWidthM:0,clothRadiusM:0,offsetM:0,crownLiftM:0,topM:0,hemM:0,main:false,collapse:0,moonlight303:null,contactAgeS:0,floating:false,slackM:0,draftM:null,freeboardM:null,heaveM:0,waterLevelM:null,sprayPeakM:0,spread304:1};
 function sea(s,h){
  if(!water)return 0;
  if(!h.water){age=-1;entry=null;water.visible=particles.visible=crown.visible=false;return 0;}
  const a=h.age;




  const _ml303=moonlight303(h);
  out.moonlight303={sunAltDeg:_ml303.sunAltDeg,moonAltDeg:_ml303.moonAltDeg,
   moonPhaseIllum:_ml303.illum,moonlightLevel:_ml303.level,
   daylight01:_ml303.day};
  const _spray303=_ml303.day+_ml303.night*(.05+.45*_ml303.level);
  if(water.material.emissiveIntensity!==undefined)
   water.material.emissiveIntensity=_ml303.night*(.02+.55*_ml303.level);
  if(particles.material.color?.setRGB)
   particles.material.color.setRGB(.878*_spray303,.957*_spray303,_spray303);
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


  out.heave=s.waterMotion?0:height*.48-depth;





  out.draftM=draft??h.draftM??null;
  out.freeboardM=out.draftM!=null?height-out.draftM:null;
  out.heaveM=surface.heightM||0;
  out.waterLevelM=depth+surface.heightM;
  out.tiltX=clamp(w?.rotation?.tiltNorthRad??-(surface.slopeNorth||0)*.6,-.3,.3);
  out.tiltZ=clamp(w?.rotation?.tiltEastRad??-(surface.slopeEast||0)*.6,-.3,.3);
  const g=water.geometry.attributes,p=g.position.array,c=g.color;
  disturbance.verticalSpeedMps=h.v;
  D.writeOceanSurface(waveField,p,g.normal.array,0,0,a,disturbance);
  for(let i=0;i<c.count;i++){
   const r=Math.hypot(p[i*3],p[i*3+1]);






   const ring305=h.floating?.16*Math.exp(-Math.pow((r-2.25)/.42,2))*
    (.55+.45*Math.sin(Math.atan2(p[i*3+1],p[i*3])*9+a*.7+i))*.5+
    .10*Math.exp(-Math.pow((r-2.0)/.25,2)):0;
   const foam=Math.min(1,clamp(.092*h.v)*Math.exp(-.9*Math.abs(r-2-2.5*a)-a*.37)*(.7+.3*Math.sin(i*72.617))+ring305);
   const ripple=.033*Math.sin(3.55*p[i*3]+1.1*p[i*3+1]+a*2)*Math.cos(2.8*p[i*3+1]-a*2.5);
   p[i*3+2]+=ripple;
   g.normal.array[i*3]+=ripple*2.5;
   c.setXYZW(i,(.013+.81*foam)*_spray303,(.067+.82*foam)*_spray303,(.103+.86*foam)*_spray303,clamp((49-r)/16));
  }
  water.position.y=depth;water.visible=true;
  g.position.needsUpdate=g.normal.needsUpdate=c.needsUpdate=true;
  const spray=root.UniverseEntryAero.splashState({water:true,impactSpeedMps:h.v,massKg:h.mass,contactAgeS:a});
  const v=Math.min(24,Math.sqrt(2*9.81*spray.sprayHeightM)*Math.exp(Math.min(a,6)/5.6));
  const count=Math.min(particleCount,Math.ceil(spray.sprayRate*17));
  const peak=Math.max(0,.7*v*a-4.905*a*a);
  out.sprayPeakM=peak;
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
     cc.setXYZW(id,(.55+u*.35)*_spray303,(.75+u*.21)*_spray303,(.85+u*.15)*_spray303,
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
  const h=state(snapshot);out.count=out.spray=out.heave=out.tiltX=out.tiltZ=out.slack=0;out.water=false;out.extentRadiusM=0;out.clothExtentRadiusM=0;out.centreWidthM=0;out.clothRadiusM=0;out.offsetM=0;out.crownLiftM=0;out.topM=0;out.hemM=0;out.main=false;out.collapse=0;
  out.contactAgeS=0;out.floating=false;out.slackM=0;out.draftM=null;out.freeboardM=null;out.heaveM=0;out.waterLevelM=null;out.sprayPeakM=0;out.spread304=1;
  anchor.visible=!!h;
  if(!h){age=-1;entry=null;cloth.visible=strings.visible=false;
   if(water)water.visible=particles.visible=crown.visible=false;return out;}
  out.water=h.water;out.slack=h.slack;out.count=h.count;out.main=h.main;out.collapse=h.collapse;
  out.contactAgeS=h.age;out.floating=h.floating;out.spread304=h.spread;
  out.draftM=h.water?h.draftM:null;
  out.freeboardM=out.draftM!=null?height-out.draftM:null;
  root.__recovery304=out;
  {const _ml304=moonlight303(h);
   out.moonlight303={sunAltDeg:_ml304.sunAltDeg,moonAltDeg:_ml304.moonAltDeg,
    moonPhaseIllum:_ml304.illum,moonlightLevel:_ml304.level,
    daylight01:_ml304.day};
   if(lineBase304&&strings.material.color?.copy)
    strings.material.color.copy(lineBase304).multiplyScalar(lineLight304(h));






   if(Number.isFinite(strings.material.opacity))
    strings.material.opacity=.67*Math.sqrt(lineLight304(h));
   if(Number.isFinite(cloth.material.envMapIntensity))
    cloth.material.envMapIntensity=.35*clothLight305(h);
   if(cloth.material.color?.setScalar)
    cloth.material.color.setScalar(1-h.collapse*(h.water?.30:.08));}
  const level=sea(snapshot,h);
  cloth.visible=strings.visible=h.count>0;
  if(!h.count)return out;
  const t=h.time,c=h.collapse,open=1-c;
  const drag=h.q/(h.q+(h.main?35:1000));
  const load=Math.sqrt(h.area)*(.76+.24*drag),r=h.radius;
  const lineLength=h.main?42:13;
  const taut=clamp(.28+load*.97),lift=lineLength*taut;
  for(let k=0;k<h.count;k++){




   const slot=h.main?k:k*2;
   const mortar=h.main&&slot%2===1?clamp(h.area/.15):1;




   const _drift305=[-.20,.13,-.09,.24][slot]||0,
    _width305=[1,.86,1.08,.93][slot]||1,
    a=TAU*(slot+.125)/4+_drift305*c,ex=Math.cos(a),ez=Math.sin(a);

   const cross=clamp((h.east*ez+h.north*ex)/16,-1,1)*open;
   const flutter=Math.sin(t*2.2+k*5.5)+cross*.46*Math.sin(t*3.1+k);
   const flutterR=r*mortar*(1+.027*flutter*drag);
   const radius=flutterR*(1-.70*c)*(1+(h.spread-1)*c);
   const _s304=c*c*(3-2*c);
   const width=((1-_s304)*(flutterR*1.49+1.3)+_s304*(1.85+radius*.72))*
    (1+(_width305-1)*_s304);
   const x=ex*width+Math.sin(t*.72+k)*lift*.055*open+clamp(h.east*.3,-4,4)*(1-.75*c);
   const z=ez*width+Math.cos(t*.61+k)*lift*.05*open-clamp(h.north*.3,-4,4)*(1-.75*c);
   const base=Math.max(level+.09,level+(height+lift-level)*open*open);
   for(let j=0;j<rows;j++){
    const w=weights[j];
    for(let i=0;i<sectors;i++){
     const v=vectors[i],id=k*nCloth+j*sectors+i;
     const wrinkle=Math.sin(t*2.6+i*TAU*5/sectors+j*.48+k+cross*(v.x-v.z));
     const crease=Math.sin(i*TAU*7/sectors+1.7*k+.29*j+t*.51);
     const _th305=Math.atan2(v.z,v.x);
     const ring=radius*w.x*(.956+.055*v.fold+.013*wrinkle+c*(.105*crease+.05*wrinkle
      +.14*Math.sin(3*_th305+2.1*k)+.08*Math.sin(7*_th305-1.3*k+j*.4)));
     const y=base+radius*(w.y*(.63+.04*v.fold)*open+.012*wrinkle+.095*cross*(v.x*ez-v.z*ex)+.07*open*(v.x*ex+v.z*ez));





     let vx=x+v.x*ring,vz=z+v.z*ring*(1-c*.38);
     let vy=Math.max(level+.025,y)+c*(h.water?.16+.16*crease+.05*wrinkle
      +.16*Math.sin(5*_th305+1.7*k+j*.6):.34+.24*crease+.07*wrinkle);
     if(h.water&&c>0)vy+=c*(.045*Math.sin(vx*.55+vz*.38-h.age*1.08)+.03*Math.sin(vz*.83-vx*.31-h.age*1.85));



     vy=Math.max(level+(h.water?.005:.02),vy);
     if(c>.35&&vy<height){const _d304=Math.hypot(vx,vz);
      if(_d304<1.95&&_d304>1e-6){vx*=1.95/_d304;vz*=1.95/_d304;}}
     pos.setXYZ(id,vx,vy,vz);
    }
   }
   for(let i=0;i<lines;i++){
    const id=(k+1)*nCloth-sectors+i*(sectors/lines),toX=pos.getX(id),toY=pos.getY(id),toZ=pos.getZ(id);
    const fromX=ex*.85,fromY=height*.68,fromZ=ez*.85;
    const sagMax=.12+h.slack*lineLength*.34;
    if(sagMax>out.slackM)out.slackM=sagMax;
    for(let j=0;j<sections*2;j++){
     const u=Math.floor((j+1)/2)/sections;
     const sag=sagMax*4*u*(1-u);




     const yTaut=Math.max(level+.015,fromY+(toY-fromY)*u-sag);
     const yDrape=Math.max(level+.015,level+.015+
      (fromY-level)*Math.exp(-u*7)+(toY-level)*u*u);
     const y=yTaut+(yDrape-yTaut)*c;
     const curl=Math.sin(u*TAU+i*.17)*Math.min(1.1,sag*.18);
     let lx=fromX+(toX-fromX)*u+ez*curl,lz=fromZ+(toZ-fromZ)*u-ex*curl;
     if(c>.35&&y<height){const _d304=Math.hypot(lx,lz);
      if(_d304<1.92&&_d304>1e-6){lx*=1.92/_d304;lz*=1.92/_d304;}}
     line.setXYZ((k*lines+i)*sections*2+j,lx,y,lz);
    }
   }
  }




  {const g=geometry(h,height,level);
   out.extentRadiusM=g.extentRadiusM;
   out.clothExtentRadiusM=g.clothExtentRadiusM;
   out.centreWidthM=g.centreWidthM;out.clothRadiusM=g.clothRadiusM;
   out.offsetM=g.offsetM;out.crownLiftM=g.crownLiftM;
   out.hemM=g.hemM;out.topM=g.topM;}
  fabric.setDrawRange(0,h.count*sectors*(rows-1)*6);cords.setDrawRange(0,h.count*nCord);
  pos.needsUpdate=line.needsUpdate=true;fabric.computeVertexNormals();
  return out;
 }
 return {anchor,objects,update,report:()=>out};
}



function extentOf(snapshot,height=4){
 const h=state(snapshot);
 if(!h||!h.count)return{count:0,extentRadiusM:0,clothExtentRadiusM:0,
  centreWidthM:0,clothRadiusM:0,offsetM:0,crownLiftM:0,topM:0,hemM:0,
  main:false,collapse:0};
 return geometry(h,height,0);
}
const api={state,create,extentOf,frameNeedM,geometry,moonlight303,lineLight304,clothLight305};
root.UniverseRecovery=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
