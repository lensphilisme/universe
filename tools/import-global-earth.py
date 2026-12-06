#!/usr/bin/env python3
"""Coarse global Earth elevation from public Mapzen Terrarium tiles.
Missing polar coverage is explicitly identified and represented at datum zero."""
import json,math,io,pathlib,requests,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
zoom=2;W=256*2**zoom
def fetch(k):
 x,y=k;r=requests.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png',timeout=60);r.raise_for_status();a=np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB'),dtype=float);return k,a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
with ThreadPoolExecutor(max_workers=8) as ex:tiles=dict(ex.map(fetch,[(x,y) for y in range(4) for x in range(4)]))
width,height=720,361;v=[]
for j in range(height):
 lat=90-j*.5
 for i in range(width):
  lon=-180+i*.5
  if abs(lat)>85.05112878:v.append(0);continue
  x=int((lon+180)/360*W)%W;y=max(0,min(W-1,int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)*.5*W)))
  # Do not displace the ocean below its surface; this is surface relief.
  v.append(round(max(0,float(tiles[x//256,y//256][y%256,x%256]))))
p=pathlib.Path('assets/terrain/earth-global.json');p.write_text(json.dumps({'width':width,'height':height,'heights':v,'source':'Mapzen AWS Terrarium zoom 2','spacingDegrees':.5,'missingPolarCoverageBeyondDegrees':85.05112878,'ocean':'sea-level surface, no bathymetry'},separators=(',',':')))
print(len(v),'global elevation samples')
