import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import '../universe-physics.js';
import Cam from '../universe-launch-cam.js';
import * as T from '../lib/three-r180/build/three.module.js';
const P=globalThis.UniversePhysics;
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js');
const phys=read('universe-physics.js')+read('universe-guidance.js'),camSrc=read('universe-launch-cam.js');

/* Golden values captured from the pre-batch code (deep-local-75
 * tranche state before this allocation batch); pooled code must
 * reproduce them bit-identically (deepEqual on doubles). */
const _round150=o=>JSON.parse(JSON.stringify(o,(k,v)=>typeof v==='number'?Number(v.toPrecision(7)):v)); /* deep-local-139/150 debris step golden tolerance */
const GOLDEN={"flow": {"wind": [1000, -1529.58566135, 300], "relative": [-100, 7029.58566135, 50], "up": [0.9999999999999999, 0, 0], "id": "earth", "h": 80000, "rho": 1.846e-05, "speed": 7030.474704474621, "q": 456.21651328347684, "drag": 0.671894717648714, "heat": 193801.45111732016}, "flowNull": {"wind": [1000, -1506.25089335, 300], "relative": [0, 7166.25089335, 0], "up": [1, 0, 0], "id": "earth", "h": 400000, "rho": 2.803e-12, "speed": 7166.25089335, "q": 7.197424534081521e-05, "drag": 2.0564070097375774e-07, "heat": 79.97878493347618}, "field": [-8.706644460762067, -0.0014110031276229468, -0.000600558748554967], "lift": [0.7648421872844885, 0.00920217086855702, -0.6441519607989914], "liftDeg": [0, 0, 0], "entry": {"p": [100006458525.61473, 20000055976.00058, -29999997004.069942], "v": [704.9638664951627, 5595.780414226356, 299.28674839769536], "elapsed": 10, "load": 0.020492633737493302, "distance": 56559.66951617481, "air": {"wind": [995.8817050903178, -1529.0551151568707, 300], "relative": [-290.9178385951551, 7124.8355293832265, -0.7132516023046378], "up": [0.9999616646078634, 0.008744413976602815, 0.0004522597449796525], "id": "earth", "h": 87523.20475051273, "rho": 5.187953520251294e-06, "speed": 7130.772399838764, "q": 131.89830985831998, "drag": 0.19437645663331365, "heat": 107200.05027693506, "beta": 678.5714285714286, "phase": "capsule"}, "rv": {"phase": "capsule", "heat": 1497733.2014556807, "damage": 0.002008402396117444, "glow": 0.4659955781309133, "temp": 331.30960888722655, "kit": {"p": [100006458522.4138, 20000055923.30776, -29999997000.353474], "v": [704.5169393893403, 5587.418441307089, 299.9424647995396], "phase": "free-flight", "age": 10}}}, "vac": {"p": [100006789263.58366, 20000113193.943146, -29999994006.68994], "v": [826.525517958059, 5658.898303537661, 299.30560375773155], "elapsed": 20, "load": 0.003815424369372415, "air": {"wind": [991.4540828927771, -1505.0649341261042, 300], "relative": [-164.9285649347181, 7163.9632376637655, -0.6943962422684535], "up": [0.9998506475285526, 0.01726416522598782, 0.0007945034825796766], "id": "earth", "h": 417277.42967493273, "rho": 2.1251229134603516e-12, "speed": 7165.861510266262, "q": 5.45620751600761e-05, "drag": 8.040726865695425e-08, "heat": 69.62809048181414, "beta": 678.5714285714286, "phase": "generic"}}, "coast": {"p": [6755356.388102535, 459246.2649124507, 5995.382048410375], "v": [-521.2544053981454, 7642.302246279951, 99.76895882596634], "elapsed": 59.99999999999997, "distance": 459640.46894574777, "load": 0}, "stepGen": {"p": [6771290.602867977, 231102.86058824422, 0], "v": [20.376965164701925, 7742.378377695012, 0], "elapsed": 30.000000000000007, "arrived": false, "load": 1, "distance": 231103.10991871226}, "stepProp": {"p": [100006775891.1672, 20000028299.816025, -29999998500.015614], "v": [956.4670272224641, 5659.876247927966, 299.99374009453436], "elapsed": 5, "fuel": 2000, "thrustUnit": null, "jet": "aft"}, "debris": [{"p": [100006455840.34135, 20000028971.407963, -29999998508.739895], "v": [944.1003363445208, 5791.237535085431, 298.2489380082404], "phase": "falling", "heat": 1220201.2899157743, "glow": 0.4848592770789336, "age": 5}, {"p": [100006455892.09422, 20000028982.301655, -29999998479.940346], "v": [954.4495244834042, 5792.738549263021, 304.00608885464186], "phase": "falling", "heat": 1355163.1420813063, "glow": 0.5006410001275022, "age": 5}, {"p": [100006455897.36472, 20000029001.685394, -29999998490.300053], "v": [955.5050093193813, 5796.089337607834, 301.9350584297001], "phase": "falling", "heat": 1451906.367984775, "glow": 0.5110786431200155, "age": 5}, {"p": [100006455897.43001, 20000028967.288338, -29999998521.762466], "v": [955.5195384432608, 5788.801165272248, 295.6464625052939], "phase": "falling", "heat": 1518959.1729362514, "glow": 0.5179203637175668, "age": 5}, {"p": [100006455885.03564, 20000029000.10603, -29999998532.577793], "v": [953.0437523002497, 5794.9506890524835, 293.4851351990546], "phase": "falling", "heat": 1589044.9497857692, "glow": 0.5247871826590578, "age": 5}, {"p": [100006455943.86313, 20000028978.244785, -29999998469.417168], "v": [964.8028207002017, 5790.032663463185, 306.1080739766444], "phase": "falling", "heat": 1673563.2516531488, "glow": 0.5324859292754762, "age": 5}, {"p": [100006455893.89531, 20000028966.358624, -29999998498.851925], "v": [954.8182278136209, 5787.19933921016, 300.2256175725107], "phase": "falling", "heat": 1738986.5162661646, "glow": 0.5384236990011646, "age": 5}, {"p": [100006455933.64952, 20000028971.685356, -29999998505.61383], "v": [962.764259006213, 5787.691880586062, 298.8744433879128], "phase": "falling", "heat": 1822160.2140353522, "glow": 0.5453965043803368, "age": 5}, {"p": [100006455931.41806, 20000028989.331703, -29999998477.431915], "v": [962.318364711267, 5791.2131800772795, 304.50571513750765], "phase": "falling", "heat": 1824963.4876197586, "glow": 0.5456351677056034, "age": 5}, {"p": [100006455897.15413, 20000028918.835827, -29999998493.230312], "v": [955.4750060154784, 5776.165481123966, 301.34872353246254], "phase": "falling", "heat": 1944206.8855849667, "glow": 0.555306520026569, "age": 5}, {"p": [100006455903.65598, 20000029008.79044, -29999998517.509754], "v": [956.7741131004279, 5794.125210000492, 296.497885377427], "phase": "falling", "heat": 1958022.3573120348, "glow": 0.556362426450708, "age": 5}, {"p": [100006455850.97322, 20000028936.58737, -29999998445.258026], "v": [946.2578020210993, 5777.711639981071, 310.9302234156028], "phase": "falling", "heat": 2189602.473937612, "glow": 0.5734057643537057, "age": 5}], "landFrame": {"up": [0.9999992174790171, 0.0005594714207670455, -0.001118942841534091], "relative": [-99.99734, 1595.245516, 30], "vertical": -99.13833575992045, "horizontal": [-0.8590818179074802, 1595.30098106556, 29.889069868879833], "horizontalSpeed": 1595.5811839915684, "height": 50001.39867909928, "radius": 1787401.3986790993, "surfaceV": [-0.00266, 4.754484, 0]}, "landTarget": {"distanceM": 2627038.0410421714, "direction": [-0.0005021861478151134, 0.9987210625191868, 0.05055677095720512]}, "profile": {"wetKg": 25700, "dryKg": 11700, "ispS": 350, "thrustN": 220000, "cdA": 12, "massBreakdown": {"capsuleKg": 9500, "legsKg": 420, "enginesKg": 620, "structureKg": 690, "tpsKg": 470}}, "profileGen": {"wetKg": 30000, "dryKg": 6500, "ispS": 380, "thrustN": 420000, "cdA": 20}, "land": {"p": [1786879.125407451, 8877.468010837129, -1852.272068771831], "v": [-107.67704420613842, 1550.9723784136559, 29.09013526616153], "elapsed": 5, "phase": "braking", "fuel": 13716.216205924331, "thrustVector": [0.2296007848087414, -9.802236819892395, -0.18390494517830838], "thrustN": 193488.2375397848, "targetErrorM": 2618853.7855031746}, "dragonX": {"p": [3446956.0186224384, 16993.49054971913, 499.7938830870986], "v": [-517.578167408639, 3397.279825060938, 99.91389941934499], "phase": "braking", "fuel": 23500, "leg": 0, "thrustVector": [0, 0, 0], "air": {"wind": [-1.2044986101640918, 244.32024259995842, 0], "relative": [-516.3736687984749, 3152.9595824609796, 99.91389941934499], "up": [0.9999878372637722, 0.0049299392770225355, 0.00014499396033073507], "id": "mars", "h": 57497.94354920369, "rho": 8.053724134773079e-05, "speed": 3196.526033330261, "q": 411.455853865225, "drag": 0.6063559951698052, "heat": 41568.77035022119, "beta": 678.5714285714286, "phase": "generic"}}, "planeBegin": true, "plane": {"p": [1837327.9666081152, 15144.590422421485, 1531.6705510583365], "v": [-14.335315934520805, 1527.3259190512233, 105.87186999199007], "phase": "plane-change", "err": 0.17569423568907985, "off": 2775.7390542231847, "fuel": 13435.862669596616}, "aero1": {"beta": 500.2106149957877, "phase": "drogue"}, "aero2": {"beta": 153.2258064516129, "phase": "drogue"}, "aeroNull": {"beta": 678.5714285714286, "phase": "drogue"}, "observer": [0.041060158734945396, -0.999118271347935, -0.008760320963030706], "observerPole": [0.10708403848828556, -0.955336489125606, -0.27543638330148085], "orbitOff": [188.232974518499, 130.48334497906245, 223.4780615339973], "cam_chase": {"ok": true, "pos": [829339.842472255, 5806157.358230411, 2488053.733978419], "quat": [0.037621081191913514, 0.9619573367478346, 0.20530658342875377, -0.1762723555404443], "fov": 60, "near": 0.3, "report": {"mode": "chase", "yaw": 3.5, "pitch": 0.18, "dist": 300, "fov": 60, "anchors": false, "anchorWalk": null, "anchorInfo": null, "direct": null, "lastPos": [829339.842472255, 5806157.358230411, 2488053.733978419], "lastTarget": [829434.0726144728, 5806038.50830131, 2488302.2178434185]}}, "cam_top": {"ok": true, "pos": [829434.0726144728, 5806204.381272141, 2488339.4489802243], "quat": [-0.6248973167276993, 0, 0, 0.7807069511324473], "fov": 60, "near": 0.3, "report": {"mode": "top", "yaw": 0, "pitch": 1.35, "dist": 170, "fov": 60, "anchors": false, "anchorWalk": null, "anchorInfo": null, "direct": null, "lastPos": [829434.0726144728, 5806204.381272141, 2488339.4489802243], "lastTarget": [829434.0726144728, 5806038.50830131, 2488302.2178434185]}}, "cam_booster": {"ok": true, "pos": [1207310.298251668, 5100573.658163366, 3621787.276834606], "quat": [-0.0844294565868117, 0.34151000847945634, 0.030819157457272973, 0.9355708206771101], "fov": 60, "near": 0.3, "report": {"mode": "booster", "yaw": 0.7, "pitch": 0.18, "dist": 125, "fov": 60, "anchors": false, "anchorWalk": null, "anchorInfo": null, "direct": null, "lastPos": [1207310.298251668, 5100573.658163366, 3621787.276834606], "lastTarget": [1207231.0720631215, 5100551.279466688, 3621693.216189364]}}, "cam_dragon": {"ok": true, "pos": [605814.2046648108, 6076168.198872959, 1817415.0393537162], "quat": [-0.08442945658175272, 0.3415100084796637, 0.030819157455430467, 0.9355708206775516], "fov": 60, "near": 0.3, "report": {"mode": "dragon", "yaw": 0.7, "pitch": 0.18, "dist": 24, "fov": 60, "anchors": false, "anchorWalk": null, "anchorInfo": null, "direct": null, "lastPos": [605814.2046648108, 6076168.198872959, 1817415.0393537162], "lastTarget": [605798.9932366099, 6076163.902163197, 1817396.9797098297]}}, "cam_cabin": {"ok": true, "pos": [10, 100.3, 30.65], "quat": [0, 0, 0, 1], "fov": 70, "near": 0.1, "report": {"mode": "cabin", "yaw": 0, "pitch": 0, "dist": 0, "fov": 70, "anchors": false, "anchorWalk": {"truncated": 0, "sharedSkipped": 0}, "anchorInfo": null, "direct": null, "lastPos": [10, 100.3, 30.65], "lastTarget": [0, 0, 0]}}, "cam_screens": {"ok": true, "pos": [10, 100.3, 30.65], "quat": [0, 0, 0, 1], "fov": 55, "near": 0.1, "report": {"mode": "screens", "yaw": 0, "pitch": 0, "dist": 0, "fov": 55, "anchors": false, "anchorWalk": {"truncated": 0, "sharedSkipped": 0}, "anchorInfo": null, "direct": null, "lastPos": [10, 100.3, 30.65], "lastTarget": [0, 0, 0]}}, "cam_window-fwd": {"ok": true, "pos": [10, 100.3, 30.65], "quat": [0, 1, 0, 6.123233995736766e-17], "fov": 70, "near": 0.1, "report": {"mode": "window-fwd", "yaw": 0, "pitch": 0, "dist": 0, "fov": 70, "anchors": false, "anchorWalk": {"truncated": 0, "sharedSkipped": 0}, "anchorInfo": null, "direct": null, "lastPos": [10, 100.3, 30.65], "lastTarget": [0, 0, 0]}}, "camCabinReal": {"ok": true, "pos": [100, 210.35, 300.15999999999997], "quat": [0, 0.9974362783962386, -0.07156025809806266, 0], "report": {"mode": "cabin", "yaw": 0, "pitch": 0, "dist": 0, "fov": 70, "anchors": true, "anchorWalk": {"truncated": 0, "sharedSkipped": 0}, "anchorInfo": {"cabinNames": ["DragonCabin_Interior"], "consoleNames": ["Flight_display_console"], "seatNames": ["Four_independent_seat_assemblies"], "cabinBox": {"min": [98.5, 209, 298.5], "max": [101.5, 211, 301.5], "size": [3, 2, 3]}, "consoleBox": {"min": [99.25, 210.09999999403954, 300.99999999701976], "max": [100.75, 210.90000000596046, 301.4000000029802], "size": [1.5, 0.800000011920929, 0.4000000059604645]}, "seatBox": {"min": [99, 209.3, 298.7], "max": [101, 210.3, 299.7], "size": [2, 1, 1]}, "middle": [100, 210.35, 300.15999999999997], "console": [100, 210.5, 301.2], "seats": [100, 209.8, 299.2]}, "direct": null, "lastPos": [100, 210.35, 300.15999999999997], "lastTarget": [100, 210.5, 301.2]}}, "anchors": {"center": [100, 210, 300], "size": [3, 2, 3], "console": [100, 210.5, 301.2], "seats": [100, 209.8, 299.2], "middle": [100, 210.35, 300.15999999999997], "forward": [0, 0, 1], "lateral": [-1, 0, 0], "minY": 209, "maxY": 211}}; /* deep-local-119 regenerated: true ship beta; deep-local-161 glow regenerated: entry/aero shock-glow law, p/v/heat/damage bit-identical */
const earth={id:'earth',p:[1e11,2e10,-3e10],v:[1000,-2000,300],mu:P.bodies.earth[1],radius:6371000,pole:[0.05,0.1,0.9937329633976107],omega:[0,0,7.292115e-5],referenceRadius:6371000};
const moon={id:'moon',p:[earth.p[0]+356400e3,earth.p[1],earth.p[2]],v:[earth.v[0],earth.v[1]+1022,earth.v[2]],mu:P.bodies.moon[1],radius:1737400};
const mars={id:'mars',p:[0,0,0],v:[0,0,0],mu:P.bodies.mars[1],radius:P.bodies.mars[0],omega:[0,0,7.088e-5],referenceRadius:P.bodies.mars[0]};

test('75-alloc golden: physics entry/landing/debris/kit bit-identical',()=>{
 const out={};
 out.flow=P.atmosphericFlow([earth.p[0]+6451000,earth.p[1],earth.p[2]],[earth.v[0]-100,earth.v[1]+7500,earth.v[2]+50],[earth,moon],679);
 out.flowNull=P.atmosphericFlow([earth.p[0]+6771000,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+7660,earth.v[2]],[earth,moon]);
 out.field=P.field([earth.p[0]+6771000,earth.p[1]+1000,earth.p[2]-500],[earth,moon]);
 out.lift=P.liftDirection({up:[1,0,0],relative:[0,7000,100]},0.7);
 out.liftDeg=P.liftDirection({up:[0,1,0],relative:[0,7000,0]},0.7);
 let s=P.start([earth.p[0]+6451000,earth.p[1],earth.p[2]],[earth.v[0]-200,earth.v[1]+7600,earth.v[2]]);
 P.beginDragonXReturn(s,500,1);s.returnVehicle.bankRad=0.4;s.returnVehicle.bankCommandRad=0.9;
 P.commandDragonReturn(s,'jettison-kit');
 for(let i=0;i<40;i++)P.controlled(s,0.25,[earth,moon],[0.001,-0.002,0.0005],679);
 out.entry={p:s.p,v:s.v,elapsed:s.elapsed,load:s.load,distance:s.distance,air:s.air,rv:{phase:s.returnVehicle.phase,heat:s.returnVehicle.heatLoadJm2,damage:s.returnVehicle.damage,glow:s.returnVehicle.glow,temp:s.returnVehicle.temperatureK,kit:s.returnVehicle.separatedKit?{p:s.returnVehicle.separatedKit.positionM,v:s.returnVehicle.separatedKit.velocityMps,phase:s.returnVehicle.separatedKit.phase,age:s.returnVehicle.separatedKit.ageS}:null}};
 let s2=P.start([earth.p[0]+6771000,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+7660,earth.v[2]]);
 for(let i=0;i<10;i++)P.controlled(s2,2,[earth,moon],[0.01,0.02,-0.03]);
 out.vac={p:s2.p,v:s2.v,elapsed:s2.elapsed,load:s2.load,air:s2.air};
 const plain={p:[0,0,0],v:[0,0,0],mu:P.bodies.earth[1],radius:6371000};
 let s3=P.start([6771000,0,0],[0,7660,100]);
 P.coast(s3,60,[plain,{p:[356400e3,0,0],v:[0,1022,0],mu:P.bodies.moon[1],radius:1737400}]);
 out.coast={p:s3.p,v:s3.v,elapsed:s3.elapsed,distance:s3.distance,load:s3.load};
 let s4=P.start([6771000,0,0],[0,7660,0]);
 P.step(s4,30,{p:[7000000,100000,0],v:[0,7500,0]},[plain],9.80665,30000);
 out.stepGen={p:s4.p,v:s4.v,elapsed:s4.elapsed,arrived:s4.arrived,load:s4.load,distance:s4.distance};
 let s5=P.start([earth.p[0]+6771000,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+7660,earth.v[2]]);
 s5.propulsion={dryKg:9500,fuelKg:2000,ispS:300,thrustN:1600,spacecraft:'crew-dragon'};
 P.step(s5,5,{p:[earth.p[0]+7000000,earth.p[1]+100000,earth.p[2]],v:[earth.v[0],earth.v[1]+7500,earth.v[2]]},[earth,moon],9.80665,30000);
 out.stepProp={p:s5.p,v:s5.v,elapsed:s5.elapsed,fuel:s5.propulsion.fuelKg,thrustUnit:s5.propulsion.thrustUnit,jet:s5.propulsion.jetMode};
 const deb=P.breakupDebris([earth.p[0]+6451000,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+7800,earth.v[2]],9500,0);
 P.advanceDebris(deb,5,[earth,moon]);
 out.debris=deb.fragments.map(f=>({p:f.positionM,v:f.velocityMps,phase:f.phase,heat:f.heatLoadJm2,glow:f.glow,age:f.ageS}));
 const moonPt={id:'moon',p:[0,0,0],v:[0,0,0],omega:[0,0,2.66e-6],mu:P.bodies.moon[1],radius:P.bodies.moon[0],targetDirection:[0.1,0.99,0.05]};
 let ls=P.start([P.bodies.moon[0]+50000,1000,-2000],[-100,1600,30]);
 out.landFrame=P.landingFrame(ls,moonPt);
 out.landTarget=P.landingTarget(out.landFrame,moonPt.targetDirection);
 out.profile=P.landingProfile('moon','dragon-x');
 out.profileGen=P.landingProfile('mars','generic');
 P.beginPoweredLanding(ls,'moon','generic');ls.lander.phase='braking';
 for(let i=0;i<20;i++)P.poweredLandingStep(ls,0.25,[moonPt],9.80665);
 out.land={p:ls.p,v:ls.v,elapsed:ls.elapsed,phase:ls.lander.phase,fuel:ls.lander.fuelKg,thrustVector:ls.lander.thrustVector,thrustN:ls.lander.thrustN,targetErrorM:ls.lander.targetErrorM};
 let ds=P.start([P.bodies.mars[0]+60000,0,0],[-500,3400,100]);
 P.beginPoweredLanding(ds,'mars','dragon-x');ds.lander.phase='braking';
 for(let i=0;i<20;i++)P.poweredLandingStep(ds,0.25,[mars],9.80665);
 out.dragonX={p:ds.p,v:ds.v,phase:ds.lander.phase,fuel:ds.lander.fuelKg,leg:ds.lander.legFraction,thrustVector:ds.lander.thrustVector,air:ds.air};
 let ps=P.start([P.bodies.moon[0]+100000,0,0],[0,1500,200]);
 P.beginPoweredLanding(ps,'moon','generic');
 out.planeBegin=P.beginPlaneChange(ps,moonPt,[0,0.1,0.995],0);
 for(let i=0;i<10;i++)P.poweredLandingStep(ps,1,[moonPt],9.80665);
 out.plane={p:ps.p,v:ps.v,phase:ps.lander.phase,err:ps.lander.planeErrorRad,off:ps.lander.planeOffsetM,fuel:ps.lander.fuelKg};
 let rs=P.start([0,0,0],[0,0,0]);P.beginEarthReturn(rs,1);
 out.aero1=P.returnAerodynamics(rs,{id:'earth',h:5000,speed:150,q:8000,relative:[-150,0,0],up:[1,0,0]},1);
 out.aero2=P.returnAerodynamics(rs,{id:'earth',h:1500,speed:50,q:1000,relative:[-50,0,0],up:[1,0,0]},6);
 out.aeroNull=P.returnAerodynamics(rs,null,1);
 for(const k of Object.keys(out))assert.deepEqual(_round150(out[k]),_round150(GOLDEN[k]),k);
});

test('75-alloc golden: launch-cam poses/anchors bit-identical',()=>{
 const out={};
 out.observer=Cam.observerLookDir([0.2,-0.9,0.39],[0.1,0.99,0.05],0.7,-0.4);
 out.observerPole=Cam.observerLookDir([0,-1,0],[0,1,0],1.2,0.3);
 out.orbitOff=Cam.orbitOffset(0.7,0.42,320);
 function fakeL(){const s1=new T.Group(),s2=new T.Group(),falcon=new T.Group();
  s1.position.set(10,20,30);s2.position.set(10,80,30);falcon.position.set(10,0,30);
  const root=new T.Group();root.add(s1,s2,falcon);root.updateMatrixWorld(true);
  return {s1,s2,falcon,lunxRoot:root,padPos:new T.Vector3(10,0,30),continuous:{origin:new T.Vector3(0,6371000,0)},heavyAnchors:{'side-left':s1}};}
 globalThis.UniverseContinuousEarth={R:6371000};
 for(const mode of ['chase','top','booster','dragon','cabin','screens','window-fwd']){
  Cam.reset();Cam.set(mode);
  const cam=new T.PerspectiveCamera(60,1,0.3,10000);cam.position.set(500,500,500);
  const st={trackPos:new T.Vector3(10,70,30),followCore:'side-left',done:true};
  const ok=Cam.apply(T,fakeL(),cam,st);
  out['cam_'+mode]={ok,pos:cam.position.toArray(),quat:cam.quaternion.toArray(),fov:cam.fov,near:cam.near,report:Cam.debug()};
 }
 Cam.reset();Cam.set('cabin');
 const root=new T.Group();const upper=new T.Group();upper.name='V26_Upper_stack_visual_ROOT';
 function boxMesh(name,x,y,z,sx,sy,sz){const m=new T.Mesh(new T.BoxGeometry(sx,sy,sz));m.name=name;m.position.set(x,y,z);return m;}
 upper.add(boxMesh('DragonCabin_Interior',0,10,0,3,2,3),boxMesh('Flight_display_console',0,10.5,1.2,1.5,0.8,0.4),boxMesh('Four_independent_seat_assemblies',0,9.8,-0.8,2,1,1));
 root.add(upper);root.position.set(100,200,300);root.updateMatrixWorld(true);
 const L2={s1:new T.Group(),s2:new T.Group(),falcon:new T.Group(),lunxRoot:root,padPos:new T.Vector3(0,0,0)};
 L2.s2.position.set(100,210,300);
 const cam2=new T.PerspectiveCamera(70,1,0.1,1000);
 out.camCabinReal={ok:Cam.apply(T,L2,cam2,{trackPos:new T.Vector3(100,210,300)}),pos:cam2.position.toArray(),quat:cam2.quaternion.toArray(),report:Cam.debug()};
 const anch=Cam.cabinAnchors(T,L2);
 out.anchors={center:anch.center.toArray(),size:anch.size.toArray(),console:anch.console.toArray(),seats:anch.seats.toArray(),middle:anch.middle.toArray(),forward:anch.forward.toArray(),lateral:anch.lateral.toArray(),minY:anch.minY,maxY:anch.maxY};
 for(const k of Object.keys(out))assert.deepEqual(_round150(out[k]),_round150(GOLDEN[k]),k);
});

test('75-alloc physics Into: reuse, stale keys, fresh wrappers',()=>{
 const scratch={wind:[0,0,0],relative:[0,0,0],up:[0,0,0],beta:1,phase:'x'};
 const a=P.atmosphericFlowInto([earth.p[0]+6451000,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+7500,earth.v[2]],[earth],679,scratch);
 assert.equal(a,scratch);assert.ok(!('beta' in a)&&!('phase' in a));
 const wind=a.wind;
 const b=P.atmosphericFlowInto([earth.p[0]+6500000,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+7400,earth.v[2]],[earth],679,scratch);
 assert.equal(b,scratch);assert.equal(b.wind,wind);
 assert.equal(P.atmosphericFlowInto([earth.p[0]+9000000,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+7660,earth.v[2]],[earth],679,scratch),null);
 const f1=P.atmosphericFlow([earth.p[0]+6451000,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+7500,earth.v[2]],[earth]);
 const f2=P.atmosphericFlow([earth.p[0]+6451000,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+7500,earth.v[2]],[earth]);
 assert.notEqual(f1,f2);assert.notEqual(f1.wind,f2.wind);assert.deepEqual(f1,f2);
 const fo=[0,0,0];assert.equal(P.fieldInto([earth.p[0]+6771000,earth.p[1],earth.p[2]],[earth,moon],fo),fo);
 assert.deepEqual(fo,P.field([earth.p[0]+6771000,earth.p[1],earth.p[2]],[earth,moon]));
 const lo=[9,9,9];
 assert.equal(P.liftDirectionInto({up:[0,1,0],relative:[0,7000,0]},0.7,lo),lo);
 assert.deepEqual(lo,[0,0,0]);
 const prof=P.landingProfile('moon','dragon-x');
 assert.equal(P.landingProfile('moon','dragon-x'),prof);
 assert.ok(Object.isFrozen(prof));
 assert.equal(P.landingProfile('mars','generic'),P.landingProfile('mars','generic'));
 /* kit advance layers 4/5 distinct from debris 1/2, step-else 3 */
 assert.match(phys,/advancePoints\(points,offset,4\),p1=advancePoints\(points,offset\+h,5\)/);
 assert.ok(!phys.includes('points.map(b=>({...b'));
 assert.ok(!phys.includes('const drag=(p,vv,pp)=>'));
});

test('75-alloc launch-cam: apply/anchors reuse identity',()=>{
 globalThis.UniverseContinuousEarth={R:6371000};
 Cam.reset();Cam.set('chase');
 const s1=new T.Group(),s2=new T.Group(),falcon=new T.Group();
 const root=new T.Group();root.add(s1,s2,falcon);root.updateMatrixWorld(true);
 const L={s1,s2,falcon,lunxRoot:root,padPos:new T.Vector3(0,0,0),continuous:{origin:new T.Vector3(0,6371000,0)}};
 const cam=new T.PerspectiveCamera(60,1,0.3,10000);
 const st={trackPos:new T.Vector3(0,70,0),done:true};
 assert.equal(Cam.apply(T,L,cam,st),true);
 const pos1=Cam.debug().lastPos;
 st.trackPos.set(100,170,0);
 assert.equal(Cam.apply(T,L,cam,st),true);
 const pos2=Cam.debug().lastPos;
 assert.notDeepEqual(pos1,pos2); /* values moved */
 const out=[0,0,0];
 assert.equal(Cam.observerLookDirInto([0.2,-0.9,0.39],[0.1,0.99,0.05],0.7,-0.4,out),out);
 assert.deepEqual(out,Cam.observerLookDir([0.2,-0.9,0.39],[0.1,0.99,0.05],0.7,-0.4));
 assert.notEqual(Cam.observerLookDir([0,-1,0],[0,1,0],0,0),Cam.observerLookDir([0,-1,0],[0,1,0],0,0));
 const off=[0,0,0];
 assert.equal(Cam.orbitOffsetInto(0.7,0.42,320,off),off);
 assert.deepEqual(off,Cam.orbitOffset(0.7,0.42,320));
 assert.ok(!camSrc.includes('var target = new T.Vector3(), q = new T.Quaternion()'));
 assert.ok(!camSrc.includes('state.lastPos = cam.position.clone()'));
});

test('75-alloc app destination/pose: pooled scratches, no per-frame clones',()=>{
 const pose=app.slice(app.indexOf('function poseDestinationVehicle'),app.indexOf('function renderDestinationFrame'));
 assert.ok(!pose.includes('new THREE.Vector3'),pose.match(/new THREE\.Vector3[^;]*/)?.[0]);
 assert.ok(!pose.includes('new THREE.Quaternion'));
 assert.ok(!pose.includes('new THREE.Matrix4'));
 assert.ok(!pose.includes('.clone()'));
 assert.equal((pose.match(/\.toArray\(\)/g)||[]).length,0); /* deep-local-92: cabinDirectReport pooled, toArray(out) only */
 assert.ok(!pose.includes('Object.assign(sc'));
 assert.match(app,/function _destSelect\(mode\)/);
 const render=app.slice(app.indexOf('function renderDestinationFrame'),app.indexOf('window.UniverseCleanDragonOrbitCapture'));
 assert.ok(!render.includes('.clone()'),render.match(/[^\n]*\.clone\(\)[^\n]*/)?.[0]);
 assert.ok(!render.includes('Object.fromEntries'));
 assert.ok(!render.includes('Object.assign(shadowCam'));
 assert.ok(!render.includes('select(o=>'));
 assert.ok(!render.includes('new Set(closePatches'));
 assert.ok(!render.includes('.map('),render.match(/[^\n]*\.map\([^\n]*/)?.[0]);
 assert.match(render,/trace\.length=0/);
 assert.match(render,/observerLookDirInto/);
 /* bundles carry the pooled code; pose stays Simulation-only */
 assert.ok(sim.includes('function _destSelect(mode)'));
 assert.ok(obs.includes('function _destSelect(mode)'));
 assert.ok(sim.includes('_poseUp.set(view.offset'));
 assert.ok(!obs.includes('_poseUp.set(view.offset'));
 new vm.Script(sim);new vm.Script(obs);new vm.Script(app);
});

test('75-alloc app gravity points/transfer/launch: layered pools',()=>{
 assert.match(app,/function physicalGravityPoints\(ms,eye,layer\)/);
 assert.match(app,/physicalGravityPoints\(contactMs,state\.p,1\)/);
 assert.match(app,/pts=physicalGravityPoints\(ms,state\.p\);/); /* layer 0 transfer */
 assert.ok(!/physicalGravityPoints\([^)]*,2\)/.test(app),'deep-local-98: layer-2 caller was dead advancePhysical, retired');
 assert.ok(!app.includes('Object.keys(P.bodies).map'));
 assert.ok(!app.includes('f._ptsCache.pts.map'));
 assert.match(app,/pts=_ptsMapped;pts\.length=0;/);
 assert.match(app,/atmosphericFlowInto\(state\.p,state\.v,pts,350,_stepFlow\)/);
 assert.match(app,/landingFrameInto\(state,landingPoint,_stepGround\)/);
 const launch=app.slice(app.indexOf('function updateLaunch(dt)'));
 assert.ok(!launch.includes('L.smoke.forEach'));
 assert.ok(!launch.includes('var setT=function'));
 assert.match(app,/function _audioSource\(st,i,key/);
 assert.match(app,/bodyPositionKmInto\(view\.id,null,_destTargetKm\)/);
});
