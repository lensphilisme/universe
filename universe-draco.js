/* Crew Dragon V60 propulsion. SI. Pressure-fed MMH/NTO, shared inventory.
 * Universe approximation: cant, port layout, CG and escape pulse are a
 * functional simulation, not measured SpaceX installation coordinates.
 * Body coordinates: +Z aft. Map to V60 with (x,y,z) -> (x,-z,y). */
(function(root){
'use strict';
const G=9.80665, CAPACITY=2562, CG=2.18821655;
const quadAngles=[45,135,225,315], ports=[];
const scale=(v,k)=>v.map(x=>x*k),sum=(a,b)=>a.map((x,i)=>x+b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=v=>scale(v,1/(Math.hypot(...v)||1));
for(const [i,angle] of quadAngles.entries()){
 const a=angle*Math.PI/180,r=[Math.cos(a),Math.sin(a),0],t=[-r[1],r[0],0];
 function add(kind,radius,offset,height,out,along,aft,size){
  const exhaust=unit(sum(sum(scale(r,out),scale(t,along)),[0,0,aft]));
  const position=sum(sum(scale(r,radius),scale(t,offset)),[0,0,CG-height]);
  const abort=kind.startsWith('super');
  ports.push({name:'quad'+(i+1)+'_'+kind,quad:i+1,angle,position,exhaust,thrust:scale(exhaust,-1),
    radius:size,forceN:abort?71000:400,abort,kind});
 }
 // Paired bells straddle each radial plane. Opposite quads cancel
 // residual moments. Aft exits stand proud of the maximum skirt radius.
 for(const s of [-1,1])add('superdraco_'+(s<0?'a':'b'),1.955,.148*s,1.025,.66,0,1,.125);
 add('draco_axial_aft',1.925,0,.704,.105,0,1,.041);
 add('draco_axial_fore',1.895,0,1.69,.19,0,-1,.041);
 for(const s of [-1,1])add(s<0?'draco_tan_neg':'draco_tan_pos',1.885,.43*s,1.285,0,s,0,.04);
}
const sets={aft:[2,8,14,20],fore:[3,9,15,21],rollPlus:[4,16],rollMinus:[5,17],
 pitchPlus:[2,15],pitchMinus:[3,14],yawPlus:[8,21],yawMinus:[9,20],
 abort:[0,1,6,7,12,13,18,19],off:[]};
function wrench(mode,power=1){
 let force=[0,0,0],torque=[0,0,0],rated=0;
 for(const i of sets[mode]||[]){
  const p=ports[i],n=p.forceN*Math.min(1,Math.max(0,power)),f=scale(p.thrust,n);
  force=sum(force,f);torque=sum(torque,cross(p.position,f));rated+=n;
 }
 return {force,torque,rated};
}
// Universe approximation. Six-second escape window, constant 235 s Isp.
// Flow follows gross chamber thrust. RK4 gets the net axial component.
const escape=wrench('abort');
function abortStep(remaining,dt,fuel){
 const span=Math.min(Math.max(0,remaining),dt,Math.max(0,fuel)*G*235/escape.rated);
 const power=dt>0?span/dt:0;
 return {mode:power?'abort':'off',power,thrustN:-escape.force[2]*power,spent:span*escape.rated/(G*235)};
}
function inventory(capsule,declared,shield=0){
 // Baseline wet mass includes the entire onboard supply; do not add it twice.
 if(!Number.isFinite(capsule)||capsule<=CAPACITY)throw new RangeError('Invalid Dragon wet mass');
 const base=capsule,onboardKg=CAPACITY;
 const dryKg=base-onboardKg+shield,kitKg=Math.max(0,declared),fuelKg=onboardKg+kitKg;
 return {onboardKg,kitKg,dryKg,fuelKg,flownMassKg:dryKg+fuelKg};
}
// Reconcile from total after each integrator debit, including terminal
// partial steps. Kit is consumed first to preserve the onboard reserve.
function sync(p){
 if(!p||p.spacecraft!=='crew-dragon')return;
 p.onboardKg=Math.min(p.onboardKg??CAPACITY,p.fuelKg);
 p.kitKg=Math.max(0,p.fuelKg-p.onboardKg);
 p.massKg=p.dryKg+p.fuelKg;
}
function pulse(p,mode,seconds){
 if(!p||p.spacecraft!=='crew-dragon'||!sets[mode]||mode==='abort'||mode==='off'||!(seconds>0)||!(p.fuelKg>0))return null;
 const w=wrench(mode),dt=Math.min(seconds,p.fuelKg*G*300/w.rated),m=p.dryKg+p.fuelKg;
 p.fuelKg=Math.max(0,p.fuelKg-w.rated*dt/(G*300));sync(p);
 const k=G*300/w.rated*Math.log(m/p.massKg);
 return {mode,power:dt/seconds,dt,dv:scale(w.force,k),angularImpulse:scale(w.torque,dt)};
}
// Bank control uses a real couple about the longitudinal axis. Universe
// approximation: solid cylinder inertia, paired valve impulses, 120 ms max
// on-time per control tick. Integrate residual spin even when out of fuel.
function steer(p,rv,dt,maxRate){
 delete p.attitudeJet;
 const delta=rv.bankCommandRad-rv.bankRad,rate=rv.rollRate||0;
 if(!(dt>0)||(!delta&&!rate))return;
 const inertia=.5*(p.dryKg+p.fuelKg)*1.85**2;
 const accel=wrench('rollPlus').torque[2]/inertia;
 const desired=Math.sign(delta)*Math.min(maxRate,Math.sqrt(2*accel*Math.abs(delta)),Math.abs(delta)/dt);
 const diff=desired-rate;
 const fired=Math.abs(diff)>1e-7&&pulse(p,diff>0?'rollPlus':'rollMinus',Math.min(dt,.12,Math.abs(diff)/accel));
 const change=fired?fired.angularImpulse[2]/inertia:0;
 rv.rollRate=rate+change;
 rv.bankRad+=rv.rollRate*dt-change*(fired?.dt||0)/2;
 if(fired){
  p.attitudeJet={mode:fired.mode,power:Math.min(1,fired.dt/dt)};
  if(!rv.kitAttached)rv.massKg=rv.trunkJettisoned?9500+p.fuelKg:p.massKg; /* deep-local-44 trunk mass must not creep back via steering sync */
 }
}
// Aft or fore translation from the actual integrated command. Coasting,
// torn-down assemblies, and service engines cannot leave a latched plume.
function command(prop){
 if(!prop||prop.spacecraft!=='crew-dragon')return null;
 if(!(prop.actualThrustN>0))return prop.attitudeJet||null;
 return {mode:prop.jetMode==='fore'?'fore':'aft',power:Math.min(1,prop.actualThrustN/1600)};
}
// All nozzle origins are at their exit plane. +Z of each mesh points
// downstream. A single lathed profile supplies all throats, collars and lips.
function geometry(T){
 const xyz=[],rgb=[],index=[];
 function ring(fn,color,count){
  const first=xyz.length/3,c=new T.Color(color);
  for(let j=0;j<count;j++){
   xyz.push(...fn(j));rgb.push(c.r,c.g,c.b);
   if(first){const a=first+j,b=first+(j+1)%count;index.push(a-count,b-count,a,b-count,b,a);}
  }
 }
 function finish(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(index);
  g.computeVertexNormals();xyz.length=rgb.length=index.length=0;return g;
 }
 const profile=[
  [.001,-1.85,0x181817],[.87,-1.85,0x373737],[.87,-1.7,0x6d6963],[.65,-1.68,0x292621],
  [.65,-1.48,0x696663],[.76,-1.46,0xc8c3b9],[.76,-1.37,0x514f4c],[.68,-1.36,0x353334],
  [.85,-.97,0x686760],[.98,-.93,0xddd5c8],[.98,-.86,0x656362],[.87,-.84,0x3a3736],
  [.89,-.7,0x827869],[.985,-.68,0xc8c4bc],[.985,-.62,0x555452],[.9,-.61,0x343131],
  [.94,-.39,0x756f63],[1,-.36,0xc9beb0],[1,-.31,0x626064],[.95,-.3,0x302b29],
  [1,-.04,0x868277],[1,0,0xfff6e0],[.924,0,0xc4b89d],[.921,-.04,0x514838],
  [.84,-.39,0x302726],[.63,-.84,0x1d191a],[.38,-1.22,0x090a0c],[0,-1.23,0x030405]];
 for(const [r,z,c] of profile)ring(j=>[Math.cos(j*Math.PI/24)*r,Math.sin(j*Math.PI/24)*r,z],c,48);
 const bell=finish();
 // Recess liner, beveled thermal lip and ceramic rails, curved to the
 // existing lower wall. Four copies share the same vertex data.
 const outline=[[-.45,.56],[-.44,.81],[-.36,1.54],[-.29,1.75],[-.23,1.81],[.23,1.81],[.29,1.75],[.36,1.54],[.44,.81],[.45,.56],[.36,.52],[-.36,.52]];
 for(const [sz,depth,c] of [[1.08,-.138,0x676971],[1.04,-.018,0xd6d9df],[1.02,-.008,0xe9edf2],[1,.002,0xf6f6f6],[.97,.001,0xbac0cb],[.94,-.006,0x484951],[.92,-.012,0x14151b],[.86,-.012,0x07090d],[.8,-.016,0x202027],[.01,-.016,0x0a0a0e],[0,-.016,0x111318]]){
  ring(j=>{let [x,h]=outline[j];x*=sz;h=1.16+(h-1.16)*sz;
   return [x,h,1.878+depth-.15*x*x-.033*(h-1.1)];},c,outline.length);
 }
 const housing=finish();
 // An asymmetric saddle spans the original unpopulated cutout to the
 // diagonal mount without modifying any authored vertices or UVs.
 const contours=[[.39,1.834,.63],[.45,1.878,.63],[.5,1.884,.63],[.56,1.901,.62],
 [1.1,1.897,.60],[1.46,1.894,.57],[1.76,1.89,.51],[1.88,1.882,.46],[1.91,1.84,.44],[1.94,1.7,.39]];
 for(let j=0;j<contours.length;j++){
  const [h,r,span]=contours[j];
  // Endpoints meet under the housing. Drop the outer rim into the wall.
  ring(i=>{
   const a=span*Math.min(1,i/19),rad=i===20?r-.25:r-.062*Math.max(0,1-i/9);
   return [rad*Math.sin(a),h,rad*Math.cos(a)];
  },j<2?0x272932:j<4?0x484850:0xcfd1d3,21);
 }
 // Omit wraparound triangles between open arc endpoints.
 const saddle=finish();saddle.setIndex(Array.from(saddle.index.array).filter((_,i)=>Math.floor(i/6)%21!==20));
 return {bell,housing,saddle};
}
const map=v=>[v[0],-v[2],v[1]];
function matrices(T){
 const axis=new T.Vector3(0,0,1);
 return ports.map(p=>new T.Matrix4().compose(new T.Vector3(...map(p.position)),
  new T.Quaternion().setFromUnitVectors(axis,new T.Vector3(...map(p.exhaust))),
  new T.Vector3().setScalar(p.radius)));
}
function mount(T,i){
 const a=quadAngles[i]*Math.PI/180;
 return new T.Matrix4().makeRotationY(Math.PI/2-a).setPosition(0,-CG,0);
}
// One pooled, depth-tested plume pass. Transparent side walls carry
// turbulent emission with rapid axial advection and a soft downstream falloff.
function makePlumes(T){
 const g=new T.CylinderGeometry(1,3.7,1,28,16,true);
 // Cylinder bottom is the wide downstream end; rotate it toward +Z.
 g.translate(0,-.5,0).rotateX(-Math.PI/2);
 const clock={value:0},hot={value:0},gain={value:0};
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 uniforms:{clock,hot,gain},vertexShader:`
 varying vec3 vPos;varying float seed,edge;uniform float clock,hot;
 void main(){
  vec3 dir=normalize(mat3(modelViewMatrix)*instanceMatrix[2].xyz);
  vec3 view=normalize(-(modelViewMatrix*instanceMatrix*vec4(position,1.)).xyz);
  vec3 radial=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(position.xy,0.));
  edge=dot(radial,normalize(cross(dir,view)+vec3(.000001)));
  vPos=position;seed=instanceMatrix[3].x*7.7+instanceMatrix[3].z*12.87;
  float z=clamp(position.z,0.,1.); float a=atan(position.y,position.x);
  float flutter=sin(a*5.+z*19.-clock*23.+seed)*.16+sin(a*9.-z*27.+clock*31.)*.09+sin(a*17.+z*41.-clock*47.+seed*2.)*.05;
  vec3 displaced=position; displaced.xy*=1.+hot*z*(.62+flutter)+ (1.-hot)*z*.18;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(displaced,1.);
 }`,
 fragmentShader:`
 varying vec3 vPos;varying float seed,edge;uniform float clock,hot,gain;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
  float z=clamp(vPos.z,0.,1.);
  
  float q=abs(edge);
  float arc=atan(vPos.y,vPos.x),t=clock*(13.+hot*7.);
  float n=noise(vec2(arc*3.+seed,z*10.-t))*.63+noise(vec2(arc*8.+seed,z*28.-t*1.8))*.37;
  float tail=pow(1.-z,mix(2.2,1.45,hot)),streak=.42+.92*n;
  float shock=exp(-5.*z)*(.5+.5*cos(z*45.-n*1.5));
  vec3 cold=mix(vec3(.58,.55,.50),vec3(.99,.96,.90),exp(-z*15.));
  vec3 flame=mix(vec3(1.,.22,.045),vec3(1.,.83,.43),tail*streak);
  vec3 tint=mix(cold,flame,hot);
  float sigma=mix(.78,.53,hot)-.20*z+(n-.5)*mix(.5,.34,hot);
  float glow=exp(-q*q/(sigma*sigma));
  float core=exp(-q*q*11.)*exp(-z*5.);
  float shear=noise(vec2(arc*13.+seed,z*42.-t*2.3));
  float a=tail*streak*(glow*(.57+shock)*mix(.65,1.3,shear)+1.5*core)*gain*(1.-smoothstep(.79,1.,q));
  gl_FragColor=vec4(tint,a*mix(.15,2.15,hot));
 }`});
 const mesh=new T.InstancedMesh(g,material,8);mesh.name='Dragon pooled exhaust';mesh.visible=false;
 mesh.frustumCulled=false;mesh.renderOrder=4;
 return {mesh,clock,hot,gain};
}
const rigs=new WeakMap();
function saddles(T,saddle){
 // A reflected instance would invert front-face winding. Mirror vertices
 // into one static geometry instead, preserving one draw per material.
 const skirts=new T.BufferGeometry(),F=[],B=[],C=[];
 for(let i=0;i<4;i++){
  const matrix=mount(T,i),v=new T.Vector3(),base=B.length/3;
  for(let j=0;j<saddle.attributes.position.count;j++){
   v.fromBufferAttribute(saddle.attributes.position,j);
   if(i%2)v.x=-v.x;
   B.push(...v.applyMatrix4(matrix).toArray());
  }
  C.push(...saddle.attributes.color.array);
  for(let j=0;j<saddle.index.count;j+=3){
   const tri=Array.from(saddle.index.array.subarray(j,j+3),x=>base+x);
   F.push(...(i%2?tri.reverse():tri));
  }
 }
 skirts.setAttribute('position',new T.Float32BufferAttribute(B,3));skirts.setAttribute('color',new T.Float32BufferAttribute(C,3));
 skirts.setIndex(F);skirts.computeVertexNormals();saddle.dispose();
 return skirts;
}
function attach(T,section){
 if(!section||!section.root)return;
 const body=section.root;
 if(rigs.has(body))return rigs.get(body);
 const group=new T.Group();group.name='Dragon propulsion';
 // The asymmetric solar fin biases the total assembly bounding box.
 // Take the centre of the capsule panels alone for the thrust axis.
 const box=new T.Box3();for(const sample of section.samples)if(/^dragon_capsule_surface/i.test(sample.name)){
  for(const p of sample.bounds)box.expandByPoint(new T.Vector3(...p));
 }
 if(box.isEmpty())return;
 box.getCenter(group.position);group.position.y=section.y+CG;body.add(group);
 body.traverse(o=>{if(o.isMesh&&/dragon_(?:capsule|outer)_surface/i.test(o.name)){if(o.geometry?.index)o.geometry.computeVertexNormals();const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms)if(m&&'flatShading' in m){m.flatShading=false;if('roughness' in m)m.roughness=Math.min(m.roughness??.45,.42);m.needsUpdate=true;}}});
 const {bell,housing,saddle}=geometry(T),matricesLocal=matrices(T);
 const nozzles=new T.InstancedMesh(bell,new T.MeshStandardMaterial({vertexColors:true,metalness:.82,roughness:.34,flatShading:false,envMapIntensity:.85,side:T.DoubleSide}),24);
 const pods=new T.InstancedMesh(housing,new T.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.06,flatShading:false,envMapIntensity:.7,side:T.DoubleSide}),4);
 nozzles.name='Dragon bells';pods.name='Dragon quad fairings';
 for(let i=0;i<4;i++)pods.setMatrixAt(i,mount(T,i));
 ports.forEach((p,i)=>{
  nozzles.setMatrixAt(i,matricesLocal[i]);
  const marker=new T.Object3D();marker.name=p.name;marker.matrixAutoUpdate=false;
  marker.matrix.copy(matricesLocal[i]);marker.matrix.decompose(marker.position,marker.quaternion,marker.scale);
  marker.userData={...p,exhaustLocal:map(p.exhaust)};group.add(marker);
 });
 const skirts=saddles(T,saddle);
 const rails=new T.Mesh(skirts,pods.material);rails.name='Quad mounting saddles';
 group.add(pods,nozzles,rails);group.updateMatrix();group.updateMatrixWorld(true);
 let plumes,lastKey='',m=new T.Matrix4(),k=new T.Vector3();
 function update(state,time){
  const firing=sets[state?.mode]||[],power=Math.max(0,Math.min(1,state?.power||0));
  if(!power||!firing.length||!group.visible){if(plumes)plumes.mesh.visible=false;return;}
  if(!plumes){plumes=makePlumes(T);group.add(plumes.mesh);}
  const {mesh,clock,hot,gain}=plumes,abort=state.mode==='abort';
  mesh.visible=true;clock.value=time%300;hot.value=+abort;gain.value=Math.sqrt(power);
  if(lastKey!==state.mode){
   lastKey=state.mode;mesh.count=firing.length;
   firing.forEach((i,j)=>{
    m.copy(matricesLocal[i]).scale(k.set(abort?1.35:1.15,abort?1.35:1.15,abort?43:23));
    mesh.setMatrixAt(j,m);
   });
   mesh.instanceMatrix.needsUpdate=true;
  }
 }
 const rig={group,update};rigs.set(body,rig);return rig;
}
function pose(model,state,time){
 const body=model?.getObjectByName('Falcon9Crew_DragonExterior');if(body)rigs.get(body)?.update(state,time);
}
const api={CAPACITY,ports,sets,wrench,abortStep,inventory,sync,pulse,steer,command,attach,pose,geometry,matrices,mount,saddles,CG};
root.UniverseDraco=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis==='undefined'?window:globalThis);
