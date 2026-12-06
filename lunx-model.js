(function(){'use strict';
function named(root,name){let hit;root.traverse(o=>{if(!hit&&o.name===name)hit=o;});return hit;}
window.loadLunxAsset=async function(T,L,parent,file){
 if(L.model)throw Error('Reload before replacing imported asset');
 const {GLTFLoader}=await import('https://esm.sh/three@0.180.0/examples/jsm/loaders/GLTFLoader.js');const url=URL.createObjectURL(file);let gltf;try{gltf=await new GLTFLoader().loadAsync(url);}finally{URL.revokeObjectURL(url);}
 const root=gltf.scene,booster=named(root,'V26_Booster_visual_ROOT'),upper=named(root,'V26_Upper_stack_visual_ROOT');if(!booster||!upper)throw Error('Expected LUNX V26+ assembly');
 root.position.copy(L.padPos).add(new T.Vector3(-14,-2.5,0));parent.add(root);parent.updateMatrixWorld(true);
 const mixer=new T.AnimationMixer(root),actions={};for(const name of ['V26_Crew_access_arm_retract','V26_Grid_fin_deployment','V26_Landing_leg_deployment']){const clip=gltf.animations.find(a=>a.name===name);if(clip){const a=mixer.clipAction(clip);a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;actions[name]=a;}}
 const offset=(stage,obj)=>stage.matrixWorld.clone().invert().multiply(obj.matrixWorld),b=offset(L.s1,booster),u=offset(L.s2,upper),tmp=new T.Matrix4();
 function follow(o,s,off){s.updateWorldMatrix(true,false);o.parent.updateWorldMatrix(true,false);tmp.copy(o.parent.matrixWorld).invert().multiply(s.matrixWorld).multiply(off);tmp.decompose(o.position,o.quaternion,o.scale);o.updateMatrixWorld(true);}
 function pose(name,f){const a=actions[name];if(a){a.enabled=true;a.play();a.paused=true;a.time=Math.max(0,Math.min(1,f))*a.getClip().duration;}}
 L.s1.children.filter(o=>o!==L.flame).forEach(o=>o.visible=false);L.s2.children.filter(o=>o!==L.flame2).forEach(o=>o.visible=false);L.legacyTower.visible=false;L.legacyPad.forEach(o=>o.visible=false);
 function update(st){const t=st?st.t:-10;pose('V26_Crew_access_arm_retract',(t+10)/9);pose('V26_Grid_fin_deployment',(t-80)/10);pose('V26_Landing_leg_deployment',(t-180)/10);mixer.update(0);follow(booster,L.s1,b);follow(upper,L.s2,u);L.s1.userData.legs.forEach(x=>x.visible=false);upper.visible=L.s2.visible;}
 L.model={update,reset(){mixer.stopAllAction();update(null);}};L.model.reset();
};})();