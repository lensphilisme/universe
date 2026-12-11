// Compare real original textures and their transcoded KTX2 derivatives on
// the same WebGL renderer. This samples base-level texels, not a beauty render.
import {chromium} from 'playwright';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const [original,candidate,out]=process.argv.slice(2);
assert.ok(original&&candidate&&out);
function unpack(path){
 const b=readFileSync(path);assert.equal(b.readUInt32LE(0),0x46546c67);
 const n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n)),start=20+n+8;
 return {j,image(i){const im=j.images[i],v=j.bufferViews[im.bufferView];assert.equal(v.buffer,0);return {body:b.subarray(start+(v.byteOffset||0),start+(v.byteOffset||0)+v.byteLength),mime:im.mimeType};}};
}
const a=unpack(original),b=unpack(candidate),pairs=[];
// The structural verifier pairs image resources, not glTF sampler+image
// texture references, which may be deduplicated by the encoder.
assert.equal(a.j.images.length,b.j.images.length);
for(let i=0;i<b.j.images.length;i++){
 if(b.j.images[i].mimeType!=='image/ktx2')continue;
 assert.ok(['image/png','image/jpeg','image/webp'].includes(a.j.images[i].mimeType));
 pairs.push({i,a:a.image(i),b:b.image(i)});
}
mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','18776','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;const report={method:'WebGL2 actual KTX2 transcode; matched nearest base-level texels, max 256x256 samples per texture; linear shader output; not assembled scene fidelity',pairs:[],errors:[],passed:false};
const save=()=>writeFileSync(out+'/texture-fidelity.json',JSON.stringify(report,null,2));
try{
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:18776/')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage();
 page.on('pageerror',e=>report.errors.push(e.message));
 await page.route('**/texture-probe',r=>r.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/lib/three-r180/build/three.module.js","three/addons/":"/lib/three-r180/examples/jsm/"}}</script><body></body>'}));
 await page.route('**/texture-data/**',r=>{const [,id,kind]=new URL(r.request().url()).pathname.split('/').slice(1);const p=pairs.find(p=>p.i===Number(id));const v=p?.[kind];return v?r.fulfill({body:v.body,contentType:v.mime}):r.fulfill({status:404});});
 await page.goto('http://127.0.0.1:18776/texture-probe');
 await page.evaluate(async()=>{
  const T=await import('three'),{KTX2Loader}=await import('three/addons/loaders/KTX2Loader.js');
  const renderer=new T.WebGLRenderer({antialias:false,alpha:true});renderer.setSize(256,256);renderer.toneMapping=T.NoToneMapping;
  const loader=new KTX2Loader().setTranscoderPath('/lib/three-r180/examples/jsm/libs/basis/').setWorkerLimit(1).detectSupport(renderer);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2);camera.position.z=1;
  const material=new T.ShaderMaterial({uniforms:{map:{value:null}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D map;varying vec2 v;void main(){gl_FragColor=texture2D(map,v);}',depthTest:false,depthWrite:false,blending:T.NoBlending,toneMapped:false});
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
  const target=new T.WebGLRenderTarget(256,256,{depthBuffer:false,stencilBuffer:false});
  window.compare=async i=>{
   let original,compressed;
   try{
    compressed=await loader.loadAsync('/texture-data/'+i+'/b');
    original=await new T.TextureLoader().loadAsync('/texture-data/'+i+'/a');
    original.colorSpace=compressed.colorSpace;original.flipY=false;
    const w=Math.min(256,original.image.width),h=Math.min(256,original.image.height);target.setSize(w,h);
    function sample(tex){tex.minFilter=tex.magFilter=T.NearestFilter;tex.generateMipmaps=false;tex.needsUpdate=true;material.uniforms.map.value=tex;renderer.setRenderTarget(target);renderer.render(scene,camera);const pixels=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(target,0,0,w,h,pixels);return pixels;}
    const x=sample(original),y=sample(compressed);let sum=0,alpha=0,large=0,max=0;
    for(let j=0;j<x.length;j++){const d=Math.abs(x[j]-y[j]);if(j%4===3)alpha+=d*d;else{sum+=d*d;max=Math.max(max,d);if(d>32)large++;}}
    const rmse=Math.sqrt(sum/(w*h*3)),alphaRMSE=Math.sqrt(alpha/(w*h));
    return {i,width:original.image.width,height:original.image.height,sampled:w*h,format:compressed.format,rmse,alphaRMSE,psnr:rmse?20*Math.log10(255/rmse):99,largeErrorFraction:large/(w*h*3),max};
   }finally{renderer.setRenderTarget(null);original?.dispose();compressed?.dispose();}
  };
 });
 for(const p of pairs){
  const result=await page.evaluate(i=>window.compare(i),p.i);
  result.passed=result.psnr>=30&&result.alphaRMSE<=8&&result.largeErrorFraction<=.02;
  report.pairs.push(result);save();
 }
 report.passed=report.errors.length===0&&report.pairs.every(p=>p.passed);save();
 console.log('Texture transcode QA',JSON.stringify({tested:report.pairs.length,failed:report.pairs.filter(p=>!p.passed).map(p=>p.i),passed:report.passed}));
 assert.ok(report.passed,'Texture visual fidelity gate failed');
}finally{save();await browser?.close();server.kill();}
