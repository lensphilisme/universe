/* Photograph-based asphalt with metre-scaled UVs, separate road markings.
 * Existing painted markings and other site objects are retained. */
(function(){'use strict';
async function apply(T,L,group,obj,s){
 if(s.roadMaterialPromise)return s.roadMaterialPromise;
 s.roadMaterialPromise=(async()=>{
  const load=async(k,srgb)=>{const t=await new Promise((ok,bad)=>new T.TextureLoader().load('assets/terrain/road-'+k+'.jpg',ok,undefined,bad));t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;return t;};
  const [map,normal,roughness]=await Promise.all([load('albedo',true),load('normal',false),load('roughness',false)]);
  const mat=new T.MeshStandardMaterial({map,normalMap:normal,roughnessMap:roughness,normalScale:new T.Vector2(.65,.65),roughness:1,metalness:0,color:0xd6d6d6});
  let count=0;const p=new T.Vector3();
  function surface(o,force=false){
   if(!o.isMesh||!o.geometry?.attributes?.position||Array.isArray(o.material)||o.material.transparent)return;
   const n=(o.name+' '+(o.material.name||'')).toLowerCase();
   if(/stripe|marking|paint|line|curb|barrier|guard|post|sign|bollard|lamp/.test(n))return;
   if(!force&&!/asphalt|tarmac|road|pavement/.test(n))return;
   const g=o.geometry.clone(),pos=g.attributes.position,uv=new T.Float32BufferAttribute(new Float32Array(pos.count*2),2);
   o.updateWorldMatrix(true,false);
   for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);uv.setXY(i,p.x/3,p.z/3);}
   g.setAttribute('uv',uv);o.geometry=g;o.material=mat;o.receiveShadow=true;count++;
  }
  surface(s.road,true);const ring=obj.getObjectByName('env_asphalt_ring');ring?.traverse(o=>surface(o,true));obj.getObjectByName('env_roads')?.traverse(o=>surface(o));
  s.roadMaterials=count;
  // Matte edge paint, with dashed centreline on the authored service road.
  const len=s.road.geometry.parameters.depth,paint=new T.MeshStandardMaterial({color:0xbab9ab,roughness:.95,metalness:0});
  function strip(x,z,w,l){const m=new T.Mesh(new T.BoxGeometry(w,.008,l),paint);m.position.set(x,.096,z);m.name='Service road marking';s.road.add(m);}
  strip(-2.72,0,.10,len-1);strip(2.72,0,.10,len-1);
  for(let z=-len/2+4;z<len/2-4;z+=9)strip(0,z,.10,3);
  console.log('Photo asphalt material meshes',count);
 })().catch(e=>{console.warn('Asphalt PBR unavailable',e.message);s.roadMaterials=0;});
 return s.roadMaterialPromise;
}
window.UniverseRoadMaterials={apply};
})();