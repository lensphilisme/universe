/* Cabin-only visual refinement. Original V60 layout, screen artwork, animation
 * and simulation remain intact. Added details are decorative, not certified hardware. */
(function(root){'use strict';
const VIEWS=['pilot','aisle','beauty','rear-to-front','overhead','seats','console'];
const cabinName='Falcon9Crew_DragonCabin_Interior_V4';
function classification(name,mat=''){
 const n=name.toLowerCase(),m=mat.toLowerCase();
 if(/legend|indicator|emissive|decal|logo|pinstripe|patch|astronaut|visor|facial/.test(n))return null;
 if(/display_\d+_glass|screen_glass/.test(n))return 'displayGlass';
 if(/clear_curved_glass|window.*glass|porthole.*glass|glazing/.test(n))return 'windowGlass';
 if(/display_\d+_(?:screen|surface|face|image|lcd)|screen_surface|display_surface/.test(n))return 'displaySurface';
 if(/stitch|upholstery_seam|edge_piping/.test(n))return 'stitch';
 if(/webbing|restraint.*strap|harness.*strap/.test(n))return 'webbing';
 if(/headrest|seat_cushion|back_padding|lumbar_pad|bolster|thigh_support/.test(n))return 'fabric';
 if(/fastener|bracket|floor_rail|seat_\d+_frame|metal_inlay|satin_collar|adjuster|anchor_visual|release_ring|release_disc|grab_handle|hinge/.test(n))return 'metal';
 if(/bezel|glare_hood|key_surround|fascia|rotary_grip|seat_pan|rear_composite|shell|elastomer|seal|vent_louver|utility_pull|handhold/.test(n))return 'trim';
 if(/liner|backing_sector|utility_door|surround|cabin_deck|deck_panel|console/.test(n+' '+m))return 'panel';
 return null;
}
function micro(T,kind){
 const n=128,p=new Uint8Array(n*n*4),r=new Uint8Array(n*n*4);let seed=119921;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const fabric=kind==='fabric'||kind==='webbing',metal=kind==='metal';
 const h=new Float32Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,wave=fabric?Math.sin(x*Math.PI/3)*Math.cos(y*Math.PI/3)*.015:metal?Math.sin(x*Math.PI/4)*.08:0;
  h[i]=wave+(rand()-.5)*(fabric?.035:.09);
  const rough=kind==='fabric'?224:kind==='webbing'?231:kind==='metal'?133:kind==='panel'?187:198;
  const v=rough+(rand()-.5)*22+Math.sin(x*.12)*5; r.set([v,v,v,255],i*4);
 }
 const at=(x,y)=>h[(y+n)%n*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=(at(x-1,y)-at(x+1,y))*.7,b=(at(x,y-1)-at(x,y+1))*.7,l=Math.hypot(a,b,1);p.set([128+127*a/l,128+127*b/l,128+127/l,255],(y*n+x)*4);}
 const tex=data=>{const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(fabric?9:4,fabric?9:4);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;};
 return {normalMap:tex(p),roughnessMap:tex(r)};
}

// Reflow real cabin nodes (not QA clones). Cosmetic simulator layout only.
function reflow(T,cabin){
 const consoleNode=cabin.getObjectByName('Flight_display_console'),deck=cabin.getObjectByName('Cabin_deck'),seats=['01','02','03','04'].map(n=>cabin.getObjectByName('Seat_'+n));
 if(!consoleNode||seats.some(o=>!o))return {error:'missing cabin furniture roots'};
 cabin.updateWorldMatrix(true,true);
 const box=o=>new T.Box3().setFromObject(o),center=o=>box(o).getCenter(new T.Vector3());
 const F=center(consoleNode),A=seats.reduce((v,o)=>v.add(center(o)),new T.Vector3()).multiplyScalar(.25);
 const front=F.clone().sub(A);front.y=0;if(front.length()<.05)return {error:'ambiguous cabin axis'};
 if(Math.abs(front.x)>Math.abs(front.z))front.set(Math.sign(front.x),0,0);else front.set(0,0,Math.sign(front.z));
 const axis=Math.abs(front.x)>.5?'x':'z',sign=front[axis];
 const interval=b=>sign>0?[b.min[axis],b.max[axis]]:[-b.max[axis],-b.min[axis]];
 const range=nodes=>{const b=new T.Box3();for(const o of nodes)b.union(box(o));return interval(b);};
 const sorted=seats.slice().sort((a,b)=>center(a).dot(front)-center(b).dot(front)),rows=[sorted.slice(0,2),sorted.slice(2),[consoleNode]],before=rows.map(range);
 const cabinRange=interval(box(cabin)),deckRange=deck?interval(box(deck)):cabinRange;
 const lo=Math.max(cabinRange[0]+.10,Math.min(before[0][0],deckRange[0]+.07));
 const hi=Math.min(cabinRange[1]-.06,Math.max(before[2][1],deckRange[1]-.05));
 const gaps=[.14,.24],depth=before.map(r=>r[1]-r[0]),available=hi-lo-gaps[0]-gaps[1];
 let sizes=depth.slice(),excess=Math.max(0,depth.reduce((a,b)=>a+b,0)-available);
 const consoleReduction=Math.min(excess,depth[2]*.48);sizes[2]-=consoleReduction;excess-=consoleReduction;
 if(excess>0){const factor=Math.max(.62,1-excess/(depth[0]+depth[1]));sizes[0]*=factor;sizes[1]*=factor;}
 const used=sizes.reduce((a,b)=>a+b,0)+gaps[0]+gaps[1];
 if(used>hi-lo+.0001)return {error:'insufficient cabin depth',before,lo,hi,depth};
 let cursor=lo+(hi-lo-used)*.5;
 const transforms=rows.map((nodes,i)=>{const old=before[i],scale=sizes[i]/depth[i],mid=(old[0]+old[1])/2,next=cursor+sizes[i]/2;cursor+=sizes[i]+(gaps[i]||0);return {nodes,scale,mid,next};});
 function wrap(o,tr){
  const parent=o.parent;if(!parent)return;
  parent.updateWorldMatrix(true,false);
  const p=new T.Vector3().addScaledVector(front,tr.mid),q=new T.Vector3().addScaledVector(front,tr.next);
  const factors=new T.Vector3(1,1,1);factors[axis]=tr.scale;
  const world=new T.Matrix4().makeTranslation(q.x,q.y,q.z).multiply(new T.Matrix4().makeScale(factors.x,factors.y,factors.z)).multiply(new T.Matrix4().makeTranslation(-p.x,-p.y,-p.z));
  const local=parent.matrixWorld.clone().invert().multiply(world).multiply(parent.matrixWorld);
  const wrapper=new T.Group();wrapper.name='V60 cabin layout correction '+o.name;wrapper.matrixAutoUpdate=false;wrapper.matrix.copy(local);parent.add(wrapper);wrapper.add(o);
 }
 const crew=[];cabin.traverse(o=>{if(!/^Astronaut_\d+_ROOT$/i.test(o.name))return;let a=o.parent;while(a&&a!==cabin){if(seats.includes(a))return;a=a.parent;}const c=center(o);let nearest=seats[0],d=Infinity;for(const seat of seats){const x=center(seat).distanceToSquared(c);if(x<d){nearest=seat;d=x;}}crew.push({o,tr:transforms.find(tr=>tr.nodes.includes(nearest))});});
 transforms.forEach(tr=>tr.nodes.forEach(o=>wrap(o,tr)));crew.forEach(({o,tr})=>{if(tr)wrap(o,tr);});
 cabin.updateWorldMatrix(true,true);
 const after=rows.map(range),clearances=[after[1][0]-after[0][1],after[2][0]-after[1][1]];
 return {before,after,clearances,scales:transforms.map(x=>x.scale),crewAligned:crew.length,axis,seatCount:seats.length,deckRange,cabinRange};
}
function screenTexture(T,index){
 const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');
 g.fillStyle='#101b27';g.fillRect(0,0,1024,512);g.fillStyle='#192a39';g.fillRect(0,0,1024,62);
 g.font='bold 25px sans-serif';g.fillStyle='#d8e5ee';g.fillText(['VEHICLE STATUS','FLIGHT DISPLAY','CABIN SYSTEMS'][index-1]||'SYSTEMS',28,39);
 g.font='17px sans-serif';g.fillStyle='#9ab7c8';g.fillText('LUNX / SIMULATION PREVIEW',650,39);
 const labels=index===1?['MISSION PHASE','PROPULSION','NAVIGATION','COMMUNICATIONS']:index===2?['ATTITUDE','TRAJECTORY','GUIDANCE','VELOCITY']:['CABIN ENVIRONMENT','POWER','THERMAL','CREW SYSTEMS'];
 labels.forEach((label,i)=>{const x=26+(i%2)*496,y=85+Math.floor(i/2)*194;g.strokeStyle='#355467';g.lineWidth=2;g.strokeRect(x,y,476,176);g.fillStyle='#89a9bc';g.font='20px sans-serif';g.fillText(label,x+18,y+32);g.fillStyle='#d1e3ea';g.font='30px sans-serif';g.fillText('—',x+20,y+82);g.font='16px sans-serif';g.fillStyle='#64899a';g.fillText('SIM DATA NOT CONNECTED',x+20,y+145);});
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
}

function apply(T,upper){
 if(!T.DataTexture||!T.MeshStandardMaterial)return null;
 const cabin=upper.getObjectByName(cabinName);if(!cabin)return null;if(cabin.userData.heroReport)return cabin.userData.heroReport;
 const report={classes:{},originalMeshes:0,decorativeDetails:0,layout:reflow(T,cabin)};const textures={},cache=new Map(),anchors=[];
 cabin.traverse(o=>{
  if(!o.isMesh||!o.material||Array.isArray(o.material))return;report.originalMeshes++;
  const m=o.material;if(!m.isMeshStandardMaterial&&!m.isMeshPhysicalMaterial)return;
  let parent=o;while(parent&&parent!==cabin){if(/Astronaut_\d+_ROOT/i.test(parent.name))return;parent=parent.parent;}
  const k=classification(o.name,m.name||'');if(!k)return;
  const key=m.uuid+':'+k+':'+!!o.geometry?.attributes?.uv+(k==='displayGlass'?':'+o.name:'');let n=cache.get(key);
  if(!n){
   n=m.clone();
   const preset={fabric:[.96,0,.035],webbing:[.98,0,.025],stitch:[.94,0,.05],metal:[.58,.66,.36],trim:[.82,.02,.10],panel:[.79,.015,.16],displayGlass:[.32,0,.025],windowGlass:[.16,0,.25],displaySurface:[.87,0,.015]}[k];
   n.roughness=preset[0];n.metalness=preset[1];n.envMapIntensity=preset[2];
   if(!['displayGlass','windowGlass','displaySurface','stitch'].includes(k)&&o.geometry?.attributes?.uv){
    const t=textures[k]||(textures[k]=micro(T,k));
    // Preserve authored albedo, emissive/display artwork and AO.
    if(k==='fabric'||k==='webbing')n.normalMap=t.normalMap;else if(!n.normalMap)n.normalMap=t.normalMap;
    n.normalScale?.setScalar(k==='fabric'?.045:k==='webbing'?.04:k==='metal'?.13:.12);
    if(k==='fabric'||k==='webbing'){n.roughnessMap=t.roughnessMap;n.roughness=1;}
    if(!n.roughnessMap){n.roughnessMap=t.roughnessMap;n.roughness=1;}
   }
   if(k==='fabric'){n.color.lerp(new T.Color(0x465361),.35);if('sheen'in n){n.sheen=.10;n.sheenRoughness=.95;}if('clearcoat'in n)n.clearcoat=0;if('specularIntensity'in n)n.specularIntensity=.23;}
   if(k==='panel')n.color.lerp(new T.Color(0xd1d2ce),.13);
   if(k==='trim')n.color.lerp(new T.Color(0x343b42),.12);
   if(k==='displayGlass'||k==='displaySurface'){
    n.roughnessMap=null;n.normalMap=null;if('clearcoat'in n)n.clearcoat=0;if('specularIntensity'in n)n.specularIntensity=.08;
    if(k==='displayGlass'){
     // Use an optically neutral, low-opacity cover over the unchanged screen art.
     // MeshBasicMaterial removes direct lamp specular hotspots, not screen content.
     const index=Number(o.name.match(/display_(\d+)/i)?.[1]||1);
     const cover=new T.MeshBasicMaterial({color:0xffffff,map:m.map||screenTexture(T,index),side:m.side,toneMapped:false});cover.name=m.name+' matte simulator display';n=cover;
    }
   }
   if(k==='windowGlass'){
    n.roughnessMap=null;n.normalMap=null;n.color.set(0x9cbbd2);
    if(n.isMeshPhysicalMaterial){n.transmission=.65;n.thickness=.018;n.ior=1.45;n.attenuationColor.set(0xc8e0f0);n.attenuationDistance=.35;n.clearcoat=.12;n.clearcoatRoughness=.2;}
    else {n.transparent=true;n.opacity=.38;n.depthWrite=false;}
   }
   n.needsUpdate=true;cache.set(key,n);
  }
  o.material=n;o.castShadow=!['displayGlass','windowGlass'].includes(k);o.receiveShadow=!['displayGlass','windowGlass'].includes(k);report.classes[k]=(report.classes[k]||0)+1;
  if(/floor_rail|rear_composite_insert/i.test(o.name))anchors.push(o);
 });
 // Decorative capped fasteners on existing rail/insert surfaces, using their
 // actual local bounding boxes; no changes to functional restraint geometry.
 const capMat=new T.MeshStandardMaterial({color:0x8c969d,metalness:.7,roughness:.49});
 const capGeo=new T.SphereGeometry(1,12,6);
 for(const o of anchors){
  if(report.decorativeDetails>=48||!o.geometry?.attributes?.position)break;
  o.geometry.computeBoundingBox();const b=o.geometry.boundingBox,s=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());
  const dims=[s.x,s.y,s.z],axis=dims.indexOf(Math.min(...dims)),long=dims.indexOf(Math.max(...dims));
  if(axis===long||dims[axis]<1e-5||dims[long]<.025)continue;
  const keys=['x','y','z'],a=keys[axis],l=keys[long],rad=Math.min(dims[long]*.023,Math.max(.001,dims[axis]*.23));
  for(const f of [-.32,.32]){
   const m=new T.Mesh(capGeo,capMat);m.name='Cabin decorative rail cap '+report.decorativeDetails;m.position.copy(c);m.position[l]+=dims[long]*f;m.position[a]=b.max[a];m.scale.setScalar(rad);m.scale[a]*=.32;m.castShadow=true;m.receiveShadow=true;o.add(m);report.decorativeDetails++;
  }
 }
 cabin.userData.heroReport=report;console.log('Cabin hero refinement',JSON.stringify(report));return report;
}
async function capture(T,renderer,source,L,view){
 const cabin=L.lunxRoot?.getObjectByName(cabinName);if(!cabin)throw Error('Original V60 cabin missing');if(!VIEWS.includes(view))throw Error('Unknown cabin hero view '+view);
 cabin.updateWorldMatrix(true,true);
 const scene=new T.Scene();scene.background=new T.Color(view==='seats'?0x777e84:0x343a40);
 const all=[],B=new T.Box3();const by=(regex)=>{const b=new T.Box3();for(const a of all)if(regex.test(a.name))b.union(a.b);return b;};
 cabin.traverseVisible(o=>{
  if(!o.isMesh||!o.geometry?.attributes?.position||o.isSkinnedMesh||o.isInstancedMesh)return;
  const path=[];let p=o;while(p){path.push(p.name);if(p===cabin)break;p=p.parent;}const name=path.join(' / ');
  if(/Astronaut_\d+_ROOT/i.test(name))return; // Empty-cabin inspection only; original crew is unchanged.
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);if(b.isEmpty()||!Number.isFinite(b.min.x+b.max.y+b.max.z))return;
  all.push({o,b,name});B.union(b);
 });
 const seats=by(/Four_independent_seat_assemblies/),consoleBox=by(/Flight_display_console/),seat1=by(/\/ Seat_01 \/ /),cushion=by(/Seat_1_Seat_cushion/),head=by(/Seat_1_Headrest/);
 if(seats.isEmpty()||consoleBox.isEmpty()||seat1.isEmpty()||cushion.isEmpty()||head.isEmpty())throw Error('Original cabin anchors incomplete');
 const C=B.getCenter(new T.Vector3()),S=B.getSize(new T.Vector3()),F=consoleBox.getCenter(new T.Vector3()),A=seats.getCenter(new T.Vector3()),P=seat1.getCenter(new T.Vector3()),H=head.getCenter(new T.Vector3());
 const up=new T.Vector3(0,1,0),front=F.clone().sub(A);front.y=0;if(front.length()<.05)front.set(0,0,1);front.normalize();const right=new T.Vector3().crossVectors(front,up).normalize();
 const cut=view==='overhead'||view==='beauty'||view==='seats';
 // An explicit furniture-only cutaway removes backing sectors as well as
 // the segmented liner, roof trim and docking ring that hid earlier views.
 const chosen=view==='seats'?all.filter(a=>/\/ Seat_01 \/ /.test(a.name)):cut?all.filter(a=>/Four_independent_seat_assemblies|Flight_display_console|Cabin_deck|Foot_restraint/.test(a.name)):all;
 // An isolated single-seat inspection is intentionally a cutaway, not an
 // inside-cabin view. No foreground console or neighboring seat can obscure it.
 const visibleBounds=new T.Box3(),clones=[];
 for(const a of chosen){
  const m=new T.Mesh(a.o.geometry,a.o.material);m.name=a.o.name;m.matrixAutoUpdate=false;m.matrix.copy(a.o.matrixWorld);m.castShadow=a.o.castShadow!==false&&!a.o.material?.transparent;m.receiveShadow=true;m.frustumCulled=false;scene.add(m);visibleBounds.union(a.b);clones.push({m,...a});
 }
 const camera=new T.PerspectiveCamera(70,3840/2160,.018,80);
 const target=F.clone(),pos=C.clone(),middle=A.clone().lerp(F,.42);
 const eye=Math.max(B.min.y+.6,Math.min(B.max.y-.55,H.y+.12));
 const limit=(p)=>{p.y=Math.max(B.min.y+.24,Math.min(B.max.y-.22,p.y));return p;};
 let targetType='console';
 if(view==='pilot'){
  // The old camera was between the seat and screen, looking at the console
  // from its side. Use the visible display face from the rearward eye region.
  // Use the corrected forward pilot seat, not the center of both rows.
  pos.copy(H).addScaledVector(front,.19);pos.y=H.y+.16;
  target.copy(F).addScaledVector(up,.13);camera.fov=76;
 }
 if(view==='aisle'){pos.copy(middle).addScaledVector(front,-.38);pos.y=eye+.08;target.copy(F).lerp(C,.12);camera.fov=80;}
 if(view==='rear-to-front'){pos.copy(A).addScaledVector(front,-.72);pos.y=eye+.24;target.copy(F).lerp(C,.28);camera.fov=84;}
 if(view==='console'){pos.copy(F).addScaledVector(front,-.93).addScaledVector(right,.10);pos.y=F.y+.13;target.copy(F);camera.fov=65;}
 if(view==='beauty'){target.copy(visibleBounds.getCenter(new T.Vector3()));pos.copy(target).addScaledVector(front,-2.6).addScaledVector(right,2.2).addScaledVector(up,2.05);camera.fov=48;targetType='cutaway';}
 if(view==='overhead'){
  target.copy(visibleBounds.getCenter(new T.Vector3()));camera.up.copy(front);camera.fov=38;
  const v=Math.tan(camera.fov*Math.PI/360),h=v*camera.aspect;let distance=.15;
  for(const x of [visibleBounds.min.x,visibleBounds.max.x])for(const y of [visibleBounds.min.y,visibleBounds.max.y])for(const z of [visibleBounds.min.z,visibleBounds.max.z]){const q=new T.Vector3(x,y,z).sub(target);distance=Math.max(distance,q.y+1.12*Math.max(Math.abs(q.dot(front))/v,Math.abs(q.dot(right))/h));}
  pos.copy(target).addScaledVector(up,distance);targetType='cutaway';
 }
 if(view==='seats'){
  target.copy(visibleBounds.getCenter(new T.Vector3()));camera.fov=44;
  const facing=cushion.getCenter(new T.Vector3()).sub(H);facing.y=0;if(facing.length()<.06)facing.copy(front);facing.normalize();
  const side=new T.Vector3().crossVectors(facing,up).normalize(),dir=facing.clone().addScaledVector(side,.52).addScaledVector(up,.32).normalize();
  const r=new T.Vector3().crossVectors(up,dir).normalize(),u=new T.Vector3().crossVectors(dir,r).normalize(),v=Math.tan(camera.fov*Math.PI/360),h=v*camera.aspect;let distance=.2;
  for(const x of [visibleBounds.min.x,visibleBounds.max.x])for(const y of [visibleBounds.min.y,visibleBounds.max.y])for(const z of [visibleBounds.min.z,visibleBounds.max.z]){const q=new T.Vector3(x,y,z).sub(target);distance=Math.max(distance,q.dot(dir)+1.12*Math.max(Math.abs(q.dot(r))/h,Math.abs(q.dot(u))/v));}
  pos.copy(target).addScaledVector(dir,distance);targetType='seat';
 }
 scene.updateMatrixWorld(true);
 // Select a nearby candidate when the original cabin geometry blocks the
 // center line. Prefer a clear console/seat target and no near-plane obstruction.
 let clearance=null,score=0,screenVisibility=null;
 if(!cut){
  const ray=new T.Raycaster(),targets=clones.filter(a=>/Flight_display_console/.test(a.name)),blockers=clones.filter(a=>! /glass|diffuser|legend|indicator/i.test(a.name)).map(a=>a.m);
  const displayMeshes=targets.filter(a=>/display_\d+_glass|screen_glass|display_\d+_(?:screen|surface|face|image|lcd)/i.test(a.o.name));
  // Project multiple points across the screen bank, not merely the console
  // center. A rear-facing console or a large foreground seat must not pass.
  const points=displayMeshes.length?displayMeshes.map(a=>a.b.getCenter(new T.Vector3())):[F.clone(),F.clone().addScaledVector(right,.42),F.clone().addScaledVector(right,-.42)];
  const consoleSet=new Set(targets.map(a=>a.m));
  const nonConsole=blockers.filter(m=>!consoleSet.has(m));
  let best=null;
  const ds=view==='pilot'?[0,.14,-.10,.25,-.22]:[0,.16,-.16,.32,-.32];
  for(const dz of ds)for(const dx of [0,.18,-.18,.36,-.36])for(const dy of [0,.15,-.15,.30]){
   const q=limit(pos.clone().addScaledVector(front,dz).addScaledVector(right,dx).addScaledVector(up,dy));
   if(Math.hypot(q.x-C.x,q.z-C.z)>Math.min(S.x,S.z)*.45)continue;
   if(q.clone().sub(F).dot(front)>-.16)continue;
   let visible=0,minDist=Infinity;
   for(const point of points){
    const dir=point.clone().sub(q),distance=dir.length();if(distance<.20)continue;
    ray.set(q,dir.normalize());ray.near=.02;ray.far=Math.max(.02,distance-.035);
    const hit=ray.intersectObjects(nonConsole,false)[0];
    if(!hit)visible++;minDist=Math.min(minDist,hit?.distance??distance);
   }
   const ratio=visible/points.length;
   const rating=ratio*100+Math.min(minDist,.65)*2-Math.hypot(dx,dy,dz)*(view==='pilot'?8:2);
   if(!best||rating>best.rating)best={q,rating,ratio,nearest:minDist};
   if(ratio===1&&Math.hypot(dx,dy,dz)<.01)break;
  }
  if(best){pos.copy(best.q);clearance=best.nearest;screenVisibility=best.ratio;score=best.ratio>=.8?1:0;}else limit(pos);
 }
 camera.position.copy(pos);camera.lookAt(target);camera.updateProjectionMatrix();
 scene.environment=source.environment;scene.environmentIntensity=.14;
 scene.add(new T.HemisphereLight(0xe6edf7,0x49423d,cut?.80:.62));
 const oldShadow=renderer.shadowMap?.enabled;
 if(renderer.shadowMap){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;}
 function light(offset,intensity,color,shadow){
  const l=new T.DirectionalLight(color,intensity);l.position.copy(C).add(offset);l.target.position.copy(C);scene.add(l,l.target);
  if(shadow&&renderer.shadowMap){l.castShadow=true;l.shadow.mapSize.set(2048,2048);Object.assign(l.shadow.camera,{left:-2.2,right:2.2,top:2.2,bottom:-2.2,near:.08,far:12});l.shadow.camera.updateProjectionMatrix();l.shadow.bias=-.00008;l.shadow.normalBias=.012;l.shadow.radius=4;}
  return l;
 }
 // Directional key is placed just inside the original liner to prevent
 // the opaque cutaway shell from shadowing the entire cabin.
 const key=light(front.clone().multiplyScalar(.55).addScaledVector(up,1.1).addScaledVector(right,.38),cut?2.25:1.3,0xfff2e4,true);
 light(front.clone().multiplyScalar(-.8).addScaledVector(up,.85).addScaledVector(right,-.7),.55,0xd9e6ff,false);
 const soft=light(front.clone().multiplyScalar(.45).addScaledVector(up,1.1).addScaledVector(right,-.4),cut?.85:.65,0xfff4e9,true);
 const fill=new T.PointLight(0xe1ecff,1.1,5,2);fill.position.copy(C).addScaledVector(up,.75);scene.add(fill);
 const rim=new T.PointLight(0xffeedb,.85,4,2);rim.position.copy(A).addScaledVector(up,.7);scene.add(rim);
 renderer.setPixelRatio(1);renderer.setSize(3840,2160);const oldExposure=renderer.toneMappingExposure;renderer.toneMappingExposure=cut?1.05:.96;
 let png;try{renderer.render(scene,camera);png=renderer.domElement.toDataURL('image/png');}finally{renderer.toneMappingExposure=oldExposure;if(renderer.shadowMap)renderer.shadowMap.enabled=oldShadow;key.shadow?.dispose?.();soft.shadow?.dispose?.();}
 return {png,part:'interior',view,source:L.assetVariant,meshes:chosen.length,cutaway:cut,crewHiddenForInspection:true,targetType,camera:pos.toArray(),target:target.toArray(),clearance,screenVisibility,clearCenterLine:score===1,report:cabin.userData.heroReport||null};
}
root.UniverseCabinHero={apply,capture,VIEWS,classification};
})(typeof window!=='undefined'?window:globalThis);
