import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import '../universe-realism.js';import '../universe-physics.js';import '../universe-observer.js';import '../universe-descent-visual.js';
import Sim from '../universe-sim.js';
const O=globalThis.UniverseObserver,V=globalThis.UniverseDescentVisual;
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');

/* deep-local-85 (local only): remaining hot allocations in
 * universe-sim.js / universe-observer.js / universe-descent-visual.js /
 * universe-cinematic.js. Golden values captured from the pre-batch
 * modules; pooled/scalar code must reproduce them bit-identically
 * (deepStrictEqual on doubles, -0 distinguished). */

test('85-alloc golden: sim helpers bit-identical',()=>{
 assert.deepEqual(Sim.quatRotate([0.1,-0.2,0.3,0.9273618495495703],[100,50,-25]),[51.95276300900859, 99.27852022072207, 23.86809247747852]);
 assert.deepEqual(Sim.quatDerivative([0.1,-0.2,0.3,0.9273618495495703],[0.01,-0.02,0.03]),[0.004636809247747852, -0.009273618495495704, 0.013910427743243556, -0.006999999999999999]);
 assert.deepEqual(Sim.quatFromAxisAngle([3,-1,2],0.7),[0.2749298816087739, -0.0916432938695913, 0.1832865877391826, 0.9393727128473789]);
 assert.deepEqual(Sim.quatFromAxisAngle([0,0,0],0.7),[0, 0, 0, 1]); /* deep-local-101: zero axis is identity, unit quaternion (was non-unit w=cos) */
 const cg=Sim.cgOffsetTorque([100,-50,25],null);
 assert.equal(cg[0],0);assert.equal(cg[1],0);assert.ok(Object.is(cg[2],-0),'scalar cross preserves -0');
 assert.deepEqual(Sim.rcsTorque([10,-20,5],15),{"torque": [10, -15, 5], "saturated": true});
 assert.deepEqual(Sim.thrustVectorControl({thrust:800000,gimbalPitch:0.02,gimbalYaw:-0.03,cgOffset:[0.1,0,-0.2],enginePositionBody:[-10,0,0]}),{"directionBody": [0.9993501304058158, -0.029989501302422495, -0.01999866669333308], "forceBody": [799480.1043246526, -23991.601041937996, -15998.933354666464], "torqueBody": [4798.320208387599, -1693.2060172007477, 242315.17052357376]});
 assert.deepEqual(Sim.gravityAccelWithJ2([6771000,100000,-50000],'earth'),[-8.703184100176921, -0.1285361704353407, 0.06445257100611514]);
 assert.deepEqual(Sim.orbitalElements([6771000,100000,-50000],[-100,7600,300],Sim.BODIES.earth.mu,6371000),{"a": 6658712.023643341, "e": 0.017052939088209592, "inclination": 0.04014510965492888, "raan": 0.19964381295127212, "argPeriapsis": 3.032628145271951, "trueAnomaly": 3.06553544425897, "apoapsis": 6772262.634188459, "periapsis": 6545161.413098223, "period": 5407.497531453332, "energy": -29930746.395449623, "angularMomentum": [410000000, -2026300000, 51469600000], "eccentricityVector": [-0.0169825798812987, -0.001545694823524811, 7.442871773676377e-05], "radius": 6771922.991292798, "speed": 7606.576102294645, "bound": true, "escapeVelocity": 10849.953584734787, "circularVelocity": 7672.075755325258, "apoapsisAltitude": 401262.63418845925, "periapsisAltitude": 174161.41309822258, "altitude": 400922.99129279796});
 assert.deepEqual(Sim.aeroForces({body:'earth',altitude:30000,velocityBody:[500,-20,30],referenceArea:10,cl0:0.1,clAlpha:2,csBeta:-0.5,cd0:0.3,inducedDragFactor:0.05}),{"density": 0.01841, "dynamicPressure": 2313.2165000000005, "speed": 501.29831437977134, "alpha": -0.05992815512120788, "beta": -0.03990699544281673, "cd": 0.30001971365282215, "cl": -0.019856310242415756, "cs": 0.019953497721408364, "drag": 6940.1055194698365, "lift": -459.3194448187514, "sideForce": 461.5676016187424, "forceBody": [-6876.283657131773, 736.9867309118645, -872.7211781283825]});
 assert.deepEqual(Sim.aeroForces({body:'earth',altitude:10000,velocityWorld:[600,100,-50],windWorld:[10,-5,2],quaternion:[0.1,-0.2,0.3,0.9273618495495703],referenceArea:3,cd:1.5,clAlpha:1}),{"density": 0.4135, "dynamicPressure": 74808.14574999998, "speed": 601.5222356654822, "alpha": 0.510520467933147, "beta": -0.4678931325421477, "cd": 1.5, "cl": 0.510520467933147, "cs": -0, "drag": 336636.65587499994, "lift": 114573.26872050315, "sideForce": -0, "forceBody": [-218905.58756801957, 126783.05075171134, 249915.3331782443]});
 assert.deepEqual(Sim.aeroForces({density:0.01,velocityBody:[0,0,7000],referenceArea:10,cl0:0.2,cd0:0.4}),{"density": 0.01, "dynamicPressure": 245000, "speed": 7000, "alpha": -1.5707963267948966, "beta": 0, "cd": 0.4, "cl": 0.2, "cs": 0, "drag": 980000, "lift": 490000, "sideForce": 0, "forceBody": [0, 0, -980000]});
 assert.deepEqual(Sim.aberratedDirection(0.5,[1,2,3]),[-0.2686368698123305, 0.5343102619776218, 0.8014653929664327]);
 assert.throws(()=>Sim.aberratedDirection(0,[0,0,0]),RangeError); /* deep-local-101: zero direction is a domain error, not a fake zero vector */
});

test('85-alloc golden: stepRigidBody/propagate/aerobraking bit-identical',()=>{
 const b=Sim.createRigidBody({dryMass:9500,propellantMass:2000,position:[6771000,1000,-500],velocity:[-100,7600,300],quaternion:[0.1,-0.2,0.3,0.9273618495495703],angularVelocity:[0.01,-0.02,0.03],inertia:[10000,12000,8000],cgOffset:[0.3,-0.2,0.1]});
 const heldPos=b.position,heldQ=b.quaternion;
 const input={gravityAccel:[-8.7,0.01,-0.001],forceWorld:[10,-20,5],forceBody:[100,50,-25],torqueBody:[5,-3,2],thrustForceBody:[1600,10,-5],thrust:1600,isp:300,thrustPointBody:[-2,0.5,0],applicationPointBody:[1,1,1]};
 for(let i=0;i<200;i++)Sim.stepRigidBody(b,0.05,input);
 const golden={"position": [6769568.958992041, 77000.54301253031, 2501.468725936858], "velocity": [-186.48579838275688, 7600.108412255087, 300.15778485790923], "quaternion": [-0.1951794302002898, 0.1316932015815505, 0.22744078893437256, -0.9448981840456683], "angularVelocity": [0.08043264548280209, -0.038272457844130615, -1.500268874306524], "mass": 11494.561513530789, "propellantMass": 1994.561513530789, "time": 10.000000000000007, "lastAccel": [-8.565221531365646, -0.04828361035163654, 0.027336957438341136], "lastAngularAccel": [0.016030125090811673, 0.01422876722254308, -0.1524736920648175], "heldPos": [6771000, 1000, -500], "heldQ": [0.1, -0.2, 0.3, 0.9273618495495703], "heldSame": false};
 assert.deepEqual(b.position,golden.position);assert.deepEqual(b.velocity,golden.velocity);
 assert.deepEqual(b.quaternion,golden.quaternion);assert.deepEqual(b.angularVelocity,golden.angularVelocity);
 assert.equal(b.mass,golden.mass);assert.equal(b.propellantMass,golden.propellantMass);
 assert.deepEqual(b.lastAccel,golden.lastAccel);assert.deepEqual(b.lastAngularAccel,golden.lastAngularAccel);
 /* Held state arrays keep their values: pooling is intermediates only. */
 assert.deepEqual(heldPos,[6771000,1000,-500]);assert.notEqual(heldPos,b.position);
 assert.notEqual(heldQ,b.quaternion);
 assert.deepEqual(Sim.propagate({position:[6771000,0,0],velocity:[0,7660,100]},Sim.BODIES.earth.mu,1000,2,{body:'earth',j2:true}),{"position": [2860157.024926719, 6117126.146713764, 79803.86880512763], "velocity": [-6971.349850180163, 3224.030524621275, 41.94079121973555], "time": 1000, "steps": 500, "dt": 2});
 assert.deepEqual(Sim.predictTrajectory({position:[6771000,0,0],velocity:[0,7660,0]},Sim.BODIES.earth.mu,600,5),[{"t": 0, "position": [6771000, 0, 0], "velocity": [0, 7660, 0]}, {"t": 120, "position": [6708496.84733265, 916369.8404924171, 0], "velocity": [-1040.129277182656, 7589.288339670086, 0]}, {"t": 240, "position": [6522130.171781173, 1815819.6063784924, 0], "velocity": [-2061.2395264676315, 7378.420789975228, 0]}, {"t": 360, "position": [6215308.6562926, 2681732.6083269655, 0], "velocity": [-3044.639113792228, 7031.179692694267, 0]}, {"t": 480, "position": [5793648.140719415, 3498094.1436447413, 0], "velocity": [-3972.287027819186, 6553.802559088298, 0]}, {"t": 600, "position": [5264874.551157654, 4249780.558065112, 0], "velocity": [-4827.107725459304, 5954.8829002499915, 0]}]);
 assert.deepEqual(Sim.aerobrakingPass({body:'earth',periapsisAltitude:110000,apoapsisAltitude:400000,cd:2,area:10,mass:9500}),{"periapsisVelocity": 7927.724844833859, "densityAtPeriapsis": 1.1158892418156918e-07, "deltaVPerPass": 3.435685264924116, "deltaEnergy": -27237.16743376851, "semiMajorAxisBefore": 6626000, "semiMajorAxisAfter": 6620005.348610946, "apoapsisAltitudeAfter": 388010.69722189195});
});

test('85-alloc golden: observer bit-identical + cached frozen body',()=>{
 assert.deepEqual(O.body('earth'),{"id": "earth", "meanRadiusM": 6371000, "axesM": [6378137, 6356752, 6378137], "mu": 398600400000000, "reference": "reference ellipsoid", "solid": true});
 assert.deepEqual(O.body('haumea'),{"id": "haumea", "meanRadiusM": 797500, "axesM": [1161000, 513000, 852000], "mu": 267000000000, "reference": "measured triaxial ellipsoid", "solid": true});
 assert.equal(O.body('earth'),O.body('earth'),'body record cached, not re-allocated');
 assert.ok(Object.isFrozen(O.body('earth'))&&Object.isFrozen(O.body('earth').axesM));
 assert.equal(O.body('nope'),null);
 assert.equal(O.radialRadius('haumea',[1,2,3]),702857.603818944);
 assert.equal(O.radialRadius('earth',[0,0,0]),null);
 assert.equal(O.gravity('mars',12345),3.700861279978985);
 assert.deepEqual(O.relative('earth',[6771000,1000,-500],[100,-200,300]),{"id": "earth", "offsetM": [6770900, 1200, -800], "rangeM": 6770900.1535984855, "meanAltitudeM": 399900.1535984855, "gravityMps2": 8.694505990737541, "acceleration": [-8.69450579350188, -0.001540918777740368, 0.0010272791851602453], "reference": "reference ellipsoid"});
 assert.deepEqual(O.geographic([1,2,3]),{"lat": 32.31153323742385, "lon": -71.56505117707798});
 assert.deepEqual(O.flightReference([6771000,100000,0],[-100,7600,50],[
  {id:'moon',center:[356400000,0,0],velocity:[0,1022,0]},
  {id:'earth',center:[0,0,0],velocity:[0,0,0]},
  {id:'jupiter',center:[1e12,0,0],velocity:null},
  {id:'nope',center:[0,0,0],velocity:[0,0,0]},
  {id:'mars',center:null,velocity:[0,0,0]}]),{"id": "earth", "offsetM": [6771000, 100000, 0], "rangeM": 6771738.403098572, "altitudeM": 400738.40309857205, "up": [0.999890958118194, 0.014767256802808949, 0], "gravityMps2": 8.692353599792012, "speedRelativeMps": 7600.822323933115, "circularSpeedMps": 7672.179917404419, "escapeSpeedMps": 10850.100892159822});
 assert.deepEqual(O.flightReference([6771000,100000,0],null,[{id:'earth',center:[0,0,0]}]),{"id": "earth", "offsetM": [6771000, 100000, 0], "rangeM": 6771738.403098572, "altitudeM": 400738.40309857205, "up": [0.999890958118194, 0.014767256802808949, 0], "gravityMps2": 8.692353599792012, "speedRelativeMps": null, "circularSpeedMps": 7672.179917404419, "escapeSpeedMps": 10850.100892159822});
 assert.equal(O.flightReference([6771000,0,0],[0,7600,0],[]),null);
 /* Tie: first candidate wins (strict <), as before. */
 assert.equal(O.flightReference([6771000,0,0],[0,7600,0],[
  {id:'earth',center:[0,0,0],velocity:[0,0,0]},
  {id:'earth',center:[0,0,0],velocity:[10,0,0]}]).speedRelativeMps,7600);
 /* syncPhysics reuses the catalogue array in place. */
 O.syncPhysics();const arr=globalThis.UniversePhysics.bodies.earth;
 O.syncPhysics();assert.equal(globalThis.UniversePhysics.bodies.earth,arr);
 assert.deepEqual(arr.slice(),[6371000, 398600400000000, 1.225, 8500]);
 /* Cache invalidates when the source catalogue entry is replaced. */
 const saved=globalThis.UniverseRealism.BODIES.earth;
 try{globalThis.UniverseRealism.BODIES.earth={radiusKm:1000,muKm3S2:1,kind:'planet'};
  assert.equal(O.body('earth').meanRadiusM,1000000);
 }finally{globalThis.UniverseRealism.BODIES.earth=saved;}
 assert.equal(O.body('earth').meanRadiusM,{"id": "earth", "meanRadiusM": 6371000, "axesM": [6378137, 6356752, 6378137], "mu": 398600400000000, "reference": "reference ellipsoid", "solid": true}.meanRadiusM);
});

test('85-alloc golden: descent surface/footTerrain/patchData bit-identical',()=>{
 const demFlat={width:361,height:181,heights:Array(361*181).fill(250)};
 const demSlope={width:361,height:181,heights:Array.from({length:361*181},(_,i)=>100+(i%361)*0.5-Math.floor(i/361)*0.25)};
 assert.deepEqual(V.surface('moon',demFlat,12,179.99),[-1700273.9080692092, 361404.3813009458, -296.75378182920116]);
 assert.deepEqual(V.surface('haumea',demFlat,10,40),[723166.5927636556, 166457.4203189392, -606808.8212677136]);
 assert.equal(V.surface('moon',null,0,0),null);
 const c=V.surface('moon',demSlope,0,0);
 assert.deepEqual(V.footTerrain('moon',demSlope,c,[[0,3,3],[0,3,-3],[0,-3,3],[0,-3,-3]]),{"heightsM": [-3.0041905120015144e-05, 6.911694072186947e-05, -7.948395796120167e-05, 1.9674887880682945e-05], "strokesM": [-3.0041905120015144e-05, 6.911694072186947e-05, -7.948395796120167e-05, 1.9674887880682945e-05], "strokeLimitM": 0.22, "withinStroke": true, "method": "kinematic foot contact sampled from available DEM; obstacle clearance and load dynamics unverified"});
 assert.deepEqual(V.patchData('moon',demSlope,12,179.99,6000,5),{"center": [-1700109.8776098024, 361369.51554995414, -296.72515311300833], "positions": [613.1435887620319, 2938.052517273405, -3001.1128681903597, 619.9099846906029, 2936.5436285493197, -1500.4944215172732, 627.9433576425072, 2934.7646739661577, 0.10959679218188967, 630.0599374251906, 2934.2555803745636, 1500.7031577914313, 631.6736617488787, 2933.855805152096, 3001.2955566505475, 298.5372896420304, 1470.7909288973897, -3001.1701515844884, 305.30356987472624, 1469.2895545908832, -1500.5505192649603, 313.3369063397404, 1467.5184786472237, 0.0546876073917133, 315.4538523943629, 1467.0110728926957, 1500.6494386882323, 317.0676953236107, 1466.6118216001196, 3001.243027568961, -14.799460844602436, 3.257062318152748, -3001.226462787349, -8.033297984860837, 1.7631998321739957, -1500.6060201242976, 0, 0, 0, 2.11731091956608, -0.5057175940019079, 1500.5955658464654, 3.7312720499467105, -0.9044448460335843, 3001.1899694420626, -326.8664243661333, -1464.5479820440523, -3001.2818017487493, -320.1003805543296, -1466.034335299104, -1500.660924053922, -312.0671230442822, -1467.789661539835, -0.054465988396657394, -309.9494486665353, -1468.2936906513642, 1500.5415393094754, -308.33536974084564, -1468.6918937519076, 3001.136382302866, -637.663363553118, -2932.6231035548262, -3001.33616842538, -630.8974404656328, -2934.1019501601695, -1500.7152310046768, -622.8642254241277, -2935.849405321991, -0.10871031636935413, -620.7461889954284, -2936.3517456303234, 1500.4873591154956, -619.1319926797878, -2936.749424469017, 3001.0822661894235], "uv": [0.9996911635348792, 0.5672161969289714, 0.999831692873776, 0.5672162728099476, 0.9999722222222223, 0.5672162981036135, 1.0001127515706683, 0.5672162728099476, 1.0002532809095652, 0.5672161969289714, 0.9996912153316582, 0.5669413813657318, 0.9998317187721875, 0.5669414571302827, 0.9999722222222223, 0.5669414823851401, 1.000112725672257, 0.5669414571302827, 1.0002532291127861, 0.5669413813657318, 0.9996912669697353, 0.5666665658023848, 0.999831744591248, 0.5666666414505909, 0.9999722222222223, 0.5666666666666667, 1.0001126998531964, 0.5666666414505909, 1.000253177474709, 0.5666665658023848, 0.9996913184492755, 0.5663917502389308, 0.9998317703310398, 0.5663918257708723, 0.9999722222222223, 0.5663918509481932, 1.0001126741134048, 0.5663918257708723, 1.0002531259951688, 0.5663917502389308, 0.999691369770442, 0.5661169346753702, 0.9998317959916448, 0.5661170100911271, 0.9999722222222223, 0.5661170352297199, 1.0001126484527996, 0.5661170100911271, 1.0002530746740024, 0.5661169346753702], "indices": [0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 8, 3, 8, 4, 4, 8, 9, 5, 10, 6, 6, 10, 11, 6, 11, 7, 7, 11, 12, 7, 12, 8, 8, 12, 13, 8, 13, 9, 9, 13, 14, 10, 15, 11, 11, 15, 16, 11, 16, 12, 12, 16, 17, 12, 17, 13, 13, 17, 18, 13, 18, 14, 14, 18, 19, 15, 20, 16, 16, 20, 21, 16, 21, 17, 17, 21, 22, 17, 22, 18, 18, 22, 23, 18, 23, 19, 19, 23, 24], "span": 6000, "n": 5, "lat": 12, "lon": 179.99});
 assert.deepEqual(V.patchData('earth',demFlat,-10,20,100000,4),{"center": [5902065.407445781, -1107482.755763699, -2148176.129002489], "positions": [24974.961259022355, 49350.303479502676, 44174.40650499612, 13724.022988840006, 49320.44250260503, 12759.87572349282, 2311.3215316375718, 49320.44250260503, -18596.263825150672, -9262.830877081491, 49350.30347950244, -49893.154280933086, 19657.148249723017, 16465.26037560799, 46110.10632670345, 8406.122250691056, 16435.099854193628, 14695.491355361417, -3006.6165231615305, 16435.099854193628, -16660.75071993284, -14580.755843867548, 16465.26037560799, -47957.76205989113, 14176.578065374866, -16389.33637698111, 48104.54964085715, 2925.56893905811, -16419.796142410487, 16690.14258997375, -8487.10103201028, -16419.796142410487, -14665.910451223142, -20061.11962927133, -16389.33637698111, -45962.75166929746, 8533.409472578205, -49212.57143827365, 50157.678705592174, -2717.4781877640635, -49243.33014190197, 18743.771658847574, -14129.973246132955, -49243.3301419022, -12611.80081366375, -25703.763495265506, -49212.57143827365, -43908.1809295211], "uv": [0.5542889565587338, 0.44694426052185326, 0.5551333556615865, 0.44694274896242947, 0.5559777554495245, 0.44694274896242947, 0.5568221545523774, 0.44694426052185326, 0.5542878117233252, 0.44527886876576084, 0.55513297404214, 0.44527734065057956, 0.555978137068971, 0.44527734065057956, 0.5568232993877859, 0.44527886876576084, 0.5542866416493797, 0.44361347707500276, 0.5551325840097098, 0.44361193234598917, 0.5559785271014014, 0.44361193234598917, 0.5568244694617315, 0.44361347707500276, 0.5542854462028025, 0.44194808545097214, 0.555132185519595, 0.44194652404881307, 0.5559789255915162, 0.44194652404881307, 0.5568256649083086, 0.44194808545097214], "indices": [0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 3, 6, 7, 4, 8, 5, 5, 8, 9, 5, 9, 6, 6, 9, 10, 6, 10, 7, 7, 10, 11, 8, 12, 9, 9, 12, 13, 9, 13, 10, 10, 13, 14, 10, 14, 11, 11, 14, 15], "span": 100000, "n": 4, "lat": -10, "lon": 20});
 /* Fresh retained results: two calls do not alias. */
 const f1=V.footTerrain('moon',demSlope,c,[[0,3,3]]),f2=V.footTerrain('moon',demSlope,c,[[0,3,3]]);
 assert.notEqual(f1,f2);assert.notEqual(f1.heightsM,f2.heightsM);assert.deepEqual(f1,f2);
 assert.notEqual(V.surface('moon',demFlat,0,0),V.surface('moon',demFlat,0,0));
 /* deep-local-98 scalar finite guard keeps invalid-input contract */
 assert.equal(V.footTerrain('moon',demSlope,[NaN,0,0],[[0,3,3]]),null);
 assert.equal(V.footTerrain('moon',demSlope,c,[[0,Infinity,3]]),null);
 assert.equal(V.footTerrain('moon',demSlope,null,[[0,3,3]]),null);
});

test('85-alloc golden: cinematic shadow cadence + classifier',()=>{
 const window={};vm.runInNewContext(read('universe-cinematic.js'),{window});
 const C=window.UniverseCinematic;
 const mesh=(name,extra={})=>({isMesh:true,name,material:{transparent:false},userData:{},geometry:{boundingSphere:{radius:2}},scale:{x:1,y:1,z:1},parent:null,...extra});
 assert.deepEqual([C.shadowCaster(mesh('Booster body')),C.shadowCaster(mesh('Pad apron')),
  C.shadowCaster(mesh('Mixed',{material:[{transparent:true},{transparent:false}]})),
  C.shadowCaster(mesh('Glass',{material:{transparent:true}})),
  C.shadowCaster(mesh('Bolt',{geometry:{boundingSphere:{radius:.1}}}),2048),
  C.shadowCaster(mesh('Scaled',{geometry:{boundingSphere:{radius:.1}},scale:{x:3,y:3,z:3}}),2048),
  C.shadowCaster(null),
  C.shadowCaster(mesh('Fence',{isInstancedMesh:true,geometry:{boundingSphere:{radius:.05}}}))],[true, false, true, false, false, true, false, true]);
 let quality={shadows:true,shadowSize:2048,name:'balanced',transmission:true,transmissionScale:.5};
 window.UniverseRuntime={effects:()=>quality};
 const seenOpts=[],seenRefs=[];
 const shadow={mapSize:{x:2048,y:2048,set(x,y){this.x=x;this.y=y;}},map:{dispose(){}},normalBias:.035,needsUpdate:false,autoUpdate:true};
 const sun={castShadow:true,position:{x:0,y:10,z:0},target:{position:{x:0,y:0,z:0}},shadow};
 const L={liveSiteLighting:{sun,shadowCadence:{sample:(now,opts)=>{seenOpts.push([now,opts.auto,opts.moving,opts.tier,opts.invalidate]);seenRefs.push(opts);return true;}},casters:new Map(),casterRoots:[],group:null,applied:{shadows:true,size:2048},transmissionAllowed:true}};
 const renderer={shadowMap:{enabled:true},transmissionResolutionScale:1,domElement:{width:1920,height:1080}};
 C.updateLiveShadows(renderer,L,0,true,true);sun.position.x=5;
 C.updateLiveShadows(renderer,L,16,true,false);
 C.updateLiveShadows(renderer,L,32,false,false);
 assert.deepEqual(seenOpts,[[0, true, true, "balanced", true], [16, true, false, "balanced", true], [32, false, false, "balanced", false]]);
 assert.ok(seenRefs[0]===seenRefs[1]&&seenRefs[1]===seenRefs[2],'cadence opts pooled across frames');
 assert.deepEqual([...L.liveSiteLighting.lastShadowLight],[5,10,0,0,0,0]); /* spread: vm-realm array */
 const lastRef=L.liveSiteLighting.lastShadowLight;
 sun.position.x=9;C.updateLiveShadows(renderer,L,48,true,true);
 assert.equal(L.liveSiteLighting.lastShadowLight,lastRef,'lastShadowLight reused');
 assert.deepEqual([...lastRef],[9,10,0,0,0,0]);
});

test('85-alloc source pins: no per-step map/slice/concat in hot cores',()=>{
 const sim=read('universe-sim.js'),obs=read('universe-observer.js'),
       desc=read('universe-descent-visual.js'),cine=read('universe-cinematic.js');
 const rigid=sim.slice(sim.indexOf('function stepRigidBody'),sim.indexOf('/* ---------------- aerodynamics'));
 assert.ok(!/\.map\(|\.slice\(|\.concat\(|vAdd\(|vScale\(|quatRotate\(|quatNormalize\(/.test(rigid),rigid.match(/\.\w+\(/)?.[0]);
 const prop=sim.slice(sim.indexOf('function _propagateCore'),sim.indexOf('// Trajectory prediction'));
 assert.ok(!/\.map\(|\.slice\(|\.concat\(/.test(prop));
 assert.ok(!obs.includes('.map(')&&!obs.includes('.reduce(')&&!obs.includes('...direction')&&!obs.includes('...offset'));
 const foot=desc.slice(desc.indexOf('function footTerrain'),desc.indexOf('function patchData'));
 assert.ok(!/\.map\(|\.reduce\(|\.every\(|[^a-z]geo\(p/.test(foot));
 assert.ok(!desc.includes('legs.entries()'));
 assert.ok(!cine.includes("sample(now,{")&&!cine.includes('st.lastShadowLight=[p.x'));
 assert.equal((cine.match(/\['map','normalMap'/g)||[]).length,2,'texture key tables hoisted once each');
});
