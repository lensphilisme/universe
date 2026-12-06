/* SI units: m, s, kg. Newtonian point-mass educational flight, not certified guidance. */
(function(root){'use strict';
const G0=9.80665,C=299792458,AU=149597870700;
const bodies={
 sun:[695700000,1.32712440018e20,0,0],mercury:[2439700,2.2032e13,0,0],venus:[6051800,3.24859e14,65,15900],earth:[6371000,3.986004418e14,1.225,8500],moon:[1737400,4.9048695e12,0,0],mars:[3389500,4.282837e13,.015,11000],jupiter:[69911000,1.26686534e17,.16,27000],saturn:[58232000,3.7931187e16,.19,59500],uranus:[25362000,5.793939e15,.42,27700],neptune:[24622000,6.836529e15,.45,19700],io:[1821600,5.959916e12,0,0],europa:[1560800,3.202739e12,0,0],ganymede:[2634100,9.887834e12,0,0],callisto:[2410300,7.179289e12,0,0],titan:[2574730,8.978138e12,5.3,40000],enceladus:[252100,7.21037e9,0,0],triton:[1353400,1.4276e12,0,0],pluto:[1188300,8.696e11,0.00001,50000],charon:[606000,1.0588e11,0,0]};
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),norm=a=>Math.hypot(...a),unit=a=>mul(a,1/Math.max(1e-20,norm(a))),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function gravity(id,h){const b=bodies[id];return b?b[1]/Math.pow(b[0]+Math.max(0,h),2):null}
function density(id,h){const b=bodies[id];if(!b||!b[2])return 0;return b[2]*Math.exp(-Math.max(0,h)/b[3]);}
function atmosphere(id,h,v,beta=350){const rho=density(id,h),drag=rho*v*v/(2*beta);return {rho,drag,q:.5*rho*v*v,g:gravity(id,h),load:drag/G0,heat:rho>0?1.83e-4*Math.sqrt(rho/.8)*v*v*v:0};}
function field(p,points){let a=[0,0,0];for(const b of points){const delta=sub(b.p,p),r=Math.max(b.radius||1,norm(delta));a=add(a,mul(delta,b.mu/(r*r*r)));}return a;}
function start(p,v){return {p:p.slice(),v:v.slice(),elapsed:0,proper:0,load:0,distance:0,arrived:false};}
function step(s,dt,target,points,limit,cruise){
 const d=sub(target.p,s.p),r=norm(d),rel=sub(s.v,target.v),n=unit(d),g=field(s.p,points);
 const speed=Math.min(cruise,Math.sqrt(2*limit*Math.max(0,r-1000))*.85);
 const desired=add(target.v,mul(n,speed)),err=sub(desired,s.v),mag=norm(err);
 // bounded autopilot thrust, cancels modeled gravity where thrust budget allows.
 const cmd=sub(mul(err,1/Math.max(2,dt*4)),g),thrust=mul(cmd,Math.min(1,limit/Math.max(1e-20,norm(cmd))));
 const acc=add(g,thrust),old=s.p;s.p=add(s.p,add(mul(s.v,dt),mul(acc,.5*dt*dt)));s.v=add(s.v,mul(acc,dt));s.elapsed+=dt;s.proper+=dt*Math.sqrt(Math.max(0,1-Math.min(.999999,norm(s.v)/C)**2));s.load=norm(thrust)/G0;s.distance+=norm(sub(s.p,old));
 s.arrived=norm(sub(target.p,s.p))<Math.max(1500,limit*dt*dt*2)&&norm(rel)<Math.max(30,limit*dt*2);return s;
}
function entry(id,s,dt,beta=350){const a=atmosphere(id,s.h,s.v,beta),g=a.g||0;const vertical=Math.max(.1,Math.min(1,s.angle||.17));s.v=Math.max(0,s.v+(g*vertical-a.drag)*dt);s.h=Math.max(0,s.h-s.v*vertical*dt);s.elapsed+=dt;s.metrics=a;return s;}
root.UniversePhysics={G0,C,AU,bodies,add,sub,mul,norm,unit,dot,gravity,density,atmosphere,field,start,step,entry};
})(typeof window==='undefined'?globalThis:window);