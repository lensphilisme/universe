#!/usr/bin/env python3
"""Fetch both Voyager heliocentric geometric state vectors from JPL Horizons."""
import datetime as dt, json, pathlib, math, urllib.parse, urllib.request
out=pathlib.Path("assets/data/ephemeris");out.mkdir(parents=True,exist_ok=True)
now=dt.datetime.now(dt.timezone.utc).date()
start=now-dt.timedelta(days=45);end=now+dt.timedelta(days=135)
manifest={}
for key,target in [("voyager1",-31),("voyager2",-32)]:
 params={"format":"json","COMMAND":f"'{target}'","CENTER":"'500@10'","OBJ_DATA":"'NO'","MAKE_EPHEM":"'YES'","EPHEM_TYPE":"'VECTORS'","START_TIME":f"'{start}'","STOP_TIME":f"'{end}'","STEP_SIZE":"'1 d'","REF_PLANE":"'ECLIPTIC'","REF_SYSTEM":"'ICRF'","VEC_TABLE":"'2'","OUT_UNITS":"'KM-S'","CSV_FORMAT":"'YES'","VEC_CORR":"'NONE'"}
 url="https://ssd.jpl.nasa.gov/api/horizons.api?"+urllib.parse.urlencode(params)
 with urllib.request.urlopen(url,timeout=120) as response: data=json.load(response)
 raw=data["result"].split("$$SOE",1)[1].split("$$EOE",1)[0]
 rows=[]
 for line in raw.strip().splitlines():
  p=[x.strip() for x in line.split(",")];r=[float(p[0]),*map(float,p[2:8])]
  assert len(r)==7 and all(map(math.isfinite,r))
  rows.append(r)
 assert len(rows)>=100 and all(a[0]<b[0] for a,b in zip(rows,rows[1:]))
 assert all(100<math.hypot(*r[1:4])/149597870.7<250 for r in rows)
 assert all(10<math.hypot(*r[4:7])<25 for r in rows)
 file=key+".json";(out/file).write_text(json.dumps({"source":"NASA/JPL Horizons","target":target,"center":10,"frame":"ICRF ecliptic","timeScale":"TDB","units":"km, km/s","rows":rows,"request":url},separators=(",",":")))
 manifest[key]={"file":file,"startJD":rows[0][0],"endJD":rows[-1][0],"samples":len(rows)}
 print(key,len(rows),flush=True)
(out/"voyager-manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
