










(function(root){'use strict';
 function create(seed){seed=seed&&typeof seed==='object'?seed:{};



  return{
  storeVersion:1,
  clock:{simMs:Number.isFinite(seed.simMs)?seed.simMs:0,speed:86400,paused:false,dirSign:1},
  view:{mode:typeof seed.mode==='string'&&seed.mode?seed.mode:'solar',surfaceActive:false,currentSurf:null,
        destinationView:null},
  flight:{launchActive:false,simOrbit:null,physicalTransfer:null,
          travelAnim:null,travelStep:null},
  frame:{route:null,observatoryParked:false,renderedFrames:0}};}


 function snapshot(s){if(!s||typeof s!=='object')return null;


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
