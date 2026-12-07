(function(){'use strict';
/* LUNX V60 scene/animation integration.
 *
 * Physics stays the trajectory driver: app.js moves the legacy stage
 * groups (L.s1/L.s2) from UniverseFalcon state, and follow() below pins
 * the V60 booster/upper roots to those groups AFTER the mixer poses
 * every clip. Clips that animate stage-root translation
 * (V26_Cinematic_liftoff, V26_First_stage_separation,
 * V26_First_stage_landing_visual) therefore contribute only their
 * non-root channels (arm hinges, leg hinges) in mission mode — they
 * can never move the vehicle. Sub-node clips (Dragon separation, nose
 * cone, grid fins, legs, gimbals, exhaust scale, water) pose normally.
 *
 * Clip fractions derive from physics state when available
 * (st.snap / st.mission.events from UniverseFalcon, passed through
 * launchState by app.js) and fall back to mission time only when no
 * snapshot exists yet. Missing clips are guarded everywhere: a GLB
 * without a named clip simply leaves that action unposed, and every
 * clip present is still listed in #lcClip for isolated preview.
 *
 * Flame sprites (L.flame/L.flame2, children of L.s1/L.s2) are aligned
 * to the V60 booster/upper base at load. The exhaust point lights
 * (L.exhaust/L.exhaust2) and smoke/fluid emitters are NOT repositioned
 * here: lunx-launch.js owns them and rewrites their positions from
 * L.s1/L.s2 world position (stage base, y-2) and L.padPos/L.lzPos
 * every frame after model.update() runs, so any write here would be
 * overwritten in the same frame. L.padPos.y is corrected to the V60
 * booster base below, which is what keeps those emitters aligned. */

const clamp01=v=>Math.max(0,Math.min(1,v));
const loopFrac=(t,period)=>(((t%period)+period)%period)/period;

/* Clips posed by mission state. Everything else in the GLB (montage,
 * exploded inspection, hinge previews, V19 doors, propulsion/complete
 * -water previews whose channels duplicate the gimbal+ignition and
 * baked-water+visibility clips posed here) stays preview-only so two
 * actions never fight over the same property in mission mode. */
const MISSION_CLIPS=[
 'V26_Crew_access_arm_retract',
 'V26_Cinematic_liftoff',
 'V20_Engine_Ignition_And_Exhaust',
 'V20_Merlin_Gimbal_Preview',
 'V25_Baked_water_surface_and_spray_loop',
 'V25_Water_visibility_preview',
 'V26_First_stage_separation',
 'V26_Grid_fin_deployment',
 'V26_Landing_leg_deployment',
 'V26_First_stage_landing_visual',
 'V26_Dragon_separation',
 'V26_Dragon_nose_cone_open',
 'V26_Parachute_compartment_and_deployment',
 'V26_Dragon_hatch_open_close',
 'V26_Tower_elevator_travel',
 'V45 All crew coordinated seated idle',
 'V45 Ground engineer tablet inspection'
];

function eventTime(st,type){
 const events=(st&&st.mission&&st.mission.events)||(st&&st.snap&&st.snap.events)||[];
 const ev=events.find(e=>e&&e.type===type);
 return ev&&Number.isFinite(ev.t)?ev.t:null;
}

/* Pure mission-state -> clip-fraction mapping (exported for tests).
 * st is app.js launchState ({t,sep,done,snap,mission}) or null.
 * Event times are physics seconds, aligned with st.t (mission steps
 * start at ignition, st.t=0). */
function clipFractions(st){
 const t=st&&Number.isFinite(st.t)?st.t:-10;
 const snap=st&&st.snap?st.snap:null;
 const booster=snap&&snap.booster?snap.booster:null;
 const sepT=eventTime(st,'sep'),entryT=eventTime(st,'entryburn'),
       landT=eventTime(st,'landingburn'),touchT=eventTime(st,'touchdown'),
       dragonT=eventTime(st,'dragonsep');
 const separated=!!(st&&st.sep)||sepT!==null;
 const boosterPhase=booster?booster.phase:null;
 const landed=boosterPhase==='landed'||boosterPhase==='crashed'||touchT!==null;
 /* Burning: main stack before separation, booster during its own
  * boostback/entry/landing burns. Time fallback only without a snap. */
 const burning=snap
   ? (separated?(booster&&booster.throttle>0.02):snap.throttle>0.02)
   : (t>=0&&t<136);
 const landing=landed?1:landT!==null?clamp01((t-landT)/10)
   :boosterPhase==='landingburn'?0.5
   :snap?0:clamp01((t-180)/10);
 const deluge=t>=-5&&(t<15||(snap&&t<40&&snap.altitude<400&&snap.throttle>0.02));
 return {
  'V26_Crew_access_arm_retract':clamp01((t+10)/9),
  /* Visual only: follow() overwrites the Falcon9/stage-root motion. */
  'V26_Cinematic_liftoff':clamp01(t/7),
  'V20_Engine_Ignition_And_Exhaust':burning?(t>=0&&t<2?0.65*t/2:0.65):0,
  'V20_Merlin_Gimbal_Preview':burning?loopFrac(t,4):0,
  'V25_Baked_water_surface_and_spray_loop':deluge?loopFrac(t+5,6):0,
  'V25_Water_visibility_preview':deluge?loopFrac(t+5,6):0,
  'V26_First_stage_separation':sepT!==null?clamp01((t-sepT)/6):separated?1:0,
  'V26_Grid_fin_deployment':entryT!==null?clamp01((t-entryT)/10)
    :(boosterPhase==='descent'||boosterPhase==='entryburn'||boosterPhase==='landingburn'||landed)?1
    :snap?0:clamp01((t-80)/10),
  /* Leg deployment and the landing visual share one fraction so the
   * two actions writing the leg hinges stay in agreement. */
  'V26_Landing_leg_deployment':landing,
  'V26_First_stage_landing_visual':landing,
  'V26_Dragon_separation':dragonT!==null?clamp01((t-dragonT)/6):0,
  /* Nose cone opens after the separation clip completes. */
  'V26_Dragon_nose_cone_open':st?.returnSnap?0:dragonT!==null?clamp01((t-dragonT-6)/4):0,
  /* No Dragon descent/reentry state exists in UniverseFalcon (the
   * mission ends at dragon-coast), so there is nothing honest to wire
   * the parachute to: posed closed in mission mode, previewable. */
  'V26_Parachute_compartment_and_deployment':st?.returnSnap?.mainFraction||0,
  'V26_Dragon_hatch_open_close':0,
  'V26_Tower_elevator_travel':0,
  'V45 All crew coordinated seated idle':loopFrac(Math.max(0,t+10),8),
  'V45 Ground engineer tablet inspection':loopFrac(Math.max(0,t+10),6)
 };
}

function collectResources(obj,into){
 if(obj.geometry)into.geometries.add(obj.geometry);
 const materials=Array.isArray(obj.material)?obj.material:obj.material?[obj.material]:[];
 for(const material of materials){
  into.materials.add(material);
  for(const value of Object.values(material))
   if(value&&value.isTexture)into.textures.add(value);
  if(material.uniforms)for(const uniform of Object.values(material.uniforms))
   if(uniform&&uniform.value&&uniform.value.isTexture)into.textures.add(uniform.value);
 }
}

/* Hide legacy roots and release their GPU resources. Resources still
 * used by non-legacy objects under `parent` (shared materials such as
 * MAT_DARK/MAT_WHITE, shared textures) are retained — disposing those
 * would only force a re-upload for the visible scene. Legacy-only
 * geometries/materials/textures (photo skins, pad, tower, landing
 * disc) are disposed exactly once. Every legacy node is hidden, not
 * just the roots, so app.js toggling legacy leg-group visibility at
 * touchdown can never resurrect disposed geometry beside the V60. */
function disposeLegacy(parent,roots){
 const legacy=new Set();
 for(const root of roots)if(root&&root.traverse)root.traverse(o=>legacy.add(o));
 const inUse={geometries:new Set(),materials:new Set(),textures:new Set()};
 if(parent&&parent.traverse)parent.traverse(o=>{if(!legacy.has(o))collectResources(o,inUse);});
 const own={geometries:new Set(),materials:new Set(),textures:new Set()};
 for(const obj of legacy){obj.visible=false;collectResources(obj,own);}
 const stats={nodes:legacy.size,geometries:0,materials:0,textures:0,retainedShared:0};
 for(const kind of ['geometries','materials','textures'])
  for(const resource of own[kind]){
   if(inUse[kind].has(resource)){stats.retainedShared++;continue;}
   if(resource.dispose)resource.dispose();
   stats[kind]++;
  }
 return stats;
}

function named(root,name){let hit;root.traverse(o=>{if(!hit&&o.name===name)hit=o;});return hit;}

/* Align a flame sprite (child of a legacy stage group) under the V60
 * visual root's base centre. The stage-group-to-visual-root offset is
 * constant (follow() preserves it), so one load-time alignment holds
 * for the whole flight. Returns false and leaves the sprite untouched
 * if bounds are unavailable or non-finite. */
function alignFlame(T,stage,flame,visualRoot,baseY,drop){
 if(!stage||!flame||!visualRoot||!T.Box3||!Number.isFinite(baseY))return false;
 try{
  const box=new T.Box3().setFromObject(visualRoot);
  if(!box||!Number.isFinite(box.min.y+box.max.y))return false;
  const center=box.getCenter(new T.Vector3());
  /* Bounds give the stage axis (x/z centre); height uses the known
   * base Y, since exhaust-cone geometry can extend below the base
   * and would skew box.min.y. */
  const base=new T.Vector3(center.x,baseY,center.z);
  if(!Number.isFinite(base.x+base.y+base.z))return false;
  stage.updateWorldMatrix(true,false);
  const local=stage.worldToLocal(base.clone());
  if(!Number.isFinite(local.x+local.y+local.z))return false;
  local.y-=drop; /* stage groups yaw only at load: local y is world y */
  flame.position.copy(local);
  return true;
 }catch(e){return false;}
}

/* Batch only rigid, opaque, unanimated leaf meshes that share a geometry,
 * material and an independently moving ancestor. Original nodes remain in
 * place for clip binding. No decimation or animation changes. */
function batchRigid(T,root,clips,protectedNodes=[]){
 const stats={batches:0,instances:0,savedDraws:0};
 if(!T.InstancedMesh||!T.PropertyBinding||!T.Matrix4||typeof root.updateWorldMatrix!=='function')return stats;
 const anchors=new Set([root,...root.children,...protectedNodes.filter(Boolean)]);
 const targets=new Set();
 try{for(const clip of clips)for(const track of clip.tracks){
  const p=T.PropertyBinding.parseTrackName(track.name),node=T.PropertyBinding.findNode(root,p.nodeName);
  if(!node)continue; // clips in separate inspection scenes do not bind to active launch scene
  if(p.objectName||!['position','quaternion','scale','rotation','visible','morphTargetInfluences'].includes(p.propertyName)){targets.add(node);anchors.add(node);continue;}
  targets.add(node);anchors.add(node);
 }}catch(e){return stats;}
 root.updateWorldMatrix(true,true);
 const sets=new Map();
 root.traverse(o=>{
  if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||o.children.length||targets.has(o)||!o.visible||!o.geometry||!o.material||Array.isArray(o.material)||o.material.transparent||o.material.transmission>0||o.morphTargetInfluences||o.material.alphaTest>0||o.geometry.groups?.length>1)return;
  let p=o.parent;while(p&&!anchors.has(p)){if(!p.visible)return;p=p.parent;}
  if(!p||!p.visible)return;
  const matrix=new T.Matrix4().copy(p.matrixWorld);
  if(Math.abs(matrix.determinant())<1e-12)return;
  matrix.invert().multiply(o.matrixWorld);
  if(!(matrix.determinant()>0)||!matrix.elements.every(Number.isFinite))return;
  const k=[p.uuid,o.geometry.uuid,o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder,o.layers.mask].join(':');
  if(!sets.has(k))sets.set(k,{p,items:[]});sets.get(k).items.push({o,matrix});
 });
 for(const {p,items} of sets.values()){
  if(items.length<3)continue;
  let mesh;
  try{
   const sample=items[0].o;
   mesh=new T.InstancedMesh(sample.geometry,sample.material,items.length);
   mesh.name='V60 rigid batch';mesh.castShadow=sample.castShadow;mesh.receiveShadow=sample.receiveShadow;mesh.renderOrder=sample.renderOrder;mesh.layers.mask=sample.layers.mask;
   mesh.frustumCulled=false; // cross-build renderer compatibility
   items.forEach(({matrix},i)=>mesh.setMatrixAt(i,matrix));mesh.instanceMatrix.needsUpdate=true;
   p.add(mesh);items.forEach(({o})=>{o.visible=false;});
   stats.batches++;stats.instances+=items.length;stats.savedDraws+=items.length-1;
  }catch(e){if(mesh){mesh.removeFromParent();mesh.dispose?.();}console.warn('V60 batch skipped',e);}
 }
 return stats;
}

/* Merge compatible static leaves within an animation anchor and spatial
 * cell. Never collapse animated bones, morphs, visibility or transforms.
 * All original nodes stay in place for animation binding; only opaque
 * draw geometry is batched. */
async function mergeRigid(T,root,clips,protectedNodes=[]){
 const stats={batches:0,instances:0,savedDraws:0};
 if(!T.PropertyBinding||!T.Matrix4||!T.Mesh||!T.BufferGeometry)return stats;
 const {mergeGeometries}=await import('three/addons/utils/BufferGeometryUtils.js');
 const anchors=new Set([root,...root.children,...protectedNodes.filter(Boolean)]),targets=new Set();
 for(const clip of clips)for(const tr of clip.tracks){
  try{const p=T.PropertyBinding.parseTrackName(tr.name),node=T.PropertyBinding.findNode(root,p.nodeName);if(node){anchors.add(node);targets.add(node);}}catch(e){return stats;}
 }
 root.updateWorldMatrix(true,true);
 const sets=new Map();
 root.traverse(o=>{
  const g=o.geometry,m=o.material;
  if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||o.children.length||targets.has(o)||!o.visible||!g||!m||Array.isArray(m)||m.transparent||m.transmission>0||m.alphaTest>0||o.morphTargetInfluences||Object.keys(g.morphAttributes||{}).length||g.groups?.length>1)return;
  if(!g.attributes.position||g.attributes.position.count>60000||Object.values(g.attributes).some(a=>a.isInterleavedBufferAttribute))return;
  let p=o.parent;while(p&&!anchors.has(p)){if(!p.visible)return;p=p.parent;}if(!p||!p.visible)return;
  const matrix=new T.Matrix4().copy(p.matrixWorld);if(Math.abs(matrix.determinant())<1e-12)return;
  matrix.invert().multiply(o.matrixWorld);if(!(matrix.determinant()>0)||!matrix.elements.every(Number.isFinite))return;
  const schema=Object.keys(g.attributes).sort().map(k=>{const a=g.attributes[k];return [k,a.itemSize,a.normalized,a.array.constructor.name].join('/');}).join(',');
  const center=new T.Vector3().setFromMatrixPosition(matrix);
  const cell=[center.x,center.y,center.z].map(v=>Math.floor(v/10)).join(',');
  const k=[p.uuid,m.uuid,o.castShadow,o.receiveShadow,o.renderOrder,o.layers.mask,!!g.index,schema,cell].join(':');
  if(!sets.has(k))sets.set(k,{p,items:[]});sets.get(k).items.push({o,matrix});
 });
 for(const {p,items} of sets.values()){
  for(let i=0;i<items.length;){
   let end=i,n=0;while(end<items.length&&n+items[end].o.geometry.attributes.position.count<=120000){n+=items[end++].o.geometry.attributes.position.count;}if(end===i)end++;
   const group=items.slice(i,end);i=end;if(group.length<3)continue;
   let g,mesh;const copies=[];
   try{
    for(const {o,matrix} of group){const copy=o.geometry.clone();copy.applyMatrix4(matrix);copies.push(copy);}
    g=mergeGeometries(copies,false);if(!g)continue;
    const box=new T.Box3().setFromBufferAttribute(g.attributes.position);g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere());
    const o=group[0].o;mesh=new T.Mesh(g,o.material);mesh.name='V60 spatial rigid batch';mesh.castShadow=o.castShadow;mesh.receiveShadow=o.receiveShadow;mesh.renderOrder=o.renderOrder;mesh.layers.mask=o.layers.mask;mesh.frustumCulled=true;
    p.add(mesh);group.forEach(({o})=>{o.visible=false;});
    stats.batches++;stats.instances+=group.length;stats.savedDraws+=group.length-1;
   }catch(e){if(mesh)mesh.removeFromParent();if(g)g.dispose();console.warn('V60 merge skipped',e);}finally{copies.forEach(c=>c.dispose());}
  }
 }
 return stats;
}

window.LunxModel={clipFractions,disposeLegacy,MISSION_CLIPS,batchRigid,mergeRigid};

/* Broaden only the static ground supports. Do not scale the vehicle,
 * tower shaft, access arm, or any animated attachment point. */
function widenFoundations(T,root,L,parent){
 const platform=named(root,'Launch_platform'),tower=named(root,'Launch_tower');
 if(!platform||!tower||!T.Box3||!T.BoxGeometry)return null;
 root.updateMatrixWorld(true);
 const pb=new T.Box3().setFromObject(platform),tb=new T.Box3(),limit=root.position.y+8;
 tower.traverse(o=>{if(!o.isMesh||!o.geometry)return;const b=new T.Box3().setFromObject(o);if(!b.isEmpty()&&b.max.y<=limit&&b.min.y>=root.position.y-1)tb.union(b);});
 if(tb.isEmpty())return null;
 let mat;platform.traverse(o=>{if(!mat&&o.isMesh&&o.material?.isMeshStandardMaterial&&/concrete/i.test(o.material.name))mat=o.material;});
 mat=mat||new T.MeshStandardMaterial({color:0x777b7e,roughness:.93,metalness:0});
 const make=(name,b,f,y,h)=>{
  const size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
  const m=new T.Mesh(new T.BoxGeometry(size.x*f,h,size.z*f),mat);m.name=name;m.position.copy(parent.worldToLocal(new T.Vector3(center.x,y+h/2,center.z)));m.receiveShadow=true;m.castShadow=true;parent.add(m);
  return {mesh:m,before:[size.x,size.z],after:[size.x*f,size.z*f],factor:f};
 };
 const p=make('V60 widened launch foundation',pb,1.2,L.padDeckY+.015,.38);
 const t=make('V60 widened tower lower foundation',tb,1.2,L.padDeckY+.395,.30);
 L.widenedFoundations=[p.mesh,t.mesh];return {platform:{before:p.before,after:p.after,factor:p.factor},tower:{before:t.before,after:t.after,factor:t.factor}};
}
function alignLandingZone(T,L,lz){
 if(!lz)return null;
 lz.updateWorldMatrix(true,true);const b=new T.Box3().setFromObject(lz),center=b.getCenter(new T.Vector3());
 const y=(L.siteGrade?.cap??(L.lzPos.y-.35))+.04;
 const from=lz.parent.worldToLocal(center.clone()),to=lz.parent.worldToLocal(new T.Vector3(L.lzPos.x,center.y+y-b.min.y,L.lzPos.z));
 lz.position.add(to.sub(from));lz.updateMatrixWorld(true);
 const after=new T.Box3().setFromObject(lz),c=after.getCenter(new T.Vector3());
 L.lzPos.y=after.max.y;L.landingVisual=lz;return {center:c.toArray(),bottom:after.min.y,deck:after.max.y};
}

window.loadLunxAsset=async function(T,L,parent,file){
 if(L.model)throw Error('Reload before replacing imported asset');
 const gltf=await window.LunxAssets.load(file,T);
 const root=gltf.scene;const booster=named(root,'V26_Booster_visual_ROOT'),upper=named(root,'V26_Upper_stack_visual_ROOT');if(!booster||!upper)throw Error('Expected LUNX V26+ assembly');
 // Verified V60 local bounds: booster bottom 4.008 m; tower foundation y≈0, platform bottom -0.24 m.
 const baseY=L.padDeckY ?? (L.padPos.y-1.4);root.position.set(L.padPos.x-14,baseY+.24,L.padPos.z);parent.add(root);L.padPos.y=root.position.y+4.008;L.falcon.position.copy(L.padPos);parent.updateMatrixWorld(true);
 const lz=named(root,'V26_Landing_zone_visual_ASSEMBLY');
 if(lz&&L.siteGrade&&T.BoxGeometry)L.landingReport=alignLandingZone(T,L,lz);else if(lz){const lp=lz.parent.worldToLocal(L.lzPos.clone());lz.position.copy(lp);lz.position.y+=.25;}
 if(L.siteGrade)L.foundationReport=widenFoundations(T,root,L,parent);
 L.lunxRoot=root;root.userData.foundationY=root.position.y;
 // Water's transmission causes extra whole-scene render passes on WebGL.
 // Use alpha water on the mobile/low-memory renderer, not on the untouched master.
 const tier=typeof location!=='undefined'?new URLSearchParams(location.search).get('v60'):null;const mobile=tier==='mobile'||(tier!=='master'&&typeof screen!=='undefined'&&Math.min(screen.width,screen.height)<=820);
 if(mobile)root.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){if(m.transmission>0&&/water/i.test(m.name)){m.transmission=0;m.transparent=true;m.opacity=.55;m.depthWrite=false;m.needsUpdate=true;}}});
 const stage2Visual=upper.children.find(o=>o.name.toLowerCase().replace(/[^a-z0-9]/g,'').includes('secondstage'));const detailReport=window.UniverseVehicleDetail?.apply(T,booster,upper,stage2Visual)||null;const cabinHeroReport=window.UniverseCabinHero?.apply(T,upper)||null;const batchStats=file.size<250*1024*1024&&typeof location!=='undefined'&&(new URLSearchParams(location.search).get('v60batch')==='1'||(mobile&&new URLSearchParams(location.search).get('v60batch')!=='0'))?await mergeRigid(T,root,gltf.animations,[booster,upper,lz,stage2Visual]):{batches:0,instances:0,savedDraws:0};const returnVisual=window.UniverseReturnVisual?.attach(T,upper)||null;const mixer=new T.AnimationMixer(root),actions={};let previewAction=null,previewStamp=0;
 /* All clips in the GLB are listed for preview (42 on the V60),
  * keeping the placeholder "Mission mode" option and never
  * duplicating a name if a previous load attempt got this far. */
 const clipSelect=document.getElementById('lcClip');
 if(clipSelect){
  const listed=new Set(Array.from(clipSelect.options||[],o=>o.value));
  for(const clip of gltf.animations){
   if(listed.has(clip.name))continue;
   const option=document.createElement('option');option.value=clip.name;option.textContent=clip.name;clipSelect.appendChild(option);
  }
 }
 for(const name of MISSION_CLIPS){
  const clip=gltf.animations.find(a=>a.name===name);
  if(!clip)continue; /* guard: missing clip leaves that action unposed */
  const a=mixer.clipAction(clip);a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;actions[name]=a;
 }
 const offset=(stage,obj)=>stage.matrixWorld.clone().invert().multiply(obj.matrixWorld),b=offset(L.s1,booster),u=offset(L.s2,upper),tmp=new T.Matrix4();
 function follow(o,s,off){s.updateWorldMatrix(true,false);o.parent.updateWorldMatrix(true,false);tmp.copy(o.parent.matrixWorld).invert().multiply(s.matrixWorld).multiply(off);tmp.decompose(o.position,o.quaternion,o.scale);o.updateMatrixWorld(true);}
 function pose(name,f){const a=actions[name];if(a){a.enabled=true;a.play();a.paused=true;a.time=clamp01(f)*a.getClip().duration;}}
 /* Flame sprites to the V60 stage bases (see header for exhaust
  * lights / smoke, which lunx-launch.js owns). */
 L.s2.updateWorldMatrix(true,false);
 const s2BaseY=new T.Vector3().setFromMatrixPosition(L.s2.matrixWorld).y;
 const flameAligned={
  booster:alignFlame(T,L.s1,L.flame,booster,L.padPos.y,4),
  upper:alignFlame(T,L.s2,L.flame2,upper,s2BaseY,3.4)
 };
 /* Legacy geometry: hidden + GPU-released only now that the V60 has
  * loaded and validated, so a failed load keeps the legacy fallback
  * fully intact and the two are never co-visible. The legacy landing
  * disc is released only when the V60 landing zone replaced it. */
 const legacyRoots=[
  ...L.s1.children.filter(o=>o!==L.flame),
  ...L.s2.children.filter(o=>o!==L.flame2),
  L.legacyTower,
  ...(L.legacyPad||[]),
  ...(lz?(L.legacyLanding||[]):[])
 ];
 L.legacyDisposed=disposeLegacy(parent,legacyRoots);
 L.legacyHidden=true; /* fallback flag: V60 active, legacy released */
 function update(st){
  if(previewAction&&!st){
   const now=performance.now(),dt=previewStamp?Math.min(.1,(now-previewStamp)/1000):0;
   previewStamp=now;mixer.update(dt);return;
  }
  const fractions=clipFractions(st);
  for(const name of MISSION_CLIPS)pose(name,fractions[name]);
  mixer.update(0);
  /* Physics driver wins over any clip root motion (see header). */
  follow(booster,L.s1,b);follow(upper,L.s2,u);
  if(L.s1.userData.legs)L.s1.userData.legs.forEach(x=>x.visible=false);
  upper.visible=st?.returnSnap?true:L.s2.visible;if(stage2Visual)stage2Visual.visible=!st?.returnSnap;
  if(returnVisual){
   if(st?.returnSnap){const wanted=L.s2.getWorldPosition(new T.Vector3()),actual=returnVisual.body.localToWorld(returnVisual.capsuleCenter.clone());const delta=upper.parent.worldToLocal(wanted).sub(upper.parent.worldToLocal(actual));upper.position.add(delta);upper.updateMatrixWorld(true);}
   returnVisual.set(st?.returnSnap||null);
  }
 }
 function preview(name){
  mixer.stopAllAction();previewAction=null;previewStamp=0;
  if(!name){update(null);return false;}
  const clip=gltf.animations.find(c=>c.name===name);
  if(!clip){update(null);return false;}
  previewAction=mixer.clipAction(clip);previewAction.reset();previewAction.paused=false;previewAction.enabled=true;previewAction.setLoop(T.LoopRepeat,Infinity);previewAction.clampWhenFinished=false;previewAction.play();
  return true;
 }
 const lights=[];if(mobile)root.traverse(o=>{if(o.isPointLight)lights.push(o);});let lastLight=0;
 function updateLighting(cam,force=false){if(!lights.length||!cam)return;const now=performance.now();if(!force&&now-lastLight<500)return;lastLight=now;const p=new T.Vector3();const sorted=lights.map(o=>({o,d:o.getWorldPosition(p).distanceToSquared(cam.position)})).sort((a,b)=>a.d-b.d);sorted.forEach(({o},i)=>{o.visible=i<6;});}
 L.model={
  update,preview,flameAligned,batchStats,updateLighting,detailReport,cabinHeroReport,returnVisual,
  clips:gltf.animations.map(x=>x.name),
  missionClips:Object.keys(actions),
  legacyDisposed:L.legacyDisposed,
  reset(){previewAction=null;if(clipSelect)clipSelect.value='';mixer.stopAllAction();update(null);}
 };
 L.model.reset();
};})();
