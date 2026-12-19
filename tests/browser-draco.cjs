const {chromium}=require('playwright'),fs=require('fs'),{spawn}=require('child_process');
const server=spawn('python3',['-m','http.server','18770','--bind','127.0.0.1'],{stdio:'ignore'});
const path=require('node:path');
const dir=process.env.OUT||fs.mkdtempSync(require('node:os').tmpdir()+'/universe-jets-');
console.log('Rendering production capsule with test valve commands to',dir);
let b;
(async()=>{
b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
let p=await b.newPage({viewport:{width:1024,height:900}});p.on('pageerror',e=>console.log(e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-400))});
await p.goto('http://127.0.0.1:18770/README.md');
await p.evaluate(()=>{document.body.innerHTML='';document.body.style.margin='0'});
await p.addScriptTag({type:'importmap',content:JSON.stringify({imports:{three:'/lib/three-r180/build/three.module.js','three/addons/':'/lib/three-r180/examples/jsm/'}})});
for(let x of ['lib/three.min','universe-physics','universe-return-visual','universe-vehicle-detail','universe-cabin-hero','universe-draco','lunx-model','lunx-assets']){
 if(fs.existsSync(x+'.js'))await p.addScriptTag({url:'/'+x+'.js'});
}
console.log(await p.evaluate(async()=>{
 const T=THREE,r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(1024,900);document.body.append(r.domElement);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.17;
 const s=new T.Scene(),cam=new T.PerspectiveCamera(34,1024/900,.04,90);
 const m=await LunxModel.loadPhysicalReturn(T,'lunx-dragon-v60');s.add(m.group);
 const st=UniversePhysics.start([0,0,0],[0,0,0]);UniversePhysics.beginEarthReturn(st);m.pose(st);m.group.visible=true;
 s.background=new T.Color(0x060c17);s.add(new T.HemisphereLight(0xf4f7ff,0x899ebf,1.42));
 for(let [x,y,z,w,col] of [[5,4,1,3.4,0xfff5ea],[-3,2,1,2,0x9cbbff],[1,-3,-4,1,0xbad2ff]]){let l=new T.DirectionalLight(col,w);l.position.set(x,y,z);s.add(l)}
 const sec=UniverseVehicleDetail.dragonSection(T,m.group); window.draw=(angle,h,D,y,state)=>{
 const a=angle*Math.PI/180;const R=D<5?1.83:0;
 cam.position.set(Math.cos(a)*D,h,Math.sin(a)*D);cam.lookAt(Math.cos(a)*R,y,Math.sin(a)*R);if(D===0){cam.position.set(0,-11,.01);cam.lookAt(0,-2,0);}
 if(window.UniverseDraco)UniverseDraco.pose(m.group,state,1.37);
 r.render(s,cam);return r.domElement.toDataURL().split(',')[1];};
 return [sec.y,sec.center.toArray(),sec.bounds.max.y,sec.root.localToWorld(new T.Vector3(sec.center.x,sec.y,sec.center.z)).toArray()];
}));
for(let [n,a,h,D,y,state] of [['shield',0,0,0,0,null],['full',18,.28,9.5,0,null],['pod',45,-1.5,4.35,-1.09,null],['burn',34,-2.3,9.5,-.38,{mode:'aft',power:1}],['abort',18,-2.1,12.5,-1.35,{mode:'abort',power:1}],['close',59,-1.78,3.6,-1.19,{mode:'aft',power:1}]]){
 const data=await p.evaluate(args=>window.draw(...args),[a,h,D,y,state]);fs.writeFileSync(path.join(dir,n+'.png'),Buffer.from(data,'base64'));
}
})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(async()=>{await b?.close();server.kill()});
