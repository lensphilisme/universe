(function(){'use strict';const data=new Map(),base='assets/data/ephemeris/';
fetch(base+'manifest.json').then(r=>{if(!r.ok)throw Error('No cached vectors');return r.json();}).then(async m=>{for(const key of Object.keys(m)){try{const r=await fetch(base+m[key].file);if(r.ok){const d=await r.json();if(d.rows?.length>1)data.set(key,d.rows);}}catch(e){console.warn('Ephemeris unavailable:',key);window.UniverseLoadIssue&&UniverseLoadIssue('Ephemeris cache','calculated ephemeris in use');}}}).catch(()=>{window.UniverseLoadIssue&&UniverseLoadIssue('Ephemeris cache','calculated ephemeris in use')});
// Independent spacecraft cache, so a partial Voyager update never replaces lunar vectors.
fetch(base+'voyager-manifest.json').then(r=>{if(!r.ok)throw Error('Voyager cache absent');return r.json();}).then(async m=>{for(const key of ['voyager1','voyager2']){const meta=m[key];if(!meta)continue;const r=await fetch(base+meta.file);if(!r.ok)continue;const d=await r.json();if(d.center===10&&d.rows?.length>1)data.set(key,d.rows);}}).catch(()=>{});
const spiceData=new Map();let spiceSource=null;
fetch('assets/data/spice/manifest.json').then(r=>{if(!r.ok)throw Error('SPICE dataset unavailable');return r.json();}).then(async m=>{
 const pairs=await Promise.all(Object.entries(m.bodies).map(async ([key,meta])=>{const r=await fetch('assets/data/spice/'+meta.file);if(!r.ok)throw Error(key);const d=await r.json();if(!Array.isArray(d.rows)||d.rows.length<2)throw Error(key);return [key,d.rows];}));
 for(const [key,rows] of pairs)spiceData.set(key,rows);spiceSource=m;
}).catch(e=>{console.warn('SPICE cache not available; existing ephemeris retained',e.message);window.UniverseLoadIssue&&UniverseLoadIssue('SPICE cache','existing ephemeris retained')});
// Once a physical flight starts, its coordinate source must not switch
// under the integrator while asynchronous cache downloads finish.
let pinned=null;
function pin(){if(!pinned)pinned={spice:new Map(spiceData),legacy:new Map(data),source:spiceSource};return pinnedInfo();}
function release(){pinned=null;}
function pinnedInfo(){return pinned?{spiceBodies:pinned.spice.size,cachedBodies:pinned.legacy.size,source:pinned.source?'SPICE snapshot':'calculated / available cache snapshot'}:null;}
function get(key,ms){const rows=pinned?(pinned.spice.get(key)||pinned.legacy.get(key)):(spiceData.get(key)||data.get(key));if(!rows)return null;
 // UTC to TDB approximation (leap seconds plus TT offset; millisecond periodic TDB term ignored).
 const day=ms/86400000+69.184/86400,offset=row=>day-(row[0]-2440587.5);if(offset(rows[0])<0||offset(rows[rows.length-1])>0)return null;
 let lo=0,hi=rows.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(offset(rows[m])>=0)lo=m;else hi=m;}
 const a=rows[lo],b=rows[hi],t=offset(a)/(b[0]-a[0]),dt=(b[0]-a[0])*86400,h00=2*t*t*t-3*t*t+1,h10=t*t*t-2*t*t+t,h01=-2*t*t*t+3*t*t,h11=t*t*t-t*t;
 const p=[1,2,3].map(i=>h00*a[i]+h10*dt*a[i+3]+h01*b[i]+h11*dt*b[i+3]);return [p[0],p[2],-p[1]];
}
window.UniverseEphemeris={get,pin,release,pinnedInfo,loaded:()=>[...data.keys()].filter(k=>!/^voyager[12]$/.test(k)).length,voyagerLoaded:()=>[...data.keys()].filter(k=>/^voyager[12]$/.test(k)).length,spiceLoaded:()=>spiceData.size,spiceSource:()=>spiceSource};
})();