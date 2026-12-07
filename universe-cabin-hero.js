/* Cabin-only visual refinement. Original V60 layout, screen artwork, animation
 * and simulation remain intact. Added details are decorative, not certified hardware. */
(function(root){'use strict';
const VIEWS=['pilot','aisle','beauty','rear-to-front','overhead','seats','console'];
const cabinName='Falcon9Crew_DragonCabin_Interior_V4';
function classification(name,mat=''){
 const n=name.toLowerCase(),m=mat.toLowerCase();
 if(/legend|indicator|emissive|decal|logo|pinstripe|patch|astronaut|visor|facial/.test(n))return null;
 if(/display_\d+_glass|clear_curved_glass|screen_glass/.test(n))return 'glass';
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
  const i=y*n+x,wave=fabric?Math.sin(x*Math.PI/2)*Math.cos(y*Math.PI/2)*.24:metal?Math.sin(x*Math.PI/4)*.08:0;
  h[i]=wave+(rand()-.5)*(fabric?.13:.09);
  const rough=kind==='fabric'?224:kind==='webbing'?231:kind==='metal'?133:kind==='panel'?187:198;
  const v=rough+(rand()-.5)*22+Math.sin(x*.12)*5; r.set([v,v,v,255],i*4);
 }
 const at=(x,y)=>h[(y+n)%n*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=(at(x-1,y)-at(x+1,y))*.7,b=(at(x,y-1)-at(x,y+1))*.7,l=Math.hypot(a,b,1);p.set([128+127*a/l,128+127*b/l,128+127/l,255],(y*n+x)*4);}
 const tex=data=>{const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(fabric?9:4,fabric?9:4);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;};
 return {normalMap:tex(p),roughnessMap:tex(r)};
}
function apply(T,upper){
 if(!T.DataTexture||!T.MeshStandardMaterial)return null;
 const cabin=upper.getObjectByName(cabinName);if(!cabin)return null;if(cabin.userData.heroReport)return cabin.userData.heroReport;
 const report={classes:{},originalMeshes:0,decorativeDetails:0};const textures={},cache=new Map(),anchors=[];
 cabin.traverse(o=>{
  if(!o.isMesh||!o.material||Array.isArray(o.material))return;report.originalMeshes++;
  const m=o.material;if(!m.isMeshStandardMaterial&&!m.isMeshPhysicalMaterial)return;
  let parent=o;while(parent&&parent!==cabin){if(/Astronaut_\d+_ROOT/i.test(parent.name))return;parent=parent.parent;}
  const k=classification(o.name,m.name||'');if(!k)return;
  const key=m.uuid+':'+k+':'+!!o.geometry?.attributes?.uv;let n=cache.get(key);
  if(!n){
   n=m.clone();
   const preset={fabric:[.93,0,.12],webbing:[.97,0,.1],stitch:[.92,0,.12],metal:[.55,.66,.6],trim:[.78,.02,.22],panel:[.76,.015,.27],glass:[.22,.03,.32]}[k];
   n.roughness=preset[0];n.metalness=preset[1];n.envMapIntensity=preset[2];
   if(k!=='glass'&&k!=='stitch'&&o.geometry?.attributes?.uv){
    const t=textures[k]||(textures[k]=micro(T,k));
    // Preserve authored albedo, emissive/display artwork and AO.
    if(!n.normalMap)n.normalMap=t.normalMap;
    n.normalScale?.setScalar(k==='fabric'?.29:k==='webbing'?.22:k==='metal'?.13:.15);
    if(!n.roughnessMap){n.roughnessMap=t.roughnessMap;n.roughness=1;}
   }
   if(k==='fabric'){n.color.lerp(new T.Color(0x344355),.28);if('sheen'in n){n.sheen=.22;n.sheenRoughness=.85;}}
   if(k==='panel')n.color.lerp(new T.Color(0xd1d2ce),.13);
   if(k==='trim')n.color.lerp(new T.Color(0x343b42),.12);
   if(k==='glass'){n.roughnessMap=null;if('clearcoat'in n){n.clearcoat=.17;n.clearcoatRoughness=.23;}}
   n.needsUpdate=true;cache.set(key,n);
  }
  o.material=n;o.castShadow=k!=='glass';o.receiveShadow=k!=='glass';report.classes[k]=(report.classes[k]||0)+1;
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
 const scene=new T.Scene();scene.background=new T.Color(0x343a40);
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
 const chosen=cut?all.filter(a=>/Four_independent_seat_assemblies|Flight_display_console|Cabin_deck|Foot_restraint/.test(a.name)):all;
 const visibleBounds=new T.Box3(),clones=[];
 for(const a of chosen){
  const m=new T.Mesh(a.o.geometry,a.o.material);m.name=a.o.name;m.matrixAutoUpdate=false;m.matrix.copy(a.o.matrixWorld);m.castShadow=a.o.castShadow!==false&&!a.o.material?.transparent;m.receiveShadow=true;m.frustumCulled=false;scene.add(m);visibleBounds.union(a.b);clones.push({m,...a});
 }
 const camera=new T.PerspectiveCamera(70,3840/2160,.018,80);
 const target=F.clone(),pos=C.clone(),middle=A.clone().lerp(F,.42);
 const eye=Math.max(B.min.y+.6,Math.min(B.max.y-.55,H.y+.12));
 const limit=(p)=>{p.y=Math.max(B.min.y+.24,Math.min(B.max.y-.22,p.y));return p;};
 let targetType='console';
 if(view==='pilot'){pos.copy(H).addScaledVector(front,.32);pos.y=eye;target.copy(F);camera.fov=78;}
 if(view==='aisle'){pos.copy(middle).addScaledVector(front,-.38);pos.y=eye+.08;target.copy(F).lerp(C,.12);camera.fov=80;}
 if(view==='rear-to-front'){pos.copy(A).addScaledVector(front,-.72);pos.y=eye+.24;target.copy(F).lerp(C,.28);camera.fov=84;}
 if(view==='console'){pos.copy(F).addScaledVector(front,-.93).addScaledVector(right,.10);pos.y=F.y+.13;target.copy(F);camera.fov=65;}
 if(view==='beauty'){target.copy(visibleBounds.getCenter(new T.Vector3()));pos.copy(target).addScaledVector(front,-2.6).addScaledVector(right,2.2).addScaledVector(up,2.05);camera.fov=48;targetType='cutaway';}
 if(view==='overhead'){target.copy(visibleBounds.getCenter(new T.Vector3()));pos.copy(target).addScaledVector(up,4.6);camera.up.copy(front);camera.fov=46;targetType='cutaway';}
 if(view==='seats'){target.copy(P);pos.copy(P).addScaledVector(front,.92).addScaledVector(right,.62).addScaledVector(up,.52);camera.fov=65;targetType='seat';}
 scene.updateMatrixWorld(true);
 // Select a nearby candidate when the original cabin geometry blocks the
 // center line. Prefer a clear console/seat target and no near-plane obstruction.
 let clearance=null,score=0;
 if(!cut){
  const ray=new T.Raycaster(),targets=clones.filter(a=>/Flight_display_console/.test(a.name)),blockers=clones.filter(a=>! /glass|diffuser|legend|indicator/i.test(a.name)).map(a=>a.m);
  let best=null;
  for(const dz of [0,.16,-.16,.32,-.32])for(const dx of [0,.18,-.18])for(const dy of [0,.15,-.15]){
   const q=limit(pos.clone().addScaledVector(front,dz).addScaledVector(right,dx).addScaledVector(up,dy));
   if(Math.hypot(q.x-C.x,q.z-C.z)>Math.min(S.x,S.z)*.43)continue;
   const dir=target.clone().sub(q),distance=dir.length();if(distance<.25)continue;
   ray.set(q,dir.normalize());ray.near=.025;ray.far=distance+.1;
   const hit=ray.intersectObjects(blockers,false)[0],ok=!hit||targets.some(a=>a.m===hit.object)||hit.distance>distance*.84;
   const nearest=hit?.distance??distance;
   const rating=(ok?10:0)+Math.min(nearest,.8)-Math.hypot(dx,dy,dz)*2.1;
   if(!best||rating>best.rating)best={q,rating,ok,nearest};
  }
  if(best){pos.copy(best.q);clearance=best.nearest;score=best.ok?1:0;}else limit(pos);
 }
 camera.position.copy(pos);camera.lookAt(target);camera.updateProjectionMatrix();
 scene.environment=source.environment;scene.environmentIntensity=.22;
 scene.add(new T.HemisphereLight(0xe6edf7,0x49423d,.48));
 const oldShadow=renderer.shadowMap?.enabled;
 if(renderer.shadowMap){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;}
 function light(offset,intensity,color,shadow){
  const l=new T.DirectionalLight(color,intensity);l.position.copy(C).add(offset);l.target.position.copy(C);scene.add(l,l.target);
  if(shadow&&renderer.shadowMap){l.castShadow=true;l.shadow.mapSize.set(2048,2048);Object.assign(l.shadow.camera,{left:-2.2,right:2.2,top:2.2,bottom:-2.2,near:.08,far:12});l.shadow.camera.updateProjectionMatrix();l.shadow.bias=-.00008;l.shadow.normalBias=.012;l.shadow.radius=3;}
  return l;
 }
 // Directional key is placed just inside the original liner to prevent
 // the opaque cutaway shell from shadowing the entire cabin.
 const key=light(front.clone().multiplyScalar(.72).addScaledVector(up,1.1).addScaledVector(right,.38),2.15,0xfff2e4,true);
 light(front.clone().multiplyScalar(-.8).addScaledVector(up,.85).addScaledVector(right,-.7),.65,0xd9e6ff,false);
 const fill=new T.PointLight(0xe1ecff,3.5,5,2);fill.position.copy(C).addScaledVector(up,.75);scene.add(fill);
 const rim=new T.PointLight(0xffeedb,2.2,4,2);rim.position.copy(A).addScaledVector(up,.7);scene.add(rim);
 renderer.setPixelRatio(1);renderer.setSize(3840,2160);const oldExposure=renderer.toneMappingExposure;renderer.toneMappingExposure=.86;
 let png;try{renderer.render(scene,camera);png=renderer.domElement.toDataURL('image/png');}finally{renderer.toneMappingExposure=oldExposure;if(renderer.shadowMap)renderer.shadowMap.enabled=oldShadow;key.shadow?.dispose?.();}
 return {png,part:'interior',view,source:L.assetVariant,meshes:chosen.length,cutaway:cut,crewHiddenForInspection:true,targetType,camera:pos.toArray(),target:target.toArray(),clearance,clearCenterLine:score===1,report:cabin.userData.heroReport||null};
}
root.UniverseCabinHero={apply,capture,VIEWS,classification};
})(typeof window!=='undefined'?window:globalThis);
