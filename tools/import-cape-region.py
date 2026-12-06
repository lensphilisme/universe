#!/usr/bin/env python3
"""Measured 16 km Cape Canaveral surroundings, independent of the local pad.
Mapzen open Terrarium elevation tiles plus USGS National Map orthophotography.
No procedural fallback is written if the network/source fails."""
import io,json,math,pathlib,urllib.parse
import numpy as np
from PIL import Image
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
root=pathlib.Path('assets/terrain');root.mkdir(parents=True,exist_ok=True)
s=requests.Session();s.mount('https://',HTTPAdapter(max_retries=Retry(total=3,backoff_factor=.5,status_forcelist=[429,500,502,503,504])))
def im(url):
    r=s.get(url,timeout=(20,120),headers={'User-Agent':'Universe measured terrain importer'});r.raise_for_status();return Image.open(io.BytesIO(r.content)).convert('RGB')
lat,lon=28.6084,-80.6043;R=6378137.;span=16000.;zoom=12;W=256*2**zoom;n=129
xx,zz=np.meshgrid(np.linspace(-span/2,span/2,n)-16,np.linspace(-span/2,span/2,n)+34)
la=lat-zz/R*180/math.pi;lo=lon+xx/(R*math.cos(math.radians(lat)))*180/math.pi
u=(lo+180)/360*W;v=(1-np.arcsinh(np.tan(np.radians(la)))/math.pi)/2*W
cache={}
def tile(x,y):
    k=(x,y)
    if k not in cache:
        a=np.asarray(im(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png'),dtype=float)
        cache[k]=a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
    return cache[k]
arr=np.empty_like(u)
for j in range(n):
    for i in range(n):
        x,y=int(u[j,i]),int(v[j,i]);arr[j,i]=tile(x//256,y//256)[y%256,x%256]
assert np.isfinite(arr).all()
q={'bbox':f'{lo.min()},{la.min()},{lo.max()},{la.max()}','bboxSR':'4326','imageSR':'4326','size':'2048,2048','format':'jpg','f':'image'}
photo=im('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/export?'+urllib.parse.urlencode(q))
assert photo.size==(2048,2048)
photo.save(root/'earth-region.jpg',quality=90,optimize=True)
d={'n':n,'span':span,'heights':np.round(arr,2).ravel().tolist(),'source':'Mapzen / AWS Terrarium zoom 12, USGS National Map imagery','resolution':'125 m sampled grid; 2048 px regional imagery','site':'Cape Canaveral and Kennedy Space Center regional surroundings','latitude':lat,'longitude':lon,'albedo':'earth-region.jpg'}
(root/'earth-region.json').write_text(json.dumps(d,separators=(',',':')))
print('Regional surveyed grid',n*n,'samples; extent',span,'m')
