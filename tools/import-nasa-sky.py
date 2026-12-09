#!/usr/bin/env python3
"""NASA SVS 4851 celestial background (bright foreground excluded).
Convert source linear EXR into mobile-friendly 4K JPEG with a single
global exposure and logarithmic compression; no synthesized content."""
import pathlib, urllib.request, hashlib, json
import OpenEXR, numpy as np
from PIL import Image
url="https://svs.gsfc.nasa.gov/vis/a000000/a004800/a004851/milkyway_2020_4k.exr"
p=pathlib.Path("assets/tex/sky");p.mkdir(parents=True,exist_ok=True)
src=pathlib.Path("/tmp/milkyway_2020_4k.exr")
urllib.request.urlretrieve(url,src)
with OpenEXR.File(str(src)) as f:
 c=f.channels()
 if "RGB" in c: x=c["RGB"].pixels.astype(np.float32)
 else: x=np.stack([c[k].pixels for k in ("R","G","B")],axis=-1).astype(np.float32)
assert x.shape==(2048,4096,3) and np.isfinite(x).all()
x=np.maximum(x,0);white=float(np.percentile(x.max(axis=2),99.8));assert white>0
y=np.clip(np.log1p(x/white*8)/np.log(9),0,1)
srgb=np.where(y<=.0031308,12.92*y,1.055*y**(1/2.4)-.055)
out=p/"nasa-milkyway-2020.jpg";Image.fromarray((srgb*255+.5).astype(np.uint8)).save(out,quality=92,subsampling=0)
(p/"nasa-milkyway-2020.json").write_text(json.dumps({"source":"NASA Scientific Visualization Studio, Ernie Wright, Deep Star Maps 2020","page":"https://svs.gsfc.nasa.gov/4851/","url":url,"frame":"ICRF J2000","projection":"plate carree; RA 0 centered, increases left","width":4096,"height":2048,"brightForegroundExcluded":True,"sourceSHA256":hashlib.sha256(src.read_bytes()).hexdigest(),"outputSHA256":hashlib.sha256(out.read_bytes()).hexdigest(),"displayExposureWhite":white},indent=2))
