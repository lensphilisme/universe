#!/usr/bin/env python3
"""Convert NOAA IGRA v2 sounding records to a compact regional day pack.
The source archive is downloaded once per station, outside the simulator.
Use nominal UTC sounding time and recorded header coordinates, not modern
station coordinates. Downsample actual levels, never invent observations.
"""
import argparse
import datetime as dt
import hashlib
import io
import json
import math
import pathlib
import re
import urllib.request
import zipfile

BASE = "https://www.ncei.noaa.gov/pub/data/igra/data/"
LIMIT = 32 * 1024 * 1024

def fetch(station, start_year):
    filename = f"{station}-data-beg{start_year}.txt.zip"
    url = BASE + "data-y2d/" + filename
    request = urllib.request.Request(url, headers={"User-Agent": "Universe-IGRA-import/1.0"})
    with urllib.request.urlopen(request, timeout=45) as r:
        data = r.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise ValueError("oversized station archive")
    return url, data

def profiles_from_text(lines, station, day):
    profiles = []
    current = None
    levels = {}
    def flush():
        if current is None or len(levels) < 2:
            return
        ordered = sorted(levels.values(), key=lambda x: x["altitudeM"])
        if len(ordered) > 16:
            # Keep endpoints and evenly spaced indices in the original
            # observed levels. No vertical extrapolation or fabricated data.
            ordered = [ordered[round(i*(len(ordered)-1)/15)] for i in range(16)]
        profiles.append(dict(current, levels=ordered))
    for line in lines:
        if line.startswith("#"):
            flush()
            current, levels = None, {}
            try:
                if line[1:12] != station:
                    raise ValueError("station identifier mismatch")
                year, month, date, hour = map(int, (line[13:17], line[18:20], line[21:23], line[24:26]))
                if (year, month, date) != (day.year, day.month, day.day) or not 0 <= hour <= 23:
                    continue
                lat, lon = int(line[55:62])/10000, int(line[63:71])/10000
                if not -90 <= lat <= 90 or not -180 <= lon <= 180:
                    continue
                current = dict(stationId=station, latitudeDeg=lat, longitudeDeg=lon,
                    timeMs=int(dt.datetime(year,month,date,hour,tzinfo=dt.timezone.utc).timestamp()*1000))
            except ValueError:
                continue
        elif current is not None:
            try:
                height, direction, speed10 = map(int, (line[16:21], line[40:45], line[46:51]))
            except ValueError:
                continue
            speed = speed10 / 10
            if not (-500 <= height <= 50000 and 0 <= direction <= 360 and 0 <= speed <= 150):
                continue
            theta = math.radians(direction)
            levels.setdefault(height, dict(altitudeM=height, eastMps=-speed*math.sin(theta), northMps=-speed*math.cos(theta)))
    flush()
    return profiles

def import_day(day, stations, start_year, output):
    profiles, sources = [], []
    for station in stations:
        if not re.fullmatch(r"[A-Z0-9]{11}", station):
            raise ValueError("invalid IGRA station ID")
        url, data = fetch(station, start_year)
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            files = [f for f in z.infolist() if not f.is_dir() and f.filename.endswith(".txt")]
            if len(files) != 1 or files[0].file_size > 128*1024*1024:
                raise ValueError("unexpected station archive contents")
            with z.open(files[0]) as f:
                rows = profiles_from_text(io.TextIOWrapper(f, encoding="ascii"), station, day)
        if not rows:
            raise ValueError(f"no usable soundings for {station} on {day}")
        profiles.extend(rows)
        sources.append(dict(stationId=station, url=url, sha256=hashlib.sha256(data).hexdigest(), profiles=len(rows)))
    if not 1 <= len(profiles) <= 32:
        raise ValueError("profile count outside runtime budget")
    pack=dict(version=1, sourceKind="igra-radiosonde",
        source="NOAA NCEI Integrated Global Radiosonde Archive v2; station wind observations",
        date=day.isoformat(), sources=sources, profiles=profiles)
    raw=json.dumps(pack,separators=(",",":"),allow_nan=False)+"\n"
    if len(raw.encode())>131072:
        raise ValueError("pack exceeds runtime budget")
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(raw)
    print(json.dumps({"path":str(output),"bytes":len(raw.encode()),"profiles":len(profiles),"sources":sources},indent=2))

def self_test():
    header=list(" "*71)
    for i,value in [(0,"#"),(1,"USM00072210"),(13,"2026"),(18,"06"),(21,"21"),(24,"12"),(55," 277053"),(63," -824006")]:
        header[i:i+len(value)]=value
    def level(h,d,s):
        line=list(" "*51)
        for i,value in [(16,f"{h:5d}"),(40,f"{d:5d}"),(46,f"{s:5d}")]:
            line[i:i+len(value)]=value
        return "".join(line)
    rows=profiles_from_text(["".join(header),level(10,270,100),level(1000,180,50),level(-9999,0,0)],"USM00072210",dt.date(2026,6,21))
    assert len(rows)==1 and len(rows[0]["levels"])==2
    assert abs(rows[0]["latitudeDeg"]-27.7053)<1e-8
    assert abs(rows[0]["levels"][0]["eastMps"]-10)<1e-8
    assert abs(rows[0]["levels"][1]["northMps"]-5)<1e-8
    print("IGRA fixed-width parser self-test passed (synthetic records)")

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--self-test",action="store_true")
    p.add_argument("--date",type=dt.date.fromisoformat)
    p.add_argument("--archive-start-year",type=int)
    p.add_argument("--station",action="append")
    p.add_argument("--output",type=pathlib.Path)
    a=p.parse_args()
    if a.self_test:
        self_test()
    else:
        if not a.date or not a.archive_start_year or not a.station or len(a.station)>8 or not a.output:
            p.error("date, archive start year, 1–8 stations and output required")
        import_day(a.date,a.station,a.archive_start_year,a.output)
