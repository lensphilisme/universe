#!/usr/bin/env python3
"""Fetch genuine 4K normal maps for generic material detail, not vehicle photographs."""
import requests,zipfile,io,pathlib,json
from PIL import Image
out=pathlib.Path('assets/lighting/detail');out.mkdir(parents=True,exist_ok=True)
s=requests.Session();s.headers['User-Agent']='Universe open-source educational simulator'
sources=[]
def save(name,raw,source):
 im=Image.open(io.BytesIO(raw)).convert('RGB');assert min(im.size)>=4096,im.size
 im.save(out/name,quality=96,subsampling=0);sources.append({'file':name,'source':source,'size':list(im.size),'license':'CC0','use':'generic material normal detail, not Falcon-specific photographic data'})
r=s.get('https://ambientcg.com/get?file=Metal052A_4K-JPG.zip',timeout=180);r.raise_for_status()
with zipfile.ZipFile(io.BytesIO(r.content)) as z:
 n=next(x for x in z.namelist() if 'NormalGL' in x and x.lower().endswith('.jpg'));save('steel-normal.jpg',z.read(n),'https://ambientcg.com/view?id=Metal052A')
r=s.get('https://api.polyhaven.com/files/rough_concrete',timeout=60);r.raise_for_status();url=r.json()['nor_gl']['4k']['jpg']['url']
r=s.get(url,timeout=180);r.raise_for_status();save('concrete-normal.jpg',r.content,'https://polyhaven.com/a/rough_concrete')
(out/'manifest.json').write_text(json.dumps(sources,indent=2)+'\n')
print(json.dumps(sources))
