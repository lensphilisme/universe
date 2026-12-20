/* UniverseState store (deep-local-65): shared plain-object state for
 * the clock + animate dispatch flags that animate / destination /
 * surface all read. No Proxy, no events, no getters: animate is the
 * hot loop and enforcement/subscription would be a behaviour change.
 * Stored live objects (currentSurf, destinationView, simOrbit,
 * physicalTransfer) keep identity — never cloned. Invariants such
 * as the surfaceActive/currentSurf pairing are documented, not
 * enforced. The cockpit-gauge snapshot API in
 * universe-integration.js merges its getState onto this object in
 * Observation; Simulation loads this store without that adapter.
 * Shared core: no world-specific logic, loaded by both entries. */
(function(root){'use strict';
 function create(seed){seed=seed&&typeof seed==='object'?seed:{};
  /* deep-local-93: a NaN/Infinity seed clock poisoned every
   * ephemeris read from birth; a non-string mode broke mode
   * comparisons. Unknown seed = epoch + solar, honestly. */
  return{
  storeVersion:1,
  clock:{simMs:Number.isFinite(seed.simMs)?seed.simMs:0,speed:86400,paused:false,dirSign:1},
  view:{mode:typeof seed.mode==='string'&&seed.mode?seed.mode:'solar',surfaceActive:false,currentSurf:null,
        destinationView:null}, /* deep-local-100 approachViewOn/W excised: only writer was the dead ship approach camera, no reader remained */
  flight:{launchActive:false,simOrbit:null,physicalTransfer:null,
          travelAnim:null,travelStep:null},
  frame:{route:null,observatoryParked:false,renderedFrames:0}};}
 /* Diagnostics snapshot: ids and flags only, never cloned live
  * objects, so identity comparisons in the app stay meaningful. */
 function snapshot(s){if(!s||typeof s!=='object')return null;
  /* deep-local-93: diagnostics must never throw on a partial/
   * torn-down store (missing section threw into the recorder). */
  var c=s.clock||{},v=s.view||{},f=s.flight||{},fr=s.frame||{};
  return{
  storeVersion:s.storeVersion,
  clock:{simMs:c.simMs,speed:c.speed,paused:c.paused,dirSign:c.dirSign},
  view:{mode:v.mode,surfaceActive:v.surfaceActive,
        currentSurf:v.currentSurf?v.currentSurf.id||null:null,
        destinationView:v.destinationView?v.destinationView.id||null:null},
  flight:{launchActive:f.launchActive,
          simOrbit:f.simOrbit?f.simOrbit.id||null:null,
          physicalTransfer:!!f.physicalTransfer,
          travelAnim:!!f.travelAnim,travelStep:!!f.travelStep},
  frame:{route:fr.route,observatoryParked:fr.observatoryParked,
         renderedFrames:fr.renderedFrames}};}
 root.UniverseState={create:create,snapshot:snapshot,current:null,version:1};
 if(typeof module!=='undefined'&&module.exports)module.exports=root.UniverseState;
})(typeof window!=='undefined'?window:globalThis);
