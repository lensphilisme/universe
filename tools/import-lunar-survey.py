"""Produce a geographically registered Apollo 11 DTM/orthophoto crop.

Uses the same 680 m footprint and geodesic convention as UniverseRealism.
No synthetic height fill; missing or invalid samples fail the import.
"""
import json
import math
from pathlib import Path
import sys
import numpy as np
import rasterio
from rasterio.windows import Window
from pyproj import CRS, Transformer
from PIL import Image

R = 1737400.0
LAT, LON = 0.674, 23.473
SPAN = 680.0
DTM_URL = "https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/DATA/SDP/NAC_DTM/APOLLO11/NAC_DTM_APOLLO11.TIF"
PHOTO_URL = "https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/EXTRAS/BROWSE/NAC_DTM/APOLLO11/NAC_DTM_APOLLO11_M150368601_50CM.TIF"

def coordinates(n, centers=False):
    step = SPAN / (n if centers else n-1)
    xs = (np.arange(n)+(0.5 if centers else 0))*step-SPAN/2
    x,z = np.meshgrid(xs,xs)
    a,b = np.deg2rad([LAT,LON])
    d, bearing = np.hypot(x,z)/R,np.arctan2(x,-z)
    lat = np.arcsin(np.clip(np.sin(a)*np.cos(d)+np.cos(a)*np.sin(d)*np.cos(bearing),-1,1))
    lon = b+np.arctan2(np.sin(bearing)*np.sin(d)*np.cos(a),np.cos(d)-np.sin(a)*np.sin(lat))
    return np.rad2deg(lon),np.rad2deg(lat)

def crop(path,n,centers=False):
    lon,lat=coordinates(n,centers)
    with rasterio.open(path) as src:
        if src.crs is None:
            raise ValueError("Survey has no coordinate reference system")
        crs=CRS.from_user_input(src.crs)
        geo=crs.geodetic_crs
        if geo is None or abs(geo.ellipsoid.semi_major_metre-R)>100:
            raise ValueError("Unexpected lunar geographic radius: "+str(crs))
        tx=Transformer.from_crs(geo,crs,always_xy=True)
        X,Y=tx.transform(lon,lat)
        if not np.all(np.isfinite(X)) or not np.all(np.isfinite(Y)):
            raise ValueError("Invalid projected survey coordinates")
        col,row=(~src.transform)*(X,Y)
        col,row=col-.5,row-.5
        c0,r0=int(np.floor(col.min())),int(np.floor(row.min()))
        c1,r1=int(np.ceil(col.max()))+2,int(np.ceil(row.max()))+2
        if c0<0 or r0<0 or c1>src.width or r1>src.height:
            raise ValueError("Requested landing site is outside survey raster")
        data=src.read(1,window=Window(c0,r0,c1-c0,r1-r0),masked=True).astype(np.float64).filled(np.nan)
        c,r=col-c0,row-r0
        i,j=np.floor(c).astype(int),np.floor(r).astype(int)
        u,v=c-i,r-j
        val=data[j,i]*(1-u)*(1-v)+data[j,i+1]*u*(1-v)+data[j+1,i]*(1-u)*v+data[j+1,i+1]*u*v
        if not np.all(np.isfinite(val)):
            raise ValueError("No-data or invalid pixels in requested crop")
        return val,{"sourceCRS":crs.to_string(),"sourcePixelSize":list(src.res)}

def main():
    out=Path(sys.argv[3]);out.mkdir(parents=True,exist_ok=True)
    dem,dm=crop(sys.argv[1],341)
    if not (-20000<dem.min()<=dem.max()<20000 and np.ptp(dem)>0):
        raise ValueError("Elevation values are not plausible lunar elevations")
    photo,pm=crop(sys.argv[2],1360,True)
    low,high=np.percentile(photo,[1,99])
    if high<=low:raise ValueError("Orthophoto contains no tonal variation")
    Image.fromarray(np.uint8(np.clip((photo-low)/(high-low),0,1)*255)).save(out/"moon-apollo11-orthophoto-50cm.jpg",quality=95,subsampling=0)
    metadata={"id":"moon","n":341,"span":SPAN,"latitude":LAT,"longitude":LON,"radiusM":R,"nativeSpacingM":2,"source":"NASA LRO LROC NAC_DTM_APOLLO11 stereo DTM","sourceUrl":DTM_URL,"resolution":"2 m native DTM; 2 m output grid","heights":np.round(dem,2).ravel().tolist(),"albedo":"moon-apollo11-orthophoto-50cm.jpg","albedoSource":"LRO NAC_DTM_APOLLO11_M150368601_50CM orthophoto; percentile contrast stretch","albedoSourceUrl":PHOTO_URL,"nativeMPerPixel":.5,"albedoSpanM":SPAN,"demMetadata":dm,"photoMetadata":pm,"elevationRangeM":[float(dem.min()),float(dem.max())]}
    (out/"moon-site-hd.json").write_text(json.dumps(metadata,separators=(",",":")))
    print(json.dumps({k:v for k,v in metadata.items() if k!="heights"},indent=2))
if __name__=="__main__":main()
