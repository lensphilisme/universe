/* Shared clear-air scattering renderer (171: single + labelled
 * second-order multiple scattering + ozone Chappuis in flight shell). All optical distances in km.
 * Earth Rayleigh coefficients are representative visible wavelengths.
 * Other atmospheres are explicitly approximate effective profiles, not
 * spectral retrievals or live weather. Airless bodies have no shell.
 * WebGL only until an equivalent native TSL implementation is validated. */
(function(root){'use strict';
/* deep-local-171: ozone coefficients come from universe-env.js
 * (one source; env loads before this file in both worlds, Node
 * requires it). No env => no ozone, never invented numbers. */
const _env171=root.UniverseEnv||(typeof require==='function'?
 (()=>{try{return require('./universe-env.js');}catch(e){return null;}})():null);
const _oz171=_env171&&_env171.OZONE171?_env171.OZONE171:null;
const profiles={
 earth:{top:100,hr:8,hm:1.2,br:[.005802,.013558,.033100],bm:[.003996,.003996,.003996],be:[.00444,.00444,.00444],bo:_oz171?_oz171.absorptionPerKm.slice():[0,0,0],ozPeakKm:_oz171?_oz171.peakKm:25,ozWidthKm:_oz171?_oz171.widthKm:15,g:.76,source:'standard terrestrial clear air + ozone Chappuis (env OZONE171)'},
 mars:{top:110,hr:10.8,hm:11,br:[.00024,.00056,.0012],bm:[.027,.017,.010],be:[.039,.032,.027],g:.64,source:'approximate CO2 and dust, clear-to-moderate opacity'},
 venus:{top:250,hr:15.9,hm:18,br:[.018,.039,.075],bm:[.16,.13,.09],be:[.21,.19,.16],g:.78,source:'approximate dense CO2 and aerosol; vertical cloud profile unresolved'},
 titan:{top:600,hr:40,hm:45,br:[.001,.002,.004],bm:[.018,.010,.004],be:[.025,.018,.012],g:.7,source:'approximate nitrogen and photochemical haze'},
 jupiter:{top:600,hr:27,hm:20,br:[.0015,.003,.006],bm:[.025,.022,.019],be:[.03,.027,.024],g:.7,source:'approximate hydrogen/helium cloud-top profile'},
 saturn:{top:900,hr:59.5,hm:40,br:[.001,.002,.004],bm:[.019,.016,.011],be:[.023,.020,.016],g:.7,source:'approximate hydrogen/helium cloud-top profile'},
 uranus:{top:500,hr:27.7,hm:24,br:[.002,.004,.008],bm:[.002,.012,.015],be:[.035,.015,.012],g:.65,source:'approximate methane-bearing cloud-top profile'},
 neptune:{top:500,hr:19.7,hm:20,br:[.002,.005,.012],bm:[.002,.011,.018],be:[.04,.014,.012],g:.65,source:'approximate methane-bearing cloud-top profile'},
 pluto:{top:500,hr:50,hm:50,br:[.000001,.000003,.000008],bm:[.00002,.00006,.00015],be:[.00004,.00008,.00017],g:.7,source:'illustrative tenuous haze'}
};
/* deep-local-85: attach/optical-depth in
   universe-physical-atmosphere-flight.js (Simulation only). */
const api={profiles,
 _registerFlight(factory){Object.assign(api,factory({root,profiles}));return api;}};
root.UniversePhysicalAtmosphere=api;
if(typeof module!=='undefined'&&module.exports){module.exports=api;
 /* Node: auto-load sibling augment for full API (guidance pattern). */
 if(typeof require==='function'){try{require('./universe-physical-atmosphere-flight.js');}catch(e){if(!e||e.code!=='MODULE_NOT_FOUND')throw e;}}}
})(typeof window==='undefined'?globalThis:window);
