// Lossy mobile derivative only. Original master and high-quality compressed
// asset remain untouched. Keep the graph, all named nodes and animation bindings.
import {NodeIO, PropertyType} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {simplifyPrimitive, dedup, prune} from '@gltf-transform/functions';
import {MeshoptSimplifier} from 'meshoptimizer';
await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc=await io.read(process.argv[2]), root=doc.getRoot();
const count=p=>p.getMode()===4?(p.getIndices()?.getCount()||p.getAttribute('POSITION')?.getCount()||0)/3:0;
const active=new Set();function visit(n){if(n.getMesh())active.add(n.getMesh());n.listChildren().forEach(visit);}
root.getDefaultScene().listChildren().forEach(visit);
const total=()=>[...active].reduce((s,m)=>s+m.listPrimitives().reduce((a,p)=>a+count(p),0),0);
const before=total();
// Preserve original Dragon mesh streams, including all UV seams, paint,
// glass, articulated shell pieces and cabin. Never weld or simplify them.
// Global weld is intentionally omitted: it can modify protected streams.
const protectedMeshes=new Set();
const upper=root.listNodes().find(n=>n.getName()==='V26_Upper_stack_visual_ROOT');
if(!upper)throw Error('Original Dragon upper assembly missing');
function protect(n){if(n.getName().toLowerCase().replace(/[^a-z0-9]/g,'').includes('secondstage'))return;if(n.getMesh())protectedMeshes.add(n.getMesh());n.listChildren().forEach(protect);}
protect(upper);
if(!protectedMeshes.size)throw Error('No original Dragon geometry to protect');
const originalCounts=new Map([...protectedMeshes].flatMap(m=>m.listPrimitives().map(p=>[p,count(p)])));
let simplified=0,skipped=0;
for(const mesh of root.listMeshes())for(const p of mesh.listPrimitives()){
 const n=count(p);if(protectedMeshes.has(mesh)||n<180||!p.getIndices()||p.getAttribute('JOINTS_0')||p.listTargets().length){skipped++;continue;}
 simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio:.30,error:.003,lockBorder:false,cleanup:false});
 if(!p.getIndices()?.getCount())throw Error('Primitive vanished: '+mesh.getName());
 simplified++;
}
// Remove only orphaned accessors; preserve node graph, animation data, and meshes.
await doc.transform(prune({propertyTypes:[PropertyType.ACCESSOR],keepAttributes:true,keepIndices:true,keepLeaves:true}),dedup({propertyTypes:[PropertyType.ACCESSOR,PropertyType.MATERIAL]}));
for(const [p,n] of originalCounts)if(count(p)!==n)throw Error('Protected Dragon primitive changed');
const after=total();console.log(JSON.stringify({activeTrianglesBefore:before,activeTrianglesAfter:after,ratio:after/before,simplified,skipped,protectedDragonMeshes:protectedMeshes.size,protectedDragonPrimitives:originalCounts.size}));
if(after>=before*.85)throw Error('Mobile variant did not sufficiently reduce active triangles');
await io.write(process.argv[3],doc);
