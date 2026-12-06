#!/usr/bin/env python3
"""Import real aerial imagery and CC0 asphalt maps; blend near/far imagery
at the exact 1360m boundary. Export pixel size is not native photo GSD."""
import io,json,math,pathlib,requests,numpy as np
from PIL import Image
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
out=pathlib.Path('assets/terrain')
s=requests.Session();s.headers['User-Agent']='Universe educational simulator / open geospatial imagery'
s.mount('https://',HTTPAdapter(max_retries=Retry(total=3,backoff_factor=.5,status_forcelist=[429,500,502,503,504])))
def image(url,params=None):
 r=s.get(url,params=params,timeout=(30,180));r.raise_for_status()
 return Image.open(io.BytesIO(r.content)).convert('RGB')
lat,lon=28.6084,-80.6043;R=6378137.;span=1360;half=span/2
x0,x1=-half-16,half-16;z0,z1=-half+34,half+34
bbox=[lon+x0/R/math.cos(math.radians(lat))*180/math.pi,lat-z1/R*180/math.pi,lon+x1/R/math.cos(math.radians(lat))*180/math.pi,lat-z0/R*180/math.pi]
url='https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/export'
im=image(url,{'bbox':','.join(map(str,bbox)),'bboxSR':4326,'imageSR':4326,'size':'4096,4096','adjustAspectRatio':'false','format':'jpg','f':'image'})
assert im.size==(4096,4096),im.size
# Make the outer 120m fade into the already-published 16km ortho.
far=Image.open(out/'earth-region.jpg').convert('RGB');w,h=far.size
crop=far.transform(im.size,Image.Transform.EXTENT,((.5-half/16000)*w,(.5-half/16000)*h,(.5+half/16000)*w,(.5+half/16000)*h),Image.Resampling.BICUBIC)
axis=np.abs((np.arange(4096)+.5)/4096*span-half);dist=half-np.maximum(axis[:,None],axis[None,:]);q=np.clip(dist/120,0,1);q=q*q*(3-2*q)
mask=Image.fromarray(np.uint8(q*255));im=Image.composite(im,crop,mask)
im.save(out/'earth-site-hd.jpg',quality=94,subsampling=0,optimize=True)
im.resize((2048,2048),Image.Resampling.LANCZOS).save(out/'earth-site-hd-mobile.jpg',quality=91,optimize=True)
r=s.get('https://api.polyhaven.com/files/asphalt_02',timeout=60);r.raise_for_status();m=r.json()
print('Asphalt API keys',list(m),flush=True)
for name,aliases in [('albedo',('diff','diffuse','albedo','color','basecolor','base_color')),('normal',('nor_gl','normal_gl','normal')),('roughness',('rough','roughness'))]:
 key=next((k for k in m if k.lower() in aliases),None)
 if not key: key=next((k for k in m if any(k.lower().startswith(a+'_') or k.lower().endswith('_'+a) for a in aliases)),None)
 if not key: raise ValueError(f'No {name} map in {list(m)}')
 p=m[key]['2k'];entry=p.get('jpg') or p.get('png');assert entry
 tex=image(entry['url']);assert tex.size==(2048,2048),tex.size
 print('Asphalt map',name,key,tex.size,flush=True)
 tex.save(out/f'road-{name}.jpg',quality=92,subsampling=0,optimize=False)
 with Image.open(out/f'road-{name}.jpg') as check: check.load(); assert check.size==(2048,2048)
meta={'span':span,'full':'earth-site-hd.jpg','mobile':'earth-site-hd-mobile.jpg','source':'USGS National Map USGSImageryOnly; 4096px export, not guaranteed native GSD','exportPixelSpacingM':span/4096,'bbox':bbox,'roadSource':'Poly Haven asphalt_02 CC0; diffuse, OpenGL normal, roughness 2048px'}
(out/'earth-site-hd.json').write_text(json.dumps(meta,indent=2)+'\n')
print(json.dumps(meta))
