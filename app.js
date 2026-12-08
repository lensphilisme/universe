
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
/* Spacecraft: positions CALCULATED from documented reference data — never live telemetry.
   Voyagers/New Horizons: heliocentric distance at refEpoch + measured velocity (JPL/NASA mission pages). */
var CRAFT=[
 {id:'iss',name:'International Space Station',kind:'earth',perMin:92.9,orbKm:6779,alt:'408 km altitude · 51.6° inclination',launch:'20 Nov 1998 (first module)',status:'Active — crewed',color:0xf8fafc,f:'The largest structure humans have put in space, continuously occupied since November 2000. It circles Earth every ~93 minutes. Position here is propagated by SGP4 (satellite.js) from real CelesTrak two-line elements — refreshed from CelesTrak when the network allows, seeded from a bundled TLE otherwise; if no TLE loads it falls back to period propagation.',src:'NASA ISS mission page · CelesTrak TLEs'},
 {id:'hubble',name:'Hubble Space Telescope',kind:'earth',perMin:95.4,orbKm:6906,alt:'535 km altitude',launch:'24 Apr 1990',status:'Active',color:0x93c5fd,f:'Three decades of landmark astronomy from low Earth orbit, serviced five times by astronauts. Propagated by SGP4 from its CelesTrak TLE (catalogue 20580) when that element set loads; otherwise from its real ~95-minute period.',src:'NASA Hubble mission page · CelesTrak TLEs'},
 {id:'jwst',name:'James Webb Space Telescope',kind:'l2',launch:'25 Dec 2021',status:'Active — Sun–Earth L2 halo orbit',color:0xfbbf24,f:'Webb orbits the Sun–Earth Lagrange point 2, about 1.5 million km beyond Earth, shielded by its tennis-court-sized sunshield. Shown at the L2 point relative to Earth’s calculated position.',src:'NASA Webb mission page'},
 {id:'parker',name:'Parker Solar Probe',kind:'sunorbit',a:0.388,e:0.88,period:88,launch:'12 Aug 2018',status:'Active — closest spacecraft to the Sun',color:0xfb923c,f:'In December 2024 Parker made the closest approach to the Sun ever — 6.1 million km — at 692,000 km/h, the fastest human-made object. Shown on a Keplerian ellipse matching its real orbit (period 88 days).',src:'NASA Parker Solar Probe'},
 {id:'juno',name:'Juno',kind:'jupiter',per:53,launch:'5 Aug 2011',status:'Active — extended mission at Jupiter',color:0xe7d8a8,f:'Juno has orbited Jupiter since 2016 on a long polar orbit, probing its gravity, magnetic field and deep atmosphere, and flying by Ganymede, Europa and Io.',src:'NASA Juno mission page'},
 {id:'voyager1',name:'Voyager 1',kind:'escape',refAU:162.7,refDate:'2025-01-01',auPerYr:3.586,lon:255,lat:33,launch:'5 Sep 1977',status:'Active — interstellar space (since 2012)',color:0x4ade80,f:'The most distant human-made object. It crossed into interstellar space in August 2012 and still returns data on a signal weaker than a watch battery, taking ~22.5 hours one-way. Distance calculated from JPL’s reference distance and velocity — not live telemetry.',src:'NASA Voyager mission status'},
 {id:'voyager2',name:'Voyager 2',kind:'escape',refAU:138.3,refDate:'2025-01-01',auPerYr:3.24,lon:290,lat:-33,launch:'20 Aug 1977',status:'Active — interstellar space (since 2018)',color:0x4ade80,f:'The only spacecraft to visit Uranus and Neptune. It entered interstellar space in November 2018 and still studies the heliosphere boundary. Distance calculated from JPL reference values — not live telemetry.',src:'NASA Voyager mission status'},
 {id:'newhorizons',name:'New Horizons',kind:'escape',refAU:60.5,refDate:'2025-01-01',auPerYr:2.9,lon:287,lat:-4,launch:'19 Jan 2006',status:'Active — Kuiper Belt extended mission',color:0xf0abfc,f:'Flew past Pluto in July 2015 and the Kuiper Belt object Arrokoth in 2019 — the most distant object ever explored up close. Distance calculated from mission reference values — not live telemetry.',src:'NASA New Horizons'},
 {id:'perseverance',name:'Perseverance rover',kind:'mars',launch:'30 Jul 2020 · landed 18 Feb 2021',status:'Active — Jezero Crater, Mars',color:0xfb923c,f:'NASA’s Mars 2020 rover is caching rock samples in Jezero Crater and carried the Ingenuity helicopter. Shown riding on Mars at its calculated position.',src:'NASA Mars 2020'},
 {id:'curiosity',name:'Curiosity rover',kind:'mars',off:[ -1.0,0.7,-0.6],launch:'26 Nov 2011 · landed 6 Aug 2012',status:'Active — Gale Crater, Mars',color:0xfacc15,f:'The car-sized rover that found ancient lakebeds and organic molecules in Gale Crater, still climbing Mount Sharp after more than a decade. Shown riding on Mars at its calculated position, offset from Perseverance (Jezero vs Gale).',src:'NASA Mars Science Laboratory'},
 {id:'mro',name:'Mars Reconnaissance Orbiter',kind:'marsorbit',perH:1.87,orbKm:3690,launch:'12 Aug 2005',status:'Active — Mars polar orbit',color:0x93c5fd,f:'NASA’s powerful Mars orbiter images the surface at ~30 cm/pixel with HiRISE and relays data for the rovers. Shown circling Mars at its real ~112-minute orbital period — propagated, not live tracking.',src:'NASA MRO mission page'},
 {id:'maven',name:'MAVEN',kind:'marsorbit',perH:4.5,orbKm:6465,launch:'18 Nov 2013',status:'Active — Mars elliptical orbit',color:0xa5b4fc,f:'MAVEN studies how Mars lost its atmosphere to space, dipping into the upper atmosphere on a real 4.5-hour elliptical orbit. Shown circling Mars at that period — propagated, not live tracking.',src:'NASA MAVEN mission page'},
 {id:'odyssey',name:'Mars Odyssey',kind:'marsorbit',perH:1.97,orbKm:3790,launch:'7 Apr 2001',status:'Active — longest-serving Mars orbiter',color:0x86efac,f:'The longest continuously active spacecraft around another planet, mapping Mars since 2001 on a ~2-hour polar orbit. Shown circling Mars at that period — propagated, not live tracking.',src:'NASA Mars Odyssey mission page'},
 {id:'clipper',name:'Europa Clipper',kind:'cruise',launchDate:'2024-10-14',arrivalDate:'2030-04-11',target:'jupiter',launch:'14 Oct 2024',status:'Active — cruising to Jupiter, arrival Apr 2030',color:0x7dd3fc,f:'NASA’s largest planetary spacecraft is flying to Jupiter to make ~50 close flybys of the ocean moon Europa. Its marker interpolates between Earth’s real position at launch and Jupiter’s real position at arrival — an illustrative cruise path, not an ephemeris.',src:'NASA Europa Clipper mission page'},
 {id:'lucy',name:'Lucy',kind:'cruise',launchDate:'2021-10-16',arrivalDate:'2027-08-12',target:'jupiterL4',launch:'16 Oct 2021',status:'Active — en route to the Jupiter Trojans',color:0xf0abfc,f:'Lucy is touring the Jupiter Trojan asteroids — fossils of planet formation sharing Jupiter’s orbit. Its marker interpolates between Earth’s real position at launch and Jupiter’s L4 Trojan cloud position at its first Trojan encounter (Eurybates, Aug 2027) — an illustrative cruise path, not an ephemeris.',src:'NASA Lucy mission page'}];
/* Catalogue-only missions: real, documented, but with no honest in-scene position to propagate — listed in the Spacecraft panel without a fake marker. */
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
 {n:'Voyager 1',go:'Voyager 1',f:'Ride along with the farthest human-made object, ~163 AU out and still talking.'},
 {n:'Interstellar space',go:'Voyager 1',f:'Zoom out to the heliosphere: the bubble wrapped around the real solar system, both Voyagers outside it, the Oort cloud beyond.'},
 {n:'TRAPPIST-1 system',go:'TRAPPIST-1 e',f:'Seven Earth-sized worlds around one small star, 39.5 light-years away.'},
 {n:'Andromeda Galaxy',go:'Andromeda Galaxy (M31)',f:'A trillion stars, 2.5 million light-years away — and coming closer.'}];

/* ================= SIMULATION CLOCK (single source of truth) ================= */
var simMs=Date.now();           // simulation time, ms since Unix epoch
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
var perfState={fps:60,frames:0,acc:0,lowSince:0,degraded:false};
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
function reportLoadIssue(label,fallback){if(loadIssues[label])return;loadIssues[label]=true;var e=document.getElementById('loadIssue');if(e){e.style.display='block';e.textContent='⚠ '+label+(fallback?' — '+fallback:'')+' ✕';e.onclick=function(){e.style.display='none'}}if(window.console&&console.warn)console.warn(label+' failed',fallback||'')}
if(!window.UniverseLoadIssue)window.UniverseLoadIssue=reportLoadIssue;

/* Kepler solver: position (display units) from elements at day d (days since J2000). */
var D2R=Math.PI/180;
function dispDist(aAU){return aAU*20}   // TRUE proportional distance scale: 1 AU = 20 units — no compression, no offset
/* ============ LOCAL DISTANCE SCALE — moons & orbiters ============
   Everything that orbits a planet (every moon, the ISS, Hubble, the Mars
   orbiters, Juno, Webb at L2) now uses ONE proportional rate: LOCAL_K
   scene units per real kilometre of orbit radius, the same rate for every
   system in the app. A displayed orbit radius is exactly orbitKm ×
   LOCAL_K wherever that clears the planet — the Moon's real 384,400 km
   puts it 11.5 units from Earth's centre (2.2× farther out than the old
   log-compressed spacing), Phobos really does hug Mars 41× closer-in than
   the Moon hugs Earth, Iapetus really does roam ~2.9× farther from Saturn
   than Titan, and Webb really does sit ~3.9× farther from Earth than the
   Moon. The ONLY departure from the pure rate is a no-collision floor:
   where the proportional radius would fall inside the enlarged planet
   (or inside Saturn's rings, or inside an enlarged model's own reach),
   the radius is lifted just clear — a floor, never an added offset.
   Sizes and models are enlarged; distances are never padded. */
var LOCAL_K=3.0e-5;   // scene units per km of real orbit radius — one rate for every moon & orbiter in the app
function localOrbitR(planetVr,orbitKm){return Math.max(orbitKm*LOCAL_K,planetVr+1.1)}
function craftOrbitR(cr,hostVr,reach){return Math.max((cr.orbKm||0)*LOCAL_K,hostVr+(reach||0.65)+0.2)}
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
 if(t==='Spacecraft')return 7; if(t.indexOf('Moon')===0)return 5;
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
var AU_KM=149597870.7;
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
var renderer=window.UniverseGPU?UniverseGPU.renderer:new THREE.WebGLRenderer({antialias:true,logarithmicDepthBuffer:new URLSearchParams(location.search).get('realearth')==='1'}); renderer.setSize(innerWidth,innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.06; container.appendChild(renderer.domElement);window.LunxAssets?.setRenderer(renderer);
var controls=new THREE.OrbitControls(camera,renderer.domElement); controls.enableDamping=true; controls.dampingFactor=0.06; controls.minDistance=2.5; controls.maxDistance=12000;
scene.add(new THREE.AmbientLight(0x334155,.55));
var sunLight=new THREE.PointLight(0xfff2cc,3.2,0,0); scene.add(sunLight);   // decay 0: in a true-scale system a decaying point light would white-out Mercury and black-out Neptune (real sunlight falls ~6,000× across that span) — every world gets the same sun, and the distances themselves stay honest
var fill=new THREE.DirectionalLight(0x93c5fd,0.35); fill.position.set(-40,30,-50); scene.add(fill);

function canvasTex(w,h,draw){var c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);var t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
function noiseOn(ctx,w,h,colors,n,s,a){for(var i=0;i<n;i++){ctx.globalAlpha=a*(0.4+Math.random()*0.6);ctx.fillStyle=colors[i%colors.length];var x=Math.random()*w,y=Math.random()*h,r=s*(0.3+Math.random());ctx.beginPath();ctx.ellipse(x,y,r,r*(0.4+Math.random()*0.6),Math.random()*3,0,7);ctx.fill()}ctx.globalAlpha=1}
function craterField(x,w,h,n,rMax,a){for(var i=0;i<n;i++){var cx=Math.random()*w,cy=h*0.06+Math.random()*h*0.88,r=1.5+Math.random()*rMax;x.globalAlpha=a*(0.5+Math.random()*0.5);x.strokeStyle='rgba(20,16,12,0.55)';x.lineWidth=Math.max(1,r*0.22);x.beginPath();x.arc(cx,cy,r,0,7);x.stroke();x.globalAlpha=a*0.5;x.fillStyle='rgba(255,255,255,0.20)';x.beginPath();x.arc(cx-r*0.25,cy-r*0.25,r*0.8,0,7);x.fill()}x.globalAlpha=1}
function blob(x,cx,cy,r,col,a){x.globalAlpha=a;x.fillStyle=col;for(var i=0;i<7;i++){x.beginPath();x.ellipse(cx+(Math.random()-0.5)*r,cy+(Math.random()-0.5)*r*0.5,r*(0.4+Math.random()*0.5),r*(0.25+Math.random()*0.35),Math.random()*3,0,7);x.fill()}x.globalAlpha=1}
function procedural(kind){
 if(kind==='sun')return canvasTex(1024,512,function(x,w,h){var g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#fbbf24');g.addColorStop(0.5,'#f59e0b');g.addColorStop(1,'#ea580c');x.fillStyle=g;x.fillRect(0,0,w,h);noiseOn(x,w,h,['#fde68a','#fb923c','#fef3c7','#dc2626','#fff7ed'],5200,15,0.4);noiseOn(x,w,h,['#b45309'],500,42,0.16)});
 if(kind==='jupiter'||kind==='saturn'||kind==='uranus'||kind==='neptune'||kind==='venus'){var pal={jupiter:['#c8a165','#e8d5b5','#a67c52','#e3cfa3','#b98a5a','#f0e3c8','#9a6b45'],saturn:['#e7d8a8','#d9c48c','#f5eeda','#cbb377','#efe3bb'],uranus:['#a5f3fc','#8fe3f5','#bae6fd','#67e8f9'],neptune:['#2563eb','#1e40af','#3b82f6','#1d4ed8','#60a5fa'],venus:['#e8a33d','#f5c15c','#d97706','#fbbf24','#fde0a3']}[kind];return canvasTex(1024,512,function(x,w,h){var bands=kind==='venus'?9:16,bh=h/bands;for(var i=0;i<bands;i++){x.fillStyle=pal[i%pal.length];x.fillRect(0,i*bh,w,bh+2)}
  for(var s2=0;s2<340;s2++){x.globalAlpha=0.10+Math.random()*0.12;x.fillStyle=pal[(s2*7)%pal.length];var sy=Math.random()*h;x.beginPath();x.ellipse(Math.random()*w,sy,30+Math.random()*90,2.5+Math.random()*5,0,0,7);x.fill()}x.globalAlpha=1;
  if(kind==='jupiter'){x.globalAlpha=0.85;x.fillStyle='#c1440e';x.beginPath();x.ellipse(w*0.68,h*0.63,52,20,0,0,7);x.fill();x.globalAlpha=0.55;x.fillStyle='#ea580c';x.beginPath();x.ellipse(w*0.68,h*0.63,36,12,0,0,7);x.fill();x.globalAlpha=1}
  if(kind==='neptune'){x.globalAlpha=0.5;x.fillStyle='#172554';x.beginPath();x.ellipse(w*0.4,h*0.42,44,16,0,0,7);x.fill();x.globalAlpha=0.75;x.fillStyle='#e0f2fe';for(var q=0;q<7;q++){x.beginPath();x.ellipse(Math.random()*w,h*0.3+Math.random()*h*0.4,26+Math.random()*30,2.4,0,0,7);x.fill()}x.globalAlpha=1}
  if(kind==='venus'){for(var v2=0;v2<46;v2++){x.globalAlpha=0.10;x.fillStyle='#fff7ed';x.beginPath();x.ellipse(Math.random()*w,Math.random()*h,90+Math.random()*130,7+Math.random()*9,(Math.random()-0.5)*0.35,0,7);x.fill()}x.globalAlpha=1}})}
 if(kind==='earth')return canvasTex(1024,512,function(x,w,h){x.fillStyle='#1d4ed8';x.fillRect(0,0,w,h);noiseOn(x,w,h,['#2563eb','#0ea5e9','#1e40af'],1500,44,0.35);
  var cont=['#2f7a3d','#4d8a3a','#8a7a3a','#3d7a44','#6b8a3f','#2f7a3d','#557f35','#7a6a35'];
  for(var i=0;i<15;i++){blob(x,Math.random()*w,h*0.16+Math.random()*h*0.62,26+Math.random()*46,cont[i%cont.length],0.92)}
  noiseOn(x,w,h,['#166534','#a3a32a','#fefce8'],700,16,0.4);
  x.fillStyle='#f8fafc';x.fillRect(0,0,w,h*0.055);x.fillRect(0,h*0.945,w,h*0.055);noiseOn(x,w,h,['#ffffff'],260,20,0.5);
  for(var c2=0;c2<150;c2++){x.globalAlpha=0.05+Math.random()*0.13;x.fillStyle='#ffffff';x.beginPath();x.ellipse(Math.random()*w,h*0.1+Math.random()*h*0.8,18+Math.random()*60,3.5+Math.random()*8,0,0,7);x.fill()}x.globalAlpha=1});
 if(kind==='mars')return canvasTex(1024,512,function(x,w,h){x.fillStyle='#c2410c';x.fillRect(0,0,w,h);noiseOn(x,w,h,['#ea580c','#9a3412','#7c2d12','#b45309'],2100,38,0.45);
  for(var i=0;i<9;i++)blob(x,Math.random()*w,h*0.3+Math.random()*h*0.45,30+Math.random()*55,'#7c2d12',0.4);
  craterField(x,w,h,260,9,0.5);
  x.fillStyle='#fff7ed';x.fillRect(0,0,w,h*0.045);x.fillRect(0,h*0.955,w,h*0.045);noiseOn(x,w,h,['#fed7aa'],300,18,0.4)});
 var rocky={mercury:{b:'#8f959e',p:['#6b7280','#a8adb5','#575d66'],cr:900},moon:{b:'#c9ccd1',p:['#9ca3af','#6b7280','#e5e7eb'],cr:800},ceres:{b:'#8a7f72',p:['#6f6455','#a89a86','#575046'],cr:500},pluto:{b:'#d6c3a3',p:['#b89b72','#e8dcc2','#96795a'],cr:220},eris:{b:'#d4d4d8',p:['#a1a1aa','#e4e4e7','#8f8f98'],cr:260},haumea:{b:'#e7e5e4',p:['#c9c4bd','#f5f2ec'],cr:150},makemake:{b:'#b0622d',p:['#8a4a20','#c97e42','#6e3a18'],cr:200}};
 var rk=rocky[kind]||rocky.moon;
 return canvasTex(1024,512,function(x,w,h){x.fillStyle=rk.b;x.fillRect(0,0,w,h);noiseOn(x,w,h,rk.p,2400,30,0.5);craterField(x,w,h,rk.cr,11,0.55);
  if(kind==='pluto'){x.globalAlpha=0.75;x.fillStyle='#f0e6d2';x.beginPath();x.ellipse(w*0.36,h*0.52,86,54,0.4,0,7);x.fill();x.globalAlpha=1}
  if(kind==='ceres'){x.globalAlpha=0.8;x.fillStyle='#f5f0e6';x.beginPath();x.arc(w*0.62,h*0.44,7,0,7);x.arc(w*0.66,h*0.5,5,0,7);x.fill();x.globalAlpha=1}})}
function moonTex(hex){var c=new THREE.Color(hex);var base='#'+c.getHexString();var darker='#'+c.clone().multiplyScalar(0.5).getHexString();var mid='#'+c.clone().multiplyScalar(0.72).getHexString();var lighter='#'+c.clone().lerp(new THREE.Color(0xffffff),0.38).getHexString();return canvasTex(512,256,function(x,w,h){x.fillStyle=base;x.fillRect(0,0,w,h);noiseOn(x,w,h,[darker,mid,lighter],900,15,0.5);
 for(var i=0;i<6;i++)blob(x,Math.random()*w,h*0.2+Math.random()*h*0.6,16+Math.random()*30,darker,0.35);
 craterField(x,w,h,300,8,0.55)})}
function softDot(){return canvasTex(64,64,function(x){var g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.35,'rgba(255,255,255,.8)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)})}
var dotTex=softDot();
function galaxyTex(color){return canvasTex(256,256,function(x){x.translate(128,128);for(var a=0;a<3;a++){for(var i=0;i<220;i++){var t=i/220*Math.PI*4+a*2.1,r=8+t*16;x.save();x.rotate(t+a);x.globalAlpha=0.5*(1-i/260);x.fillStyle=color;x.beginPath();x.ellipse(r,0,7,3,0,0,7);x.fill();x.restore()}}})}
/* REAL TEXTURES — the 2K set surveyed 2026-12-06: Solar System Scope
   (CC BY 4.0, credit in every planet panel) for the Sun & planets, and the
   real NASA LRO LROC colour map (public domain, SVS CGI Moon Kit) for the
   Moon in place of the set's Moon. The procedural painters above remain
   only as the offline/error fallback inside loadTex(). */
var BASE='assets/tex/';
var TEX={sun:BASE+'sun_2k.jpg',mercury:BASE+'mercury_2k.jpg',venus:BASE+'venus_atmosphere_2k.jpg',earth:BASE+'earth_daymap_2k.jpg',mars:BASE+'mars_2k.jpg',jupiter:BASE+'jupiter_2k.jpg',saturn:BASE+'saturn_2k.jpg',uranus:BASE+'uranus_2k.jpg',neptune:BASE+'neptune_2k.jpg',moon:BASE+'moon_lroc_2k.jpg'};
var TEX_CLOUDS=BASE+'earth_clouds_2k.jpg', TEX_NIGHT=BASE+'earth_nightmap_2k.jpg', TEX_RING=BASE+'saturn_ring_alpha_2k.png';
var loader=new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
function loadTex(key,mat){loader.load(TEX[key],function(t){t.colorSpace=THREE.SRGBColorSpace;mat.map=t;mat.needsUpdate=true;fetch('assets/tex/hires/manifest.json').then(function(r){if(!r.ok)throw Error();return r.json()}).then(function(m){if(!m[key])return;var max=renderer.capabilities?renderer.capabilities.maxTextureSize:8192;if(max<m[key].width)return;loader.load('assets/tex/hires/'+m[key].file,function(hi){hi.colorSpace=THREE.SRGBColorSpace;var old=mat.map;mat.map=hi;mat.needsUpdate=true;if(old&&old!==hi)old.dispose()})}).catch(function(){reportLoadIssue('Hi-res texture','standard texture in use')})},undefined,function(){reportLoadIssue('Texture','procedural fallback in use');mat.map=procedural(key);mat.needsUpdate=true})}

/* starfield + Milky Way band + nebula glows */
function starPoints(count,band){
 var pos=new Float32Array(count*3),col=new Float32Array(count*3),c=new THREE.Color();
 for(var i=0;i<count;i++){var v=new THREE.Vector3();
  if(band){var a=Math.random()*Math.PI*2,r=2600+Math.random()*4200;v.set(Math.cos(a)*r,(Math.random()-0.5)*260,Math.sin(a)*r*0.42)}
  else{var th=Math.random()*Math.PI*2,ph=Math.acos(2*Math.random()-1),rr=9000+Math.random()*6000;v.set(rr*Math.sin(ph)*Math.cos(th),rr*Math.cos(ph)*0.7,rr*Math.sin(ph)*Math.sin(th))}
  pos.set([v.x,v.y,v.z],i*3); var pick=Math.random(); c.set(pick>0.85?0xfde68a:pick>0.6?0xbfdbfe:0xffffff); col.set([c.r,c.g,c.b],i*3)}
 var g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3));
 return new THREE.Points(g,new THREE.PointsMaterial({size:band?1.7:2.1,map:dotTex,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:band?0.7:0.95}))}
var stars=starPoints(9000,false); scene.add(stars);
var milkyBand=starPoints(6000,true); milkyBand.rotation.z=0.5; milkyBand.rotation.x=0.25; scene.add(milkyBand);
/* ===== REAL STARFIELD — HYG Database v4.1 (CC BY-SA 4.0) =====
   Replaces the procedural starfield above: 8,920 naked-eye stars
   (mag <= 6.5) at their TRUE J2000 RA/Dec on the celestial sphere, sized
   by apparent magnitude and coloured by their real B-V index. The
   procedural points stay only as the fallback if the catalogue cannot
   load; once the real sky arrives they are switched off (applySettings
   honours the same toggle for both). */
var realStars=null;
function bvColor(bv,out){
 var stops=[[-0.4,0x9db4ff],[0.0,0xcfe0ff],[0.35,0xffffff],[0.65,0xfff0c8],[1.0,0xffd9a0],[1.5,0xffb27a],[2.0,0xff8a66]];
 if(bv==null)bv=0.4;
 for(var i=1;i<stops.length;i++){if(bv<=stops[i][0]){var f=(bv-stops[i-1][0])/(stops[i][0]-stops[i-1][0]);out.set(stops[i-1][1]).lerp(new THREE.Color(stops[i][1]),Math.max(0,Math.min(1,f)));return out}}
 out.set(stops[stops.length-1][1]); return out;
}
fetch('assets/data/stars.json').then(function(r){if(!r.ok)throw Error(r.status);return r.json()}).then(function(data){
 var arr=data.stars||[]; if(!arr.length)return;
 var N=arr.length,pos=new Float32Array(N*3),col=new Float32Array(N*3),c=new THREE.Color(),R=12000;
 for(var i=0;i<N;i++){var ra=arr[i][0]*Math.PI/180,dc=arr[i][1]*Math.PI/180,mag=arr[i][2];
  pos.set([R*Math.cos(dc)*Math.cos(ra),R*Math.sin(dc),R*Math.cos(dc)*Math.sin(ra)],i*3);
  bvColor(arr[i][3],c);
  var b=0.16+1.25*Math.pow(10,-0.4*(mag+1.44)); if(b>1.5)b=1.5;
  col.set([c.r*b,c.g*b,c.b*b],i*3)}
 var g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3));
 realStars=new THREE.Points(g,new THREE.PointsMaterial({size:2.6,map:dotTex,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0.95}));
 realStars.visible=SETTINGS.stars; scene.add(realStars);
 stars.visible=false;
}).catch(function(){reportLoadIssue('Star catalogue','fallback sky in use')});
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
var sunMat=new THREE.MeshBasicMaterial({color:0xffffff}); loadTex('sun',sunMat);
var sun=new THREE.Mesh(new THREE.SphereGeometry(6,48,48),sunMat); solarGroup.add(sun);
register('Sun',sun,{name:'Sun',type:'Star · G2V',fact:'The Sun holds 99.86% of all mass in the solar system. Its light takes 8 minutes 20 seconds to reach Earth — the scene’s point light sits at its centre, so every planet’s day/night terminator is geometrically real for the simulation date.',grid:[['Diameter','1.3927M km'],['Mass','1.989×10³⁰ kg'],['Surface temp','5,505 °C'],['Core temp','15M °C'],['Rotation','~27 days (equator)'],['Age','4.6 billion years'],['Planets','8 + 5 dwarf planets'],['Light to Earth','8 min 20 s']],src:'Source: <a href="https://science.nasa.gov/sun/" target="_blank" rel="noopener">NASA Sun facts</a>.'});
var sunGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xfbbf24,transparent:true,opacity:0.85,depthWrite:false,blending:THREE.AdditiveBlending})); sunGlow.scale.setScalar(15); solarGroup.add(sunGlow);

var planetRecs={};   // id -> {el, mesh, tiltGroup, moons:[]}
function buildBody(el,isDwarf){
 var mat=new THREE.MeshStandardMaterial({roughness:0.85,metalness:0.05,color:0xffffff});
 if(TEX[el.id])loadTex(el.id,mat); else {mat.map=procedural(el.id);mat.color.set(0xffffff)}
 var tiltG=new THREE.Group(); var mesh=new THREE.Mesh(new THREE.SphereGeometry(el.vr,40,40),mat);
 mesh.rotation.z=el.tilt*D2R; tiltG.add(mesh); solarGroup.add(tiltG);
 orbitPoints(el,solarGroup);
 /* atmosphere glow shell — every world with a real atmosphere gets a visible
    rim of air you can dive into (exaggerated thickness, real presence) */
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
  loader.load(TEX_CLOUDS,function(t){t.colorSpace=THREE.SRGBColorSpace;cloudMat.map=t;cloudMat.alphaMap=t;cloudMat.needsUpdate=true},undefined,function(){cloudMat.alphaMap=canvasTex(1024,512,function(x,w,h){x.clearRect(0,0,w,h);for(var i=0;i<300;i++){x.globalAlpha=0.05+Math.random()*0.17;x.fillStyle='#ffffff';x.beginPath();x.ellipse(Math.random()*w,h*0.1+Math.random()*h*0.8,16+Math.random()*72,3.5+Math.random()*10,(Math.random()-0.5)*0.3,0,7);x.fill()}x.globalAlpha=1});cloudMat.needsUpdate=true});
  var clouds=new THREE.Mesh(new THREE.SphereGeometry(el.vr*1.035,40,40),cloudMat);mesh.add(clouds);rec.clouds=clouds;
  loader.load(TEX_NIGHT,function(t){t.colorSpace=THREE.SRGBColorSpace;mat.emissiveMap=t;mat.emissive=new THREE.Color(0xcf9a4a);mat.emissiveIntensity=0.85;mat.needsUpdate=true},undefined,function(){});}
 if(el.rings){rec.ringOuter=el.vr*(el.thin?1.9:2.35);var rc=canvasTex(512,32,function(x,w,h){for(var k=0;k<90;k++){x.globalAlpha=0.12+Math.random()*0.6;x.fillStyle=['#e7d8a8','#c2a86b','#fff7ed'][k%3];x.fillRect(Math.random()*w,0,2+Math.random()*7,h)}});
  var ring=new THREE.Mesh(new THREE.RingGeometry(el.vr*1.4,el.vr*(el.thin?1.9:2.35),96),new THREE.MeshBasicMaterial({map:rc,side:THREE.DoubleSide,transparent:true,opacity:el.thin?0.4:0.95}));
  ring.rotation.x=Math.PI/2+ (el.id==='uranus'?0.0:0.12); ring.rotation.z=el.tilt*D2R*0.4; mesh.add(ring); ring.position.set(0,0,0);
  ring.geometry.translate(0,0,0);
  /* Saturn wears its REAL ring texture (Solar System Scope ring strip with
     alpha, CC BY 4.0): RingGeometry UVs are planar, so remap them radially
     — u = fractional radius across the ring — and sample the strip. */
  if(el.id==='saturn'){var rg=ring.geometry,rp=rg.attributes.position,ruv=rg.attributes.uv,rv3=new THREE.Vector3(),rIn=el.vr*1.4,rOut=el.vr*2.35;
   for(var ri=0;ri<rp.count;ri++){rv3.fromBufferAttribute(rp,ri);ruv.setXY(ri,Math.max(0,Math.min(1,(rv3.length()-rIn)/(rOut-rIn))),0.5)}
   loader.load(TEX_RING,function(t){t.colorSpace=THREE.SRGBColorSpace;ring.material.map=t;ring.material.needsUpdate=true},undefined,function(){})}}
 return rec;
}
PLANETS.forEach(function(p){buildBody(p,false)});
DWARFS.forEach(function(p){buildBody(p,true)});

/* moons — parent-child hierarchy, real periods & distances on the ONE proportional local scale (LOCAL_K) */
var moonRecs=[];
MOONS.forEach(function(mn,idx){
 var parent=planetRecs[mn.p]; if(!parent)return;
 var r=Math.max(0.11,Math.min(0.85,(mn.d/12742)*3.4));
 var mat=new THREE.MeshStandardMaterial({roughness:0.95,metalness:0});
 if(mn.n==='Moon')loadTex('moon',mat); else mat.map=moonTex(mn.c);
 var mesh=new THREE.Mesh(new THREE.SphereGeometry(r,24,24),mat);
 var holder=new THREE.Group(); parent.tiltG.add(holder); holder.add(mesh);
 var dVis=localOrbitR(parent.el.vr,mn.dist);
 /* NO-COLLISION RULE: a moon's orbit must clear the planet's surface AND its ring
    system, with the moon's own radius plus margin to spare. Saturn's inner moons
    previously orbited INSIDE the rings' outer edge (ring outer 8.2 vs Mimas 6.5). */
 var minD=Math.max(parent.el.vr+1.1,(parent.ringOuter||0)+r+0.85);
 if(dVis<minD)dVis=minD;
 mesh.position.set(dVis,0,0);
 if(mn.n!=='Moon'){(function(k,material){fetch('assets/tex/hires/manifest.json').then(r=>r.json()).then(m=>{if(!m[k])return;loader.load('assets/tex/hires/'+m[k].file,t=>{t.colorSpace=THREE.SRGBColorSpace;material.map=t;material.color.set(0xffffff);material.needsUpdate=true;})}).catch(()=>reportLoadIssue('Hi-res moon texture','standard texture in use'));})(mn.n.toLowerCase(),mat);}
 if(mn.n==='Titan')addAtmoShell(mesh,r,0xf59e0b,0.85);
 if(mn.n==='Triton')addAtmoShell(mesh,r,0xf9a8d4,0.3);
 var ud={name:mn.n,type:'Moon of '+parent.el.name,fact:mn.f,grid:[['Parent planet',parent.el.name],['Diameter',mn.d.toLocaleString('en-US')+' km'],['Orbital period',Math.abs(mn.per).toFixed(mn.per<10?3:2)+' days'+(mn.per<0?' (retrograde)':'')],['Distance from parent',mn.dist.toLocaleString('en-US')+' km'],['Position status',mn.n==='Moon'?'Real — Astronomy Engine GeoVector, LROC texture (NASA)':'Calculated — mean orbit']],src:'Source: <a href="https://science.nasa.gov/solar-system/moons/" target="_blank" rel="noopener">NASA planetary satellite data</a>. Moon longitudes are propagated from mean orbital periods for the simulation date (approximate phase) — distances in the scene use the one proportional local scale (the same km rate for every moon and orbiter in the app), lifted only where a moon would otherwise intersect its planet or its rings.'};
 register(mn.n,mesh,ud);
 var rec={mn:mn,mesh:mesh,holder:holder,dVis:dVis,phase:(idx*2.399)%(Math.PI*2)}; moonRecs.push(rec); parent.moons.push(rec);
});
/* keep each moon system ordered & separated: no two moons share an orbit shell */
Object.keys(planetRecs).forEach(function(pid){var ms=planetRecs[pid].moons.slice().sort(function(a,b){return a.mn.dist-b.mn.dist});
 for(var i=1;i<ms.length;i++){var need=ms[i-1].dVis+0.62;if(ms[i].dVis<need)ms[i].dVis=need}});

/* asteroid belt + Kuiper belt */
(function(){function belt(n,r0,r1,y,c,size,op){var g=new THREE.BufferGeometry(),pos=new Float32Array(n*3);for(var i=0;i<n;i++){var a=Math.random()*Math.PI*2,r=r0+Math.random()*(r1-r0);pos.set([Math.cos(a)*r,(Math.random()-0.5)*y,Math.sin(a)*r],i*3)}g.setAttribute('position',new THREE.BufferAttribute(pos,3));var p=new THREE.Points(g,new THREE.PointsMaterial({size:size,color:c,map:dotTex,transparent:true,opacity:op,depthWrite:false}));solarGroup.add(p)}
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
 for(var i=0;i<EVENTS.length;i++){var ev=EVENTS[i];if(ev.t!=='Eclipse')continue;var t=Date.parse(ev.d+'T12:00:00Z');
  if(Math.abs(simMs-t)<=2*86400000)active=ev;
  if(t>=simMs-86400000&&(!nextEv||t<Date.parse(nextEv.d+'T12:00:00Z')))nextEv=ev;}
 /* merge the real searched eclipses: an active searched eclipse wins only
    when the static catalogue has none (they usually describe the same
    event — the catalogue entry carries the richer description) */
 astroEclipses().forEach(function(ev){
  if(Math.abs(simMs-ev.ms)<=2*86400000&&!active)active=ev;
  if(ev.ms>=simMs-86400000&&(!nextEv||ev.ms<Date.parse(nextEv.d+'T12:00:00Z')))nextEv=ev;});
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
/* ===== Real spacecraft models — every mission is its own recognisable low-poly craft,
   built from primitives and lit by the scene's sun light (MeshStandardMaterial), NOT a
   glowing dot. Models are stylised and enlarged far beyond true scale — a real probe is
   metres across and would be invisible at system scale; each info panel says so.
   A thin non-glowing reticle ring (normal blending, no additive glow) marks the craft at
   system distances so it can be found; up close the model itself is what you see. ===== */
var panelTexC=canvasTex(128,64,function(x,w,h){x.fillStyle='#16295e';x.fillRect(0,0,w,h);x.strokeStyle='rgba(147,197,253,.55)';x.lineWidth=1;for(var i=0;i<=8;i++){x.beginPath();x.moveTo(i*w/8,0);x.lineTo(i*w/8,h);x.stroke()}for(var j=0;j<=4;j++){x.beginPath();x.moveTo(0,j*h/4);x.lineTo(w,j*h/4);x.stroke()}});
var goldPanelTexC=canvasTex(128,64,function(x,w,h){x.fillStyle='#8a5a13';x.fillRect(0,0,w,h);x.strokeStyle='rgba(254,243,199,.5)';x.lineWidth=1;for(var i=0;i<=8;i++){x.beginPath();x.moveTo(i*w/8,0);x.lineTo(i*w/8,h);x.stroke()}for(var j=0;j<=4;j++){x.beginPath();x.moveTo(0,j*h/4);x.lineTo(w,j*h/4);x.stroke()}});
var ringTexC=canvasTex(128,128,function(x){x.strokeStyle='rgba(255,255,255,1)';x.lineWidth=6;x.beginPath();x.arc(64,64,50,0,7);x.stroke();x.fillStyle='rgba(255,255,255,1)';x.beginPath();x.arc(64,64,5,0,7);x.fill()});
function stdM(c,m,r){return new THREE.MeshStandardMaterial({color:c,metalness:m==null?0.65:m,roughness:r==null?0.42:r})}
var MAT_WHITE=stdM(0xf1f5f9,0.25,0.5), MAT_SILVER=stdM(0xb8c2cc,0.85,0.32), MAT_DARK=stdM(0x1f2937,0.6,0.5), MAT_GOLD=stdM(0xd4a017,0.9,0.3), MAT_GOLDFOIL=stdM(0xb45309,0.75,0.45), MAT_PANEL=new THREE.MeshStandardMaterial({map:panelTexC,metalness:0.55,roughness:0.35}), MAT_PANELGOLD=new THREE.MeshStandardMaterial({map:goldPanelTexC,metalness:0.55,roughness:0.4}), MAT_BLACK=stdM(0x0b0f16,0.4,0.6);
function part(parent,geo,mat,x,y,z,rx,ry,rz){var ms=new THREE.Mesh(geo,mat);ms.position.set(x||0,y||0,z||0);if(rx)ms.rotation.x=rx;if(ry)ms.rotation.y=ry;if(rz)ms.rotation.z=rz;parent.add(ms);return ms}
function dish(parent,r,mat,x,y,z,rx,ry,rz){var d=part(parent,new THREE.ConeGeometry(r,r*0.42,32,1,true),mat||MAT_WHITE,x,y,z,rx,ry,rz);d.material=(mat||MAT_WHITE);if(!mat)d.material=stdM(0xf1f5f9,0.3,0.45);d.material.side=THREE.DoubleSide;part(parent,new THREE.CylinderGeometry(0.02,0.02,r*0.9,6),MAT_DARK,x,y+r*0.3,z,rx,ry,rz);return d}
function panel(parent,w,h,mat,x,y,z,rz){return part(parent,new THREE.BoxGeometry(w,h,0.035),(mat||MAT_PANEL),x,y,z,0,0,rz||0)}
var MODEL_NOTES={
 iss:'Model: the real station’s layout — central truss, 8 gold-brown solar wings in 4 pairs, white pressurised modules and radiators. Enlarged & stylised.',
 hubble:'Model: Hubble’s silver 13 m tube, black aperture door, two gold solar panels and high-gain dish. Enlarged & stylised.',
 jwst:'Model: Webb’s gold hexagonal primary mirror (7 of 18 segments shown), silver kite-shaped sunshield and bus. Enlarged & stylised.',
 parker:'Model: Parker’s white carbon heat shield facing the Sun, instrument body and solar wings behind it. Enlarged & stylised.',
 juno:'Model: Juno’s hexagonal bus with its three huge solar-panel arms at 120°. Enlarged & stylised.',
 voyager1:'Model: Voyager’s 3.7 m white dish, equipment bus, RTG boom and long magnetometer boom. Enlarged & stylised.',
 voyager2:'Model: Voyager’s 3.7 m white dish, equipment bus, RTG boom and long magnetometer boom. Enlarged & stylised.',
 newhorizons:'Model: New Horizons’ 2.1 m dish on its gold triangular bus, RTG at the rear. Enlarged & stylised.',
 perseverance:'Model: the rover itself — body (“warm electronics box”), camera mast, 6 wheels and sample arm, riding on Mars. Enlarged enormously & stylised.',
 curiosity:'Model: the rover itself — car-sized body, camera mast, 6 rocker-bogie wheels and rear RTG fin, riding on Mars. Enlarged enormously & stylised.',
 mro:'Model: MRO’s bus, its large 3 m dish and two big solar panels. Enlarged & stylised.',
 maven:'Model: MAVEN’s bus with its two bent “gull-wing” solar arrays. Enlarged & stylised.',
 odyssey:'Model: Odyssey’s bus, dish and circular solar-array fan. Enlarged & stylised.',
 clipper:'Model: Europa Clipper’s vault bus, high-gain dish and its two enormous solar wings — the largest NASA planetary craft. Enlarged & stylised.',
 lucy:'Model: Lucy’s small bus flanked by its two huge circular solar arrays. Enlarged & stylised.'};
function buildCraftModel(cr){
 var g=new THREE.Group(), id=cr.id;
 if(id==='iss'){
  part(g,new THREE.BoxGeometry(3.8,0.09,0.09),MAT_SILVER,0,0,0);
  [-1.55,-0.52,0.52,1.55].forEach(function(px){panel(g,0.92,1.55,MAT_PANELGOLD,px,0,0.0);});
  part(g,new THREE.CylinderGeometry(0.17,0.17,1.0,14),MAT_WHITE,0,0,0,Math.PI/2);
  part(g,new THREE.CylinderGeometry(0.15,0.15,0.85,14),MAT_WHITE,-0.1,0,0,0,0,Math.PI/2);
  part(g,new THREE.SphereGeometry(0.19,14,14),MAT_SILVER,0.35,0,0.1);
  part(g,new THREE.BoxGeometry(0.7,1.05,0.02),MAT_WHITE,0,0,0.62); part(g,new THREE.BoxGeometry(0.7,1.05,0.02),MAT_WHITE,0,0,-0.62);
  part(g,new THREE.CylinderGeometry(0.03,0.03,0.8,6),MAT_SILVER,0.5,0.3,-0.3,0.7,0,0.8);
 } else if(id==='hubble'){
  part(g,new THREE.CylinderGeometry(0.27,0.27,1.35,20),MAT_SILVER,0,0,0,0,0,Math.PI/2);
  part(g,new THREE.CylinderGeometry(0.285,0.285,0.1,20),MAT_BLACK,0.7,0,0,0,0,Math.PI/2);
  part(g,new THREE.CylinderGeometry(0.2,0.27,0.25,20),MAT_GOLDFOIL,-0.78,0,0,0,0,Math.PI/2);
  panel(g,0.55,1.15,MAT_PANELGOLD,0,0.85,0); panel(g,0.55,1.15,MAT_PANELGOLD,0,-0.85,0);
  dish(g,0.2,MAT_WHITE,-0.3,0.35,0.3,0.9); part(g,new THREE.CylinderGeometry(0.02,0.02,0.5,6),MAT_SILVER,-0.3,0.2,0.15,0.5);
 } else if(id==='jwst'){
  var mir=new THREE.Group(); mir.position.set(0,0.42,0.1); mir.rotation.x=-0.5; g.add(mir);
  [[0,0],[0.34,0],[ -0.34,0],[0.17,0.3],[-0.17,0.3],[0.17,-0.3],[-0.17,-0.3]].forEach(function(hx){part(mir,new THREE.CylinderGeometry(0.17,0.17,0.05,6),MAT_GOLD,hx[0],hx[1],0)});
  part(g,new THREE.BoxGeometry(0.4,0.3,0.4),MAT_DARK,0,0.05,0);
  var sh=part(g,new THREE.PlaneGeometry(2.3,1.5),new THREE.MeshStandardMaterial({color:0xd7dde6,metalness:0.7,roughness:0.35,side:THREE.DoubleSide}),0,-0.42,0,Math.PI/2.25,0,Math.PI/4); sh.scale.set(1,0.72,1);
  dish(g,0.16,MAT_WHITE,0.3,-0.05,0.35,0.8);
 } else if(id==='voyager1'||id==='voyager2'){
  dish(g,0.85,MAT_WHITE,0,0.32,0);
  part(g,new THREE.CylinderGeometry(0.24,0.24,0.3,10),MAT_GOLDFOIL,0,-0.12,0);
  part(g,new THREE.CylinderGeometry(0.035,0.035,1.15,6),MAT_DARK,-0.55,-0.5,0,0,0,0.85);
  part(g,new THREE.CylinderGeometry(0.09,0.09,0.34,8),MAT_DARK,-0.95,-0.85,0);
  part(g,new THREE.CylinderGeometry(0.015,0.015,1.9,5),MAT_SILVER,0.8,-0.55,0,0,0,-0.95);
  part(g,new THREE.BoxGeometry(0.3,0.12,0.2),MAT_SILVER,0.25,-0.1,0.25);
 } else if(id==='newhorizons'){
  dish(g,0.62,MAT_WHITE,0,0.3,0);
  part(g,new THREE.CylinderGeometry(0.34,0.34,0.24,3),MAT_GOLD,0,-0.08,0);
  part(g,new THREE.CylinderGeometry(0.08,0.1,0.4,8),MAT_DARK,-0.3,-0.3,0,0,0,0.7);
 } else if(id==='parker'){
  part(g,new THREE.CylinderGeometry(0.52,0.52,0.09,24),MAT_WHITE,0,0,0.42);
  part(g,new THREE.CylinderGeometry(0.2,0.26,0.55,10),MAT_GOLDFOIL,0,0,0);
  panel(g,0.85,0.3,MAT_PANEL,0.62,-0.15,-0.1,0.5); panel(g,0.85,0.3,MAT_PANEL,-0.62,-0.15,-0.1,-0.5);
  part(g,new THREE.CylinderGeometry(0.03,0.03,0.5,6),MAT_SILVER,0,0.4,-0.2,0.4);
 } else if(id==='juno'){
  part(g,new THREE.CylinderGeometry(0.36,0.36,0.32,6),MAT_SILVER,0,0,0);
  part(g,new THREE.CylinderGeometry(0.12,0.12,0.2,10),MAT_GOLD,0,0.25,0);
  for(var a3=0;a3<3;a3++){var pg=new THREE.Group();pg.rotation.y=a3*Math.PI*2/3;g.add(pg);panel(pg,1.35,0.52,MAT_PANEL,1.05,0,0)}
  dish(g,0.2,MAT_WHITE,0,0.1,0.4,1.1);
 } else if(id==='mro'){
  part(g,new THREE.BoxGeometry(0.45,0.4,0.45),MAT_GOLDFOIL,0,0,0);
  dish(g,0.55,MAT_WHITE,0,0.45,0);
  panel(g,1.15,0.5,MAT_PANEL,0.95,0,0); panel(g,1.15,0.5,MAT_PANEL,-0.95,0,0);
 } else if(id==='maven'){
  part(g,new THREE.BoxGeometry(0.42,0.38,0.42),MAT_SILVER,0,0,0);
  dish(g,0.3,MAT_WHITE,0,0.38,0,0.3);
  panel(g,1.0,0.42,MAT_PANEL,0.85,0.22,0,0.55); panel(g,1.0,0.42,MAT_PANEL,-0.85,0.22,0,-0.55);
 } else if(id==='odyssey'){
  part(g,new THREE.BoxGeometry(0.4,0.36,0.4),MAT_GOLDFOIL,0,0,0);
  dish(g,0.42,MAT_WHITE,0,0.4,0);
  part(g,new THREE.CylinderGeometry(0.52,0.52,0.03,20),MAT_PANEL,-0.85,-0.1,0,0,0,Math.PI/2);
  part(g,new THREE.CylinderGeometry(0.025,0.025,0.6,6),MAT_SILVER,-0.5,-0.05,0,0,0,Math.PI/2);
 } else if(id==='clipper'){
  part(g,new THREE.BoxGeometry(0.5,0.55,0.5),MAT_GOLDFOIL,0,0,0);
  dish(g,0.5,MAT_WHITE,0,0.5,0);
  panel(g,1.7,0.6,MAT_PANEL,1.3,0,0); panel(g,1.7,0.6,MAT_PANEL,-1.3,0,0);
  part(g,new THREE.CylinderGeometry(0.04,0.04,0.7,6),MAT_SILVER,0.3,-0.5,0.3,0.6);
 } else if(id==='lucy'){
  part(g,new THREE.BoxGeometry(0.36,0.42,0.36),MAT_SILVER,0,0,0);
  part(g,new THREE.CylinderGeometry(0.78,0.78,0.035,26),MAT_PANEL,1.05,0,0,0,0,Math.PI/2);
  part(g,new THREE.CylinderGeometry(0.78,0.78,0.035,26),MAT_PANEL,-1.05,0,0,0,0,Math.PI/2);
  dish(g,0.24,MAT_WHITE,0,0.38,0,0.4);
 } else if(id==='perseverance'||id==='curiosity'){
  var bodyM=id==='perseverance'?MAT_WHITE:MAT_GOLDFOIL;
  part(g,new THREE.BoxGeometry(0.62,0.3,0.45),bodyM,0,0.22,0);
  part(g,new THREE.BoxGeometry(0.4,0.1,0.3),MAT_DARK,0,0.42,0);
  part(g,new THREE.CylinderGeometry(0.035,0.035,0.55,8),MAT_SILVER,-0.18,0.68,0.12);
  part(g,new THREE.BoxGeometry(0.2,0.13,0.13),MAT_WHITE,-0.18,0.98,0.12);
  [[-0.26,0.26],[0,0.28],[0.26,0.26],[-0.26,-0.26],[0,-0.28],[0.26,-0.26]].forEach(function(w2){part(g,new THREE.CylinderGeometry(0.12,0.12,0.07,14),MAT_BLACK,w2[0],0.12,w2[1],Math.PI/2)});
  part(g,new THREE.CylinderGeometry(0.03,0.03,0.55,6),MAT_SILVER,0.3,0.3,0.3,0.9,0,-0.5);
  if(id==='curiosity')part(g,new THREE.BoxGeometry(0.34,0.3,0.08),MAT_DARK,0,0.35,-0.3,0.35);
  else part(g,new THREE.CylinderGeometry(0.05,0.05,0.3,8),MAT_GOLD,0.2,0.5,-0.2,0,0,0.6);
 } else {
  part(g,new THREE.BoxGeometry(0.42,0.4,0.42),stdM(cr.color,0.6,0.45),0,0,0);
  dish(g,0.4,MAT_WHITE,0,0.42,0);
  panel(g,1.05,0.45,MAT_PANEL,0.85,0,0); panel(g,1.05,0.45,MAT_PANEL,-0.85,0,0);
 }
 /* locator reticle — a flat ring, normal blending, NO glow: visible at system range, unobtrusive up close */
 var ring=new THREE.Sprite(new THREE.SpriteMaterial({map:ringTexC,color:cr.color,transparent:true,opacity:0.55,depthWrite:false}));
 ring.scale.setScalar(cr.kind==='escape'?3.6:2.9); g.add(ring); g.userData.ring=ring;
 /* invisible-but-raycastable hit target at the model's centre */
 var hit=new THREE.Mesh(new THREE.SphereGeometry(2.4,10,10),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false}));
 g.add(hit); g.userData.hit=hit;
 return g;
}
function craftMarker(cr){return buildCraftModel(cr)}
CRAFT.forEach(function(cr){
 var mk=craftMarker(cr); craftGroup.add(mk);
 /* Models are built ~4 units wide; at system scale that made them swallow their
    planet. Scaled down here, and every orbit radius below is computed as
    planet radius + model reach + clearance, so a craft can NEVER touch its planet. */
 mk.scale.setScalar(cr.kind==='mars'?0.55:0.42);
 var hit=mk.userData.hit;
 var extra=[['3D model',MODEL_NOTES[cr.id]||'Stylised low-poly model — enlarged far beyond true scale so it can be seen at all.']];
 if(cr.kind==='escape'){extra=[['Distance from Sun','Calculated below'],['Reference',fmtAU(cr.refAU)+' AU on '+cr.refDate],['Velocity', (cr.auPerYr*4.74047).toFixed(2)+' km/s ('+cr.auPerYr+' AU/yr)'],['Direction','Ecliptic lon '+cr.lon+'°, lat '+cr.lat+'° (approx.)']]}
 if(cr.kind==='earth'){extra=[['Orbit',cr.alt],['Orbital period',cr.perMin+' minutes']]}
 if(cr.kind==='marsorbit'){extra=[['Orbit','Mars · ~'+Math.round(cr.perH*60)+' min period'],['Position status','Propagated at real period — phase approximate']]}
 if(cr.kind==='cruise'){extra=[['Cruise window',cr.launchDate+' → '+cr.arrivalDate],['Target',cr.target==='jupiterL4'?'Jupiter L4 Trojan cloud':'Jupiter system'],['Position status','ILLUSTRATIVE interpolation between real endpoint positions — not an ephemeris']]}
 if(cr.kind==='cruise'){
  var ld=(Date.parse(cr.launchDate)-J2000)/86400000, ad=(Date.parse(cr.arrivalDate)-J2000)/86400000;
  cr._p0=keplerPos(planetRecs.earth.el,ld);
  cr._p1=keplerPos(planetRecs.jupiter.el,ad);
  if(cr.target==='jupiterL4')cr._p1=cr._p1.clone().applyAxisAngle(new THREE.Vector3(0,1,0),Math.PI/3);
  var cgeo=new THREE.BufferGeometry().setFromPoints([cr._p0,cr._p0.clone().lerp(cr._p1,0.5).add(new THREE.Vector3(0,cr._p0.distanceTo(cr._p1)*0.14,0)),cr._p1]);
  craftGroup.add(new THREE.Line(cgeo,new THREE.LineBasicMaterial({color:cr.color,transparent:true,opacity:0.3})));
 }
 var ud={name:cr.name,type:'Spacecraft',fact:cr.f,grid:[['Launched',cr.launch],['Status',cr.status]].concat(extra).concat([['Feed',(cr.id==='iss'||cr.id==='hubble')?'SGP4 — satellite.js propagation of CelesTrak TLEs':'CALCULATED — not live telemetry']]),src:'Source: '+cr.src+'. '+(cr.id==='iss'||cr.id==='hubble'?'Position is SGP4-propagated from CelesTrak two-line elements for the simulation date (TLE epoch near the present day; accuracy fades as the clock travels far from it).':'Position is propagated from documented reference data for the simulation date. This page has no live telemetry feed and never labels a calculation as one.'),craft:cr};
 hit.userData=ud; ud.obj=hit;
 REG[cr.name.toLowerCase()]={obj:hit,ud:ud}; pickables.push(hit);
 var el=document.createElement('div');el.className='label';el.textContent=cr.name;labelsEl.appendChild(el);labelItems.push({obj:mk,el:el,name:cr.name,ud:ud,craft:true});
 craftRecs[cr.id]={cr:cr,grp:mk,core:hit,ud:ud};
 /* Orbiters fly the ONE proportional local scale (LOCAL_K on their real
    orbit radius in km), floored only by the no-collision rule — the
    enlarged model must clear its planet. The radius is computed ONCE here
    and stored on the record: the ring drawn below and updatePositions()
    both fly exactly this value, so the drawn path and the flown path can
    never drift apart. ISS reach 0.85 (its truss half-span at scene scale),
    Hubble 0.60, Mars orbiters 0.65. */
 if(cr.kind==='earth')cr._orbR=craftOrbitR(cr,planetRecs.earth.el.vr,cr.id==='iss'?0.85:0.60);
 if(cr.kind==='marsorbit')cr._orbR=craftOrbitR(cr,planetRecs.mars.el.vr,0.65);
 /* visible orbit ring for planet orbiters — drawn in the parent's own frame, at the
    exact radius updatePositions() flies, so the clearance gap is there to see */
 if(cr.kind==='earth'||cr.kind==='marsorbit'){
  var host=cr.kind==='earth'?planetRecs.earth:planetRecs.mars;
  var orr=cr._orbR;
  var osq=cr.kind==='earth'?0.42:0.85, opts=[];
  for(var ok=0;ok<=120;ok++){var oa=ok/120*Math.PI*2;opts.push(new THREE.Vector3(Math.cos(oa)*orr,Math.sin(oa)*orr*osq,Math.sin(oa)*orr))}
  var ol=new THREE.Line(new THREE.BufferGeometry().setFromPoints(opts),new THREE.LineBasicMaterial({color:cr.color,transparent:true,opacity:0.4}));
  host.tiltG.add(ol); orbitLines.push(ol);
 }
 if(cr.kind==='escape'){
  var dirv=new THREE.Vector3(Math.cos(cr.lat*D2R)*Math.cos(cr.lon*D2R),Math.sin(cr.lat*D2R),Math.cos(cr.lat*D2R)*Math.sin(cr.lon*D2R));
  var p0=dirv.clone().multiplyScalar(dispDist(5)); var p1=dirv.clone().multiplyScalar(dispDist(cr.refAU));
  var line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([p0,p1]),new THREE.LineBasicMaterial({color:cr.color,transparent:true,opacity:0.35})); craftGroup.add(line);
 }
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
   no-collision floor radius, since the true radius x LOCAL_K would sit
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
  var rr=Math.max(km*LOCAL_K,cr&&cr._orbR?cr._orbR:2.6);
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
 var trapLight=new THREE.PointLight(0xffd9d0,1200,0,1.55); trapHome.add(trapLight);
 var trapPlanets=new THREE.Group(); trapPlanets.visible=false; trapHome.add(trapPlanets); exoSysPlanets.trappist=trapPlanets;
 var star=new THREE.Mesh(new THREE.SphereGeometry(3,32,32),new THREE.MeshBasicMaterial({color:0xfb7185})); trapHome.add(star);
 var sg=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xfb7185,transparent:true,opacity:0.7,depthWrite:false,blending:THREE.AdditiveBlending})); sg.scale.setScalar(16); trapHome.add(sg);
 register('TRAPPIST-1',star,{name:'TRAPPIST-1',sysId:'trappist',type:'Star · ultra-cool red dwarf',fact:'A red dwarf only slightly larger than Jupiter, 39.5 light-years away in Aquarius, hosting seven Earth-sized planets — more than any other known system of its kind. Planet distances here are illustrative (log-spaced); periods and radii are the real NASA Exoplanet Archive values.',grid:[['Distance','39.5 ly'],['Direction','RA 23h 06m · Dec −05° 02′ (J2000) — the system sits at its real place in the one scene'],['Planets','7 confirmed'],['Spectral type','M8V'],['Discovered','2016–2017 (transit)']],src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'});
 TRAPPIST.forEach(function(tp,i){
  var d=8+i*5.2, r=0.55+tp[2]*0.55;
  var m=new THREE.Mesh(new THREE.SphereGeometry(r,24,24),new THREE.MeshStandardMaterial({color:[0x93c5fd,0xfca5a5,0xd6d3d1,0x4ade80,0x7dd3fc,0xa5b4fc,0xe7e5e4][i],roughness:0.8}));
  var pts=[];for(var k=0;k<=90;k++){var a=k/90*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(a)*d,0,Math.sin(a)*d))}
  trapPlanets.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x475569,transparent:true,opacity:0.6})));
  trapPlanets.add(m);
  var ex=EXO[1];
  var ud={name:'TRAPPIST-1 '+tp[0],type:'Exoplanet · TRAPPIST-1 system',sysId:'trappist',fact:tp[0]==='e'?ex.f:'One of seven Earth-sized worlds around TRAPPIST-1. Real period, radius and mass shown; its spacing in this view is illustrative so the whole system fits on screen.',grid:[['Host star','TRAPPIST-1'],['Distance from Earth','39.5 ly'],['Orbital period',tp[1]+' days'],['Radius',tp[2]+' R⊕'],['Mass',tp[3]],['Discovery','2017 · Transit'],['Habitable zone',(tp[0]==='d'||tp[0]==='e'||tp[0]==='f')?'Yes (conservative/optimistic)':'No']],src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'};
  register('TRAPPIST-1 '+tp[0],m,ud); exoRecs.push({mesh:m,d:d,per:tp[1],phase:i*1.7});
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
 if(dm.img){sp.scale.setScalar(dobj.s*1.8);loader.load(dm.img,function(t){t.colorSpace=THREE.SRGBColorSpace;sp.material.map=t;sp.material.color.set(0xffffff);sp.material.needsUpdate=true},undefined,function(){})}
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
 deepGroup.add(new THREE.Points(g,new THREE.PointsMaterial({size:1.9,map:dotTex,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0.6})));
}).catch(function(){reportLoadIssue('Deep-sky catalogue','catalogue points unavailable')});
var GALC=null,GALN=null;   // galactic centre position + disc normal, exposed by the builder below so the Milky Way view can frame the disc itself
var milkyGroup=new THREE.Group(); scene.add(milkyGroup);
(function(){
 var N=15000,pos=new Float32Array(N*3),col=new Float32Array(N*3),c=new THREE.Color();
 for(var i=0;i<N;i++){var arm=i%3, t=Math.pow(Math.random(),0.65), ang=arm*2.1+t*4.4+(Math.random()-0.5)*0.55, r=14+t*300;
  pos.set([Math.cos(ang)*r,(Math.random()-0.5)*(16*(1-t)+3),Math.sin(ang)*r],i*3);
  c.set(t<0.25?0xfde68a:t<0.6?0xffffff:0x93c5fd); col.set([c.r,c.g,c.b],i*3)}
 var g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3));
 var pts=new THREE.Points(g,new THREE.PointsMaterial({size:3.4,map:dotTex,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0.9}));
 milkyGroup.add(pts);
 var core=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xfbbf24,transparent:true,opacity:0.8,depthWrite:false,blending:THREE.AdditiveBlending})); core.scale.setScalar(34); milkyGroup.add(core);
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
 root.traverse(function(o){var m=o.material;if(!m)return;
  if(m.uniforms&&m.uniforms.a)m.uniforms.a.value=(m.userData.__bA||0)*f;
  else if(typeof m.opacity==='number')m.opacity=(m.userData.__bOp!==undefined?m.userData.__bOp:1)*f})}
var layerCur={stars:1,deep:1,milky:1,cosmic:0}, layerTagged=false;
function sstep(a,b,x){var t=(x-a)/(b-a);t=t<0?0:t>1?1:t;return t*t*(3-2*t)}
function updateLayerFades(dt){
 if(!layerTagged){layerTagged=true;[starsGroup,deepGroup,milkyGroup,cosmicGroup].forEach(tagLayerMats)}
 var camR=camera.position.length();
 var webD=sstep(6000,7000,camR), mvD=sstep(6900,7700,camR);
 /* Each scale must LOOK like itself: the far views used to cross-fade at
    0.3–0.6, so stars, galaxy disc, deep-sky photos and web all showed at
    once in every view and every view read as the same starfield. Now the
    active scale sits at full strength and the others fall to a whisper. */
 var T={stars:0.7,deep:0.35,milky:0.4,cosmic:0.5};
 if(mode==='stars'){T.stars=1;T.deep=0.15;T.milky=0.15;T.cosmic=0.4}
 else if(mode==='exo'){T.stars=0.9;T.deep=0.2;T.milky=0.2;T.cosmic=0.35}
 else if(mode==='deep'){T.deep=1;T.milky=0.12;T.cosmic=0.45;T.stars=0.25}
 else if(mode==='milkyway'){T.milky=1;T.deep=0.2;T.cosmic=0.2;T.stars=0.35}
 else if(mode==='cosmic'){T.cosmic=1;T.deep=0.55;T.milky=0.2;T.stars=0.35}
 else if(mode==='interstellar'){T.stars=0.55;T.deep=0.08;T.milky=0.1;T.cosmic=0.3}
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
 for(var hs=0;hs<helioShells.length;hs++){var hsh=helioShells[hs];hsh.mat.uniforms.a.value=hsh.base*sstep(hsh.r*0.85,hsh.r*1.15,camR)}
 if(edgeShellMat)edgeShellMat.userData.__bA=0.5*sstep(6250,6950,camR);
 var k=Math.min(1,dt*2.4);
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
  var lp=[];segs.forEach(function(s){lp.push(s[0].x,s[0].y,s[0].z,s[1].x,s[1].y,s[1].z)});
  var lg=new THREE.BufferGeometry(); lg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(lp),3));
  cosmicGroup.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0xa78bfa,transparent:true,opacity:0.24,blending:THREE.AdditiveBlending,depthWrite:false})));
  var pp=[],pc=[],cA=new THREE.Color(0xc4b5fd),cB=new THREE.Color(0xf5d0fe),cC=new THREE.Color(0xf0abfc),tc=new THREE.Color();
  segs.forEach(function(s){for(var k=0;k<22;k++){var t=k/22;
   var pv=new THREE.Vector3(s[0].x+(s[1].x-s[0].x)*t+(rnd()-0.5)*16,s[0].y+(s[1].y-s[0].y)*t+(rnd()-0.5)*16,s[0].z+(s[1].z-s[0].z)*t+(rnd()-0.5)*16);
   if(pv.distanceTo(voidPos)<110)continue; pp.push(pv.x,pv.y,pv.z); var u=rnd(); tc.copy(u<0.45?cA:u<0.75?cB:cC); pc.push(tc.r,tc.g,tc.b)}});
  for(var f=0;f<700;f++){var th2=rnd()*Math.PI*2,ph2=Math.acos(2*rnd()-1),rr2=380+rnd()*500;
   var fv=new THREE.Vector3(rr2*Math.sin(ph2)*Math.cos(th2),rr2*Math.cos(ph2)*0.7,rr2*Math.sin(ph2)*Math.sin(th2));
   if(fv.distanceTo(voidPos)<110)continue; pp.push(fv.x,fv.y,fv.z); tc.copy(cA).multiplyScalar(0.55); pc.push(tc.r,tc.g,tc.b)}
  var pg=new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pp),3)); pg.setAttribute('color',new THREE.BufferAttribute(new Float32Array(pc),3));
  cosmicGroup.add(new THREE.Points(pg,new THREE.PointsMaterial({size:3.1,map:dotTex,vertexColors:true,transparent:true,opacity:0.62,blending:THREE.AdditiveBlending,depthWrite:false})));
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
var ISM_DIR=new THREE.Vector3(0.83,-0.14,0.42).normalize();
(function(){
 function shell(r,color,op,name,ud){var m=bubbleShell(r,color,op*2.8);solarGroup.add(m);helioShells.push({mat:m.material,base:op*2.8,r:r});register(name,m,ud);labelItems[labelItems.length-1].inter=true;   // smooth fresnel bubble — the old wireframe sphere was the green grid cage in the user's screenshot; updateLayerFades distance-gates it so its rim never rings the solar system from inside
  var pi=pickables.indexOf(m);if(pi>=0)pickables.splice(pi,1);return m}   // shells are scenery — never block clicks to the Voyagers inside them
 shell(dispDist(94),0x38bdf8,0.15,'Termination shock (94 AU)',{name:'Termination shock (94 AU)',view:'interstellar',type:'Interstellar · heliosphere boundary',fact:'Where the solar wind, supersonic for its whole journey, abruptly slows to subsonic speeds as it begins to feel the interstellar medium. Voyager 1 crossed it in December 2004 at 94.0 AU; Voyager 2 crossed in 2007 at 83.7 AU — the boundary is not a perfect sphere, which is why the two crossings differ.',grid:[['Voyager 1 crossing','Dec 2004 · 94.0 AU'],['Voyager 2 crossing','2007 · 83.7 AU'],['Solar wind beyond it','Slows, heats, turns'],['View scale','Same one scene — the Solar System’s true proportional AU scale (1 AU = 20 units); the real planets orbit inside this shell']],src:'Source: <a href="https://science.nasa.gov/mission/voyager/" target="_blank" rel="noopener">NASA Voyager mission</a>.'});
 shell(dispDist(120),0x4ade80,0.22,'Heliopause (120 AU)',{name:'Heliopause (120 AU)',view:'interstellar',type:'Interstellar · the edge of the Sun’s bubble',fact:'The true border of interstellar space: beyond it, the solar wind stops and the plasma, particles and magnetic field are those of the local interstellar medium. Voyager 1 crossed on 25 Aug 2012 — the first human-made object in interstellar space. Its plasma instrument had failed, so the crossing was proven by a solar eruption’s ripples and galactic cosmic rays, not a direct wind reading. In this one universe the shell wraps the actual solar system — zoom in through it and the real planets are inside, and both Voyagers fly outside it.',grid:[['Voyager 1 crossing','25 Aug 2012 · ~121.6 AU'],['Voyager 2 crossing','5 Nov 2018 · ~119 AU'],['Beyond it','Interstellar medium — other stars’ winds'],['View scale','Same one scene — the Solar System’s true proportional AU scale (1 AU = 20 units); the real planets orbit inside this shell, both Voyagers outside it']],src:'Source: <a href="https://science.nasa.gov/mission/voyager/" target="_blank" rel="noopener">NASA Voyager mission</a>.'});
 /* Oort cloud — a spherical shell of icy bodies, ~2,000 to ~100,000 AU */
 var N=2600,opos=new Float32Array(N*3);
 for(var i=0;i<N;i++){var th=Math.random()*Math.PI*2,ph=Math.acos(2*Math.random()-1),rr=oortR(2000)+Math.random()*(oortR(100000)-oortR(2000));opos.set([rr*Math.sin(ph)*Math.cos(th),rr*Math.cos(ph)*0.82,rr*Math.sin(ph)*Math.sin(th)],i*3)}
 var og=new THREE.BufferGeometry(); og.setAttribute('position',new THREE.BufferAttribute(opos,3));
 solarGroup.add(new THREE.Points(og,new THREE.PointsMaterial({size:1.6,map:dotTex,color:0xbae6fd,transparent:true,opacity:0.65,depthWrite:false})));
 var omk=new THREE.Sprite(new THREE.SpriteMaterial({map:ringTexC,color:0xbae6fd,transparent:true,opacity:0.8,depthWrite:false})); omk.scale.setScalar(7); omk.position.set(oortR(10000),26,0); solarGroup.add(omk);
 register('Oort cloud',omk,{name:'Oort cloud',view:'interstellar',type:'Interstellar · comet reservoir',fact:'A vast spherical shell of perhaps trillions of icy bodies left over from the planets’ formation, stretching from ~2,000 AU to ~100,000 AU — nearly a third of the way to Proxima Centauri. Passing stars and the galactic tide occasionally knock one inward: that is where long-period comets come from. No Oort object has ever been seen directly; its existence is inferred from comet orbits (Oort, 1950). The marker sits at 10,000 AU on the shell’s log scale — and the whole shell wraps the real solar system in this same scene.',grid:[['Inner edge','~2,000 AU'],['Outer edge','~100,000 AU (~1.6 ly)'],['Bodies','Trillions (estimated)'],['Directly observed','None — inferred from comets'],['View scale','LOGARITHMIC shell beyond the heliopause — labelled; inside Proxima’s distance, as in reality']],src:'Source: <a href="https://science.nasa.gov/solar-system/comets/" target="_blank" rel="noopener">NASA — comets & the Oort cloud</a>.'});
 labelItems[labelItems.length-1].inter=true;
 /* interstellar wind — particles of the local interstellar medium streaming past */
 ismBase=new Float32Array(ISM_N*3); ismPhase=new Float32Array(ISM_N);
 for(var j=0;j<ISM_N;j++){var bx=(Math.random()-0.5)*5600,by=(Math.random()-0.5)*2400,bz=(Math.random()-0.5)*5600;ismBase.set([bx,by,bz],j*3);ismPhase[j]=Math.random()*1400}
 var ig=new THREE.BufferGeometry(); ig.setAttribute('position',new THREE.BufferAttribute(ismBase.slice(),3));
 ismPts=new THREE.Points(ig,new THREE.PointsMaterial({size:5,map:dotTex,color:0x93c5fd,transparent:true,opacity:0.5,depthWrite:false})); solarGroup.add(ismPts);
 /* The two Voyagers are NOT rebuilt here — the very same 3D models from the
    Spacecraft fleet already fly in this group at their calculated dispDist
    positions (~3,254 / ~2,766 units at their 2025 reference distances, climbing yearly), outside the heliopause shell (~2,400 units).
    One universe, one Voyager 1. */
 /* the nearest star, in its real direction, at the unified log-scale distance —
    the same point where the Nearby Stars Proxima and its exoplanet system sit */
 var pp=radecVec(14.495,-62.68,uniLy(4.2465));
 var pm=new THREE.Mesh(new THREE.SphereGeometry(2.2,16,16),new THREE.MeshBasicMaterial({color:0xf87171})); pm.position.copy(pp); solarGroup.add(pm);
 var pgl=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xf87171,transparent:true,opacity:0.8,depthWrite:false,blending:THREE.AdditiveBlending})); pgl.scale.setScalar(13); pm.add(pgl);
 solarGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),pp.clone()]),new THREE.LineBasicMaterial({color:0xf87171,transparent:true,opacity:0.22})));
 register('Proxima Centauri — 4.24 ly this way',pm,{name:'Proxima Centauri — 4.24 ly this way',view:'interstellar',type:'Interstellar · nearest star',fact:'The nearest star to the Sun: 4.2465 light-years — 268,000 AU — in this real direction (RA 14h 29m, Dec −62° 41′). On the unified log scale it sits just beyond the Oort cloud’s shell — exactly where the Nearby Stars view and the Proxima exoplanet system place it, because it is the same point in the same universe. At Voyager 1’s speed, the trip would take ~73,000 years.',grid:[['Distance','4.2465 ly · 268,000 AU'],['Direction','Real RA / Dec (J2000)'],['At Voyager 1 speed','~73,000 years'],['View scale','Unified LOGARITHMIC ly scale — the one scene scale beyond the planets']],src:'Sources: <a href="https://simbad.cds.unistra.fr/simbad/" target="_blank" rel="noopener">SIMBAD</a> parallax; <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'});
 labelItems[labelItems.length-1].inter=true;
})();
function updateInterstellar(){
 /* only the interstellar wind animates here now — the Voyagers are flown by
    the main spacecraft engine in the same group */
 if(ismPts){var pa=ismPts.geometry.attributes.position;var drift=(visT*38)%1400;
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
 var sysLight=new THREE.PointLight(0xffffff,1200,0,1.55); grp.add(sysLight);
 var planetsG=new THREE.Group(); planetsG.visible=false; grp.add(planetsG); exoSysPlanets[sys.id]=planetsG;
 var scol=new THREE.Color(sys.col);
 var star=new THREE.Mesh(new THREE.SphereGeometry(sys.starR,28,28),new THREE.MeshBasicMaterial({color:scol})); grp.add(star);
 var sg=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:scol,transparent:true,opacity:0.7,depthWrite:false,blending:THREE.AdditiveBlending})); sg.scale.setScalar(sys.starR*5.5); grp.add(sg);
 var hud={name:sys.host,type:'Star · '+sys.sp,sysId:sys.id,fact:'Host star of the '+sys.host+' system, '+sys.dist+' from Earth. '+(sys.candidate?'Its planets are radial-velocity CANDIDATES — reported signals, not yet confirmed; they are labelled as candidates everywhere in this app.':'All planets here are confirmed entries in the NASA Exoplanet Archive.')+' In the one universe it sits at its real distance (log scale) and real RA/Dec direction from the Sun, among the nearby stars; planet spacing inside the system is illustrative (log-spaced) so the whole system fits on screen — periods, radii and masses are the real archive values.',grid:[['Distance from Earth',sys.dist],['Direction','RA/Dec (J2000) — placed at its real direction from the Sun'],['Spectral type',sys.sp],['Planets shown',sys.planets.length+(sys.candidate?' (candidates)':' confirmed')],['Catalogue','NASA Exoplanet Archive'],['View scale','Illustrative spacing inside the system · real periods & sizes (relative)']],src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>.'};
 register(sys.host,star,hud); exoSysHosts[sys.id]=hud;
 sys.planets.forEach(function(pl,i){
  var d=7.5+i*5.4+Math.log10(pl.per+1)*2.2, rVis=0.45+Math.min(pl.radRe||2,4)*0.42;
  var m=new THREE.Mesh(new THREE.SphereGeometry(rVis,24,24),new THREE.MeshStandardMaterial({color:i%3===0?0x7dd3fc:i%3===1?0x4ade80:0xfca5a5,roughness:0.85}));
  var pts=[];for(var k=0;k<=90;k++){var a=k/90*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(a)*d,0,Math.sin(a)*d))}
  planetsG.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x475569,transparent:true,opacity:0.6})));
  planetsG.add(m);
  var perStr=pl.per<1000?pl.per+' days':(pl.per/365.25).toFixed(2)+' years ('+pl.per.toLocaleString('en-US')+' days)';
  var pud={name:pl.n,type:'Exoplanet · '+sys.host+' system',sysId:sys.id,fact:(pl.status?pl.status+'. ':'')+'A '+(pl.hz.indexOf('Yes')===0?'habitable-zone':'catalogued')+' world around '+sys.host+', '+sys.dist+' away. Values below are the NASA Exoplanet Archive figures'+(pl.mass.indexOf('minimum')>=0?' — “minimum” masses come from radial velocity, which measures mass × sin(inclination)':'')+'.',grid:[['Host star',sys.host],['Distance from Earth',sys.dist],['Orbital period',perStr],['Radius',pl.rad],['Mass',pl.mass],['Discovery',pl.yr+' · '+pl.method],['Habitable zone',pl.hz]].concat(pl.status?[['Status',pl.status]]:[]),src:'Source: <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noopener">NASA Exoplanet Archive</a>. Position in this system view is illustrative; orbital period is real and drives its motion here.'};
  register(pl.n,m,pud); exoRecs.push({mesh:m,d:d,per:pl.per,phase:i*1.9+sys.id.length});
 });
});
exoSysHosts.trappist=REG['trappist-1'].ud;

/* ================= POSITION ENGINE ================= */
var tmpV=new THREE.Vector3(), tmpV2=new THREE.Vector3();
function craftAU(cr,d){var yrs=(simMs-Date.parse(cr.refDate))/(365.25*86400000);return cr.refAU+cr.auPerYr*yrs}
function updatePositions(){
 var d=simDays();
 Object.keys(planetRecs).forEach(function(id){var rec=planetRecs[id];var p=keplerPos(rec.el,d);rec.tiltG.position.copy(p);
  /* while the Falcon is on the pad, Earth's spin is held so the launch site
     stays fixed on the ground it stands on; everything else keeps moving */
  if(!(id==='earth'&&launchActive)){rec.mesh.rotation.y=(d*24/rec.el.rotH)*Math.PI*2; if(rec.clouds)rec.clouds.rotation.y=(d*24/rec.el.rotH)*0.55+0.4;}});
 sun.rotation.y=d*0.09;
 moonRecs.forEach(function(mr){
  /* THE MOON flies its REAL geocentric position (Astronomy Engine
     GeoVector — the same lunar theory behind its eclipse predictions),
     at its real distance on the shared LOCAL_K rate, floored only by the
     no-collision rule. Every other moon keeps its mean-orbit propagation. */
  if(mr.mn.n==='Moon'){
   var spmoon=window.UniverseEphemeris?.get('spice-moon',simMs);
   if(spmoon){var spvec=new THREE.Vector3(...spmoon);mr.mesh.position.copy(spvec.normalize().multiplyScalar(Math.max(new THREE.Vector3(...spmoon).length()*LOCAL_K,planetRecs.earth.el.vr+1.1)));mr.mesh.rotation.y=d*0.5;return;}
   try{var gv=Astronomy.GeoVector('Moon',new Date(simMs),false);
    var gye=gv.y*CEPS+gv.z*SEPS, gze=-gv.y*SEPS+gv.z*CEPS;
    var goff=new THREE.Vector3(gv.x,gze,-gye), gkm=goff.length()*AU_KM;
    var grr=Math.max(gkm*LOCAL_K,planetRecs.earth.el.vr+1.1);
    mr.mesh.position.copy(goff.normalize().multiplyScalar(grr)); mr.mesh.rotation.y=d*0.5; return;
   }catch(e){}
  }
  var measured=window.UniverseEphemeris&&UniverseEphemeris.get(mr.mn.n.toLowerCase(),simMs);if(measured){var ep=new THREE.Vector3(...measured);var actual=ep.length()*LOCAL_K;mr.mesh.position.copy(ep.normalize().multiplyScalar(Math.max(actual,planetRecs[mr.mn.p].el.vr+1.1)));mr.mesh.rotation.y=d*0.5;return;}
  var ang=mr.phase+(d/mr.mn.per)*Math.PI*2;mr.mesh.position.set(Math.cos(ang)*mr.dVis,Math.sin(ang)*mr.dVis*0.18,Math.sin(ang)*mr.dVis);mr.mesh.rotation.y=d*0.5;});
 var hp=keplerPos(HALLEY,d); halleyMesh.position.copy(hp);
 if(halleyMesh.position.length()<8.2)halleyMesh.position.setLength(8.2);   // perihelion 0.586 AU would otherwise dive inside the Sun mesh — clamped outside it, real value in its panel
 /* spacecraft */
 var earthP=planetRecs.earth.tiltG.position, jupP=planetRecs.jupiter.tiltG.position, marsP=planetRecs.mars.tiltG.position;
 Object.keys(craftRecs).forEach(function(id){var R=craftRecs[id],cr=R.cr;
  if(cr.kind==='earth'){var sgp=sgpOffset(cr.id);
   if(sgp){R.grp.position.copy(earthP).add(sgp)}
   else{var per=cr.perMin/1440;var ang=(d/per)*Math.PI*2+(cr.id==='hubble'?2.1:0);var rr=cr._orbR;
   R.grp.position.copy(earthP).add(tmpV.set(Math.cos(ang)*rr,Math.sin(ang)*rr*0.42,Math.sin(ang)*rr));}}
  else if(cr.kind==='l2'){var dirv=earthP.clone().normalize();R.grp.position.copy(earthP).add(dirv.multiplyScalar(1500000*LOCAL_K));}   // Webb at Sun–Earth L2: a real 1.5M km from Earth on the same proportional rate — ~3.9× farther out than the Moon, as in reality
  else if(cr.kind==='sunorbit'){var el2={a:cr.a,e:cr.e,I:8,L:40,lp:280,om:100,period:cr.period};R.grp.position.copy(keplerPos(el2,d));
   /* Parker's real perihelion (0.046 AU) falls inside the Sun mesh — clamp
      the display path outside the Sun + model + margin. Real values stay in its panel. */
   if(R.grp.position.length()<7.0)R.grp.position.setLength(7.0);}
  else if(cr.kind==='jupiter'){var ang2=(d/cr.per)*Math.PI*2;var jr=localOrbitR(planetRecs.jupiter.el.vr,75692);R.grp.position.copy(jupP).add(tmpV.set(Math.cos(ang2)*jr,Math.sin(ang2)*jr*0.33,Math.sin(ang2)*jr));}   // Juno: real perijove orbit radius ~75,700 km on the same proportional rate
  else if(cr.kind==='mars'){var off=cr.off||[0.9,0.85,0.5];var ov=tmpV.set(off[0],off[1],off[2]).normalize().multiplyScalar(planetRecs.mars.el.vr+0.02);
   R.grp.position.copy(marsP).add(ov); R.grp.quaternion.setFromUnitVectors(YAXIS,ov.clone().normalize());}
  else if(cr.kind==='marsorbit'){var perD=cr.perH/24;var ph=(cr.id==='maven'?1.9:cr.id==='odyssey'?4.0:0);var ang3=ph+(d/perD)*Math.PI*2;var rr3=cr._orbR;
   R.grp.position.copy(marsP).add(tmpV.set(Math.cos(ang3)*rr3,Math.sin(ang3)*rr3*0.85,Math.sin(ang3)*rr3));}
  else if(cr.kind==='cruise'){var f=(simMs-Date.parse(cr.launchDate))/(Date.parse(cr.arrivalDate)-Date.parse(cr.launchDate));f=Math.max(0,Math.min(1,f));
   R.grp.position.copy(cr._p0).lerp(cr._p1,f);R.grp.position.y+=Math.sin(f*Math.PI)*cr._p0.distanceTo(cr._p1)*0.14;}
  else if(cr.kind==='escape'){var au=craftAU(cr,d);var dirv=new THREE.Vector3(Math.cos(cr.lat*D2R)*Math.cos(cr.lon*D2R),Math.sin(cr.lat*D2R),Math.cos(cr.lat*D2R)*Math.sin(cr.lon*D2R));R.grp.position.copy(dirv.multiplyScalar(dispDist(Math.max(au,1))));}
  /* slow tumble so the model's shape reads in 3D (rovers stay planted on Mars);
     the locator reticle fades out once you are close enough to see the craft itself */
  if(cr.kind!=='mars')R.grp.rotation.y=(cr.id.length*1.37)+(d*0.3)%(Math.PI*2);
  if(R.grp.userData.ring)R.grp.userData.ring.material.opacity=camera.position.distanceTo(R.grp.position)<17?0:0.55;
 });
 exoRecs.forEach(function(x){var ang=x.phase+(d/x.per)*Math.PI*2;if(x.parent){x.mesh.position.set(Math.cos(ang)*x.d,0,Math.sin(ang)*x.d)}else{x.mesh.position.set(Math.cos(ang)*x.d,0,Math.sin(ang)*x.d)}});
 updateEclipseGeometry();
 updateInterstellar();
 updateShip();
}
/* ================= LIVE DISTANCE TELEMETRY =================
   Every number below is recomputed from the same simulation clock and the same
   JPL elements as the 3D scene — real AU geometry via keplerAU(), never the
   compressed display scale, and never labelled a live radio feed. */
function setTel(id,v){var e=document.getElementById(id);if(e)e.textContent=v}
function dirvOf(cr){return new THREE.Vector3(Math.cos(cr.lat*D2R)*Math.cos(cr.lon*D2R),Math.sin(cr.lat*D2R),Math.cos(cr.lat*D2R)*Math.sin(cr.lon*D2R))}
function moonDistKm(){
 /* real geocentric distance from the same GeoVector that flies the Moon */
 if(typeof Astronomy!=='undefined'){try{var gv=Astronomy.GeoVector('Moon',new Date(simMs),false);return Math.sqrt(gv.x*gv.x+gv.y*gv.y+gv.z*gv.z)*AU_KM}catch(e){}}
 var cyc=((simDays()%27.5546)+27.5546)%27.5546;return 384400-21000*Math.cos(cyc/27.5546*Math.PI*2)}   // fallback: anomalistic month 27.5546 d, perigee ≈356,400 km ↔ apogee ≈406,700 km
function updateTelemetry(){
 var d=simDays();
 var eAU=keplerAU(planetRecs.earth.el,d), mAU=keplerAU(planetRecs.mars.el,d);
 var esAU=eAU.length(), emAU=eAU.distanceTo(mAU), mdKm=moonDistKm();
 setTel('telES',esAU.toFixed(3)+' AU · '+fmtLight(esAU*AU_KM));
 setTel('telEM',emAU.toFixed(2)+' AU · '+fmtLight(emAU*AU_KM));
 setTel('telMoon','≈'+fmtKm(mdKm)+' · '+fmtLight(mdKm));
 setTel('telISS',SGP.issAlt!=null?(SGP.issAlt.toFixed(0)+' km · '+SGP.issVel.toFixed(2)+' km/s'):'408 km · 7.66 km/s');
 var v1=craftRecs.voyager1.cr, v2=craftRecs.voyager2.cr, a1=craftAU(v1), a2=craftAU(v2);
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
 var sk=document.getElementById('telSelK');if(sk)sk.textContent=selK;
 var tp=document.getElementById('telemetry');if(tp)tp.classList.toggle('frozen',paused);
}
/* Moon phase from sim clock — Astronomy Engine's real phase angle when
   available (0° = new, 90° = first quarter, 180° = full), with the
   synodic-month estimate (new moon 2000-01-06 18:14 UTC) as fallback */
function moonPhaseName(age){return age<1.85?'New Moon':age<5.54?'Waxing Crescent':age<9.23?'First Quarter':age<12.92?'Waxing Gibbous':age<16.61?'Full Moon':age<20.30?'Waning Gibbous':age<23.99?'Last Quarter':'Waning Crescent'}
function moonPhase(){
 if(typeof Astronomy!=='undefined'){try{var ph=Astronomy.MoonPhase(new Date(simMs));var ageA=ph/360*29.530588853;return {age:ageA,illum:(1-Math.cos(ph*D2R))/2,name:moonPhaseName(ageA)}}catch(e){}}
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
 document.getElementById('infoSrc').innerHTML=ud.src||'';infoPanel.classList.add('show');armSheet(infoPanel);if(window.innerWidth<=700)sidePanel.classList.remove('show');
 var flyB=document.getElementById('flyBtn'), folB=document.getElementById('followBtn'), hasObj=!!ud.obj;
 flyB.disabled=!hasObj; folB.disabled=!hasObj;
 flyB.textContent=hasObj?'🎬 Fly to':'Fly to — catalogue only';
 folB.textContent=hasObj?((following===ud.obj)?'● Following — stop':'Follow'):'Follow — catalogue only';
 flyB.title=hasObj?'':'Catalogue entry — there is no 3D object in the scene to fly to';
 folB.title=hasObj?'':'Catalogue entry — there is no 3D object in the scene to follow';
 var lb=document.getElementById('landBtn'); if(lb){var _lid=ud.name.toLowerCase();var surfCfg=(typeof SURF!=='undefined'&&window.UniverseRealism&&UniverseRealism.BODIES[_lid]&&UniverseRealism.BODIES[_lid].landable)?SURF[_lid]:null; lb.style.display=surfCfg?'':'none'; if(surfCfg)lb.textContent='🌍 Land';}
 syncFollowHud();}
/* ===== Phase 5: cinematic camera flights + true object-following =====
   A flight tweens camera position AND controls.target with cubic ease-in-out.
   Duration scales with distance and the Settings flight-speed choice; reduced-motion
   (OS setting or the Settings toggle) shortens flights to a near-instant cut. */
var camAnim=null;
var veilEl=document.getElementById('cinemaVeil');
function easeInOut(t){return t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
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
var followHud=document.getElementById('followHud'), followHudTxt=document.getElementById('followHudTxt'), followDist=12, lastFollowPos=null;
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
CRAFT_CATALOG.forEach(function(x){CATALOG[x.name.toLowerCase()]={name:x.name,type:'Spacecraft · catalogue entry',fact:x.f,grid:[['Launched',x.launch],['Status',x.status],['Position status','Catalogue entry — no position invented']],src:'Source: '+x.src+' (NASA mission pages).'}});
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
 var ld2=e.target.closest('[data-land]');if(ld2){enterAtmosphere(ld2.dataset.land);return}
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
  sideHTML('🚶 Surface','',['Earth','Moon','Mars','Mercury','Venus','Titan','Enceladus','Mimas','Tethys','Dione','Rhea','Ceres'].map(landBtn2).join(''));return}
 if(mode==='flight'){var flyBtn2=function(k,n,small){return '<button class="item" data-flyto="'+k+'"><b>🚀 '+n+'</b><small>'+small+'</small></button>'};
  sideHTML('🛸 Fly a Spacecraft','Choose a destination and it launches immediately: a real intercept — the target keeps moving on its calculated orbit while you fly, and the console counts down the <b>real distance in kilometres</b> between the two bodies. On arrival you can orbit the destination, land on it if it has a surface, or fly somewhere else.',
  '<div class="grp">Flight console</div><p class="sub" id="flPanelLive">No flight in progress. Pick a destination below and launch.</p>'+
  '<div class="setrow"><label>Flight model</label><select id="flightMode"><option value="physics" selected>Newtonian gravity / thrust</option><option value="cinematic">Cinematic / fictional</option></select></div>'+
 '<div class="setrow"><label>Time acceleration</label><select id="flightWarp"><option value="1">1× real time</option><option value="10">10×</option><option value="100">100×</option><option value="1000">1k×</option><option value="100000">100k×</option></select><input type="number" id="flightWarpCustom" min="1" placeholder="Custom time ×" aria-label="Custom time acceleration"></div>'+
 '<div class="setrow"><label>Thrust acceleration</label><select id="flightThrust"><option value=".981">0.1 g</option><option value="9.80665" selected>1 g</option><option value="29.41995">3 g</option></select></div>'+
 '<div class="setrow"><label>Maximum cruise velocity</label><select id="flightCruise"><option value="10000">10 km/s</option><option value="30000" selected>30 km/s</option><option value="300000">300 km/s</option><option value="3000000">3k km/s</option></select></div>'+
 '<div class="setrow"><label>Fictional / cinematic voyage speed<small>Cinematic mode only: light-speed reference and illustrative time compression. Newtonian mode uses the separate thrust and time acceleration controls.</small></label><select id="cSpeed"><option value="cinematic">Cinematic (compressed)</option><option value="0.001">0.001 c — fast probe</option><option value="0.1" selected>0.1 c</option><option value="1">1 c — light speed</option></select></div>'+
  '<div class="setrow"><label>Flight pace (cinematic)<small>Only used by the Cinematic speed</small></label><select id="flSpeed"><option value="12">Fast · ~12 s</option><option value="30" selected>Cinematic · ~30 s</option><option value="60">Slow burn · ~60 s</option></select></div>'+
  '<button class="item" data-abort="1"><b>■ Abort flight</b><small>End the current flight and stay where you are</small></button>'+
  '<div class="grp">Destinations — tap to launch</div>'+
  flyBtn2('moon','The Moon','384,400 km · the classic first flight · land when you arrive')+
  flyBtn2('iss','Rendezvous — the ISS','408 km up · chase the station around Earth')+
  flyBtn2('venus','Venus','The closest planet — then descend into its clouds')+
  flyBtn2('mars','Mars','The red planet · land when you arrive')+
  flyBtn2('jupiter','Jupiter','The giant · descend into its cloud decks')+
  flyBtn2('europa','Europa','Jupiter’s ocean moon · land on the ice')+
  flyBtn2('saturn','Saturn','The rings · descend into the gold clouds')+
  flyBtn2('titan','Titan','Saturn’s orange moon · land by the methane lakes')+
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
  sideHTML('🚀 Launch — Falcon 9, from Earth land','The Falcon stands on the land itself — the same walkable Earth ground as the Surface section, at LC-39A under a blue sky, with grass, trees and the lake around the pad. That is where launches happen: on Earth, inside the atmosphere, watched from the ground — not out on the orbital globe among the other planets. You stand on the ground nearby (walk closer if you like, scroll or pinch to zoom in on the rocket), and the flight is the real profile, : ignition and liftoff, Max-Q, MECO, stage separation high in the sky, the booster’s flip and boostback, SECO — Stage 2 and Dragon climb away into the blue until they are gone from sight, the way a real launch leaves them — and the booster flies itself home and lands on the landing zone a short walk from the pad. The rocket wears its real skin — photo textures built from NASA and US Space Force photographs of actual Falcon 9s (the SAOCOM 1B vehicle and Crew-3’s Dragon), soot, panel lines, raceway, NASA worm and all. Engine sound is synthesised live (WebAudio) — rumble, crackle and all.',
  '<button class="item" data-launch="1"><b>🔥 IGNITION — launch Falcon 9</b><small>T−10 s countdown, full ascent, stage separation, booster recovery</small></button>'+
  '<button class="item" data-launchpad="1"><b>🏗 Just show me the pad</b><small>Stand on the land next to the rocket first — walk up to it, scroll to zoom in close</small></button>'+
  '<div class="grp">The vehicle — SpaceX published figures</div>'+
  '<p class="sub">Height 70 m · diameter 3.7 m · mass 549 t at liftoff · Stage 1: 9 × Merlin 1D, 7,607 kN sea-level thrust · Stage 2: 1 × Merlin Vacuum, 981 kN · Payload to LEO 22,800 kg. First flown 4 Jun 2010; the booster’s first successful landing was 21 Dec 2015 (Orbcomm OG2), the first drone-ship landing 8 Apr 2016 (CRS-8). Starship and Artemis’s SLS are different vehicles — this pass perfects Falcon 9 first, as asked.</p>'+
  '<div class="grp">What to watch for</div>'+
  '<p class="sub">T+~72 s: Max-Q, the peak aerodynamic pressure. T+~2:35 (real time): MECO — watch the booster separate, flip end-over-end and light three engines for the boostback burn while the second stage lights its single vacuum Merlin and flies on. The booster then falls back, relights for entry, and lands on its legs with a final single-engine burn. Telemetry (altitude, velocity, downrange, fuel) is integrated from the real flight profile, .</p>');return}
 if(mode==='spacecraft'){var grp=function(title,kinds){var items=CRAFT.filter(function(cr){return kinds.indexOf(cr.kind)>=0});if(!items.length)return '';return '<div class="grp">'+title+'</div>'+items.map(function(cr){return itemBtn(cr.name,cr.launch+' · '+cr.status,cr.kind==='cruise'?'ILLUSTRATIVE':'CALC')}).join('')};
  sideHTML('🛰 Spacecraft Explorer','<b>'+CRAFT.length+' missions, each with its own 3D model</b> — no two alike: check them one by one and fly in close. Models are stylised and enlarged (a real probe is metres across); each panel describes its model. The ISS and Hubble are propagated by <b>SGP4 from real CelesTrak TLEs</b> (satellite.js; refreshed live when the network allows, bundled seed otherwise); the remaining craft are <b>calculated</b> from documented NASA/JPL reference data for the simulation date — never labelled live telemetry. <b>Proportional placement:</b> every orbiter flies its real orbit radius on the same proportional km rate as the moons (ISS 6,779 km, Hubble 6,906 km, Webb a full 1.5M km out at L2), lifted only by the no-collision floor its enlarged model needs, with the flown path drawn as a ring — nothing touches or crosses its planet. Real altitudes and live-computed distances are in the <b>Telemetry panel</b>. Cruise craft (Clipper, Lucy) interpolate between real endpoint positions and are labelled ILLUSTRATIVE.',
  grp('Earth orbit & L2',['earth','l2'])+grp('At Mars — rovers & orbiters',['mars','marsorbit'])+grp('At Jupiter & the Sun',['jupiter','sunorbit'])+grp('Cruise — between worlds',['cruise'])+grp('Interstellar — escaping the Sun',['escape'])+
  '<div class="grp">Catalogue — no invented position</div>'+CRAFT_CATALOG.map(function(x){return itemBtn(x.name,x.launch+' · '+x.status,'CAT')}).join(''));return}
 if(mode==='moons'){var byP={};MOONS.forEach(function(m){(byP[m.p]=byP[m.p]||[]).push(m)});
  var h='';Object.keys(byP).forEach(function(pid){var pn=planetRecs[pid].el.name;h+='<div class="grp">'+pn+'</div>'+byP[pid].map(function(m){return itemBtn(m.n,'⌀ '+compactNum(m.d)+' km · '+Math.abs(m.per)+'d · '+compactNum(m.dist)+' km')}).join('')});
  sideHTML('🌙 Moons — real satellite systems','27 major moons with real diameters, periods and distances — every moon orbits at its proportional real distance on the one shared local scale, so far moons really are far: you will have to travel out to them. Tap any moon to fly to it.',h);return}
 if(mode==='small'){sideHTML('☄ Asteroids & Comets','Small bodies with real orbital elements. The belt between Mars and Jupiter holds millions of rocks; Ceres is its largest resident.',
  itemBtn('Ceres','Dwarf planet · a 2.767 AU · period 4.6 yr')+itemBtn("Halley's Comet",'1P/Halley · period 75.3 yr · next perihelion 2061')+itemBtn('Pluto','Kuiper Belt dwarf planet · a 39.5 AU')+itemBtn('Eris','Scattered disc · a 67.8 AU · most massive dwarf planet')+'<p class="sub">Also in scene: main asteroid belt (2.2–3.2 AU) and Kuiper Belt (35–48 AU) particle fields.</p>');return}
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
 var mp=moonPhase();var v1=craftRecs.voyager1;var au1=craftAU(v1.cr);
 var upcoming=EVENTS.filter(function(e){return Date.parse(e.d)>=simMs}).sort(function(a,b){return Date.parse(a.d)-Date.parse(b.d)})[0];
 var sg=sunGeometry(), es=eclipseState(), cp=closestPairing();
 sideHTML('🎛 Mission Control','One clock drives everything on this page. All readouts below are computed live from the simulation time — no invented telemetry.',
 '<div class="grp">Simulation clock</div><p class="sub" id="mcClock">—</p>'+
 '<div class="grp">Motion</div><p class="sub" id="mcMotion">—</p>'+
 '<div class="grp">Season & sunlight (Phase 2)</div><p class="sub">'+sg.season+' · solar declination '+sg.dec.toFixed(2)+'° · Sun’s ecliptic longitude '+sg.lam.toFixed(1)+'°. Computed from Earth’s calculated position and its real 23.44° axial tilt — this is what drives the seasons and the terminator you see on Earth.</p>'+
 '<div class="grp">Eclipses (Phase 2)</div><p class="sub">'+(es.active?'<b style="color:var(--gold)">ECLIPSE WINDOW ACTIVE: '+es.active.n+' ('+es.active.d+').</b> Shadow cones are drawn in the scene.':es.next?'Next eclipse: <b>'+es.next.n+'</b> — '+es.next.d+'. Jump to it from the Events tab and the shadow geometry appears.':'No catalogued eclipse ahead in the loaded list.')+'</p>'+
 (cp?'<div class="grp">Closest planetary pairing — next 12 months (Phase 2)</div><p class="sub"><b>'+cp.a+' & '+cp.b+'</b> come within '+cp.ang.toFixed(1)+'° of each other as seen from Earth, around '+fmtShortDate(cp.when.getTime())+'. Found by scanning the real Keplerian positions every 5 sim-days — a computed conjunction search, not a copied table.</p>':'')+
 '<div class="grp">Spacecraft fleet (Phase 3)</div><p class="sub">'+CRAFT.length+' missions tracked in 3D — Earth orbiters, Mars rovers & orbiters, Jupiter & cruise craft, and the escaping Voyagers — plus '+CRAFT_CATALOG.length+' catalogue missions listed without invented positions (Psyche, OSIRIS-APEX). Open the Spacecraft tab for the full fleet.</p>'+
 '<div class="grp">The Moon right now (simulated)</div><p class="sub">'+mp.name+' · '+Math.round(mp.illum*100)+'% illuminated · age '+mp.age.toFixed(1)+' days. Computed from the synodic month (29.53059 d) and the known new moon of 6 Jan 2000.</p>'+
 '<div class="grp">Voyager 1</div><p class="sub">'+fmtAU(au1)+' AU from the Sun ('+(au1*149.6).toFixed(0)+'M km) · light-time ≈ '+(au1*0.0057755).toFixed(1)+' days one way · status: interstellar, still transmitting. Calculated from JPL reference distance (162.7 AU, 1 Jan 2025) + 3.586 AU/yr — <b>not</b> live telemetry.</p>'+
 '<div class="grp">ISS</div><p class="sub">Period 92.9 min · ~408 km · ~16 orbits and 16 sunrises per day. Propagated in-scene by SGP4 from its real CelesTrak TLE (satellite.js) — watch the Telemetry panel for its live-computed altitude &amp; velocity.</p>'+
 '<div class="grp">Live distance telemetry</div><p class="sub">The <b>Telemetry panel</b> recomputes real distances from this same clock as time flows: ISS altitude, Moon range (perigee↔apogee over the 27.55-day anomalistic month), Earth–Sun and Earth–Mars in AU/km/light-time, both Voyagers from the Sun and from Earth, and the distance from Earth to whatever you select. All calculated from JPL elements — honestly labelled, never a fake live feed.</p>'+
 '<div class="grp">Proportional distances, no collisions</div><p class="sub">Distances are proportional at every level: planets at 1 AU = 20 units, and moons & orbiters on one shared rate for their real kilometres — the Moon orbits ~11.5 units out from Earth’s centre, Webb sits ~3.9× farther than the Moon at L2, Iapetus roams ~2.9× farther from Saturn than Titan. Orbit radii are additionally floored at planet radius + model reach + clearance, with the flown path drawn as a ring, so nothing ever touches its planet: the ISS and Hubble circle clear of Earth, the Mars orbiters clear of Mars, the rovers sit ON the surface, Saturn’s moons orbit OUTSIDE the rings, and Parker Solar Probe and Halley’s Comet are clamped outside the Sun mesh at perihelion. Only body and model sizes are enlarged — never distances.</p>'+
 (upcoming?'<div class="grp">Next event</div><p class="sub">'+upcoming.n+' — '+fmtShortDate(Date.parse(upcoming.d))+'</p>':'')+
 '<div class="grp">Deep space (Phase 4)</div><p class="sub">'+NEARBY_STARS.length+' nearby stars plotted at real RA/Dec directions on a labelled logarithmic scale · '+(EXO_SYSTEMS.length+1)+' visitable exoplanet systems and '+EXO.reduce(function(a,x){return a+1},0)+' catalogue highlights from the NASA Exoplanet Archive · '+DEEP.length+' deep-sky objects, '+DEEP.filter(function(x){return (DEEP_META[x.n]||x).img}).length+' with real telescope imagery in their panels · '+COSMIC.length+' large-scale structures on a labelled schematic/logarithmic cosmic-web map. No scale in this app is ever distorted silently — every scale names itself.</p>'+
 '<div class="grp">Data honesty</div><p class="sub">Planets &amp; Moon: Astronomy Engine VSOP87 (~1 arcminute), computed on-device · ISS &amp; Hubble: SGP4 from CelesTrak TLEs · other moons: NASA satellite data, mean longitudes · other spacecraft: documented reference values propagated · events: NASA/GSFC eclipse catalogue + IMO calendar + Astronomy Engine eclipse/season search · exoplanets: NASA Exoplanet Archive · textures: Solar System Scope CC BY 4.0 + NASA LROC Moon · stars: HYG v4.1 · deep-sky catalogue: OpenNGC. Planetary display distances are true and proportional (1 AU = 20 units), and moon / orbiter distances use one shared proportional rate for their real kilometres, floored only where an enlarged body or model would otherwise intersect its planet — sizes are enlarged, distances are not.</p>');
}

/* ===== Phase 5: settings & performance engine ===== */
var fpsBadgeEl=document.getElementById('fpsBadge');
/* The Resolution select is authoritative: a preset sets its starting value,
   but no preset silently overrides it afterwards. Only Auto's temporary
   frame-rate step-down caps it further, and the panel says so. */
function effectivePixelCap(){var cap=SETTINGS.pixelCap;if(perfState.degraded)cap=Math.min(cap,1.2);return cap}
function applySettings(){
 var q=SETTINGS.quality;
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,effectivePixelCap()));
 var starsOn=SETTINGS.stars&&q!=='performance';
 stars.visible=starsOn&&!realStars; if(realStars)realStars.visible=starsOn;
 milkyBand.visible=starsOn;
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
 sideHTML('⚙ Settings & Performance','Applied instantly and saved in this browser for your next visit. Current rendering: <b id="setFps">'+Math.round(perfState.fps)+' FPS</b> · DPR cap '+effectivePixelCap()+'×'+(perfState.degraded?' · <b style="color:var(--warn)">auto quality reduced to hold frame rate</b>':''),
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
 var p=e.target.closest('[data-preset]'); if(p){var id=p.dataset.preset; SETTINGS.quality=id; perfState.degraded=false;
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
 if(e.target.id==='flightWarp'||e.target.id==='flightWarpCustom')syncSpeedPair('flightWarp','flightWarpCustom',e.target);
 if(e.target.id==='voySpeed'||e.target.id==='voySpeedCustom')syncSpeedPair('voySpeed','voySpeedCustom',e.target);
 if(e.target.id==='dSpeed'){descSpeed=parseFloat(e.target.value)||1;var hd=document.getElementById('dSpeedHud');if(hd)hd.value=e.target.value}
 if(e.target.id==='setFlight'){SETTINGS.flight=parseFloat(e.target.value);saveSettings()}
 if(e.target.id==='setDpr'){SETTINGS.pixelCap=parseFloat(e.target.value);applySettings();saveSettings();renderSettings()}
});

/* modes — in the ONE UNIVERSE a mode is a scale + a panel, never a separate scene */
function inSolarMode(){return mode==='solar'||mode==='spacecraft'||mode==='moons'||mode==='small'||mode==='events'||mode==='mission'||mode==='dest'||mode==='deploy'||mode==='settings'||mode==='flight'||mode==='launch'}
function setMode(m){if(m===mode){if(!sidePanel.classList.contains('show'))renderSide();return}   /* re-tapping the active mode must not reset camera, panels, or follow — it only reopens a closed side panel */
 mode=m;syncClockProfile();document.querySelectorAll('.mode-btn').forEach(function(b){b.classList.toggle('active',b.dataset.mode===m)});
 var inSolar=inSolarMode();
 /* Nothing is shown or hidden: the solar system, heliosphere, stars, exoplanet
    systems, Milky Way, deep sky and cosmic web all live in the single scene at
    all times. Switching mode only flies the camera to that scale, swaps the
    side panel and chooses which labels are drawn. */
 /* Distances visibility is owned by the right-side bubble (body.dist-open). */
 document.getElementById('modeBadge').firstChild.textContent=(m==='solar'?'◉ SOLAR SYSTEM':m==='spacecraft'?'🛰 SPACECRAFT':m==='moons'?'🌙 MOONS':m==='small'?'☄ SMALL BODIES':m==='exo'?'🪐 EXOPLANETS':m==='stars'?'★ NEARBY STARS':m==='deep'?'✦ DEEP SPACE':m==='milkyway'?'🌌 MILKY WAY':m==='cosmic'?'🕸 COSMIC WEB':m==='interstellar'?'✦ INTERSTELLAR SPACE':m==='events'?'📅 EVENTS':m==='mission'?'🎛 MISSION CONTROL':m==='deploy'?'🌐 DEPLOY':m==='settings'?'⚙ SETTINGS':m==='surface'?'🚶 ON THE SURFACE':m==='flight'?'🛸 SPACECRAFT FLIGHT':m==='launch'?'🚀 FALCON 9 LAUNCH':'🚀 DESTINATIONS')+'\n';
 var L={solar:'<b>Solar System</b><br>Sun · 8 planets · 5 dwarf planets · 27 major moons · asteroid belt, Kuiper belt & Halley’s Comet.<br>Planet positions solved from the real VSOP87 ephemeris (Astronomy Engine) at the simulation date; dwarf planets &amp; Halley from JPL elements; the Moon flies its real geocentric vector. The planets sit at their TRUE proportional distances — real emptiness lies between worlds; cross it with Follow or Fly a Craft, where only your speed changes, never the distance. Moons &amp; orbiters fly their real proportional distances too (one shared km rate for every local system) — you only see a world up close when you have actually travelled to it. Real distances stream in the telemetry panel.',
 spacecraft:'<b>Spacecraft</b><br>Every mission is its own recognisable 3D model — the ISS with its truss and solar wings, Voyager’s big dish, Webb’s gold mirror, Juno’s three panel arms, the Mars rovers — each riding on its calculated position. Tap one and fly in close to inspect it.',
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
 following=null; infoPanel.classList.remove('show'); renderSide(); resetView();
 if(m==='exo')showExoSystem(currentExoSys,false);   // entering Exoplanets shows the current system's planets around its star
 if(m==='flight'){updateShip();var _er=REG['earth'];if(_er&&_er.obj)flyToObject(_er.obj,14,false)}   // entering Flight: view Earth, choose a destination
 if(m==='launch'){enterLaunchPad()} else if(typeof launchActive!=='undefined'&&launchActive){exitLaunch()}
}
document.querySelectorAll('.mode-btn').forEach(function(b){b.onclick=function(){setMode(b.dataset.mode)}});

/* ===== Phase 5: global search — every registered object + catalogue entries,
   grouped by kind, full keyboard navigation (↑ ↓ Enter Esc), / to focus ===== */
var searchInput=document.getElementById('searchInput'), searchRes=document.getElementById('searchRes'), searchBar=document.getElementById('searchBar');
var searchItems=[], searchActive=-1;
function searchGroup(ud){var t=ud.type;if(t.indexOf('Interstellar')===0)return 'Interstellar';if(t.indexOf('Moon')===0)return 'Moons';if(t==='Spacecraft'||t.indexOf('Spacecraft')===0)return 'Spacecraft';if(t.indexOf('Nearby star')===0)return 'Nearby stars';if(t.indexOf('Large-scale')===0)return 'Cosmic web';if(t.indexOf('Exoplanet')===0||t.indexOf('Star')===0)return 'Stars & exoplanets';if(t.indexOf('Deep space')===0)return 'Deep space';if(t.indexOf('Comet')===0)return 'Small bodies';return 'Sun, planets & dwarfs'}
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
function speedLabel(){if(speed>=86400)return compactNum(Math.round(speed/86400*100)/100)+'d/s';if(speed>=3600&&speed%3600===0)return compactNum(speed/3600)+'h/s';if(speed>=1000)return compactNum(speed)+'×';if(speed>=60)return compactNum(speed/60)+'m/s';return compactNum(speed)+'×'}
function syncMotionUI(){
 pauseBtn.textContent=paused?'▶':'⏸';pauseBtn.setAttribute('aria-label',paused?'Play':'Pause');pauseBtn.title=paused?'Play (Space)':'Pause (Space)'; pauseBtn.classList.toggle('is-paused',paused); pauseBtn.classList.toggle('primary',!paused);
 motionEl.classList.toggle('paused',paused);
 motionEl.innerHTML='<span class="dot"></span>'+(dirSign<0&&!paused?'⏪':'');motionEl.setAttribute('aria-label',paused?'Paused':'Running at '+speedLabel()+(dirSign<0?', reversed':''));motionEl.title=motionEl.getAttribute('aria-label');
 hintEl.textContent=paused?'⏸ Space':'▶ drag · tap';
}
pauseBtn.onclick=function(){paused=!paused;syncMotionUI();syncClockUI()};
document.getElementById('revBtn').onclick=function(){dirSign*=-1;var rb=document.getElementById('revBtn');rb.textContent=dirSign<0?'⏩':'⏪';rb.setAttribute('aria-label',dirSign<0?'Forward time':'Reverse time');rb.title=rb.getAttribute('aria-label');syncMotionUI();syncClockUI()};
var speedSel=document.getElementById('speedSel');
function currentClockProfile(){return (surfaceActive||launchActive||mode==='surface'||mode==='launch'||mode==='flight'||simOrbit||travelAnim||flight?.active||voyage?.active)?'mission':'overview'}
function syncClockProfile(){var profile=currentClockProfile();if(profile!==clockProfile){clockProfile=profile;setSpeed(clockSpeeds[profile],true);}}
function setSpeed(v,automatic){if(!Number.isFinite(v)||!(v>0)||v>1e9)return false;if(!automatic){clockProfile=currentClockProfile();clockSpeeds[clockProfile]=v;}speed=v;
 var match=null;for(var i=0;i<speedSel.options.length;i++){if(parseFloat(speedSel.options[i].value)===v){match=speedSel.options[i];break}}
 if(!match){match=document.getElementById('speedCustomOpt');if(!match){match=document.createElement('option');match.id='speedCustomOpt';speedSel.appendChild(match)}match.value=String(v);match.textContent=speedLabel()+'*'}
 else if(match.id!=='speedCustomOpt'){var stale=document.getElementById('speedCustomOpt');if(stale)stale.remove()}
 speedSel.value=match.value;syncMotionUI();syncClockUI();
 document.dispatchEvent(new CustomEvent('universe-speed',{detail:{speed:speed,label:speedLabel()}}));return true}
window.UniverseSpeed={get:function(){return speed},set:setSpeed,label:speedLabel,simDt:function(dt){return paused?0:dt*speed*dirSign}};
speedSel.onchange=function(){document.getElementById('speedCustom').value='';setSpeed(parseFloat(speedSel.value))};
document.getElementById('speedCustom').addEventListener('change',function(e){setSpeed(parseFloat(e.target.value))});
document.addEventListener('keydown',function(e){var tag=(document.activeElement&&document.activeElement.tagName)||'';if(e.code==='Space'&&!/INPUT|SELECT|TEXTAREA/.test(tag)){e.preventDefault();paused=!paused;syncMotionUI();syncClockUI()}});
document.querySelectorAll('[data-jump]').forEach(function(b){b.onclick=function(){simMs+=parseFloat(b.dataset.jump)*1000;syncClockUI()}});
document.getElementById('goDate').onclick=function(){var v=document.getElementById('datePick').value;if(v){simMs=Date.parse(v);syncClockUI()}};
document.getElementById('nowBtn').onclick=function(){simMs=Date.now();syncClockUI()};
document.getElementById('labelsBtn').onclick=function(e){labelsOn=!labelsOn;SETTINGS.labels=labelsOn;saveSettings();e.currentTarget.textContent=labelsOn?'🏷':'🚫🏷';e.currentTarget.setAttribute('aria-label','Labels '+(labelsOn?'on':'off'));e.currentTarget.setAttribute('aria-pressed',labelsOn?'true':'false');labelsEl.style.display=labelsOn?'':'none'};
function resetView(){following=null;syncFollowHud();var dest,tgt=new THREE.Vector3(0,0,0);if(mode==='exo'){var eg=exoSysGroups[currentExoSys];if(eg){eg.getWorldPosition(tmpV);tgt=tmpV.clone();dest=tgt.clone().add(new THREE.Vector3(0,26,58))}else dest=new THREE.Vector3(0,26,58)}else if(mode==='deep')dest=new THREE.Vector3(0,1100,5100);else if(mode==='milkyway'&&GALC){tgt=GALC.clone();dest=GALC.clone().addScaledVector(GALN,4000)}else if(mode==='stars')dest=new THREE.Vector3(0,900,4600);else if(mode==='cosmic')dest=new THREE.Vector3(0,1700,8200);else if(mode==='interstellar')dest=new THREE.Vector3(0,750,2900);else{var f=framePos();dest=new THREE.Vector3(f[0],f[1],f[2])}
 var dur=Math.min(2200,Math.max(600,camera.position.distanceTo(dest)*7))*SETTINGS.flight;startCamFlight(tgt,dest,dur)}
document.getElementById('resetBtn').onclick=resetView;
function fmtClock(){return fmtShortDateTime(simMs)+':'+String(new Date(simMs).getUTCSeconds()).padStart(2,'0')}
function syncClockUI(){simClockEl.textContent=fmtClock();simClockEl.title=new Date(simMs).toISOString().replace('T',' ').slice(0,16)+' UTC · '+(dirSign<0?'−':'')+speedLabel();clockBadge.textContent=fmtClock();
 var elapsedDays=(simMs-loadSimMs)/86400000;
 elapsedEl.textContent=(elapsedDays>=0?'+':'')+elapsedDays.toFixed(2)+'d';elapsedEl.title='Elapsed simulation time since page load';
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
/* Measure the real chrome (header stack, control bar, open bottom sheet, follow
   HUD) and publish it as CSS variables — panels, banner, telemetry and labels
   all position from these measured values, so on a phone nothing ever overlaps
   or slides under anything else, whatever the actual heights turn out to be. */
function measureLabelClear(){var rs=document.documentElement.style;
 /* desktop: the nav stack must start BELOW the measured header — the brand
    paragraph wraps to a different height at every width, so a fixed top
    offset let the section buttons print over the description text. On
    phones the CSS owns the offset, so any inline value is cleared. */
 var topEl=document.querySelector('.top');
 if(topEl&&topstackEl){if(innerWidth>700)topstackEl.style.top=(Math.ceil(topEl.getBoundingClientRect().bottom)+4)+'px';else if(topstackEl.style.top)topstackEl.style.top=''}
 if(topstackEl){labelTopClear=Math.ceil(topstackEl.getBoundingClientRect().bottom)+10;rs.setProperty('--topH',labelTopClear+'px')}
 if(controlsEl)chromeCtlH=Math.ceil(controlsEl.getBoundingClientRect().height)+14;
 rs.setProperty('--ctlH',chromeCtlH+'px');
 var sh=0;[sidePanel,infoPanel].forEach(function(p){if(p&&p.classList.contains('show')){var r=p.getBoundingClientRect();if(r.height>0)sh=Math.max(sh,Math.ceil(r.height)+4)}});
 chromeSheetH=sh; rs.setProperty('--sheetH',sh+'px');
 var hh=0; if(followHud&&followHud.classList.contains('show'))hh=Math.ceil(followHud.getBoundingClientRect().height)+4;
 rs.setProperty('--hudH',hh+'px')}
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
function updateLabels(){
 var placed=[];
 labelItems.forEach(function(it){var show=labelsOn&&groupVisibleFor(it)&&chainVisible(it.obj);
  /* declutter: moons & spacecraft label only when near or followed; major bodies always */
  if(show&&(it.ud.type.indexOf('Moon')===0||it.craft)){
   var isFocus=(following&&following===it.obj)||(selected&&selected.obj===it.obj);
   if(!isFocus){it.obj.getWorldPosition(tmpV2);if(camera.position.distanceTo(tmpV2)>55)show=false}}
  if(!show){hideLabel(it);return}
  it.obj.getWorldPosition(tmpV);tmpV.project(camera);if(tmpV.z>1||tmpV.z<-1){hideLabel(it);return}
  var x=(tmpV.x*0.5+0.5)*innerWidth,y=(-tmpV.y*0.5+0.5)*innerHeight;
  var yMin=(solarGroup.visible?labelTopClear:60);   // measured live from the header/nav/search stack, so labels never slide under it at any width
  if(y<yMin){hideLabel(it);return}
  /* estimated pill width, measured generously: the clamp below uses the
     label's OWN half-width, so a long name (Hubble Space Telescope) can
     never slide half off the screen edge the way a fixed pad allowed. */
  var lw=it.el.textContent.length*(innerWidth<=700?5.9:6.6)+18, halfW=lw/2+4;
  x=Math.max(halfW,Math.min(innerWidth-halfW,x));y=Math.min(innerHeight-(chromeCtlH+(innerWidth<=700?chromeSheetH:0)+28),y);
  /* de-overlap: when bodies cluster (inner system at wide zoom, worst on a
     narrow phone screen), nudge later labels downward in small steps so
     names never print on top of each other. Placement runs in creation
     order — Sun and the eight planets first — so they always keep their
     labels; a lower-priority label (dwarf planet, comet, other marker)
     that still cannot be separated after the full nudge budget is cleanly
     suppressed for this frame instead of printing over a neighbour. It
     reappears as soon as the view separates the cluster (zoom or follow). */
  var yBot=innerHeight-(chromeCtlH+(innerWidth<=700?chromeSheetH:0)+28);
  var isMajor=it.ud.type==='Planet'||it.ud.name==='Sun'||(selected&&selected.obj===it.obj)||(following&&following===it.obj);
  /* the nudge step and the collision band must exceed the pill height
     (~20px): at 15px the next row still overlapped the pill above by
     several px while the test already called it clear — that is what
     merged Jupiter/Mars/Earth/Venus/Mercury into one unreadable strip. */
  var clear=false;
  for(var tries=0;tries<10;tries++){var hit=false;
   for(var pi=0;pi<placed.length;pi++){var p=placed[pi];
    if(Math.abs(x-p.x)<(lw+p.w)/2-2&&Math.abs(y-p.y)<21){hit=true;break}}
   if(!hit){clear=true;break}
   y+=22; if(y>=yBot){y=yBot;break}}
  if(!clear&&!isMajor){hideLabel(it);return}
  placed.push({x:x,y:y,w:lw});
  var rx=Math.round(x*2)/2,ry=Math.round(y*2)/2;
  if(it._shown!==true){it.el.style.display='';it._shown=true}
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
// The observer's astronomical clock follows visible wall time, not the
// tiny physics/controls step. No catch-up jump when returning from a hidden tab.
document.addEventListener('visibilitychange',function(){lastT=performance.now();});
var qaMode=new URLSearchParams(location.search).has('launchqa'),qaFrozen=false;
function animate(now){requestAnimationFrame(animate);if(qaFrozen)return;try{
 var prevCamPos=camera.position.clone();
 if(now===undefined)now=performance.now();
 var dt=(now-lastT)/1000; lastT=now;
 if(!(dt>0))dt=0; var rawDt=document.hidden?0:dt; if(dt>0.1)dt=0.1; frameDt=paused?0:dt;
 syncClockProfile();                 // clamp tab-switch / hiccup jumps
 if(flight&&flight.active&&flight.physical&&!flight.arrived){advancePhysical(dt);}
 if(!paused){if(!(flight&&flight.active&&flight.physical&&!flight.arrived))simMs+=Math.min(rawDt,2)*1000*speed*dirSign; visT+=dt;
  stars.rotation.y+=dt*0.006; milkyBand.rotation.y+=dt*0.008;
  sunGlow.scale.setScalar(15+Math.sin(visT*1.4)*0.7);}
 updatePositions();
 updateLayerFades(dt);
 var hd=halleyMesh.position.length(); halleyTail.material.opacity=hd<40?0.55:0.08;
 /* Phase 5: cinematic flight stepping (eased tween of position + target) */
 if(!surfaceActive&&camAnim){camAnim.t+=dt*1000;var kk=Math.min(1,camAnim.t/camAnim.dur),ee=easeInOut(kk);
  camera.position.lerpVectors(camAnim.fromP,camAnim.toP,ee); controls.target.lerpVectors(camAnim.fromT,camAnim.toT,ee);
  if(kk>=1){camAnim=null;controls.enabled=true;lastFollowPos=null}}
 /* Phase 5: true follow — shift the camera by the object's own frame displacement,
    so your orbit angle and distance are preserved while it travels (planets, moons, craft). */
 else if(!surfaceActive&&following){following.getWorldPosition(tmpV);
  if(lastFollowPos){tmpV2.copy(tmpV).sub(lastFollowPos);camera.position.add(tmpV2);controls.target.copy(tmpV)}
  else controls.target.lerp(tmpV,0.15);
  if(lastFollowPos)lastFollowPos.copy(tmpV);else lastFollowPos=tmpV.clone()}
 /* Phase 5: FPS tracking + Auto quality step-down/up */
 if(dt>0){perfState.frames++;perfState.acc+=rawDt;
  if(perfState.acc>=0.5){perfState.fps=perfState.frames/perfState.acc;perfState.frames=0;perfState.acc=0;
   if(SETTINGS.fpsMeter)fpsBadgeEl.innerHTML='<b>'+Math.round(perfState.fps)+' FPS</b> · DPR '+renderer.getPixelRatio().toFixed(2)+'×';
   var sfEl=document.getElementById('setFps'); if(sfEl&&mode==='settings')sfEl.textContent=Math.round(perfState.fps)+' FPS';
   if(SETTINGS.quality==='auto'){
    if(perfState.fps<30&&perfState.fps>1){if(!perfState.lowSince)perfState.lowSince=performance.now();else if(performance.now()-perfState.lowSince>2500&&!perfState.degraded){perfState.degraded=true;applySettings();if(mode==='settings')renderSettings()}}
    else{perfState.lowSince=0;if(perfState.degraded&&perfState.fps>55){perfState.degraded=false;applySettings();if(mode==='settings')renderSettings()}}}}}
 updateVoyage(paused?0:dt);
 if(window.UniverseTransit&&UniverseTransit.frame(renderer,Math.min(rawDt,2))){} else if(surfaceActive){updateSurface(dt); if(launchActive)updateLaunch(dt); updateSiteTags(); if(!qaMode)renderer.render(surfScene,surfCamera)}
 else if(launchActive){updateLaunch(dt);renderer.render(scene,camera)}
 else{
  /* dive right down to a followed world's surface: the zoom floor hugs the
     body (1.06× its radius) so you can skim the atmosphere glow and clouds */
  if(following)controls.minDistance=(following===shipGroup)?3:Math.max(0.35,visRadius(following)*1.06);
  else controls.minDistance=2.5;
  controls.update(); checkAtmosphereDive(); enforceBodyCollisions(prevCamPos); updateLabels(); renderer.render(scene,camera)}
 renderedFrames++;uiTick+=rawDt; if(uiTick>0.25){uiTick=0;syncClockUI();measureLabelClear();updateTelemetry();updateFlightUI()}
 }catch(err){var d=document.getElementById('err');d.style.display='block';d.textContent=String(err&&err.message||err)}}
/* ================= ATMOSPHERE GLOW SHELLS =================
   A fresnel rim of air around every world that has one — the thing you dive
   through on the way down. Thickness is exaggerated (real air is a film:
   Earth's Kármán line is 0.8% of its radius); presence and colour are real. */
function addAtmoShell(parentMesh,r,hex,alpha){
 var mat=new THREE.ShaderMaterial({uniforms:{c:{value:new THREE.Color(hex)},a:{value:alpha}},
  vertexShader:'varying vec3 vN;void main(){vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec3 vN;uniform vec3 c;uniform float a;void main(){float i=pow(0.62-dot(vN,vec3(0.0,0.0,1.0)),3.0);gl_FragColor=vec4(c,1.0)*i*a;}',
  transparent:true,blending:THREE.AdditiveBlending,side:THREE.BackSide,depthWrite:false});
 var sh=new THREE.Mesh(new THREE.SphereGeometry(r*1.28,36,36),mat); sh.raycast=function(){}; parentMesh.add(sh); return sh;
}
function visRadius(o){if(!o)return 3;var g=o.geometry;if(g&&g.parameters&&typeof g.parameters.radius==='number')return g.parameters.radius;return 3}

/* ================= SURFACE MODE — stand on a world =================
   A first-person ground scene per world: procedural terrain from an analytic
   height function (so walking can query it), that world's real sky — black
   where there is no air, coloured where there is — and the Sun / parent
   planet / moon drawn as discs at close to their TRUE apparent sizes from
   that surface, with the real distances written in the HUD. That contrast —
   a small Sun disc and a number like 149.6 million km — is what makes the
   distance felt instead of telescoped. Gas giants have kind:'deck': you
   hold station in their cloud tops; there is no ground, and the HUD says so. */
function vhash(x,z){var s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)}
function vnoise(x,z){var xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi;var u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf);return vhash(xi,zi)*(1-u)*(1-v)+vhash(xi+1,zi)*u*(1-v)+vhash(xi,zi+1)*(1-u)*v+vhash(xi+1,zi+1)*u*v}
function fbm(x,z){return vnoise(x,z)*0.55+vnoise(x*2.13+7.3,z*2.13+2.9)*0.28+vnoise(x*4.31+3.1,z*4.31+8.7)*0.17}
function mix3(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]}
function dirYP(yaw,pitch){return new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))}
function surfBaseHeight(cfg,x,z){if(cfg.realDem&&window.UniverseTerrain){var ds=cfg.id==='earth'?1:20;return UniverseTerrain.sample(cfg.realDem,x*ds,z*ds)+cfg.realDem.offset;}var d=Math.sqrt(x*x+z*z);var flat=Math.min(1,Math.max(0,(d-7)/30));var h=(fbm(x*cfg.ground.freq+(cfg.seed||0),z*cfg.ground.freq)-0.5)*2*cfg.ground.amp;
 if(cfg.lake){var lx=x-cfg.lake.x,lz=z-cfg.lake.z,ld=Math.sqrt(lx*lx+lz*lz);var w=Math.min(1,Math.max(0,(cfg.lake.r+14-ld)/28));h=h*(1-w)+cfg.lake.y*w}
 return h*flat}
function surfHeight(cfg,x,z){var h=surfBaseHeight(cfg,x,z);var fs=cfg.flatSpots;
 if(fs){for(var i=0;i<fs.length;i++){var f=fs[i],dx=x-f.x,dz=z-f.z,d=Math.sqrt(dx*dx+dz*dz);
  if(d<f.r){var hc=surfBaseHeight(cfg,f.x,f.z);var t=Math.max(0,Math.min(1,(d-f.r*0.5)/(f.r*0.5)));var w=1-(t*t*(3-2*t));h=h*(1-w)+hc*w}}}
 if(cfg.id==='earth'&&cfg.siteGrade?.ready)h=UniverseSiteGrade.height(cfg.siteGrade.zones,x,z,h);
 return h}
function discTex(kind){
 return canvasTex(256,256,function(x,w,h){x.clearRect(0,0,w,h);var cx=128,cy=128;
  function disc(r,fill){x.beginPath();x.arc(cx,cy,r,0,7);x.fillStyle=fill;x.fill()}
  if(kind==='sun'){var g=x.createRadialGradient(cx,cy,10,cx,cy,126);g.addColorStop(0,'#fffbe6');g.addColorStop(0.32,'#fde68a');g.addColorStop(0.6,'rgba(251,191,36,0.5)');g.addColorStop(1,'rgba(251,191,36,0)');x.fillStyle=g;x.fillRect(0,0,w,h);disc(50,'#fff7d6')}
  else if(kind==='moon'){disc(120,'#c9ccd1');craterField(x,w,h,240,16,0.5)}
  else if(kind==='earth'){disc(120,'#1d4ed8');blob(x,88,100,36,'#2f7a3d',0.95);blob(x,162,142,44,'#3d7a44',0.95);blob(x,118,182,27,'#8a7a3a',0.9);noiseOn(x,w,h,['#ffffff'],90,26,0.35)}
  else if(kind==='jupiter'){x.save();x.beginPath();x.arc(cx,cy,120,0,7);x.clip();var pal=['#c8a165','#e8d5b5','#a67c52','#e3cfa3','#b98a5a','#f0e3c8'];for(var i=0;i<12;i++){x.fillStyle=pal[i%pal.length];x.fillRect(0,i*22,256,24)}x.globalAlpha=0.85;x.fillStyle='#c1440e';x.beginPath();x.ellipse(160,150,30,12,0,0,7);x.fill();x.restore()}
  else if(kind==='saturn'){x.save();x.translate(cx,cy);x.rotate(-0.28);x.globalAlpha=0.9;x.strokeStyle='#d9c48c';x.lineWidth=10;x.beginPath();x.ellipse(0,0,118,34,0,0,7);x.stroke();x.restore();disc(74,'#e7d8a8');noiseOn(x,w,h,['#d9c48c'],60,20,0.3)}
  else if(kind==='neptune'){disc(120,'#2563eb');noiseOn(x,w,h,['#3b82f6','#1e40af','#e0f2fe'],80,30,0.4)}
  else if(kind==='mars'){disc(120,'#c1552b');blob(x,96,90,40,'#8a3a1c',0.8);blob(x,170,170,48,'#a34a26',0.8);blob(x,128,34,20,'#e8dcc8',0.9);noiseOn(x,w,h,['#7a2f16'],70,22,0.3)}
  else if(kind==='uranus'){disc(120,'#9fd8e8');noiseOn(x,w,h,['#c4ecf5','#7cc4da'],50,20,0.25)}
  else{disc(120,'#b8a89a');craterField(x,w,h,160,14,0.45)}})}
var EARTH_PAD={x:16,z:-34}, EARTH_LZ={x:78,z:128};   // LC-39A and its landing zone, on the walkable Earth land (surface-scene metres)
var SURF={
 earth:{name:'Earth',sky:0x87b5e5,fog:0xa9cbee,fogFar:330,hemiSky:0xd4e1ef,hemiGnd:0x706c56,hemiI:0.67,sunCol:0xfff1df,sunI:2.35,ambI:0.07,sunYaw:0.55,sunPitch:0.40,sunSize:7,startYaw:1.5,seed:3,ground:{low:[0.20,0.24,0.14],mid:[0.30,0.32,0.19],high:[0.46,0.40,0.29],amp:7,freq:0.016},scatter:'trees',lake:{x:58,z:-38,r:30,y:-0.5,col:0x2563eb},clouds:true,flatSpots:[{x:EARTH_PAD.x,z:EARTH_PAD.z,r:24},{x:EARTH_LZ.x,z:EARTH_LZ.z,r:17}],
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
 titan:{name:'Titan',sky:0xcc8a3a,fog:0xc07f33,fogFar:150,hemiSky:0xd9a860,hemiGnd:0x4a3418,hemiI:0.85,sunCol:0xffd9a0,sunI:1.5,sunYaw:1.8,sunPitch:0.3,sunSize:8,startYaw:0.9,seed:14,ground:{low:[0.36,0.26,0.15],mid:[0.48,0.36,0.20],high:[0.62,0.52,0.36],amp:5,freq:0.017},scatter:'ice',lake:{x:-52,z:30,r:26,y:-0.4,col:0x3a2a12},
  sub:'Orange smog, water-ice bedrock hard as stone, and rain, rivers and lakes of liquid methane. Saturn hangs in the haze — when the haze lets you see it — nearly six degrees wide.',
  facts:[['Gravity','1.35 m/s² — with wings strapped on, you could fly here'],['Temperature','−179 °C'],['Atmosphere','95% N₂ · 1.5 bar — thicker than Earth’s'],['Sky','Orange photochemical haze']],
  dists:['Saturn: 1,221,870 km away, spanning ~5.5° of sky — eleven times wider than our Moon looks from Earth.','The Sun: 1.43 billion km (9.58 AU). Its disc is a mere 0.055° — sunlight here is 1% of Earth’s, a permanent deep twilight by human standards.'],
  layers:['Haze layers — out to ~600 km: thicker than Earth’s whole atmosphere','Stratosphere — orange smog made by sunlight breaking methane','Near the surface — 1.5 bar of nitrogen, denser than Earth air','Touchdown — standing on Titan'],
  skyBodies:[{tex:'saturn',size:70,yaw:0.9,pitch:0.42,label:'🪐 Saturn'}]},
 europa:{name:'Europa',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0xa8c4de,hemiGnd:0x20242c,hemiI:0.55,sunCol:0xfff6e0,sunI:2.4,sunYaw:2.2,sunPitch:0.35,sunSize:9,startYaw:0.8,seed:19,ground:{low:[0.82,0.88,0.94],mid:[0.90,0.94,0.98],high:[0.97,0.99,1.0],amp:1.7,freq:0.03,crack:[0.55,0.36,0.22]},scatter:'ice',stars:true,
  sub:'A ball of cracked ice over a global saltwater ocean. Jupiter fills the sky — twelve degrees of banded giant — and barely moves: Europa is tidally locked, so Jupiter hangs at nearly the same spot forever.',
  facts:[['Gravity','1.31 m/s²'],['Temperature','−160 °C mean'],['Atmosphere','Trace O₂ exosphere — effectively vacuum'],['Beneath you','A global ocean under ~15–25 km of ice']],
  dists:['Jupiter: 671,034 km away, spanning ~12° — twenty-four full Moons side by side. From here it is not a point of light; it is a presence.','The Sun: 778.6 million km (5.2 AU), disc 0.1° — sunlight is 4% of Earth’s.'],
  layers:['Exosphere — a whisper of oxygen, sputtered from the ice','Radiation belts — Jupiter’s magnetosphere sandblasts this surface','Touchdown — standing on Europa'],
  skyBodies:[{tex:'jupiter',size:150,yaw:0.8,pitch:0.5,label:'Jupiter'}]},
 enceladus:{name:'Enceladus',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0xbcd2e8,hemiGnd:0x232830,hemiI:0.55,sunCol:0xfff6e0,sunI:2.4,sunYaw:2.6,sunPitch:0.3,sunSize:8,startYaw:1.4,seed:23,ground:{low:[0.88,0.92,0.97],mid:[0.94,0.97,1.0],high:[1,1,1],amp:1.3,freq:0.028},scatter:'ice',stars:true,plumes:true,
  sub:'The whitest world known — fresh ice falling from its own geysers keeps it mirror-bright. Saturn occupies a huge swath of sky, and vents near the south pole spray an ocean into space.',
  facts:[['Gravity','0.113 m/s² — a good jump would take minutes to land'],['Temperature','−201 °C mean'],['Atmosphere','None (local plume gas only)'],['Famous for','Ocean geysers feeding Saturn’s E ring']],
  dists:['Saturn: 237,948 km away, spanning ~28° — a wall of banded gold filling the sky.','The Sun: 1.43 billion km (9.58 AU) — sunlight at 1% strength.'],
  layers:['No atmosphere — straight down to the ice','The plume zone — geyser jets rise hundreds of kilometres','Touchdown — standing on Enceladus'],
  skyBodies:[{tex:'saturn',size:330,yaw:1.4,pitch:0.55,label:'🪐 Saturn'}]},
 triton:{name:'Triton',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0xd8b8c4,hemiGnd:0x2a2026,hemiI:0.5,sunCol:0xffffff,sunI:2.2,sunYaw:2.9,sunPitch:0.8,sunSize:7,startYaw:0.7,seed:29,ground:{low:[0.62,0.45,0.42],mid:[0.76,0.60,0.56],high:[0.88,0.76,0.72],amp:2.6,freq:0.022},scatter:'ice',stars:true,
  sub:'Pink nitrogen frost on the coldest measured surface in the solar system. Neptune glows blue overhead; the Sun is a brilliant star that gives almost no warmth.',
  facts:[['Gravity','0.78 m/s²'],['Temperature','−235 °C — coldest surface ever measured'],['Atmosphere','Thin N₂ · ~0.0014 bar'],['Oddity','A captured Kuiper Belt world orbiting backwards']],
  dists:['Neptune: 354,760 km away, spanning ~8° of sky.','The Sun: 4.50 billion km (30.1 AU) — sunlight here is ~900× weaker than on Earth; noon feels like deep twilight.'],
  layers:['Thin nitrogen exosphere — barely an atmosphere at all','Nitrogen geyser zone — dark plumes stain the pink ice','Touchdown — standing on Triton'],
  skyBodies:[{tex:'neptune',size:100,yaw:0.7,pitch:0.48,label:'Neptune'}]},
 pluto:{name:'Pluto',sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0xcbb59a,hemiGnd:0x241c14,hemiI:0.5,sunCol:0xffffff,sunI:2.2,sunYaw:3.4,sunPitch:0.75,sunSize:6,startYaw:2.0,seed:31,ground:{low:[0.42,0.32,0.20],mid:[0.60,0.46,0.30],high:[0.80,0.70,0.54],amp:3.2,freq:0.02},scatter:'rocks',rockCol:0xa8845c,stars:true,
  sub:'A dim, rust-and-cream world of nitrogen glaciers. The Sun is a dazzling star that lights the ground about as well as a full Moon lights Earth. Charon — half Pluto’s size — looms close and never moves: the two worlds are locked face to face.',
  facts:[['Gravity','0.62 m/s²'],['Temperature','−229 °C mean'],['Atmosphere','Thin N₂, CH₄, CO — freezes out as Pluto cools'],['Famous for','Sputnik Planitia, the heart-shaped glacier']],
  dists:['Charon: just 19,591 km away, spanning 3.5° — seven times wider than our Moon from Earth, and fixed in the sky forever.','The Sun: 5.9 billion km (39.5 AU) — a point of light ~1,600× dimmer than from Earth.'],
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
 var pTex={earth:'earth',jupiter:'jupiter',saturn:'saturn',neptune:'neptune',uranus:'uranus',mars:'mars'}[parent.el.id]||'moon';
 var sunDeg=0.533/Math.max(0.2,parent.el.a);
 SURF[key]={name:mn.n,id:key,generated:true,sky:0x01020a,fog:0x01020a,fogFar:3000,hemiSky:0x8a93a5,hemiGnd:0x1a1c20,hemiI:0.5,sunCol:0xffffff,sunI:2.6,sunYaw:0.5,sunPitch:0.45,sunSize:Math.max(4,sunDeg*12.7),startYaw:1.4,seed:60+mi*7,
  ground:{low:[pc.r*0.42,pc.g*0.42,pc.b*0.42],mid:[pc.r*0.68,pc.g*0.68,pc.b*0.68],high:[Math.min(1,pc.r*0.68+0.3),Math.min(1,pc.g*0.68+0.3),Math.min(1,pc.b*0.68+0.3)],amp:2.8,freq:0.02},scatter:lum>0.72?'ice':'rocks',rockCol:mn.c,stars:true,
  sub:mn.f,
  facts:[['Gravity',(surfaceGravity(key)?surfaceGravity(key).toFixed(surfaceGravity(key)<0.1?4:3)+' m/s²':'Not modelled')],['Diameter',mn.d.toLocaleString('en-US')+' km'],['Parent planet',parent.el.name],['Orbital period',Math.abs(mn.per)+' days'+(mn.per<0?' (retrograde)':'')],['Distance from parent',mn.dist.toLocaleString('en-US')+' km']],
  dists:[parent.el.name+': '+mn.dist.toLocaleString('en-US')+' km away — from this surface it spans ≈'+angDeg.toFixed(2)+'° of sky.','The Sun: ≈'+(parent.el.a*149.6).toFixed(0)+' million km away ('+parent.el.a.toFixed(2)+' AU, via '+parent.el.name+'’s orbit) — its disc spans ≈'+sunDeg.toFixed(3)+'°.'],
  layers:['Descent — no substantial atmosphere here to slow the fall','Touchdown — standing on '+mn.n],
  skyBodies:[{tex:pTex,size:Math.max(3,Math.min(330,angDeg*12.7)),yaw:2.3,pitch:0.5,label:parent.el.name}]};
});
function moonSurfBtns(){return ''}
var surfScene=new THREE.Scene();
var surfCamera=new THREE.PerspectiveCamera(74,innerWidth/innerHeight,0.3,12000);
var surfaceActive=false, currentSurf=null, lastSurfKey='earth', surfCache={},jumpHeight=0,jumpVelocity=0,surfGrounded=true;
var surfYaw=0,surfPitch=0,surfYawT=0,surfPitchT=0,surfPos=new THREE.Vector3(0,0,0), walking=false, walkBob=0, walkBobT=0;
function buildSurfaceGroup(cfg){
 var g=new THREE.Group();g.userData.surfaceConfig=cfg;
 g.add(new THREE.HemisphereLight(cfg.hemiSky==null?0xbfd9ff:cfg.hemiSky,cfg.hemiGnd==null?0x2a2f3a:cfg.hemiGnd,cfg.hemiI==null?0.85:cfg.hemiI));
 var sd=dirYP(cfg.sunYaw,cfg.sunPitch);
 var dl=new THREE.DirectionalLight(cfg.sunCol||0xfff3d6,cfg.sunI==null?2.4:cfg.sunI); dl.position.copy(sd.clone().multiplyScalar(120)); g.add(dl);
 g.add(new THREE.AmbientLight(0xffffff,cfg.ambI==null?0.12:cfg.ambI));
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
 if(cfg.lake){var lk=new THREE.Mesh(new THREE.CircleGeometry(cfg.lake.r,40),new THREE.MeshStandardMaterial({color:cfg.lake.col,roughness:0.12,metalness:0.25,transparent:true,opacity:0.94})); lk.rotation.x=-Math.PI/2; lk.position.set(cfg.lake.x,cfg.lake.y+0.12,cfg.lake.z); g.add(lk)}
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
 g.userData.syntheticProps=g.children.slice(syntheticStart);if(cfg.stars)g.add(starPoints(1100,false));
 /* The sky shell sits ~9,600 m out — three times farther than anything that
    flies in this ground scene ever reaches (the Falcon tops out near
    3,100 m from the pad at SECO), so a launch can NEVER climb to, past or
    near the Moon or the Sun: they stay where they belong, fixed in a
    distant sky, seen only at their true apparent sizes (sprite scales grow
    with the shell distance to preserve those sizes exactly — Earth's Sun
    and Moon both span their real ~0.53°). Celestial discs ignore ground
    fog — they are above the weather, not in it. */
 var sunSpr=new THREE.Sprite(new THREE.SpriteMaterial({map:discTex('sun'),transparent:true,depthWrite:false,opacity:cfg.sunOp==null?1:cfg.sunOp,fog:false}));
 sunSpr.name='Surface sun sprite';sunSpr.position.copy(sd.clone().multiplyScalar(9600)); var ss=(cfg.sunSize||26)*12.64; sunSpr.scale.set(ss,ss,1); g.add(sunSpr);
 (cfg.skyBodies||[]).forEach(function(b){var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:discTex(b.tex),transparent:true,depthWrite:false,opacity:b.op==null?1:b.op,fog:false})); sp.position.copy(dirYP(b.yaw,b.pitch).multiplyScalar(9400)); var bs=b.size*12.7; sp.scale.set(bs,bs,1); g.add(sp)});
 var drift=[];
 if(cfg.clouds){for(var ci=0;ci<14;ci++){var cs=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xffffff,transparent:true,opacity:0.35,depthWrite:false})); cs.position.set((R1(ci+400)-0.5)*700,55+R1(ci+430)*50,(R1(ci+460)-0.5)*700); var csc=90+R1(ci+480)*130; cs.scale.set(csc,csc*0.36,1); g.add(cs); drift.push(cs)}}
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
  /* wind-carved dune ridges */
  for(var di=0;di<9;di++){var da3=R1(di+700)*6.283,dd2=40+R1(di+720)*150,dx2=Math.cos(da3)*dd2,dz2=Math.sin(da3)*dd2;
   var dune=new THREE.Mesh(new THREE.SphereGeometry(9+R1(di+740)*10,14,8),new THREE.MeshStandardMaterial({color:0xb45a28,roughness:1}));dune.scale.set(1.6,0.16,0.55);dune.rotation.y=da3;dune.position.set(dx2,surfHeight(cfg,dx2,dz2)-0.4,dz2);g.add(dune)}}
 if(cfg.id==='moon'){
  /* crater rims you can walk into */
  for(var cri=0;cri<10;cri++){var ca=R1(cri+800)*6.283,cd=18+R1(cri+820)*170,cx2=Math.cos(ca)*cd,cz2=Math.sin(ca)*cd,cr2=3+R1(cri+840)*7;
   var rim=new THREE.Mesh(new THREE.TorusGeometry(cr2,cr2*0.14,6,26),new THREE.MeshStandardMaterial({color:0x84898f,roughness:1}));rim.rotation.x=Math.PI/2;rim.position.set(cx2,surfHeight(cfg,cx2,cz2)+0.15,cz2);g.add(rim);
   var bowl=new THREE.Mesh(new THREE.CircleGeometry(cr2,26),new THREE.MeshStandardMaterial({color:0x55585e,roughness:1}));bowl.rotation.x=-Math.PI/2;bowl.position.set(cx2,surfHeight(cfg,cx2,cz2)+0.06,cz2);g.add(bowl)}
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
  /* cracked basalt slabs & a Venera-style lander that survived ~2 hours */
  for(var vi=0;vi<12;vi++){var va=R1(vi+900)*6.283,vd=12+R1(vi+920)*150,vx=Math.cos(va)*vd,vz=Math.sin(va)*vd;
   var slab=new THREE.Mesh(new THREE.BoxGeometry(2+R1(vi+940)*3.4,0.35,1.6+R1(vi+960)*2.4),new THREE.MeshStandardMaterial({color:0x3d2b18,roughness:1}));slab.position.set(vx,surfHeight(cfg,vx,vz)+0.1,vz);slab.rotation.y=va;g.add(slab)}
  var vn=new THREE.Group();var vnb=new THREE.Mesh(new THREE.SphereGeometry(1.05,16,12),MAT_SILVER);vnb.position.y=1.3;vn.add(vnb);
  var vnr=new THREE.Mesh(new THREE.TorusGeometry(1.5,0.16,8,20),MAT_DARK);vnr.rotation.x=Math.PI/2;vnr.position.y=0.35;vn.add(vnr);
  vn.position.set(-14,surfHeight(cfg,-14,-8),-8);g.add(vn);
  var vnT=tagSprite('VENERA-STYLE LANDER · built like a bathysphere','#fcd34d');vnT.position.set(-14,surfHeight(cfg,-14,-8)+4.6,-8);g.add(vnT)}
 if(cfg.id==='titan'){
  /* Huygens probe by the methane shore + water-ice boulders */
  var hy=new THREE.Group();var hyb=new THREE.Mesh(new THREE.ConeGeometry(1.3,1.1,14),MAT_SILVER);hyb.position.y=0.8;hy.add(hyb);
  var hym=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,1.4,5),MAT_DARK);hym.position.y=1.9;hy.add(hym);
  hy.position.set(cfg.lake.x-20,surfHeight(cfg,cfg.lake.x-20,cfg.lake.z+8),cfg.lake.z+8);g.add(hy);
  var hyT=tagSprite('HUYGENS PROBE · landed 14 Jan 2005','#fcd34d');hyT.position.set(cfg.lake.x-20,surfHeight(cfg,cfg.lake.x-20,cfg.lake.z+8)+4.2,cfg.lake.z+8);g.add(hyT)}
 if(cfg.id==='europa'){
  /* chaos terrain: tilted ice rafts among the lineae */
  for(var ei=0;ei<14;ei++){var ea=R1(ei+1000)*6.283,ed=16+R1(ei+1020)*170,ex=Math.cos(ea)*ed,ez=Math.sin(ea)*ed;
   var raft=new THREE.Mesh(new THREE.BoxGeometry(2.5+R1(ei+1040)*4,0.5,2+R1(ei+1060)*3),new THREE.MeshStandardMaterial({color:0xdcecf7,roughness:0.6}));raft.position.set(ex,surfHeight(cfg,ex,ez)+0.2,ez);raft.rotation.set((R1(ei+1080)-0.5)*0.3,R1(ei+1100)*3,(R1(ei+1120)-0.5)*0.3);g.add(raft)}}
 if(cfg.id==='enceladus'){
  /* the tiger stripes: four dark fractures near the south pole terrain */
  for(var si=0;si<4;si++){var stripe=new THREE.Mesh(new THREE.BoxGeometry(46,0.12,1.1),new THREE.MeshStandardMaterial({color:0x7fb2d9,roughness:0.4,emissive:0x1d4ed8,emissiveIntensity:0.25}));stripe.position.set(-30+si*7,surfHeight(cfg,-30+si*7,34)+0.25,34+si*3);stripe.rotation.y=0.5;g.add(stripe)}
  var stT=tagSprite('TIGER STRIPES · the geysers’ source fractures','#bae6fd');stT.position.set(-16,surfHeight(cfg,-16,36)+5,36);g.add(stT)}
 if(cfg.id==='pluto'){
  /* the heart: a smooth nitrogen-ice plain inlay, Sputnik Planitia */
  var heart=new THREE.Mesh(new THREE.CircleGeometry(34,36),new THREE.MeshStandardMaterial({color:0xe8dcc2,roughness:0.35}));heart.rotation.x=-Math.PI/2;heart.position.set(46,surfHeight(cfg,46,-20)+0.15,-20);heart.scale.set(1,1.35,1);g.add(heart);
  var hT=tagSprite('SPUTNIK PLANITIA · nitrogen glacier','#fde68a');hT.position.set(46,surfHeight(cfg,46,-20)+6,-20);g.add(hT)}
 if(cfg.id==='triton'){
  /* cantaloupe terrain: dimpled nitrogen ice */
  for(var ti2=0;ti2<16;ti2++){var ta2=R1(ti2+1200)*6.283,td2=14+R1(ti2+1220)*160,tx2=Math.cos(ta2)*td2,tz2=Math.sin(ta2)*td2;
   var dim=new THREE.Mesh(new THREE.SphereGeometry(1.6+R1(ti2+1240)*1.6,10,6),new THREE.MeshStandardMaterial({color:0xc9a0a0,roughness:1}));dim.scale.y=0.35;dim.position.set(tx2,surfHeight(cfg,tx2,tz2)+0.1,tz2);g.add(dim)}}
 if(cfg.id==='earth'){
  /* ===== LC-39A ON THE LAND YOU WALK ON =====
     The Falcon 9 stands at full human scale (the model is built in metres)
     on a concrete pad on this same terrain — blue sky overhead, trees and
     the lake around it, the Moon in the sky. This is where launches happen:
     on Earth, inside the atmosphere, watched from the ground — never on
     the orbital globe among the other planets. Walk right up to it. */
  var padY=surfHeight(cfg,EARTH_PAD.x,EARTH_PAD.z), lzY=surfHeight(cfg,EARTH_LZ.x,EARTH_LZ.z);
  var concM=new THREE.MeshStandardMaterial({color:0x9aa0a6,roughness:0.95});
  var padDisc=new THREE.Mesh(new THREE.CylinderGeometry(12,13,0.5,36),concM); padDisc.position.set(EARTH_PAD.x,padY+0.1,EARTH_PAD.z); g.add(padDisc);
  var mount2=new THREE.Mesh(new THREE.BoxGeometry(7,1.6,7),MAT_DARK); mount2.position.set(EARTH_PAD.x,padY+0.9,EARTH_PAD.z); g.add(mount2);
  var tw2=new THREE.Group(); tw2.position.set(EARTH_PAD.x-6.5,padY+0.3,EARTH_PAD.z-2); g.add(tw2);   // fixed service structure + crew arm
  lcPart(tw2,new THREE.BoxGeometry(2.6,56,2.6),MAT_TOWER,0,28,0);
  for(var t2i=0;t2i<6;t2i++)lcPart(tw2,new THREE.BoxGeometry(5.4,0.9,5.4),MAT_TOWER,0,5+t2i*10,0);
  lcPart(tw2,new THREE.BoxGeometry(6.4,1.8,3),MAT_WHITE,3.4,52,2);
  [[13,-6],[-12,9],[2,-14]].forEach(function(mp){var mst2=new THREE.Group(); mst2.position.set(EARTH_PAD.x+mp[0],padY,EARTH_PAD.z+mp[1]); g.add(mst2);
   lcPart(mst2,new THREE.CylinderGeometry(0.18,0.4,80,6),MAT_WHITE,0,40,0)});          // lightning masts — taller than the rocket, as at the real Cape
  var lzDisc=new THREE.Mesh(new THREE.CylinderGeometry(9.5,10.5,0.5,32),new THREE.MeshStandardMaterial({color:0x3c4148,roughness:0.95})); lzDisc.position.set(EARTH_LZ.x,lzY+0.1,EARTH_LZ.z); g.add(lzDisc);
  var lzRing=new THREE.Mesh(new THREE.TorusGeometry(6.8,0.35,8,40),new THREE.MeshStandardMaterial({color:0xf59e0b,roughness:0.6})); lzRing.rotation.x=Math.PI/2; lzRing.position.set(EARTH_LZ.x,lzY+0.42,EARTH_LZ.z); g.add(lzRing);
  var falcon=buildFalcon();                                                              // metres: ~68.6 of the real 70 m
  var padPos=new THREE.Vector3(EARTH_PAD.x,padY+1.7,EARTH_PAD.z);                      // rocket base sits on the mount, on the land
  falcon.position.copy(padPos); falcon.rotation.y=0.6; g.add(falcon);
  var fS1=falcon.userData.s1, fS2=falcon.userData.s2;
  var fl1m=new THREE.SpriteMaterial({map:dotTex,color:0xffb347,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
  var flame1=new THREE.Sprite(fl1m); flame1.position.y=-4; flame1.scale.set(5,16,1); fS1.add(flame1);
  var fl2m=new THREE.SpriteMaterial({map:dotTex,color:0xffd9a0,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
  var flame2=new THREE.Sprite(fl2m); flame2.position.y=-3.4; flame2.scale.set(3.4,10,1); fS2.add(flame2);
  var smokeArr=[];
  var lunxSky=window.Lunx?Lunx.buildSky(THREE,g,sd):null;
  var exhaust=new THREE.PointLight(0xffa24d,0,110,2),exhaust2=new THREE.PointLight(0xffcf8a,0,80,2);g.add(exhaust,exhaust2);
  for(var sm2=0;sm2<24;sm2++){var ssp=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xe8edf2,transparent:true,opacity:0,depthWrite:false}));
   ssp.userData={a:sm2/24*Math.PI*2,r:4,sp:0.6+((sm2*37)%10)/14}; ssp.position.set(EARTH_PAD.x+Math.cos(ssp.userData.a)*4,padY+1.2,EARTH_PAD.z+Math.sin(ssp.userData.a)*4); ssp.scale.setScalar(6); g.add(ssp); smokeArr.push(ssp)}
  var padTag=tagSprite('LC-39A · FALCON 9 — walk up and look','#7dd3fc'); padTag.scale.set(26,4.8,1); padTag.position.set(EARTH_PAD.x,padY+86,EARTH_PAD.z); g.add(padTag);
  var lzTag=tagSprite('LANDING ZONE — the booster comes home here','#fcd34d'); lzTag.scale.set(24,4.5,1); lzTag.position.set(EARTH_LZ.x,lzY+16,EARTH_LZ.z); g.add(lzTag);
  var dhx=EARTH_LZ.x-EARTH_PAD.x, dhz=EARTH_LZ.z-EARTH_PAD.z, dhl=Math.sqrt(dhx*dhx+dhz*dhz);
  g.userData.launch={falcon:falcon,s1:fS1,s2:fS2,flame:flame1,flame2:flame2,smoke:smokeArr,exhaust:exhaust,exhaust2:exhaust2,legacyTower:tw2,legacyPad:[padDisc,mount2],legacyLanding:[lzDisc,lzRing],lunxSky:lunxSky,legacyClouds:drift.slice(),siteTags:[padTag,lzTag],
   groundDatum:padY,padPos:padPos,lzPos:new THREE.Vector3(EARTH_LZ.x,lzY+0.35,EARTH_LZ.z),
   dirH:new THREE.Vector3(dhx/dhl,0,dhz/dhl),faceYaw:0.6,
   axis:new THREE.Vector3(dhz/dhl,0,-dhx/dhl)};
 }
 g.userData.drift=drift;
 return g;
}
/* The traveller sets the pace of every planet/moon entry and return:
   descSpeed divides every duration of the trip (approach flight, the
   layer-by-layer descent, the climb back to orbit), so going down and
   coming back are always animated flights at the chosen speed — never a
   cut, never a teleport. Set in the Surface panel or in the bar while
   standing on the surface; both controls stay in sync. */
var descSpeed=1;
var diveLockUntil=0, lastDiveExit=0;   // zoom-dive suppression: while a descent is running, and for a few seconds after leaving a surface, so the trip down never re-triggers itself
function tripMul(){return (SETTINGS.flight>0?SETTINGS.flight:1)/descSpeed}
function showAtmoEntry(cfg,done){
 if(window.UniverseTransit&&UniverseTransit.start(THREE,cfg,TEX[cfg.id],TEX_CLOUDS,'down',descSpeed,done))return;
 var ov=document.getElementById('atmoEntry'), list=document.getElementById('atmoLayers');
 document.getElementById('atmoTitle').textContent=(cfg.kind==='deck'?'Descending into ':'Entering the atmosphere of ')+cfg.name;
 list.innerHTML='';
 var items=cfg.layers.map(function(L){var d=document.createElement('div'); d.className='atmo-layer'; d.textContent=L; list.appendChild(d); return d});
 ov.classList.add('show');
 var stepMs=(reducedMotion?70:430)/descSpeed, i=0;
 var iv=setInterval(function(){
  if(i>0)items[i-1].classList.add('done');
  if(i<items.length){items[i].classList.add('on'); i++}
  else{clearInterval(iv); veilEl.classList.add('on'); setTimeout(function(){ov.classList.remove('show'); done(); veilEl.classList.remove('on')},reducedMotion?60:320)}
 },stepMs);
}
var surfReturnMode='solar';
function enterAtmosphere(name){var _id=String(name).toLowerCase();if(window.UniverseRealism&&UniverseRealism.BODIES[_id]&&!UniverseRealism.BODIES[_id].landable){openDestinationPicker(simLocationId||'earth');destState.to=_id;destState.mode='orbit';updateDestinationFooter();return}
 var key=String(name).toLowerCase(), cfg=SURF[key]; if(!cfg||(window.UniverseTransit&&UniverseTransit.active()))return; lastSurfKey=key; surfReturnMode=(mode==='surface'||mode==='launch')?'solar':mode; document.body.classList.add('entering');
 diveLockUntil=performance.now()+25000;
 infoPanel.classList.remove('show'); sidePanel.classList.remove('show');
 var reg=REG[key];
 if(reg&&reg.obj&&!surfaceActive){following=null; syncFollowHud(); var r=visRadius(reg.obj); flyToObject(reg.obj,Math.max(r*1.18,r+0.35),false,tripMul(),true)}
 showAtmoEntry(cfg,function(){activateSurface(cfg)});
}
function activateSurface(cfg){
 currentSurf=cfg; surfaceActive=true; camAnim=null; controls.enabled=false;
 if(!surfCache[cfg.id])surfCache[cfg.id]=buildSurfaceGroup(cfg);
 while(surfScene.children.length)surfScene.remove(surfScene.children[0]);
 surfScene.add(surfCache[cfg.id]);
 document.getElementById('jumpBtn').disabled=cfg.kind==='deck'||!surfaceGravity(cfg.id);var sourceEl=document.getElementById('surfDataSource');if(sourceEl)sourceEl.textContent='';
 if(window.UniverseTerrain)UniverseTerrain.apply(THREE,cfg,surfCache[cfg.id],surfHeight).catch(e=>console.warn('Measured terrain apply failed',e));
 surfScene.background=new THREE.Color(cfg.sky); surfScene.fog=new THREE.Fog(cfg.fog,20,cfg.fogFar);
 document.body.classList.remove('entering'); document.body.classList.add('surfacing');
 surfPos.set(0,0,0); jumpHeight=0;jumpVelocity=0;surfGrounded=true;surfYaw=surfYawT=(cfg.startYaw==null?cfg.sunYaw+2.4:cfg.startYaw); surfPitch=surfPitchT=0.04;
 document.getElementById('surfTitle').textContent=cfg.name;
 document.body.classList.remove('surf-open'); var stg=document.getElementById('surfToggle'); if(stg){stg.textContent='Details ▾';stg.setAttribute('aria-expanded','false')}
 var gv=document.getElementById('surfGrav'); if(gv&&cfg.facts&&cfg.facts[0])gv.textContent='g = '+String(cfg.facts[0][1]).split(' —')[0];
 document.getElementById('surfSub').textContent='';
 var f=document.getElementById('surfFacts'); f.innerHTML='';
 cfg.facts.slice(0,0).forEach(function(p){var dv=document.createElement('div'); var dt=document.createElement('dt'); dt.textContent=p[0]; var dd=document.createElement('dd'); dd.textContent=p[1]; dv.appendChild(dt); dv.appendChild(dd); f.appendChild(dv)});
 var dl2=document.getElementById('surfDists'); dl2.innerHTML='';
 cfg.dists.slice(0,0).forEach(function(s){var li=document.createElement('li'); li.textContent=s; dl2.appendChild(li)});
 var sg=document.getElementById('surfSights'); sg.innerHTML='';
 var mkSight=function(label,yaw,pitch){var b=document.createElement('button'); b.type='button'; b.className='chip'; b.textContent=label; b.onclick=function(){surfYawT=yaw; surfPitchT=pitch}; sg.appendChild(b)};
 mkSight('☀ The Sun',cfg.sunYaw,cfg.sunPitch);
 (cfg.skyBodies||[]).forEach(function(b){mkSight(b.label,b.yaw,b.pitch)});
 if(cfg.id==='earth'){mkSight('🚀 Falcon 9 at LC-39A',Math.atan2(-EARTH_PAD.x,-EARTH_PAD.z),0.16); mkSight('🎯 Landing Zone',Math.atan2(-EARTH_LZ.x,-EARTH_LZ.z),0.05)}
 if(cfg.id==='mars'){mkSight('🤖 Perseverance',Math.atan2(-15,11),0.02); mkSight('🤖 Curiosity',Math.atan2(24,-18),0.02)}
 if(cfg.id==='moon'){mkSight('🛬 The lander',Math.atan2(-13,-9),0.02)}
 if(cfg.id==='titan'){mkSight('🛰 Huygens probe',Math.atan2(-(cfg.lake.x-20),-(cfg.lake.z+8)),0.02)}
 mkSight('— The horizon',surfYawT,0.0);
 if(window.UniverseRealism)buildRealismBar(cfg);
 surfFov=74; surfCamera.fov=74; surfCamera.updateProjectionMatrix();
 updateSurface(0);
 if(typeof lcPending!=='undefined'&&lcPending&&cfg.id==='earth'){lcPending=false; beginLaunchAtPad()}
}
/* Leaving a world is a flight, not a cut: the camera climbs, the atmosphere
   layers pass in reverse with a live altitude readout, the sky blackens —
   and only then are you back in orbit, with the camera flying out to the
   normal viewing distance. */
var exitingSurface=false;
function restoreSurfMode(){if(mode==='surface'||mode==='launch'){mode=surfReturnMode||'solar';document.querySelectorAll('.mode-btn').forEach(function(b){b.classList.toggle('active',b.dataset.mode===mode)});if(typeof syncModesLabel==='function')syncModesLabel();}}
function exitSurface(){
 if(!surfaceActive||exitingSurface)return; exitingSurface=true;
 if(launchActive)exitLaunch();          // leaving the ground ends any launch in progress — HUD, sound and fog go with it
 var cfg=currentSurf, reg=REG[lastSurfKey];
 if(window.UniverseTransit&&UniverseTransit.start(THREE,cfg,TEX[cfg.id],TEX_CLOUDS,'up',descSpeed,function(){surfaceActive=false;currentSurf=null;exitingSurface=false;diveLockUntil=0;lastDiveExit=performance.now();document.body.classList.remove('surfacing','surf-open');controls.enabled=true;restoreSurfMode();if(reg&&reg.ud){inspectObject(reg.ud,focusDist(reg.ud));}}))return;
 var ov=document.getElementById('atmoEntry'), list=document.getElementById('atmoLayers');
 document.getElementById('atmoTitle').textContent='Leaving '+cfg.name+' — climbing back to orbit';
 var layers=cfg.layers.slice().reverse();
 list.innerHTML='';
 var items=layers.map(function(L){var d=document.createElement('div'); d.className='atmo-layer'; d.textContent=L.replace(/^Touchdown.*$/,'Surface — engines lit, climbing away').replace(/^Station-keeping.*$/,'Cloud deck — climbing away'); list.appendChild(d); return d});
 var alt=document.createElement('div'); alt.className='atmo-layer on'; alt.style.marginTop='10px'; list.appendChild(alt);
 setTimeout(function(){ov.classList.add('show')},reducedMotion?30:500);
 var t0=performance.now(), total=(reducedMotion?500:2400)/descSpeed, maxAlt=cfg.id==='earth'?400:(cfg.kind==='deck'?300:180);
 var climb=setInterval(function(){
  var k=Math.min(1,(performance.now()-t0)/total), e=k*k*(3-2*k);
  surfCamera.position.y+= (2.2+k*7);                       // the ground falls away beneath you
  surfPitchT=Math.min(0.9,surfPitchT+0.004);
  var idx=Math.min(items.length-1,Math.floor(e*items.length));
  items.forEach(function(it,j){it.classList.toggle('on',j===idx); it.classList.toggle('done',j<idx)});
  alt.textContent='Altitude ≈ '+Math.round(maxAlt*e).toLocaleString('en-US')+' km · '+(k>=1?'orbit reached':(cfg.kind==='deck'?'rising through the cloud decks':'rising through the sky'));
  if(k>=1){clearInterval(climb); veilEl.classList.add('on');
   setTimeout(function(){ov.classList.remove('show'); veilEl.classList.remove('on');
    surfaceActive=false; currentSurf=null; exitingSurface=false; diveLockUntil=0; lastDiveExit=performance.now();
    document.body.classList.remove('surfacing'); document.body.classList.remove('surf-open'); controls.enabled=true; restoreSurfMode();
    if(reg&&reg.ud){inspectObject(reg.ud,focusDist(reg.ud))}
   },reducedMotion?60:300)}
 },50);
}
/* ============ ZOOM-IN ENTRY & BODY COLLISION ============
   The camera must never pass through a world and come out the other side.
   Two guards run every frame in the orbital view:
   1) checkAtmosphereDive — when you zoom right into a landable world, down
      inside its atmosphere shell (~1.3× its radius, where its glow shell
      sits), the descent takes over: through the clouds and the atmosphere
      layers, down to the actual land and terrain. This is for EVERY planet
      and moon that has a surface — Earth, the Moon, Mars, Titan, Io,
      Ganymede, Charon, all of them — not just Earth.
   2) enforceBodyCollisions — a hard floor under every solid body (the Sun,
      the planets, the dwarf planets, all the moons, the spacecraft):
      resolveSegmentCollision slides the camera along the surface instead of
      letting it pass through, so no globe can ever be flown through,
      whatever the controls target happens to be.
   MERGE — DUAL BEHAVIOUR, keyed to the observable-vs-simulation seam:
   auto-dive (1) runs ONLY in the OBSERVABLE view, i.e. while the real
   simulation is not active. The simulation is active exactly when
   simOrbit is set (enterOrbit, merged line ~2687) or a real voyage is
   running (travelAnim set by startRealTravel, merged line ~2759); both are
   cleared by leaveSimulationToObservable. In the simulation,
   Zooming close never auto-lands: descent starts only from the Surface
   list or the Land button, and the collision floor (2) still applies. */
var diveTmp=new THREE.Vector3();
function checkAtmosphereDive(){
 /* Observable view only — see the dual-behaviour note above. In the real
    simulation (orbiting: simOrbit set; travelling: travelAnim running)
    zooming never auto-dives. */
 if(simOrbit||travelAnim)return;
 if(surfaceActive||camAnim||exitingSurface||(window.UniverseTransit&&UniverseTransit.active()))return;
 var now=performance.now();
 if(now<diveLockUntil||now-lastDiveExit<4000)return;
 if(typeof flight!=='undefined'&&flight.active)return;
 if(typeof voyage!=='undefined'&&voyage.active)return;
 if(typeof launchActive!=='undefined'&&launchActive)return;
 if(following&&typeof shipGroup!=='undefined'&&following===shipGroup)return;
 if(!solidBodies)buildSolidBodies();
 var best=null,bestRatio=1;
 for(var i=0;i<solidBodies.length;i++){var b=solidBodies[i],cfg=SURF[b.name.toLowerCase()]; if(!cfg)continue;
  b.obj.getWorldPosition(diveTmp);
  var trig=Math.max(b.r*1.30,0.40), ratio=camera.position.distanceTo(diveTmp)/trig;
  if(ratio<bestRatio){bestRatio=ratio;best=cfg}}
 if(best)enterAtmosphere(best.name);
}
var solidBodies=null;
function buildSolidBodies(){
 solidBodies=[{obj:sun,r:6,name:'Sun'}];
 Object.keys(planetRecs).forEach(function(id){var rec=planetRecs[id]; solidBodies.push({obj:rec.mesh,r:rec.el.vr,name:rec.el.name})});
 moonRecs.forEach(function(mr){solidBodies.push({obj:mr.mesh,r:visRadius(mr.mesh),name:mr.mn.n})});
 Object.keys(craftRecs).forEach(function(id){solidBodies.push({obj:craftRecs[id].grp,r:0.65,name:craftRecs[id].cr.name})});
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
 var k=Math.min(1,dt*4+0.001); surfYaw+=(surfYawT-surfYaw)*k; surfPitch+=(surfPitchT-surfPitch)*k;
 var gNum=surfaceGravity(currentSurf.id)||9.80665;
 var prevTerrY=surfHeight(currentSurf,surfPos.x,surfPos.z);
 if(walking&&!exitingSurface){/* stride speed and step-bob scale with this world's real g */
  var sp=3.4*dt*Math.max(0.45,Math.min(1.15,Math.pow(9.80665/Math.max(0.003,gNum),0.22))); surfPos.x+=-Math.sin(surfYaw)*sp; surfPos.z+=-Math.cos(surfYaw)*sp; var L=surfPos.length(); if(L>230)surfPos.multiplyScalar(230/L);
  walkBobT=(walkBobT||0)+dt*(4+6*Math.max(0.3,Math.min(1.4,9.80665/Math.max(0.003,gNum)))); walkBob=Math.sin(walkBobT)*0.09*Math.max(0.4,Math.min(1.6,9.80665/Math.max(0.003,gNum)))}
 else walkBob=(walkBob||0)*0.9;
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
  surfCamera.position.set(surfPos.x,eyeY,surfPos.z);
 }
 surfCamera.rotation.order='YXZ'; surfCamera.rotation.y=surfYaw; surfCamera.rotation.x=surfPitch; surfCamera.rotation.z=0;
 var grp=surfCache[currentSurf.id];
 if(grp&&grp.userData.drift)grp.userData.drift.forEach(function(s,i){s.position.x+=dt*(0.6+(i%3)*0.3); if(s.position.x>380)s.position.x=-380});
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
var pinchD=0;
renderer.domElement.addEventListener('touchmove',function(e){if(surfaceActive&&lcCamGround()&&e.touches.length===2){var dx=e.touches[0].clientX-e.touches[1].clientX,dy=e.touches[0].clientY-e.touches[1].clientY,d=Math.sqrt(dx*dx+dy*dy);
 if(pinchD>0){surfFov=Math.max(24,Math.min(90,surfFov+(pinchD-d)*0.05)); surfCamera.fov=surfFov; surfCamera.updateProjectionMatrix()}
 pinchD=d}},{passive:true});
renderer.domElement.addEventListener('touchend',function(){pinchD=0},{passive:true});
window.addEventListener('pointerup',function(){lookDrag=null});
document.getElementById('surfExit').onclick=exitSurface;
/* ===== Realism: observable vs simulation =====
   Observable (◎) = instant overview. Simulation = standing, travelling or
   orbiting: the destination picker lists moons, planets and other objects;
   travel uses current calculated positions where the app has them, the
   target grows by true angular diameter, and bodies without ground data
   are orbited at a user-chosen distance instead of landed on. */
var travelAnim=null, earthGlobalDem=null;
var simLocationId='earth', simOrbit=null, destState={from:'earth',to:null,mode:'orbit',orbitKm:null};
function surfaceGravity(id){
 var p=window.UniversePhysics?UniversePhysics.gravity(id,0):null;
 if(p)return p;
 var b=window.UniverseRealism&&UniverseRealism.BODIES[id];
 return b?b.gravity:null;
}
function bodyPositionKm(id,ms){
 ms=ms==null?simMs:ms;
 if(id==='sun')return[0,0,0];
 var rec=planetRecs[id];
 if(rec){var v=keplerAU(rec.el,(ms-J2000)/86400000);return[v.x*AU_KM,v.y*AU_KM,v.z*AU_KM]}
 if(id==='moon'){
  var sp=window.UniverseEphemeris&&UniverseEphemeris.get('spice-moon',ms);
  var earth=bodyPositionKm('earth',ms);
  if(sp)return[earth[0]+sp[0],earth[1]+sp[1],earth[2]+sp[2]];
  try{var gv=Astronomy.GeoVector('Moon',new Date(ms),false);
   var gy=gv.y*CEPS+gv.z*SEPS,gz=-gv.y*SEPS+gv.z*CEPS;
   return[earth[0]+gv.x*AU_KM,earth[1]+gz*AU_KM,earth[2]-gy*AU_KM];}catch(e){}
 }
 var mr=moonRecs.find(function(x){return x.mn.n.toLowerCase()===id});
 if(mr){
  var parent=bodyPositionKm(mr.mn.p,ms);if(!parent)return null;
  var measured=window.UniverseEphemeris&&UniverseEphemeris.get(id,ms);
  if(measured)return[parent[0]+measured[0],parent[1]+measured[1],parent[2]+measured[2]];
  var ang=mr.phase+((ms-J2000)/86400000)/mr.mn.per*Math.PI*2;
  return[parent[0]+Math.cos(ang)*mr.mn.dist,parent[1]+Math.sin(ang)*mr.mn.dist*0.18,parent[2]+Math.sin(ang)*mr.mn.dist];
 }
 var cr=craftRecs[id]&&craftRecs[id].cr;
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
   return[ep2[0]+Math.cos(a)*cr.orbKm,ep2[1]+Math.sin(a)*cr.orbKm*0.42,ep2[2]+Math.sin(a)*cr.orbKm];
  }
  if(cr.kind==='l2'){var e3=bodyPositionKm('earth',ms),len=Math.hypot(e3[0],e3[1],e3[2])||1;
   return[e3[0]+e3[0]/len*1500000,e3[1]+e3[1]/len*1500000,e3[2]+e3[2]/len*1500000]}
  if(cr.kind==='sunorbit'){var pv2=keplerAU({a:cr.a,e:cr.e,I:8,L:40,lp:280,om:100,period:cr.period},d);
   return[pv2.x*AU_KM,pv2.y*AU_KM,pv2.z*AU_KM]}
  if(cr.kind==='jupiter'){var jp=bodyPositionKm('jupiter',ms),ja=(d/cr.per)*Math.PI*2;
   return[jp[0]+Math.cos(ja)*75692,jp[1]+Math.sin(ja)*75692*0.33,jp[2]+Math.sin(ja)*75692]}
  if(cr.kind==='mars'||cr.kind==='marsorbit'){var mp=bodyPositionKm('mars',ms);
   if(cr.kind==='mars')return mp;
   var ma=((id==='maven'?1.9:id==='odyssey'?4.0:0)+(d/(cr.perH/24))*Math.PI*2);
   return[mp[0]+Math.cos(ma)*cr.orbKm,mp[1]+Math.sin(ma)*cr.orbKm*0.85,mp[2]+Math.sin(ma)*cr.orbKm]}
  if(cr.kind==='cruise'){
   var p0=keplerAU(planetRecs.earth.el,(Date.parse(cr.launchDate)-J2000)/86400000);
   var targetEl=planetRecs[cr.target==='jupiterL4'?'jupiter':cr.target].el;
   var p1=keplerAU(targetEl,(Date.parse(cr.arrivalDate)-J2000)/86400000);
   var f=Math.max(0,Math.min(1,(ms-Date.parse(cr.launchDate))/(Date.parse(cr.arrivalDate)-Date.parse(cr.launchDate))));
   return[(p0.x+(p1.x-p0.x)*f)*AU_KM,(p0.y+(p1.y-p0.y)*f)*AU_KM,(p0.z+(p1.z-p0.z)*f)*AU_KM];
  }
  if(cr.kind==='escape'){var au=craftAU(cr,d),dir=dirvOf(cr);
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
 if(craftRecs[id])return'modeled position';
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
  var id=b.targetId||{earth:'earth',jupiter:'jupiter',saturn:'saturn',neptune:'neptune',uranus:'uranus',mars:'mars'}[b.tex];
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
 if(cfg.id==='earth'){
  R.PLACES.forEach(function(p){var b=document.createElement('button');b.type='button';b.className='chip';
   b.textContent='📍 '+p.name.split(',')[0];b.title='Land at '+p.name+' ('+p.lat+', '+p.lon+')';
   b.onclick=function(){landAtPlace(p)};host.appendChild(b)});
  var lat=document.createElement('input');lat.type='number';lat.placeholder='lat';lat.style.width='64px';lat.setAttribute('aria-label','Latitude');
  var lon=document.createElement('input');lon.type='number';lon.placeholder='lon';lon.style.width='64px';lon.setAttribute('aria-label','Longitude');
  var go=document.createElement('button');go.type='button';go.className='chip';go.textContent='📍 Go';
  go.onclick=function(){var la=parseFloat(lat.value),lo=parseFloat(lon.value);
   if(isFinite(la)&&isFinite(lo))landAtPlace({id:'custom',name:la.toFixed(2)+', '+lo.toFixed(2),lat:Math.max(-85,Math.min(85,la)),lon:((lo+540)%360)-180})};
  host.appendChild(lat);host.appendChild(lon);host.appendChild(go);
 }
}
function destinationTexture(id){
 var hires={earth:1,moon:1,mercury:1,venus:1,mars:1,jupiter:1,saturn:1,uranus:1,neptune:1,
  io:1,europa:1,ganymede:1,callisto:1,mimas:1,enceladus:1,tethys:1,dione:1,rhea:1,iapetus:1,triton:1};
 if(hires[id])return'assets/tex/hires/'+id+'.jpg';
 if(id==='sun')return'assets/tex/sun_2k.jpg';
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
function setTravelDisc(id,angularDeg,phaseDeg){
 var R=window.UniverseRealism,disc=document.getElementById('travelDisc'),
  shade=document.getElementById('travelShade'),tex=destinationTexture(id);
 disc.style.backgroundImage=tex?'url('+tex+')':'none';
 disc.style.backgroundColor=id==='sun'?'#fde68a':(R.BODIES[id].group==='moons'?'#94a3b8':'#334155');
 var px=R.apparentPx(angularDeg,innerHeight,60);
 var capped=px>Math.min(innerWidth,innerHeight)*1.35;
 px=Math.max(2,Math.min(Math.min(innerWidth,innerHeight)*1.35,px));
 disc.style.width=px+'px';disc.style.height=px+'px';
 var lit=R.illuminatedFraction(phaseDeg);
 if(lit==null||id==='sun')shade.style.background='transparent';
 else{
  var dark=Math.round((1-lit)*100);
  shade.style.background='linear-gradient(90deg, rgba(0,0,0,.88) 0%, rgba(0,0,0,.88) '+dark+'%, rgba(0,0,0,0) '+Math.min(100,dark+18)+'%)';
 }
 return capped;
}
function closeDestinationPicker(){document.getElementById('destPicker').hidden=true;if(typeof flight!=='undefined'&&flight){flight.retargetPlan=null;flight.retargetTarget=null;}}
function updateDestinationFooter(){
 var R=window.UniverseRealism,b=R.BODIES[destState.to];
 var sel=document.getElementById('destSelected'),landBtn=document.getElementById('destLandMode'),
  orbitBtn=document.getElementById('destOrbitMode'),wrap=document.getElementById('destOrbitWrap'),
  go=document.getElementById('destGo'),read=document.getElementById('destOrbitReadout');
 if(!b){sel.textContent='Pick a destination';go.disabled=true;return}
 var sep=currentSeparation(destState.from,destState.to);
 sel.textContent=b.name+' · '+fmtKm(sep.km);
 var canLand=!!(b.landable&&SURF[b.id]),canDeck=false;
 landBtn.disabled=!(canLand||canDeck);
 landBtn.textContent='🌍 Land';
 if(!(canLand||canDeck))destState.mode='orbit';
 landBtn.setAttribute('aria-pressed',destState.mode==='land'?'true':'false');
 orbitBtn.setAttribute('aria-pressed',destState.mode==='orbit'?'true':'false');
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
 go.disabled=destState.from===destState.to;
 go.textContent='→ Go';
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
   var badge=b.landable&&SURF[b.id]?'LAND':'ORBIT';
   btn.innerHTML='<span><b></b><small></small></span><span class="dest-badge"></span>';
   btn.querySelector('b').textContent=b.name;
   btn.querySelector('small').textContent=fmtKm(sep.km);
   btn.querySelector('.dest-badge').textContent=badge;
   btn.onclick=function(){
    destState.to=b.id;
    destState.mode=(b.landable&&SURF[b.id])?'land':'orbit';
    destState.orbitKm=R.orbitBounds(b.id).defaultKm;
    list.querySelectorAll('.dest-item').forEach(function(x){x.setAttribute('aria-pressed',x.dataset.dest===b.id?'true':'false')});
    updateDestinationFooter();
   };
   list.appendChild(btn);
  });
 });
 var b=R.BODIES[destState.to];
 destState.mode=(b&&b.landable&&SURF[b.id])?'land':'orbit';
 if(destState.orbitKm==null&&b)destState.orbitKm=R.orbitBounds(b.id).defaultKm;
 picker.hidden=false;
 updateDestinationFooter();
}
function enterOrbit(id,orbitKm,phaseDeg){
 var R=window.UniverseRealism,state=makeOrbitState(id,orbitKm);
 simLocationId=id;simOrbit={id:id,orbitKm:state.distanceKm,phaseDeg:phaseDeg,angle:0,last:performance.now()};
 surfaceActive=false;currentSurf=null;exitingSurface=false;
 document.body.classList.remove('surfacing','surf-open');
 var ov=document.getElementById('travelOv');ov.hidden=false;
 document.getElementById('orbitCtl').hidden=false;
 document.getElementById('orbitDistLabel').textContent='↔';
 document.getElementById('orbitLand').hidden=!(R.BODIES[id].landable&&SURF[id]);
 syncOrbitInputs(document.getElementById('orbitDistRange'),document.getElementById('orbitDistNum'),state);
 var capped=setTravelDisc(id,state.angularDeg,phaseDeg);
 document.getElementById('travelTxt').textContent='🛰 '+R.BODIES[id].name;
 document.getElementById('orbitReadout').textContent=orbitReadoutText(id,state);
 if(travelAnim)cancelAnimationFrame(travelAnim);
 var tick=function(now){
  if(!simOrbit||simOrbit.id!==id)return;
  var dt=Math.min(0.1,(now-simOrbit.last)/1000);simOrbit.last=now;
  var st=makeOrbitState(id,simOrbit.orbitKm);
  simOrbit.angle+=window.UniverseSpeed.simDt(dt)*(st.periodSec?2*Math.PI/st.periodSec:0);
  var phase=simOrbit.phaseDeg==null?null:(simOrbit.phaseDeg+simOrbit.angle*180/Math.PI)%360;
  setTravelDisc(id,st.angularDeg,phase);
  travelAnim=requestAnimationFrame(tick);
 };
 travelAnim=requestAnimationFrame(tick);
}
function updateOrbitDistance(km){
 if(!simOrbit)return;
 var state=makeOrbitState(simOrbit.id,km);simOrbit.orbitKm=state.distanceKm;
 syncOrbitInputs(document.getElementById('orbitDistRange'),document.getElementById('orbitDistNum'),state);
 document.getElementById('orbitReadout').textContent=orbitReadoutText(simOrbit.id,state);
 var capped=setTravelDisc(simOrbit.id,state.angularDeg,simOrbit.phaseDeg);
 document.getElementById('travelTxt').textContent='🛰 '+window.UniverseRealism.BODIES[simOrbit.id].name;
}
function startRealTravel(from,to,opts){
 opts=opts||{};
 var R=window.UniverseRealism;if(!R||!R.BODIES[from]||!R.BODIES[to]||from===to)return;
 closeDestinationPicker();
 var target=R.BODIES[to];
 var mode=opts.mode||((target.landable&&SURF[to])?'land':'orbit');
 var orbitKm=isFinite(opts.orbitKm)?opts.orbitKm:R.orbitBounds(to).defaultKm;
 var sep=currentSeparation(from,to);
 var arrival=mode==='orbit'?makeOrbitState(to,orbitKm).distanceKm:target.radiusKm+400;
 var plan=R.travelPlan(from,to,1,{distanceKm:sep.km,arrivalDistanceKm:arrival,source:sep.source});
 if(!plan)return;
 simOrbit=null;simLocationId=from;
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
 if(travelAnim)cancelAnimationFrame(travelAnim);
 var step=function(now){
  elapsed=Math.max(0,elapsed+window.UniverseSpeed.simDt(Math.min(0.25,(now-lastT)/1000)));lastT=now;
  var t=plan.durationSec>0?Math.min(1,elapsed/plan.durationSec):1,s=plan.sample(t);
  var capped=setTravelDisc(to,s.apparentDeg,phase0);
  txt.textContent='→ '+target.name+' · '+fmtKm(s.remainingKm)+' · '+Math.round(t*100)+'%';
  if(t<1){travelAnim=requestAnimationFrame(step);return}
  travelAnim=null;
  if(mode==='orbit'){enterOrbit(to,plan.arrivalDistanceKm,phase0);return}
  ov.hidden=true;ctl.hidden=true;
  surfaceActive=false;currentSurf=null;exitingSurface=false;
  document.body.classList.remove('surfacing','surf-open');controls.enabled=true;restoreSurfMode();
  simLocationId=to;
  if(SURF[to])enterAtmosphere(target.name);
  else enterOrbit(to,orbitKm,phase0);
 };
 travelAnim=requestAnimationFrame(step);
 /* Live arrival-distance update while approaching. */
 ov.dataset.travelTo=to;ov.dataset.travelMode=mode;
 window.__travelPlan=plan;
}
document.getElementById('surfWhere').onclick=function(){openDestinationPicker(currentSurf?currentSurf.id:simLocationId)};
document.getElementById('orbitWhere').onclick=function(){openDestinationPicker(simOrbit?simOrbit.id:simLocationId)};
document.getElementById('destClose').onclick=closeDestinationPicker;
document.getElementById('destLandMode').onclick=function(){destState.mode='land';updateDestinationFooter()};
document.getElementById('destOrbitMode').onclick=function(){destState.mode='orbit';updateDestinationFooter()};
document.getElementById('destOrbitRange').addEventListener('input',function(){
 destState.orbitKm=Math.pow(10,parseFloat(this.value));updateDestinationFooter();});
document.getElementById('destOrbitNum').addEventListener('change',function(){
 destState.orbitKm=parseFloat(this.value);updateDestinationFooter();});
document.getElementById('destGo').onclick=function(){
 if(!destState.to)return;
 // Newtonian flight active: two-step retarget (plan, then burn)
 // instead of cinematic travel.
 if(typeof flight!=='undefined'&&flight.active&&flight.physical&&!flight.arrived&&FLIGHT_TARGETS[destState.to]){
  if(retargetFlight(destState.to))return;
 }
 startRealTravel(destState.from,destState.to,{mode:destState.mode,orbitKm:destState.orbitKm});};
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
document.getElementById('orbitLand').onclick=function(){
 if(!simOrbit)return;var id=simOrbit.id;simOrbit=null;
 if(travelAnim)cancelAnimationFrame(travelAnim);travelAnim=null;
 document.getElementById('travelOv').hidden=true;document.getElementById('orbitCtl').hidden=true;
 controls.enabled=true;restoreSurfMode();simLocationId=id;
 enterAtmosphere(window.UniverseRealism.BODIES[id].name);
};
function leaveSimulationToObservable(){
 if(travelAnim)cancelAnimationFrame(travelAnim);travelAnim=null;simOrbit=null;
 document.getElementById('travelOv').hidden=true;document.getElementById('orbitCtl').hidden=true;
 closeDestinationPicker();
 surfaceActive=false;currentSurf=null;exitingSurface=false;
 document.body.classList.remove('surfacing','surf-open');controls.enabled=true;restoreSurfMode();
}
document.getElementById('orbitObservable').onclick=leaveSimulationToObservable;
document.getElementById('travelCancel').onclick=function(){
 if(simOrbit){leaveSimulationToObservable();return}
 if(travelAnim)cancelAnimationFrame(travelAnim);travelAnim=null;
 document.getElementById('travelOv').hidden=true;document.getElementById('orbitCtl').hidden=true;
};
document.getElementById('surfObservable').onclick=leaveSimulationToObservable;
window.UniverseSimulation={openDestinationPicker:openDestinationPicker,startRealTravel:startRealTravel,
 enterOrbit:enterOrbit,updateOrbitDistance:updateOrbitDistance,currentSeparation:currentSeparation,
 bodyPositionKm:bodyPositionKm,surfaceGravity:surfaceGravity};
function landAtPlace(p){
 var R=window.UniverseRealism;
 var apply=function(dem){
  var patch=R.localPatch(dem,p.lat,p.lon,6000,65);if(!patch)return;
  var grp=surfCache.earth;if(!grp||!grp.userData.groundMesh)return;
  var gm=grp.userData.groundMesh,pos=gm.geometry.attributes.position;
  var cols=gm.geometry.attributes.color;
  for(var i=0;i<pos.count;i++){var x=pos.getX(i),z=pos.getZ(i);
   var h=Math.max(-40,Math.min(90,patch.sample(x*8,z*8)*0.6));
   pos.setY(i,h);
   if(cols){var t=Math.max(0,Math.min(1,h/60+0.35));
    cols.setXYZ(i,0.16+0.5*t,0.34+0.25*t,0.14+0.2*t)}}
  pos.needsUpdate=true;if(cols)cols.needsUpdate=true;
  gm.geometry.computeVertexNormals();gm.geometry.computeBoundingSphere();
  gm.material.map=null;gm.material.vertexColors=true;gm.material.needsUpdate=true;
  var L=grp.userData.launch,isKsc=p.id==='ksc';
  if(L){if(L.falcon)L.falcon.visible=isKsc;if(L.legacyTower)L.legacyTower.visible=isKsc;
   (L.legacyPad||[]).forEach(function(o){o.visible=isKsc});
   (L.legacyLanding||[]).forEach(function(o){o.visible=isKsc});
   (L.siteTags||[]).forEach(function(o){o.visible=isKsc;o.userData._tagOff=!isKsc})}
  surfPos.set(0,0,0);jumpHeight=0;jumpVelocity=0;surfGrounded=true;
  document.getElementById('surfTitle').textContent=p.name;
  var src=document.getElementById('surfDataSource');
  if(src)src.textContent='';
  updateSurface(0);
 };
 if(earthGlobalDem)apply(earthGlobalDem);
 else fetch('assets/terrain/earth-global.json').then(function(r){if(!r.ok)throw Error(r.status);return r.json()})
  .then(function(d){earthGlobalDem=d;apply(d)})
  .catch(function(){window.UniverseLoadIssue&&UniverseLoadIssue('Global Earth DEM','KSC terrain in use')});
}
var dSpeedHudEl=document.getElementById('dSpeedHud');
if(dSpeedHudEl)dSpeedHudEl.addEventListener('change',function(){descSpeed=parseFloat(this.value)||1;var dp=document.getElementById('dSpeed');if(dp)dp.value=this.value});
var surfToggleEl=document.getElementById('surfToggle');
if(surfToggleEl)surfToggleEl.addEventListener('click',function(){var open=document.body.classList.toggle('surf-open');surfToggleEl.textContent=open?'Hide ▴':'Details ▾';surfToggleEl.setAttribute('aria-expanded',open?'true':'false')});
document.getElementById('landBtn').onclick=function(){if(selected)enterAtmosphere(selected.name)};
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
 ring.scale.setScalar(3.4); g.add(ring);
 return g;
}
var shipGroup=buildShip(); solarGroup.add(shipGroup); shipGroup.visible=false;
var shipHit=new THREE.Mesh(new THREE.SphereGeometry(2.3,10,10),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false}));
shipGroup.add(shipHit);
/* Parked personal spacecraft object removed (Crew Dragon is the crewed craft);
   shipGroup is only the in-flight transfer visual, never a labelled/searchable object. */
function auDistKm(id){var d=simDays(); return keplerAU(planetRecs.earth.el,d).distanceTo(keplerAU(planetRecs[id].el,d))*AU_KM}
function moonObj(n){for(var i=0;i<moonRecs.length;i++)if(moonRecs[i].mn.n===n)return moonRecs[i].mesh; return null}
var FLIGHT_TARGETS={
 moon:{label:'the Moon',obj:function(){return moonRecs[0].mesh},km:function(){return moonDistKm()},land:'Moon'},
 iss:{label:'the ISS',obj:function(){return craftRecs.iss.grp},km:function(){return 408}},
 venus:{label:'Venus',obj:function(){return planetRecs.venus.mesh},km:function(){return auDistKm('venus')},land:'Venus'},
 mars:{label:'Mars',obj:function(){return planetRecs.mars.mesh},km:function(){return auDistKm('mars')},land:'Mars'},
 jupiter:{label:'Jupiter',obj:function(){return planetRecs.jupiter.mesh},km:function(){return auDistKm('jupiter')},land:'Jupiter'},
 europa:{label:'Europa',obj:function(){return moonObj('Europa')},km:function(){return auDistKm('jupiter')+671034},land:'Europa'},
 saturn:{label:'Saturn',obj:function(){return planetRecs.saturn.mesh},km:function(){return auDistKm('saturn')},land:'Saturn'},
 titan:{label:'Titan',obj:function(){return moonObj('Titan')},km:function(){return auDistKm('saturn')+1221870},land:'Titan'},
 neptune:{label:'Neptune',obj:function(){return planetRecs.neptune.mesh},km:function(){return auDistKm('neptune')},land:'Neptune'}
};
var flight={active:false,arrived:false,t:0,dur:30,targetKey:null,realSec:0,compressed:1,speedNote:''};
var shipA=new THREE.Vector3(), shipB=new THREE.Vector3(), shipC=new THREE.Vector3();
var C_KM_S=299792.458, LY_KM=9.4607e12;
// Physical coordinates are independent of the enlarged observatory drawing.
function physicalBody(id,ms){
 var d=(ms-J2000)/86400000,p=planetRecs[id];if(id==='sun')return [0,0,0];
 if(p)return keplerAU(p.el,d).multiplyScalar(UniversePhysics.AU).toArray();
 if(id==='moon'){var sm=window.UniverseEphemeris?.get('spice-moon',ms);if(sm)return UniversePhysics.add(physicalBody('earth',ms),sm.map(v=>v*1000));try{var gv=Astronomy.GeoVector('Moon',new Date(ms),false),e=physicalBody('earth',ms),y=gv.y*CEPS+gv.z*SEPS,z=-gv.y*SEPS+gv.z*CEPS;return UniversePhysics.add(e,[gv.x*UniversePhysics.AU,z*UniversePhysics.AU,-y*UniversePhysics.AU]);}catch(e){}}
 if(id==='iss'){var parent=physicalBody('earth',ms),ang=(ms/1000)/5544*Math.PI*2;return UniversePhysics.add(parent,[6779000*Math.cos(ang),0,6779000*Math.sin(ang)]);}
 var moon=moonRecs.find(function(x){return x.mn.n.toLowerCase()===id});if(moon){var m=moon.mn,angle=moon.phase+d/m.per*Math.PI*2,pp=physicalBody(m.p,ms),measured=window.UniverseEphemeris&&UniverseEphemeris.get(id,ms);return UniversePhysics.add(pp,measured?measured.map(function(v){return v*1000;}):[Math.cos(angle)*m.dist*1000,0,Math.sin(angle)*m.dist*1000]);}return null;
}
function flightTarget(id,ms){
 var P=UniversePhysics,p=physicalBody(id,ms);if(!p)return null;var vel=P.mul(P.sub(physicalBody(id,ms+500),physicalBody(id,ms-500)),1);
 var b=P.bodies[id],r=b?b[0]+(id==='earth'?400000:Math.max(100000,b[0]*.025)):0,earth=physicalBody('earth',ms),dir=P.unit(P.sub(earth,p));return {p:P.add(p,P.mul(dir,r)),v:vel};
}
function physicalStart(key){
 var P=UniversePhysics,earth=physicalBody('earth',simMs),dest=flightTarget(key,simMs);if(!dest)return false;
 var dir=P.unit(P.sub(dest.p,earth)),ep=P.add(earth,P.mul(dir,6771000)),ev=P.sub(physicalBody('earth',simMs+500),physicalBody('earth',simMs-500));
 flight.physical=P.start(ep,ev);flight.initialRange=P.norm(P.sub(dest.p,ep));flight.range=flight.initialRange;flight.epoch=simMs;flight.realSec=0;flight.speedNote=' · Newtonian thrust-limited autopilot';flight.arrived=false;flight.t=0;
 // Package 3: maneuver delta-v budget for the retarget planner
 // (universe-retarget.js). It covers the planner's burns only, not
 // the autopilot's cruise thrust — see that module's header.
 if(window.UniverseRetarget){flight.deltaV=window.UniverseRetarget.createShipBudget();}
 flight.retargetPlan=null; flight.retargetTarget=null;
 return true;
}
function advancePhysical(dt){
 var P=UniversePhysics,s=flight.physical;if(!s||!flight.active||flight.arrived||paused)return;
 var warp=Math.max(1,Number(document.getElementById('flightWarpCustom')?.value)||Number(document.getElementById('flightWarp')?.value||1)),limit=Number(document.getElementById('flightThrust')?.value||9.80665),cruise=Number(document.getElementById('flightCruise')?.value||30000);
 // Bound substep duration near objects; cap compute and report applied warp instead of silently teleporting.
 var budget=Math.min(dt*warp,3600),used=0,n=0;
 while(budget>1e-7&&n++<120){var date=flight.epoch+s.elapsed*1000,target=flightTarget(flight.targetKey,date);if(!target)break;
 var pts=Object.keys(P.bodies).map(function(id){return {p:physicalBody(id,date),mu:P.bodies[id][1],radius:P.bodies[id][0]}}).filter(function(x){return x.p});
 var near=Math.min.apply(null,pts.map(function(b){return Math.max(0,P.norm(P.sub(b.p,s.p))-b.radius)}));
 var step=Math.min(budget,near<2e7?.5:near<1e9?5:60,Math.max(.1,P.norm(P.sub(target.p,s.p))/Math.max(1000,P.norm(P.sub(s.v,target.v)))*.08));
 P.step(s,step,target,pts,limit,cruise);budget-=step;used+=step;
 if(pts.some(function(b){return P.norm(P.sub(s.p,b.p))<b.radius})){flight.collision=true;break;}
 if(s.arrived){flight.arrived=true;break;}
 }
 simMs=flight.epoch+s.elapsed*1000;var t=flightTarget(flight.targetKey,simMs);flight.range=P.norm(P.sub(t.p,s.p));flight.t=flight.arrived?1:Math.min(.999,Math.max(0,1-flight.range/Math.max(1,flight.initialRange)));flight.realSec=s.elapsed;flight.appliedWarp=dt>0?used/dt:0;
 if(flight.collision){flight.active=false;document.getElementById('flHudTxt').textContent='Collision — flight terminated';}
}
function displayPhysical(){
 var P=UniversePhysics,s=flight.physical;if(!s)return;var earth=physicalBody('earth',simMs),p=planetRecs.earth.tiltG.position,near=P.norm(P.sub(s.p,earth)),scale=20/P.AU;
 // Local orbital render scale is blended into heliocentric render scale; numbers remain SI.
 if(near<2e9){var blend=Math.max(0,Math.min(1,(near-5e8)/1.5e9)),k=(LOCAL_K/1000)*(1-blend)+scale*blend;shipGroup.position.copy(p).add(new THREE.Vector3(...P.mul(P.sub(s.p,earth),k)));}else shipGroup.position.set(...P.mul(s.p,scale));
 if(flight.arrived){var T=FLIGHT_TARGETS[flight.targetKey];T.obj().getWorldPosition(shipB);shipGroup.position.copy(shipB).add(new THREE.Vector3(0,visRadius(T.obj())+3.4,0));}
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
 if(document.getElementById('flightMode')?.value!=='cinematic'&&window.UniversePhysics)physicalStart(key);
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
    document.getElementById('flHudBar').style.width=(flight.t*100)+'%';
   var lb=document.getElementById('flHudLand'), cfg=T.land?SURF[T.land.toLowerCase()]:null;
   var canLand=flight.arrived&&cfg; lb.style.display=canLand?'':'none';
   if(canLand)lb.textContent=cfg.kind==='deck'?'☁ Descend into '+T.land:'🌍 Land on '+T.land;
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
 document.getElementById('flHudBar').style.width=(voyage.t*100)+'%';
 document.getElementById('flHudLand').style.display='none';
 var pl=document.getElementById('flPanelLive');
 if(pl)pl.innerHTML='✦ <b>Interstellar voyage to '+V.label+'</b> — '+compactNum(V.ly)+' ly at '+voyage.speed.toLocaleString('en-US')+' ly/s. Honest duration: '+fmtDur(voyage.realSec)+(voyage.compressed>1.05?' — compressed ×'+compactNum(Math.round(voyage.compressed))+' so you do not wait it out.':'.')+' No teleporting: watch the range count down in the flight bar.';
}
document.getElementById('flHudAbort').onclick=function(){abortFlight();abortVoyage()};
document.getElementById('flHudLand').onclick=function(){var T=FLIGHT_TARGETS[flight.targetKey]; if(T&&T.land)enterAtmosphere(T.land)};
sidePanel.addEventListener('change',function(e){if(e.target.id==='flSpeed'&&flight.active)flight.dur=parseFloat(e.target.value)});

/* ================= FALCON 9 LAUNCH — FROM EARTH LAND =================
   The launch happens where launches happen: on the ground, inside the
   atmosphere. The Falcon stands at full human scale on its pad in the
   WALKABLE Earth surface scene (see the Earth block of buildSurfaceGroup)
   — the same land you stroll in the Surface section, blue sky overhead,
   trees and the lake around the pad. You stand on that ground and watch:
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
var lcPending=false, lcAutoLaunch=false, lcUserLookT=0, lcTrackS2=false;
var LC_M_PER_KM=6;   // surface-scene metres per profile kilometre: MECO at 65 km is ~390 m overhead — high in the sky, still in sight
function falconMat(file,rough){var m=new THREE.MeshStandardMaterial({roughness:rough,metalness:0.08});
 loader.load((window.UniverseFalconTex&&UniverseFalconTex[file])||('assets/tex/'+file),function(t){t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;m.map=t;m.needsUpdate=true},undefined,function(){m.color.set(0xf1f5f9)});return m}
var MAT_F9S1=falconMat('falcon_s1.jpg',0.62), MAT_F9S2=falconMat('falcon_s2.jpg',0.5), MAT_F9DRAGON=falconMat('falcon_dragon.jpg',0.45), MAT_F9TRUNK=falconMat('falcon_trunk.jpg',0.6);
var MAT_TOWER=stdM(0x9aa3ad,0.7,0.5), MAT_GRID=stdM(0x3a3f45,0.7,0.5), MAT_F9CAP=stdM(0xeef1f4,0.25,0.5);
function lcPart(parent,geo,mat,x,y,z,rx,ry,rz){var m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);if(rx)m.rotation.x=rx;if(ry)m.rotation.y=ry;if(rz)m.rotation.z=rz;parent.add(m);return m}
function buildFalcon(){
 var g=new THREE.Group();
 var s1=new THREE.Group(); g.add(s1);
 lcPart(s1,new THREE.CylinderGeometry(1.85,1.85,44.5,28),MAT_F9S1,0,22.25,0);              // booster + black interstage, real photo skin (soot, panel lines, raceway, frost)
 for(var i=0;i<9;i++){var a=(i%3-1)*0.95,b=(Math.floor(i/3)-1)*0.95;                       // 9 Merlins, octaweb
  lcPart(s1,new THREE.CylinderGeometry(0.16,0.44,1.3,10),MAT_DARK,a,-0.5,b)}
 for(var f=0;f<4;f++){var fa=f*Math.PI/2+Math.PI/4;                                          // titanium grid fins, at the photo's fin band
  lcPart(s1,new THREE.BoxGeometry(0.1,1.6,1.15),MAT_GRID,Math.cos(fa)*1.84,35.3,Math.sin(fa)*1.84,0,-fa,0)}
 var legs=[];
 for(var l=0;l<4;l++){var la2=l*Math.PI/2+Math.PI/4;var leg=new THREE.Group();
  var strut=lcPart(leg,new THREE.CylinderGeometry(0.14,0.14,7.5,6),MAT_DARK,0,-3.2,0); strut.rotation.z=0.62;
  var foot=lcPart(leg,new THREE.BoxGeometry(2.6,0.3,0.7),MAT_DARK,2.2,-6.4,0);
  leg.position.set(Math.cos(la2)*1.7,7.5,Math.sin(la2)*1.7); leg.rotation.y=-la2+Math.PI/2; leg.visible=false; s1.add(leg); legs.push(leg)}
 s1.userData.legs=legs;
 var s2=new THREE.Group(); s2.position.y=44.5; g.add(s2);
 lcPart(s2,new THREE.CylinderGeometry(0.2,1.08,2.0,14),MAT_DARK,0,-0.9,0);                 // Merlin Vacuum bell (hidden in the interstage until separation)
 lcPart(s2,new THREE.CylinderGeometry(1.85,1.85,13.8,28),MAT_F9S2,0,6.9,0);                 // Stage 2 — NASA worm & meatball photo skin
 lcPart(s2,new THREE.CylinderGeometry(1.85,1.85,3.7,28),MAT_F9TRUNK,0,15.65,0);             // trunk — real solar-cell skin
 var cap=lcPart(s2,new THREE.CylinderGeometry(1.04,1.85,4.9,28),MAT_F9DRAGON,0,19.95,0);   // Crew Dragon — real capsule photo skin
 lcPart(s2,new THREE.CylinderGeometry(0.3,1.04,1.25,20),MAT_F9CAP,0,23.0,0);               // nose cone
 lcPart(s2,new THREE.CylinderGeometry(0.3,0.3,0.55,12),MAT_F9CAP,0,23.9,0);                // docking nose
 g.userData.s1=s1; g.userData.s2=s2; return g;
}
/* the launch complex lives in the cached Earth surface group */
function lcSurf(){var g=surfCache.earth; return (g&&g.userData.launch)?g.userData.launch:null}
/* a fresh Falcon on the pad: stages re-stacked, legs folded, flames cold */
function resetSurfaceFalcon(){
 var L=lcSurf(); if(!L)return;
 if(L.s1.parent!==L.falcon)L.falcon.add(L.s1);
 if(L.s2.parent!==L.falcon)L.falcon.add(L.s2);
 L.s1.position.set(0,0,0); L.s1.quaternion.identity();
 L.s2.position.set(0,44.5,0); L.s2.quaternion.identity(); L.s2.visible=true;
 L.falcon.position.copy(L.padPos); L.falcon.quaternion.setFromAxisAngle(YAXIS,L.faceYaw);
 L.s1.userData.legs.forEach(function(lg){lg.visible=false});
 L.flame.material.opacity=0; L.flame2.material.opacity=0;
 L.smoke.forEach(function(s){s.material.opacity=0; s.userData.r=4});
 if(window.Lunx)Lunx.reset(L);
 lcReturnControlsReset();
}
function lcReturnControlsReset(){for(const id of ['lcEntryProfile','lcEntryDensity','lcEntryCondition']){const e=document.getElementById(id);if(e)e.disabled=false;}const status=document.getElementById('lcReturnStatus');if(status)status.textContent='Plan a return after orbital insertion.';const b=document.getElementById('lcChuteRequest');if(b)b.disabled=true;}
function lcSetMsg(t){var e=document.getElementById('launchMsg'); if(e)e.textContent=t}
/* Package A — the status line follows the live phase: the h3 title
   always names the real phase, so it never reads "standing on Earth
   land" while the vehicle is flying at altitude. */
function lcSetPhase(t){var e=document.getElementById('lcPhase'); if(e)e.textContent=t; var h=document.getElementById('lcTitle'); if(h)h.textContent='🚀 Falcon 9 — LC-39A · '+t}
function lcVal(id){var e=document.getElementById(id);return e?e.value:null}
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
 if(txt){var full=cue.label+(cue.secondsToWindow!=null?' — '+cue.secondsToWindow.toFixed(1)+' s':'')+(cue.detail?' · '+cue.detail:'');txt.textContent=cue.label+(cue.secondsToWindow!=null?' — '+cue.secondsToWindow.toFixed(1)+' s':'');txt.title=full;}
 var btn=document.getElementById('lcCueAction');
 if(btn){btn.textContent=cue.actionLabel+(cue.windowOpen?'':' (not yet)');btn.disabled=!cue.actionEnabled;
  btn.onclick=function(){var r=st.cues.act(cue.id);if(!r.ok)lcSetMsg('Cue action not ready: '+r.reason);else banner.hidden=true;};}
 var dis=document.getElementById('lcCueDismiss');
 if(dis)dis.onclick=function(){st.cues.dismiss(cue.id);banner.hidden=true;};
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
function startLaunch(){
 var assetL=lcSurf();if(assetL&&assetL.assetLoading){lcAutoLaunch=true;return;}
 if(!launchActive){enterLaunchPad(); if(!launchActive){lcAutoLaunch=true; return}}
 assetL=lcSurf();if(assetL&&assetL.assetLoading){lcAutoLaunch=true;return;}
 if(new URLSearchParams(location.search).get('realearth')==='1'&&!assetL?.continuous?.ready){lcSetMsg('Global Earth terrain still initializing; ignition is held.');return;}
 resetSurfaceFalcon();                    // a fresh rocket on the pad for every flight
 lcAudioStart();
 launchState={t:-10,evIdx:0,done:false,sep:false,sepPitch:0,sepAltKm:0,sepDown:0,sepH:1,sepS1:new THREE.Vector3(),sepS2:new THREE.Vector3(),trackPos:new THREE.Vector3(),s2dir:new THREE.Vector3(0,1,0),s2pitch:0,s2speed:0};
 /* Package 2, item 3 — a fresh cue engine per flight. The "do it"
    inputs call the real commands; nothing here renders prompts. */
 launchState.cues=window.UniverseCues?UniverseCues.createCueEngine({
  stage:function(){lcFlightCmd({stage:true});lcSetMsg('Manual staging commanded — MECO now.');},
  watchBooster:function(){lcTrackS2=false;if(window.UniverseLaunchCam)window.UniverseLaunchCam.set('chase');},
  /* Package 4, item D — booster-attitude cue: re-engage the
     autopilot (the proven controller). In the tested roll/yaw/pitch
     miscommands that recovers the booster; missing the cue ends in
     a tumble or a crash. The panel select is synced so it shows
     what the vehicle is actually doing. */
  recover:function(){lcFlightCmd({guidance:'autopilot'});var g=document.getElementById('lcGuidance');if(g)g.value='autopilot';lcSetMsg('Autopilot re-engaged — recovering the booster; physics decides.');},
  deploy:function(){var st=launchState;if(st&&st.returnMission)st.returnMission.controls({deploy:true});}
 }):null;
 lcTrackS2=false;
 lcSetPhase('T−10 s — terminal count'); lcSetMsg('Terminal count started. Sound on for the full effect.');
}
/* Going to the launch means going to the land: descend to the walkable
   Earth surface, where the Falcon already stands on its pad. */
function enterLaunchPad(){
 if(launchActive)return;
 if(typeof abortFlight==='function')abortFlight();
 if(typeof abortVoyage==='function')abortVoyage();
 following=null; syncFollowHud(); camAnim=null;
 if(surfaceActive&&currentSurf&&currentSurf.id==='earth'){beginLaunchAtPad(); return}
 if(surfaceActive){activateSurface(SURF.earth); beginLaunchAtPad(); return}
 lcPending=true; enterAtmosphere('Earth');
}
function beginLaunchAtPad(){
 var L=lcSurf(); if(!L)return;
 lastSurfKey='earth';
 launchActive=true; document.body.classList.add('launching'); controls.enabled=false;
 if(window.UniverseLaunchCam)window.UniverseLaunchCam.attach(renderer.domElement);
 if(window.LunxAssets)LunxAssets.auto(THREE,L,surfCache.earth,function(){if(launchActive&&!qaMode)window.UniverseCinematic?.live(THREE,renderer,surfScene,surfCache.earth,L).catch(e=>console.warn('Live site lighting',e.message));if(launchActive&&lcAutoLaunch){lcAutoLaunch=false;startLaunch();}});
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
 if(!launchState)lcSetMsg('Falcon 9 stands fuelled on the pad — on Earth land, under the blue sky, inside the atmosphere. Drag to look around, scroll or pinch to zoom in close. Hit IGNITION when ready.');
 if(lcAutoLaunch&&!L.assetLoading){lcAutoLaunch=false; startLaunch()}
}
function exitLaunch(){
 lcAutoLaunch=false; resetSurfaceFalcon();
 var cb=document.getElementById('lcCueBanner');if(cb)cb.hidden=true;
 window.UniverseCinematic?.endLive(renderer,surfScene,lcSurf());
 launchActive=false; launchState=null; document.body.classList.remove('launching'); document.body.classList.remove('launch-open');
 lcAudioStop();
 /* Package A — leaving the launch resets the phase title and the
    IGNITION button, so the next entry starts from "On the pad". */
 lcSetPhase('On the pad');
 var ig=document.getElementById('lcIgnite'); if(ig){ig.textContent='🔥';ig.classList.remove('flying');ig.setAttribute('aria-label','Ignition — launch Falcon 9');ig.title='Ignition — launch Falcon 9';}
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
 liftoff:['LIFTOFF','LIFTOFF! Thrust exceeds vehicle weight — Falcon 9 has cleared the tower.'],
 maxq:['MAX-Q','Max-Q — peak aerodynamic pressure, computed from air density and velocity.'],
 meco:['MECO — main engine cutoff','MECO. Stage 1 propellant reserve reached; separation follows.'],
 sep:['STAGE SEPARATION','Separation confirmed. The vacuum Merlin lights and Stage 2 flies on; the booster begins its return.'],
 boostback:['Boostback burn','Three Merlins relight on the booster — the boostback burn aims it home.'],
 entryburn:['Booster entry burn','Entry burn: engines cushion the booster through the upper atmosphere.'],
 seco:['SECO — orbit insertion','SECO. Guidance target orbit reached; Stage 2 shuts down.'],
 landingburn:['Booster landing burn','The booster lights for the landing burn, sized by altitude, velocity, thrust and mass.'],
 touchdown:['TOUCHDOWN — the Falcon has landed','TOUCHDOWN. Terrain contact at computed touchdown velocity.'],
 dragonsep:['Dragon separation','Dragon separates in a stable orbit — periapsis above the atmosphere.']};
function lcScenePos(L,altM,downM,out){
 if(L.continuous?.ready){const v=UniverseContinuousEarth.position(Math.max(0,altM),downM,L.dirH.x,L.dirH.z);return out.copy(L.padPos).add(new THREE.Vector3(...v));}
 /* continuous compression: 6 scene metres per km near the pad,
    tanh-compressed downrange so orbit stays in the same scene */
 out.copy(L.padPos).addScaledVector(L.dirH,900*Math.tanh(downM/300000));
 out.y=L.padPos.y+Math.max(0,altM)/1000*LC_M_PER_KM;
 return out;
}
function lcBoosterPosition(L,b,out){
 const target=Math.hypot(L.lzPos.x-L.padPos.x,L.lzPos.z-L.padPos.z),alt=Math.max(0,b.altitude),d=b.downrangeM-target;
 lcScenePos(L,alt,b.downrangeM,out);
 // Preserve true local metres on final approach; smoothly transition from
 // the compressed long-range visualization. No touchdown teleport.
 const q=Math.max(0,Math.min(1,Math.max(alt/2000,Math.abs(d)/2500))),w=q*q*(3-2*q);
 const local=L.lzPos.clone().addScaledVector(L.dirH,d);local.y+=alt;
 return out.lerp(local,1-w);
}
var launchTelemetry={clock:'T−00:10',phase:'On the pad',alt:'0.0 km',vel:'0 km/h',down:'0 km',fuel1:'100%',fuel2:'100%',dvRem:'—',dvBudget:'—'};
window.UniverseLaunchTelemetry=launchTelemetry;
function renderLaunchTelemetry(){
 var map={lcClock:launchTelemetry.clock,lcClockM:launchTelemetry.clock,lcAlt:launchTelemetry.alt,lcAltM:launchTelemetry.alt,lcVel:launchTelemetry.vel,lcVelM:launchTelemetry.vel,lcDown:launchTelemetry.down,lcFuel1:launchTelemetry.fuel1,lcFuel2:launchTelemetry.fuel2,lcDvRem:launchTelemetry.dvRem,lcDvBudget:launchTelemetry.dvBudget};
 Object.keys(map).forEach(function(id){var e=document.getElementById(id);if(e&&e.textContent!==map[id])e.textContent=map[id]});
}
function updateLaunch(dt){
 var L=lcSurf(); if(!L)return;
 if(new URLSearchParams(location.search).get('cinematic')==='1'&&L.model&&!L.cinematicStarted){L.cinematicStarted=true;window.UniverseCinematic?.apply(THREE,renderer,surfScene,surfCache.earth,L).catch(e=>console.warn('Cinematic lighting unavailable',e));}
 if(new URLSearchParams(location.search).get('realearth')==='1'&&L.model&&!L.continuous)UniverseContinuousEarth.attach(THREE,L,surfCache.earth,surfScene).catch(e=>console.warn('Continuous Earth unavailable',e));
 var st=launchState;
 var thrust=0, thrust2=0, smokeAmt=0;
 if(st&&!st.done){
  if(!st.mission&&window.UniverseFalcon){
   /* Pre-launch flight plan from the Flight control panel (defaults
      match the module defaults); every value stays live-editable
      mid-flight through mission.command. */
   var sceneDown=Math.hypot(L.lzPos.x-L.padPos.x,L.lzPos.z-L.padPos.z);
   var manualGuidance=lcVal('lcGuidance')==='manual';
   st.mission=UniverseFalcon.createMission({
     landingSiteDownrangeM:lcNumInput('lcLandDown',sceneDown/1000)*1000,
     landingSiteRadiusM:8,
     targetAltitudeM:lcNumInput('lcTargetAlt',200)*1000,
     targetInclinationDeg:lcNumInput('lcTargetInc',0),
     dragonMassKg:lcNumInput('lcPayload',12519),
     stage1ReserveKg:lcNumInput('lcReserve',60)*1000,
     guidance:manualGuidance?'manual':'autopilot',
     manualPitchDeg:manualGuidance?lcNumInput('lcPitch',0):null,
     manualThrottle:manualGuidance?lcNumInput('lcThrottle',100)/100:null
   });
   /* Package 2, item 7 — a new flight gets a fresh consequence engine. */
   var _eng=lcMissionsEngine();if(_eng)_eng.reset();
   st.missionsLastT=null;st.missionsEventQueue=[];
   st.evSeen=0;st.acc=0}
  st.t+=window.UniverseSpeed.simDt(dt);
  var t=st.t;
  var setT=function(id,v){var k={lcClock:'clock',lcAlt:'alt',lcVel:'vel',lcDown:'down',lcFuel1:'fuel1',lcFuel2:'fuel2',lcDvRem:'dvRem',lcDvBudget:'dvBudget'}[id];if(k)launchTelemetry[k]=v};
  var clk=t<0?('T−00:'+String(Math.ceil(-t)).padStart(2,'0')):('T+'+String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0'));
  setT('lcClock',clk);
  if(t<0){lcSetPhase('T−'+Math.ceil(-t)+' s — terminal count');}
  else if(st.mission){
   st.acc=Math.min(600,st.acc+Math.max(0,window.UniverseSpeed.simDt(dt)));
   var snap=st.snap||st.mission.snapshot();
   while(st.acc>=0.1&&!st.mission.done){snap=st.mission.step(0.1);st.acc-=0.1;lcMissionsStep(snap,null);}
   st.snap=snap;
   lcMissionsSurface(snap,null);
   lcCueTick(snap,st.returnSnap||null);
   var evs=st.mission.events;
   while(st.evSeen<evs.length){var ev=evs[st.evSeen++];var tx=LC_EVENT_TEXT[ev.type];
    if(tx){lcSetPhase(tx[0]);lcSetMsg(tx[1]+' (T+'+Math.round(ev.t)+' s, '+(ev.altitude/1000).toFixed(1)+' km)')}
    if(ev.type==='sep'&&!st.sep){st.sep=true;lcThump();
     var grp=surfCache.earth;grp.attach(L.s1);grp.attach(L.s2);}
    if(ev.type==='meco'||ev.type==='seco'||ev.type==='touchdown')lcThump();
    if(ev.type==='touchdown'){L.s1.userData.legs.forEach(function(lg){lg.visible=true});lcSetPhase(ev.success?'Booster touchdown — on target':'Booster touchdown — outside limits');lcSetMsg('Landing error '+Math.abs(ev.downrangeErrorM).toFixed(2)+' m · touchdown '+ev.touchdownSpeed.toFixed(2)+' m/s');}
   }
   var b=snap.booster;
   thrust=st.sep?Math.max(0,Math.min(1,b.throttle||0)):Math.max(0,Math.min(1,snap.throttle||0));
   thrust2=st.sep?Math.max(0,Math.min(1,snap.throttle||0)):0;
   smokeAmt=Math.max(thrust,thrust2)*Math.max(0,0.8-snap.altitude/60000);
   if(!st.sep){
    lcScenePos(L,snap.altitude,snap.downrangeM,L.falcon.position);
    L.falcon.quaternion.setFromAxisAngle(L.axis,Math.PI/2-snap.pitchRad+(L.continuous?.ready?snap.downrangeM/UniverseContinuousEarth.R:0));
    st.trackPos.copy(L.falcon.position);st.trackPos.y+=30;
   }else{
    lcScenePos(L,snap.altitude,snap.downrangeM,L.s2.position);
    L.s2.quaternion.setFromAxisAngle(L.axis,Math.PI/2-snap.pitchRad+(L.continuous?.ready?snap.downrangeM/UniverseContinuousEarth.R:0));
    if(!L.continuous?.ready&&L.s2.position.distanceTo(surfCamera.position)>4200)L.s2.visible=false;else if(L.continuous?.ready)L.s2.visible=true;
    lcBoosterPosition(L,b,L.s1.position);
    /* Booster pitch from physics — upright when landed, tipped over
       when crashed (LunxModel.boosterPitchAngle, a pure function of
       the live booster phase and pitch). */
    var bp=window.LunxModel&&LunxModel.boosterPitchAngle?LunxModel.boosterPitchAngle(b.phase,b.pitchRad):Math.PI/2-(b.pitchRad||Math.PI/2);
    if(b.phase==='landed')bp=0;
    L.s1.quaternion.setFromAxisAngle(L.axis,bp+(L.continuous?.ready&&b.phase!=='landed'?b.downrangeM/UniverseContinuousEarth.R:0));
    if(b.altitude<3000)L.s1.userData.legs.forEach(function(lg){lg.visible=true});
    st.trackPos.copy(lcTrackS2?L.s2.position:L.s1.position);st.trackPos.y+=lcTrackS2?12:20;
   }
   var focus=(st.sep&&!lcTrackS2)?b:snap;
   setT('lcAlt',(Math.max(0,focus.altitude)/1000).toFixed(1)+' km');
   setT('lcVel',compactNum(Math.round(focus.speedRel*3.6))+' km/h');
   setT('lcDown',compactNum(Math.round(focus.downrangeM/1000))+' km');
   setT('lcFuel1',Math.round((b.propellantFraction!=null?b.propellantFraction:snap.propellant.stage1Fraction)*100)+'%');
   setT('lcFuel2',Math.round(snap.propellant.stage2Fraction*100)+'%');
   /* Delta-v telemetry, live every step: remaining against the fixed
      liftoff-total budget, plus the warning line. A shortfall warns;
      it never blocks the flight. */
   if(snap.deltaV){
    setT('lcDvRem',(snap.deltaV.remainingMps/1000).toFixed(2)+' km/s');
    setT('lcDvBudget',(snap.deltaV.budgetMps/1000).toFixed(2)+' km/s');
    var dvWarn=document.getElementById('lcDvWarn');
    if(dvWarn)dvWarn.textContent=snap.warnings.join(' ');
   }
   var bar=document.getElementById('launchBar');
   if(bar)bar.style.width=Math.max(0,Math.min(100,(t+10)/610*100))+'%';
   if(st.mission.done){st.done=true;lcAudioStop();
    lcSetPhase(snap.aborted?'Mission aborted':b.phase==='landed'?'Mission complete — booster landed within target':'Mission ended — booster '+b.phase);
    setT('lcAlt',(Math.max(0,snap.altitude)/1000).toFixed(1)+' km');
    /* Package 2, item 9 — the return preview refreshes from the real
       orbit the moment the mission ends. */
    if(!st.previewShown){st.previewShown=true;lcReturnPreview();}}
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
  const value=id=>document.getElementById(id)?.value;
  const rate=Number(value('lcReturnRate'))||1;
  st.returnMission.controls({bank:Number(value('lcEntryBank')),chuteMode:value('lcChuteMode')});
  st.returnAcc=(st.returnAcc||0)+dt*rate;let budget=300;
  while(st.returnAcc>=.2&&!st.returnMission.done&&budget-->0){st.returnSnap=st.returnMission.step(.2);st.returnAcc-=.2;lcMissionsStep(null,st.returnSnap);}
  const rs=st.returnSnap;L.s2.visible=true;lcScenePos(L,rs.altitude,rs.downrangeM,L.s2.position);
  // Local heat-shield-first attitude from relative motion; the visual root
  // is recentered on the capsule in the model adapter.
  const horizontal=Math.sqrt(Math.max(0,rs.speedRel**2-rs.radialSpeed**2)),nose=L.dirH.clone().multiplyScalar(-horizontal).addScaledVector(YAXIS,-rs.radialSpeed);
  if(nose.lengthSq()<1)nose.copy(YAXIS);nose.normalize();
  if(L.continuous?.ready)nose.applyAxisAngle(L.axis,rs.downrangeM/UniverseContinuousEarth.R);
  L.s2.quaternion.setFromUnitVectors(YAXIS,nose);L.s2.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(YAXIS,rs.bank*Math.PI/180));st.trackPos.copy(L.s2.position);
  const set=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v;};
  set('lcAlt',(rs.altitude/1000).toFixed(2)+' km');set('lcVel',Math.round(rs.speedRel*3.6).toLocaleString('en-US')+' km/h');set('lcDown',Math.round(rs.downrangeM/1000)+' km');
  set('lcClock','R+'+String(Math.floor(rs.t/60)).padStart(2,'0')+':'+String(Math.floor(rs.t%60)).padStart(2,'0'));
  const status=(rs.speedRel/1000).toFixed(2)+' km/s air-relative · '+Math.round(rs.heatWm2/1000)+' kW/m² · '+(rs.heatLoadJm2/1e6).toFixed(1)+' MJ/m² · '+Math.round(rs.temperatureK-273.15)+' °C proxy · '+rs.g.toFixed(2)+' g · stain '+Math.round(rs.stain*100)+'% · sim shield '+Math.round(rs.shieldRemaining*100)+'% · chutes '+rs.chuteStatus;
  set('lcReturnStatus',status);lcSetPhase('Dragon return — '+rs.phase);lcSetMsg(status+(rs.failure?' · '+rs.failure:'')+' · '+rate+'× playback');
  const request=document.getElementById('lcChuteRequest');if(request)request.disabled=rs.done||!!rs.failure||rs.mainFraction>0;
  lcAudioSet(rs.done?0:rs.glow*.25,180+rs.glow*260);
  lcMissionsSurface(null,rs);
  lcCueTick(null,rs);
 }
 else lcMissionsSurface(st.snap||null,null);
 }
 var ph=document.getElementById('lcPhase');if(ph)launchTelemetry.phase=ph.textContent;
 renderLaunchTelemetry();
 var ft=st?st.t:0; /* flame flicker phase from the mission clock, not the wall clock: same snapshot, same flame */
 if(L.flame){L.flame.material.opacity=thrust*(0.75+0.25*Math.sin(ft*50));L.flame.scale.y=10+thrust*11+Math.sin(ft*70)*2}
 if(L.flame2)L.flame2.material.opacity=thrust2*0.85*(L.s2.visible?1:0);
 if(window.Lunx){var fluidReady=Lunx.update(THREE,L,surfCache.earth,dt,st,thrust,thrust2,surfCamera);if(L.continuous?.ready)L.continuous.update(surfCamera);else if(L.cinematicSky&&L.lunxSky){L.lunxSky.visible=false;}if(fluidReady)return;}
 var vapor=Number(document.getElementById('lcVapor').value);smokeAmt=Math.min(1,Math.max(smokeAmt,!st||st.t<0?.25:0)*vapor);
 L.smoke.forEach(function(s){if(smokeAmt>0.03){s.material.opacity=Math.min(0.55,smokeAmt*0.6);var u=s.userData;u.r+=dt*9;if(u.r>30)u.r=4;var bx=(st&&st.sep)?L.lzPos.x:L.padPos.x,bz=(st&&st.sep)?L.lzPos.z:L.padPos.z,by=(st&&st.sep)?L.lzPos.y:L.padPos.y;s.position.x=bx+Math.cos(u.a)*u.r;s.position.z=bz+Math.sin(u.a)*u.r;s.position.y=by+0.6+(u.r-4)*.65+Math.sin(u.a*3)*0.5;s.scale.setScalar(5+u.r*1.1)}else s.material.opacity*=Math.exp(-2*dt)});
}
/* on the ground, looking is the surface scene's own drag-look and zoom is
   its wheel / pinch zoom — the launch adds no camera of its own */
function syncImportedFoundation(L){const old=L.padDeckY??L.importedPad.position.y;const p=L.importedPad;const next=p.position.y+(p.userData.deckOffset||0)*p.scale.x/p.userData.baseScale;const delta=next-old;L.padDeckY=next;if(L.lunxRoot){L.lunxRoot.position.y+=delta;L.padPos.y+=delta;L.falcon.position.y+=delta;L.lunxRoot.updateMatrixWorld(true);L.model?.update(null);}}
document.getElementById('lcPadScale').oninput=function(){var L=lcSurf();if(L&&L.importedPad&&!launchState){L.importedPad.scale.setScalar(L.importedPad.userData.baseScale*Number(this.value)/75);syncImportedFoundation(L);}};
document.getElementById('lcPadOffset').oninput=function(){var L=lcSurf();if(L&&L.importedPad&&!launchState){L.importedPad.position.y=L.importedPad.userData.baseY+Number(this.value);syncImportedFoundation(L);}};
document.getElementById('lcClip').onchange=function(){var L=lcSurf();if(L&&L.model&&!launchState)L.model.preview(this.value);};
document.getElementById('lcPadAsset').onchange=async function(){var L=lcSurf(),file=this.files[0],s=document.getElementById('lcAssetStatus');if(!L||!file||launchState||L.assetLoading)return;try{await LunxAssets.pad(THREE,L,surfCache.earth,file);s.textContent='Local launchpad loaded';}catch(e){s.textContent='Pad import failed: '+e.message;}finally{this.value='';}};
document.getElementById('lcAsset').onchange=async function(){var L=lcSurf(),file=this.files[0],status=document.getElementById('lcAssetStatus');if(!L||!file||launchState){status.textContent='Load before ignition';return;}status.textContent='Loading…';var ignite=document.getElementById('lcIgnite');ignite.disabled=true;try{await window.loadLunxAsset(THREE,L,surfCache.earth,file);status.textContent='LUNX asset loaded';}catch(e){status.textContent='Model load failed: '+e.message;}finally{this.value='';ignite.disabled=false;}};
/* Package 2, item 4a — warn-and-allow (Rule 1). The old gate refused
   unless the orbit was stable AND the V60 was loaded. Now a return
   starts from any flown state: a sub-orbital orbit or a missing model
   only adds a warning, and the solver decides the outcome. The only
   things that cannot start are a return with no flight state at all,
   or one asked for while the Falcon is still flying (sequencing: the
   return loop only runs after mission end). */
document.getElementById('lcDragonReturn').onclick=function(){const st=launchState;if(!st||!st.done){lcSetMsg('The Falcon is still flying — the return starts when the mission ends.');return;}var gate=window.UniverseReturnPreview?UniverseReturnPreview.assessReturnStart(st.snap,!!lcSurf()?.model,true):{canStart:!!(st.snap&&st.snap.position),warnings:[]};if(!gate.canStart){lcSetMsg(gate.warnings[0]||'No flight state to return from.');return;}if(st.returnMission)return;try{st.returnMission=UniverseDragonReturn.create(st.snap,{profile:document.getElementById('lcEntryProfile').value,densityScale:Number(document.getElementById('lcEntryDensity').value),condition:document.getElementById('lcEntryCondition').value});for(const id of ['lcEntryProfile','lcEntryDensity','lcEntryCondition'])document.getElementById(id).disabled=true;document.getElementById('lcChuteRequest').disabled=false;st.returnSnap=st.returnMission.snapshot();st.returnAcc=0;lcTrackS2=true;if(window.UniverseLaunchCam)window.UniverseLaunchCam.set('chase');lcSetMsg((gate.warnings.length?'Warning: '+gate.warnings.join('; ')+'. Proceeding anyway — physics decides. ':'')+'Dragon return started — orbital state, dynamic heat and persistent surface damage. Simulation only.');}catch(e){lcSetMsg(e.message);}};
document.getElementById('lcChuteRequest').onclick=function(){launchState?.returnMission?.controls({deploy:true});};
document.getElementById('lcIgnite').onclick=function(){startLaunch(); this.textContent='🔥'; this.classList.add('flying'); this.setAttribute('aria-label','Flying — tap to restart'); this.title='Flying — tap to restart'};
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
 lcSetMsg(manual?'Manual guidance — pitch and throttle are yours. The physics decides the outcome.':'Autopilot guidance — pitch programme, Max-Q bucket and S2 velocity targeting.');
});
lcBind('lcThrottle','oninput',function(){
 if(lcVal('lcGuidance')==='manual')lcFlightCmd({throttle:Number(this.value)/100});
 else lcFlightCmd({throttleOverride:Number(this.value)/100});
});
lcBind('lcPitch','oninput',function(){lcFlightCmd({pitchDeg:Number(this.value)})});
lcBind('lcStageBtn','onclick',function(){lcFlightCmd({stage:true});lcSetMsg('Manual staging commanded — MECO now.');});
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
lcBind('lcTargetAlt','onchange',function(){var v=parseFloat(this.value);if(isFinite(v))lcFlightCmd({targetAltitudeM:v*1000});});
/* Package 2, item 9 — the pre-flight preview refreshes whenever a
   Return Lab choice changes (reference orbit until a flight exists). */
lcBind('lcEntryProfile','onchange',function(){lcReturnPreview();});
lcBind('lcEntryDensity','onchange',function(){lcReturnPreview();});
lcBind('lcEntryCondition','onchange',function(){lcReturnPreview();});
lcBind('lcTargetInc','onchange',function(){var v=parseFloat(this.value);if(isFinite(v))lcFlightCmd({targetInclinationDeg:v});});
lcBind('lcPayload','onchange',function(){var v=parseFloat(this.value);if(isFinite(v))lcFlightCmd({dragonMassKg:v});});
lcBind('lcReserve','onchange',function(){var v=parseFloat(this.value);if(isFinite(v))lcFlightCmd({stage1ReserveKg:v*1000});});
lcBind('lcLandDown','onchange',function(){var v=parseFloat(this.value);if(isFinite(v))lcFlightCmd({landingSiteDownrangeM:v*1000});});
document.getElementById('lcExit').onclick=function(){exitLaunch(); if(surfaceActive)exitSurface(); setMode('solar'); if(typeof syncModesLabel==='function')syncModesLabel();};
document.getElementById('lcSound').onclick=function(){lcSoundOn=!lcSoundOn; this.textContent=lcSoundOn?'🔊':'🔇'; this.setAttribute('aria-label',lcSoundOn?'Sound on':'Sound off'); this.title=lcSoundOn?'Sound on':'Sound off'; if(!lcSoundOn)lcAudioStop(); else if(launchState)lcAudioStart()};
document.getElementById('lcSkip').onclick=function(){var st=launchState;if(st?.returnMission&&!st.returnMission.done){const n=st.returnSnap.events.length;let g=0;while(st.returnSnap.events.length===n&&!st.returnMission.done&&g++<12000)st.returnSnap=st.returnMission.step(.5);st.returnAcc=0;return;}if(st&&st.mission&&!st.done){var n=st.mission.events.length,g=0;while(st.mission.events.length===n&&!st.mission.done&&g++<20000)st.snap=st.mission.step(0.1);st.t=Math.max(st.t,st.mission.t||st.t)}};
document.getElementById('lcDetails').onclick=function(){var open=document.body.classList.toggle('launch-open'); this.textContent=open?'📊 ▴':'📊 ▾'; this.setAttribute('aria-expanded',open?'true':'false')};
/* Package C — the camera switcher: one eye-icon button, each tap cycles
   to the next view. No text, no view name, no list. */
document.getElementById('lcCamEye').onclick=function(){if(window.UniverseLaunchCam)window.UniverseLaunchCam.cycle();lcUserLookT=performance.now();};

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
  if(night){surfScene.background=new THREE.Color(0x071020);if(surfScene.fog)surfScene.fog.color.set(0x071020);surfScene.traverse(o=>{if(o.isDirectionalLight)o.intensity*=.08;else if(o.isHemisphereLight||o.isAmbientLight)o.intensity*=.25;});if(L.lunxSky)L.lunxSky.visible=false;}
  else if(L.lunxSky){L.lunxSky.position.copy(surfCamera.position);if(L.cinematicSky)L.lunxSky.visible=false;}
  renderer.render(surfScene,surfCamera);return {png:renderer.domElement.toDataURL('image/png'),info:renderer.info?.render,terrain:currentSurf?.realDem?.source||null,padBounds:new THREE.Box3().setFromObject(L.importedPad).min.toArray(),padHeight:L.importedPad.userData.height,padDeck:L.padDeckY,foundation:L.lunxRoot?.position.y,siteGrade:UniverseSiteGrade.report(L.siteGrade),foundations:L.foundationReport,landing:L.landingReport};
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
   const name=names.join(' / ');if(/exhaust|flame|plume|smoke|particle|helper|collision|shadow plane|parachute|educational_display|illustrative_volume|avionics_exhibit|display_ring/i.test(name))return;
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
  const m=a.o.isPoints?new T.Points(a.o.geometry,material):a.o.isInstancedMesh?new T.InstancedMesh(a.o.geometry,material,a.o.count):new T.Mesh(a.o.geometry,material);if(a.o.isInstancedMesh){m.instanceMatrix.copy(a.o.instanceMatrix);m.instanceMatrix.needsUpdate=true;if(a.o.instanceColor){m.instanceColor=a.o.instanceColor.clone();m.instanceColor.needsUpdate=true;}}m.name=a.o.name;m.matrixAutoUpdate=false;m.matrix.copy(a.o.matrixWorld);m.frustumCulled=false;m.castShadow=a.o.castShadow!==false&&!a.o.material.transparent;m.receiveShadow=true;scene.add(m);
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
 scene.environment=surfScene.environment;scene.environmentIntensity=part==='return'?.25:.32;
 if(part==='return'&&returnState?.glow>.01&&returnState.failure!=='thermal-breakup'){const l=new T.PointLight(0xff6420,returnState.glow**2*22,Math.max(5,s.length()),2);l.position.copy(c).add(new T.Vector3(0,-s.y*.28,0));scene.add(l);}
 scene.add(new T.HemisphereLight(0xe4edf8,0x7c7165,.38));
 const oldShadow=renderer.shadowMap?.enabled,oldType=renderer.shadowMap?.type,oldExposure=renderer.toneMappingExposure,oldClipping=renderer.localClippingEnabled;
 if(clipRange)renderer.localClippingEnabled=true;
 if(renderer.shadowMap){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;}
 const radius=Math.max(.4,s.length()*.58),lights=[];
 for(const [x,y,z,i,shadow] of [[1,2,2,1.9,true],[-2,.7,-1,.85,true],[0,-2,1,part==='heatshield'?2.1:.60,false]]){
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
if(qaMode)window.UniverseCabinCapture=async function(view){const L=lcSurf();if(!L?.model||L.assetVariant!=='falcon-v60')throw Error('Original V60 master required');qaFrozen=true;if(window.UniverseCinematic)await UniverseCinematic.apply(THREE,renderer,surfScene,surfCache.earth,L);return UniverseCabinHero.capture(THREE,renderer,surfScene,L,view);};
// Read-only simulation snapshot for regression checks and diagnostics.
 window.UniverseStatus=function(){var L=lcSurf(),s=flight.physical;return {clock:{paused,speed,profile:clockProfile,direction:dirSign,renderedFrames,earth:planetRecs.earth.tiltG.position.toArray(),earthSpin:planetRecs.earth.mesh.rotation.y,camera:camera.position.toArray()},renderer:window.UniverseGPU?'webgpu':'webgl',surface:currentSurf?.id||null,terrain:currentSurf?.realDem?.source||null,launch:launchActive,pad:!!L?.importedPad,padHeight:L?.importedPad?.userData.height||0,padDeck:L?.padDeckY??null,padFoundation:L?.importedPad?.position.y??null,padAnchor:L?.importedPad?.userData.anchorName||null,siteGrade:window.UniverseSiteGrade?.report(L?.siteGrade)||null,foundations:L?.foundationReport||null,landing:L?.landingReport||null,model:!!L?.model,clips:L?.model?.clips?.length||0,assetVariant:L?.assetVariant||null,batchStats:L?.model?.batchStats||null,regionalTiles:surfCache.earth?.userData.regionalTiles?.ready||0,terrainStitched:!!surfCache.earth?.userData.regionalTiles?.stitched,siteImagery:surfCache.earth?.userData.siteImagery?{pixels:surfCache.earth.userData.siteImagery.pixels,span:surfCache.earth.userData.siteImagery.span}:null,roadMaterials:L?.siteGrade?.roadMaterials||0,regionalBackdrop:!!surfCache.earth?.userData.earthBackdrop?.ready,continuousEarth:!!L?.continuous?.ready,globalRelief:!!L?.continuous?.relief,globalTiles:L?.continuous?.tiles?.stats||null,fluidBackend:L?.fx?.pad?.cpu?'cpu':L?.fx?.pad?.ready?'webgpu':'fallback',assetLoading:!!L?.assetLoading,launch:launchActive,launchActive:launchActive,launchPhase:launchTelemetry.phase,launchClock:launchTelemetry.clock,/* Package A — flight is the interplanetary "Fly a spacecraft" voyage state, NOT the Falcon launch mission; the Falcon flight is launchActive/launchPhase/launchClock. */flight:flight.active,flightElapsed:s?.elapsed||0,flightRange:flight.range||0,flightG:s?.load||0,simDate:simMs,jumpHeight:jumpHeight,transit:window.UniverseTransit?.active()||false,simLocation:simLocationId,orbit:simOrbit?{id:simOrbit.id,orbitKm:simOrbit.orbitKm}:null,destinationPicker:!document.getElementById('destPicker').hidden};};
 updatePositions(); setSpeed(speed,true); syncMotionUI(); syncClockUI(); applySettings(); syncFollowHud(); measureLabelClear(); updateTelemetry(); var _ls=document.getElementById('appLoading');if(_ls)_ls.remove(); requestAnimationFrame(animate);
addEventListener('resize',function(){camera.aspect=innerWidth/innerHeight;camera.fov=fitFov();camera.updateProjectionMatrix();surfCamera.aspect=innerWidth/innerHeight;surfCamera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);measureLabelClear()});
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
