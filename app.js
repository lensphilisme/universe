
window.addEventListener('error',function(e){var d=document.getElementById('err');d.style.display='block';d.textContent='Something interrupted the 3D view: '+(e.message||'error')});
(function(){
"use strict";
/* ================= DATA — real published values =================
   Planetary elements: JPL "Keplerian Elements for Approximate Positions of the Major Planets"
   (Standish, epoch J2000). a=AU, e, I=inclination, L0=mean longitude at J2000,
   lp=longitude of perihelion, om=longitude of ascending node. Period in days.
   Dwarf-planet elements: JPL Small-Body Database (approximate, J2000). */
var PLANETS=[
 {id:'mercury',name:'Mercury',a:0.38709927,e:0.20563593,I:7.005,L:252.251,lp:77.458,om:48.331,period:87.969,rotH:4222.6,tilt:0.03,diam:'4,879 km',mass:'3.30×10²³ kg',grav:'3.7 m/s²',temp:'167 °C mean',atmo:'Trace exosphere (O₂, Na, H)',moons:0,color:0x9ca3af,vr:0.9,fact:'The fastest planet — it races around the Sun in 88 days, yet its surface swings from 430 °C by day to −180 °C at night. Its orbit is the most eccentric of any planet (e = 0.206).'},
 {id:'venus',name:'Venus',a:0.72333566,e:0.00677672,I:3.395,L:181.980,lp:131.602,om:76.680,period:224.701,rotH:-5832.6,tilt:177.36,diam:'12,104 km',mass:'4.87×10²⁴ kg',grav:'8.9 m/s²',temp:'465 °C',atmo:'96.5% CO₂, thick H₂SO₄ clouds',moons:0,color:0xf59e0b,vr:1.45,fact:'The hottest planet. A crushing CO₂ atmosphere traps heat at 465 °C, and Venus spins backwards (retrograde) so slowly that its sidereal day, 243 Earth days, is longer than its year.'},
 {id:'earth',name:'Earth',a:1.00000261,e:0.01671123,I:0.000,L:100.465,lp:102.938,om:0,period:365.256,rotH:23.9345,tilt:23.44,diam:'12,742 km',mass:'5.97×10²⁴ kg',grav:'9.8 m/s²',temp:'15 °C mean',atmo:'78% N₂, 21% O₂',moons:1,color:0x3b82f6,vr:1.55,fact:'Our home — the only known planet with liquid-water oceans, breathable air and life. Its 23.44° axial tilt, shown in the scene, drives the seasons as it orbits.'},
 {id:'mars',name:'Mars',a:1.52371034,e:0.09339410,I:1.850,L:-4.553,lp:-23.944,om:49.560,period:686.980,rotH:24.6229,tilt:25.19,diam:'6,779 km',mass:'6.42×10²³ kg',grav:'3.7 m/s²',temp:'−63 °C mean',atmo:'95% CO₂, thin',moons:2,color:0xea580c,vr:1.15,fact:'Home to Olympus Mons, the tallest volcano in the solar system — nearly three times Everest. Its two small moons, Phobos and Deimos, are captured in the scene with their real periods.'},
 {id:'jupiter',name:'Jupiter',a:5.20288700,e:0.04838624,I:1.304,L:34.396,lp:14.728,om:100.474,period:4332.589,rotH:9.925,tilt:3.13,diam:'139,820 km',mass:'1.90×10²⁷ kg',grav:'24.8 m/s²',temp:'−110 °C cloud tops',atmo:'90% H₂, 10% He',moons:95,color:0xd6b48a,vr:4.1,fact:'The giant. Its Great Red Spot is a storm wider than Earth that has raged for centuries. It rotates in under 10 hours — the fastest spin of any planet — and hosts 95 known moons.'},
 {id:'saturn',name:'Saturn',a:9.53667594,e:0.05386179,I:2.486,L:49.954,lp:92.599,om:113.662,period:10759.22,rotH:10.656,tilt:26.73,diam:'116,460 km',mass:'5.68×10²⁶ kg',grav:'10.4 m/s²',temp:'−140 °C cloud tops',atmo:'96% H₂, 3% He',moons:274,color:0xe7d8a8,vr:3.5,rings:true,fact:'Famous for rings of ice and rock spanning 280,000 km, yet in places only about 10 metres thick. Saturn has 274 known moons — more than any other planet.'},
 {id:'uranus',name:'Uranus',a:19.18916464,e:0.04725744,I:0.773,L:313.238,lp:170.954,om:74.017,period:30688.5,rotH:-17.24,tilt:97.77,diam:'50,724 km',mass:'8.68×10²⁵ kg',grav:'8.9 m/s²',temp:'−195 °C',atmo:'83% H₂, 15% He, 2% CH₄',moons:28,color:0x67e8f9,vr:2.35,rings:true,thin:true,fact:'An ice giant tipped on its side — it rolls around the Sun at a 97.77° tilt with retrograde rotation, so its poles take turns facing the Sun for 21 years at a time.'},
 {id:'neptune',name:'Neptune',a:30.06992276,e:0.00859048,I:1.770,L:-55.120,lp:44.965,om:131.784,period:60182,rotH:16.11,tilt:28.32,diam:'49,244 km',mass:'1.02×10²⁶ kg',grav:'11.2 m/s²',temp:'−200 °C',atmo:'80% H₂, 19% He, 1% CH₄',moons:16,color:0x2563eb,vr:2.25,fact:'The windiest planet, with storms up to 2,100 km/h. It was found by mathematics — predicted from wobbles in Uranus’s orbit before anyone saw it (1846).'}];
var DWARFS=[
 {id:'ceres',name:'Ceres',a:2.767,e:0.0758,I:10.59,L:153.6,lp:153.4,om:80.3,period:1681.6,rotH:9.07,tilt:4,diam:'940 km',mass:'9.38×10²⁰ kg',grav:'0.27 m/s²',temp:'−105 °C mean',atmo:'Trace water vapour',moons:0,color:0xa8a29e,vr:0.55,fact:'The largest object in the asteroid belt and the only dwarf planet in the inner solar system. NASA’s Dawn spacecraft orbited it in 2015 and found bright salt deposits in Occator Crater.'},
 {id:'pluto',name:'Pluto',a:39.482,e:0.2488,I:17.16,L:238.929,lp:224.069,om:110.299,period:90560,rotH:-153.3,tilt:122.5,diam:'2,377 km',mass:'1.30×10²² kg',grav:'0.62 m/s²',temp:'−229 °C mean',atmo:'Thin N₂, CH₄, CO',moons:5,color:0xd6c3a3,vr:0.7,fact:'A Kuiper Belt world with a heart-shaped nitrogen glacier, Sputnik Planitia. New Horizons flew past in 2015. Its large moon Charon is half its size — they orbit a point in space between them.'},
 {id:'haumea',name:'Haumea',a:43.13,e:0.196,I:28.21,L:203.0,lp:238.6,om:121.8,period:103400,rotH:3.915,tilt:0,diam:'≈1,632 km (elongated)',mass:'4.0×10²¹ kg',grav:'≈0.4 m/s²',temp:'−241 °C',atmo:'None known',moons:2,color:0xe7e5e4,vr:0.5,fact:'One of the fastest-spinning large bodies known — a 3.9-hour day has stretched it into a rugby-ball shape. It has a ring and two moons, Hiʻiaka and Namaka.'},
 {id:'makemake',name:'Makemake',a:45.43,e:0.162,I:28.98,L:164.0,lp:294.8,om:79.4,period:111900,rotH:22.48,tilt:0,diam:'1,430 km',mass:'≈3×10²¹ kg',grav:'≈0.4 m/s²',temp:'−239 °C',atmo:'Possible thin N₂ (seasonal)',moons:1,color:0xd97706,vr:0.5,fact:'A red, methane-covered Kuiper Belt dwarf planet, discovered in 2005 — one of the discoveries that led to Pluto’s reclassification. It has one known moon, MK2.'},
 {id:'eris',name:'Eris',a:67.78,e:0.436,I:43.89,L:196.0,lp:151.3,om:36.0,period:203600,rotH:25.9,tilt:0,diam:'2,326 km',mass:'1.66×10²² kg',grav:'0.67 m/s²',temp:'−231 °C mean',atmo:'Possible thin N₂ (seasonal)',moons:1,color:0xd4d4d8,vr:0.55,fact:'The most massive dwarf planet — slightly heavier than Pluto. Its 2005 discovery triggered the IAU vote that reclassified Pluto. Its moon is Dysnomia.'}];
/* Moons: real diameters (km), orbital periods (days) and semi-major axes (km). Phase at J2000 approximate. */
var MOONS=[
 {n:'Moon',p:'earth',d:3474,per:27.3217,dist:384400,c:0xd1d5db,f:'Earth’s only natural satellite. It stabilises our axial tilt, drives the tides, and is drifting away at 3.8 cm per year. Its phase in Mission Control is computed from the simulation clock.'},
 {n:'Phobos',p:'mars',d:22,per:0.3187,dist:9376,c:0xb45309,f:'A lumpy, cratered moon orbiting Mars faster than the planet rotates — it rises in the west. Tides are slowly dragging it inward; it will one day shatter into a ring.'},
 {n:'Deimos',p:'mars',d:12,per:1.2624,dist:23463,c:0xd6d3d1,f:'The smaller, smoother outer moon of Mars, coated in dust that fills its craters. Named for the Greek god of dread, brother of Phobos (fear).'},
 {n:'Io',p:'jupiter',d:3643,per:1.7691,dist:421700,c:0xfde047,f:'The most volcanically active body in the solar system — over 400 volcanoes driven by tidal squeezing from Jupiter, Europa and Ganymede.'},
 {n:'Europa',p:'jupiter',d:3122,per:3.5512,dist:671034,c:0xe0f2fe,f:'An ice shell hides a global saltwater ocean holding perhaps twice Earth’s water. NASA’s Europa Clipper, launched 14 Oct 2024, arrives in 2030 to investigate its habitability.'},
 {n:'Ganymede',p:'jupiter',d:5268,per:7.1546,dist:1070412,c:0xa8a29e,f:'The largest moon in the solar system — bigger than Mercury — and the only moon with its own internal magnetic field. It also hides a deep subsurface ocean.'},
 {n:'Callisto',p:'jupiter',d:4821,per:16.689,dist:1882709,c:0x78716c,f:'The most heavily cratered body known: an ancient, unchanged surface of dark ice and rock some 4 billion years old.'},
 {n:'Amalthea',p:'jupiter',d:167,per:0.4982,dist:181400,c:0xdc2626,f:'A small, deep-red irregular moon inside Io’s orbit, dusted by material blasted off Io. It gives Jupiter’s faint inner ring its dust.'},
 {n:'Mimas',p:'saturn',d:396,per:0.9424,dist:185539,c:0xd6d3d1,f:'Dominated by the Herschel crater, a third of its diameter — an impact that nearly shattered it. Nicknamed the “Death Star” moon.'},
 {n:'Enceladus',p:'saturn',d:504,per:1.3702,dist:237948,c:0xf0f9ff,f:'A brilliant white ice moon spraying salty ocean water into space from south-pole geysers — the source of Saturn’s E ring, and a prime place to search for life.'},
 {n:'Tethys',p:'saturn',d:1062,per:1.8880,dist:294619,c:0xe7e5e4,f:'An almost pure water-ice moon scarred by the Odysseus crater and the enormous Ithaca Chasma canyon system.'},
 {n:'Dione',p:'saturn',d:1123,per:2.7369,dist:377396,c:0xd6d3d1,f:'An icy moon with wispy fractures on its trailing hemisphere and a possible thin oxygen exosphere, observed by Cassini.'},
 {n:'Rhea',p:'saturn',d:1527,per:4.5182,dist:527108,c:0xccc7c0,f:'Saturn’s second-largest moon — a dirty snowball of ice and rock with a heavily cratered surface.'},
 {n:'Titan',p:'saturn',d:5150,per:15.945,dist:1221870,c:0xf59e0b,f:'Larger than Mercury, with a thick nitrogen atmosphere, rain, rivers and lakes of liquid methane. NASA’s Dragonfly rotorcraft will fly there in the 2030s.'},
 {n:'Iapetus',p:'saturn',d:1436,per:79.321,dist:3560820,c:0xa8a29e,f:'A two-tone moon: one hemisphere as dark as coal, the other bright as snow, split by an equatorial ridge 13 km high — a “walnut” world.'},
 {n:'Miranda',p:'uranus',d:472,per:1.4135,dist:129390,c:0xbae6fd,f:'Has the tallest known cliff in the solar system, Verona Rupes (~20 km), and a patchwork surface suggesting it was once shattered and reassembled.'},
 {n:'Ariel',p:'uranus',d:1158,per:2.5204,dist:191020,c:0xe0f2fe,f:'The brightest Uranian moon, with young, smooth plains and huge fault canyons suggesting past internal activity.'},
 {n:'Umbriel',p:'uranus',d:1169,per:4.1442,dist:266300,c:0x78716c,f:'The darkest of Uranus’s major moons, with one puzzling bright ring on its surface — the Wunda crater.'},
 {n:'Titania',p:'uranus',d:1578,per:8.7059,dist:435910,c:0xd6c3a3,f:'The largest moon of Uranus, cut by the Messina Chasma, a canyon system longer than the Grand Canyon.'},
 {n:'Oberon',p:'uranus',d:1523,per:13.4632,dist:583520,c:0xb45309,f:'The outermost major Uranian moon — old, red and cratered, with a mountain rising ~6 km from one crater floor.'},
 {n:'Proteus',p:'neptune',d:420,per:1.1223,dist:117647,c:0xa8a29e,f:'A dark, irregular moon — the largest body known that gravity has not pulled into a sphere. Seen only by Voyager 2 in 1989.'},
 {n:'Triton',p:'neptune',d:2707,per:-5.8769,dist:354760,c:0xfbcfe8,f:'A captured Kuiper Belt world orbiting Neptune backwards (retrograde). It has nitrogen geysers and, at −235 °C, the coldest measured surface in the solar system.'},
 {n:'Nereid',p:'neptune',d:340,per:360.14,dist:5513400,c:0xd4d4d8,f:'Has one of the most eccentric orbits of any moon (e ≈ 0.75) — likely a captured object, swinging from 1.4M to 9.6M km from Neptune.'},
 {n:'Charon',p:'pluto',d:1212,per:6.3872,dist:19591,c:0xd6d3d1,f:'Half Pluto’s size. The pair are tidally locked and orbit a point in space between them — a true double world, imaged by New Horizons in 2015.'}];
/* Spacecraft POSITION DATA — calculated from documented reference data, never live
   telemetry. Voyagers/New Horizons: heliocentric distance at refEpoch + measured
   velocity (JPL/NASA mission pages).
   NO 3D SATELLITES (2026-12-10): no orbiting spacecraft model is built or shown
   any more — the ISS included. These entries keep only the position/path data
   (SGP4 TLEs, reference distances, cruise interpolation) for a future new 3D
   satellite. The two Mars rovers below are ground props riding on Mars, NOT
   satellites, and keep their 3D models. */
var CRAFT=[
 {id:'iss',name:'International Space Station',kind:'earth',perMin:92.9,orbKm:6779,alt:'408 km altitude · 51.6° inclination',launch:'20 Nov 1998 (first module)',status:'Active — crewed',color:0xf8fafc,f:'The largest structure humans have put in space, continuously occupied since November 2000. It circles Earth every ~93 minutes. Position here is propagated by SGP4 (satellite.js) from real CelesTrak two-line elements — refreshed from CelesTrak when the network allows, seeded from a bundled TLE otherwise; if no TLE loads it falls back to period propagation.',src:'NASA ISS mission page · CelesTrak TLEs'},
 {id:'hubble',name:'Hubble Space Telescope',kind:'earth',perMin:95.4,orbKm:6906,alt:'535 km altitude',launch:'24 Apr 1990',status:'Active',color:0x93c5fd,f:'Three decades of landmark astronomy from low Earth orbit, serviced five times by astronauts. Propagated by SGP4 from its CelesTrak TLE (catalogue 20580) when that element set loads; otherwise from its real ~95-minute period.',src:'NASA Hubble mission page · CelesTrak TLEs'},
 {id:'jwst',name:'James Webb Space Telescope',kind:'l2',launch:'25 Dec 2021',status:'Active — Sun–Earth L2 halo orbit',color:0xfbbf24,f:'Webb orbits the Sun–Earth Lagrange point 2, about 1.5 million km beyond Earth, shielded by its tennis-court-sized sunshield. Shown at the L2 point relative to Earth’s calculated position.',src:'NASA Webb mission page'},
 {id:'parker',name:'Parker Solar Probe',kind:'sunorbit',a:0.388,e:0.88,period:88,launch:'12 Aug 2018',status:'Active — closest spacecraft to the Sun',color:0xfb923c,f:'In December 2024 Parker made the closest approach to the Sun ever — 6.1 million km — at 692,000 km/h, the fastest human-made object. Shown on a Keplerian ellipse matching its real orbit (period 88 days).',src:'NASA Parker Solar Probe'},
 {id:'juno',name:'Juno',kind:'jupiter',per:53,launch:'5 Aug 2011',status:'Active — extended mission at Jupiter',color:0xe7d8a8,f:'Juno has orbited Jupiter since 2016 on a long polar orbit, probing its gravity, magnetic field and deep atmosphere, and flying by Ganymede, Europa and Io.',src:'NASA Juno mission page'},
 {id:'voyager1',name:'Voyager 1',kind:'escape',refAU:172.59,refDate:'2026-12-08',auPerYr:3.57,lon:255,lat:33,launch:'5 Sep 1977',status:'Active — interstellar space (since 2012)',color:0x4ade80,f:'The most distant human-made object. It crossed into interstellar space in August 2012 and still returns data on a signal weaker than a watch battery, taking ~24 hours one-way. Distance calculated from JPL’s reference distance and velocity — not live telemetry.',src:'NASA Voyager mission status'},
 {id:'voyager2',name:'Voyager 2',kind:'escape',refAU:144.68,refDate:'2026-12-08',auPerYr:3.18,lon:290,lat:-33,launch:'20 Aug 1977',status:'Active — interstellar space (since 2018)',color:0x4ade80,f:'The only spacecraft to visit Uranus and Neptune. It entered interstellar space in November 2018 and still studies the heliosphere boundary. Distance calculated from JPL reference values — not live telemetry.',src:'NASA Voyager mission status'},
 {id:'newhorizons',name:'New Horizons',kind:'escape',refAU:66.25,refDate:'2026-12-08',auPerYr:2.86,lon:287,lat:-4,launch:'19 Jan 2006',status:'Active — Kuiper Belt extended mission',color:0xf0abfc,f:'Flew past Pluto in July 2015 and the Kuiper Belt object Arrokoth in 2019 — the most distant object ever explored up close. Distance calculated from mission reference values — not live telemetry.',src:'NASA New Horizons'},
 {id:'perseverance',name:'Perseverance rover',kind:'mars',launch:'30 Jul 2020 · landed 18 Feb 2021',status:'Active — Jezero Crater, Mars',color:0xfb923c,f:'NASA’s Mars 2020 rover is caching rock samples in Jezero Crater and carried the Ingenuity helicopter. Shown riding on Mars at its calculated position.',src:'NASA Mars 2020'},
 {id:'curiosity',name:'Curiosity rover',kind:'mars',off:[ -1.0,0.7,-0.6],launch:'26 Nov 2011 · landed 6 Aug 2012',status:'Active — Gale Crater, Mars',color:0xfacc15,f:'The car-sized rover that found ancient lakebeds and organic molecules in Gale Crater, still climbing Mount Sharp after more than a decade. Shown riding on Mars at its calculated position, offset from Perseverance (Jezero vs Gale).',src:'NASA Mars Science Laboratory'},
 {id:'mro',name:'Mars Reconnaissance Orbiter',kind:'marsorbit',perH:1.87,orbKm:3690,launch:'12 Aug 2005',status:'Active — Mars polar orbit',color:0x93c5fd,f:'NASA’s powerful Mars orbiter images the surface at ~30 cm/pixel with HiRISE and relays data for the rovers. Shown circling Mars at its real ~112-minute orbital period — propagated, not live tracking.',src:'NASA MRO mission page'},
 {id:'maven',name:'MAVEN',kind:'marsorbit',perH:4.5,orbKm:6465,launch:'18 Nov 2013',status:'Active — Mars elliptical orbit',color:0xa5b4fc,f:'MAVEN studies how Mars lost its atmosphere to space, dipping into the upper atmosphere on a real 4.5-hour elliptical orbit. Shown circling Mars at that period — propagated, not live tracking.',src:'NASA MAVEN mission page'},
 {id:'odyssey',name:'Mars Odyssey',kind:'marsorbit',perH:1.97,orbKm:3790,launch:'7 Apr 2001',status:'Active — longest-serving Mars orbiter',color:0x86efac,f:'The longest continuously active spacecraft around another planet, mapping Mars since 2001 on a ~2-hour polar orbit. Shown circling Mars at that period — propagated, not live tracking.',src:'NASA Mars Odyssey mission page'},
 {id:'clipper',name:'Europa Clipper',kind:'cruise',launchDate:'2024-10-14',arrivalDate:'2030-04-11',target:'jupiter',launch:'14 Oct 2024',status:'Active — cruising to Jupiter, arrival Apr 2030',color:0x7dd3fc,f:'NASA’s largest planetary spacecraft is flying to Jupiter to make ~50 close flybys of the ocean moon Europa. Its marker interpolates between Earth’s real position at launch and Jupiter’s real position at arrival — an illustrative cruise path, not an ephemeris.',src:'NASA Europa Clipper mission page'},
 {id:'lucy',name:'Lucy',kind:'cruise',launchDate:'2021-10-16',arrivalDate:'2027-08-12',target:'jupiterL4',launch:'16 Oct 2021',status:'Active — en route to the Jupiter Trojans',color:0xf0abfc,f:'Lucy is touring the Jupiter Trojan asteroids — fossils of planet formation sharing Jupiter’s orbit. Its marker interpolates between Earth’s real position at launch and Jupiter’s L4 Trojan cloud position at its first Trojan encounter (Eurybates, Aug 2027) — an illustrative cruise path, not an ephemeris.',src:'NASA Lucy mission page'}];
/* Catalogue-only missions: real, documented, but with no honest in-scene position to propagate — listed in the Spacecraft panel without a fake marker. */
/* fix3 — numeric diameter from a REG diam string ('12,742 km',
   '≈1,632 km (elongated)'). Used for true proportional radii of moons
   and dwarf planets in the simulation. */
function numDiamKm(el){return parseFloat(String(el.diam||'').replace(/[^\d.]/g,''))||0;}
/* fix3 — dwarf-planet ids (Ceres, Pluto, Haumea, Makemake, Eris). */
var DWARF_IDS={}; DWARFS.forEach(function(e){DWARF_IDS[e.id]=1;});
var CRAFT_SIZE_M={iss:109,hubble:13.2,jwst:21.2,parker:4.5,juno:20,voyager1:13,voyager2:13,newhorizons:2.1,perseverance:3,curiosity:3,mro:13.6,maven:11.4,odyssey:6,clipper:30,lucy:14.5};
/* Position-data lookup for a spacecraft id — the 3D records (craftRecs) hold
   only the two Mars rovers now, so anything that needs a craft's CALCULATED
   position (telemetry, Mission Control, flight planning) reads CRAFT. */
function craftData(id){for(var i=0;i<CRAFT.length;i++)if(CRAFT[i].id===id)return CRAFT[i];return null}
/* Info panel for a spacecraft that has position data but no 3D object: the
   same facts the old 3D panel showed, minus the model. Registered in CATALOG
   so search and the Destinations list can still open it. */
function craftDataUd(cr){
 var extra=[['3D model','No 3D model — removed 2026-12-10. Position data is kept for a future new 3D satellite.']];
 if(cr.kind==='escape'){extra=[['Distance from Sun','Calculated below'],['Reference',fmtAU(cr.refAU)+' AU on '+cr.refDate],['Velocity',(cr.auPerYr*4.74047).toFixed(2)+' km/s ('+cr.auPerYr+' AU/yr)'],['Direction','Ecliptic lon '+cr.lon+'°, lat '+cr.lat+'° (approx.)']]}
 if(cr.kind==='earth'){extra=[['Orbit',cr.alt],['Orbital period',cr.perMin+' minutes']]}
 if(cr.kind==='marsorbit'){extra=[['Orbit','Mars · ~'+Math.round(cr.perH*60)+' min period'],['Position status','Propagated at real period — phase approximate']]}
 if(cr.kind==='cruise'){extra=[['Cruise window',cr.launchDate+' → '+cr.arrivalDate],['Target',cr.target==='jupiterL4'?'Jupiter L4 Trojan cloud':'Jupiter system'],['Position status','ILLUSTRATIVE interpolation between real endpoint positions — not an ephemeris']]}
 return {name:cr.name,type:'Spacecraft · position data',fact:cr.f,grid:[['Launched',cr.launch],['Status',cr.status]].concat(extra).concat([['Feed',(cr.id==='iss'||cr.id==='hubble')?'SGP4 — satellite.js propagation of CelesTrak TLEs':'CALCULATED — not live telemetry'],['Position status','Calculated from documented reference data for the simulation date — never labelled live telemetry']]),src:'Source: '+cr.src+'. '+(cr.id==='iss'||cr.id==='hubble'?'Position is SGP4-propagated from CelesTrak two-line elements for the simulation date (TLE epoch near the present day; accuracy fades as the clock travels far from it).':'Position is propagated from documented reference data for the simulation date. This page has no live telemetry feed and never labels a calculation as one.'),craft:cr};
}
var CRAFT_CATALOG=[
 {name:'Psyche',launch:'13 Oct 2023',status:'Active — cruising to asteroid 16 Psyche, arrival Aug 2029',f:'NASA’s Psyche mission is travelling to the metal-rich asteroid 16 Psyche (a 2.92 AU, 5-year orbit) to test whether it is the exposed core of an early planetesimal. Listed as a catalogue entry: this scene does not invent a cruise position for it.',src:'NASA Psyche mission page'},
 {name:'OSIRIS-APEX',launch:'8 Sep 2016 (as OSIRIS-REx)',status:'Active — en route to asteroid Apophis, arrival Apr 2029',f:'After delivering Bennu samples to Earth in Sep 2023, OSIRIS-REx was renamed OSIRIS-APEX and retargeted to asteroid Apophis, arriving just after Apophis’s close Earth flyby in April 2029. Listed as a catalogue entry: no position is invented for it here.',src:'NASA OSIRIS-APEX mission page'}];
/* Real dated events — published eclipse catalogues (NASA/Goddard, F. Espenak) & IMO meteor shower calendar. */
var EVENTS=[
 {d:'2025-09-07',n:'Total lunar eclipse',t:'Eclipse',f:'The Moon passed through Earth’s shadow, visible across Europe, Africa, Asia and Australia. A historical event — set the clock to it and watch the geometry.'},
 {d:'2026-01-03',n:'Quadrantid meteor shower peak',t:'Meteor shower',f:'One of the year’s strongest showers (ZHR ~60–110), radiating from northern Boötes. Annual peak date from the IMO calendar.'},
 {d:'2026-02-17',n:'Annular solar eclipse',t:'Eclipse',f:'A “ring of fire” eclipse visible mainly from Antarctica and the southern oceans. Date from NASA’s eclipse catalogue.'},
 {d:'2026-03-03',n:'Total lunar eclipse',t:'Eclipse',f:'Totality visible across the Americas, East Asia and Australia. Date from NASA’s eclipse catalogue.'},
 {d:'2026-04-22',n:'Lyrid meteor shower peak',t:'Meteor shower',f:'The oldest recorded shower — noted in Chinese records in 687 BC. ZHR ~18. Annual peak from the IMO calendar.'},
 {d:'2026-05-06',n:'Eta Aquariid meteor shower peak',t:'Meteor shower',f:'Debris from Halley’s Comet burning up over the southern hemisphere (ZHR ~50). Annual peak from the IMO calendar.'},
 {d:'2026-08-12',n:'Total solar eclipse — Iceland & Spain',t:'Eclipse',f:'The first total solar eclipse over mainland Europe since 1999 — totality crosses Iceland and northern Spain at sunset. Date from NASA’s eclipse catalogue.'},
 {d:'2026-08-13',n:'Perseid meteor shower peak',t:'Meteor shower',f:'The year’s most popular shower (ZHR ~100), debris of comet Swift–Tuttle. Annual peak from the IMO calendar.'},
 {d:'2026-08-28',n:'Partial lunar eclipse',t:'Eclipse',f:'A deep partial eclipse visible across the Americas, Europe and Africa. Date from NASA’s eclipse catalogue.'},
 {d:'2026-10-21',n:'Orionid meteor shower peak',t:'Meteor shower',f:'Halley’s Comet debris again — Earth crosses its stream twice a year. ZHR ~20. Annual peak from the IMO calendar.'},
 {d:'2026-11-17',n:'Leonid meteor shower peak',t:'Meteor shower',f:'Famous for storms in 1833 and 1966; a normal year gives ZHR ~15. Annual peak from the IMO calendar.'},
 {d:'2026-12-14',n:'Geminid meteor shower peak',t:'Meteor shower',f:'Usually the strongest shower of the year (ZHR ~150), from asteroid 3200 Phaethon. Annual peak from the IMO calendar.'},
 {d:'2027-02-06',n:'Annular solar eclipse',t:'Eclipse',f:'Ring of fire across Chile, Argentina and the Atlantic. Date from NASA’s eclipse catalogue.'},
 {d:'2027-08-02',n:'Total solar eclipse — “Eclipse of the Century”',t:'Eclipse',f:'Totality up to 6m 23s — the longest until 2114 — crossing Egypt (Luxor) and the Red Sea. Date from NASA’s eclipse catalogue.'}];
/* Exoplanets — NASA Exoplanet Archive confirmed values. */
var EXO=[
 {n:'Proxima Centauri b',host:'Proxima Centauri',dist:'4.25 ly',per:'11.19 days',rad:'1.07 R⊕',mass:'1.07 M⊕ (minimum)',yr:2016,method:'Radial velocity',hz:'Habitable zone',f:'The nearest exoplanet, around the nearest star. A rocky world in its star’s habitable zone, bathed in flares from its red dwarf sun.'},
 {n:'TRAPPIST-1 e',host:'TRAPPIST-1',dist:'39.5 ly',per:'6.10 days',rad:'0.92 R⊕',mass:'0.69 M⊕',yr:2017,method:'Transit',hz:'Habitable zone',f:'The most Earth-like of seven Earth-sized planets around an ultra-cool dwarf. The full system is modelled in 3D in this section — visit it below.'},
 {n:'Kepler-186 f',host:'Kepler-186',dist:'582 ly',per:'129.9 days',rad:'1.17 R⊕',mass:'≈1.4 M⊕ (model estimate)',yr:2014,method:'Transit',hz:'Habitable zone',f:'The first Earth-sized planet found in another star’s habitable zone.'},
 {n:'Kepler-452 b',host:'Kepler-452',dist:'1,400 ly',per:'384.8 days',rad:'1.63 R⊕',mass:'≈5 M⊕ (model estimate)',yr:2015,method:'Transit',hz:'Habitable zone',f:'A possible rocky “cousin” of Earth orbiting a Sun-like star on a near-Earth year.'},
 {n:'51 Pegasi b',host:'51 Pegasi',dist:'50.9 ly',per:'4.23 days',rad:'— (gas giant, not transiting)',mass:'0.46 M♃ (minimum)',yr:1995,method:'Radial velocity',hz:'—',f:'The first exoplanet found around a Sun-like star — a “hot Jupiter” that rewrote planet science and won the 2019 Nobel Prize in Physics.'},
 {n:'HD 209458 b',host:'HD 209458',dist:'159 ly',per:'3.52 days',rad:'1.38 R♃',mass:'0.69 M♃',yr:1999,method:'Transit',hz:'—',f:'The first planet seen transiting its star, and the first with an atmosphere detected — its evaporating hydrogen tail was measured by Hubble.'},
 {n:'Ross 128 b',host:'Ross 128',dist:'11.03 ly',per:'9.87 days',rad:'— (not transiting)',mass:'1.35 M⊕ (minimum)',yr:2017,method:'Radial velocity',hz:'Habitable zone',f:'A temperate, roughly Earth-mass world around one of the quietest, nearest red dwarfs — among the best nearby targets in the search for life.'},
 {n:'LHS 1140 b',host:'LHS 1140',dist:'48.8 ly',per:'24.74 days',rad:'1.73 R⊕',mass:'≈6.4 M⊕',yr:2017,method:'Transit',hz:'Habitable zone',f:'A dense super-Earth in its star’s habitable zone — one of the best rocky worlds for atmospheric study with JWST.'},
 {n:'Epsilon Eridani b',host:'Epsilon Eridani',dist:'10.47 ly',per:'6.85 years',rad:'— (not transiting)',mass:'0.78 M♃',yr:2000,method:'Radial velocity',hz:'—',f:'A Jupiter-like giant around one of the nearest Sun-like stars, seen in fiction for decades before its real detection — the star also hosts dusty debris discs imaged by Spitzer and Herschel.'}];
var TRAPPIST=[['b',1.511,0.79,'1.37 M⊕'],['c',2.421,1.10,'1.31 M⊕'],['d',4.050,0.78,'0.39 M⊕'],['e',6.101,0.92,'0.69 M⊕'],['f',9.207,1.05,'1.04 M⊕'],['g',12.354,1.13,'1.32 M⊕'],['h',18.767,0.77,'0.33 M⊕']];
/* Deep-space objects — catalogue positions/distances (NASA/ESA). */
var DEEP=[
 {n:'Andromeda Galaxy (M31)',t:'Galaxy',dist:'2.54 million ly',c:'#bfdbfe',s:150,f:'Our nearest large galactic neighbour — over a trillion stars, on a slow collision course with the Milky Way in ~4.5 billion years.'},
 {n:'Triangulum Galaxy (M33)',t:'Galaxy',dist:'2.73 million ly',c:'#fbcfe8',s:100,f:'The third member of the Local Group, a spiral galaxy visible to the naked eye under truly dark skies.'},
 {n:'Large Magellanic Cloud',t:'Dwarf galaxy',dist:'163,000 ly',c:'#a7f3d0',s:110,f:'A satellite galaxy of the Milky Way and the site of Supernova 1987A, the nearest observed supernova of the telescope age.'},
 {n:'Orion Nebula (M42)',t:'Star-forming nebula',dist:'1,344 ly',c:'#7dd3fc',s:80,f:'A stellar nursery visible to the naked eye in Orion’s sword, imaged in detail by Hubble and Webb.'},
 {n:'Eagle Nebula (M16)',t:'Star-forming nebula',dist:'≈5,700 ly',c:'#f0abfc',s:70,f:'Home of the “Pillars of Creation”, columns of gas and dust forming new stars.'},
 {n:'Crab Nebula (M1)',t:'Supernova remnant',dist:'6,500 ly',c:'#fde68a',s:64,f:'The wreckage of a supernova recorded by Chinese astronomers in 1054, with a pulsar spinning 30 times a second at its heart.'},
 {n:'Ring Nebula (M57)',t:'Planetary nebula',dist:'2,300 ly',c:'#4ade80',s:56,f:'The glowing shell cast off by a dying Sun-like star — a preview of our own Sun’s fate in ~5 billion years.'},
 {n:'Pleiades (M45)',t:'Open cluster',dist:'444 ly',c:'#93c5fd',s:60,f:'A young cluster of hot blue stars, the “Seven Sisters”, still wrapped in reflection nebulosity.'},
 {n:'Omega Centauri',t:'Globular cluster',dist:'15,800 ly',c:'#fef3c7',s:66,f:'The Milky Way’s largest globular cluster — some 10 million stars, likely the stripped core of a dwarf galaxy.'},
 {n:'Sagittarius A*',t:'Supermassive black hole',dist:'26,670 ly',c:'#fb923c',s:58,f:'The 4.3-million-solar-mass black hole at the Milky Way’s centre, imaged directly by the Event Horizon Telescope in 2022. Shown as a scientific visualisation.'}];
/* ===== PHASE 4 DATA — deep-sky metadata, extra catalogue objects, nearby stars,
   visitable exoplanet systems, and large-scale structures.
   Distances/periods/radii/masses: NASA Exoplanet Archive, Messier/NGC catalogues,
   SIMBAD-class stellar data (distances in light-years). Imagery files under
   assets/img/ are real NASA telescope images fetched from the NASA Image Library,
   each captioned with its instrument — never presented as something they are not. */
var DEEP_META={
 'Andromeda Galaxy (M31)':{cat:'Galaxies',con:'Andromeda',cat2:'Messier 31 · NGC 224',img:'assets/ds/andromeda-galaxy.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Andromeda Galaxy — NASA/JPL (PIA04921, public domain). The scene marker is a stylised navigation glow; this is the real galaxy.'},
 'Triangulum Galaxy (M33)':{cat:'Galaxies',con:'Triangulum',cat2:'Messier 33 · NGC 598'},
 'Large Magellanic Cloud':{cat:'Galaxies',con:'Dorado',cat2:'Satellite galaxy of the Milky Way'},
 'Orion Nebula (M42)':{cat:'Star-forming regions',con:'Orion',cat2:'Messier 42 · NGC 1976',img:'assets/ds/orion-nebula.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Orion Nebula and its bow shock — NASA/JPL (PIA04227, public domain).'},
 'Eagle Nebula (M16)':{cat:'Star-forming regions',con:'Serpens',cat2:'Messier 16 · NGC 6611',img:'assets/ds/pillars-of-creation.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Pillars of Creation inside the Eagle Nebula — Hubble’s high-definition revisit (NASA/GSFC, public domain).'},
 'Crab Nebula (M1)':{cat:'Nebulae & remnants',con:'Taurus',cat2:'Messier 1 · NGC 1952',img:'assets/ds/crab-nebula.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Crab Nebula — Hubble mosaic, the most detailed image of this supernova remnant.'},
 'Ring Nebula (M57)':{cat:'Nebulae & remnants',con:'Lyra',cat2:'Messier 57 · NGC 6720',img:'assets/ds/ring-nebula.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Ring Nebula — Hubble, revealing its true barrel-like shape (NASA/GSFC, public domain).'},
 'Pleiades (M45)':{cat:'Clusters',con:'Taurus',cat2:'Messier 45 · open cluster'},
 'Omega Centauri':{cat:'Clusters',con:'Centaurus',cat2:'NGC 5139 · globular cluster',img:'assets/ds/omega-centauri.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> Omega Centauri in infrared — NASA Spitzer/WISE (false-colour infrared).'},
 'Sagittarius A*':{cat:'Black holes',con:'Sagittarius',cat2:'4.3 million M☉ · Event Horizon Telescope, 2022',imgKind:'SCIENTIFIC VISUALISATION',imgCap:'<b>Scientific visualisation:</b> the glowing ring in this scene is an artist-style rendering. The real EHT image (2022) is a radio-interferometry reconstruction of the same kind as M87* — it is not a visible-light photograph.'}};
var DEEPX=[
 {n:'Tarantula Nebula (30 Doradus)',t:'Star-forming nebula',dist:'160,000 ly',c:'#f0abfc',s:78,cat:'Star-forming regions',con:'Dorado (inside the LMC)',cat2:'NGC 2070',img:'assets/ds/tarantula-nebula.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Tarantula Nebula — NASA/JPL (PIA05062, public domain).',f:'The largest, most violent star-forming region in the Local Group — if it sat where Orion does, it would cast shadows at night. Its heart, cluster R136, holds some of the most massive stars known, and Supernova 1987A exploded on its outskirts.'},
 {n:'Carina Nebula — Cosmic Cliffs',t:'Star-forming nebula',dist:'7,600 ly',c:'#fda4af',s:76,cat:'Star-forming regions',con:'Carina',cat2:'NGC 3372',img:'assets/ds/carina-nebula.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the “Cosmic Cliffs” of the Carina Nebula — JWST NIRCam, July 2022 (NASA/STScI, public domain).',f:'A 7-light-year-high cliff of gas at the edge of a star-forming cavity in NGC 3372, revealed in infrared by JWST in 2022 — newborn stars and jets invisible to Hubble pour out of the dust.'},
 {n:'Helix Nebula (NGC 7293)',t:'Planetary nebula',dist:'655 ly',c:'#4ade80',s:60,cat:'Nebulae & remnants',con:'Aquarius',cat2:'NGC 7293 · Caldwell 63',img:'assets/ds/helix-nebula.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Helix Nebula, NGC 7293 — NASA/JPL (PIA15658, public domain).',f:'One of the nearest planetary nebulae — the discarded envelope of a dying Sun-like star, nicknamed the “Eye of God”. Its central white dwarf will cool for billions of years.'},
 {n:'Veil Nebula (NGC 6960)',t:'Supernova remnant',dist:'2,400 ly',c:'#7dd3fc',s:64,cat:'Nebulae & remnants',con:'Cygnus',cat2:'NGC 6960 · the Cygnus Loop',f:'The expanding wreckage of a star about 20 times the Sun’s mass that exploded 10,000–20,000 years ago. The whole Cygnus Loop spans some 110 light-years — six full Moons across in our sky.'},
 {n:'Horsehead Nebula (B33)',t:'Dark nebula',dist:'1,375 ly',c:'#a8a29e',s:54,cat:'Nebulae & remnants',con:'Orion',cat2:'Barnard 33',f:'A cold cloud of dust silhouetted against the glowing hydrogen of IC 434 — one of the most recognisable shapes in astronomy, first photographed in 1888.'},
 {n:'47 Tucanae',t:'Globular cluster',dist:'13,000 ly',c:'#fef3c7',s:62,cat:'Clusters',con:'Tucana',cat2:'NGC 104',f:'The second-brightest globular cluster in the sky — several million ancient stars packed into a ball 120 light-years wide, orbiting the Milky Way’s halo.'},
 {n:'Great Hercules Cluster (M13)',t:'Globular cluster',dist:'22,200 ly',c:'#fde68a',s:60,cat:'Clusters',con:'Hercules',cat2:'Messier 13 · NGC 6205',f:'Some 300,000 stars in a sphere 145 light-years across. In 1974 the Arecibo radio message — a pictogram from humanity — was beamed toward M13; it will arrive in about 22,000 years.'},
 {n:'Hyades',t:'Open cluster',dist:'153 ly',c:'#93c5fd',s:52,cat:'Clusters',con:'Taurus',cat2:'Caldwell 41 · nearest open cluster',f:'The nearest open cluster to Earth — the V-shaped face of Taurus the Bull, some 625 million years old and slowly dissolving into the galactic field.'},
 {n:'Whirlpool Galaxy (M51)',t:'Galaxy',dist:'23 million ly',c:'#bfdbfe',s:120,cat:'Galaxies',con:'Canes Venatici',cat2:'Messier 51 · NGC 5194',img:'assets/ds/whirlpool-galaxy.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> the Whirlpool Galaxy — NASA/JPL (PIA04230, public domain).',f:'The classic grand-design spiral, its arms lit by waves of star formation triggered by its small companion NGC 5195 swinging past. Its spiral structure was the first ever seen, sketched by Lord Rosse in 1845.'},
 {n:'Sombrero Galaxy (M104)',t:'Galaxy',dist:'29 million ly',c:'#e7e5e4',s:105,cat:'Galaxies',con:'Virgo',cat2:'Messier 104 · NGC 4594',f:'A bright nucleus and a vast dust lane seen nearly edge-on. Its central black hole, about a billion solar masses, is among the largest in the nearby universe.'},
 {n:'Centaurus A (NGC 5128)',t:'Active galaxy',dist:'12 million ly',c:'#fed7aa',s:100,cat:'Galaxies',con:'Centaurus',cat2:'NGC 5128 · nearest active galaxy',f:'The nearest active galaxy — a giant elliptical that swallowed a spiral, now firing relativistic jets from its central black hole and glowing across the whole spectrum, from radio to gamma rays.'},
 {n:'Small Magellanic Cloud',t:'Dwarf galaxy',dist:'200,000 ly',c:'#a7f3d0',s:95,cat:'Galaxies',con:'Tucana',cat2:'NGC 292 · satellite galaxy',f:'A dwarf irregular galaxy orbiting the Milky Way alongside its larger sibling the LMC, being slowly torn apart by tides — its stripped gas forms the Magellanic Stream trailing across the southern sky.'},
 {n:'M87 — Virgo A',t:'Elliptical galaxy',dist:'53.5 million ly',c:'#fde68a',s:115,cat:'Galaxies',con:'Virgo',cat2:'Messier 87 · NGC 4486',img:'assets/ds/m87-galaxy.jpg',imgKind:'ACTUAL IMAGERY',imgCap:'<b>Actual imagery:</b> galaxy M87 in infrared — NASA Spitzer (false-colour infrared). Its central black hole, M87*, was imaged directly by the Event Horizon Telescope in 2019.',f:'A supergiant elliptical at the heart of the Virgo Cluster, famous for its 5,000-light-year plasma jet. Its black hole M87* (6.5 billion solar masses) was the first black hole ever imaged, in 2019.'},
 {n:'M87* — black hole',t:'Supermassive black hole',dist:'53.5 million ly',c:'#fb923c',s:56,cat:'Black holes',con:'Virgo (centre of M87)',cat2:'Event Horizon Telescope, 2019',imgKind:'ACTUAL IMAGERY — radio reconstruction',imgCap:'<b>Actual data image, honestly described:</b> the famous orange ring of M87* is a reconstruction from radio interferometry (Event Horizon Telescope, 2019) — real observations, but not a visible-light photograph. The marker in this scene is a stylised glow.',f:'The first black hole humanity ever imaged: 6.5 billion solar masses, 55 million light-years away, its shadow ringed by superheated gas glowing in radio light. The 2019 EHT image confirmed Einstein’s predictions about black-hole shadows.'},
 {n:'Cygnus X-1',t:'Stellar-mass black hole',dist:'6,070 ly',c:'#fb923c',s:48,cat:'Black holes',con:'Cygnus',cat2:'First widely accepted black hole (1971)',imgKind:'SCIENTIFIC VISUALISATION',imgCap:'<b>Scientific visualisation:</b> no telescope can photograph this system’s disk and jets directly at this scale — the scene marker and any artist views are visualisations built from X-ray and radio measurements.',f:'A ~21-solar-mass black hole stripping gas from a blue supergiant companion — the first object widely accepted as a black hole. Stephen Hawking famously bet against it, then conceded in 1990.'}];
DEEP=DEEP.concat(DEEPX);
/* Nearby stars — real catalogue values (distances: parallax, Gaia/Hipparcos class;
   positions plotted from real RA/Dec at LOGARITHMIC distance — see Nearby Stars panel). */
var NEARBY_STARS=[
 {n:'Proxima Centauri',d:4.2465,sp:'M5.5V red dwarf',con:'Centaurus',ra:14.495,dec:-62.68,c:'#f87171',sz:0.85,pl:'b (habitable zone), c, d',f:'The closest star to the Sun. A flare star in the Alpha Centauri triple system — its planet Proxima b, in the habitable zone, is modelled in the Exoplanets section.'},
 {n:'Alpha Centauri A',d:4.37,sp:'G2V — Sun-like',con:'Centaurus',ra:14.660,dec:-60.83,c:'#fde68a',sz:1.35,pl:'No confirmed planets',f:'The larger of the bright pair — almost a twin of our Sun, slightly bigger and brighter. Together with B it is the third-brightest “star” in our sky.'},
 {n:'Alpha Centauri B',d:4.37,sp:'K1V orange dwarf',con:'Centaurus',ra:14.660,dec:-60.83,c:'#fdba74',sz:1.15,off:[2.4,0.7,0],pl:'No confirmed planets',f:'The orange companion of Alpha Centauri A — the pair orbit each other every 80 years. A claimed Earth-mass planet (2012) was later shown to be a data artefact; none is confirmed.'},
 {n:"Barnard's Star",d:5.96,sp:'M4V red dwarf',con:'Ophiuchus',ra:17.963,dec:4.69,c:'#fca5a5',sz:0.8,pl:'Barnard b (2024) + candidates',f:'The fastest-moving star in our sky — its proper motion of 10.3 arcseconds per year will bring it within 3.8 light-years in about 10,000 years. In 2024 a sub-Earth-mass planet, Barnard b (3.15-day orbit), was confirmed, with further candidates reported.'},
 {n:'Wolf 359',d:7.86,sp:'M6V red dwarf',con:'Leo',ra:10.933,dec:7.01,c:'#fca5a5',sz:0.75,pl:'Candidate planets reported — unconfirmed',f:'One of the faintest, lowest-mass stars known — about 9% of the Sun’s mass, barely above the hydrogen-burning limit. Fictionally famous as the site of Star Trek’s Battle of Wolf 359; its reported planets remain unconfirmed.'},
 {n:'Lalande 21185',d:8.29,sp:'M2V red dwarf',con:'Ursa Major',ra:11.055,dec:35.97,c:'#fca5a5',sz:0.85,pl:'Candidate planets b & c reported',f:'The brightest red dwarf in the northern sky. Radial-velocity studies report candidate planets (a ~12.9-day world and a longer-period outer candidate) — still awaiting confirmation.'},
 {n:'Sirius A',d:8.60,sp:'A1V — brightest star in our sky',con:'Canis Major',ra:6.752,dec:-16.72,c:'#dbeafe',sz:1.7,pl:'Binary — Sirius B',f:'The Dog Star: twice the Sun’s mass, 25 times its luminosity, and the brightest star in Earth’s night sky at magnitude −1.46.'},
 {n:'Sirius B',d:8.60,sp:'DA2 white dwarf',con:'Canis Major',ra:6.752,dec:-16.72,c:'#e0f2fe',sz:0.45,off:[-2.2,0.6,0],pl:'—',f:'The first white dwarf ever discovered — a stellar ember with the Sun’s mass packed into an Earth-sized sphere, orbiting Sirius A every 50 years. Its existence was predicted from Sirius A’s wobble in 1844, 18 years before it was seen.'},
 {n:'UV Ceti (Luyten 726-8 B)',d:8.72,sp:'M6V flare star',con:'Cetus',ra:1.652,dec:-17.98,c:'#fca5a5',sz:0.7,pl:'—',f:'The prototype flare star: in 1948 it brightened 75-fold in under a minute. Its binary partner BL Ceti is nearly as close to us — the pair sits just over 8.7 light-years away.'},
 {n:'Ross 154',d:9.68,sp:'M3.5V red dwarf',con:'Sagittarius',ra:18.830,dec:-23.83,c:'#fca5a5',sz:0.8,pl:'—',f:'A young, active flare star — one of the most X-ray-luminous red dwarfs nearby, still settling onto the main sequence at under a billion years old.'},
 {n:'Ross 248',d:10.30,sp:'M6V red dwarf',con:'Andromeda',ra:23.697,dec:44.18,c:'#fca5a5',sz:0.7,pl:'—',f:'A quiet red dwarf with a famous future: in about 40,000 years Voyager 2 will pass within ~1.7 light-years of it — closer than the probe is to the Sun today.'},
 {n:'Epsilon Eridani',d:10.47,sp:'K2V orange dwarf',con:'Eridanus',ra:3.550,dec:-9.46,c:'#fdba74',sz:1.1,pl:'Planet b — visit it in Exoplanets',f:'One of the nearest Sun-like stars, young (~800 million years) and ringed by dusty debris discs. Its giant planet Epsilon Eridani b is modelled in the Exoplanets section. Long a favourite of SETI — it was one of the two stars of Project Ozma (1960).'},
 {n:'Lacaille 9352',d:10.72,sp:'M1.5V red dwarf',con:'Piscis Austrinus',ra:23.086,dec:-35.85,c:'#fca5a5',sz:0.85,pl:'Candidate planets b & c reported',f:'A relatively bright, metal-poor red dwarf. Two candidate planets were reported in 2020 — including one near the habitable zone — still unconfirmed.'},
 {n:'Ross 128',d:11.03,sp:'M4V red dwarf',con:'Virgo',ra:11.793,dec:0.80,c:'#fca5a5',sz:0.8,pl:'Planet b — temperate, in Exoplanets',f:'One of the most inactive, quiet red dwarfs known — which is why its habitable-zone planet Ross 128 b (modelled in Exoplanets) is such a prized target. Ross 128 is currently approaching us and will be our nearest star in ~79,000 years… briefly, at 6.2 light-years.'},
 {n:'61 Cygni A',d:11.40,sp:'K5V orange dwarf',con:'Cygnus',ra:21.117,dec:38.75,c:'#fdba74',sz:1.05,pl:'Binary — 61 Cygni B',f:'“Piazzi’s Flying Star” — in 1838 Friedrich Bessel measured its parallax, the first distance ever measured to another star: the moment humanity learned how far away the stars really are.'},
 {n:'Procyon A',d:11.46,sp:'F5V subgiant',con:'Canis Minor',ra:7.655,dec:5.22,c:'#fef9c3',sz:1.6,pl:'White-dwarf companion (Procyon B)',f:'The eighth-brightest star in our sky, a Sun-like star beginning to swell off the main sequence, with a white-dwarf companion in a 41-year orbit.'},
 {n:'Tau Ceti',d:11.91,sp:'G8V — Sun-like',con:'Cetus',ra:1.734,dec:-15.94,c:'#fde68a',sz:1.25,pl:'Candidate planets e & f — see Exoplanets',f:'A calm, Sun-like star and one of the original Project Ozma SETI targets. Radial-velocity signals suggest up to four planets, two near the habitable zone — all still candidates, and modelled as such in Exoplanets.'}];
/* Visitable exoplanet systems — NASA Exoplanet Archive confirmed values
   (Tau Ceti entries are explicitly CANDIDATES). Spacing in the 3D view is
   illustrative/log-spaced; periods, radii, masses, methods and years are real. */
var EXO_SYSTEMS=[
 {id:'proxima',host:'Proxima Centauri',sp:'M5.5V red dwarf',dist:'4.2465 ly',ra:14.495,dec:-62.68,col:0xf87171,starR:1.5,planets:[
  {n:'Proxima Centauri d',per:5.122,radRe:0.69,rad:'0.69 R⊕',mass:'0.26 M⊕ (minimum)',hz:'No — too hot, inside the habitable zone',method:'Radial velocity',yr:2022},
  {n:'Proxima Centauri b',per:11.186,radRe:1.07,rad:'1.07 R⊕',mass:'1.07 M⊕ (minimum)',hz:'Yes',method:'Radial velocity',yr:2016},
  {n:'Proxima Centauri c',per:1928,radRe:2.4,rad:'— (not transiting)',mass:'7.0 M⊕ (minimum)',hz:'No — far beyond the habitable zone',method:'Radial velocity',yr:2020}]},
 {id:'kepler186',host:'Kepler-186',sp:'M1V red dwarf',dist:'582 ly',ra:19.910,dec:43.955,col:0xfb923c,starR:1.7,planets:[
  {n:'Kepler-186 b',per:3.884,radRe:1.08,rad:'1.08 R⊕',mass:'—',hz:'No — too hot',method:'Transit',yr:2014},
  {n:'Kepler-186 c',per:7.267,radRe:1.25,rad:'1.25 R⊕',mass:'—',hz:'No — too hot',method:'Transit',yr:2014},
  {n:'Kepler-186 d',per:13.343,radRe:1.40,rad:'1.40 R⊕',mass:'—',hz:'No — too hot',method:'Transit',yr:2014},
  {n:'Kepler-186 e',per:22.407,radRe:1.27,rad:'1.27 R⊕',mass:'—',hz:'No — inner edge, likely too hot',method:'Transit',yr:2014},
  {n:'Kepler-186 f',per:129.9,radRe:1.17,rad:'1.17 R⊕',mass:'≈1.4 M⊕ (model estimate)',hz:'Yes',method:'Transit',yr:2014}]},
 {id:'kepler452',host:'Kepler-452',sp:'G2V — Sun-like',dist:'1,400 ly',ra:19.734,dec:44.85,col:0xfde68a,starR:2.6,planets:[
  {n:'Kepler-452 b',per:384.8,radRe:1.63,rad:'1.63 R⊕',mass:'≈5 M⊕ (model estimate)',hz:'Yes',method:'Transit',yr:2015}]},
 {id:'hd209458',host:'HD 209458',sp:'G0V',dist:'159 ly',ra:22.053,dec:18.885,col:0xfef9c3,starR:2.6,planets:[
  {n:'HD 209458 b',per:3.524,radRe:4,rad:'1.38 R♃',mass:'0.69 M♃',hz:'No — hot Jupiter',method:'Transit',yr:1999}]},
 {id:'peg51',host:'51 Pegasi',sp:'G2V — Sun-like',dist:'50.9 ly',ra:22.958,dec:20.768,col:0xfde68a,starR:2.6,planets:[
  {n:'51 Pegasi b',per:4.23,radRe:3.4,rad:'— (not transiting)',mass:'0.46 M♃ (minimum)',hz:'No — hot Jupiter',method:'Radial velocity',yr:1995}]},
 {id:'epseri',host:'Epsilon Eridani',sp:'K2V orange dwarf',dist:'10.47 ly',ra:3.550,dec:-9.46,col:0xfdba74,starR:2.0,planets:[
  {n:'Epsilon Eridani b',per:2502,radRe:3.6,rad:'— (not transiting)',mass:'0.78 M♃',hz:'No — cold giant',method:'Radial velocity',yr:2000}]},
 {id:'ross128',host:'Ross 128',sp:'M4V red dwarf',dist:'11.03 ly',ra:11.793,dec:0.80,col:0xf87171,starR:1.5,planets:[
  {n:'Ross 128 b',per:9.866,radRe:1.1,rad:'— (not transiting)',mass:'1.35 M⊕ (minimum)',hz:'Yes',method:'Radial velocity',yr:2017}]},
 {id:'lhs1140',host:'LHS 1140',sp:'M4.5V red dwarf',dist:'48.8 ly',ra:11.798,dec:-15.337,col:0xf87171,starR:1.5,planets:[
  {n:'LHS 1140 c',per:3.778,radRe:1.28,rad:'1.28 R⊕',mass:'≈2.0 M⊕',hz:'No — too hot',method:'Transit',yr:2018},
  {n:'LHS 1140 b',per:24.736,radRe:1.73,rad:'1.73 R⊕',mass:'≈6.4 M⊕',hz:'Yes',method:'Transit',yr:2017}]},
 {id:'tauceti',host:'Tau Ceti',sp:'G8V — Sun-like',dist:'11.91 ly',ra:1.734,dec:-15.94,col:0xfde68a,starR:2.4,candidate:true,planets:[
  {n:'Tau Ceti e (candidate)',per:163,radRe:1.6,rad:'— (not transiting)',mass:'4.3 M⊕ (minimum)',hz:'Yes — inner edge',method:'Radial velocity',yr:2012,status:'CANDIDATE — unconfirmed'},
  {n:'Tau Ceti f (candidate)',per:636,radRe:1.8,rad:'— (not transiting)',mass:'6.7 M⊕ (minimum)',hz:'Yes — outer region',method:'Radial velocity',yr:2012,status:'CANDIDATE — unconfirmed'}]}];
/* Large-scale structures — real catalogue distances; directions in the scene are
   SCHEMATIC and distances LOGARITHMIC (see Cosmic Web panel). Never to scale. */
var COSMIC=[
 {n:'Virgo Cluster',t:'Galaxy cluster',dist:'53.8 million ly',dMly:53.8,c:'#bfdbfe',s:70,f:'Some 1,300 galaxies bound by gravity — the heart of our local supercluster. The Local Group is falling toward it at ~200 km/s. It hosts the giant elliptical M87.'},
 {n:'Perseus Cluster',t:'Galaxy cluster',dist:'240 million ly',dMly:240,c:'#93c5fd',s:74,f:'One of the most massive objects in the universe — thousands of galaxies in hot X-ray gas. In 2003 astronomers translated its pressure waves into the deepest note ever detected: B♭, 57 octaves below middle C.'},
 {n:'Great Attractor',t:'Gravitational anomaly',dist:'~250 million ly',dMly:250,c:'#f0abfc',s:66,f:'A gravitational anomaly pulling the Milky Way and ~100,000 neighbouring galaxies toward it at 600 km/s. Hidden behind our own galaxy’s dust (the “Zone of Avoidance”), its nature — likely a supercluster concentration — is still being mapped.'},
 {n:'Coma Cluster',t:'Galaxy cluster',dist:'321 million ly',dMly:321,c:'#a5b4fc',s:78,f:'Over 1,000 galaxies — and the place dark matter was first inferred: in 1933 Fritz Zwicky found its galaxies moving far too fast for its visible mass, and named the missing mass “dunkle Materie”.'},
 {n:'CfA2 Great Wall',t:'Galaxy filament / wall',dist:'~600 million ly away',dMly:600,c:'#7dd3fc',s:88,f:'One of the first great walls found (1989) — a sheet of galaxies some 750 million light-years long and 200 million wide, discovered by Geller & Huchra at Harvard’s Center for Astrophysics.'},
 {n:'Shapley Supercluster',t:'Supercluster',dist:'~650 million ly',dMly:650,c:'#fda4af',s:92,f:'The largest concentration of galaxies in the nearby universe — dozens of clusters totalling ~10¹⁶ solar masses, a major contributor to our Local Group’s motion through space.'},
 {n:'Laniakea Supercluster',t:'Supercluster — our home',dist:'~520 million ly across',dMly:250,c:'#4ade80',s:96,f:'Our home supercluster, defined in 2014 (Tully et al.): ~100,000 galaxies flowing toward the Great Attractor like rivers in a watershed. “Laniakea” is Hawaiian for “immeasurable heaven”. The marker is placed at its rough centre of mass.'},
 {n:'Boötes Void',t:'Cosmic void',dist:'centre ~700 million ly',dMly:700,c:'#64748b',s:110,f:'One of the largest known voids — a near-empty bubble ~330 million light-years across containing only ~60 known galaxies where thousands would be expected. Nicknamed “the Great Nothing”.'}];
var DESTS=[
 {n:'The Moon',go:'Moon',f:'Earth’s companion — walk the geometry of phases and eclipses from the clock.'},
 {n:'Mars',go:'Mars',f:'Follow the planet Perseverance is exploring right now, with Phobos and Deimos overhead.'},
 {n:'Europa (Jupiter)',go:'Europa',f:'The ocean moon Europa Clipper is travelling to — arrival 2030.'},
 {n:'Titan (Saturn)',go:'Titan',f:'Methane lakes under an orange sky; Dragonfly arrives in the 2030s.'},
 {n:'Saturn’s rings',go:'Saturn',f:'280,000 km of ice, in places only 10 m thick.'},
 {n:'Asteroid belt',go:'Ceres',f:'Ceres, Vesta’s neighbourhood and millions of rocky leftovers between Mars and Jupiter.'},
 {n:'Halley’s Comet',go:'Halley',f:'The most famous comet — next perihelion 28 July 2061. Jump the clock to meet it.'},
 {n:'Voyager 1',go:'Voyager 1',f:'Ride along with the farthest human-made object, ~173 AU out and still talking.'},
 {n:'Interstellar space',go:'Voyager 1',f:'Zoom out to the heliosphere: the bubble wrapped around the real solar system, both Voyagers outside it, the Oort cloud beyond.'},
 {n:'TRAPPIST-1 system',go:'TRAPPIST-1 e',f:'Seven Earth-sized worlds around one small star, 39.5 light-years away.'},
 {n:'Andromeda Galaxy',go:'Andromeda Galaxy (M31)',f:'A trillion stars, 2.5 million light-years away — and coming closer.'}];

/* ================= SIMULATION CLOCK (single source of truth) ================= */
const assetParityEpoch=new URLSearchParams(location.search).get('startupqa')==='1'&&new URLSearchParams(location.search).get('assetparity')==='1'?Date.parse('2026-06-21T16:00:00Z'):null;
var simMs=assetParityEpoch??Date.now();           // simulation time, ms since Unix epoch
var loadSimMs=simMs;            // sim time at page load — for the elapsed-motion counter
/* Default speed is 1 day/sec (86,400×). At 1× real time a planet moves a fraction of a
   degree per minute, so Play and Pause looked identical — that was the "freeze".
   At 1 day/sec the Moon circles Earth in ~27 s and Mercury orbits in ~88 s: motion you can see. */
var speed=86400, paused=false, dirSign=1;
// Separate overview warp from mission/surface time. Never carry an accelerated
// observatory clock into the launch dynamics by default.
var clockProfile='overview',clockSpeeds={overview:86400,mission:1};
var J2000=Date.UTC(2000,0,1,12,0,0);
/* ===== Phase 5: settings & performance (persisted in this browser) ===== */
var SETTINGS={quality:'auto',pixelCap:2,stars:true,nebula:true,orbits:true,labels:true,fpsMeter:false,flight:1}; // flight: 0.6 quick · 1 standard · 1.6 leisurely
var perfState={fps:60,frames:0,acc:0};
const launchParams=new URLSearchParams(location.search);
var displayGovernor;
var reducedMotion=false; try{reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){}
var reducedMotionSaved=null;   // only set when the user explicitly toggles it — the OS preference stays in charge until then
var SETTINGS_KEY='universe.settings.v1';
try{var savedSettings=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'null');
 if(savedSettings&&typeof savedSettings==='object'){
  if(['auto','cinematic','balanced','performance'].indexOf(savedSettings.quality)>=0)SETTINGS.quality=savedSettings.quality;
  if([1,1.5,2].indexOf(savedSettings.pixelCap)>=0)SETTINGS.pixelCap=savedSettings.pixelCap;
  ['stars','nebula','orbits','labels','fpsMeter'].forEach(function(k){if(typeof savedSettings[k]==='boolean')SETTINGS[k]=savedSettings[k]});
  if([0,0.6,1,1.6].indexOf(savedSettings.flight)>=0)SETTINGS.flight=savedSettings.flight;
  if(typeof savedSettings.reducedMotion==='boolean'){reducedMotionSaved=savedSettings.reducedMotion;reducedMotion=reducedMotionSaved}
 }}catch(e){}
function saveSettings(){try{localStorage.setItem(SETTINGS_KEY,JSON.stringify({quality:SETTINGS.quality,pixelCap:SETTINGS.pixelCap,stars:SETTINGS.stars,nebula:SETTINGS.nebula,orbits:SETTINGS.orbits,labels:SETTINGS.labels,fpsMeter:SETTINGS.fpsMeter,flight:SETTINGS.flight,reducedMotion:reducedMotionSaved}))}catch(e){}}
function simDays(){return (simMs-J2000)/86400000}
function fmtAU(x){return x<10?x.toFixed(2):x<100?x.toFixed(1):compactNum(Math.round(x))}
function compactNum(n){var a=Math.abs(n);function trim(v){return (Math.round(v*10)/10).toString().replace(/\.0$/,'')}if(a>=999950000)return trim(n/1e9)+'B';if(a>=999950)return trim(n/1e6)+'M';if(a>=1e3)return trim(n/1e3)+'k';return trim(n)}
function fmtShortDate(ms){var d=new Date(ms);return String(d.getUTCFullYear()).slice(-2)+'/'+(d.getUTCMonth()+1)+'/'+d.getUTCDate()}
function fmtShortDateTime(ms){var d=new Date(ms);return fmtShortDate(ms)+' '+String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0')}
var loadIssues={};
function reportLoadIssue(label,fallback){if(loadIssues[label])return;loadIssues[label]=true;if(window.__loadIssues)window.__loadIssues[label]=true;var e=document.getElementById('loadIssue');if(e){e.dataset.scope=/TLE/i.test(label)?'orbit':'general';e.style.display='block';e.textContent='⚠ '+label+(fallback?' — '+fallback:'')+' ✕';e.onclick=function(){e.style.display='none'}}if(window.console&&console.warn)console.warn(label+' failed',fallback||'')}
if(!window.UniverseLoadIssue)window.UniverseLoadIssue=reportLoadIssue;
/* fix2 (2026-12-08): a load issue is a live condition, not a permanent
   verdict — clearLoadIssue retracts one when its data later loads (the
   terrain DEM retrying successfully on a later surface entry), so the
   banner stops claiming a fallback that is no longer in use. It clears
   both dedupe stores (this closure's and the inline banner script's
   window.__loadIssues) and hides the element only when it is showing
   this label, so another live issue stays visible. */
function clearLoadIssue(label){delete loadIssues[label];if(window.__loadIssues)delete window.__loadIssues[label];var e=document.getElementById('loadIssue');if(e&&(e.textContent||'').indexOf(label)>=0){e.style.display='none';e.textContent=''}}
window.UniverseClearLoadIssue=clearLoadIssue;

/* Kepler solver: position (display units) from elements at day d (days since J2000). */
var D2R=Math.PI/180;
function dispDist(aAU){return aAU*20}   // TRUE proportional distance scale: 1 AU = 20 units — no compression, no offset
/* ============ SIM LOCAL DISTANCE SCALE — LOCAL_K (option A, user-decided 2026-12-08) ============
   The SIMULATION keeps its own proportional rate: LOCAL_K scene units per
   real kilometre of orbit radius, the same rate for every system in the sim.
   A displayed orbit radius is exactly orbitKm × LOCAL_K wherever that clears
   the planet — the Moon's real 384,400 km puts it 11.5 units from Earth's
   centre, Phobos really does hug Mars 41× closer-in than the Moon hugs Earth,
   Iapetus really does roam ~2.9× farther from Saturn than Titan, and Webb
   really does sit ~3.9× farther from Earth than the Moon. The ONLY departure
   from the pure rate is a no-collision floor: where the proportional radius
   would fall inside the enlarged planet, the radius is lifted just clear —
   a floor, never an added offset. Sizes and models are enlarged; distances
   are never padded. The OBSERVATORY uses UScale.overviewRadius (compact)
   instead — see below. LOCAL_K and SI kilometres are the same geometry:
   a unit conversion only (display units = km × LOCAL_K). */
var LOCAL_K=3.0e-5;   // scene units per km of real orbit radius — one rate for every moon & orbiter in the sim
/* Observatory-only local spacing. Enlarged planet meshes cannot share the
   true AU scale with physical moon orbits. Keep compact parent-relative
   groups for viewing; navigation and physical flight use bodyPositionKm. */
var UScale=window.UniverseScale;
function localOrbitR(planetVr,orbitKm){return UScale.overviewRadius(orbitKm,planetVr+1.1)}
function orbitOffset(radius,angle,inclination){return new THREE.Vector3(...UScale.circularOffset(radius,angle,inclination))}
/* ============ ONE UNIVERSE — a single continuous scene scale ============
   Everything in this app lives in ONE scene around ONE Sun. Inside the
   planetary system, distances are TRUE and proportional above (1 AU = 20
   units: Neptune ≈601, heliopause ≈2,400, Voyager 1 ≈3,254). Beyond it, ONE logarithmic
   light-year scale continues the same scene outward — Oort cloud, nearby
   stars, exoplanet systems, Milky Way, deep sky, cosmic web, and finally
   the edge of the observable universe — so zooming out is a single
   continuous journey and no view ever contains a second, fake Sun. */
function uniLy(ly){return 3850+250*Math.log10(Math.max(ly,0.5))}   // scene radius for a distance in light-years (log) — anchored beyond Voyager 1's true-scale position (~3,254 units), because light-years cannot be drawn linearly in any scene
function oortR(au){return 3350+130*Math.log10(Math.max(au,170)/170)}   // Oort-cloud shell radii (AU, log) — begins beyond Voyager 1 (~3,254) and stays inside Proxima's ~4,007
function parseLy(s){var m=String(s).replace(/≈|,/g,'').match(/([\d.]+)\s*(million|billion)?/);if(!m)return 1000;var v=parseFloat(m[1]);if(m[2]==='million')v*=1e6;else if(m[2]==='billion')v*=1e9;return v}
function focusDist(ud){var t=(ud&&ud.type)||'',n=(ud&&ud.name)||'';
 if(n.indexOf('Termination shock')===0)return 2300;   // shells are centred on the Sun: the camera must sit OUTSIDE the shell it frames (TS radius 1,880 · heliopause 2,400 · edge 6,517 on the true scale)
 if(n.indexOf('Heliopause')===0)return 2950;
 if(n.indexOf('Edge of the observable')===0)return 7600;
 if(n==='Oort cloud')return 130;
 if(t.indexOf('Asteroid')===0)return 3;if(t==='Spacecraft')return 7; if(t.indexOf('Moon')===0)return 5;
 if(t.indexOf('Deep space')===0)return 210; if(t.indexOf('Large-scale')===0)return 180;
 if(t.indexOf('Nearby star')===0)return 18; if(t.indexOf('Beyond the observable')===0)return 220;
 if(t.indexOf('Exoplanet')===0||t.indexOf('Star ·')===0)return 16;
 if(t.indexOf('Interstellar')===0)return 42;
 return 14}
/* ===== REAL EPHEMERIS — Astronomy Engine 2.1.19 (MIT, vendored at
   lib/astronomy.browser.min.js) =====
   HelioVector returns a body's heliocentric vector in J2000 equatorial
   coordinates (EQJ, AU) from the VSOP87 theory (~1 arcminute). Convert
   EQJ -> ecliptic (rotate about the x-axis by the mean obliquity), then
   into this scene's axes exactly as keplerAU does: (x, z_ecl, -y_ecl).
   keplerPos / keplerAU try this first for the 8 planets and fall back to
   the JPL Keplerian elements below when the library is absent — dwarf
   planets, Halley and Parker keep the elements (Astronomy Engine has no
   VSOP87 series for them). */
var ASTRO_BODY={mercury:'Mercury',venus:'Venus',earth:'Earth',mars:'Mars',jupiter:'Jupiter',saturn:'Saturn',uranus:'Uranus',neptune:'Neptune'};
var EPS_A=23.439281*Math.PI/180, CEPS=Math.cos(EPS_A), SEPS=Math.sin(EPS_A);
function astroDate(d){return new Date(J2000+d*86400000)}
function astroAU(bodyName,date){
 if(typeof Astronomy==='undefined')return null;
 try{var v=Astronomy.HelioVector(bodyName,date);if(!v)return null;
  var ye=v.y*CEPS+v.z*SEPS, ze=-v.y*SEPS+v.z*CEPS;
  return new THREE.Vector3(v.x,ze,-ye);}catch(e){return null}
}
function keplerPos(el,d){
 if(el&&ASTRO_BODY[el.id]){var av=astroAU(ASTRO_BODY[el.id],astroDate(d));if(av)return av.multiplyScalar(20)}
 var n=360/el.period;                                        // mean motion deg/day
 var M=((el.L-el.lp)+n*d)%360; if(M<0)M+=360; M*=D2R;
 var e=el.e, E=M; for(var i=0;i<6;i++){E=E-(E-e*Math.sin(E)-M)/(1-e*Math.cos(E))}
 var xp=el.a*(Math.cos(E)-e), yp=el.a*Math.sqrt(1-e*e)*Math.sin(E);
 var w=(el.lp-el.om)*D2R, om=el.om*D2R, I=el.I*D2R;
 var cw=Math.cos(w),sw=Math.sin(w),co=Math.cos(om),so=Math.sin(om),ci=Math.cos(I),si=Math.sin(I);
 var x=(cw*co-sw*so*ci)*xp+(-sw*co-cw*so*ci)*yp;
 var y=(cw*so+sw*co*ci)*xp+(-sw*so+cw*co*ci)*yp;
 var z=(sw*si)*xp+(cw*si)*yp;
 var s=dispDist(el.a)/el.a;
 return new THREE.Vector3(x*s, z*s*0.999, -y*s);            // ecliptic -> scene (y-up)
}
/* Real heliocentric position in AU — NO display compression. This is what the
   telemetry panel reports, so distances on screen readouts are true values. */
var AU_KM=UScale.AU_KM;
function keplerAU(el,d){
 var sp=el&&window.UniverseEphemeris?.get('spice-'+el.id,J2000+d*86400000);if(sp)return new THREE.Vector3(...sp).multiplyScalar(1/AU_KM);
 if(el&&ASTRO_BODY[el.id]){var av=astroAU(ASTRO_BODY[el.id],astroDate(d));if(av)return av}
 var n=360/el.period;
 var M=((el.L-el.lp)+n*d)%360; if(M<0)M+=360; M*=D2R;
 var e=el.e, E=M; for(var i=0;i<6;i++){E=E-(E-e*Math.sin(E)-M)/(1-e*Math.cos(E))}
 var xp=el.a*(Math.cos(E)-e), yp=el.a*Math.sqrt(1-e*e)*Math.sin(E);
 var w=(el.lp-el.om)*D2R, om=el.om*D2R, I=el.I*D2R;
 var cw=Math.cos(w),sw=Math.sin(w),co=Math.cos(om),so=Math.sin(om),ci=Math.cos(I),si=Math.sin(I);
 var x=(cw*co-sw*so*ci)*xp+(-sw*co-cw*so*ci)*yp;
 var y=(cw*so+sw*co*ci)*xp+(-sw*so+cw*co*ci)*yp;
 var z=(sw*si)*xp+(cw*si)*yp;
 return new THREE.Vector3(x,z,-y);
}
function fmtKm(km){if(km>=1e9)return compactNum(km/1e9)+'B km';if(km>=1e6)return compactNum(km/1e6)+'M km';if(km<1)return Math.round(km*1000)+' m';if(km<10)return km.toFixed(1)+' km';return compactNum(Math.round(km))+' km'}
function fmtLight(km){var s=km/299792.458;if(s<120)return s.toFixed(1)+' ls';if(s<7200)return (s/60).toFixed(1)+' lm';if(s<172800)return (s/3600).toFixed(1)+' lh';return (s/86400).toFixed(2)+' ld'}
var orbitLines=[];
function orbitPoints(el,parent){
 var pts=[],save={a:el.a,e:el.e,I:el.I,L:el.L,lp:el.lp,om:el.om,period:el.period,id:el.id};
 for(var k=0;k<=180;k++){var dd=k/180*el.period;var p=keplerPos(save,dd-el.period*((el.L-el.lp)/360));pts.push(p)}
 var l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x334155,transparent:true,opacity:0.5}));
 (parent||scene).add(l); orbitLines.push(l); return l;
}

/* ================= SCENE ================= */
var container=document.getElementById('scene'), labelsEl=document.getElementById('labels');
var scene=new THREE.Scene(); scene.background=new THREE.Color(0x02030a); scene.fog=new THREE.FogExp2(0x02030a,0.00004);
function fitFov(){var a=innerWidth/innerHeight;return a<0.7?80:a<1.2?66:55}
function framePos(){var a=innerWidth/innerHeight;return a<0.7?[0,720,1980]:a<1.2?[0,560,1640]:[0,470,1420]}
var camera=new THREE.PerspectiveCamera(fitFov(),innerWidth/innerHeight,0.05,24000);
var _fp=framePos(); camera.position.set(_fp[0],_fp[1],_fp[2]);
var renderer=window.UniverseGPU?UniverseGPU.renderer:new THREE.WebGLRenderer({antialias:true /* corrective: MSAA restored, perf30-off made edges cartoon at 0.5 ratio */,alpha:false,stencil:false,powerPreference:'high-performance',logarithmicDepthBuffer:new URLSearchParams(location.search).get('realearth')==='1'}); displayGovernor=window.UniverseRuntime?.configure(renderer,SETTINGS.quality); renderer.setPixelRatio(Math.min(devicePixelRatio,effectivePixelCap())); renderer.setSize(innerWidth,innerHeight); renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.06; container.appendChild(renderer.domElement);window.LunxAssets?.setRenderer(renderer);
/* Context-restore sequencing (owner log 2026-12-14): after a WebGL context restore, managed detail re-reveals under the scene-LOD budgets instead of re-uploading wholesale in one frame. */
try{renderer.domElement.addEventListener('webglcontextrestored',function(){
 /* Staged context-restore re-upload (deferred-crash item
  * 14): Three re-uploads the visible scene wholesale on the
  * next draw — that part is the renderer's. Everything else
  * stages: managed detail re-reveals under scene-LOD budgets
  * (model.contextRestored), destination bodies re-activate
  * staged, texture uploads drop to quarter byte budget with
  * oversize held, planet/idle/hires decodes hold
  * (promotionAllowed), and effect programs re-queue into
  * the one-per-pump warmup instead of recompiling in the
  * restore frame. Recorder proves the staging fired. */
 try{
  window.__contextRestoreUntil=Date.now()+4000;
  var L=(typeof lcSurf==='function')?lcSurf():null;
  var rehidden=(L&&L.model&&L.model.contextRestored)?L.model.contextRestored():0;
  if(typeof destinationActivation!=='undefined')destinationActivation={id:null,frames:0};
  if(typeof destinationPrebuilt!=='undefined')destinationPrebuilt.clear();
  var requeued=0;
  if(L&&L.effectWarmup&&L.effectWarmup.enqueue&&L.effectWarmupObjects)
   requeued=L.effectWarmup.enqueue(L.effectWarmupObjects,{force:true});
  try{window.UniverseFlightRecorder?.event('context-restore-staged',{rehidden:rehidden,warmupRequeued:requeued,windowMs:4000},true);}catch(e){}
 }catch(e){}
});}catch(e){}
var controls=new THREE.OrbitControls(camera,renderer.domElement); controls.enableDamping=true; controls.dampingFactor=0.06; controls.minDistance=2.5; controls.maxDistance=12000;
scene.add(new THREE.AmbientLight(0x334155,.55));
var sunLight=new THREE.PointLight(0xfff2cc,3.2,0,0); scene.add(sunLight);   // decay 0: in a true-scale system a decaying point light would white-out Mercury and black-out Neptune (real sunlight falls ~6,000× across that span) — every world gets the same sun, and the distances themselves stay honest
var fill=new THREE.DirectionalLight(0x93c5fd,0.35); fill.position.set(-40,30,-50); scene.add(fill);

function canvasTex(w,h,draw){var c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);var t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
function noiseOn(ctx,w,h,colors,n,s,a){for(var i=0;i<n;i++){ctx.globalAlpha=a*(0.4+Math.random()*0.6);ctx.fillStyle=colors[i%colors.length];var x=Math.random()*w,y=Math.random()*h,r=s*(0.3+Math.random());ctx.beginPath();ctx.ellipse(x,y,r,r*(0.4+Math.random()*0.6),Math.random()*3,0,7);ctx.fill()}ctx.globalAlpha=1}
function craterField(x,w,h,n,rMax,a){for(var i=0;i<n;i++){var cx=Math.random()*w,cy=h*0.06+Math.random()*h*0.88,r=1.5+Math.random()*rMax;x.globalAlpha=a*(0.5+Math.random()*0.5);x.strokeStyle='rgba(20,16,12,0.55)';x.lineWidth=Math.max(1,r*0.22);x.beginPath();x.arc(cx,cy,r,0,7);x.stroke();x.globalAlpha=a*0.5;x.fillStyle='rgba(255,255,255,0.20)';x.beginPath();x.arc(cx-r*0.25,cy-r*0.25,r*0.8,0,7);x.fill()}x.globalAlpha=1}
function blob(x,cx,cy,r,col,a){x.globalAlpha=a;x.fillStyle=col;for(var i=0;i<7;i++){x.beginPath();x.ellipse(cx+(Math.random()-0.5)*r,cy+(Math.random()-0.5)*r*0.5,r*(0.4+Math.random()*0.5),r*(0.25+Math.random()*0.35),Math.random()*3,0,7);x.fill()}x.globalAlpha=1}
/* No procedural painters (2026-12-10): the procedural texture painters
   and the moon painter are DELETED. Every globe texture is a real measured
   image (loadTex below); a body with no measured imagery renders in its
   uniform catalogue colour, never a painted substitute. The canvas helpers
   above (noiseOn, blob, craterField) stay — they are still used by the 2D
   disc icons (discTex), not by terrain. */
function softDot(){return canvasTex(64,64,function(x){var g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.35,'rgba(255,255,255,.8)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)})}
var dotTex=softDot();
function galaxyTex(color){return canvasTex(256,256,function(x){x.translate(128,128);for(var a=0;a<3;a++){for(var i=0;i<220;i++){var t=i/220*Math.PI*4+a*2.1,r=8+t*16;x.save();x.rotate(t+a);x.globalAlpha=0.5*(1-i/260);x.fillStyle=color;x.beginPath();x.ellipse(r,0,7,3,0,0,7);x.fill();x.restore()}}})}
/* REAL TEXTURES — the 2K set surveyed 2026-12-06: Solar System Scope
   (CC BY 4.0, credit in every planet panel) for the Sun & planets, and the
   real NASA LRO LROC colour map (public domain, SVS CGI Moon Kit) for the
   Moon in place of the set's Moon. The procedural painters that used to sit
   above were deleted 2026-12-10: loadTex() has no painted fallback — on
   failure it leaves the globe in its uniform catalogue colour.
   FIX3 catalogue audit (2026-12-09): ONE real texture per body, used
   everywhere. The dwarf planets and the moons below now have real maps
   too (see assets/tex/README-real-textures.md for the source of each):
   Pluto = New Horizons global mosaic; Ceres = Dawn HAMO map; Titan =
   Cassini ISS mosaic PIA22770; Charon = New Horizons LORRI+MVIC mosaic
   (PDS); Phobos/Deimos = Stooke/Askaniy spacecraft maps; Miranda/Ariel/
   Umbriel/Titania/Oberon = JPL/USGS Voyager 2 maps; Proteus = Stooke
   Voyager cylindrical map; the 11 hires moons (Io, Europa, Ganymede,
   Callisto, Mimas, Enceladus, Tethys, Dione, Rhea, Iapetus, Triton) use
   1024x512 downscales of their real hires mosaics as the far tier, with
   the hires file streaming in on approach exactly as before. Bodies
   with NO resolved surface data anywhere (Haumea, Makemake, Eris,
   Amalthea, Nereid) have NO entry here: buildBody/moon build render
   them in uniform catalogue colour instead of a painted stand-in. */
var BASE='assets/tex/';
var TEX={sun:BASE+'sun_2k.jpg',mercury:BASE+'mercury_2k.jpg',venus:BASE+'venus_atmosphere_2k.jpg',earth:BASE+'earth_daymap_2k.jpg',mars:BASE+'mars_2k.jpg',jupiter:BASE+'jupiter_2k.jpg',saturn:BASE+'saturn_2k.jpg',uranus:BASE+'uranus_2k.jpg',neptune:BASE+'neptune_2k.jpg',moon:BASE+'moon_lroc_2k.jpg',
ceres:BASE+'ceres_2k.jpg',pluto:BASE+'pluto_2k.jpg',
titan:BASE+'titan_2k.jpg',charon:BASE+'charon_2k.jpg',phobos:BASE+'phobos_2k.png',deimos:BASE+'deimos_2k.png',
miranda:BASE+'miranda_2k.jpg',ariel:BASE+'ariel_2k.jpg',umbriel:BASE+'umbriel_2k.jpg',titania:BASE+'titania_2k.jpg',oberon:BASE+'oberon_2k.jpg',proteus:BASE+'proteus_2k.jpg',
io:BASE+'io_2k.jpg',europa:BASE+'europa_2k.jpg',ganymede:BASE+'ganymede_2k.jpg',callisto:BASE+'callisto_2k.jpg',mimas:BASE+'mimas_2k.jpg',enceladus:BASE+'enceladus_2k.jpg',tethys:BASE+'tethys_2k.jpg',dione:BASE+'dione_2k.jpg',rhea:BASE+'rhea_2k.jpg',iapetus:BASE+'iapetus_2k.jpg',triton:BASE+'triton_2k.jpg'};
var TEX_CLOUDS=BASE+'earth_clouds_2k.jpg', TEX_NIGHT=BASE+'earth_nightmap_2k.jpg', TEX_RING=BASE+'saturn_ring_alpha_2k.png';
var loader=new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
/* C2 (2026-12-08): gate the eager hires fetch in loadTex on the LOD band —
   high-res maps load only when the camera is close enough (band >= 2, per
   UniverseLOD.bandFor). Far bodies keep their real 2K map; the LOD loop
   (universe-integration.js) streams hires in on approach and releases it on
   retreat. Fail-open: if the LOD module/source is unavailable, or the body
   is not in the LOD source, the hires fetch proceeds as before, so a
   texture can never go missing because of this gate. */
function loadTexHiAllowed(key){
 try{
  /* During the Falcon launch the observatory globes are not rendered
     (Earth sky borrows Sun+Moon at true angular size; the continuous
     Earth atlas is the flight Earth). A hires globe decode then —
     8192px Earth/Moon is ~171 MiB mipmapped on desktop — is pure
     residency competing with flight. Retry loops re-check after exit;
     destination/orbit approach (not launch) still streams hires. */
  if(window.UniverseLaunchHold)return false;
  if(window.UniverseRuntime&&!UniverseRuntime.promotionAllowed())return false;
  var L=window.UniverseLOD,S=window.UniverseLODSource;
  if(!L||typeof L.bandFor!=='function'||!S||typeof S.bodies!=='function'||typeof S.cameraPosition!=='function')return true;
  var bs=S.bodies(),b=null;
  for(var i=0;i<bs.length;i++){if(bs[i].id===key){b=bs[i];break;}}
  if(!b||!(b.radius>0)||typeof b.position!=='function')return true;
  var p=b.position(),c=S.cameraPosition();
  var d=Math.sqrt((p.x-c.x)*(p.x-c.x)+(p.y-c.y)*(p.y-c.y)+(p.z-c.z)*(p.z-c.z));
  return L.bandFor(d,b.radius)>=2;
 }catch(e){return true;}
}
/* Texture assignment is the GPU upload trigger. Decode completion can
   bunch up while the camera moves (two desktop hires maps are ~342 MiB
   with mipmaps), so assignments are released under a per-frame byte
   budget in animate(): at least one texture per frame, then no more
   once the budget is spent. Same real textures, spread over frames. */
var pendingTextureUploads=[];
function pumpTextureUploads(){
 if(!pendingTextureUploads.length)return;
 var restoring=window.__contextRestoreUntil&&Date.now()<window.__contextRestoreUntil;
 var budget=(window.UniverseRuntime?.mobile?16:32)*1048576/(restoring?4:1),spent=0;
 /* Separation window guard (2026-12-12 tab kill): one texture bigger
    than the whole frame budget — the 8192x4096 Earth atlas is
    ~128 MiB before mipmaps — cannot be split, so the at-least-one
    rule would upload it whole in a single frame. Never start such
    an upload during sep-coast/ses-coast, the seconds around stage
    separation and MVac ignition when the GPU is already saturated;
    it waits in queue and lands after the window. Same real texture,
    seconds later. Smaller jobs behind it wait too — bounded by the
    ~10 s window, and the phase clears on abort/completion. */
 var sepWindow=window.UniverseLaunchPhase==='sep-coast'||window.UniverseLaunchPhase==='ses-coast';
 while(pendingTextureUploads.length){
  var job=pendingTextureUploads[0],bytes=(job.texture.image?.width||0)*(job.texture.image?.height||0)*4;
  if(spent>0&&spent+bytes>budget)break;
  if((sepWindow||restoring||window.__anticipateLevel==='critical')&&bytes>budget)break; /* anticipate-4 + item 14: oversize upload waits for calm/restore, not only sep window */
  pendingTextureUploads.shift();spent+=bytes;job.onLoad(job.texture);
 }
}
window.UniverseQueueTextureUpload=function(texture,onLoad){pendingTextureUploads.push({texture:texture,onLoad:onLoad});};
function queuePlanetTexture(url,onLoad,onError,priority){
 const run=()=>new Promise((resolve,reject)=>loader.load(url,resolve,undefined,reject));
 const task=window.UniverseRuntime?UniverseRuntime.queueTexture(run,priority):run();
 task.then(function(texture){pendingTextureUploads.push({texture:texture,onLoad:onLoad});},
  onError||(()=>reportLoadIssue('Hi-res texture','standard texture in use')));
}
/* iOS startup-memory guard: large observatory-only imagery uses the same
   real image at a phone-sized tier and, via queuePlanetTexture above, is
   neither fetched nor decoded until the entry choice (and, in Simulation,
   until the launch asset gate clears). The spacecraft is untouched. */
function capStartupTexture(t,maxWidth){
 const img=t&&t.image;
 if(!window.UniverseRuntime?.mobile||!img||!(img.width>maxWidth))return t;
 const c=document.createElement('canvas');c.width=maxWidth;c.height=Math.max(1,Math.round(img.height*maxWidth/img.width));
 c.getContext('2d').drawImage(img,0,0,c.width,c.height);
 if(typeof ImageBitmap!=='undefined'&&img instanceof ImageBitmap)img.close();
 t.image=c;t.needsUpdate=true;return t;
}
/* Governor anisotropy for non-spacecraft maps, sampled at load time
   only — chasing ladder steps would re-upload textures. effects() is
   null under ?launchqa, so the fallback is each site's previous
   constant and exact-QA is unchanged. Globes previously sampled at
   the default 1; they now get the governor value. */
function governorAnisotropy(fallback){return Math.min(window.UniverseRuntime?.effects()?.anisotropy??fallback,renderer.capabilities?.getMaxAnisotropy?.()||8);}
/* Batch 7 (plan 3.3): base textures no longer all fetch at boot.
   Sun/Earth/Moon load upfront exactly as before; the other seven
   planets queue first through UniverseRuntime's texture queue (held
   by the same entry-picker / launch-gate rule as hires promotion);
   the 23 dwarf-planet and moon base maps (6.83 MiB of the 10.13 MiB
   TEX set) are deferred until approached (LOD band, see the poller
   below), explicitly triggered, or filled in one at a time from idle
   after the entry choice. Until a body's real map lands it renders
   in its uniform catalogue colour — the same neutral surface bodies
   with no measured imagery use, never a procedural substitute — and
   the colour resets to white when the map applies. Failures retry a
   bounded number of times in the scheduler, then report the same
   load issue and neutral grey as the old direct loader. */
var BASE_TEX_UPFRONT=['sun','earth','moon'];
var BASE_TEX_PLANETS=['mercury','venus','mars','jupiter','saturn','uranus','neptune'];
function baseTexTier(key){return BASE_TEX_UPFRONT.includes(key)?'upfront':BASE_TEX_PLANETS.includes(key)?'planet':'deferred';}
function baseTexParent(key){var mn=MOONS.find(function(m){return m.n.toLowerCase()===key});return mn?mn.p:null;}
function baseTexNeutral(key){
 var el=PLANETS.concat(DWARFS).find(function(b){return b.id===key});
 if(el)return el.color||0x9ca3af;
 var mn=MOONS.find(function(m){return m.n.toLowerCase()===key});
 return mn?mn.c:0x9ca3af;
}
var baseTexMats={};
/* Quality guard: hires promotion after a base load used to be a
   one-shot band check. A map restored from idle while far (pad
   eviction -> return to Observation) therefore never promoted on a
   later approach for bodies the LOD loop cannot upgrade — the 11
   hires moons (1440px, below the LOD loop's 2048px upgrade floor)
   stranded at their 1024px base tier. Recheck the band every 2s
   (bounded 30 min, one timer per body, stops on eviction) and
   promote only when the tier is actually wider than the live map,
   so planets the LOD loop already upgraded are untouched. Same
   real map, approach timing only. */
var hiRecheckPending={};
function promoteHiTex(key,mat){
 fetch('assets/tex/hires/manifest.json').then(function(r){if(!r.ok)throw Error();return r.json()}).then(function(m){if(!m[key])return;var tier=window.UniverseRuntime?UniverseRuntime.selectTextureTier(m[key],{renderer:renderer}):m[key];if(!tier||tier.exceedsHardware)return;if(mat.map&&mat.map.image&&mat.map.image.width>=tier.width)return;queuePlanetTexture('assets/tex/hires/'+tier.file,function(hi){hi.colorSpace=THREE.SRGBColorSpace;hi.anisotropy=governorAnisotropy(1);var old=mat.map;if(old&&old.image&&old.image.width>=hi.image.width){hi.dispose();return;}mat.map=hi;mat.color.set(0xffffff);mat.needsUpdate=true;if(old&&old!==hi)old.dispose()})}).catch(function(){reportLoadIssue('Hi-res texture','standard texture in use')});
}
function scheduleHiRecheck(key,mat){
 if(hiRecheckPending[key])return;hiRecheckPending[key]=true;
 var tries=0;
 (function attempt(){
  if(!mat.map){hiRecheckPending[key]=false;return;} /* evicted: restore re-arms */
  if(loadTexHiAllowed(key)){hiRecheckPending[key]=false;promoteHiTex(key,mat);return;}
  if(++tries<900)setTimeout(attempt,2000);else hiRecheckPending[key]=false;
 })();
}
function loadBaseTex(key,mat){
 return new Promise(function(resolve,reject){
  loader.load(TEX[key],function(t){
   t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=governorAnisotropy(1);
   /* A hires map (LOD loop / moon hires loader) or the LOD low tier
      may have landed while this base load was queued: keep the real
      texture already on the globe, never downgrade it to the 2K map. */
   if(mat.map){t.dispose();mat.color.set(0xffffff);mat.needsUpdate=true;resolve();return;}
   /* Assignment is the GPU upload trigger: release it under the
      same per-frame byte budget as every other texture (this path
      used to assign directly, so several 2K base maps decoding
      together uploaded in one frame, picker included). */
   pendingTextureUploads.push({texture:t,onLoad:function(){
   if(mat.map&&mat.map!==t){t.dispose();mat.color.set(0xffffff);mat.needsUpdate=true;resolve();return;}
   t.userData=Object.assign({},t.userData,{baseTexKey:key}); /* ownership tag: only a tagged base map may be disposed by a later hires replacement (never the LOD controller's st.low cache) */
   mat.map=t;mat.color.set(0xffffff);mat.needsUpdate=true;resolve();
   if(loadTexHiAllowed(key))promoteHiTex(key,mat);else scheduleHiRecheck(key,mat);
   }});
  },undefined,reject);
 });
}
function baseTexFinalFailure(key){
 var mat=baseTexMats[key];
 if(mat&&mat.map)return; /* a real hires map arrived meanwhile */
 reportLoadIssue('Texture','measured imagery unavailable for '+key+'; neutral reference surface');
 if(mat){mat.map=null;mat.color.set(0x858585);mat.needsUpdate=true;}
}
var baseTexScheduler=(window.UniverseRuntime&&UniverseRuntime.createBaseTextureScheduler)?UniverseRuntime.createBaseTextureScheduler({
 load:function(key){return loadBaseTex(key,baseTexMats[key]);},
 queue:function(start,priority){return UniverseRuntime.queueTexture(start,priority);},
 onFinalFailure:baseTexFinalFailure
}):null;
function loadTex(key,mat){
 baseTexMats[key]=mat;
 var tier=baseTexTier(key);
 if(tier!=='upfront')mat.color.set(baseTexNeutral(key));
 if(baseTexScheduler){baseTexScheduler.register(key,{tier:tier,parent:baseTexParent(key)});return;}
 /* Fail-open: without the runtime scheduler every base map loads
    directly, exactly as before Batch 7 — a texture never goes
    missing because the deferral machinery is unavailable. */
 loadBaseTex(key,mat).catch(function(){baseTexFinalFailure(key);});
}
/* Approach/idle poller for deferred base maps. Bands reuse the LOD
   source and UniverseLOD.bandFor (the loadTexHiAllowed machinery),
   including the surface distance override, so standing on or flying
   to a body triggers its base map before arrival. Idle fill-in runs
   only after the entry choice and only while nothing is waiting in
   the texture queue. The interval stops once every registered body
   is loaded or finally failed. */
function baseTexTick(){
 if(!baseTexScheduler)return;
 var bands={};
 try{
  var L=window.UniverseLOD,S=window.UniverseLODSource;
  if(L&&typeof L.bandFor==='function'&&S&&typeof S.bodies==='function'&&typeof S.cameraPosition==='function'){
   var c=S.cameraPosition();
   S.bodies().forEach(function(b){
    if(!b||!(b.radius>0)||typeof b.position!=='function')return;
    var d=null;
    if(typeof S.distanceOverride==='function'){try{d=S.distanceOverride(b);}catch(e){d=null;}}
    if(d==null){var p=b.position();d=Math.sqrt((p.x-c.x)*(p.x-c.x)+(p.y-c.y)*(p.y-c.y)+(p.z-c.z)*(p.z-c.z));}
    bands[b.id]=L.bandFor(d,b.radius);
   });
  }
 }catch(e){bands={};}
 var entered=!!(window.UniverseEntry&&UniverseEntry.chosen)||!document.getElementById('entryPicker');
 /* Memory residency: idle fill is Observation-only. At the pad, on
    a surface, in transit or in flight the deferred/planet base maps
    are observatory-only imagery the current view cannot see (Earth
    sky borrows Sun+Moon, both upfront); filling them there decoded
    ~198 MiB of mipmapped textures competing with the launch.
    Approach triggers still load a body actually being approached. */
 var hold=(typeof launchActive!=='undefined'&&launchActive)||(typeof surfaceActive!=='undefined'&&surfaceActive)||(typeof simOrbit!=='undefined'&&!!simOrbit)||(typeof travelAnim!=='undefined'&&!!travelAnim)||(typeof physicalTransfer!=='undefined'&&!!physicalTransfer)||(typeof flight!=='undefined'&&!!flight.active)||!!window.UniverseTransit?.active();
 window.UniverseTextureHold=!!hold;
 var waiting=0;
 try{waiting=UniverseRuntime.report().texturePromotions.queued||0;}catch(e){}
 baseTexScheduler.tick({entered:entered,bands:bands,queueWaiting:waiting,idleAllowed:entered&&!hold});
 if(entered&&!hold&&observatoryHiresPending.length)restoreObservatoryHires();
 var r=baseTexScheduler.report();
 if(r.waiting+(r.evicted||0)+r.queued+r.loading+r.retry===0&&baseTexTimer){clearInterval(baseTexTimer);baseTexTimer=null;}
}
var baseTexTimer=baseTexScheduler?setInterval(baseTexTick,500):null;
/* Evict observatory-only base maps on entering the Earth launch
   simulation: every planet/deferred body except the Sun/Earth/Moon
   sky set. GPU texture disposed, material back to its uniform
   catalogue colour; the scheduler restores the same real map one at
   a time from idle on return to Observation, or immediately on
   approach. A hires map on the material (LOD-owned) is left alone. */
var observatoryHiresPending=[];
function evictObservatoryBaseTextures(){
 if(!baseTexScheduler)return 0;
 var n=0;
 Object.keys(baseTexMats).forEach(function(key){
  if(BASE_TEX_UPFRONT.includes(key))return;
  var mat=baseTexMats[key];
  if(!mat||!mat.map)return;
  if(mat.map.image&&mat.map.image.width>2048){
   /* LOD-owned hires globe (deferred-crash item 15): release
    * the GPU copy through the budgeted dispose queue and
    * CLEAR the material map, retaining the exact texture
    * identity in observatoryHiresPending. Leaving it assigned
    * made Three re-upload every hires globe wholesale in the
    * first observatory frame on exit; restore now reassigns
    * through the per-frame texture byte budget. Same real
    * map, staged return. */
   var hiresTex=mat.map;
   if(!observatoryHiresPending.some(function(e){return e.tex===hiresTex;}))
    observatoryHiresPending.push({key:key,mat:mat,tex:hiresTex});
   mat.map=null;mat.color.set(baseTexNeutral(key));mat.needsUpdate=true;
   queueDispose(hiresTex);n++;return;
  }
  if(!baseTexScheduler.evict(key))return;
  var old=mat.map;mat.map=null;mat.color.set(baseTexNeutral(key));mat.needsUpdate=true;queueDispose(old);n++;
 });
 if(n&&!baseTexTimer)baseTexTimer=setInterval(baseTexTick,500);
 if(n)try{window.UniverseFlightRecorder?.event('observatory-eviction',{evicted:n,hiresPending:observatoryHiresPending.length},true);}catch(e){}
 return n;
}
/* Exit-to-observatory hires restore within the byte budget
 * (item 15): every pending hires map reassigns through
 * pendingTextureUploads, whose pump releases at most the
 * per-frame byte budget and holds oversize maps at critical. */
function restoreObservatoryHires(){
 if(!observatoryHiresPending.length)return 0;
 var pending=observatoryHiresPending;observatoryHiresPending=[];
 pending.forEach(function(e){
  pendingTextureUploads.push({texture:e.tex,onLoad:function(){
   if(e.mat.map&&e.mat.map!==e.tex)return; /* a newer real map landed meanwhile */
   e.mat.map=e.tex;e.mat.color.set(0xffffff);e.mat.needsUpdate=true;
  }});
 });
 try{window.UniverseFlightRecorder?.event('observatory-hires-restore',{queued:pending.length,budgeted:true},true);}catch(e){}
 return pending.length;
}
window.UniverseBaseTextures={
 state:function(key){return baseTexScheduler?baseTexScheduler.state(key):null;},
 report:function(){return baseTexScheduler?baseTexScheduler.report():null;},
 trigger:function(key){return baseTexScheduler?baseTexScheduler.trigger(key):false;},
 evictObservatory:evictObservatoryBaseTextures,restoreHires:restoreObservatoryHires,hiresPending:function(){return observatoryHiresPending.length;},
 tick:baseTexTick
};

/* starfield + Milky Way band + nebula glows */
/* No procedural starfield (2026-12-10): the random-points starfield and
   the random Milky Way band that used to sit here are DELETED. The sky is
   the real HYG catalogue (below) and the real NASA Milky Way imagery —
   if the catalogue cannot load, the sky is dark and the load issue is
   reported, never a random substitute. */
/* ===== REAL STARFIELD — HYG Database v4.1 (CC BY-SA 4.0) =====
   8,920 naked-eye stars (mag <= 6.5) at their TRUE J2000 RA/Dec on the
   celestial sphere, sized by apparent magnitude and coloured by their
   real B-V index. There is no fallback: if the catalogue cannot load,
   the sky stays dark and the load issue is reported. */
var realStars=null,simulationSky=null,skyCatalogue=null,skyMap=null;
var skyInstances=new Set();
function bvColor(bv,out){
 var stops=[[-0.4,0x9db4ff],[0.0,0xcfe0ff],[0.35,0xffffff],[0.65,0xfff0c8],[1.0,0xffd9a0],[1.5,0xffb27a],[2.0,0xff8a66]];
 if(bv==null)bv=0.4;
 for(var i=1;i<stops.length;i++){if(bv<=stops[i][0]){var f=(bv-stops[i-1][0])/(stops[i][0]-stops[i-1][0]);out.set(stops[i-1][1]).lerp(new THREE.Color(stops[i][1]),Math.max(0,Math.min(1,f)));return out}}
 out.set(stops[stops.length-1][1]);return out;
}
// J2000 standard equatorial Cartesian axes. Never use the previous
// reflected x,declination,y convention with the topocentric quaternion.
function catalogueDirection(ra,dec){ra*=Math.PI/180;dec*=Math.PI/180;return [Math.cos(dec)*Math.cos(ra),Math.cos(dec)*Math.sin(ra),Math.sin(dec)];}
function magnitudeFlux(m){return Math.pow(10,-.4*m);}
function starBucket(m){return m<0?0:m<1.5?1:m<3?2:m<4.5?3:4;}
var skyBins=null;
function makeCatalogueBins(arr){
 var bins=Array.from({length:5},()=>({p:[],c:[],n:0})),c=new THREE.Color();
 for(const row of arr){
  if(!row||!row.slice(0,3).every(Number.isFinite))continue;
  const [ra,dec,mag,bv]=row,bin=bins[starBucket(mag)],d=catalogueDirection(ra,dec);
  bin.p.push(...d.map(v=>v*11000));bvColor(bv,c);
  // Flux is logarithmic; a display shoulder compresses its huge dynamic
  // range. Pixel footprint is a PSF, not the star's physical angular disc.
  const b=Math.min(2.4,Math.max(.10,Math.pow(magnitudeFlux(mag),.28)*1.65)); // display-referred, compressed human dark-adapted flux
  bin.c.push(c.r*b,c.g*b,c.b*b);bin.n++;
 }
 return bins.map(b=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));return {g,n:b.n};});
}
function fillSimulationSky(root){
 if(skyBins&&!root.userData.catalogueReady){
  const sizes=[5.0,4.0,3.2,2.5,1.8]; // compact point spread, not geometric stellar diameters
  skyBins.forEach((bin,i)=>{const p=new THREE.Points(bin.g,new THREE.PointsMaterial({size:sizes[i],sizeAttenuation:false,map:dotTex,vertexColors:true,transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending,opacity:root.userData.opacity,toneMapped:false}));p.name='HYG magnitude bin '+i;p.renderOrder=-70;p.frustumCulled=false;p.layers.mask=root.layers.mask;root.add(p);freezeObsNode(p);});
  root.userData.catalogueReady=true;
 }
 if(skyMap&&!root.userData.mapReady){
  // NASA plate carree: RA=0 at center, increases left. SphereGeometry
  // has RA=0 at u=.5 after rotation; reverse u to match NASA's handedness.
  const g=new THREE.SphereGeometry(11200,64,32);g.rotateX(Math.PI/2);
  const p=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:skyMap,color:0xffffff,side:THREE.BackSide,transparent:true,opacity:root.userData.opacity*(root.userData.isSurfStars?.045:.38),depthWrite:false,fog:false,blending:THREE.AdditiveBlending,toneMapped:false}));
  p.name='NASA SVS 4851 Milky Way background';p.renderOrder=-80;p.frustumCulled=false;p.layers.mask=root.layers.mask;root.add(p);freezeObsNode(p);root.userData.mapReady=true;
 }
}
function makeSimulationSky(){
 const root=new THREE.Group();root.name='J2000 measured celestial sky';root.userData.opacity=1;skyInstances.add(root);fillSimulationSky(root);return root;
}
function setSkyOpacity(root,op){if(!root)return;root.userData.opacity=op;for(const p of root.children)if(p.material)p.material.opacity=op*(p.isMesh?(root.userData.isSurfStars?.045:.38):1);root.visible=op>0;}
function orientAppSky(root,eye){if(!root)return;root.position.copy(eye);root.rotation.set(23.4392911*Math.PI/180-Math.PI/2,0,0);}
fetch('assets/data/stars.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(data=>{
 if(!Array.isArray(data.stars)||!data.stars.length)throw Error('Empty HYG catalogue');
 skyCatalogue=data.stars;skyBins=makeCatalogueBins(skyCatalogue);
 simulationSky=makeSimulationSky();scene.add(simulationSky);realStars=simulationSky;
 skyInstances.forEach(fillSimulationSky);
}).catch(()=>reportLoadIssue('Star catalogue','measured sky unavailable'));
queuePlanetTexture('assets/tex/sky/nasa-milkyway-2020.jpg',t=>{capStartupTexture(t,2048);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.repeat.x=-1;t.offset.x=1;skyMap=t;skyInstances.forEach(fillSimulationSky);},()=>console.warn('NASA faint-star sky asset unavailable; catalogue only'));
var nebulaSprites=[];
[['#7dd3fc',-6240,1680,-8640,1200],['#f0abfc',7440,-1080,-9600,1360],['#fbbf24',-1440,-2160,10320,1040]].forEach(function(n){var m=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:n[0],transparent:true,opacity:0.13,depthWrite:false,blending:THREE.AdditiveBlending}));m.position.set(n[1],n[2],n[3]);m.scale.setScalar(n[4]);scene.add(m);nebulaSprites.push(m)});

/* ================= REGISTRY ================= */
var REG={};        // name -> {obj3d, data}
var pickables=[], labelItems=[], labelsOn=true;
function register(name,obj,ud){obj.userData=ud;ud.obj=obj;REG[name.toLowerCase()]={obj:obj,ud:ud};pickables.push(obj);
 var el=document.createElement('div');el.className='label';el.textContent=name;labelsEl.appendChild(el);labelItems.push({obj:obj,el:el,name:name,ud:ud});}
function infoHTML(ud){return ud}
var SRC_SS='<br>Source: position — <a href="https://github.com/cosinekitty/astronomy" target="_blank" rel="noopener">Astronomy Engine</a> (VSOP87, MIT), computed for the simulation date · texture: <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">Solar System Scope</a>, CC BY 4.0 · facts: <a href="https://science.nasa.gov/solar-system/" target="_blank" rel="noopener">NASA Solar System Exploration</a>. Dwarf planets use JPL Small-Body elements.';

/* ================= SOLAR SYSTEM ================= */
var solarGroup=new THREE.Group(); scene.add(solarGroup);
// Measured radar models are observatory-only, not fabricated flight targets.
var measuredAsteroidRecs=[];
fetch('assets/shape/asteroids.json').then(r=>r.ok?r.json():[]).then(rows=>{if(!Array.isArray(rows))return;for(const d of rows){const p=d.positions,ix=d.indices,e=d.orbit;if(!Array.isArray(p)||!Array.isArray(ix)||p.length%3||ix.length%3||!p.every(Number.isFinite)||!ix.every(i=>Number.isInteger(i)&&i>=0&&i<p.length/3)||!e||!['a','e','I','L','lp','om','period'].every(k=>Number.isFinite(e[k]))||e.e<0||e.e>=1||e.period<=0)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x8f8982,roughness:.92,metalness:0}));mesh.scale.setScalar(.65);mesh.visible=!simTrueScaleActive();solarGroup.add(mesh);const ud={name:d.name,type:'Asteroid · measured shape',fact:'NASA JPL radar-derived shape, with unmeasured albedo represented by neutral gray. Position is propagated from dated JPL osculating elements (two-body approximation); display size exaggerated for inspection. Not a physical flight destination.',grid:[['Geometry',String(ix.length/3)+' measured-model triangles'],['Orbit epoch',String(e.epoch)+' JD TDB'],['Semimajor axis',e.a.toFixed(4)+' AU'],['Eccentricity',e.e.toFixed(5)],['Position','Approximate two-body orbit'],['Texture','No resolved albedo supplied']],src:'<a href="https://echo.jpl.nasa.gov/asteroids/shapes/shapes.html" target="_blank" rel="noopener">JPL radar shape models</a> · <a href="https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html" target="_blank" rel="noopener">JPL Small-Body Database</a>'};register(d.name,mesh,ud);measuredAsteroidRecs.push({mesh,el:e,name:d.name});}if(mode==='small')renderSide();}).catch(e=>console.warn('Measured asteroid catalog unavailable',e));
var sunMat=new THREE.MeshBasicMaterial({color:0xffffff}); loadTex('sun',sunMat);
var sun=new THREE.Mesh(new THREE.SphereGeometry(6,48,48),sunMat); solarGroup.add(sun);
register('Sun',sun,{name:'Sun',type:'Star · G2V',fact:'The Sun holds 99.86% of all mass in the solar system. Its light takes 8 minutes 20 seconds to reach Earth — the scene’s point light sits at its centre, so every planet’s day/night terminator is geometrically real for the simulation date.',grid:[['Diameter','1.3927M km'],['Mass','1.989×10³⁰ kg'],['Surface temp','5,505 °C'],['Core temp','15M °C'],['Rotation','~27 days (equator)'],['Age','4.6 billion years'],['Planets','8 + 5 dwarf planets'],['Light to Earth','8 min 20 s']],src:'Source: <a href="https://science.nasa.gov/sun/" target="_blank" rel="noopener">NASA Sun facts</a>.'});
var sunGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xfbbf24,transparent:true,opacity:0.85,depthWrite:false,blending:THREE.AdditiveBlending})); sunGlow.scale.setScalar(15); solarGroup.add(sunGlow);

var planetRecs={};   // id -> {el, mesh, tiltGroup, moons:[]}
function buildBody(el,isDwarf){
 var mat=new THREE.MeshStandardMaterial({roughness:0.85,metalness:0.05,color:0xffffff});
 if(TEX[el.id])loadTex(el.id,mat); else {mat.color.set(el.color||0x9ca3af);
  /* fix3 catalogue audit: no resolved surface data exists anywhere for
     Haumea, Makemake and Eris (never visited, no resolved imaging), so
     there is NO painted texture for them — a uniform globe in the
     body's measured catalogue colour, not a procedural stand-in. */}
 var tiltG=new THREE.Group(); var mesh=new THREE.Mesh(new THREE.SphereGeometry(el.vr,128,96),mat);
 var physical=window.UniverseRealism?.BODIES[el.id];if(physical?.equatorialRadiusKm)mesh.geometry.scale(physical.equatorialRadiusKm/physical.radiusKm,physical.polarRadiusKm/physical.radiusKm,physical.equatorialRadiusKm/physical.radiusKm);
 mesh.rotation.order='ZYX';
 mesh.rotation.z=el.tilt*D2R; tiltG.add(mesh); solarGroup.add(tiltG);
 orbitPoints(el,solarGroup);
 /* atmosphere glow shell — every world with a real atmosphere gets a fresnel
    rim of air (exaggerated thickness, real presence). It is shown ONLY in
    the simulation, as a thin limb (see applyTrueScaleSim); in the
    observatory it is hidden entirely — no glowy atmosphere on any planet. */
 var atmoHex={venus:0xf5c15c,earth:0x4aa3ff,mars:0xe07a4a,jupiter:0xd6b48a,saturn:0xe7d8a8,uranus:0x67e8f9,neptune:0x3b82f6,pluto:0x93c5fd}[el.id];
 if(atmoHex&&el.atmo&&el.atmo.indexOf('None')!==0)addAtmoShell(mesh,el.vr,atmoHex,(el.id==='mars'||el.id==='pluto')?0.34:0.8);
 var ud={name:el.name,type:isDwarf?'Dwarf planet':'Planet',fact:el.fact,grid:[['Diameter',el.diam],['Mass',el.mass],['Gravity',el.grav],['Avg. temperature',el.temp],['Distance from Sun',el.a.toFixed(3)+' AU'],['Orbital period',(el.period<1000?el.period.toFixed(1)+' days':(el.period/365.25).toFixed(2)+' years')],['Rotation period',(Math.abs(el.rotH)>48?(Math.abs(el.rotH)/24).toFixed(1)+' days '+(el.rotH<0?'(retrograde)':'') : el.rotH.toFixed(2)+' h'+(el.rotH<0?' (retrograde)':''))],['Axial tilt',el.tilt+'°'],['Eccentricity',el.e.toFixed(3)],['Inclination',el.I.toFixed(2)+'°'],['Known moons',String(el.moons)],['Atmosphere',el.atmo]],src:SRC_SS};
 register(el.name,mesh,ud);
 var rec={el:el,mesh:mesh,tiltG:tiltG,moons:[]}; planetRecs[el.id]=rec;
 if(el.id==='earth'){
  /* real clouds (Solar System Scope 2K, CC BY 4.0): white cloud on black,
     so the same image drives the alphaMap — cloud where it is white, clear
     sky where it is black. Real night lights ride the surface material as
     an emissive map, so city lights glow on the night side. */
  var cloudMat=new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,depthWrite:false,roughness:1,metalness:0});
  queuePlanetTexture(TEX_CLOUDS,function(t){t.colorSpace=THREE.NoColorSpace;t.anisotropy=governorAnisotropy(16);if(!cloudMat.alphaMap||cloudMat.alphaMap.image?.width<=t.image.width){cloudMat.alphaMap=t;cloudMat.needsUpdate=true;if(clouds)clouds.visible=true;}else t.dispose();},function(){/* No fake clouds (2026-12-10): the painted cloud fallback is deleted — if the real cloud texture fails, the cloud layer hides and says so. */console.warn('Real Earth clouds unavailable — clouds hidden');if(clouds&&!cloudMat.alphaMap)clouds.visible=false;});
  var cloudGeo=new THREE.SphereGeometry(el.vr,128,96);cloudGeo.scale((6378.137+12)/6371,(6356.752+12)/6371,(6378.137+12)/6371);var clouds=new THREE.Mesh(cloudGeo,cloudMat);mesh.add(clouds);rec.clouds=clouds;
  queuePlanetTexture(TEX_NIGHT,function(t){t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=governorAnisotropy(1);mat.emissiveMap=t;mat.emissive=new THREE.Color(0xcf9a4a);mat.emissiveIntensity=0.85;mat.needsUpdate=true},function(){});}
 if(el.rings){/* Ring radii in units of the planet's own radius (vr). Saturn:
    TRUE span — the old 1.4/2.35 annulus covered only ~76% of the real
    ring system's radial width (55,300 km of the true 73,100 km): its inner
    edge sat at 81,500 km, outside the real D-ring inner edge (66,900 km,
    factor 1.149), and its outer edge gave a 273,600 km span, short of the
    280,000 km the fact panel states (outer radius 140,000 km, factor
    2.404). Both edges are now the real ones, and the texture remap below
    is anchored to them, so the strip's transparent lead-in stays the faint
    D ring and its opaque body stays the main rings. ringOuter moves with
    the outer edge so the inner moons still orbit clear of the rings. */
  var rInF=el.id==='saturn'?1.149:1.4,rOutF=el.id==='saturn'?2.404:(el.thin?1.9:2.35);
  rec.ringOuter=el.vr*rOutF;var rc=canvasTex(512,32,function(x,w,h){for(var k=0;k<90;k++){x.globalAlpha=0.12+Math.random()*0.6;x.fillStyle=['#e7d8a8','#c2a86b','#fff7ed'][k%3];x.fillRect(Math.random()*w,0,2+Math.random()*7,h)}});
  var ring=new THREE.Mesh(new THREE.RingGeometry(el.vr*rInF,el.vr*rOutF,96),new THREE.MeshBasicMaterial({map:rc,side:THREE.DoubleSide,transparent:true,opacity:el.thin?0.4:0.95}));
  ring.rotation.x=Math.PI/2+ (el.id==='uranus'?0.0:0.12); ring.rotation.z=el.tilt*D2R*0.4; mesh.add(ring); ring.position.set(0,0,0);
  ring.geometry.translate(0,0,0);
  /* Saturn wears its REAL ring texture (Solar System Scope ring strip with
     alpha, CC BY 4.0): RingGeometry UVs are planar, so remap them radially
     — u = fractional radius across the ring — and sample the strip. */
  if(el.id==='saturn'){var rg=ring.geometry,rp=rg.attributes.position,ruv=rg.attributes.uv,rv3=new THREE.Vector3(),rIn=el.vr*rInF,rOut=el.vr*rOutF;
   for(var ri=0;ri<rp.count;ri++){rv3.fromBufferAttribute(rp,ri);ruv.setXY(ri,Math.max(0,Math.min(1,(rv3.length()-rIn)/(rOut-rIn))),0.5)}
   queuePlanetTexture(TEX_RING,function(t){t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=governorAnisotropy(1);ring.material.map=t;ring.material.needsUpdate=true},function(){},window.UniverseRuntime?UniverseRuntime.BASE_TEX_PRIORITY.planet:10)}}
 return rec;
}
PLANETS.forEach(function(p){buildBody(p,false)});
DWARFS.forEach(function(p){buildBody(p,true)});

/* Moons — true directions/periods, compact illustrative observatory radii. */
var moonRecs=[];
var measuredShapes=new Map();
function attachMeasuredMoonShape(id,mesh,r){
 if(id!=='phobos')return;
 fetch('assets/shape/phobos.json').then(res=>{if(!res.ok)throw Error('Measured shape not installed');return res.json();}).then(d=>{
  if(d.id!==id||d.positions.length%3||d.indices.length%3||!d.positions.every(Number.isFinite)||!d.indices.every(i=>Number.isInteger(i)&&i>=0&&i<d.positions.length/3))throw Error('Invalid measured shape');
  const g=new THREE.BufferGeometry(),p=d.positions.map(v=>v*r);g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(d.indices);g.computeVertexNormals();
  // Use the actual irregular shape, with its existing spacecraft map projected
  // onto body-centred directions. Exact longitudinal registration unverified.
  const uv=[];for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2],n=Math.hypot(x,y,z);let u=Math.atan2(z,-x)/(2*Math.PI);if(u<0)u+=1;uv.push(u,Math.asin(Math.max(-1,Math.min(1,y/n)))/Math.PI+.5);}
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  // Split UV seam on crossing triangles to prevent the map spanning the body.
  const ng=g.toNonIndexed(),u=ng.attributes.uv;for(let i=0;i<u.count;i+=3){const us=[u.getX(i),u.getX(i+1),u.getX(i+2)];if(Math.max(...us)-Math.min(...us)>.5)for(let j=0;j<3;j++)if(us[j]<.5)u.setX(i+j,us[j]+1);}
  ng.computeBoundingSphere();const old=mesh.geometry;mesh.geometry=ng;g.dispose();old.dispose();
  if(mesh.material.map){mesh.material.map.wrapS=THREE.RepeatWrapping;mesh.material.map.needsUpdate=true;}
  mesh.userData.measuredShape={source:d.source,triangles:d.indices.length/3,sourceRadiusKm:d.volumeRadiusKm,textureRegistration:'approximate'};measuredShapes.set(id,mesh.userData.measuredShape);
 }).catch(err=>console.warn(id,err.message));
}
MOONS.forEach(function(mn,idx){
 var parent=planetRecs[mn.p]; if(!parent)return;
 var r=Math.max(0.11,Math.min(0.85,(mn.d/12742)*3.4));
 /* fix3 — true proportional radius of this moon: its diameter vs its
    parent's, on the parent's display radius. (The 0.11 floor above makes
    Phobos/Deimos visible dots; the 0.85 cap shrinks the big moons.) */
 var _pd=numDiamKm(parent.el); var trueR=_pd?(mn.d/_pd)*parent.el.vr:r;
 var mat=new THREE.MeshStandardMaterial({roughness:0.95,metalness:0});
 /* fix3 catalogue audit: ONE real texture per moon, used everywhere —
    the 2K map above (real spacecraft mosaic) is the base at every
    distance; the hires mosaic streams in on approach exactly as before.
    Moons with no resolved surface data anywhere (Amalthea, Nereid) get
    no map at all — uniform catalogue colour, not a painted moonTex. */
 var _mid=mn.n.toLowerCase();
 if(TEX[_mid])loadTex(_mid,mat); else mat.color.set(mn.c);
 var mesh=new THREE.Mesh(new THREE.SphereGeometry(r,_mid==='moon'?128:48,_mid==='moon'?96:32),mat);
 var bodyAxes=UniverseRealism.BODIES[_mid];if(bodyAxes?.equatorialRadiusKm)mesh.geometry.scale(bodyAxes.equatorialRadiusKm/bodyAxes.radiusKm,bodyAxes.polarRadiusKm/bodyAxes.radiusKm,bodyAxes.equatorialRadiusKm/bodyAxes.radiusKm);
 attachMeasuredMoonShape(_mid,mesh,r);
 var holder=new THREE.Group(); parent.tiltG.add(holder); holder.add(mesh);
 var nominal=localOrbitR(parent.el.vr,mn.dist),dVis=nominal;
 /* NO-COLLISION RULE: a moon's orbit must clear the planet's surface AND its ring
    system, with the moon's own radius plus margin to spare. Saturn's inner moons
    previously orbited INSIDE the rings' outer edge (ring outer 8.2 vs Mimas 6.5). */
 var minD=Math.max(parent.el.vr+1.1,(parent.ringOuter||0)+r+0.85);
 dVis=UScale.overviewRadius(mn.dist,minD);
 mesh.position.set(dVis,0,0);
 if(mn.n!=='Moon'){(function(k,material){
  /* C2-policy gate (2026-12-08): same LOD-band rule as loadTex — the
     eager hires fetch runs only when the camera is close enough
     (band >= 2, fail-open via loadTexHiAllowed). Far moons keep their
     procedural map. NOTE: this IIFE runs while app.js is still
     evaluating, before window.UniverseLODSource exists further down the
     file — loadTexHiAllowed would fail open at that point and the fetch
     would still happen at boot — so defer the gate check until the
     source exists (short retries, then fail open so a texture can never
     go missing because of this gate). AND: a one-shot gate is not
     enough — the LOD loop never loads these maps itself (they are
     1440px, below its 2048px LOW_MAX_WIDTH), so this IIFE is the only
     loader: when the band does not allow yet, re-check every 2s until
     it does (bounded: 30 min), so the hires map still loads on
     approach instead of never. */
  var tries=0;
  (function attempt(){
   if(!window.UniverseLODSource){if(++tries<12){setTimeout(attempt,500);return;}}
   if(!loadTexHiAllowed(k)){if(++tries<900){setTimeout(attempt,2000);}return;}
   fetch('assets/tex/hires/manifest.json').then(r=>r.json()).then(m=>{if(!m[k])return;var tier=window.UniverseRuntime?UniverseRuntime.selectTextureTier(m[k],{renderer:renderer}):m[k];if(!tier||tier.exceedsHardware)return;queuePlanetTexture('assets/tex/hires/'+tier.file,t=>{t.colorSpace=THREE.SRGBColorSpace;var old=material.map;if(old&&old!==t&&old.image&&t.image&&old.image.width===t.image.width&&(!old.userData||old.userData.baseTexKey!==k)){t.dispose();return;}material.map=t;material.color.set(0xffffff);material.needsUpdate=true;if(old&&old!==t&&old.userData&&old.userData.baseTexKey===k)old.dispose();})}).catch(()=>reportLoadIssue('Hi-res moon texture','standard texture in use'));
  })();
 })(mn.n.toLowerCase(),mat);}
 if(mn.n==='Titan')addAtmoShell(mesh,r,0xf59e0b,0.85);
 if(mn.n==='Triton')addAtmoShell(mesh,r,0xf9a8d4,0.3);
 var ud={name:mn.n,type:'Moon of '+parent.el.name,fact:mn.f,grid:[['Parent planet',parent.el.name],['Diameter',mn.d.toLocaleString('en-US')+' km'],['Orbital period',Math.abs(mn.per).toFixed(mn.per<10?3:2)+' days'+(mn.per<0?' (retrograde)':'')],['Distance from parent',mn.dist.toLocaleString('en-US')+' km'],['Position status',mn.n==='Moon'?'Real — Astronomy Engine GeoVector, LROC texture (NASA)':'Calculated — mean orbit']],src:'Source: <a href="https://science.nasa.gov/solar-system/moons/" target="_blank" rel="noopener">NASA planetary satellite data</a>. Moon longitudes are propagated from mean orbital periods for the simulation date (approximate phase) — local orbit radii and body sizes are illustrative in the Observatory. Simulation distances use physical kilometre coordinates, independent of the drawing.'};
 register(mn.n,mesh,ud);
 var rec={mn:mn,mesh:mesh,holder:holder,dVis:dVis,r:r,trueR:trueR,nominalRadius:UScale.overviewRadius(mn.dist,minD),minD:minD,phase:(idx*2.399)%(Math.PI*2)}; moonRecs.push(rec); parent.moons.push(rec);
});
/* keep each moon system ordered & separated: no two moons share an orbit shell */
Object.keys(planetRecs).forEach(function(pid){var ms=planetRecs[pid].moons.slice().sort(function(a,b){return a.mn.dist-b.mn.dist});
 for(var i=1;i<ms.length;i++){var need=ms[i-1].dVis+0.62;if(ms[i].dVis<need)ms[i].dVis=need}});

/* asteroid belt + Kuiper belt */
var beltPts=[];   // fix3: handles so the sim can hide these schematic dots
(function(){function belt(n,r0,r1,y,c,size,op){var g=new THREE.BufferGeometry(),pos=new Float32Array(n*3);for(var i=0;i<n;i++){var a=Math.random()*Math.PI*2,r=r0+Math.random()*(r1-r0);pos.set([Math.cos(a)*r,(Math.random()-0.5)*y,Math.sin(a)*r],i*3)}g.setAttribute('position',new THREE.BufferAttribute(pos,3));var p=new THREE.Points(g,new THREE.PointsMaterial({size:size,color:c,map:dotTex,transparent:true,opacity:op,depthWrite:false}));solarGroup.add(p);beltPts.push(p)}
 belt(2200,dispDist(2.2),dispDist(3.2),2.2,0xa8a29e,0.55,0.8);
 belt(1500,dispDist(35),dispDist(48),7,0x94a3b8,0.7,0.5);})();
/* Halley's Comet — real elements: a 17.83 AU, e 0.967, i 162.3 (retrograde), period 75.3 yr, perihelion 1986-02-09 */
var HALLEY={a:17.83,e:0.967,I:162.26,L:170.0,lp:293.0,om:58.42,period:27510};
orbitPoints(HALLEY,solarGroup);
var halleyMesh=new THREE.Mesh(new THREE.SphereGeometry(0.42,16,16),new THREE.MeshBasicMaterial({color:0xe0f2fe}));
var halleyTail=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0x7dd3fc,transparent:true,opacity:0.5,depthWrite:false,blending:THREE.AdditiveBlending})); halleyTail.scale.set(7,2.2,1); halleyMesh.add(halleyTail); solarGroup.add(halleyMesh);
register('Halley',halleyMesh,{name:"Halley's Comet",type:'Comet · 1P/Halley',fact:'The most famous comet in history, recorded since 240 BC. Its orbit is retrograde and wildly eccentric (e = 0.967): it dives inside Venus’s orbit, then sails out beyond Neptune. Last perihelion 9 Feb 1986; next 28 Jul 2061 — jump the clock there to meet it near the Sun.',grid:[['Orbital period','75.3 years'],['Perihelion','0.586 AU'],['Aphelion','35.1 AU'],['Eccentricity','0.967'],['Nucleus','15 × 8 km'],['Last perihelion','9 Feb 1986'],['Next perihelion','28 Jul 2061']],src:'Source: <a href="https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html" target="_blank" rel="noopener">JPL Small-Body Database</a>. Position calculated from orbital elements for the simulation date.'});

/* ============ PHASE 2: ECLIPSE GEOMETRY (shadow cones + Sun–Earth–Moon line) ============
   Cones are real geometry, not decoration: Earth's shadow points exactly anti-sunward from
   Earth's calculated position, the Moon's shadow points away from the Sun through the Moon.
   They appear during catalogued eclipse windows (±2 days) and whenever Events mode is open. */
function shadowCone(rTop,rBottom,opacity){
 var g=new THREE.CylinderGeometry(rTop,rBottom,1,24,1,true); g.translate(0,0.5,0);
 var m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:opacity,side:THREE.DoubleSide,depthWrite:false}));
 m.visible=false; solarGroup.add(m); return m;
}
var earthShadow=shadowCone(0.28,1,0.42), moonShadow=shadowCone(0.06,1,0.34);
earthShadow.frustumCulled=false; moonShadow.frustumCulled=false;
var alignGeo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()]);
var alignLine=new THREE.Line(alignGeo,new THREE.LineBasicMaterial({color:0xfbbf24,transparent:true,opacity:0.55}));
alignLine.frustumCulled=false;
alignLine.visible=false; solarGroup.add(alignLine);
var YAXIS=new THREE.Vector3(0,1,0);
/* Real eclipse search — Astronomy Engine finds the actual next lunar and
   global solar eclipses from the simulation date (its own eclipse theory,
   not a copied table). Cached per 30 sim-days: the search runs at most
   once per bucket even though eclipseState() is called every frame. */
var astroEclCache={key:'',list:[]};
function astroEclipses(){
 var key=String(Math.floor(simMs/(30*86400000)));
 if(key===astroEclCache.key)return astroEclCache.list;
 astroEclCache.key=key; astroEclCache.list=[];
 if(typeof Astronomy!=='undefined'){
  try{var le=Astronomy.SearchLunarEclipse(new Date(simMs));
   if(le&&le.peak)astroEclCache.list.push({d:le.peak.date.toISOString().slice(0,10),n:(le.kind==='t'?'Total':le.kind==='p'?'Partial':'Penumbral')+' lunar eclipse',t:'Eclipse',ms:le.peak.date.getTime(),f:'Found by Astronomy Engine’s eclipse search from the simulation date — the shadow geometry in the scene is the real Sun–Earth–Moon alignment.'});
   var se=Astronomy.SearchGlobalSolarEclipse(new Date(simMs));
   if(se&&se.peak)astroEclCache.list.push({d:se.peak.date.toISOString().slice(0,10),n:(se.kind==='t'?'Total':se.kind==='a'?'Annular':se.kind==='h'?'Hybrid':'Partial')+' solar eclipse',t:'Eclipse',ms:se.peak.date.getTime(),f:'Found by Astronomy Engine’s eclipse search from the simulation date — the shadow geometry in the scene is the real Sun–Earth–Moon alignment.'});
  }catch(e){}
 }
 return astroEclCache.list;
}
function eclipseState(){
 var active=null,nextEv=null;
 for(var i=0;i<EVENTS.length;i++){var ev=EVENTS[i];if(ev.t!=='Eclipse')continue;var t=ev._ms??(ev._ms=Date.parse(ev.d+'T12:00:00Z'));
  if(Math.abs(simMs-t)<=2*86400000)active=ev;
  if(t>=simMs-86400000&&(!nextEv||t<(nextEv._ms??(nextEv._ms=Date.parse(nextEv.d+'T12:00:00Z')))))nextEv=ev;}
 /* merge the real searched eclipses: an active searched eclipse wins only
    when the static catalogue has none (they usually describe the same
    event — the catalogue entry carries the richer description) */
 astroEclipses().forEach(function(ev){
  if(Math.abs(simMs-ev.ms)<=2*86400000&&!active)active=ev;
  if(ev.ms>=simMs-86400000&&(!nextEv||ev.ms<(nextEv._ms??(nextEv._ms=Date.parse(nextEv.d+'T12:00:00Z')))))nextEv=ev;});
 return {active:active,next:nextEv};
}
function updateEclipseGeometry(){
 var st=eclipseState();
 var showCones=!!st.active||mode==='events';
 var ep=planetRecs.earth.tiltG.position;
 var mp=tmpV2.copy(ep).add(moonRecs[0].mesh.position);   // Moon world pos (tiltG has no rotation)
 var antiSun=ep.clone().normalize();
 earthShadow.visible=showCones; moonShadow.visible=showCones; alignLine.visible=showCones;
 if(showCones){
  var eR=planetRecs.earth.el.vr, len=eR*11;
  earthShadow.position.copy(ep); earthShadow.quaternion.setFromUnitVectors(YAXIS,antiSun); earthShadow.scale.set(eR,len,eR);
  var mDir=mp.clone().normalize(), mR=Math.max(0.11,(3474/12742)*3.4);
  moonShadow.position.copy(mp); moonShadow.quaternion.setFromUnitVectors(YAXIS,mDir); moonShadow.scale.set(mR,ep.distanceTo(mp)+eR*2,mR);   // the cone spans the real Earth–Moon gap in the scene, so the Moon's shadow can actually fall on Earth
  var pos=alignGeo.attributes.position; pos.setXYZ(0,0,0,0); pos.setXYZ(1,ep.x,ep.y,ep.z); pos.setXYZ(2,mp.x,mp.y,mp.z); pos.needsUpdate=true;
 }
 return st;
}

/* ================= SPACECRAFT ================= */
var craftGroup=new THREE.Group(); solarGroup.add(craftGroup);
var craftRecs={};
/* ===== Mars surface rovers — the only spacecraft 3D models left (2026-12-10) =====
   No orbiting spacecraft model is built any more: the ISS, Hubble, Webb, Parker,
   Juno, the Voyagers, New Horizons, the Mars orbiters, Clipper and Lucy keep
   only their position data in CRAFT (SGP4 TLEs, reference distances, cruise
   interpolation) for a future new 3D satellite. The two rovers below are ground
   props riding on Mars, not satellites. Each rover model is a stylised low-poly
   craft, built from primitives and lit by the scene's sun light
   (MeshStandardMaterial), NOT a glowing dot, and enlarged far beyond true scale
   — a real rover is metres across and would be invisible at system scale; each
   info panel says so. A thin non-glowing reticle ring (normal blending, no
   additive glow) marks the rover at system distances so it can be found; up
   close the model itself is what you see. ===== */
var ringTexC=canvasTex(128,128,function(x){x.strokeStyle='rgba(255,255,255,1)';x.lineWidth=6;x.beginPath();x.arc(64,64,50,0,7);x.stroke();x.fillStyle='rgba(255,255,255,1)';x.beginPath();x.arc(64,64,5,0,7);x.fill()});
function stdM(c,m,r){return new THREE.MeshStandardMaterial({color:c,metalness:m==null?0.65:m,roughness:r==null?0.42:r})}
var panelTexC=canvasTex(128,64,function(x,w,h){x.fillStyle='#16295e';x.fillRect(0,0,w,h);x.strokeStyle='rgba(147,197,253,.55)';x.lineWidth=1;for(var i=0;i<=8;i++){x.beginPath();x.moveTo(i*w/8,0);x.lineTo(i*w/8,h);x.stroke()}for(var j=0;j<=4;j++){x.beginPath();x.moveTo(0,j*h/4);x.lineTo(w,j*h/4);x.stroke()}});
var MAT_WHITE=stdM(0xf1f5f9,0.25,0.5), MAT_SILVER=stdM(0xb8c2cc,0.85,0.32), MAT_DARK=stdM(0x1f2937,0.6,0.5), MAT_GOLD=stdM(0xd4a017,0.9,0.3), MAT_GOLDFOIL=stdM(0xb45309,0.75,0.45), MAT_PANEL=new THREE.MeshStandardMaterial({map:panelTexC,metalness:0.55,roughness:0.35}), MAT_BLACK=stdM(0x0b0f16,0.4,0.6);
function part(parent,geo,mat,x,y,z,rx,ry,rz){var ms=new THREE.Mesh(geo,mat);ms.position.set(x||0,y||0,z||0);if(rx)ms.rotation.x=rx;if(ry)ms.rotation.y=ry;if(rz)ms.rotation.z=rz;parent.add(ms);return ms}
function panel(parent,w,h,mat,x,y,z,rz){return part(parent,new THREE.BoxGeometry(w,h,0.035),(mat||MAT_PANEL),x,y,z,0,0,rz||0)}
var MODEL_NOTES={
 perseverance:'Model: the rover itself — body (“warm electronics box”), camera mast, 6 wheels and sample arm, riding on Mars. Enlarged enormously & stylised.',
 curiosity:'Model: the rover itself — car-sized body, camera mast, 6 rocker-bogie wheels and rear RTG fin, riding on Mars. Enlarged enormously & stylised.'};
/* Rovers only (2026-12-10): the satellite/orbiter model branches are deleted —
   no ISS, Hubble, Webb, Parker, Juno, Voyager, New Horizons, MRO, MAVEN,
   Odyssey, Clipper or Lucy model is built any more. Their position data stays
   in CRAFT for a future new 3D satellite. */
function buildCraftModel(cr){
 var g=new THREE.Group(), id=cr.id;
 if(id==='perseverance'||id==='curiosity'){
  var bodyM=id==='perseverance'?MAT_WHITE:MAT_GOLDFOIL;
  part(g,new THREE.BoxGeometry(0.62,0.3,0.45),bodyM,0,0.22,0);
  part(g,new THREE.BoxGeometry(0.4,0.1,0.3),MAT_DARK,0,0.42,0);
  part(g,new THREE.CylinderGeometry(0.035,0.035,0.55,8),MAT_SILVER,-0.18,0.68,0.12);
  part(g,new THREE.BoxGeometry(0.2,0.13,0.13),MAT_WHITE,-0.18,0.98,0.12);
  [[-0.26,0.26],[0,0.28],[0.26,0.26],[-0.26,-0.26],[0,-0.28],[0.26,-0.26]].forEach(function(w2){part(g,new THREE.CylinderGeometry(0.12,0.12,0.07,14),MAT_BLACK,w2[0],0.12,w2[1],Math.PI/2)});
  part(g,new THREE.CylinderGeometry(0.03,0.03,0.55,6),MAT_SILVER,0.3,0.3,0.3,0.9,0,-0.5);
  if(id==='curiosity')part(g,new THREE.BoxGeometry(0.34,0.3,0.08),MAT_DARK,0,0.35,-0.3,0.35);
  else part(g,new THREE.CylinderGeometry(0.05,0.05,0.3,8),MAT_GOLD,0.2,0.5,-0.2,0,0,0.6);
 }
 /* locator reticle — a flat ring, normal blending, NO glow: visible at system range, unobtrusive up close */
 /* fix3 — record the model's built max dimension (ring/hit not yet added) so
    the simulation can scale it to its true angular size, and its observatory
    base scale so the sim can restore it. */
 var _bb=new THREE.Box3().setFromObject(g); var _bs=new THREE.Vector3(); _bb.getSize(_bs);
 g.userData.baseWidth=Math.max(_bs.x,_bs.y,_bs.z)||4;
 g.userData.baseScale=cr.kind==='mars'?0.55:0.42;
 var ring=new THREE.Sprite(new THREE.SpriteMaterial({map:ringTexC,color:cr.color,transparent:true,opacity:0.55,depthWrite:false}));
 ring.scale.setScalar(cr.kind==='escape'?3.6:2.9); g.add(ring); g.userData.ring=ring;
 /* invisible-but-raycastable hit target at the model's centre */
 var hit=new THREE.Mesh(new THREE.SphereGeometry(2.4,10,10),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false}));
 g.add(hit); g.userData.hit=hit;
 return g;
}
function craftMarker(cr){return buildCraftModel(cr)}
CRAFT.forEach(function(cr){
 /* No 3D satellites (2026-12-10): only the Mars rovers (kind 'mars') get a
    model, a REG entry, a label and a craftRecs record. Every other craft
    skips this whole loop — no model, no orbit ring, no cruise/escape line —
    and keeps only its position data in CRAFT. */
 if(cr.kind!=='mars')return;
 var mk=craftMarker(cr); craftGroup.add(mk);
 /* Rover models are built ~4 units wide; at system scale that would swallow
    Mars. Scaled down here so the rover sits on the surface without hiding it. */
 mk.scale.setScalar(0.55);
 var hit=mk.userData.hit;
 var extra=[['3D model',MODEL_NOTES[cr.id]||'Stylised low-poly model — enlarged far beyond true scale so it can be seen at all.']];
 var ud={name:cr.name,type:'Spacecraft',fact:cr.f,grid:[['Launched',cr.launch],['Status',cr.status]].concat(extra).concat([['Feed','CALCULATED — not live telemetry']]),src:'Source: '+cr.src+'. Position is propagated from documented reference data for the simulation date. This page has no live telemetry feed and never labels a calculation as one.',craft:cr};
 hit.userData=ud; ud.obj=hit;
 REG[cr.name.toLowerCase()]={obj:hit,ud:ud}; pickables.push(hit);
 var el=document.createElement('div');el.className='label';el.textContent=cr.name;labelsEl.appendChild(el);labelItems.push({obj:mk,el:el,name:cr.name,ud:ud,craft:true});
 craftRecs[cr.id]={cr:cr,grp:mk,core:hit,ud:ud};
});

/* ===== REAL ORBIT PROPAGATION — satellite.js 4.1.3 (MIT, vendored) + CelesTrak TLEs =====
   The ISS and Hubble fly by genuine SGP4 propagation from real two-line
   elements — not from their periods. TLEs load from the bundled seed
   (assets/data/stations.tle, fetched from CelesTrak 2026-12-06) and are
   refreshed from CelesTrak's CORS-friendly gp.php feeds whenever the
   network allows; Hubble's element set comes from its own catalogue
   number (20580). If no TLE is available, the craft fall back to the
   period propagation in updatePositions and the panels say so. SGP4
   output is ECI kilometres (TEME): mapped into the scene with the same
   axis convention as everything else — (x, z, -y) — and flown at the
   illustrative clearance radius, since the true AU-scale radius would sit
   inside the enlarged Earth; the DIRECTION (inclination, node, phase) is
   the real propagated one. */
var SGP={recs:{},live:false,issAlt:null,issVel:null};
function parseTLEs(txt){
 var lines=String(txt).split(/\r?\n/),found={};
 for(var i=0;i+2<lines.length;i++){var nm=(lines[i]||'').trim();
  if(nm&&lines[i+1]&&lines[i+1].indexOf('1 ')===0&&lines[i+2]&&lines[i+2].indexOf('2 ')===0){
   var key=nm.indexOf('ISS')===0||nm.indexOf('ZARYA')>=0?'iss':(nm.indexOf('HST')===0||nm.indexOf('HUBBLE')>=0)?'hubble':null;
   if(key&&!found[key]){try{found[key]=satellite.twoline2satrec(lines[i+1],lines[i+2])}catch(e){}}}}
 return found;
}
function loadTLEs(){
 if(typeof satellite==='undefined')return;
 var apply=function(txt,live){var f=parseTLEs(txt);Object.keys(f).forEach(function(k){SGP.recs[k]=f[k]});if(f.iss&&live)SGP.live=true};
 fetch('assets/data/stations.tle').then(function(r){if(!r.ok)throw Error(r.status);return r.text()}).then(function(t){apply(t,false)}).catch(function(){reportLoadIssue('Station TLE seed','live refresh may still arrive')});
 fetch('https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle').then(function(r){if(!r.ok)throw Error(r.status);return r.text()}).then(function(t){if(t&&t.indexOf('25544')>=0)apply(t,true)}).catch(function(){reportLoadIssue('Live ISS TLE','bundled seed in use')});
 fetch('https://celestrak.org/NORAD/elements/gp.php?CATNR=20580&FORMAT=tle').then(function(r){if(!r.ok)throw Error(r.status);return r.text()}).then(function(t){if(t&&t.indexOf('20580')>=0)apply(t,true)}).catch(function(){reportLoadIssue('Live Hubble TLE','bundled seed in use')});
}
loadTLEs();
function sgpOffset(id){
 var rec=SGP.recs[id]; if(!rec||typeof satellite==='undefined')return null;
 try{var pv=satellite.propagate(rec,new Date(simMs));
  if(!pv||!pv.position||typeof pv.position.x!=='number')return null;
  var p=pv.position, off=new THREE.Vector3(p.x,p.z,-p.y), km=off.length();
  var cr=craftRecs[id]?craftRecs[id].cr:null;
  var rr=cr&&cr._orbR?cr._orbR:localOrbitR(planetRecs.earth.el.vr,km);
  if(id==='iss'&&pv.velocity){SGP.issAlt=km-6371;SGP.issVel=Math.sqrt(pv.velocity.x*pv.velocity.x+pv.velocity.y*pv.velocity.y+pv.velocity.z*pv.velocity.z)}
  return off.normalize().multiplyScalar(rr);
 }catch(e){return null}
}

/* ================= EXOPLANET VIEW (TRAPPIST-1 + Proxima) ================= */
var exoGroup=new THREE.Group(); scene.add(exoGroup);
var exoSysGroups={}, exoSysHosts={}, exoSysPlanets={}, currentExoSys='trappist';
var exoRecs=[];
(function(){
 var trapHome=new THREE.Group(); trapHome.position.copy(radecVec(23.098,-5.043,uniLy(39.46))); exoGroup.add(trapHome); exoSysGroups.trappist=trapHome;
 /* ONE UNIVERSE: TRAPPIST-1 sits at its real place — 39.46 ly from the Sun in its
    real RA/Dec direction (RA 23h 06m, Dec −05° 02′, J2000) — not in a private diorama.
    Its own starlight (a point light at the star) lights its planets. */
 var trapLight=new THREE.PointLight(0xffc7a3,1200,0,1.55); trapHome.add(trapLight);
 var trapPlanets=new THREE.Group(); trapPlanets.visible=false; trapHome.add(trapPlanets); exoSysPlanets.trappist=trapPlanets;
 var star=new THREE.Mesh(new THREE.SphereGeometry(3,32,32),new THREE.MeshBasicMaterial({color:0xfb7185})); trapHome.add(star);
 var sg=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xfb7185,transparent:true,opacity:0.7,depthWrite:false,blending:THREE.AdditiveBlending})); sg.scale.setScalar(16); trapHome.add(sg);
 register('TRAPPIST-1',star,{name:'TRAPPIST-1',sysId:'trappist',type:'Star · ultra-cool red dwarf',fact:'A red dwarf only slightly larger than Jupiter, 39.5 light-years away in Aquarius, hosting seven Earth-sized planets — more than any other known system of its kind. Planet distances here are illustrative (log-spaced); periods and radii are the real NASA Exoplanet Archive values.',grid:[['Distance','39.5 ly'],['Direction','RA 23h 06m · Dec −05° 02′ (J2000) — the system sits at its real place in the one scene'],['Planets','7 confirmed'],['Spectral type','M8V'],['Discovered','2016–2017 (transit)']],src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'});
 TRAPPIST.forEach(function(tp,i){
  var d=8+i*5.2, r=0.55+tp[2]*0.55;
  var m=new THREE.Mesh(new THREE.SphereGeometry(r,24,24),new THREE.MeshStandardMaterial({color:0x88817a,roughness:0.8}));
  var pts=[];for(var k=0;k<=90;k++){var a=k/90*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(a)*d,0,Math.sin(a)*d))}
  trapPlanets.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x475569,transparent:true,opacity:0.6})));
  trapPlanets.add(m);
  var ex=EXO[1];
  var ud={name:'TRAPPIST-1 '+tp[0],type:'Exoplanet · TRAPPIST-1 system',sysId:'trappist',fact:tp[0]==='e'?ex.f:'One of seven Earth-sized worlds around TRAPPIST-1. Real period, radius and mass shown; its spacing in this view is illustrative so the whole system fits on screen.',grid:[['Host star','TRAPPIST-1'],['Distance from Earth','39.5 ly'],['Orbital period',tp[1]+' days'],['Radius',tp[2]+' R⊕'],['Mass',tp[3]],['Discovery','2017 · Transit'],['Habitable zone',(tp[0]==='d'||tp[0]==='e'||tp[0]==='f')?'Yes (conservative/optimistic)':'No']],src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'};
  ud.grid.push(['Atmospheric evidence',tp[0]==='b'||tp[0]==='c'?'No thick atmosphere detected; bare rock compatible':tp[0]==='d'||tp[0]==='e'?'Thick hydrogen atmosphere ruled out; other scenarios unresolved':'Unconstrained']);ud.grid.push(['Rendered appearance','Neutral illustrative albedo; no measured surface map or claimed atmosphere']);ud.src+=' <a href="https://science.nasa.gov/mission/webb/science-overview/science-explainers/what-is-webb-revealing-about-the-trappist-1-system/" target="_blank" rel="noopener">NASA Webb atmospheric constraints</a>.';register('TRAPPIST-1 '+tp[0],m,ud); exoRecs.push({mesh:m,d:d,per:tp[1],phase:i*1.7});
 });
 /* No separate Proxima diorama: the EXO_SYSTEMS builder below builds the full
    Proxima system (d, b, c) at Proxima's real position among the nearby stars —
    one universe, one Proxima. */
})();

/* ================= DEEP SPACE & MILKY WAY ================= */
var deepGroup=new THREE.Group(); scene.add(deepGroup);
DEEP.forEach(function(dobj,i){
 var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:dobj.t.indexOf('Galaxy')>=0||dobj.t.indexOf('galaxy')>=0?galaxyTex(dobj.c):dotTex,color:dobj.c,transparent:true,opacity:0.95,depthWrite:false,blending:THREE.AdditiveBlending}));
 /* ONE UNIVERSE: each marker sits at the object's REAL catalogue distance from
    the Sun on the unified log scale (uniLy). Directions are schematic (golden-
    angle spread) except Sagittarius A*, which uses its true RA/Dec — the Milky
    Way disc in this same scene is centred exactly there. */
 var R=uniLy(parseLy(dobj.dist)), dpos;
 if(dobj.n.indexOf('Sagittarius A*')===0){dpos=radecVec(17.761,-29.028,R)}
 else{var da=i*2.399, de2=Math.sin(i*1.7)*0.55; dpos=new THREE.Vector3(Math.cos(da)*Math.cos(de2)*R,Math.sin(de2)*R,Math.sin(da)*Math.cos(de2)*R)}
 sp.position.copy(dpos); sp.scale.setScalar(dobj.s); deepGroup.add(sp);
 var dm=DEEP_META[dobj.n]||dobj;
 /* REAL IMAGERY IN THE SCENE, not just in the panel: where a real telescope
    photo is bundled for this object, the marker itself becomes that photo.
    The photos sit on black sky, and additive blending drops black to
    transparent — so the galaxy/nebula appears in space as it does in the
    reference reels (glowing spirals and nebulae), not as a glowing dot. */
 if(dm.img){sp.scale.setScalar(dobj.s*1.8);queuePlanetTexture(dm.img,function(t){capStartupTexture(t,1024);t.colorSpace=THREE.SRGBColorSpace;sp.material.map=t;sp.material.color.set(0xffffff);sp.material.needsUpdate=true},function(){},window.UniverseRuntime?UniverseRuntime.BASE_TEX_PRIORITY.idle:20)}
 var rep=dm.img?'Actual telescope imagery — shown in this panel':(dm.imgKind&&dm.imgKind.indexOf('VISUALISATION')>=0)?'Scientific visualisation — no direct image exists; the marker is illustrative':(dm.imgKind?'Actual data image (radio reconstruction) — see caption':'Catalogue object — stylised navigation marker; no photo bundled for this object');
 var ud={name:dobj.n,type:'Deep space · '+dobj.t,fact:dobj.f,img:dm.img||null,imgCap:dm.imgCap||null,grid:[['Type',dobj.t],['Category',dm.cat||'—'],['Catalogue',dm.cat2||'—'],['Constellation',dm.con||'—'],['Distance',dobj.dist],['Imagery',dm.imgKind||'—'],['Representation',rep]],src:'Sources: Messier/NGC catalogues & <a href="https://science.nasa.gov/image-detail/" target="_blank" rel="noopener">NASA/ESA object pages</a>; imagery via the <a href="https://images.nasa.gov/" target="_blank" rel="noopener">NASA Image Library</a>. In the one universe, this marker sits at the object’s <b>real catalogue distance</b> from the Sun on the unified logarithmic scale; its direction is schematic, except Sagittarius A*, plotted at its true RA/Dec where the Milky Way disc is centred.'};
 sp.userData=ud; ud.obj=sp; REG[dobj.n.toLowerCase()]={obj:sp,ud:ud}; pickables.push(sp);
 var el=document.createElement('div');el.className='label';el.textContent=dobj.n;labelsEl.appendChild(el);labelItems.push({obj:sp,el:el,name:dobj.n,ud:ud,deep:true});
});
/* ===== FULL DEEP-SKY CATALOGUE — OpenNGC (CC BY-SA 4.0) =====
   Behind the curated markers above, the complete surveyed catalogue —
   496 objects (Messier + V-mag <= 10) from assets/data/deepsky.json —
   is plotted as a direction shell at each object's REAL J2000 RA/Dec,
   coloured by type and brightened by magnitude. The shell's radius is a
   chart radius, NOT a distance (the catalogue carries no distances) —
   the panel says so plainly. It lives in deepGroup, so the scale-layer
   fades govern it exactly like the curated markers. */
fetch('assets/data/deepsky.json').then(function(r){if(!r.ok)throw Error(r.status);return r.json()}).then(function(data){
 var objs=data.objects||[]; if(!objs.length)return;
 var N=objs.length,pos=new Float32Array(N*3),col=new Float32Array(N*3),c=new THREE.Color(),R=11800;
 var typeCol={G:0xbfdbfe,Gx:0xbfdbfe,E:0xfde68a,R:0xfde68a,Nb:0x7dd3fc,PN:0x4ade80,OCl:0x93c5fd,GCl:0xfef3c7,Cl:0x93c5fd};
 for(var i=0;i<N;i++){var o=objs[i],ra=o.ra_deg*Math.PI/180,dc=o.dec_deg*Math.PI/180;
  pos.set([R*Math.cos(dc)*Math.cos(ra),R*Math.sin(dc),R*Math.cos(dc)*Math.sin(ra)],i*3);
  c.set(typeCol[o.type]||0xa5b4fc);
  var b=o.mag!=null?Math.max(0.25,Math.min(1.1,1.15-0.09*o.mag)):0.5;
  col.set([c.r*b,c.g*b,c.b*b],i*3)}
 var g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3));
 var dp=new THREE.Points(g,new THREE.PointsMaterial({size:2.2,sizeAttenuation:false,map:dotTex,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0.7}));deepGroup.add(dp);freezeObsNode(dp);
}).catch(function(){reportLoadIssue('Deep-sky catalogue','catalogue points unavailable')});
var GALC=null,GALN=null;   // galactic centre position + disc normal, exposed by the builder below so the Milky Way view can frame the disc itself
var milkyGroup=new THREE.Group(); scene.add(milkyGroup);
(function(){
 var N=42000,pos=new Float32Array(N*3),col=new Float32Array(N*3),c=new THREE.Color();
 var seed=918273;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 // Illustrative four-arm barred spiral, deterministic geometry. This is
 // NOT a measured external photograph of our Galaxy.
 for(var i=0;i<N;i++){
  var arm=i%4,t=Math.pow(rnd(),.85),ang=arm*Math.PI/2+t*4.8+(rnd()-.5)*(.22+.30*t),r=14+t*300,y=(rnd()-.5)*(12*(1-t)+2);
  if(i<N*.12){r=55*Math.pow(rnd(),1.8);ang=rnd()*Math.PI*2;y=(rnd()-.5)*22*(1-r/60);}
  var xx=Math.cos(ang)*r,zz=Math.sin(ang)*r;if(i<N*.12)zz*=.48;
  pos.set([xx,y,zz],i*3);c.set(r<65?0xffe1aa:t<.65?0xf0f4ff:0x9ebcff);
  c.multiplyScalar(.65+.35*rnd());col.set([c.r,c.g,c.b],i*3);
 }
 var g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3));
 var pts=new THREE.Points(g,new THREE.PointsMaterial({size:3.0,sizeAttenuation:false,map:dotTex,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0.85}));
 milkyGroup.add(pts);
 var core=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xfbbf24,transparent:true,opacity:0.8,depthWrite:false,blending:THREE.AdditiveBlending})); core.scale.setScalar(16); milkyGroup.add(core);
 /* ONE UNIVERSE — no second Sun in this galaxy. The disc is scaled and rotated
    so the Sun's real location within it (the local point (120,0,60), ~26,000 ly
    from the centre) lands EXACTLY on the one real Sun at the scene origin:
    zoom in from the galaxy and you arrive at the actual solar system, planets
    and all. The galactic centre sits at Sagittarius A*'s real direction and
    log distance — the same point the Deep Space Sgr A* marker occupies. */
 var gcPos=radecVec(17.761,-29.028,uniLy(26670));
 var sunLocal=new THREE.Vector3(120,0,60), mwS=gcPos.length()/sunLocal.length();
 milkyGroup.scale.setScalar(mwS);
 milkyGroup.quaternion.setFromUnitVectors(sunLocal.clone().normalize(),gcPos.clone().negate().normalize());
 milkyGroup.position.copy(gcPos);
 GALC=gcPos.clone(); GALN=new THREE.Vector3(0,1,0).applyQuaternion(milkyGroup.quaternion);
 var sgrUd=(REG['sagittarius a*']||{}).ud; if(sgrUd){core.userData=sgrUd;pickables.push(core)}   // tapping the galactic-centre glow opens Sagittarius A* — the same object the Deep Space marker shows, at the same point
 var el=document.createElement('div');el.className='label';el.textContent='Galactic centre · Sagittarius A*';labelsEl.appendChild(el);labelItems.push({obj:core,el:el,name:'GalacticCentre',ud:{name:'Galactic centre',type:'Milky Way · centre'},milky:true});
})();

/* ================= PHASE 4: NEARBY STARS (logarithmic distance, real RA/Dec directions) ================= */
var starsGroup=new THREE.Group(); scene.add(starsGroup);
function radecVec(raH,decDeg,r){var ra=raH/24*Math.PI*2, dc=decDeg*D2R;return new THREE.Vector3(r*Math.cos(dc)*Math.cos(ra),r*Math.sin(dc),r*Math.cos(dc)*Math.sin(ra))}
(function(){
 /* ONE UNIVERSE: no fake Sun at the centre of this view — the centre IS the
    real Sun and its real solar system (same scene, same origin). Every star
    below is plotted outward from it at its real RA/Dec direction and its real
    catalogue distance on the unified logarithmic scale (uniLy). */
 NEARBY_STARS.forEach(function(st){
  var r=uniLy(st.d);
  var pos=radecVec(st.ra,st.dec,r); if(st.off)pos.x+=st.off[0]*6,pos.y+=st.off[1]*6,pos.z+=st.off[2]*6;
  var col=new THREE.Color(st.c);
  var mesh=new THREE.Mesh(new THREE.SphereGeometry(st.sz*2.4,20,20),new THREE.MeshBasicMaterial({color:col}));
  mesh.position.copy(pos);
  var glow=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:col,transparent:true,opacity:0.75,depthWrite:false,blending:THREE.AdditiveBlending})); glow.scale.setScalar(st.sz*17); mesh.add(glow);
  starsGroup.add(mesh);
  var ud={name:st.n,type:'Nearby star',fact:st.f,grid:[['Distance from Sun',st.d+' ly ('+(st.d*0.3066).toFixed(2)+' pc)'],['Spectral type',st.sp],['Constellation',st.con],['Position','RA '+(st.ra*15).toFixed(1)+'° · Dec '+(st.dec>=0?'+':'')+st.dec+'° (J2000)'],['Known planets',st.pl],['View scale','LOGARITHMIC distance — direction real (RA/Dec)']],src:'Sources: <a href="https://simbad.cds.unistra.fr/simbad/" target="_blank" rel="noopener">SIMBAD</a> / Gaia-class parallaxes; planets: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a> (candidates labelled as candidates).'};
  register(st.n,mesh,ud);
  /* register() tags labels as solar by default — retag the label item just added for the stars view */
  labelItems[labelItems.length-1].stars=true;
 });
})();

/* ============ SMOOTH BUBBLE SHELLS + SCALE-LAYER FADING ============
   The old shells (heliopause, observable edge) were WIREFRAME spheres — they
   read on screen as a weird green/blue grid cage, nothing like space. A bubble
   shell is a smooth fresnel bubble instead: a soft rim of light and a whisper
   of tint, no grid lines, from inside or outside.
   The layer fades solve the "every far view looks the same" problem: the
   scene is one universe, but each scale EMPHASISES its own layer and dims the
   others, and the cosmic web is distance-gated — it only fades in once the
   camera is OUTSIDE it (past ~6,000 units, full by ~7,000), so from the solar
   system, interstellar space or the Milky Way you never see the web cage
   wrapped around you; zoom out beyond it and the representation appears,
   which is the only way a web 93 billion ly across can be shown at all.
   The multiverse bubbles sit one gate further out (~6,900–7,700). The same
   distance-gating now applies to EVERY great shell (heliopause, termination
   shock, observable edge): a fresnel bubble viewed from deep inside draws
   one big rim ring across the screen — the "weird circle" — so each shell
   stays invisible until the camera travels out to it. */
var helioShells=[], edgeShellMat=null;   // shells whose visibility is distance-gated in updateLayerFades (see below)
function bubbleShell(r,hex,alpha){
 var mat=new THREE.ShaderMaterial({uniforms:{c:{value:new THREE.Color(hex)},a:{value:alpha}},
  vertexShader:'varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'varying vec3 vN;varying vec3 vV;uniform vec3 c;uniform float a;void main(){float i=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.6);gl_FragColor=vec4(c,1.0)*(i*0.9+0.035)*a;}',
  transparent:true,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,depthWrite:false});
 mat.userData.__bA=alpha;
 var m=new THREE.Mesh(new THREE.SphereGeometry(r,48,32),mat); m.raycast=function(){}; return m;
}
var mvGroup=null;
function tagLayerMats(root){root.traverse(function(o){var m=o.material;if(!m)return;
 if(m.uniforms&&m.uniforms.a&&m.userData.__bA===undefined)m.userData.__bA=m.uniforms.a.value;
 if(typeof m.opacity==='number'&&m.userData.__bOp===undefined)m.userData.__bOp=m.opacity;
 if(!m.isShaderMaterial)m.transparent=true})}
function setGroupFade(root,f){if(!root)return;root.visible=f>0.03;if(!root.visible)return;
 /* Camera movement calls this every frame; traversing four layer groups
    each time is pure CPU churn. Cache the material list (refreshed when
    the group's direct children change, e.g. the deep-sky catalogue
    landing) and skip writes when the fade has not moved. */
 var cache=root.userData.__fadeMats;
 if(!cache||cache.children!==root.children.length){
  cache={children:root.children.length,mats:[],last:null};
  root.traverse(function(o){if(o.material)cache.mats.push(o.material)});
  root.userData.__fadeMats=cache;
 }
 if(cache.last!==null&&Math.abs(cache.last-f)<0.001)return;
 cache.last=f;
 for(var i=0;i<cache.mats.length;i++){var m=cache.mats[i];
  if(m.uniforms&&m.uniforms.a)m.uniforms.a.value=(m.userData.__bA||0)*f;
  else if(typeof m.opacity==='number')m.opacity=(m.userData.__bOp!==undefined?m.userData.__bOp:1)*f}}
var layerCur={stars:1,deep:1,milky:1,cosmic:0}, layerTagged=false;
var layerFadeTargets={stars:0,deep:0,milky:0,cosmic:0};
function sstep(a,b,x){var t=(x-a)/(b-a);t=t<0?0:t>1?1:t;return t*t*(3-2*t)}
function updateLayerFades(dt){
 if(!layerTagged){layerTagged=true;[starsGroup,deepGroup,milkyGroup,cosmicGroup].forEach(tagLayerMats)}
 var camR=camera.position.length();
 var webD=sstep(6000,7000,camR), mvD=sstep(6900,7700,camR);
 /* Each scale must LOOK like itself: the far views used to cross-fade at
    0.3–0.6, so stars, galaxy disc, deep-sky photos and web all showed at
    once in every view and every view read as the same starfield. Now the
    active scale sits at full strength and the others fall to a whisper. */
 var T=layerFadeTargets;T.stars=0.7;T.deep=0.35;T.milky=0.4;T.cosmic=0.5;
 if(mode==='stars'){T.stars=1;T.deep=0.15;T.milky=0.15;T.cosmic=0.4}
 else if(mode==='exo'){T.stars=0.9;T.deep=0.2;T.milky=0.2;T.cosmic=0.35}
 else if(mode==='deep'){T.deep=1;T.milky=0;T.cosmic=0;T.stars=0.25}
 else if(mode==='milkyway'){T.milky=1;T.deep=0;T.cosmic=0;T.stars=0.12}
 else if(mode==='cosmic'){T.cosmic=1;T.deep=0.08;T.milky=0;T.stars=0.12}
 else if(mode==='interstellar'){T.stars=0.55;T.deep=0;T.milky=0;T.cosmic=0}
 /* fix3 — in the simulation the log-scale schematic layers (nearby-star
    markers, deep-sky markers, Milky Way disc, cosmic web) are not real
    objects at those positions/brightnesses, so they render nothing. The real
    HYG star points live in the scene itself, not in these groups, and stay.
    The fade is INSTANT in the sim (not lerped): under a starved frame loop
    the lerp would leave the markers half-visible for minutes. */
 if(simTrueScaleActive()){T.stars=0;T.deep=0;T.milky=0;T.cosmic=0;layerCur.stars=0;layerCur.deep=0;layerCur.milky=0;layerCur.cosmic=0;}
 T.cosmic*=webD;
 /* THE CIRCLE: a fresnel bubble seen from deep inside draws one big rim
    ring across the screen — the "weird circle" hanging over the solar
    system. So every great shell is DISTANCE-GATED like the web: invisible
    while you are well inside it, materialising only as you travel out to
    it and beyond — which is also the only way its hugeness can be felt.
    Solar-system framing (~1,500 units) sits well inside both heliosphere
    shells (1,880 / 2,400), so the planets are never ringed; the
    Interstellar framing (~3,000) is outside both, so the bubble is there
    in full. The observable-edge shell likewise only forms as the camera
    crosses out through it (~6,250–6,950). */
 for(var hs=0;hs<helioShells.length;hs++){var hsh=helioShells[hs];hsh.mat.uniforms.a.value=(mode==='interstellar'&&!simTrueScaleActive()?hsh.base:0)*sstep(hsh.r*0.85,hsh.r*1.15,camR)}
 if(edgeShellMat)edgeShellMat.userData.__bA=0.10*sstep(6250,6950,camR);
 var k=dampK(2.45,dt);
 layerCur.stars+=(T.stars-layerCur.stars)*k; layerCur.deep+=(T.deep-layerCur.deep)*k;
 layerCur.milky+=(T.milky-layerCur.milky)*k; layerCur.cosmic+=(T.cosmic-layerCur.cosmic)*k;
 setGroupFade(starsGroup,layerCur.stars); setGroupFade(deepGroup,layerCur.deep);
 setGroupFade(milkyGroup,layerCur.milky); setGroupFade(cosmicGroup,layerCur.cosmic);
 if(mvGroup)setGroupFade(mvGroup,layerCur.cosmic*mvD);
}

/* ================= PHASE 4: COSMIC WEB (schematic directions, logarithmic distances) ================= */
var cosmicGroup=new THREE.Group(); scene.add(cosmicGroup);
(function(){
 /* ONE UNIVERSE: no marker ball for the Local Group at the centre — the centre
    of this scene is the real Sun, inside the real Milky Way, inside the Local
    Group. You are not looking at your home from outside a diorama; the whole
    scene IS your home, and these structures surround it. (The Local Group's
    info entry lives in the catalogue — see the Cosmic Web panel.) */
 COSMIC.forEach(function(cx,i){
  var ang=i*2.399, r=uniLy(cx.dMly*1e6);
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:cx.t.indexOf('void')>=0?dotTex:galaxyTex(cx.c),color:cx.c,transparent:true,opacity:cx.t.indexOf('void')>=0?0.4:0.95,depthWrite:false,blending:THREE.AdditiveBlending}));
  sp.position.set(Math.cos(ang)*r,Math.sin(i*1.7)*22,Math.sin(ang)*r); sp.scale.setScalar(cx.s); cosmicGroup.add(sp);
  var ud={name:cx.n,type:'Large-scale structure · '+cx.t,fact:cx.f,grid:[['Type',cx.t],['Distance',cx.dist],['View scale','LOGARITHMIC distance · SCHEMATIC direction'],['Representation','Illustrative map marker — real distance in this panel']],src:'Sources: published cluster/supercluster catalogues (NASA/IPAC Extragalactic Database class data). This view is a labelled schematic map — it never claims true scale or true direction.'};
  sp.userData=ud; ud.obj=sp; REG[cx.n.toLowerCase()]={obj:sp,ud:ud}; pickables.push(sp);
  var el=document.createElement('div');el.className='label';el.textContent=cx.n;labelsEl.appendChild(el);labelItems.push({obj:sp,el:el,name:cx.n,ud:ud,cosmic:true});
 });
 /* THE WEB ITSELF — until now the "cosmic web" was eight markers and a
    wireframe ball. This is the structure itself, the way large-scale-structure
    simulations (Millennium, Illustris) draw it: cluster nodes joined by
    glowing filaments of galaxies, with true voids between — including a kept-
    empty hole at the Boötes Void. Generated once from a fixed seed, so it is
    the same web every visit. It lives in cosmicGroup, whose layer fade keeps
    it invisible until the camera has zoomed OUT of it: you only ever see the
    web as a representation from outside, never as a cage around the planets. */
 (function(){
  var seed=987123; function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  var centres=[];
  COSMIC.forEach(function(cx,i){var ang=i*2.399,r=uniLy(cx.dMly*1e6);centres.push(new THREE.Vector3(Math.cos(ang)*r,Math.sin(i*1.7)*22,Math.sin(ang)*r))});
  for(var ci=0;ci<16;ci++){var th=rnd()*Math.PI*2,ph=Math.acos(2*rnd()-1),rr=4300+rnd()*1900;centres.push(new THREE.Vector3(rr*Math.sin(ph)*Math.cos(th),rr*Math.cos(ph)*0.7,rr*Math.sin(ph)*Math.sin(th)))}
  var voidPos=centres[7];   // COSMIC[7] is the Boötes Void — keep its hole empty
  var nodes=[];
  centres.forEach(function(c){var n=6+Math.floor(rnd()*5);for(var k=0;k<n;k++)nodes.push(new THREE.Vector3(c.x+(rnd()-0.5)*130,c.y+(rnd()-0.5)*70,c.z+(rnd()-0.5)*130))});
  var segs=[];
  nodes.forEach(function(nd,i){var ds=[];nodes.forEach(function(o,j){if(j!==i)ds.push([nd.distanceTo(o),j])});ds.sort(function(a,b){return a[0]-b[0]});
   for(var k=0;k<2&&k<ds.length;k++){var j=ds[k][1];if(j>i)segs.push([nd,nodes[j]])}});
  // Connect distinct clusters as well as the tiny intra-cluster links.
  // This is a deterministic schematic, not a measured galaxy survey.
  centres.forEach(function(c,i){if(c===voidPos)return;var near=centres.map((v,j)=>[v.distanceTo(c),j]).filter(x=>x[1]!==i&&centres[x[1]]!==voidPos).sort((a,b)=>a[0]-b[0]);for(const [,j] of near.slice(0,3)){if(j>i)segs.push([c,centres[j]]);}});
  var lp=[];segs.forEach(function(s){lp.push(s[0].x,s[0].y,s[0].z,s[1].x,s[1].y,s[1].z)});
  var lg=new THREE.BufferGeometry(); lg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(lp),3));
  cosmicGroup.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0xa78bfa,transparent:true,opacity:0.24,blending:THREE.AdditiveBlending,depthWrite:false})));
  var pp=[],pc=[],cA=new THREE.Color(0xc4b5fd),cB=new THREE.Color(0xf5d0fe),cC=new THREE.Color(0xf0abfc),tc=new THREE.Color();
  segs.forEach(function(s){for(var k=0,steps=Math.max(22,Math.min(180,Math.ceil(s[0].distanceTo(s[1])/12)));k<steps;k++){var t=k/steps;
   var pv=new THREE.Vector3(s[0].x+(s[1].x-s[0].x)*t+(rnd()-0.5)*16,s[0].y+(s[1].y-s[0].y)*t+(rnd()-0.5)*16,s[0].z+(s[1].z-s[0].z)*t+(rnd()-0.5)*16);
   if(pv.distanceTo(voidPos)<110)continue; pp.push(pv.x,pv.y,pv.z); var u=rnd(); tc.copy(u<0.45?cA:u<0.75?cB:cC); pc.push(tc.r,tc.g,tc.b)}});
  for(var f=0;f<700;f++){var th2=rnd()*Math.PI*2,ph2=Math.acos(2*rnd()-1),rr2=380+rnd()*500;
   var fv=new THREE.Vector3(rr2*Math.sin(ph2)*Math.cos(th2),rr2*Math.cos(ph2)*0.7,rr2*Math.sin(ph2)*Math.sin(th2));
   if(fv.distanceTo(voidPos)<110)continue; pp.push(fv.x,fv.y,fv.z); tc.copy(cA).multiplyScalar(0.55); pc.push(tc.r,tc.g,tc.b)}
  var pg=new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pp),3)); pg.setAttribute('color',new THREE.BufferAttribute(new Float32Array(pc),3));
  cosmicGroup.add(new THREE.Points(pg,new THREE.PointsMaterial({size:2.4,sizeAttenuation:false,map:dotTex,vertexColors:true,transparent:true,opacity:0.8,blending:THREE.AdditiveBlending,depthWrite:false})));
 })();
 /* ============ THE EDGE OF THE OBSERVABLE UNIVERSE — and beyond it, honestly labelled ============ */
 var edgeR=uniLy(4.65e10);
 var edge=bubbleShell(edgeR,0x7dd3fc,0.5);   // a smooth fresnel bubble — the old wireframe sphere read as a grid cage, nothing like a horizon
 cosmicGroup.add(edge); edgeShellMat=edge.material;   // updateLayerFades gates its base alpha by camera distance — the shell forms only as you cross out of it
 register('Edge of the observable universe',edge,{name:'Edge of the observable universe',view:'cosmic',type:'Large-scale structure · the observable limit',fact:'Everything humanity can ever see sits inside this shell: the observable universe, ~93 billion light-years across (46.5 billion in every direction). Its edge is not a wall in space — it is a horizon in time: light from farther away has not had the 13.8 billion years since the Big Bang to reach us, and cosmic expansion carries those regions away faster than their light can cross. Every object in this entire scene — the Sun, the stars, the galaxies, the cosmic web — lives inside this one shell, in this one universe.',grid:[['Diameter','≈93 billion ly'],['Radius','≈46.5 billion ly'],['Age of the universe','13.8 billion years'],['Galaxies inside','~200 billion – 2 trillion (estimates)'],['View scale','LOGARITHMIC — this shell is the outer rung of the one scale']],src:'Sources: Planck-collaboration cosmology; <a href="https://science.nasa.gov/universe/" target="_blank" rel="noopener">NASA — the universe</a>.'});
 labelItems[labelItems.length-1].cosmic=true;
 var epi=pickables.indexOf(edge); if(epi>=0)pickables.splice(epi,1);   // the shell is scenery — never blocks clicks
 /* The multiverse: SPECULATIVE. No observation supports it; it is drawn faint,
    outside the observable shell, and labelled as hypothesis everywhere. It used
    to be three flat rings — that is not what was asked for. Each bubble below
    is drawn as a whole OTHER universe: a smooth shell with its OWN miniature
    cosmic web of filaments inside it, so the outermost view is not one web in
    one big circle but many universes, each containing a web of its own. There
    is no real data or real texture for any of this — none exists — so the
    bubbles are honest schematic art, labelled SPECULATIVE at every step. */
 mvGroup=new THREE.Group(); cosmicGroup.add(mvGroup);
 var MV_COLS=[0xa78bfa,0x67e8f9,0xfda4af,0xfde68a,0x86efac,0x93c5fd];
 var mvFact='This bubble is one of six drawn beyond the edge of the observable universe, standing for the MULTIVERSE hypothesis — other universes possibly spawned by eternal inflation or suggested by some interpretations of quantum mechanics. Each bubble is drawn containing its own cosmic web of filaments, because that is the picture the hypothesis paints: not one universe with one web, but many universes, each with a web of its own. Be clear about what this is: there is NO observational evidence for any other universe, no data, no catalogue, no measurement, and no real texture exists to copy — these are schematic representations of an idea, drawn outside everything real and labelled speculation. They are not astronomy data and this app never presents them as any.';
 var mvGrid=[['Status','HYPOTHETICAL — unobserved, possibly unobservable'],['Evidence','None'],['Ideas behind it','Eternal inflation · string landscape · many-worlds'],['In this scene','Six bubble universes beyond the observable edge, each with its own web inside, deliberately faint']];
 var mvSrc='No source exists — that is the point. Contrast: <a href="https://science.nasa.gov/universe/" target="_blank" rel="noopener">NASA — the observable universe (what is actually known)</a>.';
 for(var mi=0;mi<6;mi++){
  var ma=mi*2.399+0.8, mr2=edgeR+330+mi*125, br=108+mi*13;
  var bg=new THREE.Group(); bg.position.set(Math.cos(ma)*mr2,Math.sin(mi*1.9)*190,Math.sin(ma)*mr2); mvGroup.add(bg);
  bg.add(bubbleShell(br,MV_COLS[mi],0.62));
  /* this bubble's OWN cosmic web — filament points in its local frame */
  var bseed=987654+mi*7919; function brnd(){bseed=(bseed*1664525+1013904223)>>>0;return bseed/4294967296}
  var bcen=[]; for(var bc=0;bc<7;bc++){var bth=brnd()*Math.PI*2,bph=Math.acos(2*brnd()-1),brr=br*0.55*brnd();bcen.push(new THREE.Vector3(brr*Math.sin(bph)*Math.cos(bth),brr*Math.cos(bph)*0.7,brr*Math.sin(bph)*Math.sin(bth)))}
  var bp=[],bpc=[],bc1=new THREE.Color(MV_COLS[mi]),bc2=new THREE.Color(0xffffff),btc=new THREE.Color();
  bcen.forEach(function(c){for(var bk=0;bk<64;bk++){var bt=brnd(),o=bcen[Math.floor(brnd()*bcen.length)];
   bp.push(c.x+(o.x-c.x)*bt+(brnd()-0.5)*br*0.16, c.y+(o.y-c.y)*bt+(brnd()-0.5)*br*0.16, c.z+(o.z-c.z)*bt+(brnd()-0.5)*br*0.16);
   btc.copy(brnd()<0.7?bc1:bc2); bpc.push(btc.r,btc.g,btc.b)}});
  var bpg=new THREE.BufferGeometry(); bpg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(bp),3)); bpg.setAttribute('color',new THREE.BufferAttribute(new Float32Array(bpc),3));
  bg.add(new THREE.Points(bpg,new THREE.PointsMaterial({size:2.7,map:dotTex,vertexColors:true,transparent:true,opacity:0.92,blending:THREE.AdditiveBlending,depthWrite:false})));
  var bsp=new THREE.Sprite(new THREE.SpriteMaterial({map:galaxyTex('#ffffff'),color:MV_COLS[mi],transparent:true,opacity:0.85,depthWrite:false,blending:THREE.AdditiveBlending}));
  bsp.scale.setScalar(br*0.5); bg.add(bsp);
  var bud={name:mi===0?'Multiverse — hypothetical bubble universes':'Bubble universe '+(mi+1)+' — speculative',view:'cosmic',type:'Beyond the observable universe · SPECULATIVE',fact:mvFact,grid:mvGrid,src:mvSrc};
  register(bud.name,bsp,bud);
  labelItems[labelItems.length-1].cosmic=true}
})();

/* ================= THE HELIOSPHERE — wrapped around the REAL solar system =================
   ONE UNIVERSE: there is no separate interstellar diorama and no second Sun.
   The termination shock (~94 AU) and heliopause (~120 AU) are shells in the
   SOLAR group, centred on the one real, textured Sun, drawn on the solar
   system's own TRUE proportional scale (dispDist — 1 AU = 20 units) — so the real planets, moons
   and spacecraft orbit INSIDE the bubble, exactly as they should, and both
   Voyagers (flown by the spacecraft engine at dispDist positions — ~3,254 and
   ~2,766 units at their 2025 reference distances, climbing yearly) sit OUTSIDE the heliopause shell (~2,400 units), exactly as they
   should. Beyond the bubble: the Oort cloud shell (log-compressed, labelled),
   the interstellar wind streaming past, and Proxima Centauri at the unified
   log light-year scale in its real direction. */
var ismPts=null, ismBase=null, ismPhase=null, ISM_N=420;
var oortPts=null, oortMk=null, proximaMk=null, proximaLine=null;   // fix3: sim hides these schematic markers
var ISM_DIR=new THREE.Vector3(0.83,-0.14,0.42).normalize();
(function(){
 function shell(r,color,op,name,ud){var m=bubbleShell(r,color,op*2.8);solarGroup.add(m);helioShells.push({mat:m.material,base:op*2.8,r:r,mesh:m});register(name,m,ud);labelItems[labelItems.length-1].inter=true;   // smooth fresnel bubble — the old wireframe sphere was the green grid cage in the user's screenshot; updateLayerFades distance-gates it so its rim never rings the solar system from inside
  var pi=pickables.indexOf(m);if(pi>=0)pickables.splice(pi,1);return m}   // shells are scenery — never block clicks to the Voyagers inside them
 shell(dispDist(94),0x38bdf8,0.15,'Termination shock (94 AU)',{name:'Termination shock (94 AU)',view:'interstellar',type:'Interstellar · heliosphere boundary',fact:'Where the solar wind, supersonic for its whole journey, abruptly slows to subsonic speeds as it begins to feel the interstellar medium. Voyager 1 crossed it in December 2004 at 94.0 AU; Voyager 2 crossed in 2007 at 83.7 AU — the boundary is not a perfect sphere, which is why the two crossings differ.',grid:[['Voyager 1 crossing','Dec 2004 · 94.0 AU'],['Voyager 2 crossing','2007 · 83.7 AU'],['Solar wind beyond it','Slows, heats, turns'],['View scale','Same one scene — the Solar System’s true proportional AU scale (1 AU = 20 units); the real planets orbit inside this shell']],src:'Source: <a href="https://science.nasa.gov/mission/voyager/" target="_blank" rel="noopener">NASA Voyager mission</a>.'});
 shell(dispDist(120),0x4ade80,0.22,'Heliopause (120 AU)',{name:'Heliopause (120 AU)',view:'interstellar',type:'Interstellar · the edge of the Sun’s bubble',fact:'The true border of interstellar space: beyond it, the solar wind stops and the plasma, particles and magnetic field are those of the local interstellar medium. Voyager 1 crossed on 25 Aug 2012 — the first human-made object in interstellar space. Its plasma instrument had failed, so the crossing was proven by a solar eruption’s ripples and galactic cosmic rays, not a direct wind reading. In this one universe the shell wraps the actual solar system — zoom in through it and the real planets are inside, and both Voyagers fly outside it.',grid:[['Voyager 1 crossing','25 Aug 2012 · ~121.6 AU'],['Voyager 2 crossing','5 Nov 2018 · ~119 AU'],['Beyond it','Interstellar medium — other stars’ winds'],['View scale','Same one scene — the Solar System’s true proportional AU scale (1 AU = 20 units); the real planets orbit inside this shell, both Voyagers outside it']],src:'Source: <a href="https://science.nasa.gov/mission/voyager/" target="_blank" rel="noopener">NASA Voyager mission</a>.'});
 /* Oort cloud — a spherical shell of icy bodies, ~2,000 to ~100,000 AU */
 var N=2600,opos=new Float32Array(N*3);
 for(var i=0;i<N;i++){var th=Math.random()*Math.PI*2,ph=Math.acos(2*Math.random()-1),rr=oortR(2000)+Math.random()*(oortR(100000)-oortR(2000));opos.set([rr*Math.sin(ph)*Math.cos(th),rr*Math.cos(ph)*0.82,rr*Math.sin(ph)*Math.sin(th)],i*3)}
 var og=new THREE.BufferGeometry(); og.setAttribute('position',new THREE.BufferAttribute(opos,3));
 oortPts=new THREE.Points(og,new THREE.PointsMaterial({size:1.6,map:dotTex,color:0xbae6fd,transparent:true,opacity:0.65,depthWrite:false})); solarGroup.add(oortPts);
 var omk=new THREE.Sprite(new THREE.SpriteMaterial({map:ringTexC,color:0xbae6fd,transparent:true,opacity:0.8,depthWrite:false})); omk.scale.setScalar(7); omk.position.set(oortR(10000),26,0); solarGroup.add(omk); oortMk=omk;
 register('Oort cloud',omk,{name:'Oort cloud',view:'interstellar',type:'Interstellar · comet reservoir',fact:'A vast spherical shell of perhaps trillions of icy bodies left over from the planets’ formation, stretching from ~2,000 AU to ~100,000 AU — nearly a third of the way to Proxima Centauri. Passing stars and the galactic tide occasionally knock one inward: that is where long-period comets come from. No Oort object has ever been seen directly; its existence is inferred from comet orbits (Oort, 1950). The marker sits at 10,000 AU on the shell’s log scale — and the whole shell wraps the real solar system in this same scene.',grid:[['Inner edge','~2,000 AU'],['Outer edge','~100,000 AU (~1.6 ly)'],['Bodies','Trillions (estimated)'],['Directly observed','None — inferred from comets'],['View scale','LOGARITHMIC shell beyond the heliopause — labelled; inside Proxima’s distance, as in reality']],src:'Source: <a href="https://science.nasa.gov/solar-system/comets/" target="_blank" rel="noopener">NASA — comets & the Oort cloud</a>.'});
 labelItems[labelItems.length-1].inter=true;
 /* interstellar wind — particles of the local interstellar medium streaming past */
 ismBase=new Float32Array(ISM_N*3); ismPhase=new Float32Array(ISM_N);
 for(var j=0;j<ISM_N;j++){var bx=(Math.random()-0.5)*5600,by=(Math.random()-0.5)*2400,bz=(Math.random()-0.5)*5600;ismBase.set([bx,by,bz],j*3);ismPhase[j]=Math.random()*1400}
 var ig=new THREE.BufferGeometry(); ig.setAttribute('position',new THREE.BufferAttribute(ismBase.slice(),3));
 ismPts=new THREE.Points(ig,new THREE.PointsMaterial({size:5,map:dotTex,color:0x93c5fd,transparent:true,opacity:0.5,depthWrite:false})); solarGroup.add(ismPts);
 /* Voyager trajectories remain available as data-only navigation anchors. */
 /* the nearest star, in its real direction, at the unified log-scale distance —
    the same point where the Nearby Stars Proxima and its exoplanet system sit */
 var pp=radecVec(14.495,-62.68,uniLy(4.2465));
 var pm=new THREE.Mesh(new THREE.SphereGeometry(2.2,16,16),new THREE.MeshBasicMaterial({color:0xf87171})); pm.position.copy(pp); solarGroup.add(pm); proximaMk=pm;
 var pgl=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xf87171,transparent:true,opacity:0.8,depthWrite:false,blending:THREE.AdditiveBlending})); pgl.scale.setScalar(13); pm.add(pgl);
 proximaLine=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),pp.clone()]),new THREE.LineBasicMaterial({color:0xf87171,transparent:true,opacity:0.22})); solarGroup.add(proximaLine);
 register('Proxima Centauri — 4.24 ly this way',pm,{name:'Proxima Centauri — 4.24 ly this way',view:'interstellar',type:'Interstellar · nearest star',fact:'The nearest star to the Sun: 4.2465 light-years — 268,000 AU — in this real direction (RA 14h 29m, Dec −62° 41′). On the unified log scale it sits just beyond the Oort cloud’s shell — exactly where the Nearby Stars view and the Proxima exoplanet system place it, because it is the same point in the same universe. At Voyager 1’s speed, the trip would take ~73,000 years.',grid:[['Distance','4.2465 ly · 268,000 AU'],['Direction','Real RA / Dec (J2000)'],['At Voyager 1 speed','~73,000 years'],['View scale','Unified LOGARITHMIC ly scale — the one scene scale beyond the planets']],src:'Sources: <a href="https://simbad.cds.unistra.fr/simbad/" target="_blank" rel="noopener">SIMBAD</a> parallax; <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'});
 labelItems[labelItems.length-1].inter=true;
})();
function updateInterstellar(){
 /* only the interstellar wind animates here now — the Voyagers are flown by
    the main spacecraft engine in the same group */
 if(ismPts&&ismPts.visible){var pa=ismPts.geometry.attributes.position;var drift=(visT*38)%1400;
  for(var i=0;i<ISM_N;i++){var off=((ismPhase[i]+drift)%1400)-700;pa.setXYZ(i,ismBase[i*3]+ISM_DIR.x*off,ismBase[i*3+1]+ISM_DIR.y*off,ismBase[i*3+2]+ISM_DIR.z*off)}
  pa.needsUpdate=true}
}

/* ================= PHASE 4: VISITABLE EXOPLANET SYSTEMS (NASA Exoplanet Archive) ================= */
function showExoSystem(id,fly){
 /* every host star always stays in the one scene; only the visited system's
    planets subgroup is shown */
 Object.keys(exoSysPlanets).forEach(function(k){exoSysPlanets[k].visible=(k===id)});
 currentExoSys=id;
 if(mode!=='exo')setMode('exo');
 if(fly!==false){resetView();var h=exoSysHosts[id];if(h)showInfo(h)}
}
EXO_SYSTEMS.forEach(function(sys){
 /* ONE UNIVERSE: the system group sits at the host star's real place — real
    catalogue distance on the unified log scale, real RA/Dec direction from
    the Sun. The host star mesh is always in the scene; its planets (in a
    subgroup) appear when the system is visited. Its own light lights them. */
 var grp=new THREE.Group(); grp.position.copy(radecVec(sys.ra,sys.dec,uniLy(parseLy(sys.dist)))); exoGroup.add(grp); exoSysGroups[sys.id]=grp;
 var sysLight=new THREE.PointLight(sys.sp.includes('red dwarf')?0xffc7a3:sys.sp.includes('orange dwarf')?0xffe0bb:0xfff4e4,1200,0,1.55); grp.add(sysLight);
 var planetsG=new THREE.Group(); planetsG.visible=false; grp.add(planetsG); exoSysPlanets[sys.id]=planetsG;
 var scol=new THREE.Color(sys.col);
 var star=new THREE.Mesh(new THREE.SphereGeometry(sys.starR,28,28),new THREE.MeshBasicMaterial({color:scol})); grp.add(star);
 var sg=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:scol,transparent:true,opacity:0.7,depthWrite:false,blending:THREE.AdditiveBlending})); sg.scale.setScalar(sys.starR*5.5); grp.add(sg);
 var hud={name:sys.host,type:'Star · '+sys.sp,sysId:sys.id,fact:'Host star of the '+sys.host+' system, '+sys.dist+' from Earth. '+(sys.candidate?'Its planets are radial-velocity CANDIDATES — reported signals, not yet confirmed; they are labelled as candidates everywhere in this app.':'All planets here are confirmed entries in the NASA Exoplanet Archive.')+' In the one universe it sits at its real distance (log scale) and real RA/Dec direction from the Sun, among the nearby stars; planet spacing inside the system is illustrative (log-spaced) so the whole system fits on screen — periods, radii and masses are the real archive values.',grid:[['Distance from Earth',sys.dist],['Direction','RA/Dec (J2000) — placed at its real direction from the Sun'],['Spectral type',sys.sp],['Planets shown',sys.planets.length+(sys.candidate?' (candidates)':' confirmed')],['Catalogue','NASA Exoplanet Archive'],['View scale','Illustrative spacing inside the system · real periods & sizes (relative)']],src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'};
 register(sys.host,star,hud); exoSysHosts[sys.id]=hud;
 sys.planets.forEach(function(pl,i){
  var d=7.5+i*5.4+Math.log10(pl.per+1)*2.2, rVis=0.45+Math.min(pl.radRe||2,4)*0.42;
  var m=new THREE.Mesh(new THREE.SphereGeometry(rVis,24,24),new THREE.MeshStandardMaterial({color:pl.hz.includes('giant')||pl.hz.includes('Jupiter')?0xb8aa98:0x88817a,roughness:0.85}));
  var pts=[];for(var k=0;k<=90;k++){var a=k/90*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(a)*d,0,Math.sin(a)*d))}
  planetsG.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x475569,transparent:true,opacity:0.6})));
  planetsG.add(m);
  var perStr=pl.per<1000?pl.per+' days':(pl.per/365.25).toFixed(2)+' years ('+pl.per.toLocaleString('en-US')+' days)';
  var pud={name:pl.n,type:'Exoplanet · '+sys.host+' system',sysId:sys.id,fact:(pl.status?pl.status+'. ':'')+'A '+(pl.hz.indexOf('Yes')===0?'habitable-zone':'catalogued')+' world around '+sys.host+', '+sys.dist+' away. Values below are the NASA Exoplanet Archive figures'+(pl.mass.indexOf('minimum')>=0?' — “minimum” masses come from radial velocity, which measures mass × sin(inclination)':'')+'.',grid:[['Host star',sys.host],['Distance from Earth',sys.dist],['Orbital period',perStr],['Radius',pl.rad],['Mass',pl.mass],['Discovery',pl.yr+' · '+pl.method],['Habitable zone',pl.hz]].concat(pl.status?[['Status',pl.status]]:[]),src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>. Position in this system view is illustrative; orbital period is real and drives its motion here.'};
  var giant=pl.hz.includes('giant')||pl.hz.includes('Jupiter');/* No atmosphere glow (2026-12-10): the illustrative gas-giant rim that used to be drawn here is deleted — no fake halo on any exoplanet. */pud.grid.push(['Atmospheric evidence',pl.n==='HD 209458 b'?'Atmosphere detected; optical appearance not resolved':giant?'Gas giant atmosphere inferred; optical appearance not resolved':'Unconstrained; no atmosphere assumed in rendering']);pud.grid.push(['Rendering','Illustrative neutral albedo and host-star illumination; not measured surface imagery']);register(pl.n,m,pud); exoRecs.push({mesh:m,d:d,per:pl.per,phase:i*1.9+sys.id.length});
 });
});
exoSysHosts.trappist=REG['trappist-1'].ud;

/* ================= POSITION ENGINE ================= */
var tmpV=new THREE.Vector3(), tmpV2=new THREE.Vector3();
function craftAU(cr,d){var measured=voyagerVector(cr.id,d==null?simMs:J2000+d*86400000);if(measured)return Math.hypot(...measured)/AU_KM;var yrs=((d==null?simMs:J2000+d*86400000)-(cr._refMs??(cr._refMs=Date.parse(cr.refDate))))/(365.25*86400000);return cr.refAU+cr.auPerYr*yrs}
/* ================= fix3 — TRUE ANGULAR SIZE IN THE SIMULATION (2026-12-08) ===
   Governing rule: in the real simulation every object is as it is in real
   life — true size, true distance, true brightness, true visibility from
   where the camera actually is. If it is too small to see, you do not see it.
   The observatory view (solar / spacecraft / moons / deep / stars / exo /
   milkyway / cosmic / interstellar modes) keeps its enlarged models, reticles,
   markers and panels; the simulation does not.
   SIMULATION = flight mode, surface mode, orbiting (simOrbit set), a real
   voyage running (travelAnim), a spacecraft flight active, or standing on a
   surface. In those states:
   - spacecraft/rovers: hidden unless their TRUE angular size from the camera
     is >= ~1 px; when shown, the model is scaled so its screen size equals
     its true angular size. With a physical flight the range is the ship's
     real SI range (so a rover appears at its true angular size only on
     arrival at close range). Without a physical viewpoint there is nothing
     to scale from — and the proof holds anyway: the largest craft position
     (Clipper, 30 m) at the closest reachable camera distance (0.35 units)
     subtends 2.6e-6 rad, ~500x below one pixel, so hiding is exactly right,
     not an approximation.
   - the Sun: scaled to its true angular size (0.53 deg from Earth), floored
     at the approved minimum bright point (~1.5 px); its additive glow sprite
     is observatory-only.
   - log-scale schematic layers (nearby-star markers, deep-sky markers,
     Milky Way disc, cosmic web, exoplanet systems), the decorative nebula
     glows, the asteroid-belt dots, the ISM drift points, the Oort shell +
     marker, the Proxima marker + guide line, and the orbit path lines are
     all hidden. The real HYG star catalogue (true positions, magnitude-scaled
     brightness, ~1 px point sources) stays, as does the surface sky, which
     already renders bodies at true angular size.
   - atmosphere shells shrink from their 1.28x aura to a thin 1.04x limb at
     0.4x opacity; Halley's nucleus hides beyond 3 AU, where it has no coma.
   Labels and info panels in the sim are NOT gated here — the sim-labels
   agent owns those; this change covers rendered scale/markers/reticles. */
function simTrueScaleActive(){return mode==='flight'||mode==='surface'||!!simOrbit||!!travelAnim||(typeof flight!=='undefined'&&flight.active)||surfaceActive;}
function simPixelAngle(){return (camera.fov*Math.PI/180)/Math.max(1,innerHeight);}
function simCraftTheta(cr){
 /* True angular size (radians) of a craft from the camera. Only a physical
    flight defines the camera's real position (the camera rides the ship):
    the target's range is flight.range (frozen at arrival); any other craft's
    range is its SI separation from the ship. Anything else returns null. */
 if(typeof flight!=='undefined'&&flight.active&&flight.physical){
  var sizeM=CRAFT_SIZE_M[cr.id]||3, dist;
  if(cr.id===flight.targetKey){dist=flight.range||0;}
  else{var p=physicalBody(cr.id,simMs); if(!p)return 0; var s=flight.physical.p; dist=Math.hypot(p[0]-s[0],p[1]-s[1],p[2]-s[2]);}
  if(!(dist>0))return 0;
  return 2*Math.atan(sizeM/2/dist);
 }
 return null;
}
function applyTrueScaleSim(){
 var sim=simTrueScaleActive();
 if(exoGroup)exoGroup.visible=!sim;
 if(simulationSky){orientAppSky(simulationSky,camera.position);setSkyOpacity(simulationSky,SETTINGS.stars&&SETTINGS.quality!=='performance'?1:0);}
 nebulaSprites.forEach(function(m){m.visible=!sim;});
 beltPts.forEach(function(p){p.visible=!sim;});
 if(ismPts)ismPts.visible=!sim;
 if(oortPts)oortPts.visible=!sim;
 if(oortMk)oortMk.visible=!sim;
 if(proximaMk)proximaMk.visible=!sim;
 if(proximaLine)proximaLine.visible=!sim;
 orbitLines.forEach(function(l){l.visible=SETTINGS.orbits&&!sim;});
 if(halleyMesh)halleyMesh.visible=!sim||halleyMesh.position.length()<60;   // 60 units = 3 AU: no coma beyond that
 if(shipGroup&&shipGroup.userData.ring)shipGroup.userData.ring.visible=!sim;
 Object.keys(planetRecs).forEach(function(id){var m=planetRecs[id].mesh; if(!m)return;
  m.children.forEach(function(ch){if(!ch.userData.atmoShell)return;
   /* Glowy atmosphere (2026-12-10): the halo shell is NEVER shown in the
      observatory — only the simulation keeps it, shrunk to a true thin
      limb. In observation mode every planet shows its bare globe. */
   ch.visible=sim;
   if(sim){ch.scale.setScalar(1.04/1.28); ch.material.uniforms.a.value=(ch.userData.baseA||0.8)*0.4;}
   else{ch.scale.setScalar(1); ch.material.uniforms.a.value=ch.userData.baseA||0.8;}
  });});
 moonRecs.forEach(function(mr){var m=mr.mesh; if(!m)return;
  m.children.forEach(function(ch){if(!ch.userData.atmoShell)return;
   ch.visible=sim;
   if(sim){ch.scale.setScalar(1.04/1.28); ch.material.uniforms.a.value=(ch.userData.baseA||0.8)*0.4;}
   else{ch.scale.setScalar(1); ch.material.uniforms.a.value=ch.userData.baseA||0.8;}
  });});
}
/* fix3 — live diagnostic hook for verification drives (read-only). app.js
   runs inside an IIFE, so no top-level binding reaches window; this hook is
   the only way a drive can read sim-gate state (craft visibility/scales,
   Sun scale, layer fades, marker visibility). */
window.UniverseTrueScaleDiag=function(){
 var out={sim:simTrueScaleActive(),mode:mode,sunScale:+sun.scale.x.toFixed(5),sunGlowVisible:sunGlow.visible,
  layerCur:layerCur,exoVisible:exoGroup?exoGroup.visible:null,milkyBandVisible:null,
  ismVisible:ismPts?ismPts.visible:null,oortVisible:oortPts?oortPts.visible:null,oortMkVisible:oortMk?oortMk.visible:null,
  proximaVisible:proximaMk?proximaMk.visible:null,beltVisible:beltPts.map(function(p){return p.visible;}),
  orbitLinesVisible:orbitLines.filter(function(l){return l.visible;}).length,
  nebulaVisible:nebulaSprites.map(function(m){return m.visible;}),halleyVisible:halleyMesh.visible,
  labelsVisible:0,infoPanelShown:false,craft:{}};
 try{out.labelsVisible=[...document.querySelectorAll('#labels .label')].filter(function(e){return e.style.display!=='none';}).length;
 out.infoPanelShown=!!(document.getElementById('infoPanel')&&document.getElementById('infoPanel').classList.contains('show'));}catch(e){}
 Object.keys(craftRecs).forEach(function(id){var g=craftRecs[id].grp;
  var v=new THREE.Vector3(); g.getWorldPosition(v);
  var cd=camera.position.distanceTo(v); v.project(camera);
  out.craft[id]={visible:g.visible,scale:+g.scale.x.toFixed(3),ringVisible:g.userData.ring?g.userData.ring.visible:null,
   camDist:+cd.toFixed(2),ndc:[+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(2)]};});
 /* fix3 — every REG body (planets, dwarfs, moons) + the flown ship, so a
    drive can identify every dot in a frame and check true sizes. */
 out.bodies={};
 Object.keys(planetRecs).forEach(function(id){var rec=planetRecs[id];var v=new THREE.Vector3();rec.mesh.getWorldPosition(v);var cd=camera.position.distanceTo(v);v.project(camera);out.bodies[id]={vr:rec.el.vr,localR:+((numDiamKm(rec.el)/2)*LOCAL_K).toFixed(4),scale:+rec.mesh.scale.x.toFixed(4),camDist:+cd.toFixed(2),ndc:[+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(2)]};});
 moonRecs.forEach(function(mr){var v=new THREE.Vector3();mr.mesh.getWorldPosition(v);var cd=camera.position.distanceTo(v);v.project(camera);out.bodies[mr.mn.n.toLowerCase()]={vr:+mr.r.toFixed(4),trueR:+mr.trueR.toFixed(4),localR:+((mr.mn.d/2)*LOCAL_K).toFixed(4),scale:+mr.mesh.scale.x.toFixed(4),camDist:+cd.toFixed(2),ndc:[+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(2)]};});
 if(typeof shipGroup!=='undefined'&&shipGroup){var v=new THREE.Vector3();shipGroup.getWorldPosition(v);var cd=camera.position.distanceTo(v);v.project(camera);out.ship={visible:shipGroup.visible,camDist:+cd.toFixed(2),ndc:[+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(2)]};}
 return out;
};
function updatePositions(){
 const surfaceOnly=!qaMode&&surfaceActive&&launchActive;
 applyTrueScaleSim();   // fix3: sim gating runs every frame; observatory state is restored, not clobbered
 var d=simDays();
 for(const a of measuredAsteroidRecs){a.mesh.visible=!simTrueScaleActive();if(!surfaceOnly)a.mesh.position.copy(keplerPos(a.el,d));}
 Object.keys(planetRecs).forEach(function(id){var rec=planetRecs[id];var p=keplerPos(rec.el,d);rec.tiltG.position.copy(p);
  /* fix3 catalogue audit (2026-12-09, parent direction — overrides the
     fix3 true-angular-size "navigation scale" call): in the sim EVERY
     planet renders at its TRUE LOCAL_K radius (radius_km x 3e-5), the
     scale the moon-orbit geometry is laid out on — not its display
     radius vr, and not a proportional-to-Earth radius. Display radii
     made Earth 15 deg from the Moon (true 1.9 deg) and Mars a 100+ px
     disc in the Moon-arrival frame (true sub-pixel); the Moon's old
     proportional radius was likewise 8x its LOCAL_K radius (0.4226 vs
     0.052). Outside the sim the observatory keeps vr (LOD bands and
     fly-to standoffs are defined on it). Rings, atmo shells, clouds and
     the DEM shell are children of the mesh, so they scale with it. */
  var _dk=numDiamKm(rec.el);
  /* FIX3 item 12 (unified) — a borrowed mesh keeps the scale surfSkyCompute
     set for its true angular size in the surface scene; updatePositions
     must not reset it (rotation.y below still updates — that is the spin). */
  if(!skyBorrowedHas(rec.mesh))rec.mesh.scale.setScalar(simTrueScaleActive()?((UniverseRealism.BODIES[id]?.radiusKm||_dk/2)*LOCAL_K)/rec.el.vr:1);
  /* while the Falcon is on the pad, Earth's spin is held so the launch site
     stays fixed on the ground it stands on; everything else keeps moving */
  /* Borrowed sky globes keep the surface-scene attitude surfSkyOrient
     set; writing the observatory spin here would undo it every frame. */
  if(!(id==='earth'&&launchActive)&&!skyBorrowedHas(rec.mesh)){rec.mesh.rotation.y=(d*24/rec.el.rotH)*Math.PI*2; if(rec.clouds)rec.clouds.rotation.y=(d*24/rec.el.rotH)*0.55+0.4;}});
 if(!skyBorrowedHas(sun))sun.rotation.y=d*0.09;
 /* fix3 — the Sun in the simulation: its TRUE angular size from the camera
    (0.53 deg from Earth), floored at the approved minimum bright point
    (~1.5 px diameter) so it stays a bright point from Triton/Pluto; the
    additive glow sprite is observatory-only. 1 scene unit = 1/20 AU. */
 if(simTrueScaleActive()){
  sun.getWorldPosition(tmpV);
  var dSun=camera.position.distanceTo(tmpV);
  var sunDistKm=Math.max(696001,dSun*(AU_KM/20));
  var sunTrueR=dSun*Math.tan(Math.asin(696000/sunDistKm));
  var sunMinR=0; // no artificial minimum geometric size in real Simulation
  /* FIX3 item 12 (unified) — the borrowed Sun keeps surfSkyCompute's scale. */
  if(!skyBorrowedHas(sun))sun.scale.setScalar(Math.max(sunTrueR,sunMinR)/6);
  sunGlow.visible=false;
 } else { if(!skyBorrowedHas(sun))sun.scale.setScalar(1); sunGlow.visible=!['deep','milkyway','cosmic'].includes(mode); }
 moonRecs.forEach(function(mr){
  /* fix3 catalogue audit (2026-12-09, parent direction — reverses the
     fix3 true-angular-size call): in the sim a moon renders at its TRUE
     LOCAL_K radius (diameter_km/2 x 3e-5) — the scale its orbit is laid
     out on — not its proportional radius vs its parent's display radius.
     The proportional radius made the Moon 8x too big on the Moon-landing
     approach (0.4226 vs the true 0.052) and Earth 15 deg from the Moon.
     Outside the sim the observatory keeps the floored/capped radii. */
  /* FIX3 item 12 (unified) — a borrowed moon keeps surfSkyCompute's
     position and scale; its spin (rotation.y) still updates below. */
  var offset=moonOffsetKm(mr,simMs),km=Math.hypot(...offset);
  if(!skyBorrowedHas(mr.mesh)){
   if(simTrueScaleActive()){
    /* SIM — true LOCAL_K distance and true LOCAL_K radius (option A). */
    mr.mesh.scale.setScalar(((UniverseRealism.BODIES[mr.mn.n.toLowerCase()]?.radiusKm||mr.mn.d/2)*LOCAL_K)/mr.r);
    mr.mesh.position.set(offset[0],offset[1],offset[2]).multiplyScalar(LOCAL_K);
   }else{
    /* OBSERVATORY — compact UScale radius, real direction. */
    mr.mesh.scale.setScalar(1);
    var radius=Math.max(mr.minD,UScale.overviewRadius(km,mr.minD)+(mr.dVis-mr.nominalRadius));
    mr.mesh.position.set(offset[0],offset[1],offset[2]).normalize().multiplyScalar(radius);
   }
  }
  if(!skyBorrowedHas(mr.mesh))mr.mesh.rotation.y=d*(mr.mn.n.toLowerCase()==='moon'?Math.PI*2/27.3217:.5);});
 var hp=keplerPos(HALLEY,d); halleyMesh.position.copy(hp);
 if(halleyMesh.position.length()<8.2)halleyMesh.position.setLength(8.2);   // perihelion 0.586 AU would otherwise dive inside the Sun mesh — clamped outside it, real value in its panel
 /* spacecraft */
 var earthP=planetRecs.earth.tiltG.position, jupP=planetRecs.jupiter.tiltG.position, marsP=planetRecs.mars.tiltG.position;
 Object.keys(craftRecs).forEach(function(id){var R=craftRecs[id],cr=R.cr;
  if(cr.kind==='earth'){var sgp=sgpOffset(cr.id);
   if(sgp){R.grp.position.copy(earthP).add(sgp)}
   else{var per=cr.perMin/1440;var ang=(d/per)*Math.PI*2+(cr.id==='hubble'?2.1:0);var rr=cr._orbR;
   R.grp.position.copy(earthP).add(orbitOffset(rr,ang,Math.asin(.42)));}}
  else if(cr.kind==='l2'){var dirv=earthP.clone().normalize();R.grp.position.copy(earthP).add(dirv.multiplyScalar(localOrbitR(planetRecs.earth.el.vr,1500000)));}   // Webb at Sun–Earth L2: 1.5M km in navigation; compact marker in the Observatory
  else if(cr.kind==='sunorbit'){var el2={a:cr.a,e:cr.e,I:8,L:40,lp:280,om:100,period:cr.period};R.grp.position.copy(keplerPos(el2,d));
   /* Parker's real perihelion (0.046 AU) falls inside the Sun mesh — clamp
      the display path outside the Sun + model + margin. Real values stay in its panel. */
   if(R.grp.position.length()<7.0)R.grp.position.setLength(7.0);}
  else if(cr.kind==='jupiter'){var ang2=(d/cr.per)*Math.PI*2;var jr=localOrbitR(planetRecs.jupiter.el.vr,75692);R.grp.position.copy(jupP).add(orbitOffset(jr,ang2,Math.asin(.33)));}   // Juno: real perijove orbit radius ~75,700 km on the same proportional rate
  else if(cr.kind==='mars'){var off=cr.off||[0.9,0.85,0.5];var ov=tmpV.set(off[0],off[1],off[2]).normalize().multiplyScalar(planetRecs.mars.el.vr+0.02);
   R.grp.position.copy(marsP).add(ov); R.grp.quaternion.setFromUnitVectors(YAXIS,ov.clone().normalize());}
  else if(cr.kind==='marsorbit'){var perD=cr.perH/24;var ph=(cr.id==='maven'?1.9:cr.id==='odyssey'?4.0:0);var ang3=ph+(d/perD)*Math.PI*2;var rr3=cr._orbR;
   R.grp.position.copy(marsP).add(orbitOffset(rr3,ang3,Math.asin(.85)));}
  else if(cr.kind==='cruise'){var _lMs=cr._launchMs??(cr._launchMs=Date.parse(cr.launchDate)),_aMs=cr._arrivalMs??(cr._arrivalMs=Date.parse(cr.arrivalDate));var f=(simMs-_lMs)/(_aMs-_lMs);f=Math.max(0,Math.min(1,f));
   R.grp.position.copy(cr._p0).lerp(cr._p1,f);R.grp.position.y+=Math.sin(f*Math.PI)*cr._p0.distanceTo(cr._p1)*0.14;}
  else if(cr.kind==='escape'){var au=craftAU(cr,d);var dirv=dirvOf(cr,simMs);R.grp.position.copy(dirv.multiplyScalar(dispDist(Math.max(au,1))));}
  if(R.dataOnly){R.grp.visible=false;return;}
  /* fix3 — TRUE ANGULAR SIZE: in the simulation a craft shows only at its
     true angular size from the camera (or not at all when sub-pixel); its
     locator reticle never shows in the sim. Outside the sim the observatory
     keeps its enlarged models, reticles and slow tumble. */
  if(simTrueScaleActive()){
   if(R.grp.userData.ring)R.grp.userData.ring.visible=false;
   var th=simCraftTheta(cr);
   if(th==null||th<simPixelAngle()){R.grp.visible=false; if(R.grp.userData.hit)R.grp.userData.hit.visible=false;}
   else{
    R.grp.visible=true; if(R.grp.userData.hit)R.grp.userData.hit.visible=true;
    var cd=camera.position.distanceTo(R.grp.position);
    var needW=2*cd*Math.tan(Math.min(th,2.0)/2);
    var sc=needW/(R.grp.userData.baseWidth||4);
    R.grp.scale.setScalar(sc);
    var hs=R.grp.userData.hit; if(hs)hs.scale.setScalar((R.grp.userData.baseScale||0.42)/sc);
   }
  } else {
   R.grp.visible=true; if(R.grp.userData.hit)R.grp.userData.hit.visible=true;
   R.grp.scale.setScalar(R.grp.userData.baseScale||0.42);
   var hs2=R.grp.userData.hit; if(hs2)hs2.scale.setScalar(1);
   if(R.grp.userData.ring){R.grp.userData.ring.visible=true;R.grp.userData.ring.material.opacity=camera.position.distanceTo(R.grp.position)<17?0:0.55;}
   /* slow tumble so the model's shape reads in 3D (rovers stay planted on Mars) */
   if(cr.kind!=='mars')R.grp.rotation.y=(cr.id.length*1.37)+(d*0.3)%(Math.PI*2);
  }
 });
 if(!surfaceOnly)exoRecs.forEach(function(x){var ang=x.phase+(d/x.per)*Math.PI*2;if(x.parent){x.mesh.position.set(Math.cos(ang)*x.d,0,Math.sin(ang)*x.d)}else{x.mesh.position.set(Math.cos(ang)*x.d,0,Math.sin(ang)*x.d)}});
 // These are observatory-only mesh effects. The surface sky computes
 // actual body directions from bodyPositionKm at the live simulation date.
 if(!surfaceOnly){updateEclipseGeometry();updateInterstellar();}
 updateShip();
}
/* ================= LIVE DISTANCE TELEMETRY =================
   Every number below is recomputed from the same simulation clock and the same
   JPL elements as the 3D scene — real AU geometry via keplerAU(), never the
   compressed display scale, and never labelled a live radio feed. */
var telElCache={};
function setTel(id,v){var e=telElCache[id];if(!e||!e.isConnected){e=document.getElementById(id);if(e)telElCache[id]=e;}if(e&&e.textContent!==v)e.textContent=v}
function voyagerVector(id,ms){return /^voyager[12]$/.test(id)?window.UniverseEphemeris?.get(id,ms)||null:null;}
function dirvOf(cr,ms=simMs){var v=voyagerVector(cr.id,ms);if(v)return new THREE.Vector3(...v).normalize();return new THREE.Vector3(Math.cos(cr.lat*D2R)*Math.cos(cr.lon*D2R),Math.sin(cr.lat*D2R),-Math.cos(cr.lat*D2R)*Math.sin(cr.lon*D2R))}   /* scene axes are (x, z_ecl, -y_ecl) like keplerAU: the minus sign is what makes this ecliptic longitude +lon instead of -lon */
function moonDistKm(){
 // Use precisely the same cached/analytical vector as navigation and the
 // displayed Moon, including the same out-of-cache fallback.
 var mr=moonRecs.find(x=>x.mn.n.toLowerCase()==='moon');
 return mr?Math.hypot(...moonOffsetKm(mr,simMs)):384400;
}
function updateTelemetry(){
 var d=simDays();
 var eAU=keplerAU(planetRecs.earth.el,d), mAU=keplerAU(planetRecs.mars.el,d);
 var esAU=eAU.length(), emAU=eAU.distanceTo(mAU), mdKm=moonDistKm();
 setTel('telES',esAU.toFixed(3)+' AU · '+fmtLight(esAU*AU_KM));
 setTel('telEM',emAU.toFixed(2)+' AU · '+fmtLight(emAU*AU_KM));
 setTel('telMoon','≈'+fmtKm(mdKm)+' · '+fmtLight(mdKm));
 setTel('telISS',SGP.issAlt!=null?(SGP.issAlt.toFixed(0)+' km · '+SGP.issVel.toFixed(2)+' km/s'):'408 km · 7.66 km/s');
 var v1=craftData('voyager1'), v2=craftData('voyager2'), a1=craftAU(v1), a2=craftAU(v2);
 var v1e=dirvOf(v1).multiplyScalar(a1).distanceTo(eAU);
 setTel('telV1',fmtAU(a1)+' AU · '+fmtLight(a1*AU_KM));
 setTel('telV1E',fmtKm(v1e*AU_KM)+' · '+fmtLight(v1e*AU_KM)+' one-way');
 setTel('telV2',fmtAU(a2)+' AU · '+fmtLight(a2*AU_KM));
 var selTxt='tap a body', selK='Selected object → Earth';
 if(selected&&selected.name){selK=selected.name+' → Earth';
  if(selected.craft){var cr=selected.craft;
   if(cr.kind==='escape'){var au=craftAU(cr);var dd2=dirvOf(cr).multiplyScalar(au).distanceTo(eAU);selTxt=fmtKm(dd2*AU_KM)+' · '+fmtLight(dd2*AU_KM)}
   else if(cr.kind==='earth')selTxt=(cr.id==='iss'&&SGP.issAlt!=null)?('SGP4 · '+SGP.issAlt.toFixed(0)+' km altitude · CelesTrak TLE'):(cr.id==='hubble'?'535 km altitude':'408 km altitude');
   else if(cr.kind==='l2')selTxt='≈1.5M km (Sun–Earth L2)';
   else if(cr.kind==='mars'||cr.kind==='marsorbit')selTxt=fmtKm(emAU*AU_KM)+' (at Mars)';
   else if(cr.kind==='jupiter')selTxt=fmtKm(eAU.distanceTo(keplerAU(planetRecs.jupiter.el,d))*AU_KM)+' (at Jupiter)';
   else selTxt='at the Sun — see panel'}
  else{var found=false;
   Object.keys(planetRecs).forEach(function(pid){if(planetRecs[pid].el.name===selected.name){var pd=keplerAU(planetRecs[pid].el,d).distanceTo(eAU);selTxt=pid==='earth'?'you are here':fmtKm(pd*AU_KM)+' · '+pd.toFixed(2)+' AU';found=true}});
   if(!found){for(var mi=0;mi<MOONS.length;mi++){if(MOONS[mi].n===selected.name){var par=planetRecs[MOONS[mi].p];var pd2=keplerAU(par.el,d).distanceTo(eAU)*AU_KM;selTxt='≈'+fmtKm(pd2)+' via '+par.el.name;found=true;break}}}
   if(!found&&selected.name.indexOf('Sun')===0)selTxt=fmtKm(esAU*AU_KM)+' · 1 AU region';
  }}
 setTel('telSel',selTxt);
 setTel('telSelK',selK);
 var tp=telElCache.telemetry;if(!tp||!tp.isConnected){tp=document.getElementById('telemetry');if(tp)telElCache.telemetry=tp;}if(tp&&tp.classList.contains('frozen')!==paused)tp.classList.toggle('frozen',paused);
}
/* Moon phase from sim clock — Astronomy Engine's real phase angle when
   available (0° = new, 90° = first quarter, 180° = full), with the
   synodic-month estimate (new moon 2000-01-06 18:14 UTC) as fallback */
function moonPhaseName(age){return age<1.85?'New Moon':age<5.54?'Waxing Crescent':age<9.23?'First Quarter':age<12.92?'Waxing Gibbous':age<16.61?'Full Moon':age<20.30?'Waning Gibbous':age<23.99?'Last Quarter':'Waning Crescent'}
function moonPhase(){
 if(typeof Astronomy!=='undefined'){try{var ph=Astronomy.MoonPhase(new Date(simMs));var ageA=ph/360*29.530588853;return {age:ageA,illum:skyIlluminatedFraction('earth','moon',simMs)??(1-Math.cos(ph*D2R))/2,name:moonPhaseName(ageA)}}catch(e){}}
 var syn=29.530588853;var age=((simMs-Date.UTC(2000,0,6,18,14))/86400000)%syn;if(age<0)age+=syn;var illum=(1-Math.cos(2*Math.PI*age/syn))/2;
 return {age:age,illum:illum,name:moonPhaseName(age)}}

/* ============ PHASE 2: DERIVED ASTRONOMY (all computed from the same clock + elements) ============ */
function sunGeometry(){
 var ep=planetRecs.earth.tiltG.position;
 var lam=((Math.atan2(-ep.z,ep.x)+Math.PI)/D2R)%360; if(lam<0)lam+=360;   // Sun's apparent ecliptic longitude
 var dec=Math.asin(Math.sin(23.44*D2R)*Math.sin(lam*D2R))/D2R;            // solar declination from Earth's real tilt
 var season=lam<90?'Northern spring · Southern autumn':lam<180?'Northern summer · Southern winter':lam<270?'Northern autumn · Southern spring':'Northern winter · Southern summer';
 return {lam:lam,dec:dec,season:season,nextEv:nextSeasonEvent()};
}
/* Real season markers — Astronomy Engine's Seasons() gives the exact
   equinox/solstice instants; cached per year so the per-frame callers
   stay cheap. */
var seasonCache={};
function nextSeasonEvent(){
 if(typeof Astronomy==='undefined')return null;
 try{var y=new Date(simMs).getUTCFullYear(), evs=[];
  [y,y+1].forEach(function(yy){if(!seasonCache[yy]){var s=Astronomy.Seasons(yy);seasonCache[yy]=[['March equinox',s.mar_equinox.date.getTime()],['June solstice',s.jun_solstice.date.getTime()],['September equinox',s.sep_equinox.date.getTime()],['December solstice',s.dec_solstice.date.getTime()]]}
   seasonCache[yy].forEach(function(e){evs.push(e)})});
  evs.sort(function(a,b){return a[1]-b[1]});
  for(var i=0;i<evs.length;i++){if(evs[i][1]>=simMs)return {name:evs[i][0],ms:evs[i][1]}}
 }catch(e){}
 return null;
}
var conjCache={day:-1e9,res:null};
function closestPairing(){
 var day0=Math.floor(simDays()); if(conjCache.day===day0)return conjCache.res;
 var ids=['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune'], best=null;
 for(var step=0;step<=73;step++){var d=day0+step*5;
  var ep=keplerPos(planetRecs.earth.el,d), vecs={};
  ids.forEach(function(id){vecs[id]=keplerPos(planetRecs[id].el,d).sub(ep)});
  for(var i=0;i<ids.length;i++)for(var j=i+1;j<ids.length;j++){
   if(ids[i]==='earth'||ids[j]==='earth')continue;
   var ang=vecs[ids[i]].angleTo(vecs[ids[j]])/D2R;
   if(!best||ang<best.ang)best={a:planetRecs[ids[i]].el.name,b:planetRecs[ids[j]].el.name,ang:ang,when:new Date(J2000+d*86400000)};}}
 conjCache={day:day0,res:best}; return best;
}

/* ================= UI ================= */
var mode='solar', following=null, selected=null;
var infoPanel=document.getElementById('infoPanel'), sidePanel=document.getElementById('sidePanel');
var sheetMinState={};   // remembered expanded/minimised choice per sheet, across selections
var hintEl=document.getElementById('hint'), legendEl=document.getElementById('legend');
function showInfo(ud){selected=ud;document.getElementById('infoType').textContent=ud.type;document.getElementById('infoName').textContent=ud.name;document.getElementById('infoFact').textContent=ud.fact;
 var fig=document.getElementById('infoFig'), fim=document.getElementById('infoImg');
 if(ud.img){fig.style.display='';fim.style.display='';fim.src=ud.img;fim.alt='Telescope image of '+ud.name;document.getElementById('infoCap').innerHTML=ud.imgCap||''}
 else if(ud.imgCap){fig.style.display='';fim.style.display='none';fim.removeAttribute('src');document.getElementById('infoCap').innerHTML=ud.imgCap}
 else fig.style.display='none';
 var g=document.getElementById('infoGrid');g.innerHTML='';
 (ud.grid||[]).forEach(function(pair){var dv=document.createElement('div');var dt=document.createElement('dt');dt.textContent=pair[0];var dd=document.createElement('dd');dd.textContent=pair[1];dv.appendChild(dt);dv.appendChild(dd);g.appendChild(dv)});
 if(ud.craft&&ud.craft.kind==='escape'){var au=craftAU(ud.craft);var dd2=g.querySelectorAll('dd');for(var i=0;i<ud.grid.length;i++){if(ud.grid[i][0]==='Distance from Sun'&&dd2[i])dd2[i].textContent=fmtAU(au)+' AU ('+(au*149.6).toFixed(0)+'M km) — calculated'}}
 document.getElementById('infoSrc').innerHTML=ud.src||'';
 /* fix3: the observatory info card never opens in the simulation — see
    simViewActive above. showInfo still records the selection (follow /
    land logic reads it) and the caller still flies the camera; only the
    card itself stays shut. A card already open when the sim is entered
    is closed every frame by updateLabels. */
 if(!simViewActive()){infoPanel.classList.add('show');armSheet(infoPanel);if(window.innerWidth<=700)sidePanel.classList.remove('show')}
 var flyB=document.getElementById('flyBtn'), folB=document.getElementById('followBtn'), hasObj=!!ud.obj;
 flyB.disabled=!hasObj; folB.disabled=!hasObj;
 flyB.textContent=hasObj?'🎬 Fly to':'Fly to — catalogue only';
 folB.textContent=hasObj?((following===ud.obj)?'● Following — stop':'Follow'):'Follow — catalogue only';
 flyB.title=hasObj?'':'Catalogue entry — there is no 3D object in the scene to fly to';
 folB.title=hasObj?'':'Catalogue entry — there is no 3D object in the scene to follow';
 var lb=document.getElementById('landBtn'); if(lb){var _lid=ud.name.toLowerCase(); lb.style.display=canLandOn(_lid)?'':'none'; if(canLandOn(_lid))lb.textContent='🌍 Land';}
 syncFollowHud();}
/* ===== Phase 5: cinematic camera flights + true object-following =====
   A flight tweens camera position AND controls.target with cubic ease-in-out.
   Duration scales with distance and the Settings flight-speed choice; reduced-motion
   (OS setting or the Settings toggle) shortens flights to a near-instant cut. */
var camAnim=null;
var veilEl=document.getElementById('cinemaVeil');
function easeInOut(t){return t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
/* Frame-rate-independent exponential smoothing factor for one frame of
   dt seconds at the given rate (1/s): retention per second is exp(-rate)
   at ANY refresh rate. A fixed per-frame lerp factor (or dt*k+c) settles
   up to ~5x faster on a 120 Hz phone than at 30 fps, so camera/look/fade
   smoothing all go through here; each rate below is chosen so the factor
   at 60 fps equals the constant it replaced. */
function dampK(rate,dt){return dt>0?1-Math.exp(-rate*dt):0}
function startCamFlight(toTarget,toPos,durMs,forceAnim){
 /* forceAnim: planet/moon entry & return flights are governed by the
    traveller's own trip-speed control — the Settings "Instant cut" choice
    must not silently override it and turn a landing into a teleport.
    (The OS reduced-motion clamp still applies: that one is accessibility.) */
 if(reducedMotion||(SETTINGS.flight===0&&!forceAnim))durMs=Math.min(durMs||0,120);
 controls.enabled=false;
 camAnim={t:0,dur:Math.max(60,durMs||900),fromT:controls.target.clone(),fromP:camera.position.clone(),toT:toTarget.clone(),toP:toPos.clone()};
 if(durMs>1400&&!reducedMotion){veilEl.classList.add('on');setTimeout(function(){veilEl.classList.remove('on')},Math.min(420,durMs*0.3))}
}
function flyToObject(obj,dist,lockFollow,durMul,forceAnim){
 if(!obj)return;
 obj.getWorldPosition(tmpV); var target=tmpV.clone();
 var dir=camera.position.clone().sub(controls.target); if(dir.lengthSq()<0.01)dir.set(0.4,0.35,1); dir.normalize();
 var dest=target.clone().add(dir.multiplyScalar(dist||12));
 var distTravel=camera.position.distanceTo(dest);
 var dur=Math.min(2600,Math.max(650,distTravel*9))*(durMul!=null?durMul:SETTINGS.flight);
 startCamFlight(target,dest,dur,forceAnim);
 if(lockFollow)following=obj;
}
function focusObject(obj,dist,durMul,forceAnim){flyToObject(obj,dist,true,durMul,forceAnim)}
/* Inspect/travel never locks follow. Inspecting B while following A stops
   following A, otherwise the follow loop recentres A after the flight. */
function inspectObject(ud,dist){if(!ud||!ud.obj)return;if(following&&following!==ud.obj)following=null;showInfo(ud);flyToObject(ud.obj,dist||focusDist(ud),false);syncFollowHud()}
var followHud=document.getElementById('followHud'), followHudTxt=document.getElementById('followHudTxt'), followDist=12, lastFollowPos=null, approachChaseDir=new THREE.Vector3(0,0,1), approachTmp=new THREE.Vector3(), approachDir=new THREE.Vector3(), approachViewOn=false, approachViewW=0;
function syncFollowHud(){
 var on=!!following;
 /* while a flight or voyage is running, its own HUD owns that screen
    band — the follow HUD used to peek out from behind it, half-covered */
 if(on&&typeof flight!=='undefined'&&(flight.active||(typeof voyage!=='undefined'&&voyage.active)))on=false;
 followHud.classList.toggle('show',on);
 if(on&&selected&&selected.obj===following)followHudTxt.textContent='● '+selected.name;
 else if(on)followHudTxt.textContent='● Following';
 if(!on)lastFollowPos=null;
 var fb=document.getElementById('followBtn'); if(fb&&selected&&selected.obj)fb.textContent=(following===selected.obj)?'● Following — stop':'Follow';
}
document.getElementById('followStop').onclick=function(){following=null;syncFollowHud();if(selected)showInfo(selected)};
document.getElementById('followCloser').onclick=function(){if(!following)return;followDist=Math.max(3.5,followDist*0.65);flyToObject(following,followDist,true)};
document.getElementById('followWider').onclick=function(){if(!following)return;followDist=Math.min(60,followDist*1.5);flyToObject(following,followDist,true)};
document.getElementById('followBtn').onclick=function(){if(!selected||!selected.obj)return;if(following===selected.obj){following=null}else{followDist=selected.type==='Spacecraft'?7:selected.type.indexOf('Moon')===0?5:14;flyToObject(selected.obj,followDist,true)}syncFollowHud();showInfo(selected)};
document.getElementById('flyBtn').onclick=function(){if(!selected||!selected.obj)return;var d=selected.type==='Spacecraft'?7:selected.type.indexOf('Moon')===0?5:14;following=null;syncFollowHud();flyToObject(selected.obj,d,false);showInfo(selected)};
/* Closing the info panel only closes the panel — following continues until
   the user stops it explicitly (follow HUD, Follow button, F, or Esc). */
document.getElementById('closeInfo').onclick=function(){infoPanel.classList.remove('show')};
document.getElementById('infoTgl').onclick=function(){var mn=infoPanel.classList.toggle('min');sheetMinState[infoPanel.id]=mn;this.textContent=mn?'Show ▾':'Hide ▴';this.setAttribute('aria-expanded',mn?'false':'true')};
var CATALOG={};EXO.forEach(function(x){if(!REG[x.n.toLowerCase()])CATALOG[x.n.toLowerCase()]={name:x.n,type:'Exoplanet · catalogue entry',fact:x.f+' (Catalogue entry — this system is not modelled in 3D in this view.)',grid:[['Host star',x.host],['Distance from Earth',x.dist],['Orbital period',x.per],['Radius',x.rad],['Discovered',x.yr+' · '+x.method],['Habitable zone',x.hz]],src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'}});
CRAFT.forEach(function(cr){var r=craftRecs[cr.id];if(r&&r.dataOnly)CATALOG[cr.name.toLowerCase()]=r.ud;});
CRAFT_CATALOG.forEach(function(x){CATALOG[x.name.toLowerCase()]={name:x.name,type:'Spacecraft · catalogue entry',fact:x.f,grid:[['Launched',x.launch],['Status',x.status],['Position status','Catalogue entry — no position invented']],src:'Source: '+x.src+' (NASA mission pages).'}});
 /* Data-only spacecraft (2026-12-10): every CRAFT entry without a 3D model
    gets a CATALOG panel — position data, no model — so search and the
    Destinations list can still open it. Rovers already have REG entries. */
 CRAFT.forEach(function(cr){if(REG[cr.name.toLowerCase()])return;CATALOG[cr.name.toLowerCase()]=craftDataUd(cr);});
CATALOG['local group — you are here']={name:'Local Group — you are here',type:'Large-scale structure · galaxy group',fact:'Our galactic neighbourhood: the Milky Way, Andromeda, Triangulum and ~80 known dwarf galaxies across ~10 million light-years. There is no marker ball for it in the scene, because the scene is INSIDE it — the Sun at the centre of everything here is a Local Group member, and Andromeda and Triangulum float in this same universe at their real log distances (see Deep Space).',grid:[['Members','Milky Way · Andromeda · Triangulum · ~80 dwarfs'],['Span','~10 million ly'],['Parent structure','Virgo Supercluster → Laniakea'],['Position','You are inside it — no outside view exists']],src:'Source: <a href="https://science.nasa.gov/galaxy/" target="_blank" rel="noopener">NASA — galaxies & large-scale structure</a>.'};
function focusByName(name){var r=REG[name.toLowerCase()];if(r){if(r.ud.view&&mode!==r.ud.view)setMode(r.ud.view);if(r.ud.sysId)showExoSystem(r.ud.sysId,false);inspectObject(r.ud,focusDist(r.ud));return true}
 var c=CATALOG[name.toLowerCase()];if(c){showInfo(c);return true}return false}

/* side panels */
/* On phones a sheet opens MINIMISED — header strip only — so opening a
   section never covers the scene with text; the reader expands it when
   they actually want the words. On wider screens it opens in full.
   Once the reader expands or minimises a sheet, that choice is remembered
   across selections instead of resetting on every new panel. */
function armSheet(p){var remembered=sheetMinState[p.id];var mn=(remembered!=null)?remembered:window.innerWidth<=700;p.classList.toggle('min',mn);var tgl=p.querySelector('.sheetTgl');if(tgl){tgl.textContent=mn?'Show ▾':'Hide ▴';tgl.setAttribute('aria-expanded',mn?'false':'true')}}
function sideHTML(h,sub,body){sidePanel.innerHTML='<div class="sheet-head"><h3>'+h+'</h3><button type="button" class="sheetTgl" aria-expanded="false">Show ▾</button></div><div class="sheet-body"><p class="sub">'+sub+'</p>'+body+'</div>';sidePanel.classList.add('show');armSheet(sidePanel)}
function itemBtn(name,small,pill){return '<button class="item" data-go="'+name.replace(/"/g,'')+'"><b>'+name+(pill?'<span class="pill '+(pill==='CALC'?'calc':'cat')+'">'+pill+'</span>':'')+'</b><small>'+small+'</small></button>'}
sidePanel.addEventListener('click',function(e){var st0=e.target.closest('.sheetTgl');if(st0){var mn=sidePanel.classList.toggle('min');sheetMinState[sidePanel.id]=mn;st0.textContent=mn?'Show ▾':'Hide ▴';st0.setAttribute('aria-expanded',mn?'false':'true');return}
 var cp=e.target.closest('[data-copyvercel]');if(cp){var msg=document.getElementById('copyMsg');
  function done(){if(msg)msg.textContent='Copied ✓ — paste it into a file named vercel.json next to index.html'}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(VERCEL_JSON).then(done,function(){if(msg)msg.textContent=VERCEL_JSON})}else if(msg){msg.textContent=VERCEL_JSON}return}
 var dl=e.target.closest('[data-dlvercel]');if(dl){try{var blob=new Blob([VERCEL_JSON],{type:'application/json'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='vercel.json';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},400)}catch(err){var m2=document.getElementById('copyMsg');if(m2)m2.textContent='Download blocked here — use Copy instead'}return}
 var sb=e.target.closest('[data-sys]');if(sb){showExoSystem(sb.dataset.sys);return}
 var ld2=e.target.closest('[data-land]');if(ld2){if(isObservation()&&observationLand(String(ld2.dataset.land).toLowerCase()))return;enterAtmosphere(ld2.dataset.land);return}
 var ft=e.target.closest('[data-flyto]');if(ft){startFlight(ft.dataset.flyto);return}
 var vg=e.target.closest('[data-voyage]');if(vg){startVoyage(vg.dataset.voyage);return}
 var ln=e.target.closest('[data-launch]');if(ln){enterLaunchPad();if(launchActive)startLaunch();else lcAutoLaunch=true;return}
 var lp=e.target.closest('[data-launchpad]');if(lp){enterLaunchPad();return}
 var ab=e.target.closest('[data-abort]');if(ab){abortFlight();abortVoyage();return}
 var b=e.target.closest('[data-go]');if(b)focusByName(b.dataset.go);
 var ev=e.target.closest('[data-event]');if(ev){simMs=Date.parse(ev.dataset.event+'T12:00:00Z');syncClockUI()}
 var db=e.target.closest('[data-dest]');if(db){var dest=DESTS.filter(function(x){return x.n===db.dataset.dest})[0];if(dest){if(dest.go.indexOf('TRAPPIST')===0||dest.go.indexOf('Andromeda')===0){setMode(dest.go.indexOf('TRAPPIST')===0?'exo':'deep')}else if(dest.n==='Interstellar space')setMode('interstellar');focusByName(dest.go)}}});

function renderSide(){
 if(mode==='solar'||mode==='dest'){if(mode==='solar'){sidePanel.classList.remove('show');return}
  sideHTML('🚀 Destinations','Scientifically meaningful places — the old fictional portals are retired. Every destination below is a real object in this scene.',DESTS.map(function(x){return '<button class="item" data-dest="'+x.n+'"><b>'+x.n+'</b><small>'+x.f+'</small></button>'}).join(''));return}
 if(mode==='surface'){var landBtn2=function(n){return '<button class="item" data-land="'+n+'"><b>🌍 '+n+'</b></button>'};
  /* FIX3 item 16 — the Surface list offers only bodies with a real
     surveyed ground DEM. Everything else is orbit-only and is reached
     from the destination picker, never from this list. */
  var _surfNames=REAL_TERRAIN_ORDER.map(function(id){return SURF[id]?SURF[id].name:null}).filter(Boolean);
  sideHTML('🚶 Surface','',_surfNames.map(landBtn2).join(''));return}
 if(mode==='flight'){var flyBtn2=function(k,n,small){return '<button class="item" data-flyto="'+k+'"><b>🚀 '+n+'</b><small>'+small+'</small></button>'};
  sideHTML('🛸 Fly a Spacecraft','Choose a destination and it launches immediately: a real intercept — the target keeps moving on its calculated orbit while you fly, and the console counts down the <b>real distance in kilometres</b> between the two bodies. On arrival you can orbit the destination, land on it if it has a surface, or fly somewhere else.',
  '<div class="grp">Flight console</div><p class="sub" id="flPanelLive">No flight in progress. Pick a destination below and launch.</p>'+
  '<div class="setrow"><label>Flight model</label><select id="flightMode"><option value="physics" selected>Newtonian gravity / thrust</option><option value="cinematic">Cinematic / fictional</option></select></div>'+
 '<div class="setrow"><label>Time acceleration<small>One shared clock everywhere — tap 🎛️ at the top right to change the rate; it applies to this flight, the surface and Observation alike.</small></label><span id="flightWarpReadout" aria-label="Current time acceleration">'+speedLabel()+'</span></div>'+
 '<div class="setrow"><label>Thrust acceleration</label><select id="flightThrust"><option value="0">0 g thrust — free fall / coast</option><option value=".981">0.1 g</option><option value="9.80665" selected>1 g</option><option value="29.41995">3 g</option></select></div>'+
 '<div class="setrow"><label>Maximum cruise velocity</label><select id="flightCruise"><option value="10000">10 km/s</option><option value="30000" selected>30 km/s</option><option value="300000">300 km/s</option><option value="3000000">3k km/s</option></select></div>'+
 '<div class="setrow"><label>Fictional / cinematic voyage speed<small>Cinematic mode only: light-speed reference and illustrative time compression. Newtonian mode uses the thrust control and the one shared time-acceleration clock (🎛️).</small></label><select id="cSpeed"><option value="cinematic">Cinematic (compressed)</option><option value="0.001">0.001 c — fast probe</option><option value="0.1" selected>0.1 c</option><option value="1">1 c — light speed</option></select></div>'+
  '<div class="setrow"><label>Flight pace (cinematic)<small>Only used by the Cinematic speed</small></label><select id="flSpeed"><option value="12">Fast · ~12 s</option><option value="30" selected>Cinematic · ~30 s</option><option value="60">Slow burn · ~60 s</option></select></div>'+
  '<button class="item" data-abort="1"><b>■ Abort flight</b><small>End the current flight and stay where you are</small></button>'+
  '<div class="grp">Destinations — tap to launch</div>'+
  flyBtn2('moon','The Moon','384,400 km · the classic first flight · land when you arrive')+
  flyBtn2('venus','Venus','The closest planet — then descend into its clouds')+
  flyBtn2('mars','Mars','The red planet · land when you arrive')+
  flyBtn2('jupiter','Jupiter','The giant · descend into its cloud decks')+
  flyBtn2('europa','Europa','Jupiter’s ocean moon · land on the ice')+
  flyBtn2('saturn','Saturn','The rings · descend into the gold clouds')+
  flyBtn2('titan','Titan','Saturn’s orange moon · land at the Huygens site')+
  flyBtn2('neptune','Neptune','The far shore of the planets · descend into blue winds')+
  '<div class="grp">Interstellar voyages — feel the light-years</div>'+
  '<div class="setrow"><label>Warp speed<small>Fictional faster-than-light travel. At 1 ly/s, Proxima takes 4.2 s and Andromeda takes about 29 days. Choose a custom rate to go faster.</small></label><select id="voySpeed"><option value="0.01">0.01 ly/s</option><option value="1" selected>1 ly/s</option><option value="100">100 ly/s</option><option value="10000">10k ly/s</option><option value="1000000">1M ly/s</option></select><input id="voySpeedCustom" type="number" min="0.000000001" step="any" placeholder="Custom fictional ly/s"></div>'+
  '<button class="item" data-voyage="proxima"><b>✦ Proxima Centauri</b><small>4.24 ly · 268,000 AU · the nearest star there is</small></button>'+
  '<button class="item" data-voyage="trappist"><b>✦ TRAPPIST-1</b><small>39.5 ly · seven Earth-sized worlds</small></button>'+
  '<button class="item" data-voyage="galcentre"><b>✦ The Galactic Centre</b><small>≈26,000 ly · Sagittarius A*, the Milky Way’s black hole</small></button>'+
  '<button class="item" data-voyage="andromeda"><b>✦ Andromeda Galaxy</b><small>2.537 million ly · the far shore of the Local Group</small></button>'+
  '<button class="item" data-voyage="edge"><b>✦ Edge of the observable universe</b><small>46.5 billion ly · nothing real lies beyond this in any data we have</small></button>'+
  '<p class="sub">Flight paths are smooth illustrative arcs between the bodies’ real calculated positions; every range readout is computed from the same JPL elements as the 3D scene — calculated, honestly labelled, never a fake live feed. Voyages animate the whole way — no teleporting: the range counts down at your chosen speed the entire trip.</p>');return}
 if(mode==='launch'){
  sideHTML('🚀 Launch — Falcon 9, from Earth land','The Falcon stands on the land itself — the same walkable Earth ground as the Surface section, at LC-39A under a blue sky, with grass and trees around the pad. That is where launches happen: on Earth, inside the atmosphere, watched from the ground — not out on the orbital globe among the other planets. You stand on the ground nearby (walk closer if you like, scroll or pinch to zoom in on the rocket), and the flight is the real profile, : ignition and liftoff, Max-Q, MECO, stage separation high in the sky, the booster’s flip and boostback, SECO — Stage 2 and Dragon climb away into the blue until they are gone from sight, the way a real launch leaves them — and the booster flies itself home and lands on the landing zone a short walk from the pad. The rocket wears its real skin — photo textures built from NASA and US Space Force photographs of actual Falcon 9s (the SAOCOM 1B vehicle and Crew-3’s Dragon), soot, panel lines, raceway, NASA worm and all. Engine sound is synthesised live (WebAudio) — rumble, crackle and all.',
  '<button class="item" data-launch="1"><b>🔥 IGNITION — launch Falcon 9</b><small>T−10 s countdown, full ascent, stage separation, booster recovery</small></button>'+
  '<button class="item" data-launchpad="1"><b>🏗 Just show me the pad</b><small>Stand on the land next to the rocket first — walk up to it, scroll to zoom in close</small></button>'+
  '<div class="grp">The vehicle — SpaceX published figures</div>'+
  '<p class="sub">Height 70 m · diameter 3.7 m · mass 549 t at liftoff · Stage 1: 9 × Merlin 1D, 7,607 kN sea-level thrust · Stage 2: 1 × Merlin Vacuum, 981 kN · Payload to LEO 22,800 kg. First flown 4 Jun 2010; the booster’s first successful landing was 21 Dec 2015 (Orbcomm OG2), the first drone-ship landing 8 Apr 2016 (CRS-8). Starship and Artemis’s SLS are different vehicles — this pass perfects Falcon 9 first, as asked.</p>'+
  '<div class="grp">What to watch for</div>'+
  '<p class="sub">T+~72 s: Max-Q, the peak aerodynamic pressure. T+~2:35 (real time): MECO — watch the booster separate, flip end-over-end and light three engines for the boostback burn while the second stage lights its single vacuum Merlin and flies on. The booster then falls back, relights for entry, and lands on its legs with a final single-engine burn. Telemetry (altitude, velocity, downrange, fuel) is integrated from the real flight profile, .</p>');return}
 if(mode==='spacecraft'){var grp=function(title,kinds){var items=CRAFT.filter(function(cr){return kinds.indexOf(cr.kind)>=0});if(!items.length)return '';return '<div class="grp">'+title+'</div>'+items.map(function(cr){return itemBtn(cr.name,cr.launch+' · '+cr.status,cr.kind==='cruise'?'ILLUSTRATIVE':'CALC')}).join('')};
  sideHTML('🛰 Spacecraft — position data','<b>'+CRAFT.length+' missions, position data only</b> — no 3D satellite models any more (removed 2026-12-10): the ISS, Hubble, Webb, Parker, Juno, the Voyagers, New Horizons, the Mars orbiters, Clipper and Lucy keep only their calculated positions, for a future new 3D satellite. The two Mars rovers are the exception — they are ground props riding on Mars and keep their models. The ISS and Hubble are propagated by <b>SGP4 from real CelesTrak TLEs</b> (satellite.js; refreshed live when the network allows, bundled seed otherwise); the remaining craft are <b>calculated</b> from documented NASA/JPL reference data for the simulation date — never labelled live telemetry. Real altitudes and live-computed distances are in the <b>Telemetry panel</b>. Cruise craft (Clipper, Lucy) interpolate between real endpoint positions and are labelled ILLUSTRATIVE.',
  grp('Earth orbit & L2',['earth','l2'])+grp('At Mars — rovers & orbiters',['mars','marsorbit'])+grp('At Jupiter & the Sun',['jupiter','sunorbit'])+grp('Cruise — between worlds',['cruise'])+grp('Interstellar — escaping the Sun',['escape'])+
  '<div class="grp">Catalogue — no invented position</div>'+CRAFT_CATALOG.map(function(x){return itemBtn(x.name,x.launch+' · '+x.status,'CAT')}).join(''));return}
 if(mode==='moons'){var byP={};MOONS.forEach(function(m){(byP[m.p]=byP[m.p]||[]).push(m)});
  var h='';Object.keys(byP).forEach(function(pid){var pn=planetRecs[pid].el.name;h+='<div class="grp">'+pn+'</div>'+byP[pid].map(function(m){return itemBtn(m.n,'⌀ '+compactNum(m.d)+' km · '+Math.abs(m.per)+'d · '+compactNum(m.dist)+' km')}).join('')});
  sideHTML('🌙 Moons — real satellite systems','27 major moons with real diameters, periods and distances — moons stay near their parent in the Observatory, with illustrative orbit sizes. In Simulation, travel uses actual kilometre distances and physical time. Tap any moon to fly to it.',h);return}
 if(mode==='small'){sideHTML('☄ Asteroids & Comets','Small bodies with real orbital elements. The belt between Mars and Jupiter holds millions of rocks; Ceres is its largest resident.',
  measuredAsteroidRecs.map(a=>itemBtn(a.name,'JPL radar shape · approximate dated orbit')).join('')+itemBtn('Ceres','Dwarf planet · a 2.767 AU · period 4.6 yr')+itemBtn("Halley's Comet",'1P/Halley · period 75.3 yr · next perihelion 2061')+itemBtn('Pluto','Kuiper Belt dwarf planet · a 39.5 AU')+itemBtn('Eris','Scattered disc · a 67.8 AU · most massive dwarf planet')+'<p class="sub">Also in scene: main asteroid belt (2.2–3.2 AU) and Kuiper Belt (35–48 AU) particle fields.</p>');return}
 if(mode==='exo'){var sysBtn=function(id,name,small){return '<button class="item" data-sys="'+id+'"><b>🚀 Visit '+name+'</b><small>'+small+'</small></button>'};
  sideHTML('🪐 Exoplanets — Phase 4: visit real systems','<b>'+(EXO_SYSTEMS.length+1)+' systems you can fly to</b>, built from the NASA Exoplanet Archive: host star, confirmed planets, real orbital periods, radii and masses. Each system sits in the one universe at its host star’s real distance and RA/Dec direction from the Sun; spacing inside a system is illustrative (log-spaced); every number is the archive value. Tau Ceti’s planets are unconfirmed CANDIDATES and are labelled as such.',
  '<div class="grp">Visit a system (3D)</div>'+
  sysBtn('trappist','TRAPPIST-1','39.5 ly · 7 Earth-sized planets · 3 in the habitable zone')+
  EXO_SYSTEMS.map(function(s){return sysBtn(s.id,s.host,s.dist+' · '+s.sp+' · '+s.planets.length+' planet'+(s.planets.length>1?'s':'')+(s.candidate?' · CANDIDATES':' confirmed'))}).join('')+
  '<div class="grp">Catalogue highlights — tap to fly there</div>'+
  EXO.map(function(x){return itemBtn(x.n,'Host '+x.host+' · '+x.dist+' · period '+x.per+' · '+x.rad+' · mass '+x.mass+' · found '+x.yr+' by '+x.method.toLowerCase()+' · '+x.hz)}).join(''));return}
 if(mode==='stars'){sideHTML('★ Nearby Stars — one universe','The stellar neighbourhood within ~12 light-years: <b>'+NEARBY_STARS.length+' catalogued stars</b> plotted around the ONE real Sun — the actual solar system, heliosphere included, sits at the centre of this view. Directions are their <b>real RA/Dec</b>; distances are on the unified <b>LOGARITHMIC scale</b> (labelled, never silent — true distances in every panel). Red dwarfs dominate: they are ~75% of all stars, and most are invisible to the naked eye.',
  '<button class="item" data-go="Sun"><b>☀ The Sun — the real one, at the centre</b><small>Fly back to the actual solar system — every direction & distance here is measured from it</small></button>'+
  NEARBY_STARS.map(function(s){return itemBtn(s.n,s.d+' ly · '+s.sp+' · '+s.con+' · planets: '+s.pl)}).join('')+
  '<p class="sub">Sources: SIMBAD / Gaia-class parallaxes; planet status from the NASA Exoplanet Archive — candidates are labelled candidates.</p>');return}
 if(mode==='deep'){var cats=['Galaxies','Star-forming regions','Nebulae & remnants','Clusters','Black holes'];var dh='';
  cats.forEach(function(cat){var items=DEEP.filter(function(x){return (DEEP_META[x.n]||x).cat===cat});if(!items.length)return;
   dh+='<div class="grp">'+cat+'</div>'+items.map(function(x){var m=DEEP_META[x.n]||x;var pill=m.img?'REAL PHOTO':(m.imgKind&&m.imgKind.indexOf('VISUALISATION')>=0)?'VISUALISATION':(m.imgKind?'DATA IMAGE':null);return itemBtn(x.n,x.t+' · '+(m.cat2||'')+' · '+x.dist,pill)}).join('')});
  sideHTML('✦ Deep Space — Phase 4','<b>'+DEEP.length+' catalogued objects</b>: galaxies, star-forming regions, nebulae, supernova remnants, clusters and black-hole environments. Objects marked <b>REAL PHOTO</b> show actual NASA telescope imagery (Hubble, JWST, Spitzer, GALEX) in their panels, captioned with the instrument. Black holes without a direct image are marked <b>VISUALISATION</b>. Scene markers sit at their <b>real catalogue distances</b> on the unified log scale, in the same scene as the solar system and the stars (directions schematic; Sagittarius A* exact, at the galactic centre). Behind them glows the full <b>OpenNGC catalogue — 496 objects</b> (CC BY-SA 4.0) plotted at their real RA/Dec as a direction shell: directions real, shell radius a chart — that catalogue carries no distances, so none are invented for it.',dh);return}
 if(mode==='interstellar'){sideHTML('✦ Interstellar Space — the bubble around the real solar system','No separate diorama, no second Sun: the heliosphere below is wrapped around the actual solar system in the same scene — the planets orbit inside the bubble and both Voyagers fly outside it. The Sun blows this bubble into the interstellar medium; two human-made objects have crossed out of it and are still flying. Shells use the Solar System’s own true proportional AU scale (1 AU = 20 units); beyond them the unified log scale continues to the Oort cloud and Proxima. Real, live-computed distances are in the <b>Telemetry panel</b>.',
  '<button class="item" data-go="Sun"><b>☀ The Sun — centre of the heliosphere</b><small>The one real Sun · the whole solar system is inside its bubble</small></button>'+
  itemBtn('Termination shock (94 AU)','Where the solar wind slows · Voyager 1 crossed Dec 2004')+
  itemBtn('Heliopause (120 AU)','The edge of the Sun’s bubble · crossed 2012 & 2018 · the real planets are inside it')+
  itemBtn('Voyager 1','The farthest human-made object — outside the heliopause, in this same scene · distance live in Telemetry')+
  itemBtn('Voyager 2','Interstellar since Nov 2018 — distance live in Telemetry')+
  itemBtn('Oort cloud','Comet reservoir · ~2,000–100,000 AU · inferred, never imaged')+
  itemBtn('Proxima Centauri — 4.24 ly this way','The nearest star, in its real direction · 268,000 AU · its planets are modelled at this very point (Exoplanets)')+
  '<p class="sub">The drifting blue particles are the local interstellar medium streaming past the heliosphere at ~26 km/s in reality. Scrub the clock forward a century and watch the Voyagers gain ~350 AU.</p>');return}
 if(mode==='cosmic'){sideHTML('🕸 The Cosmic Web — the top of the one universe','The largest scales there are: galaxy clusters joined by filaments of galaxies, with voids between — the web itself, drawn the way large-scale-structure simulations draw it, out to ~700 million light-years and wrapped by the smooth shell of the observable universe. This representation only exists out here: zoom back in toward the Milky Way or the solar system and the web fades away, because from inside it there is no web to see — only the part of it you are standing in. <b>Scale honesty:</b> directions here are <b>SCHEMATIC</b> and distances <b>LOGARITHMIC</b> — a labelled map, not a scale model. Real distances are in every panel. Beyond the observable edge there is no data at all, so the six bubble universes there — each drawn with its own cosmic web inside it — are labelled SPECULATIVE and drawn faint, because that is what they are.',
  '<button class="item" data-go="Local Group — you are here"><b>🏠 Local Group — you are here</b><small>Milky Way · Andromeda · ~80 galaxies · ~10 million ly across · the centre of this scene is inside it</small></button>'+
  COSMIC.map(function(x){return itemBtn(x.n,x.t+' · '+x.dist)}).join('')+
  itemBtn('Edge of the observable universe','≈93 billion ly across · everything real in this app is inside this one shell')+
  itemBtn('Multiverse — hypothetical bubble universes','SPECULATIVE · no evidence · six bubbles beyond the edge, each with its own web inside')+
  '<p class="sub">The way back down is the same universe, not another view: Cosmic Web → Milky Way → Nearby Stars → Interstellar → Solar System. Use the modes row, or just keep zooming in.</p>');return}
 if(mode==='milkyway'){sideHTML('🌌 The Milky Way — with the real Sun inside it','Our galaxy — a structural visualisation (we cannot photograph it from out here). There is no marker Sun in this disc: the disc is drawn around the ONE real Sun at its true location, ~26,000 ly from the centre in the Orion Arm, so zooming into the disc’s Sun point arrives at the actual solar system. One galactic year ≈ 230M years.','<button class="item" data-go="Sun"><b>☀ The Sun — fly into the disc</b><small>Orion Arm · ~26,000 ly from the centre · the real solar system is there</small></button><button class="item" data-go="Sagittarius A*"><b>🕳 Sagittarius A* — the galactic centre</b><small>4.3M-solar-mass black hole · the disc is centred on this exact point</small></button><p class="sub">Galaxy diameter ~105,700 ly · 100–400 billion stars. Spiral structure and star counts: NASA — the Milky Way.</p>');return}
 if(mode==='events'){var now=simMs;var sg=sunGeometry(),mp0=moonPhase(),es0=eclipseState();
  var h='<div class="grp">Right now in the simulation</div><p class="sub">Season: <b>'+sg.season+'</b> · solar declination '+sg.dec.toFixed(1)+'° (from Earth’s real 23.44° tilt and its calculated position). Moon: '+mp0.name+', '+Math.round(mp0.illum*100)+'% lit — phase &amp; position from Astronomy Engine.'+(sg.nextEv?' Next season marker: <b>'+sg.nextEv.name+'</b>, '+new Date(sg.nextEv.ms).toISOString().slice(0,10)+' (exact instant from Astronomy Engine Seasons).':'')+(es0.next?' Next eclipse: <b>'+es0.next.n+'</b>, '+es0.next.d+'.':'')+(es0.active?' <b style="color:var(--gold)">ECLIPSE WINDOW ACTIVE — '+es0.active.n+'.</b> The shadow cones and Sun–Earth–Moon line are drawn in the scene.':'')+'</p>';
  h+=EVENTS.slice().sort(function(a,b){return Date.parse(a.d)-Date.parse(b.d)}).map(function(ev){var past=Date.parse(ev.d)<now;return '<button class="item" data-event="'+ev.d+'"><b>'+ev.n+(past?'':'<span class="pill cat">UPCOMING</span>')+'</b><small>'+ev.d+' · '+ev.t+' — '+ev.f+'</small></button>'}).join('');
  sideHTML('📅 Astronomical Events — Phase 2','Real dates from NASA’s eclipse catalogue (Espenak, GSFC) and the IMO meteor-shower calendar — and, beyond the catalogue, Astronomy Engine searches the real next eclipses, equinoxes and solstices from whatever date the clock is on. Tap an event to set the simulation clock to that day: for eclipses, the true Sun–Earth–Moon shadow geometry appears in the scene (visible within ±2 days of the date).',h);return}
 if(mode==='deploy'){renderDeploy();return}
 if(mode==='settings'){renderSettings();return}
 if(mode==='mission'){renderMission();return}
}
var VERCEL_JSON='{\n  "cleanUrls": true,\n  "headers": [\n    { "source": "/assets/(.*)",\n      "headers": [{ "key": "Cache-Control",\n        "value": "public, max-age=31536000, immutable" }] }\n  ]\n}';
function renderDeploy(){
 sideHTML('🌐 Deploy — static site','Static multi-file site: no backend, database, build step, environment variables, or secrets. Everything runs in the visitor’s browser.',
 '<div class="grp">What ships</div><ul>'+
 '<li><b>index.html</b> + <b>style.css</b> + JS modules (<b>app.js</b>, universe-*.js, lunx-*.js)</li>'+
 '<li><b>lib/</b> — Three.js, Astronomy Engine, satellite.js</li>'+
 '<li><b>assets/</b> — textures, catalogues, terrain, and chunked V60/pad models under assets/models/</li>'+
 '<li><b>vercel.json</b> <i>(optional)</i> — clean URLs + immutable asset caching; copy or download below</li></ul>'+
 '<div class="grp">Runtime</div><ul>'+
 '<li><span class="ok">✓</span> Ephemerides, SGP4, physics, launch, cockpit state — computed on-device</li>'+
 '<li><span class="ok">✓</span> Settings saved in the visitor’s browser</li>'+
 '<li>Best-effort externals only: Google Fonts, CelesTrak TLE refresh, Open-Meteo weather. Fallbacks are labelled when they fail.</li></ul>'+
 '<div class="grp">Static limits</div><ul>'+
 '<li><span class="no">✕</span> Live JPL/NASA APIs needing keys or CORS proxies</li>'+
 '<li><span class="no">✕</span> Accounts / cross-device saved settings</li></ul>'+
 '<div class="grp">Deploy</div><ol>'+
 '<li>Push the repo to GitHub and enable Pages from <b>main / root</b>, or import it in Vercel.</li>'+
 '<li>Vercel: preset <b>Other</b>, no build/install command, output = root, no env vars.</li></ol>'+
 '<div class="grp">vercel.json (optional)</div><pre>'+VERCEL_JSON.replace(/</g,'&lt;')+'</pre>'+
 '<button class="item" data-copyvercel="1"><b>📋 Copy vercel.json</b><small id="copyMsg">Tap to copy</small></button>'+
 '<button class="item" data-dlvercel="1"><b>⬇ Download vercel.json</b><small>Saves the file directly</small></button>'+
 '<p class="sub">Credits: Solar System Scope CC BY 4.0 · NASA LROC/Hubble/JWST public domain · HYG CC BY-SA 4.0 · OpenNGC CC BY-SA 4.0 · Astronomy Engine &amp; satellite.js MIT.</p>');
}
function renderMission(){
 var mp=moonPhase();var v1=craftData('voyager1');var au1=craftAU(v1);
 var upcoming=EVENTS.filter(function(e){return Date.parse(e.d)>=simMs}).sort(function(a,b){return Date.parse(a.d)-Date.parse(b.d)})[0];
 var sg=sunGeometry(), es=eclipseState(), cp=closestPairing();
 sideHTML('🎛 Mission Control','One clock drives everything on this page. All readouts below are computed live from the simulation time — no invented telemetry.',
 '<div class="grp">Simulation clock</div><p class="sub" id="mcClock">—</p>'+
 '<div class="grp">Motion</div><p class="sub" id="mcMotion">—</p>'+
 '<div class="grp">Season & sunlight (Phase 2)</div><p class="sub">'+sg.season+' · solar declination '+sg.dec.toFixed(2)+'° · Sun’s ecliptic longitude '+sg.lam.toFixed(1)+'°. Computed from Earth’s calculated position and its real 23.44° axial tilt — this is what drives the seasons and the terminator you see on Earth.</p>'+
 '<div class="grp">Eclipses (Phase 2)</div><p class="sub">'+(es.active?'<b style="color:var(--gold)">ECLIPSE WINDOW ACTIVE: '+es.active.n+' ('+es.active.d+').</b> Shadow cones are drawn in the scene.':es.next?'Next eclipse: <b>'+es.next.n+'</b> — '+es.next.d+'. Jump to it from the Events tab and the shadow geometry appears.':'No catalogued eclipse ahead in the loaded list.')+'</p>'+
 (cp?'<div class="grp">Closest planetary pairing — next 12 months (Phase 2)</div><p class="sub"><b>'+cp.a+' & '+cp.b+'</b> come within '+cp.ang.toFixed(1)+'° of each other as seen from Earth, around '+fmtShortDate(cp.when.getTime())+'. Found by scanning the real Keplerian positions every 5 sim-days — a computed conjunction search, not a copied table.</p>':'')+
 '<div class="grp">Spacecraft — position data (Phase 3)</div><p class="sub">'+CRAFT.length+' missions with calculated positions — Earth orbiters, Mars rovers & orbiters, Jupiter & cruise craft, and the escaping Voyagers — plus '+CRAFT_CATALOG.length+' catalogue missions listed without invented positions (Psyche, OSIRIS-APEX). No 3D satellite models are shown any more: the only spacecraft models in the scene are the two Mars rovers, riding on Mars. The ISS and the other orbiters keep their position data for a future new 3D satellite. Open the Spacecraft tab for the full list.</p>'+
 '<div class="grp">The Moon right now (simulated)</div><p class="sub">'+mp.name+' · '+Math.round(mp.illum*100)+'% illuminated · age '+mp.age.toFixed(1)+' days. Computed from the synodic month (29.53059 d) and the known new moon of 6 Jan 2000.</p>'+
 '<div class="grp">Voyager 1</div><p class="sub">'+fmtAU(au1)+' AU from the Sun ('+(au1*149.6).toFixed(0)+'M km) · light-time ≈ '+(au1*0.0057755).toFixed(1)+' days one way · status: interstellar, still transmitting. Calculated from JPL reference distance (172.59 AU, 8 Dec 2026) + 3.57 AU/yr — <b>not</b> live telemetry.</p>'+
 '<div class="grp">ISS</div><p class="sub">Period 92.9 min · ~408 km · ~16 orbits and 16 sunrises per day. Propagated by SGP4 from its real CelesTrak TLE (satellite.js) — watch the Telemetry panel for its live-computed altitude &amp; velocity. The station has no 3D model in the scene any more; only its position data is kept.</p>'+
 '<div class="grp">Live distance telemetry</div><p class="sub">The <b>Telemetry panel</b> recomputes real distances from this same clock as time flows: ISS altitude, Moon range (perigee↔apogee over the 27.55-day anomalistic month), Earth–Sun and Earth–Mars in AU/km/light-time, both Voyagers from the Sun and from Earth, and the distance from Earth to whatever you select. All calculated from JPL elements — honestly labelled, never a fake live feed.</p>'+
 '<div class="grp">Proportional distances, no collisions</div><p class="sub">Distances are proportional at every level: planets at 1 AU = 20 units, and moons on one shared rate for their real kilometres — the Moon orbits ~11.5 units out from Earth’s centre, Webb’s calculated position sits ~3.9× farther than the Moon at L2, Iapetus roams ~2.9× farther from Saturn than Titan. Orbit radii are floored at planet radius + clearance so nothing ever touches its planet: the rovers sit ON the surface, Saturn’s moons orbit OUTSIDE the rings, and Halley’s Comet is clamped outside the Sun mesh at perihelion. No 3D satellite models are shown any more — the orbiters keep only their calculated positions. Only body and model sizes are enlarged — never distances.</p>'+
 (upcoming?'<div class="grp">Next event</div><p class="sub">'+upcoming.n+' — '+fmtShortDate(Date.parse(upcoming.d))+'</p>':'')+
 '<div class="grp">Deep space (Phase 4)</div><p class="sub">'+NEARBY_STARS.length+' nearby stars plotted at real RA/Dec directions on a labelled logarithmic scale · '+(EXO_SYSTEMS.length+1)+' visitable exoplanet systems and '+EXO.reduce(function(a,x){return a+1},0)+' catalogue highlights from the NASA Exoplanet Archive · '+DEEP.length+' deep-sky objects, '+DEEP.filter(function(x){return (DEEP_META[x.n]||x).img}).length+' with real telescope imagery in their panels · '+COSMIC.length+' large-scale structures on a labelled schematic/logarithmic cosmic-web map. No scale in this app is ever distorted silently — every scale names itself.</p>'+
 '<div class="grp">Data honesty</div><p class="sub">Planets &amp; Moon: Astronomy Engine VSOP87 (~1 arcminute), computed on-device · ISS &amp; Hubble: SGP4 from CelesTrak TLEs · other moons: NASA satellite data, mean longitudes · other spacecraft: documented reference values propagated · events: NASA/GSFC eclipse catalogue + IMO calendar + Astronomy Engine eclipse/season search · exoplanets: NASA Exoplanet Archive · textures: Solar System Scope CC BY 4.0 + NASA LROC Moon · stars: HYG v4.1 · deep-sky catalogue: OpenNGC. Planetary display distances are true and proportional (1 AU = 20 units), and moon / orbiter distances use one shared proportional rate for their real kilometres, floored only where an enlarged body or model would otherwise intersect its planet — sizes are enlarged, distances are not.</p>');
}

/* ===== Phase 5: settings & performance engine ===== */
var fpsBadgeEl=document.getElementById('fpsBadge');
/* The Resolution select is authoritative: a preset sets its starting value,
   but no preset silently overrides it afterwards. Only Auto's temporary
   frame-rate step-down caps it further, and the panel says so. */
function effectivePixelCap(){
 const quality=displayGovernor?.get();
 if(!quality||qaMode||SETTINGS.quality==='cinematic')return SETTINGS.pixelCap;
 return Math.min(SETTINGS.pixelCap,launchActive?quality.launchCap:quality.pixelCap);
}
function syncDisplayScale(){
 const ratio=Math.min(window.devicePixelRatio||1,effectivePixelCap());
 if(Math.abs(renderer.getPixelRatio()-ratio)>.001)renderer.setPixelRatio(ratio);
}
function applySettings(){
 var q=SETTINGS.quality;
 displayGovernor?.setPreset(qaMode?'cinematic':q,performance.now());
 syncDisplayScale();
 var starsOn=SETTINGS.stars&&q!=='performance';
 if(realStars)setSkyOpacity(realStars,starsOn?1:0);
 nebulaSprites.forEach(function(s){s.visible=SETTINGS.nebula&&q!=='performance'});
 orbitLines.forEach(function(l){l.visible=SETTINGS.orbits});
 labelsOn=SETTINGS.labels; labelsEl.style.display=labelsOn?'':'none';
 var lb=document.getElementById('labelsBtn'); if(lb){lb.textContent=labelsOn?'🏷':'🚫🏷';lb.setAttribute('aria-label','Labels '+(labelsOn?'on':'off'));lb.setAttribute('aria-pressed',labelsOn?'true':'false')}
 fpsBadgeEl.classList.toggle('show',SETTINGS.fpsMeter);
}
function tglRow(key,label,sub,hiddenByPreset){
 /* While the Performance preset hides an effect, the switch shows the
    effective state (off, disabled) instead of reading On over a hidden
    effect; the saved preference returns when another preset is chosen. */
 if(hiddenByPreset)return '<div class="setrow"><label>'+label+'<small>'+sub+' — hidden by the Performance preset</small></label><button class="tgl" type="button" role="switch" data-set="'+key+'" aria-checked="false" aria-label="'+label+'" disabled></button></div>';
 return '<div class="setrow"><label>'+label+'<small>'+sub+'</small></label><button class="tgl" type="button" role="switch" data-set="'+key+'" aria-checked="'+(SETTINGS[key]?'true':'false')+'" aria-label="'+label+'"></button></div>'}
function renderSettings(){
 var q=SETTINGS.quality;
 /* Re-rendering must not steal focus or scroll from the control in use. */
 var active=document.activeElement, focusSel=null, scrollTop=sidePanel.scrollTop;
 if(active&&sidePanel.contains(active)){
  if(active.id)focusSel='#'+active.id;
  else if(active.dataset&&active.dataset.set)focusSel='[data-set="'+active.dataset.set+'"]';
  else if(active.dataset&&active.dataset.preset)focusSel='[data-preset="'+active.dataset.preset+'"]';
  else if(active.classList&&active.classList.contains('sheetTgl'))focusSel='.sheetTgl';
 }
 var preset=function(id,name,sub){return '<button type="button" data-preset="'+id+'" class="'+(q===id?'active':'')+'">'+name+'<small>'+sub+'</small></button>'};
 sideHTML('⚙ Settings & Performance','Applied instantly and saved in this browser for your next visit. Current rendering: <b id="setFps">'+Math.round(perfState.fps)+' FPS</b> · DPR cap '+effectivePixelCap()+'×'+(' · '+(displayGovernor?.get().name||q)+' effects'),
 '<div class="grp">Quality preset</div><div class="presetRow">'+
 preset('auto','Auto (recommended)','Adapts resolution if the frame rate drops')+
 preset('cinematic','Cinematic','Full resolution & all effects — powerful devices')+
 preset('balanced','Balanced','Capped resolution, all effects on')+
 preset('performance','Performance','Lowest load — phones & older laptops')+'</div>'+
 '<div class="grp">Scene</div>'+
 tglRow('stars','Starfield & Milky Way band','The real HYG sky — 8,920 stars at true RA/Dec, coloured by B−V',q==='performance')+
 tglRow('nebula','Nebula glows','Soft colour glows behind the system',q==='performance')+
 tglRow('orbits','Orbit paths','Orbit lines for planets, dwarfs & Halley — planets sampled from VSOP87')+
 tglRow('labels','Object labels','Name tags that track bodies on screen')+
 '<div class="grp">Camera</div>'+
 '<div class="setrow"><label>Flight speed<small>How long cinematic fly-to trips take</small></label><select id="setFlight"><option value="0">Instant cut</option><option value="0.6">Quick</option><option value="1">Standard</option><option value="1.6">Leisurely</option></select></div>'+
 '<div class="setrow"><label>Reduce motion<small>Shortens flights & stops pulsing indicators</small></label><button class="tgl" type="button" role="switch" data-set="rm" aria-checked="'+(reducedMotion?'true':'false')+'" aria-label="Reduce motion"></button></div>'+
 '<div class="grp">Performance</div>'+
 '<div class="setrow"><label>Resolution cap<small>Device pixel ratio limit — lower = faster</small></label><select id="setDpr"><option value="1">1×</option><option value="1.5">1.5×</option><option value="2">2× (native)</option></select></div>'+
 tglRow('fpsMeter','FPS meter','Live frame-rate readout, bottom right')+
 '<p class="sub">How it stays fast: one shared simulation clock, Astronomy Engine’s analytic VSOP87 math and satellite.js SGP4 on-device (no ephemeris fetches), sprite-based distant objects, distance-culled labels, frame-time clamping after tab switches, and — in Auto — automatic resolution step-down when FPS stays under 30. Rendering also pauses its clock advance while this tab is hidden, because requestAnimationFrame stops.</p>'+
 '<p class="sub">Shortcuts: <kbd>Space</kbd> pause/play · <kbd>/</kbd> search · <kbd>F</kbd> follow selected · <kbd>Esc</kbd> stop following / close panels · double-click a body to inspect closer (no follow lock).</p>');
 var sf=document.getElementById('setFlight'); if(sf)sf.value=String(SETTINGS.flight);
 var sd=document.getElementById('setDpr'); if(sd)sd.value=String(SETTINGS.pixelCap);
 sidePanel.scrollTop=scrollTop;
 if(focusSel&&!sidePanel.classList.contains('min')){var restore=sidePanel.querySelector(focusSel);if(restore&&!restore.disabled)restore.focus({preventScroll:true});sidePanel.scrollTop=scrollTop}
}
sidePanel.addEventListener('click',function(e){
 var t=e.target.closest('[data-set]'); if(t){var k=t.dataset.set;
  if(k==='rm'){reducedMotion=!reducedMotion;reducedMotionSaved=reducedMotion;t.setAttribute('aria-checked',String(reducedMotion));saveSettings();return}
  SETTINGS[k]=!SETTINGS[k]; t.setAttribute('aria-checked',String(SETTINGS[k])); applySettings(); saveSettings(); return}
 var p=e.target.closest('[data-preset]'); if(p){var id=p.dataset.preset; SETTINGS.quality=id;
  if(id==='cinematic'){SETTINGS.pixelCap=2;SETTINGS.stars=true;SETTINGS.nebula=true}
  if(id==='balanced'){SETTINGS.pixelCap=1.5}
  if(id==='performance'){SETTINGS.pixelCap=1}
  if(id==='auto'){SETTINGS.pixelCap=2}
  applySettings(); saveSettings(); renderSettings(); return}
});
function syncSpeedPair(selId,customId,target){
 var sel=document.getElementById(selId),custom=document.getElementById(customId);if(!sel||!custom)return;
 if(target===sel){custom.value='';var stale=sel.querySelector('option[data-custom]');if(stale)stale.remove()}
 else if(target===custom){var v=parseFloat(custom.value);if(!(v>0))return;var match=null;
  for(var i=0;i<sel.options.length;i++)if(parseFloat(sel.options[i].value)===v){match=sel.options[i];break}
  if(!match){match=sel.querySelector('option[data-custom]');if(!match){match=document.createElement('option');match.dataset.custom='1';sel.appendChild(match)}match.value=String(v);match.textContent=compactNum(v)+'*'}
  sel.value=match.value}
}
sidePanel.addEventListener('change',function(e){
 if(e.target.id==='voySpeed'||e.target.id==='voySpeedCustom')syncSpeedPair('voySpeed','voySpeedCustom',e.target);
 if(e.target.id==='dSpeed'){descSpeed=parseFloat(e.target.value)||1;var hd=document.getElementById('dSpeedHud');if(hd)hd.value=e.target.value}
 if(e.target.id==='setFlight'){SETTINGS.flight=parseFloat(e.target.value);saveSettings()}
 if(e.target.id==='setDpr'){SETTINGS.pixelCap=parseFloat(e.target.value);applySettings();saveSettings();renderSettings()}
});

/* modes — in the ONE UNIVERSE a mode is a scale + a panel, never a separate scene */
function inSolarMode(){return mode==='solar'||mode==='spacecraft'||mode==='moons'||mode==='small'||mode==='events'||mode==='mission'||mode==='dest'||mode==='deploy'||mode==='settings'||mode==='flight'||mode==='launch'}
function setMode(m){
 /* Mode separation (owner 2026-12-14): the entry choice is a boundary,
    not a flag over shared chrome. Simulation refuses observatory
    sections (its home is the pad/flight); Observation refuses
    launch/flight. QA drives with no entry chosen are unaffected. */
 var _entry=window.UniverseEntry&&UniverseEntry.chosen;
 if(_entry==='simulation'&&m!=='launch')return;
 if(_entry==='observation'&&(m==='launch'||m==='flight'))return;
 if(m===mode){if(!sidePanel.classList.contains('show'))renderSide();return}
 /* Panel cleanup on any section switch: an orbit/voyage/transfer panel
    never survives into another observatory section. */
 if(_entry==='observation'&&(simOrbit||physicalTransfer||observerTransit)&&typeof leaveSimulationToObservable==='function')leaveSimulationToObservable(); try{window.UniverseFlightRecorder?.event('mode',{from:mode,to:m},true);}catch(e){}   /* re-tapping the active mode must not reset camera, panels, or follow — it only reopens a closed side panel */
 /* One-space continuity (programme item 9): a section switch used to
    drop follow, close the info card and reset the camera even when
    both sections look at the same solar-system scene (Solar System ↔
    Moons ↔ Spacecraft ↔ Settings…). Preserve what is meaningful and
    safe: follow + camera only inside the solar family (never into
    Launch/Flight, which take the camera over, and never for a body
    whose home scale is another section); the info card only if it
    was open and the selection belongs to the new section (or is a
    catalogue entry with no scene object). Anything else keeps the
    old reset behaviour. Selection itself was never cleared. */
 var _prevMode=mode,_prevSolar=inSolarMode(),_sel=selected,_fol=following,_infoOpen=infoPanel.classList.contains('show');
 var _dom=!_sel?null:_sel.sysId?'exo':(_sel.type||'').indexOf('Nearby star')===0?'stars':(_sel.type||'').indexOf('Deep space')===0?'deep':((_sel.type||'').indexOf('Large-scale')===0||(_sel.type||'').indexOf('Beyond the observable')===0)?'cosmic':(_sel.type||'').indexOf('Interstellar')===0?'interstellar':'solar';
 mode=m;camera.far=m==='milkyway'?65000:24000;controls.maxDistance=m==='milkyway'?40000:12000;camera.updateProjectionMatrix();syncClockProfile();document.querySelectorAll('.mode-btn').forEach(function(b){b.classList.toggle('active',b.dataset.mode===m)});
 var inSolar=inSolarMode();
 /* Nothing is shown or hidden: the solar system, heliosphere, stars, exoplanet
    systems, Milky Way, deep sky and cosmic web all live in the single scene at
    all times. Switching mode only flies the camera to that scale, swaps the
    side panel and chooses which labels are drawn. */
 /* Distances visibility is owned by the right-side bubble (body.dist-open). */
 document.getElementById('modeBadge').firstChild.textContent=(m==='solar'?'◉ OBSERVATORY':m==='spacecraft'?'🛰 SPACECRAFT':m==='moons'?'🌙 MOONS':m==='small'?'☄ SMALL BODIES':m==='exo'?'🪐 EXOPLANETS':m==='stars'?'★ NEARBY STARS':m==='deep'?'✦ DEEP SPACE':m==='milkyway'?'🌌 MILKY WAY':m==='cosmic'?'🕸 COSMIC WEB':m==='interstellar'?'✦ INTERSTELLAR SPACE':m==='events'?'📅 EVENTS':m==='mission'?'🎛 MISSION CONTROL':m==='deploy'?'🌐 DEPLOY':m==='settings'?'⚙ SETTINGS':m==='surface'?'🚶 ON THE SURFACE':m==='flight'?'🛸 SPACECRAFT FLIGHT':m==='launch'?'🚀 FALCON 9 LAUNCH':'🚀 DESTINATIONS')+'\n';
 var L={solar:'<b>Observable Solar System</b><br>Sun · 8 planets · 5 dwarf planets · 27 major moons · asteroid belt, Kuiper belt & Halley’s Comet.<br>Planet positions solved from the real VSOP87 ephemeris (Astronomy Engine) at the simulation date; dwarf planets &amp; Halley from JPL elements; the Moon flies its real geocentric vector. The planets sit at their TRUE proportional distances — real emptiness lies between worlds; cross it with Follow or Fly a Craft, where only your speed changes, never the distance. Moons &amp; orbiters use compact illustrative spacing in this Observatory. Enter Simulation for physical distances, apparent size, gravity and travel time. Real distances stream in the telemetry panel.',
 spacecraft:'<b>Spacecraft</b><br>Every mission’s calculated position — the ISS and Hubble from real SGP4 TLEs, the Voyagers from JPL reference distances, the Mars rovers riding on Mars itself. No 3D satellite models are shown any more; the only spacecraft models in the scene are the two Mars rovers. Tap one for its position data.',
 deploy:'<b>Deploy</b><br>Static multi-file site — GitHub Pages or Vercel, no backend.',
 moons:'<b>Moons</b><br>Every major moon orbits its real parent with its real period. Pick from the list or tap a moon in the scene.',
 small:'<b>Asteroids & Comets</b><br>Belt at 2.2–3.2 AU, Kuiper Belt at 35–48 AU, Halley on its true 75-year ellipse.',
 exo:'<b>Exoplanets — in the one universe</b><br>10 visitable systems from the NASA Exoplanet Archive, each sitting at its host star’s real distance (log scale) and real RA/Dec direction from the Sun — visit one and its planets appear around its star, right where it belongs among the nearby stars. Real periods, radii & masses; spacing inside each system is illustrative (log-spaced) and labelled as such.',
 stars:'<b>Nearby Stars — same universe</b><br>17 catalogued stars within ~12 ly, plotted around the ONE real Sun — the actual solar system is at the centre of this view, heliosphere and all. Directions are real (RA/Dec); distances are on the unified <b>LOGARITHMIC</b> scale — labelled, never silent.',
 deep:'<b>Deep Space — same universe</b><br>25 catalogued galaxies, nebulae, clusters & black holes at their real distances on the unified log scale (directions schematic, Sagittarius A* exact). Panels marked REAL PHOTO show actual telescope imagery; black-hole environments without direct images are labelled VISUALISATION.',
 milkyway:'<b>Milky Way — same universe</b><br>Our galaxy’s spiral structure, drawn around the real Sun at its true galactic location: the solar system at the centre of this disc is the actual one — zoom in and the planets are there. The galactic centre is Sagittarius A*, at its real direction.',
 cosmic:'<b>Cosmic Web — same universe</b><br>The web itself — clusters on glowing filaments, voids between — to ~700M ly, inside the smooth shell of the observable universe (46.5 billion ly), with six faint bubble universes beyond it, each containing its own web, honestly labelled SPECULATIVE. This is the only scale where the web is drawn: zoom in and it fades, because from inside there is no web to look at. Directions <b>SCHEMATIC</b>, distances <b>LOGARITHMIC</b> — a labelled map, never a scale model. Everything inside the shell is one universe: yours.',
 interstellar:'<b>Interstellar Space · same universe</b><br>The Sun’s heliosphere bubble — termination shock (94 AU) and heliopause (120 AU) — wrapped around the REAL solar system: the planets orbit inside it, both Voyagers fly outside it at their real calculated distances, and the Oort cloud, the interstellar wind and Proxima Centauri’s real direction continue outward on the same scale. Live distances are in the telemetry panel.',
 events:'<b>Events</b><br>Pick an eclipse or shower from the list to jump the clock to it.',
 mission:'<b>Mission Control</b><br>Live-computed readouts from the simulation clock — Moon phase, Voyager 1, next event.',
 dest:'<b>Destinations</b><br>Real places only: the Moon, Europa, Titan, Halley, Voyager 1, Andromeda…',
 settings:'<b>Settings</b><br>Quality, camera flights, follow behaviour and performance — applied instantly and saved in this browser for your next visit.',
 surface:'<b>Surface</b><br>Pick a world and stand on it: real terrain underfoot, its real sky overhead, and the Sun, its moons and its parent planet at their true apparent sizes — the ground-level view, not a telescope view. Gas giants have no ground: you descend into their cloud decks instead.',
 flight:'<b>Fly a Spacecraft</b><br>Pick a destination and launch: the target keeps moving on its real orbit while you fly, and the console counts down the REAL distance in kilometres, calculated from the same JPL positions as the scene.',
 launch:'<b>Launch — Falcon 9, from Earth land</b><br>You are standing on the ground at LC-39A — the same walkable Earth land as the Surface section, inside the atmosphere under a blue sky. The Falcon on its pad is skinned in textures built from real NASA / US Space Force Falcon 9 photographs. Ignition with live-synthesised engine sound, Max-Q, MECO, stage separation, boostback, SECO — and the booster lands itself on the landing zone on the same ground, a short walk away. Telemetry is the real flight profile, .'};
 legendEl.innerHTML='<b>'+(L[m]||L.solar).replace(/<[^>]+>/g,'').split('—')[0].split(':')[0].trim()+'</b>';
 hintEl.textContent=(m==='exo'||m==='deep'||m==='milkyway'||m==='stars'||m==='cosmic'||m==='interstellar')?'Drag to orbit — tap a marker to inspect it':'Drag to orbit — tap any body to inspect it';
 var _keepFollow=!!(_fol&&_dom==='solar'&&_prevSolar&&inSolar&&m!=='launch'&&m!=='flight'&&_prevMode!=='launch'&&_prevMode!=='flight');
 var _keepInfo=!!(_infoOpen&&_sel&&m!=='launch'&&(!_sel.obj||(_dom==='solar'?inSolar:_dom===m&&(_dom!=='exo'||_sel.sysId===currentExoSys)||(_dom==='deep'&&m==='milkyway'&&_sel.name.indexOf('Sagittarius')===0))));
 following=null; infoPanel.classList.remove('show'); renderSide();
 if(_keepFollow){following=_fol;syncFollowHud()}else resetView();
 if(m==='exo')showExoSystem(currentExoSys,false);   // entering Exoplanets shows the current system's planets around its star
 if(m==='flight'){updateShip();var _er=REG['earth'];if(_er&&_er.obj)flyToObject(_er.obj,14,false)}   // entering Flight: view Earth, choose a destination
 if(m==='launch'){enterLaunchPad()} else if(typeof launchActive!=='undefined'&&launchActive){exitLaunch()}
 if(_keepInfo)showInfo(_sel);
}
document.querySelectorAll('.mode-btn').forEach(function(b){b.onclick=function(){setMode(b.dataset.mode)}});

/* ===== FLIGHT RECORDER (2026-12-12) =====
   One rolling session log (universe-flight-recorder.js), rewritten on
   each entry, flushed continuously so it survives an iOS tab kill.
   This provider is the sampled state: phase, camera, residency
   estimate, texture queue, LOD, restore state. The referenced-bytes
   census is throttled to 30 s and node-capped so the recorder never
   becomes the memory/CPU problem it is measuring. */
/* Predictive resilience watchdog (owner mandate 2026-12-15:
   anticipate failure, do not keep crashing). Samples the same
   state the recorder snapshots, scores the known kill signatures
   (universe-anticipate.js), records `anticipation` events with
   reasons BEFORE the fatal job stacks, and publishes the held
   admission level the tile/LOD/texture systems shed by. It only
   defers/sheds non-essential work — never resolution, texture
   tier or realism. */
var anticipateWatchdog=window.UniverseAnticipate?UniverseAnticipate.createWatchdog({
 record:function(type,data){try{window.UniverseFlightRecorder?.event(type,data,true);}catch(e){}}
}):null;
var anticipateResumeAt=null;
document.addEventListener('visibilitychange',function(){if(!document.hidden)anticipateResumeAt=performance.now();});
function anticipateState(extra){
 var last=null;try{last=window.UniverseFlightRecorder?.report?.().lastState||null;}catch(e){}
 var state=Object.assign({},last||{});
 state.mobile=!!window.UniverseRuntime?.report?.().mobile;
 state.hidden=!!document.hidden;
 state.airborne=!!((typeof launchState!=='undefined'&&launchState&&launchState.t>=0)||(typeof physicalTransfer!=='undefined'&&physicalTransfer&&physicalTransfer.fromLaunch));
 state.capsuleReady=typeof destinationReturnModel!=='undefined'&&!!destinationReturnModel;
 state.capsuleLoading=typeof destinationReturnLoad!=='undefined'&&!!destinationReturnLoad;
 state.handedOff=!!(typeof launchState!=='undefined'&&launchState&&launchState.handedOff); /* anticipate-3: retired site cold payload is not wanted work */
 state.separated=!!(typeof launchState!=='undefined'&&launchState&&(launchState.sep||launchState.handedOff)); /* wantedCold retired from separation onward */
 state.sinceResumeMs=anticipateResumeAt==null?null:Math.round(performance.now()-anticipateResumeAt);
 /* anticipate-4 audit: these signals were scored but never fed. */
 state.viewSwitchesRecent=(window.__anticipateViewSwitches||[]).filter(function(t){return performance.now()-t<10000;}).length;
 var _gate=document.getElementById('launchAssetGate');
 state.gateStalledMs=(_gate&&(_gate.dataset.state==='loading'||_gate.dataset.state==='streaming')&&window.__anticipateGateSince)?Math.round(performance.now()-window.__anticipateGateSince):0;
 state.warp=typeof speed!=='undefined'?speed:state.warp;
 return Object.assign(state,extra||{});
}
function anticipateSample(state){
 if(!anticipateWatchdog)return null;
 var r=anticipateWatchdog.sample(state);
 window.__anticipateLevel=r.level;
 window.__anticipateAdmission=r.admission;
 return {level:r.level,sampledLevel:r.sampledLevel,score:r.score,reasons:r.reasons,actions:r.actions};
}
function anticipateShed(moment){
 /* anticipate-2: preflight ACTS before the burst/transfer, it
  * does not just record. Owner log 03:43Z died at handoff with
  * tiles 110/112 because admission shedding never shrank the
  * resident set. Shed farthest resident tiles to the watchdog
  * safe target and release far site/booster residency NOW,
  * before separation/handoff stacks its own work. */
 var out={moment:moment,tiles:null,farResidency:null};
 try{
  var L=(typeof lcSurf==='function')?lcSurf():null;
  var adm=window.__anticipateAdmission;
  var target=(adm&&Number.isFinite(adm.residentTarget))?adm.residentTarget:null;
  if(target==null&&window.UniverseAnticipate)target=UniverseAnticipate.residentTarget(anticipateState());
  /* Burst moments shed to at most the pressure target even if
   * the last sample was watch: handoff itself is the load. */
  if(window.UniverseRuntime?.report?.().mobile)
   target=Math.min(target==null?84:target,84);
  if(L&&L.continuous&&L.continuous.tiles&&L.continuous.tiles.shedResident&&target!=null)
   out.tiles=L.continuous.tiles.shedResident(target,window.UniverseRuntime?.report?.().mobile?16:64); /* anticipate-4: disposal burst budget */
  if(moment==='handoff'&&L&&L.model&&L.model.releaseLaunchResidency)
   out.farResidency=L.model.releaseLaunchResidency(moment); /* anticipate-3: site/boosters/stage2/detail released BEFORE destination activation, capsule visual kept */
  else if((moment==='handoff'||moment==='separation')&&L&&L.model&&L.model.releaseFarResidency)
   out.farResidency=L.model.releaseFarResidency(moment);
  /* Pad-only effect programs (deluge, pad fluid volume) are
   * dead after liftoff: dispose their materials through the
   * budgeted queue at separation/handoff so programs drop
   * before departure; return-to-pad re-enqueues warmup
   * (resetSurfaceFalcon) and recompiles staged at pad idle. */
  if((moment==='separation'||moment==='handoff')&&L){
   var padMats=new Set();
   for(var root of [L.deluge,L.fxPadMesh])root?.traverse(o=>{var ms=Array.isArray(o.material)?o.material:o.material?[o.material]:[];for(var m of ms)padMats.add(m);});
   out.padEffectMaterialsQueued=queueDisposeBatch([...padMats]);window.__padProgramsReleased=true;
   programSample('pad-effect-release');
  }
 }catch(e){out.error=String(e&&e.message||e);}
 try{window.UniverseFlightRecorder?.event('anticipation-shed',out,true);}catch(e){}
 return out;
}
function anticipatePreflight(moment){
 if(!window.UniverseAnticipate)return null;
 var shed=(moment==='handoff'||moment==='separation')?anticipateShed(moment):null;
 var pf=UniverseAnticipate.preflight(anticipateState(),moment);
 if(shed)pf.shed=shed;
 try{window.UniverseFlightRecorder?.event('anticipation-preflight',pf,true);}catch(e){}
 return pf;
}
/* anticipate-4 audit: EVERY transition preflights+sheds before
 * its burst, not only separation/handoff (owner: inspect code
 * and anticipate early, do not wait for the log). */
function anticipateTransition(moment){
 try{
  var pf=anticipatePreflight(moment);
  if(window.UniverseRuntime?.report?.().mobile&&(pf&&(pf.level==='pressure'||pf.level==='critical')))anticipateShed(moment);
  anticipateSample(anticipateState());
  return pf;
 }catch(e){return null;}
}
window.__anticipateTransition=anticipateTransition;
/* anticipate-3 staged handoff: one step per frame on mobile,
 * watchdog sample between steps, so release / transfer / chase /
 * UI never stack in the single frame that killed the tab at
 * orbitHandoff (owner log 04:21Z, tiles already shed to 76).
 * Desktop runs the same steps synchronously (proven route). */
/* Frame separation enforced by rendered-frame counter, not
 * wall clock: owner log 05:57Z stages 3/4 fired 30 ms apart
 * inside one 2 s frame at fps 0.5. Next step waits for a
 * newly rendered frame (3 s fallback if rendering stalls). */
function anticipateNextFrame(fn){
 var f=(typeof renderedFrames!=='undefined')?renderedFrames:0,t0=performance.now();
 (function poll(){if(((typeof renderedFrames!=='undefined')&&renderedFrames>f)||performance.now()-t0>3000)fn();else setTimeout(poll,16);})();
}
/* Program residency ledger + strict heavy window
 * (anticipate-6 log): every program jump is attributed to the
 * job running when it appeared, and destination building /
 * capsule preload can never overlap again. */
var programLedger=(window.UniverseAnticipate&&UniverseAnticipate.createProgramLedger)?UniverseAnticipate.createProgramLedger():null;
var heavyWindow=(window.UniverseAnticipate&&UniverseAnticipate.createHeavyWindow)?UniverseAnticipate.createHeavyWindow():null;
function programSample(source){
 if(!programLedger||!renderer.info?.programs)return null;
 var keys=renderer.info.programs.map(function(pr){return pr.cacheKey||String(pr.id);});
 var r=programLedger.sample(source||(heavyWindow&&heavyWindow.holder())||'render',keys);
 if(r.added>=8||r.removed>=8){try{window.UniverseFlightRecorder?.event('programs',r,true);}catch(e){}}
 return r;
}
function anticipateStageHandoff(steps){
 var plan=window.UniverseAnticipate?UniverseAnticipate.handoffPlan(anticipateState()):{staged:false};
 var i=0;
 function run(){
  if(i>=steps.length)return;
  var step=steps[i++];
  try{window.UniverseFlightRecorder?.event('anticipation-stage',{step:step.name,index:i,total:steps.length,staged:plan.staged},true);}catch(e){}
  if(step.run()===false)return; /* aborted (transfer unavailable) */
  try{programSample('handoff:'+step.name);}catch(e){}
  try{anticipateSample(anticipateState());}catch(e){}
  if(i<steps.length){if(plan.staged)anticipateNextFrame(run); /* next RENDERED frame; single-rAF-chain rule: no new rAF site */else run();}
 }
 run();
 return plan.staged;
}
/* Deferred-crash completion helpers (owner: fix completely all
 * deferred, no quality cut). Staged activation one step per
 * frame on mobile, budgeted dispose queue for surface/
 * destination/observatory eviction, guidance time-slicer.
 * Desktop/QA keep the proven synchronous route. */
function anticipateStaged(label,steps,shouldContinue){
 var staged=!!(window.UniverseRuntime?.report?.().mobile&&!qaMode);
 if(window.UniverseAnticipate&&UniverseAnticipate.runStaged)
  return UniverseAnticipate.runStaged(steps,{staged:staged,label:label,shouldContinue:shouldContinue,
   schedule:function(fn){anticipateNextFrame(fn);},
   record:function(type,data){try{window.UniverseFlightRecorder?.event(type,data,true);}catch(e){}}});
 for(var i=0;i<steps.length;i++){if(shouldContinue&&!shouldContinue())break;if(steps[i].run()===false)break;}
 return {staged:false,done:true};
}
var appDisposeQueue=(window.UniverseAnticipate&&UniverseAnticipate.createBudgetQueue)?UniverseAnticipate.createBudgetQueue({
 label:'app-eviction',maxItems:48,maxMs:4,
 schedule:function(fn){setTimeout(fn,16);},
 record:function(type,data){try{window.UniverseFlightRecorder?.event(type,data,true);}catch(e){}}
}):null;
function queueDispose(resource){
 if(!resource||!resource.dispose)return false;
 if(!appDisposeQueue||!(window.UniverseRuntime?.report?.().mobile)){resource.dispose();return true;}
 return appDisposeQueue.enqueue(resource,function(){resource.dispose();});
}
function queueDisposeBatch(resources){
 var n=0;for(var i=0;i<resources.length;i++)if(queueDispose(resources[i]))n++;
 return n;
}
var _frCensus={at:0,value:null};
function flightRecorderCensus(){
 var now=performance.now();
 if(_frCensus.value&&now-_frCensus.at<30000)return _frCensus.value;
 var textures=new Set(),geometries=new Set(),texBytes=0,geoBytes=0,nodes=0,seenImages=new Set(),_frTrunc=false;
 /* Referenced-texture breakdown (458 MiB in owner log): bucket by
    largest dimension so the next log proves whether retention is
    4K vehicle maps (kept, mandate) or duplicated mid-size maps. */
 var texBuckets={le512:0,le1024:0,le2048:0,gt2048:0};
 var _texKeys=['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap','alphaMap','bumpMap','displacementMap','envMap','lightMap'];
 var roots=[];
 try{var L=typeof lcSurf==='function'?lcSurf():null;if(L){if(L.lunxRoot)roots.push(L.lunxRoot);if(L.importedPad)roots.push(L.importedPad);}}catch(e){}
 for(var r=0;r<roots.length;r++){
  roots[r].traverse(function(o){
   if(++nodes>20000){_frTrunc=true;return;}
   if(o.geometry&&!geometries.has(o.geometry)){
    geometries.add(o.geometry);
    var attrs=o.geometry.attributes||{};
    for(var k in attrs){var a=attrs[k];if(a&&a.array)geoBytes+=a.array.byteLength||0;}
    if(o.geometry.index&&o.geometry.index.array)geoBytes+=o.geometry.index.array.byteLength||0;
   }
   var mats=Array.isArray(o.material)?o.material:o.material?[o.material]:[];
   for(var mi=0;mi<mats.length;mi++){
    var m=mats[mi];if(!m)continue;
    /* Known texture slots only: enumerating every material key on
       thousands of nodes made the census itself a main-thread block
       after pad arrival (proof-drive stall, 2026-12-13). */
    for(var _ki=0;_ki<_texKeys.length;_ki++){
     var v=m[_texKeys[_ki]];
     if(v&&v.isTexture&&!textures.has(v)){
      textures.add(v);
      /* Identical-texture sharing (iPhone fix): many Texture objects
         share one image/source and one GPU copy — count bytes once
         per image, or the estimate overstates residency. */
      var imgKey=v.source||v.image;
      if(imgKey&&!seenImages.has(imgKey)){
       seenImages.add(imgKey);
       var _bytes=0,_img=v.image||(v.source&&v.source.data);
       if(v.mipmaps&&v.mipmaps.length){for(var mp=0;mp<v.mipmaps.length;mp++){var d=v.mipmaps[mp]&&v.mipmaps[mp].data;if(d)_bytes+=d.byteLength||d.length||0;}}
       else if(_img&&_img.width&&_img.height)_bytes=_img.width*_img.height*4*(v.generateMipmaps===false?1:4/3);
       texBytes+=_bytes;
       var _dim=_img?Math.max(_img.width||0,_img.height||0):0;
       texBuckets[_dim<=512?'le512':_dim<=1024?'le1024':_dim<=2048?'le2048':'gt2048']+=_bytes;
      }
     }
    }
   }
  });
 }
 _frCensus={at:now,value:{referencedTextures:textures.size,referencedGeometries:geometries.size,
  textureMiBEstimate:Math.round(texBytes/104857.6)/10,geometryMiBEstimate:Math.round(geoBytes/104857.6)/10,censusNodes:nodes,censusTruncated:_frTrunc,
  textureMiBBySize:{le512:Math.round(texBuckets.le512/104857.6)/10,le1024:Math.round(texBuckets.le1024/104857.6)/10,le2048:Math.round(texBuckets.le2048/104857.6)/10,gt2048:Math.round(texBuckets.gt2048/104857.6)/10}}};
 return _frCensus.value;
}
if(window.UniverseFlightRecorder){
 UniverseFlightRecorder.attachCanvas(renderer.domElement);
 UniverseFlightRecorder.setProvider(function(){
  var L=null;try{L=typeof lcSurf==='function'?lcSurf():null;}catch(e){}
  var gate=document.getElementById('launchAssetGate');
  var rb=L&&L.model&&L.model.renderBudget?L.model.renderBudget():null;
  var census=(typeof launchActive!=='undefined'&&launchActive)?flightRecorderCensus():null;
  var camMode=window.UniverseLaunchCam&&UniverseLaunchCam.mode?UniverseLaunchCam.mode():null;
  /* distanceM is camera-to-PAD distance (it grows to thousands of km
     in dragon view during ascent — owner log 2026-12-14 read as the
     camera drifting off the capsule). capsuleDistanceM is the real
     framing distance to the Dragon anchor; padDistanceM aliases the
     old field with honest semantics. */
  var dist=null,capsuleDist=null;
  try{if(L&&L.padPos&&surfCamera)dist=Math.round(surfCamera.position.distanceTo(L.padPos));}catch(e){}
  try{if(L&&L.s2&&surfCamera){var _cp=new THREE.Vector3();L.s2.getWorldPosition(_cp);capsuleDist=Math.round(surfCamera.position.distanceTo(_cp));}}catch(e){}
  var snapshotState={
   phase:(gate&&gate.dataset.state&&gate.dataset.state!=='ready')?'gate:'+gate.dataset.state:
     (typeof launchActive!=='undefined'&&launchActive)?('launch:'+((typeof physicalTransfer!=='undefined'&&physicalTransfer&&physicalTransfer.fromLaunch)?physicalGuidanceLabel(physicalTransfer):((typeof launchTelemetry!=='undefined'&&launchTelemetry&&launchTelemetry.phase)||'pad'))):
     surfaceActive?('surface:'+(currentSurf&&currentSurf.id)):('mode:'+mode),
   mode:mode,surface:currentSurf&&currentSurf.id||null,
   launchActive:typeof launchActive!=='undefined'?!!launchActive:false,paused:!!paused,warp:speed, /* pause freezes sim time; render/recorder continue so drag still works — log now says so */
   camera:{mode:camMode,target:camMode,distanceM:dist,padDistanceM:dist,capsuleDistanceM:capsuleDist,viewDistM:(window.UniverseLaunchCam&&UniverseLaunchCam.debug)?UniverseLaunchCam.debug().dist:null,fov:surfCamera?Math.round(surfCamera.fov):null,
     position:surfCamera?surfCamera.position.toArray().map(function(v){return Math.round(v)}):null},
   residency:Object.assign({
     textures:renderer.info&&renderer.info.memory?renderer.info.memory.textures:null,
     geometries:renderer.info&&renderer.info.memory?renderer.info.memory.geometries:null,
     drawCalls:typeof lastSurfaceRenderStats!=='undefined'&&lastSurfaceRenderStats?lastSurfaceRenderStats.calls:null,
     triangles:typeof lastSurfaceRenderStats!=='undefined'&&lastSurfaceRenderStats?lastSurfaceRenderStats.triangles:null,
     jsHeapMiB:performance.memory?Math.round(performance.memory.usedJSHeapSize/104857.6)/10:null,
     glRenderer:(()=>{try{const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);}catch(e){return null}})()
   },census||{}),
   queue:window.UniverseRuntime?UniverseRuntime.report().texturePromotions:null,
   lod:rb&&rb.sceneLod?{transitions:rb.sceneLod.visibilityTransitions,hidden:rb.sceneLod.hidden,pendingShow:rb.sceneLod.pendingShow||0,
     cabinPending:rb.sceneLod.cabinPending||0,cabinRevealedTotal:rb.sceneLod.cabinRevealedTotal||0,viewCycle:rb.sceneLod.viewCycle||null,
     managed:rb.sceneLod.managed,engineBayPx:rb.sceneLod.engineBayPx}:null,
   viewSwitch:window.__lcViewSwitch||null,
   capsuleVisual:{modelReady:typeof destinationReturnModel!=='undefined'&&!!destinationReturnModel,loading:typeof destinationReturnLoad!=='undefined'&&!!destinationReturnLoad,chase:typeof physicalTransfer!=='undefined'&&physicalTransfer?!!physicalTransfer.chase:null,groupVisible:typeof destinationReturnModel!=='undefined'&&destinationReturnModel?!!destinationReturnModel.group.visible:null},
   restore:rb?rb.geometryStreaming:null,
   gate:rb?rb.streamGate||null:null,
   gpuRelease:rb?rb.gpuRelease:null,
   quality:window.UniverseRuntime?UniverseRuntime.quality().name:null,
   warmup:L&&L.effectWarmup?L.effectWarmup.report():null,
   programs:renderer.info&&renderer.info.programs?renderer.info.programs.length:null,
   programsBySource:(function(){try{programSample();return programLedger?programLedger.report():null;}catch(e){return null;}})(),
   destinationPrecompile:(typeof window!=='undefined'&&window.__destinationPrecompile)||null,
   /* Perf30 batch 2 draw-call audit: the recorder previously carried
    * only total calls/triangles, so a phone log could not attribute
    * calls to passes or say what batching saved vs turned away.
    * batchStats/padBatchStats are the static site/pad batch+merge
    * reports (savedDraws per opaque pass), vehicleBatch the live
    * instancing report when that path runs (null on mobile, where
    * vehicleLOD replaces it), passes the per-pass call split. All
    * read-only snapshots of existing reports; no per-frame cost. */
   drawAudit:{passes:(typeof lastSurfaceRenderStats!=='undefined'&&lastSurfaceRenderStats)?lastSurfaceRenderStats.passes:null,
    batchStats:L&&L.model?L.model.batchStats||null:null,
    padBatchStats:L?L.padBatchStats||null:null,
    vehicleBatch:L&&L.vehicleBatch?L.vehicleBatch.report():null,
    vehicleLOD:L&&L.vehicleLOD?L.vehicleLOD.report():null,
    /* Pass audit (next batch): prove per log whether the
       transmission whole-opaque resubmission or a shadow pass ran
       on the owner's device, instead of inferring from fps. */
    passAudit:{transmissionAllowed:L&&L.transmissionGate?L.transmissionGate.allowed:null,
     transmissionMaterials:L&&L.transmissionGate?L.transmissionGate.materials:null,
     shadowMapEnabled:!!renderer.shadowMap?.enabled,
     shadowType:renderer.shadowMap?renderer.shadowMap.type:null,
     submitMs:(typeof lastSurfaceRenderStats!=='undefined'&&lastSurfaceRenderStats)?Math.round(lastSurfaceRenderStats.submitMs*10)/10:null}},
   governor:window.UniverseRuntime?(()=>{var q=UniverseRuntime.quality();return {step:q.step,preset:q.preset,launchCap:q.launchCap,fireSteps:q.fireSteps,nozzleSteps:q.nozzleSteps,smokeSteps:q.smokeSteps,gridCap:q.gridCap};})():null,
   fluid:L&&L.fx?{pad:!!L.fx.pad,prewarmed:!!L.fxPrewarmed,allocations:L.fx.allocations,releases:L.fx.releases}:null,
   earthTiles:L&&L.continuous&&L.continuous.tiles?{...L.continuous.tiles.stats,atlas:L.continuous.atlas?(L.continuous.atlas.high?'hi':'2K'):null}:null,
   resolution:{width:renderer.domElement.width,height:renderer.domElement.height,pixelRatio:renderer.getPixelRatio()},
   fps:typeof perfState!=='undefined'?Math.round(perfState.fps*10)/10:null
  };
  /* Watchdog samples the snapshot it just built (0.5 Hz, no new
   * loop): anticipation level/reasons ride every snapshot, and a
   * level rise records an `anticipation` event with the actions
   * taken before the next heavy job can stack. */
  snapshotState.anticipation=anticipateSample(Object.assign({},snapshotState,{
   mobile:!!window.UniverseRuntime?.report?.().mobile,hidden:!!document.hidden,
   airborne:!!((typeof launchState!=='undefined'&&launchState&&launchState.t>=0)||(typeof physicalTransfer!=='undefined'&&physicalTransfer&&physicalTransfer.fromLaunch)),
   capsuleReady:snapshotState.capsuleVisual.modelReady,capsuleLoading:snapshotState.capsuleVisual.loading,
   sinceResumeMs:anticipateResumeAt==null?null:Math.round(performance.now()-anticipateResumeAt)
  }));
  return snapshotState;
 });
}

/* ============ ENTRY PICKER (2026-12-10) ============
   Asked on EVERY entry, remembered nowhere: Observation keeps the
   observatory exactly as it was; Simulation starts on Earth, on the
   ground next to the Falcon 9 at LC-39A (setMode('launch') → the pad,
   no auto-ignition). No mode is entered until a choice is made — the
   picker is visible by default in the markup, and only a choice hides it. */
/* Recovery: explicit startup choice, bypassed only by existing capture QA URLs. */
var UniverseEntry={chosen:null,choose:function(kind){}};
(function(){
 var picker=document.getElementById('entryPicker');
 if(!picker){window.UniverseEphemeris?.start?.();return;}
 var params=new URLSearchParams(location.search);
 if(['launchqa','surfaceqa','destinationqa','altitudeqa','farqa'].some(function(k){return params.has(k)})){picker.remove();window.UniverseEphemeris?.start?.();return;}
 function choose(kind){
  if(UniverseEntry.chosen||!['observation','simulation'].includes(kind))return;
  UniverseEntry.chosen=kind;
  /* Flight recorder: one rolling log, rewritten on each entry
     (Simulation and Observation alike). */
  try{window.UniverseFlightRecorder?.startSession(kind);}catch(e){}
  picker.style.display='none';
  document.body.classList.add('entry-'+kind);
  if(typeof syncClockProfile==='function')syncClockProfile();
  if(kind==='observation'){document.querySelectorAll('.mode-btn[data-mode="flight"],.mode-btn[data-mode="launch"]').forEach(function(b){b.hidden=true});}
  /* Batch 4 (plan 3.2): the 25.6 MiB ephemeris/SPICE caches load only
     now that a mode has been chosen, whichever it is; until they land,
     callers use the calculated ephemeris, as they did while the old
     script-eval downloads were in flight. */
  window.UniverseEphemeris?.start?.();
  if(kind==='simulation'){
   /* Daylight launch (2026-12-10): the observatory clock runs at 1 day/sec,
      so the pad inherits whatever time of day the picker was open long
      enough to reach — often night, when the dome is black, the launch
      hook hides the stars, and the unlit Falcon is invisible (the blank
      pad). Snap forward to the next sun altitude above 20 deg at LC-39A
      using the real ephemeris, never more than two days ahead. Real
      Falcon launches are daylight; the user can still move time later. */
   try{for(var _h=0;_h<48;_h+=0.25){var _d=surfBodyDir('earth','sun',simMs+_h*3600000),_aa=_d&&surfAltAz('earth',simMs+_h*3600000,_d);if(_aa&&_aa.altDeg>20){simMs+=_h*3600000;break;}}if(typeof syncClockUI==='function')syncClockUI();}catch(e){}
   lcAutoLaunch=false;launchDirectEntry=true;
   setLaunchAssetGate('loading','Checking this device and preparing your simulation.');
   window.UniverseLaunchProgress({label:'Starting simulator',detail:'Checking saved assets and launch requirements.'});
   // Paint the real loading panel before synchronous surface/renderer setup.
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
    try{window.LunxAssets?.requestPersistence?.();setMode('launch');}
    catch(e){lcPending=false;setLaunchAssetGate('error',e.message||String(e));}
   }));
  }
 }
 UniverseEntry.choose=choose;
 var ob=document.getElementById('entryPickObservation'), sm=document.getElementById('entryPickSimulation');
 if(ob)ob.addEventListener('click',function(){choose('observation')});
 if(sm)sm.addEventListener('click',function(){choose('simulation')});
 /* Module-import recovery reload (lunx-assets.js) returns with
    ?resume=simulation so the owner lands back in Simulation instead
    of the picker after the one automatic fresh reload. */
 try{if(new URLSearchParams(location.search).get('resume')==='simulation')setTimeout(function(){choose('simulation')},0);}catch(e){}
})();
window.UniverseEntry=UniverseEntry;

/* ===== Phase 5: global search — every registered object + catalogue entries,
   grouped by kind, full keyboard navigation (↑ ↓ Enter Esc), / to focus ===== */
var searchInput=document.getElementById('searchInput'), searchRes=document.getElementById('searchRes'), searchBar=document.getElementById('searchBar');
var searchItems=[], searchActive=-1;
function searchGroup(ud){var t=ud.type;if(t.indexOf('Interstellar')===0)return 'Interstellar';if(t.indexOf('Moon')===0)return 'Moons';if(t==='Spacecraft'||t.indexOf('Spacecraft')===0)return 'Spacecraft';if(t.indexOf('Nearby star')===0)return 'Nearby stars';if(t.indexOf('Large-scale')===0)return 'Cosmic web';if(t.indexOf('Exoplanet')===0||t.indexOf('Star')===0)return 'Stars & exoplanets';if(t.indexOf('Deep space')===0)return 'Deep space';if(t.indexOf('Comet')===0||t.indexOf('Asteroid')===0)return 'Small bodies';return 'Sun, planets & dwarfs'}
function closeSearch(){searchRes.classList.remove('show');searchInput.setAttribute('aria-expanded','false');searchItems=[];searchActive=-1}
function gotoSearchResult(it){
 closeSearch(); searchInput.value=''; searchBar.classList.remove('hasq'); searchInput.blur();
 if(it.cat){showInfo(it.cat);return}
 var r=it.reg, t=r.ud.type, need=null;
 if(r.ud.view)need=r.ud.view;
 else if(r.ud.sysId)need='exo';
 else if(t.indexOf('Nearby star')===0)need='stars';
 else if(t.indexOf('Exoplanet')===0||t.indexOf('Star · ultra')===0||t.indexOf('Star · red')===0)need='exo';
 else if(t.indexOf('Deep space')===0)need='deep';
 else if(t.indexOf('Large-scale')===0)need='cosmic';
 else if(t.indexOf('Milky Way')===0)need='milkyway';
 if(need){if(mode!==need)setMode(need)}
 else if(!inSolarMode())setMode('solar');
 if(r.ud.sysId)showExoSystem(r.ud.sysId,false);
 /* Inspecting flies to a view without locking follow — follow starts only
    from the Follow button or F key, and any existing follow is left alone. */
 inspectObject(r.ud,focusDist(r.ud));
}
function normSearch(x){return String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function searchScore(q,name,type){
 var n=normSearch(name),t=normSearch(type),hay=n+' '+t;
 if(n===q)return 0;
 if(n.indexOf(q)===0)return 1;
 var words=n.split(' ');
 for(var i=0;i<words.length;i++)if(words[i].indexOf(q)===0)return 2+i*0.01;
 var idx=n.indexOf(q); if(idx>=0)return 3+idx*0.01;
 var qt=q.split(' ').filter(Boolean);
 if(qt.length>1&&qt.every(function(w){return hay.indexOf(w)>=0}))return 4;
 if(hay.indexOf(q)>=0)return 5;
 /* subsequence fuzzy match: "vyg1" still finds Voyager 1 */
 var qi=0;for(var j=0;j<hay.length&&qi<q.length;j++)if(hay[j]===q[qi])qi++;
 if(qi===q.length)return 6;
 return null;
}
function runSearch(){
 var q=normSearch(searchInput.value); searchRes.innerHTML=''; searchItems=[]; searchActive=-1;
 searchBar.classList.toggle('hasq',searchInput.value.trim().length>0);
 if(q.length<2){closeSearch();return}
 var scored=[];
 Object.keys(REG).forEach(function(k){var r=REG[k];var sc=searchScore(q,r.ud.name,r.ud.type);if(sc!==null)scored.push({score:sc,reg:r,grp:searchGroup(r.ud),name:r.ud.name})});
 Object.keys(CATALOG).forEach(function(k){if(!REG[k]){var c=CATALOG[k];var sc=searchScore(q,c.name,c.type);if(sc!==null)scored.push({score:sc+0.5,cat:c,grp:searchGroup(c)+' · catalogue',name:c.name})}});
 scored.sort(function(a,b){return a.score-b.score||a.name.localeCompare(b.name)}); scored=scored.slice(0,12);
 if(!scored.length){searchRes.innerHTML='<button disabled>No match — try Europa, Voyager 1, Titan…</button>';searchRes.classList.add('show');searchInput.setAttribute('aria-expanded','true');return}
 var lastGrp='';
 scored.forEach(function(s){if(s.grp!==lastGrp){lastGrp=s.grp;var h=document.createElement('div');h.className='grp-h';h.textContent=s.grp;searchRes.appendChild(h)}
  var b=document.createElement('button');b.setAttribute('role','option');var nm=s.reg?s.reg.ud.name:s.cat.name, ty=s.reg?s.reg.ud.type:s.cat.type;
  b.innerHTML=nm+'<small>'+ty+(s.cat?' · catalogue only':'')+'</small>';
  var item={reg:s.reg,cat:s.cat,btn:b}; searchItems.push(item);
  b.onclick=function(){gotoSearchResult(item)}; searchRes.appendChild(b)});
 searchRes.classList.add('show'); searchInput.setAttribute('aria-expanded','true');
}
function markActive(){searchItems.forEach(function(it,i){it.btn.classList.toggle('active',i===searchActive);if(i===searchActive)it.btn.scrollIntoView({block:'nearest'})})}
searchInput.addEventListener('input',runSearch);
searchInput.addEventListener('keydown',function(e){
 if(e.key==='ArrowDown'){e.preventDefault();if(searchItems.length){searchActive=Math.min(searchItems.length-1,searchActive+1);markActive()}}
 else if(e.key==='ArrowUp'){e.preventDefault();if(searchItems.length){searchActive=Math.max(0,searchActive-1);markActive()}}
 else if(e.key==='Enter'){if(searchActive>=0&&searchItems[searchActive]){e.preventDefault();gotoSearchResult(searchItems[searchActive])}else if(searchItems.length){e.preventDefault();gotoSearchResult(searchItems[0])}}
 else if(e.key==='Escape'){closeSearch();searchInput.blur()}
});
document.getElementById('searchClear').onclick=function(){searchInput.value='';searchBar.classList.remove('hasq');closeSearch();searchInput.focus()};
document.addEventListener('pointerdown',function(e){if(!e.target.closest('.searchbar'))closeSearch()});
document.addEventListener('keydown',function(e){
 var tag=(document.activeElement&&document.activeElement.tagName)||'';
 if(e.key==='/'&&!/INPUT|SELECT|TEXTAREA/.test(tag)){e.preventDefault();searchInput.focus();searchInput.select()}
 else if(e.key==='Escape'){following=null;syncFollowHud();closeSearch();infoPanel.classList.remove('show');sidePanel.classList.remove('show')}
 else if((e.key==='f'||e.key==='F')&&!/INPUT|SELECT|TEXTAREA/.test(tag)&&selected&&selected.obj){if(following===selected.obj){following=null}else{followDist=selected.type==='Spacecraft'?7:selected.type.indexOf('Moon')===0?5:14;flyToObject(selected.obj,followDist,true)}syncFollowHud();if(selected)showInfo(selected)}
});

/* clock controls */
var pauseBtn=document.getElementById('pauseBtn'), simClockEl=document.getElementById('simClock'), clockBadge=document.getElementById('clockBadge');
var motionEl=document.getElementById('motionStatus'), elapsedEl=document.getElementById('elapsedCtr'), eclipseBanner=document.getElementById('eclipseBanner');
/* One-space time control: one label formatter for the requested rate and
   for the effective rate when powered flight clamps it (below). */
function speedLabelOf(v){if(v>=86400)return compactNum(Math.round(v/86400*100)/100)+'d/s';if(v>=3600&&v%3600===0)return compactNum(v/3600)+'h/s';if(v>=1000)return compactNum(v)+'×';if(v>=60)return compactNum(v/60)+'m/s';return compactNum(v)+'×'}
function speedLabel(){return speedLabelOf(speed)}
/* Effective-rate honesty: returns the applied rate only when it is
   genuinely below the requested rate (powered-flight physics bound);
   null when the full requested rate is being applied. */
function clockClampRate(requested,step,dt){if(!(dt>0)||!(requested>0)||!(step>=0))return null;var applied=step/dt;return applied<requested*0.999?applied:null}
function syncMotionUI(){
 pauseBtn.textContent=paused?'▶':'⏸';pauseBtn.setAttribute('aria-label',paused?'Play':'Pause');pauseBtn.title=paused?'Play (Space)':'Pause (Space)'; pauseBtn.classList.toggle('is-paused',paused); pauseBtn.classList.toggle('primary',!paused);
 motionEl.classList.toggle('paused',paused);
 motionEl.innerHTML='<span class="dot"></span>'+(dirSign<0&&!paused?'⏪':'');motionEl.setAttribute('aria-label',paused?'Paused':'Running at '+speedLabel()+(dirSign<0?', reversed':''));motionEl.title=motionEl.getAttribute('aria-label');
 hintEl.textContent=paused?'⏸ Space':'▶ drag · tap';
}
pauseBtn.onclick=function(){paused=!paused;syncMotionUI();syncClockUI()};
document.getElementById('revBtn').onclick=function(){dirSign*=-1;var rb=document.getElementById('revBtn');rb.textContent=dirSign<0?'⏩':'⏪';rb.setAttribute('aria-label',dirSign<0?'Forward time':'Reverse time');rb.title=rb.getAttribute('aria-label');syncMotionUI();syncClockUI()};
var speedSel=document.getElementById('speedSel');
/* Per-entry rates (owner 2026-12-14): Observation timelapse never drives
   Simulation physics and Simulation warp never hijacks the observatory
   clock. No entry (QA drives): state-based as before. */
function currentClockProfile(){var e=window.UniverseEntry&&window.UniverseEntry.chosen;if(e==='observation')return 'overview';if(e==='simulation')return 'mission';return (surfaceActive||launchActive||mode==='surface'||mode==='launch'||mode==='flight'||simOrbit||physicalTransfer||travelAnim||flight?.active||voyage?.active)?'mission':'overview'}
function syncClockProfile(){var profile=currentClockProfile();if(profile!==clockProfile){clockProfile=profile;setSpeed(clockSpeeds[profile],true);}
 var physical=profile==='mission';
 var body=document.body,changed=body.classList.contains('sim-clock-context')!==physical;
 body.classList.toggle('sim-clock-context',physical);
 if(changed){body.classList.remove('launch-hud-open');lcHudBubbleSync();}
 // An active integrated flight cannot rewind or jump epochs without restoring its state.
 var locked=!!(physicalTransfer||(flight?.active&&flight.physical&&!flight.arrived)||(launchActive&&launchState&&(!launchState.done||(launchState.returnMission&&!launchState.returnMission.done))));
 if(locked&&dirSign<0){dirSign=1;syncMotionUI();syncClockUI();}
 document.getElementById('revBtn').disabled=locked;
 for(const e of document.querySelectorAll('.controls [data-jump],#datePick,#goDate,#nowBtn'))e.disabled=locked;
}
function setSpeed(v,automatic){if(!Number.isFinite(v)||!(v>0)||v>1e9)return false;if(!automatic){clockProfile=currentClockProfile();clockSpeeds[clockProfile]=v;} /* per-entry rate: a manual rate belongs to its entry only and is never reset by entering orbit/travel within that entry */speed=v;
 var match=null;for(var i=0;i<speedSel.options.length;i++){if(parseFloat(speedSel.options[i].value)===v){match=speedSel.options[i];break}}
 if(!match){match=document.getElementById('speedCustomOpt');if(!match){match=document.createElement('option');match.id='speedCustomOpt';speedSel.appendChild(match)}match.value=String(v);match.textContent=speedLabel()+'*'}
 else if(match.id!=='speedCustomOpt'){var stale=document.getElementById('speedCustomOpt');if(stale)stale.remove()}
 speedSel.value=match.value;
 syncMotionUI();syncClockUI();
 document.dispatchEvent(new CustomEvent('universe-speed',{detail:{speed:speed,label:speedLabel()}}));try{if(typeof anticipateSample==='function')anticipateSample(anticipateState({warp:v}));if(v>10000&&typeof anticipateShed==='function')anticipateShed('warp-jump');}catch(e){}return true}
window.UniverseSpeed={get:function(){return speed},set:setSpeed,label:speedLabel,simDt:function(dt){return paused?0:dt*speed*dirSign}};
/* One speed control, one space: panels that used to carry their own rate
   select now show a read-only readout fed by the shared clock's event. */
document.addEventListener('universe-speed',function(e){var r=document.getElementById('flightWarpReadout');if(r)r.textContent=e.detail.label});
speedSel.onchange=function(){document.getElementById('speedCustom').value='';setSpeed(parseFloat(speedSel.value))};
document.getElementById('speedCustom').addEventListener('change',function(e){setSpeed(parseFloat(e.target.value))});
document.addEventListener('keydown',function(e){var tag=(document.activeElement&&document.activeElement.tagName)||'';if(e.code==='Space'&&!/INPUT|SELECT|TEXTAREA/.test(tag)){e.preventDefault();paused=!paused;syncMotionUI();syncClockUI()}});
document.querySelectorAll('[data-jump]').forEach(function(b){b.onclick=function(){simMs+=parseFloat(b.dataset.jump)*1000;syncClockUI()}});
document.getElementById('goDate').onclick=function(){var v=document.getElementById('datePick').value;if(v){simMs=Date.parse(v);syncClockUI()}};
document.getElementById('nowBtn').onclick=function(){simMs=Date.now();syncClockUI()};
document.getElementById('labelsBtn').onclick=function(e){labelsOn=!labelsOn;SETTINGS.labels=labelsOn;saveSettings();e.currentTarget.textContent=labelsOn?'🏷':'🚫🏷';e.currentTarget.setAttribute('aria-label','Labels '+(labelsOn?'on':'off'));e.currentTarget.setAttribute('aria-pressed',labelsOn?'true':'false');labelsEl.style.display=labelsOn?'':'none'};
function resetView(){following=null;syncFollowHud();var dest,tgt=new THREE.Vector3(0,0,0);if(mode==='exo'){var eg=exoSysGroups[currentExoSys];if(eg){eg.getWorldPosition(tmpV);tgt=tmpV.clone();dest=tgt.clone().add(new THREE.Vector3(0,26,58))}else dest=new THREE.Vector3(0,26,58)}else if(mode==='deep')dest=new THREE.Vector3(0,1100,5100);else if(mode==='milkyway'&&GALC){tgt=GALC.clone();dest=GALC.clone().addScaledVector(GALN,Math.max(22000,11600/Math.tan(camera.fov*D2R/2)*1.15))}else if(mode==='stars')dest=new THREE.Vector3(0,900,4600);else if(mode==='cosmic')dest=new THREE.Vector3(0,1700,8200);else if(mode==='interstellar')dest=new THREE.Vector3(0,750,2900);else{var f=framePos();dest=new THREE.Vector3(f[0],f[1],f[2])}
 var dur=Math.min(2200,Math.max(600,camera.position.distanceTo(dest)*7))*SETTINGS.flight;startCamFlight(tgt,dest,dur)}
document.getElementById('resetBtn').onclick=resetView;
function fmtClock(){return fmtShortDateTime(simMs)+':'+String(new Date(simMs).getUTCSeconds()).padStart(2,'0')}
function syncClockUI(){simClockEl.textContent=fmtClock();simClockEl.title=new Date(simMs).toISOString().replace('T',' ').slice(0,16)+' UTC · '+(dirSign<0?'−':'')+speedLabel();clockBadge.textContent=fmtClock();
 var elapsedDays=(simMs-loadSimMs)/86400000;
 elapsedEl.textContent=(elapsedDays>=0?'+':'')+elapsedDays.toFixed(2)+'d';elapsedEl.title='Elapsed simulation time since page load';
 var effEl=document.getElementById('speedEffective');if(effEl){var eff=(typeof launchClockEffective!=='undefined'&&launchClockEffective&&Date.now()-launchClockEffective.at<1000)?launchClockEffective.rate:null;var effTxt=eff==null?'':'→ '+speedLabelOf(Math.round(eff))+' max in powered flight';if(effEl.textContent!==effTxt){effEl.textContent=effTxt;effEl.hidden=eff==null;effEl.title=eff==null?'':'Requested '+speedLabel()+' — the flight solver integrates at a fixed step, so mission time is bounded while powered flight is being simulated. The full requested rate applies landed, in orbit and on the surface.'}}
 var dp=document.getElementById('datePick');if(document.activeElement!==dp)dp.value=new Date(simMs).toISOString().slice(0,16);
 var es=eclipseState();
 if(es.active&&solarGroup.visible){eclipseBanner.textContent='🌘 '+es.active.n+' · '+fmtShortDate(Date.parse(es.active.d));eclipseBanner.classList.add('show')}
 else eclipseBanner.classList.remove('show');
 if(mode==='mission'){var mc=document.getElementById('mcClock');if(mc)mc.textContent=fmtClock()+' UTC';
  var mm=document.getElementById('mcMotion');if(mm)mm.textContent=paused?'⏸ Paused':'● Running'+(dirSign<0?' ⏪':'');}
}

/* picking */
var ray=new THREE.Raycaster(), ptr=new THREE.Vector2(), downPos=null;
renderer.domElement.addEventListener('pointerdown',function(e){downPos=[e.clientX,e.clientY];if(camAnim){camAnim=null;controls.enabled=true;veilEl.classList.remove('on')}});
renderer.domElement.addEventListener('pointerup',function(e){if(surfaceActive||launchActive)return;if(!downPos)return;var dx=e.clientX-downPos[0],dy=e.clientY-downPos[1];downPos=null;if(dx*dx+dy*dy>36)return;
 ptr.x=(e.clientX/innerWidth)*2-1;ptr.y=-(e.clientY/innerHeight)*2+1;ray.setFromCamera(ptr,camera);ray.camera=camera;
 var pmode=inSolarMode()?'solar':mode;
 var hits=ray.intersectObjects(pickables.filter(function(o){var u=o.userData;
  if(u&&u.name){var t=u.type||'';var om=u.sysId?'exo':t.indexOf('Nearby star')===0?'stars':t.indexOf('Deep space')===0?'deep':(t.indexOf('Large-scale')===0||t.indexOf('Beyond the observable')===0)?'cosmic':t.indexOf('Interstellar')===0?'interstellar':'solar';
   var ok=(om===pmode)||(pmode==='interstellar'&&om==='solar')||(pmode==='milkyway'&&om==='deep'&&u.name.indexOf('Sagittarius')===0);
   if(!ok)return false}
  var p=o;while(p){if(p.visible===false)return false;p=p.parent}return true}),false);
 if(hits.length){var ud=hits[0].object.userData;if(ud&&ud.name){if(ud.sysId)showExoSystem(ud.sysId,false);inspectObject(ud,focusDist(ud))}}});
/* double-click / double-tap to travel closer */
renderer.domElement.addEventListener('dblclick',function(){if(surfaceActive)return;if(selected&&selected.obj)inspectObject(selected,selected.type==='Spacecraft'?5:9)});

/* labels */
var labelTopClear=250, topstackEl=document.querySelector('.topstack');
var controlsEl=document.querySelector('.controls'), chromeCtlH=220, chromeSheetH=0;
/* Cached UI rects the body labels must fade out before touching
   (bubble rail, nav stack, control bar, open panels…). Measured only
   inside measureLabelClear, whose key guard runs it on resize / panel
   or chrome-class change — updateLabels reads this plain array per
   frame, so the fade adds arithmetic, never layout reads. */
var labelUiRects=[];
var LABEL_UI_SELECTORS='.topstack,.controls,#bubbleRail,.side.show,.info.show,#telemetry,.legend,#cockpitMount,.searchbar,#followHud.show,#flightHud.show,#eclipseBanner.show,#loadIssue,#err,.hint,#destPicker,.panel-show-tab,#launchHudBubble,#fpsBadge';
/* Measure the real chrome (header stack, control bar, open bottom sheet, follow
   HUD) and publish it as CSS variables — panels, banner, telemetry and labels
   all position from these measured values, so on a phone nothing ever overlaps
   or slides under anything else, whatever the actual heights turn out to be. */
var measureLabelClearKey='';
function measureLabelClear(){
 var _bc=document.body.classList;
 var key=innerWidth+'x'+innerHeight+'|'+mode+'|'+(sidePanel?.classList.contains('show')?1:0)+(infoPanel?.classList.contains('show')?1:0)+(followHud?.classList.contains('show')?1:0)+(document.getElementById('flightHud')?.classList.contains('show')?1:0)+'|'+(controlsEl?.className||'')+'|'+document.body.className+'|'+(sidePanel?.className||'')+'|'+(infoPanel?.className||'')+'|'+(topstackEl?.className||'')+'|'+(document.getElementById('legend')?.className||'')+'|'+(document.getElementById('telemetry')?.className||'')+'|'+(document.getElementById('destPicker')?.hidden?1:0)+(document.getElementById('eclipseBanner')?.className||'')+(document.getElementById('loadIssue')?.style.display||'')+'|'+(sidePanel?Math.round(sidePanel.getBoundingClientRect().height):0)+','+(infoPanel?Math.round(infoPanel.getBoundingClientRect().height):0)+','+Math.round(document.querySelector('.searchbar')?.getBoundingClientRect().height||0); /* panel content can grow without a class change (search results, side sheet rewrite): heights in the key re-measure the fade rects; this runs on the 0.25 s UI tick, never per frame */
 if(key===measureLabelClearKey)return;measureLabelClearKey=key;
 var rs=document.documentElement.style;
 /* desktop: the nav stack must start BELOW the measured header — the brand
    paragraph wraps to a different height at every width, so a fixed top
    offset let the section buttons print over the description text. On
    phones the CSS owns the offset, so any inline value is cleared. */
 var topEl=document.querySelector('.top');
 if(topEl&&topstackEl){if(innerWidth>700)topstackEl.style.top=(Math.ceil(topEl.getBoundingClientRect().bottom)+4)+'px';else if(topstackEl.style.top)topstackEl.style.top=''}
 if(topstackEl&&!_bc.contains('chrome-hidden')){labelTopClear=Math.ceil(topstackEl.getBoundingClientRect().bottom)+10;rs.setProperty('--topH',labelTopClear+'px')}
 else if(_bc.contains('chrome-hidden'))labelTopClear=66; /* nav hidden to its tab: labels may use the freed top band again (the tab itself is a cached UI rect below) */
 /* Panel view fix: --timeH is the open sim time panel's height so the
    status line/banner stack below it; --ctlH only counts the controls
    when they actually dock at the bottom (observatory, not hidden). */
 var _timeOpen=_bc.contains('launch-hud-open')&&controlsEl&&controlsEl.getBoundingClientRect().height>0;
 rs.setProperty('--timeH',(_timeOpen?Math.ceil(controlsEl.getBoundingClientRect().height):0)+'px');
 if(controlsEl)chromeCtlH=(_bc.contains('sim-clock-context')||_bc.contains('controls-hidden')||_bc.contains('surfacing'))?14:Math.ceil(controlsEl.getBoundingClientRect().height)+14;
 rs.setProperty('--ctlH',chromeCtlH+'px');
 var sb=document.getElementById('surfBar');if(sb)rs.setProperty('--surfCtlH',Math.ceil(sb.getBoundingClientRect().height)+'px');
 var sh=0;[sidePanel,infoPanel].forEach(function(p){if(p&&p.classList.contains('show')){var r=p.getBoundingClientRect();if(r.height>0)sh=Math.max(sh,Math.ceil(r.height)+4)}});
 chromeSheetH=sh; rs.setProperty('--sheetH',sh+'px');
 var hh=0; if(followHud&&followHud.classList.contains('show'))hh=Math.ceil(followHud.getBoundingClientRect().height)+4;
 /* FIX3: the flight/arrival HUD is a bottom sheet too — measure it into --hudH
    (max of the two HUDs; they are mutually exclusive) so the bottom sheets
    and the eclipse banner stack above it instead of sliding underneath. */
 var fh=document.getElementById('flightHud'); if(fh&&fh.classList.contains('show'))hh=Math.max(hh,Math.ceil(fh.getBoundingClientRect().height)+4);
 rs.setProperty('--hudH',hh+'px');
 /* Refresh the label fade rects (see labelUiRects). Hidden chrome
    (display:none / zero size) contributes nothing, so opening a panel
    adds its rect and closing it removes it on the next measure tick. */
 labelUiRects.length=0;
 document.querySelectorAll(LABEL_UI_SELECTORS).forEach(function(el){
  var r=el.getBoundingClientRect();
  if(r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth)
   labelUiRects.push({l:r.left,t:r.top,r:r.right,b:r.bottom})});}
function chainVisible(o){while(o){if(o.visible===false)return false;o=o.parent}return true}
function groupVisibleFor(it){
 if(it.inter)return mode==='interstellar';
 if(it.stars)return mode==='stars'; if(it.cosmic)return mode==='cosmic';
 if(it.deep)return mode==='deep'; if(it.milky)return mode==='milkyway';
 if(it.ud&&it.ud.sysId)return mode==='exo';
 var exoNames=it.ud&&(it.ud.type.indexOf('Exoplanet')===0||it.ud.type.indexOf('Star · ultra')===0||it.ud.type.indexOf('Star · red')===0);
 if(exoNames)return mode==='exo';
 if(it.craft)return inSolarMode()||mode==='interstellar';
 return inSolarMode();
}
function hideLabel(it){if(it._shown!==false){it.el.style.display='none';it._shown=false}}
/* fix3 — NO LABELS, NO OBSERVATORY PANELS IN THE SIMULATION (user rule,
   2026-12-08; governing rule: every object as in real life). The real
   simulation is flight, surface and launch mode. In those modes the sky
   must show objects as they truly are — no floating name tags on
   planets, moons or spacecraft, and no observatory info card (the
   PLANET/Saturn card with Fly to / Follow belongs to the observatory).
   The flight HUD, flight controls, panels, buttons and arrival messages
   are interface, not object labels, and are untouched by this gate.
   The gate is the SAME predicate as the true-scale gate
   (simTrueScaleActive): orbiting a body (simOrbit) and running a real
   voyage (travelAnim) ARE simulation even though mode stays 'solar'
   while they run, and a physical flight / standing on a surface count
   too — a mode-only check left labels on during an orbit or a voyage.
   Launch mode is the one extra case (it rides the surface scene, not
   the true-scale predicate). */
function simViewActive(){return mode==='launch'||simTrueScaleActive()}
var labelsHidden=false;
var labelPlacedPool=[];
function hideAllLabels(){if(labelsHidden)return;labelsHidden=true;labelItems.forEach(hideLabel);if(labelsEl.style.display!=='none')labelsEl.style.display='none'}
function hideInfoPanel(){if(infoPanel&&infoPanel.classList.contains('show'))infoPanel.classList.remove('show')}
function updateLabels(){
 if(simViewActive()){hideAllLabels();hideInfoPanel();return}
 labelsHidden=false;var wantDisplay=labelsOn?'':'none';if(labelsEl.style.display!==wantDisplay)labelsEl.style.display=wantDisplay;
 var placed=labelPlacedPool,placedCount=0;
 labelItems.forEach(function(it){var show=labelsOn&&groupVisibleFor(it)&&chainVisible(it.obj);
  /* declutter: moons & spacecraft label only when near or followed; major bodies always */
  if(show&&(it.ud.type.indexOf('Moon')===0||it.craft)){
   var isFocus=(following&&following===it.obj)||(selected&&selected.obj===it.obj);
   if(!isFocus){it.obj.getWorldPosition(tmpV2);if(camera.position.distanceTo(tmpV2)>55)show=false}}
  if(!show){hideLabel(it);return}
  it.obj.getWorldPosition(tmpV);tmpV.project(camera);if(tmpV.z>1||tmpV.z<-1){hideLabel(it);return}
  var x=(tmpV.x*0.5+0.5)*innerWidth,y=(-tmpV.y*0.5+0.5)*innerHeight;
  var ax=x,ay=y;   // true anchor, before clamping — the fade below keys off it
  var yMin=(solarGroup.visible?labelTopClear:60);   // measured live from the header/nav/search stack, so labels never slide under it at any width
  if(y<yMin-40){hideLabel(it);return}   // hard hide well above the nav; inside 40px the UI-rect fade ramps it out instead of popping
  /* estimated pill width, measured generously: the clamp below uses the
     label's OWN half-width, so a long name (Hubble Space Telescope) can
     never slide half off the screen edge the way a fixed pad allowed. */
  var lw=it.el.textContent.length*(innerWidth<=700?5.9:6.6)+18, halfW=lw/2+4;
  var yBot=innerHeight-(chromeCtlH+(innerWidth<=700?chromeSheetH:0)+28);
  /* Edge/UI fade (2026-12-12): a pill approaching the viewport edge,
     the bubble rail or any open panel fades to transparent BEFORE it
     touches them, instead of clamping to the edge and sliding under
     the chrome at full opacity. Rects are cached by measureLabelClear
     (resize/panel change), so this is arithmetic only — no layout
     reads per frame. Pill centre sits 20px above the anchor point
     (translate(-50%,-150%) of a ~20px pill). An anchor dragged below
     the control-bar clamp fades the same way, so no pill stays pinned
     above the bar detached from its body. */
  var pen=ay>yBot?Math.max(0,1-(ay-yBot)/24):1;
  var fadePre=window.UniverseLabels?UniverseLabels.labelFade(ax,Math.min(ay,yBot)-20,halfW-4,11,innerWidth,innerHeight,labelUiRects,24,2)*pen:1;
  if(fadePre<=0.05){hideLabel(it);return}   // fully faded: no de-overlap slot reserved either
  x=Math.max(halfW,Math.min(innerWidth-halfW,x));y=Math.min(yBot,y);
  /* de-overlap: when bodies cluster (inner system at wide zoom, worst on a
     narrow phone screen), nudge later labels downward in small steps so
     names never print on top of each other. Placement runs in creation
     order — Sun and the eight planets first — so they always keep their
     labels; a lower-priority label (dwarf planet, comet, other marker)
     that still cannot be separated after the full nudge budget is cleanly
     suppressed for this frame instead of printing over a neighbour. It
     reappears as soon as the view separates the cluster (zoom or follow). */
  var isMajor=it.ud.type==='Planet'||it.ud.name==='Sun'||(selected&&selected.obj===it.obj)||(following&&following===it.obj);
  /* the nudge step and the collision band must exceed the pill height
     (~20px): at 15px the next row still overlapped the pill above by
     several px while the test already called it clear — that is what
     merged Jupiter/Mars/Earth/Venus/Mercury into one unreadable strip. */
  var clear=false;
  for(var tries=0;tries<10;tries++){var hit=false;
   for(var pi=0;pi<placedCount;pi++){var p=placed[pi];
    if(Math.abs(x-p.x)<(lw+p.w)/2-2&&Math.abs(y-p.y)<21){hit=true;break}}
   if(!hit){clear=true;break}
   y+=22; if(y>=yBot){y=yBot;break}}
  if(!clear&&!isMajor){hideLabel(it);return}
  var _slot=placed[placedCount]||(placed[placedCount]={x:0,y:0,w:0});_slot.x=x;_slot.y=y;_slot.w=lw;placedCount++;
  /* Final fade at the nudged position (a nudge can push a pill toward
     the rail/panel the pre-nudge check cleared). Opacity is quantised
     to 0.05 steps and written only on change, like the 0.5px-rounded
     transform — per-frame DOM cost stays flat. */
  var fade=window.UniverseLabels?UniverseLabels.labelFade(ax,y-20,halfW-4,11,innerWidth,innerHeight,labelUiRects,24,2)*pen:1;
  var op=Math.round(fade*20)/20;
  if(op<=0.05){hideLabel(it);return}
  var rx=Math.round(x*2)/2,ry=Math.round(y*2)/2;
  if(it._shown!==true){it.el.style.display='';it._shown=true}
  if(it._op!==op){it._op=op;it.el.style.opacity=op}
  if(it._lx!==rx||it._ly!==ry){it._lx=rx;it._ly=ry;it.el.style.transform='translate3d('+rx+'px,'+ry+'px,0) translate(-50%,-150%)'}})}
/* Package B — site-tag culling. updateLabels (above) already guarantees
   the DOM labels never truncate: it hides behind-camera anchors and
   clamps every pill fully inside the viewport, so a pill is always
   complete and readable. The world-space sprites had no equivalent:
   a sprite is a 3D object, so when the camera moved the LC-39A tag
   rendered as a clipped half-sentence at the screen edge. This runs
   every frame after the surface/launch camera is final, and applies
   the same rule to every registered tag: hide unless the anchor is in
   front of the camera AND the tag's whole projected rect fits inside
   the viewport AND no hill stands between camera and anchor. The
   labels toggle (SETTINGS.labels) hides the sprites too — a label is
   a label. Tags switched off by other logic (a non-KSC landing sets
   _tagOff in landAtPlace) are left alone, never re-shown here.
   Occlusion is the cheap terrain line-of-sight check only: a full
   raycast per tag per frame was judged too expensive, and occlusion
   by the rocket or a building is a known gap, not a covered case. */
function updateSiteTags(){
 if(!surfaceActive||!currentSurf||!window.UniverseLabels)return;
 var grp=surfCache[currentSurf.id]; if(!grp)return;
 var tags=grp.userData.siteTags; if(!tags||!tags.length)return;
 /* fix3 — NO LABELS IN THE SIMULATION: the surface scene IS the sim, and
    a site tag is a floating name label, so none of them render here —
    not the pad tag, not the rover-site tags. The culler below stays in
    place (and headless-tested) for an observatory surface preview, but
    in the sim every tag is hidden and the run is reported as such. */
 tags.forEach(function(s){if(s.visible)s.visible=false;s.userData._culled=true});
 /* Debug snapshot rebuilt only when its inputs change — this ran every
    surface frame, allocating an object + array + per-tag objects. */
 var _offKey=tags.map(function(s){return s.userData._tagOff?1:0}).join('');
 if(window.UniverseLabelCull?.surface!==currentSurf.id||window.UniverseLabelCull?.labelsOn!==labelsOn||window.UniverseLabelCull?._offKey!==_offKey||!window.UniverseLabelCull?.simNoLabels)
  window.UniverseLabelCull={surface:currentSurf.id,labelsOn:labelsOn,simNoLabels:true,_offKey:_offKey,
   tags:tags.map(function(s){return{visible:false,culled:true,off:!!s.userData._tagOff}})};
 return;
 var L=window.UniverseLabels, vw=innerWidth, vh=innerHeight;
 surfCamera.updateMatrixWorld();
 var cam=surfCamera.position;
 var dbg=[];
 tags.forEach(function(s){
  if(s.userData._tagOff){if(s.visible)s.visible=false;dbg.push({off:true});return}
  if(!labelsOn){if(s.visible)s.visible=false;s.userData._culled=true;dbg.push({labelsOff:true});return}
  s.getWorldPosition(tmpV);
  var wx=tmpV.x,wy=tmpV.y,wz=tmpV.z, dist=cam.distanceTo(tmpV);
  tmpV.project(surfCamera);
  var half=L.spriteScreenHalfSize(s.scale.x,s.scale.y,dist,surfCamera.fov,surfCamera.aspect,vw,vh);
  var show=L.labelRectVisible(tmpV.x,tmpV.y,tmpV.z,half.halfW,half.halfH,vw,vh,4);
  if(show){try{show=!L.terrainOccluded(cam.x,cam.y,cam.z,wx,wy,wz,function(x,z){return surfHeight(currentSurf,x,z);},5)}catch(e){show=true}}
  dbg.push({x:Math.round(wx),y:Math.round(wy),z:Math.round(wz),ndc:[+tmpV.x.toFixed(2),+tmpV.y.toFixed(2),+tmpV.z.toFixed(2)],halfW:Math.round(half.halfW),halfH:Math.round(half.halfH),dist:Math.round(dist),show:show});
  if(show){if(!s.visible)s.visible=true;s.userData._culled=false}
  else{if(s.visible)s.visible=false;s.userData._culled=true}
 });
 /* debug snapshot for live verification: which tags the culler hid/kept.
    _cam/_tags stash the live objects so a probe can independently
    re-project with THREE and compare against the culler's numbers. */
 window.UniverseLabelCull={surface:currentSurf.id,labelsOn:labelsOn,
  cam:{x:+cam.x.toFixed(1),y:+cam.y.toFixed(1),z:+cam.z.toFixed(1),fov:surfCamera.fov},
  tags:tags.map(function(s,i){var d=dbg[i]||{};return{x:Math.round(s.position.x),y:Math.round(s.position.y),z:Math.round(s.position.z),visible:s.visible,culled:!!s.userData._culled,off:!!s.userData._tagOff,ndc:d.ndc,halfW:d.halfW,halfH:d.halfH,dist:d.dist,show:d.show}})};
 window.UniverseLabelCull._cam=surfCamera;
 window.UniverseLabelCull._tags=tags;
}

/* animate — everything derives from simMs.
   Frame timing uses the requestAnimationFrame timestamp + performance.now() directly,
   NOT THREE.Clock (deprecated in this Three.js build and a needless failure point).
   When paused, simMs AND all ambient motion freeze together, so Play/Pause is unmistakable. */
var lastT=performance.now(), visT=0, uiTick=0, renderedFrames=0;
var hiddenObservatoryFrames=0,observatoryLayersParked=false,lastParkedPositionsAt=-Infinity;
// The observer's astronomical clock follows visible wall time, not the
// tiny physics/controls step. No catch-up jump when returning from a hidden tab.
document.addEventListener('visibilitychange',function(){lastT=performance.now();displayGovernor?.reset(lastT);});
var qaMode=new URLSearchParams(location.search).has('launchqa'),qaFrozen=false;
// Keep at most two submitted launch frames in flight on constrained WebGL
// devices: one serialised CPU submit against GPU execution (frame time =
// CPU+GPU); two pipelines them while still bounding the command queue.
var frameRequest=0,pageSuspended=false;
var animatePrevCamPos=new THREE.Vector3();
var launchFrameGate=window.UniverseRuntime?.createGPUFrameGate();
window.addEventListener('pagehide',()=>{pageSuspended=true;cancelAnimationFrame(frameRequest);frameRequest=0;launchFrameGate?.reset();});
window.addEventListener('pageshow',()=>{if(pageSuspended){pageSuspended=false;lastT=performance.now();frameRequest=requestAnimationFrame(animate);}});
function animate(now){if(pageSuspended)return;frameRequest=requestAnimationFrame(animate);if(qaFrozen||document.hidden)return;
 // The entry picker owns the display until a choice is made. Rendering the
 // full observatory behind it only spends phone GPU/memory before entry.
 if(!window.UniverseEntry?.chosen&&document.getElementById('entryPicker')){lastT=now??performance.now();displayGovernor?.reset(lastT);return;}
 maybeStartGlobeDem();
 /* Live mission phase for upload scheduling (separation window guard
    in pumpTextureUploads). Null outside a flight. */
 window.UniverseLaunchPhase=(launchActive&&launchState&&launchState.snap)?launchState.snap.phase:null;
 window.UniverseTextureHold=!!(launchActive||surfaceActive||simOrbit||travelAnim||physicalTransfer||flight.active||window.UniverseTransit?.active());
 window.UniverseLaunchHold=!!launchActive;
 pumpTextureUploads();
 displayGovernor?.raf(now);
 const paced=!qaMode&&launchActive&&(SETTINGS.quality==='auto'||SETTINGS.quality==='performance')&&!renderer.isWebGPURenderer;
 if(!paced)launchFrameGate?.reset();
 else if(launchFrameGate&&!launchFrameGate.ready(renderer.getContext?.()))return;
 // The opaque startup screen owns the display while original assets
 // decode. Do not render an invisible expensive scene behind it.
 if(launchActive&&lcSurf()?.assetLoading){lastT=now??performance.now();displayGovernor?.reset(lastT);return;}
 try{
 var prevCamPos=animatePrevCamPos.copy(camera.position);
 if(now===undefined)now=performance.now();
 var dt=(now-lastT)/1000; lastT=now; clockRawDt=dt; try{window.UniverseFlightRecorder?.frame(dt*1000);}catch(e){}
 if(!(dt>0))dt=0; var rawDt=document.hidden?0:dt; if(dt>0.1)dt=0.1; frameDt=paused?0:dt;
 syncClockProfile();                 // clamp tab-switch / hiccup jumps
 if(flight&&flight.active&&flight.physical&&!flight.arrived){advancePhysical(dt);}
 if(!paused){if(assetParityEpoch===null&&!physicalTransfer&&!(flight&&flight.active&&flight.physical&&!flight.arrived)){
  var poweredLaunch=launchActive&&launchState&&(!launchState.done||(launchState.returnMission&&!launchState.returnMission.done));
  simMs+=(poweredLaunch?launchClockStep(dt):Math.min(rawDt,2)*speed*dirSign)*1000;
 } visT+=dt;
  sunGlow.scale.setScalar(15+Math.sin(visT*1.4)*0.7);}
 const surfaceOnly=!qaMode&&surfaceActive&&launchActive;
 /* Observatory parking, same pattern as updateLayerFades below: while
    the launch surface owns the display, the observatory scene is not
    rendered and the surface sky derives body directions from
    bodyPositionKm/surfSkyCompute (already throttled to 5 s of sim
    time), not from these scene positions. Recomputing every planet
    (VSOP87), moon, craft (SGP4, Date.parse) and asteroid position
    every launch frame was pure waste; 2 Hz keeps diagnostics and the
    exit transition fresh, and the first non-surface frame always
    updates immediately. QA mode is exempt (surfaceOnly is false). */
 if(!surfaceOnly||now-lastParkedPositionsAt>=500){lastParkedPositionsAt=now;updatePositions();}
 if(!surfaceOnly||!observatoryLayersParked)updateLayerFades(dt);
 observatoryLayersParked=surfaceOnly;
 if(surfaceOnly)hiddenObservatoryFrames++;
 else{var hd=halleyMesh.position.length();halleyTail.material.opacity=hd<40?0.55:0.08;}
 /* Phase 5: cinematic flight stepping (eased tween of position + target) */
 if(!surfaceActive&&camAnim){camAnim.t+=dt*1000;var kk=Math.min(1,camAnim.t/camAnim.dur),ee=easeInOut(kk);
  camera.position.lerpVectors(camAnim.fromP,camAnim.toP,ee); controls.target.lerpVectors(camAnim.fromT,camAnim.toT,ee);
  if(kk>=1){camAnim=null;controls.enabled=true;lastFollowPos=null}}
 /* Phase 5: true follow — shift the camera by the object's own frame displacement,
    so your orbit angle and distance are preserved while it travels (planets, moons, craft). */
 else if(!surfaceActive&&following){following.getWorldPosition(tmpV);
  if(lastFollowPos){tmpV2.copy(tmpV).sub(lastFollowPos);camera.position.add(tmpV2);controls.target.copy(tmpV)}
  else controls.target.lerp(tmpV,dampK(9.75,dt));
  if(lastFollowPos)lastFollowPos.copy(tmpV);else lastFollowPos=tmpV.clone()}
 /* FIX3 item 15 — CONTINUOUS APPROACH VIEW. In the sim the globes render
    at their TRUE LOCAL_K radius (Moon 0.052 units, Mars 0.102), so a chase
    camera held 6.5 units behind the ship can never show the body filling
    the screen: at arrival the Moon was a 0.9° dot, the camera sitting
    ~125 Moon-radii out. As the target's true angular size from the ship
    grows past ~4°, the camera dollies in to the ship and looks AT the
    target — the astronaut's view out the window — so the body grows
    exactly by its true angular size (4° → 60°+) and fills the screen at
    arrival. The camera never closes inside 1.6 target radii (the body
    still fills the frame there), and the near plane drops with it so the
    ground stays in front of the clip plane. The ship model is
    observatory-scale (23× the true Moon), so it is hidden once the camera
    is inside its hull: you are looking out of it, not at it. The chase
    view returns automatically as the angular size falls (leaving, abort,
    retarget). Rover targets keep the chase view (no globe geometry of their own).
    Flight physics, arrival logic and the Land flow are untouched; the
    minDistance / collision guards below read approachViewOn. */
 if(!surfaceActive&&!camAnim&&following===shipGroup&&flight.active&&flight.physical){
  var _T=FLIGHT_TARGETS[flight.targetKey],_obj=_T&&_T.obj();
  var _geo=_obj&&_obj.geometry, _hasGeo=_geo&&_geo.parameters&&typeof _geo.parameters.radius==='number';
  if(_obj&&_hasGeo){_obj.getWorldPosition(tmpV);
   var _rT=visRadius(_obj)*_obj.scale.x,_d=shipGroup.position.distanceTo(tmpV);
   if(_rT>0&&_d>_rT){
    var _ang=2*Math.atan(_rT/_d);
    approachViewW=Math.max(0,Math.min(1,(_ang-0.07)/(0.35-0.07))); /* 4° → 20° */
    if(approachViewW<=0){
     if(camera.position.distanceTo(shipGroup.position)>followDist*0.8)approachChaseDir.copy(camera.position).sub(shipGroup.position).normalize();
     /* leave the approach view only once the camera is clear of the body,
        or the restored 0.05 near plane would clip the ground it just left */
     if(approachViewOn&&camera.position.distanceTo(tmpV)>0.5){approachViewOn=false;if(camera.near!==0.05){camera.near=0.05;camera.updateProjectionMatrix();}if(!shipGroup.visible)shipGroup.visible=true;}
    }
    /* chase pose: the ship + the remembered offset at the live follow distance */
    tmpV2.copy(approachChaseDir).multiplyScalar(followDist).add(shipGroup.position);
    /* approach pose: on the ship→target line, no closer than 1.6 radii */
    approachDir.copy(tmpV).sub(shipGroup.position).normalize();
    var _c=Math.max(_d,_rT*1.6);
    approachTmp.copy(tmpV).addScaledVector(approachDir,-_c);
    approachTmp.lerp(tmpV2,1-approachViewW); /* desired camera: chase ↔ approach */
    if(approachViewW>0)approachViewOn=true;
    camera.position.lerp(approachTmp,dampK(5.44,dt));
    controls.target.copy(shipGroup.position).lerp(tmpV,approachViewW);
    if(approachViewW>0){var _near=Math.max(0.0005,Math.min(0.05,(_c-_rT)*0.25)); if(Math.abs(camera.near-_near)>_near*0.05){camera.near=_near;camera.updateProjectionMatrix();}}
    shipGroup.visible=camera.position.distanceTo(shipGroup.position)>0.9;
   }
  }
 } else if(approachViewOn){approachViewOn=false;approachViewW=0;if(camera.near!==0.05){camera.near=0.05;camera.updateProjectionMatrix();}if(!shipGroup.visible)shipGroup.visible=true;}
 if(dt>0){
  if(!qaMode&&displayGovernor){
   const view=launchActive?'launch':surfaceActive?currentSurf?.id:destinationView?.id||'observatory';
   const before=displayGovernor.get();
   const after=displayGovernor.frame(rawDt*1000,now,view);
   if(before!==after){syncDisplayScale();if(mode==='settings')renderSettings();}
  }
  perfState.frames++;perfState.acc+=rawDt;
  if(perfState.acc>=.5){
   perfState.fps=perfState.frames/perfState.acc;perfState.frames=0;perfState.acc=0;
   const label=Math.round(perfState.fps)+' FPS';
   if(SETTINGS.fpsMeter)fpsBadgeEl.textContent=label+' · DPR '+renderer.getPixelRatio().toFixed(2)+'×';
   if(mode==='settings'){const el=document.getElementById('setFps');if(el)el.textContent=label;}
  }
 }
 updateVoyage(paused?0:dt);
 if(travelStep){var _ts=travelStep;travelStep=null;_ts(now)}
 if(window.UniverseTransit&&UniverseTransit.frame(renderer,Math.min(rawDt,2))){hideAllLabels();hideInfoPanel()} else if(flight?.active&&flight.physical&&approachViewOn&&!surfaceActive){const id=flight.targetKey,center=bodyPositionKm(id),eye=flight.physical.p.map(v=>v/1000);if(center){const offset=eye.map((v,i)=>v-center[i]),range=Math.hypot(...offset);setDestinationView(id,range,offset,eye);hideAllLabels();hideInfoPanel();renderDestinationFrame();}} else if((simOrbit||travelAnim)&&destinationView&&!document.getElementById('travelOv').hidden){hideAllLabels();hideInfoPanel();renderDestinationFrame()} else if(surfaceActive){updateSurface(dt); if(launchActive)updateLaunch(dt); updateSiteTags(); hideAllLabels(); hideInfoPanel(); if(!qaMode){const L=launchActive?lcSurf():null;if(!L?.assetLoading){renderSurfaceFrame();if(L?.firstFramePending)finishLaunchFirstFrame(L);}}}   // fix3: a dive transit is already the sim — no labels ride along into the surface scene
 else if(launchActive){updateLaunch(dt);hideAllLabels();hideInfoPanel();renderer.render(scene,camera)}   // fix3: launch rides the main scene without surfaceActive — the label gate must still run here, or stale tags survive the pad
 else{
  /* Zooming in NEVER auto-lands (2026-12-10): the zoom floor hugs a followed
     body (1.06× its radius) so you can skim close, but descent starts only
     from the Land button or the Surface list, on a body with real terrain. */
  if(following)controls.minDistance=(following===shipGroup)?(approachViewOn?0.005:3):Math.max(0.35,visRadius(following)*1.06); /* fix3 item 15: in the approach view the camera sits ~0.06 units from the target's centre — the 3-unit floor would shove it out and the body would shrink back to a dot */
  else controls.minDistance=2.5;
  controls.dampingFactor=1-Math.pow(0.94,Math.max(dt,0)*60); controls.update(); if(!approachViewOn)enforceBodyCollisions(prevCamPos); /* fix3 item 15: the approach camera sits at SI-true distance just outside the true-scale globe; the collision spheres use observatory radii (Moon 0.85) and would push it out to 0.88 units */ updateLabels(); updateGlobeDem(); if(simulationSky)orientAppSky(simulationSky,camera.position); renderer.render(scene,camera)}
 if(paced)launchFrameGate?.submitted(renderer.getContext?.());
 renderedFrames++;if(!qaMode){sampleDeviceBenchmark(performance.now());if(launchActive&&(!launchState||launchState.t<90||Date.now()<(window.__contextRestoreUntil||0))&&window.__anticipateLevel!=='pressure'&&window.__anticipateLevel!=='critical'&&renderedFrames%2===0)(function(){var _w=lcSurf()?.effectWarmup;if(!_w)return;var _c=_w.report().compiled;_w.pump();if(_w.report().compiled!==_c)programSample('warmup');})(); /* anticipate-4 audit: warmup allowed t<90 but pump stopped at ignition; item 14: also during context-restore staging */
 if(launchActive&&renderedFrames%2===0)lcSurf()?.model?.pumpDisposeQueues?.(); /* item 2: budgeted dispose/evict, one pump per frame */}uiTick+=rawDt; if(uiTick>0.25){uiTick=0;syncClockUI();measureLabelClear();updateTelemetry();updateFlightUI()}
 }catch(err){var d=document.getElementById('err');d.style.display='block';d.textContent=String(err&&err.message||err);if(launchActive&&lcSurf()?.firstFramePending){lcSurf().firstFramePending=false;setLaunchAssetGate('error','First frame failed: '+d.textContent);}}}
/* ================= ATMOSPHERE GLOW SHELLS =================
   A fresnel rim of air around every world that has one — the thing you dive
   through on the way down. Thickness is exaggerated (real air is a film:
   Earth's Kármán line is 0.8% of its radius); presence and colour are real. */
function addAtmoShell(parentMesh,r,hex,alpha){
 var mat=new THREE.ShaderMaterial({uniforms:{c:{value:new THREE.Color(hex)},a:{value:alpha}},
  vertexShader:'varying vec3 vN;void main(){vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec3 vN;uniform vec3 c;uniform float a;void main(){float i=pow(0.62-dot(vN,vec3(0.0,0.0,1.0)),3.0);gl_FragColor=vec4(c,1.0)*i*a;}',
  transparent:true,blending:THREE.AdditiveBlending,side:THREE.BackSide,depthWrite:false});
 var sh=new THREE.Mesh(new THREE.SphereGeometry(r*1.28,36,36),mat); sh.raycast=function(){}; sh.userData.atmoShell=true; sh.userData.baseA=alpha; parentMesh.add(sh); return sh;   // fix3: tagged so the sim can shrink the shell to a true thin limb; the observatory hides it outright (applyTrueScaleSim)
}
function visRadius(o){if(!o)return 3;var g=o.geometry;if(g&&g.parameters&&typeof g.parameters.radius==='number')return g.parameters.radius;return 3}

/* ================= SURFACE MODE — stand on a world =================
   A first-person ground scene per world: REAL SURVEYED terrain from the
   world's measured DEM (UniverseTerrain.rawHeight), so the mesh you see,
   the heights you walk on and the props you approach are one and the same
   ground — no procedural height function anywhere in the ground path.
   Before the DEM loads, the mesh is built FLAT (no fake hills); apply()
   then re-sets every vertex to the surveyed heights, and entry is refused
   outright if the DEM never arrives. That world's real sky — black where
   planet / moon drawn as discs at close to their TRUE apparent sizes from
   that surface, with the real distances written in the HUD. That contrast —
   a small Sun disc and a number like 149.6 million km — is what makes the
   distance felt instead of telescoped. Gas giants have kind:'deck': you
   hold station in their cloud tops; there is no ground, and the HUD says so. */
function vhash(x,z){var s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)}
function vnoise(x,z){var xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi;var u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf);return vhash(xi,zi)*(1-u)*(1-v)+vhash(xi+1,zi)*u*(1-v)+vhash(xi,zi+1)*(1-u)*v+vhash(xi+1,zi+1)*u*v}
function mix3(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]}
function dirYP(yaw,pitch){return new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))}
function surfBaseHeight(cfg,x,z){if(cfg.realDem&&window.UniverseTerrain)return UniverseTerrain.rawHeight(cfg,x,z);/* No fake terrain (2026-12-10): without a real DEM there is no ground at
   all — the mesh stays flat and surface entry is refused (see
   enterAtmosphere). The old procedural height function is deleted. */
 return 0}
function surfHeight(cfg,x,z){
 /* FIX3 item 16 — a chosen landing spot stands on ITS OWN real terrain:
    the global-DEM patch landAtPlace() wrote into the ground mesh. The
    preset site's local DEM (cfg.realDem) is the wrong ground anywhere
    else, so the walking/camera height reads the same patch, with the same
    mapping and clamp the mesh was written with — the eye rides the ground
    it stands on, never the preset site's heights. */
 if(cfg.customTerrain){var _p=cfg.customTerrain.patch;return _p.sample(x,z);}
 var h=surfBaseHeight(cfg,x,z);var fs=cfg.flatSpots;
 if(fs){for(var i=0;i<fs.length;i++){var f=fs[i],dx=x-f.x,dz=z-f.z,d=Math.sqrt(dx*dx+dz*dz);
  if(d<f.r){var hc=surfBaseHeight(cfg,f.x,f.z);var t=Math.max(0,Math.min(1,(d-f.r*0.5)/(f.r*0.5)));var w=1-(t*t*(3-2*t));h=h*(1-w)+hc*w}}}
 if(cfg.id==='earth'&&cfg.siteGrade?.ready)h=UniverseSiteGrade.height(cfg.siteGrade.zones,x,z,h);
 return h}
function discTex(kind){
 return canvasTex(256,256,function(x,w,h){x.clearRect(0,0,w,h);var cx=128,cy=128;
  function disc(r,fill){x.beginPath();x.arc(cx,cy,r,0,7);x.fillStyle=fill;x.fill()}
  if(kind==='sun'){var g=x.createRadialGradient(cx,cy,10,cx,cy,126);g.addColorStop(0,'#fffbe6');g.addColorStop(0.32,'#fde68a');g.addColorStop(0.6,'rgba(251,191,36,0.5)');g.addColorStop(1,'rgba(251,191,36,0)');x.fillStyle=g;x.fillRect(0,0,w,h);disc(50,'#fff7d6')}
  /* FIX3 — the Sun split in two, so the disc is the disc and the glow is
     the glow. 'sunDisc' is a SHARP bright disc filling 240/256 of the quad
     (a hard edge with 3% antialiasing): the sprite quad is sized to the
     Sun's TRUE angular diameter (clamped to the approved ~4 px minimum),
     so the disc now renders at its true size instead of as a 100/256
     bright core lost inside an amber halo the same colour as the sky.
     'sunHalo' is ONLY forward-scattered light — a soft radial falloff
     with no edge and no disc in it — the dusty-air brightening around
     the Sun, never a bigger disc. Airless worlds get no halo at all. */
  else if(kind==='sunDisc'){var g2=x.createRadialGradient(cx,cy,0,cx,cy,120);g2.addColorStop(0,'#fffdf2');g2.addColorStop(0.82,'#fff3c4');g2.addColorStop(0.96,'#ffe9a8');g2.addColorStop(1,'rgba(255,233,168,0)');x.fillStyle=g2;x.beginPath();x.arc(cx,cy,120,0,7);x.fill()}
  else if(kind==='sunHalo'){var g3=x.createRadialGradient(cx,cy,0,cx,cy,128);g3.addColorStop(0,'rgba(255,238,196,0.55)');g3.addColorStop(0.25,'rgba(255,222,150,0.28)');g3.addColorStop(0.6,'rgba(255,200,110,0.08)');g3.addColorStop(1,'rgba(255,200,110,0)');x.fillStyle=g3;x.fillRect(0,0,w,h)}
  else if(kind==='moon'){disc(120,'#c9ccd1');craterField(x,w,h,240,16,0.5)}
  else if(kind==='earth'){disc(120,'#1d4ed8');blob(x,88,100,36,'#2f7a3d',0.95);blob(x,162,142,44,'#3d7a44',0.95);blob(x,118,182,27,'#8a7a3a',0.9);noiseOn(x,w,h,['#ffffff'],90,26,0.35)}
  else if(kind==='jupiter'){x.save();x.beginPath();x.arc(cx,cy,120,0,7);x.clip();var pal=['#c8a165','#e8d5b5','#a67c52','#e3cfa3','#b98a5a','#f0e3c8'];for(var i=0;i<12;i++){x.fillStyle=pal[i%pal.length];x.fillRect(0,i*22,256,24)}x.globalAlpha=0.85;x.fillStyle='#c1440e';x.beginPath();x.ellipse(160,150,30,12,0,0,7);x.fill();x.restore()}
  else if(kind==='saturn'){x.save();x.translate(cx,cy);x.rotate(-0.28);x.globalAlpha=0.9;x.strokeStyle='#d9c48c';x.lineWidth=10;x.beginPath();x.ellipse(0,0,123,34,0,0,7);x.stroke();x.restore();disc(53,'#e7d8a8');x.save();x.beginPath();x.arc(cx,cy,53,0,7);x.clip();noiseOn(x,w,h,['#d9c48c'],60,20,0.3);x.restore()}
  /* Saturn sky texture: the disc is 53/128 of the half-width (41.4% of the
     ring span) and the ring's outer edge sits at the canvas edge — the true
     58,232/140,000 km = 41.6%. The sprite is sized to the ring span (see
     surfSkyCompute), so disc and rings both render at true angular size.
     The old texture had the disc at 74/128 (58% of the quad) with the ring
     packed around it, so from Enceladus the disc rendered at ~51% and the
     rings at ~38% of their true span. */
/* Saturn disc texture: the banding noise is clipped to the disc — unclipped,
   the speckles scatter over the whole canvas and, at the huge angular sizes
   Saturn reaches from its moons (27 deg from Enceladus), they read as grey
   blobs floating in the sky around the planet. */
  else if(kind==='neptune'){disc(120,'#2563eb');x.save();x.beginPath();x.arc(cx,cy,120,0,7);x.clip();noiseOn(x,w,h,['#3b82f6','#1e40af','#e0f2fe'],80,30,0.4);x.restore()}
/* Neptune disc texture: same clip as Saturn — the banding noise is kept on
   the disc only, so no speckles float in the sky around it at the 8 deg size
   it reaches from Triton. */
  else if(kind==='mars'){disc(120,'#c1552b');blob(x,96,90,40,'#8a3a1c',0.8);blob(x,170,170,48,'#a34a26',0.8);blob(x,128,34,20,'#e8dcc8',0.9);noiseOn(x,w,h,['#7a2f16'],70,22,0.3)}
  else if(kind==='uranus'){disc(120,'#9fd8e8');noiseOn(x,w,h,['#c4ecf5','#7cc4da'],50,20,0.25)}
  else{disc(120,'#b8a89a');craterField(x,w,h,160,14,0.45)}})}
/* ===== FIX3 (item 12, UNIFIED 2026-12-09) — ONE REAL OBJECT, TWO VIEWS =====
   REDIRECT (user, 2026-12-08 20:26 EST): "you already have the real globe
   objects etc in the observable universe why not use them in the real
   flight". Stop fixing objects one by one. The surface sky NO LONGER
   paints sprites — the item-12 disc canvases are deleted — and keeps NO
   separate texture: it BORROWS the real globe meshes (the same objects,
   the same materials, the same texture maps) into the surface scene and
   returns them to the observatory scene on exit. One set of real objects,
   rendered in both views; the views differ only in camera, controls and
   UI, never in the objects.
   HOW IT WORKS: on entering a surface (activateSurface), the sky bodies
   for that world (parent planet, Sun, visible sibling moons) are borrowed
   by skyBorrowObj(): the mesh is re-parented into surfScene with its
   original parent/transform/material fog recorded. surfSkyCompute then
   places each borrowed mesh along its true alt/az at the distance that
   makes its real radius subtend its true angular size (Saturn by its
   140,000 km ring span, exactly as the fix2 sprite sizing did), with a
   scale that makes its relevant half-extent 1 unit — so disc and rings
   both render at true angular size, lit by the surface Sun light from the
   real Sun direction, with the real terminator, the real rings, the real
   clouds and the real DEM shell, all children of the same mesh. The
   mesh's spin (rotation.y) keeps updating from the sim clock via
   updatePositions, so the face shown is the face the globe shows toward
   the observer — same bands, same colours, same Great Red Spot.
   updatePositions is guarded so it never resets a borrowed mesh's
   position or scale. Fog is switched off on a borrowed mesh's materials
   while borrowed (the surface fog would otherwise swallow distant sky
   objects) and restored on return; the main scene is not rendered while
   a borrow is live, so the shared materials are never observed
   mid-change. On exit (exitSurface, and a safety net in the render loop
   before any main-scene render), skyReturnAll() puts every mesh back
   exactly where it came from. Nothing is copied, nothing is painted,
   nothing is simplified.
   skySubPoint/skyPoleApp survive as diagnostics: the report still states
   the sub-observer point (which face of the globe the surface sees). */
var skyBorrowed=[];
/* FIX3 item 12 — borrowed sky meshes sit at a fixed large distance
   (SKY_MESH_D) from the surface origin, NOT at 1/sin(ang/2): a mesh placed
   at its angular-size distance for a huge body (Saturn, 72–100 deg) ends up
   ~1.7 m from the origin — the same as the camera's eye height — so from
   the camera it sits 38 deg BELOW the horizon it is supposed to hang 15
   deg above, and the camera (aimed at the sky) never sees it. At 5000 m
   the 1.7 m eye height is a 0.02 deg parallax, Saturn's ring span still
   fits inside the 12000 m far plane (5000 + 5000·sin(50°) = 8830), and a
   100 m walk shifts a sky object by only ~1 deg (the sprite system's
   9400 m had the same order of parallax). The scale makes the mesh's
   relevant half-extent (disc radius, or ring outer for Saturn) subtend
   exactly its true angular size at that distance. */
var SKY_MESH_D=5000;
/* Three's lights are selected by the CAMERA's layer mask, not by the
   receiving object's layer. A single render with layers 0 and 1 enabled
   therefore did not isolate the local ground light from the planets.
   Render the sky background, celestial meshes, then the local world as
   three depth-preserving passes. No synthetic planet or full-phase map.
   Ground terrain naturally occludes any limb below the local horizon. */
var lastSurfaceRenderStats=null;
/* Pass-traversal pruning context (universe-surface-passes.js): the
   contributor roots for each layer pass. Read fresh every frame —
   borrowed globes and the continuous atmosphere come and go. */
function surfacePassCtx(){
 var group=currentSurf?surfCache[currentSurf.id]:null;
 return {scene:surfScene,group:group,sky:group?.userData.sky||null,
  atmosphereMesh:(launchActive?lcSurf()?.continuous?.atmosphere?.mesh:null)||null,
  borrowed:skyBorrowed.map(function(r){return r.obj}),lastStats:lastSurfaceRenderStats};
}
function renderSurfaceFrame(frozenComparison=false,allowExperimentalLOD=false){
 if(launchActive&&!qaMode&&!frozenComparison){const L=lcSurf();window.UniverseCinematic?.updateLiveShadows?.(renderer,L,performance.now(),SETTINGS.quality==='auto'||SETTINGS.quality==='performance'||SETTINGS.quality==='balanced',!!(launchState&&!launchState.done||launchState?.returnMission&&!launchState.returnMission.done||lcEl('lcClip')?.value));}
 var sky=currentSurf&&surfCache[currentSurf.id]?.userData.sky;
 const launchAtmosphere=launchActive&&lcSurf()?.continuous?.atmosphere;
 const info=renderer.info,measure=launchActive&&!qaMode&&!renderer.isWebGPURenderer&&info?.render;
 const passes=[],start=performance.now();
 /* Traversal pruning (universe-surface-passes.js): in the 3-pass
    path each pass hides the roots that cannot contribute to it, so
    projectObject visits contributors instead of the whole ~10k-node
    surface graph three times. Visibility is restored in draw()'s
    finally, synchronously, before anything else can observe it.
    passCtx stays null on the single-pass path, where the camera
    mask is not narrowed to one layer and nothing may be hidden. */
 let passCtx=null;
 // Read each render pass immediately: WebGLRenderer resets info on
 // every render by default. Preserve that renderer behavior.
 function draw(name){
  const stamp=performance.now();const L=launchActive?lcSurf():null;
  let pruned=null;try{pruned=passCtx?UniverseSurfacePasses.prune(name,passCtx):null;}catch(e){pruned=null;}
  const flags=frozenComparison?new URLSearchParams(location.search):launchParams;
  const liveVehicle=name==='surface'&&L?.lunxRoot&&!qaMode&&!lcEl('lcClip')?.value;
  /* Vehicle index LOD is default-on for constrained (mobile) devices:
   * owner pad benchmark 2026-12-14 measured 16 fps / 1.62M tris with
   * vehicleLOD null — the nine Merlin nozzle bells alone are
   * 9 x 33,920 = 305k triangles of identical geometry drawn at
   * ~10 px each, and draw batching (the alternative path) iterates
   * ~6k candidates per frame to save 63 draws. Meshoptimizer index
   * reduction is error-bounded (<=0.3 px to engage, full geometry
   * back on close inspection, source buffers shared/untouched).
   * Desktop keeps batching; ?vehiclelod=0 opts out, =1 forces the
   * experimental path anywhere. */
  const vehicleLOD=liveVehicle&&flags.get('vehiclelod')!=='0'&&
   (flags.get('vehiclelod')==='1'||(!allowExperimentalLOD&&!frozenComparison&&!!window.UniverseRuntime?.report().mobile));
  const batching=liveVehicle&&!vehicleLOD&&flags.get('vehiclebatch')!=='0';
  if(batching&&window.UniverseVehicleBatch){
   /* Heavy side cores join the same instanced batch as the centre
    * core (shared geometry/material), so three cores do not triple
    * draw calls. Batches are CACHED per vehicle, never disposed on
    * a switch: batch dispose() frees the hardware-proxy geometries,
    * whose attributes are the SHARED source attributes, and releases
    * the hardware program variants — so the old dispose-then-rebuild
    * switch re-uploaded every batched attribute buffer and
    * recompiled every hardware program in the first Heavy frame,
    * a transient GPU/CPU spike on top of clone creation that killed
    * the tab seconds after Heavy selection despite identical shared
    * residency. A cached batch costs only its instance/finish
    * buffers (eligible instances x 80 bytes); with the other
    * vehicle's batch alive, the new batch's proxy materials reuse
    * the already-compiled programs and the shared attributes stay
    * GPU-resident. Cache is keyed to the model root identity so an
    * asset reload can never resurrect a stale batch. */
   const heavyCores=L.heavyVehicle==='falcon-heavy'?Object.values(L.model?.heavy?.cores?.()||{}).map(c=>c.root).filter(Boolean):[];
   const batchKey=heavyCores.length===2?'heavy':'falcon9';
   if(L.vehicleBatchRoot&&L.vehicleBatchRoot!==L.lunxRoot){
    for(const cached of Object.values(L.vehicleBatches||{}))cached?.dispose();
    L.vehicleBatches={};L.vehicleBatch=null;L.vehicleBatchKey=null;
   }
   L.vehicleBatchRoot=L.lunxRoot;L.vehicleBatches=L.vehicleBatches||{};
   if(L.vehicleBatch&&L.vehicleBatchKey!==batchKey){
    L.vehicleBatches[L.vehicleBatchKey]=L.vehicleBatch;
    L.vehicleBatch=null;L.vehicleBatchKey=null;
   }
   if(!L.vehicleBatch&&L.vehicleBatches[batchKey]){
    L.vehicleBatch=L.vehicleBatches[batchKey];L.vehicleBatchKey=batchKey;
   }
   if(!L.vehicleBatch)try{L.vehicleBatch=UniverseVehicleBatch.create(THREE,surfScene,L.lunxRoot,heavyCores);L.vehicleBatchKey=batchKey;L.vehicleBatches[batchKey]=L.vehicleBatch;}catch(e){console.warn('Vehicle draw batching unavailable',e.message);}
  }
  if(vehicleLOD&&!L.vehicleLOD&&!L.vehicleLODFailed&&window.UniverseSceneryLOD?.createVehicle)try{L.vehicleLOD=UniverseSceneryLOD.createVehicle(THREE,L.lunxRoot,!!window.UniverseRuntime?.report().mobile,()=>Object.values(L.model?.heavy?.cores?.()||{}).map(c=>c.root).filter(Boolean));}catch(e){console.warn('Experimental vehicle LOD unavailable',e.message);}
  try{
   if(vehicleLOD&&L.vehicleLOD)try{L.vehicleLOD.prepare(surfCamera,renderer.domElement.height,SETTINGS.quality);}catch(e){L.vehicleLOD.restore();L.vehicleLOD.dispose();L.vehicleLOD=null;L.vehicleLODFailed=true;console.warn('Vehicle LOD fell back to original geometry',e.message);}
   if(batching)L.vehicleBatch?.prepare(surfCamera,!!renderer.shadowMap?.enabled);
   // Interior exposure is applied only to the surface/vehicle pass.
   // The sky and celestial passes retain their original radiance.
   const cabinPass=name==='surface'&&launchActive&&window.UniverseLaunchCam?.CABIN_VIEWS.includes(UniverseLaunchCam.mode());
   const exposure=renderer.toneMappingExposure,oldClipping=renderer.localClippingEnabled;
   const localWaterCutout=name==='surface'&&!renderer.isWebGPURenderer&&launchState?.waterVisual?.cutoutActive;
   try{if(localWaterCutout)renderer.localClippingEnabled=true;if(cabinPass)renderer.toneMappingExposure=exposure*.78;renderer.render(surfScene,surfCamera);}
   finally{if(localWaterCutout)renderer.localClippingEnabled=oldClipping;renderer.toneMappingExposure=exposure;}
  }finally{/* Vehicle-LOD swaps persist between throttled evaluations
    (universe-scenery-lod.js); restore only when this draw did not
    run the LOD path (QA/clip/other passes see original geometry). */
   if(!vehicleLOD)L?.vehicleLOD?.restore();L?.vehicleBatch?.restore();pruned?.restore();}
  if(measure){const r=info.render;passes.push({name,calls:r.calls,triangles:r.triangles,lines:r.lines,points:r.points,prunedRoots:pruned?pruned.hidden:0,submitMs:performance.now()-stamp});}
 }
 function report(){if(measure)lastSurfaceRenderStats={passes,calls:passes.reduce((v,p)=>v+p.calls,0),triangles:passes.reduce((v,p)=>v+p.triangles,0),submitMs:performance.now()-start,geometries:info.memory?.geometries??null,textures:info.memory?.textures??null};}
 if((!sky||!skyBorrowed.length)&&!launchAtmosphere){draw('surface');report();return;}
 var mask=surfCamera.layers.mask,bg=surfScene.background,auto=renderer.autoClear;
 if(window.UniverseSurfacePasses)passCtx=surfacePassCtx();
 /* One matrix update for all three passes: renderer.render would
    otherwise re-run scene.updateMatrixWorld() per pass (10,347
    nodes, 7,482 matrixAutoUpdate composes at the pad, x3).
    Nothing moves transforms between passes — vehicle batch/LOD
    prepare+restore and flame onBeforeRender only toggle
    visibility, and batch prepare re-propagates vehicle matrices
    itself before gathering instances — so the matrices each pass
    sees are identical. Restored in finally; the camera's own
    matrix update inside render() is untouched. */
 var autoM=surfScene.matrixWorldAutoUpdate;
 try{
  surfScene.updateMatrixWorld();surfScene.matrixWorldAutoUpdate=false;
  renderer.autoClear=true;surfCamera.layers.set(2);draw('atmosphere');
  // The atmosphere pass is a background, not a full-screen overlay on the rocket.
  renderer.clearDepth?.();
  renderer.autoClear=false;surfScene.background=null;
  if(skyBorrowed.some(r=>r.obj.visible)){surfCamera.layers.set(1);draw('celestial');}
  /* Celestial occlusion (owner screenshot 2026-12-14): borrowed Sun/Moon
     meshes sit SKY_MESH_D (5 km) from the camera, so during ascent the
     terrain behind them is FARTHER than 5 km and lost the depth test —
     the Sun disc and Moon painted over the ground. They are at
     astronomical distance: clear depth so the surface pass (terrain,
     vehicle) occludes them wherever it covers the frame, while sky
     pixels keep the discs. Same for the star shell/halo above. */
  renderer.clearDepth?.();
  surfCamera.layers.set(0);draw('surface');
 }finally{surfScene.matrixWorldAutoUpdate=autoM;surfCamera.layers.mask=mask;surfScene.background=bg;renderer.autoClear=auto;report();}
}
function skyTopocentric(aa,dist,observerRadius){
 // Local vertical displacement from the centre of the observing body
 // to its surface. No arbitrary lift to satisfy a reference screenshot.
 var horizontal=dist*Math.cos(aa.alt),vertical=dist*Math.sin(aa.alt)-observerRadius;
 var alt=Math.atan2(vertical,horizontal);
 return {...aa,alt:alt,altDeg:alt*180/Math.PI,dist:Math.hypot(horizontal,vertical)};
}
function skyIlluminatedFraction(observer,target,ms){
 var v=surfBodyVec(target,observer,ms),s=surfBodyVec(target,'sun',ms);
 if(!v||!s)return null;
 var d=Math.hypot(...v)*Math.hypot(...s);return d>0?(1+Math.max(-1,Math.min(1,s3dot(v,s)/d)))/2:null;
}
function skyBorrowedHas(obj){if(!skyBorrowed||!obj)return false;for(var i=0;i<skyBorrowed.length;i++)if(skyBorrowed[i].obj===obj)return true;return false;}
function skyBorrowObj(obj){
 if(!obj||skyBorrowedHas(obj))return null;
 var rec={obj:obj,parent:obj.parent,pos:obj.position.clone(),scale:obj.scale.clone(),rot:obj.rotation.clone(),mats:[],layers:[]};
 /* Fog off (the surface fog would swallow distant sky objects) and onto
    layer 1: the surface hemisphere + ambient lights stay on layer 0, so a
    borrowed globe is lit ONLY by the directional Sun light — the same
    lighting model as the globe in the observatory — instead of being
    washed pale by the ground's hemisphere wash. The surface Sun light and
    the surface camera both get layer 1 enabled in activateSurface. */
 obj.traverse(function(o){if(o.material){var ms=Array.isArray(o.material)?o.material:[o.material];for(var i=0;i<ms.length;i++){var m=ms[i];if(m&&m.fog){rec.mats.push({m:m,fog:m.fog});m.fog=false;}}}rec.layers.push({o:o,mask:o.layers.mask});o.layers.set(1);});
 surfScene.add(obj);
 skyBorrowed.push(rec);
 return rec;
}
function skyReturnObj(obj){
 if(!obj)return;
 for(var i=0;i<skyBorrowed.length;i++){if(skyBorrowed[i].obj!==obj)continue;
  var rec=skyBorrowed[i];skyBorrowed.splice(i,1);
  for(var j=0;j<rec.mats.length;j++)rec.mats[j].m.fog=rec.mats[j].fog;
  for(var k=0;k<rec.layers.length;k++)rec.layers[k].o.layers.mask=rec.layers[k].mask;
  obj.position.copy(rec.pos);obj.scale.copy(rec.scale);obj.rotation.copy(rec.rot);
  if(rec.parent)rec.parent.add(obj);
  return;}
}
function skyReturnAll(){if(!skyBorrowed||!skyBorrowed.length)return;while(skyBorrowed.length)skyReturnObj(skyBorrowed[0].obj);}
/* The real globe object for a sky target id: the Sun mesh, a planet mesh,
   or a moon mesh — the same object the observatory renders. */
function skyRealObj(target){
 if(!target)return null;
 if(target==='sun')return (typeof sun!=='undefined')?sun:null;
 var pr=(typeof planetRecs!=='undefined')?planetRecs[target]:null;if(pr)return pr.mesh;
 if(typeof moonRecs!=='undefined')for(var i=0;i<moonRecs.length;i++)if(moonRecs[i].mn.n.toLowerCase()===target)return moonRecs[i].mesh;
 return null;
}
/* Geometry radius (the SphereGeometry radius) of a borrowed mesh. */
function skyMeshGeoR(obj,target){
 if(target==='sun')return 6;
 var pr=(typeof planetRecs!=='undefined')?planetRecs[target]:null;if(pr)return pr.el.vr;
 if(typeof moonRecs!=='undefined')for(var i=0;i<moonRecs.length;i++)if(moonRecs[i].mn.n.toLowerCase()===target)return moonRecs[i].r;
 return 1;
}
/* Sub-observer point (texture lon/lat of the hemisphere facing the
   observer) from the app's OWN globe-spin model: planets/dwarfs spin at
   mesh.rotation.y = 2*PI*d*24/rotH with rotation.z = tilt (updatePositions);
   moon meshes spin at rotation.y = d*0.5 with no tilt. The direction is
   the parent->observer vector in the app frame, run through the inverse of
   that rotation. extraSpin applies an additional Ry(-extra) after the mesh
   inverse — the Earth cloud sphere's own spin. */
function skySubPoint(observerId,target,ms,extraSpin){
 var d=(ms-J2000)/86400000,theta,tilt,rec=planetRecs[target];
 if(rec){theta=(d*24/rec.el.rotH)*Math.PI*2;tilt=(rec.el.tilt||0)*D2R;}
 else{theta=d*(target==='moon'?Math.PI*2/27.3217:.5);tilt=0;}
 var v=surfBodyVec(observerId,target,ms);
 if(!v)return null;
 var l=Math.hypot(v[0],v[1],v[2]);if(!(l>0))return null;
 var vx=-v[0]/l,vy=-v[1]/l,vz=-v[2]/l;
 var ct=Math.cos(theta),st=Math.sin(theta);
 var x1=vx*ct-vz*st,y1=vy,z1=vx*st+vz*ct;
 var ci=Math.cos(tilt),si=Math.sin(tilt);
 var x2=x1*ci+y1*si,y2=-x1*si+y1*ci,z2=z1;
 if(extraSpin){var ce=Math.cos(extraSpin),se=Math.sin(extraSpin);
  var x3=x2*ce-z2*se,z3=x2*se+z2*ce;x2=x3;z2=z3;}
 var lat=Math.asin(Math.max(-1,Math.min(1,y2)))*180/Math.PI;
 var lon=(((Math.atan2(z2,-x2)/(2*Math.PI)-0.5)*360+540)%360)-180;
 return {lon:lon,lat:lat};
}
/* The parent's north-pole direction in the app frame (same spin model). */
function skyPoleApp(target,ms){
 var d=(ms-J2000)/86400000,theta,tilt,rec=planetRecs[target];
 if(rec){theta=(d*24/rec.el.rotH)*Math.PI*2;tilt=(rec.el.tilt||0)*D2R;}
 else{theta=d*(target==='moon'?Math.PI*2/27.3217:.5);tilt=0;}
 var sx=-Math.sin(tilt),cy=Math.cos(tilt),ct=Math.cos(theta),st=Math.sin(theta);
 return [sx*ct,cy,-sx*st];
}
var EARTH_PAD={x:16,z:-34}, EARTH_LZ={x:78,z:128};   // LC-39A and its landing zone, on the walkable Earth land (surface-scene metres)
var SURF={
 earth:{name:'Earth',sky:0x87b5e5,fog:0xa9cbee,fogFar:330,hemiSky:0xd4e1ef,hemiGnd:0x706c56,hemiI:0.67,sunCol:0xfff1df,sunI:2.35,ambI:0.07,sunYaw:0.55,sunPitch:0.40,sunSize:7,startYaw:1.5,seed:3,ground:{low:[0.20,0.24,0.14],mid:[0.30,0.32,0.19],high:[0.46,0.40,0.29],amp:7,freq:0.016},scatter:'trees',clouds:true,flatSpots:[{x:EARTH_PAD.x,z:EARTH_PAD.z,r:24},{x:EARTH_LZ.x,z:EARTH_LZ.z,r:17}],
  sub:'You are standing on the surface — the view no telescope gives you: ground under your feet, weather overhead, and everything else suddenly very far away.',
  facts:[['Gravity','9.8 m/s² — what your body is built for'],['Temperature','15 °C mean'],['Atmosphere','78% N₂ · 21% O₂ · 1.013 bar'],['Sky','Blue — air scatters blue sunlight']],
  dists:['The Sun: 149.6 million km away. Its disc spans just 0.53° — hold your thumb at arm’s length (≈2°) and the Sun is a quarter of that. It looks small because it is far.','The Moon: 384,400 km away on average, spanning 0.52° — almost exactly the Sun’s apparent size, the coincidence that makes total eclipses possible.','The horizon at eye height is only ~4.7 km away. Everything past it is sky — and distance.'],
  layers:['Exosphere — 600–10,000 km: the air fades into space','Thermosphere — 85–600 km: the ISS orbits inside this layer','Mesosphere — 50–85 km: meteors burn up here','Stratosphere — 12–50 km: the ozone layer lives here','Troposphere — 0–12 km: all weather, all clouds, all life','Touchdown — standing on Earth'],
  skyBodies:[{tex:'moon',size:7,yaw:2.35,pitch:0.46,label:'🌙 The Moon'}]},
 moon:{name:'Moon',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0x8a93a5,hemiGnd:0x1a1c20,hemiI:0.5,sunCol:0xffffff,sunI:3.0,sunYaw:0.4,sunPitch:0.5,sunSize:18,startYaw:1.6,seed:8,ground:{low:[0.30,0.31,0.33],mid:[0.45,0.46,0.48],high:[0.62,0.63,0.65],amp:3.4,freq:0.02},scatter:'rocks',rockCol:0x9aa0a8,stars:true,
  sub:'No atmosphere at all: the sky stays black at local noon, shadows are pitch dark, and Earth hangs in the black nearly four times wider than the Moon looks from home.',
  facts:[['Gravity','1.62 m/s² — you would weigh 1/6 of Earth-you'],['Temperature','+127 °C in sun · −173 °C in shadow'],['Atmosphere','None — a near-perfect vacuum'],['Sky','Black, day and night']],
  dists:['Earth: 384,400 km away — close enough to see continents and weather turning, far enough that light and radio take 1.28 seconds each way. Apollo crews felt that delay in every conversation.','The Sun: 149.6 million km — the same 0.53° disc you know from Earth, but glaring out of a black sky.'],
  layers:['No atmosphere to cross — descending straight to the surface','1,000 km up: still vacuum — there is no exosphere worth the name','~100 km: the height of the Apollo command modules in lunar orbit','Touchdown — standing on the Moon'],
  skyBodies:[{tex:'earth',size:25,yaw:2.4,pitch:0.62,label:'🌍 Earth — home'}]},
 mars:{name:'Mars',sky:0xc98a5e,fog:0xcf9464,fogFar:300,hemiSky:0xe8b98a,hemiGnd:0x5a2c14,hemiI:0.8,sunCol:0xffe8c8,sunI:2.2,sunYaw:0.7,sunPitch:0.45,sunSize:12,startYaw:1.7,seed:5,ground:{low:[0.45,0.18,0.07],mid:[0.62,0.28,0.11],high:[0.78,0.45,0.24],amp:5.5,freq:0.018},scatter:'rocks',rockCol:0x9a4a26,
  sub:'A butterscotch sky — fine dust hangs in air too thin to breathe. The Sun is smaller and paler here: Mars receives only 43% of Earth’s sunlight.',
  facts:[['Gravity','3.7 m/s²'],['Temperature','−63 °C mean · to −140 °C at the poles'],['Atmosphere','95% CO₂ · 0.006 bar — 0.6% of Earth’s pressure'],['Sky','Butterscotch, from suspended dust']],
  dists:['The Sun: 227.9 million km (1.52 AU) — its disc spans 0.35°, two-thirds of its size from Earth.','Earth from here: between 54M and 401M km away as the planets move — a bright blue-green evening or morning star, never more than a point of light.','Phobos crosses this sky in about 4 hours — it orbits Mars closer than TV satellites orbit Earth.'],
  layers:['Exosphere — above ~200 km: the air gives out slowly','Upper atmosphere — CO₂ too thin to slow a parachute enough on its own','Dust haze — the layer that paints the sky butterscotch','Touchdown — standing on Mars'],
  skyBodies:[{tex:'moon',size:3,yaw:1.2,pitch:0.7,label:'Phobos'}]},
 venus:{name:'Venus',sky:0xd9a03c,fog:0xcf942f,fogFar:105,hemiSky:0xe8b95a,hemiGnd:0x3a2410,hemiI:1.0,sunCol:0xffe9b0,sunI:1.6,sunOp:0.35,sunYaw:0.6,sunPitch:0.6,sunSize:64,startYaw:1.2,seed:11,ground:{low:[0.16,0.11,0.07],mid:[0.28,0.19,0.11],high:[0.42,0.30,0.17],amp:4,freq:0.02},scatter:'rocks',rockCol:0x4a3423,
  sub:'The most hostile surface in the solar system: crushing, furnace-hot twilight under unbroken acid cloud. No Soviet Venera lander survived more than about two hours here.',
  facts:[['Gravity','8.9 m/s²'],['Temperature','465 °C — hot enough to melt lead, everywhere, always'],['Atmosphere','96.5% CO₂ · 92 bar — like standing 900 m under Earth’s ocean'],['Sky','Orange gloom — the Sun never breaks through']],
  dists:['The Sun: 108.2 million km away — nearer than from Earth, yet invisible: tens of kilometres of cloud and haze swallow it whole.','The pressure at your feet: 92 atmospheres. The Venera landers were built like bathyspheres to survive it.'],
  layers:['Upper haze — above 70 km','Cloud decks — 50–70 km: concentrated sulphuric acid','Below the clouds — pressure climbing past 90 bar, temperature past 400 °C','Touchdown — standing on Venus'],
  skyBodies:[]},
 titan:{name:'Titan',sky:0xcc8a3a,fog:0xc07f33,fogFar:150,hemiSky:0xd9a860,hemiGnd:0x4a3418,hemiI:0.85,sunCol:0xffd9a0,sunI:1.5,sunYaw:1.8,sunPitch:0.3,sunSize:8,startX:-28,startZ:15,startYaw:2.05,seed:14,ground:{low:[0.36,0.26,0.15],mid:[0.48,0.36,0.20],high:[0.62,0.52,0.36],amp:5,freq:0.017},scatter:'ice',
  sub:'Orange smog, water-ice bedrock hard as stone, and rain, rivers and lakes of liquid methane. From this landing site Saturn never rises — Huygens came down on Titan’s far side from Saturn — so the sky holds only haze, the Sun and the stars.',
  facts:[['Gravity','1.35 m/s² — with wings strapped on, you could fly here'],['Temperature','−179 °C'],['Atmosphere','95% N₂ · 1.5 bar — thicker than Earth’s'],['Sky','Orange photochemical haze']],
  dists:['Saturn: 1,221,870 km away, ~5.5° wide — eleven times wider than our Moon looks from Earth — but it never rises from Huygens’ site: this is Titan’s anti-Saturn hemisphere, so Saturn stays below your horizon. Fly toward it and you will meet it in space.','The Sun: 1.43 billion km (9.58 AU). Its disc is a mere 0.055° — sunlight here is 1% of Earth’s, a permanent deep twilight by human standards.'],
  layers:['Haze layers — out to ~600 km: thicker than Earth’s whole atmosphere','Stratosphere — orange smog made by sunlight breaking methane','Near the surface — 1.5 bar of nitrogen, denser than Earth air','Touchdown — standing on Titan'],
  skyBodies:[{tex:'saturn',size:70,yaw:0.9,pitch:0.42,label:'🪐 Saturn'}]},
 europa:{name:'Europa',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0xa8c4de,hemiGnd:0x20242c,hemiI:0.55,sunCol:0xfff6e0,sunI:2.4,sunYaw:2.2,sunPitch:0.35,sunSize:9,startYaw:0.8,seed:19,ground:{low:[0.52,0.58,0.68],mid:[0.80,0.85,0.92],high:[1,1,1],amp:1.7,freq:0.03,crack:[0.55,0.36,0.22]},scatter:'ice',stars:true,
  sub:'A ball of cracked ice over a global saltwater ocean, standing in Pwyll crater — a young impact scar with bright rays. Jupiter rests on the horizon, twelve degrees of banded giant, half-risen: Europa is tidally locked, so Jupiter never sets and never climbs from here.',
  facts:[['Gravity','1.31 m/s²'],['Temperature','−160 °C mean'],['Atmosphere','Trace O₂ exosphere — effectively vacuum'],['Beneath you','A global ocean under ~15–25 km of ice']],
  facts:[['Gravity','1.31 m/s²'],['Temperature','−160 °C mean'],['Atmosphere','Trace O₂ exosphere — effectively vacuum'],['Beneath you','A global ocean under ~15–25 km of ice']],
  dists:['Jupiter: 671,034 km away, spanning ~12° — twenty-four full Moons side by side. From Pwyll it never rises above the horizon — a twelve-degree giant resting on the ice, and it never moves.','The Sun: 778.6 million km (5.2 AU), disc 0.1° — sunlight is 4% of Earth’s.'],
  layers:['Exosphere — a whisper of oxygen, sputtered from the ice','Radiation belts — Jupiter’s magnetosphere sandblasts this surface','Touchdown — standing on Europa'],
  skyBodies:[{tex:'jupiter',size:150,yaw:0.8,pitch:0.5,label:'Jupiter'}]},
 enceladus:{name:'Enceladus',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0xbcd2e8,hemiGnd:0x232830,hemiI:0.55,sunCol:0xfff6e0,sunI:2.4,sunYaw:2.6,sunPitch:0.3,sunSize:8,startYaw:1.4,seed:23,ground:{low:[0.88,0.92,0.97],mid:[0.94,0.97,1.0],high:[1,1,1],amp:1.3,freq:0.028},scatter:'ice',stars:true,plumes:true,
  sub:'The whitest world known — fresh ice falling from its own geysers keeps it mirror-bright. Saturn occupies a huge swath of sky, and vents near the south pole spray an ocean into space.',
  facts:[['Gravity','0.113 m/s² — a good jump would take minutes to land'],['Temperature','−201 °C mean'],['Atmosphere','None (local plume gas only)'],['Famous for','Ocean geysers feeding Saturn’s E ring']],
  dists:['Saturn: 237,948 km away, spanning ~28° — a wall of banded gold filling the sky.','The Sun: 1.43 billion km (9.58 AU) — sunlight at 1% strength.'],
  layers:['No atmosphere — straight down to the ice','The plume zone — geyser jets rise hundreds of kilometres','Touchdown — standing on Enceladus'],
  skyBodies:[{tex:'saturn',size:330,yaw:1.4,pitch:0.55,label:'🪐 Saturn'}]},
 triton:{name:'Triton',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0xd8b8c4,hemiGnd:0x2a2026,hemiI:0.5,sunCol:0xffffff,sunI:2.2,sunYaw:2.9,sunPitch:0.8,sunSize:7,startYaw:0.7,seed:29,ground:{low:[0.38,0.26,0.24],mid:[0.66,0.50,0.46],high:[0.93,0.83,0.79],amp:2.6,freq:0.022},scatter:'ice',stars:true,
  sub:'Pink nitrogen frost on the coldest measured surface in the solar system. Neptune glows blue high in the sky; the Sun is a brilliant star that gives almost no warmth. Underfoot: the cantaloupe terrain, dimpled nitrogen ice mapped by Voyager 2.',
  facts:[['Gravity','0.78 m/s²'],['Temperature','−235 °C — coldest surface ever measured'],['Atmosphere','Thin N₂ · ~0.0014 bar'],['Oddity','A captured Kuiper Belt world orbiting backwards']],
  dists:['Neptune: 354,760 km away, spanning ~8° of sky.','The Sun: 4.50 billion km (30.1 AU) — sunlight here is ~900× weaker than on Earth; noon feels like deep twilight.'],
  layers:['Thin nitrogen exosphere — barely an atmosphere at all','Nitrogen geyser zone — dark plumes stain the pink ice','Touchdown — standing on Triton'],
  skyBodies:[{tex:'neptune',size:100,yaw:0.7,pitch:0.48,label:'Neptune'}]},
 pluto:{name:'Pluto',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0xcbb59a,hemiGnd:0x241c14,hemiI:0.5,sunCol:0xffffff,sunI:2.2,sunYaw:3.4,sunPitch:0.75,sunSize:6,startYaw:2.0,seed:31,ground:{low:[0.42,0.32,0.20],mid:[0.60,0.46,0.30],high:[0.80,0.70,0.54],amp:3.2,freq:0.02},scatter:'rocks',rockCol:0xa8845c,stars:true,
  sub:'A dim, rust-and-cream world of nitrogen glaciers. The Sun is a dazzling star that lights the ground about as well as a full Moon lights Earth. Charon — half Pluto’s size — is locked face to face with Pluto, but from Sputnik Planitia it never rises: this glacier sits on Pluto’s far side from Charon, so Charon stays below your horizon.',
  facts:[['Gravity','0.62 m/s²'],['Temperature','−229 °C mean'],['Atmosphere','Thin N₂, CH₄, CO — freezes out as Pluto cools'],['Famous for','Sputnik Planitia, the heart-shaped glacier']],
  dists:['Charon: just 19,591 km away, 3.5° wide — seven times wider than our Moon from Earth — but it never rises from Sputnik Planitia: this site is on Pluto’s anti-Charon hemisphere, so Charon stays below the horizon here. It hangs fixed in the sky only on Pluto’s Charon-facing side. Fly toward it and you will meet it in space.','The Sun: 5.9 billion km (39.5 AU) — a point of light ~1,600× dimmer than from Earth.'],
  layers:['Seasonal nitrogen atmosphere — thin and freezing out','Above the heart glacier — Sputnik Planitia','Touchdown — standing on Pluto'],
  skyBodies:[{tex:'charon',size:45,yaw:2.0,pitch:0.55,label:'Charon'}]},
 jupiter:{name:'Jupiter',kind:'deck',sky:0xc8a165,fog:0xbb9257,fogFar:130,hemiSky:0xe8d5b5,hemiGnd:0x6a4a26,hemiI:1.0,sunCol:0xfff0d0,sunI:2.0,sunYaw:0.8,sunPitch:0.5,sunSize:9,startYaw:1.9,seed:37,ground:{low:[0.58,0.42,0.24],mid:[0.78,0.62,0.38],high:[0.94,0.86,0.68],amp:2.6,freq:0.008},scatter:null,
  sub:'There is no ground — anywhere, ever. You are holding station among the cloud tops at the 1-bar level; below you the hydrogen sky thickens for tens of thousands of kilometres until it becomes liquid metal.',
  facts:[['Gravity','24.8 m/s² at the cloud tops'],['Temperature','−110 °C at the cloud tops'],['Atmosphere','90% H₂ · 10% He — bottomless'],['Weather','The Great Red Spot: a storm wider than Earth, centuries old']],
  dists:['The Sun: 778.6 million km (5.2 AU), disc 0.1° — sunlight at 4% of Earth’s, yet the clouds shine cream and rust.','Below you: no surface at any depth. Pressure and temperature rise until hydrogen flows like liquid metal around a small rocky core.'],
  layers:['Upper atmosphere — hydrogen thinning toward space','Ammonia cirrus deck — the highest cloud layer','The 1-bar level — Earth-sea-level pressure, but nothing to stand on','Station-keeping in the clouds of Jupiter'],
  skyBodies:[]},
 saturn:{name:'Saturn',kind:'deck',sky:0xe7d8a8,fog:0xdcc794,fogFar:140,hemiSky:0xf5eeda,hemiGnd:0x8a744a,hemiI:1.0,sunCol:0xfff3d6,sunI:1.9,sunYaw:0.9,sunPitch:0.55,sunSize:7,startYaw:2.0,seed:41,ground:{low:[0.72,0.62,0.38],mid:[0.85,0.76,0.52],high:[0.96,0.90,0.72],amp:2.4,freq:0.008},scatter:null,
  sub:'Pale gold cloud tops under a thin bright line — the rings, seen edge-on from within the system, crossing the whole sky. Like Jupiter, Saturn has no surface: the clouds go down forever.',
  facts:[['Gravity','10.4 m/s² at the cloud tops'],['Temperature','−140 °C at the cloud tops'],['Atmosphere','96% H₂ · 3% He — bottomless'],['The rings','280,000 km wide, ~10 m thick — edge-on above you']],
  dists:['The Sun: 1.43 billion km (9.58 AU), disc 0.055° — sunlight at 1% of Earth’s.','The rings from here: you drift beneath their plane; they cross the sky as a hairline of light, and their shadows band the clouds.'],
  layers:['Upper atmosphere — hydrogen and helium','Ammonia cloud deck','The 1-bar level — drifting with the gold cloud tops','Station-keeping in the clouds of Saturn'],
  skyBodies:[]},
 uranus:{name:'Uranus',kind:'deck',sky:0x9fd8e8,fog:0x8fd0e0,fogFar:120,hemiSky:0xc4ecf5,hemiGnd:0x3a6a7a,hemiI:1.0,sunCol:0xffffff,sunI:1.8,sunYaw:1.0,sunPitch:0.5,sunSize:6,startYaw:2.1,seed:43,ground:{low:[0.45,0.75,0.85],mid:[0.60,0.85,0.92],high:[0.78,0.94,0.98],amp:2.0,freq:0.008},scatter:null,
  sub:'A nearly featureless pale-cyan haze — the coldest atmosphere of any planet, on a world tipped on its side, rolling around the Sun pole-first for 21 years at a time.',
  facts:[['Gravity','8.9 m/s² at the cloud tops'],['Temperature','−195 °C · coldest recorded −224 °C'],['Atmosphere','83% H₂ · 15% He · 2% CH₄ — the methane makes the cyan'],['Tilt','97.77° — it orbits on its side']],
  dists:['The Sun: 2.87 billion km (19.2 AU) — sunlight at 0.27% of Earth’s, a permanent icy twilight.'],
  layers:['Upper atmosphere — hydrogen and helium','Methane haze — the cyan veil','The 1-bar level — drifting in the coldest air of any planet','Station-keeping in the clouds of Uranus'],
  skyBodies:[]},
 neptune:{name:'Neptune',kind:'deck',sky:0x2f5fd0,fog:0x2a55b8,fogFar:130,hemiSky:0x7aa8f0,hemiGnd:0x16264a,hemiI:0.9,sunCol:0xffffff,sunI:1.9,sunYaw:1.1,sunPitch:0.5,sunSize:6,startYaw:2.2,seed:47,ground:{low:[0.10,0.22,0.55],mid:[0.16,0.35,0.80],high:[0.35,0.55,0.95],amp:2.6,freq:0.009,crack:[0.9,0.95,1.0]},scatter:null,
  sub:'Deep blue cloud tops streaked with white methane cirrus, in the fastest winds in the solar system — up to 2,100 km/h. The Sun is a brilliant star; its light here is a thousandth of Earth’s.',
  facts:[['Gravity','11.2 m/s² at the cloud tops'],['Temperature','−200 °C at the cloud tops'],['Atmosphere','80% H₂ · 19% He · 1% CH₄'],['Winds','Up to 2,100 km/h — the fastest known']],
  dists:['The Sun: 4.50 billion km (30.1 AU) — sunlight at ~0.1% of Earth’s; noon here is darker than Earth’s dusk.','Dark storms the size of Earth drift through these clouds for years.'],
  layers:['Upper atmosphere — hydrogen, helium, methane','Methane cirrus deck — the white streaks','The 1-bar level — riding the fastest winds known','Station-keeping in the clouds of Neptune'],
  skyBodies:[]},
 mercury:{name:'Mercury',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0x9a938a,hemiGnd:0x1c1a17,hemiI:0.5,sunCol:0xffffff,sunI:3.2,sunYaw:0.5,sunPitch:0.42,sunSize:18,startYaw:1.3,seed:53,ground:{low:[0.26,0.25,0.24],mid:[0.42,0.40,0.38],high:[0.58,0.56,0.53],amp:3.0,freq:0.02},scatter:'rocks',rockCol:0x8a8580,stars:true,
  sub:'The closest world to the Sun: a cratered, iron-hearted rock whose sky stays black at noon — there is essentially no air to scatter the light — while the ground under the Sun bakes at 430 °C.',
  facts:[['Gravity','3.7 m/s²'],['Temperature','167 °C mean · 430 °C by day · −180 °C by night'],['Atmosphere','Trace exosphere (O₂, Na, K) — effectively vacuum'],['Sky','Black, day and night']],
  dists:['The Sun: 57.9 million km away (0.387 AU) — its disc spans ≈1.38°, nearly three times wider than from Earth, and sunlight here is up to 11× stronger.','A single solar day on Mercury — sunrise to sunrise — lasts 176 Earth days: two full Mercurian years.'],
  layers:['No atmosphere to cross — only a trace exosphere of stray atoms','Descending straight to the cratered surface','Touchdown — standing on Mercury'],
  skyBodies:[]},
 ceres:{name:'Ceres',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0x9a938a,hemiGnd:0x1c1a17,hemiI:0.5,sunCol:0xffffff,sunI:2.6,sunYaw:0.5,sunPitch:0.45,sunSize:6,startYaw:1.3,seed:59,ground:{low:[0.30,0.27,0.23],mid:[0.45,0.41,0.36],high:[0.62,0.58,0.52],amp:3.0,freq:0.02},scatter:'rocks',rockCol:0x8a7f72,stars:true,
  sub:'Occator crater, Dawn terrain.',
  facts:[['Gravity','0.27 m/s²'],['Temperature','−105 °C mean'],['Atmosphere','Trace water vapour'],['Sky','Black']],
  dists:[],layers:['Touchdown — standing on Ceres'],skyBodies:[]}
};
Object.keys(SURF).forEach(function(k){SURF[k].id=k});
/* Every remaining modelled moon gets a landable surface too, generated from
   its own real catalogue data (diameter, parent, period, distance, colour):
   the parent planet hangs in its sky at its TRUE apparent size, computed
   from the real diameter and the real orbital distance. Gravity comes from
   the shared realism registry (published GM / radius²), so jump, fall and
   stride use this moon's gravity — never an Earth fallback. */
MOONS.forEach(function(mn,mi){
 var key=mn.n.toLowerCase(); if(SURF[key])return;
 var parent=planetRecs[mn.p]; if(!parent)return;
 var pc=new THREE.Color(mn.c), lum=0.2126*pc.r+0.7152*pc.g+0.0722*pc.b;
 var pDiam=parseFloat(String(parent.el.diam).replace(/[^0-9.]/g,''))||1000;
 var angDeg=2*Math.atan(pDiam/2/mn.dist)*180/Math.PI;
 var pTex={earth:'earth',jupiter:'jupiter',saturn:'saturn',neptune:'neptune',uranus:'uranus',mars:'mars',pluto:'pluto'}[parent.el.id]||'moon';
 var sunDeg=0.533/Math.max(0.2,parent.el.a);
 SURF[key]={name:mn.n,id:key,generated:true,sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0x8a93a5,hemiGnd:0x1a1c20,hemiI:0.5,sunCol:0xffffff,sunI:2.6,sunYaw:0.5,sunPitch:0.45,sunSize:Math.max(4,sunDeg*12.7),startYaw:1.4,seed:60+mi*7,
  ground:{low:[pc.r*0.42,pc.g*0.42,pc.b*0.42],mid:[pc.r*0.68,pc.g*0.68,pc.b*0.68],high:[Math.min(1,pc.r*0.68+0.3),Math.min(1,pc.g*0.68+0.3),Math.min(1,pc.b*0.68+0.3)],amp:2.8,freq:0.02},scatter:lum>0.72?'ice':'rocks',rockCol:mn.c,stars:true,
  sub:mn.f,
  facts:[['Gravity',(surfaceGravity(key)?surfaceGravity(key).toFixed(surfaceGravity(key)<0.1?4:3)+' m/s²':'Not modelled')],['Diameter',mn.d.toLocaleString('en-US')+' km'],['Parent planet',parent.el.name],['Orbital period',Math.abs(mn.per)+' days'+(mn.per<0?' (retrograde)':'')],['Distance from parent',mn.dist.toLocaleString('en-US')+' km']],
  dists:[parent.el.name+': '+mn.dist.toLocaleString('en-US')+' km away — from this surface it spans ≈'+angDeg.toFixed(2)+'° of sky.','The Sun: ≈'+(parent.el.a*149.6).toFixed(0)+' million km away ('+parent.el.a.toFixed(2)+' AU, via '+parent.el.name+'’s orbit) — its disc spans ≈'+sunDeg.toFixed(3)+'°.'],
  layers:['Descent — no substantial atmosphere here to slow the fall','Touchdown — standing on '+mn.n],
  skyBodies:[{tex:pTex,size:Math.max(3,Math.min(330,angDeg*12.7)),yaw:2.3,pitch:0.5,label:parent.el.name}]};
});
/* ===== FIX3 item 16 — FREE LANDING ANYWHERE + ORBIT ONLY WHERE THERE
   IS NO REAL TERRAIN =====
   LAND OR ORBIT (real surveyed ground DEM on file, assets/terrain/<id>.json):
   Mercury, Venus, Earth, Mars, Moon, Europa, Mimas, Enceladus, Tethys,
   Dione, Rhea, Titan, Ceres, Triton, Pluto. Their local DEM is a single
   60-120 km surveyed crop around the preset site, so free landing away
   from that site needs a GLOBAL DEM too — on file for Earth (Mapzen
   Terrarium 0.5 deg), the Moon (LRO LOLA 4 px/deg) and Mars (MGS MOLA
   4 px/deg) only; the other twelve stay preset-site landings until a
   global DEM for them is sourced, and are never landed on illustrative
   ground in the meantime.
   ORBIT ONLY (no real ground DEM anywhere — verified against the files,
   not guessed): every gas giant (Jupiter, Saturn, Uranus, Neptune — no
   ground at any depth), Io, Ganymede, Callisto, Phobos, Deimos, Amalthea,
   Iapetus, Miranda, Ariel, Umbriel, Titania, Oberon, Charon, Proteus,
   Nereid, Haumea, Makemake, Eris, and every spacecraft/comet. A real globe
   texture is NOT terrain: Io, Ganymede, Callisto, Charon and the rest have
   real maps and no DEM, so they are orbit-only. No landing option for
   these bodies is offered anywhere — picker, Land button, flight HUD,
   auto-dive, Surface list, debug entry — the option is to orbit them.
   canLandOn() is the single gate every one of those paths reads. */
var REAL_TERRAIN={mercury:true,venus:true,earth:true,mars:true,moon:true,europa:true,mimas:true,enceladus:true,tethys:true,dione:true,rhea:true,titan:true,ceres:true,triton:true,pluto:true};
var REAL_TERRAIN_ORDER=['earth','moon','mars','mercury','venus','titan','enceladus','mimas','tethys','dione','rhea','ceres','europa','triton','pluto'];
var GLOBAL_DEM_FILE={earth:'earth-global',moon:'moon-global',mars:'mars-global'};
function hasRealTerrain(id){return !!REAL_TERRAIN[String(id||'').toLowerCase()];}
function hasGlobalDem(id){return !!GLOBAL_DEM_FILE[String(id||'').toLowerCase()];}
function canLandOn(id){var _id=String(id||'').toLowerCase();var b=window.UniverseRealism&&UniverseRealism.BODIES[_id];return !!(b&&b.landable&&SURF[_id]&&hasRealTerrain(_id));}
/* Named free-landing spots (real places, real coordinates) for the bodies
   with a global DEM. The preset site is always first, as the way back:
   choosing it restores the surveyed local terrain and its site objects. */
var FREE_LAND_SPOTS={
 earth:null, /* filled at first use from UniverseRealism.PLACES (KSC first) */
 moon:[{id:'preset',name:'Apollo 11 site',lat:0.6741,lon:23.4731,preset:true},
  {id:'imbrium',name:'Mare Imbrium',lat:32.8,lon:-15.6},
  {id:'tycho',name:'Tycho crater',lat:-43.3,lon:-11.4},
  {id:'spa',name:'South Pole–Aitken basin',lat:-53,lon:169},
  {id:'aristarchus',name:'Aristarchus plateau',lat:23.7,lon:-47.4}],
 mars:[{id:'preset',name:'Jezero Crater',lat:18.38,lon:77.58,preset:true},
  {id:'olympus',name:'Olympus Mons',lat:18.65,lon:-133.8},
  {id:'valles',name:'Valles Marineris',lat:-13.5,lon:-65},
  {id:'gale',name:'Gale Crater floor',lat:-4.6,lon:137.4},
  {id:'hellas',name:'Hellas Basin',lat:-42.7,lon:70.5}]
};
var pendingCustomSite=null;
window.UniverseFreeLanding={hasRealTerrain:hasRealTerrain,canLandOn:canLandOn,hasGlobalDem:hasGlobalDem,realTerrain:Object.keys(REAL_TERRAIN).sort(),globalDem:Object.keys(GLOBAL_DEM_FILE).sort()};
function moonSurfBtns(){return ''}
var surfScene=new THREE.Scene();
var surfCamera=new THREE.PerspectiveCamera(74,innerWidth/innerHeight,0.3,12000);
var surfaceActive=false, currentSurf=null, lastSurfKey='earth', surfCache={},jumpHeight=0,jumpVelocity=0,surfGrounded=true;
var surfYaw=0,surfPitch=0,surfYawT=0,surfPitchT=0,surfPos=new THREE.Vector3(0,0,0), walking=false, walkBob=0, walkBobT=0, surfSimS=0;
/* ===== FIX3 — REAL SURFACE SKIES: gradient, haze, Sun disc =====
   The old surface sky was a flat fill: surfScene.background = cfg.sky, one
   uniform colour in every direction. From Mars that read as flat soft
   brown, and the Sun — a 100/256 bright core inside an amber halo the
   same colour as that fill — vanished into it. A real sky is never a flat
   fill: it is paler toward the horizon (more air along the line of sight)
   and deeper overhead, brighter around the Sun where dust forward-scatters
   sunlight, and dark at night. So every surface now gets a gradient sky
   dome (buildSurfSkyDome): zenith colour, horizon colour, a Sun-direction
   forward-scattering brightening in the shader, and a night mix — all
   computed from the world's real character, never painted on. Colours are
   chosen from what the real sky looks like from that surface (Mars:
   deeper rose-tan overhead, pale butterscotch at the horizon — the
   Curiosity/Perseverance sky; Earth: deep blue to pale horizon blue).
   Airless worlds keep a black sky (zenith = horizon = near-black, no
   halo): no air, no scattering, stars at noon. The dome is BackSide,
   depthWrite off, renderOrder -100, radius 9000 m — inside the star shell
   (11,000 m) and the Sun/bodies shells (9,400–9,600 m), so stars, Sun and
   parent planets still render over it at their true sizes, and the ground
   (which writes depth) still covers it below the horizon. It follows the
   camera every frame in updateSurface, so it reads as an infinite sky.
   The fog colour is set to the horizon colour so distant terrain fades
   into the same pale haze the dome shows at the horizon — no seam where
   the terrain plane ends. Venus keeps its old soft diffuse Sun (the Sun
   never breaks through the cloud deck there); every other world gets the
   sharp true-size disc. The settled decisions stand: Sun clamp, Venus
   night stars hidden, Titan/Pluto sites and visibility unchanged. */
var SURF_SKY={
 earth:{zen:0x1e5fc0,hor:0xd6e9f8,halo:0.30,haloCol:0xfff3d0},
 mars:{zen:0x986d50,hor:0xd4a77f,halo:0.55,haloCol:0xffd9a0},
 venus:{zen:0x6b4413,hor:0xe9bd6e,halo:0.50,haloCol:0xffe0a0,diffuseSun:true},
 titan:{zen:0x5f3610,hor:0xdfa45e,halo:0.50,haloCol:0xffcf90},
 jupiter:{zen:0x7a5c30,hor:0xecd6a4,halo:0.25,haloCol:0xfff0d0},
 saturn:{zen:0x96742f,hor:0xf2e6bd,halo:0.25,haloCol:0xfff3d6},
 uranus:{zen:0x2f8aa8,hor:0xc8ecf4,halo:0.25,haloCol:0xeaf6ff},
 neptune:{zen:0x0f2f7d,hor:0x6ea7ef,halo:0.25,haloCol:0xdfeaff}
};
function surfSkyParams(cfg){
 var p=SURF_SKY[cfg.id];
 if(p)return p;
 if(cfg.sky===0x01020a)return{zen:0x000000,hor:0x000000,halo:0,haloCol:0xffffff};
 return{zen:cfg.sky,hor:cfg.sky,halo:0.30,haloCol:0xfff3d0};
}
function buildSurfSkyDome(cfg,g){
 var p=surfSkyParams(cfg);
 /* Fog must meet the sky at the horizon: distant terrain fades into the
    same pale haze the dome shows at the horizon. Set here because
    buildSurfaceGroup runs before activateSurface builds the THREE.Fog
    from cfg.fog. Airless worlds keep their black fog. */
 if(cfg.sky!==0x01020a)cfg.fog=p.hor;
 var mat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{uZen:{value:new THREE.Color(p.zen)},uHor:{value:new THREE.Color(p.hor)},
   uSunDir:{value:new THREE.Vector3(0,1,0)},uHaloCol:{value:new THREE.Color(p.haloCol)},
   uNightCol:{value:new THREE.Color(0x000000)},uTwilight:{value:0},uMars:{value:cfg.id==='mars'?1:0},uAirless:{value:cfg.sky===0x01020a?1:0},uEarth:{value:cfg.id==='earth'?1:0},
   uHalo:{value:0},uNight:{value:0},uDarken:{value:0}},
  vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:[
  'varying vec3 vDir;uniform vec3 uZen,uHor,uSunDir,uHaloCol,uNightCol;uniform float uHalo,uNight,uDarken,uTwilight,uMars,uAirless,uEarth;',
  'void main(){vec3 d=normalize(vDir);float el=asin(clamp(d.y,-1.,1.));',
  ' vec3 col=mix(uHor,uZen,pow(clamp(el/1.5708,0.,1.),0.55));',
  ' col=mix(col,uHor*0.82,(1.-smoothstep(-0.12,0.,el)));',
  ' float mu=max(dot(d,normalize(uSunDir)),0.);',
  ' col+=uHaloCol*(pow(mu,6.)*0.28+pow(mu,32.)*0.30)*uHalo;',
  ' col=mix(col,uNightCol,uNight);',' vec3 tc=mix(vec3(0.85,0.16,0.018),vec3(0.025,0.22,0.72),uMars);',' float glow=pow(mu,mix(6.,18.,uMars))*uTwilight*max(uMars,uEarth);',' col=mix(col,tc,clamp(glow*0.96,0.,1.));',
  ' col*=1.-uDarken;',
  ' float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);',
  ' col=max(vec3(0.),col+(n-0.5)*0.001*(1.-uNight));',
  ' gl_FragColor=vec4(col*(1.-uAirless),1.);','#include <colorspace_fragment>','}'].join('\n')});
 var dome=new THREE.Mesh(new THREE.SphereGeometry(9000,48,32),mat);
 dome.name='Surface sky dome (gradient + haze)';dome.userData.isSky=true;
 dome.renderOrder=-100;dome.frustumCulled=false;g.add(dome);
 return dome;
}
function buildSurfaceGroup(cfg){
 var g=new THREE.Group();g.userData.surfaceConfig=cfg;
 var surfaceHemi=new THREE.HemisphereLight(cfg.hemiSky==null?0xbfd9ff:cfg.hemiSky,cfg.hemiGnd==null?0x2a2f3a:cfg.hemiGnd,cfg.hemiI==null?0.85:cfg.hemiI);g.add(surfaceHemi);surfaceHemi.userData.skyBase=surfaceHemi.intensity;
 var sd=dirYP(cfg.sunYaw,cfg.sunPitch);
 var dl=new THREE.DirectionalLight(cfg.sunCol||0xfff3d6,cfg.sunI==null?2.4:cfg.sunI); dl.position.copy(sd.clone().multiplyScalar(120)); g.add(dl);
 var surfaceAmbient=new THREE.AmbientLight(0xffffff,cfg.ambI==null?0.12:cfg.ambI);g.add(surfaceAmbient);surfaceAmbient.userData.skyBase=surfaceAmbient.intensity;
 var seg=150,size=680,geo=new THREE.PlaneGeometry(size,size,seg,seg); geo.rotateX(-Math.PI/2);
 var pa=geo.attributes.position, cols=new Float32Array(pa.count*3), G=cfg.ground;
 for(var i=0;i<pa.count;i++){var x=pa.getX(i),z=pa.getZ(i),h=surfHeight(cfg,x,z); pa.setY(i,h);
  var t=Math.max(0,Math.min(1,h/(G.amp*2)+0.5)), c;
  if(t<0.5)c=mix3(G.low,G.mid,t*2); else c=mix3(G.mid,G.high,(t-0.5)*2);
  var v=0.82+0.36*vnoise(x*0.33+4.7,z*0.33+9.2);
  if(G.crack){var st=vnoise(x*0.05+11.3,z*0.6); if(st>0.465&&st<0.5)c=mix3(c,G.crack,0.75)}
  cols[i*3]=c[0]*v; cols[i*3+1]=c[1]*v; cols[i*3+2]=c[2]*v}
 geo.setAttribute('color',new THREE.BufferAttribute(cols,3)); geo.computeVertexNormals();
 var groundMesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0}));g.add(groundMesh);g.userData.groundMesh=groundMesh;var syntheticStart=g.children.length;
 /* FIX3 catalogue audit (2026-12-09): NO lake discs. A flat coloured
    circle used to sit here as "the lake" — an invented pond on Earth
    (no pond exists by LC-39A in the real 680 m DEM tile) and an
    invented methane lake on Titan (Huygens landed on a dry riverbed
    plain; Titan's real lakes are at the poles, not at the landing
    site). The terrain pass already hid these discs once the real DEM
    loaded; removing them outright also keeps the no-DEM fallback
    honest. Real water, when it is in the data, comes from the DEM. */
 var R1=function(n){return vhash(n*3.7+(cfg.seed||0),n*9.1)};
 if(cfg.scatter==='trees'){for(var ti=0;ti<30;ti++){var ta=R1(ti)*6.283,tb=24+R1(ti+50)*190,tx=Math.cos(ta)*tb,tz=Math.sin(ta)*tb;
   if(cfg.flatSpots){var tskip=false;for(var fi=0;fi<cfg.flatSpots.length;fi++){var fdx=tx-cfg.flatSpots[fi].x,fdz=tz-cfg.flatSpots[fi].z;if(Math.sqrt(fdx*fdx+fdz*fdz)<cfg.flatSpots[fi].r+5)tskip=true}if(tskip)continue}
   var tr=new THREE.Group();
   var trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.2,1.6,6),new THREE.MeshStandardMaterial({color:0x6b4a2a,roughness:1})); trunk.position.y=0.8; tr.add(trunk);
   var cone=new THREE.Mesh(new THREE.ConeGeometry(1.15,3.4,8),new THREE.MeshStandardMaterial({color:0x2c5a27,roughness:1})); cone.position.y=3.1; tr.add(cone);
   tr.scale.setScalar(0.8+R1(ti+90)*0.9); tr.position.set(tx,surfHeight(cfg,tx,tz)-0.1,tz); g.add(tr)}}
 else if(cfg.scatter){var rockMat=new THREE.MeshStandardMaterial({color:cfg.scatter==='ice'?0xdfe9f2:(cfg.rockCol||0x8a8d94),roughness:0.95});
  for(var ri=0;ri<44;ri++){var ra2=R1(ri+200)*6.283,rb=10+R1(ri+260)*210,rx=Math.cos(ra2)*rb,rz=Math.sin(ra2)*rb;
   var rk=new THREE.Mesh(cfg.scatter==='ice'?new THREE.OctahedronGeometry(1):new THREE.DodecahedronGeometry(1),rockMat);
   var rs=0.3+R1(ri+300)*1.9; rk.scale.set(rs,rs*(0.6+R1(ri+320)*0.7),rs); rk.position.set(rx,surfHeight(cfg,rx,rz)+rs*0.2,rz); rk.rotation.set(R1(ri)*3,R1(ri+7)*3,0); g.add(rk)}}
 g.userData.syntheticProps=g.children.slice(syntheticStart);
 /* Package B, Phase 1 — the old procedural starPoints(1100) never rendered:
    its PointsMaterial had fog on, and this scene's fog ends at 3000 m while
    the points sit 9000–15000 m out, so fog swallowed every star (that is
    why the Moon sweep was pure black). The real sky is the HYG catalogue
    (assets/data/stars.json), fog off, oriented per frame from the sim clock
    by updateSurfSky() below. */
 var _srfStars=surfRealStars(cfg);_srfStars.userData.isSky=true;g.add(_srfStars);
 /* FIX3 — the gradient sky dome (see SURF_SKY above): real sky, not a
    flat fill. Built here so it is part of this world's surface group. */
 var _skyDome=buildSurfSkyDome(cfg,g), _skyP=surfSkyParams(cfg);
 _skyDome.layers.set(2);_srfStars.layers.set(2);
 var globeSun=new THREE.DirectionalLight(0xffffff,3.0);globeSun.name='Independent celestial sunlight (exposure normalized)';globeSun.layers.set(1);g.add(globeSun);
 /* The sky shell sits ~9,600 m out — three times farther than anything that
    flies in this ground scene ever reaches (the Falcon tops out near
    3,100 m from the pad at SECO), so a launch can NEVER climb to, past or
    near the Moon or the Sun: they stay where they belong, fixed in a
    distant sky, seen only at their true apparent sizes (sprite scales grow
    with the shell distance to preserve those sizes exactly — Earth's Sun
    and Moon both span their real ~0.53°). Celestial discs ignore ground
    fog — they are above the weather, not in it. */
 /* FIX3 item 12 (unified) — NO sun sprite: the real Sun mesh is borrowed
    into this scene by activateSurface (skyBorrowObj) and returned on exit.
    The halo below stays: it is forward-scattered air, not a Sun copy. */
 /* FIX3 — the forward-scatter halo is a separate sprite from the disc:
    soft falloff, no edge, 2.5x the disc's true size, low opacity, and
    zero on airless worlds. It is dusty air brightening near the Sun, not
    a bigger Sun — the disc above stays the only sharp object, at its true
    angular size (clamped to the approved minimum bright point). */
 var sunHalo=null;
 if(_skyP.halo>0){sunHalo=new THREE.Sprite(new THREE.SpriteMaterial({map:discTex('sunHalo'),transparent:true,depthWrite:false,opacity:0,fog:false}));sunHalo.name='Surface sun forward-scatter halo';sunHalo.userData.isSky=true;sunHalo.position.copy(sd.clone().multiplyScalar(9600));sunHalo.scale.set(10,10,1);g.add(sunHalo);}
 /* Package B, Phase 1 — record the sky objects so updateSurfSky() can move
    them to their real ephemeris positions each frame (Sun, parent planet,
    moons), instead of the fixed hand-written yaw/pitch they ship with. */
 var _skyTexTarget={earth:'earth',jupiter:'jupiter',saturn:'saturn',neptune:'neptune',uranus:'uranus',mars:'mars',charon:'charon',pluto:'pluto'};
 var _skyBodies=[];
 /* FIX3 item 12 (unified) — NO sky-body sprites: the manifest below only
    records WHICH real object each sky entry is. The meshes are borrowed
    by activateSurface (skyBorrowObj) and positioned by surfSkyCompute;
    the extras (surfSkyAddExtras) borrow the same way. */
 (cfg.skyBodies||[]).forEach(function(b){
  var tgt=_skyTexTarget[b.tex]||null;
  if(b.tex==='moon')tgt=(cfg.id==='mars')?'phobos':(cfg.id==='earth'?'moon':null);
  _skyBodies.push({mesh:null,target:tgt,tex:b.tex,cfgBody:b,geoR:0,extF:1});});
 if(sunHalo)sunHalo.layers.set(2);
 g.userData.sky={sun:null,sunHalo:sunHalo,dome:_skyDome,haloBase:_skyP.halo,sunLight:dl,globeSun:globeSun,bodies:_skyBodies,stars:null,sunAlt:null,last:null,extraBuilt:false};
 if(cfg.id==='earth')g.userData.sky.isEarth=true;
 g.traverse(function(o){if(o.userData&&o.userData.isSurfStars)g.userData.sky.stars=o;});
 var drift=[];
 if(cfg.clouds){for(var ci=0;ci<14;ci++){var cs=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xffffff,transparent:true,opacity:0.35,depthWrite:false})); cs.userData.isSky=true; cs.position.set((R1(ci+400)-0.5)*700,55+R1(ci+430)*50,(R1(ci+460)-0.5)*700); var csc=90+R1(ci+480)*130; cs.scale.set(csc,csc*0.36,1); g.add(cs); drift.push(cs)}}
 if(cfg.plumes){for(var pi2=0;pi2<6;pi2++){var ps=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xeaf6ff,transparent:true,opacity:0.30,depthWrite:false})); var pa2=R1(pi2+500)*6.283,pd=90+R1(pi2+520)*70,px=Math.cos(pa2)*pd,pz=Math.sin(pa2)*pd; ps.position.set(px,surfHeight(cfg,px,pz)+16,pz); ps.scale.set(16,42,1); g.add(ps); drift.push(ps)}}
 /* ===== Distinct ground truth per world — no two terrains alike =====
    Each world gets the features its real surface is known for, placed on the
    same height function you walk on, close enough to stroll up to. */
 function tagSprite(text,col){var t=canvasTex(512,96,function(x,w,h){x.clearRect(0,0,w,h);x.fillStyle='rgba(2,6,23,0.78)';x.beginPath();if(x.roundRect)x.roundRect(6,14,w-12,68,16);else x.rect(6,14,w-12,68);x.fill();x.fillStyle=col||'#fff';x.textAlign='center';
  /* Package B, second half of the defect: the pill is 500 px wide inside
     a 512 px canvas, but the label at 30 px is ~600 px wide — so the text
     was clipped INSIDE its own texture ("39A · FALCON 9 — walk up and
     lo"), and every frame showed a truncated sentence even when the
     sprite itself was fully on screen. Measure the text and shrink the
     font until the whole label fits the pill; short labels keep 30 px. */
  var fs=30;x.font='700 '+fs+'px Inter,sans-serif';
  var tw=x.measureText(text).width;
  if(tw>472){fs=Math.max(15,Math.floor(30*472/tw));x.font='700 '+fs+'px Inter,sans-serif'}
  x.fillText(text,w/2,48+fs*0.36)});var s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false}));s.scale.set(13,2.4,1);
  /* Package B: every site tag registers here so the per-frame culler in
     updateSiteTags can hide it the moment its projected rect would clip
     at a screen edge, its anchor goes behind the camera, or a hill
     occludes it — a sprite with no culling renders half a sentence in
     the sky (the LC-39A "and lo…" fragment seen during ascent). */
  s.userData.isSiteTag=true;(g.userData.siteTags=g.userData.siteTags||[]).push(s);return s}
 function rover(scale){var rv=new THREE.Group();var bm=stdM(0xd8d3c8,0.35,0.55);
  var body=new THREE.Mesh(new THREE.BoxGeometry(2.2,0.9,1.5),bm);body.position.y=1.15;rv.add(body);
  var deck=new THREE.Mesh(new THREE.BoxGeometry(1.9,0.18,1.3),MAT_GOLD);deck.position.y=1.68;rv.add(deck);
  var mast=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,1.5,6),MAT_DARK);mast.position.set(0.7,2.4,0);rv.add(mast);
  var head=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.28,0.3),MAT_WHITE);head.position.set(0.7,3.2,0);rv.add(head);
  var arm=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,1.6,6),MAT_SILVER);arm.position.set(1.35,0.8,0.3);arm.rotation.z=0.9;rv.add(arm);
  var dishM=new THREE.Mesh(new THREE.ConeGeometry(0.5,0.25,16,1,true),MAT_WHITE);dishM.position.set(-0.6,1.95,0);rv.add(dishM);
  var wheelM=stdM(0x2a2d33,0.3,0.8);
  [[-0.85,0.85],[0,0.92],[0.85,0.85],[-0.85,-0.85],[0,-0.92],[0.85,-0.85]].forEach(function(wp){var wh=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.22,14),wheelM);wh.rotation.x=Math.PI/2;wh.position.set(wp[0],0.42,wp[1]);rv.add(wh);
   var leg=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,0.9,5),MAT_SILVER);leg.position.set(wp[0]*0.8,0.85,wp[1]*0.8);leg.rotation.x=wp[1]>0?0.5:-0.5;rv.add(leg)});
  rv.scale.setScalar(scale||1);return rv}
 if(cfg.id==='mars'){
  /* Jezero & Gale: the two working rovers, ON the ground you walk on. */
  var pv=rover(1.15);pv.position.set(15,surfHeight(cfg,15,-11),-11);pv.rotation.y=-0.7;g.add(pv);
  var pvT=tagSprite('PERSEVERANCE · Jezero Crater','#fdba74');pvT.position.set(15,surfHeight(cfg,15,-11)+5.6,-11);g.add(pvT);
  var cu=rover(0.95);cu.position.set(-24,surfHeight(cfg,-24,18),18);cu.rotation.y=1.9;g.add(cu);
  var cuT=tagSprite('CURIOSITY · Gale Crater','#fdba74');cuT.position.set(-24,surfHeight(cfg,-24,18)+5,18);g.add(cuT);
  /* FIX3 (user correction 2026-12-08): NO procedural dune ridges here.
     Nine smooth single-colour flattened spheres used to sit on this
     ground as "wind-carved dune ridges" — generic illustration, and in
     the Sun frame one of them read as a smooth dune ridge that is NOT the
     real Mars terrain. The ground already IS the real terrain: the MOLA
     DEM (assets/terrain/mars.json) sets every vertex height and the MRO
     CTX albedo (mars-albedo.jpg, repeat 16) paints the real mottling, so
     there is nothing to add and no illustrated relief may sit on top of
     surveyed relief. Rovers and tags stay — they are objects, not terrain. */}
 if(cfg.id==='moon'){
  /* FIX3 catalogue audit (2026-12-09): NO generic crater rims here. Ten
     torus rims + dark bowls used to sit on this ground as "craters you
     can walk into" — generic illustration, and the ground already IS the
     real terrain: the LOLA DEM (assets/terrain/moon.json) sets every
     vertex height. No illustrated relief may sit on top of surveyed
     relief (same rule that removed the Mars dune ridges). The Apollo
     lander and flag stay — they are objects, not terrain. */
  /* an Apollo-style lander, gold foil and all */
  var lm=new THREE.Group();var lmb=new THREE.Mesh(new THREE.BoxGeometry(2.6,1.7,2.6),MAT_GOLDFOIL);lmb.position.y=1.9;lm.add(lmb);
  var lmt=new THREE.Mesh(new THREE.CylinderGeometry(0.85,1.15,1.3,8),MAT_SILVER);lmt.position.y=3.4;lm.add(lmt);
  [[1.6,1.6],[1.6,-1.6],[-1.6,1.6],[-1.6,-1.6]].forEach(function(lp){var lg=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,2.6,5),MAT_SILVER);lg.position.set(lp[0]*0.8,0.9,lp[1]*0.8);lg.rotation.z=lp[0]>0?-0.5:0.5;lm.add(lg);
   var ft=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.55,0.1,10),MAT_DARK);ft.position.set(lp[0],0.06,lp[1]);lm.add(ft)});
  lm.position.set(13,surfHeight(cfg,13,9),9);g.add(lm);
  var lmT=tagSprite('APOLLO-STYLE LANDER · Mare Tranquillitatis','#e5e7eb');lmT.position.set(13,surfHeight(cfg,13,9)+6.4,9);g.add(lmT);
  var pole=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,2.4,5),MAT_SILVER);pole.position.set(17.5,surfHeight(cfg,17.5,12)+1.2,12);g.add(pole);
  var flag=new THREE.Mesh(new THREE.PlaneGeometry(1.5,0.9),new THREE.MeshStandardMaterial({color:0xb91c1c,side:THREE.DoubleSide,roughness:0.9}));flag.position.set(18.3,surfHeight(cfg,17.5,12)+1.95,12);g.add(flag)}
 if(cfg.id==='venus'){
  /* FIX3 catalogue audit (2026-12-09): NO generic basalt slabs here.
     Twelve random boxes used to sit on this ground as "cracked basalt
     slabs" — generic illustration on top of the surveyed Venus DEM
     (assets/terrain/venus.json). The Venera-style lander stays — it is
     an object, not terrain. */
  var vn=new THREE.Group();var vnb=new THREE.Mesh(new THREE.SphereGeometry(1.05,16,12),MAT_SILVER);vnb.position.y=1.3;vn.add(vnb);
  var vnr=new THREE.Mesh(new THREE.TorusGeometry(1.5,0.16,8,20),MAT_DARK);vnr.rotation.x=Math.PI/2;vnr.position.y=0.35;vn.add(vnr);
  vn.position.set(-14,surfHeight(cfg,-14,-8),-8);g.add(vn);
  var vnT=tagSprite('VENERA-STYLE LANDER · built like a bathysphere','#fcd34d');vnT.position.set(-14,surfHeight(cfg,-14,-8)+4.6,-8);g.add(vnT)}
 if(cfg.id==='titan'){
  /* Huygens probe by the methane shore + water-ice boulders */
  var hy=new THREE.Group();hy.name='Huygens probe (illustrative geometry)';var hyb=new THREE.Mesh(new THREE.ConeGeometry(1.3,1.1,14),MAT_SILVER);hyb.position.y=0.8;hy.add(hyb);
  var hym=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,1.4,5),MAT_DARK);hym.position.y=1.9;hy.add(hym);
  /* FIX3 catalogue audit: the Huygens probe stands at fixed coordinates
     (-72, 38) on the surveyed Titan ground. It used to be anchored to
     the (removed) invented methane lake at cfg.lake.x-20, cfg.lake.z+8. */
  hy.position.set(-72,surfHeight(cfg,-72,38),38);g.add(hy);
  var hyT=tagSprite('HUYGENS PROBE · landed 14 Jan 2005','#fcd34d');hyT.position.set(-72,surfHeight(cfg,-72,38)+4.2,38);g.add(hyT)}
 if(cfg.id==='europa'){
  /* FIX3 catalogue audit (2026-12-09): NO generic ice rafts here.
     Fourteen tilted boxes used to sit on this ground as "chaos terrain"
     — generic illustration on top of the surveyed Pwyll-crater DTM
     (assets/terrain/europa.json). The ground already IS the real
     terrain; no illustrated relief may sit on top of surveyed relief. */
 }
 if(cfg.id==='enceladus'){
  /* FIX3 catalogue audit (2026-12-09): NO generic tiger-stripe boxes
     here. Four flat blue boxes used to mark the south-pole fractures —
     illustration on top of the surveyed tiger-stripe DEM
     (assets/terrain/enceladus.json); the stripes are in the terrain
     itself. The geyser plumes (cfg.plumes) stay — they are the real
     phenomenon, not relief. */
 }
 if(cfg.id==='pluto'){
  /* FIX3 catalogue audit (2026-12-09): NO heart-shaped inlay here. A
     flat cream circle used to sit on this ground as "Sputnik Planitia"
     — a marker painted on top of the surveyed Tombaugh Regio DEM
     (assets/terrain/pluto.json). The nitrogen glacier is in the
     terrain itself; no illustrated shape may sit on top of it. */
 }
 if(cfg.id==='triton'){
  /* FIX3 catalogue audit (2026-12-09): NO generic dimples here.
     Sixteen flattened pink spheres used to sit on this ground as
     "cantaloupe terrain" — generic illustration on top of the surveyed
     cantaloupe-terrain DEM (assets/terrain/triton.json). The ground
     already IS the real terrain; no illustrated relief may sit on top
     of surveyed relief. */
 }
 if(cfg.id==='earth'){
  /* ===== LC-39A ON THE LAND YOU WALK ON =====
     The Falcon 9 stands at full human scale (the model is built in metres)
     on a concrete pad on this same terrain — blue sky overhead, trees
     around it, the Moon in the sky. This is where launches happen:
     on Earth, inside the atmosphere, watched from the ground — never on
     the orbital globe among the other planets. Walk right up to it. */
  var padY=surfHeight(cfg,EARTH_PAD.x,EARTH_PAD.z), lzY=surfHeight(cfg,EARTH_LZ.x,EARTH_LZ.z);
  // Transform anchors only. The original imported GLBs own ALL visible
  // vehicle, tower, mount and landing-zone geometry from the first frame.
  var padDisc=new THREE.Group(),mount2=new THREE.Group(),tw2=new THREE.Group(),lzDisc=new THREE.Group(),lzRing=new THREE.Group();
  var falcon=buildFalcon();
  var padPos=new THREE.Vector3(EARTH_PAD.x,padY+1.7,EARTH_PAD.z);                      // rocket base sits on the mount, on the land
  falcon.position.copy(padPos); falcon.rotation.y=0.6; g.add(falcon);
  var fS1=falcon.userData.s1, fS2=falcon.userData.s2;
  /* Real geometry + real-video skin. Missing modules keep an empty anchor,
     never a sprite. The existing stage/model alignment still uses the anchors. */
  function makeExhaust(drop,stage,parent,shared){
   var flame=window.UniverseFlame?UniverseFlame.createPlume(THREE,{drop:drop,stage:stage}):new THREE.Group();
   flame.position.y=-drop;parent.add(flame);
   if(!window.UniverseFlame)console.warn('UniverseFlame unavailable — no plume shown (no substitute)');
   if(!window.UniverseFlame||!UniverseFlame.attachPlumeGLB){flame.visible=false;reportLoadIssue('Plume geometry','exhaust module unavailable — no substitute plume');return flame;}
   /* Falcon Heavy side plumes share the centre plume's loaded GLB
    * geometry and video texture (UniverseHeavy.sharePlumeAssets) —
    * one plume-geometry copy and one video element for three cores,
    * per-core materials/uniforms for per-core throttle. */
   if(shared){flame.userData.glbSource='pending-shared';flame.visible=false;return flame;}
   UniverseFlame.attachPlumeGLB(flame,'assets/flame-plume.glb').then(function(ok){
    /* Heavy sharing completes ONCE here, when the centre GLB
     * lands (item 12) — not retried every flight frame. Late
     * plume materials also join the shader warmup queue so
     * both-side variants compile at pad idle. */
    try{
     var _L=(typeof lcSurf==='function')?lcSurf():null;
     if(_L&&window.UniverseHeavy&&_L.heavyFlames)
      for(var _sid of ['side-left','side-right'])
       if(_L.heavyFlames[_sid]&&!_L.heavyFlames[_sid].userData.heavyPlumeShared)
        UniverseHeavy.sharePlumeAssets(_L.flame,_L.heavyFlames[_sid],window.UniverseFlame);
     if(_L&&_L.effectWarmup&&_L.effectWarmup.enqueue){
      var _objs=[];flame.traverse(o=>{if((o.isMesh||o.isPoints||o.isSprite)&&o.material&&o.geometry)_objs.push(o);});
      _L.effectWarmup.enqueue(_objs);
      if(_L.effectWarmupObjects)_L.effectWarmupObjects.push(..._objs);
     }
    }catch(e){}
    if(ok&&!flame.userData.gasVolume&&UniverseFlame.attachPlumeVideo)return UniverseFlame.attachPlumeVideo(flame,THREE,['assets/fire-video.webm','assets/fire-video.mp4']);
   });
   return flame;
  }
  var flame1=makeExhaust(4,'s1',fS1),flame2=makeExhaust(3.4,'s2',fS2);
  /* Falcon Heavy visuals (universe-heavy.js): nose cones on the
   * side anchors, attachment struts on the stack, LZ-1/LZ-2 pads
   * at their modelled sites and the droneship deck. All hidden
   * until Heavy is selected; the side cores themselves are shared
   * V60 booster clones created by lunx-model.js on selection. */
  var heavyAnchors={'side-left':falcon.userData.s1Left,'side-right':falcon.userData.s1Right};
  var heavyFlames={},heavyCones={},heavyStruts=null,heavyPads={},heavyDroneship=null;
  if(window.UniverseHeavy){
   for(var _hid of ['side-left','side-right']){
    heavyFlames[_hid]=makeExhaust(4,'s1',heavyAnchors[_hid],true);
    heavyCones[_hid]=UniverseHeavy.buildNoseCone(THREE,null,_hid);
    heavyCones[_hid].visible=false;heavyAnchors[_hid].add(heavyCones[_hid]);
   }
   heavyStruts=UniverseHeavy.buildStruts(THREE);heavyStruts.visible=false;falcon.add(heavyStruts);
   var _dhx2=EARTH_LZ.x-EARTH_PAD.x,_dhz2=EARTH_LZ.z-EARTH_PAD.z,_dhl2=Math.sqrt(_dhx2*_dhx2+_dhz2*_dhz2);
   var _sites=UniverseHeavy.padSitePositions({x:EARTH_PAD.x,y:padY,z:EARTH_PAD.z},{x:_dhx2/_dhl2,z:_dhz2/_dhl2});
   for(var _padName of ['LZ-1','LZ-2']){
    var _pad=UniverseHeavy.buildLandingPad(THREE,_padName,12);
    _pad.position.set(_sites[_padName].x,surfHeight(cfg,_sites[_padName].x,_sites[_padName].z),_sites[_padName].z);
    _pad.visible=false;g.add(_pad);heavyPads[_padName]=_pad;
   }
   heavyDroneship=UniverseHeavy.buildDroneship(THREE);
   heavyDroneship.visible=false;g.add(heavyDroneship);
  }
  var smokeArr=[];
  var lunxSky=window.Lunx?Lunx.buildSky(THREE,g,sd):null;
  /* Exhaust point lights stay VISIBLE at intensity 0 when the engines
     are off — never toggled. Three bakes the point-light count into
     every lit material's program cache key, so toggling visibility
     forces a new program variant for the whole surface scene. The
     first frame with BOTH lights on is MVac ignition overlapping the
     booster boostback burn, seconds after separation: hundreds of
     program compiles in one frame on an already saturated GPU, which
     is the separation-window tab kill (2026-12-12). Constant count,
     intensity carries the thrust; intensity 0 lights nothing. */
  var exhaust=new THREE.PointLight(0xffa24d,0,110,2),exhaust2=new THREE.PointLight(0xffcf8a,0,80,2);g.add(exhaust,exhaust2); /* corrective: both exhaust lights restored (constant count, realism) */
  if(!window.UniverseSmokeWater)for(var sm2=0;sm2<24;sm2++){var ssp=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xe8edf2,transparent:true,opacity:0,depthWrite:false}));
   ssp.visible=false;ssp.userData={a:sm2/24*Math.PI*2,r:4,sp:0.6+((sm2*37)%10)/14}; ssp.position.set(EARTH_PAD.x+Math.cos(ssp.userData.a)*4,padY+1.2,EARTH_PAD.z+Math.sin(ssp.userData.a)*4); ssp.scale.setScalar(6); g.add(ssp); smokeArr.push(ssp)}
  /* Thrust-linked smoke + deluge (universe-smoke-water.js): the legacy
     24-sprite ring above stays as the fluid-volume fallback, but the
     cloud and the pad water below are driven by the LIVE thrust and
     the live flame profile — bigger, wider, higher, denser with
     thrust and fire. A second cloud sits at the landing zone for the
     booster's landing burn. */
  var smokeCloud=window.UniverseSmokeWater?UniverseSmokeWater.createSmokeCloud(THREE,dotTex,{count:64,camera:surfCamera}):null;
  if(smokeCloud){smokeCloud.position.set(EARTH_PAD.x,padY+1,EARTH_PAD.z);g.add(smokeCloud);}
  var smokeCloudLZ=window.UniverseSmokeWater?UniverseSmokeWater.createSmokeCloud(THREE,dotTex,{count:32,dust:true,camera:surfCamera}):null;
  if(smokeCloudLZ){smokeCloudLZ.position.set(EARTH_LZ.x,lzY+1,EARTH_LZ.z);g.add(smokeCloudLZ);}
  var deluge=window.UniverseSmokeWater?UniverseSmokeWater.createDeluge(THREE,dotTex,{jets:20}):null;
  if(deluge){deluge.position.set(EARTH_PAD.x,padY,EARTH_PAD.z);g.add(deluge);}
  var padTag=tagSprite('LC-39A · FALCON 9 — walk up and look','#7dd3fc'); padTag.scale.set(26,4.8,1); padTag.position.set(EARTH_PAD.x,padY+86,EARTH_PAD.z); g.add(padTag);
  var lzTag=tagSprite('LANDING ZONE — the booster comes home here','#fcd34d'); lzTag.scale.set(24,4.5,1); lzTag.position.set(EARTH_LZ.x,lzY+16,EARTH_LZ.z); g.add(lzTag);
  var dhx=EARTH_LZ.x-EARTH_PAD.x, dhz=EARTH_LZ.z-EARTH_PAD.z, dhl=Math.sqrt(dhx*dhx+dhz*dhz);
  g.userData.launch={falcon:falcon,s1:fS1,s2:fS2,flame:flame1,flame2:flame2,heavyAnchors:heavyAnchors,heavyFlames:heavyFlames,heavyCones:heavyCones,heavyStruts:heavyStruts,heavyPads:heavyPads,heavyDroneship:heavyDroneship,heavyVehicle:'falcon9',smoke:smokeArr,smokeCloud:smokeCloud,smokeCloudLZ:smokeCloudLZ,deluge:deluge,exhaust:exhaust,exhaust2:exhaust2,legacyTower:tw2,legacyPad:[padDisc,mount2],legacyLanding:[lzDisc,lzRing],lunxSky:lunxSky,legacyClouds:drift.slice(),siteTags:[padTag,lzTag],
   groundDatum:padY,padPos:padPos,lzPos:new THREE.Vector3(EARTH_LZ.x,lzY+0.35,EARTH_LZ.z),
   dirH:new THREE.Vector3(dhx/dhl,0,dhz/dhl),faceYaw:0.6,
   axis:new THREE.Vector3(dhz/dhl,0,-dhx/dhl)};
 }
 /* Package A — every ground-seated object added after the ground mesh
    (rovers, landers, tags, pad, tower, Falcon…), so the real-DEM
    apply pass can re-seat them on the surveyed ground. Sky objects
    (stars, Sun/Moon sprites, clouds) carry isSky and are excluded.
    syntheticProps (sliced earlier) covers only the rocks; the per-world
    blocks above add their props after that slice, so this list is the
    one the terrain pass re-seats. */
 g.userData.groundSeated=g.children.slice(syntheticStart).filter(function(o){return !o.userData.isSky;});
 g.userData.drift=drift;
 return g;
}
/* ================= REAL SURFACE SKY — Package B, Phase 1 =================
   The sky from a landable surface is computed, never painted: for the
   simulation clock (simMs) the Sun, the parent planet and the visible moons
   are placed at their real directions and true apparent sizes, and the
   stars are the real HYG catalogue (assets/data/stars.json, 8920 stars
   mag <= 6.5) at their real J2000 RA/Dec. Positions come from the app's own
   ephemeris (bodyPositionKm: cached JPL SPICE rows via UniverseEphemeris,
   Astronomy Engine VSOP87, or JPL Keplerian elements — the same sources
   the main scene uses), so a body is shown exactly when it is above the
   horizon at that place at that time.
   Frames: bodyPositionKm returns heliocentric vectors in the app frame
   (X = ecliptic x, Y = ecliptic north, Z = -ecliptic y). surfAppToEq
   rotates those into J2000 equatorial. The local frame is built from the
   IAU pole (right ascension/declination of the body's north pole) and
   prime-meridian angle W (Archinal et al., IAU WGCCRE 2009); synchronously
   rotating moons use their parent's pole with the sub-parent meridian as
   longitude 0, which is exact for a locked moon up to libration (a few
   degrees). The surface scene's own convention is -Z = local north,
   +X = local east, +Y = up, so scene yaw = -azimuth, pitch = altitude.
   Landing sites are real places where the scene already models one
   (LC-39A, Apollo 11, Jezero, Huygens, Occator, Sputnik Planitia); other
   worlds use the equator/prime meridian and say so in surfSite().
   What is NOT rendered: other planets as seen from a planet's surface.
   Their discs are < 0.02 deg (Earth from Mars ~0.005 deg) — below one
   screen pixel at phone width — so they are honestly out of scope for a
   disc sprite; the Sun, the parent planet and ephemeris-backed moons are
   the bodies that resolve. */
var SURF_SITE={
 earth:{lat:28.6084,lon:-80.6043,note:'LC-39A, Kennedy Space Center'},
 moon:{lat:0.6741,lon:23.4731,note:'Apollo 11 landing site, Mare Tranquillitatis'},
 mars:{lat:18.38,lon:77.58,note:'Jezero Crater (Perseverance)'},
 mercury:{lat:0,lon:0,note:'no defined site — equator / prime meridian'},
 venus:{lat:0,lon:0,note:'no defined site — equator / prime meridian'},
 titan:{lat:-10.2,lon:167.6,note:'Huygens landing site (approx)'},
 europa:{lat:-25.2,lon:88.6,note:'Pwyll crater (USGS Galileo DTM)'},
 enceladus:{lat:-75,lon:0,note:'south-polar tiger-stripe terrain'},
 triton:{lat:20,lon:32,note:'cantaloupe terrain (Schenk et al. 2021 merged DEM)'},
 pluto:{lat:20,lon:180,note:'Sputnik Planitia (approx)'},
 ceres:{lat:19.9,lon:238.9,note:'Occator crater (approx)'}
};
/* FIX3 item 16 — FREE LANDING ANYWHERE: the preset sites in SURF_SITE
   stay frozen, but a landing the user chooses (lat/lon, or a named spot)
   is recorded here per body and the sky engine reads it through surfSite()
   below, so the Sun, parent planet and stars sit at their true places for
   the spot actually stood on — not for the preset site left behind. The
   override is a user choice, never a silent move: it is set only by
   landAtPlace()/restorePresetSite() and cleared when the user returns to
   the preset site. */
var SURF_CUSTOM_SITE={};
function surfSite(id){var c=SURF_CUSTOM_SITE[id];if(c)return c;return SURF_SITE[id]||{lat:0,lon:0,note:'equator / prime meridian (no defined site)'};}
/* The product's landing sites are REAL and FROZEN: Huygens for Titan,
   Sputnik Planitia for Pluto, and the rest. No code path — product or
   debug — may move them: freezing the table (and every site in it) means
   an assignment to SURF_SITE or to a site entry cannot silently move a
   landing site, and UniverseSurfSky.SITE below is a read-only snapshot
   for inspection, not a live handle. A verification run once "restored" a
   Saturn-facing Titan override and left the page on the equator/prime
   meridian fallback with Saturn overhead — a faked sky in the product
   path. That cannot happen again: the override has no effect on the
   product, and a parent that is truly visible is verified from a world
   whose real site actually faces it (Enceladus for Saturn).
   FIX3 (2026-12-08, user direction "use its real terrain"): Europa and
   Triton were MOVED in this source literal — not by any runtime path —
   because their old sites had no surveyed terrain in any public archive
   (the USGS holds only five local Galileo DTMs for Europa, none at the
   sub-Jovian point; the merged Schenk et al. 2021 Triton DEM covers
   ~17% of the surface and not the equator/prime meridian). The site
   follows the data: Europa now stands in Pwyll crater (USGS Galileo
   DTM), Triton on the cantaloupe terrain at 20 N, 32 E (Schenk merged
   DEM). The freeze below still blocks any runtime move; a future site
   change needs a source edit with the same justification recorded here. */
Object.keys(SURF_SITE).forEach(function(k){Object.freeze(SURF_SITE[k]);});
Object.freeze(SURF_SITE);
/* IAU WGCCRE 2009 pole (a0/d0, deg) and prime meridian W0 (deg at J2000)
   with rotation rate (deg/day). Earth is special: its pole is the
   degenerate IAU case, so it uses the GMST frame directly (surfBasis).
   Moons marked sync:* are tidally locked; their frame is derived from the
   live parent direction instead of a tabulated W0. */
var SURF_SPIN={
 /* IAU WGCCRE 2015 rotational elements (pole RA/Dec J2000, W0 + rate*d).
    Without these the giant planets had no body-fixed basis, so a borrowed
    sky globe kept its observatory-frame spin and its pole pointed the
    wrong way in a surface sky (Earth-from-Moon report, 2026-12-12). */
 sun:{a0:286.13,d0:63.87,w0:84.176,rate:14.1844},
 jupiter:{a0:268.057,d0:64.495,w0:284.95,rate:870.536},
 saturn:{a0:40.589,d0:83.537,w0:38.90,rate:810.7939024},
 uranus:{a0:257.311,d0:-15.175,w0:203.81,rate:-501.1600928},
 neptune:{a0:299.36,d0:43.46,w0:249.978,rate:541.1397757},
 mars:{a0:317.681,d0:52.886,w0:176.901,rate:350.891983},
 mercury:{a0:281.01,d0:61.45,w0:329.55,rate:6.1385025},
 venus:{a0:272.76,d0:67.16,w0:160.2,rate:-1.4813688},
 ceres:{a0:291.42744,d0:66.76033,w0:170.65,rate:952.15327},
 pluto:{a0:313.02,d0:9.09,w0:236.77,rate:-56.3623195},
 moon:{sync:'earth'},phobos:{sync:'mars'},deimos:{sync:'mars'},
 io:{sync:'jupiter'},europa:{sync:'jupiter'},ganymede:{sync:'jupiter'},callisto:{sync:'jupiter'},amalthea:{sync:'jupiter'},
 mimas:{sync:'saturn'},enceladus:{sync:'saturn'},tethys:{sync:'saturn'},dione:{sync:'saturn'},rhea:{sync:'saturn'},titan:{sync:'saturn'},iapetus:{sync:'saturn'},
 miranda:{sync:'uranus'},ariel:{sync:'uranus'},umbriel:{sync:'uranus'},titania:{sync:'uranus'},oberon:{sync:'uranus'},
 triton:{sync:'neptune'},proteus:{sync:'neptune'},nereid:{sync:'neptune'},charon:{sync:'pluto'}
};
var SURF_POLE={
 earth:{a0:0,d0:90},jupiter:{a0:268.056,d0:64.495},saturn:{a0:40.589,d0:83.537},
 mars:{a0:317.681,d0:52.886},neptune:{a0:299.36,d0:43.46},uranus:{a0:257.311,d0:-15.175},
 pluto:{a0:313.02,d0:9.09}
};
/* A moon's own spin pole (IAU/SPICE PCK, NAIF pck00007 — IAU 1994/1997).
   Using the PARENT's pole here was the first version's bug: the Moon's pole
   is 23 deg from Earth's, so Earth sat at latitude 26.5 deg in the Moon
   frame instead of ~0 (caught by moonEarthCheck). A moon's pole is close
   to — but not the same as — its parent's; Iapetus (318.16, 75.03) is
   15 deg from Saturn's pole, and Triton (299.36, 41.17) is not Neptune's.
   Moons with no entry fall back to the parent's pole (error < ~1 deg for
   the Jovian/Saturnian regulars; Nereid has no IAU pole — its rotation
   is not synchronous — so Neptune's pole is a documented approximation). */
var SURF_MOON_POLE={
 moon:{a0:269.9949,d0:66.5392},phobos:{a0:317.68,d0:52.90},deimos:{a0:316.65,d0:53.52},
 io:{a0:268.05,d0:64.50},europa:{a0:268.08,d0:64.51},ganymede:{a0:268.20,d0:64.57},callisto:{a0:268.72,d0:64.83},
 mimas:{a0:40.66,d0:83.52},enceladus:{a0:40.66,d0:83.52},tethys:{a0:40.66,d0:83.52},dione:{a0:40.66,d0:83.52},
 rhea:{a0:40.38,d0:83.55},titan:{a0:36.41,d0:83.94},iapetus:{a0:318.16,d0:75.03},
 miranda:{a0:257.43,d0:-15.10},ariel:{a0:257.43,d0:-15.10},umbriel:{a0:257.43,d0:-15.10},titania:{a0:257.43,d0:-15.10},oberon:{a0:257.43,d0:-15.08},
 triton:{a0:299.36,d0:41.17},proteus:{a0:299.27,d0:42.91},charon:{a0:313.02,d0:9.09}
};
var SURF_NIGHT_BG={earth:0x0a1626,mars:0x140d08,venus:0x241a08,titan:0x1d1204};
function s01(x){return Math.max(0,Math.min(1,x));}
function s3dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
function s3cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function s3sub(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]];}
function s3scale(a,s){return [a[0]*s,a[1]*s,a[2]*s];}
function s3norm(a){var l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];}
/* App frame [X,Y,Z] -> J2000 equatorial unit vector. App: X = ecliptic x,
   Y = ecliptic north, Z = -ecliptic y. Inverse of the rotation app.js
   already applies to Astronomy vectors (see bodyPositionKm). */
function surfAppToEq(v){
 return [v[0],(-v[2])*CEPS-v[1]*SEPS,(-v[2])*SEPS+v[1]*CEPS];
}
function surfPoleVec(p){var a=p.a0*D2R,d=p.d0*D2R;return [Math.cos(d)*Math.cos(a),Math.cos(d)*Math.sin(a),Math.sin(d)];}
function surfGMST(ms){var d=(ms-J2000)/86400000,T=d/36525,g=280.46061837+360.98564736629*d+0.000387933*T*T-T*T*T/38710000;g%=360;if(g<0)g+=360;return g*D2R;}
function surfBodyVec(fromId,toId,ms){
 var pf=bodyPositionKm(fromId,ms),pt=bodyPositionKm(toId,ms);
 if(!pf||!pt)return null;
 return s3sub(pt,pf);
}
function surfBodyDir(fromId,toId,ms){
 var v=surfBodyVec(fromId,toId,ms);if(!v)return null;
 var l=Math.hypot(v[0],v[1],v[2]);if(!(l>0))return null;
 return surfAppToEq([v[0]/l,v[1]/l,v[2]/l]);
}
function surfBodyDist(fromId,toId,ms){
 var v=surfBodyVec(fromId,toId,ms);if(!v)return null;
 return Math.hypot(v[0],v[1],v[2]);
}
function surfRaDec(raDeg,decDeg){var ra=raDeg*D2R,dc=decDeg*D2R;return [Math.cos(dc)*Math.cos(ra),Math.sin(dc),Math.cos(dc)*Math.sin(ra)];}
/* Body-fixed basis {X,Y,Z} in J2000 equatorial coords: X = prime meridian
   on the equator, Y = 90 deg east of X, Z = north pole. */
function surfBasis(id,ms){
 var d=(ms-J2000)/86400000,sp=SURF_SPIN[id];
 if(id==='earth'){
  var g=surfGMST(ms);
  return {X:[Math.cos(g),Math.sin(g),0],Y:[-Math.sin(g),Math.cos(g),0],Z:[0,0,1]};
 }
 if(sp&&sp.sync){
  var pp=SURF_MOON_POLE[id]||SURF_POLE[sp.sync]||SURF_POLE.earth,P=surfPoleVec(pp);
  var upar=surfBodyDir(id,sp.sync,ms);if(!upar)return null;
  var X=s3norm(s3sub(upar,s3scale(P,s3dot(upar,P))));
  if(!isFinite(X[0]+X[1]+X[2]))return null;
  return {X:X,Y:s3cross(P,X),Z:P};
 }
 var pole=surfPoleVec(sp||{a0:0,d0:90}),P2=pole;
 var a0=(sp?sp.a0:0)*D2R,Q=[-Math.sin(a0),Math.cos(a0),0],W=((sp?sp.w0:0)+(sp?sp.rate:0)*d)*D2R;
 var PxQ=s3cross(P2,Q),cw=Math.cos(W),sw=Math.sin(W);
 var X2=[Q[0]*cw+PxQ[0]*sw,Q[1]*cw+PxQ[1]*sw,Q[2]*cw+PxQ[2]*sw];
 return {X:X2,Y:s3cross(P2,X2),Z:P2};
}
function surfAltAz(id,ms,eqVec){
 var b=surfBasis(id,ms);if(!b)return null;
 var site=surfSite(id),lat=site.lat*D2R,lon=site.lon*D2R;
 var vbf=[s3dot(eqVec,b.X),s3dot(eqVec,b.Y),s3dot(eqVec,b.Z)];
 var E=[-Math.sin(lon),Math.cos(lon),0];
 var N=[-Math.sin(lat)*Math.cos(lon),-Math.sin(lat)*Math.sin(lon),Math.cos(lat)];
 var U=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];
 var e=s3dot(vbf,E),n=s3dot(vbf,N),u=s3dot(vbf,U);
 var alt=Math.asin(Math.max(-1,Math.min(1,u))),az=Math.atan2(e,n);
 return {alt:alt,az:az,altDeg:alt*180/Math.PI,azDeg:(az*180/Math.PI+360)%360,basis:b};
}
function surfStarQuat(id,ms){
 var b=surfBasis(id,ms);if(!b)return null;
 var site=surfSite(id),lat=site.lat*D2R,lon=site.lon*D2R;
 var E=[-Math.sin(lon),Math.cos(lon),0];
 var N=[-Math.sin(lat)*Math.cos(lon),-Math.sin(lat)*Math.sin(lon),Math.cos(lat)];
 var U=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];
 function toEq(v){return new THREE.Vector3(v[0]*b.X[0]+v[1]*b.Y[0]+v[2]*b.Z[0],v[0]*b.X[1]+v[1]*b.Y[1]+v[2]*b.Z[1],v[0]*b.X[2]+v[1]*b.Y[2]+v[2]*b.Z[2]);}
 var m=new THREE.Matrix4().makeBasis(toEq(E),toEq(U),toEq(N).multiplyScalar(-1));
 var q=new THREE.Quaternion().setFromRotationMatrix(m);q.invert();return q;
}
/* Orient a borrowed sky globe in the surface scene. The mesh keeps the
   SAME real texture as the observatory globe (one texture per body);
   only its attitude is set: body-fixed basis of the target (surfBasis,
   equatorial) mapped into the observer's local scene frame
   (+X east, +Y up, -Z north) by surfStarQuat. Sphere UV longitude zero
   is mesh +X, north pole mesh +Y, east mesh -Z, so the mesh-local
   columns are basis X, Z, -Y — the same mapping canonicalBodyOrientation
   uses for the destination view. Before this, borrowed globes kept
   their observatory spin (rotation.z = axial tilt in the ecliptic app
   frame), which pointed Earth's north pole almost straight at an
   Apollo-site observer: Antarctica read as "beneath"/on top of the
   disc instead of at the bottom limb. */
function surfSkyOrient(mesh,observerId,targetId,ms){
 if(!mesh)return null;
 var basis=surfBasis(targetId,ms),qScene=surfStarQuat(observerId,ms);
 if(!basis||!qScene)return null;
 var qEq=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(...basis.X),new THREE.Vector3(...basis.Z),new THREE.Vector3(...basis.Y).negate()));
 mesh.quaternion.copy(qScene).multiply(qEq);
 return mesh.quaternion;
}
/* Physical sub-observer point + rendered pole direction for the sky
   report: where on the target the observer sits over (lat/lon), and
   where the target's north pole points in the local sky (alt/az). */
function surfSkyPoleReport(observerId,targetId,ms,dirEq){
 var basis=surfBasis(targetId,ms),qScene=surfStarQuat(observerId,ms);
 if(!basis||!qScene||!dirEq)return null;
 var toObserver=[-dirEq[0],-dirEq[1],-dirEq[2]];
 var lat=Math.asin(Math.max(-1,Math.min(1,s3dot(toObserver,basis.Z))));
 var lon=Math.atan2(s3dot(toObserver,basis.Y),s3dot(toObserver,basis.X));
 var poleScene=new THREE.Vector3(...basis.Z).applyQuaternion(qScene);
 return {physSubLatDeg:+(lat/D2R).toFixed(2),physSubLonDeg:+(lon/D2R).toFixed(2),
  poleAltDeg:+(Math.asin(Math.max(-1,Math.min(1,poleScene.y)))/D2R).toFixed(2),
  poleAzDeg:+(((Math.atan2(poleScene.x,-poleScene.z)/D2R)+360)%360).toFixed(2),
  poleScene:poleScene.toArray().map(function(v){return +v.toFixed(4)})};
}
/* Real star catalogue as a surface-scene layer. Geometry is in J2000
   equatorial coords (same mapping as the main scene's realStars); the
   object's quaternion is set per frame by updateSurfSky so the stars sit
   at their true places for this site and sim time. Points follow the
   camera (they are effectively at infinity) and ignore fog — the old
   procedural layer was fogged out entirely at 9000+ m. */
function surfRealStars(cfg){var pts=makeSimulationSky();pts.userData.isSurfStars=true;pts.layers.set(2);pts.traverse(o=>o.layers.set(2));setSkyOpacity(pts,0);return pts;}
/* Extra bodies that have no fixed skyBodies entry: Deimos for Mars, and
   ephemeris-backed sibling moons for moon surfaces (cap 2, only if the
   disc resolves to more than 0.05 deg). Sprites reuse the grey moon disc. */
function surfSkyAddExtras(cfg,ms){
 var g=surfCache[cfg.id];if(!g||!g.userData.sky)return;
 var sky=g.userData.sky,R=window.UniverseRealism;
 function addMoon(target){
  if(!R||!R.BODIES[target])return;
  /* FIX3 item 12 (unified) — no sprite: borrow the real moon mesh. */
  var o=skyRealObj(target);
  if(o)skyBorrowObj(o);
  sky.bodies.push({mesh:o||null,target:target,tex:'moon',cfgBody:null,geoR:o?skyMeshGeoR(o,target):0,extF:1});
 }
 if(cfg.id==='mars'){addMoon('deimos');return;}
 var parent=R&&R.BODIES[cfg.id]&&R.BODIES[cfg.id].parent;
 if(!parent||parent==='sun')return;
 var cands=[];
 (typeof MOONS!=='undefined'?MOONS:[]).forEach(function(mn){
  var key=mn.n.toLowerCase();
  if(mn.p!==parent||key===cfg.id)return;
  if(!R.BODIES[key])return;
  var dist=surfBodyDist(cfg.id,key,ms);if(!dist)return;
  var ang=2*Math.atan(R.BODIES[key].radiusKm/dist)*180/Math.PI;
  if(ang>0.05&&window.UniverseEphemeris&&window.UniverseEphemeris.get(key,ms))cands.push({key:key,ang:ang});
 });
 cands.sort(function(a,b){return b.ang-a.ang;});
 cands.slice(0,2).forEach(function(c){addMoon(c.key);});
}
function surfSkyCompute(cfg,ms){
 var g=surfCache[cfg.id];if(!g||!g.userData.sky)return;
 var sky=g.userData.sky,R=window.UniverseRealism,rep={sun:null,bodies:{}};
 if(!sky.extraBuilt){sky.extraBuilt=true;surfSkyAddExtras(cfg,ms);}
 var airless=(cfg.sky===0x01020a);
 /* --- Sun: real direction, true apparent size, CLAMPED to a visible point ---
    The Sun's TRUE disc is below one screen pixel from Triton (0.018 deg)
    and Pluto (0.015 deg), so the unclamped sprite rasterised to nothing
    and the Sun vanished from those skies. Clamp the sprite quad to a
    minimum of ~4 screen px. FIX3: the disc texture is now the sharp
    'sunDisc' (bright disc filling 240/256 of the quad), so a clamped 4 px
    quad reads as a ~3.8 px bright disc — the approved minimum bright
    point, which is what the Sun truly is from out there — instead of the
    old 100/256 core (~1.5 px) lost inside an amber halo the colour of
    the sky. The halo is a separate sprite now (forward scattering only),
    so the disc edge stays sharp and true-sized. Computed from the live
    viewport and camera FOV, so the clamp holds at any window size. */
 var _fov=(surfCamera&&surfCamera.fov?surfCamera.fov:74)*Math.PI/180,
  _vh=Math.max(1,renderer.getDrawingBufferSize(new THREE.Vector2()).y),
  sunMinScale=0; // never inflate the geometric solar disc
 /* --- Sun: real direction, true apparent size --- */
 var sunDir=surfBodyDir(cfg.id,'sun',ms),sunDist=surfBodyDist(cfg.id,'sun',ms);
 if(sunDir&&sunDist){
  var aa=surfAltAz(cfg.id,ms,sunDir);
  if(aa){
   aa=skyTopocentric(aa,sunDist,R?.BODIES[cfg.id]?.radiusKm||0);sunDist=aa.dist;
   var sd=dirYP(-aa.az,aa.alt);
   var angD=2*Math.atan(696000/Math.max(1,sunDist));
   var scTrue=2*9600*Math.tan(angD/2);
   var sc=Math.max(scTrue,sunMinScale); /* Sun clamp: never below ~1.5 px bright core */
   /* FIX3 item 12 (unified) — the borrowed real Sun mesh, placed at the
      distance that makes its real radius subtend the (clamped) true
      angle. The halo below still uses the sprite quad size sc. */
   var sunVis=false;
   if(sky.sun){
    var angUse=Math.max(angD,2*Math.atan((sunMinScale/2)/9600));
    /* FIX3 item 12 — the borrowed real Sun mesh at SKY_MESH_D (see the
       module note: a 1/sin(ang/2) distance puts a big body at eye height). */
    sky.sun.position.copy(sd.clone().multiplyScalar(SKY_MESH_D)).add(surfCamera.position);
    sky.sun.scale.setScalar(SKY_MESH_D*Math.sin(angUse/2)/6);
    sky.sun.visible=aa.alt+angD/2>0;
    surfSkyOrient(sky.sun,cfg.id,'sun',ms);
    sunVis=sky.sun.visible;
   }
   cfg.sunYaw=-aa.az;cfg.sunPitch=aa.alt;cfg.sunSize=sc/12.64;
   sky.sunAlt=aa.altDeg;
   rep.sun={altDeg:+aa.altDeg.toFixed(2),azDeg:+aa.azDeg.toFixed(2),angularDeg:+(angD*180/Math.PI).toFixed(3),distKm:Math.round(sunDist),visible:sunVis,yaw:-aa.az,pitch:aa.alt,clamped:sc>scTrue,truePx:+(R?R.apparentPx(angD*180/Math.PI,_vh,_fov*180/Math.PI):0).toFixed(2),renderPx:+(sc*_vh/(2*9600*Math.tan(_fov/2))).toFixed(2)};
   // Local darkness/atmospheric haze must not dim an independently sunlit planet.
   // The globe's own terminator is still determined by the actual solar direction.
   if(sky.globeSun){sky.globeSun.position.copy(sd).multiplyScalar(120);sky.globeSun.intensity=3.0;}
   var dayF=s01((aa.altDeg+6)/12);
   if(sky.sunLight&&!launchActive){
    sky.sunLight.position.copy(sd.clone().multiplyScalar(120));
    sky.sunLight.intensity=(cfg.sunI==null?2.4:cfg.sunI)*s01(aa.altDeg/3);
    // Ambient is local sky/terrain bounce, not permanent artificial daylight.
    // Approximate indirect lighting: no atmospheric fill in lunar vacuum.
    const bounce=airless?(aa.altDeg>0?.035:.0006):(.002+.998*s01((aa.altDeg+16)/24));
    for(const light of g.children)if(light.userData.skyBase!=null)light.intensity=light.userData.skyBase*bounce;
   }else if(sky.sunLight){
    sky.sunLight.position.copy(sd.clone().multiplyScalar(120));
    sky.sunLight.intensity=(cfg.sunI==null?2.4:cfg.sunI)*s01(aa.altDeg/3);
    const bounce=.035+.965*s01((aa.altDeg+12)/20);
    for(const light of g.children)if(light.userData.skyBase!=null)light.intensity=light.userData.skyBase*bounce;
   }
   if(g.userData.launch&&g.userData.launch.lunxSky)g.userData.launch.lunxSky.material.uniforms.sun.value.copy(sd);
   /* FIX3 — the gradient dome and the forward-scatter halo track the real
      Sun: the dome's forward-scattering brightening points at it, and the
      halo sprite sits on it at 2.5x the disc's true size, fading with
      daylight (dayF) and vanishing at night. The disc itself is untouched
      here — its size stays max(true, clamp), never enlarged by the halo. */
   if(sky.dome){sky.dome.material.uniforms.uSunDir.value.copy(sd);sky.dome.material.uniforms.uHalo.value=(sky.haloBase||0)*dayF;}
   if(sky.sunHalo){sky.sunHalo.position.copy(sd.clone().multiplyScalar(9600)).add(surfCamera.position);var _hs=sc*2.5;sky.sunHalo.scale.set(_hs,_hs,1);sky.sunHalo.visible=sunVis;sky.sunHalo.material.opacity=(sky.haloBase||0)*0.4*dayF*(cfg.id==='mars'?1-0.95*s01((12-aa.altDeg)/12):1);}
   /* Night darkening for worlds with air (not during a launch — the
      launch keeps its existing day lighting; the sky blackening with
      altitude is owned by updateLaunchAltSky). */
   if(!airless&&!launchActive){
    if(!sky.dayBgC){sky.dayBgC=new THREE.Color(cfg.sky);sky.nightBgC=new THREE.Color(SURF_NIGHT_BG[cfg.id]||0x05070d);}
    var nf=s01((-aa.altDeg+1)/(cfg.id==='mars'?19:17));if(sky.dome)sky.dome.material.uniforms.uTwilight.value=s01(1-Math.abs(aa.altDeg)/12);
    surfScene.background.lerpColors(sky.dayBgC,sky.nightBgC,nf);
    if(surfScene.fog&&sky.dome)surfScene.fog.color.copy(sky.dome.material.uniforms.uHor.value).multiplyScalar(1-nf);
    if(sky.dome)sky.dome.material.uniforms.uNight.value=nf;
   }
  }
 }
 /* --- Parent planet and moons: real direction, true apparent size --- */
 sky.bodies.forEach(function(b){
  if(!b.target||!b.mesh){if(b.mesh)b.mesh.visible=false;return;}
  var dir=surfBodyDir(cfg.id,b.target,ms),dist=surfBodyDist(cfg.id,b.target,ms);
  var rad=R&&R.BODIES[b.target]?R.BODIES[b.target].radiusKm:null;
  if(!dir||!dist||!rad){b.mesh.visible=false;return;}
  var ab=surfAltAz(cfg.id,ms,dir);
  if(!ab){b.mesh.visible=false;return;}
  ab=skyTopocentric(ab,dist,R?.BODIES[cfg.id]?.radiusKm||0);dist=ab.dist;
  /* Close-range angular size is asin-based, not atan-based: a flat atan
     understates a big nearby body (Saturn's disc is 28.4 deg from
     Enceladus, not 27.6). Saturn is sized by its RING outer radius
     (140,000 km). FIX3 item 12 (unified) — the borrowed real mesh is
     scaled so its relevant half-extent is 1 unit (disc radius 1, or ring
     outer 1 for Saturn) and placed at 1/sin(ang/2), so the real globe —
     disc, rings, clouds, DEM shell, all children of the same mesh —
     subtends exactly its true angular size, lit by the surface Sun light
     from the real Sun direction. No sprite, no painted disc. */
  if(b.target==='saturn')rad=140000;
  var ang=2*Math.asin(Math.min(1,rad/dist));
  /* FIX3 item 12 — the borrowed real mesh at SKY_MESH_D (see the module
     note: a 1/sin(ang/2) distance puts a huge body at eye height, below
     the horizon it hangs above). Scale makes its relevant half-extent
     (disc radius, or ring outer for Saturn) subtend exactly ang at D. */
  b.mesh.position.copy(dirYP(-ab.az,ab.alt).multiplyScalar(SKY_MESH_D)).add(surfCamera.position);
  b.mesh.scale.setScalar(SKY_MESH_D*Math.sin(ang/2)/(b.geoR*b.extF));
  b.mesh.visible=ab.alt+ang/2>0;
  surfSkyOrient(b.mesh,cfg.id,b.target,ms);
  if(b.cfgBody){b.cfgBody.yaw=-ab.az;b.cfgBody.pitch=ab.alt;}
  var sub=skySubPoint(cfg.id,b.target,ms,0);
  rep.bodies[b.target]={altDeg:+ab.altDeg.toFixed(2),azDeg:+ab.azDeg.toFixed(2),angularDeg:+(ang*180/Math.PI).toFixed(3),distKm:Math.round(dist),visible:b.mesh.visible,yaw:-ab.az,pitch:ab.alt,
   /* FIX3 item 12 (unified) — the sky object IS the globe mesh. */
   tex:'mesh:'+b.target,illuminatedFraction:skyIlluminatedFraction(cfg.id,b.target,ms),globeSunIntensity:sky.globeSun?.intensity||0,
   subLonDeg:sub?+sub.lon.toFixed(2):null,subLatDeg:sub?+sub.lat.toFixed(2):null,
   ...(surfSkyPoleReport(cfg.id,b.target,ms,dir)||{}),
   ringOpenDeg:b.target==='saturn'&&sub?+Math.abs(sub.lat).toFixed(2):null};
 });
 /* --- Stars: orient the catalogue sphere for this site and clock --- */
 if(sky.stars){
  var q=surfStarQuat(cfg.id,ms);
  if(q)sky.stars.quaternion.copy(q);
 }
 sky.last=rep;
}
var surfSkyLastMs=0,surfSkyLastId=null;
function updateSurfSky(cfg){
 if(!cfg)return;
 var g=surfCache[cfg.id];if(!g||!g.userData.sky)return;
 var sky=g.userData.sky,ms=simMs;
 var need=surfSkyLastId!==cfg.id||Math.abs(ms-surfSkyLastMs)>5000;
 if(need){surfSkyLastId=cfg.id;surfSkyLastMs=ms;surfSkyCompute(cfg,ms);}
 // Sky parallax from walking a few metres is imperceptible at astronomical
 // distances. Re-anchor to the eye every frame, even with time paused.
 if(sky.last){if(sky.sun&&sky.last.sun)sky.sun.position.copy(dirYP(sky.last.sun.yaw,sky.last.sun.pitch).multiplyScalar(SKY_MESH_D)).add(surfCamera.position);
  for(const body of sky.bodies){const p=sky.last.bodies[body.target];if(body.mesh&&p)body.mesh.position.copy(dirYP(p.yaw,p.pitch).multiplyScalar(SKY_MESH_D)).add(surfCamera.position);}}
 if(sky.stars){
  sky.stars.position.copy(surfCamera.position);
  if(!launchActive){
   var op;
   if(cfg.id==='venus')op=0; /* Venus only: the unbroken acid-cloud deck hides every star, day and night — the real HYG layer stays built but is never shown from this surface */
   else if(cfg.sky===0x01020a)op=sky.sunAlt==null?0:0.06+0.94*s01((-sky.sunAlt-1)/8); /* vacuum is black; eye adaptation suppresses daytime stars */
   else if(sky.sunAlt==null)op=0;
   else if(cfg.id==='titan')op=0; // thick haze approximation
    else op=s01((-sky.sunAlt-4)/(cfg.id==='mars'?16:14))*(cfg.id==='mars'?.9:1);
   setSkyOpacity(sky.stars,SETTINGS.stars?op:0);
  }
  /* during a launch the launch hook owns star opacity (altitude-driven) */
 }
}
/* True altitude (m) of the flying vehicle from the live mission snapshot. */
function launchTrueAltM(st){
 if(st&&st.returnSnap&&st.returnSnap.altitude!=null)return Math.max(0,st.returnSnap.altitude);
 if(st&&st.snap&&st.snap.altitude!=null)return Math.max(0,st.snap.altitude);
 return 0;
}
/* High-altitude sky for the Falcon launch / chase view — Package B, Phase 1.
   The chase frame at 148 km was navy with a straight horizon because the
   launch ran in the compressed flat scene (6 m per km: the vehicle sits
   ~900 scene-m over a 680 m terrain plane) with the Lunx sky dome driven
   by compressed scene metres. Two layers fix it:
   (1) the continuous spherical Earth (globe + physical atmosphere, attached
   by default — see updateLaunch) gives the real limb and a near-black
   background; (2) while the globe is still loading, the Lunx dome is
   driven by TRUE altitude instead of scene metres, and the real star
   catalogue fades in from ~25 km, full by ~80 km. */
function updateLaunchAltSky(L,st){
 var h=launchTrueAltM(st);
 var grp=surfCache.earth,sky=grp&&grp.userData.sky;
 if(sky&&sky.stars){
  /* At the pad the night sky is already dark: stars follow the surface
     night formula there. The altitude fade alone would leave a night
     launch starless (dome black, stars 0, unlit ground — a blank frame).
     By day the night term is 0, so the ascent fade is unchanged. */
  var nightOp=sky.sunAlt==null?0:s01((-sky.sunAlt-4)/14);
  setSkyOpacity(sky.stars,SETTINGS.stars?Math.max(nightOp,s01((h-25000)/55000)):0);sky.stars.position.copy(surfCamera.position);}
 if(L.continuous&&L.continuous.ready){
  if(sky?.last?.sun){const q=sky.last.sun;L.continuous.atmosphere?.setSun(dirYP(q.yaw,q.pitch));}
  if(L.lunxSky)L.lunxSky.visible=false; /* the dome must not re-blue the sky */
  /* FIX3 — the surface gradient dome must not re-blue the sky either: the
     continuous globe + physical atmosphere own the sky up here. */
  if(sky&&sky.dome)sky.dome.visible=false;
  return;
 }
 if(L.lunxSky)L.lunxSky.material.uniforms.alt.value=1500*Math.min(1,h/100000);
 var bg=surfScene.background;
 if(bg){var m=1-Math.exp(-h/25000);bg.setRGB(0.53*(1-m)+0.002*m,0.71*(1-m)+0.003*m,0.90*(1-m)+0.008*m);
  /* FIX3 — the gradient dome blackens with true altitude exactly like the
     background does, so the climb out of the atmosphere reads the same. */
  if(sky&&sky.dome)sky.dome.material.uniforms.uDarken.value=m;}
 if(surfScene.fog)surfScene.fog.color.copy(surfScene.background);
}
/* Debug / verification API for the real sky (read-only state + aiming). */
window.UniverseBodyData=function(){return Object.keys(UniverseRealism.BODIES).map(id=>{const m=planetRecs[id]?.mesh||moonRecs.find(x=>x.mn.n.toLowerCase()===id)?.mesh;const cfg=SURF[id];return {id,texture:TEX[id]||null,textureLoaded:!!m?.material?.map,shape:measuredShapes.get(id)||null,terrainAvailable:canLandOn(id),terrainLoaded:!!cfg?.realDem,terrainSource:cfg?.realDem?.source||null,terrainResolution:cfg?.realDem?.resolution||null,localImagery:surfCache[id]?.userData?.customImagery||surfCache[id]?.userData?.surfaceAlbedo||surfCache[id]?.userData?.presetAtlasReport||null,imageryStatus:surfCache[id]?.userData?.imageryStatus||null,terrainLOD:surfCache[id]?.userData?.terrainTiles?.stats||null,materialDetail:surfCache[id]?.userData?.groundMesh?.userData?.microDetail||null,gravity:surfaceGravity(id),position:positionSource(id)};});};
window.UniverseSurfSky={
 readiness:function(){const cfg=currentSurf,g=cfg&&surfCache[cfg.id],u=g?.userData;return {surface:cfg?.id||null,demApplied:!!u?.demApplied,albedoReady:!!u?.groundMesh?.material?.map?.image};},
 SITE:(function(){var c={};Object.keys(SURF_SITE).forEach(function(k){c[k]=Object.freeze({lat:SURF_SITE[k].lat,lon:SURF_SITE[k].lon,note:SURF_SITE[k].note})});return Object.freeze(c)})(), /* read-only snapshot of the real landing sites, for inspection only — assigning to it cannot move a site or change a sky; the product reads the frozen SURF_SITE table, never this copy */
 land:function(n){ /* debug-only entry that enters a surface through the same enterAtmosphere() the panel buttons call. FIX3 item 16: it no longer forces landable=true — a body with no real ground DEM cannot be landed on through the debug entry either; enterAtmosphere() routes it to the orbit picker instead. */
  enterAtmosphere(n);return canLandOn(String(n).toLowerCase());},
 site:function(id){return surfSite(id);},
 star:function(ra,dec,ms=simMs){if(!currentSurf)return null;var d=catalogueDirection(ra,dec),aa=surfAltAz(currentSurf.id,ms,d),q=surfStarQuat(currentSurf.id,ms),v=new THREE.Vector3(...d).applyQuaternion(q),expected=dirYP(-aa.az,aa.alt);return {altDeg:aa.altDeg,azDeg:aa.azDeg,error:v.distanceTo(expected)};},
 // Find a real observing window, without modifying the clock, site, or lighting.
 solarWindow:function(minAlt,maxAlt){if(!currentSurf)return null;for(let h=0;h<365*24;h+=.5){const ms=simMs+h*3600000,d=surfBodyDir(currentSurf.id,'sun',ms),aa=d&&surfAltAz(currentSurf.id,ms,d);if(aa&&aa.altDeg>=minAlt&&aa.altDeg<=maxAlt)return {ms,altDeg:aa.altDeg};}return null;},
 observingWindow:function(ra,dec){if(!currentSurf)return null;const id=currentSurf.id,d=catalogueDirection(ra,dec),airless=currentSurf.sky===0x01020a;for(let h=0;h<365*24;h+=2){const ms=simMs+h*3600000,s=surfBodyDir(id,'sun',ms),sun=s&&surfAltAz(id,ms,s),star=surfAltAz(id,ms,d);if(star&&star.altDeg>20&&(sun&&sun.altDeg<-20))return {ms,altDeg:star.altDeg,sunAltDeg:sun?.altDeg??null};}return null;},
 report:function(){
  var cfg=currentSurf;
  if(!cfg)return {surface:null,simMs:simMs,simISO:new Date(simMs).toISOString()};
  var sky=surfCache[cfg.id]&&surfCache[cfg.id].userData.sky;
  return {surface:cfg.id,simISO:new Date(simMs).toISOString(),simMs:simMs,site:surfSite(cfg.id),
   sun:sky&&sky.last?sky.last.sun:null,bodies:sky&&sky.last?sky.last.bodies:{},
   stars:{loaded:!!skyCatalogue, count:skyCatalogue?.length||0,opacity:sky&&sky.stars?+sky.stars.userData.opacity.toFixed(2):null,milkyWay:!!sky?.stars?.userData.mapReady,source:'HYG v4.1 J2000 / NASA SVS 4851',bins:skyBins?.map(x=>x.n)||[]},
   launch:{active:!!launchActive,trueAltM:launchTrueAltM(launchState),
    continuous:!!(lcSurf()&&lcSurf().continuous&&lcSurf().continuous.ready),
    atmosphere:!!(lcSurf()&&lcSurf().continuous&&lcSurf().continuous.atmosphere)},
   background:surfScene.background?('#'+surfScene.background.getHexString()):null,
   dome:sky&&sky.dome?{zenith:'#'+sky.dome.material.uniforms.uZen.value.getHexString(),horizon:'#'+sky.dome.material.uniforms.uHor.value.getHexString(),haloBase:sky.haloBase||0,night:+sky.dome.material.uniforms.uNight.value.toFixed(2),darken:+sky.dome.material.uniforms.uDarken.value.toFixed(2)}:null,
   camera:{yaw:+surfYaw.toFixed(3),pitch:+surfPitch.toFixed(3)}};
 },
 /* TEMPORARY FIX3 item 12 debug: live borrowed-mesh state for the current
    surface sky (parent, position, scale, visibility, world position) and
    the surface camera — remove after the Saturn invisibility is diagnosed. */
 debugSky:function(){
  var cfg=currentSurf;if(!cfg)return {ok:false,reason:'no surface'};
  var sky=surfCache[cfg.id]&&surfCache[cfg.id].userData.sky;
  if(!sky)return {ok:false,reason:'no sky'};
  function st(o){
   if(!o)return null;
   var wp=new THREE.Vector3();o.getWorldPosition(wp);
   var bs=null;try{var b3=new THREE.Box3().setFromObject(o);bs={min:b3.min.toArray().map(function(v){return +v.toFixed(2)}),max:b3.max.toArray().map(function(v){return +v.toFixed(2)})};}catch(e){bs='box-err';}
   return {parent:o.parent?(o.parent.type+(o.parent.name?':'+o.parent.name:'')):'none',pos:o.position.toArray().map(function(v){return +v.toFixed(3)}),scale:o.scale.toArray().map(function(v){return +v.toFixed(4)}),visible:o.visible,worldPos:wp.toArray().map(function(v){return +v.toFixed(3)}),children:o.children.length,box:bs,frustumCulled:o.frustumCulled};
  }
  var out={surface:cfg.id,borrowed:(typeof skyBorrowed!=='undefined'?skyBorrowed.length:null),camPos:surfCamera.position.toArray().map(function(v){return +v.toFixed(2)}),camNear:surfCamera.near,camFar:surfCamera.far};
  var fwd=new THREE.Vector3();surfCamera.getWorldDirection(fwd);out.camFwd=fwd.toArray().map(function(v){return +v.toFixed(3)});
  out.sun=st(sky.sun);
  out.bodies={};
  (sky.bodies||[]).forEach(function(b){out.bodies[b.target||b.tex]={mesh:st(b.mesh),geoR:b.geoR,extF:b.extF};});
  return out;
 },
 aim:function(what){
  var cfg=currentSurf;if(!cfg)return {ok:false,reason:'no surface'};
  var sky=surfCache[cfg.id]&&surfCache[cfg.id].userData.sky;
  if(!sky||!sky.last)return {ok:false,reason:'sky not computed yet'};
  var t=null;
  if(what==='sun'&&sky.last.sun)t={yaw:sky.last.sun.yaw,pitch:sky.last.sun.pitch};
  else if(sky.last.bodies[what])t=sky.last.bodies[what];
  else if(what==='zenith')t={yaw:surfYawT,pitch:1.5};
  else if(what==='horizon')t={yaw:surfYawT,pitch:0.02};
  else if(what==='sirius'){var aa=surfAltAz(cfg.id,simMs,surfRaDec(101.28722,-16.71612));if(aa)t={yaw:-aa.az,pitch:aa.alt};}
  if(!t)return {ok:false,reason:'unknown target '+what};
  surfYawT=t.yaw;surfPitchT=t.pitch;
  return {ok:true,aimed:what,yaw:+t.yaw.toFixed(3),pitch:+t.pitch.toFixed(3),altDeg:+(t.pitch*180/Math.PI).toFixed(1)};
 },
 crossCheckSun:function(){
  /* Earth only: my IAU/GMST Sun alt/az vs Astronomy Engine's Horizon. */
  if(typeof Astronomy==='undefined')return {ok:false,reason:'no Astronomy Engine'};
  try{
   var date=new Date(simMs),obs=new Astronomy.Observer(surfSite('earth').lat,surfSite('earth').lon,0);
   var eq=Astronomy.Equator('Sun',date,obs,true,true);
   var hor=Astronomy.Horizon(date,obs,eq.ra,eq.dec,'normal');
   var dir=surfBodyDir('earth','sun',simMs),mine=null;
   if(dir){var aa=surfAltAz('earth',simMs,dir);if(aa)mine={altDeg:+aa.altDeg.toFixed(2),azDeg:+aa.azDeg.toFixed(2)};}
   return {ok:true,astronomy:{altDeg:+hor.altitude.toFixed(2),azDeg:+hor.azimuth.toFixed(2)},mine:mine,
    dAltDeg:mine?+(mine.altDeg-hor.altitude).toFixed(2):null,
    dAzDeg:mine?+(((mine.azDeg-hor.azimuth+540)%360)-180).toFixed(2):null};
  }catch(e){return {ok:false,reason:String(e)};}
 },
 moonEarthCheck:function(){
  /* The Moon keeps one face to Earth: in Moon body-fixed coords the Earth
     direction must sit near lon 0, lat 0 (libration +-7 deg). If the frame
     math were rotated, this would read ~90 or ~180 deg instead. */
  var dir=surfBodyDir('moon','earth',simMs),b=surfBasis('moon',simMs);
  if(!dir||!b)return {ok:false,reason:'no vector/basis'};
  var vbf=[s3dot(dir,b.X),s3dot(dir,b.Y),s3dot(dir,b.Z)];
  return {ok:true,lonDeg:+(Math.atan2(vbf[1],vbf[0])*180/Math.PI).toFixed(2),
   latDeg:+(Math.asin(Math.max(-1,Math.min(1,vbf[2])))*180/Math.PI).toFixed(2)};
 }
};

/* Explicit, read-only render proof of the live ground simulation. No new
   scene, no overlays, no manufactured date or changed ephemeris. */
// Unoccluded native proof for both renderer backends; identical production
// surface render passes, no DOM overlays or separate synthetic sky scene.
if(new URLSearchParams(location.search).has('surfaceqa'))window.UniverseSurfaceZenithQA=async function(){
 const cfg=currentSurf;if(!surfaceActive||!cfg||launchActive||!UniverseSurfSky.readiness().demApplied)throw Error('Measured surface not ready');
 const oldFrozen=qaFrozen,oldYaw=surfYaw,oldPitch=surfPitch,oldYawT=surfYawT,oldPitchT=surfPitchT;
 qaFrozen=true;
 try{
  if(!UniverseSurfSky.aim('zenith').ok)throw Error('Zenith camera unavailable');
  surfYaw=surfYawT;surfPitch=surfPitchT;
  updateSurface(0);surfSkyCompute(cfg,simMs);updateSurfSky(cfg);
  renderSurfaceFrame(true);
  if(renderer.isWebGPURenderer&&renderer.backend?.device?.queue)await renderer.backend.device.queue.onSubmittedWorkDone();
  const backend=UniverseStatus().renderer;
  if(backend==='webgpu-lost')throw Error('Native WebGPU device lost');
  return {png:renderer.domElement.toDataURL('image/png'),renderer:backend,surface:cfg.id,sky:UniverseSurfSky.report(),dimensions:[renderer.domElement.width,renderer.domElement.height]};
 }finally{surfYaw=oldYaw;surfPitch=oldPitch;surfYawT=oldYawT;surfPitchT=oldPitchT;updateSurface(0);qaFrozen=oldFrozen;}
};
if(new URLSearchParams(location.search).has('surfaceqa'))window.UniverseSurfaceCapture=function(view='ground'){
 if(!surfaceActive||!currentSurf||launchActive)throw Error('Land through Simulation before capturing');
 var cfg=currentSurf,g=surfCache[cfg.id],ground=g.userData.groundMesh,sky=g.userData.sky;
 if(!g.userData.demApplied||!cfg.realDem)throw Error('Measured terrain not ready');
 var old={yaw:surfYaw,pitch:surfPitch,yawT:surfYawT,pitchT:surfPitchT,dpr:renderer.getPixelRatio(),size:renderer.getSize(new THREE.Vector2()),aspect:surfCamera.aspect,fov:surfCamera.fov};
 if(!g.userData.demApplied)throw Error('Measured terrain and imagery initialization not complete');
 if(g.userData.imageryStatus?.state==='loading')throw Error('Surface imagery still loading');
 var hidden=(g.userData.siteTags||[]).map(o=>[o,o.visible]);
 try{
  for(const [o] of hidden)o.visible=false;
  if(view==='jupiter'){
   var q=sky.last?.bodies?.jupiter;if(!q||!q.visible)throw Error('Jupiter genuinely below horizon at this site/date');
   surfYaw=surfYawT=q.yaw;surfPitch=surfPitchT=Math.max(.025,q.pitch*.65);
  }else if(view==='huygens'){
   var probe=g.getObjectByName('Huygens probe (illustrative geometry)');if(!probe)throw Error('Huygens mesh missing');
   var v=probe.position.clone().sub(surfCamera.position);surfYaw=surfYawT=Math.atan2(-v.x,-v.z);surfPitch=surfPitchT=Math.atan2(v.y+1,Math.hypot(v.x,v.z));
  }else if(view==='sky'){
   var aa=surfAltAz(cfg.id,simMs,catalogueDirection(266.4051,-28.936175));if(!aa||aa.altDeg<10)throw Error('Galactic centre below usable horizon');
   surfYaw=surfYawT=-aa.az;surfPitch=surfPitchT=aa.alt;
  }else if(view==='day-sky'||view==='twilight-sky'){
   if(!sky.last?.sun)throw Error('Solar ephemeris not ready');surfYaw=surfYawT=sky.last.sun.yaw+(view==='day-sky'?Math.PI/2:0);surfPitch=surfPitchT=view==='day-sky'?.27:.12;
  }else if(view==='sun'){
   if(!sky.last?.sun?.visible)throw Error('Sun below horizon');
   surfYaw=surfYawT=sky.last.sun.yaw;surfPitch=surfPitchT=sky.last.sun.pitch;
  }else{surfPitch=surfPitchT=-.08;}
  renderer.setPixelRatio(1);renderer.setSize(3840,2160,false);surfCamera.aspect=3840/2160;surfCamera.fov=58;surfCamera.updateProjectionMatrix();
  updateSurface(0);surfSkyCompute(cfg,simMs);updateSurfSky(cfg);renderSurfaceFrame();
  return {png:renderer.domElement.toDataURL('image/png'),surface:cfg.id,terrain:cfg.customTerrain?.source||cfg.realDem.source,terrainSite:cfg.customTerrain?.name||cfg.realDem.site,imageryCoverage:g.userData.customImagery||g.userData.surfaceAlbedo||null,referenceImagery:g.userData.referenceImagery||null,terrainCoordinates:cfg.customTerrain?[cfg.customTerrain.lat,cfg.customTerrain.lon]:[cfg.realDem.latitude,cfg.realDem.longitude],customSite:cfg.customTerrain?{spanM:cfg.customTerrain.patch.spanM,radiusM:cfg.customTerrain.patch.radiusM,baseElevationM:cfg.customTerrain.baseElevationM,spacingDegrees:cfg.customTerrain.spacingDegrees,nominalMPerPixel:cfg.customTerrain.patch.nominalMPerPixel||null,tileCount:cfg.customTerrain.patch.tileCount||null}:null,date:new Date(simMs).toISOString(),albedo:ground.material.map?.image?{width:ground.material.map.image.width,height:ground.material.map.image.height,source:g.userData.customImagery?.source||g.userData.surfaceAlbedo?.source||cfg.realDem.albedoSource||cfg.realDem.albedo||null}:null,sky:UniverseSurfSky.report(),camera:surfCamera.position.toArray(),grounded:surfGrounded,labels:hidden.length,probe:!!g.getObjectByName('Huygens probe (illustrative geometry)')};
 }finally{
  for(const [o,v] of hidden)o.visible=v;
  surfYaw=old.yaw;surfPitch=old.pitch;surfYawT=old.yawT;surfPitchT=old.pitchT;
  renderer.setPixelRatio(old.dpr);renderer.setSize(old.size.x,old.size.y,false);surfCamera.aspect=old.aspect;surfCamera.fov=old.fov;surfCamera.updateProjectionMatrix();
  updateSurface(0);
 }
};

/* The traveller sets the pace of every planet/moon entry and return:
   descSpeed divides every duration of the trip (approach flight, the
   layer-by-layer descent, the climb back to orbit), so going down and
   coming back are always animated flights at the chosen speed — never a
   cut, never a teleport. Set in the Surface panel or in the bar while
   standing on the surface; both controls stay in sync. */
var descSpeed=1;
function tripMul(){return (SETTINGS.flight>0?SETTINGS.flight:1)/descSpeed}
function showAtmoEntry(cfg,done){/* Atmosphere-entry animation removed everywhere (owner): land/teleport directly, no transit scene. */done();}
var surfReturnMode='solar',terrainEntryPending=false;
function enterAtmosphere(name,opts){
 /* FIX3 item 16 — ORBIT ONLY where there is no real ground DEM: a body
    without one never enters a surface here; the destination picker opens
    with orbit pre-selected instead. opts may carry a chosen landing spot
    {lat,lon,name}: it is applied after the surface activates (see
    activateSurface), once the preset terrain pass has run, so the chosen
    spot's real global-DEM ground is never overwritten by the preset DEM. */
 var _id=String(name).toLowerCase();
 if(!canLandOn(_id)){openDestinationPicker(simLocationId||'earth');destState.to=_id;destState.mode='orbit';updateDestinationFooter();return}
 /* No fake terrain (2026-12-10): the surface opens ONLY on the body's real
    DEM. Preload it here; if it fails — or the terrain module is missing —
    refuse the landing outright (destination picker, orbit pre-selected),
    never a flat or procedural substitute. */
 var key=_id, cfg=SURF[key]; if(!cfg||terrainEntryPending||(window.UniverseTransit&&UniverseTransit.active()))return;
 function unavailable(){terrainEntryPending=false;lcPending=false;lcAutoLaunch=false;pendingCustomSite=null;reportLoadIssue('Terrain data','surface unavailable — real terrain failed to load for '+cfg.name);openDestinationPicker(simLocationId||'earth');destState.to=_id;destState.mode='orbit';updateDestinationFooter();}
 if(!window.UniverseTerrain||!UniverseTerrain.load){unavailable();return;}
 terrainEntryPending=true;
 UniverseTerrain.load(cfg.id).then(function(dem){terrainEntryPending=false;if(!dem){unavailable();return;}beginAtmosphereEntry(cfg,opts);}).catch(unavailable);
}
function beginAtmosphereEntry(cfg,opts){
 var key=cfg.id;
 pendingCustomSite=(opts&&opts.lat!=null&&opts.lon!=null&&isFinite(opts.lat)&&isFinite(opts.lon)&&hasGlobalDem(key))?{lat:Math.max(-90,Math.min(90,opts.lat)),lon:((opts.lon+540)%360)-180,name:opts.name||(opts.lat.toFixed(2)+'°, '+opts.lon.toFixed(2)+'°')}:null;
 lastSurfKey=key; surfReturnMode=isSimulationEntry()?'launch':(mode==='surface'||mode==='launch')?'solar':mode; document.body.classList.add('entering');
 infoPanel.classList.remove('show'); sidePanel.classList.remove('show');
 var reg=REG[key];
 if(reg&&reg.obj&&!surfaceActive){following=null; syncFollowHud(); var r=visRadius(reg.obj); flyToObject(reg.obj,Math.max(r*1.18,r+0.35),false,tripMul(),true)}
 showAtmoEntry(cfg,function(){activateSurface(cfg)});
}
function buildSurfaceSights(cfg){
 /* Sights are real directions, not promises: a chip is offered only for a
    body that is actually above the horizon at this site and time, and it
    aims at the sky engine's live alt/az (not the config's static fallback
    yaw/pitch). Saturn from Huygens and Charon from Sputnik Planitia sit
    ~70 deg below the horizon, so they get no chip — aiming at them would
    point the camera at empty ground. A target the engine cannot compute
    keeps its static chip (fail-open); the sprite itself is still
    horizon-culled by surfSkyCompute, so nothing below the horizon can
    ever render.
    FIX3 item 16: the site chips (Falcon, rovers, lander, Huygens) point
    at objects that exist only at the preset site, so a chosen landing
    spot gets none of them — the sky chips (Sun, parent planet) are
    recomputed for the chosen spot through surfSite() and stay. Rebuilt
    on every custom landing, since the sky for the new spot differs. */
 var sg=document.getElementById('surfSights'); sg.innerHTML='';
 var mkSight=function(label,yaw,pitch){var b=document.createElement('button'); b.type='button'; b.className='chip'; b.textContent=label; b.onclick=function(){surfYawT=yaw; surfPitchT=pitch}; sg.appendChild(b)};
 var _skyTgt={earth:'earth',jupiter:'jupiter',saturn:'saturn',neptune:'neptune',uranus:'uranus',mars:'mars',charon:'charon',pluto:'pluto'};
 function _skyAA(target){try{var d=surfBodyDir(cfg.id,target,simMs);if(!d)return null;return surfAltAz(cfg.id,simMs,d)}catch(e){return null}}
 var _sunAA=_skyAA('sun');
 if(_sunAA){if(_sunAA.altDeg>-0.005)mkSight('☀ The Sun',-_sunAA.az,_sunAA.alt);}
 else mkSight('☀ The Sun',cfg.sunYaw,cfg.sunPitch);
 (cfg.skyBodies||[]).forEach(function(b){
  var tgt=_skyTgt[b.tex]||null;
  if(b.tex==='moon')tgt=(cfg.id==='mars')?'phobos':(cfg.id==='earth'?'moon':null);
  var aa=tgt?_skyAA(tgt):null;
  if(aa&&aa.altDeg<=-0.005)return; /* below the horizon from this site: no sight chip */
  if(aa)mkSight(b.label,-aa.az,aa.alt); else mkSight(b.label,b.yaw,b.pitch)});
 if(!cfg.customTerrain){
  if(cfg.id==='earth'){mkSight('🚀 Falcon 9 at LC-39A',Math.atan2(-EARTH_PAD.x,-EARTH_PAD.z),0.16); mkSight('🎯 Landing Zone',Math.atan2(-EARTH_LZ.x,-EARTH_LZ.z),0.05)}
  if(cfg.id==='mars'){mkSight('🤖 Perseverance',Math.atan2(-15,11),0.02); mkSight('🤖 Curiosity',Math.atan2(24,-18),0.02)}
  if(cfg.id==='moon'){mkSight('🛬 The lander',Math.atan2(-13,-9),0.02)}
  if(cfg.id==='titan'){mkSight('🛰 Huygens probe',Math.atan2(72,-38),0.02)}
 }
 mkSight('— The horizon',surfYawT,0.0);
}
/* Surface-group cache cap (session memory): surfCache previously
   retained every visited world's group for the whole session — DEM
   ground, tile shell, albedo/atlas-clone textures, props, sky. Keep
   Earth always (it holds the launch state) plus the current surface
   and the two most recent others; evict older groups on activate.
   Revisit rebuilds via buildSurfaceGroup + UniverseTerrain.apply +
   reapplyCustomLanding, exactly as a first visit. Disposal is
   shared-resource safe: borrowed sky globes live in surfScene (not
   the group) and are returned by skyReturnAll before activation;
   dotTex/skyMap are global, the micro-detail normalMap is a shared
   per-body cache, and HYG star-bin geometry is shared across sky
   instances — none of those are disposed. A group whose terrain
   apply is still in flight is never evicted. */
var surfCacheOrder=[],SURF_CACHE_KEEP=3;
function disposeSurfGroup(id,grp){
 grp.removeFromParent();
 var geos=new Set(),mats=new Set(),texs=new Set();
 var ownTex=function(t){if(t&&t!==dotTex&&t!==skyMap)texs.add(t);};
 ownTex(grp.userData.presetGround&&grp.userData.presetGround.map);
 ownTex(grp.userData.customImageryTexture);
 ownTex(grp.userData.presetAtlasTexture);
 grp.traverse(function(o){
  if(o.userData&&o.userData.isSurfStars)skyInstances.delete(o);
  var inStars=false;for(var q=o;q;q=q.parent)if(q.userData&&q.userData.isSurfStars){inStars=true;break;}
  if(o.geometry&&!inStars)geos.add(o.geometry);
  var ms=Array.isArray(o.material)?o.material:(o.material?[o.material]:[]);
  for(var i=0;i<ms.length;i++){var m=ms[i];if(!m||mats.has(m))continue;mats.add(m);
   ['map','alphaMap','emissiveMap','roughnessMap','metalnessMap','aoMap','bumpMap','displacementMap','lightMap'].forEach(function(k){ownTex(m[k]);});}
 });
 /* Budgeted dispose (item 2/15): evicted surface group
  * resources dispose over frames, not in the teleport frame. */
 if(typeof queueDisposeBatch==='function'){queueDisposeBatch([...geos]);queueDisposeBatch([...texs]);queueDisposeBatch([...mats]);}else{[...geos,...texs,...mats].forEach(r=>r?.dispose?.());}
}
function pruneSurfCache(){
 var ids=Object.keys(surfCache).filter(function(id){return id!=='earth';});
 if(ids.length<=SURF_CACHE_KEEP)return 0;
 ids.sort(function(a,b){return surfCacheOrder.indexOf(a)-surfCacheOrder.indexOf(b);});
 var evicted=0;
 for(var i=0;i<ids.length&&Object.keys(surfCache).filter(function(id){return id!=='earth';}).length>SURF_CACHE_KEEP;i++){
  var id=ids[i],grp=surfCache[id];
  if(!grp||(currentSurf&&currentSurf.id===id)||grp.userData.terrainPending)continue;
  disposeSurfGroup(id,grp);
  delete surfCache[id];
  surfCacheOrder=surfCacheOrder.filter(function(x){return x!==id;});
  evicted++;
 }
 return evicted;
}
function activateSurface(cfg){
 /* Staged surface teleport activation (deferred-crash item
  * 15): group build/attach, terrain apply, chrome/sights and
  * prune used to stack in one synchronous teleport frame.
  * Mobile runs one step per frame; surfaceActive is true
  * from step 1 and later steps abort if superseded.
  * Desktop/QA synchronous proven route. */
 var _surfStarted=false;
 var _surfSteps=[
 {name:'surface-attach',run(){
 _surfStarted=true;
 currentSurf=cfg; surfaceActive=true; camAnim=null; controls.enabled=false;surfSkyLastId=null;
 surfCacheOrder=surfCacheOrder.filter(function(x){return x!==cfg.id;});surfCacheOrder.push(cfg.id);
 /* FIX3 item 12 (unified) — clean slate: any meshes borrowed by a previous
    surface go back before this scene is cleared, or the clear would
    orphan them. */
 skyReturnAll();
 if(!surfCache[cfg.id])surfCache[cfg.id]=buildSurfaceGroup(cfg);
 while(surfScene.children.length)surfScene.remove(surfScene.children[0]);
 surfScene.add(surfCache[cfg.id]);
 /* FIX3 item 12 (unified) — borrow the real globe objects for this sky:
    the Sun and every sky body become the observatory's own meshes, in
    this scene, at true angular size (placed by surfSkyCompute). */
 var _sky=surfCache[cfg.id].userData.sky;
 if(_sky){
  /* FIX3 item 12 (unified) — layer 1 carries the borrowed globes: the
     surface camera renders it, and the surface Sun light (directional)
     lights it, while the hemisphere + ambient lights stay on layer 0. */
  if(surfCamera&&surfCamera.layers)surfCamera.layers.enable(1);
  if(_sky.sunLight&&_sky.sunLight.layers)_sky.sunLight.layers.set(0);
  var _sunObj=skyRealObj('sun');
  if(_sunObj){skyBorrowObj(_sunObj);_sky.sun=_sunObj;}
  (_sky.bodies||[]).forEach(function(b){
   var o=b.target?skyRealObj(b.target):null;
   if(o){skyBorrowObj(o);b.mesh=o;b.geoR=skyMeshGeoR(o,b.target);b.extF=(b.target==='saturn')?2.404:1;}
   else b.mesh=null;
  });
 }
 document.getElementById('jumpBtn').disabled=cfg.kind==='deck'||!surfaceGravity(cfg.id);var sourceEl=document.getElementById('surfDataSource');if(sourceEl)sourceEl.textContent='';
 }},
 {name:'surface-terrain',run(){
 if(window.UniverseTerrain){var _tgrp=surfCache[cfg.id];_tgrp.userData.terrainPending=true;UniverseTerrain.apply(THREE,cfg,_tgrp).then(function(ok){_tgrp.userData.terrainPending=false;
  /* Belt-and-braces (2026-12-10): apply() returns false when the real DEM
     did not land — the entry gate above should already have refused, but
     if the ground is not real, leave the surface rather than stand on it. */
  if(ok===false){reportLoadIssue('Terrain data','surface unavailable — real terrain failed to load for '+cfg.name);if(surfaceActive&&currentSurf===cfg){if(lcPending&&!qaMode)setLaunchAssetGate('error','Measured launch-site terrain unavailable.');lcPending=false;lcAutoLaunch=false;exitSurface();}return;}
  /* FIX3 item 16 — a spot chosen in the destination picker (or carried
     over from a previous visit) is applied only AFTER the preset terrain
     pass, which would otherwise overwrite the chosen ground with the
     preset site's DEM. */
  if(pendingCustomSite&&surfaceActive&&currentSurf===cfg){var _pc=pendingCustomSite;pendingCustomSite=null;landAtPlace({id:'custom',name:_pc.name,lat:_pc.lat,lon:_pc.lon},cfg.id);}
  else if(cfg.customTerrain&&!surfCache[cfg.id].userData.customTerrainApplied)reapplyCustomLanding(cfg);
  if(surfaceActive&&currentSurf===cfg&&lcPending&&cfg.id==='earth'){lcPending=false;beginLaunchAtPad();}
 }).catch(e=>{_tgrp.userData.terrainPending=false;console.warn('Measured terrain apply failed',e);if(surfaceActive&&currentSurf===cfg){lcPending=false;lcAutoLaunch=false;reportLoadIssue('Terrain data','surface unavailable — real terrain failed to load for '+cfg.name);exitSurface();}});}
 }},
 {name:'surface-chrome',run(){
 surfScene.background=new THREE.Color(cfg.sky); surfScene.fog=new THREE.Fog(cfg.fog,20,cfg.fogFar);
 document.body.classList.remove('entering'); document.body.classList.add('surfacing');
 surfPos.set(cfg.startX||0,0,cfg.startZ||0); /* FIX3 item 14: stand at the world's site when SURF sets startX/startZ (Titan: 50 m from the Huygens probe, facing it); origin otherwise. Custom landings (item 16) still reposition afterwards. */surfSimS=0;jumpHeight=0;jumpVelocity=0;surfGrounded=true;surfYaw=surfYawT=(cfg.startYaw==null?cfg.sunYaw+2.4:cfg.startYaw); surfPitch=surfPitchT=0.04;
 document.getElementById('surfTitle').textContent=cfg.name;
 document.body.classList.remove('surf-open'); var stg=document.getElementById('surfToggle'); if(stg){stg.textContent='Details ▾';stg.setAttribute('aria-expanded','false')}
 var gv=document.getElementById('surfGrav'); if(gv&&cfg.facts&&cfg.facts[0])gv.textContent='g = '+String(cfg.facts[0][1]).split(' —')[0];
 document.getElementById('surfSub').textContent='';
 var f=document.getElementById('surfFacts'); f.innerHTML='';
 cfg.facts.slice(0,0).forEach(function(p){var dv=document.createElement('div'); var dt=document.createElement('dt'); dt.textContent=p[0]; var dd=document.createElement('dd'); dd.textContent=p[1]; dv.appendChild(dt); dv.appendChild(dd); f.appendChild(dv)});
 var dl2=document.getElementById('surfDists'); dl2.innerHTML='';
 cfg.dists.slice(0,0).forEach(function(s){var li=document.createElement('li'); li.textContent=s; dl2.appendChild(li)});
 buildSurfaceSights(cfg);
 if(window.UniverseRealism)buildRealismBar(cfg);
 }},
 {name:'surface-finish',run(){
 surfFov=74; surfCamera.fov=74; surfCamera.updateProjectionMatrix();
 updateSurface(0);
 pruneSurfCache();
 }}];
 anticipateStaged('surface-teleport',_surfSteps,function(){return !_surfStarted||(surfaceActive&&currentSurf===cfg);});
}
/* Leaving a world is a flight, not a cut: the camera climbs, the atmosphere
   layers pass in reverse with a live altitude readout, the sky blackens —
   and only then are you back in orbit, with the camera flying out to the
   normal viewing distance. Before that flight, controls.target is re-anchored
   on the body's CURRENT position: after a surface visit it still holds the
   body's position from entry time, and the flight direction (camera minus
   target) would then cut straight through the body, so enforceBodyCollisions
   would hold the camera on the surface. */
var exitingSurface=false;
/* Before the exit flight: re-anchor controls.target on the body's CURRENT
   position (see the note above exitSurface) AND lift the camera out to just
   outside the body's surface if it is inside it. Starting the exit flight
   from inside means the first frame's collision segment starts inside the
   sphere, and resolveSegmentCollision then returns the surface point instead
   of the flight's next position on every frame — the flight never moves the
   camera. Lifting the camera out first makes the flight start outside the
   body, so it flies out normally. */
function prepExitFlight(reg){
 if(!reg||!reg.ud||!reg.ud.obj)return;
 reg.ud.obj.getWorldPosition(tmpV);
 controls.target.copy(tmpV);
 if(!solidBodies)buildSolidBodies();
 var r=0;
 for(var i=0;i<solidBodies.length;i++){if(solidBodies[i].name.toLowerCase()===reg.ud.name.toLowerCase()){r=solidBodies[i].r;break;}}
 if(!(r>0))r=visRadius(reg.ud.obj);
 var trig=Math.max(r*1.30,0.40)*1.05,off=camera.position.clone().sub(tmpV);
 if(off.lengthSq()<1e-8)off.set(0,1,0);
 if(off.length()<trig)camera.position.copy(tmpV).addScaledVector(off.normalize(),trig);
}
function restoreSurfMode(){if(mode==='surface'||mode==='launch'){mode=isSimulationEntry()?'launch':(surfReturnMode||'solar');document.querySelectorAll('.mode-btn').forEach(function(b){b.classList.toggle('active',b.dataset.mode===mode)});if(typeof syncModesLabel==='function')syncModesLabel();}}
function exitSurface(opts){
 if(!surfaceActive||exitingSurface)return;
 /* Continuous ascent (owner 2026-12-12): the 🚀 back-to-orbit button
    rises in the destination view from eye height at this site to the
    orbit distance the owner picked — no transit scene, no predefined
    distance, no teleport to an observatory viewpoint. */
 if(opts&&opts.continuous&&!launchActive&&!isSimulationEntry()&&canLandOn(currentSurf.id)){
  /* Observation: teleport back to the picked orbit — no ascent
     animation (owner 2026-12-14). Simulation keeps the climb below. */
  var cfgC=currentSurf;
  var pickedC=lastPickedOrbitKm[cfgC.id]||(typeof destState!=='undefined'&&destState.orbitKm)||UniverseRealism.orbitBounds(cfgC.id).defaultKm;
  skyReturnAll();
  surfaceActive=false;currentSurf=null;exitingSurface=false;
  document.body.classList.remove('surfacing','surf-open');
  controls.enabled=true;restoreSurfMode();simLocationId=cfgC.id;
  enterOrbit(cfgC.id,makeOrbitState(cfgC.id,pickedC).distanceKm,0);
  return;
 }
 exitingSurface=true;
 if(launchActive)exitLaunch();          // leaving the ground ends any launch in progress — HUD, sound and fog go with it
 var cfg=currentSurf, reg=REG[lastSurfKey];
 skyReturnAll();
 /* Clean exit (owner): no atmosphere-entry/climb animation in any
    mode — leave instantly, restore mode, inspect body if known. */
 surfaceActive=false;currentSurf=null;exitingSurface=false;
 document.body.classList.remove('surfacing','surf-open');
 document.getElementById('atmoEntry')?.classList.remove('show');
 controls.enabled=true;restoreSurfMode();
 if(reg&&reg.ud){prepExitFlight(reg);inspectObject(reg.ud,focusDist(reg.ud));}
}
/* ============ BODY COLLISION ============
   The camera must never pass through a world and come out the other side.
   One guard runs every frame in the orbital view: enforceBodyCollisions —
   a hard floor under every solid body (the Sun, the planets, the dwarf
   planets, all the moons): resolveSegmentCollision slides the camera
   along the surface instead of letting it pass through, so no globe can
   ever be flown through, whatever the controls target happens to be.
   NO AUTO-LAND (2026-12-10): the zoom-in atmosphere dive is DELETED —
   the dive function and its lowered zoom floor are gone entirely.
   Zooming close never descends; landing starts only from the Land
   button or the Surface list, and only on a body with real terrain
   (canLandOn). */
var diveTmp=new THREE.Vector3();
var solidBodies=null;
function buildSolidBodies(){
 solidBodies=[{obj:sun,r:6,name:'Sun'}];
 Object.keys(planetRecs).forEach(function(id){var rec=planetRecs[id]; solidBodies.push({obj:rec.mesh,r:rec.el.vr,name:rec.el.name})});
 moonRecs.forEach(function(mr){solidBodies.push({obj:mr.mesh,r:visRadius(mr.mesh),name:mr.mn.n})});
 /* No craft collision spheres (2026-12-10): the satellites are gone and the
    rovers ride inside Mars's own sphere. */
 solidBodies.push({obj:halleyMesh,r:0.42,name:"Halley's Comet"});
}
function enforceBodyCollisions(prevPos){
 if(!solidBodies)buildSolidBodies();
 var spheres=solidBodies.map(function(b){
  b.obj.getWorldPosition(diveTmp);
  return{center:[diveTmp.x,diveTmp.y,diveTmp.z],radius:b.r*1.04,name:b.name};});
 var prev=prevPos?[prevPos.x,prevPos.y,prevPos.z]:[camera.position.x,camera.position.y,camera.position.z];
 var next=[camera.position.x,camera.position.y,camera.position.z];
 if(window.UniverseRealism){
  var resolved=UniverseRealism.resolveSegmentCollision(prev,next,spheres);
  camera.position.set(resolved.position[0],resolved.position[1],resolved.position[2]);
 }else{
  spheres.forEach(function(b){
   var c=new THREE.Vector3(b.center[0],b.center[1],b.center[2]);
   var d=camera.position.distanceTo(c);
   if(d<b.radius){var dir=camera.position.clone().sub(c);if(dir.lengthSq()<1e-8)dir.set(0,1,0);
    camera.position.copy(c).addScaledVector(dir.normalize(),b.radius)}});
 }
}
function updateSurface(dt){
 if(!currentSurf)return;
 surfCache[currentSurf.id]?.userData.regionalTiles?.update?.(surfCamera);
 const terrainLOD=surfCache[currentSurf.id]?.userData.terrainTiles;
 terrainLOD?.setAtlas?.(skyRealObj(currentSurf.id)?.material?.map);
 syncRegisteredSurfaceAtlas(currentSurf);
 surfCache[currentSurf.id]?.userData.terrainTiles?.update?.(surfCamera);
 surfSimS+=dt; /* fix3 item 15 — accumulated surface sim-time, so a live drive can measure walk speed and jump hang time in sim-seconds: wall time is frame-rate dependent under SwiftShader (dt is clamped to 0.1 s/frame), so a 5 s wall walk is only ~0.5 sim-seconds there */
 var k=dampK(4.2,dt); surfYaw+=(surfYawT-surfYaw)*k; surfPitch+=(surfPitchT-surfPitch)*k;
 var gNum=surfaceGravity(currentSurf.id)||9.80665;
 var prevTerrY=surfHeight(currentSurf,surfPos.x,surfPos.z);
 if(walking&&!exitingSurface){/* FIX3 item 15 — stride and step-bob follow
    Froude similarity (UniverseHuman.jumpWalkComparison: comfortable walk
    speed scales as sqrt(g), step rate as sqrt(g), bob higher in low g), so
    the Moon walks slower and bouncier than Mars and both slower than
    Earth. The old formula scaled speed as (g0/g)^0.22 and clamped it to
    [0.45,1.15], which collapsed EVERY low-g world to the same 3.91 m/s,
    the same 12.4 rad/s bob and the same 0.144 m bob — Moon 1.62 felt
    byte-identical to Mars 3.7, Titan 1.35 and Europa 1.31. Earth is
    unchanged (gR=1 → 3.4 m/s, 10 rad/s, 0.09 m, exactly as before). */
  var gR=Math.sqrt(Math.max(0.003,gNum)/9.80665); /* Moon 0.406, Mars 0.615, Earth 1 */
  var sp=3.4*dt*gR; surfPos.x+=-Math.sin(surfYaw)*sp; surfPos.z+=-Math.cos(surfYaw)*sp; var L=surfPos.length(); if(L>230)surfPos.multiplyScalar(230/L);
  walkBobT=(walkBobT||0)+dt*(4+6*gR); walkBob=Math.sin(walkBobT)*0.09*Math.pow(9.80665/Math.max(0.003,gNum),0.25)}
 else walkBob=(walkBob||0)*Math.exp(-6.32*dt);
 if(!exitingSurface){
  var terrY=surfHeight(currentSurf,surfPos.x,surfPos.z);
  if(currentSurf.kind!=='deck'&&surfGrounded&&prevTerrY-terrY>0.4){
   /* Ground fell away: become airborne and fall under this body's gravity
      instead of snapping down or floating. */
   surfGrounded=false;jumpHeight=prevTerrY-terrY;jumpVelocity=0;
  }
  if(currentSurf.kind!=='deck'&&(!surfGrounded||jumpVelocity>0)){
   var step=window.UniverseRealism?UniverseRealism.jumpStep(gNum,jumpHeight,jumpVelocity,dt)
    :{h:Math.max(0,jumpHeight+jumpVelocity*dt-.5*gNum*dt*dt),v:jumpVelocity-gNum*dt,grounded:false};
   jumpHeight=step.h;jumpVelocity=step.v;surfGrounded=!!step.grounded;
   if(surfGrounded){jumpHeight=0;jumpVelocity=0}
  }
  var eyeY=terrY+1.7+(walkBob||0)+jumpHeight;
  if(window.UniverseRealism)eyeY=UniverseRealism.clampAltitude(terrY,eyeY);
  if(currentSurf.kind!=='deck'&&surfGrounded)eyeY=terrY+1.7+(walkBob||0); // grounded: the eye rides the surveyed terrain exactly — no stale jump offset can ever lift the camera off the ground it walks on
  surfCamera.position.set(surfPos.x,eyeY,surfPos.z);
 }
 surfCamera.rotation.order='YXZ'; surfCamera.rotation.y=surfYaw; surfCamera.rotation.x=surfPitch; surfCamera.rotation.z=0;
 var grp=surfCache[currentSurf.id];
 if(grp&&grp.userData.drift)grp.userData.drift.forEach(function(s,i){s.position.x+=dt*(0.6+(i%3)*0.3); if(s.position.x>380)s.position.x=-380});
 /* FIX3 — the sky dome is centred on the camera every frame, so it reads
    as an infinite sky however far you walk; outside a launch it is always
    visible (updateLaunchAltSky may hide it mid-launch, and this restores
    it the moment the launch is over). */
 if(grp&&grp.userData.sky&&grp.userData.sky.dome){grp.userData.sky.dome.position.copy(surfCamera.position);if(!launchActive)grp.userData.sky.dome.visible=true;}
 /* Package B, Phase 1 — keep the sky real for this place and sim time. */
 if(currentSurf)updateSurfSky(currentSurf);
}
var lookDrag=null;
/* Package C — the launch camera owns drag/zoom whenever it is not in
   ground mode; the surface look only runs in ground mode, so the two
   never fight over the same drag. */
function lcCamGround(){return !(window.UniverseLaunchCam&&window.UniverseLaunchCam.mode&&window.UniverseLaunchCam.mode()!=='ground');}
renderer.domElement.addEventListener('pointerdown',function(e){if(surfaceActive&&lcCamGround())lookDrag={x:e.clientX,y:e.clientY}});
window.addEventListener('pointermove',function(e){if(lookDrag&&surfaceActive){if(typeof launchActive!=='undefined'&&launchActive)lcUserLookT=performance.now(); surfYawT-=(e.clientX-lookDrag.x)*0.0046; surfPitchT=Math.max(-1.25,Math.min(1.35,surfPitchT-(e.clientY-lookDrag.y)*0.0046)); lookDrag={x:e.clientX,y:e.clientY}}});
/* zoom with your eyes on the ground: wheel / pinch narrows the surface
   camera's field of view, so you can lean in close on the Falcon, a rover,
   a lander — the close look the orbital zoom used to deny you */
var surfFov=74;
renderer.domElement.addEventListener('wheel',function(e){if(surfaceActive&&lcCamGround()){surfFov=Math.max(24,Math.min(90,surfFov+e.deltaY*0.03)); surfCamera.fov=surfFov; surfCamera.updateProjectionMatrix()}},{passive:true});
function destinationCameraControl(){
 const f=physicalTransfer||simOrbit;
 if(isObservation()&&(simOrbit||observerTransit)&&!surfaceActive)return observerCam;
 if(surfaceActive||!f||!(f.chase||f.cleanDragonChase||f.cabinView))return null;
 return f.cameraOrbit||(f.cameraOrbit={yaw:0,pitch:0,zoom:1});
}
function changeDestinationCameraZoom(factor){const c=destinationCameraControl();if(c)c.zoom=Math.max(.65,Math.min(20,c.zoom*factor));}
const dcPointers=new Map();let dcPinch=0;
renderer.domElement.addEventListener('pointerdown',e=>{if(!destinationCameraControl())return;dcPointers.set(e.pointerId,[e.clientX,e.clientY]);try{renderer.domElement.setPointerCapture(e.pointerId);}catch{}if(dcPointers.size===2){const [a,b]=dcPointers.values();dcPinch=Math.hypot(a[0]-b[0],a[1]-b[1]);}});
renderer.domElement.addEventListener('pointermove',e=>{const c=destinationCameraControl(),old=dcPointers.get(e.pointerId);if(!c||!old)return;dcPointers.set(e.pointerId,[e.clientX,e.clientY]);if(dcPointers.size===2){const [a,b]=dcPointers.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d>0&&dcPinch>0)changeDestinationCameraZoom(dcPinch/d);dcPinch=d;}else if(dcPointers.size===1){c.yaw=(c.yaw-(e.clientX-old[0])*.005)%(Math.PI*2);c.pitch=Math.max(-1.45,Math.min(1.45,c.pitch+(e.clientY-old[1])*.005)) /* owner: drag felt stuck — pitch was clamped at 69deg; yaw already wraps full 360 */;}});
for(const name of ['pointerup','pointercancel','lostpointercapture'])renderer.domElement.addEventListener(name,e=>{dcPointers.delete(e.pointerId);if(dcPointers.size<2)dcPinch=0;});
renderer.domElement.addEventListener('wheel',e=>{if(destinationCameraControl()){e.preventDefault();changeDestinationCameraZoom(Math.exp(e.deltaY*.001));}},{passive:false});
var pinchD=0;
renderer.domElement.addEventListener('touchmove',function(e){if(surfaceActive&&lcCamGround()&&e.touches.length===2){var dx=e.touches[0].clientX-e.touches[1].clientX,dy=e.touches[0].clientY-e.touches[1].clientY,d=Math.sqrt(dx*dx+dy*dy);
 if(pinchD>0){surfFov=Math.max(24,Math.min(90,surfFov+(pinchD-d)*0.05)); surfCamera.fov=surfFov; surfCamera.updateProjectionMatrix()}
 pinchD=d}},{passive:true});
renderer.domElement.addEventListener('touchend',function(){pinchD=0},{passive:true});
window.addEventListener('pointerup',function(){lookDrag=null});
document.getElementById('surfExit').onclick=function(){exitSurface({continuous:true});};
/* ===== Realism: observable vs simulation =====
   Observable (◎) = instant overview. Simulation = standing, travelling or
   orbiting: the destination picker lists moons, planets and other objects;
   travel uses current calculated positions where the app has them, the
   target grows by true angular diameter, and bodies without ground data
   are orbited at a user-chosen distance instead of landed on. */
var travelAnim=null, earthGlobalDem=null, physicalTransfer=null;
/* One rAF chain: voyage/orbit/descent steps used to run their own
   requestAnimationFrame chain beside the main loop — two callbacks per
   frame forever (orbit tick and landed preview never end), each free to
   land after the render that needed its update. Steps now register in
   this slot and animate() runs the pending step once per frame, before
   the render branch reads destinationView. travelAnim stays the truthy
   "a voyage/orbit/descent owns the view" flag its readers already use. */
var travelStep=null;
function queueTravelStep(cb){travelStep=cb;travelAnim=1}
function clearTravelStep(){travelStep=null;travelAnim=null}
var simLocationId='earth', simOrbit=null, destState={from:'earth',to:null,mode:'orbit',orbitKm:null,travel:'fly'};
/* Observation continuous observer (owner 2026-12-12): free viewpoint at an
   exact physical position; no fuel, no impact stops, no fake spacecraft. */
var observerTransit=null, observerCam={yaw:0,pitch:0,zoom:1};
function isObservation(){return window.UniverseEntry&&UniverseEntry.chosen==='observation'}
function isSimulationEntry(){return window.UniverseEntry&&UniverseEntry.chosen==='simulation'}
function observerExactKm(from){
 if(destinationView&&destinationView.observerKm&&(destinationView.id===from||simOrbit||observerTransit))return destinationView.observerKm.slice();
 var c=bodyPositionKm(from);if(!c)return null;
 var r=(simOrbit&&simOrbit.id===from)?simOrbit.orbitKm:(lastPickedOrbitKm[from]||UniverseRealism.orbitBounds(from).defaultKm);
 var dir=new THREE.Vector3(...c).negate();if(dir.lengthSq()<.1)dir.set(1,.4,.2);dir.normalize();
 return c.map((v,i)=>v+dir.toArray()[i]*r);
}
function surfaceGravity(id){
 var p=window.UniverseObserver?UniverseObserver.gravity(id,0):window.UniversePhysics?UniversePhysics.gravity(id,0):null;
 if(p)return p;
 var b=window.UniverseRealism&&UniverseRealism.BODIES[id];
 return b?b.gravity:null;
}
function moonOffsetKm(mr,ms){
 var id=mr.mn.n.toLowerCase(),measured=window.UniverseEphemeris?.get(id==='moon'?'spice-moon':id,ms);
 if(measured&&measured.length===3&&measured.every(Number.isFinite))return Array.from(measured);
 if(id==='moon')try{
  var gv=Astronomy.GeoVector('Moon',new Date(ms),false);
  var y=gv.y*CEPS+gv.z*SEPS,z=-gv.y*SEPS+gv.z*CEPS;
  return [gv.x*AU_KM,z*AU_KM,-y*AU_KM];
 }catch(e){}
 var angle=mr.phase+(ms-J2000)/86400000/mr.mn.per*Math.PI*2;
 return UScale.circularOffset(mr.mn.dist,angle,Math.asin(.18));
}
function addKm(a,b){return a&&b?a.map((n,i)=>n+b[i]):null;}
function bodyPositionKm(id,ms){
 ms=ms==null?simMs:ms;
 if(id==='sun')return[0,0,0];
 var rec=planetRecs[id];
 if(rec){var v=keplerAU(rec.el,(ms-J2000)/86400000);return[v.x*AU_KM,v.y*AU_KM,v.z*AU_KM]}
 var mr=moonRecs.find(function(x){return x.mn.n.toLowerCase()===id});
 if(mr)return addKm(bodyPositionKm(mr.mn.p,ms),moonOffsetKm(mr,ms));
 var cr=craftData(id);
 if(cr){
  var d=(ms-J2000)/86400000;
  if(cr.kind==='earth'){
   var sgpRec=SGP.recs[id];
   if(sgpRec&&typeof satellite!=='undefined'){
    try{var pv=satellite.propagate(sgpRec,new Date(ms));
     if(pv&&pv.position){var ep=bodyPositionKm('earth',ms);
      return[ep[0]+pv.position.x,ep[1]+pv.position.z,ep[2]-pv.position.y];}}catch(e){}
   }
   var ep2=bodyPositionKm('earth',ms),a=(d/(cr.perMin/1440))*Math.PI*2+(id==='hubble'?2.1:0);
   return addKm(ep2,UScale.circularOffset(cr.orbKm,a,Math.asin(.42)));
  }
  if(cr.kind==='l2'){var e3=bodyPositionKm('earth',ms),len=Math.hypot(e3[0],e3[1],e3[2])||1;
   return[e3[0]+e3[0]/len*1500000,e3[1]+e3[1]/len*1500000,e3[2]+e3[2]/len*1500000]}
  if(cr.kind==='sunorbit'){var pv2=keplerAU({a:cr.a,e:cr.e,I:8,L:40,lp:280,om:100,period:cr.period},d);
   return[pv2.x*AU_KM,pv2.y*AU_KM,pv2.z*AU_KM]}
  if(cr.kind==='jupiter'){var jp=bodyPositionKm('jupiter',ms),ja=(d/cr.per)*Math.PI*2;
   return addKm(jp,UScale.circularOffset(75692,ja,Math.asin(.33)))}
  if(cr.kind==='mars'||cr.kind==='marsorbit'){var mp=bodyPositionKm('mars',ms);
   if(cr.kind==='mars')return mp;
   var ma=((id==='maven'?1.9:id==='odyssey'?4.0:0)+(d/(cr.perH/24))*Math.PI*2);
   return addKm(mp,UScale.circularOffset(cr.orbKm,ma,Math.asin(.85)))}
  if(cr.kind==='cruise'){
   var p0=keplerAU(planetRecs.earth.el,(Date.parse(cr.launchDate)-J2000)/86400000);
   var targetEl=planetRecs[cr.target==='jupiterL4'?'jupiter':cr.target].el;
   var p1=keplerAU(targetEl,(Date.parse(cr.arrivalDate)-J2000)/86400000);
   var f=Math.max(0,Math.min(1,(ms-Date.parse(cr.launchDate))/(Date.parse(cr.arrivalDate)-Date.parse(cr.launchDate))));
   return[(p0.x+(p1.x-p0.x)*f)*AU_KM,(p0.y+(p1.y-p0.y)*f)*AU_KM,(p0.z+(p1.z-p0.z)*f)*AU_KM];
  }
  if(cr.kind==='escape'){var measured=voyagerVector(id,ms);if(measured)return measured;var au=craftAU(cr,d),dir=dirvOf(cr,ms);
   return[dir.x*au*AU_KM,dir.y*au*AU_KM,dir.z*au*AU_KM]}
 }
 if(id==='halley'){var hv=keplerAU(HALLEY,(ms-J2000)/86400000);return[hv.x*AU_KM,hv.y*AU_KM,hv.z*AU_KM]}
 return null;
}
function positionSource(id){
 if(id==='sun')return'origin';
 if(planetRecs[id])return'ephemeris';
 if(id==='moon')return'lunar vector';
 if(moonRecs.some(function(x){return x.mn.n.toLowerCase()===id}))
  return window.UniverseEphemeris&&UniverseEphemeris.get(id,simMs)?'cached ephemeris':'mean moon orbit';
 if(id==='iss'||id==='hubble')return SGP.recs[id]?'SGP4 TLE':'mean orbit';
 if(voyagerVector(id,simMs))return'NASA/JPL Horizons cached vector';
 if(craftData(id))return'calculated position (reference data — no 3D model)';
 return'mean separation';
}
function currentSeparation(from,to){
 var R=window.UniverseRealism,pf=bodyPositionKm(from),pt=bodyPositionKm(to);
 if(pf&&pt)return{km:R.separationKm(from,to,(function(){var o={};o[from]=pf;o[to]=pt;return o})()),
  source:positionSource(from)+' / '+positionSource(to),fromPos:pf,toPos:pt};
 return{km:R.separationKm(from,to),source:'mean separation',fromPos:pf,toPos:pt};
}
function buildRealismBar(cfg){
 var host=document.getElementById('surfPlaces');if(!host)return;host.innerHTML='';
 var R=window.UniverseRealism;if(!R)return;
 simLocationId=cfg.id;
 var targets=[{id:'sun'}];
 (cfg.skyBodies||[]).forEach(function(b){
  var id=b.targetId||{earth:'earth',jupiter:'jupiter',saturn:'saturn',neptune:'neptune',uranus:'uranus',mars:'mars',charon:'charon',pluto:'pluto'}[b.tex];
  if(id&&R.BODIES[id]&&id!==cfg.id)targets.push({id:id});});
 if(cfg.id==='earth')targets.push({id:'moon'});
 if(cfg.id==='moon')targets.push({id:'earth'});
 var parent=R.BODIES[cfg.id]&&R.BODIES[cfg.id].parent;
 if(parent&&parent!=='sun'&&parent!==cfg.id)targets.push({id:parent});
 var seen={};
 targets.forEach(function(t){if(seen[t.id]||t.id===cfg.id||!R.BODIES[t.id])return;seen[t.id]=1;
  var b=document.createElement('button');b.type='button';b.className='chip';
  var sep=currentSeparation(cfg.id,t.id);
  b.textContent='→ '+R.BODIES[t.id].name+(sep.km?' · '+fmtKm(sep.km):'');
  b.title='Travel to '+R.BODIES[t.id].name+' — '+sep.source+', no teleport';
  b.onclick=function(){startRealTravel(cfg.id,t.id)};host.appendChild(b)});
 /* FIX3 item 16 — FREE LANDING ANYWHERE on bodies with a global DEM
    (Earth, Moon, Mars): the named spots are shortcuts, and the lat/lon
    inputs land anywhere else on the same real global DEM — the ground,
    the walking height and the sky all follow the chosen spot. Bodies
    whose DEM is a single preset-site crop only (Mercury, Venus, Titan,
    …) get no spot picker here: landing away from their surveyed site
    would be illustrative ground, so they stay preset-site landings. */
 if(hasGlobalDem(cfg.id)){
  if(!FREE_LAND_SPOTS.earth&&R.PLACES){FREE_LAND_SPOTS.earth=R.PLACES.map(function(p){return {id:p.id,name:p.name,lat:p.lat,lon:p.lon,preset:p.id==='ksc'}});}
  var spots=FREE_LAND_SPOTS[cfg.id]||[];
  spots.forEach(function(p){var b=document.createElement('button');b.type='button';b.className='chip';
   b.textContent=(p.preset?'⌂ ':'📍 ')+p.name.split(',')[0];b.title=(p.preset?'Return to the preset site — ':'Land at ')+p.name+' ('+p.lat+', '+p.lon+')';
   b.onclick=function(){landAtPlace(p,cfg.id)};host.appendChild(b)});
  var lat=document.createElement('input');lat.type='number';lat.placeholder='lat';lat.style.width='64px';lat.setAttribute('aria-label','Latitude');lat.step='any';
  var lon=document.createElement('input');lon.type='number';lon.placeholder='lon';lon.style.width='64px';lon.setAttribute('aria-label','Longitude');lon.step='any';
  var go=document.createElement('button');go.type='button';go.className='chip';go.textContent='📍 Go';
  go.onclick=function(){var la=parseFloat(lat.value),lo=parseFloat(lon.value);
   if(isFinite(la)&&isFinite(lo))landAtPlace({id:'custom',name:la.toFixed(2)+'°, '+lo.toFixed(2)+'°',lat:Math.max(-90,Math.min(90,la)),lon:((lo+540)%360)-180},cfg.id)};
  host.appendChild(lat);host.appendChild(lon);host.appendChild(go);
 }
}
function destinationTexture(id){
 var hires={earth:1,moon:1,mercury:1,venus:1,mars:1,jupiter:1,saturn:1,uranus:1,neptune:1,
  io:1,europa:1,ganymede:1,callisto:1,mimas:1,enceladus:1,tethys:1,dione:1,rhea:1,iapetus:1,triton:1};
 if(hires[id])return'assets/tex/hires/'+(window.UniverseRuntime?UniverseRuntime.hiresTextureFile(id,{renderer:typeof renderer!=='undefined'?renderer:null}):id+'.jpg');
 /* fix3 catalogue audit: ONE real texture per body, used everywhere —
    the travel/orbit disc shows the body's real 2K map too. Ceres,
    Pluto, Titan, Charon, the Uranian moons, Phobos, Deimos and Proteus
    used to fall back to a flat colour disc here. Bodies with no real
    data anywhere (Haumea, Makemake, Eris, Amalthea, Nereid) keep the
    flat colour — that is the honest rendering for them. */
 if(typeof TEX!=='undefined'&&TEX[id])return TEX[id];
 return null;
}
function fmtOrbitPeriod(sec){
 if(sec==null)return'—';
 if(sec<7200)return(sec/60).toFixed(1)+' min';
 if(sec<172800)return(sec/3600).toFixed(1)+' h';
 if(sec<31557600)return(sec/86400).toFixed(1)+' d';
 return(sec/31557600).toFixed(1)+' yr';
}
function orbitReadoutText(id,state){
 return fmtKm(Math.max(0,state.altitudeKm))+' · '+
  (state.velocityKmS==null?'—':state.velocityKmS.toFixed(state.velocityKmS<1?3:2)+' km/s')+' · '+
  fmtOrbitPeriod(state.periodSec)+' · g '+(state.gravityMps2==null?'—':state.gravityMps2.toPrecision(3));
}
function syncOrbitInputs(range,num,state){
 range.min=Math.log10(state.minKm);range.max=Math.log10(state.maxKm);
 range.value=Math.log10(state.distanceKm);
 num.min=state.minKm;num.max=state.maxKm;
 num.value=state.distanceKm<10?state.distanceKm.toFixed(3):Math.round(state.distanceKm);
}
function dynamicsRadiusFor(id){
 var p=bodyPositionKm(id);if(!p)return null;
 var b=window.UniverseRealism.BODIES[id];
 if(b.dynamicsParent==='earth'||b.dynamicsParent==='mars'||b.dynamicsParent==='jupiter'){
  var parent=bodyPositionKm(b.dynamicsParent);
  if(parent)return Math.hypot(p[0]-parent[0],p[1]-parent[1],p[2]-parent[2]);
 }
 return Math.hypot(p[0],p[1],p[2]);
}
function makeOrbitState(id,km){
 return window.UniverseRealism.orbitState(id,km,{dynamicsRadiusKm:dynamicsRadiusFor(id)});
}

// Actual simulation destination camera: use the original authored geometry
// and materials, and evaluate the camera and target in kilometres. All
// rendering coordinates are eye-relative; a single frame scale is chosen
// from the target range. No CSS planet disc or navigation-size enlargement.
var destinationView=null,destinationScene=null,destinationCamera=null,destinationSun=null,destinationStars=null;
var destinationReturnModel=null,destinationReturnLoad=null,destinationLanderModel=null,destinationDragonX=null,destinationDragonXLoad=null;
let lastCockpitObservation=-Infinity,lastCockpitFlight=null;
async function prepareCleanDragon(progress){
 if(destinationReturnModel)return destinationReturnModel;
 if(!destinationReturnLoad){
  const started=performance.now();
  try{window.UniverseFlightRecorder?.event('capsule-visual',{state:'loading'},true);}catch(e){}
  destinationReturnLoad=(async()=>{
  const params=new URLSearchParams(location.search),candidate=params.has('destinationqa')&&params.get('dragonqa')==='extract';
  if(!await LunxAssets.approvedDragonExtract(candidate))throw Error('Verified original Dragon assembly unavailable');
  return LunxModel.loadPhysicalReturn(THREE,LunxAssets.DRAGON_SOURCE.isolated,progress);
 })().then(m=>{window.UniverseCinematic?.tuneVehicleSampling(renderer,m.group);destinationReturnModel=m;try{window.UniverseFlightRecorder?.event('capsule-visual',{state:'ready',loadMs:Math.round(performance.now()-started)},true);}catch(e){}return m;}).catch(e=>{try{window.UniverseFlightRecorder?.event('capsule-visual',{state:'failed',loadMs:Math.round(performance.now()-started),error:String(e?.message||e)},true);}catch(_){}throw e;}).finally(()=>destinationReturnLoad=null);
 }
 return destinationReturnLoad;
}
/* Capsule disappeared after separation (owner log 2026-12-16
 * 00:18Z, flight-fixes-1): capsule separation 288.6 s, orbit
 * handoff 290.6 s, departure burns 292.7 s — and no capsule.
 * The launch scene stops rendering at handoff; the destination
 * scene's capsule is a SEPARATE 53 MB model (destinationReturnModel)
 * that was only loaded by an async chase-button click AT handoff,
 * so the capsule was absent for the whole load, and a load failure
 * left it absent forever (retry sat in a hidden panel). Preload it
 * while idle on the pad / at ignition so it is ready before
 * separation, and make chase engagement retry instead of giving up. */
let capsulePreloadDeferred=false;
function preloadCapsuleVisual(reason){
 if(destinationReturnModel||destinationReturnLoad)return;
 if(typeof window!=='undefined'&&window.__lcContinueArmed===false)return;
 const dest=document.getElementById('lcMissionDestination')?.value;
 if(dest==='manual')return;
 const run=()=>{capsulePreloadDeferred=false;if(destinationReturnModel||destinationReturnLoad)return;
  /* Strict sequence: never overlap destination building. */
  if(typeof heavyWindow!=='undefined'&&heavyWindow&&!heavyWindow.acquire('capsule-preload')){capsulePreloadDeferred=true;setTimeout(()=>{capsulePreloadDeferred=false;preloadCapsuleVisual(reason);},2500);return;}
  try{window.UniverseFlightRecorder?.event('capsule-visual',{state:'preload',reason},true);}catch(e){}
  prepareCleanDragon().catch(()=>{}).finally(()=>{if(typeof heavyWindow!=='undefined')heavyWindow?.release('capsule-preload');if(typeof programSample==='function')programSample('capsule-preload');});};
 /* Pad tab-kill regression (owner log 2026-12-16 02:04Z,
  * return-button-2, iPhone): session died on the pad at 43 s with
  * capsule preload loading, texture queue 20 waiting, shader
  * warmup 3/15, 458 MiB referenced textures, fps 1. The pad
  * preload stacked a duplicate 53 MB capsule parse on top of the
  * gate queue/warmup at peak pad residency — a while ago (before
  * capsule-visible) the pad survived because no preload ran.
  * On mobile, defer the duplicate load until the texture queue
  * has drained AND shader warmup is complete while still on the
  * pad; if liftoff comes first, the centre-separation trigger
  * starts it as site/booster residency is evicting, still before
  * capsule separation, and ensureCapsuleChase retries at handoff.
  * Desktop preloads idle as before (proven capsule-visible-1).
  * No quality cut: same model, same textures, later start. */
 const mobile=!!window.UniverseRuntime?.report?.().mobile;
 if(mobile){
  /* Anticipation (owner mandate 2026-12-15): the separation
   * backstop itself was the kill point twice (239 s / 243 s,
   * warp 10,000x, duplicate parse stacked on separation). The
   * load now starts ONLY in a proven window — pad idle (queue
   * running==0; queued 19 are held jobs that never drain in
   * Simulation, warmup complete, visible) or the post-handoff
   * settle window — and the guard records why it deferred
   * before the failure point. Survival first; chase engages
   * when the model lands. */
  if(capsulePreloadDeferred){
   /* Deferred loop already running: with anticipation it owns the
    * settle window; without the module, legacy separation backstop. */
   if(reason==='separation'&&!window.UniverseAnticipate)run();
   return;
  }
  const decision=()=>{
   if(typeof heavyWindow!=='undefined'&&heavyWindow&&heavyWindow.busyWith('capsule-preload'))
    return {allow:false,reason:'defer-'+heavyWindow.holder()+'-building',level:'watch',retryMs:2500};
   if(window.UniverseAnticipate&&typeof anticipateState==='function'){
    const q=window.UniverseRuntime?.report?.().texturePromotions;
    const warm=(typeof lcSurf==='function'&&lcSurf()?.effectWarmup?.report?.())||{complete:false};
    /* Sample the watchdog fresh before starting: stale snapshot
     * said calm at pad-ready, pressure followed 1.3 s later. */
    try{anticipateSample(anticipateState({queue:q,warmup:warm}));}catch(e){}
    return UniverseAnticipate.heavyLoadDecision(anticipateState({
     queue:q,warmup:warm,
     phase:(typeof launchTelemetry!=='undefined'&&launchTelemetry&&launchTelemetry.phase)||(typeof physicalTransfer!=='undefined'&&physicalTransfer?'departure':'pad')
    }),'capsule');
   }
   /* Module unavailable: capsule-memory-2 behaviour, never worse. */
   const q=window.UniverseRuntime?.report?.().texturePromotions;
   const warm=(typeof lcSurf==='function'&&lcSurf()?.effectWarmup?.report?.())||null;
   const airborne=typeof launchState!=='undefined'&&launchState&&launchState.t>=0;
   const idle=!airborne&&(!q||(q.running||0)===0)&&(!warm||warm.complete)&&!document.hidden;
   return {allow:idle||reason==='separation',reason:idle?'proven-idle-window':'legacy-separation-backstop',retryMs:2500};
  };
  const first=decision();
  if(first.allow){run();return;}
  capsulePreloadDeferred=true;
  try{window.UniverseFlightRecorder?.event('capsule-visual',{state:'deferred',reason},true);}catch(e){}
  try{window.UniverseFlightRecorder?.event('anticipation',{action:'defer-capsule-load',reason:first.reason,level:first.level||null,trigger:reason},true);}catch(e){}
  const check=()=>{
   if(destinationReturnModel||destinationReturnLoad){capsulePreloadDeferred=false;return;}
   const d=decision();
   if(d.allow){try{window.UniverseFlightRecorder?.event('anticipation',{action:'capsule-load-window',reason:d.reason,trigger:reason},true);}catch(e){}run();return;}
   setTimeout(check,d.retryMs||2500);
  };
  setTimeout(check,first.retryMs||2500);
  return;
 }
 if(reason==='separation'){run();return;} /* desktop backstop: proven route */
 if(typeof requestIdleCallback==='function')requestIdleCallback(run,{timeout:4000});
 else setTimeout(run,1200);
}
function ensureCapsuleChase(f,btn,attempt=0){
 if(!f)return;
 f.capsuleChaseWanted=true;
 if(destinationReturnModel){f.chase=true;if(btn)btn.textContent='Return to observer';return;}
 /* Anticipation: handoff is a burst moment; on mobile do not
  * stack the duplicate parse on it. Wait for the settle window
  * (bounded retries, chase engages on arrival) instead of the
  * proven handoff/separation kill. */
 if(window.UniverseAnticipate&&typeof anticipateState==='function'&&window.UniverseRuntime?.report?.().mobile&&!destinationReturnLoad){
  const d=UniverseAnticipate.heavyLoadDecision(anticipateState({phase:'departure'}),'capsule');
  if(!d.allow&&attempt<24){
   try{window.UniverseFlightRecorder?.event('anticipation',{action:'defer-capsule-chase-load',reason:d.reason,level:d.level,attempt},true);}catch(e){}
   if(btn)btn.textContent='Dragon when safe…';
   setTimeout(()=>{if(physicalTransfer===f&&f.capsuleChaseWanted)ensureCapsuleChase(f,btn,attempt+1);},d.retryMs||2500);
   return;
  }
 }
 if(btn){btn.disabled=true;btn.textContent='Loading V60…';}
 prepareCleanDragon(p=>{if(btn&&physicalTransfer===f&&p.total)btn.textContent='V60 '+Math.round(100*p.done/p.total)+'%';})
  .then(()=>{if(physicalTransfer===f&&f.capsuleChaseWanted){f.chase=true;if(btn)btn.textContent='Return to observer';}})
  .catch(e=>{console.warn('Original orbital return model unavailable:',e.message);
   if(physicalTransfer===f&&f.capsuleChaseWanted&&attempt<3){if(btn)btn.textContent='Retrying Dragon…';setTimeout(()=>ensureCapsuleChase(f,btn,attempt+1),2000);}
   else if(btn&&physicalTransfer===f)btn.textContent='Retry original Dragon';})
  .finally(()=>{if(btn&&physicalTransfer===f)btn.disabled=false;});
}
async function prepareDragonX(progress){if(destinationDragonX)return destinationDragonX;if(!destinationDragonXLoad)destinationDragonXLoad=(async()=>{if(!await LunxAssets.approvedDragonExtract())throw Error('Verified original Dragon assembly unavailable');return LunxModel.loadDragonX(THREE,LunxAssets.DRAGON_SOURCE.isolated,progress);})().then(m=>{destinationDragonX=m;return m;}).finally(()=>destinationDragonXLoad=null);return destinationDragonXLoad;}
var destinationCloseTerrain=new Map(),destinationPhotoLoads=new Map();
var destinationMeshes=new Map(),destinationAtmospheres=new Map(),destinationRelief=new Map();
var destinationCacheCap=12,destinationPruneAt=0;
// Measured global relief in the same longitude/latitude UV frame as the global image.
async function prepareDestinationRelief(id){
 if(!['earth','moon','mars'].includes(id))return null;
 if(destinationRelief.has(id))return destinationRelief.get(id);
 /* Chunked relief build (deferred-crash item 4): the 720x360
  * DEM displacement + normals used to run as one synchronous
  * ~260k-vertex burst in the destination first frame. Same
  * geometry, same arithmetic order per vertex/face, built in
  * yielded chunks — and prebuilt at pad idle (below) so the
  * first destination frame normally finds it ready. */
 const promise=loadGlobalDem(id).then(async d=>{
  if(!d)throw Error('Measured global terrain unavailable: '+id);
  const src=skyRealObj(id),b=UniverseRealism.BODIES[id],base=skyMeshGeoR(src,id);
  const g=new THREE.SphereGeometry(base,720,360),p=g.attributes.position,uv=g.attributes.uv;
  const yieldFrame=()=>new Promise(r=>setTimeout(r,0));
  const chunked=window.UniverseAnticipate?.runChunked;
  const runChunks=async(total,fn)=>{if(chunked)await chunked(total,16384,fn,yieldFrame);else fn(0,total);};
  await runChunks(p.count,(start,end)=>{
   for(let i=start;i<end;i++){
    const lat=(uv.getY(i)-.5)*180,lon=uv.getX(i)*360-180,h=UniverseRealism.sampleGlobalDem(d,lat,lon);
    if(!Number.isFinite(h))throw Error('Invalid surveyed height');
    const v=new THREE.Vector3().fromBufferAttribute(p,i).normalize();
    const eq=b.equatorialRadiusKm||b.radiusKm,pol=b.polarRadiusKm||b.radiusKm;
    const r=1/Math.sqrt((v.x*v.x+v.z*v.z)/(eq*eq)+v.y*v.y/(pol*pol));
    v.multiplyScalar((r+(id==='earth'?Math.max(0,h):h)/1000)*base/b.radiusKm);
    p.setXYZ(i,v.x,v.y,v.z);
   }
  });
  p.needsUpdate=true;
  /* Chunked area-weighted normals (same accumulation
   * computeVertexNormals performs, face order preserved). */
  const index=g.index,normal=g.attributes.normal;
  for(let i=0;i<normal.count;i++)normal.setXYZ(i,0,0,0);
  const faceCount=index?index.count/3:0;
  if(faceCount){
   const a=new THREE.Vector3(),bb=new THREE.Vector3(),c=new THREE.Vector3(),cb=new THREE.Vector3(),ab=new THREE.Vector3();
   await runChunks(faceCount,(start,end)=>{
    for(let f=start;f<end;f++){
     const ia=index.getX(f*3),ib=index.getX(f*3+1),ic=index.getX(f*3+2);
     a.fromBufferAttribute(p,ia);bb.fromBufferAttribute(p,ib);c.fromBufferAttribute(p,ic);
     cb.subVectors(c,bb);ab.subVectors(a,bb);cb.cross(ab);
     for(const ix of [ia,ib,ic])normal.setXYZ(ix,normal.getX(ix)+cb.x,normal.getY(ix)+cb.y,normal.getZ(ix)+cb.z);
    }
   });
   await runChunks(normal.count,(start,end)=>{
    const v=new THREE.Vector3();
    for(let i=start;i<end;i++){v.fromBufferAttribute(normal,i).normalize();normal.setXYZ(i,v.x,v.y,v.z);}
   });
  }else g.computeVertexNormals();
  normal.needsUpdate=true;
  let maxR=0;
  await runChunks(p.count,(start,end)=>{
   for(let i=start;i<end;i++){const r=Math.hypot(p.getX(i),p.getY(i),p.getZ(i));if(r>maxR)maxR=r;}
  });
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0,0),maxR);
  try{window.UniverseFlightRecorder?.event('destination-relief',{id,chunked:true,vertices:p.count},true);}catch(e){}
  return {geometry:g,source:d.source||id+' global surveyed DEM',width:d.width,height:d.height};
 }).catch(e=>{destinationRelief.delete(id);console.warn(e.message);return null});
 destinationRelief.set(id,promise);return promise;
}
var destinationTerrainReady=new Map();
// The orbital camera has its own range, unlike the catalogue camera. Load
// the real high-res target imagery against that range, not catalogue LOD.
// One locally archived satellite-derived cloud atlas, loaded on demand
// and reused across destination and continuous Earth scenes. Never fetch
// contemporary weather as if it belonged to arbitrary simulation epochs.
let cloudAtlasPromise=null,cloudAtlasRetryAt=0,cloudAtlasState={status:'base 2K',width:2048,source:'archived Solar System Scope cloud map'};
function prepareEarthCloudAtlas(){
 if(cloudAtlasPromise)return cloudAtlasPromise;
 if(performance.now()<cloudAtlasRetryAt)return Promise.resolve(null);
 cloudAtlasPromise=(async()=>{
  try{
   const response=await fetch('assets/tex/hires/earth-clouds.json');if(!response.ok)throw Error('Archived cloud atlas not yet installed');
   const meta=await response.json();
   const limit=window.UniverseRuntime?UniverseRuntime.effectiveTextureLimit({renderer}):Math.min(renderer.capabilities?.maxTextureSize||8192,/iPhone|iPad|Android/i.test(navigator.userAgent)?4096:8192),item=meta.images?.[limit>=8192?'8192':'4096'];if(!item||item.width>limit)throw Error('Device cloud texture limit');
   const tex=await UniverseRuntime.queueTexture(()=>new Promise((ok,bad)=>loader.load('assets/tex/hires/'+item.file,ok,undefined,bad)),UniverseRuntime.BASE_TEX_PRIORITY.approach);
   if(tex.image.width!==item.width||tex.image.height!==item.height){tex.dispose();throw Error('Incorrect cloud dimensions');}
   tex.colorSpace=THREE.NoColorSpace;tex.anisotropy=governorAnisotropy(16);tex.needsUpdate=true;
   const cloud=planetRecs.earth?.clouds,mat=cloud?.material;if(mat){await new Promise(function(done){window.UniverseQueueTextureUpload(tex,function(){var old=mat.alphaMap;mat.alphaMap=tex;mat.needsUpdate=true;cloud.visible=true;if(old&&old!==tex)old.dispose();done();});});}
   // Existing destination clones share the material but have their own visibility.
   const rec=destinationMeshes.get('earth');if(rec){rec.mesh.traverse(o=>{if(o.isMesh&&o.material===mat)o.visible=true;});}
   cloudAtlasState={status:'archived satellite-derived',width:item.width,height:item.height,source:meta.attribution,retrievedAt:meta.retrievedAt,httpLastModified:meta.httpLastModified,weatherPolicy:meta.weatherPolicy};
   return tex;
  }catch(e){cloudAtlasRetryAt=performance.now()+60000;cloudAtlasPromise=null;cloudAtlasState={...cloudAtlasState,status:'base 2K; high-resolution archive unavailable'};return null;}
 })();return cloudAtlasPromise;
}
window.UniverseCloudAtlas={prepare:prepareEarthCloudAtlas,report:()=>{const mat=planetRecs.earth?.clouds?.material,rec=destinationMeshes.get('earth');let destinationWidth=0,destinationVisible=false;if(rec)rec.mesh.traverse(o=>{if(o.isMesh&&o.material===mat){destinationWidth=o.material.alphaMap?.image?.width||0;destinationVisible=o.visible;}});return {...cloudAtlasState,actualWidth:mat?.alphaMap?.image?.width||0,destinationWidth,destinationVisible};}};
let destinationDetail=null,destinationDetailManifest=null;
function releaseDestinationDetail(){const d=destinationDetail;if(!d)return;destinationDetail=null;if(d.rec.mesh.material===d.material)d.rec.mesh.material=d.rec.src.material;d.material?.dispose();d.texture?.dispose();}
function prepareDestinationDetail(id,rangeKm){
 const b=UniverseRealism.BODIES[id],rec=destinationMeshes.get(id);if(!b||!rec?.mesh.isMesh||Array.isArray(rec.src.material)||rangeKm-b.radiusKm>2500)return Promise.resolve(false);
 /* Quality guard: the destination body's base map may be evicted or
    still held in the planet queue (Simulation-first entry, pad
    eviction) — the observatory band poller cannot see this approach,
    so trigger the approach-priority restore here and stream the
    hires detail in parallel instead of bailing on the missing map
    and leaving a neutral-colour disc for the whole approach. */
 window.UniverseBaseTextures?.trigger(id);
 if(destinationDetail?.id===id){if(!destinationDetail.retryAt||performance.now()<destinationDetail.retryAt)return destinationDetail.promise;releaseDestinationDetail();}
 releaseDestinationDetail();const d={id,rec,texture:null,material:null,promise:null};destinationDetail=d;
 d.promise=(async()=>{
  try{if(!destinationDetailManifest)destinationDetailManifest=fetch('assets/tex/hires/manifest.json').then(r=>{if(!r.ok)throw Error('High resolution manifest unavailable');return r.json();}).catch(e=>{destinationDetailManifest=null;throw e;});
   const manifest=await destinationDetailManifest,item=manifest[id];if(!item){d.retryAt=performance.now()+30000;return false;}
   const tier=window.UniverseRuntime?UniverseRuntime.selectTextureTier(item,{renderer}):{...item,limit:Math.min(renderer.capabilities?.maxTextureSize||8192,/iPhone|iPad|Android/i.test(navigator.userAgent)?4096:8192)},limit=tier.limit;
   if(rec.src.material.map?.image?.width>=Math.min(limit,tier.width))return true;
   let tex=await UniverseRuntime.queueTexture(()=>new Promise((ok,bad)=>loader.load('assets/tex/hires/'+tier.file,ok,undefined,bad)),UniverseRuntime.BASE_TEX_PRIORITY.approach);
   if(destinationDetail!==d){tex.dispose();return false;}
   if(tex.image.width>limit){const c=document.createElement('canvas');c.width=limit;c.height=Math.round(tex.image.height*limit/tex.image.width);c.getContext('2d').drawImage(tex.image,0,0,c.width,c.height);tex.dispose();tex=new THREE.CanvasTexture(c);}
   const baseMap=rec.src.material.map;tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=baseMap?baseMap.flipY:true;if(baseMap){tex.offset.copy(baseMap.offset);tex.repeat.copy(baseMap.repeat);tex.center.copy(baseMap.center);tex.rotation=baseMap.rotation;tex.wrapS=baseMap.wrapS;tex.wrapT=baseMap.wrapT;}tex.anisotropy=governorAnisotropy(16);tex.needsUpdate=true;
   d.texture=tex;d.material=rec.src.material.clone();d.material.map=tex;d.material.color.set(0xffffff);d.material.needsUpdate=true;await new Promise(function(done){window.UniverseQueueTextureUpload(tex,function(){if(destinationDetail===d)rec.mesh.material=d.material;done();});});return true;
  }catch(e){d.retryAt=performance.now()+15000;console.warn('Orbital high resolution texture unavailable',e.message);return false;}
 })();return d.promise;
}
function destinationObject(id){
 var cached=destinationMeshes.get(id);
 if(cached){cached.lastUsed=performance.now();maybePruneDestinationCaches(cached.lastUsed);return cached;}
 var cr=craftRecs[id];if(cr&&cr.dataOnly)return null;var src=cr?cr.grp:skyRealObj(id);
 if(!src)return null;
 // Copy only drawable geometry, retaining shared real textures/materials.
 // Avoid Object3D.clone's circular registry userData; no locator sprites.
 function copy(o,root){
  // Local DEM tile shells are camera-LOD specific and cannot be copied into a
  // rendezvous camera. Their old local transform produced floating Earth facets.
  if(o.isSprite||o.userData?.isSiteTag||o.userData?.isGlobeDemShell||o.userData?.atmoShell||/^Surveyed DEM tile shell|^DEM tile /i.test(o.name)||o.material?.colorWrite===false)return null;
  var m=o.isMesh?new THREE.Mesh(o.geometry,o.material):o.isGroup?new THREE.Group():new THREE.Object3D();
  if(!root){m.position.copy(o.position);m.quaternion.copy(o.quaternion);m.scale.copy(o.scale);m.visible=o.visible;}
  m.name=o.name;m.renderOrder=o.renderOrder;m.frustumCulled=o.frustumCulled;
  for(const ch of o.children){var c=copy(ch,false);if(c)m.add(c);}
  return m;
 }
 var mesh=copy(src,true),B=window.UniverseRealism.BODIES[id];
 if(!mesh||!B)return null;
 var ratio=cr?(CRAFT_SIZE_M[id]||2*B.radiusKm*1000)/1000/(cr.grp.userData.baseWidth||4):B.radiusKm/skyMeshGeoR(src,id);

 var rec={mesh,src,ratio,id,craft:!!cr,lastUsed:performance.now()};
 destinationScene.add(mesh);destinationMeshes.set(id,rec);maybePruneDestinationCaches(rec.lastUsed);return rec;
}
// Destination cache cap (session memory): destinationMeshes/Atmospheres/
// Relief previously retained every body ever drawn for the whole session.
// Relief geometry alone is a 720x360 sphere (~14 MiB CPU+GPU per body).
// Keep the current target plus recently drawn bodies; evict stale LRU
// records only, so the live drawn set (touched every frame by
// renderDestinationFrame) can never thrash rebuilds. Eviction disposes
// ONLY owned clones — relief geometry, atmosphere mesh/material/lookup,
// close-terrain patches, the detail clone — never the shared source
// geometry/material the mesh copy borrows. Revisit rebuilds through
// destinationObject's copy() path and prepareDestinationRelief.
function evictDestination(id){
 var qd=typeof queueDispose==='function'?queueDispose:function(r){r?.dispose?.();};
 var rec=destinationMeshes.get(id);if(!rec)return false;
 if(destinationDetail&&destinationDetail.id===id)releaseDestinationDetail();
 rec.mesh.removeFromParent();destinationMeshes.delete(id);
 var atmo=destinationAtmospheres.get(id);
 if(atmo){atmo.mesh.removeFromParent();qd(atmo.mesh.geometry);qd(atmo.mesh.material.uniforms?.opticalDepth?.value);qd(atmo.mesh.material);destinationAtmospheres.delete(id);if(typeof destinationPrebuilt!=='undefined')destinationPrebuilt.delete(id);}
 var terrain=destinationTerrainReady.get(id);
 if(terrain){qd(terrain.geometry);destinationTerrainReady.delete(id);}
 destinationRelief.delete(id);
 for(var entry of [...destinationCloseTerrain])if(entry[1].id===id){entry[1].dispose?.();destinationCloseTerrain.delete(entry[0]);}
 return true;
}
function pruneDestinationCaches(now){
 if(destinationMeshes.size<=destinationCacheCap)return 0;
 var current=destinationView?destinationView.id:null,evicted=0;
 var stale=[...destinationMeshes.values()]
  .filter(r=>r.id!==current&&now-(r.lastUsed||0)>20000
   &&!(destinationRelief.has(r.id)&&!destinationTerrainReady.has(r.id)) // relief load in flight
   &&!destinationPhotoLoads.has('photo-'+r.id)) // photo patch load in flight
  .sort((a,b)=>(a.lastUsed||0)-(b.lastUsed||0));
 for(var r of stale){if(destinationMeshes.size<=destinationCacheCap)break;if(evictDestination(r.id))evicted++;}
 return evicted;
}
function maybePruneDestinationCaches(now){
 if(now-destinationPruneAt<5000)return;
 destinationPruneAt=now;pruneDestinationCaches(now);
}
// One body-fixed orientation for terrain coordinates, surface observers,
// planetary imagery and spacecraft flight. Current spin model is approximate;
// do not present it as an IAU/SPICE orientation kernel.
function canonicalBodyOrientation(id,ms=simMs){
 const d=(ms-J2000)/86400000,rec=planetRecs[id],mr=moonRecs.find(x=>x.mn.n.toLowerCase()===id);
 if(id==='sun')return new THREE.Quaternion().setFromEuler(new THREE.Euler(0,d*.09,0));
 if(!rec&&!mr)return null;
 // Reuse the existing surface astronomical basis for registered bodies.
 // Sphere UV longitude zero is +X, north +Y, east -Z.
 const basis=(id==='earth'||SURF_SPIN[id])?surfBasis(id,ms):null;
 if(basis){const app=v=>new THREE.Vector3(v[0],-v[1]*SEPS+v[2]*CEPS,-v[1]*CEPS-v[2]*SEPS);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(app(basis.X),app(basis.Z),app(basis.Y).negate()));}
 const theta=rec?d*24/rec.el.rotH*Math.PI*2:d*(id==='moon'?Math.PI*2/27.3217:.5);
 return new THREE.Quaternion().setFromEuler(new THREE.Euler(0,theta,(rec?.el.tilt||0)*D2R));
}
function canonicalBodyOmega(id,ms){
 const q0=canonicalBodyOrientation(id,ms-500),q1=canonicalBodyOrientation(id,ms+500);if(!q0||!q1)return [0,0,0];
 const delta=q1.multiply(q0.invert());if(delta.w<0){delta.x*=-1;delta.y*=-1;delta.z*=-1;delta.w*=-1;}
 const len=Math.hypot(delta.x,delta.y,delta.z);return len<1e-15?[0,0,0]:[delta.x,delta.y,delta.z].map(x=>2*Math.atan2(len,delta.w)*x/len);
}
function setDestinationView(id,rangeKm,offset,observerKm){
 var b=window.UniverseRealism.BODIES[id];
 if(!b)return;
 var range=observerKm?Math.max(rangeKm,1e-7):Math.max(rangeKm,b.radiusKm*1.001,1e-7);
 var target=physicalBody(id,simMs)?.map(v=>v/1000);
 if(!target)return;
 var dir=offset?new THREE.Vector3(...offset).normalize():new THREE.Vector3(...target).negate().normalize();
 if(dir.lengthSq()<.1)dir.set(1,.35,.3).normalize();
 destinationView={id,rangeKm:range,offset:dir.toArray(),observerKm:observerKm||target.map((v,i)=>v+dir.toArray()[i]*range)};
}
function orbitDestinationDirection(st){
 var axis=new THREE.Vector3(...st.initialOffset);
 // A rendezvous offset is not a fictitious orbit around a small probe.
 if(!st.rendezvous)axis.applyAxisAngle(new THREE.Vector3(...(st.orbitNormal||[0,1,0])),st.angle);
 return axis.toArray();
}
function ensureDestinationScene(){
 if(!destinationScene){
  destinationScene=new THREE.Scene();destinationScene.background=new THREE.Color(0x01020a);
  destinationCamera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.0001,24000);
  destinationSun=new THREE.DirectionalLight(0xffffff,3.2);destinationScene.add(destinationSun,destinationSun.target);
  // A small exposure floor for the existing stylized metallic craft models.
  destinationScene.add(new THREE.AmbientLight(0xffffff,.12));
 }
 return destinationScene;
}
/* Pad-idle destination prebuild (deferred-crash item 4):
 * destination scene/body copies, relief DEM (chunked),
 * atmosphere and shader compile happen in staged idle steps
 * on the pad — gated by the anticipation heavy-load decision
 * — instead of stacking into the handoff first frame.
 * Earth (parking) plus the selected mission destination. */
var destinationPrebuilt=new Set(),destinationPrebuildAttempts=0;
function destinationPrecompileReport(state,extra){
 var rep=Object.assign({state:state,prebuilt:[...destinationPrebuilt],
  programs:(typeof renderer!=='undefined'&&renderer.info?.programs)?renderer.info.programs.length:null,
  attempts:destinationPrebuildAttempts},extra||{});
 try{window.__destinationPrecompile=rep;}catch(e){}
 try{window.UniverseFlightRecorder?.event('destination-precompile',rep,true);}catch(e){}
 return rep;
}
function prebuildDestinationAtPadIdle(){
 if(qaMode||!launchActive)return false;
 var dest=document.getElementById('lcMissionDestination')?.value;
 /* Needed-only: Earth parking + chosen destination, nothing
  * speculative; a pad destination change re-enters here and
  * prebuilds exactly the newly chosen body. */
 var ids=(window.UniverseAnticipate&&UniverseAnticipate.destinationPrebuildIds)
  ?UniverseAnticipate.destinationPrebuildIds(dest,[...destinationPrebuilt],Object.keys(window.UniverseRealism?.BODIES||{}))
  :[...new Set(['earth',dest].filter(id=>id&&id!=='manual'&&window.UniverseRealism?.BODIES[id]))].filter(id=>!destinationPrebuilt.has(id));
 if(!ids.length){destinationPrecompileReport('ready');return true;}
 if(window.UniverseAnticipate&&typeof anticipateState==='function'&&window.UniverseRuntime?.report?.().mobile){
  /* Fresh sample, calm/watch only, queue truly idle, warmup
   * known+complete. Retry while still on the pad — never
   * abandon after N attempts (owner log: destination first
   * frame compiled 198->240 programs and died). */
  var warm=(typeof lcSurf==='function'&&lcSurf()?.effectWarmup?.report?.())||{complete:false};
  var q=window.UniverseRuntime?.report?.().texturePromotions;
  try{anticipateSample(anticipateState({phase:'pad',queue:q,warmup:warm}));}catch(e){}
  var d=UniverseAnticipate.heavyLoadDecision(anticipateState({phase:'pad',queue:q,warmup:warm}),'compile');
  if(!d.allow){
   destinationPrebuildAttempts++;
   destinationPrecompileReport('deferred',{reason:d.reason,ids:ids});
   setTimeout(function(){if(launchActive&&!(typeof launchState!=='undefined'&&launchState&&launchState.t>=0))prebuildDestinationAtPadIdle();},d.retryMs||2500);
   return false;
  }
 }
 /* Strict sequence: capsule preload and destination building
  * never overlap (anticipate-6 overlap starved compile ~100 s). */
 if(destinationReturnLoad||(heavyWindow&&heavyWindow.busyWith('destination-building'))){
  destinationPrebuildAttempts++;
  destinationPrecompileReport('deferred',{reason:'defer-capsule-preload-building',ids:ids});
  setTimeout(function(){if(launchActive&&!(typeof launchState!=='undefined'&&launchState&&launchState.t>=0))prebuildDestinationAtPadIdle();},2500);
  return false;
 }
 if(heavyWindow)heavyWindow.acquire('destination-building');
 var programsBefore=renderer.info?.programs?.length??null;
 var buildStartedAt=performance.now();
 destinationPrecompileReport('building',{ids:ids,programsBefore:programsBefore});
 var steps=[{name:'destination-scene',run(){
   ensureDestinationScene();
   if(!destinationStars&&typeof realStars!=='undefined'&&realStars){destinationStars=makeSimulationSky();orientAppSky(destinationStars,new THREE.Vector3());destinationScene.add(destinationStars);}
 }}];
 for(const id of ids){
  steps.push({name:'destination-object-'+id,run(){
   var rec=destinationObject(id);if(rec)rec.mesh.visible=false;
  }});
  steps.push({name:'destination-relief-'+id,run(){
   if(['earth','moon','mars'].includes(id))prepareDestinationRelief(id).then(t=>{if(t)destinationTerrainReady.set(id,t);});
  }});
  steps.push({name:'destination-atmosphere-'+id,run(){
   var b=UniverseRealism.BODIES[id];
   if(window.UniversePhysicalAtmosphere?.profiles[id]&&!destinationAtmospheres.has(id)){
    var atmo=UniversePhysicalAtmosphere.attach(THREE,destinationScene,new THREE.Vector3(),{id:id,radiusKm:b.radiusKm,unitsPerKm:1,centered:true});
    if(atmo){atmo.key=id;atmo.mesh.visible=false;destinationAtmospheres.set(id,atmo);}
   }
  }});
 }
 /* Detail + cloud BEFORE compile, so their programs are in the
  * precompile set — not first-compiled at activation. */
 steps.push({name:'destination-detail',run(){
  for(const id of ids){
   var b=UniverseRealism.BODIES[id];
   if(['earth','moon','mars'].includes(id))prepareDestinationDetail(id,b.radiusKm+400);
  }
  if(ids.includes('earth'))prepareEarthCloudAtlas();
 }});
 /* Budgeted compile of EVERY destination object (bodies,
  * relief, detail, cloud, atmosphere, stars): collect meshes,
  * compile at most 4 objects per staged frame in pad calm so
  * handoff first frame compiles ~zero new programs. Relief/
  * detail are async: wait (bounded) for them before compiling. */
 steps.push({name:'destination-compile',run(){
  /* Needed-only compile (program residency): objects for the
   * chosen ids + stars + Earth cloud only — never every body
   * ever copied into the destination scene — deduped by
   * program key so identical variants compile once. Relief
   * still building no longer blocks the whole compile for
   * ~100 s (anticipate-6: hidden-tab throttling + capsule
   * overlap): ready objects compile in staged chunks now,
   * progress is recorded while relief finishes, and the
   * relief mesh compiles in its own chunk when it lands.
   * The heavy window is held until ready, so capsule preload
   * cannot stack on top. */
  var compiledKeys=new Set(),objectsCompiled=0,reliefWaitStarted=performance.now(),lastProgressAt=0;
  function neededObjects(){
   var objects=[];
   var add=function(o){if(o&&o.material&&o.geometry&&!objects.includes(o))objects.push(o);};
   if(destinationStars)destinationStars.traverse(add);
   for(const id of ids){
    var rec=destinationMeshes.get(id);if(rec)rec.mesh.traverse(add);
    var atmo=destinationAtmospheres.get(id);if(atmo)add(atmo.mesh);
    var t=destinationTerrainReady.get(id);if(t&&t.mesh)add(t.mesh);
   }
   if(ids.includes('earth')&&typeof planetRecs!=='undefined'&&planetRecs.earth?.clouds)add(planetRecs.earth.clouds);
   return objects;
  }
  function compileChunk(objects,label,done){
   var fresh=[];
   for(const obj of objects){
    var mats=Array.isArray(obj.material)?obj.material:[obj.material];
    var key=mats.map(function(m){return window.UniverseRuntime?.shaderProgramKey?UniverseRuntime.shaderProgramKey(obj,m):m.type;}).join('+');
    if(compiledKeys.has(key))continue;
    compiledKeys.add(key);fresh.push(obj);
   }
   var compileSteps=[];
   for(var i=0;i<fresh.length;i+=4){
    (function(chunk,idx){compileSteps.push({name:label+'-chunk-'+idx,run(){
     for(const obj of chunk){try{
      if(renderer.compileAsync&&renderer.getContext?.()?.getExtension?.('KHR_parallel_shader_compile'))renderer.compileAsync(obj,destinationCamera,destinationScene).catch(()=>{});
      else if(renderer.compile)renderer.compile(obj,destinationCamera,destinationScene);
      objectsCompiled++;
     }catch(e){}}
     programSample('destination-compile');
    }});})(fresh.slice(i,i+4),i/4);
   }
   compileSteps.push({name:label+'-done',run(){if(done)done();}});
   anticipateStaged('destination-precompile',compileSteps,()=>launchActive);
  }
  function finish(reliefLate){
   for(const id of ids)destinationPrebuilt.add(id);
   destinationPrebuildAttempts=0;
   if(heavyWindow)heavyWindow.release('destination-building');
   programSample('destination-compile');
   destinationPrecompileReport('ready',{ids:ids,objectsCompiled:objectsCompiled,programsBefore:programsBefore,
    programsAfter:renderer.info?.programs?.length??null,buildMs:Math.round(performance.now()-buildStartedAt),
    reliefLate:!!reliefLate,programsBySource:programLedger?programLedger.report().programsBySource:null});
  }
  compileChunk(neededObjects(),'destination-compile',function(){
   (function waitRelief(){
    var pending=ids.filter(id=>['earth','moon','mars'].includes(id)&&destinationRelief.has(id)&&!destinationTerrainReady.has(id));
    if(!pending.length){compileChunk(neededObjects(),'destination-relief-compile',function(){finish(false);});return;}
    var waitedMs=Math.round(performance.now()-reliefWaitStarted);
    if(waitedMs-lastProgressAt>=5000){lastProgressAt=waitedMs;
     destinationPrecompileReport('building',{ids:ids,phase:'relief',reliefPending:pending,waitedMs:waitedMs,objectsCompiled:objectsCompiled});}
    if(waitedMs>30000||!launchActive){finish(true);return;} /* bounded: relief compiles on activation, staged */
    setTimeout(waitRelief,500);
   })();
  });
 }});
 anticipateStaged('destination-prebuild',steps,()=>launchActive);
 return true;
}
var destinationActivation={id:null,frames:0};
function renderDestinationFrame(){
 if(!destinationView)return false;
 ensureDestinationScene();
 /* Staged first-frame activation (item 4): a new destination
  * shows its target immediately; non-target body copies,
  * atmosphere, detail and cloud triggers spread over the
  * next frames on mobile instead of one stacked frame.
  * Prebuilt destinations skip straight to complete. */
 if(destinationActivation.id!==destinationView.id){
  destinationActivation={id:destinationView.id,frames:0};
  try{window.UniverseFlightRecorder?.event('destination-activation',{id:destinationView.id,prebuilt:destinationPrebuilt.has(destinationView.id),staged:!!(window.UniverseRuntime?.report?.().mobile&&!qaMode)},true);}catch(e){}
 }
 destinationActivation.frames++;
 var destStageFrames=destinationActivation.frames;
 var destStaged=!!(window.UniverseRuntime?.report?.().mobile&&!qaMode&&!destinationPrebuilt.has(destinationView.id));
 var destBudget=(window.UniverseAnticipate&&UniverseAnticipate.destinationActivationBudget)?UniverseAnticipate.destinationActivationBudget({mobile:!!(window.UniverseRuntime?.report?.().mobile&&!qaMode),prebuilt:destinationPrebuilt.has(destinationView.id)}):{newBodiesPerFrame:destStaged?1:Infinity};
 var destNewBodyBudget=destBudget.newBodiesPerFrame,destNewBodies=0;
 if(destStageFrames<=4){try{window.UniverseFlightRecorder?.event('destination-activation-frame',{id:destinationView.id,frame:destStageFrames,prebuilt:destinationPrebuilt.has(destinationView.id),programs:renderer.info?.programs?.length??null,newBodiesPerFrame:destNewBodyBudget===Infinity?null:destNewBodyBudget,maxNewProgramsPerFrame:destBudget.maxNewProgramsPerFrame===Infinity?null:destBudget.maxNewProgramsPerFrame},true);}catch(e){}}
 var view=destinationView,origin=view.observerKm,ids=[view.id,...Object.keys(UniverseRealism.BODIES)];
 if(!destinationStars&&realStars){
  destinationStars=makeSimulationSky();orientAppSky(destinationStars,new THREE.Vector3());destinationScene.add(destinationStars);
 }
 if(destinationStars){setSkyOpacity(destinationStars,SETTINGS.stars?1:0);for(const p of destinationStars.children)if(p.isMesh)p.material.opacity=0.003*(SETTINGS.stars?1:0);}
 destinationMeshes.forEach(r=>r.mesh.visible=false);destinationAtmospheres.forEach(a=>a.mesh.visible=false);
 if(destinationReturnModel)destinationReturnModel.group.visible=false;
 if(destinationLanderModel)destinationLanderModel.group.visible=false;
 if(destinationDragonX)destinationDragonX.group.visible=false;
 destinationCloseTerrain.forEach(x=>x.mesh.visible=false);
 const unit=100/view.rangeKm; // common floating-origin conversion for EVERY object; no independent distance compression
 const worldFrame=UniverseObserver.worldFrame(origin.map(v=>v*1000),unit/1000);
 var targetPoint=null,far=12000,near=Infinity;
 const unique=[...new Set(ids)];
 for(const id of unique){
  var b=UniverseRealism.BODIES[id],pm=physicalBody(id,simMs),p=pm?.map(v=>v/1000);if(!p||!b)continue;
  const projected=worldFrame.project(pm);
  var offset=projected.map(v=>v/unit),range=Math.hypot(...offset);
  if(id!==view.id&&range<=b.radiusKm)continue;
  // Objects below the pixel sampling limit may be culled, never enlarged.
  const diameter=b.radiusKm*2,angle=diameter/range;
  if(id!==view.id&&angle<.00013)continue;
  if(id!==view.id&&!destinationMeshes.has(id)&&destNewBodies>=destNewBodyBudget)continue;
  var _destWasCached=destinationMeshes.has(id);
  var r=destinationObject(id);
  if(r&&!_destWasCached)destNewBodies++;
  if(!r){
   // Data-only satellites retain their propagated position and camera
   // target. Do not fabricate a mesh or a locator disc.
   if(id===view.id&&craftRecs[id]?.dataOnly){targetPoint=new THREE.Vector3(...projected);near=Math.min(near,Math.max(.000001,range*unit*.00001));far=Math.max(far,range*unit*2);}
   continue;
  }
  if(r.src.isMesh){const near=range-(b.equatorialRadiusKm||b.radiusKm)<2500;if(near&&['earth','moon','mars'].includes(id)&&!destinationTerrainReady.has(id)&&!destinationRelief.has(id))prepareDestinationRelief(id).then(t=>{if(t)destinationTerrainReady.set(id,t);});const terrain=destinationTerrainReady.get(id);r.mesh.geometry=near&&terrain?terrain.geometry:r.src.geometry;}
  var scale=unit;far=Math.max(far,(range+(b.equatorialRadiusKm||b.radiusKm)*3)*unit*1.1);near=Math.min(near,Math.max(.000001,(range-(b.equatorialRadiusKm||b.radiusKm)*1.02)*unit*.05));
  r.mesh.position.set(...projected);r.mesh.quaternion.copy(id===view.id&&view.bodyQuaternion?view.bodyQuaternion:canonicalBodyOrientation(id,simMs)||r.src.quaternion);
  r.mesh.scale.setScalar(r.ratio*scale);r.mesh.visible=true;
  /* Quality guard: a body actually visible in the destination scene
     (the target, or a parent planet above a few pixels) is being
     approached — restore its real base map at approach priority if
     pad eviction / the Simulation hold left it unloaded. The
     observatory band poller measures the parked observatory camera
     and would never trigger this during flight. Trigger is a no-op
     unless the map is deferred/evicted. */
  if(id===view.id||angle>0.002)window.UniverseBaseTextures?.trigger(id);
  if(id===view.id)targetPoint=r.mesh.position.clone();
 }
 if(!targetPoint)return false;
 if(destinationDetail&& (destinationDetail.id!==view.id||view.rangeKm-UniverseRealism.BODIES[view.id].radiusKm>2500))releaseDestinationDetail();
 if(!destStaged||destStageFrames>=2){
  if(['earth','moon','mars'].includes(view.id))prepareDestinationDetail(view.id,view.rangeKm);
  if(view.id==='earth'&&view.rangeKm-UniverseRealism.BODIES.earth.radiusKm<2500)prepareEarthCloudAtlas();
 }
 // Curved eye-relative near-ground meshes use the same DEM and ellipsoid
 // as physical contact, retaining the original planetary horizon.
 const tf=physicalTransfer,terrainApi=window.UniverseDescentVisual,targetMesh=destinationMeshes.get(view.id);
 const contactDem=(tf&&tf.to===view.id?tf.contactDem:null);
 if(contactDem&&terrainApi&&targetMesh?.src.material&&!Array.isArray(targetMesh.src.material)){
  const R=UniverseRealism.BODIES[view.id],alt=(view.rangeKm-(view.surfaceRadiusKm||R.radiusKm))*1000;
  if(alt<8000){
   const q=targetMesh.mesh.quaternion,localDir=new THREE.Vector3(...view.offset).applyQuaternion(q.clone().invert()).normalize(),geo=terrainApi.geo(localDir.toArray());
   for(const spec of [{key:'regional',span:120000,threshold:8000,n:65,shift:12000},{key:'local',span:6000,threshold:1600,n:65,shift:650},{key:'footprint',span:180,threshold:90,n:33,shift:30}]){
    if(alt>=spec.threshold)continue;
    let patch=destinationCloseTerrain.get(spec.key);const center=terrainApi.surface(view.id,contactDem,geo.lat,geo.lon);if(!center)continue;
    if(!patch||patch.id!==view.id||patch.dem!==contactDem||Math.hypot(...center.map((v,i)=>v-patch.data.center[i]))>spec.shift){
     patch?.dispose();const data=terrainApi.patchData(view.id,contactDem,geo.lat,geo.lon,spec.span,spec.n);
     if(!data){destinationCloseTerrain.delete(spec.key);continue;}
     patch=terrainApi.makeTerrain(THREE,data,targetMesh.mesh.material);patch.id=view.id;patch.dem=contactDem;destinationCloseTerrain.set(spec.key,patch);destinationScene.add(patch.mesh);
    }
    const anchor=new THREE.Vector3(...patch.data.center).applyQuaternion(q);
    anchor.sub(new THREE.Vector3(...view.offset).multiplyScalar(view.rangeKm*1000));
    patch.syncMaterial(view.id,targetMesh.mesh.material);patch.mesh.position.copy(anchor).multiplyScalar(unit/1000);patch.mesh.quaternion.copy(q);patch.mesh.scale.setScalar(unit/1000);patch.mesh.visible=true;patch.mesh.renderOrder=spec.key==='footprint'?3:spec.key==='local'?2:1;patch.mesh.material.polygonOffsetFactor=-patch.mesh.renderOrder;patch.mesh.material.polygonOffsetUnits=-patch.mesh.renderOrder;
   }
   // Registered high-resolution photo only where the measured crop belongs.
   const coverage=UniverseRealism.localSurveyCoverage(contactDem,geo.lat,geo.lon),photoKey='photo-'+view.id;
   if(coverage&&Math.max(Math.abs(coverage.x),Math.abs(coverage.z))<1800&&alt<2200&&['moon','mars'].includes(view.id)){
    if(!destinationCloseTerrain.has(photoKey)&&!destinationPhotoLoads.has(photoKey)){
     const id=view.id,dem=contactDem;
     const promise=terrainApi.makeRegisteredPhoto(THREE,id,dem,targetMesh.src.material).then(p=>{if(p){p.id=id;p.dem=dem;destinationCloseTerrain.set(photoKey,p);destinationScene.add(p.mesh);}}).catch(e=>console.warn('Registered descent photograph unavailable',e.message)).finally(()=>destinationPhotoLoads.delete(photoKey));
     destinationPhotoLoads.set(photoKey,promise);
    }
    const p=destinationCloseTerrain.get(photoKey);
    if(p&&p.dem===contactDem){
     const anchor=new THREE.Vector3(...p.data.center).applyQuaternion(q);
     anchor.sub(new THREE.Vector3(...view.offset).multiplyScalar(view.rangeKm*1000));
     p.mesh.position.copy(anchor).multiplyScalar(unit/1000);p.mesh.quaternion.copy(q);p.mesh.scale.setScalar(unit/1000);p.mesh.visible=true;
    }
   }
  }
 }
 var targetKm=bodyPositionKm(view.id),sdir=new THREE.Vector3(...targetKm).negate().normalize();
 if(sdir.lengthSq()<.1)sdir.set(1,0,0);
 destinationSun.position.copy(sdir).multiplyScalar(200);destinationSun.color.set(0xffffff);destinationSun.castShadow=false;
 const targetBody=UniverseRealism.BODIES[view.id],targetRec=destinationMeshes.get(view.id),profile=UniversePhysicalAtmosphere.profiles[view.id];
 if(profile&&targetRec){const localR=view.surfaceRadiusKm||targetBody.radiusKm,key=view.id;let atmosphere=destinationAtmospheres.get(view.id);if(atmosphere&&atmosphere.key!==key){atmosphere.mesh.removeFromParent();queueDispose(atmosphere.mesh.geometry);queueDispose(atmosphere.mesh.material);destinationAtmospheres.delete(view.id);atmosphere=null;}if(!atmosphere&&(!destStaged||destStageFrames>=3)){atmosphere=UniversePhysicalAtmosphere.attach(THREE,destinationScene,targetPoint,{id:view.id,radiusKm:localR,unitsPerKm:1,centered:true});if(atmosphere){atmosphere.key=key;destinationAtmospheres.set(view.id,atmosphere);}}if(atmosphere){atmosphere.mesh.position.copy(targetPoint);atmosphere.mesh.visible=true;atmosphere.setRadius(localR);atmosphere.setSun(sdir);atmosphere.update(destinationCamera,unit);}}
 // The daylight eye is not dark adapted; faint stars must not shine through dense air.
 if(destinationStars){const altitude=Math.max(0,view.rangeKm-(view.surfaceRadiusKm||targetBody.radiusKm)),sunAltitude=sdir.dot(new THREE.Vector3(...view.offset)),day=profile&&sunAltitude>-.08?Math.exp(-altitude/profile.hr):0;setSkyOpacity(destinationStars,SETTINGS.stars?Math.max(0,1-day*8):0);for(const p of destinationStars.children)if(p.isMesh)p.material.opacity*=.008;}
 var size=renderer.getSize(new THREE.Vector2());
 destinationCamera.aspect=size.x/Math.max(1,size.y);destinationCamera.fov=60;destinationCamera.near=Math.max(.000001,Math.min(near,5));destinationCamera.far=far;destinationCamera.position.set(0,0,0);
 destinationCamera.up.set(0,1,0);if(Math.abs(targetPoint.clone().normalize().y)>.98)destinationCamera.up.set(0,0,1);
 if(view.horizonDirection){destinationCamera.up.set(...view.offset);destinationCamera.lookAt(new THREE.Vector3(...view.horizonDirection));destinationCamera.near=Math.max(.000001,10*unit/1000);}else destinationCamera.lookAt(targetPoint);
 if(isObservation()&&(observerCam.yaw||observerCam.pitch||observerCam.zoom!==1)&&!view.horizonDirection){
  var lookDir=targetPoint.clone().normalize();
  var up0=destinationCamera.up.clone().normalize();
  lookDir.applyAxisAngle(up0,observerCam.yaw);
  var right0=new THREE.Vector3().crossVectors(lookDir,up0).normalize();
  if(right0.lengthSq()>.1)lookDir.applyAxisAngle(right0,observerCam.pitch);
  destinationCamera.lookAt(lookDir.multiplyScalar(Math.max(1,targetPoint.length())));
  destinationCamera.fov=Math.max(18,Math.min(90,60/Math.max(.35,Math.min(4,observerCam.zoom))));
 }
 // The optional chase camera uses the existing physical spacecraft origin.
 // Shift only the eye by metres, never the vehicle's integrated trajectory.
 const transfer=physicalTransfer;
 if(transfer?.chase&&transfer.state.lander&&terrainApi){
  const st=transfer.state,l=st.lander,up=new THREE.Vector3(...view.offset);
  if(l.vehicle!=='dragon-x'&&!destinationLanderModel){destinationLanderModel=terrainApi.makeLander(THREE);destinationScene.add(destinationLanderModel.group);}
  const M=l.vehicle==='dragon-x'?destinationDragonX:destinationLanderModel;
  if(!M)throw Error('Selected descent vehicle has not loaded');
  const group=M.group;if(group.parent!==destinationScene)destinationScene.add(group);
  const thrust=new THREE.Vector3(...(l.thrustVector||[0,0,0]));
  const protectedEntry=l.vehicle==='dragon-x'&&!transfer.stop&&l.tps?.entryLock&&st.air?.relative&&st.air.speed>1;
  const nose=protectedEntry?new THREE.Vector3(...st.air.relative).negate().normalize():(!transfer.stop&&thrust.lengthSq()>.0001)?thrust.normalize():up.clone(),side=new THREE.Vector3().crossVectors(nose,up);
  if(side.lengthSq()<1e-6)side.crossVectors(up,new THREE.Vector3(0,1,0));if(side.lengthSq()<1e-6)side.crossVectors(up,new THREE.Vector3(1,0,0));side.normalize();
  group.visible=true;group.position.set(0,0,0);group.scale.setScalar(unit/1000);group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),nose);
  if(l.vehicle==='dragon-x'&&transfer.contact?.lowSpeed&&transfer.contactDem&&view.bodyQuaternion){
   const inverse=view.bodyQuaternion.clone().invert(),contact=new THREE.Vector3(...view.offset).multiplyScalar(view.rangeKm*1000).applyQuaternion(inverse);
   const feet=M.module.footOffsets().map(p=>p.applyQuaternion(group.quaternion).applyQuaternion(inverse).toArray());
   l.suspension=terrainApi.footTerrain(view.id,transfer.contactDem,contact.toArray(),feet);
   if(l.suspension)l.suspension.footprintResolved=!!transfer.contact.hazards?.footprintResolved;
  }
  transfer.visualReport=M.pose(l,UniversePhysics.landingProfile(l.id,l.vehicle),!!transfer.stop);transfer.visualReport.shieldFirstEntry=!!protectedEntry;
  const h=(view.rangeKm-(view.surfaceRadiusKm||targetBody.radiusKm))*1000,close=h<100;
  const dx=l.vehicle==='dragon-x';destinationCamera.position.copy(side).multiplyScalar((dx?(close?15:20):(close?11:16))*unit/1000).addScaledVector(up,(dx?(close?7:9):(close?5.5:8))*unit/1000);
  // Sun-directed real mesh shadows near the surface. Do not cast a
  // daylight shadow when the Sun is below the local horizon.
  const shadow=close&&h>-2&&sdir.dot(up)>.035&&!!renderer.shadowMap;
  transfer.visualReport.sunShadowEnabled=shadow;transfer.visualReport.registeredPhoto=[...destinationCloseTerrain.values()].find(p=>p.mesh.visible&&p.photo)?.photo||null;
  if(shadow){
   const k=unit/1000,sc=destinationSun.shadow.camera;destinationSun.position.copy(sdir).multiplyScalar(90*k);destinationSun.target.position.set(0,0,0);
   Object.assign(sc,{left:-45*k,right:45*k,top:45*k,bottom:-45*k,near:.1*k,far:200*k});sc.updateProjectionMatrix();
   destinationSun.shadow.mapSize.set(1024,1024);destinationSun.shadow.normalBias=.025*k;destinationSun.shadow.bias=-.0001;destinationSun.shadow.radius=2;destinationSun.shadow.needsUpdate=true;
  }
  destinationSun.castShadow=shadow;
  destinationCamera.up.copy(up);destinationCamera.lookAt(new THREE.Vector3().copy(nose).multiplyScalar((l.vehicle==='dragon-x'?3.6:2)*unit/1000));destinationCamera.near=Math.max(1e-9,.15*unit/1000);
 }
 if(transfer?.chase&&transfer.state.returnVehicle&&(destinationReturnModel||destinationDragonX)&&view.id==='earth'){
  const P=UniversePhysics,st=transfer.state,M=st.returnVehicle.kitDryKg?destinationDragonX:destinationReturnModel;if(!M)return false;const group=M.group,up=new THREE.Vector3(...view.offset);
  const flow=st.air?.relative||P.sub(st.v,P.sub(physicalBody('earth',simMs+500),physicalBody('earth',simMs-500)));
  const nose=new THREE.Vector3(...flow).negate();if(nose.lengthSq()<1e-6)nose.copy(up);nose.normalize();
  const side=new THREE.Vector3().crossVectors(nose,up);if(side.lengthSq()<1e-6)side.crossVectors(nose,new THREE.Vector3(1,0,0));if(side.lengthSq()<1e-6)side.crossVectors(nose,new THREE.Vector3(0,0,1));side.normalize();
  group.position.set(0,0,0);group.scale.setScalar(unit/1000);group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),nose);group.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),st.returnVehicle.bankRad));
  if(group.parent!==destinationScene)destinationScene.add(group);group.visible=true;transfer.visualReport=st.returnVehicle.kitDryKg?M.returnPose(st):M.pose(st);
  const distance=st.returnVehicle.phase==='main'?65:st.returnVehicle.phase==='drogue'?30:15;
  destinationCamera.position.copy(side).multiplyScalar(distance*unit/1000).addScaledVector(up,distance*.4*unit/1000).addScaledVector(nose,distance*.25*unit/1000);
  destinationCamera.up.copy(up);destinationCamera.lookAt(group.position);destinationCamera.near=Math.max(1e-9,.15*unit/1000);
 }
 // Clean capsule orbital chase: no powered descent or landing module state.
 if(destinationReturnModel&&((simOrbit?.cleanDragonChase&&!physicalTransfer)||(transfer?.chase&&!transfer.state.lander&&!transfer.state.returnVehicle))){
  const group=destinationReturnModel.group;
  /* Up/nose from the body the ship is near (Earth in parking/phasing),
   * not view.offset (direction from destination Moon): the wrong up
   * put Earth randomly beside/above the capsule at true scale. */
  const refCand=[...new Set(['earth','moon',view.id])].map(id=>{const c=physicalBody(id,simMs);return c?{id,center:c,velocity:bodyVelocityMps(id,simMs)}:null;}).filter(Boolean);
  const shipP=transfer?transfer.state.p:view.observerKm.map(v=>v*1000);
  const shipV=transfer?transfer.state.v:[0,0,0];
  const refF=UniverseObserver.flightReference(shipP,shipV,refCand);
  const up=refF?new THREE.Vector3(...refF.up):new THREE.Vector3(...view.offset);
  const normal=new THREE.Vector3(...(simOrbit?.orbitNormal||transfer?.targetNormal||[0,1,0]));
  const nose=simOrbit?normal.clone().cross(up):new THREE.Vector3(...UniversePhysics.sub(transfer.state.v,bodyVelocityMps(refF?refF.id:view.id,simMs)));
  if(nose.lengthSq()<1e-10)nose.copy(normal.cross(up));if(nose.lengthSq()<1e-10)nose.set(1,0,0);nose.normalize();
  const side=new THREE.Vector3().crossVectors(nose,up);if(side.lengthSq()<1e-8)side.crossVectors(nose,new THREE.Vector3(0,1,0));if(side.lengthSq()<1e-8)side.crossVectors(nose,new THREE.Vector3(1,0,0));side.normalize();
  const neutral=UniversePhysics.start([0,0,0],[0,0,0]);UniversePhysics.beginEarthReturn(neutral);
  destinationReturnModel.pose(neutral);group.visible=true;group.position.set(0,0,0);group.scale.setScalar(unit/1000);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),nose);
  if(group.parent!==destinationScene)destinationScene.add(group);
  destinationCamera.fov=43;destinationCamera.position.copy(side).multiplyScalar(7.2*unit/1000).addScaledVector(up,2.8*unit/1000).addScaledVector(nose,3.5*unit/1000);
  destinationCamera.up.copy(up);destinationCamera.lookAt(group.position);destinationCamera.near=Math.max(1e-9,.15*unit/1000);
 }
 // The real cabin camera observes exactly the same destination scene and
 // physical vessel. Only the eye transform changes; no second planet or sky.
 // Feed the actual original cabin only while its vehicle is being rendered.
 const cockpitFlight=physicalTransfer||simOrbit,stamp=performance.now();
 if(destinationReturnModel?.group.visible&&window.UniverseCabinHero&&(lastCockpitFlight!==cockpitFlight||stamp-lastCockpitObservation>=200)){
  lastCockpitFlight=cockpitFlight;lastCockpitObservation=stamp;
  const observation=physicalObserverState();
  destinationReturnModel.updateCockpit(UniverseCabinHero.orbitalData(observation,physicalTransfer,simOrbit));
 }
 const cabinView=!!(destinationReturnModel?.group.visible&&destinationReturnModel.cabinCamera&&(physicalTransfer?.cabinView||(!physicalTransfer&&simOrbit?.cabinView)));
 const craftView=physicalTransfer||simOrbit;
 if(!cabinView&&craftView?.cameraOrbit&&(destinationReturnModel?.group.visible||destinationDragonX?.group.visible||destinationLanderModel?.group.visible)){
  const cv=craftView.cameraOrbit,offset=destinationCamera.position.clone(),up=destinationCamera.up.clone().normalize();
  offset.applyAxisAngle(up,cv.yaw);
  const right=new THREE.Vector3().crossVectors(offset,up).normalize();
  if(right.lengthSq()>.1)offset.applyAxisAngle(right,cv.pitch);
  destinationCamera.position.copy(offset.multiplyScalar(cv.zoom));
  destinationCamera.lookAt(0,0,0);
 }
 if(cabinView){
  const eye=destinationReturnModel.cabinCamera,mode=craftView?.cabinMode||'cabin';
  const direct=mode==='cabin'?null:window.UniverseCabinHero?.applyDirectCamera(THREE,destinationReturnModel.group,destinationCamera,mode);
  craftView.cabinDirectReport=direct?{...direct,target:direct.target.toArray()}:null;
  if(!direct){eye.updateWorldMatrix(true,false);eye.getWorldPosition(destinationCamera.position);eye.getWorldQuaternion(destinationCamera.quaternion);}
  if(craftView?.cameraOrbit){destinationCamera.rotateY(craftView.cameraOrbit.yaw);destinationCamera.rotateX(craftView.cameraOrbit.pitch);}
  destinationCamera.fov=Math.max(24,Math.min(100,(direct?.baseFov||eye.fov)*(craftView?.cameraOrbit?.zoom||1)));destinationCamera.near=Math.max(1e-10,.025*unit/1000);
 }
 if(tf?.contact&&!tf.chase&&tf.contact.lowSpeed){destinationCamera.position.addScaledVector(new THREE.Vector3(...view.offset),1.7*unit/1000);destinationCamera.near=Math.max(1e-9,.1*unit/1000);}
 // Update with the final chase camera rather than the previous frame's eye.
 const activeAtmosphere=destinationAtmospheres.get(view.id);if(activeAtmosphere?.mesh.visible)activeAtmosphere.update(destinationCamera,unit);
 destinationCamera.updateProjectionMatrix();
 const previousShadow=renderer.shadowMap?.enabled;
 const closePatches=[...destinationCloseTerrain.values()].filter(p=>p.mesh.visible),foreground=new Set(closePatches.map(p=>p.mesh));
 if(destinationLanderModel?.group.visible)foreground.add(destinationLanderModel.group);
 if(destinationDragonX?.group.visible)foreground.add(destinationDragonX.group);
 if(destinationReturnModel?.group.visible)foreground.add(destinationReturnModel.group);
 // At surface scale the Sun/planet far plane is many billions of times
 // the camera near plane. A separate near-depth pass preserves distant
 // color/horizon but stops coarse globe triangles from occluding local
 // terrain or landing feet. All passes share the exact same camera pose.
 const capsuleVisible=!!destinationReturnModel?.group.visible;
 const trace=destinationView.renderPasses=[];
 const partition=!!(typeof renderer.clearDepth==='function'&&(closePatches.length||capsuleVisible||destinationDragonX?.group.visible||destinationLanderModel?.group.visible)&&foreground.size);
 if(tf?.visualReport)tf.visualReport.depthPartition=partition?'near-ground depth pass':'single scene pass';
 try{
  if(destinationSun.castShadow&&renderer.shadowMap)renderer.shadowMap.enabled=true;
  if(!partition){renderer.render(destinationScene,destinationCamera);trace.push('single-scene');}
  else{
   const saved=destinationScene.children.map(o=>[o,o.visible]),background=destinationScene.background,autoClear=renderer.autoClear,farPlane=destinationCamera.far,nearPlane=destinationCamera.near;
   const atmosphereObjects=new Set([...destinationAtmospheres.values()].map(a=>a.mesh));
   const atmosphereWasVisible=!!activeAtmosphere?.mesh.visible;
   const lights=o=>o.isLight||o===destinationSun.target;
   const select=pred=>{for(const [o,v] of saved)o.visible=v&&(lights(o)||pred(o));};
   try{
    select(o=>!foreground.has(o)&&!atmosphereObjects.has(o));
    destinationCamera.near=Math.max(nearPlane,Math.min(near,5));destinationCamera.updateProjectionMatrix();
    renderer.autoClear=true;renderer.render(destinationScene,destinationCamera);trace.push('distant-world');
    // Finish the distant planetary atmosphere BEFORE rendering the near
    // spacecraft. Otherwise its sky/horizon overlay cuts across the capsule
    // regardless of depth, including in vacuum hundreds of km above Earth.
    renderer.autoClear=false;destinationScene.background=null;
    if(atmosphereWasVisible&&!closePatches.length){
     select(o=>atmosphereObjects.has(o));renderer.render(destinationScene,destinationCamera);trace.push('distant-atmosphere');
    }
    // Retain completed planetary color, reset only depth for metre-scale craft.
    renderer.clearDepth();trace.push('clear-depth');
    select(o=>foreground.has(o));
    destinationCamera.far=Math.min(farPlane,(closePatches.length?200:.30)*unit);destinationCamera.near=cabinView?.025*unit/1000:Math.max(.15*unit/1000,Math.min(nearPlane,.5*unit/1000));
    // Near-field scene is evaluated in metres, not sub-millimetre scene
    // units. Keep the same angular projection and camera pose. Normalize
    // the light and shadow frustum with the same uniform change of units.
    const metreScale=1000/unit,camPos=destinationCamera.position.clone(),sunPos=destinationSun.position.clone(),sunIntensity=destinationSun.intensity,shadowCam=destinationSun.shadow?.camera;
    const shadowBounds=shadowCam?Object.fromEntries(['left','right','top','bottom','near','far'].map(k=>[k,shadowCam[k]])):null,normalBias=destinationSun.shadow?.normalBias;
    const oldEnvironment=destinationScene.environment,oldEnvironmentIntensity=destinationScene.environmentIntensity;
    const oldCastShadow=destinationSun.castShadow,oldShadowBias=destinationSun.shadow?.bias,oldSunTarget=destinationSun.target.position.clone();
    let metreShadow=false;
    const savedForeground=[...foreground].map(o=>({o,p:o.position.clone(),s:o.scale.clone()}));
    try{
     for(const {o} of savedForeground){o.position.multiplyScalar(metreScale);o.scale.multiplyScalar(metreScale);o.updateMatrixWorld(true);}
     destinationCamera.position.multiplyScalar(metreScale);destinationCamera.near*=metreScale;destinationCamera.far*=metreScale;destinationCamera.updateProjectionMatrix();
     destinationSun.position.multiplyScalar(metreScale);if(closePatches.length)destinationSun.intensity=1.35;
     if(capsuleVisible){
      const sunDistanceAU=Math.hypot(...targetKm)/149597870.7;
      const solar=Math.min(8,1/Math.max(.01,sunDistanceAU*sunDistanceAU));
      const reflected=window.UniverseCinematic?.orbitalEnvironment(THREE,renderer,view.id,targetPoint.clone().normalize().toArray(),sdir.toArray(),targetBody.radiusKm/view.rangeKm,solar);
      destinationScene.environment=reflected||null;destinationScene.environmentIntensity=1;
      // Near-field direct lighting is independent of planet display scaling.
      const behind=sdir.dot(new THREE.Vector3(...view.offset))<0;
      const radiusRatio=Math.min(1,targetBody.radiusKm/view.rangeKm),eclipse=behind&&Math.sqrt(Math.max(0,1-Math.pow(sdir.dot(new THREE.Vector3(...view.offset)),2)))<radiusRatio;
      destinationSun.intensity=eclipse?0:2.65*solar;
      // Interior observation: attenuate the near-field lighting only.
      // The distant world and atmosphere were already rendered at their
      // original exposure. Avoid unshadowed exterior light flooding cabin.
      if(cabinView){destinationSun.intensity*=.30;destinationScene.environmentIntensity=.36;}
      // Bounded, sun-aligned self-shadowing resolves actual hatch, rim and
      // window recess geometry without imposing studio lighting in space.
      if(!eclipse&&!closePatches.length&&shadowCam&&renderer.shadowMap){
       metreShadow=true;renderer.shadowMap.enabled=true;destinationSun.castShadow=true;
       destinationSun.position.copy(sdir).multiplyScalar(30);destinationSun.target.position.set(0,0,0);
       Object.assign(shadowCam,{left:-6,right:6,top:6,bottom:-6,near:.1,far:65});shadowCam.updateProjectionMatrix();
       destinationSun.shadow.normalBias=.004;destinationSun.shadow.bias=-.000025;destinationSun.shadow.needsUpdate=true;
      }
     }
     if(destinationSun.castShadow&&shadowCam&&!metreShadow){for(const k of Object.keys(shadowBounds))shadowCam[k]*=metreScale;shadowCam.updateProjectionMatrix();destinationSun.shadow.normalBias*=metreScale;destinationSun.shadow.needsUpdate=true;}
     if(closePatches.length&&atmosphereWasVisible){
      // Draw measured terrain before the haze, but keep the terrain depth
      // in the metre-scale buffer for actual vehicle/ground occlusion.
      const patchSet=new Set(closePatches.map(p=>p.mesh));
      const metreNear=destinationCamera.near,metreFar=destinationCamera.far;
      select(o=>patchSet.has(o));renderer.render(destinationScene,destinationCamera);trace.push('near-terrain');
      try{
       destinationCamera.position.copy(camPos);destinationCamera.near=Math.max(nearPlane,Math.min(near,5));destinationCamera.far=farPlane;destinationCamera.updateProjectionMatrix();
       select(o=>atmosphereObjects.has(o));activeAtmosphere.update(destinationCamera,unit);renderer.render(destinationScene,destinationCamera);trace.push('distant-atmosphere-after-terrain');
      }finally{destinationCamera.position.copy(camPos).multiplyScalar(metreScale);destinationCamera.near=metreNear;destinationCamera.far=metreFar;destinationCamera.updateProjectionMatrix();}
      select(o=>foreground.has(o)&&!patchSet.has(o));
     }
     // Preserve the already-composited planet outside the windows.
     // Only near-vehicle shading receives the cabin exposure bias;
     // live display material is not tone-mapped.
     const nearExposure=renderer.toneMappingExposure;
     try{if(cabinView)renderer.toneMappingExposure=nearExposure*.78;renderer.render(destinationScene,destinationCamera);}
     finally{renderer.toneMappingExposure=nearExposure;}
     trace.push('near-vehicle');
    }finally{
     for(const {o,p,s} of savedForeground){o.position.copy(p);o.scale.copy(s);o.updateMatrixWorld(true);}
     destinationCamera.position.copy(camPos);destinationSun.position.copy(sunPos);destinationSun.intensity=sunIntensity;
     destinationScene.environment=oldEnvironment;destinationScene.environmentIntensity=oldEnvironmentIntensity;
     if((destinationSun.castShadow||metreShadow)&&shadowCam){Object.assign(shadowCam,shadowBounds);shadowCam.updateProjectionMatrix();destinationSun.shadow.normalBias=normalBias;destinationSun.shadow.bias=oldShadowBias;}
     destinationSun.castShadow=oldCastShadow;destinationSun.target.position.copy(oldSunTarget);
    }
    // Never draw the distant atmosphere over the metre-scale foreground.
    // Local entry heating/plasma remains attached to the actual vehicle.
   }finally{for(const [o,v] of saved)o.visible=v;destinationScene.background=background;renderer.autoClear=autoClear;destinationCamera.far=farPlane;destinationCamera.near=nearPlane;destinationCamera.updateProjectionMatrix();}
  }
 }finally{if(renderer.shadowMap)renderer.shadowMap.enabled=previousShadow;}
 return true;
}
if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseCleanDragonOrbitCapture=async function(id='moon',altitudeKm=100,width=3840,height=2160){
 if(!['earth','moon','mars'].includes(id)||!Number.isFinite(altitudeKm)||altitudeKm<50)throw Error('Invalid Dragon proof orbit');
 const radius=UniverseRealism.BODIES[id].radiusKm;
 if(!simOrbit||simOrbit.id!==id||Math.abs(simOrbit.orbitKm-radius-altitudeKm)>.001)enterOrbit(id,radius+altitudeKm,0);
 const orbit=simOrbit;
 await prepareCleanDragon();
 if(simOrbit!==orbit)throw Error('Orbit changed during capsule load');
 orbit.cleanDragonChase=true;
 renderDestinationFrame();
 await prepareDestinationDetail(id,radius+altitudeKm);
 const terrain=await prepareDestinationRelief(id);if(terrain)destinationTerrainReady.set(id,terrain);
 if(simOrbit!==orbit)throw Error('Orbit changed during terrain load');
 const capture=UniverseDestinationCapture(width,height);
 if(!destinationReturnModel.group.visible||destinationDragonX?.group.visible)throw Error('Wrong spacecraft configuration');
 return {...capture,vehicle:'Original LUNX Crew Dragon V60',assetVariant:destinationReturnModel.variant,geometryPolicy:'source-identical non-image buffers; no lossy mobile simplification',reflectionPolicy:'planet radiance approximation; direct solar illumination and eclipse',atmosphereComposition:'distant atmosphere before near spacecraft',renderPasses:[...(destinationView.renderPasses||[])],rendererBackend:renderer.isWebGPURenderer?'webgpu':'webgl',exteriorFinish:destinationReturnModel.finishReport?.assemblies?.dragon||null,preservedAlbedo:destinationReturnModel.finishReport?.preservedAlbedo||0,authoredPaintPanels:destinationReturnModel.finishReport?.authoredDragonPaint||0,linerDepthBias:destinationReturnModel.finishReport?.linerDepthBias||0,cabinGlazing:destinationReturnModel.cabinHeroReport?.glazing||null,landingKit:false,altitudeKm:capture.rangeKm-radius};
};
if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseDestinationDetailReadyQA=async function(){
 if(!destinationView)throw Error('No live destination');
 const view=destinationView;
 renderDestinationFrame();
 const ready=await prepareDestinationDetail(view.id,view.rangeKm);
 if(destinationView.id!==view.id)throw Error('Target changed');
 if(!ready)throw Error('Native high-resolution destination imagery unavailable');
 const map=destinationMeshes.get(view.id)?.mesh.material?.map;
 return {id:view.id,width:map?.image?.width||0,height:map?.image?.height||0};
};
if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseDestinationCapture=function(width=3840,height=2160){
 if((!simOrbit&&!physicalTransfer)||!destinationView||!simTrueScaleActive())throw Error('No live Simulation rendezvous or physical transfer');
 var size=renderer.getSize(new THREE.Vector2()),dpr=renderer.getPixelRatio();
 try{
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<320||height<180||width>3840||height>2160)throw Error('Invalid capture dimensions');
  renderer.setPixelRatio(1);renderer.setSize(width,height,false);if(!renderDestinationFrame())throw Error('Missing actual target mesh');
  var captureId=destinationView.id,r=destinationMeshes.get(captureId),dataOnly=!!craftRecs[captureId]?.dataOnly,meshes=0,triangles=0,ring=false;
  if(!r&&!dataOnly)throw Error('Missing actual target mesh');
  r?.mesh.traverse(o=>{if(o.isMesh&&o.visible){meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;if(o.geometry.type==='RingGeometry')ring=true;}});
  return {png:renderer.domElement.toDataURL('image/png'),id:captureId,dataOnly,rangeKm:destinationView.rangeKm,actualRangeKm:Math.hypot(...physicalBody(captureId,simMs).map((v,i)=>v/1000-destinationView.observerKm[i])),meshCount:meshes,triangles,ring,renderPasses:[...(destinationView.renderPasses||[])],localTerrainPatches:[...destinationCloseTerrain.values()].filter(p=>p.mesh.visible).length,fov:destinationCamera.fov,texture:{width:r?.mesh.material?.map?.image?.width||0,height:r?.mesh.material?.map?.image?.height||0,source:r?.mesh.material?.map?.image?.src||null},cloudTexture:planetRecs.earth.clouds.material.alphaMap?.image?.width||0,cloudAtlas:window.UniverseCloudAtlas.report(),observerKm:destinationView.observerKm,offset:destinationView.offset,angularDeg:UniverseRealism.angularDiameterDeg(UniverseRealism.BODIES[captureId].radiusKm,destinationView.rangeKm),simulation:true,source:positionSource(captureId),date:new Date(simMs).toISOString()};
 }finally{renderer.setPixelRatio(dpr);renderer.setSize(size.x,size.y,false);}
};
// Native cabin diagnostics: identify the real mesh/material behind
// the brightest ceiling and wall pixels. Inspection never changes geometry.
if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseCabinSurfaceAudit=function(){
 if(!destinationReturnModel||!(simOrbit?.cabinView||physicalTransfer?.cabinView))throw Error('Cabin view required');
 const model=destinationReturnModel.group;model.updateMatrixWorld(true);destinationCamera.updateMatrixWorld(true);
 const ray=new THREE.Raycaster(),samples=[[-.72,.88],[-.5,.72],[0,.94],[0,.88],[.5,.72],[.72,.88],[-.8,.2],[.8,.2]];
 const visible=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;};
 return samples.map(([x,y])=>{
  ray.setFromCamera(new THREE.Vector2(x,y),destinationCamera);
  const hit=ray.intersectObject(model,true).find(h=>visible(h.object)&&h.object.material&&!h.object.userData.spacecraftGlazing);
  if(!hit)return {x,y,hit:null};
  const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex||0]:o.material;
  const path=[];for(let n=o;n&&n!==model;n=n.parent)path.unshift(n.name);
  return {x,y,hit:o.name,path:path.join('/'),material:m?.name,type:m?.type,color:m?.color?.toArray(),emissive:m?.emissive?.toArray(),emissiveIntensity:m?.emissiveIntensity,environmentIntensity:m?.envMapIntensity,roughness:m?.roughness,toneMapped:m?.toneMapped};
 });
};
// Optical QA: compare the actual live pane against the same camera with
// ONLY glazing hidden. Never hide the hull or modify the physical world.
if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseDragonWindowProof=function(width=1386,height=780){
 if(!destinationReturnModel||!(simOrbit?.cabinView||physicalTransfer?.cabinView))throw Error('Cabin view required');
 const panes=[];destinationReturnModel.group.traverse(o=>{if(o.isMesh&&o.userData.spacecraftGlazing)panes.push(o);});
 if(panes.length!==2)throw Error('Expected two original optical panes');
 const visible=UniverseDestinationCapture(width,height),points=[];
 destinationCamera.updateMatrixWorld(true);
 for(const o of panes){o.geometry.computeBoundingBox();o.updateWorldMatrix(true,false);
  const world=o.localToWorld(o.geometry.boundingBox.getCenter(new THREE.Vector3())),p=world.clone().project(destinationCamera);
  const ray=new THREE.Raycaster(destinationCamera.position.clone(),world.clone().sub(destinationCamera.position).normalize(),0,20*destinationReturnModel.group.scale.x);
  const obstacles=ray.intersectObject(destinationReturnModel.group,true).filter(h=>{
   let n=h.object;while(n){if(!n.visible)return false;n=n.parent;}
   const m=h.object.material;return !h.object.userData.spacecraftGlazing&&!Array.isArray(m)&&m&&!m.transparent&&m.opacity!==0;
  }).map(h=>h.object.name);
  points.push({name:o.name,x:(p.x*.5+.5)*width,y:(.5-p.y*.5)*height,obstacles});
 }
 const saved=panes.map(o=>o.visible);let open;
 try{for(const o of panes)o.visible=false;open=UniverseDestinationCapture(width,height);}
 finally{panes.forEach((o,i)=>o.visible=saved[i]);renderDestinationFrame();}
 return {visible:visible.png,open:open.png,points,width,height};
};
// Controlled observation snapshot: arbitrary range is NOT represented as a stable orbit.
// Uses the live orbit/travel renderer, actual object geometry, and its fixed perspective camera.
if(new URLSearchParams(location.search).has('destinationqa'))window.UniverseDistanceCapture=function(altitudeKm,width=1920,height=1080){
 if(!simOrbit||!destinationView||!(altitudeKm>0))throw Error('Enter a simulation target first');
 const id=simOrbit.id,b=UniverseRealism.BODIES[id],range=b.radiusKm+altitudeKm,old=destinationView,size=renderer.getSize(new THREE.Vector2()),dpr=renderer.getPixelRatio();
 try{setDestinationView(id,range,old.offset);const cap=UniverseDestinationCapture(width,height);const r=destinationMeshes.get(id),unit=100/range;
  const g=r.mesh.geometry;g.computeBoundingBox();const box=g.boundingBox;const physicalAxes=[box.max.x-box.min.x,box.max.y-box.min.y,box.max.z-box.min.z].map(v=>v*r.mesh.scale.x/unit);
  // Separate geometry-only mask from the very same mesh, transforms and camera.
  // Beauty capture above is untouched. The mask removes clouds/rings/stars for a reliable body silhouette measurement.
  const maskScene=new THREE.Scene();maskScene.background=new THREE.Color(0x000000);const maskMat=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});const maskMesh=new THREE.Mesh(g,maskMat);maskMesh.position.copy(r.mesh.position);maskMesh.quaternion.copy(r.mesh.quaternion);maskMesh.scale.copy(r.mesh.scale);maskScene.add(maskMesh);renderer.setPixelRatio(1);renderer.setSize(width,height,false);renderer.render(maskScene,destinationCamera);const mask=renderer.domElement.toDataURL('image/png');maskMat.dispose();
  return {...cap,mask,altitudeKm,physicalAxesKm:physicalAxes,referenceRadiusKm:b.radiusKm,renderUnitPerKm:unit,centerRangeKm:r.mesh.position.length()/unit,observationOnly:true,geometryType:g.type,shapeSource:measuredShapes.get(id)?.source||null};
 }finally{destinationView=old;renderer.setPixelRatio(dpr);renderer.setSize(size.x,size.y,false);}
};
// QA-only local horizon observer for the other real solar system bodies.
if(new URLSearchParams(location.search).has('altitudeqa'))window.UniverseBodyAltitudeCapture=async function(feet){
 if(!simOrbit||!destinationView||!(feet>0))throw Error('Enter a simulation target first');
 const id=simOrbit.id,b=UniverseRealism.BODIES[id],src=skyRealObj(id),old=destinationView;
 if(!src?.geometry)throw Error('Physical target geometry unavailable');
 const q=src.quaternion.clone(),dir=new THREE.Vector3(...old.offset).normalize(),localDir=dir.clone().applyQuaternion(q.clone().invert());
 // Ray intersection on the actual mesh, not an invented spherical height.
 const terrain=await prepareDestinationRelief(id);if(terrain)destinationTerrainReady.set(id,terrain);const geo=terrain?.geometry||src.geometry;geo.computeBoundingSphere();
 const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),probe=new THREE.Mesh(geo,mat);probe.updateMatrixWorld(true);
 const outer=geo.boundingSphere.radius*3;
 const hits=new THREE.Raycaster(localDir.clone().multiplyScalar(outer),localDir.clone().negate()).intersectObject(probe,false);
 mat.dispose();if(!hits.length)throw Error('Surface intersection missing');
 const ratio=b.radiusKm/skyMeshGeoR(src,id),surfaceKm=hits[0].point.length()*ratio,h=feet*.0003048,range=surfaceKm+h,center=bodyPositionKm(id);
 const up=dir.clone(),tangent=new THREE.Vector3(0,1,0).projectOnPlane(up);if(tangent.lengthSq()<.01)tangent.set(1,0,0).projectOnPlane(up);tangent.normalize();
 const pitch=-6*Math.PI/180,forward=tangent.multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch));
 try{
  destinationView={id,rangeKm:range,offset:dir.toArray(),observerKm:center.map((v,i)=>v+dir.toArray()[i]*range),horizonDirection:forward.toArray(),surfaceRadiusKm:surfaceKm};
  const cap=UniverseDestinationCapture(1920,1080);
  return {...cap,feet,altitudeM:(range-surfaceKm)*1000,surfaceRadiusKm:surfaceKm,expectedAltitudeM:feet*.3048,pitchDeg:-6,reference: ['jupiter','saturn','uranus','neptune'].includes(id)?'reference cloud-top ellipsoid, not solid ground':'physical reference mesh',atmosphere:UniversePhysicalAtmosphere.profiles[id]?.source||'airless',terrainSource:terrain?.source||(id==='phobos'?measuredShapes.get(id)?.source:null),terrainCoverage:terrain?'global measured relief':id==='phobos'?'measured shape':'global image on reference ellipsoid; local elevations unavailable'};
 }finally{destinationView=old;}
};
// QA flight-height observation: same continuous Earth, actual altitude in metres.
// No orbit or spacecraft state is invented. Camera pitch remains fixed relative to local level.
if(new URLSearchParams(location.search).has('altitudeqa'))window.UniverseEarthAltitudeCapture=async function(feet){
 if(!surfaceActive||currentSurf?.id!=='earth'||!(feet>0))throw Error('Enter Earth surface first');
 const g=surfCache.earth,sky=g.userData.sky;
 const old={size:renderer.getSize(new THREE.Vector2()),dpr:renderer.getPixelRatio(),pos:surfCamera.position.clone(),quat:surfCamera.quaternion.clone(),near:surfCamera.near,far:surfCamera.far,fov:surfCamera.fov,aspect:surfCamera.aspect,mask:surfCamera.layers.mask,bg:surfScene.background.clone(),frozen:qaFrozen};
 const holder=g.userData.altitudeObserver||(g.userData.altitudeObserver={padPos:new THREE.Vector3(0,1.7,0)});
 const before=g.children.slice();
 const state=await UniverseContinuousEarth.attach(THREE,holder,g,surfScene);
 if(!state.ready||!state.atmosphere)throw Error('Actual Earth and physical atmosphere required');
 if(!holder.flightObjects)holder.flightObjects=g.children.filter(o=>!before.includes(o));
 const visible=g.children.map(o=>[o,o.visible]);qaFrozen=true;
 try{
  for(const o of g.children)if(!o.isLight&&!holder.flightObjects.includes(o))o.visible=false;
  if(state.tiles?.parent)state.tiles.parent.visible=true;else state.globe.visible=true;
  state.atmosphere.mesh.visible=true;state.clouds.visible=!!state.clouds.material.alphaMap;
  // The integrated atmosphere is driven by the same date-dependent local sun.
  if(sky?.last?.sun){const q=sky.last.sun;state.atmosphere.setSun(dirYP(q.yaw,q.pitch));if(sky.sunLight){sky.sunLight.position.copy(dirYP(q.yaw,q.pitch)).multiplyScalar(120);sky.sunLight.intensity=2.4;}}
  const h=feet*.3048,origin=state.origin,heading=0,pitch=-6*Math.PI/180;
  renderer.setPixelRatio(1);renderer.setSize(1920,1080,false);
  surfCamera.layers.set(0);surfCamera.near=10;surfCamera.far=40000000;surfCamera.fov=60;surfCamera.aspect=1920/1080;surfCamera.updateProjectionMatrix();
  surfCamera.position.copy(origin).add(new THREE.Vector3(0,h,0));
  surfCamera.lookAt(surfCamera.position.clone().add(new THREE.Vector3(Math.sin(heading)*Math.cos(pitch),Math.sin(pitch),-Math.cos(heading)*Math.cos(pitch))));
  const measured=state.update(surfCamera);
  if(state.tiles?.settle)await state.tiles.settle(surfCamera,feet===30000?14000:3500);
  // The continuous atmosphere is on layer 2, not terrain layer 0.
  // Composite its integrated radiance over the globe without clearing
  // the ground color. The QA capture must use the actual scattering mesh.
  const background=surfScene.background,autoClear=renderer.autoClear;
  try{
   renderer.autoClear=true;surfCamera.layers.set(0);renderer.render(surfScene,surfCamera);
   state.atmosphere.update(surfCamera);
   renderer.autoClear=false;surfScene.background=null;surfCamera.layers.set(2);
   renderer.render(surfScene,surfCamera);
  }finally{surfScene.background=background;renderer.autoClear=autoClear;surfCamera.layers.set(0);}
  return {png:renderer.domElement.toDataURL('image/png'),feet,altitudeM:measured,expectedAltitudeM:h,horizonDipDeg:Math.acos(UniverseContinuousEarth.R/(UniverseContinuousEarth.R+h))*180/Math.PI,horizonDistanceKm:Math.sqrt(h*(2*UniverseContinuousEarth.R+h))/1000,fov:60,pitchDeg:-6,latitude:28.6084,longitude:-80.6043,date:new Date(simMs).toISOString(),physicalAtmosphere:true,atmospherePass:'integrated radiance over terrain',terrain:state.relief,tiles:state.tiles?.stats?{...state.tiles.stats}:null,texture:'NASA Blue Marble 8192 x 4096',clouds:state.clouds.visible};
 }finally{for(const [o,v] of visible)o.visible=v;for(const o of holder.flightObjects)o.visible=false;surfCamera.position.copy(old.pos);surfCamera.quaternion.copy(old.quat);surfCamera.near=old.near;surfCamera.far=old.far;surfCamera.fov=old.fov;surfCamera.aspect=old.aspect;surfCamera.layers.mask=old.mask;surfCamera.updateProjectionMatrix();renderer.setPixelRatio(old.dpr);renderer.setSize(old.size.x,old.size.y,false);surfScene.background.copy(old.bg);qaFrozen=old.frozen;}
};
function closeDestinationPicker(){document.getElementById('destPicker').hidden=true;if(typeof flight!=='undefined'&&flight){flight.retargetPlan=null;flight.retargetTarget=null;}}
function updateDestinationFooter(){
 var R=window.UniverseRealism,b=R.BODIES[destState.to];
 var sel=document.getElementById('destSelected'),landBtn=document.getElementById('destLandMode'),
  orbitBtn=document.getElementById('destOrbitMode'),wrap=document.getElementById('destOrbitWrap'),
  go=document.getElementById('destGo'),read=document.getElementById('destOrbitReadout');
 if(!b){sel.textContent='Pick a destination';go.disabled=true;return}
 var sep=currentSeparation(destState.from,destState.to);
 sel.textContent=b.name+' · '+fmtKm(sep.km);
 var canLand=canLandOn(b.id),canDeck=false;
 landBtn.disabled=!(canLand||canDeck);
 landBtn.textContent='🌍 Land';
 if(!(canLand||canDeck))destState.mode='orbit';
 landBtn.setAttribute('aria-pressed',destState.mode==='land'?'true':'false');
 orbitBtn.setAttribute('aria-pressed',destState.mode==='orbit'?'true':'false');
 /* FIX3 item 16 — landing spot in the picker itself: when landing on a
    world with a global DEM, lat/lon inputs choose any spot on it; the
    values ride destState into startRealTravel → enterAtmosphere. */
 var where=document.getElementById('destLandWhere');
 if(where){var showWhere=destState.mode==='land'&&hasGlobalDem(destState.to);where.style.display=showWhere?'flex':'none';
  if(showWhere){var _la=parseFloat(document.getElementById('destLat').value),_lo=parseFloat(document.getElementById('destLon').value);
   destState.lat=isFinite(_la)?_la:null;destState.lon=isFinite(_lo)?_lo:null;}
  else{destState.lat=null;destState.lon=null;}}
 wrap.style.display=destState.mode==='orbit'?'flex':'none';
 if(destState.mode==='orbit'){
  var state=makeOrbitState(b.id,destState.orbitKm);
  destState.orbitKm=state.distanceKm;
  syncOrbitInputs(document.getElementById('destOrbitRange'),document.getElementById('destOrbitNum'),state);
  read.textContent=orbitReadoutText(b.id,state);
 }else read.textContent='';
 // Package 3: retargeting a Newtonian flight in progress. The Go
 // button becomes two-step: first click computes the Hohmann +
 // plane-change plan against the maneuver Δv budget, second click
 // (same destination) burns. The plan is shown here, never refused.
 if(typeof flight!=='undefined'&&flight.active&&flight.physical&&!flight.arrived&&FLIGHT_TARGETS[destState.to]){
  if(flight.retargetPlan&&flight.retargetTarget===destState.to){
   var p=flight.retargetPlan;
   read.textContent='Retarget: '+(p.totalDeltaVMps/1000).toFixed(2)+' km/s needed (Hohmann '+
    ((Math.abs(p.dv1Mps)+Math.abs(p.dv2Mps))/1000).toFixed(2)+
    (p.planeChangeMps>1?' + plane change '+(p.planeChangeMps/1000).toFixed(2):'')+
    '), maneuver budget '+(flight.deltaV?(flight.deltaV.remainingMps/1000).toFixed(1):'?')+
    ' km/s · transfer ~'+fmtDur(p.transferTimeS)+
    (p.warning?' · ⚠ '+p.warning:'');
   go.textContent='🔥 Burn — confirm retarget';
  }else{
   read.textContent='Newtonian flight active — Go computes a retarget plan (Hohmann + plane change) against the maneuver Δv budget. An unaffordable plan warns and still burns on confirmation.';
   go.textContent='→ Plan retarget';
  }
  go.disabled=false;
  return;
 }
 var _tm=document.getElementById('destTravelMode');
 if(_tm){_tm.hidden=!isObservation();
  document.getElementById('destFlyMode').setAttribute('aria-pressed',destState.travel!=='teleport'?'true':'false');
  document.getElementById('destTeleportMode').setAttribute('aria-pressed',destState.travel==='teleport'?'true':'false');}
 go.disabled=destState.from===destState.to;
 go.textContent=isObservation()?(destState.travel==='teleport'?'⚡ Teleport':'🚀 Fly there'):'→ Go';
}
/* Package 3: two-step ship retargeting from the destination picker.
 * While a Newtonian flight is active, picking a new destination does
 * not start cinematic travel — it plans a maneuver. First call
 * computes the plan (Hohmann + plane change, Sun-centred) and stores
 * it on the flight for the footer to show; a second call for the same
 * destination executes the departure burn through the physics,
 * spends the maneuver budget (overdraft allowed, never refused) and
 * hands the autopilot the new target. Returns false when retargeting
 * does not apply (no Newtonian flight, or not a flyable target), so
 * the caller falls through to cinematic travel. */
function retargetFlight(to){
 var R=window.UniverseRetarget;
 if(!R||typeof flight==='undefined'||!flight.active||!flight.physical||flight.arrived)return false;
 if(!FLIGHT_TARGETS[to])return false;
 var muSun=UniversePhysics.bodies.sun[1];
 var target=flightTarget(to,simMs); if(!target)return false;
 if(flight.retargetPlan&&flight.retargetTarget===to){
  var res=R.executeRetarget(flight.physical,flight.retargetPlan,flight.deltaV);
  flight.targetKey=to; flight.arrived=false; flight.t=0;
  flight.initialRange=UniversePhysics.norm(UniversePhysics.sub(target.p,flight.physical.p));
  flight.range=flight.initialRange;
  flight.speedNote=' · retargeted mid-flight'+(res.warning?' · ⚠ overdrew the maneuver budget':'');
  flight.retargetPlan=null; flight.retargetTarget=null;
  closeDestinationPicker(); updateFlightUI();
  return true;
 }
 flight.retargetPlan=R.planRetarget(muSun,flight.physical,target,flight.deltaV);
 flight.retargetTarget=to;
 updateDestinationFooter(); updateFlightUI();
 return true;
}
function openDestinationPicker(from){
 var R=window.UniverseRealism;if(!R)return;
 destState.from=from||simLocationId||(currentSurf&&currentSurf.id)||'earth';
 if(!destState.to||destState.to===destState.from)destState.to=destState.from==='moon'?'earth':'moon';
 var picker=document.getElementById('destPicker'),list=document.getElementById('destList');
 document.getElementById('destFrom').textContent=(R.BODIES[destState.from]?R.BODIES[destState.from].name:destState.from)+' →';
 list.innerHTML='';
 var groups=R.destinations(),labels={moons:'🌙 Moons',planets:'🪐 Planets',other:'🛰 Other objects'};
 ['moons','planets','other'].forEach(function(group){
  var h=document.createElement('h4');h.textContent=labels[group];list.appendChild(h);
  groups[group].forEach(function(b){
   if(b.id===destState.from)return;
   var sep=currentSeparation(destState.from,b.id);
   var btn=document.createElement('button');btn.type='button';btn.className='dest-item';
   btn.dataset.dest=b.id;btn.setAttribute('aria-pressed',destState.to===b.id?'true':'false');
   var parent=b.parent&&R.BODIES[b.parent]?R.BODIES[b.parent].name:'';
   var badge=canLandOn(b.id)?'LAND':'ORBIT';
   btn.innerHTML='<span><b></b><small></small></span><span class="dest-badge"></span>';
   btn.querySelector('b').textContent=b.name;
   btn.querySelector('small').textContent=fmtKm(sep.km);
   btn.querySelector('.dest-badge').textContent=badge;
   btn.onclick=function(){
    destState.to=b.id;
    destState.mode=canLandOn(b.id)?'land':'orbit';
    destState.orbitKm=R.orbitBounds(b.id).defaultKm;
    destState.lat=null;destState.lon=null;
    var _dla=document.getElementById('destLat'),_dlo=document.getElementById('destLon');
    if(_dla)_dla.value='';if(_dlo)_dlo.value='';
    list.querySelectorAll('.dest-item').forEach(function(x){x.setAttribute('aria-pressed',x.dataset.dest===b.id?'true':'false')});
    updateDestinationFooter();
   };
   list.appendChild(btn);
  });
 });
 var b=R.BODIES[destState.to];
 destState.mode=(b&&canLandOn(b.id))?'land':'orbit';
 if(destState.orbitKm==null&&b)destState.orbitKm=R.orbitBounds(b.id).defaultKm;
 picker.hidden=false;
 updateDestinationFooter();
}
function bindCabinView(container,id,flightState){
 let button=document.getElementById(id);if(!button){button=document.createElement('button');button.id=id;button.type='button';container.append(button);}
 button.textContent='Inside Crew Dragon';button.disabled=false;
 let selector=document.getElementById(id+'View');
 if(!selector){selector=document.createElement('select');selector.id=id+'View';selector.setAttribute('aria-label','Crew Dragon camera position');for(const [value,label] of [['cabin','Cabin overview'],['screens','Cockpit screens — straight on'],['window-fwd','Window 1 — straight out'],['window-side','Window 2 — straight out']]){const o=document.createElement('option');o.value=value;o.textContent=label;selector.append(o);}container.append(selector);}
 selector.value='cabin';
 async function select(mode){
  const f=flightState();if(!f||f.state?.lander||f.state?.returnVehicle?.kitAttached)return;
  button.disabled=true;button.textContent='Loading original cabin…';
  try{const M=await prepareCleanDragon();if(flightState()!==f)return;if(!M.cabinCamera)throw Error('Authored cabin camera unavailable');
   f.cabinView=true;f.cabinMode=mode;f.cameraOrbit={yaw:0,pitch:0,zoom:1};selector.value=mode;
   if(f===simOrbit)f.cleanDragonChase=true;else f.chase=true;
   const chase=document.getElementById(f===simOrbit?'orbitCleanDragonChase':'physicalChase');if(chase)chase.textContent='Return to observer';
   button.textContent='Outside Crew Dragon';
  }catch(e){if(flightState()===f){button.textContent='Retry cabin';console.warn(e);}}finally{if(flightState()===f)button.disabled=false;}
 }
 selector.onchange=()=>select(selector.value);
 button.onclick=()=>{const f=flightState();if(!f)return;if(f.cabinView){f.cabinView=false;button.textContent='Inside Crew Dragon';return;}select(selector.value);};
 return button;
}
function enterOrbit(id,orbitKm,phaseDeg){
 document.getElementById('physicalViewCtl').hidden=true;physicalTransfer=null;window.UniverseEphemeris?.release();var R=window.UniverseRealism,state=makeOrbitState(id,orbitKm);
 var prior=destinationView,pk=bodyPositionKm(id),axis=prior&&prior.observerKm&&pk?new THREE.Vector3(prior.observerKm[0]-pk[0],prior.observerKm[1]-pk[1],prior.observerKm[2]-pk[2]).normalize():prior&&prior.id===id?new THREE.Vector3(...prior.offset):new THREE.Vector3(...pk).negate().normalize();
 if(axis.lengthSq()<.1)axis.set(1,.4,.2).normalize();
 if(!prior||(!prior.observerKm&&prior.id!==id)){var side=new THREE.Vector3().crossVectors(axis,new THREE.Vector3(0,1,0)).normalize();axis.addScaledVector(side,.55).add(new THREE.Vector3(0,.45,0)).normalize();}
 const orbitTangent=new THREE.Vector3(0,1,0).cross(axis);if(orbitTangent.lengthSq()<.001)orbitTangent.set(1,0,0).cross(axis);const orbitNormal=axis.clone().cross(orbitTangent).normalize();
 simLocationId=id;lastPickedOrbitKm[id]=state.distanceKm;simOrbit={id:id,orbitKm:state.distanceKm,phaseDeg:phaseDeg,angle:0,last:performance.now(),lastEpoch:simMs,initialOffset:axis.toArray(),orbitNormal:orbitNormal.toArray(),rendezvous:state.rendezvous};
 /* FIX3 item 12 (unified) — leaving the surface for the main scene: the
    borrowed globe meshes go back before the orbit view renders. */
 if(typeof skyReturnAll==='function')skyReturnAll();
 surfaceActive=false;currentSurf=null;exitingSurface=false;
 document.body.classList.remove('surfacing','surf-open');
 var ov=document.getElementById('travelOv');ov.hidden=false;
 document.getElementById('orbitCtl').hidden=false;
 document.getElementById('orbitDistLabel').textContent='↔';
 document.getElementById('orbitLand').hidden=isSimulationEntry()||!canLandOn(id);const powered=['moon','mars'].includes(id),deorbitButton=document.getElementById('physicalDeorbit');deorbitButton.textContent=powered?'Powered descent':'Physical deorbit';
 const _obsOrbit=isObservation();
 let fields=document.getElementById('physicalSiteFields');
 if(_obsOrbit){
  /* Observation orbit is a view state: no descent vehicle/coordinate/
     plane fields, no deorbit, no Dragon chase/cabin are created. */
  if(fields)fields.style.display='none';
  deorbitButton.hidden=true;
  ['orbitCleanDragonChase','orbitDragonCabin','orbitDragonCabinView'].forEach(function(_id){var _e=document.getElementById(_id);if(_e)_e.hidden=true;});
 }else{
 if(!fields){fields=document.createElement('div');fields.id='physicalSiteFields';fields.style.cssText='display:flex;gap:.3rem;flex-wrap:wrap;align-items:center';const label=document.createElement('span');label.textContent='Descent vehicle · optional coordinates';fields.append(label);const sel=document.createElement('select');sel.id='physicalVehicle';sel.setAttribute('aria-label','Powered descent vehicle');for(const [value,name] of [['dragon','Original LUNX Crew Dragon'],['generic','Separate generic test lander'],['dragon-x','Dragon X landing kit (inactive)']]){const o=document.createElement('option');o.value=value;o.textContent=name;o.disabled=value==='dragon-x';sel.append(o);}sel.value='dragon';fields.append(sel);for(const [key,min,max] of [['Lat',-90,90],['Lon',-180,180]]){const el=document.createElement('input');el.type='number';el.min=min;el.max=max;el.step='any';el.placeholder=key+'°';el.id='physicalSite'+key;el.setAttribute('aria-label','Landing target '+key);el.style.width='76px';fields.append(el);}const plane=document.createElement('input');plane.type='number';plane.min=-30;plane.max=30;plane.step='any';plane.placeholder='Plane ±°';plane.id='physicalPlaneDeg';plane.setAttribute('aria-label','Optional signed orbital plane correction in degrees before untargeted descent');plane.style.width='90px';fields.append(plane);const exp=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.id='physicalExperimental';exp.append(check,document.createTextNode('Experimental descent (allow failed fuel preview)'));fields.append(exp);deorbitButton.parentElement.insertBefore(fields,deorbitButton);}
 let orbitChase=document.getElementById('orbitCleanDragonChase');if(!orbitChase){orbitChase=document.createElement('button');orbitChase.id='orbitCleanDragonChase';orbitChase.type='button';deorbitButton.parentElement.insertBefore(orbitChase,deorbitButton);}orbitChase.textContent='Show original Dragon';orbitChase.hidden=false;orbitChase.disabled=false;orbitChase.onclick=async()=>{const orbit=simOrbit;if(!orbit)return;if(orbit.cleanDragonChase){orbit.cleanDragonChase=false;orbit.cabinView=false;const cabin=document.getElementById('orbitDragonCabin');if(cabin)cabin.textContent='Inside Crew Dragon';orbitChase.textContent='Show original Dragon';return;}orbitChase.disabled=true;orbitChase.textContent='Loading Dragon…';try{await prepareCleanDragon(p=>{if(simOrbit===orbit&&p.total)orbitChase.textContent='Loading '+Math.round(100*p.done/p.total)+'%';});if(simOrbit===orbit){orbit.cleanDragonChase=true;orbitChase.textContent='Return to observer';}}catch(e){if(simOrbit===orbit)orbitChase.textContent='Retry Dragon';console.warn(e);}finally{if(simOrbit===orbit)orbitChase.disabled=false;}};
 bindCabinView(deorbitButton.parentElement,'orbitDragonCabin',()=>simOrbit);
 fields.style.display=(powered||id==='earth'?'flex':'none');const vehicleSel=document.getElementById('physicalVehicle');if(vehicleSel){const generic=vehicleSel.querySelector('option[value="generic"]');if(generic)generic.textContent=id==='earth'?'Original clean Dragon':'Generic test lander';}document.getElementById('physicalDeorbit').hidden=state.rendezvous||!UniverseObserver.body(id)?.solid||state.distanceKm<=R.BODIES[id].radiusKm+20;
 }
 syncOrbitInputs(document.getElementById('orbitDistRange'),document.getElementById('orbitDistNum'),state);
 setDestinationView(id,state.distanceKm,orbitDestinationDirection(simOrbit));
 document.getElementById('travelTxt').textContent='🛰 '+R.BODIES[id].name;
 document.getElementById('orbitReadout').textContent=orbitReadoutText(id,state);
 clearTravelStep();
 var tick=function(now){
  if(!simOrbit||simOrbit.id!==id)return;
  var dt=Math.min(0.1,(now-simOrbit.last)/1000);simOrbit.last=now;
  var st=makeOrbitState(id,simOrbit.orbitKm);
  var elapsed=(simMs-(simOrbit.lastEpoch??simMs))/1000;simOrbit.lastEpoch=simMs;
  simOrbit.angle=(simOrbit.angle+elapsed*(st.periodSec?2*Math.PI/st.periodSec:0))%(2*Math.PI);
  setDestinationView(id,st.distanceKm,orbitDestinationDirection(simOrbit));
  queueTravelStep(tick);
 };
 queueTravelStep(tick);
 /* Panel view fix: apply the sim clock context immediately so the
    observatory bottom bar never flashes over the orbit panel. */
 if(typeof syncClockProfile==='function')syncClockProfile();
}
function updateOrbitDistance(km){
 if(!simOrbit)return;
 var state=makeOrbitState(simOrbit.id,km);simOrbit.orbitKm=state.distanceKm;lastPickedOrbitKm[simOrbit.id]=state.distanceKm;
 syncOrbitInputs(document.getElementById('orbitDistRange'),document.getElementById('orbitDistNum'),state);
 document.getElementById('orbitReadout').textContent=orbitReadoutText(simOrbit.id,state);
 setDestinationView(simOrbit.id,state.distanceKm,orbitDestinationDirection(simOrbit));
 document.getElementById('travelTxt').textContent='🛰 '+window.UniverseRealism.BODIES[simOrbit.id].name;
}
/* Departure throughput (owner bug 2026-12-14): the transfer step loop
 * capped budget at 3,600 sim-s/frame, 120 substeps, ds=0.5 s near
 * Earth — applied warp near Earth topped out ~1,200x at 20 fps even
 * with 30 d/s requested, so a proven Moon departure (46 sim-days)
 * looked parked forever. Propulsion cruise/departure now uses the
 * headless-proven substeps (5 s near Earth, 10 s near the Moon,
 * 60 s far — tests/heavy-moon-departure.test.mjs) with a larger
 * per-frame budget (guidance phases capped ds<=10 s: ds=60 phasing
 * coast measurably skipped the final-burn window at high warp);
 * gravity points refresh at most every 300 sim-s
 * and advance linearly between refreshes (attractor error <0.3 km).
 * Deorbit/lander/return-entry keep the fine path unchanged. */
const PT_FAST={budgetCap:86400,substeps:480,dsNearEarth:5,dsNearMoon:10,dsFar:60,pointsRefreshS:300};
/* Guidance phase in owner words — the state interface the mobile
 * walkthrough consumes (also dispatched as 'universe-flight-phase'
 * CustomEvents and exposed in physicalTransferReport). */
function physicalGuidanceLabel(f){
 const phase=f?.state?.propulsion?.guidancePhase,to=f?.to;
 const name=to?to[0].toUpperCase()+to.slice(1):'destination';
 if(f?.parking)return 'Earth parking orbit'+(f.requestedDestination&&f.requestedDestination!=='earth'?' — '+f.requestedDestination+' departure not armed (no declared fuel)':'');
 switch(phase){
  case 'departure':return 'Departure burns — raising apoapsis toward '+name+' phasing orbit';
  case 'phasing':return 'Phasing orbit — aligning plane and timing for '+name+' window';
  case 'final':return 'Final departure burn to '+name;
  case 'transfer':return 'Transfer coast to '+name;
  case 'arrival':return 'Arrival / capture burn at '+name;
  case 'lunar-orbit':return 'Lunar orbit captured';
  case 'lunar-circularise':return 'Circularising lunar orbit';
  case 'rephase':return 'Re-phasing for '+name+' window';
  case 'return-wait':return 'Lunar orbit — waiting for Earth return window';
  case 'return-tei-armed':return 'Return burn armed — next perilune';
  case 'return-tei':return 'Trans-Earth injection burn';
  case 'return-deorbit':return 'Return to Earth — deorbit burn';
  case 'return-coast':return 'Return coast to Earth';
  case 'return-correction':return 'Return correction burn';
  case 'earth-entry':return 'Earth entry';
  default:return 'Physical transfer to '+name;
 }
}
function startPhysicalTransfer(to,opts={}){
 if(!opts.launchHandoff){try{anticipateTransition(to==='earth'?'return':'destination-change');}catch(e){}}
 if(isObservation())return false; /* physics belongs to Simulation */
 if(!simOrbit&&!physicalTransfer&&!opts.launchHandoff)return false;
 const P=UniversePhysics,R=UniverseRealism,b=R.BODIES[to],source=opts.launchHandoff?'earth':simOrbit?.id||physicalTransfer?.to;
 if(!b?.muKm3S2||!bodyPositionKm(to)||(source===to&&!opts.deorbit&&!opts.launchHandoff))return false;
 if(physicalTransfer?.state.propulsion&&(opts.deorbit||physicalTransfer.stop||physicalTransfer.state.propulsion.fuelKg<=1e-8))return false;
 /* Warn-and-allow (owner bug 2026-12-14): an insufficient declaration
  * must never silently refuse departure and park the ship. The burn is
  * attempted with what is aboard; physics decides. Warning is set on
  * the transfer below. */
 if(opts.deorbit&&(!simOrbit||!UniverseObserver.body(to)?.solid||simOrbit.rendezvous))return false;
 if(opts.deorbit&&opts.vehicle==='dragon'&&to!=='earth')return false;
 if(opts.vehicle==='dragon-x'&&(!opts.deorbit||(!P.landerProfiles[to]&&to!=='earth')||!destinationDragonX))return false;
 const epoch=simMs,old=physicalTransfer,ephemeris=window.UniverseEphemeris?.pin(),fromCenter=physicalBody(source,epoch),destination=physicalBody(to,epoch);
 const bodyVelocity=(id,ms)=>P.sub(physicalBody(id,ms+500),physicalBody(id,ms-500));
 let initial;
 if(opts.launchHandoff){const h=opts.launchHandoff;initial=P.start(h.p,h.v);initial.propulsion={...h.propulsion};initial.missionElapsedOffset=h.missionElapsedOffset||0;}
 else if(old){initial=P.start(old.state.p,old.state.v);initial.proper=old.state.proper;initial.distance=old.state.distance;initial.missionElapsedOffset=(old.state.missionElapsedOffset||0)+old.state.elapsed;if(old.state.propulsion){initial.propulsion={...old.state.propulsion};if(to==='earth'&&initial.propulsion.guidancePhase&&!initial.propulsion.guidancePhase.startsWith('return-')&&initial.propulsion.guidancePhase!=='earth-entry'){initial.propulsion.returnToEarth=true;initial.propulsion.guidancePhase=['lunar-orbit','arrival','lunar-circularise'].includes(initial.propulsion.guidancePhase)?'return-wait':'return-deorbit';initial.propulsion._marsPlan=null;}}}
 else{const rel=P.mul(orbitDestinationDirection(simOrbit),simOrbit.orbitKm*1000),eye=P.add(fromCenter,rel),mu=P.bodies[source]?.[1];if(!mu){window.UniverseEphemeris?.release();return false;}
  const tangent=UniverseObserver.circular(mu,P.norm(rel),rel,simOrbit.orbitNormal||[0,1,0],0).v;initial=P.start(eye,P.add(bodyVelocity(source,epoch),tangent));}
 // A requested geographic site gets an actual departure-window preview
 // before we leave the current orbit. Unreachable sites remain in orbit.
 let landingPlan=null,targetSite=null,planeNormal=null,fuelPreview=null;
 if(opts.deorbit&&opts.vehicle==='dragon-x'&&P.landerProfiles[to]){
  const rel=P.sub(initial.p,fromCenter),v=P.sub(initial.v,bodyVelocity(to,epoch)),rotH=planetRecs[to]?.el.rotH||(to==='moon'?655.72:24.6229);
  fuelPreview=P.previewDragonXLanding(to,rel,v,canonicalBodyOmega(to,epoch),Number(document.getElementById('flightThrust')?.value??P.G0));
  if(!fuelPreview?.ok&&!opts.allowUnviable){window.UniverseEphemeris?.release();document.getElementById('orbitReadout').textContent='Dragon X fuel preview predicts an unsuccessful landing with the heavier kit. Choose a different vehicle or explicitly enable experimental descent.';return false;}
 }
 if(opts.deorbit&&P.landerProfiles[to]&&Number.isFinite(opts.planeDeg)&&Math.abs(opts.planeDeg)>.001){
  const rel=P.sub(initial.p,fromCenter),v=P.sub(initial.v,bodyVelocity(to,epoch)),normal=new THREE.Vector3(...rel).cross(new THREE.Vector3(...v)).normalize().toArray();
  if(Math.abs(opts.planeDeg)>30||Number.isFinite(opts.lat)||Number.isFinite(opts.lon)||P.norm(rel)-P.bodies[to][0]<180000){window.UniverseEphemeris?.release();document.getElementById('orbitReadout').textContent='Plane correction requires a parking orbit above 180 km, ±30° maximum, and no geographic target.';return false;}
  planeNormal=P.rotateAxis(normal,rel,opts.planeDeg*D2R);
  const preview=P.start(initial.p,initial.v);P.beginPoweredLanding(preview,to,opts.vehicle==='dragon-x'?'dragon-x':'generic');
  if(!P.beginPlaneChange(preview,{p:fromCenter,v:bodyVelocity(to,epoch)},planeNormal)){window.UniverseEphemeris?.release();document.getElementById('orbitReadout').textContent='Plane correction exceeds maneuver limits';return false;}
 }
 if(opts.deorbit&&P.landerProfiles[to]&&Number.isFinite(opts.lat)&&Number.isFinite(opts.lon)){
  targetSite={lat:Math.max(-90,Math.min(90,opts.lat)),lon:((opts.lon+540)%360)-180};
  const dir=new THREE.Vector3(...UniverseObserver.bodyFixedDirection(targetSite.lat,targetSite.lon)).applyQuaternion(bodyOrientation(to,epoch)).toArray();
  const omega=canonicalBodyOmega(to,epoch);
  const lim=Number(document.getElementById('flightThrust')?.value??P.G0);
  landingPlan=P.planLandingWindow(to,P.sub(initial.p,fromCenter),P.sub(initial.v,bodyVelocity(to,epoch)),omega,dir,lim,opts.vehicle==='dragon-x'?'dragon-x':'generic');
  if(landingPlan.status!=='candidate window'){
   window.UniverseEphemeris?.release();
   const miss=Number.isFinite(landingPlan.estimatedMissM)?' · estimated miss '+fmtKm(landingPlan.estimatedMissM/1000):'';
   document.getElementById('orbitReadout').textContent='Target not reachable from current orbit · '+landingPlan.status+miss+' · adjust orbit plane or choose another site';
   return false;
  }
 }
 clearTravelStep();
 const departureRange=simOrbit?.orbitKm*1000||0;simOrbit=null;const desiredRange=makeOrbitState(to,opts.orbitKm||b.radiusKm+400).distanceKm*1000;
 const deorbit=opts.deorbit?{remaining:P.retrogradeDeltaV(b.muKm3S2*1e9,departureRange,b.radiusKm*1000-10000),burned:0}:null;
 if(deorbit&&to==='earth'){if(opts.vehicle==='dragon-x')P.beginDragonXReturn(initial,opts.kitFuelKg??0,opts.shieldCondition??1);else P.beginEarthReturn(initial,opts.shieldCondition??1);if(!initial.propulsion){initial.propulsion={dryKg:P.dragonReturn.massKg,fuelKg:500,ispS:300,thrustN:1600,fuelSource:'standalone reference reserve (provisional)',actualThrustN:0,massFlowKgS:0};}initial.returnVehicle.massKg=initial.propulsion.dryKg+initial.propulsion.fuelKg;}
 if(deorbit&&P.landerProfiles[to]){P.beginPoweredLanding(initial,to,opts.vehicle==='dragon-x'?'dragon-x':'generic');initial.lander.legFraction=0;if(initial.lander.vehicle==='dragon-x')initial.lander.tps=P.dragonXThermalState(opts.shieldCondition??1);deorbit.remaining=0;if(landingPlan){initial.lander.departureWaitS=landingPlan.waitS;if(landingPlan.waitS>0)initial.lander.phase='await-window';}else if(planeNormal){P.beginPlaneChange(initial,{p:fromCenter,v:bodyVelocity(to,epoch)},planeNormal);}}
 const direction=P.unit(P.sub(initial.p,destination)),targetAxis=new THREE.Vector3(...direction),targetTangent=new THREE.Vector3(0,1,0).cross(targetAxis);if(targetTangent.lengthSq()<.001)targetTangent.set(1,0,0).cross(targetAxis);const targetNormal=targetAxis.clone().cross(targetTangent).normalize().toArray();physicalTransfer={to,from:source,fromLaunch:!!(opts.fromLaunch||old?.fromLaunch),requestedDestination:opts.requestedDestination||old?.requestedDestination||to,epoch,state:initial,desiredRange,direction,targetNormal,ephemeris,landingPlan,targetSite,fuelPreview,departureAltitudeM:P.norm(P.sub(initial.p,fromCenter))-(P.bodies[source]?.[0]||0),coasting:!!opts.parking,parking:!!opts.parking,arrived:false,appliedWarp:0,stop:null,deorbit,look:opts.deorbit||opts.parking?'horizon':'target'};
 if(initial.propulsion&&to!=='earth'&&!deorbit){const p=initial.propulsion,available=p.ispS*P.G0*Math.log((p.dryKg+p.fuelKg)/p.dryKg),minimum=lcMinimumDepartureDv(initial.p,initial.v,to,epoch);if(available<minimum)physicalTransfer.departureWarning='Available Δv '+Math.round(available)+' m/s is below the ideal departure lower bound '+Math.round(minimum)+' m/s — departure attempted with declared fuel; physics decides.';}
 const ov=document.getElementById('travelOv'),txt=document.getElementById('travelTxt');ov.hidden=false;document.getElementById('orbitCtl').hidden=true;document.getElementById('physicalViewCtl').hidden=true;document.getElementById('physicalLook').textContent=opts.deorbit?'Look at target':'Look at horizon';window.__travelPlan=null;
 const viewCtl=document.getElementById('lcMissionCtl')||document.getElementById('physicalViewCtl'); /* owner 2026-12-15: mission controls live in HUD, never observatory panel in Simulation */
 let retarget=document.getElementById('physicalRetargetLaunch');if(!retarget){retarget=document.createElement('button');retarget.id='physicalRetargetLaunch';retarget.type='button';retarget.textContent='Change destination';viewCtl.append(retarget);}
 retarget.hidden=!initial.propulsion;retarget.onclick=()=>{if(physicalTransfer?.state.propulsion&&!physicalTransfer.stop)openDestinationPicker(physicalTransfer.to);};
 let propStatus=document.getElementById('physicalLaunchPropulsion');if(!propStatus){propStatus=document.createElement('span');propStatus.id='physicalLaunchPropulsion';viewCtl.append(propStatus);}
 propStatus.hidden=!initial.propulsion;
 /* In-orbit fuel declaration (full user control during flight):
  * declare additional propulsion-kit fuel in parking orbit or en
  * route; mass is added honestly and burn physics stays exact. */
 let fuelCtl=document.getElementById('physicalFuelDeclare');
 if(!fuelCtl){fuelCtl=document.createElement('label');fuelCtl.id='physicalFuelDeclare';fuelCtl.style.cssText='display:flex;align-items:center;gap:.35rem;flex-wrap:wrap';
  const title=document.createElement('span');title.textContent='Declare maneuver fuel (kg)';
  const input=document.createElement('input');input.type='number';input.min='0';input.max='40000';input.step='10';input.value='0';input.id='physicalFuelKg';input.setAttribute('aria-label','Additional declared maneuver fuel in kilograms');input.style.maxWidth='min(32vw,120px)';
  const btn=document.createElement('button');btn.type='button';btn.textContent='Declare fuel';
  btn.onclick=()=>{const f=physicalTransfer;if(!f?.state.propulsion||f.stop)return;const added=lcDeclareTopUp(f.state.propulsion,parseFloat(input.value));if(added>0){input.value='0';if(f.parking&&f.requestedDestination&&f.requestedDestination!=='earth'&&f.state.propulsion.fuelKg>0){/* Declaring fuel in parking orbit arms the requested departure at once — never coast silently with a destination set. */startPhysicalTransfer(f.requestedDestination,{});}else{f.departureWarning=null;if(f.parking)f.coasting=true;}}};
  fuelCtl.append(title,input,btn);viewCtl.append(fuelCtl);}
 fuelCtl.style.display=initial.propulsion?'flex':'none';
 let kitCtl=document.getElementById('dragonKitControls');if(!kitCtl){kitCtl=document.createElement('div');kitCtl.id='dragonKitControls';kitCtl.style.cssText='display:flex;flex-wrap:wrap;gap:.3rem;max-width:min(85vw,620px)';viewCtl.append(kitCtl);}
 kitCtl.replaceChildren();const isKit=initial.lander?.vehicle==='dragon-x'||!!initial.returnVehicle;kitCtl.style.display=isKit?'flex':'none';
 if(isKit){const status=document.createElement('span');status.id='dragonKitCommandStatus';status.style.flexBasis='100%';status.textContent='Live vehicle controls';kitCtl.append(status);const actions=initial.lander?[['legs-deploy','Deploy legs'],['legs-retract','Retract legs'],['legs-auto','Auto legs'],['ports-open','Open TPS ports'],['ports-close','Close TPS ports'],['ports-auto','Auto ports'],['engines-arm','Arm engines'],['engines-disarm','Disarm engines']]:[['chutes-auto','Auto chutes'],['chutes-manual','Manual chutes'],['chutes-arm','Arm chutes'],['chutes-disarm','Disarm chutes'],['drogue','Deploy drogues'],['main','Deploy mains'],...(initial.returnVehicle.kitAttached?[['jettison-kit','Jettison landing kit']]:[])];
 for(const [action,label] of actions){const btn=document.createElement('button');btn.type='button';btn.textContent=label;btn.dataset.action=action;btn.onclick=()=>{const f=physicalTransfer;if(!f||f.stop)return;const ok=f.state.lander?P.commandDragonX(f.state,action):P.commandDragonReturn(f.state,action);status.textContent=ok?label+' · accepted':label+' · blocked by current flight conditions';if(action==='jettison-kit'&&ok)btn.disabled=true;};kitCtl.append(btn);}}

 let bankCtl=document.getElementById('physicalBankCtl');
 if(!bankCtl){bankCtl=document.createElement('label');bankCtl.id='physicalBankCtl';bankCtl.style.cssText='display:flex;align-items:center;gap:.35rem;flex-wrap:wrap';const title=document.createElement('span');title.textContent='Entry bank';const input=document.createElement('input');input.type='range';input.min='-120';input.max='120';input.step='5';input.value='0';input.id='physicalBank';input.setAttribute('aria-label','Entry bank angle in degrees');input.style.maxWidth='min(36vw,140px)';const readout=document.createElement('span');readout.id='physicalBankReadout';readout.textContent='0°';const reset=document.createElement('button');reset.type='button';reset.textContent='Lift up';input.oninput=()=>{const f=physicalTransfer;if(f&&!f.stop)UniversePhysics.commandReturnBank(f.state,Number(input.value));};reset.onclick=()=>{input.value='0';input.oninput();};bankCtl.append(title,input,readout,reset);viewCtl.append(bankCtl);}
 bankCtl.style.display=initial.returnVehicle?'flex':'none';document.getElementById('physicalBank').value='0';
 let cameraZoom=document.getElementById('physicalCameraZoom');
 if(!cameraZoom){cameraZoom=document.createElement('span');cameraZoom.id='physicalCameraZoom';for(const [label,factor] of [['+',.8],['−',1.25]]){const button=document.createElement('button');button.type='button';button.textContent=label;button.setAttribute('aria-label',label==='+'?'Zoom in':'Zoom out');button.onclick=()=>changeDestinationCameraZoom(factor);cameraZoom.append(button);}viewCtl.append(cameraZoom);}
 let chaseBtn=document.getElementById('physicalChase');
 if(!chaseBtn){chaseBtn=document.createElement('button');chaseBtn.id='physicalChase';chaseBtn.type='button';viewCtl.append(chaseBtn);}
 chaseBtn.hidden=false;chaseBtn.disabled=false;physicalTransfer.chase=!!initial.lander||!!initial.returnVehicle?.kitAttached;chaseBtn.textContent=initial.lander?'Return to observer':'Show original Dragon';
 chaseBtn.onclick=async()=>{
  const f=physicalTransfer;if(f?.state.lander){f.chase=!f.chase;chaseBtn.textContent=f.chase?'Return to observer':f.state.lander.vehicle==='dragon-x'?'Show Dragon X':'Show generic lander';return;}if(!f)return;
  if(f.chase){f.chase=false;f.capsuleChaseWanted=false;f.cabinView=false;const cabin=document.getElementById('physicalDragonCabin');if(cabin)cabin.textContent='Inside Crew Dragon';chaseBtn.textContent='Show original Dragon';return;}
  if(f.state.returnVehicle?.kitDryKg){if(destinationDragonX){f.chase=true;chaseBtn.textContent='Return to observer';}return;}
  ensureCapsuleChase(f,chaseBtn);
 };
 const cabinButton=bindCabinView(viewCtl,'physicalDragonCabin',()=>physicalTransfer);cabinButton.hidden=!!initial.lander||!!initial.returnVehicle?.kitAttached;
 // Keep the same physical state through entry and parachute descent. The
 // global DEM is optional; never report surveyed contact if it is unavailable.
 const descent=physicalTransfer;
 // The preflight plan supplies the target only if a viable window exists.
 if(deorbit&&(to==='earth'||initial.lander))loadGlobalDem(to).then(d=>{if(physicalTransfer===descent)descent.contactDem=d;});
 function bodyOrientation(id,ms){return canonicalBodyOrientation(id,ms)||new THREE.Quaternion();}
 function clearance(f,p,center,ms=simMs){
  const rel=P.sub(p,center),local=new THREE.Vector3(...rel).applyQuaternion(bodyOrientation(f.to,ms).invert());
  const dir=local.normalize(),eq=(b.equatorialRadiusKm||b.radiusKm)*1000,pol=(b.polarRadiusKm||b.radiusKm)*1000;
  const radius=1/Math.sqrt((dir.x*dir.x+dir.z*dir.z)/(eq*eq)+dir.y*dir.y/(pol*pol));
  const {lat,lon}=UniverseObserver.geographic(dir.toArray());
  const h=f.contactDem?UniverseRealism.sampleGlobalDem(f.contactDem,lat,lon):NaN;
  const terrainM=Number.isFinite(h)?(f.to==='earth'?Math.max(0,h):h):null;
  const survey=UniverseRealism.localSurveyCoverage(f.contactDem,lat,lon);
  return {height:P.norm(rel)-radius-(terrainM??0),lat,lon,terrainM,radiusM:radius+(terrainM??0),terrainSource:survey?.weight===1?survey.source:f.contactDem?.source||null,localSurveyWeight:survey?.weight||0};
 }
 function landingBody(f,pts,ms,p,center){
  const point=pts.find(x=>x.id===f.to);if(!point)return null;
  point.v=bodyVelocity(f.to,ms);
  const el=planetRecs[f.to]?.el,rotH=el?.rotH||(f.to==='moon'?655.72:24.6229);
  // Euler XYZ with fixed Z tilt and time-varying Y rotation has a Y-axis inertial spin.
  point.omega=canonicalBodyOmega(f.to,ms);
  point.surfaceRadius=clearance(f,p,center,ms).radiusM;
  if(f.targetSite){point.targetDirection=new THREE.Vector3(...UniverseObserver.bodyFixedDirection(f.targetSite.lat,f.targetSite.lon)).applyQuaternion(bodyOrientation(f.to,ms)).toArray();}
  return point;
 }
 let last=performance.now();
 function step(now,qaBudget){
  const f=physicalTransfer;if(!f||f!==descent)return;
  const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now;
  const state=f.state,requested=Math.max(0,UniverseSpeed.simDt(dt)),limitRaw=document.getElementById('flightThrust')?.value,limit=limitRaw==null?P.G0:Number(limitRaw),cruise=Number(document.getElementById('flightCruise')?.value||30000);
  const gp=state.propulsion?.guidancePhase||'';
  const fast=!!(state.propulsion&&!f.deorbit&&!state.lander&&!state.returnVehicle&&gp.indexOf('return-')!==0&&gp!=='earth-entry');
  let budget=Math.min(qaBudget===undefined?requested:qaBudget,fast?PT_FAST.budgetCap:3600),used=0,n=0;
  /* Guidance prediction time-slice (deferred-crash item 1):
   * candidate searches inside a guidance step (up to ~29 Moon
   * propagations) cannot stack 480 substeps into one frame.
   * Wall-clock slice the substep loop: identical ds sequence
   * and guidance decisions, remaining substeps next frame —
   * trajectory bit-identical, applied warp honestly lower
   * that frame. QA budget route stays synchronous/deterministic. */
  const slicer=(qaBudget===undefined&&fast&&window.UniverseAnticipate)?(f._guidanceSlicer||(f._guidanceSlicer=UniverseAnticipate.createTimeSlicer({budgetMs:window.UniverseRuntime?.report?.().mobile?8:12,now:()=>performance.now()}))):null;
  if(slicer)slicer.begin();
  while(!f.stop&&budget>1e-8&&n++<(fast?PT_FAST.substeps:120)){
   const ms=f.epoch+state.elapsed*1000,center=physicalBody(f.to,ms),vel=bodyVelocity(f.to,ms);
   let pts;
   if(fast&&f._ptsCache&&ms-f._ptsCache.ms<=PT_FAST.pointsRefreshS*1000){
    const tau=(ms-f._ptsCache.ms)/1000;
    pts=f._ptsCache.pts.map(x=>x.v?{...x,p:P.add(x.p0,P.mul(x.v,tau))}:x);
   }else{
    pts=physicalGravityPoints(ms,state.p);
    /* Finite-propulsion guidance (Moon departure/return, Mars
     * transfer) works in Earth/Moon/Mars-relative state, so
     * those points must always carry velocity. physicalGravity
     * Points only sets v near an atmosphere body; far from
     * Earth the guidance read heliocentric velocity as
     * Earth-relative and steered on garbage (headless Mars
     * attempt 2026-12-13: Earth impact on day 7.9). */
    if(state.propulsion)for(const pt of pts)
     if(pt.id==='earth'||pt.id==='moon'||pt.id==='mars')
      pt.v=bodyVelocity(pt.id,ms);
    if(fast){for(const x of pts){x.p0=x.p;if(!x.v&&['earth','moon',f.to].includes(x.id))x.v=bodyVelocity(x.id,ms);}f._ptsCache={ms,pts};}
   }
   const near=Math.min(...pts.map(x=>Math.max(0,P.norm(P.sub(x.p,state.p))-x.radius)));
   const landingPoint=state.lander?landingBody(f,pts,ms,state.p,center):null;
   const ground=landingPoint?P.landingFrame(state,landingPoint):null;
   const flow=P.atmosphericFlow(state.p,state.v,pts),waiting=state.lander?.phase==='await-window'&&state.elapsed<state.lander.departureWaitS,ds=Math.min(budget,waiting?2:fast?(P.norm(P.sub(state.p,pts.find(x=>x.id==='moon')?.p||state.p))<8e7?PT_FAST.dsNearMoon:P.norm(P.sub(state.p,pts.find(x=>x.id==='earth')?.p||state.p))<3e7?PT_FAST.dsNearEarth:PT_FAST.dsFar):near<2e7?.5:near<1e9?5:60,fast&&['departure','phasing','final','rephase'].includes(state.propulsion?.guidancePhase)?10:Infinity,flow&&flow.rho>1e-8?.05:Infinity,ground?(waiting?Math.max(1e-8,state.lander.departureWaitS-state.elapsed):ground.height<1000?.05:.25):Infinity);const previous=state.p.slice(),previousV=state.v.slice(),previousProper=state.proper,previousDistance=state.distance;
   const orbit=UniverseObserver.circular(b.muKm3S2*1e9,f.desiredRange,f.direction,f.targetNormal,state.elapsed);
   const target={p:P.add(center,orbit.p),v:P.add(vel,orbit.v)};
   if(state.lander&&landingPoint){f.coasting=waiting||state.lander.phase==='coast';P.poweredLandingStep(state,ds,pts,limit);}else if(f.deorbit){const d=f.deorbit;if(d.remaining>0&&limit>0&&state.propulsion?.fuelKg>0){const prop=state.propulsion,relative=P.sub(state.v,vel),mass=prop.dryKg+prop.fuelKg,ve=prop.ispS*P.G0;const burnKg=Math.min(prop.fuelKg,prop.thrustN*ds/ve,mass*(-Math.expm1(-Math.min(d.remaining,limit*ds)/ve)));const dv=ve*Math.log(mass/(mass-burnKg));f.coasting=dv<=0;P.controlled(state,ds,pts,P.mul(P.unit(relative),-dv/ds));prop.fuelKg=Math.max(0,prop.fuelKg-burnKg);prop.massKg=prop.dryKg+prop.fuelKg;prop.actualThrustN=burnKg*ve/ds;prop.massFlowKgS=burnKg/ds;if(state.returnVehicle&&!state.returnVehicle.kitAttached)state.returnVehicle.massKg=prop.massKg;d.remaining=Math.max(0,d.remaining-dv);d.burned+=dv;}else if(state.propulsion?.guidancePhase==='earth-entry'&&state.returnVehicle?.phase==='capsule'){f.coasting=true;P.step(state,ds,target,pts,limit,cruise);} /* anticipate-4 math audit: bank guidance must run during entry; deorbit flag is contact bookkeeping, not guidance off */else{f.coasting=true;P.coast(state,ds,pts);}}else if(f.coasting||limit===0)P.coast(state,ds,pts);else P.step(state,ds,target,pts,limit,cruise);
   used+=ds;budget-=ds;
   if(slicer&&budget>1e-8&&slicer.shouldYield(n)){f.guidanceSliced=(f.guidanceSliced||0)+1;break;}
   if(!f.deorbit&&state.propulsion?.guidancePhase==='earth-entry'){if(!state.returnVehicle)P.beginEarthReturn(state);f.deorbit={remaining:0,burned:0};}
   if(f.deorbit&&(f.to==='earth'||state.lander)){
    const previousElapsed=state.elapsed-ds,endMs=f.epoch+state.elapsed*1000,endCenter=physicalBody(f.to,endMs),end=clearance(f,state.p,endCenter,endMs),start=clearance(f,previous,center,ms);
    if(end.height<=0){
     let lo=0,hi=1;const delta=P.sub(state.p,previous),dc=P.sub(endCenter,center),dv=P.sub(state.v,previousV);
     if(start.height>0)for(let k=0;k<16;k++){const mid=(lo+hi)/2,midMs=f.epoch+(previousElapsed+ds*mid)*1000;
     if(clearance(f,P.add(previous,P.mul(delta,mid)),physicalBody(f.to,midMs),midMs).height>0)lo=mid;else hi=mid;}
     else hi=0;
     const frac=hi;state.p=P.add(previous,P.mul(delta,frac));state.v=P.add(previousV,P.mul(dv,frac));state.elapsed=previousElapsed+ds*frac;state.proper=previousProper+(state.proper-previousProper)*frac;state.distance=previousDistance+(state.distance-previousDistance)*frac;used-=ds*(1-frac);
     const contactMs=f.epoch+state.elapsed*1000,contactCenter=physicalBody(f.to,contactMs),c=clearance(f,state.p,contactCenter,contactMs),ep=physicalGravityPoints(contactMs,state.p),air=P.atmosphericFlow(state.p,state.v,ep,state.air?.beta||350);
     const landFrame=state.lander?P.landingFrame(state,landingBody(f,ep,contactMs,state.p,contactCenter)):null;
     const speed=landFrame?P.norm(landFrame.relative):air?.speed??P.norm(P.sub(state.v,vel)),vertical=landFrame?landFrame.vertical:air?P.dot(air.relative,air.up):null;
     const low=state.lander?speed<=2&&Math.abs(vertical)<=2&&landFrame.horizontalSpeed<=1&&(state.lander.vehicle!=='dragon-x'||(state.lander.legFraction>=.999&&!state.lander.tps?.failure)):state.returnVehicle?.phase==='main'&&speed<=12;
     f.contact={...c,speedMps:speed,verticalMps:vertical,phase:state.lander?.phase||state.returnVehicle?.phase,lowSpeed:low,waterOrLandUnverified:f.to==='earth',localTerrainUnverified:true,hazards:UniverseRealism.landingHazards(f.contactDem,c.lat,c.lon,f.to),target:f.targetSite||null,targetErrorM:landFrame&&f.targetSite?P.landingTarget(landFrame,landingBody(f,ep,contactMs,state.p,contactCenter).targetDirection).distanceM:null};
     f.contact.targetReached=f.targetSite?low&&Number.isFinite(f.contact.targetErrorM)&&f.contact.targetErrorM<=10:null;
     f.stop=(low?'Low-speed surface contact':'Surface impact')+' · '+speed.toFixed(1)+' m/s · '+(c.terrainM===null?'reference ellipsoid; terrain unavailable':c.localSurveyWeight===1?'registered local survey':'global / blended DEM approximation')+(f.to==='earth'?' · water/land unverified':' · '+f.contact.hazards.status+' · obstacles unknown')+(f.contact.targetErrorM!=null?' · '+(f.contact.targetReached?'within 10 m of target':'target not reached')+' · miss '+Math.round(f.contact.targetErrorM)+' m':'');break;
    }
   }
   const impact=pts.find(x=>{if(f.deorbit&&(f.to==='earth'||state.lander)&&x.id===f.to)return false;const delta=P.sub(state.p,previous),q=P.sub(x.p,previous),t=Math.max(0,Math.min(1,P.dot(q,delta)/Math.max(1e-20,P.dot(delta,delta))));return P.norm(P.sub(q,P.mul(delta,t)))<x.radius;});if(impact){f.stop=UniverseObserver.body(impact.id)?.solid?'Surface impact':'Pressure boundary: deeper model unavailable';break;}
   if(state.lander?.tps?.failure){f.stop='Dragon X thermal protection failed · spacecraft lost';break;}
   if(state.returnVehicle?.failure==='thermal-breakup'&&state.elapsed-state.returnVehicle.failedAt>=8){f.stop='Thermal breakup · spacecraft lost';break;}
   if(state.arrived){f.arrived=true;f.coasting=true;}
   if(state.propulsion&&state.propulsion.fuelKg<=1e-8)f.coasting=true;
  }
  if(state.propulsion){const p=state.propulsion;propStatus.textContent=(f.parking?'Earth parking coast · ':'')+(p.fuelSource?'Provisional reference fuel ':'Declared maneuver fuel ')+p.fuelKg.toFixed(1)+' kg · remaining Δv '+(p.ispS*P.G0*Math.log((p.dryKg+p.fuelKg)/p.dryKg)).toFixed(0)+' m/s'+(p.fuelKg<=1e-8?' · no powered maneuver available':' · provisional Draco configuration')+(f.departureWarning?' · '+f.departureWarning:'');}
  simMs=f.epoch+state.elapsed*1000;f.appliedWarp=dt>0?used/dt:0;
  /* Guidance phase interface for the walkthrough/HUD: dispatch on
   * change only, with the full handoff state. */
  const phaseNow=state.propulsion?.guidancePhase||(f.parking?'parking':null);
  if(phaseNow!==f._guidancePhaseSeen){f._guidancePhaseSeen=phaseNow;try{document.dispatchEvent(new CustomEvent('universe-flight-phase',{detail:{phase:phaseNow,label:physicalGuidanceLabel(f),to:f.to,requestedDestination:f.requestedDestination||f.to,parking:!!f.parking,fromLaunch:!!f.fromLaunch,departureWarning:f.departureWarning||null,appliedWarp:f.appliedWarp}}));}catch(e){}}const center=physicalBody(f.to,simMs),rel=P.sub(state.p,center),range=P.norm(rel);
  setDestinationView(f.to,range/1000,rel,state.p.map(x=>x/1000));if(f.deorbit&&(f.to==='earth'||state.lander)){destinationView.surfaceRadiusKm=clearance(f,state.p,center).radiusM/1000;destinationView.bodyQuaternion=bodyOrientation(f.to,simMs);}const g=UniverseObserver.relative(f.to,state.p,center);
  /* Altitude/speed/gravity against the nearest body, not the
   * destination: in Earth parking/phasing the old label printed
   * distance-to-Moon as 'altitude ref' while Earth filled the view. */
  const refIds=[...new Set(['earth','moon',f.to])];
  const ref=UniverseObserver.flightReference(state.p,state.v,refIds.map(id=>({id,center:physicalBody(id,simMs),velocity:bodyVelocity(id,simMs)})));
  const refName=ref?R.BODIES[ref.id].name:'';
  const truth=ref?(' · altitude above '+refName+' '+fmtKm(Math.max(0,ref.altitudeM/1000))+' · speed rel '+refName+' '+(ref.speedRelativeMps/1000).toFixed(2)+' km/s (circular here '+(ref.circularSpeedMps/1000).toFixed(2)+' km/s)'+(ref.id!==f.to?' · distance to '+R.BODIES[f.to].name+' '+fmtKm(range/1000):'')+' · '+ref.gravityMps2.toPrecision(3)+' m/s² gravity'):'';
  if(ref&&typeof launchTelemetry!=='undefined'){launchTelemetry.alt=(Math.max(0,ref.altitudeM)/1000).toFixed(1)+' km';launchTelemetry.vel=Math.round(ref.speedRelativeMps*3.6).toLocaleString('en-US')+' km/h';for(const[id,key]of[['lcAlt','alt'],['lcAltM','alt'],['lcVel','vel'],['lcVelM','vel']])setTel(id,launchTelemetry[key]);}
  /* HUD counter stays live after handoff: phase + mission clock fed
     by the transfer step (owner 2026-12-15 — counter vanished). */
  if(f.fromLaunch&&typeof launchTelemetry!=='undefined'){const met=Math.max(0,state.elapsed),d=Math.floor(met/86400),h=Math.floor(met%86400/3600),m=Math.floor(met%3600/60),sec=Math.floor(met%60);launchTelemetry.clock='T+'+(d?d+'d ':'')+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(sec).padStart(2,'0');launchTelemetry.phase=f.stop||physicalGuidanceLabel(f);for(const[id,key]of[['lcClock','clock'],['lcClockM','clock']])setTel(id,launchTelemetry[key]);const ph=document.getElementById('lcPhase');if(ph){ph.hidden=false;ph.textContent=launchTelemetry.phase;}}
  if(f.look==='horizon'){const up=new THREE.Vector3(...P.unit(rel)),v=new THREE.Vector3(...P.sub(state.v,bodyVelocity(f.to,simMs))).projectOnPlane(up);if(v.lengthSq()<1e-6)v.set(0,1,0).projectOnPlane(up);if(v.lengthSq()<1e-6)v.set(1,0,0).projectOnPlane(up);const pitch=-6*Math.PI/180;destinationView.horizonDirection=v.normalize().multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch)).toArray();}
  const air=state.air,rv=state.returnVehicle,lander=state.lander;
  bankCtl.style.display=rv?.phase==='capsule'&&!f.stop?'flex':'none';
  if(rv)document.getElementById('physicalBankReadout').textContent=(rv.bankRad*180/Math.PI).toFixed(0)+'° actual';
  txt.textContent=f.stop||((state.propulsion&&!f.deorbit?physicalGuidanceLabel(f):f.deorbit?(f.deorbit.remaining>0&&!f.coasting?'Retrograde burn above ':'Physical descent near ')+R.BODIES[f.to].name:f.coasting?'Coasting near '+R.BODIES[f.to].name:limit===0?'Free fall toward '+R.BODIES[f.to].name:'Physical transfer to '+R.BODIES[f.to].name)+truth+' · '+state.load.toFixed(2)+' g felt'+(air&&air.rho>1e-12?' · aero '+(air.speed/1000).toFixed(2)+' km/s · '+(air.q/1000).toFixed(3)+' kPa':'')+(rv?' · '+(rv.kitAttached?'kit attached · ':'')+Math.round(rv.massKg||P.dragonReturn.massKg)+' kg · '+rv.phase+' · peak '+rv.peakG.toFixed(2)+' g'+(air?.id==='earth'?' · heat '+(air.heat/1000).toFixed(1)+' kW/m² · shield '+Math.round(rv.shieldRemaining*100)+'% · '+Math.round(rv.temperatureK)+' K proxy':''):'')+(lander?' · '+(lander.vehicle==='dragon-x'?'Dragon X V61 · legs '+Math.round((lander.legFraction||0)*100)+'% · '+(lander.tps?.phase||'protected')+' · TPS '+Math.round((lander.tps?.shieldRemaining??1)*100)+'%':'generic lander')+' '+lander.phase+' · fuel '+Math.round(lander.fuelKg)+' kg · thrust '+(lander.thrustN/1000).toFixed(1)+' kN'+(lander.windowAborted?' · '+lander.windowAborted:'')+(lander.phase==='plane-change'?' · remaining plane error '+((lander.planeErrorRad||0)/D2R).toFixed(2)+'°':lander.phase==='await-window'?' · departure in '+Math.ceil(Math.max(0,lander.departureWaitS-state.elapsed))+' s · preview miss '+fmtKm(f.landingPlan.estimatedMissM/1000):lander.targetErrorM!=null?' · target '+fmtKm(lander.targetErrorM/1000)+' · '+lander.targetStatus:''):'')+' · time ×'+f.appliedWarp.toFixed(0));
  if(qaBudget===undefined)queueTravelStep(step);
 }
 if(new URLSearchParams(location.search).has('destinationqa'))window.UniversePhysicalAdvance=function(seconds){
  if(physicalTransfer!==descent)throw Error('No matching physical transfer');
  if(!Number.isFinite(seconds)||seconds<0||seconds>3600)throw Error('Invalid QA simulation budget');
  travelStep=null;travelAnim=-1;
  step(performance.now(),seconds);return UniverseSimulation.physicalTransferReport();
 };
 queueTravelStep(step);return true;
}

/* Observation transit: exact start, predictive intercept of the moving
   destination, curved true path, no fuel/impact constraints. */

function observationTeleportSurface(id,site){
 /* Instant, user-chosen: stand on real terrain at the sub-observer
    point (or picked coordinates). No animation, no physics state. */
 if(!canLandOn(id))return false;
 site=site||observationSite(id);
 simOrbit=null;physicalTransfer=null;observerTransit=null;clearTravelStep();
 document.getElementById('travelOv').hidden=true;
 document.getElementById('orbitCtl').hidden=true;
 document.getElementById('physicalViewCtl').hidden=true;
 controls.enabled=true;restoreSurfMode();simLocationId=id;
 enterAtmosphere(UniverseRealism.BODIES[id].name,{lat:site.lat,lon:site.lon,name:site.note});
 return true;
}
function observationTeleport(to,opts){
 try{anticipateTransition('observation-teleport');}catch(e){}
 /* Observation bypass (owner 2026-12-14): from anywhere, teleport to
    orbit at the picked real distance or to surface real terrain. No
    fuel, no mass, no cost, no propulsion/descent state created. */
 opts=opts||{};var R=window.UniverseRealism;
 if(!R||!R.BODIES[to])return false;
 closeDestinationPicker();
 if(surfaceActive){skyReturnAll();surfaceActive=false;currentSurf=null;exitingSurface=false;document.body.classList.remove('surfacing','surf-open');restoreSurfMode();}
 if(opts.mode==='land'&&canLandOn(to)){
  var site=(isFinite(opts.lat)&&isFinite(opts.lon))?{lat:opts.lat,lon:opts.lon,note:'chosen coordinates'}:null;
  return observationTeleportSurface(to,site);
 }
 simOrbit=null;physicalTransfer=null;observerTransit=null;simLocationId=to;
 enterOrbit(to,isFinite(opts.orbitKm)?opts.orbitKm:R.orbitBounds(to).defaultKm,0);
 return true;
}
function observationLand(id){
 if(!canLandOn(id))return false;
 if(simOrbit&&simOrbit.id===id)return observationTeleportSurface(id);
 return startObserverTransit(simLocationId===id?'earth':simLocationId,id,{mode:'land',orbitKm:UniverseRealism.orbitBounds(id).defaultKm});
}
function startObserverTransit(from,to,opts){
 try{anticipateTransition('observation-fly');}catch(e){}
 opts=opts||{};var R=window.UniverseRealism,O=window.UniverseObservation;
 if(!R||!O||!R.BODIES[to]||from===to)return false;
 closeDestinationPicker();
 var mode=opts.mode||'orbit';
 var orbitKm=makeOrbitState(to,isFinite(opts.orbitKm)?opts.orbitKm:R.orbitBounds(to).defaultKm).distanceKm;
 var startKm=observerExactKm(from);if(!startKm)return false;
 var sourceCenter=bodyPositionKm(from),targetStart=bodyPositionKm(to);if(!targetStart)return false;
 var distKm=Math.hypot(...startKm.map((v,i)=>v-targetStart[i]));
 var durMs=Math.max(12000,Math.min(45000,9000+5200*Math.log10(Math.max(10,distKm))));
 var simDurMs=durMs*Math.max(1,speed)*dirSign;
 var arrivalDir=new THREE.Vector3(...startKm.map((v,i)=>v-targetStart[i]));
 if(arrivalDir.lengthSq()<.1)arrivalDir.set(1,.35,.3);arrivalDir.normalize();
 var intercept=O.predictiveIntercept({startKm:startKm,epochMs:simMs,durationMs:simDurMs,
  targetAt:function(ms){return bodyPositionKm(to,ms)},
  arrivalOffsetKm:arrivalDir.toArray().map(v=>v*orbitKm)});
 var plan={startKm:startKm,arrivalKm:intercept.arrivalKm,sourceCenterKm:sourceCenter,
  targetCenterArrivalKm:intercept.targetAtArrivalKm,liftKm:Math.max(orbitKm,distKm*.08)};
 var path=O.createTransitPlan(plan);
 if(surfaceActive){skyReturnAll();surfaceActive=false;currentSurf=null;exitingSurface=false;document.body.classList.remove('surfacing','surf-open');restoreSurfMode();}
 simOrbit=null;physicalTransfer=null;simLocationId=from;
 observerTransit={from:from,to:to,mode:mode,orbitKm:orbitKm,lat:isFinite(opts.lat)?opts.lat:null,lon:isFinite(opts.lon)?opts.lon:null,startKm:startKm.slice(),
  arrivalKm:intercept.arrivalKm.slice(),targetStartKm:targetStart.slice(),
  targetArrivalKm:intercept.targetAtArrivalKm.slice(),targetMovedKm:intercept.targetMovedKm,
  maxDeviationKm:path.maxDeviationKm||0,t0:performance.now(),durMs:durMs,progress:0,observerKm:startKm.slice()};
 var ov=document.getElementById('travelOv'),txt=document.getElementById('travelTxt');
 ov.hidden=false;document.getElementById('orbitCtl').hidden=true;document.getElementById('physicalViewCtl').hidden=true;
 clearTravelStep();
 var step=function(now){
  var tr=observerTransit;if(!tr)return;
  var k=Math.min(1,(now-tr.t0)/tr.durMs),e=k*k*(3-2*k);
  var pos=O.transitPoint(path,e);tr.observerKm=pos.slice();tr.progress=k;
  var center=bodyPositionKm(to),off=pos.map((v,i)=>v-center[i]),range=Math.hypot(...off);
  setDestinationView(to,range,off,pos);
  var moved=Math.hypot(...center.map((v,i)=>v-tr.targetStartKm[i]));
  var _t='→ '+R.BODIES[to].name+' · '+fmtKm(range)+' · '+Math.round(k*100)+'% · destination moved '+fmtKm(moved)+' since departure';
  if(txt._txt!==_t){txt._txt=_t;txt.textContent=_t}
  if(k<1){queueTravelStep(step);return}
  var done=observerTransit;observerTransit=null;simLocationId=to;
  if(done.mode==='land'&&canLandOn(to)){
   var site=(isFinite(done.lat)&&isFinite(done.lon))?{lat:done.lat,lon:done.lon,note:'chosen coordinates'}:observationSite(to);
   observationTeleportSurface(to,site);return;
  }
  enterOrbit(to,done.orbitKm,0);
 };
 queueTravelStep(step);
 return true;
}
window.UniverseObservationReport=function(){
 return {chosen:window.UniverseEntry?UniverseEntry.chosen:null,speed:speed,simMs:simMs,
  observerKm:destinationView?destinationView.observerKm:null,viewId:destinationView?destinationView.id:null,
  rangeKm:destinationView?destinationView.rangeKm:null,offset:destinationView?destinationView.offset:null,
  simOrbit:simOrbit?{id:simOrbit.id,orbitKm:simOrbit.orbitKm,angle:simOrbit.angle}:null,
  preview:null,
  transit:observerTransit?{from:observerTransit.from,to:observerTransit.to,progress:observerTransit.progress,
   startKm:observerTransit.startKm,arrivalKm:observerTransit.arrivalKm,observerKm:observerTransit.observerKm,
   targetMovedKm:observerTransit.targetMovedKm,maxDeviationKm:observerTransit.maxDeviationKm}:null,
  earthSpin:planetRecs.earth?planetRecs.earth.mesh.rotation.y:null,
  earthKm:bodyPositionKm('earth'),moonKm:bodyPositionKm('moon')};
};

function startRealTravel(from,to,opts){
 opts=opts||{};
 var R=window.UniverseRealism;if(!R||!R.BODIES[from]||!R.BODIES[to]||from===to)return;
 closeDestinationPicker();
 var target=R.BODIES[to];
 var mode=opts.mode||(canLandOn(to)?'land':'orbit');
 var orbitKm=isFinite(opts.orbitKm)?opts.orbitKm:R.orbitBounds(to).defaultKm;
 var sep=currentSeparation(from,to);
 var arrival=mode==='orbit'?makeOrbitState(to,orbitKm).distanceKm:target.radiusKm+400;
 var plan=R.travelPlan(from,to,1,{distanceKm:sep.km,arrivalDistanceKm:arrival,source:sep.source});
 if(!plan)return;
 simOrbit=null;simLocationId=from;
 // Leave the old surface before flight starts; otherwise the surface renderer
 // continues to render behind the destination UI for the whole trip.
 if(surfaceActive){skyReturnAll();surfaceActive=false;currentSurf=null;exitingSurface=false;document.body.classList.remove('surfacing','surf-open');restoreSurfMode();}
 var departure=bodyPositionKm(from),arrivalCenter=bodyPositionKm(to),approach=departure&&arrivalCenter?departure.map((v,i)=>v-arrivalCenter[i]):[1,0,0];
 setDestinationView(to,sep.km,approach);
 var ov=document.getElementById('travelOv'),txt=document.getElementById('travelTxt');
 ov.hidden=false;
 var ctl=document.getElementById('orbitCtl');
 ctl.hidden=mode!=='orbit';
 if(mode==='orbit'){
  document.getElementById('orbitDistLabel').textContent='↔';
  document.getElementById('orbitLand').hidden=true;
  var st0=makeOrbitState(to,orbitKm);
  syncOrbitInputs(document.getElementById('orbitDistRange'),document.getElementById('orbitDistNum'),st0);
  document.getElementById('orbitReadout').textContent=orbitReadoutText(to,st0);
 }
 var phase0=(sep.fromPos&&sep.toPos)?R.phaseAngleDeg(sep.fromPos,sep.toPos,[0,0,0]):null;
 var lastT=performance.now(),elapsed=0;
 clearTravelStep();
 var step=function(now){
  elapsed=Math.max(0,elapsed+window.UniverseSpeed.simDt(Math.min(0.25,(now-lastT)/1000)));lastT=now;
  var t=plan.durationSec>0?Math.min(1,elapsed/plan.durationSec):1,s=plan.sample(t);
  setDestinationView(to,s.remainingKm,approach);
  var _rt='→ '+target.name+' · '+fmtKm(s.remainingKm)+' · '+Math.round(t*100)+'%';if(txt._txt!==_rt){txt._txt=_rt;txt.textContent=_rt}
  if(t<1){queueTravelStep(step);return}
  clearTravelStep();
  if(mode==='orbit'){enterOrbit(to,plan.arrivalDistanceKm,phase0);return}
  ov.hidden=true;ctl.hidden=true;
  /* FIX3 item 12 (unified) — travel arrival leaves the surface for the
     main scene: borrowed globe meshes go back first. */
  if(typeof skyReturnAll==='function')skyReturnAll();
  surfaceActive=false;currentSurf=null;exitingSurface=false;
  document.body.classList.remove('surfacing','surf-open');controls.enabled=true;restoreSurfMode();
  simLocationId=to;
  if(SURF[to])enterAtmosphere(target.name,{lat:opts.lat,lon:opts.lon});
  else enterOrbit(to,orbitKm,phase0);
 };
 queueTravelStep(step);
 /* Live arrival-distance update while approaching. */
 ov.dataset.travelTo=to;ov.dataset.travelMode=mode;
 window.__travelPlan=plan;
}
document.getElementById('surfWhere').onclick=function(){openDestinationPicker(currentSurf?currentSurf.id:simLocationId)};
document.getElementById('orbitWhere').onclick=function(){openDestinationPicker(simOrbit?simOrbit.id:simLocationId)};
document.getElementById('destClose').onclick=closeDestinationPicker;
document.getElementById('destLandMode').onclick=function(){destState.mode='land';updateDestinationFooter()};
document.getElementById('destFlyMode').onclick=function(){destState.travel='fly';updateDestinationFooter()};
document.getElementById('destTeleportMode').onclick=function(){destState.travel='teleport';updateDestinationFooter()};
document.getElementById('destOrbitMode').onclick=function(){destState.mode='orbit';updateDestinationFooter()};
['destLat','destLon'].forEach(function(id){var _el=document.getElementById(id);if(_el)_el.addEventListener('input',function(){updateDestinationFooter()})});
document.getElementById('destOrbitRange').addEventListener('input',function(){
 destState.orbitKm=Math.pow(10,parseFloat(this.value));updateDestinationFooter();});
document.getElementById('destOrbitNum').addEventListener('change',function(){
 destState.orbitKm=parseFloat(this.value);updateDestinationFooter();});
document.getElementById('destGo').onclick=function(){
 if(!destState.to)return;
 if(isObservation()){var _o={mode:destState.mode,orbitKm:destState.orbitKm,lat:destState.lat,lon:destState.lon};if(destState.travel==='teleport')observationTeleport(destState.to,_o);else startObserverTransit(destState.from,destState.to,_o);return;}
 // Newtonian flight active: two-step retarget (plan, then burn)
 // instead of cinematic travel.
 if(typeof flight!=='undefined'&&flight.active&&flight.physical&&!flight.arrived&&FLIGHT_TARGETS[destState.to]){
  if(retargetFlight(destState.to))return;
 }
 if(physicalTransfer?.state.propulsion){
  if(destState.mode==='land'){document.getElementById('destOrbitReadout').textContent='Landing requires a separately validated vehicle and descent budget. Select orbit.';return;}
  if(!startPhysicalTransfer(destState.to,{orbitKm:destState.orbitKm})){document.getElementById('destOrbitReadout').textContent=physicalTransfer.state.propulsion.fuelKg<=1e-8?'No declared maneuver fuel remains; current trajectory preserved.':'Destination change unavailable in current flight state.';return;}
  closeDestinationPicker();return;
 }
 if(startPhysicalTransfer(destState.to,{orbitKm:destState.orbitKm}))return;
 if(isSimulationEntry()){
  /* Simulation purity (owner 2026-12-14): never degrade into
     observatory-style cinematic travel. No propulsion state means an
     honest panel, trajectory unchanged. */
  document.getElementById('destOrbitReadout').textContent='No powered maneuver available from the current state — declare maneuver fuel on the pad or in parking orbit. Current trajectory preserved.';
  return;
 }
 startRealTravel(destState.from,destState.to,{mode:destState.mode,orbitKm:destState.orbitKm,lat:destState.lat,lon:destState.lon});};
document.getElementById('orbitDistRange').addEventListener('input',function(){
 var km=Math.pow(10,parseFloat(this.value));
 if(simOrbit)updateOrbitDistance(km);
 else if(window.__travelPlan){window.__travelPlan.arrivalDistanceKm=makeOrbitState(window.__travelPlan.to,km).distanceKm;
  var st=makeOrbitState(window.__travelPlan.to,km);
  syncOrbitInputs(this,document.getElementById('orbitDistNum'),st);
  document.getElementById('orbitReadout').textContent=orbitReadoutText(window.__travelPlan.to,st);}
});
document.getElementById('orbitDistNum').addEventListener('change',function(){
 var km=parseFloat(this.value);
 if(simOrbit)updateOrbitDistance(km);
 else if(window.__travelPlan){window.__travelPlan.arrivalDistanceKm=makeOrbitState(window.__travelPlan.to,km).distanceKm;
  var st=makeOrbitState(window.__travelPlan.to,km);
  syncOrbitInputs(document.getElementById('orbitDistRange'),this,st);
  document.getElementById('orbitReadout').textContent=orbitReadoutText(window.__travelPlan.to,st);}
});
document.getElementById('physicalDeorbit').onclick=async function(){
 if(isObservation()||!simOrbit||!UniverseObserver.body(simOrbit.id)?.solid)return;
 const lat=document.getElementById('physicalSiteLat'),lon=document.getElementById('physicalSiteLon'),opts={deorbit:true};
 if(['moon','mars'].includes(simOrbit.id)&&(lat?.value||lon?.value)){
  if(!lat?.value||!lon?.value||!lat.checkValidity()||!lon.checkValidity()){document.getElementById('orbitReadout').textContent='Enter both valid latitude and longitude values, or leave both empty for untargeted descent.';return;}
  opts.lat=Number(lat.value);opts.lon=Number(lon.value);
 }
 const plane=document.getElementById('physicalPlaneDeg');if(['moon','mars'].includes(simOrbit.id)&&plane?.value){if(!plane.checkValidity()){document.getElementById('orbitReadout').textContent='Plane correction must be between -30° and +30°.';return;}opts.planeDeg=Number(plane.value);}
 if(['earth','moon','mars'].includes(simOrbit.id)){
  opts.vehicle=document.getElementById('physicalVehicle')?.value||'dragon';opts.allowUnviable=!!document.getElementById('physicalExperimental')?.checked;
  if(opts.vehicle==='dragon-x'){document.getElementById('orbitReadout').textContent='Dragon X landing kit is inactive; use original Crew Dragon or a separate test lander.';return;}
  if(opts.vehicle==='dragon'&&simOrbit.id!=='earth'){document.getElementById('orbitReadout').textContent='Original Crew Dragon has no powered landing system. Select the separate test lander for lunar or Mars descent.';return;}
  if(opts.vehicle==='dragon-x'){
   const source=simOrbit,btn=this;btn.disabled=true;btn.textContent='Loading original V60 capsule…';
   try{await prepareDragonX(p=>{if(p.total)btn.textContent='Dragon X '+Math.round(100*p.done/p.total)+'%';});}
   catch(e){document.getElementById('orbitReadout').textContent='Dragon X unavailable: '+e.message;return;}
   finally{btn.disabled=false;btn.textContent='Powered descent';}
   if(simOrbit!==source)return;
  }
 }
 startPhysicalTransfer(simOrbit.id,opts);
};
document.getElementById('physicalLook').onclick=function(){if(!physicalTransfer)return;physicalTransfer.look=physicalTransfer.look==='horizon'?'target':'horizon';this.textContent=physicalTransfer.look==='horizon'?'Look at target':'Look at horizon';};
/* ==== Observation teleport landing (owner direction 2026-12-14) ====
   Observation is observation only: landing teleports straight onto real
   terrain (sub-observer point or picked lat/lon), rising teleports back
   to the picked orbit. No descent/ascent animation, no gravity-ease
   preview flight, no propulsion/chute state is created. The predictive
   transit voyage (startObserverTransit) remains for flying there at
   real distance. Simulation keeps physical descent. */
var lastPickedOrbitKm={};
function observationSite(id){
 var latEl=document.getElementById('physicalSiteLat'),lonEl=document.getElementById('physicalSiteLon');
 var lat=latEl&&latEl.value!==''?parseFloat(latEl.value):NaN,lon=lonEl&&lonEl.value!==''?parseFloat(lonEl.value):NaN;
 if(isFinite(lat)&&isFinite(lon)&&!isObservation())return {lat:Math.max(-90,Math.min(90,lat)),lon:((lon+540)%360)-180,note:'chosen coordinates'};
 /* Land from the exact current position: site = sub-observer point now. */
 if(destinationView&&destinationView.id===id&&destinationView.offset){
  var q=canonicalBodyOrientation(id,simMs);
  var dir=new THREE.Vector3(...destinationView.offset);
  if(q)dir.applyQuaternion(q.clone().invert());
  var geo=UniverseObserver.geographic(dir.normalize().toArray());
  if(geo)return {lat:geo.lat,lon:geo.lon,note:'below your exact position'};
 }
 var s=surfSite(id);return {lat:s.lat,lon:s.lon,note:s.note||''};
}
document.getElementById('orbitLand').onclick=function(){
 if(!simOrbit||isSimulationEntry())return;
 observationLand(simOrbit.id);
};
function leaveSimulationToObservable(){
 try{anticipateTransition('exit-to-observatory');}catch(e){}
 document.getElementById('physicalViewCtl').hidden=true;physicalTransfer=null;window.UniverseEphemeris?.release();clearTravelStep();simOrbit=null;destinationView=null;
 /* Hires globes return through the texture byte budget,
  * staged over frames — never wholesale in this frame. */
 if(typeof restoreObservatoryHires==='function')restoreObservatoryHires();
 document.getElementById('travelOv').hidden=true;document.getElementById('orbitCtl').hidden=true;
 closeDestinationPicker();
 /* FIX3 item 12 (unified) — leaving the sim for the observatory: borrowed
    globe meshes go back before the main scene renders. */
 if(typeof skyReturnAll==='function')skyReturnAll();
 surfaceActive=false;currentSurf=null;exitingSurface=false;
 document.body.classList.remove('surfacing','surf-open');controls.enabled=true;restoreSurfMode();
}
document.getElementById('orbitObservable').onclick=leaveSimulationToObservable;
document.getElementById('travelCancel').onclick=function(){
 if(observerTransit){observerTransit=null;clearTravelStep();document.getElementById('travelOv').hidden=true;return}
 if(simOrbit||physicalTransfer){leaveSimulationToObservable();return}
 clearTravelStep();
 document.getElementById('travelOv').hidden=true;document.getElementById('orbitCtl').hidden=true;
};
document.getElementById('surfObservable').onclick=leaveSimulationToObservable;
// Keep the physical catalogue synchronized before entering any flight.
UniverseObserver.syncPhysics();
// One observation record for the cockpit, exterior camera and physics HUD.
// Orbital preview is explicitly analytical circular free fall; integrated
// transfers use the actual state and calculated non-gravitational load.
function physicalObserverState(){
 const P=UniversePhysics,id=physicalTransfer?.to||simOrbit?.id;if(!id)return null;
 const b=UniverseObserver.body(id),center=physicalBody(id,simMs);if(!b||!center)return null;
 const centerV=P.sub(physicalBody(id,simMs+500),physicalBody(id,simMs-500));
 let p,v,load,kind;
 if(physicalTransfer){const st=physicalTransfer.state;p=st.p;v=st.v;load=Number.isFinite(st.load)?st.load:null;kind='integrated';}
 else if(simOrbit&&!simOrbit.rendezvous&&b.mu){const rel=P.mul(orbitDestinationDirection(simOrbit),simOrbit.orbitKm*1000),orbit=UniverseObserver.circular(b.mu,P.norm(rel),rel,simOrbit.orbitNormal,0);p=P.add(center,rel);v=P.add(centerV,orbit.v);load=0;kind='analytical circular orbit';}
 else return null;
 const rel=P.sub(p,center),relativeV=P.sub(v,centerV),range=P.norm(rel),orientation=canonicalBodyOrientation(id,simMs);
 const local=new THREE.Vector3(...rel);if(orientation)local.applyQuaternion(orientation.invert());
 const refRadius=UniverseObserver.radialRadius(id,local.toArray()),geo=UniverseObserver.geographic(local.toArray()),air=physicalTransfer?.state.air;
 const elements=b.mu&&window.UniverseSim?UniverseSim.orbitalElements(rel,relativeV,b.mu,b.meanRadiusM):null;
 return {id,kind,epochMs:simMs,positionM:p.slice(),velocityMps:v.slice(),bodyRelativeVelocityMps:relativeV,relativeSpeedMps:P.norm(relativeV),verticalSpeedMps:P.dot(relativeV,P.unit(rel)),referenceAltitudeM:range-refRadius,apoapsisM:Number.isFinite(elements?.apoapsisAltitude)?elements.apoapsisAltitude:null,periapsisM:Number.isFinite(elements?.periapsisAltitude)?elements.periapsisAltitude:null,gravityMps2:b.mu?b.mu/(range*range):null,feltG:load,geo,airDensity:air?.rho??null,dynamicPressurePa:air?.q??null,camera:physicalTransfer?.cabinView||simOrbit?.cabinView?'cabin':'external',cabinMode:(physicalTransfer||simOrbit)?.cabinMode||null,cabinDirectReport:(physicalTransfer||simOrbit)?.cabinDirectReport||null,heatShieldFraction:physicalTransfer?.state.returnVehicle?.shieldRemaining??null};
}
window.UniverseSimulation={openDestinationPicker:openDestinationPicker,startRealTravel:startRealTravel,observerState:physicalObserverState,cockpitDisplays:()=>surfaceActive&&launchActive?lcSurf()?.model?.cockpitReport?.()||null:destinationReturnModel?.cockpitReport?.()||null,
 worldState:function(id,ms=simMs){const b=UniverseObserver.body(id),p=physicalBody(id,ms);if(!b||!p)return null;return {id,epochMs:ms,positionM:p,velocityMps:physicalBody(id,ms+500).map((v,i)=>v-physicalBody(id,ms-500)[i]),radiusM:b.meanRadiusM,axesM:b.axesM,mu:b.mu,orientation:canonicalBodyOrientation(id,ms)?.toArray()||null,positionSource:positionSource(id),terrain:GLOBAL_DEM_FILE[id]?'assets/terrain/'+GLOBAL_DEM_FILE[id]+'.json':null};},
 // Read-only diagnostic: real positions in km vs illustrative observatory scene units.
 coordinateAudit:function(){var ep=planetRecs.earth.tiltG.position.clone(),mp=moonRecs[0].mesh.position.clone().add(ep),mer=planetRecs.mercury.tiltG.position,venus=planetRecs.venus.tiltG.position;return {date:simMs,moonTelemetryKm:moonDistKm(),mode:currentClockProfile(),earthKm:bodyPositionKm('earth'),moonKm:bodyPositionKm('moon'),mercuryKm:bodyPositionKm('mercury'),venusKm:bodyPositionKm('venus'),earth:ep.toArray(),moon:mp.toArray(),mercury:mer.toArray(),venus:venus.toArray(),moonLocal:moonRecs[0].mesh.position.length(),webbLocal:craftRecs.jwst?craftRecs.jwst.grp.position.distanceTo(ep):null};},
 enterOrbit:enterOrbit,startObserverTransit:startObserverTransit,observationLand:observationLand,updateOrbitDistance:updateOrbitDistance,observationTeleport:observationTeleport,observationTeleportSurface:observationTeleportSurface,currentSeparation:currentSeparation,startPhysicalTransfer:startPhysicalTransfer,prepareDragonX:prepareDragonX,physicalTransferReport:()=>physicalTransfer?{target:physicalTransfer.to,requestedDestination:physicalTransfer.requestedDestination||physicalTransfer.to,parking:!!physicalTransfer.parking,fromLaunch:!!physicalTransfer.fromLaunch,guidancePhase:physicalTransfer.state.propulsion?.guidancePhase||(physicalTransfer.parking?'parking':null),guidanceLabel:physicalGuidanceLabel(physicalTransfer),departureWarning:physicalTransfer.departureWarning||null,appliedWarp:physicalTransfer.appliedWarp||0,guidanceSliced:physicalTransfer.guidanceSliced||0,guidanceSlicer:physicalTransfer._guidanceSlicer?physicalTransfer._guidanceSlicer.report():null,ephemerisCache:typeof physicalBodyCache!=='undefined'&&physicalBodyCache?physicalBodyCache.report():null,fuelKg:physicalTransfer.state.propulsion?.fuelKg??null,usedDeltaVMps:physicalTransfer.state.propulsion?.usedDeltaVMps??null,positionM:physicalTransfer.state.p.slice(),velocityMps:physicalTransfer.state.v.slice(),elapsed:physicalTransfer.state.elapsed,coasting:physicalTransfer.coasting,stop:physicalTransfer.stop,deorbit:physicalTransfer.deorbit,air:physicalTransfer.state.air||null,returnVehicle:physicalTransfer.state.returnVehicle||null,ephemeris:physicalTransfer.ephemeris||null,landingPlan:physicalTransfer.landingPlan||null,fuelPreview:physicalTransfer.fuelPreview||null,departureAltitudeM:physicalTransfer.departureAltitudeM,contact:physicalTransfer.contact||null,lander:physicalTransfer.state.lander||null,vehicle:physicalTransfer.state.lander?(physicalTransfer.state.lander.vehicle==='dragon-x'?'LUNX Dragon X V61 (original V60 capsule with fictional landing module)':'generic powered lander (fictional; separate from Crew Dragon)'):physicalTransfer.state.returnVehicle?(physicalTransfer.state.returnVehicle.kitAttached?'Dragon X attached parachute return':'original LUNX Crew Dragon V60 return'):'physical observer',altitudeM:destinationView?(destinationView.rangeKm-(destinationView.surfaceRadiusKm||UniverseRealism.BODIES[physicalTransfer.to].radiusKm))*1000:null,demReady:!!physicalTransfer.contactDem,visual:physicalTransfer.visualReport||null,terrain:[...destinationCloseTerrain.values()].filter(x=>x.mesh.visible).map(x=>({spanM:x.data.span,vertices:x.data.n**2,lat:x.data.lat,lon:x.data.lon})),chase:!!physicalTransfer.chase}:null,
 bodyPositionKm:bodyPositionKm,surfaceGravity:surfaceGravity,
 landAtCoordinates:function(id,lat,lon){return landAtPlace({id:'custom',lat,lon},id);}};
/* FIX3 item 16 — FREE LANDING ANYWHERE (Earth, Moon, Mars).
   The ground underfoot is always real surveyed terrain, never illustration:
   - At the preset site the ground is the body's local DEM (UniverseTerrain.apply).
   - Anywhere else it is the body's GLOBAL DEM (earth-global / moon-global /
     mars-global), sampled as a 6 km local patch around the chosen lat/lon
     through UniverseRealism.localPatch — the same real-terrain system, not
     a second one. The ground mesh is the same 680 m mesh in every case;
     the patch is sampled at x*8/z*8, i.e. 5.44 km of real terrain shown
     across it (the pre-existing Earth behaviour, kept for all three bodies
     so the three landings are comparable; horizontal scale is compressed
     8x and relief is capped at -40..+90 m — see the report for the honest
     limits of this coarse global grid).
   - The walking height (surfHeight), the sky (surfSite override) and the
     sight chips all follow the chosen spot. Site-specific objects (Falcon,
     pad, rovers, lander, tags, preset-site terrain shells) belong to the
     preset site and are hidden at a chosen spot — never shown standing on
     ground they never stood on — and restored on return.
   - Bodies with no global DEM on file take no custom spot at all: their
     landing stays at the preset site, where their local DEM actually is.
   landAtPlace(p, bodyId) keeps its old call shape (chips + Go button);
   p.preset (the ⌂ preset-site chip) restores the preset site instead. */
var globalDemCache={};
function loadGlobalDem(id){
 var file=GLOBAL_DEM_FILE[id];if(!file)return Promise.resolve(null);
 if(globalDemCache[id])return globalDemCache[id];
 return globalDemCache[id]=fetch('assets/terrain/'+file+'.json').then(function(r){if(!r.ok)throw Error(r.status);return r.json()}).then(async function(d){
  // Reuse the registered, measured preset-site DEM, not its illustrative
  // scene heights. A failed local survey leaves the global survey intact.
  if(['earth','moon','mars'].includes(id))try{
   const q=await UniverseTerrain.load(id,'Local '+id+' survey','global terrain retained');
   if(q&&Number.isFinite(q.latitude)&&Number.isFinite(q.longitude)&&q.span>0){
    const spacing=q.span/(q.n-1),native=id==='moon'?Math.max(spacing,1900):id==='mars'?Math.max(spacing,463):null;
    d.localSurvey={...q,radiusM:UniverseRealism.BODIES[id].radiusKm*1000,nativeSpacingM:native};
   }
  }catch(e){console.warn('Registered local survey unavailable',id,e.message);}
  return d;
 }).catch(function(){delete globalDemCache[id];window.UniverseLoadIssue&&UniverseLoadIssue('Global '+id+' DEM','preset-site terrain in use');return null});
}
function _hideForCustom(o){if(!o||o.userData._visBeforeCustom!==undefined)return;o.userData._visBeforeCustom=o.visible;o.visible=false;}
function _showAfterCustom(o){if(!o)return;if(o.userData._visBeforeCustom!==undefined)o.visible=o.userData._visBeforeCustom;delete o.userData._visBeforeCustom;}
// Surface LOD samples the same registered planetary atlas as orbit,
// until higher-resolution measured imagery for this exact site is ready.
// Only explicitly registered, measured atlas entries replace the
// preset ground colour. Never override a local photograph or custom site.
var registeredSurfaceAtlasManifest=null,registeredSurfaceAtlasPending=false,registeredSurfaceAtlasRetry=0;
function syncRegisteredSurfaceAtlas(cfg){
 const group=surfCache[cfg.id],u=group?.userData,mesh=u?.groundMesh,atlas=skyRealObj(cfg.id)?.material?.map;
 if(!u?.demApplied||cfg.customTerrain||u.customTerrainApplied||u.surfaceAlbedo||u.referenceImagery||!mesh||!atlas?.image?.width)return;
 if(!registeredSurfaceAtlasManifest){
  if(!registeredSurfaceAtlasPending&&performance.now()>registeredSurfaceAtlasRetry){registeredSurfaceAtlasPending=true;fetch('assets/tex/hires/manifest.json').then(r=>{if(!r.ok)throw Error('Atlas manifest unavailable');return r.json()}).then(m=>registeredSurfaceAtlasManifest=m).catch(()=>registeredSurfaceAtlasRetry=performance.now()+30000).finally(()=>registeredSurfaceAtlasPending=false);}
  return;
 }
 const entry=registeredSurfaceAtlasManifest[cfg.id];
 if(!entry?.registeredMeasured||!entry.source||entry.registration!=='IAU east-positive planetocentric equirectangular -180..180, north first')return;
 if(u.presetAtlasSource===atlas)return;
 const pos=mesh.geometry.attributes.position,uv=new THREE.BufferAttribute(new Float32Array(pos.count*2),2);
 for(let i=0;i<pos.count;i++){const q=UniverseRealism.surfaceGeo(cfg.id,cfg.realDem.latitude,cfg.realDem.longitude,pos.getX(i),pos.getZ(i));if(!q)return;uv.setXY(i,q.u,q.v);}
 const tex=atlas.clone();tex.wrapS=THREE.RepeatWrapping;tex.wrapT=THREE.ClampToEdgeWrapping;tex.anisotropy=governorAnisotropy(8);tex.needsUpdate=true;
 u.presetAtlasTexture?.dispose();u.presetAtlasTexture=tex;u.presetAtlasSource=atlas;
 mesh.geometry.setAttribute('uv',uv);mesh.material.map=tex;mesh.material.vertexColors=false;mesh.material.color.set(0xffffff);mesh.material.needsUpdate=true;
 u.imageryStatus={state:'ready',registered:true,source:entry.source,pixels:atlas.image.width};
 u.presetAtlasReport={source:entry.source,nativeGridM:entry.nativeGridM,width:atlas.image.width,height:atlas.image.height,coverage:'registered global image; local detail limited by source'};
}
function applySharedGroundAtlas(cfg,p,grp,gm){
 const atlas=skyRealObj(cfg.id)?.material?.map;
 if(!atlas?.image?.width)return false;
 const pos=gm.geometry.attributes.position,uv=new THREE.BufferAttribute(new Float32Array(pos.count*2),2);
 for(let i=0;i<pos.count;i++){
  const q=UniverseRealism.surfaceGeo(cfg.id,p.lat,p.lon,pos.getX(i),pos.getZ(i));
  if(!q)return false;uv.setXY(i,q.u,q.v);
 }
 const tex=atlas.clone();tex.wrapS=THREE.RepeatWrapping;tex.wrapT=THREE.ClampToEdgeWrapping;tex.needsUpdate=true;
 gm.geometry.setAttribute('uv',uv);gm.material.map=tex;gm.material.color.set(0xffffff);gm.material.vertexColors=false;gm.material.needsUpdate=true;
 grp.userData.customImageryTexture=tex;
 grp.userData.customImagery={source:'Registered global planetary atlas (same source as orbit)',sourceUrl:atlas.image.src||null,width:atlas.image.width,height:atlas.image.height,nativeResolutionM:2*Math.PI*UniverseRealism.BODIES[cfg.id].radiusKm*1000/atlas.image.width,coverage:'global atlas; fine local detail unresolved'};
 return true;
}
function applyCustomLanding(cfg,p,dem){
 var R=window.UniverseRealism;
 var patch=(dem&&dem.__patch)?dem.__patch:R.localPatch(dem,p.lat,p.lon,680,65,cfg.id);if(!patch)return false;
 var grp=surfCache[cfg.id];if(!grp||!grp.userData.groundMesh)return false;
 var gm=grp.userData.groundMesh,pos=gm.geometry.attributes.position,cols=gm.geometry.attributes.color;
 if(!grp.userData.presetGround){
  /* Snapshot the preset ground's heights — Y components ONLY. (A first
     version stored the whole interleaved xyz array here and restored it
     with setY(i, pg.y[i]), which wrote x/z values into Y and left the
     restored ground at ±340 m — caught live in the restore probe.) */
  var _ys=new Float32Array(pos.count);
  for(var _yi=0;_yi<pos.count;_yi++)_ys[_yi]=pos.getY(_yi);
  grp.userData.presetGround={y:_ys,color:cols?Float32Array.from(cols.array):null,map:gm.material.map||null,materialColor:gm.material.color.clone(),uv:gm.geometry.attributes.uv?.clone()||null};
 }
 var G=cfg.ground;
 for(var i=0;i<pos.count;i++){var x=pos.getX(i),z=pos.getZ(i);
  var h=patch.sample(x,z);
  pos.setY(i,h);
  if(cols){var t=Math.max(0,Math.min(1,h/60+0.35));
   if(cfg.id==='earth')cols.setXYZ(i,0.16+0.5*t,0.34+0.25*t,0.14+0.2*t);
   else{var c=t<0.5?mix3(G.low,G.mid,t*2):mix3(G.mid,G.high,(t-0.5)*2);
    var v=0.86+0.28*(Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1);
    cols.setXYZ(i,c[0]*v,c[1]*v,c[2]*v)}}}
 pos.needsUpdate=true;if(cols)cols.needsUpdate=true;
 gm.geometry.computeVertexNormals();gm.geometry.computeBoundingSphere();
 if(grp.userData.customImageryTexture){grp.userData.customImageryTexture.dispose();delete grp.userData.customImageryTexture;}
 delete grp.userData.customImagery;
 gm.material.map=null;gm.material.vertexColors=false;gm.material.color.set(0x858585);gm.material.needsUpdate=true;
 applySharedGroundAtlas(cfg,p,grp,gm);
 gm.visible=true; /* the LC-39A 3D-tile pass hides the ground mesh when its tiles are ready — the chosen ground is this mesh, so it stays visible */
 grp.userData.customTerrainApplied=true;
 cfg.customTerrain={patch:patch,lat:p.lat,lon:p.lon,name:p.name,source:dem.source,spacingDegrees:dem.spacingDegrees,baseElevationM:patch.baseElevationM};
 SURF_CUSTOM_SITE[cfg.id]={lat:p.lat,lon:p.lon,note:p.name+' — chosen landing spot'};
 /* Site objects stay at the preset site: hide them (prior visibility
    saved per object, so restore is exact — the launch sky mesh, for
    instance, is invisible by default and must stay invisible). */
 (grp.userData.groundSeated||[]).forEach(_hideForCustom);
 (grp.userData.siteTags||[]).forEach(function(o){_hideForCustom(o);o.userData._tagOff=true});
 var L=grp.userData.launch;
 if(L){[L.falcon,L.legacyTower].forEach(_hideForCustom);
  (L.legacyPad||[]).forEach(_hideForCustom);(L.legacyLanding||[]).forEach(_hideForCustom);
  (L.siteTags||[]).forEach(function(o){_hideForCustom(o);o.userData._tagOff=true});
  if(L.continuous){if(L.continuous.globe)_hideForCustom(L.continuous.globe);if(L.continuous.tiles&&L.continuous.tiles.parent)_hideForCustom(L.continuous.tiles.parent);}}
 /* Preset-site terrain shells are the wrong ground anywhere else: the
    local-DEM tile shell hides here (its update() hides it too while
    customTerrain is set); the KSC regional backdrop rings hide by name;
    the LC-39A 3D-tile update hides itself while customTerrain is set. */
 if(grp.userData.terrainTiles&&grp.userData.terrainTiles.parent)_hideForCustom(grp.userData.terrainTiles.parent);
 grp.traverse(function(o){if(o.name==='HD measured near-site terrain'||o.name==='Measured Cape Canaveral region')_hideForCustom(o)});
 surfPos.set(0,0,0);jumpHeight=0;jumpVelocity=0;surfGrounded=true;
 document.getElementById('surfTitle').textContent=p.name;
 var src=document.getElementById('surfDataSource');
 if(src)src.textContent=dem.source+' · '+p.name+' ('+p.lat.toFixed(2)+'°, '+p.lon.toFixed(2)+'°) · base elevation '+Math.round(patch.baseElevationM)+' m';
 buildSurfaceSights(cfg);
 updateSurface(0);
 if(cfg.id==='earth'&&window.UniverseEarthTiles?.localImagery){
  const selected=cfg.customTerrain;
  UniverseEarthTiles.localImagery(p.lat,p.lon,680).then(im=>{
   if(cfg.customTerrain!==selected||!surfaceActive||currentSurf!==cfg)return;
   const tex=new THREE.CanvasTexture(im.canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=governorAnisotropy(8);tex.generateMipmaps=true;
   grp.userData.customImageryTexture?.dispose();UniverseTerrain.setMap(THREE,gm,tex,im.spanM);grp.userData.customImageryTexture=tex;
   grp.userData.customImagery={source:im.source,sourceUrl:im.sourceUrl,span:im.spanM,nativeResolutionM:im.nativeResolutionM,width:im.n,height:im.n,tileCount:im.tileCount};
   if(src){src.append(' · ');const link=document.createElement('a');link.href=im.sourceUrl;link.target='_blank';link.rel='noopener';link.textContent=im.source;src.append(link);}
  }).catch(err=>{if(cfg.customTerrain===selected)console.warn('Real Earth imagery unavailable at selected location:',err.message);});
 }
 return true;
}
function reapplyCustomLanding(cfg){
 /* The surface group was rebuilt (or the terrain pass re-ran) after a
    custom landing: re-write the chosen ground from the stored patch —
    no fetch, no preset-site fallback. */
 var ct=cfg.customTerrain;if(!ct)return false;
 var grp=surfCache[cfg.id];if(!grp||!grp.userData.groundMesh)return false;
 grp.userData.customTerrainApplied=false;
 return applyCustomLanding(cfg,{id:'custom',name:ct.name,lat:ct.lat,lon:ct.lon},{source:ct.source,spacingDegrees:ct.spacingDegrees,heights:null,width:0,height:0,__patch:ct.patch});
}
function restorePresetSite(id){
 var cfg=SURF[id];if(!cfg)return false;
 var grp=surfCache[id];if(!grp||!grp.userData.groundMesh)return false;
 var pg=grp.userData.presetGround;
 if(pg){var pos=grp.userData.groundMesh.geometry.attributes.position,cols=grp.userData.groundMesh.geometry.attributes.color;
  for(var i=0;i<pos.count;i++)pos.setY(i,pg.y[i]);
  if(cols&&pg.color)for(var j=0;j<cols.count;j++){cols.setXYZ(j,pg.color[j*3],pg.color[j*3+1],pg.color[j*3+2]);}
  pos.needsUpdate=true;if(cols)cols.needsUpdate=true;
  grp.userData.groundMesh.geometry.computeVertexNormals();grp.userData.groundMesh.geometry.computeBoundingSphere();
  if(grp.userData.customImageryTexture){grp.userData.customImageryTexture.dispose();delete grp.userData.customImageryTexture;}delete grp.userData.customImagery;
  if(pg.uv)grp.userData.groundMesh.geometry.setAttribute('uv',pg.uv.clone());
  grp.userData.groundMesh.material.map=pg.map;if(pg.materialColor)grp.userData.groundMesh.material.color.copy(pg.materialColor);grp.userData.groundMesh.material.vertexColors=!pg.map;grp.userData.groundMesh.material.needsUpdate=true;}
 delete cfg.customTerrain;delete SURF_CUSTOM_SITE[id];grp.userData.customTerrainApplied=false;
 (grp.userData.groundSeated||[]).forEach(_showAfterCustom);
 (grp.userData.siteTags||[]).forEach(function(o){_showAfterCustom(o);o.userData._tagOff=false});
 var L=grp.userData.launch;
 if(L){[L.falcon,L.legacyTower].forEach(_showAfterCustom);
  (L.legacyPad||[]).forEach(_showAfterCustom);(L.legacyLanding||[]).forEach(_showAfterCustom);
  (L.siteTags||[]).forEach(function(o){_showAfterCustom(o);o.userData._tagOff=false});
  if(L.continuous){if(L.continuous.globe)_showAfterCustom(L.continuous.globe);if(L.continuous.tiles&&L.continuous.tiles.parent)_showAfterCustom(L.continuous.tiles.parent);}}
 if(grp.userData.terrainTiles&&grp.userData.terrainTiles.parent)_showAfterCustom(grp.userData.terrainTiles.parent);
 grp.traverse(function(o){if(o.name==='HD measured near-site terrain'||o.name==='Measured Cape Canaveral region')_showAfterCustom(o)});
 surfPos.set(0,0,0);jumpHeight=0;jumpVelocity=0;surfGrounded=true;
 document.getElementById('surfTitle').textContent=cfg.name;
 var src=document.getElementById('surfDataSource');
 if(src)src.textContent=cfg.realDem?cfg.realDem.source+' · '+cfg.realDem.resolution+' · '+cfg.realDem.site:'';
 buildSurfaceSights(cfg);
 updateSurface(0);
 return true;
}
function landAtPlace(p,bodyId){
 var id=String(bodyId||(currentSurf&&currentSurf.id)||'earth').toLowerCase();
 var cfg=SURF[id];if(!cfg||!surfaceActive||currentSurf!==cfg)return false;
 if(p&&p.preset){cfg.customLandingTicket=null;return restorePresetSite(id);}
 if(!hasGlobalDem(id))return false;
 var la=parseFloat(p.lat),lo=parseFloat(p.lon);
 if(!isFinite(la)||!isFinite(lo))return false;
 var spot={id:'custom',name:p.name||(la.toFixed(2)+'°, '+lo.toFixed(2)+'°'),lat:Math.max(-90,Math.min(90,la)),lon:((lo+540)%360)-180};
 var ticket=Symbol('landing');cfg.customLandingTicket=ticket;
 loadGlobalDem(id).then(async function(dem){
  const valid=()=>cfg.customLandingTicket===ticket&&surfaceActive&&currentSurf===cfg;
  if(!valid())return;
  // Request a real near-site elevation patch for ANY Earth coordinates;
  // retain the bundled global DEM offline and outside Mercator coverage.
  if(id==='earth'&&window.UniverseEarthTiles?.localPatch){
   try{const patch=await UniverseEarthTiles.localPatch(spot.lat,spot.lon,680,65);
    if(!valid())return;
    dem={source:'Mapzen Terrarium elevation tiles · measured local patch (z'+patch.zoom+', nominal '+patch.nominalMPerPixel.toFixed(1)+' m/px)',spacingDegrees:patch.nominalMPerPixel/111195,__patch:patch};
   }catch(e){console.warn('Near-site Earth terrain unavailable; using bundled global elevation',e.message);}
  }
  if(!valid())return;
  if(dem){applyCustomLanding(cfg,spot,dem);surfSkyLastId=null;updateSurface(0);}
  else{var e=document.getElementById('surfDataSource');if(e)e.textContent='Chosen landing terrain unavailable — still at previous site';}
 });
 return true;
}
var dSpeedHudEl=document.getElementById('dSpeedHud');
if(dSpeedHudEl)dSpeedHudEl.addEventListener('change',function(){descSpeed=parseFloat(this.value)||1;var dp=document.getElementById('dSpeed');if(dp)dp.value=this.value});
var surfToggleEl=document.getElementById('surfToggle');
if(surfToggleEl)surfToggleEl.addEventListener('click',function(){var open=document.body.classList.toggle('surf-open');surfToggleEl.textContent=open?'Hide ▴':'Details ▾';surfToggleEl.setAttribute('aria-expanded',open?'true':'false')});
document.getElementById('landBtn').onclick=function(){if(!selected)return;if(isObservation()&&observationLand(String(selected.name).toLowerCase()))return;enterAtmosphere(selected.name)};
function jumpSurface(){if(!surfaceActive||exitingSurface||launchActive||currentSurf.kind==='deck'||!surfaceGravity(currentSurf.id)||!surfGrounded)return;jumpVelocity=3;surfGrounded=false;}
 document.getElementById('jumpBtn').onclick=jumpSurface;document.addEventListener('keydown',function(e){if(e.key.toLowerCase()==='j'&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName||''))jumpSurface()});
 var walkBtnEl=document.getElementById('walkBtn');
walkBtnEl.addEventListener('pointerdown',function(e){e.preventDefault(); walking=true});
['pointerup','pointerleave','pointercancel'].forEach(function(ev){walkBtnEl.addEventListener(ev,function(){walking=false})});
document.addEventListener('keydown',function(e){
 if(e.key==='Escape'&&!document.getElementById('destPicker').hidden){closeDestinationPicker();return}
 if(e.key==='Escape'&&surfaceActive&&document.getElementById('travelOv').hidden)exitSurface();
 if((e.key==='w'||e.key==='W')&&surfaceActive)walking=true});
document.addEventListener('keyup',function(e){if(e.key==='w'||e.key==='W')walking=false});

/* ================= SPACECRAFT FLIGHT — launch & intercept =================
   Your ship leaves Earth orbit and flies a smooth arc to its target — which
   keeps moving on its real calculated orbit the whole way, so this is an
   intercept, not a trip to a fixed point. The console range is the REAL
   distance between the two bodies (JPL elements / real lunar range),
   counted down by your progress along the route. */
var frameDt=0;
function buildShip(){
 var g=new THREE.Group();
 part(g,new THREE.CylinderGeometry(0.30,0.34,0.85,16),MAT_WHITE,0,0,0,Math.PI/2);
 part(g,new THREE.ConeGeometry(0.30,0.42,16),stdM(0xea580c,0.4,0.5),0,0,0.64,Math.PI/2);
 part(g,new THREE.CylinderGeometry(0.34,0.34,0.5,16),MAT_DARK,0,0,-0.66,Math.PI/2);
 panel(g,1.5,0.55,MAT_PANEL,1.08,0,-0.66); panel(g,1.5,0.55,MAT_PANEL,-1.08,0,-0.66);
 var eng=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0x7dd3fc,transparent:true,opacity:0.15,depthWrite:false,blending:THREE.AdditiveBlending}));
 eng.position.set(0,0,-1.1); eng.scale.setScalar(1.1); g.add(eng); g.userData.engine=eng;
 var ring=new THREE.Sprite(new THREE.SpriteMaterial({map:ringTexC,color:0x7dd3fc,transparent:true,opacity:0.5,depthWrite:false}));
 ring.scale.setScalar(3.4); g.add(ring); g.userData.ring=ring;   // fix3: stored so the sim can hide this locator reticle (the ship only ever renders while flying, i.e. in the sim)
 return g;
}
var shipGroup=buildShip(); solarGroup.add(shipGroup); shipGroup.visible=false;
var shipHit=new THREE.Mesh(new THREE.SphereGeometry(2.3,10,10),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false}));
shipGroup.add(shipHit);
/* Parked personal spacecraft object removed (Crew Dragon is the crewed craft);
   shipGroup is only the in-flight transfer visual, never a labelled/searchable object. */
/* Static local matrices, observatory (2026-12-12): construction is complete
   here, and the per-frame writers are fully enumerated — updatePositions
   writes tiltG positions, planet/moon mesh spin+scale, measured-asteroid
   and Halley positions, craft group pose/scale (+ hit scale in the sim),
   exoplanet mesh positions and cloud spin; applyTrueScaleSim writes
   atmo-shell scale and visibility; updateEclipseGeometry writes the shadow
   cones/align line; updateShip writes shipGroup pose; animate pulses
   sunGlow scale; layer fades write material opacity/visibility only;
   sky-borrowing re-parents sun/planet/moon meshes (their children ride
   along, locals untouched). Everything frozen below is placed once at
   build and never rewritten: layer-group subtrees (stars/deep/milky/
   cosmic/exo minus the orbiting exoplanet meshes), orbit lines, belts,
   nebula sprites, Halley tail, heliosphere shells, Oort/ISM/Proxima
   markers, planet rings, moon holders, rover parts (not the hit target),
   ship parts. Lights stay live (negligible count, target semantics).
   Async additions freeze at their own mount points: sky catalogue bins +
   Milky Way sphere in fillSimulationSky, deep-sky points in their fetch,
   DEM shell group in globeDemMount. Measured asteroids stay live (orbit
   positions). A frozen local is exact; matrixWorldAutoUpdate stays on,
   so moving ancestors propagate exactly as before. */
function freezeObsNode(o){if(!o||o.isLight||o.matrixAutoUpdate!==true||typeof o.updateMatrix!=='function'||o.isSkinnedMesh||o.isBone)return 0;o.updateMatrix();o.matrixAutoUpdate=false;return 1;}
function freezeObsTree(root,exclude){let n=0;if(!root)return 0;root.traverse(function(o){if(o!==root&&!(exclude&&exclude.has(o)))n+=freezeObsNode(o);});return n;}
(function freezeObservatory(){
 var census=function(){var total=0,auto=0;scene.traverse(function(o){total++;if(o.matrixAutoUpdate)auto++;});return {total:total,auto:auto};};
 var before=census(),frozen=0;
 [solarGroup,exoGroup,deepGroup,starsGroup,milkyGroup,cosmicGroup,craftGroup].forEach(function(g){frozen+=freezeObsNode(g);});
 frozen+=freezeObsTree(starsGroup);frozen+=freezeObsTree(deepGroup);
 frozen+=freezeObsTree(milkyGroup);frozen+=freezeObsTree(cosmicGroup);
 frozen+=freezeObsTree(exoGroup,new Set(exoRecs.map(function(x){return x.mesh;})));
 orbitLines.forEach(function(l){frozen+=freezeObsNode(l);});
 beltPts.forEach(function(p){frozen+=freezeObsNode(p);});
 nebulaSprites.forEach(function(s){frozen+=freezeObsNode(s);});
 helioShells.forEach(function(h){frozen+=freezeObsNode(h.mesh);});
 [halleyTail,oortPts,oortMk,ismPts,proximaMk,proximaLine].forEach(function(o){frozen+=freezeObsNode(o);});
 if(proximaMk)proximaMk.children.forEach(function(c){frozen+=freezeObsNode(c);});
 Object.keys(planetRecs).forEach(function(id){planetRecs[id].mesh.children.forEach(function(c){if(c.geometry&&c.geometry.type==='RingGeometry')frozen+=freezeObsNode(c);});});
 moonRecs.forEach(function(mr){frozen+=freezeObsNode(mr.holder);});
 Object.keys(craftRecs).forEach(function(id){var g=craftRecs[id].grp;frozen+=freezeObsTree(g,new Set([g.userData.hit]));});
 frozen+=freezeObsTree(shipGroup);
 var after=census();
 window.UniverseObsFrozen={before:before,after:after,frozen:frozen};
 window.UniverseObsCensus=census;
})();
function auDistKm(id){var d=simDays(); return keplerAU(planetRecs.earth.el,d).distanceTo(keplerAU(planetRecs[id].el,d))*AU_KM}
function moonObj(n){for(var i=0;i<moonRecs.length;i++)if(moonRecs[i].mn.n===n)return moonRecs[i].mesh; return null}
var FLIGHT_TARGETS={
 moon:{label:'the Moon',obj:function(){return moonRecs[0].mesh},km:function(){return moonDistKm()},land:'Moon'},
 venus:{label:'Venus',obj:function(){return planetRecs.venus.mesh},km:function(){return auDistKm('venus')},land:'Venus'},
 mars:{label:'Mars',obj:function(){return planetRecs.mars.mesh},km:function(){return auDistKm('mars')},land:'Mars'},
 jupiter:{label:'Jupiter',obj:function(){return planetRecs.jupiter.mesh},km:function(){return auDistKm('jupiter')},land:'Jupiter'},
 europa:{label:'Europa',obj:function(){return moonObj('Europa')},km:function(){return auDistKm('jupiter')+671034},land:'Europa'},
 saturn:{label:'Saturn',obj:function(){return planetRecs.saturn.mesh},km:function(){return auDistKm('saturn')},land:'Saturn'},
 titan:{label:'Titan',obj:function(){return moonObj('Titan')},km:function(){return auDistKm('saturn')+1221870},land:'Titan'},
 neptune:{label:'Neptune',obj:function(){return planetRecs.neptune.mesh},km:function(){return auDistKm('neptune')},land:'Neptune'}
};
/* Package C — simulation presence: every object the observable scene
   shows, resolved to a real position in the Newtonian simulation
   (SI heliocentric metres, same frame as physicalBody). positionOf()
   is the live resolver; table() is the honest per-object audit —
   inSimulation true means the simulation can navigate to it, and
   flightTarget lists the objects the flight console can launch to.
   Objects with no meaningful simulation position (catalogue-only
   missions, deep-sky / exoplanet markers on the log scale) report
   inSimulation:false with the reason, never a faked position. */
window.UniverseSimPresence={
 version:1,
 positionOf:function(id,ms){
  try{var p=physicalBody(id,ms==null?simMs:ms);return p?p.slice():null}catch(e){return null}
 },
 targets:function(){return Object.keys(FLIGHT_TARGETS)},
 table:function(){
  var rows=[];
  function row(id,name,kind,note){
   var p=null;try{p=physicalBody(id,simMs)}catch(e){p=null}
   rows.push({id:id,name:name,kind:kind,inSimulation:!!p,
    flightTarget:!!FLIGHT_TARGETS[id],
    positionKind:p?(craftData(id)?'spacecraft':'body'):(note||'none'),
    note:note||''});
  }
  Object.keys(planetRecs).forEach(function(id){row(id,planetRecs[id].el.name,'planet')});
  MOONS.forEach(function(m){row(m.n.toLowerCase(),m.n,'moon')});
  CRAFT.forEach(function(cr){row(cr.id,cr.name,'spacecraft',
   cr.kind==='cruise'?'illustrative cruise interpolation — not an ephemeris':null)});
  row('halley',"Halley's Comet",'comet');
  CRAFT_CATALOG.forEach(function(c){rows.push({id:c.name.toLowerCase().replace(/[^a-z0-9]/g,''),name:c.name,kind:'spacecraft (catalogue)',inSimulation:false,flightTarget:false,positionKind:'none',note:'Catalogue-only: listed without an invented position'})});
  DEEP.forEach(function(o){rows.push({id:'deep:'+o.n,name:o.n,kind:'deep-sky marker',inSimulation:false,flightTarget:false,positionKind:'none',note:'Log-scale direction marker at '+o.dist+' — no SI position at sim scale; reached by interstellar voyage, not Newtonian flight'})});
  NEARBY_STARS.forEach(function(s){rows.push({id:'star:'+s.n,name:s.n,kind:'nearby star marker',inSimulation:false,flightTarget:false,positionKind:'none',note:'Log-scale marker at real RA/Dec, '+s.d+' ly — no SI position at sim scale'})});
  EXO.forEach(function(x){rows.push({id:'exo:'+x.n,name:x.n,kind:'exoplanet (catalogue)',inSimulation:false,flightTarget:false,positionKind:'none',note:'Catalogue entry in its host system at '+x.dist+' — visited via the exoplanet-system view, not Newtonian flight'})});
  /* Exoplanet host stars ARE real 3D objects in the one scene — each at
     its host's real RA/Dec direction and real catalogue distance on the
     unified log scale (uniLy). Their planets orbit at illustrative
     log-spaced radii (periods/radii/masses are the real archive values).
     No SI simulation position: light-year distances have no meaningful
     place in the SI heliocentric resolver, so they report as real
     observable objects without a Newtonian position — not as sim objects. */
  rows.push({id:'exo-host:trappist-1',name:'TRAPPIST-1',kind:'exoplanet host star (3D)',inSimulation:false,flightTarget:false,positionKind:'log-scale',note:'Real 3D system at real RA 23h06m / Dec −05°02′, 39.5 ly — planets log-spaced illustrative'});
  EXO_SYSTEMS.forEach(function(s){rows.push({id:'exo-host:'+s.id,name:s.host,kind:'exoplanet host star (3D)',inSimulation:false,flightTarget:false,positionKind:'log-scale',note:'Real 3D system at real RA/Dec, '+s.dist+' — planets log-spaced illustrative'})});
  return rows;
 }
};
/* Package C — LOD source (Phase 1): read-only accessor the LOD policy
   loop (universe-lod.js, booted from universe-integration.js) uses to
   evaluate distance bands. It exposes the active camera position and
   the observable bodies with their radii and texture keys. It does not
   move, rescale or reposition anything — LOD changes rendered detail
   only. When the user is standing on a world's surface, that world's
   distance is its own radius (band 3); everything else is measured
   from the main camera. */
/* Batch 7: the LOD controller loads lowUrl itself on its first low
   tick, which would fetch every deferred base map the moment the
   entry choice opens the gate. Expose lowUrl only once the base map
   has actually loaded (scheduler state 'loaded'): before that the
   scheduler owns the first load, and afterwards lowUrl is exactly
   what the controller needs to restore the 2K map on retreat from
   hires. Without a scheduler (fail-open direct loads) lowUrl is
   exposed as before. */
function baseTexLowUrl(id){
 if(typeof TEX==='undefined'||!TEX[id])return null;
 if(baseTexScheduler&&baseTexScheduler.state(id)!=='loaded')return null;
 return TEX[id];
}
window.UniverseLODSource={
 version:1,
 cameraPosition:function(){
  return {x:camera.position.x,y:camera.position.y,z:camera.position.z};
 },
 distanceOverride:function(body){
  if(typeof surfaceActive!=='undefined'&&surfaceActive&&currentSurf&&body.id===currentSurf.id)return body.radius*1.001;
  return null;
 },
 bodies:function(){
  var out=[],tmp=new THREE.Vector3();
  function posOf(obj){return function(){obj.getWorldPosition(tmp);return{x:tmp.x,y:tmp.y,z:tmp.z}}}
  out.push({id:'sun',name:'Sun',kind:'star',radius:6,hero:false,object:sun,material:sun.material,position:posOf(sun)});
  Object.keys(planetRecs).forEach(function(id){
   var rec=planetRecs[id];
   out.push({id:id,name:rec.el.name,kind:'planet',radius:rec.el.vr,hero:false,
    object:rec.mesh,material:rec.mesh.material,position:posOf(rec.mesh),
    lowUrl:baseTexLowUrl(id)});
  });
  moonRecs.forEach(function(mr){
   var id=mr.mn.n.toLowerCase(),mat=mr.mesh.material;
   var entry={id:id,name:mr.mn.n,kind:'moon',
    radius:(mr.mesh.geometry&&mr.mesh.geometry.parameters&&mr.mesh.geometry.parameters.radius)||0.3,
    hero:false,object:mr.mesh,material:mat,position:posOf(mr.mesh)};
   /* fix3 catalogue audit: the low tier is the SAME real 2K map, never a
      regenerated procedural moonTex. Moons with no real texture keep no
      lowUrl and no lowFactory, so the LOD loop leaves the uniform
      catalogue colour alone. */
   entry.lowUrl=baseTexLowUrl(id);
   out.push(entry);
  });
  Object.keys(craftRecs).forEach(function(id){
   var R=craftRecs[id];if(R.dataOnly)return;
   out.push({id:id,name:R.cr.name,kind:'spacecraft',radius:2,hero:false,
    object:R.grp,material:null,position:posOf(R.grp)});
  });
  return out;
 }
};
/* fix3 — read-only verification handle for the sim scene (no mutation,
   no behaviour change): the live main camera and scene, the current
   mode, and Saturn's ring geometry as built (inner/outer radius in
   scene units against the planet's own radius), so a drive probe can
   project world geometry to screen pixels and audit the rings against
   theory in the real simulation. */
if(new URLSearchParams(location.search).has('farqa'))window.UniverseFarCapture=function(){
 if(!['deep','milkyway','interstellar','cosmic'].includes(mode)||surfaceActive||simTrueScaleActive()||camAnim)throw Error('Wait for live Observatory camera to settle');
 const layer=({deep:'deep',milkyway:'milky',cosmic:'cosmic',interstellar:'stars'})[mode];if(layerCur[layer]<(mode==='interstellar'?.52:.95))throw Error('Wait for active scale to finish fading');
 const old=renderer.getSize(new THREE.Vector2()),dpr=renderer.getPixelRatio(),aspect=camera.aspect,fov=camera.fov;
 try{
  renderer.setPixelRatio(1);renderer.setSize(3840,2160,false);camera.aspect=3840/2160;camera.updateProjectionMatrix();renderer.render(scene,camera);
  return {png:renderer.domElement.toDataURL('image/png'),mode,simulation:false,heliosphereAlpha:helioShells.map(h=>h.mat.uniforms.a.value),scale:'illustrative logarithmic Observatory',camera:camera.position.toArray(),layers:{...layerCur},date:new Date(simMs).toISOString()};
 }finally{renderer.setPixelRatio(dpr);renderer.setSize(old.x,old.y,false);camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();}
};
window.UniverseSimDebug={
 camera:function(){return camera},
 scene:function(){return scene},
 mode:function(){return mode},
 saturnRing:function(){var rec=planetRecs.saturn;if(!rec)return null;var ring=null;
  rec.mesh.children.forEach(function(c){if(c.geometry&&c.geometry.type==='RingGeometry')ring=c});
  if(!ring)return null;
  return{planetRadius:rec.el.vr,innerRadius:ring.geometry.parameters.innerRadius,
   outerRadius:ring.geometry.parameters.outerRadius,
   innerFactor:ring.geometry.parameters.innerRadius/rec.el.vr,
   outerFactor:ring.geometry.parameters.outerRadius/rec.el.vr};}
};
/* ================= ORBITAL-GLOBE DEM DISPLACEMENT (Phase 1, item 3) ===
   Package A built the surveyed-DEM tile shell (UniverseTerrain.mountTiles)
   and proved it in the SURFACE scenes, but the orbital globes never got
   it: globe creation lives here, with no hook exposing the orbital scene
   to universe-terrain.js. This is that hook: the same shell, mounted on
   the globe meshes themselves, driven by the same DEMs (Mars MOLA, Moon
   LOLA, the other surveyed local grids, and Earth's global Terrarium
   grid — see globeDemGlobalResample), at the same LOD 1/2 bands the
   shell already implements (band 0 hides the tiles, band 1 shows the
   coarse root mesh, band 2 streams in). The shell is a child of the
   globe mesh, so it rides the planet's spin, tilt and orbit exactly
   like the texture it sits on; the per-frame driver hands update() the
   camera in the shell group's own local frame (metres from the body
   centre), which is the frame mountTiles assumes.
   VERTICAL EXAGGERATION (disclosed, not hidden): at true scale the
   tallest real relief is ~0.1% of a body's radius — sub-pixel on any
   screen, so a true-scale globe can never SHOW its terrain. Each shell
   therefore renders heights multiplied by a per-body factor chosen so
   the DEM's full true range spans 2.5% of the body's radius (clamped
   1..40x). The SHAPE is the real DEM — same peaks, valleys and relative
   heights — only the vertical scale is stretched, the way the atmosphere
   shells already exaggerate air thickness with real presence. The probe
   handle below reports both the true DEM range and the rendered range,
   so the factor is always auditable; distances, positions and physics
   are untouched. */
var globeDemShells=[];
var globeDemLastFrame=0;
var GLOBE_DEM_RADIUS_M={mercury:2439700,venus:6051800,earth:6371000,mars:3389500,moon:1737400,titan:2574700,enceladus:252100,mimas:198200,tethys:531100,dione:561400,rhea:763800,ceres:469700,pluto:1188300};
function globeDemSmooth(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);}
/* Adapt one surveyed DEM for the globe shell: heights are re-centred on
   their own mean (the globe sphere IS the mean surface, so the patch
   straddles it — high ground pokes out, low ground hides inside the
   globe where the real texture shows), multiplied by the per-body
   exaggeration, and feathered to exactly the sphere over the outer 15%
   of the patch so the rim never floats above the globe or leaves a gap. */
function globeDemAdapt(dem,radiusM){
 var n=dem.n,h=dem.heights,mn=Infinity,mx=-Infinity,sum=0,i;
 for(i=0;i<h.length;i++){if(h[i]<mn)mn=h[i];if(h[i]>mx)mx=h[i];sum+=h[i];}
 var mean=sum/h.length,range=mx-mn;
 var exag=Math.max(1,Math.min(40,0.025*radiusM/Math.max(1,range)));
 var span=dem.span,half=span/2,out=new Float32Array(h.length);
 for(var j=0;j<n;j++)for(var k=0;k<n;k++){
  var x=(k/(n-1)-0.5)*span,z=(j/(n-1)-0.5)*span;
  var dEdge=half-Math.max(Math.abs(x),Math.abs(z));
  out[j*n+k]=(h[j*n+k]-mean)*exag*globeDemSmooth(dEdge/(0.25*half));
 }
 var rmn=Infinity,rmx=-Infinity;
 for(i=0;i<out.length;i++){if(out[i]<rmn)rmn=out[i];if(out[i]>rmx)rmx=out[i];}
 return {dem:{n:n,heights:out,span:span,latitude:dem.latitude,longitude:dem.longitude,offset:0},
  trueMin:mn,trueMax:mx,trueMean:mean,trueRange:range,exag:exag,renderedMin:rmn,renderedMax:rmx};
}
function globeDemSampleGlobal(d,lat,lon){
 var x=(((lon*180/Math.PI+180)%360)+360)%360/360*d.width,y=Math.max(0,Math.min(d.height-1,(90-lat*180/Math.PI)/180*(d.height-1)));
 var i=Math.floor(x)%d.width,j=Math.min(d.height-2,Math.floor(y)),u=x-Math.floor(x),v=y-j;
 var f=function(a,b){return d.heights[b*d.width+(((a%d.width)+d.width)%d.width)];};
 return (f(i,j)*(1-u)+f(i+1,j)*u)*(1-v)+(f(i,j+1)*(1-u)+f(i+1,j+1)*u)*v;
}
/* Resample the global Terrarium grid (720x361, 0.5 deg) onto the shell's
   local tangent grid centred on the Himalayas (28 N, 86 E) — the only
   Earth DEM with globe-scale coverage. The 680 m site grid and the 16 km
   region grid are real but sub-pixel on a globe (16 km is 0.13% of
   Earth's diameter), so they cannot show relief here. Bilinear sampling
   is the same as UniverseContinuousEarth.sample. */
function globeDemGlobalResample(d,latDeg,lonDeg,spanM){
 var n=101,half=spanM/2,lat0=latDeg*Math.PI/180,lon0=lonDeg*Math.PI/180,R=6371000;
 var east=[-Math.sin(lon0),Math.cos(lon0),0],up=[Math.cos(lat0)*Math.cos(lon0),Math.cos(lat0)*Math.sin(lon0),Math.sin(lat0)],south=[Math.sin(lat0)*Math.cos(lon0),Math.sin(lat0)*Math.sin(lon0),-Math.cos(lat0)];
 var heights=new Float32Array(n*n);
 for(var j=0;j<n;j++)for(var i=0;i<n;i++){
  var x=(i/(n-1)-0.5)*spanM,z=(j/(n-1)-0.5)*spanM;
  var gx=east[0]*x+up[0]*R+south[0]*z,gy=east[1]*x+up[1]*R+south[1]*z,gz=east[2]*x+up[2]*R+south[2]*z;
  var l=Math.hypot(gx,gy,gz),lat=Math.asin(gz/l),lon=Math.atan2(gy,gx);
  heights[j*n+i]=globeDemSampleGlobal(d,lat,lon);
 }
 return {n:n,heights:heights,span:spanM,latitude:latDeg,longitude:lonDeg,offset:0};
}
function globeDemMount(cfg){
 var T=window.UniverseTerrain;
 if(!T||typeof T.mountTiles!=='function'){console.warn('Globe DEM: tile shell unavailable');return;}
 var demP=cfg.dem&&typeof cfg.dem.then==='function'?cfg.dem:Promise.resolve(cfg.dem);
 demP.then(function(dem){
  if(!dem)throw new Error('no DEM for '+cfg.id);
  var adapted=cfg.earthGlobal?globeDemAdapt(globeDemGlobalResample(dem,28,86,4000000),cfg.radiusM):globeDemAdapt(dem,cfg.radiusM);
  var lat=adapted.dem.latitude*Math.PI/180,lon=adapted.dem.longitude*Math.PI/180;
  var cl=Math.cos(lat),sl=Math.sin(lat),co=Math.cos(lon),so=Math.sin(lon);
  /* Mesh-local tangent basis at the site (SphereGeometry UV convention:
     u=0 is lon -180, so mesh-local (x,y,z) = geocentric (x,z,-y)).
     east = d/dlon, up = radial, south = -d/dlat; (east,up,south) is
     right-handed, so the shell's local frame IS the site tangent frame
     mountTiles builds its geometry in. */
  var up=new THREE.Vector3(cl*co,sl,-cl*so);
  var east=new THREE.Vector3(-so,0,-co);
  var south=new THREE.Vector3(sl*co,-cl,-sl*so);
  var group=new THREE.Group();
  group.position.copy(up).multiplyScalar(cfg.vrScene);
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east,up,south));
  group.scale.setScalar(cfg.vrScene/cfg.radiusM);
  cfg.mesh.add(group);freezeObsNode(group); /* shell frame is set once here; later passes only read it (worldToLocal) and write tile visibility/materials */
  var ground=(typeof SURF!=='undefined'&&SURF[cfg.id]&&SURF[cfg.id].ground)||null;
  var shell=T.mountTiles(THREE,{id:cfg.id,realDem:adapted.dem,ground:ground},group);
  /* Geocentric tangent basis at the site, for dressing the tiles with
     the globe's own imagery (globeDemDressShell): the same basis
     mountTiles builds its geometry in. */
  var lat0=adapted.dem.latitude*Math.PI/180,lon0=adapted.dem.longitude*Math.PI/180;
  var rec={id:cfg.id,mesh:cfg.mesh,vrScene:cfg.vrScene,radiusM:cfg.radiusM,group:group,shell:shell,adapted:adapted,site:{lat:adapted.dem.latitude,lon:adapted.dem.longitude},spanM:adapted.dem.span,
   geoBasis:{east:[-Math.sin(lon0),Math.cos(lon0),0],up:[Math.cos(lat0)*Math.cos(lon0),Math.cos(lat0)*Math.sin(lon0),Math.sin(lat0)],south:[Math.sin(lat0)*Math.cos(lon0),Math.sin(lat0)*Math.sin(lon0),-Math.cos(lat0)]}};
  globeDemShells.push(rec);
  globeDemDressShell(rec);
 }).catch(function(e){console.warn('Globe DEM unavailable for '+cfg.id+': '+(e&&e.message||e));});
}
/* Dress the shell's tiles in the globe's own imagery, so the displaced
   patch reads as the same world with real relief — not a flat coloured
   sticker. Each tile vertex gets the equirectangular UV of its true
   lat/lon (same formula as universe-earth-tiles.js), and the tile
   material shares the globe mesh's live texture object (re-synced here,
   so a later hires upgrade flows through instead of stranding the
   tiles on a disposed map). Vertex colours are switched off once a map
   is on — the map already carries the world's real colours. Runs cheap
   after the first pass: UVs are set once per geometry, the map only
   when the globe's pointer actually changes. */
function globeDemDressShell(s){
 if(s.noDress)return; /* a diagnostic tint is holding the material */
 var map=s.mesh.material?s.mesh.material.map:null;
 s.shell.parent.traverse(function(o){
  if(!o.isMesh)return;
  var g=o.geometry;
  if(!g.attributes.uv){
   var p=g.attributes.position,uv=new THREE.Float32BufferAttribute(new Float32Array(p.count*2),2),b=s.geoBasis,R=s.radiusM;
   for(var i=0;i<p.count;i++){
    var x=p.getX(i),z=p.getZ(i);
    var gx=b.east[0]*x+b.up[0]*R+b.south[0]*z,gy=b.east[1]*x+b.up[1]*R+b.south[1]*z,gz=b.east[2]*x+b.up[2]*R+b.south[2]*z;
    var l=Math.hypot(gx,gy,gz),lat=Math.asin(gz/l),lon=Math.atan2(gy,gx);
    uv.setXY(i,(lon+Math.PI)/(2*Math.PI),(lat+Math.PI/2)/Math.PI);
   }
   g.setAttribute('uv',uv);
  }
  var m=o.material;
  if(map&&m.map!==map){m.map=map;m.vertexColors=false;m.color.set(0xffffff);m.needsUpdate=true;}
 });
}
/* Mount the shell on every globe with a surveyed DEM. Gas giants have no
   solid-surface DEM in the repo (and no surface to displace); Haumea /
   Makemake / Eris and the moons without a DEM file (Io, Europa,
   Ganymede, Callisto, Charon, Phobos, Deimos, ...) likewise stay smooth
   spheres — reported, not faked. */
function globeDemBoot(){
 var T=window.UniverseTerrain;
 if(!T)return;
 Object.keys(planetRecs).forEach(function(id){
  var rec=planetRecs[id];
  if(id==='earth'){
   fetch('assets/terrain/earth-global.json').then(function(r){if(!r.ok)throw new Error('earth-global '+r.status);return r.json();}).then(function(d){
    globeDemMount({id:'earth',mesh:rec.mesh,vrScene:rec.el.vr,radiusM:GLOBE_DEM_RADIUS_M.earth,dem:d,earthGlobal:true});
   }).catch(function(e){console.warn('Globe DEM: Earth global grid unavailable: '+(e&&e.message||e));});
   return;
  }
  if(['mercury','venus','mars','ceres','pluto'].indexOf(id)<0)return;
  globeDemMount({id:id,mesh:rec.mesh,vrScene:rec.el.vr,radiusM:GLOBE_DEM_RADIUS_M[id],dem:T.load(id)});
 });
 moonRecs.forEach(function(mr){
  var id=mr.mn.n.toLowerCase();
  if(['moon','titan','enceladus','mimas','tethys','dione','rhea'].indexOf(id)<0)return;
  var r=(mr.mesh.geometry&&mr.mesh.geometry.parameters&&mr.mesh.geometry.parameters.radius)||0.3;
  globeDemMount({id:id,mesh:mr.mesh,vrScene:r,radiusM:GLOBE_DEM_RADIUS_M[id],dem:T.load(id)});
 });
}
var globeDemStarted=false;
function maybeStartGlobeDem(){
 if(globeDemStarted||(document.getElementById('entryPicker')&&!window.UniverseEntry?.chosen))return;
 if(launchActive&&lcSurf()?.assetLoading)return;
 globeDemStarted=true;globeDemBoot();
}
/* Per-frame driver (orbital view only): hand each shell the camera in the
   shell group's own local frame — mountTiles.update() assumes the camera
   position is already in that frame (true in the surface scenes, where
   the group sits at the world origin). worldToLocal inverts the globe's
   spin, tilt, orbit and the metre-to-scene scale, so the band math sees
   metres from the body centre exactly as the shell expects. */
var _globeDemV=new THREE.Vector3();
function updateGlobeDem(){
 var now=performance.now();
 if(now-globeDemLastFrame<300)return;
 globeDemLastFrame=now;
 for(var i=0;i<globeDemShells.length;i++){
  var s=globeDemShells[i];
  try{
   s.group.updateWorldMatrix(true,false);
   _globeDemV.copy(camera.position);
   s.group.worldToLocal(_globeDemV);
   s.shell.update({position:_globeDemV});
   globeDemDressShell(s);
  }catch(e){/* a shell that fails to update stays hidden; never break the frame */}
 }
}
/* Read-only probe handle for live verification (same pattern as
   UniverseLabelCull._tags/_cam): band/level/resident counts, true vs
   rendered height ranges, and a direct vertex-height sample off the live
   tile meshes. aim() parks the camera on the patch side at a chosen LOD
   distance so the relief can be photographed deterministically. */
function globeDemVertexProbe(s){
 var mn=Infinity,mx=-Infinity,n=0,vis=0;
 s.shell.parent.traverse(function(o){
  if(!o.isMesh||!o.visible)return;
  var p=o.geometry.attributes.position;
  for(var i=0;i<p.count;i++){
   var dx=p.getX(i),dy=p.getY(i)+s.radiusM,dz=p.getZ(i);
   var h=Math.sqrt(dx*dx+dy*dy+dz*dz)-s.radiusM;
   if(h<mn)mn=h;if(h>mx)mx=h;n++;
  }
  vis++;
 });
 if(!n)return {vertices:0,visibleMeshes:0};
 return {vertices:n,visibleMeshes:vis,minM:+mn.toFixed(1),maxM:+mx.toFixed(1),reliefM:+(mx-mn).toFixed(1)};
}
window.UniverseGlobeDem={
 version:1,
 shells:function(){
  return globeDemShells.map(function(s){
   return {id:s.id,site:s.site,spanM:s.spanM,exag:+s.adapted.exag.toFixed(2),
    trueMinM:s.adapted.trueMin,trueMaxM:s.adapted.trueMax,trueMeanM:+s.adapted.trueMean.toFixed(1),
    renderedMinM:+s.adapted.renderedMin.toFixed(1),renderedMaxM:+s.adapted.renderedMax.toFixed(1),
    band:s.shell.stats.band,level:s.shell.stats.level,resident:s.shell.stats.resident,visible:s.shell.stats.visible,
    vertexProbe:globeDemVertexProbe(s)};
  });
 },
 state:function(id){
  var out=this.shells();
  if(!id)return out;
  for(var i=0;i<out.length;i++)if(out[i].id===id)return out[i];
  return null;
 },
 /* Dress audit: do the tile meshes carry equirectangular UVs, and does
    their material share the globe mesh's live texture object? */
 dressCheck:function(id){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s)return null;
  var meshes=0,withUv=0,mapSet=false,mapIsGlobe=false;
  var globeMap=s.mesh.material?s.mesh.material.map:null;
  s.shell.parent.traverse(function(o){
   if(!o.isMesh)return;meshes++;
   if(o.geometry.attributes.uv)withUv++;
   if(o.material.map){mapSet=true;if(o.material.map===globeMap)mapIsGlobe=true;}
  });
  return {meshes:meshes,withUv:withUv,mapSet:mapSet,mapIsGlobeMap:mapIsGlobe};
 },
 /* Framing audit: is the orbital camera actually looking at this body?
    (lookAngleDeg is the angle between the camera forward and the
    direction to the body centre; targetDistR is the controls target's
    distance from the centre in body radii.) */
 camCheck:function(id){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s)return null;
  var centre=new THREE.Vector3(),toC=new THREE.Vector3(),fwd=new THREE.Vector3();
  s.mesh.getWorldPosition(centre);
  toC.copy(centre).sub(camera.position).normalize();
  camera.getWorldDirection(fwd);
  var tgt=controls.target.clone();
  var transit=false;try{transit=!!(window.UniverseTransit&&UniverseTransit.active&&UniverseTransit.active());}catch(e){}
  return {camDistR:+((camera.position.distanceTo(centre))/s.vrScene).toFixed(3),
   targetDistR:+((tgt.distanceTo(centre))/s.vrScene).toFixed(3),
   lookAngleDeg:+(Math.acos(Math.max(-1,Math.min(1,toC.dot(fwd))))*180/Math.PI).toFixed(2),
   surfaceActive:!!surfaceActive,transitActive:transit};
 },
 /* Diagnostic tint: paint every tile mesh of one shell a flat colour
    (map off) so its footprint can be seen at a glance, or restore the
    dressed globe texture (null). The per-update dress re-sync restores
    the globe map on its own when the map pointer changes. */
 tint:function(id,hex){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s)return false;
  var n=0;
  s.shell.parent.traverse(function(o){
   if(o.isMesh&&o.material){n++;
    if(hex===null){s.noDress=false;o.material.map=o.userData._globeMap||null;o.material.color.set(0xffffff);o.material.vertexColors=false;}
    else{s.noDress=true;o.userData._globeMap=o.material.map;o.material.map=null;o.material.color.set(hex);}
    o.material.needsUpdate=true;}
  });
  return {meshes:n};
 },
 /* Renderer draw counters (last completed frame): if toggling a shell
    changes calls/triangles, its meshes ARE being drawn, whatever the
    pixels say. */
 renderInfo:function(){
  var r=(typeof renderer!=='undefined'&&renderer&&renderer.info&&renderer.info.render)||null;
  return r?{calls:r.calls,triangles:r.triangles,geometries:r.geometries,textures:r.textures}:null;
 },
 /* Per-mesh world debug: where each tile mesh actually sits in the
    world, whether it projects inside the frame, and its live material
    state at probe time. */
 debug:function(id){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s)return null;
  var out={groupVisible:s.shell.parent.visible,noDress:!!s.noDress,groupPos:null,groupScale:null,meshPos:null,meshes:[]};
  var v=new THREE.Vector3();
  s.group.getWorldPosition(v);out.groupPos=[+v.x.toFixed(4),+v.y.toFixed(4),+v.z.toFixed(4)];
  out.groupScale=s.group.scale.x;
  s.mesh.getWorldPosition(v);out.meshPos=[+v.x.toFixed(4),+v.y.toFixed(4),+v.z.toFixed(4)];
  s.shell.parent.traverse(function(o){
   if(!o.isMesh)return;
   var wp=new THREE.Vector3();o.getWorldPosition(wp);
   var ndc=wp.clone().project(camera);
   var bs=o.geometry.boundingSphere;
   var bc=bs?bs.center.clone().applyMatrix4(o.matrixWorld):null;
   var bndc=bc?bc.clone().project(camera):null;
   out.meshes.push({name:o.name,visible:o.visible,
    mat:{map:!!o.material.map,color:'#'+o.material.color.getHexString(),vertexColors:o.material.vertexColors,transparent:o.material.transparent,opacity:o.material.opacity,side:o.material.side,depthWrite:o.material.depthWrite,depthTest:o.material.depthTest},
    worldPos:[+wp.x.toFixed(4),+wp.y.toFixed(4),+wp.z.toFixed(4)],
    ndc:[+ndc.x.toFixed(2),+ndc.y.toFixed(2),+ndc.z.toFixed(2)],
    boundCentre:bc?[+bc.x.toFixed(4),+bc.y.toFixed(4),+bc.z.toFixed(4)]:null,
    boundRadius:bs?+bs.radius.toFixed(4):null,
    boundNdc:bndc?[+bndc.x.toFixed(2),+bndc.y.toFixed(2),+bndc.z.toFixed(2)]:null,
    inScene:(function(){var p=o;while(p){if(p.isScene)return true;p=p.parent;}return false;})()});
  });
  return out;
 },
 /* Sun check: is this site sunlit IN THE SCENE right now? Returns the
    cosine of the Sun's elevation above the site's horizon (1 = Sun
    overhead, 0 = on the horizon, negative = night). The scene's
    Sun-Moon geometry does not track the real calendar phase, so this —
    not the date — decides whether a relief shot is lit. */
 sunCheck:function(id){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s||!window.UniverseLODSource)return null;
  var site=new THREE.Vector3(),centre=new THREE.Vector3();
  s.group.getWorldPosition(site);s.mesh.getWorldPosition(centre);
  var normal=site.clone().sub(centre).normalize();
  var sunPos=null,bs=window.UniverseLODSource.bodies();
  for(var i=0;i<bs.length;i++)if(bs[i].id==='sun')sunPos=bs[i].position();
  if(!sunPos)return null;
  var toSun=new THREE.Vector3(sunPos.x-site.x,sunPos.y-site.y,sunPos.z-site.z).normalize();
  return {sunCos:+normal.dot(toSun).toFixed(3)};
 },
 /* QA-only visibility toggle for before/after proof shots. */
 setVisible:function(id,on){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s)return false;s.shell.parent.visible=!!on;return true;
 },
 aim:function(id,distanceR,limbDeg){
  var s=null;
  for(var i=0;i<globeDemShells.length;i++)if(globeDemShells[i].id===id)s=globeDemShells[i];
  if(!s)return {ok:false,error:'no globe DEM shell for '+id};
  var centre=new THREE.Vector3(),site=new THREE.Vector3();
  s.mesh.getWorldPosition(centre);
  s.group.getWorldPosition(site);
  var dir=site.clone().sub(centre).normalize();
  var axis=new THREE.Vector3(0,1,0);
  if(Math.abs(dir.y)>0.9)axis.set(1,0,0);
  axis.crossVectors(dir,axis).normalize();
  var ang=(limbDeg==null?30:limbDeg)*Math.PI/180;
  var viewDir=dir.clone().applyAxisAngle(axis,ang);
  var dist=(distanceR||2.5)*s.vrScene;
  camAnim=null;
  following=s.mesh;
  lastFollowPos=null;
  controls.target.copy(centre);
  camera.position.copy(centre).addScaledVector(viewDir,dist);
  return {ok:true,id:id,distanceR:distanceR||2.5,limbDeg:limbDeg==null?30:limbDeg,distUnits:+dist.toFixed(3)};
 }
};
var flight={active:false,arrived:false,t:0,dur:30,targetKey:null,realSec:0,compressed:1,speedNote:''};
var shipA=new THREE.Vector3(), shipB=new THREE.Vector3(), shipC=new THREE.Vector3();
var C_KM_S=299792.458, LY_KM=9.4607e12;
// Physical coordinates are independent of the enlarged observatory drawing.
function bodyVelocityMps(id,ms){const a=physicalBody(id,ms+500),b=physicalBody(id,ms-500);return a&&b?a.map((v,i)=>v-b[i]):[0,0,0];}
var physicalBodyCache=(window.UniverseAnticipate&&UniverseAnticipate.createExactCache)?UniverseAnticipate.createExactCache({cap:1024}):null;
function physicalBody(id,ms){
 /* Exact ephemeris cache (deferred-crash item 1): repeated
  * position/velocity probes at the same epoch (guidance,
  * clearance, reference, target) return the identical vector
  * instead of re-propagating Kepler/Astronomy/SGP4. A copy is
  * returned so callers can never mutate the cached entry. */
 if(physicalBodyCache&&Number.isFinite(ms)){
  var cached=physicalBodyCache.get(id+'|'+ms,function(){return physicalBodyUncached(id,ms);});
  return cached?cached.slice():null;
 }
 return physicalBodyUncached(id,ms);
}
function physicalBodyUncached(id,ms){
 // One ephemeris position provider for both rendering and dynamics. SI
 // conversion takes place exactly once at the physics boundary.
 var canonicalKm=bodyPositionKm(id,ms);if(!canonicalKm)return null;
 if(!craftRecs[id])return canonicalKm.map(v=>v*1000);
 /* Spacecraft — the SAME calculated positions bodyPositionKm computes
    (SGP4 TLEs for ISS/Hubble, Keplerian/L2/cruise/escape reference data
    for the rest), km -> m. There is no 3D model any more, but the position
    data is kept for a future new 3D satellite. Rovers ride on Mars: return
    the surface point under the rover's rendered offset, not Mars' centre —
    a flight to a rover must stop at the surface, not inside the planet. */
 var cr=craftRecs[id]&&craftRecs[id].cr;
 if(cr){
  var km=canonicalKm;
  if(cr.kind==='mars'){
   var off=cr.off||[0.9,0.85,0.5],ol=Math.hypot(off[0],off[1],off[2])||1;
   var rr=UniversePhysics.bodies.mars[0]+2000;
   return [km[0]*1000+off[0]/ol*rr,km[1]*1000+off[1]/ol*rr,km[2]*1000+off[2]/ol*rr];
  }
  return [km[0]*1000,km[1]*1000,km[2]*1000];
 }
 /* Halley's Comet — same Keplerian position the scene flies, km -> m. */
 if(id==='halley'){var hv=bodyPositionKm('halley',ms);return hv?[hv[0]*1000,hv[1]*1000,hv[2]*1000]:null;}
 return null;
}
function flightTarget(id,ms){
 var P=UniversePhysics,p=physicalBody(id,ms);if(!p)return null;var vel=P.mul(P.sub(physicalBody(id,ms+500),physicalBody(id,ms-500)),1);
 var b=P.bodies[id],r=b?b[0]+(id==='earth'?400000:Math.max(100000,b[0]*.025)):0,earth=physicalBody('earth',ms),dir=P.unit(P.sub(earth,p));return {p:P.add(p,P.mul(dir,r)),v:vel};
}
function physicalStart(key){
 var P=UniversePhysics,earth=physicalBody('earth',simMs),dest=flightTarget(key,simMs);if(!dest)return false;
 var dir=P.unit(P.sub(dest.p,earth)),ep=P.add(earth,P.mul(dir,6771000)),earthV=P.sub(physicalBody('earth',simMs+500),physicalBody('earth',simMs-500));
 // Parking-orbit departure (ISS fix): the ship leaves a 400 km circular
 // orbit around Earth, moving with the target's orbital sense, instead
 // of starting at rest above the atmosphere. At rest the 1 g autopilot
 // spends its thrust chasing an orbiting target's 7.66 km/s while
 // gravity pulls it down uncancelled, so the flight fell into Earth
 // (~300 s) before reaching orbital speed. From the parking orbit the
 // same 1 g autopilot only closes the gap and matches velocities — a
 // real rendezvous under the sim's own dynamics. The same departure
 // serves the Moon (translunar injection from parking orbit) and the
 // planets. No teleport, no arrival shortcut: the arrival condition
 // in UniversePhysics.step is untouched.
 var ev=P.add(earthV,P.orbitVelocity(P.bodies.earth[1],P.sub(ep,earth),P.sub(dest.v,earthV)));
 flight.physical=P.start(ep,ev);flight.initialRange=P.norm(P.sub(dest.p,ep));flight.range=flight.initialRange;flight.epoch=simMs;flight.realSec=0;flight.speedNote=' · Newtonian thrust-limited autopilot';flight.arrived=false;flight.t=0;
 // Package 3: maneuver delta-v budget for the retarget planner
 // (universe-retarget.js). It covers the planner's burns only, not
 // the autopilot's cruise thrust — see that module's header.
 if(window.UniverseRetarget){flight.deltaV=window.UniverseRetarget.createShipBudget();}
 flight.retargetPlan=null; flight.retargetTarget=null;
 return true;
}
// Shared environmental forces for actual spacecraft and transfer observer.
function physicalGravityPoints(ms,eye){const P=UniversePhysics;return Object.keys(P.bodies).map(id=>{const p=physicalBody(id,ms),b=P.bodies[id],point={id,p,mu:b[1],radius:b[0]};if(p&&b[2]&&P.norm(P.sub(eye,p))<b[0]+Math.max(1200000,b[3]*25)){const before=physicalBody(id,ms-500),after=physicalBody(id,ms+500);if(before&&after)point.v=P.sub(after,before);const el=planetRecs[id]?.el,rotH=el?.rotH||(id==='titan'?382.68:id==='pluto'?153.2928:null);if(rotH)point.omega=canonicalBodyOmega(id,ms);const body=UniverseObserver.body(id),dir=new THREE.Vector3(...P.sub(eye,p)),orientation=canonicalBodyOrientation(id,ms);if(orientation)dir.applyQuaternion(orientation.invert());point.referenceRadius=UniverseObserver.radialRadius(id,dir.toArray())||body.meanRadiusM;}return point;}).filter(x=>x.p);}
function advancePhysical(dt){
 var P=UniversePhysics,s=flight.physical;if(!s||!flight.active||flight.arrived||paused)return;
 var limit=Number(document.getElementById('flightThrust')?.value||9.80665),cruise=Number(document.getElementById('flightCruise')?.value||30000);
 // Bound substep duration near objects; cap compute and report applied warp instead of silently teleporting.
 var budget=Math.min(Math.max(0,UniverseSpeed.simDt(dt)),3600),used=0,n=0;
 const slicer=window.UniverseAnticipate?(flight._guidanceSlicer||(flight._guidanceSlicer=UniverseAnticipate.createTimeSlicer({budgetMs:window.UniverseRuntime?.report?.().mobile?8:12,now:()=>performance.now()}))):null;
 if(slicer)slicer.begin();
 while(budget>1e-7&&n++<120){var date=flight.epoch+s.elapsed*1000,target=flightTarget(flight.targetKey,date);if(!target)break;
 var pts=physicalGravityPoints(date,s.p);
 var near=Math.min.apply(null,pts.map(function(b){return Math.max(0,P.norm(P.sub(b.p,s.p))-b.radius)}));
 var air=P.atmosphericFlow(s.p,s.v,pts),step=Math.min(budget,near<2e7?.5:near<1e9?5:60,air&&air.rho>1e-8?.05:Infinity,Math.max(.1,P.norm(P.sub(target.p,s.p))/Math.max(1000,P.norm(P.sub(s.v,target.v)))*.08));
 P.step(s,step,target,pts,limit,cruise);budget-=step;used+=step;
 if(slicer&&budget>1e-7&&slicer.shouldYield(n))break;
 const impact=pts.find(b=>P.norm(P.sub(s.p,b.p))<b.radius);if(impact){flight.collision=true;flight.stopReason=UniverseObserver.body(impact.id)?.solid?'Surface impact — flight terminated':'Reference pressure/stellar boundary — deeper flight model unavailable';break;}
 if(s.arrived){flight.arrived=true;break;}
 }
 simMs=flight.epoch+s.elapsed*1000;var t=flightTarget(flight.targetKey,simMs);flight.range=P.norm(P.sub(t.p,s.p));flight.t=flight.arrived?1:Math.min(.999,Math.max(0,1-flight.range/Math.max(1,flight.initialRange)));flight.realSec=s.elapsed;flight.appliedWarp=dt>0?used/dt:0;
 if(flight.collision){flight.active=false;document.getElementById('flHudTxt').textContent=flight.stopReason||'Collision — flight terminated';}
}
function displayPhysical(){
 var P=UniversePhysics,s=flight.physical;if(!s)return;var earth=physicalBody('earth',simMs),p=planetRecs.earth.tiltG.position,near=P.norm(P.sub(s.p,earth)),scale=20/P.AU;
 // Local orbital render scale is blended into heliocentric render scale; numbers remain SI.
 if(near<2e9){var blend=Math.max(0,Math.min(1,(near-5e8)/1.5e9)),k=(LOCAL_K/1000)*(1-blend)+scale*blend;shipGroup.position.copy(p).add(new THREE.Vector3(...P.mul(P.sub(s.p,earth),k)));}else shipGroup.position.set(...P.mul(s.p,scale));
 /* FIX3 item 15 — the old arrival snap parked the ship at the target mesh
    + (geometry radius + 3.4) scene units. In the sim the globes are true
    LOCAL_K size (Moon radius 0.052 units), so that snap put the ship
    ~4.25 units — ~140,000 km — from a body the physics says is 100 km
    away, and the approach view below could never show the body filling
    the screen. At arrival the ship now keeps the SI-blended position the
    branch above computed (the true ~100 km standoff) and faces the target.
    The oversized ship model overlapping the tiny true-scale globe is only
    visible in the chase view; the approach view hides the ship. Arrival
    state, the Land button and the transit are untouched. */
 if(flight.arrived){var T=FLIGHT_TARGETS[flight.targetKey];T.obj().getWorldPosition(shipB);shipGroup.lookAt(shipB);return;}
 var direction=new THREE.Vector3(...P.unit(s.v));shipGroup.lookAt(shipGroup.position.clone().add(direction));
}
function startFlight(key){
 var T=FLIGHT_TARGETS[key]; if(!T)return;
 abortVoyage();
 flight.active=true; flight.arrived=false; flight.t=0; flight.targetKey=key;flight.physical=null;flight.collision=false;
 var sel=document.getElementById('flSpeed'); flight.dur=sel?parseFloat(sel.value):30;
 flight.realSec=0; flight.compressed=1; flight.speedNote='';
 var vs=document.getElementById('cSpeed');
 var spd=vs?vs.value:'cinematic';
 if(spd&&spd!=='cinematic'){
  var frac=parseFloat(spd), km=T.km();
  flight.realSec=km/(frac*C_KM_S);
  flight.dur=Math.max(4,Math.min(75,flight.realSec));
  flight.compressed=flight.realSec/flight.dur;
  flight.speedNote=' at '+(frac>=1?'light speed':frac+' c')+' · honest time '+fmtDur(flight.realSec)+(flight.compressed>1.05?' · shown ×'+Math.round(flight.compressed)+' compressed':' · shown in real time');
 }
 if(document.getElementById('flightMode')?.value!=='cinematic'&&window.UniversePhysics){
  physicalStart(key); /* rate comes from the one shared clock, set via the 🎛️ bubble */
 }
 shipGroup.visible=true; followDist=6.5; flyToObject(shipGroup,6.5,true); syncFollowHud(); updateFlightUI();
}
function fmtDur(s){if(s<90)return s.toFixed(s<10?1:0)+' s'; if(s<5400)return Math.round(s/60)+' min'; if(s<129600)return (s/3600).toFixed(1)+' h'; if(s<31557600)return Math.round(s/86400)+' days'; return (s/31557600).toFixed(1)+' years'}
function abortFlight(){
 flight.active=false; flight.arrived=false; flight.retargetPlan=null; flight.retargetTarget=null;
 if(following===shipGroup)following=null;
 syncFollowHud(); updateFlightUI();
}
function updateShip(){
 if(!shipGroup)return;
 shipGroup.visible=flight.active;
 if(!shipGroup.visible)return;
 if(flight.active&&flight.physical){displayPhysical();return;}
 var ep=planetRecs.earth.tiltG.position, eR=planetRecs.earth.el.vr;
 var eng=shipGroup.userData.engine;
 if(flight.active&&!flight.arrived){
  if(frameDt>0)flight.t=Math.min(1,flight.t+frameDt/flight.dur);
  var T=FLIGHT_TARGETS[flight.targetKey]; if(!T){flight.active=false; return}
  shipA.copy(ep).add(new THREE.Vector3(eR+1.6,1.3,0));                                 // departure point, parked off Earth
  T.obj().getWorldPosition(shipB);
  var target=shipB.clone().add(shipB.clone().normalize().multiplyScalar(visRadius(T.obj())+3.4));   // standoff point, outside the target
  var mid=shipA.clone().lerp(target,0.5); mid.y+=shipA.distanceTo(target)*0.16+2;
  var s=flight.t*flight.t*(3-2*flight.t), u=1-s;
  shipGroup.position.copy(shipA.clone().multiplyScalar(u*u).add(mid.clone().multiplyScalar(2*u*s)).add(target.clone().multiplyScalar(s*s)));
  var s2=Math.min(1,s+0.02), u2=1-s2;
  var nxt=shipA.clone().multiplyScalar(u2*u2).add(mid.clone().multiplyScalar(2*u2*s2)).add(target.clone().multiplyScalar(s2*s2));
  shipGroup.lookAt(nxt);
  if(eng)eng.material.opacity=0.55+0.25*Math.sin(performance.now()*0.02);
  if(flight.t>=1){flight.arrived=true; updateFlightUI()}
 } else if(flight.active&&flight.arrived){
  var T2=FLIGHT_TARGETS[flight.targetKey]; if(!T2){flight.active=false; return}
  T2.obj().getWorldPosition(shipB);
  shipC.copy(shipB).normalize().multiplyScalar(visRadius(T2.obj())+3.4);
  shipGroup.position.copy(shipB).add(shipC); shipGroup.position.y+=0.8;
  shipGroup.lookAt(shipB);
  if(eng)eng.material.opacity=0.12;
 } else {
  var ang=visT*0.25;
  shipGroup.position.copy(ep).add(shipA.set(Math.cos(ang)*(eR+2.6),1.1,Math.sin(ang)*(eR+2.6)));
  shipGroup.lookAt(ep);
  if(eng)eng.material.opacity=0.1;
 }
}
function updateFlightUI(){
 var hud=document.getElementById('flightHud'); if(!hud)return;
 syncFollowHud();   // keep the follow HUD and the flight HUD mutually exclusive as flight state changes
 if(typeof voyage!=='undefined'&&voyage.active){voyageHud(); return}
 hud.classList.toggle('show',flight.active);
 if(flight.active){var T=FLIGHT_TARGETS[flight.targetKey];
  if(T){var s=flight.t*flight.t*(3-2*flight.t), range=flight.physical?flight.range/1000:Math.max(0,T.km()*(1-s));
   document.getElementById('flHudTxt').textContent=flight.arrived?('Arrived at '+T.label+' — you made it'):('Flying to '+T.label+' · range '+fmtKm(range)+' · '+Math.round(flight.t*100)+'%'+(flight.speedNote||''));
   if(flight.physical){var ps=flight.physical;document.getElementById('flHudTxt').textContent=(flight.arrived?'Arrived at '+T.label:'Flying to '+T.label+' · '+fmtKm(range))+' · '+(UniversePhysics.norm(ps.v)/1000).toFixed(2)+' km/s · '+ps.load.toFixed(2)+' g felt · time ×'+Math.round(flight.appliedWarp||0)+' · '+fmtDur(ps.elapsed)+(flight.deltaV?(' · maneuver Δv '+(flight.deltaV.remainingMps/1000).toFixed(1)+' / '+(flight.deltaV.totalDeltaVMps/1000).toFixed(1)+' km/s'+(flight.deltaV.overdrawnMps>0?' · ⚠ overdrawn '+(flight.deltaV.overdrawnMps/1000).toFixed(1)+' km/s':'')):'');}
    document.getElementById('flHudBar').style.transform='scaleX('+flight.t+')';
   var lb=document.getElementById('flHudLand'), cfg=T.land?SURF[T.land.toLowerCase()]:null;
   /* FIX3 item 16 — the flight HUD offers Land only for bodies with a real ground DEM. Gas giants (deck configs, no DEM) are orbit-only: the old 'Descend into Jupiter' button opened the orbit picker anyway, so it is gone rather than offered. */
   var canLand=flight.arrived&&T.land&&canLandOn(T.land.toLowerCase()); lb.style.display=canLand?'':'none';
   if(canLand)lb.textContent='🌍 Land on '+T.land;
  }}
 var pl=document.getElementById('flPanelLive');
 if(pl&&flight.physical&&flight.active){pl.textContent='Newtonian flight · elapsed '+fmtDur(flight.physical.elapsed)+' · modeled thrust load '+flight.physical.load.toFixed(2)+' g · range '+fmtKm(flight.range/1000);return;}
 if(pl){if(flight.active&&FLIGHT_TARGETS[flight.targetKey]){var T3=FLIGHT_TARGETS[flight.targetKey], s3=flight.t*flight.t*(3-2*flight.t), r3=Math.max(0,T3.km()*(1-s3));
   pl.innerHTML=flight.arrived?('✅ <b>Arrived at '+T3.label+'.</b> Your ship is holding station next to it. Land from the flight bar, tap the destination to explore it, or launch somewhere new below.'):('🚀 <b>En route to '+T3.label+'</b> — range '+fmtKm(r3)+' · '+Math.round(flight.t*100)+'% flown · ETA ~'+Math.max(0,Math.ceil(flight.dur*(1-flight.t)))+' s'+(flight.speedNote||'')+'. The destination keeps moving on its real orbit; your ship is intercepting it.')}
  else pl.textContent='No flight in progress. Pick a destination below and launch — your ship leaves Earth orbit and intercepts the target at its calculated position.'}
}
/* ================= INTERSTELLAR VOYAGES — no teleporting =================
   A voyage is an animated crossing: the range in light-years counts down at
   the chosen warp speed for the whole trip, with elapsed ship-time shown.
   If the honest duration at that speed exceeds ~75 s, the crossing is
    and the HUD says by how much — the distance is never
   silently shrunk. Arrival hands you to the real object in the one scene. */
var VOYAGES={
 proxima:{label:'Proxima Centauri',ly:4.24,arrive:function(){setMode('stars');focusByName('Proxima Centauri')}},
 trappist:{label:'TRAPPIST-1',ly:39.5,arrive:function(){setMode('exo');showExoSystem('trappist',true)}},
 galcentre:{label:'the Galactic Centre',ly:26000,arrive:function(){setMode('milkyway');focusByName('Sagittarius A*')}},
 andromeda:{label:'the Andromeda Galaxy',ly:2537000,arrive:function(){setMode('deep');focusByName('Andromeda Galaxy (M31)')}},
 edge:{label:'the edge of the observable universe',ly:46500000000,arrive:function(){setMode('cosmic');focusByName('Edge of the observable universe')}}
};
var voyage={active:false,t:0,dur:30,key:null,realSec:0,compressed:1,speed:1};
function startVoyage(key){
 var V=VOYAGES[key]; if(!V)return;
 abortFlight();
 var sel=document.getElementById('voySpeed'); voyage.speed=Math.max(.000000001,Number(document.getElementById('voySpeedCustom')?.value)||(sel?parseFloat(sel.value):1));
 voyage.realSec=V.ly/voyage.speed;
 voyage.dur=Math.max(.001,voyage.realSec);
 voyage.compressed=voyage.realSec/voyage.dur;
 voyage.active=true; voyage.t=0; voyage.key=key;
 updateFlightUI();
}
function abortVoyage(){if(voyage.active){voyage.active=false; updateFlightUI()}}
function updateVoyage(dt){
 if(!voyage.active)return;
 voyage.t=Math.min(1,voyage.t+dt/voyage.dur);
 if(voyage.t>=1){var V=VOYAGES[voyage.key]; voyage.active=false; updateFlightUI(); if(V)V.arrive()}
}
function voyageHud(){
 var hud=document.getElementById('flightHud'); if(!hud)return;
 hud.classList.add('show');
 var V=VOYAGES[voyage.key]; if(!V)return;
 var eased=voyage.t, left=V.ly*(1-eased), elapsed=V.ly*eased/voyage.speed;
 document.getElementById('flHudTxt').textContent='Voyage to '+V.label+' · '+left.toLocaleString('en-US',{maximumSignificantDigits:4})+' ly to go · '+Math.round(voyage.t*100)+'% · at '+compactNum(voyage.speed)+' ly/s'+(voyage.compressed>1.05?' · time ×'+compactNum(Math.round(voyage.compressed))+' compressed':' · real time')+' · ship time '+fmtDur(elapsed);
 document.getElementById('flHudBar').style.transform='scaleX('+voyage.t+')';
 document.getElementById('flHudLand').style.display='none';
 var pl=document.getElementById('flPanelLive');
 if(pl){var _ph='✦ <b>Interstellar voyage to '+V.label+'</b> — '+compactNum(V.ly)+' ly at '+voyage.speed.toLocaleString('en-US')+' ly/s. Honest duration: '+fmtDur(voyage.realSec)+(voyage.compressed>1.05?' — compressed ×'+compactNum(Math.round(voyage.compressed))+' so you do not wait it out.':'.')+' No teleporting: watch the range count down in the flight bar.';if(pl._html!==_ph){pl._html=_ph;pl.innerHTML=_ph}}
}
document.getElementById('flHudAbort').onclick=function(){abortFlight();abortVoyage()};
document.getElementById('flHudLand').onclick=function(){var T=FLIGHT_TARGETS[flight.targetKey]; if(!flight.arrived||!T?.land||!canLandOn(T.land.toLowerCase()))return;simLocationId=T.land.toLowerCase();abortFlight();enterAtmosphere(T.land)};
sidePanel.addEventListener('change',function(e){if(e.target.id==='flSpeed'&&flight.active)flight.dur=parseFloat(e.target.value)});

/* ================= FALCON 9 LAUNCH — FROM EARTH LAND =================
   The launch happens where launches happen: on the ground, inside the
   atmosphere. The Falcon stands at full human scale on its pad in the
   WALKABLE Earth surface scene (see the Earth block of buildSurfaceGroup)
   — the same land you stroll in the Surface section, blue sky overhead,
   trees around the pad. You stand on that ground and watch:
   walk right up to the rocket before ignition, scroll or pinch to zoom in
   close, and during the flight the view tracks the vehicle (toggle
   Booster / Stage 2 + Dragon after separation) unless you drag to look
   somewhere else. The booster arcs back and lands on the landing zone on
   the same ground; Stage 2 + Dragon climb away into the blue until they
   are out of sight — orbit is not something you can see from the ground,
   and the scene does not pretend otherwise.
   THE SKIN IS REAL PHOTOGRAPHY, not flat colour: the booster/interstage
   and the plain side of Stage 2 are built from a US Space Force photo of
   the SAOCOM 1B Falcon 9 on SLC-40; the NASA worm + meatball side of
   Stage 2 and the Dragon capsule come from NASA's Crew-3 photos at
   LC-39A; the trunk's solar cells from the Crew-3 sunrise shot. Photo
   strips were wrapped front/back (mirrored) to skin the cylinders.
   Sound is synthesised live with WebAudio — no audio files. */
var launchActive=false, launchState=null, lcAudio=null, lcSoundOn=true;
/* Reserve explicitness is per-setup, never forever (owner retest
 * 2026-12-15T19:50Z crashed again): a reserve touched in an
 * earlier flight must not silently authorise the next one. */
var lcReserveExplicit=false,lcReserveExplicitAt=0,lcLastIgnitionAt=0;
function lcReserveExplicitCurrent(){
 var st=launchState;
 if(st&&!st.done&&st.reserveExplicitThisSetup!==undefined)return !!st.reserveExplicitThisSetup;
 return window.UniverseHeavy?UniverseHeavy.reserveExplicitCurrent(lcReserveExplicitAt,lcLastIgnitionAt):(lcReserveExplicit&&lcReserveExplicitAt>lcLastIgnitionAt);
}
var lcPending=false, lcAutoLaunch=false, lcUserLookT=0, lcTrackS2=false,launchDirectEntry=false;
var launchGateStart=0,launchGateTimer=null,launchGateData=null;
function launchDuration(seconds){if(!Number.isFinite(seconds))return '—';seconds=Math.max(0,Math.ceil(seconds));return seconds>=60?Math.floor(seconds/60)+'m '+String(seconds%60).padStart(2,'0')+'s':seconds+'s';}
function paintLaunchProgress(){
 const el=document.getElementById('launchAssetGate');if(!el)return;
 const p=launchGateData||{},get=id=>document.getElementById(id),bar=get('launchProgressBar'),valid=Number.isFinite(p.total)&&p.total>0&&Number.isFinite(p.done),pct=valid?Math.min(100,Math.floor(p.done/p.total*100)):null;
 get('launchProgressPhase').textContent=p.label||'Checking launch requirements';
 get('launchProgressCount').textContent=valid?pct+'%':p.completed!==undefined?p.completed+' / '+p.steps+' assemblies':'In progress';
 if(valid){bar.max=p.total;bar.value=Math.max(0,Math.min(p.done,p.total));}else if(p.steps&&p.completed!==undefined){bar.max=p.steps;bar.value=p.completed;}else bar.removeAttribute('value');
 const mib=n=>(n/1048576).toFixed(1)+' MiB';
 get('launchProgressBytes').textContent=valid?mib(p.done)+' / '+mib(p.total)+' verified':p.detail||'Waiting for measured progress';
 get('launchProgressCache').textContent=valid?mib(p.cachedBytes||0)+' local cache · '+mib(p.networkBytes||0)+' fetched':'';
 const rate=p.networkBytes>0&&p.elapsedMs>0?p.networkBytes/(p.elapsedMs/1000):0;
 get('launchProgressETA').textContent=valid&&p.done<p.total&&rate>0?'Transfer estimate: '+launchDuration((p.total-p.done)/rate)+' if remaining bytes need fetching · '+(rate/1048576).toFixed(1)+' MiB/s':valid&&pct===100?'Transfer complete — preparing model next':valid?'Transfer estimate: measuring or reading cache':'Time remaining: not yet measurable';
 get('launchProgressElapsed').textContent='Elapsed '+launchDuration((performance.now()-launchGateStart)/1000);
 paintGateRing(p,valid,pct);
}
/* Cinematic gate (owner 2026-12-14): orbit ring around the real Earth map
   plus named stages. The ring shows ONLY measured progress — verified
   bytes (done/total) or completed assemblies; with neither known it is an
   indeterminate arc, never a fake percentage. Stages map from the actual
   gate label the loader reports. */
var GATE_STAGE_RULES=[[/terrain/i,1],[/launchpad/i,2],[/tower/i,3],[/first stage/i,4],[/upper stage|dragon/i,5],[/assembling|flight systems|final readiness|preparing/i,6],[/first frame/i,7]];
function gateStageIndex(label){var t=String(label||'');for(var i=0;i<GATE_STAGE_RULES.length;i++)if(GATE_STAGE_RULES[i][0].test(t))return GATE_STAGE_RULES[i][1];return 0;}
var _gateStagePainted=-1,_gateRingPainted='';
function paintGateRing(p,valid,pct){
 const wrap=document.getElementById('launchRingWrap'),arc=document.getElementById('launchRingArc'),pctEl=document.getElementById('launchRingPct');
 if(!wrap||!arc)return;
 const C=339.292; /* 2*pi*54 */
 let frac=null;
 if(valid)frac=Math.max(0,Math.min(1,p.done/p.total));
 else if(p.steps&&p.completed!==undefined)frac=Math.max(0,Math.min(1,p.completed/p.steps));
 const key=frac===null?'ind':frac.toFixed(3);
 if(key!==_gateRingPainted){_gateRingPainted=key;
  /* Ring energy follows MEASURED progress only (owner 2026-12-14):
     --gate-frac is the same verified fraction as the arc (0.25 gentle
     idle when unknown, never a fake %); CSS transitions interpolate
     halo opacity/blur/scale smoothly between real updates and settle
     at frac=1 as stages complete. */
  wrap.style.setProperty('--gate-frac',String(frac===null?0.25:frac));
  if(frac===null){wrap.classList.add('indeterminate');arc.style.strokeDasharray='70 '+(C-70);arc.style.strokeDashoffset='0';if(pctEl)pctEl.textContent='';}
  else{wrap.classList.remove('indeterminate');arc.style.strokeDasharray=String(C);arc.style.strokeDashoffset=String(C*(1-frac));if(pctEl)pctEl.textContent=Math.floor(frac*100)+'%';}
 }
 const stage=gateStageIndex(p.label);
 if(stage!==_gateStagePainted){_gateStagePainted=stage;
  document.querySelectorAll('#launchStages li').forEach(function(li,i){li.classList.toggle('done',i<stage);li.classList.toggle('active',i===stage);});
 }
}
var _frGateLabel='';
window.UniverseLaunchProgress=function(data){launchGateData=data;paintLaunchProgress();
 try{var lbl=(data&&data.label)||'';if(lbl&&lbl!==_frGateLabel){_frGateLabel=lbl;window.UniverseFlightRecorder?.event('gate',{label:lbl,detail:data.detail||null,done:data.done??null,total:data.total??null},true);}}catch(e){}};
function setLaunchAssetGate(state,message){
 var el=document.getElementById('launchAssetGate');
 if(!el){
  el=document.createElement('section');el.id='launchAssetGate';el.setAttribute('role','status');
  el.innerHTML='<div class="gate-shell"><div class="gate-kicker">UNIVERSE · FLIGHT SYSTEM</div><h2>Preparing for launch</h2><p id="launchAssetGateText"></p><div class="gate-ringwrap indeterminate" id="launchRingWrap" aria-hidden="true"><div class="gate-halo"></div><div class="gate-earth"></div><svg viewBox="0 0 120 120"><defs><linearGradient id="gateGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#22d3ee"/><stop offset="0.45" stop-color="#6366f1"/><stop offset="0.75" stop-color="#a855f7"/><stop offset="1" stop-color="#ff5a3c"/></linearGradient></defs><circle class="gate-ring-track" cx="60" cy="60" r="54"></circle><circle id="launchRingArc" cx="60" cy="60" r="54"></circle></svg><div class="gate-ring-pct" id="launchRingPct"></div></div><div id="launchProgressPanel"><div class="gate-phase-row"><span id="launchProgressPhase"></span><strong id="launchProgressCount"></strong></div><progress id="launchProgressBar" aria-label="Verified asset preparation progress"></progress><div id="launchProgressBytes"></div><div id="launchProgressCache"></div><ol id="launchStages" aria-label="Preparation stages"><li>Device &amp; saved assets</li><li>Measured terrain</li><li>Launchpad</li><li>Tower &amp; launch complex</li><li>First stage</li><li>Upper stage &amp; Crew Dragon</li><li>Flight systems</li><li>First frame</li></ol><div id="launchProgressETA"></div><div id="launchProgressElapsed"></div></div><p class="gate-note">Original Falcon and tower. No substitute models.</p><div class="gate-actions"><button id="launchAssetRetry" type="button" hidden>Retry</button><button id="launchAssetBack" type="button" hidden>Return to observatory</button></div><div id="launchStreamActions" class="gate-actions"><button id="launchAssetReturnFlight" type="button">Return to flight</button><button id="launchAssetRestoreRetry" type="button">Retry restore</button></div></div>';
  document.body.appendChild(el);
  document.getElementById('launchAssetRetry').onclick=function(){/* A failed dynamic import is cached in the page module map (iPhone fault 2026-12-13): in-page retry can never heal it, so Retry performs the fresh reload that bypasses module map + HTTP cache. */if(window.LunxAssets?.moduleImportFailed?.()){setLaunchAssetGate('loading','Reloading fresh to clear the failed launch module…');window.LunxAssets.freshReloadForModule();return;}launchGateStart=0;launchGateData=null;if(launchActive){setLaunchAssetGate('loading','Retrying original assets.');beginLaunchAtPad();}else{launchDirectEntry=true;enterLaunchPad();}};
  document.getElementById('launchAssetBack').onclick=function(){setLaunchAssetGate('ready');lcPending=false;launchDirectEntry=false;if(launchActive)exitLaunch();if(surfaceActive)exitSurface();if(isSimulationEntry()){if(mode==='launch')enterLaunchPad();else setMode('launch');}else setMode('solar');};
 }
 if(state==='loading'&&!launchGateStart){launchGateStart=performance.now();launchGateData=null;}
 el.style.display=state==='ready'?'none':'flex';el.dataset.state=state;
 document.getElementById('launchAssetGateText').textContent=message||'';
 document.getElementById('launchProgressPanel').hidden=state==='error';
 for(const id of ['launchAssetRetry','launchAssetBack'])document.getElementById(id).hidden=state!=='error';
 var streamActions=document.getElementById('launchStreamActions');if(streamActions)streamActions.style.display=state==='streaming'?'flex':'none';
 try{window.UniverseFlightRecorder?.event('gate',{state:state,message:message||null,elapsedMs:launchGateStart?Math.round(performance.now()-launchGateStart):null},true);}catch(e){}
 if(state==='ready'||state==='error'){if(launchGateTimer)clearInterval(launchGateTimer);launchGateTimer=null;if(state==='ready'){launchGateStart=0;launchGateData=null;}}
 else{paintLaunchProgress();if(!launchGateTimer)launchGateTimer=setInterval(paintLaunchProgress,1000);}
}
window.UniverseLaunchGate=setLaunchAssetGate;

var LC_M_PER_KM=6;   // surface-scene metres per profile kilometre: MECO at 65 km is ~390 m overhead — high in the sky, still in sight
function buildFalcon(){
 // Invisible physics transform hierarchy, not a substitute Falcon mesh.
 var g=new THREE.Group(),s1=new THREE.Group(),s2=new THREE.Group();
 g.name='V60 flight transform anchors';s1.name='Booster transform';s2.name='Upper stack transform';s2.position.y=44.5;
 s1.userData.legs=[];g.add(s1,s2);g.userData.s1=s1;g.userData.s2=s2;
 /* Falcon Heavy side-core anchors: centre-to-centre spacing 4.27 m
  * (12.2 m across the three 3.66 m cores). Empty transforms on
  * Falcon 9 — the side visuals attach only when Heavy is selected. */
 var spacing=window.UniverseHeavy?UniverseHeavy.DIMS.coreSpacingM:4.27;
 var s1Left=new THREE.Group(),s1Right=new THREE.Group();
 s1Left.name='Left booster transform';s1Right.name='Right booster transform';
 s1Left.position.x=-spacing;s1Right.position.x=spacing;
 s1Left.userData.legs=[];s1Right.userData.legs=[];
 g.add(s1Left,s1Right);g.userData.s1Left=s1Left;g.userData.s1Right=s1Right;
 return g;
}
/* the launch complex lives in the cached Earth surface group */
function lcSurf(){var g=surfCache.earth; return (g&&g.userData.launch)?g.userData.launch:null}
/* Falcon Heavy vehicle selection. Default Falcon 9; switchable on
 * the pad (and during the terminal count, via the physics
 * command({vehicle}) pre-launch path), locked with a warning in
 * flight. Visuals: shared V60 side-core clones (lunx-model.js),
 * nose cones, struts, LZ-1/LZ-2 pads and the droneship deck. */
function lcVehicle(){var v=lcVal('lcVehicle');return v==='falcon-heavy'?'falcon-heavy':'falcon9'}
function lcIsHeavy(){var st=launchState;return (st&&st.vehicle?st.vehicle:lcVehicle())==='falcon-heavy'}
function lcHeavySync(L){
 if(!L)return;
 var heavy=lcIsHeavy();
 L.heavyVehicle=heavy?'falcon-heavy':'falcon9';
 var attached=!(launchState&&launchState.sideSep);
 for(var id of ['side-left','side-right']){
  if(L.heavyCones&&L.heavyCones[id])L.heavyCones[id].visible=heavy;
  if(!heavy&&L.heavyFlames&&L.heavyFlames[id])L.heavyFlames[id].visible=false;
 }
 if(L.heavyStruts)L.heavyStruts.visible=heavy&&attached;
 for(var name of ['LZ-1','LZ-2'])if(L.heavyPads&&L.heavyPads[name])L.heavyPads[name].visible=heavy;
 if(L.heavyDroneship)L.heavyDroneship.visible=heavy;
 if(L.model&&L.model.heavy)L.model.heavy.setVehicle(L.heavyVehicle);
 if(heavy)lcDroneshipStation(L,launchState&&launchState.snap);
}
/* Station the droneship at the centre core's modelled landing
 * site. Before centre separation the physics has not predicted the
 * touchdown point yet, so the ship waits at a nominal 600 km
 * downrange station and moves to the exact modelled site at
 * separation (a small move in the compressed scene; far away and
 * unnoticeable in the continuous scene). Returns the deck-top
 * scene position, or null when unavailable. */
function lcDroneshipStation(L,snap){
 var ship=L&&L.heavyDroneship;if(!ship)return null;
 var centre=snap&&Array.isArray(snap.cores)?snap.cores.find(function(c){return c.id==='centre'}):null;
 var down=centre&&centre.landingSite&&Number.isFinite(centre.landingSite.downrangeM)?centre.landingSite.downrangeM:600000;
 var pos=lcScenePos(L,0,down,new THREE.Vector3());
 ship.position.copy(pos);ship.position.y-=2.4;
 var yaw=Math.atan2(-L.dirH.z,L.dirH.x);
 ship.quaternion.setFromAxisAngle(YAXIS,yaw);
 if(L.continuous&&L.continuous.ready&&window.UniverseContinuousEarth){
  var tilt=new THREE.Quaternion().setFromAxisAngle(L.axis,down/UniverseContinuousEarth.R);
  ship.quaternion.premultiply(tilt);
 }
 ship.userData.stationDownrangeM=down;
 return pos;
}
/* a fresh Falcon on the pad: stages re-stacked, legs folded, flames cold */
function resetSurfaceFalcon(){
 launchState?.mission?.dispose?.();launchState?.returnMission?.dispose?.();lcDisposeWaterSurface(launchState);
 var L=lcSurf(); if(!L)return;
 /* Return to pad: pad-only/site programs released at
  * separation/handoff recompile staged, one per warmup pump
  * at pad idle — never in the first return frame. */
 if(L.effectWarmup&&L.effectWarmupObjects&&window.__padProgramsReleased){window.__padProgramsReleased=false;L.effectWarmup.enqueue(L.effectWarmupObjects,{force:true});}
 L.continuous?.localWeatherClouds?.hide();
 if(L.s1.parent!==L.falcon)L.falcon.add(L.s1);
 if(L.s2.parent!==L.falcon)L.falcon.add(L.s2);
 L.s1.position.set(0,0,0); L.s1.quaternion.identity();
 L.s2.position.set(0,44.5,0); L.s2.quaternion.identity(); L.s2.visible=true;
 /* Falcon Heavy side anchors re-stack beside the centre core. */
 var _spacing=window.UniverseHeavy?UniverseHeavy.DIMS.coreSpacingM:4.27;
 for(var _hid of ['side-left','side-right']){
  var _anchor=L.heavyAnchors&&L.heavyAnchors[_hid];if(!_anchor)continue;
  if(_anchor.parent!==L.falcon)L.falcon.add(_anchor);
  _anchor.position.set(_hid==='side-left'?-_spacing:_spacing,0,0);
  _anchor.quaternion.identity();_anchor.visible=true;
 }
 L.falcon.position.copy(L.padPos); L.falcon.quaternion.setFromAxisAngle(YAXIS,L.faceYaw);
 L.s1.userData.legs.forEach(function(lg){lg.visible=false});
 if(window.UniverseFlame){UniverseFlame.plumeCold(L.flame,9);UniverseFlame.plumeCold(L.flame2,1);for(var _fid of ['side-left','side-right'])if(L.heavyFlames&&L.heavyFlames[_fid])UniverseFlame.plumeCold(L.heavyFlames[_fid],9);}else{if(L.flame)L.flame.visible=false;if(L.flame2)L.flame2.visible=false;}
 lcHeavySync(L);
 if(window.UniverseSmokeWater){UniverseSmokeWater.smokeCold(L.smokeCloud);UniverseSmokeWater.smokeCold(L.smokeCloudLZ);UniverseSmokeWater.delugeCold(L.deluge);}
 L.smoke.forEach(function(s){s.visible=false;s.material.opacity=0; s.userData.r=4});
 if(window.Lunx)Lunx.reset(L);
 lcReturnControlsReset();
}
function lcReturnControlsReset(){const burn=document.getElementById('lcReturnBurn');if(burn)burn.checked=true;for(const id of ['lcEntryProfile','lcEntryDensity','lcEntryCondition']){const e=document.getElementById(id);if(e)e.disabled=false;}const status=document.getElementById('lcReturnStatus');if(status)status.textContent='Plan a return after orbital insertion.';const b=document.getElementById('lcChuteRequest');if(b)b.disabled=true;}
/* Batch 7 (plan 3.9): cache the launch HUD elements the frame loop
   reads/writes every frame instead of getElementById per lookup.
   IDs are static in index.html; a cached node that has left the
   document is re-resolved, so behaviour is unchanged. */
var lcElCache={};
function lcEl(id){var cache=lcElCache||(lcElCache={}),e=cache[id];if(e&&e.isConnected)return e;e=document.getElementById(id);if(e)cache[id]=e;return e;}
function lcSetMsg(t){var e=lcEl('launchMsg'); if(e)e.textContent=t}
/* Flight HUD action popup: every action shows exactly once, for 2 s,
   then disappears — like the brief cue prompts. There is no title
   mirroring the phase (that duplicated the action and carried the
   vehicle name), and no stage name anywhere in the flight HUD.
   The most recent action is kept on launchTelemetry.lastAction (with
   its wall-clock time) so a live drive can still identify it after
   the popup has cleared. */
var lcPhaseTimer=null;
function lcSetPhase(t){var e=document.getElementById('lcPhase'); if(!e)return; if(lcPhaseTimer){clearTimeout(lcPhaseTimer);lcPhaseTimer=null;} try{launchTelemetry.lastAction=t;launchTelemetry.lastActionAt=Date.now();}catch(err){} e.hidden=false; e.textContent=t; lcPhaseTimer=setTimeout(function(){e.textContent=''; e.hidden=true; lcPhaseTimer=null;},2000);}
function lcVal(id){var e=lcEl(id);return e?e.value:null}
function lcNumInput(id,fb){var v=parseFloat(lcVal(id));return isFinite(v)?v:fb}
function lcBind(id,evt,fn){var e=document.getElementById(id);if(e)e[evt]=fn;return e}
/* Live flight command: forwards to the Falcon mission's command API.
 * No-ops before ignition (pre-launch values are read at mission
 * creation instead). Commands never refuse — the mission clamps,
 * warns, and lets the physics decide. */
function lcFlightCmd(cmd){var st=launchState;if(st&&st.mission&&typeof st.mission.command==='function'){try{st.mission.command(cmd)}catch(err){lcSetMsg('Command not applied: '+err.message)}}}
function lcMissionsEngine(){return (window.UniversePhase3&&window.UniversePhase3.missions)||null;}
/* Package 2, item 7 — per physics step: feed the live snapshot to the
 * consequence engine. Events are queued on launchState and surfaced
 * once per frame by lcMissionsSurface. The return state is mapped onto
 * the engine's inputs (altitude, speed, vr, q, g) but carries no
 * avionics thermal block, so a nominal entry never invents an
 * overheating failure from the surface-temperature proxy. */
function lcMissionsStep(falconSnap,returnSnap){
 var eng=lcMissionsEngine(),st=launchState;if(!eng||!st)return;
 var state=falconSnap||null;
 if(!state&&returnSnap){var rs=returnSnap;
  state={t:rs.t,phase:'return-'+rs.phase,altitude:rs.altitude,speed:rs.speedRel,vr:rs.radialSpeed,dynamicPressure:rs.q,gForce:rs.g,events:rs.events,throttle:0};}
 if(!state)return;
 var res=eng.update(state);st.missionsResult=res;
 if(res.events&&res.events.length){(st.missionsEventQueue=st.missionsEventQueue||[]).push.apply(st.missionsEventQueue,res.events);}
}
/* Package 2, item 7 — once per frame: surface queued engine events as
 * warnings (never blocks), step the abort sequence with the live
 * capsule context, and update the warning line in the Flight Lab. */
function lcMissionsSurface(falconSnap,returnSnap){
 var eng=lcMissionsEngine(),st=launchState;if(!eng||!st)return;
 var queue=st.missionsEventQueue||[];st.missionsEventQueue=[];
 queue.forEach(function(ev){
  if(ev.type==='failure-active')lcSetMsg('⚠ Failure active: '+ev.failureId+' — physics continues; abort is your call.');
  else if(ev.type==='abort-recommended')lcSetMsg('⚠ ABORT RECOMMENDED — '+ev.failureIds.join(', ')+'. The Abort button is armed; nothing is blocked.');
  else if(ev.type==='objective-complete')lcSetMsg('Objective complete: '+ev.objectiveId+'.');
  else if(ev.type==='objective-failed')lcSetMsg('Objective failed: '+ev.objectiveId+'.');
 });
 var ab=eng.abortState,ctx=null,nowT=null;
 if(falconSnap){ctx={altitude:falconSnap.altitude,verticalSpeedMps:falconSnap.vr,speed:falconSnap.speedRel,dynamicPressure:falconSnap.q};nowT=falconSnap.t;}
 else if(returnSnap){ctx={altitude:returnSnap.altitude,verticalSpeedMps:returnSnap.radialSpeed,speed:returnSnap.speedRel,dynamicPressure:returnSnap.q};nowT=returnSnap.t;}
 if(ctx&&ab&&ab.phase!=='none'&&ab.phase!=='recovery'&&ab.phase!=='failed'){
  var dtS=st.missionsLastT!=null&&nowT!=null?Math.max(0,nowT-st.missionsLastT):0;
  var stepped=eng.stepAbort(dtS,ctx);
  stepped.events.forEach(function(ev){
   if(ev.type==='splashdown'){
    lcSetMsg('Abort splashdown — '+((ab.splashdown&&ab.splashdown.verdict)||'unknown')+' ('+((ab.splashdown&&ab.splashdown.touchdownSpeedMps)||'?')+' m/s).');
    /* Package 4 — the abort splashdown gets the same water marker
       as a Dragon splashdown, at the vehicle's live position. */
    var L2=lcSurf();
    if(L2&&L2.model&&typeof L2.model.splashAt==='function'&&st&&st.trackPos)
     L2.model.splashAt(st.trackPos.x,st.trackPos.y,st.trackPos.z,(ab.splashdown&&ab.splashdown.touchdownSpeedMps)||0);
   }
   else if(ev.type==='abort-failed')lcSetMsg('Abort failed — '+(ab.splashdown?ab.splashdown.verdict:'no splashdown')+'. The consequence is recorded, not hidden.');
  });
 }
 if(nowT!=null)st.missionsLastT=nowT;
 var warnEl=document.getElementById('lcMissionWarn');
 if(warnEl&&st.missionsResult){
  var parts=[];
  st.missionsResult.failures.forEach(function(f){if(f.active)parts.push(f.label+' ('+f.severity+')');});
  if(st.missionsResult.abortRecommended)parts.push('⚠ ABORT RECOMMENDED');
  if(ab&&ab.phase!=='none')parts.push('Abort: '+ab.phase+(ab.splashdown?' — '+ab.splashdown.verdict:''));
  warnEl.textContent=parts.join(' · ');
 }
}
/* Package 2, item 3 — drive the cue engine and render the banner. The
 * engine is DOM-free; this is the only place prompts become visible. */
function lcCueTick(falconSnap,returnSnap){
 var st=launchState;if(!st||!st.cues)return;
 var res=st.cues.update(falconSnap||null,returnSnap||null);
 res.events.forEach(function(ev){
  if(ev.type==='cue-missed')lcSetMsg('Cue missed — '+ev.label+'. The physics decides the outcome.');
 });
 var banner=document.getElementById('lcCueBanner');if(!banner)return;
 var cue=res.active[0]||null;
 if(!cue){banner.hidden=true;return;}
 banner.hidden=false;
 var txt=document.getElementById('lcCueText');
 if(txt){var full=cue.label+(cue.secondsToWindow!=null?' — '+cue.secondsToWindow.toFixed(1)+' s':'')+(cue.detail?' · '+cue.detail:'');var _ct=cue.label+(cue.secondsToWindow!=null?' — '+cue.secondsToWindow.toFixed(1)+' s':'');if(txt._txt!==_ct){txt._txt=_ct;txt.textContent=_ct}if(txt.title!==full)txt.title=full;}
 /* Fix3 — the cue detail is visible text now, not tooltip-only: on a
    phone there is no hover, so the detail (the actionable part of the
    cue) was unreachable. It wraps in full in #lcCueDetail; empty when
    a cue carries no detail, and the CSS hides the empty block. */
 var det=document.getElementById('lcCueDetail');
 if(det&&det._txt!==(cue.detail||'')){det._txt=cue.detail||'';det.textContent=det._txt}
 var btn=document.getElementById('lcCueAction');
 if(btn){var _bt=cue.actionLabel+(cue.windowOpen?'':' (not yet)');if(btn._txt!==_bt){btn._txt=_bt;btn.textContent=_bt}if(btn.disabled===!!cue.actionEnabled)btn.disabled=!cue.actionEnabled;
  if(btn._cueId!==cue.id){btn._cueId=cue.id;btn.onclick=function(){var r=st.cues.act(cue.id);if(!r.ok)lcSetMsg('Cue action not ready: '+r.reason);else banner.hidden=true;};}}
 var dis=document.getElementById('lcCueDismiss');
 if(dis&&dis._cueId!==cue.id){dis._cueId=cue.id;dis.onclick=function(){st.cues.dismiss(cue.id);banner.hidden=true;};}
}
/* Package 2, item 9 — pre-flight outcome preview: a fast headless run
 * of the same return solver, from the live orbit when there is one,
 * else a 200 km circular reference orbit. Shown in the Return Lab as
 * a warning when the predicted outcome is a failure. */
function lcReturnPreview(){
 var el=document.getElementById('lcReturnPreview');if(!el)return;
 if(!window.UniverseDragonReturn||!window.UniverseReturnPreview){el.textContent='';return;}
 var st=launchState,initial=null,source='';
 if(st&&st.snap&&Array.isArray(st.snap.position)&&Array.isArray(st.snap.velocity)){
  initial={position:st.snap.position.slice(),velocity:st.snap.velocity.slice()};source='from current orbit';
 }else{
  var r=UniverseDragonReturn.R+200000;
  initial={position:[r,0,0],velocity:[0,Math.sqrt(UniverseDragonReturn.MU/r),0]};source='200 km circular reference orbit';
 }
 var opts={profile:document.getElementById('lcEntryProfile').value,densityScale:Number(document.getElementById('lcEntryDensity').value),condition:document.getElementById('lcEntryCondition').value};
 try{
  var pred=UniverseReturnPreview.predictReturn(UniverseDragonReturn,initial,opts);
  el.textContent=UniverseReturnPreview.formatPreview(pred,source);
  el.style.color=pred.failure?'#fca5a5':'';
 }catch(e){el.textContent='Preview unavailable: '+e.message;}
}
function lcAudioStart(){
 if(!lcSoundOn)return;
 try{
  if(!lcAudio){var AC=window.AudioContext||window.webkitAudioContext; if(!AC)return;
   var ctx=new AC(), len=2*ctx.sampleRate, buf=ctx.createBuffer(1,len,ctx.sampleRate), d=buf.getChannelData(0), last=0;
   for(var i=0;i<len;i++){var w=Math.random()*2-1; last=(last+0.03*w)/1.03; d[i]=last*3.2}   // brown-ish rumble
   var src=ctx.createBufferSource(); src.buffer=buf; src.loop=true;
   var flt=ctx.createBiquadFilter(); flt.type='lowpass'; flt.frequency.value=420;
   var gn=ctx.createGain(); gn.gain.value=0;
   src.connect(flt); flt.connect(gn); gn.connect(ctx.destination); src.start();
   lcAudio={ctx:ctx,gain:gn,filter:flt}}
  if(lcAudio.ctx.state==='suspended')lcAudio.ctx.resume();
 }catch(e){lcAudio=null}
}
function lcAudioSet(level,freq){if(lcAudio&&lcSoundOn){var t=lcAudio.ctx.currentTime; lcAudio.gain.gain.setTargetAtTime(level,t,0.12); lcAudio.filter.frequency.setTargetAtTime(freq||420,t,0.2)}}
function lcAudioStop(){if(lcAudio){var t=lcAudio.ctx.currentTime; lcAudio.gain.gain.setTargetAtTime(0,t,0.15)}}
function lcThump(){if(!lcAudio||!lcSoundOn)return; var ctx=lcAudio.ctx,o=ctx.createOscillator(),gn=ctx.createGain(); o.type='sine'; o.frequency.setValueAtTime(90,ctx.currentTime); o.frequency.exponentialRampToValueAtTime(34,ctx.currentTime+0.35); gn.gain.setValueAtTime(0.5,ctx.currentTime); gn.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.4); o.connect(gn); gn.connect(ctx.destination); o.start(); o.stop(ctx.currentTime+0.45)}
// Map the launch solver's ECI coordinates (Z = north polar axis,
// X = LC-39A meridian at ignition, Y = east of it) into the
// canonical world basis at ignition: X = cos(lat)*up -
// sin(lat)*north, Y = east, Z = sin(lat)*up + cos(lat)*north.
// Orthonormal, so norms, energy and inclination are preserved.
function lcMinimumDepartureDv(p,v,target,epoch){
 if(target==='earth'||target==='manual')return 0;
 const P=UniversePhysics,center=physicalBody('earth',epoch),bodyV=P.sub(physicalBody('earth',epoch+500),physicalBody('earth',epoch-500)),r=P.norm(P.sub(p,center)),speed=P.norm(P.sub(v,bodyV)),mu=P.bodies.earth[1];
 if(!(r>0))return Infinity;
 // Optimistic energy-only estimate for a departure burn at the current
 // radius; does not include steering losses, plane change or capture.
 const destination=target==='moon'?physicalBody('moon',epoch):null,apo=destination?P.norm(P.sub(destination,center)):Infinity;
 if(r>=apo||r>1e9)return 0;
 const required=Math.sqrt(Math.max(0,2*mu*(1/r-1/apo)));
 return Math.max(0,required-speed);
}
/* Declared maneuver-fuel plan. The declaration is honoured exactly:
 * it is never silently capped by capsule mass (the old cap
 * min(declared, capsuleMass-dryMass) zeroed a 10,000 kg declaration
 * whenever capsule mass was set below the 9,500 kg dry mass, and made
 * Mars departure mathematically impossible at any setting). Fuel
 * beyond nominal capsule capacity is declared propulsion-kit mass:
 * the flown capsule mass grows to dry+fuel and the Falcon must lift
 * it — physics decides whether orbit is reached. Required Δv uses
 * the same optimistic energy estimate as lcMinimumDepartureDv from a
 * 200 km parking orbit, for the panel warning only. */
function lcFuelPlan(declaredFuelKg,capsuleMassKg,destination,shieldId){
 /* Heat-shield variant mass is dry mass, accounted honestly:
  * the lunar-return shield carries 850 kg ablative vs the LEO
  * shield's 320 kg (+530 kg dry floor). Default LEO, lighter. */
 const shield=(window.UniversePhysics?.heatShield?UniversePhysics.heatShield(shieldId):null)||{id:'leo',ablativeKg:320,extraDryKg:0};
 const dryFloor=9500+shield.extraDryKg,ispS=300,g0=9.80665;
 const fuelKg=Math.max(0,Number.isFinite(declaredFuelKg)?declaredFuelKg:0);
 const capsuleKg=Number.isFinite(capsuleMassKg)&&capsuleMassKg>0?capsuleMassKg:12519;
 const flownMassKg=Math.max(capsuleKg,dryFloor+fuelKg);
 const dryKg=Math.max(dryFloor,flownMassKg-fuelKg);
 const dvMps=ispS*g0*Math.log((dryKg+fuelKg)/dryKg);
 let requiredDvMps=0;
 if(destination&&destination!=='earth'&&destination!=='manual'){
  const mu=3.986004418e14,r=6571000,vc=Math.sqrt(mu/r);
  requiredDvMps=destination==='moon'?Math.sqrt(Math.max(0,2*mu*(1/r-1/384400000)))-vc:(Math.sqrt(2)-1)*vc;
 }
 /* True minimum declaration for the required dv under the flown/dry
  * rules above. Dry mass is capsuleKg-fuelKg only while declared fuel
  * stays under capsuleKg-dryFloor; beyond that dry mass sits at the
  * floor, so solving against the CURRENT dryKg overstates the
  * requirement (Moon at capsule 12,519, 0 declared: 23,776 kg claimed
  * vs 18,042 kg truly sufficient). Solve each regime; round up to a
  * whole kg so declaring the displayed number is sufficient. */
 let requiredFuelKg=0;
 if(requiredDvMps>0){
  const ratio=Math.exp(requiredDvMps/(ispS*g0));
  requiredFuelKg=Math.ceil(ratio<=capsuleKg/dryFloor?capsuleKg*(1-1/ratio):dryFloor*(ratio-1));
 }
 return{fuelKg,dryKg,dryFloorKg:dryFloor,shield:shield.id,shieldAblativeKg:shield.ablativeKg,shieldExtraDryKg:shield.extraDryKg,flownMassKg,kitKg:Math.max(0,flownMassKg-capsuleKg),dvMps,requiredDvMps,requiredFuelKg,sufficient:dvMps>=requiredDvMps};
}
/* In-orbit declaration: add declared kit fuel to a live propulsion
 * state. Mass is added honestly; burn physics thereafter is exact.
 * Never refuses a finite non-negative declaration. */
function lcDeclareTopUp(propulsion,kg){
 if(!propulsion)return 0;
 const add=Math.max(0,Number.isFinite(kg)?kg:0);
 propulsion.fuelKg=Math.max(0,propulsion.fuelKg||0)+add;
 if(propulsion.massKg!=null)propulsion.massKg=propulsion.dryKg+propulsion.fuelKg;
 return add;
}
function lcContinueDragon(st){
 const snap=st?.snap,P=window.UniversePhysics;
 if(!st?.done||snap?.phase!=='dragon-coast'||snap.aborted||!(snap.orbit?.periapsisAltitude>140000)||!P){lcSetMsg('A successful Dragon separation in a stable orbit is required.');return false;}
 const epoch=simMs,ignition=Number.isFinite(st.launchEpoch)?st.launchEpoch:epoch-snap.t*1000;
 const q=canonicalBodyOrientation('earth',ignition);
 if(!q)return false;
 const lat=28.6084*D2R,lon=-80.6043*D2R;
 const up=new THREE.Vector3(Math.cos(lat)*Math.cos(lon),Math.sin(lat),-Math.cos(lat)*Math.sin(lon)).applyQuaternion(q);
 const east=new THREE.Vector3(-Math.sin(lon),0,-Math.cos(lon)).applyQuaternion(q);
 const north=up.clone().cross(east).normalize();
 const map=v=>up.clone().multiplyScalar(Math.cos(lat)*v[0]+Math.sin(lat)*v[2]).addScaledVector(east,v[1]).addScaledVector(north,-Math.sin(lat)*v[0]+Math.cos(lat)*v[2]).toArray();
 const center=physicalBody('earth',epoch),vel=P.sub(physicalBody('earth',epoch+500),physicalBody('earth',epoch-500));
 const plan=lcFuelPlan(st.declaredDragonFuel||0,snap.dragonMassKg||12519,st.missionDestination||'earth',st.heatShield||'leo');
 const fuel=plan.fuelKg;
 const handoff={p:P.add(center,map(snap.position)),v:P.add(vel,map(snap.velocity)),missionElapsedOffset:snap.t,propulsion:{dryKg:plan.dryKg,fuelKg:fuel,ispS:300,thrustN:1600,thrusterCount:4,thrustPerThrusterN:400,usedDeltaVMps:0,heatShield:plan.shield,lunarOrbitAltKm:st.lunarOrbitAltKm||undefined}};
 const requested=st.missionDestination||'earth';
 // Warn-and-allow (owner bug 2026-12-14): insufficient declared fuel
 // used to silently retarget Earth and park forever in an
 // Observation-looking orbit view — the ship "never went anywhere".
 // Now any declared fuel attempts the requested departure and physics
 // decides; only a literally empty declaration parks, and it says so
 // loudly with the requested destination retained so declaring fuel
 // arms departure immediately. No Falcon fuel is inherited.
 const availableDv=handoff.propulsion.ispS*P.G0*Math.log((handoff.propulsion.dryKg+fuel)/handoff.propulsion.dryKg);
 const minimumDv=lcMinimumDepartureDv(handoff.p,handoff.v,requested,epoch);
 const target=requested==='manual'||fuel<=0?'earth':requested;
 if(st.handoffStaging)return true; /* anticipate-3: staged handoff already running, never stack a second */
 st.handoffStaging=true;
 /* anticipate-3 (owner log 04:21Z): shed worked, capsule ready,
  * SECO reached, tab died in the orbitHandoff instant — release,
  * transfer activation, chase engage and UI all stacked in one
  * frame on 458 MiB / 162 programs. Stage them one per frame on
  * mobile with a watchdog sample between; launch residency is
  * released BEFORE the destination activates. */
 const _stage=(typeof anticipateStageHandoff==='function')?anticipateStageHandoff:(steps=>{for(const stp of steps)if(stp.run()===false)break;});
 _stage([
  {name:'release-launch-residency',run(){if(typeof anticipatePreflight==='function')anticipatePreflight('handoff');}},
  {name:'activate-transfer',run(){
   if(!startPhysicalTransfer(target,{launchHandoff:handoff,fromLaunch:true,requestedDestination:requested,parking:target==='earth',orbitKm:target==='earth'?UniverseRealism.BODIES.earth.radiusKm+snap.altitude/1000:undefined})){st.handoffStaging=false;lcSetMsg('Orbital navigation handoff unavailable; launch state retained.');return false;}
   /* SECO continuity: capsule separation is NOT an exit —
      launchActive/body.launching stay, transfer owns the view. */
   st.handedOff=true;st.orbitTarget=target;
   skyReturnAll();surfaceActive=false;currentSurf=null;exitingSurface=false;document.body.classList.remove('surfacing','surf-open');document.body.classList.add?.('mission-orbit');simLocationId='earth';
   if(typeof lcAudioStop==='function')lcAudioStop();
   if(typeof lcSetPhase==='function')lcSetPhase(target==='earth'?'Earth parking orbit':'Departure — '+target);
   try{window.UniverseFlightRecorder?.event('mode',{orbitHandoff:true,target:target,requestedDestination:requested,parking:target==='earth',launchActive:true},true);}catch(e){}
  }},
  {name:'engage-chase',run(){
   const chase=document.getElementById('physicalChase');if(physicalTransfer&&!physicalTransfer.chase){if(typeof ensureCapsuleChase==='function')ensureCapsuleChase(physicalTransfer,chase);else if(chase)chase.click();}
  }},
  /* Departure UI split across frames (anticipate-6: died after
   * engage-chase, before the single departure-ui step; HUD +
   * panel + controls + clock sync stacked in that frame).
   * Each sub-step is its own rendered frame with a watchdog
   * sample between (anticipateStageHandoff), so the gap from
   * engage-chase is bounded and the recorder names the exact
   * sub-step reached. */
  {name:'departure-ui-hud',run(){
   document.getElementById('travelOv').hidden=false;
  }},
  {name:'departure-ui-panel',run(){
   document.getElementById('physicalViewCtl').hidden=true;
   if(!physicalTransfer)return;
   if(target!==requested&&requested!=='manual')physicalTransfer.departureWarning='Requested '+requested+'; no declared maneuver fuel — Earth parking orbit retained. Declare maneuver fuel to depart.';
   else if(target===requested&&requested!=='earth'&&availableDv<minimumDv)physicalTransfer.departureWarning='Requested '+requested+'; available Δv '+Math.round(availableDv)+' m/s is below the ideal departure lower bound '+Math.round(minimumDv)+' m/s — departure attempted with declared fuel; physics decides.';
  }},
  {name:'departure-ui-controls',run(){
   st.handoffStaging=false;
   if(typeof syncClockProfile==='function')syncClockProfile();
  }}
 ]);
 return true;
}
// Date-specific same-origin data packs, optional and bounded. Browser
// HTTP caching handles reuse; missing packs retain labeled synthetic weather.
async function lcLoadWeatherPack(ms){
 if(!Number.isFinite(ms))return null;
 const day=new Date(ms).toISOString().slice(0,10),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),1800);
 try{
  const r=await fetch('assets/data/weather/'+day+'.json',{signal:controller.signal});if(!r.ok)return null;
  if(Number(r.headers.get('content-length'))>131072)return null;
  const reader=r.body?.getReader();if(!reader)return null;
  let size=0,parts=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>131072){await reader.cancel();return null;}parts.push(value);}
  const bytes=new Uint8Array(size);let off=0;for(const a of parts){bytes.set(a,off);off+=a.byteLength;}
  const p=JSON.parse(new TextDecoder().decode(bytes));return p?.version===1&&Array.isArray(p.profiles)&&p.profiles.length<=32?p:null;
 }catch{return null;}finally{clearTimeout(timer);}
}
function startLaunch(){
 var assetL=lcSurf();if(assetL&&assetL.assetLoading){lcAutoLaunch=true;return;}
 if(!launchActive){enterLaunchPad(); if(!launchActive){lcAutoLaunch=true; return}}
 assetL=lcSurf();if(assetL&&assetL.assetLoading){lcAutoLaunch=true;return;}
 if(!assetL?.model||!assetL?.importedPad||assetL.assetError){lcSetMsg('Ignition blocked: original Falcon V60 and launchpad are required.');return;}
 if(new URLSearchParams(location.search).get('realearth')==='1'&&!assetL?.continuous?.ready){lcSetMsg('Global Earth terrain still initializing; ignition is held.');return;}
 resetSurfaceFalcon();                    // a fresh rocket on the pad for every flight
 lcAudioStart();
 /* Capture whether Reserve was truly chosen during THIS setup
  * (after the previous ignition), then start a fresh explicit
  * window: last flight's touch does not authorise this one. */
 var _reserveExplicitThisSetup=window.UniverseHeavy?UniverseHeavy.reserveExplicitCurrent(lcReserveExplicitAt,lcLastIgnitionAt):(lcReserveExplicit&&lcReserveExplicitAt>lcLastIgnitionAt);
 lcLastIgnitionAt=Date.now();
 launchState={t:-10,evIdx:0,done:false,sep:false,sepPitch:0,sepAltKm:0,sepDown:0,sepH:1,sepS1:new THREE.Vector3(),sepS2:new THREE.Vector3(),trackPos:new THREE.Vector3(),s2dir:new THREE.Vector3(0,1,0),s2pitch:0,s2speed:0,reserveExplicitThisSetup:_reserveExplicitThisSetup};
 /* Package 2, item 3 — a fresh cue engine per flight. The "do it"
    inputs call the real commands; nothing here renders prompts. */
 const preparingLaunch=launchState;preparingLaunch.surfacePreparing=true;preparingLaunch.weatherEpochMs=simMs;
 Promise.all([loadGlobalDem('earth'),qaMode?Promise.resolve(null):lcLoadWeatherPack(simMs)]).then(([d,weatherPack])=>{preparingLaunch.weatherPack=weatherPack;return d;}).then(d=>{preparingLaunch.returnSurface={frame:{latitudeDeg:28.6084,longitudeDeg:-80.6043},dem:d?{width:d.width,height:d.height,heights:d.heights,source:d.source,spacingDegrees:d.spacingDegrees,missingPolarCoverageBeyondDegrees:d.missingPolarCoverageBeyondDegrees}:null};}).finally(()=>{preparingLaunch.surfacePreparing=false;});
 launchState.missionDestination=lcVal('lcMissionDestination')||'earth';
 if(typeof anticipatePreflight==='function')anticipatePreflight('ignition');
 if(typeof preloadCapsuleVisual==='function')preloadCapsuleVisual('ignition');
 launchState.vehicle=lcVehicle();launchState.sideSep=false;
 launchState.followCore=lcVal('lcFollowCore')||'centre';
 lcTrackS2=launchState.followCore==='dragon';
 lcEnsureFollowCamera(launchState,false);
 lcHeavySync(assetL);
 launchState.declaredDragonFuel=Math.max(0,lcNumInput('lcDragonFuel',0));
 launchState.heatShield=lcVal('lcHeatShield')||'leo';
 launchState.lunarOrbitAltKm=parseFloat(lcVal('lcLunarOrbit'))||0;
 launchState.launchEpoch=null;
 launchState.cues=window.UniverseCues?UniverseCues.createCueEngine({
  stage:function(){lcFlightCmd({stage:true});lcSetMsg(launchState&&launchState.vehicle==='falcon-heavy'&&!launchState.sideSep?'Manual staging commanded — side boosters separate now.':'Manual staging commanded — MECO now.');},
  watchBooster:function(){lcTrackS2=false;if(window.UniverseLaunchCam)window.UniverseLaunchCam.set('chase');},
  /* Package 4, item D — booster-attitude cue: re-engage the
     autopilot (the proven controller). In the tested roll/yaw/pitch
     miscommands that recovers the booster; missing the cue ends in
     a tumble or a crash. The panel select is synced so it shows
     what the vehicle is actually doing. */
  recover:function(){lcFlightCmd({guidance:'autopilot'});var g=document.getElementById('lcGuidance');if(g)g.value='autopilot';lcSetMsg('Autopilot re-engaged — recovering; physics decides.');},
  deploy:function(){var st=launchState;if(st&&st.returnMission)st.returnMission.controls({deploy:true});}
 }):null;
 lcSetPhase('T−10 s — terminal count'); lcSetMsg('Terminal count started. Sound on for the full effect.');
}
/* Going to the launch means going to the land: descend to the walkable
   Earth surface, where the Falcon already stands on its pad. */
function enterLaunchPad(){
 if(launchActive)return;
 if(typeof abortFlight==='function')abortFlight();
 if(typeof abortVoyage==='function')abortVoyage();
 following=null; syncFollowHud(); camAnim=null;
 if(launchDirectEntry){launchDirectEntry=false;lcPending=true;const cfg=SURF.earth;setLaunchAssetGate('loading','Loading measured terrain for the launch site.');UniverseTerrain.load('earth').then(d=>{if(!d)throw Error('Measured Earth terrain unavailable');lastSurfKey='earth';surfReturnMode='solar';activateSurface(cfg);}).catch(e=>{lcPending=false;setLaunchAssetGate('error',e.message);});return;}
 if(surfaceActive&&currentSurf&&currentSurf.id==='earth'){if(surfCache.earth?.userData.demApplied)beginLaunchAtPad();else lcPending=true;return}
 if(surfaceActive){lcPending=true;enterAtmosphere('Earth');return}
 lcPending=true; enterAtmosphere('Earth');
}
function finishLaunchFirstFrame(L){
 if(!L?.firstFramePending||L.firstFrameCompleting)return;
 L.firstFrameCompleting=true;
 Promise.resolve().then(async()=>{
  if(renderer.isWebGPURenderer&&renderer.backend?.device?.queue)await renderer.backend.device.queue.onSubmittedWorkDone();
  else if(renderer.getContext?.()?.isContextLost?.())throw Error('Graphics context lost while preparing the first frame');
  if(!launchActive||lcSurf()!==L)return;
  L.firstFramePending=false;window.LunxAssets?.finishStartup?.();setLaunchAssetGate('ready');
  /* Gate->pad separation (deferred-crash item 15): capsule
   * preload, shader warmup creation and destination prebuild
   * used to stack in this one microtask after first frame.
   * Each now runs in its own staged frame. */
  /* Order matters (owner log 05:57Z): warmup must EXIST before
   * capsule preload decision reads it, destination precompile
   * starts in pad calm, capsule preload last and gated on
   * calm/watch + queue idle + warmup complete. */
  anticipateStaged('gate-to-pad',[
   {name:'effect-warmup',run(){createEffectWarmup(L);}},
   {name:'destination-prebuild',run(){if(typeof prebuildDestinationAtPadIdle==='function')prebuildDestinationAtPadIdle();}},
   {name:'capsule-preload',run(){
     if(typeof preloadCapsuleVisual==='function')preloadCapsuleVisual('pad-ready');
   }}
  ],function(){return launchActive&&lcSurf()===L;});
  return;
 }).catch(e=>{L.firstFramePending=false;setLaunchAssetGate('error',e.message||'First frame failed');}).finally(()=>L.firstFrameCompleting=false);
}
function createEffectWarmup(L){
  // Compile ignition-only materials while the pad is idle. Keep the
  // original material/geometry and actual scene lighting, never a fake scene.
  if(!L.effectWarmup&&window.UniverseRuntime?.createShaderWarmup){
   const effects=[];
   /* Needed-only for the chosen vehicle: Heavy side flames
    * compile only when Heavy is selected (switching to Heavy
    * on the pad enqueues them then, see lcVehicle onchange). */
   const heavyChosen=(typeof lcVehicle==='function'&&lcVehicle()==='falcon-heavy');
   for(const root of [L.flame,L.flame2,L.smokeCloud,L.smokeCloudLZ,L.deluge,...(L.smoke||[]),...(heavyChosen?Object.values(L.heavyFlames||{}):[]),L.fxPadMesh,L.fxLandMesh])root?.traverse(o=>{if((o.isMesh||o.isPoints||o.isSprite)&&o.material&&o.geometry)effects.push(o);});
   /* Separation-variant precompile (warp log 2026-12-15 09:10Z:
      capsule separation + orbitHandoff reached, context lost at
      centre separation, programs 209->304): legs/fins/interstage/
      MVac/trunk materials first render at separation and compile
      in a burst on top of peak residency. Queue them into the same
      idle warmup (program-key deduped, one per pump) so separation
      reuses compiled programs. Warmup may continue into early
      ascent (t<90) — spread one-per-pump beats a separation burst. */
   L.lunxRoot?.traverse(o=>{if(o.isMesh&&o.material&&/leg|fin|interstage|mvac|vacuum|nozzle|trunk|parachute|drogue|grid/i.test(o.name||''))effects.push(o);});
   effects.sort((a,b)=>Number(/exhaust gas|nozzle flame/.test(b.name))-Number(/exhaust gas|nozzle flame/.test(a.name)));
   L.effectWarmupObjects=effects;
   L.effectWarmup=UniverseRuntime.createShaderWarmup(renderer,surfScene,surfCamera,effects,()=>launchActive&&lcSurf()===L&&(!launchState||launchState.t<90||performance.now()<(window.__contextRestoreUntil||0))&&!document.hidden&&!deviceBenchmark);
  }
}
function beginLaunchAtPad(){
 var L=lcSurf(); if(!L)return;
 const destinationSelect=document.getElementById('lcMissionDestination');
 if(destinationSelect&&window.UniverseRealism){for(const [id,body] of Object.entries(UniverseRealism.BODIES)){if(!body.muKm3S2||!bodyPositionKm(id)||destinationSelect.querySelector('option[value="'+id+'"]'))continue;const option=document.createElement('option');option.value=id;option.textContent=body.name+' orbit';destinationSelect.append(option);}}
 lastSurfKey='earth';
 window.UniverseTextureHold=true;window.UniverseLaunchHold=true;evictObservatoryBaseTextures();
 launchActive=true; document.body.classList.add('launching'); /* One-space: entering Simulation already starts with the HUD collapsed (syncClockProfile on the context change); if the user opened the bubble while the pad was loading, beginning at the pad must not slam it shut. */ lcHudBubbleSync(); controls.enabled=false;
 if(window.UniverseLaunchCam)window.UniverseLaunchCam.attach(renderer.domElement);
 if(!qaMode)applySettings();
 if(!qaMode&&!L.model)setLaunchAssetGate('loading','Checking saved launch assets.');
 if(!window.LunxAssets){setLaunchAssetGate('error','Original V60 asset loader unavailable.');return;}
 if(window.LunxAssets)LunxAssets.auto(THREE,L,surfCache.earth,function(){if(launchActive&&!qaMode){L.firstFramePending=true;setLaunchAssetGate('loading','Preparing the first live simulator frame.');window.UniverseLaunchProgress({label:'First frame',detail:'Uploading original visible geometry and materials to the renderer.'});}if(launchActive&&!qaMode)window.UniverseCinematic?.live(THREE,renderer,surfScene,surfCache.earth,L).catch(e=>console.warn('Live site lighting',e.message));if(launchActive&&lcAutoLaunch){lcAutoLaunch=false;startLaunch();}});
 if(!qaMode&&L.assetsAttempted&&!L.assetLoading)window.UniverseCinematic?.live(THREE,renderer,surfScene,surfCache.earth,L).catch(e=>console.warn('Live site lighting',e.message));
 if(surfScene.fog)surfScene.fog.far=6000;          // a clear launch day: the rocket stays in sight high into the blue
 resetSurfaceFalcon();
 /* stand on the land with the pad in view — unless you are already near
    it, in which case you watch from exactly where you stand */
 var dx=surfPos.x-L.padPos.x, dz=surfPos.z-L.padPos.z;
 if(Math.sqrt(dx*dx+dz*dz)>90){
  var vx=L.padPos.x-0.42*55, vz=L.padPos.z+0.91*55;
  surfPos.set(vx,0,vz);
 }
 surfYawT=Math.atan2(-(L.padPos.x-surfPos.x),-(L.padPos.z-surfPos.z)); surfPitchT=0.14;
 lcUserLookT=0;
 if(!launchState&&L.model)lcSetMsg('Standing fuelled on the pad — on Earth land, under the blue sky, inside the atmosphere. Drag to look around, scroll or pinch to zoom in close. Hit IGNITION when ready.');
 if(lcAutoLaunch&&!L.assetLoading){lcAutoLaunch=false; startLaunch()}
}
function exitLaunch(){
 try{anticipateTransition('exit-launch');}catch(e){}
 try{window.UniverseFlightRecorder?.event('mode',{exitLaunch:true},true);}catch(e){}
 /* Explicit user exit after an orbit handoff also ends the physical
    transfer, so no parking/departure step keeps running over the pad. */
 if(document.body.classList.contains('mission-orbit')){document.body.classList.remove('mission-orbit');physicalTransfer=null;if(typeof clearTravelStep==='function')clearTravelStep();const _ov=document.getElementById('travelOv');if(_ov)_ov.hidden=true;const _pv=document.getElementById('physicalViewCtl');if(_pv)_pv.hidden=true;}
 /* Never leave a mid-flight restore overlay over the observatory. */
 if(document.getElementById('launchAssetGate')?.dataset.state==='streaming')setLaunchAssetGate('ready');
 lcAutoLaunch=false;lcSurf()?.vehicleLOD?.dispose();if(lcSurf()){lcSurf().vehicleLOD=null;lcSurf().vehicleLODFailed=false;}{const _L=lcSurf();if(_L){for(const _b of new Set([...Object.values(_L.vehicleBatches||{}),_L.vehicleBatch]))_b?.dispose();_L.vehicleBatches={};_L.vehicleBatch=null;_L.vehicleBatchKey=null;_L.vehicleBatchRoot=null;}}lcSurf()?.model?.disposeSceneryLOD?.();resetSurfaceFalcon();
 var cb=document.getElementById('lcCueBanner');if(cb)cb.hidden=true;
 window.UniverseCinematic?.endLive(renderer,surfScene,lcSurf());
 launchActive=false; launchState=null;if(!qaMode)applySettings(); document.body.classList.remove('launching'); document.body.classList.remove('launch-open'); document.body.classList.remove('launch-hud-open'); lcHudBubbleSync();
 lcAudioStop();
 /* Package A — leaving the launch resets the phase title and the
    IGNITION button, so the next entry starts from "On the pad". */
 lcSetPhase('On the pad');
 var ig=document.getElementById('lcIgnite'); if(ig){ig.textContent='🔥';ig.classList.remove('flying');ig.setAttribute('aria-label','Ignition');ig.title='Ignition';}
 if(surfScene.fog&&currentSurf)surfScene.fog.far=currentSurf.fogFar;
 controls.enabled=!surfaceActive; camera.up.set(0,1,0);
 /* Package C — leaving the launch resets the camera to ground and
    restores the surface field of view the cabin views narrowed. */
 if(window.UniverseLaunchCam)window.UniverseLaunchCam.reset();
 surfCamera.fov=surfFov; surfCamera.near=0.3; surfCamera.updateProjectionMatrix();
}
/* Flight in the surface scene: the stack climbs out of the pad on the
   land, pitches downrange (toward and past the landing zone), separates
   high in the sky; Stage 2 flies on and away; the booster flips, arcs
   back over the ground and lands on the landing zone. Positions are
   surface-scene metres; telemetry reads the real profile. */
/* Physics-driven flight (phase 2): UniverseFalcon integrates the real
   vehicle (gravity, drag, thrust, propellant, guidance). Events fire
   from physical state; the renderer only maps computed altitude /
   downrange into the surface scene with a continuous compression.
   physics steps are
   fixed 0.1 s regardless of frame rate. */
var LC_TIME_SCALE=1;
var LC_EVENT_TEXT={
 liftoff:['LIFTOFF','LIFTOFF! Thrust exceeds vehicle weight — cleared the tower.'],
 maxq:['MAX-Q','Max-Q — peak aerodynamic pressure, computed from air density and velocity.'],
 meco:['MECO — main engine cutoff','MECO. Propellant reserve reached; separation follows.'],
 'side-booster-separation':['SIDE BOOSTERS SEPARATED','Side boosters separated at their recovery reserve — they flip, boost back and fly home to LZ-1 and LZ-2. The centre booster burns on.'],
 'centre-meco':['CENTRE MECO','Centre cutoff at the recovery reserve; separation follows, then the centre booster heads for the droneship.'],
 'centre-separation':['CENTRE SEPARATION','Centre booster separated. The vacuum Merlin lights; the centre booster returns to the droneship.'],
 sep:['STAGE SEPARATION','Separation confirmed. The vacuum Merlin lights; the return begins.'],
 boostback:['Boostback burn','Three Merlins relight — the boostback burn aims it home.'],
 entryburn:['Booster entry burn','Entry burn: engines cushion the descent through the upper atmosphere.'],
 seco:['SECO — orbit insertion','SECO. Guidance target orbit reached; the engine shuts down.'],
 'seco-failed':['SECO FAILED — propellant exhausted','Second stage ran dry short of the target orbit. This is a failed insertion, not a successful SECO; physics decides what happens next.'],
 landingburn:['Booster landing burn','Engines light for the landing burn, sized by altitude, velocity, thrust and mass.'],
 touchdown:['TOUCHDOWN — landed','TOUCHDOWN. Terrain contact at computed touchdown velocity.'],
 dragonsep:['Capsule separation','Separates in a stable orbit — periapsis above the atmosphere.'],
 impact:['Spacecraft crashed — orbit insertion missed','The upper stage ran dry below a stable orbit, Dragon never separated, and the spacecraft fell back and impacted. Lower Reserve or declare less mass to reach parking orbit.']};
function lcScenePos(L,altM,downM,out){
 if(L.continuous?.ready){const v=UniverseContinuousEarth.position(Math.max(0,altM),downM,L.dirH.x,L.dirH.z);return out.copy(L.padPos).add(new THREE.Vector3(...v));}
 /* continuous compression: 6 scene metres per km near the pad,
    tanh-compressed downrange so orbit stays in the same scene */
 out.copy(L.padPos).addScaledVector(L.dirH,900*Math.tanh(downM/300000));
 out.y=L.padPos.y+Math.max(0,altM)/1000*LC_M_PER_KM;
 return out;
}
// A local, camera-bounded ocean patch shares the authoritative analytical
// wave sampler. All coordinates are local metres, not compressed orbit units.
// MeshStandardMaterial works on both WebGL and WebGPU; no render targets,
// custom GPU compute, per-frame mesh construction or external downloads.
function lcRestoreWaterCutout(w){
 if(!w)return;
 if(w.gpuClipGroup){w.gpuClipGroup.enabled=false;w.cutoutActive=false;}
 if(!w.clipped)return;
 for(const [m,old] of w.clipped){m.clippingPlanes=old.planes;m.clipIntersection=old.intersection;}
 w.clipped.clear();w.cutoutActive=false;
}
function lcDisposeWaterSurface(st){
 const w=st?.waterVisual;if(!w)return;lcRestoreWaterCutout(w);
 if(w.gpuClipGroup){const group=w.gpuClipGroup;for(const child of [...group.children])group.parent?.add(child);group.removeFromParent();w.gpuClipGroup=null;}
 w.mesh.removeFromParent();w.mesh.geometry.dispose();w.mesh.material.dispose();st.waterVisual=null;
}
// Only continuous Earth materials participate. Preserve all previous
// material clipping properties, including any inspection settings.
function lcApplyWaterCutout(L,w,center,east,north,up){
 if(!L.continuous?.ready){lcRestoreWaterCutout(w);return;}
 const defs=UniverseContinuousEarth.oceanCutoutPlanes(center.toArray(),[east.toArray(),north.toArray(),up.toArray()]);
 if(defs.length!==6)return;
 if(!w.planes)w.planes=defs.map(d=>new THREE.Plane(new THREE.Vector3(...d.normal),d.constant));
 else defs.forEach((d,i)=>{w.planes[i].normal.set(...d.normal);w.planes[i].constant=d.constant;});
 if(renderer.isWebGPURenderer){
  // WebGPU clipping belongs to the scene graph, not material properties.
  // Only the continuous terrain root is reparented, with unchanged local
  // transform under an identity group. Future tiles inherit the cutout.
  if(!THREE.ClippingGroup){lcRestoreWaterCutout(w);return;}
  const terrain=L.continuous.tiles?.parent||L.continuous.globe;
  if(!terrain){lcRestoreWaterCutout(w);return;}
  if(!w.gpuClipGroup){
   const parent=terrain.parent;if(!parent)return;
   const group=new THREE.ClippingGroup();group.name='Local ocean terrain clipping';
   group.clipIntersection=true;group.clipShadows=false;group.clippingPlanes=w.planes;
   parent.add(group);group.add(terrain);w.gpuClipGroup=group;
  }
  w.gpuClipGroup.enabled=true;w.cutoutActive=true;return;
 }
 w.clipped??=new Map();
 const materials=new Set();
 const add=m=>{if(m?.isMaterial&&!Array.isArray(m))materials.add(m);};
 if(L.continuous.globe?.visible)add(L.continuous.globe.material);
 for(const mesh of L.continuous.tiles?.parent?.children||[])if(mesh.visible)add(mesh.material);
 for(const [m,old] of w.clipped)if(!materials.has(m)){m.clippingPlanes=old.planes;m.clipIntersection=old.intersection;w.clipped.delete(m);}
 for(const m of materials)if(!w.clipped.has(m)){
  // Do not override an independent clipping configuration.
  if(m.clippingPlanes?.length)continue;
  w.clipped.set(m,{planes:m.clippingPlanes,intersection:m.clipIntersection});
  m.clippingPlanes=w.planes;m.clipIntersection=true;
 }
 w.cutoutActive=w.clipped.size>0;
}
function lcUpdateWaterSurface(L,st,rs,visualE,visualN,visualSeconds,depth){
 const down=rs.contact.downrangeM,angle=L.continuous?.ready?down/UniverseContinuousEarth.R:0;
 const f=st.waterContactFrame;
 const east=f?new THREE.Vector3(...f.east):L.dirH.clone().applyAxisAngle(L.axis,angle),north=f?new THREE.Vector3(...f.north):L.axis.clone(),up=f?new THREE.Vector3(...f.up):YAXIS.clone().applyAxisAngle(L.axis,angle);
 const anchor=f?L.continuous.origin.clone().add(new THREE.Vector3(...f.position)):lcScenePos(L,rs.contact.contactAltitudeM,down,new THREE.Vector3());
 if(!f){if(rs.contact.contactAltitudeM<0)anchor.addScaledVector(up,rs.contact.contactAltitudeM);const cross=rs.contact.positionM[2];anchor.addScaledVector(north,900*Math.tanh(cross/300000));}
 const center=anchor.addScaledVector(east,visualE).addScaledVector(north,visualN);
 L.s2.position.copy(center).addScaledVector(up,-depth);
 // Far-away orbital and interior views do not pay for local water geometry.
 const cameraMode=window.UniverseLaunchCam?.mode?.(),near=surfCamera.position.distanceTo(center)<1500&&!window.UniverseLaunchCam?.CABIN_VIEWS?.includes(cameraMode);
 if(!near){if(st.waterVisual){st.waterVisual.mesh.visible=false;lcRestoreWaterCutout(st.waterVisual);}return;}
 if(!st.waterVisual){
  const mobile=!!window.UniverseRuntime?.report().mobile,segments=mobile?16:32;
  const geometry=new THREE.PlaneGeometry(96,96,segments,segments);
  UniverseDragonReturn.concentrateOceanMesh(geometry.attributes.position.array,48);
  const material=new THREE.MeshStandardMaterial({color:0x19526a,roughness:.26,metalness:.12,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geometry,material);mesh.name='Dragon local analytical wave surface';mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;
  geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);geometry.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  L.s2.parent.add(mesh);st.waterVisual={mesh,field:UniverseDragonReturn.createOceanField(st.returnOcean||{}),lastTime:null,lastE:null,lastN:null};
 }
 const w=st.waterVisual;w.mesh.visible=true;w.mesh.position.copy(center);
 if(f)lcApplyWaterCutout(L,w,center,east,north,up);
 w.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east,north,up));
 const tier=qaMode?'high':window.UniverseRuntime?.quality().name||'balanced',interval=tier==='low'?1/12:tier==='balanced'?1/18:1/30;
 const due=w.lastTime===null||visualSeconds<w.lastTime||visualSeconds-w.lastTime>=interval||Math.hypot(visualE-w.lastE,visualN-w.lastN)>.25;
 if(due){
  const a=w.mesh.geometry.attributes;
  if(UniverseDragonReturn.writeOceanSurface(w.field,a.position.array,a.normal.array,visualE,visualN,visualSeconds,{verticalSpeedMps:Math.max(0,-rs.contact.verticalSpeedMps)})){a.position.needsUpdate=true;a.normal.needsUpdate=true;w.lastTime=visualSeconds;w.lastE=visualE;w.lastN=visualN;}
 }
}
function lcBoosterPosition(L,b,out,separationGapM=Infinity,sitePos=null,siteDownrangeM=null){
 const target=siteDownrangeM!==null&&Number.isFinite(siteDownrangeM)?siteDownrangeM:Math.hypot(L.lzPos.x-L.padPos.x,L.lzPos.z-L.padPos.z),alt=Math.max(0,b.altitude),d=b.downrangeM-target;
 lcScenePos(L,alt,b.downrangeM,out);
 // Free descent must never use a pad-relative final-approach transform.
 if(b.landingSiteDownrangeM===null&&sitePos===null)return out;
 // Preserve true local metres on final approach; smoothly transition from
 // the compressed long-range visualization. No touchdown teleport.
 // Falcon Heavy cores land at their own sites (LZ-1 / droneship /
 // LZ-2): sitePos is that pad/deck-top scene position.
 const q=Math.max(0,Math.min(1,Math.max(alt/2000,Math.abs(d)/2500))),w=q*q*(3-2*q);
 const local=(sitePos||L.lzPos).clone().addScaledVector(L.dirH,d);local.y+=alt;
 // If staged manually close to the ground, don't switch reference
 // frames at the release event. Enable the landing blend progressively
 // only as the two bodies clear one another.
 const g=Math.max(0,Math.min(1,(separationGapM-20)/100)),release=g*g*(3-2*g);
 return out.lerp(local,(1-w)*release);
}
/* Pose one Heavy core anchor from its snapshot.cores[] entry:
 * position through the same scene mapping + final-approach blend
 * as the centre booster, pitch from the core's own physics pitch
 * (upright landed, tipped crashed), landing at its own site. */
function lcCorePose(L,core,anchor,sitePos,siteDownrangeM,separationGapM=Infinity){
 if(!core||!anchor)return;
 lcBoosterPosition(L,core,anchor.position,separationGapM,sitePos,siteDownrangeM);
 var pitchRad=(Number.isFinite(core.pitchDeg)?core.pitchDeg:90)*Math.PI/180;
 var bp=window.LunxModel&&LunxModel.boosterPitchAngle?LunxModel.boosterPitchAngle(core.phase,pitchRad):Math.PI/2-pitchRad;
 if(core.phase==='landed')bp=0;
 anchor.quaternion.setFromAxisAngle(L.axis,bp+(L.continuous?.ready&&core.phase!=='landed'?core.downrangeM/UniverseContinuousEarth.R:0));
}
function lcSeparatedStagePose(L,st,snap,b){
 lcScenePos(L,snap.altitude,snap.downrangeM,L.s2.position);
 L.s2.quaternion.setFromAxisAngle(L.axis,Math.PI/2-snap.pitchRad+(L.continuous?.ready?snap.downrangeM/UniverseContinuousEarth.R:0));
 const separationGapM=Math.hypot(...snap.position.map((v,i)=>v-b.position[i]));
 /* Falcon Heavy centre core lands on the droneship deck (or falls
  * expended with no site blend); Falcon 9 keeps the scene LZ. */
 var _centreSite=null,_centreDown=null;
 if(st.vehicle==='falcon-heavy'&&snap.centreRecoveryMode!=='expendable'){
  _centreSite=lcDroneshipStation(L,snap);
  var _cc=Array.isArray(snap.cores)?snap.cores.find(function(c){return c.id==='centre'}):null;
  _centreDown=_cc&&_cc.landingSite&&Number.isFinite(_cc.landingSite.downrangeM)?_cc.landingSite.downrangeM:null;
  if(_centreDown===null)_centreSite=null;
 }
 lcBoosterPosition(L,b,L.s1.position,separationGapM,_centreSite,_centreDown);
 // Preserve the upper anchor measured before detachment. The shared
 // integration reference is at the booster base, so applying the raw
 // upper trajectory alone teleports its nozzle into the first stage.
 L.s2.position.add((st.upperAnchor||new THREE.Vector3(0,44.5,0)).clone().applyQuaternion(L.s2.quaternion));
 if(!L.continuous?.ready){
  // The legacy overview compresses trajectory kilometres but not the
  // original metre-scale rocket. Retain near-field relative motion and
  // smoothly bound the correction as the independently flown stages diverge.
  const physicalDelta=L.dirH.clone().multiplyScalar(snap.downrangeM-b.downrangeM);
  physicalDelta.y=snap.altitude-b.altitude;
  const gap=physicalDelta.length();
  if(gap>1e-6){
   const mappedUpper=lcScenePos(L,snap.altitude,snap.downrangeM,new THREE.Vector3());
   const mappedBooster=lcScenePos(L,b.altitude,b.downrangeM,new THREE.Vector3());
   const mappedGap=mappedUpper.distanceTo(mappedBooster);
   const correction=Math.max(0,80*Math.tanh(gap/80)-mappedGap)*Math.exp(-mappedGap/80);
   L.s2.position.addScaledVector(physicalDelta,correction/gap);
  }
 }
 /* Owner 2026-12-14: "i cant even see my crew dragon after separation".
   The upper stack was hidden beyond 4.2 km unless explicitly tracked,
   so chase/orbit following the booster erased the Dragon. It stays
   visible; the assembly pixel culling in the model still protects
   the frame when it is truly subpixel. */
 L.s2.visible=true;
 /* Booster pitch from physics — upright when landed, tipped over
    when crashed (LunxModel.boosterPitchAngle, a pure function of
    the live booster phase and pitch). */
 var bp=window.LunxModel&&LunxModel.boosterPitchAngle?LunxModel.boosterPitchAngle(b.phase,b.pitchRad):Math.PI/2-(Number.isFinite(b.pitchRad)?b.pitchRad:Math.PI/2);
 if(b.phase==='landed')bp=0;
 L.s1.quaternion.setFromAxisAngle(L.axis,bp+(L.continuous?.ready&&b.phase!=='landed'?b.downrangeM/UniverseContinuousEarth.R:0));
 // Drive the provisional post-contact position and axis from the local
 // rigid-body solver. Keep the trajectory's first-contact reference fixed.
 const contact=b.contactMotion;
 if(contact&&contact.baseOffsetENU&&contact.axisENU){
  const angle=L.continuous?.ready?b.downrangeM/UniverseContinuousEarth.R:0;
  const east=L.dirH.clone().applyAxisAngle(L.axis,angle),up=YAXIS.clone().applyAxisAngle(L.axis,angle);
  const map=v=>east.clone().multiplyScalar(v[0]).addScaledVector(L.axis,v[1]).addScaledVector(up,v[2]);
  const physical=b.physicalState;
  if(physical){
   const ref=physical.referencePositionM,spin=Math.atan2(ref[1],ref[0]),rr=Math.hypot(...ref),xy=Math.hypot(ref[0],ref[1]);
   const radial=new THREE.Vector3(...ref).multiplyScalar(1/rr),eastI=new THREE.Vector3(-Math.sin(spin),Math.cos(spin),0),northI=radial.clone().cross(eastI).normalize();
   const delta=new THREE.Vector3(...physical.offsetM);
   L.s1.position.add(map([delta.dot(eastI),delta.dot(northI),delta.dot(radial)]));
  }else L.s1.position.add(map(contact.baseOffsetENU));
  // The original model has +Y longitudinal axis. Preserve the solver's
  // full roll as well as pitch/yaw using a proper right-handed basis.
  const axis=map(contact.axisENU),side=map(contact.bodyYENU),third=map(contact.bodyZENU);
  if(axis.lengthSq()>1e-8&&side.lengthSq()>1e-8&&third.lengthSq()>1e-8){
   L.s1.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side.clone().negate().normalize(),axis.normalize(),third.normalize()));
  }
 }
}
var launchTelemetry={clock:'T−00:10',phase:'On the pad',alt:'0.0 km',vel:'0 km/h',down:'0 km',fuel1:'100%',fuel2:'100%',dvRem:'—',dvBudget:'—'};
window.UniverseLaunchTelemetry=launchTelemetry;
var LAUNCH_TELEMETRY_ELS=[['lcClock','clock'],['lcClockM','clock'],['lcAlt','alt'],['lcAltM','alt'],['lcVel','vel'],['lcVelM','vel'],['lcDown','down'],['lcFuel1','fuel1'],['lcFuel2','fuel2'],['lcDvRem','dvRem'],['lcDvBudget','dvBudget']];
function renderLaunchTelemetry(){
 for(var i=0;i<LAUNCH_TELEMETRY_ELS.length;i++){var pair=LAUNCH_TELEMETRY_ELS[i],id=pair[0],e=lcEl(id),v=launchTelemetry[pair[1]];if(e&&e.textContent!==v)e.textContent=v}
}
// Bound the requested warp during powered flight; never change the fixed physics step.
/* The bound means a requested 30d/s cannot be honoured while the solver
   is integrating powered flight (at most physicsSteps x 0.1 s of mission
   time per frame). Record the applied rate so the shared time control
   shows the effective rate instead of silently claiming the requested
   one. Landed, in orbit and on the surface the full rate applies and
   nothing is recorded as clamped. Skipping/busy is catch-up, not a
   clamp, and pause/reverse is not a clamp either. */
var launchClockEffective=null,clockRawDt=0;
function launchClockStep(dt){const requested=Math.max(0,Math.min(60,UniverseSpeed.simDt(dt)));const m=launchState?.returnMission||launchState?.mission;const skipping=!qaMode&&!!(m?.busy||m?.skipping);const step=qaMode?requested:skipping?0:window.UniverseRuntime?UniverseRuntime.boundedStep(requested,UniverseRuntime.quality().physicsSteps):requested;launchClockEffective={rate:skipping||requested<=0?null:clockClampRate(UniverseSpeed.get(),step,Math.max(dt,typeof clockRawDt==='number'?clockRawDt:dt)),at:Date.now()};return step;}
function updateLaunch(dt){
 var L=lcSurf(); if(!L||!L.model||!L.importedPad||L.assetError)return;
 if(launchParams.get('cinematic')==='1'&&L.model&&!L.cinematicStarted){L.cinematicStarted=true;window.UniverseCinematic?.apply(THREE,renderer,surfScene,surfCache.earth,L).catch(e=>console.warn('Cinematic lighting unavailable',e));}
 /* Package B, Phase 1 — the high-altitude sky needs the REAL Earth. Attach
    the continuous spherical globe (NASA Blue Marble + measured relief, and
    the physical atmosphere) for every launch, not only ?realearth=1.
    Without it the horizon is the edge of the flat 680 m launch-site plane
    and the sky is a local shader dome that never goes black. */
 if(L.model&&!L.continuous)UniverseContinuousEarth.attach(THREE,L,surfCache.earth,surfScene).catch(e=>console.warn('Continuous Earth unavailable',e));
 var st=launchState;
 var thrust=0, thrust2=0, smokeAmt=0;
 if(st&&!st.done){
  if(!st.mission&&st.surfacePreparing)return;
  if(!st.mission&&window.UniverseFalcon){
   /* Pre-launch flight plan from the Flight control panel (defaults
      match the module defaults); every value stays live-editable
      mid-flight through mission.command. */
   var sceneDown=Math.hypot(L.lzPos.x-L.padPos.x,L.lzPos.z-L.padPos.z);
   var manualGuidance=lcVal('lcGuidance')==='manual';
   /* Falcon Heavy centre core defaults to the auto-stationed
    * droneship: only an explicitly typed landing downrange (or
    * untargeted descent) overrides it. Passing the scene LZ
    * distance would silently make the centre core RTLS. */
   var _landDownRaw=lcVal('lcLandDown');
   var _heavy=st.vehicle==='falcon-heavy';
   lcReserveDefaultCorrection(null);
   var options={
     vehicle:st.vehicle||'falcon9',
     landingSiteDownrangeM:document.getElementById('lcFreeLanding')?.checked?null:(_heavy&&!(_landDownRaw!==null&&String(_landDownRaw).trim()!==''))?0:lcNumInput('lcLandDown',sceneDown/1000)*1000,
     landingSiteRadiusM:8,
     surface:st.returnSurface,
     weather:qaMode?null:{enabled:true,eastMps:5,northMps:-2,jetEastMps:18,jetNorthMps:4,gustMps:1.5,densityVariation:.03,phaseRad:.7,archive:st.weatherPack,epochMs:simMs},
     targetAltitudeM:lcNumInput('lcTargetAlt',200)*1000,
     targetInclinationDeg:lcNumInput('lcTargetInc',28.6084),
     dragonMassKg:lcFuelPlan(lcNumInput('lcDragonFuel',0),lcNumInput('lcPayload',12519),lcVal('lcMissionDestination'),lcVal('lcHeatShield')).flownMassKg,
     stage1ReserveKg:lcNumInput('lcReserve',60)*1000,
     guidance:manualGuidance?'manual':'autopilot',
     manualPitchDeg:manualGuidance?lcNumInput('lcPitch',0):null,
     manualThrottle:manualGuidance?lcNumInput('lcThrottle',100)/100:null
   };
   try{window.UniverseFlightRecorder?.event('launch-plan',{vehicle:options.vehicle,dragonMassKg:options.dragonMassKg,stage1ReserveKg:options.stage1ReserveKg,reserveExplicitThisSetup:!!st.reserveExplicitThisSetup,destination:lcVal('lcMissionDestination')},true);}catch(e){}
   st.mission=!qaMode&&window.UniverseFlightWorker&&typeof Worker!=='undefined'?UniverseFlightWorker.create(options):UniverseFalcon.createMission(options);
   if(st.followCore&&st.followCore!=='centre'&&st.followCore!=='dragon')lcFlightCmd({controlBooster:st.followCore});
   /* Package 2, item 7 — a new flight gets a fresh consequence engine. */
   var _eng=lcMissionsEngine();if(_eng)_eng.reset();
   st.missionsLastT=null;st.missionsEventQueue=[];
   st.evSeen=0;st.acc=0}
  var launchStep=launchClockStep(dt),previousClock=st.t;
  st.t+=launchStep;
  var t=st.t;
  var setT=function(id,v){var k={lcClock:'clock',lcAlt:'alt',lcVel:'vel',lcDown:'down',lcFuel1:'fuel1',lcFuel2:'fuel2',lcDvRem:'dvRem',lcDvBudget:'dvBudget'}[id];if(k)launchTelemetry[k]=v};
  var clk=t<0?('T−00:'+String(Math.ceil(-t)).padStart(2,'0')):('T+'+String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0'));
  setT('lcClock',clk);
  if(t<0){var _cc='T−'+Math.ceil(-t)+' s — terminal count'; if(st.countShown!==_cc){st.countShown=_cc; lcSetPhase(_cc);}}
  else if(st.mission){
   if(st.launchEpoch===null)st.launchEpoch=simMs-Math.max(0,st.t)*1000;
   st.acc=Math.min(600,st.acc+Math.max(0,st.t-Math.max(0,previousClock)));
   var snap=st.snap||st.mission.snapshot();
   if(st.mission.advance){
    const wasSkipping=st.mission.skipping||st.workerSkip;st.mission.drain(next=>{snap=next;lcMissionsStep(next,null);});
    if(wasSkipping){const jump=Math.max(0,snap.t-st.t);st.t+=jump;simMs+=jump*1000;st.workerSkip=st.mission.skipping;}
    if(!st.mission.busy&&!st.mission.done){const n=st.mission.skipping?120:Math.min(120,Math.floor((st.acc+1e-9)/.1));if(n>0){const sent=st.mission.advance(n);if(!st.mission.skipping&&!wasSkipping)st.acc=Math.max(0,st.acc-sent*.1);}}
    // Synchronous recovery may complete immediately; consume it too.
    st.mission.drain(next=>{snap=next;lcMissionsStep(next,null);});
   }else while(st.acc>=0.1&&!st.mission.done){snap=st.mission.step(0.1);st.acc-=0.1;lcMissionsStep(snap,null);}
   st.snap=snap;
   lcMissionsSurface(snap,null);
   lcCueTick(snap,st.returnSnap||null);
   var evs=st.mission.events;
   while(st.evSeen<evs.length){var ev=evs[st.evSeen++];var tx=LC_EVENT_TEXT[ev.type];
    if(tx){lcSetPhase(tx[0]);lcSetMsg(tx[1]+' (T+'+Math.round(ev.t)+' s, '+(ev.altitude/1000).toFixed(1)+' km)')}
    if(ev.type==='seco-failed'||(ev.type==='seco'&&ev.orbitGood===false)){st.secoMissed=true;lcSetPhase('SECO failed — orbit insertion missed');lcSetMsg((ev.reason||'Second stage propellant exhausted short of the target orbit')+' Periapsis '+Math.round((ev.periapsisAltitude||0)/1000)+' km, apoapsis '+Math.round((ev.apoapsisAltitude||0)/1000)+' km. Physics decides what happens next.');}
    if(ev.type==='side-booster-separation'&&!st.sideSep){st.sideSep=true;lcThump();
     /* Side anchors leave the stack and fly their own physics
      * trajectories home; struts go with the separation. */
     var _grp=surfCache.earth;
     for(var _sid of ['side-left','side-right'])if(L.heavyAnchors&&L.heavyAnchors[_sid])_grp.attach(L.heavyAnchors[_sid]);
     if(L.heavyStruts)L.heavyStruts.visible=false;}
    if(ev.type==='sep'&&!st.sep){st.sep=true;lcThump();
     /* Mobile capsule preload backstop: pad preload was deferred
      * past the gate queue/warmup (pad tab-kill regression); start
      * the duplicate capsule load now, as site/booster residency
      * evicts and before capsule separation. No-op if ready. */
     if(typeof anticipatePreflight==='function')anticipatePreflight('separation');
     if(typeof preloadCapsuleVisual==='function')preloadCapsuleVisual('separation');
     // Capture the actual stacked anchor before reparenting. Both solver
     // trajectories start at the same reference point, not at each mesh base.
     st.upperAnchor=L.s2.position.clone();
     var grp=surfCache.earth;grp.attach(L.s1);grp.attach(L.s2);
     /* After separation the followed Dragon is a different vehicle
        from the booster: a booster view would frame the wrong ship
        while Dragon flies away invisible. */
     lcEnsureFollowCamera(st,true);}
    if(ev.type==='meco'||ev.type==='seco'||ev.type==='touchdown')lcThump();
    if(ev.type==='touchdown'){var _coreName=window.UniverseHeavy&&ev.core?UniverseHeavy.coreLabel(ev.core):'Booster';var _siteName=ev.core==='side-left'?'LZ-1':ev.core==='side-right'?'LZ-2':(st.vehicle==='falcon-heavy'?'the droneship':'the landing zone');if(!ev.core||ev.core==='centre')L.s1.userData.legs.forEach(function(lg){lg.visible=true});lcSetPhase(ev.success?(ev.contact?.targeted===false?_coreName+' low-speed contact — safety unverified':_coreName+' on '+_siteName+' — safety unverified'):_coreName+' touchdown — outside limits');lcSetMsg(_coreName+' · '+(ev.contact?.targeted===false?'Untargeted contact':'Landing error '+Math.abs(ev.downrangeErrorM).toFixed(2)+' m')+' · touchdown '+ev.touchdownSpeed.toFixed(2)+' m/s · '+(ev.contact?.terrainElevationM!=null?'coarse elevation '+Math.round(ev.contact.terrainElevationM)+' m':'reference sphere')+' · surface type and safety unverified'+(ev.contact?.stability?' · tilt '+ev.contact.stability.tiltDeg.toFixed(1)+'° · lateral '+ev.contact.stability.lateralSpeedMps.toFixed(1)+' m/s · '+ev.contact.stability.status:'')+(ev.contact?.footLoads?.legs?' · modeled peak leg load '+Math.round(Math.max(...ev.contact.footLoads.legs.map(x=>x.peakNormalLoadN))/1000)+' kN · '+ev.contact.footLoads.status:''));}
   }
   var b=snap.booster;
   if(b.contactMotion&&b.contact?.footLoads?.legs&&(b.contactMotion.active||!st.contactMotionReported)){
    const load=b.contact.footLoads,peak=Math.max(...load.legs.map(x=>x.peakNormalLoadN));
    lcSetMsg('Post-contact model '+load.elapsedS.toFixed(2)+' s · peak leg load '+Math.round(peak/1000)+' kN · '+load.status+' · survival unverified');
    if(!b.contactMotion.active)st.contactMotionReported=true;
   }
   thrust=st.sep?Math.max(0,Math.min(1,b.throttle||0)):Math.max(0,Math.min(1,snap.throttle||0));
   thrust2=st.sep?Math.max(0,Math.min(1,snap.throttle||0)):0;
   smokeAmt=Math.max(thrust,thrust2)*Math.max(0,0.8-snap.altitude/60000);
   if(!st.sep){
    lcScenePos(L,snap.altitude,snap.downrangeM,L.falcon.position);
    L.falcon.quaternion.setFromAxisAngle(L.axis,Math.PI/2-snap.pitchRad+(L.continuous?.ready?snap.downrangeM/UniverseContinuousEarth.R:0));
    st.trackPos.copy(L.falcon.position);st.trackPos.y+=30;
   }else{
    lcSeparatedStagePose(L,st,snap,b);
    if(b.altitude<3000)L.s1.userData.legs.forEach(function(lg){lg.visible=true});
    st.trackPos.copy(lcTrackS2?L.s2.position:L.s1.position);st.trackPos.y+=lcTrackS2?12:20;
   }
   /* Falcon Heavy side cores: attached anchors ride the stack;
    * after side separation each anchor is posed from its own
    * snapshot.cores[] entry and lands on its own pad. The
    * droneship stays stationed at the centre site. */
   var _heavy=st.vehicle==='falcon-heavy'&&Array.isArray(snap.cores);
   if(_heavy){
    lcDroneshipStation(L,snap);
    if(st.sideSep){
     for(var _core of snap.cores){
      if(_core.id==='centre')continue;
      var _anchor=L.heavyAnchors&&L.heavyAnchors[_core.id];if(!_anchor)continue;
      var _pad=L.heavyPads&&L.heavyPads[_core.landingSite.name];
      var _sitePos=_pad?_pad.position.clone():null;if(_sitePos)_sitePos.y+=0.35;
      lcCorePose(L,_core,_anchor,_sitePos,_core.landingSite.downrangeM);
     }
    }
    /* Follow selection drives the tracked point (ground camera +
     * chase views); the booster camera view anchors on the same
     * core in universe-launch-cam.js. */
    if(st.followCore==='side-left'||st.followCore==='side-right'){
     var _fa=L.heavyAnchors&&L.heavyAnchors[st.followCore];
     if(_fa){st.trackPos.copy(_fa.position);st.trackPos.y+=20;}
    }else if(st.followCore==='dragon'&&st.sep){
     st.trackPos.copy(L.s2.position);st.trackPos.y+=12;
    }else if(st.followCore==='centre'&&st.sep){
     st.trackPos.copy(L.s1.position);st.trackPos.y+=20;
    }
   }
   var _focusCore=_heavy&&(st.followCore==='side-left'||st.followCore==='side-right')?snap.cores.find(function(c){return c.id===st.followCore}):null;
   var focus=_focusCore?{altitude:_focusCore.altitude,speedRel:_focusCore.speed,downrangeM:_focusCore.downrangeM}:(st.sep&&!lcTrackS2)?b:snap;
   setT('lcAlt',(Math.max(0,focus.physicalState?.altitudeM??focus.altitude)/1000).toFixed(1)+' km');
   setT('lcVel',compactNum(Math.round((focus.physicalState?.speedRelativeMps??focus.speedRel)*3.6))+' km/h');
   setT('lcDown',compactNum(Math.round(focus.downrangeM/1000))+' km');
   setT('lcFuel1',Math.round((b.propellantFraction!=null?b.propellantFraction:snap.propellant.stage1Fraction)*100)+'%');
   setT('lcFuel2',Math.round(snap.propellant.stage2Fraction*100)+'%');
   /* Delta-v telemetry, live every step: remaining against the fixed
      liftoff-total budget, plus the warning line. A shortfall warns;
      it never blocks the flight. */
   if(snap.deltaV){
    setT('lcDvRem',(snap.deltaV.remainingMps/1000).toFixed(2)+' km/s');
    setT('lcDvBudget',(snap.deltaV.budgetMps/1000).toFixed(2)+' km/s');
    var dvWarn=lcEl('lcDvWarn');
    if(dvWarn){var _warn=snap.warnings.join(' ');if(dvWarn.textContent!==_warn)dvWarn.textContent=_warn;}
   }
   var bar=lcEl('launchBar');
   if(bar){var _bw='scaleX('+(Math.max(0,Math.min(1,(t+10)/610))).toFixed(3)+')';if(bar.style.transform!==_bw)bar.style.transform=_bw;}
   if(st.mission.done){st.done=true;lcAudioStop();
    /* Honest outcome copy (owner log 2026-12-14): the launch solver
       is 'done' when Dragon has separated and every core is resolved
       — b.phase is the CENTRE BOOSTER's outcome, not the mission's.
       'Mission ended — crashed' fired while Dragon flew on to
       2,998,016 m. Name the booster, state Dragon continues. */
    var _coreName=st.vehicle==='falcon-heavy'?'Centre booster':'Booster';
    var _coreOutcome=b.phase==='landed'?_coreName+' down — low-speed contact, safety unverified':b.phase==='crashed'?_coreName+' crashed':'Mission ended — '+b.phase;
    lcSetPhase(snap.aborted?'Mission aborted':snap.phase==='crashed'?(st.secoMissed?'Spacecraft crashed — orbit insertion missed':'Spacecraft crashed'):snap.phase==='dragon-coast'?_coreOutcome+' · Dragon continues':b.phase==='landed'?'Mission complete — low-speed contact, safety unverified':'Mission ended — '+b.phase);
    setT('lcAlt',(Math.max(0,snap.altitude)/1000).toFixed(1)+' km');
    /* Package 2, item 9 — the return preview refreshes from the real
       orbit the moment the mission ends. */
    if(!st.previewShown){st.previewShown=true;setTimeout(()=>{if(launchState===st)lcReturnPreview();},300);} /* anticipate-4 audit: 40k-step preview off mission-done/handoff frame */
    if(snap.phase==='dragon-coast'&&!snap.aborted&&st.missionDestination!=='manual'&&!qaMode&&window.__lcContinueArmed!==false){
     // Finish the recovery solver first; then transfer the actual orbital
     // state, never a freshly invented circular orbit.
     queueMicrotask(()=>{if(launchState===st&&launchActive)lcContinueDragon(st);});
    }}
  }
  lcAudioSet(thrust>0||thrust2>0?0.14+0.3*Math.max(thrust,thrust2):0,thrust>0?380+thrust*160:300);
  if(t>-2&&performance.now()-lcUserLookT>2600&&st.trackPos){
   var cp=surfCamera.position,dv=new THREE.Vector3().copy(st.trackPos).sub(cp);
   var dh=Math.sqrt(dv.x*dv.x+dv.z*dv.z);
   if(dh>0.01||Math.abs(dv.y)>0.01){
    var yw=Math.atan2(-dv.x,-dv.z);
    while(yw-surfYawT>Math.PI)yw-=Math.PI*2;
    while(yw-surfYawT<-Math.PI)yw+=Math.PI*2;
    surfYawT=yw;surfPitchT=Math.max(-0.2,Math.min(1.35,Math.atan2(dv.y,Math.max(0.01,dh))));
   }
  }
  } else if(st&&st.done){thrust=0;lcAudioSet(0);
 if(st.returnMission){
  const value=id=>lcEl(id)?.value;
  const rate=UniverseSpeed.get();
  st.returnMission.controls({bank:Number(value('lcEntryBank')),chuteMode:value('lcChuteMode'),burnEnabled:lcEl('lcReturnBurn')?.checked!==false});
  st.returnAcc=(st.returnAcc||0)+launchClockStep(dt);let budget=300;
  if(st.returnMission.advance){
   const m=st.returnMission,skipping=st.returnWorkerSkip||m.skipping,previous=st.returnSnap.t;
   m.drain(next=>{st.returnSnap=next;lcMissionsStep(null,next);});
   if(skipping){simMs+=Math.max(0,st.returnSnap.t-previous)*1000;st.returnWorkerSkip=m.skipping;}
   if(!m.busy&&!m.done){const n=m.skipping?120:Math.min(120,Math.floor((st.returnAcc+1e-9)/.2));if(n>0){const sent=m.advance(n);if(!skipping&&!m.skipping)st.returnAcc=Math.max(0,st.returnAcc-sent*.2);}}
   m.drain(next=>{const last=st.returnSnap.t;st.returnSnap=next;if(skipping)simMs+=Math.max(0,next.t-last)*1000;lcMissionsStep(null,next);});
  }else while(st.returnAcc>=.2&&!st.returnMission.done&&budget-->0){st.returnSnap=st.returnMission.step(.2);st.returnAcc-=.2;lcMissionsStep(null,st.returnSnap);}
  const rs=st.returnSnap;L.s2.visible=true;
  let visualDown=rs.downrangeM,visualCross=rs.position?.[2]||0,visualAlt=rs.altitude,visualImmersion=rs.waterMotion?.finalDepthBelowContactM??rs.waterMotion?.finalImmersionM??0,visualTiltE=rs.waterMotion?.rotation?.tiltEastRad||0,visualTiltN=rs.waterMotion?.rotation?.tiltNorthRad||0,visualWaterE=rs.waterMotion?.eastDisplacementM||0,visualWaterN=rs.waterMotion?.northDisplacementM||0,visualWaterT=rs.waterMotion?.elapsedS||0;
  if(rs.waterMotion&&!qaMode&&window.UniverseRuntime?.createPoseSmoother){
   st.waterPoseSmoother??=UniverseRuntime.createPoseSmoother();
   const values=st.waterPoseSmoother.sample([visualDown,visualCross,visualAlt,visualImmersion,visualTiltE,visualTiltN,visualWaterE,visualWaterN,visualWaterT],rs.t,paused?0:dt,rate,!!st.returnWorkerSkip);
   if(values)[visualDown,visualCross,visualAlt,visualImmersion,visualTiltE,visualTiltN,visualWaterE,visualWaterN,visualWaterT]=values;
  }
  const returnEpoch=Number.isFinite(st.snap?.t)?st.snap.t:0;
  const frame=L.continuous?.ready?UniverseContinuousEarth.returnFrame(rs.position,returnEpoch+rs.t,rs.referenceElevationM??0):null;
  if(frame)L.s2.position.copy(L.continuous.origin).add(new THREE.Vector3(...frame.position));else lcScenePos(L,visualAlt,visualDown,L.s2.position);
  if(rs.waterMotion&&Number.isFinite(rs.contact?.downrangeM)){
   if(frame&&!st.waterContactFrame)st.waterContactFrame=UniverseContinuousEarth.returnFrame(rs.contact.positionM,returnEpoch+rs.t-rs.waterMotion.elapsedS,rs.referenceElevationM??0);
   lcUpdateWaterSurface(L,st,rs,visualWaterE,visualWaterN,visualWaterT,visualImmersion);
  }
  // The solver's z coordinate is perpendicular to its launch plane.
  // Map actual lateral displacement into the same scene scale as downrange.
  const crossrange=visualCross;if(!frame&&!rs.waterMotion&&L.axis)L.s2.position.addScaledVector(L.axis,900*Math.tanh(crossrange/300000));
  // Local heat-shield-first attitude from relative motion; the visual root
  // is recentered on the capsule in the model adapter.
  const lateral=rs.velocity?.[2]||0,horizontal=Math.sqrt(Math.max(0,rs.speedRel**2-rs.radialSpeed**2-lateral**2)),nose=L.dirH.clone().multiplyScalar(-horizontal).addScaledVector(YAXIS,-rs.radialSpeed);if(L.axis)nose.addScaledVector(L.axis,-lateral);
  if(frame){
   if(rs.waterMotion&&st.waterContactFrame){
    const f=st.waterContactFrame;nose.set(...f.up).addScaledVector(new THREE.Vector3(...f.east),Math.tan(Math.max(-.35,Math.min(.35,visualTiltE)))).addScaledVector(new THREE.Vector3(...f.north),Math.tan(Math.max(-.35,Math.min(.35,visualTiltN))));
   }else{
    const p=rs.position,v=rs.velocity,W=7.292115e-5;const relative=rs.relativeVelocityMps||[v[0]+W*p[1],v[1]-W*p[0],v[2]];
    nose.set(...frame.vector(relative)).negate();if(nose.lengthSq()<1)nose.set(...frame.up);
   }
  }else if(rs.waterMotion){nose.copy(YAXIS).addScaledVector(L.dirH,Math.tan(Math.max(-.35,Math.min(.35,visualTiltE)))).addScaledVector(L.axis,Math.tan(Math.max(-.35,Math.min(.35,visualTiltN))));}else if(nose.lengthSq()<1)nose.copy(YAXIS);
  nose.normalize();
  L.s2.quaternion.setFromUnitVectors(YAXIS,nose);L.s2.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(YAXIS,(rs.waterMotion?0:rs.bank)*Math.PI/180));st.trackPos.copy(L.s2.position);
  const set=(id,v)=>{const e=lcEl(id);if(e)e.textContent=v;};
  set('lcAlt',(rs.altitude/1000).toFixed(2)+' km');set('lcVel',Math.round(rs.speedRel*3.6).toLocaleString('en-US')+' km/h');set('lcDown',Math.round(rs.downrangeM/1000)+' km');
  set('lcClock','R+'+String(Math.floor(rs.t/60)).padStart(2,'0')+':'+String(Math.floor(rs.t%60)).padStart(2,'0'));
  const status=(rs.propulsion?'Fuel '+rs.propulsion.fuelKg.toFixed(1)+' kg · ':'')+(Number.isFinite(rs.clearanceM)?'Surface clearance '+(rs.clearanceM/1000).toFixed(2)+' km · ':'')+(rs.speedRel/1000).toFixed(2)+(rs.waterMotion?' km/s ground-relative · ':' km/s air-relative · ')+Math.round(rs.heatWm2/1000)+' kW/m² · '+(rs.heatLoadJm2/1e6).toFixed(1)+' MJ/m² · '+Math.round(rs.temperatureK-273.15)+' °C proxy · '+rs.g.toFixed(2)+' g · stain '+Math.round(rs.stain*100)+'% · sim shield '+Math.round(rs.shieldRemaining*100)+'% · chutes '+rs.chuteStatus;
  const geo=rs.contact?.projectedGeography;const surfaceLabel=rs.contact?' · '+(geo?'Projected '+geo.latitudeDeg.toFixed(3)+'°, '+geo.longitudeDeg.toFixed(3)+'° · ':'')+(rs.contact.terrainElevationM===null?'reference sphere; no terrain sample':'coarse elevation '+Math.round(rs.contact.terrainElevationM)+' m')+' · '+(rs.contact.surfaceClass?.kind||'unknown surface')+' · safety unverified'+(rs.contact.waterEntry?' · modeled peak water force '+Math.round(rs.contact.waterEntry.peakWaterForceN/1000)+' kN':'' ):'';
  set('lcReturnStatus',status+surfaceLabel+((rs.weather?.source==='synthetic weather'||rs.weather?.source==='archived forecast profile'||rs.weather?.source==='archived radiosonde profile')?' · '+rs.weather.source+' wind '+Math.hypot(rs.weather.eastMps,rs.weather.northMps).toFixed(1)+' m/s · density ×'+rs.weather.densityMultiplier.toFixed(3):'')+(rs.waterMotion?' · immersion '+rs.waterMotion.finalImmersionM.toFixed(2)+' m · water drift '+rs.waterMotion.horizontalDisplacementM.toFixed(2)+' m · '+rs.waterMotion.status+(rs.waterMotion.ocean?' · synthetic sea Δh '+rs.waterMotion.ocean.heightM.toFixed(2)+' m · current '+Math.hypot(rs.waterMotion.ocean.currentEastMps,rs.waterMotion.ocean.currentNorthMps).toFixed(2)+' m/s':'')+(rs.waterMotion.flotation?.equilibriumDraftM!=null?' · modeled draft '+rs.waterMotion.flotation.equilibriumDraftM.toFixed(2)+' m · modeled GM '+rs.waterMotion.flotation.metacentricHeightM.toFixed(2)+' m':' · no modeled positive freeboard equilibrium'):'')); if(st.returnPhaseShown!==rs.phase){st.returnPhaseShown=rs.phase; lcSetPhase('Return — '+rs.phase);} lcSetMsg(status+(rs.failure?' · '+rs.failure:'')+' · '+rate+'× playback');
  const request=lcEl('lcChuteRequest');if(request)request.disabled=rs.done||!!rs.failure||rs.mainFraction>0;
  lcAudioSet(rs.done?0:rs.glow*.25,180+rs.glow*260);
  lcMissionsSurface(null,rs);
  lcCueTick(null,rs);
 }
 else lcMissionsSurface(st.snap||null,null);
 }
 var ph=lcEl('lcPhase');if(ph)launchTelemetry.phase=ph.textContent;
 renderLaunchTelemetry();
 var ft=st?st.t:0; /* flame flicker phase from the mission clock, not the wall clock: same snapshot, same flame */
 /* Thrust-dynamic plume (universe-flame.js): length, width, brightness
    and flicker are continuous functions of the LIVE throttle, engine
    count and altitude. The booster burns 3 engines on boostback/entry
    and 1 on the landing burn, so the landing plume is a single central
    column — never the old four-plume starburst. */
 var snapLive=st?st.snap:null;
 var bPhase=(st&&st.sep&&snapLive&&snapLive.booster)?snapLive.booster.phase:null;
 var bAlt=(st&&st.sep&&snapLive&&snapLive.booster)?snapLive.booster.altitude:(snapLive?snapLive.altitude:0);
 var s2Alt=snapLive?snapLive.altitude:0;
 var bEng=window.UniverseFlame?UniverseFlame.enginesForBoosterPhase(bPhase):9;
 /* Falcon Heavy plume plan (universe-heavy.js): per-core engines
  * and throttle straight from snapshot.cores[] — 27 straight
  * Merlin plumes at liftoff with the centre throttled visibly
  * less, 9 on the centre after side separation, centre-engine
  * plume per recovering core, single straight MVac plume above.
  * Falcon 9 keeps the exact previous profile path. */
 var heavyPlan=(st&&st.vehicle==='falcon-heavy'&&snapLive&&window.UniverseHeavy)?UniverseHeavy.plumePlan(snapLive):null;
 if(heavyPlan&&window.UniverseHeavy&&(L.flame?.userData?.glbLoaded||L.flame?.userData?.glbFailed)){
  /* No per-frame retry (item 12): sharing runs once when the
   * centre assets are ready; shared sides are never revisited. */
  for(var _pid of ['side-left','side-right']){
   var _side=L.heavyFlames&&L.heavyFlames[_pid];
   if(_side&&!_side.userData.heavyPlumeShared)UniverseHeavy.sharePlumeAssets(L.flame,_side,window.UniverseFlame);
  }
 }
 /* Live flame profiles, captured once: the smoke cloud and the deluge
    below scale with them, so the smoke is fed by the fire itself. */
 var flameProf1=window.UniverseFlame?UniverseFlame.flameProfile(heavyPlan&&heavyPlan.cores.centre?{throttle:heavyPlan.cores.centre.throttle,engines:heavyPlan.cores.centre.engines,altitudeM:heavyPlan.cores.centre.altitudeM}:{throttle:thrust,engines:st&&st.sep?bEng:9,altitudeM:bAlt}):{visible:false,lengthM:0,widthM:0};
 var flameProf2=window.UniverseFlame?UniverseFlame.flameProfile(heavyPlan?{throttle:heavyPlan.upper.throttle,engines:heavyPlan.upper.engines,altitudeM:s2Alt}:{throttle:thrust2,engines:1,altitudeM:s2Alt}):{visible:false,lengthM:0,widthM:0};
 if(L.flame){
  if(L.flame.userData.isFlamePlume&&window.UniverseFlame)UniverseFlame.updatePlume(L.flame,flameProf1,ft);
  else L.flame.visible=false;
 }
 if(L.flame2){
  if(L.flame2.userData.isFlamePlume&&window.UniverseFlame)UniverseFlame.updatePlume(L.flame2,flameProf2,ft);
  else L.flame2.visible=false;
 }
 if(heavyPlan&&window.UniverseFlame){
  for(var _sid2 of ['side-left','side-right']){
   var _sideFlame=L.heavyFlames&&L.heavyFlames[_sid2],_sidePlan=heavyPlan.cores[_sid2];
   if(_sideFlame&&_sidePlan){
    if(_sideFlame.userData.isFlamePlume)UniverseFlame.updatePlume(_sideFlame,UniverseFlame.flameProfile({throttle:_sidePlan.throttle,engines:_sidePlan.engines,altitudeM:_sidePlan.altitudeM}),ft);
    else _sideFlame.visible=false;
   }
  }
 }
 /* Thrust-linked smoke + deluge (universe-smoke-water.js): driven by
    the LIVE thrust, engine count, altitude and the live flame profile
    above — never by mission time. Runs BEFORE Lunx.update, whose
    fluid-ready early return would otherwise skip it. simStep is
    mission seconds, not wall dt: under SwiftShader a frame is 0.1 s
    of wall time but up to 100 sim-seconds, so the cloud must ease on
    the mission clock to converge inside a short liftoff window. The
    pad cloud and the deluge follow the stack only while attached;
    after separation the booster drives the LZ cloud instead. */
 if(window.UniverseSmokeWater){
  var simStep=window.UniverseSpeed?launchClockStep(dt):dt;
  var vapor=Number(lcEl('lcVapor').value);
  var padThrust=st&&st.t>=0&&!st.sep&&!st.done&&flameProf1.visible&&bAlt<80?thrust:0;
  var _padEngines=heavyPlan?heavyPlan.totalMerlinPlumes:9;
  if(L.smokeCloud)UniverseSmokeWater.updateSmokeCloud(L.smokeCloud,UniverseSmokeWater.smokeProfile({throttle:padThrust,engines:st&&st.sep?0:_padEngines,altitudeM:bAlt,flameLengthM:flameProf1.lengthM,flameWidthM:flameProf1.widthM,vapor:vapor}),ft,simStep,L.padPos);
  if(L.smokeCloudLZ)UniverseSmokeWater.updateSmokeCloud(L.smokeCloudLZ,UniverseSmokeWater.smokeProfile({throttle:(st&&st.sep&&bPhase==='landingburn'&&bAlt<80&&flameProf1.visible)?thrust:0,engines:(st&&st.sep)?bEng:0,altitudeM:bAlt,flameLengthM:flameProf1.lengthM,flameWidthM:flameProf1.widthM,vapor:vapor,dust:true}),ft,simStep,L.lzPos);
  if(L.deluge)UniverseSmokeWater.updateDeluge(L.deluge,UniverseSmokeWater.waterProfile({throttle:padThrust,engines:st&&st.sep?0:_padEngines,altitudeM:bAlt,flameLengthM:flameProf1.lengthM}),ft,simStep,{x:L.padPos.x,y:L.groundDatum!=null?L.groundDatum:L.padPos.y,z:L.padPos.z});
 }

 if(window.Lunx){surfCamera.userData.renderViewportHeight=renderer.domElement.height;surfCamera.userData.fullSceneryQuality=SETTINGS.quality!=='auto'&&SETTINGS.quality!=='performance';var fluidReady=Lunx.update(THREE,L,surfCache.earth,dt,st,thrust,thrust2,surfCamera);
 /* Landing fluid prewarm (item 11): its volume shader joins
  * the warmup queue during descent, both sides, one pump at
  * a time — never first-compiled at landing burn. */
 if(L.fxLandMesh&&L._fxLandWarmupMesh!==L.fxLandMesh){L._fxLandWarmupMesh=L.fxLandMesh;if(L.effectWarmup?.enqueue)L.effectWarmup.enqueue([L.fxLandMesh]);if(L.effectWarmupObjects)L.effectWarmupObjects.push(L.fxLandMesh);}if(L.continuous?.ready){
  const camModeNow=window.UniverseLaunchCam?.mode?.(),cabinView=window.UniverseLaunchCam?.CABIN_VIEWS?.includes(camModeNow);
  L.continuous.update(surfCamera,cabinView?.5:(st?.trackPos?surfCamera.position.distanceTo(st.trackPos):undefined));
  const snapshot=st?.returnSnap?.weather?st.returnSnap:st?.snap;
  if(!qaMode&&snapshot?.weather?.source==='synthetic weather'){
   L.continuous.localWeatherClouds??=UniverseContinuousEarth.createCloudVolume(THREE,surfCache.earth,L.continuous.origin,dotTex,!!window.UniverseRuntime?.report().mobile);
   L.continuous.localWeatherClouds?.update(surfCamera,snapshot.t??0,snapshot.weather,window.UniverseRuntime?.quality().name||'balanced');
  }else L.continuous.localWeatherClouds?.hide();
 }else if(L.cinematicSky&&L.lunxSky){L.lunxSky.visible=false;}updateLaunchAltSky(L,st);if(fluidReady)return;}
 var vapor=Number(lcEl('lcVapor').value);smokeAmt=st&&st.t>=0&&!st.done&&flameProf1.visible&&!L.smokeCloud?Math.min(1,smokeAmt*vapor):0;
 L.smoke.forEach(function(s){s.visible=smokeAmt>0.03;if(s.visible){s.material.opacity=Math.min(0.55,smokeAmt*0.6);var u=s.userData;u.r+=dt*9;if(u.r>30)u.r=4;var bx=(st&&st.sep)?L.lzPos.x:L.padPos.x,bz=(st&&st.sep)?L.lzPos.z:L.padPos.z,by=(st&&st.sep)?L.lzPos.y:L.padPos.y;s.position.x=bx+Math.cos(u.a)*u.r;s.position.z=bz+Math.sin(u.a)*u.r;s.position.y=by+0.6+(u.r-4)*.65+Math.sin(u.a*3)*0.5;s.scale.setScalar(5+u.r*1.1)}else s.material.opacity=0;});
}
/* on the ground, looking is the surface scene's own drag-look and zoom is
   its wheel / pinch zoom — the launch adds no camera of its own */
function syncImportedFoundation(L){L.siteLodRevision=(L.siteLodRevision||0)+1;const old=L.padDeckY??L.importedPad.position.y;const p=L.importedPad;const next=p.position.y+(p.userData.deckOffset||0)*p.scale.x/p.userData.baseScale;const delta=next-old;L.padDeckY=next;if(L.lunxRoot){L.lunxRoot.position.y+=delta;L.padPos.y+=delta;L.falcon.position.y+=delta;L.lunxRoot.updateMatrixWorld(true);L.model?.update(null);}}
document.getElementById('lcPadScale').oninput=function(){var L=lcSurf();if(L&&L.importedPad&&!launchState){L.importedPad.scale.setScalar(L.importedPad.userData.baseScale*Number(this.value)/75);syncImportedFoundation(L);}};
document.getElementById('lcPadOffset').oninput=function(){var L=lcSurf();if(L&&L.importedPad&&!launchState){L.importedPad.position.y=L.importedPad.userData.baseY+Number(this.value);syncImportedFoundation(L);}};
document.getElementById('lcClip').onchange=function(){var L=lcSurf();if(L&&L.model&&!launchState)L.model.preview(this.value);};
document.getElementById('lcPadAsset').onchange=async function(){if(!qaMode){this.value='';return;}var L=lcSurf(),file=this.files[0],s=document.getElementById('lcAssetStatus');if(!L||!file||launchState||L.assetLoading)return;try{await LunxAssets.pad(THREE,L,surfCache.earth,file);s.textContent='Local launchpad loaded';}catch(e){s.textContent='Pad import failed: '+e.message;}finally{this.value='';}};
document.getElementById('lcAsset').onchange=async function(){if(!qaMode){this.value='';return;}var L=lcSurf(),file=this.files[0],status=document.getElementById('lcAssetStatus');if(!L||!file||launchState){status.textContent='Load before ignition';return;}status.textContent='Loading…';var ignite=document.getElementById('lcIgnite');ignite.disabled=true;try{await window.loadLunxAsset(THREE,L,surfCache.earth,file);status.textContent='LUNX asset loaded';}catch(e){status.textContent='Model load failed: '+e.message;}finally{this.value='';ignite.disabled=false;}};
/* Package 2, item 4a — warn-and-allow (Rule 1). The old gate refused
   unless the orbit was stable AND the V60 was loaded. Now a return
   starts from any flown state: a sub-orbital orbit or a missing model
   only adds a warning, and the solver decides the outcome. The only
   things that cannot start are a return with no flight state at all,
   or one asked for while the Falcon is still flying (sequencing: the
   return loop only runs after mission end). */
document.getElementById('lcDragonReturn').onclick=async function(){const st=launchState;if(physicalTransfer&&!physicalTransfer.stop&&physicalTransfer.state.propulsion){if(physicalTransfer.to==='earth'&&physicalTransfer.state.propulsion.returnToEarth){lcSetMsg('Return to Earth already in progress — watch the phase counter.');return;}const ok=startPhysicalTransfer('earth',{});lcSetMsg(ok?'Return to Earth commanded — deorbit guidance armed, physics decides.':'Return could not start from the current state — trajectory preserved.');return;}if(!st||!st.done){lcSetMsg('Still flying — the return starts after orbit insertion.');return;}var gate=window.UniverseReturnPreview?UniverseReturnPreview.assessReturnStart(st.snap,!!lcSurf()?.model,true):{canStart:!!(st.snap&&st.snap.position),warnings:[]};if(!gate.canStart){lcSetMsg(gate.warnings[0]||'No flight state to return from.');return;}if(st.returnMission||st.returnPreparing)return;st.returnPreparing=true;try{const options={profile:document.getElementById('lcEntryProfile').value,densityScale:Number(document.getElementById('lcEntryDensity').value),condition:document.getElementById('lcEntryCondition').value,weather:{enabled:true,eastMps:5,northMps:-2,jetEastMps:18,jetNorthMps:4,gustMps:1.5,densityVariation:.03,phaseRad:.7},ocean:{currentEastMps:.25,currentNorthMps:-.1,waves:[{amplitudeM:.35,periodS:8,headingRad:.5,phaseRad:1},{amplitudeM:.12,periodS:4.5,headingRad:1.6,phaseRad:2}]}};lcSetMsg('Loading measured Earth surface for return…');const [dem,weatherPack]=await Promise.all([loadGlobalDem('earth'),qaMode?Promise.resolve(null):lcLoadWeatherPack(simMs)]);if(launchState!==st||!launchActive)return;options.weather.archive=weatherPack;options.weather.epochMs=simMs-(st.snap?.t||0)*1000;options.surface={frame:{latitudeDeg:28.6084,longitudeDeg:-80.6043},dem:dem?{width:dem.width,height:dem.height,heights:dem.heights,source:dem.source,spacingDegrees:dem.spacingDegrees,missingPolarCoverageBeyondDegrees:dem.missingPolarCoverageBeyondDegrees}:null};options.surface.referenceElevationM=UniverseDragonReturn.terrainAt(options.surface.dem,options.surface.frame)??0;st.returnOcean=options.ocean;st.returnMission=!qaMode&&window.UniverseFlightWorker&&typeof Worker!=='undefined'?UniverseFlightWorker.create(options,{kind:'dragon',initial:st.snap,solver:UniverseDragonReturn}):UniverseDragonReturn.create(st.snap,options);for(const id of ['lcEntryProfile','lcEntryDensity','lcEntryCondition'])document.getElementById(id).disabled=true;document.getElementById('lcChuteRequest').disabled=false;st.returnSnap=st.returnMission.snapshot();st.returnAcc=0;lcTrackS2=true;if(window.UniverseLaunchCam)window.UniverseLaunchCam.set('chase');lcSetMsg((gate.warnings.length?'Warning: '+gate.warnings.join('; ')+'. Proceeding anyway — physics decides. ':'')+'Return started — orbital state, dynamic heat and persistent surface damage. '+(dem?'Coarse elevation grid; projected geographic frame.':'Reference sphere only: terrain unavailable.')+' Simulation only.');}catch(e){lcSetMsg(e.message);}finally{st.returnPreparing=false;}};
document.getElementById('lcChuteRequest').onclick=function(){launchState?.returnMission?.controls({deploy:true});};
document.getElementById('lcIgnite').onclick=function(){startLaunch();if(!launchState)return; this.textContent='🔥'; this.classList.add('flying'); this.setAttribute('aria-label','Flying — tap to restart'); this.title='Flying — tap to restart'};
/* Flight control panel (Package 1): autopilot/manual switch, throttle,
   pitch, staging, abort, and live target/vehicle edits. All of them
   forward to mission.command(); the mission clamps and warns, never
   refuses. */
lcBind('lcGuidance','onchange',function(){
 var manual=this.value==='manual';
 lcFlightCmd({guidance:this.value});
 /* Sync the sliders to the hold values the mission captured on
    engaging manual, so they show what the vehicle is actually doing. */
 var st=launchState;
 if(st&&st.snap&&st.snap.manual){
  var p=document.getElementById('lcPitch');
  if(p&&st.snap.manual.pitchDeg!=null)p.value=Math.round(st.snap.manual.pitchDeg);
  var th=document.getElementById('lcThrottle');
  if(th&&st.snap.manual.throttle!=null)th.value=Math.round(st.snap.manual.throttle*100);
 }
 lcSetMsg(manual?'Manual guidance — pitch and throttle are yours. The physics decides the outcome.':'Autopilot guidance — pitch programme, Max-Q bucket and velocity targeting.');
});
lcBind('lcThrottle','oninput',function(){
 if(lcVal('lcGuidance')==='manual')lcFlightCmd({throttle:Number(this.value)/100});
 else lcFlightCmd({throttleOverride:Number(this.value)/100});
});
lcBind('lcPitch','oninput',function(){lcFlightCmd({pitchDeg:Number(this.value)})});
lcBind('lcStageBtn','onclick',function(){lcFlightCmd({stage:true});lcSetMsg(launchState&&launchState.vehicle==='falcon-heavy'&&!launchState.sideSep?'Manual staging commanded — side boosters separate now.':'Manual staging commanded — MECO now.');});
/* Vehicle selector: Falcon 9 / Falcon Heavy. Switchable on the
 * pad and during the terminal count (physics command({vehicle})
 * accepts pre-launch switches); in flight the physics refuses and
 * the selector reverts with a warning — never a silent mismatch
 * between the panel, the visuals and the solver. */
lcBind('lcVehicle','onchange',function(){
 var vehicle=this.value==='falcon-heavy'?'falcon-heavy':'falcon9';
 var st=launchState;
 if(st&&st.mission&&st.t>=0&&!st.done){
  this.value=st.vehicle||'falcon9';
  lcSetMsg('Vehicle is locked in flight — '+(st.vehicle==='falcon-heavy'?'Falcon Heavy':'Falcon 9')+' is flying. Land or restart to switch on the pad.');
  return;
 }
 if(st){st.vehicle=vehicle;st.sideSep=false;if(st.mission)lcFlightCmd({vehicle:vehicle});}
 /* Heavy Moon-mass missions need the lower reserve (see fuel
  * warning); set it when the user has not changed the default.
  * Proven setting (headless, d3187e4): 27,000 kg Moon declaration
  * at 30 t/core reserve — 178x204 km parking orbit, all three
  * cores recovered, lunar capture with >500 kg left. */
 if(vehicle==='falcon-heavy'){var resEl=document.getElementById('lcReserve');if(resEl&&Number(resEl.value)>30&&!lcReserveExplicitCurrent()){resEl.value='30';lcFlightCmd({stage1ReserveKg:30000});}}
 lcHeavySync(lcSurf());lcFuelPlanSync();
 if(vehicle==='falcon-heavy'){var _L=lcSurf();if(_L&&_L.effectWarmup&&_L.heavyFlames){var _objs=[];for(var _r of Object.values(_L.heavyFlames))_r?.traverse(o=>{if((o.isMesh||o.isPoints||o.isSprite)&&o.material&&o.geometry)_objs.push(o);});_L.effectWarmup.enqueue(_objs);if(_L.effectWarmupObjects)_L.effectWarmupObjects.push(..._objs);}}
 lcSetMsg(vehicle==='falcon-heavy'?'Falcon Heavy on the pad — three cores, 27 Merlins. Side boosters return to LZ-1 and LZ-2, centre booster to the droneship.':'Falcon 9 on the pad — single core, booster returns to the landing zone.');
});
/* Follow / fly booster: manual guidance flies the selected
 * booster (physics command({controlBooster})); the others stay
 * guided. Following never traps the camera — Dragon and centre
 * are always one selection away, and the restore overlay keeps
 * its Return-to-flight escape. */
lcBind('lcFollowCore','onchange',function(){
 var sel=window.UniverseHeavy?UniverseHeavy.followSelection(this.value,lcIsHeavy()?'falcon-heavy':'falcon9'):{follow:this.value,controlBooster:this.value};
 if(sel.note){this.value=sel.follow;lcSetMsg(sel.note+' — following the centre booster.');}
 var st=launchState;
 if(st)st.followCore=sel.follow;
 lcTrackS2=sel.follow==='dragon';
 if(sel.controlBooster)lcFlightCmd({controlBooster:sel.controlBooster});
 if(window.UniverseLaunchCam)lcSelectCamera(sel.follow==='dragon'?'dragon':'booster');
 lcSetMsg(sel.follow==='dragon'?'Following Crew Dragon.':'Following the '+(window.UniverseHeavy?UniverseHeavy.coreLabel(sel.follow).toLowerCase():'booster')+' — manual guidance flies it; the other boosters stay guided.');
});
/* Package 2, item 7 — Abort cuts thrust (Package 1) AND starts the
   consequence engine's abort sequence, which lcMissionsSurface then
   steps every frame with the live falling state. The sequence is a
   warning-driven tracker, never a block: the physics still decides. */
lcBind('lcAbortBtn','onclick',function(){
 lcFlightCmd({abort:true});
 var eng=lcMissionsEngine(),st=launchState;
 if(eng&&st&&st.snap){
  var r=eng.initiateAbort('manual',st.snap.t);
  lcSetMsg(r.ok?'Abort commanded — thrust cut. Abort sequence running; the capsule falls on live state, physics decides.':'Abort commanded — thrust cut. Abort sequence already '+eng.abortState.phase+'.');
 }else lcSetMsg('Abort commanded — thrust cut. The vehicle falls ballistically.');
});
lcBind('lcThrottleAuto','onclick',function(){lcFlightCmd({throttleOverride:null});var th=document.getElementById('lcThrottle');if(th)th.value=100;lcSetMsg('Throttle override cleared — autopilot throttle restored.');});
/* Continue-with-Dragon is an armed choice (owner screenshot
 * 2026-12-15: tapping it felt unselected — it was a bare action
 * button with no visible state). Default armed, matching the
 * automatic post-separation handoff; tapping before separation
 * toggles the choice with a felt selected state, tapping when
 * Dragon is already coasting continues immediately. */
window.__lcContinueArmed=true;
function lcSyncContinueBtn(){var b=document.getElementById('lcContinueDragon');if(b){b.setAttribute('aria-pressed',window.__lcContinueArmed?'true':'false');b.classList.toggle('on',!!window.__lcContinueArmed);}}
lcBind('lcContinueDragon','onclick',function(){var st=launchState;if(st&&st.done&&st.snap&&st.snap.phase==='dragon-coast'&&!st.snap.aborted){lcContinueDragon(st);return;}window.__lcContinueArmed=!window.__lcContinueArmed;lcSyncContinueBtn();lcSetMsg(window.__lcContinueArmed?'Continue with Crew Dragon after separation — selected.':'Continue with Crew Dragon after separation — off. You will stay in launch view.');});
lcSyncContinueBtn();
/* Fuel-plan warning + live declaration. Declaration stays editable
 * before and during flight until the parking-orbit handoff; the
 * flown capsule mass follows dry+declared-fuel so kit mass is
 * lifted honestly. Warn-and-allow: nothing here refuses. */
function lcReserveDefaultCorrection(plan){
 /* Owner retest 2026-12-15T19:50Z (mission-crash-1): spacecraft
  * crashed AGAIN, same signature. First fix only corrected the
  * exact 60 default and let a reserve touched in any earlier
  * flight count as explicit forever. Now: any reserve above the
  * proven 30 t/core at Heavy Moon mass is corrected unless it
  * was truly chosen during the current setup (after the
  * previous ignition). A current explicit choice stays
  * warn-and-allow; physics decides. */
 var resEl=document.getElementById('lcReserve');if(!resEl)return false;
 var flown=plan?plan.flownMassKg:lcFuelPlan(lcNumInput('lcDragonFuel',0),lcNumInput('lcPayload',12519),lcVal('lcMissionDestination'),lcVal('lcHeatShield')).flownMassKg;
 var decision=window.UniverseHeavy?UniverseHeavy.reserveCorrectionDecision({vehicle:lcIsHeavy()?'falcon-heavy':'falcon9',flownMassKg:flown,reserveT:Number(resEl.value),explicitCurrent:lcReserveExplicitCurrent()}):{correct:lcIsHeavy()&&flown>27000&&Number(resEl.value)>30&&!lcReserveExplicitCurrent(),fromT:Number(resEl.value)};
 if(!decision.correct)return false;
 resEl.value='30';lcFlightCmd({stage1ReserveKg:30000});
 lcSetMsg('Reserve set to the proven 30 t/core for this Heavy mass — '+decision.fromT+' t/core misses parking orbit and the spacecraft falls back. Change Reserve during this setup to override; physics decides.');
 return true;
}
function lcFuelPlanSync(){
 var el=document.getElementById('lcFuelWarn');if(!el)return;
 var dest=lcVal('lcMissionDestination')||'earth';
 var plan=lcFuelPlan(lcNumInput('lcDragonFuel',0),lcNumInput('lcPayload',12519),dest,lcVal('lcHeatShield'));
 var parts=['Heat shield: '+(plan.shield==='lunar'?'Lunar-return (850 kg ablative, +530 kg dry mass, ~790 MJ/m² capacity)':'LEO (320 kg ablative, ~300 MJ/m² capacity — lunar-return entry exceeds it; physics decides)'),'Declared fuel '+Math.round(plan.fuelKg).toLocaleString('en-US')+' kg → Δv '+Math.round(plan.dvMps).toLocaleString('en-US')+' m/s'];
 if(plan.requiredDvMps>0){
  /* Margin honesty (film-render finding 2026-12-12): the panel
   * requirement is a lower bound — declaring the exact minimum
   * gave Δv 3,130.2 m/s against an actual 3,141.9 m/s departure
   * need that day and failed. Exact-minimum is not plainly
   * "sufficient"; recommend ~10% above the minimum. */
  var marginOk=plan.dvMps>=plan.requiredDvMps*1.05;
  var recommendedKg=Math.ceil(plan.requiredFuelKg*1.1);
  parts.push(dest+' departure needs ≥'+Math.round(plan.requiredDvMps).toLocaleString('en-US')+' m/s from parking orbit (lower bound; the actual day can need more)'+(!plan.sufficient?' — short: declare ≥'+Math.round(plan.requiredFuelKg).toLocaleString('en-US')+' kg, or declare more in parking orbit':marginOk?' — sufficient with margin':' — sufficient on paper, NO margin: exact-minimum declarations have failed the real departure; declare ~10% above minimum (≥'+recommendedKg.toLocaleString('en-US')+' kg)'));
 }
 /* Lift warning is vehicle-aware: a Moon declaration Heavy
  * demonstrably lifts must not carry the Falcon 9 warning. */
 var lift=window.UniverseHeavy?UniverseHeavy.liftWarning({vehicle:lcIsHeavy()?'falcon-heavy':'falcon9',flownMassKg:plan.flownMassKg,kitKg:plan.kitKg}):{warn:plan.kitKg>0,text:plan.kitKg>0?'capsule mass flown '+Math.round(plan.flownMassKg).toLocaleString('en-US')+' kg including declared kit; Falcon may not reach orbit — physics decides (lower Reserve helps lift)':null};
 if(lift.text)parts.push(lift.text);
 /* Reserve guidance (proven headless, d3187e4): the Moon ship
  * (27,000 kg declared, 36,500 kg flown) at 30 t/core reserve
  * reaches 178x204 km parking orbit at 28.6° inclination,
  * recovers all three cores and captures at the Moon;
  * 55.9 t/core honestly misses stable orbit at this mass.
  * Warn-and-allow: guide the reserve, never refuse. */
 var reserveT=lcNumInput('lcReserve',60);
 var reserveWarn=lcIsHeavy()&&plan.flownMassKg>27000&&reserveT>30;
 if(reserveWarn)parts.push('Reserve '+reserveT+' t/core is too high for this Heavy mass — set Reserve to ~30 t/core (proven in the model: 27,000 kg Moon declaration, 178x204 km parking orbit at 28.6° inclination, all three cores recovered, lunar capture); higher reserve may miss stable orbit — physics decides');
 /* Total-mission honesty (headless proof 2026-12-12): departure
  * lower bound alone does not insert into lunar orbit. Modelled
  * total (perigee-burn departure + phasing + corrections +
  * capture at 1,600 N) is ~3,600 m/s over 5-10 weeks; 20,000 kg
  * (3,334 m/s) reaches the Moon and exhausts fuel in capture,
  * 24,000 kg captures with little left, 27,000 kg at 30 t/core
  * reserve captures and all cores recovered.
  * Physics decides; nothing is refused. */
 if(dest==='moon')parts.push('Moon ORBIT (not just departure) needs ~3,600 m/s total in the model (weeks of perigee burns, phasing and capture): declare ≥24,000 kg to capture, ~27,000 kg for reserve, up to ~32,000 kg when the parking-orbit plane is inclined to the Moon plane (plane alignment burns at phasing apoapsis); 20,000 kg reaches the Moon but runs dry in capture');
 if(dest==='moon'&&lcIsHeavy())parts.push('proven Heavy Moon setting: 27,000 kg declared with Reserve ~30 t/core (178x204 km parking orbit at 28.6° inclination from LC-39A, all three cores recovered, capture; the inclined parking plane costs phasing/plane-alignment burns already in the ~3,600 m/s total)');
 if(dest==='moon'&&lcIsHeavy())parts.push(plan.shield==='lunar'?'Moon ROUND TRIP (orbit, then Change destination to Earth) needs ~4,000 m/s total in the model: with the lunar-return shield fitted (+530 kg dry) declare ~27,500 kg with Reserve ~30 t/core (37,530 kg flown, 180x203 km parking orbit, all three cores recovered, capture, TEI window wait, entry at ~11.0 km/s, shield survives with margin, parachute splashdown — proven headless; physics decides)':'Moon ROUND TRIP (orbit, then Change destination to Earth) needs ~4,000 m/s total in the model: declare ~27,500 kg with Reserve ~30 t/core (182x203 km parking orbit, all three cores recovered, capture, TEI window wait, entry at ~11.0 km/s — the LEO heat shield does not survive lunar-return entry; fit the lunar-return shield above; physics decides)');
 /* Mars total-mission honesty (headless attempt 2026-12-13):
  * guidance now flies a real Lambert departure window,
  * perigee-burn escape campaign, cruise corrections and
  * elliptical capture, but the energy wall is real. Ideal
  * impulsive total (departure + elliptical capture) for the
  * closing Dec 2026 window is ~5,350 m/s, needing ~49,100 kg
  * declared / ~58,600 kg flown — beyond Falcon Heavy lift in
  * this model even expendable (~50,000 kg flown maximum,
  * ~5,170 m/s, all cores crash; all-core recovery caps at
  * ~37,500 kg flown, ~4,040 m/s). Flown low-thrust losses
  * add ~700-1,500 m/s over ideal in proof: the Dec 2026
  * attempt at 45,500 kg declared exhausted its fuel in the
  * departure campaign and missed Mars by ~103M km. The
  * first window whose ideal total fits expendable lift is
  * Apr 2033 (~4,720 m/s); recovery is impossible at every
  * window this decade. Dragon life support, radiation and
  * power for a ~7-month cruise are not modelled. */
 if(dest==='mars')parts.push('Mars ORBIT (not just departure) needs ~5,350 m/s total ideal in the closing Dec 2026 window (Lambert departure + elliptical capture; flown low-thrust losses add ~700-1,500 m/s): that is ~49,100 kg declared / ~58,600 kg flown, beyond Falcon Heavy lift in this model even expendable (~50,000 kg flown maximum, ~5,170 m/s, all cores crash; all-core recovery caps at ~37,500 kg flown, ~4,040 m/s). Headless attempt at 45,500 kg declared exhausted its fuel in the departure campaign and missed Mars by ~103M km — warn-and-allow, physics decides');
 if(dest==='mars')parts.push('first window whose ideal total fits expendable Heavy lift is Apr 2033 (~4,720 m/s ideal); core recovery is impossible at every Mars window this decade in this model. Guidance flies the Lambert window, perigee-burn escape, cruise corrections and elliptical capture (capture proven headless from transfer state); a full departure-to-capture flight at a liftable declaration is not proven. Dragon life support, radiation and power for a ~7-month cruise are not modelled');
 var lunarOrbitAlt=parseFloat(lcVal('lcLunarOrbit'))||0;
 if(dest==='moon'&&lunarOrbitAlt>0)parts.push(lunarOrbitAlt===100?'Circular 100 km lunar orbit (Apollo-style) is NOT the fuel-optimal capture: proven headless from parking orbit, capture + circularisation + stay needs ~52,000 kg declared (1,365 kg left in a 134x177 km orbit), and TEI from 100 km needs ~1,136 m/s more, so the round trip needs ~61,000 kg declared / ~71,000 kg flown — Falcon Heavy in this model cannot lift that to orbit (50,030 kg expendable reaches 165 km periapsis with all cores crashing; recovery reserve misses orbit entirely). Elliptical capture above is the only proven recoverable round trip; circular 100 km is warn-and-allow, physics decides':'Circular '+lunarOrbitAlt.toLocaleString('en-US')+' km lunar orbit costs far more delta-v than elliptical capture (capture + circularisation + TEI from low orbit); only the 100 km case is proven headless (~61,000 kg round-trip declaration, beyond Heavy lift in this model) — elliptical capture is the only proven recoverable round trip; warn-and-allow, physics decides');
 el.textContent=parts.join('. ')+'.';
 el.style.color=(plan.requiredDvMps>0&&plan.dvMps<plan.requiredDvMps*1.05)||lift.warn||reserveWarn?'#fca5a5':'';
}
function lcFuelDeclarationChanged(){
 var plan=lcFuelPlan(lcNumInput('lcDragonFuel',0),lcNumInput('lcPayload',12519),lcVal('lcMissionDestination'),lcVal('lcHeatShield'));
 if(launchState){launchState.declaredDragonFuel=plan.fuelKg;launchState.missionDestination=lcVal('lcMissionDestination')||'earth';launchState.heatShield=plan.shield;launchState.lunarOrbitAltKm=parseFloat(lcVal('lcLunarOrbit'))||0;}
 lcFlightCmd({dragonMassKg:plan.flownMassKg});
 lcReserveDefaultCorrection(plan);
 lcFuelPlanSync();
}
lcBind('lcDragonFuel','onchange',lcFuelDeclarationChanged);
lcBind('lcDragonFuel','oninput',lcFuelPlanSync);
lcBind('lcMissionDestination','onchange',function(){if(launchState){launchState.missionDestination=this.value;lcSetMsg('Mission destination updated: '+this.options[this.selectedIndex].textContent);}lcReserveDefaultCorrection(null);lcFuelPlanSync();
 /* Program residency: destination chosen after the pad
  * prebuild (anticipate-6 Earth-only, Moon flown) must
  * prebuild the newly chosen body while still on the pad,
  * sequenced behind capsule preload by the heavy window. */
 if(launchActive&&!(launchState&&launchState.t>=0)&&typeof prebuildDestinationAtPadIdle==='function')prebuildDestinationAtPadIdle();});
lcFuelPlanSync();
lcBind('lcTargetAlt','onchange',function(){var v=parseFloat(this.value);if(isFinite(v))lcFlightCmd({targetAltitudeM:v*1000});});
/* Package 2, item 9 — the pre-flight preview refreshes whenever a
   Return Lab choice changes (reference orbit until a flight exists). */
lcBind('lcEntryProfile','onchange',function(){lcReturnPreview();});
lcBind('lcEntryDensity','onchange',function(){lcReturnPreview();});
lcBind('lcEntryCondition','onchange',function(){lcReturnPreview();});
lcBind('lcTargetInc','onchange',function(){var v=parseFloat(this.value);if(isFinite(v))lcFlightCmd({targetInclinationDeg:v});});
lcBind('lcPayload','onchange',lcFuelDeclarationChanged);
lcBind('lcHeatShield','onchange',lcFuelDeclarationChanged);
lcBind('lcLunarOrbit','onchange',lcFuelDeclarationChanged);
lcBind('lcPayload','oninput',lcFuelPlanSync);
lcBind('lcReserve','onchange',function(){lcReserveExplicit=true;lcReserveExplicitAt=Date.now();if(launchState&&!launchState.done)launchState.reserveExplicitThisSetup=true;var v=parseFloat(this.value);if(isFinite(v))lcFlightCmd({stage1ReserveKg:v*1000});});
lcBind('lcLandDown','onchange',function(){var v=parseFloat(this.value);if(isFinite(v)&&!document.getElementById('lcFreeLanding')?.checked)lcFlightCmd({landingSiteDownrangeM:v*1000});});
lcBind('lcFreeLanding','onchange',function(){const input=document.getElementById('lcLandDown'),L=lcSurf();if(input)input.disabled=this.checked;const fallback=L?Math.hypot(L.lzPos.x-L.padPos.x,L.lzPos.z-L.padPos.z):0;lcFlightCmd({landingSiteDownrangeM:this.checked?null:lcNumInput('lcLandDown',fallback/1000)*1000});});
document.getElementById('lcExit').onclick=function(){exitLaunch(); if(isSimulationEntry()){/* Simulation home is the pad, never the observatory. */ if(surfaceActive&&currentSurf&&currentSurf.id==='earth')beginLaunchAtPad();else{if(surfaceActive)exitSurface();if(mode==='launch')enterLaunchPad();else setMode('launch');}}else{if(surfaceActive)exitSurface();setMode('solar');} if(typeof syncModesLabel==='function')syncModesLabel();};
document.getElementById('lcSound').onclick=function(){lcSoundOn=!lcSoundOn; this.textContent=lcSoundOn?'🔊':'🔇'; this.setAttribute('aria-label',lcSoundOn?'Sound on':'Sound off'); this.title=lcSoundOn?'Sound on':'Sound off'; if(!lcSoundOn)lcAudioStop(); else if(launchState)lcAudioStart()};
document.getElementById('lcSkip').onclick=function(){var st=launchState;if(st?.returnMission&&!st.returnMission.done){if(st.returnMission.skipToEvent){st.returnWorkerSkip=true;st.returnAcc=0;st.returnMission.skipToEvent();return;}const n=st.returnSnap.events.length;let g=0;while(st.returnSnap.events.length===n&&!st.returnMission.done&&g++<12000)st.returnSnap=st.returnMission.step(.5);st.returnAcc=0;return;}if(st&&st.mission&&!st.done){if(st.mission.skipToEvent){st.workerSkip=true;st.acc=0;st.mission.skipToEvent();return;}var n=st.mission.events.length,g=0;while(st.mission.events.length===n&&!st.mission.done&&g++<20000)st.snap=st.mission.step(0.1);st.t=Math.max(st.t,st.mission.t||st.t)}};
document.getElementById('lcDetails').onclick=function(){var open=document.body.classList.toggle('launch-open'); this.textContent=open?'📊 ▴':'📊 ▾'; this.setAttribute('aria-expanded',open?'true':'false')};
/* Follow framing (owner 2026-12-15, T+7:29 199 km: orange trail, no
   spacecraft): an explicit Follow choice (Crew Dragon / side booster —
   never the centre default) must keep that spacecraft framed. The
   ground camera auto-looks from the pad, where the ship is subpixel
   and assembly-culled by 199 km, and the booster view frames the
   wrong vehicle after separation. At ignition and at separation —
   never per frame, so a deliberate eye-cycle to ground mid-flight is
   respected — a contradicting view is corrected to the followed
   spacecraft. Centre follow + ground stays the default pad view. */
function lcEnsureFollowCamera(st,atSeparation){
 if(!window.UniverseLaunchCam||!st)return;
 var mode=UniverseLaunchCam.mode();
 if(st.followCore==='dragon'){
  if(mode==='booster'||(!atSeparation&&mode==='ground'))lcSelectCamera('dragon');
 }else if((st.followCore==='side-left'||st.followCore==='side-right')&&!atSeparation&&mode==='ground'){
  lcSelectCamera('booster');
 }
}
/* Package C — the camera switcher: one eye-icon button, each tap cycles
   to the next view. No text, no view name, no list. */
function lcSelectCamera(mode){
 if(!window.UniverseLaunchCam)return;
 const from=UniverseLaunchCam.mode();
 const view=mode?UniverseLaunchCam.set(mode):UniverseLaunchCam.cycle();
 window.__lcViewSwitch={from:from,to:view,at:Date.now(),sep:!!(launchState&&launchState.sep),trackS2:lcTrackS2};(window.__anticipateViewSwitches=window.__anticipateViewSwitches||[]).push(performance.now());try{anticipateSample(anticipateState());}catch(e){}
 try{window.UniverseFlightRecorder?.event('camera',{mode:view,from:from,selected:true,sep:!!(launchState&&launchState.sep)},true);}catch(e){}
 if(view==='booster')lcTrackS2=false;
 if(view==='dragon'||UniverseLaunchCam.CABIN_VIEWS.includes(view))lcTrackS2=true;
 /* After separation the Dragon is the ship: chase/orbit/top/bottom
    follow it unless the booster view was explicitly chosen. */
 if(launchState&&launchState.sep&&['chase','orbit','top','bottom'].includes(view))lcTrackS2=true;
 for(const [id,name] of [['lcCamBooster','booster'],['lcCamDragon','dragon'],['lcCamScreens','screens']])document.getElementById(id)?.setAttribute('aria-pressed',String(view===name));
 document.getElementById('lcCamWindow')?.setAttribute('aria-pressed',String(view.startsWith('window-')));
 lcUserLookT=performance.now();lookDrag=null;
}
document.getElementById('lcCamEye').onclick=()=>{const f=(typeof physicalTransfer!=='undefined')?physicalTransfer:null;if(document.body.classList.contains('mission-orbit')&&f&&f.fromLaunch){/* After handoff the eye cycles destination views: observer -> capsule chase -> cabin -> observer. */const chaseBtn=document.getElementById('physicalChase'),cabinBtn=document.getElementById('physicalDragonCabin');if(f.cabinView){f.cabinView=false;f.chase=false;f.capsuleChaseWanted=false;if(cabinBtn)cabinBtn.textContent='Inside Crew Dragon';if(chaseBtn)chaseBtn.textContent='Show original Dragon';}else if(f.chase){if(cabinBtn&&!cabinBtn.hidden)cabinBtn.click();else{f.chase=false;f.capsuleChaseWanted=false;if(chaseBtn)chaseBtn.textContent='Show original Dragon';}}else if(chaseBtn)chaseBtn.click();try{window.UniverseFlightRecorder?.event('camera',{mode:f.cabinView?'cabin':f.chase?'dragon':'observer',missionOrbit:true},true);}catch(e){}return;}lcSelectCamera();};
document.getElementById('lcCamBooster')?.addEventListener('click',()=>lcSelectCamera('booster'));
document.getElementById('lcCamDragon')?.addEventListener('click',()=>lcSelectCamera('dragon'));
document.getElementById('lcCamScreens')?.addEventListener('click',()=>lcSelectCamera('screens'));
document.getElementById('lcCamWindow')?.addEventListener('click',()=>lcSelectCamera(UniverseLaunchCam.mode()==='window-fwd'?'window-side':'window-fwd'));
function lcZoom(scale){if(!lcCamGround())UniverseLaunchCam.zoomPinch(scale);else{surfFov=Math.max(24,Math.min(90,surfFov/scale));surfCamera.fov=surfFov;surfCamera.updateProjectionMatrix();}}
document.getElementById('lcZoomIn')?.addEventListener('click',()=>lcZoom(1.25));
document.getElementById('lcZoomOut')?.addEventListener('click',()=>lcZoom(.8));
/* Flight HUD bubble: the launch HUD is collapsed to one small bubble by
   default, so the screen — and the flame — stay clear. Tapping the
   bubble opens the HUD (telemetry + controls); tapping it again
   collapses it back to the bubble. Every flight HUD, every stage,
   every mission. */
function lcHudBubbleSync(){var b=document.getElementById('launchHudBubble'); if(!b)return; var open=document.body.classList.contains('launch-hud-open'); b.textContent=open?'✕':'🎛️'; b.setAttribute('aria-expanded',open?'true':'false'); b.setAttribute('aria-label',open?'Flight data — hide HUD':'Flight data — show HUD'); b.title=open?'Hide telemetry and time controls':'Telemetry and time controls';}
document.getElementById('launchHudBubble').onclick=function(){document.body.classList.toggle('launch-hud-open'); lcHudBubbleSync();
 /* Panel view fix: re-measure immediately so --timeH stacks the status
    line below the just-opened time panel on the same frame. */
 measureLabelClearKey='';measureLabelClear();};

// Test-only: deterministic view of the actual loaded Earth scene, without an RAF render racing readback.
 if(qaMode)window.UniverseTerrainEdgeQA=()=>UniverseTerrain.auditEdges(THREE,surfCache.earth);
 if(qaMode)window.UniverseLaunchCapture=async function(view='wide',night=false,width=800,height=600){
  const L=lcSurf();if(!L?.model||!L.importedPad||!surfaceActive)throw Error('Launch assets not ready');
  qaFrozen=true;for(const o of L.siteTags||[])o.visible=false;for(const o of L.smoke||[])o.visible=false;surfCamera.near=.5;surfCamera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(width,height);surfCamera.aspect=width/height;surfCamera.fov=52;surfCamera.updateProjectionMatrix();
  const target=L.padPos.clone(),offset=new THREE.Vector3(95,45,100);target.y+=32;
  if(view==='orbit'&&L.continuous?.ready){const origin=L.continuous.origin;target.copy(origin).add(new THREE.Vector3(0,-UniverseContinuousEarth.R,0));offset.set(0,UniverseContinuousEarth.R+400000,140000);surfCamera.fov=65;surfCamera.updateProjectionMatrix();}
  if(view==='site'){target.copy(L.padPos).lerp(L.lzPos,.46);target.y=L.padDeckY+22;offset.set(185,155,195);}
  if(view==='landing'){target.copy(L.lzPos);target.y+=2;offset.set(38,62,46);}
  if(view==='road'){target.copy(L.padPos).lerp(L.lzPos,.65);target.y=L.padDeckY;offset.set(22,28,28);}
  if(view==='plan'){target.copy(L.padPos).lerp(L.lzPos,.48);target.y=L.padDeckY;offset.set(1,330,1);surfCamera.fov=55;surfCamera.updateProjectionMatrix();}
  if(view==='pad'){target.y=L.padDeckY+12;offset.set(90,75,95);}
  if(view==='engine'){target.y=L.padPos.y+3;offset.set(14,6,18);}
  if(view==='dragon'){target.y=L.padPos.y+63;offset.set(16,7,22);}
  if(view==='tower'){target.x-=14;target.y+=35;offset.set(45,20,48);}
  surfCamera.position.copy(target).add(offset);if(view==='orbit'&&L.continuous?.ready){surfCamera.position.copy(L.continuous.origin).add(new THREE.Vector3(0,400000,140000));target.copy(L.continuous.origin).add(new THREE.Vector3(100000,-50000,-100000));}surfCamera.lookAt(target);L.model.updateLighting?.(surfCamera,true);if(L.continuous?.ready)L.continuous.update(surfCamera);
  if(!night&&width>=1920){renderer.toneMappingExposure=1;}
  if(width>=1920&&window.UniverseCinematic)await UniverseCinematic.apply(THREE,renderer,surfScene,surfCache.earth,L);
  if(night){surfScene.background=new THREE.Color(0x071020);if(surfScene.fog)surfScene.fog.color.set(0x071020);surfScene.traverse(o=>{if(o.isDirectionalLight)o.intensity*=.08;else if(o.isHemisphereLight||o.isAmbientLight)o.intensity*=.25;});if(L.lunxSky)L.lunxSky.visible=false;/* FIX3 — the gradient dome goes night-dark too, or a QA night capture would show a day sky. */var _qd=surfCache.earth&&surfCache.earth.userData.sky?surfCache.earth.userData.sky.dome:null;if(_qd){_qd.material.uniforms.uNight.value=1;_qd.material.uniforms.uHalo.value=0;}}
  else if(L.lunxSky){L.lunxSky.position.copy(surfCamera.position);if(L.cinematicSky)L.lunxSky.visible=false;}
  renderSurfaceFrame();return {png:renderer.domElement.toDataURL('image/png'),info:renderer.info?.render,terrain:currentSurf?.realDem?.source||null,padBounds:new THREE.Box3().setFromObject(L.importedPad).min.toArray(),padHeight:L.importedPad.userData.height,padDeck:L.padDeckY,foundation:L.lunxRoot?.position.y,siteGrade:UniverseSiteGrade.report(L.siteGrade),foundations:L.foundationReport,landing:L.landingReport};
 };

// QA-only inspection of original V60 geometry. No substitute models.
if(qaMode)window.UniverseVehicleInspection=async function(part,view,returnState=null,options={}){
 const L=lcSurf(),T=THREE;if(!L?.lunxRoot||L.assetVariant!=='falcon-v60')throw Error('Original V60 master required');
 qaFrozen=true;L.lunxRoot.updateMatrixWorld(true);
 const booster=L.lunxRoot.getObjectByName('V26_Booster_visual_ROOT'),upper=L.lunxRoot.getObjectByName('V26_Upper_stack_visual_ROOT');
 const stage2=upper?.children.find(o=>o.name.toLowerCase().replace(/[^a-z0-9]/g,'').includes('secondstage'));
 if(!booster||!upper||!stage2)throw Error('Missing original stage assembly');
 const scene=new T.Scene();scene.background=new T.Color(part==='return'?0x111923:0x30383f);
 const camera=new T.PerspectiveCamera(38,3840/2160,.02,500);
 const meshData=[],box=new T.Box3();let sectionInfo=null,clipRange=null;const temporaryMaterials=[];
 function collect(root,exclude){
  root.traverseVisible(o=>{
   if((!o.isMesh&&!(part==='return'&&o.isPoints))||!o.geometry?.attributes?.position||o.isSkinnedMesh||(o.isInstancedMesh&&part!=='return'))return;
   let p=o,names=[];while(p){if(p===exclude)return;names.push(p.name);if(p===root)break;p=p.parent;}
   const name=names.join(' / ');if(/exhaust|flame|plume|smoke|deluge|water|particle|helper|collision|shadow plane|parachute|educational_display|illustrative_volume|avionics_exhibit|display_ring/i.test(name))return;
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
   if(o.isInstancedMesh)o.computeBoundingBox();
   const b=(o.isInstancedMesh?o.boundingBox:o.geometry.boundingBox).clone().applyMatrix4(o.matrixWorld);if(b.isEmpty()||!Number.isFinite(b.min.x+b.max.y+b.max.z))return;
   meshData.push({o,b,name});
  });
 }
 const isDragon=['dragon','interior','trunk','heatshield','dragon-hardware','capsule','return'].includes(part),isEngine=['merlin','vacuum','merlin-hardware','vacuum-hardware','merlin-single','merlin-installed','vacuum-installed'].includes(part);
 const stageTwo=['stage2','vacuum','vacuum-hardware','stage2-hardware','vacuum-installed','stage2-surface'].includes(part);
 collect(isDragon?upper:stageTwo?stage2:booster,isDragon?stage2:null);
 if(!meshData.length)throw Error('No original mesh geometry: '+part);
 for(const a of meshData)box.union(a.b);
 const whole=box.clone(),size=whole.getSize(new T.Vector3());
 let selected=meshData;
 if(isEngine){
  // Use the actual compartment and engine roots, not the broad height
  // heuristic that pulled detached display rings and skin fasteners in.
  const engineRE=stageTwo?/Falcon_m1d-vac_nozzle|Falcon_stage_two_clamps|V20_Second_Stage_Engine_Compartment/i:/Existing_engine_geometry|V20_Engine_Compartment|V20_Merlin_\d+_GIMBAL/i;
  selected=meshData.filter(a=>engineRE.test(a.name));
  if(!selected.length)throw Error('Original engine compartment missing');
  if(part==='merlin-single'){const names=selected.map(a=>a.name.match(/V20_Merlin_\d+_GIMBAL/i)?.[0]).filter(Boolean).sort();if(!names.length)throw Error('Original individual gimbal missing');selected=selected.filter(a=>a.name.includes(names[0])&&!/Ignition_Core|ENERGY_CUBE|core_cube/i.test(a.name));}
  if(part==='merlin'||part==='merlin-hardware')selected=selected.filter(a=>/V20_Merlin_\d+_GIMBAL/i.test(a.name)&&!/Ignition_Core|ENERGY_CUBE|core_cube/i.test(a.name));
  if(part==='vacuum'||part==='vacuum-hardware')selected=selected.filter(a=>/Falcon_m1d-vac_nozzle/i.test(a.name));
  if(part.endsWith('-installed')){selected=meshData;clipRange=[whole.min.y-.02,whole.min.y+size.y*(stageTwo?.48:.12)];sectionInfo={source:'original installed lower vehicle section',visualSection:true};}
 }
 if(isDragon&&part!=='interior')selected=selected.filter(a=>! /Astronaut/i.test(a.name)&&(!/DragonCabin_Interior/i.test(a.name)||(part==='return'&&/V60_return_fragment_/i.test(a.name))));
 if(part==='return')selected=selected.filter(a=>/Falcon9Crew_DragonExterior/i.test(a.name));
 const detailFilters={'dragon-hardware':/Side_hatch|Nose_cone|Dragon_capsule_surface|Crew_adapter_join/i,'grid-fins':/grid.?fin/i,'landing-legs':/landing.?leg|leg_\d+_hinge/i,'stage2-hardware':/V20_Second_Stage_Internal_System|V20_Second_Stage_Engine_Compartment|Existing_hardware/i,'merlin-hardware':/V20_Merlin_\d+_GIMBAL/i,'vacuum-hardware':/Falcon_m1d-vac_nozzle/i};
 if(detailFilters[part]){selected=selected.filter(a=>detailFilters[part].test(a.name));if(!selected.length)throw Error('No original named detail meshes: '+part);}
 if(['trunk','capsule','heatshield'].includes(part)){
  const section=UniverseVehicleDetail.dragonSection(T,upper);
  if(!section)throw Error('No original Dragon exterior section geometry');
  const globalY=new T.Vector3(0,section.y,0).applyMatrix4(section.frame).y;
  // Use a horizontal visual section only when the model is in its upright
  // inspection pose. Never present the merged underside as a verified TPS.
  const axis=new T.Vector3(0,1,0).transformDirection(section.frame);
  if(Math.abs(axis.y)<.98)throw Error('Dragon inspection requires upright pose');
  const outer=selected.filter(a=>/Falcon9Crew_DragonExterior|V13_visual_junction_trim/i.test(a.name));
  const ob=new T.Box3();for(const a of outer)ob.union(a.b);
  if(ob.isEmpty()||globalY<=ob.min.y||globalY>=ob.max.y)throw Error('Invalid Dragon section boundary');
  selected=outer;
  clipRange=part==='trunk'?[ob.min.y-.02,globalY]:[globalY,ob.max.y+.02];
  const shields=outer.filter(a=>/heat.?shield|ablator|pica/i.test(a.name));
  if(part==='heatshield'&&!shields.length)throw Error('No original or successfully fitted cosmetic underside mesh');
  if(part==='heatshield'){selected=shields;clipRange=null;}
  sectionInfo={source:section.source,worldY:globalY,visualSection:true,heatshieldVerified:false,cosmeticHeatshield:shields.some(a=>a.o.userData.v60Finish?.cosmetic),description:part==='heatshield'?'Capsule underside with source-fitted visual ablator, not engineering-verified hardware':part==='trunk'?'Lower merged Dragon exterior':'Upper merged Dragon exterior'};
 }
 if(['stage1-lower','stage1-mid','stage1-upper','stage1-surface','stage2-surface'].includes(part)){
  const h=whole.max.y-whole.min.y,range=part==='stage1-surface'?[.42,.53]:part==='stage2-surface'?[.55,.83]:part==='stage1-lower'?[0,.28]:part==='stage1-mid'?[.26,.70]:[.68,1];
  clipRange=[whole.min.y+h*range[0]-.01,whole.min.y+h*range[1]+.01];
  sectionInfo={source:'original vehicle geometry',visualSection:true,range};
 }
 if(part==='interior'){
  selected=meshData.filter(a=>/DragonCabin_Interior/i.test(a.name));
  // Explicitly use the original cabin hierarchy, never the capsule exterior.
  // For cutaways omit the liner, deck and pressure shell that obscure the furnishings.
  if(['top','bottom','quarter'].includes(view))selected=selected.filter(a=>! /Segmented_curved_cabin_liner|Cabin_deck|pressure.shell|cabin.shell|cabin.wall|V34_liner_/i.test(a.name));
  if(!selected.length)return {unavailable:'No identifiable interior meshes in the original V60 Dragon hierarchy',inventory:meshData.map(a=>a.name).slice(0,500)};
 }
 box.makeEmpty();
 if(clipRange)selected=selected.filter(a=>a.b.max.y>=clipRange[0]&&a.b.min.y<=clipRange[1]);
 for(const a of selected){
  const bounds=a.b.clone();if(clipRange){bounds.min.y=Math.max(bounds.min.y,clipRange[0]);bounds.max.y=Math.min(bounds.max.y,clipRange[1]);}if(!a.o.isPoints)box.union(bounds);
  // Reuse original geometry and materials; preserve complete world transforms.
  let material=a.o.material;
  if(clipRange){const cloneMaterial=original=>{const m=original.clone();m.onBeforeCompile=original.onBeforeCompile;m.customProgramCacheKey=original.customProgramCacheKey;m.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),-clipRange[0]),new T.Plane(new T.Vector3(0,-1,0),clipRange[1])];m.clipShadows=true;m.needsUpdate=true;temporaryMaterials.push(m);return m;};material=Array.isArray(material)?material.map(cloneMaterial):cloneMaterial(material);}
  const m=a.o.isPoints?new T.Points(a.o.geometry,material):a.o.isInstancedMesh?new T.InstancedMesh(a.o.geometry,material,a.o.count):new T.Mesh(a.o.geometry,material);if(a.o.isInstancedMesh){m.instanceMatrix.copy(a.o.instanceMatrix);m.instanceMatrix.needsUpdate=true;if(a.o.instanceColor){m.instanceColor=a.o.instanceColor.clone();m.instanceColor.needsUpdate=true;}}m.name=a.o.name;m.renderOrder=a.o.renderOrder;m.matrixAutoUpdate=false;m.matrix.copy(a.o.matrixWorld);m.frustumCulled=false;m.castShadow=a.o.castShadow!==false&&!a.o.material.transparent;m.receiveShadow=true;scene.add(m);
 }
 if(box.isEmpty())throw Error('Empty inspection bounds: '+part);
 if(options.fixedBounds){box.min.fromArray(options.fixedBounds[0]);box.max.fromArray(options.fixedBounds[1]);}
 const captureBounds=[box.min.toArray(),box.max.toArray()];
 const c=box.getCenter(new T.Vector3()),s=box.getSize(new T.Vector3());
 const axes={front:[0,0,1],rear:[0,0,-1],left:[-1,0,0],right:[1,0,0],top:[0,1,0],bottom:[0,-1,0],quarter:[1,.42,1]};
 const d=new T.Vector3(...(part==='return'&&view==='quarter'?[1,-.18,1]:part==='trunk'&&view==='quarter'?[1,.22,-1]:part==='heatshield'?(view==='bottom'?[0,-1,0]:view==='front'?[0,-1,.45]:[.45,-1,.45]):(axes[view]||axes.quarter))).normalize();
 camera.up.set(0,1,0);if(Math.abs(d.y)>.95)camera.up.set(0,0,view==='top'?-1:1);
 // Fit the complete subject into the native landscape frame, including axial views.
 const vertical=Math.tan(camera.fov*Math.PI/360),horizontal=vertical*camera.aspect;
 // Fit projected extents instead of the entire bounding sphere, so axial
 // engine and stage views are no longer tiny in a 4K frame.
 const up=camera.up.clone(),right=new T.Vector3().crossVectors(up,d).normalize(),vup=new T.Vector3().crossVectors(d,right).normalize();
 let dist=.1;
 for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
  const v=new T.Vector3(x,y,z).sub(c);
  dist=Math.max(dist,v.dot(d)+Math.max(Math.abs(v.dot(right))/horizontal,Math.abs(v.dot(vup))/vertical)*1.12);
 }
 camera.position.copy(c).addScaledVector(d,dist);
 if(part==='dragon'&&view==='top')camera.position.copy(c).addScaledVector(d,dist*.90);
 if(part==='grid-fins'&&view==='quarter'){camera.position.copy(c).addScaledVector(new T.Vector3(1,.70,1).normalize(),dist*1.08);}
 if(part==='interior'){
  // Interior cutaway: remove exterior meshes, inspect only actually named cabin components.
  // Six views are of the exposed original cabin, not an invented enclosed cockpit.
  camera.fov=70;camera.near=.015;
  if(!['top','bottom','quarter'].includes(view)){
   // Four actual inside-cabin viewpoints. Anchor them to original seats
   // and instrument console rather than exterior dimensions.
   const boundsFor=re=>{const b=new T.Box3();for(const a of meshData)if(re.test(a.name))b.union(a.b);return b;};
   const cabin=boundsFor(/DragonCabin_Interior/i),consoleBox=boundsFor(/Flight_display_console/i),seatBox=boundsFor(/Four_independent_seat_assemblies/i);
   const cc=cabin.getCenter(new T.Vector3()),cs=cabin.getSize(new T.Vector3()),fc=consoleBox.isEmpty()?cc.clone():consoleBox.getCenter(new T.Vector3()),sc=seatBox.isEmpty()?cc.clone():seatBox.getCenter(new T.Vector3());
   const forward=fc.clone().sub(sc);forward.y=0;if(forward.length()<.05)forward.set(0,0,1);forward.normalize();
   const lateral=new T.Vector3().crossVectors(forward,new T.Vector3(0,1,0)).normalize();
   const middle=sc.clone().lerp(fc,.48);middle.y=Math.max(cabin.min.y+.65,Math.min(cabin.max.y-.65,middle.y+.48));
   const v= view==='front'?forward.clone().negate():view==='rear'?forward.clone():view==='left'?lateral.clone().negate():lateral.clone();
   camera.position.copy(middle).addScaledVector(v,Math.min(.8,cs.x*.25,cs.z*.25));
   c.copy(view==='front'?fc:view==='rear'?sc:middle.clone().addScaledVector(v,-.8));
   if(view==='left'||view==='right')c.y-=.16;
   scene.add(new T.PointLight(0xe7efff,18,7,2));scene.children[scene.children.length-1].position.copy(middle).add(new T.Vector3(0,.6,0));
  }else{
   camera.fov=38;
  }
  camera.updateProjectionMatrix();
 }
 camera.lookAt(c);camera.updateProjectionMatrix();
 if(window.UniverseCinematic)await UniverseCinematic.apply(T,renderer,surfScene,surfCache.earth,L);
 scene.environment=surfScene.environment;scene.environmentIntensity=part==='return'?.34:part==='capsule'||part==='dragon'?.58:.32;
 if(part==='return'&&returnState?.glow>.01&&returnState.failure!=='thermal-breakup'){const l=new T.PointLight(0xff6420,returnState.glow**2*22,Math.max(5,s.length()),2);l.position.copy(c).add(new T.Vector3(0,-s.y*.28,0));scene.add(l);}
 scene.add(new T.HemisphereLight(0xe4edf8,0x7c7165,part==='capsule'||part==='dragon'?.52:.38));
 const oldShadow=renderer.shadowMap?.enabled,oldType=renderer.shadowMap?.type,oldExposure=renderer.toneMappingExposure,oldClipping=renderer.localClippingEnabled;
 if(clipRange)renderer.localClippingEnabled=true;
 if(renderer.shadowMap){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;}
 const radius=Math.max(.4,s.length()*.58),lights=[];
 const lighting=[[1,2,2,1.9,true],[-2,.7,-1,.85,true],[0,-2,1,part==='heatshield'?2.1:.60,false]];
 // Broad rear-side rim and gentle camera-side fill reveal the original
 // black shell without changing its PBR base color or LUNX decal.
 if(['capsule','dragon','return'].includes(part)){lighting.push([-.7,1.3,-2,1.25,false],[.4,.6,2,.42,false]);}
 for(const [x,y,z,i,shadow] of lighting){
  const light=new T.DirectionalLight(x<0?0xe3edff:0xfff6e9,i);light.position.copy(c).add(new T.Vector3(x,y,z).normalize().multiplyScalar(radius*3));light.target.position.copy(c);scene.add(light,light.target);
  if(shadow&&renderer.shadowMap){light.castShadow=true;light.shadow.mapSize.set(options.motion?1024:2048,options.motion?1024:2048);Object.assign(light.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.01,far:radius*6});light.shadow.camera.updateProjectionMatrix();light.shadow.normalBias=radius*.0007;light.shadow.bias=-.00003;light.shadow.radius=4;}
  lights.push(light);
 }
 const width=options.motion?1280:3840,height=options.motion?720:2160;
 renderer.setPixelRatio(1);renderer.setSize(width,height);renderer.toneMappingExposure=.96;
 let png,subjectMask=null,solarMask=null;
 try{
  // Sample broad source positions on the actual renderer to soften
  // inspection highlights and hard shadow boundaries. Native resolution.
  const samples=options.motion?[[0,0]]:[[-.14,.10],[.14,.10],[0,-.14]],originals=lights.map(l=>l.position.clone()),acc=document.createElement('canvas');acc.width=width;acc.height=height;const ctx=acc.getContext('2d',{alpha:false});
  for(let j=0;j<samples.length;j++){
   for(let k=0;k<lights.length;k++){const [a,b]=samples[j];lights[k].position.copy(originals[k]).addScaledVector(right,radius*a*(k===1?-1:1)).addScaledVector(vup,radius*b);if(lights[k].shadow)lights[k].shadow.needsUpdate=true;}
   renderer.render(scene,camera);ctx.globalAlpha=1/(j+1);ctx.drawImage(renderer.domElement,0,0,width,height);
  }
  ctx.globalAlpha=1;png=acc.toDataURL('image/png');for(let k=0;k<lights.length;k++)lights[k].position.copy(originals[k]);
  // Independently test actual visible solar tiles in the same depth-tested
  // frame. Counting created geometry alone does not prove it is visible.
  if(options.motion)return {png,captureBounds};
  if(part==='trunk'){
   const saved=[],prior=scene.background,white=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:T.DoubleSide}),black=new T.MeshBasicMaterial({color:0x000000,toneMapped:false,side:T.DoubleSide});
   if(clipRange){for(const m of [white,black])m.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),-clipRange[0]),new T.Plane(new T.Vector3(0,-1,0),clipRange[1])];}
   try{scene.background=new T.Color(0);scene.traverse(o=>{if(o.isMesh){saved.push([o,o.material]);o.material=/V60_visual_trunk_photovoltaic_tiles/.test(o.name)?white:black;}});renderer.render(scene,camera);solarMask=renderer.domElement.toDataURL('image/png');}
   finally{for(const [o,m] of saved)o.material=m;scene.background=prior;white.dispose();black.dispose();}
  }
  // Render a real silhouette with the same clipping and depth tests. QA
  // uses subject pixels, not background contrast, for slender assemblies.
  const saved=[],oldBg=scene.background,mask=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:T.DoubleSide});
  if(clipRange){mask.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),-clipRange[0]),new T.Plane(new T.Vector3(0,-1,0),clipRange[1])];mask.needsUpdate=true;}
  try{scene.background=new T.Color(0);scene.traverse(o=>{if(o.isMesh){saved.push([o,o.material]);o.material=mask;}});renderer.render(scene,camera);subjectMask=renderer.domElement.toDataURL('image/png');}
  finally{for(const [o,m] of saved)o.material=m;scene.background=oldBg;mask.dispose();}
 }
 finally{for(const m of temporaryMaterials)m.dispose();renderer.localClippingEnabled=oldClipping;renderer.toneMappingExposure=oldExposure;if(renderer.shadowMap){renderer.shadowMap.enabled=oldShadow;renderer.shadowMap.type=oldType;}for(const light of lights)light.shadow?.dispose?.();}
 const report=L.model.detailReport||{},detailReport={...report,inventory:undefined};
 const selectionFinish={};for(const a of selected){const k=a.o.userData.v60Finish?.kind;if(k)selectionFinish[k]=(selectionFinish[k]||0)+1;}
 return {png,subjectMask,solarMask,sectionInfo,captureBounds,lightingSamples:3,part,view,meshes:selected.length,bounds:s.toArray(),source:L.assetVariant,detailReport,selectionFinish,inventory:selected.map(a=>a.name).slice(0,1000)};
};

if(qaMode){
 let returnProofStates=null,returnMotionStates=null,motionBounds=null;
 window.UniverseReturnProof=async function(view){
  const L=lcSurf(),D=UniverseDragonReturn,vis=L?.model?.returnVisual;if(!vis)throw Error('Original capsule return visual adapter missing');
  if(!returnProofStates){
   const r=D.R+200000,initial={position:[r,0,0],velocity:[0,Math.sqrt(D.MU/r),0]},m=D.create(initial);
   let s=m.snapshot(),clean=s,early=null,peak=s,late=null;
   for(let i=0;i<40000&&!m.done;i++){s=m.step(.5);if(!early&&s.stain>.12&&s.glow>.2)early=s;if(s.heatWm2>peak.heatWm2)peak=s;if(!late&&s.stain>.65&&s.glow<.12)late=s;}
   if(!early||!late||s.phase!=='sea-level-contact')throw Error('Nominal solver proof milestones missing');
   const f=D.create(initial,{condition:'fragile'});let fail=f.snapshot(),onset=null,history=[];for(let i=0;i<180000&&!f.done;i++){fail=f.step(.125);history.push(fail);if(history.length>80)history.shift();if(!onset&&fail.failure==='thermal-breakup'&&fail.t-fail.failedAt>=1)onset=fail;}returnMotionStates=history.slice();
   if(!onset||fail.failure!=='thermal-breakup')throw Error('Failure solver proof milestones missing');
   returnProofStates={clean,early,peak,late,cooled:s,underside:s,'failure-onset':onset,breakup:fail};
  }
  const thermal=returnProofStates[view];if(!thermal)throw Error('Unknown return proof view');
  qaFrozen=true;vis.reset();const visualReport=vis.set(thermal);L.lunxRoot.updateMatrixWorld(true);
  try{const result=await window.UniverseVehicleInspection('return',view==='underside'?'bottom':'quarter',thermal);return {...result,thermal,visualReport,proofView:view};}
  finally{vis.reset();L.lunxRoot.updateMatrixWorld(true);}
 };
 window.UniverseReturnMotionProof=async function(index){
  if(!returnMotionStates)await window.UniverseReturnProof('breakup');
  const L=lcSurf(),vis=L.model.returnVisual;
  if(!motionBounds){const bounds=new THREE.Box3();for(const state of [returnMotionStates[0],returnMotionStates.at(-1)]){vis.reset();vis.set(state);L.lunxRoot.updateMatrixWorld(true);try{const b=(await window.UniverseVehicleInspection('return','quarter',state,{motion:true})).captureBounds;bounds.union(new THREE.Box3(new THREE.Vector3().fromArray(b[0]),new THREE.Vector3().fromArray(b[1])));}finally{vis.reset();}}motionBounds=[bounds.min.toArray(),bounds.max.toArray()];}
  if(index>=returnMotionStates.length)return {done:true,frames:returnMotionStates.length};
  const thermal=returnMotionStates[index];vis.reset();const visualReport=vis.set(thermal);L.lunxRoot.updateMatrixWorld(true);
  try{const result=await window.UniverseVehicleInspection('return','quarter',thermal,{motion:true,fixedBounds:motionBounds});return {png:result.png,visualReport,t:thermal.t,failedAt:thermal.failedAt,frames:returnMotionStates.length};}finally{vis.reset();L.lunxRoot.updateMatrixWorld(true);}
 };
}
if(qaMode)window.UniverseCabinCapture=async function(view){const L=lcSurf();if(!L?.model||L.assetVariant!=='falcon-v60')throw Error('Original V60 master required');qaFrozen=true;if(window.UniverseCinematic)await UniverseCinematic.apply(THREE,renderer,surfScene,surfCache.earth,L);L.model.restoreInspectionDetail?.();return UniverseCabinHero.capture(THREE,renderer,surfScene,L,view);};
// Read-only simulation snapshot for regression checks and diagnostics.
 // Actual on-device foreground render-loop benchmark. No simulated FPS,
 // user-agent spoofing or desktop emulation represented as iPhone results.
 var deviceBenchmark=null,lastDeviceBenchmark=null;
 function benchmarkContext(){const s=launchState?.snap,L=lcSurf();return {surface:currentSurf?.id||null,launch:launchActive,phase:s?.phase|| (launchState?'countdown':launchActive?'pad':'other'),clock:launchState?.t??null,physicsTime:s?.t??null,camera:window.UniverseLaunchCam?.mode?.()||null,asset:L?.assetVariant||null,assetMode:L?.assetMode||null,gpuFallback:L?.gpuFallback||null,frameGate:launchFrameGate?.report()||null,quality:window.UniverseRuntime?.quality()?.name||null};}
 // One-time inventory after benchmarking. This is a geometric estimate,
 // not renderer draw statistics: group ranges, visibility and frustum count,
 // but shadow/transmission/driver passes can add work.
 function surfaceWorkloadInventory(){
  const L=lcSurf();if(!L||!surfCamera)return null;
  surfCamera.updateMatrixWorld();const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(surfCamera.projectionMatrix,surfCamera.matrixWorldInverse),surfCamera.coordinateSystem);
  const roots=new Map([[L.importedPad,'imported pad'],[L.lunxRoot,'original V60'],[L.siteGrade?.realism?.layer,'site detail']].filter(([o])=>o));
  const categories={},largest=[];
  function visit(o,label){
   if(!o.visible)return;label=roots.get(o)||label;
   if(o.name==='V26_Booster_visual_ROOT')label='booster';
   else if(o.name==='V26_Upper_stack_visual_ROOT')label='upper and Dragon';
   if(o.isMesh&&o.geometry&&o.layers.test(surfCamera.layers)&&(!o.frustumCulled||frustum.intersectsObject(o))){
    const g=o.geometry,available=g.index?.count??g.attributes.position?.count??0,range=g.drawRange||{start:0,count:Infinity},instances=o.isInstancedMesh?o.count:1;
    const count=Math.max(0,Math.min(available-range.start,range.count));
    const tris=Math.floor(count/3)*instances;
    if(tris>0){const rec=categories[label]||(categories[label]={meshes:0,triangles:0});rec.meshes++;rec.triangles+=tris;largest.push({name:o.name||'(unnamed)',category:label,triangles:tris,instances});}
   }
   for(const c of o.children)visit(c,label);
  }
  visit(surfScene,'other surface');return {categories,largest:largest.sort((a,b)=>b.triangles-a.triangles).slice(0,15),estimated:true};
 }
 function sampleDeviceBenchmark(now){
  const b=deviceBenchmark;if(!b)return;
  if(document.hidden||lcSurf()?.assetLoading){b.cancel('Keep the simulator visible and finish loading first.');return;}
  if(b.last!==null){const dt=now-b.last;if(dt>0){b.intervals.push(dt);const phase=launchState?.snap?.phase||(launchState?'countdown':'pad');const p=b.phases[phase]||(b.phases[phase]={frames:0,elapsedMs:0,maxFrameMs:0,triangles:0,calls:0});p.frames++;p.elapsedMs+=dt;p.maxFrameMs=Math.max(p.maxFrameMs,dt);p.triangles+=lastSurfaceRenderStats?.triangles||0;p.calls+=lastSurfaceRenderStats?.calls||0;}}else b.firstFrameLatencyMs=now-b.start;
  b.last=now;
  if(now-b.start>=b.duration&&b.intervals.length>=3)b.finish(now);
 }
 window.UniverseMeasureFPS=function(seconds=15){
  if(qaMode||document.hidden||!launchActive||!lcSurf()?.model||lcSurf()?.assetLoading)return Promise.reject(Error('Open the original V60 simulation before benchmarking.'));
  if(deviceBenchmark)return Promise.reject(Error('Benchmark already running'));
  /* Optional duration in seconds (default 15, UI button unchanged);
     cap is 300 so a full 5-minute benchmark is actually possible via
     UniverseMeasureFPS(300). Per-phase samples are in phaseSamples. */
  const duration=Math.max(5,Math.min(300,Number(seconds)||15))*1000;
  return new Promise((resolve,reject)=>{
   const b={start:performance.now(),last:null,firstFrameLatencyMs:null,intervals:[],phases:Object.create(null),duration,initial:benchmarkContext(),cancel(message){clearTimeout(b.watchdog);deviceBenchmark=null;reject(Error(message));},finish(now){
    clearTimeout(b.watchdog);
    deviceBenchmark=null;const t=b.intervals.slice().sort((a,c)=>a-c),total=t.reduce((a,c)=>a+c,0);
    if(!t.length||!total){reject(Error('No rendered frames'));return;}
    const end=benchmarkContext(),percentile=p=>t[Math.min(t.length-1,Math.ceil(t.length*p)-1)];
    lastDeviceBenchmark={fps:t.length*1000/total,medianFrameMs:percentile(.5),p95FrameMs:percentile(.95),p99FrameMs:percentile(.99),frames:t.length,firstFrameLatencyMs:b.firstFrameLatencyMs,elapsedMs:now-b.start,initial:b.initial,end,phaseSamples:Object.fromEntries(Object.entries(b.phases).map(([phase,p])=>[phase,{frames:p.frames,fps:p.frames*1000/p.elapsedMs,maxFrameMs:p.maxFrameMs,meanTriangles:p.triangles/p.frames,meanDrawCalls:p.calls/p.frames}])),gpuQueueSkippedFrames:(end.frameGate?.skipped||0)-(b.initial.frameGate?.skipped||0),device:{userAgent:navigator.userAgent,platform:navigator.platform,screen:[screen.width,screen.height],devicePixelRatio:devicePixelRatio},renderer:renderer.isWebGPURenderer?'webgpu':'webgl',resolution:[renderer.domElement.width,renderer.domElement.height],asset:lcSurf()?.assetVariant||null,renderBudget:lcSurf()?.model?.renderBudget?.()||null,renderResolutionScale:displayGovernor?.get().scale||1,rendererMemory:renderer.info?.memory?{...renderer.info.memory}:null,surfaceRender:lastSurfaceRenderStats,workload:surfaceWorkloadInventory(),padBatchStats:lcSurf()?.padBatchStats||null,vehicleBatch:lcSurf()?.vehicleBatch?.report()||null,vehicleLOD:lcSurf()?.vehicleLOD?.report()||null,note:'Measured foreground render-loop completion rate; not GPU-only frame time.'};
    resolve(lastDeviceBenchmark);
   }};
   deviceBenchmark=b;
   b.watchdog=setTimeout(()=>{if(deviceBenchmark===b)b.cancel('No completed rendering interval before benchmark timeout');},duration+120000);
  });
 };
 function installDeviceBenchmarkUI(){
  const btn=document.getElementById('lcBenchmark'),status=document.getElementById('lcBenchmarkStatus'),copy=document.getElementById('lcBenchmarkCopy');if(!btn||!status||!copy)return;
  btn.onclick=async()=>{btn.disabled=true;copy.hidden=true;status.textContent='Measuring 15 seconds of actual rendering…';try{const m=await window.UniverseMeasureFPS(15);status.textContent=m.fps.toFixed(1)+' FPS · p95 '+m.p95FrameMs.toFixed(1)+' ms · '+m.renderer+' · '+m.resolution.join('×');copy.hidden=false;}catch(e){status.textContent=e.message;}finally{btn.disabled=false;}};
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(lastDeviceBenchmark,null,2));status.textContent+=' · report copied';}catch(e){status.textContent+=' · clipboard unavailable';}};
 }
 installDeviceBenchmarkUI();
 // Dedicated native startup QA captures exactly one frame after loading.
 // This is not a substitute scene or a separate camera.
 if(new URLSearchParams(location.search).get('startupqa')==='1'){
  window.UniverseFreezeStartupQA=function(){qaFrozen=true;if(assetParityEpoch!==null){simMs=assetParityEpoch;updatePositions();syncClockUI();}};
  // Render the same production scene three times, in a single synchronous
  // task, with no physics, LOD, camera or live lighting updates between images.
  window.UniverseVehicleBatchComparisonQA=function(){
   const L=lcSurf();if(!launchActive||!L?.model||L.assetLoading||renderer.isWebGPURenderer)throw Error('Original WebGL launch scene required');
   qaFrozen=true;updateSurface(0);updateLaunch(0);updateSiteTags();
   const url=new URL(location.href),originalURL=url.href;
   const pos=surfCamera.position.clone(),rot=surfCamera.quaternion.clone(),fov=surfCamera.fov;
   const target=L.padPos.clone().add(new THREE.Vector3(0,32,0));
   try{
    surfCamera.position.copy(target).add(new THREE.Vector3(95,45,100));surfCamera.lookAt(target);surfCamera.fov=52;surfCamera.updateProjectionMatrix();surfCamera.updateMatrixWorld(true);
    L.model.updateLighting?.(surfCamera,true);
    url.searchParams.set('vehiclebatch','0');history.replaceState(history.state,'',url);renderSurfaceFrame(true);
    const captures=[];
    for(const enabled of [false,true,false]){
     url.searchParams.set('vehiclebatch',enabled?'1':'0');history.replaceState(history.state,'',url);
     renderSurfaceFrame(true);
     captures.push({png:renderer.domElement.toDataURL('image/png'),status:UniverseStatus(),width:renderer.domElement.width,height:renderer.domElement.height,batch:enabled?L.vehicleBatch?.report()||null:null});
    }
    return captures;
   }finally{
    history.replaceState(history.state,'',originalURL);surfCamera.position.copy(pos);surfCamera.quaternion.copy(rot);surfCamera.fov=fov;surfCamera.updateProjectionMatrix();surfCamera.updateMatrixWorld(true);
   }
  };
  // Actual native renderer acceptance: generate derived indices using the
  // worker, then hold the production scene fixed for A/B/A comparison.
  window.UniverseVehicleLODComparisonQA=async function(){
   const L=lcSurf();if(!launchActive||!L?.model||L.assetLoading||renderer.isWebGPURenderer)throw Error('Original WebGL launch scene required');
   qaFrozen=true;updateSurface(0);updateLaunch(0);updateSiteTags();
   const url=new URL(location.href),originalURL=url.href;
   const pos=surfCamera.position.clone(),rot=surfCamera.quaternion.clone(),fov=surfCamera.fov,mask=surfCamera.layers.mask;
   const quality=SETTINGS.quality;
   const target=L.padPos.clone().add(new THREE.Vector3(0,32,0));
   const originals=new Map();L.lunxRoot.traverse(o=>{if(o.isMesh)originals.set(o,o.geometry);});
   try{
    SETTINGS.quality='auto';surfCamera.position.copy(target).add(new THREE.Vector3(95,45,100));surfCamera.lookAt(target);surfCamera.fov=52;surfCamera.layers.set(0);surfCamera.updateProjectionMatrix();surfCamera.updateMatrixWorld(true);
    L.model.updateLighting?.(surfCamera,true);
    url.searchParams.set('vehiclebatch','0');url.searchParams.set('vehiclelod','0');history.replaceState(history.state,'',url);
    L.vehicleLOD?.dispose();L.vehicleLOD=UniverseSceneryLOD.createVehicle(THREE,L.lunxRoot,!!window.UniverseRuntime?.report().mobile,()=>Object.values(L.model?.heavy?.cores?.()||{}).map(c=>c.root).filter(Boolean));L.vehicleLODFailed=false;
    const started=performance.now();let prep;
    do{
     try{L.vehicleLOD.prepare(surfCamera,renderer.domElement.height,'auto');prep=L.vehicleLOD.report();}finally{L.vehicleLOD.restore();}
     if(prep.unavailable||(!prep.pending&&(prep.queuedCandidates===0||prep.bytes>=prep.maxBytes)))break;
     await new Promise(resolve=>setTimeout(resolve,150));
    }while(performance.now()-started<30000);
    const warmup={...prep,elapsedMs:performance.now()-started};
    renderSurfaceFrame(true,true);
    const captures=[];
    for(const enabled of [false,true,false]){
     url.searchParams.set('vehiclelod',enabled?'1':'0');history.replaceState(history.state,'',url);
     renderSurfaceFrame(true,true);
     captures.push({png:renderer.domElement.toDataURL('image/png'),status:UniverseStatus(),width:renderer.domElement.width,height:renderer.domElement.height,lod:enabled?L.vehicleLOD?.report()||null:null});
    }
    return {captures,warmup,originalsRestored:[...originals].every(([o,g])=>o.geometry===g)};
   }finally{
    L.vehicleLOD?.restore();L.vehicleLOD?.dispose();L.vehicleLOD=null;L.vehicleLODFailed=false;SETTINGS.quality=quality;
    history.replaceState(history.state,'',originalURL);surfCamera.position.copy(pos);surfCamera.quaternion.copy(rot);surfCamera.fov=fov;surfCamera.layers.mask=mask;surfCamera.updateProjectionMatrix();surfCamera.updateMatrixWorld(true);
   }
  };
  // Cross-package native visual comparison. Fixed simulation time comes
  // from the QA browser; no substitute model, camera scene or lighting.
  window.UniverseAssetParityFrameQA=function(view='wide'){
   const L=lcSurf();if(!launchActive||!L?.model||L.assetLoading||renderer.isWebGPURenderer)throw Error('Assembled WebGL launch scene required');
   qaFrozen=true;if(assetParityEpoch===null)throw Error('Fixed parity epoch required');simMs=assetParityEpoch;updatePositions();updateSurface(0);updateLaunch(0);updateSiteTags();
   const pos=surfCamera.position.clone(),rot=surfCamera.quaternion.clone(),fov=surfCamera.fov;
   const views={wide:[32,95,45,100],engine:[3,14,6,18],dragon:[63,16,7,22]};
   if(!Object.hasOwn(views,view))throw Error('Invalid parity view');
   const [height,x,y,z]=views[view],target=L.padPos.clone().add(new THREE.Vector3(0,height,0));
   try{
    surfCamera.position.copy(target).add(new THREE.Vector3(x,y,z));surfCamera.lookAt(target);surfCamera.fov=52;surfCamera.updateProjectionMatrix();surfCamera.updateMatrixWorld(true);
    L.model.updateLighting?.(surfCamera,true);
    renderSurfaceFrame(true);renderSurfaceFrame(true);
    return {png:renderer.domElement.toDataURL('image/png'),width:renderer.domElement.width,height:renderer.domElement.height,view,date:new Date(simMs).toISOString(),camera:surfCamera.position.toArray(),orientation:surfCamera.quaternion.toArray(),mode:L.assetMode,render:lastSurfaceRenderStats};
   }finally{surfCamera.position.copy(pos);surfCamera.quaternion.copy(rot);surfCamera.fov=fov;surfCamera.updateProjectionMatrix();surfCamera.updateMatrixWorld(true);}
  };
  window.UniverseStartupFrameQA=async function(){
   if(!launchActive||!lcSurf()?.model||lcSurf().assetLoading)throw Error('Original launch scene not ready');
   qaFrozen=true;updateSurface(0);updateLaunch(0);updateSiteTags();
   renderSurfaceFrame();
   if(renderer.isWebGPURenderer&&renderer.backend?.device?.queue)await renderer.backend.device.queue.onSubmittedWorkDone();
   const png=renderer.domElement.toDataURL('image/png');finishLaunchFirstFrame(lcSurf());return {png,status:UniverseStatus(),width:renderer.domElement.width,height:renderer.domElement.height};
  };
 }
 window.UniverseStatus=function(){var L=lcSurf(),s=flight.physical;return {runtimeBudget:window.UniverseRuntime?.report()||null,ephemeris:window.UniverseEphemeris?.report?.()||null,flightWorker:launchState?.mission?.report?.()||null,returnWorker:launchState?.returnMission?.report?.()||null,renderResolution:{scale:displayGovernor?.get().scale||1,pixelRatio:renderer.getPixelRatio(),width:renderer.domElement.width,height:renderer.domElement.height},shaderWarmup:L?.effectWarmup?.report()||null,shadowRefresh:L?.liveSiteLighting?.shadowCadence?.report()||null,hiddenObservatoryFrames,surfaceRender:launchActive?lastSurfaceRenderStats:null,vehicleLOD:L?.vehicleLOD?.report()||null,resourceResidency:{earth:L?.continuous?.residency?.()||null,fluid:L?.fx?{pad:!!L.fx.pad,land:!!L.fx.land,allocations:L.fx.allocations,releases:L.fx.releases,domains:[L.fx.pad,L.fx.land].filter(Boolean).map(v=>({grid:v.n,backend:v.cpuWorker?'cpu-worker':v.cpu?'cpu-main':'gpu',readbackBytes:v.readbackBytes||0,readbackSteps:v.readbackSteps||0,densitySupport:v.densitySupport||null}))}:null,idleEffects:L?{flame:!!L.flame?.visible,flame2:!!L.flame2?.visible,smoke:!!L.smokeCloud?.visible,landingSmoke:!!L.smokeCloudLZ?.visible,deluge:!!L.deluge?.visible,legacyOpacity:Math.max(0,...(L.smoke||[]).map(s=>s.material.opacity))}:null},clock:{paused,speed,profile:clockProfile,direction:dirSign,renderedFrames,earth:planetRecs.earth.tiltG.position.toArray(),earthSpin:planetRecs.earth.mesh.rotation.y,camera:camera.position.toArray()},renderer:window.UniverseGPU?(UniverseGPU.deviceLost?'webgpu-lost':'webgpu'):'webgl',surface:currentSurf?.id||null,terrain:currentSurf?.customTerrain?currentSurf.customTerrain.source:(currentSurf?.realDem?.source||null),customSite:currentSurf?.customTerrain?{name:currentSurf.customTerrain.name,lat:currentSurf.customTerrain.lat,lon:currentSurf.customTerrain.lon,baseElevationM:currentSurf.customTerrain.baseElevationM}:null,launch:launchActive,pad:!!L?.importedPad,padHeight:L?.importedPad?.userData.height||0,padDeck:L?.padDeckY??null,padFoundation:L?.importedPad?.position.y??null,padAnchor:L?.importedPad?.userData.anchorName||null,siteGrade:window.UniverseSiteGrade?.report(L?.siteGrade)||null,foundations:L?.foundationReport||null,landing:L?.landingReport||null,model:!!L?.model,clips:L?.model?.clips?.length||0,assetVariant:L?.assetVariant||null,batchStats:L?.model?.batchStats||null,padBatchStats:L?.padBatchStats||null,transmissionGate:L?.transmissionGate||null,vehicleBatch:L?.vehicleBatch?.report()||null,regionalTiles:surfCache.earth?.userData.regionalTiles?.ready||0,terrainStitched:!!surfCache.earth?.userData.regionalTiles?.stitched,siteImagery:surfCache.earth?.userData.siteImagery?{pixels:surfCache.earth.userData.siteImagery.pixels,span:surfCache.earth.userData.siteImagery.span}:null,roadMaterials:L?.siteGrade?.roadMaterials||0,regionalBackdrop:!!surfCache.earth?.userData.earthBackdrop?.ready,continuousEarth:!!L?.continuous?.ready,globalRelief:!!L?.continuous?.relief,globalTiles:L?.continuous?.tiles?.stats||null,fluidBackend:L?.fx?.pad?.cpu?'cpu':L?.fx?.pad?.ready?'webgpu':'fallback',assetLoading:!!L?.assetLoading,assetError:L?.assetError||null,originalAssembly:L?.originalAssembly||null,assetDownload:L?.assetDownloadMetrics||null,assetStorage:L?.assetStorage||null,assetMode:L?.assetMode||null,assetAssemblies:L?.assetAssemblies||null,renderBudget:L?.model?.renderBudget?.()||null,renderPerformance:{fps:perfState.fps??null,/* Summed over all surface passes when available; renderer.info alone is last-pass only (info resets per render). scope says which. */drawCalls:lastSurfaceRenderStats?.calls??renderer.info?.render?.calls??null,triangles:lastSurfaceRenderStats?.triangles??renderer.info?.render?.triangles??null,scope:lastSurfaceRenderStats?'all-surface-passes':'last-pass',geometries:renderer.info?.memory?.geometries??null,textures:renderer.info?.memory?.textures??null},landingExhaust:L?.model?.landingExhaustReport?.()||null,heavy:L?.model?.heavy?.report?.()||null,heavyVehicle:L?.heavyVehicle||null,followCore:launchState?.followCore||null,cores:launchState?.snap?.cores?.map(c=>({id:c.id,phase:c.phase,throttle:c.throttle,enginesLit:c.enginesLit,altitude:c.altitude,downrangeM:c.downrangeM,landingSite:c.landingSite?.name}))||null,launch:launchActive,launchActive:launchActive,launchPhase:launchTelemetry.phase,launchClock:launchTelemetry.clock,/* Package A — flight is the interplanetary "Fly a spacecraft" voyage state, NOT the Falcon launch mission; the Falcon flight is launchActive/launchPhase/launchClock. */flight:flight.active,flightElapsed:s?.elapsed||0,flightRange:flight.range||0,flightG:s?.load||0,/* Read-only flight diagnostic (ISS stall): ship/target physical state + the arrival predicate's inputs, so a live drive can see why a flight does or does not arrive. No behaviour change. */flightDiag:(function(){try{if(!s||!flight.targetKey)return null;var T=flightTarget(flight.targetKey,simMs);if(!T)return null;var P=UniversePhysics,rel=P.norm(P.sub(s.v,T.v)),range=P.norm(P.sub(T.p,s.p));return {rangeM:range,relMps:rel,shipV:P.norm(s.v),targetV:P.norm(T.v),thrustMps2:s.load*P.G0,physArrived:s.arrived,flightArrived:flight.arrived};}catch(e){return null}})(),simDate:simMs,jumpHeight:jumpHeight,/* Read-only surface diagnostic (fix3 approach/gravity): walker position, eye height, walk state and bob, so a live drive can measure walk speed, jump height and hang time per body. No behaviour change. */surf:surfaceActive?{x:+surfPos.x.toFixed(2),z:+surfPos.z.toFixed(2),eyeY:+surfCamera.position.y.toFixed(2),simS:+surfSimS.toFixed(3),walking:walking,bob:+((walkBob||0)).toFixed(3),g:+((surfaceGravity(currentSurf.id)||0)).toFixed(3)}:null,transit:window.UniverseTransit?.active()||false,simLocation:simLocationId,orbit:simOrbit?{id:simOrbit.id,orbitKm:simOrbit.orbitKm}:null,destinationPicker:!document.getElementById('destPicker').hidden};};
/* Read-only live scene census (LOD diagnostic): bucket every mesh by its
 * top-level scene child, counting meshes and triangles (instanced meshes
 * multiplied by instance count) and effective visibility (an object is
 * visible only if every ancestor up to the scene is visible). Also a
 * name-prefix breakdown inside each bucket so the heavy parts can be
 * named. Pure read: it never changes visibility, geometry or materials. */
/* Read-only surface pass-traversal report: per-pass projectObject
   visited counts before/after pruning, layer census, and the path
   of every layer-1/2 node (the proof no contributor hides inside a
   pruned subtree). Pure read; prune simulation restores synchronously. */
window.UniverseSurfacePassReport=function(){
 return window.UniverseSurfacePasses?UniverseSurfacePasses.report(surfacePassCtx()):{error:'module unavailable'};
};
window.UniverseSceneCensus=function(){
  function trisOf(g){if(!g||!g.attributes||!g.attributes.position)return 0;var idx=g.index;return idx?Math.round(idx.count/3):Math.round(g.attributes.position.count/3);}
  function censusScene(sc,refCam){
    var buckets={},total={meshes:0,tris:0,visibleMeshes:0,visibleTris:0,instancedMeshes:0};
    /* LOD detail: second-level ancestor (child of the top group), cabin
     * interior flag, and the V60 finish kind/region the detail pass
     * already recorded on each mesh. Lets the LOD work name exact sets. */
    var detail={bySub:{},byKind:{},byRegion:{},inCabin:{meshes:0,tris:0,visibleTris:0},byAssembly:{}};
    function topOf(o){var t=o;while(t.parent&&t.parent!==sc)t=t.parent;return t;}
    function subOf(o){var t=o;while(t.parent&&t.parent!==sc&&t.parent.parent!==sc)t=t.parent;return t;}
    function hasAncestor(o,re){var p=o.parent;while(p&&p!==sc){if(re.test(p.name||''))return true;p=p.parent;}return false;}
    function assemblyOf(o){var p=o;while(p&&p!==sc){if(/V26_Booster_visual_ROOT/.test(p.name||''))return 'booster';if(/V26_Upper_stack_visual_ROOT/.test(p.name||''))return 'upper';p=p.parent;}return 'other';}
    function addTo(map,key,t,vis,mult){var e=map[key];if(!e)e=map[key]={meshes:0,tris:0,visibleMeshes:0,visibleTris:0};e.meshes++;e.tris+=t*mult;if(vis){e.visibleMeshes++;e.visibleTris+=t*mult;}}
    sc.traverse(function(o){
      if(!o.isMesh&&!o.isInstancedMesh)return;
      var top=topOf(o),key=(top===sc)?'(scene-root)':(top.name||top.type||'unnamed');
      var b=buckets[key];if(!b)b=buckets[key]={meshes:0,tris:0,visibleMeshes:0,visibleTris:0,instancedMeshes:0,prefixes:{}};
      var t=trisOf(o.geometry),mult=(o.isInstancedMesh&&o.count)?o.count:1,tt=t*mult;
      var vis=o.visible,p=o.parent;while(vis&&p&&p!==sc){vis=p.visible;p=p.parent;}
      b.meshes++;b.tris+=tt;if(vis){b.visibleMeshes++;b.visibleTris+=tt;}
      if(o.isInstancedMesh)b.instancedMeshes++;
      total.meshes++;total.tris+=tt;if(vis){total.visibleMeshes++;total.visibleTris+=tt;}
      if(o.isInstancedMesh)total.instancedMeshes++;
      var pre=String(o.name||'unnamed').split('_').slice(0,2).join('_')||'unnamed';
      var pr=b.prefixes[pre];if(!pr)pr=b.prefixes[pre]={meshes:0,tris:0,visibleTris:0};
      pr.meshes++;pr.tris+=tt;if(vis)pr.visibleTris+=tt;
      var sub=subOf(o);addTo(detail.bySub,String((top===sc?'(root)':(top.name||'?'))+' / '+(sub.name||sub.type||'?')),t,vis,mult);
      var fin=o.userData&&o.userData.v60Finish;
      if(fin){if(fin.kind)addTo(detail.byKind,String(fin.kind),t,vis,mult);if(fin.region)addTo(detail.byRegion,String(fin.region),t,vis,mult);}
      addTo(detail.byAssembly,assemblyOf(o),t,vis,mult);
      if(hasAncestor(o,/DragonCabin_Interior/)){detail.inCabin.meshes++;detail.inCabin.tris+=tt;if(vis)detail.inCabin.visibleTris+=tt;}
    });
    return {buckets:buckets,total:total,detail:detail,cam:refCam?refCam.position.toArray().map(function(v){return +v.toFixed(2);}):null};
  }
  var info=renderer.info||{};
  return {surface:censusScene(surfScene,surfCamera),observatory:censusScene(scene,camera),
    fps:perfState.fps!=null?+perfState.fps.toFixed(4):null,
    calls:info.render?info.render.calls:null,rtTris:info.render?info.render.triangles:null,
    geometries:info.memory?info.memory.geometries:null,textures:info.memory?info.memory.textures:null};
};
 updatePositions(); setSpeed(speed,true); syncMotionUI(); syncClockUI(); applySettings(); syncFollowHud(); measureLabelClear(); updateTelemetry(); var _ls=document.getElementById('appLoading');if(_ls)_ls.remove(); frameRequest=requestAnimationFrame(animate);
function resizeViewport(){if(qaFrozen)return;syncDisplayScale();camera.aspect=innerWidth/innerHeight;camera.fov=fitFov();camera.updateProjectionMatrix();surfCamera.aspect=innerWidth/innerHeight;surfCamera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);measureLabelClear()}
addEventListener('resize',resizeViewport);
window.visualViewport?.addEventListener('resize',resizeViewport);
})();

/* ===== Mobile chrome toggles (was a second inline <script>) ===== */
/* Mobile chrome toggles (phones only — the buttons are display:none on
   desktop). Pure UI state: no simulation data is touched, and the app's own
   chrome measurement picks up the new heights within a frame or two. */
(function(){
"use strict";
var topstack=document.getElementById('topstack'), modesToggle=document.getElementById('modesToggle'), modesTxt=document.getElementById('modesToggleTxt'), modesNav=document.getElementById('modesNav');
function syncModesLabel(){var a=modesNav?modesNav.querySelector('.mode-btn.active'):null;if(a&&modesTxt)modesTxt.textContent=a.textContent.trim()}
if(modesToggle&&topstack){modesToggle.addEventListener('click',function(){var open=topstack.classList.toggle('open');modesToggle.setAttribute('aria-expanded',open?'true':'false')})}
if(modesNav){modesNav.addEventListener('click',function(e){if(e.target.closest('.mode-btn')){syncModesLabel();if(topstack)topstack.classList.remove('open');if(modesToggle)modesToggle.setAttribute('aria-expanded','false')}})}
syncModesLabel();
var controlsEl=document.querySelector('.controls'), timeToggle=document.getElementById('timeToggle');
if(timeToggle&&controlsEl){timeToggle.addEventListener('click',function(){var open=controlsEl.classList.toggle('expanded');timeToggle.setAttribute('aria-expanded',open?'true':'false');timeToggle.textContent=open?'⏱ ▴':'⏱ ▾'})}
var telemetry=document.getElementById('telemetry');
if(telemetry){var th=telemetry.querySelector('h4');if(th)th.addEventListener('click',function(){telemetry.classList.toggle('open')})}
})();
