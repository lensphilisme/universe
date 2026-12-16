#!/usr/bin/env python3
"""NAIF CSPICE via SpiceyPy; export geometric ECLIPJ2000 state samples in km, km/s."""
import datetime as dt, hashlib, json, pathlib, urllib.request
import spiceypy as sp
root='https://naif.jpl.nasa.gov/pub/naif/generic_kernels/'
kernels={'de440s.bsp':'spk/planets/de440s.bsp','naif0012.tls':'lsk/naif0012.tls'}
tmp=pathlib.Path('/tmp/universe-spice');tmp.mkdir(exist_ok=True)
out=pathlib.Path('assets/data/spice');out.mkdir(parents=True,exist_ok=True)
sources={}
for name,sub in kernels.items():
    p=tmp/name
    if not p.exists():
        req=urllib.request.Request(root+sub,headers={'User-Agent':'Universe scientific ephemeris import'})
        with urllib.request.urlopen(req,timeout=120) as r,p.open('wb') as f:
            import shutil
            shutil.copyfileobj(r,f)
    with p.open('rb') as f: sources[name]={'url':root+sub,'sha256':hashlib.file_digest(f,'sha256').hexdigest()}
    sp.furnsh(str(p))
start=sp.str2et('2025-01-01 00:00:00 UTC');end=sp.str2et('2031-01-01 00:00:00 UTC')
# DE440s carries planet CENTRES only for Mercury/Venus/Earth/Moon
# (199/299/399/301); Mars..Pluto are system BARYCENTRES (4..9).
# universe-ephemeris.js (polish18) converts those six to planet
# centres at runtime with the GM-weighted legacy moon vectors, so
# do not "fix" these targets to 499/599/... — they are absent from
# de440s.bsp and spkezr would fail.
targets={'mercury':('199','10'),'venus':('299','10'),'earth':('399','10'),'mars':('4','10'),'jupiter':('5','10'),'saturn':('6','10'),'uranus':('7','10'),'neptune':('8','10'),'pluto':('9','10'),'moon':('301','399')}
manifest={'source':'NASA/JPL NAIF DE440s / CSPICE','frame':'ECLIPJ2000','units':'km, km/s','time':'TDB Julian Date','coverage':'2025-01-01 to 2031-01-01 UTC','kernels':sources,'bodies':{}}
for body,(target,observer) in targets.items():
    step=3600 if body=='moon' else 21600
    n=int((end-start)//step)+1
    rows=[]
    for i in range(n+1):
        et=start+i*step
        state,_=sp.spkezr(target,et,'ECLIPJ2000','NONE',observer)
        rows.append([round(2451545.0+et/86400,10),*[round(float(x),8) for x in state]])
    name='spice-'+body+'.json';p=out/name
    p.write_text(json.dumps({'rows':rows},separators=(',',':')))
    # Validate independent midpoint queries against cubic Hermite interpolation.
    maxerr=0
    for i in range(0,len(rows)-1,max(1,(len(rows)-1)//128)):
        a,b=rows[i],rows[i+1]; et=start+(i+.5)*step
        actual,_=sp.spkezr(target,et,'ECLIPJ2000','NONE',observer)
        pred=[.5*a[j]+.125*step*a[j+3]+.5*b[j]-.125*step*b[j+3] for j in (1,2,3)]
        maxerr=max(maxerr,sum((pred[j]-actual[j])**2 for j in range(3))**.5)
    assert maxerr<10,(body,maxerr)
    manifest['bodies']['spice-'+body]={'file':name,'target':target,'observer':observer,'stepSeconds':step,'samples':len(rows),'midpointMaxErrorKm':maxerr}
    print(body,len(rows),'sampled midpoint max error km',maxerr,flush=True)
(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
sp.kclear()
