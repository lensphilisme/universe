// Meshoptimizer 0.25: MIT, see lib/meshoptimizer/LICENSE.md.
let S=null;
self.onmessage=async({data:m})=>{
 try{
  if(!S)S=(await import('./lib/meshoptimizer/meshopt_simplifier.module.js'+(self.location?.search||''))).MeshoptSimplifier;
  await S.ready;
  const {position,index,attributes,stride,weights}=m;
  if(!S.supported||position.length%3||index.length%3||position.length>450000||index.length>600000)throw Error('Unsupported scenery geometry');
  const scale=S.getScale(position,3),target=Math.max(3,Math.floor(index.length*.35/3)*3);
  if(!Number.isFinite(scale)||scale<=0)throw Error('Invalid mesh scale');
  const [indices,error]=S.simplifyWithAttributes(index,position,3,attributes,stride,weights,null,target,.008,['LockBorder']);
  if(!indices.length||indices.length%3||indices.length>=index.length*.8||!Number.isFinite(error)||error<0||error>.0081)throw Error('No useful bounded simplification');
  for(const i of indices)if(i>=position.length/3)throw Error('Invalid simplified index');
  self.postMessage({id:m.id,indices,error:error*scale},[indices.buffer]);
 }catch(e){self.postMessage({id:m.id,error:String(e.message||e)});}
};
