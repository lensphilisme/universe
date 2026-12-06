(function(){'use strict';const data=new Map(),base='assets/data/ephemeris/';
fetch(base+'manifest.json').then(r=>{if(!r.ok)throw Error('No cached vectors');return r.json();}).then(async m=>{for(const key of Object.keys(m)){try{const r=await fetch(base+m[key].file);if(r.ok){const d=await r.json();if(d.rows?.length>1)data.set(key,d.rows);}}catch(e){console.warn('Ephemeris unavailable:',key);}}}).catch(()=>{});
function get(key,ms){const rows=data.get(key);if(!rows)return null;
 // UTC to TDB approximation (leap seconds plus TT offset; millisecond periodic TDB term ignored).
 const jd=ms/86400000+2440587.5+69.184/86400;if(jd<rows[0][0]||jd>rows[rows.length-1][0])return null;
 let lo=0,hi=rows.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(rows[m][0]<=jd)lo=m;else hi=m;}
 const a=rows[lo],b=rows[hi],t=(jd-a[0])/(b[0]-a[0]),dt=(b[0]-a[0])*86400,h00=2*t*t*t-3*t*t+1,h10=t*t*t-2*t*t+t,h01=-2*t*t*t+3*t*t,h11=t*t*t-t*t;
 const p=[1,2,3].map(i=>h00*a[i]+h10*dt*a[i+3]+h01*b[i]+h11*dt*b[i+3]);return [p[0],p[2],-p[1]];
}
window.UniverseEphemeris={get,loaded:()=>data.size};
})();