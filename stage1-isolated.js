import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const state=window.Stage1Inspection={phase:'loading',error:null};
try{
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(1);renderer.setSize(3840,2160,false);
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.debug.checkShaderErrors=true;
 renderer.debug.onShaderError=(gl,program,vs,fs)=>{throw Error('Shader compile: '+gl.getProgramInfoLog(program)+' '+gl.getShaderInfoLog(vs)+' '+gl.getShaderInfoLog(fs));};
 document.body.appendChild(renderer.domElement);
 const scene=new T.Scene();scene.background=new T.Color(0x30383f);
 const gltf=await new GLTFLoader().loadAsync('./qa-stage1.glb');
 const booster=gltf.scene.getObjectByName('V26_Booster_visual_ROOT');if(!booster)throw Error('Original booster missing');
 scene.add(gltf.scene);scene.updateMatrixWorld(true);
 state.phase='material';
 const report=window.UniverseVehicleDetail.apply(T,booster,null,null);
 if(!report?.stage1Livery?.applied)throw Error('Original livery paint failed: '+JSON.stringify(report?.stage1Livery));
 state.report=report.stage1Livery;
 let meshCount=0;
 booster.traverse(o=>{if(o.isMesh){meshCount++;if(/exhaust|flame|plume|smoke|particle|helper|collision|shadow plane|educational_display|illustrative_volume|avionics_exhibit|display_ring/i.test(o.name))o.visible=false;}});
 state.meshCount=meshCount;
 const bounds=new T.Box3();
 booster.traverseVisible(o=>{if(!o.isMesh)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();bounds.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));});
 if(bounds.isEmpty())throw Error('Empty booster');
 const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
 state.bounds=[bounds.min.toArray(),bounds.max.toArray()];
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
 const environment=pmrem.fromScene(room,.04);scene.environment=environment.texture;scene.environmentIntensity=.35;room.dispose();pmrem.dispose();
 scene.add(new T.HemisphereLight(0xe4edf8,0x827b70,.65));
 for(const [x,y,z,intensity,color] of [[1,2,2,2.0,0xfff6ea],[-2,.7,-1,1.15,0xe3edff],[0,-2,1,.8,0xfff6ea]]){
  const light=new T.DirectionalLight(color,intensity);light.position.copy(center).addScaledVector(new T.Vector3(x,y,z).normalize(),size.length()*2);light.target.position.copy(center);scene.add(light,light.target);
 }
 const camera=new T.PerspectiveCamera(38,3840/2160,.02,500);
 const axes={front:[0,0,1],rear:[0,0,-1],left:[-1,0,0],right:[1,0,0],quarter:[1,.25,1],top:[0,1,0],bottom:[0,-1,0]};
 const aim=new T.Vector3(Math.cos(report.stage1Livery.layout.axis),0,Math.sin(report.stage1Livery.layout.axis)).transformDirection(booster.matrixWorld);
 const paint=report.stage1Livery;
 const mid=new T.Vector3(paint.skinCenter[0],paint.skinMinY+paint.skinHeight*paint.layout.centerHeight,paint.skinCenter[2]).applyMatrix4(booster.matrixWorld);
 const closeHalf=paint.layout.logoHeight*.57;
 const up=new T.Vector3(0,1,0);
 state.capture=(view)=>{
  const close=view.startsWith('livery'),farSide=view==='livery-rear';
  const dir=close?aim.clone().multiplyScalar(farSide?-1:1):new T.Vector3(...axes[view]).normalize();
  const focus=close?mid:center;
  camera.up.copy(up);if(Math.abs(dir.y)>.95)camera.up.set(0,0,view==='top'?-1:1);
  const right=new T.Vector3().crossVectors(camera.up,dir).normalize(),vup=new T.Vector3().crossVectors(dir,right).normalize(),v=Math.tan(camera.fov*Math.PI/360),h=v*camera.aspect;
  let distance=.1;
  const frame=close?new T.Box3(new T.Vector3(center.x-size.x*.5,mid.y-closeHalf,center.z-size.z*.5),new T.Vector3(center.x+size.x*.5,mid.y+closeHalf,center.z+size.z*.5)):bounds;
  for(const x of [frame.min.x,frame.max.x])for(const y of [frame.min.y,frame.max.y])for(const z of [frame.min.z,frame.max.z]){
   const q=new T.Vector3(x,y,z).sub(focus);
   distance=Math.max(distance,q.dot(dir)+Math.max(Math.abs(q.dot(right))/h,Math.abs(q.dot(vup))/v)*1.12);
  }
  camera.position.copy(focus).addScaledVector(dir,distance);camera.lookAt(focus);camera.updateProjectionMatrix();
  renderer.render(scene,camera);
  return renderer.domElement.toDataURL('image/png');
 };
 state.phase='ready';console.log('Isolated original V60 ready',JSON.stringify({bounds:state.bounds,meshCount,livery:state.report}));
}catch(e){state.phase='error';state.error=String(e.stack||e);console.error(state.error);}
