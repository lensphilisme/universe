#!/usr/bin/env python3
"""Print the buffered 3-degree mask from a local Natural Earth 110m countries SHP.
Usage: python tools/import-earth-surface-mask.py /path/to/naturalearth_lowres.shp
Requires geopandas and shapely >= 2. The bundled mask is a coarse candidate
classifier, not a coastline, lake or navigation dataset.
Natural Earth public domain: https://www.naturalearthdata.com/about/terms-of-use/
"""
import argparse, hashlib, itertools, json
import geopandas as g
import shapely as s
from shapely.affinity import translate
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument("shapefile",type=Path)
args=p.parse_args()
print("Source SHA-256:",hashlib.sha256(args.shapefile.read_bytes()).hexdigest())
d=g.read_file(args.shapefile).to_crs(4326)
land=s.union_all(s.make_valid(d.geometry.values))
land=s.union_all([land,translate(land,xoff=-360),translate(land,xoff=360)])
s.prepare(land)
rows=[]
for j in range(60):
    row=""
    for i in range(120):
        x=-180+i*3
        y=87-j*3
        b=s.box(x-.25,max(-90,y-.25),x+3.25,min(90,y+3.25))
        row+="L" if s.covers(land,b) else "U" if s.intersects(land,b) else "W"
    rows.append("".join(k+str(len(list(v))) for k,v in itertools.groupby(row)))
print(json.dumps(rows,separators=(",",":")))
