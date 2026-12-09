#!/usr/bin/env python3
"""Read a native georeferenced Jezero HiRISE window; no tiling, inpainting,
or invented detail. Run on the CI runner with rasterio/Pillow/network."""
import json, pathlib, math, hashlib
import numpy as np
import rasterio
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
from PIL import Image
URL="https://planetarymaps.usgs.gov/mosaic/mars2020_trn/HiRISE/JEZ_hirise_soc_006_orthoMosaic_25cm_Eqc_latTs0_lon0_first.tif"
ROOT=pathlib.Path("assets/terrain")
dem=json.loads((ROOT/"mars.json").read_text())
lat,lon=dem["latitude"],dem["longitude"]
span=680
with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",GDAL_HTTP_TIMEOUT="90"):
    with rasterio.open("/vsicurl/"+URL) as src:
        p=src.crs.to_dict()
        assert p.get("proj")=="eqc",p
        radius=float(p.get("a",p.get("R",3396190)))
        x=radius*math.radians(lon-float(p.get("lon_0",0)))*math.cos(math.radians(float(p.get("lat_ts",0))))+float(p.get("x_0",0))
        y=radius*math.radians(lat-float(p.get("lat_0",0)))+float(p.get("y_0",0))
        # Physical east-west span at site, corrected for equatorial projection.
        halfx=span/2*math.cos(math.radians(float(p.get("lat_ts",0))))/math.cos(math.radians(lat))
        win=from_bounds(x-halfx,y-span/2,x+halfx,y+span/2,src.transform)
        assert win.col_off>=0 and win.row_off>=0 and win.col_off+win.width<=src.width and win.row_off+win.height<=src.height
        res=abs(src.transform.a);assert .20<=res<=.30,res
        # Preserve measured data; resample only to square 0.25 m local ground pixels.
        px=round(span/.25)
        data=src.read(1,window=win,out_shape=(px,px),resampling=Resampling.bilinear,masked=True)
        assert not np.any(np.ma.getmaskarray(data)), "Site crop intersects missing imagery"
        d=np.asarray(data);assert d.dtype==np.uint8,d.dtype
        assert np.std(d)>2 and np.count_nonzero(d)==d.size,"Invalid or gappy image"
        image=ROOT/"mars-hirise-site.png";Image.fromarray(d).save(image,optimize=True)
        manifest={"image":image.name,"source":"USGS Astrogeology Mars 2020 TRN HiRISE orthorectified mosaic (Fergason et al., 2020; NASA/JPL/UArizona), greyscale","url":URL,"siteLatitude":lat,"siteLongitude":lon,"span":span,"nativeMPerPixel":res,"width":px,"height":px,"sha256":hashlib.sha256(image.read_bytes()).hexdigest(),"window":[win.col_off,win.row_off,win.width,win.height]}
        (ROOT/"mars-hirise-site.json").write_text(json.dumps(manifest,indent=2))
        print(json.dumps(manifest))
