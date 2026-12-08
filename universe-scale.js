/* Explicit separation of physical coordinates and readable observatory geometry.
 * All inputs to navigation/physics are km or SI, never a display radius.
 * The observatory enlarges bodies and compresses their satellite systems.
 */
(function(root){
 'use strict';
 const AU_KM=149597870.7, UNITS_PER_AU=20;
 const physicalScale=UNITS_PER_AU/AU_KM;
 function overviewRadius(km,floor){
  if(!Number.isFinite(km)||km<0||!Number.isFinite(floor)||floor<0)throw RangeError('Invalid local orbit');
  return floor+.32*Math.log1p(km/40000);
 }
 function circularOffset(radius,angle,inclination=0){
  return [radius*Math.cos(angle),radius*Math.sin(angle)*Math.sin(inclination),radius*Math.sin(angle)*Math.cos(inclination)];
 }
 function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);}
 function projectKm(v){return v.map(n=>n*physicalScale);}
 // Bounded local displacement for an illustrative flight marker. Transition
 // to the heliocentric map outside the parent system; physical trajectory is
 // unaffected. Use the same local mapping as the observatory moons.
 function markerOffset(km,hostRadius,bodyRadiusKm=0){
  if(km<=0)return 0;
  if(km<bodyRadiusKm&&bodyRadiusKm>0)return hostRadius*km/bodyRadiusKm;
  const local=overviewRadius(km,hostRadius+1.1);
  const linear=km*physicalScale;
  const t=Math.max(0,Math.min(1,(km-2e6)/3e6)),ease=t*t*(3-2*t);
  return local*(1-ease)+linear*ease;
 }
 root.UniverseScale={AU_KM,UNITS_PER_AU,physicalScale,overviewRadius,circularOffset,distance,projectKm,markerOffset};
})(typeof window!=='undefined'?window:globalThis);
