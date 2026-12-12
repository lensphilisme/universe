#!/usr/bin/env python3
"""Import regional archived forecast pressure-level profiles from Open-Meteo.
Check provider usage terms/licensing for your deployment before requesting.
Not direct observations or a global reanalysis. No API call in the physics loop.
Example: python tools/import-weather-profiles.py 2026-06-21 12 28.6084,-80.6043
"""
import argparse, datetime as dt, json, math, pathlib, urllib.parse, urllib.request
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("date",type=dt.date.fromisoformat)
p.add_argument("hour",type=int,choices=range(24))
p.add_argument("locations",nargs="+")
a=p.parse_args()
if len(a.locations)>8: p.error("at most 8 regional locations per pack")
levels=[1000,925,850,700,500,300,250,200,100,50]
variables=[f"{v}_{n}hPa" for n in levels for v in ("wind_speed","wind_direction","geopotential_height")]
profiles=[]
for point in a.locations:
    lat,lon=map(float,point.split(","))
    if not -90<=lat<=90 or not -180<=lon<=180: p.error("invalid location")
    query=urllib.parse.urlencode(dict(latitude=lat,longitude=lon,start_date=a.date.isoformat(),end_date=a.date.isoformat(),hourly=",".join(variables),wind_speed_unit="ms",timezone="UTC"))
    with urllib.request.urlopen("https://historical-forecast-api.open-meteo.com/v1/forecast?"+query,timeout=25) as r:
        data=json.loads(r.read(524289))
    h=data["hourly"]
    units=data["hourly_units"]
    for i,stamp in enumerate(h["time"]):
        when=dt.datetime.fromisoformat(stamp).replace(tzinfo=dt.timezone.utc)
        if abs(when.hour-a.hour)>1: continue
        rows=[]
        for n in levels:
            speedkey=f"wind_speed_{n}hPa"
            if units.get(speedkey)!="m/s": raise ValueError("unexpected wind units")
            speed,direction,height=(h[f"{v}_{n}hPa"][i] for v in ("wind_speed","wind_direction","geopotential_height"))
            if not all(isinstance(x,(int,float)) and math.isfinite(x) for x in (speed,direction,height)): continue
            if height< -500 or height>50000 or speed<0 or speed>150: continue
            theta=math.radians(direction)
            rows.append(dict(altitudeM=height,eastMps=-speed*math.sin(theta),northMps=-speed*math.cos(theta)))
        rows.sort(key=lambda r:r["altitudeM"])
        if len(rows)>=2 and all(x["altitudeM"]<y["altitudeM"] for x,y in zip(rows,rows[1:])):
            profiles.append(dict(latitudeDeg=data["latitude"],longitudeDeg=data["longitude"],timeMs=int(when.timestamp()*1000),levels=rows))
if not profiles or len(profiles)>32: raise ValueError("empty or oversized profile pack")
pack=dict(version=1,source="Open-Meteo Historical Forecast API (archived modeled profiles, not direct observations)",profiles=profiles)
raw=json.dumps(pack,separators=(",",":"),allow_nan=False)
if len(raw.encode())>131072: raise ValueError("pack exceeds runtime budget")
out=pathlib.Path("assets/data/weather")/(a.date.isoformat()+".json")
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(raw+"\n")
print(out,len(profiles),"profiles")
