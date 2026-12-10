"""Build registered Enceladus atlas tiers from the verified Cassini 2024 raster.

The USGS product is planetocentric, east-positive 0..360, simple cylindrical
with central meridian 180 and projection radius 256200 m. Output follows
UniverseRealism.surfaceGeo: left=-180 east, right=+180 east, north at top.
Source no-data becomes neutral grey, and coverage masks are preserved.
Do not interpret the projection radius as the physical radius.
"""
import hashlib, json, math, sys
from pathlib import Path
import numpy as np
import rasterio
from PIL import Image
URL="https://asc-astropedia.s3.us-west-2.amazonaws.com/Enceladus/Cassini/Enceladus_Cassini_mosaic_global_100m_schenk2024.tif"
SHA="1738c5cf8e856c7ae262d858261af0fbb32503a68a524884d36194afb23afcc5"
R=256200.0

def main():
    source=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
    with source.open("rb") as f:
        assert hashlib.file_digest(f,"sha256").hexdigest()==SHA,"Unexpected source bytes"
    with rasterio.open(source) as src:
        assert (src.width,src.height,src.count)==(16098,8049,1)
        assert abs(src.transform.a-100)<1e-6 and abs(src.transform.e+100)<1e-6
        assert "central_meridian" in src.crs.to_wkt().lower() and "256200" in src.crs.to_wkt()
        a=src.read(1,masked=True).astype(np.float32).filled(np.nan)
        valid=np.isfinite(a)
        lo,hi=np.percentile(a[valid],[1,99])
        assert hi>lo
        report={"source":"Schenk & McKinnon 2024, Cassini ISS / USGS","sourceUrl":URL,"sha256":SHA,"nativeDimensions":[src.width,src.height],"nativeGridM":100,"registration":"IAU east-positive planetocentric equirectangular -180..180, north first","toneStretchPercentiles":[float(lo),float(hi)],"tiers":[]}
        for w in [2048,8192]:
            h=w//2
            lon=-180+(np.arange(w)+.5)*360/w
            lat=90-(np.arange(h)+.5)*180/h
            # Source central longitude is 180E, not zero: wrap east longitude.
            X=R*np.deg2rad(np.mod(lon,360)-180)
            Y=R*np.deg2rad(lat)
            col=np.clip(np.floor((X-src.transform.c)/src.transform.a).astype(int),0,src.width-1)
            row=np.clip(np.floor((Y-src.transform.f)/src.transform.e).astype(int),0,src.height-1)
            # Cardinal-longitude test catches accidental mirror or 180-degree shift.
            assert col[w//2]<src.width//100 and col[0]>src.width//2-src.width//100
            z=a[np.ix_(row,col)];mask=np.isfinite(z)
            pix=np.full((h,w),128,dtype=np.uint8)
            pix[mask]=np.rint(np.clip((z[mask]-lo)/(hi-lo),0,1)*255).astype(np.uint8)
            name=f"enceladus-{w}.jpg"
            Image.fromarray(pix).convert("RGB").save(out/name,quality=94,subsampling=0)
            Image.fromarray(mask.astype(np.uint8)*255).save(out/f"enceladus-{w}-coverage.png")
            report["tiers"].append({"file":name,"width":w,"height":h,"validFraction":float(mask.mean())})
        (out/"manifest.json").write_text(json.dumps(report,indent=2))
        print(json.dumps(report,indent=2))
if __name__=="__main__":main()
