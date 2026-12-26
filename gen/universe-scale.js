



(function(root){
 'use strict';
 const AU_KM=149597870.7, UNITS_PER_AU=20;
 const physicalScale=UNITS_PER_AU/AU_KM;
 function overviewRadius(km,floor){
  if(!Number.isFinite(km)||km<0||!Number.isFinite(floor)||floor<0)throw RangeError('Invalid local orbit');
  return floor+.32*Math.log1p(km/40000);
 }




 function fin(v){return Number.isFinite(v)?v:0;}
 function circularOffset(radius,angle,inclination=0){
  radius=fin(radius);angle=fin(angle);inclination=fin(inclination);
  return [radius*Math.cos(angle),radius*Math.sin(angle)*Math.sin(inclination),radius*Math.sin(angle)*Math.cos(inclination)];
 }
 function distance(a,b){return Math.hypot(fin(a&&a[0])-fin(b&&b[0]),fin(a&&a[1])-fin(b&&b[1]),fin(a&&a[2])-fin(b&&b[2]));}
 function projectKm(v){return Array.isArray(v)?v.slice(0,4096).map(n=>fin(n)*physicalScale):[];}



 function markerOffset(km,hostRadius,bodyRadiusKm=0){


  if(!Number.isFinite(km)||km<=0||!Number.isFinite(hostRadius)||hostRadius<0)return 0;
  if(!Number.isFinite(bodyRadiusKm)||bodyRadiusKm<0)bodyRadiusKm=0;
  if(km<bodyRadiusKm&&bodyRadiusKm>0)return hostRadius*km/bodyRadiusKm;
  const local=overviewRadius(km,hostRadius+1.1);
  const linear=km*physicalScale;
  const t=Math.max(0,Math.min(1,(km-2e6)/3e6)),ease=t*t*(3-2*t);
  return local*(1-ease)+linear*ease;
 }
 root.UniverseScale={AU_KM,UNITS_PER_AU,physicalScale,overviewRadius,circularOffset,distance,projectKm,markerOffset};
})(typeof window!=='undefined'?window:globalThis);
