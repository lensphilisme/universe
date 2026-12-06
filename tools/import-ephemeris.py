#!/usr/bin/env python3
"""Fetch planetocentric JPL Horizons vectors for a finite date range, for offline use."""
import datetime as dt, json, pathlib, requests, time, re
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
IDS={"phobos":(401,499),"deimos":(402,499),"io":(501,599),"europa":(502,599),"ganymede":(503,599),"callisto":(504,599),"amalthea":(505,599),"mimas":(601,699),"enceladus":(602,699),"tethys":(603,699),"dione":(604,699),"rhea":(605,699),"titan":(606,699),"iapetus":(608,699),"miranda":(705,799),"ariel":(701,799),"umbriel":(702,799),"titania":(703,799),"oberon":(704,799),"proteus":(808,899),"triton":(801,899),"nereid":(802,899),"charon":(901,999)}
now=dt.datetime.now(dt.timezone.utc).date()
start=now-dt.timedelta(days=45);end=now+dt.timedelta(days=135)
out=pathlib.Path("assets/data/ephemeris");out.mkdir(parents=True,exist_ok=True)
manifest={}
s=requests.Session();s.mount("https://",HTTPAdapter(max_retries=Retry(total=2,backoff_factor=1,status_forcelist=[429,502,503,504])))
for key,(target,parent) in IDS.items():
 try:
  params={"format":"json","COMMAND":f"'{target}'","CENTER":f"'500@{parent}'","OBJ_DATA":"'NO'","MAKE_EPHEM":"'YES'","EPHEM_TYPE":"'VECTORS'","START_TIME":f"'{start}'","STOP_TIME":f"'{end}'","STEP_SIZE":"'1 h'","REF_PLANE":"'ECLIPTIC'","REF_SYSTEM":"'ICRF'","VEC_TABLE":"'2'","OUT_UNITS":"'KM-S'","CSV_FORMAT":"'YES'","VEC_CORR":"'NONE'"}
  resp=s.get("https://ssd.jpl.nasa.gov/api/horizons.api",params=params,timeout=(20,150));resp.raise_for_status();data=resp.json();raw=data["result"].split("$$SOE",1)[1].split("$$EOE",1)[0]
  rows=[]
  for line in raw.strip().splitlines():
   parts=[p.strip() for p in line.split(",")]
   jd=float(parts[0]);v=[float(x) for x in parts[2:8]]
   if len(v)!=6:raise ValueError("missing state vector")
   rows.append([jd,*v])
  if len(rows)<100:raise ValueError("incomplete ephemeris")
  (out/(key+".json")).write_text(json.dumps({"source":"NASA/JPL Horizons","target":target,"center":parent,"frame":"ICRF ecliptic","timeScale":"TDB","units":"km, km/s","rows":rows},separators=(",",":")))
  manifest[key]={"file":key+".json","startJD":rows[0][0],"endJD":rows[-1][0],"samples":len(rows)};print(key,len(rows),flush=True)
 except Exception as e:print("NO EPHEMERIS",key,repr(e),flush=True)
 time.sleep(.35)
if not manifest:raise RuntimeError("No valid ephemerides")
(out/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
